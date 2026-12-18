// Marea · pantalla Apoyo (bloque 4 de la maqueta). El orden es el de la maqueta: Cuando llega un antojo → Mis antojos → Personas de confianza →
// Resumen para compartir → Para familia y amigos (solo alcohol) → Ayuda profesional. «Personas y ayuda, a un toque.»
// Todo vive en este dispositivo y la app nunca contacta con nadie por su cuenta ni enseña datos sin que el usuario lo decida en ese momento
// (principio 6). Las hojas están en js/antojo-hoja.js, js/personas.js, js/apoyo-hojas.js y js/ayuda-hoja.js; los datos, en js/apoyo-datos.js.
import { el } from './dom.js';
import { leerAjustes } from './datos.js';
import { COMO, MAX_PERSONAS, consolidarEspera, leerApoyo, leerMetodos, resumenDeMetodos, textoDeMinutos } from './apoyo-datos.js';
import { hojaDeMetodos, textoDeResumen } from './metodos.js';
import { hojaDeRutinas } from './rutinas-hoja.js';
import { leerRutinas, textoDeFranja } from './rutinas-datos.js';
import { boton, cabecera, cajaPunteada, cajaSuave, enlaceCiencia, parrafo, seccion, subtitulo } from './componentes.js';
import { chipDeEspera, hojaDeAntojo, textoDeBotonDeAntojo } from './antojo-hoja.js';
import { hojaDePersona, tarjetaDePersona } from './personas.js';
import { hojaDeGuia, hojaDeResumen } from './apoyo-hojas.js';
import { hojaDeAyuda } from './ayuda-hoja.js';
import { hojaDeCiencia } from './ciencia-hojas.js';
import { CON_DIBUJO, FICHAS } from './ciencia-datos.js';
import { diaRelativo, hora } from './tiempo.js';

const REFRESCO_MS = 60000;
const ANTOJOS_VISIBLES = 4; // los más recientes; del resto solo se dice cuántos hay

