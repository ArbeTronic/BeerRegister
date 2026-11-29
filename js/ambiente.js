// Marea · ambiente del fondo (Yo → Mi pantalla). «Neutro» (de serie) deja el fondo como está. «Refleja» y «Acompaña» lo tiñen según la tendencia
// de las últimas semanas del propio usuario frente a su rango habitual (el mismo de Espejo): sin umbrales ajenos (principio 4).
// Solo se ve en Hoy. La aguja y el arco del indicador llevan su color en los tres modos. Sin promesas sobre el efecto del color
// («la investigación sobre el color y el funcionamiento psicológico es todavía incipiente», Elliot, 2015).
// Los colores y los textos son los de la maqueta; la regla de «peor / estable / mejor» no estaba cerrada y es mía (ver el documento de decisiones).
import { PUNTOS_BASE, modeloDe } from './espejo.js';

export const AMBIENTES = { neutro: 'Neutro', refleja: 'Refleja', acompana: 'Acompaña' };
export const AMBIENTE_INICIAL = 'neutro';
export const ambienteValido = (id) => (Object.hasOwn(AMBIENTES, id) ? id : AMBIENTE_INICIAL);

export const FONDO_NEUTRO = '#F7F2E9';
const FONDOS = {
  refleja: { peor: '#F8E7DD', estable: FONDO_NEUTRO, mejor: '#E5F0E7' },
  acompana: { peor: '#E2EDF1', estable: FONDO_NEUTRO, mejor: '#FFF0D2' },
};

const TEXTOS = {
  neutro: 'Neutro (por defecto): el fondo no cambia. La aguja y el arco sí llevan color.',
  refleja: {
    peor: 'Refleja: el fondo se tiñe de un tono cálido y suave. Es un barómetro, no un castigo.',
    estable: 'Refleja: fondo neutro. Nada que señalar.',
    mejor: 'Refleja: el fondo se aclara hacia un verde apagado. Informa, no premia.',
  },
  acompana: {
    peor: 'Acompaña: el fondo se vuelve fresco y sereno para bajar la tensión justo cuando más falta hace.',
    estable: 'Acompaña: fondo neutro.',
    mejor: 'Acompaña: el fondo se calienta con una luz suave. Sin confeti.',
  },
};
export const TEXTO_SIN_DATOS = 'Sin datos todavía: el fondo se queda neutro.';
export const TEXTO_NOTA = 'Es solo ambiente, sin promesas: la investigación sobre el color y el funcionamiento psicológico es todavía incipiente (Elliot, 2015). El color de fondo se ve en Hoy.';

// Con cuántas semanas anteriores completas hay un «rango habitual» del que fiarse (la misma regla de «unas 4 ventanas comparables» de la estimación).
export const MIN_SEMANAS_BASE = 4;

// 'peor' (más que tu rango habitual), 'estable' (dentro) o 'mejor' (menos), o null si todavía no hay con qué comparar.
// Compara lo reciente de «Todo» en Espejo (la media por semana de las últimas semanas, con lo estimado) con el rango (percentiles 25 y 75) de las 8 semanas anteriores.
export function estadoDeAmbiente({ registros, periodos, ahora, habito }) {
  const modelo = modeloDe('todo', { registros, periodos, ahora, habito });
  const rango = modelo.grafica.rango;
  const valor = modelo.lectura.valor;
  const semanasBase = modelo.grafica.puntos.slice(0, PUNTOS_BASE).filter((p) => p.v !== null).length;
  if (!rango || !Number.isFinite(valor) || semanasBase < MIN_SEMANAS_BASE) return null;
  if (valor > rango[1]) return 'peor';
  if (valor < rango[0]) return 'mejor';
  return 'estable';
}

export function fondoDeAmbiente(ambiente, estado) {
  const a = ambienteValido(ambiente);
  if (a === AMBIENTE_INICIAL || !estado) return FONDO_NEUTRO;
  return FONDOS[a][estado] || FONDO_NEUTRO;
}

export function textoDeAmbiente(ambiente, estado) {
  const a = ambienteValido(ambiente);
  if (a === AMBIENTE_INICIAL) return TEXTOS.neutro;
  if (!estado) return TEXTO_SIN_DATOS;
  return TEXTOS[a][estado] || TEXTO_SIN_DATOS;
}
