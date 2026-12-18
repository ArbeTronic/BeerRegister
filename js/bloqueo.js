// Marea · pantalla de bloqueo con PIN. Es un <dialog> modal a pantalla completa que se abre ENCIMA de todo, también de las hojas que hubiera abiertas:
// el navegador deja inertes y ocultas a los lectores de pantalla las demás cosas mientras está. No cierra nada de lo de debajo: al acertar el PIN, todo sigue como estaba.
// Sale al abrir la app (si hay PIN) y cuando se vuelve a ella tras más de un minuto fuera (RELOCK_MS). Escape no la cierra.
// El candado es solo para la pantalla: no cifra nada (el PIN solo evita que alguien abra la app por curiosidad).
import { NOMBRE } from './nombre.js';
import { el, svg } from './dom.js';
import { borrarTodo } from './datos.js';
import { hojaDeConfirmar } from './confirmar.js';
import { hayPin, comprobarPin } from './pin.js';
import { crearTeclado } from './pin-teclado.js';

export const RELOCK_MS = 60000;
export const TITULO = `${NOMBRE} está bloqueada`;
export const SUB = 'Escribe tu PIN para abrirla.';
export const OLVIDE = 'Olvidé mi PIN';
export const TITULO_OLVIDO = 'Si no recuerdas el PIN';
export const TEXTO_OLVIDO =
  'Tus datos siguen en este móvil, pero la app no se abre sin el PIN. La única salida es borrar los datos de este móvil y empezar de nuevo. Si guardaste una copia de seguridad, podrás recuperarla después.';
export const NOTA_OLVIDO = 'El PIN no cifra tus datos: es solo un candado para la pantalla.';
export const MENSAJES = {
  incorrecto: 'PIN incorrecto. Prueba otra vez.',
  noSePuede: 'Este navegador no puede comprobar el PIN ahora. Prueba otra vez.',
};
export const NO_SE_PUDO_BORRAR = 'No se ha podido borrar todo: puede que quede algo guardado. Vuelve a intentarlo.';

let abierta = null; // la pantalla de bloqueo que está abierta ahora, si la hay
export const estaBloqueada = () => abierta !== null;

const icono = () =>
  svg(
    'svg',
    { class: 'bloqueo-icono', width: 56, height: 56, viewBox: '0 0 72 72', 'aria-hidden': 'true', focusable: 'false' },
    svg('rect', { x: 0, y: 0, width: 72, height: 72, rx: 20, fill: '#24485A' }),
    svg('path', { d: 'M14 33 C 22 25, 30 25, 36 33 S 50 41, 58 33', fill: 'none', stroke: '#FFFFFF', 'stroke-width': 4.5, 'stroke-linecap': 'round' }),
    svg('path', { d: 'M14 47 C 22 39, 30 39, 36 47 S 50 55, 58 47', fill: 'none', stroke: '#FFFFFF', 'stroke-width': 4.5, 'stroke-linecap': 'round', opacity: 0.6 })
  );

