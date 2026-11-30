"""Prueba del cuadro «Ciencia en pequeño» de Hoy en un Chrome real con pantalla de móvil:
  1. Qué hay y cómo se ve: rótulo, frase, enlace «¿De qué ciencia sale esto?», al final de Hoy, con su nombre y sus colores, y el orden del teclado.
  2. Qué frase toca: «peor» (tropiezo), «estable» (plan) o «mejor» (motivación propia) según las flechas de las tres tarjetas, con Moderar, Dejarlo y Mantenerme;
     con Entender, siempre la de las señales; con el alcohol «una copa de más» y con el resto de hábitos «un desliz».
  3. Con «Observar» no se ve, ni con datos ni sin ellos, y no se queda en el orden del teclado.
  4. Sin datos (ninguna sesión anterior): «Los primeros días sirven para reunir datos…», sin enlace, y el Guiño solo con el humor encendido.
  5. El enlace abre la ficha de esa frase (idea, uso, fuente y lo que no dice) y el foco vuelve al enlace.
  6. Se pone al día: registrar o deshacer cambia la frase en el momento, y el repintado de cada 30 s no le quita el foco al enlace.
  7. Cambiar de hábito con el chip cambia la frase en el momento, y cambiar la intención en Yo la cambia al volver a Hoy.
  8. Tamaños: 320 con letra «Muy grande», 390 con «Grande» y 1024 con «Normal».
Datos inventados y hora controlada (la hora de la página está parada y solo avanza si la prueba la mueve). Las cuentas de las flechas están hechas a mano (ver más abajo).
Uso: python3 tools/probar_hoy_ciencia.py [carpeta_para_capturas]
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


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_hoy_ciencia')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
UN_SEGUNDO = datetime.timedelta(seconds=1)


def cuando(d, h, m=0):
    return datetime.datetime(2026, 11, d, h, m, tzinfo=MADRID)


def ms(d, h, mi=0):
    return int(cuando(d, h, mi).timestamp() * 1000)


_n = [0]


def reg(ts, habito='alcohol'):
    _n[0] += 1
    return {'id': f'r{_n[0]}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


def habituales(habito='alcohol'):
    """Siete tardes iguales (del 18 al 24 de noviembre), con registros a las 21:00, 22:00 y 23:00: 3 registros en 2 h, o sea 1,5 por hora."""
    return [reg(ms(d, h), habito) for d in range(18, 25) for h in (21, 22, 23)]


# Hoy es miércoles 25. Cada situación es (registros de hoy, hora de la página). Las flechas de las tres tarjetas («Cuándo empezaste», «A qué ritmo»,
# «Cantidad hoy») salen de compararlo con las siete tardes de arriba (empezar a las 21:00, 1,5 registros por hora, 3 registros):
#   peor:    20:00, 20:10, 20:20 y 20:30 → empieza 1 h antes (abajo), 4 en media hora = 8 por hora (abajo), 4 frente a 3 (abajo).
#   estable: 21:00, 22:00 y 23:00 → como de costumbre, ritmo habitual y 3 como tu media (las tres planas).
#   mejor:   22:30 y 00:30 → empieza 1 h 30 más tarde (arriba), 2 en 2 h = 1 por hora (arriba), 2 frente a 3 (arriba).
def hoy_peor(habito='alcohol'):
    return [reg(ms(25, 20, m), habito) for m in (0, 10, 20, 30)], cuando(25, 23, 59)


def hoy_estable(habito='alcohol'):
    return [reg(ms(25, h), habito) for h in (21, 22, 23)], cuando(25, 23, 59)


def hoy_mejor(habito='alcohol'):
    return [reg(ms(25, 22, 30), habito), reg(ms(26, 0, 30), habito)], cuando(26, 0, 45)


SITUACION = {'peor': hoy_peor, 'estable': hoy_estable, 'mejor': hoy_mejor}
FLECHAS = {'peor': ['abajo', 'abajo', 'abajo'], 'estable': ['plana', 'plana', 'plana'], 'mejor': ['arriba', 'arriba', 'arriba']}

# Los textos, tal cual los de la maqueta (js/ciencia-datos.js).
FRASE = {
    'tropiezo': 'Una copa de más no borra lo que has hecho. Es un dato, no una sentencia.',
    'tropiezo_otro': 'Un desliz no borra lo que has hecho. Es un dato, no una sentencia.',
    'plan': 'Decide ahora, con la cabeza fría, qué harás cuando llegue el momento difícil.',
    'auto': 'El cambio que dura suele nacer de tus razones, no de las de otros.',
    'senales': 'Lo que rodea al consumo (lugares, horas, emociones) puede acabar disparando las ganas. Detectar la señal es el primer paso para elegir otra respuesta.',
    'sin_datos': 'Los primeros días sirven para reunir datos: tu ritmo se calcula con tus propios registros.',
}
CLAVE_DE = {'peor': 'tropiezo', 'estable': 'plan', 'mejor': 'auto'}
GUINO = '(De momento el espejo solo te devuelve la mirada.)'
ETIQUETA = 'Ciencia en pequeño'
ENLACE = '¿De qué ciencia sale esto?'
# Título de cada ficha y el comienzo de su «Lo que no dice» (js/ciencia-datos.js).
FICHA = {
    'tropiezo': ('Efecto de violación de la abstinencia', 'Es un modelo clínico, no una predicción'),
    'plan': ('Intenciones «si pasa X, hago Y»', 'Es un resultado promedio sobre metas muy distintas'),
    'auto': ('Motivación propia (autodeterminación)', 'Describe tendencias en grupos de personas'),
    'senales': ('Reactividad a señales', 'En laboratorio, exponerse a señales del consumo'),
}


def ajustes_de(intencion, habito='alcohol', **mas):
    return {'habito': habito, 'intencion': intencion, **mas}


def sembrar(entradas=None, ajustes=None):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    js += "}\n"
    return js


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


def guardado(p, clave='marea_ajustes_v1'):
    return p.evaluate(f"JSON.parse(localStorage.getItem('{clave}') || 'null')")


def abrir(s, ahora, ruta='/index.html#hoy', clase='hoy'):
    """Una página de la app. La hora está parada en `ahora` + 1 s y solo avanza con p.clock.run_for."""
    utc = ahora.astimezone(datetime.timezone.utc)
    p = s.contexto.new_page()
    p.clock.install(time=utc)
    p.clock.pause_at(utc + UN_SEGUNDO)
    p.goto(s.url_base + ruta)
    p.wait_for_selector('.' + clase)
    return p


def pagina(s, intencion, situacion, habito='alcohol', **mas):
    """Hoy con las siete tardes de siempre y lo de hoy según la situación ('peor', 'estable' o 'mejor')."""
    hoy, ahora = SITUACION[situacion](habito)
    s.contexto.add_init_script(sembrar(entradas=habituales(habito) + hoy, ajustes=ajustes_de(intencion, habito, **mas)))
    return abrir(s, ahora)


def caja(p):
    return p.locator('.ciencia-hoy')


def frase(p):
    """La frase del cuadro; None si no se ve."""
    c = caja(p)
    return limpio(c.locator('.ciencia-hoy-texto').text_content()) if c.is_visible() else None


def enlace(p):
    return caja(p).locator('.enlace-ciencia')


def hoja(p):
    return p.locator('dialog.hoja[open]').last


def esperar_hoja(p):
    p.wait_for_selector('dialog.hoja[open]')
    p.wait_for_timeout(500)  # durante los primeros 400 ms las hojas no admiten toques


def esperar_cierre(p):
    p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 0")
    p.wait_for_timeout(150)  # el evento «close» llega un poco después de cerrarse


def foco_en_el_enlace(p):
    return p.evaluate("document.activeElement === document.querySelector('.ciencia-hoy .enlace-ciencia')")


def sin_desborde(p):
    return p.evaluate("(() => { const e = document.getElementById('pantalla'); return e.scrollWidth <= e.clientWidth + 1; })()")


def flechas(p):
    return p.evaluate("[...document.querySelectorAll('.tarjeta')].map((t) => t.dataset.flecha)")


def ir_a(p, pestana):
    p.locator(f'button[data-id="{pestana}"]').click()
    p.wait_for_selector('.' + pestana)


def limpia(s, nombre):
    """Sin errores de consola ni de página y sin peticiones fuera del propio origen en toda la sesión."""
    ok = comprobar(s.errores == [], f'{nombre}: sin errores de consola ni de página {s.errores[:2]}')
    return comprobar(s.fuera_de_origen() == [], f'{nombre}: ninguna petición fuera de su propio origen {s.fuera_de_origen()[:2]}') and ok


with servidor() as base:
    # ======================================================================
    # 1. Qué hay y cómo se ve (Moderar, hoy como siempre)
    # ======================================================================
    with navegador(base) as s:
        p = pagina(s, 'moderar', 'estable')
        bien &= comprobar(flechas(p) == FLECHAS['estable'], f'las tres tarjetas de hoy son planas (como de costumbre) · {flechas(p)}')
        c = caja(p)
        bien &= comprobar(c.is_visible() and p.get_by_role('group', name=ETIQUETA, exact=True).count() == 1, 'hay un cuadro, que es un grupo con nombre «Ciencia en pequeño»')
        d = p.evaluate(
            """() => {
              const c = document.querySelector('.ciencia-hoy');
              const e = getComputedStyle(c);
              const l = c.querySelector('.mini-etiqueta');
              const t = c.querySelector('.ciencia-hoy-texto');
              const v = c.querySelector('.enlace-ciencia');
              const g = c.querySelector('.guino');
              return {
                hijos: [...document.querySelectorAll('.hoy-cuerpo > *')].map((x) => x.className),
                fondo: e.backgroundColor, relleno: [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].join(' '), borde: e.borderTopColor, ancho: e.borderTopWidth, radio: e.borderTopLeftRadius,
                etiqueta: l.textContent, etiquetaColor: getComputedStyle(l).color, etiquetaTam: getComputedStyle(l).fontSize, mayusculas: getComputedStyle(l).textTransform,
                texto: t.textContent, textoColor: getComputedStyle(t).color, textoTam: getComputedStyle(t).fontSize,
                enlace: v.textContent, enlaceColor: getComputedStyle(v).color, enlaceSubrayado: getComputedStyle(v).textDecorationLine, enlaceAlto: v.getBoundingClientRect().height,
                enlaceCursor: getComputedStyle(v).cursor, enlaceIzq: v.getBoundingClientRect().left - c.getBoundingClientRect().left, enlaceAncho: v.getBoundingClientRect().width, cajaAncho: c.getBoundingClientRect().width, guinoDisplay: getComputedStyle(g).display, guinoOculto: g.hidden,
              };
            }"""
        )
        bien &= comprobar(d['hijos'][-1] == 'ciencia-hoy' and d['hijos'][-3:-1] == ['retraso', 'aviso-salud'], f'es lo último de Hoy, tras el registro con retraso y el «Dato de salud» (oculto) · {d["hijos"]}')
        bien &= comprobar(d['etiqueta'] == ETIQUETA and d['mayusculas'] == 'uppercase' and d['etiquetaColor'] == 'rgb(85, 98, 106)' and d['etiquetaTam'] == '13px', f'rótulo «Ciencia en pequeño», en mayúsculas, gris de tinta suave y 13 px · {d["etiquetaColor"]} {d["etiquetaTam"]}')
        bien &= comprobar(d['texto'] == FRASE['plan'] and d['textoColor'] == 'rgb(30, 42, 50)' and d['textoTam'] == '17.5px', f'la frase, en tinta y a 17,5 px · {d["textoColor"]} {d["textoTam"]}')
        bien &= comprobar(d['fondo'] == 'rgb(255, 255, 255)' and d['borde'] == 'rgb(227, 220, 205)' and d['ancho'] == '1px' and d['radio'] == '16px' and d['relleno'] == '14px 16px 14px 16px', f'tarjeta blanca con borde de 1 px de la línea, esquinas de 16 px y relleno de 14 y 16 px · {d["fondo"]} {d["borde"]} {d["ancho"]} {d["radio"]} {d["relleno"]}')
        bien &= comprobar(d['enlace'] == ENLACE and d['enlaceColor'] == 'rgb(36, 72, 90)' and d['enlaceSubrayado'] == 'underline' and d['enlaceCursor'] == 'pointer', f'el enlace «¿De qué ciencia sale esto?», en azul marino, subrayado y con cursor de botón · {d["enlaceColor"]}')
        bien &= comprobar(d['enlaceAlto'] >= 44, f'el enlace mide 44 px o más de alto · {d["enlaceAlto"]:.1f}')
        bien &= comprobar(abs(d['enlaceIzq'] - 17) < 1 and d['enlaceAncho'] < d['cajaAncho'] - 100, f'el enlace va a la izquierda (a 16 px del borde, más 1 de la línea) y no se estira a todo el ancho · {d["enlaceIzq"]:.1f}, {d["enlaceAncho"]:.1f} de {d["cajaAncho"]:.1f}')
        bien &= comprobar(d['guinoDisplay'] == 'none' and d['guinoOculto'], 'con datos no hay Guiño')
        bien &= comprobar(p.evaluate("document.querySelector('.ciencia-hoy .enlace-ciencia').tagName") == 'BUTTON', 'el enlace es un botón de verdad')
        p.evaluate("document.querySelector('.hoy-cuerpo').scrollTop = 99999")
        p.screenshot(path=str(CAPTURAS / '1_ciencia_en_pequeno.png'))
        # Teclado: tras «Un periodo…» viene el enlace del cuadro (el «Dato de salud» está oculto y no cuenta)
        p.locator('.retraso .periodo').focus()
        p.keyboard.press('Tab')
        bien &= comprobar(foco_en_el_enlace(p), 'con el teclado, tras «Un periodo…» viene «¿De qué ciencia sale esto?»')
        p.keyboard.press('Tab')
        bien &= comprobar(p.evaluate("!!document.activeElement.closest('#pestanas')"), 'y después, la barra de abajo')
        bien &= limpia(s, 'el cuadro')

    # ======================================================================
    # 2. Qué frase toca
    # ======================================================================
    # 2a. Con Moderar, Dejarlo y Mantenerme: peor → tropiezo, estable → plan, mejor → motivación propia
    for intencion in ('moderar', 'dejarlo', 'mantenerme'):
        for situacion in ('peor', 'estable', 'mejor'):
            with navegador(base) as s:
                p = pagina(s, intencion, situacion)
                esperado = FRASE[CLAVE_DE[situacion]]
                bien &= comprobar(flechas(p) == FLECHAS[situacion] and frase(p) == esperado and enlace(p).is_visible(), f'{intencion}, hoy «{situacion}» {flechas(p)}: {frase(p)}')
                if intencion == 'moderar':
                    bien &= limpia(s, f'frase {situacion}')

    # 2b. Con Entender, siempre la de las señales
    for situacion in ('peor', 'estable', 'mejor'):
        with navegador(base) as s:
            p = pagina(s, 'entender', situacion)
            bien &= comprobar(frase(p) == FRASE['senales'] and enlace(p).is_visible(), f'Entender, hoy «{situacion}»: la de las señales')

    # 2c. «Una copa de más» solo con el alcohol; con el resto de hábitos, «un desliz»
    for habito in ('tabaco', 'juego', 'otro'):
        with navegador(base) as s:
            p = pagina(s, 'moderar', 'peor', habito=habito)
            bien &= comprobar(frase(p) == FRASE['tropiezo_otro'], f'{habito}, hoy «peor»: «Un desliz…» · {frase(p)}')
    with navegador(base) as s:
        p = pagina(s, 'moderar', 'peor', habito='alcohol')
        bien &= comprobar(frase(p) == FRASE['tropiezo'], 'alcohol, hoy «peor»: «Una copa de más…»')
        bien &= comprobar('copa' not in FRASE['tropiezo_otro'], 'la del resto de hábitos no habla de copas')

    # ======================================================================
    # 3. «Observar»: no se ve, ni con datos ni sin ellos, y no entra en el orden del teclado
    # ======================================================================
    with navegador(base) as s:
        p = pagina(s, 'observar', 'peor')
        bien &= comprobar(flechas(p) == FLECHAS['peor'], 'con datos de un día «peor»…')
        bien &= comprobar(caja(p).is_hidden() and p.locator('.ciencia-hoy .enlace-ciencia').is_hidden(), '…con «Observar» no se ve el cuadro')
        p.locator('.retraso .periodo').focus()
        p.keyboard.press('Tab')
        bien &= comprobar(p.evaluate("!!document.activeElement.closest('#pestanas')"), 'y tras «Un periodo…» el teclado pasa a la barra de abajo')
        bien &= limpia(s, 'observar con datos')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=ajustes_de('observar')))
        p = abrir(s, cuando(25, 10))
        bien &= comprobar(caja(p).is_hidden(), 'con «Observar» y sin datos tampoco se ve')
        bien &= limpia(s, 'observar sin datos')

    # ======================================================================
    # 4. Sin datos: ninguna sesión anterior con la que comparar
    # ======================================================================
    # 4a. Sin registros, humor apagado
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=ajustes_de('moderar')))
        p = abrir(s, cuando(25, 10))
        bien &= comprobar(frase(p) == FRASE['sin_datos'], f'sin registros: «Los primeros días sirven para reunir datos…» · {frase(p)}')
        bien &= comprobar(enlace(p).is_hidden(), 'sin enlace (no hay frase que explicar)')
        bien &= comprobar(p.locator('.ciencia-hoy .guino').is_hidden(), 'y sin Guiño, porque el humor está apagado (que es como viene)')
        bien &= comprobar(flechas(p) == ['plana', 'plana', 'plana'] and [limpio(t) for t in p.locator('.tarjeta-texto').all_text_contents()] == ['Reuniendo datos'] * 3, 'las tres tarjetas dicen «Reuniendo datos»')
        p.evaluate("document.querySelector('.hoy-cuerpo').scrollTop = 99999")
        p.screenshot(path=str(CAPTURAS / '4_sin_datos.png'))
        p.locator('.retraso .periodo').focus()
        p.keyboard.press('Tab')
        bien &= comprobar(p.evaluate("!!document.activeElement.closest('#pestanas')"), 'sin enlace, el teclado pasa de «Un periodo…» a la barra de abajo')
        bien &= limpia(s, 'sin datos')

    # 4b. Sin registros, humor encendido: el Guiño aparte y con su etiqueta
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=ajustes_de('entender', guinos=True)))
        p = abrir(s, cuando(25, 10))
        g = p.locator('.ciencia-hoy .guino')
        bien &= comprobar(frase(p) == FRASE['sin_datos'] and g.is_visible(), 'con el humor encendido sale el Guiño')
        bien &= comprobar(limpio(g.locator('.guino-etiqueta').text_content()) == 'Guiño' and limpio(g.locator('p').text_content()) == GUINO, f'con su etiqueta «Guiño» y su frase · {limpio(g.locator("p").text_content())}')
        bien &= comprobar(g.locator('.guino-etiqueta').evaluate("e => getComputedStyle(e).borderTopStyle") == 'dashed', 'la etiqueta lleva borde discontinuo (no depende del color)')
        bien &= comprobar(p.locator('.ciencia-hoy-texto').evaluate("e => e.nextElementSibling === document.querySelector('.ciencia-hoy .guino')") and enlace(p).is_hidden(), 'va debajo de la frase, y sigue sin enlace')
        p.evaluate("document.querySelector('.hoy-cuerpo').scrollTop = 99999")
        p.screenshot(path=str(CAPTURAS / '4_sin_datos_con_guino.png'))
        bien &= limpia(s, 'sin datos con humor')

    # 4c. Con humor encendido y datos, no hay Guiño
    with navegador(base) as s:
        p = pagina(s, 'moderar', 'peor', guinos=True)
        bien &= comprobar(frase(p) == FRASE['tropiezo'] and p.locator('.ciencia-hoy .guino').is_hidden() and enlace(p).is_visible(), 'con datos, aunque el humor esté encendido, no hay Guiño (y menos tras un tropiezo)')

    # 4d. El primer día: solo hay registros de hoy, y sigue sin haber con qué comparar
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=[reg(ms(25, 8)), reg(ms(25, 9))], ajustes=ajustes_de('mantenerme', guinos=True)))
        p = abrir(s, cuando(25, 10))
        bien &= comprobar(frase(p) == FRASE['sin_datos'] and enlace(p).is_hidden() and p.locator('.ciencia-hoy .guino').is_visible(), 'el primer día (solo hay registros de hoy): lo de reunir datos, sin enlace y con el Guiño')
        # Registrar con un toque no cambia nada de esto
        p.locator('.registrar').click()
        p.locator('dialog[open] .pildora', has_text='Omitir').click()
        esperar_cierre(p)
        bien &= comprobar(frase(p) == FRASE['sin_datos'] and enlace(p).is_hidden(), 'tras registrar otro, sigue igual')
        bien &= limpia(s, 'primer día')

    # ======================================================================
    # 5. El enlace abre la ficha de esa frase
    # ======================================================================
    for situacion, clave in [('peor', 'tropiezo'), ('estable', 'plan'), ('mejor', 'auto')]:
        with navegador(base) as s:
            p = pagina(s, 'moderar', situacion)
            antes = guardado(p)
            enlace(p).click()
            esperar_hoja(p)
            h = hoja(p)
            titulo, limite = FICHA[clave]
            bien &= comprobar(h.get_attribute('aria-label') == ENLACE and limpio(h.locator('.hoja-titulo').text_content()) == ENLACE, f'«{situacion}»: se abre la hoja «¿De qué ciencia sale esto?»')
            bien &= comprobar(limpio(h.locator('.hoja-subtitulo-marino').text_content()) == titulo, f'y es la ficha de «{titulo}» · {limpio(h.locator(".hoja-subtitulo-marino").text_content())}')
            bien &= comprobar([limpio(x.text_content()) for x in h.locator('.hoja-bloque .mini-etiqueta').all()] == ['La idea', 'Cómo la usa la app', 'De dónde viene', 'Lo que no dice'], 'con sus cuatro bloques, el último «Lo que no dice»')
            bien &= comprobar(limpio(h.locator('.hoja-bloque').nth(3).locator('p').text_content()).startswith(limite), f'y lo que no dice empieza como debe · {limpio(h.locator(".hoja-bloque").nth(3).locator("p").text_content())[:60]}')
            if situacion == 'peor':
                p.screenshot(path=str(CAPTURAS / '5_ficha_tropiezo.png'))
            h.get_by_role('button', name='Cerrar', exact=True).click()
            esperar_cierre(p)
            bien &= comprobar(foco_en_el_enlace(p), f'«{situacion}»: al cerrar, el foco vuelve al enlace')
            bien &= comprobar(guardado(p) == antes and frase(p) == FRASE[clave], 'no se guarda nada y la frase sigue donde estaba')
            bien &= limpia(s, f'ficha {situacion}')
    with navegador(base) as s:
        p = pagina(s, 'entender', 'peor')
        enlace(p).click()
        esperar_hoja(p)
        bien &= comprobar(limpio(hoja(p).locator('.hoja-subtitulo-marino').text_content()) == FICHA['senales'][0], 'con Entender, el enlace abre la ficha de «Reactividad a señales»')
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(foco_en_el_enlace(p), 'Escape también la cierra y el foco vuelve al enlace')
        bien &= limpia(s, 'ficha señales')
    with navegador(base) as s:
        p = pagina(s, 'moderar', 'peor', habito='tabaco')
        enlace(p).click()
        esperar_hoja(p)
        bien &= comprobar(limpio(hoja(p).locator('.hoja-subtitulo-marino').text_content()) == FICHA['tropiezo'][0], 'con otro hábito que el alcohol, la ficha del tropiezo se abre igual')

    # ======================================================================
    # 6. Se pone al día
    # ======================================================================
    # Hoy, a las 22:10: 21:00 y 22:00 → empieza como siempre (plana), 2 en 1 h = 2 por hora, más rápido que 1,5 (abajo), 2 frente a 3 (arriba): estable.
    # Con un registro más, a las 22:10: 3 en 1 h 10 min = 2,57 por hora (abajo), 3 como tu media (plana): «peor».
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=habituales() + [reg(ms(25, 21)), reg(ms(25, 22))], ajustes=ajustes_de('moderar')))
        p = abrir(s, cuando(25, 22, 10))
        bien &= comprobar(flechas(p) == ['plana', 'abajo', 'arriba'] and frase(p) == FRASE['plan'], f'a las 22:10 con dos registros: {flechas(p)} → estable, frase del plan')
        nodo_antes = p.evaluate("(window.__enlace = document.querySelector('.ciencia-hoy .enlace-ciencia'), true)")
        p.locator('.registrar').click()
        p.wait_for_selector('dialog[open]')
        bien &= comprobar(flechas(p) == ['plana', 'abajo', 'plana'] and frase(p) == FRASE['tropiezo'], f'al registrar uno más: {flechas(p)} → peor, y la frase cambia en el momento')
        p.wait_for_timeout(500)
        p.get_by_role('button', name='Deshacer registro', exact=True).click()
        esperar_cierre(p)
        bien &= comprobar(flechas(p) == ['plana', 'abajo', 'arriba'] and frase(p) == FRASE['plan'], 'al deshacerlo, vuelve la del plan')
        bien &= comprobar(p.evaluate("window.__enlace === document.querySelector('.ciencia-hoy .enlace-ciencia')"), 'el enlace es el mismo nodo: no se rehace el cuadro en cada cambio')
        # El repintado de cada 30 s no le quita el foco al enlace ni cambia nada
        enlace(p).focus()
        p.clock.run_for(31000)
        bien &= comprobar(foco_en_el_enlace(p) and frase(p) == FRASE['plan'], 'con el foco en el enlace, el repintado de cada 30 s no se lo quita')
        bien &= limpia(s, 'se pone al día')

    # ======================================================================
    # 7. Cambiar de hábito (chip) y de intención (Yo)
    # ======================================================================
    # Alcohol: hoy «estable» (plan). Tabaco: hoy «peor» (un desliz). Juego: sin datos.
    with navegador(base) as s:
        a, ahora = hoy_estable('alcohol')
        t, _ = hoy_peor('tabaco')
        s.contexto.add_init_script(sembrar(entradas=habituales('alcohol') + a + habituales('tabaco') + t, ajustes=ajustes_de('moderar', 'alcohol')))
        p = abrir(s, ahora)
        bien &= comprobar(frase(p) == FRASE['plan'], 'con alcohol, hoy como siempre: la frase del plan')
        for nombre, esperado, descripcion in [('Tabaco o vapeo', FRASE['tropiezo_otro'], 'con tabaco, hoy «peor»: «Un desliz…»'), ('Juego o apuestas', FRASE['sin_datos'], 'con juego, sin datos: lo de reunir datos'), ('Alcohol', FRASE['plan'], 'de vuelta al alcohol: la del plan')]:
            p.locator('.chip-habito').click()
            esperar_hoja(p)
            hoja(p).locator('.fila-opcion', has_text=nombre).click()
            esperar_cierre(p)
            bien &= comprobar(frase(p) == esperado, f'{descripcion} · {frase(p)}')
            if nombre == 'Juego o apuestas':
                bien &= comprobar(enlace(p).is_hidden(), 'y sin enlace')
        bien &= limpia(s, 'cambiar de hábito')

    # Cambiar la intención en Yo: Moderar → Entender → Observar → Moderar
    with navegador(base) as s:
        p = pagina(s, 'moderar', 'peor')
        bien &= comprobar(frase(p) == FRASE['tropiezo'], 'Moderar, hoy «peor»: el tropiezo')
        for nombre, esperado, descripcion in [('Entender mis porqués', FRASE['senales'], 'Entender: las señales'), ('Observar', None, 'Observar: no se ve'), ('Moderar', FRASE['tropiezo'], 'otra vez Moderar: el tropiezo')]:
            ir_a(p, 'yo')
            p.locator('.ajuste-fila', has=p.locator('.ajuste-nombre', has_text=re.compile('^Intención$'))).click()
            esperar_hoja(p)
            hoja(p).locator('.fila-opcion', has_text=nombre).click()
            esperar_cierre(p)
            ir_a(p, 'hoy')
            bien &= comprobar(frase(p) == esperado, f'{descripcion} · {frase(p)}')
        bien &= limpia(s, 'cambiar de intención')

    # ======================================================================
    # 8. Tamaños
    # ======================================================================
    for ancho, alto, escala, nombre in [(320, 568, 'x', 'Muy grande'), (390, 844, 'g', 'Grande'), (1024, 768, 'n', 'Normal')]:
        for cual in ('con datos', 'sin datos y con Guiño'):
            with navegador(base, ancho=ancho, alto=alto) as s:
                if cual == 'con datos':
                    p = pagina(s, 'entender', 'peor', escala=escala)
                else:
                    s.contexto.add_init_script(sembrar(ajustes=ajustes_de('entender', escala=escala, guinos=True)))
                    p = abrir(s, cuando(25, 10))
                p.evaluate("document.querySelector('.hoy-cuerpo').scrollTop = 99999")
                m = p.evaluate(
                    """(() => {
                    const caja = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { izq: r.left, der: r.right, arriba: r.top, abajo: r.bottom, alto: r.height }; };
                    const texto = document.querySelector('.ciencia-hoy-texto');
                    const c = document.querySelector('.ciencia-hoy');
                    return { caja: caja('.ciencia-hoy'), enlace: caja('.ciencia-hoy .enlace-ciencia'), barra: caja('#pestanas'), ancho: window.innerWidth,
                             textoCabe: texto.scrollWidth <= texto.clientWidth + 1, cajaCabe: c.scrollWidth <= c.clientWidth + 1 };
                })()"""
                )
                etiqueta = f'{ancho}×{alto}, letra {nombre}, {cual}'
                bien &= comprobar(m['caja']['izq'] >= -0.5 and m['caja']['der'] <= m['ancho'] + 0.5 and m['textoCabe'] and m['cajaCabe'] and sin_desborde(p), f'{etiqueta}: el cuadro cabe, sin desbordar · {m["caja"]}')
                bien &= comprobar(m['caja']['abajo'] <= m['barra']['arriba'] + 1, f'{etiqueta}: al llegar al final se ve el cuadro entero por encima de la barra')
                if cual == 'con datos':
                    bien &= comprobar(m['enlace'] is not None and m['enlace']['alto'] >= 44 and m['enlace']['izq'] >= -0.5 and m['enlace']['der'] <= m['ancho'] + 0.5, f'{etiqueta}: el enlace mide 44 px o más y cabe · {m["enlace"]}')
                if ancho == 320:
                    p.screenshot(path=str(CAPTURAS / f'8_320_muy_grande_{"datos" if cual == "con datos" else "guino"}.png'))
                bien &= limpia(s, etiqueta)

print('\nRESULTADO:', 'TODO BIEN' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
