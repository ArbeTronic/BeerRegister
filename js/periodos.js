// Marea · periodos marcados («Un periodo…»): qué tramo elige el usuario y cómo estima la app un «No recuerdo cuánto».
// Son funciones puras (sin DOM ni almacenamiento): reciben registros y devuelven valores. Todo sale de los registros del
// propio usuario, sin umbrales ajenos (principio 4). Los días y las horas del reloj son los del calendario local del dispositivo.
//
// Cómo estima la app (decisiones de diseño del 26 nov, bloque 2b): mismo tramo —mismos días de la semana y mismas horas— en las
// últimas 8 semanas, solo entre las semanas en que hubo registros; valor central = mediana y rango = mínimo–máximo. Solo cuentan
// registros (también los hechos con retraso), nunca otras estimaciones. Con menos de 4 semanas comparables con registros, no estima.
// La estimación no se guarda: se calcula de nuevo con el historial cada vez que se necesita.
import { mediana } from './ritmo.js';
import { diaEnPlural, duracion, fechaLarga, horaConDia } from './tiempo.js';

export const SEMANAS_DE_HISTORIAL = 8;
export const MIN_SEMANAS_CON_REGISTROS = 4;
// «Desde el último» con menos tiempo que este no es un hueco: acabas de registrar.
export const MIN_HUECO_MINUTOS = 15;
// Tope técnico para fechas mal tecleadas (un año en el campo equivocado), no un límite de salud. Diez años: «Los últimos…» admite años (referencia de antes de usar la app).
export const MAX_DIAS_PERIODO = 3660;

const MINUTO_MS = 60000;
const DIA_MS = 86400000;

// ---------- Calendario local
// Medianoche local del día de `ts`, desplazada `dias` días del calendario (el cambio de hora no lo descuadra).
export const inicioDeDia = (ts, dias = 0) => {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias).getTime();
};

// El mismo instante `semanas` semanas antes, con la misma hora del reloj local: un martes a las 21:30 sigue siendo
// martes a las 21:30 aunque entre medias cambie la hora.
export const mismaHoraHaceSemanas = (ts, semanas) => {
  const d = new Date(ts);
  d.setDate(d.getDate() - 7 * semanas);
  return d.getTime();
};

// ---------- Tramos que se pueden elegir. Todos devuelven { ok: true, desde, hasta } (hasta no incluido) o { ok: false, motivo }.
const tramo = (desde, hasta) => (hasta > desde ? { ok: true, desde, hasta } : { ok: false, motivo: 'sin-duracion' });

// Ayer, entero: de las 00:00 de ayer a las 00:00 de hoy.
export const tramoAyer = (ahora) => tramo(inicioDeDia(ahora, -1), inicioDeDia(ahora));

// Esta semana: del lunes a las 00:00 a ahora (la maqueta: «Esta semana, del lunes 23 a hoy»).
export function tramoEstaSemana(ahora) {
  const desdeElLunes = (new Date(ahora).getDay() + 6) % 7;
  return tramo(inicioDeDia(ahora, -desdeElLunes), ahora);
}

// Desde el último registro hasta ahora. Sin registros no hay desde dónde; con menos de MIN_HUECO_MINUTOS, acabas de registrar.
// El tramo empieza un milisegundo después del último registro: el registro es el punto de partida, no parte del hueco.
export function tramoDesdeElUltimo(ultimoTs, ahora) {
  if (!Number.isFinite(ultimoTs)) return { ok: false, motivo: 'sin-registros' };
  if (ahora - ultimoTs < MIN_HUECO_MINUTOS * MINUTO_MS) return { ok: false, motivo: 'acabas-de-registrar' };
  return { ok: true, desde: ultimoTs + 1, hasta: ahora };
}

