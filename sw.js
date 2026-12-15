/* Service worker: makes the student app work offline. Bump VERSION when you update any file. */
const VERSION = 'ncm103-v2';
const CORE = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'assets/app.css', 'assets/content.js', 'assets/common.js', 'assets/student.js',
  'assets/logo-tsu.png', 'fonts/display.woff2', 'fonts/body.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k.startsWith('ncm103-')).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // API calls go straight to the network
  const isNav = req.mode === 'navigate';
  const isCI = isNav && /\/ci\.html$/.test(url.pathname);
  const key = isNav ? new Request(isCI ? 'ci.html' : 'index.html') : req;
  e.respondWith(caches.open(VERSION).then((cache) => cache.match(key, { ignoreSearch: true }).then((hit) => {
    const net = fetch(req).then((res) => { if (res && res.ok) cache.put(isNav ? key : req, res.clone()); return res; }).catch(() => null);
    return hit || net.then((r) => r || (isNav ? cache.match(isCI ? 'ci.html' : 'index.html') : new Response('', { status: 504 })));
  })));
});
