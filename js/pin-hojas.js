// Marea · las hojas «Crear un PIN» y «Quitar el PIN» (Yo → Privacidad → «Bloqueo con PIN»).
// Crear: 4 cifras, y otra vez para confirmar. Quitar: hace falta el PIN actual. El PIN solo se guarda como huella (js/pin.js); aquí nunca se enseña ni se apunta.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { botonesDeHoja } from './componentes.js';
import { crearTeclado } from './pin-teclado.js';
import { comprobarPin, crearPin, quitarPin } from './pin.js';

const TITULOS = { crear1: 'Crear un PIN', crear2: 'Repite el PIN', quitar: 'Quitar el PIN' };
const SUBS = {
  crear1: 'Elige 4 cifras. Se pedirá al abrir la app.',
  crear2: 'Escríbelo otra vez para confirmar.',
  quitar: 'Escribe tu PIN actual para quitarlo.',
};
export const NOTA_LIMITES =
  'El PIN solo evita que alguien abra la app por curiosidad. No cifra tus datos ni la copia de seguridad, y no protege frente a quien sepa usar las herramientas del navegador. Huella o rostro: de momento no.';
export const NOTA_OLVIDO = 'Si olvidas el PIN, la única salida es borrar los datos de este móvil y recuperar una copia de seguridad.';
export const MENSAJES = {
  noCoinciden: 'No coinciden. Empieza otra vez.',
  incorrecto: 'PIN incorrecto. Prueba otra vez.',
  noGuardado: 'No se ha podido guardar el PIN. Revisa que el navegador deje a la app guardar datos.',
  sinCripto: 'Este navegador no deja crear un PIN: hace falta abrir la app desde una conexión segura (https).',
  noQuitado: 'No se ha podido quitar el PIN: el navegador no deja a la app cambiar lo guardado. El PIN sigue activo.',
  noSePuede: 'Este navegador no puede comprobar el PIN ahora. Prueba otra vez.',
};
export const AVISO_ACTIVADO = 'PIN activado. Se pedirá al abrir la app.';
export const AVISO_QUITADO = 'PIN quitado.';

// modo: 'crear' o 'quitar'. alTerminar(): lo que hay que volver a pintar cuando el PIN se crea o se quita (el interruptor de Yo).
export function hojaDePin({ modo, alTerminar = () => {} }) {
  let paso = modo === 'quitar' ? 'quitar' : 'crear1';
  let primero = '';
  let hoja = null;
  const titulo = el('div', { class: 'hoja-titulo' });
  const sub = el('div', { class: 'hoja-sub' });
  const teclado = crearTeclado({ alCompletar });

  function pintarPaso() {
    titulo.textContent = TITULOS[paso];
    sub.textContent = SUBS[paso];
  }

  // Si algo falla al crear, se vuelve al principio: lo escrito no se conserva en ninguna parte.
  function empezarDeNuevo(mensaje) {
    primero = '';
    paso = 'crear1';
    pintarPaso();
    teclado.reiniciar(mensaje);
  }

  async function alCompletar(pin) {
    if (paso === 'crear1') {
      primero = pin;
      paso = 'crear2';
      pintarPaso();
      teclado.reiniciar();
      return;
    }
    if (paso === 'crear2') {
      if (pin !== primero) return empezarDeNuevo(MENSAJES.noCoinciden);
      const r = await crearPin(pin);
      if (!r.ok) return empezarDeNuevo(r.motivo === 'sin-cripto' ? MENSAJES.sinCripto : MENSAJES.noGuardado);
      hoja.cerrar();
      avisar(AVISO_ACTIVADO);
      alTerminar();
      return;
    }
    // Quitar: primero hay que acertar el PIN de ahora.
    const r = await comprobarPin(pin);
    if (r.motivo === 'incorrecto') return teclado.reiniciar(MENSAJES.incorrecto);
    if (!r.ok && r.motivo !== 'sin-pin') return teclado.reiniciar(MENSAJES.noSePuede);
    if (r.ok && !quitarPin().ok) return teclado.reiniciar(MENSAJES.noQuitado);
    hoja.cerrar();
    avisar(AVISO_QUITADO);
    alTerminar();
  }

  pintarPaso();
  const contenido = [
    el('div', { class: 'hoja-cabecera' }, titulo, sub),
    teclado.nodo,
    el('p', { class: 'pin-nota' }, NOTA_LIMITES),
    el('p', { class: 'pin-nota' }, NOTA_OLVIDO),
    botonesDeHoja({ secundario: 'Cancelar', alSecundario: () => hoja.cerrar() }),
  ];
  hoja = abrirHoja({ etiqueta: modo === 'quitar' ? TITULOS.quitar : TITULOS.crear1, contenido });
  hoja.dialogo.addEventListener('keydown', teclado.alTeclear);
  return hoja;
}
