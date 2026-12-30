/* Mở được ứng dụng khi mất mạng: ưu tiên bản mới trên mạng, mạng lỗi hoặc quá 5 giây thì dùng bản đã lưu.
 * Chỉ xử lý tệp giao diện của chính trang này — không lưu dữ liệu từ máy chủ Supabase. */
const CACHE = 'tmg-app-v2';
const FILES = ['./', 'index.html', 'driver.html', 'css/app.css', 'css/driver.css', 'js/vendor/supabase-2.121.0.js', 'js/config.js', 'js/store.js', 'js/schema.js',
  'js/import.js', 'js/xlsx.js', 'js/bangke.js', 'js/admin.js', 'js/ocr.js', 'js/driver.js', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tmg-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const net = fetch(e.request).then(async r => { if (r.ok) { const c = await caches.open(CACHE); await c.put(url.origin + url.pathname, r.clone()); } return r; });
  e.waitUntil(net.catch(() => { }));
  e.respondWith((async () => {
    const slow = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 5000));
    try { return await Promise.race([net, slow]); }
    catch (err) { return (await caches.match(url.origin + url.pathname)) || net; }
  })());
});
