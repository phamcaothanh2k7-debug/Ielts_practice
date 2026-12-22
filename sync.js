'use strict';

/* ==========================================================================
   Tài khoản và đồng bộ (không bắt buộc)
   Dữ liệu luôn nằm trên máy trước; tài khoản chỉ là bản dùng chung giữa các máy.
   Firebase chỉ được tải khi mở mục Tài khoản hoặc khi máy này đang đăng nhập.
   ========================================================================== */
const FIREBASE_URL = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const SYNC_KEY = 'ielts.sync'; // { uid, on, since, base: { mã: dấu vân tay lần đồng bộ trước }, gone: [mã đã xóa] }
const MAX_ITEM = 90000; // ký tự; nhỏ hơn hẳn giới hạn trong firestore.rules để không lượt ghi nào bị từ chối
const cloud = { api: null, loading: null, user: null, pending: null, busy: false, applying: false, timer: 0, status: '', bad: false };

const accountReady = () => typeof firebaseConfig === 'object' && Boolean(firebaseConfig && firebaseConfig.apiKey);

/* Lớp bọc Firebase: phần còn lại của file không gọi thẳng SDK. */
async function makeApi() {
  const [appMod, authMod, db] = await Promise.all(['app', 'auth', 'firestore-lite'].map((n) => import(`${FIREBASE_URL}${n}.js`)));
  const app = appMod.initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);
  auth.languageCode = 'vi';
  const store = db.getFirestore(app);
  const items = (uid) => db.collection(store, 'users', uid, 'items');
  const google = () => {
    const p = new authMod.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    return p;
  };
  return {
    onUser: (fn) => authMod.onAuthStateChanged(auth, fn),
    signIn: () => authMod.signInWithPopup(auth, google()),
    signOut: () => authMod.signOut(auth),
    confirmUser: () => authMod.reauthenticateWithPopup(auth.currentUser, new authMod.GoogleAuthProvider()),
    deleteUser: () => authMod.deleteUser(auth.currentUser),
    /* Mọi mục thay đổi sau mốc since, theo giờ máy chủ. */
    async pull(uid, since) {
      const out = [];
      let after = since ? new db.Timestamp(since[0], since[1]) : null;
      for (;;) {
        const snap = await db.getDocs(db.query(items(uid), db.orderBy('t'), ...(after ? [db.startAfter(after)] : []), db.limit(300)));
        snap.docs.forEach((d) => { const x = d.data(); out.push({ key: d.id, v: x.v, d: x.d, t: [x.t.seconds, x.t.nanoseconds] }); });
        if (snap.docs.length < 300) return out;
        after = snap.docs[snap.docs.length - 1];
      }
    },
    async push(uid, list) {
      const batch = db.writeBatch(store);
      list.forEach((x) => batch.set(db.doc(items(uid), x.key), { v: x.d ? '' : x.v, d: x.d, t: db.serverTimestamp() }));
      await batch.commit();
    },
    async wipe(uid) {
      for (;;) {
        const snap = await db.getDocs(db.query(items(uid), db.limit(200)));
        if (!snap.docs.length) return;
        const batch = db.writeBatch(store);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
  };
}
function loadCloud() {
  if (!cloud.loading) {
    cloud.loading = makeApi().then((api) => { cloud.api = api; api.onUser(onUser); return api; });
    cloud.loading.catch((err) => { console.warn('Firebase:', err); cloud.loading = null; });
  }
  return cloud.loading;
}

/* --------------------------------------------------------------------------
   Những gì được đồng bộ
   -------------------------------------------------------------------------- */
/* Cài đặt phụ thuộc từng máy thì không đồng bộ. */
const DEVICE_SETTINGS = ['recMode', 'keepAudio', 'retention'];
/* Các phần của một bài được so và gộp riêng: sửa script ở máy này và dán nhận xét ở máy kia đều được giữ. */
const PARTS = {
  h: [['edited', 'corrected', 'raw', 'segments', 'diff', 'match', 'wpm', 'wordCount', 'fillers'], ['feedback'], ['band', 'criteria'], ['notes'], ['pauses'], ['pinned']],
  e: [['feedback'], ['band', 'criteria']]
};
const isBlank = (v) => !v || (typeof v === 'object' && !Object.keys(v).length);
/* Lấy phần của tài khoản cho những chỗ máy này chưa sửa kể từ lần đồng bộ trước (base). Cả hai cùng sửa một phần thì giữ bản của máy này. */
function mergeParts(kind, mine, theirs, base) {
  const out = { ...mine };
  const now = printOf(`${kind}_`, JSON.stringify(mine)).split('.');
  const old = base ? base.split('.') : null;
  PARTS[kind].forEach((fields, i) => {
    if (old ? now[i] === old[i] : fields.every((f) => isBlank(mine[f]))) fields.forEach((f) => { out[f] = theirs[f]; });
  });
  return out;
}
/* merge(của máy này, của tài khoản, dấu vân tay cũ): dùng khi cả hai bên cùng sửa một mục. */
const syncKinds = () => ({
  h: {
    key: KEYS.history, id: 'id',
    clean: (x) => { const c = cleanRecord(x); if (c) delete c.hasAudio; return c; }, // file ghi âm chỉ nằm trên từng máy
    merge: (a, b, base) => mergeParts('h', a, b, base)
  },
  q: { key: KEYS.custom, id: 'id', clean: cleanCustom, merge: (a) => a },
  w: {
    key: KEYS.words, id: 'word', clean: cleanWord,
    merge: (a, b) => { const late = b.last > a.last ? b : a; return { ...a, box: late.box, due: late.due, last: late.last, src: [...new Set([...a.src, ...b.src])], ignored: a.ignored || b.ignored }; }
  },
  e: { key: KEYS.exams, id: 'id', clean: cleanExam, merge: (a, b, base) => mergeParts('e', a, b, base) }
});
const SETTINGS_ITEM = 's_settings';

function sharedSettings() {
  const out = {};
  for (const path of [...new Set($$('[data-setting]').map((el) => el.dataset.setting))].sort()) {
    if (DEVICE_SETTINGS.includes(path)) continue;
    const parts = path.split('.');
    const last = parts.pop();
    parts.reduce((o, k) => (o[k] = o[k] || {}), out)[last] = getSetting(path);
  }
  return JSON.stringify(out);
}
const itemKey = (kind, id) => `${kind}_${encodeURIComponent(id)}`;
/* Dấu vân tay ngắn của một mục, để biết mục nào đã đổi. */
function hashOf(s) {
  let a = 0xdeadbeef; let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/* Dấu vân tay của một mục; bài luyện và bài thi có một dấu cho từng phần, nối bằng dấu chấm. */
function printOf(key, v) {
  const parts = key === SETTINGS_ITEM ? null : PARTS[key.slice(0, 1)];
  if (!parts) return hashOf(v);
  const x = JSON.parse(v);
  const rest = { ...x };
  const prints = parts.map((fields) => { fields.forEach((f) => delete rest[f]); return hashOf(JSON.stringify(fields.map((f) => x[f]))); });
  return [...prints, hashOf(JSON.stringify(rest))].join('.');
}
/* mã -> nội dung (chuỗi) của mọi mục trên máy này. */
function localItems() {
  const out = new Map();
  for (const [kind, k] of Object.entries(syncKinds())) {
    loadList(k.key).forEach((x) => { const c = k.clean(x); if (c) out.set(itemKey(kind, c[k.id]), JSON.stringify(c)); });
  }
  out.set(SETTINGS_ITEM, sharedSettings());
  return out;
}

const loadSync = () => {
  const s = load(SYNC_KEY, null);
  return s && typeof s.uid === 'string' ? { on: false, since: null, ...s, base: s.base || {}, gone: Array.isArray(s.gone) ? s.gone : [] } : null;
};
const hasLocalData = () => [KEYS.history, KEYS.custom, KEYS.words, KEYS.exams].some((k) => loadList(k).length);

/* Người dùng tự tay xóa một bài. Bài bị dọn theo thời hạn thì không ghi vào đây, nên bản trong tài khoản vẫn còn. */
function noteDeleted(historyId) {
  const s = loadSync();
  if (!s) return;
  s.gone = [...new Set([...s.gone, itemKey('h', historyId)])];
  store(SYNC_KEY, s);
  syncSoon(3000);
}

/* --------------------------------------------------------------------------
   Đồng bộ
   -------------------------------------------------------------------------- */
/* Gọi từ store(): dữ liệu vừa đổi thì hẹn đồng bộ. */
function dataChanged(key) {
  if (cloud.user && !cloud.applying && [KEYS.history, KEYS.custom, KEYS.words, KEYS.exams, KEYS.settings].includes(key)) syncSoon(8000);
}
function syncSoon(ms) {
  if (!cloud.user) return;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(runSync, ms);
}
function setStatus(text, bad = false) {
  Object.assign(cloud, { status: text, bad });
  renderAccount();
}

/* Đưa thay đổi từ tài khoản vào máy này. Chạy liền một mạch, không chờ mạng ở giữa. */
function applyRemote(state, remote) {
  const kinds = syncKinds();
  const local = localItems();
  const lists = Object.fromEntries(Object.entries(kinds).map(([kind, k]) => [kind, loadList(k.key)]));
  const touched = new Set();
  const removed = [];
  let settingChanges = [];

  for (const r of remote) {
    if (typeof r.key !== 'string' || typeof r.v !== 'string') continue;
    const mine = local.get(r.key);
    const base = state.base[r.key];
    const clean = mine === undefined || printOf(r.key, mine) === base; // máy này chưa sửa gì từ lần trước

    if (r.key === SETTINGS_ITEM) {
      const h = hashOf(r.v);
      if (h === base || (base && !clean)) continue; // cả hai cùng sửa: giữ cài đặt của máy đang dùng
      let saved = null;
      try { saved = JSON.parse(r.v); } catch { continue; }
      settingChanges = settingsFrom(saved).filter(([path]) => !DEVICE_SETTINGS.includes(path));
      state.base[r.key] = h;
      continue;
    }
    const kind = r.key.slice(0, 1);
    const k = kinds[kind];
    if (!k) continue;
    const at = lists[kind].findIndex((x) => itemKey(kind, String(x[k.id])) === r.key);

    if (r.d) {
      if (mine !== undefined && clean) {
        const [gone] = lists[kind].splice(at, 1);
        touched.add(kind);
        if (kind === 'h') removed.push(gone.id);
      }
      delete state.base[r.key];
      state.gone = state.gone.filter((x) => x !== r.key);
      continue;
    }
    let theirs = null;
    try { theirs = k.clean(JSON.parse(r.v)); } catch { /* mục hỏng: bỏ qua */ }
    if (!theirs || itemKey(kind, theirs[k.id]) !== r.key) continue;
    const text = JSON.stringify(theirs);
    const print = printOf(r.key, text);
    if (print === base || state.gone.includes(r.key)) continue;
    state.base[r.key] = print;
    if (text === mine) continue;
    if (mine === undefined) {
      if (kind === 'h' && isExpired(theirs, Number(settings.retention))) { delete state.base[r.key]; continue; }
      lists[kind].push(kind === 'h' ? { ...theirs, hasAudio: false } : theirs);
    } else {
      const next = clean ? theirs : k.merge(JSON.parse(mine), theirs, base);
      lists[kind][at] = kind === 'h' ? { ...next, hasAudio: Boolean(lists[kind][at].hasAudio) } : next;
    }
    touched.add(kind);
  }

  if (touched.has('h')) lists.h.sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
  for (const kind of touched) if (!store(kinds[kind].key, lists[kind])) throw Object.assign(new Error('Bộ nhớ đầy'), { code: 'local-full' });
  settingChanges.forEach(([path, value]) => setSetting(path, value));
  if (settingChanges.length) { syncSettings(); dictCache.clear(); renderVoiceNote(); }
  removed.forEach((id) => { audioDb.remove(id); if (S.id === id) S.deleted = true; });
  return { changed: touched.size > 0, removed };
}

/* Vẽ lại màn hình đang mở sau khi có dữ liệu mới, trừ khi đang gõ dở. */
function refreshAfterSync(before) {
  updateHistoryCount();
  updateWordCount();
  const h = S.saved && loadList(KEYS.history).find((x) => x.id === S.id);
  const typing = /^(?:TEXTAREA|INPUT|SELECT)$/.test((document.activeElement || {}).tagName || '') && !document.activeElement.closest('dialog');
  if (h && JSON.stringify(h) !== before) {
    const { blob, url, audioSafe, audioStored } = S;
    S = Object.assign(sessionFromRecord(h), { blob, url, audioSafe, audioStored });
    if (!$('practiceView').hidden) { go(step, false); return; }
  }
  const view = Object.keys(VIEWS).find((v) => !$(`${v}View`).hidden);
  if (typing) return;
  if (view === 'practice') { if (step === 1) renderPick(); } else if (view) VIEWS[view]();
}

function pendingPushes(state) {
  const local = localItems();
  const list = [];
  let tooBig = 0;
  for (const [key, v] of local) {
    if (printOf(key, v) === state.base[key]) continue;
    if (v.length > MAX_ITEM) tooBig++;
    else list.push({ key, v, d: false });
  }
  for (const key of Object.keys(state.base)) {
    if (local.has(key)) continue;
    // Từ và câu hỏi bị xóa trên máy này. Riêng bài luyện chỉ xóa khi người dùng tự bấm Xóa (danh sách gone).
    const kind = key.slice(0, 1);
    if ((kind === 'w' || kind === 'q') && localStorage.getItem(syncKinds()[kind].key) !== null) list.push({ key, v: '', d: true });
    else if (!state.gone.includes(key)) delete state.base[key];
  }
  state.gone.forEach((key) => { if (!local.has(key)) list.push({ key, v: '', d: true }); });
  return { list, tooBig };
}

async function runSync() {
  clearTimeout(cloud.timer);
  cloud.timer = 0;
  if (!cloud.user) return false;
  if (cloud.busy) { syncSoon(3000); return false; }
  if (isBusy() || mock.active) { syncSoon(15000); return false; } // không làm phiền lúc đang ghi âm
  const { uid } = cloud.user;
  const current = () => cloud.user && cloud.user.uid === uid;
  cloud.busy = true;
  setStatus('Đang đồng bộ…');
  try {
    const start = loadSync();
    const remote = await cloud.api.pull(uid, start.since);
    if (!current()) return false;
    if (isBusy() || mock.active) { setStatus('Sẽ đồng bộ sau khi ghi âm xong'); syncSoon(15000); return false; }

    flushPersist();
    const state = loadSync();
    if (remote.length) {
      const before = JSON.stringify(loadList(KEYS.history).find((x) => x.id === S.id));
      cloud.applying = true;
      let done;
      try { done = applyRemote(state, remote); } finally { cloud.applying = false; }
      state.since = remote[remote.length - 1].t;
      if (!store(SYNC_KEY, state)) throw Object.assign(new Error('Bộ nhớ đầy'), { code: 'local-full' });
      if (done.changed) refreshAfterSync(before);
    }

    const { list, tooBig } = pendingPushes(state);
    store(SYNC_KEY, state);
    for (let i = 0; i < list.length; i += 100) {
      const part = list.slice(i, i + 100);
      await cloud.api.push(uid, part);
      if (!current()) return false;
      const now = loadSync(); // có thể vừa có thêm mục bị xóa trong lúc chờ
      part.forEach((x) => {
        if (x.d) { delete now.base[x.key]; now.gone = now.gone.filter((k) => k !== x.key); } else now.base[x.key] = printOf(x.key, x.v);
      });
      store(SYNC_KEY, now);
    }
    setStatus(tooBig ? `Đã đồng bộ, trừ ${tooBig} bài quá dài` : `Đã đồng bộ lúc ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`);
    return true;
  } catch (err) {
    console.warn('Đồng bộ:', err);
    if (current()) { setStatus(syncError(err), true); syncSoon(60000); }
    return false;
  } finally {
    cloud.busy = false;
    renderAccount();
  }
}
function syncError(err) {
  const code = String((err && err.code) || '');
  if (code === 'local-full') return 'Bộ nhớ trình duyệt đã đầy, chưa tải hết dữ liệu về.';
  if (navigator.onLine === false) return 'Đang mất mạng. Dữ liệu vẫn lưu trên máy và sẽ đồng bộ khi có mạng.';
  if (code.includes('resource-exhausted')) return 'Dịch vụ đã hết lượt miễn phí hôm nay. Dữ liệu vẫn lưu trên máy.';
  if (code.includes('permission-denied')) return 'Máy chủ từ chối truy cập. Hãy đăng xuất rồi đăng nhập lại.';
  return 'Chưa đồng bộ được, sẽ tự thử lại. Dữ liệu vẫn lưu trên máy.';
}

/* --------------------------------------------------------------------------
   Đăng nhập, đăng xuất, xóa tài khoản
   -------------------------------------------------------------------------- */
function authError(err) {
  const code = String((err && err.code) || '');
  console.warn('Đăng nhập:', err);
  if (code.includes('cancelled-popup-request')) return ''; // vừa bấm lại nút, lượt mới đang chạy
  return `${authMessage(code)}${code ? ` (mã lỗi: ${code})` : ''}`;
}
function authMessage(code) {
  if (/popup-closed-by-user|user-cancelled/.test(code)) return 'Cửa sổ Google đã đóng trước khi đăng nhập xong. Hãy thử lại. Nếu vẫn vậy, hãy tắt tiện ích chặn quảng cáo hoặc thử trình duyệt khác.';
  if (code.includes('popup-blocked')) return 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại.';
  if (code.includes('unauthorized-domain')) return 'Tên miền này chưa được thêm vào Authorized domains trong Firebase.';
  if (/operation-not-allowed|configuration-not-found/.test(code)) return 'Chưa bật đăng nhập bằng Google trong Firebase.';
  if (code.includes('user-mismatch')) return 'Bạn vừa chọn một tài khoản Google khác.';
  if (code.includes('network')) return 'Không kết nối được. Hãy kiểm tra mạng rồi thử lại.';
  return 'Không đăng nhập được. Nếu đang mở trong Zalo hoặc Facebook, hãy mở trang bằng Chrome hoặc Safari.';
}

function onUser(user) {
  if (!user) {
    cloud.user = null;
    cloud.pending = null;
    clearTimeout(cloud.timer);
    renderAccount();
    return;
  }
  const state = loadSync();
  if ((!state || state.uid !== user.uid) && hasLocalData()) {
    // Hỏi ngay trong hộp Tài khoản. Không dùng confirm(): trình duyệt có thể chặn nó khi cửa sổ Google còn ở phía trước.
    cloud.pending = user;
    renderAccount();
    if (!isBusy() && !mock.active) openDialog($('accountDialog'));
    return;
  }
  startAccount(user);
}
function startAccount(user) {
  const state = loadSync();
  cloud.pending = null;
  store(SYNC_KEY, { ...(state && state.uid === user.uid ? state : { uid: user.uid, since: null, base: {}, gone: [] }), on: true });
  cloud.user = user;
  renderAccount();
  runSync();
}

async function signInNow() {
  $('accountError').textContent = '';
  $('signInBtn').disabled = true;
  $('signInBtn').textContent = 'Đang chờ cửa sổ Google…';
  try { await cloud.api.signIn(); } catch (err) { $('accountError').textContent = authError(err); }
  $('signInBtn').textContent = 'Đăng nhập bằng Google';
  $('signInBtn').disabled = false;
}

async function signOutNow() {
  if (blockedByRecording()) return;
  const wipe = $('wipeLocal').checked;
  flushPersist();
  for (let i = 0; cloud.busy && i < 50; i++) await new Promise((r) => setTimeout(r, 200)); // chờ lượt đồng bộ đang chạy
  const synced = await runSync();
  if (!synced && !confirm('Có thể còn thay đổi chưa đồng bộ. Vẫn đăng xuất?')) return;
  if (wipe && !confirm('Xóa lịch sử, sổ từ, câu hỏi và file ghi âm trên máy này? File ghi âm không có trong tài khoản nên sẽ mất hẳn.')) return;
  const state = loadSync();
  if (state) store(SYNC_KEY, { ...state, on: false });
  await cloud.api.signOut();
  $('wipeLocal').checked = false;
  if (wipe) wipeDevice();
  else toast('Đã đăng xuất. Dữ liệu trên máy này vẫn còn.');
}
function wipeDevice() {
  const ids = loadList(KEYS.history).map((h) => h.id);
  clearTimeout(persistTimer);
  persistTimer = 0;
  resetSession(null);
  [KEYS.history, KEYS.custom, KEYS.words, KEYS.exams, KEYS.draft, KEYS.mock, SYNC_KEY].forEach((k) => localStorage.removeItem(k));
  Promise.all(ids.map((id) => audioDb.remove(id))).catch(() => {}).then(() => location.reload());
}

async function deleteAccountNow() {
  const out = $('accountError');
  if (cloud.busy) { out.textContent = 'Đang đồng bộ, hãy thử lại sau vài giây.'; return; }
  out.textContent = '';
  $('deleteAccountBtn').disabled = true;
  cloud.busy = true;
  let wiped = false;
  try {
    const { uid } = cloud.user;
    await cloud.api.confirmUser();
    clearTimeout(cloud.timer);
    await cloud.api.wipe(uid);
    wiped = true;
    localStorage.removeItem(SYNC_KEY);
    await cloud.api.deleteUser();
    cloud.user = null;
    $('deleteAccount').open = false;
    toast('Đã xóa tài khoản và dữ liệu trên máy chủ. Dữ liệu trên máy này vẫn còn.', 7000);
  } catch (err) {
    const why = authError(err);
    out.textContent = wiped ? 'Đã xóa dữ liệu trên máy chủ nhưng chưa xóa được tài khoản. Hãy đăng nhập lại rồi thử lần nữa.' : why;
    if (wiped) await cloud.api.signOut().catch(() => {});
  } finally {
    cloud.busy = false;
    $('deleteAccountBtn').disabled = false;
    renderAccount();
  }
}

function renderAccount() {
  const { user, pending } = cloud;
  $('accountBtn').textContent = user ? 'Tài khoản' : 'Đăng nhập';
  $('accountBtn').classList.toggle('bad', Boolean(user && cloud.bad));
  $('accountOut').hidden = Boolean(user || pending);
  $('accountMerge').hidden = !pending;
  if (pending) {
    $('mergeWho').textContent = pending.email || pending.displayName || '';
    $('mergeText').textContent = loadSync()
      ? 'Dữ liệu trên máy này đã đồng bộ với một tài khoản khác. Bạn có muốn gộp vào tài khoản này không?'
      : `Máy này đang có ${loadList(KEYS.history).length} bài luyện và ${loadList(KEYS.words).length} từ trong sổ. Bạn có muốn đưa vào tài khoản này không?`;
  }
  $('accountIn').hidden = !user;
  if (!user) return;
  $('accountName').textContent = user.displayName || 'Đã đăng nhập';
  $('accountEmail').textContent = user.email || '';
  $('syncStatus').textContent = cloud.status;
  $('syncBtn').disabled = cloud.busy;
}

async function openAccount() {
  if (blockedByRecording()) return;
  $('accountError').textContent = '';
  renderAccount();
  openDialog($('accountDialog'));
  // Tải sẵn Firebase, để lúc bấm nút cửa sổ đăng nhập mở được ngay và không bị chặn.
  $('signInBtn').disabled = !cloud.api;
  try { await loadCloud(); $('signInBtn').disabled = false; } catch { $('accountError').textContent = 'Không tải được phần đăng nhập. Hãy kiểm tra mạng rồi mở lại.'; }
}

function bindSync() {
  if (!accountReady()) return;
  $('accountBtn').hidden = false;
  $('privacyAccount').hidden = false;
  $('accountBtn').addEventListener('click', openAccount);
  $('signInBtn').addEventListener('click', signInNow);
  $('mergeYes').addEventListener('click', () => { if (cloud.pending) startAccount(cloud.pending); });
  $('mergeNo').addEventListener('click', () => cloud.api.signOut());
  $('syncBtn').addEventListener('click', runSync);
  $('signOutBtn').addEventListener('click', signOutNow);
  $('deleteAccountBtn').addEventListener('click', deleteAccountNow);
  window.addEventListener('online', () => syncSoon(1000));
  let seen = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { seen = Date.now(); if (cloud.timer) syncSoon(0); } else if (Date.now() - seen > 60000) syncSoon(500);
  });
}
/* Gọi sau khi dữ liệu trên máy đã sẵn sàng. */
function resumeAccount() {
  const s = accountReady() && loadSync();
  if (s && s.on) loadCloud().catch(() => {});
}
