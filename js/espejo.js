// Marea · Espejo: las cuentas de las gráficas (Hoy, Semana, Mes y Todo). Funciones puras, como en periodos.js: reciben registros,
// periodos y la hora, y devuelven valores; no tocan el DOM ni el almacenamiento. Todo sale de los datos del propio usuario,
// sin umbrales ajenos (principio 4).
//
// Tres clases de dato, siempre por separado (principio 5):
//   · registrado: los registros (también los hechos con retraso), en azul marino;
//   · estimado por ti: un periodo con tu cifra; banda ámbar. No suma al total (como en la maqueta: se compara en el índice);
//   · estimado por la app: un hueco «No recuerdo cuánto»; suma su valor central al total, marcado como estimado, repartido en
//     proporción al tiempo que cubre. Nunca entra en la media.
// «Tu media» sale de los registros de tus 8 semanas anteriores, hasta ayer, contando los días sin registros. Hacen falta 7 días
// de datos; antes de eso se enseña lo registrado sin comparar. «Tu rango habitual» es la mitad central de esos días (percentiles 25 y 75).
import { contarEn, inicioDeDia, lecturaDeHueco } from './periodos.js';
import { horaDelDia } from './ritmo.js';
import { registradasDe, unidadDe } from './catalogo.js';
import { hora } from './tiempo.js';
import { lineaPonderada } from './recuerdo.js';

export const DIAS_REFERENCIA = 56;
export const MIN_DIAS_REFERENCIA = 7;
export const PUNTOS_TODO = 12;
export const PUNTOS_BASE = 8; // en «Todo», los 8 primeros puntos son la base de «tu media» y los 4 últimos, lo reciente
export const PERIODOS = ['hoy', 'semana', 'mes', 'todo'];

// 2,5 · 3 · 0,4: una decimal como mucho, con coma.
export const dec = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const INICIALES = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
export const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// «30 oct» o, si se pide solo el día, «6».
export const etiquetaDia = (ts, conMes) => {
  const d = new Date(ts);
  return conMes ? `${d.getDate()} ${MESES[d.getMonth()]}` : String(d.getDate());
};

export function percentil(valores, p) {
  const orden = valores.slice().sort((a, b) => a - b);
  if (!orden.length) return 0;
  const pos = (orden.length - 1) * p;
  const i = Math.floor(pos);
  return i + 1 < orden.length ? orden[i] + (orden[i + 1] - orden[i]) * (pos - i) : orden[i];
}

// Escala vertical: sube a un máximo redondo y elige un paso con no más de 5 intervalos. Nunca baja de 5.
export function escalaY(maximo) {
  const meta = Math.max(maximo, 5);
  const paso = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((p) => meta / p <= 5) || 1000;
  return { ymax: Math.ceil(meta / paso) * paso, paso };
}

// ---------- Días y conteos
// Las medianoches locales de los n últimos días; el último es hoy.
export const iniciosDeDias = (ahora, n) => Array.from({ length: n }, (_, i) => inicioDeDia(ahora, i - (n - 1)));
export const conteoDiario = (registros, inicios) => inicios.map((d) => contarEn(registros, d, inicioDeDia(d, 1)));
export const primerDia = (registros) => (registros.length ? inicioDeDia(Math.min(...registros.map((r) => r.ts))) : null);
export const suma = (a) => a.reduce((x, y) => x + y, 0);

// ---------- Tu media y tu rango habitual
// Los días completos desde el primer registro (con un máximo de 8 semanas) hasta ayer. Sin 7 días, { ok: false, dias }.
export function referencia(registros, ahora) {
  const primero = primerDia(registros);
  if (primero === null) return { ok: false, dias: 0 };
  const hoy = inicioDeDia(ahora);
  const inicios = [];
  for (let d = Math.max(primero, inicioDeDia(ahora, -DIAS_REFERENCIA)); d < hoy; d = inicioDeDia(d, 1)) inicios.push(d);
  if (inicios.length < MIN_DIAS_REFERENCIA) return { ok: false, dias: inicios.length };
  const cuentas = conteoDiario(registros, inicios);
  return { ok: true, dias: inicios.length, inicios, cuentas, media: suma(cuentas) / inicios.length, p25: percentil(cuentas, 0.25), p75: percentil(cuentas, 0.75) };
}

