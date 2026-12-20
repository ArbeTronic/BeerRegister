// Marea · hoja «Marcar un periodo» (bloque 2b de la maqueta). Para un rato en el que no se anotó: el usuario dice cuándo fue y,
// si lo recuerda, cuánto («Creo que fueron…», con − y + o escribiendo la cifra). Si no, «No recuerdo cuánto» deja un hueco y la app enseña lo que estimaría con su
// historial (js/periodos.js). La estimación no se guarda: lo guardado es el periodo con la cifra del usuario o el hueco sin cifra.
// Nunca se une, se sustituye ni se quita nada por su cuenta (principio 3): si el tramo se solapa con otro ya marcado, lo dice y no guarda (los periodos no se pisan).
import { el } from './dom.js';
import { CANTIDAD_MAXIMA, guardarPeriodo, leerAjustes, leerPeriodos, leerRegistros, quitarEntrada } from './datos.js';
import { contar, registradasDe, unidadDe } from './catalogo.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { fechaIso } from './tiempo.js';
import {
  contarEn,
  lecturaDeHueco,
  periodosSolapados,
  pistaDelTramo,
  textoDeBase,
  textoSinEstimar,
  tramoAyer,
  tramoDeFechas,
  tramoDesdeElUltimo,
  tramoEstaSemana,
  tramoUltimos,
  UNIDADES_ULTIMOS,
} from './periodos.js';

const TRAMOS = [
  ['ultimo', 'Desde el último'],
  ['ayer', 'Ayer'],
  ['semana', 'Esta semana'],
  ['ultimos', 'Los últimos…'],
  ['rango', 'Un rango'],
];
// Antes de usar la app (primera vez): no hay «último» ni «ayer» que marcar, sino un tiempo anterior; y «No recuerdo cuánto» no tendría con qué estimarse.
const TRAMOS_ANTERIOR = ['ultimos', 'rango'];
const MODOS = [
  ['cifra', 'Creo que fueron…'],
  ['hueco', 'No recuerdo cuánto'],
];
const MENSAJE_NO_GUARDADO = 'No se ha podido guardar el periodo. Revisa que el navegador deje a la app guardar datos.';
const NOTA_ESTIMADO =
  'Solo usa tus registros, no otras estimaciones. Se dibuja en violeta, suma como estimado y no se guarda como dato: se recalcula con tu historial. Olvidar no prueba que fuera poco, por eso es la mediana y no el mínimo.';
// «entre 2 y 5»; si todas las semanas dieron lo mismo no hay rango que enseñar («entre 2 y 2» no dice nada).
const entre = (r) => (r.max > r.min ? `entre ${r.min} y ${r.max}` : null);
const NOTA_CIFRA_SIN_TRAMO = 'Si ese periodo ya tiene registros, tu cifra se compara con ellos en el índice. Si no, cuenta como estimada por ti.';

