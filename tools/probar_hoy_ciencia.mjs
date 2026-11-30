// Pruebas de lo que no necesita pantalla del cuadro «Ciencia en pequeño» de Hoy: qué frase toca (según las flechas de las tres tarjetas, la intención
// y el hábito), cuándo no se enseña, y que cada frase abre una ficha que existe. El cuadro, el enlace y el Guiño se prueban en un Chrome real en
// tools/probar_hoy_ciencia.py. Solo desarrollo; el service worker no guarda tools/ en caché.
// Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_hoy_ciencia.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hayConQueComparar, tarjetasDeTendencia } from '../js/tendencias.js';
import { MENSAJES, MENSAJE_SIN_DATOS, FICHAS, fichasDe } from '../js/ciencia-datos.js';
import { INTENCIONES } from '../js/catalogo.js';
import { cienciaDeHoy, escenarioDeHoy, textoDeCiencia, ETIQUETA_CIENCIA, GUINO_SIN_DATOS } from '../js/hoy-ciencia.js';

const INTENCIONES_CON_METAS = ['moderar', 'dejarlo', 'mantenerme'];
const A = 'abajo';
const B = 'arriba';
const P = 'plana';

test('el escenario sale de las flechas: más hacia abajo que hacia arriba es «peor», al revés «mejor», y si no «estable»', () => {
  const casos = [
    [[A, A, A], 'peor'],
    [[A, A, B], 'peor'],
    [[A, A, P], 'peor'],
    [[A, P, P], 'peor'],
    [[A, B, P], 'estable'],
    [[P, P, P], 'estable'],
    [[B, A, A], 'peor'],
    [[B, A, P], 'estable'],
    [[B, P, P], 'mejor'],
    [[B, B, A], 'mejor'],
    [[B, B, P], 'mejor'],
    [[B, B, B], 'mejor'],
    [[P, B, P], 'mejor'],
    [[P, P, A], 'peor'],
  ];
  for (const [flechas, esperado] of casos) assert.equal(escenarioDeHoy(flechas), esperado, flechas.join(', '));
  // No importa en qué tarjeta esté cada flecha.
  assert.equal(escenarioDeHoy([A, P, B]), escenarioDeHoy([B, A, P]));
});

test('«Observar» no enseña el cuadro, haya datos o no; una intención desconocida tampoco', () => {
  for (const hayDatos of [true, false]) {
    for (const flechas of [[A, A, A], [P, P, P], [B, B, B]]) {
      assert.equal(cienciaDeHoy({ intencion: 'observar', habito: 'alcohol', flechas, hayDatos }), null);
    }
  }
  for (const intencion of ['xx', '', null, undefined, 'toString', 'constructor', 'OBSERVAR', 'Moderar']) {
    assert.equal(cienciaDeHoy({ intencion, habito: 'alcohol', flechas: [A, A, A], hayDatos: true }), null, `intención ${String(intencion)}`);
    assert.equal(cienciaDeHoy({ intencion, habito: 'alcohol', flechas: [P, P, P], hayDatos: false }), null, `sin datos, intención ${String(intencion)}`);
  }
});

test('sin datos dice que los primeros días sirven para reunir datos, sin ficha, con cualquier intención menos «Observar»', () => {
  for (const intencion of [...INTENCIONES_CON_METAS, 'entender']) {
    for (const flechas of [[A, A, A], [P, P, P], [B, B, B]]) {
      for (const habito of ['alcohol', 'tabaco', 'juego', 'otro']) {
        assert.deepEqual(cienciaDeHoy({ intencion, habito, flechas, hayDatos: false }), { clave: null, texto: MENSAJE_SIN_DATOS }, `${intencion} ${habito}`);
      }
    }
  }
  assert.equal(MENSAJE_SIN_DATOS, 'Los primeros días sirven para reunir datos: tu ritmo se calcula con tus propios registros.');
});

