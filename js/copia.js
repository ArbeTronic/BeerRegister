// Marea · copia de seguridad (Yo → Mis datos): un archivo JSON con todo lo del usuario, que él guarda donde quiera y con el que puede recuperarlo o cambiar de móvil.
// Formato: { app: 'marea-copia', version: 1, creada: «fecha ISO», datos: { «clave de localStorage»: valor, … }, ilegibles?: { «clave»: «texto tal cual» } }.
//  · Lleva los datos del usuario: registros y periodos, ajustes, Rumbo, Apoyo (personas, antojos, espera, métodos, rutinas y lo que elegiste en ellas) y chequeos. No lleva el PIN (es de este móvil y no cifra nada).
//  · El archivo no va cifrado: quien lo tenga puede leerlo. Eso se le dice al usuario donde se guarda y donde se recupera.
//  · Marea no lee las copias de la app anterior («Registro», app «registro-backup»): decisión del usuario, Marea empieza de cero.
//  · Recuperar sustituye lo que hay en el móvil por lo del archivo, solo en las claves de arriba; si algo falla al escribir, todo vuelve a como estaba.
//  · Lo que no se pueda leer no se pierde: va aparte («ilegibles») y al recuperar se guarda aparte, como hace la app con lo ilegible (js/datos.js).
// Si el formato cambia, sube VERSION_COPIA y se sigue leyendo la versión vieja sin tocarla.
import { NOMBRE } from './nombre.js';
import { CLAVES, almacen, conservarIlegible } from './datos.js';
import { diaRelativo, fechaConAnio, fechaIso, hora } from './tiempo.js';

export const FORMATO = 'marea-copia';
export const FORMATO_ANTIGUO = 'registro-backup';
export const VERSION_COPIA = 1;
// Un archivo mayor que esto no se abre siquiera: no puede ser una copia (el almacenamiento del navegador no da para tanto).
export const TAMANO_MAXIMO = 25 * 1024 * 1024;
export const CLAVES_COPIA = [CLAVES.entradas, CLAVES.ajustes, CLAVES.rumbo, CLAVES.apoyo, CLAVES.chequeos];

const esObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// Qué forma tiene cada clave en js/datos.js: los registros y los chequeos son listas; los ajustes, Rumbo (por hábito) y Apoyo, objetos.
const CLAVES_DE_LISTA = [CLAVES.entradas, CLAVES.chequeos];
const tipoDe = (clave) => (CLAVES_DE_LISTA.includes(clave) ? 'lista' : 'objeto');
const tipoCorrecto = (clave, valor) => (tipoDe(clave) === 'lista' ? Array.isArray(valor) : esObjeto(valor));

// El texto guardado como valor de su tipo, o undefined si no se puede leer.
function leerJson(clave, texto) {
  try {
    const valor = JSON.parse(texto);
    return tipoCorrecto(clave, valor) ? valor : undefined;
  } catch {
    return undefined;
  }
}

export const nombreDeArchivo = (ahora) => `marea-copia-${fechaIso(ahora)}.json`;

// «Última copia: hoy, 21:20.» / «ayer, 21:20» / «27 nov 2026, 21:20» / «Todavía no has guardado ninguna copia.»
export function textoDeUltimaCopia(ts, ahora = Date.now()) {
  if (!Number.isFinite(ts)) return 'Todavía no has guardado ninguna copia.';
  const dia = diaRelativo(ts, ahora);
  return `Última copia: ${dia === 'Hoy' || dia === 'Ayer' ? dia.toLowerCase() : fechaConAnio(ts)}, ${hora(ts)}.`;
}

// Lee lo guardado en este móvil y lo deja en un texto. No cambia nada de lo guardado: la hora de «Última copia» la anota quien llama cuando el archivo ya salió.
export function crearCopia(ahora = Date.now()) {
  const a = almacen();
  if (!a) return { ok: false, motivo: 'sin-almacen' };
  const datos = {};
  const ilegibles = {};
  try {
    for (const clave of CLAVES_COPIA) {
      const texto = a.getItem(clave);
      if (texto === null) continue;
      const valor = leerJson(clave, texto);
      if (valor === undefined) ilegibles[clave] = texto;
      else datos[clave] = valor;
    }
  } catch {
    return { ok: false, motivo: 'sin-almacen' };
  }
  // La copia lleva su propia hora como «última copia»: al recuperarla en otro móvil, la fila dice de cuándo es.
  datos[CLAVES.ajustes] = { ...(datos[CLAVES.ajustes] || {}), ultimaCopia: ahora };
  const copia = { app: FORMATO, version: VERSION_COPIA, creada: new Date(ahora).toISOString(), datos };
  if (Object.keys(ilegibles).length) copia.ilegibles = ilegibles;
  return { ok: true, copia, texto: JSON.stringify(copia), nombre: nombreDeArchivo(ahora) };
}

