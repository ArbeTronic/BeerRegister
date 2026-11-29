// Pruebas de Rumbo: días confirmados, semanas, compromisos (js/dias.js), cuentas y textos (js/rumbo.js) y su almacenamiento (js/rumbo-datos.js).
// Solo desarrollo; el service worker no guarda tools/ en caché. Se ejecutan con: TZ=Europe/Madrid node --test tools/probar_rumbo.mjs
// Usan un localStorage de mentira y datos inventados. Las cifras esperadas están hechas a mano.
import test from 'node:test';
import assert from 'node:assert/strict';

class AlmacenFalso {
  constructor() {
    this.m = new Map();
  }
  get length() {
    return this.m.size;
  }
  key(i) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
}
const nuevoEntorno = () => (globalThis.localStorage = new AlmacenFalso());

// Hora local de noviembre de 2026 (el 23 es lunes; el 25, miércoles; el 30, lunes).
const t = (d, h = 0, m = 0) => new Date(2026, 10, d, h, m).getTime();
const reg = (ts) => ({ id: 'r' + ts, tipo: 'registro', habito: 'alcohol', ts, origen: 'exacta', animo: null });
const regs = (...horas) => horas.map(reg);

const dias = await import('../js/dias.js');
const rumbo = await import('../js/rumbo.js');
const rd = await import('../js/rumbo-datos.js');

// ---------- Días confirmados (principio 3)
test('un día se confirma 42 h después de que acabe', () => {
  assert.equal(dias.GRACE_HOURS, 42);
  assert.equal(dias.confirmaEn(t(20)), t(22, 18), 'el viernes 20 acaba el sábado a las 00:00; +42 h = domingo 22 a las 18:00');
  assert.equal(dias.estadoDeDia(t(21), [], t(23, 17, 59)), 'pendiente');
  assert.equal(dias.estadoDeDia(t(21), [], t(23, 18)), 'confirmado');
  assert.equal(dias.estadoDeDia(t(20), regs(t(20, 22)), t(30)), 'registros');
});

test('un periodo con tu cifra o un hueco impiden confirmar el día; un periodo de 0 no', () => {
  const p = (tipo, cantidad) => [{ tipo, cantidad, desde: t(20, 20), hasta: t(20, 23) }];
  assert.equal(dias.estadoDeDia(t(20), [], t(30), p('periodo', 3)), 'marcado');
  assert.equal(dias.estadoDeDia(t(20), [], t(30), p('hueco', null)), 'marcado');
  assert.equal(dias.estadoDeDia(t(20), [], t(30), p('periodo', 0)), 'confirmado');
  assert.equal(dias.estadoDeDia(t(21), [], t(30), p('periodo', 3)), 'confirmado', 'otro día no se toca');
});

test('días confirmados: acumulados no se pone a cero con un tropiezo, seguidos sí', () => {
  const r = regs(t(10, 21), t(14, 21));
  const c = dias.diasConfirmados(r, t(20, 12));
  assert.equal(c.hay, true);
  // 11, 12 y 13 (antes del 14) y 15, 16 y 17 (el 18 se confirma el 20 a las 18:00: aún no).
  assert.equal(c.acumulados, 6);
  assert.equal(c.seguidos, 3);
  assert.equal(c.ultimoDiaConConsumo, t(14));
});

test('días confirmados: sin ningún dato no hay nada que contar; con ancla, cuenta desde ahí', () => {
  assert.deepEqual(dias.diasConfirmados([], t(20)), { hay: false, seguidos: 0, acumulados: 0, ultimoDiaConConsumo: null });
  const r = regs(t(10, 21));
  const sin = dias.diasConfirmados(r, t(12, 12));
  assert.equal(sin.acumulados, 0, 'el 11 aún no se ha confirmado (lo hace el 13 a las 18:00)');
  const con = dias.diasConfirmados(r, t(12, 12), { desde: t(5, 9) });
  assert.equal(con.acumulados, 5, 'del 5 al 9, confirmados; el 10 tiene registro');
  assert.equal(con.seguidos, 0);
  // Solo desde esa fecha: lo anterior no se le abona (un compromiso).
  const exacto = dias.diasConfirmados(r, t(20, 12), { desde: t(11, 12), desdeExacto: true });
  assert.equal(exacto.seguidos, 7, 'del 11 al 17');
});

test('un periodo marcado empieza una cuenta nueva de seguidos', () => {
  const r = regs(t(10, 21), t(14, 21));
  const p = [{ tipo: 'periodo', cantidad: 2, desde: t(15, 20), hasta: t(16, 23) }];
  const c = dias.diasConfirmados(r, t(20, 12), { periodos: p });
  assert.equal(c.seguidos, 1, 'solo el 17');
  assert.equal(c.acumulados, 4);
  assert.equal(c.ultimoDiaConConsumo, t(16));
});

// ---------- Semanas
test('la semana va de lunes a domingo', () => {
  assert.equal(dias.inicioDeSemana(t(25, 12)), t(23));
  assert.equal(dias.inicioDeSemana(t(29, 23, 59)), t(23));
  assert.equal(dias.inicioDeSemana(t(23)), t(23));
  assert.equal(dias.inicioDeSemana(t(22, 23, 59)), t(16));
  assert.equal(dias.diasQueQuedan(t(25)), 4);
  assert.equal(dias.diasQueQuedan(t(23)), 6);
  assert.equal(dias.diasQueQuedan(t(29)), 0);
  assert.equal(dias.textoDiasQueQuedan(t(25)), 'Quedan 4 días.');
  assert.equal(dias.textoDiasQueQuedan(t(28)), 'Queda 1 día.');
  assert.equal(dias.textoDiasQueQuedan(t(29)), 'Hoy cierra la semana.');
});

