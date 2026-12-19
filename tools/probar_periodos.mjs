// Pruebas de js/periodos.js (tramos que se pueden elegir, estimación de un «No recuerdo cuánto» y sus textos).
// Datos inventados y hora de Madrid fijada. Uso: node --test tools/probar_periodos.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { contar, registradasDe, unidadDe } from '../js/catalogo.js';
import {
  MAX_DIAS_PERIODO,
  MIN_HUECO_MINUTOS,
  contarEn,
  estimarTramo,
  inicioDeDia,
  lecturaDeHueco,
  mismaHoraHaceSemanas,
  periodosSolapados,
  pistaDelTramo,
  textoDeBase,
  textoSinEstimar,
  tramoAyer,
  tramoDesdeElUltimo,
  tramoDeFechas,
  tramoEstaSemana,
  ventanasComparables,
} from '../js/periodos.js';

// Hora local de Madrid (mes 1-12).
const local = (a, m, d, h = 0, min = 0, s = 0, ms = 0) => new Date(a, m - 1, d, h, min, s, ms).getTime();
const HORA = 3600000;
let n = 0;
const reg = (ts, origen = 'exacta') => ({ id: 'r' + ++n, tipo: 'registro', habito: 'alcohol', ts, origen, animo: null });

// «Ahora»: miércoles 25 de noviembre de 2026, 23:10. El horario de verano acabó el domingo 25 de octubre, así que
// los miércoles de hace 1 a 4 semanas son de hora de invierno y los de hace 5 a 8, de verano.
const AHORA = local(2026, 11, 25, 23, 10);
// El tramo que se estima en casi todas las pruebas: de las 21:30 a ahora, un miércoles.
const TRAMO = { ok: true, desde: local(2026, 11, 25, 21, 30), hasta: AHORA };
const miercoles = (semanasAtras, h, min = 0) => mismaHoraHaceSemanas(local(2026, 11, 25, h, min), semanasAtras);
// Un registro a las 21:45 (dentro del tramo) en cada miércoles que se indique, tantos como diga la lista: cuentas[0] es hace 1 semana.
const historial = (cuentas) =>
  cuentas.flatMap((c, i) => Array.from({ length: c }, (_, j) => reg(miercoles(i + 1, 21, 45 + j))));

test('la prueba corre en hora de Madrid, con el cambio de hora de octubre de por medio', () => {
  assert.equal(new Date(AHORA).getTimezoneOffset(), -60);
  assert.equal(new Date(miercoles(8, 21, 45)).getTimezoneOffset(), -120);
  assert.equal(new Date(miercoles(4, 21, 45)).getTimezoneOffset(), -60);
});

test('inicioDeDia y mismaHoraHaceSemanas siguen el reloj local, no las 24 horas', () => {
  assert.equal(inicioDeDia(AHORA), local(2026, 11, 25));
  assert.equal(inicioDeDia(AHORA, -1), local(2026, 11, 24));
  assert.equal(inicioDeDia(AHORA, 7), local(2026, 12, 2));
  // Dos semanas antes del miércoles 4 de noviembre a las 21:30 es el 21 de octubre a las 21:30, aunque haya cambiado la hora.
  assert.equal(mismaHoraHaceSemanas(local(2026, 11, 4, 21, 30), 2), local(2026, 10, 21, 21, 30));
  assert.equal(mismaHoraHaceSemanas(local(2026, 11, 4, 21, 30), 0), local(2026, 11, 4, 21, 30));
  assert.equal(mismaHoraHaceSemanas(local(2026, 3, 30, 10), 1), local(2026, 3, 23, 10)); // con el cambio de marzo
});

