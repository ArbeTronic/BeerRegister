// Marea · Rumbo: las cuentas y los textos de la pantalla (funciones puras, como dias.js y espejo.js).
// Todo sale de los datos del propio usuario (principio 4): el límite y el objetivo los pone él; la app solo los compara con lo que
// él ha registrado y se lo dice sin juzgar. Los textos vienen de la maqueta; los que no, están marcados como míos en el documento
// del porte, por validar.
import { inicioDeDia, mismaHoraHaceSemanas } from './periodos.js';
import { dec, percentil, primerDia } from './espejo.js';
import { porDia, porHora } from './espejo-senales.js';
import { horaDelDia, mediana } from './ritmo.js';
import { inicioDeSemana, textoDeTotal, totalEntre } from './dias.js';
import { unidadDe } from './catalogo.js';
import { fechaMedia } from './tiempo.js';

export const MIN_SEMANAS_MEDIA = 4; // como en periodos.js: con menos de 4 semanas no se afirma una media ni un rango
export const MAX_SEMANAS_MEDIA = 8;
export const LIMITE_MAXIMO = 99;

// ---------- Cabecera y límite
export const SUBTITULOS = {
  observar: 'Por ahora solo observas. Cuando quieras, aquí pones un rumbo.',
  moderar: 'Tu límite, tu plan y lo que te mueve.',
  dejarlo: 'Tu objetivo, tu plan y lo que te mueve.',
  mantenerme: 'Tu tope, tu plan y lo que te mueve.',
  entender: 'Lo que te mueve y lo que dicen tus datos.',
};
export const subtituloDe = (intencion) => SUBTITULOS[intencion] || SUBTITULOS.observar;

// En Observar y en Entender el límite es opcional.
export const esOpcional = (intencion) => intencion === 'observar' || intencion === 'entender';
export const palabraDeLimite = (intencion) => (intencion === 'mantenerme' ? 'tope' : 'límite');
export const hayLimite = (intencion, rumbo) => intencion === 'moderar' || intencion === 'mantenerme' || (esOpcional(intencion) && !!rumbo.limiteActivo);
export const hayObjetivoDeDias = (intencion) => intencion === 'dejarlo';

export const tituloDeLimite = (intencion) => (intencion === 'mantenerme' ? 'Mi tope semanal' : esOpcional(intencion) ? 'Mi límite semanal (opcional)' : 'Mi límite semanal');

export const notaDeLimite = (intencion) => {
  if (intencion === 'mantenerme') return 'Sostener es no pasar de lo que ya haces. El tope parte de tu media y lo mueves tú.';
  if (esOpcional(intencion)) return 'Es opcional: lo pones tú, lo puedes mover y lo puedes quitar.';
  return 'El límite lo pones tú y lo puedes mover. La app lo compara contigo, sin juzgar.';
};

export const SIN_OBJETIVO = {
  observar: { titulo: 'Sin objetivo, por ahora', texto: 'Observar no necesita metas. Cuando quieras, puedes poner un límite semanal (opcional) o cambiar de intención.' },
  entender: { titulo: 'Sin objetivo', texto: 'Entender tus porqués no necesita metas. Si quieres, puedes poner un límite semanal (opcional).' },
};

export const OBJETIVOS_DIAS = [7, 14, 30, 60, 90];
export const NOTA_OBJETIVO =
  'Un día se confirma solo, pasadas 42 h, si tus datos no muestran registros: nadie se lo declara a sí mismo. Un tropiezo empieza una cuenta nueva de días seguidos, pero los acumulados se quedan.';

export const textoLimiteEnUnidades = (habito, n) => `${unidadDe(habito, n)} por semana`;

// ---------- Tu media semanal
// Las semanas completas (de lunes a domingo) anteriores a la actual, hasta 8, que empiezan el día del primer dato o después:
// antes de ese día la app no sabe qué pasó (principio 3). Con menos de 4, no se afirma nada.
export function mediaSemanal(registros, periodos, ahora) {
  const primero = primerDia(registros);
  if (primero === null) return { ok: false, semanas: 0, datos: false };
  const lunes = inicioDeSemana(ahora);
  const totales = [];
  for (let k = 1; k <= MAX_SEMANAS_MEDIA; k++) {
    const desde = inicioDeDia(lunes, -7 * k);
    if (desde < primero) break;
    totales.unshift(totalEntre(registros, periodos, desde, inicioDeDia(desde, 7)).total);
  }
  if (totales.length < MIN_SEMANAS_MEDIA) return { ok: false, semanas: totales.length, datos: true }; // «datos»: ya hay algún registro, aunque no una semana completa
  return { ok: true, semanas: totales.length, totales, media: totales.reduce((a, b) => a + b, 0) / totales.length, p25: percentil(totales, 0.25), p75: percentil(totales, 0.75) };
}