test('lo que llevas esta semana: registrado, estimado por la app y tus periodos, cada cosa aparte', () => {
  const r = regs(t(22, 21), t(23, 21), t(23, 22), t(24, 21));
  const p = [{ tipo: 'periodo', cantidad: 5, desde: t(24, 12), hasta: t(24, 18) }];
  const s = dias.totalDeLaSemana(r, p, t(25, 12));
  assert.equal(s.registrado, 3, 'el domingo 22 es de la semana anterior');
  assert.equal(s.estimado, 0);
  assert.equal(s.total, 3, 'tu cifra de un periodo no suma (pregunta guardada 8)');
  assert.deepEqual(s.tuyas, { n: 1, cantidad: 5 });
  assert.equal(dias.textoDeTotal(s), '3');
});

test('un hueco sin historial no suma y se cuenta aparte; con historial suma lo habitual, marcado como estimado', () => {
  const huecoSin = [{ tipo: 'hueco', cantidad: null, desde: t(25, 19), hasta: t(26) }];
  const s0 = dias.totalEntre([], huecoSin, t(23), t(30));
  assert.equal(s0.sinEstimar, 1);
  assert.equal(s0.estimado, 0);
  assert.equal(s0.hay, false);
  // Ocho miércoles anteriores con tres registros cada uno (20, 21 y 22 h) en el mismo tramo.
  const historial = [];
  for (const [mes, dia] of [[10, 18], [10, 11], [10, 4], [9, 28], [9, 21], [9, 14], [9, 7], [8, 30]]) for (const h of [20, 21, 22]) historial.push(reg(new Date(2026, mes, dia, h).getTime()));
  const s1 = dias.totalEntre(historial, huecoSin, t(23), t(27));
  assert.equal(s1.registrado, 0);
  assert.equal(s1.estimado, 3);
  assert.equal(s1.total, 3);
  assert.equal(dias.textoDeTotal(s1), '0 + ≈3 est.');
});

// ---------- Compromisos
test('compromiso con límite: en curso, no cumplido y cumplido, siempre «según tus datos» y sin reproche', () => {
  const base = { compromiso: { desde: t(18, 10), semanas: 2, premio: 'sin' }, intencion: 'moderar', limite: 5, objetivo: null };
  const semana1 = [t(16, 21), t(17, 21), t(19, 21), t(20, 21)]; // 4 la semana del 16
  const enCurso = dias.estadoDeCompromiso(base, { registros: regs(...semana1, t(24, 21), t(25, 9)), periodos: [], ahora: t(25, 12) });
  assert.equal(enCurso.estado, 'en-curso');
  assert.equal(enCurso.texto, 'En curso · esta semana: 2 de 5 (semana 2 de 2). Quedan 4 días.');
  assert.equal(Math.round(enCurso.barra), 40);
  const mal = dias.estadoDeCompromiso(base, { registros: regs(...semana1, t(21, 21), t(22, 21)), periodos: [], ahora: t(25, 12) });
  assert.equal(mal.estado, 'no-cumplido');
  assert.match(mal.texto, /según tus datos/);
  assert.doesNotMatch(mal.texto, /fall|fracas|culpa|mal /i);
  const bien = dias.estadoDeCompromiso(base, { registros: regs(...semana1, t(24, 21)), periodos: [], ahora: t(30, 9) });
  assert.equal(bien.estado, 'cumplido');
  assert.equal(bien.texto, 'Condición cumplida, según tus datos.');
});

test('compromiso de una semana: no dice «semana 1 de 1»', () => {
  const c = { compromiso: { desde: t(24), semanas: 1, premio: 'sin' }, intencion: 'moderar', limite: 5, objetivo: null };
  const e = dias.estadoDeCompromiso(c, { registros: regs(t(23, 21)), periodos: [], ahora: t(25, 12) });
  assert.equal(e.texto, 'En curso · esta semana: 1 de 5. Quedan 4 días.');
});

test('compromiso de días confirmados (Dejarlo): cuenta desde que se fija', () => {
  const r = regs(t(10, 21));
  const c = (objetivo) => ({ compromiso: { desde: t(11, 12), semanas: 1, premio: 'sin' }, intencion: 'dejarlo', limite: null, objetivo });
  const e14 = dias.estadoDeCompromiso(c(14), { registros: r, periodos: [], ahora: t(20, 12) });
  assert.equal(e14.estado, 'en-curso');
  assert.equal(e14.texto, 'En curso · 7 de 14 días confirmados.');
  assert.equal(Math.round(e14.barra), 50);
  assert.equal(dias.estadoDeCompromiso(c(7), { registros: r, periodos: [], ahora: t(20, 12) }).estado, 'cumplido');
});

test('compromiso sin nada que comprobar', () => {
  const sin = dias.estadoDeCompromiso({ compromiso: null, intencion: 'moderar', limite: 5, objetivo: null }, { registros: [], periodos: [], ahora: t(25) });
  assert.equal(sin.estado, 'ninguno');
  const vacio = dias.estadoDeCompromiso({ compromiso: { desde: t(20), semanas: 1, premio: 'sin' }, intencion: 'moderar', limite: 5, objetivo: null }, { registros: [], periodos: [], ahora: t(25) });
  assert.equal(vacio.estado, 'sin-datos');
  const sinLimite = dias.estadoDeCompromiso({ compromiso: { desde: t(20), semanas: 1, premio: 'sin' }, intencion: 'moderar', limite: null, objetivo: null }, { registros: regs(t(21)), periodos: [], ahora: t(25) });
  assert.equal(sinLimite.estado, 'sin-datos');
  assert.match(sinLimite.texto, /Fija antes tu límite/);
});

