// Marea · armazón: pestañas y arranque. Sin red (solo los archivos de su propio origen) y sin leer las claves de «Registro».
import { VERSION } from './version.js';
import { el } from './dom.js';
import { iconoPestana } from './iconos.js';
import { montarHoy } from './hoy.js';
import { montarEspejo } from './espejo-pantalla.js';
import { montarRumbo } from './rumbo-pantalla.js';
import { montarApoyo } from './apoyo-pantalla.js';
import { montarYo } from './yo-pantalla.js';
import { esLaPrimeraVez, leerAjustes } from './datos.js';
import { montarPrimeraVez } from './primera-vez.js';
import { aplicarEscala } from './escala.js';
import { aplicarDiscreto, iniciarDiscreto } from './discreto.js';
import { hayPin } from './pin.js';
import { bloquear, vigilarSegundoPlano } from './bloqueo.js';
import { MENSAJE_NO_GUARDADO, guardar } from './registro.js';

const PESTANAS = [
  { id: 'hoy', nombre: 'Hoy' },
  { id: 'espejo', nombre: 'Espejo' },
  { id: 'rumbo', nombre: 'Rumbo' },
  { id: 'apoyo', nombre: 'Apoyo' },
  { id: 'yo', nombre: 'Yo' },
];

const pantalla = document.getElementById('pantalla');
const barra = document.getElementById('pestanas');

// El tamaño del texto que eligió el usuario (Yo → Mi pantalla), antes de pintar nada.
aplicarEscala(leerAjustes().escala);
aplicarDiscreto(leerAjustes().discreto);
iniciarDiscreto();

// Atajo del icono («Registrar ahora»): el manifiesto abre index.html?log=1 y Hoy registra al abrir.
// La dirección se limpia antes de nada, para que recargar la página no registre otra vez.
let registrarAlAbrir = new URLSearchParams(location.search).get('log') === '1';
if (registrarAlAbrir) history.replaceState(null, '', location.pathname);

function pendiente(nombre, ...extra) {
  return el('div', { class: 'pendiente' }, el('h1', {}, nombre), el('p', {}, 'Esta pantalla está pendiente de construir.'), ...extra);
}

// Pantallas ya construidas: cada una rellena el contenedor y puede devolver una función que limpia lo suyo al salir.
// Las que no están aquí enseñan «pendiente de construir».
const PANTALLAS = {
  hoy(contenedor) {
    const registrar = registrarAlAbrir;
    registrarAlAbrir = false; // solo la primera vez que se monta Hoy
    return montarHoy(contenedor, { registrarAlAbrir: registrar, irA: (id) => mostrar(id, { enfocar: true }) });
  },
  espejo(contenedor) {
    return montarEspejo(contenedor);
  },
  rumbo(contenedor) {
    return montarRumbo(contenedor, { irA: (id) => mostrar(id, { enfocar: true }) });
  },
  apoyo(contenedor) {
    return montarApoyo(contenedor, { irA: (id) => mostrar(id, { enfocar: true }) });
  },
  yo(contenedor) {
    const desmontar = montarYo(contenedor, { irA: (id) => mostrar(id, { enfocar: true }) });
    pintarEstado(); // la línea de estado vive en «Acerca de»
    return desmontar;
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

// Con PIN, no se monta ninguna pantalla hasta acertarlo: detrás de la pantalla de bloqueo no hay datos del usuario en el documento.
// El atajo del icono con PIN registra igualmente (un toque registra) y en silencio: solo dice «Registrado ✓». Sin la hoja de ánimo, que enseñaría la hora y pediría un dato sin PIN.
const abrirApp = () => mostrar(registrarAlAbrir ? 'hoy' : location.hash.slice(1));
// La primera vez (js/primera-vez.js): solo si no hay nada guardado. Con el atajo del icono («Registrar ahora») no se pregunta nada: un toque registra.
if (!registrarAlAbrir && !hayPin() && esLaPrimeraVez()) {
  barra.hidden = true;
  montarPrimeraVez(pantalla, {
    alTerminar: () => {
      barra.hidden = false;
      aplicarEscala(leerAjustes().escala);
      abrirApp();
      pantalla.focus({ preventScroll: true });
    },
  });
} else if (hayPin()) {
  let aviso = null;
  if (registrarAlAbrir) {
    registrarAlAbrir = false;
    aviso = guardar(0) ? { texto: 'Registrado ✓' } : { texto: MENSAJE_NO_GUARDADO, error: true };
  }
  bloquear({ aviso, alDesbloquear: abrirApp });
} else {
  abrirApp();
}
vigilarSegundoPlano();

// Línea de estado de «Acerca de» (Yo): versión, service worker y caché. Sirve para comprobar de un vistazo si la app se ha actualizado.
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
