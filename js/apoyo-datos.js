// Marea · datos de Apoyo, en la clave «marea_apoyo_v1»: personas de confianza (hasta tres), «Mis antojos», la espera en curso y qué entra
// en el resumen para compartir. Todo vive solo en el dispositivo (principio 6). La app nunca llama ni escribe por su cuenta: aquí solo se
// guarda a quién y qué mensaje; abrir el teléfono o los mensajes lo decide el usuario en ese momento.
// La espera de un antojo se guarda con su hora de fin, no con un contador: sigue corriendo con la app cerrada, sin avisos ni notificaciones,
// y al volver a abrirla se mira la hora (como pide el principio 6).
import { CLAVES, escribirClave, leerAjustes, leerObjeto, nuevoId, resultado } from './datos.js';

export const MAX_PERSONAS = 3;
export const DURACIONES_ESPERA = [5, 10, 15];
export const MAX_MENSAJE = 200;
export const MAX_NOMBRE = 60;
export const MAX_METODOS = 12; // por hábito
export const MAX_METODO = 60; // letras de un método

// «Mis métodos»: cosas que el usuario hace mientras espera un antojo. Son ideas, no tratamientos: no prometen que funcionen (principio 7). Cada
// uno elige las suyas; estos ejemplos solo se añaden si el usuario los toca, y los puede cambiar o quitar.
export const METODO_RESPIRAR = 'Respirar con el círculo';
export const EJEMPLOS_METODOS = {
  alcohol: ['Beber un vaso de agua', 'Salir a caminar diez minutos', 'Cambiar de sitio o de habitación', 'Ducharme', 'Hacer algo con las manos (cocinar, ordenar)', 'Escribir qué siento', 'Escribir o llamar a alguien de confianza'],
  tabaco: ['Beber un vaso de agua', 'Salir a caminar diez minutos', 'Masticar chicle sin azúcar', 'Cambiar de sitio o de habitación', 'Hacer algo con las manos', 'Escribir qué siento', 'Escribir o llamar a alguien de confianza'],
  juego: ['Dejar el móvil en otra habitación', 'Salir a caminar diez minutos', 'Cerrar las aplicaciones de juego', 'Hacer algo con las manos', 'Escribir qué siento', 'Escribir o llamar a alguien de confianza'],
  otro: ['Beber un vaso de agua', 'Salir a caminar diez minutos', 'Cambiar de sitio o de habitación', 'Hacer algo con las manos', 'Escribir qué siento', 'Escribir o llamar a alguien de confianza'],
};

// Mensajes de ejemplo (de la maqueta): el usuario los puede cambiar o escribir los suyos.
export const MENSAJES_EJEMPLO = {
  a: 'Estoy con un antojo. ¿Puedes hablar conmigo un rato?',
  b: 'Hoy me está costando. ¿Me haces compañía?',
  c: 'Necesito hablar. ¿Me llamas cuando puedas?',
};

export const COMO = { fin: 'Terminó el tiempo que elegí.', parada: 'La paré antes de que terminara.', registro: 'Después lo registré.' };
export const INTENSIDADES = { suave: 'Más suave', igual: 'Igual', fuerte: 'Más fuerte' };

export const RESUMEN_INICIAL = { reg: true, sen: false, rum: false, por: false };

const esTexto = (v) => typeof v === 'string';
// El texto de un método: sin espacios de más y de hasta MAX_METODO letras; «null» si no hay nada.
const textoDeMetodo = (v) => (esTexto(v) && v.trim() ? v.trim().slice(0, MAX_METODO) : null);

// «+34 600 11 22 33» → «+34600112233». Solo cifras y un «+» al principio: es lo que entienden tel: y sms:.
export function limpiarTelefono(texto) {
  const t = String(texto ?? '').trim();
  const mas = t.startsWith('+') ? '+' : '';
  return mas + t.replace(/\D/g, '');
}
export const telefonoValido = (tel) => /^\+?\d{6,15}$/.test(tel);