// ---------- Aviso de salud
test('aviso de salud: solo si tus datos muestran consumo casi a diario en las últimas 4 semanas', () => {
  const diarios = (desde, hasta, salta = []) => {
    const r = [];
    for (let d = desde; d <= hasta; d++) if (!salta.includes(d)) r.push(reg(new Date(2026, 9, d, 21).getTime()));
    return r;
  };
  const ahora = t(25, 12); // las 4 semanas completas son del 28 de octubre al 24 de noviembre
  const a = dias.casiADiario(diarios(1, 31).concat(Array.from({ length: 24 }, (_, i) => reg(new Date(2026, 10, 1 + i, 21).getTime()))), [], ahora);
  assert.equal(a.hayDatos, true);
  assert.equal(a.conConsumo, 28);
  assert.equal(a.ok, true);
  // 6 de cada 7: justo en el límite de lo que dice la frase
  const seis = [];
  for (let i = 0; i < 28; i++) if (i % 7 !== 3) seis.push(reg(new Date(2026, 9, 28 + i, 21).getTime()));
  const b = dias.casiADiario(seis, [], ahora);
  assert.equal(b.conConsumo, 24);
  assert.equal(b.ok, true);
  // 5 de cada 7: no
  const cinco = [];
  for (let i = 0; i < 28; i++) if (i % 7 !== 3 && i % 7 !== 5) cinco.push(reg(new Date(2026, 9, 28 + i, 21).getTime()));
  assert.equal(dias.casiADiario(cinco, [], ahora).ok, false);
  // un periodo tuyo o un hueco cuentan como días con consumo; un periodo de 0, no
  const veintitres = seis.filter((r) => r.ts !== new Date(2026, 9, 29, 21).getTime()); // sin el del 29 de octubre (el primero se queda: marca el primer dato)
  assert.equal(dias.casiADiario(veintitres, [], ahora).conConsumo, 23);
  assert.equal(dias.casiADiario(veintitres, [], ahora).ok, false);
  const hueco = [{ tipo: 'hueco', cantidad: null, desde: new Date(2026, 9, 29, 20).getTime(), hasta: new Date(2026, 9, 29, 23).getTime() }];
  assert.equal(dias.casiADiario(veintitres, hueco, ahora).ok, true);
  const tuyo = [{ tipo: 'periodo', cantidad: 3, desde: new Date(2026, 9, 29, 20).getTime(), hasta: new Date(2026, 9, 29, 23).getTime() }];
  assert.equal(dias.casiADiario(veintitres, tuyo, ahora).ok, true);
  const cero = [{ tipo: 'periodo', cantidad: 0, desde: new Date(2026, 9, 29, 20).getTime(), hasta: new Date(2026, 9, 29, 23).getTime() }];
  assert.equal(dias.casiADiario(veintitres, cero, ahora).ok, false);
  // sin 4 semanas de datos no se afirma nada
  assert.equal(dias.casiADiario(regs(t(20, 21), t(21, 21), t(22, 21), t(23, 21), t(24, 21)), [], ahora).ok, false);
  assert.equal(dias.casiADiario(regs(t(20, 21), t(21, 21), t(22, 21), t(23, 21), t(24, 21)), [], ahora).hayDatos, false);
  assert.equal(dias.casiADiario([], [], ahora).ok, false);
});

// ---------- Rumbo: cuentas y textos
const conSemanas = (porSemana) => {
  // Registros los lunes a las 21 h, tantos como diga cada semana (la primera semana empieza el lunes 5 de octubre).
  const r = [];
  porSemana.forEach((n, k) => {
    for (let i = 0; i < n; i++) r.push(reg(new Date(2026, 9, 5 + 7 * k, 21, i).getTime()));
  });
  return r;
};

test('tu media semanal: semanas completas anteriores, de lunes a domingo, desde el primer dato', () => {
  const r = conSemanas([2, 4, 6, 8, 10, 12, 14, 16]); // semanas que empiezan el 5, 12, 19 y 26 de octubre y el 2, 9, 16 y 23 de noviembre
  const m = rumbo.mediaSemanal(r, [], t(30, 12));
  assert.equal(m.ok, true);
  assert.equal(m.semanas, 8);
  assert.equal(m.media, 9);
  assert.equal(m.p25, 5.5);
  assert.equal(m.p75, 12.5);
  assert.equal(rumbo.textoDeMedia(m), 'Tu media de las 8 semanas anteriores: 9 por semana. Tu rango habitual: 5,5–12,5.');
  // Con nueve semanas de datos, solo entran las 8 últimas (la del 5 de octubre se queda fuera).
  const nueve = rumbo.mediaSemanal(conSemanas([1, 2, 2, 2, 2, 2, 2, 2, 2]), [], new Date(2026, 11, 7, 12).getTime());
  assert.equal(nueve.semanas, 8);
  assert.equal(nueve.media, 2);
  assert.equal(rumbo.textoDeMedia(nueve), 'Tu media de las 8 semanas anteriores: 2 por semana. Tu rango habitual: 2.');
});