test('ayer es el día entero anterior, también el día que cambia la hora', () => {
  assert.deepEqual(tramoAyer(AHORA), { ok: true, desde: local(2026, 11, 24), hasta: local(2026, 11, 25) });
  const a = tramoAyer(local(2026, 10, 26, 10)); // ayer fue domingo 25 de octubre: 25 horas
  assert.equal(a.hasta - a.desde, 25 * HORA);
  const b = tramoAyer(local(2026, 3, 30, 10)); // ayer fue domingo 29 de marzo: 23 horas
  assert.equal(b.hasta - b.desde, 23 * HORA);
  // A las 00:00 en punto, ayer sigue siendo el día que acaba de terminar.
  assert.deepEqual(tramoAyer(local(2026, 11, 25)), { ok: true, desde: local(2026, 11, 24), hasta: local(2026, 11, 25) });
});

test('esta semana va del lunes a ahora, también en domingo y en lunes', () => {
  assert.deepEqual(tramoEstaSemana(AHORA), { ok: true, desde: local(2026, 11, 23), hasta: AHORA });
  const domingo = local(2026, 11, 29, 12);
  assert.deepEqual(tramoEstaSemana(domingo), { ok: true, desde: local(2026, 11, 23), hasta: domingo });
  const lunes = local(2026, 11, 23, 10);
  assert.deepEqual(tramoEstaSemana(lunes), { ok: true, desde: local(2026, 11, 23), hasta: lunes });
  assert.deepEqual(tramoEstaSemana(local(2026, 11, 23)), { ok: false, motivo: 'sin-duracion' }); // el lunes a las 00:00 en punto
});

test('desde el último registro: sin registros, acabas de registrar (menos de 15 min) y el resto', () => {
  assert.deepEqual(tramoDesdeElUltimo(undefined, AHORA), { ok: false, motivo: 'sin-registros' });
  assert.deepEqual(tramoDesdeElUltimo(null, AHORA), { ok: false, motivo: 'sin-registros' });
  assert.equal(MIN_HUECO_MINUTOS, 15);
  assert.deepEqual(tramoDesdeElUltimo(AHORA - 14 * 60000 - 59000, AHORA), { ok: false, motivo: 'acabas-de-registrar' });
  assert.deepEqual(tramoDesdeElUltimo(AHORA, AHORA), { ok: false, motivo: 'acabas-de-registrar' });
  assert.deepEqual(tramoDesdeElUltimo(AHORA + HORA, AHORA), { ok: false, motivo: 'acabas-de-registrar' }); // un registro «del futuro»
  // Empieza un milisegundo después del último registro: el registro es el punto de partida, no parte del hueco.
  assert.deepEqual(tramoDesdeElUltimo(AHORA - 15 * 60000, AHORA), { ok: true, desde: AHORA - 15 * 60000 + 1, hasta: AHORA });
  assert.deepEqual(tramoDesdeElUltimo(local(2026, 11, 25, 21, 30), AHORA), { ok: true, desde: local(2026, 11, 25, 21, 30) + 1, hasta: AHORA });
});

test('el último registro no cuenta dentro del hueco que empieza en él', () => {
  const ultimo = reg(local(2026, 11, 25, 21, 30));
  const registros = [...historial([2, 3, 0, 2, 1, 4, 0, 2]), ultimo];
  const l = lecturaDeHueco(tramoDesdeElUltimo(ultimo.ts, AHORA), registros);
  assert.equal(l.registradas, 0);
  assert.deepEqual([l.estimado, l.central, l.min, l.max], [true, 2, 1, 4]);
  // Uno anotado después (con retraso, por ejemplo) sí cuenta.
  const luego = lecturaDeHueco(tramoDesdeElUltimo(ultimo.ts, AHORA), [...registros, reg(local(2026, 11, 25, 22, 15), 'aproximada')]);
  assert.equal(luego.registradas, 1);
  assert.deepEqual([luego.central, luego.min, luego.max], [1, 0, 3]);
});

