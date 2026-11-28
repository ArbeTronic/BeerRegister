// Comprueba que sw.js guarda para uso sin conexión todos los archivos que la app necesita, y que ninguno de la lista falta.
// Solo desarrollo. Uso: node tools/comprobar_sw.mjs
// Sigue index.html (enlaces y scripts), manifest.json (iconos) y los import estáticos de los módulos. No es un analizador completo:
// un import construido con una variable no lo vería.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (ruta) => readFileSync(join(raiz, ruta), 'utf8');

const sw = leer('sw.js');
const bloque = sw.match(/const FILES = \[([\s\S]*?)\];/);
if (!bloque) throw new Error('No encuentro la lista FILES en sw.js');
const enLista = new Set([...bloque[1].matchAll(/'([^']+)'/g)].map((m) => posix.normalize(m[1])));

const necesarios = new Set(['index.html', 'manifest.json']);
const pendientes = ['index.html'];
const vistos = new Set();

function anotar(ruta) {
  const limpia = posix.normalize(ruta.replace(/^\.\//, '').split(/[?#]/)[0]);
  if (!limpia || /^[a-z]+:/.test(limpia)) return;
  necesarios.add(limpia);
  return limpia;
}

const html = leer('index.html');
for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  const r = anotar(m[1]);
  if (r && r.endsWith('.js')) pendientes.push(r);
}
const manifiesto = JSON.parse(leer('manifest.json'));
for (const icono of manifiesto.icons || []) anotar(icono.src);

while (pendientes.length) {
  const actual = pendientes.pop();
  if (vistos.has(actual) || !actual.endsWith('.js')) continue;
  vistos.add(actual);
  if (!existsSync(join(raiz, actual))) continue;
  const codigo = leer(actual);
  for (const m of codigo.matchAll(/\bfrom\s+'(\.[^']+)'|\bimport\s*\(\s*'(\.[^']+)'\s*\)|\bimport\s+'(\.[^']+)'/g)) {
    const destino = m[1] || m[2] || m[3];
    const r = anotar(posix.join(posix.dirname(actual), destino));
    if (r) pendientes.push(r);
  }
}

const normaliza = (r) => posix.normalize(r.replace(/^\.\//, ''));
const guardados = new Set([...enLista].map(normaliza));
let fallos = 0;
for (const r of [...necesarios].sort()) {
  if (!existsSync(join(raiz, r))) {
    console.log(`FALLA  ${r}: lo necesita la app pero no existe`);
    fallos++;
  } else if (!guardados.has(r)) {
    console.log(`FALLA  ${r}: lo necesita la app y no está en la lista FILES de sw.js`);
    fallos++;
  }
}
for (const r of [...guardados].sort()) {
  if (r === '' || r === '.') continue;
  if (!existsSync(join(raiz, r))) {
    console.log(`FALLA  ${r}: está en FILES pero no existe (rompería la instalación del service worker)`);
    fallos++;
  } else if (!necesarios.has(r)) {
    console.log(`AVISO  ${r}: está en FILES pero nada lo enlaza`);
  }
}
console.log(fallos === 0 ? `OK: ${necesarios.size} archivos necesarios, todos en sw.js y todos existen` : `${fallos} fallo(s)`);
process.exit(fallos === 0 ? 0 : 1);