test('tu media semanal: con menos de 4 semanas completas no se afirma nada', () => {
  const tres = rumbo.mediaSemanal(regs(t(9, 21)), [], t(30, 12)); // semanas completas: las que empiezan el 9, el 16 y el 23
  assert.equal(tres.ok, false);
  assert.equal(tres.semanas, 3);
  assert.equal(rumbo.textoDeMedia(tres), 'Todavía hay pocas semanas completas para una media: hacen falta 4 (llevas 3). Este número es solo tuyo y lo puedes cambiar cuando quieras.');
  const cuatro = rumbo.mediaSemanal(regs(t(2, 21)), [], t(30, 12));
  assert.equal(cuatro.ok, true);
  assert.equal(cuatro.semanas, 4);
  assert.equal(rumbo.textoDeMedia({ ok: false, semanas: 0, datos: false }), 'Aún no hay historial: este número es solo tuyo y lo puedes cambiar cuando quieras.');
  assert.deepEqual(rumbo.mediaSemanal([], [], t(30)), { ok: false, semanas: 0, datos: false });
  const sinSemana = rumbo.mediaSemanal(regs(t(24, 21)), [], t(25, 12)); // un dato el martes 24: aún no hay ninguna semana completa
  assert.deepEqual(sinSemana, { ok: false, semanas: 0, datos: true });
  assert.match(rumbo.textoDeMedia(sinSemana), /^Todavía hay pocas semanas completas para una media: hacen falta 4 \(llevas 0\)\./, 'con datos pero sin semana completa no dice «aún no hay historial»');
  assert.match(rumbo.textoSinFijar('moderar', sinSemana), /^Todavía hay pocas semanas completas para una media: hacen falta 4 \(llevas 0\)\./);
  assert.equal(rumbo.textoSinFijar('dejarlo', tres), 'Aún no has fijado un objetivo. Puedes elegir ya cuántos días confirmados seguidos quieres alcanzar; el número es solo tuyo.');
  assert.match(rumbo.textoSinFijar('moderar', { ok: false, semanas: 0, datos: false }), /Aún no hay historial, así que no hay una media de la que partir/);
});

test('la semana anterior al primer dato no cuenta: antes de ese día la app no sabe qué pasó', () => {
  const m = rumbo.mediaSemanal(regs(new Date(2026, 9, 7, 21).getTime()), [], t(30, 12)); // primer dato: miércoles 7 de octubre
  assert.equal(m.ok, true);
  assert.equal(m.semanas, 7, 'la semana del 5 de octubre empieza antes del primer dato');
  assert.equal(rumbo.mediaSemanal([], [], t(30)).ok, false);
});

test('textos de cada intención', () => {
  assert.equal(rumbo.subtituloDe('moderar'), 'Tu límite, tu plan y lo que te mueve.');
  assert.equal(rumbo.subtituloDe('xxx'), rumbo.SUBTITULOS.observar);
  assert.equal(rumbo.tituloDeLimite('mantenerme'), 'Mi tope semanal');
  assert.equal(rumbo.tituloDeLimite('observar'), 'Mi límite semanal (opcional)');
  assert.equal(rumbo.tituloDeLimite('moderar'), 'Mi límite semanal');
  assert.equal(rumbo.palabraDeLimite('mantenerme'), 'tope');
  assert.equal(rumbo.hayLimite('observar', { limiteActivo: false }), false);
  assert.equal(rumbo.hayLimite('observar', { limiteActivo: true }), true);
  assert.equal(rumbo.hayLimite('moderar', { limiteActivo: false }), true);
  assert.equal(rumbo.hayLimite('dejarlo', { limiteActivo: true }), false);
  assert.match(rumbo.notaDeLimite('observar'), /opcional/);
  assert.equal(rumbo.condicionDeCompromiso({ intencion: 'moderar', limite: 5, objetivo: null, semanas: 1, habito: 'alcohol' }), 'No pasar de 5 bebidas en la semana');
  assert.equal(rumbo.condicionDeCompromiso({ intencion: 'moderar', limite: 1, objetivo: null, semanas: 4, habito: 'alcohol' }), 'No pasar de 1 bebida por semana, 4 semanas seguidas');
  assert.equal(rumbo.condicionDeCompromiso({ intencion: 'dejarlo', limite: null, objetivo: 14, semanas: 1, habito: 'alcohol' }), 'Llegar a 14 días confirmados');
  assert.equal(rumbo.textoDePremio('sin'), 'Sin autorrecompensa (es opcional)');
  assert.equal(rumbo.textoDePremio('cena'), 'Una cena que me guste');
  assert.equal(rumbo.compromisoDisponible('moderar', { limiteActivo: false, limite: 5 }), true);
  assert.equal(rumbo.compromisoDisponible('moderar', { limite: null }), false);
  assert.equal(rumbo.compromisoDisponible('observar', { limiteActivo: false, limite: 5 }), false);
  assert.equal(rumbo.compromisoDisponible('dejarlo', { objetivo: 14 }), true);
});

