"""Prueba del atajo del icono («Registrar ahora», index.html?log=1) y del uso sin conexión, en un Chrome real con pantalla de móvil.
Datos inventados. Sin conexión de verdad: se para el servidor (conexión rechazada), no se finge con la emulación del navegador.
Esto NO es un Android real ni una app instalada. Uso: python3 tools/probar_atajo.py [carpeta_para_capturas]"""
import datetime
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from navegador import comprobar, navegador, puerto_libre, servidor  # noqa: E402

CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_atajo')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True


def archivos_del_sw():
    """Cuántos archivos guarda sw.js para usar la app sin conexión (se lee de su lista FILES, para no apuntarlo a mano)."""
    texto = (pathlib.Path(__file__).resolve().parent.parent / 'sw.js').read_text(encoding='utf-8')
    lista = re.search(r'const FILES = \[(.*?)\];', texto, re.S).group(1)
    return len(re.findall(r"'[^']+'", lista))


def entradas(p):
    return p.evaluate("JSON.parse(localStorage.getItem('marea_entradas_v1') || '[]')")


def hoja(p):
    return p.locator('dialog.hoja[open]')


def abrir(p, base, ruta):
    p.goto(base + ruta)
    p.wait_for_selector('.hoy')


with servidor() as base:
    # ---------- 1. El atajo, con conexión
    with navegador(base) as s:
        p = s.contexto.new_page()
        T0 = datetime.datetime(2026, 11, 28, 20, 30, tzinfo=datetime.timezone.utc)  # 21:30 en Madrid
        p.clock.install(time=T0)
        p.clock.pause_at(T0 + datetime.timedelta(seconds=1))
        abrir(p, base, '/index.html?log=1')
        e = entradas(p)
        ahora = int((T0 + datetime.timedelta(seconds=1)).timestamp() * 1000)
        bien &= comprobar(len(e) == 1, 'abrir con ?log=1 registra una vez')
        bien &= comprobar(e[0]['ts'] == ahora and e[0]['origen'] == 'exacta' and e[0]['animo'] is None and e[0]['habito'] == 'alcohol',
                          f'con la hora de ahora, «exacta», sin ánimo inventado: {e[0]}')
        bien &= comprobar(p.get_by_role('dialog', name='Registro guardado').count() == 1 and hoja(p).count() == 1, 'y abre la hoja de ánimo (como un toque en «Registrar ahora»)')
        bien &= comprobar(p.locator('dialog[open] .hoja-titulo').inner_text() == 'Registrado · 21:30', 'con la hora: «Registrado · 21:30»')
        # El foco empieza en la hoja, sin aro: con un aro sobre «Bien», ese ánimo parecería elegido de antemano
        bien &= comprobar(p.evaluate("document.activeElement === document.querySelector('dialog[open]')") and p.evaluate("getComputedStyle(document.activeElement).outlineStyle") == 'none',
                          'el foco empieza en la hoja y sin aro (ningún ánimo parece elegido de antemano)')
        p.keyboard.press('Tab')
        bien &= comprobar(p.evaluate("document.activeElement.textContent.trim()") == 'Bien', 'con el Tabulador, el foco va al primer botón («Bien»)')
        p.keyboard.press('Shift+Tab')
        bien &= comprobar(p.evaluate('location.search') == '' and p.evaluate('location.hash') == '#hoy', f'la dirección queda limpia: {p.evaluate("location.pathname + location.search + location.hash")}')
        bien &= comprobar(p.locator('#pestanas button[aria-current="page"]').inner_text().strip() == 'Hoy', 'y está en Hoy')
        p.screenshot(path=str(CAPTURAS / '1_atajo.png'))
        p.wait_for_timeout(500)
        p.locator('dialog[open] .pildora', has_text='Omitir').click()

        # Recargar no vuelve a registrar
        p.reload()
        p.wait_for_selector('.hoy')
        bien &= comprobar(len(entradas(p)) == 1 and hoja(p).count() == 0, 'recargar la página no registra otra vez ni abre la hoja')

        # Un segundo toque en el icono es otro registro
        abrir(p, base, '/index.html?log=1')
        bien &= comprobar(len(entradas(p)) == 2, 'otro toque en el atajo del icono es otro registro')
        p.wait_for_timeout(500)
        p.locator('dialog[open] .pildora', has_text='Omitir').click()

        # Lo que no es exactamente log=1 no registra
        for ruta in ['/index.html?log=0', '/index.html?log=', '/index.html?log=true', '/index.html?log=11', '/index.html?otro=1', '/index.html?LOG=1', '/index.html', '/']:
            abrir(p, base, ruta)
            bien &= comprobar(len(entradas(p)) == 2 and hoja(p).count() == 0, f'{ruta}: no registra')

        # Con otros parámetros o con una pestaña en el hash: registra, va a Hoy y limpia todo
        abrir(p, base, '/index.html?log=1&x=2#espejo')
        bien &= comprobar(len(entradas(p)) == 3, '?log=1&x=2#espejo: registra')
        bien &= comprobar(p.evaluate('location.search') == '' and p.evaluate('location.hash') == '#hoy' and p.locator('#pantalla .hoy').count() == 1, 'y se queda en Hoy, con la dirección limpia')
        p.keyboard.press('Escape')

        # Pasado el atajo, Hoy se monta como siempre: ir a otra pestaña y volver no registra
        p.locator('#pestanas button[data-id="espejo"]').click()
        p.locator('#pestanas button[data-id="hoy"]').click()
        bien &= comprobar(len(entradas(p)) == 3 and hoja(p).count() == 0, 'cambiar de pestaña y volver a Hoy no registra')

        # El resto del almacenamiento no se toca
        bien &= comprobar(sorted(p.evaluate('Object.keys(localStorage)')) == ['marea_entradas_v1'], 'solo existe la clave de registros de Marea')
        bien &= comprobar(not s.errores, f'sin errores ni avisos en la consola {s.errores or ""}')
        bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

    # ---------- 2. El atajo cuando el navegador no deja guardar
    with navegador(base) as s:
        s.contexto.add_init_script("Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };")
        p = s.contexto.new_page()
        p.goto(base + '/index.html?log=1')
        p.wait_for_selector('.hoy')
        p.wait_for_function("document.getElementById('aviso').textContent.length > 0")
        bien &= comprobar(hoja(p).count() == 0 and p.locator('#aviso').inner_text().startswith('No se ha podido guardar el registro'), f'sin poder guardar, lo dice y no abre la hoja: «{p.locator("#aviso").inner_text()}»')
        bien &= comprobar(p.evaluate('location.search') == '', 'y aun así la dirección queda limpia (recargar no insiste)')

