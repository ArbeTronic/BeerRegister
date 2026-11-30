// Marea · «Mis métodos»: lo que el usuario hace mientras espera un antojo (salir a caminar, un vaso de agua, escribir qué siente…).
// Son ideas suyas, no tratamientos: la app no promete que funcionen (principio 7). Los ejemplos solo se añaden si el usuario los toca y se
// pueden cambiar o quitar; también escribe los suyos. Todo vive solo en este dispositivo (js/apoyo-datos.js).
// En la hoja del antojo se elige cuál se ha probado, y queda en «Mis antojos» junto a cómo acabó. Eso alimenta un espejo, no un marcador:
// cuántas veces se anotó cada método y cuántas dijo el usuario que iba «más suave». Sin puntos, sin rachas y sin recomendar.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { avisar } from './aviso.js';
import { EJEMPLOS_METODOS, MAX_METODO, MAX_METODOS, guardarMetodo, leerMetodos, quitarMetodo } from './apoyo-datos.js';
import { boton, cabeceraDeHoja, enlace, enlaceDeCierre, errorDeHoja, miniEtiqueta, parrafo } from './componentes.js';

const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';

// Una línea para el resumen: «Ducharme · 2 veces · 1 más suave».
export const textoDeResumen = ({ metodo, veces, suaves }) => `${metodo} · ${veces} ${veces === 1 ? 'vez' : 'veces'} · ${suaves} ${suaves === 1 ? 'más suave' : 'más suaves'}`;

// La hoja para ver, añadir y quitar métodos del hábito activo. alCambiar: quien la abrió vuelve a leer.
export function hojaDeMetodos({ habito, alCambiar = () => {} }) {
  let hoja = null;
  const error = errorDeHoja();
  const zona = el('div', { class: 'metodos-zona' });
  const campo = el('input', { class: 'campo-linea', id: 'metodo-nuevo', type: 'text', maxlength: String(MAX_METODO), autocomplete: 'off' });
  const letras = el('div', { class: 'contador-letras', 'aria-live': 'off' });

  function anadir(nombre) {
    error.textContent = '';
    if (!String(nombre).trim()) {
      error.textContent = 'Escribe qué haces, con tus palabras.';
      return false;
    }
    const r = guardarMetodo({ habito, nombre });
    if (r.metodo) {
      alCambiar();
      pintar();
      return true;
    }
    if (r.motivo === 'repetido') avisar('Ya lo tienes en tu lista.');
    else if (r.motivo === 'llenos') avisar(`Ya tienes ${MAX_METODOS}. Quita alguno para añadir otro.`);
    else error.textContent = MENSAJE_NO_GUARDADO;
    return false;
  }

  function pintar() {
    const suyos = leerMetodos(habito);
    const tengo = new Set(suyos.map((m) => m.nombre.toLowerCase()));
    const ejemplos = (EJEMPLOS_METODOS[habito] || EJEMPLOS_METODOS.otro).filter((e) => !tengo.has(e.toLowerCase()));
    zona.replaceChildren(
      miniEtiqueta('Mis métodos'),
      suyos.length
        ? el(
            'ul',
            { class: 'metodos-lista' },
            ...suyos.map((m) =>
              el(
                'li',
                { class: 'caja-suave metodo-fila' },
                el('span', { class: 'metodo-nombre' }, m.nombre),
                enlace(
                  'Quitar',
                  () => {
                    error.textContent = '';
                    if (!quitarMetodo(m.id).ok) error.textContent = MENSAJE_NO_GUARDADO;
                    else {
                      alCambiar();
                      pintar();
                    }
                  },
                  `Quitar «${m.nombre}»`
                )
              )
            )
          )
        : parrafo('Todavía no tienes ninguno. Toca un ejemplo o escribe el tuyo.'),
      ejemplos.length ? miniEtiqueta('Ideas para empezar') : null,
      ejemplos.length ? parrafo('Tócalas para añadirlas a tu lista. No hay una que valga para todos.', { pequeno: true }) : null,
      ejemplos.length ? el('div', { class: 'fichas metodos-ejemplos' }, ...ejemplos.map((e) => boton(e, () => anadir(e), { etiqueta: `Añadir «${e}»` }))) : null
    );
  }

  const marcarLetras = () => {
    letras.textContent = `${campo.value.length} de ${MAX_METODO} letras`;
    error.textContent = '';
  };
  campo.addEventListener('input', marcarLetras);
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (anadir(campo.value)) {
        campo.value = '';
        marcarLetras();
      }
    }
  });
  marcarLetras();
  pintar();

  hoja = abrirHoja({
    etiqueta: 'Mis métodos',
    contenido: [
      cabeceraDeHoja('Mis métodos', 'Lo que haces mientras esperas un antojo. Son ideas tuyas: la app no promete que funcionen.'),
      zona,
      el('label', { class: 'campo-etiqueta', for: 'metodo-nuevo' }, 'Añadir uno tuyo'),
      campo,
      letras,
      boton('Añadir a mi lista', () => {
        if (anadir(campo.value)) {
          campo.value = '';
          marcarLetras();
        }
      }),
      error,
      parrafo('Se guardan solo en tu móvil. En la espera de un antojo podrás marcar cuál has probado, y quedará en «Mis antojos».', { pequeno: true }),
      enlaceDeCierre(() => hoja.cerrar()),
    ],
  });
  return hoja;
}