test('revisión de límite: cuatro ventanas de 7 días, «dentro» y la propuesta de bajar uno', () => {
  const ahora = t(30, 12);
  const base = (n) => {
    const r = [reg(new Date(2026, 9, 6, 21).getTime())]; // un primer dato (6 de octubre) antes de las ventanas
    [t(3, 21), t(10, 21), t(17, 21), t(24, 21)].forEach((dia, i) => {
      for (let k = 0; k < n[i]; k++) r.push(reg(dia + k * 60000));
    });
    return r;
  };
  const mixto = rumbo.revision({ intencion: 'moderar', rumbo: { limite: 10, escalera: true }, habito: 'alcohol', registros: base([10, 8, 6, 12]), periodos: [], ahora });
  assert.equal(mixto.tipo, 'limite');
  assert.deepEqual(mixto.ventanas.map((v) => v.etiqueta), ['Hace 3 semanas', 'Hace 2 semanas', 'Hace 1 semana', 'Últimos 7 días']);
  assert.deepEqual(mixto.ventanas.map((v) => v.total), [10, 8, 6, 12]);
  assert.equal(mixto.dentro, 3);
  assert.equal(mixto.resumen, 'Dentro de tu límite: 3 de 4 semanas.');
  assert.equal(mixto.lectura, 'Hubo semanas dentro y otras fuera: mira la tendencia, no una semana suelta.');
  assert.equal(mixto.propuesta, null, 'no hay propuesta si una semana se pasó');
  assert.equal(mixto.cabecera, 'Tus últimas 4 semanas frente a tu límite de 10');
  const todo = rumbo.revision({ intencion: 'moderar', rumbo: { limite: 10, escalera: true }, habito: 'alcohol', registros: base([10, 8, 6, 9]), periodos: [], ahora });
  assert.equal(todo.dentro, 4);
  assert.equal(todo.lectura, 'Las cuatro semanas quedaron dentro. Es información tuya, no un premio.');
  assert.equal(todo.propuesta.nuevo, 9);
  assert.equal(todo.propuesta.texto, 'Propuesta, según tus datos: bajar tu límite a 9. Tú decides.');
  assert.equal(todo.propuesta.boton, 'Bajar a 9');
  const sinEscalera = rumbo.revision({ intencion: 'moderar', rumbo: { limite: 10, escalera: false }, habito: 'alcohol', registros: base([10, 8, 6, 9]), periodos: [], ahora });
  assert.equal(sinEscalera.propuesta, null, 'sin «Proponerme bajar poco a poco» no se propone nada');
  const mantener = rumbo.revision({ intencion: 'mantenerme', rumbo: { limite: 10, escalera: true }, habito: 'alcohol', registros: base([10, 8, 6, 9]), periodos: [], ahora });
  assert.equal(mantener.propuesta, null, 'la escalera es solo de Moderar');
  assert.match(mantener.cabecera, /tu tope de 10/);
  const ninguna = rumbo.revision({ intencion: 'moderar', rumbo: { limite: 3 }, habito: 'alcohol', registros: base([10, 8, 6, 9]), periodos: [], ahora });
  assert.equal(ninguna.dentro, 0);
  assert.equal(ninguna.ofrecerApoyo, true);
  assert.match(ninguna.lectura, /Es un dato, no un veredicto/);
});

test('revisión: con poco historial no se inventan semanas', () => {
  const ahora = t(30, 12);
  const r = rumbo.revision({ intencion: 'moderar', rumbo: { limite: 10 }, habito: 'alcohol', registros: regs(t(27, 21)), periodos: [], ahora });
  assert.equal(r.conocidas, 0);
  assert.equal(r.resumen, 'Todavía no hay semanas que comparar.');
  assert.equal(r.lectura, 'La primera revisión útil llega cuando tengas una semana de registros.');
  assert.ok(r.ventanas.every((v) => v.texto === '—' || v.conocida));
});

test('revisión de otras intenciones', () => {
  const ahora = t(30, 12);
  const dej = rumbo.revision({ intencion: 'dejarlo', rumbo: { objetivo: 14 }, habito: 'alcohol', registros: regs(t(10, 21)), periodos: [], ahora, dias: { seguidos: 3, acumulados: 9 } });
  assert.equal(dej.tipo, 'dias');
  assert.equal(dej.resumen, '3 días confirmados · objetivo 14 · acumulados 9.');
  assert.match(dej.lectura, /no un veredicto/);
  const obs = rumbo.revision({ intencion: 'observar', rumbo: { limiteActivo: false }, habito: 'alcohol', registros: regs(t(29, 21)), periodos: [], ahora });
  assert.equal(obs.tipo, 'semana');
  assert.equal(obs.resumen, 'Esta semana, hasta ahora: 0.');
  assert.equal(obs.ajustar, 'Poner un límite semanal (opcional)');
});

test('mi porqué: las ideas se añaden al texto propio sin tocarlo', () => {
  assert.equal(rumbo.unirEs(['a']), 'a');
  assert.equal(rumbo.unirEs(['a', 'b']), 'a y b');
  assert.equal(rumbo.unirEs(['a', 'b', 'c']), 'a, b y c');
  assert.equal(rumbo.anadirIdea('', 'Dormir mejor'), 'Quiero dormir mejor.');
  assert.equal(rumbo.anadirIdea('Mi hija', 'Cuidar mi salud'), 'Mi hija. Quiero cuidar mi salud.');
  assert.equal(rumbo.anadirIdea('Estoy cansado.', 'Ahorrar'), 'Estoy cansado. Quiero ahorrar.');
  assert.equal(rumbo.resumenDeDudas({ cambiar: [], seguir: [] }), 'Todavía vacía.');
  assert.equal(rumbo.resumenDeDudas({ cambiar: ['a', 'b'], seguir: ['c'] }), 'A favor de cambiar: 2 · A favor de seguir igual: 1.');
});

test('mi porqué: una idea que ya está en el texto no se repite; las frases de «Mis dudas» son las de la maqueta', () => {
  assert.equal(rumbo.tieneIdea('Quiero dormir mejor.', 'Dormir mejor'), true);
  assert.equal(rumbo.tieneIdea('Mi hija. Quiero cuidar mi salud.', 'Cuidar mi salud'), true);
  assert.equal(rumbo.tieneIdea('Quiero dormir mejor.', 'Ahorrar'), false);
  assert.equal(rumbo.tieneIdea('', 'Ahorrar'), false);
  assert.equal(rumbo.DUDAS_IDEAS.cambiar.length, 6);
  assert.equal(rumbo.DUDAS_IDEAS.seguir.length, 6);
  assert.ok(Object.values(rumbo.DUDAS_IDEAS).flat().every((f) => f.length <= rumbo.MAX_DUDA));
});

