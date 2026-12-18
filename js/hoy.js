// Marea · pantalla Hoy (bloque 1 de la maqueta).
// Por ahora: cabecera, tres tarjetas de tendencia, indicador con ritmo propio, «Registrar ahora» (que se queda a la vista aunque Hoy no
// quepa en pantalla), registro con retraso, hoja de ánimo, deshacer y atajo del icono.
// Con «Un periodo…» (hoja «Marcar un periodo», js/hoja-periodo.js) y la tarjeta del chequeo de la mañana (js/chequeo-*.js), arriba del todo.
// Con la franja de contexto de la intención (js/contexto.js, js/franja.js) entre las tarjetas y el indicador.
// El chip de la cabecera abre «Cambiar de hábito». Con el antojo (js/hoy-antojo.js): «Tengo un antojo ahora», la etiqueta de la espera y «Tu plan».
// Con el «Dato de salud» (js/hoy-aviso.js), solo cuando los datos del usuario lo justifican, y la «Ciencia en pequeño» (js/hoy-ciencia.js) al final.
// Con «Tu rutina» (js/hoy-rutina.js): si abres la app en una franja tuya, tu dato y tus alternativas (sin notificaciones).
// Con el fondo de ambiente de Yo (js/ambiente.js), que solo se ve aquí. Falta, en un paso siguiente: el primer día.
import { el, svg } from './dom.js';
import { guardarAjustes, leerAjustes, leerPeriodos, leerRegistros } from './datos.js';
import { HABITOS, INTENCIONES } from './catalogo.js';
import { crearIndicador } from './indicador.js';
import { colorAguja, colorTexto, ritmoActual } from './ritmo.js';
import { hayConQueComparar, tarjetasDeTendencia } from './tendencias.js';
import { AMBIENTE_INICIAL, ambienteValido, estadoDeAmbiente, fondoDeAmbiente } from './ambiente.js';
import { franjaDeContexto } from './contexto.js';
import { crearFranja } from './franja.js';
import { hojaDeHabito } from './hojas-ajustes.js';
import { crearAntojoDeHoy } from './hoy-antojo.js';
import { crearAvisoDeSalud } from './hoy-aviso.js';
import { tocaElAvisoDeSalud } from './dias.js';
import { cienciaDeHoy, crearCienciaDeHoy } from './hoy-ciencia.js';
import { AVISO_AHORA_NO as AVISO_RUTINA_AHORA_NO, MENSAJE_NO_GUARDADO as RUTINA_NO_GUARDADA, avisoDeElegida, crearRutinaDeHoy } from './hoy-rutina.js';
import { elegirAlternativa, leerRutinas, rutinaDeHoy, silenciarRutina } from './rutinas-datos.js';
import { hojaDeRutinas } from './rutinas-hoja.js';
import { leerRumbo } from './rumbo-datos.js';
import { abrirHoja } from './hojas.js';
import { hojaDePeriodo } from './hoja-periodo.js';
import { avisar } from './aviso.js';
import { hojaDeChequeo } from './chequeo-hoja.js';
import { AVISO_AHORA_NO, NO_SE_PUDO_GUARDAR, crearTarjetaDeHoy } from './chequeo-tarjetas.js';
import { leerChequeos, tocaElChequeo } from './chequeos-datos.js';
import { MENSAJE_NO_GUARDADO, anotarRegistro, guardar, hojaDeAnimo } from './registro.js';
import { duracion, fechaCorta, fechaIso, horaConDia } from './tiempo.js';

