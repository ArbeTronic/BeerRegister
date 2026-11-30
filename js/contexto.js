// Marea · franja de contexto de Hoy y Espejo: una tarjeta pequeña con UN dato propio que depende de la intención (la «franja» de la maqueta).
// Lo que llevas esta semana frente a tu límite o tu tope, tus días confirmados frente a tu objetivo, o a qué hora sueles empezar.
// Todo sale de los datos y de los números del propio usuario (principio 4): la app no pone ninguna cifra ni objetivo por su cuenta.
// Funciones puras, como dias.js y rumbo.js. franjaDeContexto devuelve null (sin franja) o { clave, etiqueta, valor, sub, barra };
// «barra» es un porcentaje de 0 a 100 o null si esa franja no lleva barra.
import { diasConfirmados, textoDeTotal, totalDeLaSemana } from './dias.js';
import { dec, percentil } from './espejo.js';
import { inicioDeDia } from './periodos.js';
import { horaDelDia, sesiones, ventanaDeSueno } from './ritmo.js';
import { hayLimite, horaEnTexto, mediaSemanal, textoDeSemana } from './rumbo.js';

export const SUB_SIN_FIJAR = 'Se fija en Rumbo cuando quieras';
export const SUB_PATRON = 'cuando sueles empezar';
export const SUB_PATRON_EN_CAMINO = 'Aparecen tras unos días de registros';
export const SUB_MEDIA_EN_CAMINO = 'Se calcula con tus primeros registros';
const INCLUYE = ' · incluye lo estimado';

// ---------- Patrón reciente
// Las sesiones (cada noche o racha) que han empezado en las últimas 8 semanas; con menos de 3 no hay patrón que enseñar.
export const SEMANAS_DE_PATRON = 8;
export const MIN_SESIONES_PATRON = 3;
const DIA_MS = 86400000;

// La hora de empezar se mide en un día que empieza donde duerme quien registra (a media ventana de sueño), como en Hoy («Cuándo empezaste»):
// las 23:50 y las 00:10 quedan a 20 minutos y no a casi 24 horas.
const enSuDia = (ts, corte) => (((horaDelDia(ts) - corte) % 24) + 24) % 24;

// «20:30–21:30»: la mitad central (percentiles 25 y 75) de las horas de empezar, abierta a la media hora más cercana por cada lado.
// Devuelve null si aún no hay patrón.
export function patronReciente(registros, ahora) {
  const desde = inicioDeDia(ahora) - SEMANAS_DE_PATRON * 7 * DIA_MS;
  const recientes = sesiones(registros).filter((s) => s[0].ts >= desde && s[0].ts <= ahora);
  if (recientes.length < MIN_SESIONES_PATRON) return null;
  const ventana = ventanaDeSueno(registros);
  const corte = (ventana.horaInicio + ventana.duracionH / 2) % 24;
  const horas = recientes.map((s) => enSuDia(s[0].ts, corte));
  const bajo = Math.floor(percentil(horas, 0.25) * 2) / 2;
  let alto = Math.ceil(percentil(horas, 0.75) * 2) / 2;
  if (alto <= bajo) alto = bajo + 0.5; // al menos media hora de ancho
  return { sesiones: recientes.length, texto: `${horaEnTexto((bajo + corte) % 24)}–${horaEnTexto((alto + corte) % 24)}` };
}

// ---------- La franja
const franja = (clave, etiqueta, valor, sub, barra = null) => ({ clave, etiqueta, valor, sub, barra });
const porcentaje = (parte, todo) => Math.max(0, Math.min(100, (parte / todo) * 100));

// «Esta semana» frente a un límite (Moderar; Observar y Entender si el usuario ha puesto un límite opcional).
function franjaDeLimite(t, limite) {
  const estima = t.hay && t.estimado > 0;
  return franja('limite', 'Esta semana', textoDeSemana(t, limite), 'tu límite semanal' + (estima ? INCLUYE : ''), porcentaje(t.total, limite));
}

// {intencion, rumbo (leerRumbo), registros, periodos, ahora}. Con el hábito activo: los registros y los periodos que se pasan son los suyos.
export function franjaDeContexto({ intencion, rumbo, registros, periodos, ahora }) {
  const hayDatos = registros.length > 0;
  const limite = hayLimite(intencion, rumbo) && rumbo.limite ? rumbo.limite : null;
  const semana = () => totalDeLaSemana(registros, periodos, ahora);

  if (intencion === 'dejarlo') {
    const d = diasConfirmados(registros, ahora, { desde: rumbo.objetivoDesde, periodos });
    if (rumbo.objetivo) return franja('dias', 'Días confirmados', String(d.seguidos), `objetivo: ${rumbo.objetivo} · acumulados: ${d.acumulados}`, porcentaje(d.seguidos, rumbo.objetivo));
    if (!hayDatos) return franja('objetivo-sin-fijar', 'Objetivo de días', 'Sin fijar', SUB_SIN_FIJAR, 0);
    return franja('dias', 'Días confirmados', String(d.seguidos), `acumulados: ${d.acumulados} · objetivo sin fijar`);
  }

  if (intencion === 'moderar') return limite ? franjaDeLimite(semana(), limite) : franja('limite-sin-fijar', 'Límite semanal', 'Sin fijar', SUB_SIN_FIJAR, 0);

  if (intencion === 'mantenerme') {
    const t = semana();
    if (!hayDatos) return limite ? franja('tope', 'Esta semana', textoDeSemana(t, limite), 'tu tope semanal', 0) : franja('media-en-camino', 'Tu media', 'En camino', SUB_MEDIA_EN_CAMINO);
    const m = mediaSemanal(registros, periodos, ahora);
    const partes = [m.ok ? `tu media es ${dec(m.media)}` : null, limite ? `tu tope: ${limite}` : 'tope sin fijar'].filter(Boolean);
    return franja('media', 'Esta semana', textoDeTotal(t), partes.join(' · ') + (t.hay && t.estimado > 0 ? INCLUYE : ''));
  }

  // Observar y Entender: con un límite opcional puesto, la franja es la del límite; si no, Entender enseña su patrón y Observar nada.
  if (limite) return franjaDeLimite(semana(), limite);
  if (intencion === 'entender') {
    const p = patronReciente(registros, ahora);
    return p ? franja('patron', 'Patrón reciente', p.texto, SUB_PATRON) : franja('patron-en-camino', 'Patrón reciente', 'En camino', SUB_PATRON_EN_CAMINO);
  }
  return null;
}
