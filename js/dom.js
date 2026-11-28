// Utilidad mínima para construir la pantalla con nodos del DOM.
// El texto entra siempre como texto, nunca como HTML: lo que escriba el usuario no puede colar marcado.
const SVG = 'http://www.w3.org/2000/svg';

function aplicar(nodo, atributos) {
  for (const [nombre, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (nombre.startsWith('on') && typeof valor === 'function') nodo.addEventListener(nombre.slice(2), valor);
    else nodo.setAttribute(nombre, valor === true ? '' : String(valor));
  }
}

const sinVacios = (hijos) => hijos.flat(Infinity).filter((h) => h !== null && h !== undefined && h !== false);

export function el(etiqueta, atributos = {}, ...hijos) {
  const nodo = document.createElement(etiqueta);
  aplicar(nodo, atributos);
  nodo.append(...sinVacios(hijos));
  return nodo;
}

export function svg(etiqueta, atributos = {}, ...hijos) {
  const nodo = document.createElementNS(SVG, etiqueta);
  aplicar(nodo, atributos);
  nodo.append(...sinVacios(hijos));
  return nodo;
}
