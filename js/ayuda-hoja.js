// Marea · hoja «Ayuda profesional»: servicios y teléfonos de España, cada uno con su fuente a la vista y la fecha en que se comprobó (principio 7).
// Los datos están en js/ayuda-datos.js. Lo que tiene una sola fuente, o no se pudo comprobar del todo, lo dice en el propio dato. Las llamadas y las
// webs son enlaces: solo se abren si el usuario pulsa. La comunidad se pregunta una vez, no usa la ubicación y se guarda solo en este dispositivo.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { guardarAjustes, leerAjustes } from './datos.js';
import {
  AYUDA_PIE,
  AYUDA_SUB,
  AYUDA_TITULO,
  COMUNIDAD,
  COMUNIDADES,
  FECHA_COMPROBACION_AYUDA,
  GRAVES,
  HABLAR,
  IGUALES,
  TRATAMIENTO,
  URGENTE,
  enlaceTel,
} from './ayuda-datos.js';
import { enlaceDeCierre, errorDeHoja, grupoDeBotones } from './componentes.js';
import { hojaDeCiencia } from './ciencia-hojas.js';

const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';

// Un dato de ayuda: título, texto, aviso si lo lleva («Una sola fuente»…), botón y fuente. Un número es un enlace «tel:» y una web, un enlace
// que se abre en otra pestaña; ninguno se abre solo.
function datoDeAyuda(d, { principal = false } = {}) {
  return el(
    'div',
    { class: 'caja-suave amplia ayuda-dato' },
    el('div', { class: 'ayuda-titulo' }, d.titulo),
    el('p', { class: 'ayuda-texto' }, d.texto),
    d.aviso ? el('span', { class: 'ayuda-aviso' }, d.aviso) : null,
    d.tel ? el('a', { class: principal ? 'pildora marino' : 'pildora', href: enlaceTel(d.tel), 'aria-label': d.etiqueta }, d.boton) : null,
    d.url ? el('a', { class: 'pildora', href: d.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${d.boton}: ${d.titulo}` }, d.boton) : null,
    d.fuente ? el('p', { class: 'ayuda-fuente' }, d.fuente) : null
  );
}

const bloque = (id, titulo, ...hijos) => el('section', { class: 'ayuda-bloque', 'aria-labelledby': id }, el('h3', { class: 'mini-etiqueta', id }, titulo), ...hijos);

export function hojaDeAyuda() {
  const habito = leerAjustes().habito;
  let hoja = null;

  // ---------- En tu comunidad (lo único que cambia dentro de la hoja)
  const comunidadValida = (c) => (COMUNIDADES.some((x) => x.id === c) ? c : null);
  let comunidad = comunidadValida(leerAjustes().comunidad);
  const error = errorDeHoja();
  const zonaComunidad = el('div', { class: 'ayuda-zona' });
  const chips = grupoDeBotones({
    opciones: COMUNIDADES.map((c) => [c.id, c.etiqueta]),
    idEtiqueta: 'ayuda-comunidad-etiqueta',
    alElegir: (id) => {
      const r = guardarAjustes({ comunidad: id });
      if (!r.ok) {
        error.textContent = MENSAJE_NO_GUARDADO;
        return;
      }
      error.textContent = '';
      comunidad = id;
      pintarComunidad();
    },
  });

  function pintarComunidad() {
    chips.poner(comunidad);
    const nodos = [];
    if (comunidad === 'euskadi') {
      nodos.push(datoDeAyuda(COMUNIDAD.euskadi.consejo), datoDeAyuda(COMUNIDAD.euskadi.recursos));
      if (habito === COMUNIDAD.euskadi.tabaco.solo) nodos.push(datoDeAyuda(COMUNIDAD.euskadi.tabaco));
    } else if (comunidad === 'otra') {
      nodos.push(el('p', { class: 'ayuda-texto' }, COMUNIDAD.otra));
    } else if (comunidad === 'ninguna') {
      nodos.push(el('p', { class: 'ayuda-texto' }, COMUNIDAD.noDecirlo));
    } else {
      nodos.push(el('p', { class: 'ayuda-texto' }, COMUNIDAD.sinElegir));
    }
    zonaComunidad.replaceChildren(...nodos);
  }
  pintarComunidad();

  // ---------- Armado de la hoja
  const esAlcohol = habito === 'alcohol';
  const contenido = [
    el(
      'div',
      { class: 'hoja-cabecera con-insignia' },
      el('span', { class: 'insignia-verde' }, `Datos comprobados en sus fuentes · ${FECHA_COMPROBACION_AYUDA}`),
      el('div', { class: 'hoja-titulo' }, AYUDA_TITULO),
      el('div', { class: 'hoja-sub' }, AYUDA_SUB)
    ),
    bloque('ayuda-urgente', 'Si es urgente', ...URGENTE.map((d) => datoDeAyuda(d, { principal: true }))),
    bloque('ayuda-tratamiento', 'Para empezar un tratamiento', datoDeAyuda(TRATAMIENTO)),
    bloque(
      'ayuda-comunidad',
      'En tu comunidad',
      el('p', { class: 'ayuda-texto' }, COMUNIDAD.pais),
      el('div', { class: 'hoja-pregunta', id: 'ayuda-comunidad-etiqueta' }, 'Mi comunidad'),
      chips.nodo,
      error,
      zonaComunidad
    ),
    bloque(
      'ayuda-iguales',
      IGUALES.titulo,
      ...(esAlcohol ? [datoDeAyuda(IGUALES.aa), datoDeAyuda(IGUALES.alanon)] : [el('p', { class: 'ayuda-texto' }, IGUALES.otroHabito)])
    ),
    bloque('ayuda-hablar', HABLAR.titulo, datoDeAyuda(HABLAR.esperanza)),
    esAlcohol
      ? bloque(
          'ayuda-graves',
          GRAVES.titulo,
          el('p', { class: 'ayuda-texto' }, GRAVES.texto),
          el('button', { type: 'button', class: 'enlace-ciencia', onclick: () => hojaDeCiencia(GRAVES.ficha) }, GRAVES.boton)
        )
      : null,
    el('p', { class: 'campo-nota' }, AYUDA_PIE),
    enlaceDeCierre(() => hoja.cerrar()),
  ];
  hoja = abrirHoja({ etiqueta: AYUDA_TITULO, contenido });
  return hoja;
}
