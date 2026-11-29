// Marea · pantalla Hoy (bloque 1 de la maqueta).
// Por ahora: cabecera, tres tarjetas de tendencia, indicador con ritmo propio, «Registrar ahora» (que se queda a la vista aunque Hoy no
// quepa en pantalla), registro con retraso, hoja de ánimo, deshacer y atajo del icono.
// Con «Un periodo…» (hoja «Marcar un periodo», js/hoja-periodo.js). Faltan, en pasos siguientes: la franja de contexto y primer día.
import { el, svg } from './dom.js';
import { guardarRegistro, leerAjustes, leerRegistros, ponerAnimo, quitarEntrada } from './datos.js';
import { ANIMOS_ETIQUETA, HABITOS, INTENCIONES } from './catalogo.js';
import { crearIndicador } from './indicador.js';
import { colorAguja, colorTexto, ritmoActual } from './ritmo.js';
import { tarjetasDeTendencia } from './tendencias.js';
import { abrirHoja } from './hojas.js';
import { hojaDePeriodo } from './hoja-periodo.js';
import { avisar } from './aviso.js';
import { iconoAnimo } from './iconos.js';
import { duracion, fechaCorta, hora, horaConDia, sinSaltos } from './tiempo.js';

const GRIS = '#8E887A';
const TINTA = '#1E2A32';
const REFRESCO_MS = 30000;
const MENSAJE_NO_GUARDADO = 'No se ha podido guardar el registro. Revisa que el navegador deje a la app guardar datos.';

// Forma de la flecha de cada tarjeta (de la maqueta). Va oculta a lectores de pantalla: lo que dice la tarjeta está en su texto.
const FLECHAS = { arriba: 'M10 3 L18 16 L2 16 Z', abajo: 'M10 17 L18 4 L2 4 Z', plana: 'M2 8 L18 8 L18 12 L2 12 Z' };

