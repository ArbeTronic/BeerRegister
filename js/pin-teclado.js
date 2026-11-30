// Marea · el teclado del PIN: cuatro puntos, una línea de mensaje y las diez cifras con «Borrar la última cifra».
// Lo usan la pantalla de bloqueo y las hojas de crear y quitar el PIN. No guarda nada: llama a alCompletar(pin) al llegar a 4 cifras y quien lo usa
// decide qué pasa (abrir, pasar al segundo paso, decir que no coincide…). Si alCompletar tarda (la huella se calcula), no admite más cifras hasta que acabe.
import { el, svg } from './dom.js';
import { CIFRAS } from './pin.js';

export const ETIQUETA_BORRAR = 'Borrar la última cifra';
export const MENSAJE_FALLO = 'No se ha podido comprobar el PIN. Prueba otra vez.';

const iconoBorrar = () =>
  svg(
    'svg',
    { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: 'M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z' }),
    svg('path', { d: 'M16 9.5l-5 5' }),
    svg('path', { d: 'M11 9.5l5 5' })
  );

export function crearTeclado({ alCompletar }) {
  let escritas = '';
  let comprobando = false;
  const puntos = Array.from({ length: CIFRAS }, () => el('span', { class: 'pin-punto' }));
  const marcador = el('div', { class: 'pin-puntos', role: 'img' }, puntos);
  const mensaje = el('div', { class: 'pin-mensaje', 'aria-live': 'polite' });

  function pintar() {
    puntos.forEach((punto, i) => punto.classList.toggle('lleno', i < escritas.length));
    marcador.setAttribute('aria-label', `${escritas.length} de ${CIFRAS} cifras escritas`);
  }

  // Vacía lo escrito y, si se da, dice por qué (por ejemplo «PIN incorrecto. Prueba otra vez.»).
  function reiniciar(texto = '') {
    escritas = '';
    mensaje.textContent = texto;
    pintar();
  }

  async function pulsar(cifra) {
    if (comprobando || escritas.length >= CIFRAS) return;
    escritas += cifra;
    mensaje.textContent = '';
    pintar();
    if (escritas.length < CIFRAS) return;
    comprobando = true;
    try {
      await alCompletar(escritas);
    } catch {
      reiniciar(MENSAJE_FALLO);
    } finally {
      comprobando = false;
    }
  }

  function borrar() {
    if (comprobando || escritas === '') return;
    escritas = escritas.slice(0, -1);
    mensaje.textContent = '';
    pintar();
  }

  const tecla = (cifra) => el('button', { type: 'button', class: 'pin-tecla', onclick: () => pulsar(cifra) }, cifra);
  const teclas = el(
    'div',
    { class: 'pin-teclas' },
    ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(tecla),
    el('span', { 'aria-hidden': 'true' }),
    tecla('0'),
    el('button', { type: 'button', class: 'pin-tecla', 'aria-label': ETIQUETA_BORRAR, onclick: borrar }, iconoBorrar())
  );

  pintar();
  return {
    nodo: el('div', { class: 'pin-teclado' }, marcador, mensaje, teclas),
    reiniciar,
    pulsar,
    borrar,
    // Para quien tiene teclado: las cifras y la tecla de borrar también valen (se engancha al <dialog> que lo contiene).
    alTeclear(evento) {
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
      if (/^[0-9]$/.test(evento.key)) {
        evento.preventDefault();
        pulsar(evento.key);
      } else if (evento.key === 'Backspace') {
        evento.preventDefault();
        borrar();
      }
    },
  };
}
