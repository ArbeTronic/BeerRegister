// Marea · gráfica de Espejo. Dibuja en SVG lo que describe modeloDe(...).grafica (js/espejo.js). Las medidas son las de la maqueta:
// un lienzo de 314×164 cuya zona de dibujo va de x 30 a 304 y de y 8 a 148. El SVG se escala al ancho de la tarjeta y los números de los
// ejes van fuera de él, como texto de la página, para que sigan el tamaño de letra del usuario.
// Capas, distintas por forma y no solo por color (principio 5):
//   · registrado: línea y puntos en azul marino;
//   · estimado por ti: banda ámbar con una línea discontinua a tu nivel por día;
//   · estimado por la app: círculo hueco violeta, con una barra para el rango y un tallo punteado desde lo registrado;
//   · tu media: puntos grises; tu rango habitual: franja;
//   · lo que calculabas de antes, ponderado con lo que anotas (js/recuerdo.js): línea violeta de trazo y punto, que la calcula la app.
import { el, svg } from './dom.js';

export const LIENZO = { ancho: 314, alto: 164, total: 188, x0: 30, w: 274, y0: 8, h: 140 };
const { x0: PX0, w: PW, y0: PY0, h: PH } = LIENZO;

const p1 = (n) => n.toFixed(1);
export const gx = (i, n) => PX0 + (n <= 1 ? 0 : (i / (n - 1)) * PW);
export const gy = (v, ymax) => PY0 + PH - (Math.min(Math.max(v, 0), ymax) / ymax) * PH;
export const hx = (h) => PX0 + (Math.min(Math.max(h, 0), 24) / 24) * PW;

const rectangulo = (x1, x2, y1, y2) => `M ${p1(x1)} ${p1(y1)} L ${p1(x2)} ${p1(y1)} L ${p1(x2)} ${p1(y2)} L ${p1(x1)} ${p1(y2)} Z`;
// Un punto es un trazo casi nulo con extremos redondos.
const punto = (x, y) => `M ${x.toFixed(2)} ${y.toFixed(2)} L ${(x + 0.05).toFixed(2)} ${y.toFixed(2)}`;
const circulo = (x, y) => `M ${p1(x - 5)} ${p1(y)} a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0`;
const barra = (x, y1, y2) => `M ${p1(x)} ${p1(y1)} L ${p1(x)} ${p1(y2)}`;
const tramo = (x1, y1, x2, y2) => `M ${p1(x1)} ${p1(y1)} L ${p1(x2)} ${p1(y2)}`;

// Los trazos de cada capa como texto de SVG, más los números de los ejes y el último punto. Es pura: no toca el DOM.
export function capasDe(g) {
  const y = (v) => gy(v, g.ymax);
  const filas = [];
  for (let v = 0; v <= g.ymax; v += g.paso) filas.push({ texto: String(v), y: y(v) });
  const capas = {
    ejeY: filas,
    ejeX: [],
    rejilla: filas.map((f) => tramo(PX0, f.y, PX0 + PW, f.y)).join(' '),
    zona: '',
    banda: '',
    bandaLinea: '',
    media: '',
    ponderada: '',
    ahora: '',
    appRango: '',
    appTallo: '',
    appCirculo: '',
    linea: '',
    puntos: '',
    ultimo: null,
  };
  const unir = (a, b) => (a ? a + ' ' + b : b);

  if (g.tipo === 'hoy') {
    const n = g.escalones.length;
    let linea = `M ${p1(hx(0))} ${p1(y(0))}`;
    for (const e of g.escalones) {
      linea += ` L ${p1(hx(e.h))} ${p1(y(e.n - 1))} L ${p1(hx(e.h))} ${p1(y(e.n))}`;
      capas.puntos = unir(capas.puntos, punto(hx(e.h), y(e.n)));
    }
    capas.linea = linea + ` L ${p1(hx(g.ahora))} ${p1(y(n))}`;
    if (g.media) capas.media = g.media.map((v, h) => `${h === 0 ? 'M' : 'L'} ${p1(hx(h))} ${p1(y(v))}`).join(' ');
    capas.ahora = barra(hx(g.ahora), PY0, PY0 + PH);
    for (const r of g.rampas) {
      capas.appTallo = unir(capas.appTallo, tramo(hx(r.h0), y(r.n0), hx(r.h1), y(r.n1 + r.central)));
      capas.appRango = unir(capas.appRango, barra(hx(r.h1), y(r.n1 + r.min), y(r.n1 + r.max)));
      capas.appCirculo = unir(capas.appCirculo, circulo(hx(r.h1), y(r.n1 + r.central)));
    }
    capas.ultimo = { x: hx(g.ahora), y: y(n) };
    capas.ejeX = [0, 4, 8, 12, 16, 20, 24].map((h) => ({ texto: String(h), pct: (h / 24) * 100 }));
    return capas;
  }

  // Semana, Mes y Todo: un punto por día o por semana. Un punto sin dato (v null) no se dibuja: no es un cero.
  const n = g.n;
  const hueco = PW / (n - 1);
  for (const p of g.puntos) {
    const x = gx(p.i, n);
    if (p.v !== null) {
      capas.linea = capas.linea ? `${capas.linea} L ${p1(x)} ${p1(y(p.v))}` : `M ${p1(x)} ${p1(y(p.v))}`;
      if (p.v > 0) capas.puntos = unir(capas.puntos, punto(x, y(p.v)));
      capas.ultimo = { x, y: y(p.v) };
    }
    if (p.e) {
      const base = p.v || 0;
      capas.appRango = unir(capas.appRango, barra(x, y(base + p.e.min), y(base + p.e.max)));
      capas.appTallo = unir(capas.appTallo, barra(x, y(base), y(base + p.e.central)));
      capas.appCirculo = unir(capas.appCirculo, circulo(x, y(base + p.e.central)));
    }
  }
  for (const b of g.bandas) {
    const x1 = Math.max(PX0, gx(b.i0, n) - hueco / 2);
    const x2 = Math.min(PX0 + PW, gx(b.i1, n) + hueco / 2);
    capas.banda = unir(capas.banda, rectangulo(x1, x2, PY0, PY0 + PH));
    capas.bandaLinea = unir(capas.bandaLinea, tramo(x1, y(b.nivel), x2, y(b.nivel)));
  }
  if (g.media !== null && g.media !== undefined) capas.media = tramo(PX0, y(g.media), PX0 + PW, y(g.media));
  if (g.ponderada !== null && g.ponderada !== undefined) capas.ponderada = tramo(PX0, y(g.ponderada), PX0 + PW, y(g.ponderada));
  if (g.rango) capas.zona = rectangulo(PX0, PX0 + PW, y(g.rango[1]), y(g.rango[0]));
  capas.ejeX = g.etiquetasX.map((e) => ({ texto: e.texto, pct: (e.i / (n - 1)) * 100 }));
  return capas;
}

