// Pruebas de js/espejo.js (las cuentas de Espejo: tu media, tu rango habitual, series por día y por semana, huecos y textos).
// Datos inventados y hora de Madrid fijada. Uso: node --test tools/probar_espejo.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_DIAS_REFERENCIA,
  acumuladoMedio,
  aportesDeHuecos,
  conteoDiario,
  dec,
  deltaTexto,
  escalaY,
  estimacionesTuyas,
  iniciosDeDias,
  modeloDe,
  parteDeHuecos,
  percentil,
  razonDeColor,
  referencia,
  serieDiaria,
  serieHoy,
  serieSemanal,
} from '../js/espejo.js';
import { mismaHoraHaceSemanas } from '../js/periodos.js';

const local = (a, m, d, h = 0, min = 0) => new Date(a, m - 1, d, h, min).getTime();
let n = 0;
const reg = (ts) => ({ id: 'r' + ++n, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null });
// «Ahora»: miércoles 25 de noviembre de 2026, 23:10.
const AHORA = local(2026, 11, 25, 23, 10);
const entrada = (registros, periodos = []) => ({ registros: registros.slice().sort((a, b) => a.ts - b.ts), periodos, ahora: AHORA, habito: 'alcohol' });
// `veces` registros a las 13:30 y a las 21:15 de cada día de [desde, hasta] (día y mes de noviembre), con los de cada día que se pidan.
const diaConRegistros = (d, hs) => hs.map(([h, m]) => reg(local(2026, 11, d, h, m)));
// 2 registros cada día entre dos fechas (inclusive), 1 a las 13:30 y 1 a las 21:15.
const dosAlDia = (m0, d0, m1, d1) => {
  const salida = [];
  for (let d = new Date(2026, m0 - 1, d0); d <= new Date(2026, m1 - 1, d1); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    salida.push(reg(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 13, 30).getTime()), reg(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 21, 15).getTime()));
  }
  return salida;
};
// Un hueco de 21:30 a ahora (miércoles) estimable: 4 miércoles anteriores con 2 registros a las 21:45 y 21:50.
const miercoles = (semanas, h, min) => mismaHoraHaceSemanas(local(2026, 11, 25, h, min), semanas);
const historialDelHueco = () => [1, 2, 3, 4].flatMap((s) => [reg(miercoles(s, 21, 45)), reg(miercoles(s, 21, 50))]);
const HUECO = { id: 'h1', tipo: 'hueco', habito: 'alcohol', ts: AHORA, desde: local(2026, 11, 25, 21, 30), hasta: AHORA, cantidad: null };

test('dec: coma y una decimal como mucho', () => {
  assert.equal(dec(3), '3');
  assert.equal(dec(2.5), '2,5');
  assert.equal(dec(0.04), '0');
  assert.equal(dec(14.25), '14,3');
  assert.equal(dec(-0.01), '0');
});

test('percentil interpola entre los valores ordenados', () => {
  const v = [0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0, 1, 2, 3, 4];
  assert.equal(percentil(v, 0.25), 1);
  assert.equal(percentil(v, 0.75), 3);
  assert.equal(percentil([1, 2, 3, 4], 0.25), 1.75);
  assert.equal(percentil([7], 0.25), 7);
  assert.equal(percentil([], 0.5), 0);
});

test('escalaY sube a un máximo redondo, con no más de 5 intervalos y nunca por debajo de 5', () => {
  assert.deepEqual(escalaY(0), { ymax: 5, paso: 1 });
  assert.deepEqual(escalaY(3), { ymax: 5, paso: 1 });
  assert.deepEqual(escalaY(7), { ymax: 8, paso: 2 });
  assert.deepEqual(escalaY(10), { ymax: 10, paso: 2 });
  assert.deepEqual(escalaY(12), { ymax: 15, paso: 5 });
  assert.deepEqual(escalaY(21), { ymax: 25, paso: 5 });
  assert.deepEqual(escalaY(61), { ymax: 80, paso: 20 });
});

