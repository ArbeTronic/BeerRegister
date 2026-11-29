// Pruebas de js/espejo-senales.js: «Tus señales», el índice de autoengaño y la cobertura. Datos inventados, hora de Madrid fijada.
// Los números de cada caso están calculados a mano. Uso: node --test tools/probar_senales.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { animo, cobertura, etiquetaDePeriodo, indice, porDia, porHora } from '../js/espejo-senales.js';
import { mismaHoraHaceSemanas } from '../js/periodos.js';

const local = (a, m, d, h = 0, min = 0) => new Date(a, m - 1, d, h, min).getTime();
let n = 0;
const reg = (ts, extra = {}) => ({ id: 'r' + ++n, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null, ...extra });
const AHORA = local(2026, 11, 25, 21, 30); // miércoles
const BIEN = { ok: true, dias: 20 };
const POCO = { ok: false, dias: 3 };
const NBSP = ' ';

// `veces` registros dentro de la hora `h` (a minutos distintos, para que no coincidan)
const enHora = (h, veces, dia = 10) => Array.from({ length: veces }, (_, i) => reg(local(2026, 11, dia, h, i)));

test('por hora: los picos son lo que llega al 75 % del máximo propio, juntando horas seguidas', () => {
  // 2 a las 9, 7 a las 12, 10 a las 13, 9 a las 14, 9 a las 20, 12 a las 21 y 11 a las 22: el máximo es 12, el umbral 9.
  const regs = [[9, 2], [12, 7], [13, 10], [14, 9], [20, 9], [21, 12], [22, 11]].flatMap(([h, v]) => enHora(h, v));
  const r = porHora(regs, BIEN);
  assert.equal(r.cuentas[13], 10);
  assert.equal(r.cuentas[3], 0);
  assert.deepEqual(r.picos, [13, 14, 20, 21, 22]);
  assert.equal(r.afirma, true); // el texto dice que destacan, así que la pantalla los resalta
  assert.equal(r.texto, 'Registras sobre todo de 13 a 14 h y de 20 a 22 h.');
  assert.equal(r.aria, 'Registros por hora del día. ' + r.texto);
  // Un solo pico, y tres separados
  assert.equal(porHora([...enHora(13, 10), ...enHora(9, 3)], BIEN).texto, 'Registras sobre todo a las 13 h.');
  assert.equal(porHora([...enHora(7, 5), ...enHora(13, 5), ...enHora(20, 5)], BIEN).texto, 'Registras sobre todo a las 7 h, a las 13 h y a las 20 h.');
});

test('por hora: sin 7 días de datos no se afirma nada, y con todas las horas parejas, tampoco', () => {
  assert.equal(porHora(enHora(13, 5), POCO).texto, 'Todavía hay pocos datos para hablar de horas habituales: hacen falta 7 días (llevas 3).');
  assert.equal(porHora(enHora(13, 5), POCO).afirma, false); // hay un pico, pero no se afirma: no se resalta
  const todas = Array.from({ length: 24 }, (_, h) => enHora(h, 1)).flat();
  assert.equal(porHora(todas, BIEN).texto, 'Tus registros se reparten a lo largo del día, sin horas que destaquen.');
  assert.equal(porHora(todas, BIEN).afirma, false);
  assert.equal(porHora([], BIEN).max, 0);
});

test('por día de la semana: lunes primero, porcentajes y los días que destacan', () => {
  // Semana del 16 al 22 de noviembre (lunes a domingo): 8, 9, 10, 14, 21, 24 y 14 registros = 100.
  const cuentas = [8, 9, 10, 14, 21, 24, 14];
  const regs = cuentas.flatMap((v, i) => enHora(9, v, 16 + i));
  const r = porDia(regs, BIEN);
  assert.deepEqual(r.cuentas, cuentas);
  assert.deepEqual(r.porcentajes, [8, 9, 10, 14, 21, 24, 14]);
  assert.deepEqual(r.altos, [4, 5]); // 18 es el umbral (el 75 % de 24): viernes y sábado
  assert.equal(r.afirma, true);
  assert.equal(r.texto, `Porcentaje de tus registros. Viernes y sábado reúnen el 45${NBSP}%.`);
  assert.equal(r.aria, `Porcentaje de registros por día de la semana. Viernes y sábado reúnen el 45${NBSP}%.`); // sin repetir «Porcentaje de tus registros»
  // Un día solo, y tres
  assert.equal(porDia([...enHora(9, 10, 21), ...enHora(9, 2, 16)], BIEN).texto, `Porcentaje de tus registros. El sábado reúne el 83${NBSP}%.`);
  const tres = porDia([...enHora(9, 6, 20), ...enHora(9, 6, 21), ...enHora(9, 6, 22), ...enHora(9, 1, 16)], BIEN);
  assert.equal(tres.texto, `Porcentaje de tus registros. Viernes, sábado y domingo reúnen el 95${NBSP}%.`);
});

