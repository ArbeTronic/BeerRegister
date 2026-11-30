"""Prueba de lo que se añadió a Hoy después de su primera versión, en un Chrome real con pantalla de móvil. Se va completando paso a paso:
  1. El chip «Alcohol · Observar» de la cabecera: es un botón que abre «Cambiar de hábito» (la misma hoja que en Yo), cambia el hábito de Hoy en el momento,
     tiene nombre para lectores de pantalla con hábito e intención, devuelve el foco, no cambia nada si falla el guardado y cabe con letra «Muy grande».
  2. El antojo: el botón «Tengo un antojo ahora» (después de «Registrar ahora»), la etiqueta de una espera en curso o terminada con su cuenta atrás, lo que pasa
     cuando la espera termina (también con la app cerrada), «He bebido: registrarlo» desde la hoja, la tarjeta «Tu plan» con el primer plan de cada hábito
     y «Ver mis planes» (lleva a Rumbo), con el humor apagado de verdad aunque el usuario lo haya encendido, en tres tamaños y sin dejar nada corriendo al salir de Hoy.
  3. El «Dato de salud»: solo con alcohol, «Dejarlo» y 4 semanas de datos casi diarios; «Ver ayuda» lleva a Apoyo y abre la ayuda; «Entendido» lo cierra para siempre
     (y dice dónde volver a leerlo), sin humor y en tres tamaños.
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
MIN = 60000
T0 = int(AHORA.astimezone(datetime.timezone.utc).timestamp() * 1000) + 1000  # la hora de la página nada más abrirla: 10:00:01
DEJARLO = {'habito': 'alcohol', 'intencion': 'dejarlo'}
TEXTO_AVISO = 'Si has bebido casi a diario durante mucho tiempo, dejarlo de golpe puede provocar síntomas de abstinencia. Es mejor hacerlo con apoyo médico.'
AVISO_CERRADO = 'Vale. Lo puedes volver a leer en Apoyo, en «Ayuda profesional».'


def cada_dia(habito='alcohol', dias=36):
    """Un registro cada día a las 21:00, del 20 de octubre al 24 de noviembre (36 días seguidos: más de las 4 semanas completas de datos que pide el aviso)."""
    ini = datetime.datetime(2026, 10, 20, 21, tzinfo=MADRID)
    return [reg(100 + i, int((ini + datetime.timedelta(days=i)).timestamp() * 1000), habito) for i in range(dias)]


PLAN_1 = {'id': 'pl1', 'cuando': 'me apetezca una cerveza al salir del trabajo', 'entonces': 'daré un paseo de diez minutos', 'origen': 'propio'}
PLAN_2 = {'id': 'pl2', 'cuando': 'esté nervioso', 'entonces': 'llamaré a alguien', 'origen': 'propio'}
PLAN_TABACO = {'id': 'pl3', 'cuando': 'quiera fumar tras el café', 'entonces': 'mastico chicle', 'origen': 'propio'}
PLAN_LARGO = {'id': 'pl4', 'cuando': 'electroencefalografista' * 3, 'entonces': 'respiro', 'origen': 'propio'}
RUMBO = {'alcohol': {'planes': [PLAN_1, PLAN_2]}, 'tabaco': {'planes': [PLAN_TABACO]}}
TEXTO_PLAN_1 = 'Si me apetezca una cerveza al salir del trabajo, entonces daré un paseo de diez minutos.'
TEXTO_PLAN_TABACO = 'Si quiera fumar tras el café, entonces mastico chicle.'


def espera_de(inicio, minutos, habito='alcohol', registrada=False):
    return {'inicio': inicio, 'fin': inicio + minutos * MIN, 'minutos': minutos, 'habito': habito, 'intensidad': None, 'registrada': registrada}


def sembrar(entradas=None, ajustes=None, sin_guardar=False, rumbo=None, apoyo=None):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez y, si se pide, hace que guardar falle como con el almacenamiento lleno."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes), ('marea_rumbo_v1', rumbo), ('marea_apoyo_v1', apoyo)]:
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


def abrir(s, ruta='/index.html#hoy', clase='hoy', ahora=AHORA, antes=None):
    """Una página de la app. La hora está parada en `ahora` + 1 s y solo avanza con p.clock.run_for o p.clock.fast_forward.
    `antes(p)` prepara la página después de parar el reloj y antes de cargar la app."""
    utc = ahora.astimezone(datetime.timezone.utc)
    p = s.contexto.new_page()
    p.clock.install(time=utc)
    p.clock.pause_at(utc + UN_SEGUNDO)
    if antes:
        antes(p)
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


def apoyo(p):
    """Lo guardado de Apoyo (o un diccionario vacío)."""
    return guardado(p, 'marea_apoyo_v1') or {}


def cuerpo(p):
    """Los hijos de Hoy, en orden: (clase, oculto)."""
    return p.evaluate("[...document.querySelectorAll('.hoy-cuerpo > *')].map((e) => [e.className, e.hidden])")


def boton_antojo(p):
    return p.locator('.boton-antojo')


def etiqueta_espera(p):
    return p.locator('.hoy .chip-espera')


def texto_espera(p):
    """La primera línea de la etiqueta de la espera; None si no se ve."""
    e = etiqueta_espera(p)
    return limpio(e.locator('.chip-espera-titulo').text_content()) if e.is_visible() else None


def plan_hoy(p):
    return p.locator('.plan-hoy')


def aviso_salud(p):
    return p.locator('.aviso-salud')


def foco_en(p, selector):
    return p.evaluate(f"document.activeElement === document.querySelector('{selector}')")


def reloj_ms(p):
    return p.evaluate('Date.now()')


CONTAR_TEMPORIZADORES = """(() => {
  const vivos = new Map();
  const poner = window.setInterval.bind(window);
  const quitar = window.clearInterval.bind(window);
  window.setInterval = (f, t, ...r) => { const id = poner(f, t, ...r); vivos.set(id, t); return id; };
  window.clearInterval = (id) => { vivos.delete(id); return quitar(id); };
  window.__de_un_segundo = () => [...vivos.values()].filter((t) => t === 1000).length;
})()"""


def contar_temporizadores(p):
    p.add_init_script(CONTAR_TEMPORIZADORES)


def de_un_segundo(p):
    """Cuántos temporizadores de 1 s hay vivos ahora mismo en la página."""
    return p.evaluate('window.__de_un_segundo()')


def tiempo_hoja(p):
    """(la cifra del anillo, la palabra de debajo) de la hoja del antojo."""
    h = hoja(p)
    return limpio(h.locator('.anillo-tiempo').inner_text()), limpio(h.locator('.anillo-sub').inner_text())


def ir_a(p, pestana):
    """Toca una pestaña de la barra de abajo."""
    p.locator(f'button[data-id="{pestana}"]').click()
    p.wait_for_selector('.' + pestana)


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

    # ======================================================================
    # 2. El antojo en Hoy: «Tengo un antojo ahora», la etiqueta de la espera y «Tu plan»
    # ======================================================================
    # 2a. Con plan y sin espera: qué hay, en qué orden y cómo se ve
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO))
        p = abrir(s)
        orden = cuerpo(p)
        bien &= comprobar([c for c, _ in orden] == ['chequeo-tarjeta', 'tarjetas', 'franja', 'indicador', 'registrar-zona', 'boton-antojo', 'chip-espera', 'plan-hoy', 'retraso', 'aviso-salud', 'ciencia-hoy'], f'Hoy, de arriba abajo: …, «Registrar ahora», «Tengo un antojo ahora», etiqueta de la espera, «Tu plan», registro con retraso, «Dato de salud» y «Ciencia en pequeño» (ocultos) · {[c for c, _ in orden]}')
        bien &= comprobar({c: o for c, o in orden if c in ('boton-antojo', 'chip-espera', 'plan-hoy', 'retraso')} == {'boton-antojo': False, 'chip-espera': True, 'plan-hoy': False, 'retraso': False}, 'sin espera, la etiqueta no se ve; el botón, el plan y el registro con retraso sí')
        b = boton_antojo(p)
        bien &= comprobar(b.count() == 1 and b.evaluate('e => e.tagName') == 'BUTTON' and b.get_attribute('type') == 'button', 'El botón del antojo es un botón')
        bien &= comprobar(limpio(b.inner_text()) == 'Tengo un antojo ahora' and p.get_by_role('button', name='Tengo un antojo ahora', exact=True).count() == 1, 'dice «Tengo un antojo ahora» y ese es también su nombre para lectores de pantalla')
        bien &= comprobar(b.locator('svg').count() == 1 and b.locator('svg').get_attribute('aria-hidden') == 'true' and b.locator('svg').get_attribute('focusable') == 'false', 'el dibujo de la ola es decorativo')
        caja = b.bounding_box()
        bien &= comprobar(caja['height'] >= 52 and b.evaluate('e => getComputedStyle(e).cursor') == 'pointer', f'mide 52 px o más de alto y tiene el cursor de botón · {caja["height"]}')
        bien &= comprobar(b.evaluate("e => e.closest('.registrar-zona') === null") and p.locator('.registrar-zona').evaluate('e => getComputedStyle(e).position') == 'sticky', '«Registrar ahora» sigue siendo lo único pegado abajo: el botón del antojo va aparte, después')
        pl = plan_hoy(p)
        bien &= comprobar(pl.is_visible() and pl.get_attribute('role') == 'group' and p.get_by_role('group', name='Tu plan', exact=True).count() == 1, 'La tarjeta «Tu plan» es un grupo con su nombre')
        bien &= comprobar(limpio(pl.locator('.plan-hoy-texto').inner_text()) == TEXTO_PLAN_1, f'dice el primer plan del usuario, tal cual · {limpio(pl.locator(".plan-hoy-texto").inner_text())}')
        bien &= comprobar('esté nervioso' not in limpio(pl.inner_text()), 'y solo ese: el segundo no sale')
        ver = boton(p, 'Ver mis planes', pl)
        bien &= comprobar(ver.is_visible() and ver.bounding_box()['height'] >= 44, 'con «Ver mis planes», que mide 44 px o más')
        bien &= comprobar(sin_desborde(p), 'sin desbordar por los lados')
        # Teclado: «Registrar ahora» → «Tengo un antojo ahora» → «Ver mis planes» → el registro con retraso
        p.locator('.registrar').focus()
        p.keyboard.press('Tab')
        bien &= comprobar(foco_en(p, '.boton-antojo'), 'Con el teclado, tras «Registrar ahora» viene «Tengo un antojo ahora»')
        p.keyboard.press('Tab')
        bien &= comprobar(p.evaluate("!!document.activeElement.closest('.plan-hoy')"), 'luego «Ver mis planes» (la etiqueta oculta de la espera no es una parada)')
        p.keyboard.press('Tab')
        bien &= comprobar(p.evaluate("!!document.activeElement.closest('.retraso')"), 'y después el registro con retraso')
        # La hoja
        b.click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(h.get_attribute('aria-label') == 'Tengo un antojo ahora' and limpio(h.locator('.hoja-titulo').inner_text()) == 'Tengo un antojo ahora', 'Tocarlo abre la hoja «Tengo un antojo ahora»')
        bien &= comprobar(tiempo_hoja(p) == ('10:00', 'de espera'), f'sin empezar: «10:00 de espera» · {tiempo_hoja(p)}')
        bien &= comprobar(limpio(h.locator('.antojo-plan-linea').first.inner_text()) == TEXTO_PLAN_1, 'su tarjeta «Tu plan» arranca con el mismo plan que Hoy')
        p.screenshot(path=str(CAPTURAS / '2_hoja_antojo.png'))
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(foco_en(p, '.boton-antojo'), 'Escape cierra la hoja y el foco vuelve al botón')
        bien &= comprobar(apoyo(p) == {} and etiqueta_espera(p).is_hidden(), 'abrirla y cerrarla sin empezar nada no guarda nada')
        bien &= limpia(s, 'antojo sin espera')

    # 2b. Una espera desde Hoy: empieza en la hoja y sigue en la etiqueta, con su cuenta atrás
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO))
        p = abrir(s)
        boton_antojo(p).click()
        esperar_hoja(p)
        t_inicio = reloj_ms(p)
        boton(p, 'Empezar la espera', hoja(p)).click()
        bien &= comprobar(t_inicio == T0 and apoyo(p).get('espera') == espera_de(T0, 10), f'Empezar: se guarda la espera de 10 min desde las 10:00:01 · {apoyo(p).get("espera")}')
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 10:00', f'Al cerrar la hoja, Hoy enseña «Espera en curso · 10:00» · {texto_espera(p)}')
        bien &= comprobar(limpio(etiqueta_espera(p).locator('.chip-espera-sub').inner_text()) == 'Toca para volver a la espera.', 'con su frase «Toca para volver a la espera.»')
        bien &= comprobar([c for c, o in cuerpo(p) if not o][-4:] == ['boton-antojo', 'chip-espera', 'plan-hoy', 'retraso'], 'va justo debajo del botón del antojo y antes de «Tu plan»')
        bien &= comprobar(limpio(boton_antojo(p).inner_text()) == 'Tengo un antojo ahora' and foco_en(p, '.boton-antojo'), 'el botón sigue diciendo lo mismo y conserva el foco')
        p.screenshot(path=str(CAPTURAS / '2_espera_en_curso.png'))
        p.clock.run_for(1000)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 09:59', f'Un segundo después: 09:59 · {texto_espera(p)}')
        p.clock.run_for(59000)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 09:00', f'Un minuto después de empezar: 09:00 · {texto_espera(p)}')
        bien &= comprobar(apoyo(p).get('espera') == espera_de(T0, 10) and not apoyo(p).get('antojos'), 'la cuenta atrás no toca lo guardado')
        p.evaluate("(() => { window.__lecturas = 0; const g = Storage.prototype.getItem; Storage.prototype.getItem = function (...a) { window.__lecturas++; return g.apply(this, a); }; })()")
        p.clock.run_for(5000)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 08:55' and p.evaluate('window.__lecturas') == 0, f'y cada segundo solo se repinta la cuenta atrás: en 5 s, ninguna lectura de lo guardado · {texto_espera(p)}, {p.evaluate("window.__lecturas")} lecturas')
        etiqueta_espera(p).click()
        esperar_hoja(p)
        bien &= comprobar(tiempo_hoja(p) == ('08:55', 'quedan'), f'Tocar la etiqueta vuelve a la hoja, con la espera en curso: «08:55 quedan» · {tiempo_hoja(p)}')
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(foco_en(p, '.chip-espera'), 'y al cerrarla el foco vuelve a la etiqueta')
        p.clock.run_for(534000)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 00:01' and not apoyo(p).get('antojos'), f'A un segundo del final todavía no hay antojo anotado · {texto_espera(p)}')
        p.clock.run_for(1000)
        a = apoyo(p)
        bien &= comprobar(texto_espera(p) == 'Espera terminada · 10 min' and limpio(etiqueta_espera(p).locator('.chip-espera-sub').inner_text()) == 'Toca para ver cómo va.', f'Al terminar: «Espera terminada · 10 min» y «Toca para ver cómo va.» · {texto_espera(p)}')
        bien &= comprobar(len(a.get('antojos', [])) == 1 and a['antojos'][0]['ts'] == T0 and a['antojos'][0]['minutos'] == 10 and a['antojos'][0]['como'] == 'fin' and a['antojos'][0]['habito'] == 'alcohol', f'y se anota en «Mis antojos» sin tocar nada (fin, 10 min, desde el inicio) · {a.get("antojos")}')
        bien &= comprobar(a['espera']['registrada'] is True, 'la espera queda marcada como anotada')
        p.clock.run_for(120000)
        bien &= comprobar(len(apoyo(p)['antojos']) == 1, 'dos minutos después, con varios refrescos, sigue habiendo uno solo')
        etiqueta_espera(p).click()
        esperar_hoja(p)
        bien &= comprobar(tiempo_hoja(p) == ('00:00', 'terminó'), f'La etiqueta abre la hoja de la espera terminada · {tiempo_hoja(p)}')
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(etiqueta_espera(p).is_hidden() and apoyo(p)['espera'] is None and len(apoyo(p)['antojos']) == 1, 'al salir de una espera terminada la etiqueta desaparece y el antojo se queda guardado')
        bien &= limpia(s, 'espera desde Hoy')

    # 2b-ter. El temporizador de la cuenta atrás (1 s) solo existe mientras hay una espera en curso
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO))
        p = abrir(s, antes=contar_temporizadores)
        bien &= comprobar(de_un_segundo(p) == 0, f'Sin espera, Hoy no tiene el temporizador de 1 s · {de_un_segundo(p)}')
        p.clock.run_for(90000)
        bien &= comprobar(de_un_segundo(p) == 0, f'y sigue sin él pasado un rato, con varios refrescos · {de_un_segundo(p)}')
        boton_antojo(p).click()
        esperar_hoja(p)
        boton(p, 'Empezar la espera', hoja(p)).click()
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(de_un_segundo(p) == 1, f'Al empezar una espera nace uno solo · {de_un_segundo(p)}')
        p.clock.run_for(30000)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 09:30' and de_un_segundo(p) == 1, f'y los refrescos de cada 30 s no crean más · {texto_espera(p)}, {de_un_segundo(p)}')
        p.clock.run_for(570000)
        bien &= comprobar(texto_espera(p) == 'Espera terminada · 10 min' and de_un_segundo(p) == 0, f'Al terminar la espera se retira solo · {texto_espera(p)}, {de_un_segundo(p)}')
        etiqueta_espera(p).click()
        esperar_hoja(p)
        p.keyboard.press('Escape')
        esperar_cierre(p)
        boton_antojo(p).click()
        esperar_hoja(p)
        boton(p, 'Empezar la espera', hoja(p)).click()
        p.keyboard.press('Escape')
        esperar_cierre(p)
        p.clock.run_for(3000)
        bien &= comprobar(de_un_segundo(p) == 1 and texto_espera(p) == 'Espera en curso · 09:57', f'Una segunda espera en la misma visita vuelve a tener su temporizador y su cuenta atrás · {de_un_segundo(p)}, {texto_espera(p)}')
        bien &= limpia(s, 'temporizador de 1 s: empezar y terminar')

    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO, apoyo={'espera': espera_de(T0 - 3 * MIN, 10)}))
        p = abrir(s, antes=contar_temporizadores)
        bien &= comprobar(de_un_segundo(p) == 1, f'Con una espera ya en curso al abrir Hoy, hay uno · {de_un_segundo(p)}')
        etiqueta_espera(p).click()
        esperar_hoja(p)
        boton(p, 'He bebido: registrarlo', hoja(p)).click()
        p.wait_for_selector('dialog.hoja[open][aria-label="Registro guardado"]')
        bien &= comprobar(apoyo(p)['espera'] is None and de_un_segundo(p) == 0, f'Al registrar desde la hoja la espera se acaba y el temporizador se retira · {de_un_segundo(p)}')
        bien &= limpia(s, 'temporizador de 1 s: registrar y terminar la espera')

    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO, apoyo={'espera': espera_de(T0 - 3 * MIN, 10)}))
        p = abrir(s, antes=contar_temporizadores)
        bien &= comprobar(de_un_segundo(p) == 1, f'Otra vez, con la espera en curso al abrir · {de_un_segundo(p)}')
        ir_a(p, 'espejo')
        bien &= comprobar(de_un_segundo(p) == 0, f'Al salir de Hoy no queda ninguno · {de_un_segundo(p)}')
        ir_a(p, 'hoy')
        bien &= comprobar(de_un_segundo(p) == 1 and texto_espera(p) == 'Espera en curso · 07:00', f'y al volver, con la espera todavía en curso, hay uno solo · {de_un_segundo(p)}, {texto_espera(p)}')
        bien &= limpia(s, 'temporizador de 1 s: salir de Hoy y volver')

    # 2b-bis. Una espera que termina a los 7 s de abrir Hoy (no cae en el refresco de cada 30 s): Hoy se entera en el momento
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO, apoyo={'espera': espera_de(T0 + 7000 - 10 * MIN, 10)}))
        p = abrir(s)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 00:07' and not apoyo(p).get('antojos'), f'Con una espera que acaba dentro de 7 s: «00:07», todavía sin antojo anotado · {texto_espera(p)}')
        p.clock.run_for(6000)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 00:01' and not apoyo(p).get('antojos'), f'A 1 s del final sigue en curso · {texto_espera(p)}')
        p.clock.run_for(1000)
        a = apoyo(p)
        bien &= comprobar(texto_espera(p) == 'Espera terminada · 10 min' and len(a.get('antojos', [])) == 1 and a['antojos'][0]['como'] == 'fin', f'Al llegar la hora, Hoy la anota en ese segundo, sin esperar al refresco de cada 30 s · {texto_espera(p)}, {a.get("antojos")}')
        bien &= limpia(s, 'espera que termina viendo Hoy')

    # 2c. «He bebido: registrarlo» desde la hoja, con una espera en curso: Hoy se pone al día
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO, apoyo={'espera': espera_de(T0 - 3 * MIN, 10)}))
        p = abrir(s)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 07:00', f'Con una espera empezada hace 3 min: «Espera en curso · 07:00» · {texto_espera(p)}')
        antes = p.locator('.registrar').get_attribute('aria-label')
        etiqueta_espera(p).click()
        esperar_hoja(p)
        boton(p, 'He bebido: registrarlo', hoja(p)).click()
        p.wait_for_selector('dialog.hoja[open][aria-label="Registro guardado"]')
        nuevos = [r for r in guardado(p, 'marea_entradas_v1') if r['id'] not in ('r1', 'r2', 'r3')]
        bien &= comprobar(len(nuevos) == 1 and nuevos[0]['tipo'] == 'registro' and nuevos[0]['habito'] == 'alcohol' and nuevos[0]['ts'] == T0, f'Se anota un registro de alcohol en ese momento · {nuevos}')
        a = apoyo(p)
        bien &= comprobar(a['espera'] is None and len(a['antojos']) == 1 and a['antojos'][0]['como'] == 'registro' and a['antojos'][0]['minutos'] == 3 and a['antojos'][0]['ts'] == T0 - 3 * MIN, f'y la espera queda en «Mis antojos» como «Después lo registré» (3 min) · {a.get("antojos")}')
        bien &= comprobar(etiqueta_espera(p).count() == 1 and p.locator('.hoy .chip-espera').evaluate('e => e.hidden'), 'Hoy, debajo de la hoja, ya no enseña la etiqueta')
        despues = p.locator('.registrar').get_attribute('aria-label')
        bien &= comprobar(antes == 'Registrar ahora. Han pasado 12 h desde el último registro.' and despues == 'Registrar ahora. Han pasado 0 min desde el último registro.', f'y «Registrar ahora» cuenta desde el registro nuevo · {antes} → {despues}')
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= limpia(s, 'registrar desde la hoja del antojo')

    # 2d. La espera terminó con la app cerrada: al abrir Hoy se anota, una sola vez
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO, apoyo={'espera': espera_de(T0 - 12 * MIN, 10)}))
        p = abrir(s)
        a = apoyo(p)
        bien &= comprobar(len(a.get('antojos', [])) == 1 and a['antojos'][0]['ts'] == T0 - 12 * MIN and a['antojos'][0]['minutos'] == 10 and a['antojos'][0]['como'] == 'fin' and a['antojos'][0]['habito'] == 'alcohol' and a['espera']['registrada'] is True, f'Al abrir Hoy se anota lo que terminó con la app cerrada (fin, 10 min, desde el inicio) · {a.get("antojos")}')
        bien &= comprobar(texto_espera(p) == 'Espera terminada · 10 min', f'y la etiqueta dice «Espera terminada · 10 min» · {texto_espera(p)}')
        p.reload()
        p.wait_for_selector('.hoy')
        bien &= comprobar(len(apoyo(p)['antojos']) == 1, 'abrir Hoy otra vez no lo duplica')
        bien &= limpia(s, 'espera terminada con la app cerrada')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO, apoyo={'espera': espera_de(T0 - 2 * MIN, 15, habito='tabaco')}))
        p = abrir(s)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 13:00', f'Con Alcohol activo se ve la espera empezada con Tabaco: la espera es una sola, como en Apoyo · {texto_espera(p)}')

    # 2e. «Tu plan»: el de cada hábito, y nada si no hay; «Ver mis planes» lleva a Rumbo
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO))
        p = abrir(s)
        chip(p).click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Tabaco o vapeo').click()
        esperar_cierre(p)
        bien &= comprobar(plan_hoy(p).is_visible() and limpio(plan_hoy(p).locator('.plan-hoy-texto').inner_text()) == TEXTO_PLAN_TABACO, f'Al cambiar a Tabaco, Hoy enseña el plan de Tabaco al momento · {limpio(plan_hoy(p).locator(".plan-hoy-texto").inner_text())}')
        chip(p).click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Juego o apuestas').click()
        esperar_cierre(p)
        bien &= comprobar(plan_hoy(p).is_hidden() and p.get_by_role('group', name='Tu plan', exact=True).count() == 0, 'Con un hábito sin planes la tarjeta desaparece, sin dejar hueco ni rótulo suelto')
        bien &= comprobar([c for c, o in cuerpo(p) if not o][-3:] == ['registrar-zona', 'boton-antojo', 'retraso'], 'y el botón del antojo sigue ahí, con el registro con retraso justo debajo')
        chip(p).click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Alcohol').click()
        esperar_cierre(p)
        bien &= comprobar(limpio(plan_hoy(p).locator('.plan-hoy-texto').inner_text()) == TEXTO_PLAN_1, 'al volver a Alcohol vuelve su plan')
        boton(p, 'Ver mis planes', plan_hoy(p)).click()
        p.wait_for_selector('.rumbo')
        bien &= comprobar(p.evaluate('location.hash') == '#rumbo' and p.locator('.rumbo h1').inner_text() == 'Rumbo' and p.locator('.hoy').count() == 0, '«Ver mis planes» de Hoy abre Rumbo')
        bien &= comprobar(p.locator('button[data-id="rumbo"]').get_attribute('aria-current') == 'page' and p.locator('button[data-id="hoy"]').get_attribute('aria-current') == 'false', 'la barra de abajo marca Rumbo')
        bien &= comprobar(foco_en(p, '#pantalla'), 'y el foco pasa a la pantalla nueva, como con la barra de abajo')
        bien &= limpia(s, 'plan')
    # Desde la hoja del antojo (con plan y sin él)
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO))
        p = abrir(s)
        boton_antojo(p).click()
        esperar_hoja(p)
        boton(p, 'Ver mis planes', hoja(p)).click()
        p.wait_for_selector('.rumbo')
        esperar_cierre(p)
        bien &= comprobar(p.evaluate('location.hash') == '#rumbo' and p.locator('dialog.hoja[open]').count() == 0, 'Desde la hoja del antojo, «Ver mis planes» la cierra y abre Rumbo (la hoja recibe el mismo «ir a» que Hoy)')
        bien &= limpia(s, 'ver planes desde la hoja')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo={'alcohol': {'planes': []}}))
        p = abrir(s)
        bien &= comprobar(plan_hoy(p).is_hidden(), 'Sin ningún plan, «Tu plan» no sale en Hoy (nada de «todavía no tienes»: Hoy no regaña)')
        boton_antojo(p).click()
        esperar_hoja(p)
        boton(p, 'Crear un plan', hoja(p)).click()
        p.wait_for_selector('.rumbo')
        esperar_cierre(p)
        bien &= comprobar(p.evaluate('location.hash') == '#rumbo', 'y en la hoja, «Crear un plan» lleva a Rumbo')
        bien &= limpia(s, 'crear un plan desde la hoja')
    # Sin «ir a», el enlace no se ofrece (no se enseña un botón que no lleva a ningún sitio)
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO))
        p = abrir(s)
        oculto = p.evaluate("import('/js/hoy-antojo.js').then((m) => m.crearAntojoDeHoy({}).nodos[2].querySelector('.enlace').hidden)")
        bien &= comprobar(oculto is True, 'Si no hay a dónde ir, «Ver mis planes» no se ofrece')

    # 2f. Aunque el humor esté encendido, aquí no hay «Guiño»: un antojo no es sitio para bromas
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**SERIE, 'guinos': True}, rumbo=RUMBO, apoyo={'espera': espera_de(T0 - 1 * MIN, 5)}))
        p = abrir(s)
        bien &= comprobar(p.locator('.boton-antojo .guino, .chip-espera .guino, .plan-hoy .guino').count() == 0 and p.locator('.boton-antojo, .chip-espera, .plan-hoy').count() == 3, 'Con el humor encendido, ni el botón, ni la etiqueta de la espera ni «Tu plan» llevan «Guiño»')
        boton_antojo(p).click()
        esperar_hoja(p)
        bien &= comprobar(hoja(p).locator('.guino').count() == 0, 'ni la hoja del antojo')
        bien &= limpia(s, 'sin humor en el antojo')

    # 2g. Al salir de Hoy no queda nada corriendo: aunque la espera termine, no se escribe nada hasta volver
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE, rumbo=RUMBO, apoyo={'espera': espera_de(T0 - 1 * MIN, 5)}))
        p = abrir(s)
        bien &= comprobar(texto_espera(p) == 'Espera en curso · 04:00', f'Con una espera de 5 min empezada hace 1: quedan 4 · {texto_espera(p)}')
        ir_a(p, 'espejo')
        p.clock.run_for(6 * MIN)
        a = apoyo(p)
        bien &= comprobar(not a.get('antojos') and a['espera']['registrada'] is False, 'Mientras se está en otra pestaña, aunque la espera termine, Hoy no escribe nada (sus relojes se paran al salir)')
        ir_a(p, 'hoy')
        a = apoyo(p)
        bien &= comprobar(len(a['antojos']) == 1 and a['antojos'][0]['como'] == 'fin' and a['antojos'][0]['minutos'] == 5 and a['antojos'][0]['ts'] == T0 - MIN, f'Al volver a Hoy se anota, una vez · {a.get("antojos")}')
        bien &= comprobar(texto_espera(p) == 'Espera terminada · 5 min', f'y la etiqueta lo dice · {texto_espera(p)}')
        bien &= limpia(s, 'salir y volver a Hoy')

    # 2h. Tamaños: móvil pequeño con letra «Muy grande», móvil normal con «Grande» y tableta, con un plan de una sola palabra larguísima y una espera en curso
    for ancho, alto, escala, nombre in [(320, 568, 'x', 'Muy grande'), (390, 844, 'g', 'Grande'), (1024, 768, 'n', 'Normal')]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes={**SERIE, 'escala': escala}, rumbo={'alcohol': {'planes': [PLAN_LARGO]}}, apoyo={'espera': espera_de(T0 - 1 * MIN, 10)}))
            p = abrir(s)
            m0 = p.evaluate("""(() => {
                const r = document.querySelector('.registrar').getBoundingClientRect();
                return { abajo: r.bottom, barra: document.getElementById('pestanas').getBoundingClientRect().top };
            })()""")
            bien &= comprobar(m0['abajo'] <= m0['barra'] + 1, f'{ancho}×{alto}, letra {nombre}: «Registrar ahora» sigue a la vista sin desplazar, justo encima de la barra · {m0}')
            p.evaluate("document.querySelector('.hoy-cuerpo').scrollTop = 99999")
            m = p.evaluate("""(() => {
                const caja = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { izq: r.left, der: r.right, arriba: r.top, abajo: r.bottom, alto: r.height }; };
                const texto = document.querySelector('.plan-hoy-texto');
                return {
                    boton: caja('.boton-antojo'), espera: caja('.chip-espera'), plan: caja('.plan-hoy'), ver: caja('.plan-hoy .enlace'), ultimo: caja('.retraso .atajo.periodo'),
                    barra: caja('#pestanas'), ancho: window.innerWidth, textoCabe: texto.scrollWidth <= texto.clientWidth + 1,
                };
            })()""")
            dentro = all(m[k]['izq'] >= -0.5 and m[k]['der'] <= m['ancho'] + 0.5 for k in ('boton', 'espera', 'plan', 'ver', 'ultimo'))
            bien &= comprobar(dentro and m['textoCabe'] and sin_desborde(p), f'{ancho}×{alto}, letra {nombre}: el botón, la etiqueta, «Tu plan» (con la palabra larga) y el resto caben, sin desbordar · {m}')
            bien &= comprobar(m['boton']['alto'] >= 52 and m['espera']['alto'] >= 56 and m['ver']['alto'] >= 44, f'{ancho}×{alto}, letra {nombre}: el botón mide 52 px o más, la etiqueta 56 o más y «Ver mis planes» 44 o más · {m["boton"]["alto"]}, {m["espera"]["alto"]}, {m["ver"]["alto"]}')
            bien &= comprobar(m['ultimo']['abajo'] <= m['barra']['arriba'] + 1, f'{ancho}×{alto}, letra {nombre}: al llegar al final se ve «Un periodo…» por encima de la barra, así que todo es alcanzable')
            if ancho == 320:
                p.screenshot(path=str(CAPTURAS / '2_antojo_320_muy_grande_final.png'))
            bien &= limpia(s, f'antojo {ancho}×{alto}')

    # ======================================================================
    # 3. El «Dato de salud» de Hoy: solo con alcohol, «Dejarlo» y datos que lo justifiquen
    # ======================================================================
    # 3a. Con 36 días seguidos de registros: sale al final, con su texto y sus dos botones
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=cada_dia(), ajustes=DEJARLO))
        p = abrir(s)
        visibles = [c for c, o in cuerpo(p) if not o]
        bien &= comprobar(visibles[-3:] == ['retraso', 'aviso-salud', 'ciencia-hoy'], f'Hoy termina con el registro con retraso y, debajo, el «Dato de salud» y la «Ciencia en pequeño» · {visibles}')
        av = aviso_salud(p)
        bien &= comprobar(av.get_attribute('role') == 'note' and p.get_by_role('note', name='Dato de salud', exact=True).count() == 1, 'Es una nota con nombre: «Dato de salud»')
        bien &= comprobar(limpio(av.locator('.mini-etiqueta').text_content()) == 'Dato de salud', 'con su rótulo «Dato de salud»')
        bien &= comprobar(limpio(av.locator('.aviso-salud-texto').inner_text()) == TEXTO_AVISO, f'y el texto, tal cual · {limpio(av.locator(".aviso-salud-texto").inner_text())}')
        ayuda_b, entendido_b = boton(p, 'Ver ayuda', av), boton(p, 'Entendido', av)
        bien &= comprobar(ayuda_b.count() == 1 and entendido_b.count() == 1 and ayuda_b.get_attribute('type') == 'button' and entendido_b.get_attribute('type') == 'button', 'Dos botones: «Ver ayuda» y «Entendido»')
        bien &= comprobar(ayuda_b.bounding_box()['height'] >= 44 and entendido_b.bounding_box()['height'] >= 44 and ayuda_b.evaluate('e => getComputedStyle(e).cursor') == 'pointer', 'miden 44 px o más y tienen el cursor de botón')
        bien &= comprobar(ayuda_b.evaluate('e => getComputedStyle(e).backgroundColor') == 'rgb(36, 72, 90)' and ayuda_b.evaluate('e => getComputedStyle(e).color') == 'rgb(255, 255, 255)' and entendido_b.evaluate('e => getComputedStyle(e).backgroundColor') == 'rgb(255, 255, 255)', '«Ver ayuda» es el botón principal (azul marino) y «Entendido» el secundario (blanco)')
        bien &= comprobar(av.evaluate('e => getComputedStyle(e).backgroundColor') == 'rgb(234, 227, 211)', 'sobre el fondo de nota de la maqueta')
        bien &= comprobar(av.locator('.guino').count() == 0 and sin_desborde(p), 'sin humor (es salud) y sin desbordar por los lados')
        p.locator('.retraso .periodo').focus()
        p.keyboard.press('Tab')
        bien &= comprobar(p.evaluate("document.activeElement.classList.contains('aviso-ayuda')"), 'Con el teclado, tras el registro con retraso viene «Ver ayuda»')
        p.keyboard.press('Tab')
        bien &= comprobar(p.evaluate("document.activeElement.classList.contains('aviso-cerrar')"), 'y luego «Entendido»')
        p.screenshot(path=str(CAPTURAS / '3_dato_de_salud.png'))
        bien &= limpia(s, 'dato de salud visible')

    # 3b. «Ver ayuda» lleva a Apoyo y abre la ayuda; no cierra el aviso
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=cada_dia(), ajustes=DEJARLO))
        p = abrir(s)
        boton(p, 'Ver ayuda', aviso_salud(p)).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(p.evaluate('location.hash') == '#apoyo' and p.locator('.apoyo').count() == 1 and p.locator('.hoy').count() == 0 and p.locator('button[data-id="apoyo"]').get_attribute('aria-current') == 'page', '«Ver ayuda» abre Apoyo (y la barra de abajo lo marca)')
        bien &= comprobar(h.get_attribute('aria-label') == 'Ayuda profesional', f'y encima, la hoja «Ayuda profesional» · {h.get_attribute("aria-label")}')
        bien &= comprobar('Casos graves' in limpio(h.text_content()) and 'Es mejor hacerlo con apoyo médico' in limpio(h.text_content()), 'que con alcohol enseña «Casos graves»')
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(foco_en(p, '#pantalla'), 'Al cerrar la hoja, el foco se queda en la pantalla de Apoyo')
        bien &= comprobar(guardado(p) == DEJARLO, 'abrir la ayuda no guarda nada')
        ir_a(p, 'hoy')
        bien &= comprobar(aviso_salud(p).is_visible(), 'al volver a Hoy el aviso sigue ahí: «Ver ayuda» no lo cierra')
        bien &= limpia(s, 'ver ayuda')

    # 3c. «Entendido» lo cierra para siempre, con el foco bien puesto; el texto sigue en Apoyo
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=cada_dia(), ajustes=DEJARLO))
        p = abrir(s)
        boton(p, 'Entendido', aviso_salud(p)).click()
        textos = aviso(p)
        bien &= comprobar(aviso_salud(p).is_hidden(), '«Entendido» quita el aviso en el momento')
        bien &= comprobar(guardado(p) == {**DEJARLO, 'avisoSaludCerrado': True}, f'y se guarda en los ajustes, sin tocar lo demás · {guardado(p)}')
        bien &= comprobar(textos == AVISO_CERRADO, f'con un aviso que dice dónde volver a leerlo · {textos}')
        bien &= comprobar(p.evaluate("document.activeElement.classList.contains('periodo')"), 'el foco pasa a «Un periodo…», el botón de justo antes (no se queda en el vacío)')
        p.reload()
        p.wait_for_selector('.hoy')
        bien &= comprobar(aviso_salud(p).is_hidden(), 'al recargar sigue cerrado')
        ir_a(p, 'espejo')
        ir_a(p, 'hoy')
        bien &= comprobar(aviso_salud(p).is_hidden(), 'y al salir de Hoy y volver')
        ir_a(p, 'apoyo')
        boton(p, 'Ver recursos').click()
        esperar_hoja(p)
        bien &= comprobar('Casos graves' in limpio(hoja(p).text_content()) and 'Es mejor hacerlo con apoyo médico' in limpio(hoja(p).text_content()), 'En Apoyo → Ayuda profesional, «Casos graves» sigue diciendo lo mismo')
        bien &= limpia(s, 'entendido')

    # 3d. Si no se puede guardar, lo dice, el aviso se queda y el foco no se mueve
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=cada_dia(), ajustes=DEJARLO, sin_guardar=True))
        p = abrir(s)
        boton(p, 'Entendido', aviso_salud(p)).click()
        textos = aviso(p)
        bien &= comprobar(textos == NO_SE_PUDO_GUARDAR, f'Sin poder guardar, lo dice · {textos}')
        bien &= comprobar(aviso_salud(p).is_visible() and guardado(p) == DEJARLO, 'el aviso se queda y no se finge que se cerró')
        bien &= comprobar(p.evaluate("document.activeElement.classList.contains('aviso-cerrar')"), 'el foco sigue en «Entendido»')
        bien &= limpia(s, 'entendido sin poder guardar')

    # 3e. Cuándo no sale: otra intención, otro hábito, pocos datos o ya cerrado; y se reajusta al cambiar de hábito
    sin_aviso = [
        ('con la intención «Observar»', cada_dia(), {'habito': 'alcohol', 'intencion': 'observar'}),
        ('con «Moderar»', cada_dia(), {'habito': 'alcohol', 'intencion': 'moderar'}),
        ('con Tabaco y «Dejarlo» (aunque tenga el mismo ritmo de registros)', cada_dia('tabaco'), {'habito': 'tabaco', 'intencion': 'dejarlo'}),
        ('con solo 10 días de registros', cada_dia()[-10:], DEJARLO),
        ('sin ningún registro', [], DEJARLO),
        ('ya cerrado', cada_dia(), {**DEJARLO, 'avisoSaludCerrado': True}),
    ]
    for nombre, entradas, ajustes in sin_aviso:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(entradas=entradas, ajustes=ajustes))
            p = abrir(s)
            bien &= comprobar(aviso_salud(p).is_hidden() and p.get_by_role('note', name='Dato de salud', exact=True).count() == 0, f'No sale {nombre}')
    # Lo que el usuario marca también cuenta: con 7 días sin nada (ni registro ni marca) entre los últimos 28 no sale; con esos días marcados («No recuerdo cuánto»), sí
    ini = datetime.datetime(2026, 10, 20, 21, tzinfo=MADRID)

    def ts_dia(i, h=0):
        return int((ini + datetime.timedelta(days=i, hours=h)).timestamp() * 1000)

    sin_dias = (10, 12, 14, 16, 18, 20, 22)  # días (contados desde el 20 de octubre) que quedan dentro de las 4 semanas completas
    faltan = [e for i, e in enumerate(cada_dia()) if i not in sin_dias]
    huecos = [{'id': f'h{i}', 'tipo': 'hueco', 'habito': 'alcohol', 'ts': ts_dia(i), 'desde': ts_dia(i, -1), 'hasta': ts_dia(i, 1), 'cantidad': None} for i in sin_dias]
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=faltan, ajustes=DEJARLO))
        p = abrir(s)
        bien &= comprobar(aviso_salud(p).is_hidden(), 'Con 7 días sin nada entre los últimos 28, no sale')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=faltan + huecos, ajustes=DEJARLO))
        p = abrir(s)
        bien &= comprobar(aviso_salud(p).is_visible(), 'Con esos mismos 7 días marcados por el usuario («No recuerdo cuánto»), sí sale: lo que él dice también cuenta')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=cada_dia() + cada_dia('tabaco'), ajustes=DEJARLO))
        p = abrir(s)
        bien &= comprobar(aviso_salud(p).is_visible(), 'Con Alcohol y «Dejarlo» sale')
        chip(p).click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Tabaco o vapeo').click()
        esperar_cierre(p)
        bien &= comprobar(aviso_salud(p).is_hidden(), 'Al cambiar a Tabaco desaparece al momento (es solo del alcohol)')
        chip(p).click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Alcohol').click()
        esperar_cierre(p)
        bien &= comprobar(aviso_salud(p).is_visible() and (guardado(p) or {}).get('avisoSaludCerrado') is not True, 'y al volver a Alcohol vuelve a salir: cambiar de hábito no lo cierra')
        bien &= limpia(s, 'cambio de hábito y aviso')

    # 3f. Con el humor encendido sigue sin haber «Guiño»; sin «ir a», «Ver ayuda» abre la hoja donde está
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=cada_dia(), ajustes={**DEJARLO, 'guinos': True}))
        p = abrir(s)
        bien &= comprobar(aviso_salud(p).is_visible() and aviso_salud(p).locator('.guino').count() == 0, 'Con el humor encendido, el «Dato de salud» no lleva «Guiño»')
        p.evaluate("import('/js/hoy-aviso.js').then((m) => { const a = m.crearAvisoDeSalud({}); a.poner(true); a.nodo.id = 'aviso-suelto'; document.body.append(a.nodo); })")
        p.wait_for_selector('#aviso-suelto .aviso-ayuda', state='attached')
        p.locator('#aviso-suelto .aviso-ayuda').evaluate('e => e.click()')
        esperar_hoja(p)
        bien &= comprobar(hoja(p).get_attribute('aria-label') == 'Ayuda profesional' and p.evaluate('location.hash') == '#hoy', 'Sin «ir a», «Ver ayuda» abre la hoja de ayuda donde está y no cambia de pantalla')
        bien &= limpia(s, 'aviso sin ir a')

    # 3g. Tamaños
    for ancho, alto, escala, nombre in [(320, 568, 'x', 'Muy grande'), (390, 844, 'g', 'Grande'), (1024, 768, 'n', 'Normal')]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(entradas=cada_dia(), ajustes={**DEJARLO, 'escala': escala}))
            p = abrir(s)
            p.evaluate("document.querySelector('.hoy-cuerpo').scrollTop = 99999")
            m = p.evaluate("""(() => {
                const caja = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { izq: r.left, der: r.right, arriba: r.top, abajo: r.bottom, alto: r.height }; };
                const texto = document.querySelector('.aviso-salud-texto');
                return { aviso: caja('.aviso-salud'), ayuda: caja('.aviso-ayuda'), cerrar: caja('.aviso-cerrar'), barra: caja('#pestanas'), ancho: window.innerWidth, textoCabe: texto.scrollWidth <= texto.clientWidth + 1 };
            })()""")
            dentro = all(m[k]['izq'] >= -0.5 and m[k]['der'] <= m['ancho'] + 0.5 for k in ('aviso', 'ayuda', 'cerrar'))
            bien &= comprobar(dentro and m['textoCabe'] and sin_desborde(p), f'{ancho}×{alto}, letra {nombre}: el aviso y sus botones caben, sin desbordar · {m}')
            bien &= comprobar(44 <= m['ayuda']['alto'] <= 46 and 44 <= m['cerrar']['alto'] <= 46, f'{ancho}×{alto}, letra {nombre}: los botones miden 44 px (o poco más) de alto: cada etiqueta cabe en una sola línea · {m["ayuda"]["alto"]}, {m["cerrar"]["alto"]}')
            bien &= comprobar(m['aviso']['abajo'] <= m['barra']['arriba'] + 1, f'{ancho}×{alto}, letra {nombre}: al llegar al final se ve el aviso entero por encima de la barra')
            bien &= comprobar(m['ayuda']['izq'] >= m['aviso']['izq'] - 0.5 and m['ayuda']['der'] <= m['aviso']['der'] + 0.5 and m['cerrar']['izq'] >= m['aviso']['izq'] - 0.5 and m['cerrar']['der'] <= m['aviso']['der'] + 0.5, f'{ancho}×{alto}, letra {nombre}: los dos botones quedan dentro de la caja del aviso (si no caben en una fila, el segundo baja a otra) · caja hasta {m["aviso"]["der"]:.1f}, botones hasta {m["ayuda"]["der"]:.1f} y {m["cerrar"]["der"]:.1f}')
            if ancho == 320:
                p.screenshot(path=str(CAPTURAS / '3_dato_de_salud_320_muy_grande.png'))
            bien &= limpia(s, f'dato de salud {ancho}×{alto}')

print('\nRESULTADO:', 'TODO BIEN' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