# ---------- 3. Sin conexión de verdad: se para el servidor
puerto = puerto_libre()
base = f'http://127.0.0.1:{puerto}'
with navegador(base) as s:
    p = s.contexto.new_page()
    with servidor(puerto=puerto):
        p.goto(base + '/index.html')
        p.wait_for_selector('.hoy')
        p.evaluate('navigator.serviceWorker.ready.then(() => true)')
        p.reload()
        p.wait_for_function('navigator.serviceWorker.controller !== null', timeout=10000)
        claves = p.evaluate("caches.keys().then(async ks => { const c = await caches.open(ks[0]); return {nombre: ks[0], todas: ks, urls: (await c.keys()).map(r => r.url)}; })")
        bien &= comprobar(len(claves['todas']) == 1 and claves['nombre'].startswith('marea-'), f'hay una sola caché, la de Marea: {claves["todas"]}')
        bien &= comprobar(any(u.endswith('/index.html') for u in claves['urls']) and any(u.endswith('/js/hoy.js') for u in claves['urls']) and any(u.endswith('/css/hoy.css') for u in claves['urls']),
                          f'guarda la app para usarla sin conexión ({len(claves["urls"])} archivos)')

    # Servidor parado: no hay red de verdad (conexión rechazada). Primera vez que se usa el atajo, y sin conexión:
    # el service worker antiguo solo servía la dirección exacta que ya hubiera visto con conexión.
    abrir(p, base, '/index.html?log=1')
    bien &= comprobar(len(entradas(p)) == 1, 'SIN CONEXIÓN, sin haberlo abierto nunca con conexión: el atajo abre la app desde la copia guardada y registra')
    bien &= comprobar(hoja(p).count() == 1 and p.locator('dialog[open] .hoja-titulo').inner_text().startswith('Registrado · '), 'SIN CONEXIÓN: y abre la hoja de ánimo')
    bien &= comprobar(p.evaluate('location.search') == '', 'SIN CONEXIÓN: con la dirección limpia')
    p.screenshot(path=str(CAPTURAS / '3_sin_conexion.png'))
    p.wait_for_timeout(500)
    p.locator('dialog[open] .animo', has_text='Bien').click()
    bien &= comprobar([x['animo'] for x in entradas(p)] == ['bien'], 'SIN CONEXIÓN: el ánimo también se guarda')
    for ruta in ['/index.html', '/', '/index.html?otro=1']:
        abrir(p, base, ruta)
        bien &= comprobar(p.locator('.indicador').count() == 1 and len(entradas(p)) == 1, f'SIN CONEXIÓN: {ruta} abre la app y no registra')
    p.locator('#pestanas button[data-id="yo"]').click()
    p.wait_for_function("document.getElementById('estado') && document.getElementById('estado').textContent.includes('caché')")  # se rellena después, cuando el navegador contesta
    estado = p.locator('#estado').inner_text()
    bien &= comprobar('service worker con control' in estado, f'SIN CONEXIÓN: el service worker sigue al mando: «{estado}»')

    # Vuelve la conexión: el atajo sigue funcionando y deja las copias guardadas sin «?log=1»
    with servidor(puerto=puerto):
        abrir(p, base, '/index.html?log=1')
        bien &= comprobar(len(entradas(p)) == 2, 'al volver la conexión, el atajo sigue funcionando')
        p.wait_for_timeout(500)
        p.locator('dialog[open] .pildora', has_text='Omitir').click()
        claves = p.evaluate("caches.keys().then(async ks => (await (await caches.open(ks[0])).keys()).map(r => r.url))")
        bien &= comprobar(not any('?' in u or '#' in u for u in claves) and len(claves) == archivos_del_sw(), f'la caché no guarda direcciones con «?…» ni «#…» (el atajo y index.html comparten copia): {len(claves)} copias de {archivos_del_sw()} archivos')

    # Y otra vez sin conexión, ahora con el atajo ya visto con conexión
    abrir(p, base, '/index.html?log=1')
    bien &= comprobar(len(entradas(p)) == 3, 'SIN CONEXIÓN otra vez: el atajo registra')
    bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

print('\nRESULTADO:', 'todo bien' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
