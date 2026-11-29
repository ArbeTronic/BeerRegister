// Marea · registrar un consumo y la hoja que sigue («¿Cómo te sientes?», «Deshacer registro»).
// Lo usan «Registrar ahora» y el registro con retraso de Hoy, y «He bebido: registrarlo» de la hoja del antojo: es la misma acción.
import { el } from './dom.js';
import { guardarRegistro, ponerAnimo, quitarEntrada } from './datos.js';
import { ANIMOS_ETIQUETA } from './catalogo.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { iconoAnimo } from './iconos.js';
import { duracion, hora, horaConDia, sinSaltos } from './tiempo.js';

export const MENSAJE_NO_GUARDADO = 'No se ha podido guardar el registro. Revisa que el navegador deje a la app guardar datos.';

// Guarda un registro de hace `minutosAtras` minutos (0: ahora; con retraso es «aproximada»).
// Devuelve la entrada, o null si el navegador no ha dejado guardarla.
export function guardar(minutosAtras, ahora = Date.now()) {
  const resultado = guardarRegistro({ ts: ahora - minutosAtras * 60000, origen: minutosAtras === 0 ? 'exacta' : 'aproximada' });
  return resultado.ok ? resultado.entrada : null;
}

// Un toque: guarda el registro y abre la hoja de ánimo. Si no se puede guardar, lo dice y no finge que sí.
// alCambiar: lo que hace falta volver a pintar cuando hay un registro nuevo o se deshace.
export function anotarRegistro(minutosAtras = 0, alCambiar = () => {}) {
  const entrada = guardar(minutosAtras);
  if (!entrada) {
    avisar(MENSAJE_NO_GUARDADO);
    return null;
  }
  alCambiar();
  hojaDeAnimo(entrada, minutosAtras, alCambiar);
  return entrada;
}

export function hojaDeAnimo(entrada, minutosAtras, alCambiar = () => {}) {
  const conRetraso = minutosAtras > 0;
  let hoja = null;
  const elegir = (animo) => () => {
    const r = ponerAnimo(entrada.id, animo);
    hoja.cerrar();
    avisar(r.ok ? `Ánimo guardado: ${ANIMOS_ETIQUETA[animo]}.` : 'No se ha podido guardar el ánimo. El registro sigue guardado.');
  };
  const deshacer = () => {
    const r = quitarEntrada(entrada.id);
    hoja.cerrar();
    alCambiar();
    avisar(r.ok ? 'Registro deshecho.' : 'No se ha podido deshacer el registro.');
  };
  const contenido = [
    el(
      'div',
      { class: 'hoja-cabecera' },
      el('div', { class: 'hoja-titulo' }, conRetraso ? `Registrado con retraso · hace ${sinSaltos(duracion(minutosAtras))}` : `Registrado · ${hora(entrada.ts)}`),
      el('div', { class: 'hoja-sub' }, conRetraso ? `Hora anotada: ${horaConDia(entrada.ts)}.` : 'Anotado ahora.')
    ),
    el('div', { class: 'hoja-pregunta' }, '¿Cómo te sientes? ', el('span', {}, '(opcional)')),
    el(
      'div',
      { class: 'animos' },
      Object.keys(ANIMOS_ETIQUETA).map((animo) => el('button', { type: 'button', class: 'animo', onclick: elegir(animo) }, iconoAnimo(animo), ANIMOS_ETIQUETA[animo]))
    ),
    el(
      'div',
      { class: 'hoja-acciones' },
      el('button', { type: 'button', class: 'enlace', onclick: deshacer }, 'Deshacer registro'),
      el('button', { type: 'button', class: 'pildora', onclick: () => hoja.cerrar() }, 'Omitir')
    ),
  ];
  hoja = abrirHoja({ etiqueta: 'Registro guardado', contenido });
}
