"""Prueba de lo que se añadió a Hoy después de su primera versión, en un Chrome real con pantalla de móvil. Se va completando paso a paso:
  1. El chip «Alcohol · Observar» de la cabecera: es un botón que abre «Cambiar de hábito» (la misma hoja que en Yo), cambia el hábito de Hoy en el momento,
     tiene nombre para lectores de pantalla con hábito e intención, devuelve el foco, no cambia nada si falla el guardado y cabe con letra «Muy grande».
Datos inventados y hora controlada: miércoles 25 de noviembre de 2026, 10:00 en Madrid (la hora de la página está parada y solo avanza si la prueba la mueve).
Todas las cuentas están hechas a mano (ver más abajo).
Uso: python3 tools/probar_hoy_resto.py [carpeta_para_capturas]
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


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_hoy_resto')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
UN_SEGUNDO = datetime.timedelta(seconds=1)


def cuando(d, h, m=0, s=0):
    return datetime.datetime(2026, 11, d, h, m, s, tzinfo=MADRID)


def ms(a, m, d, h=0, mi=0):
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


AHORA = cuando(25, 10)


def reg(i, ts, habito='alcohol'):
    return {'id': f'r{i}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


# Alcohol: el último, ayer a las 22:00 (hace 12 h). Tabaco: el último, hoy a las 08:00 (hace 2 h).
REGISTROS = [reg(1, ms(2026, 11, 24, 21)), reg(2, ms(2026, 11, 24, 22)), reg(3, ms(2026, 11, 25, 8), 'tabaco')]
SERIE = {'habito': 'alcohol', 'intencion': 'observar'}
NO_SE_PUDO_GUARDAR = 'No se ha podido guardar el cambio. Revisa que el navegador deje a la app guardar datos.'


def sembrar(entradas=None, ajustes=None, sin_guardar=False):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez y, si se pide, hace que guardar falle como con el almacenamiento lleno."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes)]:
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


def boton(p, nombre, dentro=None):
    return (dentro or p).get_by_role('button', name=nombre, exact=True)


def chip(p):
    return p.locator('.chip-habito')


def sin_desborde(p):
    return p.evaluate("(() => { const e = document.getElementById('pantalla'); return e.scrollWidth <= e.clientWidth + 1; })()")


def foco_en_el_chip(p):
    return p.evaluate("document.activeElement === document.querySelector('.chip-habito')")


def limpia(s, nombre):
    """Sin errores de consola ni de página y sin peticiones fuera del propio origen en toda la sesión."""
    ok = comprobar(s.errores == [], f'{nombre}: sin errores de consola ni de página {s.errores[:2]}')
    return comprobar(s.fuera_de_origen() == [], f'{nombre}: ninguna petición fuera de su propio origen {s.fuera_de_origen()[:2]}') and ok


with servidor() as base:
    # ======================================================================
    # 1. El chip de la cabecera abre «Cambiar de hábito»
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE))
        p = abrir(s)
        c = chip(p)
        bien &= comprobar(c.count() == 1 and c.evaluate('e => e.tagName') == 'BUTTON' and c.get_attribute('type') == 'button', 'El chip de la cabecera es un botón')
        bien &= comprobar(limpio(c.inner_text()) == 'Alcohol · Observar', f'dice «Alcohol · Observar» · {limpio(c.inner_text())}')
        bien &= comprobar(c.get_attribute('aria-label') == 'Cambiar de hábito. Ahora: Alcohol, intención Observar', f'y su nombre para lectores de pantalla dice qué hace y cómo está · {c.get_attribute("aria-label")}')
        bien &= comprobar(c.bounding_box()['height'] >= 44, f'mide al menos 44 px de alto · {c.bounding_box()["height"]}')
        bien &= comprobar(c.evaluate("e => getComputedStyle(e).cursor") == 'pointer', 'con el cursor de botón')
        bien &= comprobar(p.locator('.chip-habito .punto').get_attribute('aria-hidden') == 'true', 'el punto de color es decorativo')
        p.keyboard.press('Tab')
        bien &= comprobar(foco_en_el_chip(p), 'con el teclado, es lo primero que se alcanza en Hoy')
        p.keyboard.press('Enter')
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Cambiar de hábito' and limpio(h.locator('.hoja-sub').inner_text()) == 'Un hábito activo a la vez. Los datos de cada uno se guardan por separado.', 'Intro abre la hoja «Cambiar de hábito» con su frase')
        bien &= comprobar([limpio(x.inner_text()) for x in h.locator('.opcion-nombre').all()] == ['Alcohol', 'Tabaco o vapeo', 'Juego o apuestas', 'Otro hábito'], 'con los cuatro hábitos')
        bien &= comprobar([limpio(x.locator('.opcion-nombre').inner_text()) for x in h.locator('.fila-opcion[aria-pressed="true"]').all()] == ['Alcohol'], 'y el de ahora marcado')
        p.screenshot(path=str(CAPTURAS / '1_hoja_habito.png'))
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(foco_en_el_chip(p), 'Escape cierra la hoja y el foco vuelve al chip')
        bien &= comprobar(guardado(p) == SERIE and aviso(p) is None, 'sin cambiar nada ni avisar')

        # Cancelar.
        c.click()
        esperar_hoja(p)
        boton(p, 'Cancelar', hoja(p)).click()
        esperar_cierre(p)
        bien &= comprobar(guardado(p) == SERIE and aviso(p) is None and foco_en_el_chip(p), 'Cancelar: no cambia nada, no avisa y el foco vuelve al chip')

        # Elegir el que ya está.
        c.click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Alcohol').click()
        esperar_cierre(p)
        bien &= comprobar(guardado(p) == SERIE and aviso(p) is None, 'Elegir el hábito que ya está activo: cierra, no guarda y no avisa')

        # Cambiar de hábito: Hoy se rehace en el momento con los datos del nuevo.
        antes = p.get_by_role('button', name=re.compile('^Registrar ahora')).get_attribute('aria-label')
        bien &= comprobar(antes == 'Registrar ahora. Han pasado 12 h desde el último registro.', f'con Alcohol, el último registro fue hace 12 h · {antes}')
        c.click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Tabaco o vapeo').click()
        esperar_cierre(p)
        bien &= comprobar(aviso(p) == 'Hábito activo: Tabaco o vapeo.', f'Elegir Tabaco: aviso «Hábito activo: Tabaco o vapeo.» · {aviso(p)}')
        bien &= comprobar(limpio(c.inner_text()) == 'Tabaco · Observar' and c.get_attribute('aria-label') == 'Cambiar de hábito. Ahora: Tabaco o vapeo, intención Observar', f'el chip cambia sin recargar y su nombre también · {limpio(c.inner_text())}')
        despues = p.get_by_role('button', name=re.compile('^Registrar ahora')).get_attribute('aria-label')
        bien &= comprobar(despues == 'Registrar ahora. Han pasado 2 h desde el último registro.', f'y Hoy pasa a los datos de Tabaco (último registro hace 2 h) · {despues}')
        bien &= comprobar(guardado(p)['habito'] == 'tabaco' and guardado(p, 'marea_entradas_v1') == REGISTROS, 'se guarda el hábito y los registros no se tocan')
        bien &= comprobar(foco_en_el_chip(p), 'el foco vuelve al chip')
        p.reload()
        p.wait_for_selector('.hoy')
        bien &= comprobar(limpio(chip(p).inner_text()) == 'Tabaco · Observar', 'al recargar sigue el hábito elegido')
        bien &= limpia(s, 'chip')

    # Sin poder guardar: lo dice dentro de la hoja y no cambia nada.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, sin_guardar=True))
        p = abrir(s)
        chip(p).click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Juego o apuestas').click()
        p.wait_for_selector('dialog.hoja[open] .hoja-error')
        bien &= comprobar(limpio(hoja(p).locator('.hoja-error').inner_text()) == NO_SE_PUDO_GUARDAR, 'Si no se puede guardar, la hoja lo dice dentro y no se cierra')
        bien &= comprobar(limpio(chip(p).inner_text()) == 'Alcohol · Observar' and p.locator('dialog.hoja[open]').count() == 1, 'y Hoy sigue con el hábito de antes')
        bien &= comprobar(guardado(p) == SERIE, 'sin cambiar lo guardado')
        bien &= limpia(s, 'sin poder guardar')

    # Otras intenciones y valores raros.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={'habito': 'juego', 'intencion': 'entender'}))
        p = abrir(s)
        bien &= comprobar(limpio(chip(p).inner_text()) == 'Juego · Entender' and chip(p).get_attribute('aria-label') == 'Cambiar de hábito. Ahora: Juego o apuestas, intención Entender mis porqués', f'Con Juego y «Entender mis porqués»: nombre corto a la vista, nombre largo en la etiqueta · {limpio(chip(p).inner_text())}')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={'habito': 'xx', 'intencion': 'yy'}))
        p = abrir(s)
        bien &= comprobar(limpio(chip(p).inner_text()) == 'Hábito · Intención' and chip(p).get_attribute('aria-label') == 'Cambiar de hábito. Ahora: Hábito, intención Intención', 'Con un hábito y una intención guardados que no existen, el chip no se rompe')
        chip(p).click()
        esperar_hoja(p)
        bien &= comprobar(p.locator('dialog.hoja[open] .fila-opcion[aria-pressed="true"]').count() == 0, 'la hoja se abre sin ningún hábito marcado')
        bien &= limpia(s, 'valores raros')

    # Tamaños: móvil pequeño con letra «Muy grande», móvil normal con «Grande» y tableta.
    for ancho, alto, escala, nombre in [(320, 568, 'x', 'Muy grande'), (390, 844, 'g', 'Grande'), (1024, 768, 'n', 'Normal')]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={'habito': 'juego', 'intencion': 'entender', 'escala': escala}))
            p = abrir(s)
            m = p.evaluate("""(() => {
                const c = document.querySelector('.chip-habito').getBoundingClientRect();
                const f = document.querySelector('.hoy-fecha').getBoundingClientRect();
                return { izq: c.left, der: c.right, alto: c.height, fizq: f.left, fder: f.right, pantalla: window.innerWidth };
            })()""")
            bien &= comprobar(m['izq'] >= -0.5 and m['der'] <= m['pantalla'] + 0.5 and m['fder'] <= m['pantalla'] + 0.5 and m['alto'] >= 44 and sin_desborde(p), f'{ancho}×{alto}, letra {nombre}: el chip y la fecha caben, sin desbordar, y el chip mide 44 px o más · {m}')
            bien &= comprobar(m['izq'] < m['fizq'] or m['der'] <= m['fizq'] + 1, f'{ancho}×{alto}, letra {nombre}: el chip va a la izquierda de la fecha (o encima, si no caben en una línea)')
            if ancho == 320:
                p.screenshot(path=str(CAPTURAS / '1_chip_320_muy_grande.png'))

print('\nRESULTADO:', 'TODO BIEN' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
