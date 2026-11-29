// Pruebas de js/tendencias.js (las tres tarjetas de Hoy) con datos inventados y hora de Madrid fijada.
// Uso: node --test tools/probar_tendencias.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { SESIONES_PREVIAS, sesionesDeHoy, tarjetasDeTendencia } from '../js/tendencias.js';

// Hora local de Madrid en noviembre de 2026 (sin cambio de hora). Una hora de 24 o más cae en el día siguiente.
const local = (dia, h = 0, min = 0) => new Date(2026, 10, dia, h, min).getTime();
let n = 0;
const reg = (ts) => ({ id: 'r' + ++n, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null });
// Una sesión: un registro por cada hora dada ([h, min]) del día `dia`.
const sesion = (dia, ...horas) => horas.map(([h, m = 0]) => reg(local(dia, h, m)));
const nb = (texto) => texto.replace(/ /g, ' ');

// Siete tardes iguales (del 9 al 15): registros a las 21:00, 22:00 y 23:00. Ritmo: 3 registros en 2 h = 1,5 por hora.
const habituales = () => [9, 10, 11, 12, 13, 14, 15].flatMap((d) => sesion(d, [21], [22], [23]));
const conHoy = (...horas) => [...habituales(), ...sesion(16, ...horas)];
const NOCHE_16 = local(16, 23, 30);

const textos = (r) => r.map((t) => t.texto);
const flechas = (r) => r.map((t) => t.flecha);

test('sin registros, las tres tarjetas dicen «Reuniendo datos», en su orden', () => {
  const r = tarjetasDeTendencia([], NOCHE_16);
  assert.deepEqual(r.map((t) => t.id), ['empezaste', 'ritmo', 'cantidad']);
  assert.deepEqual(r.map((t) => t.etiqueta), ['Cuándo empezaste', 'A qué ritmo', 'Cantidad hoy']);
  assert.deepEqual(textos(r), ['Reuniendo datos', 'Reuniendo datos', 'Reuniendo datos']);
  assert.deepEqual(flechas(r), ['plana', 'plana', 'plana']);
});

test('con una sola sesión (la de hoy) no hay con qué comparar y sigue «Reuniendo datos»', () => {
  const r = tarjetasDeTendencia(sesion(16, [21], [22]), local(16, 22, 30));
  assert.deepEqual(textos(r), ['Reuniendo datos', 'Reuniendo datos', 'Reuniendo datos']);
});

test('con una sola sesión anterior ya se puede comparar', () => {
  const lista = [...sesion(15, [21], [22], [23]), ...sesion(16, [21], [22], [23])];
  assert.deepEqual(textos(tarjetasDeTendencia(lista, NOCHE_16)), ['Como de costumbre', 'Ritmo habitual', '3 · como tu media']);
});

test('hoy igual que de costumbre: las tres tarjetas dicen «como siempre»', () => {
  const r = tarjetasDeTendencia(conHoy([21], [22], [23]), NOCHE_16);
  assert.deepEqual(textos(r), ['Como de costumbre', 'Ritmo habitual', '3 · como tu media']);
  assert.deepEqual(flechas(r), ['plana', 'plana', 'plana']);
});

test('sin registros hoy: las dos primeras lo dicen y «Cantidad hoy» cuenta 0 frente a tu media', () => {
  const r = tarjetasDeTendencia(habituales(), local(16, 12));
  assert.deepEqual(textos(r), ['Sin registros hoy', 'Sin registros hoy', '0 · 3 menos que tu media']);
  assert.deepEqual(flechas(r), ['plana', 'plana', 'arriba']);
});

test('«hoy» deja de ser la última sesión cuando ha habido un sueño: a las 10 h sin registrar, no antes', () => {
  // Último registro: 23:00 del día 15. Sin patrón propio, un hueco cuenta como sueño desde 10 h.
  const antes = tarjetasDeTendencia(habituales(), local(16, 8, 59));
  assert.deepEqual(textos(antes), ['Como de costumbre', 'Ritmo habitual', '3 · como tu media'], 'a las 9 h 59 min sigue siendo la sesión de hoy');
  const despues = tarjetasDeTendencia(habituales(), local(16, 9, 0));
  assert.equal(despues[0].texto, 'Sin registros hoy', 'a las 10 h ya empieza otro día');
});

test('con hora de dormir aprendida, «hoy» caduca a partir de 4 h si el hueco empieza de noche', () => {
  // Siete días con registros a las 08:00, 21:00 y 23:00: aprende que duerme de 23:00 a 08:00.
  const dias = [16, 17, 18, 19, 20, 21, 22].flatMap((d) => sesion(d, [8], [21], [23]));
  const t = (h, m) => tarjetasDeTendencia(dias, local(23, h, m))[0].texto;
  assert.notEqual(t(2, 59), 'Sin registros hoy', 'a las 3 h 59 min del último registro sigue siendo hoy');
  assert.equal(t(3, 0), 'Sin registros hoy', 'a las 4 h justas ya ha habido sueño');
  // Sin patrón (solo con los dos últimos días), 4 h no bastan para partir: hacen falta 10 h.
  const pocos = [21, 22].flatMap((d) => sesion(d, [8], [21], [23]));
  assert.notEqual(tarjetasDeTendencia(pocos, local(23, 3, 0))[0].texto, 'Sin registros hoy');
});