test('un rango de dos fechas: los dos días cuentan enteros y, si el último es hoy, hasta ahora', () => {
  assert.deepEqual(tramoDeFechas('2026-11-12', '2026-11-16', AHORA), { ok: true, desde: local(2026, 11, 12), hasta: local(2026, 11, 17) });
  assert.deepEqual(tramoDeFechas('2026-11-24', '2026-11-24', AHORA), { ok: true, desde: local(2026, 11, 24), hasta: local(2026, 11, 25) });
  assert.deepEqual(tramoDeFechas('2026-11-20', '2026-11-25', AHORA), { ok: true, desde: local(2026, 11, 20), hasta: AHORA });
  assert.deepEqual(tramoDeFechas('2026-11-25', '2026-11-25', AHORA), { ok: true, desde: local(2026, 11, 25), hasta: AHORA });
  // Fin de mes y de año.
  assert.deepEqual(tramoDeFechas('2026-10-30', '2026-11-02', AHORA), { ok: true, desde: local(2026, 10, 30), hasta: local(2026, 11, 3) });
  assert.deepEqual(tramoDeFechas('2025-12-31', '2026-01-01', AHORA), { ok: true, desde: local(2025, 12, 31), hasta: local(2026, 1, 2) });
});

test('un rango con fechas que no valen dice por qué', () => {
  for (const [d, h] of [['', ''], [null, '2026-11-20'], ['2026-11-20', undefined], ['2026-13-01', '2026-11-20'], ['2026-02-31', '2026-11-20'], ['26-11-01', '2026-11-20'], ['0026-11-01', '2026-11-20'], ['2026-11-1', '2026-11-20'], ['hoy', 'hoy']]) {
    assert.deepEqual(tramoDeFechas(d, h, AHORA), { ok: false, motivo: 'fechas' }, `${d} ${h}`);
  }
  assert.deepEqual(tramoDeFechas('2026-11-16', '2026-11-12', AHORA), { ok: false, motivo: 'al-reves' });
  assert.deepEqual(tramoDeFechas('2026-11-26', '2026-11-26', AHORA), { ok: false, motivo: 'futuro' });
  assert.deepEqual(tramoDeFechas('2026-11-20', '2026-11-26', AHORA), { ok: false, motivo: 'futuro' });
  assert.deepEqual(tramoDeFechas('2026-11-26', '2026-11-20', AHORA), { ok: false, motivo: 'futuro' });
});

test('un rango no pasa de 3660 días (diez años), contados por el calendario (el cambio de hora no suma ni resta)', () => {
  assert.equal(MAX_DIAS_PERIODO, 3660);
  assert.equal(tramoDeFechas('2016-11-17', '2026-11-24', AHORA).ok, true); // 3660 días, contando los dos extremos
  assert.deepEqual(tramoDeFechas('2016-11-16', '2026-11-24', AHORA), { ok: false, motivo: 'demasiado-largo' }); // 3661
  assert.equal(tramoDeFechas('2026-02-01', '2026-11-24', AHORA).ok, true);
  // Un rango de 366 días que cruza el cambio de hora de otoño dura 366 días + 1 h y sigue valiendo.
  assert.equal(tramoDeFechas('2025-10-26', '2026-10-26', local(2026, 10, 27, 10)).ok, true);
});

test('las ventanas comparables son las 8 semanas anteriores a la misma hora del reloj, aunque cambie la hora', () => {
  const v = ventanasComparables(TRAMO);
  assert.equal(v.length, 8);
  assert.deepEqual(v.map((x) => x.semanas), [1, 2, 3, 4, 5, 6, 7, 8]);
  for (const x of v) {
    const d = new Date(x.desde);
    const h = new Date(x.hasta);
    assert.deepEqual([d.getDay(), d.getHours(), d.getMinutes()], [3, 21, 30], `desde hace ${x.semanas}`);
    assert.deepEqual([h.getDay(), h.getHours(), h.getMinutes()], [3, 23, 10], `hasta hace ${x.semanas}`);
  }
  assert.equal(v[0].desde, local(2026, 11, 18, 21, 30));
  assert.equal(v[7].desde, local(2026, 9, 30, 21, 30)); // hora de verano
});

