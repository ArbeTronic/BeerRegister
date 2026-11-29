// Marea · personas de confianza (hasta tres): cómo se ven en Apoyo y en la hoja del antojo, y la hoja para elegirlas, cambiarlas o quitarlas.
// El nombre y el número los elige el usuario: en Android, con el selector de contactos del móvil (la app solo recibe el contacto que elija);
// si el móvil no lo tiene, se escriben a mano. Se guardan solo en este dispositivo (js/apoyo-datos.js). Llamar y escribir son enlaces «tel:»
// y «sms:» (js/enlaces.js): solo pasa algo si el usuario los pulsa. La app nunca llama ni escribe por su cuenta (principio 6).
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { MAX_MENSAJE, MAX_NOMBRE, MAX_PERSONAS, MENSAJES_EJEMPLO, guardarPersona, leerApoyo, limpiarTelefono, quitarPersona, telefonoValido } from './apoyo-datos.js';
import { enlaceEscribir, enlaceLlamar } from './enlaces.js';
import { boton, botonesDeHoja, cabeceraDeHoja, enlace, errorDeHoja, filaDeOpcion, miniEtiqueta } from './componentes.js';

const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';

// ¿Tiene este móvil el selector de contactos? (Chrome en Android.) Si no, el nombre y el número se escriben a mano.
export const hayAgenda = () => typeof navigator !== 'undefined' && !!navigator.contacts && typeof navigator.contacts.select === 'function';

// ---------- Cómo se ve una persona
// «Llamar» y «Escribir»: dos enlaces con aspecto de botón. El mensaje va ya escrito en el de «Escribir».
export const botonesDeContacto = (p) =>
  el(
    'div',
    { class: 'fila-botones' },
    el('a', { class: 'pildora', href: enlaceLlamar(p.telefono), 'aria-label': `Llamar a ${p.nombre}` }, 'Llamar'),
    el('a', { class: 'pildora', href: enlaceEscribir(p.telefono, p.mensaje), 'aria-label': `Escribir a ${p.nombre}` }, 'Escribir')
  );

// En la pantalla Apoyo: nombre, mensaje preparado, los dos botones y «Cambiar persona o mensaje».
export const tarjetaDePersona = (p, { alEditar }) =>
  el(
    'div',
    { class: 'caja-suave amplia persona' },
    el('div', { class: 'persona-nombre' }, p.nombre),
    miniEtiqueta('Mensaje preparado'),
    el('p', { class: 'persona-mensaje' }, p.mensaje),
    botonesDeContacto(p),
    enlace('Cambiar persona o mensaje', alEditar, `Cambiar persona o mensaje de ${p.nombre}`)
  );

// En la hoja del antojo: solo el nombre y los dos botones, para tocar y ya.
export const filaDeContacto = (p) => el('div', { class: 'caja-suave persona' }, el('div', { class: 'persona-nombre' }, p.nombre), botonesDeContacto(p));

