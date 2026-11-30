"""Prueba de la franja de contexto de Hoy y Espejo en un Chrome real con pantalla de móvil: qué dato sale con cada intención (Observar, Moderar, Mantenerme, Dejarlo y Entender),
con y sin datos, con lo estimado por la app, con el límite opcional, su sitio en Hoy (entre las tarjetas y el indicador) y en Espejo (debajo del título), que se pone al día
al registrar y al cambiar de semana, qué pasa con valores raros guardados, que no usa los datos de otro hábito, que no lleva celebraciones y los tamaños de pantalla y de letra.
Datos inventados y hora controlada: miércoles 25 de noviembre de 2026, 10:00 en Madrid (la hora de la página está parada y solo avanza si la prueba la mueve).
Todas las cuentas están hechas a mano (ver más abajo).
Uso: python3 tools/probar_contexto.py [carpeta_para_capturas]
Esto NO es un Android real: el tamaño de letra del sistema y un lector de pantalla de verdad hay que probarlos en el móvil."""
import contextlib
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


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_contexto')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
UN_SEGUNDO = datetime.timedelta(seconds=1)


def cuando(d, h, m=0, s=0):
    return datetime.datetime(2026, 11, d, h, m, s, tzinfo=MADRID)


def ms(a, m, d, h=0, mi=0):
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


AHORA = cuando(25, 10)  # miércoles; la semana empieza el lunes 23


def reg(i, ts, habito='alcohol'):
    return {'id': f'r{i}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


def nov(d, h, m=0):
    # Los minutos se suman aparte para poder pasarse de 59 (una noche que empieza a las 20:50 sigue a las 21:10).
    return ms(2026, 11, d, h) + m * 60000


# Cuatro registros de esta semana (lunes 23 y martes 24).
ESTA_SEMANA = [reg(1, nov(23, 21)), reg(2, nov(23, 22)), reg(3, nov(24, 21)), reg(4, nov(24, 23))]
# Registros del 10 y del 12 (para los días confirmados): confirmados el 11 y del 13 al 22.
DOS_DIAS = [reg(1, nov(10, 22)), reg(2, nov(12, 22))]


def noche(i, d, h, m=0):
    """Tres registros seguidos desde la hora de empezar: una sesión."""
    return [reg(10 * i + 1, nov(d, h, m)), reg(10 * i + 2, nov(d, h, m + 20)), reg(10 * i + 3, nov(d, h + 1, m))]


CINCO_NOCHES = noche(1, 18, 20, 40) + noche(2, 19, 21, 0) + noche(3, 20, 21, 10) + noche(4, 21, 20, 50) + noche(5, 22, 21, 20)


def miercoles():
    """Ocho miércoles anteriores con tres registros (20, 21 y 22 h)."""
    r = []
    for i, (mes, dia) in enumerate([(11, 18), (11, 11), (11, 4), (10, 28), (10, 21), (10, 14), (10, 7), (9, 30)]):
        for j, h in enumerate([20, 21, 22]):
            r.append(reg(100 + 3 * i + j, ms(2026, mes, dia, h)))
    return r


HUECO = {'id': 'h1', 'tipo': 'hueco', 'habito': 'alcohol', 'ts': nov(26, 9), 'desde': nov(25, 19), 'hasta': nov(26, 0), 'cantidad': None}


def sembrar(entradas=None, ajustes=None, rumbo=None, rumbo_crudo=None):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes), ('marea_rumbo_v1', rumbo)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    if rumbo_crudo is not None:
        js += f"  if (localStorage.getItem('marea_rumbo_v1') === null) localStorage.setItem('marea_rumbo_v1', {json.dumps(rumbo_crudo)});\n"
    js += "}\n"
    return js


def ajustes(intencion, **mas):
    return {'habito': 'alcohol', 'intencion': intencion, **mas}


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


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


@contextlib.contextmanager
def escena(base, intencion='observar', entradas=None, rumbo=None, ahora=AHORA, ruta='/index.html#hoy', clase='hoy', ancho=390, alto=844, escala='n', habito='alcohol', rumbo_crudo=None):
    with navegador(base, ancho=ancho, alto=alto) as s:
        aj = ajustes(intencion, escala=escala)
        aj['habito'] = habito
        s.contexto.add_init_script(sembrar(entradas=entradas, ajustes=aj, rumbo=rumbo, rumbo_crudo=rumbo_crudo))
        yield s, abrir(s, ruta, clase, ahora)


