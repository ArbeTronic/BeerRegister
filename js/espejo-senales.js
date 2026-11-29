// Marea · Espejo: las cuentas de «Tus señales» (cuándo registras y cómo te sientes), del índice de autoengaño y de la cobertura.
// Funciones puras, como js/espejo.js: reciben registros, periodos y la hora, y devuelven valores y textos. Todo sale de los datos del
// propio usuario (principio 4). Lo que se llama «destacar» es estar a menos de un cuarto del máximo del propio usuario.
import { aportesDeHuecos, dec, etiquetaDia, iniciosDeDias, mayuscula, MIN_DIAS_REFERENCIA, parteDeHuecos, primerDia, suma } from './espejo.js';
import { contarEn, inicioDeDia } from './periodos.js';
import { horaDelDia } from './ritmo.js';
import { ANIMOS_ETIQUETA, registradasDe, unidadDe } from './catalogo.js';
import { fechaCorta, hora } from './tiempo.js';

export const DESTACA_DESDE = 0.75; // un valor destaca si llega al 75 % del máximo del propio usuario
export const FILAS_INDICE = 3;
export const DIAS_COBERTURA = 30;

const PCT = ' %'; // espacio duro: el número y el % no se separan en dos líneas
export const DIAS_SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

// «a», «a y b», «a, b y c»
const unirY = (lista) => (lista.length <= 1 ? lista.join('') : `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}`);
// [13, 14, 20, 21, 22] → [[13, 14], [20, 22]]
export const agrupar = (horas) => {
  const rangos = [];
  for (const h of horas) {
    const ultimo = rangos[rangos.length - 1];
    if (ultimo && ultimo[1] === h - 1) ultimo[1] = h;
    else rangos.push([h, h]);
  }
  return rangos;
};
const destacados = (cuentas) => {
  const max = Math.max(...cuentas);
  return max > 0 ? cuentas.flatMap((c, i) => (c >= max * DESTACA_DESDE ? [i] : [])) : [];
};
const pocosDatos = (que, ref) => `Todavía hay pocos datos para hablar de ${que}: hacen falta ${MIN_DIAS_REFERENCIA} días (llevas ${ref.dias}).`;

// ---------- Tus señales
// Registros por hora del día. ref es el resultado de referencia() (js/espejo.js): sin 7 días de datos se enseñan las barras, pero no se afirma nada.
export function porHora(registros, ref) {
  const cuentas = new Array(24).fill(0);
  for (const r of registros) cuentas[Math.min(23, Math.floor(horaDelDia(r.ts)))] += 1;
  const picos = destacados(cuentas);
  const rangos = agrupar(picos);
  // `afirma`: el texto dice que hay horas que destacan; solo entonces la pantalla las resalta (no se resalta lo que el texto no afirma).
  const afirma = ref.ok && picos.length > 0 && picos.length <= 12;
  let texto;
  if (!ref.ok) texto = pocosDatos('horas habituales', ref);
  else if (!afirma) texto = 'Tus registros se reparten a lo largo del día, sin horas que destaquen.';
  else texto = `Registras sobre todo ${unirY(rangos.map(([a, b]) => (a === b ? `a las ${a} h` : `de ${a} a ${b} h`)))}.`;
  return { cuentas, max: Math.max(...cuentas), picos, afirma, texto, aria: `Registros por hora del día. ${texto}` };
}

