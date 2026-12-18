// Pruebas de la copia de seguridad (js/copia.js): qué lleva el archivo y qué no, que ida y vuelta devuelve lo mismo, todo lo que se rechaza y que, si falla al escribir,
// todo vuelve a como estaba. Sin navegador: un localStorage simulado (con fallos a voluntad). Datos inventados y hora de Madrid fijada.
// Uso: node --test tools/probar_copia.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLAVES } from '../js/datos.js';
import { CLAVES_COPIA, FORMATO, FORMATO_ANTIGUO, MENSAJES_RECUPERAR, TAMANO_MAXIMO, VERSION_COPIA, aplicarCopia, crearCopia, leerCopia, nombreDeArchivo, recuperarCopia, textoDeUltimaCopia } from '../js/copia.js';

const local = (a, m, d, h = 0, min = 0) => new Date(a, m - 1, d, h, min).getTime();
const AHORA = local(2026, 11, 29, 21, 20);

// Un localStorage de mentira. fallaEn: número de la escritura (contando desde 1) que falla, solo esa, como un fallo suelto del navegador.
// cupo: letras que caben en total (la suma de lo guardado); una escritura que pasa de ahí falla, como con el almacenamiento lleno.
class Almacen {
  constructor(inicial = {}, cupo = Infinity) {
    this.m = new Map(Object.entries(inicial));
    this.escrituras = 0;
    this.fallaEn = null;
    this.cupo = cupo;
  }
  total() {
    return [...this.m.values()].reduce((suma, v) => suma + v.length, 0);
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
    this.escrituras += 1;
    if (this.fallaEn !== null && this.escrituras === this.fallaEn) throw new DOMException('lleno', 'QuotaExceededError');
    const sitio = this.total() - (this.m.has(k) ? this.m.get(k).length : 0) + String(v).length;
    if (sitio > this.cupo) throw new DOMException('lleno', 'QuotaExceededError');
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
  foto() {
    return Object.fromEntries([...this.m.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }
}
const usar = (almacen) => {
  globalThis.localStorage = almacen;
  return almacen;
};
const guardar = (almacen, clave, valor) => almacen.m.set(clave, JSON.stringify(valor));

// Una de cada clave, con la forma real de cada una (los registros y los chequeos, listas; lo demás, objetos).
const ENTRADAS = [
  { id: 'r1', tipo: 'registro', habito: 'alcohol', ts: local(2026, 11, 27, 20), origen: 'exacta', animo: 'bien' },
  { id: 'r2', tipo: 'registro', habito: 'tabaco', ts: local(2026, 11, 28, 19), origen: 'aproximada', animo: null },
  { id: 'p1', tipo: 'periodo', habito: 'alcohol', ts: local(2026, 11, 28, 12), desde: local(2026, 11, 26), hasta: local(2026, 11, 27), cantidad: 3 },
];
const AJUSTES = { habito: 'alcohol', intencion: 'moderar', escala: 'g', guinos: true, discreto: true, comunidad: 'euskadi', ultimaCopia: local(2026, 11, 1, 8) };
const RUMBO = { alcohol: { porque: 'estar presente con los míos', limite: 7 } };
const APOYO = {
  personas: [{ id: 'a1', nombre: 'Ana (ejemplo)', telefono: '+34600112233', mensaje: 'Estoy con un antojo. ¿Puedes hablar conmigo un rato?' }],
  antojos: [{ id: 'n1', habito: 'alcohol', ts: local(2026, 11, 28, 22), minutos: 10, como: 'fin', intensidad: null }],
  espera: null,
  resumen: { reg: true, sen: false, rum: false, por: false },
};
const CHEQUEOS = [{ id: 'c1', dia: '2026-11-28', ts: local(2026, 11, 28, 8), sueno: 'bien', despertar: 'normal' }];
const TODO = { [CLAVES.entradas]: ENTRADAS, [CLAVES.ajustes]: AJUSTES, [CLAVES.rumbo]: RUMBO, [CLAVES.apoyo]: APOYO, [CLAVES.chequeos]: CHEQUEOS };
const PIN = { sal: 'abc', huella: 'def' };

function almacenLleno() {
  const a = new Almacen();
  for (const [clave, valor] of Object.entries(TODO)) guardar(a, clave, valor);
  guardar(a, CLAVES.pin, PIN);
  a.m.set('otra_pagina_clave', 'de otra página del mismo origen');
  a.m.set('registro_entries_v1', '[{"id":"viejo"}]');
  a.m.set('marea_ilegible_marea_apoyo_v1', 'restos de antes');
  return a;
}

test('crearCopia: las cinco claves del usuario, con su forma, y nada más (ni PIN, ni otras páginas, ni la app anterior)', () => {
  usar(almacenLleno());
  const r = crearCopia(AHORA);
  assert.equal(r.ok, true);
  assert.equal(r.copia.app, FORMATO);
  assert.equal(r.copia.version, VERSION_COPIA);
  assert.equal(r.copia.creada, new Date(AHORA).toISOString());
  assert.deepEqual(Object.keys(r.copia.datos).sort(), [...CLAVES_COPIA].sort());
  assert.deepEqual(r.copia.datos[CLAVES.entradas], ENTRADAS);
  assert.deepEqual(r.copia.datos[CLAVES.rumbo], RUMBO);
  assert.deepEqual(r.copia.datos[CLAVES.apoyo], APOYO);
  assert.deepEqual(r.copia.datos[CLAVES.chequeos], CHEQUEOS);
  assert.equal(r.copia.ilegibles, undefined);
  assert.deepEqual(JSON.parse(r.texto), r.copia, 'el texto es la copia');
  assert.ok(!r.texto.includes('abc') && !r.texto.includes('otra página') && !r.texto.includes('viejo') && !r.texto.includes('restos de antes'));
});

test('crearCopia: lleva su propia hora como «última copia» y no cambia nada de lo guardado', () => {
  const a = usar(almacenLleno());
  const antes = a.foto();
  const r = crearCopia(AHORA);
  assert.equal(r.copia.datos[CLAVES.ajustes].ultimaCopia, AHORA);
  assert.deepEqual({ ...r.copia.datos[CLAVES.ajustes], ultimaCopia: AJUSTES.ultimaCopia }, AJUSTES, 'el resto de los ajustes, igual');
  assert.equal(a.escrituras, 0, 'no escribe nada');
  assert.deepEqual(a.foto(), antes);
});

test('crearCopia: con el móvil vacío sale una copia válida, solo con los ajustes (la hora)', () => {
  usar(new Almacen());
  const r = crearCopia(AHORA);
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r.copia.datos), [CLAVES.ajustes]);
  assert.deepEqual(r.copia.datos[CLAVES.ajustes], { ultimaCopia: AHORA });
  assert.equal(leerCopia(r.texto).ok, true, 'y se puede recuperar');
});

test('crearCopia: lo que no se puede leer va aparte, tal cual, y no entra como dato', () => {
  const a = almacenLleno();
  a.m.set(CLAVES.entradas, '[{"id": roto');
  a.m.set(CLAVES.rumbo, '[1,2]'); // un objeto era lo esperado
  usar(a);
  const r = crearCopia(AHORA);
  assert.equal(r.ok, true);
  assert.deepEqual(r.copia.ilegibles, { [CLAVES.entradas]: '[{"id": roto', [CLAVES.rumbo]: '[1,2]' });
  assert.ok(!(CLAVES.entradas in r.copia.datos) && !(CLAVES.rumbo in r.copia.datos));
  assert.ok(CLAVES.apoyo in r.copia.datos);
});

test('crearCopia: sin almacenamiento, o si leer falla, lo dice', () => {
  globalThis.localStorage = undefined;
  assert.deepEqual(crearCopia(AHORA), { ok: false, motivo: 'sin-almacen' });
  const roto = new Almacen();
  roto.getItem = () => {
    throw new Error('sin permiso');
  };
  usar(roto);
  assert.deepEqual(crearCopia(AHORA), { ok: false, motivo: 'sin-almacen' });
});

test('el nombre del archivo lleva el día de hoy (hora local) y la «última copia» se dice como hoy, ayer o con fecha', () => {
  assert.equal(nombreDeArchivo(local(2026, 11, 29, 0, 5)), 'marea-copia-2026-11-29.json');
  assert.equal(nombreDeArchivo(local(2026, 1, 3, 23, 59)), 'marea-copia-2026-01-03.json');
  assert.equal(textoDeUltimaCopia(local(2026, 11, 29, 21, 20), AHORA), 'Última copia: hoy, 21:20.');
  assert.equal(textoDeUltimaCopia(local(2026, 11, 28, 9, 5), AHORA), 'Última copia: ayer, 09:05.');
  assert.equal(textoDeUltimaCopia(local(2026, 11, 20, 18, 0), AHORA), 'Última copia: 20 nov 2026, 18:00.');
  for (const nada of [null, undefined, NaN, 'ayer', {}]) assert.equal(textoDeUltimaCopia(nada, AHORA), 'Todavía no has guardado ninguna copia.');
});

test('ida y vuelta: lo recuperado es lo mismo, sustituye lo que había y no toca el PIN ni lo de otras páginas', () => {
  usar(almacenLleno());
  const { texto, copia } = crearCopia(AHORA);
  const destino = usar(new Almacen());
  guardar(destino, CLAVES.entradas, [{ id: 'x', tipo: 'registro', habito: 'alcohol', ts: 1, origen: 'exacta', animo: null }]);
  guardar(destino, CLAVES.chequeos, [{ id: 'z', dia: '2026-01-01', ts: 5, sueno: null, despertar: 'mal' }]);
  const pinDestino = JSON.stringify({ sal: 'otra', huella: 'otra' });
  destino.m.set(CLAVES.pin, pinDestino);
  destino.m.set('otra_pagina_clave', 'intacta');
  destino.m.set('registro_settings_v1', '{"viejo":true}');
  const r = recuperarCopia(texto);
  assert.deepEqual(r, { ok: true });
  for (const clave of CLAVES_COPIA) assert.deepEqual(JSON.parse(destino.getItem(clave)), copia.datos[clave], clave);
  assert.equal(destino.getItem(CLAVES.pin), pinDestino, 'el PIN de este móvil no cambia');
  assert.equal(destino.getItem('otra_pagina_clave'), 'intacta');
  assert.equal(destino.getItem('registro_settings_v1'), '{"viejo":true}', 'la app anterior, sin tocar');
  assert.equal(JSON.parse(destino.getItem(CLAVES.ajustes)).ultimaCopia, AHORA, 'la «última copia» es la de la copia recuperada');
});

test('recuperar sustituye: lo que había y la copia no trae se quita', () => {
  const origen = new Almacen();
  guardar(origen, CLAVES.ajustes, { habito: 'tabaco' });
  usar(origen);
  const { texto } = crearCopia(AHORA);
  const destino = usar(almacenLleno());
  assert.equal(recuperarCopia(texto).ok, true);
  assert.equal(destino.getItem(CLAVES.entradas), null);
  assert.equal(destino.getItem(CLAVES.rumbo), null);
  assert.equal(destino.getItem(CLAVES.apoyo), null);
  assert.equal(destino.getItem(CLAVES.chequeos), null);
  assert.equal(JSON.parse(destino.getItem(CLAVES.ajustes)).habito, 'tabaco');
  assert.ok(destino.getItem(CLAVES.pin) !== null, 'el PIN sigue');
});

// ---------- Lo que se rechaza
const copiaBuena = () => ({ app: FORMATO, version: 1, creada: '2026-11-29T20:20:00.000Z', datos: { [CLAVES.ajustes]: { habito: 'alcohol' } } });
const motivo = (v) => leerCopia(typeof v === 'string' ? v : JSON.stringify(v)).motivo;

test('leerCopia: la buena se acepta', () => {
  const r = leerCopia(JSON.stringify(copiaBuena()));
  assert.equal(r.ok, true);
  assert.deepEqual(r.datos, { [CLAVES.ajustes]: { habito: 'alcohol' } });
  assert.deepEqual(r.ilegibles, {});
});

test('leerCopia: lo que no es JSON o no es un objeto', () => {
  for (const texto of ['', 'hola', '{"app":', '<html></html>', '\u0000\u0001']) assert.equal(motivo(texto), 'ilegible', JSON.stringify(texto));
  for (const texto of ['[]', '3', '"copia"', 'null', 'true']) assert.equal(motivo(texto), 'formato', texto);
  for (const raro of [undefined, null, 5, {}, []]) assert.deepEqual(leerCopia(raro), { ok: false, motivo: 'formato' });
});

test('leerCopia: la copia de la app anterior («Registro») no se lee, ni con la forma completa', () => {
  assert.equal(motivo({ app: FORMATO_ANTIGUO, version: 1, exportedAt: '2026-01-01', entries: [], settings: {} }), 'antigua');
  assert.equal(motivo({ ...copiaBuena(), app: FORMATO_ANTIGUO }), 'antigua');
  assert.ok(MENSAJES_RECUPERAR.antigua.includes('versión anterior'));
});

test('leerCopia: otra aplicación, o sin el nombre', () => {
  for (const app of ['otra', '', 'Marea-copia', null, 1, undefined]) assert.equal(motivo({ ...copiaBuena(), app }), 'formato', String(app));
  const { app, ...sinApp } = copiaBuena();
  assert.equal(motivo(sinApp), 'formato');
});

test('leerCopia: la versión tiene que ser un entero de 1 a la actual; una más nueva se dice aparte', () => {
  assert.equal(VERSION_COPIA, 1);
  for (const version of [0, -1, 1.5, '1', null, undefined, NaN, Infinity]) assert.equal(motivo({ ...copiaBuena(), version }), 'formato', String(version));
  for (const version of [2, 3, 99]) assert.equal(motivo({ ...copiaBuena(), version }), 'nueva', String(version));
});

test('leerCopia: los datos tienen que ser un objeto con al menos una clave conocida, cada una con su forma', () => {
  for (const datos of [undefined, null, [], 'x', 3]) assert.equal(motivo({ ...copiaBuena(), datos }), 'formato', JSON.stringify(datos));
  assert.equal(motivo({ ...copiaBuena(), datos: {} }), 'formato', 'sin ninguna clave: vaciaría el móvil');
  assert.equal(motivo({ ...copiaBuena(), datos: { otra: 1, [CLAVES.pin]: { sal: 'x' } } }), 'formato', 'solo claves desconocidas o el PIN');
  const malas = [
    [CLAVES.entradas, {}], // era una lista
    [CLAVES.entradas, 'x'],
    [CLAVES.chequeos, {}], // era una lista
    [CLAVES.ajustes, []], // era un objeto
    [CLAVES.ajustes, null],
    [CLAVES.rumbo, [1]],
    [CLAVES.apoyo, 'x'],
  ];
  for (const [clave, valor] of malas) assert.equal(motivo({ ...copiaBuena(), datos: { [CLAVES.ajustes]: {}, [clave]: valor } }), 'formato', `${clave} = ${JSON.stringify(valor)}`);
});

test('leerCopia: del archivo no entra nada que no sea de las cinco claves (ni el PIN) y las ilegibles solo si son texto de esas claves', () => {
  const c = {
    ...copiaBuena(),
    datos: { [CLAVES.ajustes]: { habito: 'alcohol' }, [CLAVES.pin]: { sal: 'x', huella: 'y' }, otra_pagina_clave: 'x', ['__proto__']: { x: 1 } },
    ilegibles: { [CLAVES.entradas]: '[roto', [CLAVES.pin]: 'secreto', [CLAVES.rumbo]: 5, otra: 'x' },
  };
  const r = leerCopia(JSON.stringify(c));
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r.datos), [CLAVES.ajustes]);
  assert.deepEqual(r.ilegibles, { [CLAVES.entradas]: '[roto' });
});

