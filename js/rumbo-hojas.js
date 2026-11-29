// Marea · hojas de Rumbo (bloque 3 de la maqueta): mi porqué, mis dudas, fijar el primer límite u objetivo, un plan «si pasa X, hago Y»,
// el compromiso y la revisión semanal. Cada hoja lee los datos al abrirse (es modal: mientras está abierta nada más los cambia), guarda
// con js/rumbo-datos.js y, al acabar, avisa a la pantalla que la abrió (alCambiar) para que vuelva a leer.
// Si guardar falla, lo dice dentro de la hoja: el aviso de abajo quedaría tapado por ella. Nada se borra por su cuenta (principio 3).
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { leerAjustes, leerPeriodos, leerRegistros } from './datos.js';
import { diasConfirmados } from './dias.js';
import {
  DUDAS_IDEAS,
  LIMITE_MAXIMO,
  MAX_DUDA,
  MAX_DUDAS,
  MAX_PORQUE,
  NOTA_OBJETIVO,
  OBJETIVOS_DIAS,
  PORQUE_IDEAS,
  PREMIOS,
  anadirIdea,
  condicionDeCompromiso,
  esOpcional,
  hayLimite,
  mediaSemanal,
  momentosDeSenales,
  momentosFijos,
  palabraDeLimite,
  respuestasFijas,
  revision,
  textoDePlan,
  textoLimiteEnUnidades,
  textoSinFijar,
  tieneIdea,
} from './rumbo.js';
import {
  agregarPlan,
  anotarRevision,
  fijarLimite,
  fijarObjetivo,
  guardarCompromiso,
  leerRumbo,
  ponerDudas,
  ponerPorque,
} from './rumbo-datos.js';
import { botonesDeHoja, cabeceraDeHoja, enlaceCiencia, errorDeHoja, grupoDeBotones, guino, parrafo } from './componentes.js';
import { hojaDeCiencia } from './ciencia-hojas.js';
import { hojaDeIntencion } from './hojas-ajustes.js';
import { mayuscula } from './espejo.js';

const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';

// ---------- Mi porqué
// Texto libre del usuario (hasta MAX_PORQUE letras). Las «ideas para empezar» solo añaden una frase al final si él las toca;
// la app no corrige ni puntúa lo que escribe.
export function hojaDePorque({ habito, alCambiar }) {
  const rumbo = leerRumbo(habito);
  let hoja = null;
  const campo = el('textarea', { class: 'campo-texto', id: 'porque-texto', rows: '4', maxlength: String(MAX_PORQUE), 'aria-label': 'Mi porqué, con tus palabras', 'aria-describedby': 'porque-letras' });
  campo.value = rumbo.porque;
  const letras = el('div', { class: 'contador-letras', id: 'porque-letras' });
  const estado = el('p', { class: 'campo-nota', role: 'status' });
  const error = errorDeHoja();
  const contarLetras = () => (letras.textContent = `${campo.value.length} de ${MAX_PORQUE} letras`);
  contarLetras();
  campo.addEventListener('input', () => {
    contarLetras();
    estado.textContent = '';
  });

  const anadir = (idea) => () => {
    if (tieneIdea(campo.value, idea)) {
      estado.textContent = 'Ya está en tu texto.';
      return;
    }
    const nuevo = anadirIdea(campo.value, idea);
    if (nuevo.length > MAX_PORQUE) {
      estado.textContent = 'No cabe: tu texto ya es largo. Puedes acortarlo.';
      return;
    }
    campo.value = nuevo;
    contarLetras();
    estado.textContent = 'Añadido a tu texto. Puedes cambiarlo como quieras.';
  };
  const ideas = PORQUE_IDEAS.map((i) => el('button', { type: 'button', class: 'ficha', onclick: anadir(i.texto) }, i.texto));

  const guardar = () => {
    const r = ponerPorque(habito, campo.value);
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    const vacio = campo.value.trim() === '';
    hoja.cerrar();
    avisar(vacio ? 'Tu porqué queda vacío. Puedes escribirlo cuando quieras.' : 'Tu porqué está guardado, solo en este dispositivo.');
    if (alCambiar) alCambiar();
  };

  const contenido = [
    cabeceraDeHoja('Mi porqué', 'Lo que te mueve, con tus palabras. No hay respuestas correctas.'),
    campo,
    letras,
    el('div', { class: 'hoja-pregunta', id: 'porque-ideas' }, 'Ideas para empezar'),
    el('div', { class: 'fichas', role: 'group', 'aria-labelledby': 'porque-ideas' }, ideas),
    estado,
    error,
    botonesDeHoja({ principal: 'Guardar', alPrincipal: guardar, alSecundario: () => hoja.cerrar() }),
  ];
  hoja = abrirHoja({ etiqueta: 'Mi porqué', contenido });
  return hoja;
}