function normalizar(x) {
  const r = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const resumen = { ...RESUMEN_INICIAL };
  if (r.resumen && typeof r.resumen === 'object') for (const k of Object.keys(RESUMEN_INICIAL)) if (typeof r.resumen[k] === 'boolean') resumen[k] = r.resumen[k];
  return {
    personas: (Array.isArray(r.personas) ? r.personas : [])
      .filter((p) => p && esTexto(p.id) && esTexto(p.nombre) && p.nombre.trim() && esTexto(p.telefono))
      .map((p) => ({ id: p.id, nombre: p.nombre.slice(0, MAX_NOMBRE), telefono: p.telefono, mensaje: esTexto(p.mensaje) && p.mensaje.trim() ? p.mensaje.slice(0, MAX_MENSAJE) : MENSAJES_EJEMPLO.a }))
      .slice(0, MAX_PERSONAS),
    antojos: (Array.isArray(r.antojos) ? r.antojos : [])
      .filter((a) => a && esTexto(a.id) && esTexto(a.habito) && Number.isFinite(a.ts) && Number.isInteger(a.minutos) && a.minutos >= 0 && Object.hasOwn(COMO, a.como))
      .map((a) => ({ id: a.id, habito: a.habito, ts: a.ts, minutos: a.minutos, como: a.como, intensidad: Object.hasOwn(INTENSIDADES, a.intensidad) ? a.intensidad : null, metodo: textoDeMetodo(a.metodo) }))
      .sort((a, b) => b.ts - a.ts),
    metodos: (Array.isArray(r.metodos) ? r.metodos : []).filter((m) => m && esTexto(m.id) && esTexto(m.habito) && textoDeMetodo(m.nombre)).map((m) => ({ id: m.id, habito: m.habito, nombre: textoDeMetodo(m.nombre) })),
    espera:
      r.espera && typeof r.espera === 'object' && Number.isFinite(r.espera.inicio) && Number.isFinite(r.espera.fin) && DURACIONES_ESPERA.includes(r.espera.minutos)
        ? { inicio: r.espera.inicio, fin: r.espera.fin, minutos: r.espera.minutos, habito: esTexto(r.espera.habito) ? r.espera.habito : 'alcohol', intensidad: Object.hasOwn(INTENSIDADES, r.espera.intensidad) ? r.espera.intensidad : null, registrada: r.espera.registrada === true, metodo: textoDeMetodo(r.espera.metodo) }
        : null,
    resumen,
  };
}

export const leerApoyo = () => normalizar(leerObjeto(CLAVES.apoyo));

// Se parte siempre de lo guardado tal cual: lo que esta versión no entiende se conserva.
function cambiar(hacer) {
  const crudo = leerObjeto(CLAVES.apoyo);
  const parcial = hacer(normalizar(crudo));
  return resultado(escribirClave(CLAVES.apoyo, { ...crudo, ...parcial }));
}

// ---------- Personas de confianza
// Con «id» se cambia una persona; sin él se añade (hasta tres). El número y el nombre los da el usuario: la app no lee tus contactos por su cuenta.
export function guardarPersona({ id, nombre, telefono, mensaje }) {
  const n = String(nombre ?? '').trim().slice(0, MAX_NOMBRE);
  const tel = limpiarTelefono(telefono);
  if (!n) throw new RangeError('Falta el nombre de la persona');
  if (!telefonoValido(tel)) throw new RangeError('El teléfono no es válido');
  const m = String(mensaje ?? '').trim().slice(0, MAX_MENSAJE) || MENSAJES_EJEMPLO.a;
  let guardada = null;
  const r = cambiar((a) => {
    const existe = id && a.personas.some((p) => p.id === id);
    if (!existe && a.personas.length >= MAX_PERSONAS) return {};
    guardada = { id: existe ? id : nuevoId(), nombre: n, telefono: tel, mensaje: m };
    return { personas: existe ? a.personas.map((p) => (p.id === id ? guardada : p)) : [...a.personas, guardada] };
  });
  return guardada ? { ...r, persona: guardada } : { ok: false, motivo: 'llenas' };
}
export const quitarPersona = (id) => cambiar((a) => ({ personas: a.personas.filter((p) => p.id !== id) }));