test('planes: momentos fijos según el hábito y solo con límite el de «Llego a mi límite»', () => {
  assert.deepEqual(rumbo.momentosFijos('alcohol', false).map((m) => m.k), ['ofrecen', 'ganas', 'tenso']);
  assert.deepEqual(rumbo.momentosFijos('alcohol', true).map((m) => m.k), ['ofrecen', 'ganas', 'tenso', 'limite']);
  assert.equal(rumbo.momentosFijos('tabaco', false)[0].chip, 'Me ofrecen un cigarrillo');
  assert.equal(rumbo.momentosFijos('juego', false)[0].frag, 'me proponen apostar');
  assert.equal(rumbo.respuestasFijas('alcohol').at(-1).frag, 'pido algo sin alcohol');
  assert.equal(rumbo.respuestasFijas('otro').at(-1).frag, 'cambio de plan y hago otra cosa');
  assert.equal(rumbo.textoDePlan({ cuando: 'son las 21:00', entonces: 'salgo a caminar 10 minutos' }), 'Si son las 21:00, entonces salgo a caminar 10 minutos.');
});

test('planes: los momentos de tus señales salen de tus datos, y sin 7 días no se proponen', () => {
  const r = [];
  for (let semana = 0; semana < 6; semana++) {
    r.push(reg(new Date(2026, 9, 9 + 7 * semana, 20, 45).getTime())); // viernes 20:45
    r.push(reg(new Date(2026, 9, 10 + 7 * semana, 21, 15).getTime())); // sábado 21:15
  }
  // Con 6 viernes y 6 sábados hay un empate en el máximo: no se propone ningún día (sería arbitrario), solo la hora.
  const empate = rumbo.momentosDeSenales(r, t(25, 12));
  assert.deepEqual(empate.map((x) => x.chip), ['Son las 21:30'], 'la mediana de 20:45 y 21:15 toma el valor central superior, como el resto de la app');
  assert.equal(rumbo.textoDeSenalesParaPlanes(empate), 'De tus señales en Espejo: son las 21:30. Son momentos candidatos para un plan.');
  r.push(reg(new Date(2026, 9, 9 + 42, 20, 45).getTime())); // un viernes más (20 de noviembre): ahora el viernes gana solo
  const m = rumbo.momentosDeSenales(r, t(25, 12));
  assert.deepEqual(m.map((x) => x.chip), ['Son las 21:00', 'Es viernes por la noche'], '13 registros: la mediana es el séptimo (20:45), que se redondea a la media hora más cercana');
  assert.ok(m.every((x) => x.senal));
  assert.equal(rumbo.textoDeSenalesParaPlanes(m), 'De tus señales en Espejo: son las 21:00 y es viernes por la noche. Son momentos candidatos para un plan.');
  assert.deepEqual(rumbo.momentosDeSenales(regs(t(24, 21)), t(25, 12)), []);
  assert.deepEqual(rumbo.momentosDeSenales([], t(25, 12)), []);
  assert.equal(rumbo.textoDeSenalesParaPlanes([]), '');
});

test('pregunta de la semana: sale de tus horas y se calla sin datos', () => {
  assert.equal(rumbo.preguntaDeLaSemana([], t(25)), 'Cuando haya unos días de registros, aquí aparecerá una pregunta sobre tus propios patrones.');
  assert.equal(rumbo.hayPregunta([], t(25)), false);
  const r = [];
  for (let semana = 0; semana < 6; semana++) {
    r.push(reg(new Date(2026, 9, 9 + 7 * semana, 20, 45).getTime()));
    r.push(reg(new Date(2026, 9, 10 + 7 * semana, 21, 15).getTime()));
  }
  assert.equal(rumbo.preguntaDeLaSemana(r, t(25, 12)), 'Sueles registrar entre las 21:00 y las 21:30. ¿Qué suele pasar justo antes?');
  assert.equal(rumbo.hayPregunta(r, t(25, 12)), true);
  const igual = [reg(t(1, 21)), reg(t(2, 21)), reg(t(3, 21)), reg(t(4, 21)), reg(t(5, 21)), reg(t(6, 21)), reg(t(7, 21)), reg(t(8, 21))];
  assert.equal(rumbo.preguntaDeLaSemana(igual, t(25, 12)), 'Sueles registrar sobre las 21:00. ¿Qué suele pasar justo antes?');
  assert.equal(rumbo.horaEnTexto(20.5), '20:30');
  assert.equal(rumbo.horaEnTexto(0), '00:00');
  assert.equal(rumbo.claveDeSemana(t(25, 12)), '2026-11-23');
  assert.equal(rumbo.claveDeSemana(t(29, 23)), '2026-11-23');
});

test('la nota de tus periodos del límite dice que no suman y por qué', () => {
  assert.equal(rumbo.notaDeTuyas({ tuyas: { n: 0, cantidad: 0 } }), '');
  assert.equal(rumbo.notaDeTuyas({ tuyas: { n: 1, cantidad: 5 } }), 'Marcaste 1 periodo esta semana con tu cifra (5). No suma a esta cuenta: se compara en Espejo.');
  assert.match(rumbo.notaDeTuyas({ tuyas: { n: 2, cantidad: 7 } }), /^Marcaste 2 periodos/);
});

