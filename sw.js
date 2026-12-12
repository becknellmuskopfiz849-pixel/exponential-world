// 指数世界 · 离线缓存
// 要点：install 阶段绝不预缓存 30MB 的游戏本体。
// GitHub Pages 上 30MB 下载慢，addAll 会超时导致 SW 永远卡在 installing。
// 改为「用得到就缓存」（运行时缓存），首次访问成功后自然写入。
const CACHE = 'exp-world-v3';
const SMALL = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SMALL).catch(() => {}))   // 小文件失败也不阻塞
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const isDoc = req.mode === 'navigate' ||
                (req.headers.get('accept') || '').includes('text/html');

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;

      return fetch(req).then(res => {
        // 只有成功、且是同源的完整响应才缓存
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          // 大文件（约 30MB）先占位再写入，避免影响当前导航
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => {
        if (isDoc) return caches.match(req, { ignoreSearch: true })
          .then(h => h || caches.match('./index.html'));
      });
    })
  );
});
