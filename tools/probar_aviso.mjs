// Pruebas de lo que no necesita pantalla del «Dato de salud» de Hoy: cuándo sale (alcohol, «Dejarlo», datos que lo justifican, sin haberlo cerrado) y qué dice.
// (La caja, sus botones, el foco y el guardado se prueban en un Chrome real en tools/probar_hoy_resto.py. Los umbrales de casiADiario, en tools/probar_rumbo.mjs.)
// Solo desarrollo; el service worker no guarda tools/ en caché. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_aviso.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const dias = await import('../js/dias.js');
const datos = await import('../js/datos.js');
const aviso = await import('../js/hoy-aviso.js');
const ayuda = await import('../js/ayuda-datos.js');

const reg = (ts) => ({ id: `r${ts}`, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null });
const ahora = new Date(2026, 10, 25, 10).getTime();
// Un registro cada día a las 21:00, del 20 de octubre al 24 de noviembre: 36 días seguidos (las 4 semanas completas van del 28 de octubre al 24 de noviembre).
const diarios = [];
for (let d = new Date(2026, 9, 20, 21); d < new Date(2026, 10, 25); d.setDate(d.getDate() + 1)) diarios.push(reg(d.getTime()));
const ajustes = { ...datos.AJUSTES_INICIALES, habito: 'alcohol', intencion: 'dejarlo' };
const toca = (parcial = {}, extra = {}) => dias.tocaElAvisoDeSalud({ ajustes: { ...ajustes, ...parcial }, registros: diarios, periodos: [], ahora, ...extra });

test('sale con alcohol, «Dejarlo», consumo casi a diario en tus datos y sin haberlo cerrado', () => {
  assert.equal(dias.casiADiario(diarios, [], ahora).ok, true, 'el dato de partida justifica el aviso');
  assert.equal(toca(), true);
});

test('con cualquier otra intención o cualquier otro hábito no sale, aunque los datos sean los mismos', () => {
  for (const intencion of ['observar', 'moderar', 'mantenerme', 'entender', 'otra', undefined, null, '']) {
    assert.equal(toca({ intencion }), false, `intención: ${String(intencion)}`);
  }
  for (const habito of ['tabaco', 'juego', 'otro', 'xx', undefined, null, '']) {
    assert.equal(toca({ habito }), false, `hábito: ${String(habito)}`);
  }
});

test('sin datos que lo justifiquen no sale: faltan días, o faltan semanas de datos', () => {
  assert.equal(toca({}, { registros: [] }), false, 'sin registros');
  assert.equal(toca({}, { registros: diarios.slice(-5) }), false, 'solo 5 días de datos: no hay 4 semanas');
  const saltando = diarios.filter((r, i) => i % 7 !== 2 && i % 7 !== 4); // 5 de cada 7: no es «casi a diario»
  assert.equal(toca({}, { registros: saltando }), false, '5 de cada 7 días');
  assert.equal(toca({}, { ahora: new Date(2026, 9, 25, 10).getTime() }), false, 'un mes antes los datos aún no cubren 4 semanas');
});

test('un periodo tuyo o un hueco cuentan como consumo para decidirlo (lo que tú dices también cuenta)', () => {
  const sin = diarios.filter((r, i) => i % 7 !== 2 && i % 7 !== 4 && i % 7 !== 5); // 4 de cada 7 días con registros
  assert.equal(toca({}, { registros: sin }), false);
  const dia = (d, h) => new Date(2026, 10, d, h).getTime();
  // Un hueco de varios días por cada día sin registros de las últimas 4 semanas: 28 días cubiertos entre registros y huecos.
  const huecos = [];
  for (let k = 0; k < 28; k++) {
    const d0 = new Date(2026, 9, 28 + k, 21).getTime();
    if (!sin.some((r) => new Date(r.ts).toDateString() === new Date(d0).toDateString())) huecos.push({ id: `h${k}`, tipo: 'hueco', habito: 'alcohol', cantidad: null, desde: d0 - 3600000, hasta: d0 + 3600000 });
  }
  assert.equal(toca({}, { registros: sin, periodos: huecos }), true, 'con los huecos que tú marcaste, sí');
  assert.equal(dia(24, 22) > 0, true);
});

test('una vez cerrado no sale; solo el true de verdad lo cierra (un valor raro no esconde un aviso justificado)', () => {
  assert.equal(toca({ avisoSaludCerrado: true }), false);
  for (const raro of [false, null, undefined, 'true', 1, 'sí', {}, [], 0, '']) {
    assert.equal(toca({ avisoSaludCerrado: raro }), true, `valor guardado: ${JSON.stringify(raro)}`);
  }
});

test('el ajuste nace sin cerrar y los textos son los de la maqueta', () => {
  assert.equal(datos.AJUSTES_INICIALES.avisoSaludCerrado, false);
  assert.equal(aviso.ETIQUETA_AVISO, 'Dato de salud');
  assert.equal(aviso.TEXTO_AVISO, 'Si has bebido casi a diario durante mucho tiempo, dejarlo de golpe puede provocar síntomas de abstinencia. Es mejor hacerlo con apoyo médico.');
  assert.equal(aviso.BOTON_VER_AYUDA, 'Ver ayuda');
  assert.equal(aviso.BOTON_ENTENDIDO, 'Entendido');
  assert.equal(aviso.AVISO_CERRADO, 'Vale. Lo puedes volver a leer en Apoyo, en «Ayuda profesional».');
});

test('«Casos graves» en Ayuda profesional lleva la misma frase y solo con alcohol: es donde el aviso sigue estando cuando se cierra', () => {
  assert.equal(ayuda.GRAVES.solo, 'alcohol');
  assert.ok(ayuda.GRAVES.texto.startsWith('Si has bebido casi a diario durante mucho tiempo, dejarlo de golpe puede provocar síntomas de abstinencia'));
  assert.ok(ayuda.GRAVES.texto.includes('Es mejor hacerlo con apoyo médico'));
});