test('los días son del calendario local, el último es hoy, también con el cambio de hora', () => {
  const dias = iniciosDeDias(AHORA, 7);
  assert.equal(dias.length, 7);
  assert.equal(dias[6], local(2026, 11, 25));
  assert.equal(dias[0], local(2026, 11, 19));
  // Con el cambio del 25 de octubre (domingo de 25 horas) el día sigue siendo un día.
  const octubre = iniciosDeDias(local(2026, 10, 27, 12), 3);
  assert.deepEqual(octubre, [local(2026, 10, 25), local(2026, 10, 26), local(2026, 10, 27)]);
  assert.equal(conteoDiario([reg(local(2026, 10, 25, 23, 30)), reg(local(2026, 10, 26, 0, 10))], octubre).join(), '1,1,0');
});

test('referencia: los días completos desde el primer registro hasta ayer, con los días sin registros', () => {
  // Del 10 al 24 de noviembre = 15 días, con 1,2,3,4,0 repetido tres veces; hoy (25) no cuenta aunque tenga registros.
  const patron = [1, 2, 3, 4, 0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0];
  const regs = patron.flatMap((c, i) => Array.from({ length: c }, (_, k) => reg(local(2026, 11, 10 + i, 9 + k))));
  regs.push(reg(local(2026, 11, 25, 9)));
  const r = referencia(regs, AHORA);
  assert.equal(r.ok, true);
  assert.equal(r.dias, 15);
  assert.deepEqual(r.cuentas, patron);
  assert.equal(r.inicios[0], local(2026, 11, 10));
  assert.equal(r.inicios[14], local(2026, 11, 24));
  assert.equal(r.media, 2);
  assert.equal(r.p25, 1);
  assert.equal(r.p75, 3);
});

test('referencia: con menos de 7 días de datos no hay media; con 7 sí', () => {
  assert.equal(MIN_DIAS_REFERENCIA, 7);
  assert.deepEqual(referencia([], AHORA), { ok: false, dias: 0 });
  assert.deepEqual(referencia([reg(local(2026, 11, 19, 10))], AHORA), { ok: false, dias: 6 });
  const siete = referencia([reg(local(2026, 11, 18, 10))], AHORA);
  assert.equal(siete.ok, true);
  assert.equal(siete.dias, 7);
  assert.equal(siete.media, 1 / 7);
  // Un registro solo de hoy no da ningún día completo.
  assert.deepEqual(referencia([reg(local(2026, 11, 25, 10))], AHORA), { ok: false, dias: 0 });
});

test('referencia: mira como mucho 8 semanas atrás', () => {
  const r = referencia([reg(local(2026, 8, 1, 10)), reg(local(2026, 11, 20, 10))], AHORA);
  assert.equal(r.dias, 56);
  assert.equal(r.inicios[0], local(2026, 9, 30));
  assert.equal(r.inicios[55], local(2026, 11, 24));
  assert.equal(r.cuentas.reduce((a, b) => a + b, 0), 1); // el de agosto queda fuera
});

test('acumuladoMedio: lo que llevas de media a cada hora, con interpolación dentro de la hora', () => {
  // 7 días de referencia (18–24 nov): uno a las 13:30 cada día y, en 3 de ellos, otro a las 21:15.
  const regs = [];
  for (let d = 18; d <= 24; d++) regs.push(reg(local(2026, 11, d, 13, 30)));
  for (const d of [19, 21, 23]) regs.push(reg(local(2026, 11, d, 21, 15)));
  const ref = referencia(regs, AHORA);
  const a = acumuladoMedio(regs, ref);
  assert.equal(a.acumulado.length, 25);
  assert.equal(a.acumulado[13], 0);
  assert.equal(a.acumulado[14], 1);
  assert.equal(a.acumulado[21], 1);
  assert.equal(a.acumulado[22], 1 + 3 / 7);
  assert.equal(a.acumulado[24], 1 + 3 / 7);
  assert.equal(a.enHora(13.5), 0.5);
  assert.ok(Math.abs(a.enHora(21.5) - (1 + 1.5 / 7)) < 1e-12);
  assert.equal(acumuladoMedio(regs, { ok: false }), null);
});