// ---------- Mis dudas
// Dos columnas con las palabras del usuario (a favor de cambiar y a favor de seguir igual). La app no las suma ni las compara.
// Cada cambio se guarda al momento. «Vaciar» se puede deshacer mientras la hoja sigue abierta.
const COLUMNAS = [
  ['cambiar', 'A favor de cambiar'],
  ['seguir', 'A favor de seguir igual'],
];
const mismaFrase = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function hojaDeDudas({ habito, alCambiar }) {
  let dudas = leerRumbo(habito).dudas;
  let hoja = null;
  const estado = el('p', { class: 'campo-nota', role: 'status' });
  const error = errorDeHoja();
  const refs = {};

  function guardar(nuevas, mensaje = '') {
    const r = ponerDudas(habito, nuevas);
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return false;
    }
    error.textContent = '';
    dudas = nuevas;
    estado.replaceChildren(mensaje);
    pintar();
    if (alCambiar) alCambiar();
    return true;
  }

  function agregar(clave, texto) {
    const frase = texto.trim().slice(0, MAX_DUDA);
    if (!frase) {
      estado.textContent = 'Escribe una frase primero.';
      return false;
    }
    if (dudas[clave].some((x) => mismaFrase(x, frase))) {
      estado.textContent = 'Esa frase ya está en la columna.';
      return false;
    }
    if (dudas[clave].length >= MAX_DUDAS) {
      estado.textContent = `Hay sitio para ${MAX_DUDAS} por columna. Quita una para añadir otra.`;
      return false;
    }
    return guardar({ ...dudas, [clave]: [...dudas[clave], frase] });
  }

  const quitar = (clave, i) => () => guardar({ ...dudas, [clave]: dudas[clave].filter((_, j) => j !== i) });

  function vaciar() {
    if (!dudas.cambiar.length && !dudas.seguir.length) return;
    const antes = dudas;
    const deshacer = el('button', { type: 'button', class: 'enlace', onclick: () => guardar(antes, 'Frases recuperadas.') }, 'Deshacer');
    if (guardar({ cambiar: [], seguir: [] })) estado.replaceChildren('Hoja vaciada. ', deshacer);
  }

  for (const [clave, titulo] of COLUMNAS) {
    const lista = el('ul', { class: 'dudas-lista', 'aria-label': titulo });
    const campo = el('input', { type: 'text', class: 'campo-linea', maxlength: String(MAX_DUDA), placeholder: 'Escribe una frase', 'aria-label': `Añadir a «${titulo}»` });
    const formulario = el(
      'form',
      {
        class: 'dudas-nueva',
        onsubmit: (e) => {
          e.preventDefault();
          if (agregar(clave, campo.value)) campo.value = '';
        },
      },
      campo,
      el('button', { type: 'submit', class: 'pildora' }, 'Añadir')
    );
    const ideas = el('div', { class: 'fichas', role: 'group', 'aria-label': `Ideas para «${titulo}»` });
    refs[clave] = { lista, ideas, campo };
    refs[clave].columna = el('div', { class: 'dudas-columna' }, el('h3', {}, titulo), lista, formulario, ideas);
  }
  const vaciarBoton = el('button', { type: 'button', class: 'pildora', onclick: vaciar }, 'Vaciar');

  function pintar() {
    for (const [clave] of COLUMNAS) {
      const { lista, ideas } = refs[clave];
      lista.replaceChildren(
        ...dudas[clave].map((frase, i) =>
          el('li', {}, el('span', { class: 'frase' }, frase), el('button', { type: 'button', class: 'enlace', 'aria-label': `Quitar: ${frase}`, onclick: quitar(clave, i) }, 'Quitar'))
        )
      );
      ideas.replaceChildren(
        ...DUDAS_IDEAS[clave].filter((e) => !dudas[clave].some((x) => mismaFrase(x, e))).map((e) => el('button', { type: 'button', class: 'ficha', onclick: () => agregar(clave, e) }, e))
      );
      ideas.hidden = ideas.children.length === 0;
    }
    vaciarBoton.setAttribute('aria-disabled', String(!dudas.cambiar.length && !dudas.seguir.length));
  }

  pintar();
  const contenido = [
    cabeceraDeHoja('Mis dudas', 'Dos columnas, con tus palabras. No hay una columna correcta: dudar es normal.'),
    el('div', { class: 'dudas-columnas' }, COLUMNAS.map(([clave]) => refs[clave].columna)),
    el('p', { class: 'campo-nota' }, 'Escribes tus propias frases o tocas una idea para añadirla. Se guarda al momento, solo en este dispositivo.'),
    estado,
    error,
    el('div', { class: 'hoja-botones' }, el('button', { type: 'button', class: 'principal', onclick: () => hoja.cerrar() }, 'Listo'), vaciarBoton),
  ];
  hoja = abrirHoja({ etiqueta: 'Mis dudas', contenido });
  return hoja;
}

