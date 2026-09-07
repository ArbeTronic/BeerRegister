const CACHE = 'registro-v5';
const FILES = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first, pero solo se fía de una respuesta de red REALMENTE buena
// (status 2xx). Un 404/500 (p.ej. porque el sitio cambió de dirección) no
// cuenta como "versión nueva": se ignora y se mantiene la última copia
// buena guardada, en vez de sobrescribirla con una página de error.
self.addEventListener('fetch', (e) => {
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
          return res;
        }
        return caches.match(e.request).then((cached) => cached || res);
      })
      .catch(() => caches.match(e.request))
  );
});
