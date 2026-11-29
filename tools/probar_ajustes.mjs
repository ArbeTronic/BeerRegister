// Pruebas de los ajustes de «Mi pantalla» (Yo): tamaño del texto (js/escala.js) y ambiente del fondo (js/ambiente.js).
// Datos inventados y hora de Madrid fijada; las cuentas del ambiente están hechas a mano (ver más abajo). Uso: node --test tools/probar_ajustes.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ESCALAS, ESCALA_INICIAL, aplicarEscala, escalaValida } from '../js/escala.js';
import { AMBIENTES, FONDO_NEUTRO, MIN_SEMANAS_BASE, TEXTO_SIN_DATOS, ambienteValido, estadoDeAmbiente, fondoDeAmbiente, textoDeAmbiente } from '../js/ambiente.js';

const local = (a, m, d, h = 0, min = 0) => new Date(a, m - 1, d, h, min).getTime();

// ---------- Tamaño del texto
test('escala: tres tamaños con los valores de la maqueta', () => {
  assert.deepEqual(Object.keys(ESCALAS), ['n', 'g', 'x']);
  assert.deepEqual(
    Object.values(ESCALAS).map((e) => [e.nombre, e.valor]),
    [['Normal', 1], ['Grande', 1.15], ['Muy grande', 1.3]]
  );
  assert.equal(ESCALA_INICIAL, 'n');
});

test('escala: lo guardado que no sea uno de los tres se trata como Normal', () => {
  for (const id of ['n', 'g', 'x']) assert.equal(escalaValida(id), id);
  for (const malo of ['z', '', null, undefined, 1, {}, 'toString', '__proto__']) assert.equal(escalaValida(malo), 'n', String(malo));
});

test('escala: aplicarEscala pone --ts en la raíz', () => {
  const puesto = [];
  const raiz = { style: { setProperty: (k, v) => puesto.push([k, v]) } };
  aplicarEscala('g', raiz);
  aplicarEscala('x', raiz);
  aplicarEscala('n', raiz);
  aplicarEscala('rara', raiz);
  assert.deepEqual(puesto, [['--ts', '1.15'], ['--ts', '1.3'], ['--ts', '1'], ['--ts', '1']]);
});

// ---------- Ambiente: nombres, colores y textos (los de la maqueta)
test('ambiente: tres modos y el neutro por defecto', () => {
  assert.deepEqual(AMBIENTES, { neutro: 'Neutro', refleja: 'Refleja', acompana: 'Acompaña' });
  for (const id of Object.keys(AMBIENTES)) assert.equal(ambienteValido(id), id);
  for (const malo of ['x', null, undefined, '', 'toString']) assert.equal(ambienteValido(malo), 'neutro');
});

test('ambiente: el fondo de cada modo y estado', () => {
  assert.equal(FONDO_NEUTRO, '#F7F2E9');
  for (const estado of ['peor', 'estable', 'mejor', null]) assert.equal(fondoDeAmbiente('neutro', estado), '#F7F2E9', 'neutro ' + estado);
  assert.equal(fondoDeAmbiente('refleja', 'peor'), '#F8E7DD');
  assert.equal(fondoDeAmbiente('refleja', 'estable'), '#F7F2E9');
  assert.equal(fondoDeAmbiente('refleja', 'mejor'), '#E5F0E7');
  assert.equal(fondoDeAmbiente('acompana', 'peor'), '#E2EDF1');
  assert.equal(fondoDeAmbiente('acompana', 'estable'), '#F7F2E9');
  assert.equal(fondoDeAmbiente('acompana', 'mejor'), '#FFF0D2');
  // Sin datos (o con un modo o un estado que no existen), el fondo se queda neutro.
  assert.equal(fondoDeAmbiente('refleja', null), '#F7F2E9');
  assert.equal(fondoDeAmbiente('acompana', undefined), '#F7F2E9');
  assert.equal(fondoDeAmbiente('rara', 'peor'), '#F7F2E9');
  assert.equal(fondoDeAmbiente('refleja', 'rara'), '#F7F2E9');
});

test('ambiente: el texto de cada modo y estado', () => {
  assert.equal(textoDeAmbiente('neutro', 'peor'), 'Neutro (por defecto): el fondo no cambia. La aguja y el arco sí llevan color.');
  assert.equal(textoDeAmbiente('neutro', null), 'Neutro (por defecto): el fondo no cambia. La aguja y el arco sí llevan color.');
  assert.equal(textoDeAmbiente('refleja', 'peor'), 'Refleja: el fondo se tiñe de un tono cálido y suave. Es un barómetro, no un castigo.');
  assert.equal(textoDeAmbiente('refleja', 'estable'), 'Refleja: fondo neutro. Nada que señalar.');
  assert.equal(textoDeAmbiente('refleja', 'mejor'), 'Refleja: el fondo se aclara hacia un verde apagado. Informa, no premia.');
  assert.equal(textoDeAmbiente('acompana', 'peor'), 'Acompaña: el fondo se vuelve fresco y sereno para bajar la tensión justo cuando más falta hace.');
  assert.equal(textoDeAmbiente('acompana', 'estable'), 'Acompaña: fondo neutro.');
  assert.equal(textoDeAmbiente('acompana', 'mejor'), 'Acompaña: el fondo se calienta con una luz suave. Sin confeti.');
  assert.equal(TEXTO_SIN_DATOS, 'Sin datos todavía: el fondo se queda neutro.');
  assert.equal(textoDeAmbiente('refleja', null), TEXTO_SIN_DATOS);
  assert.equal(textoDeAmbiente('acompana', null), TEXTO_SIN_DATOS);
  assert.equal(textoDeAmbiente('rara', 'peor'), textoDeAmbiente('neutro', 'peor'));
});

