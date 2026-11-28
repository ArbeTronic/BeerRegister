// Marea · esqueleto: estructura y navegación. Sin datos, sin red y sin leer las claves de «Registro».
import { VERSION } from './version.js';

const PESTANAS = [
  { id: 'hoy', nombre: 'Hoy' },
  { id: 'espejo', nombre: 'Espejo' },
  { id: 'rumbo', nombre: 'Rumbo' },
  { id: 'apoyo', nombre: 'Apoyo' },
  { id: 'yo', nombre: 'Yo' },
];

const pantalla = document.getElementById('pantalla');
const barra = document.getElementById('pestanas');
const estado = document.getElementById('estado');

function mostrar(id) {
  const pestana = PESTANAS.find((p) => p.id === id) || PESTANAS[0];
  const titulo = document.createElement('h1');
  titulo.textContent = pestana.nombre;
  const aviso = document.createElement('p');
  aviso.textContent = 'Esta pantalla está pendiente de construir.';
  pantalla.replaceChildren(titulo, aviso);
  for (const boton of barra.children) {
    boton.setAttribute('aria-current', boton.dataset.id === pestana.id ? 'page' : 'false');
  }
  if (location.hash !== '#' + pestana.id) history.replaceState(null, '', '#' + pestana.id);
}

for (const p of PESTANAS) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.dataset.id = p.id;
  boton.textContent = p.nombre;
  boton.addEventListener('click', () => mostrar(p.id));
  barra.append(boton);
}
mostrar(location.hash.slice(1));

// Línea de estado, solo para comprobar actualizaciones durante el porte. Se quita antes de publicar la versión final.
async function pintarEstado() {
  let sw = 'sin service worker';
  if ('serviceWorker' in navigator) {
    sw = navigator.serviceWorker.controller ? 'service worker con control' : 'service worker sin control todavía';
  }
  let cache = '';
  try {
    cache = (await caches.keys()).join(', ');
  } catch {
    cache = '';
  }
  estado.textContent = `Marea ${VERSION} · ${sw} · caché: ${cache || 'ninguna'}`;
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', pintarEstado);
  navigator.serviceWorker.ready.then(pintarEstado);
}
pintarEstado();