export function textoDeMedia(m) {
  if (!m.ok) return m.datos ? `Todavía hay pocas semanas completas para una media: hacen falta ${MIN_SEMANAS_MEDIA} (llevas ${m.semanas}). Este número es solo tuyo y lo puedes cambiar cuando quieras.` : 'Aún no hay historial: este número es solo tuyo y lo puedes cambiar cuando quieras.';
  const a = dec(m.p25);
  const b = dec(m.p75);
  return `Tu media de las ${m.semanas} semanas anteriores: ${dec(m.media)} por semana. Tu rango habitual: ${a === b ? a : `${a}–${b}`}.`;
}

export function textoSinFijar(intencion, m) {
  if (intencion === 'dejarlo') return 'Aún no has fijado un objetivo. Puedes elegir ya cuántos días confirmados seguidos quieres alcanzar; el número es solo tuyo.';
  if (m.ok) return `Tu media de las ${m.semanas} semanas anteriores: ${dec(m.media)} por semana. Puedes fijar un número a partir de ahí; es solo tuyo.`;
  if (m.datos) return `Todavía hay pocas semanas completas para una media: hacen falta ${MIN_SEMANAS_MEDIA} (llevas ${m.semanas}). Puedes fijar ya un número (es solo tuyo) o esperar unos días y verlo con tus datos.`;
  return 'Aún no hay historial, así que no hay una media de la que partir. Puedes fijar ya un número (es solo tuyo) o esperar unos días y verlo con tus datos.';
}

// «Esta semana»: «4», «4 + ≈2,5 est.» y «de 10».
export const textoDeSemana = (t, limite) => `${textoDeTotal(t)} de ${limite}`;
export const notaDeTuyas = (t) => (t.tuyas.n > 0 ? `Marcaste ${t.tuyas.n === 1 ? '1 periodo' : `${t.tuyas.n} periodos`} esta semana con tu cifra (${t.tuyas.cantidad}). No suma a esta cuenta: se compara en Espejo.` : '');

// ---------- Compromiso
export const PREMIOS = { sin: 'Sin autorrecompensa', cena: 'Una cena que me guste', salida: 'Una salida con alguien', algo: 'Algo que llevo tiempo queriendo', rato: 'Un rato solo para mí' };
export const SEMANAS_COMPROMISO = [1, 2, 4];
export const textoDePremio = (k) => (k === 'sin' || !PREMIOS[k] ? 'Sin autorrecompensa (es opcional)' : PREMIOS[k]);

export function condicionDeCompromiso({ intencion, limite, objetivo, semanas, habito }) {
  if (intencion === 'dejarlo') return `Llegar a ${objetivo} días confirmados`;
  return `No pasar de ${limite} ${unidadDe(habito, limite)}${semanas === 1 ? ' en la semana' : ` por semana, ${semanas} semanas seguidas`}`;
}

// Un compromiso se puede crear si hay algo que comprobar: un límite activo o un objetivo de días.
export const compromisoDisponible = (intencion, rumbo) => (intencion === 'dejarlo' ? !!rumbo.objetivo : hayLimite(intencion, rumbo) && !!rumbo.limite);

export const textoSinCompromiso = (intencion, rumbo) =>
  esOpcional(intencion) && !rumbo.limiteActivo
    ? 'Un compromiso comprueba una condición con tus datos y aquí todavía no hay ninguna. Pon antes un límite semanal (opcional) en «Mi rumbo ahora».'
    : 'Fija antes tu límite o tu objetivo para poder comprobarlo.';

// ---------- Revisión
const ETIQUETAS_REVISION = ['Hace 3 semanas', 'Hace 2 semanas', 'Hace 1 semana', 'Últimos 7 días'];

// Cuatro ventanas de 7 días hasta ahora (la más reciente, la última). Una ventana que empieza antes del primer dato no se conoce entera.
export function ventanasDeRevision(registros, periodos, ahora) {
  const primero = primerDia(registros);
  return [3, 2, 1, 0].map((i) => {
    const desde = mismaHoraHaceSemanas(ahora, i + 1);
    const hasta = i === 0 ? ahora + 1 : mismaHoraHaceSemanas(ahora, i);
    const conocida = primero !== null && inicioDeDia(desde) >= primero;
    const t = conocida ? totalEntre(registros, periodos, desde, hasta) : null;
    return { etiqueta: ETIQUETAS_REVISION[3 - i], desde, hasta, conocida, total: t ? t.total : null, texto: t ? textoDeTotal(t) : '—' };
  });
}

