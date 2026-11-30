// Marea · «Tengo un antojo ahora»: la hoja para esperar un antojo sin pelear con él y sin obedecerlo (bloque 4 de la maqueta), y la etiqueta que
// enseña una espera en curso o terminada en Apoyo y en Hoy.
// La espera la elige el usuario (5, 10 o 15 minutos) y la puede parar cuando quiera. Se guarda con su hora de fin (js/apoyo-datos.js): si cierra la
// hoja o sale de la app, sigue en su móvil y, al volver, se mira la hora; no hay avisos ni notificaciones. Lo que dura cada espera queda en «Mis antojos»:
// es un espejo, sin puntos ni rachas. Sin humor aquí (principio de tono): es un momento difícil.
// Las confirmaciones («Anotado…») salen dentro de la hoja, no en el aviso de abajo, que la hoja taparía.
import { el, svg } from './dom.js';
import { abrirHoja } from './hojas.js';
import { leerAjustes } from './datos.js';
import {
  DURACIONES_ESPERA,
  INTENSIDADES,
  METODO_RESPIRAR,
  anotarIntensidad,
  anotarMetodo,
  cerrarEsperaAntes,
  cerrarEsperaTerminada,
  consolidarEspera,
  empezarEspera,
  estadoDeEspera,
  leerAntojos,
  leerApoyo,
  leerMetodos,
  textoDeMinutos,
} from './apoyo-datos.js';
import { hojaDeMetodos } from './metodos.js';
import { leerRumbo } from './rumbo-datos.js';
import { textoDePlan } from './rumbo.js';
import { MENSAJE_NO_GUARDADO as MENSAJE_NO_REGISTRADO, guardar, hojaDeAnimo } from './registro.js';
import { filaDeContacto, hojaDePersona } from './personas.js';
import { hojaDeAyuda } from './ayuda-hoja.js';
import { hojaDeCiencia } from './ciencia-hojas.js';
import { boton, cabeceraDeHoja, enlace, enlaceCiencia, enlaceDeCierre, errorDeHoja, grupoDeBotones, parrafo } from './componentes.js';

const CIRCUNFERENCIA = 389.6; // 2π · 62: el radio del anillo
const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';
const dos = (n) => String(n).padStart(2, '0');
// «10:00», «04:32»
export const mmss = (segundos) => `${dos(Math.floor(segundos / 60))}:${dos(segundos % 60)}`;

const VERBOS = { alcohol: 'He bebido', tabaco: 'He fumado', juego: 'He apostado', otro: 'He consumido' };
export const textoDeRegistrar = (habito) => `${VERBOS[habito] || VERBOS.otro}: registrarlo`;

const TEXTO_INTENSIDAD = {
  suave: 'Anotado en este dispositivo: va más suave.',
  igual: 'Anotado en este dispositivo: sigue igual.',
  fuerte: 'Anotado en este dispositivo: va a más. Tus personas de confianza y la ayuda están en esta misma pantalla.',
};
const SIN_ESPERA = 'Esto se anota con tu espera. Empieza una cuando quieras.';

// Qué dice el botón de la pantalla Apoyo según la espera.
export const textoDeBotonDeAntojo = (fase) => (fase === 'en-curso' ? 'Volver a la espera' : fase === 'terminada' ? 'Ver cómo va' : 'Empezar');

// ---------- La etiqueta de «espera en curso / terminada»
// poner(espera): la espera guardada (o null: la etiqueta se oculta). tick(ahora): vuelve a pintar la cuenta atrás con lo que ya tiene en
// memoria, sin leer el almacenamiento cada segundo; devuelve la fase para que quien la usa sepa cuándo ha cambiado.
export function chipDeEspera({ alPulsar }) {
  const titulo = el('span', { class: 'chip-espera-titulo' });
  const sub = el('span', { class: 'chip-espera-sub' });
  const nodo = el('button', { type: 'button', class: 'chip-espera', hidden: true, onclick: alPulsar }, titulo, sub);
  let espera = null;
  function tick(ahora = Date.now()) {
    const estado = estadoDeEspera(espera, ahora);
    nodo.hidden = estado.fase === 'ninguna';
    if (estado.fase === 'en-curso') {
      titulo.textContent = `Espera en curso · ${mmss(Math.ceil(estado.restanteMs / 1000))}`;
      sub.textContent = 'Toca para volver a la espera.';
    } else if (estado.fase === 'terminada') {
      titulo.textContent = `Espera terminada · ${textoDeMinutos(estado.minutos)}`;
      sub.textContent = 'Toca para ver cómo va.';
    }
    return estado.fase;
  }
  return {
    nodo,
    poner(nueva) {
      espera = nueva;
      return tick();
    },
    tick,
  };
}