// ---------- Resumen para compartir (qué entra)
export const ponerEnResumen = (clave, valor) => {
  if (!Object.hasOwn(RESUMEN_INICIAL, clave)) throw new RangeError('Parte del resumen desconocida: ' + clave);
  return cambiar((a) => ({ resumen: { ...a.resumen, [clave]: !!valor } }));
};

// ---------- Mis antojos
export const leerAntojos = (habito) => {
  const h = habito || leerAjustes().habito;
  return leerApoyo().antojos.filter((a) => a.habito === h);
};

export const borrarAntojos = (habito) => {
  const h = habito || leerAjustes().habito;
  return cambiar((a) => ({ antojos: a.antojos.filter((x) => x.habito !== h) }));
};

const entrada = (e, minutos, como) => ({ id: nuevoId(), habito: e.habito, ts: e.inicio, minutos, como, intensidad: e.intensidad, metodo: e.metodo ?? null });

// ---------- La espera
// «en-curso» (aún no ha llegado la hora de fin), «terminada» (ya llegó; sigue visible hasta que el usuario sale) o «ninguna».
export function estadoDeEspera(espera, ahora) {
  if (!espera) return { fase: 'ninguna' };
  const total = espera.fin - espera.inicio;
  if (ahora >= espera.fin) return { fase: 'terminada', restanteMs: 0, fraccion: 0, minutos: espera.minutos };
  return { fase: 'en-curso', restanteMs: espera.fin - ahora, fraccion: Math.max(0, Math.min(1, (espera.fin - ahora) / total)), minutos: espera.minutos };
}

// «menos de 1 min» o «N min».
export const textoDeMinutos = (m) => (m < 1 ? 'menos de 1 min' : `${m} min`);

export function empezarEspera(minutos, ahora = Date.now(), habito) {
  if (!DURACIONES_ESPERA.includes(minutos)) throw new RangeError('La espera dura 5, 10 o 15 minutos');
  const h = habito || leerAjustes().habito;
  return cambiar(() => ({ espera: { inicio: ahora, fin: ahora + minutos * 60000, minutos, habito: h, intensidad: null, registrada: false, metodo: null } }));
}

// Si la espera ya terminó y no está anotada, se anota en «Mis antojos» (una sola vez). Se llama al abrir la app y al abrir la hoja.
export function consolidarEspera(ahora = Date.now()) {
  const a = leerApoyo();
  const e = a.espera;
  if (!e || e.registrada || ahora < e.fin) return { ok: true, cambio: false };
  const r = cambiar(() => ({ antojos: [entrada(e, e.minutos, 'fin'), ...a.antojos], espera: { ...e, registrada: true } }));
  return { ...r, cambio: r.ok };
}

// «Parar la espera» o «He bebido: registrarlo» antes de que acabe: se anotan los minutos que pasaron (sin redondear hacia arriba).
export function cerrarEsperaAntes(como, ahora = Date.now()) {
  if (como !== 'parada' && como !== 'registro') throw new RangeError('Cómo se cerró la espera: parada o registro');
  const a = leerApoyo();
  const e = a.espera;
  if (!e) return { ok: true, cambio: false };
  if (e.registrada) return cambiar(() => ({ espera: null }));
  const minutos = Math.max(0, Math.min(e.minutos, Math.floor((Math.min(ahora, e.fin) - e.inicio) / 60000)));
  return { ...cambiar(() => ({ antojos: [entrada(e, minutos, como), ...a.antojos], espera: null })), cambio: true, minutos };
}

