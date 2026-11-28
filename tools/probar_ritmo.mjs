// Pruebas de js/ritmo.js con datos inventados y hora de Madrid fijada. Uso: node --test tools/probar_ritmo.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { POSICION_HABITUAL } from '../js/indicador.js';
import { RAZON_TOPE, colorAguja, colorTexto, esHuecoDeSueno, intervaloMedianoMs, mezclar, ritmoActual, sesiones, ventanaDeSueno } from '../js/ritmo.js';

const HORA = 3600000;
const MINUTO = 60000;
// Hora local de Madrid (mes 1-12).
const local = (a, m, d, h = 0, min = 0) => new Date(a, m - 1, d, h, min).getTime();
let n = 0;
const reg = (ts) => ({ id: 'r' + ++n, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null });
const regs = (...tss) => tss.map(reg);

// Dos registros de octubre de 2026 (sin cambio de hora): uno a las h:m del día `dia` y otro `minutos` minutos después.
const par = (dia, h, m, minutos) => {
  const inicio = local(2026, 10, dia, h, m);
  return [reg(inicio), reg(inicio + minutos * MINUTO)];
};
// `cuantas` noches seguidas con el mismo par. Entre un par y el siguiente queda un hueco que NO empieza de noche.
const noches = (cuantas, h, m, minutos) => Array.from({ length: cuantas }, (_, i) => par(i + 1, h, m, minutos)).flat();
// Una noche por cada hora de inicio (día 1, 2, 3…), todas de la misma duración.
const nochesConInicios = (inicios, minutos) => inicios.flatMap(([h, m], i) => par(i + 1, h, m, minutos));

test('ventanaDeSueno: con menos de 5 huecos de noche no hay patrón propio y se parte del modelo de partida', () => {
  assert.deepEqual(ventanaDeSueno([]), { horaInicio: 23, duracionH: 8, aprendida: false });
  assert.deepEqual(ventanaDeSueno(noches(4, 23, 0, 12 * 60)), { horaInicio: 23, duracionH: 8, aprendida: false });
});

test('ventanaDeSueno: con 5 huecos de noche ya aprende (y con 6, también)', () => {
  assert.equal(ventanaDeSueno(noches(5, 23, 0, 8 * 60)).aprendida, true);
  assert.equal(ventanaDeSueno(noches(6, 23, 0, 8 * 60)).aprendida, true);
});

test('ventanaDeSueno: aprende la hora y la duración, con la duración entre 5 y 10 h', () => {
  const v = ventanaDeSueno(noches(6, 23, 0, 9 * 60));
  assert.deepEqual(v, { horaInicio: 23, duracionH: 9, aprendida: true });
  assert.equal(ventanaDeSueno(noches(6, 23, 0, 12 * 60)).duracionH, 10, '12 h se recorta a 10 h');
  assert.equal(ventanaDeSueno(noches(6, 23, 0, 10 * 60)).duracionH, 10);
  assert.equal(ventanaDeSueno(noches(6, 23, 0, 5 * 60)).duracionH, 5);
  assert.equal(ventanaDeSueno(noches(6, 23, 0, 5.5 * 60)).duracionH, 5.5);
  assert.equal(ventanaDeSueno(noches(6, 23, 0, 4.5 * 60)).duracionH, 5, '4,5 h se sube a 5 h');
});

test('ventanaDeSueno: solo cuentan los huecos de 4 a 14 h, bordes incluidos', () => {
  const aprende = (minutos) => ventanaDeSueno(noches(6, 23, 0, minutos)).aprendida;
  assert.equal(aprende(3 * 60 + 59), false);
  assert.equal(aprende(4 * 60), true);
  assert.equal(aprende(14 * 60), true);
  assert.equal(aprende(14 * 60 + 1), false);
});

test('ventanaDeSueno: solo cuentan los huecos que empiezan de 20:00 a 04:00, bordes incluidos', () => {
  const aprende = (h, m) => ventanaDeSueno(noches(6, h, m, 8 * 60)).aprendida;
  assert.equal(aprende(20, 0), true);
  assert.equal(aprende(19, 59), false);
  assert.equal(aprende(4, 0), true);
  assert.equal(aprende(4, 1), false);
  assert.equal(aprende(14, 0), false, 'un hueco de 8 h que empieza a las 14:00 no es dormir');
  // Seis huecos de día de 8 h (14:00 → 22:00): si contaran los de día, habría patrón.
  const dia = [];
  for (let d = 1; d <= 6; d++) dia.push(...par(d, 14, 0, 8 * 60));
  assert.equal(ventanaDeSueno(dia).aprendida, false);
});