// Lo que llevas de media a cada hora del día (acumulado), en los mismos días de referencia. enHora(t) interpola dentro de la hora.
export function acumuladoMedio(registros, ref) {
  if (!ref.ok) return null;
  const porHora = new Array(24).fill(0);
  const primero = ref.inicios[0];
  const fin = inicioDeDia(ref.inicios[ref.inicios.length - 1], 1);
  for (const r of registros) {
    if (r.ts >= primero && r.ts < fin) porHora[Math.min(23, Math.floor(horaDelDia(r.ts)))] += 1;
  }
  const acumulado = [0];
  for (let h = 0; h < 24; h++) acumulado.push(acumulado[h] + porHora[h] / ref.dias);
  return {
    acumulado,
    enHora: (t) => {
      const h = Math.min(23, Math.max(0, Math.floor(t)));
      return acumulado[h] + (porHora[h] / ref.dias) * (Math.min(24, t) - h);
    },
  };
}

// ---------- Lo estimado por la app (huecos) y por ti (periodos)
// Para cada hueco, lo que estima la app (lo que falta, ya sin lo registrado dentro) o «sin estimar».
export function aportesDeHuecos(periodos, registros) {
  return periodos
    .filter((p) => p.tipo === 'hueco')
    .map((p) => {
      const l = lecturaDeHueco({ desde: p.desde, hasta: p.hasta }, registros);
      return l.estimado ? { desde: p.desde, hasta: p.hasta, estimado: true, central: l.central, min: l.min, max: l.max } : { desde: p.desde, hasta: p.hasta, estimado: false };
    });
}

const solape = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

// La parte de los huecos que cae dentro de [desde, hasta): cada estimación se reparte en proporción al tiempo que cubre.
export function parteDeHuecos(aportes, desde, hasta) {
  let central = 0;
  let min = 0;
  let max = 0;
  let sinEstimar = 0;
  for (const h of aportes) {
    const f = solape(h.desde, h.hasta, desde, hasta) / (h.hasta - h.desde);
    if (f <= 0) continue;
    if (!h.estimado) sinEstimar += 1;
    else {
      central += h.central * f;
      min += h.min * f;
      max += h.max * f;
    }
  }
  return { hay: max > 0, central, min, max, sinEstimar };
}

// Estimaciones tuyas: cuántos días del calendario cubre cada periodo con cifra y a cuánto salen por día.
export function estimacionesTuyas(periodos) {
  return periodos
    .filter((p) => p.tipo === 'periodo')
    .map((p) => {
      let dias = 0;
      for (let d = inicioDeDia(p.desde); d <= inicioDeDia(p.hasta - 1); d = inicioDeDia(d, 1)) dias += 1;
      return { desde: p.desde, hasta: p.hasta, cantidad: p.cantidad, dias, porDia: p.cantidad / dias };
    });
}

// ---------- Series
// Semana y Mes: un punto por día (null si es anterior al primer registro). bandas: estimaciones tuyas que tocan esos días (i0 e i1, ambos incluidos), a su nivel por día.
export function serieDiaria(registros, periodos, ahora, n) {
  const inicios = iniciosDeDias(ahora, n);
  const registrado = conteoDiario(registros, inicios);
  const aportes = aportesDeHuecos(periodos, registros);
  const primero = primerDia(registros);
  // Antes del primer registro no hay dato (null): no es un día sin consumo, es un día que la app no conoce (principio 3).
  const dias = inicios.map((inicio, i) => ({ inicio, registrado: primero !== null && inicio >= primero ? registrado[i] : null, ...parteDeHuecos(aportes, inicio, inicioDeDia(inicio, 1)) }));
  const bandas = [];
  for (const e of estimacionesTuyas(periodos)) {
    let i0 = -1;
    let i1 = -1;
    inicios.forEach((d, i) => {
      if (e.desde < inicioDeDia(d, 1) && e.hasta > d) {
        if (i0 < 0) i0 = i;
        i1 = i;
      }
    });
    if (i0 >= 0) bandas.push({ i0, i1, nivel: e.porDia, cantidad: e.cantidad, dias: e.dias });
  }
  return { dias, bandas };
}

