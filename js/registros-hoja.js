// Marea · hoja «Mis registros» (Yo → Mis datos): los registros por días y los periodos que marcó el usuario, para revisarlos o quitarlos.
// Quitar pide confirmación y no se puede deshacer (si hay copia de seguridad, sigue en ella). Hoy y Espejo se recalculan solos cada vez que se abren.
// Dentro de una hoja el aviso de abajo queda tapado: lo hecho se dice en la propia hoja (un texto que los lectores de pantalla leen) y los errores, en la hoja de confirmar.
import { el } from './dom.js';
import { abrirHoja } from './hojas.js';
import { hojaDeConfirmar } from './confirmar.js';
import { boton, cabeceraDeHoja, enlaceDeCierre, miniEtiqueta, parrafo } from './componentes.js';
import { leerAjustes, leerPeriodos, leerRegistros, quitarEntrada } from './datos.js';
import { DIAS_POR_TRAMO, cabeceraDeDia, diasDeRegistros, filaDeRegistro, filasDePeriodos, notaDeDia, textoDeCuenta } from './registros-datos.js';

const SUB = 'Lo que has anotado en este móvil, por días. Si te equivocaste, puedes quitar un registro.';
const NOTA_FINAL = 'Un día sin registros se confirma solo cuando pasan 42 h desde que acabó, y siempre «según tus datos»: la app no sabe si no hubo consumo o si no lo anotaste. Nunca lo declaras tú.';
const NOTA_NO_SE_DESHACE = 'No se puede deshacer. Si guardaste una copia de seguridad, sigue en ella.';
const NOTA_REGISTRO = NOTA_NO_SE_DESHACE + ' Si te equivocaste con la hora, quita el registro y anota otro con retraso.';
const NOTA_PERIODO = NOTA_NO_SE_DESHACE + ' Si te equivocaste, puedes volver a marcar el periodo.';
const NO_SE_PUDO_QUITAR = 'No se ha podido quitar: el navegador no deja a la app cambiar lo guardado. No se ha quitado nada.';

// alCambiar(): se llama cuando se quita algo, para que Yo vuelva a leer.
export function hojaDeRegistros({ alCambiar = () => {} } = {}) {
  let hoja = null;
  let tramos = 1; // cuántos tramos de 7 días se enseñan
  const estado = el('p', { class: 'registros-estado', role: 'status' });
  const cuerpo = el('div', { class: 'registros' });

  function quitar({ id, titulo, descripcion, nota, hecho }) {
    let quitado = false;
    estado.textContent = ''; // lo que decía la última vez ya no vale: el aviso nuevo, si lo hay, es de esta
    hojaDeConfirmar({
      titulo,
      texto: `Se quita ${descripcion} de este móvil y de tus gráficas.`,
      nota,
      ir: 'Quitar',
      alIr: (confirmacion) => {
        // Si ya no está (se quitó desde otra pestaña), lo que se pedía ya es verdad: se repinta igual.
        const r = quitarEntrada(id);
        if (!r.ok && r.motivo !== 'no-existe') {
          confirmacion.error(NO_SE_PUDO_QUITAR);
          return;
        }
        quitado = true;
        confirmacion.cerrar();
      },
      // El navegador devuelve el foco al botón que abrió la confirmación antes de este aviso; luego se repinta y el foco se queda dentro de la hoja.
      alCerrar: () => {
        if (!quitado) return;
        estado.textContent = hecho;
        pintar();
        alCambiar();
        hoja.dialogo.focus({ preventScroll: true });
      },
    });
  }

  const botonQuitar = (etiqueta, alPulsar) => el('button', { type: 'button', class: 'reg-quitar', 'aria-label': etiqueta, onclick: alPulsar }, 'Quitar');

  function pintar(enfocarDesde = null) {
    const habito = leerAjustes().habito;
    const ahora = Date.now();
    const registros = leerRegistros(habito);
    const periodos = leerPeriodos(habito);
    const { dias, hayMas } = diasDeRegistros(registros, periodos, ahora, tramos * DIAS_POR_TRAMO);
    const partes = [];
    if (dias.length === 0) {
      partes.push(el('div', { class: 'reg-vacio' }, el('div', { class: 'reg-vacio-titulo' }, 'Sin registros'), el('p', {}, 'Todavía no has registrado nada. Cuando lo hagas, aparecerá aquí, día a día.')));
    }
    for (const d of dias) {
      const cabecera = cabeceraDeDia(d.inicio, ahora);
      const nota = notaDeDia(d, ahora);
      partes.push(
        el(
          'div',
          { class: 'reg-dia' },
          el('div', { class: 'reg-dia-cab' }, el('h3', { class: 'reg-dia-titulo', tabindex: '-1' }, cabecera), el('span', { class: 'reg-dia-cuenta' }, textoDeCuenta(d.registros.length))),
          d.registros.map((r) => {
            const f = filaDeRegistro(r, habito, cabecera);
            return el(
              'div',
              { class: 'reg-fila' },
              el('span', { class: 'reg-hora' }, f.hora),
              el('span', { class: 'reg-textos' }, el('span', { class: 'reg-nombre' }, f.etiqueta), el('span', { class: 'reg-sub' }, f.sub)),
              botonQuitar(f.quitar, () => quitar({ id: f.id, titulo: 'Quitar este registro', descripcion: f.descripcion, nota: NOTA_REGISTRO, hecho: 'Registro quitado.' }))
            );
          }),
          nota ? el('p', { class: 'reg-nota' }, nota) : null
        )
      );
    }
    if (hayMas) partes.push(boton(`Ver ${DIAS_POR_TRAMO} días más`, () => { tramos += 1; pintar(dias.length); }));
    const filas = filasDePeriodos(periodos, habito, ahora);
    if (filas.length) {
      partes.push(
        el(
          'div',
          { class: 'reg-dia' },
          miniEtiqueta('Periodos que marcaste'),
          filas.map((f) =>
            el(
              'div',
              { class: 'reg-fila reg-periodo' },
              el('span', { class: 'reg-textos' }, el('span', { class: 'reg-nombre' }, f.etiqueta), el('span', { class: 'reg-sub' }, f.sub)),
              botonQuitar(f.quitar, () => quitar({ id: f.id, titulo: f.titulo, descripcion: f.descripcion, nota: NOTA_PERIODO, hecho: f.hecho }))
            )
          )
        )
      );
    }
    cuerpo.replaceChildren(...partes);
    // Tras «Ver 7 días más», el foco va al primer día nuevo: el botón que se pulsó ya no existe.
    if (enfocarDesde !== null) {
      const nuevo = cuerpo.querySelectorAll('.reg-dia-titulo')[enfocarDesde];
      if (nuevo) nuevo.focus();
    }
  }

  const contenido = [cabeceraDeHoja('Mis registros', SUB), estado, cuerpo, parrafo(NOTA_FINAL, { pequeno: true }), enlaceDeCierre(() => hoja.cerrar())];
  hoja = abrirHoja({ etiqueta: 'Mis registros', contenido });
  pintar();
  return hoja;
}