test('un periodo de más de una semana no se compara con trozos de sí mismo', () => {
  const dias = (d0, d1) => ({ ok: true, desde: local(2026, 11, d0), hasta: local(2026, 11, d1) });
  assert.equal(ventanasComparables(dias(12, 19)).length, 8); // justo una semana: la anterior acaba donde empieza
  assert.equal(ventanasComparables(dias(12, 20)).length, 7); // 8 días: la de hace 1 semana pisaría el periodo
  assert.equal(ventanasComparables(dias(1, 25)).length, 5); // 24 días: desde la de hace 4 semanas (acaba el 28 de oct.)
  const largo = { ok: true, desde: local(2026, 10, 20), hasta: local(2026, 11, 24) }; // 35 días
  assert.deepEqual(ventanasComparables(largo).map((x) => x.semanas), [5, 6, 7, 8]);
  const mas = { ok: true, desde: local(2026, 10, 20), hasta: local(2026, 11, 25) }; // 36 días
  assert.deepEqual(ventanasComparables(mas).map((x) => x.semanas), [6, 7, 8]);
});

test('contarEn: el principio cuenta y el final no', () => {
  const t0 = local(2026, 11, 18, 21, 30);
  const t1 = local(2026, 11, 18, 23, 10);
  const registros = [reg(t0 - 1), reg(t0), reg(t0 + 1), reg(t1 - 1), reg(t1), reg(t1 + 1)];
  assert.equal(contarEn(registros, t0, t1), 3);
  assert.equal(contarEn([], t0, t1), 0);
});

test('estimar: mediana y rango de las semanas con registros; las vacías no cuentan', () => {
  // Hace 1 a 8 semanas: 2, 3, 0, 2, 1, 4, 0, 2 registros. Con consumo: 1, 2, 2, 2, 3, 4 (seis semanas).
  const e = estimarTramo(TRAMO, historial([2, 3, 0, 2, 1, 4, 0, 2]));
  assert.deepEqual(e, { comparables: 8, conRegistros: 6, estimado: true, central: 2, min: 1, max: 4 });
});

test('las semanas sin registros no bajan la estimación', () => {
  const e = estimarTramo(TRAMO, historial([0, 0, 0, 0, 5, 5, 5, 5]));
  assert.deepEqual(e, { comparables: 8, conRegistros: 4, estimado: true, central: 5, min: 5, max: 5 });
});

test('con cantidad par de semanas, la mediana toma el central de arriba, como el resto de la app', () => {
  assert.equal(estimarTramo(TRAMO, historial([1, 2, 3, 4])).central, 3);
  assert.equal(estimarTramo(TRAMO, historial([1, 1, 3, 3, 0, 0, 0, 0])).central, 3);
  assert.equal(estimarTramo(TRAMO, historial([1, 2, 3, 4, 5])).central, 3);
});

test('con menos de 4 semanas con registros no estima, y lo dice', () => {
  const tres = estimarTramo(TRAMO, historial([2, 0, 2, 0, 2, 0, 0, 0]));
  assert.deepEqual(tres, { comparables: 8, conRegistros: 3, estimado: false, motivo: 'poco-historial' });
  assert.equal(estimarTramo(TRAMO, historial([2, 0, 2, 0, 2, 0, 0, 2])).estimado, true);
  assert.deepEqual(estimarTramo(TRAMO, []), { comparables: 8, conRegistros: 0, estimado: false, motivo: 'poco-historial' });
});

test('un periodo muy largo no se estima: no hay con qué compararlo', () => {
  const mas = { ok: true, desde: local(2026, 10, 20), hasta: local(2026, 11, 25) }; // 36 días: 3 semanas comparables
  const registros = Array.from({ length: 8 }, (_, i) => reg(mismaHoraHaceSemanas(local(2026, 10, 21, 12), i + 1)));
  assert.deepEqual(estimarTramo(mas, registros), { comparables: 3, conRegistros: 3, estimado: false, motivo: 'periodo-largo' });
});

