// Marea · tamaño del texto de la app («Normal», «Grande», «Muy grande»), en Yo → Mi pantalla.
// Una sola variable CSS (--ts) multiplica el tamaño base de la página (css/app.css: html{font-size:calc(100% * var(--ts))}) y todo el texto va
// en rem, así que cambia en toda la app a la vez y, además, sigue respetando el tamaño de letra del propio dispositivo.
// Los valores son los de la maqueta (Normal 1 · Grande 1,15 · Muy grande 1,3); «valores míos, por ajustar», dice el documento de decisiones.

export const ESCALAS = {
  n: { nombre: 'Normal', valor: 1 },
  g: { nombre: 'Grande', valor: 1.15 },
  x: { nombre: 'Muy grande', valor: 1.3 },
};
export const ESCALA_INICIAL = 'n';

// Lo guardado no se valida al leerlo (js/datos.js): un valor que no sea uno de los tres se trata como «Normal», sin tocar lo guardado.
export const escalaValida = (id) => (Object.hasOwn(ESCALAS, id) ? id : ESCALA_INICIAL);

export function aplicarEscala(id, raiz = document.documentElement) {
  raiz.style.setProperty('--ts', String(ESCALAS[escalaValida(id)].valor));
}
