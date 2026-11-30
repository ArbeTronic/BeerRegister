// Pruebas de la franja de contexto de Hoy y Espejo (js/contexto.js): qué dato sale según la intención, con qué números del usuario y cuándo no sale nada.
// (La tarjeta, su sitio en Hoy y en Espejo y los tamaños se prueban en un Chrome real en tools/probar_contexto.py.)
// Solo desarrollo; el service worker no guarda tools/ en caché. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_contexto.mjs
// Usan un localStorage de mentira y datos inventados. Las cifras esperadas están hechas a mano.
import test from 'node:test';
import assert from 'node:assert/strict';

class AlmacenFalso {
  constructor() {
    this.m = new Map();
  }
  get length() {
    return this.m.size;
  }
  key(i) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
}
globalThis.localStorage = new AlmacenFalso();

// Hora local de noviembre de 2026 (el 23 es lunes; el 25, miércoles; el 30, lunes).
const t = (d, h = 0, m = 0) => new Date(2026, 10, d, h, m).getTime();
const reg = (ts) => ({ id: 'r' + ts, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null });
const regs = (...horas) => horas.map(reg);

const cx = await import('../js/contexto.js');
const { RUMBO_INICIAL } = await import('../js/rumbo-datos.js');
const rumbo = (parcial = {}) => ({ ...RUMBO_INICIAL, ...parcial });

const AHORA = t(25, 10); // miércoles 25 a las 10:00
// Esta semana (desde el lunes 23): cuatro registros.
const ESTA_SEMANA = regs(t(23, 21), t(23, 22), t(24, 21), t(24, 23));
// Cuatro semanas completas anteriores (26 oct, 2, 9 y 16 nov) con 3, 3, 3 y 4 registros: media 3,25.
const semana = (dia, n) => Array.from({ length: n }, (_, i) => reg(new Date(2026, dia < 20 ? 10 : 9, dia, 21 + i).getTime()));
const CUATRO_SEMANAS = [...semana(26, 3), ...semana(2, 3), ...semana(9, 3), ...semana(16, 4)];
// Ocho miércoles anteriores con tres registros (20, 21 y 22 h): un hueco del miércoles por la noche se estima en 3.
const MIERCOLES = [];
for (const [mes, dia] of [[10, 18], [10, 11], [10, 4], [9, 28], [9, 21], [9, 14], [9, 7], [8, 30]]) for (const h of [20, 21, 22]) MIERCOLES.push(reg(new Date(2026, mes, dia, h).getTime()));
const HUECO = [{ tipo: 'hueco', cantidad: null, desde: t(25, 19), hasta: t(26) }];
const AHORA_CON_HUECO = t(26, 10);

const f = (intencion, r, registros = [], periodos = [], ahora = AHORA) => cx.franjaDeContexto({ intencion, rumbo: rumbo(r), registros, periodos, ahora });

// ---------- Observar y Entender: sin límite no hay franja de límite
test('Observar sin límite: no hay franja', () => {
  assert.equal(f('observar', {}), null);
  assert.equal(f('observar', {}, ESTA_SEMANA), null);
});

test('un límite guardado pero apagado, o encendido sin número, no cuenta (Observar)', () => {
  assert.equal(f('observar', { limite: 5, limiteActivo: false }, ESTA_SEMANA), null, 'el número se conserva pero el límite está quitado');
  assert.equal(f('observar', { limite: null, limiteActivo: true }, ESTA_SEMANA), null, 'activo pero sin número: no hay con qué comparar');
});

test('Observar con un límite opcional puesto: la franja del límite, con el número del usuario', () => {
  const s = f('observar', { limite: 5, limiteActivo: true }, ESTA_SEMANA);
  assert.deepEqual({ ...s, barra: Math.round(s.barra) }, { clave: 'limite', etiqueta: 'Esta semana', valor: '4 de 5', sub: 'tu límite semanal', barra: 80 });
  assert.ok(Math.abs(s.barra - 80) < 1e-9);
});

// ---------- Moderar
test('Moderar sin límite fijado: «Sin fijar» y la barra a cero; la app no inventa ninguna cifra', () => {
  const vacio = { clave: 'limite-sin-fijar', etiqueta: 'Límite semanal', valor: 'Sin fijar', sub: 'Se fija en Rumbo cuando quieras', barra: 0 };
  assert.deepEqual(f('moderar', {}), vacio);
  assert.deepEqual(f('moderar', {}, ESTA_SEMANA), vacio, 'con datos tampoco se pone un límite por el usuario');
});

