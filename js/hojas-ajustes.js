// Marea · hojas para elegir cosas de los ajustes que se tocan desde varias pantallas: la intención (Rumbo y Yo) y el hábito (Hoy y Yo).
// No se pierde ningún dato al cambiar: solo cambia qué se ve y qué se propone. Lo que cambia se guarda con guardarAjustes (js/datos.js).
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { guardarAjustes, leerAjustes } from './datos.js';
import { HABITOS, INTENCIONES } from './catalogo.js';
import { botonesDeHoja, cabeceraDeHoja, errorDeHoja, filaDeOpcion } from './componentes.js';
import { el } from './dom.js';

export const MENSAJE_NO_GUARDADO = 'No se ha podido guardar el cambio. Revisa que el navegador deje a la app guardar datos.';

// alCambiar: lo llama después de guardar, para que la pantalla que la abrió vuelva a leer los ajustes.
export function hojaDeIntencion({ alCambiar } = {}) {
  const actual = leerAjustes().intencion;
  let hoja = null;
  const error = errorDeHoja();
  const elegir = (id) => () => {
    if (id === actual) {
      hoja.cerrar();
      return;
    }
    const r = guardarAjustes({ intencion: id });
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    hoja.cerrar();
    avisar(`Intención: ${INTENCIONES[id].nombre}. Tus datos siguen ahí.`);
    if (alCambiar) alCambiar();
  };
  const filas = Object.entries(INTENCIONES).map(([id, i]) => filaDeOpcion({ nombre: i.nombre, detalle: i.detalle, elegida: id === actual, alElegir: elegir(id) }));
  const contenido = [
    cabeceraDeHoja('Cambiar mi intención', 'No se pierde ningún dato: solo cambia qué se ve y qué se propone.'),
    el('div', { class: 'opciones-lista' }, filas),
    error,
    botonesDeHoja({ alSecundario: () => hoja.cerrar() }),
  ];
  hoja = abrirHoja({ etiqueta: 'Cambiar mi intención', contenido });
  return hoja;
}

// La hoja «Cambiar de hábito» (Hoy y Yo): un hábito activo a la vez. Los datos de cada hábito se guardan por separado, así que no se pierde nada al cambiar.
export function hojaDeHabito({ alCambiar } = {}) {
  const actual = leerAjustes().habito;
  let hoja = null;
  const error = errorDeHoja();
  const elegir = (id) => () => {
    if (id === actual) {
      hoja.cerrar();
      return;
    }
    const r = guardarAjustes({ habito: id });
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    hoja.cerrar();
    avisar(`Hábito activo: ${HABITOS[id].nombre}.`);
    if (alCambiar) alCambiar();
  };
  const filas = Object.entries(HABITOS).map(([id, h]) => filaDeOpcion({ nombre: h.nombre, detalle: h.detalle, elegida: id === actual, alElegir: elegir(id) }));
  const contenido = [
    cabeceraDeHoja('Cambiar de hábito', 'Un hábito activo a la vez. Los datos de cada uno se guardan por separado.'),
    el('div', { class: 'opciones-lista' }, filas),
    error,
    botonesDeHoja({ alSecundario: () => hoja.cerrar() }),
  ];
  hoja = abrirHoja({ etiqueta: 'Cambiar de hábito', contenido });
  return hoja;
}
