'use strict';

/* Các tính năng mở rộng: lưu âm thanh, thi thử, tiến bộ, sổ từ, so sánh, sao lưu, PWA.
   File này được nạp trước app.js và dùng chung các hàm của app.js khi chạy. */

/* ==========================================================================
   Kho âm thanh (IndexedDB)
   ========================================================================== */
const audioDb = {
  opening: null,
  open() {
    this.opening = this.opening || new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('Không có IndexedDB')); return; }
      const req = indexedDB.open('ielts-audio', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('audio', { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    this.opening.catch(() => { this.opening = null; });
    return this.opening;
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('audio', mode);
      const req = fn(tx.objectStore('audio'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('Không ghi được'));
    });
  },
  put(id, blob) { return this.run('readwrite', (s) => s.put({ id, blob, at: Date.now() })); },
  async get(id) {
    try { return ((await this.run('readonly', (s) => s.get(id))) || {}).blob || null; } catch { return null; }
  },
  async remove(id) {
    try { await this.run('readwrite', (s) => s.delete(id)); } catch { /* không có gì để xóa */ }
  },
  /* Xóa bản ghi không còn thuộc bài nào, chừa lại những bản vừa ghi trong 24 giờ. */
  async prune() {
    try {
      const keep = new Set(loadList(KEYS.history).map((h) => h.id));
      keep.add(S.id);
      const all = await this.run('readonly', (s) => s.getAll());
      for (const a of all) if (!keep.has(a.id) && Date.now() - a.at > 86400000) await this.remove(a.id);
    } catch { /* bỏ qua, lần sau dọn lại */ }
  }
};

/* --- Nghe lại trong lịch sử --- */
let historyUrls = [];
function releaseHistoryAudio() {
  historyUrls.forEach((u) => URL.revokeObjectURL(u));
  historyUrls = [];
  $$('#historyList [data-audio]').forEach((el) => { el.textContent = ''; delete el.dataset.ready; });
}
function audioElement(blob, urls) {
  const a = document.createElement('audio');
  a.controls = true;
  a.preload = 'metadata';
  a.src = URL.createObjectURL(blob);
  urls.push(a.src);
  a.addEventListener('loadedmetadata', () => {
    if (a.duration !== Infinity) return;
    a.ontimeupdate = () => { a.ontimeupdate = null; a.currentTime = 0; };
    a.currentTime = 1e7;
  }, { once: true });
  return a;
}
async function loadHistoryAudio(details) {
  const box = details.querySelector('[data-audio]');
  if (!box || box.dataset.ready) return;
  box.dataset.ready = '1';
  const blob = await audioDb.get(details.dataset.id);
  if (!box.isConnected || !box.dataset.ready) return;
  if (!blob) { box.innerHTML = '<p class="muted small">File ghi âm không còn trên trình duyệt này.</p>'; return; }
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'btn sm quiet';
  save.textContent = 'Tải file ghi âm';
  save.addEventListener('click', () => downloadBlob(blob, `ielts-${details.dataset.id}.${/mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm'}`));
  box.replaceChildren(audioElement(blob, historyUrls), save);
}

/* ==========================================================================
   So sánh lần đầu và lần mới nhất
   ========================================================================== */
const byDate = (a, b) => (Date.parse(a.at) || 0) - (Date.parse(b.at) || 0);
const attemptsOf = (question) => loadList(KEYS.history).filter((h) => h.question === question).sort(byDate);
let compareUrls = [];

