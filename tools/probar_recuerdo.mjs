// Pruebas de js/recuerdo.js (lo que calculas del pasado frente a lo que anotas). Funciones puras: sin DOM ni navegador.
// Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_recuerdo.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIAS_DE_RELEVO, contrasteConElPasado, diasRegistrados, lineaPonderada, pesoDelRecuerdo, recuerdoPrevio } from '../js/recuerdo.js';

const dia = (a, m, d, h = 12) => new Date(a, m - 1, d, h).getTime();
const AHORA = dia(2026, 12, 19, 11);
const reg = (ts) => ({ id: 'r' + ts, tipo: 'registro', habito: 'alcohol', ts });
// Un periodo de antes: del 1 al 30 de septiembre (30 días), 60 en total → 2 al día.
const sept = { id: 'p1', tipo: 'periodo', habito: 'alcohol', ts: 1, desde: dia(2026, 9, 1, 0), hasta: dia(2026, 10, 1, 0), cantidad: 60 };
// Registros: n días completos, 1 al día, hasta ayer (18 dic).
const registrosDe = (n, porDia = 1) => {
  const r = [];
  for (let i = n; i >= 1; i--) for (let k = 0; k < porDia; k++) r.push(reg(dia(2026, 12, 19 - i, 10 + k)));
  return r;
};

test('recuerdoPrevio: sin periodos con cifra no hay recuerdo; un hueco no cuenta', () => {
  assert.equal(recuerdoPrevio([], []).ok, false);
  assert.equal(recuerdoPrevio([{ ...sept, tipo: 'hueco', cantidad: null }], []).ok, false);
});

test('recuerdoPrevio: 60 en 30 días son 2 por día', () => {
  const r = recuerdoPrevio([sept], []);
  assert.equal(r.ok, true);
  assert.equal(r.dias, 30);
  assert.equal(r.porDia, 2);
});

test('recuerdoPrevio: varios periodos se promedian por días, no por periodo', () => {
  const corto = { id: 'p2', tipo: 'periodo', habito: 'alcohol', ts: 1, desde: dia(2026, 10, 1, 0), hasta: dia(2026, 10, 11, 0), cantidad: 0 }; // 10 días, 0
  const r = recuerdoPrevio([sept, corto], []);
  assert.equal(r.dias, 40);
  assert.equal(r.porDia, 60 / 40);
});

test('recuerdoPrevio: solo cuenta lo que acaba antes de tu primer día con registros', () => {
  const dentro = { id: 'p3', tipo: 'periodo', habito: 'alcohol', ts: 1, desde: dia(2026, 12, 10, 0), hasta: dia(2026, 12, 15, 0), cantidad: 5 };
  const regs = registrosDe(12);
  assert.equal(recuerdoPrevio([dentro], regs).ok, false, 'ese tiene registros dentro: es del índice de siempre');
  assert.equal(recuerdoPrevio([sept, dentro], regs).dias, 30);
});

test('diasRegistrados: días completos hasta ayer; el primer día es hoy → 0', () => {
  assert.equal(diasRegistrados([], AHORA), 0);
  assert.equal(diasRegistrados([reg(dia(2026, 12, 19, 8))], AHORA), 0);
  assert.equal(diasRegistrados(registrosDe(5), AHORA), 5);
});

test('pesoDelRecuerdo: 1 el primer día, lineal, 0 a los 28 y no baja de 0', () => {
  assert.equal(DIAS_DE_RELEVO, 28);
  assert.equal(pesoDelRecuerdo(0), 1);
  assert.equal(pesoDelRecuerdo(14), 0.5);
  assert.equal(pesoDelRecuerdo(28), 0);
  assert.equal(pesoDelRecuerdo(60), 0);
});

test('lineaPonderada: sin recuerdo no hay línea; sin días registrados es solo tu recuerdo', () => {
  assert.equal(lineaPonderada(registrosDe(10), [], AHORA).ok, false);
  const l = lineaPonderada([], [sept], AHORA);
  assert.equal(l.ok, true);
  assert.equal(l.valor, 2);
  assert.equal(l.pesoRecuerdo, 1);
  assert.equal(l.texto, '100 % lo que calculaste, 0 % lo que anotas');
});

test('lineaPonderada: a los 14 días, mitad y mitad; a los 28, solo lo anotado', () => {
  const a14 = lineaPonderada(registrosDe(14, 1), [sept], AHORA);
  assert.equal(a14.pesoRecuerdo, 0.5);
  assert.equal(a14.valor, 0.5 * 2 + 0.5 * 1);
  assert.equal(a14.texto, '50 % lo que calculaste, 50 % lo que anotas');
  const a28 = lineaPonderada(registrosDe(28, 1), [sept], AHORA);
  assert.equal(a28.pesoRecuerdo, 0);
  assert.equal(a28.valor, 1);
});

test('contraste: hasta 7 días registrados dice cuántos faltan y no compara', () => {
  const c = contrasteConElPasado(registrosDe(3), [sept], AHORA);
  assert.equal(c.ok, false);
  assert.equal(c.motivo, 'pocos-dias');
  assert.equal(c.faltan, 4);
  assert.equal(contrasteConElPasado(registrosDe(10), [], AHORA).motivo, 'sin-recuerdo');
});

