// Pruebas de integridad de las fichas de ciencia, las referencias y los datos de ayuda (principio 7).
// Solo desarrollo; el service worker no guarda tools/ en caché. Se ejecutan con: node --test tools/probar_ciencia.mjs
// No comprueban que una cita sea real (eso se hizo contra las fuentes el 26 nov 2026 y se repite antes de publicar), sino que la app no
// enseña nada que se haya dejado fuera, que cada ficha dice lo que no dice y que cada ficha y cada fuente se corresponden.
import test from 'node:test';
import assert from 'node:assert/strict';

const c = await import('../js/ciencia-datos.js');
const r = await import('../js/referencias-datos.js');
const a = await import('../js/ayuda-datos.js');

test('hay 14 fichas, con título, idea, uso, fuente y lo que no dice', () => {
  assert.equal(c.ORDEN_FICHAS.length, 14);
  assert.deepEqual([...c.ORDEN_FICHAS].sort(), Object.keys(c.FICHAS).sort());
  for (const k of c.ORDEN_FICHAS) {
    for (const campo of ['title', 'idea', 'use', 'source', 'limit']) {
      assert.equal(typeof c.FICHAS[k][campo], 'string', `${k}.${campo}`);
      assert.ok(c.FICHAS[k][campo].trim().length > (campo === 'title' ? 5 : 20), `${k}.${campo} no puede estar vacío`);
    }
  }
});

test('la guía para familia y el aviso de dejar el alcohol de golpe son solo del alcohol', () => {
  assert.equal(c.FICHAS.guia.solo, 'alcohol');
  assert.equal(c.FICHAS.abst.solo, 'alcohol');
  assert.equal(c.fichasDe('alcohol').length, 14);
  for (const h of ['tabaco', 'juego', 'otro']) {
    const f = c.fichasDe(h);
    assert.equal(f.length, 12);
    assert.ok(!f.includes('guia') && !f.includes('abst'));
  }
  assert.deepEqual(c.fichasDe('alcohol').slice(0, 3), ['senales', 'memoria', 'auto'], 'el orden es el de la maqueta');
});

test('los mensajes de Hoy abren una ficha que existe', () => {
  for (const k of Object.keys(c.MENSAJES)) assert.ok(c.FICHAS[k], `mensaje ${k}`);
  assert.equal(typeof c.MENSAJES.tropiezo.alcohol, 'string');
  assert.equal(typeof c.MENSAJES.tropiezo.otro, 'string');
  assert.match(c.MENSAJE_SIN_DATOS, /reunir datos/);
});

test('hay 30 referencias: 25 libros y artículos y 5 páginas', () => {
  assert.equal(r.REFERENCIAS.length, 30);
  assert.equal(r.REFERENCIAS.filter((x) => x.seccion === 'libros').length, 25);
  assert.equal(r.REFERENCIAS.filter((x) => x.seccion === 'webs').length, 5);
  assert.equal(r.FECHA_COMPROBACION, '26 nov 2026');
});

