// Prueba la hoja «Mis rutinas» y la tarjeta de Hoy ejecutándolas en Node con un DOM mínimo (tools/dom_falso.mjs): comprueba que no lanzan errores,
// que los botones hacen lo que dicen y que lo guardado es lo esperado. NO comprueba el aspecto, el teclado del móvil ni los lectores de pantalla.
// Se ejecuta con: TZ=Europe/Madrid node --test tools/probar_rutinas_hoja.mjs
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
const { hojaDeRutinas, textoDeEleccion, textoDePropuesta } = await import('../js/rutinas-hoja.js');
const ru = await import('../js/rutinas-datos.js');
const datos = await import('../js/datos.js');
const a = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const pulsar = (raiz, parte, n = 0) => {
  const b = botones(raiz, parte);
  assert.ok(b.length > n, `no hay botón «${parte}»`);
  b[n].click();
};

test('hoja: vacía muestra cómo empezar y «Nueva rutina» lleva al formulario', () => {
  nuevoEntorno();
  let cambios = 0;
  hojaDeRutinas({ habito: 'alcohol', alCambiar: () => cambios++ });
  const h = hojaAbierta(cuerpo);
  assert.ok(h.textContent.includes('Todavía no tienes ninguna'));
  assert.ok(h.textContent.includes('sin notificaciones'));
  pulsar(h, 'Nueva rutina');
  assert.ok(campo(h, 'rutina-nombre'), 'sale el formulario');
  assert.equal(campo(h, 'rutina-desde').value, '13:00');
  assert.ok(h.textContent.includes('Guarda la rutina y podrás añadir'), 'las alternativas esperan a que se guarde');
});

test('hoja: crear una rutina, añadir alternativas (ejemplo y propia), cambiarla y volver a la lista', () => {
  nuevoEntorno();
  let cambios = 0;
  hojaDeRutinas({ habito: 'alcohol', alCambiar: () => cambios++ });
  const h = hojaAbierta(cuerpo);
  pulsar(h, 'Nueva rutina');
  pulsar(h, 'Usar el nombre «Antes de comer»');
  assert.equal(campo(h, 'rutina-nombre').value, 'Antes de comer');
  campo(h, 'rutina-desde').escribir('13:30');
  campo(h, 'rutina-hasta').escribir('14:30');
  pulsar(h, '60 min antes');
  pulsar(h, 'Guardar rutina');
  const [r] = ru.leerRutinas('alcohol');
  assert.equal(r.nombre, 'Antes de comer');
  assert.equal(r.desde, 810);
  assert.equal(r.hasta, 870);
  assert.equal(r.antes, 60);
  assert.ok(cambios >= 1);
  pulsar(h, 'Añadir «Beber un vaso de agua antes»');
  campo(h, 'alternativa-nueva').escribir('Llamar a Ana');
  campo(h, 'alternativa-nueva').teclear('Enter');
  assert.deepEqual(ru.leerRutinas('alcohol')[0].alternativas.map((x) => x.texto), ['Beber un vaso de agua antes', 'Llamar a Ana']);
  campo(h, 'rutina-hasta').escribir('15:00');
  pulsar(h, 'Guardar rutina');
  assert.equal(ru.leerRutinas('alcohol').length, 1, 'guardar otra vez cambia la misma rutina, no crea otra');
  assert.equal(ru.leerRutinas('alcohol')[0].hasta, 900);
  assert.equal(ru.leerRutinas('alcohol')[0].alternativas.length, 2, 'y conserva las alternativas');
  pulsar(h, 'Quitar «Llamar a Ana»');
  assert.equal(ru.leerRutinas('alcohol')[0].alternativas.length, 1);
  pulsar(h, 'Volver a mis rutinas');
  assert.ok(h.textContent.includes('Antes de comer'));
  assert.ok(h.textContent.includes('de 13:30 a 15:00 · 60 min antes · 1 alternativa'));
});

test('hoja: errores claros (sin nombre, horas iguales, nombre repetido) y no guarda nada', () => {
  nuevoEntorno();
  ru.guardarRutina({ habito: 'alcohol', nombre: 'Antes de comer', desde: 810, hasta: 870 });
  hojaDeRutinas({ habito: 'alcohol' });
  const h = hojaAbierta(cuerpo);
  pulsar(h, 'Nueva rutina');
  pulsar(h, 'Guardar rutina');
  assert.ok(h.textContent.includes('Ponle un nombre'));
  campo(h, 'rutina-nombre').escribir('Cena');
  campo(h, 'rutina-desde').escribir('21:00');
  campo(h, 'rutina-hasta').escribir('21:00');
  pulsar(h, 'Guardar rutina');
  assert.ok(h.textContent.includes('tienen que ser distintas'));
  campo(h, 'rutina-hasta').escribir('');
  pulsar(h, 'Guardar rutina');
  assert.ok(h.textContent.includes('Pon la hora de inicio y la de fin'));
  campo(h, 'rutina-nombre').escribir('antes de COMER');
  campo(h, 'rutina-hasta').escribir('22:00');
  pulsar(h, 'Guardar rutina');
  assert.ok(h.textContent.includes('Ya tienes una rutina con ese nombre'));
  assert.equal(ru.leerRutinas('alcohol').length, 1);
});

