// Marea · hojas que suben desde abajo (hoja de ánimo, «Más…», etc.). Usan <dialog>: el navegador se encarga de
// bloquear lo de detrás, de cerrar con Escape y de devolver el foco a donde estaba.
import { el } from './dom.js';

// etiqueta: nombre de la hoja para lectores de pantalla. contenido: nodo o lista de nodos. alCerrar: se llama al cerrarse, de cualquier modo.
export function abrirHoja({ etiqueta, contenido, alCerrar }) {
  const cuerpo = el('div', { class: 'hoja-cuerpo' }, el('div', { class: 'hoja-asa', 'aria-hidden': 'true' }), contenido);
  const dialogo = el('dialog', { class: 'hoja', 'aria-label': etiqueta, tabindex: '-1' }, cuerpo);
  const cerrar = () => {
    if (dialogo.open) dialogo.close();
  };
  // Un toque en el fondo oscuro cierra la hoja (el fondo cuenta como parte del <dialog>; el cuerpo, no).
  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo) cerrar();
  });
  dialogo.addEventListener('close', () => {
    dialogo.remove();
    if (alCerrar) alCerrar();
  });
  document.body.append(dialogo);
  dialogo.showModal();
  // El foco empieza en la hoja, no en su primer botón: con un aro sobre «Bien», ese ánimo parecería elegido de antemano.
  // Los lectores de pantalla leen el nombre de la hoja y el Tabulador va al primer botón.
  dialogo.focus({ preventScroll: true });
  // Al abrirse, el navegador acerca a la vista el primer control de la hoja; en las largas (la guía) eso la deja abierta por el final.
  dialogo.scrollTop = 0;
  return { cerrar, dialogo };
}
