// Marea · pantalla Yo (bloque 5 de la maqueta). El orden es el de la maqueta: Mi hábito → Mi pantalla → Ayuda y personas → Privacidad → Mis datos → Acerca de.
// «La app, tus ajustes y tus datos. Todo se queda en este móvil.» Cada ajuste se guarda en el momento (js/datos.js) y la pantalla vuelve a leerlos para pintarse.
// Las hojas de elegir (hábito, intención) están en js/hojas-ajustes.js; el tamaño del texto, en js/escala.js, y el ambiente del fondo, en js/ambiente.js.
import { el } from './dom.js';
import { avisar } from './aviso.js';
import { guardarAjustes, leerAjustes, leerPeriodos, leerRegistros } from './datos.js';
import { HABITOS, INTENCIONES } from './catalogo.js';
import { MAX_PERSONAS, leerApoyo } from './apoyo-datos.js';
import { COMUNIDADES } from './ayuda-datos.js';
import { ESCALAS, aplicarEscala, escalaValida } from './escala.js';
import { AMBIENTES, TEXTO_NOTA, ambienteValido, estadoDeAmbiente, textoDeAmbiente } from './ambiente.js';
import { bloqueDeAjuste, cabecera, filaDeAjuste, grupoDeBotones, interruptor, parrafo, seccion, separador } from './componentes.js';
import { MENSAJE_NO_GUARDADO, hojaDeHabito, hojaDeIntencion } from './hojas-ajustes.js';
import { crearAcerca } from './yo-acerca.js';
import { crearPrivacidad } from './yo-privacidad.js';
import { crearDatos } from './yo-datos.js';
import { aplicarDiscreto } from './discreto.js';

const PISTA_ESCALA = 'Cambia el tamaño de las letras en toda la app.';
const PISTA_GUINOS = 'Un toque de humor, siempre aparte y marcado como «Guiño». Nunca en antojos, recaídas, ayuda ni mensajes de salud.';
const PISTA_CHEQUEO = { apagado: 'Dos preguntas al empezar el día: cómo has dormido y cómo te levantas. Aparece en Hoy, sin avisos.', activo: 'Activado: aparece en Hoy por la mañana, sin avisos ni notificaciones.' };
const PISTA_COMUNIDAD = 'País: España. Se usa solo para enseñarte los recursos de tu zona en «Ayuda profesional». No usa la ubicación del móvil.';
const AVISO_CHEQUEO = 'Activado. Aparece en Hoy por la mañana, sin avisos.';

const comunidadValida = (c) => (COMUNIDADES.some((x) => x.id === c) ? c : null);
const textoDeComunidad = (c) => PISTA_COMUNIDAD + (c === null ? ' Aún no has elegido.' : c === 'ninguna' ? ' Verás solo los recursos de toda España.' : '');
const textoDePersonas = (n) => (n === 0 ? 'Ninguna elegida todavía · hasta tres' : `${n} de ${MAX_PERSONAS} · se gestionan en Apoyo`);

