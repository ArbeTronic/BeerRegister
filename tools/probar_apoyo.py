"""Prueba de la pantalla Apoyo en un Chrome real con pantalla de móvil: orden de las tarjetas, espera de un antojo (empezar, parar, terminar, seguir con la
app cerrada), «Mis antojos», personas de confianza (a mano y con el selector de contactos simulado), enlaces tel: y sms:, resumen para compartir, guía,
ayuda profesional, otros hábitos, movimiento reducido, fallo de guardado y tamaños de pantalla.
Datos inventados y hora controlada: sábado 28 de noviembre de 2026, 21:30 en Madrid (la hora de la página está parada y solo avanza si la prueba la mueve).
Todas las cuentas están hechas a mano (ver más abajo).
Uso: python3 tools/probar_apoyo.py [carpeta_para_capturas]
Esto NO es un Android real: el selector de contactos de verdad, los enlaces tel: y sms: abriendo el teléfono o los mensajes, la app instalada y el tamaño de letra
del sistema hay que probarlos en el móvil."""
import datetime
import json
import os
import pathlib
import re
import sys
import urllib.parse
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


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_apoyo')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
AHORA = datetime.datetime(2026, 11, 28, 21, 30, tzinfo=MADRID)  # sábado
AHORA_UTC = AHORA.astimezone(datetime.timezone.utc)
UN_SEGUNDO = datetime.timedelta(seconds=1)
T0 = int(AHORA_UTC.timestamp() * 1000) + 1000  # la hora de la página nada más abrirla: 21:30:01
MIN = 60000


def ms(a, m, d, h=0, mi=0):
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


def registro(ts, habito='alcohol'):
    return {'id': f'ej{ts}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


MENSAJES = {
    'a': 'Estoy con un antojo. ¿Puedes hablar conmigo un rato?',
    'b': 'Hoy me está costando. ¿Me haces compañía?',
    'c': 'Necesito hablar. ¿Me llamas cuando puedas?',
}
ANA = {'id': 'p1', 'nombre': 'Ana (ejemplo)', 'telefono': '+34600112233', 'mensaje': MENSAJES['a']}

# Ocho registros en las últimas 4 semanas (los viernes 6, 13, 20 y 27 de noviembre, a las 20:00 y a las 21:00) y uno más antiguo (lunes 12 de octubre, 20:00):
# la ventana del resumen va del domingo 1 al sábado 28 de noviembre → 8 bebidas; el primer dato (12 oct) es anterior al 1 nov → «Últimas 4 semanas».
REGISTROS = [registro(ms(2026, 11, d, h)) for d in (6, 13, 20, 27) for h in (20, 21)] + [registro(ms(2026, 10, 12, 20))]
RUMBO = {'alcohol': {'porque': 'Quiero dormir mejor.', 'recordar': True, 'limite': 7, 'limiteActivo': True, 'planes': [{'id': 'pl1', 'cuando': 'son las 20:30', 'entonces': 'salgo a caminar 10 minutos', 'origen': 'propio'}]}}


def antojo(id, ts, minutos, como, habito='alcohol', intensidad=None):
    return {'id': id, 'habito': habito, 'ts': ts, 'minutos': minutos, 'como': como, 'intensidad': intensidad}

# Desordenados a propósito: la pantalla los ordena del más reciente al más antiguo. a7 es de otro hábito.
ANTOJOS = [
    antojo('a3', ms(2026, 11, 24, 23, 0), 7, 'registro'),
    antojo('a1', ms(2026, 11, 28, 21, 0), 10, 'fin'),
    antojo('a6', ms(2026, 11, 21, 18, 0), 10, 'fin'),
    antojo('a2', ms(2026, 11, 27, 22, 10), 4, 'parada', intensidad='suave'),
    antojo('a5', ms(2026, 11, 22, 20, 0), 5, 'parada'),
    antojo('a4', ms(2026, 11, 23, 19, 0), 15, 'fin'),
    antojo('a7', ms(2026, 11, 27, 12, 0), 5, 'fin', habito='tabaco'),
]


def sembrar(entradas=None, ajustes=None, rumbo=None, apoyo=None, sin_guardar=False, contactos=None):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez (solo en la app: en about:blank no se puede tocar localStorage),
    si se pide hace que guardar falle como con el almacenamiento lleno y, si se pasa `contactos`, simula el selector de contactos de Android
    (`contactos` es el JS de lo que devuelve select)."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes), ('marea_rumbo_v1', rumbo), ('marea_apoyo_v1', apoyo)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    js += "}\n"
    if sin_guardar:
        js += "Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };\n"
    if contactos is not None:
        js += f"Object.defineProperty(navigator, 'contacts', {{ value: {{ select: async (props, opts) => {{ window.__selector = [props, opts]; return {contactos}; }} }}, configurable: true }});\n"
    return js


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


def guardado(p, clave='marea_apoyo_v1'):
    return p.evaluate(f"JSON.parse(localStorage.getItem('{clave}') || 'null')")


def apoyo(p):
    """Lo guardado de Apoyo (o un diccionario vacío)."""
    return guardado(p) or {}


def abrir(s, ruta='/index.html#apoyo', extra_ms=0):
    """Una página de la app. La hora está parada en AHORA + 1 s (+ extra_ms) y solo avanza con p.clock.run_for o p.clock.fast_forward."""
    p = s.contexto.new_page()
    p.clock.install(time=AHORA_UTC + datetime.timedelta(milliseconds=extra_ms))
    p.clock.pause_at(AHORA_UTC + datetime.timedelta(milliseconds=extra_ms) + UN_SEGUNDO)
    p.goto(s.url_base + ruta)
    p.wait_for_selector('.apoyo')
    return p


def titulos(p):
    """Los rótulos de las tarjetas que se ven, en orden."""
    return [limpio(t.text_content()) for t in p.locator('.apoyo > .sec:not([hidden]) .sec-etiqueta').all()]  # el texto, no lo que se ve: el CSS lo pone en mayúsculas


def tarjeta(p, rotulo):
    return p.locator('.apoyo > .sec:not([hidden])', has=p.locator('.sec-etiqueta', has_text=re.compile(f'^{re.escape(rotulo)}$')))


def aviso(p):
    """(texto, texto de la acción) del aviso de abajo; (None, None) si no se ve."""
    p.clock.run_for(50)
    caja = p.locator('#aviso')
    if caja.is_hidden():
        return None, None
    accion = caja.locator('.aviso-accion')
    texto = limpio(caja.locator('span').inner_text()) if accion.count() else limpio(caja.inner_text())
    return texto, (limpio(accion.inner_text()) if accion.count() else None)


def ir_a(p, pestana):
    """Toca una pestaña de la barra de abajo (la dirección no se vuelve a leer sola)."""
    p.locator(f'button[data-id="{pestana}"]').click()
    p.wait_for_selector('.' + pestana)


def hoja(p):
    return p.locator('dialog.hoja[open]').last


def esperar_hoja(p):
    p.wait_for_selector('dialog.hoja[open]')
    p.wait_for_timeout(500)  # durante los primeros 400 ms las hojas no admiten toques


def cerrar_hoja_arriba(p):
    """Cierra la hoja de más arriba con Escape y espera a que se quite."""
    antes = p.locator('dialog.hoja[open]').count()
    p.keyboard.press('Escape')
    p.wait_for_function(f"document.querySelectorAll('dialog.hoja[open]').length === {antes - 1}")
    p.wait_for_timeout(100)


def boton(p, nombre, dentro=None):
    return (dentro or p).get_by_role('button', name=nombre, exact=True)


def reloj_ms(p):
    """La hora de la página (el reloj está parado, pero avanza 50 ms cada vez que se lee un aviso)."""
    return p.evaluate('Date.now()')


def sin_desborde(p):
    """True si nada de la pantalla se sale por los lados."""
    return p.evaluate("(() => { const e = document.getElementById('pantalla'); return e.scrollWidth <= e.clientWidth + 1; })()")


def hoja_sin_desborde(p):
    return p.evaluate("(() => { const d = document.querySelector('dialog.hoja[open]'); return d.scrollWidth <= d.clientWidth + 1; })()")


def mmss(segundos):
    return f'{segundos // 60:02d}:{segundos % 60:02d}'


def tiempo_hoja(p):
    """(la cifra del anillo, la palabra de debajo) de la hoja del antojo."""
    h = hoja(p)
    return limpio(h.locator('.anillo-tiempo').inner_text()), limpio(h.locator('.anillo-sub').inner_text())


def chip(p):
    return p.locator('.apoyo .chip-espera')


def texto_chip(p):
    return limpio(chip(p).locator('.chip-espera-titulo').text_content()) if chip(p).count() else None


def filas_antojos(p):
    """Las filas de «Mis antojos»: (primera línea, segunda línea)."""
    return [(limpio(li.locator('.antojo-fila-a').inner_text()), limpio(li.locator('.antojo-fila-b').inner_text())) for li in p.locator('.antojos-lista > li').all()]


