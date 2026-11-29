// Marea · hoja de confirmación (Yo: borrar y recuperar; Mis registros: quitar): el título, lo que va a pasar, una nota y dos botones en columna.
// «Cancelar» es el grande; el que hace la acción lleva contorno terracota. No pasa nada al abrir la hoja: solo al pulsar el segundo botón.
// Dentro de la hoja no hay aviso de abajo (la hoja lo taparía): los errores salen en la propia hoja, que sigue abierta.
import { abrirHoja } from './hojas.js';
import { el } from './dom.js';
import { cabeceraDeHoja, errorDeHoja } from './componentes.js';

// ir: lo que dice el botón de la acción. alIr({cerrar, error}): lo que hace; quien lo da cierra la hoja cuando termina bien (cerrar()) o pone el motivo
// en la hoja (error(texto)) y la hoja sigue abierta. Devuelve {cerrar, error, dialogo}.
export function hojaDeConfirmar({ titulo, texto, nota = null, ir, alIr, alCerrar = null }) {
  const errorEnHoja = errorDeHoja();
  const poner = (mensaje) => {
    errorEnHoja.textContent = mensaje;
  };
  let hoja = null;
  const contenido = [
    cabeceraDeHoja(titulo),
    el('p', { class: 'confirmar-texto' }, texto),
    nota ? el('p', { class: 'confirmar-nota' }, nota) : null,
    errorEnHoja,
    el(
      'div',
      { class: 'confirmar-botones' },
      el('button', { type: 'button', class: 'principal', onclick: () => hoja.cerrar() }, 'Cancelar'),
      el(
        'button',
        {
          type: 'button',
          class: 'confirmar-ir',
          onclick: () => {
            poner('');
            alIr({ cerrar: () => hoja.cerrar(), error: poner });
          },
        },
        ir
      )
    ),
  ];
  hoja = abrirHoja({ etiqueta: titulo, contenido, alCerrar });
  return { cerrar: hoja.cerrar, error: poner, dialogo: hoja.dialogo };
}
