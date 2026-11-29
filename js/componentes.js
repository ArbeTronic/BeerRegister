// Marea · piezas compartidas de las pantallas con tarjetas (Rumbo, Apoyo y Yo) y de sus hojas.
// Cada pieza devuelve un nodo; las que cambian con los datos devuelven {nodo, poner(...)}. El texto entra siempre como texto (dom.js).
import { el } from './dom.js';
import { iconoFlecha } from './iconos.js';

// ---------- Estructura de la pantalla
export const cabecera = (titulo, sub) => el('header', { class: 'pt-cabecera' }, el('h1', {}, titulo), el('p', { class: 'pt-sub' }, sub));

// Una tarjeta con su rótulo en mayúsculas (un <h2>) y, a la derecha, una etiqueta opcional («Opcional», el nombre de la intención).
export function seccion({ id, etiqueta, chip = null, neutro = false }, ...hijos) {
  const cab = el(
    'div',
    { class: 'sec-cab' },
    el('h2', { class: 'sec-etiqueta', id }, etiqueta),
    chip ? el('span', { class: 'chip-etiqueta' + (neutro ? ' neutro' : '') }, chip) : null
  );
  return el('section', { class: 'sec', 'aria-labelledby': id }, cab, ...hijos);
}

export const subtitulo = (texto) => el('div', { class: 'sec-titulo' }, texto);
export const parrafo = (texto, { fuerte = false, pequeno = false, destacado = false } = {}) =>
  el('p', { class: 'sec-texto' + (fuerte ? ' fuerte' : '') + (pequeno ? ' pequeno' : '') + (destacado ? ' destacado' : '') }, texto);
export const miniEtiqueta = (texto) => el('div', { class: 'mini-etiqueta' }, texto);

// ---------- Botones
// etiqueta: nombre para lectores de pantalla cuando el texto visible no basta (debe empezar por el texto visible).
export const boton = (texto, alPulsar, { principal = false, etiqueta = null } = {}) =>
  el('button', { type: 'button', class: principal ? 'pildora marino' : 'pildora', 'aria-label': etiqueta, onclick: alPulsar }, texto);
export const enlace = (texto, alPulsar, etiqueta = null) => el('button', { type: 'button', class: 'enlace', 'aria-label': etiqueta, onclick: alPulsar }, texto);
export const enlaceCiencia = (alPulsar) => el('button', { type: 'button', class: 'enlace-ciencia', onclick: alPulsar }, '¿De qué ciencia sale esto?');

// ---------- Interruptor (role="switch")
// alCambiar(nuevoValor) lo llama al pulsar; quien lo usa guarda y vuelve a pintar con poner().
export function interruptor({ titulo, pista = '', activo = false, alCambiar }) {
  const textoPista = el('span', { class: 'interruptor-pista' }, pista);
  const nodo = el(
    'button',
    { type: 'button', role: 'switch', class: 'interruptor', 'aria-checked': String(!!activo), onclick: () => alCambiar(nodo.getAttribute('aria-checked') !== 'true') },
    el('span', { class: 'interruptor-textos' }, el('span', { class: 'interruptor-titulo' }, titulo), textoPista),
    el('span', { class: 'interruptor-carril', 'aria-hidden': 'true' }, el('span', { class: 'interruptor-bola' }))
  );
  return {
    nodo,
    poner({ activo: a, pista: p }) {
      nodo.setAttribute('aria-checked', String(!!a));
      if (p !== undefined && textoPista.textContent !== p) textoPista.textContent = p;
    },
  };
}

// ---------- Contador «−» cifra «+» (usa las clases de la hoja «¿Hace cuánto?»)
export function contador({ menos, mas, alMover }) {
  const valor = el('div', { class: 'mas-valor', 'aria-live': 'polite' });
  const unidad = el('div', { class: 'mas-hora' });
  const bMenos = el('button', { type: 'button', class: 'mas-paso', 'aria-label': menos, onclick: () => alMover(-1) }, '−');
  const bMas = el('button', { type: 'button', class: 'mas-paso', 'aria-label': mas, onclick: () => alMover(1) }, '+');
  const nodo = el('div', { class: 'mas-fila' }, bMenos, el('div', { class: 'mas-centro' }, valor, unidad), bMas);
  return {
    nodo,
    poner({ valor: v, unidad: u, puedeBajar = true, puedeSubir = true }) {
      valor.textContent = String(v);
      unidad.textContent = u || '';
      bMenos.setAttribute('aria-disabled', String(!puedeBajar));
      bMas.setAttribute('aria-disabled', String(!puedeSubir));
    },
  };
}

// ---------- Grupos de botones elegibles (aria-pressed)
// opciones: [[valor, texto], ...]. «poner» acepta un valor, una lista de valores o null. alElegir(valor) al pulsar.
// forma: 'segmentos' (una fila de óvalos iguales) o 'fichas' (óvalos que se reparten en líneas).
export function grupoDeBotones({ opciones, alElegir, forma = 'fichas', idEtiqueta = null, etiqueta = null }) {
  const botones = new Map();
  for (const [valor, texto] of opciones) {
    botones.set(valor, el('button', { type: 'button', class: forma === 'segmentos' ? 'segmento' : 'ficha', 'aria-pressed': 'false', onclick: () => alElegir(valor) }, texto));
  }
  const nodo = el('div', { class: forma === 'segmentos' ? 'segmentos' : 'fichas', role: 'group', 'aria-labelledby': idEtiqueta, 'aria-label': idEtiqueta ? null : etiqueta }, [...botones.values()]);
  return {
    nodo,
    botones,
    poner(seleccion) {
      const activa = (v) => (Array.isArray(seleccion) ? seleccion.includes(v) : seleccion === v);
      for (const [valor, boton] of botones) boton.setAttribute('aria-pressed', String(activa(valor)));
    },
  };
}