test('por día de la semana: con pocos datos o con días parejos no se afirma nada', () => {
  assert.equal(porDia(enHora(9, 3, 20), POCO).texto, 'Porcentaje de tus registros. Todavía hay pocos datos para hablar de días habituales: hacen falta 7 días (llevas 3).');
  assert.equal(porDia(enHora(9, 3, 20), POCO).afirma, false);
  const parejos = Array.from({ length: 7 }, (_, i) => enHora(9, 4, 16 + i)).flat();
  assert.equal(porDia(parejos, BIEN).texto, 'Porcentaje de tus registros. Se reparten de forma pareja entre los días de la semana.');
  assert.equal(porDia(parejos, BIEN).afirma, false);
});

test('ánimo: solo cuentan los registros con ánimo anotado, y se reparten entre ellos', () => {
  const regs = [reg(1, { animo: 'bien' }), reg(2, { animo: 'bien' }), reg(3, { animo: 'tenso' }), reg(4), reg(5, { animo: 'inventado' })];
  const a = animo(regs);
  assert.deepEqual([a.con, a.total], [3, 5]);
  assert.deepEqual(a.filas.map((f) => [f.id, f.cuenta, f.pct]), [['bien', 2, 67], ['normal', 0, 0], ['tenso', 1, 33], ['mal', 0, 0]]);
  assert.equal(a.texto, `Solo cuentan los registros con ánimo anotado (60${NBSP}%).`);
  assert.equal(animo([reg(1), reg(2)]).texto, 'Todavía no hay registros con ánimo anotado.');
  assert.equal(animo([reg(1)]).filas.every((f) => f.pct === 0), true);
});

test('nombre de un periodo: día, rango de días o tramo de horas', () => {
  const t = (...a) => local(2026, ...a);
  assert.equal(etiquetaDePeriodo(t(11, 24), t(11, 25), AHORA), 'Ayer · mar 24 nov');
  assert.equal(etiquetaDePeriodo(t(11, 20), t(11, 21), AHORA), 'vie 20 nov');
  assert.equal(etiquetaDePeriodo(t(11, 16), t(11, 23), AHORA), '16–22 nov');
  assert.equal(etiquetaDePeriodo(t(10, 29), t(11, 5), AHORA), '29 oct – 4 nov');
  assert.equal(etiquetaDePeriodo(t(11, 20, 19, 30), t(11, 20, 21, 30), AHORA), 'vie 20 nov · 19:30–21:30');
  assert.equal(etiquetaDePeriodo(t(11, 23), t(11, 25, 21, 30), AHORA), 'lun 23 nov 00:00 – mié 25 nov 21:30');
});

test('índice: tu cifra frente a lo registrado dentro del periodo; solo los últimos 3 y solo los que ya tenían registros', () => {
  const p = (id, desde, hasta, cantidad) => ({ id, tipo: 'periodo', habito: 'alcohol', ts: AHORA, desde, hasta, cantidad });
  const periodos = [
    p('pe1', local(2026, 11, 20), local(2026, 11, 22), 6), // 6 registros: acertaste
    p('pe2', local(2026, 10, 8), local(2026, 10, 18), 20), // 18 registros: subregistraste (estimaste 2 de más)
    p('pe3', local(2026, 11, 2), local(2026, 11, 3), 1), // 3 registros: subestimaste (te quedaste 2 por debajo)
    p('pe4', local(2026, 11, 10), local(2026, 11, 11), 4), // sin registros: no se compara
    p('pe5', local(2026, 9, 1), local(2026, 9, 2), 2), // el más antiguo: queda fuera de los 3 últimos
    { id: 'hu1', tipo: 'hueco', habito: 'alcohol', ts: AHORA, desde: local(2026, 11, 22, 3), hasta: local(2026, 11, 22, 5), cantidad: null },
  ];
  // (enHora pone los registros en noviembre; los de octubre y septiembre se hacen aparte)
  const regs = [...enHora(9, 3, 20), ...enHora(9, 3, 21), ...enHora(9, 3, 2)];
  regs.push(...Array.from({ length: 18 }, (_, i) => reg(local(2026, 10, 9, 9, i))), ...Array.from({ length: 2 }, (_, i) => reg(local(2026, 9, 1, 9, i))));
  const r = indice(periodos, regs, AHORA);
  assert.deepEqual(r.filas.map((f) => f.id), ['pe1', 'pe3', 'pe2']);
  assert.deepEqual(r.filas.map((f) => f.etiqueta), ['20–21 nov', 'lun 2 nov', '8–17 oct']);
  assert.deepEqual(r.filas.map((f) => [f.estimado, f.registrado, f.chip]), [[6, 6, 'Acertaste'], [1, 3, 'Subestimaste'], [20, 18, 'Subregistraste']]);
  assert.deepEqual(r.filas.map((f) => [f.anchoEstimado, f.anchoRegistrado]), [[100, 100], [33, 100], [100, 90]]);
  assert.equal(r.filas[0].nota, 'Coincide con lo que anotaste en su momento.');
  assert.equal(r.filas[1].nota, 'Te quedaste 2 por debajo de lo que anotaste en su momento.');
  assert.equal(r.filas[2].nota, 'Estimaste 2 por encima de lo que anotaste: puede que falten registros.');
  assert.equal(r.resumen, 'Por debajo de lo registrado: 1 · Por encima: 1 · Coinciden: 1.');
  assert.equal(r.base, 'Basado en tus últimas 3 estimaciones.');
  // Sin periodos comparables no hay filas ni resumen
  const vacio = indice([periodos[3], periodos[5]], regs, AHORA);
  assert.deepEqual([vacio.filas.length, vacio.resumen, vacio.base], [0, '', '']);
  assert.equal(indice([periodos[0]], regs, AHORA).base, 'Basado en tu última estimación.');
});