export function revision({ intencion, rumbo, habito, registros, periodos, ahora, dias }) {
  const limite = hayLimite(intencion, rumbo) ? rumbo.limite : null;
  const palabra = palabraDeLimite(intencion);
  const ventanas = ventanasDeRevision(registros, periodos, ahora);
  const conocidas = ventanas.filter((v) => v.conocida);
  const dentro = limite ? conocidas.filter((v) => v.total <= limite + 1e-9).length : 0;
  const base = { ventanas, conocidas: conocidas.length, dentro, palabra };
  if (limite) {
    const resumen = conocidas.length ? `Dentro de tu ${palabra}: ${dentro} de ${conocidas.length} semanas.` : 'Todavía no hay semanas que comparar.';
    let lectura;
    if (!conocidas.length) lectura = 'La primera revisión útil llega cuando tengas una semana de registros.';
    else if (dentro === conocidas.length && conocidas.length === 4) lectura = 'Las cuatro semanas quedaron dentro. Es información tuya, no un premio.';
    else if (dentro === conocidas.length) lectura = `${conocidas.length === 1 ? 'La semana que conoce la app quedó dentro.' : `Las ${conocidas.length} semanas que conoce la app quedaron dentro.`} Es información tuya, no un premio.`;
    else if (dentro === 0) lectura = 'Ninguna semana quedó dentro. Es un dato, no un veredicto: a veces el número era ambicioso y a veces la semana fue difícil. Ajustarlo o buscar apoyo son decisiones tuyas.';
    else lectura = 'Hubo semanas dentro y otras fuera: mira la tendencia, no una semana suelta.';
    const propone = !!rumbo.escalera && intencion === 'moderar' && conocidas.length === 4 && dentro === 4 && limite > 1;
    return {
      ...base,
      tipo: 'limite',
      cabecera: `Tus últimas 4 semanas frente a tu ${palabra} de ${limite}`,
      clave: `La raya negra marca tu ${palabra}. Incluye lo estimado por la app.`,
      resumen,
      lectura,
      limite,
      propuesta: propone ? { nuevo: limite - 1, texto: `Propuesta, según tus datos: bajar tu límite a ${limite - 1}. Tú decides.`, boton: `Bajar a ${limite - 1}` } : null,
      ofrecerApoyo: conocidas.length > 0 && dentro === 0,
      ajustar: `Ajustar mi ${palabra}`,
    };
  }
  if (intencion === 'dejarlo') {
    const d = dias || { seguidos: 0, acumulados: 0 };
    return {
      ...base,
      tipo: 'dias',
      cabecera: 'Tus días',
      resumen: `${d.seguidos} ${d.seguidos === 1 ? 'día confirmado' : 'días confirmados'}${rumbo.objetivo ? ` · objetivo ${rumbo.objetivo}` : ''} · acumulados ${d.acumulados}.`,
      lectura: 'Un tropiezo empieza una cuenta nueva de días seguidos, pero los acumulados se quedan. Es un dato para tus planes, no un veredicto.',
      ajustar: rumbo.objetivo ? 'Ajustar mi objetivo' : 'Fijar mi objetivo',
    };
  }
  if (intencion === 'entender') {
    const senales = senalesEnUnaFrase(registros, ahora);
    return { ...base, tipo: 'senales', cabecera: 'Tus señales', resumen: senales || 'Todavía no hay señales que mirar.', lectura: 'Tu pregunta de la semana está en Rumbo. Con varias respuestas se ve más.', ajustar: 'Poner un límite semanal (opcional)' };
  }
  const t = totalEntre(registros, periodos, inicioDeSemana(ahora), ahora + 1);
  const opcional = esOpcional(intencion);
  return {
    ...base,
    tipo: 'semana',
    cabecera: 'Tu semana',
    resumen: `Esta semana, hasta ahora: ${textoDeTotal(t)}.`,
    lectura: opcional ? 'Sin objetivo no hay nada que cumplir. Si quieres uno, puedes poner un límite semanal.' : `Aún no has fijado tu ${palabra}. Cuando lo fijes, aquí verás tus semanas frente a él.`,
    ajustar: opcional ? 'Poner un límite semanal (opcional)' : `Fijar mi ${palabra}`,
  };
}

