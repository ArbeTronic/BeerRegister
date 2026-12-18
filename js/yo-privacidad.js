// Marea · Yo → «Privacidad» (bloque 5 de la maqueta): lo que la app hace y no hace con tus datos, el bloqueo con PIN y el aviso de que no hay notificaciones.
// crearPrivacidad devuelve {nodo, actualizar(ajustes), desmontar()}, como las demás secciones de Yo.
import { el } from './dom.js';
import { guino, interruptor, parrafo, seccion, separador, subtitulo } from './componentes.js';
import { hayPin } from './pin.js';
import { hojaDePin } from './pin-hojas.js';

const TEXTO_LOCAL =
  'Tus datos viven en este móvil: sin cuenta, sin nube y sin estadísticas de uso. La app no envía nada sobre ti; solo sale un mensaje si tú lo envías a una persona de confianza.';
const TEXTO_SERVIDOR =
  'Al abrirla, el móvil puede pedir al servidor que aloja la app las novedades de la propia app. Como en cualquier web, ese servidor ve la petición, pero no recibe tus datos.';
const TEXTO_GUINO = 'Tus datos no tienen ni cuenta, ni nube, ni ganas de viajar: están muy a gusto en tu móvil.';
const PISTA_PIN = {
  apagado: 'Un PIN de 4 cifras al abrir la app, para que nadie la abra por curiosidad. No cifra tus datos.',
  activo: 'Activo: se pide al abrir la app. Para quitarlo hace falta el PIN. No cifra tus datos.',
};
const TEXTO_SIN_AVISOS ='Sin avisos ni notificaciones: la app no te escribe por su cuenta. Lo que necesites te espera al abrirla.';

// actualizar() vuelve a leer los ajustes y a pintar toda la pantalla.
export function crearPrivacidad({ actualizar }) {
  let guinoPuesto = null;

  // El PIN no se guarda en los ajustes: está activo si hay una huella guardada (js/pin.js). El interruptor solo cambia cuando la hoja termina bien.
  const pin = interruptor({
    titulo: 'Bloqueo con PIN',
    pista: PISTA_PIN.apagado,
    alCambiar: (valor) => hojaDePin({ modo: valor ? 'crear' : 'quitar', alTerminar: actualizar }),
  });

  const separadorDelPin = separador();
  const nodo = seccion(
    { id: 'yo-privacidad', etiqueta: 'Privacidad' },
    subtitulo('Solo en tu dispositivo'),
    parrafo(TEXTO_LOCAL),
    parrafo(TEXTO_SERVIDOR, { pequeno: true }),
    separadorDelPin,
    pin.nodo,
    separador(),
    parrafo(TEXTO_SIN_AVISOS)
  );

  return {
    nodo,
    actualizar(ajustes) {
      const conPin = hayPin();
      pin.poner({ activo: conPin, pista: conPin ? PISTA_PIN.activo : PISTA_PIN.apagado });
      // El Guiño solo está si el usuario lo ha encendido, y va aparte de las frases, con su etiqueta.
      const nuevo = guino(TEXTO_GUINO, ajustes);
      if (nuevo && !guinoPuesto) {
        separadorDelPin.before(nuevo);
        guinoPuesto = nuevo;
      } else if (!nuevo && guinoPuesto) {
        guinoPuesto.remove();
        guinoPuesto = null;
      }
    },
    desmontar() {},
  };
}
