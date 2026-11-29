// Marea · archivos del usuario: guardar un texto como archivo (la copia de seguridad) y pedirle uno al móvil (para recuperarla).
// Nada sale de la app por su cuenta: el archivo lo descarga el navegador a donde el usuario tenga las descargas, y solo se lee el que el usuario elige.
import { el } from './dom.js';

// Descarga un texto como archivo. El navegador decide dónde lo deja (normalmente, en las descargas del móvil).
export function descargarTexto(texto, nombre, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const enlace = el('a', { href: url, download: nombre, hidden: true });
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// El texto de un archivo que el usuario ha elegido.
export function textoDeArchivo(archivo) {
  if (typeof archivo.text === 'function') return archivo.text();
  return new Promise((listo, fallo) => {
    const lector = new FileReader();
    lector.onload = () => listo(String(lector.result));
    lector.onerror = () => fallo(lector.error);
    lector.readAsText(archivo);
  });
}

// Abre el selector de archivos del móvil. Hay que llamarlo dentro del toque del usuario (el navegador no deja abrirlo de otro modo).
// alElegir(archivo) se llama con el archivo elegido; si se cancela, no se llama a nada.
export function pedirArchivo(alElegir, aceptar = '.json,application/json') {
  const entrada = el('input', { type: 'file', accept: aceptar, hidden: true });
  const quitar = () => entrada.remove();
  entrada.addEventListener('change', () => {
    const archivo = entrada.files && entrada.files[0];
    quitar();
    if (archivo) alElegir(archivo);
  });
  entrada.addEventListener('cancel', quitar);
  document.body.append(entrada);
  entrada.click();
}
