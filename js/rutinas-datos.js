// Marea · «Mis rutinas»: las situaciones en las que el usuario suele empezar a registrar (antes de comer, al salir del trabajo…), cada una con
// una franja horaria y una lista de alternativas suyas. Al abrir la app dentro de la franja, o poco antes, Hoy se lo recuerda con su propio dato.
// No hay notificaciones ni nada por su cuenta (principio 6): la app solo mira la hora cuando el usuario la abre. Todo vive en este dispositivo,
// dentro de «marea_apoyo_v1» (así viaja en la copia de seguridad), sin tocar lo que ya guarda js/apoyo-datos.js.
// Las rutinas las pone y las nombra el usuario; la app solo PROPONE franjas a partir de sus registros y él decide (principio 3).
// Las cifras de proponerRutinas (ventana, días mínimos…) son una decisión mía, no de ningún estudio: por validar (principio 4).
import { CLAVES, escribirClave, leerAjustes, leerObjeto, nuevoId, resultado } from './datos.js';

export const MAX_RUTINAS = 6; // por hábito
export const MAX_NOMBRE_RUTINA = 40;
export const MAX_ALTERNATIVAS = 10; // por rutina
export const MAX_ALTERNATIVA = 60;
export const ANTELACIONES = [15, 30, 60]; // minutos antes de la franja en los que ya se recuerda
export const ANTELACION_INICIAL = 30;
export const DIAS_DEL_DATO = 28; // el dato de Hoy («N registros tuyos en esa franja») mira los últimos 28 días
export const DIAS_PROPUESTA = 60;
export const ANCHO_PROPUESTA = 60; // minutos: dos registros cuentan como de la misma rutina si caen en una hora
export const MIN_DIAS_PROPUESTA = 4; // días distintos
export const MIN_REGISTROS_PROPUESTA = 5;
export const MAX_PROPUESTAS = 3;

const DIA_MS = 86400000;
const MIN_MS = 60000;
const esTexto = (v) => typeof v === 'string';
const limpiar = (v, max) => (esTexto(v) && v.trim() ? v.trim().slice(0, max) : null);
const esMinuto = (v) => Number.isInteger(v) && v >= 0 && v < 1440;

// Nombres y alternativas de ejemplo: solo se añaden si el usuario los toca y los puede cambiar o quitar. Son ideas, no tratamientos (principio 7).
export const EJEMPLOS_NOMBRES = {
  alcohol: ['Antes de comer', 'Al salir del trabajo', 'Al llegar a casa', 'Después de cenar', 'Con amigos', 'Por la tarde, sin plan'],
  tabaco: ['Después del café', 'Después de comer', 'En el descanso del trabajo', 'Al salir de casa', 'Con amigos'],
  juego: ['Al terminar el trabajo', 'Cuando cobro', 'Por la noche en la cama', 'En el descanso', 'Cuando me aburro'],
  otro: ['Al llegar a casa', 'Después de comer', 'Por la noche', 'Con otras personas'],
};
export const EJEMPLOS_ALTERNATIVAS = {
  alcohol: ['Comer primero y decidir después', 'Beber un vaso de agua antes', 'Dejarlo para dentro de media hora', 'Tomar otra bebida sin alcohol', 'Salir a caminar diez minutos', 'Cambiar de sitio', 'Escribir o llamar a alguien de confianza'],
  tabaco: ['Beber un vaso de agua', 'Masticar chicle sin azúcar', 'Dejarlo para dentro de diez minutos', 'Salir a caminar un rato', 'Cambiar de sitio', 'Escribir o llamar a alguien de confianza'],
  juego: ['Dejar el móvil en otra habitación', 'Cerrar las aplicaciones de juego', 'Dejarlo para dentro de media hora', 'Salir a caminar un rato', 'Hacer algo con las manos', 'Escribir o llamar a alguien de confianza'],
  otro: ['Beber un vaso de agua', 'Dejarlo para dentro de media hora', 'Salir a caminar un rato', 'Cambiar de sitio', 'Escribir o llamar a alguien de confianza'],
};