test('con datos: «peor» lleva el tropiezo, «estable» el plan y «mejor» la motivación propia, con Moderar, Dejarlo y Mantenerme', () => {
  const esperado = { peor: 'tropiezo', estable: 'plan', mejor: 'auto' };
  const flechas = { peor: [A, A, P], estable: [P, P, P], mejor: [B, B, P] };
  for (const intencion of INTENCIONES_CON_METAS) {
    for (const escenario of ['peor', 'estable', 'mejor']) {
      const r = cienciaDeHoy({ intencion, habito: 'alcohol', flechas: flechas[escenario], hayDatos: true });
      assert.equal(r.clave, esperado[escenario], `${intencion} ${escenario}`);
      assert.equal(r.texto, textoDeCiencia(esperado[escenario], 'alcohol'));
    }
  }
});

test('con «Entender», con datos, siempre es la de las señales, sea cual sea el escenario', () => {
  for (const flechas of [[A, A, A], [P, P, P], [B, B, B], [A, B, P]]) {
    for (const habito of ['alcohol', 'tabaco']) {
      const r = cienciaDeHoy({ intencion: 'entender', habito, flechas, hayDatos: true });
      assert.deepEqual(r, { clave: 'senales', texto: MENSAJES.senales });
    }
  }
});

test('la frase del tropiezo dice «una copa de más» solo con el alcohol; con el resto de hábitos, «un desliz»', () => {
  assert.equal(textoDeCiencia('tropiezo', 'alcohol'), 'Una copa de más no borra lo que has hecho. Es un dato, no una sentencia.');
  for (const habito of ['tabaco', 'juego', 'otro', 'xx', undefined, null]) {
    assert.equal(textoDeCiencia('tropiezo', habito), 'Un desliz no borra lo que has hecho. Es un dato, no una sentencia.', String(habito));
  }
  // Las demás frases no dependen del hábito.
  for (const clave of ['plan', 'auto', 'senales']) {
    assert.equal(textoDeCiencia(clave, 'alcohol'), textoDeCiencia(clave, 'tabaco'));
    assert.equal(typeof textoDeCiencia(clave, 'alcohol'), 'string');
  }
  assert.equal(textoDeCiencia('no-existe', 'alcohol'), null);
});

test('cada frase abre una ficha que existe y que el hábito puede ver', () => {
  for (const habito of ['alcohol', 'tabaco', 'juego', 'otro']) {
    for (const clave of ['tropiezo', 'plan', 'auto', 'senales']) {
      assert.ok(FICHAS[clave], `ficha ${clave}`);
      assert.ok(fichasDe(habito).includes(clave), `${clave} está en las fichas de ${habito}`);
      assert.ok(FICHAS[clave].limit.length > 20, `${clave} dice lo que no dice`);
    }
  }
  for (const intencion of Object.keys(INTENCIONES)) {
    for (const flechas of [[A, A, A], [P, P, P], [B, B, B]]) {
      const r = cienciaDeHoy({ intencion, habito: 'alcohol', flechas, hayDatos: true });
      if (intencion === 'observar') assert.equal(r, null);
      else assert.ok(FICHAS[r.clave], `${intencion}: ficha ${r.clave}`);
    }
  }
});

test('los textos fijos son los de la maqueta', () => {
  assert.equal(ETIQUETA_CIENCIA, 'Ciencia en pequeño');
  assert.equal(GUINO_SIN_DATOS, '(De momento el espejo solo te devuelve la mirada.)');
  assert.equal(MENSAJES.plan, 'Decide ahora, con la cabeza fría, qué harás cuando llegue el momento difícil.');
  assert.equal(MENSAJES.auto, 'El cambio que dura suele nacer de tus razones, no de las de otros.');
  assert.equal(
    MENSAJES.senales,
    'Lo que rodea al consumo (lugares, horas, emociones) puede acabar disparando las ganas. Detectar la señal es el primer paso para elegir otra respuesta.'
  );
});

