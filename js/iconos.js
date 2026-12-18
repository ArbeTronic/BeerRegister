// Iconos de Marea (dibujos de la maqueta). Se pintan con el color del texto, así que cambian con la pestaña activa.
import { svg } from './dom.js';

const PESTANAS = {
  hoy: [['circle', { cx: 12, cy: 12, r: 8 }], ['circle', { cx: 12, cy: 12, r: 2.5 }]],
  espejo: [['path', { d: 'M3 17l5-5 4 3 8-9' }], ['path', { d: 'M3 21h18' }]],
  rumbo: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M15.5 8.5l-2 5-5 2 2-5z' }]],
  apoyo: [['path', { d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' }]],
  yo: [['circle', { cx: 12, cy: 8, r: 3.5 }], ['path', { d: 'M5 20c0-3.6 3-6 7-6s7 2.4 7 6' }]],
};

// Caras de la hoja de ánimo: la misma cara con una boca (y cejas) distinta.
const CARA = [['circle', { cx: 12, cy: 12, r: 9.5 }], ['circle', { cx: 9, cy: 10.4, r: 0.7, fill: 'currentColor' }], ['circle', { cx: 15, cy: 10.4, r: 0.7, fill: 'currentColor' }]];
const ANIMOS = {
  bien: [...CARA, ['path', { d: 'M8 14 Q12 18 16 14' }]],
  normal: [...CARA, ['path', { d: 'M8.5 15 L15.5 15' }]],
  tenso: [...CARA, ['path', { d: 'M7.5 7.8 L10.5 8.8' }], ['path', { d: 'M16.5 7.8 L13.5 8.8' }], ['path', { d: 'M8 15.6 Q10 13.8 12 15.6 T16 15.6' }]],
  mal: [...CARA, ['path', { d: 'M7.5 8.9 L10.5 7.7' }], ['path', { d: 'M16.5 8.9 L13.5 7.7' }], ['path', { d: 'M8 16.4 Q12 12.6 16 16.4' }]],
};

const dibujo = (partes, trazo) =>
  svg(
    'svg',
    { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': trazo, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' },
    partes.map(([etiqueta, atributos]) => svg(etiqueta, atributos))
  );

export const iconoAnimo = (id) => dibujo(ANIMOS[id], 1.7);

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

// Flecha hacia la derecha de las filas de ajustes (Yo): la fila lleva a otra hoja o a otra pantalla.
export const iconoFlecha = () =>
  svg(
    'svg',
    { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: 'M9 6l6 6-6 6' })
  );

// La ola del botón «Tengo un antojo ahora» (maqueta): un dibujo orientativo, sin más significado.
export const iconoOla = () =>
  svg(
    'svg',
    { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: 'M2 15c3.5 0 4-9 7.5-9S13 15 16.5 15 20 9 22 9' })
  );

// La primera vez (maqueta): el logo de Marea, un candado para «tus datos se quedan aquí» y la flecha de «Atrás».
export const iconoMarca = () =>
  svg(
    'svg',
    { width: 60, height: 60, viewBox: '0 0 72 72', 'aria-hidden': 'true', focusable: 'false' },
    svg('rect', { x: 0, y: 0, width: 72, height: 72, rx: 20, fill: '#24485A' }),
    svg('path', { d: 'M14 33 C 22 25, 30 25, 36 33 S 50 41, 58 33', fill: 'none', stroke: '#FFFFFF', 'stroke-width': 4.5, 'stroke-linecap': 'round' }),
    svg('path', { d: 'M14 47 C 22 39, 30 39, 36 47 S 50 55, 58 47', fill: 'none', stroke: '#FFFFFF', 'stroke-width': 4.5, 'stroke-linecap': 'round', opacity: 0.6 })
  );
export const iconoCandado = () => dibujo([['rect', { x: 5, y: 11, width: 14, height: 9, rx: 2 }], ['path', { d: 'M8 11V8a4 4 0 0 1 8 0v3' }]], 1.9);
export const iconoAtras = () => dibujo([['path', { d: 'M15 6l-6 6 6 6' }]], 2.2);
