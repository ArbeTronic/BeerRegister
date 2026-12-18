// Marea · «Mis rutinas»: la hoja donde el usuario crea, cambia y quita sus rutinas (antes de comer, al salir del trabajo…), pone su franja horaria y
// escribe sus alternativas. Las franjas que la app propone salen de los registros del propio usuario y las acepta, las cambia o las ignora él
// (principio 3). Los nombres y las alternativas de ejemplo solo se añaden si el usuario los toca. Son ideas suyas, no tratamientos (principio 7).
// Todo vive solo en este dispositivo (js/rutinas-datos.js). La hoja cambia de vista dentro de sí misma (lista ↔ rutina) en vez de apilar hojas.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { hojaDeConfirmar } from './confirmar.js';
import { leerRegistros } from './datos.js';
import { boton, cabeceraDeHoja, enlace, enlaceDeCierre, errorDeHoja, grupoDeBotones, miniEtiqueta, parrafo } from './componentes.js';
import {
  ANTELACIONES,
  ANTELACION_INICIAL,
  EJEMPLOS_ALTERNATIVAS,
  EJEMPLOS_NOMBRES,
  MAX_ALTERNATIVA,
  MAX_ALTERNATIVAS,
  MAX_NOMBRE_RUTINA,
  MAX_RUTINAS,
  guardarAlternativa,
  guardarRutina,
  leerRutinas,
  minutoDeTexto,
  proponerRutinas,
  quitarAlternativa,
  quitarRutina,
  resumenDeElecciones,
  textoDeFranja,
  textoDeMinuto,
} from './rutinas-datos.js';

const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';
const FRANJA_NUEVA = { desde: 13 * 60, hasta: 14 * 60 };

// «Beber un vaso de agua · 2 veces», para el resumen de lo que has elegido.
export const textoDeEleccion = ({ alternativa, veces }) => `${alternativa} · ${veces} ${veces === 1 ? 'vez' : 'veces'}`;
export const textoDePropuesta = (p) => `Sueles registrar ${textoDeFranja(p)}: ${p.registros} registros en ${p.dias} días.`;
export const textoDeAntelacion = (min) => `${min} min antes`;