test('hoja: quitar pide confirmar, y al confirmar se va la rutina pero se quedan tus notas', () => {
  nuevoEntorno();
  const r = ru.guardarRutina({ habito: 'alcohol', nombre: 'Antes de comer', desde: 810, hasta: 870 }).rutina;
  ru.guardarAlternativa({ rutinaId: r.id, texto: 'Comer primero' });
  ru.elegirAlternativa({ rutinaId: r.id, texto: 'Comer primero', ts: a(7, 13, 40) });
  hojaDeRutinas({ habito: 'alcohol', rutinaId: r.id });
  const h = hojaAbierta(cuerpo);
  pulsar(h, 'Quitar esta rutina');
  const conf = hojaAbierta(cuerpo);
  assert.notEqual(conf, h, 'se abre otra hoja encima');
  assert.ok(conf.textContent.includes('se queda en tu móvil'));
  assert.equal(ru.leerRutinas('alcohol').length, 1, 'al abrir no pasa nada');
  pulsar(conf, 'Quitar rutina');
  assert.equal(ru.leerRutinas('alcohol').length, 0);
  assert.equal(ru.leerElecciones('alcohol').length, 1);
  assert.ok(h.textContent.includes('Una rutina que quitaste · Comer primero · 1 vez'), 'y el resumen sigue contándola');
});

test('hoja: con registros repetidos propone una franja, y «Crear» abre el formulario ya con sus horas', () => {
  nuevoEntorno();
  const ahora = Date.now();
  const dia = 86400000;
  for (let i = 1; i <= 6; i++) {
    const d = new Date(ahora - i * dia);
    datos.guardarRegistro({ ts: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 13, 35).getTime(), habito: 'alcohol' });
  }
  hojaDeRutinas({ habito: 'alcohol' });
  const h = hojaAbierta(cuerpo);
  assert.ok(h.textContent.includes('Según tus registros'));
  assert.ok(h.textContent.includes('Sueles registrar de 13:35 a 13:50'), h.textContent);
  pulsar(h, 'Crear una rutina con esta franja');
  assert.equal(campo(h, 'rutina-desde').value, '13:35');
  assert.equal(campo(h, 'rutina-hasta').value, '13:50');
  assert.equal(ru.leerRutinas('alcohol').length, 0, 'no se crea nada hasta que se guarda');
});

test('hoja: los textos de resumen y de propuesta', () => {
  assert.equal(textoDeEleccion({ alternativa: 'Beber agua', veces: 1 }), 'Beber agua · 1 vez');
  assert.equal(textoDeEleccion({ alternativa: 'Beber agua', veces: 3 }), 'Beber agua · 3 veces');
  assert.equal(textoDePropuesta({ desde: 810, hasta: 870, registros: 7, dias: 5 }), 'Sueles registrar de 13:30 a 14:30: 7 registros en 5 días.');
});

test('tarjeta de Hoy: aparece en su franja, elige una alternativa, «Ahora no» y se va', async () => {
  nuevoEntorno();
  const { crearRutinaDeHoy } = await import('../js/hoy-rutina.js');
  const r = ru.guardarRutina({ habito: 'alcohol', nombre: 'Antes de comer', desde: 810, hasta: 870 }).rutina;
  ru.guardarAlternativa({ rutinaId: r.id, texto: 'Comer primero' });
  const elegidas = [];
  const silenciadas = [];
  const tarjeta = crearRutinaDeHoy({ alElegir: (x, alt) => elegidas.push([x.id, alt.texto]), alAhoraNo: (x, inicio) => silenciadas.push([x.id, inicio]), alEditar: () => {} });
  const ahora = a(7, 13, 40);
  tarjeta.poner(null, ahora);
  assert.equal(tarjeta.nodo.hidden, true);
  const sale = ru.rutinaDeHoy({ rutinas: ru.leerRutinas('alcohol'), registros: [], ahora });
  tarjeta.poner(sale, ahora);
  assert.equal(tarjeta.nodo.hidden, false);
  assert.ok(tarjeta.nodo.textContent.includes('Antes de comer'));
  assert.ok(tarjeta.nodo.textContent.includes('Estás en tu franja de 13:30 a 14:30.'));
  assert.ok(tarjeta.nodo.textContent.includes('Todavía no hay registros tuyos en esta franja.'));
  pulsar(tarjeta.nodo, 'Pruebo esto: Comer primero');
  assert.deepEqual(elegidas, [[r.id, 'Comer primero']]);
  pulsar(tarjeta.nodo, 'Ahora no');
  assert.deepEqual(silenciadas, [[r.id, sale.inicio]]);
  tarjeta.poner(null, ahora);
  assert.equal(tarjeta.nodo.hidden, true);
});

