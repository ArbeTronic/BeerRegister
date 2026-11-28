// Marea · indicador de Hoy: semicírculo con una aguja que se desplaza por el arco (dibujo de la maqueta).
// La posición va de 0 (izquierda) a 1 (derecha). Los números son los de la maqueta: centro (150, 150), radio 120.
import { el, svg } from './dom.js';

const CX = 150;
const CY = 150;
const RADIO = 120;
const ARCO = `M ${CX - RADIO} ${CY} A ${RADIO} ${RADIO} 0 0 1 ${CX + RADIO} ${CY}`;

// Punto del dibujo a la distancia r del centro, con la posición f (0 a 1) sobre el semicírculo.
function punto(f, r) {
  const angulo = Math.PI * (1 - f);
  return [CX + r * Math.cos(angulo), CY - r * Math.sin(angulo)];
}

const n1 = (n) => n.toFixed(1);

// Posición de la marca que señala el ritmo habitual (relación 1 sobre el fondo de escala 1,6 de la maqueta).
export const POSICION_HABITUAL = 1 / 1.6;

export function geometria(f) {
  const angulo = Math.PI * (1 - f);
  const cs = Math.cos(angulo);
  const sn = Math.sin(angulo);
  const punta = punto(f, 96);
  const base = punto(f, 118);
  const b1 = [base[0] + 7 * sn, base[1] + 7 * cs];
  const b2 = [base[0] - 7 * sn, base[1] - 7 * cs];
  return {
    flecha: `${n1(punta[0])},${n1(punta[1])} ${n1(b1[0])},${n1(b1[1])} ${n1(b2[0])},${n1(b2[1])}`,
    nudo: punto(f, 120),
    trazo: (f * Math.PI * RADIO).toFixed(1) + ' 400',
  };
}

export function crearIndicador() {
  const marca = svg('line', { class: 'indicador-marca' });
  const arco = svg('path', { class: 'indicador-arco', d: ARCO });
  const flecha = svg('polygon', { class: 'indicador-flecha' });
  const nudo = svg('circle', { class: 'indicador-nudo', r: 11 });
  const dibujo = svg('svg', { viewBox: '0 0 300 170', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { class: 'indicador-pista', d: ARCO }), arco, marca, flecha, nudo);

  const cifra = el('div', { class: 'indicador-cifra' });
  const linea1 = el('div', { class: 'indicador-sub' });
  const linea2 = el('div', { class: 'indicador-sub' });
  const nodo = el('div', { class: 'indicador' }, dibujo, el('div', { class: 'indicador-texto' }, cifra, linea1, linea2));

  const [m1x, m1y] = punto(POSICION_HABITUAL, 106);
  const [m2x, m2y] = punto(POSICION_HABITUAL, 134);
  marca.setAttribute('x1', n1(m1x));
  marca.setAttribute('y1', n1(m1y));
  marca.setAttribute('x2', n1(m2x));
  marca.setAttribute('y2', n1(m2y));

  // f: posición de la aguja (0 a 1). conRitmo: si hay un ritmo habitual del que fiarse, se pinta el arco y la marca.
  function actualizar({ f = 0, conRitmo = false, principal, pequena = false, texto1 = '', texto2 = '' }) {
    const g = geometria(f);
    flecha.setAttribute('points', g.flecha);
    nudo.setAttribute('cx', n1(g.nudo[0]));
    nudo.setAttribute('cy', n1(g.nudo[1]));
    arco.setAttribute('stroke-dasharray', g.trazo);
    arco.style.display = conRitmo ? '' : 'none';
    marca.style.display = conRitmo ? '' : 'none';
    cifra.textContent = principal;
    cifra.classList.toggle('indicador-cifra-pequena', pequena);
    linea1.textContent = texto1;
    linea2.textContent = texto2;
  }

  return { nodo, actualizar };
}