// alCambiar: quien la abrió vuelve a leer. rutinaId: abrirla ya en una rutina concreta (desde la tarjeta de Hoy: «Cambiar mi rutina»).
export function hojaDeRutinas({ habito, alCambiar = () => {}, rutinaId = null }) {
  let hoja = null;
  const zona = el('div', { class: 'rutinas-zona' });
  let vista = rutinaId ? { tipo: 'rutina', id: rutinaId } : { tipo: 'lista' };

  const ir = (nueva) => {
    vista = nueva;
    pintar();
    if (hoja) hoja.dialogo.scrollTop = 0;
  };

  // ---------- La lista
  function pintarLista() {
    const rutinas = leerRutinas(habito);
    const propuestas = proponerRutinas(leerRegistros(habito), Date.now(), rutinas);
    const nombres = new Map(rutinas.map((r) => [r.id, r.nombre]));
    const elegidas = resumenDeElecciones(habito);
    zona.replaceChildren(
      cabeceraDeHoja('Mis rutinas', 'Situaciones en las que sueles empezar. Tú las nombras y pones la franja; la app te lo recuerda cuando abres la app, sin notificaciones.'),
      rutinas.length
        ? el(
            'ul',
            { class: 'rutinas-lista' },
            ...rutinas.map((r) =>
              el(
                'li',
                { class: 'caja-suave rutina-fila' },
                el('div', { class: 'rutina-nombre' }, r.nombre),
                el('div', { class: 'rutina-detalle' }, `${textoDeFranja(r)} · ${textoDeAntelacion(r.antes)} · ${r.alternativas.length} ${r.alternativas.length === 1 ? 'alternativa' : 'alternativas'}`),
                enlace('Cambiar', () => ir({ tipo: 'rutina', id: r.id }), `Cambiar la rutina «${r.nombre}»`)
              )
            )
          )
        : parrafo('Todavía no tienes ninguna. Crea una con tu franja, o mira lo que propone la app según tus registros.'),
      propuestas.length ? miniEtiqueta('Según tus registros') : null,
      propuestas.length ? parrafo('Son propuestas a partir de tus propios registros hechos en el momento. Tú decides si las usas.', { pequeno: true }) : null,
      ...propuestas.map((p) =>
        el('div', { class: 'caja-suave rutina-fila' }, el('div', { class: 'rutina-detalle' }, textoDePropuesta(p)), boton('Crear una rutina con esta franja', () => ir({ tipo: 'rutina', id: null, desde: p.desde, hasta: p.hasta }), { etiqueta: `Crear una rutina ${textoDeFranja(p)}` }))
      ),
      rutinas.length < MAX_RUTINAS ? boton('Nueva rutina', () => ir({ tipo: 'rutina', id: null }), { principal: true }) : parrafo(`Ya tienes ${MAX_RUTINAS}. Quita alguna para añadir otra.`, { pequeno: true }),
      elegidas.length ? miniEtiqueta('Lo que has anotado que probaste') : null,
      elegidas.length ? el('ul', { class: 'rutinas-lista' }, ...elegidas.map((x) => el('li', { class: 'caja-suave rutina-fila' }, el('div', { class: 'rutina-detalle' }, `${nombres.get(x.rutinaId) || 'Una rutina que quitaste'} · ${textoDeEleccion(x)}`)))) : null,
      elegidas.length ? parrafo('Es un espejo, no un marcador: cuenta lo que tú anotas, sin puntos ni rachas ni recomendaciones.', { pequeno: true }) : null,
      parrafo('La app solo mira la hora cuando la abres: no envía avisos ni contacta con nadie. Todo se guarda solo en tu móvil.', { pequeno: true }),
      enlaceDeCierre(() => hoja.cerrar())
    );
  }

  // ---------- Una rutina (nueva o ya hecha)
  function pintarRutina() {
    const existente = vista.id ? leerRutinas(habito).find((r) => r.id === vista.id) : null;
    if (vista.id && !existente) return ir({ tipo: 'lista' }); // la quitaron o no existe
    let id = existente ? existente.id : null;
    let yaGuardada = !!existente;
    let antes = existente ? existente.antes : ANTELACION_INICIAL;
    const error = errorDeHoja();
    const nombre = el('input', { class: 'campo-linea', id: 'rutina-nombre', type: 'text', maxlength: String(MAX_NOMBRE_RUTINA), autocomplete: 'off', value: existente ? existente.nombre : '' });
    const letras = el('div', { class: 'contador-letras', 'aria-live': 'off' });
    const marcarLetras = () => {
      letras.textContent = `${nombre.value.length} de ${MAX_NOMBRE_RUTINA} letras`;
      error.textContent = '';
    };
    nombre.addEventListener('input', marcarLetras);
    marcarLetras();
    const desde = el('input', { class: 'campo-linea', id: 'rutina-desde', type: 'time', step: '300', value: textoDeMinuto(existente ? existente.desde : vista.desde ?? FRANJA_NUEVA.desde) });
    const hasta = el('input', { class: 'campo-linea', id: 'rutina-hasta', type: 'time', step: '300', value: textoDeMinuto(existente ? existente.hasta : vista.hasta ?? FRANJA_NUEVA.hasta) });
    desde.addEventListener('input', () => (error.textContent = ''));
    hasta.addEventListener('input', () => (error.textContent = ''));
    const grupoAntes = grupoDeBotones({
      opciones: ANTELACIONES.map((m) => [m, textoDeAntelacion(m)]),
      etiqueta: 'Cuánto antes quieres que te lo recuerde, al abrir la app',
      alElegir: (m) => {
        antes = m;
        grupoAntes.poner(antes);
      },
    });
    grupoAntes.poner(antes);
    const ejemplosNombre = (EJEMPLOS_NOMBRES[habito] || EJEMPLOS_NOMBRES.otro).filter((e) => !leerRutinas(habito).some((r) => r.nombre.toLowerCase() === e.toLowerCase()));

    const alternativas = el('div', { class: 'rutinas-alternativas' });
    function pintarAlternativas() {
      const actual = id ? leerRutinas(habito).find((r) => r.id === id) : null;
      if (!actual) {
        alternativas.replaceChildren(miniEtiqueta('Mis alternativas'), parrafo('Guarda la rutina y podrás añadir aquí lo que prefieres hacer en esa franja.', { pequeno: true }));
        return;
      }
      const tengo = new Set(actual.alternativas.map((a) => a.texto.toLowerCase()));
      const ejemplos = (EJEMPLOS_ALTERNATIVAS[habito] || EJEMPLOS_ALTERNATIVAS.otro).filter((e) => !tengo.has(e.toLowerCase()));
      const campo = el('input', { class: 'campo-linea', id: 'alternativa-nueva', type: 'text', maxlength: String(MAX_ALTERNATIVA), autocomplete: 'off' });
      const errorAlt = errorDeHoja();
      const anadir = (texto) => {
        errorAlt.textContent = '';
        if (!String(texto).trim()) {
          errorAlt.textContent = 'Escribe qué harías, con tus palabras.';
          return false;
        }
        const r = guardarAlternativa({ rutinaId: id, texto });
        if (r.alternativa) {
          alCambiar();
          pintarAlternativas();
          return true;
        }
        if (r.motivo === 'repetida') avisar('Ya la tienes en tu lista.');
        else if (r.motivo === 'llenas') avisar(`Ya tienes ${MAX_ALTERNATIVAS}. Quita alguna para añadir otra.`);
        else errorAlt.textContent = MENSAJE_NO_GUARDADO;
        return false;
      };
      campo.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (anadir(campo.value)) campo.value = '';
        }
      });
      alternativas.replaceChildren(
        miniEtiqueta('Mis alternativas'),
        parrafo('Lo que prefieres hacer en esta franja. Saldrán como botones en Hoy. Son ideas tuyas: la app no promete que funcionen.', { pequeno: true }),
        actual.alternativas.length
          ? el(
              'ul',
              { class: 'metodos-lista' },
              ...actual.alternativas.map((a) =>
                el(
                  'li',
                  { class: 'caja-suave metodo-fila' },
                  el('span', { class: 'metodo-nombre' }, a.texto),
                  enlace(
                    'Quitar',
                    () => {
                      if (!quitarAlternativa({ rutinaId: id, id: a.id }).ok) errorAlt.textContent = MENSAJE_NO_GUARDADO;
                      else {
                        alCambiar();
                        pintarAlternativas();
                      }
                    },
                    `Quitar «${a.texto}»`
                  )
                )
              )
            )
          : parrafo('Todavía no tienes ninguna. Toca un ejemplo o escribe la tuya.'),
        ejemplos.length ? miniEtiqueta('Ideas para empezar') : null,
        ejemplos.length ? el('div', { class: 'fichas metodos-ejemplos' }, ...ejemplos.map((e) => boton(e, () => anadir(e), { etiqueta: `Añadir «${e}»` }))) : null,
        el('label', { class: 'campo-etiqueta', for: 'alternativa-nueva' }, 'Añadir una tuya'),
        campo,
        boton('Añadir a mi lista', () => {
          if (anadir(campo.value)) campo.value = '';
        }),
        errorAlt
      );
    }

    function guardar() {
      error.textContent = '';
      const d = minutoDeTexto(desde.value);
      const h = minutoDeTexto(hasta.value);
      if (!nombre.value.trim()) return void (error.textContent = 'Ponle un nombre, con tus palabras.');
      if (d === null || h === null) return void (error.textContent = 'Pon la hora de inicio y la de fin.');
      if (d === h) return void (error.textContent = 'La hora de inicio y la de fin tienen que ser distintas.');
      const r = guardarRutina({ id, habito, nombre: nombre.value, desde: d, hasta: h, antes });
      if (r.rutina) {
        id = r.rutina.id;
        alCambiar();
        avisar(yaGuardada ? 'Rutina guardada.' : 'Rutina guardada. Ahora puedes añadir tus alternativas.');
        yaGuardada = true;
        pintarAlternativas();
        titulo.textContent = 'Mi rutina';
        quitar.hidden = false;
      } else if (r.motivo === 'repetida') error.textContent = 'Ya tienes una rutina con ese nombre.';
      else if (r.motivo === 'llenas') error.textContent = `Ya tienes ${MAX_RUTINAS}. Quita alguna para añadir otra.`;
      else error.textContent = MENSAJE_NO_GUARDADO;
    }

    const quitar = enlace('Quitar esta rutina', () => {
      const actual = leerRutinas(habito).find((r) => r.id === id);
      if (!actual) return;
      hojaDeConfirmar({
        titulo: 'Quitar esta rutina',
        texto: `Se quita «${actual.nombre}» y sus alternativas.`,
        nota: 'Lo que ya anotaste que probaste se queda en tu móvil.',
        ir: 'Quitar rutina',
        alIr: ({ cerrar, error: ponerError }) => {
          if (!quitarRutina(id).ok) return ponerError(MENSAJE_NO_GUARDADO);
          alCambiar();
          cerrar();
          ir({ tipo: 'lista' });
        },
      });
    });
    quitar.hidden = !id;
    const titulo = el('div', { class: 'hoja-titulo' }, id ? 'Mi rutina' : 'Nueva rutina');
    pintarAlternativas();

    zona.replaceChildren(
      el('div', { class: 'hoja-cabecera' }, titulo, el('div', { class: 'hoja-sub' }, 'Pon nombre y franja a una situación en la que sueles empezar. Al abrir la app dentro de la franja, o poco antes, te lo recuerda.')),
      el('label', { class: 'campo-etiqueta', for: 'rutina-nombre' }, 'Cómo la llamas'),
      nombre,
      letras,
      ejemplosNombre.length && !id ? el('div', { class: 'fichas metodos-ejemplos' }, ...ejemplosNombre.map((e) => boton(e, () => {
        nombre.value = e;
        marcarLetras();
      }, { etiqueta: `Usar el nombre «${e}»` }))) : null,
      el('div', { class: 'rutina-horas' }, el('div', {}, el('label', { class: 'campo-etiqueta', for: 'rutina-desde' }, 'Desde'), desde), el('div', {}, el('label', { class: 'campo-etiqueta', for: 'rutina-hasta' }, 'Hasta'), hasta)),
      miniEtiqueta('Recordármelo'),
      grupoAntes.nodo,
      boton('Guardar rutina', guardar, { principal: true }),
      error,
      alternativas,
      quitar,
      enlace('Volver a mis rutinas', () => ir({ tipo: 'lista' })),
      enlaceDeCierre(() => hoja.cerrar())
    );
  }

  function pintar() {
    if (vista.tipo === 'rutina') pintarRutina();
    else pintarLista();
  }

  pintar();
  hoja = abrirHoja({ etiqueta: 'Mis rutinas', contenido: zona });
  return hoja;
}