test('huecos: lo que falta se calcula con los registros de las 4 semanas anteriores y se reparte por tiempo', () => {
  const regs = historialDelHueco();
  const [h] = aportesDeHuecos([HUECO], regs);
  assert.deepEqual(h, { desde: HUECO.desde, hasta: HUECO.hasta, estimado: true, central: 2, min: 2, max: 2 });
  // Un hueco de 8 horas de martes a miércoles reparte su estimación por mitades entre los dos días.
  const aportes = [{ desde: local(2026, 11, 24, 20), hasta: local(2026, 11, 25, 4), estimado: true, central: 4, min: 2, max: 6 }];
  const martes = parteDeHuecos(aportes, local(2026, 11, 24), local(2026, 11, 25));
  const miercolesParte = parteDeHuecos(aportes, local(2026, 11, 25), local(2026, 11, 26));
  assert.deepEqual([martes.central, martes.min, martes.max, martes.hay], [2, 1, 3, true]);
  assert.deepEqual([miercolesParte.central, miercolesParte.min, miercolesParte.max], [2, 1, 3]);
  const lunes = parteDeHuecos(aportes, local(2026, 11, 23), local(2026, 11, 24));
  assert.deepEqual([lunes.central, lunes.hay, lunes.sinEstimar], [0, false, 0]);
  // Un hueco sin estimar no suma, pero se cuenta.
  const sin = parteDeHuecos([{ desde: local(2026, 11, 24, 20), hasta: local(2026, 11, 25, 4), estimado: false }], local(2026, 11, 24), local(2026, 11, 25));
  assert.deepEqual([sin.central, sin.max, sin.hay, sin.sinEstimar], [0, 0, false, 1]);
});

test('estimaciones tuyas: días del calendario que cubre cada periodo y su nivel por día', () => {
  const p = [
    { tipo: 'periodo', desde: local(2026, 11, 20), hasta: local(2026, 11, 22), cantidad: 6 },
    { tipo: 'periodo', desde: local(2026, 11, 24, 19), hasta: local(2026, 11, 24, 21, 30), cantidad: 2 },
    { tipo: 'hueco', desde: local(2026, 11, 1), hasta: local(2026, 11, 2), cantidad: null },
  ];
  const e = estimacionesTuyas(p);
  assert.equal(e.length, 2);
  assert.deepEqual([e[0].dias, e[0].porDia, e[1].dias, e[1].porDia], [2, 3, 1, 2]);
});

test('serieDiaria (Semana): lo registrado por día, las bandas tuyas y lo estimado por la app', () => {
  const regs = [...dosAlDia(11, 19, 11, 24), ...diaConRegistros(25, [[10, 0], [12, 0], [14, 0]])];
  const periodos = [{ id: 'p1', tipo: 'periodo', habito: 'alcohol', ts: AHORA, desde: local(2026, 11, 20), hasta: local(2026, 11, 22), cantidad: 6 }];
  const s = serieDiaria(regs, periodos, AHORA, 7);
  assert.equal(s.dias.map((d) => d.registrado).join(), '2,2,2,2,2,2,3');
  assert.deepEqual(s.bandas, [{ i0: 1, i1: 2, nivel: 3, cantidad: 6, dias: 2 }]);
  assert.ok(s.dias.every((d) => !d.hay));
  // Con un hueco hoy (de 21:30 a ahora) y el historial de miércoles, hoy suma ≈2 estimados además de lo registrado.
  const con = serieDiaria([...regs, ...historialDelHueco()], [...periodos, HUECO], AHORA, 7);
  const hoy = con.dias[6];
  assert.deepEqual([hoy.registrado, hoy.central, hoy.min, hoy.max, hoy.hay], [3, 2, 2, 2, true]);
  assert.equal(con.dias[5].hay, false);
});

