// Marea · el texto del «Resumen para compartir» (hoja de Apoyo). Funciones puras: reciben los datos y la hora y devuelven líneas de texto.
// Solo entra lo que el usuario marca; todo sale de sus propios datos (principio 4); lo que estima la app o lo que estima el propio usuario
// se dice siempre y aparte (principio 5). Este módulo no envía ni abre nada: la hoja enseña el texto y el usuario decide (principio 6).
import { NOMBRE } from './nombre.js';
import { HABITOS, INTENCIONES, contar, registradasDe, unidadDe } from './catalogo.js';
import { totalEntre } from './dias.js';
import { MIN_DIAS_REFERENCIA, dec, primerDia, referencia } from './espejo.js';
import { DIAS_SEMANA, agrupar, porDia, porHora } from './espejo-senales.js';
import { inicioDeDia } from './periodos.js';
import { hayLimite, palabraDeLimite, unirEs } from './rumbo.js';
import { fechaConAnio, fechaCorta } from './tiempo.js';

export const DIAS_RESUMEN = 28; // «últimas 4 semanas»: los 28 días del calendario que acaban hoy

// Las cuatro cosas que el usuario puede incluir. El texto de cada una es el de la maqueta.
export const PARTES = [
  { clave: 'reg', titulo: 'Cuánto he registrado', pista: 'Totales de las últimas 4 semanas.' },
  { clave: 'sen', titulo: 'Mis horas y días habituales', pista: 'Cuándo suelo registrar.' },
  { clave: 'rum', titulo: 'Mi límite y mi rumbo', pista: 'Mi intención y mi número, si lo tengo.' },
  { clave: 'por', titulo: 'Mi porqué', pista: 'Mis palabras, tal cual.' },
];

export const SIN_REGISTROS = 'Todavía no hay registros que resumir.';
export const NADA_ELEGIDO = 'Elige al menos una cosa para incluir.';

// Lo que cuenta de las últimas 4 semanas: registrado y estimado por la app, y lo que el usuario marcó con su propia cifra (que no suma).
// Si el primer dato es más reciente que la ventana, se cuenta desde ese primer dato y la frase lo dice: no se presenta como «4 semanas» lo que son 10 días.
function frasesDeTotales({ habito, registros, periodos, ahora }) {
  const desde = inicioDeDia(ahora, -(DIAS_RESUMEN - 1));
  const primeros = [registros.length ? primerDia(registros) : null, periodos.length ? inicioDeDia(Math.min(...periodos.map((p) => p.desde))) : null].filter((t) => t !== null);
  const primero = Math.min(...primeros);
  const completa = primero <= desde;
  const t = totalEntre(registros, periodos, desde, ahora + 1);
  const total = t.registrado + t.estimado;
  const cuando = completa ? 'Últimas 4 semanas' : `Desde mi primer dato (${fechaCorta(primero)})`;
  const lineas = [];
  // Con total 0 no se escribe «0 bebidas»: sería declarar que no bebí, y lo único que se sabe es que no hay registros en la app (principio 3).
  lineas.push({ clave: 'totales', texto: total > 0 ? `${cuando}: ${dec(total)} ${unidadDe(habito, total)}.` : `${cuando}: sin registros en la app.` });
  if (t.hay && t.estimado > 0) {
    const masculino = registradasDe(habito, 2).endsWith('os');
    const estimadas = registradasDe(habito, t.estimado).replace('registrad', 'estimad');
    lineas.push({ clave: 'estimado', texto: `De ${masculino ? 'ellos' : 'ellas'}, ≈${dec(t.estimado)} ${unidadDe(habito, t.estimado)} ${estimadas} por la app. Las cifras estimadas se marcan siempre.` });
  }
  if (t.tuyas.n > 0) {
    lineas.push({ clave: 'tuyas', texto: `Además, marqué ${t.tuyas.n === 1 ? '1 periodo' : `${t.tuyas.n} periodos`} con mi propia cifra (${t.tuyas.cantidad}). No suma a estas cuentas.` });
  }
  return lineas;
}

// «Suelo registrar sobre todo de 20 a 22 h y en viernes y sábado.» Se usa lo que ya destaca en Espejo («Tus señales», todo el historial).
// Sin 7 días de datos no se afirma nada, como en Espejo.
export function fraseDeSenales(registros, ahora) {
  const ref = referencia(registros, ahora);
  if (!ref.ok) return `Todavía hay pocos datos para hablar de mis horas y días habituales: hacen falta ${MIN_DIAS_REFERENCIA} días (llevo ${ref.dias}).`;
  const h = porHora(registros, ref);
  const d = porDia(registros, ref);
  const horas = h.afirma ? unirEs(agrupar(h.picos).map(([a, b]) => (a === b ? `a las ${a} h` : `de ${a} a ${b} h`))) : '';
  const dias = d.afirma ? `en ${unirEs(d.altos.map((i) => DIAS_SEMANA[i]))}` : '';
  if (horas && dias) return `Suelo registrar sobre todo ${horas} y ${dias}.`;
  if (horas || dias) return `Suelo registrar sobre todo ${horas || dias}.`;
  return 'Mis registros se reparten a lo largo del día y de la semana, sin horas ni días que destaquen.';
}

// «Mi intención: Moderar. Mi límite semanal: 7 bebidas.» / «Mi intención: Dejarlo. Mi objetivo: 30 días confirmados.»
export function fraseDeRumbo({ habito, intencion, rumbo }) {
  const nombre = (INTENCIONES[intencion] || INTENCIONES.observar).nombre;
  let texto = `Mi intención: ${nombre}.`;
  if (hayLimite(intencion, rumbo) && rumbo.limite) texto += ` Mi ${palabraDeLimite(intencion)} semanal: ${contar(habito, rumbo.limite)}.`;
  else if (intencion === 'dejarlo' && rumbo.objetivo) texto += ` Mi objetivo: ${rumbo.objetivo} días confirmados.`;
  return texto;
}

// incluir: { reg, sen, rum, por } (true/false). Devuelve las líneas, el texto completo (lo mismo que se enseña y lo que se enviaría) y si se puede enviar.
export function construirResumen({ habito, intencion, registros, periodos = [], rumbo, incluir, ahora }) {
  const vacio = registros.length === 0;
  const algo = PARTES.some((p) => incluir[p.clave]);
  const lineas = [
    { clave: 'cabecera', texto: `Resumen de ${NOMBRE} · ${fechaConAnio(ahora)}` },
    { clave: 'habito', texto: `Hábito: ${(HABITOS[habito] || HABITOS.otro).nombre}.` },
  ];
  if (incluir.reg) {
    if (vacio) lineas.push({ clave: 'totales', texto: SIN_REGISTROS });
    else lineas.push(...frasesDeTotales({ habito, registros, periodos, ahora }));
  }
  if (incluir.sen && !vacio) lineas.push({ clave: 'senales', texto: fraseDeSenales(registros, ahora) });
  if (incluir.rum) lineas.push({ clave: 'rumbo', texto: fraseDeRumbo({ habito, intencion, rumbo }) });
  const porque = (rumbo.porque || '').trim();
  if (incluir.por && porque) lineas.push({ clave: 'porque', texto: `Mi porqué: ${porque}` });
  lineas.push({ clave: 'pie', texto: 'Anotado por mí en la app. No es un diagnóstico.' });
  return { lineas, texto: lineas.map((l) => l.texto).join('\n'), vacio, algo, enviable: !vacio && algo };
}
