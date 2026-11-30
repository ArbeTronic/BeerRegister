// Marea · el «Dato de salud» de Hoy (bloque 1 de la maqueta). Un aviso corto, solo con alcohol y la intención «Dejarlo», y solo cuando los
// datos del propio usuario lo justifican (js/dias.js: tocaElAvisoDeSalud). Tono neutro, sin humor (principio de tono: salud) y se puede cerrar.
// «Entendido» lo cierra para siempre (queda en los ajustes); el texto sigue disponible en Apoyo → Ayuda profesional → «Casos graves».
// crearAvisoDeSalud devuelve el nodo y poner(visible): quien lo usa decide cuándo toca (Hoy lo vuelve a decidir con cada actualización).
import { el } from './dom.js';
import { guardarAjustes } from './datos.js';
import { hojaDeAyuda } from './ayuda-hoja.js';
import { miniEtiqueta } from './componentes.js';
import { avisar } from './aviso.js';
import { NO_SE_PUDO_GUARDAR } from './chequeo-tarjetas.js';

export const ETIQUETA_AVISO = 'Dato de salud';
export const TEXTO_AVISO = 'Si has bebido casi a diario durante mucho tiempo, dejarlo de golpe puede provocar síntomas de abstinencia. Es mejor hacerlo con apoyo médico.';
export const BOTON_VER_AYUDA = 'Ver ayuda';
export const BOTON_ENTENDIDO = 'Entendido';
export const AVISO_CERRADO = 'Vale. Lo puedes volver a leer en Apoyo, en «Ayuda profesional».';

// irA(id): «Ver ayuda» lleva a Apoyo y abre allí la hoja de ayuda (sin irA, la abre donde está).
// alCerrar(): Hoy vuelve a pintarse sin el aviso y le busca sitio al foco.
export function crearAvisoDeSalud({ irA = null, alCerrar = () => {} } = {}) {
  const etiqueta = miniEtiqueta(ETIQUETA_AVISO);
  etiqueta.id = 'aviso-salud-etiqueta';
  const verAyuda = el(
    'button',
    {
      type: 'button',
      class: 'aviso-ayuda',
      onclick: () => {
        if (irA) irA('apoyo');
        hojaDeAyuda();
      },
    },
    BOTON_VER_AYUDA
  );
  const entendido = el('button', { type: 'button', class: 'aviso-cerrar', onclick: () => cerrar() }, BOTON_ENTENDIDO);
  const nodo = el(
    'div',
    { class: 'aviso-salud', role: 'note', 'aria-labelledby': 'aviso-salud-etiqueta', hidden: true },
    etiqueta,
    el('p', { class: 'aviso-salud-texto' }, TEXTO_AVISO),
    el('div', { class: 'aviso-salud-botones' }, verAyuda, entendido)
  );

  // Si no se puede guardar, el aviso se queda y se dice (no se finge que se cerró).
  function cerrar() {
    const r = guardarAjustes({ avisoSaludCerrado: true });
    if (!r.ok) {
      avisar(NO_SE_PUDO_GUARDAR);
      return;
    }
    alCerrar();
    avisar(AVISO_CERRADO);
  }

  return {
    nodo,
    poner(visible) {
      nodo.hidden = !visible;
    },
  };
}
