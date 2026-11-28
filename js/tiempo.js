// Marea · formato de horas, duraciones y fechas (español de España, hora local del dispositivo).
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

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
