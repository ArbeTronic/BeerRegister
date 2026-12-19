// Marea · pantalla Espejo (bloque 2 de la maqueta).
// Título y frase según la intención, selector de periodo (Hoy, Semana, Mes y Todo), lectura, gráfica con sus capas y leyenda; debajo,
// «Tus señales», el índice de autoengaño y la cobertura; y la tarjeta «Reuniendo datos» mientras no hay nada. Al final, la tarjeta del
// chequeo de la mañana si está encendido en Yo (js/chequeo-tarjetas.js). Faltan los botones de ciencia (no hay referencia comprobada todavía).
// Las cuentas están en js/espejo.js y js/espejo-senales.js, el dibujo de la gráfica en js/grafica.js y el de las tarjetas en
// js/espejo-tarjetas.js; aquí solo se leen los datos y se ponen los textos.
import { el } from './dom.js';
import { leerAjustes, leerPeriodos, leerRegistros } from './datos.js';
import { PERIODOS, modeloDe, referencia } from './espejo.js';
import { animo, cobertura, indice, porDia, porHora } from './espejo-senales.js';
import { crearTarjetaDeEspejo } from './chequeo-tarjetas.js';
import { franjaDeContexto } from './contexto.js';
import { crearFranja } from './franja.js';
import { leerRumbo } from './rumbo-datos.js';
import { leerChequeos } from './chequeos-datos.js';
import { crearCobertura, crearIndice, crearSenales } from './espejo-tarjetas.js';
import { crearGrafica } from './grafica.js';
import { hojaDePeriodo } from './hoja-periodo.js';
import { contrasteConElPasado, lineaPonderada } from './recuerdo.js';
import { colorAguja, colorTexto } from './ritmo.js';

const GRIS = '#8E887A';
const TINTA = '#1E2A32';
const REFRESCO_MS = 30000;

const SUBTITULOS = {
  observar: 'Tus datos, sin metas.',
  moderar: 'Tu ritmo frente a tus propios límites.',
  dejarlo: 'Tus días y tu tendencia, sin contador a cero.',
  mantenerme: 'Cómo sostienes lo que has conseguido.',
  entender: 'Tus señales: cuándo y cómo te sientes.',
};
const SUBTITULO_VACIO = 'Aquí aparecerá lo que dicen tus datos.';
const NOMBRES = { hoy: 'Hoy', semana: 'Semana', mes: 'Mes', todo: 'Todo' };

// El periodo elegido se recuerda mientras la app está abierta (no se guarda en el dispositivo).
let elegido = 'semana';

const textoSinEstimar = (n) => (n === 1 ? 'Hay 1 hueco sin estimar; no suma a la cifra.' : `Hay ${n} huecos sin estimar; no suman a la cifra.`);

function tarjetaReuniendo() {
  return el(
    'section',
    { class: 'reuniendo', 'aria-labelledby': 'reuniendo-titulo' },
    el('div', { class: 'reuniendo-sobre' }, 'Reuniendo datos'),
    el('p', { class: 'reuniendo-titulo', id: 'reuniendo-titulo' }, 'Tu primer reflejo aparece tras unos días de registros.'),
    el('p', {}, 'Mientras tanto, solo hace falta registrar. Aquí verás:'),
    el('ul', {}, el('li', {}, 'Tu ritmo por día, semana y mes'), el('li', {}, 'Las horas y los días en que más registras'), el('li', {}, 'La diferencia entre lo que recuerdas y lo que anotaste'))
  );
}