test('leerCopia: un archivo enorme ni se abre', () => {
  assert.deepEqual(leerCopia('x'.repeat(TAMANO_MAXIMO + 1)), { ok: false, motivo: 'grande' });
});

test('recuperarCopia: lo rechazado no toca nada', () => {
  const a = usar(almacenLleno());
  const antes = a.foto();
  for (const texto of ['no es json', '[]', JSON.stringify({ ...copiaBuena(), version: 9 }), JSON.stringify({ app: FORMATO_ANTIGUO, version: 1, entries: [] }), JSON.stringify({ ...copiaBuena(), datos: {} })]) {
    assert.equal(recuperarCopia(texto).ok, false);
  }
  assert.equal(a.escrituras, 0);
  assert.deepEqual(a.foto(), antes);
});

// ---------- Si falla al escribir
test('aplicarCopia: si falla a medias, todo vuelve a como estaba, byte a byte', () => {
  usar(almacenLleno());
  const { texto } = crearCopia(AHORA);
  for (const falla of [1, 2, 3, 4, 5]) {
    const destino = usar(new Almacen());
    guardar(destino, CLAVES.entradas, [{ id: 'x', tipo: 'registro', habito: 'alcohol', ts: 1, origen: 'exacta', animo: null }]);
    guardar(destino, CLAVES.apoyo, { personas: [] });
    destino.m.set(CLAVES.pin, '{"sal":"s"}');
    const antes = destino.foto();
    destino.escrituras = 0;
    destino.fallaEn = falla;
    const r = recuperarCopia(texto);
    assert.deepEqual(r, { ok: false, motivo: 'no-guardado' }, `fallo en la escritura ${falla}`);
    assert.deepEqual(destino.foto(), antes, `fallo en la escritura ${falla}: el móvil queda igual`);
  }
});