// ---------- Fijar el primer límite u objetivo
// Con el límite, el número lo escribe el usuario; si hay media de sus semanas completas, se propone como punto de partida (es suya,
// no de nadie más: principio 4). Con el objetivo de días elige entre 7, 14, 30, 60 y 90, sin ninguno marcado de antemano.
export function hojaDeFijar({ habito, intencion, tipo, alCambiar }) {
  const ahora = Date.now();
  const rumbo = leerRumbo(habito);
  let hoja = null;
  const error = errorDeHoja();

  if (tipo === 'objetivo') {
    let elegido = rumbo.objetivo;
    const grupo = grupoDeBotones({
      opciones: OBJETIVOS_DIAS.map((n) => [n, String(n)]),
      forma: 'segmentos',
      idEtiqueta: 'fijar-dias',
      alElegir: (n) => {
        elegido = n;
        grupo.poner(n);
        error.textContent = '';
      },
    });
    grupo.poner(elegido);
    const guardar = () => {
      if (elegido === null) {
        error.textContent = 'Elige cuántos días.';
        return;
      }
      const r = fijarObjetivo(habito, elegido, ahora);
      if (!r.ok) {
        error.textContent = MENSAJE_NO_GUARDADO;
        return;
      }
      hoja.cerrar();
      avisar(`Objetivo: ${elegido} días confirmados seguidos. Es tuyo y lo puedes mover.`);
      if (alCambiar) alCambiar();
    };
    hoja = abrirHoja({
      etiqueta: 'Fijar mi objetivo de días',
      contenido: [
        cabeceraDeHoja('Fijar mi objetivo de días', textoSinFijar('dejarlo', { ok: false })),
        el('div', { class: 'hoja-pregunta', id: 'fijar-dias' }, 'Días confirmados seguidos que quiero alcanzar.'),
        grupo.nodo,
        el('p', { class: 'campo-nota' }, NOTA_OBJETIVO),
        error,
        botonesDeHoja({ principal: 'Guardar', alPrincipal: guardar, alSecundario: () => hoja.cerrar() }),
      ],
    });
    return hoja;
  }

  const media = mediaSemanal(leerRegistros(habito), leerPeriodos(habito), ahora);
  const palabra = palabraDeLimite(intencion);
  const opcional = esOpcional(intencion);
  const titulo = opcional ? 'Poner un límite semanal (opcional)' : `Fijar mi ${palabra} semanal`;
  const inicial = rumbo.limite !== null ? rumbo.limite : media.ok ? Math.max(1, Math.min(LIMITE_MAXIMO, Math.round(media.media))) : null;
  const campo = el('input', { type: 'number', inputmode: 'numeric', min: '1', max: String(LIMITE_MAXIMO), step: '1', class: 'campo-linea', id: 'fijar-numero', 'aria-describedby': 'fijar-unidad' });
  campo.value = inicial === null ? '' : String(inicial);
  const unidad = el('div', { class: 'campo-nota', id: 'fijar-unidad', 'aria-live': 'polite' });
  const numero = () => {
    const n = Number(campo.value);
    return campo.value !== '' && Number.isInteger(n) && n >= 1 && n <= LIMITE_MAXIMO ? n : null;
  };
  const pintar = () => {
    const n = numero();
    unidad.textContent = n === null ? `Un número entero de 1 a ${LIMITE_MAXIMO}, por semana.` : `${n} ${textoLimiteEnUnidades(habito, n)}`;
    error.textContent = '';
  };
  campo.addEventListener('input', pintar);
  pintar();
  const guardar = () => {
    const n = numero();
    if (n === null) {
      error.textContent = `Escribe un número entero de 1 a ${LIMITE_MAXIMO}.`;
      return;
    }
    const r = fijarLimite(habito, n, ahora);
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    hoja.cerrar();
    avisar(opcional ? 'Límite semanal activado. Ajusta el número cuando quieras.' : `${mayuscula(palabra)}: ${n} por semana. Tú lo decides y lo puedes mover.`);
    if (alCambiar) alCambiar();
  };
  hoja = abrirHoja({
    etiqueta: titulo,
    contenido: [
      cabeceraDeHoja(titulo, textoSinFijar(intencion, media)),
      el('label', { class: 'hoja-pregunta', for: 'fijar-numero' }, 'Número por semana'),
      campo,
      unidad,
      error,
      botonesDeHoja({ principal: 'Guardar', alPrincipal: guardar, alSecundario: () => hoja.cerrar() }),
    ],
  });
  return hoja;
}