// ---------- La hoja «Persona de confianza»
// id: la persona que se cambia (sin id, se añade una). alCambiar: se llama después de guardar o quitar, para que quien la abrió vuelva a leer.
export function hojaDePersona({ id = null, alCambiar = () => {} } = {}) {
  const apoyo = leerApoyo();
  const actual = id ? apoyo.personas.find((p) => p.id === id) || null : null;
  if (!actual && apoyo.personas.length >= MAX_PERSONAS) {
    avisar('Ya tienes tres personas. Quita una para añadir otra.');
    return null;
  }
  const lugar = actual ? apoyo.personas.indexOf(actual) + 1 : apoyo.personas.length + 1;
  const conAgenda = hayAgenda();
  let hoja = null;

  // Lo que se guarda sale siempre de estos dos campos (también cuando los rellena el selector de contactos).
  const campoNombre = el('input', { class: 'campo-linea', id: 'persona-nombre', type: 'text', maxlength: String(MAX_NOMBRE), autocomplete: 'off' });
  const campoTel = el('input', { class: 'campo-linea', id: 'persona-tel', type: 'tel', inputmode: 'tel', autocomplete: 'off' });
  campoNombre.value = actual ? actual.nombre : '';
  campoTel.value = actual ? actual.telefono : '';
  const campos = el(
    'div',
    { class: 'persona-campos', hidden: conAgenda },
    el('label', { class: 'campo-etiqueta', for: 'persona-nombre' }, 'Nombre'),
    campoNombre,
    el('label', { class: 'campo-etiqueta', for: 'persona-tel' }, 'Teléfono'),
    campoTel
  );
  const quien = el('div', { class: 'valor-fuerte persona-nombre' });
  const quienSub = el('div', { class: 'campo-nota' });
  const error = errorDeHoja();

  function pintarQuien() {
    const n = campoNombre.value.trim();
    const tel = limpiarTelefono(campoTel.value);
    quien.textContent = n || 'Aún no has elegido a nadie.';
    quienSub.textContent = tel ? `Teléfono: ${tel}.` : conAgenda ? 'Se elige de tu lista de contactos.' : 'Escribe su nombre y su número.';
  }
  pintarQuien();
  const alEscribir = () => {
    pintarQuien();
    error.textContent = '';
  };
  campoNombre.addEventListener('input', alEscribir);
  campoTel.addEventListener('input', alEscribir);

  const mostrarMano = () => {
    campos.hidden = false;
  };

  // El selector de contactos de Android: la app solo recibe el contacto que elijas. Si lo cancelas, no pasa nada.
  async function elegirDeAgenda() {
    error.textContent = '';
    try {
      const elegidos = await navigator.contacts.select(['name', 'tel'], { multiple: false });
      if (!elegidos || !elegidos.length) return;
      const c = elegidos[0];
      const tel = (c.tel || []).map(limpiarTelefono).find(telefonoValido);
      const nombre = (c.name || []).map((n) => String(n).trim()).find(Boolean) || '';
      campoNombre.value = nombre.slice(0, MAX_NOMBRE);
      campoTel.value = tel || '';
      pintarQuien();
      if (!tel) {
        error.textContent = 'Ese contacto no tiene un teléfono que se pueda usar. Elige otro o escribe el número a mano.';
        mostrarMano();
      } else if (!nombre) {
        error.textContent = 'Ese contacto no tiene nombre. Escríbelo a mano.';
        mostrarMano();
      }
    } catch {
      error.textContent = 'No se ha podido abrir tu lista de contactos. Escribe el nombre y el número a mano.';
      mostrarMano();
    }
  }

  // Mensaje preparado: tres de ejemplo y el campo con las palabras del usuario. Los de ejemplo solo rellenan el campo.
  const campoMensaje = el('textarea', { class: 'campo-texto', id: 'persona-mensaje', rows: '3', maxlength: String(MAX_MENSAJE), 'aria-label': 'Mensaje para esta persona, con tus palabras', 'aria-describedby': 'persona-letras' });
  campoMensaje.value = actual ? actual.mensaje : MENSAJES_EJEMPLO.a;
  const letras = el('div', { class: 'contador-letras', id: 'persona-letras' });
  const filasEjemplo = new Map();
  const marcarEjemplo = () => {
    letras.textContent = `${campoMensaje.value.length} de ${MAX_MENSAJE} letras`;
    for (const [clave, fila] of filasEjemplo) fila.setAttribute('aria-pressed', String(campoMensaje.value.trim() === MENSAJES_EJEMPLO[clave]));
  };
  for (const clave of Object.keys(MENSAJES_EJEMPLO)) {
    filasEjemplo.set(
      clave,
      filaDeOpcion({
        nombre: MENSAJES_EJEMPLO[clave],
        alElegir: () => {
          campoMensaje.value = MENSAJES_EJEMPLO[clave];
          marcarEjemplo();
        },
      })
    );
  }
  campoMensaje.addEventListener('input', marcarEjemplo);
  marcarEjemplo();

  function guardar() {
    error.textContent = '';
    const nombre = campoNombre.value.trim();
    const tel = limpiarTelefono(campoTel.value);
    if (!nombre && !tel) {
      error.textContent = 'Elige primero a una persona.';
      if (!conAgenda) campoNombre.focus();
      return;
    }
    if (!nombre) {
      error.textContent = 'Falta el nombre de la persona.';
      mostrarMano();
      return;
    }
    if (!telefonoValido(tel)) {
      error.textContent = 'El teléfono no es válido: solo cifras, con «+» delante si lleva prefijo.';
      mostrarMano();
      return;
    }
    let r;
    try {
      r = guardarPersona({ id: actual ? actual.id : undefined, nombre, telefono: tel, mensaje: campoMensaje.value });
    } catch {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    if (r.motivo === 'llenas') {
      error.textContent = 'Ya tienes tres personas. Quita una para añadir otra.';
      return;
    }
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    hoja.cerrar();
    avisar('Persona de confianza guardada, solo en este dispositivo.');
    alCambiar();
  }

  function quitar() {
    const r = quitarPersona(actual.id);
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    hoja.cerrar();
    avisar('Persona quitada. Puedes elegir a otra cuando quieras.');
    alCambiar();
  }

  const contenido = [
    cabeceraDeHoja('Persona de confianza', 'Elige a quién avisar y qué decirle, ahora que estás tranquilo. En el momento difícil solo tendrás que tocar un botón.'),
    el('div', { class: 'caja-suave amplia' }, miniEtiqueta(`Persona ${lugar} de ${MAX_PERSONAS}`), quien, quienSub),
    conAgenda ? el('div', { class: 'fila-botones' }, boton(actual ? 'Elegir a otra persona' : 'Elegir de mis contactos', elegirDeAgenda), enlace('Escribir a mano', mostrarMano)) : null,
    campos,
    el('p', { class: 'campo-nota' }, 'En Android se abre tu lista de contactos y la app solo recibe el contacto que elijas. Si tu móvil no lo permite, escribirás el nombre y el número a mano.'),
    el('div', { class: 'hoja-pregunta', id: 'persona-mensajes' }, 'Mensaje preparado'),
    el('div', { class: 'opciones-lista', role: 'group', 'aria-labelledby': 'persona-mensajes' }, [...filasEjemplo.values()]),
    campoMensaje,
    letras,
    el('p', { class: 'campo-nota' }, 'Son tus palabras para esa persona: las escribes como quieras. La app nunca envía nada por su cuenta.'),
    error,
    botonesDeHoja({ principal: 'Guardar', alPrincipal: guardar, alSecundario: () => hoja.cerrar() }),
    actual ? enlace('Quitar persona', quitar, `Quitar persona: ${actual.nombre}`) : null,
  ];
  hoja = abrirHoja({ etiqueta: 'Persona de confianza', contenido });
  return hoja;
}
