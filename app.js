'use strict';

/* ==========================================================================
   Dữ liệu dự phòng: chỉ dùng khi không đọc được thư mục data/
   (mở bằng file:// hoặc tải lỗi). Dữ liệu chính nằm trong data/.
   ========================================================================== */
const FALLBACK = {
  questions: {
    part1: [
      { topic: 'Work', questions: ['Do you work or are you a student?', 'What do you like most about it?', 'What would you like to change about your daily work or studies?'] },
      { topic: 'Hometown & Cities', questions: ['Where is your hometown?', 'What do you like most about your hometown?', 'Has your hometown changed much since you were a child?'] },
      { topic: 'Technology', questions: ['How often do you use your phone each day?', 'What kinds of apps do you find most useful?'] },
      { topic: 'Health', questions: ['What do you do to stay healthy?', 'Do you usually get enough sleep?'] }
    ],
    part2: [
      { topic: 'Travel', title: 'Describe a memorable trip you have taken.', points: ['where you went', 'who you went with', 'what you did there'], explain: 'and explain why the trip was memorable.' },
      { topic: 'People', title: 'Describe a person who has had a positive influence on you.', points: ['who this person is', 'how you know them', 'what they are like'], explain: 'and explain how they have influenced you.' },
      { topic: 'Education', title: 'Describe a skill you would like to learn.', points: ['what the skill is', 'how you would learn it', 'how long it might take'], explain: 'and explain why you want to learn it.' }
    ],
    part3: [
      { topic: 'Travel', questions: ['How does tourism affect local communities?', 'Do you think travel makes people more open-minded?'] },
      { topic: 'Education', questions: ['What makes someone a good teacher?', 'Could online learning ever replace traditional classrooms?'] },
      { topic: 'Technology', questions: ['In what ways has technology changed the way people communicate?', 'Do you think people rely too much on technology nowadays?'] }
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
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
/* Mở, đóng hộp thoại; có phương án dự phòng cho Safari cũ chưa hỗ trợ <dialog>. */
function openDialog(d) {
  if (d.hasAttribute('open')) return;
  if (d.showModal) d.showModal();
  else { d.classList.add('fallback'); d.setAttribute('open', ''); }
}
function closeDialog(d) {
  if (d.close) d.close();
  else { d.removeAttribute('open'); d.dispatchEvent(new Event('close')); }
}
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
  if ([...$('toasts').children].some((t) => t.textContent === message)) return;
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
const KEYS = { settings: 'ielts.settings', custom: 'ielts.customQuestions', history: 'ielts.history', draft: 'ielts.draft', words: 'ielts.words', exams: 'ielts.exams', mock: 'ielts.mock' };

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
  ttsRate: 0.9, retention: 0, skipPunctuation: true, hideQuestion: false, keepAudio: true, version: 2
};
const savedSettings = load(KEYS.settings, {});
const settings = { ...DEFAULTS, ...savedSettings, limits: { ...DEFAULTS.limits, ...(savedSettings.limits || {}) } };

// Bản đầu tiên mặc định xóa sau 30 ngày; nay mặc định là giữ lại.
if (savedSettings.version !== 2) {
  settings.version = 2;
  if (savedSettings.retention === 30) settings.retention = 0;
}

/* Điện thoại thường chỉ cho một chức năng dùng micro: ghi âm thì phần chép lời không nghe được gì.
   Vì vậy trên điện thoại mặc định là chỉ chép lời; người dùng vẫn đổi được ở bước Thu âm. */
const IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const ANDROID = /android/i.test(navigator.userAgent);
const PHONE = IOS || ANDROID;
if (PHONE && !savedSettings.phoneMic) {
  settings.phoneMic = true;
  if (settings.recMode === 'both') settings.recMode = 'text';
}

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
    all.filter((h) => !kept.includes(h)).forEach((h) => audioDb.remove(h.id));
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
const filter = { part: '0', topic: '', q: '', limit: 20 };
let step = 1;
let picked = null;
let S = newSession(null);

function newSession(question) {
  return {
    id: uid(), at: null, question, segments: [], raw: '', edited: '', corrected: '',
    duration: 0, limit: 0, blob: null, url: '', phase: 'idle',
    issues: null, grammarFor: null, feedback: '', pron: '', band: null, criteria: null, pauses: null, notes: '', pinned: false, mockId: '', revealed: false,
    saved: false, deleted: false, unsafe: false, audioSafe: false, audioStored: false
  };
}
const isBusy = () => ['asking', 'starting', 'prep', 'ready', 'rec', 'stopping'].includes(S.phase);

const hasContent = () => Boolean(S.question && (S.edited.trim() || S.blob));

/* --- Bản nháp: tự lưu mọi thay đổi để tải lại trang không mất bài --- */
const DRAFT_FIELDS = ['id', 'at', 'question', 'segments', 'raw', 'edited', 'duration', 'limit', 'notes', 'pron', 'criteria'];
let persistTimer = 0;
function persistSoon() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(persist, 400);
}
function persist() {
  clearTimeout(persistTimer);
  persistTimer = 0;
  if (!S.question || S.deleted || mock.active) return;
  if (S.saved) saveSession();
  else if (hasContent() || S.notes.trim()) {
    S.unsafe = !store(KEYS.draft, Object.fromEntries(DRAFT_FIELDS.map((k) => [k, S[k]])));
  }
  $('draftState').textContent = S.unsafe ? 'Chưa lưu được vào trình duyệt' : S.saved ? 'Thay đổi đã lưu vào lịch sử' : hasContent() ? 'Đã tự lưu bản nháp' : '';
}
const flushPersist = () => { if (persistTimer) persist(); flushExamEdits(); };
const clearDraft = () => { try { localStorage.removeItem(KEYS.draft); } catch { /* bộ nhớ bị chặn */ } };

const asSegments = (list, raw) => {
  const ok = Array.isArray(list) ? list.filter((x) => x && typeof x.text === 'string').map((x) => ({ text: x.text, conf: Number(x.conf) || 0 })) : [];
  return ok.length ? ok : raw ? [{ text: raw, conf: 0 }] : [];
};
async function attachAudio(session) {
  const blob = await audioDb.get(session.id);
  if (!blob || session !== S || S.blob) return;
  Object.assign(S, { blob, url: URL.createObjectURL(blob), audioSafe: true, audioStored: true });
  setPlayer(S.url);
  $('playerCard').hidden = false;
  if ($('practiceView').hidden) return;
  if (step === 1) renderPick(); // bài chỉ có ghi âm: lúc này mới biết để hiện thẻ "Bài đang làm dở"
  if (step === 2 && !isBusy()) renderRecorder();
  if (step === 4) ensurePauses(S);
  if (step > 2) renderGemini();
  renderSteps();
}
function restoreDraft() {
  const d = load(KEYS.draft, null);
  if (!d || !d.question || !str(d.question.text) || ![1, 2, 3].includes(d.question.part)) return;
  if (loadList(KEYS.history).some((h) => h.id === d.id)) { clearDraft(); return; }
  S = newSession(d.question);
  Object.assign(S, { id: String(d.id), at: d.at || null, raw: str(d.raw), edited: String(d.edited || ''), duration: Number(d.duration) || 0, limit: Number(d.limit) || 0, notes: String(d.notes || ''), pron: str(d.pron), criteria: cleanCriteria(d.criteria) });
  S.segments = asSegments(d.segments, S.raw);
  S.phase = S.duration ? 'done' : 'idle';
  picked = d.question;
  attachAudio(S);
}

/* Rời bài hiện tại: tự lưu vào lịch sử, chỉ hỏi khi file ghi âm sẽ mất. */
function leaveSession() {
  flushPersist();
  if (S.blob && !S.audioSafe && !confirm('File ghi âm của bài này chưa được lưu và sẽ mất. Vẫn tiếp tục?')) return false;
  if (hasContent() && !S.saved && !S.deleted) {
    if (saveSession()) toast('Bài đang làm dở đã được lưu vào lịch sử');
    else if (!confirm('Không lưu được bài này vào lịch sử. Vẫn tiếp tục và bỏ bài?')) return false;
  }
  return true;
}

/* Dựng lại phiên luyện từ một bản ghi lịch sử. */
function sessionFromRecord(h) {
  return Object.assign(newSession({ id: `h-${h.id}`, part: h.part, topic: h.topic, text: h.question, points: h.points || [], explain: h.explain || '' }), {
    id: h.id, at: h.at, raw: h.raw || '', edited: h.edited || '', corrected: h.corrected || h.edited || '', grammarFor: h.edited || '',
    segments: asSegments(h.segments, h.raw), duration: Number(h.duration) || 0, limit: Number(h.limit) || 0, phase: h.duration ? 'done' : 'idle',
    feedback: h.feedback || '', pron: h.pron || '', band: h.band || null, criteria: h.criteria || null, pauses: h.pauses || null, notes: h.notes || '',
    pinned: Boolean(h.pinned), mockId: h.mockId || '', saved: true, audioStored: Boolean(h.hasAudio)
  });
}

/* Mở lại một bài trong lịch sử để sửa hoặc phân tích tiếp. */
function openRecord(h, toStep) {
  if (blockedByRecording() || (S.id !== h.id && !leaveSession())) return;
  if (S.id !== h.id) {
    resetSession(null);
    S = sessionFromRecord(h);
    attachAudio(S);
  }
  go(canOpen(toStep) ? toStep : 3);
}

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
      words: t.words && typeof t.words === 'object' ? t.words : {},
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

const VIEWS = { practice: () => {}, exam: () => renderExam(), progress: () => renderProgress(), words: () => renderWords(), history: () => renderHistory() };
function showView(name) {
  stopSpeaking();
  $('player').pause();
  for (const v of Object.keys(VIEWS)) $(`${v}View`).hidden = v !== name;
  $$('.top-nav [data-view]').forEach((b) => (b.dataset.view === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (name !== 'history') releaseHistoryAudio();
  if (name !== 'exam') { flushExamEdits(); releaseExamAudio(); $$('#examAnswers audio').forEach((a) => a.remove()); }
  if (name === 'practice') return;
  flushPersist();
  VIEWS[name]();
  window.scrollTo(0, 0);
  $(`${name}Title`).focus({ preventScroll: true });
}

function renderSteps() {
  $('steps').hidden = mock.active;
  $('mockBar').hidden = !mock.active;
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
  flushPersist();
  step = n;
  for (let i = 1; i <= 4; i++) $(`step${i}`).hidden = i !== n;
  showView('practice');
  if (n > 2) $$('[data-question]').forEach((el) => { el.innerHTML = questionHtml(S.question); });
  if (n === 1) renderPick();
  if (n === 2) { placePlayer('step2'); renderRecorder(); }
  if (n === 3) { placePlayer('step3'); renderEditor(); }
  if (n === 4) { placePlayer('step4'); openAnalysis(); }
  renderSteps();
  if (focus) {
    window.scrollTo(0, 0);
    $(`h${n}`).focus({ preventScroll: true });
  }
}

function placePlayer(where) {
  const card = $('playerCard');
  const anchor = where === 'step2' ? $('recNotice') : where === 'step4' ? $('fluencyCard') : $('step3').querySelector('[data-question]');
  anchor.after(card);
  card.hidden = !S.url;
  renderGemini();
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
  const terms = filter.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length) {
    list = list.filter((q) => {
      const hay = [q.text, q.topic, ...(q.points || [])].join(' ').toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  return list;
}

/* Số lần đã luyện của từng câu, tính từ lịch sử. */
function practisedCounts() {
  const m = new Map();
  loadList(KEYS.history).forEach((h) => m.set(h.question, (m.get(h.question) || 0) + 1));
  return m;
}

function renderPick() {
  $$('#partFilter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.part === filter.part)));
  const topics = [...new Set(filteredQuestions(true).map((q) => q.topic))].sort((a, b) => a.localeCompare(b));
  if (!topics.includes(filter.topic)) filter.topic = '';
  $('topicFilter').innerHTML = '<option value="">Tất cả chủ đề</option>' + topics.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  $('topicFilter').value = filter.topic;

  const list = filteredQuestions();
  const done = practisedCounts();
  const doneHere = list.filter((q) => done.has(q.text)).length;
  $('listCount').textContent = list.length ? `${list.length} câu hỏi${doneHere ? `, đã luyện ${doneHere}` : ''}` : '';
  $('questionList').innerHTML = list.length
    ? list.slice(0, filter.limit).map((q) => `<li><button type="button" class="q" data-id="${esc(q.id)}" aria-pressed="${Boolean(picked && picked.id === q.id)}"><span lang="en">${esc(q.text)}</span><small>Part ${q.part} · ${esc(q.topic)}${q.custom ? ' · Của tôi' : ''}${done.has(q.text) ? ` · <span class="good">✓ Đã luyện ${done.get(q.text)} lần</span>` : ''}</small></button>${q.custom ? `<button type="button" class="btn quiet danger sm" data-del="${esc(q.id)}" aria-label="Xóa câu hỏi: ${esc(q.text)}">Xóa</button>` : ''}</li>`).join('')
    : `<li class="empty">${filter.part === 'mine' && !filter.q ? 'Bạn chưa thêm câu hỏi nào. Dùng mục "Thêm câu hỏi của tôi" để bắt đầu.' : 'Không có câu hỏi nào khớp. Hãy đổi từ khóa hoặc bộ lọc.'}</li>`;
  $('moreBtn').hidden = list.length <= filter.limit;
  $('moreBtn').textContent = `Xem thêm (còn ${list.length - filter.limit} câu)`;
  const resume = hasContent() && !S.saved;
  $('resumeCard').hidden = !resume;
  if (resume) $('resumeText').textContent = S.question.text;
  renderMockResume();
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
  const hide = settings.hideQuestion && pickedHidden;
  box.innerHTML = `${hide ? `<p class="qmeta">Part ${picked.part} · ${esc(picked.topic)}</p><p class="muted">Câu hỏi đang ẩn để bạn luyện nghe.</p>` : questionHtml(picked)}<div class="row pick-settings">${times}</div>
    <div class="actions"><button type="button" class="btn primary" data-act="start">Luyện câu này</button><button type="button" class="btn" data-act="random">Chọn ngẫu nhiên</button></div>`;
  syncSettings();
}

let pickedHidden = false;
function pickRandom() {
  const list = filteredQuestions();
  if (!list.length) { toast('Không có câu hỏi nào khớp bộ lọc.'); return; }
  const pool = list.length > 1 && picked ? list.filter((q) => q.id !== picked.id) : list;
  const done = practisedCounts();
  const fresh = pool.filter((q) => !done.has(q.text)); // ưu tiên câu chưa luyện
  const from = fresh.length ? fresh : pool;
  picked = from[Math.floor(Math.random() * from.length)];
  pickedHidden = true;
  renderPick();
}

function startQuestion(q) {
  if (S.question && S.question.id === q.id && S.question.text === q.text && !S.saved) { go(2); return; }
  if (!leaveSession()) return;
  resetSession(q);
  go(2);
}

function resetSession(q) {
  if (S.url) URL.revokeObjectURL(S.url);
  $('player').removeAttribute('src');
  $('player').load();
  clearDraft();
  S = newSession(q);
  notice('');
}

/* ==========================================================================
   Bước 2: đồng hồ, thu âm, nhận diện giọng nói
   ========================================================================== */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const rec = { media: null, stream: null, chunks: [], sr: null, live: [], interim: '', startedAt: 0, endsAt: 0, ticker: 0, beeped: false, token: 0, srStopped: true };
let audioCtx = null;
/* Cách dùng micro thực tế: trình duyệt không chép lời được thì luôn ghi âm. */
const micMode = () => (SR ? settings.recMode : 'audio');
const SPEECH_HINT = IOS ? 'Trên iPhone, iPad: hãy mở trang bằng Safari (không mở trong Zalo, Facebook) và bật Đọc chính tả trong Cài đặt của máy, mục Bàn phím.'
  : ANDROID ? 'Hãy mở trang bằng ứng dụng Chrome, không mở trong Zalo hay Facebook.'
    : 'Hãy dùng Chrome hoặc Edge.';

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
  const mark = S.question.part === 2 && ['ready', 'rec', 'stopping', 'done'].includes(S.phase) && total > 90;
  $('barMark').hidden = $('barMarkLabel').hidden = !mark;
  if (mark) $('barMark').style.left = `${(90 / total) * 100}%`;
}

/* Khi thi thử, luôn tự ghi âm và tự dừng như thi thật. */
const opt = (name) => mock.active || settings[name];

function renderStrip() {
  const q = S.question;
  // Trong phòng thi, thí sinh vẫn được cầm cue card của Part 2.
  const hidden = settings.hideQuestion && !S.revealed && !(mock.active && q.part === 2);
  const talking = ['starting', 'rec', 'stopping'].includes(S.phase);
  $('strip2').innerHTML = `${hidden ? `<p class="qmeta">Part ${q.part} · ${esc(q.topic)}</p><p class="muted">Câu hỏi đang ẩn. Hãy bấm nghe như khi giám khảo hỏi.</p>` : questionHtml(q)}
    <div class="actions"><button type="button" class="btn sm" data-q="say" ${talking || S.phase === 'asking' ? 'disabled' : ''}>Nghe câu hỏi</button>
    ${hidden ? '<button type="button" class="btn sm quiet" data-q="reveal">Hiện chữ</button>' : ''}
    <label class="switch"><input type="checkbox" data-setting="hideQuestion" ${settings.hideQuestion ? 'checked' : ''}>Ẩn chữ để luyện nghe</label></div>`;
}

function renderRecorder() {
  const p = S.phase;
  const part2 = S.question.part === 2;
  const btn = (act, text, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}">${text}</button>`;
  const start = micMode() === 'text' ? 'Bắt đầu nói' : 'Bắt đầu ghi âm';
  const busy = '<button type="button" class="btn" disabled>Đang xử lý…</button>';
  $('recActions').innerHTML = mock.active
    ? (p === 'idle' ? btn('rec', 'Trả lời câu này', 'primary') + btn('skip', 'Bỏ qua câu này')
      : p === 'asking' ? btn('answer', part2 ? 'Chuẩn bị luôn' : 'Trả lời luôn', 'primary')
        : p === 'prep' ? btn('rec', 'Nói luôn', 'primary')
          : p === 'rec' ? btn('stop', 'Nói xong', 'stop') : busy)
    : p === 'idle' ? (part2 ? btn('prep', 'Bắt đầu chuẩn bị', 'primary') + btn('rec', 'Bỏ qua chuẩn bị, nói luôn') : btn('rec', start, 'primary')) + btn('type', 'Tự gõ script', 'quiet')
      : p === 'prep' ? btn('rec', 'Nói luôn', 'primary') + btn('cancel', 'Hủy')
        : p === 'ready' ? btn('rec', start, 'primary') + btn('cancel', 'Hủy')
          : p === 'rec' ? btn('stop', 'Dừng', 'stop')
            : p === 'done' ? btn('edit', 'Tiếp tục: sửa script', 'primary') + btn('redo', S.blob ? 'Ghi âm lại' : 'Nói lại') : busy;
  $('autoRecordRow').hidden = !part2;
  $('recToggles').hidden = mock.active || !['idle', 'prep', 'ready'].includes(p);
  $('recModeRow').hidden = !PHONE || !SR;
  $('notesCard').hidden = !part2;
  if ($('notes').value !== S.notes) $('notes').value = S.notes;
  renderStrip();
  if (p === 'asking') {
    drawClock('Giám khảo đang hỏi', partLimit(), partLimit(), false);
  } else if (p === 'idle' || p === 'starting') {
    const prep = Number(settings.prep);
    if (part2) drawClock(`Chuẩn bị ${mmss(prep)}, sau đó nói tối đa ${mmss(partLimit())}`, prep, prep, false);
    else drawClock(`Nói tối đa ${mmss(partLimit())}`, partLimit(), partLimit(), false);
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
  // Nói xong thì khung này thành ô sửa được ngay.
  const editing = S.phase === 'done' && !mock.active;
  $('live').hidden = $('livePrivacy').hidden = editing;
  $('liveEditBox').hidden = !editing;
  $('liveTitle').textContent = editing ? 'Script của bạn' : 'Bản chép lời trực tiếp';
  if (editing) {
    if ($('liveEdit').value !== S.edited) $('liveEdit').value = S.edited;
    return;
  }
  const list = listening ? [...S.segments, ...rec.live] : S.segments;
  const interim = listening && rec.interim ? ` <span class="interim">${esc(rec.interim)}</span>` : '';
  let empty = 'Lời bạn nói sẽ hiện ở đây.';
  if (!SR) empty = `Trình duyệt này không hỗ trợ chép lời tự động. ${SPEECH_HINT} Bạn cũng có thể ghi âm rồi tự gõ script.`;
  else if (micMode() === 'audio') empty = 'Đang chọn chế độ chỉ ghi âm. Bạn sẽ tự gõ script sau khi nói.';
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
  if (opt('autoRecord') && micMode() !== 'text') {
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
    if (opt('autoRecord')) startRecording();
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
  const wantText = micMode() !== 'audio';
  const wantAudio = micMode() !== 'text';
  S.phase = 'starting';
  renderRecorder();
  notice(SR ? '' : `Trình duyệt này không hỗ trợ chép lời tự động, nên chỉ ghi âm. ${SPEECH_HINT}`);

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
  Object.assign(S, { segments: [], raw: '', edited: '', corrected: '', issues: null, grammarFor: null, blob: null, url: '', duration: 0, at: new Date().toISOString(), limit: Number(partLimit()) });
  rec.live = [];
  rec.interim = '';
  rec.beeped = false;
  rec.startedAt = performance.now();
  S.phase = 'rec';
  renderRecorder();
  const tick = () => {
    const left = S.limit - (performance.now() - rec.startedAt) / 1000;
    drawClock(left < 0 ? 'Đã quá giờ' : !rec.media ? 'Đang nghe' : 'Đang ghi âm', S.limit, left, true);
    if (left <= 0 && !rec.beeped) {
      rec.beeped = true;
      beep(2);
      if (opt('autoStop')) stopRecording();
    }
  };
  tick();
  rec.ticker = setInterval(tick, 200);
  if (wantText) startRecognition(token);
}

/* Chép lời hỏng giữa chừng. Đang ghi âm thì cứ ghi tiếp; chỉ chép lời thì dừng lại và chỉ cách khác. */
function recognitionFailed(message) {
  rec.srStopped = true;
  if (rec.media) { notice(`${esc(message)} File ghi âm vẫn đang được lưu.`); return; }
  const text = `<p>${esc(message)}</p><div class="actions"><button type="button" class="btn sm" data-mic="audio">Chuyển sang ghi âm</button></div>`;
  if (S.segments.length || rec.live.length || rec.interim) { stopRecording(); notice(text); return; }
  abortRecording();
  S.phase = 'idle';
  notice(text);
  renderRecorder();
  $('recNotice').scrollIntoView({ block: 'center' }); // trên điện thoại, thông báo nằm dưới mép màn hình
}

function startRecognition(token) {
  let quickEnds = 0;
  let heardStart = false;
  rec.srStopped = false;
  const run = () => {
    const sr = new SR();
    const began = performance.now();
    rec.sr = sr;
    sr.lang = settings.accent;
    sr.continuous = true;
    sr.interimResults = true;
    sr.onstart = () => {
      // Chỉ chép lời: đồng hồ chạy từ lúc máy bắt đầu nghe, không tính thời gian hỏi quyền micro.
      if (token === rec.token && !heardStart && !rec.media && S.phase === 'rec') rec.startedAt = performance.now();
      heardStart = true;
    };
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
        if (prev && ANDROID && isRevision(prev, text)) finals.pop();
        finals.push({ text, conf });
      }
      rec.live = finals;
      rec.interim = interim.trim();
      renderLive();
    };
    sr.onerror = (e) => {
      if (token !== rec.token || e.error === 'no-speech' || e.error === 'aborted') return;
      const map = {
        'not-allowed': 'Trình duyệt chặn nhận diện giọng nói. Hãy cho phép Micro rồi ghi âm lại.',
        'service-not-allowed': `Trình duyệt này không cho phép chép lời. ${SPEECH_HINT}`,
        network: 'Không kết nối được dịch vụ nhận diện giọng nói. Hãy kiểm tra mạng rồi thử lại.',
        'audio-capture': 'Nhận diện giọng nói không dùng được micro cùng lúc với ghi âm. Hãy chọn "Chỉ chép lời" trong Cài đặt, hoặc đóng ứng dụng khác đang dùng micro.',
        'language-not-supported': 'Trình duyệt không hỗ trợ nhận diện giọng Anh đã chọn.'
      };
      recognitionFailed(map[e.error] || `Nhận diện giọng nói gặp lỗi (${e.error}).`);
    };
    sr.onend = () => {
      if (token !== rec.token || rec.sr !== sr) return;
      flushLive();
      quickEnds = performance.now() - began < 1000 ? quickEnds + 1 : 0;
      if (S.phase === 'rec' && !rec.srStopped && quickEnds < 5) {
        // Dịch vụ tự ngắt sau một lúc im lặng: nối lại để chép tiếp.
        setTimeout(() => { if (token === rec.token && S.phase === 'rec') run(); }, 150);
      } else {
        rec.sr = null;
        if (S.phase === 'rec' && !rec.srStopped) recognitionFailed(`Phần chép lời liên tục bị ngắt nên đã dừng. ${SPEECH_HINT}`);
      }
      renderLive();
    };
    try { sr.start(); } catch (err) { console.warn('SpeechRecognition:', err); rec.sr = null; recognitionFailed(`Không bật được phần chép lời. ${SPEECH_HINT}`); }
  };
  run();
}

/* Chrome trên Android gửi lại cả câu dài dần (đoạn tạm có độ chắc chắn 0): thay đoạn trước thay vì nối thêm. */
function isRevision(prev, text) {
  const a = prev.text.toLowerCase();
  const b = text.toLowerCase();
  if (b.startsWith(a)) return true;
  return !prev.conf && b.length >= a.length * 0.7 && a.split(' ')[0] === b.split(' ')[0];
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
  const session = S;
  if (mock.active) { mockAnswered(session); return; }
  if (!S.raw && SR && micMode() !== 'audio' && $('recNotice').hidden) {
    notice(S.blob
      ? '<p>Máy không chép được lời nào. Có thể thiết bị chỉ cho một chức năng dùng micro. Bạn có thể tự gõ script bên dưới, hoặc nói lại ở chế độ chỉ chép lời.</p><div class="actions"><button type="button" class="btn sm" data-mic="text">Nói lại, chỉ chép lời</button></div>'
      : `<p>Máy không nghe được lời nào. Hãy kiểm tra quyền dùng micro và nói gần máy hơn. ${esc(SPEECH_HINT)} Bạn có thể tự gõ script bên dưới, hoặc ghi âm để nghe lại.</p><div class="actions"><button type="button" class="btn sm" data-mic="audio">Chuyển sang ghi âm</button></div>`);
  }
  renderRecorder();
  persist();
  storeAudio(session);
  ensurePauses(session);
}

/* Lưu bản ghi vào IndexedDB để nghe lại và so sánh về sau. */
async function storeAudio(session) {
  if (!session.blob || !settings.keepAudio) return;
  try {
    await audioDb.put(session.id, session.blob);
    session.audioSafe = session.audioStored = true;
    if (session.saved) patchHistory(session.id, { hasAudio: true });
  } catch (err) {
    console.warn('IndexedDB:', err);
    toast('Không lưu được file ghi âm vào trình duyệt. Hãy bấm "Tải file ghi âm" nếu muốn giữ lại.', 7000);
  }
}

/* Dừng ngay và bỏ lượt ghi hiện tại (khi thoát thi thử). */
function abortRecording() {
  rec.token++;
  clearInterval(rec.ticker);
  if (rec.media && rec.media.state !== 'inactive') { rec.media.ondataavailable = null; rec.media.stop(); }
  if (rec.sr) { try { rec.sr.abort(); } catch { /* đã dừng */ } rec.sr = null; }
  closeStream(rec.stream);
  rec.stream = rec.media = null;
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
  if (S.saved) {
    if (!leaveSession()) return;
  } else {
    if (hasContent() && !confirm('Ghi âm lại sẽ xóa bản ghi và script hiện tại của câu này. Tiếp tục?')) return;
    audioDb.remove(S.id);
  }
  retry();
}
/* Lượt mới cho cùng câu hỏi, giữ lại ghi chú. */
function retry() {
  const { question, notes } = S;
  resetSession(question);
  S.notes = notes;
  go(2);
}

/* ==========================================================================
   Bước 3: script và thống kê
   ========================================================================== */
const WORD_RE = /\$?\d{1,3}(?:,\d{3})+(?:\.\d+)?(?:th)?%?(?![A-Za-z0-9])|\$?\d+(?:\.\d+)?(?:st|nd|rd|th|s)?%?(?![A-Za-z0-9])|[A-Za-z0-9\u00C0-\u024F]+(?:['’][A-Za-z]+)*/g;
const words = (text) => text.match(WORD_RE) || [];
/* Chỉ đếm khi từ đứng ở vị trí của từ đệm, để "I like it" hay "what kind of music" không bị tính.
   Mỗi mục: tên, mẫu, và hàm xét đoạn trước/sau (không dùng lookbehind vì Safari trước 16.4 không hỗ trợ). */
const HEDGE_BEFORE = /\b(?:i|he|she|it|we|they|you|is|was|are|were|am|i'm|it's|he's|she's|we're|they're|that's|feel|feels|felt|just|get|got)\s+$/i;
const isLikeFiller = (before, after) => (/(?:^\s*|[.!?]\s+|,\s*)$/.test(before) && /^\s*,/.test(after))
  || (/\b(?:um+|uh+|er+|so|and|but|just)\s*,?\s+$/i.test(before) && /^(?:\s*,|\s+(?:um+|uh+|er+|you know|i|he|she|they|we|really|so|when)\b)/i.test(after))
  || (/\b(?:is|was|were|are|i'm|it's|he's|she's|they're)\s+$/i.test(before) && /^(?:\s*,|\s+(?:um+|uh+|er+|you know|really|so|very|oh|wow|i)\b)/i.test(after))
  || /^\s*,?\s+like\b/i.test(after);
const FILLER_RES = [
  ['um', /\bu+m+\b|\buhm+\b/gi], ['uh', /\bu+h+\b/gi], ['er', /\be+r+m*\b/gi], ['hmm', /\bh+m+\b/gi],
  ['like', /\blike\b/gi, isLikeFiller],
  ['you know', /\byou know\b/gi, (before, after) => !/\b(?:do|did|if|as|when|that|because|people|things|everything|let|don't|didn't|what|who|how|where|would|will|may|might)\s+$/i.test(before)
    && !/^\s+(?:how|what|who|where|why|when|which|that|him|her|them|me|the|a|about|if|whether|each|any|some|my|his|your)\b/i.test(after)],
  ['actually', /\bactually\b/gi], ['basically', /\bbasically\b/gi],
  ['I mean', /\bi mean\b/gi, (before) => !/\b(?:what|that|do|know|if)\s+$/i.test(before)],
  ['kind of', /\bkind of\b/gi, (before) => HEDGE_BEFORE.test(before)],
  ['sort of', /\bsort of\b/gi, (before) => HEDGE_BEFORE.test(before)]
];
const PURE_FILLER = /^(u+m+|uhm+|u+h+|e+r+m*|h+m+|a+h+)$/i;

function countFillers(text) {
  const out = {};
  text = String(text || '').replace(/’/g, "'");
  for (const [name, rx, test] of FILLER_RES) {
    const n = [...text.matchAll(rx)].filter((m) => !test || test(text.slice(0, m.index), text.slice(m.index + m[0].length))).length;
    if (n) out[name] = n;
  }
  return out;
}
const fillerTotal = (f) => Object.values(f || {}).reduce((a, b) => a + b, 0);
const fillerText = (f) => Object.entries(f || {}).map(([k, v]) => `${k} (${v})`).join(', ');
const wpmOf = (s) => (s.duration >= 3 ? Math.round(words(s.edited).length / (s.duration / 60)) : 0);

function timeStatus(s) {
  const part = s.part || s.question.part; // nhận cả phiên đang luyện lẫn bản ghi lịch sử
  if (!s.duration) return { key: 'none', text: 'Không ghi âm' };
  if (s.duration > s.limit + 1) return { key: 'over', text: `Nói lố ${mmss(s.duration - s.limit)}` };
  if (s.duration < minTime(part, s.limit)) return { key: 'short', text: `Thiếu, nên đạt ${mmss(minTime(part, s.limit))}` };
  return { key: 'ok', text: 'Đạt' };
}

function renderEditor() {
  $('rawBox').innerHTML = S.raw ? segmentHtml(S.segments) : '<span class="placeholder">Chưa có bản chép lời.</span>';
  $('edited').value = S.edited;
  $('draftState').textContent = '';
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
  $('fillerDetail').textContent = [f && `Từ đệm: ${f}.`, pace].filter(Boolean).join(' ');
  $('analyzeBtn').disabled = !S.edited.trim();
}

/* ==========================================================================
   Diff theo từ
   ========================================================================== */
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/* plain = true: đọc theo số đếm (2015 -> two thousand fifteen) thay vì kiểu năm (twenty fifteen). */
function numberWords(n, plain) {
  if (n >= 1e6) return [...numberWords(Math.floor(n / 1e6)), 'million', ...(n % 1e6 ? numberWords(n % 1e6) : [])];
  if (n < 20) return [ONES[n]];
  if (n < 100) return n % 10 ? [TENS[Math.floor(n / 10)], ONES[n % 10]] : [TENS[n / 10]];
  if (!plain && n >= 1100 && n < 2100 && !(n >= 2000 && n < 2010) && n % 100) {
    const low = n % 100;
    return [...numberWords(Math.floor(n / 100)), ...(low < 10 ? ['oh'] : []), ...numberWords(low)];
  }
  if (n < 1000) return [ONES[Math.floor(n / 100)], 'hundred', ...(n % 100 ? numberWords(n % 100) : [])];
  return [...numberWords(Math.floor(n / 1000), true), 'thousand', ...(n % 1000 ? numberWords(n % 1000, true) : [])];
}

const ORDINALS = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
/* 1,000 / 7.5 / 1st / 1990s / $20 / 50% -> cách đọc thành chữ. */
function numericKeys(w) {
  const m = w.match(/^(\$)?(\d[\d,]*)(?:\.(\d+))?(st|nd|rd|th|s)?(%)?$/);
  if (!m) return null;
  const n = Number(m[2].replace(/,/g, ''));
  if (n >= 1e9) return null;
  const out = numberWords(n);
  const last = out[out.length - 1];
  if (m[3]) out.push('point', ...[...m[3]].map((d) => ONES[d]));
  else if (m[4] === 's') out[out.length - 1] = last.endsWith('y') ? `${last.slice(0, -1)}ies` : `${last}s`;
  else if (m[4]) out[out.length - 1] = ORDINALS[last] || (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`);
  if (m[1]) out.push(n === 1 && !m[3] ? 'dollar' : 'dollars');
  if (m[5]) out.push('per', 'cent');
  return out;
}
const CONTRACTIONS = {
  percent: 'per cent',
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
  ['threw', 'through'], ['which', 'witch'], ['be', 'bee'], ['wait', 'weight'], ['hi', 'high'], ['break', 'brake'], ['sale', 'sail'], ['fair', 'fare']]
  .forEach((g) => g.forEach((w) => { HOMOPHONES[w] = g[0]; }));
// Đồng âm có dạng viết tắt: so cả từ, vì khi so khớp chúng được tách thành hai từ.
const SAME_SOUND = [['its', "it's"], ['there', 'their', "they're"], ['your', "you're"], ['whose', "who's"], ['theirs', "there's"], ['aisle', 'isle', "i'll"], ['heel', 'heal', "he'll"], ['weed', "we'd"], ['wheel', "we'll"]];
const plainWord = (w) => w.toLowerCase().replace(/’/g, "'");
const sameSound = (a, b) => SAME_SOUND.some((g) => g.includes(plainWord(a)) && g.includes(plainWord(b)));

function wordKeys(word) {
  const w = word.toLowerCase().replace(/’/g, "'");
  let parts;
  const num = numericKeys(w);
  if (num) parts = num;
  else if (has(CONTRACTIONS, w)) parts = CONTRACTIONS[w].split(' ');
  else if (w.endsWith("n't")) parts = [w.slice(0, -3), 'not'];
  else {
    const m = w.match(/^(.+)'(m|re|ve|ll|d|s)$/);
    if (m && (m[2] !== 's' || IS_WORDS.has(m[1]))) parts = [m[1], { m: 'am', re: 'are', ve: 'have', ll: 'will', d: 'would', s: 'is' }[m[2]]];
    else parts = [w.replace(/'/g, '')];
  }
  return parts.map(normKey);
}
function normKey(p) {
  let k = p;
  if (k.length >= 6) k = k.replace('our', 'or').replace(/is(e|ed|es|ing|ation)$/, 'iz$1');
  return has(HOMOPHONES, k) ? HOMOPHONES[k] : k;
}

/* Một con số có thể đọc nhiều cách: 2015 = twenty fifteen = two thousand (and) fifteen. */
function numberReadings(w) {
  if (!/^\d{4}$/.test(w)) return [];
  const n = Number(w);
  const out = [numberWords(n, true)];
  if (n % 100 === 0 && n % 1000) out.push([...numberWords(n / 100), 'hundred']);
  if (n > 2000 && n < 2010) out.push(['twenty', 'oh', ONES[n % 10]]);
  return out.map((r) => r.map(normKey));
}
/* Tách danh sách từ thành khóa so khớp; other là chuỗi khóa của bản bên kia để chọn cách đọc số. */
function flattenKeys(list, other = '') {
  const out = [];
  let money = null; // "$2.5 million" đọc là "two point five million dollars"
  list.forEach((w, idx) => {
    if (PURE_FILLER.test(w.text)) return;
    let keys = wordKeys(w.text);
    const alt = other && numberReadings(w.text).find((r) => other.includes(` ${r.join(' ')} `));
    if (alt && !other.includes(` ${keys.join(' ')} `)) keys = alt;
    const next = list[idx + 1];
    if (/^\$\d/.test(w.text) && next && /^(?:hundred|thousand|million|billion|trillion)$/i.test(next.text)) { keys = keys.slice(0, -1); money = { key: 'dollars', idx }; }
    out.push(...keys.map((key) => ({ key, idx })));
    if (money && money.idx !== idx) { out.push(money); money = null; }
  });
  return out;
}
const joinKeys = (flat) => ` ${flat.map((x) => x.key).filter((k) => k !== 'and').join(' ')} `;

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
  const A = flattenKeys(rawWords, joinKeys(flattenKeys(out)));
  const B = flattenKeys(out, joinKeys(flattenKeys(rawWords)));
  const info = out.map(() => ({ eq: 0, sub: 0, miss: 0, raw: new Set() }));
  const lost = new Map(); // từ máy nghe -> vị trí chèn
  const usedRaw = new Map(); // từ máy nghe -> từ trong bản đã sửa
  for (const [i, j, at] of alignKeys(A.map((x) => x.key), B.map((x) => x.key))) {
    if (i >= 0 && j >= 0) {
      const inf = info[B[j].idx];
      const same = A[i].key === B[j].key || (B[j].key === 'a' && A[i].key === 'one' && /^\$?\d/.test(rawWords[A[i].idx].text)); // "100" = "a hundred"
      inf[same ? 'eq' : 'sub']++;
      inf.raw.add(A[i].idx);
      usedRaw.set(A[i].idx, B[j].idx);
    } else if (j >= 0) info[B[j].idx].miss++;
    else if (!lost.has(A[i].idx)) lost.set(A[i].idx, at < B.length ? B[at].idx : out.length);
  }
  out.forEach((w, k) => {
    const inf = info[k];
    if (PURE_FILLER.test(w.text)) { w.type = 'filler'; return; }
    const heard = [...inf.raw].map((r) => rawWords[r]);
    if (heard.length === 1 && sameSound(heard[0].text, w.text)) return;
    // "one hundred and five" với "105": chữ "and" không phải là lỗi.
    if (inf.miss && w.text.toLowerCase() === 'and' && k > 0 && k < out.length - 1) {
      const next = info[k + 1].raw;
      if ([...info[k - 1].raw].some((r) => next.has(r) && /^\$?\d/.test(rawWords[r].text))) return;
    }
    if (inf.sub || (inf.miss && inf.eq)) { w.type = 'wrong'; w.heard = heard.map((h) => h.text).join(' '); }
    else if (inf.miss) w.type = 'missing';
    else if (heard.some((h) => h.conf > 0 && h.conf < 0.75)) { w.type = 'low'; w.conf = Math.min(...heard.map((h) => h.conf || 1)); }
  });
  // Chiều ngược lại: máy ghi "two thousand and fifteen", bạn sửa thành "2015".
  const numberAnd = (r) => rawWords[r].text.toLowerCase() === 'and' && usedRaw.has(r - 1) && usedRaw.get(r - 1) === usedRaw.get(r + 1) && /^\$?\d/.test(out[usedRaw.get(r - 1)].text);
  const extras = [...lost].filter(([r]) => !usedRaw.has(r) && !numberAnd(r)).map(([r, before]) => ({ text: rawWords[r].text, before }));
  return { words: out, extras };
}

function diffList(diff) {
  return [
    ...diff.words.filter((w) => w.type === 'wrong' || w.type === 'missing').map((w) => ({ word: w.text, heard: w.heard, type: w.type })),
    ...diff.extras.map((e) => ({ word: e.text, heard: e.text, type: 'extra' }))
  ];
}
function matchPct(diff) {
  const scored = diff.words.filter((w) => w.type !== 'filler');
  const bad = scored.filter((w) => w.type === 'wrong' || w.type === 'missing').length;
  return scored.length ? Math.round((1 - bad / scored.length) * 100) : null;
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
  }
  if (!S.issues) checkGrammar();
  currentDiff = S.raw ? diffWords(S.segments, S.edited) : { words: [], extras: [] };
  renderDiff();
  renderGrammar();
  renderShadow();
  $('feedback').value = S.feedback;
  fillScores($('sessionScores'), S);
  renderFluency();
  ensurePauses(S);
  saveSession();
  syncWords(S.id, diffList(currentDiff));
  $('compareBtn').hidden = attemptsOf(S.question.text).length < 2;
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
    const okPct = matchPct(currentDiff) ?? 0;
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

/* Chọn phiên âm hợp với giọng: ưu tiên bản ghi đúng giọng, sau đó đoán theo ký hiệu đặc trưng. */
function pickIpa(phon, accent) {
  const uk = accent === 'en-GB';
  const tagged = phon.find((p) => p.text && (p.audio || '').includes(uk ? '-uk.' : '-us.'));
  if (tagged) return { ipa: tagged.text, exact: true };
  const score = (t) => {
    const american = /[ɹɝɚ]|oʊ|ɾ/.test(t) ? 1 : 0;
    const british = /ɒ|əʊ|ɜː|ɪə|eə|ʊə/.test(t) ? 1 : 0;
    const other = /[ɐɘʈɵ]|oː/.test(t) ? 2 : 0; // Úc, Ấn Độ...
    return (uk ? british - american : american - british) - other + (t.startsWith('/') ? 0.1 : 0);
  };
  const best = phon.filter((p) => p.text).map((p) => ({ ipa: p.text, s: score(p.text) })).sort((a, b) => b.s - a.s)[0];
  return best ? { ipa: best.ipa, exact: best.s >= 1 } : { ipa: '', exact: false };
}

async function lookup(word) {
  const w = plainWord(word);
  if (dictCache.has(w)) return dictCache.get(w);
  const accent = settings.accent;
  const uk = accent === 'en-GB';
  let result = null;
  for (const form of baseForms(w)) {
    const entries = await fetchEntry(form);
    if (!entries) continue;
    const phon = entries.flatMap((e) => (Array.isArray(e.phonetics) ? e.phonetics : []));
    if (entries[0].phonetic) phon.push({ text: entries[0].phonetic });
    const withAudio = phon.filter((p) => /^https:\/\//.test(p.audio || ''));
    const own = withAudio.find((p) => p.audio.includes(uk ? '-uk.' : '-us.'));
    // Phiên âm ghi sẵn trong data/pronunciation_tips.json được ưu tiên hơn từ điển.
    const fixed = data.tips.map((t) => t.words[form]).find((x) => x && str(uk ? x.uk : x.us));
    result = {
      form,
      ...(fixed ? { ipa: uk ? fixed.uk : fixed.us, exact: true } : pickIpa(phon, accent)),
      audio: (own || withAudio[0] || {}).audio || '', audioExact: Boolean(own),
      meanings: entries.flatMap((e) => e.meanings || []).slice(0, 3).map((m) => ({ pos: m.partOfSpeech, def: ((m.definitions || [])[0] || {}).definition || '' }))
    };
    break;
  }
  if (accent === settings.accent) dictCache.set(w, result);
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
      ${entry.ipa ? `<p class="muted small">${entry.exact ? (settings.accent === 'en-GB' ? 'Giọng Anh-Anh' : 'Giọng Anh-Mỹ') : 'Từ điển không ghi rõ phiên âm này thuộc giọng nào.'}</p>` : ''}
      <ul class="defs" lang="en">${entry.meanings.map((m) => `<li><i>${esc(m.pos)}</i> ${esc(m.def)}</li>`).join('')}</ul>`;
  }
  const tips = tipsFor(word, ipa);
  const clean = encodeURIComponent(word.toLowerCase().replace(/’/g, "'"));
  return `${said}${dict}
    <div class="actions">
      <button type="button" class="btn primary" data-say="1">Nghe phát âm chuẩn</button>
      <button type="button" class="btn" data-say="0.6">Nghe chậm</button>
      <a class="btn quiet" href="https://dictionary.cambridge.org/dictionary/english-vietnamese/${clean}" target="_blank" rel="noopener noreferrer">Nghĩa tiếng Việt</a>
      <button type="button" class="btn quiet" data-add>Thêm vào sổ từ</button>
    </div>
    ${tips.length ? `<h3>Mẹo cho người Việt</h3>${tips.map((t) => `<div class="tip"><b>${esc(t.title)}</b><p>${esc(t.tip)}</p>${t.examples.length ? `<p class="muted small" lang="en">${t.examples.map((e) => `${esc(e.word)} ${esc(e.ipa)}`).join(', ')}</p>` : ''}</div>`).join('')}` : ''}`;
}

async function openWord(word, type = 'ok', heard = '') {
  const token = ++wordToken;
  stopSpeaking();
  $('wordTitle').textContent = word;
  $('wordBody').innerHTML = wordBodyHtml(word, type, heard, null, 'loading');
  $('wordDialog').dataset.word = word;
  openDialog($('wordDialog'));
  let entry = null;
  let state = 'ok';
  try { entry = await lookup(word); } catch { state = 'error'; }
  if (token === wordToken) $('wordBody').innerHTML = wordBodyHtml(word, type, heard, entry, state);
}

let wordAudio = null;
function sayWord(rate, word = $('wordDialog').dataset.word) {
  const norm = word.toLowerCase().replace(/’/g, "'");
  const entry = dictCache.get(norm);
  stopSpeaking();
  const useVoice = () => speakQueue([word], rate);
  // Chỉ dùng file audio khi nó đúng là từ này (không phải dạng gốc).
  if (rate !== 1 || !entry || !entry.audio || entry.form !== norm || (!entry.audioExact && pickVoice().exact)) { useVoice(); return; }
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
  if (!('speechSynthesis' in window)) return { voice: null, exact: false, total: 0 };
  const voices = speechSynthesis.getVoices();
  const norm = (v) => v.lang.replace('_', '-').toLowerCase();
  const best = (list) => list.find((v) => /natural|google|premium|enhanced/i.test(v.name)) || list[0] || null;
  const exact = best(voices.filter((v) => norm(v) === settings.accent.toLowerCase()));
  return { voice: exact || best(voices.filter((v) => norm(v).startsWith('en'))), exact: Boolean(exact), total: voices.length };
}
/* Báo khi máy không có giọng đã chọn, vì lúc đó trình duyệt lặng lẽ dùng giọng khác. */
function renderVoiceNote() {
  const { voice, exact } = pickVoice();
  const name = settings.accent === 'en-GB' ? 'Anh-Anh' : 'Anh-Mỹ';
  const text = exact ? '' : !('speechSynthesis' in window) ? 'Trình duyệt này không hỗ trợ đọc văn bản.'
    : voice ? `Máy này không có giọng ${name}, nên đang đọc bằng giọng ${voice.name} (${voice.lang}). Bạn có thể thêm giọng trong cài đặt ngôn ngữ của máy, hoặc dùng Edge.`
      : 'Máy này chưa có giọng đọc tiếng Anh. Bạn có thể thêm trong cài đặt ngôn ngữ của máy, hoặc dùng Edge.';
  $$('[data-voice-note]').forEach((el) => { el.textContent = text; el.hidden = !text; });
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
    const { voice } = pickVoice();
    if (voice) { u.voice = voice; u.lang = voice.lang; }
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

/* Tách câu mà không cắt ở "7.5", "Mr." hay "U.S.". */
const ABBR = /(?:^|\s)(?:mr|mrs|ms|dr|prof|st|vs|etc|e\.g|i\.e|a\.m|p\.m|(?:[a-z]\.)*[a-hj-z])\.$/i;
function sentences(text) {
  const out = [];
  for (const line of text.split(/\n+/)) {
    let from = 0;
    for (const m of line.matchAll(/[.!?]+["')\]]*(?=\s|$)/g)) {
      const end = m.index + m[0].length;
      if (m[0] === '.' && end < line.length && ABBR.test(line.slice(from, end))) continue;
      out.push(line.slice(from, end));
      from = end;
    }
    out.push(line.slice(from));
  }
  return out;
}
/* Câu quá dài (bản chép lời thường thiếu dấu) thì cắt mỗi khoảng 14 từ. */
function splitParts(text) {
  const out = [];
  sentences(text).forEach((s) => {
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
/* Hai lỗi rất hay gặp mà LanguageTool thường bỏ sót. */
const PAST = { go: 'went', goes: 'went', come: 'came', comes: 'came', eat: 'ate', eats: 'ate', see: 'saw', sees: 'saw', buy: 'bought', buys: 'bought', have: 'had', has: 'had', am: 'was', is: 'was', are: 'were', do: 'did', does: 'did', make: 'made', makes: 'made', take: 'took', takes: 'took', get: 'got', gets: 'got', meet: 'met', meets: 'met', visit: 'visited', visits: 'visited', play: 'played', plays: 'played', watch: 'watched', watches: 'watched', stay: 'stayed', stays: 'stayed', want: 'wanted', wants: 'wanted', feel: 'felt', feels: 'felt', spend: 'spent', spends: 'spent', leave: 'left', leaves: 'left', travel: 'traveled', travels: 'traveled' };
const COUNT = '(?:\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|many|several|some|a few|a couple of|a long)';
const SINCE_RE = new RegExp(`\\bsince(?=\\s+(?:about |around |over |more than |nearly |almost )?${COUNT}\\s+(?:minute|hour|day|week|month|year|time)s?\\b(?!\\s+(?:ago|before|earlier)))`, 'gi');
const PAST_RE = new RegExp(`\\b(?:yesterday|last (?:night|week|weekend|month|year|summer|winter|spring)|${COUNT} (?:day|week|month|year)s? ago),?\\s+(?:I|you|he|she|it|we|they|my \\w+)\\s+(${Object.keys(PAST).join('|')})\\b`, 'gi');
function localIssues(text) {
  const out = [...text.matchAll(SINCE_RE)].map((m) => ({ offset: m.index, length: m[0].length, message: 'Với một khoảng thời gian, dùng "for". "Since" đi với mốc bắt đầu (since 2015).', fix: 'for' }));
  for (const m of text.matchAll(PAST_RE)) {
    out.push({ offset: m.index + m[0].length - m[1].length, length: m[1].length, message: 'Câu có mốc thời gian quá khứ, nên động từ thường chia quá khứ đơn.', fix: PAST[m[1].toLowerCase()] });
  }
  return out.map((m) => ({ offset: m.offset, length: m.length, message: m.message, replacements: [{ value: m.fix }], rule: { category: { id: 'GRAMMAR' } } }));
}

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
    S.issues = [...localIssues(text), ...(json.matches || [])]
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
  else if (!list.length) status.innerHTML = '<p>Công cụ không tìm thấy lỗi rõ ràng.</p>';
  else {
    const by = {};
    list.forEach((m) => { by[m.category] = (by[m.category] || 0) + 1; });
    status.innerHTML = `<p><b>${list.length} chỗ cần xem lại:</b> ${esc(Object.entries(by).map(([k, v]) => `${k} (${v})`).join(', '))}</p>`;
  }
  if (list && grammarState !== 'loading') status.innerHTML += '<p class="muted small">Công cụ này hay bỏ sót lỗi về thì, mạo từ và giới từ. Để chắc hơn, hãy dùng thêm mục "Nhờ Claude chấm chi tiết" bên dưới.</p>';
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
  saveSession();
}

/* --- Prompt gửi Claude --- */
function questionText(q) {
  return [q.text, ...(q.points && q.points.length ? ['You should say:', ...q.points.map((p) => `- ${p}`), q.explain || ''] : [])].filter(Boolean).join('\n');
}

function buildPrompt(r) {
  const limit = r.limit || settings.limits[r.part];
  return `Bạn là giám khảo IELTS Speaking giàu kinh nghiệm. Hãy chấm bài nói dưới đây và nhận xét bằng tiếng Việt (giữ nguyên câu tiếng Anh khi trích dẫn).

## Câu hỏi (Part ${r.part}, chủ đề ${r.topic})
${questionText({ text: r.question, points: r.points, explain: r.explain })}

## Thống kê
- Thời lượng: ${r.duration ? `${mmss(r.duration)} / giới hạn ${mmss(r.limit)} (${timeStatus(r).text})` : 'không ghi âm'}
- Số từ: ${r.wordCount}; tốc độ: ${r.wpm ? `${r.wpm} WPM` : 'không có'}
- Từ đệm: ${fillerTotal(r.fillers) ? fillerText(r.fillers) : 'không có'}
- Khoảng lặng đo từ file ghi âm: ${pauseText(r.pauses) || 'không có dữ liệu'}

## Bản máy nghe được (Speech Recognition, có thể sai)
<raw_transcript>
${r.raw || '(không có)'}
</raw_transcript>

## Bản tôi đã sửa cho khớp với những gì thực sự nói (dùng bản này để chấm ngữ pháp và từ vựng)
<edited_transcript>
${r.edited}
</edited_transcript>

## Từ lệch giữa hai bản (nghi phát âm chưa rõ)
${r.diff.length ? r.diff.map((d) => `- ${diffLine(d)}`).join('\n') : r.raw ? '- Không có' : '- Không so sánh được'}

${(r.pron || '').trim() ? `## Nhận xét phát âm từ Gemini (Gemini đã nghe file ghi âm, có thể sai)
<pronunciation_feedback>
${r.pron.trim()}
</pronunciation_feedback>

` : ''}## Tiêu chí chấm
${data.rubric}

## Yêu cầu
1. Ước lượng band cho từng tiêu chí trong 4 tiêu chí và Overall, mỗi điểm kèm lý do và dẫn chứng từ bài nói. ${(r.pron || '').trim() ? 'Bạn không nghe được audio, nên hãy chấm Pronunciation dựa trên nhận xét của Gemini ở trên và nói rõ điều đó.' : 'Bạn không nghe được audio, nên hãy nói rõ điểm Pronunciation chỉ là suy đoán từ danh sách từ lệch.'}
2. Liệt kê lỗi ngữ pháp theo bảng: câu gốc, câu sửa, giải thích ngắn bằng tiếng Việt. Transcript nói thường thiếu dấu câu, nên bỏ qua lỗi dấu câu và viết hoa.
3. Với các từ lệch, đoán âm tôi có thể đọc sai (âm cuối, trọng âm, nguyên âm dài/ngắn...), kèm IPA và cách sửa cho người Việt.
4. Gợi ý nâng cấp từ vựng và collocation lên band 7.0–8.0, chỉ rõ thay cho từ nào trong bài.
5. Viết lại bài mẫu band 7.5–8.0, giữ nguyên ý tưởng của tôi, giọng văn nói tự nhiên, độ dài nói vừa ${mmss(limit)}.
6. Nêu 3 việc ưu tiên cần luyện tiếp.
7. ${SCORE_LINES}`;
}

/* ==========================================================================
   Lịch sử
   ========================================================================== */
function recordOf(s) {
  const q = s.question;
  const diff = s.raw ? diffWords(s.segments, s.edited) : null;
  return {
    id: s.id, at: s.at || new Date().toISOString(), part: q.part, topic: q.topic, question: q.text, points: q.points || [], explain: q.explain || '',
    duration: Math.round(s.duration * 10) / 10, limit: s.limit, wpm: wpmOf(s), wordCount: words(s.edited).length, fillers: countFillers(s.edited),
    raw: s.raw, segments: s.segments, edited: s.edited, corrected: s.grammarFor === s.edited && s.corrected !== s.edited ? s.corrected : '',
    diff: diff ? diffList(diff) : [], match: diff ? matchPct(diff) : null,
    feedback: s.feedback, pron: s.pron, band: s.band, criteria: s.criteria, pauses: s.pauses, notes: s.notes, mockId: s.mockId, hasAudio: s.audioStored, pinned: s.pinned
  };
}

function saveSession() {
  if (!hasContent() && !S.saved) return false;
  if (S.deleted) { $('saveState').textContent = 'Bài này đã bị xóa khỏi lịch sử'; return false; }
  const record = recordOf(S);
  S.at = record.at;
  const all = loadList(KEYS.history);
  const i = all.findIndex((h) => h.id === S.id);
  if (i >= 0) all[i] = record;
  else all.unshift(record);
  const ok = store(KEYS.history, all);
  S.unsafe = !ok;
  if (ok && !S.saved) {
    S.saved = true;
    clearDraft();
    cleanHistory();
  }
  $('saveState').textContent = ok ? 'Đã tự động lưu vào lịch sử' : 'Chưa lưu được vào lịch sử';
  updateHistoryCount();
  renderPin();
  return ok;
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

function renderHistory() {
  const all = loadList(KEYS.history).sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
  const open = new Set($$('#historyList details[open]').map((d) => d.dataset.id));
  $('exportAll').disabled = !all.length;
  releaseHistoryAudio();
  const tries = practisedCounts();
  updateHistoryCount();
  if (!all.length) {
    $('historyList').innerHTML = '<div class="card empty">Chưa có bài nào. Bài luyện được tự động lưu khi bạn tới bước Phân tích hoặc chuyển sang câu khác.</div>';
    return;
  }
  const block = (title, text, lang = 'en') => (text ? `<div><h3>${title}</h3><div class="transcript" lang="${lang}">${esc(text)}</div></div>` : '');
  $('historyList').innerHTML = all.map((h) => {
    const id = esc(h.id);
    const stats = [h.band ? `Band ${h.band}` : '', h.mockId ? 'Thi thử' : '', h.duration ? `${mmss(h.duration)} / ${mmss(h.limit)}` : '', h.wpm ? `${h.wpm} WPM` : '', `${fillerTotal(h.fillers)} từ đệm`, (h.diff || []).length ? `${h.diff.length} chỗ lệch` : ''].filter(Boolean).join(' · ');
    return `<details class="card hitem" data-id="${id}" ${open.has(h.id) ? 'open' : ''}>
      <summary><span class="htitle"><span lang="en">${esc(h.question)}</span><small>Part ${esc(h.part)} · ${esc(dateText(h.at))} · ${esc(stats)}</small></span>
        <button type="button" class="btn quiet sm" data-h="pin" aria-pressed="${Boolean(h.pinned)}" aria-label="${h.pinned ? 'Bỏ ghim' : 'Ghim bài này'}">${h.pinned ? '⭐' : '☆'}</button></summary>
      <div class="hbody">
        ${h.hasAudio ? '<div data-audio><p class="muted small">Đang mở file ghi âm…</p></div>' : ''}
        ${block('Bạn đã nói', h.edited)}
        ${block('Đã sửa ngữ pháp', h.corrected)}
        ${block('Máy nghe được', h.raw)}
        ${block('Ghi chú khi chuẩn bị', h.notes, 'vi')}
        ${block('Từ lệch', (h.diff || []).map(diffLine).join('\n'), 'vi')}
        ${fillerTotal(h.fillers) ? `<p class="small muted">Từ đệm: ${esc(fillerText(h.fillers))}</p>` : ''}
        <label class="field">Nhận xét từ Claude<textarea rows="4" data-feedback>${esc(h.feedback)}</textarea></label>
        ${h.pron ? `<label class="field">Nhận xét phát âm từ Gemini<textarea rows="4" data-pron>${esc(h.pron)}</textarea></label>` : ''}
        <div class="actions">
          <button type="button" class="btn sm" data-h="open">Mở lại để sửa, phân tích</button>
          <button type="button" class="btn sm" data-h="again">Luyện lại câu này</button>
          ${tries.get(h.question) > 1 ? '<button type="button" class="btn sm" data-h="compare">So sánh lần đầu và mới nhất</button>' : ''}
          <button type="button" class="btn sm" data-h="copy">Sao chép script</button>
          <button type="button" class="btn sm" data-h="export">Xuất .md</button>
          <button type="button" class="btn sm quiet danger" data-h="delete">Xóa</button>
        </div>
      </div></details>`;
  }).join('');
  $$('#historyList details[open]').forEach(loadHistoryAudio);
}

function reportMd(h) {
  const section = (title, body) => (body ? `## ${title}\n\n${body}\n\n` : '');
  return `# IELTS Speaking Part ${h.part}: ${h.topic}\n\n` +
    section('Câu hỏi', questionText({ text: h.question, points: h.points, explain: h.explain })) +
    section('Thống kê', [
      `- Ngày luyện: ${dateText(h.at)}`,
      h.duration ? `- Thời lượng: ${mmss(h.duration)} / ${mmss(h.limit)} (${timeStatus(h).text})` : '- Thời lượng: không ghi âm',
      `- Số từ: ${h.wordCount ?? words(h.edited || '').length}`, h.wpm ? `- Tốc độ: ${h.wpm} WPM` : '', h.band ? `- Band: ${h.band}` : '', criteriaText(h.criteria) ? `- Từng tiêu chí: ${criteriaText(h.criteria)}` : '', pauseText(h.pauses) ? `- Khoảng lặng: ${pauseText(h.pauses)}` : '',
      `- Từ đệm: ${fillerTotal(h.fillers) ? fillerText(h.fillers) : 'không có'}`
    ].filter(Boolean).join('\n')) +
    section('Bài tôi đã nói', h.edited) + section('Bản đã sửa ngữ pháp', h.corrected) + section('Bản máy nghe được', h.raw) +
    section('Từ lệch (nghi phát âm chưa rõ)', (h.diff || []).map((d) => `- ${diffLine(d)}`).join('\n')) +
    section('Nhận xét từ Claude', h.feedback) + section('Nhận xét phát âm từ Gemini', h.pron);
}
const saveMd = (text, name) => downloadBlob(new Blob([text], { type: 'text/markdown;charset=utf-8' }), name);

/* ==========================================================================
   Sự kiện
   ========================================================================== */
function bind() {
  $$('#steps button').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.step))));
  $('homeBtn').addEventListener('click', () => { if (!blockedByRecording()) go(1); });
  $$('.top-nav [data-view]').forEach((b) => b.addEventListener('click', () => {
    if (blockedByRecording()) return;
    if (b.dataset.view === 'practice') go(canOpen(step) ? step : 1);
    else showView(b.dataset.view);
  }));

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
    if (path === 'accent') { dictCache.clear(); stopSpeaking(); renderVoiceNote(); }
    if (path === 'ttsRate') stopSpeaking();
    if (path === 'skipPunctuation' && step === 4) checkGrammar();
    if (step === 2 && S.question && ['idle', 'ready', 'done'].includes(S.phase)) renderRecorder();
    else if (path === 'hideQuestion' && step === 2 && S.question) renderStrip();
    if (path === 'hideQuestion' && step === 1) renderPicked();
  });

  /* Bước 1 */
  $('partFilter').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) { filter.part = b.dataset.part; filter.limit = 20; renderPick(); }
  });
  $('topicFilter').addEventListener('change', (e) => { filter.topic = e.target.value; filter.limit = 20; renderPick(); });
  $('searchBox').addEventListener('input', (e) => { filter.q = e.target.value.trim(); filter.limit = 20; renderPick(); });
  $('moreBtn').addEventListener('click', () => { filter.limit += 20; renderPick(); });
  $('resumeBtn').addEventListener('click', () => go(S.edited.trim() || S.duration ? 3 : 2));
  $('discardBtn').addEventListener('click', () => {
    if (!confirm('Bỏ bài đang làm dở? Script và bản ghi của bài này sẽ mất.')) return;
    audioDb.remove(S.id);
    resetSession(null);
    renderPick();
    renderSteps();
  });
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
    pickedHidden = false;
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
    filter.topic = filter.q = $('searchBox').value = '';
    pickedHidden = false;
    $('addText').value = $('addPoints').value = '';
    $('addBox').open = false;
    renderPick();
    toast('Đã thêm câu hỏi');
  });

  /* Bước 2 */
  $('recActions').addEventListener('click', (e) => {
    const act = e.target.dataset.act;
    if (S.phase === 'idle' && (act === 'prep' || act === 'rec') && hasContent()) {
      // Đã có script gõ tay: giữ bài đó và mở lượt mới.
      if (!leaveSession()) return;
      retry();
    }
    if (act === 'answer') mockAnswer();
    if (act === 'skip') mockNext();
    if (act === 'prep') startPrep();
    if (act === 'rec') startRecording();
    if (act === 'cancel') cancelPrep();
    if (act === 'stop') stopRecording();
    if (act === 'redo') redo();
    if (act === 'edit' || act === 'type') go(3);
  });
  $('recNotice').addEventListener('click', (e) => {
    const mode = e.target.dataset.mic;
    if (!mode) return;
    if (S.phase === 'done') { redo(); if (S.phase !== 'idle') return; }
    setSetting('recMode', mode);
    syncSettings();
    notice('');
    renderRecorder();
    toast(mode === 'audio' ? 'Đã chuyển sang ghi âm. Bấm nút để nói lại.' : 'Đã chuyển sang chỉ chép lời. Bấm nút để nói lại.');
  });
  $('strip2').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    if (b.dataset.q === 'say') speakQueue([S.question.text], 0.95);
    else { S.revealed = true; renderStrip(); }
  });
  $('notes').addEventListener('input', (e) => { S.notes = e.target.value; persistSoon(); });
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
    S.audioSafe = true;
  });

  /* Bước 3 */
  ['edited', 'liveEdit'].forEach((id) => $(id).addEventListener('input', (e) => { S.edited = e.target.value; S.at = S.at || new Date().toISOString(); renderStats(); renderSteps(); persistSoon(); }));
  $$('[data-phone]').forEach((el) => { el.hidden = !PHONE; });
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

  $('copyPrompt').addEventListener('click', () => copyText(buildPrompt(recordOf(S)), 'Đã sao chép prompt. Dán vào Claude để chấm.'));
  $('feedback').addEventListener('input', (e) => {
    S.feedback = e.target.value;
    Object.assign(S, withPron(mergeScores(S, parseScores(S.feedback)), S.pron));
    fillScores($('sessionScores'), S);
    persistSoon();
  });
  $('sessionScores').addEventListener('change', () => { Object.assign(S, readScores($('sessionScores'))); fillScores($('sessionScores'), S); persistSoon(); });
  $('compareBtn').addEventListener('click', () => { flushPersist(); openCompare(S.question.text); });
  $('pinBtn').addEventListener('click', () => { S.pinned = !S.pinned; saveSession(); renderPin(); });
  $('copyScriptBtn').addEventListener('click', () => copyText(S.edited, 'Đã sao chép script'));
  $('exportBtn').addEventListener('click', () => {
    saveSession();
    const h = loadList(KEYS.history).find((x) => x.id === S.id);
    if (h) saveMd(reportMd(h), `ielts-part${h.part}-${fileStamp(h.at)}.md`);
    else toast('Bài này không còn trong lịch sử nên không xuất được.');
  });
  $('againBtn').addEventListener('click', () => { if (leaveSession()) retry(); });
  $('nextBtn').addEventListener('click', () => go(1));

  /* Lịch sử */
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
    if (act === 'open') openRecord(h, 4);
    if (act === 'compare') openCompare(h.question);
    if (act === 'copy') copyText(h.edited || '', 'Đã sao chép script');
    if (act === 'export') saveMd(reportMd(h), `ielts-part${h.part}-${fileStamp(h.at)}.md`);
    if (act === 'again') startQuestion({ id: `h-${h.id}`, part: h.part, topic: h.topic, text: h.question, points: h.points, explain: h.explain });
    if (act === 'delete' && confirm('Xóa bài luyện này? Không thể khôi phục.')) {
      store(KEYS.history, loadList(KEYS.history).filter((x) => x.id !== id));
      audioDb.remove(id);
      forgetSource(id);
      if (S.id === id) S.deleted = true;
      renderHistory();
    }
  });
  $('historyList').addEventListener('change', (e) => {
    if (!e.target.matches('[data-feedback], [data-pron]')) return;
    const { id } = e.target.closest('details').dataset;
    const h = loadList(KEYS.history).find((x) => x.id === id);
    if (!h) return;
    const { value } = e.target;
    const changes = e.target.matches('[data-pron]')
      ? { pron: value, ...withPron({ band: h.band, criteria: h.criteria }, value) }
      : { feedback: value, ...withPron(mergeScores(h, parseScores(value)), h.pron) };
    if (patchHistory(id, changes)) toast('Đã lưu nhận xét');
  });
  $('historyList').addEventListener('toggle', (e) => { if (e.target.open) loadHistoryAudio(e.target); }, true);

  /* Hộp thoại */
  $('settingsBtn').addEventListener('click', () => { if (!blockedByRecording()) openDialog($('settingsDialog')); });
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) closeDialog(d); }));

  window.addEventListener('beforeunload', (e) => {
    flushPersist();
    if (isBusy() || mock.active || S.unsafe || (S.blob && !S.audioSafe)) { e.preventDefault(); e.returnValue = ''; }
  });
}

function blockedByRecording() {
  const busy = mock.active || isBusy();
  if (busy) toast(mock.active ? 'Hãy hoàn thành hoặc thoát thi thử trước.' : 'Hãy dừng ghi âm hoặc hủy chuẩn bị trước.');
  return busy;
}

async function init() {
  bind();
  bindFeatures();
  syncSettings();
  window.addEventListener('pagehide', flushPersist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushPersist(); });
  if ('speechSynthesis' in window) {
    speechSynthesis.getVoices();
    if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', renderVoiceNote);
  }
  setTimeout(renderVoiceNote, 1500); // danh sách giọng thường tải chậm
  await loadData();
  restoreDraft();
  go(1, false);
  cleanHistory();
  audioDb.prune();
  // Dọn phiên đăng nhập còn sót từ bản từng có tài khoản; không đụng tới bài luyện.
  try {
    localStorage.removeItem('ielts.sync');
    ['firebaseLocalStorageDb', 'firebase-heartbeat-database'].forEach((name) => indexedDB.deleteDatabase(name));
  } catch { /* bộ nhớ bị chặn */ }
}
init();
