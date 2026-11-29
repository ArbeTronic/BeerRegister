// Marea · modo discreto (Yo → Privacidad). Con él encendido, lo que va dentro de un «privado» (cifras y palabras del usuario) se ve como puntos hasta que se toca;
// se enseña tres segundos y se vuelve a ocultar solo. Solo afecta a lo que se ve dentro de la app: no cambia el nombre ni el icono en el móvil.
// El texto real sigue en la página (se oculta a la vista, no al lector de pantalla): el modo es para quien mira por encima del hombro, no para quien usa la app.
// El dibujo está en css/discreto.css; el atributo html[data-discreto] lo pone aplicarDiscreto, al arrancar y al cambiar el interruptor.
import { el } from './dom.js';

export const VISTO_MS = 3000;
export const MASCARA_CIFRA = '••';
export const MASCARA_PALABRAS = '••••••••••••';

const visibles = new Map(); // nodo → temporizador que lo vuelve a ocultar
const oyentes = new Set(); // quien quiera enterarse de que algo se ha enseñado o se ha vuelto a ocultar (la «Vista previa» de Yo)
const avisarCambio = () => {
  for (const alCambiar of [...oyentes]) alCambiar();
};

export function alCambiarVisto(alCambiar) {
  oyentes.add(alCambiar);
  return () => oyentes.delete(alCambiar);
}

// Un texto del usuario que se oculta con el modo discreto. mascara: lo que se ve en su lugar; los puntos no dicen cuánto ocupa el texto de verdad.
// Dentro lleva un segundo <span> con el texto, para poder esconderlo a la vista y que el relleno (los puntos) herede la letra y el color del sitio donde esté.
export const privado = (texto, mascara = MASCARA_CIFRA) => el('span', { class: 'privado', 'data-mascara': mascara }, el('span', { class: 'privado-texto' }, texto));

// Cambia el texto de un «privado» ya creado.
export function ponerPrivado(nodo, texto) {
  const dentro = nodo.firstElementChild;
  if (dentro.textContent !== texto) dentro.textContent = texto;
}

function ocultar(nodo) {
  clearTimeout(visibles.get(nodo));
  visibles.delete(nodo);
  nodo.classList.remove('visto');
}

// Enseña unos nodos un momento: les pone la clase «visto» y se la quita pasados VISTO_MS. Tocar otra vez reinicia la cuenta.
export function ensenarUnMomento(nodos) {
  const lista = [...nodos];
  if (!lista.length) return;
  for (const nodo of lista) {
    clearTimeout(visibles.get(nodo));
    nodo.classList.add('visto');
    visibles.set(
      nodo,
      setTimeout(() => {
        ocultar(nodo);
        avisarCambio();
      }, VISTO_MS)
    );
  }
  avisarCambio();
}

// Vuelve a ocultar ya todo lo que se estaba enseñando (al encender o apagar el modo).
export function ocultarTodo() {
  if (!visibles.size) return;
  for (const nodo of [...visibles.keys()]) ocultar(nodo);
  avisarCambio();
}

export function aplicarDiscreto(activo, raiz = document.documentElement) {
  ocultarTodo();
  if (activo === true) raiz.setAttribute('data-discreto', '');
  else raiz.removeAttribute('data-discreto');
}

// Un único oyente para toda la app: un toque sobre algo «privado» lo enseña un momento; y un toque dentro de un grupo
// (data-privado-grupo, p. ej. una tarjeta o la «Vista previa») enseña todo lo privado que lleve dentro.
let enlazado = false;
export function iniciarDiscreto(documento = document) {
  if (enlazado) return;
  enlazado = true;
  documento.addEventListener('click', (evento) => {
    if (!documento.documentElement.hasAttribute('data-discreto')) return;
    const origen = evento.target;
    if (!origen || !origen.closest) return;
    const grupo = origen.closest('[data-privado-grupo]');
    const nodos = grupo ? [...grupo.querySelectorAll('.privado')] : [];
    const uno = origen.closest('.privado');
    if (uno && !nodos.includes(uno)) nodos.push(uno);
    ensenarUnMomento(nodos);
  });
}