// Todo: 12 puntos, uno por semana; cada punto son los 7 días que terminan en esa fecha (el último, hoy). Un punto solo cuenta si
// la semana entera es posterior al primer registro (completa). Las bandas tuyas solo salen para periodos de 7 días o más.
export function serieSemanal(registros, periodos, ahora) {
  const primero = primerDia(registros);
  const aportes = aportesDeHuecos(periodos, registros);
  const puntos = Array.from({ length: PUNTOS_TODO }, (_, i) => {
    const k = PUNTOS_TODO - 1 - i;
    const desde = inicioDeDia(ahora, -6 - 7 * k);
    const hasta = inicioDeDia(ahora, 1 - 7 * k);
    const completa = primero !== null && desde >= primero;
    const base = { desde, hasta, completa };
    if (!completa) return { ...base, registrado: null, hay: false, central: 0, min: 0, max: 0, sinEstimar: 0 };
    return { ...base, registrado: contarEn(registros, desde, hasta), ...parteDeHuecos(aportes, desde, hasta) };
  });
  const bandas = [];
  for (const e of estimacionesTuyas(periodos)) {
    if (e.dias < 7) continue;
    let i0 = -1;
    let i1 = -1;
    puntos.forEach((p, i) => {
      if (p.completa && e.desde < p.hasta && e.hasta > p.desde) {
        if (i0 < 0) i0 = i;
        i1 = i;
      }
    });
    if (i0 >= 0) bandas.push({ i0, i1, nivel: e.porDia * 7, cantidad: e.cantidad, dias: e.dias });
  }
  return { puntos, bandas };
}

// Hoy: escalones de lo registrado, hora a hora, y una rampa por cada hueco que toca hoy (su parte de hoy).
export function serieHoy(registros, periodos, ahora) {
  const t0 = inicioDeDia(ahora);
  const deHoy = registros.filter((r) => r.ts >= t0 && r.ts <= ahora).sort((a, b) => a.ts - b.ts);
  const escalones = deHoy.map((r, i) => ({ h: horaDelDia(r.ts), n: i + 1 }));
  const rampas = [];
  let sinEstimar = 0;
  for (const h of aportesDeHuecos(periodos, registros)) {
    if (h.hasta <= t0 || h.desde >= ahora) continue;
    const desde = Math.max(h.desde, t0);
    const hasta = Math.min(h.hasta, ahora);
    if (!h.estimado) {
      sinEstimar += 1;
      continue;
    }
    const f = (hasta - desde) / (h.hasta - h.desde);
    if (h.max * f <= 0) continue;
    rampas.push({
      h0: horaDelDia(desde),
      h1: horaDelDia(hasta),
      n0: contarEn(registros, t0, desde),
      n1: contarEn(registros, t0, hasta),
      central: h.central * f,
      min: h.min * f,
      max: h.max * f,
    });
  }
  return { escalones, rampas, sinEstimar };
}

// ---------- Textos de la lectura
// «+5 sobre tu media», «Como tu media», «3 menos que tu media». La diferencia se compara redondeada a una decimal.
export function deltaTexto(valor, ref, cola = '') {
  const d = Math.round((valor - ref) * 10) / 10;
  if (d === 0) return 'Como tu media' + cola;
  return (d > 0 ? '+' + dec(d) + ' sobre tu media' : dec(-d) + ' menos que tu media') + cola;
}

// La razón que usan los colores de Hoy (terracota, ámbar, verde): media entre valor. Sin nada registrado, el extremo verde.
export const razonDeColor = (valor, ref) => (valor <= 0 ? 1.6 : ref / valor);

const unidadPlural = (habito, v) => (Math.round(v) === 1 ? unidadDe(habito, 1) : unidadDe(habito, 2));
// «estimadas» o «estimados», según el género del hábito (el mismo que «registradas»).
const estimadasDe = (habito) => registradasDe(habito, 2).replace('registrad', 'estimad');