// «Poner un límite semanal (opcional)» (Observar y Entender): si ya hubo un número, se vuelve a activar tal cual; si no, se elige uno.
export function activarLimiteOpcional({ habito, intencion, alCambiar }) {
  const rumbo = leerRumbo(habito);
  if (rumbo.limite === null) return hojaDeFijar({ habito, intencion, tipo: 'limite', alCambiar });
  const r = fijarLimite(habito, rumbo.limite);
  avisar(r.ok ? 'Límite semanal activado. Ajusta el número cuando quieras.' : 'No se ha podido guardar el límite. Revisa que el navegador deje a la app guardar datos.');
  if (r.ok && alCambiar) alCambiar();
  return null;
}

// ---------- Un plan «si pasa X, hago Y»
// El momento y la respuesta se eligen entre las propuestas de la maqueta; los momentos que salen de las señales del propio usuario
// (la hora y el día en que más registra) van primero y llevan «Basado en tus señales».
export function hojaDePlan({ habito, intencion, alCambiar }) {
  const ahora = Date.now();
  const rumbo = leerRumbo(habito);
  const registros = leerRegistros(habito);
  const conLimite = hayLimite(intencion, rumbo) && rumbo.limite !== null;
  const senales = momentosDeSenales(registros, ahora);
  const momentos = [...senales, ...momentosFijos(habito, conLimite)];
  const respuestas = respuestasFijas(habito);
  let si = null;
  let entonces = null;
  let hoja = null;
  const error = errorDeHoja();
  const previa = el('p', { class: 'periodo-pista', 'aria-live': 'polite' });
  const pintar = () => {
    gSi.poner(si && si.k);
    gEntonces.poner(entonces && entonces.k);
    previa.textContent = si && entonces ? textoDePlan({ cuando: si.frag, entonces: entonces.frag }) : 'Elige un momento y una respuesta.';
    error.textContent = '';
  };
  const gSi = grupoDeBotones({
    opciones: momentos.map((m) => [m.k, m.chip]),
    idEtiqueta: 'plan-si',
    alElegir: (k) => {
      si = momentos.find((m) => m.k === k);
      pintar();
    },
  });
  const gEntonces = grupoDeBotones({
    opciones: respuestas.map((m) => [m.k, m.chip]),
    idEtiqueta: 'plan-entonces',
    alElegir: (k) => {
      entonces = respuestas.find((m) => m.k === k);
      pintar();
    },
  });
  const notaSenales = senales.length === 0 ? null : el('p', { class: 'campo-nota' }, senales.length === 1 ? 'El primero sale de tus señales en Espejo.' : 'Los dos primeros salen de tus señales en Espejo.');
  const guardar = () => {
    if (!si || !entonces) {
      error.textContent = 'Elige un momento y una respuesta.';
      return;
    }
    if (rumbo.planes.some((p) => p.cuando === si.frag && p.entonces === entonces.frag)) {
      error.textContent = 'Ya tienes ese plan.';
      return;
    }
    const r = agregarPlan(habito, { cuando: si.frag, entonces: entonces.frag, origen: si.senal ? 'senales' : 'propio' });
    if (!r.ok) {
      error.textContent = r.motivo === 'lleno' ? 'Ya tienes 4 planes: quita uno para añadir otro.' : MENSAJE_NO_GUARDADO;
      return;
    }
    hoja.cerrar();
    avisar('Plan guardado.');
    if (alCambiar) alCambiar();
  };
  pintar();
  hoja = abrirHoja({
    etiqueta: 'Un plan «si pasa X, hago Y»',
    contenido: [
      cabeceraDeHoja('Un plan «si pasa X, hago Y»', 'Elige el momento y tu respuesta. Cuanto más concreto, mejor.'),
      el('div', { class: 'periodo-grupo' }, el('div', { class: 'hoja-pregunta', id: 'plan-si' }, 'Si…'), gSi.nodo, notaSenales),
      el('div', { class: 'periodo-grupo' }, el('div', { class: 'hoja-pregunta', id: 'plan-entonces' }, 'Entonces…'), gEntonces.nodo),
      previa,
      error,
      botonesDeHoja({ principal: 'Guardar plan', alPrincipal: guardar, alSecundario: () => hoja.cerrar() }),
    ],
  });
  return hoja;
}

