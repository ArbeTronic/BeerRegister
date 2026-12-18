// Pruebas de js/resumen.js (el texto del «Resumen para compartir») con hora de Madrid fijada y cifras calculadas a mano.
// Solo desarrollo. Uso: TZ=Europe/Madrid node --test tools/probar_resumen.mjs
process.env.TZ = 'Europe/Madrid';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIAS_RESUMEN, NADA_ELEGIDO, PARTES, SIN_REGISTROS, construirResumen, fraseDeRumbo, fraseDeSenales } from '../js/resumen.js';

// Hora local de Madrid (mes 1-12).
const local = (a, m, d, h = 0, min = 0) => new Date(a, m - 1, d, h, min, 0, 0).getTime();
const AHORA = local(2026, 11, 29, 20, 0); // domingo 29 de noviembre de 2026, 20:00
const reg = (ts, habito = 'alcohol') => ({ id: 'r' + ts, ts, habito, origen: 'exacta', animo: null });
const hueco = (desde, hasta, habito = 'alcohol') => ({ id: 'h' + desde, tipo: 'hueco', habito, ts: hasta, desde, hasta, cantidad: null });
const periodo = (desde, hasta, cantidad, habito = 'alcohol') => ({ id: 'p' + desde, tipo: 'periodo', habito, ts: hasta, desde, hasta, cantidad });
const RUMBO0 = { porque: '', recordar: true, limite: null, limiteActivo: false, objetivo: null };
const TODO = { reg: true, sen: true, rum: true, por: true };
const NADA = { reg: false, sen: false, rum: false, por: false };
const textos = (r) => r.lineas.map((l) => l.texto);

// Escenario A: 12 registros en las 4 últimas semanas (viernes 20:30, sábado 22:00 y cuatro a las 21 h) y uno antiguo (lunes 12 de octubre).
//   horas: 20 h → 4, 21 h → 4, 22 h → 4 (las tres a la vez: «de 20 a 22 h»); días: viernes 6 y sábado 6 (los dos a la vez).
const A = [
  ...[6, 13, 20, 27].map((d) => reg(local(2026, 11, d, 20, 30))),
  ...[7, 14, 21, 28].map((d) => reg(local(2026, 11, d, 22, 0))),
  reg(local(2026, 11, 6, 21, 30)),
  reg(local(2026, 11, 13, 21, 30)),
  reg(local(2026, 11, 7, 21, 15)),
  reg(local(2026, 11, 14, 21, 15)),
  reg(local(2026, 10, 12, 12, 0)),
];

test('las cuatro partes son las de la maqueta, con sus textos', () => {
  assert.deepEqual(
    PARTES.map((p) => [p.clave, p.titulo, p.pista]),
    [
      ['reg', 'Cuánto he registrado', 'Totales de las últimas 4 semanas.'],
      ['sen', 'Mis horas y días habituales', 'Cuándo suelo registrar.'],
      ['rum', 'Mi límite y mi rumbo', 'Mi intención y mi número, si lo tengo.'],
      ['por', 'Mi porqué', 'Mis palabras, tal cual.'],
    ]
  );
  assert.equal(DIAS_RESUMEN, 28);
});

test('escenario A, con las cuatro partes: el texto completo, línea a línea', () => {
  const r = construirResumen({ habito: 'alcohol', intencion: 'moderar', registros: A, periodos: [], rumbo: { ...RUMBO0, limite: 7, porque: ' Quiero dormir mejor. ' }, incluir: TODO, ahora: AHORA });
  assert.deepEqual(textos(r), [
    'Resumen de Registro · 29 nov 2026',
    'Hábito: Alcohol.',
    'Últimas 4 semanas: 12 bebidas.', // el registro del 12 de octubre queda fuera de las 4 semanas (desde el 2 de noviembre)
    'Suelo registrar sobre todo de 20 a 22 h y en viernes y sábado.', // las señales usan todo el historial; el del 12 de octubre no destaca
    'Mi intención: Moderar. Mi límite semanal: 7 bebidas.',
    'Mi porqué: Quiero dormir mejor.',
    'Anotado por mí en la app. No es un diagnóstico.',
  ]);
  assert.equal(r.texto, textos(r).join('\n'));
  assert.equal(r.enviable, true);
  assert.equal(r.vacio, false);
  assert.deepEqual(
    r.lineas.map((l) => l.clave),
    ['cabecera', 'habito', 'totales', 'senales', 'rumbo', 'porque', 'pie']
  );
});