// aviso: {texto, error} (opcional): una línea arriba, por ejemplo «Registrado ✓» cuando el atajo del icono ha registrado con la app cerrada con PIN.
// alDesbloquear(): se llama cuando se acierta el PIN, con la pantalla ya cerrada. Devuelve la pantalla de bloqueo (la que ya estaba, si había una).
export function bloquear({ aviso = null, alDesbloquear = () => {} } = {}) {
  if (abierta) return abierta;

  const teclado = crearTeclado({ alCompletar });
  const titulo = el('h2', { class: 'bloqueo-titulo', tabindex: '-1' }, TITULO);
  const botonOlvide = el('button', { type: 'button', class: 'bloqueo-olvide', onclick: () => ver('olvido') }, OLVIDE);

  const vistaPin = el(
    'div',
    { class: 'bloqueo-vista' },
    titulo,
    el('p', { class: 'bloqueo-sub' }, SUB),
    aviso ? el('p', { class: 'bloqueo-aviso' + (aviso.error ? ' error' : ''), role: aviso.error ? 'alert' : 'status' }, aviso.texto) : null,
    teclado.nodo,
    botonOlvide
  );

  const tituloOlvido = el('h2', { class: 'bloqueo-titulo', tabindex: '-1' }, TITULO_OLVIDO);
  const vistaOlvido = el(
    'div',
    { class: 'bloqueo-vista bloqueo-olvido' },
    tituloOlvido,
    el('p', { class: 'bloqueo-texto' }, TEXTO_OLVIDO),
    el('p', { class: 'bloqueo-nota' }, NOTA_OLVIDO),
    el(
      'div',
      { class: 'bloqueo-botones' },
      el('button', { type: 'button', class: 'principal', onclick: () => ver('pin') }, 'Volver al PIN'),
      el('button', { type: 'button', class: 'confirmar-ir', onclick: borrarTodoDesdeElBloqueo }, 'Borrar todos mis datos…')
    )
  );
  vistaOlvido.hidden = true;

  const dialogo = el('dialog', { class: 'bloqueo', 'aria-label': `${NOMBRE} bloqueada`, tabindex: '-1' }, el('div', { class: 'bloqueo-cuerpo' }, icono(), vistaPin, vistaOlvido));
  abierta = dialogo;

  function ver(cual) {
    const olvido = cual === 'olvido';
    vistaPin.hidden = olvido;
    vistaOlvido.hidden = !olvido;
    dialogo.setAttribute('aria-label', olvido ? TITULO_OLVIDO : `${NOMBRE} bloqueada`);
    (olvido ? tituloOlvido : titulo).focus({ preventScroll: true });
    teclado.reiniciar();
  }

  async function alCompletar(pin) {
    const r = await comprobarPin(pin);
    if (r.ok) {
      abierta = null;
      dialogo.close();
      dialogo.remove();
      alDesbloquear();
      return;
    }
    teclado.reiniciar(r.motivo === 'incorrecto' ? MENSAJES.incorrecto : MENSAJES.noSePuede);
  }

  // Lo único que se puede hacer sin el PIN es empezar de nuevo, y aun así se confirma: no se borra nada con un toque.
  function borrarTodoDesdeElBloqueo() {
    hojaDeConfirmar({
      titulo: 'Borrar todos mis datos',
      texto: 'Se borran de este móvil tus registros, estimaciones, planes, tu porqué, tus personas de confianza, tus antojos guardados y el PIN.',
      nota: 'No se puede deshacer. Si tienes una copia de seguridad, podrás recuperarla.',
      ir: 'Borrar todo',
      alIr: (hoja) => {
        if (!borrarTodo().ok) {
          hoja.error(NO_SE_PUDO_BORRAR);
          return;
        }
        hoja.cerrar();
        location.reload();
      },
    });
  }

  // Escape no cierra el bloqueo. Chrome cierra un <dialog> con un segundo Escape aunque se frene el primero: si se cierra solo, se vuelve a abrir.
  dialogo.addEventListener('cancel', (evento) => evento.preventDefault());
  dialogo.addEventListener('close', () => {
    if (abierta === dialogo && dialogo.isConnected) dialogo.showModal();
  });
  dialogo.addEventListener('keydown', (evento) => {
    if (!vistaPin.hidden) teclado.alTeclear(evento);
  });

  document.body.append(dialogo);
  dialogo.showModal();
  // El foco empieza en la propia pantalla, como en las hojas: los lectores de pantalla leen su nombre y el Tabulador va a la primera tecla.
  dialogo.focus({ preventScroll: true });
  dialogo.scrollTop = 0;
  return dialogo;
}

// Vuelve a bloquear al regresar a la app tras más de RELOCK_MS fuera. Se llama una vez, al arrancar.
export function vigilarSegundoPlano({ alDesbloquear = () => {} } = {}) {
  let fueraDesde = null;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (fueraDesde === null) fueraDesde = Date.now();
      return;
    }
    const desde = fueraDesde;
    fueraDesde = null;
    if (desde !== null && Date.now() - desde > RELOCK_MS && !abierta && hayPin()) bloquear({ alDesbloquear });
  });
}
