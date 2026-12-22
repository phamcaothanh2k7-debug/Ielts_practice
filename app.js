'use strict';

/* ==========================================================================
   Dữ liệu dự phòng: chỉ dùng khi không đọc được thư mục data/
   (mở bằng file:// hoặc tải lỗi). Dữ liệu chính nằm trong data/.
   ========================================================================== */
const FALLBACK = {
  questions: {
    part1: [
      { topic: 'Work & Study', questions: ['Do you work or are you a student?', 'What do you like most about it?', 'What would you like to change about your daily work or studies?'] },
      { topic: 'Hometown', questions: ['Where is your hometown?', 'What do you like most about your hometown?', 'Has your hometown changed much since you were a child?'] },
      { topic: 'Technology', questions: ['How often do you use your phone each day?', 'What kinds of apps do you find most useful?'] },
      { topic: 'Health', questions: ['What do you do to stay healthy?', 'Do you usually get enough sleep?'] }
    ],
    part2: [
      { topic: 'Travel', title: 'Describe a memorable trip you have taken.', points: ['where you went', 'who you went with', 'what you did there'], explain: 'and explain why the trip was memorable.' },
      { topic: 'People', title: 'Describe a person who has had a positive influence on you.', points: ['who this person is', 'how you know them', 'what they are like'], explain: 'and explain how they have influenced you.' },
      { topic: 'Education', title: 'Describe a skill you would like to learn.', points: ['what the skill is', 'how you would learn it', 'how long it might take'], explain: 'and explain why you want to learn it.' }
    ],
    part3: [
      { topic: 'Travel & Tourism', questions: ['How does tourism affect local communities?', 'Do you think travel makes people more open-minded?'] },
      { topic: 'Education', questions: ['What makes someone a good teacher?', 'Could online learning ever replace traditional classrooms?'] },
      { topic: 'Technology & Society', questions: ['In what ways has technology changed the way people communicate?', 'Do you think people rely too much on technology nowadays?'] }
    ]
  },
  rubric: [
    '# Tiêu chí chấm IELTS Speaking (tóm tắt)',
    'Bốn tiêu chí, mỗi tiêu chí 25%: Overall là trung bình cộng, làm tròn đến 0.5.',
    '- Fluency & Coherence: nói dài, ít ngập ngừng và lặp từ, dùng từ nối phù hợp, phát triển ý mạch lạc.',
    '- Lexical Resource: vốn từ rộng, chính xác, collocation tự nhiên, biết diễn đạt lại.',
    '- Grammatical Range & Accuracy: đa dạng cấu trúc, nhiều câu không lỗi.',
    '- Pronunciation: dễ hiểu, rõ âm cuối, trọng âm và ngữ điệu tự nhiên.'
  ].join('\n'),
  tips: [
    { id: 'th', title: 'Âm /θ/ và /ð/ (th)', ipa: '/θ/ /ð/', pattern: 'th', ipaPattern: '[θð]', tip: 'Đặt đầu lưỡi giữa hai hàm răng rồi thổi hơi. /ð/ rung cổ họng, /θ/ không rung.', examples: [{ word: 'think', ipa: '/θɪŋk/' }, { word: 'they', ipa: '/ðeɪ/' }] },
    { id: 'ed', title: 'Đuôi -ed', ipa: '/t/ /d/ /ɪd/', pattern: '^.*[aeiouy].*ed$', exclude: ['need', 'speed', 'indeed'], tip: 'Đọc /ɪd/ sau t, d; /t/ sau âm vô thanh; /d/ trong các trường hợp còn lại.', examples: [{ word: 'wanted', ipa: '/ˈwɒntɪd/' }, { word: 'worked', ipa: '/wɜːkt/' }] },
    { id: 's', title: 'Đuôi -s, -es', ipa: '/s/ /z/ /ɪz/', pattern: '^.{2,}[^siu]s$', exclude: ['yes', 'was', 'has', 'always'], tip: 'Đừng nuốt âm cuối. Đọc /s/ sau âm vô thanh, /z/ sau âm hữu thanh, /ɪz/ sau âm xì.', examples: [{ word: 'books', ipa: '/bʊks/' }, { word: 'friends', ipa: '/frendz/' }] },
    { id: 'i', title: 'Âm /iː/ dài và /ɪ/ ngắn', ipa: '/iː/ /ɪ/', pattern: '(ee|ea)[^r]|^[^aeiou]*i[^aeiou]{1,2}$', tip: 'Âm /iː/ kéo dài, khóe miệng căng; /ɪ/ rất ngắn, miệng thả lỏng.', examples: [{ word: 'leave', ipa: '/liːv/' }, { word: 'live', ipa: '/lɪv/' }] },
    { id: 'lr', title: 'Âm /l/ và /r/', ipa: '/l/ /r/', pattern: '^(l|r|[bcfgp][lr])|l$', tip: 'Âm /l/ chạm đầu lưỡi vào lợi trên; /r/ cong lưỡi về sau và không chạm vòm miệng.', examples: [{ word: 'light', ipa: '/laɪt/' }, { word: 'right', ipa: '/raɪt/' }] }
  ]
};

/* ==========================================================================
   Tiện ích
   ========================================================================== */
const $ = (id) => document.getElementById(id);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const mmss = (sec) => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const clockText = (sec) => mmss(sec).padStart(5, '0');
const dateText = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? 'Không rõ ngày' : d.toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
};

function toast(message, ms = 4500) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  $('toasts').append(el);
  setTimeout(() => el.remove(), ms);
}

async function copyText(text, okMessage) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.className = 'copy-helper';
    document.body.append(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
  }
  toast(ok ? okMessage : 'Trình duyệt chặn sao chép. Hãy bôi đen và sao chép thủ công.');
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const fileStamp = (iso) => {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return isNaN(d) ? 'ielts' : `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

/* ==========================================================================
   Lưu trữ
   ========================================================================== */
const KEYS = { settings: 'ielts.settings', custom: 'ielts.customQuestions', history: 'ielts.history' };

function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch { return fallback; }
}
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    toast('Không lưu được: bộ nhớ trình duyệt đã đầy hoặc bị chặn. Hãy xuất báo cáo rồi xóa bớt bài cũ.', 7000);
    return false;
  }
}
const loadList = (key) => {
  const v = load(key, []);
  return Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [];
};

const DEFAULTS = {
  accent: 'en-US', limits: { 1: 45, 2: 120, 3: 60 }, prep: 60,
  autoStop: true, autoRecord: true, beep: true, recMode: 'both',
  ttsRate: 0.9, retention: 30, skipPunctuation: true
};
const savedSettings = load(KEYS.settings, {});
const settings = { ...DEFAULTS, ...savedSettings, limits: { ...DEFAULTS.limits, ...(savedSettings.limits || {}) } };

const getSetting = (path) => path.split('.').reduce((o, k) => o[k], settings);
function setSetting(path, value) {
  const parts = path.split('.');
  const last = parts.pop();
  parts.reduce((o, k) => o[k], settings)[last] = value;
  store(KEYS.settings, settings);
}
function syncSettings() {
  $$('[data-setting]').forEach((el) => {
    const v = getSetting(el.dataset.setting);
    if (el.type === 'checkbox') el.checked = Boolean(v);
    else el.value = String(v);
  });
}

/* Dọn bài cũ: không đụng tới cài đặt, câu hỏi tự thêm và bài đã ghim. */
function isExpired(item, days) {
  const at = Date.parse(item.at);
  return days > 0 && !item.pinned && !isNaN(at) && Date.now() - at > days * 86400000;
}
function cleanHistory() {
  const days = Number(settings.retention);
  const all = loadList(KEYS.history);
  const kept = all.filter((h) => !isExpired(h, days));
  const removed = all.length - kept.length;
  if (removed && store(KEYS.history, kept)) {
    toast(`Đã tự động dọn ${removed} bài luyện cũ hơn ${days} ngày`);
  }
  updateHistoryCount();
}
function updateHistoryCount() {
  const n = loadList(KEYS.history).length;
  $('historyCount').textContent = n ? `(${n})` : '';
}

/* ==========================================================================
   Trạng thái
   ========================================================================== */
const data = { questions: [], rubric: FALLBACK.rubric, tips: FALLBACK.tips };
const filter = { part: '0', topic: '' };
let step = 1;
let picked = null;
let S = newSession(null);

function newSession(question) {
  return {
    id: uid(), at: null, question, segments: [], raw: '', edited: '', corrected: '',
    duration: 0, limit: 0, blob: null, url: '', phase: 'idle',
    issues: null, grammarFor: null, feedback: '', pinned: false, saved: false, deleted: false
  };
}
const isBusy = () => ['starting', 'prep', 'ready', 'rec', 'stopping'].includes(S.phase);

/* ==========================================================================
   Tải dữ liệu từ data/
   ========================================================================== */
const str = (v) => (typeof v === 'string' ? v.trim() : '');

function normalizeQuestions(json) {
  const out = [];
  for (const part of [1, 2, 3]) {
    const groups = json && json[`part${part}`];
    if (!Array.isArray(groups)) continue;
    groups.forEach((g, i) => {
      if (!g) return;
      const topic = str(g.topic) || 'Khác';
      if (part === 2) {
        if (str(g.title)) {
          out.push({ id: `p2-${i}`, part, topic, text: str(g.title), points: Array.isArray(g.points) ? g.points.map(str).filter(Boolean) : [], explain: str(g.explain) });
        }
      } else if (Array.isArray(g.questions)) {
        g.questions.map(str).filter(Boolean).forEach((text, j) => out.push({ id: `p${part}-${i}-${j}`, part, topic, text }));
      }
    });
  }
  if (!out.length) throw new Error('không có câu hỏi hợp lệ');
  return out;
}

function normalizeTips(json) {
  if (!Array.isArray(json)) throw new Error('phải là một danh sách');
  return json.filter((t) => t && str(t.title)).map((t) => {
    const rx = (p) => { try { return p ? new RegExp(p, 'i') : null; } catch { return null; } };
    return {
      title: str(t.title), ipa: str(t.ipa), tip: str(t.tip),
      pattern: rx(t.pattern), ipaPattern: rx(t.ipaPattern),
      exclude: new Set((Array.isArray(t.exclude) ? t.exclude : []).map((x) => String(x).toLowerCase())),
      examples: Array.isArray(t.examples) ? t.examples.filter((e) => e && str(e.word)) : []
    };
  });
}

async function loadData() {
  const failed = [];
  const get = async (file, parse, use, fallback) => {
    try {
      const res = await fetch(`data/${file}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      use(parse(await res.text()));
    } catch (err) {
      console.warn(`data/${file}:`, err);
      const reason = err instanceof SyntaxError ? 'sai cú pháp JSON' : err instanceof TypeError ? 'không tải được' : err.message;
      failed.push(`${file} (${reason})`);
      use(fallback);
    }
  };
  await Promise.all([
    get('questions.json', (t) => normalizeQuestions(JSON.parse(t)), (v) => { data.questions = v; }, normalizeQuestions(FALLBACK.questions)),
    get('pronunciation_tips.json', (t) => normalizeTips(JSON.parse(t)), (v) => { data.tips = v; }, normalizeTips(FALLBACK.tips)),
    get('rubric.md', (t) => { if (!t.trim()) throw new Error('file trống'); return t.trim(); }, (v) => { data.rubric = v; }, FALLBACK.rubric)
  ]);
  if (failed.length) {
    $('dataNotice').hidden = false;
    $('dataNotice').textContent = location.protocol === 'file:'
      ? 'Bạn đang mở file trực tiếp nên trình duyệt không đọc được thư mục data/. Ứng dụng đang dùng bộ câu hỏi rút gọn; hãy chạy qua GitHub Pages hoặc máy chủ cục bộ để dùng đầy đủ.'
      : `Đang dùng dữ liệu dự phòng cho: ${failed.join(', ')}. Hãy kiểm tra lại các file này trong thư mục data/.`;
  }
}