// ---------- Dibujos
// La ola (dibujo orientativo: no mide ni promete nada) y el anillo del tiempo.
const ola = () =>
  svg(
    'svg',
    { class: 'ola', viewBox: '0 0 314 88', role: 'img', 'aria-label': 'Dibujo de una ola: el antojo sube, llega a un pico y baja.' },
    svg('line', { class: 'ola-eje', x1: 6, y1: 76, x2: 308, y2: 76, 'stroke-width': 2, 'stroke-linecap': 'round' }),
    svg('path', { class: 'ola-curva', d: 'M 6 76 C 50 76, 78 24, 124 24 C 172 24, 204 76, 308 76', fill: 'none', 'stroke-width': 3.5, 'stroke-linecap': 'round' }),
    svg('text', { x: 36, y: 50, 'text-anchor': 'middle' }, 'sube'),
    svg('text', { x: 124, y: 14, 'text-anchor': 'middle' }, 'pico'),
    svg('text', { x: 252, y: 50, 'text-anchor': 'middle' }, 'baja')
  );

function anillo() {
  const arco = svg('circle', { class: 'anillo-arco', cx: 75, cy: 75, r: 62, fill: 'none', 'stroke-width': 10, 'stroke-linecap': 'round', transform: 'rotate(-90 75 75)' });
  const nodo = svg('svg', { class: 'anillo', width: 150, height: 150, viewBox: '0 0 150 150', 'aria-hidden': 'true', focusable: 'false' }, svg('circle', { class: 'anillo-pista', cx: 75, cy: 75, r: 62, fill: 'none', 'stroke-width': 10 }), arco);
  return {
    nodo,
    poner(fraccion) {
      arco.setAttribute('stroke-dasharray', `${(fraccion * CIRCUNFERENCIA).toFixed(1)} 400`);
      arco.setAttribute('stroke-opacity', fraccion > 0 ? '1' : '0');
    },
  };
}

// Una tarjeta de la hoja, con su rótulo.
const tarjeta = (id, rotulo, ...hijos) => el('section', { class: 'caja-suave amplia antojo-tarjeta', 'aria-labelledby': id }, el('h3', { class: 'mini-etiqueta', id }, rotulo), ...hijos);

