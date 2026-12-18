// Marea · la primera vez (maqueta, «primera vez»): bienvenida, hábito, intención y un ajuste opcional, en cuatro pasos.
// Solo sale cuando no hay nada guardado (js/datos.js: esLaPrimeraVez). Se puede saltar entera: «Saltar todo y empezar» y «Empezar con lo básico» entran con
// «Observar» y sin preguntar nada más. No se pregunta cuánto consume ni si «tiene un problema» (principio 2: espejo, no examen).
// La maqueta traía tres ajustes opcionales en el último paso y aquí queda uno, la persona de confianza: el «Aviso diario» choca con el principio 6 (sin notificaciones)
// y «Mi bebida habitual» no tiene todavía dónde guardarse. Sin Guiño: el humor nace apagado y esta pantalla solo sale antes de que nadie lo encienda.
import { el } from './dom.js';
import { NOMBRE } from './nombre.js';
import { AJUSTES_INICIALES, guardarAjustes } from './datos.js';
import { HABITOS, INTENCIONES } from './catalogo.js';
import { filaDeOpcion } from './componentes.js';
import { avisar } from './aviso.js';
import { leerApoyo } from './apoyo-datos.js';
import { hojaDePersona } from './personas.js';
import { MENSAJE_NO_GUARDADO } from './hojas-ajustes.js';
import { iconoAtras, iconoCandado, iconoMarca } from './iconos.js';

export const TEXTOS = {
  marca: NOMBRE,
  titulo: 'Un espejo para tus hábitos',
  intro: 'Registra en un toque, mira tus tendencias y decide qué quieres que haga esta app por ti.',
  privacidad: 'Tus datos se quedan en este dispositivo. Sin cuenta, sin nube.',
  aviso: 'Herramienta de autoconocimiento. No sustituye a un profesional de la salud.',
  continuar: 'Continuar',
  saltar: 'Saltar todo y empezar',
  atras: 'Atrás',
  basico: 'Empezar con lo básico',
  empezar: 'Empezar',
  habitoTitulo: '¿Qué quieres mirar?',
  habitoSub: 'Un hábito activo a la vez. Podrás cambiarlo o añadir otros desde Yo.',
  habitoAviso: 'Elige un hábito para continuar, o empieza con lo básico.',
  intencionTitulo: '¿Qué quieres que haga la app por ti?',
  intencionSub: 'Elige lo que buscas. Puedes cambiarlo cuando quieras y no se pierde ningún dato.',
  intencionNota: 'No te preguntamos cuánto consumes ni si «tienes un problema».',
  intencionAviso: 'Elige una opción para continuar, o empieza con lo básico.',
  ajusteTitulo: 'Un ajuste opcional',
  ajusteSub: 'Puedes dejarlo para luego.',
  personaNombre: 'Persona de confianza',
  personaPista: 'Alguien a quien poder avisar.',
  personaPendiente: 'Pendiente',
};

export const PASOS = ['bienvenida', 'habito', 'intencion', 'ajuste'];

