// Marea · dibujos de las fichas de ciencia: un esquema orientativo por idea (la ola del antojo, el desliz, las etapas del cambio, el hábito y
// pesar «ahora» frente a «después»). Son dibujos de una idea, no gráficos de tus datos: no miden ni prometen nada, y la ficha lo dice.
// Cada uno lleva su descripción en texto para quien no lo ve, y no depende solo del color (principio 5): se entiende por la forma y las palabras.
// Lo que dibuja cada uno sale de lo que dice su ficha (js/ciencia-datos.js), nada más.
import { svg } from './dom.js';

const t = (x, y, texto, clase = '', ancla = 'middle') => svg('text', { x, y, 'text-anchor': ancla, class: clase }, texto);
const caja = (x, y, w, h) => svg('rect', { class: 'caja', x, y, width: w, height: h, rx: 9 });
const flecha = (id, x1, y1, x2, y2, punteada = false) => svg('line', { class: 'linea' + (punteada ? ' punteada' : ''), x1, y1, x2, y2, 'marker-end': `url(#${id})` });
const punta = (id) => svg('defs', {}, svg('marker', { id, markerUnits: 'userSpaceOnUse', markerWidth: 9, markerHeight: 9, refX: 7, refY: 4.5, orient: 'auto' }, svg('path', { class: 'punta', d: 'M0 0 L8 4.5 L0 9 Z' })));
const lienzo = (ancho, alto, descripcion, ...hijos) => svg('svg', { class: 'dibujo', viewBox: `0 0 ${ancho} ${alto}`, role: 'img', 'aria-label': descripcion }, ...hijos);

const surf = () =>
  lienzo(
    314,
    88,
    'Dibujo de una ola: el antojo sube, llega a un pico y baja.',
    svg('line', { class: 'eje', x1: 6, y1: 76, x2: 308, y2: 76, 'stroke-linecap': 'round' }),
    svg('path', { class: 'linea', d: 'M 6 76 C 50 76, 78 24, 124 24 C 172 24, 204 76, 308 76', 'stroke-width': 3.5 }),
    t(36, 50, 'sube'),
    t(124, 14, 'pico'),
    t(252, 50, 'baja')
  );

const tropiezo = () =>
  lienzo(
    314,
    150,
    'Dibujo de un desliz con dos caminos. Si se vive como un fracaso personal, la culpa puede empujar a seguir consumiendo. Si se ve como una situación difícil de la que aprender, es más fácil retomar el rumbo.',
    punta('p-tropiezo'),
    caja(6, 52, 72, 38),
    t(42, 76, 'Un desliz'),
    flecha('p-tropiezo', 80, 62, 100, 34),
    flecha('p-tropiezo', 80, 80, 100, 112),
    caja(102, 8, 206, 52),
    t(205, 28, 'Lo vivo como un fracaso'),
    t(205, 48, 'puede empujar a seguir', 'suave chica'),
    caja(102, 90, 206, 52),
    t(205, 110, 'Lo vivo como algo difícil'),
    t(205, 130, 'es más fácil retomar el rumbo', 'suave chica')
  );

const etapas = () =>
  lienzo(
    314,
    190,
    'Dibujo de las cinco etapas del cambio en círculo: precontemplación, contemplación, acción, mantenimiento y recaída, y vuelta a empezar.',
    punta('p-etapas'),
    caja(97, 6, 120, 28),
    t(157, 24, 'Precontemplación', 'chica'),
    caja(206, 58, 102, 28),
    t(257, 76, 'Contemplación', 'chica'),
    caja(176, 136, 76, 28),
    t(214, 154, 'Acción'),
    caja(40, 136, 118, 28),
    t(99, 154, 'Mantenimiento', 'chica'),
    caja(6, 58, 78, 28),
    t(45, 76, 'Recaída'),
    flecha('p-etapas', 200, 35, 236, 56),
    flecha('p-etapas', 252, 88, 230, 134),
    flecha('p-etapas', 175, 150, 160, 150),
    flecha('p-etapas', 70, 134, 56, 90),
    flecha('p-etapas', 70, 56, 108, 36),
    t(157, 106, 'La recaída es una de', 'suave chica'),
    t(157, 120, 'las cinco etapas.', 'suave chica')
  );

const habito = () =>
  lienzo(
    314,
    120,
    'Dibujo de un hábito: con la repetición, un contexto (lugar, hora, ánimo) basta para activar una respuesta automática, sin una meta en medio.',
    punta('p-habito'),
    caja(6, 14, 104, 66),
    t(58, 36, 'Contexto'),
    t(58, 54, 'lugar, hora', 'suave chica'),
    t(58, 68, 'o ánimo', 'suave chica'),
    caja(204, 14, 104, 66),
    t(256, 36, 'Respuesta'),
    t(256, 58, 'automática', 'suave chica'),
    t(157, 40, 'repetición', 'chica'),
    flecha('p-habito', 114, 50, 200, 50),
    t(157, 70, 'sin una meta', 'suave chica'),
    t(157, 108, 'El contexto basta para activarla.', 'suave chica')
  );

const descuento = () =>
  lienzo(
    314,
    132,
    'Dibujo de una curva que baja: cuanto más tarde llega una recompensa, menos vale ahora. Al principio baja deprisa y después más despacio.',
    svg('line', { class: 'eje', x1: 30, y1: 8, x2: 30, y2: 104, 'stroke-linecap': 'round' }),
    svg('line', { class: 'eje', x1: 30, y1: 104, x2: 306, y2: 104, 'stroke-linecap': 'round' }),
    svg('path', { class: 'linea', d: 'M 30 16 C 46 62, 84 90, 306 98', 'stroke-width': 3.5 }),
    svg('circle', { class: 'punto', cx: 30, cy: 16, r: 5 }),
    svg('circle', { class: 'punto', cx: 262, cy: 96, r: 5 }),
    t(40, 12, 'lo inmediato', 'chica', 'start'),
    t(306, 82, 'lo que llega más tarde', 'chica', 'end'),
    t(306, 124, 'cuanto más tarde, menos vale ahora', 'suave chica', 'end')
  );

const DIBUJOS = { surf, tropiezo, etapas, habito, descuento };

// El dibujo de una ficha, o «null» si no tiene.
export const dibujoDeFicha = (clave) => (Object.hasOwn(DIBUJOS, clave) ? DIBUJOS[clave]() : null);