// ---------- La hoja
// irA(id): para ir a otra pestaña («Ver mis planes» lleva a Rumbo). alCambiar: la pantalla que la abrió vuelve a leer (espera, registros, personas).
export function hojaDeAntojo({ irA = null, alCambiar = () => {} } = {}) {
  const ajustes = leerAjustes();
  const habito = ajustes.habito;
  let hoja = null;
  let duracion = 10; // minutos que se esperarán si se empieza ahora
  let respirando = false;
  let cerradaAqui = false; // se ha parado una espera en esta misma hoja: «dime cómo va» se anota en ese antojo
  let sinGuardar = false; // la espera terminó y no se pudo anotar: no se insiste cada segundo

  // Si la espera ya terminó (la app estaba cerrada, por ejemplo), se anota ahora en «Mis antojos»: una sola vez.
  consolidarEspera();
  let espera = leerApoyo().espera;

  // ---------- Piezas
  const error = errorDeHoja();
  const tiempo = el('div', { class: 'anillo-tiempo' });
  const tiempoSub = el('div', { class: 'anillo-sub' });
  const circulo = anillo();
  const lead = el('p', { class: 'antojo-lead', 'aria-live': 'polite' });
  const duraciones = grupoDeBotones({
    opciones: DURACIONES_ESPERA.map((m) => [m, `${m} min`]),
    etiqueta: 'Cuánto quieres esperar',
    alElegir: (m) => {
      duracion = m;
      duraciones.poner(m);
      tick();
    },
  });
  duraciones.poner(duracion);
  const botonEmpezar = boton('Empezar la espera', () => empezar(), { principal: true });
  const botonParar = boton('Parar la espera', () => parar(), { principal: true });
  const botonOtra = boton('Esperar otro rato', () => otraEspera(), { principal: true });
  const notaGuardada = parrafo('Si cierras esta hoja o sales de la app, la espera se guarda en tu móvil. Al volver verás cuánto tiempo ha pasado.', { pequeno: true });
  const notaTerminada = parrafo('Esta espera ya está guardada en «Mis antojos», en la pantalla Apoyo.', { pequeno: true });
  const estadoEspera = el('p', { class: 'campo-nota', role: 'status' });

  // ---------- La espera
  function pintar(estado) {
    const fase = estado.fase;
    if (fase === 'ninguna') {
      tiempo.textContent = mmss(duracion * 60);
      tiempoSub.textContent = 'de espera';
      circulo.poner(1);
      lead.textContent = 'El tiempo lo eliges tú: es una pausa para decidir con calma.';
    } else if (fase === 'en-curso') {
      tiempo.textContent = mmss(Math.ceil(estado.restanteMs / 1000));
      tiempoSub.textContent = 'quedan';
      circulo.poner(estado.fraccion);
      lead.textContent = 'Esperando. Puedes respirar con el círculo, mirar tu plan o escribir a alguien.';
    } else {
      tiempo.textContent = mmss(0);
      tiempoSub.textContent = 'terminó';
      circulo.poner(0);
      lead.textContent = 'Ya ha pasado el tiempo que elegiste. ¿Cómo va ahora?';
    }
    duraciones.nodo.hidden = fase !== 'ninguna';
    botonEmpezar.hidden = fase !== 'ninguna';
    botonParar.hidden = fase !== 'en-curso';
    botonOtra.hidden = fase !== 'terminada';
    notaGuardada.hidden = fase !== 'en-curso';
    notaTerminada.hidden = fase !== 'terminada';
  }

  // Una vez por segundo y al volver a la app: la hora manda, no un contador que se pare con la pantalla apagada.
  function tick() {
    const ahora = Date.now();
    const estado = estadoDeEspera(espera, ahora);
    if (estado.fase === 'terminada' && espera && !espera.registrada && !sinGuardar) {
      const r = consolidarEspera(ahora);
      if (!r.ok) {
        sinGuardar = true;
        error.textContent = MENSAJE_NO_GUARDADO;
      }
      espera = leerApoyo().espera;
      alCambiar();
    }
    pintar(estado);
  }

  function empezar() {
    error.textContent = '';
    estadoEspera.textContent = '';
    const r = empezarEspera(duracion, Date.now(), habito);
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    espera = leerApoyo().espera;
    cerradaAqui = false;
    alCambiar();
    pintarMetodos();
    tick();
  }

  function parar() {
    error.textContent = '';
    const r = cerrarEsperaAntes('parada', Date.now());
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    espera = null;
    cerradaAqui = true;
    estadoEspera.textContent = r.minutos === undefined ? 'Espera guardada en tu móvil.' : `Espera guardada en tu móvil: ${textoDeMinutos(r.minutos)}.`;
    alCambiar();
    pintarMetodos();
    tick();
  }

  function otraEspera() {
    error.textContent = '';
    const r = cerrarEsperaTerminada();
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    espera = null;
    cerradaAqui = true; // el antojo que acaba de terminar sigue siendo el último: «dime cómo va» se anota en él
    estadoEspera.textContent = '';
    alCambiar();
    pintarMetodos();
    tick();
  }

  // ---------- Respirar con el círculo (con el movimiento reducido en el móvil, el círculo se queda quieto: lo dice el CSS)
  const zonaRespirar = el('div', { class: 'antojo-respirar' });
  function pintarRespirar() {
    if (!respirando) {
      zonaRespirar.replaceChildren(
        parrafo('Un círculo que crece y se encoge, para seguir un ritmo tranquilo si te apetece.'),
        boton('Mostrar el círculo', () => {
          respirando = true;
          pintarRespirar();
        })
      );
      return;
    }
    zonaRespirar.replaceChildren(
      el('div', { class: 'respira-caja', 'aria-hidden': 'true' }, el('div', { class: 'respira' })),
      parrafo('Inspira mientras crece, suelta despacio mientras se encoge. Si te mareas, para y respira con normalidad.'),
      parrafo('Si tienes reducido el movimiento en el móvil, el círculo se queda quieto: respira a tu ritmo.'),
      boton('Ocultar el círculo', () => {
        respirando = false;
        pintarRespirar();
      })
    );
  }
  pintarRespirar();

  // ---------- Tu plan, tu porqué y alguien a quien escribir (lo que el propio usuario dejó preparado)
  const rumbo = leerRumbo(habito);
  const planes = rumbo.planes.slice(0, 2);
  const tarjetaPlan = tarjeta(
    'antojo-plan',
    'Tu plan',
    ...(planes.length ? planes.map((p) => el('div', { class: 'antojo-plan-linea' }, textoDePlan(p))) : [parrafo('Todavía no tienes ningún plan. Puedes crearlo con calma en Rumbo.')]),
    irA
      ? el(
          'button',
          {
            type: 'button',
            class: 'enlace',
            onclick: () => {
              hoja.cerrar();
              irA('rumbo');
            },
          },
          planes.length ? 'Ver mis planes' : 'Crear un plan'
        )
      : null
  );
  const porque = rumbo.porque.trim();
  const tarjetaPorque =
    rumbo.recordar && porque
      ? tarjeta('antojo-porque', 'Tu porqué', el('p', { class: 'antojo-porque' }, porque), parrafo('Lo escribiste tú. La app te lo recuerda porque lo activaste.', { pequeno: true }))
      : null;

  const zonaPersonas = el('div', { class: 'antojo-personas' });
  function pintarPersonas() {
    const personas = leerApoyo().personas;
    zonaPersonas.replaceChildren(
      ...(personas.length
        ? personas.map((p) => filaDeContacto(p))
        : [
            parrafo('Todavía no has elegido a nadie. Puedes hacerlo ahora, con calma.'),
            boton('Elegir persona', () =>
              hojaDePersona({
                alCambiar: () => {
                  pintarPersonas();
                  alCambiar();
                },
              })
            ),
          ])
    );
  }
  pintarPersonas();

  // ---------- ¿Qué has probado? Los métodos del usuario (js/metodos.js) y «Respirar con el círculo». Tocar el elegido lo desmarca.
  const zonaMetodos = el('div', { class: 'antojo-metodos' });
  const estadoMetodo = el('p', { class: 'campo-nota', role: 'status' });
  const metodoActual = () => (espera ? espera.metodo : cerradaAqui ? leerAntojos(habito)[0]?.metodo ?? null : null);
  function pintarMetodos() {
    const actual = metodoActual();
    const nombres = [METODO_RESPIRAR, ...leerMetodos(habito).map((m) => m.nombre)];
    if (actual && !nombres.includes(actual)) nombres.push(actual); // lo anotado se sigue viendo aunque se haya quitado de la lista
    zonaMetodos.replaceChildren(
      el(
        'div',
        { class: 'fichas', role: 'group', 'aria-label': 'Qué has probado' },
        ...nombres.map((n) => {
          const b = boton(n, () => elegirMetodo(n));
          b.setAttribute('aria-pressed', String(n === actual));
          return b;
        })
      ),
      enlace('Añadir o cambiar mis métodos', () => hojaDeMetodos({ habito, alCambiar: pintarMetodos }))
    );
  }
  function elegirMetodo(nombre) {
    error.textContent = '';
    if (!espera && !cerradaAqui) {
      estadoMetodo.textContent = SIN_ESPERA;
      return;
    }
    const quitar = metodoActual() === nombre;
    const r = anotarMetodo(quitar ? null : nombre);
    if (!r.ok) {
      error.textContent = MENSAJE_NO_GUARDADO;
      return;
    }
    espera = leerApoyo().espera;
    estadoMetodo.textContent = quitar ? 'Quitado.' : `Anotado en este dispositivo: ${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}.`;
    pintarMetodos();
    alCambiar();
  }
  pintarMetodos();

  // ---------- Cuando quieras, dime cómo va (opcional)
  const estadoIntensidad = el('p', { class: 'campo-nota', role: 'status' });
  const intensidades = Object.keys(INTENSIDADES).map((clave) =>
    boton(INTENSIDADES[clave], () => {
      error.textContent = '';
      if (!espera && !cerradaAqui) {
        estadoIntensidad.textContent = SIN_ESPERA;
        return;
      }
      const r = anotarIntensidad(clave);
      if (!r.ok) {
        error.textContent = MENSAJE_NO_GUARDADO;
        return;
      }
      estadoIntensidad.textContent = TEXTO_INTENSIDAD[clave];
      alCambiar();
    })
  );

  // ---------- «He bebido: registrarlo»: lo mismo que «Registrar ahora». Si había una espera en curso, queda en «Mis antojos» como «Después lo registré.»
  function registrar() {
    error.textContent = '';
    const entrada = guardar(0);
    if (!entrada) {
      error.textContent = MENSAJE_NO_REGISTRADO;
      return;
    }
    cerrarEsperaAntes('registro', Date.now());
    espera = null;
    hoja.cerrar();
    alCambiar();
    hojaDeAnimo(entrada, 0, alCambiar);
  }

  const contenido = [
    cabeceraDeHoja('Tengo un antojo ahora', 'Un antojo sube, llega a un pico y baja. Puedes mirarlo pasar, sin pelear con él y sin obedecerlo.'),
    tarjeta('antojo-ola', 'La ola', ola(), parrafo('Dibujo orientativo: no mide ni promete nada. Cada antojo es distinto.', { pequeno: true })),
    tarjeta(
      'antojo-pausa',
      'Una pausa para decidir',
      el('div', { class: 'anillo-caja' }, circulo.nodo, el('div', { class: 'anillo-centro', role: 'timer', 'aria-label': 'Tiempo de espera' }, tiempo, tiempoSub)),
      lead,
      duraciones.nodo,
      botonEmpezar,
      botonParar,
      botonOtra,
      notaGuardada,
      notaTerminada,
      estadoEspera
    ),
    tarjeta('antojo-respirar', 'Mientras esperas', el('div', { class: 'sec-titulo' }, 'Respirar con el círculo'), zonaRespirar),
    tarjeta('antojo-metodos', '¿Qué has probado?', zonaMetodos, parrafo('Solo para ti. Anotarlo es opcional, y queda en «Mis antojos».', { pequeno: true }), estadoMetodo),
    tarjetaPlan,
    tarjetaPorque,
    tarjeta('antojo-persona', 'Alguien a quien escribir', zonaPersonas),
    tarjeta(
      'antojo-como-va',
      'Cuando quieras, dime cómo va',
      el('div', { class: 'fila-botones' }, intensidades),
      parrafo('Solo para ti. Anotarlo es opcional.', { pequeno: true }),
      estadoIntensidad
    ),
    error,
    el('div', { class: 'antojo-registrar' }, boton(textoDeRegistrar(habito), registrar), parrafo('Es un dato, no una sentencia.', { pequeno: true })),
    boton('Necesito ayuda ya', () => hojaDeAyuda()),
    enlaceCiencia(() => hojaDeCiencia('surf')),
    enlaceDeCierre(() => hoja.cerrar()),
  ];

  // El reloj de la hoja: un tic por segundo mientras está abierta, y otro al volver a la app (con la pantalla apagada el navegador lo para).
  const reloj = setInterval(tick, 1000);
  const alVolver = () => {
    if (document.visibilityState === 'visible') tick();
  };
  document.addEventListener('visibilitychange', alVolver);
  tick();

  hoja = abrirHoja({
    etiqueta: 'Tengo un antojo ahora',
    contenido,
    alCerrar: () => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      // Salir de una espera ya terminada: la hoja deja de enseñarla (ya está en «Mis antojos»). Una espera en curso sigue.
      cerrarEsperaTerminada();
      alCambiar();
    },
  });
  return hoja;
}
