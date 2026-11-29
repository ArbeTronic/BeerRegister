// Pruebas del modo discreto (js/discreto.js): el atributo de la raíz, enseñar un momento y volver a ocultar, el aviso a quien lo escucha
// y el oyente de toques. Sin navegador: nodos, raíz y documento simulados, y el reloj de node:test. El dibujo (puntos) se prueba en Chrome (probar_yo.py).
// Uso: node --test tools/probar_discreto.mjs
import test, { afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { MASCARA_CIFRA, MASCARA_PALABRAS, VISTO_MS, alCambiarVisto, aplicarDiscreto, ensenarUnMomento, iniciarDiscreto, ocultarTodo } from '../js/discreto.js';

// Un nodo con classList mínima (el que necesita el módulo).
function nodo(nombre) {
  const clases = new Set();
  return { nombre, clases, classList: { add: (c) => clases.add(c), remove: (c) => clases.delete(c), contains: (c) => clases.has(c) } };
}
const visto = (n) => n.clases.has('visto');

beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
afterEach(() => {
  ocultarTodo();
  mock.timers.reset();
});

test('constantes: tres segundos y las dos máscaras de la maqueta', () => {
  assert.equal(VISTO_MS, 3000);
  assert.equal(MASCARA_CIFRA, '••');
  assert.equal(MASCARA_PALABRAS, '••••••••••••');
});

test('aplicarDiscreto: solo un true de verdad lo enciende', () => {
  const puestos = [];
  const raiz = { setAttribute: (k, v) => puestos.push(['pone', k, v]), removeAttribute: (k) => puestos.push(['quita', k]) };
  aplicarDiscreto(true, raiz);
  aplicarDiscreto(false, raiz);
  for (const raro of [undefined, null, 'true', 1, {}, []]) aplicarDiscreto(raro, raiz);
  assert.deepEqual(puestos[0], ['pone', 'data-discreto', '']);
  assert.equal(puestos.filter((p) => p[0] === 'pone').length, 1);
  assert.equal(puestos.length, 8);
});

test('ensenarUnMomento: visible tres segundos justos y luego oculto solo', () => {
  const a = nodo('a');
  const b = nodo('b');
  ensenarUnMomento([a, b]);
  assert.ok(visto(a) && visto(b));
  mock.timers.tick(VISTO_MS - 1);
  assert.ok(visto(a) && visto(b), 'a los 2999 ms sigue visible');
  mock.timers.tick(1);
  assert.ok(!visto(a) && !visto(b), 'a los 3000 ms se oculta');
});

test('ensenarUnMomento: tocar otra vez reinicia la cuenta de ese nodo y no la de los demás', () => {
  const a = nodo('a');
  const b = nodo('b');
  ensenarUnMomento([a, b]);
  mock.timers.tick(2000);
  ensenarUnMomento([a]);
  mock.timers.tick(1000);
  assert.ok(!visto(b), 'b se oculta a sus 3 s');
  assert.ok(visto(a), 'a sigue: la cuenta empezó de nuevo');
  mock.timers.tick(1999);
  assert.ok(visto(a));
  mock.timers.tick(1);
  assert.ok(!visto(a), 'a se oculta 3 s después del segundo toque');
});

test('ensenarUnMomento: sin nodos no hace nada ni avisa', () => {
  let avisos = 0;
  const dejar = alCambiarVisto(() => avisos++);
  ensenarUnMomento([]);
  assert.equal(avisos, 0);
  dejar();
});

test('alCambiarVisto: avisa al enseñar y al ocultar, y deja de avisar al darse de baja', () => {
  const a = nodo('a');
  const estados = [];
  const dejar = alCambiarVisto(() => estados.push(visto(a)));
  ensenarUnMomento([a]);
  assert.deepEqual(estados, [true]);
  mock.timers.tick(VISTO_MS);
  assert.deepEqual(estados, [true, false]);
  dejar();
  ensenarUnMomento([a]);
  mock.timers.tick(VISTO_MS);
  assert.deepEqual(estados, [true, false], 'ya no se entera');
});

test('ocultarTodo: oculta ya, avisa y cancela las cuentas pendientes', () => {
  const a = nodo('a');
  const b = nodo('b');
  let avisos = 0;
  const dejar = alCambiarVisto(() => avisos++);
  ensenarUnMomento([a, b]);
  avisos = 0;
  ocultarTodo();
  assert.ok(!visto(a) && !visto(b));
  assert.equal(avisos, 1);
  mock.timers.tick(VISTO_MS * 2);
  assert.equal(avisos, 1, 'las cuentas canceladas no avisan después');
  ocultarTodo();
  assert.equal(avisos, 1, 'sin nada visible no avisa');
  dejar();
});

test('aplicarDiscreto: al encender o apagar, lo que se estaba enseñando se oculta en el acto', () => {
  const raiz = { setAttribute() {}, removeAttribute() {} };
  const a = nodo('a');
  ensenarUnMomento([a]);
  aplicarDiscreto(false, raiz);
  assert.ok(!visto(a));
  ensenarUnMomento([a]);
  aplicarDiscreto(true, raiz);
  assert.ok(!visto(a));
});

// ---------- El oyente de toques
// Un documento simulado: guarda el oyente de «click» y dice si el modo está encendido.
function documentoFalso() {
  const doc = {
    oyentes: [],
    encendido: false,
    addEventListener: (tipo, fn) => doc.oyentes.push([tipo, fn]),
    documentElement: { hasAttribute: (k) => k === 'data-discreto' && doc.encendido },
  };
  return doc;
}
// Un origen de toque: closest(selector) devuelve lo que se le haya dicho para ese selector.
const origen = (mapa) => ({ closest: (selector) => mapa[selector] ?? null });

const DOC = documentoFalso();

test('iniciarDiscreto: un solo oyente de click, aunque se llame varias veces o con otro documento', () => {
  iniciarDiscreto(DOC);
  iniciarDiscreto(DOC);
  const otro = documentoFalso();
  iniciarDiscreto(otro);
  assert.equal(DOC.oyentes.length, 1);
  assert.equal(DOC.oyentes[0][0], 'click');
  assert.equal(otro.oyentes.length, 0);
});

const tocar = (evento) => DOC.oyentes[0][1](evento);

test('toques: con el modo apagado no enseñan nada', () => {
  DOC.encendido = false;
  const p = nodo('p');
  tocar({ target: origen({ '.privado': p }) });
  assert.ok(!visto(p));
});

test('toques: un privado suelto se enseña un momento y se oculta solo', () => {
  DOC.encendido = true;
  const p = nodo('p');
  tocar({ target: origen({ '.privado': p }) });
  assert.ok(visto(p));
  mock.timers.tick(VISTO_MS);
  assert.ok(!visto(p));
});

test('toques: dentro de un grupo, tocar en cualquier sitio enseña todo lo privado del grupo, una sola vez cada uno', () => {
  DOC.encendido = true;
  const p1 = nodo('p1');
  const p2 = nodo('p2');
  const grupo = { querySelectorAll: (s) => (s === '.privado' ? [p1, p2] : []) };
  // Tocando el propio grupo (el botón de la vista previa)…
  tocar({ target: origen({ '[data-privado-grupo]': grupo }) });
  assert.ok(visto(p1) && visto(p2));
  mock.timers.tick(VISTO_MS);
  assert.ok(!visto(p1) && !visto(p2));
  // …y tocando uno de los privados de dentro: no se duplica nada.
  let avisos = 0;
  const dejar = alCambiarVisto(() => avisos++);
  tocar({ target: origen({ '[data-privado-grupo]': grupo, '.privado': p1 }) });
  assert.ok(visto(p1) && visto(p2));
  assert.equal(avisos, 1, 'un solo aviso por toque');
  mock.timers.tick(VISTO_MS);
  assert.ok(!visto(p1) && !visto(p2));
  dejar();
});

test('toques: un privado fuera de la lista del grupo también se enseña; fuera de todo, o sin objetivo, no pasa nada', () => {
  DOC.encendido = true;
  const dentro = nodo('dentro');
  const fuera = nodo('fuera');
  const grupo = { querySelectorAll: () => [dentro] };
  tocar({ target: origen({ '[data-privado-grupo]': grupo, '.privado': fuera }) });
  assert.ok(visto(dentro) && visto(fuera));
  mock.timers.tick(VISTO_MS);
  let avisos = 0;
  const dejar = alCambiarVisto(() => avisos++);
  tocar({ target: origen({}) });
  tocar({ target: null });
  tocar({ target: {} });
  assert.equal(avisos, 0);
  dejar();
});
