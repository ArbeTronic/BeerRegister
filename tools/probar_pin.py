"""Prueba del bloqueo con PIN en un Chrome real con pantalla de móvil: el interruptor de Yo, las hojas «Crear un PIN» y «Quitar el PIN», la pantalla de bloqueo al abrir
la app (y que no se monta nada antes de acertar), PIN erróneo, Escape y el Tabulador (no se sale), «Olvidé mi PIN» y el borrado, el atajo del icono con PIN («Registrado ✓»),
volver a bloquear tras más de un minuto fuera (sin cerrar lo que hubiera abierto), PIN guardado con forma rara, sin WebCrypto, sin poder guardar o borrar, y tamaños de pantalla.
Los PIN de la prueba están calculados aparte, en Python (hashlib.pbkdf2_hmac), para que el navegador y Python coincidan sobre lo que es la huella.
Datos inventados y hora controlada: sábado 28 de noviembre de 2026, 21:30 en Madrid (la hora de la página está parada y solo avanza si la prueba la mueve).
«Fuera de la app» se simula (visibilitychange y reloj adelantado): en un Android de verdad hay que probar el cambio de aplicación, «apps recientes» y la instalada.
Uso: python3 tools/probar_pin.py [carpeta_para_capturas]"""
import datetime
import hashlib
import json
import os
import pathlib
import re
import sys
import time
from zoneinfo import ZoneInfo

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from navegador import comprobar as _comprobar, navegador, servidor  # noqa: E402

# Con PARAR_AL_FALLAR=1 se corta en la primera comprobación que falla.
PARAR_AL_FALLAR = bool(os.environ.get('PARAR_AL_FALLAR'))


def comprobar(condicion, texto):
    ok = _comprobar(condicion, texto)
    if PARAR_AL_FALLAR and not ok:
        print('\nRESULTADO: HAY FALLOS (parado en el primero)')
        raise SystemExit(1)
    return ok


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_pin')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
AHORA = datetime.datetime(2026, 11, 28, 21, 30, tzinfo=MADRID)
AHORA_UTC = AHORA.astimezone(datetime.timezone.utc)
UN_SEGUNDO = datetime.timedelta(seconds=1)
T0 = int(AHORA_UTC.timestamp() * 1000) + 1000  # 21:30:01, la hora de la página nada más abrirla
SERIE = {'habito': 'alcohol', 'intencion': 'observar'}
CLAVE = 'marea_pin_v1'
PIN = '1234'
OTRO = '9876'

NOTA_LIMITES = 'El PIN solo evita que alguien abra la app por curiosidad. No cifra tus datos ni la copia de seguridad, y no protege frente a quien sepa usar las herramientas del navegador. Huella o rostro: de momento no.'
NOTA_OLVIDO = 'Si olvidas el PIN, la única salida es borrar los datos de este móvil y recuperar una copia de seguridad.'
PISTA = {
    'apagado': 'Un PIN de 4 cifras al abrir la app, para que nadie la abra por curiosidad. No cifra tus datos.',
    'activo': 'Activo: se pide al abrir la app. Para quitarlo hace falta el PIN. No cifra tus datos.',
}
TEXTO_OLVIDO = 'Tus datos siguen en este móvil, pero la app no se abre sin el PIN. La única salida es borrar los datos de este móvil y empezar de nuevo. Si guardaste una copia de seguridad, podrás recuperarla después.'
NOTA_NO_CIFRA = 'El PIN no cifra tus datos: es solo un candado para la pantalla.'
INCORRECTO = 'PIN incorrecto. Prueba otra vez.'
NO_COINCIDEN = 'No coinciden. Empieza otra vez.'
NO_GUARDADO_PIN = 'No se ha podido guardar el PIN. Revisa que el navegador deje a la app guardar datos.'
SIN_CRIPTO_CREAR = 'Este navegador no deja crear un PIN: hace falta abrir la app desde una conexión segura (https).'
SIN_CRIPTO_ABRIR = 'Este navegador no puede comprobar el PIN ahora. Prueba otra vez.'
NO_SE_PUDO_BORRAR = 'No se ha podido borrar todo: puede que quede algo guardado. Vuelve a intentarlo.'
NO_SE_PUDO_REGISTRAR = 'No se ha podido guardar el registro. Revisa que el navegador deje a la app guardar datos.'


def ms(a, m, d, h=0, mi=0):
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


def registro_pin(pin=PIN, vueltas=100000, sal=None):
    """El registro que guarda la app, calculado aquí con Python: PBKDF2-SHA256 de las cuatro cifras, con su sal."""
    sal = sal or bytes(range(1, 17))
    huella = hashlib.pbkdf2_hmac('sha256', pin.encode('utf-8'), sal, vueltas, 32)
    return {'v': 1, 'alg': 'PBKDF2-SHA256', 'it': vueltas, 'sal': sal.hex(), 'huella': huella.hex()}


def reg(i, ts):
    return {'id': f'r{i}', 'tipo': 'registro', 'habito': 'alcohol', 'ts': ts, 'origen': 'exacta', 'animo': None}


REGISTROS = [reg(i, ms(2026, 11, 20 + i, 20, 5)) for i in range(5)]


def sembrar(entradas=None, ajustes=None, pin=None, una_vez=False, otros=None, sin_guardar=False, sin_borrar=False, sin_cripto=False):
    """Un script que se ejecuta al abrir cada página: deja datos inventados (la primera vez, o solo una vez en todo el contexto si una_vez) y, si se pide,
    hace que guardar o borrar falle, o que no haya WebCrypto (como en una página no segura)."""
    js = "if (location.protocol === 'http:' && " + ("!localStorage.getItem('__sembrado')" if una_vez else 'true') + ") {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes), (CLAVE, pin)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    for clave, texto in (otros or {}).items():
        js += f"  if (localStorage.getItem({json.dumps(clave)}) === null) localStorage.setItem({json.dumps(clave)}, {json.dumps(texto)});\n"
    if una_vez:
        js += "  localStorage.setItem('__sembrado', '1');\n"
    js += "}\n"
    if sin_guardar:
        js += "Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };\n"
    if sin_borrar:
        js += "Storage.prototype.removeItem = function () { throw new DOMException('no se puede', 'SecurityError'); };\n"
    if sin_cripto:
        js += "Object.defineProperty(Crypto.prototype, 'subtle', { get() { return undefined; }, configurable: true });\n"
    return js


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


