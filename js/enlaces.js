// Marea · enlaces para llamar y escribir («tel:» y «sms:»). Aquí solo se construyen: abrirlos lo decide el usuario con un toque en ese
// momento (principio 6). La app nunca llama ni escribe por su cuenta: abre el teléfono o los mensajes y la persona decide si sigue adelante.
import { limpiarTelefono } from './apoyo-datos.js';

// Con el «+» del prefijo si lo lleva, y solo cifras (limpiarTelefono).
export const enlaceLlamar = (telefono) => 'tel:' + limpiarTelefono(telefono);

// El texto va ya escrito en el mensaje (?body=). Es la forma de Android; en iOS el separador es otro y no se ha probado.
export const enlaceEscribir = (telefono, texto) => 'sms:' + limpiarTelefono(telefono) + '?body=' + encodeURIComponent(texto);
