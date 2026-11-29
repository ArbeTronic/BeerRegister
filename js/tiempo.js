// Marea · formato de horas, duraciones y fechas (español de España, hora local del dispositivo).
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const dos = (n) => String(n).padStart(2, '0');

// «21:05»
export function hora(ts) {
  const d = new Date(ts);
  return dos(d.getHours()) + ':' + dos(d.getMinutes());
}

// «30 min», «1 h», «1 h 05 min». Desde 48 h, en días.
export function duracion(minutos) {
  const m = Math.max(0, Math.floor(minutos));
  if (m >= 48 * 60) return Math.floor(m / 1440) + ' días';
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return r + ' min';
  if (r === 0) return h + ' h';
  return h + ' h ' + dos(r) + ' min';
}

// «mié 25 nov»
export function fechaCorta(ts) {
  const d = new Date(ts);
  return DIAS[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()];
}

// «2026-11-24»: el formato de <input type="date">, en hora local.
export function fechaIso(ts) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
}

// «martes 24 de noviembre»
export function fechaLarga(ts) {
  const d = new Date(ts);
  return DIAS_LARGOS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES_LARGOS[d.getMonth()];
}

// «martes», «sábados»: el día de la semana en plural, para «tus últimos 8 martes» y «tus últimos 8 sábados».
export function diaEnPlural(ts) {
  const dia = DIAS_LARGOS[new Date(ts).getDay()];
  return dia.endsWith('s') ? dia : dia + 's';
}

// «21:05» si es de hoy, «ayer 21:05» si es de ayer y «jue 26 nov 21:05» si es más antiguo (por días del calendario, en hora local).
export function horaConDia(ts, ahora = Date.now()) {
  const d = new Date(ahora);
  const inicioHoy = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const inicioAyer = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1).getTime();
  if (ts >= inicioHoy) return hora(ts);
  if (ts >= inicioAyer) return 'ayer ' + hora(ts);
  return fechaCorta(ts) + ' ' + hora(ts);
}

// Pone espacios duros para que un tiempo no se parta entre líneas: «hace 1 h 30 min», no «hace 1» y «h 30 min».
export const sinSaltos = (texto) => texto.replace(/ /g, '\u00A0');

// Une cada cifra con su unidad («1 h», «10 min», «2 días») y deja partir entre ellas: en una tarjeta estrecha «1 h 10 min» baja en dos líneas,
// pero «10 min» no se parte en «10 mi» y «n».
export const unirUnidades = (texto) => texto.replace(/(\d) (?=(?:h|min|días)(?!\p{L}))/gu, '$1\u00A0');

// «lunes 23 nov»: día de la semana completo y mes abreviado.
export function fechaMedia(ts) {
  const d = new Date(ts);
  return DIAS_LARGOS[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()];
}

// «29 nov 2026»: día, mes abreviado y año (por ejemplo, la primera línea de un resumen).
export function fechaConAnio(ts) {
  const d = new Date(ts);
  return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear();
}

// «Hoy», «Ayer» o «vie 27 nov» (por días del calendario, en hora local): para listas como «Mis antojos».
export function diaRelativo(ts, ahora = Date.now()) {
  const d = new Date(ahora);
  const inicioHoy = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const inicioAyer = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1).getTime();
  if (ts >= inicioHoy) return 'Hoy';
  if (ts >= inicioAyer) return 'Ayer';
  return fechaCorta(ts);
}