test('Moderar con límite y sin registros: «0 de N» y barra a cero', () => {
  assert.deepEqual(f('moderar', { limite: 10 }), { clave: 'limite', etiqueta: 'Esta semana', valor: '0 de 10', sub: 'tu límite semanal', barra: 0 });
});

test('Moderar con límite: lo de esta semana (del lunes a ahora) frente al límite', () => {
  const r = [...ESTA_SEMANA, reg(t(22, 22))]; // el domingo 22 es de la semana anterior
  const s = f('moderar', { limite: 10 }, r);
  assert.equal(s.valor, '4 de 10');
  assert.ok(Math.abs(s.barra - 40) < 1e-9);
  assert.equal(s.sub, 'tu límite semanal');
});

test('Moderar pasado del límite: la misma cifra, sin aviso ni cambio de tono, y la barra se queda en el 100 %', () => {
  const r = Array.from({ length: 12 }, (_, i) => reg(t(23, 12, i)));
  const s = f('moderar', { limite: 10 }, r);
  assert.equal(s.valor, '12 de 10');
  assert.equal(s.barra, 100);
  assert.equal(s.sub, 'tu límite semanal');
  assert.deepEqual(Object.keys(s).sort(), ['barra', 'clave', 'etiqueta', 'sub', 'valor']);
});

test('lo estimado por la app se ve aparte y la franja lo dice', () => {
  const s = f('moderar', { limite: 10 }, MIERCOLES, HUECO, AHORA_CON_HUECO);
  assert.equal(s.valor, '0 + ≈3 est. de 10');
  assert.equal(s.sub, 'tu límite semanal · incluye lo estimado');
  assert.ok(Math.abs(s.barra - 30) < 1e-9);
});

test('lo que estima el propio usuario (un periodo con su cifra) no suma a la franja', () => {
  const periodos = [{ tipo: 'periodo', cantidad: 5, desde: t(24, 12), hasta: t(24, 18) }];
  const s = f('moderar', { limite: 10 }, ESTA_SEMANA, periodos);
  assert.equal(s.valor, '4 de 10');
  assert.ok(Math.abs(s.barra - 40) < 1e-9);
});

// ---------- Mantenerme
test('Mantenerme sin tope y sin registros: «Tu media · En camino»', () => {
  assert.deepEqual(f('mantenerme', {}), { clave: 'media-en-camino', etiqueta: 'Tu media', valor: 'En camino', sub: 'Se calcula con tus primeros registros', barra: null });
});

test('Mantenerme con tope y sin registros: «0 de N · tu tope semanal» con la barra a cero', () => {
  assert.deepEqual(f('mantenerme', { limite: 8 }), { clave: 'tope', etiqueta: 'Esta semana', valor: '0 de 8', sub: 'tu tope semanal', barra: 0 });
});

test('Mantenerme con registros y con tope, pero con pocas semanas para una media: solo el tope, sin barra', () => {
  const s = f('mantenerme', { limite: 8 }, ESTA_SEMANA);
  assert.deepEqual(s, { clave: 'media', etiqueta: 'Esta semana', valor: '4', sub: 'tu tope: 8', barra: null });
});

test('Mantenerme con cuatro semanas completas: «tu media es 3,3 · tu tope: 8» (la media sale de sus semanas)', () => {
  const s = f('mantenerme', { limite: 8 }, [...CUATRO_SEMANAS, ...ESTA_SEMANA]);
  assert.equal(s.valor, '4');
  assert.equal(s.sub, 'tu media es 3,3 · tu tope: 8');
  assert.equal(s.barra, null);
});

test('Mantenerme con registros y sin tope: lo dice, sin inventarlo', () => {
  assert.equal(f('mantenerme', {}, ESTA_SEMANA).sub, 'tope sin fijar');
  assert.equal(f('mantenerme', {}, [...CUATRO_SEMANAS, ...ESTA_SEMANA]).sub, 'tu media es 3,3 · tope sin fijar');
});

test('Mantenerme con lo estimado: «0 + ≈3 est.» y «incluye lo estimado»', () => {
  const s = f('mantenerme', { limite: 8 }, MIERCOLES, HUECO, AHORA_CON_HUECO);
  assert.equal(s.valor, '0 + ≈3 est.');
  // Siete semanas completas de tres registros cada una (la del hueco no entra en la media): media 3.
  assert.equal(s.sub, 'tu media es 3 · tu tope: 8 · incluye lo estimado');
});

