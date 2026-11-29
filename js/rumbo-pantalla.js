// Marea · pantalla Rumbo (bloque 3 de la maqueta). El orden es el de la maqueta: Mi porqué → Mis dudas → Mi rumbo ahora → Pregunta de la
// semana (solo con «Entender») → Mis planes → Compromisos → Revisión. Todo lo que se enseña sale de los datos del propio usuario
// (principio 4): el límite y el objetivo los pone él y la app solo los compara con lo que registró, sin juzgar.
// Las cuentas están en js/rumbo.js y js/dias.js, lo que se guarda en js/rumbo-datos.js y las hojas en js/rumbo-hojas.js.
import { el } from './dom.js';
import { leerAjustes, leerPeriodos, leerRegistros } from './datos.js';
import { INTENCIONES } from './catalogo.js';
import { diasConfirmados, estadoDeCompromiso, totalDeLaSemana } from './dias.js';
import {
  LIMITE_MAXIMO,
  MOTIVOS,
  NOTA_OBJETIVO,
  OBJETIVOS_DIAS,
  SIN_OBJETIVO,
  claveDeSemana,
  compromisoDisponible,
  esOpcional,
  hayLimite,
  hayPregunta,
  mediaSemanal,
  momentosDeSenales,
  notaDeLimite,
  notaDeTuyas,
  palabraDeLimite,
  preguntaDeLaSemana,
  resumenDeDudas,
  subtituloDe,
  textoDeMedia,
  textoDePremio,
  textoDeSemana,
  textoDeSenalesParaPlanes,
  textoDeUltimaRevision,
  textoLimiteEnUnidades,
  textoSinCompromiso,
  textoSinFijar,
  tituloDeLimite,
  MAX_PLANES,
  condicionDeCompromiso,
} from './rumbo.js';
import {
  anotarMotivo,
  fijarLimite,
  fijarObjetivo,
  leerRumbo,
  ponerEscalera,
  ponerRecordar,
  quitarCompromiso,
  quitarLimite,
  quitarPlan,
} from './rumbo-datos.js';
import { avisar } from './aviso.js';
import {
  barra,
  boton,
  cabecera,
  cajaAzul,
  cajaPunteada,
  cajaSuave,
  contador,
  enlace,
  enlaceCiencia,
  filaDato,
  grupoDeBotones,
  guino,
  interruptor,
  miniEtiqueta,
  parrafo,
  seccion,
  subtitulo,
} from './componentes.js';
import { hojaDeCiencia } from './ciencia-hojas.js';
import { hojaDeIntencion } from './hojas-ajustes.js';
import { activarLimiteOpcional, hojaDeCompromiso, hojaDeDudas, hojaDeFijar, hojaDePlan, hojaDePorque, hojaDeRevision } from './rumbo-hojas.js';

const REFRESCO_MS = 60000;
const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';
const AYUDA_RECORDAR_SI = 'Lo verás en «Tengo un antojo ahora» y después de un tropiezo.';
const AYUDA_RECORDAR_NO = 'No se mostrará. Queda guardado solo para ti.';
const AYUDA_ESCALERA_SI = 'Si cumples tu límite 4 semanas seguidas, te propongo bajarlo 1. Siempre decides tú.';
const AYUDA_ESCALERA_NO = 'Apagado. El límite solo cambia cuando tú lo cambias.';