test('cobertura: días con algún registro o periodo marcado, y qué parte de la cifra la estima la app', () => {
  // 20 días con un registro (27 oct – 15 nov), un periodo el 16 y 17 de noviembre y un hueco el 20: 23 de 30 días.
  const regs = Array.from({ length: 20 }, (_, i) => reg(local(2026, 10, 27 + i, 9)));
  const periodos = [
    { id: 'p1', tipo: 'periodo', habito: 'alcohol', ts: AHORA, desde: local(2026, 11, 16), hasta: local(2026, 11, 18), cantidad: 3 },
    { id: 'h1', tipo: 'hueco', habito: 'alcohol', ts: AHORA, desde: local(2026, 11, 20, 3), hasta: local(2026, 11, 20, 5), cantidad: null },
  ];
  const c = cobertura(regs, periodos, AHORA, 'alcohol');
  assert.deepEqual([c.dias, c.cubiertos, c.pct], [30, 23, 77]);
  assert.equal(c.textoCobertura, 'Días con algún registro o con un periodo marcado. Con más cobertura, el espejo es más fiable.');
  assert.equal(c.pctEstimado, 0); // el hueco no tiene historial con el que estimarlo
  assert.equal(c.textoEstimado, 'Ninguna de las 20 bebidas de los últimos 30 días está estimada por la app.');
  // Con un hueco que sí se estima: 4 miércoles con 2 registros cada uno (21:45 y 21:50) y un hueco hoy de 21:30 a 23:10 (≈2)
  const miercoles = (semanas, h, m) => mismaHoraHaceSemanas(local(2026, 11, 25, h, m), semanas);
  const hist = [1, 2, 3, 4].flatMap((s) => [reg(miercoles(s, 21, 45)), reg(miercoles(s, 21, 50))]);
  const hueco = { id: 'h2', tipo: 'hueco', habito: 'alcohol', ts: AHORA, desde: local(2026, 11, 25, 21, 30), hasta: local(2026, 11, 25, 23, 10), cantidad: null };
  const e = cobertura(hist, [hueco], AHORA, 'alcohol');
  assert.deepEqual([e.dias, e.cubiertos, e.pct], [29, 5, 17]); // desde el primer dato (28 oct): 29 días; cubiertos: 4 miércoles y hoy
  assert.equal(e.textoCobertura, 'Días con algún registro o con un periodo marcado. Con más cobertura, el espejo es más fiable. Se cuentan los 29 días desde tu primer dato.');
  assert.equal(e.pctEstimado, 20);
  assert.equal(e.textoEstimado, 'De las 10 bebidas de los últimos 30 días, ≈2 son estimadas por la app. Cuanto mayor es esta parte, menos fiable es la cifra.');
  // En masculino
  assert.equal(cobertura(hist, [hueco], AHORA, 'tabaco').textoEstimado, 'De los 10 cigarrillos de los últimos 30 días, ≈2 son estimados por la app. Cuanto mayor es esta parte, menos fiable es la cifra.');
  assert.equal(cobertura(regs, [], AHORA, 'tabaco').textoEstimado, 'Ninguno de los 20 cigarrillos de los últimos 30 días está estimado por la app.');
  // Sin nada
  const nada = cobertura([], [], AHORA, 'alcohol');
  assert.deepEqual([nada.dias, nada.pct, nada.pctEstimado], [0, 0, 0]);
  assert.equal(nada.textoEstimado, 'Todavía no hay nada registrado en los últimos 30 días.');
});