// ---------- Dejarlo
test('Dejarlo sin objetivo y sin registros: «Objetivo de días · Sin fijar»', () => {
  assert.deepEqual(f('dejarlo', {}), { clave: 'objetivo-sin-fijar', etiqueta: 'Objetivo de días', valor: 'Sin fijar', sub: 'Se fija en Rumbo cuando quieras', barra: 0 });
});

test('Dejarlo con objetivo: días confirmados seguidos, el objetivo y los acumulados (los mismos que en Rumbo)', () => {
  // Registros el 10 y el 12: confirmados el 11 y del 13 al 22; el 23, 24 y 25 aún no han cumplido las 42 h.
  const r = regs(t(10, 22), t(12, 22));
  const s = f('dejarlo', { objetivo: 30, objetivoDesde: t(14, 9) }, r);
  assert.equal(s.clave, 'dias');
  assert.equal(s.etiqueta, 'Días confirmados');
  assert.equal(s.valor, '10');
  assert.equal(s.sub, 'objetivo: 30 · acumulados: 11');
  assert.ok(Math.abs(s.barra - (10 / 30) * 100) < 1e-9);
});

test('Dejarlo cuenta desde el día en que se fijó el objetivo, aunque sea anterior al primer registro', () => {
  const r = regs(t(10, 22), t(12, 22));
  const s = f('dejarlo', { objetivo: 30, objetivoDesde: t(5, 9) }, r);
  // El 5, 6, 7, 8 y 9 también son días confirmados (la app ya era su espejo); el 10 y el 12 tienen registros.
  assert.equal(s.valor, '10');
  assert.equal(s.sub, 'objetivo: 30 · acumulados: 16');
});

test('Dejarlo: un periodo con tu cifra o un hueco marcan el día (no se confirma como «sin registros»)', () => {
  const r = regs(t(10, 22), t(12, 22));
  const marcado = [{ tipo: 'periodo', cantidad: 2, desde: t(16, 20), hasta: t(16, 23) }];
  const s = f('dejarlo', { objetivo: 30, objetivoDesde: t(14, 9) }, r, marcado);
  // Confirmados el 11, del 13 al 15 y del 17 al 22; el 16 tiene un periodo tuyo y vuelve a empezar la cuenta de seguidos.
  assert.equal(s.valor, '6');
  assert.equal(s.sub, 'objetivo: 30 · acumulados: 10');
  const hueco = [{ tipo: 'hueco', cantidad: null, desde: t(16, 20), hasta: t(16, 23) }];
  assert.equal(f('dejarlo', { objetivo: 30, objetivoDesde: t(14, 9) }, r, hueco).valor, '6');
  const cero = [{ tipo: 'periodo', cantidad: 0, desde: t(16, 20), hasta: t(16, 23) }];
  assert.equal(f('dejarlo', { objetivo: 30, objetivoDesde: t(14, 9) }, r, cero).valor, '10', 'un periodo de 0 no marca el día');
});

test('Dejarlo con objetivo y sin registros: cuenta desde que se fijó, sin inventar nada antes', () => {
  const s = f('dejarlo', { objetivo: 7, objetivoDesde: t(20, 9) });
  assert.equal(s.valor, '3', 'confirmados el 20, 21 y 22');
  assert.equal(s.sub, 'objetivo: 7 · acumulados: 3');
});

test('Dejarlo: pasado el objetivo, la barra se queda en el 100 % y el texto no celebra nada', () => {
  const s = f('dejarlo', { objetivo: 7, objetivoDesde: t(5, 9) }, regs(t(5, 22)));
  assert.equal(s.barra, 100);
  assert.equal(s.etiqueta, 'Días confirmados');
  assert.doesNotMatch(JSON.stringify(s), /[!¡🎉]/);
});

test('Dejarlo con registros y sin objetivo: los días confirmados y «objetivo sin fijar», sin barra', () => {
  const s = f('dejarlo', {}, regs(t(10, 22), t(12, 22)));
  assert.equal(s.clave, 'dias');
  assert.equal(s.valor, '10');
  assert.equal(s.sub, 'acumulados: 11 · objetivo sin fijar');
  assert.equal(s.barra, null);
});

// ---------- Entender: patrón reciente
const uno = (d, h, m, mesIdx = 10) => reg(new Date(2026, mesIdx, d, h, m).getTime());
// Una noche = tres registros seguidos desde la hora de empezar; entre noches pasan más de 10 h, así que cada una es una sesión.
const noche = (d, h, m, mesIdx = 10) => [uno(d, h, m, mesIdx), uno(d, h, m + 20, mesIdx), uno(d, h + 1, m, mesIdx)];