// El usuario sale de la espera ya terminada: la hoja deja de enseñarla (ya está en «Mis antojos»).
export const cerrarEsperaTerminada = () => cambiar((a) => (a.espera && a.espera.registrada ? { espera: null } : {}));

// «Cuando quieras, dime cómo va»: se guarda en la espera en curso o en el último antojo si la espera ya se ha cerrado.
export function anotarIntensidad(valor) {
  if (!Object.hasOwn(INTENSIDADES, valor)) throw new RangeError('Intensidad desconocida: ' + valor);
  return cambiar((a) => {
    if (a.espera) {
      const antojos = a.espera.registrada && a.antojos.length ? a.antojos.map((x, i) => (i === 0 ? { ...x, intensidad: valor } : x)) : a.antojos;
      return { espera: { ...a.espera, intensidad: valor }, antojos };
    }
    return a.antojos.length ? { antojos: a.antojos.map((x, i) => (i === 0 ? { ...x, intensidad: valor } : x)) } : {};
  });
}

// ---------- Mis métodos
// Los del hábito activo (o el que se pida), en el orden en que se añadieron.
export const leerMetodos = (habito) => {
  const h = habito || leerAjustes().habito;
  return leerApoyo().metodos.filter((m) => m.habito === h);
};

// Añade un método (sin repetir: da igual mayúsculas y espacios). Hasta MAX_METODOS por hábito.
export function guardarMetodo({ habito, nombre }) {
  const n = textoDeMetodo(nombre);
  if (!n) throw new RangeError('Falta el texto del método');
  const h = habito || leerAjustes().habito;
  let guardado = null;
  let motivo = null;
  const r = cambiar((a) => {
    const suyos = a.metodos.filter((m) => m.habito === h);
    if (suyos.some((m) => m.nombre.toLowerCase() === n.toLowerCase())) {
      motivo = 'repetido';
      return {};
    }
    if (suyos.length >= MAX_METODOS) {
      motivo = 'llenos';
      return {};
    }
    guardado = { id: nuevoId(), habito: h, nombre: n };
    return { metodos: [...a.metodos, guardado] };
  });
  return guardado ? { ...r, metodo: guardado } : { ok: r.ok, motivo };
}
export const quitarMetodo = (id) => cambiar((a) => ({ metodos: a.metodos.filter((m) => m.id !== id) }));

// «¿Qué has probado?»: se guarda en la espera en curso o, si ya se cerró, en el último antojo. Se guarda el texto, no el id: si luego se quita el
// método de la lista, el antojo sigue diciendo qué se hizo. Con «null» se borra la anotación.
export function anotarMetodo(nombre) {
  const n = nombre === null ? null : textoDeMetodo(nombre);
  if (nombre !== null && !n) throw new RangeError('Falta el texto del método');
  return cambiar((a) => {
    if (a.espera) {
      const antojos = a.espera.registrada && a.antojos.length ? a.antojos.map((x, i) => (i === 0 ? { ...x, metodo: n } : x)) : a.antojos;
      return { espera: { ...a.espera, metodo: n }, antojos };
    }
    return a.antojos.length ? { antojos: a.antojos.map((x, i) => (i === 0 ? { ...x, metodo: n } : x)) } : {};
  });
}

// Con qué método acabó mejor cada vez, según los propios antojos del usuario: cuántas veces lo anotó y cuántas dijo que iba «más suave».
// Solo cuenta; no puntúa ni recomienda (principio 2).
export function resumenDeMetodos(habito) {
  const h = habito || leerAjustes().habito;
  const por = new Map();
  for (const a of leerApoyo().antojos) {
    if (a.habito !== h || !a.metodo) continue;
    const x = por.get(a.metodo) || { metodo: a.metodo, veces: 0, suaves: 0 };
    x.veces += 1;
    if (a.intensidad === 'suave') x.suaves += 1;
    por.set(a.metodo, x);
  }
  return [...por.values()].sort((x, y) => y.veces - x.veces || x.metodo.localeCompare(y.metodo, 'es'));
}