test('solo entra lo que se marca: la cabecera, el hábito y el pie van siempre', () => {
  const base = { habito: 'alcohol', intencion: 'moderar', registros: A, periodos: [], rumbo: { ...RUMBO0, limite: 7, porque: 'Quiero dormir mejor.' }, ahora: AHORA };
  const claves = (incluir) => construirResumen({ ...base, incluir }).lineas.map((l) => l.clave);
  assert.deepEqual(claves(NADA), ['cabecera', 'habito', 'pie']);
  assert.deepEqual(claves({ ...NADA, reg: true }), ['cabecera', 'habito', 'totales', 'pie']);
  assert.deepEqual(claves({ ...NADA, sen: true }), ['cabecera', 'habito', 'senales', 'pie']);
  assert.deepEqual(claves({ ...NADA, rum: true }), ['cabecera', 'habito', 'rumbo', 'pie']);
  assert.deepEqual(claves({ ...NADA, por: true }), ['cabecera', 'habito', 'porque', 'pie']);
  assert.equal(construirResumen({ ...base, incluir: NADA }).algo, false);
  assert.equal(construirResumen({ ...base, incluir: NADA }).enviable, false, 'sin nada elegido no se puede enviar');
  assert.equal(construirResumen({ ...base, incluir: { ...NADA, por: true } }).enviable, true);
  assert.equal(NADA_ELEGIDO, 'Elige al menos una cosa para incluir.');
});

test('sin registros: «Todavía no hay registros que resumir.» y no se puede enviar', () => {
  const r = construirResumen({ habito: 'alcohol', intencion: 'observar', registros: [], periodos: [], rumbo: RUMBO0, incluir: TODO, ahora: AHORA });
  assert.deepEqual(textos(r), ['Resumen de Registro · 29 nov 2026', 'Hábito: Alcohol.', SIN_REGISTROS, 'Mi intención: Observar.', 'Anotado por mí en la app. No es un diagnóstico.']);
  assert.equal(r.vacio, true);
  assert.equal(r.enviable, false);
  assert.equal(SIN_REGISTROS, 'Todavía no hay registros que resumir.');
});

