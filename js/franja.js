// Marea · la tarjeta de la franja de contexto (Hoy y Espejo). El dato lo calcula js/contexto.js; aquí solo se pinta:
// etiqueta y cifra en una fila, una barra fina si la lleva (decorativa: la cifra ya dice lo mismo) y una línea de texto.
// crearFranja() devuelve { nodo, poner(datos) }; poner(null) la esconde (no hay franja para esa intención).
import { el } from './dom.js';
import { barra } from './componentes.js';

export function crearFranja() {
  const etiqueta = el('span', { class: 'franja-etiqueta' });
  const valor = el('span', { class: 'franja-valor' });
  const sub = el('div', { class: 'franja-sub' });
  const progreso = barra();
  progreso.nodo.classList.add('franja-barra');
  const nodo = el('div', { class: 'franja', hidden: true }, el('div', { class: 'franja-fila' }, etiqueta, valor), progreso.nodo, sub);
  return {
    nodo,
    poner(datos) {
      nodo.hidden = !datos;
      if (!datos) return;
      etiqueta.textContent = datos.etiqueta;
      valor.textContent = datos.valor;
      sub.textContent = datos.sub;
      progreso.nodo.hidden = datos.barra === null;
      if (datos.barra !== null) progreso.poner(datos.barra);
    },
  };
}