// alCambiar (opcional): lo llama cuando se guarda o se quita un periodo, para que la pantalla que la abrió (Espejo) vuelva a leer los datos.
// anterior (opcional, la primera vez): «Una pauta de antes de usar la app». Solo «Los últimos…» y «Un rango», siempre con cifra, y sin «Deshacer» en el aviso
// (la pantalla que la abre enseña la lista y deja quitar cada periodo).
export function hojaDePeriodo({ alCambiar, anterior = false } = {}) {
  const habito = leerAjustes().habito;
  // La hoja es modal: mientras está abierta nada cambia los datos, así que se leen una vez.
  const registros = leerRegistros(habito);
  const periodos = leerPeriodos(habito);
  const ultimoTs = registros.length ? registros[registros.length - 1].ts : undefined;

  let tipo = anterior ? 'ultimos' : ultimoTs === undefined ? 'ayer' : 'ultimo'; // sin registros no hay «último»: se propone ayer
  let unidadUltimos = 'meses';
  let modo = 'cifra';
  let cifra = 1; // null mientras el campo está vacío o con algo que no vale: «Guardar» lo dice en vez de guardar otra cosa
  let hoja = null;

  const botonesTramo = new Map();
  const botonesModo = new Map();
  const opcion = (mapa, id, texto, elegir) => {
    const boton = el('button', { type: 'button', class: 'opcion', 'aria-pressed': 'false', onclick: elegir }, texto);
    mapa.set(id, boton);
    return boton;
  };

  const botonesUnidad = new Map();
  const entradaN = el('input', {
    type: 'number',
    inputmode: 'numeric',
    min: '1',
    step: '1',
    class: 'campo-linea',
    id: 'periodo-ultimos-n',
    'aria-label': 'Cuántos',
    'aria-describedby': 'periodo-pista',
    autocomplete: 'off',
    oninput: () => pintar(),
  });
  const bloqueUltimos = el(
    'div',
    { class: 'periodo-ultimos' },
    entradaN,
    el(
      'div',
      { class: 'periodo-opciones', role: 'group', 'aria-label': 'Unidad' },
      UNIDADES_ULTIMOS.map(([id, texto]) =>
        opcion(botonesUnidad, id, texto, () => {
          unidadUltimos = id;
          pintar();
        })
      )
    )
  );
  const pista = el('p', { class: 'periodo-pista', id: 'periodo-pista', 'aria-live': 'polite' });
  const solape = el('p', { class: 'periodo-nota', 'aria-live': 'polite' });
  const campo = (id, texto, entrada) => el('div', { class: 'periodo-campo' }, el('label', { for: id }, texto), entrada);
  const entradaDesde = el('input', { type: 'date', id: 'periodo-desde', 'aria-describedby': 'periodo-pista', oninput: () => pintar() });
  const entradaHasta = el('input', { type: 'date', id: 'periodo-hasta', 'aria-describedby': 'periodo-pista', oninput: () => pintar() });
  const fechas = el('div', { class: 'periodo-fechas' }, campo('periodo-desde', 'Desde', entradaDesde), campo('periodo-hasta', 'Hasta', entradaHasta));

  // La cifra se puede escribir además de subir y bajar con − y +. Solo enteros de 0 a CANTIDAD_MAXIMA; no se corrige lo escrito a escondidas (principio 3).
  const valor = el('input', {
    type: 'number',
    inputmode: 'numeric',
    min: '0',
    max: String(CANTIDAD_MAXIMA),
    step: '1',
    class: 'mas-valor mas-entrada',
    id: 'periodo-cifra',
    'aria-label': 'Cantidad en el periodo',
    autocomplete: 'off',
    oninput: () => escribir(),
    onchange: () => {
      if (cifra !== null) valor.value = String(cifra); // «01» o «2.0» quedan como «1» y «2»
    },
  });
  const unidad = el('div', { class: 'periodo-unidad' });
  const nota = el('p', { class: 'periodo-nota' });
  const menos = el('button', { type: 'button', class: 'mas-paso', 'aria-label': 'Una menos', onclick: () => mover(-1) }, '−');
  const mas = el('button', { type: 'button', class: 'mas-paso', 'aria-label': 'Una más', onclick: () => mover(1) }, '+');
  const bloqueCifra = el('div', { class: 'periodo-bloque' }, el('div', { class: 'mas-fila' }, menos, el('div', { class: 'mas-centro' }, valor, unidad), mas), nota);

  const estimacion = el('div', { class: 'periodo-estimacion', 'aria-live': 'polite' });
  const bloqueHueco = el('div', { class: 'periodo-bloque' }, estimacion);

  // Vacío hasta que falla algo: el aviso de abajo quedaría tapado por la hoja, así que el error se dice dentro de ella.
  const error = el('p', { class: 'hoja-error', role: 'alert' });

  const tramoActual = (ahora) => {
    if (tipo === 'ultimo') return tramoDesdeElUltimo(ultimoTs, ahora);
    if (tipo === 'ayer') return tramoAyer(ahora);
    if (tipo === 'semana') return tramoEstaSemana(ahora);
    if (tipo === 'ultimos') return tramoUltimos(/^\d{1,4}$/.test(entradaN.value.trim()) ? Number(entradaN.value) : NaN, unidadUltimos, ahora);
    return tramoDeFechas(entradaDesde.value, entradaHasta.value, ahora);
  };

  function mover(delta) {
    cifra = Math.min(CANTIDAD_MAXIMA, Math.max(0, (cifra ?? 0) + delta));
    pintar();
  }

  // Lo que hay en el campo, como cifra válida (entero de 0 a CANTIDAD_MAXIMA) o null.
  const leerCifra = () => {
    const texto = String(valor.value).trim();
    if (!/^\d{1,3}$/.test(texto)) return null;
    const n = Number(texto);
    return n <= CANTIDAD_MAXIMA ? n : null;
  };

  // Al escribir no se vuelve a pintar el campo (se perdería el cursor): solo se ajustan unidad, topes de − y + y el error.
  function escribir() {
    cifra = leerCifra();
    error.textContent = '';
    if (cifra !== null) unidad.textContent = `${unidadDe(habito, cifra)} en el periodo`;
    menos.setAttribute('aria-disabled', String(cifra === null || cifra <= 0));
    mas.setAttribute('aria-disabled', String(cifra !== null && cifra >= CANTIDAD_MAXIMA));
  }

  const textoDeLaNota = (t) => {
    if (!t.ok) return NOTA_CIFRA_SIN_TRAMO;
    const n = contarEn(registros, t.desde, t.hasta);
    if (n === 0) return 'Ese periodo no tiene registros: tu cifra cuenta como estimada por ti.';
    return `En ese periodo ya tienes ${contar(habito, n)} ${registradasDe(habito, n)}. Tu cifra se compara con lo registrado en el índice.`;
  };

  const textoDelSolape = (n) =>
    (n === 1 ? 'Ese tramo se solapa con un periodo que ya marcaste.' : `Ese tramo se solapa con ${n} periodos que ya marcaste.`) +
    ' Los periodos no se pisan: elige otro tramo o quita antes el anterior (Yo → Mis registros).';

  function cajaEstimada(t, l) {
    const quedaAlgo = l.max > 0; // si lo registrado ya llega a lo habitual, no se suma nada más
    const rango = entre(l);
    const rangoHabitual = entre(l.habitual);
    return el(
      'div',
      { class: 'estimado-app' },
      el('div', { class: 'estimado-etiqueta' }, 'Estimado por la app'),
      el(
        'div',
        { class: 'estimado-cifra' },
        el('span', { class: 'estimado-grande' }, '≈' + l.central),
        el('span', { class: 'estimado-unidad' }, unidadDe(habito, l.central)),
        rango ? el('span', { class: 'estimado-rango' }, rango) : null
      ),
      l.registradas > 0
        ? el(
            'p',
            {},
            `Ya hay ${contar(habito, l.registradas)} ${registradasDe(habito, l.registradas)} en ese periodo. Lo habitual en esas semanas es ${l.habitual.central}${rangoHabitual ? ` (${rangoHabitual})` : ''}.`,
            ' ',
            quedaAlgo ? 'Esto es lo que estima la app además de lo registrado.' : 'Con lo registrado ya llegas a eso: no se suma nada más.'
          )
        : null,
      el('p', {}, textoDeBase(t, l)),
      el('p', { class: 'estimado-nota' }, NOTA_ESTIMADO)
    );
  }

  const cajaSinEstimar = (t, l) => el('div', { class: 'sin-estimar' }, el('div', { class: 'estimado-etiqueta' }, 'Sin estimar'), el('p', {}, textoSinEstimar(t, l)));

  function pintar() {
    const ahora = Date.now();
    entradaDesde.max = entradaHasta.max = fechaIso(ahora);
    const t = tramoActual(ahora);
    for (const [id, boton] of botonesTramo) boton.setAttribute('aria-pressed', String(id === tipo));
    for (const [id, boton] of botonesModo) boton.setAttribute('aria-pressed', String(id === modo));
    for (const [id, boton] of botonesUnidad) boton.setAttribute('aria-pressed', String(id === unidadUltimos));
    fechas.hidden = tipo !== 'rango';
    bloqueUltimos.hidden = tipo !== 'ultimos';
    pista.textContent = pistaDelTramo(tipo, t, { ahora, ultimoTs });
    const solapados = t.ok ? periodosSolapados(t, periodos).length : 0;
    solape.hidden = solapados === 0;
    solape.textContent = solapados === 0 ? '' : textoDelSolape(solapados);
    bloqueCifra.hidden = modo !== 'cifra';
    bloqueHueco.hidden = modo !== 'hueco';
    error.textContent = '';
    if (modo === 'cifra') {
      if (cifra !== null) {
        valor.value = String(cifra);
        unidad.textContent = `${unidadDe(habito, cifra)} en el periodo`;
      }
      menos.setAttribute('aria-disabled', String(cifra === null || cifra <= 0));
      mas.setAttribute('aria-disabled', String(cifra !== null && cifra >= CANTIDAD_MAXIMA));
      nota.textContent = textoDeLaNota(t);
    } else if (t.ok) {
      const l = lecturaDeHueco(t, registros);
      estimacion.replaceChildren(l.estimado ? cajaEstimada(t, l) : cajaSinEstimar(t, l));
    } else {
      estimacion.replaceChildren();
    }
  }

  function textoDeLoGuardado(t, cantidad) {
    if (cantidad !== null && anterior) return `Guardado: ${contar(habito, cantidad)} en ese periodo. Se verá como una estimación tuya y se comparará con lo que anotes.`;
    if (cantidad !== null) return `Guardado: ${contar(habito, cantidad)} en ese periodo. Si ya había registros, se compara con ellos.`;
    const l = lecturaDeHueco(t, registros);
    if (!l.estimado) return 'Hueco guardado, sin estimar. Se estimará cuando haya histórico.';
    if (l.max === 0) return 'Hueco guardado. Con lo registrado ya llegas a lo habitual: no se suma nada más.';
    const ademas = l.registradas > 0 ? ' además de lo registrado' : '';
    const rango = entre(l);
    return `Hueco guardado. Estimado${ademas}: ≈${l.central}${rango ? ` (${rango})` : ''}.`;
  }

  function deshacer(id) {
    const r = quitarEntrada(id);
    avisar(r.ok ? 'Periodo quitado.' : 'No se ha podido quitar el periodo.');
    if (r.ok && alCambiar) alCambiar();
  }

  function guardar() {
    const ahora = Date.now();
    const t = tramoActual(ahora);
    if (!t.ok) {
      error.textContent = pistaDelTramo(tipo, t, { ahora, ultimoTs });
      return;
    }
    if (modo === 'cifra' && cifra === null) {
      error.textContent = `Escribe una cifra entera de 0 a ${CANTIDAD_MAXIMA}, o usa − y +.`;
      return;
    }
    const cantidad = modo === 'cifra' ? cifra : null;
    const r = guardarPeriodo({ desde: t.desde, hasta: t.hasta, cantidad, ts: ahora, habito });
    if (!r.ok) {
      error.textContent = r.motivo === 'solapa' ? textoDelSolape(r.con.length) : MENSAJE_NO_GUARDADO;
      return;
    }
    hoja.cerrar();
    avisar(textoDeLoGuardado(t, cantidad), 6000, anterior ? undefined : { texto: 'Deshacer', alPulsar: () => deshacer(r.entrada.id) });
    if (alCambiar) alCambiar();
  }

  const tramosVisibles = anterior ? TRAMOS.filter(([id]) => TRAMOS_ANTERIOR.includes(id)) : TRAMOS;
  const elegirTramo = (id) => () => {
    tipo = id;
    pintar();
  };
  const elegirModo = (id) => () => {
    modo = id;
    pintar();
  };

  const contenido = [
    el(
      'div',
      { class: 'hoja-cabecera' },
      el('div', { class: 'hoja-titulo' }, anterior ? 'Un periodo de antes' : 'Marcar un periodo'),
      el(
        'div',
        { class: 'hoja-sub' },
        anterior
          ? 'Cuánto calculas que consumías en un tiempo anterior a usar la app. Es una estimación tuya y se verá como tal.'
          : 'Para un rato en el que no anotaste. Dime cuándo fue y, si lo recuerdas, cuánto.'
      )
    ),
    el(
      'div',
      { class: 'periodo-grupo' },
      el('div', { class: 'hoja-pregunta', id: 'periodo-que' }, '¿Qué periodo?'),
      el('div', { class: 'periodo-opciones', role: 'group', 'aria-labelledby': 'periodo-que' }, tramosVisibles.map(([id, texto]) => opcion(botonesTramo, id, texto, elegirTramo(id)))),
      bloqueUltimos,
      fechas,
      pista,
      solape
    ),
    el(
      'div',
      { class: 'periodo-grupo' },
      el('div', { class: 'hoja-pregunta', id: 'periodo-cuanto' }, anterior ? '¿Cuánto en total en ese periodo?' : '¿Cuánto?'),
      anterior
        ? null
        : el('div', { class: 'periodo-opciones', role: 'group', 'aria-labelledby': 'periodo-cuanto' }, MODOS.map(([id, texto]) => opcion(botonesModo, id, texto, elegirModo(id)))),
      bloqueCifra,
      bloqueHueco
    ),
    error,
    el(
      'div',
      { class: 'hoja-botones' },
      el('button', { type: 'button', class: 'principal', onclick: guardar }, 'Guardar'),
      el('button', { type: 'button', class: 'pildora', onclick: () => hoja.cerrar() }, 'Cancelar')
    ),
  ];
  pintar();
  hoja = abrirHoja({ etiqueta: 'Marcar un periodo', contenido });
}