function normalizarRutina(r) {
  if (!r || !esTexto(r.id) || !esTexto(r.habito) || !limpiar(r.nombre, MAX_NOMBRE_RUTINA) || !esMinuto(r.desde) || !esMinuto(r.hasta) || r.desde === r.hasta) return null;
  return {
    id: r.id,
    habito: r.habito,
    nombre: limpiar(r.nombre, MAX_NOMBRE_RUTINA),
    desde: r.desde,
    hasta: r.hasta,
    antes: ANTELACIONES.includes(r.antes) ? r.antes : ANTELACION_INICIAL,
    alternativas: (Array.isArray(r.alternativas) ? r.alternativas : []).filter((a) => a && esTexto(a.id) && limpiar(a.texto, MAX_ALTERNATIVA)).map((a) => ({ id: a.id, texto: limpiar(a.texto, MAX_ALTERNATIVA) })).slice(0, MAX_ALTERNATIVAS),
    silencio: Number.isFinite(r.silencio) ? r.silencio : null,
  };
}
const normalizarEleccion = (e) =>
  e && esTexto(e.id) && esTexto(e.rutinaId) && esTexto(e.habito) && Number.isFinite(e.ts) && limpiar(e.alternativa, MAX_ALTERNATIVA) ? { id: e.id, rutinaId: e.rutinaId, habito: e.habito, ts: e.ts, alternativa: limpiar(e.alternativa, MAX_ALTERNATIVA) } : null;

function leer() {
  const crudo = leerObjeto(CLAVES.apoyo);
  return {
    rutinas: (Array.isArray(crudo.rutinas) ? crudo.rutinas : []).map(normalizarRutina).filter(Boolean),
    elecciones: (Array.isArray(crudo.rutinaElecciones) ? crudo.rutinaElecciones : []).map(normalizarEleccion).filter(Boolean).sort((a, b) => b.ts - a.ts),
  };
}

// Se parte siempre de lo guardado tal cual: lo que esta versión no entiende se conserva (también lo de Apoyo).
function cambiar(hacer) {
  const crudo = leerObjeto(CLAVES.apoyo);
  const parcial = hacer(leer());
  return resultado(escribirClave(CLAVES.apoyo, { ...crudo, ...parcial }));
}

// ---------- Tiempo (todo en hora local, en minutos del día)
export const minutoDelDia = (ts) => {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
};
// ¿Cae el minuto dentro de la franja? Vale también si la franja cruza la medianoche (de 22:00 a 01:00).
export const enFranja = (minuto, desde, hasta) => (desde <= hasta ? minuto >= desde && minuto <= hasta : minuto >= desde || minuto <= hasta);
// «13:30» a partir de minutos del día.
export const textoDeMinuto = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// De «13:30» a 810 (o null si no es una hora).
export function minutoDeTexto(texto) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(texto ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}
export const textoDeFranja = (r) => `de ${textoDeMinuto(r.desde)} a ${textoDeMinuto(r.hasta)}`;

// ---------- Lectura y cambios
export const leerRutinas = (habito) => {
  const h = habito || leerAjustes().habito;
  return leer().rutinas.filter((r) => r.habito === h);
};

// Con «id» se cambia una rutina; sin él se añade (hasta MAX_RUTINAS por hábito). La franja y la antelación las pone el usuario.
export function guardarRutina({ id, habito, nombre, desde, hasta, antes = ANTELACION_INICIAL }) {
  const n = limpiar(nombre, MAX_NOMBRE_RUTINA);
  if (!n) throw new RangeError('Falta el nombre de la rutina');
  if (!esMinuto(desde) || !esMinuto(hasta) || desde === hasta) throw new RangeError('La franja no es válida: tiene que haber una hora de inicio y otra de fin distintas');
  if (!ANTELACIONES.includes(antes)) throw new RangeError('La antelación es de 15, 30 o 60 minutos');
  const h = habito || leerAjustes().habito;
  let guardada = null;
  let motivo = null;
  const r = cambiar((a) => {
    const suyas = a.rutinas.filter((x) => x.habito === h);
    const existe = id && suyas.some((x) => x.id === id);
    if (suyas.some((x) => x.id !== id && x.nombre.toLowerCase() === n.toLowerCase())) {
      motivo = 'repetida';
      return {};
    }
    if (!existe && suyas.length >= MAX_RUTINAS) {
      motivo = 'llenas';
      return {};
    }
    const previa = existe ? suyas.find((x) => x.id === id) : null;
    guardada = { id: existe ? id : nuevoId(), habito: h, nombre: n, desde, hasta, antes, alternativas: previa ? previa.alternativas : [], silencio: previa ? previa.silencio : null };
    return { rutinas: existe ? a.rutinas.map((x) => (x.id === id ? guardada : x)) : [...a.rutinas, guardada] };
  });
  return guardada ? { ...r, rutina: guardada } : { ok: r.ok, motivo };
}
// Las elecciones ya hechas se quedan: son registros del usuario y no se borran solas (principio 3).
export const quitarRutina = (id) => cambiar((a) => ({ rutinas: a.rutinas.filter((x) => x.id !== id) }));

