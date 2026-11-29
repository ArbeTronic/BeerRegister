// Marea · datos de Rumbo. Una ficha por hábito, en la clave «marea_rumbo_v1», con las mismas reglas que el resto de la capa de datos
// (js/datos.js): lo que no se puede leer se conserva aparte y lo que no se entiende se deja como está. Nada se limpia solo.
// Aquí solo está lo que el usuario escribe o elige: el límite, el objetivo, su porqué, sus planes... Lo que calcula la app con sus
// registros (medias, días confirmados, estados) no se guarda: se calcula de nuevo cada vez (js/rumbo.js y js/dias.js).
import { CLAVES, escribirClave, leerAjustes, leerObjeto, nuevoId, resultado } from './datos.js';
import { LIMITE_MAXIMO, MAX_DUDA, MAX_DUDAS, MAX_PLANES, MAX_PORQUE, MOTIVOS, OBJETIVOS_DIAS, claveDeSemana } from './rumbo.js';
import { PREMIOS, SEMANAS_COMPROMISO } from './rumbo.js';

export const SALIDAS_REVISION = ['igual', 'ajustar', 'cambiar', 'apoyo'];

export const RUMBO_INICIAL = {
  porque: '',
  recordar: true, // enseñar el porqué en «Tengo un antojo ahora» y tras un tropiezo
  dudas: { cambiar: [], seguir: [] },
  limite: null, // entero de 1 a 99, o null si no está fijado
  limiteActivo: false, // en Observar y Entender el límite es opcional: solo cuenta si se activa
  escalera: false, // «Proponerme bajar poco a poco» (solo Moderar)
  objetivo: null, // 7, 14, 30, 60 o 90 días confirmados seguidos (Dejarlo)
  objetivoDesde: null, // cuándo se fijó: desde ahí la app es el espejo de esos días
  planes: [], // { id, cuando, entonces, origen: 'senales' | 'propio' } (máximo 4)
  compromiso: null, // { desde, semanas: 1 | 2 | 4, premio }
  respuestas: [], // { id, semana: 'AAAA-MM-DD' (lunes), motivo, ts }: la pregunta de la semana (Entender)
  ultimaRevision: null, // { ts, salida }
};

// ---------- Lectura
const esTexto = (v) => typeof v === 'string';
const esEntero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const frases = (v) => (Array.isArray(v) ? v.filter((x) => esTexto(x) && x.trim()).map((x) => x.trim().slice(0, MAX_DUDA)).slice(0, MAX_DUDAS) : []);

function normalizar(x) {
  const r = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const compromiso = r.compromiso && typeof r.compromiso === 'object' && Number.isFinite(r.compromiso.desde) && SEMANAS_COMPROMISO.includes(r.compromiso.semanas)
    ? { desde: r.compromiso.desde, semanas: r.compromiso.semanas, premio: Object.hasOwn(PREMIOS, r.compromiso.premio) ? r.compromiso.premio : 'sin' }
    : null;
  return {
    porque: esTexto(r.porque) ? r.porque.slice(0, MAX_PORQUE) : '',
    recordar: typeof r.recordar === 'boolean' ? r.recordar : true,
    dudas: { cambiar: frases(r.dudas && r.dudas.cambiar), seguir: frases(r.dudas && r.dudas.seguir) },
    limite: esEntero(r.limite, 1, LIMITE_MAXIMO) ? r.limite : null,
    limiteActivo: r.limiteActivo === true,
    escalera: r.escalera === true,
    objetivo: OBJETIVOS_DIAS.includes(r.objetivo) ? r.objetivo : null,
    objetivoDesde: Number.isFinite(r.objetivoDesde) ? r.objetivoDesde : null,
    planes: (Array.isArray(r.planes) ? r.planes : []).filter((p) => p && esTexto(p.id) && esTexto(p.cuando) && esTexto(p.entonces)).map((p) => ({ id: p.id, cuando: p.cuando, entonces: p.entonces, origen: p.origen === 'senales' ? 'senales' : 'propio' })).slice(0, MAX_PLANES),
    compromiso,
    respuestas: (Array.isArray(r.respuestas) ? r.respuestas : []).filter((a) => a && esTexto(a.id) && esTexto(a.semana) && MOTIVOS.includes(a.motivo) && Number.isFinite(a.ts)),
    ultimaRevision: r.ultimaRevision && Number.isFinite(r.ultimaRevision.ts) && SALIDAS_REVISION.includes(r.ultimaRevision.salida) ? { ts: r.ultimaRevision.ts, salida: r.ultimaRevision.salida } : null,
  };
}

const habitoDe = (h) => h || leerAjustes().habito;
export const leerRumbo = (habito) => normalizar(leerObjeto(CLAVES.rumbo)[habitoDe(habito)]);

