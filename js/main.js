// Marea · armazón: pestañas y arranque. Sin red (solo los archivos de su propio origen) y sin leer las claves de «Registro».
import { VERSION } from './version.js';
import { el } from './dom.js';
import { iconoPestana } from './iconos.js';
import { montarHoy } from './hoy.js';

const PESTANAS = [
  { id: 'hoy', nombre: 'Hoy' },
  { id: 'espejo', nombre: 'Espejo' },
  { id: 'rumbo', nombre: 'Rumbo' },
  { id: 'apoyo', nombre: 'Apoyo' },
  { id: 'yo', nombre: 'Yo' },
];

const pantalla = document.getElementById('pantalla');
const barra = document.getElementById('pestanas');

function pendiente(nombre, ...extra) {
  return el('div', { class: 'pendiente' }, el('h1', {}, nombre), el('p', {}, 'Esta pantalla está pendiente de construir.'), ...extra);
}

// Pantallas ya construidas: cada una rellena el contenedor y puede devolver una función que limpia lo suyo al salir.
// Las que no están aquí enseñan «pendiente de construir».
const PANTALLAS = {
  hoy: montarHoy,
  yo(contenedor) {
    contenedor.replaceChildren(pendiente('Yo', el('p', { id: 'estado', class: 'estado' })));
    pintarEstado();
  },
};

let desmontar = null;

function mostrar(id, { enfocar = false } = {}) {
  const pestana = PESTANAS.find((p) => p.id === id) || PESTANAS[0];
  if (desmontar) desmontar();
  desmontar = null;
  const montar = PANTALLAS[pestana.id];
  if (montar) desmontar = montar(pantalla) || null;
  else pantalla.replaceChildren(pendiente(pestana.nombre));
  pantalla.scrollTop = 0;
  if (enfocar) pantalla.focus({ preventScroll: true });
  for (const boton of barra.children) {
    boton.setAttribute('aria-current', boton.dataset.id === pestana.id ? 'page' : 'false');
  }
  if (location.hash !== '#' + pestana.id) history.replaceState(null, '', '#' + pestana.id);
}

for (const p of PESTANAS) {
  barra.append(
    el('button', { type: 'button', 'data-id': p.id, onclick: () => mostrar(p.id, { enfocar: true }) }, iconoPestana(p.id), el('span', {}, p.nombre))
  );
}
mostrar(location.hash.slice(1));

// Línea de estado (de momento en Yo) para comprobar versión y caché durante el porte. Se quita o pasa a «Acerca de» antes de publicar la versión final.
async function pintarEstado() {
  const estado = document.getElementById('estado');
  if (!estado) return;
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
