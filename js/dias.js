// Marea · días y semanas: días confirmados (42 h, principio 3), lo que llevas esta semana y cómo va un compromiso.
// Funciones puras, como periodos.js y espejo.js: reciben registros, periodos y la hora, y devuelven valores.
// Todo sale de los datos del propio usuario (principio 4). Un día sin registros lo confirma el sistema pasadas 42 h y siempre
// es «según tus datos»: la app no sabe si no hubo consumo o si no se anotó, y nadie se lo declara a sí mismo (principio 3).
import { contarEn, inicioDeDia } from './periodos.js';
import { aportesDeHuecos, dec, parteDeHuecos, primerDia } from './espejo.js';

export const GRACE_HOURS = 42;
const HORA_MS = 3600000;

// Cuándo se confirma un día, si sigue sin registros: 42 h después de que acabe.
export const confirmaEn = (inicioDia) => inicioDeDia(inicioDia, 1) + GRACE_HOURS * HORA_MS;

// Un periodo con tu cifra (mayor que 0) o un hueco («No recuerdo cuánto») que toca ese día: tú has dicho que hubo consumo, aunque
// no haya registros. Ese día no se confirma como «sin registros» (principio 3: la app no contradice lo que tú le has dicho).
export const diaMarcado = (inicioDia, periodos) => {
  const fin = inicioDeDia(inicioDia, 1);
  return periodos.some((p) => (p.tipo === 'hueco' || (p.tipo === 'periodo' && p.cantidad > 0)) && p.desde < fin && inicioDia < p.hasta);
};

// 'registros' (tiene alguno), 'marcado' (sin registros, pero con un periodo tuyo o un hueco), 'pendiente' (sin nada y aún no han pasado
// las 42 h) o 'confirmado' (sin nada y ya pasadas).
export function estadoDeDia(inicioDia, registros, ahora, periodos = []) {
  if (contarEn(registros, inicioDia, inicioDeDia(inicioDia, 1)) > 0) return 'registros';
  if (diaMarcado(inicioDia, periodos)) return 'marcado';
  return confirmaEn(inicioDia) <= ahora ? 'confirmado' : 'pendiente';
}

// Días confirmados. «seguidos» son los confirmados después del último día con consumo (con registros, o marcado por ti): un tropiezo
// empieza una cuenta nueva de seguidos, pero «acumulados» no se pone a cero: son todos los días confirmados que ha habido.
// Los días anteriores al primer dato no cuentan: son días que la app no conoce. Si has fijado un objetivo («desde»), cuentan desde ese día
// aunque aún no haya registros: desde ahí la app es tu espejo.
// Con «desdeExacto» solo cuentan los días desde esa fecha (para un compromiso: lo anterior no se le abona).
export function diasConfirmados(registros, ahora, { desde = null, periodos = [], desdeExacto = false } = {}) {
  const primero = primerDia(registros);
  const inicio = [desdeExacto ? null : primero, desde === null ? null : inicioDeDia(desde)].filter((x) => x !== null);
  if (!inicio.length) return { hay: false, seguidos: 0, acumulados: 0, ultimoDiaConConsumo: null };
  const arranque = Math.min(...inicio);
  const conRegistros = new Set(registros.map((r) => inicioDeDia(r.ts)));
  let ultimo = null;
  let acumulados = 0;
  let seguidos = 0;
  for (let d = arranque; d <= inicioDeDia(ahora); d = inicioDeDia(d, 1)) {
    if (conRegistros.has(d) || diaMarcado(d, periodos)) {
      ultimo = d;
      seguidos = 0;
      continue;
    }
    if (confirmaEn(d) > ahora) continue;
    acumulados += 1;
    seguidos += 1;
  }
  return { hay: true, seguidos, acumulados, ultimoDiaConConsumo: ultimo };
}

// ---------- Semanas (de lunes a lunes, en hora local)
export const inicioDeSemana = (ts) => inicioDeDia(ts, -((new Date(ts).getDay() + 6) % 7));

// Cuántos días quedan de la semana después de hoy (el lunes quedan 6; el domingo, 0).
export const diasQueQuedan = (ahora) => 6 - ((new Date(ahora).getDay() + 6) % 7);

export const textoDiasQueQuedan = (ahora) => {
  const n = diasQueQuedan(ahora);
  if (n === 0) return 'Hoy cierra la semana.';
  return n === 1 ? 'Queda 1 día.' : `Quedan ${n} días.`;
};

// Lo registrado y lo que estima la app (valor central de los huecos, repartido por tiempo) entre dos horas. Lo que estima el propio
// usuario no suma, igual que en Espejo (pregunta guardada 8), pero se devuelve aparte («tuyas») para decirlo: no se esconde.
// Los huecos sin estimar no suman y se cuentan aparte.
export function totalEntre(registros, periodos, desde, hasta) {
  const registrado = contarEn(registros, desde, hasta);
  const parte = parteDeHuecos(aportesDeHuecos(periodos, registros), desde, hasta);
  const tuyos = periodos.filter((p) => p.tipo === 'periodo' && p.cantidad > 0 && p.desde < hasta && desde < p.hasta);
  return {
    registrado,
    estimado: parte.central,
    min: parte.min,
    max: parte.max,
    hay: parte.hay,
    sinEstimar: parte.sinEstimar,
    total: registrado + parte.central,
    tuyas: { n: tuyos.length, cantidad: tuyos.reduce((a, p) => a + p.cantidad, 0) },
  };
}