test('ventanaDeSueno: la hora aprendida es la mediana de las horas de inicio', () => {
  const lista = nochesConInicios([[21, 0], [22, 0], [23, 0], [23, 30], [23, 45]], 9 * 60);
  const v = ventanaDeSueno(lista);
  assert.equal(v.aprendida, true);
  assert.equal(v.horaInicio, 23);
  assert.equal(v.duracionH, 9);
});

test('ventanaDeSueno: no depende del orden en que lleguen los registros ni cambia la lista original', () => {
  const lista = nochesConInicios([[21, 0], [22, 0], [23, 0], [23, 30], [23, 45]], 9 * 60);
  const copia = lista.slice();
  const esperado = ventanaDeSueno(lista);
  assert.deepEqual(ventanaDeSueno(lista.slice().reverse()), esperado);
  assert.deepEqual(lista, copia);
});

test('ventanaDeSueno: con cantidad par de huecos toma el central de arriba, como «Registro»', () => {
  const v = ventanaDeSueno(nochesConInicios([[21, 0], [22, 0], [22, 30], [23, 0], [23, 30], [23, 45]], 9 * 60));
  assert.equal(v.horaInicio, 23, 'el central de abajo sería 22:30');
});

test('ventanaDeSueno: la mediana de la hora NO es circular (comportamiento heredado de «Registro»)', () => {
  // Cuatro noches que empiezan entre las 22:00 y las 23:30 y una a las 00:30. Una mediana circular daría las 23:00;
  // la heredada ordena de 0 a 24 y da las 22:30. Se deja fijado para que un cambio sea una decisión y no un accidente.
  const lista = [...nochesConInicios([[22, 0], [22, 30], [23, 0], [23, 30]], 9 * 60), ...par(6, 0, 30, 9 * 60)];
  const v = ventanaDeSueno(lista);
  assert.equal(v.aprendida, true);
  assert.equal(v.horaInicio, 22.5);
});

test('esHuecoDeSueno: menos de 4 h nunca; sin patrón, desde 10 h', () => {
  const sin = { horaInicio: 23, duracionH: 8, aprendida: false };
  const t0 = local(2026, 10, 1, 23, 0);
  assert.equal(esHuecoDeSueno(t0, t0 + 3.99 * HORA, sin), false);
  assert.equal(esHuecoDeSueno(t0, t0 + 4 * HORA, sin), false);
  assert.equal(esHuecoDeSueno(t0, t0 + 9.9 * HORA, sin), false);
  assert.equal(esHuecoDeSueno(t0, t0 + 10 * HORA, sin), true);
  const tarde = local(2026, 10, 1, 14, 0);
  assert.equal(esHuecoDeSueno(tarde, tarde + 10 * HORA, sin), true, 'sin patrón no se exige una hora concreta');
});

test('esHuecoDeSueno: con patrón, el hueco ha de empezar a 5 h o menos de la hora de dormir (también pasada la medianoche)', () => {
  const con = { horaInicio: 23, duracionH: 8, aprendida: true };
  const desde = (h, m = 0) => esHuecoDeSueno(local(2026, 10, 1, h, m), local(2026, 10, 1, h, m) + 6 * HORA, con);
  assert.equal(desde(23), true);
  assert.equal(desde(18), true, 'justo 5 h antes');
  assert.equal(desde(17, 59), false);
  assert.equal(desde(4), true, 'las 04:00 están a 5 h de las 23:00 por detrás de la medianoche');
  assert.equal(desde(4, 1), false);
  assert.equal(desde(14), false);
  const t0 = local(2026, 10, 1, 23, 0);
  assert.equal(esHuecoDeSueno(t0, t0 + 3.99 * HORA, con), false, 'menos de 4 h nunca');
  assert.equal(esHuecoDeSueno(t0, t0 + 4 * HORA, con), true, '4 h justas ya cuentan');
});

test('sesiones: sin registros, ninguna; con uno, una', () => {
  assert.deepEqual(sesiones([]), []);
  const uno = regs(local(2026, 10, 1, 22));
  assert.deepEqual(sesiones(uno), [uno]);
});

