"""Prueba del chequeo de la mañana en un Chrome real con pantalla de móvil: la tarjeta de Hoy (cuándo sale y cuándo no), la hoja con sus dos preguntas (elegir, quitar
la elección, guardar con una, con dos o con ninguna respuesta), «Ahora no» en la tarjeta y en la hoja, a dónde va el foco, el fallo de guardado, la tarjeta de Espejo,
valores raros guardados, Guiños (la hoja no lleva ninguno aunque estén encendidos) y tamaños de pantalla.
Datos inventados y hora controlada: domingo 29 de noviembre de 2026, 08:30 en Madrid (la hora de la página está parada y solo avanza si la prueba la mueve).
Todas las cuentas están hechas a mano (ver más abajo).
Uso: python3 tools/probar_chequeo.py [carpeta_para_capturas]
Esto NO es un Android real: el tamaño de letra del sistema y un lector de pantalla de verdad hay que probarlos en el móvil."""
import datetime
import json
import os
import pathlib
import re
import sys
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


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_chequeo')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
UN_SEGUNDO = datetime.timedelta(seconds=1)
SERIE = {'habito': 'alcohol', 'intencion': 'observar'}
ON = {**SERIE, 'chequeo': True}
DIA = '2026-11-29'

SUB = 'Dos preguntas, sin prisa. Solo para ti. Lo que no quieras contestar, déjalo en blanco.'
NOTA = 'Se guarda solo en este móvil. No es un test ni un diagnóstico.'
TEXTO_HOY = 'Dos preguntas rápidas: cómo has dormido y cómo te levantas.'
TEXTO_ESPEJO = 'Con unas semanas de chequeos, Espejo podrá ponerlos junto a tus horas y tus días. Hasta entonces, solo se guardan.'
AVISO_AHORA_NO = 'Vale. Hoy no vuelve a aparecer.'
AVISO_SIN_ELEGIR = 'No has elegido nada. Puedes hacerlo otro día.'
AVISO_GUARDADO = 'Chequeo guardado, solo en este móvil.'
NO_SE_PUDO_GUARDAR_AJUSTE = 'No se ha podido guardar el cambio. Revisa que el navegador deje a la app guardar datos.'
NO_SE_PUDO_GUARDAR_CHEQUEO = 'No se ha podido guardar el chequeo. Revisa que el navegador deje a la app guardar datos.'
CLAVE = 'marea_chequeos_v1'


def cuando(d, h, m=0, s=0):
    return datetime.datetime(2026, 11, d, h, m, s, tzinfo=MADRID)


def ms(a, m, d, h=0, mi=0):
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


AHORA = cuando(29, 8, 30)