// «Los últimos…»: n días, semanas, meses o años del calendario, hasta ayer incluido (hoy no cuenta: es lo que la app empieza a registrar).
// Los meses y los años son del calendario («3 meses» desde el 19 dic acaba el 19 sep), no de 30 o 365 días.
export const UNIDADES_ULTIMOS = [
  ['dias', 'Días'],
  ['semanas', 'Semanas'],
  ['meses', 'Meses'],
  ['anios', 'Años'],
];
export function tramoUltimos(n, unidad, ahora) {
  if (!Number.isInteger(n) || n < 1 || !UNIDADES_ULTIMOS.some(([id]) => id === unidad)) return { ok: false, motivo: 'cantidad' };
  const d = new Date(ahora);
  const a = d.getFullYear();
  const m = d.getMonth();
  const dia = d.getDate();
  let desde;
  if (unidad === 'dias') desde = new Date(a, m, dia - n).getTime();
  else if (unidad === 'semanas') desde = new Date(a, m, dia - 7 * n).getTime();
  else {
    // Un día 31 menos 1 mes no existe: se queda en el último día de ese mes, sin saltar al siguiente.
    const mesesAtras = unidad === 'meses' ? n : 12 * n;
    const ultimoDelMes = new Date(a, m - mesesAtras + 1, 0);
    desde = new Date(ultimoDelMes.getFullYear(), ultimoDelMes.getMonth(), Math.min(dia, ultimoDelMes.getDate())).getTime();
  }
  const hasta = inicioDeDia(ahora);
  if (!(desde < hasta)) return { ok: false, motivo: 'cantidad' };
  const dias = Math.round((hasta - desde) / DIA_MS); // el cambio de hora suma o resta una hora: al redondear no cuenta
  if (dias > MAX_DIAS_PERIODO) return { ok: false, motivo: 'demasiado-largo' };
  return { ok: true, desde, hasta };
}

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
function analizarFecha(texto) {
  const m = FECHA.exec(texto || '');
  if (!m) return null;
  const a = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const f = new Date(a, mes - 1, dia);
  // Rechaza lo que el calendario no tiene («2026-02-31») y los años de dos cifras, que Date toma como 19xx.
  if (f.getFullYear() !== a || f.getMonth() !== mes - 1 || f.getDate() !== dia) return null;
  return { a, mes, dia };
}

// «Un rango»: dos fechas «AAAA-MM-DD» (las de dos <input type="date">). Los dos días cuentan enteros; si el último es hoy, hasta ahora.
export function tramoDeFechas(textoDesde, textoHasta, ahora) {
  const d = analizarFecha(textoDesde);
  const h = analizarFecha(textoHasta);
  if (!d || !h) return { ok: false, motivo: 'fechas' };
  const desde = new Date(d.a, d.mes - 1, d.dia).getTime();
  const inicioUltimoDia = new Date(h.a, h.mes - 1, h.dia).getTime();
  const finUltimoDia = new Date(h.a, h.mes - 1, h.dia + 1).getTime();
  if (desde >= ahora || inicioUltimoDia >= ahora) return { ok: false, motivo: 'futuro' };
  if (finUltimoDia <= desde) return { ok: false, motivo: 'al-reves' };
  const dias = Math.round((Date.UTC(h.a, h.mes - 1, h.dia + 1) - Date.UTC(d.a, d.mes - 1, d.dia)) / DIA_MS);
  if (dias > MAX_DIAS_PERIODO) return { ok: false, motivo: 'demasiado-largo' };
  return { ok: true, desde, hasta: Math.min(finUltimoDia, ahora) };
}

// ---------- Estimación de un hueco
// Las semanas anteriores comparables: el mismo tramo, 1, 2… hasta 8 semanas antes. Solo cuentan las que acaban antes de que
// empiece el tramo: un periodo de más de una semana no se compara con trozos de sí mismo.
export function ventanasComparables(t) {
  const ventanas = [];
  for (let semanas = 1; semanas <= SEMANAS_DE_HISTORIAL; semanas++) {
    const v = { semanas, desde: mismaHoraHaceSemanas(t.desde, semanas), hasta: mismaHoraHaceSemanas(t.hasta, semanas) };
    if (v.hasta <= t.desde) ventanas.push(v);
  }
  return ventanas;
}

// Cuántos registros caen en [desde, hasta). Se cuentan todos los que se le pasan: el que llama pasa los del hábito activo.
export const contarEn = (registros, desde, hasta) => registros.filter((r) => r.ts >= desde && r.ts < hasta).length;

// Estimación del total habitual de ese tramo. Sin estimar: { estimado: false, motivo: 'poco-historial' | 'periodo-largo', ... }.
export function estimarTramo(t, registros) {
  const ventanas = ventanasComparables(t);
  const cuentas = ventanas.map((v) => contarEn(registros, v.desde, v.hasta)).filter((n) => n > 0);
  const base = { comparables: ventanas.length, conRegistros: cuentas.length };
  if (ventanas.length < MIN_SEMANAS_CON_REGISTROS) return { ...base, estimado: false, motivo: 'periodo-largo' };
  if (cuentas.length < MIN_SEMANAS_CON_REGISTROS) return { ...base, estimado: false, motivo: 'poco-historial' };
  return { ...base, estimado: true, central: mediana(cuentas), min: Math.min(...cuentas), max: Math.max(...cuentas) };
}

// Lo que se lee de un hueco: lo registrado dentro de él y lo que estima la app para lo que falta. Si ya hay registros dentro
// (por ejemplo, uno anotado más tarde), se restan de lo habitual y nunca baja de 0: así no se cuenta dos veces lo que ya se anotó.
export function lecturaDeHueco(t, registros) {
  const registradas = contarEn(registros, t.desde, t.hasta);
  const base = estimarTramo(t, registros);
  if (!base.estimado) return { ...base, registradas };
  const falta = (n) => Math.max(0, n - registradas);
  return {
    ...base,
    registradas,
    habitual: { central: base.central, min: base.min, max: base.max },
    central: falta(base.central),
    min: falta(base.min),
    max: falta(base.max),
  };
}

