// Marea · la primera vez (maqueta, «primera vez»): bienvenida, hábito, intención, punto de partida y un ajuste opcional, en cinco pasos.
// Solo sale cuando no hay nada guardado (js/datos.js: esLaPrimeraVez). Se puede saltar entera: «Saltar todo y empezar» y «Empezar con lo básico» entran con
// «Observar» y sin preguntar nada más. Nunca se pregunta si «tiene un problema» (principio 2: espejo, no examen).
// «Punto de partida» (decisión del usuario, 19 dic): opcional, y a elección del usuario: empezar de cero, cargar una copia de seguridad o registrar una pauta
// anterior (uno o varios periodos, con su cifra escrita por él). Lo que se registra es una estimación suya (ámbar), nunca un dato de la app, y se puede hacer luego desde Espejo.
// La maqueta traía tres ajustes opcionales en el último paso y aquí queda uno, la persona de confianza: el «Aviso diario» choca con el principio 6 (sin notificaciones)
// y «Mi bebida habitual» no tiene todavía dónde guardarse. Sin Guiño: el humor nace apagado y esta pantalla solo sale antes de que nadie lo encienda.
import { el } from './dom.js';
import { NOMBRE } from './nombre.js';
import { AJUSTES_INICIALES, guardarAjustes, leerPeriodos, quitarEntrada } from './datos.js';
import { HABITOS, INTENCIONES, contar } from './catalogo.js';
import { fechaLarga } from './tiempo.js';
import { TAMANO_MAXIMO, MENSAJES_RECUPERAR, recuperarCopia } from './copia.js';
import { pedirArchivo, textoDeArchivo } from './archivo.js';
import { hojaDeConfirmar } from './confirmar.js';
import { hojaDePeriodo } from './hoja-periodo.js';
import { filaDeOpcion } from './componentes.js';
import { avisar } from './aviso.js';
import { leerApoyo } from './apoyo-datos.js';
import { hojaDePersona } from './personas.js';
import { MENSAJE_NO_GUARDADO } from './hojas-ajustes.js';
import { iconoAtras, iconoCandado, iconoMarca } from './iconos.js';

export const TEXTOS = {
  marca: NOMBRE,
  titulo: 'Un espejo para tus hábitos',
  intro: 'Registra en un toque y mira tus tendencias. La app no decide por ti: te enseña tus datos para que decidas tú.',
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
  intencionAviso: 'Elige una opción para continuar, o empieza con lo básico.',
  partidaTitulo: '¿Desde dónde partes?',
  partidaSub: 'Es opcional. Si quieres, dile a la app cuánto calculas que consumías antes: será tu referencia para las gráficas desde el primer día. Se verá como estimación tuya, distinta de lo que registres, y podrás compararlas.',
  partidaCero: 'Empezar de cero',
  partidaCopiaNombre: 'Cargar una copia de seguridad',
  partidaCopiaPista: 'Un archivo de copia que guardaste. Trae sus registros y ajustes.',
  partidaPautaNombre: 'Registrar una pauta anterior',
  partidaPautaPista: 'Cuánto calculas que consumías en un tiempo anterior: días, semanas, meses o años. Puedes añadir varios periodos.',
  partidaLista: 'Tus estimaciones de antes',
  partidaQuitar: 'Quitar',
  partidaLuego: 'Todo esto se puede hacer luego: las estimaciones, desde Espejo; la copia, desde Yo.',
  ajusteTitulo: 'Un ajuste opcional',
  ajusteSub: 'Puedes dejarlo para luego.',
  cierreTitulo: 'Todo listo',
  cierreSub: 'Tu intención es mirar, sin metas: la app no te pide nada más. Cuando quieras ir más allá, todo está en Yo.',
  cierreYo: 'En Yo: persona de confianza, bloqueo con PIN y copia de seguridad (un archivo que guardas tú).',
  cierrePauta: 'En Espejo, el índice de autoengaño comparará lo que calculabas de antes con lo que anotes, cuando lleves 7 días registrados.',
  ajusteYo: 'Más adelante, en Yo: bloqueo con PIN y copia de seguridad (un archivo que guardas tú).',
  personaNombre: 'Persona de confianza',
  personaPista: 'Alguien a quien poder avisar.',
  personaPendiente: 'Pendiente',
};