/* ==========================================================================
   Điều hướng
   ========================================================================== */
function canOpen(n) {
  if (n === 1) return true;
  if (!S.question) return false;
  if (n === 4) return Boolean(S.edited.trim());
  return true;
}

function renderSteps() {
  $$('#steps button').forEach((b) => {
    const n = Number(b.dataset.step);
    b.disabled = (isBusy() && n !== step) || !canOpen(n);
    b.classList.toggle('done', n < step);
    if (n === step) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
}

function go(n, focus = true) {
  if (!canOpen(n) || (isBusy() && n !== step)) return;
  stopSpeaking();
  $('player').pause();
  step = n;
  for (let i = 1; i <= 4; i++) $(`step${i}`).hidden = i !== n;
  showHistory(false);
  if (n > 1) $$('[data-question]').forEach((el) => { el.innerHTML = questionHtml(S.question); });
  if (n === 1) renderPick();
  if (n === 2) { placePlayer('step2'); renderRecorder(); }
  if (n === 3) { placePlayer('step3'); renderEditor(); }
  if (n === 4) openAnalysis();
  renderSteps();
  if (focus) {
    window.scrollTo(0, 0);
    $(`h${n}`).focus({ preventScroll: true });
  }
}

function placePlayer(where) {
  const card = $('playerCard');
  const anchor = where === 'step2' ? $('recNotice') : $('step3').querySelector('[data-question]');
  anchor.after(card);
  card.hidden = !S.url;
}

function questionHtml(q) {
  const cue = q.points && q.points.length
    ? `<div class="cue" lang="en">You should say:<ul>${q.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>${esc(q.explain)}</div>` : '';
  return `<p class="qmeta">Part ${q.part} · ${esc(q.topic)}</p><p class="qtext" lang="en">${esc(q.text)}</p>${cue}`;
}

/* ==========================================================================
   Bước 1: chọn câu hỏi
   ========================================================================== */
const customQuestions = () => loadList(KEYS.custom).filter((q) => str(q.text) && [1, 2, 3].includes(q.part));

function filteredQuestions(ignoreTopic = false) {
  const mine = customQuestions().map((q) => ({ ...q, custom: true }));
  let list = filter.part === 'mine' ? mine : [...mine, ...data.questions];
  if (['1', '2', '3'].includes(filter.part)) list = list.filter((q) => q.part === Number(filter.part));
  if (!ignoreTopic && filter.topic) list = list.filter((q) => q.topic === filter.topic);
  return list;
}

function renderPick() {
  $$('#partFilter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.part === filter.part)));
  const topics = [...new Set(filteredQuestions(true).map((q) => q.topic))].sort((a, b) => a.localeCompare(b));
  if (!topics.includes(filter.topic)) filter.topic = '';
  $('topicFilter').innerHTML = '<option value="">Tất cả chủ đề</option>' + topics.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  $('topicFilter').value = filter.topic;

  const list = filteredQuestions();
  $('listCount').textContent = list.length ? `${list.length} câu hỏi` : '';
  $('questionList').innerHTML = list.length
    ? list.map((q) => `<li><button type="button" class="q" data-id="${esc(q.id)}" aria-pressed="${Boolean(picked && picked.id === q.id)}"><span lang="en">${esc(q.text)}</span><small>Part ${q.part} · ${esc(q.topic)}${q.custom ? ' · Của tôi' : ''}</small></button>${q.custom ? `<button type="button" class="btn quiet danger sm" data-del="${esc(q.id)}" aria-label="Xóa câu hỏi: ${esc(q.text)}">Xóa</button>` : ''}</li>`).join('')
    : `<li class="empty">${filter.part === 'mine' ? 'Bạn chưa thêm câu hỏi nào. Dùng mục "Thêm câu hỏi của tôi" để bắt đầu.' : 'Không có câu hỏi nào khớp bộ lọc.'}</li>`;
  renderPicked();
}

function timeSelect(path, label, options) {
  return `<label class="field">${label}<select data-setting="${path}">${options.map((s) => `<option value="${s}">${s % 60 ? (s > 60 ? `1 phút ${s - 60}` : `${s} giây`) : `${s / 60} phút`}</option>`).join('')}</select></label>`;
}

function renderPicked() {
  const box = $('pickedCard');
  if (!picked) {
    box.innerHTML = '<p class="muted">Chọn một câu trong danh sách, hoặc để máy chọn giúp.</p><div class="actions"><button type="button" class="btn primary" data-act="random">Chọn ngẫu nhiên</button></div>';
    return;
  }
  const times = picked.part === 1 ? timeSelect('limits.1', 'Thời gian nói', [30, 45, 60])
    : picked.part === 2 ? timeSelect('prep', 'Chuẩn bị', [30, 60, 90]) + timeSelect('limits.2', 'Thời gian nói', [60, 90, 120])
      : timeSelect('limits.3', 'Thời gian nói', [45, 60, 90]);
  box.innerHTML = `${questionHtml(picked)}<div class="row pick-settings">${times}</div>
    <div class="actions"><button type="button" class="btn primary" data-act="start">Luyện câu này</button><button type="button" class="btn" data-act="random">Chọn ngẫu nhiên</button></div>`;
  syncSettings();
}

function pickRandom() {
  const list = filteredQuestions();
  if (!list.length) { toast('Không có câu hỏi nào khớp bộ lọc.'); return; }
  const pool = list.length > 1 && picked ? list.filter((q) => q.id !== picked.id) : list;
  picked = pool[Math.floor(Math.random() * pool.length)];
  renderPick();
}

function startQuestion(q) {
  if (S.question && S.question.id === q.id && S.question.text === q.text && !S.saved) { go(2); return; }
  if (S.edited.trim() && !S.saved && !confirm('Bài đang luyện chưa được phân tích và lưu. Bỏ bài này để sang câu mới?')) return;
  resetSession(q);
  go(2);
}

function resetSession(q) {
  if (S.url) URL.revokeObjectURL(S.url);
  $('player').removeAttribute('src');
  $('player').load();
  S = newSession(q);
  notice('');
}

/* ==========================================================================
   Bước 2: đồng hồ, thu âm, nhận diện giọng nói
   ========================================================================== */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const rec = { media: null, stream: null, chunks: [], sr: null, live: [], interim: '', startedAt: 0, endsAt: 0, ticker: 0, beeped: false, token: 0, srStopped: true };
let audioCtx = null;

function notice(html) {
  $('recNotice').hidden = !html;
  $('recNotice').innerHTML = html;
}

function unlockAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = audioCtx || new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}
function beep(times = 1) {
  if (!settings.beep || !audioCtx) return;
  for (let i = 0; i < times; i++) {
    const t = audioCtx.currentTime + i * 0.25;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}

const partLimit = () => settings.limits[S.question.part];
const minTime = (part, limit) => (part === 2 ? Math.min(90, limit * 0.75) : limit * 0.4);

/* Vẽ đồng hồ: total = tổng giây, left = giây còn lại (âm nếu nói lố). */
function drawClock(label, total, left, running) {
  const over = left < 0;
  $('timerLabel').textContent = label;
  $('clock').textContent = over ? `+${clockText(Math.floor(-left))}` : clockText(Math.ceil(left));
  $('timer').dataset.tone = !running ? 'idle' : left <= 0 ? 'red' : left <= 15 ? 'amber' : 'green';
  $('barFill').style.width = `${Math.min(100, Math.max(0, (1 - left / total) * 100))}%`;
  $('barRight').textContent = mmss(total);
  const mark = S.question.part === 2 && S.phase !== 'prep' && total > 90;
  $('barMark').hidden = $('barMarkLabel').hidden = !mark;
  if (mark) $('barMark').style.left = `${(90 / total) * 100}%`;
}

function renderRecorder() {
  const p = S.phase;
  const part2 = S.question.part === 2;
  const btn = (act, text, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}">${text}</button>`;
  const start = settings.recMode === 'text' ? 'Bắt đầu nói' : 'Bắt đầu ghi âm';
  $('recActions').innerHTML =
    p === 'idle' ? (part2 ? btn('prep', 'Bắt đầu chuẩn bị', 'primary') + btn('rec', 'Bỏ qua chuẩn bị, nói luôn') : btn('rec', start, 'primary')) + btn('type', 'Tự gõ script', 'quiet')
      : p === 'prep' ? btn('rec', 'Nói luôn', 'primary') + btn('cancel', 'Hủy')
        : p === 'ready' ? btn('rec', start, 'primary') + btn('cancel', 'Hủy')
          : p === 'rec' ? btn('stop', 'Dừng', 'stop')
            : p === 'done' ? btn('edit', 'Tiếp tục: sửa script', 'primary') + btn('redo', 'Ghi âm lại')
              : '<button type="button" class="btn" disabled>Đang xử lý…</button>';
  $('autoRecordRow').hidden = !part2;
  if (p === 'idle' || p === 'starting') {
    drawClock(part2 ? `Chuẩn bị ${mmss(settings.prep)}, sau đó nói tối đa ${mmss(partLimit())}` : `Nói tối đa ${mmss(partLimit())}`, partLimit(), partLimit(), false);
  } else if (p === 'ready') {
    drawClock('Hết giờ chuẩn bị. Bấm ghi âm khi sẵn sàng.', partLimit(), partLimit(), false);
  } else if (p === 'done') {
    drawClock(`Bạn đã nói ${mmss(S.duration)} / ${mmss(S.limit)}`, S.limit, S.limit - S.duration, true);
    $('clock').textContent = clockText(S.duration);
    $('timer').dataset.tone = { ok: 'green', short: 'amber', over: 'red' }[timeStatus(S).key] || 'idle';
  }
  $('playerCard').hidden = !S.url;
  renderLive();
  renderSteps();
}

const segmentHtml = (list) => list.map((s) => (s.conf > 0 && s.conf < 0.75 ? `<span class="unsure" title="Độ chắc chắn ${Math.round(s.conf * 100)}%">${esc(s.text)}</span>` : esc(s.text))).join(' ');

function renderLive() {
  const listening = S.phase === 'rec' || S.phase === 'stopping';
  const list = listening ? [...S.segments, ...rec.live] : S.segments;
  const interim = listening && rec.interim ? ` <span class="interim">${esc(rec.interim)}</span>` : '';
  let empty = 'Lời bạn nói sẽ hiện ở đây.';
  if (!SR) empty = 'Trình duyệt này không hỗ trợ chép lời tự động. Hãy dùng Chrome hoặc Edge, hoặc ghi âm rồi tự gõ script ở bước 3.';
  else if (settings.recMode === 'audio') empty = 'Đang chọn chế độ chỉ ghi âm. Bạn sẽ tự gõ script ở bước 3.';
  else if (S.phase === 'done') empty = 'Máy không nghe được từ nào. Bạn vẫn có thể tự gõ script ở bước 3.';
  else if (S.phase === 'rec') empty = 'Đang nghe…';
  $('live').innerHTML = list.length || interim ? segmentHtml(list) + interim : `<span class="placeholder">${empty}</span>`;
}

function micError(err) {
  const map = {
    NotAllowedError: 'Trình duyệt chưa được phép dùng micro. Bấm biểu tượng bên trái thanh địa chỉ, cho phép Micro rồi thử lại.',
    NotFoundError: 'Không tìm thấy micro. Hãy cắm hoặc bật micro rồi thử lại.',
    NotReadableError: 'Micro đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng đó rồi thử lại.',
    Insecure: 'Chỉ ghi âm được khi mở trang qua https:// hoặc localhost.'
  };
  return map[err.name] || `Không mở được micro (${err.name || 'lỗi không rõ'}).`;
}

async function openMic() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error(), { name: 'Insecure' });
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
}
const closeStream = (s) => s && s.getTracks().forEach((t) => t.stop());

async function startPrep() {
  unlockAudio();
  stopSpeaking();
  const token = ++rec.token;
  S.phase = 'starting';
  renderRecorder();
  // Xin quyền micro trước để không mất giây nào khi tự chuyển sang ghi âm.
  if (settings.autoRecord && settings.recMode !== 'text') {
    try { closeStream(await openMic()); } catch (err) {
      if (token !== rec.token) return;
      S.phase = 'idle';
      notice(esc(micError(err)));
      renderRecorder();
      return;
    }
    if (token !== rec.token) return;
  }
  notice('');
  S.phase = 'prep';
  const total = Number(settings.prep);
  const end = performance.now() + total * 1000;
  renderRecorder();
  const tick = () => {
    const left = (end - performance.now()) / 1000;
    if (left > 0) { drawClock('Thời gian chuẩn bị', total, left, true); return; }
    clearInterval(rec.ticker);
    beep(1);
    if (settings.autoRecord) startRecording();
    else { S.phase = 'ready'; renderRecorder(); }
  };
  tick();
  clearInterval(rec.ticker);
  rec.ticker = setInterval(tick, 200);
}

function cancelPrep() {
  rec.token++;
  clearInterval(rec.ticker);
  S.phase = 'idle';
  renderRecorder();
}

async function startRecording() {
  if (S.phase === 'rec' || S.phase === 'stopping') return;
  clearInterval(rec.ticker);
  unlockAudio();
  stopSpeaking();
  $('player').pause();
  const token = ++rec.token;
  const wantText = settings.recMode !== 'audio' && Boolean(SR);
  const wantAudio = settings.recMode !== 'text';
  if (!wantAudio && !SR) {
    S.phase = 'idle';
    notice('Trình duyệt này không hỗ trợ chép lời. Hãy đổi chế độ ghi trong Cài đặt hoặc dùng Chrome/Edge.');
    renderRecorder();
    return;
  }
  S.phase = 'starting';
  renderRecorder();
  notice(SR ? '' : 'Trình duyệt này không hỗ trợ chép lời tự động, nên chỉ ghi âm. Để có bản chép lời, hãy dùng Chrome hoặc Edge.');

  rec.media = null;
  rec.chunks = [];
  if (wantAudio) {
    try {
      const stream = await openMic();
      if (token !== rec.token) { closeStream(stream); return; }
      rec.stream = stream;
      if (!window.MediaRecorder) throw Object.assign(new Error(), { name: 'MediaRecorder không được hỗ trợ' });
      const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t));
      rec.media = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      rec.media.ondataavailable = (e) => { if (e.data.size) rec.chunks.push(e.data); };
      rec.media.start(1000);
    } catch (err) {
      if (token !== rec.token) return;
      closeStream(rec.stream);
      rec.stream = null;
      rec.media = null;
      S.phase = 'idle';
      notice(esc(micError(err)));
      renderRecorder();
      return;
    }
  }

  // Micro đã mở: bắt đầu một lượt nói mới.
  if (S.url) URL.revokeObjectURL(S.url);
  Object.assign(S, { segments: [], raw: '', edited: '', corrected: '', issues: null, grammarFor: null, blob: null, url: '', duration: 0, at: new Date().toISOString(), limit: Number(partLimit()) });
  rec.live = [];
  rec.interim = '';
  rec.beeped = false;
  rec.startedAt = performance.now();
  S.phase = 'rec';
  if (wantText) startRecognition(token);
  renderRecorder();
  const tick = () => {
    const left = S.limit - (performance.now() - rec.startedAt) / 1000;
    drawClock(left < 0 ? 'Đã quá giờ' : settings.recMode === 'text' ? 'Đang nghe' : 'Đang ghi âm', S.limit, left, true);
    if (left <= 0 && !rec.beeped) {
      rec.beeped = true;
      beep(2);
      if (settings.autoStop) stopRecording();
    }
  };
  tick();
  rec.ticker = setInterval(tick, 200);
}

