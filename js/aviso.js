// Marea · aviso breve en la parte baja de la pantalla («Registro deshecho.»). Es una región con role="status": los lectores de pantalla lo leen.
// Puede llevar un botón de acción (por ejemplo «Deshacer»). Entonces dura más y no se va mientras el foco o el puntero estén sobre él.
import { el } from './dom.js';

let temporizador = null;
const CON_ACCION_MS = 6000;
const TRAS_SOLTAR_MS = 3000;
// Qué hacer cuando el foco o el puntero entran en el aviso y cuando salen. Solo los hay mientras el aviso lleva botón.
let alEntrar = null;
let alSalir = null;
let enlazada = null;

// «focusin» y «focusout» no existen como propiedades «onfocusin» y «onfocusout» en los navegadores: hay que escucharlos.
// Se hace una sola vez por elemento; lo que hacen lo decide cada aviso con alEntrar y alSalir.
function enlazar(caja) {
  if (enlazada === caja) return;
  enlazada = caja;
  for (const evento of ['focusin', 'pointerenter']) caja.addEventListener(evento, () => alEntrar && alEntrar());
  for (const evento of ['focusout', 'pointerleave']) caja.addEventListener(evento, () => alSalir && alSalir());
}

// accion: { texto, alPulsar } (opcional). Al pulsarla, el aviso se va y se llama a alPulsar.
export function avisar(texto, milisegundos = 3400, accion = null) {
  const caja = document.getElementById('aviso');
  if (!caja) return;
  clearTimeout(temporizador);
  enlazar(caja);
  // Quitar un botón que tiene el foco dispara «focusout»: antes de borrar nada, que lo del aviso anterior ya no haga nada.
  alEntrar = alSalir = null;
  caja.textContent = '';
  caja.hidden = false;
  caja.classList.toggle('con-accion', !!accion);
  const ocultar = () => {
    clearTimeout(temporizador);
    alEntrar = alSalir = null;
    caja.hidden = true;
    caja.textContent = '';
    caja.classList.remove('con-accion');
  };
  const programar = (ms) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(ocultar, ms);
  };
  // Con acción, el aviso espera mientras el foco o el puntero estén encima, para que se pueda llegar al botón con calma.
  if (accion) {
    alEntrar = () => clearTimeout(temporizador);
    alSalir = () => programar(TRAS_SOLTAR_MS);
  }
  // El texto entra un instante después para que los lectores de pantalla lo anuncien como cambio.
  requestAnimationFrame(() => {
    if (!accion) {
      caja.textContent = texto;
      return;
    }
    const boton = el(
      'button',
      {
        type: 'button',
        class: 'aviso-accion',
        onclick: () => {
          ocultar();
          accion.alPulsar();
        },
      },
      accion.texto
    );
    caja.replaceChildren(el('span', {}, texto), boton);
  });
  programar(accion ? Math.max(milisegundos, CON_ACCION_MS) : milisegundos);
}