test('Entender sin registros: «Patrón reciente · En camino»', () => {
  assert.deepEqual(f('entender', {}), { clave: 'patron-en-camino', etiqueta: 'Patrón reciente', valor: 'En camino', sub: 'Aparecen tras unos días de registros', barra: null });
});

test('con menos de tres sesiones todavía no hay patrón', () => {
  assert.equal(f('entender', {}, [...noche(20, 21, 0), ...noche(21, 21, 10)]).clave, 'patron-en-camino');
  assert.equal(f('entender', {}, [...noche(19, 21, 0), ...noche(20, 21, 0), ...noche(21, 21, 10)]).clave, 'patron');
});

test('el patrón es la mitad central de las horas de empezar, a la media hora de cada lado: «20:30–21:30»', () => {
  const r = [...noche(18, 20, 40), ...noche(19, 21, 0), ...noche(20, 21, 10), ...noche(21, 20, 50), ...noche(22, 21, 20)];
  assert.deepEqual(f('entender', {}, r), { clave: 'patron', etiqueta: 'Patrón reciente', valor: '20:30–21:30', sub: 'cuando sueles empezar', barra: null });
});

test('siempre tiene al menos media hora de ancho', () => {
  const r = [18, 19, 20, 21, 22].flatMap((d) => noche(d, 21, 0));
  assert.equal(f('entender', {}, r).valor, '21:00–21:30');
});

test('las noches que cruzan la medianoche no se parten: «23:30–00:30»', () => {
  // Una sola marca por sesión: 23:50 (10), 00:10 (12), 23:40 (13), 00:20 (15) y 00:00 (16).
  const r = [uno(10, 23, 50), uno(12, 0, 10), uno(13, 23, 40), uno(15, 0, 20), uno(16, 0, 0)];
  assert.equal(f('entender', {}, r).valor, '23:30–00:30');
});

test('solo cuentan las sesiones de las últimas 8 semanas', () => {
  // Dos sesiones de hace unas diez semanas (septiembre) y dos recientes: con las dos recientes no basta.
  const viejas = [...noche(10, 21, 0, 8), ...noche(11, 21, 0, 8)];
  assert.equal(f('entender', {}, [...viejas, ...noche(20, 21, 0), ...noche(21, 21, 0)]).clave, 'patron-en-camino');
  // Con tres recientes sale, y las viejas no cambian la hora.
  const viejasTarde = [...noche(10, 23, 0, 8), ...noche(11, 23, 30, 8)];
  assert.equal(f('entender', {}, [...viejasTarde, ...noche(19, 21, 0), ...noche(20, 21, 0), ...noche(21, 21, 0)]).valor, '21:00–21:30');
});

test('Entender con un límite opcional puesto enseña el límite, no el patrón (como la maqueta)', () => {
  const r = [...noche(19, 21, 0), ...noche(20, 21, 0), ...noche(21, 21, 0), ...noche(23, 21, 0), ...noche(24, 21, 0)];
  const s = f('entender', { limite: 6, limiteActivo: true }, r);
  assert.equal(s.clave, 'limite');
  assert.equal(s.valor, '6 de 6', 'las noches del 23 y del 24 son de esta semana');
  assert.equal(s.barra, 100);
});

test('las otras intenciones no enseñan el patrón', () => {
  const r = [...noche(19, 21, 0), ...noche(20, 21, 0), ...noche(21, 21, 0)];
  assert.equal(f('observar', {}, r), null);
  assert.notEqual(f('moderar', { limite: 5 }, r).clave, 'patron');
});

test('una intención desconocida no saca franja ni rompe', () => {
  assert.equal(f('otra', {}, ESTA_SEMANA), null);
});

test('las constantes de texto son las de la maqueta', () => {
  assert.equal(cx.SUB_SIN_FIJAR, 'Se fija en Rumbo cuando quieras');
  assert.equal(cx.SUB_PATRON, 'cuando sueles empezar');
  assert.equal(cx.SUB_PATRON_EN_CAMINO, 'Aparecen tras unos días de registros');
  assert.equal(cx.SUB_MEDIA_EN_CAMINO, 'Se calcula con tus primeros registros');
  assert.equal(cx.SEMANAS_DE_PATRON, 8);
  assert.equal(cx.MIN_SESIONES_PATRON, 3);
});