// ---------- Con las tarjetas de verdad: siete tardes iguales (del 9 al 15) y lo que pasa hoy (el 16)
const local = (dia, h = 0, min = 0) => new Date(2026, 10, dia, h, min).getTime();
let n = 0;
const reg = (ts) => ({ id: 'r' + ++n, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null });
const sesion = (dia, ...horas) => horas.map(([h, m = 0]) => reg(local(dia, h, m)));
const habituales = () => [9, 10, 11, 12, 13, 14, 15].flatMap((d) => sesion(d, [21], [22], [23]));
const conHoy = (...horas) => [...habituales(), ...sesion(16, ...horas)];
const NOCHE_16 = local(16, 23, 59);
const flechasDe = (registros, ahora) => tarjetasDeTendencia(registros, ahora).map((t) => t.flecha);
const escenario = (registros, ahora) => escenarioDeHoy(flechasDe(registros, ahora));

test('con las tarjetas de verdad: empezar antes, ir más rápido y beber más que tu media es «peor»', () => {
  const registros = conHoy([20], [20, 10], [20, 20], [20, 30]);
  assert.deepEqual(flechasDe(registros, NOCHE_16), [A, A, A]);
  assert.equal(escenario(registros, NOCHE_16), 'peor');
});

test('con las tarjetas de verdad: empezar más tarde, ir más pausado y beber menos que tu media es «mejor»', () => {
  const registros = conHoy([22, 30], [24, 30]);
  const ahora = local(17, 0, 45);
  assert.deepEqual(flechasDe(registros, ahora), [B, B, B]);
  assert.equal(escenario(registros, ahora), 'mejor');
});

test('con las tarjetas de verdad: igual que de costumbre es «estable»', () => {
  const registros = conHoy([21], [22], [23]);
  assert.deepEqual(flechasDe(registros, NOCHE_16), [P, P, P]);
  assert.equal(escenario(registros, NOCHE_16), 'estable');
});

test('con las tarjetas de verdad: una flecha de cada lado se compensa, y dos contra una decide', () => {
  // Empieza antes (abajo), pero más pausado (arriba) y con los mismos registros que siempre (plana): estable.
  const mixto = conHoy([20], [22, 30], [1 + 23, 0]);
  assert.deepEqual(flechasDe(mixto, local(17, 1, 30)), [A, B, P]);
  assert.equal(escenario(mixto, local(17, 1, 30)), 'estable');
  // Empieza antes y bebe más, a un ritmo parecido: dos abajo y una plana, o dos contra uno, es «peor».
  const dos = conHoy([20], [20, 40], [21, 20], [22]);
  assert.equal(flechasDe(dos, NOCHE_16)[0], A);
  assert.equal(flechasDe(dos, NOCHE_16)[2], A);
  assert.equal(escenario(dos, NOCHE_16), 'peor');
});

test('«hayConQueComparar» dice lo mismo que las tarjetas: con una sesión anterior ya hay con qué comparar', () => {
  assert.equal(hayConQueComparar([], NOCHE_16), false, 'sin registros');
  assert.equal(hayConQueComparar(sesion(16, [21], [22]), local(16, 22, 30)), false, 'solo la sesión de hoy');
  assert.equal(hayConQueComparar([...sesion(15, [21], [22], [23]), ...sesion(16, [21])], NOCHE_16), true, 'ayer y hoy');
  assert.equal(hayConQueComparar(habituales(), local(16, 12)), true, 'solo sesiones anteriores, hoy aún sin registros');
  // Y las tarjetas lo confirman: con datos no dicen «Reuniendo datos»; sin ellos, sí.
  assert.ok(tarjetasDeTendencia(habituales(), local(16, 12)).every((t) => t.texto !== 'Reuniendo datos'));
  assert.ok(tarjetasDeTendencia(sesion(16, [21], [22]), local(16, 22, 30)).every((t) => t.texto === 'Reuniendo datos'));
});

test('sin registros hoy, con datos anteriores: «Cantidad hoy» cuenta 0 frente a tu media (flecha arriba) y sale «mejor»', () => {
  // Lo que ve quien abre la app por la mañana antes de registrar nada. Dato para la lista de dudas: la frase que sale es la de la motivación propia.
  assert.deepEqual(flechasDe(habituales(), local(16, 12)), [P, P, B]);
  assert.equal(escenario(habituales(), local(16, 12)), 'mejor');
});
