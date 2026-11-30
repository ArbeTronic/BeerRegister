// Marea · dibujos de las fichas de ciencia: un esquema orientativo por idea (la ola del antojo, el desliz, las etapas del cambio, el hábito y
// pesar «ahora» frente a «después»). Son dibujos de una idea, no gráficos de tus datos: no miden ni prometen nada, y la ficha lo dice.
// Cada uno lleva su descripción en texto para quien no lo ve, y no depende solo del color (principio 5): se entiende por la forma y las palabras.
// Lo que dibuja cada uno sale de lo que dice su ficha (js/ciencia-datos.js), nada más.
import { svg } from './dom.js';

const t = (x, y, texto, clase = '', ancla = 'middle') => svg('text', { x, y, 'text-anchor': ancla, class: clase }, texto);
const caja = (x, y, w, h) => svg('rect', { class: 'caja', x, y, width: w, height: h, rx: 9 });
const flecha = (id, x1, y1, x2, y2, punteada = false) => svg('line', { class: 'linea' + (punteada ? ' punteada' : ''), x1, y1, x2, y2, 'marker-end': `url(#${id})` });
const punta = (id) => svg('defs', {}, svg('marker', { id, markerWidth: 9, markerHeight: 9, refX: 7, refY: 4.5, orient: 'auto' }, svg('path', { class: 'punta', d: 'M0 0 L8 4.5 L0 9 Z' })));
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
    caja(8, 56, 64, 38),
    t(40, 79, 'Un desliz'),
    flecha('p-tropiezo', 72, 66, 94, 36),
    flecha('p-tropiezo', 72, 84, 94, 114),
    caja(96, 20, 112, 32),
    t(152, 40, 'Fracaso personal'),
    flecha('p-tropiezo', 208, 36, 212, 36),
    caja(214, 20, 96, 32),
    t(262, 40, 'Sigo consumiendo', 'chica'),
    caja(96, 98, 112, 32),
    t(152, 118, 'Situación difícil'),
    flecha('p-tropiezo', 208, 114, 212, 114),
    caja(214, 98, 96, 32),
    t(262, 118, 'Retomo el rumbo', 'chica')
  );

const etapas = () =>
  lienzo(
    314,
    190,
    'Dibujo de las cinco etapas del cambio en círculo: precontemplación, contemplación, acción, mantenimiento y recaída, y vuelta a empezar.',
    punta('p-etapas'),
    caja(109, 6, 96, 28),
    t(157, 24, 'Precontemplación', 'chica'),
    caja(210, 58, 96, 28),
    t(258, 76, 'Contemplación', 'chica'),
    caja(166, 136, 96, 28),
    t(214, 154, 'Acción'),
    caja(52, 136, 96, 28),
    t(100, 154, 'Mantenimiento', 'chica'),
    caja(8, 58, 96, 28),
    t(56, 76, 'Recaída'),
    flecha('p-etapas', 196, 35, 236, 56),
    flecha('p-etapas', 252, 88, 230, 134),
    flecha('p-etapas', 165, 150, 150, 150),
    flecha('p-etapas', 80, 134, 62, 90),
    flecha('p-etapas', 70, 56, 112, 36),
    t(157, 106, 'La recaída es una de', 'suave chica'),
    t(157, 120, 'las cinco etapas.', 'suave chica')
  );

const habito = () =>
  lienzo(
    314,
    118,
    'Dibujo de un hábito: con la repetición, un contexto (lugar, hora, ánimo) basta para activar una respuesta automática, sin una meta en medio.',
    punta('p-habito'),
    caja(8, 22, 112, 52),
    t(64, 44, 'Contexto'),
    t(64, 61, 'lugar, hora, ánimo', 'suave chica'),
    caja(194, 22, 112, 52),
    t(250, 44, 'Respuesta'),
    t(250, 61, 'automática', 'suave chica'),
    flecha('p-habito', 124, 48, 190, 48),
    t(157, 38, 'con la repetición', 'chica'),
    t(157, 68, 'sin una meta en medio', 'suave chica'),
    t(157, 106, 'El contexto basta para activarla.', 'suave chica')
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
    t(262, 86, 'lo que llega más tarde', 'chica'),
    t(306, 124, 'cuánto falta para que llegue', 'suave chica', 'end'),
    t(36, 124, 'cuánto vale ahora', 'suave chica', 'start')
  );

const DIBUJOS = { surf, tropiezo, etapas, habito, descuento };

// El dibujo de una ficha, o «null» si no tiene.
export const dibujoDeFicha = (clave) => (Object.hasOwn(DIBUJOS, clave) ? DIBUJOS[clave]() : null);