test('«Cuándo empezaste»: compara con tu hora habitual de empezar', () => {
  const empezar = (...hora) => tarjetasDeTendencia(conHoy(hora), NOCHE_16)[0];
  const tarde = empezar(22, 10);
  assert.equal(tarde.texto, '1\u00A0h 10\u00A0min más tarde que de costumbre'); // las unidades pegadas a su cifra; «1 h» y «10 min» pueden separarse
  assert.equal(tarde.flecha, 'arriba');
  const pronto = empezar(20, 20);
  assert.equal(pronto.texto, `${nb('40 min')} antes que de costumbre`);
  assert.equal(pronto.flecha, 'abajo');
});

test('«Cuándo empezaste»: menos de 9 minutos de diferencia es «como de costumbre»', () => {
  const empezar = (h, m) => tarjetasDeTendencia(conHoy([h, m]), NOCHE_16)[0];
  assert.equal(empezar(21, 8).texto, 'Como de costumbre');
  assert.equal(empezar(21, 9).texto, `${nb('9 min')} más tarde que de costumbre`);
  assert.equal(empezar(20, 52).texto, 'Como de costumbre');
  assert.equal(empezar(20, 51).texto, `${nb('9 min')} antes que de costumbre`);
});

test('«Cuándo empezaste»: 23:50 y 00:10 están a 20 minutos, no a casi un día (el día empieza donde duermes)', () => {
  // Siete tardes que empiezan entre las 23:40 y las 00:20 (de la medianoche en adelante cuentan para el día siguiente).
  const empiezan = [[9, 23, 50], [10, 24, 10], [11, 23, 40], [12, 24, 20], [13, 23, 55], [14, 24, 5], [15, 23, 45]];
  const previas = empiezan.flatMap(([d, h, m]) => [reg(local(d, h, m)), reg(local(d, h + 1, m))]);
  // Hoy empieza a las 23:30. El habitual (la mediana) son las 23:55: 25 minutos antes.
  const r = tarjetasDeTendencia([...previas, ...sesion(16, [23, 30])], local(17, 0, 15));
  assert.equal(r[0].texto, `${nb('25 min')} antes que de costumbre`);
  assert.equal(r[0].flecha, 'abajo');
  // Y empezar a las 00:10 de hoy (día siguiente) es 15 minutos después del habitual, no 23 horas antes.
  const despues = tarjetasDeTendencia([...previas, ...sesion(16, [24, 10])], local(17, 1, 0));
  assert.equal(despues[0].texto, `${nb('15 min')} más tarde que de costumbre`);
});

test('«Cuándo empezaste»: solo cuentan las 7 sesiones anteriores más recientes', () => {
  // Ocho sesiones antiguas que empiezan a las 23:00 y siete recientes a las 20:00, 20:00, 20:00, 22:00, 23:00, 23:00 y 23:00 (mediana: 22:00).
  // Con 6 sesiones la mediana sería 23:00 y con 8 o más también (todas las antiguas empujan hacia las 23:00).
  const antiguas = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((d) => sesion(d, [23]));
  const recientes = [[9, 20], [10, 20], [11, 20], [12, 22], [13, 23], [14, 23], [15, 23]].flatMap(([d, h]) => sesion(d, [h]));
  const r = tarjetasDeTendencia([...antiguas, ...recientes, ...sesion(16, [22])], local(16, 22, 30));
  assert.equal(r[0].texto, 'Como de costumbre');
  assert.equal(SESIONES_PREVIAS, 7);
});

test('«Cuándo empezaste»: empezar a horas que cruzan las 19:00 o las 23:00 no rompe la comparación', () => {
  // El día se corta donde duermes (por defecto, hacia las 03:00), no a una hora cualquiera de la tarde o la noche.
  for (const centro of [19, 23]) {
    // Siete días que empiezan entre media hora antes y media hora después de la hora en punto (mediana: la hora en punto).
    const previas = [9, 10, 11, 12, 13, 14, 15].flatMap((d, i) => {
      const total = centro * 60 + (i - 3) * 10;
      return sesion(d, [Math.floor(total / 60), total % 60]);
    });
    const r = tarjetasDeTendencia([...previas, ...sesion(16, [centro])], local(16, centro, 30));
    assert.equal(r[0].texto, 'Como de costumbre', `empezando en torno a las ${centro}:00`);
  }
});

test('«A qué ritmo»: más rápido, más pausado o el de siempre, con un margen del 8 %', () => {
  const ritmo = (...horas) => tarjetasDeTendencia(conHoy(...horas), NOCHE_16)[1];
  const rapido = ritmo([21], [21, 30], [22]); // 3 en 1 h: el doble
  assert.deepEqual([rapido.texto, rapido.flecha], ['Más rápido que tu media', 'abajo']);
  const pausado = ritmo([21], [23], [25]); // 3 en 4 h: la mitad
  assert.deepEqual([pausado.texto, pausado.flecha], ['Más pausado que tu media', 'arriba']);
});

