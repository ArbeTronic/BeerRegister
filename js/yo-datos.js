// Marea · Yo → «Mis datos» (bloque 5 de la maqueta): la copia de seguridad (guardar y recuperar un archivo) y los dos borrados («Mis antojos» y todo).
// Lo que se hace aquí es siempre lo que el usuario pide en ese momento: guardar una copia descarga un archivo, recuperar pide uno y borrar pide confirmación.
// crearDatos devuelve {nodo, actualizar(ajustes)}. alCambiarDatos(): lo llama después de recuperar o borrar, para que Yo vuelva a leer y a pintar.
import { avisar } from './aviso.js';
import { borrarTodo, guardarAjustes, leerPeriodos, leerRegistros } from './datos.js';
import { borrarAntojos, leerAntojos } from './apoyo-datos.js';
import { HABITOS } from './catalogo.js';
import { MENSAJES_RECUPERAR, TAMANO_MAXIMO, crearCopia, recuperarCopia, textoDeUltimaCopia } from './copia.js';
import { descargarTexto, pedirArchivo, textoDeArchivo } from './archivo.js';
import { hojaDeConfirmar } from './confirmar.js';
import { hojaDeRegistros } from './registros-hoja.js';
import { textoDeFilaRegistros } from './registros-datos.js';
import { boton, filaDeAjuste, parrafo, seccion, separador, subtitulo } from './componentes.js';
import { el } from './dom.js';

const TEXTO_COPIA = 'Un archivo con todo lo tuyo, que guardas tú donde quieras. Sirve también para cambiar de móvil.';
const NOTA_COPIA = 'Lleva todo: registros, estimaciones, planes, tu porqué, personas de confianza y «Mis antojos». El archivo no va cifrado: guárdalo donde tú decidas.';
const NO_SE_PUDO_LEER = 'No se ha podido leer lo guardado en este móvil, así que no se ha creado la copia. Revisa que el navegador deje a la app guardar datos.';
const NO_SE_PUDO_BORRAR = 'No se ha podido borrar todo: puede que quede algo guardado. Vuelve a intentarlo.';
const NO_SE_PUDO_BORRAR_ANTOJOS = 'No se ha podido borrar: el navegador no deja a la app cambiar lo guardado. No se ha quitado nada.';

const textoDeAntojos = (n) => (n === 0 ? 'No hay ninguno guardado' : n === 1 ? '1 guardado en este móvil' : `${n} guardados en este móvil`);

