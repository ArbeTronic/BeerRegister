// Marea · Yo → Acerca de → «Ciencia en la app»: la lista de las fichas de ciencia y la hoja «Referencias y DOI» (bloque 5 de la maqueta).
// Principio 7: cada ficha dice de dónde viene y lo que NO dice, y cada cita se comprobó (js/referencias-datos.js). Lo que no se pudo comprobar no se muestra.
// Las fichas se abren encima de la lista (cerrarlas vuelve a ella). Tocar un identificador abre su página en el navegador solo si el usuario lo pulsa:
// es una salida que decide él en ese momento, y la app no envía nada suyo.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { hojaDeCiencia } from './ciencia-hojas.js';
import { FICHAS, fichasDe } from './ciencia-datos.js';
import { FECHA_COMPROBACION, REFERENCIAS, TITULOS_DE_SECCION, etiquetaDeIdentificador, textoDeUsos, urlDeIdentificador } from './referencias-datos.js';
import { boton, enlaceDeCierre, filaDeAjuste, miniEtiqueta, parrafo, separador } from './componentes.js';

export const TEXTO_SALUD_PENDIENTE = 'Los textos de salud siguen pendientes de revisión profesional.';
const SUB_LISTA = 'Las ideas de las que sale lo que ves. Cada una dice de dónde viene y lo que no dice.';
const SUB_REFERENCIAS = 'Las fuentes de las fichas, con su identificador cuando se pudo comprobar. Tocar uno abre su página en el navegador, solo si tú lo pulsas.';
const SIN_IDENTIFICADOR = 'Sin identificador comprobado';
const NOTA_COMPROBACION = `Comprobadas el ${FECHA_COMPROBACION} (las de «Etapas del cambio», «Hábito» y «Pesar el ahora y el después», el 30 nov 2026) contra una ficha, un resumen o el propio texto, en la revista, en una biblioteca o en una web oficial. No se han leído los artículos completos. Lo que no se pudo comprobar (algunos DOI y números) no se muestra. Los datos de «Ayuda profesional» llevan su fuente en su propia ventana.`;

const cabecera = (titulo, sub) =>
  el(
    'div',
    { class: 'hoja-cabecera con-insignia' },
    el('span', { class: 'insignia-verde' }, `Referencias comprobadas · ${FECHA_COMPROBACION}`),
    el('div', { class: 'hoja-titulo' }, titulo),
    el('div', { class: 'hoja-sub' }, sub)
  );

// La lista de fichas del hábito activo (las del alcohol solo salen con el alcohol). Devuelve la hoja ({cerrar, dialogo}).
export function hojaDeLista(habito) {
  let hoja = null;
  const filas = [];
  for (const clave of fichasDe(habito)) {
    if (filas.length) filas.push(separador());
    filas.push(filaDeAjuste({ nombre: FICHAS[clave].title, alPulsar: () => hojaDeCiencia(clave, { volverALista: true }) }).nodo);
  }
  const contenido = [
    cabecera('Ciencia en la app', SUB_LISTA),
    el('div', { class: 'ciencia-lista' }, filas),
    boton('Ver todas las referencias, con su DOI', () => hojaDeReferencias()),
    parrafo(TEXTO_SALUD_PENDIENTE, { pequeno: true }),
    enlaceDeCierre(() => hoja.cerrar()),
  ];
  hoja = abrirHoja({ etiqueta: 'Ciencia en la app', contenido });
  return hoja;
}

let contador = 0;

// Una fuente: la cita, sus identificadores (cada uno es un enlace que se abre solo si se pulsa) y dónde se usa.
function referencia(ref) {
  contador += 1;
  const idCita = `ref-cita-${contador}`;
  return el(
    'div',
    { class: 'ref' },
    el('p', { class: 'ref-cita', id: idCita }, ref.cita),
    ref.ids.length === 0
      ? el('p', { class: 'ref-sin-id' }, SIN_IDENTIFICADOR)
      : el(
          'div',
          { class: 'ref-ids' },
          ref.ids.map((id) =>
            // aria-describedby: el lector de pantalla dice «DOI 10.…, enlace» y, después, de qué fuente es.
            el('a', { class: 'ref-id', href: urlDeIdentificador(id), target: '_blank', rel: 'noopener noreferrer', 'aria-describedby': idCita }, etiquetaDeIdentificador(id))
          )
        ),
    el('p', { class: 'ref-usos' }, textoDeUsos(ref))
  );
}

// «Referencias y DOI»: todas las fuentes, por secciones. Se abre encima de la lista.
export function hojaDeReferencias() {
  let hoja = null;
  const secciones = Object.keys(TITULOS_DE_SECCION).map((seccion) =>
    el('div', { class: 'refs-seccion' }, miniEtiqueta(TITULOS_DE_SECCION[seccion]), REFERENCIAS.filter((r) => r.seccion === seccion).map(referencia))
  );
  const contenido = [
    cabecera('Referencias y DOI', SUB_REFERENCIAS),
    secciones,
    parrafo(NOTA_COMPROBACION, { pequeno: true }),
    parrafo(TEXTO_SALUD_PENDIENTE, { pequeno: true }),
    enlaceDeCierre(() => hoja.cerrar(), 'Volver a la lista'),
  ];
  hoja = abrirHoja({ etiqueta: 'Referencias y DOI', contenido });
  return hoja;
}