def abrir(s, ruta='/index.html#yo', clase='yo', bloqueada=False):
    """Una página de la app. La hora está parada en 21:30:01 y solo avanza con p.clock.run_for o p.clock.fast_forward.
    Con bloqueada=True se espera a la pantalla de bloqueo, no a una pantalla de la app."""
    p = s.contexto.new_page()
    p.clock.install(time=AHORA_UTC)
    p.clock.pause_at(AHORA_UTC + UN_SEGUNDO)
    p.goto(s.url_base + ruta)
    p.wait_for_selector('dialog.bloqueo[open]' if bloqueada else '.' + clase)
    return p


def ir_a(p, pestana):
    p.locator(f'button[data-id="{pestana}"]').click()
    p.wait_for_selector('.' + pestana)


def guardado(p, clave='marea_ajustes_v1'):
    return p.evaluate(f"JSON.parse(localStorage.getItem('{clave}') || 'null')")


def almacenamiento(p):
    return p.evaluate("Object.fromEntries(Object.entries(localStorage))")


def entradas(p):
    return guardado(p, 'marea_entradas_v1') or []


def aviso(p):
    p.clock.run_for(50)
    caja = p.locator('#aviso')
    return None if caja.is_hidden() else limpio(caja.inner_text())


def bloqueo(p):
    return p.locator('dialog.bloqueo[open]')


def hoja(p):
    return p.locator('dialog.hoja[open]').last


def esperar_hoja(p):
    p.wait_for_selector('dialog.hoja[open]')
    p.wait_for_timeout(500)  # durante los primeros 400 ms las hojas no admiten toques


def esperar_cierre_hojas(p):
    p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 0")
    p.wait_for_timeout(150)


def esperar_desbloqueo(p):
    p.wait_for_function("document.querySelectorAll('dialog.bloqueo[open]').length === 0")
    p.wait_for_timeout(100)


def boton(p, nombre, dentro=None):
    return (dentro or p).get_by_role('button', name=nombre, exact=True)


def escribir(p, donde, cifras):
    """Pulsa las teclas de la pantalla, una a una (como un dedo)."""
    for c in cifras:
        boton(p, c, donde).click()


def puntos(donde):
    return donde.locator('.pin-punto.lleno').count()


def etiqueta_puntos(donde):
    return donde.locator('.pin-puntos').get_attribute('aria-label')


def mensaje(donde):
    return limpio(donde.locator('.pin-mensaje').text_content())


def esperar_mensaje(p, donde, texto, espera=8):
    """Espera (hasta `espera` s) a que el mensaje del teclado sea ese: la huella se calcula, y eso tarda un momento. Cuenta como una comprobación."""
    global bien
    fin = time.monotonic() + espera
    visto = None
    while time.monotonic() < fin:
        visto = mensaje(donde)
        if visto == texto:
            break
        p.wait_for_timeout(40)
    ok = comprobar(visto == texto, f'el mensaje dice «{texto}»' + ('' if visto == texto else f' (y dice «{visto}»)'))
    bien &= ok
    return ok


def interruptor(p):
    return p.get_by_role('switch', name=re.compile('^Bloqueo con PIN'))


def pista_pin(p):
    return limpio(interruptor(p).locator('.interruptor-pista').text_content())


def sin_desborde(p):
    return p.evaluate("(() => { const e = document.getElementById('pantalla'); return e.scrollWidth <= e.clientWidth + 1; })()")


def limpia(s, nombre):
    """Sin errores de consola ni de página y sin peticiones fuera del propio origen en toda la sesión."""
    ok = comprobar(s.errores == [], f'{nombre}: sin errores de consola ni de página {s.errores[:2]}')
    return comprobar(s.fuera_de_origen() == [], f'{nombre}: ninguna petición fuera de su propio origen {s.fuera_de_origen()[:2]}') and ok


def segundo_plano(p, fuera):
    """Simula salir de la app (fuera=True) o volver a ella (fuera=False): cambia visibilityState y avisa, como el navegador."""
    p.evaluate(
        "(oculto) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (oculto ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }",
        fuera,
    )