test('serieSemanal (Todo): puntos de 7 días que terminan en cada semana; solo cuentan las semanas enteras', () => {
  // Registros desde el domingo 4 de octubre: 2 al día, y hoy 3.
  const regs = [...dosAlDia(10, 4, 11, 24), ...diaConRegistros(25, [[10, 0], [12, 0], [14, 0]])];
  const s = serieSemanal(regs, [], AHORA);
  assert.equal(s.puntos.length, 12);
  assert.equal(s.puntos[11].desde, local(2026, 11, 19));
  assert.equal(s.puntos[11].hasta, local(2026, 11, 26));
  assert.equal(s.puntos[10].desde, local(2026, 11, 12));
  assert.deepEqual(s.puntos.map((p) => p.completa), [false, false, false, false, false, true, true, true, true, true, true, true]);
  assert.equal(s.puntos[5].desde, local(2026, 10, 8));
  assert.equal(s.puntos.slice(5, 11).map((p) => p.registrado).join(), '14,14,14,14,14,14');
  assert.equal(s.puntos[11].registrado, 15);
  assert.equal(s.puntos[0].registrado, null);
  // Solo hay banda tuya para periodos de 7 días o más: 10 días sí, 2 días no.
  const p = [
    { tipo: 'periodo', desde: local(2026, 11, 1), hasta: local(2026, 11, 11), cantidad: 20 },
    { tipo: 'periodo', desde: local(2026, 11, 20), hasta: local(2026, 11, 22), cantidad: 6 },
  ];
  const b = serieSemanal(regs, p, AHORA).bandas;
  assert.equal(b.length, 1);
  assert.deepEqual([b[0].i0, b[0].i1, b[0].nivel, b[0].dias], [8, 9, 14, 10]); // 1–10 nov: semanas del 29 oct–4 nov y del 5–11 nov
});

test('serieHoy: escalones de lo registrado y una rampa por cada hueco de hoy', () => {
  const regs = [...diaConRegistros(25, [[12, 10], [14, 5], [16, 8]]), ...historialDelHueco()];
  const s = serieHoy(regs, [HUECO], AHORA);
  assert.equal(s.escalones.length, 3);
  assert.equal(Math.round(s.escalones[0].h * 60), 12 * 60 + 10);
  assert.deepEqual(s.escalones.map((e) => e.n), [1, 2, 3]);
  assert.equal(s.rampas.length, 1);
  const r = s.rampas[0];
  assert.equal(r.h0, 21.5);
  assert.equal(Math.round(r.h1 * 60), 23 * 60 + 10);
  assert.deepEqual([r.n0, r.n1, r.central, r.min, r.max], [3, 3, 2, 2, 2]);
  assert.equal(s.sinEstimar, 0);
  // El tramo de ayer a hoy solo aporta la parte de hoy.
  const noche = { ...HUECO, desde: local(2026, 11, 24, 22), hasta: local(2026, 11, 25, 2) };
  const aportes = [{ desde: noche.desde, hasta: noche.hasta, estimado: true, central: 4, min: 2, max: 6 }];
  assert.deepEqual([parteDeHuecos(aportes, local(2026, 11, 25), local(2026, 11, 26)).central], [2]);
});

test('textos de la lectura: diferencia con tu media y color', () => {
  assert.equal(deltaTexto(15, 14), '+1 sobre tu media');
  assert.equal(deltaTexto(14, 14), 'Como tu media');
  assert.equal(deltaTexto(11, 14), '3 menos que tu media');
  assert.equal(deltaTexto(2, 1.4, ' a esta hora'), '+0,6 sobre tu media a esta hora');
  assert.equal(deltaTexto(14.04, 14), 'Como tu media');
  assert.equal(razonDeColor(0, 3), 1.6);
  assert.equal(razonDeColor(6, 3), 0.5);
});