test('contraste: calculabas 2 al día y anotas 1 → «Calculabas más», sin veredicto sobre cuál es cierto', () => {
  const c = contrasteConElPasado(registrosDe(10, 1), [sept], AHORA);
  assert.equal(c.ok, true);
  assert.equal(c.calculabas, 2);
  assert.equal(c.anotas, 1);
  assert.equal(c.veredicto, 'subregistraste');
  assert.equal(c.chip, 'Calculabas más');
  assert.ok(c.nota.includes('no dice cuál'));
  assert.equal(c.anchoCalculabas, 100);
  assert.equal(c.anchoAnotas, 50);
});

test('contraste: en el otro sentido y cuando coinciden', () => {
  const mas = contrasteConElPasado(registrosDe(10, 3), [sept], AHORA);
  assert.equal(mas.veredicto, 'subestimaste');
  assert.equal(mas.chip, 'Calculabas menos');
  const igual = contrasteConElPasado(registrosDe(10, 2), [sept], AHORA);
  assert.equal(igual.veredicto, 'acertaste');
  assert.equal(igual.chip, 'Coincide');
});

// ---------- En las gráficas (semana y mes): una línea violeta aparte de «tu media»
import { modeloDe } from '../js/espejo.js';
import { capasDe } from '../js/grafica.js';

test('gráfica de la semana: con recuerdo previo lleva la línea ponderada y su leyenda; sin él, no', () => {
  const con = modeloDe('semana', { registros: registrosDe(10, 1), periodos: [sept], ahora: AHORA, habito: 'alcohol' });
  assert.ok(con.grafica.ponderada > 1 && con.grafica.ponderada < 2, 'entre lo que anotas y lo que calculabas');
  assert.ok(con.leyenda.some((l) => l.clave === 'ponderada'));
  assert.ok(con.lectura.sub.includes('Línea violeta') && con.lectura.sub.includes('La calcula la app'));
  assert.ok(con.grafica.media !== null, 'tu media sigue aparte, solo con lo anotado');
  assert.ok(Math.abs(con.grafica.media - 1) < 1e-9);
  const sin = modeloDe('semana', { registros: registrosDe(10, 1), periodos: [], ahora: AHORA, habito: 'alcohol' });
  assert.equal(sin.grafica.ponderada, null);
  assert.ok(!sin.leyenda.some((l) => l.clave === 'ponderada'));
});

test('gráfica del mes: la línea ponderada se dibuja como un trazo horizontal y se ve en la escala', () => {
  const m = modeloDe('mes', { registros: registrosDe(3, 1), periodos: [sept], ahora: AHORA, habito: 'alcohol' });
  assert.ok(m.grafica.ponderada > 1.5, 'con 3 días registrados pesa casi todo el recuerdo');
  assert.ok(m.grafica.ymax >= 2, 'la escala llega a lo que calculabas');
  const c = capasDe(m.grafica);
  assert.match(c.ponderada, /^M [\d.]+ [\d.]+ L [\d.]+ [\d.]+$/);
  const otra = capasDe({ ...m.grafica, ponderada: null });
  assert.equal(otra.ponderada, '');
});

test('semana sin recuerdo previo: la gráfica es la de siempre', () => {
  const m = modeloDe('mes', { registros: registrosDe(10, 1), periodos: [], ahora: AHORA, habito: 'alcohol' });
  assert.equal(m.grafica.ponderada, null);
});

// ---------- En la tarjeta del índice de autoengaño (con el DOM mínimo de tools/dom_falso.mjs)
import { instalarDomFalso } from './dom_falso.mjs';
instalarDomFalso();
const { crearIndice } = await import('../js/espejo-tarjetas.js');
const { indice } = await import('../js/espejo-senales.js');

test('índice: la fila «Antes de usar la app» sale con el contraste, el peso y la nota de que no dice cuál es cierta', () => {
  const t = crearIndice({ alMarcar() {} });
  const regs = registrosDe(10, 1);
  t.poner(indice([sept], regs, AHORA), contrasteConElPasado(regs, [sept], AHORA), lineaPonderada(regs, [sept], AHORA));
  const texto = t.nodo.textContent;
  assert.ok(texto.includes('Antes de usar la app · por día'));
  assert.ok(texto.includes('Calculabas más') && texto.includes('Calculabas') && texto.includes('Anotas'));
  assert.ok(texto.includes('no dice cuál'));
  assert.ok(texto.includes('Tu media sale de 10 días con registros'));
  assert.ok(texto.includes('64 % lo que calculaste, 36 % lo que anotas'));
  assert.equal(t.nodo.querySelector('.indice-vacio').hidden, true, 'ya hay algo que comparar: el «todavía no hay» se esconde');
});

test('índice: con menos de 7 días dice cuántos llevas y no compara; sin recuerdo no aparece nada de esto', () => {
  const t = crearIndice({ alMarcar() {} });
  const regs = registrosDe(3, 1);
  t.poner(indice([sept], regs, AHORA), contrasteConElPasado(regs, [sept], AHORA), lineaPonderada(regs, [sept], AHORA));
  assert.ok(t.nodo.textContent.includes('cuando lleves 7 días registrados (llevas 3)'));
  const u = crearIndice({ alMarcar() {} });
  u.poner(indice([], regs, AHORA));
  assert.ok(!u.nodo.textContent.includes('Antes de usar la app'));
  assert.equal(u.nodo.querySelector('.indice-vacio').hidden, false);
  assert.equal(u.nodo.querySelector('.indice-previo').hidden, true);
});