function startRecognition(token) {
  let quickEnds = 0;
  rec.srStopped = false;
  const run = () => {
    const sr = new SR();
    const began = performance.now();
    rec.sr = sr;
    sr.lang = settings.accent;
    sr.continuous = true;
    sr.interimResults = true;
    sr.onresult = (e) => {
      if (token !== rec.token || rec.sr !== sr) return;
      const finals = [];
      let interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const text = e.results[i][0].transcript.trim();
        if (!text) continue;
        if (!e.results[i].isFinal) { interim += ` ${text}`; continue; }
        const conf = e.results[i][0].confidence || 0;
        const prev = finals[finals.length - 1];
        // Chrome trên Android gửi lại cả câu dài dần: thay đoạn trước thay vì nối thêm.
        if (prev && /android/i.test(navigator.userAgent) && text.toLowerCase().startsWith(prev.text.toLowerCase())) finals.pop();
        finals.push({ text, conf });
      }
      rec.live = finals;
      rec.interim = interim.trim();
      renderLive();
    };
    sr.onerror = (e) => {
      if (token !== rec.token || e.error === 'no-speech' || e.error === 'aborted') return;
      rec.srStopped = true;
      const map = {
        'not-allowed': 'Trình duyệt chặn nhận diện giọng nói. Hãy cho phép Micro rồi ghi âm lại.',
        'service-not-allowed': 'Trình duyệt này không cho phép dịch vụ nhận diện giọng nói. Hãy dùng Chrome hoặc Edge.',
        network: 'Không kết nối được dịch vụ nhận diện giọng nói. Hãy kiểm tra mạng, hoặc dùng Chrome/Edge.',
        'audio-capture': 'Nhận diện giọng nói không dùng được micro cùng lúc với ghi âm. Hãy chọn "Chỉ chép lời" hoặc "Chỉ ghi âm" trong Cài đặt.',
        'language-not-supported': 'Trình duyệt không hỗ trợ nhận diện giọng Anh đã chọn.'
      };
      notice(`${esc(map[e.error] || `Nhận diện giọng nói gặp lỗi (${e.error}).`)}${rec.media ? ' File ghi âm vẫn đang được lưu.' : ''}`);
    };
    sr.onend = () => {
      if (token !== rec.token || rec.sr !== sr) return;
      flushLive();
      quickEnds = performance.now() - began < 1000 ? quickEnds + 1 : 0;
      if (S.phase === 'rec' && !rec.srStopped && quickEnds < 5) {
        // Dịch vụ tự ngắt sau một lúc im lặng: nối lại để chép tiếp.
        setTimeout(() => { if (token === rec.token && S.phase === 'rec') run(); }, 150);
      } else {
        if (S.phase === 'rec' && quickEnds >= 5) notice('Nhận diện giọng nói liên tục bị ngắt nên đã tạm dừng. Bạn có thể tự gõ script ở bước 3.');
        rec.sr = null;
      }
      renderLive();
    };
    try { sr.start(); } catch (err) { console.warn('SpeechRecognition:', err); rec.sr = null; }
  };
  run();
}

