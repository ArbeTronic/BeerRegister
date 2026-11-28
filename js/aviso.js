// Marea · aviso breve en la parte baja de la pantalla («Registro deshecho.»). Es una región con role="status": los lectores de pantalla lo leen.
let temporizador = null;

export function avisar(texto, milisegundos = 3400) {
  const caja = document.getElementById('aviso');
  if (!caja) return;
  clearTimeout(temporizador);
  caja.textContent = '';
  caja.hidden = false;
  // El texto entra un instante después para que los lectores de pantalla lo anuncien como cambio.
  requestAnimationFrame(() => {
    caja.textContent = texto;
  });
  temporizador = setTimeout(() => {
    caja.hidden = true;
    caja.textContent = '';
  }, milisegundos);
}