// ---------- Cifras y barras
export function filaDato(rotulo) {
  const cifra = el('span', { class: 'cifra' });
  return { nodo: el('div', { class: 'fila-dato' }, el('span', { class: 'rotulo' }, rotulo), cifra), poner: (t) => (cifra.textContent = t) };
}

export function barra() {
  const relleno = el('span');
  return { nodo: el('div', { class: 'barra-fina', 'aria-hidden': 'true' }, relleno), poner: (porcentaje) => (relleno.style.width = Math.max(0, Math.min(100, porcentaje)).toFixed(1) + '%') };
}

// ---------- Cajas
export const cajaPunteada = (...hijos) => el('div', { class: 'caja-punteada' }, ...hijos);
export const cajaSuave = (...hijos) => el('div', { class: 'caja-suave' }, ...hijos);
export const cajaAzul = (texto) => el('div', { class: 'caja-azul' }, texto);

// ---------- Guiño (humor opcional): solo si el usuario lo ha encendido; siempre aparte y con su etiqueta. Nunca en antojos, límites superados,
// recaídas, ayuda, emergencia, salud, borrado ni PIN: quien llama decide dónde ponerlo, y aquí no se añade en ninguno de esos sitios.
// Solo un «true» de verdad lo enciende, igual que el interruptor de Yo: un valor raro guardado no puede dejar el humor encendido sin que el interruptor lo diga.
export const guino = (texto, ajustes) =>
  ajustes && ajustes.guinos === true ? el('div', { class: 'guino' }, el('span', { class: 'guino-etiqueta' }, 'Guiño'), el('p', {}, texto)) : null;

// ---------- Hojas
export const cabeceraDeHoja = (titulo, sub = null) => el('div', { class: 'hoja-cabecera' }, el('div', { class: 'hoja-titulo' }, titulo), sub ? el('div', { class: 'hoja-sub' }, sub) : null);
export const bloqueDeHoja = (rotulo, texto) => el('div', { class: 'hoja-bloque' }, el('div', { class: 'mini-etiqueta' }, rotulo), el('p', {}, texto));

// Un hueco que se llena con un error si algo falla: dentro de la hoja, porque el aviso de abajo quedaría tapado por ella.
export const errorDeHoja = () => el('p', { class: 'hoja-error', role: 'alert' });

// Botones de abajo de una hoja: uno principal (opcional) y, si hace falta, uno secundario («Cancelar»).
export function botonesDeHoja({ principal = null, alPrincipal = null, secundario = 'Cancelar', alSecundario = null, etiquetaPrincipal = null }) {
  return el(
    'div',
    { class: 'hoja-botones' },
    principal ? el('button', { type: 'button', class: 'principal', 'aria-label': etiquetaPrincipal, onclick: alPrincipal }, principal) : null,
    alSecundario ? el('button', { type: 'button', class: 'pildora', onclick: alSecundario }, secundario) : null
  );
}

// El «Cerrar» de abajo de una hoja que solo se lee: un enlace centrado.
export const enlaceDeCierre = (alPulsar, texto = 'Cerrar') => el('button', { type: 'button', class: 'enlace hoja-enlace', onclick: alPulsar }, texto);

// Una fila elegible de una hoja (intención, hábito): nombre y detalle, con un punto que marca la elegida.
export function filaDeOpcion({ nombre, detalle = null, elegida = false, alElegir }) {
  return el(
    'button',
    { type: 'button', class: 'fila-opcion', 'aria-pressed': String(!!elegida), onclick: alElegir },
    el('span', { class: 'punto-opcion', 'aria-hidden': 'true' }),
    el('span', { class: 'opcion-textos' }, el('span', { class: 'opcion-nombre' }, nombre), detalle ? el('span', { class: 'opcion-detalle' }, detalle) : null)
  );
}

// ---------- Filas de ajustes (Yo): el nombre, debajo su valor de ahora y una flecha. Llevan a una hoja o a otra pantalla.
// peligro: el nombre va en terracota (borrar todo). poner(valor) cambia el texto de debajo.
export function filaDeAjuste({ nombre, valor = '', alPulsar, peligro = false }) {
  const textoValor = el('span', { class: 'ajuste-valor' }, valor);
  const nodo = el(
    'button',
    { type: 'button', class: 'ajuste-fila' + (peligro ? ' peligro' : ''), onclick: alPulsar },
    el('span', { class: 'ajuste-textos' }, el('span', { class: 'ajuste-nombre' }, nombre), textoValor),
    iconoFlecha()
  );
  return {
    nodo,
    poner(v) {
      if (textoValor.textContent !== v) textoValor.textContent = v;
    },
  };
}

// Una raya fina entre dos filas de una misma tarjeta.
export const separador = () => el('div', { class: 'separador', 'aria-hidden': 'true' });

// Una pregunta con sus opciones en fichas y, debajo, una pista que cambia con la elección (tamaño del texto, ambiente, comunidad).
// grupo: lo que devuelve grupoDeBotones. poner(texto) cambia la pista.
export function bloqueDeAjuste({ idEtiqueta, etiqueta, grupo, pista = '' }) {
  const textoPista = el('div', { class: 'ajuste-pista' }, pista);
  return {
    nodo: el('div', { class: 'ajuste-bloque' }, el('div', { class: 'ajuste-etiqueta', id: idEtiqueta }, etiqueta), grupo.nodo, textoPista),
    poner(texto) {
      if (textoPista.textContent !== texto) textoPista.textContent = texto;
    },
  };
}
