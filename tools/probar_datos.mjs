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

test('empieza vacío y con los ajustes de «lo básico»', () => {
  nuevoEntorno();
  assert.deepEqual(datos.leerRegistros('alcohol'), []);
  assert.deepEqual(datos.leerAjustes(), { habito: 'alcohol', intencion: 'observar' });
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
  assert.deepEqual(datos.leerAjustes(), { habito: 'alcohol', intencion: 'observar' });
  assert.equal(a.getItem('marea_ilegible_marea_ajustes_v1'), '[1,2,3]');
});

test('los ajustes nuevos se mezclan con los guardados sin perder los que no conoce', () => {
  const a = nuevoEntorno();
  a.setItem('marea_ajustes_v1', JSON.stringify({ futuro: 42 }));
  datos.guardarAjustes({ intencion: 'moderar' });
  assert.deepEqual(JSON.parse(a.getItem('marea_ajustes_v1')), { futuro: 42, intencion: 'moderar' });
  assert.deepEqual(datos.leerAjustes(), { habito: 'alcohol', intencion: 'moderar', futuro: 42 });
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