const trazo = (clase, d) => (d ? svg('path', { class: clase, d }) : null);
const porcentaje = (v, total) => `${((v / total) * 100).toFixed(2)}%`;
const SEPARACION_ETIQUETAS = 6; // px mínimos entre dos fechas del eje

// Con poco ancho o con letra grande no caben todas las fechas del eje: se quitan las que pisarían a la siguiente, de derecha a izquierda,
// y la última («hoy») se queda siempre. Mide, así que la gráfica tiene que estar ya en pantalla.
export function adelgazarEtiquetas(ejeX) {
  const etiquetas = [...ejeX.children];
  for (const e of etiquetas) e.hidden = false;
  let limite = Infinity;
  for (let i = etiquetas.length - 1; i >= 0; i--) {
    const r = etiquetas[i].getBoundingClientRect();
    if (r.right + SEPARACION_ETIQUETAS <= limite) limite = r.left;
    else etiquetas[i].hidden = true;
  }
}

// La gráfica de la pantalla: se crea una vez y se vuelve a pintar con poner(g, aria); ajustar() vuelve a repartir las fechas del eje
// (al girar el móvil, por ejemplo). El color del último punto sale de --col, que pone la tarjeta que la contiene.
export function crearGrafica() {
  const lienzo = svg('svg', { class: 'g-svg', viewBox: `0 0 ${LIENZO.ancho} ${LIENZO.alto}`, 'aria-hidden': 'true', focusable: 'false' });
  const ejeY = el('div', { class: 'g-y', 'aria-hidden': 'true' });
  const ejeX = el('div', { class: 'g-x', 'aria-hidden': 'true' });
  const nodo = el('div', { class: 'grafica', role: 'img' }, lienzo, ejeY, ejeX);
  return {
    nodo,
    poner(g, aria) {
      const c = capasDe(g);
      nodo.setAttribute('aria-label', aria);
      lienzo.replaceChildren(
        ...[
          trazo('g-rejilla', c.rejilla),
          trazo('g-zona', c.zona),
          trazo('g-banda', c.banda),
          trazo('g-banda-linea', c.bandaLinea),
          trazo('g-media', c.media),
          trazo('g-ponderada', c.ponderada),
          trazo('g-ahora', c.ahora),
          trazo('g-app-rango', c.appRango),
          trazo('g-app-tallo', c.appTallo),
          trazo('g-linea', c.linea),
          trazo('g-puntos', c.puntos),
          trazo('g-app-circulo', c.appCirculo),
          c.ultimo ? svg('circle', { class: 'g-ultimo', cx: p1(c.ultimo.x), cy: p1(c.ultimo.y), r: 6.5 }) : null,
        ].filter(Boolean)
      );
      ejeY.replaceChildren(
        ...c.ejeY.map((e) => {
          const d = el('div', { class: 'g-yl' }, e.texto);
          d.style.setProperty('top', porcentaje(e.y, LIENZO.total)); // por el CSSOM y no con style="…": vale aunque más adelante se ponga una política de contenido estricta
          return d;
        })
      );
      ejeX.replaceChildren(
        ...c.ejeX.map((e) => {
          const d = el('div', { class: 'g-xl' }, e.texto);
          d.style.setProperty('left', `${e.pct.toFixed(2)}%`);
          return d;
        })
      );
      adelgazarEtiquetas(ejeX);
    },
    ajustar: () => adelgazarEtiquetas(ejeX),
  };
}