// irA(id): para ir a otra pestaña (desde la hoja del antojo: «Ver mis planes» lleva a Rumbo).
export function montarApoyo(contenedor, { irA = null } = {}) {
  let montada = true;
  let fase = 'ninguna'; // la de la espera, para saber cuándo cambia sin que nadie toque nada

  // ---------- Cuando llega un antojo
  const abrirAntojo = () => hojaDeAntojo({ irA, alCambiar: actualizar });
  const chip = chipDeEspera({ alPulsar: abrirAntojo });
  const botonAntojo = boton('Empezar', abrirAntojo, { principal: true });
  const secAntojo = seccion(
    { id: 'apoyo-antojo', etiqueta: 'Cuando llega un antojo' },
    chip.nodo,
    subtitulo('Tengo un antojo ahora'),
    parrafo('Un antojo suele subir, llegar a un pico y bajar. No tienes que ganarle: puedes mirarlo pasar.'),
    botonAntojo,
    enlaceCiencia(() => hojaDeCiencia('surf'))
  );

  // ---------- Mis antojos
  const antojosVacio = cajaPunteada(el('p', { class: 'valor-fuerte' }, 'Todavía no hay ninguno guardado'), el('p', {}, 'Cuando esperes un antojo, aquí quedará cuánto esperaste y cómo acabó.'));
  const antojosLista = el('ul', { class: 'antojos-lista' });
  const antojosMas = parrafo('', { pequeno: true });
  const secAntojos = seccion(
    { id: 'apoyo-antojos', etiqueta: 'Mis antojos' },
    antojosVacio,
    antojosLista,
    antojosMas,
    parrafo('Se guarda solo en tu móvil, también si sales de la app. Es un espejo, no un marcador: sin puntos ni rachas.', { pequeno: true })
  );

  // ---------- Mis métodos: lo que el usuario hace mientras espera. Con sus propios datos, cuántas veces anotó cada uno y cuántas fue «más suave».
  const metodosLista = el('ul', { class: 'metodos-lista' });
  const metodosVacio = parrafo('Todavía no tienes ninguno. Añade ideas tuyas o toca un ejemplo.');
  const metodosResumenTitulo = el('div', { class: 'mini-etiqueta' }, 'Lo que has anotado');
  const metodosResumen = el('ul', { class: 'metodos-lista' });
  const secMetodos = seccion(
    { id: 'apoyo-metodos', etiqueta: 'Mis métodos' },
    parrafo('Cosas que haces mientras esperas un antojo. Son ideas tuyas: la app no promete que funcionen. En la espera marcas cuál has probado.'),
    metodosVacio,
    metodosLista,
    metodosResumenTitulo,
    metodosResumen,
    boton('Ver y cambiar mis métodos', () => hojaDeMetodos({ habito: leerAjustes().habito, alCambiar: actualizar })),
    parrafo('Es un espejo, no un marcador: cuenta lo que tú anotas, sin puntos ni rachas ni recomendaciones.', { pequeno: true })
  );

  // ---------- Mis rutinas: las situaciones en las que sueles empezar, con su franja y tus alternativas. Hoy te lo recuerda al abrir la app (sin notificaciones).
  const rutinasLista = el('ul', { class: 'metodos-lista' });
  const rutinasVacio = parrafo('Todavía no tienes ninguna. Crea una con tu franja o mira lo que propone la app según tus registros.');
  const secRutinas = seccion(
    { id: 'apoyo-rutinas', etiqueta: 'Mis rutinas' },
    parrafo('Situaciones en las que sueles empezar (antes de comer, al salir del trabajo…). Pones la franja y tus alternativas; si abres la app en ese momento, Hoy te lo recuerda con tus propios datos.'),
    rutinasVacio,
    rutinasLista,
    boton('Ver y cambiar mis rutinas', () => hojaDeRutinas({ habito: leerAjustes().habito, alCambiar: actualizar })),
    parrafo('La app no envía avisos: solo mira la hora cuando la abres. Son ideas tuyas, no un tratamiento.', { pequeno: true })
  );

  // ---------- Cómo funciona: un dibujo orientativo por idea (la ola, el desliz, las etapas del cambio, el hábito, el ahora y el después). No son tus datos.
  const secFunciona = seccion(
    { id: 'apoyo-funciona', etiqueta: 'Cómo funciona' },
    parrafo('Ideas de la psicología sobre las ganas y el cambio, dibujadas. Cada una dice de dónde viene y lo que no dice.'),
    el('div', { class: 'fichas' }, ...CON_DIBUJO.map((clave) => boton(FICHAS[clave].title, () => hojaDeCiencia(clave)))),
    parrafo('Son dibujos de una idea, no de tus datos: no miden ni prometen nada.', { pequeno: true })
  );

  // ---------- Personas de confianza
  const personasLista = el('div', { class: 'personas-lista' });
  const botonPersona = boton('Elegir persona', () => hojaDePersona({ alCambiar: actualizar }));
  const personasCuenta = parrafo('', { pequeno: true });
  const secPersonas = seccion(
    { id: 'apoyo-personas', etiqueta: 'Personas de confianza' },
    parrafo('Hasta tres personas a las que poder avisar cuando lo necesites. Tú eliges a quién y qué se le dice, con calma y de antemano.'),
    personasLista,
    botonPersona,
    personasCuenta,
    parrafo('La app nunca llama ni escribe por su cuenta: abre tu teléfono o tus mensajes y tú decides si sigues adelante.', { pequeno: true })
  );

  // ---------- Resumen para compartir
  const secResumen = seccion(
    { id: 'apoyo-resumen', etiqueta: 'Resumen para compartir' },
    parrafo('Un texto con lo que tú elijas de tus datos. Solo se puede enviar a tus personas de confianza, y la app no envía nada por sí sola: lo ves antes y decides tú.'),
    boton('Preparar un resumen', () => hojaDeResumen({ alCambiar: actualizar }))
  );

  // ---------- Para familia y amigos: la guía se basa en fuentes sobre el alcohol; para otros hábitos todavía no hay una comprobada
  const secGuia = seccion(
    { id: 'apoyo-guia', etiqueta: 'Para familia y amigos' },
    subtitulo('Cómo acompañar a alguien'),
    parrafo('Una guía corta para quien quiere acompañar a una persona con un problema con el alcohol sin agobiarla. La puedes leer o enviarla a tus personas de confianza: lleva solo el texto, nunca tus datos.'),
    boton('Leer la guía', () => hojaDeGuia())
  );
  const secGuiaOtros = seccion(
    { id: 'apoyo-guia-otros', etiqueta: 'Para familia y amigos' },
    parrafo('La guía se basa en fuentes sobre el alcohol. Para otros hábitos se añadirá cuando se compruebe en fuentes fiables.')
  );

  // ---------- Ayuda profesional
  const secAyuda = seccion(
    { id: 'apoyo-ayuda', etiqueta: 'Ayuda profesional' },
    subtitulo('Dónde pedir ayuda'),
    parrafo('Servicios y teléfonos, también el 112 y el 024, cada uno con su fuente y la fecha en que se comprobaron. Es un punto de partida, no un diagnóstico.'),
    boton('Ver recursos', () => hojaDeAyuda())
  );

  const pantalla = el(
    'div',
    { class: 'pantalla-tarjetas apoyo' },
    cabecera('Apoyo', 'Personas y ayuda, a un toque.'),
    secAntojo,
    secAntojos,
    secMetodos,
    secRutinas,
    secFunciona,
    secPersonas,
    secResumen,
    secGuia,
    secGuiaOtros,
    secAyuda,
    el('p', { class: 'pt-pie' }, 'La app nunca contacta con nadie por su cuenta ni enseña tus datos sin que tú lo decidas en ese momento. Es una herramienta de autoconocimiento: no diagnostica ni sustituye a un profesional.')
  );
  contenedor.replaceChildren(pantalla);

  // Vuelve a leer los datos y a pintar. Si una espera ya terminó con la app cerrada, se anota ahora en «Mis antojos» (una sola vez).
  function actualizar() {
    if (!montada) return;
    const ahora = Date.now();
    consolidarEspera(ahora);
    const ajustes = leerAjustes();
    const apoyo = leerApoyo();

    fase = chip.poner(apoyo.espera);
    botonAntojo.textContent = textoDeBotonDeAntojo(fase);

    // Mis antojos: los de este hábito, los 4 más recientes. «Hoy · 21:30 · 10 min» y cómo acabó.
    const antojos = apoyo.antojos.filter((a) => a.habito === ajustes.habito);
    antojosVacio.hidden = antojos.length > 0;
    antojosLista.hidden = antojos.length === 0;
    antojosLista.replaceChildren(
      ...antojos.slice(0, ANTOJOS_VISIBLES).map((a) =>
        el(
          'li',
          {},
          cajaSuave(
            el('div', { class: 'antojo-fila-a' }, `${diaRelativo(a.ts, ahora)} · ${hora(a.ts)} · ${textoDeMinutos(a.minutos)}`),
            el('div', { class: 'antojo-fila-b' }, a.metodo ? `${COMO[a.como]} Probé: ${a.metodo}.` : COMO[a.como])
          )
        )
      )
    );
    antojosMas.hidden = antojos.length <= ANTOJOS_VISIBLES;
    antojosMas.textContent = antojos.length > ANTOJOS_VISIBLES ? `Y ${antojos.length - ANTOJOS_VISIBLES} más, guardados en tu móvil.` : '';

    // Mis métodos
    const metodos = leerMetodos(ajustes.habito);
    metodosVacio.hidden = metodos.length > 0;
    metodosLista.hidden = metodos.length === 0;
    metodosLista.replaceChildren(...metodos.map((m) => el('li', { class: 'caja-suave metodo-fila' }, el('span', { class: 'metodo-nombre' }, m.nombre))));
    const resumen = resumenDeMetodos(ajustes.habito);
    metodosResumenTitulo.hidden = resumen.length === 0;
    metodosResumen.hidden = resumen.length === 0;
    metodosResumen.replaceChildren(...resumen.map((x) => el('li', { class: 'caja-suave metodo-fila' }, el('span', { class: 'metodo-nombre' }, textoDeResumen(x)))));

    // Mis rutinas
    const rutinas = leerRutinas(ajustes.habito);
    rutinasVacio.hidden = rutinas.length > 0;
    rutinasLista.hidden = rutinas.length === 0;
    rutinasLista.replaceChildren(...rutinas.map((r) => el('li', { class: 'caja-suave metodo-fila' }, el('span', { class: 'metodo-nombre' }, `${r.nombre} · ${textoDeFranja(r)}`))));

    // Personas de confianza
    const personas = apoyo.personas;
    personasLista.replaceChildren(...personas.map((p) => tarjetaDePersona(p, { alEditar: () => hojaDePersona({ id: p.id, alCambiar: actualizar }) })));
    botonPersona.hidden = personas.length >= MAX_PERSONAS;
    botonPersona.textContent = personas.length === 0 ? 'Elegir persona' : 'Añadir otra persona';
    personasCuenta.textContent = personas.length === 0 ? 'Puedes elegir hasta tres.' : `Tienes ${personas.length} de ${MAX_PERSONAS}.`;

    // La guía es solo para alcohol
    const alcohol = ajustes.habito === 'alcohol';
    secGuia.hidden = !alcohol;
    secGuiaOtros.hidden = alcohol;
  }

  actualizar();
  // Cada segundo se repinta solo la cuenta atrás de la etiqueta (sin tocar el almacenamiento); si la fase cambia, se vuelve a leer todo.
  const segundo = setInterval(() => {
    const nueva = chip.tick();
    if (nueva !== fase) actualizar();
  }, 1000);
  const reloj = setInterval(actualizar, REFRESCO_MS);
  const alVolver = () => {
    if (document.visibilityState === 'visible') actualizar();
  };
  document.addEventListener('visibilitychange', alVolver);
  return () => {
    montada = false;
    clearInterval(segundo);
    clearInterval(reloj);
    document.removeEventListener('visibilitychange', alVolver);
  };
}
