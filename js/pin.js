// Marea · bloqueo con PIN (datos). El PIN se guarda solo en este móvil, en «marea_pin_v1», como una huella con sal (PBKDF2-SHA256 de WebCrypto),
// nunca en claro. No cifra nada: es un candado para la pantalla, para que nadie abra la app por curiosidad; quien sepa usar las herramientas del navegador
// lo salta, y las hojas de Yo lo dicen así. Sin límite de intentos ni esperas: con 4 cifras no pararía a nadie que sepa, y el propio usuario podría
// quedarse fuera de sus datos. Si el PIN se olvida, la única salida es borrar los datos de este móvil y recuperar una copia (principio 3: nada se borra solo).
import { CLAVES, almacen, escribirClave, leerObjeto } from './datos.js';

export const CIFRAS = 4;
export const ITERACIONES = 100000;
const ALGORITMO = 'PBKDF2-SHA256';
const FORMATO = 1;
const BYTES_SAL = 16;
const BYTES_HUELLA = 32;
// Un registro con más vueltas que esto no se ha escrito aquí: comprobarlo colgaría la app durante minutos.
const ITERACIONES_MAX = 2000000;

export const esPinValido = (pin) => typeof pin === 'string' && /^[0-9]{4}$/.test(pin);

const aHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const deHex = (texto) => Uint8Array.from(texto.match(/../g) || [], (h) => parseInt(h, 16));
const cripto = () => (globalThis.crypto && globalThis.crypto.subtle && globalThis.crypto.getRandomValues ? globalThis.crypto : null);

// Lo guardado solo vale si tiene exactamente la forma que escribe crearPin. Cualquier otra cosa se trata como «no hay PIN» y no se toca.
export function registroValido(r) {
  return (
    !!r &&
    typeof r === 'object' &&
    r.v === FORMATO &&
    r.alg === ALGORITMO &&
    Number.isInteger(r.it) &&
    r.it >= 1000 &&
    r.it <= ITERACIONES_MAX &&
    typeof r.sal === 'string' &&
    /^[0-9a-f]{32}$/.test(r.sal) &&
    typeof r.huella === 'string' &&
    /^[0-9a-f]{64}$/.test(r.huella)
  );
}

export const hayPin = () => registroValido(leerObjeto(CLAVES.pin));

async function derivar(c, pin, sal, iteraciones) {
  const base = await c.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await c.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones }, base, BYTES_HUELLA * 8));
}

// Comparación sin atajos: tarda lo mismo acierte en la primera cifra o en la última.
function iguales(a, b) {
  if (a.length !== b.length) return false;
  let resta = 0;
  for (let i = 0; i < a.length; i++) resta |= a[i] ^ b[i];
  return resta === 0;
}

// Crea (o sustituye) el PIN. {ok:true}, o {ok:false, motivo: 'formato' | 'sin-cripto' | 'no-guardado'}.
export async function crearPin(pin) {
  if (!esPinValido(pin)) return { ok: false, motivo: 'formato' };
  const c = cripto();
  if (!c) return { ok: false, motivo: 'sin-cripto' };
  const sal = c.getRandomValues(new Uint8Array(BYTES_SAL));
  const huella = await derivar(c, pin, sal, ITERACIONES);
  const guardado = escribirClave(CLAVES.pin, { v: FORMATO, alg: ALGORITMO, it: ITERACIONES, sal: aHex(sal), huella: aHex(huella) });
  return guardado ? { ok: true } : { ok: false, motivo: 'no-guardado' };
}

// ¿Es ese el PIN? {ok:true}, o {ok:false, motivo: 'sin-pin' | 'formato' | 'sin-cripto' | 'incorrecto'}.
export async function comprobarPin(pin) {
  const r = leerObjeto(CLAVES.pin);
  if (!registroValido(r)) return { ok: false, motivo: 'sin-pin' };
  if (!esPinValido(pin)) return { ok: false, motivo: 'formato' };
  const c = cripto();
  if (!c) return { ok: false, motivo: 'sin-cripto' };
  const huella = await derivar(c, pin, deHex(r.sal), r.it);
  return iguales(huella, deHex(r.huella)) ? { ok: true } : { ok: false, motivo: 'incorrecto' };
}

// Quita el PIN. No pide el PIN: eso lo hace quien llama (la hoja «Quitar el PIN»). {ok:true}, o {ok:false, motivo:'no-guardado'}.
export function quitarPin() {
  const a = almacen();
  if (!a) return { ok: false, motivo: 'no-guardado' };
  try {
    a.removeItem(CLAVES.pin);
    return { ok: true };
  } catch {
    return { ok: false, motivo: 'no-guardado' };
  }
}
