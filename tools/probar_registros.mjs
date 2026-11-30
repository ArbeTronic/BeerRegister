// Pruebas de «Mis registros»: qué días se enseñan, en qué estado está cada uno, cómo se escribe cada fila y qué se dice al quitar algo.
// Solo desarrollo; el service worker no guarda tools/ en caché. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_registros.mjs
// Las horas son de Madrid: hoy es sábado 28 de noviembre de 2026, 21:30. Todas las cuentas están hechas a mano.
import test from 'node:test';
import assert from 'node:assert/strict';

const r = await import('../js/registros-datos.js');

const ms = (a, m, d, h = 0, mi = 0) => new Date(a, m - 1, d, h, mi).getTime();
const AHORA = ms(2026, 11, 28, 21, 30);
const reg = (id, ts, extra = {}) => ({ id, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null, ...extra });
const dia = (d, m = 11, a = 2026) => ms(a, m, d);

test('sin registros no se enseña ningún día (los días anteriores al primer dato no se conocen)', () => {
  assert.deepEqual(r.diasDeRegistros([], [], AHORA), { dias: [], hayMas: false });
  assert.deepEqual(r.diasDeRegistros([], [{ id: 'p', tipo: 'periodo', desde: dia(20), hasta: dia(22), cantidad: 3, ts: dia(23) }], AHORA), { dias: [], hayMas: false });
});

test('los días salen de hoy hacia atrás, sin pasar del primer registro, y el que no tiene registros también sale', () => {
  const registros = [reg('a', ms(2026, 11, 25, 20, 40)), reg('b', ms(2026, 11, 28, 19, 5))];
  const { dias, hayMas } = r.diasDeRegistros(registros, [], AHORA);
  assert.deepEqual(dias.map((d) => d.inicio), [dia(28), dia(27), dia(26), dia(25)]);
  assert.equal(hayMas, false);
  assert.deepEqual(dias.map((d) => d.registros.map((x) => x.id)), [['b'], [], [], ['a']]);
});

test('con muchos días se enseñan 7 y se avisa de que hay más; pidiendo más tramos salen todos', () => {
  const registros = [reg('a', ms(2026, 11, 18, 9)), reg('b', ms(2026, 11, 28, 9))];
  const siete = r.diasDeRegistros(registros, [], AHORA);
  assert.equal(siete.dias.length, 7);
  assert.equal(siete.dias.at(-1).inicio, dia(22));
  assert.equal(siete.hayMas, true);
  const catorce = r.diasDeRegistros(registros, [], AHORA, 14);
  assert.equal(catorce.dias.length, 11);
  assert.equal(catorce.dias.at(-1).inicio, dia(18));
  assert.equal(catorce.hayMas, false);
  const justo = r.diasDeRegistros(registros, [], AHORA, 11);
  assert.equal(justo.dias.length, 11);
  assert.equal(justo.hayMas, false, 'con 11 días justos no queda nada por enseñar');
});

test('dentro de un día, los registros van por hora aunque se hayan anotado en otro orden', () => {
  const registros = [reg('tarde', ms(2026, 11, 28, 22, 10)), reg('pronto', ms(2026, 11, 28, 18, 55)), reg('medio', ms(2026, 11, 28, 20, 20))];
  const { dias } = r.diasDeRegistros(registros, [], ms(2026, 11, 28, 23, 0));
  assert.deepEqual(dias[0].registros.map((x) => x.id), ['pronto', 'medio', 'tarde']);
});

test('el estado de cada día: con registros, pendiente (aún no han pasado 42 h), confirmado y marcado por un periodo tuyo', () => {
  const registros = [reg('a', ms(2026, 11, 23, 21)), reg('b', ms(2026, 11, 28, 20))];
  const periodos = [{ id: 'p', tipo: 'periodo', habito: 'alcohol', desde: ms(2026, 11, 25, 20), hasta: ms(2026, 11, 26, 2), cantidad: 2, ts: AHORA }];
  const { dias } = r.diasDeRegistros(registros, periodos, AHORA);
  const estado = Object.fromEntries(dias.map((d) => [new Date(d.inicio).getDate(), d.estado]));
  assert.deepEqual(estado, { 28: 'registros', 27: 'pendiente', 26: 'marcado', 25: 'marcado', 24: 'confirmado', 23: 'registros' });
  // El viernes 27 acaba el sábado 28 a las 00:00: se confirma 42 h después, el domingo 29 a las 18:00.
  assert.equal(dias[1].confirmaEn, ms(2026, 11, 29, 18));
  // El jueves 26 sin el periodo se habría confirmado el sábado 28 a las 18:00, que ya pasó.
  const sin = r.diasDeRegistros(registros, [], AHORA).dias;
  assert.equal(sin.find((d) => d.inicio === dia(26)).estado, 'confirmado');
});