def reg(i, ts, habito='alcohol'):
    return {'id': f'r{i}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


# Cinco registros en los últimos días, para que Espejo no esté vacío.
REGISTROS = [reg(i, ms(2026, 11, 24 + i // 2, 20 + i % 2, 5)) for i in range(5)]


def chequeo(i, dia, sueno='bien', despertar='normal', h=8):
    return {'id': f'c{i}', 'dia': dia, 'ts': ms(2026, 11, int(dia[-2:]), h, 0), 'sueno': sueno, 'despertar': despertar}


def sembrar(entradas=None, ajustes=None, chequeos=None, sin_guardar=False):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez y, si se pide, hace que guardar falle como con el almacenamiento lleno."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes), (CLAVE, chequeos)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    js += "}\n"
    if sin_guardar:
        js += "Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };\n"
    return js


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


def guardado(p, clave='marea_ajustes_v1'):
    return p.evaluate(f"JSON.parse(localStorage.getItem('{clave}') || 'null')")


def abrir(s, ruta='/index.html#hoy', clase='hoy', ahora=AHORA):
    """Una página de la app. La hora está parada en `ahora` + 1 s y solo avanza con p.clock.run_for o p.clock.fast_forward."""
    utc = ahora.astimezone(datetime.timezone.utc)
    p = s.contexto.new_page()
    p.clock.install(time=utc)
    p.clock.pause_at(utc + UN_SEGUNDO)
    p.goto(s.url_base + ruta)
    p.wait_for_selector('.' + clase)
    return p


def ir_a(p, pestana):
    p.locator(f'button[data-id="{pestana}"]').click()
    p.wait_for_selector('.' + pestana)


def aviso(p):
    """El texto del aviso de abajo; None si no se ve."""
    p.clock.run_for(50)
    caja = p.locator('#aviso')
    return None if caja.is_hidden() else limpio(caja.inner_text())


def hoja(p):
    return p.locator('dialog.hoja[open]').last


def esperar_hoja(p):
    p.wait_for_selector('dialog.hoja[open]')
    p.wait_for_timeout(500)  # durante los primeros 400 ms las hojas no admiten toques


def esperar_cierre(p):
    p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 0")
    p.wait_for_timeout(150)  # el evento «close» llega un poco después de cerrarse


def error_de_hoja(p):
    loc = hoja(p).locator('.hoja-error')
    loc.wait_for(state='visible')
    return limpio(loc.inner_text())


def boton(p, nombre, dentro=None):
    return (dentro or p).get_by_role('button', name=nombre, exact=True)


def pulsadas(g):
    return [limpio(b.text_content()) for b in g.locator('button[aria-pressed="true"]').all()]


def opciones(g):
    return [limpio(b.text_content()) for b in g.locator('button').all()]


def tarjeta(p):
    return p.locator('.chequeo-tarjeta')


def se_ve(p):
    return tarjeta(p).is_visible()


def activo(p):
    """Qué tiene el foco ahora: (su texto, su etiqueta)."""
    return p.evaluate("(() => { const a = document.activeElement; return [a ? (a.textContent || '').trim().slice(0, 40) : null, a ? a.getAttribute('aria-label') : null, a ? a.tagName : null]; })()")


def sin_desborde(p):
    return p.evaluate("(() => { const e = document.getElementById('pantalla'); return e.scrollWidth <= e.clientWidth + 1; })()")


def limpia(s, nombre):
    """Sin errores de consola ni de página y sin peticiones fuera del propio origen en toda la sesión."""
    ok = comprobar(s.errores == [], f'{nombre}: sin errores de consola ni de página {s.errores[:2]}')
    return comprobar(s.fuera_de_origen() == [], f'{nombre}: ninguna petición fuera de su propio origen {s.fuera_de_origen()[:2]}') and ok


with servidor() as base:
    # ======================================================================
    # 1. De serie: apagado, no sale nada
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS))
        p = abrir(s)
        bien &= comprobar(tarjeta(p).count() == 1 and not se_ve(p), 'De serie (a las 8:30, con el chequeo apagado) la tarjeta de Hoy no se ve')
        ir_a(p, 'espejo')
        bien &= comprobar(p.locator('.chequeo-espejo').count() == 1 and not p.locator('.chequeo-espejo').is_visible(), 'y la de Espejo tampoco')
        bien &= comprobar(guardado(p, CLAVE) is None, 'y no hay ningún chequeo guardado')
        bien &= limpia(s, 'de serie')

    # ======================================================================
    # 2. Encendido: la tarjeta de Hoy, arriba del todo
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON))
        p = abrir(s)
        bien &= comprobar(se_ve(p), 'Con el chequeo encendido, a las 8:30, la tarjeta se ve')
        t = tarjeta(p)
        bien &= comprobar(limpio(t.locator('.mini-etiqueta').text_content()) == 'Chequeo de la mañana' and limpio(t.locator('.chequeo-texto').text_content()) == TEXTO_HOY, 'con su etiqueta y su frase')
        bien &= comprobar([limpio(b.text_content()) for b in t.locator('button').all()] == ['Hacerlo ahora', 'Ahora no'], 'y sus dos botones: «Hacerlo ahora» y «Ahora no»')
        bien &= comprobar(p.evaluate("document.querySelector('.hoy-cuerpo').firstElementChild.className") == 'chequeo-tarjeta', 'es lo primero de Hoy')
        cb = t.bounding_box()
        tb = p.locator('.tarjetas').bounding_box()
        bien &= comprobar(cb['y'] + cb['height'] <= tb['y'] + 1, 'y queda por encima de las tres tarjetas de tendencia')
        bien &= comprobar(p.get_by_role('region', name='Chequeo de la mañana').count() == 1, 'es una región con nombre para lectores de pantalla')
        bien &= comprobar(all(b.bounding_box()['height'] >= 44 for b in t.locator('button').all()), 'los botones miden 44 px o más de alto')
        bien &= comprobar(guardado(p, CLAVE) is None, 'verla no guarda nada')
        bien &= comprobar(not p.locator('dialog.hoja[open]').count(), 'ni abre nada sola: espera a que la toques')
        p.screenshot(path=str(CAPTURAS / 'hoy_con_tarjeta.png'))
        bien &= limpia(s, 'tarjeta de Hoy')

    # ======================================================================
    # 3. La hoja: preguntas, elegir y quitar la elección, «Ahora no»
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**ON, 'guinos': True}))
        p = abrir(s)
        boton(p, 'Hacerlo ahora').focus()
        p.keyboard.press('Enter')
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(h.get_attribute('aria-label') == 'Chequeo de la mañana' and limpio(h.locator('.hoja-titulo').text_content()) == 'Chequeo de la mañana', 'con el teclado también se abre la hoja «Chequeo de la mañana»')
        bien &= comprobar(limpio(h.locator('.hoja-sub').text_content()) == SUB, 'con su frase: «Dos preguntas, sin prisa. Solo para ti…»')
        g1 = h.get_by_role('group', name='¿Cómo has dormido?')
        g2 = h.get_by_role('group', name='¿Cómo te levantas?')
        bien &= comprobar(opciones(g1) == ['Bien', 'Regular', 'Mal'] and opciones(g2) == ['Bien', 'Normal', 'Tenso', 'Mal'], '«¿Cómo has dormido?»: Bien, Regular, Mal; «¿Cómo te levantas?»: Bien, Normal, Tenso, Mal')
        bien &= comprobar(pulsadas(g1) == [] and pulsadas(g2) == [], 'al abrir no hay nada elegido')
        bien &= comprobar(NOTA in limpio(h.inner_text()), 'dice «Se guarda solo en este móvil. No es un test ni un diagnóstico.»')
        bien &= comprobar([limpio(b.text_content()) for b in h.locator('.hoja-botones button').all()] == ['Guardar', 'Ahora no'], 'y tiene «Guardar» y «Ahora no»')
        bien &= comprobar(h.locator('.guino').count() == 0 and 'Guiño' not in h.inner_text(), 'sin Guiño, aunque los Guiños estén encendidos (es de salud)')
        bien &= comprobar(all(b.bounding_box()['height'] >= 44 for b in h.locator('.chequeo-pregunta button').all()), 'las opciones miden 44 px o más de alto')
        boton(p, 'Mal', g1).click()
        bien &= comprobar(pulsadas(g1) == ['Mal'] and pulsadas(g2) == [], 'elegir «Mal» al dormir marca solo esa')
        boton(p, 'Mal', g1).click()
        bien &= comprobar(pulsadas(g1) == [], 'pulsarla otra vez quita la elección')
        boton(p, 'Regular', g1).click()
        boton(p, 'Mal', g1).click()
        bien &= comprobar(pulsadas(g1) == ['Mal'], 'elegir otra cambia la elección (una sola a la vez)')
        boton(p, 'Mal', g2).click()
        bien &= comprobar(pulsadas(g1) == ['Mal'] and pulsadas(g2) == ['Mal'], 'y «Mal» al levantarte es otra pregunta: no toca la primera')
        boton(p, 'Mal', g2).click()
        bien &= comprobar(pulsadas(g2) == [] and pulsadas(g1) == ['Mal'], 'pulsar «Mal» otra vez al levantarte también la quita, y la primera no se toca')
        boton(p, 'Tenso', g2).click()
        boton(p, 'Normal', g2).click()
        bien &= comprobar(pulsadas(g2) == ['Normal'], 'y elegir otra cambia la elección (una sola a la vez)')
        # «Ahora no» de la hoja: cierra y no guarda nada; la tarjeta sigue, para hacerlo luego.
        boton(p, 'Ahora no', h).click()
        esperar_cierre(p)
        bien &= comprobar(guardado(p, CLAVE) is None and se_ve(p), '«Ahora no» de la hoja: se cierra, no guarda nada y la tarjeta sigue ahí')
        bien &= comprobar(activo(p)[0] == 'Hacerlo ahora', 'el foco vuelve a «Hacerlo ahora»')
        bien &= comprobar(aviso(p) is None, 'y no dice nada')
        # Al abrirla otra vez, empieza en blanco.
        boton(p, 'Hacerlo ahora').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(pulsadas(h.get_by_role('group', name='¿Cómo has dormido?')) == [] and pulsadas(h.get_by_role('group', name='¿Cómo te levantas?')) == [], 'si se abre otra vez, vuelve a empezar en blanco')
        # Sin elegir nada: se cierra y lo dice.
        boton(p, 'Guardar', h).click()
        esperar_cierre(p)
        bien &= comprobar(aviso(p) == AVISO_SIN_ELEGIR, '«Guardar» sin elegir nada: «No has elegido nada. Puedes hacerlo otro día.»')
        bien &= comprobar(guardado(p, CLAVE) is None and se_ve(p), 'no guarda nada y la tarjeta sigue (todavía se puede hacer)')
        bien &= limpia(s, 'la hoja')

    # ======================================================================
    # 4. Guardar con una respuesta
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON))
        p = abrir(s)
        ajustes_antes = guardado(p)
        boton(p, 'Hacerlo ahora').click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Regular', h.get_by_role('group', name='¿Cómo has dormido?')).click()
        boton(p, 'Guardar', h).click()
        esperar_cierre(p)
        bien &= comprobar(aviso(p) == AVISO_GUARDADO, 'Con una respuesta: «Chequeo guardado, solo en este móvil.»')
        lista = guardado(p, CLAVE)
        c = lista[0] if lista else {}
        bien &= comprobar(isinstance(lista, list) and len(lista) == 1 and c.get('dia') == DIA and c.get('sueno') == 'regular' and c.get('despertar') is None, f'se guarda un chequeo de hoy con «Regular» y sin lo otro: {c}')
        bien &= comprobar(ms(2026, 11, 29, 8, 30) <= c.get('ts', 0) <= ms(2026, 11, 29, 8, 31), 'con la hora de ahora')
        bien &= comprobar(sorted(c.keys()) == ['despertar', 'dia', 'id', 'sueno', 'ts'], f'y nada más que eso: {sorted(c.keys())}')
        bien &= comprobar(not se_ve(p), 'la tarjeta desaparece')
        bien &= comprobar(activo(p)[1] == 'Tu tendencia de hoy', f'y el foco no se pierde: va a «Tu tendencia de hoy» ({activo(p)})')
        bien &= comprobar(guardado(p) == ajustes_antes, 'los ajustes no cambian')
        ir_a(p, 'espejo')
        ir_a(p, 'hoy')
        bien &= comprobar(not se_ve(p), 'al ir a otra pestaña y volver, sigue sin salir (ya está hecho hoy)')
        # Mañana por la mañana vuelve.
        p.clock.fast_forward(24 * 3600 * 1000)
        p.clock.run_for(31000)
        bien &= comprobar(se_ve(p), 'al día siguiente por la mañana vuelve a salir')
        bien &= limpia(s, 'guardar con una respuesta')

    # ======================================================================
    # 5. Guardar con las dos, cambiando de idea por el camino
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON))
        p = abrir(s)
        boton(p, 'Hacerlo ahora').click()
        esperar_hoja(p)
        h = hoja(p)
        g1 = h.get_by_role('group', name='¿Cómo has dormido?')
        g2 = h.get_by_role('group', name='¿Cómo te levantas?')
        boton(p, 'Bien', g1).click()
        boton(p, 'Bien', g1).click()
        boton(p, 'Mal', g1).click()
        boton(p, 'Tenso', g2).click()
        boton(p, 'Guardar', h).click()
        esperar_cierre(p)
        lista = guardado(p, CLAVE)
        c = lista[0] if lista else {}
        bien &= comprobar(len(lista or []) == 1 and c.get('sueno') == 'mal' and c.get('despertar') == 'tenso' and c.get('dia') == DIA, f'con las dos: lo último que se eligió ({c.get("sueno")}, {c.get("despertar")})')
        bien &= comprobar(aviso(p) == AVISO_GUARDADO and not se_ve(p), 'avisa y la tarjeta se va')

    # ======================================================================
    # 6. «Ahora no» de la tarjeta
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**ON, 'ambiente': 'neutro'}))
        p = abrir(s)
        antes = guardado(p)
        boton(p, 'Ahora no', tarjeta(p)).click()
        bien &= comprobar(aviso(p) == AVISO_AHORA_NO, '«Ahora no» en la tarjeta: «Vale. Hoy no vuelve a aparecer.»')
        despues = guardado(p)
        bien &= comprobar(despues == {**antes, 'chequeoDescartado': DIA}, f'se guarda solo el día en que dijiste que no: {despues.get("chequeoDescartado")}')
        bien &= comprobar(not se_ve(p) and guardado(p, CLAVE) is None, 'la tarjeta se va y no se guarda ningún chequeo')
        bien &= comprobar(activo(p)[1] == 'Tu tendencia de hoy', 'el foco no se pierde: va a «Tu tendencia de hoy»')
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 0, 'no abre ninguna hoja')
        ir_a(p, 'espejo')
        ir_a(p, 'hoy')
        bien &= comprobar(not se_ve(p), 'al volver de otra pestaña, hoy no vuelve a salir')
        p.clock.fast_forward(24 * 3600 * 1000)
        p.clock.run_for(31000)
        bien &= comprobar(se_ve(p), 'pero mañana por la mañana sí')
        bien &= limpia(s, '«Ahora no»')

    # ======================================================================
    # 7. La franja de la mañana (de 5:00 a 12:59) y los días ya hechos
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON))
        p = abrir(s, ahora=cuando(29, 4, 59, 0))
        bien &= comprobar(not se_ve(p), 'a las 4:59 no sale')
        p.clock.run_for(61000)
        bien &= comprobar(se_ve(p), 'a las 5:00 sale (se repinta sola)')
        p2 = abrir(s, ahora=cuando(29, 12, 59, 0))
        bien &= comprobar(se_ve(p2), 'a las 12:59 sigue saliendo')
        p2.clock.run_for(61000)
        bien &= comprobar(not se_ve(p2), 'a las 13:00 se va, sin tocar nada')
        p3 = abrir(s, ahora=cuando(29, 15, 0))
        bien &= comprobar(not se_ve(p3), 'por la tarde no sale')
        p4 = abrir(s, ahora=cuando(29, 23, 45))
        bien &= comprobar(not se_ve(p4), 'ni de noche')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON, chequeos=[chequeo(1, DIA)]))
        p = abrir(s)
        bien &= comprobar(not se_ve(p), 'Con un chequeo ya hecho hoy, no sale')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON, chequeos=[chequeo(1, '2026-11-28')]))
        p = abrir(s)
        bien &= comprobar(se_ve(p), 'Con el de ayer hecho, hoy sí sale')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**ON, 'chequeoDescartado': '2026-11-28'}))
        p = abrir(s)
        bien &= comprobar(se_ve(p), 'Con el «Ahora no» de ayer, hoy sí sale')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**ON, 'chequeoDescartado': DIA}))
        p = abrir(s)
        bien &= comprobar(not se_ve(p), 'Con el «Ahora no» de hoy, no sale')

    # ======================================================================
    # 8. Valores raros guardados: solo un «true» de verdad lo enciende
    # ======================================================================
    for raro in ['sí', 1, 'true', {}, []]:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**SERIE, 'chequeo': raro}))
            p = abrir(s)
            visible_hoy = se_ve(p)
            ir_a(p, 'espejo')
            visible_espejo = p.locator('.chequeo-espejo').is_visible()
            bien &= comprobar(not visible_hoy and not visible_espejo, f'con «chequeo» guardado como {json.dumps(raro, ensure_ascii=False)}: ni tarjeta en Hoy ni en Espejo')

    # ======================================================================
    # 9. Espejo
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON))
        p = abrir(s, ruta='/index.html#espejo', clase='espejo')
        e = p.locator('.chequeo-espejo')
        bien &= comprobar(e.is_visible(), 'Con el chequeo encendido, Espejo enseña su tarjeta')
        bien &= comprobar(limpio(e.locator('.mini-etiqueta').text_content()) == 'Chequeo de la mañana' and limpio(e.locator('.chequeo-espejo-titulo').text_content()) == 'Todavía sin chequeos. Reuniendo datos.' and limpio(e.locator('p').last.text_content()) == TEXTO_ESPEJO, 'sin chequeos: «Todavía sin chequeos. Reuniendo datos.» y su frase')
        clases = p.evaluate("[...document.querySelectorAll('.espejo > *')].filter(e => !e.hidden).map(e => e.className.split(' ')[0])")
        bien &= comprobar(clases[-2:] == ['cobertura', 'chequeo-espejo'], f'va al final, después de la cobertura: {clases}')
        bien &= comprobar(p.evaluate("getComputedStyle(document.querySelector('.chequeo-espejo')).borderStyle") == 'dashed', 'y es punteada: todavía no hay nada que mirar')
        bien &= comprobar(p.get_by_role('region', name='Chequeo de la mañana').count() == 1, 'con nombre para lectores de pantalla')
        bien &= limpia(s, 'Espejo')
    for cuantos, esperado in [(1, '1 chequeo guardado. Reuniendo datos.'), (3, '3 chequeos guardados. Reuniendo datos.')]:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON, chequeos=[chequeo(i, f'2026-11-{20 + i}', h=7) for i in range(cuantos)]))
            p = abrir(s, ruta='/index.html#espejo', clase='espejo')
            bien &= comprobar(limpio(p.locator('.chequeo-espejo-titulo').text_content()) == esperado, f'con {cuantos}: «{esperado}»')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=ON))
        p = abrir(s, ruta='/index.html#espejo', clase='espejo')
        bien &= comprobar(p.locator('.reuniendo').is_visible() and p.locator('.chequeo-espejo').is_visible(), 'Con el chequeo encendido y sin registros, sale también (no depende de los registros)')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON))
        p = abrir(s)
        boton(p, 'Hacerlo ahora').click()
        esperar_hoja(p)
        boton(p, 'Bien', hoja(p).get_by_role('group', name='¿Cómo has dormido?')).click()
        boton(p, 'Guardar', hoja(p)).click()
        esperar_cierre(p)
        ir_a(p, 'espejo')
        bien &= comprobar(limpio(p.locator('.chequeo-espejo-titulo').text_content()) == '1 chequeo guardado. Reuniendo datos.', 'tras guardar uno en Hoy, Espejo dice «1 chequeo guardado»')

    # ======================================================================
    # 10. Sin poder guardar
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=ON, sin_guardar=True))
        p = abrir(s)
        antes = {k: p.evaluate(f"localStorage.getItem('{k}')") for k in ['marea_ajustes_v1', CLAVE]}
        boton(p, 'Ahora no', tarjeta(p)).click()
        bien &= comprobar(aviso(p) == NO_SE_PUDO_GUARDAR_AJUSTE, '«Ahora no» sin poder guardar: lo dice')
        bien &= comprobar(se_ve(p) and {k: p.evaluate(f"localStorage.getItem('{k}')") for k in antes} == antes, 'y la tarjeta se queda y no cambia nada de lo guardado (no finge que lo hizo)')
        boton(p, 'Hacerlo ahora', tarjeta(p)).click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Mal', h.get_by_role('group', name='¿Cómo has dormido?')).click()
        boton(p, 'Guardar', h).click()
        bien &= comprobar(error_de_hoja(p) == NO_SE_PUDO_GUARDAR_CHEQUEO, '«Guardar» sin poder guardar: lo dice dentro de la hoja')
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 1 and se_ve(p) and p.evaluate(f"localStorage.getItem('{CLAVE}')") == antes[CLAVE], 'la hoja sigue abierta, la tarjeta sigue y no se guarda nada')
        bien &= comprobar(pulsadas(h.get_by_role('group', name='¿Cómo has dormido?')) == ['Mal'], 'y lo que habías elegido sigue elegido')
        boton(p, 'Regular', h.get_by_role('group', name='¿Cómo has dormido?')).click()
        bien &= comprobar(limpio(h.locator('.hoja-error').text_content()) == '', 'al cambiar de elección, el error se va')
        bien &= comprobar(aviso(p) != AVISO_GUARDADO, 'y no se avisó de «Chequeo guardado» (sería mentira)')

    # ======================================================================
    # 11. Tamaños de pantalla y de texto
    # ======================================================================
    for ancho, alto, escala_texto, nombre in [(320, 568, 'n', '320×568'), (320, 568, 'x', '320×568 con «Muy grande»'), (390, 844, 'x', '390×844 con «Muy grande»')]:
        with navegador(base, ancho, alto) as s:
            s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**ON, 'escala': escala_texto, 'guinos': True}))
            p = abrir(s)
            t = tarjeta(p)
            bien &= comprobar(se_ve(p) and sin_desborde(p), f'{nombre}: la tarjeta se ve y nada se sale por los lados')
            bien &= comprobar(all(b.bounding_box()['height'] >= 44 and b.bounding_box()['x'] >= 0 and b.bounding_box()['x'] + b.bounding_box()['width'] <= ancho for b in t.locator('button').all()), f'{nombre}: sus botones caben y miden 44 px o más')
            bien &= comprobar(p.locator('.registrar').is_visible() and p.locator('.registrar').bounding_box()['y'] + p.locator('.registrar').bounding_box()['height'] <= alto, f'{nombre}: «Registrar ahora» sigue a la vista con la tarjeta puesta')
            boton(p, 'Hacerlo ahora').click()
            esperar_hoja(p)
            h = hoja(p)
            bien &= comprobar(h.evaluate("e => e.scrollWidth <= e.clientWidth + 1"), f'{nombre}: la hoja no se sale por los lados')
            botones = h.locator('.chequeo-pregunta button').all()
            bien &= comprobar(len(botones) == 7 and all(b.bounding_box()['height'] >= 44 and b.bounding_box()['x'] >= 0 and b.bounding_box()['x'] + b.bounding_box()['width'] <= ancho for b in botones), f'{nombre}: las siete opciones caben y miden 44 px o más')
            boton(p, 'Guardar', h).scroll_into_view_if_needed()
            gb = boton(p, 'Guardar', h).bounding_box()
            bien &= comprobar(gb['y'] >= 0 and gb['y'] + gb['height'] <= alto and gb['height'] >= 44, f'{nombre}: «Guardar» se alcanza (a veces hay que desplazar la hoja) y mide 44 px o más')
            p.screenshot(path=str(CAPTURAS / f'hoja_{ancho}x{alto}_{escala_texto}.png'))
            bien &= limpia(s, nombre)

print('\nRESULTADO: ' + ('todo bien' if bien else 'HAY FALLOS'))
sys.exit(0 if bien else 1)