def franja(p):
    """Lo que dice la franja: None si no se ve; si no, (etiqueta, valor, sub, ancho de la barra en % o None si no hay barra)."""
    if not p.locator('.franja').is_visible():
        return None
    barra = p.locator('.franja .franja-barra')
    ancho = None
    if barra.is_visible():
        ancho = round(p.evaluate("parseFloat(document.querySelector('.franja .franja-barra > span').style.width)"), 1)
    return (limpio(p.locator('.franja-etiqueta').text_content()), limpio(p.locator('.franja-valor').text_content()), limpio(p.locator('.franja-sub').text_content()), ancho)


TEXTOS = []  # todo lo que dice la franja en la prueba, para mirar al final que no celebra nada


def vista(p):
    f = franja(p)
    if f:
        TEXTOS.append(' '.join(str(x) for x in f[:3]))
    return f


def orden(p, selector):
    return p.evaluate("(s) => [...document.querySelectorAll(s)].filter(e => !e.hidden).map(e => e.className.split(' ')[0])", selector)


def limpia(s, nombre):
    """Sin errores de consola ni de página y sin peticiones fuera del propio origen en toda la sesión."""
    ok = comprobar(s.errores == [], f'{nombre}: sin errores de consola ni de página {s.errores[:2]}')
    return comprobar(s.fuera_de_origen() == [], f'{nombre}: ninguna petición fuera de su propio origen {s.fuera_de_origen()[:2]}') and ok


