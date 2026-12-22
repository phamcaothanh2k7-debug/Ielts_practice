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
    ['Máy nghe khớp', (h) => (Number.isFinite(h.match) ? `${h.match}%` : '–')], ['Im lặng', (h) => (h.pauses && !h.pauses.unclear ? `${h.pauses.ratio}%` : '–')], ['Band', (h) => h.band || '–']
  ];
  $('compareBody').innerHTML = `<p class="qtext" lang="en">${esc(question)}</p><p class="muted small">Bạn đã luyện câu này ${list.length} lần.</p>
    <table class="table"><thead><tr><td></td>${pair.map((h, i) => `<th scope="col">${i ? 'Mới nhất' : 'Lần đầu'}<br><small>${esc(dateText(h.at))}</small></th>`).join('')}</tr></thead>
    <tbody>${rows.map(([name, f]) => `<tr><th scope="row">${name}</th>${pair.map((h) => `<td>${esc(f(h))}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${pair.map((h, i) => `<h3>${i ? 'Mới nhất' : 'Lần đầu'}</h3><div data-side="${i}"></div><div class="transcript" lang="en">${esc(h.edited || '(chưa có script)')}</div>`).join('')}`;
  openDialog($('compareDialog'));
  pair.forEach(async (h, i) => {
    const blob = await audioDb.get(h.id);
    const slot = $('compareBody').querySelector(`[data-side="${i}"]`);
    if (!slot || !$('compareDialog').hasAttribute('open')) return;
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
/* Tên tiêu chí và mẫu nhận diện trong nhận xét. */
const CRITERIA = {
  fc: ['Fluency & Coherence', 'fluency(?:\\s*(?:&|and|\\/|và)\\s*coherence)?'],
  lr: ['Lexical Resource', 'lexical\\s+resource'],
  gra: ['Grammatical Range & Accuracy', 'grammatical\\s+range(?:\\s*(?:&|and|,|\\/|và)\\s*accuracy)?'],
  p: ['Pronunciation', 'pronunciation']
};
const SCORE_LINES = `Kết thúc bằng đúng 5 dòng sau, chỉ thay X.X bằng điểm:\n${Object.values(CRITERIA).map(([name]) => `${name}: X.X`).join('\n')}\nOverall Band: X.X`;

/* Tìm điểm đứng ngay sau tên tiêu chí. Số nguyên phải đứng riêng, để "Pronunciation: 3 lỗi" không thành band 3. */
function findScore(source, label, { lineStart = true, last = true, link = '[:=|–—-]+' } = {}) {
  const rx = new RegExp(`${lineStart ? '(?:^|\\n)[\\s>#*_|•\\-\\d.)]*' : ''}${label}[\\s*_]*(?:\\([^)\\n]*\\))?[\\s*_]*(?:${link})[\\s*_]*(?:band\\s*)?([1-9](?:[.,]\\d+)?)([^\\n]*)`, 'gi');
  const goal = /nâng|đạt|mục tiêu|lên|target|reach|improve/i; // "để đạt overall 7.0" là mục tiêu, không phải điểm
  const found = [...source.matchAll(rx)]
    .filter((m) => lineStart || !goal.test(source.slice(Math.max(0, m.index - 25), m.index)))
    .filter(([, n, rest]) => !/^[\d%]/.test(rest) && (/[.,]\d/.test(n) || /^[\s*_]*(?:$|\/\s*9|[.,;|()–—-])/.test(rest)))
    .map((m) => cleanBand(m[1])).filter(Boolean);
  return found.length ? found[last ? found.length - 1 : 0] : null;
}
/* Ưu tiên dòng "Overall Band: X.X", rồi tới dòng bắt đầu bằng Overall, cuối cùng mới tìm giữa câu. */
function parseBand(source) {
  const t = String(source);
  return findScore(t, 'overall\\s+band(?:\\s+score)?', { link: '[:=]' })
    || findScore(t, 'overall(?:\\s+(?:band|score))*')
    || findScore(t, 'overall(?:\\s+(?:band|score))*', { lineStart: false, last: false, link: '(?:[:=|–—~≈-]|là|is|khoảng|ước tính|ước lượng|\\s)+' });
}
function parseScores(source) {
  const criteria = {};
  for (const [key, [, label]] of Object.entries(CRITERIA)) {
    const v = findScore(String(source), label);
    if (v) criteria[key] = v;
  }
  return { band: parseBand(source), criteria: Object.keys(criteria).length ? criteria : null };
}
const mergeScores = (old, now) => ({ band: now.band || old.band || null, criteria: now.criteria ? { ...(old.criteria || {}), ...now.criteria } : old.criteria || null });
function cleanCriteria(c) {
  const out = {};
  for (const key of Object.keys(CRITERIA)) { const v = cleanBand((c || {})[key] ?? ''); if (v) out[key] = v; }
  return Object.keys(out).length ? out : null;
}
const criteriaText = (c) => Object.entries(CRITERIA).filter(([k]) => c && c[k]).map(([k, [name]]) => `${name} ${c[k]}`).join(', ');
function fillScores(root, { band, criteria }) {
  $$('[data-score]', root).forEach((el) => {
    const v = el.dataset.score === 'band' ? band : (criteria || {})[el.dataset.score];
    el.value = v ? String(v) : '';
  });
}
function readScores(root) {
  const v = Object.fromEntries($$('[data-score]', root).map((el) => [el.dataset.score, el.value]));
  return { band: cleanBand(v.band), criteria: cleanCriteria(v) };
}

/* ==========================================================================
   Chấm phát âm bằng Gemini: Claude không nhận file âm thanh, Gemini thì có.
   Trang không gọi API; người dùng tự đính kèm file và dán prompt.
   ========================================================================== */
/* WAV PCM 16 bit, một kênh: định dạng phổ biến nhất (Chrome ghi ra WebM, không phải nơi nào cũng nhận). */
function wavFrom(samples, rate) {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const tag = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  tag(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, 'data'); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([view], { type: 'audio/wav' });
}
const audioExt = (blob) => (/wav/.test(blob.type) ? 'wav' : /mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm');
async function geminiFile(session) {
  let blob = session.blob;
  try {
    const audio = await decodeAudio(blob);
    blob = wavFrom(audio.getChannelData(0), audio.sampleRate);
  } catch (err) { console.warn('Đổi sang WAV:', err); } // không đổi được thì dùng file gốc
  return new File([blob], `ielts-part${session.question.part}-${fileStamp(session.at)}.${audioExt(blob)}`, { type: blob.type });
}

function buildPronPrompt(s) {
  const script = s.edited.trim();
  const q = s.question;
  return `Bạn là giám khảo IELTS Speaking và giáo viên ngữ âm. Tôi đính kèm file ghi âm bài nói của tôi. Hãy nghe kỹ file đó và chỉ đánh giá phát âm, nhận xét bằng tiếng Việt. Nếu bạn không thấy hoặc không nghe được file, hãy nói ngay và dừng lại, đừng chấm từ script.

## Câu hỏi (Part ${q.part})
${questionText(q)}

${script ? `## Những gì tôi nói (tôi tự ghi, có thể sai)
<transcript>
${script}
</transcript>` : `## Script
Tôi chưa có script. Trước tiên hãy chép lại nguyên văn những gì tôi nói bằng tiếng Anh, giữ nguyên lỗi ngữ pháp và cả um, uh.`}

## Yêu cầu
1. Bảng các từ tôi đọc sai hoặc không rõ: từ, thời điểm trong file (phút:giây), tôi đọc thành âm gì, IPA đúng (${settings.accent === 'en-GB' ? 'Anh-Anh' : 'Anh-Mỹ'}), cách sửa cho người Việt.
2. Nhận xét âm cuối, trọng âm từ, trọng âm câu, nối âm, ngữ điệu và ngắt nhịp, mỗi ý kèm ví dụ trong bài.
3. Giọng địa phương không phải là lỗi nếu vẫn dễ hiểu. Chỗ nào nghe không chắc thì ghi "không chắc", đừng đoán.
4. Ước lượng band Pronunciation theo tiêu chí IELTS, kèm lý do.
5. Nêu 3 việc nên luyện trước và một câu để luyện cho mỗi việc.
6. Kết thúc bằng đúng dòng sau, chỉ thay X.X bằng điểm:
Pronunciation: X.X`;
}

/* Điểm phát âm từ Gemini có nghe audio nên được ưu tiên hơn điểm Claude suy đoán từ script. */
function withPron(scores, pron) {
  const p = (parseScores(pron || '').criteria || {}).p;
  return p ? { ...scores, criteria: { ...(scores.criteria || {}), p } } : scores;
}

/* Thẻ nằm ở bước Phân tích; bài có ghi âm mà chưa có script thì hiện từ bước Sửa script. */
function renderGemini() {
  const card = $('geminiCard');
  if (step === 4) $('claudeCard').before(card);
  else $('fillerDetail').after(card);
  card.hidden = !(step === 4 || (step === 3 && S.blob));
  $('geminiReady').hidden = !S.blob;
  $('geminiNone').hidden = Boolean(S.blob);
  $('geminiNoScript').hidden = Boolean(S.edited.trim());
  if ($('pron').value !== S.pron) $('pron').value = S.pron;
  if ($('geminiBox').open && S.question) $('geminiPrompt').textContent = buildPronPrompt(S);
}

function bindGemini() {
  const file = async (button) => {
    button.disabled = true;
    try { return await geminiFile(S); } finally { button.disabled = false; }
  };
  $('geminiBtn').addEventListener('click', async (e) => {
    const session = S;
    if (!session.blob) return;
    const copied = copyText(buildPronPrompt(session), 'Đã copy prompt và tải file ghi âm. Mở Gemini, đính kèm file rồi dán prompt.');
    const f = await file(e.currentTarget);
    await copied;
    downloadBlob(f, f.name);
    session.audioSafe = true;
  });
  // Trên điện thoại có thể gửi thẳng file sang ứng dụng Gemini.
  let canShare = false;
  try { canShare = PHONE && navigator.canShare({ files: [new File(['x'], 'a.wav', { type: 'audio/wav' })] }); } catch { /* không hỗ trợ */ }
  $('geminiShare').hidden = !canShare;
  $('geminiShare').addEventListener('click', async (e) => {
    if (!S.blob) return;
    const copied = copyText(buildPronPrompt(S), 'Đã copy prompt. Chọn Gemini rồi dán prompt vào.');
    const f = await file(e.currentTarget);
    await copied;
    try { await navigator.share({ files: [f] }); } catch (err) {
      if (err.name !== 'AbortError') toast('Không chia sẻ được file. Hãy dùng nút tải file.');
    }
  });
  $('geminiRecord').addEventListener('click', () => {
    if (!leaveSession()) return;
    setSetting('recMode', PHONE ? 'audio' : 'both');
    syncSettings();
    retry();
  });
  $('geminiBox').addEventListener('toggle', renderGemini);
  $('pron').addEventListener('input', (e) => {
    S.pron = e.target.value;
    Object.assign(S, withPron({ band: S.band, criteria: S.criteria }, S.pron));
    fillScores($('sessionScores'), S);
    if (step === 4) $('promptText').textContent = buildPrompt(recordOf(S));
    persistSoon();
  });
}

/* ==========================================================================
   Khoảng lặng trong file ghi âm (dữ liệu về độ trôi chảy)
   ========================================================================== */
/* Đo năng lượng từng khung 20 ms, ngưỡng tự chỉnh theo độ ồn của bản ghi. */
function pausesFrom(samples, rate) {
  const size = Math.round(rate * 0.02);
  const db = [];
  for (let i = 0; i + size <= samples.length; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += samples[j] * samples[j];
    db.push(10 * Math.log10(sum / size + 1e-10));
  }
  if (db.length < 50) return { unclear: true };
  const sorted = [...db].sort((a, b) => a - b);
  const floor = sorted[Math.floor(db.length * 0.1)];
  const peak = sorted[Math.floor(db.length * 0.95)];
  if (peak < -60 || peak - floor < 10) return { unclear: true };
  const limit = Math.max(floor + (peak - floor) * 0.35, peak - 35);
  const runs = [];
  db.forEach((v) => {
    const on = v > limit;
    const r = runs[runs.length - 1];
    if (r && r.on === on) r.n++;
    else runs.push({ on, n: 1 });
  });
  // Tiếng động ngắn dưới 60 ms (click, hơi thở) không tính là tiếng nói.
  const speech = [];
  let at = 0;
  for (const r of runs) { if (r.on && r.n >= 3) speech.push([at, at + r.n]); at += r.n; }
  if (!speech.length) return { unclear: true };
  const sec = (n) => Math.round(n * 2) / 100;
  const list = [];
  for (let i = 1; i < speech.length; i++) {
    const n = speech[i][0] - speech[i - 1][1];
    if (n >= 25) list.push([sec(speech[i - 1][1]), sec(n)]);
  }
  const silence = list.reduce((t, x) => t + x[1], 0);
  const span = sec(speech[speech.length - 1][1] - speech[0][0]);
  return {
    lead: sec(speech[0][0]), count: list.length, long: list.filter((x) => x[1] >= 1).length, silence: Math.round(silence * 10) / 10, span,
    ratio: Math.round((silence / span) * 100), list: [...list].sort((a, b) => b[1] - a[1]).slice(0, 12).sort((a, b) => a[0] - b[0])
  };
}
/* Giải mã file ghi âm về 16 kHz. */
async function decodeAudio(blob) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Ctx) throw new Error('Trình duyệt không giải mã được âm thanh');
  const bytes = await blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const p = new Ctx(1, 1, 16000).decodeAudioData(bytes, resolve, reject);
    if (p && p.catch) p.catch(reject);
  });
}
async function measurePauses(blob) {
  const audio = await decodeAudio(blob);
  return pausesFrom(audio.getChannelData(0), audio.sampleRate);
}
async function ensurePauses(session) {
  if (session.pauses || session.measuring || !session.blob) return;
  session.measuring = true;
  try { session.pauses = await measurePauses(session.blob); } catch (err) { console.warn('Đo khoảng lặng:', err); session.pauses = { unclear: true }; }
  session.measuring = false;
  if (session.saved) patchHistory(session.id, { pauses: session.pauses });
  if (session === S && step === 4) renderFluency();
}
function pauseText(p) {
  if (!p || p.unclear) return '';
  return `${p.count} lần dừng từ 0,5 giây, trong đó ${p.long} lần từ 1 giây; tổng im lặng ${p.silence} giây (${p.ratio}% thời gian nói)${p.lead >= 1 ? `; bắt đầu nói sau ${p.lead} giây` : ''}`;
}
function renderFluency() {
  const p = S.pauses;
  const box = $('fluencyBody');
  if (!p) box.innerHTML = `<p class="muted">${S.blob || S.audioStored ? 'Đang đo khoảng lặng…' : 'Cần có file ghi âm để đo những chỗ ngập ngừng.'}</p>`;
  else if (p.unclear) box.innerHTML = '<p class="muted">Không đo được khoảng lặng vì bản ghi quá ồn, quá nhỏ hoặc quá ngắn.</p>';
  else {
    box.innerHTML = `<p>Bạn dừng <b>${p.count} lần</b> từ 0,5 giây trở lên, trong đó <b>${p.long} lần</b> từ 1 giây. Khoảng lặng chiếm <b>${p.ratio}%</b> thời gian nói.${p.lead >= 2 ? ` Bạn mất ${p.lead} giây mới bắt đầu nói.` : ''}</p>
      ${p.list.length ? `<p class="muted small">Bấm để nghe lại từ ngay trước chỗ dừng:</p><div class="chips">${p.list.map(([at, n]) => `<button type="button" class="chip" data-seek="${at}">${mmss(at)} <span>dừng ${n.toFixed(1)} giây</span></button>`).join('')}</div>` : ''}
      <p class="muted small">Dừng ngắn giữa các ý là bình thường. Điều cần giảm là dừng lâu giữa câu để tìm từ.</p>`;
  }
  $('promptText').textContent = buildPrompt(recordOf(S));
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
  const unseen = (t) => Math.min(3, p1.filter((q) => q.topic === t && !done.has(q.text)).length);
  const p1Topics = shuffle(topicsOf(p1, 3)).sort((a, b) => unseen(b) - unseen(a)).slice(0, 2); // chủ đề còn nhiều câu chưa luyện đi trước
  const one = p1Topics.flatMap((t) => fresh(p1.filter((q) => q.topic === t)).slice(0, 3));
  const p3Topics = topicsOf(p3, 1);
  const cards = part(2);
  const linked = cards.filter((q) => p3Topics.includes(q.topic));
  const two = fresh(linked.length ? linked : cards).slice(0, 1);
  const topic = two[0] && p3Topics.includes(two[0].topic) ? two[0].topic : shuffle(p3Topics)[0];
  const three = fresh(p3.filter((q) => q.topic === topic)).slice(0, 4);
  return [...(one.length ? one : fresh(p1).slice(0, 6)), ...two, ...three];
}

const pendingMock = () => {
  const m = load(KEYS.mock, null);
  if (!m || !Array.isArray(m.queue) || typeof m.id !== 'string') return null;
  const queue = m.queue.filter((q) => q && str(q.text) && [1, 2, 3].includes(q.part));
  let index = Math.max(0, Number(m.index) || 0);
  // Câu vừa trả lời xong ngay trước khi trang bị đóng thì không hỏi lại.
  const answered = new Set(loadList(KEYS.history).filter((h) => h.mockId === m.id).map((h) => h.question));
  while (index < queue.length && answered.has(queue[index].text)) index++;
  return index < queue.length ? { id: m.id, queue, index } : null;
};
const dropMock = () => { try { localStorage.removeItem(KEYS.mock); } catch { /* bộ nhớ bị chặn */ } };
function renderMockResume() {
  const m = mock.active ? null : pendingMock();
  $$('[data-mock-resume]').forEach((el) => {
    el.hidden = !m;
    if (m) el.querySelector('p').textContent = `Đã xong ${m.index}/${m.queue.length} câu. Thi tiếp từ Part ${m.queue[m.index].part}.`;
  });
}

function startMock() {
  if (pendingMock() && !confirm('Bạn có một bài thi đang dở. Bắt đầu bài mới? Các câu đã trả lời vẫn được lưu.')) return;
  const queue = buildExam();
  if (!queue.length) { toast('Chưa có đủ câu hỏi để thi thử.'); return; }
  runMock({ id: `m-${uid()}`, queue, index: 0 });
}
function resumeMock() {
  const m = pendingMock();
  if (blockedByRecording()) return;
  if (m) runMock(m);
  else renderMockResume();
}

async function runMock(state) {
  if (!leaveSession()) return;
  if ($('examView').hidden) showView('exam');
  unlockAudio();
  $('examNotice').hidden = true;
  if (micMode() !== 'text') {
    $('examStart').disabled = true;
    try { closeStream(await openMic()); } catch (err) {
      $('examNotice').hidden = false;
      $('examNotice').textContent = micError(err);
      $('examNotice').scrollIntoView({ block: 'center' });
      return;
    } finally { $('examStart').disabled = false; }
  }
  if (mock.active) return;
  Object.assign(mock, { active: true, ...state });
  mockAsk();
}

function mockAsk() {
  const q = mock.queue[mock.index];
  const token = ++mock.token;
  store(KEYS.mock, { id: mock.id, queue: mock.queue, index: mock.index });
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
  ensurePauses(session);
  if (session.blob && !session.audioSafe && !settings.keepAudio) session.audioSafe = true; // người dùng đã chọn không lưu
  if (mock.active && session === S) mockNext();
}

function mockNext() {
  if (!mock.active) return;
  mock.index++;
  if (mock.index < mock.queue.length) mockAsk();
  else { dropMock(); endMock('Đã hoàn thành bài thi thử'); }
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
  if (!confirm('Thoát thi thử? Các câu đã trả lời xong được lưu và bạn có thể thi tiếp sau. Câu đang làm sẽ được hỏi lại.')) return;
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

/* --- Sửa script của cả bài thi trên một trang --- */
let examUrls = [];
const examEdits = new Map(); // id -> script đang gõ, chưa lưu
let examEditTimer = 0;
function releaseExamAudio() {
  examUrls.forEach((u) => URL.revokeObjectURL(u));
  examUrls = [];
}
function flushExamEdits() {
  clearTimeout(examEditTimer);
  for (const [id, value] of [...examEdits]) {
    examEdits.delete(id);
    const all = loadList(KEYS.history);
    const i = all.findIndex((h) => h.id === id);
    if (i < 0) continue;
    const session = sessionFromRecord(all[i]);
    session.edited = value;
    all[i] = recordOf(session);
    const ok = store(KEYS.history, all);
    if (ok && S.id === id) S.edited = value; // bài này cũng đang mở ở phần luyện tập
    if (ok && all[i].raw) syncWords(id, all[i].diff);
    const li = $('examAnswers').querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (li) {
      li.querySelector('[data-info]').textContent = answerInfo(all[i]);
      li.querySelector('[data-saved]').textContent = ok ? 'Đã lưu' : 'Chưa lưu được';
    }
  }
}
const answerInfo = (h) => [h.duration ? `${mmss(h.duration)} / ${mmss(h.limit)}` : '', h.wpm ? `${h.wpm} WPM` : '', `${fillerTotal(h.fillers)} từ đệm`, h.pauses && !h.pauses.unclear ? `${h.pauses.long} lần dừng lâu` : '', (h.diff || []).length ? `${h.diff.length} chỗ lệch` : ''].filter(Boolean).join(' · ');

function renderExam() {
  releaseExamAudio();
  renderMockResume();
  const records = examOpen ? examRecords(examOpen) : [];
  if (!records.length) examOpen = '';
  $('examHome').hidden = Boolean(examOpen);
  $('examResult').hidden = !examOpen;
  renderVoiceNote();
  if (examOpen) {
    const info = examInfo(examOpen);
    $('examMeta').textContent = `${dateText(records[0].at)}, ${records.length} câu, tổng thời gian nói ${mmss(records.reduce((t, h) => t + (h.duration || 0), 0))}`;
    $('examAnswers').innerHTML = records.map((h, i) => `<li data-id="${esc(h.id)}">
      <p class="qmeta">Câu ${i + 1} · Part ${esc(h.part)} · ${esc(h.topic)}</p><p lang="en"><b>${esc(h.question)}</b></p>
      <p class="muted small" data-info>${esc(answerInfo(h))}</p>
      <div data-slot>${h.hasAudio ? '' : '<p class="muted small">Không có file ghi âm.</p>'}</div>
      <textarea rows="4" lang="en" spellcheck="false" data-edit aria-label="Script câu ${i + 1}" placeholder="Nghe lại rồi gõ những gì bạn đã nói">${esc(h.edited)}</textarea>
      <div class="actions"><button type="button" class="btn sm" data-open="${esc(h.id)}">Phân tích câu này</button><span class="muted small" data-saved role="status"></span></div></li>`).join('');
    records.filter((h) => h.hasAudio).forEach(async (h) => {
      const blob = await audioDb.get(h.id);
      const slot = $('examAnswers').querySelector(`[data-id="${CSS.escape(h.id)}"] [data-slot]`);
      if (!slot || slot.childElementCount || $('examView').hidden) return;
      if (blob) slot.append(audioElement(blob, examUrls));
      else slot.innerHTML = '<p class="muted small">File ghi âm không còn trên trình duyệt này.</p>';
    });
    $('examFeedback').value = info.feedback || '';
    fillScores($('examScores'), info);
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

Thời lượng: ${h.duration ? `${mmss(h.duration)} / ${mmss(h.limit)}` : 'không ghi âm'}; tốc độ: ${h.wpm ? `${h.wpm} WPM` : 'không có'}; từ đệm: ${fillerTotal(h.fillers) ? fillerText(h.fillers) : 'không có'}${pauseText(h.pauses) ? `; khoảng lặng: ${pauseText(h.pauses)}` : ''}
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
7. ${SCORE_LINES}`;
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
/* Khi người dùng xóa một bài, sổ từ không đếm bài đó nữa. */
function forgetSource(sessionId) {
  const book = loadList(KEYS.words).map((x) => ({ ...x, src: (Array.isArray(x.src) ? x.src : []).filter((s) => s !== sessionId) }));
  store(KEYS.words, book.filter((x) => x.src.length || x.last || x.ignored));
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
      <div class="actions center"><button type="button" class="btn" data-r="listen">Nghe mẫu</button>${SR ? '<button type="button" class="btn primary" data-r="try">Nói thử</button>' : ''}<button type="button" class="btn quiet" data-r="more">Xem chi tiết</button></div>
      <p id="tryResult" class="muted small" role="status">${SR ? 'Hãy nói thử trước để biết máy có nghe ra từ này không.' : ''}</p>
      ${tips.map((t) => `<p class="small"><b>${esc(t.title)}:</b> ${esc(t.tip)}</p>`).join('')}
      <div class="actions center"><button type="button" class="btn" data-r="no">Chưa rõ, ôn lại ngày mai</button><button type="button" class="btn ${SR ? '' : 'primary'}" data-r="yes">Đã nói rõ</button></div>`;
    const shown = item.word;
    lookup(shown).then((e) => { if (e && reviewShown === shown && $('reviewIpa') && e.form === shown) $('reviewIpa').textContent = e.ipa; }).catch(() => {});
  } else {
    reviewShown = '';
    box.innerHTML = all.length ? '<p><b>Hôm nay bạn đã ôn xong.</b></p><p class="muted">Từ mới sẽ tự thêm vào khi bạn phân tích bài nói.</p>'
      : '<p><b>Sổ từ đang trống.</b></p><p class="muted">Những từ máy nghe sai ở bước Phân tích sẽ tự thêm vào đây để bạn ôn lại.</p>';
  }
  $('wordListTitle').hidden = !all.length;
  $('wordList').innerHTML = all.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.word.localeCompare(b.word))).map((x) => `<li>
    <button type="button" class="q" data-word="${esc(x.word)}" data-heard="${esc(x.heard)}"><span lang="en">${esc(x.word)}</span><small>${(x.src || []).some((s) => s !== 'manual') ? `Sai trong ${x.src.filter((s) => s !== 'manual').length} bài · ` : ''}${x.due <= dayKey() ? 'Cần ôn hôm nay' : `Ôn lại ${esc(String(x.due).split('-').reverse().join('/'))}`}</small></button>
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
    if (ok && !finished && out.isConnected) { // nghe đúng rồi: nút chính chuyển sang "Đã nói rõ"
      $('reviewCard').querySelector('[data-r=yes]').classList.add('primary');
      $('reviewCard').querySelector('[data-r=try]').classList.remove('primary');
    }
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
const focusVisible = (el) => { try { return el.matches(':focus-visible'); } catch { return true; } };
function renderProgress() {
  const all = loadList(KEYS.history).filter((h) => !isNaN(Date.parse(h.at))).sort(byDate);
  const minutes = all.reduce((t, h) => t + (Number(h.duration) || 0), 0) / 60;
  const single = all.filter((h) => !h.mockId);
  const groups = new Map();
  all.filter((h) => h.mockId).forEach((h) => groups.set(h.mockId, [...(groups.get(h.mockId) || []), h]));
  $('progressStats').innerHTML = '';

  // Mỗi bài luyện lẻ là một điểm; cả bài thi thử gộp thành một điểm.
  const sum = (list, f) => list.reduce((t, h) => t + (Number(f(h)) || 0), 0);
  const unit = (list, label) => {
    const timed = list.filter((h) => h.duration >= 3 && h.wordCount >= 5);
    const quiet = list.filter((h) => h.pauses && !h.pauses.unclear);
    const wordsIn = sum(timed, (h) => h.wordCount);
    return {
      at: list[0].at, label,
      wpm: timed.length ? Math.round(wordsIn / (sum(timed, (h) => h.duration) / 60)) : null,
      filler: timed.length ? Math.round((sum(timed, (h) => fillerTotal(h.fillers)) / wordsIn) * 1000) / 10 : null,
      silence: quiet.length ? Math.round((sum(quiet, (h) => h.pauses.silence) / sum(quiet, (h) => h.pauses.span)) * 100) : null
    };
  };
  const units = [...single.map((h) => unit([h], h.question)), ...[...groups.values()].map((l) => unit(l, `Thi thử (${l.length} câu)`))].sort(byDate);
  const scored = [...all.map((h) => ({ at: h.at, band: h.band, criteria: h.criteria, label: h.question })), ...loadList(KEYS.exams).map((e) => ({ at: e.at, band: e.band, criteria: e.criteria, label: 'Thi thử trọn bài' }))].sort(byDate);
  const series = (list, f) => list.filter((x) => Number.isFinite(f(x))).map((x) => ({ at: x.at, value: f(x), label: x.label }));
  const bands = series(scored, (x) => x.band || NaN);
  $('progressStats').innerHTML = [
    ['Chuỗi ngày học', `${streakOf(all)} ngày`], ['Bài luyện lẻ', single.length], ['Bài thi thử', groups.size],
    ['Tổng thời gian nói', `${Math.round(minutes)} phút`], ['Band gần nhất', bands.length ? bands[bands.length - 1].value.toFixed(1) : '–']
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');

  progressCharts = [
    ['chartWpm', { name: 'Tốc độ nói', unit: 'WPM', points: series(units, (x) => x.wpm ?? NaN) }],
    ['chartFiller', { name: 'Từ đệm', unit: 'mỗi 100 từ', points: series(units, (x) => x.filler ?? NaN) }],
    ['chartSilence', { name: 'Khoảng lặng', unit: '%', points: series(units, (x) => x.silence ?? NaN) }],
    ['chartBand', { name: 'Band Overall', unit: '', points: bands, min: 1, max: 9 }]
  ];
  renderCriteria(scored.filter((x) => x.criteria), series);
  drawCharts();

  const worst = activeWords().map((x) => ({ ...x, n: (x.src || []).filter((s) => s !== 'manual').length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 12);
  $('worstWords').innerHTML = worst.length
    ? worst.map((x) => `<button type="button" class="chip" data-word="${esc(x.word)}" data-heard="${esc(x.heard)}">${esc(x.word)} <span>${x.n} bài</span></button>`).join('')
    : '<p class="muted">Chưa có dữ liệu. Các từ máy nghe sai sẽ hiện ở đây.</p>';
}
/* Bốn tiêu chí: bốn biểu đồ nhỏ cùng thang điểm, để so được với nhau mà không cần phân biệt bằng màu. */
function renderCriteria(scored, series) {
  const box = $('criteriaBody');
  if (!scored.length) {
    box.innerHTML = '<p class="muted">Chưa có dữ liệu. Copy prompt, nhờ Claude chấm rồi dán nhận xét về; điểm từng tiêu chí sẽ tự được đọc.</p>';
    return;
  }
  const latest = scored[scored.length - 1].criteria;
  const marks = Object.keys(CRITERIA).filter((k) => latest[k]);
  const low = Math.min(...marks.map((k) => latest[k]));
  const weak = marks.filter((k) => latest[k] === low);
  const all = scored.flatMap((x) => Object.values(x.criteria));
  const domain = [Math.max(1, Math.floor(Math.min(...all) - 0.5)), Math.min(9, Math.ceil(Math.max(...all) + 0.5))];
  box.innerHTML = `<p>${marks.length > 1 && weak.length < marks.length ? `Thấp nhất ở lần chấm gần đây: <b>${esc(weak.map((k) => CRITERIA[k][0]).join(', '))}</b> (${low.toFixed(1)}).` : marks.length > 1 ? 'Các tiêu chí ở lần chấm gần đây đang bằng nhau.' : ''}</p>
    <div class="multiples">${Object.entries(CRITERIA).map(([k, [name]]) => `<div><h3>${esc(name)}</h3><div class="chart" id="chart-${k}"></div></div>`).join('')}</div>`;
  Object.entries(CRITERIA).forEach(([k, [name]]) => progressCharts.push([`chart-${k}`, { name, unit: '', points: series(scored, (x) => x.criteria[k] || NaN), domain }]));
}
const drawCharts = () => progressCharts.forEach(([id, o]) => lineChart($(id), o));

/* Biểu đồ đường một chuỗi: mỗi điểm là một bài, theo thứ tự thời gian. */
function lineChart(box, { name, unit, points, min, max, domain }) {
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
  let stepSize = [0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((s) => s >= rough) || 500;
  let lo = Math.floor(Math.min(...vals) / stepSize) * stepSize;
  let hi = Math.ceil(Math.max(...vals) / stepSize) * stepSize;
  if (hi === lo) { hi += stepSize; lo -= stepSize; }
  lo = Math.max(min ?? 0, lo);
  if (max !== undefined) hi = Math.min(max, hi);
  if (domain) { [lo, hi] = domain; stepSize = 1; }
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
  svg.addEventListener('focus', () => { if (focusVisible(svg)) show(last); });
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

function cleanPauses(p) {
  if (!p || typeof p !== 'object' || !num(p.span)) return null;
  const out = Object.fromEntries(['lead', 'count', 'long', 'silence', 'span', 'ratio'].map((k) => [k, num(p[k])]));
  return { ...out, list: (Array.isArray(p.list) ? p.list : []).filter((x) => Array.isArray(x)).slice(0, 12).map((x) => [num(x[0]), num(x[1])]) };
}
/* Những cài đặt trong bản sao lưu khác với máy này và có giá trị hợp lệ (so với các ô trong hộp Cài đặt). */
function settingsFrom(saved) {
  const out = [];
  if (!saved || typeof saved !== 'object') return out;
  for (const path of new Set($$('[data-setting]').map((el) => el.dataset.setting))) {
    if (path === 'recMode') continue; // tùy từng máy: điện thoại và máy tính dùng micro khác nhau
    const el = document.querySelector(`[data-setting="${path}"]`);
    const v = path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), saved);
    const ok = el.type === 'checkbox' ? typeof v === 'boolean' : ['string', 'number'].includes(typeof v) && [...el.options].some((o) => o.value === String(v));
    if (!ok) continue;
    const value = typeof getSetting(path) === 'number' ? Number(v) : v;
    if (value !== getSetting(path)) out.push([path, value]);
  }
  return out;
}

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
    match: Number.isFinite(h.match) ? h.match : null, feedback: text(h.feedback), pron: text(h.pron), band: cleanBand(h.band ?? ''), criteria: cleanCriteria(h.criteria), pauses: cleanPauses(h.pauses), notes: text(h.notes),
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
  const exams = merge(KEYS.exams, arr(json.exams).filter((e) => text(e.id) && !isNaN(Date.parse(e.at))).map((e) => ({ id: text(e.id, 80), at: e.at, feedback: text(e.feedback), band: cleanBand(e.band ?? ''), criteria: cleanCriteria(e.criteria) })), 'id');
  let changes = settingsFrom(json.settings);
  if (changes.length && !confirm('Dùng luôn cài đặt trong bản sao lưu (giọng, thời gian, thời hạn lưu…)? Bấm Hủy để giữ cài đặt của máy này.')) changes = [];
  const keepDays = Number((changes.find(([path]) => path === 'retention') || [0, settings.retention])[1]);
  if (keepDays && history.all.some((h) => isExpired(h, keepDays))
    && !confirm(`Cài đặt đang là tự xóa bài cũ hơn ${keepDays} ngày, nên các bài cũ trong bản sao lưu sẽ bị xóa ngay. Vẫn khôi phục? (Bấm Hủy để đổi thành "Không tự xóa" trước.)`)) return;
  const ok = [[KEYS.history, history], [KEYS.custom, custom], [KEYS.words, book], [KEYS.exams, exams]].every(([k, v]) => store(k, v.all));
  if (ok) {
    changes.forEach(([path, value]) => setSetting(path, value));
    if (changes.length) { syncSettings(); dictCache.clear(); renderVoiceNote(); }
    toast(`Đã khôi phục: thêm ${history.added} bài luyện, ${custom.added} câu hỏi, ${book.added} từ${changes.length ? ', và cài đặt' : ''}`, 7000);
  }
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
  bindGemini();
  updateWordCount();

  $('examStart').addEventListener('click', startMock);
  $('mockExit').addEventListener('click', exitMock);
  $('examBack').addEventListener('click', () => { examOpen = ''; showView('exam'); });
  $('examList').addEventListener('click', (e) => { const b = e.target.closest('[data-exam]'); if (b) { examOpen = b.dataset.exam; showView('exam'); } });
  $('examAnswers').addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b) flushExamEdits();
    const h = b && loadList(KEYS.history).find((x) => x.id === b.dataset.open);
    if (h) openRecord(h, 4);
  });
  $('examPrompt').addEventListener('click', () => { flushExamEdits(); copyText(buildMockPrompt(examRecords(examOpen)), 'Đã sao chép prompt chấm cả bài. Dán vào Claude để chấm.'); });
  $('examFeedback').addEventListener('change', (e) => {
    const scores = mergeScores(examInfo(examOpen), parseScores(e.target.value));
    fillScores($('examScores'), scores);
    if (patchExam(examOpen, { feedback: e.target.value, ...scores })) toast('Đã lưu nhận xét');
  });
  $('examScores').addEventListener('change', () => { const scores = readScores($('examScores')); fillScores($('examScores'), scores); patchExam(examOpen, scores); });
  $('examAnswers').addEventListener('input', (e) => {
    const li = e.target.closest('[data-id]');
    if (!li || !e.target.matches('[data-edit]')) return;
    examEdits.set(li.dataset.id, e.target.value);
    li.querySelector('[data-saved]').textContent = 'Đang lưu…';
    clearTimeout(examEditTimer);
    examEditTimer = setTimeout(flushExamEdits, 500);
  });
  $$('[data-mock]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mock === 'resume') { resumeMock(); return; }
    dropMock();
    renderMockResume();
  }));
  $('fluencyBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-seek]');
    if (!b) return;
    if (!S.url) { toast('File ghi âm không còn trên trình duyệt này.'); return; }
    stopSpeaking();
    $('player').currentTime = Math.max(0, Number(b.dataset.seek) - 1.5);
    $('player').play().catch(() => {});
  });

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