test('tarjeta de Hoy: sin alternativas lo dice y no ofrece botones de alternativa', async () => {
  nuevoEntorno();
  const { crearRutinaDeHoy, TEXTO_SIN_ALTERNATIVAS } = await import('../js/hoy-rutina.js');
  ru.guardarRutina({ habito: 'alcohol', nombre: 'Cena', desde: 21 * 60, hasta: 22 * 60 });
  const tarjeta = crearRutinaDeHoy({ alElegir() {}, alAhoraNo() {}, alEditar() {} });
  const ahora = a(7, 21, 5);
  tarjeta.poner(ru.rutinaDeHoy({ rutinas: ru.leerRutinas('alcohol'), registros: [], ahora }), ahora);
  assert.ok(tarjeta.nodo.textContent.includes(TEXTO_SIN_ALTERNATIVAS));
  assert.equal(botones(tarjeta.nodo, 'Pruebo').length, 0);
});

test('Hoy: monta la pantalla entera con una rutina en su franja; elegir una alternativa la anota y quita la tarjeta', async () => {
  nuevoEntorno();
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
  const intervalo = globalThis.setInterval;
  globalThis.setInterval = () => 0; // sin el refresco cada 30 s, para que el proceso termine
  try {
    const ahora = new Date();
    const m = ahora.getHours() * 60 + ahora.getMinutes();
    const r = ru.guardarRutina({ habito: 'alcohol', nombre: 'Ahora mismo', desde: m, hasta: (m + 30) % 1440, antes: 15 }).rutina;
    ru.guardarAlternativa({ rutinaId: r.id, texto: 'Comer primero' });
    const { montarHoy } = await import('../js/hoy.js');
    const contenedor = new cuerpo.constructor('div');
    montarHoy(contenedor, {});
    const tarjeta = contenedor.todos((n) => n.atributos.role === 'group' && (n.atributos.class || '').includes('rutina-hoy'))[0];
    assert.equal(tarjeta.hidden, false, 'la tarjeta sale en su franja');
    assert.ok(tarjeta.textContent.includes('Ahora mismo'));
    botones(tarjeta, 'Comer primero')[0].click();
    assert.equal(tarjeta.hidden, true, 'tras elegir, se va');
    assert.deepEqual(ru.leerElecciones('alcohol').map((e) => e.alternativa), ['Comer primero']);
    assert.equal(globalThis.document.getElementById('aviso').textContent, 'Anotado: «Comer primero». Es solo una nota tuya.');
  } finally {
    globalThis.setInterval = intervalo;
  }
});

test('Hoy: sin rutinas, o fuera de la franja, la tarjeta no sale', async () => {
  nuevoEntorno();
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
  const intervalo = globalThis.setInterval;
  globalThis.setInterval = () => 0;
  try {
    const ahora = new Date();
    const m = ahora.getHours() * 60 + ahora.getMinutes();
    ru.guardarRutina({ habito: 'alcohol', nombre: 'Más tarde', desde: (m + 180) % 1440, hasta: (m + 240) % 1440 });
    const { montarHoy } = await import('../js/hoy.js');
    const contenedor = new cuerpo.constructor('div');
    montarHoy(contenedor, {});
    const tarjeta = contenedor.todos((n) => n.atributos.role === 'group' && (n.atributos.class || '').includes('rutina-hoy'))[0];
    assert.equal(tarjeta.hidden, true);
  } finally {
    globalThis.setInterval = intervalo;
  }
});

test('Yo: la pantalla monta sin el modo discreto, con Privacidad y su PIN, y un ajuste «discreto» antiguo no estorba', async () => {
  nuevoEntorno();
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
  datos.guardarAjustes({ discreto: true }); // lo que dejó una versión anterior
  const { montarYo } = await import('../js/yo-pantalla.js');
  const contenedor = new cuerpo.constructor('div');
  const desmontar = montarYo(contenedor, { irA() {} });
  const t = contenedor.textContent;
  assert.ok(t.includes('Privacidad') && t.includes('Bloqueo con PIN'));
  assert.ok(!/modo discreto|vista previa/i.test(t), 'ya no hay modo discreto ni vista previa');
  assert.equal(datos.leerAjustes().discreto, true, 'lo que había guardado no se toca (principio 3)');
  if (typeof desmontar === 'function') desmontar();
});