// Con un cupo pequeño: ocho letras por clave son «x».repeat(n) dentro de comillas de JSON, así que el tamaño de cada valor es n + 2.
const texto = (n) => JSON.stringify('x'.repeat(n));
// Una copia con estos «datos» (cada clave, un objeto o una lista que mide lo que se pide).
const copiaDe = (medidas) => {
  const datos = {};
  for (const [clave, n] of Object.entries(medidas)) datos[clave] = tipoDeLista(clave) ? ['x'.repeat(Math.max(0, n - 4))] : { v: 'x'.repeat(Math.max(0, n - 8)) };
  return leerCopia(JSON.stringify({ app: FORMATO, version: 1, creada: 'hoy', datos }));
};
const tipoDeLista = (clave) => clave === CLAVES.entradas || clave === CLAVES.chequeos;

test('aplicarCopia: escribe primero lo que se hace pequeño, así que cabe lo que de verdad cabe', () => {
  // Antes: ajustes 60 y rumbo 10 (total 70, cupo 80). La copia: ajustes 10 y rumbo 60. Si se escribiera en orden (ajustes y luego rumbo) también cabría;
  // el caso que importa es el contrario: antes ajustes 10 y rumbo 60, y la copia trae ajustes 60 y rumbo 10 (primero ajustes: 60 + 60 = 120, no cabe).
  const destino = usar(new Almacen({}, 80));
  destino.m.set(CLAVES.ajustes, JSON.stringify({ v: 'x'.repeat(2) })); // 10 letras
  destino.m.set(CLAVES.rumbo, JSON.stringify({ v: 'x'.repeat(52) })); // 60 letras
  const leida = copiaDe({ [CLAVES.ajustes]: 60, [CLAVES.rumbo]: 10 });
  assert.equal(leida.ok, true);
  assert.equal(destino.getItem(CLAVES.ajustes).length, 10);
  const r = aplicarCopia(leida);
  assert.deepEqual(r, { ok: true });
  assert.equal(destino.getItem(CLAVES.ajustes).length, 60);
  assert.equal(destino.getItem(CLAVES.rumbo).length, 10);
});

