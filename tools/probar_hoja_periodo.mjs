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
  for (const malo of ['', '2.5', '-3', '100', '1e2', 'abc']) {
    const h = abrir();
    campo(h, 'periodo-cifra').escribir(malo);
    pulsar(h, 'Guardar');
    assert.equal(periodos().length, 0, `«${malo}» no debería guardarse`);
    assert.ok(h.textContent.includes('Escribe una cifra entera de 0 a 99'), `«${malo}» debería avisar`);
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