// Esta semana: del lunes a las 00:00 hasta ahora (incluido el registro de este mismo instante).
export const totalDeLaSemana = (registros, periodos, ahora) => totalEntre(registros, periodos, inicioDeSemana(ahora), ahora + 1);

// «4», «4 + ≈2,5 est.»: lo registrado y, si la app estima algo en los huecos, eso aparte y marcado como estimado.
export const textoDeTotal = (t) => (t.hay && t.estimado > 0 ? `${t.registrado} + ≈${dec(t.estimado)} est.` : String(t.registrado));

// ---------- Compromisos
// Un compromiso es una condición del usuario que la app comprueba con sus datos. Con un límite (Moderar, Mantenerme o el límite
// opcional): «No pasar de N en la semana», 1, 2 o 4 semanas seguidas; las semanas son de lunes a domingo, la primera es la de «desde»
// y cuenta entera, igual que «Esta semana» en Mi rumbo (una sola cuenta). Con un objetivo de días (Dejarlo): «Llegar a N días
// confirmados», contados desde que se fija. Sin registros no hay nada que comprobar. La app no celebra: solo dice si se cumple
// «según tus datos» y, si no, lo dice sin reproche.
export function estadoDeCompromiso({ compromiso, intencion, limite, objetivo }, { registros, periodos, ahora }) {
  if (!compromiso) return { estado: 'ninguno' };
  if (!registros.length) return { estado: 'sin-datos', texto: 'Sin registros no hay nada que comprobar.', barra: 0 };
  if (intencion === 'dejarlo') {
    if (!objetivo) return { estado: 'sin-datos', texto: 'Fija antes tu objetivo para poder comprobarlo.', barra: 0 };
    const { seguidos } = diasConfirmados(registros, ahora, { desde: compromiso.desde, periodos, desdeExacto: true });
    if (seguidos >= objetivo) return { estado: 'cumplido', texto: 'Condición cumplida, según tus datos.', barra: 100 };
    return { estado: 'en-curso', texto: `En curso · ${seguidos} de ${objetivo} días confirmados.`, barra: Math.min(100, (seguidos / objetivo) * 100) };
  }
  if (!limite) return { estado: 'sin-datos', texto: 'Fija antes tu límite para poder comprobarlo.', barra: 0 };
  const lunes0 = inicioDeSemana(compromiso.desde);
  const semanas = compromiso.semanas;
  for (let k = 0; k < semanas; k++) {
    const desde = inicioDeDia(lunes0, 7 * k);
    const hasta = inicioDeDia(lunes0, 7 * (k + 1));
    if (ahora < desde) break;
    const t = totalEntre(registros, periodos, desde, Math.min(hasta, ahora + 1));
    if (t.total > limite + 1e-9) {
      return { estado: 'no-cumplido', texto: 'Esta vez no se cumplió, según tus datos. Puedes volver a intentarlo cuando quieras.', barra: 100 };
    }
    if (ahora < hasta) {
      const cola = semanas > 1 ? ` (semana ${k + 1} de ${semanas})` : '';
      return { estado: 'en-curso', texto: `En curso · esta semana: ${textoDeTotal(t)} de ${limite}${cola}. ${textoDiasQueQuedan(ahora)}`, barra: Math.min(100, (t.total / limite) * 100) };
    }
  }
  return { estado: 'cumplido', texto: 'Condición cumplida, según tus datos.', barra: 100 };
}

// ---------- Aviso de salud (solo con alcohol y la intención «Dejarlo»; principio 4)
// La frase del aviso dice «casi a diario durante mucho tiempo». Se lee en los datos del propio usuario, sin cifras de ninguna guía clínica:
// consumo (registros, o un periodo tuyo o un hueco) en al menos 6 de cada 7 días de las últimas 4 semanas completas, y datos de al menos
// esas 4 semanas. Propuesta mía, por validar (pregunta guardada). Un día sin datos no cuenta como consumo.
export const DIAS_AVISO = 28;
export const MIN_DIAS_AVISO = 24;
export function casiADiario(registros, periodos, ahora) {
  const primero = primerDia(registros);
  const hoy = inicioDeDia(ahora);
  if (primero === null || inicioDeDia(hoy, -DIAS_AVISO) < primero) return { ok: false, conConsumo: 0, dias: DIAS_AVISO, hayDatos: false };
  const con = new Set(registros.map((r) => inicioDeDia(r.ts)));
  let conConsumo = 0;
  for (let d = inicioDeDia(hoy, -DIAS_AVISO); d < hoy; d = inicioDeDia(d, 1)) if (con.has(d) || diaMarcado(d, periodos)) conConsumo += 1;
  return { ok: conConsumo >= MIN_DIAS_AVISO, conConsumo, dias: DIAS_AVISO, hayDatos: true };
}

// Si el «Dato de salud» sale en Hoy: solo con alcohol y la intención «Dejarlo», con datos del propio usuario que lo justifiquen y mientras no lo haya
// cerrado («Entendido»). Solo el true de verdad cuenta como cerrado: un valor raro guardado no esconde un aviso que los datos justifican.
export const tocaElAvisoDeSalud = ({ ajustes, registros, periodos, ahora }) =>
  ajustes.habito === 'alcohol' && ajustes.intencion === 'dejarlo' && ajustes.avisoSaludCerrado !== true && casiADiario(registros, periodos, ahora).ok;
