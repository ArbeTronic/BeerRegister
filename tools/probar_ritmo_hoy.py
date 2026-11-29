"""Prueba de Hoy con ritmo propio en un Chrome real con pantalla de móvil: aguja, color, arco, «tu ritmo habitual» y tarjetas de tendencia.
Datos inventados y hora fijada (hora de Madrid). Uso: python3 tools/probar_ritmo_hoy.py [carpeta_para_capturas]"""
import datetime
import json
import math
import pathlib
import sys
from zoneinfo import ZoneInfo

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from navegador import comprobar, navegador, servidor  # noqa: E402

CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_ritmo_hoy')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
HORA_MS = 3600 * 1000
POSICION_HABITUAL = 1 / 1.6


def madrid(mes, dia, h=0, m=0):
    return datetime.datetime(2026, mes, dia, h, m, tzinfo=MADRID)


def ms(momento):
    return int(momento.timestamp() * 1000)


def registros(*momentos):
    return [{'id': f'e{i}', 'tipo': 'registro', 'habito': 'alcohol', 'ts': ms(t), 'origen': 'exacta', 'animo': None} for i, t in enumerate(momentos)]


def semilla(lista):
    """Guarda los registros de ejemplo al abrir, solo la primera vez y solo en las páginas de la app."""
    texto = json.dumps(json.dumps(lista))
    return f"if (location.protocol === 'http:' && localStorage.getItem('marea_entradas_v1') === null) {{ localStorage.setItem('marea_entradas_v1', {texto}); }}"


def abrir(s, base, lista, ahora):
    """Abre Hoy con esos registros y el reloj parado en `ahora` (un datetime con zona)."""
    s.contexto.add_init_script(semilla(lista))
    p = s.contexto.new_page()
    p.clock.install(time=ahora - datetime.timedelta(seconds=1))
    p.clock.pause_at(ahora)
    p.goto(base + '/index.html')
    p.wait_for_selector('.hoy')
    return p


def estado(p):
    return p.evaluate(
        """() => {
      const raiz = document.querySelector('.hoy');
      const estilo = getComputedStyle(raiz);
      const arco = document.querySelector('.indicador-arco');
      const marca = document.querySelector('.indicador-marca');
      return {
        col: estilo.getPropertyValue('--col').trim().toLowerCase(),
        colTexto: estilo.getPropertyValue('--col-texto').trim().toLowerCase(),
        texto: [...document.querySelectorAll('.indicador-texto > div')].map((d) => d.textContent),
        arcoVisible: getComputedStyle(arco).display !== 'none',
        marcaVisible: getComputedStyle(marca).display !== 'none',
        trazo: arco.getAttribute('stroke-dasharray'),
        puntos: document.querySelector('.indicador-flecha').getAttribute('points'),
        marca: ['x1', 'y1', 'x2', 'y2'].map((k) => parseFloat(marca.getAttribute(k))),
        punto: getComputedStyle(document.querySelector('.chip-habito .punto')).backgroundColor,
      };
    }"""
    )


def posicion(x, y):
    """Posición 0 a 1 de un punto del dibujo (centro 150,150) a lo largo del semicírculo."""
    return 1 - math.atan2(150 - y, x - 150) / math.pi


def f_aguja(e):
    x, y = [float(v) for v in e['puntos'].split()[0].split(',')]
    return posicion(x, y)


def f_marca(e):
    return posicion(e['marca'][0], e['marca'][1])