test('solo cuentan los registros dentro de la franja: ni un minuto antes ni a la hora de acabar', () => {
  const fuera = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((k) => [reg(miercoles(k, 21, 29)), reg(miercoles(k, 23, 10)), reg(miercoles(k, 12, 0)), reg(mismaHoraHaceSemanas(local(2026, 11, 24, 21, 45), k))]);
  assert.equal(estimarTramo(TRAMO, fuera).conRegistros, 0);
  const justo = [1, 2, 3, 4].flatMap((k) => [reg(miercoles(k, 21, 30)), reg(miercoles(k, 23, 9))]);
  const e = estimarTramo(TRAMO, justo);
  assert.deepEqual([e.estimado, e.central, e.min, e.max], [true, 2, 2, 2]);
});

test('los registros hechos con retraso cuentan igual que los hechos en el momento', () => {
  const registros = [1, 2, 3, 4].map((k) => reg(miercoles(k, 21, 45), k % 2 ? 'aproximada' : 'exacta'));
  assert.deepEqual(estimarTramo(TRAMO, registros), { comparables: 8, conRegistros: 4, estimado: true, central: 1, min: 1, max: 1 });
});

test('lecturaDeHueco: sin registros dentro, es la estimación tal cual', () => {
  const l = lecturaDeHueco(TRAMO, historial([2, 3, 0, 2, 1, 4, 0, 2]));
  assert.equal(l.registradas, 0);
  assert.deepEqual([l.estimado, l.central, l.min, l.max], [true, 2, 1, 4]);
  assert.deepEqual(l.habitual, { central: 2, min: 1, max: 4 });
});

test('lecturaDeHueco: lo ya registrado dentro del hueco se resta de lo habitual, sin pasar de 0', () => {
  const h = historial([2, 3, 0, 2, 1, 4, 0, 2]);
  const una = lecturaDeHueco(TRAMO, [...h, reg(local(2026, 11, 25, 22, 0))]);
  assert.equal(una.registradas, 1);
  assert.deepEqual([una.central, una.min, una.max], [1, 0, 3]);
  assert.deepEqual(una.habitual, { central: 2, min: 1, max: 4 });
  const cinco = lecturaDeHueco(TRAMO, [...h, ...[0, 1, 2, 3, 4].map((i) => reg(local(2026, 11, 25, 22, i)))]);
  assert.equal(cinco.registradas, 5);
  assert.deepEqual([cinco.central, cinco.min, cinco.max], [0, 0, 0]);
  // Lo registrado fuera del hueco no lo toca.
  const fuera = lecturaDeHueco(TRAMO, [...h, reg(local(2026, 11, 25, 21, 29)), reg(AHORA)]);
  assert.equal(fuera.registradas, 0);
  assert.equal(fuera.central, 2);
});

test('lecturaDeHueco sin estimar conserva cuántas hay registradas y por qué no estima', () => {
  const l = lecturaDeHueco(TRAMO, [reg(local(2026, 11, 25, 22, 0))]);
  assert.deepEqual(l, { comparables: 8, conRegistros: 0, estimado: false, motivo: 'poco-historial', registradas: 1 });
});

test('estimar un hueco antiguo usa las semanas anteriores a ese hueco, no a hoy', () => {
  // Un hueco del miércoles 4 de noviembre (21:30–23:10): sus 8 miércoles previos acaban el 9 de septiembre.
  const t = { ok: true, desde: local(2026, 11, 4, 21, 30), hasta: local(2026, 11, 4, 23, 10) };
  const previos = [1, 2, 3, 4].map((k) => reg(mismaHoraHaceSemanas(local(2026, 11, 4, 21, 45), k)));
  const posteriores = [reg(miercoles(1, 21, 45)), reg(miercoles(2, 21, 45)), reg(local(2026, 11, 4, 22, 0))];
  assert.equal(estimarTramo(t, [...previos, ...posteriores]).conRegistros, 4);
  assert.equal(estimarTramo(t, posteriores).conRegistros, 0);
});

