/* 저사양 호러 2 — 화이트 백룸 오프라인 캐시 서비스 워커 (ALPHA v1.0.0) */
const CACHE = 'lsh2-v1.0.0';
const CORE = [
  './',
  './index.html',
  './css/style.css?v=1',
  './js/audio.js?v=1',
  './js/game.js?v=1',
  './assets/monster_jumpscare.mp3',
  './assets/monster_grab_roar.mp3',
  './manifest.webmanifest',
  './icon-192.png?v=1',
  './icon-512.png?v=1'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // 페이지 이동은 네트워크 우선(업데이트 반영), 실패 시 캐시
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }
  // 정적 자산은 캐시 우선 + 백그라운드 갱신 (Three.js CDN 포함)
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