function flushLive() {
  S.segments.push(...rec.live);
  if (rec.interim) S.segments.push({ text: rec.interim, conf: 0 });
  rec.live = [];
  rec.interim = '';
}

const waitFor = (test, ms) => new Promise((resolve) => {
  const end = performance.now() + ms;
  const check = () => (test() || performance.now() > end ? resolve() : setTimeout(check, 50));
  check();
});

async function stopRecording() {
  if (S.phase !== 'rec') return;
  S.duration = (performance.now() - rec.startedAt) / 1000;
  S.phase = 'stopping';
  clearInterval(rec.ticker);
  renderRecorder();

  if (rec.media && rec.media.state !== 'inactive') {
    const media = rec.media;
    await new Promise((resolve) => {
      media.onstop = resolve;
      setTimeout(resolve, 3000);
      media.stop();
    });
  }
  if (rec.media && rec.chunks.length) {
    S.blob = new Blob(rec.chunks, { type: rec.media.mimeType || 'audio/webm' });
    S.url = URL.createObjectURL(S.blob);
    setPlayer(S.url);
  }
  if (rec.sr) {
    try { rec.sr.stop(); } catch { /* đã dừng */ }
    await waitFor(() => !rec.sr, 2500); // chờ kết quả cuối cùng
  }
  rec.token++;
  if (rec.sr) { try { rec.sr.abort(); } catch { /* đã dừng */ } rec.sr = null; }
  flushLive();
  closeStream(rec.stream);
  rec.stream = null;
  S.raw = S.segments.map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim();
  S.edited = S.raw;
  S.phase = 'done';
  renderRecorder();
}

function setPlayer(url) {
  const a = $('player');
  // File webm từ MediaRecorder thiếu độ dài; tua tới cuối để trình duyệt tự tính.
  a.onloadedmetadata = () => {
    a.playbackRate = playRate;
    if (a.duration !== Infinity) return;
    a.ontimeupdate = () => { a.ontimeupdate = null; a.currentTime = 0; };
    a.currentTime = 1e7;
  };
  a.src = url;
}
let playRate = 1;

function redo() {
  if (S.edited.trim() && S.edited !== S.raw && !confirm('Ghi âm lại sẽ xóa bản ghi và script đã sửa. Tiếp tục?')) return;
  if (S.saved) resetSession(S.question);
  else {
    if (S.url) URL.revokeObjectURL(S.url);
    const q = S.question;
    S = newSession(q);
  }
  go(2);
}

/* ==========================================================================
   Bước 3: script và thống kê
   ========================================================================== */
