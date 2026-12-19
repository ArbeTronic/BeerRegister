// Prueba la hoja «Marcar un periodo» (cifra que se puede escribir) ejecutándola en Node con un DOM mínimo (tools/dom_falso.mjs).
// NO comprueba el aspecto, el teclado numérico del móvil ni los lectores de pantalla.
// Se ejecuta con: TZ=Europe/Madrid node --test tools/probar_hoja_periodo.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { botones, campo, hojaAbierta, instalarDomFalso } from './dom_falso.mjs';

class AlmacenFalso {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const cuerpo = instalarDomFalso();
const nuevoEntorno = () => {
  globalThis.localStorage = new AlmacenFalso();
  cuerpo.replaceChildren();
};
const { hojaDePeriodo } = await import('../js/hoja-periodo.js');
const datos = await import('../js/datos.js');
const abrir = () => {
  nuevoEntorno();
  hojaDePeriodo({});
  return hojaAbierta(cuerpo);
};
const periodos = () => datos.leerPeriodos('alcohol').filter((p) => p.tipo === 'periodo');
const pulsar = (h, parte) => botones(h, parte)[0].click();

test('la cifra es un campo editable que empieza en 1', () => {
  const h = abrir();
  const c = campo(h, 'periodo-cifra');
  assert.ok(c, 'hay campo de cifra');
  assert.equal(c.value, '1');
});

test('− y + siguen funcionando y cambian el valor del campo', () => {
  const h = abrir();
  const c = campo(h, 'periodo-cifra');
  pulsar(h, 'Una más');
  assert.equal(c.value, '2');
  pulsar(h, 'Una menos');
  pulsar(h, 'Una menos');
  assert.equal(c.value, '0');
  pulsar(h, 'Una menos');
  assert.equal(c.value, '0');
});

test('se puede escribir una cifra y es la que se guarda', () => {
  const h = abrir();
  campo(h, 'periodo-cifra').escribir('12');
  pulsar(h, 'Guardar');
  const p = periodos();
  assert.equal(p.length, 1);
  assert.equal(p[0].cantidad, 12);
});

test('escribir 0 es una cifra válida', () => {
  const h = abrir();
  campo(h, 'periodo-cifra').escribir('0');
  pulsar(h, 'Guardar');
  assert.equal(periodos()[0].cantidad, 0);
});

test('tras escribir, + y − parten de lo escrito', () => {
  const h = abrir();
  const c = campo(h, 'periodo-cifra');
  c.escribir('7');
  pulsar(h, 'Una más');
  assert.equal(c.value, '8');
});

test('vacío, decimal, negativo o por encima del tope: no guarda nada y lo dice', () => {
  for (const malo of ['', '2.5', '-3', '10000', '1e2', 'abc']) {
    const h = abrir();
    campo(h, 'periodo-cifra').escribir(malo);
    pulsar(h, 'Guardar');
    assert.equal(periodos().length, 0, `«${malo}» no debería guardarse`);
    assert.ok(h.textContent.includes('Escribe una cifra entera de 0 a 9999'), `«${malo}» debería avisar`);
    assert.ok(hojaAbierta(cuerpo), 'la hoja sigue abierta');
  }
});

test('con el campo vacío, + parte de 0 y no inventa otra cifra', () => {
  const h = abrir();
  const c = campo(h, 'periodo-cifra');
  c.escribir('');
  pulsar(h, 'Una más');
  assert.equal(c.value, '1');
});

test('al salir del campo «007» queda como «7»', () => {
  const h = abrir();
  const c = campo(h, 'periodo-cifra');
  c.escribir('007');
  (c.oyentes.change || []).forEach((f) => f({ target: c }));
  assert.equal(c.value, '7');
});

// ---------- «Los últimos…» y el modo «anterior» (primera vez)
const abrirAnterior = (alCambiar) => {
  nuevoEntorno();
  hojaDePeriodo({ anterior: true, alCambiar });
  return hojaAbierta(cuerpo);
};

test('anterior: solo «Los últimos…» y «Un rango», sin «No recuerdo cuánto» y sin «Desde el último»', () => {
  const h = abrirAnterior();
  assert.equal(botones(h, 'Los últimos…').length, 1);
  assert.equal(botones(h, 'Un rango').length, 1);
  for (const fuera of ['Desde el último', 'Ayer', 'Esta semana', 'No recuerdo cuánto']) assert.equal(botones(h, fuera).length, 0, fuera);
  assert.ok(h.textContent.includes('Un periodo de antes'));
});

test('anterior: sin escribir cuántos no guarda y lo explica', () => {
  const h = abrirAnterior();
  pulsar(h, 'Guardar');
  assert.equal(periodos().length, 0);
  assert.ok(h.textContent.includes('Escribe cuántos días, semanas, meses o años'));
});

test('anterior: «3 meses» con 40 guarda un periodo de 3 meses hasta ayer, con tu cifra', () => {
  let cambios = 0;
  const h = abrirAnterior(() => cambios++);
  campo(h, 'periodo-ultimos-n').escribir('3');
  campo(h, 'periodo-cifra').escribir('40');
  pulsar(h, 'Guardar');
  const p = periodos();
  assert.equal(p.length, 1);
  assert.equal(p[0].cantidad, 40);
  const hoy = new Date();
  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  assert.equal(p[0].hasta, inicioHoy);
  assert.equal(p[0].desde, new Date(hoy.getFullYear(), hoy.getMonth() - 3, Math.min(hoy.getDate(), new Date(hoy.getFullYear(), hoy.getMonth() - 2, 0).getDate())).getTime());
  assert.equal(cambios, 1);
});

test('anterior: la unidad cambia el periodo (2 años) y un número con decimales no vale', () => {
  const h = abrirAnterior();
  pulsar(h, 'Años');
  campo(h, 'periodo-ultimos-n').escribir('2');
  campo(h, 'periodo-cifra').escribir('300');
  pulsar(h, 'Guardar');
  const p = periodos()[0];
  assert.equal(p.cantidad, 300);
  assert.equal(new Date(p.desde).getFullYear(), new Date().getFullYear() - 2);
  const h2 = abrirAnterior();
  campo(h2, 'periodo-ultimos-n').escribir('2.5');
  pulsar(h2, 'Guardar');
  assert.equal(periodos().length, 0);
});

test('anterior: se pueden guardar varios periodos con distinta cifra', () => {
  nuevoEntorno();
  for (const [n, c] of [['2', '10'], ['6', '50']]) {
    hojaDePeriodo({ anterior: true });
    const h = hojaAbierta(cuerpo);
    campo(h, 'periodo-ultimos-n').escribir(n);
    campo(h, 'periodo-cifra').escribir(c);
    pulsar(h, 'Guardar');
  }
  assert.deepEqual(periodos().map((p) => p.cantidad).sort((a, b) => a - b), [10, 50]);
});

test('en la hoja normal «Los últimos…» también está y no pasa de diez años', () => {
  const h = abrir();
  pulsar(h, 'Los últimos…');
  pulsar(h, 'Años');
  campo(h, 'periodo-ultimos-n').escribir('11');
  pulsar(h, 'Guardar');
  assert.equal(periodos().length, 0);
  assert.ok(h.textContent.includes('diez años'));
});