// ---------- Compromiso con autorrecompensa pactada (opcional)
// La condición sale de los datos del propio usuario; la autorrecompensa la da él: la app no da premios ni celebra (principio 2).
const REGLAS_DEL_PACTO = [
  'Es algo de la vida real que te dé gusto. Nunca el propio hábito.',
  'La das tú, cuando quieras. La app no entrega nada ni celebra.',
  'Se comprueba con lo que registras: si no registras, no hay nada que comprobar.',
  'Si esta vez no se cumple, no pasa nada: lo dirá sin reproche y puedes volver a intentarlo.',
];

export function hojaDeCompromiso({ habito, intencion, alCambiar }) {
  const ahora = Date.now();
  const rumbo = leerRumbo(habito);
  const ajustes = leerAjustes();
  const dejarlo = intencion === 'dejarlo';
  let semanas = rumbo.compromiso ? rumbo.compromiso.semanas : 1;
  let premio = rumbo.compromiso ? rumbo.compromiso.premio : 'sin';
  let hoja = null;
  const error = errorDeHoja();
  const condicion = el('div', { class: 'sec-titulo', 'aria-live': 'polite' });
  const gSemanas = grupoDeBotones({
    opciones: [
      [1, '1 semana'],
      [2, '2 semanas'],
      [4, '4 semanas'],
    ],
    forma: 'segmentos',
    idEtiqueta: 'compromiso-cuanto',
    alElegir: (n) => {
      semanas = n;
      pintar();
    },
  });
  const gPremio = grupoDeBotones({
    opciones: Object.entries(PREMIOS),
    idEtiqueta: 'compromiso-premio',
    alElegir: (k) => {
      premio = k;
      pintar();
    },
  });
  const pintar = () => {
    condicion.textContent = condicionDeCompromiso({ intencion, limite: rumbo.limite, objetivo: rumbo.objetivo, semanas, habito });
    gSemanas.poner(semanas);
    gPremio.poner(premio);
  };
  pintar();
  const guardar = () => {
    const r = guardarCompromiso(habito, { semanas, premio }, ahora);
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    hoja.cerrar();
    avisar('Compromiso guardado. La app lo comprobará con tus datos.');
    if (alCambiar) alCambiar();
  };
  hoja = abrirHoja({
    etiqueta: 'Mi compromiso',
    contenido: [
      cabeceraDeHoja('Mi compromiso', 'Una condición tuya, comprobada con tus datos. La autorrecompensa es opcional.'),
      el('div', { class: 'periodo-grupo' }, el('div', { class: 'mini-etiqueta' }, 'Condición, de tus datos'), condicion),
      dejarlo ? null : el('div', { class: 'periodo-grupo' }, el('div', { class: 'hoja-pregunta', id: 'compromiso-cuanto' }, '¿Durante cuánto?'), gSemanas.nodo),
      el('div', { class: 'periodo-grupo' }, el('div', { class: 'hoja-pregunta', id: 'compromiso-premio' }, 'Mi autorrecompensa pactada (opcional)'), gPremio.nodo),
      el('div', { class: 'periodo-grupo' }, el('div', { class: 'mini-etiqueta' }, 'Reglas del pacto'), el('ul', { class: 'reglas' }, REGLAS_DEL_PACTO.map((t) => el('li', {}, t)))),
      guino('(Premiar el cambio con el propio hábito es regalarle un cenicero a quien deja de fumar.)', ajustes),
      error,
      botonesDeHoja({ principal: 'Guardar compromiso', alPrincipal: guardar, alSecundario: () => hoja.cerrar() }),
      enlaceCiencia(() => hojaDeCiencia('recomp')),
    ],
  });
  return hoja;
}