function openCompare(question) {
  const list = attemptsOf(question);
  if (list.length < 2) return;
  stopSpeaking();
  const pair = [list[0], list[list.length - 1]];
  const rows = [
    ['Thời lượng', (h) => (h.duration ? mmss(h.duration) : '–')], ['Số từ', (h) => h.wordCount ?? words(h.edited || '').length],
    ['Tốc độ', (h) => (h.wpm ? `${h.wpm} WPM` : '–')], ['Từ đệm', (h) => fillerTotal(h.fillers)],
    ['Máy nghe khớp', (h) => (Number.isFinite(h.match) ? `${h.match}%` : '–')], ['Band', (h) => h.band || '–']
  ];
  $('compareBody').innerHTML = `<p class="qtext" lang="en">${esc(question)}</p><p class="muted small">Bạn đã luyện câu này ${list.length} lần.</p>
    <table class="table"><thead><tr><td></td>${pair.map((h, i) => `<th scope="col">${i ? 'Mới nhất' : 'Lần đầu'}<br><small>${esc(dateText(h.at))}</small></th>`).join('')}</tr></thead>
    <tbody>${rows.map(([name, f]) => `<tr><th scope="row">${name}</th>${pair.map((h) => `<td>${esc(f(h))}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${pair.map((h, i) => `<h3>${i ? 'Mới nhất' : 'Lần đầu'}</h3><div data-side="${i}"></div><div class="transcript" lang="en">${esc(h.edited || '(chưa có script)')}</div>`).join('')}`;
  $('compareDialog').showModal();
  pair.forEach(async (h, i) => {
    const blob = await audioDb.get(h.id);
    const slot = $('compareBody').querySelector(`[data-side="${i}"]`);
    if (!slot || !$('compareDialog').open) return;
    if (blob) slot.replaceChildren(audioElement(blob, compareUrls));
    else slot.innerHTML = '<p class="muted small">Không có file ghi âm.</p>';
  });
}

/* ==========================================================================
   Band điểm
   ========================================================================== */
function cleanBand(v) {
  const n = Number(String(v).replace(',', '.'));
  return v !== '' && n >= 1 && n <= 9 ? Math.round(n * 2) / 2 : null;
}
/* Đọc điểm Overall trong nhận xét dán vào; lấy lần nhắc cuối cùng. */
function parseBand(text) {
  const all = [...String(text).matchAll(/overall(?:\s+band)?(?:\s+score)?[^\d\n]{0,30}([1-9](?:[.,]\d)?)(?![\d.,]*\d)/gi)];
  return all.length ? cleanBand(all[all.length - 1][1]) : null;
}

/* ==========================================================================
   Thi thử trọn bài
   ========================================================================== */
const mock = { active: false, id: '', queue: [], index: 0, token: 0 };
let examOpen = ''; // bài thi đang xem kết quả

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* Part 1: 2 chủ đề x 3 câu; Part 2: 1 cue card; Part 3: 4 câu cùng chủ đề với Part 2. */
function buildExam() {
  const all = [...customQuestions(), ...data.questions];
  const done = practisedCounts();
  const fresh = (list) => shuffle(list).sort((a, b) => Number(done.has(a.text)) - Number(done.has(b.text)));
  const part = (n) => all.filter((q) => q.part === n);
  const topicsOf = (list, min) => [...new Set(list.map((q) => q.topic))].filter((t) => list.filter((q) => q.topic === t).length >= min);
  const p1 = part(1);
  const p3 = part(3);
  const p1Topics = shuffle(topicsOf(p1, 3)).slice(0, 2);
  const one = p1Topics.flatMap((t) => p1.filter((q) => q.topic === t).slice(0, 3));
  const p3Topics = topicsOf(p3, 1);
  const cards = part(2);
  const linked = cards.filter((q) => p3Topics.includes(q.topic));
  const two = fresh(linked.length ? linked : cards).slice(0, 1);
  const topic = two[0] && p3Topics.includes(two[0].topic) ? two[0].topic : shuffle(p3Topics)[0];
  const three = p3.filter((q) => q.topic === topic).slice(0, 4);
  return [...(one.length ? one : fresh(p1).slice(0, 6)), ...two, ...three];
}

async function startMock() {
  if (!leaveSession()) return;
  unlockAudio();
  $('examNotice').hidden = true;
  if (settings.recMode !== 'text') {
    $('examStart').disabled = true;
    try { closeStream(await openMic()); } catch (err) {
      $('examNotice').hidden = false;
      $('examNotice').textContent = micError(err);
      return;
    } finally { $('examStart').disabled = false; }
  }
  const queue = buildExam();
  if (!queue.length) { toast('Chưa có đủ câu hỏi để thi thử.'); return; }
  Object.assign(mock, { active: true, id: `m-${uid()}`, queue, index: 0 });
  mockAsk();
}

function mockAsk() {
  const q = mock.queue[mock.index];
  const token = ++mock.token;
  resetSession(q);
  S.mockId = mock.id;
  $('mockText').textContent = `Thi thử: câu ${mock.index + 1}/${mock.queue.length} (Part ${q.part})`;
  go(2);
  S.phase = 'asking';
  renderRecorder();
  const lines = q.part === 2
    ? [`Now I'm going to give you a topic. You have ${mmss(settings.prep) === '1:00' ? 'one minute' : `${settings.prep} seconds`} to prepare.`, q.text]
    : [q.text];
  const next = () => { if (token === mock.token) mockAnswer(); };
  speakQueue(lines, 0.95, null, next);
  // Dự phòng khi máy không có giọng đọc hoặc trình duyệt không báo đã đọc xong.
  setTimeout(next, 5000 + lines.join(' ').split(' ').length * 650);
}

function mockAnswer() {
  if (!mock.active || S.phase !== 'asking') return;
  mock.token++;
  if (S.question.part === 2) startPrep();
  else startRecording();
}

async function mockAnswered(session) {
  renderSteps();
  saveSession();
  await storeAudio(session);
  if (session.blob && !session.audioSafe && !settings.keepAudio) session.audioSafe = true; // người dùng đã chọn không lưu
  if (mock.active && session === S) mockNext();
}

function mockNext() {
  if (!mock.active) return;
  mock.index++;
  if (mock.index < mock.queue.length) mockAsk();
  else endMock('Đã hoàn thành bài thi thử');
}

function endMock(message) {
  const id = mock.id;
  mock.active = false;
  mock.token++;
  resetSession(null);
  step = 1;
  examOpen = loadList(KEYS.history).some((h) => h.mockId === id) ? id : '';
  renderSteps();
  go(1, false);
  showView('exam');
  if (message) toast(message);
}

function exitMock() {
  if (!confirm('Thoát thi thử? Các câu đã trả lời xong vẫn được lưu, câu đang làm sẽ bị bỏ.')) return;
  if (!mock.active) return;
  abortRecording();
  endMock('');
}

const examRecords = (id) => loadList(KEYS.history).filter((h) => h.mockId === id).sort(byDate);
const examInfo = (id) => loadList(KEYS.exams).find((e) => e.id === id) || { id, feedback: '', band: null };
function patchExam(id, changes) {
  const list = loadList(KEYS.exams);
  const item = list.find((e) => e.id === id);
  if (item) Object.assign(item, changes);
  else list.push({ id, at: (examRecords(id)[0] || {}).at || new Date().toISOString(), feedback: '', band: null, ...changes });
  return store(KEYS.exams, list);
}

function renderExam() {
  const records = examOpen ? examRecords(examOpen) : [];
  if (!records.length) examOpen = '';
  $('examHome').hidden = Boolean(examOpen);
  $('examResult').hidden = !examOpen;
  renderVoiceNote();
  if (examOpen) {
    const info = examInfo(examOpen);
    $('examMeta').textContent = `${dateText(records[0].at)}, ${records.length} câu, tổng thời gian nói ${mmss(records.reduce((t, h) => t + (h.duration || 0), 0))}`;
    $('examAnswers').innerHTML = records.map((h) => `<li><div><p class="qmeta">Part ${esc(h.part)} · ${esc(h.topic)}</p><p lang="en"><b>${esc(h.question)}</b></p>
      <p class="muted small">${esc([h.duration ? `${mmss(h.duration)} / ${mmss(h.limit)}` : '', h.wpm ? `${h.wpm} WPM` : '', `${fillerTotal(h.fillers)} từ đệm`, h.edited ? '' : 'chưa có script'].filter(Boolean).join(' · '))}</p></div>
      <button type="button" class="btn sm" data-open="${esc(h.id)}">Sửa script, phân tích</button></li>`).join('');
    $('examFeedback').value = info.feedback || '';
    $('examBand').value = info.band ? String(info.band) : '';
    return;
  }
  const exams = new Map();
  loadList(KEYS.history).filter((h) => h.mockId).sort(byDate).forEach((h) => exams.set(h.mockId, [...(exams.get(h.mockId) || []), h]));
  $('examList').innerHTML = exams.size
    ? [...exams].reverse().map(([id, list]) => {
      const band = examInfo(id).band;
      return `<li><div><b>${esc(dateText(list[0].at))}</b><p class="muted small">${list.length} câu${band ? ` · Band ${esc(band)}` : ''}</p></div><button type="button" class="btn sm" data-exam="${esc(id)}">Xem kết quả</button></li>`;
    }).join('')
    : '<li class="empty">Chưa có bài thi thử nào.</li>';
}

function buildMockPrompt(records) {
  return `Bạn là giám khảo IELTS Speaking giàu kinh nghiệm. Dưới đây là một bài thi thử trọn vẹn. Hãy chấm chung cho cả bài và nhận xét bằng tiếng Việt (giữ nguyên câu tiếng Anh khi trích dẫn).

${records.map((h, i) => `## Câu ${i + 1} (Part ${h.part}, chủ đề ${h.topic})
${questionText({ text: h.question, points: h.points, explain: h.explain })}

Thời lượng: ${h.duration ? `${mmss(h.duration)} / ${mmss(h.limit)}` : 'không ghi âm'}; tốc độ: ${h.wpm ? `${h.wpm} WPM` : 'không có'}; từ đệm: ${fillerTotal(h.fillers) ? fillerText(h.fillers) : 'không có'}
<answer>
${h.edited || '(không có script)'}
</answer>${(h.diff || []).length ? `\nTừ máy nghe lệch: ${h.diff.map(diffLine).join('; ')}` : ''}`).join('\n\n')}

## Tiêu chí chấm
${data.rubric}

## Yêu cầu
1. Ước lượng band cho 4 tiêu chí và Overall của cả bài, kèm dẫn chứng. Bạn không nghe được audio, và script do máy chép nên có thể sai, vì vậy hãy nói rõ điểm Pronunciation chỉ là suy đoán.
2. Với từng câu, nhận xét ngắn: có trả lời đúng trọng tâm không, ý có được phát triển đủ không.
3. Liệt kê lỗi ngữ pháp lặp lại nhiều nhất theo bảng: câu gốc, câu sửa, giải thích. Bỏ qua lỗi dấu câu và viết hoa.
4. Gợi ý từ vựng và collocation band 7.0–8.0 thay cho từ tôi đã dùng.
5. Viết lại câu trả lời Part 2 ở band 7.5–8.0, giữ nguyên ý của tôi.
6. Nêu 3 việc ưu tiên cần luyện tiếp.
7. Dòng cuối cùng ghi đúng dạng: Overall Band: X.X`;
}

/* ==========================================================================
   Sổ từ phát âm (ôn lặp lại ngắt quãng)
   ========================================================================== */
const REVIEW_DAYS = [1, 3, 7, 14, 30, 60];
const EASY_WORDS = new Set('a an the and or but so to of in on at for from by with as is am are was were be been it its i you he she we they me my your his her our their this that do does did have has had not'.split(' '));
let reviewShown = '';

function dayKey(offset = 0, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const newWord = (word, heard) => ({ word, heard: heard || '', src: [], box: 0, due: dayKey(), last: '', ignored: false });

/* Cập nhật sổ từ theo kết quả so sánh mới nhất của một bài. */
function syncWords(sessionId, diffs) {
  const now = new Map();
  diffs.filter((d) => d.type !== 'extra').forEach((d) => {
    const w = plainWord(d.word);
    if (w.length > 1 && !/\d/.test(w) && !EASY_WORDS.has(w)) now.set(w, d.heard);
  });
  const book = loadList(KEYS.words).map((x) => ({ ...x, src: Array.isArray(x.src) ? x.src : [] }));
  const before = JSON.stringify(book);
  for (const item of book) if (item.src.includes(sessionId) && !now.has(item.word)) item.src = item.src.filter((s) => s !== sessionId);
  for (const [w, heard] of now) {
    let item = book.find((x) => x.word === w);
    if (!item) { item = newWord(w, heard); book.push(item); }
    if (item.src.includes(sessionId)) continue;
    item.src.push(sessionId);
    item.heard = heard || item.heard;
    if (item.last) { item.box = 0; item.due = dayKey(); } // lại sai: ôn từ đầu
  }
  const kept = book.filter((x) => x.src.length || x.last || x.ignored);
  if (JSON.stringify(kept) !== before) store(KEYS.words, kept);
  updateWordCount();
}
function patchWord(word, fn) {
  const book = loadList(KEYS.words);
  const item = book.find((x) => x.word === word);
  if (item) { fn(item); store(KEYS.words, book); }
  updateWordCount();
}
const activeWords = () => loadList(KEYS.words).filter((x) => !x.ignored && typeof x.word === 'string');
const dueWords = () => activeWords().filter((x) => x.due <= dayKey()).sort((a, b) => (b.src || []).length - (a.src || []).length);
function updateWordCount() {
  const n = dueWords().length;
  $('wordCount').textContent = n ? `(${n})` : '';
}
function addWordManually(word) {
  const w = plainWord(word);
  const book = loadList(KEYS.words);
  const item = book.find((x) => x.word === w);
  if (item && !item.ignored) { toast(`"${w}" đã có trong sổ từ`); return; }
  if (item) Object.assign(item, { ignored: false, box: 0, due: dayKey() });
  else book.push({ ...newWord(w), src: ['manual'] });
  if (store(KEYS.words, book)) toast(`Đã thêm "${w}" vào sổ từ`);
  updateWordCount();
}

function renderWords() {
  updateWordCount();
  const due = dueWords();
  const all = activeWords();
  const item = due[0];
  const box = $('reviewCard');
  if (item) {
    reviewShown = item.word;
    const tips = tipsFor(item.word, '').slice(0, 2);
    box.innerHTML = `<p class="muted small">Còn ${due.length} từ cần ôn hôm nay</p>
      <p class="review-word" lang="en">${esc(item.word)}</p><p class="ipa" id="reviewIpa" lang="en"></p>
      ${item.heard ? `<p class="muted">Máy từng nghe thành <b lang="en">${esc(item.heard)}</b></p>` : ''}
      <div class="actions center"><button type="button" class="btn" data-r="listen">Nghe mẫu</button>${SR ? '<button type="button" class="btn" data-r="try">Nói thử</button>' : ''}<button type="button" class="btn quiet" data-r="more">Xem chi tiết</button></div>
      <p id="tryResult" role="status"></p>
      ${tips.map((t) => `<p class="small"><b>${esc(t.title)}:</b> ${esc(t.tip)}</p>`).join('')}
      <div class="actions center"><button type="button" class="btn" data-r="no">Chưa rõ, ôn lại ngày mai</button><button type="button" class="btn primary" data-r="yes">Đã nói rõ</button></div>`;
    const shown = item.word;
    lookup(shown).then((e) => { if (e && reviewShown === shown && $('reviewIpa') && e.form === shown) $('reviewIpa').textContent = e.ipa; }).catch(() => {});
  } else {
    reviewShown = '';
    box.innerHTML = all.length ? '<p><b>Hôm nay bạn đã ôn xong.</b></p><p class="muted">Từ mới sẽ tự thêm vào khi bạn phân tích bài nói.</p>'
      : '<p><b>Sổ từ đang trống.</b></p><p class="muted">Những từ máy nghe sai ở bước Phân tích sẽ tự thêm vào đây để bạn ôn lại.</p>';
  }
  $('wordListTitle').hidden = !all.length;
  $('wordList').innerHTML = all.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.word.localeCompare(b.word))).map((x) => `<li>
    <button type="button" class="q" data-word="${esc(x.word)}" data-heard="${esc(x.heard)}"><span lang="en">${esc(x.word)}</span><small>Sai trong ${(x.src || []).filter((s) => s !== 'manual').length} bài · ${x.due <= dayKey() ? 'Cần ôn hôm nay' : `Ôn lại ${esc(String(x.due).split('-').reverse().join('/'))}`}</small></button>
    <button type="button" class="btn quiet sm" data-drop="${esc(x.word)}" aria-label="Bỏ từ ${esc(x.word)} khỏi sổ">Bỏ</button></li>`).join('');
}

/* Nghe một lần và cho biết máy có nhận ra từ không. */
function tryWord(word) {
  const out = $('tryResult');
  stopSpeaking();
  const sr = new SR();
  sr.lang = settings.accent;
  sr.maxAlternatives = 5;
  let finished = false;
  const say = (text, cls = '') => { if (!finished && out.isConnected) { finished = true; out.className = cls; out.textContent = text; } };
  const target = wordKeys(word).join(' ');
  sr.onresult = (e) => {
    const heard = [...e.results[0]].map((a) => a.transcript.trim());
    const ok = heard.some((h) => words(h).some((x) => wordKeys(x).join(' ') === target || sameSound(x, word)));
    say(ok ? `Máy nghe đúng: ${word}` : `Máy nghe thành: ${heard[0]}`, ok ? 'good' : 'bad');
  };
  sr.onerror = (e) => say(e.error === 'not-allowed' ? 'Hãy cho phép dùng micro rồi thử lại.' : e.error === 'network' ? 'Không kết nối được dịch vụ nhận diện.' : 'Máy chưa nghe rõ, hãy thử lại.');
  sr.onend = () => say('Máy chưa nghe rõ, hãy thử lại.');
  out.className = '';
  out.textContent = 'Đang nghe, hãy đọc to từ này…';
  try { sr.start(); } catch { say('Không bật được nhận diện giọng nói.'); }
  setTimeout(() => { try { sr.stop(); } catch { /* đã dừng */ } }, 6000);
}

/* ==========================================================================
   Trang tiến bộ
   ========================================================================== */
function streakOf(records) {
  const days = new Set(records.map((h) => new Date(h.at)).filter((d) => !isNaN(d)).map((d) => dayKey(0, d)));
  let i = days.has(dayKey()) ? 0 : -1;
  let n = 0;
  while (days.has(dayKey(i))) { n++; i--; }
  return n;
}

let progressCharts = [];
function renderProgress() {
  const all = loadList(KEYS.history).filter((h) => !isNaN(Date.parse(h.at))).sort(byDate);
  const minutes = all.reduce((t, h) => t + (Number(h.duration) || 0), 0) / 60;
  const exams = loadList(KEYS.exams).filter((e) => e.band);
  const bands = [...all.filter((h) => h.band).map((h) => ({ at: h.at, value: Number(h.band), label: h.question })), ...exams.map((e) => ({ at: e.at, value: Number(e.band), label: 'Thi thử trọn bài' }))].sort(byDate);
  $('progressStats').innerHTML = [
    ['Chuỗi ngày học', `${streakOf(all)} ngày`], ['Số bài', all.length], ['Tổng thời gian nói', `${Math.round(minutes)} phút`], ['Band gần nhất', bands.length ? bands[bands.length - 1].value.toFixed(1) : '–']
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');

  const spoken = all.filter((h) => h.duration >= 3 && h.wordCount >= 5);
  progressCharts = [
    ['chartWpm', { name: 'Tốc độ nói', unit: 'WPM', points: spoken.filter((h) => h.wpm).map((h) => ({ at: h.at, value: h.wpm, label: h.question })) }],
    ['chartFiller', { name: 'Từ đệm', unit: 'mỗi 100 từ', points: spoken.map((h) => ({ at: h.at, value: Math.round((fillerTotal(h.fillers) / h.wordCount) * 1000) / 10, label: h.question })) }],
    ['chartBand', { name: 'Band', unit: '', points: bands, min: 1, max: 9 }]
  ];
  drawCharts();

  const worst = activeWords().map((x) => ({ ...x, n: (x.src || []).filter((s) => s !== 'manual').length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 12);
  $('worstWords').innerHTML = worst.length
    ? worst.map((x) => `<button type="button" class="chip" data-word="${esc(x.word)}" data-heard="${esc(x.heard)}">${esc(x.word)} <span>${x.n} bài</span></button>`).join('')
    : '<p class="muted">Chưa có dữ liệu. Các từ máy nghe sai sẽ hiện ở đây.</p>';
}
const drawCharts = () => progressCharts.forEach(([id, o]) => lineChart($(id), o));

/* Biểu đồ đường một chuỗi: mỗi điểm là một bài, theo thứ tự thời gian. */
function lineChart(box, { name, unit, points, min, max }) {
  const pts = points.slice(-30);
  if (pts.length < 2) {
    box.innerHTML = `<p class="muted">${pts.length ? `Mới có 1 bài (${esc(pts[0].value)}${unit ? ` ${unit}` : ''}).` : 'Chưa có dữ liệu.'} Cần ít nhất 2 bài để vẽ biểu đồ.</p>`;
    return;
  }
  const W = Math.max(260, Math.round(box.clientWidth || 600));
  const H = 180;
  const L = 36;
  const R = 44;
  const T = 14;
  const B = 26;
  const vals = pts.map((p) => p.value);
  const rough = Math.max(max === undefined ? Math.max(...vals) - Math.min(...vals) : 2, 1) / 3;
  const stepSize = [0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((s) => s >= rough) || 500;
  let lo = Math.floor(Math.min(...vals) / stepSize) * stepSize;
  let hi = Math.ceil(Math.max(...vals) / stepSize) * stepSize;
  if (hi === lo) { hi += stepSize; lo -= stepSize; }
  lo = Math.max(min ?? 0, lo);
  if (max !== undefined) hi = Math.min(max, hi);
  const x = (i) => L + (i / (pts.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [];
  for (let v = lo; v <= hi + 1e-9; v += stepSize) ticks.push(Math.round(v * 10) / 10);
  const day = (p) => new Date(p.at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  const last = pts.length - 1;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" tabindex="0" role="img" aria-label="${esc(`${name}: ${pts.length} bài gần nhất, từ ${vals[0]} đến ${vals[last]} ${unit}`)}">
      ${ticks.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
      <text x="${L}" y="${H - 6}">${esc(day(pts[0]))}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${esc(day(pts[last]))}</text>
      <line class="cross" y1="${T}" y2="${H - B}" visibility="hidden"/>
      <polyline points="${pts.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}"/>
      <circle class="dot" r="4.5" cx="${x(last)}" cy="${y(vals[last])}"/><text class="end" x="${x(last) + 10}" y="${y(vals[last]) + 4}">${vals[last]}</text>
    </svg><div class="tip-box" hidden></div>
    <details><summary>Xem dạng bảng</summary><div class="table-wrap"><table class="table"><thead><tr><th scope="col">Ngày</th><th scope="col">${esc(name)}</th><th scope="col">Bài</th></tr></thead><tbody>${[...pts].reverse().map((p) => `<tr><td>${esc(dateText(p.at))}</td><td>${esc(p.value)}</td><td lang="en">${esc(p.label)}</td></tr>`).join('')}</tbody></table></div></details>`;
  const svg = box.querySelector('svg');
  const tip = box.querySelector('.tip-box');
  const cross = box.querySelector('.cross');
  const dot = box.querySelector('.dot');
  let at = last;
  const show = (i) => {
    at = Math.min(last, Math.max(0, i));
    const p = pts[at];
    cross.setAttribute('x1', x(at));
    cross.setAttribute('x2', x(at));
    cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', x(at));
    dot.setAttribute('cy', y(p.value));
    tip.hidden = false;
    tip.innerHTML = `<b>${esc(p.value)}${unit ? ` ${esc(unit)}` : ''}</b><span>${esc(dateText(p.at))}</span><span lang="en">${esc(p.label)}</span>`;
    const w = tip.offsetWidth;
    tip.style.left = `${Math.max(0, Math.min(W - w, x(at) + (x(at) > W / 2 ? -w - 12 : 12)))}px`;
  };
  const hide = () => {
    tip.hidden = true;
    cross.setAttribute('visibility', 'hidden');
    dot.setAttribute('cx', x(last));
    dot.setAttribute('cy', y(vals[last]));
    at = last;
  };
  const fromPointer = (e) => show(Math.round(((e.clientX - svg.getBoundingClientRect().left - L) / (W - L - R)) * last));
  svg.addEventListener('pointermove', fromPointer);
  svg.addEventListener('pointerdown', fromPointer);
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('focus', () => { if (svg.matches(':focus-visible')) show(last); });
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(at + (e.key === 'ArrowLeft' ? -1 : 1)); }
    if (e.key === 'Escape') hide();
  });
}

/* ==========================================================================
   Sao lưu và khôi phục (JSON)
   ========================================================================== */
function exportBackup() {
  flushPersist();
  const backup = {
    app: 'ielts-speaking', version: 1, exportedAt: new Date().toISOString(), settings,
    customQuestions: loadList(KEYS.custom), history: loadList(KEYS.history), words: loadList(KEYS.words), exams: loadList(KEYS.exams)
  };
  downloadBlob(new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' }), `ielts-sao-luu-${fileStamp(backup.exportedAt)}.json`);
}

const text = (v, max = 50000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

/* Chỉ giữ những trường đã biết, đúng kiểu. */
function cleanRecord(h) {
  if (!text(h.id) || !text(h.question) || ![1, 2, 3].includes(h.part) || isNaN(Date.parse(h.at))) return null;
  const fillers = {};
  Object.entries(h.fillers && typeof h.fillers === 'object' ? h.fillers : {}).forEach(([k, v]) => { if (num(v)) fillers[k] = num(v); });
  return {
    id: text(h.id, 80), at: h.at, part: h.part, topic: text(h.topic, 200), question: text(h.question, 2000),
    points: Array.isArray(h.points) ? h.points.filter((p) => typeof p === 'string') : [], explain: text(h.explain, 2000),
    duration: num(h.duration), limit: num(h.limit), wpm: num(h.wpm), wordCount: num(h.wordCount), fillers,
    raw: text(h.raw), segments: arr(h.segments).filter((s) => typeof s.text === 'string').map((s) => ({ text: s.text, conf: num(s.conf) })),
    edited: text(h.edited), corrected: text(h.corrected),
    diff: arr(h.diff).filter((d) => ['wrong', 'missing', 'extra'].includes(d.type)).map((d) => ({ word: text(d.word, 200), heard: text(d.heard, 200), type: d.type })),
    match: Number.isFinite(h.match) ? h.match : null, feedback: text(h.feedback), band: cleanBand(h.band ?? ''), notes: text(h.notes),
    mockId: text(h.mockId, 80), hasAudio: false, pinned: h.pinned === true
  };
}

async function importBackup(file) {
  let json;
  try { json = JSON.parse(await file.text()); } catch { toast('File này không phải JSON hợp lệ.'); return; }
  if (!json || json.app !== 'ielts-speaking' || !Array.isArray(json.history)) { toast('File này không phải bản sao lưu của ứng dụng.'); return; }
  // Gộp vào dữ liệu đang có: mục trùng thì giữ bản trên máy này.
  const merge = (key, incoming, id) => {
    const mine = loadList(key);
    const seen = new Set(mine.map((x) => x[id]));
    const added = incoming.filter((x) => x && !seen.has(x[id]) && seen.add(x[id]));
    return { all: [...mine, ...added], added: added.length };
  };
  const history = merge(KEYS.history, arr(json.history).map(cleanRecord).filter(Boolean), 'id');
  const custom = merge(KEYS.custom, arr(json.customQuestions).filter((q) => text(q.id) && text(q.text) && [1, 2, 3].includes(q.part))
    .map((q) => ({ id: text(q.id, 80), part: q.part, topic: text(q.topic, 200) || 'Của tôi', text: text(q.text, 2000), ...(q.part === 2 ? { points: Array.isArray(q.points) ? q.points.filter((p) => typeof p === 'string') : [], explain: text(q.explain, 2000) } : {}) })), 'id');
  const book = merge(KEYS.words, arr(json.words).filter((w) => text(w.word)).map((w) => ({
    word: text(w.word, 100), heard: text(w.heard, 200), src: Array.isArray(w.src) ? w.src.filter((s) => typeof s === 'string') : [], box: Math.min(REVIEW_DAYS.length - 1, Math.floor(num(w.box))),
    due: /^\d{4}-\d\d-\d\d$/.test(w.due) ? w.due : dayKey(), last: text(w.last, 20), ignored: w.ignored === true
  })), 'word');
  const exams = merge(KEYS.exams, arr(json.exams).filter((e) => text(e.id) && !isNaN(Date.parse(e.at))).map((e) => ({ id: text(e.id, 80), at: e.at, feedback: text(e.feedback), band: cleanBand(e.band ?? '') })), 'id');
  if (settings.retention && history.all.some((h) => isExpired(h, settings.retention))
    && !confirm(`Máy này đang tự xóa bài cũ hơn ${settings.retention} ngày, nên các bài cũ trong bản sao lưu sẽ bị xóa ngay. Vẫn khôi phục? (Bấm Hủy để đổi thành "Không tự xóa" trước.)`)) return;
  const ok = [[KEYS.history, history], [KEYS.custom, custom], [KEYS.words, book], [KEYS.exams, exams]].every(([k, v]) => store(k, v.all));
  if (ok) toast(`Đã khôi phục: thêm ${history.added} bài luyện, ${custom.added} câu hỏi, ${book.added} từ`, 7000);
  cleanHistory();
  updateWordCount();
  if (!$('historyView').hidden) renderHistory();
  if (step === 1) renderPick();
}

/* ==========================================================================
   Sự kiện và cài đặt như ứng dụng
   ========================================================================== */
let installPrompt = null;

function bindFeatures() {
  updateWordCount();

  $('examStart').addEventListener('click', startMock);
  $('mockExit').addEventListener('click', exitMock);
  $('examBack').addEventListener('click', () => { examOpen = ''; showView('exam'); });
  $('examList').addEventListener('click', (e) => { const b = e.target.closest('[data-exam]'); if (b) { examOpen = b.dataset.exam; showView('exam'); } });
  $('examAnswers').addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    const h = b && loadList(KEYS.history).find((x) => x.id === b.dataset.open);
    if (h) openRecord(h, 3);
  });
  $('examPrompt').addEventListener('click', () => copyText(buildMockPrompt(examRecords(examOpen)), 'Đã sao chép prompt chấm cả bài. Dán vào Claude để chấm.'));
  $('examFeedback').addEventListener('change', (e) => {
    const band = parseBand(e.target.value);
    if (band) $('examBand').value = String(band);
    if (patchExam(examOpen, { feedback: e.target.value, ...(band ? { band } : {}) })) toast('Đã lưu nhận xét');
  });
  $('examBand').addEventListener('change', (e) => { const band = cleanBand(e.target.value); e.target.value = band ? String(band) : ''; patchExam(examOpen, { band }); });

  const popup = (e) => { const b = e.target.closest('[data-word]'); if (b) openWord(b.dataset.word, b.dataset.heard ? 'wrong' : 'ok', b.dataset.heard); };
  $('worstWords').addEventListener('click', popup);
  $('wordList').addEventListener('click', (e) => {
    const drop = e.target.closest('[data-drop]');
    if (drop) { patchWord(drop.dataset.drop, (x) => { x.ignored = true; }); renderWords(); toast(`Đã bỏ "${drop.dataset.drop}" khỏi sổ từ`); } else popup(e);
  });
  $('reviewCard').addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (!b || !reviewShown) return;
    const act = b.dataset.r;
    if (act === 'listen') sayWord(1, reviewShown);
    if (act === 'try') tryWord(reviewShown);
    if (act === 'more') openWord(reviewShown);
    if (act === 'yes' || act === 'no') {
      patchWord(reviewShown, (x) => {
        x.due = dayKey(act === 'yes' ? REVIEW_DAYS[Math.min(x.box + 1, REVIEW_DAYS.length - 1)] : 1);
        x.box = act === 'yes' ? Math.min(x.box + 1, REVIEW_DAYS.length - 1) : 0;
        x.last = dayKey();
      });
      renderWords();
    }
  });
  $('wordBody').addEventListener('click', (e) => { if (e.target.closest('[data-add]')) addWordManually($('wordDialog').dataset.word); });
  $('wordDialog').addEventListener('close', () => { if (!$('wordsView').hidden) updateWordCount(); });

  $('compareDialog').addEventListener('close', () => { $('compareBody').textContent = ''; compareUrls.forEach((u) => URL.revokeObjectURL(u)); compareUrls = []; });

  $$('[data-backup]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.backup === 'export') exportBackup(); else $('importFile').click(); }));
  $('importFile').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await importBackup(f); });

  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (!$('progressView').hidden) drawCharts(); }, 200); });

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; $('installBtn').hidden = false; });
  window.addEventListener('appinstalled', () => { installPrompt = null; $('installBtn').hidden = true; });
  $('installBtn').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $('installBtn').hidden = true;
  });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker:', err));
  }
}
