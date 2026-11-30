// Pruebas de los datos del bloqueo con PIN (js/pin.js): crear, comprobar y quitar; que el PIN no se guarda en claro; que cada PIN lleva su sal;
// que lo guardado es de verdad PBKDF2-SHA256 (se contrasta con la implementación de Node); y que lo que no se entiende se trata como «no hay PIN» sin tocarlo.
// Solo desarrollo; el service worker no guarda tools/ en caché. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_pin.mjs
// Usan un localStorage de mentira y PIN inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync } from 'node:crypto';

class AlmacenFalso {
  constructor() {
    this.m = new Map();
    this.fallaAlGuardar = false;
    this.fallaAlQuitar = false;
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
    if (this.fallaAlGuardar) throw new Error('lleno');
    this.m.set(k, String(v));
  }
  removeItem(k) {
    if (this.fallaAlQuitar) throw new Error('no se puede');
    this.m.delete(k);
  }
}
const nuevoEntorno = () => (globalThis.localStorage = new AlmacenFalso());
const CLAVE = 'marea_pin_v1';

const pin = await import('../js/pin.js');
const hex = (b) => Buffer.from(b).toString('hex');
const guardado = () => JSON.parse(localStorage.getItem(CLAVE));

test('el formato: exactamente 4 cifras, como texto', () => {
  for (const bueno of ['0000', '0123', '1234', '9999']) assert.equal(pin.esPinValido(bueno), true, bueno);
  for (const malo of ['', '123', '12345', 'abcd', '12a4', ' 123', '123 ', '12 34', '-123', '１２３４', '١٢٣٤', '1234\n', 1234, null, undefined, [], {}, true]) {
    assert.equal(pin.esPinValido(malo), false, JSON.stringify(malo));
  }
});

test('crear y comprobar: el bueno entra, el malo no, y los ceros del principio cuentan', async () => {
  nuevoEntorno();
  assert.equal(pin.hayPin(), false, 'de serie no hay PIN');
  assert.deepEqual(await pin.comprobarPin('1234'), { ok: false, motivo: 'sin-pin' });
  assert.deepEqual(await pin.crearPin('0427'), { ok: true });
  assert.equal(pin.hayPin(), true);
  assert.deepEqual(await pin.comprobarPin('0427'), { ok: true });
  for (const malo of ['0428', '4270', '0042', '7240', '1234', '0000']) assert.deepEqual(await pin.comprobarPin(malo), { ok: false, motivo: 'incorrecto' }, malo);
  assert.deepEqual(await pin.comprobarPin('427'), { ok: false, motivo: 'formato' }, 'sin el cero del principio no es el mismo PIN (y ni siquiera tiene 4 cifras)');
  assert.deepEqual(await pin.comprobarPin(427), { ok: false, motivo: 'formato' });
});

test('crear: lo que no es un PIN de 4 cifras no se guarda', async () => {
  nuevoEntorno();
  for (const malo of ['123', '12345', 'abcd', '', null, 1234]) {
    assert.deepEqual(await pin.crearPin(malo), { ok: false, motivo: 'formato' }, JSON.stringify(malo));
  }
  assert.equal(localStorage.getItem(CLAVE), null, 'no queda nada guardado');
  assert.equal(pin.hayPin(), false);
});

test('el PIN no se guarda en claro: solo una huella con su sal', async () => {
  nuevoEntorno();
  await pin.crearPin('4827');
  const r = guardado();
  assert.deepEqual(Object.keys(r).sort(), ['alg', 'huella', 'it', 'sal', 'v']);
  assert.equal(r.v, 1);
  assert.equal(r.alg, 'PBKDF2-SHA256');
  assert.equal(r.it, pin.ITERACIONES);
  assert.match(r.sal, /^[0-9a-f]{32}$/);
  assert.match(r.huella, /^[0-9a-f]{64}$/);
  for (const [k, v] of Object.entries(r)) assert.notEqual(String(v), '4827', `el campo «${k}» no es el PIN`);
  assert.equal(localStorage.length, 1, 'y no deja ninguna otra clave');
  assert.ok(![...localStorage.m.keys()].some((k) => k.includes('4827')), 'ni el nombre de la clave lo dice');
});

