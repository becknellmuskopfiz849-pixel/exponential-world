// 指数世界 · 离线缓存（v4：按需缓存 js/css/wasm/audio）
const CACHE = 'exp-world-v5';
const SMALL = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SMALL).catch(()=>{})).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 允许缓存 jsDelivr 上的资源（跨域但带 CORS），否则二次打开仍要重下
  const isCDN = /(^|\.)jsdelivr\.net$/.test(url.hostname);
  if (url.origin !== location.origin && !isCDN) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
          const cp = res.clone();
          caches.open(CACHE).then(c => c.put(req, cp)).catch(()=>{});
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