with servidor() as base:
    # ======================================================================
    # 1. Pantalla vacía: nada guardado todavía
    # ======================================================================
    AJUSTES = {'habito': 'alcohol', 'intencion': 'observar', 'guinos': False}
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES))
        p = abrir(s)
        bien &= comprobar(titulos(p) == ['Cuando llega un antojo', 'Mis antojos', 'Mis métodos', 'Personas de confianza', 'Resumen para compartir', 'Para familia y amigos', 'Ayuda profesional'], f'Vacía: las tarjetas, en el orden de la maqueta: {titulos(p)}')
        bien &= comprobar(p.locator('.apoyo h1').inner_text() == 'Apoyo' and limpio(p.locator('.pt-sub').inner_text()) == 'Personas y ayuda, a un toque.', 'cabecera «Apoyo» y su frase')
        bien &= comprobar(chip(p).is_hidden(), 'sin espera, la etiqueta de «espera en curso» no se ve')
        bien &= comprobar(boton(p, 'Empezar').count() == 1 and boton(p, 'Volver a la espera').count() == 0, 'el botón del antojo dice «Empezar»')
        bien &= comprobar(limpio(tarjeta(p, 'Cuando llega un antojo').locator('.sec-titulo').inner_text()) == 'Tengo un antojo ahora', 'título «Tengo un antojo ahora»')
        bien &= comprobar(p.locator('.antojos-lista').is_hidden() and 'Todavía no hay ninguno guardado' in limpio(tarjeta(p, 'Mis antojos').inner_text()), '«Mis antojos» sin ninguno: lo dice')
        bien &= comprobar(boton(p, 'Elegir persona').count() == 1 and 'Puedes elegir hasta tres.' in limpio(tarjeta(p, 'Personas de confianza').inner_text()), 'sin personas: «Elegir persona» y «Puedes elegir hasta tres.»')
        bien &= comprobar(boton(p, 'Preparar un resumen').count() == 1 and boton(p, 'Leer la guía').count() == 1 and boton(p, 'Ver recursos').count() == 1, 'están los botones de resumen, guía y recursos')
        bien &= comprobar('nunca contacta con nadie por su cuenta' in limpio(p.locator('.pt-pie').inner_text()) and 'no diagnostica ni sustituye a un profesional' in limpio(p.locator('.pt-pie').inner_text()), 'el pie dice que no contacta por su cuenta y que no diagnostica')
        p.screenshot(path=str(CAPTURAS / '1_apoyo_vacia.png'))
        bien &= comprobar(sin_desborde(p), 'nada se sale por los lados')
        bien &= comprobar(guardado(p) is None, 'abrir Apoyo no guarda nada por su cuenta')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 2. La espera de un antojo
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, rumbo={'alcohol': {'porque': '', 'planes': []}}))
        p = abrir(s)
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(h.get_attribute('aria-label') == 'Tengo un antojo ahora' and limpio(h.locator('.hoja-titulo').inner_text()) == 'Tengo un antojo ahora', 'la hoja se llama «Tengo un antojo ahora»')
        bien &= comprobar(tiempo_hoja(p) == ('10:00', 'de espera'), f'sin empezar: «10:00 de espera» ({tiempo_hoja(p)})')
        bien &= comprobar(h.locator('.anillo-centro').get_attribute('role') == 'timer', 'el tiempo es un «timer» para lectores de pantalla')
        pulsado = {m: h.get_by_role('button', name=f'{m} min', exact=True).get_attribute('aria-pressed') for m in (5, 10, 15)}
        bien &= comprobar(pulsado == {5: 'false', 10: 'true', 15: 'false'}, f'por defecto, 10 min elegidos: {pulsado}')
        boton(p, '5 min', h).click()
        bien &= comprobar(tiempo_hoja(p) == ('05:00', 'de espera') and h.get_by_role('button', name='5 min', exact=True).get_attribute('aria-pressed') == 'true', 'elegir 5 min: «05:00»')
        bien &= comprobar(apoyo(p) == {}, 'elegir la duración no guarda nada')
        t_inicio = reloj_ms(p)
        boton(p, 'Empezar la espera', h).click()
        a = apoyo(p)
        bien &= comprobar(a.get('espera') == {'inicio': t_inicio, 'fin': t_inicio + 5 * MIN, 'minutos': 5, 'habito': 'alcohol', 'intensidad': None, 'registrada': False}, f'empezar: se guarda inicio, fin (+5 min) y hábito: {a.get("espera")}')
        bien &= comprobar(t_inicio == T0, f'el reloj estaba parado a las 21:30:01 ({t_inicio} frente a {T0})')
        bien &= comprobar(tiempo_hoja(p) == ('05:00', 'quedan'), f'en curso: «05:00 quedan» ({tiempo_hoja(p)})')
        bien &= comprobar(boton(p, 'Parar la espera', h).is_visible() and boton(p, 'Empezar la espera', h).is_hidden() and h.get_by_role('group', name='Cuánto quieres esperar').is_hidden(), 'se ve «Parar la espera» y desaparecen la duración y «Empezar la espera»')
        bien &= comprobar('la espera se guarda en tu móvil' in limpio(h.inner_text()), 'dice que la espera se guarda en el móvil')
        p.clock.run_for(1000)
        bien &= comprobar(tiempo_hoja(p) == ('04:59', 'quedan'), f'un segundo después: «04:59» ({tiempo_hoja(p)})')
        anillo = h.locator('.anillo-arco').get_attribute('stroke-dasharray')
        esperado = f'{(299 / 300) * 389.6:.1f} 400'
        bien &= comprobar(anillo == esperado, f'el anillo marca 299/300 de 389,6 = {esperado}: {anillo}')
        p.screenshot(path=str(CAPTURAS / '2_antojo_en_curso.png'))
        # La etiqueta de la pantalla se repinta sola cada segundo y sin tocar el almacenamiento
        cerrar_hoja_arriba(p)
        bien &= comprobar(texto_chip(p) == 'Espera en curso · 04:59' and chip(p).is_visible(), f'al cerrar la hoja, la etiqueta de la pantalla sigue la cuenta atrás: {texto_chip(p)}')
        bien &= comprobar(boton(p, 'Volver a la espera').count() == 1, 'el botón pasa a «Volver a la espera»')
        bien &= comprobar(apoyo(p).get('espera', {}).get('fin') == T0 + 5 * MIN, 'cerrar la hoja no para la espera')
        p.clock.run_for(60000)
        bien &= comprobar(texto_chip(p) == 'Espera en curso · 03:59', f'un minuto más tarde: 03:59 ({texto_chip(p)})')
        # Con la app cerrada: otra página, 3 minutos después de empezar → quedan 2 minutos
        guardado_antes = apoyo(p)
        p.close()
        q = abrir(s, extra_ms=3 * MIN)
        bien &= comprobar(reloj_ms(q) == T0 + 3 * MIN, 'la página nueva arranca 3 minutos después de empezar')
        bien &= comprobar(texto_chip(q) == 'Espera en curso · 02:00', f'se reabre con la espera en curso: quedan 2 minutos ({texto_chip(q)})')
        bien &= comprobar(apoyo(q) == guardado_antes, 'abrirla no cambia nada de lo guardado')
        q.close()
        # Con la app cerrada y la espera ya terminada (6 min después): se anota una sola vez en «Mis antojos»
        q = abrir(s, extra_ms=6 * MIN)
        a = apoyo(q)
        bien &= comprobar(len(a.get('antojos', [])) == 1 and a['antojos'][0]['ts'] == T0 and a['antojos'][0]['minutos'] == 5 and a['antojos'][0]['como'] == 'fin' and a['antojos'][0]['habito'] == 'alcohol', f'terminó con la app cerrada: se anota «fin», 5 min, desde su inicio: {a.get("antojos")}')
        bien &= comprobar(a['espera']['registrada'] is True, 'la espera queda marcada como anotada')
        bien &= comprobar(filas_antojos(q) == [('Hoy · 21:30 · 5 min', 'Terminó el tiempo que elegí.')], f'«Mis antojos»: {filas_antojos(q)}')
        bien &= comprobar(texto_chip(q) == 'Espera terminada · 5 min' and boton(q, 'Ver cómo va').count() == 1, f'la etiqueta dice «Espera terminada · 5 min» y el botón «Ver cómo va» ({texto_chip(q)})')
        q.close()
        q = abrir(s, extra_ms=7 * MIN)
        bien &= comprobar(len(apoyo(q)['antojos']) == 1, 'abrirla otra vez no lo duplica')
        # La hoja de una espera terminada
        boton(q, 'Ver cómo va').click()
        esperar_hoja(q)
        h = hoja(q)
        bien &= comprobar(tiempo_hoja(q) == ('00:00', 'terminó'), f'terminada: «00:00 terminó» ({tiempo_hoja(q)})')
        bien &= comprobar(boton(q, 'Esperar otro rato', h).is_visible() and boton(q, 'Parar la espera', h).is_hidden() and 'ya está guardada en «Mis antojos»' in limpio(h.inner_text()), 'se ve «Esperar otro rato» y dice que ya está guardada')
        bien &= comprobar(h.locator('.anillo-arco').get_attribute('stroke-opacity') == '0', 'el anillo está vacío')
        cerrar_hoja_arriba(q)
        bien &= comprobar(chip(q).is_hidden() and boton(q, 'Empezar').count() == 1 and apoyo(q)['espera'] is None, 'al salir de una espera terminada, la etiqueta desaparece y el botón vuelve a «Empezar»')
        bien &= comprobar(len(apoyo(q)['antojos']) == 1, 'y el antojo sigue en «Mis antojos»')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 3. Parar la espera, esperar otro rato y «dime cómo va»
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, rumbo={'alcohol': {'porque': '', 'planes': []}}))
        p = abrir(s)
        # 3a. «Dime cómo va» sin ninguna espera ni antojo: no se guarda nada y lo dice dentro de la hoja
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Más suave', h).click()
        bien &= comprobar('Esto se anota con tu espera. Empieza una cuando quieras.' in limpio(h.locator('.campo-nota[role=status]').last.inner_text()) and apoyo(p) == {}, 'sin espera ni antojos, «Más suave» no guarda nada y dice por qué')
        # 3b. Parar a los 2 min y medio: se anotan 2 min (se redondea hacia abajo), como «parada»
        boton(p, '15 min', h).click()
        boton(p, 'Empezar la espera', h).click()
        bien &= comprobar(apoyo(p)['espera']['minutos'] == 15 and tiempo_hoja(p) == ('15:00', 'quedan'), 'con 15 min elegidos, la espera es de 15 min')
        p.clock.run_for(150000)
        bien &= comprobar(tiempo_hoja(p) == ('12:30', 'quedan'), f'tras 150 s quedan 12:30 ({tiempo_hoja(p)})')
        boton(p, 'Parar la espera', h).click()
        a = apoyo(p)
        bien &= comprobar(a['espera'] is None and len(a['antojos']) == 1 and a['antojos'][0]['minutos'] == 2 and a['antojos'][0]['como'] == 'parada' and a['antojos'][0]['ts'] == T0, f'parar: 2 min, «parada», desde el inicio, y ya no hay espera: {a["antojos"]}')
        bien &= comprobar('Espera guardada en tu móvil: 2 min.' in limpio(h.inner_text()), 'dentro de la hoja dice «Espera guardada en tu móvil: 2 min.»')
        bien &= comprobar(tiempo_hoja(p) == ('15:00', 'de espera') and boton(p, 'Empezar la espera', h).is_visible(), 'la hoja vuelve a poder empezar otra espera')
        # 3c. «Dime cómo va» después de parar: se anota en ese antojo
        for clave, boton_texto, texto in [('suave', 'Más suave', 'Anotado en este dispositivo: va más suave.'), ('igual', 'Igual', 'Anotado en este dispositivo: sigue igual.'), ('fuerte', 'Más fuerte', 'Anotado en este dispositivo: va a más. Tus personas de confianza y la ayuda están en esta misma pantalla.')]:
            boton(p, boton_texto, h).click()
            bien &= comprobar(apoyo(p)['antojos'][0]['intensidad'] == clave and texto in limpio(h.locator('.campo-nota[role=status]').last.inner_text()), f'«{boton_texto}»: se guarda «{clave}» en el último antojo y lo dice')
        bien &= comprobar(len(apoyo(p)['antojos']) == 1, 'cambiar de intensidad no crea otro antojo')
        cerrar_hoja_arriba(p)
        bien &= comprobar(filas_antojos(p) == [('Hoy · 21:30 · 2 min', 'La paré antes de que terminara.')], f'«Mis antojos» en la pantalla: {filas_antojos(p)}')
        # 3d. Parar antes de 1 minuto
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, '5 min', h).click()
        t_ini = reloj_ms(p)
        boton(p, 'Empezar la espera', h).click()
        p.clock.run_for(30000)
        boton(p, 'Parar la espera', h).click()
        a = apoyo(p)
        bien &= comprobar(a['antojos'][0]['minutos'] == 0 and a['antojos'][0]['ts'] == t_ini and 'Espera guardada en tu móvil: menos de 1 min.' in limpio(h.inner_text()), f'parar a los 30 s: se guarda 0 min y se dice «menos de 1 min»: {a["antojos"][0]}')
        cerrar_hoja_arriba(p)
        bien &= comprobar(filas_antojos(p)[0] == ('Hoy · 21:32 · menos de 1 min', 'La paré antes de que terminara.'), f'en «Mis antojos»: {filas_antojos(p)[0]}')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    # Esperar otro rato: la espera terminó con la app cerrada (empezó 12 min antes y duraba 10)
    with navegador(base) as s:
        espera = {'inicio': T0 - 12 * MIN, 'fin': T0 - 2 * MIN, 'minutos': 10, 'habito': 'alcohol', 'intensidad': None, 'registrada': False}
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, rumbo={'alcohol': {'porque': '', 'planes': []}}, apoyo={'espera': espera}))
        p = abrir(s)
        a = apoyo(p)
        bien &= comprobar(len(a['antojos']) == 1 and a['antojos'][0]['minutos'] == 10 and a['antojos'][0]['como'] == 'fin' and a['antojos'][0]['ts'] == T0 - 12 * MIN, f'al abrir Apoyo, la espera que terminó con la app cerrada se anota sola: {a["antojos"]}')
        bien &= comprobar(filas_antojos(p) == [('Hoy · 21:18 · 10 min', 'Terminó el tiempo que elegí.')], f'«Mis antojos»: {filas_antojos(p)}')
        boton(p, 'Ver cómo va').click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Más fuerte', h).click()
        bien &= comprobar(apoyo(p)['antojos'][0]['intensidad'] == 'fuerte' and apoyo(p)['espera']['intensidad'] == 'fuerte', 'con la espera terminada, «Más fuerte» se anota en el antojo (y en la espera que sigue visible)')
        boton(p, 'Esperar otro rato', h).click()
        a = apoyo(p)
        bien &= comprobar(a['espera'] is None and len(a['antojos']) == 1 and a['antojos'][0]['intensidad'] == 'fuerte', '«Esperar otro rato»: se cierra la anterior y no se duplica')
        bien &= comprobar(boton(p, 'Empezar la espera', h).is_visible() and tiempo_hoja(p) == ('10:00', 'de espera'), 'se puede empezar otra')
        boton(p, 'Igual', h).click()
        bien &= comprobar(apoyo(p)['antojos'][0]['intensidad'] == 'igual', '«dime cómo va» sigue anotándose en el antojo que acaba de terminar')
        boton(p, 'Empezar la espera', h).click()
        bien &= comprobar(apoyo(p)['espera']['inicio'] == reloj_ms(p) and apoyo(p)['espera']['registrada'] is False, 'la nueva espera empieza ahora')
        # «dime cómo va» durante la espera: se guarda en la espera y pasa al antojo cuando termina (con la hoja abierta)
        boton(p, 'Más suave', h).click()
        bien &= comprobar(apoyo(p)['espera']['intensidad'] == 'suave' and apoyo(p)['antojos'][0]['intensidad'] == 'igual', 'durante la espera, «Más suave» se guarda en la espera y no toca el antojo anterior')
        p.clock.run_for(10 * MIN + 2000)
        a = apoyo(p)
        bien &= comprobar(len(a['antojos']) == 2 and a['antojos'][0]['intensidad'] == 'suave' and a['antojos'][0]['como'] == 'fin' and a['antojos'][0]['minutos'] == 10, f'al terminar con la hoja abierta, se anota «fin», 10 min y «suave»: {a["antojos"][0]}')
        bien &= comprobar(tiempo_hoja(p) == ('00:00', 'terminó'), f'la hoja dice «00:00 terminó» ({tiempo_hoja(p)})')
        cerrar_hoja_arriba(p)
        bien &= comprobar(len(apoyo(p)['antojos']) == 2 and apoyo(p)['espera'] is None, 'al cerrar, queda todo en «Mis antojos» y sin espera')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 4. «He bebido: registrarlo», plan, porqué y personas dentro de la hoja, hojas apiladas y el círculo
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, rumbo={'alcohol': {'porque': '', 'planes': []}}))
        p = abrir(s)
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, '5 min', h).click()
        boton(p, 'Empezar la espera', h).click()
        p.clock.run_for(61000)
        bien &= comprobar(boton(p, 'He bebido: registrarlo', h).count() == 1 and 'Es un dato, no una sentencia.' in limpio(h.inner_text()), 'el botón dice «He bebido: registrarlo» y «Es un dato, no una sentencia.»')
        t_reg = reloj_ms(p)
        boton(p, 'He bebido: registrarlo', h).click()
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1 && document.querySelector('dialog.hoja[open]').getAttribute('aria-label') !== 'Tengo un antojo ahora'")
        entradas = guardado(p, 'marea_entradas_v1') or []
        bien &= comprobar(len(entradas) == 1 and entradas[0]['ts'] == t_reg and entradas[0]['tipo'] == 'registro' and entradas[0]['origen'] == 'exacta' and entradas[0]['habito'] == 'alcohol', f'se guarda un registro de ahora, igual que «Registrar ahora»: {entradas}')
        a = apoyo(p)
        bien &= comprobar(a['espera'] is None and len(a['antojos']) == 1 and a['antojos'][0]['como'] == 'registro' and a['antojos'][0]['minutos'] == 1 and a['antojos'][0]['ts'] == T0, f'la espera queda como «registro», 1 min (61 s, hacia abajo): {a["antojos"]}')
        esperar_hoja(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 1 and limpio(hoja(p).locator('.hoja-titulo').inner_text()) == 'Registrado · 21:31' and 'Anotado ahora.' in limpio(hoja(p).inner_text()), f'se cierra la hoja del antojo y se abre la de ánimo: «{limpio(hoja(p).locator(".hoja-titulo").inner_text())}»')
        cerrar_hoja_arriba(p)
        bien &= comprobar(filas_antojos(p) == [('Hoy · 21:30 · 1 min', 'Después lo registré.')], f'«Mis antojos»: {filas_antojos(p)}')
        # sin espera: solo registra
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        boton(p, 'He bebido: registrarlo', hoja(p)).click()
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1 && document.querySelector('dialog.hoja[open]').getAttribute('aria-label') !== 'Tengo un antojo ahora'")
        bien &= comprobar(len(guardado(p, 'marea_entradas_v1')) == 2 and len(apoyo(p)['antojos']) == 1, 'sin espera en curso, «He bebido: registrarlo» solo registra: no inventa un antojo')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    for habito, texto in [('tabaco', 'He fumado: registrarlo'), ('juego', 'He apostado: registrarlo'), ('otro', 'He consumido: registrarlo')]:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(ajustes={'habito': habito, 'intencion': 'observar'}))
            p = abrir(s)
            boton(p, 'Empezar').click()
            esperar_hoja(p)
            bien &= comprobar(boton(p, texto, hoja(p)).count() == 1, f'con el hábito «{habito}», el botón dice «{texto}»')
            boton(p, '5 min', hoja(p)).click()
            boton(p, 'Empezar la espera', hoja(p)).click()
            bien &= comprobar(apoyo(p)['espera']['habito'] == habito, f'la espera se guarda con su hábito ({habito})')

    # Guardar falla (almacenamiento lleno): lo dice dentro de la hoja y no finge que sí
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, sin_guardar=True))
        p = abrir(s)
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Empezar la espera', h).click()
        bien &= comprobar('No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.' in limpio(h.locator('[role=alert]').first.inner_text()), 'empezar sin poder guardar: lo dice dentro de la hoja')
        bien &= comprobar(tiempo_hoja(p) == ('10:00', 'de espera') and boton(p, 'Empezar la espera', h).is_visible() and apoyo(p) == {}, 'y no finge que ha empezado: sigue «10:00 de espera» y no hay nada guardado')
        boton(p, 'He bebido: registrarlo', h).click()
        bien &= comprobar('No se ha podido guardar el registro.' in limpio(h.locator('[role=alert]').first.inner_text()) and p.locator('dialog.hoja[open]').count() == 1, '«He bebido: registrarlo» sin poder guardar: lo dice y la hoja sigue abierta')
        bien &= comprobar((guardado(p, 'marea_entradas_v1') or []) == [], 'no queda ningún registro')

    # Plan, porqué y personas dentro de la hoja
    PLANES3 = [{'id': 'pl1', 'cuando': 'son las 20:30', 'entonces': 'salgo a caminar 10 minutos', 'origen': 'propio'}, {'id': 'pl2', 'cuando': 'estoy en casa', 'entonces': 'bebo un vaso de agua', 'origen': 'propio'}, {'id': 'pl3', 'cuando': 'tengo prisa', 'entonces': 'respiro tres veces', 'origen': 'propio'}]
    with navegador(base) as s:
        rumbo = {'alcohol': {'porque': 'Quiero dormir mejor.', 'recordar': True, 'planes': PLANES3}}
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, rumbo=rumbo, apoyo={'personas': [ANA]}))
        p = abrir(s)
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        rotulos = [limpio(t.text_content()) for t in h.locator('h3.mini-etiqueta').all()]
        bien &= comprobar(rotulos == ['La ola', 'Una pausa para decidir', 'Mientras esperas', '¿Qué has probado?', 'Tu plan', 'Tu porqué', 'Alguien a quien escribir', 'Cuando quieras, dime cómo va'], f'las tarjetas de la hoja, en el orden de la maqueta: {rotulos}')
        lineas = [limpio(t.inner_text()) for t in h.locator('.antojo-plan-linea').all()]
        bien &= comprobar(lineas == ['Si son las 20:30, entonces salgo a caminar 10 minutos.', 'Si estoy en casa, entonces bebo un vaso de agua.'], f'«Tu plan» enseña solo los dos primeros: {lineas}')
        bien &= comprobar('Quiero dormir mejor.' in limpio(h.locator('.antojo-porque').inner_text()) and 'La app te lo recuerda porque lo activaste.' in limpio(h.inner_text()), '«Tu porqué» con el texto del usuario y por qué se muestra')
        msg = urllib.parse.quote(MENSAJES['a'], safe="-_.!~*'()")
        fila = h.locator('.antojo-personas .persona')
        bien &= comprobar(limpio(fila.locator('.persona-nombre').inner_text()) == 'Ana (ejemplo)', 'se ve a la persona de confianza')
        bien &= comprobar(fila.get_by_role('link', name='Llamar a Ana (ejemplo)').get_attribute('href') == 'tel:+34600112233', '«Llamar»: tel:+34600112233')
        bien &= comprobar(fila.get_by_role('link', name='Escribir a Ana (ejemplo)').get_attribute('href') == f'sms:+34600112233?body={msg}', f'«Escribir»: sms: con el mensaje ya escrito ({fila.get_by_role("link", name="Escribir a Ana (ejemplo)").get_attribute("href")})')
        bien &= comprobar(boton(p, 'Parar la espera', h).is_hidden(), 'ninguna espera en curso: no hay «Parar la espera»')
        # «Ver mis planes» lleva a Rumbo
        h.get_by_role('button', name='Ver mis planes', exact=True).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        p.wait_for_selector('.rumbo')
        bien &= comprobar(p.evaluate('location.hash') == '#rumbo' and p.locator('.rumbo h1').inner_text() == 'Rumbo', '«Ver mis planes» cierra la hoja y abre Rumbo')
        # La ola y el círculo, y hojas apiladas
        ir_a(p, 'apoyo')
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(h.locator('svg.ola').get_attribute('role') == 'img' and 'no mide ni promete nada' in limpio(h.inner_text()), 'la ola es un dibujo con texto alternativo y dice que no mide ni promete nada')
        bien &= comprobar(h.locator('.respira').count() == 0, 'el círculo no se muestra hasta que se pide')
        boton(p, 'Mostrar el círculo', h).click()
        bien &= comprobar(h.locator('.respira').is_visible() and h.locator('.respira').evaluate("e => [getComputedStyle(e).animationName, getComputedStyle(e).animationDuration]") == ['marea-respira', '10s'], 'el círculo respira con una animación de 10 s')
        p.emulate_media(reduced_motion='reduce')
        bien &= comprobar(h.locator('.respira').evaluate("e => [getComputedStyle(e).animationName, getComputedStyle(e).transform]") == ['none', 'matrix(0.8, 0, 0, 0.8, 0, 0)'], 'con el movimiento reducido, el círculo se queda quieto a 0,8')
        p.emulate_media(reduced_motion='no-preference')
        boton(p, 'Ocultar el círculo', h).click()
        bien &= comprobar(h.locator('.respira').count() == 0 and boton(p, 'Mostrar el círculo', h).is_visible(), '«Ocultar el círculo» lo quita')
        # Hojas apiladas: «Necesito ayuda ya» abre la ayuda encima; Escape cierra solo la de arriba
        boton(p, 'Necesito ayuda ya', h).click()
        esperar_hoja(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 2 and hoja(p).get_attribute('aria-label') == 'Ayuda profesional', '«Necesito ayuda ya» abre «Ayuda profesional» encima de la del antojo')
        cerrar_hoja_arriba(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 1 and hoja(p).get_attribute('aria-label') == 'Tengo un antojo ahora', 'Escape cierra solo la de arriba y la del antojo sigue')
        h.get_by_role('button', name='¿De qué ciencia sale esto?').click()
        esperar_hoja(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 2 and limpio(hoja(p).locator('.hoja-titulo').inner_text()) != '', 'la ciencia se abre encima, con su título')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    # Sin planes, sin porqué que recordar y sin personas
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, rumbo={'alcohol': {'porque': 'Quiero dormir mejor.', 'recordar': False, 'planes': []}}))
        p = abrir(s)
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        rotulos = [limpio(t.text_content()) for t in h.locator('h3.mini-etiqueta').all()]
        bien &= comprobar('Tu porqué' not in rotulos, 'con «Recordármelo» apagado, no sale «Tu porqué»')
        bien &= comprobar('Todavía no tienes ningún plan. Puedes crearlo con calma en Rumbo.' in limpio(h.inner_text()), 'sin planes: lo dice')
        h.get_by_role('button', name='Crear un plan', exact=True).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        p.wait_for_selector('.rumbo')
        bien &= comprobar(p.evaluate('location.hash') == '#rumbo', '«Crear un plan» lleva a Rumbo')
        ir_a(p, 'apoyo')
        boton(p, 'Empezar').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar('Todavía no has elegido a nadie. Puedes hacerlo ahora, con calma.' in limpio(h.inner_text()), 'sin personas: invita a elegir una, con calma')
        boton(p, 'Elegir persona', h).click()
        esperar_hoja(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 2 and hoja(p).get_attribute('aria-label') == 'Persona de confianza', '«Elegir persona» abre la hoja de la persona encima')
        hoja(p).locator('#persona-nombre').fill('Beatriz (ejemplo)')
        hoja(p).locator('#persona-tel').fill('611 22 33 44')
        boton(p, 'Guardar', hoja(p)).click()
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1")
        bien &= comprobar(limpio(h.locator('.antojo-personas .persona-nombre').inner_text()) == 'Beatriz (ejemplo)', 'al guardar, la hoja del antojo ya enseña a la persona nueva')
        bien &= comprobar(h.get_by_role('link', name='Llamar a Beatriz (ejemplo)').get_attribute('href') == 'tel:611223344', 'y su botón «Llamar» (sin prefijo, solo cifras)')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 5. «Mis antojos»: los 4 más recientes de este hábito, y cuántos más hay
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, apoyo={'antojos': ANTOJOS}))
        p = abrir(s)
        esperado = [
            ('Hoy · 21:00 · 10 min', 'Terminó el tiempo que elegí.'),
            ('Ayer · 22:10 · 4 min', 'La paré antes de que terminara.'),
            ('mar 24 nov · 23:00 · 7 min', 'Después lo registré.'),
            ('lun 23 nov · 19:00 · 15 min', 'Terminó el tiempo que elegí.'),
        ]
        bien &= comprobar(filas_antojos(p) == esperado, f'alcohol: los 4 más recientes, del más nuevo al más antiguo: {filas_antojos(p)}')
        bien &= comprobar('Y 2 más, guardados en tu móvil.' in limpio(tarjeta(p, 'Mis antojos').inner_text()), 'dice «Y 2 más, guardados en tu móvil.» (6 de alcohol, 4 a la vista; el de tabaco no cuenta)')
        bien &= comprobar('Todavía no hay ninguno guardado' not in limpio(tarjeta(p, 'Mis antojos').inner_text()), 'ya no sale «Todavía no hay ninguno guardado»')
        bien &= comprobar('sin puntos ni rachas' in limpio(tarjeta(p, 'Mis antojos').inner_text()), 'recuerda que es un espejo, sin puntos ni rachas')
        p.screenshot(path=str(CAPTURAS / '3_mis_antojos.png'))
        bien &= comprobar(len(apoyo(p)['antojos']) == 7, 'abrir la pantalla no borra ni cambia ningún antojo')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes={'habito': 'tabaco', 'intencion': 'observar'}, apoyo={'antojos': ANTOJOS}))
        p = abrir(s)
        bien &= comprobar(filas_antojos(p) == [('Ayer · 12:00 · 5 min', 'Terminó el tiempo que elegí.')] and p.locator('.apoyo .antojos-lista + p:not([hidden])').count() == 0, f'tabaco: solo el suyo, sin «Y … más»: {filas_antojos(p)}')
        bien &= comprobar(titulos(p) == ['Cuando llega un antojo', 'Mis antojos', 'Mis métodos', 'Personas de confianza', 'Resumen para compartir', 'Para familia y amigos', 'Ayuda profesional'], 'las mismas tarjetas con otro hábito')
        bien &= comprobar(boton(p, 'Leer la guía').count() == 0 and 'La guía se basa en fuentes sobre el alcohol. Para otros hábitos se añadirá cuando se compruebe en fuentes fiables.' in limpio(tarjeta(p, 'Para familia y amigos').inner_text()), 'con otro hábito no hay guía (se basa en fuentes sobre el alcohol) y lo dice, sin inventar una')
        bien &= comprobar('Para otros hábitos' not in limpio(tarjeta(p, 'Cuando llega un antojo').inner_text()), 'el texto del antojo no menciona el alcohol')

    # ======================================================================
    # 6. Personas de confianza, a mano (este Chrome no tiene el selector de contactos de Android)
    # ======================================================================
    def msg_url(texto):
        return urllib.parse.quote(texto, safe="-_.!~*'()")

    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, apoyo={'personas': [ANA]}))
        p = abrir(s)
        pers = tarjeta(p, 'Personas de confianza')
        bien &= comprobar(limpio(pers.locator('.persona-nombre').inner_text()) == 'Ana (ejemplo)' and ANA['mensaje'] in limpio(pers.locator('.persona-mensaje').inner_text()), 'la tarjeta de la persona: nombre y mensaje preparado')
        bien &= comprobar(pers.get_by_role('link', name='Llamar a Ana (ejemplo)').get_attribute('href') == 'tel:+34600112233' and pers.get_by_role('link', name='Llamar a Ana (ejemplo)').inner_text() == 'Llamar', '«Llamar»: un enlace tel: con solo cifras y el «+»')
        bien &= comprobar(pers.get_by_role('link', name='Escribir a Ana (ejemplo)').get_attribute('href') == f'sms:+34600112233?body={msg_url(MENSAJES["a"])}', '«Escribir»: un enlace sms: con el mensaje ya escrito')
        bien &= comprobar('Tienes 1 de 3.' in limpio(pers.inner_text()) and boton(p, 'Añadir otra persona').count() == 1, '«Tienes 1 de 3.» y «Añadir otra persona»')
        bien &= comprobar(pers.get_by_role('button', name='Cambiar persona o mensaje de Ana (ejemplo)', exact=True).inner_text() == 'Cambiar persona o mensaje', 'el enlace de cambiar lleva el nombre en su etiqueta y empieza con su texto visible')
        # Añadir a una segunda persona
        boton(p, 'Añadir otra persona').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Persona de confianza' and 'Persona 2 de 3' in limpio(h.text_content()), 'la hoja dice «Persona 2 de 3»')
        bien &= comprobar(limpio(h.locator('.persona-nombre').inner_text()) == 'Aún no has elegido a nadie.' and 'Escribe su nombre y su número.' in limpio(h.inner_text()), 'sin elegir a nadie, y sin selector de contactos: pide el nombre y el número')
        bien &= comprobar(h.locator('#persona-nombre').is_visible() and h.locator('#persona-tel').is_visible() and boton(p, 'Elegir de mis contactos', h).count() == 0, 'los campos a mano se ven y no hay botón de contactos')
        bien &= comprobar(h.locator('#persona-mensaje').input_value() == MENSAJES['a'] and limpio(h.locator('#persona-letras').inner_text()) == f'{len(MENSAJES["a"])} de 200 letras', 'el mensaje empieza con el primer ejemplo y su contador')
        bien &= comprobar(h.locator('#persona-nombre').get_attribute('maxlength') == '60' and h.locator('#persona-mensaje').get_attribute('maxlength') == '200', 'nombre de 60 letras como mucho y mensaje de 200')

        def error_hoja():
            return limpio(h.locator('[role=alert]').first.inner_text())

        boton(p, 'Guardar', h).click()
        bien &= comprobar(error_hoja() == 'Elige primero a una persona.' and len(apoyo(p)['personas']) == 1, 'Guardar sin nada: «Elige primero a una persona.» y no guarda')
        h.locator('#persona-nombre').fill('Beatriz (ejemplo)')
        bien &= comprobar(error_hoja() == '', 'al escribir, el error se quita')
        boton(p, 'Guardar', h).click()
        bien &= comprobar(error_hoja() == 'El teléfono no es válido: solo cifras, con «+» delante si lleva prefijo.', 'con nombre y sin teléfono: «El teléfono no es válido…»')
        h.locator('#persona-tel').fill('abc')
        boton(p, 'Guardar', h).click()
        bien &= comprobar(error_hoja().startswith('El teléfono no es válido') and h.locator('.persona-nombre').inner_text() == 'Beatriz (ejemplo)', 'letras en el teléfono: no vale')
        h.locator('#persona-tel').fill('12345')
        boton(p, 'Guardar', h).click()
        bien &= comprobar(error_hoja().startswith('El teléfono no es válido'), 'cinco cifras: no vale (hacen falta de 6 a 15)')
        h.locator('#persona-nombre').fill('')
        h.locator('#persona-tel').fill('611223344')
        boton(p, 'Guardar', h).click()
        bien &= comprobar(error_hoja() == 'Falta el nombre de la persona.', 'con teléfono y sin nombre: «Falta el nombre de la persona.»')
        bien &= comprobar(len(apoyo(p)['personas']) == 1, 'nada de lo anterior ha guardado a nadie')
        h.locator('#persona-nombre').fill('Beatriz (ejemplo)')
        h.locator('#persona-tel').fill('+34 611 22 33 44')
        bien &= comprobar('Teléfono: +34611223344.' in limpio(h.inner_text()), 'se ve el teléfono ya limpio: «Teléfono: +34611223344.»')
        boton(p, MENSAJES['b'], h).click()
        bien &= comprobar(h.locator('#persona-mensaje').input_value() == MENSAJES['b'] and limpio(h.locator('#persona-letras').inner_text()) == f'{len(MENSAJES["b"])} de 200 letras', 'elegir el segundo ejemplo rellena el mensaje')
        pulsadas = [h.get_by_role('button', name=MENSAJES[k], exact=True).get_attribute('aria-pressed') for k in 'abc']
        bien &= comprobar(pulsadas == ['false', 'true', 'false'], f'y marca solo ese ejemplo: {pulsadas}')
        h.locator('#persona-mensaje').fill('Ven a casa, por favor.')
        pulsadas = [h.get_by_role('button', name=MENSAJES[k], exact=True).get_attribute('aria-pressed') for k in 'abc']
        bien &= comprobar(limpio(h.locator('#persona-letras').inner_text()) == '22 de 200 letras' and pulsadas == ['false', 'false', 'false'], 'con palabras propias: «22 de 200 letras» y ningún ejemplo marcado')
        h.locator('#persona-mensaje').click()
        p.keyboard.press('Control+A')
        p.keyboard.insert_text('x' * 250)
        bien &= comprobar(len(h.locator('#persona-mensaje').input_value()) == 200 and limpio(h.locator('#persona-letras').inner_text()) == '200 de 200 letras', 'el mensaje no pasa de 200 letras')
        h.locator('#persona-mensaje').fill('Ven a casa, por favor.')
        p.screenshot(path=str(CAPTURAS / '4_persona_a_mano.png'))
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Persona de confianza guardada, solo en este dispositivo.', f'aviso al guardar: {texto}')
        personas = apoyo(p)['personas']
        bien &= comprobar(len(personas) == 2 and personas[0] == ANA and {k: personas[1][k] for k in ('nombre', 'telefono', 'mensaje')} == {'nombre': 'Beatriz (ejemplo)', 'telefono': '+34611223344', 'mensaje': 'Ven a casa, por favor.'} and personas[1]['id'] and personas[1]['id'] != 'p1', f'guardada la segunda, sin tocar a la primera: {personas}')
        bien &= comprobar(len(p.locator('.apoyo .personas-lista .persona').all()) == 2 and 'Tienes 2 de 3.' in limpio(pers.inner_text()), 'en la pantalla ya hay dos: «Tienes 2 de 3.»')
        bien &= comprobar(pers.get_by_role('link', name='Escribir a Beatriz (ejemplo)').get_attribute('href') == f'sms:+34611223344?body={msg_url("Ven a casa, por favor.")}', 'su «Escribir» lleva su mensaje (coma y espacios codificados)')
        # Una tercera: ya no cabe otra
        boton(p, 'Añadir otra persona').click()
        esperar_hoja(p)
        h = hoja(p)
        h.locator('#persona-nombre').fill('Carlos (ejemplo)')
        h.locator('#persona-tel').fill('622 33 44 55')
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        personas = apoyo(p)['personas']
        bien &= comprobar(len(personas) == 3 and personas[2]['telefono'] == '622334455' and personas[2]['mensaje'] == MENSAJES['a'], f'la tercera, sin prefijo y con el primer ejemplo por defecto: {personas[2]["telefono"]!r}')
        bien &= comprobar(boton(p, 'Añadir otra persona').count() == 0 and 'Tienes 3 de 3.' in limpio(pers.inner_text()), 'con tres, ya no hay «Añadir otra persona» y dice «Tienes 3 de 3.»')
        # Cambiar a la primera: se conserva su id y los campos vienen rellenos
        pers.get_by_role('button', name='Cambiar persona o mensaje de Ana (ejemplo)', exact=True).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar('Persona 1 de 3' in limpio(h.text_content()) and h.locator('#persona-nombre').input_value() == 'Ana (ejemplo)' and h.locator('#persona-tel').input_value() == '+34600112233' and h.locator('#persona-mensaje').input_value() == MENSAJES['a'], 'la hoja de Ana viene rellena (nombre, teléfono y mensaje)')
        bien &= comprobar(h.get_by_role('button', name=MENSAJES['a'], exact=True).get_attribute('aria-pressed') == 'true', 'y su mensaje coincide con el ejemplo 1, que sale marcado')
        h.locator('#persona-nombre').fill('Ana Cambiada')
        cerrar_hoja_arriba(p)
        bien &= comprobar(apoyo(p)['personas'][0]['nombre'] == 'Ana (ejemplo)', 'cerrar con Escape no guarda los cambios')
        pers.get_by_role('button', name='Cambiar persona o mensaje de Ana (ejemplo)', exact=True).click()
        esperar_hoja(p)
        h = hoja(p)
        h.locator('#persona-nombre').fill('Ana Cambiada')
        boton(p, MENSAJES['c'], h).click()
        boton(p, 'Cancelar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        bien &= comprobar(apoyo(p)['personas'][0]['nombre'] == 'Ana (ejemplo)' and apoyo(p)['personas'][0]['mensaje'] == MENSAJES['a'], '«Cancelar» tampoco guarda')
        pers.get_by_role('button', name='Cambiar persona o mensaje de Ana (ejemplo)', exact=True).click()
        esperar_hoja(p)
        h = hoja(p)
        h.locator('#persona-nombre').fill('Ana Cambiada')
        boton(p, MENSAJES['c'], h).click()
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        personas = apoyo(p)['personas']
        bien &= comprobar(personas[0]['id'] == 'p1' and personas[0]['nombre'] == 'Ana Cambiada' and personas[0]['mensaje'] == MENSAJES['c'] and len(personas) == 3, 'cambiar a Ana mantiene su id, su orden y no añade otra')
        # Quitar a la segunda
        pers.get_by_role('button', name='Cambiar persona o mensaje de Beatriz (ejemplo)', exact=True).click()
        esperar_hoja(p)
        h = hoja(p)
        h.get_by_role('button', name='Quitar persona: Beatriz (ejemplo)', exact=True).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        personas = apoyo(p)['personas']
        bien &= comprobar(texto == 'Persona quitada. Puedes elegir a otra cuando quieras.' and [x['nombre'] for x in personas] == ['Ana Cambiada', 'Carlos (ejemplo)'], f'quitar: aviso «{texto}» y quedan {[x["nombre"] for x in personas]}')
        bien &= comprobar('Tienes 2 de 3.' in limpio(pers.inner_text()) and boton(p, 'Añadir otra persona').count() == 1, 'vuelve a haber «Añadir otra persona»')
        bien &= comprobar(sin_desborde(p), 'nada se sale por los lados')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')
    # Sin poder guardar
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, sin_guardar=True))
        p = abrir(s)
        boton(p, 'Elegir persona').click()
        esperar_hoja(p)
        h = hoja(p)
        h.locator('#persona-nombre').fill('Beatriz (ejemplo)')
        h.locator('#persona-tel').fill('611223344')
        boton(p, 'Guardar', h).click()
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 1 and 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.' in limpio(h.locator('[role=alert]').first.inner_text()) and apoyo(p) == {}, 'guardar a una persona sin poder: lo dice dentro de la hoja, no la cierra y no finge que se guardó')

    # ======================================================================
    # 7. Personas con el selector de contactos (simulado: en un Android real, hay que probarlo)
    # ======================================================================
    def con_selector(js):
        return sembrar(ajustes=AJUSTES, contactos=js)

    with navegador(base) as s:
        s.contexto.add_init_script(con_selector("[{ name: ['Beatriz Pruebas'], tel: ['', '+34 611 22 33 44'] }]"))
        p = abrir(s)
        boton(p, 'Elegir persona').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(boton(p, 'Elegir de mis contactos', h).is_visible() and h.get_by_role('button', name='Escribir a mano', exact=True).is_visible() and h.locator('#persona-nombre').is_hidden(), 'con selector: «Elegir de mis contactos» y «Escribir a mano»; los campos, ocultos')
        bien &= comprobar('Se elige de tu lista de contactos.' in limpio(h.inner_text()), 'dice que se elige de la lista de contactos')
        boton(p, 'Elegir de mis contactos', h).click()
        p.wait_for_function("document.querySelector('dialog.hoja[open] .persona-nombre').textContent === 'Beatriz Pruebas'")
        bien &= comprobar(p.evaluate('window.__selector') == [['name', 'tel'], {'multiple': False}], f'la app pide solo nombre y teléfono, de un único contacto: {p.evaluate("window.__selector")}')
        bien &= comprobar('Teléfono: +34611223344.' in limpio(h.inner_text()) and h.locator('#persona-nombre').is_hidden(), 'se ve «Beatriz Pruebas» y su teléfono limpio (se salta el hueco vacío)')
        bien &= comprobar(boton(p, 'Elegir de mis contactos', h).count() == 1, 'el botón sigue por si quiere cambiar')
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        bien &= comprobar([{k: x[k] for k in ('nombre', 'telefono', 'mensaje')} for x in apoyo(p)['personas']] == [{'nombre': 'Beatriz Pruebas', 'telefono': '+34611223344', 'mensaje': MENSAJES['a']}], 'se guarda solo lo elegido: nombre, teléfono y mensaje')
        # Con una persona ya guardada, el botón dice «Elegir a otra persona»
        p.get_by_role('button', name='Cambiar persona o mensaje de Beatriz Pruebas', exact=True).click()
        esperar_hoja(p)
        bien &= comprobar(boton(p, 'Elegir a otra persona', hoja(p)).count() == 1, 'al cambiar a una persona, el botón dice «Elegir a otra persona»')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')
    CASOS = [
        ('lo cancela (lista vacía)', '[]', None, 'no cambia nada'),
        ('sin teléfono', "[{ name: ['Sin Teléfono'], tel: [] }]", 'Ese contacto no tiene un teléfono que se pueda usar. Elige otro o escribe el número a mano.', 'campos'),
        ('sin nombre', "[{ name: [], tel: ['600 111 222'] }]", 'Ese contacto no tiene nombre. Escríbelo a mano.', 'campos'),
        ('el selector falla', "(() => { throw new Error('no') })()", 'No se ha podido abrir tu lista de contactos. Escribe el nombre y el número a mano.', 'campos'),
        ('primer teléfono inválido', "[{ name: ['Dos Números'], tel: ['12', '600 111 222'] }]", None, 'tel 600111222'),
    ]
    for nombre, js, error, esperado in CASOS:
        with navegador(base) as s:
            s.contexto.add_init_script(con_selector(js))
            p = abrir(s)
            boton(p, 'Elegir persona').click()
            esperar_hoja(p)
            h = hoja(p)
            boton(p, 'Elegir de mis contactos', h).click()
            p.wait_for_timeout(300)
            msg = limpio(h.locator('[role=alert]').first.inner_text())
            if error:
                bien &= comprobar(msg == error and h.locator('#persona-nombre').is_visible(), f'selector, contacto {nombre}: «{msg}» y salen los campos a mano')
            else:
                bien &= comprobar(msg == '', f'selector, contacto {nombre}: sin error')
            if esperado == 'no cambia nada':
                bien &= comprobar(h.locator('.persona-nombre').inner_text() == 'Aún no has elegido a nadie.' and h.locator('#persona-nombre').is_hidden(), 'sigue sin elegir a nadie')
            elif esperado == 'tel 600111222':
                bien &= comprobar('Teléfono: 600111222.' in limpio(h.inner_text()) and h.locator('.persona-nombre').inner_text() == 'Dos Números', 'se queda con el primer teléfono que sirve')
            boton(p, 'Guardar', h).click()
            bien &= comprobar(len(apoyo(p).get('personas', [])) == (1 if esperado == 'tel 600111222' else 0), f'Guardar: {"guarda a la persona" if esperado == "tel 600111222" else "no guarda a nadie sin nombre y teléfono"}')
            bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 8. Resumen para compartir
    # ======================================================================
    def interruptores(h):
        return {k: h.get_by_role('switch', name=re.compile(f'^{t}')) for k, t in [('reg', 'Cuánto he registrado'), ('sen', 'Mis horas y días habituales'), ('rum', 'Mi límite y mi rumbo'), ('por', 'Mi porqué')]}

    def lineas_resumen(h):
        return [limpio(x.text_content()) for x in h.locator('.resumen-vista .resumen-linea').all()]

    def cuerpo_sms(enlace):
        """El texto que lleva un enlace sms: (ya decodificado)."""
        href = enlace.get_attribute('href')
        return urllib.parse.unquote(href.split('?body=', 1)[1]) if href else None

    AJUSTES_MODERAR = {'habito': 'alcohol', 'intencion': 'moderar', 'guinos': False}
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=AJUSTES_MODERAR, rumbo=RUMBO, apoyo={'personas': [ANA]}))
        p = abrir(s)
        boton(p, 'Preparar un resumen').click()
        esperar_hoja(p)
        h = hoja(p)
        sw = interruptores(h)
        bien &= comprobar(h.evaluate('e => e.scrollTop') == 0, 'la hoja se abre por arriba')
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Resumen para compartir', 'título «Resumen para compartir»')
        bien &= comprobar({k: v.get_attribute('aria-checked') for k, v in sw.items()} == {'reg': 'true', 'sen': 'false', 'rum': 'false', 'por': 'false'}, 'al empezar solo entra «Cuánto he registrado»')
        base_lineas = ['Resumen de Marea · 28 nov 2026', 'Hábito: Alcohol.', 'Últimas 4 semanas: 8 bebidas.', 'Anotado por mí en la app. No es un diagnóstico.']
        bien &= comprobar(lineas_resumen(h) == base_lineas, f'lo que saldrá (8 registros entre el 1 y el 28 de noviembre; el de octubre queda fuera): {lineas_resumen(h)}')
        envio = h.get_by_role('link', name='Enviar a Ana (ejemplo)', exact=True)
        bien &= comprobar(cuerpo_sms(envio) == '\n'.join(base_lineas) and envio.get_attribute('href').startswith('sms:+34600112233?body='), 'el enlace «Enviar a Ana» lleva exactamente el texto que se ve')
        bien &= comprobar(envio.get_attribute('aria-disabled') is None, 'y está activo')
        # Cada parte, y que se guarde
        sw['sen'].click()
        bien &= comprobar('Suelo registrar sobre todo de 20 a 21 h y en viernes.' in lineas_resumen(h), 'horas y días: «de 20 a 21 h» (20 h: 5 registros, 21 h: 4 de 5 → ≥ 75 %) y «en viernes» (8 de 9)')
        bien &= comprobar(apoyo(p)['resumen'] == {'reg': True, 'sen': True, 'rum': False, 'por': False}, f'se guarda qué entra: {apoyo(p).get("resumen")}')
        sw['rum'].click()
        bien &= comprobar('Mi intención: Moderar. Mi límite semanal: 7 bebidas.' in lineas_resumen(h), 'rumbo: intención y límite semanal')
        sw['por'].click()
        bien &= comprobar('Mi porqué: Quiero dormir mejor.' in lineas_resumen(h), 'porqué, con las palabras del usuario')
        todo = ['Resumen de Marea · 28 nov 2026', 'Hábito: Alcohol.', 'Últimas 4 semanas: 8 bebidas.', 'Suelo registrar sobre todo de 20 a 21 h y en viernes.', 'Mi intención: Moderar. Mi límite semanal: 7 bebidas.', 'Mi porqué: Quiero dormir mejor.', 'Anotado por mí en la app. No es un diagnóstico.']
        bien &= comprobar(lineas_resumen(h) == todo and cuerpo_sms(envio) == '\n'.join(todo), 'con todo marcado, el texto y el enlace coinciden línea a línea')
        p.screenshot(path=str(CAPTURAS / '5_resumen.png'))
        cerrar_hoja_arriba(p)
        boton(p, 'Preparar un resumen').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar({k: v.get_attribute('aria-checked') for k, v in interruptores(h).items()} == {'reg': 'true', 'sen': 'true', 'rum': 'true', 'por': 'true'}, 'al volver a abrirlo, las cuatro siguen marcadas')
        # Nada marcado: no se puede enviar y lo dice dentro de la hoja
        sw = interruptores(h)
        for k in ('reg', 'sen', 'rum', 'por'):
            sw[k].click()
        bien &= comprobar(lineas_resumen(h) == ['Resumen de Marea · 28 nov 2026', 'Hábito: Alcohol.', 'Anotado por mí en la app. No es un diagnóstico.'], 'sin nada marcado, solo la cabecera, el hábito y el pie')
        envio = h.get_by_role('link', name='Enviar a Ana (ejemplo)', exact=True)
        bien &= comprobar(envio.get_attribute('aria-disabled') == 'true' and envio.get_attribute('href') is None, '«Enviar a Ana» queda desactivado y sin enlace')
        envio.click(force=True)
        bien &= comprobar(limpio(h.locator('.envio [role=alert]').inner_text()) == 'Elige al menos una cosa para incluir.', 'y al pulsarlo dice «Elige al menos una cosa para incluir.»')
        sw['reg'].click()
        bien &= comprobar(envio.get_attribute('aria-disabled') is None and envio.get_attribute('href') is not None and limpio(h.locator('.envio [role=alert]').inner_text()) == '', 'al marcar algo vuelve a poder enviarse y el aviso se quita')
        bien &= comprobar(hoja_sin_desborde(p), 'la hoja no se sale por los lados')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')
    # Con intención «Observar»: el límite es opcional; solo entra si el usuario lo activó
    RESUMEN_RUMBO = {'reg': False, 'sen': False, 'rum': True, 'por': False}
    for activo, esperada in [(True, 'Mi intención: Observar. Mi límite semanal: 7 bebidas.'), (False, 'Mi intención: Observar.')]:
        with navegador(base) as s:
            rumbo = {'alcohol': {**RUMBO['alcohol'], 'limiteActivo': activo}}
            s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=AJUSTES, rumbo=rumbo, apoyo={'personas': [ANA], 'resumen': RESUMEN_RUMBO}))
            p = abrir(s)
            boton(p, 'Preparar un resumen').click()
            esperar_hoja(p)
            bien &= comprobar(lineas_resumen(hoja(p))[2:3] == [esperada], f'«Observar» con el límite opcional {"activado" if activo else "sin activar"}: {lineas_resumen(hoja(p))[2:3]}')
            bien &= comprobar({k: v.get_attribute('aria-checked') for k, v in interruptores(hoja(p)).items()} == {'reg': 'false', 'sen': 'false', 'rum': 'true', 'por': 'false'}, 'lo guardado antes se respeta al abrir')
    # Periodos: lo estimado por la app y lo que el usuario marcó con su cifra, aparte y distintos
    REG_EST = [registro(ms(2026, m, d, h)) for (m, d) in ((10, 30), (11, 6), (11, 13), (11, 20)) for h in (20, 21)]
    HUECO = {'id': 'h1', 'tipo': 'hueco', 'habito': 'alcohol', 'ts': ms(2026, 11, 27, 22), 'desde': ms(2026, 11, 27, 19), 'hasta': ms(2026, 11, 27, 22), 'cantidad': None}
    PERIODO = {'id': 'pe1', 'tipo': 'periodo', 'habito': 'alcohol', 'ts': ms(2026, 11, 12, 23), 'desde': ms(2026, 11, 12, 18), 'hasta': ms(2026, 11, 12, 23), 'cantidad': 3}
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REG_EST + [HUECO, PERIODO], ajustes=AJUSTES, apoyo={'personas': [ANA]}))
        p = abrir(s)
        boton(p, 'Preparar un resumen').click()
        esperar_hoja(p)
        h = hoja(p)
        # Hecho a mano: registrados en la ventana (1–28 nov): 6 (viernes 6, 13 y 20, a 2). Hueco del viernes 27 de 19:00 a 22:00: 4 semanas comparables (30 oct, 6, 13 y 20 nov),
        # cada una con 2 → mediana 2 → ≈2 estimadas. Total 6 + 2 = 8. El periodo con cifra propia (3) no suma.
        esperadas = [
            'Resumen de Marea · 28 nov 2026', 'Hábito: Alcohol.', 'Últimas 4 semanas: 8 bebidas.',
            'De ellas, ≈2 bebidas estimadas por la app. Las cifras estimadas se marcan siempre.',
            'Además, marqué 1 periodo con mi propia cifra (3). No suma a estas cuentas.',
            'Anotado por mí en la app. No es un diagnóstico.',
        ]
        bien &= comprobar(lineas_resumen(h) == esperadas, f'lo registrado (6) + lo estimado por la app (≈2) = 8; la cifra propia (3) aparte: {lineas_resumen(h)}')
        estilos = h.locator('.resumen-linea').evaluate_all("els => els.map(e => [e.className, getComputedStyle(e).borderLeftStyle])")
        bien &= comprobar(estilos[3] == ['resumen-linea estimada', 'dashed'] and estilos[4] == ['resumen-linea tuya', 'dotted'] and estilos[2][1] == 'none', f'lo estimado por la app (raya discontinua) y lo marcado por el usuario (punteada) se ven distintos, y no solo por el color: {estilos}')
        bien &= comprobar(cuerpo_sms(h.get_by_role('link', name='Enviar a Ana (ejemplo)', exact=True)) == '\n'.join(esperadas), 'y el texto enviado conserva el «estimadas por la app»')
    # Primer dato reciente: no se presenta como «4 semanas» lo que son pocos días
    with navegador(base) as s:
        reciente = [registro(ms(2026, 11, 24, 20)), registro(ms(2026, 11, 26, 21))]
        s.contexto.add_init_script(sembrar(entradas=reciente, ajustes=AJUSTES, apoyo={'personas': [ANA]}))
        p = abrir(s)
        boton(p, 'Preparar un resumen').click()
        esperar_hoja(p)
        bien &= comprobar('Desde mi primer dato (mar 24 nov): 2 bebidas.' in lineas_resumen(hoja(p)), f'con el primer dato el martes 24 de noviembre: «Desde mi primer dato (mar 24 nov)…», no «4 semanas»: {lineas_resumen(hoja(p))}')
        interruptores(hoja(p))['sen'].click()
        bien &= comprobar(any(x.startswith('Todavía hay pocos datos para hablar de mis horas y días habituales') for x in lineas_resumen(hoja(p))), 'con menos de 7 días de datos no afirma horas ni días')
    # Sin registros
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, rumbo=RUMBO, apoyo={'personas': [ANA]}))
        p = abrir(s)
        boton(p, 'Preparar un resumen').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar('Todavía no hay registros que resumir.' in lineas_resumen(h) and not any('0 bebidas' in x for x in lineas_resumen(h)), 'sin registros: «Todavía no hay registros que resumir.» y no dice «0 bebidas»')
        envio = h.get_by_role('link', name='Enviar a Ana (ejemplo)', exact=True)
        bien &= comprobar(envio.get_attribute('aria-disabled') == 'true' and envio.get_attribute('href') is None, 'no se puede enviar')
        envio.click(force=True)
        bien &= comprobar(limpio(h.locator('.envio [role=alert]').inner_text()) == 'Todavía no hay registros que resumir.', 'y al pulsarlo lo explica')
    # Sin personas de confianza
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=AJUSTES))
        p = abrir(s)
        boton(p, 'Preparar un resumen').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar('Todavía no has elegido a ninguna persona de confianza. El resumen solo se puede enviar a ellas.' in limpio(h.inner_text()) and h.get_by_role('link', name=re.compile('^Enviar a')).count() == 0, 'sin personas: no hay a quién enviarlo y lo dice')
        boton(p, 'Elegir persona', h).click()
        esperar_hoja(p)
        hoja(p).locator('#persona-nombre').fill('Beatriz (ejemplo)')
        hoja(p).locator('#persona-tel').fill('611223344')
        boton(p, 'Guardar', hoja(p)).click()
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1")
        enlace = h.get_by_role('link', name='Enviar a Beatriz (ejemplo)', exact=True)
        bien &= comprobar(enlace.count() == 1 and enlace.get_attribute('href').startswith('sms:611223344?body='), 'al elegir a una persona, aparece su «Enviar a …» en el resumen, sin cerrarlo')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')
    # Otro hábito: el resumen habla de ese hábito
    with navegador(base) as s:
        regs = [registro(ms(2026, 11, d, 12), habito='tabaco') for d in (20, 21, 22)] + [registro(ms(2026, 11, d, 20)) for d in (23, 24)]
        s.contexto.add_init_script(sembrar(entradas=regs, ajustes={'habito': 'tabaco', 'intencion': 'observar'}, apoyo={'personas': [ANA]}))
        p = abrir(s)
        boton(p, 'Preparar un resumen').click()
        esperar_hoja(p)
        bien &= comprobar('Hábito: Tabaco o vapeo.' in lineas_resumen(hoja(p)) and 'Desde mi primer dato (vie 20 nov): 3 cigarrillos.' in lineas_resumen(hoja(p)), f'con tabaco, solo cuenta los de tabaco (3, no los 2 de alcohol): {lineas_resumen(hoja(p))}')

    # ======================================================================
    # 9. Guía para familia y amigos, y Ayuda profesional
    # ======================================================================
    def cuerpo_sms(enlace):
        href = enlace.get_attribute('href')
        return urllib.parse.unquote(href.split('?body=', 1)[1]) if href else None

    TITULOS_GUIA = ['Elige el momento', 'Prepárate', 'Habla sin juzgar ni acorralar', 'Ve a los hechos', 'Ofrece opciones y dale tiempo', 'Mira también por ti', 'Si hay peligro, no esperes', 'Sobre esta app']
    with navegador(base) as s:
        rumbo = {'alcohol': {'porque': 'Quiero dormir mejor.', 'recordar': True, 'limite': 7, 'planes': []}}
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=AJUSTES, rumbo=rumbo, apoyo={'personas': [ANA]}))
        p = abrir(s)
        boton(p, 'Leer la guía').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(h.evaluate('e => e.scrollTop') == 0, 'la guía se abre por arriba (el primer botón está abajo del todo)')
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Cómo acompañar a alguien' and 'Consejos generales, sin culpas.' in limpio(h.locator('.hoja-sub').inner_text()), 'título «Cómo acompañar a alguien»')
        bien &= comprobar([limpio(x.text_content()) for x in h.locator('ol.guia-lista .guia-titulo').all()] == TITULOS_GUIA, 'ocho puntos, en orden')
        bien &= comprobar('112' in limpio(h.locator('ol.guia-lista li').nth(6).text_content()) and '024' in limpio(h.locator('ol.guia-lista li').nth(6).text_content()), 'el séptimo manda al 112 y al 024')
        bien &= comprobar('NIAAA' in limpio(h.text_content()) and 'No sustituye a un profesional' in limpio(h.text_content()), 'dice de dónde sale (NIAAA) y que no sustituye a un profesional')
        enviado = cuerpo_sms(h.get_by_role('link', name='Enviar a Ana (ejemplo)', exact=True))
        puntos = [f'{i + 1}. {limpio(li.locator(".guia-titulo").text_content())}. {limpio(li.locator("p").text_content())}' for i, li in enumerate(h.locator('ol.guia-lista li').all())]
        esperado = '\n'.join([limpio(h.locator('.hoja-titulo').text_content()), limpio(h.locator('.hoja-sub').text_content()), *puntos, limpio(h.locator('.campo-nota').first.text_content())])
        bien &= comprobar(enviado == esperado, 'lo que se envía es exactamente la guía que se lee')
        bien &= comprobar(not any(x in enviado for x in ('Ana', '600112233', 'dormir mejor', '7 bebidas', 'registro')), 'y no lleva ningún dato del usuario (nombre, teléfono, porqué, límite ni registros)')
        h.get_by_role('button', name='¿De qué ciencia sale esto?').click()
        esperar_hoja(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 2 and 'NIAAA' in limpio(hoja(p).text_content()), 'la ciencia de la guía se abre encima y nombra al NIAAA')
        cerrar_hoja_arriba(p)
        bien &= comprobar(hoja_sin_desborde(p), 'la hoja no se sale por los lados')
        boton(p, 'Cerrar', hoja(p)).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES))
        p = abrir(s)
        boton(p, 'Leer la guía').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar('Todavía no has elegido a ninguna persona de confianza. La guía solo se puede enviar a ellas.' in limpio(h.inner_text()) and h.get_by_role('link', name=re.compile('^Enviar a')).count() == 0, 'sin personas, la guía no se puede enviar y lo dice')

    ATRAS_FUENTES = re.compile(r'^Fuente')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES))
        p = abrir(s)
        boton(p, 'Ver recursos').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(h.evaluate('e => e.scrollTop') == 0 and h.get_attribute('aria-label') == 'Ayuda profesional', 'la ayuda se abre por arriba')
        bien &= comprobar(limpio(h.locator('.insignia-verde').inner_text()) == 'Datos comprobados en sus fuentes · 26 nov 2026', f'dice cuándo se comprobaron: {limpio(h.locator(".insignia-verde").inner_text())}')
        bloques = [limpio(x.text_content()) for x in h.locator('.ayuda-bloque > h3').all()]
        bien &= comprobar(bloques == ['Si es urgente', 'Para empezar un tratamiento', 'En tu comunidad', 'Apoyo entre iguales', 'Para hablar con alguien', 'Casos graves'], f'los bloques, en orden: {bloques}')
        tels = h.locator('a[href^="tel:"]').evaluate_all('els => els.map(e => e.getAttribute("href"))')
        bien &= comprobar(tels == ['tel:112', 'tel:024', 'tel:717003717'], f'los teléfonos son enlaces tel: con solo cifras (112, 024, Esperanza): {tels}')
        webs = h.locator('a[target="_blank"]').evaluate_all('els => els.map(e => [e.getAttribute("href"), e.getAttribute("rel")])')
        bien &= comprobar([w[0] for w in webs] == ['http://www.alcoholicos-anonimos.org', 'https://www.al-anonespana.org'] and all('noopener' in w[1] and 'noreferrer' in w[1] for w in webs), f'las webs se abren en otra pestaña, sin pasar datos (noopener noreferrer): {webs}')
        datos = h.locator('.ayuda-dato')
        n = datos.count()
        sin_fuente = [limpio(datos.nth(i).locator('.ayuda-titulo').text_content()) for i in range(n) if not ATRAS_FUENTES.match(limpio(datos.nth(i).locator('.ayuda-fuente').text_content() if datos.nth(i).locator('.ayuda-fuente').count() else ''))]
        bien &= comprobar(n == 6 and sin_fuente == [], f'los {n} datos de ayuda llevan su fuente a la vista (sin fuente: {sin_fuente})')
        avisos = [limpio(x.text_content()) for x in h.locator('.ayuda-aviso').all()]
        bien &= comprobar(avisos == ['Una sola fuente', 'Una sola fuente', 'Horario sin comprobar'], f'lo que tiene una sola fuente o no se comprobó del todo, lo dice: {avisos}')
        etiquetas = h.locator('a.pildora').evaluate_all('els => els.map(e => [e.textContent.trim(), e.getAttribute("aria-label")])')
        bien &= comprobar(all(e[1].startswith(e[0]) for e in etiquetas), f'cada enlace lleva su etiqueta empezando por el texto visible: {etiquetas}')
        bien &= comprobar('Elige tu comunidad para ver sus recursos.' in limpio(h.text_content()) and all(b.get_attribute('aria-pressed') == 'false' for b in h.locator('.ayuda-bloque .ficha').all()), 'sin comunidad elegida: lo dice y ningún botón está marcado')
        graves = limpio(h.locator('#ayuda-graves').locator('xpath=..').text_content())
        bien &= comprobar('convulsiones o delirium tremens' in graves and '112' in graves, '«Casos graves» (solo alcohol): abstinencia, apoyo médico y 112')
        h.get_by_role('button', name='¿De dónde sale este aviso?').click()
        esperar_hoja(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 2, 'la ficha del aviso se abre encima')
        cerrar_hoja_arriba(p)
        # La comunidad: se pregunta una vez y se guarda en los ajustes
        boton(p, 'Euskadi', h).click()
        aj = guardado(p, 'marea_ajustes_v1')
        bien &= comprobar(aj.get('comunidad') == 'euskadi' and boton(p, 'Euskadi', h).get_attribute('aria-pressed') == 'true', f'«Euskadi»: se guarda en los ajustes y queda marcado ({aj.get("comunidad")})')
        tels = h.locator('a[href^="tel:"]').evaluate_all('els => els.map(e => e.getAttribute("href"))')
        webs = h.locator('a[target="_blank"]').evaluate_all('els => els.map(e => e.getAttribute("href"))')
        bien &= comprobar(tels == ['tel:112', 'tel:024', 'tel:900203050', 'tel:717003717'], f'con Euskadi sale el Consejo Sanitario de Osakidetza (900 20 30 50); el teléfono de dejar de fumar no, porque el hábito es alcohol: {tels}')
        bien &= comprobar('http://www.euskadi.eus/informacion/recursos-de-adicciones-y-drogodependencias/web01-a2adik/es/' in webs and 'Enlace sin comprobar' in [limpio(x.text_content()) for x in h.locator('.ayuda-aviso').all()], 'y el enlace del Gobierno Vasco, marcado «Enlace sin comprobar»')
        datos = h.locator('.ayuda-dato')
        n = datos.count()
        sin_fuente = [i for i in range(n) if not datos.nth(i).locator('.ayuda-fuente').count()]
        bien &= comprobar(n == 8 and sin_fuente == [], f'con Euskadi, los {n} datos siguen llevando su fuente')
        boton(p, 'Otra comunidad', h).click()
        bien &= comprobar('Los recursos de tu comunidad se añadirán cuando se comprueben en fuentes oficiales.' in limpio(h.text_content()) and h.locator('a[href^="tel:"]').count() == 3 and guardado(p, 'marea_ajustes_v1')['comunidad'] == 'otra', '«Otra comunidad»: dice que se añadirán cuando se comprueben y no inventa nada')
        boton(p, 'Prefiero no decirlo', h).click()
        bien &= comprobar('Has elegido no decirlo' in limpio(h.text_content()) and guardado(p, 'marea_ajustes_v1')['comunidad'] == 'ninguna', '«Prefiero no decirlo»: se respeta')
        boton(p, 'Euskadi', h).click()
        cerrar_hoja_arriba(p)
        boton(p, 'Ver recursos').click()
        esperar_hoja(p)
        bien &= comprobar(boton(p, 'Euskadi', hoja(p)).get_attribute('aria-pressed') == 'true' and hoja(p).locator('a[href="tel:900203050"]').count() == 1, 'al volver a abrir la ayuda, la comunidad sigue elegida')
        p.screenshot(path=str(CAPTURAS / '6_ayuda_euskadi.png'))
        bien &= comprobar(hoja_sin_desborde(p), 'la hoja no se sale por los lados')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')
    # Con otro hábito
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes={'habito': 'tabaco', 'intencion': 'observar', 'comunidad': 'euskadi'}))
        p = abrir(s)
        boton(p, 'Ver recursos').click()
        esperar_hoja(p)
        h = hoja(p)
        bloques = [limpio(x.text_content()) for x in h.locator('.ayuda-bloque > h3').all()]
        bien &= comprobar(bloques == ['Si es urgente', 'Para empezar un tratamiento', 'En tu comunidad', 'Apoyo entre iguales', 'Para hablar con alguien'], f'con tabaco no hay «Casos graves» (es de alcohol): {bloques}')
        bien &= comprobar('Los grupos de apoyo mutuo para este hábito se añadirán cuando se comprueben en fuentes oficiales.' in limpio(h.text_content()) and h.locator('a[target="_blank"]').count() == 1, 'ni grupos de alcohólicos: dice que se añadirán cuando se comprueben (solo queda el enlace del Gobierno Vasco)')
        bien &= comprobar(h.locator('a[href="tel:944007573"]').count() == 1 and 'Una sola fuente' in [limpio(x.text_content()) for x in h.locator('.ayuda-aviso').all()], 'con Euskadi y tabaco, sale el teléfono de ayuda para dejar de fumar, marcado «Una sola fuente»')
        bien &= comprobar(boton(p, 'Euskadi', h).get_attribute('aria-pressed') == 'true', 'la comunidad guardada en los ajustes sale marcada')
    # Sin poder guardar la comunidad
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=AJUSTES, sin_guardar=True))
        p = abrir(s)
        boton(p, 'Ver recursos').click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Euskadi', h).click()
        bien &= comprobar('No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.' in limpio(h.locator('[role=alert]').first.inner_text()) and boton(p, 'Euskadi', h).get_attribute('aria-pressed') == 'false', 'sin poder guardar la comunidad: lo dice y no la deja marcada')

    # ======================================================================
    # 10. Pantallas pequeñas, letra «Muy grande» y tamaño de los toques
    # ======================================================================
    BEATRIZ = {'id': 'p2', 'nombre': 'Beatriz (ejemplo)', 'telefono': '+34611223344', 'mensaje': MENSAJES['b']}
    NOMBRE_LARGO = 'Carlos (ejemplo) con un nombre bastante largo para ver cómo se parte'  # 69 letras: la app lo lee recortado a 60
    CARLOS = {'id': 'p3', 'nombre': NOMBRE_LARGO, 'telefono': '622334455', 'mensaje': MENSAJES['c']}
    ESPERA = {'inicio': T0 - 2 * MIN, 'fin': T0 + 8 * MIN, 'minutos': 10, 'habito': 'alcohol', 'intensidad': None, 'registrada': False}
    LLENO = dict(entradas=REGISTROS, ajustes={'habito': 'alcohol', 'intencion': 'moderar', 'guinos': False}, rumbo=RUMBO, apoyo={'personas': [ANA, BEATRIZ, CARLOS], 'antojos': ANTOJOS, 'espera': ESPERA})
    for ancho, alto, escala_letra in [(320, 568, None), (390, 844, '1.3'), (320, 568, '1.3')]:
        etiqueta = f'{ancho}×{alto}' + (f' con letra ×{escala_letra}' if escala_letra else '')
        with navegador(base, ancho, alto) as s:
            s.contexto.add_init_script(sembrar(**LLENO))
            p = abrir(s)
            if escala_letra:
                p.evaluate(f"document.documentElement.style.setProperty('--ts', '{escala_letra}')")
            p.wait_for_timeout(200)
            bien &= comprobar(sin_desborde(p) and texto_chip(p) == 'Espera en curso · 08:00', f'{etiqueta}: la pantalla no se sale por los lados ({texto_chip(p)})')
            if ancho == 320 and not escala_letra:
                p.screenshot(path=str(CAPTURAS / '7_apoyo_320.png'))
            alto_toques = p.evaluate("""() => {
                const medir = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().height));
                return { pildoras: medir('.apoyo a.pildora'), botones: medir('.apoyo button.pildora, .apoyo button.boton'), chip: medir('.apoyo .chip-espera') };
            }""")
            bien &= comprobar(all(x >= 44 for x in alto_toques['pildoras'] + alto_toques['botones'] + alto_toques['chip']) and alto_toques['pildoras'], f'{etiqueta}: «Llamar», «Escribir», los botones y la etiqueta miden al menos 44 px de alto: {alto_toques}')
            for rotulo, abrir_hoja in [
                ('antojo (con una espera en curso)', lambda: chip(p).click()),
                ('persona', lambda: p.get_by_role('button', name='Cambiar persona o mensaje de ' + NOMBRE_LARGO[:60], exact=True).click()),
                ('resumen', lambda: boton(p, 'Preparar un resumen').click()),
                ('guía', lambda: boton(p, 'Leer la guía').click()),
                ('ayuda', lambda: boton(p, 'Ver recursos').click()),
            ]:
                abrir_hoja()
                esperar_hoja(p)
                bien &= comprobar(hoja_sin_desborde(p), f'{etiqueta}: la hoja de {rotulo} no se sale por los lados')
                if rotulo == 'antojo (con una espera en curso)':
                    texto = tiempo_hoja(p)
                    bien &= comprobar(texto == ('08:00', 'quedan'), f'{etiqueta}: el anillo marca los 8 min que quedan ({texto})')
                    anillo = p.evaluate("(() => { const d = document.querySelector('dialog.hoja[open]'); const a = d.querySelector('.anillo').getBoundingClientRect(); const c = d.querySelector('.anillo-centro').getBoundingClientRect(); return [Math.round(a.width), Math.round(c.width), d.querySelector('.anillo-tiempo').scrollWidth <= d.querySelector('.anillo-tiempo').clientWidth + 1]; })()")
                    bien &= comprobar(anillo[2] and anillo[1] <= anillo[0] + 2, f'{etiqueta}: la cifra cabe dentro del anillo ({anillo})')
                    if ancho == 320 and escala_letra:
                        p.screenshot(path=str(CAPTURAS / '8_antojo_320_grande.png'))
                if rotulo == 'persona':
                    bien &= comprobar(limpio(hoja(p).locator('#persona-nombre').input_value()).startswith('Carlos (ejemplo)'), f'{etiqueta}: se ve el nombre largo en su campo')
                cerrar_hoja_arriba(p)
            bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'{etiqueta}: sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

print('\nRESULTADO:', 'TODO BIEN' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
