// Marea · Yo → «Privacidad» (bloque 5 de la maqueta): lo que la app hace y no hace con tus datos, el modo discreto con su «Vista previa», el bloqueo con PIN y el aviso de que no hay notificaciones.
// crearPrivacidad devuelve {nodo, actualizar(ajustes), desmontar()}, como las demás secciones de Yo.
import { el } from './dom.js';
import { MASCARA_PALABRAS, alCambiarVisto, aplicarDiscreto, privado } from './discreto.js';
import { guino, interruptor, parrafo, seccion, separador, subtitulo } from './componentes.js';
import { hayPin } from './pin.js';
import { hojaDePin } from './pin-hojas.js';

const TEXTO_LOCAL =
  'Tus datos viven en este móvil: sin cuenta, sin nube y sin estadísticas de uso. La app no envía nada sobre ti; solo sale un mensaje si tú lo envías a una persona de confianza.';
const TEXTO_SERVIDOR =
  'Al abrirla, el móvil puede pedir al servidor que aloja la app las novedades de la propia app. Como en cualquier web, ese servidor ve la petición, pero no recibe tus datos.';
const TEXTO_GUINO = 'Tus datos no tienen ni cuenta, ni nube, ni ganas de viajar: están muy a gusto en tu móvil.';
const PISTA_DISCRETO = 'Oculta cifras y palabras tuyas hasta que las tocas. Solo afecta a lo que se ve dentro de la app: no cambia su nombre ni su icono en el móvil.';
const PISTA_VISTA = { apagado: 'Así se ve ahora. Enciéndelo y toca esta muestra.', oculto: 'Toca para ver un momento.', visto: 'Se vuelve a ocultar sola.' };
const PISTA_PIN = {
  apagado: 'Un PIN de 4 cifras al abrir la app, para que nadie la abra por curiosidad. No cifra tus datos.',
  activo: 'Activo: se pide al abrir la app. Para quitarlo hace falta el PIN. No cifra tus datos.',
};
const TEXTO_SIN_AVISOS ='Sin avisos ni notificaciones: la app no te escribe por su cuenta. Lo que necesites te espera al abrirla.';

// guardar(parcial) guarda un ajuste y devuelve si se pudo (avisa de ello quien lo da); actualizar() vuelve a leer los ajustes y a pintar toda la pantalla.
export function crearPrivacidad({ guardar, actualizar }) {
  let discreto = false;
  let guinoPuesto = null;

  const modo = interruptor({
    titulo: 'Modo discreto',
    pista: PISTA_DISCRETO,
    alCambiar: (valor) => {
      if (!guardar({ discreto: valor })) return;
      aplicarDiscreto(valor);
      actualizar();
    },
  });

  // La muestra: lo mismo que hará el modo en el resto de la app, con datos de ejemplo. Un toque la enseña (lo hace el oyente de js/discreto.js).
  const pistaVista = el('span', { class: 'vp-pista' });
  const vista = el(
    'button',
    { type: 'button', class: 'vista-previa', 'data-privado-grupo': '' },
    el('span', { class: 'vp-rotulo' }, 'Vista previa'),
    el('span', { class: 'vp-linea' }, 'Esta semana: ', privado('4 de 10', '•• de ••')),
    el('span', { class: 'vp-linea' }, 'Mi porqué: ', privado('estar presente con los míos', MASCARA_PALABRAS)),
    pistaVista
  );

  // El PIN no se guarda en los ajustes: está activo si hay una huella guardada (js/pin.js). El interruptor solo cambia cuando la hoja termina bien.
  const pin = interruptor({
    titulo: 'Bloqueo con PIN',
    pista: PISTA_PIN.apagado,
    alCambiar: (valor) => hojaDePin({ modo: valor ? 'crear' : 'quitar', alTerminar: actualizar }),
  });

  const separadorDelModo = separador();
  const nodo = seccion(
    { id: 'yo-privacidad', etiqueta: 'Privacidad' },
    subtitulo('Solo en tu dispositivo'),
    parrafo(TEXTO_LOCAL),
    parrafo(TEXTO_SERVIDOR, { pequeno: true }),
    separadorDelModo,
    modo.nodo,
    vista,
    separador(),
    pin.nodo,
    separador(),
    parrafo(TEXTO_SIN_AVISOS)
  );

  function pintarVista() {
    pistaVista.textContent = !discreto ? PISTA_VISTA.apagado : vista.querySelector('.privado.visto') ? PISTA_VISTA.visto : PISTA_VISTA.oculto;
  }
  const dejarDeOir = alCambiarVisto(pintarVista);

  return {
    nodo,
    actualizar(ajustes) {
      discreto = ajustes.discreto === true;
      modo.poner({ activo: discreto });
      pintarVista();
      const conPin = hayPin();
      pin.poner({ activo: conPin, pista: conPin ? PISTA_PIN.activo : PISTA_PIN.apagado });
      // El Guiño solo está si el usuario lo ha encendido, y va aparte de las frases, con su etiqueta.
      const nuevo = guino(TEXTO_GUINO, ajustes);
      if (nuevo && !guinoPuesto) {
        separadorDelModo.before(nuevo);
        guinoPuesto = nuevo;
      } else if (!nuevo && guinoPuesto) {
        guinoPuesto.remove();
        guinoPuesto = null;
      }
    },
    desmontar: dejarDeOir,
  };
}
