// Iconos de Marea (dibujos de la maqueta). Se pintan con el color del texto, así que cambian con la pestaña activa.
import { svg } from './dom.js';

const PESTANAS = {
  hoy: [['circle', { cx: 12, cy: 12, r: 8 }], ['circle', { cx: 12, cy: 12, r: 2.5 }]],
  espejo: [['path', { d: 'M3 17l5-5 4 3 8-9' }], ['path', { d: 'M3 21h18' }]],
  rumbo: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M15.5 8.5l-2 5-5 2 2-5z' }]],
  apoyo: [['path', { d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' }]],
  yo: [['circle', { cx: 12, cy: 8, r: 3.5 }], ['path', { d: 'M5 20c0-3.6 3-6 7-6s7 2.4 7 6' }]],
};

export function iconoPestana(id) {
  return svg(
    'svg',
    {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    PESTANAS[id].map(([etiqueta, atributos]) => svg(etiqueta, atributos))
  );
}
