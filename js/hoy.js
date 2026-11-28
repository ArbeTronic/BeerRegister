// Marea · pantalla Hoy (bloque 1 de la maqueta).
// Por ahora: cabecera, indicador sin ritmo, «Registrar ahora», hoja de ánimo y deshacer.
// Faltan, en pasos siguientes: registro con retraso, ritmo y tarjetas, primer día y atajo del icono.
import { el } from './dom.js';
import { guardarRegistro, leerAjustes, leerRegistros, ponerAnimo, quitarEntrada } from './datos.js';
import { ANIMOS_ETIQUETA, HABITOS, INTENCIONES } from './catalogo.js';
import { crearIndicador } from './indicador.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { iconoAnimo } from './iconos.js';
import { duracion, fechaCorta, hora } from './tiempo.js';

const GRIS = '#8E887A';
const TINTA = '#1E2A32';
const REFRESCO_MS = 30000;

export function montarHoy(contenedor) {
  const raiz = el('div', { class: 'hoy' });
  const textoChip = el('span', { class: 'texto' });
  const fecha = el('span', { class: 'hoy-fecha' });
  const indicador = crearIndicador();
  const botonRegistrar = el('button', { type: 'button', class: 'registrar', onclick: () => anotar() }, 'Registrar ahora');

  raiz.append(
    el('div', { class: 'hoy-cabecera' }, el('span', { class: 'chip-habito' }, el('span', { class: 'punto', 'aria-hidden': 'true' }), textoChip), fecha),
    el('div', { class: 'hoy-cuerpo' }, indicador.nodo, botonRegistrar)
  );
  contenedor.replaceChildren(raiz);

  // Vuelve a pintar lo que depende de la hora y de los datos.
  function actualizar() {
    const ahora = Date.now();
    const ajustes = leerAjustes();
    const registros = leerRegistros(ajustes.habito);
    const ultimo = registros.length ? registros[registros.length - 1] : null;
    const minutos = ultimo ? Math.max(0, Math.floor((ahora - ultimo.ts) / 60000)) : null;

    const habito = (HABITOS[ajustes.habito] || {}).corto || 'Hábito';
    const intencion = (INTENCIONES[ajustes.intencion] || {}).corto || 'Intención';
    textoChip.textContent = `${habito} · ${intencion}`;
    fecha.textContent = fechaCorta(ahora);

    raiz.style.setProperty('--col', GRIS);
    raiz.style.setProperty('--col-texto', TINTA);
    indicador.actualizar({
      f: 0,
      conRitmo: false,
      principal: ultimo ? duracion(minutos) : 'Sin registros',
      pequena: !ultimo,
      texto1: ultimo ? 'desde el último registro' : 'todavía no hay datos',
      texto2: 'aquí verás tu ritmo',
    });
    botonRegistrar.setAttribute(
      'aria-label',
      ultimo ? `Registrar ahora. Han pasado ${duracion(minutos)} desde el último registro.` : 'Registrar ahora. Todavía no hay registros.'
    );
  }

  // Un toque: guarda el registro y abre la hoja de ánimo. Si no se puede guardar, lo dice y no finge que sí.
  function anotar(minutosAtras = 0) {
    const resultado = guardarRegistro({ ts: Date.now() - minutosAtras * 60000, origen: minutosAtras === 0 ? 'exacta' : 'aproximada' });
    if (!resultado.ok) {
      avisar('No se ha podido guardar el registro. Revisa que el navegador deje a la app guardar datos.');
      return;
    }
    actualizar();
    hojaDeAnimo(resultado.entrada, minutosAtras);
  }

  function hojaDeAnimo(entrada, minutosAtras) {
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
      actualizar();
      avisar(r.ok ? 'Registro deshecho.' : 'No se ha podido deshacer el registro.');
    };
    const contenido = [
      el(
        'div',
        { class: 'hoja-cabecera' },
        el('div', { class: 'hoja-titulo' }, conRetraso ? `Registrado con retraso · hace ${duracion(minutosAtras)}` : `Registrado · ${hora(entrada.ts)}`),
        el('div', { class: 'hoja-sub' }, conRetraso ? `Hora anotada: ${hora(entrada.ts)}.` : 'Anotado ahora.')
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

  actualizar();
  const reloj = setInterval(actualizar, REFRESCO_MS);
  const alVolver = () => {
    if (document.visibilityState === 'visible') actualizar();
  };
  document.addEventListener('visibilitychange', alVolver);
  return () => {
    clearInterval(reloj);
    document.removeEventListener('visibilitychange', alVolver);
  };
}
