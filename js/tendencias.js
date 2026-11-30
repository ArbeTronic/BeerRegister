// Marea · tarjetas de tendencia de Hoy: «Cuándo empezaste», «A qué ritmo» y «Cantidad hoy».
// Funciones puras: reciben los registros y la hora, y devuelven lo que dice cada tarjeta.
// Portadas de «Registro» (renderTrendCards) con los textos de la maqueta. Todo se compara con tus propias sesiones anteriores
// (las 7 últimas), sin umbrales ajenos (principio 4). Es un espejo: dice dónde estás respecto a ti, no juzga.
// «flecha» es la forma que se dibuja: arriba (más tarde, más pausado, menos que tu media), abajo (al revés) o plana (como siempre).
import { duracion, unirUnidades } from './tiempo.js';
import { esHuecoDeSueno, horaDelDia, mediana, sesiones, ventanaDeSueno } from './ritmo.js';

export const SESIONES_PREVIAS = 7; // con cuántas sesiones anteriores se compara
const IGUAL_EMPEZAR_MIN = 9; // menos de 9 minutos de diferencia: «como de costumbre»
const IGUAL_RITMO = 0.08; // menos de un 8 % de diferencia: «ritmo habitual»
const HORA_MS = 3600000;

const TARJETAS = [
  { id: 'empezaste', etiqueta: 'Cuándo empezaste' },
  { id: 'ritmo', etiqueta: 'A qué ritmo' },
  { id: 'cantidad', etiqueta: 'Cantidad hoy' },
];
const tarjeta = (i, flecha, texto) => ({ ...TARJETAS[i], flecha, texto });

// La sesión de «hoy» y las anteriores con las que se compara.
// La última sesión solo es la de hoy si no ha habido un sueño desde su último registro; si lo ha habido, hoy aún no hay registros.
export function sesionesDeHoy(registros, ahora = Date.now()) {
  const todas = sesiones(registros);
  const ventana = ventanaDeSueno(registros);
  if (!todas.length) return { actual: [], previas: [], ventana };
  const ultima = todas[todas.length - 1];
  const caducada = esHuecoDeSueno(ultima[ultima.length - 1].ts, ahora, ventana);
  if (caducada) return { actual: [], previas: todas.slice(-SESIONES_PREVIAS), ventana };
  return { actual: ultima, previas: todas.slice(0, -1).slice(-SESIONES_PREVIAS), ventana };
}

// La hora de empezar se mide en un día que empieza donde duerme quien registra (a media ventana de sueño),
// para que las 23:50 y las 00:10 queden a 20 minutos y no a casi 24 horas. «Registro» las separaba.
const horaEnSuDia = (ts, corte) => (((horaDelDia(ts) - corte) % 24) + 24) % 24;

function cuandoEmpezaste(actual, previas, ventana) {
  if (!actual.length) return tarjeta(0, 'plana', 'Sin registros hoy');
  const corte = (ventana.horaInicio + ventana.duracionH / 2) % 24;
  const habitual = mediana(previas.map((s) => horaEnSuDia(s[0].ts, corte)));
  const minutos = Math.round((horaEnSuDia(actual[0].ts, corte) - habitual) * 60);
  if (Math.abs(minutos) < IGUAL_EMPEZAR_MIN) return tarjeta(0, 'plana', 'Como de costumbre');
  const cuanto = unirUnidades(duracion(Math.abs(minutos)));
  return minutos > 0 ? tarjeta(0, 'arriba', `${cuanto} más tarde que de costumbre`) : tarjeta(0, 'abajo', `${cuanto} antes que de costumbre`);
}

// Registros por hora dentro de una sesión (con un mínimo de 15 minutos de duración, para no dividir entre casi cero).
const tasa = (sesion) => sesion.length / Math.max(0.25, (sesion[sesion.length - 1].ts - sesion[0].ts) / HORA_MS);

function aQueRitmo(actual, previas) {
  if (!actual.length) return tarjeta(1, 'plana', 'Sin registros hoy');
  const tasasPrevias = previas.filter((s) => s.length >= 2).map(tasa);
  if (actual.length < 2 || !tasasPrevias.length) return tarjeta(1, 'plana', 'Reuniendo datos');
  const habitual = mediana(tasasPrevias);
  const hoy = tasa(actual);
  if (Math.abs(hoy - habitual) / habitual < IGUAL_RITMO) return tarjeta(1, 'plana', 'Ritmo habitual');
  return hoy < habitual ? tarjeta(1, 'arriba', 'Más pausado que tu media') : tarjeta(1, 'abajo', 'Más rápido que tu media');
}

// «tu media» es, como en «Registro», la mediana de los registros de tus sesiones anteriores.
function cantidadHoy(actual, previas) {
  const cuantos = actual.length;
  const diferencia = cuantos - mediana(previas.map((s) => s.length));
  if (diferencia === 0) return tarjeta(2, 'plana', `${cuantos} · como tu media`);
  return diferencia < 0 ? tarjeta(2, 'arriba', `${cuantos} · ${-diferencia} menos que tu media`) : tarjeta(2, 'abajo', `${cuantos} · ${diferencia} más que tu media`);
}

// Las tres tarjetas, en su orden. Sin ninguna sesión anterior con la que comparar, las tres dicen «Reuniendo datos».
export function tarjetasDeTendencia(registros, ahora = Date.now()) {
  const { actual, previas, ventana } = sesionesDeHoy(registros, ahora);
  if (!previas.length) return TARJETAS.map((_, i) => tarjeta(i, 'plana', 'Reuniendo datos'));
  return [cuandoEmpezaste(actual, previas, ventana), aQueRitmo(actual, previas), cantidadHoy(actual, previas)];
}

// ¿Hay con qué comparar? Con al menos una sesión anterior las tarjetas dicen algo; sin ella, las tres dicen «Reuniendo datos».
export const hayConQueComparar = (registros, ahora = Date.now()) => sesionesDeHoy(registros, ahora).previas.length > 0;
