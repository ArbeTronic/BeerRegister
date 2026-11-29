// Pruebas de js/grafica.js (capasDe): dónde cae cada capa de la gráfica en el lienzo de 314×164 (zona de dibujo: x 30–304, y 8–148).
// Los números de cada caso están calculados a mano. Uso: node --test tools/probar_grafica.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { capasDe } from '../js/grafica.js';

// Escala 0–5 de uno en uno: y = 148 − 28·v. Siete puntos: x = 30 + i·45,667 (30, 75,7, 121,3, 167, 212,7, 258,3, 304).
const diaria = (puntos, extra = {}) => ({ tipo: 'diaria', n: 7, ymax: 5, paso: 1, puntos, media: null, rango: null, bandas: [], etiquetasX: [], ...extra });
const sin = (i) => ({ i, v: null, e: null });
const con = (i, v, e = null) => ({ i, v, e });

test('los números del eje vertical van de 0 al máximo, de paso en paso, y la rejilla tiene una línea por número', () => {
  const c = capasDe(diaria([con(0, 1)], { ymax: 10, paso: 2 }));
  assert.deepEqual(c.ejeY.map((f) => f.texto), ['0', '2', '4', '6', '8', '10']);
  assert.equal(c.ejeY[0].y, 148);
  assert.equal(c.ejeY[5].y, 8);
  assert.equal(c.rejilla.split('M').length - 1, 6);
});

test('la línea empieza en el primer punto con dato; los ceros no llevan punto; el último punto es el de hoy', () => {
  const c = capasDe(diaria([sin(0), sin(1), con(2, 1), con(3, 0), con(4, 2), con(5, 3), con(6, 2)]));
  assert.equal(c.linea, 'M 121.3 120.0 L 167.0 148.0 L 212.7 92.0 L 258.3 64.0 L 304.0 92.0');
  assert.equal(c.puntos.split('M').length - 1, 4); // los de 1, 2, 3 y 2; el 0 no lleva punto
  assert.deepEqual(c.ultimo, { x: 304, y: 92 });
});

test('sin ningún dato no hay línea ni último punto', () => {
  const c = capasDe(diaria([sin(0), sin(1), sin(2), sin(3), sin(4), sin(5), sin(6)]));
  assert.equal(c.linea, '');
  assert.equal(c.ultimo, null);
});

test('lo estimado por la app: barra de rango, tallo desde lo registrado y círculo hueco en el valor central', () => {
  const c = capasDe(diaria([con(4, 2), con(5, 3, { central: 1, min: 0.5, max: 2 }), con(6, 2)]));
  assert.equal(c.appTallo, 'M 258.3 64.0 L 258.3 36.0');
  assert.equal(c.appRango, 'M 258.3 50.0 L 258.3 8.0');
  assert.equal(c.appCirculo, 'M 253.3 36.0 a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0');
});

test('lo estimado por ti: una banda que ocupa la mitad del hueco entre puntos a cada lado, con una línea a tu nivel', () => {
  const c = capasDe(diaria([con(0, 1)], { bandas: [{ i0: 1, i1: 2, nivel: 3 }] }));
  assert.equal(c.banda, 'M 52.8 8.0 L 144.2 8.0 L 144.2 148.0 L 52.8 148.0 Z');
  assert.equal(c.bandaLinea, 'M 52.8 64.0 L 144.2 64.0');
  // Sin salirse de la zona de dibujo.
  const borde = capasDe(diaria([con(0, 1)], { bandas: [{ i0: 0, i1: 6, nivel: 3 }] }));
  assert.equal(borde.banda, 'M 30.0 8.0 L 304.0 8.0 L 304.0 148.0 L 30.0 148.0 Z');
});

test('tu media es una línea horizontal y tu rango habitual, una franja', () => {
  const c = capasDe(diaria([con(0, 1)], { media: 2, rango: [1, 3] }));
  assert.equal(c.media, 'M 30.0 92.0 L 304.0 92.0');
  assert.equal(c.zona, 'M 30.0 64.0 L 304.0 64.0 L 304.0 120.0 L 30.0 120.0 Z');
  const sinMedia = capasDe(diaria([con(0, 1)]));
  assert.equal(sinMedia.media, '');
  assert.equal(sinMedia.zona, '');
});

test('las etiquetas del eje horizontal se reparten a lo largo de los puntos', () => {
  const c = capasDe(diaria([con(0, 1)], { etiquetasX: [{ i: 0, texto: 'J' }, { i: 3, texto: 'D' }, { i: 6, texto: 'hoy' }] }));
  assert.deepEqual(c.ejeX, [{ texto: 'J', pct: 0 }, { texto: 'D', pct: 50 }, { texto: 'hoy', pct: 100 }]);
});

test('Hoy: escalones en la hora de cada registro, línea de «ahora» y una rampa por hueco', () => {
  // Horas: x = 30 + h·11,4167. Registros a las 12:30 y a las 20:00; ahora, las 23:00; hueco de 21:30 a 23:00 con ≈2 (1–3).
  const g = {
    tipo: 'hoy', ymax: 5, paso: 1, ahora: 23, media: null,
    escalones: [{ h: 12.5, n: 1 }, { h: 20, n: 2 }],
    rampas: [{ h0: 21.5, h1: 23, n0: 2, n1: 2, central: 2, min: 1, max: 3 }],
  };
  const c = capasDe(g);
  assert.equal(c.linea, 'M 30.0 148.0 L 172.7 148.0 L 172.7 120.0 L 258.3 120.0 L 258.3 92.0 L 292.6 92.0');
  assert.equal(c.puntos.split('M').length - 1, 2);
  assert.equal(c.ahora, 'M 292.6 8.0 L 292.6 148.0');
  assert.equal(c.appTallo, 'M 275.5 92.0 L 292.6 36.0');
  assert.equal(c.appRango, 'M 292.6 64.0 L 292.6 8.0');
  assert.ok(Math.abs(c.ultimo.x - 292.5833) < 0.001 && c.ultimo.y === 92);
  assert.deepEqual(c.ejeX.map((e) => e.texto), ['0', '4', '8', '12', '16', '20', '24']);
});

test('Hoy: tu media a cada hora es una línea de 25 puntos (de las 0 a las 24)', () => {
  const media = Array.from({ length: 25 }, (_, h) => h / 12);
  const c = capasDe({ tipo: 'hoy', ymax: 5, paso: 1, ahora: 10, media, escalones: [], rampas: [] });
  assert.equal(c.media.split(/[ML]/).filter(Boolean).length, 25);
  assert.ok(c.media.startsWith('M 30.0 148.0 L 41.4 '));
  assert.equal(c.appCirculo, '');
});
