const CACHE = 'marea-v8';
const FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './icon-180.png',
  './css/app.css',
  './css/hoy.css',
  './css/periodo.css',
  './css/espejo.css',
  './css/pantallas.css',
  './css/apoyo.css',
  './css/dibujos.css',
  './css/yo.css',
  './css/chequeo.css',
  './css/bloqueo.css',
  './css/franja.css',
  './css/hoy-antojo.css',
  './css/hoy-aviso.css',
  './css/hoy-rutina.css',
  './css/primera-vez.css',
  './css/hoy-ciencia.css',
  './css/discreto.css',
  './js/main.js',
  './js/version.js',
  './js/dom.js',
  './js/iconos.js',
  './js/metodos.js',
  './js/dibujos-ciencia.js',
  './js/datos.js',
  './js/tiempo.js',
  './js/catalogo.js',
  './js/aviso.js',
  './js/hojas.js',
  './js/indicador.js',
  './js/ritmo.js',
  './js/tendencias.js',
  './js/periodos.js',
  './js/hoja-periodo.js',
  './js/registro.js',
  './js/hoy.js',
  './js/hoy-antojo.js',
  './js/hoy-aviso.js',
  './js/hoy-rutina.js',
  './js/rutinas-datos.js',
  './js/primera-vez.js',
  './js/rutinas-hoja.js',
  './js/hoy-ciencia.js',
  './js/espejo.js',
  './js/grafica.js',
  './js/espejo-senales.js',
  './js/espejo-tarjetas.js',
  './js/espejo-pantalla.js',
  './js/componentes.js',
  './js/dias.js',
  './js/rumbo.js',
  './js/rumbo-datos.js',
  './js/ciencia-datos.js',
  './js/referencias-datos.js',
  './js/ciencia-hojas.js',
  './js/ciencia-lista.js',
  './js/hojas-ajustes.js',
  './js/rumbo-hojas.js',
  './js/rumbo-pantalla.js',
  './js/apoyo-datos.js',
  './js/ayuda-datos.js',
  './js/guia-datos.js',
  './js/enlaces.js',
  './js/resumen.js',
  './js/personas.js',
  './js/ayuda-hoja.js',
  './js/apoyo-hojas.js',
  './js/antojo-hoja.js',
  './js/apoyo-pantalla.js',
  './js/escala.js',
  './js/ambiente.js',
  './js/discreto.js',
  './js/yo-privacidad.js',
  './js/copia.js',
  './js/archivo.js',
  './js/confirmar.js',
  './js/yo-datos.js',
  './js/registros-datos.js',
  './js/registros-hoja.js',
  './js/chequeos-datos.js',
  './js/chequeo-hoja.js',
  './js/chequeo-tarjetas.js',
  './js/pin.js',
  './js/pin-teclado.js',
  './js/pin-hojas.js',
  './js/bloqueo.js',
  './js/contexto.js',
  './js/franja.js',
  './js/yo-acerca.js',
  './js/yo-pantalla.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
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

// Las copias se guardan y se buscan por su dirección «limpia», sin «?…» ni «#…»: el atajo del
// icono abre index.html?log=1 y tiene que usar (y poner al día) la misma copia que index.html,
// también sin conexión.
const clave = (peticion) => {
  const url = new URL(peticion.url);
  url.search = '';
  url.hash = '';
  return url.href;
};

// Network-first, pero solo se fía de una respuesta de red REALMENTE buena
// (status 2xx). Un 404/500 (p.ej. porque el sitio cambió de dirección) no
// cuenta como "versión nueva": se ignora y se mantiene la última copia
// buena guardada, en vez de sobrescribirla con una página de error.
// Además se pide siempre al servidor que confirme que su copia sigue vigente
// (cache: 'no-cache'), para que la caché HTTP de GitHub Pages (unos 10 minutos)
// no mezcle archivos de dos versiones ni retrase una actualización.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(clave(e.request), copy));
          return res;
        }
        return caches.match(clave(e.request)).then((cached) => cached || res);
      })
      .catch(() => caches.match(clave(e.request)))
  );
});
