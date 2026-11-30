// Marea · datos del chequeo de la mañana, en la clave «marea_chequeos_v1»: cómo has dormido y cómo te levantas, una vez al día como mucho.
// Es opcional (se enciende en Yo), sin avisos ni notificaciones: la tarjeta aparece en Hoy, por la mañana, si no lo has hecho ni has pulsado
// «Ahora no» ese día. Todo es opcional dentro del chequeo: se puede guardar solo una de las dos respuestas.
import { CLAVES, escribirClave, leerLista, nuevoId, resultado } from './datos.js';
import { fechaIso } from './tiempo.js';

export const SUENO = { bien: 'Bien', regular: 'Regular', mal: 'Mal' };
export const DESPERTAR = { bien: 'Bien', normal: 'Normal', tenso: 'Tenso', mal: 'Mal' };

// «Por la mañana»: de las 5 h a las 13 h, hora local. (Propuesta mía, por validar.)
export const MANANA_DESDE = 5;
export const MANANA_HASTA = 13;
export const esPorLaManana = (ts) => {
  const h = new Date(ts).getHours();
  return h >= MANANA_DESDE && h < MANANA_HASTA;
};

const esChequeo = (c) => !!c && typeof c === 'object' && typeof c.id === 'string' && typeof c.dia === 'string' && Number.isFinite(c.ts);

export function leerChequeos() {
  return leerLista(CLAVES.chequeos)
    .filter(esChequeo)
    .map((c) => ({ id: c.id, dia: c.dia, ts: c.ts, sueno: Object.hasOwn(SUENO, c.sueno) ? c.sueno : null, despertar: Object.hasOwn(DESPERTAR, c.despertar) ? c.despertar : null }))
    .sort((a, b) => a.ts - b.ts);
}

export const chequeoDe = (dia) => leerChequeos().find((c) => c.dia === dia) || null;

// Guarda el chequeo de hoy (si ya había uno de ese día, lo sustituye: es lo que dices ahora). Sin ninguna respuesta no se guarda nada.
export function guardarChequeo({ sueno = null, despertar = null, ts = Date.now() } = {}) {
  if (sueno !== null && !Object.hasOwn(SUENO, sueno)) throw new RangeError('Sueño desconocido: ' + sueno);
  if (despertar !== null && !Object.hasOwn(DESPERTAR, despertar)) throw new RangeError('Cómo te levantas, desconocido: ' + despertar);
  if (sueno === null && despertar === null) return { ok: false, motivo: 'vacio' };
  const dia = fechaIso(ts);
  const lista = leerLista(CLAVES.chequeos).filter((c) => !(esChequeo(c) && c.dia === dia));
  const nuevo = { id: nuevoId(), dia, ts, sueno, despertar };
  lista.push(nuevo);
  return resultado(escribirClave(CLAVES.chequeos, lista), { chequeo: nuevo });
}

export function quitarChequeo(id) {
  const lista = leerLista(CLAVES.chequeos);
  const resto = lista.filter((c) => !(c && c.id === id));
  if (resto.length === lista.length) return { ok: false, motivo: 'no-existe' };
  return resultado(escribirClave(CLAVES.chequeos, resto));
}

// ¿Se enseña la tarjeta en Hoy? Con el chequeo encendido, por la mañana, sin chequeo de hoy y sin «Ahora no» de hoy.
// Solo un «true» de verdad lo enciende, igual que el interruptor de Yo: un valor raro guardado no puede dejar la tarjeta saliendo con el interruptor apagado.
export const tocaElChequeo = ({ ahora, ajustes, chequeos }) => ajustes.chequeo === true && esPorLaManana(ahora) && ajustes.chequeoDescartado !== fechaIso(ahora) && !chequeos.some((c) => c.dia === fechaIso(ahora));
