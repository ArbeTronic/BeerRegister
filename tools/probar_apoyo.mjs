// Pruebas de los datos de Apoyo (js/apoyo-datos.js) y del chequeo de la mañana (js/chequeos-datos.js).
// Solo desarrollo; el service worker no guarda tools/ en caché. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_apoyo.mjs
// Usan un localStorage de mentira y datos inventados.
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
const nuevoEntorno = () => (globalThis.localStorage = new AlmacenFalso());
const t = (d, h = 0, m = 0, s = 0) => new Date(2026, 10, d, h, m, s).getTime();
const MIN = 60000;

const ap = await import('../js/apoyo-datos.js');
const ck = await import('../js/chequeos-datos.js');
const datos = await import('../js/datos.js');

// ---------- Teléfonos y personas
test('teléfonos: solo cifras y un «+» al principio', () => {
  assert.equal(ap.limpiarTelefono('+34 600 11 22 33'), '+34600112233');
  assert.equal(ap.limpiarTelefono('(944) 007-573'), '944007573');
  assert.equal(ap.limpiarTelefono('  '), '');
  assert.equal(ap.limpiarTelefono(null), '');
  assert.equal(ap.limpiarTelefono('600+112233'), '600112233', 'un «+» en medio no vale');
  assert.equal(ap.telefonoValido('+34600112233'), true);
  assert.equal(ap.telefonoValido('944007573'), true);
  assert.equal(ap.telefonoValido('12345'), false);
  assert.equal(ap.telefonoValido(''), false);
  assert.equal(ap.telefonoValido('abc'), false);
});

test('personas de confianza: hasta tres, con mensaje; se cambia y se quita por id', () => {
  const a = nuevoEntorno();
  assert.deepEqual(ap.leerApoyo().personas, []);
  const r1 = ap.guardarPersona({ nombre: ' Ana ', telefono: '600 11 22 33', mensaje: '' });
  assert.ok(r1.ok);
  assert.equal(r1.persona.nombre, 'Ana');
  assert.equal(r1.persona.telefono, '600112233');
  assert.equal(r1.persona.mensaje, ap.MENSAJES_EJEMPLO.a, 'sin mensaje se pone el primero de ejemplo');
  const r2 = ap.guardarPersona({ nombre: 'Luis', telefono: '+34611223344', mensaje: 'Hoy me está costando.' });
  const r3 = ap.guardarPersona({ nombre: 'Marta', telefono: '622334455', mensaje: ap.MENSAJES_EJEMPLO.c });
  assert.ok(r2.ok && r3.ok);
  assert.deepEqual(ap.guardarPersona({ nombre: 'Cuarta', telefono: '633445566' }), { ok: false, motivo: 'llenas' });
  assert.equal(ap.leerApoyo().personas.length, 3);
  const cambio = ap.guardarPersona({ id: r2.persona.id, nombre: 'Luis M.', telefono: '+34611223344', mensaje: 'Llámame.' });
  assert.ok(cambio.ok);
  const lista = ap.leerApoyo().personas;
  assert.equal(lista.length, 3);
  assert.equal(lista[1].nombre, 'Luis M.');
  assert.equal(lista[1].mensaje, 'Llámame.');
  assert.ok(ap.quitarPersona(r1.persona.id).ok);
  assert.deepEqual(ap.leerApoyo().personas.map((p) => p.nombre), ['Luis M.', 'Marta']);
  assert.deepEqual([...a.m.keys()], ['marea_apoyo_v1']);
  assert.throws(() => ap.guardarPersona({ nombre: '', telefono: '600112233' }), RangeError);
  assert.throws(() => ap.guardarPersona({ nombre: 'X', telefono: '12' }), RangeError);
});

// ---------- La espera
test('la espera se guarda con su hora de fin: sigue corriendo con la app cerrada', () => {
  nuevoEntorno();
  assert.deepEqual(ap.estadoDeEspera(null, t(25)), { fase: 'ninguna' });
  const t0 = t(25, 21, 0);
  assert.ok(ap.empezarEspera(10, t0, 'alcohol').ok);
  const e = ap.leerApoyo().espera;
  assert.equal(e.fin, t0 + 10 * MIN);
  const medio = ap.estadoDeEspera(e, t0 + 3 * MIN);
  assert.equal(medio.fase, 'en-curso');
  assert.equal(medio.restanteMs, 7 * MIN);
  assert.equal(medio.fraccion, 0.7);
  assert.equal(ap.estadoDeEspera(e, t0 + 10 * MIN).fase, 'terminada');
  assert.equal(ap.estadoDeEspera(e, t0 + 10 * MIN).restanteMs, 0);
  assert.throws(() => ap.empezarEspera(7, t0), RangeError);
});

