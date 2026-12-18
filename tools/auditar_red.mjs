// Auditoría de red por lectura del código (principio 6): la app no pide nada a ningún sitio por su cuenta. Falla si encuentra:
//  · fetch, XMLHttpRequest, WebSocket, EventSource, sendBeacon o import() dinámico fuera de sw.js (que solo sirve archivos de su propio origen);
//  · scripts, hojas de estilo, imágenes, iframes o fuentes que se carguen de otro origen (en index.html, CSS o JS);
//  · enlaces externos que no abra el usuario con un toque, sin «noopener noreferrer».
// Solo desarrollo. Uso: node tools/auditar_red.mjs. NO sustituye a mirar las peticiones reales en un navegador (pestaña Red): eso queda por hacer.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (r) => readFileSync(join(raiz, r), 'utf8');
const lista = (d, ext) => readdirSync(join(raiz, d)).filter((f) => f.endsWith(ext)).map((f) => `${d}/${f}`);
const problemas = [];
const quitarComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

for (const f of lista('js', '.js')) {
  const t = quitarComentarios(leer(f));
  for (const m of t.matchAll(/\b(fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|import\s*\()/g)) problemas.push(`${f}: usa ${m[1].trim()}`);
  // Un enlace a http(s) tiene que abrirlo el usuario (target _blank) y llevar noopener noreferrer.
  for (const m of t.matchAll(/el\('a',\s*\{([^}]*)\}/g)) {
    if (/href:\s*(d\.url|urlDeIdentificador)/.test(m[1]) && !/rel:\s*'noopener noreferrer'/.test(m[1])) problemas.push(`${f}: enlace externo sin noopener noreferrer`);
  }
}
for (const f of ['index.html', ...lista('css', '.css')]) {
  const t = leer(f);
  for (const m of t.matchAll(/(?:src|href)=["'](https?:)?\/\/[^"']+["']/g)) if (!/rel=["']?(canonical)/.test(m[0])) problemas.push(`${f}: recurso externo ${m[0]}`);
  for (const m of t.matchAll(/url\(\s*["']?(https?:)?\/\/[^)]+\)/g)) problemas.push(`${f}: ${m[0]}`);
  for (const m of t.matchAll(/@import\s+(url\()?["']?(https?:)?\/\//g)) problemas.push(`${f}: @import externo`);
}
const sw = quitarComentarios(leer('sw.js'));
if ((sw.match(/fetch\s*\(/g) || []).length !== 1) problemas.push('sw.js: se esperaba un solo fetch (el de la respuesta a las peticiones de la propia página)');

if (problemas.length) {
  console.error('PROBLEMAS:\n' + problemas.map((p) => ' - ' + p).join('\n'));
  process.exit(1);
}
console.log('OK: sin peticiones de red por su cuenta, sin recursos de otros orígenes y enlaces externos con noopener noreferrer.');
