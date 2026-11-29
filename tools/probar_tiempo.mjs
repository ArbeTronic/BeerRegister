// Pruebas de js/tiempo.js (formato de horas, duraciones y fechas) con hora de Madrid fijada. Uso: node --test tools/probar_tiempo.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { diaEnPlural, diaRelativo, duracion, fechaConAnio, fechaCorta, fechaIso, fechaLarga, fechaMedia, hora, horaConDia, sinSaltos, unirUnidades } from '../js/tiempo.js';

// Hora local de Madrid (mes 1-12).
const local = (a, m, d, h = 0, min = 0, s = 0, ms = 0) => new Date(a, m - 1, d, h, min, s, ms).getTime();

test('la prueba corre en hora de Madrid', () => {
  assert.equal(new Date(local(2026, 11, 28, 12)).getTimezoneOffset(), -60);
  assert.equal(new Date(local(2026, 7, 1, 12)).getTimezoneOffset(), -120);
});

test('hora y fecha corta', () => {
  assert.equal(hora(local(2026, 11, 28, 9, 5)), '09:05');
  assert.equal(fechaCorta(local(2026, 11, 28, 9, 5)), 'sáb 28 nov');
});

test('duracion: minutos, horas, horas y minutos, y días desde 48 h', () => {
  assert.equal(duracion(0), '0 min');
  assert.equal(duracion(30), '30 min');
  assert.equal(duracion(60), '1 h');
  assert.equal(duracion(65), '1 h 05 min');
  assert.equal(duracion(90), '1 h 30 min');
  assert.equal(duracion(150), '2 h 30 min');
  assert.equal(duracion(1440), '24 h');
  assert.equal(duracion(47 * 60 + 59), '47 h 59 min');
  assert.equal(duracion(48 * 60), '2 días');
  assert.equal(duracion(-5), '0 min');
});

test('horaConDia: hoy, ayer y más antiguo', () => {
  const ahora = local(2026, 11, 28, 21, 45);
  assert.equal(horaConDia(local(2026, 11, 28, 19, 15), ahora), '19:15');
  assert.equal(horaConDia(ahora, ahora), '21:45');
  assert.equal(horaConDia(local(2026, 11, 27, 22, 0), ahora), 'ayer 22:00');
  assert.equal(horaConDia(local(2026, 11, 26, 10, 0), ahora), 'jue 26 nov 10:00');
});

test('horaConDia: la frontera es la medianoche local', () => {
  const ahora = local(2026, 11, 28, 21, 45);
  assert.equal(horaConDia(local(2026, 11, 28, 0, 0, 0, 0), ahora), '00:00');
  assert.equal(horaConDia(local(2026, 11, 27, 23, 59, 59, 999), ahora), 'ayer 23:59');
  assert.equal(horaConDia(local(2026, 11, 27, 0, 0, 0, 0), ahora), 'ayer 00:00');
  assert.equal(horaConDia(local(2026, 11, 26, 23, 59, 59, 999), ahora), 'jue 26 nov 23:59');
});

test('horaConDia: cambios de hora (marzo y octubre) y cambio de mes/año', () => {
  // 29 de marzo de 2026: el día empieza con 23 h; 25 de octubre de 2026: dura 25 h.
  assert.equal(horaConDia(local(2026, 3, 28, 12, 0), local(2026, 3, 29, 10, 0)), 'ayer 12:00');
  assert.equal(horaConDia(local(2026, 10, 24, 23, 30), local(2026, 10, 25, 10, 0)), 'ayer 23:30');
  assert.equal(horaConDia(local(2026, 10, 25, 0, 30), local(2026, 10, 25, 10, 0)), '00:30');
  // El día siguiente al cambio es el que delata contar «ayer» como «hoy menos 24 h».
  assert.equal(horaConDia(local(2026, 3, 29, 12, 0), local(2026, 3, 30, 10, 0)), 'ayer 12:00');
  assert.equal(horaConDia(local(2026, 3, 28, 23, 30), local(2026, 3, 30, 10, 0)), 'sáb 28 mar 23:30');
  assert.equal(horaConDia(local(2026, 10, 25, 0, 30), local(2026, 10, 26, 10, 0)), 'ayer 00:30');
  assert.equal(horaConDia(local(2026, 10, 24, 23, 30), local(2026, 10, 26, 10, 0)), 'sáb 24 oct 23:30');
  assert.equal(horaConDia(local(2026, 11, 30, 22, 0), local(2026, 12, 1, 8, 0)), 'ayer 22:00');
  assert.equal(horaConDia(local(2026, 12, 31, 23, 0), local(2027, 1, 1, 0, 30)), 'ayer 23:00');
});

test('horaConDia: una hora «futura» no se llama ayer', () => {
  const ahora = local(2026, 11, 28, 21, 45);
  assert.equal(horaConDia(local(2026, 11, 28, 22, 10), ahora), '22:10');
});

