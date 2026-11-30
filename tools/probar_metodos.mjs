// Pruebas de «Mis métodos» (js/apoyo-datos.js): lista por hábito, ejemplos, método anotado en cada antojo y cuenta.
// Solo desarrollo. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_metodos.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

class AlmacenFalso {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const nuevoEntorno = () => (globalThis.localStorage = new AlmacenFalso());
const MIN = 60000;
const ap = await import('../js/apoyo-datos.js');
const datos = await import('../js/datos.js');
const t0 = new Date(2026, 10, 30, 21, 0).getTime();

test('métodos: empieza vacío y hay ejemplos para cada hábito', () => {
  nuevoEntorno();
  assert.deepEqual(ap.leerMetodos('alcohol'), []);
  for (const h of ['alcohol', 'tabaco', 'juego', 'otro']) assert.ok(ap.EJEMPLOS_METODOS[h].length >= 5, h);
  for (const h of Object.keys(ap.EJEMPLOS_METODOS)) for (const e of ap.EJEMPLOS_METODOS[h]) assert.ok(e.length <= ap.MAX_METODO, e);
});

test('métodos: se guardan por hábito, sin repetir y con límite', () => {
  nuevoEntorno();
  const r = ap.guardarMetodo({ habito: 'alcohol', nombre: '  Caminar un rato ' });
  assert.equal(r.ok, true);
  assert.equal(r.metodo.nombre, 'Caminar un rato');
  assert.equal(ap.guardarMetodo({ habito: 'alcohol', nombre: 'caminar un RATO' }).motivo, 'repetido');
  assert.equal(ap.guardarMetodo({ habito: 'tabaco', nombre: 'Caminar un rato' }).ok, true, 'en otro hábito sí');
  assert.equal(ap.leerMetodos('alcohol').length, 1);
  assert.equal(ap.leerMetodos('tabaco').length, 1);
  assert.throws(() => ap.guardarMetodo({ habito: 'alcohol', nombre: '   ' }), RangeError);
  for (let i = 0; i < ap.MAX_METODOS + 3; i++) ap.guardarMetodo({ habito: 'juego', nombre: 'M' + i });
  assert.equal(ap.leerMetodos('juego').length, ap.MAX_METODOS);
  assert.equal(ap.guardarMetodo({ habito: 'juego', nombre: 'Otro más' }).motivo, 'llenos');
});

test('métodos: el texto largo se corta y quitar uno no toca los demás', () => {
  nuevoEntorno();
  const largo = 'x'.repeat(200);
  const a = ap.guardarMetodo({ habito: 'alcohol', nombre: largo }).metodo;
  assert.equal(a.nombre.length, ap.MAX_METODO);
  const b = ap.guardarMetodo({ habito: 'alcohol', nombre: 'Ducharme' }).metodo;
  assert.equal(ap.quitarMetodo(a.id).ok, true);
  assert.deepEqual(ap.leerMetodos('alcohol').map((m) => m.id), [b.id]);
});

test('antojo: el método anotado en la espera pasa al antojo y sobrevive a quitarlo de la lista', () => {
  nuevoEntorno();
  datos.guardarAjustes({ ...datos.AJUSTES_INICIALES, habito: 'alcohol' });
  const m = ap.guardarMetodo({ habito: 'alcohol', nombre: 'Ducharme' }).metodo;
  ap.empezarEspera(10, t0, 'alcohol');
  assert.equal(ap.anotarMetodo(m.nombre).ok, true);
  assert.equal(ap.leerApoyo().espera.metodo, 'Ducharme');
  ap.consolidarEspera(t0 + 11 * MIN);
  assert.equal(ap.leerAntojos('alcohol')[0].metodo, 'Ducharme');
  ap.quitarMetodo(m.id);
  assert.equal(ap.leerAntojos('alcohol')[0].metodo, 'Ducharme', 'el antojo conserva el texto');
});

test('antojo: anotar el método después de parar la espera lo guarda en el último antojo; null lo borra', () => {
  nuevoEntorno();
  datos.guardarAjustes({ ...datos.AJUSTES_INICIALES, habito: 'alcohol' });
  ap.empezarEspera(10, t0, 'alcohol');
  ap.cerrarEsperaAntes('parada', t0 + 4 * MIN);
  assert.equal(ap.leerAntojos('alcohol')[0].metodo, null);
  ap.anotarMetodo('Salir a caminar diez minutos');
  assert.equal(ap.leerAntojos('alcohol')[0].metodo, 'Salir a caminar diez minutos');
  ap.anotarMetodo(null);
  assert.equal(ap.leerAntojos('alcohol')[0].metodo, null);
  assert.throws(() => ap.anotarMetodo('  '), RangeError);
});

test('antojo: sin espera ni antojos, anotar un método no inventa nada', () => {
  nuevoEntorno();
  assert.equal(ap.anotarMetodo('Ducharme').ok, true);
  assert.deepEqual(ap.leerApoyo().antojos, []);
  assert.equal(ap.leerApoyo().espera, null);
});

test('resumen: cuenta las veces y las que fueron «más suave», solo del hábito pedido, sin puntuar', () => {
  nuevoEntorno();
  datos.guardarAjustes({ ...datos.AJUSTES_INICIALES, habito: 'alcohol' });
  const antojo = (metodo, intensidad, h = 'alcohol', dia = 1) => {
    ap.empezarEspera(5, t0 + dia * 86400000, h);
    if (metodo) ap.anotarMetodo(metodo);
    if (intensidad) ap.anotarIntensidad(intensidad);
    ap.consolidarEspera(t0 + dia * 86400000 + 6 * MIN);
  };
  const cerrar = () => ap.cerrarEsperaTerminada();
  antojo('Ducharme', 'suave', 'alcohol', 1); cerrar();
  antojo('Ducharme', 'igual', 'alcohol', 2); cerrar();
  antojo('Caminar', 'suave', 'alcohol', 3); cerrar();
  antojo(null, 'suave', 'alcohol', 4); cerrar();
  antojo('Ducharme', 'suave', 'tabaco', 5); cerrar();
  assert.deepEqual(ap.resumenDeMetodos('alcohol'), [
    { metodo: 'Ducharme', veces: 2, suaves: 1 },
    { metodo: 'Caminar', veces: 1, suaves: 1 },
  ]);
  assert.deepEqual(ap.resumenDeMetodos('tabaco'), [{ metodo: 'Ducharme', veces: 1, suaves: 1 }]);
});

test('datos: lo que esta versión no entiende se conserva y los métodos mal formados se ignoran', () => {
  nuevoEntorno();
  localStorage.setItem(datos.CLAVES.apoyo, JSON.stringify({ futuro: 7, metodos: [{ id: 'a', habito: 'alcohol', nombre: 'Bien' }, { id: 'b', habito: 'alcohol' }, null, { id: 3, habito: 'x', nombre: 'n' }] }));
  assert.deepEqual(ap.leerMetodos('alcohol').map((m) => m.nombre), ['Bien']);
  ap.guardarMetodo({ habito: 'alcohol', nombre: 'Otro' });
  assert.equal(JSON.parse(localStorage.getItem(datos.CLAVES.apoyo)).futuro, 7);
});

test('copia: los métodos y el método de cada antojo viajan en la copia de seguridad (clave de Apoyo)', async () => {
  nuevoEntorno();
  const copia = await import('../js/copia.js');
  assert.ok(copia.CLAVES_COPIA.includes(datos.CLAVES.apoyo));
});