test('sesiones: sin patrón propio parten los huecos de 10 h o más, no los de menos', () => {
  const a = regs(local(2026, 10, 1, 21, 0), local(2026, 10, 1, 22, 30), local(2026, 10, 2, 0, 30));
  const b = regs(local(2026, 10, 2, 10, 30)); // 10 h después de las 00:30
  const c = regs(local(2026, 10, 2, 19, 30)); // 9 h después de las 10:30: sigue en la misma sesión
  const s = sesiones([...a, ...b, ...c]);
  assert.equal(s.length, 2);
  assert.deepEqual(s[0].map((x) => x.id), a.map((x) => x.id));
  assert.deepEqual(s[1].map((x) => x.id), [...b, ...c].map((x) => x.id));
});

test('sesiones: con patrón propio, un hueco largo de mediodía no parte la sesión y uno que empieza de noche sí', () => {
  const lista = noches(6, 23, 0, 12 * 60); // aprende dormir a las 23:00
  assert.equal(ventanaDeSueno(lista).aprendida, true);
  const [doce, noche] = par(8, 12, 0, 10 * 60 + 30); // 12:00 y 22:30 del día 8: 10,5 h de hueco que empieza de día
  const manana = reg(local(2026, 10, 9, 8, 0)); // 9,5 h después de las 22:30: empieza de noche
  const s = sesiones([...lista, doce, noche, manana]);
  const delDia = s.find((ses) => ses.includes(doce));
  assert.ok(delDia.includes(noche), 'las 12:00 y las 22:30 van juntas: 10,5 h de día no son dormir');
  assert.ok(!delDia.includes(manana), 'de las 22:30 a las 08:00 sí hay sueño aunque sean menos de 10 h');
  assert.deepEqual(s[s.length - 1], [manana]);
  // Sin patrón (solo estos tres) pasa al revés: 10,5 h parten y 9,5 h no.
  const sin = sesiones([doce, noche, manana]);
  assert.deepEqual(sin.map((x) => x.length), [1, 2]);
});

test('sesiones: con patrón propio importa a qué hora empieza el hueco y no cuánto dura (heredado de «Registro»)', () => {
  // Un silencio de tres días que empieza a las 14:00 NO parte la sesión; uno que empieza a las 22:00, sí.
  // Se deja fijado para que cambiarlo sea una decisión y no un accidente.
  const lista = noches(6, 23, 0, 4 * 60);
  assert.equal(ventanaDeSueno(lista).aprendida, true);
  const [deDia, luego] = regs(local(2026, 10, 8, 14, 0), local(2026, 10, 11, 23, 0));
  const juntas = sesiones([...lista, deDia, luego]).find((ses) => ses.includes(deDia));
  assert.ok(juntas.includes(luego), 'tres días sin registros tras uno de las 14:00 siguen en la misma sesión');
  const [deNoche, despues] = regs(local(2026, 10, 8, 22, 0), local(2026, 10, 11, 23, 0));
  const separadas = sesiones([...lista, deNoche, despues]).find((ses) => ses.includes(deNoche));
  assert.ok(!separadas.includes(despues), 'el mismo silencio empezando a las 22:00 sí parte la sesión');
});

test('sesiones: no depende del orden de entrada y no cambia la lista original', () => {
  const lista = noches(6, 23, 0, 12 * 60);
  const copia = lista.slice();
  const alReves = lista.slice().reverse();
  assert.deepEqual(sesiones(alReves).map((x) => x.map((y) => y.id)), sesiones(lista).map((x) => x.map((y) => y.id)));
  assert.deepEqual(lista, copia);
});

test('intervaloMedianoMs: pide 3 sesiones; mide del final de una al inicio de la siguiente', () => {
  const s1 = regs(local(2026, 10, 1, 21), local(2026, 10, 1, 23));
  const s2 = regs(local(2026, 10, 3, 21), local(2026, 10, 3, 23)); // 46 h después del final de s1
  const s3 = regs(local(2026, 10, 4, 23)); // 24 h después del final de s2
  assert.equal(intervaloMedianoMs([]), null);
  assert.equal(intervaloMedianoMs([s1]), null);
  assert.equal(intervaloMedianoMs([s1, s2]), null);
  // Huecos: 46 h y 24 h. Con cantidad par se toma el central de arriba: 46 h.
  assert.equal(intervaloMedianoMs([s1, s2, s3]), 46 * HORA);
  // Con cantidad impar, el del medio: huecos 46 h, 24 h, 30 h → 30 h
  const s4 = regs(local(2026, 10, 6, 5, 0)); // 30 h después de las 23:00 del día 4
  assert.equal(intervaloMedianoMs([s1, s2, s3, s4]), 30 * HORA);
});