export function guardarAlternativa({ rutinaId, texto }) {
  const t = limpiar(texto, MAX_ALTERNATIVA);
  if (!t) throw new RangeError('Falta el texto de la alternativa');
  let alternativa = null;
  let motivo = null;
  const r = cambiar((a) => {
    const rutina = a.rutinas.find((x) => x.id === rutinaId);
    if (!rutina) {
      motivo = 'no-existe';
      return {};
    }
    if (rutina.alternativas.some((x) => x.texto.toLowerCase() === t.toLowerCase())) {
      motivo = 'repetida';
      return {};
    }
    if (rutina.alternativas.length >= MAX_ALTERNATIVAS) {
      motivo = 'llenas';
      return {};
    }
    alternativa = { id: nuevoId(), texto: t };
    return { rutinas: a.rutinas.map((x) => (x.id === rutinaId ? { ...x, alternativas: [...x.alternativas, alternativa] } : x)) };
  });
  return alternativa ? { ...r, alternativa } : { ok: r.ok, motivo };
}
export const quitarAlternativa = ({ rutinaId, id }) => cambiar((a) => ({ rutinas: a.rutinas.map((x) => (x.id === rutinaId ? { ...x, alternativas: x.alternativas.filter((y) => y.id !== id) } : x)) }));

// ---------- Cuándo toca el recordatorio de Hoy
// El principio de la franja menos la antelación: la rutina de 13:00 con 30 min de antelación se recuerda desde las 12:30.
const inicioDeAviso = (r) => (r.desde - r.antes + 1440) % 1440;

// Cuándo empezó la ocasión actual de la rutina (en ms), o null si ahora no toca (ni dentro de la franja ni en la antelación).
export function inicioDeOcasion(r, ahora) {
  const ahoraMin = Math.floor(ahora / MIN_MS);
  const m = minutoDelDia(ahora);
  const desdeAviso = inicioDeAviso(r);
  if (!enFranja(m, desdeAviso, r.hasta)) return null;
  return (ahoraMin - ((m - desdeAviso + 1440) % 1440)) * MIN_MS;
}

// Registros del propio usuario dentro de la franja, en los últimos DIAS_DEL_DATO días: {registros, dias}.
export function datoDeLaFranja(r, registros, ahora) {
  const desde = ahora - DIAS_DEL_DATO * DIA_MS;
  const dentro = registros.filter((x) => x.ts >= desde && x.ts <= ahora && enFranja(minutoDelDia(x.ts), r.desde, r.hasta));
  return { registros: dentro.length, dias: new Set(dentro.map((x) => new Date(x.ts).toDateString())).size };
}

// La rutina que hay que recordar ahora, o null: la primera que toca, que no se ha dejado para luego ni se ha cerrado en esta ocasión, y en la que
// el usuario aún no ha registrado (si ya lo hizo, no se le insiste). Devuelve {rutina, inicio, dato}.
export function rutinaDeHoy({ rutinas, registros, ahora }) {
  for (const r of rutinas) {
    const inicio = inicioDeOcasion(r, ahora);
    if (inicio === null || r.silencio === inicio) continue;
    if (registros.some((x) => x.ts >= inicio && x.ts <= ahora)) continue;
    return { rutina: r, inicio, dato: datoDeLaFranja(r, registros, ahora) };
  }
  return null;
}

// «Ahora no»: no vuelve a salir en esta ocasión, pero sí mañana.
export const silenciarRutina = (id, inicio) => cambiar((a) => ({ rutinas: a.rutinas.map((x) => (x.id === id ? { ...x, silencio: inicio } : x)) }));

