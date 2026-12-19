// Pruebas de la capa de datos (solo desarrollo; el service worker no guarda tools/ en caché).
// Se ejecutan con: node --test tools/probar_datos.mjs
// Usan un localStorage de mentira y datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';

class AlmacenFalso {
  constructor() {
    this.m = new Map();
    this.fallaAlEscribir = false;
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
    if (this.fallaAlEscribir) throw new Error('QuotaExceededError');
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
  clear() {
    throw new Error('localStorage.clear() no se debe usar: este origen lo comparten otras páginas');
  }
}

function nuevoEntorno() {
  const a = new AlmacenFalso();
  globalThis.localStorage = a;
  return a;
}

const datos = await import('../js/datos.js');

test('empieza vacío y con los ajustes de serie', () => {
  nuevoEntorno();
  assert.deepEqual(datos.leerRegistros('alcohol'), []);
  assert.deepEqual(datos.leerAjustes(), datos.AJUSTES_INICIALES);
  assert.equal(datos.AJUSTES_INICIALES.habito, 'alcohol');
  assert.equal(datos.AJUSTES_INICIALES.intencion, 'observar');
  assert.equal(datos.AJUSTES_INICIALES.guinos, false, 'el humor nace apagado');
  assert.equal(datos.AJUSTES_INICIALES.chequeo, false, 'el chequeo de la mañana nace apagado');
  assert.ok(!Object.hasOwn(datos.AJUSTES_INICIALES, 'discreto'), 'el modo discreto ya no existe');
});

test('guarda un registro solo en la clave de Marea y lo devuelve ordenado por hora', () => {
  const a = nuevoEntorno();
  const r2 = datos.guardarRegistro({ ts: 2000 });
  const r1 = datos.guardarRegistro({ ts: 1000, origen: 'aproximada' });
  assert.ok(r1.ok && r2.ok);
  assert.deepEqual([...a.m.keys()], ['marea_entradas_v1']);
  const lista = datos.leerRegistros('alcohol');
  assert.deepEqual(lista.map((e) => e.ts), [1000, 2000]);
  assert.equal(lista[0].origen, 'aproximada');
  assert.equal(lista[1].origen, 'exacta');
  assert.equal(lista[1].animo, null);
  assert.equal(lista[1].tipo, 'registro');
  assert.equal(lista[1].habito, 'alcohol');
});

test('no lee ni toca las claves de «Registro»', () => {
  const a = nuevoEntorno();
  const viejo = JSON.stringify([{ id: 'x', ts: 5, type: 'drink', mood: null, origin: 'exacta' }]);
  a.setItem('registro_entries_v1', viejo);
  a.setItem('registro_settings_v1', '{"sensitivity":1.6}');
  assert.deepEqual(datos.leerRegistros('alcohol'), []);
  datos.guardarRegistro({ ts: 10 });
  datos.guardarAjustes({ intencion: 'moderar' });
  assert.equal(a.getItem('registro_entries_v1'), viejo);
  assert.equal(a.getItem('registro_settings_v1'), '{"sensitivity":1.6}');
});

test('quitar un registro por id, y avisar si no existe', () => {
  nuevoEntorno();
  const { entrada } = datos.guardarRegistro({ ts: 10 });
  datos.guardarRegistro({ ts: 20 });
  assert.deepEqual(datos.quitarEntrada('no-existe'), { ok: false, motivo: 'no-existe' });
  assert.equal(datos.quitarEntrada(entrada.id).ok, true);
  assert.deepEqual(datos.leerRegistros('alcohol').map((e) => e.ts), [20]);
});

test('el ánimo se puede poner, cambiar y quitar; un valor raro es un error de programación', () => {
  nuevoEntorno();
  const { entrada } = datos.guardarRegistro({ ts: 10 });
  assert.equal(datos.ponerAnimo(entrada.id, 'tenso').ok, true);
  assert.equal(datos.leerRegistros('alcohol')[0].animo, 'tenso');
  assert.equal(datos.ponerAnimo(entrada.id, null).ok, true);
  assert.equal(datos.leerRegistros('alcohol')[0].animo, null);
  assert.throws(() => datos.ponerAnimo(entrada.id, 'eufórico'), RangeError);
  assert.throws(() => datos.guardarRegistro({ ts: NaN }), RangeError);
  assert.throws(() => datos.guardarRegistro({ origen: 'inventada' }), RangeError);
  assert.deepEqual(datos.ponerAnimo('no-existe', 'bien'), { ok: false, motivo: 'no-existe' });
});

test('cada hábito tiene sus datos por separado', () => {
  nuevoEntorno();
  datos.guardarRegistro({ ts: 1, habito: 'alcohol' });
  datos.guardarRegistro({ ts: 2, habito: 'tabaco' });
  assert.deepEqual(datos.leerRegistros('alcohol').map((e) => e.ts), [1]);
  assert.deepEqual(datos.leerRegistros('tabaco').map((e) => e.ts), [2]);
  datos.guardarAjustes({ habito: 'tabaco' });
  assert.deepEqual(datos.leerRegistros().map((e) => e.ts), [2]);
});

test('si no se puede escribir, lo dice y no cambia nada', () => {
  const a = nuevoEntorno();
  datos.guardarRegistro({ ts: 1 });
  const antes = a.getItem('marea_entradas_v1');
  a.fallaAlEscribir = true;
  assert.deepEqual(datos.guardarRegistro({ ts: 2 }), { ok: false, motivo: 'no-guardado' });
  assert.deepEqual(datos.guardarAjustes({ intencion: 'dejarlo' }), { ok: false, motivo: 'no-guardado' });
  assert.equal(a.getItem('marea_entradas_v1'), antes);
});

test('sin localStorage no se rompe nada: lee vacío y avisa al escribir', () => {
  globalThis.localStorage = undefined;
  assert.deepEqual(datos.leerRegistros('alcohol'), []);
  assert.deepEqual(datos.guardarRegistro({ ts: 1 }), { ok: false, motivo: 'no-guardado' });
  assert.deepEqual(datos.borrarTodo(), { ok: false, borradas: [] });
});

test('un valor ilegible se conserva aparte y la app sigue funcionando', () => {
  const a = nuevoEntorno();
  a.setItem('marea_entradas_v1', '[{"id":"a","ts":1,');
  assert.deepEqual(datos.leerRegistros('alcohol'), []);
  assert.equal(a.getItem('marea_ilegible_marea_entradas_v1'), '[{"id":"a","ts":1,');
  assert.ok(datos.avisosDeDatos().some((x) => x.tipo === 'ilegible' && x.clave === 'marea_entradas_v1'));
  assert.equal(datos.guardarRegistro({ ts: 5 }).ok, true);
  assert.equal(a.getItem('marea_ilegible_marea_entradas_v1'), '[{"id":"a","ts":1,');
  assert.deepEqual(datos.leerRegistros('alcohol').map((e) => e.ts), [5]);
});

test('lo que no se entiende se conserva al escribir, aunque no se enseñe', () => {
  const a = nuevoEntorno();
  const raro = { cosa: 'de otra versión' };
  const buena = { id: 'b', tipo: 'registro', habito: 'alcohol', ts: 7, origen: 'exacta', animo: null };
  a.setItem('marea_entradas_v1', JSON.stringify([raro, 3, null, buena]));
  assert.deepEqual(datos.leerRegistros('alcohol').map((e) => e.id), ['b']);
  datos.guardarRegistro({ ts: 9 });
  const guardado = JSON.parse(a.getItem('marea_entradas_v1'));
  assert.equal(guardado.length, 5);
  assert.deepEqual(guardado[0], raro);
  assert.equal(guardado[1], 3);
  assert.equal(guardado[2], null);
});

test('un ajuste guardado con un formato inesperado también se conserva', () => {
  const a = nuevoEntorno();
  a.setItem('marea_ajustes_v1', '[1,2,3]');
  assert.deepEqual(datos.leerAjustes(), datos.AJUSTES_INICIALES);
  assert.equal(a.getItem('marea_ilegible_marea_ajustes_v1'), '[1,2,3]');
});

test('los ajustes nuevos se mezclan con los guardados sin perder los que no conoce', () => {
  const a = nuevoEntorno();
  a.setItem('marea_ajustes_v1', JSON.stringify({ futuro: 42 }));
  datos.guardarAjustes({ intencion: 'moderar' });
  assert.deepEqual(JSON.parse(a.getItem('marea_ajustes_v1')), { futuro: 42, intencion: 'moderar' });
  assert.deepEqual(datos.leerAjustes(), { ...datos.AJUSTES_INICIALES, intencion: 'moderar', futuro: 42 });
});

test('borrar todo quita lo de Marea y las tres claves de «Registro», y nada más', () => {
  const a = nuevoEntorno();
  datos.guardarRegistro({ ts: 1 });
  datos.guardarAjustes({ intencion: 'moderar' });
  a.setItem('marea_ilegible_marea_entradas_v1', 'x');
  for (const k of datos.CLAVES_REGISTRO_ANTIGUO) a.setItem(k, '1');
  a.setItem('otra_pagina', 'no tocar');
  a.setItem('registro_otra_cosa', 'no tocar: no es de «Registro»');
  const r = datos.borrarTodo();
  assert.equal(r.ok, true);
  assert.equal(r.borradas.length, 6);
  assert.deepEqual([...a.m.keys()].sort(), ['otra_pagina', 'registro_otra_cosa']);
});

// ---------- Periodos y huecos («Un periodo…»)
const HORA = 3600000;
const T0 = Date.UTC(2026, 10, 25, 12); // una hora cualquiera, fija

test('guarda un periodo con cifra y un hueco sin ella, en la misma clave, y no se mezclan con los registros', () => {
  const a = nuevoEntorno();
  datos.guardarRegistro({ ts: T0 - 5 * HORA });
  const p = datos.guardarPeriodo({ desde: T0 - 30 * HORA, hasta: T0 - 6 * HORA, cantidad: 3, ts: T0 });
  const h = datos.guardarPeriodo({ desde: T0 - 4 * HORA, hasta: T0, cantidad: null, ts: T0 });
  assert.ok(p.ok && h.ok);
  assert.deepEqual([...a.m.keys()], ['marea_entradas_v1']);
  assert.deepEqual(
    { ...p.entrada, id: 'x' },
    { id: 'x', tipo: 'periodo', habito: 'alcohol', ts: T0, desde: T0 - 30 * HORA, hasta: T0 - 6 * HORA, cantidad: 3 }
  );
  assert.equal(h.entrada.tipo, 'hueco');
  assert.equal(h.entrada.cantidad, null);
  assert.deepEqual(datos.leerRegistros('alcohol').map((e) => e.ts), [T0 - 5 * HORA]);
  assert.deepEqual(datos.leerPeriodos('alcohol').map((e) => e.tipo), ['periodo', 'hueco']);
});

test('«creo que fueron 0» es un periodo con cifra cero, no un hueco', () => {
  nuevoEntorno();
  const r = datos.guardarPeriodo({ desde: T0 - 24 * HORA, hasta: T0, cantidad: 0, ts: T0 });
  assert.equal(r.entrada.tipo, 'periodo');
  assert.equal(r.entrada.cantidad, 0);
  assert.equal(datos.leerPeriodos('alcohol')[0].cantidad, 0);
});

test('los periodos salen por orden de comienzo y por hábito', () => {
  nuevoEntorno();
  // El que empieza antes se marcó después: el orden es el del comienzo, no el de la hora en que se marcó.
  datos.guardarPeriodo({ desde: T0 - 10 * HORA, hasta: T0 - 8 * HORA, cantidad: 1, ts: T0 - 2 * HORA });
  datos.guardarPeriodo({ desde: T0 - 50 * HORA, hasta: T0 - 40 * HORA, cantidad: null, ts: T0 });
  datos.guardarPeriodo({ desde: T0 - 20 * HORA, hasta: T0 - 18 * HORA, cantidad: 2, ts: T0, habito: 'tabaco' });
  assert.deepEqual(datos.leerPeriodos('alcohol').map((e) => e.desde), [T0 - 50 * HORA, T0 - 10 * HORA]);
  assert.deepEqual(datos.leerPeriodos('tabaco').map((e) => e.cantidad), [2]);
  // Sin decir el hábito, se usa el activo.
  datos.guardarAjustes({ habito: 'tabaco' });
  assert.deepEqual(datos.leerPeriodos().map((e) => e.cantidad), [2]);
  datos.guardarPeriodo({ desde: T0 - 5 * HORA, hasta: T0 - 4 * HORA, cantidad: 7, ts: T0 });
  assert.deepEqual(datos.leerPeriodos('tabaco').map((e) => e.cantidad), [2, 7]);
  assert.deepEqual(datos.leerPeriodos('alcohol').length, 2);
});

test('sin decir cuándo se marca, usa la hora de ahora', () => {
  nuevoEntorno();
  const antes = Date.now();
  const r = datos.guardarPeriodo({ desde: antes - HORA, hasta: antes - 1000, cantidad: 2 });
  assert.ok(r.ok);
  assert.ok(r.entrada.ts >= antes && r.entrada.ts <= Date.now());
});

test('termina justo en el momento de marcarlo: vale; un instante después, no', () => {
  const a = nuevoEntorno();
  assert.equal(datos.guardarPeriodo({ desde: T0 - HORA, hasta: T0, cantidad: 1, ts: T0 }).ok, true);
  const antes = a.getItem('marea_entradas_v1');
  assert.throws(() => datos.guardarPeriodo({ desde: T0 - HORA, hasta: T0 + 1, cantidad: 1, ts: T0 }), RangeError);
  assert.equal(a.getItem('marea_entradas_v1'), antes);
});

test('lo que no cuadra es un error de programación y no escribe nada', () => {
  const a = nuevoEntorno();
  const bien = { desde: T0 - 5 * HORA, hasta: T0 - HORA, cantidad: 2, ts: T0 };
  for (const malo of [
    { desde: 'ayer' },
    { desde: NaN },
    { desde: undefined },
    { hasta: Infinity },
    { hasta: null },
    { hasta: bien.desde }, // sin duración
    { hasta: bien.desde - 1 }, // al revés
    { hasta: T0 + HORA }, // en el futuro
    { ts: NaN },
    { cantidad: undefined }, // falta: no puede convertirse en hueco
    { cantidad: -1 },
    { cantidad: 10000 },
    { cantidad: 2.5 },
    { cantidad: '3' },
    { cantidad: NaN },
  ]) {
    assert.throws(() => datos.guardarPeriodo({ ...bien, ...malo }), RangeError, JSON.stringify(malo));
  }
  assert.throws(() => datos.guardarPeriodo(), RangeError);
  assert.equal(a.getItem('marea_entradas_v1'), null);
});

test('quitar un periodo por su id deja lo demás (es lo que hace «Deshacer»)', () => {
  nuevoEntorno();
  datos.guardarRegistro({ ts: T0 - 3 * HORA });
  const { entrada } = datos.guardarPeriodo({ desde: T0 - 9 * HORA, hasta: T0 - 6 * HORA, cantidad: 4, ts: T0 });
  datos.guardarPeriodo({ desde: T0 - 2 * HORA, hasta: T0 - HORA, cantidad: null, ts: T0 });
  assert.equal(datos.quitarEntrada(entrada.id).ok, true);
  assert.deepEqual(datos.leerPeriodos('alcohol').map((e) => e.tipo), ['hueco']);
  assert.equal(datos.leerRegistros('alcohol').length, 1);
  assert.deepEqual(datos.quitarEntrada(entrada.id), { ok: false, motivo: 'no-existe' });
});

test('un periodo mal formado no se enseña pero se conserva al escribir', () => {
  const a = nuevoEntorno();
  const malos = [
    { id: 'm1', tipo: 'periodo', habito: 'alcohol', ts: 1, desde: 10, hasta: 20 }, // sin cantidad
    { id: 'm2', tipo: 'periodo', habito: 'alcohol', ts: 1, desde: 10, hasta: 20, cantidad: null }, // un periodo sin cifra no existe
    { id: 'm3', tipo: 'hueco', habito: 'alcohol', ts: 1, desde: 10, hasta: 20, cantidad: 3 }, // un hueco con cifra tampoco
    { id: 'm4', tipo: 'hueco', habito: 'alcohol', ts: 1, desde: 20, hasta: 10, cantidad: null }, // al revés
    { id: 'm5', tipo: 'periodo', habito: 'alcohol', ts: 1, desde: 10, hasta: 20, cantidad: 10000 },
    { id: 'm6', tipo: 'periodo', habito: 'alcohol', ts: 1, desde: '10', hasta: 20, cantidad: 1 },
  ];
  const bueno = { id: 'b', tipo: 'periodo', habito: 'alcohol', ts: 1, desde: 10, hasta: 20, cantidad: 1 };
  const ajenos = [{ cosa: 'de otra versión' }, 3, null]; // ni siquiera son entradas: tampoco se pierden
  a.setItem('marea_entradas_v1', JSON.stringify([...ajenos, ...malos, bueno]));
  assert.deepEqual(datos.leerPeriodos('alcohol').map((e) => e.id), ['b']);
  datos.guardarPeriodo({ desde: T0 - HORA, hasta: T0, cantidad: null, ts: T0 });
  const guardado = JSON.parse(a.getItem('marea_entradas_v1'));
  assert.equal(guardado.length, 11);
  assert.deepEqual(guardado.slice(0, 9), [...ajenos, ...malos]);
});

test('si no se puede escribir un periodo, lo dice y no cambia nada', () => {
  const a = nuevoEntorno();
  datos.guardarPeriodo({ desde: T0 - 2 * HORA, hasta: T0 - HORA, cantidad: 1, ts: T0 });
  const antes = a.getItem('marea_entradas_v1');
  a.fallaAlEscribir = true;
  assert.deepEqual(datos.guardarPeriodo({ desde: T0 - 5 * HORA, hasta: T0 - 4 * HORA, cantidad: null, ts: T0 }), { ok: false, motivo: 'no-guardado' });
  assert.equal(a.getItem('marea_entradas_v1'), antes);
});

test('«Borrar todos mis datos» también quita los periodos', () => {
  const a = nuevoEntorno();
  datos.guardarPeriodo({ desde: T0 - 2 * HORA, hasta: T0 - HORA, cantidad: 1, ts: T0 });
  assert.equal(datos.borrarTodo().ok, true);
  assert.equal(a.length, 0);
  assert.deepEqual(datos.leerPeriodos('alcohol'), []);
});