export function crearDatos({ alCambiarDatos }) {
  // ---------- Copia de seguridad
  const cuando = el('p', { class: 'sec-texto fuerte copia-cuando' });

  function guardarCopia() {
    const ahora = Date.now();
    const copia = crearCopia(ahora);
    if (!copia.ok) {
      avisar(NO_SE_PUDO_LEER);
      return;
    }
    descargarTexto(copia.texto, copia.nombre);
    // La hora de «Última copia» se anota con el archivo ya fuera. Si no se puede anotar, el archivo existe igualmente y se dice.
    const anotada = guardarAjustes({ ultimaCopia: ahora }).ok;
    avisar(`Copia creada: ${copia.nombre}. El navegador la guarda en las descargas.${anotada ? '' : ' No se ha podido anotar la hora de la última copia.'}`);
    if (anotada) alCambiarDatos();
  }

  function recuperarDeArchivo() {
    hojaDeConfirmar({
      titulo: 'Recuperar una copia',
      texto: 'Elige un archivo de copia. Lo que hay ahora en este móvil se sustituye por lo que traiga el archivo.',
      nota: 'Si dudas, guarda antes una copia de lo de ahora.',
      ir: 'Elegir archivo…',
      // El selector de archivos se abre dentro del toque (pedirArchivo lo necesita); el resto ocurre cuando el usuario elige uno.
      alIr: (hoja) =>
        pedirArchivo(async (archivo) => {
          if (archivo.size > TAMANO_MAXIMO) {
            hoja.error(MENSAJES_RECUPERAR.grande);
            return;
          }
          let texto;
          try {
            texto = await textoDeArchivo(archivo);
          } catch {
            hoja.error(MENSAJES_RECUPERAR['sin-lectura']);
            return;
          }
          const r = recuperarCopia(texto);
          if (!r.ok) {
            hoja.error(MENSAJES_RECUPERAR[r.motivo] || MENSAJES_RECUPERAR.formato);
            return;
          }
          hoja.cerrar();
          avisar('Copia recuperada. Ahora ves lo que traía el archivo.');
          alCambiarDatos();
        }),
    });
  }

  // ---------- Borrar «Mis antojos» (los del hábito activo, como los que se ven en Apoyo)
  let habito = null;
  let cuantos = 0;
  const filaAntojos = filaDeAjuste({
    nombre: 'Borrar «Mis antojos»',
    alPulsar: () => {
      if (cuantos === 0) {
        avisar('No hay ningún antojo guardado.');
        return;
      }
      const delHabito = habito;
      hojaDeConfirmar({
        titulo: 'Borrar «Mis antojos»',
        texto: cuantos === 1 ? 'Se quita de este móvil la espera guardada, con su día, su hora y cómo acabó.' : `Se quitan de este móvil las ${cuantos} esperas guardadas, con su día, su hora y cómo acabaron.`,
        nota: 'No se puede deshacer. Si guardaste una copia de seguridad, siguen en ella.' + (hayDeOtrosHabitos(delHabito) ? ' Los de otros hábitos no se tocan.' : ''),
        ir: 'Borrar mis antojos',
        alIr: (hoja) => {
          if (!borrarAntojos(delHabito).ok) {
            hoja.error(NO_SE_PUDO_BORRAR_ANTOJOS);
            return;
          }
          hoja.cerrar();
          avisar('Antojos borrados de este móvil.');
          alCambiarDatos();
        },
      });
    },
  });
  const hayDeOtrosHabitos = (delHabito) => Object.keys(HABITOS).some((h) => h !== delHabito && leerAntojos(h).length > 0);

  // ---------- Borrar todos mis datos
  const filaTodo = filaDeAjuste({
    nombre: 'Borrar todos mis datos',
    valor: 'Registros, planes, porqué, personas y antojos. No se puede deshacer.',
    peligro: true,
    alPulsar: () =>
      hojaDeConfirmar({
        titulo: 'Borrar todos mis datos',
        texto: 'Se borran de este móvil tus registros, estimaciones, planes, tu porqué, tus personas de confianza y tus antojos guardados.',
        nota: 'No se puede deshacer. Si tienes una copia de seguridad, podrás recuperarla.',
        ir: 'Borrar todo',
        alIr: (hoja) => {
          if (!borrarTodo().ok) {
            hoja.error(NO_SE_PUDO_BORRAR);
            return;
          }
          hoja.cerrar();
          avisar('Datos borrados de este móvil.');
          alCambiarDatos();
        },
      }),
  });

  // ---------- Mis registros: la lista por días, para revisar o quitar
  const filaRegistros = filaDeAjuste({ nombre: 'Mis registros', alPulsar: () => hojaDeRegistros({ alCambiar: alCambiarDatos }) });

  const nodo = seccion(
    { id: 'yo-datos', etiqueta: 'Mis datos' },
    filaRegistros.nodo,
    separador(),
    subtitulo('Copia de seguridad'),
    parrafo(TEXTO_COPIA),
    cuando,
    boton('Guardar una copia', guardarCopia, { principal: true }),
    boton('Recuperar de un archivo', recuperarDeArchivo),
    parrafo(NOTA_COPIA, { pequeno: true }),
    separador(),
    filaAntojos.nodo,
    separador(),
    filaTodo.nodo
  );

  return {
    nodo,
    actualizar(ajustes) {
      cuando.textContent = textoDeUltimaCopia(ajustes.ultimaCopia, Date.now());
      habito = ajustes.habito;
      filaRegistros.poner(textoDeFilaRegistros(leerRegistros(habito).length + leerPeriodos(habito).length > 0));
      cuantos = leerAntojos(habito).length;
      filaAntojos.poner(textoDeAntojos(cuantos));
    },
  };
}
