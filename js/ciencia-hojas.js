// Marea · hoja «¿De qué ciencia sale esto?» (principio 7). Cada ficha dice la idea, cómo la usa la app, de dónde viene y lo que NO dice.
// Las fichas están en js/ciencia-datos.js (texto de la maqueta) y las citas comprobadas en js/referencias-datos.js.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { FICHAS } from './ciencia-datos.js';
import { FECHA_COMPROBACION } from './referencias-datos.js';
import { bloqueDeHoja } from './componentes.js';
import { dibujoDeFicha } from './dibujos-ciencia.js';
import { parrafo } from './componentes.js';

// volverALista: la ficha se abrió desde la lista de Yo; cerrarla vuelve a esa lista, que sigue debajo.
export function hojaDeCiencia(clave, { volverALista = false } = {}) {
  const ficha = FICHAS[clave];
  if (!ficha) return null;
  let hoja = null;
  const contenido = [
    el(
      'div',
      { class: 'hoja-cabecera con-insignia' },
      el('span', { class: 'insignia-verde' }, `Referencias comprobadas · ${ficha.comprobada || FECHA_COMPROBACION}`),
      el('div', { class: 'hoja-titulo' }, '¿De qué ciencia sale esto?'),
      el('div', { class: 'hoja-subtitulo-marino' }, ficha.title)
    ),
    bloqueDeHoja('La idea', ficha.idea),
    ...(dibujoDeFicha(clave) ? [dibujoDeFicha(clave), parrafo('Dibujo orientativo de la idea: no mide ni promete nada, y no son tus datos.', { pequeno: true })] : []),
    bloqueDeHoja('Cómo la usa la app', ficha.use),
    bloqueDeHoja('De dónde viene', ficha.source),
    bloqueDeHoja('Lo que no dice', ficha.limit),
    el('button', { type: 'button', class: 'enlace hoja-enlace', onclick: () => hoja.cerrar() }, volverALista ? 'Volver a la lista' : 'Cerrar'),
  ];
  hoja = abrirHoja({ etiqueta: '¿De qué ciencia sale esto?', contenido });
  return hoja;
}