def rgb(hexa):
    h = hexa.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def luminancia(c):
    def lin(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(v) for v in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contraste(a, b):
    la, lb = sorted((luminancia(a), luminancia(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def rgb_css(texto):
    """«rgb(1, 2, 3)» → (1, 2, 3)"""
    return tuple(int(v) for v in texto[texto.index('(') + 1:texto.index(')')].split(',')[:3])


# Tres noches con un registro cada una, a las 22:00: entre uno y otro pasan 24 h, así que el ritmo habitual es de 24 h.
CADA_24H = registros(madrid(11, 23, 22), madrid(11, 24, 22), madrid(11, 25, 22))
ULTIMO_24H = madrid(11, 25, 22)

with servidor() as base:
    # ---------- 1. Con dos sesiones todavía no hay ritmo: el indicador sigue gris y sin arco
    with navegador(base) as s:
        p = abrir(s, base, registros(madrid(11, 23, 22), madrid(11, 24, 22)), madrid(11, 25, 10))
        e = estado(p)
        bien &= comprobar(e['texto'] == ['12 h', 'desde el último registro', 'aquí verás tu ritmo'], f'dos sesiones: sin ritmo «{" | ".join(e["texto"])}»')
        bien &= comprobar(e['col'] == '#8e887a' and e['colTexto'] == '#1e2a32', f'sin ritmo, aguja gris y texto de tinta: {e["col"]} {e["colTexto"]}')
        bien &= comprobar(not e['arcoVisible'] and not e['marcaVisible'], 'sin ritmo no se pintan ni el arco ni la marca de «lo habitual»')
        bien &= comprobar(abs(f_aguja(e)) < 0.003, f'sin ritmo la aguja queda a la izquierda ({f_aguja(e):.3f})')
        p.screenshot(path=str(CAPTURAS / '1_sin_ritmo.png'))
        bien &= comprobar(s.errores == [], f'sin errores en la consola: {s.errores}')

    # ---------- 2. Con ritmo: la aguja, el color y el texto se miden contra «lo habitual» (24 h)
    with navegador(base) as s:
        p = abrir(s, base, CADA_24H, ULTIMO_24H)
        casos = [
            # horas desde el último registro, razón, color de la aguja, color del texto, texto de la cifra
            (0, 0.0, '#c0583b', '#a8452b', '0 min'),
            (12, 0.5, '#bc692d', '#995016', '12 h'),
            (24, 1.0, '#b7791f', '#8a5a00', '24 h'),
            (38.4, 1.6, '#3f7f63', '#2f6b4f', '38 h 24 min'),
            (120, 5.0, '#3f7f63', '#2f6b4f', '5 días'),
        ]
        transcurrido_ms = 0
        for horas, razon, col, col_texto, cifra in casos:
            # En milisegundos enteros: con decimales, 38,4 h se quedaban 1 ms cortas y la hora se leía como 38 h 23 min.
            objetivo_ms = round(horas * HORA_MS)
            p.clock.run_for(objetivo_ms - transcurrido_ms)
            transcurrido_ms = objetivo_ms
            e = estado(p)
            f = min(razon / 1.6, 1)
            nombre = f'a {horas} h (razón {razon})'
            bien &= comprobar(e['texto'] == [cifra, 'desde el último registro', 'tu ritmo habitual: 24 h'], f'{nombre}: «{" | ".join(e["texto"])}»')
            bien &= comprobar(e['col'] == col, f'{nombre}: color de la aguja {e["col"]} (esperado {col})')
            bien &= comprobar(e['colTexto'] == col_texto, f'{nombre}: color del texto {e["colTexto"]} (esperado {col_texto})')
            bien &= comprobar(abs(f_aguja(e) - f) < 0.003, f'{nombre}: la aguja está en {f_aguja(e):.3f} (esperado {f:.3f})')
            bien &= comprobar(e['arcoVisible'] and e['marcaVisible'], f'{nombre}: se pintan el arco y la marca de «lo habitual»')
            bien &= comprobar(abs(float(e['trazo'].split()[0]) - f * math.pi * 120) < 0.06, f'{nombre}: el arco llega hasta la aguja ({e["trazo"]})')
            bien &= comprobar(abs(f_marca(e) - POSICION_HABITUAL) < 0.003, f'{nombre}: la marca de «lo habitual» está en {f_marca(e):.3f}')
            bien &= comprobar(rgb_css(e['punto']) == rgb(col), f'{nombre}: el punto de la etiqueta del hábito lleva el color de la aguja')
            if horas in (12, 24, 38.4):
                p.screenshot(path=str(CAPTURAS / f'2_ritmo_{str(horas).replace(".", "_")}h.png'))
            if horas == 24:
                bien &= comprobar(abs(f_aguja(e) - f_marca(e)) < 0.003, 'a las 24 h exactas, la aguja está justo sobre la marca de «lo habitual»')

        # Registrar de nuevo lo vuelve a poner a cero y no cambia el ritmo
        p.locator('.registrar').click()
        p.locator('dialog[open] .pildora', has_text='Omitir').click()
        e = estado(p)
        bien &= comprobar(e['texto'] == ['0 min', 'desde el último registro', 'tu ritmo habitual: 24 h'], f'al registrar vuelve a cero y el ritmo sigue en 24 h: «{" | ".join(e["texto"])}»')
        bien &= comprobar(e['col'] == '#c0583b' and abs(f_aguja(e)) < 0.003, 'y la aguja vuelve a la izquierda, en terracota')
        bien &= comprobar(s.errores == [], f'sin errores en la consola: {s.errores}')
        bien &= comprobar(s.fuera_de_origen() == [], f'sin peticiones fuera del origen: {s.fuera_de_origen()}')

    # ---------- 3. Un ritmo de varios días se dice en días
    with navegador(base) as s:
        p = abrir(s, base, registros(madrid(11, 16, 22), madrid(11, 19, 22), madrid(11, 22, 22)), madrid(11, 24, 10))
        e = estado(p)
        bien &= comprobar(e['texto'] == ['36 h', 'desde el último registro', 'tu ritmo habitual: 3 días'], f'ritmo de 72 h: «{" | ".join(e["texto"])}»')
        bien &= comprobar(e['col'] == '#bc692d', f'36 h de 72 h es la mitad de lo habitual: {e["col"]}')

    # ---------- 4. Con la hora de dormir ya aprendida (de día y de noche: 08:00, 21:00 y 23:00 durante 7 días)
    with navegador(base) as s:
        dias = [d for d in range(16, 23)]
        momentos = [madrid(11, d, h) for d in dias for h in (8, 21, 23)]
        p = abrir(s, base, registros(*momentos), madrid(11, 23, 8))
        e = estado(p)
        bien &= comprobar(e['texto'] == ['9 h', 'desde el último registro', 'tu ritmo habitual: 9 h'], f'con hora de dormir aprendida: «{" | ".join(e["texto"])}»')
        bien &= comprobar(e['col'] == '#b7791f', f'a las 9 h exactas, color de «lo habitual»: {e["col"]}')

    # ---------- 5. El texto del indicador se lee sobre el fondo, en todo el recorrido del color
    with navegador(base) as s:
        p = abrir(s, base, CADA_24H, ULTIMO_24H)
        fondo = rgb(p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--fondo').trim()"))
        colores = p.evaluate(
            "import('/js/ritmo.js').then((m) => Array.from({ length: 17 }, (_, i) => [i / 10, m.colorTexto(i / 10), m.colorAguja(i / 10)]))"
        )
        peor_texto = min(contraste(rgb(t), fondo) for _, t, _ in colores)
        peor_aguja = min(contraste(rgb(a), fondo) for _, _, a in colores)
        bien &= comprobar(peor_texto >= 4.5, f'el texto del indicador contrasta al menos 4,5:1 con el fondo en todo el recorrido (peor: {peor_texto:.2f}:1)')
        bien &= comprobar(peor_aguja >= 3, f'la aguja contrasta al menos 3:1 con el fondo en todo el recorrido (peor: {peor_aguja:.2f}:1)')

    # ---------- 6. Pantallas pequeñas y texto grande: nada se corta ni se pisa
    for ancho, alto, ts, nombre in [(320, 568, '1', 'pequena'), (390, 844, '1.3', 'muy_grande'), (360, 640, '1.3', 'media_muy_grande')]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            p = abrir(s, base, CADA_24H, ULTIMO_24H + datetime.timedelta(hours=12))
            p.evaluate(f"document.documentElement.style.setProperty('--ts','{ts}')")
            bien &= comprobar(not p.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth'), f'{ancho}x{alto} a texto {ts}: sin desplazamiento horizontal')
            caja = p.evaluate(
                """() => {
              const t = document.querySelector('.indicador-texto').getBoundingClientRect();
              const i = document.querySelector('.indicador').getBoundingClientRect();
              const b = document.querySelector('.registrar').getBoundingClientRect();
              return { tIzq: t.left, tDer: t.right, tAbajo: t.bottom, iIzq: i.left, iDer: i.right, botonArriba: b.top };
            }"""
            )
            bien &= comprobar(caja['tIzq'] >= caja['iIzq'] - 0.5 and caja['tDer'] <= caja['iDer'] + 0.5, f'{ancho}x{alto} a texto {ts}: las tres líneas caben a lo ancho del indicador')
            bien &= comprobar(caja['tAbajo'] <= caja['botonArriba'], f'{ancho}x{alto} a texto {ts}: el texto del indicador no pisa «Registrar ahora» (queda {caja["botonArriba"] - caja["tAbajo"]:.0f} px)')
            p.screenshot(path=str(CAPTURAS / f'6_hoy_{nombre}.png'))

print('\nRESULTADO:', 'todo bien' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
