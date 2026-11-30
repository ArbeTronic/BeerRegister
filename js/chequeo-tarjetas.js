// Marea · las dos tarjetas del chequeo de la mañana: la de Hoy (invita a hacerlo, solo por la mañana) y la de Espejo (por ahora, solo cuenta).
// Las dos salen solo con el chequeo encendido en Yo. Sin avisos ni notificaciones: la tarjeta de Hoy se ve cuando se abre la app.
import { el } from './dom.js';

export const ETIQUETA = 'Chequeo de la mañana';
export const TEXTO_HOY = 'Dos preguntas rápidas: cómo has dormido y cómo te levantas.';
export const AVISO_AHORA_NO = 'Vale. Hoy no vuelve a aparecer.';
export const NO_SE_PUDO_GUARDAR = 'No se ha podido guardar el cambio. Revisa que el navegador deje a la app guardar datos.';
export const TEXTO_ESPEJO = 'Con unas semanas de chequeos, Espejo podrá ponerlos junto a tus horas y tus días. Hasta entonces, solo se guardan.';

// El título de la tarjeta de Espejo según cuántos chequeos hay guardados (de cualquier día). Un valor que no es un número de verdad cuenta como cero.
export function tituloDeEspejo(cuantos) {
  const n = Number.isInteger(cuantos) && cuantos > 0 ? cuantos : 0;
  if (n === 0) return 'Todavía sin chequeos. Reuniendo datos.';
  return n === 1 ? '1 chequeo guardado. Reuniendo datos.' : `${n} chequeos guardados. Reuniendo datos.`;
}

// La tarjeta de Hoy, arriba del todo. Nace oculta: quien la monta decide cuándo toca (js/chequeos-datos.js, tocaElChequeo).
export function crearTarjetaDeHoy({ alHacerlo, alAhoraNo }) {
  const nodo = el(
    'section',
    { class: 'chequeo-tarjeta', 'aria-labelledby': 'chequeo-tarjeta-etiqueta' },
    el('div', { class: 'mini-etiqueta', id: 'chequeo-tarjeta-etiqueta' }, ETIQUETA),
    el('p', { class: 'chequeo-texto' }, TEXTO_HOY),
    el(
      'div',
      { class: 'chequeo-botones' },
      el('button', { type: 'button', class: 'pildora marino', onclick: alHacerlo }, 'Hacerlo ahora'),
      el('button', { type: 'button', class: 'pildora', onclick: alAhoraNo }, 'Ahora no')
    )
  );
  nodo.hidden = true;
  return nodo;
}

// La tarjeta de Espejo: punteada, porque todavía no hay nada que mirar. Nace oculta; poner({activo, cuantos}) la enseña o la esconde.
export function crearTarjetaDeEspejo() {
  const titulo = el('p', { class: 'chequeo-espejo-titulo' });
  const nodo = el(
    'section',
    { class: 'chequeo-espejo', 'aria-labelledby': 'chequeo-espejo-etiqueta' },
    el('div', { class: 'mini-etiqueta', id: 'chequeo-espejo-etiqueta' }, ETIQUETA),
    titulo,
    el('p', {}, TEXTO_ESPEJO)
  );
  nodo.hidden = true;
  return {
    nodo,
    poner({ activo, cuantos }) {
      nodo.hidden = activo !== true;
      const texto = tituloDeEspejo(cuantos);
      if (titulo.textContent !== texto) titulo.textContent = texto;
    },
  };
}