test('un día se confirma a las 42 h justas, ni un minuto antes', () => {
  const registros = [reg('a', ms(2026, 11, 20, 12)), reg('b', ms(2026, 11, 28, 12))];
  const el27 = (ahora) => r.diasDeRegistros(registros, [], ahora).dias.find((d) => d.inicio === dia(27)).estado;
  assert.equal(el27(ms(2026, 11, 29, 17, 59)), 'pendiente');
  assert.equal(el27(ms(2026, 11, 29, 18, 0)), 'confirmado');
});

test('un registro con hora posterior a la actual (el reloj se retrasó) no se esconde', () => {
  const registros = [reg('a', ms(2026, 11, 27, 20)), reg('futuro', ms(2026, 11, 30, 10))];
  const { dias } = r.diasDeRegistros(registros, [], AHORA);
  assert.equal(dias[0].inicio, dia(30));
  assert.deepEqual(dias[0].registros.map((x) => x.id), ['futuro']);
  assert.ok(dias.some((d) => d.registros.some((x) => x.id === 'a')));
});

test('el cambio de hora no descuadra los días: el 25 de octubre de 2026 (25 h) y el 28 de marzo (23 h)', () => {
  const ahora = ms(2026, 10, 27, 12);
  const registros = [reg('antes', ms(2026, 10, 24, 23, 30)), reg('madrugada', ms(2026, 10, 25, 1, 30)), reg('noche', ms(2026, 10, 25, 23, 45)), reg('lunes', ms(2026, 10, 26, 0, 15))];
  const { dias } = r.diasDeRegistros(registros, [], ahora);
  const por = Object.fromEntries(dias.map((d) => [new Date(d.inicio).getDate(), d.registros.map((x) => x.id)]));
  assert.deepEqual(por, { 27: [], 26: ['lunes'], 25: ['madrugada', 'noche'], 24: ['antes'] });
  const marzo = r.diasDeRegistros([reg('a', ms(2026, 3, 27, 23)), reg('b', ms(2026, 3, 29, 1))], [], ms(2026, 3, 29, 12));
  assert.deepEqual(marzo.dias.map((d) => new Date(d.inicio).getDate()), [29, 28, 27]);
});

test('la cabecera de cada día: Hoy, Ayer y los demás con el día de la semana en mayúscula', () => {
  assert.equal(r.cabeceraDeDia(dia(28), AHORA), 'Hoy · sáb 28 nov');
  assert.equal(r.cabeceraDeDia(dia(27), AHORA), 'Ayer · vie 27 nov');
  assert.equal(r.cabeceraDeDia(dia(26), AHORA), 'Jue 26 nov');
  assert.equal(r.cabeceraDeDia(dia(23), AHORA), 'Lun 23 nov');
});

test('«N registros» en singular y plural, y nada si no hay', () => {
  assert.equal(r.textoDeCuenta(0), '');
  assert.equal(r.textoDeCuenta(1), '1 registro');
  assert.equal(r.textoDeCuenta(4), '4 registros');
});

test('las notas de los días sin registros dicen siempre «según tus datos» y cuándo se confirman', () => {
  const dias = r.diasDeRegistros([reg('a', ms(2026, 11, 23, 21)), reg('b', ms(2026, 11, 28, 20))], [], AHORA).dias;
  const nota = (d) => r.notaDeDia(dias.find((x) => x.inicio === dia(d)), AHORA);
  assert.equal(nota(28), null);
  assert.equal(nota(27), 'Sin registros. Se confirmará solo el dom 29 nov a las 18:00, si no anotas nada. Siempre «según tus datos».');
  assert.equal(nota(26), 'Día confirmado, según tus datos · automático.');
  // Hoy sin registros: todavía no hay nada que confirmar.
  const hoyVacio = r.diasDeRegistros([reg('a', ms(2026, 11, 27, 21))], [], AHORA).dias[0];
  assert.equal(hoyVacio.inicio, dia(28));
  assert.equal(r.notaDeDia(hoyVacio, AHORA), 'Todavía sin registros hoy. Un día se confirma solo cuando pasan 42 h desde que acaba.');
  // Un día marcado por un periodo tuyo no se «confirma» como vacío: la app no contradice lo que tú le has dicho.
  assert.equal(r.notaDeDia({ inicio: dia(25), estado: 'marcado' }, AHORA), 'Sin registros. Marcaste un periodo que incluye este día.');
});