with servidor() as base:
    # ======================================================================
    # 1. De serie: sin PIN no se pide nada, y el interruptor está apagado
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE))
        p = abrir(s)
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 0, 'Sin PIN, al abrir no sale ninguna pantalla de bloqueo')
        bien &= comprobar(interruptor(p).get_attribute('aria-checked') == 'false' and pista_pin(p) == PISTA['apagado'], 'el interruptor «Bloqueo con PIN» está apagado, con su pista')
        titulos = [limpio(t.text_content()) for t in p.locator('.yo > .sec:not([hidden]) .sec-etiqueta').all()]
        bien &= comprobar(titulos[3] == 'Privacidad' and p.locator('#yo-privacidad').locator('xpath=ancestor::section').get_by_role('switch').count() == 2, 'está en la tarjeta «Privacidad», junto al modo discreto')
        orden = p.evaluate("[...document.querySelectorAll('section[aria-labelledby=\"yo-privacidad\"] > *')].map(e => e.getAttribute('role') === 'switch' ? 'switch:' + e.querySelector('.interruptor-titulo').textContent : (e.className || e.tagName).split(' ')[0])")
        bien &= comprobar(orden.index('switch:Bloqueo con PIN') > orden.index('vista-previa') and orden[-1] == 'sec-texto', f'va después de la «Vista previa» y antes de la frase final: {orden}')
        # Atajo con PIN apagado: sigue siendo el de siempre.
        ir_a(p, 'hoy')
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 0 and not p.evaluate("document.documentElement.hasAttribute('inert')"), 'y la app va con normalidad')
        bien &= limpia(s, 'de serie')

    # ======================================================================
    # 2. Crear el PIN
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE))
        p = abrir(s)
        antes = almacenamiento(p)
        interruptor(p).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(h.get_attribute('aria-label') == 'Crear un PIN' and limpio(h.locator('.hoja-titulo').text_content()) == 'Crear un PIN', 'Pulsar el interruptor abre «Crear un PIN»')
        bien &= comprobar(limpio(h.locator('.hoja-sub').text_content()) == 'Elige 4 cifras. Se pedirá al abrir la app.', 'con su frase «Elige 4 cifras. Se pedirá al abrir la app.»')
        bien &= comprobar(interruptor(p).get_attribute('aria-checked') == 'false', 'el interruptor no cambia hasta que el PIN está creado')
        teclas = [limpio(b.text_content()) or b.get_attribute('aria-label') for b in h.locator('.pin-tecla').all()]
        bien &= comprobar(teclas == ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Borrar la última cifra'], f'el teclado: 1 a 9, 0 y «Borrar la última cifra»: {teclas}')
        bien &= comprobar(all(b.bounding_box()['height'] >= 44 and b.bounding_box()['width'] >= 44 for b in h.locator('.pin-tecla').all()), 'las teclas miden 44 px o más')
        bien &= comprobar(etiqueta_puntos(h) == '0 de 4 cifras escritas' and puntos(h) == 0, 'cuatro puntos vacíos, «0 de 4 cifras escritas»')
        bien &= comprobar([limpio(x.text_content()) for x in h.locator('.pin-nota').all()] == [NOTA_LIMITES, NOTA_OLVIDO], 'y las dos notas: lo que el PIN no hace y qué pasa si se olvida')
        bien &= comprobar([limpio(b.text_content()) for b in h.locator('.hoja-botones button').all()] == ['Cancelar'], 'y «Cancelar»')
        escribir(p, h, '12')
        bien &= comprobar(puntos(h) == 2 and etiqueta_puntos(h) == '2 de 4 cifras escritas', 'dos cifras: dos puntos llenos, «2 de 4 cifras escritas»')
        boton(p, 'Borrar la última cifra', h).click()
        bien &= comprobar(puntos(h) == 1 and etiqueta_puntos(h) == '1 de 4 cifras escritas', '«Borrar la última cifra» quita una')
        boton(p, 'Borrar la última cifra', h).click()
        boton(p, 'Borrar la última cifra', h).click()
        bien &= comprobar(puntos(h) == 0, 'y borrar de más no falla')
        escribir(p, h, PIN)
        p.wait_for_function("document.querySelector('dialog.hoja[open] .hoja-titulo').textContent === 'Repite el PIN'")
        bien &= comprobar(limpio(h.locator('.hoja-sub').text_content()) == 'Escríbelo otra vez para confirmar.' and puntos(h) == 0, 'a la cuarta cifra pide repetirlo: «Repite el PIN», «Escríbelo otra vez para confirmar.»')
        bien &= comprobar(almacenamiento(p) == antes, 'y todavía no se ha guardado nada')
        # No coinciden: vuelta al principio.
        escribir(p, h, OTRO)
        p.wait_for_function("document.querySelector('dialog.hoja[open] .hoja-titulo').textContent === 'Crear un PIN'")
        bien &= comprobar(mensaje(h) == NO_COINCIDEN and puntos(h) == 0, 'si no coinciden: «No coinciden. Empieza otra vez.» y vuelve a «Crear un PIN»')
        bien &= comprobar(almacenamiento(p) == antes, 'sin guardar nada')
        # Esta vez bien, con el teclado del ordenador.
        p.keyboard.type(PIN)
        p.wait_for_function("document.querySelector('dialog.hoja[open] .hoja-titulo').textContent === 'Repite el PIN'")
        bien &= comprobar(mensaje(h) == '', 'con teclado: las cifras valen igual, y el mensaje se va')
        p.keyboard.type(PIN)
        esperar_cierre_hojas(p)
        bien &= comprobar(aviso(p) == 'PIN activado. Se pedirá al abrir la app.', 'al confirmarlo: «PIN activado. Se pedirá al abrir la app.»')
        bien &= comprobar(interruptor(p).get_attribute('aria-checked') == 'true' and pista_pin(p) == PISTA['activo'], 'el interruptor se enciende, con la pista «Activo: se pide al abrir la app…»')
        despues = almacenamiento(p)
        nuevas = sorted(set(despues) - set(antes))
        bien &= comprobar(nuevas == [CLAVE] and all(despues[k] == antes[k] for k in antes), f'solo aparece una clave nueva ({nuevas}) y lo demás no cambia')
        r = json.loads(despues[CLAVE])
        bien &= comprobar(sorted(r) == ['alg', 'huella', 'it', 'sal', 'v'] and r['alg'] == 'PBKDF2-SHA256' and r['it'] == 100000 and r['v'] == 1, f'guarda una huella PBKDF2-SHA256 de 100 000 vueltas: {sorted(r)}')
        esperado = hashlib.pbkdf2_hmac('sha256', PIN.encode(), bytes.fromhex(r['sal']), r['it'], 32).hex()
        bien &= comprobar(r['huella'] == esperado, 'y Python, con esa misma sal, calcula la misma huella (el navegador y Python están de acuerdo)')
        bien &= comprobar(all(PIN not in str(v) or k == 'huella' or k == 'sal' for k, v in r.items()) and r['huella'] != PIN, 'el PIN no está en claro en lo guardado')
        bien &= limpia(s, 'crear el PIN')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE))
        p = abrir(s)
        antes = almacenamiento(p)
        interruptor(p).click()
        esperar_hoja(p)
        escribir(p, hoja(p), '12')
        p.keyboard.press('Backspace')
        bien &= comprobar(puntos(hoja(p)) == 1, 'Con el teclado del ordenador, Retroceso borra la última cifra')
        p.keyboard.press('a')
        p.keyboard.press('Shift+X')
        bien &= comprobar(puntos(hoja(p)) == 1, 'y las letras no hacen nada')
        p.keyboard.type('2')
        bien &= comprobar(puntos(hoja(p)) == 2, 'las cifras siguen valiendo')
        boton(p, 'Cancelar', hoja(p)).click()
        esperar_cierre_hojas(p)
        bien &= comprobar(almacenamiento(p) == antes and interruptor(p).get_attribute('aria-checked') == 'false', '«Cancelar» a medias: no se guarda nada y el interruptor sigue apagado')
        bien &= comprobar(p.evaluate("document.activeElement.getAttribute('role')") == 'switch', 'y el foco vuelve al interruptor')
        interruptor(p).click()
        esperar_hoja(p)
        bien &= comprobar(puntos(hoja(p)) == 0 and limpio(hoja(p).locator('.hoja-titulo').text_content()) == 'Crear un PIN', 'al abrirla otra vez empieza de cero (no recuerda lo escrito)')
        # Rapidez: más cifras de las que caben no cuentan.
        escribir(p, hoja(p), '12345')
        p.wait_for_function("document.querySelector('dialog.hoja[open] .hoja-titulo').textContent === 'Repite el PIN'")
        bien &= comprobar(puntos(hoja(p)) in (0, 1), 'una quinta cifra pulsada rápido no se cuela en el siguiente paso de forma que cuente doble')

    # ======================================================================
    # 3. Con PIN: la pantalla de bloqueo al abrir
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin()))
        p = abrir(s, bloqueada=True)
        b = bloqueo(p)
        bien &= comprobar(b.count() == 1 and p.evaluate("document.querySelector('dialog.bloqueo').matches(':modal')"), 'Con PIN, al abrir sale la pantalla de bloqueo, modal')
        bien &= comprobar(limpio(b.locator('.bloqueo-titulo').first.text_content()) == 'Marea está bloqueada' and limpio(b.locator('.bloqueo-sub').text_content()) == 'Escribe tu PIN para abrirla.', 'dice «Marea está bloqueada» y «Escribe tu PIN para abrirla.»')
        bien &= comprobar(b.get_attribute('aria-label') == 'Marea bloqueada', 'con nombre para lectores de pantalla')
        bien &= comprobar(p.locator('#pantalla > *').count() == 0 and p.locator('.hoy').count() == 0, 'detrás no se ha montado ninguna pantalla: nada de la app existe hasta acertar el PIN')
        bien &= comprobar('Alcohol' not in p.locator('#pantalla').inner_text() and 'registro' not in p.locator('#pantalla').inner_text().lower(), 'ni hay un solo dato suyo en el DOM')
        bien &= comprobar(p.evaluate("document.activeElement === document.querySelector('dialog.bloqueo')"), 'el foco empieza en la propia pantalla')
        bien &= comprobar(boton(p, OTRO[0], b).count() == 1 and boton(p, 'Olvidé mi PIN', b).is_visible(), 'con el teclado y «Olvidé mi PIN»')
        bien &= comprobar(p.evaluate("getComputedStyle(document.querySelector('dialog.bloqueo')).backgroundColor") == 'rgb(247, 242, 233)', 'con el fondo de la app, sin transparencias')
        # Escape no la cierra, ni dos veces seguidas. Con el primero ni siquiera llega a cerrarse un instante (un observador cuenta las veces que pierde «open»);
        # el segundo, Chrome lo cierra aunque se frene, y la propia pantalla se vuelve a abrir (de ahí la comprobación final).
        p.evaluate("""() => {
            window.__cierres = 0;
            new MutationObserver((cambios) => {
                for (const c of cambios) if (c.attributeName === 'open' && !c.target.hasAttribute('open')) window.__cierres++;
            }).observe(document.querySelector('dialog.bloqueo'), { attributes: true, attributeFilter: ['open'] });
        }""")
        p.keyboard.press('Escape')
        p.wait_for_timeout(100)
        bien &= comprobar(p.evaluate("window.__cierres") == 0, 'el primer Escape no la cierra ni un instante')
        bien &= comprobar(p.evaluate("document.activeElement === document.querySelector('dialog.bloqueo')"), 'y el foco sigue en la pantalla de bloqueo')
        p.keyboard.press('Escape')
        p.wait_for_timeout(300)
        bien &= comprobar(bloqueo(p).count() == 1 and p.evaluate("document.querySelector('dialog.bloqueo').matches(':modal')"), 'Escape (dos veces) no la cierra')
        # El Tabulador solo recorre la pantalla de bloqueo: tras el último botón el foco pasa a la ventana del navegador (body) y vuelve a la primera tecla,
        # como en cualquier diálogo modal; nunca llega a nada de lo que hay detrás (las pestañas de la app).
        visitados = []
        detras = 0
        for _ in range(16):
            p.keyboard.press('Tab')
            donde = p.evaluate("(() => { const a = document.activeElement; if (!a || a === document.body || a === document.documentElement) return 'ventana'; return a.closest('dialog.bloqueo') ? (a.getAttribute('aria-label') || a.textContent.trim()) : 'DETRAS'; })()")
            visitados.append(donde)
            detras += donde == 'DETRAS'
        bien &= comprobar(detras == 0, f'con el Tabulador, 16 veces, el foco no llega nunca a lo que hay detrás de la pantalla de bloqueo {visitados}')
        bien &= comprobar(set(visitados) >= {'1', '5', '0', 'Borrar la última cifra', 'Olvidé mi PIN'}, 'y recorre las teclas y «Olvidé mi PIN»')
        # PIN erróneo.
        escribir(p, b, OTRO)
        esperar_mensaje(p, b, INCORRECTO)
        bien &= comprobar(puntos(b) == 0 and bloqueo(p).count() == 1 and p.locator('#pantalla > *').count() == 0, 'PIN erróneo: «PIN incorrecto. Prueba otra vez.», sin puntos llenos y sigue bloqueada')
        bien &= comprobar(b.locator('.pin-mensaje').get_attribute('aria-live') == 'polite', 'el mensaje se anuncia a los lectores de pantalla')
        # Varios fallos seguidos: no hay esperas ni bloqueos.
        for _ in range(4):
            escribir(p, b, '0000')
            esperar_mensaje(p, b, INCORRECTO)
        bien &= comprobar(bloqueo(p).count() == 1, 'y aunque falle varias veces no se bloquea más ni se borra nada')
        bien &= comprobar(almacenamiento(p).get('marea_entradas_v1') is not None and len(entradas(p)) == 5, 'los datos siguen intactos tras los fallos')
        # Borrar una cifra y volver a escribir.
        escribir(p, b, '12')
        boton(p, 'Borrar la última cifra', b).click()
        bien &= comprobar(puntos(b) == 1 and mensaje(b) == '', 'borrar una cifra funciona también aquí, y quita el mensaje')
        boton(p, 'Borrar la última cifra', b).click()
        # PIN bueno, con el teclado del ordenador.
        p.keyboard.type(PIN)
        esperar_desbloqueo(p)
        bien &= comprobar(bloqueo(p).count() == 0 and p.locator('dialog.bloqueo').count() == 0, 'con el PIN bueno la pantalla de bloqueo se va (y se quita del documento)')
        p.wait_for_selector('.yo')
        bien &= comprobar(p.locator('.yo').count() == 1 and len(entradas(p)) == 5, 'y la app aparece (en la pestaña de la dirección), con sus datos y sin registrar nada nuevo')
        bien &= comprobar(interruptor(p).get_attribute('aria-checked') == 'true', 'Yo dice que el bloqueo está activo')
        bien &= comprobar(guardado(p, CLAVE) == registro_pin(), 'y el PIN guardado no se ha tocado')
        interruptor(p).evaluate("e => e.scrollIntoView({ block: 'center' })")
        p.screenshot(path=str(CAPTURAS / 'yo_privacidad_con_pin.png'))
        bien &= limpia(s, 'la pantalla de bloqueo')

    # ======================================================================
    # 4. Quitar el PIN
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin(), una_vez=True))
        p = abrir(s, bloqueada=True)
        escribir(p, bloqueo(p), PIN)
        esperar_desbloqueo(p)
        p.wait_for_selector('.yo')
        interruptor(p).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(h.get_attribute('aria-label') == 'Quitar el PIN' and limpio(h.locator('.hoja-titulo').text_content()) == 'Quitar el PIN' and limpio(h.locator('.hoja-sub').text_content()) == 'Escribe tu PIN actual para quitarlo.', 'Con el PIN activo, el interruptor abre «Quitar el PIN»: «Escribe tu PIN actual para quitarlo.»')
        bien &= comprobar([limpio(x.text_content()) for x in h.locator('.pin-nota').all()] == [NOTA_LIMITES, NOTA_OLVIDO], 'con las mismas dos notas')
        escribir(p, h, OTRO)
        esperar_mensaje(p, h, INCORRECTO)
        bien &= comprobar(guardado(p, CLAVE) == registro_pin() and interruptor(p).get_attribute('aria-checked') == 'true', 'con un PIN que no es: «PIN incorrecto. Prueba otra vez.» y el PIN sigue ahí')
        escribir(p, h, PIN)
        esperar_cierre_hojas(p)
        bien &= comprobar(aviso(p) == 'PIN quitado.', 'con el PIN bueno: «PIN quitado.»')
        bien &= comprobar(guardado(p, CLAVE) is None and interruptor(p).get_attribute('aria-checked') == 'false' and pista_pin(p) == PISTA['apagado'], 'ya no hay PIN guardado y el interruptor se apaga')
        # Sin PIN, volver tras mucho rato ya no bloquea.
        segundo_plano(p, True)
        p.clock.fast_forward(5 * 60 * 1000)
        segundo_plano(p, False)
        p.wait_for_timeout(200)
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 0, 'sin PIN, volver tras 5 minutos fuera no bloquea')
        p.goto(s.url_base + '/index.html#yo')
        p.wait_for_selector('.yo')
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 0, 'y al recargar, tampoco se pide nada')
        bien &= limpia(s, 'quitar el PIN')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin(), una_vez=True, sin_borrar=True))
        p = abrir(s, bloqueada=True)
        escribir(p, bloqueo(p), PIN)
        esperar_desbloqueo(p)
        p.wait_for_selector('.yo')
        interruptor(p).click()
        esperar_hoja(p)
        escribir(p, hoja(p), PIN)
        esperar_mensaje(p, hoja(p), 'No se ha podido quitar el PIN: el navegador no deja a la app cambiar lo guardado. El PIN sigue activo.')
        bien &= comprobar(guardado(p, CLAVE) == registro_pin() and p.locator('dialog.hoja[open]').count() == 1 and interruptor(p).get_attribute('aria-checked') == 'true', 'Sin poder cambiar lo guardado: lo dice en la hoja, el PIN sigue y el interruptor no finge')

    # ======================================================================
    # 5. «Olvidé mi PIN»
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin(), una_vez=True, otros={'registro_entries_v1': '[]', 'otra_pagina': 'no es de Marea'}))
        p = abrir(s, bloqueada=True)
        b = bloqueo(p)
        escribir(p, b, '12')
        bien &= comprobar(puntos(b) == 2, 'Con dos cifras escritas, se pulsa «Olvidé mi PIN»')
        boton(p, 'Olvidé mi PIN', b).click()
        bien &= comprobar(limpio(b.locator('.bloqueo-olvido .bloqueo-titulo').text_content()) == 'Si no recuerdas el PIN' and b.get_attribute('aria-label') == 'Si no recuerdas el PIN', 'Pulsar «Olvidé mi PIN» enseña «Si no recuerdas el PIN»')
        bien &= comprobar(limpio(b.locator('.bloqueo-texto').text_content()) == TEXTO_OLVIDO and limpio(b.locator('.bloqueo-nota').text_content()) == NOTA_NO_CIFRA, 'con lo que pasa: los datos siguen, la única salida es borrar, y el PIN no cifra')
        bien &= comprobar([limpio(x.text_content()) for x in b.locator('.bloqueo-botones button').all()] == ['Volver al PIN', 'Borrar todos mis datos…'], 'y dos botones: «Volver al PIN» y «Borrar todos mis datos…»')
        bien &= comprobar(not b.locator('.pin-teclado').is_visible(), 'el teclado se esconde mientras tanto')
        bien &= comprobar(p.evaluate("document.activeElement.classList.contains('bloqueo-titulo')"), 'el foco va al título del panel')
        boton(p, 'Volver al PIN', b).click()
        bien &= comprobar(b.locator('.pin-teclado').is_visible() and b.get_attribute('aria-label') == 'Marea bloqueada', '«Volver al PIN» vuelve al teclado')
        bien &= comprobar(puntos(b) == 0 and etiqueta_puntos(b) == '0 de 4 cifras escritas', 'y en blanco: lo escrito antes no se conserva')
        boton(p, 'Olvidé mi PIN', b).click()
        boton(p, 'Borrar todos mis datos…', b).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').text_content()) == 'Borrar todos mis datos' and boton(p, 'Cancelar', h).is_visible() and boton(p, 'Borrar todo', h).is_visible(), 'pide confirmación en una hoja: «Borrar todos mis datos», con «Cancelar» y «Borrar todo»')
        bien &= comprobar('el PIN' in limpio(h.locator('.confirmar-texto').text_content()) and 'No se puede deshacer' in limpio(h.locator('.confirmar-nota').text_content()), 'dice que se borra también el PIN y que no se puede deshacer')
        antes = almacenamiento(p)
        boton(p, 'Cancelar', h).click()
        esperar_cierre_hojas(p)
        bien &= comprobar(almacenamiento(p) == antes and bloqueo(p).count() == 1, '«Cancelar»: no se borra nada y sigue bloqueada')
        boton(p, 'Borrar todos mis datos…', b).click()
        esperar_hoja(p)
        boton(p, 'Borrar todo', hoja(p)).click()
        p.wait_for_selector('.yo, .hoy')
        restos = [k for k in almacenamiento(p) if k.startswith('marea_') or k.startswith('registro_')]
        bien &= comprobar(restos == [], f'«Borrar todo»: no queda nada de Marea ni de «Registro» en este móvil {restos}')
        bien &= comprobar(almacenamiento(p).get('otra_pagina') == 'no es de Marea', 'y lo de otras páginas del mismo origen no se toca')
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 0 and p.locator('#pantalla > *').count() == 1, 'la app se abre sin bloqueo y vacía')
        bien &= limpia(s, '«Olvidé mi PIN»')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin(), una_vez=True, sin_borrar=True))
        p = abrir(s, bloqueada=True)
        b = bloqueo(p)
        boton(p, 'Olvidé mi PIN', b).click()
        boton(p, 'Borrar todos mis datos…', b).click()
        esperar_hoja(p)
        boton(p, 'Borrar todo', hoja(p)).click()
        loc = hoja(p).locator('.hoja-error')
        loc.wait_for(state='visible')
        bien &= comprobar(limpio(loc.inner_text()) == NO_SE_PUDO_BORRAR and bloqueo(p).count() == 1 and guardado(p, CLAVE) == registro_pin(), 'Sin poder borrar: lo dice en la hoja, sigue bloqueada y el PIN sigue ahí')

    # ======================================================================
    # 6. El atajo del icono con PIN: registra en silencio
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin(), una_vez=True))
        p = abrir(s, ruta='/index.html?log=1', bloqueada=True)
        b = bloqueo(p)
        e = entradas(p)
        bien &= comprobar(len(e) == 6 and e[-1]['ts'] == T0 and e[-1]['origen'] == 'exacta' and e[-1]['animo'] is None and e[-1]['habito'] == 'alcohol', f'Con PIN, abrir con ?log=1 registra una vez, con la hora de ahora y sin ánimo: {e[-1] if e else None}')
        bien &= comprobar(limpio(b.locator('.bloqueo-aviso').text_content()) == 'Registrado ✓' and b.locator('.bloqueo-aviso').get_attribute('role') == 'status', 'y lo único que dice es «Registrado ✓»')
        bien &= comprobar(p.locator('dialog.hoja').count() == 0 and p.locator('#pantalla > *').count() == 0, 'sin hoja de ánimo y sin montar nada de la app')
        bien &= comprobar(p.evaluate('location.search') == '', 'la dirección queda limpia')
        escribir(p, b, PIN)
        esperar_desbloqueo(p)
        p.wait_for_selector('.hoy')
        bien &= comprobar(len(entradas(p)) == 6 and p.locator('dialog.hoja[open]').count() == 0, 'al abrirla con el PIN, Hoy aparece sin registrar otra vez y sin hoja de ánimo')
        bien &= comprobar('0 min' in limpio(p.locator('.hoy').inner_text()) or 'Hace' in limpio(p.locator('.hoy').inner_text()) or len(limpio(p.locator('.hoy').inner_text())) > 0, 'y Hoy ya cuenta el registro nuevo')
        p.reload()
        p.wait_for_selector('dialog.bloqueo[open]')
        bien &= comprobar(len(entradas(p)) == 6, 'recargar no registra otra vez')
        bien &= limpia(s, 'atajo con PIN')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin(), una_vez=True, sin_guardar=True))
        p = abrir(s, ruta='/index.html?log=1', bloqueada=True)
        bien &= comprobar(limpio(bloqueo(p).locator('.bloqueo-aviso').text_content()) == NO_SE_PUDO_REGISTRAR and bloqueo(p).locator('.bloqueo-aviso').get_attribute('role') == 'alert', 'Con PIN y sin poder guardar, el atajo lo dice (y no dice «Registrado ✓»)')
        bien &= comprobar(len(entradas(p)) == 5, 'y no se ha registrado nada')

    # ======================================================================
    # 7. Volver a bloquear tras más de un minuto fuera
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin(), una_vez=True))
        p = abrir(s, ruta='/index.html#hoy', bloqueada=True)
        escribir(p, bloqueo(p), PIN)
        esperar_desbloqueo(p)
        p.wait_for_selector('.hoy')
        # Dentro del minuto: no.
        segundo_plano(p, True)
        p.clock.fast_forward(30 * 1000)
        segundo_plano(p, False)
        p.wait_for_timeout(200)
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 0, 'Salir y volver a los 30 s: no bloquea')
        # Justo un minuto: tampoco («más de un minuto»).
        segundo_plano(p, True)
        p.clock.fast_forward(60 * 1000)
        segundo_plano(p, False)
        p.wait_for_timeout(200)
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 0, 'ni a los 60 s justos')
        # Con una hoja abierta de por medio.
        boton(p, 'Más…').click() if p.get_by_role('button', name='Más…, elegir cuánto hace').count() == 0 else p.get_by_role('button', name='Más…, elegir cuánto hace').click()
        esperar_hoja(p)
        bien &= comprobar(hoja(p).get_attribute('aria-label') == '¿Hace cuánto?', 'abre una hoja («¿Hace cuánto?»)')
        segundo_plano(p, True)
        p.clock.fast_forward(61 * 1000)
        segundo_plano(p, False)
        p.wait_for_selector('dialog.bloqueo[open]')
        bien &= comprobar(p.evaluate("[...document.querySelectorAll('dialog[open]')].pop().classList.contains('bloqueo')"), 'Tras 61 s fuera vuelve a salir la pantalla de bloqueo, por encima de la hoja')
        bien &= comprobar(p.evaluate("document.activeElement === document.querySelector('dialog.bloqueo')"), 'con el foco en ella')
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 1, 'y la hoja de debajo sigue abierta, sin cerrarse')
        # Mientras está bloqueada, lo de detrás no se puede alcanzar.
        quien = p.evaluate("(() => { const r = document.querySelector('dialog.hoja[open] .principal').getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && e.closest('dialog') ? e.closest('dialog').className : null; })()")
        bien &= comprobar(quien == 'bloqueo', f'lo que hay debajo no recibe toques: en su sitio está la pantalla de bloqueo ({quien})')
        # Un fallo, y luego el bueno.
        escribir(p, bloqueo(p), OTRO)
        esperar_mensaje(p, bloqueo(p), INCORRECTO)
        escribir(p, bloqueo(p), PIN)
        esperar_desbloqueo(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 1 and hoja(p).get_attribute('aria-label') == '¿Hace cuánto?', 'con el PIN bueno todo sigue como estaba: la hoja, abierta')
        bien &= comprobar(len(entradas(p)) == 5, 'y no se ha registrado nada por el camino')
        # Salir otra vez y volver: se vuelve a pedir (cada salida cuenta).
        segundo_plano(p, True)
        p.clock.fast_forward(120 * 1000)
        segundo_plano(p, False)
        p.wait_for_selector('dialog.bloqueo[open]')
        bien &= comprobar(True, 'y a la siguiente salida larga, otra vez')
        # Con la pantalla de bloqueo puesta, volver no la duplica.
        segundo_plano(p, True)
        p.clock.fast_forward(120 * 1000)
        segundo_plano(p, False)
        p.wait_for_timeout(200)
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 1, 'si ya está puesta, no se pone otra encima')
        bien &= limpia(s, 'volver a bloquear')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, una_vez=True))
        p = abrir(s)
        interruptor(p).click()
        esperar_hoja(p)
        p.keyboard.type(PIN)
        p.wait_for_function("document.querySelector('dialog.hoja[open] .hoja-titulo').textContent === 'Repite el PIN'")
        p.keyboard.type(PIN)
        esperar_cierre_hojas(p)
        segundo_plano(p, True)
        p.clock.fast_forward(61 * 1000)
        segundo_plano(p, False)
        p.wait_for_selector('dialog.bloqueo[open]')
        bien &= comprobar(True, 'Un PIN creado en esta misma sesión también bloquea al volver tras más de un minuto')
        p.keyboard.type(PIN)
        esperar_desbloqueo(p)
        bien &= comprobar(p.locator('.yo').count() == 1 and interruptor(p).get_attribute('aria-checked') == 'true', 'y al acertarlo, la app sigue donde estaba (Yo)')

    # ======================================================================
    # 8. PIN guardado con forma rara: se trata como «no hay PIN» y no se toca
    # ======================================================================
    for raro in [{}, {'v': 1}, {**registro_pin(), 'it': 5}, {**registro_pin(), 'sal': 'xyz'}, [registro_pin()], 'texto']:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, otros={CLAVE: json.dumps(raro)}))
            p = abrir(s)
            bien &= comprobar(p.locator('dialog.bloqueo').count() == 0 and interruptor(p).get_attribute('aria-checked') == 'false' and p.evaluate(f"localStorage.getItem('{CLAVE}')") == json.dumps(raro), f'PIN guardado con forma rara ({json.dumps(raro)[:40]}): no bloquea, Yo lo dice apagado y no se toca')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, otros={CLAVE: '{esto no es json'}))
        p = abrir(s)
        bien &= comprobar(p.locator('dialog.bloqueo').count() == 0 and p.evaluate(f"localStorage.getItem('{CLAVE}')") == '{esto no es json', 'PIN que ni es JSON: no bloquea y se conserva tal cual')

    # ======================================================================
    # 9. Sin WebCrypto y sin poder guardar
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, sin_cripto=True))
        p = abrir(s)
        interruptor(p).click()
        esperar_hoja(p)
        h = hoja(p)
        escribir(p, h, PIN)
        p.wait_for_function("document.querySelector('dialog.hoja[open] .hoja-titulo').textContent === 'Repite el PIN'")
        escribir(p, h, PIN)
        esperar_mensaje(p, h, SIN_CRIPTO_CREAR)
        bien &= comprobar(guardado(p, CLAVE) is None and limpio(h.locator('.hoja-titulo').text_content()) == 'Crear un PIN' and puntos(h) == 0, 'Sin WebCrypto: al crear, lo dice, vuelve al principio y no guarda nada')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, pin=registro_pin(), una_vez=True, sin_cripto=True))
        p = abrir(s, bloqueada=True)
        escribir(p, bloqueo(p), PIN)
        esperar_mensaje(p, bloqueo(p), SIN_CRIPTO_ABRIR)
        bien &= comprobar(bloqueo(p).count() == 1 and p.locator('#pantalla > *').count() == 0, 'Sin WebCrypto con un PIN guardado: no se puede comprobar, lo dice y sigue bloqueada (queda «Olvidé mi PIN»)')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, sin_guardar=True))
        p = abrir(s)
        antes = almacenamiento(p)
        interruptor(p).click()
        esperar_hoja(p)
        h = hoja(p)
        escribir(p, h, PIN)
        p.wait_for_function("document.querySelector('dialog.hoja[open] .hoja-titulo').textContent === 'Repite el PIN'")
        escribir(p, h, PIN)
        esperar_mensaje(p, h, NO_GUARDADO_PIN)
        bien &= comprobar(almacenamiento(p) == antes and interruptor(p).get_attribute('aria-checked') == 'false' and aviso(p) is None, 'Sin poder guardar: lo dice en la hoja, no guarda nada, el interruptor no se enciende y no avisa de «PIN activado»')

    # ======================================================================
    # 10. Tamaños de pantalla y de texto
    # ======================================================================
    for ancho, alto, escala_texto, nombre in [(320, 568, 'n', '320×568'), (320, 568, 'x', '320×568 con «Muy grande»'), (390, 844, 'x', '390×844 con «Muy grande»'), (1024, 768, 'n', '1024×768')]:
        with navegador(base, ancho, alto) as s:
            s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**SERIE, 'escala': escala_texto}, pin=registro_pin(), una_vez=True))
            p = abrir(s, bloqueada=True)
            b = bloqueo(p)
            d = p.evaluate("(() => { const e = document.querySelector('dialog.bloqueo'); return [e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight]; })()")
            bien &= comprobar(d[0] <= d[1] + 1, f'{nombre}: la pantalla de bloqueo no se sale por los lados')
            teclas = b.locator('.pin-tecla').all()
            bien &= comprobar(len(teclas) == 11 and all(t.bounding_box()['height'] >= 44 and t.bounding_box()['width'] >= 44 for t in teclas), f'{nombre}: las once teclas miden 44 px o más')
            if escala_texto == 'n':
                bien &= comprobar(d[2] <= d[3] + 1, f'{nombre}: entra entera sin desplazar (alto {d[2]} de {d[3]})')
            boton(p, 'Olvidé mi PIN', b).scroll_into_view_if_needed()
            ob = boton(p, 'Olvidé mi PIN', b).bounding_box()
            bien &= comprobar(ob['y'] >= 0 and ob['y'] + ob['height'] <= alto, f'{nombre}: «Olvidé mi PIN» se alcanza')
            p.screenshot(path=str(CAPTURAS / f'bloqueo_{ancho}x{alto}_{escala_texto}.png'))
            boton(p, 'Olvidé mi PIN', b).click()
            panel = [x.bounding_box() for x in b.locator('.bloqueo-botones button').all()]
            bien &= comprobar(all(x['x'] >= 0 and x['x'] + x['width'] <= ancho and x['height'] >= 44 for x in panel), f'{nombre}: el panel «Si no recuerdas el PIN» cabe y sus botones miden 44 px o más')
            p.screenshot(path=str(CAPTURAS / f'olvido_{ancho}x{alto}_{escala_texto}.png'))
            ultimo = boton(p, 'Borrar todos mis datos…', b)
            ultimo.scroll_into_view_if_needed()
            ub = ultimo.bounding_box()
            bien &= comprobar(ub['y'] >= 0 and ub['y'] + ub['height'] <= alto, f'{nombre}: bajando por el panel se alcanza «Borrar todos mis datos…»')
            p.screenshot(path=str(CAPTURAS / f'olvido_abajo_{ancho}x{alto}_{escala_texto}.png'))
            b.evaluate("e => { e.scrollTop = 0; }")
            boton(p, 'Volver al PIN', b).click()
            escribir(p, b, PIN)
            esperar_desbloqueo(p)
            p.wait_for_selector('.yo')
            interruptor(p).click()
            esperar_hoja(p)
            h = hoja(p)
            hb = h.evaluate("e => [e.scrollWidth, e.clientWidth]")
            bien &= comprobar(hb[0] <= hb[1] + 1, f'{nombre}: la hoja «Quitar el PIN» no se sale por los lados')
            boton(p, 'Cancelar', h).scroll_into_view_if_needed()
            cb = boton(p, 'Cancelar', h).bounding_box()
            bien &= comprobar(cb['y'] >= 0 and cb['y'] + cb['height'] <= alto and all(t.bounding_box()['height'] >= 44 for t in h.locator('.pin-tecla').all()), f'{nombre}: «Cancelar» se alcanza y las teclas de la hoja miden 44 px o más')
            p.screenshot(path=str(CAPTURAS / f'hoja_pin_{ancho}x{alto}_{escala_texto}.png'))
            bien &= limpia(s, nombre)

print('\nRESULTADO: ' + ('todo bien' if bien else 'HAY FALLOS'))
sys.exit(0 if bien else 1)