// Una lectura lista para pintar. cifra, delta y razon son null si todavía no hay con qué comparar (en ese caso, `sin` dice por qué).
function lectura({ habito, etiqueta, valor, unidad, ref, cola = '', sub, parte, sinMedia }) {
  const hayRef = ref !== null && ref !== undefined;
  return {
    etiqueta,
    valor, // la cifra sin redondear, para quien la compara con otra cosa (ambiente del fondo, js/ambiente.js)
    cifra: dec(valor),
    unidad: unidad || unidadPlural(habito, valor),
    delta: hayRef ? deltaTexto(valor, ref, cola) : null,
    razon: hayRef ? razonDeColor(valor, ref) : null,
    sub: hayRef ? sub : sinMedia,
    partes: parte && parte.estimado.max > 0 ? { registradas: `${dec(parte.registradas)} ${registradasDe(habito, parte.registradas)}`, estimadas: `≈${dec(parte.estimado.central)} ${estimadasDe(habito)} por la app${dec(parte.estimado.max) !== dec(parte.estimado.min) ? ` (${dec(parte.estimado.min)}–${dec(parte.estimado.max)})` : ''}` } : null,
    sinEstimar: parte ? parte.sinEstimar : 0,
  };
}

const textoSinMedia = (ref) => `Todavía no hay media para comparar: hacen falta ${MIN_DIAS_REFERENCIA} días con datos${ref && ref.dias > 0 ? ` (llevas ${ref.dias})` : ''}.`;
const NOTA_HUECO = ' Círculo hueco violeta: lo que estima la app donde faltan registros (el rango, en la barra).';

// ---------- El modelo de cada periodo: todo lo que la pantalla necesita para pintar
// entrada: { registros, periodos, ahora, habito }. Devuelve { periodo, titulo, lectura, grafica, leyenda, aria }.
export function modeloDe(periodo, { registros, periodos, ahora, habito }) {
  const ref = referencia(registros, ahora);
  const plural = mayuscula(unidadDe(habito, 2));
  if (periodo === 'hoy') return modeloHoy({ registros, periodos, ahora, habito, ref });
  if (periodo === 'todo') return modeloTodo({ registros, periodos, ahora, habito, plural });
  const n = periodo === 'semana' ? 7 : 30;
  const { dias, bandas } = serieDiaria(registros, periodos, ahora, n);
  const registradas = suma(dias.map((d) => d.registrado || 0));
  const estimado = { central: suma(dias.map((d) => d.central)), min: suma(dias.map((d) => d.min)), max: suma(dias.map((d) => d.max)) };
  const sinEstimar = contarHuecosSinEstimar(periodos, registros, dias[0].inicio, inicioDeDia(ahora, 1));
  const total = registradas + estimado.central;
  const hayRef = ref.ok;
  // Lo que calculabas de antes de empezar a registrar, ponderado con lo que anotas (js/recuerdo.js): una línea violeta, aparte de «tu media».
  const pond = lineaPonderada(registros, periodos, ahora);
  const ymaxVal = Math.max(...dias.map((d) => (d.registrado || 0) + d.max), ...bandas.map((b) => b.nivel), hayRef ? ref.p75 : 0, hayRef ? ref.media : 0, pond.ok ? pond.valor : 0);
  const escala = escalaY(ymaxVal);
  const hayEstimado = estimado.max > 0;
  const etiquetasX = dias.map((d, i) => {
    if (i === n - 1) return { i, texto: 'hoy' };
    if (periodo === 'semana') return { i, texto: INICIALES[new Date(d.inicio).getDay()] };
    if (i % 5 === 0) return { i, texto: etiquetaDia(d.inicio, i === 0 || new Date(d.inicio).getDate() === 1) };
    return null;
  }).filter(Boolean);
  const l = lectura({
    habito,
    etiqueta: periodo === 'semana' ? 'Últimos 7 días' : 'Últimos 30 días',
    valor: total,
    ref: hayRef ? ref.media * n : null,
    sub: hayRef ? (periodo === 'semana' ? `Tu media: ${dec(ref.media)} por día (${dec(ref.media * 7)} por semana). La franja gris es tu rango habitual.` : `Tu media: ${dec(ref.media)} por día (${dec(ref.media * 30)} en 30 días). La franja gris es tu rango habitual.`) + (hayEstimado ? NOTA_HUECO : '') : '',
    sinMedia: textoSinMedia(ref) + (hayEstimado ? NOTA_HUECO : ''),
    parte: { registradas, estimado, sinEstimar },
  });
  if (pond.ok) l.sub = [l.sub, notaPonderada(pond)].filter(Boolean).join(' ');
  return {
    periodo,
    titulo: `${plural} por día · ${periodo === 'semana' ? 'últimos 7 días' : 'últimos 30 días'}`,
    lectura: l,
    grafica: {
      tipo: 'diaria',
      n,
      ...escala,
      puntos: dias.map((d, i) => ({ i, v: d.registrado, e: d.hay ? { central: d.central, min: d.min, max: d.max } : null })),
      media: hayRef ? ref.media : null,
      rango: hayRef ? [ref.p25, ref.p75] : null,
      ponderada: pond.ok ? pond.valor : null,
      bandas,
      etiquetasX,
    },
    leyenda: leyenda({ media: hayRef, bandas: bandas.length > 0, estimado: hayEstimado, ponderada: pond.ok }),
    aria: ariaDe(`${plural} por día · ${periodo === 'semana' ? 'últimos 7 días' : 'últimos 30 días'}`, l, hayEstimado, estimado.central, habito),
    ref,
  };
}