test('aplicarCopia: si no cabe, no cabe, y todo queda como estaba (también cuando lo que se quita y lo que entra se cruzan)', () => {
  const destino = usar(new Almacen({}, 75)); // lo de ahora (40 + 20 + 11 del PIN) ocupa 71
  destino.m.set(CLAVES.ajustes, JSON.stringify({ v: 'x'.repeat(32) })); // 40 letras
  destino.m.set(CLAVES.rumbo, JSON.stringify({ v: 'x'.repeat(12) })); // 20 letras
  destino.m.set(CLAVES.pin, '{"sal":"s"}');
  const antes = destino.foto();
  // La copia: ajustes más pequeños, rumbo igual y un apoyo de 80 letras: ajustes se escribe (libera sitio), apoyo ya no cabe y hay que devolver ajustes a como estaba.
  const leida = copiaDe({ [CLAVES.ajustes]: 10, [CLAVES.rumbo]: 20, [CLAVES.apoyo]: 80 });
  assert.equal(leida.ok, true);
  const r = aplicarCopia(leida);
  assert.deepEqual(r, { ok: false, motivo: 'no-guardado' });
  assert.deepEqual(destino.foto(), antes, 'el móvil queda igual, letra por letra');
});

test('aplicarCopia: la vuelta atrás tiene segunda vuelta para lo que no cabe hasta quitar lo que ocupaba sitio', () => {
  // Antes: registros 40 letras y ajustes 10 (cupo 99). La copia trae registros 5, ajustes 10, Rumbo 60 y Apoyo 50: se escriben registros (libera), ajustes, Apoyo (65)
  // y Rumbo no cabe (125). Al devolver, los registros (40) no caben a la primera (65 − 5 + 40 = 100) hasta que se quita Apoyo, que antes no existía.
  const destino = usar(new Almacen({}, 99));
  destino.m.set(CLAVES.entradas, JSON.stringify(['x'.repeat(36)])); // 40 letras
  destino.m.set(CLAVES.ajustes, JSON.stringify({ v: 'xx' })); // 10 letras
  const antes = destino.foto();
  const leida = copiaDe({ [CLAVES.entradas]: 5, [CLAVES.ajustes]: 10, [CLAVES.rumbo]: 60, [CLAVES.apoyo]: 50 });
  assert.equal(leida.ok, true);
  assert.deepEqual(aplicarCopia(leida), { ok: false, motivo: 'no-guardado' });
  assert.deepEqual(destino.foto(), antes, 'el móvil queda igual, letra por letra');
});