// Intenciones con metas propias: a ellas se les ofrece la configuración. A las demás, solo el recordatorio de que existe.
export const COMPROMISO_ALTO = ['moderar', 'dejarlo', 'mantenerme'];
export const PASOS = ['bienvenida', 'habito', 'intencion', 'partida', 'ajuste'];
const PASOS_TOTAL = PASOS.length;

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

  const progreso = (n) => el('div', { class: 'primera-progreso', 'aria-hidden': 'true' }, Array.from({ length: PASOS_TOTAL }, (_, k) => k + 1).map((i) => el('span', { class: i <= n ? 'hecho' : '' })));
  const superior = (n, alVolver) =>
    el(
      'div',
      { class: 'primera-superior' },
      el('button', { type: 'button', class: 'primera-atras', onclick: alVolver }, iconoAtras(), TEXTOS.atras),
      el('span', { class: 'primera-paso' }, `Paso ${n} de ${PASOS_TOTAL}`)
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
      const continuar = botonContinuar({ elegido: () => intencion !== null, textoAviso: TEXTOS.intencionAviso, alPulsar: () => ir('partida') });
      return el(
        'section',
        { class: 'primera', 'aria-label': 'Elige una intención' },
        el(
          'div',
          { class: 'primera-cuerpo' },
          superior(3, () => ir('habito')),
          progreso(3),
          titular(TEXTOS.intencionTitulo, TEXTOS.intencionSub),
          el('div', { class: 'opciones-lista', role: 'group', 'aria-label': 'Intención' }, filas.nodos)
        ),
        el('div', { class: 'primera-pie' }, aviso(), continuar.nodo, enlace(TEXTOS.basico, () => empezar(habito, null)))
      );
    },

    partida() {
      const elHabito = () => habito || AJUSTES_INICIALES.habito;
      const lista = el('div', { class: 'primera-periodos', role: 'group', 'aria-label': TEXTOS.partidaLista });
      const principal = botonPrincipal(TEXTOS.partidaCero, () => ir('ajuste'));
      const fila = (nombre, pista, alPulsar) =>
        el('button', { type: 'button', class: 'primera-ajuste', onclick: alPulsar }, el('span', { class: 'opcion-textos' }, el('span', { class: 'opcion-nombre' }, nombre), el('span', { class: 'opcion-detalle' }, pista)));

      const quitar = (id) => {
        if (!quitarEntrada(id).ok) avisar('No se ha podido quitar el periodo.');
        pintar();
      };
      function pintar() {
        const ps = leerPeriodos(elHabito()).filter((p) => p.tipo === 'periodo');
        lista.replaceChildren(
          el('div', { class: 'mini-etiqueta' }, TEXTOS.partidaLista),
          ...ps.map((p) =>
            el(
              'div',
              { class: 'primera-periodo' },
              el('span', {}, `Del ${fechaLarga(p.desde)} al ${fechaLarga(p.hasta - 1)}: ${contar(elHabito(), p.cantidad)}`),
              el('button', { type: 'button', class: 'primera-enlace', 'aria-label': `Quitar el periodo del ${fechaLarga(p.desde)} al ${fechaLarga(p.hasta - 1)}`, onclick: () => quitar(p.id) }, TEXTOS.partidaQuitar)
            )
          )
        );
        lista.hidden = ps.length === 0;
        principal.textContent = ps.length ? TEXTOS.continuar : TEXTOS.partidaCero;
      }

      // El hábito elegido hay que dejarlo guardado antes de marcar nada: los periodos son de un hábito y la hoja lee el de los ajustes.
      const fijarHabito = () => {
        const r = guardarAjustes({ habito: elHabito() });
        if (!r.ok && error) {
          error.textContent = MENSAJE_NO_GUARDADO;
          error.hidden = false;
        }
        return r.ok;
      };
      const abrirPauta = () => {
        if (fijarHabito()) hojaDePeriodo({ anterior: true, alCambiar: pintar });
      };
      const abrirCopia = () =>
        hojaDeConfirmar({
          titulo: TEXTOS.partidaCopiaNombre,
          texto: 'Elige un archivo de copia de seguridad. Lo que traiga el archivo (registros, ajustes y estimaciones) sustituye a lo que haya ahora en este móvil.',
          ir: 'Elegir archivo…',
          alIr: (hoja) =>
            pedirArchivo(async (archivo) => {
              if (archivo.size > TAMANO_MAXIMO) {
                hoja.error(MENSAJES_RECUPERAR.grande);
                return;
              }
              let texto;
              try {
                texto = await textoDeArchivo(archivo);
              } catch {
                hoja.error(MENSAJES_RECUPERAR['sin-lectura']);
                return;
              }
              const r = recuperarCopia(texto);
              if (!r.ok) {
                hoja.error(MENSAJES_RECUPERAR[r.motivo] || MENSAJES_RECUPERAR.formato);
                return;
              }
              hoja.cerrar();
              avisar('Copia cargada. Ahora ves lo que traía el archivo.');
              alTerminar();
            }),
        });

      const paso = el(
        'section',
        { class: 'primera', 'aria-label': 'Punto de partida' },
        el(
          'div',
          { class: 'primera-cuerpo' },
          superior(4, () => ir('intencion')),
          progreso(4),
          titular(TEXTOS.partidaTitulo, TEXTOS.partidaSub),
          el('div', { class: 'opciones-lista' }, fila(TEXTOS.partidaPautaNombre, TEXTOS.partidaPautaPista, abrirPauta), fila(TEXTOS.partidaCopiaNombre, TEXTOS.partidaCopiaPista, abrirCopia)),
          lista,
          el('p', { class: 'primera-texto' }, TEXTOS.partidaLuego)
        ),
        el('div', { class: 'primera-pie' }, aviso(), principal)
      );
      pintar();
      return paso;
    },

    // Según el compromiso que la persona quiere adquirir (decisión del usuario, 19 dic): con una intención de metas propias (moderar, dejarlo o
    // mantenerme) se le ofrece la configuración; con una de mirar y entender (observar, entender) solo se le recuerda que existe.
    ajuste() {
      if (!COMPROMISO_ALTO.includes(intencion)) return cierre();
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
          superior(5, () => ir('partida')),
          progreso(5),
          titular(TEXTOS.ajusteTitulo, TEXTOS.ajusteSub),
          el('div', { class: 'opciones-lista' }, fila),
          el('p', { class: 'primera-texto' }, TEXTOS.ajusteYo),
          hayPautas() ? el('p', { class: 'primera-texto' }, TEXTOS.cierrePauta) : null
        ),
        el('div', { class: 'primera-pie' }, aviso(), botonPrincipal(TEXTOS.empezar, () => empezar(habito, intencion)))
      );
    },
  };

  const hayPautas = () => leerPeriodos(habito || AJUSTES_INICIALES.habito).some((p) => p.tipo === 'periodo');

  function cierre() {
    return el(
      'section',
      { class: 'primera', 'aria-label': 'Todo listo' },
      el(
        'div',
        { class: 'primera-cuerpo' },
        superior(5, () => ir('partida')),
        progreso(5),
        titular(TEXTOS.cierreTitulo, TEXTOS.cierreSub),
        el('p', { class: 'primera-texto' }, TEXTOS.cierreYo),
        hayPautas() ? el('p', { class: 'primera-texto' }, TEXTOS.cierrePauta) : null
      ),
      el('div', { class: 'primera-pie' }, aviso(), botonPrincipal(TEXTOS.empezar, () => empezar(habito, intencion)))
    );
  }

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