export function montarEspejo(contenedor) {
  const subtitulo = el('p', { class: 'espejo-sub' });
  const titulo = el('h2', { class: 'espejo-titulo', id: 'espejo-titulo' });
  const botones = PERIODOS.map((id) =>
    el('button', { type: 'button', 'data-periodo': id, 'aria-pressed': String(id === elegido), onclick: () => elegir(id) }, NOMBRES[id])
  );
  const etiqueta = el('div', { class: 'lectura-etiqueta' });
  const cifra = el('span', { class: 'lectura-grande' });
  const unidad = el('span', { class: 'lectura-unidad' });
  const deltaTexto = el('span', { class: 'texto' });
  const delta = el('div', { class: 'lectura-delta' }, el('span', { class: 'punto', 'aria-hidden': 'true' }), deltaTexto);
  const partesRegistradas = el('span');
  const partesApp = el('span', { class: 'app' });
  const partes = el('div', { class: 'lectura-partes' }, partesRegistradas, partesApp);
  const sinEstimar = el('div', { class: 'lectura-sin-estimar' });
  const nota = el('div', { class: 'lectura-sub' });
  const grafica = crearGrafica();
  const leyenda = el('div', { class: 'leyenda' });
  const tarjeta = el(
    'section',
    { class: 'espejo-tarjeta', 'aria-labelledby': 'espejo-titulo' },
    titulo,
    el('div', { class: 'periodos', role: 'group', 'aria-label': 'Periodo' }, botones),
    el('div', { class: 'lectura' }, etiqueta, el('div', { class: 'lectura-cifra' }, cifra, unidad), delta, partes, sinEstimar, nota),
    grafica.nodo,
    leyenda
  );
  const reuniendo = tarjetaReuniendo();
  const senales = crearSenales();
  const tarjetaIndice = crearIndice({ alMarcar: () => hojaDePeriodo({ alCambiar: actualizar }) });
  const tarjetaCobertura = crearCobertura();
  const tarjetaChequeo = crearTarjetaDeEspejo();
  const franja = crearFranja();
  const pantalla = el(
    'div',
    { class: 'espejo' },
    el('header', { class: 'espejo-cab' }, el('h1', {}, 'Espejo'), subtitulo),
    franja.nodo,
    reuniendo,
    tarjeta,
    senales.nodo,
    tarjetaIndice.nodo,
    tarjetaCobertura.nodo,
    tarjetaChequeo.nodo
  );
  contenedor.replaceChildren(pantalla);

  function elegir(id) {
    elegido = id;
    actualizar();
  }

  // Vuelve a leer los datos y a pintar; la estructura de la pantalla (y el foco en los botones) no se toca.
  function actualizar() {
    const ahora = Date.now();
    const ajustes = leerAjustes();
    const registros = leerRegistros(ajustes.habito);
    const periodos = leerPeriodos(ajustes.habito);
    const vacio = registros.length === 0 && periodos.length === 0;
    subtitulo.textContent = vacio ? SUBTITULO_VACIO : SUBTITULOS[ajustes.intencion] || SUBTITULOS.observar;
    reuniendo.hidden = !vacio;
    // La franja de la intención va debajo del título, también sin datos (entonces dice «Sin fijar» o «En camino»).
    franja.poner(franjaDeContexto({ intencion: ajustes.intencion, rumbo: leerRumbo(ajustes.habito), registros, periodos, ahora }));
    for (const nodo of [tarjeta, senales.nodo, tarjetaIndice.nodo, tarjetaCobertura.nodo]) nodo.hidden = vacio;
    // El chequeo no depende de los registros: con él encendido, la tarjeta sale aunque todavía no haya ninguno.
    const conChequeo = ajustes.chequeo === true;
    tarjetaChequeo.poner({ activo: conChequeo, cuantos: conChequeo ? leerChequeos().length : 0 });
    if (vacio) return;
    // Con la intención «Entender», lo primero son las señales; con las demás, la gráfica. Se mueve el nodo, no se reordena con CSS,
    // para que el orden de lectura y de tabulación sea el que se ve. Solo se mueve si hace falta (un nodo movido pierde el foco).
    if (ajustes.intencion === 'entender') {
      if (senales.nodo.nextElementSibling !== tarjeta) pantalla.insertBefore(senales.nodo, tarjeta);
    } else if (tarjeta.nextElementSibling !== senales.nodo) pantalla.insertBefore(senales.nodo, tarjeta.nextElementSibling);

    const m = modeloDe(elegido, { registros, periodos, ahora, habito: ajustes.habito });
    const l = m.lectura;
    botones.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.periodo === elegido)));
    titulo.textContent = m.titulo;
    etiqueta.textContent = l.etiqueta;
    cifra.textContent = l.cifra;
    unidad.textContent = l.unidad;
    // Mismo reparto de colores que en Hoy, medido contra la media del propio usuario; sin media, gris.
    tarjeta.style.setProperty('--col', l.razon === null ? GRIS : colorAguja(l.razon));
    tarjeta.style.setProperty('--col-texto', l.razon === null ? TINTA : colorTexto(l.razon));
    delta.hidden = l.delta === null;
    deltaTexto.textContent = l.delta || '';
    partes.hidden = l.partes === null;
    partesRegistradas.textContent = l.partes ? l.partes.registradas + ' + ' : '';
    partesApp.textContent = l.partes ? l.partes.estimadas : '';
    sinEstimar.hidden = !l.sinEstimar;
    sinEstimar.textContent = l.sinEstimar ? textoSinEstimar(l.sinEstimar) : '';
    nota.textContent = l.sub;
    grafica.poner(m.grafica, m.aria);
    leyenda.replaceChildren(
      ...m.leyenda.map((item) => el('div', { class: 'leyenda-item' }, el('span', { class: 'muestra m-' + item.clave, 'aria-hidden': 'true' }), el('span', {}, item.texto)))
    );

    // Las tarjetas de debajo usan todo el historial, no el periodo elegido.
    const ref = referencia(registros, ahora);
    senales.poner({ hora: porHora(registros, ref), dia: porDia(registros, ref), animo: animo(registros) });
    tarjetaIndice.poner(indice(periodos, registros, ahora), contrasteConElPasado(registros, periodos, ahora), lineaPonderada(registros, periodos, ahora));
    tarjetaCobertura.poner(cobertura(registros, periodos, ahora, ajustes.habito));
  }

  actualizar();
  const reloj = setInterval(actualizar, REFRESCO_MS);
  const alVolver = () => {
    if (document.visibilityState === 'visible') actualizar();
  };
  document.addEventListener('visibilitychange', alVolver);
  const alCambiarTamano = () => grafica.ajustar();
  window.addEventListener('resize', alCambiarTamano);
  return () => {
    clearInterval(reloj);
    document.removeEventListener('visibilitychange', alVolver);
    window.removeEventListener('resize', alCambiarTamano);
  };
}
