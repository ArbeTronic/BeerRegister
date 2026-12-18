// Pruebas de la primera vez (js/datos.js: esLaPrimeraVez; js/primera-vez.js) ejecutadas en Node con un DOM mínimo (tools/dom_falso.mjs).
// Comprueban cuándo sale, que se puede saltar entera, que «Continuar» pide elegir y qué se guarda. NO comprueban el aspecto, el foco real ni los
// lectores de pantalla. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_primera_vez.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoActual, botones, hojaAbierta, instalarDomFalso } from './dom_falso.mjs';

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
const datos = await import('../js/datos.js');
const pv = await import('../js/primera-vez.js');
const pulsar = (raiz, parte) => {
  const b = botones(raiz, parte);
  assert.ok(b.length, `no hay botón «${parte}»`);
  b[0].click();
};
const montar = () => {
  const contenedor = new cuerpo.constructor('div');
  let termino = 0;
  pv.montarPrimeraVez(contenedor, { alTerminar: () => termino++ });
  return { contenedor, termino: () => termino };
};

test('primera vez: sale solo cuando no hay nada guardado', () => {
  nuevoEntorno();
  assert.equal(datos.esLaPrimeraVez(), true);
  datos.guardarAjustes({ intencion: 'moderar' });
  assert.equal(datos.esLaPrimeraVez(), false, 'con ajustes guardados ya no');
  nuevoEntorno();
  datos.guardarRegistro({ habito: 'alcohol' });
  assert.equal(datos.esLaPrimeraVez(), false, 'con un registro ya no');
  nuevoEntorno();
  globalThis.localStorage = undefined;
  assert.equal(datos.esLaPrimeraVez(), false, 'sin almacenamiento no se pregunta nada');
});

test('primera vez: el nombre de la app, privacidad y aviso de salud a la vista, y sin preguntar cuánto consumes', () => {
  nuevoEntorno();
  const { contenedor } = montar();
  const t = contenedor.textContent;
  assert.ok(t.includes('Registro') && t.includes(pv.TEXTOS.privacidad) && t.includes(pv.TEXTOS.aviso));
  assert.ok(!/cu[áa]nto (bebes|consumes|fumas)/i.test(t));
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Alcohol');
  pulsar(contenedor, 'Continuar');
  assert.ok(contenedor.textContent.includes(pv.TEXTOS.intencionNota), 'dice que no se pregunta cuánto consumes');
});

test('primera vez: «Saltar todo y empezar» guarda Alcohol y Observar y entra', () => {
  nuevoEntorno();
  const { contenedor, termino } = montar();
  pulsar(contenedor, 'Saltar todo y empezar');
  assert.equal(termino(), 1);
  const a = datos.leerAjustes();
  assert.equal(a.habito, 'alcohol');
  assert.equal(a.intencion, 'observar');
  assert.equal(datos.esLaPrimeraVez(), false);
});

test('primera vez: el recorrido entero guarda lo elegido y «Continuar» pide elegir antes de avanzar', () => {
  nuevoEntorno();
  const { contenedor, termino } = montar();
  pulsar(contenedor, 'Continuar'); // bienvenida → hábito
  assert.ok(contenedor.textContent.includes('Paso 2 de 4'));
  pulsar(contenedor, 'Continuar'); // sin elegir
  assert.ok(contenedor.textContent.includes('Paso 2 de 4'), 'no avanza sin elegir hábito');
  assert.equal(avisoActual(), pv.TEXTOS.habitoAviso);
  pulsar(contenedor, 'Tabaco o vapeo');
  pulsar(contenedor, 'Continuar');
  assert.ok(contenedor.textContent.includes('Paso 3 de 4'));
  pulsar(contenedor, 'Continuar');
  assert.ok(contenedor.textContent.includes('Paso 3 de 4'), 'no avanza sin elegir intención');
  assert.equal(avisoActual(), pv.TEXTOS.intencionAviso);
  pulsar(contenedor, 'Moderar');
  pulsar(contenedor, 'Continuar');
  assert.ok(contenedor.textContent.includes('Paso 4 de 4'));
  assert.equal(termino(), 0, 'hasta aquí no se ha guardado nada');
  assert.equal(datos.esLaPrimeraVez(), true);
  pulsar(contenedor, 'Empezar');
  assert.equal(termino(), 1);
  const a = datos.leerAjustes();
  assert.equal(a.habito, 'tabaco');
  assert.equal(a.intencion, 'moderar');
});

test('primera vez: «Atrás» conserva lo elegido, y «Empezar con lo básico» entra con el hábito elegido y Observar', () => {
  nuevoEntorno();
  const { contenedor, termino } = montar();
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Juego o apuestas');
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Atrás');
  assert.ok(contenedor.textContent.includes('Paso 2 de 4'));
  const juego = botones(contenedor, 'Juego o apuestas')[0];
  assert.equal(juego.atributos['aria-pressed'], 'true', 'el hábito sigue marcado');
  pulsar(contenedor, 'Empezar con lo básico');
  assert.equal(termino(), 1);
  assert.equal(datos.leerAjustes().habito, 'juego');
  assert.equal(datos.leerAjustes().intencion, 'observar');
});

test('primera vez: si no se puede guardar, lo dice y no entra', () => {
  nuevoEntorno();
  globalThis.localStorage.setItem = () => { throw new Error('lleno'); };
  const { contenedor, termino } = montar();
  pulsar(contenedor, 'Saltar todo y empezar');
  assert.equal(termino(), 0);
});

test('primera vez: el ajuste opcional es la persona de confianza (sin aviso diario) y se puede entrar sin elegirla', () => {
  nuevoEntorno();
  const { contenedor, termino } = montar();
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Alcohol');
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Observar');
  pulsar(contenedor, 'Continuar');
  const t = contenedor.textContent;
  assert.ok(t.includes('Persona de confianza') && t.includes('Pendiente'));
  assert.ok(!/aviso diario|recordatorio|notificaci/i.test(t), 'sin avisos diarios: principio 6');
  pulsar(contenedor, 'Persona de confianza');
  assert.ok(hojaAbierta(cuerpo), 'abre la hoja de la persona');
  pulsar(contenedor, 'Empezar');
  assert.equal(termino(), 1);
});

test('el nombre de la app es el mismo en js/nombre.js, manifest.json e index.html (de momento, «Registro»)', async () => {
  const { readFileSync } = await import('node:fs');
  const { NOMBRE } = await import('../js/nombre.js');
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(NOMBRE, 'Registro');
  assert.equal(manifest.name, NOMBRE);
  assert.equal(manifest.short_name, NOMBRE);
  assert.ok(html.includes(`<title>${NOMBRE}</title>`));
  assert.ok(html.includes(`<p>${NOMBRE} necesita JavaScript`));
});