test('periodosSolapados: contenidos, parciales y en el borde', () => {
  const p = (desde, hasta, id) => ({ id, tipo: 'hueco', desde, hasta });
  const t = { ok: true, desde: 100, hasta: 200 };
  const lista = [p(0, 100, 'acaba justo donde empieza'), p(200, 300, 'empieza justo donde acaba'), p(50, 150, 'parcial antes'), p(150, 250, 'parcial después'), p(120, 130, 'dentro'), p(0, 500, 'lo contiene'), p(0, 50, 'lejos')];
  assert.deepEqual(periodosSolapados(t, lista).map((x) => x.id), ['parcial antes', 'parcial después', 'dentro', 'lo contiene']);
  assert.deepEqual(periodosSolapados(t, []), []);
});

// ---------- Textos
test('la pista de «Desde el último» dice desde cuándo y cuánto, o por qué no hay hueco', () => {
  const ultimoTs = local(2026, 11, 25, 21, 30);
  const t = tramoDesdeElUltimo(ultimoTs, AHORA);
  assert.equal(pistaDelTramo('ultimo', t, { ahora: AHORA, ultimoTs }), 'Desde tu último registro (21:30) hasta ahora: 1 h 40 min.');
  const ayer = local(2026, 11, 24, 23, 0);
  assert.equal(pistaDelTramo('ultimo', tramoDesdeElUltimo(ayer, AHORA), { ahora: AHORA, ultimoTs: ayer }), 'Desde tu último registro (ayer 23:00) hasta ahora: 24 h 10 min.');
  const viejo = local(2026, 11, 20, 20, 0);
  assert.equal(pistaDelTramo('ultimo', tramoDesdeElUltimo(viejo, AHORA), { ahora: AHORA, ultimoTs: viejo }), 'Desde tu último registro (vie 20 nov 20:00) hasta ahora: 5 días.');
  assert.equal(pistaDelTramo('ultimo', tramoDesdeElUltimo(AHORA - 60000, AHORA), { ahora: AHORA }), 'Acabas de registrar: no hay hueco desde tu último registro.');
  assert.equal(pistaDelTramo('ultimo', tramoDesdeElUltimo(undefined, AHORA), { ahora: AHORA }), 'Todavía no hay un último registro. Elige otro periodo.');
});

test('la pista de ayer, de esta semana y de un rango lleva las fechas de verdad', () => {
  const o = { ahora: AHORA };
  assert.equal(pistaDelTramo('ayer', tramoAyer(AHORA), o), 'Ayer, martes 24 de noviembre.');
  assert.equal(pistaDelTramo('semana', tramoEstaSemana(AHORA), o), 'Esta semana, del lunes 23 a hoy.');
  assert.equal(pistaDelTramo('semana', tramoEstaSemana(local(2026, 11, 23)), o), 'La semana acaba de empezar. Elige otro periodo.');
  assert.equal(pistaDelTramo('rango', tramoDeFechas('2026-11-12', '2026-11-16', AHORA), o), 'Del jueves 12 de noviembre al lunes 16 de noviembre.');
  assert.equal(pistaDelTramo('rango', tramoDeFechas('2026-11-20', '2026-11-25', AHORA), o), 'Del viernes 20 de noviembre a hoy.');
  assert.equal(pistaDelTramo('rango', tramoDeFechas('2026-11-24', '2026-11-24', AHORA), o), 'Solo el martes 24 de noviembre.');
  assert.equal(pistaDelTramo('rango', tramoDeFechas('2026-11-25', '2026-11-25', AHORA), o), 'Hoy, miércoles 25 de noviembre, hasta ahora.');
});