// irA(id): para ir a otra pestaña («Personas de confianza» lleva a Apoyo).
export function montarYo(contenedor, { irA = null } = {}) {
  let montada = true;
  // Guarda un cambio; si no se puede, lo dice y la pantalla se queda como estaba (el interruptor o la ficha no cambian).
  const guardar = (parcial) => {
    const r = guardarAjustes(parcial);
    if (!r.ok) avisar(MENSAJE_NO_GUARDADO);
    return r.ok;
  };

  // ---------- Mi hábito
  const filaHabito = filaDeAjuste({ nombre: 'Hábito activo', alPulsar: () => hojaDeHabito({ alCambiar: actualizar }) });
  const filaIntencion = filaDeAjuste({ nombre: 'Intención', alPulsar: () => hojaDeIntencion({ alCambiar: actualizar }) });
  const secHabito = seccion(
    { id: 'yo-habito', etiqueta: 'Mi hábito' },
    filaHabito.nodo,
    separador(),
    filaIntencion.nodo,
    parrafo('Un hábito activo a la vez; los datos de cada uno se guardan por separado. Cambiar de intención no borra nada.', { pequeno: true })
  );

  // ---------- Mi pantalla
  const grupoEscala = grupoDeBotones({
    opciones: Object.entries(ESCALAS).map(([id, e]) => [id, e.nombre]),
    idEtiqueta: 'yo-escala-etiqueta',
    alElegir: (id) => {
      if (!guardar({ escala: id })) return;
      aplicarEscala(id);
      actualizar();
    },
  });
  const bloqueEscala = bloqueDeAjuste({ idEtiqueta: 'yo-escala-etiqueta', etiqueta: 'Tamaño del texto', grupo: grupoEscala, pista: PISTA_ESCALA });
  const grupoAmbiente = grupoDeBotones({
    opciones: Object.entries(AMBIENTES),
    idEtiqueta: 'yo-ambiente-etiqueta',
    alElegir: (id) => {
      if (guardar({ ambiente: id })) actualizar();
    },
  });
  const bloqueAmbiente = bloqueDeAjuste({ idEtiqueta: 'yo-ambiente-etiqueta', etiqueta: 'Ambiente del fondo', grupo: grupoAmbiente });
  const interruptorGuinos = interruptor({
    titulo: 'Guiños (humor)',
    pista: PISTA_GUINOS,
    alCambiar: (valor) => {
      if (guardar({ guinos: valor })) actualizar();
    },
  });
  const interruptorChequeo = interruptor({
    titulo: 'Chequeo de la mañana',
    alCambiar: (valor) => {
      if (!guardar({ chequeo: valor })) return;
      actualizar();
      if (valor) avisar(AVISO_CHEQUEO);
    },
  });
  const secPantalla = seccion(
    { id: 'yo-pantalla', etiqueta: 'Mi pantalla' },
    bloqueEscala.nodo,
    separador(),
    bloqueAmbiente.nodo,
    parrafo(TEXTO_NOTA, { pequeno: true }),
    separador(),
    interruptorGuinos.nodo,
    separador(),
    interruptorChequeo.nodo
  );

  // ---------- Ayuda y personas
  const grupoComunidad = grupoDeBotones({
    opciones: COMUNIDADES.map((c) => [c.id, c.etiqueta]),
    idEtiqueta: 'yo-comunidad-etiqueta',
    alElegir: (id) => {
      if (guardar({ comunidad: id })) actualizar();
    },
  });
  const bloqueComunidad = bloqueDeAjuste({ idEtiqueta: 'yo-comunidad-etiqueta', etiqueta: 'Mi comunidad', grupo: grupoComunidad });
  const filaPersonas = filaDeAjuste({ nombre: 'Personas de confianza', alPulsar: () => irA && irA('apoyo') });
  const secAyuda = seccion({ id: 'yo-ayuda', etiqueta: 'Ayuda y personas' }, bloqueComunidad.nodo, separador(), filaPersonas.nodo);

  const privacidad = crearPrivacidad({ guardar, actualizar });
  const datos = crearDatos({ alCambiarDatos: tras });
  const acerca = crearAcerca();
  const secciones = [privacidad, datos, acerca];

  contenedor.replaceChildren(
    el('div', { class: 'pantalla-tarjetas yo' }, cabecera('Yo', 'La app, tus ajustes y tus datos. Todo se queda en este móvil.'), secHabito, secPantalla, secAyuda, ...secciones.map((s) => s.nodo))
  );

  // Tras recuperar una copia o borrar todo, los ajustes de pantalla pueden ser otros (tamaño del texto, modo discreto): se aplican y se vuelve a pintar.
  function tras() {
    const ajustes = leerAjustes();
    aplicarEscala(ajustes.escala);
    aplicarDiscreto(ajustes.discreto);
    actualizar();
  }

  // Vuelve a leer los ajustes y a pintar.
  function actualizar() {
    if (!montada) return;
    const ajustes = leerAjustes();
    filaHabito.poner((HABITOS[ajustes.habito] || HABITOS.otro).nombre);
    filaIntencion.poner((INTENCIONES[ajustes.intencion] || INTENCIONES.observar).nombre);
    grupoEscala.poner(escalaValida(ajustes.escala));
    const ambiente = ambienteValido(ajustes.ambiente);
    grupoAmbiente.poner(ambiente);
    // El estado del fondo (peor, estable o mejor) solo hace falta para describir Refleja y Acompaña.
    const estado = ambiente === 'neutro' ? null : estadoDeAmbiente({ registros: leerRegistros(), periodos: leerPeriodos(), ahora: Date.now(), habito: ajustes.habito });
    bloqueAmbiente.poner(textoDeAmbiente(ambiente, estado));
    interruptorGuinos.poner({ activo: ajustes.guinos === true });
    interruptorChequeo.poner({ activo: ajustes.chequeo === true, pista: ajustes.chequeo === true ? PISTA_CHEQUEO.activo : PISTA_CHEQUEO.apagado });
    const comunidad = comunidadValida(ajustes.comunidad);
    grupoComunidad.poner(comunidad);
    bloqueComunidad.poner(textoDeComunidad(comunidad));
    filaPersonas.poner(textoDePersonas(leerApoyo().personas.length));
    for (const s of secciones) s.actualizar(ajustes);
  }

  actualizar();
  return () => {
    montada = false;
    for (const s of secciones) if (s.desmontar) s.desmontar();
  };
}
