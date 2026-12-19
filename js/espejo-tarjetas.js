// Marea · Espejo: las tarjetas de «Tus señales», del índice de autoengaño y de la cobertura (lo que se ve en pantalla).
// Las cuentas están en js/espejo-senales.js; aquí solo se construyen los nodos y se ponen los textos. Las barras son HTML y CSS (no SVG),
// para que sus números y etiquetas sigan el tamaño de letra y se ajusten al ancho de la pantalla. Las medidas dinámicas se ponen por el
// CSSOM (style.setProperty), que vale aunque más adelante se ponga una política de contenido estricta.
import { el } from './dom.js';
import { iconoAnimo } from './iconos.js';
import { MIN_DIAS_REFERENCIA, dec } from './espejo.js';

const fijar = (nodo, propiedad, valor) => {
  nodo.style.setProperty(propiedad, valor);
  return nodo;
};
const sobre = (texto) => el('div', { class: 'sobre' }, texto);
const porcentaje = (v) => `${v}%`;

// ---------- Tus señales
const EJE_HORAS = [0, 6, 12, 18, 23];
const INICIALES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function crearSenales() {
  const barrasHora = el('div', { class: 'barras-horas', role: 'img' });
  const ejeHora = el(
    'div',
    { class: 'barras-horas-eje', 'aria-hidden': 'true' },
    EJE_HORAS.map((h) => fijar(el('span', {}, String(h)), 'left', `${(((h + 0.5) / 24) * 100).toFixed(2)}%`))
  );
  const notaHora = el('p', { class: 'nota' });
  const barrasDia = el('div', { class: 'barras-dias', role: 'img' });
  const notaDia = el('p', { class: 'nota' });
  const filasAnimo = el('div', { class: 'animo-filas' });
  const notaAnimo = el('p', { class: 'nota' });
  const bloque = (titulo, ...contenido) => el('div', { class: 'senal' }, el('h3', {}, titulo), ...contenido);
  const nodo = el(
    'section',
    { class: 'espejo-senales tarjeta-extra', 'aria-labelledby': 'senales-titulo' },
    el('div', { class: 'tarjeta-cab' }, sobre('Tus señales'), el('h2', { class: 'tarjeta-titulo', id: 'senales-titulo' }, 'Cuándo registras'), el('p', { class: 'tarjeta-sub' }, 'Todo tu historial, sin importar el periodo elegido.')),
    bloque('Por hora del día', barrasHora, ejeHora, notaHora),
    bloque('Por día de la semana', barrasDia, notaDia),
    bloque('Ánimo al registrar', filasAnimo, notaAnimo)
  );
  return {
    nodo,
    poner({ hora, dia, animo }) {
      barrasHora.setAttribute('aria-label', hora.aria);
      // Solo se resaltan las horas que el texto dice que destacan (hora.afirma); una hora sin registros es una raya gris.
      barrasHora.replaceChildren(
        ...hora.cuentas.map((c, h) => fijar(el('div', { class: c === 0 ? 'barra vacia' : hora.afirma && hora.picos.includes(h) ? 'barra pico' : 'barra' }), '--h', hora.max ? c / hora.max : 0))
      );
      notaHora.textContent = hora.texto;

      barrasDia.setAttribute('aria-label', dia.aria);
      barrasDia.replaceChildren(
        ...dia.cuentas.map((c, i) =>
          el(
            'div',
            { class: 'dia-col' },
            el('span', { class: 'dia-valor' }, String(dia.porcentajes[i])),
            fijar(el('div', { class: dia.afirma && dia.altos.includes(i) ? 'dia-barra alta' : 'dia-barra' }), '--h', dia.max ? c / dia.max : 0),
            el('span', { class: 'dia-inicial' }, INICIALES[i])
          )
        )
      );
      notaDia.textContent = dia.texto;

      filasAnimo.hidden = animo.con === 0;
      filasAnimo.replaceChildren(
        ...animo.filas.map((f) =>
          el(
            'div',
            { class: 'animo-fila' },
            el('span', { class: 'animo-icono' }, iconoAnimo(f.id)),
            el('span', { class: 'animo-nombre' }, f.etiqueta),
            el('div', { class: 'pista', 'aria-hidden': 'true' }, fijar(el('div', { class: 'relleno marino' }), 'width', porcentaje(f.pct))),
            el('span', { class: 'animo-pct' }, `${f.pct} %`)
          )
        )
      );
      notaAnimo.textContent = animo.texto;
    },
  };
}