// Cuántos huecos sin estimar tocan [desde, hasta): cada uno cuenta una vez, aunque cruce varios días.
function contarHuecosSinEstimar(periodos, registros, desde, hasta) {
  return aportesDeHuecos(periodos, registros).filter((h) => !h.estimado && h.desde < hasta && h.hasta > desde).length;
}

function modeloTodo({ registros, periodos, ahora, habito, plural }) {
  const { puntos, bandas } = serieSemanal(registros, periodos, ahora);
  const recientes = puntos.slice(PUNTOS_BASE).filter((p) => p.completa);
  const base = puntos.slice(0, PUNTOS_BASE).filter((p) => p.completa);
  const hayRef = base.length > 0;
  const mediaBase = hayRef ? suma(base.map((p) => p.registrado)) / base.length : null;
  const rango = hayRef ? [percentil(base.map((p) => p.registrado), 0.25), percentil(base.map((p) => p.registrado), 0.75)] : null;
  const registradas = recientes.length ? suma(recientes.map((p) => p.registrado)) / recientes.length : 0;
  const estimado = recientes.length ? { central: suma(recientes.map((p) => p.central)) / recientes.length, min: suma(recientes.map((p) => p.min)) / recientes.length, max: suma(recientes.map((p) => p.max)) / recientes.length } : { central: 0, min: 0, max: 0 };
  const hayEstimado = puntos.some((p) => p.completa && p.hay);
  // Los huecos sin estimar que caen en las semanas que se dibujan (las completas): no suman, y se dice.
  const primeraCompleta = puntos.find((p) => p.completa);
  const sinEstimar = primeraCompleta ? contarHuecosSinEstimar(periodos, registros, primeraCompleta.desde, puntos[puntos.length - 1].hasta) : 0;
  const escala = escalaY(Math.max(...puntos.filter((p) => p.completa).map((p) => p.registrado + p.max), ...bandas.map((b) => b.nivel), mediaBase || 0, rango ? rango[1] : 0, 0));
  const etiquetasX = [1, 3, 5, 7, 9, 11].map((i) => ({ i, texto: i === 11 ? 'hoy' : etiquetaDia(puntos[i].hasta - 1, true) }));
  const total = registradas + estimado.central;
  const nRec = recientes.length;
  const nBase = base.length;
  const titulo = `${plural} por semana · últimas 12 semanas`;
  const l = nRec
    ? lectura({
        habito,
        etiqueta: nRec === 1 ? 'Última semana' : `Últimas ${nRec} semanas, por semana`,
        valor: total,
        unidad: `${unidadDe(habito, 2)} por semana`,
        ref: hayRef ? mediaBase : null,
        sub: hayRef ? `Tu media sale de ${nBase === PUNTOS_BASE ? 'tus 8 semanas anteriores' : nBase === 1 ? 'tu semana anterior' : `tus ${nBase} semanas anteriores`}: ${dec(mediaBase)} por semana. Cada punto son los 7 días que terminan en esa fecha.${hayEstimado ? NOTA_HUECO : ''}` : '',
        sinMedia: `Todavía no hay semanas anteriores con las que comparar. Cada punto son los 7 días que terminan en esa fecha.${hayEstimado ? NOTA_HUECO : ''}`,
        parte: { registradas, estimado, sinEstimar },
      })
    : { etiqueta: 'Todavía sin una semana entera', cifra: '–', unidad: '', delta: null, razon: null, sub: 'Cada punto son los 7 días que terminan en esa fecha. El primero aparece cuando hay una semana entera de datos.', partes: null, sinEstimar };
  return {
    periodo: 'todo',
    titulo,
    lectura: l,
    grafica: {
      tipo: 'semanal',
      n: PUNTOS_TODO,
      ...escala,
      puntos: puntos.map((p, i) => ({ i, v: p.completa ? p.registrado : null, e: p.completa && p.hay ? { central: p.central, min: p.min, max: p.max } : null })),
      media: mediaBase,
      rango,
      bandas,
      etiquetasX,
    },
    leyenda: leyenda({ media: hayRef, bandas: bandas.length > 0, estimado: hayEstimado }),
    aria: ariaDe(titulo, l, hayEstimado, estimado.central, habito),
    ref: { ok: hayRef },
  };
}

