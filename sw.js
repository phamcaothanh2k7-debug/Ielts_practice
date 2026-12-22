'use strict';

/* Cho phép mở ứng dụng khi mất mạng.
   Luôn ưu tiên bản mới trên mạng, nên sửa file trong data/ vẫn có hiệu lực ngay. */
const CACHE = 'ielts-speaking-v1';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'features.js', 'sync.js', 'firebase-config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'data/questions.json', 'data/pronunciation_tips.json', 'data/rubric.md'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ielts-speaking-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  const dictionary = url.hostname === 'api.dictionaryapi.dev' && url.pathname.startsWith('/api/');
  if (req.method !== 'GET' || !(own || dictionary || FONT_HOSTS.includes(url.hostname))) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (FONT_HOSTS.includes(url.hostname)) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    try {
      // Hỏi lại máy chủ cho file của mình, để HTML mới không đi cùng JS cũ trong bộ nhớ đệm.
      const res = await (own ? fetch(req.url, { cache: 'no-cache' }) : fetch(req));
      if (res.ok || res.type === 'opaque') e.waitUntil(cache.put(req, res.clone()).catch(() => {}));
      return res;
    } catch (err) {
      const hit = await cache.match(req) || await cache.match(req, { ignoreSearch: own }) || (req.mode === 'navigate' && await cache.match('index.html'));
      if (hit) return hit;
      throw err;
    }
  })());
});