// ---------- Revisión semanal
// Cuatro ventanas de 7 días frente al límite (o los días, o las señales, según la intención) y cuatro salidas: seguir igual, ajustar,
// cambiar de intención y, si ninguna semana quedó dentro, ver apoyo. Sin reproches: son datos suyos comparados con él mismo.
const pct = (n, max) => Math.max(0, Math.min(100, (n / max) * 100)).toFixed(1) + '%';

function barrasDeRevision(r) {
  const totales = r.ventanas.filter((v) => v.conocida).map((v) => v.total);
  const maximo = Math.max(r.limite, ...totales, 1) * 1.15;
  return el(
    'div',
    { class: 'revision-barras', role: 'list' },
    r.ventanas.map((v) =>
      el(
        'div',
        { class: 'revision-fila' + (v.conocida ? '' : ' sin-datos'), role: 'listitem' },
        el('span', { class: 'rotulo' }, v.etiqueta),
        el(
          'div',
          { class: 'revision-pista', 'aria-hidden': 'true' },
          v.conocida ? el('span', { class: 'relleno', style: `width:${pct(v.total, maximo)}` }) : null,
          el('span', { class: 'raya', style: `left:${pct(r.limite, maximo)}` })
        ),
        el('span', { class: 'cifra' }, v.texto)
      )
    )
  );
}