// Periodos y huecos ya marcados que comparten tiempo con el tramo (si uno acaba justo donde empieza el otro, no se solapan).
export const periodosSolapados = (t, periodos) => periodos.filter((p) => p.desde < t.hasta && t.desde < p.hasta);

// ---------- Textos (español de España, tuteo)
const cabeEnUnDia = (t) => inicioDeDia(t.desde) === inicioDeDia(t.hasta - 1);

// Lo que dice la pista bajo «¿Qué periodo?» (de la maqueta, con las fechas de verdad).
export function pistaDelTramo(tipo, t, { ahora, ultimoTs }) {
  if (tipo === 'ultimo') {
    if (t.ok) return `Desde tu último registro (${horaConDia(ultimoTs, ahora)}) hasta ahora: ${duracion((ahora - ultimoTs) / MINUTO_MS)}.`;
    return t.motivo === 'sin-registros' ? 'Todavía no hay un último registro. Elige otro periodo.' : 'Acabas de registrar: no hay hueco desde tu último registro.';
  }
  if (tipo === 'ayer') return t.ok ? `Ayer, ${fechaLarga(t.desde)}.` : 'No se puede marcar ayer.';
  if (tipo === 'ultimos') {
    if (t.ok) return `Del ${fechaLarga(t.desde)} al ${fechaLarga(t.hasta - 1)}. Hoy no cuenta.`;
    return t.motivo === 'demasiado-largo' ? `Un periodo puede abarcar hasta ${MAX_DIAS_PERIODO} días (diez años). Si fue más largo, márcalo en varios.` : 'Escribe cuántos días, semanas, meses o años (un número entero desde 1).';
  }
  if (tipo === 'semana') return t.ok ? `Esta semana, del lunes ${new Date(t.desde).getDate()} a hoy.` : 'La semana acaba de empezar. Elige otro periodo.';
  if (!t.ok) {
    return {
      fechas: 'Elige el primer y el último día. Los dos cuentan enteros.',
      'al-reves': 'El último día tiene que ser el mismo que el primero o uno posterior.',
      futuro: 'Un periodo tiene que haber pasado ya: elige días hasta hoy.',
      'demasiado-largo': `Un periodo puede abarcar hasta ${MAX_DIAS_PERIODO} días. Si fue más largo, márcalo en varios.`,
    }[t.motivo];
  }
  const ultimoDia = t.hasta - 1;
  const hastaHoy = inicioDeDia(ultimoDia) === inicioDeDia(ahora);
  if (inicioDeDia(t.desde) === inicioDeDia(ultimoDia)) return hastaHoy ? `Hoy, ${fechaLarga(t.desde)}, hasta ahora.` : `Solo el ${fechaLarga(t.desde)}.`;
  return `Del ${fechaLarga(t.desde)} ${hastaHoy ? 'a hoy' : `al ${fechaLarga(ultimoDia)}`}.`;
}

// En qué se apoya la estimación, con el número real de semanas comparables (la estimación no es mejor que el historial que la sostiene).
export function textoDeBase(t, lectura) {
  const n = lectura.conRegistros;
  const m = lectura.comparables;
  const todas = m === SEMANAS_DE_HISTORIAL;
  if (cabeEnUnDia(t)) return `Mediana de tus ${n} ${diaEnPlural(t.desde)} con registros ${todas ? `de los últimos ${m}` : `de los ${m} comparables`}, a las mismas horas.`;
  return `Mediana de tus ${n} semanas con registros ${todas ? `de las últimas ${m}` : `de las ${m} comparables`}, en los mismos días y a las mismas horas.`;
}

// Por qué un hueco queda «sin estimar» y qué haría falta.
export function textoSinEstimar(t, lectura) {
  const cierre = 'Queda marcado «sin estimar» y no suma.';
  if (lectura.motivo === 'periodo-largo') return `Este periodo es demasiado largo para compararlo con tus semanas anteriores. ${cierre}`;
  const n = lectura.conRegistros;
  const m = lectura.comparables;
  const dia = cabeEnUnDia(t);
  const cuales = dia ? `de tus últimos ${m} ${diaEnPlural(t.desde)}` : `de tus últimas ${m} semanas`;
  let cuantas;
  if (n === 0) cuantas = `${dia ? 'Ninguno' : 'Ninguna'} ${cuales} tiene registros`;
  else cuantas = `Solo ${n} ${cuales} ${n === 1 ? 'tiene' : 'tienen'} registros`;
  return `Todavía no hay histórico para estimar este periodo. ${cuantas} y hacen falta ${MIN_SEMANAS_CON_REGISTROS}. ${cierre} Cuando haya más semanas con registros, la app podrá estimarlo.`;
}
