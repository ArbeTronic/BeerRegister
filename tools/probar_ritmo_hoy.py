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


# Siete tardes iguales (del 9 al 15 de noviembre), con registros a las 21:00, 22:00 y 23:00: lo habitual para las tarjetas de tendencia.
HABITUALES = registros(*[madrid(11, d, h) for d in range(9, 16) for h in (21, 22, 23)])
GRIS_TARJETA = (0x55, 0x62, 0x6A)  # --tinta-suave: flecha plana
SALVIA = (0x3F, 0x7F, 0x63)
TERRACOTA = (0xC0, 0x58, 0x3B)
# Forma de cada flecha, de la maqueta: triángulo hacia arriba, hacia abajo y barra plana.
FORMAS = {'arriba': 'M10 3 L18 16 L2 16 Z', 'abajo': 'M10 17 L18 4 L2 4 Z', 'plana': 'M2 8 L18 8 L18 12 L2 12 Z'}


def nb(texto):
    return texto.replace(' ', '\u00a0')


def tarjetas(p):
    """Lo que dicen las tres tarjetas: [(etiqueta, texto, flecha, color de la flecha, forma de la flecha)]."""
    return p.evaluate(
        """() => [...document.querySelectorAll('.tarjeta')].map((t) => [
          t.querySelector('.tarjeta-etiqueta').textContent,
          t.querySelector('.tarjeta-texto').textContent,
          t.dataset.flecha,
          getComputedStyle(t.querySelector('path')).fill,
          t.querySelector('path').getAttribute('d'),
        ])"""
    )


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
            p.screenshot(path=str(CAPTURAS / f'6_hoy_{nombre}.png'))
            # El botón va pegado encima de la barra y, mientras no se desplaza, puede tapar parte del indicador en pantallas pequeñas (a propósito):
            # el reparto de las cajas se mide con la pantalla desplazada hasta el final, donde cada cosa está en su sitio.
            p.evaluate("() => { const c = document.querySelector('.hoy-cuerpo'); c.scrollTop = c.scrollHeight; }")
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

    # ---------- 7. Tarjetas de tendencia
    ETIQUETAS = ['Cuándo empezaste', 'A qué ritmo', 'Cantidad hoy']
    with navegador(base) as s:
        p = abrir(s, base, [], madrid(11, 16, 23, 30))
        c = tarjetas(p)
        bien &= comprobar([x[0] for x in c] == ETIQUETAS, f'tres tarjetas, en su orden: {[x[0] for x in c]}')
        bien &= comprobar(all(x[1] == 'Reuniendo datos' and x[2] == 'plana' for x in c), 'el primer día las tres dicen «Reuniendo datos», con flecha plana')
        bien &= comprobar(p.get_by_role('group', name='Tu tendencia de hoy').count() == 1, 'las tres forman un grupo con nombre para lectores de pantalla')
        bien &= comprobar(p.locator('.tarjeta svg[aria-hidden="true"]').count() == 3, 'las flechas van ocultas a lectores de pantalla (lo dice el texto)')
        p.screenshot(path=str(CAPTURAS / '7_tarjetas_primer_dia.png'))
        bien &= comprobar(s.errores == [], f'sin errores en la consola: {s.errores}')

    with navegador(base) as s:
        # Hoy: empieza 1 h 10 min más tarde, va más rápido y lleva 3 como siempre
        p = abrir(s, base, HABITUALES + registros(madrid(11, 16, 22, 10), madrid(11, 16, 22, 40), madrid(11, 16, 23, 10)), madrid(11, 16, 23, 30))
        c = tarjetas(p)
        esperado = [
            ('Cuándo empezaste', '1\u00a0h 10\u00a0min más tarde que de costumbre', 'arriba'),
            ('A qué ritmo', 'Más rápido que tu media', 'abajo'),
            ('Cantidad hoy', '3 · como tu media', 'plana'),
        ]
        for (etiqueta, texto, flecha), x in zip(esperado, c):
            bien &= comprobar(x[0] == etiqueta and x[1] == texto and x[2] == flecha, f'«{etiqueta}»: «{x[1]}» con flecha {x[2]}')
        colores = [rgb_css(x[3]) for x in c]
        bien &= comprobar(colores == [SALVIA, TERRACOTA, GRIS_TARJETA], f'colores de las flechas: salvia, terracota y gris ({colores})')
        bien &= comprobar([x[4] for x in c] == [FORMAS['arriba'], FORMAS['abajo'], FORMAS['plana']], 'formas de las flechas: triángulo arriba, triángulo abajo y barra plana')
        p.screenshot(path=str(CAPTURAS / '7_tarjetas_mezcla.png'))

    with navegador(base) as s:
        p = abrir(s, base, HABITUALES, madrid(11, 16, 12))
        c = tarjetas(p)
        bien &= comprobar([x[1] for x in c] == ['Sin registros hoy', 'Sin registros hoy', '0 · 3 menos que tu media'], f'sin registros hoy: {[x[1] for x in c]}')
        bien &= comprobar([x[2] for x in c] == ['plana', 'plana', 'arriba'], 'flechas: plana, plana y arriba')

    # Registrar cambia las tarjetas al momento; deshacer las devuelve
    with navegador(base) as s:
        p = abrir(s, base, HABITUALES, madrid(11, 16, 21, 30))
        antes = [x[1] for x in tarjetas(p)]
        bien &= comprobar(antes[0] == 'Sin registros hoy', 'antes de registrar: «Sin registros hoy»')
        p.locator('.registrar').click()
        p.wait_for_timeout(500)
        p.locator('dialog[open] .pildora', has_text='Omitir').click()
        c = tarjetas(p)
        bien &= comprobar([x[1] for x in c] == [f'{nb("30 min")} más tarde que de costumbre', 'Reuniendo datos', '1 · 2 menos que tu media'], f'al registrar, las tarjetas cuentan lo de hoy: {[x[1] for x in c]}')
        p.locator('.registrar').click()
        p.wait_for_timeout(500)
        p.locator('dialog[open] .enlace', has_text='Deshacer registro').click()
        bien &= comprobar([x[1] for x in tarjetas(p)] == [f'{nb("30 min")} más tarde que de costumbre', 'Reuniendo datos', '1 · 2 menos que tu media'], 'al deshacer el segundo registro, vuelve a lo anterior')
        bien &= comprobar(s.errores == [], f'sin errores en la consola: {s.errores}')
        bien &= comprobar(s.fuera_de_origen() == [], 'sin peticiones fuera del origen')

    # ---------- 8. Tarjetas y botón «Registrar ahora» en pantallas pequeñas y con texto grande
    MEZCLA = HABITUALES + registros(madrid(11, 16, 22, 10), madrid(11, 16, 22, 40), madrid(11, 16, 23, 10))
    # El último dato de cada tamaño dice si debe verse sin palabras partidas. En 360x640 y 320x568 con texto «Muy grande» no caben
    # tres columnas sin partir «empezaste» o «costumbre»: se mide y se cuenta, pero no se exige hasta decidir cómo se coloca ahí.
    TAMANOS = [(390, 844, '1', 'normal', True), (320, 568, '1', 'pequena', True), (360, 800, '1.15', 'grande', True), (390, 844, '1.3', 'muy_grande', True),
               (360, 640, '1.3', 'media_muy_grande', False), (320, 568, '1.3', 'pequena_muy_grande', False)]
    for ancho, alto, ts, nombre, sin_partir in TAMANOS:
        with navegador(base, ancho=ancho, alto=alto) as s:
            p = abrir(s, base, MEZCLA, madrid(11, 16, 23, 30))
            p.evaluate(f"document.documentElement.style.setProperty('--ts','{ts}')")
            medidas = p.evaluate(
                """() => {
              const fila = document.querySelector('.tarjetas').getBoundingClientRect();
              const cajas = [...document.querySelectorAll('.tarjeta')].map((t) => t.getBoundingClientRect());
              const cortados = [...document.querySelectorAll('.tarjeta-texto, .tarjeta-etiqueta')].filter((e) => e.scrollWidth > e.clientWidth + 0.5).length;
              // cuánto se sale cada caja (etiqueta, flecha, texto) de la zona útil de su tarjeta: dentro del borde y del relleno
              let sobresale = 0;
              for (const t of document.querySelectorAll('.tarjeta')) {
                const c = t.getBoundingClientRect(), e = getComputedStyle(t);
                const izq = c.left + parseFloat(e.borderLeftWidth) + parseFloat(e.paddingLeft);
                const der = c.right - parseFloat(e.borderRightWidth) - parseFloat(e.paddingRight);
                for (const h of t.children) {
                  const r = h.getBoundingClientRect();
                  sobresale = Math.max(sobresale, izq - r.left, r.right - der);
                }
              }
              const cuerpo = document.querySelector('.hoy-cuerpo');
              // palabras (o «10 min», que lleva espacio duro) que el navegador ha tenido que partir entre dos líneas
              const partidas = [];
              for (const e of document.querySelectorAll('.tarjeta-texto, .tarjeta-etiqueta')) {
                const nodo = e.firstChild, texto = nodo.textContent;
                for (const m of texto.matchAll(/[^ ]+/g)) {
                  const rango = document.createRange();
                  rango.setStart(nodo, m.index);
                  rango.setEnd(nodo, m.index + m[0].length);
                  if (new Set([...rango.getClientRects()].map((r) => Math.round(r.top))).size > 1) partidas.push(m[0].replace(/\u00A0/g, ' '));
                }
              }
              return { partidas, tops: cajas.map((c) => Math.round(c.top)), lefts: cajas.map((c) => c.left), izq: fila.left, der: fila.right, altos: cajas.map((c) => Math.round(c.height)), cortados, sobresale, horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth || cuerpo.scrollWidth > cuerpo.clientWidth };
            }"""
            )
            lab = f'{ancho}x{alto} a texto {ts}'
            bien &= comprobar(not medidas['horizontal'] and medidas['izq'] >= 0 and medidas['der'] <= ancho + 0.5, f'{lab}: las tarjetas caben a lo ancho')
            bien &= comprobar(medidas['cortados'] == 0, f'{lab}: ningún texto de las tarjetas se sale de su caja')
            bien &= comprobar(medidas['sobresale'] <= 0.5, f'{lab}: ninguna etiqueta, flecha o texto se sale de su tarjeta ({medidas["sobresale"]:.1f} px de más)')
            bien &= comprobar(len(set(medidas['altos'])) == 1, f'{lab}: las tres tarjetas miden lo mismo de alto ({medidas["altos"]})')
            bien &= comprobar(len(set(medidas['tops'])) == 1 and medidas['lefts'] == sorted(medidas['lefts']), f'{lab}: las tres tarjetas van en una fila, en su orden')
            if sin_partir:
                bien &= comprobar(medidas['partidas'] == [], f'{lab}: ninguna palabra ni «10 min» se parte entre líneas ({medidas["partidas"]})')
            else:
                print(f'       {lab}: palabras partidas entre líneas (pendiente de decidir): {medidas["partidas"]}')
            p.screenshot(path=str(CAPTURAS / f'8_tarjetas_{nombre}.png'))

            # «Registrar ahora» (principio 1: un toque registra) queda a la vista sin desplazar nada. Si Hoy cabe entero, está en su sitio de siempre,
            # a 12 px del indicador; si no, pegado a 12 px de la barra de pestañas, con un fondo que tapa lo que pasa por debajo al desplazar.
            def medir_boton():
                return p.evaluate(
                    """() => {
                  const r = (s) => document.querySelector(s).getBoundingClientRect();
                  const cuerpo = document.querySelector('.hoy-cuerpo'), zona = document.querySelector('.registrar-zona');
                  const boton = r('.registrar'), zr = zona.getBoundingClientRect();
                  const fondo = getComputedStyle(zona, '::before');
                  const sobre = (x, y) => document.elementFromPoint(x, y);
                  const ultimo = [...document.querySelectorAll('.retraso-atajos .atajo')].pop().getBoundingClientRect();
                  return {
                    desborda: cuerpo.scrollHeight > cuerpo.clientHeight + 1,
                    cuerpoArriba: cuerpo.getBoundingClientRect().top, cuerpoIzq: cuerpo.getBoundingClientRect().left, cuerpoDer: cuerpo.getBoundingClientRect().right,
                    botonArriba: boton.top, botonAbajo: boton.bottom, botonAncho: boton.width, filaAncho: r('.tarjetas').width,
                    indicadorAbajo: r('.indicador').bottom, retrasoArriba: r('.retraso').top, atajosAbajo: r('.retraso-atajos').bottom, barraArriba: r('#pestanas').top,
                    fondoColor: fondo.backgroundColor, pantallaColor: getComputedStyle(document.body).backgroundColor,
                    fondoArriba: zr.top + parseFloat(fondo.top), fondoAbajo: zr.bottom - parseFloat(fondo.bottom),
                    fondoIzq: zr.left + parseFloat(fondo.left), fondoDer: zr.right - parseFloat(fondo.right),
                    encimaDelBoton: !!sobre(boton.left + boton.width / 2, boton.top - 4)?.closest('.registrar-zona'),
                    botonRecibeToque: !!sobre(boton.left + boton.width / 2, boton.top + boton.height / 2)?.closest('.registrar'),
                    ultimoAtajoRecibeToque: !!sobre(ultimo.left + ultimo.width / 2, ultimo.top + ultimo.height / 2)?.closest('.atajo'),
                  };
                }"""
                )

            m = medir_boton()
            bien &= comprobar(m['botonAbajo'] <= m['barraArriba'] + 0.5 and m['botonArriba'] >= m['cuerpoArriba'], f'{lab}: «Registrar ahora» está a la vista sin desplazar ({m["botonArriba"]:.0f}-{m["botonAbajo"]:.0f} px; la barra empieza a {m["barraArriba"]:.0f})')
            if m['desborda']:
                # Hoy se desplaza. O bien el botón queda pegado a 12 px de la barra (su sitio de siempre quedaría tapado) o bien, si todavía cabe en su
                # sitio y lo que no cabe son los atajos de debajo (con «Un periodo…» en su propia fila pasa desde texto grande), sigue a 12 px del indicador.
                fijo = abs(m['barraArriba'] - m['botonAbajo'] - 12) <= 0.5
                en_su_sitio = abs(m['botonArriba'] - m['indicadorAbajo'] - 12) <= 0.5 and m['botonAbajo'] <= m['barraArriba'] - 12 + 0.5
                bien &= comprobar(fijo or en_su_sitio, f'{lab}: Hoy no cabe entero y el botón queda pegado a 12 px de la barra ({m["barraArriba"] - m["botonAbajo"]:.1f}) o, si aún cabe en su sitio, a 12 px del indicador ({m["botonArriba"] - m["indicadorAbajo"]:.1f})')
                if fijo:
                    # El fondo: 8 px por encima del botón, hasta la barra por debajo y de lado a lado de la zona que se desplaza
                    bien &= comprobar(m['fondoArriba'] <= m['botonArriba'] - 8 + 0.5 and m['fondoAbajo'] >= m['barraArriba'] - 0.5 and m['fondoIzq'] <= m['cuerpoIzq'] + 0.5 and m['fondoDer'] >= m['cuerpoDer'] - 0.5,
                                      f'{lab}: el fondo cubre 8 px sobre el botón, llega a la barra y ocupa todo el ancho')
                else:
                    print(f'       {lab}: el botón sigue en su sitio y lo que se desplaza son los atajos de debajo')
            else:
                bien &= comprobar(abs(m['botonArriba'] - m['indicadorAbajo'] - 12) <= 0.5, f'{lab}: Hoy cabe entero y el botón sigue en su sitio, a 12 px del indicador ({m["botonArriba"] - m["indicadorAbajo"]:.1f})')
            bien &= comprobar(abs(m['botonAncho'] - m['filaAncho']) <= 0.5, f'{lab}: el botón ocupa todo el ancho ({m["botonAncho"]:.0f} de {m["filaAncho"]:.0f} px)')
            bien &= comprobar(m['fondoColor'] == m['pantallaColor'], f'{lab}: el fondo del botón es del color de la pantalla ({m["fondoColor"]})')
            bien &= comprobar(m['encimaDelBoton'] and m['botonRecibeToque'], f'{lab}: el fondo va por encima de lo que se desplaza y por debajo del botón, que recibe el toque')
            if not m['desborda']:
                bien &= comprobar(m['ultimoAtajoRecibeToque'], f'{lab}: Hoy cabe entero y el último atajo («Un periodo…») recibe el toque')
            else:
                # Al llegar al final se ven los atajos enteros, el botón ya no los tapa y el último («Un periodo…») recibe el toque
                p.evaluate("() => { const c = document.querySelector('.hoy-cuerpo'); c.scrollTop = c.scrollHeight; }")
                f = medir_boton()
                bien &= comprobar(f['atajosAbajo'] <= f['barraArriba'] + 0.5 and f['botonAbajo'] <= f['retrasoArriba'] + 0.5 and f['ultimoAtajoRecibeToque'],
                                  f'{lab}: al desplazar hasta el final se ven los atajos de retraso enteros, sin que el botón los tape ({f["atajosAbajo"]:.0f} px; la barra empieza a {f["barraArriba"]:.0f})')
                bien &= comprobar(abs(f['barraArriba'] - f['atajosAbajo'] - 20) <= 0.5, f'{lab}: y quedan 20 px de aire entre los atajos y la barra ({f["barraArriba"] - f["atajosAbajo"]:.1f})')
                p.screenshot(path=str(CAPTURAS / f'8_tarjetas_{nombre}_final.png'))
                p.evaluate("() => { document.querySelector('.hoy-cuerpo').scrollTop = 0; }")
            if nombre == 'pequena_muy_grande':
                # El peor caso: un toque en «Registrar ahora» sin desplazar nada guarda un registro y abre la hoja de ánimo
                antes = p.evaluate("JSON.parse(localStorage.getItem('marea_entradas_v1')).length")
                c = p.locator('.registrar').bounding_box()
                p.touchscreen.tap(c['x'] + c['width'] / 2, c['y'] + c['height'] / 2)
                p.wait_for_timeout(400)
                despues = p.evaluate("JSON.parse(localStorage.getItem('marea_entradas_v1')).length")
                bien &= comprobar(despues == antes + 1 and p.locator('dialog.hoja[open]').count() == 1, f'{lab}: un toque en «Registrar ahora», sin desplazar, registra y abre la hoja de ánimo ({antes} → {despues})')

print('\nRESULTADO:', 'todo bien' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