export function hojaDeRevision({ habito, intencion, irA, alCambiar }) {
  const ahora = Date.now();
  const rumbo = leerRumbo(habito);
  const registros = leerRegistros(habito);
  const periodos = leerPeriodos(habito);
  const dias = diasConfirmados(registros, ahora, { desde: rumbo.objetivoDesde, periodos });
  const r = revision({ intencion, rumbo, habito, registros, periodos, ahora, dias });
  let hoja = null;
  const error = errorDeHoja();

  // Anota la salida de la revisión y cierra la hoja; devuelve false (sin cerrar) si no se pudo guardar.
  const salir = (salida) => {
    const g = anotarRevision(habito, salida, ahora);
    if (!g.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return false;
    }
    hoja.cerrar();
    if (alCambiar) alCambiar();
    return true;
  };
  const seguir = () => {
    if (salir('igual')) avisar('Rumbo sin cambios. Queda anotada tu revisión.');
  };
  const ajustar = () => {
    if (!salir('ajustar')) return;
    if (r.tipo === 'dias') {
      if (rumbo.objetivo === null) hojaDeFijar({ habito, intencion, tipo: 'objetivo', alCambiar });
      else avisar('Ajusta el número en «Mi rumbo ahora».');
    } else if (r.tipo === 'limite') avisar('Ajusta el número en «Mi rumbo ahora».');
    else if (rumbo.limite === null) hojaDeFijar({ habito, intencion, tipo: 'limite', alCambiar });
    else activarLimiteOpcional({ habito, intencion, alCambiar });
  };
  const cambiar = () => {
    if (salir('cambiar')) hojaDeIntencion({ alCambiar });
  };
  const apoyo = () => {
    if (salir('apoyo') && irA) irA('apoyo');
  };
  const bajar = () => {
    const g = fijarLimite(habito, r.propuesta.nuevo, ahora);
    if (!g.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    if (!salir('ajustar')) return;
    avisar(`${mayuscula(r.palabra)}: ${r.propuesta.nuevo} por semana. Tú lo decides y lo puedes mover.`);
  };

  const propuesta = r.propuesta
    ? el('div', { class: 'caja-suave' }, el('p', { class: 'sec-texto fuerte' }, r.propuesta.texto), el('button', { type: 'button', class: 'pildora', onclick: bajar }, r.propuesta.boton))
    : null;
  const hayBarras = r.tipo === 'limite' && r.conocidas > 0;
  hoja = abrirHoja({
    etiqueta: 'Revisar mi rumbo',
    contenido: [
      cabeceraDeHoja('Revisar mi rumbo', 'Un minuto. Sin reproches: son datos tuyos, comparados contigo.'),
      el('div', { class: 'sec-titulo' }, r.cabecera),
      hayBarras ? barrasDeRevision(r) : null,
      hayBarras ? el('p', { class: 'campo-nota' }, r.clave) : null,
      parrafo(r.resumen, { fuerte: true }),
      parrafo(r.lectura),
      propuesta,
      el('div', { class: 'hoja-pregunta' }, '¿Cómo lo ves?'),
      el(
        'div',
        { class: 'revision-salidas' },
        el('button', { type: 'button', class: 'pildora', onclick: seguir }, 'Seguir igual'),
        el('button', { type: 'button', class: 'pildora', onclick: ajustar }, r.ajustar),
        el('button', { type: 'button', class: 'pildora', onclick: cambiar }, 'Cambiar mi intención'),
        r.ofrecerApoyo ? el('button', { type: 'button', class: 'pildora', onclick: apoyo }, 'Ver apoyo') : null
      ),
      error,
      botonesDeHoja({ alSecundario: () => hoja.cerrar(), secundario: 'Cerrar' }),
    ],
  });
  return hoja;
}