test('al terminar la espera se anota una sola vez en «Mis antojos»', () => {
  nuevoEntorno();
  const t0 = t(25, 21, 0);
  ap.empezarEspera(10, t0, 'alcohol');
  assert.equal(ap.consolidarEspera(t0 + 9 * MIN).cambio, false, 'aún no ha terminado');
  assert.equal(ap.leerAntojos('alcohol').length, 0);
  assert.equal(ap.consolidarEspera(t0 + 10 * MIN).cambio, true);
  assert.equal(ap.consolidarEspera(t0 + 11 * MIN).cambio, false, 'no se duplica');
  const lista = ap.leerAntojos('alcohol');
  assert.equal(lista.length, 1);
  assert.deepEqual([lista[0].ts, lista[0].minutos, lista[0].como], [t0, 10, 'fin']);
  assert.equal(ap.leerApoyo().espera.registrada, true, 'sigue visible hasta que el usuario sale');
  ap.cerrarEsperaTerminada();
  assert.equal(ap.leerApoyo().espera, null);
  assert.equal(ap.leerAntojos('alcohol').length, 1, 'el antojo se queda');
});

test('parar la espera antes de que acabe anota los minutos que pasaron, sin redondear hacia arriba', () => {
  nuevoEntorno();
  const t0 = t(25, 21, 0);
  ap.empezarEspera(15, t0, 'alcohol');
  const r = ap.cerrarEsperaAntes('parada', t0 + 4 * MIN + 30000);
  assert.equal(r.minutos, 4);
  assert.equal(ap.leerApoyo().espera, null);
  assert.deepEqual(ap.leerAntojos('alcohol').map((a) => [a.minutos, a.como]), [[4, 'parada']]);
  ap.empezarEspera(5, t0 + 20 * MIN, 'alcohol');
  const corta = ap.cerrarEsperaAntes('registro', t0 + 20 * MIN + 30000);
  assert.equal(corta.minutos, 0);
  assert.equal(ap.textoDeMinutos(0), 'menos de 1 min');
  assert.equal(ap.textoDeMinutos(4), '4 min');
  assert.equal(ap.leerAntojos('alcohol')[0].como, 'registro', 'el más reciente va primero');
  assert.throws(() => ap.cerrarEsperaAntes('otro'), RangeError);
  assert.deepEqual(ap.cerrarEsperaAntes('parada', t0), { ok: true, cambio: false }, 'sin espera no hay nada que cerrar');
});

test('parar una espera que ya terminó no la duplica', () => {
  nuevoEntorno();
  const t0 = t(25, 21, 0);
  ap.empezarEspera(5, t0, 'alcohol');
  ap.consolidarEspera(t0 + 6 * MIN);
  ap.cerrarEsperaAntes('registro', t0 + 7 * MIN);
  assert.equal(ap.leerAntojos('alcohol').length, 1);
  assert.equal(ap.leerApoyo().espera, null);
});

test('cómo va: la intensidad se anota en la espera y llega al antojo', () => {
  nuevoEntorno();
  const t0 = t(25, 21, 0);
  ap.empezarEspera(10, t0, 'alcohol');
  ap.anotarIntensidad('suave');
  assert.equal(ap.leerApoyo().espera.intensidad, 'suave');
  ap.cerrarEsperaAntes('parada', t0 + 2 * MIN);
  assert.equal(ap.leerAntojos('alcohol')[0].intensidad, 'suave');
  ap.anotarIntensidad('fuerte');
  assert.equal(ap.leerAntojos('alcohol')[0].intensidad, 'fuerte', 'sin espera, se anota en el último antojo');
  assert.throws(() => ap.anotarIntensidad('rara'), RangeError);
});

test('mis antojos: cada hábito los suyos; borrar «Mis antojos» solo quita los del hábito indicado', () => {
  nuevoEntorno();
  ap.empezarEspera(5, t(25, 21), 'alcohol');
  ap.cerrarEsperaAntes('parada', t(25, 21, 2));
  ap.empezarEspera(5, t(26, 21), 'tabaco');
  ap.cerrarEsperaAntes('parada', t(26, 21, 2));
  assert.equal(ap.leerAntojos('alcohol').length, 1);
  assert.equal(ap.leerAntojos('tabaco').length, 1);
  ap.borrarAntojos('alcohol');
  assert.equal(ap.leerAntojos('alcohol').length, 0);
  assert.equal(ap.leerAntojos('tabaco').length, 1);
});

test('resumen para compartir: «registros» entra de serie y lo demás no', () => {
  nuevoEntorno();
  assert.deepEqual(ap.leerApoyo().resumen, { reg: true, sen: false, rum: false, por: false });
  ap.ponerEnResumen('sen', true);
  ap.ponerEnResumen('reg', false);
  assert.deepEqual(ap.leerApoyo().resumen, { reg: false, sen: true, rum: false, por: false });
  assert.throws(() => ap.ponerEnResumen('todo', true), RangeError);
});