test('lo estimado por la app se dice aparte, y lo que estimas tú, también, sin sumarlo', () => {
  // Cuatro domingos a las 23 h (4, 11, 18 y 25 de octubre) y cuatro miércoles a las 21 h dentro de las 4 semanas (4, 11, 18 y 25 de noviembre).
  const registros = [4, 11, 18, 25].map((d) => reg(local(2026, 10, d, 23, 0))).concat([4, 11, 18, 25].map((d) => reg(local(2026, 11, d, 21, 0))));
  // Hueco «No recuerdo cuánto»: del domingo 1 a las 22:00 al lunes 2 a las 02:00. Los 4 domingos anteriores a esa hora tienen 1 registro cada uno:
  // mediana 1. Solo la mitad del hueco (de las 00:00 a las 02:00 del lunes 2) cae en las 4 semanas: ≈0,5.
  const h = hueco(local(2026, 11, 1, 22, 0), local(2026, 11, 2, 2, 0));
  // Un periodo con tu propia cifra (3), jueves 12 de 18:00 a 23:00.
  const p = periodo(local(2026, 11, 12, 18, 0), local(2026, 11, 12, 23, 0), 3);
  const r = construirResumen({ habito: 'alcohol', intencion: 'observar', registros, periodos: [h, p], rumbo: RUMBO0, incluir: { ...NADA, reg: true }, ahora: AHORA });
  assert.deepEqual(textos(r), [
    'Resumen de Registro · 29 nov 2026',
    'Hábito: Alcohol.',
    'Últimas 4 semanas: 4,5 bebidas.', // 4 registradas + ≈0,5 estimadas por la app; lo tuyo (3) no suma
    'De ellas, ≈0,5 bebidas estimadas por la app. Las cifras estimadas se marcan siempre.',
    'Además, marqué 1 periodo con mi propia cifra (3). No suma a estas cuentas.',
    'Anotado por mí en la app. No es un diagnóstico.',
  ]);
  assert.deepEqual(
    r.lineas.map((l) => l.clave),
    ['cabecera', 'habito', 'totales', 'estimado', 'tuyas', 'pie']
  );
  // El mismo caso con tabaco (masculino): «De ellos» y «estimados».
  const t = construirResumen({ habito: 'tabaco', intencion: 'observar', registros: registros.map((x) => ({ ...x, habito: 'tabaco' })), periodos: [{ ...h, habito: 'tabaco' }], rumbo: RUMBO0, incluir: { ...NADA, reg: true }, ahora: AHORA });
  assert.deepEqual(textos(t).slice(1, 4), ['Hábito: Tabaco o vapeo.', 'Últimas 4 semanas: 4,5 cigarrillos.', 'De ellos, ≈0,5 cigarrillos estimados por la app. Las cifras estimadas se marcan siempre.']);
  // Dos periodos con tu cifra: «2 periodos».
  const dos = construirResumen({ habito: 'alcohol', intencion: 'observar', registros, periodos: [p, periodo(local(2026, 11, 14, 18, 0), local(2026, 11, 14, 23, 0), 2)], rumbo: RUMBO0, incluir: { ...NADA, reg: true }, ahora: AHORA });
  assert.ok(textos(dos).includes('Además, marqué 2 periodos con mi propia cifra (5). No suma a estas cuentas.'));
});

test('con el primer dato más reciente que las 4 semanas, la frase lo dice', () => {
  const registros = [19, 20, 21].map((d) => reg(local(2026, 11, d, 21, 0)));
  const r = construirResumen({ habito: 'alcohol', intencion: 'observar', registros, periodos: [], rumbo: RUMBO0, incluir: { ...NADA, reg: true, sen: true }, ahora: AHORA });
  assert.equal(textos(r)[2], 'Desde mi primer dato (jue 19 nov): 3 bebidas.');
  // Con un solo registro, en singular.
  const uno = construirResumen({ habito: 'alcohol', intencion: 'observar', registros: [reg(local(2026, 11, 28, 21, 0))], periodos: [], rumbo: RUMBO0, incluir: { ...NADA, reg: true }, ahora: AHORA });
  assert.equal(textos(uno)[2], 'Desde mi primer dato (sáb 28 nov): 1 bebida.');
});

test('sin nada en las 4 semanas no se escribe «0 bebidas»: solo se sabe que no hay registros en la app', () => {
  const antiguos = [5, 12, 19].map((d) => reg(local(2026, 10, d, 21, 0)));
  const r = construirResumen({ habito: 'alcohol', intencion: 'observar', registros: antiguos, periodos: [], rumbo: RUMBO0, incluir: { ...NADA, reg: true }, ahora: AHORA });
  assert.equal(textos(r)[2], 'Últimas 4 semanas: sin registros en la app.');
  assert.equal(r.vacio, false, 'hay registros, aunque no en las 4 semanas');
  assert.equal(r.enviable, true);
});

test('horas y días: sin 7 días de datos no se afirma nada; con ellos, se usa lo mismo que Espejo', () => {
  // Tres días de datos (26, 27 y 28 de nov): hacen falta 7.
  const pocos = [26, 27, 28].map((d) => reg(local(2026, 11, d, 21, 0)));
  assert.equal(fraseDeSenales(pocos, AHORA), 'Todavía hay pocos datos para hablar de mis horas y días habituales: hacen falta 7 días (llevo 3).');
  assert.equal(fraseDeSenales(A, AHORA), 'Suelo registrar sobre todo de 20 a 22 h y en viernes y sábado.');
  // Solo las horas destacan: registros todos los días de la semana a la misma hora → los días se reparten.
  const diarios = Array.from({ length: 21 }, (_, i) => reg(local(2026, 11, 8 + i, 21, 0)).ts).map((ts) => reg(ts));
  assert.equal(fraseDeSenales(diarios, AHORA), 'Suelo registrar sobre todo a las 21 h.');
  // Nada destaca: una hora distinta cada día y un día distinto de la semana cada vez.
  const repartidos = Array.from({ length: 24 }, (_, i) => reg(local(2026, 11, 1 + (i % 14), i, 5)));
  assert.equal(fraseDeSenales(repartidos, AHORA), 'Mis registros se reparten a lo largo del día y de la semana, sin horas ni días que destaquen.');
});

