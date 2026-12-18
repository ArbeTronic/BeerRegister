// Marea · tarjeta «Acerca de» de Yo. La línea de estado (versión, service worker y caché) la rellena js/main.js: sirve para comprobar de un vistazo qué versión
// tienes y si la app se ha actualizado. Es una herramienta de autoconocimiento: no diagnostica ni sustituye a un profesional.
import { NOMBRE } from './nombre.js';
import { el } from './dom.js';
import { filaDeAjuste, parrafo, seccion, separador, subtitulo } from './componentes.js';
import { leerAjustes } from './datos.js';
import { hojaDeLista } from './ciencia-lista.js';

export function crearAcerca() {
  const estado = el('p', { id: 'estado', class: 'estado' });
  // La lista de fichas es la del hábito que haya al tocar: las dos fichas del alcohol solo salen con el alcohol.
  const ciencia = filaDeAjuste({ nombre: 'Ciencia en la app', valor: 'Las ideas de las que sale lo que ves, con su fuente', alPulsar: () => hojaDeLista(leerAjustes().habito) });
  const nodo = seccion(
    { id: 'yo-acerca', etiqueta: 'Acerca de' },
    ciencia.nodo,
    separador(),
    subtitulo(NOMBRE),
    parrafo('El nombre es provisional. Creada por ArbeTronic. Licencia: pendiente de decidir.'),
    parrafo('Es una herramienta de autoconocimiento: no diagnostica ni sustituye a un profesional.'),
    estado
  );
  return { nodo, actualizar() {} };
}