test('apoyo: lo guardado que no se entiende se conserva y lo ilegible se guarda aparte', () => {
  const a = nuevoEntorno();
  a.setItem('marea_apoyo_v1', JSON.stringify({ futuro: 7, personas: 'raro' }));
  ap.ponerEnResumen('por', true);
  const crudo = JSON.parse(a.getItem('marea_apoyo_v1'));
  assert.equal(crudo.futuro, 7);
  assert.equal(crudo.personas, 'raro', 'lo que no se entiende se deja como está');
  assert.deepEqual(ap.leerApoyo().personas, []);
  const b = nuevoEntorno();
  b.setItem('marea_apoyo_v1', 'no es json');
  assert.equal(ap.leerApoyo().espera, null);
  assert.equal(b.getItem('marea_ilegible_marea_apoyo_v1'), 'no es json');
});

// ---------- Chequeo de la mañana
test('chequeo: una respuesta por día (la nueva sustituye a la de ese día) y nada si no se elige nada', () => {
  const a = nuevoEntorno();
  assert.deepEqual(ck.guardarChequeo({}), { ok: false, motivo: 'vacio' });
  assert.equal(a.length, 0, 'sin respuestas no se guarda nada');
  const r = ck.guardarChequeo({ sueno: 'regular', ts: t(25, 8) });
  assert.ok(r.ok);
  assert.equal(r.chequeo.dia, '2026-11-25');
  assert.equal(r.chequeo.despertar, null, 'todo es opcional');
  ck.guardarChequeo({ sueno: 'bien', despertar: 'tenso', ts: t(25, 9) });
  ck.guardarChequeo({ despertar: 'mal', ts: t(26, 7) });
  const lista = ck.leerChequeos();
  assert.deepEqual(lista.map((c) => [c.dia, c.sueno, c.despertar]), [['2026-11-25', 'bien', 'tenso'], ['2026-11-26', null, 'mal']]);
  assert.equal(ck.chequeoDe('2026-11-26').despertar, 'mal');
  assert.equal(ck.chequeoDe('2026-11-27'), null);
  assert.throws(() => ck.guardarChequeo({ sueno: 'genial' }), RangeError);
  assert.throws(() => ck.guardarChequeo({ despertar: 'bien2' }), RangeError);
  assert.ok(ck.quitarChequeo(lista[0].id).ok);
  assert.equal(ck.leerChequeos().length, 1);
  assert.deepEqual(ck.quitarChequeo('nope'), { ok: false, motivo: 'no-existe' });
});

test('chequeo: «por la mañana» es de las 5 h a las 13 h', () => {
  assert.equal(ck.esPorLaManana(t(25, 4, 59)), false);
  assert.equal(ck.esPorLaManana(t(25, 5)), true);
  assert.equal(ck.esPorLaManana(t(25, 12, 59)), true);
  assert.equal(ck.esPorLaManana(t(25, 13)), false);
});

test('chequeo: la tarjeta de Hoy solo sale encendido, por la mañana, sin hacer y sin «Ahora no» de hoy', () => {
  const on = { ...datos.AJUSTES_INICIALES, chequeo: true };
  const hecho = (dia) => [{ id: 'x', dia, ts: 1, sueno: 'bien', despertar: null }];
  assert.equal(ck.tocaElChequeo({ ahora: t(25, 8), ajustes: datos.AJUSTES_INICIALES, chequeos: [] }), false, 'apagado de serie');
  assert.equal(ck.tocaElChequeo({ ahora: t(25, 8), ajustes: on, chequeos: [] }), true);
  assert.equal(ck.tocaElChequeo({ ahora: t(25, 15), ajustes: on, chequeos: [] }), false, 'por la tarde no');
  assert.equal(ck.tocaElChequeo({ ahora: t(25, 8), ajustes: on, chequeos: hecho('2026-11-25') }), false, 'ya hecho hoy');
  assert.equal(ck.tocaElChequeo({ ahora: t(26, 8), ajustes: on, chequeos: hecho('2026-11-25') }), true, 'mañana vuelve');
  assert.equal(ck.tocaElChequeo({ ahora: t(25, 8), ajustes: { ...on, chequeoDescartado: '2026-11-25' }, chequeos: [] }), false, '«Ahora no» de hoy');
  assert.equal(ck.tocaElChequeo({ ahora: t(26, 8), ajustes: { ...on, chequeoDescartado: '2026-11-25' }, chequeos: [] }), true, 'el «Ahora no» de ayer no vale hoy');
});