test('modeloDe(semana): lectura, partes, leyenda y datos de la gráfica', () => {
  const regs = [...dosAlDia(10, 4, 11, 24), ...diaConRegistros(25, [[10, 0], [12, 0], [14, 0]])];
  const m = modeloDe('semana', entrada(regs));
  assert.equal(m.titulo, 'Bebidas por día · últimos 7 días');
  assert.equal(m.lectura.etiqueta, 'Últimos 7 días');
  assert.equal(m.lectura.cifra, '15');
  assert.equal(m.lectura.unidad, 'bebidas');
  assert.equal(m.lectura.delta, '+1 sobre tu media');
  assert.equal(m.lectura.sub, 'Tu media: 2 por día (14 por semana). La franja gris es tu rango habitual.');
  assert.equal(m.lectura.partes, null);
  assert.deepEqual(m.leyenda.map((l) => l.clave), ['registrado', 'media', 'rango']);
  assert.equal(m.grafica.tipo, 'diaria');
  assert.equal(m.grafica.media, 2);
  assert.deepEqual(m.grafica.rango, [2, 2]);
  assert.deepEqual(m.grafica.etiquetasX.map((e) => e.texto), ['J', 'V', 'S', 'D', 'L', 'M', 'hoy']);
  assert.ok(m.aria.startsWith('Bebidas por día · últimos 7 días. Últimos 7 días: 15 bebidas. +1 sobre tu media.'));
});

test('modeloDe(semana) con un hueco hoy: suma lo estimado como estimado y lo dice aparte', () => {
  const regs = [...dosAlDia(10, 4, 11, 24), ...diaConRegistros(25, [[10, 0], [12, 0], [14, 0]]), ...historialDelHueco()];
  const m = modeloDe('semana', entrada(regs, [HUECO]));
  // Los historiales de los 4 miércoles anteriores añaden 2 registros más a esos días: la media sube; aquí solo importa el reparto.
  assert.equal(m.lectura.partes.estimadas, '≈2 estimadas por la app'); // sin rango cuando mínimo y máximo coinciden
  assert.ok(m.lectura.partes.registradas.endsWith('registradas'));
  assert.ok(m.lectura.sub.includes('Círculo hueco violeta'));
  assert.deepEqual(m.leyenda.map((l) => l.clave), ['registrado', 'app', 'media', 'rango']);
  const hoy = m.grafica.puntos[6];
  assert.deepEqual([hoy.v, hoy.e.central], [3, 2]);
  assert.ok(m.aria.includes('Incluye ≈2 estimadas por la app.'));
});

test('modeloDe(semana) con poco historial: enseña lo registrado, sin comparar', () => {
  const m = modeloDe('semana', entrada(diaConRegistros(23, [[20, 0]]).concat(diaConRegistros(24, [[19, 0], [21, 0]]))));
  assert.equal(m.lectura.cifra, '3');
  assert.equal(m.lectura.delta, null);
  assert.equal(m.lectura.razon, null);
  assert.equal(m.lectura.sub, 'Todavía no hay media para comparar: hacen falta 7 días con datos (llevas 2).');
  assert.equal(m.grafica.media, null);
  assert.equal(m.grafica.rango, null);
  // Los días anteriores al primer registro no tienen dato (null): no son días sin consumo, son días que la app no conoce.
  assert.deepEqual(m.grafica.puntos.map((p) => p.v), [null, null, null, null, 1, 2, 0]);
  assert.deepEqual(m.leyenda.map((l) => l.clave), ['registrado']);
  const vacio = modeloDe('semana', entrada([]));
  assert.equal(vacio.lectura.cifra, '0');
  assert.equal(vacio.lectura.sub, 'Todavía no hay media para comparar: hacen falta 7 días con datos.');
});

test('modeloDe(mes): 30 días, etiquetas con fecha y comparación con la media de 30 días', () => {
  const regs = [...dosAlDia(10, 4, 11, 24), ...diaConRegistros(25, [[10, 0]])];
  const m = modeloDe('mes', entrada(regs));
  assert.equal(m.titulo, 'Bebidas por día · últimos 30 días');
  assert.equal(m.lectura.etiqueta, 'Últimos 30 días');
  assert.equal(m.lectura.cifra, '59'); // 29 días a 2 (del 27 de octubre al 24 de noviembre) + 1 de hoy
  assert.equal(m.lectura.delta, '1 menos que tu media');
  assert.equal(m.lectura.sub, 'Tu media: 2 por día (60 en 30 días). La franja gris es tu rango habitual.');
  assert.deepEqual(m.grafica.etiquetasX.map((e) => e.texto), ['27 oct', '1 nov', '6', '11', '16', '21', 'hoy']);
});

