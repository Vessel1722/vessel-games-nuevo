/* Vessel Games — service worker del shell (PWA).
   SOLO cachea estáticos del propio origen. Nunca intercepta
   Supabase, APIs externas ni las rutas /api/ o /supa/: esas
   peticiones ni se tocan, así el login, el panel y los datos
   en vivo siempre van directo a la red. */
const VERSION = 'vg-shell-v1';
const SHELL = [
 '/', '/index.html', '/manifest.webmanifest',
 '/favicon.png', '/apple-touch-icon.png',
 '/icon-192.png', '/icon-512.png',
 '/logo-vessel.webp', '/vesselito.webp'
];
self.addEventListener('install', e => {
 e.waitUntil(
  caches.open(VERSION)
   .then(c => c.addAll(SHELL))
   .then(() => self.skipWaiting())
   .catch(() => self.skipWaiting())
 );
});
self.addEventListener('activate', e => {
 e.waitUntil(
  caches.keys()
   .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
   .then(() => self.clients.claim())
 );
});
self.addEventListener('fetch', e => {
 const req = e.request;
 if (req.method !== 'GET') return;
 let url;
 try { url = new URL(req.url); } catch { return; }
 if (url.origin !== self.location.origin) return; /* Supabase/APIs externas: fuera */
 if (url.pathname.startsWith('/api') || url.pathname.startsWith('/supa')) return;
 if (req.mode === 'navigate') {
  /* HTML: network-first; si no hay red, el shell cacheado */
  e.respondWith(
   fetch(req)
    .then(r => {
     const copy = r.clone();
     caches.open(VERSION).then(c => c.put('/index.html', copy)).catch(() => {});
     return r;
    })
    .catch(() => caches.match('/index.html'))
  );
  return;
 }
 const isStatic = url.pathname.startsWith('/assets/') ||
  /\.(?:png|jpe?g|webp|gif|svg|ico|css|js|woff2?|ttf|webmanifest)$/.test(url.pathname);
 if (!isStatic) return;
 /* Estáticos: cache-first con refresco en segundo plano */
 e.respondWith(
  caches.match(req).then(hit => {
   const net = fetch(req)
    .then(r => {
     if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); }
     return r;
    })
    .catch(() => hit);
   return hit || net;
  })
 );
});