test('una fila de registro: hora, unidad con mayúscula, ánimo, hora aproximada y el nombre accesible del botón', () => {
  const f = r.filaDeRegistro(reg('x', ms(2026, 11, 27, 21, 15), { animo: 'tenso' }), 'alcohol', 'Ayer · vie 27 nov');
  assert.deepEqual(f, {
    id: 'x',
    hora: '21:15',
    etiqueta: 'Bebida',
    sub: 'Ánimo: Tenso',
    quitar: 'Quitar el registro de las 21:15, Ayer · vie 27 nov',
    descripcion: 'el registro de las 21:15 (Ayer · vie 27 nov)',
  });
  assert.equal(r.filaDeRegistro(reg('y', AHORA), 'alcohol', 'Hoy').sub, 'Sin ánimo anotado');
  assert.equal(r.filaDeRegistro(reg('y', AHORA, { animo: 'bien', origen: 'aproximada' }), 'alcohol', 'Hoy').sub, 'Ánimo: Bien · Hora aproximada');
  assert.equal(r.filaDeRegistro(reg('y', AHORA, { animo: 'raro' }), 'alcohol', 'Hoy').sub, 'Sin ánimo anotado', 'un ánimo que no es de la lista no se enseña');
  assert.equal(r.filaDeRegistro(reg('y', AHORA, { animo: 'toString' }), 'alcohol', 'Hoy').sub, 'Sin ánimo anotado', 'ni uno que se llame como algo del lenguaje');
  assert.equal(r.filaDeRegistro(reg('y', AHORA), 'tabaco', 'Hoy').etiqueta, 'Cigarrillo');
  assert.equal(r.filaDeRegistro(reg('y', AHORA), 'juego', 'Hoy').etiqueta, 'Sesión');
  assert.equal(r.filaDeRegistro(reg('y', AHORA), 'otro', 'Hoy').etiqueta, 'Unidad');
  assert.ok(r.filaDeRegistro(reg('y', AHORA), 'alcohol', 'Hoy').quitar.startsWith('Quitar'), 'el nombre accesible empieza por el texto visible «Quitar»');
});

test('los periodos que marcó el usuario: el más reciente primero, con su cifra o sin ella', () => {
  const periodos = [
    { id: 'viejo', tipo: 'periodo', habito: 'alcohol', desde: dia(2, 11), hasta: dia(5, 11), cantidad: 9, ts: dia(6, 11) },
    { id: 'ayer', tipo: 'periodo', habito: 'alcohol', desde: dia(27), hasta: dia(28), cantidad: 1, ts: AHORA },
    { id: 'hueco', tipo: 'hueco', habito: 'alcohol', desde: ms(2026, 11, 20, 19, 30), hasta: ms(2026, 11, 20, 21, 30), cantidad: null, ts: dia(21) },
    { id: 'cero', tipo: 'periodo', habito: 'alcohol', desde: dia(22), hasta: dia(23), cantidad: 0, ts: dia(23) },
  ];
  const filas = r.filasDePeriodos(periodos, 'alcohol', AHORA);
  assert.deepEqual(filas.map((f) => f.id), ['ayer', 'cero', 'hueco', 'viejo']);
  assert.deepEqual(filas[0], {
    id: 'ayer',
    etiqueta: 'Ayer · vie 27 nov',
    sub: 'Estimación tuya: ~1 bebida',
    quitar: 'Quitar la estimación: Ayer · vie 27 nov',
    titulo: 'Quitar esta estimación',
    hecho: 'Estimación quitada.',
    descripcion: 'tu estimación de «Ayer · vie 27 nov»',
  });
  assert.equal(filas[1].sub, 'Estimación tuya: ~0 bebidas');
  assert.equal(filas[2].etiqueta, 'vie 20 nov · 19:30–21:30');
  assert.equal(filas[2].sub, 'Sin cifra tuya: «No recuerdo cuánto»');
  assert.equal(filas[2].titulo, 'Quitar este periodo');
  assert.equal(filas[2].hecho, 'Periodo quitado.');
  assert.equal(filas[2].descripcion, 'el periodo «vie 20 nov · 19:30–21:30»');
  assert.equal(filas[3].etiqueta, '2–4 nov');
  assert.equal(filas[3].sub, 'Estimación tuya: ~9 bebidas');
  assert.equal(r.filasDePeriodos(periodos, 'tabaco', AHORA)[0].sub, 'Estimación tuya: ~1 cigarrillo');
});

test('lo que dice la fila de Yo según haya datos o no', () => {
  assert.equal(r.textoDeFilaRegistros(false), 'Todavía no hay registros');
  assert.equal(r.textoDeFilaRegistros(true), 'Tus registros por días, para revisar o quitar');
});
