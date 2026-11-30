// Marea · hoja «Chequeo de la mañana»: dos preguntas, las dos opcionales («¿Cómo has dormido?» y «¿Cómo te levantas?»).
// Se guarda solo en este móvil. No es un test ni un diagnóstico. No lleva Guiño: es de salud, y el humor no entra ahí (CLAUDE.md).
// Pulsar otra vez la opción elegida la quita: lo que no se quiere contestar se deja en blanco.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { botonesDeHoja, cabeceraDeHoja, errorDeHoja, grupoDeBotones, parrafo } from './componentes.js';
import { DESPERTAR, SUENO, guardarChequeo } from './chequeos-datos.js';

export const SUB = 'Dos preguntas, sin prisa. Solo para ti. Lo que no quieras contestar, déjalo en blanco.';
export const NOTA = 'Se guarda solo en este móvil. No es un test ni un diagnóstico.';
export const AVISO_SIN_ELEGIR = 'No has elegido nada. Puedes hacerlo otro día.';
export const AVISO_GUARDADO = 'Chequeo guardado, solo en este móvil.';
export const NO_SE_PUDO_GUARDAR = 'No se ha podido guardar el chequeo. Revisa que el navegador deje a la app guardar datos.';

// alGuardar: lo que hay que volver a pintar cuando se guarda un chequeo (la tarjeta de Hoy). alCerrar: cuando la hoja ya se ha cerrado.
export function hojaDeChequeo({ alGuardar = () => {}, alCerrar = () => {} } = {}) {
  let sueno = null;
  let despertar = null;
  let hoja = null;
  const error = errorDeHoja();

  const grupoSueno = grupoDeBotones({
    opciones: Object.entries(SUENO),
    idEtiqueta: 'chequeo-sueno',
    alElegir: (valor) => {
      sueno = sueno === valor ? null : valor;
      grupoSueno.poner(sueno);
      error.textContent = '';
    },
  });
  const grupoDespertar = grupoDeBotones({
    opciones: Object.entries(DESPERTAR),
    idEtiqueta: 'chequeo-despertar',
    alElegir: (valor) => {
      despertar = despertar === valor ? null : valor;
      grupoDespertar.poner(despertar);
      error.textContent = '';
    },
  });
  grupoSueno.poner(sueno);
  grupoDespertar.poner(despertar);

  // Sin ninguna respuesta no se guarda nada y se dice. Si el navegador no deja guardar, se dice dentro de la hoja y la hoja sigue abierta.
  function guardar() {
    if (sueno === null && despertar === null) {
      hoja.cerrar();
      avisar(AVISO_SIN_ELEGIR);
      return;
    }
    const r = guardarChequeo({ sueno, despertar });
    if (!r.ok) {
      error.textContent = NO_SE_PUDO_GUARDAR;
      return;
    }
    hoja.cerrar();
    alGuardar();
    avisar(AVISO_GUARDADO);
  }

  const pregunta = (id, texto, grupo) => el('div', { class: 'chequeo-pregunta' }, el('div', { class: 'hoja-pregunta', id }, texto), grupo.nodo);
  const contenido = [
    cabeceraDeHoja('Chequeo de la mañana', SUB),
    pregunta('chequeo-sueno', '¿Cómo has dormido?', grupoSueno),
    pregunta('chequeo-despertar', '¿Cómo te levantas?', grupoDespertar),
    parrafo(NOTA, { pequeno: true }),
    error,
    botonesDeHoja({ principal: 'Guardar', alPrincipal: guardar, secundario: 'Ahora no', alSecundario: () => hoja.cerrar() }),
  ];
  hoja = abrirHoja({ etiqueta: 'Chequeo de la mañana', contenido, alCerrar });
  return hoja;
}