test('intención, límite y objetivo: cada intención dice lo suyo y solo lo que tiene', () => {
  const f = (intencion, rumbo, habito = 'alcohol') => fraseDeRumbo({ habito, intencion, rumbo: { ...RUMBO0, ...rumbo } });
  assert.equal(f('observar', {}), 'Mi intención: Observar.');
  assert.equal(f('observar', { limite: 3 }), 'Mi intención: Observar.', 'en Observar el límite solo cuenta si se activa');
  assert.equal(f('observar', { limite: 3, limiteActivo: true }), 'Mi intención: Observar. Mi límite semanal: 3 bebidas.');
  assert.equal(f('entender', { limite: 4, limiteActivo: true }), 'Mi intención: Entender mis porqués. Mi límite semanal: 4 bebidas.');
  assert.equal(f('moderar', { limite: 7 }), 'Mi intención: Moderar. Mi límite semanal: 7 bebidas.');
  assert.equal(f('moderar', { limite: 1 }), 'Mi intención: Moderar. Mi límite semanal: 1 bebida.');
  assert.equal(f('moderar', {}), 'Mi intención: Moderar.', 'sin número fijado no se inventa uno');
  assert.equal(f('mantenerme', { limite: 5 }), 'Mi intención: Mantenerme. Mi tope semanal: 5 bebidas.');
  assert.equal(f('dejarlo', { objetivo: 30 }), 'Mi intención: Dejarlo. Mi objetivo: 30 días confirmados.');
  assert.equal(f('dejarlo', {}), 'Mi intención: Dejarlo.');
  assert.equal(f('dejarlo', { limite: 5 }), 'Mi intención: Dejarlo.', 'en Dejarlo no hay límite semanal');
  assert.equal(f('moderar', { limite: 10 }, 'tabaco'), 'Mi intención: Moderar. Mi límite semanal: 10 cigarrillos.');
  assert.equal(f('moderar', { limite: 2 }, 'juego'), 'Mi intención: Moderar. Mi límite semanal: 2 sesiones.');
});

test('el porqué va tal cual (sin los espacios de los extremos) y solo si lo hay', () => {
  const base = { habito: 'alcohol', intencion: 'observar', registros: A, periodos: [], incluir: { ...NADA, por: true }, ahora: AHORA };
  assert.equal(textos(construirResumen({ ...base, rumbo: { ...RUMBO0, porque: '  Quiero estar presente.\nCon calma.  ' } }))[2], 'Mi porqué: Quiero estar presente.\nCon calma.');
  assert.deepEqual(construirResumen({ ...base, rumbo: { ...RUMBO0, porque: '   ' } }).lineas.map((l) => l.clave), ['cabecera', 'habito', 'pie']);
});

test('no se lee nada de otros hábitos: el resumen usa solo lo que se le pasa', () => {
  const mezcla = [...A, ...A.map((x) => ({ ...x, id: 'otro' + x.id, habito: 'tabaco' }))];
  // construirResumen recibe ya los registros del hábito activo (leerRegistros(habito)): aquí se comprueba que no filtra por su cuenta ni inventa.
  const r = construirResumen({ habito: 'alcohol', intencion: 'observar', registros: mezcla.filter((x) => x.habito === 'alcohol'), periodos: [], rumbo: RUMBO0, incluir: { ...NADA, reg: true }, ahora: AHORA });
  assert.equal(textos(r)[2], 'Últimas 4 semanas: 12 bebidas.');
});