test('la pista de un rango explica cada fallo', () => {
  const o = { ahora: AHORA };
  assert.equal(pistaDelTramo('rango', tramoDeFechas('', '', AHORA), o), 'Elige el primer y el último día. Los dos cuentan enteros.');
  assert.equal(pistaDelTramo('rango', tramoDeFechas('2026-11-16', '2026-11-12', AHORA), o), 'El último día tiene que ser el mismo que el primero o uno posterior.');
  assert.equal(pistaDelTramo('rango', tramoDeFechas('2026-11-26', '2026-11-26', AHORA), o), 'Un periodo tiene que haber pasado ya: elige días hasta hoy.');
  assert.equal(pistaDelTramo('rango', tramoDeFechas('2010-01-01', '2026-11-24', AHORA), o), 'Un periodo puede abarcar hasta 3660 días. Si fue más largo, márcalo en varios.');
});

test('el texto de la base dice cuántas semanas hay de verdad', () => {
  const seis = estimarTramo(TRAMO, historial([2, 3, 0, 2, 1, 4, 0, 2]));
  assert.equal(textoDeBase(TRAMO, seis), 'Mediana de tus 6 miércoles con registros de los últimos 8, a las mismas horas.');
  const sabado = { ok: true, desde: local(2026, 11, 21, 22), hasta: local(2026, 11, 22, 2) };
  assert.equal(textoDeBase(sabado, { conRegistros: 5, comparables: 8 }), 'Mediana de tus 5 semanas con registros de las últimas 8, en los mismos días y a las mismas horas.'); // cruza la medianoche
  const dia = tramoAyer(AHORA);
  assert.equal(textoDeBase(dia, { conRegistros: 7, comparables: 8 }), 'Mediana de tus 7 martes con registros de los últimos 8, a las mismas horas.');
  const semana = tramoEstaSemana(AHORA);
  assert.equal(textoDeBase(semana, { conRegistros: 8, comparables: 8 }), 'Mediana de tus 8 semanas con registros de las últimas 8, en los mismos días y a las mismas horas.');
  const largo = { ok: true, desde: local(2026, 11, 1), hasta: local(2026, 11, 20) };
  assert.equal(textoDeBase(largo, { conRegistros: 4, comparables: 5 }), 'Mediana de tus 4 semanas con registros de las 5 comparables, en los mismos días y a las mismas horas.');
});

test('el texto de «sin estimar» dice cuántas semanas hay y cuántas hacen falta', () => {
  const tres = estimarTramo(TRAMO, historial([2, 0, 2, 0, 2, 0, 0, 0]));
  assert.equal(
    textoSinEstimar(TRAMO, tres),
    'Todavía no hay histórico para estimar este periodo. Solo 3 de tus últimos 8 miércoles tienen registros y hacen falta 4. Queda marcado «sin estimar» y no suma. Cuando haya más semanas con registros, la app podrá estimarlo.'
  );
  const ninguno = estimarTramo(TRAMO, []);
  assert.match(textoSinEstimar(TRAMO, ninguno), /Ninguno de tus últimos 8 miércoles tiene registros y hacen falta 4\./);
  const uno = estimarTramo(TRAMO, historial([1]));
  assert.match(textoSinEstimar(TRAMO, uno), /Solo 1 de tus últimos 8 miércoles tiene registros/);
  const semana = tramoEstaSemana(AHORA);
  assert.match(textoSinEstimar(semana, estimarTramo(semana, [])), /Ninguna de tus últimas 8 semanas tiene registros y hacen falta 4\./);
  assert.match(textoSinEstimar(semana, estimarTramo(semana, historial([1, 1]))), /Solo 2 de tus últimas 8 semanas tienen registros y hacen falta 4\./);
  const mas = { ok: true, desde: local(2026, 10, 20), hasta: local(2026, 11, 25) };
  assert.equal(textoSinEstimar(mas, estimarTramo(mas, [])), 'Este periodo es demasiado largo para compararlo con tus semanas anteriores. Queda marcado «sin estimar» y no suma.');
});

