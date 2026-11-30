// Pruebas de lo que no necesita pantalla del chequeo de la mañana: qué ponen los textos, cuándo toca la tarjeta de Hoy y qué cuenta la de Espejo.
// (Los datos del chequeo —guardar, quitar, leer— se prueban en tools/probar_apoyo.mjs; la hoja y las tarjetas, en un Chrome real en tools/probar_chequeo.py.)
// Solo desarrollo; el service worker no guarda tools/ en caché. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_chequeo.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const ck = await import('../js/chequeos-datos.js');
const datos = await import('../js/datos.js');
const tarjetas = await import('../js/chequeo-tarjetas.js');
const hoja = await import('../js/chequeo-hoja.js');

const t = (d, h = 0, m = 0) => new Date(2026, 10, d, h, m).getTime();

test('tarjeta de Espejo: el título cuenta los chequeos guardados', () => {
  assert.equal(tarjetas.tituloDeEspejo(0), 'Todavía sin chequeos. Reuniendo datos.');
  assert.equal(tarjetas.tituloDeEspejo(1), '1 chequeo guardado. Reuniendo datos.');
  assert.equal(tarjetas.tituloDeEspejo(2), '2 chequeos guardados. Reuniendo datos.');
  assert.equal(tarjetas.tituloDeEspejo(31), '31 chequeos guardados. Reuniendo datos.');
});

test('tarjeta de Espejo: lo que no es un número de verdad cuenta como cero', () => {
  for (const raro of [undefined, null, -3, 1.5, NaN, Infinity, '3', '1', [], {}, true]) {
    assert.equal(tarjetas.tituloDeEspejo(raro), 'Todavía sin chequeos. Reuniendo datos.', `valor raro: ${String(raro)}`);
  }
});

test('la tarjeta de Hoy solo sale con el chequeo encendido de verdad (true), no con valores que «parecen» verdaderos', () => {
  const sala = { ahora: t(25, 8), chequeos: [] };
  assert.equal(ck.tocaElChequeo({ ...sala, ajustes: { ...datos.AJUSTES_INICIALES, chequeo: true } }), true);
  for (const raro of [1, 'true', 'si', 'sí', {}, [], 'false', 0, null, undefined, false]) {
    assert.equal(ck.tocaElChequeo({ ...sala, ajustes: { ...datos.AJUSTES_INICIALES, chequeo: raro } }), false, `chequeo: ${JSON.stringify(raro)}`);
  }
});

test('el día del chequeo es el de hoy en hora local, también a las 00:30 y a las 23:30', () => {
  const on = { ...datos.AJUSTES_INICIALES, chequeo: true };
  // De madrugada (antes de las 5) o de noche no es «por la mañana»: no sale, hecho o no.
  assert.equal(ck.tocaElChequeo({ ahora: t(25, 0, 30), ajustes: on, chequeos: [] }), false);
  assert.equal(ck.tocaElChequeo({ ahora: t(25, 23, 30), ajustes: on, chequeos: [] }), false);
  // El «Ahora no» de ayer a las 12:59 no vale a las 5:00 de hoy.
  assert.equal(ck.tocaElChequeo({ ahora: t(26, 5), ajustes: { ...on, chequeoDescartado: '2026-11-25' }, chequeos: [] }), true);
  assert.equal(ck.tocaElChequeo({ ahora: t(26, 12, 59), ajustes: { ...on, chequeoDescartado: '2026-11-26' }, chequeos: [] }), false);
});

test('los textos son los de la maqueta (nadie los cambia sin querer)', () => {
  assert.equal(hoja.SUB, 'Dos preguntas, sin prisa. Solo para ti. Lo que no quieras contestar, déjalo en blanco.');
  assert.equal(hoja.NOTA, 'Se guarda solo en este móvil. No es un test ni un diagnóstico.');
  assert.equal(hoja.AVISO_SIN_ELEGIR, 'No has elegido nada. Puedes hacerlo otro día.');
  assert.equal(hoja.AVISO_GUARDADO, 'Chequeo guardado, solo en este móvil.');
  assert.equal(tarjetas.TEXTO_HOY, 'Dos preguntas rápidas: cómo has dormido y cómo te levantas.');
  assert.equal(tarjetas.AVISO_AHORA_NO, 'Vale. Hoy no vuelve a aparecer.');
  assert.equal(tarjetas.TEXTO_ESPEJO, 'Con unas semanas de chequeos, Espejo podrá ponerlos junto a tus horas y tus días. Hasta entonces, solo se guardan.');
});

test('los textos del chequeo no prometen ni diagnostican: sin «diagnóstico» más que para negarlo, sin cifras ni umbrales', () => {
  const todos = [hoja.SUB, hoja.NOTA, hoja.AVISO_SIN_ELEGIR, hoja.AVISO_GUARDADO, hoja.NO_SE_PUDO_GUARDAR, tarjetas.TEXTO_HOY, tarjetas.TEXTO_ESPEJO, tarjetas.AVISO_AHORA_NO];
  for (const texto of todos) {
    assert.ok(!/\d/.test(texto), `sin cifras: «${texto}»`);
    if (/diagn/i.test(texto)) assert.match(texto, /No es un test ni un diagnóstico/);
  }
});