// Mira un texto y dice si es una copia de Marea que se pueda recuperar. No toca nada. Motivos de rechazo:
// 'grande', 'ilegible' (no es JSON), 'antigua' (la app anterior), 'nueva' (de una versión más reciente de Marea) y 'formato' (cualquier otra cosa).
export function leerCopia(texto) {
  if (typeof texto !== 'string') return { ok: false, motivo: 'formato' };
  if (texto.length > TAMANO_MAXIMO) return { ok: false, motivo: 'grande' };
  let c;
  try {
    c = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: 'ilegible' };
  }
  if (!esObjeto(c)) return { ok: false, motivo: 'formato' };
  if (c.app === FORMATO_ANTIGUO) return { ok: false, motivo: 'antigua' };
  if (c.app !== FORMATO) return { ok: false, motivo: 'formato' };
  if (!Number.isInteger(c.version) || c.version < 1) return { ok: false, motivo: 'formato' };
  if (c.version > VERSION_COPIA) return { ok: false, motivo: 'nueva' };
  if (!esObjeto(c.datos)) return { ok: false, motivo: 'formato' };
  // Solo se miran las claves que Marea conoce: de un archivo no entra nada más (ni el PIN, ni otra cosa del origen).
  const datos = {};
  for (const clave of CLAVES_COPIA) {
    if (!Object.hasOwn(c.datos, clave)) continue;
    if (!tipoCorrecto(clave, c.datos[clave])) return { ok: false, motivo: 'formato' };
    datos[clave] = c.datos[clave];
  }
  // Una copia siempre lleva al menos los ajustes (crearCopia los pone): sin ninguna clave conocida no es una copia, y recuperarla vaciaría el móvil.
  if (!Object.keys(datos).length) return { ok: false, motivo: 'formato' };
  const ilegibles = {};
  if (esObjeto(c.ilegibles)) for (const clave of CLAVES_COPIA) if (typeof c.ilegibles[clave] === 'string') ilegibles[clave] = c.ilegibles[clave];
  return { ok: true, datos, ilegibles };
}

// Sustituye lo de este móvil por lo de la copia (ya mirada con leerCopia). Si algo falla al escribir, devuelve todo a como estaba.
// Se escribe primero lo que se hace más pequeño (libera sitio) y después lo que crece: así solo falla si de verdad no cabe, y la vuelta atrás sigue el mismo orden.
export function aplicarCopia({ datos, ilegibles = {} }) {
  const a = almacen();
  if (!a) return { ok: false, motivo: 'no-guardado' };
  const antes = {};
  try {
    for (const clave of CLAVES_COPIA) antes[clave] = a.getItem(clave);
  } catch {
    return { ok: false, motivo: 'no-guardado' };
  }
  const nuevos = {};
  for (const clave of CLAVES_COPIA) nuevos[clave] = Object.hasOwn(datos, clave) ? JSON.stringify(datos[clave]) : null;
  const largo = (texto) => (texto === null ? 0 : texto.length);
  const poner = (clave, texto) => (texto === null ? a.removeItem(clave) : a.setItem(clave, texto));
  try {
    // Lo de ahora que no se podía leer se guarda aparte antes de sustituir: los datos del usuario nunca se limpian solos.
    for (const clave of CLAVES_COPIA) if (antes[clave] !== null && leerJson(clave, antes[clave]) === undefined) conservarIlegible(clave, antes[clave]);
    const ida = [...CLAVES_COPIA].sort((x, y) => largo(nuevos[x]) - largo(antes[x]) - (largo(nuevos[y]) - largo(antes[y])));
    for (const clave of ida) poner(clave, nuevos[clave]);
  } catch {
    // Vuelta atrás: cada clave a su texto de antes. Dos vueltas: lo que no cabe a la primera (porque aún no se ha quitado lo que ocupaba sitio) entra a la segunda.
    let pendientes = [...CLAVES_COPIA];
    for (let vuelta = 0; vuelta < 2 && pendientes.length; vuelta++) {
      pendientes = pendientes.filter((clave) => {
        try {
          poner(clave, antes[clave]);
          return false;
        } catch {
          return true;
        }
      });
    }
    return { ok: false, motivo: 'no-guardado' };
  }
  for (const [clave, texto] of Object.entries(ilegibles)) conservarIlegible(clave, texto);
  return { ok: true };
}

// Todo de una vez: mira el texto y, si es una copia, la recupera.
export function recuperarCopia(texto) {
  const leida = leerCopia(texto);
  return leida.ok ? aplicarCopia(leida) : leida;
}

// Lo que se le dice al usuario cuando una copia no se puede recuperar. Va dentro de la hoja.
export const MENSAJES_RECUPERAR = {
  ilegible: `Ese archivo no se puede leer como copia de ${NOMBRE}. Elige otro.`,
  formato: `Ese archivo no tiene el formato de una copia de ${NOMBRE}. Elige otro.`,
  antigua: 'Ese archivo es una copia de la versión anterior de la app. Esta versión empieza de cero y no la lee.',
  nueva: `Ese archivo es de una versión más nueva de ${NOMBRE}. Actualiza la app y vuelve a probar.`,
  grande: `Ese archivo es demasiado grande para ser una copia de ${NOMBRE}. Elige otro.`,
  'no-guardado': 'No se ha podido recuperar la copia: el navegador no deja a la app guardar datos. Lo que había en este móvil sigue igual.',
  'sin-lectura': 'No se ha podido abrir ese archivo. Lo que había en este móvil sigue igual.',
};