// ---------- Almacenamiento de Rumbo
test('rumbo: empieza con los valores de serie y no escribe nada al leer', () => {
  const a = nuevoEntorno();
  const r = rd.leerRumbo('alcohol');
  assert.deepEqual(r, rd.RUMBO_INICIAL);
  assert.equal(r.recordar, true, 'el porqué se recuerda por defecto (como la maqueta)');
  assert.equal(r.escalera, false);
  assert.equal(a.length, 0);
});

test('rumbo: porqué, recordar y dudas, con topes y sin vacíos', () => {
  const a = nuevoEntorno();
  assert.ok(rd.ponerPorque('alcohol', '  Quiero dormir mejor.  ').ok);
  assert.equal(rd.leerRumbo('alcohol').porque, 'Quiero dormir mejor.');
  rd.ponerPorque('alcohol', 'x'.repeat(500));
  assert.equal(rd.leerRumbo('alcohol').porque.length, rumbo.MAX_PORQUE);
  rd.ponerRecordar('alcohol', false);
  assert.equal(rd.leerRumbo('alcohol').recordar, false);
  const muchas = Array.from({ length: 14 }, (_, i) => 'Frase ' + i);
  rd.ponerDudas('alcohol', { cambiar: ['  Dormiría mejor  ', '', '   ', ...muchas], seguir: ['Me relaja'] });
  const d = rd.leerRumbo('alcohol').dudas;
  assert.equal(d.cambiar[0], 'Dormiría mejor');
  assert.equal(d.cambiar.length, rumbo.MAX_DUDAS);
  assert.deepEqual(d.seguir, ['Me relaja']);
  assert.deepEqual([...a.m.keys()], ['marea_rumbo_v1']);
});

test('rumbo: cada hábito tiene su ficha', () => {
  nuevoEntorno();
  rd.fijarLimite('alcohol', 5);
  rd.fijarLimite('tabaco', 20);
  assert.equal(rd.leerRumbo('alcohol').limite, 5);
  assert.equal(rd.leerRumbo('tabaco').limite, 20);
  assert.equal(rd.leerRumbo('juego').limite, null);
});

test('rumbo: el límite es un entero de 1 a 99; quitarlo no borra el número', () => {
  nuevoEntorno();
  for (const malo of [0, 100, 1.5, '5', null, NaN]) assert.throws(() => rd.fijarLimite('alcohol', malo), RangeError);
  rd.fijarLimite('alcohol', 7);
  let r = rd.leerRumbo('alcohol');
  assert.equal(r.limite, 7);
  assert.equal(r.limiteActivo, true);
  rd.quitarLimite('alcohol');
  r = rd.leerRumbo('alcohol');
  assert.equal(r.limiteActivo, false);
  assert.equal(r.limite, 7, 'el número se conserva por si lo vuelves a activar');
  rd.ponerEscalera('alcohol', true);
  assert.equal(rd.leerRumbo('alcohol').escalera, true);
});

test('rumbo: el objetivo de días solo admite 7, 14, 30, 60 o 90 y guarda desde cuándo se fijó, la primera vez', () => {
  nuevoEntorno();
  for (const malo of [0, 10, 100, '7', null]) assert.throws(() => rd.fijarObjetivo('alcohol', malo), RangeError);
  rd.fijarObjetivo('alcohol', 14, t(20, 10));
  assert.equal(rd.leerRumbo('alcohol').objetivo, 14);
  assert.equal(rd.leerRumbo('alcohol').objetivoDesde, t(20, 10));
  rd.fijarObjetivo('alcohol', 30, t(22, 10));
  assert.equal(rd.leerRumbo('alcohol').objetivo, 30);
  assert.equal(rd.leerRumbo('alcohol').objetivoDesde, t(20, 10), 'cambiar el número no cambia desde cuándo cuentas');
});

test('rumbo: hasta cuatro planes, y quitar uno deja sitio', () => {
  nuevoEntorno();
  const ids = [];
  for (let i = 0; i < 4; i++) {
    const r = rd.agregarPlan('alcohol', { cuando: 'me entran ganas ' + i, entonces: 'salgo a caminar 10 minutos', origen: i === 0 ? 'senales' : 'propio' });
    assert.ok(r.ok && r.id);
    ids.push(r.id);
  }
  assert.deepEqual(rd.agregarPlan('alcohol', { cuando: 'a', entonces: 'b' }), { ok: false, motivo: 'lleno' });
  assert.equal(rd.leerRumbo('alcohol').planes.length, 4);
  assert.equal(rd.leerRumbo('alcohol').planes[0].origen, 'senales');
  rd.quitarPlan('alcohol', ids[1]);
  assert.equal(rd.leerRumbo('alcohol').planes.length, 3);
  assert.ok(rd.agregarPlan('alcohol', { cuando: 'a', entonces: 'b' }).ok);
  assert.throws(() => rd.agregarPlan('alcohol', { cuando: ' ', entonces: 'b' }), RangeError);
});