// ---------- Lo que eliges
// «Pruebo esto» se anota con el texto (si luego se quita de la lista, la anotación sigue diciendo qué hiciste) y silencia la ocasión.
// Es una nota tuya: no dice si lo cumpliste ni suma nada (principio 2).
export function elegirAlternativa({ rutinaId, texto, ts = Date.now() }) {
  const t = limpiar(texto, MAX_ALTERNATIVA);
  if (!t) throw new RangeError('Falta el texto de la alternativa');
  let hecho = false;
  const r = cambiar((a) => {
    const rutina = a.rutinas.find((x) => x.id === rutinaId);
    if (!rutina) return {};
    hecho = true;
    const inicio = inicioDeOcasion(rutina, ts);
    const crudo = leerObjeto(CLAVES.apoyo);
    const previas = Array.isArray(crudo.rutinaElecciones) ? crudo.rutinaElecciones : [];
    return {
      rutinaElecciones: [{ id: nuevoId(), rutinaId, habito: rutina.habito, ts, alternativa: t }, ...previas],
      rutinas: a.rutinas.map((x) => (x.id === rutinaId ? { ...x, silencio: inicio ?? x.silencio } : x)),
    };
  });
  return hecho ? r : { ok: false, motivo: 'no-existe' };
}
export const leerElecciones = (habito) => {
  const h = habito || leerAjustes().habito;
  return leer().elecciones.filter((e) => e.habito === h);
};
// Cuántas veces anotaste cada alternativa en cada rutina: solo cuenta (sin puntuar, sin recomendar). [{rutinaId, alternativa, veces}]
export function resumenDeElecciones(habito) {
  const por = new Map();
  for (const e of leerElecciones(habito)) {
    const k = e.rutinaId + '\u0000' + e.alternativa;
    const x = por.get(k) || { rutinaId: e.rutinaId, alternativa: e.alternativa, veces: 0 };
    x.veces += 1;
    por.set(k, x);
  }
  return [...por.values()].sort((x, y) => y.veces - x.veces || x.alternativa.localeCompare(y.alternativa, 'es'));
}

// ---------- Franjas que la app propone a partir de los registros del usuario
// Solo registros hechos en el momento (los hechos con retraso no dicen la hora real). Busca, de la más repetida a la menos, franjas de una hora
// en las que hay registros en varios días distintos; el usuario las acepta, las cambia o las ignora. Con pocos datos no propone nada.
const solapan = (a, b) => a.desde <= b.hasta && b.desde <= a.hasta;
export function proponerRutinas(registros, ahora, existentes = []) {
  const desde = ahora - DIAS_PROPUESTA * DIA_MS;
  let puntos = registros
    .filter((x) => x.origen === 'exacta' && x.ts >= desde && x.ts <= ahora)
    .map((x) => ({ m: minutoDelDia(x.ts), dia: new Date(x.ts).toDateString() }));
  const propuestas = [];
  while (propuestas.length < MAX_PROPUESTAS && puntos.length) {
    let mejor = null;
    for (const p of puntos) {
      const dentro = puntos.filter((q) => q.m >= p.m && q.m <= p.m + ANCHO_PROPUESTA);
      const dias = new Set(dentro.map((q) => q.dia)).size;
      if (!mejor || dias > mejor.dias || (dias === mejor.dias && dentro.length > mejor.dentro.length)) mejor = { dias, dentro };
    }
    if (!mejor || mejor.dias < MIN_DIAS_PROPUESTA || mejor.dentro.length < MIN_REGISTROS_PROPUESTA) break;
    const ms = mejor.dentro.map((q) => q.m);
    const franja = { desde: Math.floor(Math.min(...ms) / 5) * 5, hasta: Math.min(1439, Math.ceil(Math.max(...ms) / 5) * 5) };
    if (franja.hasta <= franja.desde) franja.hasta = Math.min(1439, franja.desde + 15);
    if (!existentes.some((e) => solapan(e, franja)) && !propuestas.some((e) => solapan(e, franja))) propuestas.push({ ...franja, dias: mejor.dias, registros: mejor.dentro.length });
    const fuera = new Set(mejor.dentro);
    puntos = puntos.filter((p) => !fuera.has(p));
  }
  return propuestas.sort((a, b) => a.desde - b.desde);
}