// Registros por día de la semana (lunes primero) y su porcentaje.
export function porDia(registros, ref) {
  const cuentas = new Array(7).fill(0);
  for (const r of registros) cuentas[(new Date(r.ts).getDay() + 6) % 7] += 1;
  const total = suma(cuentas);
  const porcentajes = cuentas.map((c) => (total ? Math.round((c / total) * 100) : 0));
  const altos = destacados(cuentas);
  const afirma = ref.ok && altos.length > 0 && altos.length < 7; // como en porHora: solo se resalta lo que el texto afirma
  let texto;
  if (!ref.ok) texto = pocosDatos('días habituales', ref);
  else if (!afirma) texto = 'Se reparten de forma pareja entre los días de la semana.';
  else {
    const parte = Math.round((suma(altos.map((i) => cuentas[i])) / total) * 100);
    texto = altos.length === 1 ? `El ${DIAS_SEMANA[altos[0]]} reúne el ${parte}${PCT}.` : `${mayuscula(unirY(altos.map((i) => DIAS_SEMANA[i])))} reúnen el ${parte}${PCT}.`;
  }
  // Para lectores de pantalla, la descripción de la gráfica ya dice «porcentaje de registros»: no se repite delante de la frase.
  return { cuentas, porcentajes, max: Math.max(...cuentas), altos, afirma, texto: 'Porcentaje de tus registros. ' + texto, aria: `Porcentaje de registros por día de la semana. ${texto}` };
}

// Ánimo anotado al registrar: qué parte de los registros lo tiene y cómo se reparte entre los que sí.
export function animo(registros) {
  const cuentas = Object.fromEntries(Object.keys(ANIMOS_ETIQUETA).map((id) => [id, 0]));
  for (const r of registros) if (typeof r.animo === 'string' && Object.hasOwn(cuentas, r.animo)) cuentas[r.animo] += 1;
  const con = suma(Object.values(cuentas));
  return {
    con,
    total: registros.length,
    filas: Object.keys(cuentas).map((id) => ({ id, etiqueta: ANIMOS_ETIQUETA[id], cuenta: cuentas[id], pct: con ? Math.round((cuentas[id] / con) * 100) : 0 })),
    texto: con ? `Solo cuentan los registros con ánimo anotado (${Math.round((con / registros.length) * 100)}${PCT}).` : 'Todavía no hay registros con ánimo anotado.',
  };
}

// ---------- Índice de autoengaño
// «16–22 nov», «29 oct – 4 nov», «mar 24 nov», «Ayer · mar 24 nov», «vie 20 nov · 19:30–21:30».
export function etiquetaDePeriodo(desde, hasta, ahora) {
  const mediaNoche = (ts) => inicioDeDia(ts) === ts;
  const ultimo = hasta - 1;
  const mismoDia = inicioDeDia(desde) === inicioDeDia(ultimo);
  if (mediaNoche(desde) && mediaNoche(hasta)) {
    if (mismoDia) return (inicioDeDia(ahora, -1) === desde ? 'Ayer · ' : '') + fechaCorta(desde);
    const d1 = new Date(desde);
    const d2 = new Date(ultimo);
    return d1.getMonth() === d2.getMonth() && d1.getFullYear() === d2.getFullYear() ? `${d1.getDate()}–${etiquetaDia(ultimo, true)}` : `${etiquetaDia(desde, true)} – ${etiquetaDia(ultimo, true)}`;
  }
  if (mismoDia) return `${fechaCorta(desde)} · ${hora(desde)}–${hora(hasta)}`;
  return `${fechaCorta(desde)} ${hora(desde)} – ${fechaCorta(ultimo)} ${hora(hasta)}`;
}