const WORD_RE = /[A-Za-z0-9\u00C0-\u024F]+(?:['’][A-Za-z]+)*/g;
const words = (text) => text.match(WORD_RE) || [];
const FILLER_RES = [
  ['um', /\bu+m+\b|\buhm+\b/gi], ['uh', /\bu+h+\b/gi], ['er', /\be+r+m*\b/gi], ['hmm', /\bh+m+\b/gi],
  ['like', /\blike\b/gi], ['you know', /\byou know\b/gi], ['actually', /\bactually\b/gi], ['basically', /\bbasically\b/gi],
  ['I mean', /\bi mean\b/gi], ['kind of', /\bkind of\b/gi], ['sort of', /\bsort of\b/gi]
];
const PURE_FILLER = /^(u+m+|uhm+|u+h+|e+r+m*|h+m+|a+h+)$/i;

function countFillers(text) {
  const out = {};
  for (const [name, rx] of FILLER_RES) {
    const n = (text.match(rx) || []).length;
    if (n) out[name] = n;
  }
  return out;
}
const fillerTotal = (f) => Object.values(f || {}).reduce((a, b) => a + b, 0);
const fillerText = (f) => Object.entries(f || {}).map(([k, v]) => `${k} (${v})`).join(', ');
const wpmOf = (s) => (s.duration >= 3 ? Math.round(words(s.edited).length / (s.duration / 60)) : 0);

function timeStatus(s) {
  const part = s.question ? s.question.part : s.part;
  if (!s.duration) return { key: 'none', text: 'Không ghi âm' };
  if (s.duration > s.limit + 1) return { key: 'over', text: `Nói lố ${mmss(s.duration - s.limit)}` };
  if (s.duration < minTime(part, s.limit)) return { key: 'short', text: `Thiếu, nên đạt ${mmss(minTime(part, s.limit))}` };
  return { key: 'ok', text: 'Đạt' };
}

function renderEditor() {
  $('rawBox').innerHTML = S.raw ? segmentHtml(S.segments) : '<span class="placeholder">Chưa có bản chép lời.</span>';
  $('edited').value = S.edited;
  renderStats();
}

function renderStats() {
  const n = words(S.edited).length;
  const wpm = wpmOf(S);
  const fillers = countFillers(S.edited);
  const st = timeStatus(S);
  const cls = { ok: 'good', short: 'warn', over: 'bad' }[st.key] || '';
  $('stats').innerHTML = [
    ['Số từ', n], ['Thời lượng', S.duration ? `${mmss(S.duration)} / ${mmss(S.limit)}` : '–'],
    ['Thời gian', st.text, cls], ['Tốc độ', wpm ? `${wpm} WPM` : '–'], ['Từ đệm', fillerTotal(fillers)]
  ].map(([k, v, c]) => `<div><dt>${k}</dt><dd class="${c || ''}">${esc(v)}</dd></div>`).join('');
  const pace = !wpm ? '' : wpm < 100 ? 'Tốc độ hơi chậm (thường khoảng 120–160 WPM).' : wpm > 180 ? 'Tốc độ khá nhanh, chú ý rõ âm cuối (thường khoảng 120–160 WPM).' : 'Tốc độ nói ổn.';
  const f = fillerText(fillers);
  $('fillerDetail').textContent = [f && `Từ đệm: ${f}. Số đếm "like" gồm cả khi nó là động từ.`, pace].filter(Boolean).join(' ');
  $('analyzeBtn').disabled = !S.edited.trim();
}

/* ==========================================================================
   Diff theo từ
   ========================================================================== */
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function numberWords(n) {
  if (n < 20) return [ONES[n]];
  if (n < 100) return n % 10 ? [TENS[Math.floor(n / 10)], ONES[n % 10]] : [TENS[n / 10]];
  if (n >= 1100 && n < 2100 && !(n >= 2000 && n < 2010) && n % 100) {
    const low = n % 100;
    return [...numberWords(Math.floor(n / 100)), ...(low < 10 ? ['oh'] : []), ...numberWords(low)];
  }
  if (n < 1000) return [ONES[Math.floor(n / 100)], 'hundred', ...(n % 100 ? numberWords(n % 100) : [])];
  return [...numberWords(Math.floor(n / 1000)), 'thousand', ...(n % 1000 ? numberWords(n % 1000) : [])];
}

const CONTRACTIONS = {
  "can't": 'can not', cannot: 'can not', "won't": 'will not', "shan't": 'shall not', "let's": 'let us',
  gonna: 'going to', wanna: 'want to', gotta: 'got to', ok: 'okay', theatre: 'theater', centre: 'center', metre: 'meter', litre: 'liter',
  programme: 'program', grey: 'gray', mum: 'mom'
};
const IS_WORDS = new Set(['it', 'he', 'she', 'that', 'there', 'what', 'who', 'here', 'where', 'how', 'when', 'everyone', 'everything', 'something']);
// Từ đồng âm: máy ghi khác chữ nhưng phát âm giống nhau, không tính là lỗi.
const HOMOPHONES = {};
[['to', 'too', 'two'], ['there', 'their'], ['your', 'youre'], ['here', 'hear'], ['by', 'buy', 'bye'], ['for', 'four'], ['know', 'no'], ['new', 'knew'],
  ['one', 'won'], ['right', 'write'], ['see', 'sea'], ['son', 'sun'], ['week', 'weak'], ['meet', 'meat'], ['wear', 'where'], ['whether', 'weather'],
  ['would', 'wood'], ['hole', 'whole'], ['our', 'hour'], ['peace', 'piece'], ['plane', 'plain'], ['road', 'rode'], ['eight', 'ate'], ['past', 'passed'],
  ['threw', 'through'], ['which', 'witch'], ['be', 'bee'], ['its', 'its'], ['break', 'brake'], ['sale', 'sail'], ['fair', 'fare']]
  .forEach((g) => g.forEach((w) => { HOMOPHONES[w] = g[0]; }));

function wordKeys(word) {
  const w = word.toLowerCase().replace(/’/g, "'");
  let parts;
  if (/^\d{1,6}$/.test(w)) parts = numberWords(Number(w));
  else if (Object.hasOwn(CONTRACTIONS, w)) parts = CONTRACTIONS[w].split(' ');
  else if (w.endsWith("n't")) parts = [w.slice(0, -3), 'not'];
  else {
    const m = w.match(/^(.+)'(m|re|ve|ll|d|s)$/);
    if (m && (m[2] !== 's' || IS_WORDS.has(m[1]))) parts = [m[1], { m: 'am', re: 'are', ve: 'have', ll: 'will', d: 'would', s: 'is' }[m[2]]];
    else parts = [w.replace(/'/g, '')];
  }
  return parts.map((p) => {
    let k = p;
    if (k.length >= 6) k = k.replace('our', 'or').replace(/is(e|ed|es|ing|ation)$/, 'iz$1');
    return Object.hasOwn(HOMOPHONES, k) ? HOMOPHONES[k] : k;
  });
}

function levenshtein(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/* So khớp có trọng số: ưu tiên ghép những từ viết gần giống nhau. */
function alignKeys(a, b) {
  const n = a.length;
  const m = b.length;
  const w = m + 1;
  const cost = new Float32Array((n + 1) * w);
  const dir = new Uint8Array((n + 1) * w); // 1 = ghép, 2 = bỏ a, 3 = thêm b
  const cache = new Map();
  const sub = (x, y) => {
    if (x === y) return 0;
    const key = `${x} ${y}`;
    let c = cache.get(key);
    if (c === undefined) {
      c = 1.6 - 0.9 * (1 - levenshtein(x, y) / Math.max(x.length, y.length));
      cache.set(key, c);
    }
    return c;
  };
  for (let i = 1; i <= n; i++) { cost[i * w] = i; dir[i * w] = 2; }
  for (let j = 1; j <= m; j++) { cost[j] = j; dir[j] = 3; }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const s = cost[(i - 1) * w + j - 1] + sub(a[i - 1], b[j - 1]);
      const d = cost[(i - 1) * w + j] + 1;
      const t = cost[i * w + j - 1] + 1;
      const best = Math.min(s, d, t);
      cost[i * w + j] = best;
      dir[i * w + j] = best === s ? 1 : best === d ? 2 : 3;
    }
  }
  const ops = [];
  let i = n;
  let j = m;
  while (i || j) {
    const d = dir[i * w + j];
    if (d === 1) { i--; j--; ops.push([i, j]); } else if (d === 2) { i--; ops.push([i, -1, j]); } else { j--; ops.push([-1, j]); }
  }
  return ops.reverse();
}

/* Trả về trạng thái từng từ trong bản đã sửa và các từ máy nghe thừa. */
function diffWords(rawSegments, edited) {
  const rawWords = rawSegments.flatMap((s) => words(s.text).map((t) => ({ text: t, conf: s.conf })));
  const out = [...edited.matchAll(WORD_RE)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length, type: 'ok', heard: '' }));
  const flat = (list) => list.flatMap((w, idx) => (PURE_FILLER.test(w.text) ? [] : wordKeys(w.text).map((key) => ({ key, idx }))));
  const A = flat(rawWords);
  const B = flat(out);
  const info = out.map(() => ({ eq: 0, sub: 0, miss: 0, raw: new Set() }));
  const lost = new Map(); // từ máy nghe -> vị trí chèn
  const usedRaw = new Set();
  for (const [i, j, at] of alignKeys(A.map((x) => x.key), B.map((x) => x.key))) {
    if (i >= 0 && j >= 0) {
      const inf = info[B[j].idx];
      inf[A[i].key === B[j].key ? 'eq' : 'sub']++;
      inf.raw.add(A[i].idx);
      usedRaw.add(A[i].idx);
    } else if (j >= 0) info[B[j].idx].miss++;
    else if (!lost.has(A[i].idx)) lost.set(A[i].idx, at < B.length ? B[at].idx : out.length);
  }
  out.forEach((w, k) => {
    const inf = info[k];
    if (PURE_FILLER.test(w.text)) { w.type = 'filler'; return; }
    const heard = [...inf.raw].map((r) => rawWords[r]);
    if (inf.sub || (inf.miss && inf.eq)) { w.type = 'wrong'; w.heard = heard.map((h) => h.text).join(' '); }
    else if (inf.miss) w.type = 'missing';
    else if (heard.some((h) => h.conf > 0 && h.conf < 0.75)) { w.type = 'low'; w.conf = Math.min(...heard.map((h) => h.conf || 1)); }
  });
  const extras = [...lost].filter(([r]) => !usedRaw.has(r)).map(([r, before]) => ({ text: rawWords[r].text, before }));
  return { words: out, extras };
}

function diffList(diff) {
  return [
    ...diff.words.filter((w) => w.type === 'wrong' || w.type === 'missing').map((w) => ({ word: w.text, heard: w.heard, type: w.type })),
    ...diff.extras.map((e) => ({ word: e.text, heard: e.text, type: 'extra' }))
  ];
}
const diffLine = (d) => (d.type === 'wrong' ? `"${d.word}": máy nghe thành "${d.heard}"` : d.type === 'missing' ? `"${d.word}": máy không nghe thấy` : `"${d.word}": máy nghe thừa`);

/* ==========================================================================
   Bước 4: phân tích
   ========================================================================== */
let currentDiff = { words: [], extras: [] };

function openAnalysis() {
  if (S.grammarFor !== S.edited) {
    S.corrected = S.edited;
    S.issues = null;
    S.grammarFor = S.edited;
    checkGrammar();
  }
  currentDiff = S.raw ? diffWords(S.segments, S.edited) : { words: [], extras: [] };
  renderDiff();
  renderGrammar();
  renderShadow();
  $('feedback').value = S.feedback;
  $('promptText').textContent = buildPrompt();
  saveSession(true);
}

function renderDiff() {
  $('diffLegend').hidden = !S.raw;
  if (!S.raw) {
    $('diffSummary').innerHTML = '<p class="muted small">Bài này không có bản máy nghe nên không so sánh được. Bạn vẫn có thể bấm vào từng từ để nghe mẫu và xem mẹo phát âm.</p>';
    const plain = [...S.edited.matchAll(WORD_RE)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length, type: 'ok', heard: '' }));
    currentDiff = { words: plain, extras: [] };
  } else {
    const list = diffList(currentDiff).filter((d) => d.type !== 'extra');
    const seen = new Map();
    list.forEach((d) => {
      const key = d.word.toLowerCase();
      const item = seen.get(key) || { ...d, n: 0 };
      item.n++;
      seen.set(key, item);
    });
    const scored = currentDiff.words.filter((w) => w.type !== 'filler').length;
    const okPct = scored ? Math.round((1 - list.length / scored) * 100) : 0;
    $('diffSummary').innerHTML = list.length
      ? `<p>Máy nghe khớp <b>${okPct}%</b> số từ. Những từ nên luyện lại:</p><div class="chips">${[...seen.values()].map((d) => `<button type="button" class="chip" data-word="${esc(d.word)}" data-heard="${esc(d.heard)}" data-type="${d.type}">${esc(d.word)}${d.n > 1 ? ` <span>×${d.n}</span>` : ''}</button>`).join('')}</div><p class="muted small">Đây là dấu hiệu tham khảo: máy cũng có thể nghe nhầm vì tiếng ồn, tên riêng hoặc micro.</p>`
      : `<p>Máy nghe khớp toàn bộ script.${S.edited === S.raw ? ' <span class="muted">Nếu bạn chưa sửa script, hãy nghe lại bản ghi và sửa ở bước 3 để kết quả so sánh có ý nghĩa.</span>' : ''}</p>`;
  }
  let html = '';
  let pos = 0;
  const extraAt = (k) => currentDiff.extras.filter((e) => e.before === k).map((e) => `<span class="extra" title="Máy nghe thừa">${esc(e.text)}</span> `).join('');
  currentDiff.words.forEach((w, k) => {
    html += esc(S.edited.slice(pos, w.start)) + extraAt(k);
    html += `<button type="button" class="w ${w.type}" data-word="${esc(w.text)}" data-heard="${esc(w.heard)}" data-type="${w.type}">${esc(w.text)}</button>`;
    pos = w.end;
  });
  const tail = extraAt(currentDiff.words.length);
  $('diffText').innerHTML = html + esc(S.edited.slice(pos)) + (tail ? ` ${tail}` : '');
}

/* --- Tra từ và mẹo phát âm --- */
const dictCache = new Map();
let wordToken = 0;