with servidor() as base:
    # ======================================================================
    # 1. Hoy, una intención tras otra
    # ======================================================================
    # Observar, sin límite: no hay franja (ni oculta con texto).
    with escena(base, 'observar', entradas=ESTA_SEMANA) as (s, p):
        bien &= comprobar(vista(p) is None, 'Observar sin límite: Hoy no enseña franja')
        bien &= comprobar(p.locator('.franja').count() == 1 and p.locator('.franja').get_attribute('hidden') is not None, 'está en el documento pero oculta (hidden)')
        bien &= comprobar(p.evaluate("getComputedStyle(document.querySelector('.franja')).display") == 'none', 'y no ocupa sitio')
        bien &= comprobar(orden(p, '.hoy-cuerpo > *') == ['tarjetas', 'indicador', 'registrar-zona', 'boton-antojo', 'retraso'], f'Hoy queda como antes: tarjetas, indicador, «Registrar ahora», antojo y retraso · {orden(p, ".hoy-cuerpo > *")}')
        bien &= limpia(s, 'Observar')

    # Observar con el límite opcional puesto: la franja del límite, con el número del usuario.
    with escena(base, 'observar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 5, 'limiteActivo': True}}) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '4 de 5', 'tu límite semanal', 80.0), f'Observar con un límite opcional puesto: «Esta semana · 4 de 5 · tu límite semanal», barra al 80 % · {vista(p)}')
    with escena(base, 'observar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 5, 'limiteActivo': False}}) as (s, p):
        bien &= comprobar(vista(p) is None, 'con el límite quitado (el número se conserva, pero apagado) no hay franja')

    # Moderar.
    with escena(base, 'moderar', entradas=ESTA_SEMANA) as (s, p):
        bien &= comprobar(vista(p) == ('Límite semanal', 'Sin fijar', 'Se fija en Rumbo cuando quieras', 0.0), f'Moderar sin límite fijado, con datos: «Límite semanal · Sin fijar», barra a cero (la app no inventa cifras) · {vista(p)}')
    with escena(base, 'moderar') as (s, p):
        bien &= comprobar(vista(p) == ('Límite semanal', 'Sin fijar', 'Se fija en Rumbo cuando quieras', 0.0), 'y sin datos, lo mismo')
    with escena(base, 'moderar', rumbo={'alcohol': {'limite': 10}}) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '0 de 10', 'tu límite semanal', 0.0), f'Moderar con límite y sin registros: «0 de 10», barra a cero · {vista(p)}')
    with escena(base, 'moderar', entradas=ESTA_SEMANA + [reg(9, nov(22, 22))], rumbo={'alcohol': {'limite': 10}}) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '4 de 10', 'tu límite semanal', 40.0), f'Moderar con límite 10: «4 de 10» (el domingo 22 es de la semana anterior), barra al 40 % · {vista(p)}')
        bien &= comprobar(orden(p, '.hoy-cuerpo > *') == ['tarjetas', 'franja', 'indicador', 'registrar-zona', 'boton-antojo', 'retraso', 'ciencia-hoy'], f'la franja va entre las tarjetas y el indicador, y la ciencia en pequeño cierra Hoy · {orden(p, ".hoy-cuerpo > *")}')
        bien &= limpia(s, 'Moderar')
    # Más de lo fijado: la misma cifra, la barra no pasa del 100 %.
    pasadas = [reg(50 + i, nov(23, 12, i)) for i in range(12)]
    with escena(base, 'moderar', entradas=pasadas, rumbo={'alcohol': {'limite': 10}}) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '12 de 10', 'tu límite semanal', 100.0), f'Pasado del límite: «12 de 10», sin aviso ni cambio de tono, barra en el 100 % · {vista(p)}')

    # Lo estimado por la app: se dice y no depende del color.
    with escena(base, 'moderar', entradas=miercoles() + [HUECO], rumbo={'alcohol': {'limite': 10}}, ahora=cuando(26, 10)) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '0 + ≈3 est. de 10', 'tu límite semanal · incluye lo estimado', 30.0), f'Con un hueco estimado por la app: «0 + ≈3 est. de 10 · incluye lo estimado», barra al 30 % · {vista(p)}')

    # Mantenerme.
    with escena(base, 'mantenerme') as (s, p):
        bien &= comprobar(vista(p) == ('Tu media', 'En camino', 'Se calcula con tus primeros registros', None), f'Mantenerme sin datos ni tope: «Tu media · En camino», sin barra · {vista(p)}')
    with escena(base, 'mantenerme', rumbo={'alcohol': {'limite': 8}}) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '0 de 8', 'tu tope semanal', 0.0), f'Mantenerme con tope y sin datos: «0 de 8 · tu tope semanal» · {vista(p)}')
    with escena(base, 'mantenerme', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 8}}) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '4', 'tu tope: 8', None), f'Mantenerme con datos y tope, sin semanas para una media: «4 · tu tope: 8», sin barra · {vista(p)}')
    cuatro = []
    for i, (mes, dia, n) in enumerate([(10, 26, 3), (11, 2, 3), (11, 9, 3), (11, 16, 4)]):
        for j in range(n):
            cuatro.append(reg(200 + 10 * i + j, ms(2026, mes, dia, 21) + j * 3600000))
    with escena(base, 'mantenerme', entradas=cuatro + ESTA_SEMANA, rumbo={'alcohol': {'limite': 8}}) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '4', 'tu media es 3,3 · tu tope: 8', None), f'Mantenerme con cuatro semanas completas (3, 3, 3 y 4): «tu media es 3,3 · tu tope: 8» · {vista(p)}')

    # Dejarlo.
    with escena(base, 'dejarlo') as (s, p):
        bien &= comprobar(vista(p) == ('Objetivo de días', 'Sin fijar', 'Se fija en Rumbo cuando quieras', 0.0), f'Dejarlo sin objetivo ni datos: «Objetivo de días · Sin fijar» · {vista(p)}')
    with escena(base, 'dejarlo', entradas=DOS_DIAS, rumbo={'alcohol': {'objetivo': 30, 'objetivoDesde': nov(14, 9)}}) as (s, p):
        bien &= comprobar(vista(p) == ('Días confirmados', '10', 'objetivo: 30 · acumulados: 11', 33.3), f'Dejarlo con objetivo 30: «10 · objetivo: 30 · acumulados: 11», barra al 33,3 % · {vista(p)}')
        bien &= limpia(s, 'Dejarlo')
    with escena(base, 'dejarlo', entradas=DOS_DIAS) as (s, p):
        bien &= comprobar(vista(p) == ('Días confirmados', '10', 'acumulados: 11 · objetivo sin fijar', None), f'Dejarlo con datos y sin objetivo: los días y «objetivo sin fijar», sin barra · {vista(p)}')
    with escena(base, 'dejarlo', entradas=[reg(1, nov(5, 22))], rumbo={'alcohol': {'objetivo': 7, 'objetivoDesde': nov(5, 9)}}) as (s, p):
        f = vista(p)
        bien &= comprobar(f == ('Días confirmados', '17', 'objetivo: 7 · acumulados: 17', 100.0), f'Pasado el objetivo: la barra se queda en el 100 % y no se celebra nada · {f}')

    # Entender.
    with escena(base, 'entender') as (s, p):
        bien &= comprobar(vista(p) == ('Patrón reciente', 'En camino', 'Aparecen tras unos días de registros', None), f'Entender sin datos: «Patrón reciente · En camino» · {vista(p)}')
    with escena(base, 'entender', entradas=noche(1, 20, 21, 0) + noche(2, 21, 21, 10)) as (s, p):
        bien &= comprobar(vista(p)[1] == 'En camino', 'con dos sesiones todavía no hay patrón')
    with escena(base, 'entender', entradas=CINCO_NOCHES) as (s, p):
        bien &= comprobar(vista(p) == ('Patrón reciente', '20:30–21:30', 'cuando sueles empezar', None), f'Entender con cinco noches (20:40, 21:00, 21:10, 20:50 y 21:20): «20:30–21:30 · cuando sueles empezar» · {vista(p)}')
        bien &= limpia(s, 'Entender')
    with escena(base, 'entender', entradas=CINCO_NOCHES + ESTA_SEMANA, rumbo={'alcohol': {'limite': 6, 'limiteActivo': True}}) as (s, p):
        bien &= comprobar(vista(p)[:3] == ('Esta semana', '4 de 6', 'tu límite semanal'), f'Entender con un límite opcional puesto enseña el límite, no el patrón · {vista(p)}')

    # ======================================================================
    # 2. Se pone al día: al registrar y al cambiar de semana
    # ======================================================================
    with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 10}}) as (s, p):
        p.get_by_role('button', name=re.compile('^Registrar ahora')).click()
        p.wait_for_selector('dialog.hoja[open]')
        bien &= comprobar(vista(p) == ('Esta semana', '5 de 10', 'tu límite semanal', 50.0), f'Al registrar sube en el momento: «5 de 10», barra al 50 % · {vista(p)}')

    # Domingo 29 a las 23:59:40: la semana acaba; a las 00:00 del lunes la franja empieza otra.
    with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 10}}, ahora=cuando(29, 23, 59, 40)) as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '4 de 10', 'tu límite semanal', 40.0), 'el domingo a las 23:59: «4 de 10»')
        p.clock.run_for(31000)
        p.wait_for_timeout(100)
        bien &= comprobar(vista(p) == ('Esta semana', '0 de 10', 'tu límite semanal', 0.0), f'pasada la medianoche (con la pantalla abierta) empieza otra semana: «0 de 10» · {vista(p)}')

    # Cambio de intención: la franja se rehace al volver a Hoy.
    with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 10}}) as (s, p):
        bien &= comprobar(vista(p)[0] == 'Esta semana', 'con Moderar, «Esta semana»')
        p.evaluate("localStorage.setItem('marea_ajustes_v1', JSON.stringify({habito: 'alcohol', intencion: 'entender'}))")
        ir_a(p, 'espejo')
        bien &= comprobar(vista(p) == ('Patrón reciente', 'En camino', 'Aparecen tras unos días de registros', None), f'cambia la intención a Entender y Espejo lo refleja · {vista(p)}')
        ir_a(p, 'hoy')
        bien &= comprobar(vista(p)[0] == 'Patrón reciente', 'y Hoy también')

    # ======================================================================
    # 3. Espejo: debajo del título, con datos y sin ellos
    # ======================================================================
    with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 10}}, ruta='/index.html#espejo', clase='espejo') as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '4 de 10', 'tu límite semanal', 40.0), f'Espejo enseña la misma franja que Hoy · {vista(p)}')
        bien &= comprobar(orden(p, '.espejo > *')[:2] == ['espejo-cab', 'franja'], f'justo debajo del título y la frase · {orden(p, ".espejo > *")}')
        bien &= comprobar(p.locator('.franja').count() == 1 and p.locator('.hoy').count() == 0, 'una sola franja en pantalla (Hoy no está montado)')
        p.screenshot(path=str(CAPTURAS / 'espejo_moderar.png'))
    with escena(base, 'moderar', entradas=miercoles() + [HUECO], rumbo={'alcohol': {'limite': 10}}, ahora=cuando(26, 10), ruta='/index.html#espejo', clase='espejo') as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '0 + ≈3 est. de 10', 'tu límite semanal · incluye lo estimado', 30.0), f'Espejo con un hueco estimado por la app: «0 + ≈3 est. de 10 · incluye lo estimado» · {vista(p)}')
    with escena(base, 'moderar', ruta='/index.html#espejo', clase='espejo') as (s, p):
        bien &= comprobar(vista(p) == ('Límite semanal', 'Sin fijar', 'Se fija en Rumbo cuando quieras', 0.0), 'Espejo sin ningún dato: la franja sale igual («Sin fijar»)')
        bien &= comprobar(orden(p, '.espejo > *') == ['espejo-cab', 'franja', 'reuniendo'], f'junto a la tarjeta «Reuniendo datos» · {orden(p, ".espejo > *")}')
        bien &= limpia(s, 'Espejo vacío')
    with escena(base, 'observar', entradas=ESTA_SEMANA, ruta='/index.html#espejo', clase='espejo') as (s, p):
        bien &= comprobar(vista(p) is None and 'franja' not in orden(p, '.espejo > *'), 'Espejo con Observar sin límite: sin franja')
    with escena(base, 'entender', entradas=CINCO_NOCHES, ruta='/index.html#espejo', clase='espejo') as (s, p):
        bien &= comprobar(vista(p)[:3] == ('Patrón reciente', '20:30–21:30', 'cuando sueles empezar'), f'Espejo con Entender: el patrón · {vista(p)}')
        bien &= comprobar(orden(p, '.espejo > *')[:3] == ['espejo-cab', 'franja', 'espejo-senales'], f'con Entender las señales siguen yendo antes que la gráfica, y la franja debajo del título · {orden(p, ".espejo > *")}')

    # ======================================================================
    # 4. Solo cuentan los datos del hábito activo; valores raros guardados
    # ======================================================================
    with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 10}, 'tabaco': {'limite': 5}}, habito='tabaco') as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '0 de 5', 'tu límite semanal', 0.0), f'Con otro hábito activo (Tabaco) no cuentan los registros de Alcohol ni su límite · {vista(p)}')
    with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 10}, 'tabaco': {'limite': 5}}, habito='tabaco', ruta='/index.html#espejo', clase='espejo') as (s, p):
        bien &= comprobar(vista(p) == ('Esta semana', '0 de 5', 'tu límite semanal', 0.0), f'Espejo con otro hábito activo (Tabaco): solo sus datos y su límite · {vista(p)}')
    for crudo, nombre in [
        ('{"alcohol": "x"}', 'ficha que no es un objeto'),
        ('{"alcohol": {"limite": "diez", "limiteActivo": true, "objetivo": 31}}', 'límite que no es un número y objetivo que no es uno de los de la lista'),
        ('{"alcohol": {"limite": 0}}', 'límite 0'),
        ('{"alcohol": {"limite": 100}}', 'límite pasado del máximo (99)'),
        ('[1, 2, 3]', 'todo guardado como lista'),
    ]:
        with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo_crudo=crudo) as (s, p):
            bien &= comprobar(vista(p) == ('Límite semanal', 'Sin fijar', 'Se fija en Rumbo cuando quieras', 0.0), f'Rumbo guardado raro ({nombre}): la franja dice «Sin fijar» y no se rompe · {vista(p)}')
            bien &= limpia(s, f'rumbo raro ({nombre})')
    with escena(base, 'dejarlo', entradas=DOS_DIAS, rumbo_crudo='{"alcohol": {"objetivo": 31, "objetivoDesde": "ayer"}}') as (s, p):
        bien &= comprobar(vista(p) == ('Días confirmados', '10', 'acumulados: 11 · objetivo sin fijar', None), f'Dejarlo con un objetivo guardado raro (31 días, «desde» no es una fecha): se trata como sin objetivo · {vista(p)}')

    # ======================================================================
    # 5. Cómo se lee: sin celebraciones, la barra es decorativa y nada recibe el foco
    # ======================================================================
    with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 10}}) as (s, p):
        estilo = p.evaluate("(() => { const c = getComputedStyle(document.querySelector('.franja')); return [c.borderRadius, c.backgroundColor, c.display, c.flexDirection]; })()")
        bien &= comprobar(estilo == ['14px', 'rgb(255, 255, 255)', 'flex', 'column'], f'la tarjeta lleva su estilo (esquinas de 14 px, fondo blanco, en columna) · {estilo}')
        bien &= comprobar(p.locator('.franja .franja-barra').get_attribute('aria-hidden') == 'true', 'la barra es decorativa para los lectores de pantalla: la cifra ya dice lo mismo')
        bien &= comprobar(p.evaluate("[...document.querySelectorAll('.franja, .franja *')].every(e => !e.matches('a, button, input, [tabindex]'))"), 'la franja no se tabula ni se pulsa: es solo lectura')
        bien &= comprobar(limpio(p.locator('.franja').inner_text()) == 'Esta semana 4 de 10 tu límite semanal', f'se lee en orden: etiqueta, cifra y texto · {limpio(p.locator(".franja").inner_text())}')
        bien &= comprobar(p.evaluate("(() => { const c = document.querySelector('.franja'); return c.querySelectorAll('svg, img').length === 0; })()"), 'sin iconos ni dibujos: ni medallas ni símbolos de logro')

    # ======================================================================
    # 6. Tamaños: móvil pequeño con letra «Muy grande», móvil normal con «Grande» y tableta
    # ======================================================================
    TAMANOS = [(320, 568, 'x', 'Muy grande'), (390, 844, 'g', 'Grande'), (1024, 768, 'n', 'Normal')]
    for ancho, alto, escala, nombre in TAMANOS:
        for etiqueta, kw in [
            ('Moderar «0 + ≈3 est. de 10»', dict(intencion='moderar', entradas=miercoles() + [HUECO], rumbo={'alcohol': {'limite': 99}}, ahora=cuando(26, 10))),
            ('Mantenerme con media y tope', dict(intencion='mantenerme', entradas=cuatro + ESTA_SEMANA, rumbo={'alcohol': {'limite': 99}})),
            ('Dejarlo con objetivo', dict(intencion='dejarlo', entradas=DOS_DIAS, rumbo={'alcohol': {'objetivo': 90, 'objetivoDesde': nov(14, 9)}})),
        ]:
            with escena(base, ancho=ancho, alto=alto, escala=escala, **kw) as (s, p):
                m = p.evaluate("""(() => {
                    const c = document.querySelector('.franja').getBoundingClientRect();
                    const cuerpo = document.querySelector('.hoy-cuerpo');
                    const textos = [...document.querySelectorAll('.franja-etiqueta, .franja-valor, .franja-sub')].map(e => e.getBoundingClientRect());
                    return { izq: c.left, der: c.right, ancho: c.width, cuerpoAncho: cuerpo.clientWidth, cuerpoScroll: cuerpo.scrollWidth,
                             dentro: textos.every(t => t.left >= c.left - 0.5 && t.right <= c.right + 0.5), alto: c.height, pantalla: window.innerWidth };
                })()""")
                bien &= comprobar(m['cuerpoScroll'] <= m['cuerpoAncho'] + 1 and m['der'] <= m['pantalla'] + 0.5 and m['izq'] >= -0.5, f'{ancho}×{alto}, letra {nombre}, {etiqueta}: la franja cabe en la pantalla sin desbordar · {m}')
                bien &= comprobar(m['dentro'], f'{ancho}×{alto}, letra {nombre}, {etiqueta}: la etiqueta, la cifra y el texto quedan dentro de la tarjeta')
                if (ancho, alto, escala, etiqueta) == (320, 568, 'x', 'Moderar «0 + ≈3 est. de 10»'):
                    p.locator('.franja').scroll_into_view_if_needed()
                    p.screenshot(path=str(CAPTURAS / 'hoy_320_muy_grande.png'))

    # ======================================================================
    # 7. Nada de red y ningún error en las pantallas más comunes
    # ======================================================================
    with escena(base, 'moderar', entradas=ESTA_SEMANA, rumbo={'alcohol': {'limite': 10}}) as (s, p):
        for pestana in ['espejo', 'rumbo', 'apoyo', 'yo', 'hoy']:
            ir_a(p, pestana)
        bien &= limpia(s, 'recorrido por las cinco pestañas')
        p.screenshot(path=str(CAPTURAS / 'hoy_moderar.png'))

# ---------- Lo que dice la franja en toda la prueba: ni premios ni celebraciones (principio 2)
prohibidas = re.compile(r'[!¡]|racha|medalla|logro|enhorabuena|felicidades|puntos|nivel|insignia|🎉|🏅|⭐', re.IGNORECASE)
malas = [t for t in TEXTOS if prohibidas.search(t)]
bien &= comprobar(len(TEXTOS) > 25 and not malas, f'Ninguna de las {len(TEXTOS)} lecturas de la franja lleva celebraciones, rachas ni puntos {malas[:2]}')

print('\nRESULTADO:', 'TODO BIEN' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
