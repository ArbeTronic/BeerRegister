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

test('anterior: se pueden guardar varios periodos con distinta cifra si no se pisan', () => {
  nuevoEntorno();
  const DIA = 24 * 3600 * 1000;
  const ahora = Date.now();
  // Uno antiguo ya guardado (de hace 400 a hace 200 días) y otro nuevo por la hoja («Los últimos 1 mes», hasta ayer).
  datos.guardarPeriodo({ desde: ahora - 400 * DIA, hasta: ahora - 200 * DIA, cantidad: 50, ts: ahora });
  hojaDePeriodo({ anterior: true });
  const h = hojaAbierta(cuerpo);
  campo(h, 'periodo-ultimos-n').escribir('1');
  campo(h, 'periodo-cifra').escribir('10');
  pulsar(h, 'Guardar');
  assert.deepEqual(periodos().map((p) => p.cantidad).sort((a, b) => a - b), [10, 50]);
});

test('los periodos no se pisan: avisa al elegir y al guardar no guarda ni cambia nada', () => {
  nuevoEntorno();
  hojaDePeriodo({ anterior: true });
  let h = hojaAbierta(cuerpo);
  campo(h, 'periodo-ultimos-n').escribir('2');
  campo(h, 'periodo-cifra').escribir('20');
  pulsar(h, 'Guardar');
  assert.equal(periodos().length, 1);
  hojaDePeriodo({ anterior: true });
  h = hojaAbierta(cuerpo);
  campo(h, 'periodo-ultimos-n').escribir('6'); // 6 meses contienen a los 2 meses ya marcados
  assert.ok(h.textContent.includes('se solapa con un periodo que ya marcaste'), 'avisa en cuanto eliges');
  campo(h, 'periodo-cifra').escribir('99');
  pulsar(h, 'Guardar');
  assert.equal(periodos().length, 1, 'no se guarda el segundo');
  assert.equal(periodos()[0].cantidad, 20, 'el primero sigue igual');
  assert.ok(h.textContent.includes('Los periodos no se pisan'));
  assert.ok(hojaAbierta(cuerpo), 'la hoja sigue abierta para elegir otro tramo');
});

test('un periodo que acaba justo donde empieza otro no se pisa; y un registro suelto dentro de un periodo sí se admite', () => {
  nuevoEntorno();
  const H = 3600 * 1000;
  const t0 = new Date(2026, 5, 10).getTime();
  assert.equal(datos.guardarPeriodo({ desde: t0, hasta: t0 + 24 * H, cantidad: 3, ts: t0 + 48 * H }).ok, true);
  assert.equal(datos.guardarPeriodo({ desde: t0 + 24 * H, hasta: t0 + 48 * H, cantidad: 4, ts: t0 + 48 * H }).ok, true, 'contiguos');
  const r = datos.guardarPeriodo({ desde: t0 + 12 * H, hasta: t0 + 36 * H, cantidad: null, ts: t0 + 48 * H });
  assert.equal(r.ok, false);
  assert.equal(r.motivo, 'solapa');
  assert.equal(r.con.length, 2);
  assert.equal(datos.leerPeriodos('alcohol').length, 2, 'no se ha tocado nada');
  assert.equal(datos.guardarRegistro({ habito: 'alcohol', ts: t0 + 5 * H }).ok, true, 'un registro dentro de un periodo sí');
});

test('otro hábito no pisa: los periodos son de cada hábito', () => {
  nuevoEntorno();
  const t0 = new Date(2026, 5, 10).getTime();
  const H = 3600 * 1000;
  assert.equal(datos.guardarPeriodo({ desde: t0, hasta: t0 + 24 * H, cantidad: 3, ts: t0 + 48 * H, habito: 'alcohol' }).ok, true);
  assert.equal(datos.guardarPeriodo({ desde: t0, hasta: t0 + 24 * H, cantidad: 9, ts: t0 + 48 * H, habito: 'tabaco' }).ok, true);
  assert.equal(datos.leerPeriodos('alcohol').length, 1);
  assert.equal(datos.leerPeriodos('tabaco').length, 1);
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

test('anterior: el aviso al guardar habla de estimación, no de «registros» que aún no hay', () => {
  const h = abrirAnterior();
  campo(h, 'periodo-ultimos-n').escribir('1');
  campo(h, 'periodo-cifra').escribir('5');
  pulsar(h, 'Guardar');
  assert.ok(globalThis.document.getElementById('aviso').textContent.includes('Se verá como una estimación tuya'));
});
