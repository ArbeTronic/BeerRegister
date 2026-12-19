// Marea · capa de datos.
// Todo vive en este dispositivo (localStorage), con claves propias que empiezan por «marea_».
// No lee las claves de «Registro» (registro_*) ni las borra por su cuenta: solo «Borrar todos mis datos» las quita.
// Cada clave lleva su versión (_v1). Si el formato cambia, se crea una clave nueva y se migra leyendo la vieja sin tocarla.
// Los datos del usuario nunca se «limpian» solos: lo que no se puede leer se conserva aparte, y lo que no se entiende se deja como está.

export const PREFIJO = 'marea_';

// Claves de la app anterior («Registro»), una a una y no por prefijo: este origen lo comparten otras páginas.
export const CLAVES_REGISTRO_ANTIGUO = ['registro_entries_v1', 'registro_settings_v1', 'registro_onboarded_v1'];

const CLAVE_ENTRADAS = 'marea_entradas_v1';
const CLAVE_AJUSTES = 'marea_ajustes_v1';
const PREFIJO_ILEGIBLE = 'marea_ilegible_';

export const ANIMOS = ['bien', 'normal', 'tenso', 'mal'];
export const ORIGENES = ['exacta', 'aproximada'];
// Ajustes de serie. «guinos» nace apagado (principio de tono: el humor es opcional y se enciende en Yo). «comunidad» es null hasta que se elige.
// «chequeoDescartado» guarda el día (AAAA-MM-DD) en que se pulsó «Ahora no» en el chequeo de la mañana. «ultimaCopia» es la hora de la última copia guardada.
// «avisoSaludCerrado» pasa a true cuando se pulsa «Entendido» en el «Dato de salud» de Hoy (js/hoy-aviso.js): ya no sale en Hoy, pero el texto sigue en Apoyo.
export const AJUSTES_INICIALES = {
  habito: 'alcohol',
  intencion: 'observar',
  escala: 'n',
  ambiente: 'neutro',
  guinos: false,
  chequeo: false,
  chequeoDescartado: null,
  avisoSaludCerrado: false,
  comunidad: null,
  ultimaCopia: null,
};

// Problemas que han ocurrido en esta sesión, para enseñarlos donde toque.
const avisos = [];
export function avisosDeDatos() {
  return avisos.slice();
}

function almacen() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function nuevoId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

// Si un valor guardado no se puede leer, se guarda una copia del texto original y se sigue con una lista vacía.
function conservarIlegible(clave, texto) {
  const a = almacen();
  if (!a) return;
  const hueco = PREFIJO_ILEGIBLE + clave;
  try {
    const previo = a.getItem(hueco);
    if (previo === texto) return;
    a.setItem(previo === null ? hueco : hueco + '_' + Date.now(), texto);
  } catch {
    // Sin sitio para la copia: el texto original sigue en su clave hasta que algo lo reescriba.
  }
  if (!avisos.some((x) => x.clave === clave)) avisos.push({ tipo: 'ilegible', clave });
}

function leerValor(clave, esperado) {
  const a = almacen();
  if (!a) return null;
  let texto;
  try {
    texto = a.getItem(clave);
  } catch {
    return null;
  }
  if (texto === null) return null;
  let valor;
  try {
    valor = JSON.parse(texto);
  } catch {
    conservarIlegible(clave, texto);
    return null;
  }
  const tipoOk = esperado === 'lista' ? Array.isArray(valor) : !!valor && typeof valor === 'object' && !Array.isArray(valor);
  if (!tipoOk) {
    conservarIlegible(clave, texto);
    return null;
  }
  return valor;
}

