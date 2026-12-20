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

test('primera vez: el nombre de la app, privacidad y aviso de salud a la vista, y nunca pregunta si «tienes un problema»', () => {
  nuevoEntorno();
  const { contenedor } = montar();
  const t = contenedor.textContent;
  assert.ok(t.includes('Registro') && t.includes(pv.TEXTOS.privacidad) && t.includes(pv.TEXTOS.aviso));
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Alcohol');
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Observar');
  pulsar(contenedor, 'Continuar');
  assert.ok(contenedor.textContent.includes(pv.TEXTOS.partidaTitulo), 'pregunta, sin obligar, desde dónde parte');
  assert.ok(!/problema|adicci[óo]n|enferm/i.test(contenedor.textContent));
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
  assert.ok(contenedor.textContent.includes('Paso 2 de 5'));
  pulsar(contenedor, 'Continuar'); // sin elegir
  assert.ok(contenedor.textContent.includes('Paso 2 de 5'), 'no avanza sin elegir hábito');
  assert.equal(avisoActual(), pv.TEXTOS.habitoAviso);
  pulsar(contenedor, 'Tabaco o vapeo');
  pulsar(contenedor, 'Continuar');
  assert.ok(contenedor.textContent.includes('Paso 3 de 5'));
  pulsar(contenedor, 'Continuar');
  assert.ok(contenedor.textContent.includes('Paso 3 de 5'), 'no avanza sin elegir intención');
  assert.equal(avisoActual(), pv.TEXTOS.intencionAviso);
  pulsar(contenedor, 'Moderar');
  pulsar(contenedor, 'Continuar');
  assert.ok(contenedor.textContent.includes('Paso 4 de 5'), 'punto de partida');
  assert.equal(termino(), 0, 'hasta aquí no se ha guardado nada');
  assert.equal(datos.esLaPrimeraVez(), true);
  pulsar(contenedor, 'Empezar de cero');
  assert.ok(contenedor.textContent.includes('Paso 5 de 5'));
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
  assert.ok(contenedor.textContent.includes('Paso 2 de 5'));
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

test('primera vez: con una intención de metas propias (Moderar) se ofrece la configuración: persona de confianza, sin aviso diario, y se puede entrar sin elegirla', () => {
  nuevoEntorno();
  const { contenedor, termino } = montar();
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Alcohol');
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Moderar');
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Empezar de cero');
  const t = contenedor.textContent;
  assert.ok(t.includes('Persona de confianza') && t.includes('Pendiente'));
  assert.ok(!/aviso diario|recordatorio|notificaci/i.test(t), 'sin avisos diarios: principio 6');
  pulsar(contenedor, 'Persona de confianza');
  assert.ok(hojaAbierta(cuerpo), 'abre la hoja de la persona');
  pulsar(contenedor, 'Empezar');
  assert.equal(termino(), 1);
});

// ---------- Punto de partida
const hastaPartida = (habitoElegido = 'Alcohol') => {
  nuevoEntorno();
  const m = montar();
  pulsar(m.contenedor, 'Continuar');
  pulsar(m.contenedor, habitoElegido);
  pulsar(m.contenedor, 'Continuar');
  pulsar(m.contenedor, 'Observar');
  pulsar(m.contenedor, 'Continuar');
  return m;
};

test('punto de partida: «Empezar de cero» sigue sin guardar ningún periodo', () => {
  const { contenedor } = hastaPartida();
  assert.ok(contenedor.textContent.includes('Paso 4 de 5'));
  pulsar(contenedor, 'Empezar de cero');
  assert.ok(contenedor.textContent.includes('Paso 5 de 5'));
  assert.equal(datos.leerPeriodos('alcohol').length, 0);
});

test('punto de partida: registrar una pauta guarda un periodo estimado por el usuario, se ve en la lista y se puede quitar', async () => {
  const { contenedor } = hastaPartida('Tabaco o vapeo');
  pulsar(contenedor, 'Registrar una pauta anterior');
  const h = hojaAbierta(cuerpo);
  assert.ok(h && h.textContent.includes('Un periodo de antes'));
  const { campo } = await import('./dom_falso.mjs');
  campo(h, 'periodo-ultimos-n').escribir('2');
  pulsar(h, 'Semanas');
  campo(h, 'periodo-cifra').escribir('35');
  pulsar(h, 'Guardar');
  assert.equal(datos.leerAjustes().habito, 'tabaco', 'el hábito elegido queda guardado antes de marcar nada');
  const p = datos.leerPeriodos('tabaco').filter((x) => x.tipo === 'periodo');
  assert.equal(p.length, 1);
  assert.equal(p[0].cantidad, 35);
  assert.ok(contenedor.textContent.includes('Tus estimaciones de antes'));
  assert.ok(botones(contenedor, 'Quitar').length === 1);
  assert.ok(botones(contenedor, 'Continuar').length === 1, 'con una pauta, el botón pasa a «Continuar»');
  pulsar(contenedor, 'Quitar');
  assert.equal(datos.leerPeriodos('tabaco').length, 0);
  assert.ok(botones(contenedor, 'Empezar de cero').length === 1);
});

test('punto de partida: se pueden añadir varios periodos que no se pisan y el último paso entra con ellos guardados', async () => {
  const { contenedor, termino } = hastaPartida();
  const { campo } = await import('./dom_falso.mjs');
  const DIA = 24 * 3600 * 1000;
  const ahora = Date.now();
  datos.guardarAjustes({ habito: 'alcohol' });
  datos.guardarPeriodo({ desde: ahora - 400 * DIA, hasta: ahora - 200 * DIA, cantidad: 120, ts: ahora }); // uno antiguo, ya añadido
  pulsar(contenedor, 'Registrar una pauta anterior');
  const h = hojaAbierta(cuerpo);
  campo(h, 'periodo-ultimos-n').escribir('1');
  campo(h, 'periodo-cifra').escribir('15');
  pulsar(h, 'Guardar');
  assert.equal(botones(contenedor, 'Quitar').length, 2);
  pulsar(contenedor, 'Continuar');
  pulsar(contenedor, 'Empezar');
  assert.equal(termino(), 1);
  assert.deepEqual(datos.leerPeriodos('alcohol').filter((x) => x.tipo === 'periodo').map((x) => x.cantidad).sort((a, b) => a - b), [15, 120]);
});

test('punto de partida: «Atrás» desde el último paso vuelve aquí, y desde aquí a la intención', () => {
  const { contenedor } = hastaPartida();
  pulsar(contenedor, 'Empezar de cero');
  pulsar(contenedor, 'Atrás');
  assert.ok(contenedor.textContent.includes('Paso 4 de 5'));
  pulsar(contenedor, 'Atrás');
  assert.ok(contenedor.textContent.includes('Paso 3 de 5'));
});

test('punto de partida: cargar una copia de seguridad la aplica y entra', async () => {
  const { contenedor, termino } = hastaPartida();
  // Una copia hecha desde otro móvil con un registro.
  const origen = new AlmacenFalso();
  const guardado = globalThis.localStorage;
  globalThis.localStorage = origen;
  datos.guardarAjustes({ habito: 'alcohol', intencion: 'moderar' });
  datos.guardarRegistro({ habito: 'alcohol' });
  const { crearCopia } = await import('../js/copia.js');
  const copia = crearCopia();
  assert.ok(copia.ok);
  globalThis.localStorage = guardado;
  // El selector de archivos del navegador no existe en Node: se sustituye por uno que «elige» el archivo de la copia.
  const nodoDoc = globalThis.document;
  const original = nodoDoc.body.append;
  let hecho;
  nodoDoc.body.append = (entrada) => {
    entrada.click = () => {
      entrada.files = [{ size: copia.texto.length, text: async () => copia.texto }];
      (entrada.oyentes?.change || []).forEach((f) => f());
      hecho = true;
    };
    return original.call(nodoDoc.body, entrada);
  };
  pulsar(contenedor, 'Cargar una copia de seguridad');
  pulsar(hojaAbierta(cuerpo), 'Elegir archivo');
  await new Promise((r) => setTimeout(r, 20));
  nodoDoc.body.append = original;
  assert.ok(hecho, "el selector de archivos de prueba se ha usado");
  assert.equal(termino(), 1);
  assert.equal(datos.leerRegistros('alcohol').length, 1);
});

test('primera vez: con una intención de solo mirar (Observar o Entender) no se ofrece configuración: solo se recuerda que existe en Yo', () => {
  for (const intencion of ['Observar', 'Entender mis porqués']) {
    nuevoEntorno();
    const { contenedor, termino } = montar();
    pulsar(contenedor, 'Continuar');
    pulsar(contenedor, 'Alcohol');
    pulsar(contenedor, 'Continuar');
    pulsar(contenedor, intencion);
    pulsar(contenedor, 'Continuar');
    pulsar(contenedor, 'Empezar de cero');
    const t = contenedor.textContent;
    assert.ok(t.includes(pv.TEXTOS.cierreTitulo), intencion);
    assert.equal(botones(contenedor, 'Persona de confianza').length, 0, 'sin fila de configuración');
    assert.ok(t.includes('En Yo:') && t.includes('PIN') && t.includes('copia de seguridad'));
    assert.ok(!t.includes('Espejo'), 'sin pautas no habla del índice');
    pulsar(contenedor, 'Empezar');
    assert.equal(termino(), 1);
    assert.equal(datos.leerAjustes().intencion, intencion === 'Observar' ? 'observar' : 'entender');
  }
});

test('primera vez: con compromiso alto o bajo, si registraste una pauta anterior se explica dónde se contrasta', () => {
  for (const intencion of ['Observar', 'Dejarlo']) {
    const { contenedor } = hastaPartida();
    pulsar(contenedor, 'Atrás'); // a la intención
    pulsar(contenedor, intencion);
    pulsar(contenedor, 'Continuar');
    datos.guardarPeriodo({ desde: Date.now() - 100 * 86400000, hasta: Date.now() - 50 * 86400000, cantidad: 40, ts: Date.now() });
    pulsar(contenedor, 'Empezar de cero'); // la lista de la pantalla no se ha repintado: el botón sigue con su texto de antes
    assert.ok(contenedor.textContent.includes(pv.TEXTOS.cierrePauta), intencion);
  }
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

test('la bienvenida dice que la app no decide por ti y que el compromiso es de quien la usa', () => {
  nuevoEntorno();
  const { contenedor } = montar();
  assert.ok(contenedor.textContent.includes('La app no decide por ti: te enseña tus datos para que decidas tú.'));
});
