// Marea · tarjeta «Acerca de» de Yo. La línea de estado (versión, service worker y caché) la rellena js/main.js: sirve para comprobar de un vistazo qué versión
// tienes y si la app se ha actualizado. Es una herramienta de autoconocimiento: no diagnostica ni sustituye a un profesional.
import { el } from './dom.js';
import { parrafo, seccion, subtitulo } from './componentes.js';

export function crearAcerca() {
  const estado = el('p', { id: 'estado', class: 'estado' });
  const nodo = seccion(
    { id: 'yo-acerca', etiqueta: 'Acerca de' },
    subtitulo('Marea'),
    parrafo('El nombre es provisional. Creada por ArbeTronic. Licencia: pendiente de decidir.'),
    parrafo('Es una herramienta de autoconocimiento: no diagnostica ni sustituye a un profesional.'),
    estado
  );
  return { nodo, actualizar() {} };
}