function escribir(clave, valor) {
  const a = almacen();
  if (!a) return false;
  try {
    a.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

const leerLista = (clave) => leerValor(clave, 'lista') || [];
const leerObjeto = (clave) => leerValor(clave, 'objeto') || {};

const resultado = (ok, extra) => (ok ? { ok: true, ...extra } : { ok: false, motivo: 'no-guardado' });

// ---------- Entradas (registros, periodos y huecos)
// Para escribir se parte siempre de la lista tal cual está guardada: lo que no se entiende se conserva.
const esEntradaValida = (e) => !!e && typeof e === 'object' && typeof e.id === 'string' && typeof e.tipo === 'string' && Number.isFinite(e.ts);

export function leerEntradas() {
  return leerLista(CLAVE_ENTRADAS)
    .filter(esEntradaValida)
    .map((e) => ({ ...e }))
    .sort((a, b) => a.ts - b.ts);
}

// Registros del hábito indicado (por defecto, el activo), en orden de hora.
export function leerRegistros(habito) {
  const h = habito || leerAjustes().habito;
  return leerEntradas().filter((e) => e.tipo === 'registro' && e.habito === h);
}

// origen: 'exacta' (en el momento) o 'aproximada' (con retraso). animo: uno de ANIMOS o null.
export function guardarRegistro({ ts = Date.now(), origen = 'exacta', animo = null, habito } = {}) {
  if (!Number.isFinite(ts)) throw new RangeError('La hora del registro no es un número');
  if (!ORIGENES.includes(origen)) throw new RangeError('Origen desconocido: ' + origen);
  if (animo !== null && !ANIMOS.includes(animo)) throw new RangeError('Ánimo desconocido: ' + animo);
  const lista = leerLista(CLAVE_ENTRADAS);
  const entrada = { id: nuevoId(), tipo: 'registro', habito: habito || leerAjustes().habito, ts, origen, animo };
  lista.push(entrada);
  return resultado(escribir(CLAVE_ENTRADAS, lista), { entrada: { ...entrada } });
}

export function quitarEntrada(id) {
  const lista = leerLista(CLAVE_ENTRADAS);
  const resto = lista.filter((e) => !(e && e.id === id));
  if (resto.length === lista.length) return { ok: false, motivo: 'no-existe' };
  return resultado(escribir(CLAVE_ENTRADAS, resto));
}

export function ponerAnimo(id, animo) {
  if (animo !== null && !ANIMOS.includes(animo)) throw new RangeError('Ánimo desconocido: ' + animo);
  const lista = leerLista(CLAVE_ENTRADAS);
  const entrada = lista.find((e) => e && e.id === id);
  if (!entrada) return { ok: false, motivo: 'no-existe' };
  entrada.animo = animo;
  return resultado(escribir(CLAVE_ENTRADAS, lista));
}

// ---------- Periodos y huecos («Un periodo…»)
// Un rato en el que no se anotó. «periodo»: el usuario da su cifra (estimado por él). «hueco»: «No recuerdo cuánto», sin cifra;
// la estimación de la app no se guarda: se calcula de nuevo con el historial (js/periodos.js).
// desde (incluido) y hasta (excluido) son marcas de tiempo; ts es el momento en que se marcó. Nada se une, se sustituye ni se quita por su cuenta.
export const CANTIDAD_MAXIMA = 9999; // total de un periodo (un periodo puede durar años); antes 99

const esCantidadValida = (c) => Number.isInteger(c) && c >= 0 && c <= CANTIDAD_MAXIMA;
const esRangoValido = (e) => Number.isFinite(e.desde) && Number.isFinite(e.hasta) && e.hasta > e.desde;
const esPeriodoValido = (e) => (e.tipo === 'periodo' && esRangoValido(e) && esCantidadValida(e.cantidad)) || (e.tipo === 'hueco' && esRangoValido(e) && e.cantidad === null);

// Periodos y huecos del hábito indicado (por defecto, el activo), por orden de comienzo. Lo mal formado no se devuelve, pero se conserva.
export function leerPeriodos(habito) {
  const h = habito || leerAjustes().habito;
  return leerEntradas()
    .filter((e) => e.habito === h && esPeriodoValido(e))
    .sort((a, b) => a.desde - b.desde || a.ts - b.ts);
}

// cantidad: un entero de 0 a CANTIDAD_MAXIMA (periodo) o null (hueco, «No recuerdo cuánto»). Hay que decirlo siempre:
// si faltara, un fallo de la pantalla guardaría un hueco donde el usuario escribió una cifra.
export function guardarPeriodo({ desde, hasta, cantidad, ts = Date.now(), habito } = {}) {
  if (!Number.isFinite(desde) || !Number.isFinite(hasta)) throw new RangeError('El principio y el final del periodo tienen que ser horas');
  if (!Number.isFinite(ts)) throw new RangeError('La hora en que se marca el periodo no es un número');
  if (hasta <= desde) throw new RangeError('El periodo tiene que acabar después de empezar');
  if (hasta > ts) throw new RangeError('Un periodo no puede acabar en el futuro');
  if (cantidad === undefined) throw new RangeError('Falta la cantidad: un entero, o null si no se recuerda');
  if (cantidad !== null && !esCantidadValida(cantidad)) throw new RangeError('La cantidad tiene que ser un entero de 0 a ' + CANTIDAD_MAXIMA);
  const lista = leerLista(CLAVE_ENTRADAS);
  const delHabito = habito || leerAjustes().habito;
  // Los periodos (y los huecos) de un hábito no se pisan (decisión del usuario, 19 dic): si dos cubrieran el mismo rato, no se sabría cuál vale.
  // Uno que acaba justo donde empieza otro no se solapa. Los registros sueltos dentro de un periodo sí se admiten: contrastan con su cifra.
  const con = lista.filter((e) => e && e.habito === delHabito && esPeriodoValido(e) && e.desde < hasta && desde < e.hasta).map((e) => e.id);
  if (con.length) return { ok: false, motivo: 'solapa', con };
  const entrada = { id: nuevoId(), tipo: cantidad === null ? 'hueco' : 'periodo', habito: delHabito, ts, desde, hasta, cantidad };
  lista.push(entrada);
  return resultado(escribir(CLAVE_ENTRADAS, lista), { entrada: { ...entrada } });
}

// ---------- Ajustes
export function leerAjustes() {
  return { ...AJUSTES_INICIALES, ...leerObjeto(CLAVE_AJUSTES) };
}

export function guardarAjustes(parcial) {
  return resultado(escribir(CLAVE_AJUSTES, { ...leerObjeto(CLAVE_AJUSTES), ...parcial }));
}

// ---------- Borrado total («Borrar todos mis datos»)
// Quita solo lo de Marea (prefijo «marea_») y las tres claves de «Registro». Nunca localStorage.clear():
// este origen lo comparten otras páginas del mismo usuario.
export function borrarTodo() {
  const a = almacen();
  if (!a) return { ok: false, borradas: [] };
  const claves = [];
  for (let i = 0; i < a.length; i++) claves.push(a.key(i));
  const mias = claves.filter((k) => typeof k === 'string' && (k.startsWith(PREFIJO) || CLAVES_REGISTRO_ANTIGUO.includes(k)));
  try {
    for (const k of mias) a.removeItem(k);
  } catch {
    return { ok: false, borradas: [] };
  }
  return { ok: true, borradas: mias };
}

// ---------- Herramientas para los módulos de datos de cada pantalla (Rumbo, Apoyo, chequeo, copia de seguridad)
// Cada módulo guarda lo suyo en su propia clave «marea_…_vN» con estas mismas reglas: lo que no se puede leer se conserva aparte.
export const CLAVES = {
  entradas: CLAVE_ENTRADAS,
  ajustes: CLAVE_AJUSTES,
  rumbo: 'marea_rumbo_v1',
  apoyo: 'marea_apoyo_v1',
  chequeos: 'marea_chequeos_v1',
  pin: 'marea_pin_v1',
};
export { leerLista, leerObjeto, escribir as escribirClave, nuevoId, resultado, almacen, conservarIlegible };

// ¿Es la primera vez que se abre la app? Sin ajustes guardados y sin ninguna entrada (registro, periodo ni hueco): nadie ha usado Marea todavía.
// Sin almacenamiento (el navegador no deja guardar) no se pregunta nada: no habría dónde dejar las respuestas y se repetiría en cada apertura.
export function esLaPrimeraVez() {
  const a = almacen();
  if (!a) return false;
  try {
    return a.getItem(CLAVE_AJUSTES) === null && a.getItem(CLAVE_ENTRADAS) === null;
  } catch {
    return false;
  }
}