function modeloHoy({ registros, periodos, ahora, habito, ref }) {
  const { escalones, rampas, sinEstimar } = serieHoy(registros, periodos, ahora);
  const acum = acumuladoMedio(registros, ref);
  const h = horaDelDia(ahora);
  const registradas = escalones.length;
  const estimado = { central: suma(rampas.map((r) => r.central)), min: suma(rampas.map((r) => r.min)), max: suma(rampas.map((r) => r.max)) };
  const total = registradas + estimado.central;
  const refAhora = acum ? acum.enHora(h) : null;
  const hayEstimado = estimado.max > 0;
  const maximo = Math.max(registradas + estimado.max, ...rampas.map((r) => r.n1 + r.max), acum ? acum.acumulado[24] : 0, 0);
  const escala = escalaY(maximo);
  const l = lectura({
    habito,
    etiqueta: `Hasta ahora · ${hora(ahora)}`,
    valor: total,
    unidad: `${unidadPlural(habito, total)} hoy`,
    ref: refAhora,
    cola: ' a esta hora',
    sub: refAhora === null ? '' : `Tu media a esta hora: ${dec(refAhora)}.${hayEstimado ? NOTA_HUECO : ''}`,
    sinMedia: textoSinMedia(ref) + (hayEstimado ? NOTA_HUECO : ''),
    parte: { registradas, estimado, sinEstimar },
  });
  const titulo = 'Acumulado de hoy, hora a hora';
  return {
    periodo: 'hoy',
    titulo,
    lectura: l,
    grafica: {
      tipo: 'hoy',
      ...escala,
      escalones,
      rampas,
      ahora: h,
      media: acum ? acum.acumulado : null,
    },
    leyenda: [
      { clave: 'hoy', texto: 'Lo de hoy' },
      ...(acum ? [{ clave: 'media-hora', texto: 'Tu media a cada hora' }] : []),
      { clave: 'ahora', texto: 'Ahora' },
      ...(hayEstimado ? [{ clave: 'app', texto: 'Estimado por la app' }] : []),
    ],
    aria: ariaDe(titulo, l, hayEstimado, estimado.central, habito),
    ref,
  };
}

const notaPonderada = (pond) => `Línea violeta: lo que calculabas de antes (${dec(pond.recuerdo)} por día) y lo que anotas, ponderados: ${pond.texto}. La calcula la app.`;

function leyenda({ media, bandas, estimado, ponderada = false }) {
  return [
    { clave: 'registrado', texto: 'Registrado en el momento' },
    ...(bandas ? [{ clave: 'tuyo', texto: 'Estimado por ti' }] : []),
    ...(estimado ? [{ clave: 'app', texto: 'Estimado por la app' }] : []),
    ...(media ? [{ clave: 'media', texto: 'Tu media' }, { clave: 'rango', texto: 'Tu rango habitual' }] : []),
    ...(ponderada ? [{ clave: 'ponderada', texto: 'Recuerdo y registro, ponderados' }] : []),
  ];
}

function ariaDe(titulo, l, hayEstimado, central, habito) {
  return `${titulo}. ${l.etiqueta}: ${l.cifra} ${l.unidad}.${l.delta ? ' ' + l.delta + '.' : ''}${hayEstimado ? ` Incluye ≈${dec(central)} ${estimadasDe(habito)} por la app.` : ''}`;
}