// irA(id): para ir a otra pestaña (desde la revisión: «Ver apoyo»).
export function montarRumbo(contenedor, { irA } = {}) {
  let ctx = null; // lo último que leyó actualizar(): lo usan los botones, que no deben volver a leer lo que cambió entre medias

  // Guarda con la función dada y, si no se pudo, lo dice; si se pudo, vuelve a pintar.
  const guardar = (r, mensaje = null) => {
    if (!r.ok) {
      avisar(MENSAJE_NO_GUARDADO);
      return false;
    }
    if (mensaje) avisar(mensaje);
    actualizar();
    return true;
  };

  // ---------- Cabecera
  const cab = cabecera('Rumbo', '');
  const subCabecera = cab.querySelector('.pt-sub');

  // ---------- Mi porqué
  const porqueTexto = parrafo('', { destacado: true });
  const porqueVacio = parrafo('Todavía no has escrito tu porqué. Puede ser una sola frase.', { fuerte: true });
  const recordar = interruptor({ titulo: 'Recordármelo en los momentos difíciles', activo: true, alCambiar: (v) => guardar(ponerRecordar(ctx.habito, v)) });
  const botonPorque = boton('', () => hojaDePorque({ habito: ctx.habito, alCambiar: actualizar }));
  const secPorque = seccion(
    { id: 'rumbo-porque', etiqueta: 'Mi porqué' },
    porqueTexto,
    porqueVacio,
    parrafo('Son tus palabras: la app no las corrige ni las puntúa.'),
    recordar.nodo,
    botonPorque,
    enlaceCiencia(() => hojaDeCiencia('auto'))
  );

  // ---------- Mis dudas
  const dudasResumen = el('div', { class: 'valor-fuerte' });
  const botonDudas = boton('', () => hojaDeDudas({ habito: ctx.habito, alCambiar: actualizar }));
  const secDudas = seccion(
    { id: 'rumbo-dudas', etiqueta: 'Mis dudas' },
    subtitulo('A favor y en contra, con tus palabras'),
    parrafo('Si dudas entre seguir como estás y cambiar, ponlo en dos columnas. Dudar es normal. Esta hoja solo la ves tú y la app no suma ni compara las columnas.'),
    dudasResumen,
    botonDudas,
    enlaceCiencia(() => hojaDeCiencia('dudas'))
  );

  // ---------- Mi rumbo ahora: un bloque según la intención y lo que ya esté fijado
  // Límite semanal (Moderar y Mantenerme siempre; Observar y Entender si lo activa)
  const limiteTitulo = subtitulo('');
  const limiteContador = contador({ menos: 'Bajar el número', mas: 'Subir el número', alMover: (d) => cambiarLimite(d) });
  const limiteSemana = filaDato('Esta semana');
  const limiteBarra = barra();
  const limiteMedia = parrafo('');
  const limiteNota = parrafo('');
  const limiteTuyas = parrafo('', { pequeno: true });
  const escalera = interruptor({ titulo: 'Proponerme bajar poco a poco', activo: false, alCambiar: (v) => guardar(ponerEscalera(ctx.habito, v)) });
  const quitarElLimite = enlace('Quitar el límite', () => guardar(quitarLimite(ctx.habito), 'Límite quitado. Tus datos siguen igual.'));
  const bloqueLimite = el(
    'div',
    { class: 'bloque' },
    limiteTitulo,
    limiteContador.nodo,
    el('div', { class: 'dato-grupo' }, limiteSemana.nodo, limiteBarra.nodo),
    limiteMedia,
    limiteNota,
    limiteTuyas,
    escalera.nodo,
    quitarElLimite,
    enlaceCiencia(() => hojaDeCiencia('metas'))
  );

  // Objetivo de días (Dejarlo)
  const objetivoGrupo = grupoDeBotones({
    opciones: OBJETIVOS_DIAS.map((n) => [n, String(n)]),
    forma: 'segmentos',
    idEtiqueta: 'rumbo-etiqueta-dias',
    alElegir: (n) => guardar(fijarObjetivo(ctx.habito, n), null),
  });
  const objetivoDias = filaDato('Días confirmados');
  const objetivoBarra = barra();
  const objetivoAcumulados = filaDato('Acumulados');
  const bloqueObjetivo = el(
    'div',
    { class: 'bloque' },
    subtitulo('Mi objetivo de días'),
    el('div', { class: 'sec-texto', id: 'rumbo-etiqueta-dias' }, 'Días confirmados seguidos que quiero alcanzar.'),
    objetivoGrupo.nodo,
    el('div', { class: 'dato-grupo' }, objetivoDias.nodo, objetivoBarra.nodo),
    objetivoAcumulados.nodo,
    parrafo(NOTA_OBJETIVO),
    enlaceCiencia(() => hojaDeCiencia('metas'))
  );

  // Sin objetivo (Observar y Entender, con el límite sin activar)
  const ningunoTitulo = subtitulo('');
  const ningunoTexto = parrafo('');
  const bloqueNinguno = el(
    'div',
    { class: 'bloque' },
    ningunoTitulo,
    ningunoTexto,
    boton('Poner un límite semanal (opcional)', () => activarLimiteOpcional({ habito: ctx.habito, intencion: ctx.intencion, alCambiar: actualizar }))
  );

  // Sin fijar (Moderar y Mantenerme sin límite; Dejarlo sin objetivo)
  const sinFijarTexto = el('p', {});
  const sinFijarBoton = boton('', () => hojaDeFijar({ habito: ctx.habito, intencion: ctx.intencion, tipo: ctx.intencion === 'dejarlo' ? 'objetivo' : 'limite', alCambiar: actualizar }));
  const bloqueSinFijar = cajaPunteada(miniEtiqueta('Sin fijar'), sinFijarTexto, sinFijarBoton);

  const secRumbo = seccion(
    { id: 'rumbo-ahora', etiqueta: 'Mi rumbo ahora', chip: INTENCIONES.observar.nombre },
    bloqueLimite,
    bloqueObjetivo,
    bloqueNinguno,
    bloqueSinFijar,
    enlace('Cambiar mi intención', () => hojaDeIntencion({ alCambiar: actualizar }))
  );
  const chipIntencion = secRumbo.querySelector('.chip-etiqueta');

  function cambiarLimite(delta) {
    const n = Math.max(1, Math.min(LIMITE_MAXIMO, ctx.rumbo.limite + delta));
    if (n === ctx.rumbo.limite) return;
    guardar(fijarLimite(ctx.habito, n));
  }

  // ---------- Pregunta de la semana (solo con «Entender»)
  const preguntaTexto = el('p', { class: 'sec-texto fuerte' });
  const motivos = grupoDeBotones({
    opciones: MOTIVOS.map((m) => [m, m]),
    etiqueta: 'Respuestas',
    alElegir: (m) => guardar(anotarMotivo(ctx.habito, m), `Anotado: «${m}». Es solo tuyo.`),
  });
  const secPregunta = seccion(
    { id: 'rumbo-pregunta', etiqueta: 'Pregunta de la semana' },
    preguntaTexto,
    motivos.nodo,
    parrafo('Tus respuestas son solo tuyas. Con varias semanas, Espejo puede ponerlas junto a tus horas.')
  );

  // ---------- Mis planes
  const planesSugerencia = el('div', { class: 'caja-azul' });
  const planesLista = el('div', { class: 'planes-lista' });
  const planesVacio = cajaPunteada(el('p', {}, 'Todavía no tienes ningún plan.'));
  const planesGuino = el('div', { class: 'planes-guino' });
  planesVacio.append(planesGuino);
  const botonPlan = boton('', () => {
    if (ctx.rumbo.planes.length >= MAX_PLANES) {
      avisar('Ya tienes 4 planes: quita uno para añadir otro. Es un tope para no abrumarte.');
      return;
    }
    hojaDePlan({ habito: ctx.habito, intencion: ctx.intencion, alCambiar: actualizar });
  });
  const secPlanes = seccion(
    { id: 'rumbo-planes', etiqueta: 'Mis planes' },
    subtitulo('Si pasa X, hago Y'),
    parrafo('Decide ahora, con la cabeza fría, qué harás cuando llegue el momento difícil. Tus planes se te muestran cuando los necesitas: en Hoy y en «Tengo un antojo ahora».'),
    planesSugerencia,
    planesLista,
    planesVacio,
    botonPlan,
    enlaceCiencia(() => hojaDeCiencia('plan'))
  );
  let firmaPlanes = null;

  function tarjetaDePlan(p) {
    const etiqueta = `Quitar el plan: si ${p.cuando}, entonces ${p.entonces}`;
    return cajaSuave(
      el('div', { class: 'plan-linea' }, miniEtiqueta('Si'), el('span', { class: 'plan-si' }, p.cuando)),
      el('div', { class: 'plan-linea' }, miniEtiqueta('Entonces'), el('span', { class: 'plan-entonces' }, p.entonces)),
      el(
        'div',
        { class: 'plan-pie' },
        p.origen === 'senales' ? el('span', { class: 'chip-etiqueta' }, 'Basado en tus señales') : null,
        enlace('Quitar', () => guardar(quitarPlan(ctx.habito, p.id), 'Plan quitado.'), etiqueta)
      )
    );
  }

  // ---------- Compromisos
  const compromisoNinguno = cajaPunteada(el('p', {}));
  const compromisoVacio = cajaPunteada(el('p', {}, 'Aún no tienes ningún compromiso.'), boton('Crear un compromiso', () => hojaDeCompromiso({ habito: ctx.habito, intencion: ctx.intencion, alCambiar: actualizar })));
  const compromisoCondicion = subtitulo('');
  const compromisoEstado = el('div', { class: 'sec-texto fuerte' });
  const compromisoBarra = barra();
  const compromisoPremio = el('div', { class: 'valor-fuerte' });
  const compromisoActivo = el(
    'div',
    { class: 'caja-suave amplia' },
    miniEtiqueta('Condición, de tus datos'),
    compromisoCondicion,
    compromisoEstado,
    compromisoBarra.nodo,
    miniEtiqueta('Mi autorrecompensa'),
    compromisoPremio,
    el('div', { class: 'sec-texto pequeno' }, 'Si se cumple, la app solo dirá «condición cumplida según tus datos». El premio lo das tú. Si no se cumple, lo dirá sin reproche. Si cambias tu límite o tu objetivo, el compromiso vuelve a empezar.'),
    el(
      'div',
      { class: 'fila-botones' },
      boton('Editar', () => hojaDeCompromiso({ habito: ctx.habito, intencion: ctx.intencion, alCambiar: actualizar })),
      boton('Quitar', () => guardar(quitarCompromiso(ctx.habito), 'Compromiso quitado. No se pierde nada.'))
    )
  );
  const secCompromisos = seccion(
    { id: 'rumbo-compromisos', etiqueta: 'Compromisos', chip: 'Opcional', neutro: true },
    parrafo('Una condición tuya que la app comprueba con tus datos. Puedes añadirle una autorrecompensa pactada: la das tú, la app no da premios.'),
    compromisoNinguno,
    compromisoVacio,
    compromisoActivo,
    enlaceCiencia(() => hojaDeCiencia('recomp'))
  );

  // ---------- Revisión
  const revisionUltima = el('div', { class: 'sec-texto pequeno' });
  const secRevision = seccion(
    { id: 'rumbo-revision', etiqueta: 'Revisión' },
    subtitulo('Un minuto por semana'),
    parrafo('Mira cómo va tu rumbo y decide si seguir igual, ajustarlo o cambiarlo. Sin reproches. Sin notificaciones: la revisión te espera aquí.'),
    revisionUltima,
    boton('Revisar mi rumbo', () => hojaDeRevision({ habito: ctx.habito, intencion: ctx.intencion, irA, alCambiar: actualizar }), { principal: true })
  );

  const pantalla = el(
    'div',
    { class: 'pantalla-tarjetas rumbo' },
    cab,
    secPorque,
    secDudas,
    secRumbo,
    secPregunta,
    secPlanes,
    secCompromisos,
    secRevision,
    el('p', { class: 'pt-pie' }, 'Todo lo que pones aquí se queda en este dispositivo.')
  );
  contenedor.replaceChildren(pantalla);

  // Vuelve a leer los datos y a pintar. La estructura (y el foco en los botones) no se toca; solo cambia lo que cambia.
  function actualizar() {
    const ahora = Date.now();
    const ajustes = leerAjustes();
    const { habito, intencion } = ajustes;
    const rumbo = leerRumbo(habito);
    const registros = leerRegistros(habito);
    const periodos = leerPeriodos(habito);
    ctx = { habito, intencion, rumbo, ajustes };

    subCabecera.textContent = subtituloDe(intencion);

    // Mi porqué
    const hayPorque = rumbo.porque !== '';
    porqueTexto.hidden = !hayPorque;
    porqueTexto.textContent = rumbo.porque;
    porqueVacio.hidden = hayPorque;
    recordar.poner({ activo: rumbo.recordar, pista: rumbo.recordar ? AYUDA_RECORDAR_SI : AYUDA_RECORDAR_NO });
    botonPorque.textContent = hayPorque ? 'Cambiar mi porqué' : 'Escribir mi porqué';

    // Mis dudas
    dudasResumen.textContent = resumenDeDudas(rumbo.dudas);
    botonDudas.textContent = rumbo.dudas.cambiar.length + rumbo.dudas.seguir.length === 0 ? 'Empezar mi hoja' : 'Abrir mi hoja';

    // Mi rumbo ahora
    chipIntencion.textContent = INTENCIONES[intencion].nombre;
    const dejarlo = intencion === 'dejarlo';
    const opcional = esOpcional(intencion);
    const palabra = palabraDeLimite(intencion);
    const media = mediaSemanal(registros, periodos, ahora);
    const mostrarLimite = !dejarlo && hayLimite(intencion, rumbo) && rumbo.limite !== null;
    const mostrarObjetivo = dejarlo && rumbo.objetivo !== null;
    const mostrarNinguno = opcional && !rumbo.limiteActivo;
    const mostrarSinFijar = !opcional && ((dejarlo && rumbo.objetivo === null) || (!dejarlo && rumbo.limite === null));
    bloqueLimite.hidden = !mostrarLimite;
    bloqueObjetivo.hidden = !mostrarObjetivo;
    bloqueNinguno.hidden = !mostrarNinguno;
    bloqueSinFijar.hidden = !mostrarSinFijar;

    if (mostrarLimite) {
      const semana = totalDeLaSemana(registros, periodos, ahora);
      limiteTitulo.textContent = tituloDeLimite(intencion);
      limiteContador.poner({ valor: rumbo.limite, unidad: textoLimiteEnUnidades(habito, rumbo.limite), puedeBajar: rumbo.limite > 1, puedeSubir: rumbo.limite < LIMITE_MAXIMO });
      limiteSemana.poner(textoDeSemana(semana, rumbo.limite));
      limiteBarra.poner((semana.total / rumbo.limite) * 100);
      limiteMedia.textContent = textoDeMedia(media);
      limiteNota.textContent = notaDeLimite(intencion);
      const tuyas = notaDeTuyas(semana);
      limiteTuyas.hidden = tuyas === '';
      limiteTuyas.textContent = tuyas;
      escalera.nodo.hidden = intencion !== 'moderar';
      escalera.poner({ activo: rumbo.escalera, pista: rumbo.escalera ? AYUDA_ESCALERA_SI : AYUDA_ESCALERA_NO });
      quitarElLimite.hidden = !opcional;
    }
    if (mostrarObjetivo) {
      const d = diasConfirmados(registros, ahora, { desde: rumbo.objetivoDesde, periodos });
      objetivoGrupo.poner(rumbo.objetivo);
      objetivoDias.poner(`${d.seguidos} de ${rumbo.objetivo}`);
      objetivoBarra.poner((d.seguidos / rumbo.objetivo) * 100);
      objetivoAcumulados.poner(d.acumulados === 1 ? '1 día' : `${d.acumulados} días`);
    }
    if (mostrarNinguno) {
      const s = SIN_OBJETIVO[intencion];
      ningunoTitulo.textContent = s.titulo;
      ningunoTexto.textContent = s.texto;
    }
    if (mostrarSinFijar) {
      sinFijarTexto.textContent = textoSinFijar(intencion, media);
      sinFijarBoton.textContent = dejarlo ? 'Fijar mi objetivo' : `Fijar mi ${palabra}`;
    }

    // Pregunta de la semana
    secPregunta.hidden = intencion !== 'entender';
    if (intencion === 'entender') {
      preguntaTexto.textContent = preguntaDeLaSemana(registros, ahora);
      const hay = hayPregunta(registros, ahora);
      motivos.nodo.hidden = !hay;
      const respuesta = rumbo.respuestas.find((a) => a.semana === claveDeSemana(ahora));
      motivos.poner(respuesta ? respuesta.motivo : null);
    }

    // Mis planes
    const sugerencia = textoDeSenalesParaPlanes(momentosDeSenales(registros, ahora));
    planesSugerencia.hidden = sugerencia === '';
    planesSugerencia.textContent = sugerencia;
    const firma = JSON.stringify(rumbo.planes);
    if (firma !== firmaPlanes) {
      firmaPlanes = firma;
      planesLista.replaceChildren(...rumbo.planes.map(tarjetaDePlan));
    }
    planesVacio.hidden = rumbo.planes.length > 0;
    planesGuino.replaceChildren(guino('(Un plan sin «si» es solo un deseo con buena letra.)', ajustes) || '');
    botonPlan.textContent = `Añadir un plan (${rumbo.planes.length} de ${MAX_PLANES})`;
    botonPlan.setAttribute('aria-disabled', String(rumbo.planes.length >= MAX_PLANES));

    // Compromisos
    const disponible = compromisoDisponible(intencion, rumbo);
    const tiene = !!rumbo.compromiso;
    compromisoNinguno.hidden = disponible;
    compromisoNinguno.firstChild.textContent = textoSinCompromiso(intencion, rumbo);
    compromisoVacio.hidden = !(disponible && !tiene);
    compromisoActivo.hidden = !(disponible && tiene);
    if (disponible && tiene) {
      const c = rumbo.compromiso;
      const estado = estadoDeCompromiso({ compromiso: c, intencion, limite: hayLimite(intencion, rumbo) ? rumbo.limite : null, objetivo: rumbo.objetivo }, { registros, periodos, ahora });
      compromisoCondicion.textContent = condicionDeCompromiso({ intencion, limite: rumbo.limite, objetivo: rumbo.objetivo, semanas: c.semanas, habito });
      compromisoEstado.textContent = estado.texto || '';
      compromisoBarra.poner(estado.barra || 0);
      compromisoPremio.textContent = textoDePremio(c.premio);
    }

    // Revisión
    revisionUltima.textContent = textoDeUltimaRevision(rumbo.ultimaRevision);
  }

  actualizar();
  const reloj = setInterval(actualizar, REFRESCO_MS);
  const alVolver = () => {
    if (document.visibilityState === 'visible') actualizar();
  };
  document.addEventListener('visibilitychange', alVolver);
  return () => {
    clearInterval(reloj);
    document.removeEventListener('visibilitychange', alVolver);
  };
}
