// Marea · lo del antojo en Hoy (bloque 1 de la maqueta): el botón «Tengo un antojo ahora», la etiqueta de una espera en curso o terminada
// (la misma de Apoyo) y la tarjeta «Tu plan» con el primer plan que el usuario escribió en Rumbo.
// crearAntojoDeHoy devuelve los tres nodos, en su orden, y tres funciones: actualizar() vuelve a leer lo guardado, enCurso() dice si hay una espera corriendo y segundo() repinta la cuenta atrás.
// Todo es del usuario: la espera la elige y la para él, y el plan lo escribió él. Sin humor aquí (principio de tono): es un momento difícil.
import { el } from './dom.js';
import { iconoOla } from './iconos.js';
import { chipDeEspera, hojaDeAntojo } from './antojo-hoja.js';
import { consolidarEspera, leerApoyo } from './apoyo-datos.js';
import { leerRumbo } from './rumbo-datos.js';
import { textoDePlan } from './rumbo.js';
import { enlace, miniEtiqueta } from './componentes.js';

export const TEXTO_BOTON = 'Tengo un antojo ahora';
export const ETIQUETA_PLAN = 'Tu plan';
export const ENLACE_PLANES = 'Ver mis planes';

// irA(id): para «Ver mis planes» (lleva a Rumbo) y para lo que la hoja del antojo abra. alCambiar(): Hoy vuelve a leer (espera, registros) cuando la hoja cambia algo.
export function crearAntojoDeHoy({ irA = null, alCambiar = () => {} } = {}) {
  const abrir = () => hojaDeAntojo({ irA, alCambiar });
  const boton = el('button', { type: 'button', class: 'boton-antojo', onclick: abrir }, iconoOla(), TEXTO_BOTON);
  const chip = chipDeEspera({ alPulsar: abrir });
  const etiqueta = miniEtiqueta(ETIQUETA_PLAN);
  etiqueta.id = 'plan-hoy-etiqueta';
  const texto = el('p', { class: 'plan-hoy-texto' });
  const verPlanes = enlace(ENLACE_PLANES, () => irA('rumbo'));
  verPlanes.hidden = !irA; // sin adónde ir, no se ofrece
  const plan = el('div', { class: 'plan-hoy', role: 'group', 'aria-labelledby': 'plan-hoy-etiqueta', hidden: true }, etiqueta, texto, verPlanes);
  let fase = 'ninguna'; // la de la espera, para saber cuándo cambia sin que nadie toque nada

  return {
    nodos: [boton, chip.nodo, plan],
    // Si una espera ya terminó con la app cerrada, se anota ahora en «Mis antojos» (una sola vez, como en Apoyo).
    actualizar({ ahora = Date.now(), habito }) {
      consolidarEspera(ahora);
      fase = chip.poner(leerApoyo().espera);
      const planes = leerRumbo(habito).planes;
      plan.hidden = planes.length === 0;
      if (planes.length) texto.textContent = textoDePlan(planes[0]);
    },
    // ¿Hay una espera en curso? Solo entonces hace falta repintar la cuenta atrás cada segundo.
    enCurso() {
      return fase === 'en-curso';
    },
    // Repinta solo la cuenta atrás de la etiqueta (sin tocar el almacenamiento). Devuelve true si la fase ha cambiado: hay que volver a leer todo.
    segundo() {
      return chip.tick() !== fase;
    },
  };
}