// Se parte siempre de lo guardado tal cual: lo que esta versión no entiende (campos de otra versión) se conserva.
function cambiar(habito, hacer) {
  const h = habitoDe(habito);
  const todo = leerObjeto(CLAVES.rumbo);
  const actual = normalizar(todo[h]);
  const parcial = hacer(actual);
  todo[h] = { ...(todo[h] && typeof todo[h] === 'object' && !Array.isArray(todo[h]) ? todo[h] : {}), ...parcial };
  return resultado(escribirClave(CLAVES.rumbo, todo));
}

// ---------- Porqué y dudas
export const ponerPorque = (habito, texto) => cambiar(habito, () => ({ porque: String(texto ?? '').trim().slice(0, MAX_PORQUE) }));
export const ponerRecordar = (habito, valor) => cambiar(habito, () => ({ recordar: !!valor }));
export const ponerDudas = (habito, dudas) => cambiar(habito, () => ({ dudas: { cambiar: frases(dudas.cambiar), seguir: frases(dudas.seguir) } }));

// ---------- Límite y objetivo
// Si cambia el límite o el objetivo, el compromiso vuelve a empezar (lo dice la maqueta): su «desde» pasa a ser ahora.
const reiniciado = (c, ahora) => (c ? { ...c, desde: ahora } : c);

export function fijarLimite(habito, n, ahora = Date.now()) {
  if (!esEntero(n, 1, LIMITE_MAXIMO)) throw new RangeError(`El límite tiene que ser un entero de 1 a ${LIMITE_MAXIMO}`);
  return cambiar(habito, (r) => ({ limite: n, limiteActivo: true, ...(r.limite !== n ? { compromiso: reiniciado(r.compromiso, ahora) } : {}) }));
}

// «Quitar el límite» (Observar y Entender): se desactiva, no se borra el número ni nada de lo registrado.
export const quitarLimite = (habito) => cambiar(habito, () => ({ limiteActivo: false }));
export const ponerEscalera = (habito, valor) => cambiar(habito, () => ({ escalera: !!valor }));

export function fijarObjetivo(habito, dias, ahora = Date.now()) {
  if (!OBJETIVOS_DIAS.includes(dias)) throw new RangeError('El objetivo tiene que ser ' + OBJETIVOS_DIAS.join(', ') + ' días');
  return cambiar(habito, (r) => ({ objetivo: dias, objetivoDesde: r.objetivoDesde === null ? ahora : r.objetivoDesde, ...(r.objetivo !== dias ? { compromiso: reiniciado(r.compromiso, ahora) } : {}) }));
}

// ---------- Planes
export function agregarPlan(habito, { cuando, entonces, origen = 'propio' }) {
  const c = String(cuando ?? '').trim();
  const e = String(entonces ?? '').trim();
  if (!c || !e) throw new RangeError('Un plan lleva un «si» y un «entonces»');
  let id = null;
  const r = cambiar(habito, (ficha) => {
    if (ficha.planes.length >= MAX_PLANES) return {};
    id = nuevoId();
    return { planes: [...ficha.planes, { id, cuando: c, entonces: e, origen: origen === 'senales' ? 'senales' : 'propio' }] };
  });
  return id === null ? { ok: false, motivo: 'lleno' } : { ...r, id };
}

export const quitarPlan = (habito, id) => cambiar(habito, (r) => ({ planes: r.planes.filter((p) => p.id !== id) }));

// ---------- Compromiso
export function guardarCompromiso(habito, { semanas, premio }, ahora = Date.now()) {
  if (!SEMANAS_COMPROMISO.includes(semanas)) throw new RangeError('Un compromiso dura 1, 2 o 4 semanas');
  if (!Object.hasOwn(PREMIOS, premio)) throw new RangeError('Autorrecompensa desconocida: ' + premio);
  return cambiar(habito, (r) => ({ compromiso: { desde: r.compromiso ? r.compromiso.desde : ahora, semanas, premio } }));
}
export const quitarCompromiso = (habito) => cambiar(habito, () => ({ compromiso: null }));

// ---------- Pregunta de la semana y revisión
// Una respuesta por semana (de lunes a domingo): si se contesta otra vez, sustituye a la de esa semana (es lo que tú dices ahora).
export function anotarMotivo(habito, motivo, ahora = Date.now()) {
  if (!MOTIVOS.includes(motivo)) throw new RangeError('Motivo desconocido: ' + motivo);
  const semana = claveDeSemana(ahora);
  return cambiar(habito, (r) => ({ respuestas: [...r.respuestas.filter((a) => a.semana !== semana), { id: nuevoId(), semana, motivo, ts: ahora }] }));
}

export function anotarRevision(habito, salida, ahora = Date.now()) {
  if (!SALIDAS_REVISION.includes(salida)) throw new RangeError('Salida de la revisión desconocida: ' + salida);
  return cambiar(habito, () => ({ ultimaRevision: { ts: ahora, salida } }));
}
