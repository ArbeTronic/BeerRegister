// Marea · hojas de Apoyo para compartir: el «Resumen para compartir» y la guía «Cómo acompañar a alguien».
// Las dos acaban igual: un texto que el usuario ve entero y que solo puede enviar a sus personas de confianza. «Enviar a» es un enlace «sms:» con
// el texto ya escrito: la app abre los mensajes y la persona decide si lo envía; no envía nada por su cuenta, y nada sale hasta que lo pulsa (principio 6).
// El resumen se prepara en este dispositivo con js/resumen.js; la guía lleva solo su texto, nunca datos de nadie.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { leerAjustes, leerPeriodos, leerRegistros } from './datos.js';
import { leerApoyo, ponerEnResumen } from './apoyo-datos.js';
import { leerRumbo } from './rumbo-datos.js';
import { NADA_ELEGIDO, PARTES, SIN_REGISTROS, construirResumen } from './resumen.js';
import { GUIA_PIE, GUIA_PUNTOS, GUIA_SUB, GUIA_TITULO, textoDeGuia } from './guia-datos.js';
import { enlaceEscribir } from './enlaces.js';
import { hojaDePersona } from './personas.js';
import { hojaDeCiencia } from './ciencia-hojas.js';
import { boton, cabeceraDeHoja, enlaceCiencia, enlaceDeCierre, errorDeHoja, interruptor, miniEtiqueta } from './componentes.js';

const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';
const PIE_DE_ENVIO = 'Solo a tus personas de confianza. La app no envía nada por su cuenta: abre tus mensajes con el texto ya escrito y tú decides si lo envías.';

// «Enviar a»: un botón por persona de confianza (hasta tres). Sin personas, invita a elegir una; el texto no se puede enviar a nadie más.
// actualizar({ texto, enviable, motivo }): vuelve a leer las personas y pone el texto actual en cada enlace. Si no es enviable, los botones
// no llevan enlace y al pulsarlos dicen por qué (motivo), dentro de la hoja.
function bloqueDeEnvio({ sinPersonas }) {
  const zona = el('div', { class: 'envio-zona' });
  const aviso = errorDeHoja();
  let actual = { texto: '', enviable: false, motivo: '' };

  function pintar() {
    const personas = leerApoyo().personas;
    aviso.textContent = '';
    if (personas.length === 0) {
      zona.replaceChildren(el('p', { class: 'campo-nota' }, sinPersonas), boton('Elegir persona', () => hojaDePersona({ alCambiar: pintar })));
      return;
    }
    zona.replaceChildren(
      ...personas.map((p) => {
        const texto = `Enviar a ${p.nombre}`;
        if (actual.enviable) return el('a', { class: 'pildora marino', href: enlaceEscribir(p.telefono, actual.texto) }, texto);
        // Sin enlace: no abre nada. Se queda como un botón desactivado (aria-disabled), que se puede enfocar y explica el porqué.
        return el('a', { class: 'pildora', role: 'link', 'aria-disabled': 'true', tabindex: '0', onclick: () => (aviso.textContent = actual.motivo) }, texto);
      })
    );
  }
  pintar();

  return {
    nodo: el('div', { class: 'hoja-bloque envio' }, miniEtiqueta('Enviar a'), zona, aviso, el('p', { class: 'campo-nota' }, PIE_DE_ENVIO)),
    actualizar(nuevo) {
      actual = nuevo;
      pintar();
    },
  };
}

// ---------- Resumen para compartir
export function hojaDeResumen({ alCambiar = () => {} } = {}) {
  const ajustes = leerAjustes();
  const habito = ajustes.habito;
  // Se lee todo al abrir y la hora se fija entonces: la hoja es modal, así que lo que ves es lo que se enviaría.
  const registros = leerRegistros(habito);
  const periodos = leerPeriodos(habito);
  const rumbo = leerRumbo(habito);
  const ahora = Date.now();
  const incluir = { ...leerApoyo().resumen };
  let hoja = null;
  const error = errorDeHoja();

  const interruptores = PARTES.map((p) => interruptor({ titulo: p.titulo, pista: p.pista, activo: !!incluir[p.clave], alCambiar: (valor) => cambiar(p.clave, valor) }));
  const vista = el('div', { class: 'resumen-vista' });
  const envio = bloqueDeEnvio({ sinPersonas: 'Todavía no has elegido a ninguna persona de confianza. El resumen solo se puede enviar a ellas.' });

  function cambiar(clave, valor) {
    const r = ponerEnResumen(clave, valor);
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    error.textContent = '';
    incluir[clave] = valor;
    pintar();
    alCambiar();
  }

  function pintar() {
    const resumen = construirResumen({ habito, intencion: ajustes.intencion, registros, periodos, rumbo, incluir, ahora });
    PARTES.forEach((p, i) => interruptores[i].poner({ activo: !!incluir[p.clave] }));
    // Lo estimado por la app y lo que estima el propio usuario se ven distintos (principio 5): el texto ya lo dice y el color lo refuerza.
    const clase = { estimado: ' estimada', tuyas: ' tuya' };
    vista.replaceChildren(...resumen.lineas.map((l) => el('p', { class: 'resumen-linea' + (clase[l.clave] || '') }, l.texto)));
    envio.actualizar({ texto: resumen.texto, enviable: resumen.enviable, motivo: resumen.vacio ? SIN_REGISTROS : NADA_ELEGIDO });
  }
  pintar();

  const contenido = [
    cabeceraDeHoja('Resumen para compartir', 'Tú eliges qué entra. Se prepara en este dispositivo y no sale nada hasta que tú lo envíes a una persona de confianza.'),
    el('div', { class: 'resumen-interruptores' }, interruptores.map((i) => i.nodo)),
    error,
    el('div', { class: 'caja-suave amplia' }, miniEtiqueta('Así saldrá'), vista),
    el('p', { class: 'campo-nota' }, 'Lo estimado por la app se marca siempre como estimado. Nada sale de tu dispositivo hasta que tú lo envíes.'),
    envio.nodo,
    enlaceDeCierre(() => hoja.cerrar()),
  ];
  hoja = abrirHoja({ etiqueta: 'Resumen para compartir', contenido });
  return hoja;
}

// ---------- Cómo acompañar a alguien
export function hojaDeGuia() {
  let hoja = null;
  const envio = bloqueDeEnvio({ sinPersonas: 'Todavía no has elegido a ninguna persona de confianza. La guía solo se puede enviar a ellas.' });
  envio.actualizar({ texto: textoDeGuia(), enviable: true, motivo: '' });
  const contenido = [
    cabeceraDeHoja(GUIA_TITULO, GUIA_SUB),
    el(
      'ol',
      { class: 'guia-lista' },
      GUIA_PUNTOS.map((p) => el('li', {}, el('div', { class: 'guia-titulo' }, p.titulo), el('p', {}, p.texto)))
    ),
    el('p', { class: 'campo-nota' }, GUIA_PIE),
    envio.nodo,
    enlaceCiencia(() => hojaDeCiencia('guia')),
    enlaceDeCierre(() => hoja.cerrar()),
  ];
  hoja = abrirHoja({ etiqueta: GUIA_TITULO, contenido });
  return hoja;
}