test('aplicarCopia: sin almacenamiento o sin poder leer lo de ahora, no hace nada', () => {
  const leida = leerCopia(JSON.stringify(copiaBuena()));
  globalThis.localStorage = undefined;
  assert.deepEqual(aplicarCopia(leida), { ok: false, motivo: 'no-guardado' });
  const roto = usar(new Almacen());
  roto.getItem = () => {
    throw new Error('sin permiso');
  };
  assert.deepEqual(aplicarCopia(leida), { ok: false, motivo: 'no-guardado' });
});

test('aplicarCopia: lo de ahora que no se podía leer se guarda aparte antes de sustituirlo', () => {
  const destino = usar(new Almacen());
  destino.m.set(CLAVES.entradas, '[{"id": roto');
  destino.m.set(CLAVES.rumbo, '[1]');
  guardar(destino, CLAVES.apoyo, { personas: [] }); // este sí se lee: no va aparte
  assert.equal(aplicarCopia(leerCopia(JSON.stringify(copiaBuena()))).ok, true);
  assert.equal(destino.getItem('marea_ilegible_' + CLAVES.entradas), '[{"id": roto');
  assert.equal(destino.getItem('marea_ilegible_' + CLAVES.rumbo), '[1]');
  assert.equal(destino.getItem('marea_ilegible_' + CLAVES.apoyo), null);
  assert.equal(destino.getItem(CLAVES.entradas), null, 'y la clave queda sin lo roto');
});

test('aplicarCopia: lo ilegible que trae la copia se guarda aparte, no vuelve a su clave', () => {
  const origen = usar(almacenLleno());
  origen.m.set(CLAVES.chequeos, 'esto no es json');
  const { texto } = crearCopia(AHORA);
  const destino = usar(new Almacen());
  assert.equal(recuperarCopia(texto).ok, true);
  assert.equal(destino.getItem('marea_ilegible_' + CLAVES.chequeos), 'esto no es json');
  assert.equal(destino.getItem(CLAVES.chequeos), null);
  assert.deepEqual(JSON.parse(destino.getItem(CLAVES.entradas)), ENTRADAS);
});

test('los mensajes de «no se puede recuperar» existen para cada motivo, en español y sin dejar al usuario sin saber qué pasó con lo suyo', () => {
  for (const m of ['ilegible', 'formato', 'antigua', 'nueva', 'grande', 'no-guardado', 'sin-lectura']) assert.ok(MENSAJES_RECUPERAR[m] && MENSAJES_RECUPERAR[m].length > 20, m);
  assert.ok(MENSAJES_RECUPERAR['no-guardado'].includes('sigue igual'));
  assert.ok(MENSAJES_RECUPERAR['sin-lectura'].includes('sigue igual'));
});