// ---------- Ambiente: la tendencia sale de los datos del propio usuario
// «Ahora»: miércoles 25 de noviembre de 2026, 23:10. Las 12 semanas de «Todo» en Espejo son ventanas de 7 días que acaban hoy (k = 0), hace 7 días (k = 1)…:
// la ventana k va del día (19 nov − 7·k) al día (25 nov − 7·k), ambos incluidos. Las 8 primeras (k = 11 … 4) son la base de «tu media» y de «tu rango habitual»
// y las 4 últimas (k = 3 … 0), lo reciente. Una semana solo cuenta si empieza el día del primer registro o después.
const AHORA = local(2026, 11, 25, 23, 10);
let n = 0;
const reg = (ts) => ({ id: 'r' + ++n, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null });
// `cuantos` registros dentro de la ventana k (el primero, a las 08:00 de su primer día, y los demás cada hora a partir de ahí).
const semana = (k, cuantos) => Array.from({ length: cuantos }, (_, i) => reg(local(2026, 11, 19 - 7 * k, 8 + i)));
// Registros de las semanas k = desde … 0 con las cuentas dadas (de la más antigua a la más reciente).
const conSemanas = (cuentas) => cuentas.flatMap((c, i) => semana(cuentas.length - 1 - i, c));
const estado = (registros, periodos = []) => estadoDeAmbiente({ registros, periodos, ahora: AHORA, habito: 'alcohol' });

// Base [5, 6, 7, 8, 5, 6, 7, 8] → ordenada 5 5 6 6 7 7 8 8: el percentil 25 cae en la posición 1,75 (5 + 0,75 = 5,75) y el 75, en la 5,25 (7 + 0,25 = 7,25).
// Lo reciente es la media de las 4 últimas semanas.
const BASE = [5, 6, 7, 8, 5, 6, 7, 8];
test('ambiente: lo reciente dentro del rango habitual (5,75 a 7,25) es «estable»', () => {
  assert.equal(estado(conSemanas([...BASE, 6, 7, 6, 7])), 'estable'); // media 6,5
  assert.equal(estado(conSemanas([...BASE, 7, 7, 7, 7])), 'estable'); // 7
  assert.equal(estado(conSemanas([...BASE, 6, 6, 6, 6])), 'estable'); // 6
});

test('ambiente: por encima del rango, «peor»; por debajo, «mejor»', () => {
  assert.equal(estado(conSemanas([...BASE, 8, 8, 8, 8])), 'peor'); // 8 > 7,25
  assert.equal(estado(conSemanas([...BASE, 7, 8, 7, 8])), 'peor'); // 7,5 > 7,25
  assert.equal(estado(conSemanas([...BASE, 5, 5, 5, 5])), 'mejor'); // 5 < 5,75
  assert.equal(estado(conSemanas([...BASE, 5, 6, 5, 6])), 'mejor'); // 5,5 < 5,75
  assert.equal(estado(conSemanas([...BASE, 0, 0, 0, 0])), 'mejor'); // nada registrado en 4 semanas
});

test('ambiente: justo en el borde del rango sigue siendo «estable»', () => {
  assert.equal(estado(conSemanas([...BASE, 7, 7, 7, 8])), 'estable'); // 7,25 no pasa de 7,25
  assert.equal(estado(conSemanas([...BASE, 6, 6, 6, 5])), 'estable'); // 5,75 no baja de 5,75
});

test('ambiente: con lo estimado por ti (periodos) también cuenta', () => {
  // Misma base; en las 4 semanas recientes 7 registros cada una (7, dentro del rango) y un periodo estimado de 4 bebidas repartido sin tocar los registros.
  const registros = conSemanas([...BASE, 7, 7, 7, 7]);
  assert.equal(estado(registros), 'estable');
  // Un hueco «No recuerdo cuánto» sin historial comparable no se estima: no suma nada y el estado no cambia.
  const hueco = { id: 'h1', tipo: 'hueco', habito: 'alcohol', ts: AHORA, desde: local(2026, 11, 24, 12), hasta: local(2026, 11, 24, 18), cantidad: null };
  assert.equal(estado(registros, [hueco]), 'estable');
});

test('ambiente: sin base suficiente (menos de 4 semanas anteriores completas) no hay estado', () => {
  assert.equal(MIN_SEMANAS_BASE, 4);
  assert.equal(estado([]), null);
  assert.equal(estado(conSemanas([6, 6, 6])), null);
  assert.equal(estado(conSemanas([6, 6, 6, 6])), null); // 4 semanas: toda lectura sin base
  assert.equal(estado(conSemanas([6, 6, 6, 6, 6, 6, 6])), null); // 7 semanas: base de 3
  assert.equal(estado(conSemanas([6, 6, 6, 6, 6, 6, 6, 6])), 'estable'); // 8 semanas: base de 4 → ya se puede
  assert.equal(estado(conSemanas([6, 6, 6, 6, 6, 6, 6, 9])), 'peor');
});

test('ambiente: solo cuenta el hábito pedido', () => {
  const tabaco = conSemanas([...BASE, 8, 8, 8, 8]).map((r) => ({ ...r, habito: 'tabaco' }));
  assert.equal(estadoDeAmbiente({ registros: tabaco, periodos: [], ahora: AHORA, habito: 'tabaco' }), 'peor');
  assert.equal(estadoDeAmbiente({ registros: [], periodos: [], ahora: AHORA, habito: 'alcohol' }), null);
});