// La frase de «Tus señales» de Espejo, sin repetir el texto: con menos de 7 días no se afirma nada.
function senalesEnUnaFrase(registros, ahora) {
  const primero = primerDia(registros);
  if (primero === null) return '';
  const dias = Math.floor((inicioDeDia(ahora) - primero) / 86400000);
  if (dias < 7) return '';
  const ref = { ok: true, dias };
  const h = porHora(registros, ref);
  const d = porDia(registros, ref);
  return [h.afirma ? h.texto : '', d.afirma ? d.texto.replace('Porcentaje de tus registros. ', '') : ''].filter(Boolean).join(' ');
}

// ---------- Mi porqué
export const PORQUE_IDEAS = [
  { id: 'dormir', texto: 'Dormir mejor' },
  { id: 'presente', texto: 'Estar presente con los míos' },
  { id: 'salud', texto: 'Cuidar mi salud' },
  { id: 'ahorrar', texto: 'Ahorrar' },
  { id: 'libre', texto: 'Sentirme libre' },
  { id: 'cabeza', texto: 'Tener la cabeza clara' },
];
export const MAX_PORQUE = 400;
export const MAX_DUDA = 140;
export const MAX_DUDAS = 10;

// «a», «a y b», «a, b y c» (con la primera letra en minúscula de cada idea).
export const unirEs = (lista) => (lista.length <= 1 ? lista.join('') : `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}`);
const minus = (t) => t.charAt(0).toLowerCase() + t.slice(1);

// Una idea se añade al texto con la forma de la maqueta («Quiero dormir mejor.»); si ya hay texto propio, se añade al final sin tocarlo.
export function anadirIdea(texto, idea) {
  const t = (texto || '').trim();
  const frase = minus(idea);
  if (!t) return `Quiero ${frase}.`;
  const cierre = /[.!?…]$/.test(t) ? '' : '.';
  return `${t}${cierre} Quiero ${frase}.`;
}

export const resumenDeDudas = (d) => {
  const a = d.cambiar.length;
  const b = d.seguir.length;
  return a + b === 0 ? 'Todavía vacía.' : `A favor de cambiar: ${a} · A favor de seguir igual: ${b}.`;
};

// ---------- Planes «Si pasa X, hago Y»
export const MAX_PLANES = 4;
const OFRECEN = {
  alcohol: ['Me ofrecen una copa', 'me ofrecen una copa'],
  tabaco: ['Me ofrecen un cigarrillo', 'me ofrecen un cigarrillo'],
  juego: ['Me proponen apostar', 'me proponen apostar'],
  otro: ['Me lo ofrecen', 'me lo ofrecen'],
};
const PROPIA = {
  alcohol: ['Pido algo sin alcohol', 'pido algo sin alcohol'],
  tabaco: ['Respiro hondo diez veces', 'respiro hondo diez veces'],
  juego: ['Cierro la app y salgo a la calle', 'cierro la app y salgo a la calle'],
  otro: ['Cambio de plan', 'cambio de plan y hago otra cosa'],
};

// Momentos fijos (los de tus señales se calculan aparte con momentosDeSenales). «solo con límite»: solo si hay un límite fijado.
export function momentosFijos(habito, hayLimiteFijado) {
  const [chip, frag] = OFRECEN[habito] || OFRECEN.otro;
  return [
    { k: 'ofrecen', chip, frag },
    { k: 'ganas', chip: 'Me entran ganas', frag: 'me entran ganas' },
    { k: 'tenso', chip: 'Estoy tenso o cansado', frag: 'estoy tenso o cansado' },
    ...(hayLimiteFijado ? [{ k: 'limite', chip: 'Llego a mi límite', frag: 'llego a mi límite de la semana' }] : []),
  ];
}

export function respuestasFijas(habito) {
  const [chip, frag] = PROPIA[habito] || PROPIA.otro;
  return [
    { k: 'caminar', chip: 'Salgo a caminar 10 minutos', frag: 'salgo a caminar 10 minutos' },
    { k: 'esperar', chip: 'Espero 15 minutos y bebo agua', frag: 'espero 15 minutos y bebo agua' },
    { k: 'escribir', chip: 'Escribo a mi persona de confianza', frag: 'escribo a mi persona de confianza' },
    { k: 'antojo', chip: 'Abro «Tengo un antojo ahora»', frag: 'abro «Tengo un antojo ahora»' },
    { k: 'propio', chip, frag },
  ];
}

