// Marea · «Ciencia en pequeño» en Hoy (maqueta, bloque 1): una frase corta con el enlace a la ficha de la que sale (principio 7).
// Se enseña con todas las intenciones menos «Observar». Qué frase toca sale de lo que dicen hoy las tres tarjetas de tendencia
// (las flechas), comparado solo con las sesiones del propio usuario (principio 4). Con «Entender» es siempre la de las señales.
// Mientras no hay con qué comparar (las tarjetas dicen «Reuniendo datos») solo dice que los primeros días sirven para reunir datos,
// sin enlace (no hay frase que explicar) y, si el humor está encendido, con un Guiño aparte.
// Pura ciencia de la app: no lee ni guarda nada. La regla de qué frase toca es mía (en la maqueta cada situación de ejemplo traía la suya): por validar.
import { el } from './dom.js';
import { enlaceCiencia } from './componentes.js';
import { INTENCIONES } from './catalogo.js';
import { hojaDeCiencia } from './ciencia-hojas.js';
import { MENSAJES, MENSAJE_SIN_DATOS } from './ciencia-datos.js';

export const ETIQUETA_CIENCIA = 'Ciencia en pequeño';
export const GUINO_SIN_DATOS = '(De momento el espejo solo te devuelve la mirada.)';

// De la maqueta: la situación «peor» (hoy más allá de lo tuyo) lleva la frase del tropiezo; «estable», la del plan; «mejor», la de la motivación propia.
const CLAVE_DE_ESCENARIO = { peor: 'tropiezo', estable: 'plan', mejor: 'auto' };

// 'peor' si hay más flechas hacia abajo que hacia arriba (antes, más rápido, más que tu media), 'mejor' si hay más hacia arriba, 'estable' si no.
// Recibe las flechas de las tres tarjetas ('arriba', 'abajo' o 'plana').
export function escenarioDeHoy(flechas) {
  const abajo = flechas.filter((f) => f === 'abajo').length;
  const arriba = flechas.filter((f) => f === 'arriba').length;
  if (abajo > arriba) return 'peor';
  if (arriba > abajo) return 'mejor';
  return 'estable';
}

// La frase de una ficha. La del tropiezo cambia con el hábito: «Una copa de más» solo vale para el alcohol.
export function textoDeCiencia(clave, habito) {
  if (clave === 'tropiezo') return MENSAJES.tropiezo[habito === 'alcohol' ? 'alcohol' : 'otro'];
  return MENSAJES[clave] || null;
}

// Lo que enseña el cuadro: null (no se enseña) o { clave, texto }. «clave» es la ficha de la que sale la frase; null si no hay ficha (sin datos).
// Una intención que no se conoce tampoco enseña nada: mejor callar que decir algo que no toca.
export function cienciaDeHoy({ intencion, habito, flechas, hayDatos }) {
  if (intencion === 'observar' || !Object.hasOwn(INTENCIONES, intencion)) return null;
  if (!hayDatos) return { clave: null, texto: MENSAJE_SIN_DATOS };
  const clave = intencion === 'entender' ? 'senales' : CLAVE_DE_ESCENARIO[escenarioDeHoy(flechas)];
  return { clave, texto: textoDeCiencia(clave, habito) };
}

// El cuadro de Hoy. «poner(ciencia, { guinos })» lo enseña o lo esconde; solo cambia lo que cambia (el foco del enlace no se pierde en cada repintado).
export function crearCienciaDeHoy() {
  let clave = null;
  const etiqueta = el('div', { class: 'mini-etiqueta', id: 'ciencia-hoy-etiqueta' }, ETIQUETA_CIENCIA);
  const texto = el('p', { class: 'ciencia-hoy-texto' });
  // El Guiño de la maqueta: aparte, con su etiqueta. Se crea siempre y se enseña solo sin datos y con el humor encendido.
  const guino = el('div', { class: 'guino', hidden: true }, el('span', { class: 'guino-etiqueta' }, 'Guiño'), el('p', {}, GUINO_SIN_DATOS));
  const enlace = enlaceCiencia(() => {
    if (clave) hojaDeCiencia(clave);
  });
  const nodo = el('div', { class: 'ciencia-hoy', role: 'group', 'aria-labelledby': 'ciencia-hoy-etiqueta', hidden: true }, etiqueta, texto, guino, enlace);
  return {
    nodo,
    poner(ciencia, { guinos = false } = {}) {
      const visible = !!ciencia;
      if (nodo.hidden === visible) nodo.hidden = !visible;
      clave = visible ? ciencia.clave : null;
      if (!visible) return;
      if (texto.textContent !== ciencia.texto) texto.textContent = ciencia.texto;
      const sinDatos = ciencia.clave === null;
      const verGuino = sinDatos && guinos === true;
      if (guino.hidden === verGuino) guino.hidden = !verGuino;
      if (enlace.hidden !== sinDatos) enlace.hidden = sinDatos;
    },
  };
}
