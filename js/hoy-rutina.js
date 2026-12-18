// Marea · «Tu rutina» en Hoy: cuando abres la app dentro de una de tus franjas (o poco antes), una tarjeta con tu propio dato y tus alternativas.
// No es una notificación (principio 6): solo se ve si abres la app. Sale de lo que el usuario ha definido en «Mis rutinas» (js/rutinas-datos.js)
// y de sus registros; no compara con nadie ni pone umbrales ajenos (principio 4). Tono neutro y sin humor (es un antojo en potencia).
// «Pruebo esto» anota la alternativa que eliges como nota tuya (sin puntos ni rachas: principio 2) y «Ahora no» la quita hasta la próxima ocasión.
// Con el aviso de la ciencia detrás (ficha «Hábito: contexto y respuesta»), que también dice lo que el estudio no dice.
import { el } from './dom.js';
import { boton, enlace, enlaceCiencia, miniEtiqueta } from './componentes.js';
import { hojaDeCiencia } from './ciencia-hojas.js';
import { DIAS_DEL_DATO, enFranja, minutoDelDia, textoDeFranja, textoDeMinuto } from './rutinas-datos.js';

export const ETIQUETA_RUTINA = 'Tu rutina';
export const TEXTO_INVITACION = 'Si no cambias nada, la rutina sigue igual. ¿Pruebas otra cosa hoy?';
export const TEXTO_SIN_ALTERNATIVAS = 'Aún no tienes alternativas para esta rutina. Añade las tuyas y saldrán aquí.';
export const BOTON_AHORA_NO = 'Ahora no';
export const BOTON_EDITAR = 'Cambiar mi rutina';
export const AVISO_AHORA_NO = 'Vale. Hoy no te lo vuelvo a recordar en esta franja.';
export const MENSAJE_NO_GUARDADO = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.';
export const avisoDeElegida = (texto) => `Anotado: «${texto}». Es solo una nota tuya.`;

// Las tres líneas de la tarjeta, a partir de lo que devuelve rutinaDeHoy y la hora: dónde estás respecto a la franja, tu dato y la invitación.
export function textosDeRutina({ rutina, dato }, ahora) {
  const dentro = enFranja(minutoDelDia(ahora), rutina.desde, rutina.hasta);
  const donde = dentro ? `Estás en tu franja ${textoDeFranja(rutina)}.` : `Tu franja empieza a las ${textoDeMinuto(rutina.desde)} (${textoDeFranja(rutina)}).`;
  const cuantos =
    dato.registros === 0
      ? 'Todavía no hay registros tuyos en esta franja.'
      : `En los últimos ${DIAS_DEL_DATO} días hay ${dato.registros} ${dato.registros === 1 ? 'registro tuyo' : 'registros tuyos'} en esta franja, en ${dato.dias} ${dato.dias === 1 ? 'día' : 'días'}.`;
  return { donde, cuantos, invitacion: TEXTO_INVITACION };
}

// alElegir(rutina, alternativa), alAhoraNo(rutina, inicio) y alEditar(rutina) los resuelve quien monta la tarjeta (Hoy).
export function crearRutinaDeHoy({ alElegir, alAhoraNo, alEditar }) {
  const etiqueta = el('div', { class: 'mini-etiqueta', id: 'rutina-hoy-etiqueta' }, ETIQUETA_RUTINA);
  const titulo = el('div', { class: 'rutina-hoy-titulo' });
  const donde = el('p', { class: 'rutina-hoy-texto' });
  const cuantos = el('p', { class: 'rutina-hoy-texto' });
  const invitacion = el('p', { class: 'rutina-hoy-texto rutina-hoy-invitacion' });
  const opciones = el('div', { class: 'fichas rutina-hoy-opciones' });
  const botones = el('div', { class: 'rutina-hoy-botones' });
  const enlaceDeCiencia = enlaceCiencia(() => hojaDeCiencia('habito'));
  const nodo = el('div', { class: 'rutina-hoy', role: 'group', 'aria-labelledby': 'rutina-hoy-etiqueta', hidden: true }, etiqueta, titulo, donde, cuantos, invitacion, opciones, botones, enlaceDeCiencia);
  let clave = null;
  return {
    nodo,
    // «sale» es lo que devuelve rutinaDeHoy (o null). Solo se repinta si cambia algo: el foco de los botones no se pierde en cada refresco.
    poner(sale, ahora) {
      if (!sale) {
        if (!nodo.hidden) nodo.hidden = true;
        clave = null;
        return;
      }
      const t = textosDeRutina(sale, ahora);
      const r = sale.rutina;
      const nueva = JSON.stringify([r.id, r.nombre, r.alternativas, sale.inicio, t.donde, t.cuantos]);
      if (nodo.hidden) nodo.hidden = false;
      if (nueva === clave) return;
      clave = nueva;
      titulo.textContent = r.nombre;
      donde.textContent = t.donde;
      cuantos.textContent = t.cuantos;
      invitacion.textContent = r.alternativas.length ? t.invitacion : TEXTO_SIN_ALTERNATIVAS;
      opciones.hidden = r.alternativas.length === 0;
      opciones.replaceChildren(...r.alternativas.map((a) => boton(a.texto, () => alElegir(r, a), { etiqueta: `Pruebo esto: ${a.texto}` })));
      botones.replaceChildren(enlace(BOTON_AHORA_NO, () => alAhoraNo(r, sale.inicio)), enlace(BOTON_EDITAR, () => alEditar(r)));
    },
  };
}