test('lo guardado es PBKDF2-SHA256 de verdad (se contrasta con la implementación de Node)', async () => {
  nuevoEntorno();
  await pin.crearPin('3071');
  const r = guardado();
  const esperado = pbkdf2Sync(Buffer.from('3071', 'utf8'), Buffer.from(r.sal, 'hex'), r.it, 32, 'sha256');
  assert.equal(r.huella, esperado.toString('hex'));
  assert.notEqual(r.huella, pbkdf2Sync(Buffer.from('3072', 'utf8'), Buffer.from(r.sal, 'hex'), r.it, 32, 'sha256').toString('hex'));
});

test('un registro hecho con otras vueltas también se comprueba (no se rompe si algún día suben)', async () => {
  nuevoEntorno();
  const sal = Buffer.from('00112233445566778899aabbccddeeff', 'hex');
  const huella = pbkdf2Sync(Buffer.from('2580', 'utf8'), sal, 1000, 32, 'sha256');
  localStorage.setItem(CLAVE, JSON.stringify({ v: 1, alg: 'PBKDF2-SHA256', it: 1000, sal: sal.toString('hex'), huella: hex(huella) }));
  assert.equal(pin.hayPin(), true);
  assert.deepEqual(await pin.comprobarPin('2580'), { ok: true });
  assert.deepEqual(await pin.comprobarPin('2581'), { ok: false, motivo: 'incorrecto' });
});

test('cada PIN lleva su sal: el mismo PIN dos veces da huellas distintas', async () => {
  nuevoEntorno();
  await pin.crearPin('1111');
  const a = guardado();
  await pin.crearPin('1111');
  const b = guardado();
  assert.notEqual(a.sal, b.sal);
  assert.notEqual(a.huella, b.huella);
  assert.deepEqual(await pin.comprobarPin('1111'), { ok: true });
});

test('cambiar el PIN sustituye al anterior: el viejo ya no vale', async () => {
  nuevoEntorno();
  await pin.crearPin('1357');
  await pin.crearPin('2468');
  assert.deepEqual(await pin.comprobarPin('2468'), { ok: true });
  assert.deepEqual(await pin.comprobarPin('1357'), { ok: false, motivo: 'incorrecto' });
});

test('quitar: ya no hay PIN, y quitarlo sin tenerlo no es un error', async () => {
  nuevoEntorno();
  await pin.crearPin('9086');
  assert.deepEqual(pin.quitarPin(), { ok: true });
  assert.equal(pin.hayPin(), false);
  assert.equal(localStorage.getItem(CLAVE), null);
  assert.deepEqual(await pin.comprobarPin('9086'), { ok: false, motivo: 'sin-pin' });
  assert.deepEqual(pin.quitarPin(), { ok: true });
});

test('quitar y crear sin poder cambiar lo guardado: lo dicen y no fingen', async () => {
  nuevoEntorno();
  await pin.crearPin('5555');
  const antes = localStorage.getItem(CLAVE);
  localStorage.fallaAlQuitar = true;
  assert.deepEqual(pin.quitarPin(), { ok: false, motivo: 'no-guardado' });
  assert.equal(localStorage.getItem(CLAVE), antes, 'el PIN sigue ahí');
  assert.equal(pin.hayPin(), true);
  localStorage.fallaAlQuitar = false;
  localStorage.fallaAlGuardar = true;
  assert.deepEqual(await pin.crearPin('6666'), { ok: false, motivo: 'no-guardado' });
  assert.equal(localStorage.getItem(CLAVE), antes, 'y el PIN de antes no se pisa');
  assert.deepEqual(await pin.comprobarPin('5555'), { ok: true });
  // Sin almacenamiento del todo.
  globalThis.localStorage = undefined;
  assert.deepEqual(pin.quitarPin(), { ok: false, motivo: 'no-guardado' });
  assert.equal(pin.hayPin(), false);
  assert.deepEqual(await pin.crearPin('7777'), { ok: false, motivo: 'no-guardado' });
});