// Los últimos periodos en los que diste tu cifra y que ya tenían registros, frente a lo registrado dentro de ellos. Un periodo sin registros
// no se compara: solo cuenta como estimado por ti (así lo dice la hoja «Marcar un periodo»).
export function indice(periodos, registros, ahora) {
  const elegidos = periodos
    .filter((p) => p.tipo === 'periodo')
    .map((p) => ({ p, registrado: contarEn(registros, p.desde, p.hasta) }))
    .filter((c) => c.registrado > 0)
    .sort((a, b) => b.p.hasta - a.p.hasta || b.p.ts - a.p.ts)
    .slice(0, FILAS_INDICE);
  const filas = elegidos.map(({ p, registrado }) => {
    const diff = p.cantidad - registrado;
    const mayor = Math.max(p.cantidad, registrado, 1);
    return {
      id: p.id,
      etiqueta: etiquetaDePeriodo(p.desde, p.hasta, ahora),
      estimado: p.cantidad,
      registrado,
      anchoEstimado: Math.round((p.cantidad / mayor) * 100),
      anchoRegistrado: Math.round((registrado / mayor) * 100),
      veredicto: diff === 0 ? 'acertaste' : diff > 0 ? 'subregistraste' : 'subestimaste',
      chip: diff === 0 ? 'Acertaste' : diff > 0 ? 'Subregistraste' : 'Subestimaste',
      nota: diff === 0 ? 'Coincide con lo que anotaste en su momento.' : diff > 0 ? `Estimaste ${diff} por encima de lo que anotaste: puede que falten registros.` : `Te quedaste ${-diff} por debajo de lo que anotaste en su momento.`,
    };
  });
  const cuenta = (v) => filas.filter((f) => f.veredicto === v).length;
  return {
    filas,
    resumen: filas.length ? `Por debajo de lo registrado: ${cuenta('subestimaste')} · Por encima: ${cuenta('subregistraste')} · Coinciden: ${cuenta('acertaste')}.` : '',
    base: filas.length === 1 ? 'Basado en tu última estimación.' : filas.length ? `Basado en tus últimas ${filas.length} estimaciones.` : '',
  };
}

// ---------- Cobertura de los últimos 30 días
// Qué parte de los días tiene algún registro o algún periodo marcado (se cuentan los días desde el primer dato, con un máximo de 30), y qué
// parte de la cifra de esos 30 días la estima la app. La cifra es la misma que la de «Mes» en la gráfica: registrado más estimado central.
export function cobertura(registros, periodos, ahora, habito) {
  const inicios = iniciosDeDias(ahora, DIAS_COBERTURA);
  const hasta = inicioDeDia(ahora, 1);
  const primerRegistro = registros.length ? primerDia(registros) : null;
  const primerPeriodo = periodos.length ? inicioDeDia(Math.min(...periodos.map((p) => p.desde))) : null;
  const primero = [primerRegistro, primerPeriodo].filter((t) => t !== null);
  const dias = primero.length ? inicios.filter((d) => d >= Math.min(...primero)) : [];
  const cubierto = (d) => {
    const fin = inicioDeDia(d, 1);
    return contarEn(registros, d, fin) > 0 || periodos.some((p) => p.desde < fin && p.hasta > d);
  };
  const cubiertos = dias.filter(cubierto).length;
  const pct = dias.length ? Math.round((cubiertos / dias.length) * 100) : 0;

  const registrado = contarEn(registros, inicios[0], hasta);
  const estimado = parteDeHuecos(aportesDeHuecos(periodos, registros), inicios[0], hasta).central;
  const total = registrado + estimado;
  const pctEstimado = total > 0 ? Math.round((estimado / total) * 100) : 0;
  const masculino = registradasDe(habito, 2).endsWith('os');
  const unidades = unidadDe(habito, 2);
  const estimadas = registradasDe(habito, 2).replace('registrad', 'estimad');
  let textoEstimado;
  if (total <= 0) textoEstimado = 'Todavía no hay nada registrado en los últimos 30 días.';
  else if (estimado > 0) textoEstimado = `De ${masculino ? 'los' : 'las'} ${dec(total)} ${unidades} de los últimos 30 días, ≈${dec(estimado)} son ${estimadas} por la app. Cuanto mayor es esta parte, menos fiable es la cifra.`;
  else textoEstimado = `${masculino ? 'Ninguno' : 'Ninguna'} de ${masculino ? 'los' : 'las'} ${dec(total)} ${unidades} de los últimos 30 días ${masculino ? 'está estimado' : 'está estimada'} por la app.`;
  return {
    dias: dias.length,
    cubiertos,
    pct,
    textoCobertura: 'Días con algún registro o con un periodo marcado. Con más cobertura, el espejo es más fiable.' + (dias.length > 0 && dias.length < DIAS_COBERTURA ? ` Se cuentan los ${dias.length} días desde tu primer dato.` : ''),
    pctEstimado,
    textoEstimado,
  };
}
