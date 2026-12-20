/* Vessel Games — service worker del shell (PWA).
   SOLO cachea estáticos del propio origen. Nunca intercepta
   Supabase, APIs externas ni las rutas /api/ o /supa/: esas
   peticiones ni se tocan, así el login, el panel y los datos
   en vivo siempre van directo a la red.
   v2 (auditoría v8): el JS/CSS de /assets va NETWORK-FIRST. Con
   cache-first, tras un despliegue el shell cacheado seguía pidiendo
   chunks con el hash anterior, Vercel ya los había borrado y entrar
   a la cuenta tronaba con «Failed to fetch dynamically imported
   module». Las imágenes/fuentes sí quedan cache-first (no cambian
   de nombre ni rompen navegación). Al activar, se borran TODAS las
   cachés de versiones anteriores. */
const VERSION = 'vg-shell-v3';
const SHELL = [
 '/', '/index.html', '/offline.html', '/manifest.webmanifest',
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
  /* HTML: network-first; si no hay red, el shell cacheado y, en el
     peor caso, la página offline simple (v10). */
  e.respondWith(
   fetch(req)
    .then(r => {
     const copy = r.clone();
     caches.open(VERSION).then(c => c.put('/index.html', copy)).catch(() => {});
     return r;
    })
    .catch(async () => (await caches.match('/index.html')) || caches.match('/offline.html'))
  );
  return;
 }
 const isCode = url.pathname.startsWith('/assets/') && /\.(?:js|css)$/.test(url.pathname);
 if (isCode) {
  /* Código: network-first SIEMPRE (la última versión manda); la
     caché solo es respaldo si no hay red. */
  e.respondWith(
   fetch(req)
    .then(r => {
     if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); }
     return r;
    })
    .catch(() => caches.match(req))
  );
  return;
 }
 const isStatic = url.pathname.startsWith('/assets/') ||
  /\.(?:png|jpe?g|webp|gif|svg|ico|css|js|woff2?|ttf|webmanifest)$/.test(url.pathname);
 if (!isStatic) return;
 /* Imágenes/fuentes: cache-first con refresco en segundo plano */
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