test('cada identificador tiene la forma de lo que dice ser', () => {
  for (const ref of r.REFERENCIAS) {
    for (const id of ref.ids) {
      if (id.tipo === 'doi') assert.match(id.valor, /^10\.\d{4,9}\/\S+$/, ref.cita);
      else if (id.tipo === 'pmid') assert.match(id.valor, /^\d{6,9}$/, ref.cita);
      else if (id.tipo === 'nbk') assert.match(id.valor, /^NBK\d+$/, ref.cita);
      else if (id.tipo === 'web') assert.match(id.valor, /^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/, ref.cita);
      else assert.fail('tipo de identificador desconocido: ' + id.tipo);
      assert.match(r.urlDeIdentificador(id), /^https:\/\//);
    }
  }
  assert.equal(r.urlDeIdentificador({ tipo: 'doi', valor: '10.1037/amp0000059' }), 'https://doi.org/10.1037/amp0000059');
  assert.equal(r.urlDeIdentificador({ tipo: 'pmid', valor: '8401595' }), 'https://pubmed.ncbi.nlm.nih.gov/8401595/');
  assert.equal(r.urlDeIdentificador({ tipo: 'nbk', valor: 'NBK571068' }), 'https://www.ncbi.nlm.nih.gov/books/NBK571068/');
  assert.equal(r.urlDeIdentificador({ tipo: 'web', valor: 'medlineplus.gov/ency/article/000766.htm' }), 'https://medlineplus.gov/ency/article/000766.htm');
});

test('los identificadores «no verificados» no se muestran', () => {
  const por = (texto) => r.REFERENCIAS.find((x) => x.cita.includes(texto));
  assert.deepEqual(por('Gollwitzer, P. M. (1999)').ids, [], 'ni número de revista ni DOI');
  assert.doesNotMatch(por('Gollwitzer, P. M. (1999)').cita, /54\(/);
  assert.deepEqual(por('Robinson, T. E. y Berridge, K. C. (1993)').ids.map((i) => i.tipo), ['pmid'], 'solo PMID, sin DOI');
  assert.deepEqual(por('Miller, W. R. y Rollnick').ids, []);
  assert.doesNotMatch(por('Miller, W. R. y Rollnick').cita, /20(12|13)/, 'sin año: no se sabe si es 2012 o 2013');
  assert.doesNotMatch(por('Shiffman, S., Stone, A. A. y Hufford').cita, /\d+[–-]\d+/, 'sin página final');
  assert.deepEqual(por('Marlatt, G. A. y Gordon').ids, []);
  assert.deepEqual(por('Bowen, S. y Marlatt').ids, []);
  assert.deepEqual(por('Stone, A. A. y Shiffman').ids, []);
  assert.ok(!r.REFERENCIAS.some((x) => /Neff|Breines/.test(x.cita)), 'Neff y Breines solo se citan en el tablero 6');
});

test('cada ficha tiene fuentes en la lista y cada fuente se usa en una ficha o pantalla que existe', () => {
  const extras = new Set(['ambiente', 'guiaFamilia']);
  for (const ref of r.REFERENCIAS) {
    assert.ok(ref.usos.length > 0, ref.cita);
    for (const u of ref.usos) assert.ok(c.FICHAS[u] || extras.has(u), `uso desconocido: ${u}`);
    assert.match(r.textoDeUsos(ref), /^Se usa en: /);
  }
  for (const k of c.ORDEN_FICHAS) assert.ok(r.REFERENCIAS.some((x) => x.usos.includes(k)), `la ficha ${k} no tiene ninguna fuente en la lista`);
  assert.equal(r.textoDeUsos(r.REFERENCIAS[0]), 'Se usa en: Efecto de violación de la abstinencia; Surf del impulso');
});

test('los autores y el año que cita cada ficha están en la lista de referencias', () => {
  const lista = r.REFERENCIAS.map((x) => x.cita).join('\n');
  const patron = /([A-ZÁÉÍÓÚ][\wáéíóúñ]+)(?: y [A-ZÁÉÍÓÚ][\wáéíóúñ]+|,? [A-Z][\wáéíóúñ]+ y [A-Z][\wáéíóúñ]+| et al\.)? \((?:eds\., )?(\d{4})\)/g;
  let vistas = 0;
  for (const k of c.ORDEN_FICHAS) {
    for (const m of c.FICHAS[k].source.matchAll(patron)) {
      vistas += 1;
      const [, apellido, año] = m;
      assert.ok(new RegExp(`${apellido}[^\\n]*(\\(|en )${año}\\)`).test(lista), `${k}: ${apellido} (${año}) no está en las referencias`);
    }
  }
  assert.ok(vistas >= 15, 'el patrón tiene que haber leído las citas de las fichas');
});

test('los datos de ayuda: cada teléfono y cada web con su fuente y sus avisos', () => {
  const todos = [...a.URGENTE, a.COMUNIDAD.euskadi.consejo, a.COMUNIDAD.euskadi.tabaco, a.HABLAR.esperanza];
  assert.deepEqual(todos.map((x) => x.tel), ['112', '024', '900203050', '944007573', '717003717']);
  for (const x of todos) {
    assert.match(x.tel, /^\d{3,9}$/);
    assert.ok(x.fuente.startsWith('Fuente: '), x.titulo);
    assert.ok(x.boton.startsWith('Llamar al '), x.titulo);
    assert.ok(x.etiqueta.startsWith('Llamar al '), x.titulo);
    assert.equal(a.enlaceTel(x.tel), 'tel:' + x.tel);
  }
  assert.equal(a.COMUNIDAD.euskadi.tabaco.aviso, 'Una sola fuente');
  assert.equal(a.COMUNIDAD.euskadi.tabaco.solo, 'tabaco');
  assert.equal(a.COMUNIDAD.euskadi.recursos.aviso, 'Enlace sin comprobar');
  assert.equal(a.HABLAR.esperanza.aviso, 'Horario sin comprobar');
  assert.equal(a.IGUALES.aa.aviso, 'Una sola fuente');
  assert.equal(a.IGUALES.alanon.aviso, 'Una sola fuente');
  for (const x of [a.COMUNIDAD.euskadi.recursos, a.IGUALES.aa, a.IGUALES.alanon]) {
    assert.match(x.url, /^https?:\/\//);
    assert.ok(x.fuente.startsWith('Fuente: '));
  }
  assert.equal(a.enlaceTel('900 20 30 50'), 'tel:900203050');
  assert.equal(a.GRAVES.solo, 'alcohol');
  assert.equal(a.GRAVES.ficha, 'abst');
  assert.ok(c.FICHAS[a.GRAVES.ficha]);
  assert.equal(a.FECHA_COMPROBACION_AYUDA, '26 nov 2026');
  assert.match(a.AYUDA_PIE, /Comprueba siempre el número antes de llamar/);
});

test('la lista de comunidades y el texto cuando no se ha elegido ninguna', () => {
  assert.deepEqual(a.COMUNIDADES.map((x) => x.id), ['euskadi', 'otra', 'ninguna']);
  assert.match(a.COMUNIDAD.sinElegir, /no usa la ubicación del móvil/);
  assert.match(a.COMUNIDAD.noDecirlo, /ves solo los recursos de toda España/);
});

test('los dibujos: cada ficha con dibujo existe y las tres nuevas dicen la fecha de su comprobación', () => {
  assert.deepEqual(c.CON_DIBUJO, ['surf', 'tropiezo', 'etapas', 'habito', 'descuento']);
  for (const k of c.CON_DIBUJO) assert.ok(c.FICHAS[k], `${k}: sin ficha`);
  for (const k of ['etapas', 'habito', 'descuento']) assert.equal(c.FICHAS[k].comprobada, '30 nov 2026');
});