async function fetchEntry(word) {
  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, { signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(res.status === 429 ? 'limit' : 'http');
  const json = await res.json();
  return Array.isArray(json) && json.length ? json : null;
}

function baseForms(w) {
  const out = [w];
  if (w.includes("'")) out.push(w.split("'")[0]);
  if (/ies$/.test(w)) out.push(w.replace(/ies$/, 'y'));
  if (/es$/.test(w)) out.push(w.slice(0, -2));
  if (/s$/.test(w)) out.push(w.slice(0, -1));
  if (/ied$/.test(w)) out.push(w.replace(/ied$/, 'y'));
  if (/ed$/.test(w)) out.push(w.slice(0, -1), w.slice(0, -2));
  if (/ing$/.test(w)) out.push(w.slice(0, -3), `${w.slice(0, -3)}e`);
  return [...new Set(out)].filter((x) => x.length > 1 || x === w).slice(0, 4);
}

async function lookup(word) {
  const w = word.toLowerCase().replace(/’/g, "'");
  if (dictCache.has(w)) return dictCache.get(w);
  let result = null;
  for (const form of baseForms(w)) {
    const entries = await fetchEntry(form);
    if (!entries) continue;
    const phon = entries.flatMap((e) => (Array.isArray(e.phonetics) ? e.phonetics : []));
    const tag = settings.accent === 'en-GB' ? '-uk' : '-us';
    const withAudio = phon.filter((p) => /^https:\/\//.test(p.audio || ''));
    const best = withAudio.find((p) => p.audio.includes(`${tag}.`));
    result = {
      form,
      ipa: (best && best.text) || entries[0].phonetic || (phon.find((p) => p.text) || {}).text || '',
      audio: best ? best.audio : (withAudio[0] || {}).audio || '',
      meanings: entries.flatMap((e) => e.meanings || []).slice(0, 3).map((m) => ({ pos: m.partOfSpeech, def: ((m.definitions || [])[0] || {}).definition || '' }))
    };
    break;
  }
  dictCache.set(w, result);
  return result;
}

function tipsFor(word, ipa) {
  const w = word.toLowerCase().replace(/’/g, "'").replace(/'.*$/, '');
  return data.tips.filter((t) => {
    if (ipa && t.ipaPattern) return t.ipaPattern.test(ipa);
    return !t.exclude.has(w) && t.pattern && t.pattern.test(w);
  });
}

function wordBodyHtml(word, type, heard, entry, state) {
  const ipa = entry && entry.form === word.toLowerCase().replace(/’/g, "'") ? entry.ipa : '';
  const said = type === 'wrong' ? `<p class="heard">Máy nghe thành <b lang="en">${esc(heard)}</b></p>`
    : type === 'missing' ? '<p class="heard">Máy không nghe thấy từ này. Có thể bạn đọc quá nhẹ hoặc nuốt âm.</p>'
      : type === 'low' ? '<p class="heard">Máy nghe ra từ này nhưng chưa chắc chắn.</p>' : '';
  let dict = '';
  if (state === 'loading') dict = '<p class="muted">Đang tra từ điển…</p>';
  else if (state === 'error') dict = '<p class="muted">Không tra được từ điển lúc này. Bạn vẫn có thể nghe giọng đọc của trình duyệt.</p>';
  else if (!entry) dict = '<p class="muted">Từ điển không có từ này.</p>';
  else {
    dict = `<p class="ipa" lang="en">${esc(entry.ipa || 'Chưa có phiên âm')}${entry.form !== word.toLowerCase() ? ` <span class="muted small">(từ gốc: ${esc(entry.form)})</span>` : ''}</p>
      <ul class="defs" lang="en">${entry.meanings.map((m) => `<li><i>${esc(m.pos)}</i> ${esc(m.def)}</li>`).join('')}</ul>`;
  }
  const tips = tipsFor(word, ipa);
  const clean = encodeURIComponent(word.toLowerCase().replace(/’/g, "'"));
  return `${said}${dict}
    <div class="actions">
      <button type="button" class="btn primary" data-say="1">Nghe phát âm chuẩn</button>
      <button type="button" class="btn" data-say="0.6">Nghe chậm</button>
      <a class="btn quiet" href="https://dictionary.cambridge.org/dictionary/english-vietnamese/${clean}" target="_blank" rel="noopener noreferrer">Nghĩa tiếng Việt</a>
    </div>
    ${tips.length ? `<h3>Mẹo cho người Việt</h3>${tips.map((t) => `<div class="tip"><b>${esc(t.title)}</b><p>${esc(t.tip)}</p>${t.examples.length ? `<p class="muted small" lang="en">${t.examples.map((e) => `${esc(e.word)} ${esc(e.ipa)}`).join(', ')}</p>` : ''}</div>`).join('')}` : ''}`;
}

async function openWord(word, type = 'ok', heard = '') {
  const token = ++wordToken;
  stopSpeaking();
  $('wordTitle').textContent = word;
  $('wordBody').innerHTML = wordBodyHtml(word, type, heard, null, 'loading');
  $('wordDialog').dataset.word = word;
  if (!$('wordDialog').open) $('wordDialog').showModal();
  let entry = null;
  let state = 'ok';
  try { entry = await lookup(word); } catch { state = 'error'; }
  if (token === wordToken) $('wordBody').innerHTML = wordBodyHtml(word, type, heard, entry, state);
}

let wordAudio = null;
function sayWord(rate) {
  const word = $('wordDialog').dataset.word;
  const norm = word.toLowerCase().replace(/’/g, "'");
  const entry = dictCache.get(norm);
  stopSpeaking();
  const useVoice = () => speakQueue([word], rate);
  // Chỉ dùng file audio khi nó đúng là từ này (không phải dạng gốc).
  if (rate !== 1 || !entry || !entry.audio || entry.form !== norm) { useVoice(); return; }
  const a = new Audio(entry.audio);
  wordAudio = a;
  let fell = false;
  const fallback = () => { if (!fell && wordAudio === a) { fell = true; useVoice(); } };
  a.onerror = fallback;
  a.play().catch((err) => { if (err.name !== 'AbortError') fallback(); });
}

/* --- Đọc bằng giọng máy --- */
let speakToken = 0;
let heldUtterance = null; // giữ tham chiếu để Chrome không thu hồi giữa chừng

function pickVoice() {
  const voices = speechSynthesis.getVoices();
  const norm = (v) => v.lang.replace('_', '-').toLowerCase();
  const match = voices.filter((v) => norm(v) === settings.accent.toLowerCase());
  return match.find((v) => /natural|google|premium|enhanced/i.test(v.name)) || match[0] || null;
}

function speakQueue(list, rate, onPart, onDone) {
  if (!('speechSynthesis' in window)) { toast('Trình duyệt này không hỗ trợ đọc văn bản.'); if (onDone) onDone(); return; }
  const token = ++speakToken;
  speechSynthesis.cancel();
  const next = (i) => {
    if (token !== speakToken) return;
    if (i >= list.length) { if (onDone) onDone(); return; }
    const u = new SpeechSynthesisUtterance(list[i]);
    heldUtterance = u;
    u.lang = settings.accent;
    u.rate = rate;
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.onend = () => next(i + 1);
    u.onerror = (e) => {
      if (token !== speakToken || e.error === 'canceled' || e.error === 'interrupted') return;
      toast('Trình duyệt không đọc được. Hãy kiểm tra giọng tiếng Anh trên máy.');
      if (onDone) onDone();
    };
    if (onPart) onPart(i);
    speechSynthesis.speak(u);
  };
  next(0);
}

let shadowParts = [];
let shadowing = false;

function stopSpeaking() {
  speakToken++;
  heldUtterance = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (wordAudio) { wordAudio.pause(); wordAudio = null; }
  shadowing = false;
  $('shadowBtn').textContent = 'Đọc toàn bài';
  $$('.sent.on').forEach((el) => el.classList.remove('on'));
}

/* Chia theo câu; câu quá dài (bản chép lời thường thiếu dấu) thì cắt mỗi 14 từ. */
function splitParts(text) {
  const out = [];
  (text.match(/[^.!?\n]+[.!?]*/g) || []).forEach((s) => {
    const w = s.trim().split(/\s+/).filter(Boolean);
    if (!w.some((x) => /[A-Za-z0-9]/.test(x))) return;
    const size = w.length > 20 ? Math.ceil(w.length / Math.ceil(w.length / 14)) : w.length;
    for (let i = 0; i < w.length; i += size) out.push(w.slice(i, i + size).join(' '));
  });
  return out;
}

function renderShadow() {
  stopSpeaking();
  shadowParts = splitParts($('shadowSource').value === 'edited' ? S.edited : S.corrected);
  $('shadowText').innerHTML = shadowParts.map((p, i) => `<button type="button" class="sent" data-i="${i}">${esc(p)}</button>`).join(' ');
}

function shadowFrom(start) {
  stopSpeaking();
  shadowing = true;
  $('shadowBtn').textContent = 'Dừng đọc';
  speakQueue(shadowParts.slice(start), Number(settings.ttsRate), (i) => {
    $$('.sent.on').forEach((el) => el.classList.remove('on'));
    const el = $('shadowText').querySelector(`[data-i="${start + i}"]`);
    if (el) el.classList.add('on');
  }, stopSpeaking);
}

/* --- Ngữ pháp (LanguageTool) --- */
const CATEGORY_VI = {
  GRAMMAR: 'Ngữ pháp', TYPOS: 'Chính tả', PUNCTUATION: 'Dấu câu', CASING: 'Viết hoa', TYPOGRAPHY: 'Trình bày', STYLE: 'Văn phong',
  REDUNDANCY: 'Dùng từ thừa', CONFUSED_WORDS: 'Nhầm từ', COLLOCATIONS: 'Kết hợp từ', NONSTANDARD_PHRASES: 'Cách nói chưa chuẩn', REPETITIONS: 'Lặp từ', SEMANTICS: 'Ý nghĩa'
};
let grammarToken = 0;
let grammarState = '';

async function checkGrammar() {
  const token = ++grammarToken;
  const text = S.corrected;
  grammarState = 'loading';
  S.issues = null;
  renderGrammar();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    if (new Blob([text]).size > 18000) throw new Error('long');
    const body = new URLSearchParams({ language: settings.accent, text });
    if (settings.skipPunctuation) body.set('disabledCategories', 'PUNCTUATION,CASING,TYPOGRAPHY');
    const res = await fetch('https://api.languagetool.org/v2/check', { method: 'POST', body, signal: ctrl.signal });
    if (!res.ok) throw new Error(res.status === 429 ? 'limit' : res.status === 413 ? 'long' : 'http');
    const json = await res.json();
    if (token !== grammarToken || S.corrected !== text) return;
    let end = 0;
    S.issues = (json.matches || [])
      .filter((m) => !settings.skipPunctuation || !['I_LOWERCASE', 'UPPERCASE_SENTENCE_START'].includes(m.rule && m.rule.id))
      .sort((a, b) => a.offset - b.offset)
      .filter((m) => { if (m.offset < end) return false; end = m.offset + m.length; return true; })
      .map((m) => ({
        id: uid(), offset: m.offset, length: m.length, message: m.message,
        category: (m.rule && m.rule.category && (CATEGORY_VI[m.rule.category.id] || m.rule.category.name)) || 'Khác',
        fixes: (m.replacements || []).slice(0, 4).map((r) => r.value)
      }));
    grammarState = 'ok';
  } catch (err) {
    if (token !== grammarToken) return;
    grammarState = err.name === 'AbortError' ? 'LanguageTool phản hồi quá lâu. Hãy thử lại sau ít phút.'
      : { limit: 'LanguageTool đang giới hạn lượt gọi miễn phí. Hãy đợi khoảng 1 phút rồi bấm Kiểm tra lại.', long: 'Script quá dài cho bản miễn phí. Hãy chia thành bài ngắn hơn.' }[err.message]
        || 'Không kết nối được LanguageTool. Hãy kiểm tra mạng rồi bấm Kiểm tra lại.';
  } finally { clearTimeout(timer); }
  renderGrammar();
}

function renderGrammar() {
  const list = S.issues;
  const status = $('grammarStatus');
  $('checkGrammar').disabled = grammarState === 'loading';
  $('resetCorrected').hidden = S.corrected === S.edited;
  if (grammarState === 'loading') status.innerHTML = '<p>Đang kiểm tra…</p>';
  else if (!list) status.innerHTML = `<p class="bad">${esc(grammarState)}</p>`;
  else if (!list.length) status.innerHTML = '<p class="good">Không còn lỗi nào được phát hiện. Công cụ tự động có thể bỏ sót lỗi về thì và cách dùng từ.</p>';
  else {
    const by = {};
    list.forEach((m) => { by[m.category] = (by[m.category] || 0) + 1; });
    status.innerHTML = `<p><b>${list.length} chỗ cần xem lại:</b> ${esc(Object.entries(by).map(([k, v]) => `${k} (${v})`).join(', '))}</p>`;
  }
  let html = '';
  let pos = 0;
  (list || []).forEach((m) => {
    html += `${esc(S.corrected.slice(pos, m.offset))}<mark data-issue="${m.id}">${esc(S.corrected.slice(m.offset, m.offset + m.length))}</mark>`;
    pos = m.offset + m.length;
  });
  $('grammarText').innerHTML = html + esc(S.corrected.slice(pos));
  $('grammarText').hidden = !list;
  $('issues').innerHTML = (list || []).map((m) => `<li id="issue-${m.id}" tabindex="-1">
    <p><b lang="en">${esc(S.corrected.slice(m.offset, m.offset + m.length))}</b> <span class="muted small">${esc(m.category)}</span></p>
    <p lang="en">${esc(m.message)}</p>
    <div class="actions">${m.fixes.map((f, i) => `<button type="button" class="btn sm" data-fix="${i}" data-issue="${m.id}">${f ? `Sửa thành <span lang="en">${esc(f)}</span>` : 'Xóa từ này'}</button>`).join('')}<button type="button" class="btn sm quiet" data-ignore data-issue="${m.id}">Bỏ qua</button></div></li>`).join('');
}

function applyFix(id, index) {
  const m = S.issues.find((x) => x.id === id);
  if (!m) return;
  const fix = m.fixes[index];
  S.corrected = S.corrected.slice(0, m.offset) + fix + S.corrected.slice(m.offset + m.length);
  S.issues = S.issues.filter((x) => x !== m);
  S.issues.forEach((x) => { if (x.offset > m.offset) x.offset += fix.length - m.length; });
  afterIssueChange();
}
function afterIssueChange() {
  renderGrammar();
  renderShadow();
  saveSession(true);
}

/* --- Prompt gửi Claude --- */
function questionText(q) {
  return [q.text, ...(q.points && q.points.length ? ['You should say:', ...q.points.map((p) => `- ${p}`), q.explain || ''] : [])].filter(Boolean).join('\n');
}

function buildPrompt() {
  const fillers = countFillers(S.edited);
  const diffs = S.raw ? diffList(currentDiff) : [];
  return `Bạn là giám khảo IELTS Speaking giàu kinh nghiệm. Hãy chấm bài nói dưới đây và nhận xét bằng tiếng Việt (giữ nguyên câu tiếng Anh khi trích dẫn).

## Câu hỏi (Part ${S.question.part}, chủ đề ${S.question.topic})
${questionText(S.question)}

## Thống kê
- Thời lượng: ${S.duration ? `${mmss(S.duration)} / giới hạn ${mmss(S.limit)} (${timeStatus(S).text})` : 'không ghi âm'}
- Số từ: ${words(S.edited).length}; tốc độ: ${wpmOf(S) ? `${wpmOf(S)} WPM` : 'không có'}
- Từ đệm: ${fillerTotal(fillers) ? fillerText(fillers) : 'không có'}

## Bản máy nghe được (Speech Recognition, có thể sai)
<raw_transcript>
${S.raw || '(không có)'}
</raw_transcript>

## Bản tôi đã sửa cho khớp với những gì thực sự nói (dùng bản này để chấm ngữ pháp và từ vựng)
<edited_transcript>
${S.edited}
</edited_transcript>

## Từ lệch giữa hai bản (nghi phát âm chưa rõ)
${diffs.length ? diffs.map((d) => `- ${diffLine(d)}`).join('\n') : S.raw ? '- Không có' : '- Không so sánh được'}

## Tiêu chí chấm
${data.rubric}

## Yêu cầu
1. Ước lượng band cho từng tiêu chí trong 4 tiêu chí và Overall, mỗi điểm kèm lý do và dẫn chứng từ bài nói. Bạn không nghe được audio, nên hãy nói rõ điểm Pronunciation chỉ là suy đoán từ danh sách từ lệch.
2. Liệt kê lỗi ngữ pháp theo bảng: câu gốc, câu sửa, giải thích ngắn bằng tiếng Việt. Transcript nói thường thiếu dấu câu, nên bỏ qua lỗi dấu câu và viết hoa.
3. Với các từ lệch, đoán âm tôi có thể đọc sai (âm cuối, trọng âm, nguyên âm dài/ngắn...), kèm IPA và cách sửa cho người Việt.
4. Gợi ý nâng cấp từ vựng và collocation lên band 7.0–8.0, chỉ rõ thay cho từ nào trong bài.
5. Viết lại bài mẫu band 7.5–8.0, giữ nguyên ý tưởng của tôi, giọng văn nói tự nhiên, độ dài nói vừa ${mmss(S.limit || partLimit())}.
6. Kết thúc bằng 3 việc ưu tiên cần luyện tiếp.`;
}

/* ==========================================================================
   Lịch sử
   ========================================================================== */
function saveSession(quiet) {
  if (!S.edited.trim() || S.deleted) return;
  S.at = S.at || new Date().toISOString();
  const q = S.question;
  const record = {
    id: S.id, at: S.at, part: q.part, topic: q.topic, question: q.text, points: q.points || [], explain: q.explain || '',
    duration: Math.round(S.duration * 10) / 10, limit: S.limit, wpm: wpmOf(S), wordCount: words(S.edited).length, fillers: countFillers(S.edited),
    raw: S.raw, edited: S.edited, corrected: S.corrected === S.edited ? '' : S.corrected, diff: S.raw ? diffList(currentDiff) : [],
    feedback: S.feedback, pinned: S.pinned
  };
  const all = loadList(KEYS.history);
  const i = all.findIndex((h) => h.id === S.id);
  if (i >= 0) all[i] = record;
  else all.unshift(record);
  const ok = store(KEYS.history, all);
  if (ok) {
    if (!S.saved) { S.saved = true; cleanHistory(); }
    if (!quiet) toast('Đã lưu vào lịch sử');
  }
  $('saveState').textContent = ok ? 'Đã tự động lưu vào lịch sử' : 'Chưa lưu được vào lịch sử';
  updateHistoryCount();
  renderPin();
}
function renderPin() {
  $('pinBtn').textContent = S.pinned ? '⭐ Đã ghim' : '☆ Ghim bài này';
  $('pinBtn').setAttribute('aria-pressed', String(S.pinned));
}

function patchHistory(id, changes) {
  const all = loadList(KEYS.history);
  const item = all.find((h) => h.id === id);
  if (!item) return null;
  Object.assign(item, changes);
  if (S.id === id) Object.assign(S, changes);
  return store(KEYS.history, all) ? item : null;
}

function showHistory(on) {
  $('historyView').hidden = !on;
  $('practiceView').hidden = on;
  if (on) {
    stopSpeaking();
    $('player').pause();
    renderHistory();
    window.scrollTo(0, 0);
    $('hh').focus({ preventScroll: true });
  }
}

function renderHistory() {
  const all = loadList(KEYS.history).sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
  const open = new Set($$('#historyList details[open]').map((d) => d.dataset.id));
  $('exportAll').disabled = !all.length;
  updateHistoryCount();
  if (!all.length) {
    $('historyList').innerHTML = '<div class="card empty">Chưa có bài nào. Bài luyện được tự động lưu khi bạn tới bước Phân tích.</div>';
    return;
  }
  const block = (title, text, lang = 'en') => (text ? `<div><h3>${title}</h3><div class="transcript" lang="${lang}">${esc(text)}</div></div>` : '');
  $('historyList').innerHTML = all.map((h) => {
    const id = esc(h.id);
    const stats = [h.duration ? `${mmss(h.duration)} / ${mmss(h.limit)}` : '', h.wpm ? `${h.wpm} WPM` : '', `${fillerTotal(h.fillers)} từ đệm`, (h.diff || []).length ? `${h.diff.length} chỗ lệch` : ''].filter(Boolean).join(' · ');
    return `<details class="card hitem" data-id="${id}" ${open.has(h.id) ? 'open' : ''}>
      <summary><span class="htitle"><span lang="en">${esc(h.question)}</span><small>Part ${esc(h.part)} · ${esc(dateText(h.at))} · ${esc(stats)}</small></span>
        <button type="button" class="btn quiet sm" data-h="pin" aria-pressed="${Boolean(h.pinned)}" aria-label="${h.pinned ? 'Bỏ ghim' : 'Ghim bài này'}">${h.pinned ? '⭐' : '☆'}</button></summary>
      <div class="hbody">
        ${block('Bạn đã nói', h.edited)}
        ${block('Đã sửa ngữ pháp', h.corrected)}
        ${block('Máy nghe được', h.raw)}
        ${block('Từ lệch', (h.diff || []).map(diffLine).join('\n'), 'vi')}
        ${fillerTotal(h.fillers) ? `<p class="small muted">Từ đệm: ${esc(fillerText(h.fillers))}</p>` : ''}
        <label class="field">Nhận xét từ Claude<textarea rows="4" data-feedback>${esc(h.feedback)}</textarea></label>
        <div class="actions">
          <button type="button" class="btn sm" data-h="again">Luyện lại câu này</button>
          <button type="button" class="btn sm" data-h="copy">Sao chép script</button>
          <button type="button" class="btn sm" data-h="export">Xuất .md</button>
          <button type="button" class="btn sm quiet danger" data-h="delete">Xóa</button>
        </div>
      </div></details>`;
  }).join('');
}

function reportMd(h) {
  const section = (title, body) => (body ? `## ${title}\n\n${body}\n\n` : '');
  return `# IELTS Speaking Part ${h.part}: ${h.topic}\n\n` +
    section('Câu hỏi', questionText({ text: h.question, points: h.points, explain: h.explain })) +
    section('Thống kê', [
      `- Ngày luyện: ${dateText(h.at)}`,
      h.duration ? `- Thời lượng: ${mmss(h.duration)} / ${mmss(h.limit)} (${timeStatus(h).text})` : '- Thời lượng: không ghi âm',
      `- Số từ: ${h.wordCount ?? words(h.edited || '').length}`, h.wpm ? `- Tốc độ: ${h.wpm} WPM` : '',
      `- Từ đệm: ${fillerTotal(h.fillers) ? fillerText(h.fillers) : 'không có'}`
    ].filter(Boolean).join('\n')) +
    section('Bài tôi đã nói', h.edited) + section('Bản đã sửa ngữ pháp', h.corrected) + section('Bản máy nghe được', h.raw) +
    section('Từ lệch (nghi phát âm chưa rõ)', (h.diff || []).map((d) => `- ${diffLine(d)}`).join('\n')) +
    section('Nhận xét từ Claude', h.feedback);
}
const saveMd = (text, name) => downloadBlob(new Blob([text], { type: 'text/markdown;charset=utf-8' }), name);

/* ==========================================================================
   Sự kiện
   ========================================================================== */
function bind() {
  $$('#steps button').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.step))));
  $('homeBtn').addEventListener('click', () => { if (!blockedByRecording()) go(1); });

  /* Cài đặt: mọi phần tử có data-setting dùng chung một hàm. */
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-setting]');
    if (!el) return;
    const path = el.dataset.setting;
    const old = getSetting(path);
    const value = el.type === 'checkbox' ? el.checked : typeof DEFAULTS[path] === 'string' ? el.value : Number(el.value);
    if (path === 'retention') {
      const n = loadList(KEYS.history).filter((h) => isExpired(h, value)).length;
      if (n && !confirm(`${n} bài cũ hơn ${value} ngày (chưa ghim) sẽ bị xóa ngay. Tiếp tục?`)) { el.value = String(old); return; }
    }
    setSetting(path, value);
    syncSettings();
    if (path === 'retention') { cleanHistory(); if (!$('historyView').hidden) renderHistory(); }
    if (path === 'accent') { dictCache.clear(); stopSpeaking(); }
    if (path === 'ttsRate') stopSpeaking();
    if (path === 'skipPunctuation' && step === 4) checkGrammar();
    if (step === 2 && S.question && ['idle', 'ready', 'done'].includes(S.phase)) renderRecorder();
  });

  /* Bước 1 */
  $('partFilter').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) { filter.part = b.dataset.part; renderPick(); }
  });
  $('topicFilter').addEventListener('change', (e) => { filter.topic = e.target.value; renderPick(); });
  $('questionList').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      if (!confirm('Xóa câu hỏi này?')) return;
      store(KEYS.custom, loadList(KEYS.custom).filter((q) => q.id !== del.dataset.del));
      if (picked && picked.id === del.dataset.del) picked = null;
      renderPick();
      return;
    }
    const b = e.target.closest('.q');
    if (!b) return;
    picked = filteredQuestions().find((q) => q.id === b.dataset.id) || null;
    $$('.q', $('questionList')).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderPicked();
    if (matchMedia('(max-width: 820px)').matches) $('pickedCard').scrollIntoView({ block: 'start' });
  });
  $('pickedCard').addEventListener('click', (e) => {
    const act = e.target.dataset.act;
    if (act === 'random') pickRandom();
    if (act === 'start') startQuestion(picked);
  });
  $('addPart').addEventListener('change', (e) => { $('addPointsField').hidden = e.target.value !== '2'; });
  $('addForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('addText').value.trim();
    if (!text) return;
    const part = Number($('addPart').value);
    const q = { id: `c-${uid()}`, part, topic: $('addTopic').value.trim() || 'Của tôi', text };
    if (part === 2) {
      const lines = $('addPoints').value.split('\n').map((l) => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
      q.explain = lines.length && /^and explain/i.test(lines[lines.length - 1]) ? lines.pop() : '';
      q.points = lines;
    }
    if (!store(KEYS.custom, [q, ...loadList(KEYS.custom)])) return;
    picked = { ...q, custom: true };
    filter.part = 'mine';
    filter.topic = '';
    $('addText').value = $('addPoints').value = '';
    $('addBox').open = false;
    renderPick();
    toast('Đã thêm câu hỏi');
  });

  /* Bước 2 */
  $('recActions').addEventListener('click', (e) => {
    const act = e.target.dataset.act;
    if (act === 'prep') startPrep();
    if (act === 'rec') startRecording();
    if (act === 'cancel') cancelPrep();
    if (act === 'stop') stopRecording();
    if (act === 'redo') redo();
    if (act === 'edit' || act === 'type') go(3);
  });
  $('playRate').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    playRate = Number(b.dataset.rate);
    $('player').playbackRate = playRate;
    $$('#playRate button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
  $('downloadAudio').addEventListener('click', () => {
    if (!S.blob) return;
    const ext = /mp4/.test(S.blob.type) ? 'm4a' : /ogg/.test(S.blob.type) ? 'ogg' : 'webm';
    downloadBlob(S.blob, `ielts-part${S.question.part}-${fileStamp(S.at)}.${ext}`);
  });

  /* Bước 3 */
  $('edited').addEventListener('input', (e) => { S.edited = e.target.value; renderStats(); renderSteps(); });
  $('analyzeBtn').addEventListener('click', () => go(4));

  /* Bước 4 */
  const onWord = (e) => {
    const b = e.target.closest('[data-word]');
    if (b) openWord(b.dataset.word, b.dataset.type, b.dataset.heard);
  };
  $('diffText').addEventListener('click', onWord);
  $('diffSummary').addEventListener('click', onWord);
  $('wordBody').addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) sayWord(Number(b.dataset.say)); });
  $('wordDialog').addEventListener('close', stopSpeaking);

  $('checkGrammar').addEventListener('click', checkGrammar);
  $('resetCorrected').addEventListener('click', () => { S.corrected = S.edited; afterIssueChange(); checkGrammar(); });
  $('issues').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-issue]');
    if (!b) return;
    if (b.dataset.fix !== undefined) applyFix(b.dataset.issue, Number(b.dataset.fix));
    else { S.issues = S.issues.filter((x) => x.id !== b.dataset.issue); renderGrammar(); }
  });
  $('grammarText').addEventListener('click', (e) => {
    const m = e.target.closest('mark');
    const li = m && $(`issue-${m.dataset.issue}`);
    if (li) { li.scrollIntoView({ block: 'center' }); li.focus({ preventScroll: true }); }
  });

  $('shadowSource').addEventListener('change', renderShadow);
  $('shadowBtn').addEventListener('click', () => { if (shadowing) stopSpeaking(); else if (shadowParts.length) shadowFrom(0); });
  $('shadowText').addEventListener('click', (e) => { const b = e.target.closest('.sent'); if (b) shadowFrom(Number(b.dataset.i)); });

  $('copyPrompt').addEventListener('click', () => copyText(buildPrompt(), 'Đã sao chép prompt. Dán vào Claude để chấm.'));
  let fbTimer = 0;
  $('feedback').addEventListener('input', (e) => {
    S.feedback = e.target.value;
    clearTimeout(fbTimer);
    const session = S;
    fbTimer = setTimeout(() => { if (session === S) saveSession(true); }, 500);
  });
  $('feedback').addEventListener('change', () => saveSession(true));
  $('pinBtn').addEventListener('click', () => { S.pinned = !S.pinned; saveSession(true); renderPin(); });
  $('copyScriptBtn').addEventListener('click', () => copyText(S.edited, 'Đã sao chép script'));
  $('exportBtn').addEventListener('click', () => {
    saveSession(true);
    const h = loadList(KEYS.history).find((x) => x.id === S.id);
    if (h) saveMd(reportMd(h), `ielts-part${h.part}-${fileStamp(h.at)}.md`);
    else toast('Bài này không còn trong lịch sử nên không xuất được.');
  });
  $('againBtn').addEventListener('click', () => { resetSession(S.question); go(2); });
  $('nextBtn').addEventListener('click', () => go(1));

  /* Lịch sử */
  $('historyBtn').addEventListener('click', () => { if (!blockedByRecording()) showHistory(true); });
  $('backBtn').addEventListener('click', () => go(canOpen(step) ? step : 1));
  $('exportAll').addEventListener('click', () => saveMd(loadList(KEYS.history).map(reportMd).join('\n---\n\n'), `ielts-lich-su-${fileStamp(new Date().toISOString())}.md`));
  $('historyList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-h]');
    if (!b) return;
    e.preventDefault();
    const id = b.closest('details').dataset.id;
    const h = loadList(KEYS.history).find((x) => x.id === id);
    if (!h) { renderHistory(); return; }
    const act = b.dataset.h;
    if (act === 'pin') { patchHistory(id, { pinned: !h.pinned }); renderHistory(); }
    if (act === 'copy') copyText(h.edited || '', 'Đã sao chép script');
    if (act === 'export') saveMd(reportMd(h), `ielts-part${h.part}-${fileStamp(h.at)}.md`);
    if (act === 'again') startQuestion({ id: `h-${h.id}`, part: h.part, topic: h.topic, text: h.question, points: h.points, explain: h.explain });
    if (act === 'delete' && confirm('Xóa bài luyện này? Không thể khôi phục.')) {
      store(KEYS.history, loadList(KEYS.history).filter((x) => x.id !== id));
      if (S.id === id) S.deleted = true;
      renderHistory();
    }
  });
  $('historyList').addEventListener('change', (e) => {
    if (!e.target.matches('[data-feedback]')) return;
    if (patchHistory(e.target.closest('details').dataset.id, { feedback: e.target.value })) toast('Đã lưu nhận xét');
  });

  /* Hộp thoại */
  $('settingsBtn').addEventListener('click', () => { if (!blockedByRecording()) $('settingsDialog').showModal(); });
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));

  window.addEventListener('beforeunload', (e) => {
    if (isBusy() || (S.edited.trim() && !S.saved)) { e.preventDefault(); e.returnValue = ''; }
  });
}

function blockedByRecording() {
  if (isBusy()) toast('Hãy dừng ghi âm hoặc hủy chuẩn bị trước.');
  return isBusy();
}

async function init() {
  bind();
  syncSettings();
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  await loadData();
  go(1, false);
  cleanHistory();
}
init();