test('«A qué ritmo»: bordes del margen del 8 % (lo habitual son 1,5 registros por hora)', () => {
  const ritmo = (...horas) => tarjetasDeTendencia(conHoy(...horas), NOCHE_16)[1];
  assert.equal(ritmo([21], [22, 5], [23, 10]).texto, 'Ritmo habitual', '2 h 10 min: 7,7 % más lento');
  assert.equal(ritmo([21], [22, 5], [23, 15]).texto, 'Más pausado que tu media', '2 h 15 min: 11 % más lento');
  assert.equal(ritmo([21], [22, 0], [22, 55]).texto, 'Ritmo habitual', '1 h 55 min: 4 % más rápido');
  assert.equal(ritmo([21], [22, 0], [22, 50]).texto, 'Más rápido que tu media', '1 h 50 min: 9 % más rápido');
});

test('«A qué ritmo»: con un solo registro hoy, o sin sesiones anteriores con dos o más, sigue reuniendo datos', () => {
  assert.equal(tarjetasDeTendencia(conHoy([21]), NOCHE_16)[1].texto, 'Reuniendo datos');
  const unaSolaCadaDia = [9, 10, 11, 12, 13, 14, 15].flatMap((d) => sesion(d, [21]));
  assert.equal(tarjetasDeTendencia([...unaSolaCadaDia, ...sesion(16, [21], [22], [23])], NOCHE_16)[1].texto, 'Reuniendo datos');
});

test('«A qué ritmo»: una sesión de menos de 15 minutos cuenta como de 15 (no se divide entre casi cero)', () => {
  const previas = [9, 10, 11, 12, 13, 14, 15].flatMap((d) => sesion(d, [21], [21, 1]));
  // Antes, 2 en 1 minuto; hoy, 2 en 10 minutos: con el mínimo de 15 minutos las dos son iguales (8 por hora).
  const r = tarjetasDeTendencia([...previas, ...sesion(16, [21], [21, 10])], local(16, 21, 30));
  assert.equal(r[1].texto, 'Ritmo habitual');
});

test('«Cantidad hoy»: la cifra y cuánto se aparta de tu media', () => {
  const cantidad = (...horas) => tarjetasDeTendencia(conHoy(...horas), NOCHE_16)[2];
  const mas = cantidad([21], [22], [23], [24], [25]);
  assert.deepEqual([mas.texto, mas.flecha], ['5 · 2 más que tu media', 'abajo']);
  const menos = cantidad([21]);
  assert.deepEqual([menos.texto, menos.flecha], ['1 · 2 menos que tu media', 'arriba']);
  const igual = cantidad([21], [22], [23]);
  assert.deepEqual([igual.texto, igual.flecha], ['3 · como tu media', 'plana']);
  assert.equal(cantidad([21], [22]).texto, '2 · 1 menos que tu media');
  assert.equal(cantidad([21], [22], [23], [24]).texto, '4 · 1 más que tu media');
});

test('«Cantidad hoy»: con cantidad par de sesiones anteriores, tu media es el central de arriba (como «Registro»)', () => {
  // Sesiones anteriores de 2, 3, 4 y 5 registros → el central de arriba es 4 (el de abajo sería 3).
  const previas = [
    ...sesion(11, [21], [22]),
    ...sesion(12, [21], [22], [23]),
    ...sesion(13, [21], [22], [23], [24]),
    ...sesion(14, [21], [22], [23], [24], [25]),
  ];
  const hoy = sesion(15, [21], [22], [23], [24]);
  assert.equal(tarjetasDeTendencia([...previas, ...hoy], local(16, 1, 30))[2].texto, '4 · como tu media');
});

test('no depende del orden de entrada y no cambia la lista original', () => {
  const lista = conHoy([22, 10], [23, 0], [24, 0]);
  const copia = lista.slice();
  const esperado = tarjetasDeTendencia(lista, local(17, 0, 30));
  assert.deepEqual(tarjetasDeTendencia(lista.slice().reverse(), local(17, 0, 30)), esperado);
  assert.deepEqual(lista, copia);
});

test('sesionesDeHoy: la de hoy y, como mucho, las 7 anteriores', () => {
  const antiguas = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((d) => sesion(d, [20]));
  const lista = [...antiguas, ...habituales(), ...sesion(16, [21], [22])];
  const h = sesionesDeHoy(lista, local(16, 22, 30));
  assert.equal(h.actual.length, 2);
  assert.equal(h.previas.length, 7);
  assert.deepEqual(h.previas[6].map((x) => x.ts), sesion(15, [21], [22], [23]).map((x) => x.ts));
  // Sin registros hoy, la última sesión pasa a ser una de las anteriores (y siguen siendo 7 como mucho).
  const sin = sesionesDeHoy([...antiguas, ...habituales()], local(16, 12));
  assert.equal(sin.actual.length, 0);
  assert.equal(sin.previas.length, 7);
  assert.equal(sin.previas[6].length, 3);
  assert.deepEqual(sesionesDeHoy([], local(16, 12)).actual, []);
});