test('sinSaltos: cambia los espacios por espacios duros y no toca nada más', () => {
  assert.equal(sinSaltos('1 h 30 min'), '1\u00A0h\u00A030\u00A0min');
  assert.equal(sinSaltos('2 h'), '2\u00A0h');
  assert.equal(sinSaltos('sin espacios'.replace(/ /g, '')), 'sinespacios');
  assert.ok(!sinSaltos(duracion(150)).includes(' '));
  assert.equal(sinSaltos(duracion(150)).replace(/\u00A0/g, ' '), duracion(150));
});

test('unirUnidades: junta cada cifra con su unidad y deja partir entre un par y el siguiente', () => {
  assert.equal(unirUnidades('1 h 10 min'), '1\u00A0h 10\u00A0min');
  assert.equal(unirUnidades('1 h 05 min'), '1\u00A0h 05\u00A0min');
  assert.equal(unirUnidades('30 min'), '30\u00A0min');
  assert.equal(unirUnidades('2 h'), '2\u00A0h');
  assert.equal(unirUnidades('3 días'), '3\u00A0días');
  // solo unidades de tiempo exactas: ni «horas» ni «mins», ni cifras sueltas
  assert.equal(unirUnidades('2 horas y 3 mins'), '2 horas y 3 mins');
  assert.equal(unirUnidades('3 · 2 más que tu media'), '3 · 2 más que tu media');
  assert.equal(unirUnidades('sin cifras'), 'sin cifras');
  // con las duraciones de la app, quitando los espacios duros queda el mismo texto
  for (const m of [0, 1, 9, 59, 60, 65, 125, 1439, 2880, 5000]) {
    assert.equal(unirUnidades(duracion(m)).replace(/\u00A0/g, ' '), duracion(m), `duración de ${m} min`);
  }
  // y un tiempo con horas y minutos sí tiene un sitio donde partirse
  assert.ok(unirUnidades(duracion(70)).includes(' '));
});

test('fechaLarga y diaEnPlural: los siete días y los doce meses', () => {
  assert.equal(fechaLarga(local(2026, 11, 24, 9)), 'martes 24 de noviembre');
  assert.equal(fechaLarga(local(2026, 1, 1, 0, 0)), 'jueves 1 de enero');
  assert.equal(fechaLarga(local(2026, 12, 31, 23, 59)), 'jueves 31 de diciembre');
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  meses.forEach((m, i) => assert.ok(fechaLarga(local(2026, i + 1, 15)).endsWith(' de ' + m), m));
  // Del domingo 22 al sábado 28 de noviembre de 2026.
  const plurales = [22, 23, 24, 25, 26, 27, 28].map((d) => diaEnPlural(local(2026, 11, d, 12)));
  assert.deepEqual(plurales, ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados']);
});

test('fechaIso: el formato de un campo de fecha, con ceros y en hora local', () => {
  assert.equal(fechaIso(local(2026, 11, 24, 9)), '2026-11-24');
  assert.equal(fechaIso(local(2026, 1, 5, 0, 0)), '2026-01-05');
  assert.equal(fechaIso(local(2026, 12, 31, 23, 59)), '2026-12-31');
  assert.equal(fechaIso(local(2026, 3, 29, 3, 30)), '2026-03-29'); // el día que cambia la hora
});

test('fechaMedia: día completo y mes abreviado', () => {
  assert.equal(fechaMedia(local(2026, 11, 23, 9)), 'lunes 23 nov');
  assert.equal(fechaMedia(local(2026, 1, 1, 0, 0)), 'jueves 1 ene');
  assert.equal(fechaMedia(local(2026, 12, 31, 23, 59)), 'jueves 31 dic');
});

test('fechaConAnio: día, mes abreviado y año', () => {
  assert.equal(fechaConAnio(local(2026, 11, 29, 20, 50)), '29 nov 2026');
  assert.equal(fechaConAnio(local(2027, 1, 1, 0, 0)), '1 ene 2027');
  assert.equal(fechaConAnio(local(2026, 12, 31, 23, 59)), '31 dic 2026');
});

test('diaRelativo: Hoy, Ayer o día y fecha, por días del calendario', () => {
  const ahora = local(2026, 11, 29, 0, 20); // pasada la medianoche: «ayer» sigue siendo el día anterior del calendario
  assert.equal(diaRelativo(local(2026, 11, 29, 0, 5), ahora), 'Hoy');
  assert.equal(diaRelativo(local(2026, 11, 28, 23, 59), ahora), 'Ayer');
  assert.equal(diaRelativo(local(2026, 11, 28, 0, 0), ahora), 'Ayer');
  assert.equal(diaRelativo(local(2026, 11, 27, 23, 59), ahora), 'vie 27 nov');
  assert.equal(diaRelativo(local(2026, 10, 25, 12), local(2026, 10, 26, 8)), 'Ayer'); // el día que cambia la hora (25 de octubre de 2026)
});