// ---------- Índice de autoengaño
export function crearIndice({ alMarcar }) {
  const filas = el('div', { class: 'indice-filas' });
  const vacio = el('p', { class: 'tarjeta-sub indice-vacio' }, 'Todavía no hay periodos con tu cifra y con registros dentro que comparar. Cuando marques uno, aparecerá aquí.');
  const resumen = el('div', { class: 'indice-resumen' });
  const base = el('div', { class: 'nota' });
  // «Antes de usar la app»: lo que calculabas de antes de registrar, frente a tu media anotada (js/recuerdo.js).
  const previo = el('div', { class: 'indice-previo', hidden: true });
  const nodo = el(
    'section',
    { class: 'espejo-indice tarjeta-extra', 'aria-labelledby': 'indice-titulo' },
    el(
      'div',
      { class: 'tarjeta-cab' },
      sobre('Índice de autoengaño'),
      el('h2', { class: 'tarjeta-titulo', id: 'indice-titulo' }, 'Lo que recuerdas, frente a lo que anotaste'),
      el('p', { class: 'tarjeta-sub' }, 'Estima un periodo pasado de memoria y la app lo compara con lo que registraste entonces.')
    ),
    filas,
    previo,
    vacio,
    el('div', { class: 'indice-pie' }, resumen, base),
    el('button', { type: 'button', class: 'pildora', onclick: alMarcar }, 'Marcar un periodo')
  );
  const barra = (texto, ancho, clase, numero) =>
    el('div', { class: 'indice-barra' }, el('span', { class: 'indice-nombre' }, texto), el('div', { class: 'pista', 'aria-hidden': 'true' }, fijar(el('div', { class: 'relleno ' + clase }), 'width', porcentaje(ancho))), el('span', { class: 'indice-num' }, String(numero)));
  return {
    nodo,
    poner(datos, contraste = { ok: false, motivo: 'sin-recuerdo' }, ponderada = { ok: false }) {
      const hayPrevio = contraste.ok || contraste.motivo === 'pocos-dias';
      previo.hidden = !hayPrevio;
      if (contraste.ok) {
        previo.replaceChildren(
          el(
            'div',
            { class: 'indice-fila' },
            el('div', { class: 'indice-cab' }, el('span', { class: 'indice-etiqueta' }, 'Antes de usar la app · por día'), el('span', { class: 'chip chip-' + contraste.veredicto }, contraste.chip)),
            barra('Calculabas', contraste.anchoCalculabas, 'ambar', dec(contraste.calculabas)),
            barra('Anotas', contraste.anchoAnotas, 'marino', dec(contraste.anotas)),
            el('div', { class: 'nota' }, contraste.nota + ` Tu media sale de ${contraste.dias} días con datos, según tus datos.`),
            ponderada.ok ? el('div', { class: 'nota' }, `Línea violeta de las gráficas: ${ponderada.texto}.`) : null
          )
        );
      } else if (contraste.motivo === 'pocos-dias') {
        previo.replaceChildren(
          el('div', { class: 'indice-fila' }, el('div', { class: 'indice-cab' }, el('span', { class: 'indice-etiqueta' }, 'Antes de usar la app · por día')), el('div', { class: 'nota' }, `Tu pauta de antes se comparará con lo que anotes cuando lleves ${MIN_DIAS_REFERENCIA} días registrados (llevas ${contraste.dias}).`))
        );
      }
      filas.replaceChildren(
        ...datos.filas.map((f) =>
          el(
            'div',
            { class: 'indice-fila' },
            el('div', { class: 'indice-cab' }, el('span', { class: 'indice-etiqueta' }, f.etiqueta), el('span', { class: 'chip chip-' + f.veredicto }, f.chip)),
            barra('Estimaste', f.anchoEstimado, 'ambar', f.estimado),
            barra('Registraste', f.anchoRegistrado, 'marino', f.registrado),
            el('div', { class: 'nota' }, f.nota)
          )
        )
      );
      filas.hidden = datos.filas.length === 0;
      vacio.hidden = datos.filas.length > 0 || hayPrevio;
      resumen.textContent = datos.resumen;
      base.textContent = datos.base;
      resumen.parentElement.hidden = datos.filas.length === 0;
    },
  };
}

// ---------- Cobertura de los últimos 30 días
export function crearCobertura() {
  const valorCobertura = el('span', { class: 'cobertura-valor' });
  const rellenoCobertura = el('div', { class: 'relleno marino' });
  const textoCobertura = el('div', { class: 'nota' });
  const valorEstimado = el('span', { class: 'cobertura-valor violeta' });
  const rellenoEstimado = el('div', { class: 'relleno violeta' });
  const textoEstimado = el('div', { class: 'nota' });
  const nodo = el(
    'section',
    { class: 'cobertura' },
    el('div', { class: 'cobertura-cab' }, el('h2', { class: 'cobertura-nombre' }, 'Cobertura de los últimos 30 días'), valorCobertura),
    el('div', { class: 'pista fina', 'aria-hidden': 'true' }, rellenoCobertura),
    textoCobertura,
    el('div', { class: 'cobertura-linea', 'aria-hidden': 'true' }),
    el('div', { class: 'cobertura-cab' }, el('h3', { class: 'cobertura-nombre' }, 'Parte estimada por la app'), valorEstimado),
    el('div', { class: 'pista fina', 'aria-hidden': 'true' }, rellenoEstimado),
    textoEstimado
  );
  return {
    nodo,
    poner(c) {
      valorCobertura.textContent = `${c.pct} %`;
      fijar(rellenoCobertura, 'width', porcentaje(c.pct));
      textoCobertura.textContent = c.textoCobertura;
      valorEstimado.textContent = `${c.pctEstimado} %`;
      fijar(rellenoEstimado, 'width', porcentaje(c.pctEstimado));
      textoEstimado.textContent = c.textoEstimado;
    },
  };
}