test('modeloDe(todo): últimas 4 semanas frente a las anteriores, por semana', () => {
  const regs = [...dosAlDia(10, 4, 11, 24), ...diaConRegistros(25, [[10, 0], [12, 0], [14, 0]])];
  const m = modeloDe('todo', entrada(regs));
  assert.equal(m.titulo, 'Bebidas por semana · últimas 12 semanas');
  assert.equal(m.lectura.etiqueta, 'Últimas 4 semanas, por semana');
  assert.equal(m.lectura.cifra, '14,3');
  assert.equal(m.lectura.unidad, 'bebidas por semana');
  assert.equal(m.lectura.delta, '+0,3 sobre tu media');
  assert.ok(m.lectura.sub.startsWith('Tu media sale de tus 3 semanas anteriores: 14 por semana.'));
  assert.equal(m.grafica.tipo, 'semanal');
  assert.equal(m.grafica.puntos.filter((p) => p.v !== null).length, 7);
  // Cada etiqueta es el último día de su semana: hoy menos 70, 56, 42, 28 y 14 días.
  assert.deepEqual(m.grafica.etiquetasX.map((e) => e.texto), ['16 sep', '30 sep', '14 oct', '28 oct', '11 nov', 'hoy']);
  // Sin ninguna semana entera todavía:
  const poco = modeloDe('todo', entrada(diaConRegistros(24, [[19, 0]])));
  assert.equal(poco.lectura.cifra, '–');
  assert.equal(poco.lectura.etiqueta, 'Todavía sin una semana entera');
});

test('modeloDe(hoy): acumulado de hoy frente a tu media a esta hora', () => {
  // 7 días de referencia con un registro a las 13:30 cada día; hoy, dos (a las 10:00 y a las 20:00).
  const regs = [];
  for (let d = 18; d <= 24; d++) regs.push(reg(local(2026, 11, d, 13, 30)));
  regs.push(...diaConRegistros(25, [[10, 0], [20, 0]]));
  const m = modeloDe('hoy', entrada(regs));
  assert.equal(m.titulo, 'Acumulado de hoy, hora a hora');
  assert.equal(m.lectura.etiqueta, 'Hasta ahora · 23:10');
  assert.equal(m.lectura.cifra, '2');
  assert.equal(m.lectura.unidad, 'bebidas hoy');
  assert.equal(m.lectura.delta, '+1 sobre tu media a esta hora');
  assert.equal(m.lectura.sub, 'Tu media a esta hora: 1.');
  assert.deepEqual(m.leyenda.map((l) => l.clave), ['hoy', 'media-hora', 'ahora']);
  assert.equal(m.grafica.escalones.length, 2);
  assert.equal(m.grafica.media.length, 25);
  // Sin media (menos de 7 días): lo de hoy, sin comparar.
  const sinMedia = modeloDe('hoy', entrada(diaConRegistros(25, [[10, 0]])));
  assert.equal(sinMedia.lectura.cifra, '1');
  assert.equal(sinMedia.lectura.unidad, 'bebida hoy');
  assert.equal(sinMedia.lectura.delta, null);
  assert.deepEqual(sinMedia.leyenda.map((l) => l.clave), ['hoy', 'ahora']);
});

test('modeloDe usa la unidad y el género del hábito', () => {
  const tabaco = (r) => ({ ...r, habito: 'tabaco' });
  const regs = [...dosAlDia(10, 4, 11, 24), ...diaConRegistros(25, [[10, 0]])].map(tabaco);
  const m = modeloDe('semana', { registros: regs, periodos: [], ahora: AHORA, habito: 'tabaco' });
  assert.equal(m.titulo, 'Cigarrillos por día · últimos 7 días');
  assert.equal(m.lectura.unidad, 'cigarrillos');
});
