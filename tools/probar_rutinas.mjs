// Pruebas de «Mis rutinas» (js/rutinas-datos.js): rutinas con franja, alternativas, cuándo toca el recordatorio de Hoy, lo que eliges y las
// franjas que se proponen a partir de los registros. Solo desarrollo. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_rutinas.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

class AlmacenFalso {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const nuevoEntorno = () => (globalThis.localStorage = new AlmacenFalso());
const ru = await import('../js/rutinas-datos.js');
const ap = await import('../js/apoyo-datos.js');
const datos = await import('../js/datos.js');
const a = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(); // diciembre de 2026, hora local
const reg = (ts, origen = 'exacta') => ({ id: 'r' + ts, tipo: 'registro', habito: 'alcohol', ts, origen, animo: null });
const rutina = (extra = {}) => ru.guardarRutina({ habito: 'alcohol', nombre: 'Antes de comer', desde: 13 * 60 + 30, hasta: 14 * 60 + 30, ...extra }).rutina;

test('rutinas: empiezan vacías y hay ejemplos para cada hábito', () => {
  nuevoEntorno();
  assert.deepEqual(ru.leerRutinas('alcohol'), []);
  for (const h of ['alcohol', 'tabaco', 'juego', 'otro']) {
    assert.ok(ru.EJEMPLOS_NOMBRES[h].length >= 4, h);
    assert.ok(ru.EJEMPLOS_ALTERNATIVAS[h].length >= 5, h);
    for (const e of ru.EJEMPLOS_NOMBRES[h]) assert.ok(e.length <= ru.MAX_NOMBRE_RUTINA, e);
    for (const e of ru.EJEMPLOS_ALTERNATIVAS[h]) assert.ok(e.length <= ru.MAX_ALTERNATIVA, e);
  }
});

test('rutinas: horas de texto a minutos y de vuelta, y franjas que cruzan la medianoche', () => {
  assert.equal(ru.minutoDeTexto('13:30'), 810);
  assert.equal(ru.minutoDeTexto('7:05'), 425);
  assert.equal(ru.minutoDeTexto('24:00'), null);
  assert.equal(ru.minutoDeTexto('12:60'), null);
  assert.equal(ru.minutoDeTexto(''), null);
  assert.equal(ru.textoDeMinuto(425), '07:05');
  assert.equal(ru.textoDeFranja({ desde: 810, hasta: 870 }), 'de 13:30 a 14:30');
  assert.equal(ru.enFranja(840, 810, 870), true);
  assert.equal(ru.enFranja(800, 810, 870), false);
  assert.equal(ru.enFranja(30, 22 * 60, 60), true, 'de 22:00 a 01:00 incluye las 00:30');
  assert.equal(ru.enFranja(12 * 60, 22 * 60, 60), false);
});

test('rutinas: se guardan por hábito, sin repetir nombre, con límite y con datos válidos', () => {
  nuevoEntorno();
  const r = ru.guardarRutina({ habito: 'alcohol', nombre: '  Antes de comer ', desde: 810, hasta: 870 });
  assert.equal(r.ok, true);
  assert.equal(r.rutina.nombre, 'Antes de comer');
  assert.equal(r.rutina.antes, 30);
  assert.equal(ru.guardarRutina({ habito: 'alcohol', nombre: 'antes de COMER', desde: 600, hasta: 660 }).motivo, 'repetida');
  assert.equal(ru.guardarRutina({ habito: 'tabaco', nombre: 'Antes de comer', desde: 810, hasta: 870 }).ok, true, 'en otro hábito sí');
  assert.throws(() => ru.guardarRutina({ habito: 'alcohol', nombre: '   ', desde: 1, hasta: 2 }), RangeError);
  assert.throws(() => ru.guardarRutina({ habito: 'alcohol', nombre: 'X', desde: 5, hasta: 5 }), RangeError);
  assert.throws(() => ru.guardarRutina({ habito: 'alcohol', nombre: 'X', desde: -1, hasta: 5 }), RangeError);
  assert.throws(() => ru.guardarRutina({ habito: 'alcohol', nombre: 'X', desde: 1, hasta: 1440 }), RangeError);
  assert.throws(() => ru.guardarRutina({ habito: 'alcohol', nombre: 'X', desde: 1, hasta: 9, antes: 20 }), RangeError);
  for (let i = 0; i < ru.MAX_RUTINAS + 3; i++) ru.guardarRutina({ habito: 'juego', nombre: 'R' + i, desde: i * 10, hasta: i * 10 + 5 });
  assert.equal(ru.leerRutinas('juego').length, ru.MAX_RUTINAS);
  assert.equal(ru.guardarRutina({ habito: 'juego', nombre: 'Otra más', desde: 900, hasta: 910 }).motivo, 'llenas');
});

test('rutinas: cambiar una rutina conserva sus alternativas; quitarla no borra lo que elegiste', () => {
  nuevoEntorno();
  const r = rutina();
  ru.guardarAlternativa({ rutinaId: r.id, texto: 'Beber un vaso de agua antes' });
  const c = ru.guardarRutina({ id: r.id, habito: 'alcohol', nombre: 'Antes de la comida', desde: 800, hasta: 880, antes: 60 });
  assert.equal(c.rutina.id, r.id);
  assert.equal(ru.leerRutinas('alcohol').length, 1);
  assert.equal(ru.leerRutinas('alcohol')[0].alternativas.length, 1);
  assert.equal(ru.leerRutinas('alcohol')[0].antes, 60);
  ru.elegirAlternativa({ rutinaId: r.id, texto: 'Beber un vaso de agua antes', ts: a(7, 13, 40) });
  assert.equal(ru.quitarRutina(r.id).ok, true);
  assert.deepEqual(ru.leerRutinas('alcohol'), []);
  assert.equal(ru.leerElecciones('alcohol').length, 1, 'lo elegido es del usuario y no se borra solo');
});

test('alternativas: se añaden sin repetir, con límite, y se quitan', () => {
  nuevoEntorno();
  const r = rutina();
  const x = ru.guardarAlternativa({ rutinaId: r.id, texto: '  Comer primero ' });
  assert.equal(x.alternativa.texto, 'Comer primero');
  assert.equal(ru.guardarAlternativa({ rutinaId: r.id, texto: 'comer PRIMERO' }).motivo, 'repetida');
  assert.equal(ru.guardarAlternativa({ rutinaId: 'no', texto: 'Algo' }).motivo, 'no-existe');
  assert.throws(() => ru.guardarAlternativa({ rutinaId: r.id, texto: '  ' }), RangeError);
  for (let i = 0; i < ru.MAX_ALTERNATIVAS + 3; i++) ru.guardarAlternativa({ rutinaId: r.id, texto: 'Idea ' + i });
  assert.equal(ru.leerRutinas('alcohol')[0].alternativas.length, ru.MAX_ALTERNATIVAS);
  assert.equal(ru.guardarAlternativa({ rutinaId: r.id, texto: 'Una más' }).motivo, 'llenas');
  assert.equal(ru.quitarAlternativa({ rutinaId: r.id, id: x.alternativa.id }).ok, true);
  assert.ok(!ru.leerRutinas('alcohol')[0].alternativas.some((y) => y.id === x.alternativa.id));
});

test('recordatorio: toca dentro de la franja y en la antelación, y no fuera', () => {
  nuevoEntorno();
  const r = rutina(); // 13:30–14:30, avisa desde las 13:00
  assert.equal(ru.inicioDeOcasion(r, a(7, 12, 59)), null);
  assert.equal(ru.inicioDeOcasion(r, a(7, 13, 0)), a(7, 13, 0));
  assert.equal(ru.inicioDeOcasion(r, a(7, 13, 45)), a(7, 13, 0));
  assert.equal(ru.inicioDeOcasion(r, a(7, 14, 30)), a(7, 13, 0));
  assert.equal(ru.inicioDeOcasion(r, a(7, 14, 31)), null);
  const noche = rutina({ nombre: 'Noche', desde: 23 * 60, hasta: 60 }); // 23:00–01:00, avisa desde las 22:30
  assert.equal(ru.inicioDeOcasion(noche, a(7, 22, 30)), a(7, 22, 30));
  assert.equal(ru.inicioDeOcasion(noche, a(8, 0, 20)), a(7, 22, 30), 'pasada la medianoche sigue siendo la misma ocasión');
  assert.equal(ru.inicioDeOcasion(noche, a(8, 1, 1)), null);
});

test('recordatorio: no sale si ya has registrado en esta ocasión ni tras «Ahora no», y vuelve otro día', () => {
  nuevoEntorno();
  const r = rutina();
  const ahora = a(7, 13, 20);
  const lista = ru.leerRutinas('alcohol');
  const sale = ru.rutinaDeHoy({ rutinas: lista, registros: [], ahora });
  assert.equal(sale.rutina.id, r.id);
  assert.equal(sale.inicio, a(7, 13, 0));
  assert.equal(ru.rutinaDeHoy({ rutinas: lista, registros: [reg(a(7, 13, 10))], ahora }), null, 'ya registraste en esta ocasión');
  assert.notEqual(ru.rutinaDeHoy({ rutinas: lista, registros: [reg(a(7, 12, 0))], ahora }), null, 'un registro anterior a la ocasión no cuenta');
  ru.silenciarRutina(r.id, sale.inicio);
  assert.equal(ru.rutinaDeHoy({ rutinas: ru.leerRutinas('alcohol'), registros: [], ahora }), null, 'tras «Ahora no» no vuelve a salir');
  assert.notEqual(ru.rutinaDeHoy({ rutinas: ru.leerRutinas('alcohol'), registros: [], ahora: a(8, 13, 20) }), null, 'al día siguiente sí');
});

test('recordatorio: el dato es del propio usuario, de los últimos 28 días y dentro de la franja', () => {
  nuevoEntorno();
  const r = rutina();
  const ahora = a(20, 13, 20);
  const registros = [reg(a(19, 13, 40)), reg(a(18, 13, 31)), reg(a(18, 14, 10)), reg(a(17, 20, 0)), reg(a(17, 13, 29)), reg(new Date(2026, 10, 1, 13, 45).getTime())];
  const d = ru.datoDeLaFranja(r, registros, ahora);
  assert.deepEqual(d, { registros: 3, dias: 2 }, 'cuenta 19 y 18 (dos registros), no el de las 20:00, ni el de las 13:29, ni el de hace más de 28 días');
  assert.deepEqual(ru.datoDeLaFranja(r, [], ahora), { registros: 0, dias: 0 });
});

test('lo que eliges: se anota con el texto, silencia la ocasión y solo se cuenta', () => {
  nuevoEntorno();
  const r = rutina();
  const ts = a(7, 13, 20);
  const e = ru.elegirAlternativa({ rutinaId: r.id, texto: 'Beber un vaso de agua antes', ts });
  assert.equal(e.ok, true);
  assert.equal(ru.rutinaDeHoy({ rutinas: ru.leerRutinas('alcohol'), registros: [], ahora: ts + 60000 }), null, 'elegir silencia la ocasión');
  ru.elegirAlternativa({ rutinaId: r.id, texto: 'Beber un vaso de agua antes', ts: a(8, 13, 20) });
  ru.elegirAlternativa({ rutinaId: r.id, texto: 'Comer primero y decidir después', ts: a(9, 13, 20) });
  assert.deepEqual(ru.resumenDeElecciones('alcohol'), [
    { rutinaId: r.id, alternativa: 'Beber un vaso de agua antes', veces: 2 },
    { rutinaId: r.id, alternativa: 'Comer primero y decidir después', veces: 1 },
  ]);
  assert.equal(ru.elegirAlternativa({ rutinaId: 'no', texto: 'X' }).motivo, 'no-existe');
  assert.throws(() => ru.elegirAlternativa({ rutinaId: r.id, texto: ' ' }), RangeError);
  assert.deepEqual(ru.resumenDeElecciones('tabaco'), []);
});

test('propuestas: salen solo de registros hechos en el momento, en varios días, y no solapan con las rutinas que ya tienes', () => {
  const ahora = a(20, 18, 0);
  const comida = [1, 2, 3, 4, 5, 8, 9].map((d) => reg(a(d, 13, 30 + (d % 3) * 5)));
  const cena = [2, 3, 4, 5, 9, 10].map((d) => reg(a(d, 21, 10 + d)));
  const p = ru.proponerRutinas([...comida, ...cena], ahora);
  assert.equal(p.length, 2);
  assert.ok(p[0].desde <= 13 * 60 + 30 && p[0].hasta >= 13 * 60 + 40 && p[0].desde % 5 === 0 && p[0].hasta % 5 === 0, 'la franja de la comida, redondeada a 5 min');
  assert.ok(p[0].dias >= ru.MIN_DIAS_PROPUESTA && p[0].registros >= ru.MIN_REGISTROS_PROPUESTA);
  assert.ok(p[1].desde >= 21 * 60 && p[1].hasta <= 22 * 60);
  assert.equal(ru.proponerRutinas([...comida, ...cena], ahora, [{ desde: 13 * 60, hasta: 14 * 60 }]).length, 1, 'no propone lo que ya tienes');
  assert.deepEqual(ru.proponerRutinas([], ahora), []);
});

test('propuestas: con pocos datos, con registros hechos con retraso o todos en un solo día no propone nada', () => {
  const ahora = a(20, 18, 0);
  assert.deepEqual(ru.proponerRutinas([1, 2, 3].map((d) => reg(a(d, 13, 30))), ahora), [], 'tres días no bastan');
  assert.deepEqual(ru.proponerRutinas([1, 2, 3, 4, 5, 6].map((d) => reg(a(d, 13, 30), 'aproximada')), ahora), [], 'los hechos con retraso no dicen la hora real');
  assert.deepEqual(ru.proponerRutinas([0, 10, 20, 30, 40, 50].map((m) => reg(a(5, 13, m))), ahora), [], 'seis registros de un solo día no son una rutina');
  assert.deepEqual(ru.proponerRutinas([1, 2, 3, 4, 5].map((d) => reg(new Date(2026, 8, d, 13, 30).getTime())), ahora), [], 'registros de hace más de 60 días no cuentan');
});

test('rutinas: lo que ya guarda Apoyo se conserva y lo desconocido también; datos rotos se ignoran', () => {
  nuevoEntorno();
  ap.guardarPersona({ nombre: 'Ana', telefono: '600112233' });
  ap.guardarMetodo({ habito: 'alcohol', nombre: 'Ducharme' });
  const r = rutina();
  assert.equal(ap.leerApoyo().personas.length, 1, 'las personas siguen');
  assert.equal(ap.leerMetodos('alcohol').length, 1, 'los métodos siguen');
  ap.guardarMetodo({ habito: 'alcohol', nombre: 'Caminar' });
  assert.equal(ru.leerRutinas('alcohol').length, 1, 'y las rutinas siguen tras otro cambio de Apoyo');
  assert.equal(ru.leerRutinas('alcohol')[0].id, r.id);
  const crudo = JSON.parse(localStorage.getItem(datos.CLAVES.apoyo));
  crudo.rutinas.push({ id: 'x', habito: 'alcohol', nombre: '', desde: 1, hasta: 2 }, null, { id: 'y', habito: 'alcohol', nombre: 'Rota', desde: 5, hasta: 5 }, 7);
  crudo.rutinaElecciones = [{ id: 'z' }, null];
  crudo.futuro = { cosa: 1 };
  localStorage.setItem(datos.CLAVES.apoyo, JSON.stringify(crudo));
  assert.equal(ru.leerRutinas('alcohol').length, 1);
  assert.deepEqual(ru.leerElecciones('alcohol'), []);
  ru.guardarAlternativa({ rutinaId: r.id, texto: 'Algo' });
  assert.deepEqual(JSON.parse(localStorage.getItem(datos.CLAVES.apoyo)).futuro, { cosa: 1 }, 'lo que esta versión no entiende se conserva');
});

test('rutinas: viajan en la copia de seguridad y «Borrar todos mis datos» se las lleva', async () => {
  nuevoEntorno();
  const r = rutina();
  ru.guardarAlternativa({ rutinaId: r.id, texto: 'Comer primero' });
  const copia = await import('../js/copia.js');
  assert.ok(copia.CLAVES_COPIA.includes(datos.CLAVES.apoyo), 'Apoyo está en la copia, y con él las rutinas');
  const exportada = JSON.parse(localStorage.getItem(datos.CLAVES.apoyo));
  assert.equal(exportada.rutinas.length, 1);
  datos.borrarTodo();
  assert.deepEqual(ru.leerRutinas('alcohol'), []);
});

test('tarjeta de Hoy: los textos dicen dónde estás, tu dato y la invitación, sin humor ni cifras ajenas', async () => {
  nuevoEntorno();
  const h = await import('../js/hoy-rutina.js');
  const r = rutina();
  const sin = h.textosDeRutina({ rutina: r, dato: { registros: 0, dias: 0 } }, a(7, 13, 10));
  assert.equal(sin.donde, 'Tu franja empieza a las 13:30 (de 13:30 a 14:30).');
  assert.equal(sin.cuantos, 'Todavía no hay registros tuyos en esta franja.');
  assert.equal(sin.invitacion, 'Si no cambias nada, la rutina sigue igual. ¿Pruebas otra cosa hoy?');
  const dentro = h.textosDeRutina({ rutina: r, dato: { registros: 1, dias: 1 } }, a(7, 13, 45));
  assert.equal(dentro.donde, 'Estás en tu franja de 13:30 a 14:30.');
  assert.equal(dentro.cuantos, 'En los últimos 28 días hay 1 registro tuyo en esta franja, en 1 día.');
  const varios = h.textosDeRutina({ rutina: r, dato: { registros: 7, dias: 5 } }, a(7, 14, 0));
  assert.equal(varios.cuantos, 'En los últimos 28 días hay 7 registros tuyos en esta franja, en 5 días.');
  assert.equal(h.avisoDeElegida('Comer primero'), 'Anotado: «Comer primero». Es solo una nota tuya.');
  for (const t of [...Object.values(sin), h.TEXTO_SIN_ALTERNATIVAS, h.AVISO_AHORA_NO]) assert.ok(!/guiño|jaja|!/i.test(t), 'sin humor ni admiraciones: ' + t);
});