const DIAS_FRASE = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const redondearMedia = (h) => Math.round(h * 2) / 2;
export const horaEnTexto = (h) => {
  const total = Math.round(h * 60);
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

// Momentos candidatos que salen de tus propias señales (las de Espejo): la hora en que más registras y el día de la semana que más reúne.
// Sin 7 días completos desde el primer dato no se proponen (como en Espejo).
export function momentosDeSenales(registros, ahora) {
  const primero = primerDia(registros);
  if (primero === null) return [];
  const dias = Math.floor((inicioDeDia(ahora) - primero) / 86400000);
  if (dias < 7) return [];
  const ref = { ok: true, dias };
  const salida = [];
  const h = porHora(registros, ref);
  if (h.afirma) {
    const horas = registros.map((r) => horaDelDia(r.ts)).filter((x) => h.picos.includes(Math.min(23, Math.floor(x))));
    const m = redondearMedia(mediana(horas));
    salida.push({ k: 'hora', chip: `Son las ${horaEnTexto(m)}`, frag: `son las ${horaEnTexto(m)}`, senal: true });
  }
  const d = porDia(registros, ref);
  // Con dos días empatados en el máximo no se propone ninguno: elegir uno sería arbitrario (saldría el primero de la semana).
  if (d.afirma && d.cuentas.filter((c) => c === Math.max(...d.cuentas)).length === 1) {
    const i = d.cuentas.indexOf(Math.max(...d.cuentas));
    const horasDelDia = registros.filter((r) => (new Date(r.ts).getDay() + 6) % 7 === i).map((r) => horaDelDia(r.ts));
    const m = mediana(horasDelDia);
    const parte = m >= 20 || m < 5 ? 'por la noche' : m >= 14 ? 'por la tarde' : 'por la mañana';
    const nombre = DIAS_FRASE[i];
    salida.push({ k: 'dia', chip: `Es ${nombre} ${parte}`, frag: `es ${nombre} ${parte}`, senal: true });
  }
  return salida;
}

export const textoDePlan = (p) => `Si ${p.cuando}, entonces ${p.entonces}.`;
export const textoDeSenalesParaPlanes = (momentos) => {
  const fr = momentos.filter((m) => m.senal).map((m) => m.frag);
  return fr.length ? `De tus señales en Espejo: ${unirEs(fr)}. Son momentos candidatos para un plan.` : '';
};

// ---------- Pregunta de la semana (solo Entender)
export const MOTIVOS = ['Cansancio', 'Aburrimiento', 'Compañía', 'Costumbre', 'Otra cosa'];

// Entre qué horas sueles registrar (percentiles 25 y 75 de tus horas, a la media hora) o null si hay menos de 7 días de datos.
export function preguntaDeLaSemana(registros, ahora) {
  const primero = primerDia(registros);
  const dias = primero === null ? 0 : Math.floor((inicioDeDia(ahora) - primero) / 86400000);
  if (dias < 7 || registros.length < 2) return 'Cuando haya unos días de registros, aquí aparecerá una pregunta sobre tus propios patrones.';
  const horas = registros.map((r) => horaDelDia(r.ts));
  const a = redondearMedia(percentil(horas, 0.25));
  const b = redondearMedia(percentil(horas, 0.75));
  const cuando = a === b ? `sobre las ${horaEnTexto(a)}` : `entre las ${horaEnTexto(a)} y las ${horaEnTexto(b)}`;
  return `Sueles registrar ${cuando}. ¿Qué suele pasar justo antes?`;
}
export const hayPregunta = (registros, ahora) => !preguntaDeLaSemana(registros, ahora).startsWith('Cuando haya');

export const claveDeSemana = (ts) => {
  const d = new Date(inicioDeSemana(ts));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---------- Mis dudas: frases de ejemplo de la maqueta para empezar (el usuario escribe las suyas; estas solo se añaden si él las toca)
export const DUDAS_IDEAS = {
  cambiar: ['Dormiría mejor', 'Estaría más presente con los míos', 'Cuidaría mi salud', 'Ahorraría dinero', 'Tendría la cabeza más clara', 'Me sentiría más libre'],
  seguir: ['Me relaja', 'Me ayuda a estar con gente', 'Es mi rato para mí', 'Es mi costumbre', 'Ahora no me apetece cambiar', 'Forma parte de celebrar'],
};

// ¿Ya está esa idea en el texto del porqué? Así tocar dos veces la misma idea no la repite.
export const tieneIdea = (texto, idea) => (texto || '').toLowerCase().includes(`quiero ${minus(idea)}.`.toLowerCase());

// «Última revisión: lunes 23 nov · seguir igual.» o, si aún no hay ninguna, lo dice.
export const SALIDAS_TEXTO = { igual: 'seguir igual', ajustar: 'ajustar', cambiar: 'cambiar de intención', apoyo: 'ver apoyo' };
export const textoDeUltimaRevision = (u) => (u ? `Última revisión: ${fechaMedia(u.ts)} · ${SALIDAS_TEXTO[u.salida]}.` : 'Todavía no has hecho ninguna revisión.');