// contenedor: donde se pinta cada paso. alTerminar(): se llama cuando los ajustes elegidos ya están guardados y hay que entrar en la app.
export function montarPrimeraVez(contenedor, { alTerminar = () => {} } = {}) {
  let habito = null;
  let intencion = null;
  let error = null; // el párrafo de error del paso que se ve

  // Guarda lo elegido (o lo de serie: «Alcohol» y «Observar») y entra. Si no se puede guardar, lo dice y se queda donde está.
  function empezar(elHabito, laIntencion) {
    const r = guardarAjustes({ habito: elHabito || AJUSTES_INICIALES.habito, intencion: laIntencion || AJUSTES_INICIALES.intencion });
    if (!r.ok) {
      if (error) {
        error.textContent = MENSAJE_NO_GUARDADO;
        error.hidden = false;
      }
      return;
    }
    alTerminar();
  }

  const botonPrincipal = (texto, alPulsar) => el('button', { type: 'button', class: 'primera-continuar', onclick: alPulsar }, texto);
  const enlace = (texto, alPulsar) => el('button', { type: 'button', class: 'primera-enlace', onclick: alPulsar }, texto);
  const aviso = () => {
    error = el('p', { class: 'primera-error', role: 'alert', hidden: true });
    return error;
  };

  // «Continuar» pide haber elegido: sin elegir, avisa en vez de avanzar (sigue siendo un botón que se puede pulsar, marcado como no disponible).
  function botonContinuar({ elegido, textoAviso, alPulsar }) {
    const b = botonPrincipal(TEXTOS.continuar, () => {
      if (!elegido()) avisar(textoAviso);
      else alPulsar();
    });
    const poner = () => b.setAttribute('aria-disabled', String(!elegido()));
    poner();
    return { nodo: b, poner };
  }

  const progreso = (n) => el('div', { class: 'primera-progreso', 'aria-hidden': 'true' }, [1, 2, 3, 4].map((i) => el('span', { class: i <= n ? 'hecho' : '' })));
  const superior = (n, alVolver) =>
    el(
      'div',
      { class: 'primera-superior' },
      el('button', { type: 'button', class: 'primera-atras', onclick: alVolver }, iconoAtras(), TEXTOS.atras),
      el('span', { class: 'primera-paso' }, `Paso ${n} de 4`)
    );
  const titular = (titulo, sub) => el('div', { class: 'primera-titular' }, el('h1', { class: 'primera-titulo', tabindex: '-1' }, titulo), el('p', { class: 'primera-texto' }, sub));

  // Las filas de elegir se marcan sin volver a pintar el paso, para que el foco no se pierda.
  function filasDe(catalogo, elegido, alElegir) {
    const filas = Object.entries(catalogo).map(([id, c]) => ({ id, nodo: filaDeOpcion({ nombre: c.nombre, detalle: c.detalle, elegida: elegido() === id, alElegir: () => alElegir(id) }) }));
    const marcar = () => filas.forEach((f) => f.nodo.setAttribute('aria-pressed', String(elegido() === f.id)));
    return { nodos: filas.map((f) => f.nodo), marcar };
  }

  const pasos = {
    bienvenida() {
      return el(
        'section',
        { class: 'primera', 'aria-label': 'Bienvenida' },
        el(
          'div',
          { class: 'primera-cuerpo primera-bienvenida' },
          el('div', { class: 'primera-marca' }, iconoMarca(), el('span', { class: 'primera-marca-nombre' }, TEXTOS.marca)),
          el('h1', { class: 'primera-titulo', tabindex: '-1' }, TEXTOS.titulo),
          el('p', { class: 'primera-intro' }, TEXTOS.intro),
          el('div', { class: 'primera-privacidad' }, iconoCandado(), el('p', {}, TEXTOS.privacidad))
        ),
        el(
          'div',
          { class: 'primera-pie' },
          el('p', { class: 'primera-aviso' }, TEXTOS.aviso),
          aviso(),
          botonPrincipal(TEXTOS.continuar, () => ir('habito')),
          enlace(TEXTOS.saltar, () => empezar(null, null))
        )
      );
    },

    habito() {
      const filas = filasDe(
        HABITOS,
        () => habito,
        (id) => {
          habito = id;
          filas.marcar();
          continuar.poner();
        }
      );
      const continuar = botonContinuar({ elegido: () => habito !== null, textoAviso: TEXTOS.habitoAviso, alPulsar: () => ir('intencion') });
      return el(
        'section',
        { class: 'primera', 'aria-label': 'Elige un hábito' },
        el(
          'div',
          { class: 'primera-cuerpo' },
          superior(2, () => ir('bienvenida')),
          progreso(2),
          titular(TEXTOS.habitoTitulo, TEXTOS.habitoSub),
          el('div', { class: 'opciones-lista', role: 'group', 'aria-label': 'Hábito' }, filas.nodos)
        ),
        el('div', { class: 'primera-pie' }, aviso(), continuar.nodo, enlace(TEXTOS.basico, () => empezar(habito, null)))
      );
    },

    intencion() {
      const filas = filasDe(
        INTENCIONES,
        () => intencion,
        (id) => {
          intencion = id;
          filas.marcar();
          continuar.poner();
        }
      );
      const continuar = botonContinuar({ elegido: () => intencion !== null, textoAviso: TEXTOS.intencionAviso, alPulsar: () => ir('ajuste') });
      return el(
        'section',
        { class: 'primera', 'aria-label': 'Elige una intención' },
        el(
          'div',
          { class: 'primera-cuerpo' },
          superior(3, () => ir('habito')),
          progreso(3),
          titular(TEXTOS.intencionTitulo, TEXTOS.intencionSub),
          el('div', { class: 'opciones-lista', role: 'group', 'aria-label': 'Intención' }, filas.nodos),
          el('p', { class: 'primera-texto' }, TEXTOS.intencionNota)
        ),
        el('div', { class: 'primera-pie' }, aviso(), continuar.nodo, enlace(TEXTOS.basico, () => empezar(habito, null)))
      );
    },

    ajuste() {
      const estado = el('span', { class: 'primera-estado' });
      const pintarEstado = () => {
        const personas = leerApoyo().personas;
        estado.textContent = personas.length ? personas.map((p) => p.nombre).join(', ') : TEXTOS.personaPendiente;
        estado.classList.toggle('hecho', personas.length > 0);
      };
      const abrirPersona = () => {
        const personas = leerApoyo().personas;
        hojaDePersona({ id: personas.length ? personas[0].id : null, alCambiar: pintarEstado });
      };
      const fila = el(
        'button',
        { type: 'button', class: 'primera-ajuste', onclick: abrirPersona },
        el('span', { class: 'opcion-textos' }, el('span', { class: 'opcion-nombre' }, TEXTOS.personaNombre), el('span', { class: 'opcion-detalle' }, TEXTOS.personaPista)),
        estado
      );
      pintarEstado();
      return el(
        'section',
        { class: 'primera', 'aria-label': 'Ajuste opcional' },
        el(
          'div',
          { class: 'primera-cuerpo' },
          superior(4, () => ir('intencion')),
          progreso(4),
          titular(TEXTOS.ajusteTitulo, TEXTOS.ajusteSub),
          el('div', { class: 'opciones-lista' }, fila)
        ),
        el('div', { class: 'primera-pie' }, aviso(), botonPrincipal(TEXTOS.empezar, () => empezar(habito, intencion)))
      );
    },
  };

  function ir(id, { enfocar = true } = {}) {
    error = null;
    const paso = pasos[id]();
    contenedor.replaceChildren(paso);
    const cuerpo = paso.querySelector('.primera-cuerpo');
    if (cuerpo) cuerpo.scrollTop = 0;
    if (enfocar) paso.querySelector('.primera-titulo').focus({ preventScroll: true });
  }

  ir('bienvenida', { enfocar: false });
  return () => {};
}