test('sin WebCrypto no se puede crear ni comprobar, y lo dice (no se cuela ni se cuelga)', async () => {
  nuevoEntorno();
  await pin.crearPin('1212');
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true });
  try {
    assert.deepEqual(await pin.crearPin('3434'), { ok: false, motivo: 'sin-cripto' });
    assert.deepEqual(await pin.comprobarPin('1212'), { ok: false, motivo: 'sin-cripto' });
    assert.equal(pin.hayPin(), true, 'el PIN guardado sigue siendo un PIN');
  } finally {
    Object.defineProperty(globalThis, 'crypto', original);
  }
  assert.deepEqual(await pin.comprobarPin('1212'), { ok: true });
});

const BUENO = { v: 1, alg: 'PBKDF2-SHA256', it: 1000, sal: '00112233445566778899aabbccddeeff', huella: 'ab'.repeat(32) };
test('lo guardado que no tiene la forma exacta se trata como «no hay PIN» y no se toca', async () => {
  nuevoEntorno();
  const raros = [
    { ...BUENO, v: 2 },
    { ...BUENO, v: '1' },
    { ...BUENO, alg: 'SHA-1' },
    { ...BUENO, it: 999 },
    { ...BUENO, it: 2000001 },
    { ...BUENO, it: 1000.5 },
    { ...BUENO, it: '1000' },
    { ...BUENO, it: null },
    { ...BUENO, sal: '00112233' },
    { ...BUENO, sal: 'ZZ112233445566778899aabbccddeeff' },
    { ...BUENO, sal: '00112233445566778899AABBCCDDEEFF' },
    { ...BUENO, sal: 12 },
    { ...BUENO, huella: 'ab'.repeat(31) },
    { ...BUENO, huella: 'zz'.repeat(32) },
    { ...BUENO, huella: null },
    { v: 1, alg: 'PBKDF2-SHA256', it: 1000 },
    {},
    [],
    [BUENO],
    'texto',
    42,
    null,
  ];
  for (const raro of raros) {
    const texto = JSON.stringify(raro);
    localStorage.setItem(CLAVE, texto);
    assert.equal(pin.hayPin(), false, texto);
    assert.deepEqual(await pin.comprobarPin('1234'), { ok: false, motivo: 'sin-pin' }, texto);
    assert.equal(localStorage.getItem(CLAVE), texto, 'no se toca lo guardado: ' + texto);
  }
  // Sigue valiendo el registro bueno de verdad.
  localStorage.setItem(CLAVE, JSON.stringify(BUENO));
  assert.equal(pin.hayPin(), true);
});

test('lo guardado que ni siquiera es JSON no cuenta como PIN y se conserva aparte', async () => {
  nuevoEntorno();
  localStorage.setItem(CLAVE, '{no es json');
  assert.equal(pin.hayPin(), false);
  assert.deepEqual(await pin.comprobarPin('1234'), { ok: false, motivo: 'sin-pin' });
  assert.equal(localStorage.getItem(CLAVE), '{no es json', 'lo guardado no se toca');
  assert.equal(localStorage.getItem('marea_ilegible_' + CLAVE), '{no es json', 'y se guarda una copia aparte, como el resto de datos');
});

test('un PIN creado a mano mal escrito no abre: la huella tocada ya no coincide', async () => {
  nuevoEntorno();
  await pin.crearPin('8642');
  const r = guardado();
  const tocada = { ...r, huella: (r.huella[0] === 'a' ? 'b' : 'a') + r.huella.slice(1) };
  localStorage.setItem(CLAVE, JSON.stringify(tocada));
  assert.deepEqual(await pin.comprobarPin('8642'), { ok: false, motivo: 'incorrecto' });
  const otraSal = { ...r, sal: (r.sal[0] === 'a' ? 'b' : 'a') + r.sal.slice(1) };
  localStorage.setItem(CLAVE, JSON.stringify(otraSal));
  assert.deepEqual(await pin.comprobarPin('8642'), { ok: false, motivo: 'incorrecto' });
});

test('las vueltas de la huella son las que dice el módulo, y no menos de 100 000', () => {
  assert.ok(pin.ITERACIONES >= 100000);
  assert.equal(pin.CIFRAS, 4);
});