const GRIS = '#8E887A';
const TINTA = '#1E2A32';
const REFRESCO_MS = 30000;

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
// irA(id): para ir a otra pestaña desde Hoy («Ver mis planes» lleva a Rumbo). Sin ella, esos enlaces no se ofrecen.
export function montarHoy(contenedor, { registrarAlAbrir = false, irA = null } = {}) {
  const raiz = el('div', { class: 'hoy' });
  const textoChip = el('span', { class: 'texto' });
  const fecha = el('span', { class: 'hoy-fecha' });
  const tarjetas = [crearTarjeta(), crearTarjeta(), crearTarjeta()];
  const franja = crearFranja();
  const indicador = crearIndicador();
  const botonRegistrar = el('button', { type: 'button', class: 'registrar', onclick: () => anotar() }, 'Registrar ahora');
  const zonaRegistrar = el('div', { class: 'registrar-zona' }, botonRegistrar);
  // Lo del antojo va después de «Registrar ahora», que se queda a la vista: no se cuela entre el botón y lo que tiene que estar a mano.
  const antojo = crearAntojoDeHoy({ irA, alCambiar: actualizar });
  let segundo = null; // el temporizador de la cuenta atrás (1 s): solo existe mientras haya una espera en curso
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

  // «Dato de salud» (solo alcohol y «Dejarlo», con datos que lo justifiquen): al final, tras el registro con retraso. «Entendido» lo cierra para siempre.
  const avisoDeSalud = crearAvisoDeSalud({
    irA,
    alCerrar: () => {
      actualizar();
      recolocarTrasAviso();
    },
  });

  // «Ciencia en pequeño»: una frase corta con el enlace a su ficha (js/hoy-ciencia.js). Con «Observar» no se ve.
  const ciencia = crearCienciaDeHoy();

  // «Tu rutina» (js/hoy-rutina.js): si abres la app en una de tus franjas, o poco antes, tu propio dato y tus alternativas. Sin notificaciones: solo se ve al abrir.
  const rutina = crearRutinaDeHoy({
    alElegir: (r, alternativa) => {
      if (!elegirAlternativa({ rutinaId: r.id, texto: alternativa.texto }).ok) {
        avisar(RUTINA_NO_GUARDADA);
        return;
      }
      actualizar();
      recolocarTrasRutina();
      avisar(avisoDeElegida(alternativa.texto));
    },
    alAhoraNo: (r, inicio) => {
      if (!silenciarRutina(r.id, inicio).ok) {
        avisar(RUTINA_NO_GUARDADA);
        return;
      }
      actualizar();
      recolocarTrasRutina();
      avisar(AVISO_RUTINA_AHORA_NO);
    },
    alEditar: (r) => hojaDeRutinas({ habito: leerAjustes().habito, rutinaId: r.id, alCambiar: actualizar }),
  });

  // Chequeo de la mañana (opcional, se enciende en Yo): una tarjeta arriba del todo, solo por la mañana y mientras no se haya hecho ni descartado hoy.
  const tarjetaChequeo = crearTarjetaDeHoy({
    alHacerlo: () => hojaDeChequeo({ alGuardar: actualizar, alCerrar: recolocarFoco }),
    alAhoraNo: descartarChequeo,
  });
  // «tabindex -1»: solo para poder llevarle el foco cuando la tarjeta del chequeo se va (recolocarFoco); no es una parada más del teclado.
  const tendencias = el('div', { class: 'tarjetas', role: 'group', 'aria-label': 'Tu tendencia de hoy', tabindex: '-1' }, tarjetas.map((t) => t.nodo));

  // El chip de la cabecera es un botón: abre «Cambiar de hábito» (la misma hoja que en Yo). Su nombre para lectores de pantalla dice hábito e intención.
  const chip = el('button', { type: 'button', class: 'chip-habito', onclick: () => hojaDeHabito({ alCambiar: actualizar }) }, el('span', { class: 'punto', 'aria-hidden': 'true' }), textoChip);
  raiz.append(
    el('div', { class: 'hoy-cabecera' }, chip, fecha),
    el('div', { class: 'hoy-cuerpo' }, tarjetaChequeo, rutina.nodo, tendencias, franja.nodo, indicador.nodo, zonaRegistrar, antojo.nodos, retraso, avisoDeSalud.nodo, ciencia.nodo)
  );
  contenedor.replaceChildren(raiz);

  // Vuelve a pintar lo que depende de la hora y de los datos.
  function actualizar() {
    const ahora = Date.now();
    const ajustes = leerAjustes();
    const registros = leerRegistros(ajustes.habito);
    const ultimo = registros.length ? registros[registros.length - 1] : null;
    const minutos = ultimo ? Math.max(0, Math.floor((ahora - ultimo.ts) / 60000)) : null;
    tarjetaChequeo.hidden = !tocaElChequeo({ ahora, ajustes, chequeos: leerChequeos() });

    const habito = (HABITOS[ajustes.habito] || {}).corto || 'Hábito';
    const intencion = (INTENCIONES[ajustes.intencion] || {}).corto || 'Intención';
    textoChip.textContent = `${habito} · ${intencion}`;
    chip.setAttribute('aria-label', `Cambiar de hábito. Ahora: ${(HABITOS[ajustes.habito] || {}).nombre || 'Hábito'}, intención ${(INTENCIONES[ajustes.intencion] || {}).nombre || 'Intención'}`);
    fecha.textContent = fechaCorta(ahora);

    const datosTarjetas = tarjetasDeTendencia(registros, ahora);
    datosTarjetas.forEach((datos, i) => tarjetas[i].poner(datos));
    const periodos = leerPeriodos(ajustes.habito);
    franja.poner(franjaDeContexto({ intencion: ajustes.intencion, rumbo: leerRumbo(ajustes.habito), registros, periodos, ahora }));
    antojo.actualizar({ ahora, habito: ajustes.habito });
    repasarSegundo();
    ponerFondo(ajustes, registros, periodos, ahora);
    avisoDeSalud.poner(tocaElAvisoDeSalud({ ajustes, registros, periodos, ahora }));
    rutina.poner(rutinaDeHoy({ rutinas: leerRutinas(ajustes.habito), registros, ahora }), ahora);
    // La frase sale de lo que dicen hoy las tres tarjetas (sus flechas) y de si hay con qué comparar; el Guiño solo sin datos y con el humor encendido.
    ciencia.poner(
      cienciaDeHoy({ intencion: ajustes.intencion, habito: ajustes.habito, flechas: datosTarjetas.map((t) => t.flecha), hayDatos: hayConQueComparar(registros, ahora) }),
      { guinos: ajustes.guinos === true }
    );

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

  // Fondo de ambiente (Yo → Mi pantalla): solo se ve en Hoy. «Neutro» no calcula nada ni deja nada puesto; «Refleja» y «Acompaña» lo tiñen según las últimas semanas del propio usuario.
  // Sin con qué comparar (menos de 4 semanas anteriores), el fondo se queda neutro.
  function ponerFondo(ajustes, registros, periodos, ahora) {
    const ambiente = ambienteValido(ajustes.ambiente);
    if (ambiente === AMBIENTE_INICIAL) {
      raiz.style.removeProperty('--fondo');
      return;
    }
    const estado = estadoDeAmbiente({ registros, periodos, ahora, habito: ajustes.habito });
    raiz.style.setProperty('--fondo', fondoDeAmbiente(ambiente, estado));
  }

  // La cuenta atrás de la etiqueta de la espera se repinta cada segundo (sin tocar lo guardado) y solo mientras hay una espera en curso: sin espera, no hay temporizador.
  // Si la fase cambia (la espera acaba), se vuelve a leer todo y el temporizador se retira solo.
  function repasarSegundo() {
    if (antojo.enCurso() && segundo === null) {
      segundo = setInterval(() => {
        if (antojo.segundo()) actualizar();
      }, 1000);
    } else if (!antojo.enCurso() && segundo !== null) {
      clearInterval(segundo);
      segundo = null;
    }
  }

  // Un toque: guarda el registro y abre la hoja de ánimo (js/registro.js). Si no se puede guardar, lo dice y no finge que sí.
  const anotar = (minutosAtras = 0) => anotarRegistro(minutosAtras, actualizar);

  // «Ahora no» de la tarjeta del chequeo: hoy no vuelve a aparecer (se guarda el día). Si no se puede guardar, lo dice y la tarjeta se queda.
  function descartarChequeo() {
    const r = guardarAjustes({ chequeoDescartado: fechaIso(Date.now()) });
    if (!r.ok) {
      avisar(NO_SE_PUDO_GUARDAR);
      return;
    }
    actualizar();
    recolocarFoco();
    avisar(AVISO_AHORA_NO);
  }

  // Si la tarjeta del chequeo se ha ido (hecho o descartado) y con ella el foco, este pasa a «Tu tendencia de hoy»: el teclado y los lectores de pantalla no se quedan sin sitio.
  function recolocarFoco() {
    if (!tarjetaChequeo.hidden) return;
    const activo = document.activeElement;
    if (!activo || activo === document.body || tarjetaChequeo.contains(activo)) tendencias.focus({ preventScroll: true });
  }

  // Si «Tu rutina» se ha ido (elegiste una alternativa o «Ahora no») y con ella el foco, este pasa a «Tu tendencia de hoy».
  function recolocarTrasRutina() {
    if (!rutina.nodo.hidden) return;
    const activo = document.activeElement;
    if (!activo || activo === document.body || rutina.nodo.contains(activo)) tendencias.focus({ preventScroll: true });
  }

  // Si el «Dato de salud» se ha ido (cerrado) y con él el foco, este pasa al último botón de lo de antes (el registro con retraso): el teclado y los lectores de pantalla no se quedan sin sitio.
  function recolocarTrasAviso() {
    if (!avisoDeSalud.nodo.hidden) return;
    const activo = document.activeElement;
    if (!activo || activo === document.body || avisoDeSalud.nodo.contains(activo)) retraso.querySelector('.periodo').focus({ preventScroll: true });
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
      hojaDeAnimo(entrada, minutos, actualizar);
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

  actualizar();
  const reloj = setInterval(actualizar, REFRESCO_MS);
  const alVolver = () => {
    if (document.visibilityState === 'visible') actualizar();
  };
  document.addEventListener('visibilitychange', alVolver);
  if (registrarAlAbrir) anotar();
  return () => {
    if (segundo !== null) clearInterval(segundo);
    clearInterval(reloj);
    document.removeEventListener('visibilitychange', alVolver);
  };
}