test('ritmoActual: sin registros, y con registros pero sin ritmo todavía', () => {
  const ahora = local(2026, 10, 5, 12);
  assert.deepEqual(ritmoActual([], ahora), { ultimo: null, transcurridoMs: null, medianaMs: null, razon: null, f: 0 });
  const pocos = regs(local(2026, 10, 1, 21), local(2026, 10, 3, 21));
  const r = ritmoActual(pocos, ahora);
  assert.equal(r.ultimo.id, pocos[1].id);
  assert.equal(r.transcurridoMs, ahora - pocos[1].ts);
  assert.equal(r.razon, null);
  assert.equal(r.medianaMs, null);
  assert.equal(r.f, 0);
});

test('ritmoActual: con ritmo, la razón es lo transcurrido entre lo habitual y la aguja llega al final a 1,6 veces', () => {
  // Tres sesiones separadas por 24 h entre el final de una y el inicio de la siguiente → habitual 24 h
  const lista = regs(local(2026, 10, 1, 22), local(2026, 10, 2, 22), local(2026, 10, 3, 22));
  const ultimo = lista[2].ts;
  const en = (horas) => ritmoActual(lista, ultimo + horas * HORA);
  assert.equal(en(0).medianaMs, 24 * HORA);
  assert.equal(en(0).razon, 0);
  assert.equal(en(0).f, 0);
  assert.equal(en(12).razon, 0.5);
  assert.equal(en(12).f, 0.5 / RAZON_TOPE);
  assert.equal(en(24).razon, 1);
  assert.equal(en(24).f, 1 / RAZON_TOPE);
  assert.equal(en(24 * RAZON_TOPE).f, 1);
  assert.equal(en(100).razon, 100 / 24);
  assert.equal(en(100).f, 1, 'la aguja no pasa del final');
  assert.equal(en(-5).transcurridoMs, 0, 'una hora anterior al último registro (reloj atrasado) cuenta como 0');
  assert.equal(en(-5).f, 0);
});

test('ritmoActual: un registro con retraso, anterior al último, no cambia cuál es el último', () => {
  const base = regs(local(2026, 10, 1, 22), local(2026, 10, 2, 22), local(2026, 10, 3, 22));
  const tarde = reg(local(2026, 10, 3, 20)); // anotado después, pero de hora anterior
  const r = ritmoActual([...base, tarde], local(2026, 10, 3, 23));
  assert.equal(r.ultimo.id, base[2].id);
});

test('colores: extremos y mitad de la maqueta (terracota → ámbar → salvia)', () => {
  assert.equal(colorAguja(0), '#c0583b');
  assert.equal(colorAguja(1), '#b7791f');
  assert.equal(colorAguja(RAZON_TOPE), '#3f7f63');
  assert.equal(colorAguja(0.5), '#bc692d');
  assert.equal(colorAguja(-3), '#c0583b', 'por debajo de 0 no se pasa');
  assert.equal(colorAguja(9), '#3f7f63', 'por encima del tope no se pasa');
  assert.equal(colorTexto(0), '#a8452b');
  assert.equal(colorTexto(1), '#8a5a00');
  assert.equal(colorTexto(RAZON_TOPE), '#2f6b4f');
  assert.equal(colorTexto(-3), '#a8452b', 'por debajo de 0 no se pasa');
  assert.equal(colorTexto(9), '#2f6b4f', 'por encima del tope no se pasa');
});

test('mezclar: extremos y redondeo', () => {
  assert.equal(mezclar('#000000', '#ffffff', 0), '#000000');
  assert.equal(mezclar('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(mezclar('#000000', '#ffffff', 0.5), '#808080'); // 127,5 → 128
  assert.equal(mezclar('#ff0000', '#0000ff', 0.25), '#bf0040');
});

test('el tope de la aguja y la marca de «lo habitual» del indicador son la misma cuenta', () => {
  assert.equal(POSICION_HABITUAL, 1 / RAZON_TOPE);
});
