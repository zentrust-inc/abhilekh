// R3.1 (18 Dec 2026): makes Abhilekh open with no signal, once it has been opened once. It keeps only the app itself
// (the page, its scripts, its style and its icon). It never keeps a paper, a photo, a share or anything from /api/:
// those always come from the server, and a doctor's share page (/s/...) is never kept.
// Photos taken with no signal wait in the phone's own storage (r3.js), not here, and are sent when there is signal.
const SHELL = 'abhilekh-shell-r5-3';
const FILES = ['/', '/style.css', '/i18n.js', '/help.js', '/qrcode.js', '/medline.js', '/find.js', '/ask.js', '/speak.js', '/zip.js', '/patient.js', '/r2.js', '/r3.js', '/r4.js', '/r5.js', '/bs-months.json', '/icon.png', '/manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/s/')) return; // never kept: always from the server
  const key = u.pathname === '/' || u.pathname === '/index.html' ? '/' : u.pathname;
  if (!FILES.includes(key)) return;
  // The newest app when there is signal; the kept copy when there is none.
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(SHELL).then(x => x.put(key, c)); } return r; }).catch(() => caches.match(key)));
});