test('rumbo: un compromiso vuelve a empezar si cambia el límite o el objetivo, pero no si el número es el mismo', () => {
  nuevoEntorno();
  rd.fijarLimite('alcohol', 5, t(16, 9));
  rd.guardarCompromiso('alcohol', { semanas: 2, premio: 'cena' }, t(17, 9));
  assert.deepEqual(rd.leerRumbo('alcohol').compromiso, { desde: t(17, 9), semanas: 2, premio: 'cena' });
  rd.guardarCompromiso('alcohol', { semanas: 4, premio: 'sin' }, t(18, 9));
  assert.equal(rd.leerRumbo('alcohol').compromiso.desde, t(17, 9), 'editar no lo reinicia');
  assert.equal(rd.leerRumbo('alcohol').compromiso.semanas, 4);
  rd.fijarLimite('alcohol', 5, t(19, 9));
  assert.equal(rd.leerRumbo('alcohol').compromiso.desde, t(17, 9), 'el mismo número no reinicia');
  rd.fijarLimite('alcohol', 4, t(20, 9));
  assert.equal(rd.leerRumbo('alcohol').compromiso.desde, t(20, 9), 'otro número, sí');
  assert.throws(() => rd.guardarCompromiso('alcohol', { semanas: 3, premio: 'sin' }), RangeError);
  assert.throws(() => rd.guardarCompromiso('alcohol', { semanas: 1, premio: 'dinero' }), RangeError);
  rd.quitarCompromiso('alcohol');
  assert.equal(rd.leerRumbo('alcohol').compromiso, null);
  assert.equal(rd.leerRumbo('alcohol').limite, 4, 'quitar el compromiso no toca el límite');
});

test('rumbo: una respuesta de la pregunta de la semana por semana (sustituye) y la revisión se anota', () => {
  nuevoEntorno();
  rd.anotarMotivo('alcohol', 'Cansancio', t(24, 10));
  rd.anotarMotivo('alcohol', 'Costumbre', t(26, 10));
  assert.deepEqual(rd.leerRumbo('alcohol').respuestas.map((x) => [x.semana, x.motivo]), [['2026-11-23', 'Costumbre']]);
  rd.anotarMotivo('alcohol', 'Compañía', t(30, 10));
  assert.equal(rd.leerRumbo('alcohol').respuestas.length, 2);
  assert.throws(() => rd.anotarMotivo('alcohol', 'Sed'), RangeError);
  rd.anotarRevision('alcohol', 'igual', t(30, 11));
  assert.deepEqual(rd.leerRumbo('alcohol').ultimaRevision, { ts: t(30, 11), salida: 'igual' });
  assert.throws(() => rd.anotarRevision('alcohol', 'huir'), RangeError);
});

test('rumbo: lo guardado que no se entiende se conserva al escribir y lo ilegible se guarda aparte', () => {
  const a = nuevoEntorno();
  a.setItem('marea_rumbo_v1', JSON.stringify({ alcohol: { futuro: 1, limite: 'mucho' }, otro: { x: 2 } }));
  rd.ponerRecordar('alcohol', false);
  const crudo = JSON.parse(a.getItem('marea_rumbo_v1'));
  assert.equal(crudo.alcohol.futuro, 1);
  assert.equal(crudo.alcohol.recordar, false);
  assert.equal(crudo.alcohol.limite, 'mucho', 'lo que no se entiende se deja como está');
  assert.equal(rd.leerRumbo('alcohol').limite, null, 'pero no se usa');
  assert.deepEqual(crudo.otro, { x: 2 });
  const b = nuevoEntorno();
  b.setItem('marea_rumbo_v1', '{no es json');
  assert.deepEqual(rd.leerRumbo('alcohol'), rd.RUMBO_INICIAL);
  assert.equal(b.getItem('marea_ilegible_marea_rumbo_v1'), '{no es json');
});

test('revisión: la última, con su fecha y lo que se decidió', () => {
  const lunes23 = new Date(2026, 10, 23, 9, 0).getTime();
  assert.equal(rumbo.textoDeUltimaRevision({ ts: lunes23, salida: 'igual' }), 'Última revisión: lunes 23 nov · seguir igual.');
  assert.equal(rumbo.textoDeUltimaRevision({ ts: lunes23, salida: 'cambiar' }), 'Última revisión: lunes 23 nov · cambiar de intención.');
  assert.equal(rumbo.textoDeUltimaRevision(null), 'Todavía no has hecho ninguna revisión.');
  assert.deepEqual(Object.keys(rumbo.SALIDAS_TEXTO), ['igual', 'ajustar', 'cambiar', 'apoyo']);
});

test('sin fijar: con pocas semanas lo dice (no «aún no hay historial»); moderar sin límite no ofrece algo «opcional»', () => {
  const pocas = rumbo.textoSinFijar('moderar', { ok: false, semanas: 2, datos: true });
  assert.match(pocas, /^Todavía hay pocas semanas completas para una media: hacen falta 4 \(llevas 2\)\./);
  assert.match(rumbo.textoSinFijar('moderar', { ok: false, semanas: 0, datos: false }), /^Aún no hay historial/);
  const ahora = new Date(2026, 10, 25, 12).getTime();
  const base = { habito: 'alcohol', registros: [], periodos: [], ahora, dias: null };
  const mod = rumbo.revision({ ...base, intencion: 'moderar', rumbo: { limite: null, limiteActivo: false, escalera: false, objetivo: null } });
  assert.equal(mod.tipo, 'semana');
  assert.equal(mod.ajustar, 'Fijar mi límite');
  assert.match(mod.lectura, /^Aún no has fijado tu límite\./);
  const man = rumbo.revision({ ...base, intencion: 'mantenerme', rumbo: { limite: null, limiteActivo: false, escalera: false, objetivo: null } });
  assert.equal(man.ajustar, 'Fijar mi tope');
  const dej = rumbo.revision({ ...base, intencion: 'dejarlo', rumbo: { limite: null, limiteActivo: false, escalera: false, objetivo: null }, dias: { seguidos: 0, acumulados: 0 } });
  assert.equal(dej.ajustar, 'Fijar mi objetivo');
});