// ---------- Unidades de cada hábito (catalogo.js)
test('las unidades van en singular con 1 y en plural con el resto, también con 0', () => {
  assert.deepEqual([0, 1, 2, 99].map((n) => contar('alcohol', n)), ['0 bebidas', '1 bebida', '2 bebidas', '99 bebidas']);
  assert.deepEqual([1, 3].map((n) => contar('tabaco', n)), ['1 cigarrillo', '3 cigarrillos']);
  assert.deepEqual([1, 3].map((n) => contar('juego', n)), ['1 sesión', '3 sesiones']);
  assert.deepEqual([1, 3].map((n) => unidadDe('otro', n)), ['unidad', 'unidades']);
  assert.equal(unidadDe('algo-raro', 2), 'unidades'); // un hábito que no conoce no rompe nada
});

test('«registradas» concuerda con el hábito y con la cantidad', () => {
  assert.deepEqual([0, 1, 2].map((n) => registradasDe('alcohol', n)), ['registradas', 'registrada', 'registradas']);
  assert.deepEqual([0, 1, 2].map((n) => registradasDe('tabaco', n)), ['registrados', 'registrado', 'registrados']);
  assert.equal(registradasDe('juego', 1), 'registrada');
});

// ---------- «Los últimos…» (días, semanas, meses y años, hasta ayer)
const ahoraU = new Date(2026, 11, 19, 11, 3).getTime(); // 19 dic 2026, 11:03
const diaU = (a, m, d) => new Date(a, m - 1, d).getTime();
test('«Los últimos…»: días y semanas acaban a las 00:00 de hoy', async () => {
  const { tramoUltimos } = await import('../js/periodos.js');
  assert.deepEqual(tramoUltimos(3, 'dias', ahoraU), { ok: true, desde: diaU(2026, 12, 16), hasta: diaU(2026, 12, 19) });
  assert.deepEqual(tramoUltimos(2, 'semanas', ahoraU), { ok: true, desde: diaU(2026, 12, 5), hasta: diaU(2026, 12, 19) });
});
test('«Los últimos…»: meses y años del calendario', async () => {
  const { tramoUltimos } = await import('../js/periodos.js');
  assert.equal(tramoUltimos(3, 'meses', ahoraU).desde, diaU(2026, 9, 19));
  assert.equal(tramoUltimos(14, 'meses', ahoraU).desde, diaU(2025, 10, 19));
  assert.equal(tramoUltimos(2, 'anios', ahoraU).desde, diaU(2024, 12, 19));
});
test('«Los últimos…»: un día 31 menos un mes no salta al mes siguiente', async () => {
  const { tramoUltimos } = await import('../js/periodos.js');
  const treintayuno = new Date(2026, 4, 31, 10).getTime(); // 31 may
  assert.equal(tramoUltimos(1, 'meses', treintayuno).desde, diaU(2026, 4, 30));
  const veintinueve = new Date(2024, 2, 31, 10).getTime(); // 31 mar 2024 (bisiesto)
  assert.equal(tramoUltimos(1, 'meses', veintinueve).desde, diaU(2024, 2, 29));
});
test('«Los últimos…»: cantidades que no valen y tope de diez años', async () => {
  const { tramoUltimos } = await import('../js/periodos.js');
  for (const n of [0, -1, 1.5, NaN, '3']) assert.equal(tramoUltimos(n, 'dias', ahoraU).ok, false, `n=${n}`);
  assert.equal(tramoUltimos(2, 'siglos', ahoraU).ok, false);
  assert.equal(tramoUltimos(10, 'anios', ahoraU).ok, true);
  assert.deepEqual(tramoUltimos(11, 'anios', ahoraU), { ok: false, motivo: 'demasiado-largo' });
});