// Una tarjeta de tendencia: etiqueta, flecha y texto. Se crea una vez y solo se cambia lo que cambia.
function crearTarjeta() {
  const etiqueta = el('div', { class: 'tarjeta-etiqueta' });
  const forma = svg('path', {});
  const texto = el('div', { class: 'tarjeta-texto' });
  const nodo = el('div', { class: 'tarjeta' }, etiqueta, svg('svg', { width: 20, height: 20, viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' }, forma), texto);
  return {
    nodo,
    poner(datos) {
      if (etiqueta.textContent !== datos.etiqueta) etiqueta.textContent = datos.etiqueta;
      if (texto.textContent !== datos.texto) texto.textContent = datos.texto;
      nodo.dataset.flecha = datos.flecha;
      forma.setAttribute('d', FLECHAS[datos.flecha]);
    },
  };
}

// Registro con retraso (maqueta): atajos en minutos y límites de «Más…» (desde 2 h, de 15 en 15 minutos, hasta 24 h).
const ATAJOS_RETRASO = [
  [30, '30 min'],
  [60, '1 h'],
  [90, '1 h 30'],
  [120, '2 h'],
];
const MAS_INICIAL = 150;
const MAS_MIN = 120;
const MAS_MAX = 1440;
const MAS_PASO = 15;

// registrarAlAbrir: el atajo del icono («Registrar ahora») abre la app y registra en ese momento, como un toque en el botón.
export function montarHoy(contenedor, { registrarAlAbrir = false } = {}) {
  const raiz = el('div', { class: 'hoy' });
  const textoChip = el('span', { class: 'texto' });
  const fecha = el('span', { class: 'hoy-fecha' });
  const tarjetas = [crearTarjeta(), crearTarjeta(), crearTarjeta()];
  const indicador = crearIndicador();
  const botonRegistrar = el('button', { type: 'button', class: 'registrar', onclick: () => anotar() }, 'Registrar ahora');
  const zonaRegistrar = el('div', { class: 'registrar-zona' }, botonRegistrar);
  const retraso = el(
    'div',
    { class: 'retraso' },
    el('div', { class: 'retraso-etiqueta' }, '¿Se te pasó anotar? Registra con retraso: hace…'),
    el(
      'div',
      { class: 'retraso-atajos' },
      ATAJOS_RETRASO.map(([minutos, texto]) =>
        el('button', { type: 'button', class: 'atajo', 'aria-label': `Registrar con retraso: hace ${duracion(minutos)}`, onclick: () => anotar(minutos) }, texto)
      ),
      el('button', { type: 'button', class: 'atajo', 'aria-label': 'Más…, elegir cuánto hace', onclick: () => hojaMas() }, 'Más…'),
      el('button', { type: 'button', class: 'atajo periodo', 'aria-label': 'Un periodo…, marcar un rato en el que no anotaste', onclick: () => hojaDePeriodo() }, 'Un periodo…')
    )
  );

  raiz.append(
    el('div', { class: 'hoy-cabecera' }, el('span', { class: 'chip-habito' }, el('span', { class: 'punto', 'aria-hidden': 'true' }), textoChip), fecha),
    el('div', { class: 'hoy-cuerpo' }, el('div', { class: 'tarjetas', role: 'group', 'aria-label': 'Tu tendencia de hoy' }, tarjetas.map((t) => t.nodo)), indicador.nodo, zonaRegistrar, retraso)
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

    tarjetasDeTendencia(registros, ahora).forEach((datos, i) => tarjetas[i].poner(datos));

    // Con ritmo propio (tres sesiones o más) la aguja y el color se miden contra él; sin él, el indicador queda gris y sin arco.
    // «razon» puede ser 0 (acabas de registrar): por eso se compara con null y no con «si hay valor».
    const ritmo = ritmoActual(registros, ahora);
    const conRitmo = ritmo.razon !== null;
    raiz.style.setProperty('--col', conRitmo ? colorAguja(ritmo.razon) : GRIS);
    raiz.style.setProperty('--col-texto', conRitmo ? colorTexto(ritmo.razon) : TINTA);
    indicador.actualizar({
      f: ritmo.f,
      conRitmo,
      principal: ultimo ? duracion(minutos) : 'Sin registros',
      pequena: !ultimo,
      texto1: ultimo ? 'desde el último registro' : 'todavía no hay datos',
      texto2: conRitmo ? `tu ritmo habitual: ${duracion(ritmo.medianaMs / 60000)}` : 'aquí verás tu ritmo',
    });
    botonRegistrar.setAttribute(
      'aria-label',
      ultimo ? `Registrar ahora. Han pasado ${duracion(minutos)} desde el último registro.` : 'Registrar ahora. Todavía no hay registros.'
    );
  }

  // Guarda un registro de hace `minutosAtras` minutos (0: ahora; con retraso es «aproximada»).
  // Devuelve la entrada, o null si el navegador no ha dejado guardarla.
  function guardar(minutosAtras, ahora = Date.now()) {
    const resultado = guardarRegistro({ ts: ahora - minutosAtras * 60000, origen: minutosAtras === 0 ? 'exacta' : 'aproximada' });
    return resultado.ok ? resultado.entrada : null;
  }

  // Un toque: guarda el registro y abre la hoja de ánimo. Si no se puede guardar, lo dice y no finge que sí.
  function anotar(minutosAtras = 0) {
    const entrada = guardar(minutosAtras);
    if (!entrada) {
      avisar(MENSAJE_NO_GUARDADO);
      return;
    }
    actualizar();
    hojaDeAnimo(entrada, minutosAtras);
  }

  // «Más…»: de 2 h a 24 h, de 15 en 15 minutos. La hora que se enseña es la que se guarda, así que se fija al abrir la hoja.
  function hojaMas() {
    const base = Date.now();
    let minutos = MAS_INICIAL;
    let hoja = null;
    const valor = el('div', { class: 'mas-valor', 'aria-live': 'polite' });
    const horaAnotada = el('div', { class: 'mas-hora' });
    // Vacío hasta que falla algo: el aviso de abajo quedaría tapado por la hoja, así que el error se dice dentro de ella.
    const error = el('p', { class: 'hoja-error', role: 'alert' });
    const menos = el('button', { type: 'button', class: 'mas-paso', 'aria-label': 'Menos tiempo', onclick: () => mover(-MAS_PASO) }, '−');
    const mas = el('button', { type: 'button', class: 'mas-paso', 'aria-label': 'Más tiempo', onclick: () => mover(MAS_PASO) }, '+');

    function pintar() {
      valor.textContent = duracion(minutos);
      horaAnotada.textContent = `Hora anotada: ${horaConDia(base - minutos * 60000, base)}`;
      menos.setAttribute('aria-disabled', String(minutos <= MAS_MIN));
      mas.setAttribute('aria-disabled', String(minutos >= MAS_MAX));
    }
    function mover(delta) {
      minutos = Math.min(MAS_MAX, Math.max(MAS_MIN, minutos + delta));
      error.textContent = '';
      pintar();
    }
    function registrar() {
      const entrada = guardar(minutos, base);
      if (!entrada) {
        error.textContent = MENSAJE_NO_GUARDADO;
        return;
      }
      hoja.cerrar();
      actualizar();
      hojaDeAnimo(entrada, minutos);
    }

    pintar();
    const contenido = [
      el(
        'div',
        { class: 'hoja-cabecera' },
        el('div', { class: 'hoja-titulo' }, '¿Hace cuánto?'),
        el('div', { class: 'hoja-sub' }, 'Desde 2\u00A0h, en pasos de 15\u00A0minutos. Hasta 24\u00A0h.')
      ),
      el('div', { class: 'mas-fila' }, menos, el('div', { class: 'mas-centro' }, valor, horaAnotada), mas),
      error,
      el(
        'div',
        { class: 'hoja-botones' },
        el('button', { type: 'button', class: 'principal', onclick: registrar }, 'Registrar'),
        el('button', { type: 'button', class: 'pildora', onclick: () => hoja.cerrar() }, 'Cancelar')
      ),
    ];
    hoja = abrirHoja({ etiqueta: '¿Hace cuánto?', contenido });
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

  actualizar();
  const reloj = setInterval(actualizar, REFRESCO_MS);
  const alVolver = () => {
    if (document.visibilityState === 'visible') actualizar();
  };
  document.addEventListener('visibilitychange', alVolver);
  if (registrarAlAbrir) anotar();
  return () => {
    clearInterval(reloj);
    document.removeEventListener('visibilitychange', alVolver);
  };
}
