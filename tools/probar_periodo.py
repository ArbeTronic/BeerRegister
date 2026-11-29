"""Prueba de «Un periodo…» (la hoja «Marcar un periodo») en un Chrome real con pantalla de móvil: el botón en Hoy, los cuatro tramos,
«Creo que fueron…» y «No recuerdo cuánto» (con la estimación de la app y con «sin estimar»), solapes, «Deshacer», doble toque,
fallo de guardado, hábito de tabaco y tamaños de pantalla. Datos inventados y hora controlada: sábado 28 de noviembre de 2026, 21:30 en Madrid.
Uso: python3 tools/probar_periodo.py [carpeta_para_capturas]"""
import datetime
import json
import os
import pathlib
import re
import sys
from zoneinfo import ZoneInfo

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from navegador import comprobar as _comprobar, navegador, servidor  # noqa: E402

# Con PARAR_AL_FALLAR=1 se corta en la primera comprobación que falla: sirve para romper el código a propósito y ver que alguna prueba lo nota, sin esperar a las demás.
PARAR_AL_FALLAR = bool(os.environ.get('PARAR_AL_FALLAR'))


def comprobar(condicion, texto):
    ok = _comprobar(condicion, texto)
    if PARAR_AL_FALLAR and not ok:
        print('\nRESULTADO: HAY FALLOS (parado en el primero)')
        raise SystemExit(1)
    return ok


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_periodo')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
AHORA = datetime.datetime(2026, 11, 28, 21, 30, tzinfo=MADRID)  # sábado
AHORA_UTC = AHORA.astimezone(datetime.timezone.utc)
UN_SEGUNDO = datetime.timedelta(seconds=1)


def ms(a, m, d, h=0, mi=0):
    """Milisegundos desde 1970 de una hora de reloj de Madrid (con su cambio de hora)."""
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


# ---------- Datos inventados
# Cinco viernes y cinco sábados con registros (y los otros tres de cada ocho, sin ninguno), más uno a las 19:30 de hoy.
# Cuentas a mano de lo que debe estimar la app:
#   «Ayer» (viernes 27, entero): viernes 2, 3, 4, 3, 5 → mediana 3, entre 2 y 5, sin registros dentro.
#   «Desde el último» (hoy 19:30 → 21:30): sábados 2, 3, 1, 2, 4 → mediana 2, entre 1 y 4, sin registros dentro.
#   «Esta semana» (lunes 23 → ahora): semanas 4, 6, 5, 5, 9 → mediana 5, entre 4 y 9; hay 1 registro dentro → ≈4, entre 3 y 8.
#   Sábado 21 de noviembre entero: sábados 3, 1, 2, 4 (cuatro, par: la mediana toma el central de arriba, 3) y 2 registros dentro → ≈1, entre 0 y 2.
VIERNES = [((2026, 11, 20), 2), ((2026, 11, 13), 3), ((2026, 11, 6), 4), ((2026, 10, 30), 3), ((2026, 10, 23), 5)]
SABADOS = [((2026, 11, 21), 2), ((2026, 11, 14), 3), ((2026, 11, 7), 1), ((2026, 10, 31), 2), ((2026, 10, 24), 4)]
HORAS_VIERNES = [(19, 0), (20, 15), (21, 30), (22, 45), (23, 30)]
HORAS_SABADO = [(20, 0), (20, 30), (21, 0), (21, 20)]
ULTIMO = ms(2026, 11, 28, 19, 30)
AJENA = {'id': 'aj1', 'tipo': 'nota', 'ts': ms(2026, 11, 1, 12), 'texto': 'entrada de otra versión, inventada'}


def registro(ts, habito='alcohol'):
    return {'id': f'ej{ts}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


def historial():
    r = []
    for (a, m, d), n in VIERNES:
        r += [registro(ms(a, m, d, h, mi)) for h, mi in HORAS_VIERNES[:n]]
    for (a, m, d), n in SABADOS:
        r += [registro(ms(a, m, d, h, mi)) for h, mi in HORAS_SABADO[:n]]
    r.append(registro(ULTIMO))
    return r


def sembrar(entradas=None, ajustes=None, sin_guardar=False):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez (solo en la app: en about:blank no se puede tocar localStorage)
    y, si se pide, hace que guardar falle como con el almacenamiento lleno."""
    js = "if (location.protocol === 'http:') {\n"
    if entradas is not None:
        js += f"  if (localStorage.getItem('marea_entradas_v1') === null) localStorage.setItem('marea_entradas_v1', {json.dumps(json.dumps(entradas))});\n"
    if ajustes is not None:
        js += f"  if (localStorage.getItem('marea_ajustes_v1') === null) localStorage.setItem('marea_ajustes_v1', {json.dumps(json.dumps(ajustes))});\n"
    js += "}\n"
    if sin_guardar:
        js += "Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };\n"
    return js


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


def entradas(p):
    return p.evaluate("JSON.parse(localStorage.getItem('marea_entradas_v1') || '[]')")


def solo(p, tipo):
    return [e for e in entradas(p) if e['tipo'] == tipo]


def abrir(s, reloj=True):
    """Una página de la app. Con reloj, la hora está parada en AHORA + 1 s y solo avanza con p.clock.run_for."""
    p = s.contexto.new_page()
    if reloj:
        p.clock.install(time=AHORA_UTC)
        p.clock.pause_at(AHORA_UTC + UN_SEGUNDO)
    p.goto(s.url_base + '/index.html')
    p.wait_for_selector('.hoy')
    return p


def hoja_abierta(p):
    return p.locator('dialog.hoja[open]')


def abrir_hoja(p):
    p.locator('.atajo.periodo').click()
    p.wait_for_selector('dialog.hoja[open]')
    p.wait_for_timeout(500)  # durante los primeros 400 ms las hojas no admiten toques


def opcion(p, texto):
    return p.locator('dialog[open] .opcion', has_text=re.compile(f'^{re.escape(texto)}$'))


def elegir(p, texto):
    opcion(p, texto).click()


def marcados(p):
    """Los botones de la hoja que están pulsados (aria-pressed), en orden: el tramo y el modo."""
    return [limpio(b.inner_text()) for b in p.locator('dialog[open] .opcion[aria-pressed="true"]').all()]


def pista(p):
    return limpio(p.locator('#periodo-pista').text_content())


def nota_cifra(p):
    return limpio(p.locator('dialog[open] .periodo-bloque:not([hidden]) .periodo-nota').text_content())


def solape(p):
    """El aviso de solape, o None si no se ve."""
    c = p.locator('dialog[open] .periodo-grupo .periodo-nota').first
    return limpio(c.text_content()) if c.is_visible() else None


def caja_estimada(p):
    return p.locator('dialog[open] .estimado-app')


def campo(p, nombre):
    """El campo de fecha «Desde» o «Hasta» de la hoja abierta (acotado a ella: el botón «Registrar ahora» de Hoy dice «…desde el último registro»)."""
    return p.locator('dialog[open]').get_by_label(nombre, exact=True)


def leer_caja(p):
    """Lo que dice la caja violeta de «Estimado por la app»: cifra, unidad, rango (None si no hay) y párrafos."""
    c = caja_estimada(p)
    return {
        'grande': limpio(c.locator('.estimado-grande').text_content()),
        'unidad': limpio(c.locator('.estimado-unidad').text_content()),
        'rango': limpio(c.locator('.estimado-rango').text_content()) if c.locator('.estimado-rango').count() else None,
        'parrafos': [limpio(x) for x in c.locator('p').all_text_contents()],
    }


def aviso(p):
    """(texto, texto de la acción) del aviso de abajo, tras dejar que corra el cuadro de animación en el que se escribe; (None, None) si no se ve."""
    p.clock.run_for(50)
    caja = p.locator('#aviso')
    if caja.is_hidden():
        return None, None
    accion = caja.locator('.aviso-accion')
    texto = limpio(caja.locator('span').inner_text()) if accion.count() else limpio(caja.inner_text())
    return texto, (limpio(accion.inner_text()) if accion.count() else None)


def pulsar_guardar(p):
    p.locator('dialog[open] button.principal').click()


def pulsar_deshacer(p):
    p.wait_for_timeout(500)  # el botón no admite toques los primeros 400 ms
    p.locator('#aviso .aviso-accion').click()


def indicador(p):
    return limpio(p.locator('.indicador-texto').inner_text())


CONTRASTE = r"""(sel) => {
  const el = document.querySelector(sel);
  if (!el) return null;
  const num = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); const v = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const capas = [];
  for (let e = el; e; e = e.parentElement) {
    const c = num(getComputedStyle(e).backgroundColor);
    if (c[3] > 0) capas.push(c);
    if (c[3] === 1) break;
  }
  let [r, g, b] = [255, 255, 255];
  for (const [R, G, B, A] of capas.reverse()) { r = R * A + r * (1 - A); g = G * A + g * (1 - A); b = B * A + b * (1 - A); }
  const t = num(getComputedStyle(el).color);
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = (x, y, z) => 0.2126 * lin(x) + 0.7152 * lin(y) + 0.0722 * lin(z);
  const l1 = lum(t[0], t[1], t[2]), l2 = lum(r, g, b);
  const [a, c] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (a + 0.05) / (c + 0.05);
}"""


def contraste(p, selector):
    return p.evaluate(CONTRASTE, selector)


with servidor() as base:
    # ---------- 1. Con historial: el botón en Hoy, la hoja y los cuatro tramos
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(historial() + [AJENA]))
        p = abrir(s)
        chip = p.locator('.atajo.periodo')
        bien &= comprobar(chip.count() == 1 and limpio(chip.inner_text()) == 'Un periodo…', 'en Hoy hay un botón «Un periodo…»')
        bien &= comprobar(chip.get_attribute('aria-label') == 'Un periodo…, marcar un rato en el que no anotaste', 'con un nombre que dice qué hace para lectores de pantalla')
        otros = p.locator('.retraso-atajos .atajo:not(.periodo)')
        cc, co = chip.bounding_box(), otros.last.bounding_box()
        rejilla = p.locator('.retraso-atajos').bounding_box()
        bien &= comprobar(otros.count() == 5 and cc['y'] >= co['y'] + co['height'] and abs(cc['width'] - rejilla['width']) < 1, f'va en su propia fila, a todo el ancho ({cc["width"]:.0f} px) y debajo de los cinco «hace…»')
        bien &= comprobar(chip.evaluate('e => getComputedStyle(e).borderTopStyle') == 'dashed', 'con borde discontinuo: no es un «hace…» sino otra cosa')
        indicador_antes = indicador(p)
        tarjetas_antes = limpio(p.locator('.hoy-tarjetas').inner_text()) if p.locator('.hoy-tarjetas').count() else None
        p.screenshot(path=str(CAPTURAS / '1_hoy.png'))

        abrir_hoja(p)
        bien &= comprobar(p.get_by_role('dialog', name='Marcar un periodo').count() == 1, 'la hoja se llama «Marcar un periodo» para lectores de pantalla')
        bien &= comprobar(p.locator('dialog .hoja-titulo').inner_text() == 'Marcar un periodo', 'título «Marcar un periodo»')
        bien &= comprobar(p.locator('dialog .hoja-sub').inner_text() == 'Para un rato en el que no anotaste. Dime cuándo fue y, si lo recuerdas, cuánto.', 'subtítulo de la maqueta')
        bien &= comprobar(p.get_by_role('group', name='¿Qué periodo?').count() == 1 and p.get_by_role('group', name='¿Cuánto?').count() == 1, 'dos grupos con nombre: «¿Qué periodo?» y «¿Cuánto?»')
        tramos = [limpio(t) for t in p.locator('dialog [aria-labelledby="periodo-que"] .opcion').all_inner_texts()]
        modos = [limpio(t) for t in p.locator('dialog [aria-labelledby="periodo-cuanto"] .opcion').all_inner_texts()]
        bien &= comprobar(tramos == ['Desde el último', 'Ayer', 'Esta semana', 'Un rango'], f'tramos: {tramos}')
        bien &= comprobar(modos == ['Creo que fueron…', 'No recuerdo cuánto'], f'modos: {modos}')

        bien &= comprobar(marcados(p) == ['Desde el último', 'Creo que fueron…'], f'con registros se propone «Desde el último» y «Creo que fueron…»: {marcados(p)}')
        fondos = p.locator('dialog[open] .opcion').evaluate_all('es => es.map(e => [e.getAttribute("aria-pressed"), getComputedStyle(e).backgroundColor])')
        bien &= comprobar({f[1] for f in fondos if f[0] == 'true'} == {'rgb(36, 72, 90)'} and {f[1] for f in fondos if f[0] == 'false'} == {'rgb(255, 255, 255)'},
                          f'lo elegido se ve en azul marino y lo demás en blanco, no solo para lectores de pantalla: {fondos}')
        for estado, minimo in [('true', 4.5), ('false', 4.5)]:
            valor = contraste(p, f'dialog[open] .opcion[aria-pressed="{estado}"]')
            bien &= comprobar(valor is not None and valor >= minimo, f'contraste del texto de una opción {"elegida" if estado == "true" else "sin elegir"}: {valor:.2f} (mínimo {minimo})')
        bien &= comprobar(pista(p) == 'Desde tu último registro (19:30) hasta ahora: 2 h.', f'pista: «{pista(p)}»')
        bien &= comprobar(p.locator('.mas-valor').inner_text() == '1' and limpio(p.locator('.periodo-unidad').inner_text()) == 'bebida en el periodo', 'empieza en 1 «bebida en el periodo»')
        bien &= comprobar(nota_cifra(p) == 'Ese periodo no tiene registros: tu cifra cuenta como estimada por ti.', f'nota sin registros dentro: «{nota_cifra(p)}»')
        bien &= comprobar(solape(p) is None, 'sin periodos marcados no hay aviso de solape')
        bien &= comprobar(p.locator('dialog .periodo-fechas').is_hidden(), 'las dos fechas solo salen con «Un rango»')
        p.screenshot(path=str(CAPTURAS / '2_hoja_ultimo.png'))

        # Contador
        p.get_by_role('button', name='Una más').click()
        p.get_by_role('button', name='Una más').click()
        bien &= comprobar(p.locator('.mas-valor').inner_text() == '3' and limpio(p.locator('.periodo-unidad').inner_text()) == 'bebidas en el periodo', 'dos veces «+» → 3 «bebidas en el periodo»')
        for _ in range(3):
            p.get_by_role('button', name='Una menos').click()
        # Con aria-disabled el botón sigue recibiendo toques (solo avisa a los lectores de pantalla): se toca por código y no debe bajar de 0.
        p.evaluate("document.querySelector('[aria-label=\"Una menos\"]').click()")
        bien &= comprobar(p.locator('.mas-valor').inner_text() == '0' and p.get_by_role('button', name='Una menos').get_attribute('aria-disabled') == 'true', 'no baja de 0 (y «Una menos» queda marcado como no disponible)')
        p.evaluate("for (let i = 0; i < 120; i++) document.querySelector('[aria-label=\"Una más\"]').click()")
        bien &= comprobar(p.locator('.mas-valor').inner_text() == '99' and p.get_by_role('button', name='Una más').get_attribute('aria-disabled') == 'true', 'no pasa de 99 (y «Una más» queda marcado como no disponible)')
        p.evaluate("for (let i = 0; i < 98; i++) document.querySelector('[aria-label=\"Una menos\"]').click()")
        bien &= comprobar(p.locator('.mas-valor').inner_text() == '1', 'y se puede volver a 1')

        # Cada tramo, con su pista y su nota
        elegir(p, 'Ayer')
        bien &= comprobar(marcados(p) == ['Ayer', 'Creo que fueron…'], f'al elegir «Ayer» solo queda marcado ese tramo: {marcados(p)}')
        bien &= comprobar(pista(p) == 'Ayer, viernes 27 de noviembre.', f'«Ayer»: «{pista(p)}»')
        bien &= comprobar(nota_cifra(p) == 'Ese periodo no tiene registros: tu cifra cuenta como estimada por ti.', 'ayer no hay registros: la cifra cuenta como estimada por ti')
        elegir(p, 'Esta semana')
        bien &= comprobar(pista(p) == 'Esta semana, del lunes 23 a hoy.', f'«Esta semana»: «{pista(p)}»')
        bien &= comprobar(nota_cifra(p) == 'En ese periodo ya tienes 1 bebida registrada. Tu cifra se compara con lo registrado en el índice.', f'esta semana hay un registro: «{nota_cifra(p)}»')
        elegir(p, 'Un rango')
        bien &= comprobar(p.locator('dialog .periodo-fechas').is_visible(), '«Un rango» enseña «Desde» y «Hasta»')
        bien &= comprobar(campo(p, 'Desde').count() == 1 and campo(p, 'Hasta').count() == 1, 'cada fecha tiene su etiqueta')
        bien &= comprobar(campo(p, 'Desde').get_attribute('max') == '2026-11-28' and campo(p, 'Hasta').get_attribute('max') == '2026-11-28', 'y no se pueden elegir días de después de hoy (max = hoy)')
        bien &= comprobar(pista(p) == 'Elige el primer y el último día. Los dos cuentan enteros.', f'sin fechas: «{pista(p)}»')
        bien &= comprobar(nota_cifra(p) == 'Si ese periodo ya tiene registros, tu cifra se compara con ellos en el índice. Si no, cuenta como estimada por ti.', 'sin fechas, la nota no promete nada concreto')

        def fechas(desde, hasta):
            campo(p, 'Desde').fill(desde)
            campo(p, 'Hasta').fill(hasta)

        fechas('2026-11-20', '2026-11-22')
        bien &= comprobar(pista(p) == 'Del viernes 20 de noviembre al domingo 22 de noviembre.', f'rango de varios días: «{pista(p)}»')
        bien &= comprobar(nota_cifra(p) == 'En ese periodo ya tienes 4 bebidas registradas. Tu cifra se compara con lo registrado en el índice.', f'con 4 registros dentro: «{nota_cifra(p)}»')
        fechas('2026-11-21', '2026-11-21')
        bien &= comprobar(pista(p) == 'Solo el sábado 21 de noviembre.', f'un solo día: «{pista(p)}»')
        fechas('2026-11-20', '2026-11-28')
        bien &= comprobar(pista(p) == 'Del viernes 20 de noviembre a hoy.', f'hasta hoy: «{pista(p)}»')
        fechas('2026-11-28', '2026-11-28')
        bien &= comprobar(pista(p) == 'Hoy, sábado 28 de noviembre, hasta ahora.', f'solo hoy: «{pista(p)}»')
        fechas('2026-11-22', '2026-11-20')
        bien &= comprobar(pista(p) == 'El último día tiene que ser el mismo que el primero o uno posterior.', f'al revés: «{pista(p)}»')
        fechas('2026-11-27', '2026-11-29')
        bien &= comprobar(pista(p) == 'Un periodo tiene que haber pasado ya: elige días hasta hoy.', f'con mañana: «{pista(p)}»')
        fechas('2025-01-01', '2026-11-28')
        bien &= comprobar(pista(p) == 'Un periodo puede abarcar hasta 366 días. Si fue más largo, márcalo en varios.', f'más de 366 días: «{pista(p)}»')

        # Lo que no es válido no se guarda y lo dice dentro de la hoja
        antes = entradas(p)
        pulsar_guardar(p)
        error = p.locator('dialog[open] .hoja-error')
        bien &= comprobar(error.get_attribute('role') == 'alert' and error.inner_text() == 'Un periodo puede abarcar hasta 366 días. Si fue más largo, márcalo en varios.', f'«Guardar» con un rango inválido lo dice dentro de la hoja, como alerta: «{error.inner_text()}»')
        bien &= comprobar(hoja_abierta(p).count() == 1 and entradas(p) == antes, 'y la hoja sigue abierta sin guardar nada')
        elegir(p, 'Desde el último')
        bien &= comprobar(error.inner_text() == '', 'al cambiar de tramo, el error se quita')

        # Cancelar y Escape no guardan; el foco vuelve al botón
        p.get_by_role('button', name='Cancelar').click()
        bien &= comprobar(hoja_abierta(p).count() == 0 and entradas(p) == antes, '«Cancelar» cierra sin guardar nada')
        bien &= comprobar(p.evaluate("document.activeElement && document.activeElement.classList.contains('periodo')"), 'y el foco vuelve al botón «Un periodo…»')
        abrir_hoja(p)
        p.keyboard.press('Escape')
        bien &= comprobar(hoja_abierta(p).count() == 0 and entradas(p) == antes, 'Escape también cierra sin guardar')

        bien &= comprobar(indicador(p) == indicador_antes, 'abrir y cerrar la hoja no cambia nada en Hoy')
        bien &= comprobar(not s.errores, f'sin errores ni avisos en la consola {s.errores or ""}')
        bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

    # ---------- 2. «No recuerdo cuánto»: lo que estima la app (violeta, con su etiqueta) y lo que no puede estimar (discontinuo)
    NOTA_ESTIMADO = 'Solo usa tus registros, no otras estimaciones. Se dibuja en violeta, suma como estimado y no se guarda como dato: se recalcula con tu historial. Olvidar no prueba que fuera poco, por eso es la mediana y no el mínimo.'
    SIN_ESTIMAR_FINAL = 'Queda marcado «sin estimar» y no suma. Cuando haya más semanas con registros, la app podrá estimarlo.'

    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(historial()))
        p = abrir(s)
        abrir_hoja(p)
        elegir(p, 'No recuerdo cuánto')
        bien &= comprobar(marcados(p) == ['Desde el último', 'No recuerdo cuánto'], f'«No recuerdo cuánto» queda marcado: {marcados(p)}')
        bien &= comprobar(p.locator('dialog .periodo-bloque').nth(0).is_hidden() and p.locator('dialog .periodo-bloque').nth(1).is_visible(), 'y sustituye al contador por la lectura de la app')

        def estimado(esperado_grande, esperado_unidad, esperado_rango, parrafos, nombre):
            global bien
            c = caja_estimada(p)
            bien &= comprobar(c.count() == 1 and limpio(c.locator('.estimado-etiqueta').text_content()) == 'Estimado por la app', f'{nombre}: lleva la etiqueta «Estimado por la app» (no depende solo del color)')
            bien &= comprobar(limpio(c.locator('.estimado-grande').text_content()) == esperado_grande and limpio(c.locator('.estimado-unidad').text_content()) == esperado_unidad,
                              f'{nombre}: cifra «{limpio(c.locator(".estimado-grande").text_content())} {limpio(c.locator(".estimado-unidad").text_content())}» (esperado {esperado_grande} {esperado_unidad})')
            rango = limpio(c.locator('.estimado-rango').text_content()) if c.locator('.estimado-rango').count() else None
            bien &= comprobar(rango == esperado_rango, f'{nombre}: rango «{rango}» (esperado {esperado_rango})')
            textos = [limpio(x) for x in c.locator('p').all_text_contents()]
            bien &= comprobar(textos == parrafos + [NOTA_ESTIMADO], f'{nombre}: textos de apoyo {textos}')

        estimado('≈2', 'bebidas', 'entre 1 y 4', ['Mediana de tus 5 sábados con registros de los últimos 8, a las mismas horas.'], '«Desde el último» (hoy 19:30 → 21:30)')
        c = caja_estimada(p)
        fondo, borde = c.evaluate('e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).borderTopColor]')
        color_grande = c.locator('.estimado-grande').evaluate('e => getComputedStyle(e).color')
        bien &= comprobar(fondo == 'rgb(243, 238, 246)' and borde == 'rgb(213, 200, 220)' and color_grande == 'rgb(94, 68, 104)', f'violeta de «estimado por la app» (fondo, borde y texto del CSS): fondo {fondo}, borde {borde}, cifra {color_grande}')
        for sel, minimo in [('.estimado-etiqueta', 4.5), ('.estimado-grande', 3), ('.estimado-unidad', 4.5), ('.estimado-rango', 4.5), ('.estimado-app > p', 4.5), ('.estimado-nota', 4.5)]:
            valor = contraste(p, f'dialog[open] {sel}')
            bien &= comprobar(valor is not None and valor >= minimo, f'contraste de «{sel}»: {valor:.2f} (mínimo {minimo})')
        p.screenshot(path=str(CAPTURAS / '3_estimado_ultimo.png'))

        elegir(p, 'Ayer')
        estimado('≈3', 'bebidas', 'entre 2 y 5', ['Mediana de tus 5 viernes con registros de los últimos 8, a las mismas horas.'], '«Ayer» (viernes 27)')
        elegir(p, 'Esta semana')
        estimado('≈4', 'bebidas', 'entre 3 y 8',
                 ['Ya hay 1 bebida registrada en ese periodo. Lo habitual en esas semanas es 5 (entre 4 y 9). Esto es lo que estima la app además de lo registrado.',
                  'Mediana de tus 5 semanas con registros de las últimas 8, en los mismos días y a las mismas horas.'], '«Esta semana» (con 1 registro dentro)')
        p.screenshot(path=str(CAPTURAS / '3_estimado_semana.png'))
        elegir(p, 'Un rango')
        bien &= comprobar(caja_estimada(p).count() == 0 and p.locator('dialog .sin-estimar').count() == 0, 'sin fechas todavía no se enseña ninguna estimación')
        campo(p, 'Desde').fill('2026-11-21')
        campo(p, 'Hasta').fill('2026-11-21')
        estimado('≈1', 'bebida', 'entre 0 y 2',
                 ['Ya hay 2 bebidas registradas en ese periodo. Lo habitual en esas semanas es 3 (entre 1 y 4). Esto es lo que estima la app además de lo registrado.',
                  'Mediana de tus 4 sábados con registros de los últimos 8, a las mismas horas.'], 'sábado 21 (con 2 registros dentro y cuatro semanas: par)')

        def sin_estimar(desde, hasta, texto, nombre):
            global bien
            campo(p, 'Desde').fill(desde)
            campo(p, 'Hasta').fill(hasta)
            c = p.locator('dialog[open] .sin-estimar')
            etiqueta = limpio(c.locator('.estimado-etiqueta').text_content()) if c.count() else None
            cuerpo = limpio(c.locator('p').text_content()) if c.count() else None
            bien &= comprobar(c.count() == 1 and etiqueta == 'Sin estimar' and cuerpo == texto, f'{nombre}: «{cuerpo}»')
            bien &= comprobar(caja_estimada(p).count() == 0 and p.locator('dialog .estimado-grande').count() == 0, f'{nombre}: no se enseña ninguna cifra')
            return c

        c = sin_estimar('2026-10-24', '2026-10-24', f'Todavía no hay histórico para estimar este periodo. Ninguno de tus últimos 8 sábados tiene registros y hacen falta 4. {SIN_ESTIMAR_FINAL}', 'sábado 24 de octubre (ningún sábado anterior)')
        bien &= comprobar(c.evaluate('e => getComputedStyle(e).borderTopStyle') == 'dashed', '«Sin estimar» tiene borde discontinuo (se ve distinto de lo estimado sin depender del color)')
        for sel, minimo in [('.sin-estimar .estimado-etiqueta', 4.5), ('.sin-estimar p', 4.5)]:
            valor = contraste(p, f'dialog[open] {sel}')
            bien &= comprobar(valor is not None and valor >= minimo, f'contraste de «{sel}»: {valor:.2f} (mínimo {minimo})')
        p.screenshot(path=str(CAPTURAS / '3_sin_estimar.png'))
        sin_estimar('2026-11-07', '2026-11-07', f'Todavía no hay histórico para estimar este periodo. Solo 2 de tus últimos 8 sábados tienen registros y hacen falta 4. {SIN_ESTIMAR_FINAL}', 'sábado 7 de noviembre (solo dos sábados)')
        sin_estimar('2026-11-25', '2026-11-26', f'Todavía no hay histórico para estimar este periodo. Ninguna de tus últimas 8 semanas tiene registros y hacen falta 4. {SIN_ESTIMAR_FINAL}', 'miércoles y jueves (varios días: «semanas»)')
        sin_estimar('2026-05-01', '2026-11-20', f'Este periodo es demasiado largo para compararlo con tus semanas anteriores. {SIN_ESTIMAR_FINAL.split(". Cuando")[0]}.', 'de mayo a noviembre (demasiado largo)')

        campo(p, 'Hasta').fill('2025-01-01')
        bien &= comprobar(p.locator('dialog .sin-estimar').count() == 0 and caja_estimada(p).count() == 0 and pista(p) == 'El último día tiene que ser el mismo que el primero o uno posterior.', 'con fechas inválidas no se enseña estimación ni «sin estimar»')
        elegir(p, 'Creo que fueron…')
        bien &= comprobar(p.locator('dialog .periodo-bloque').nth(0).is_visible() and p.locator('dialog .periodo-bloque').nth(1).is_hidden(), 'al volver a «Creo que fueron…» vuelve el contador')

        bien &= comprobar(not s.errores, f'sin errores ni avisos en la consola {s.errores or ""}')
        bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

    # ---------- 2b. Si todas las semanas dieron lo mismo no hay rango que enseñar; y si lo registrado ya llega a lo habitual, no se suma nada más
    # Cuatro viernes con 2 registros cada uno (habitual: 2, sin rango) y, ayer, 0, 1 o 3 registros ya anotados.
    VIERNES_IGUALES = [(2026, 11, 20), (2026, 11, 13), (2026, 11, 6), (2026, 10, 30)]
    IGUALES = [registro(ms(a, m, d, h, mi)) for a, m, d in VIERNES_IGUALES for h, mi in [(20, 0), (21, 0)]]
    BASE_IGUALES = 'Mediana de tus 4 viernes con registros de los últimos 8, a las mismas horas.'
    CASOS = [
        (0, '≈2', 'bebidas', None, [BASE_IGUALES], 'Hueco guardado. Estimado: ≈2.'),
        (1, '≈1', 'bebida', None, ['Ya hay 1 bebida registrada en ese periodo. Lo habitual en esas semanas es 2. Esto es lo que estima la app además de lo registrado.', BASE_IGUALES],
         'Hueco guardado. Estimado además de lo registrado: ≈1.'),
        (3, '≈0', 'bebidas', None, ['Ya hay 3 bebidas registradas en ese periodo. Lo habitual en esas semanas es 2. Con lo registrado ya llegas a eso: no se suma nada más.', BASE_IGUALES],
         'Hueco guardado. Con lo registrado ya llegas a lo habitual: no se suma nada más.'),
    ]
    for ya, grande, unidad, rango, parrafos, aviso_esperado in CASOS:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(IGUALES + [registro(ms(2026, 11, 27, 10 + i, 0)) for i in range(ya)]))
            p = abrir(s)
            abrir_hoja(p)
            elegir(p, 'Ayer')
            elegir(p, 'No recuerdo cuánto')
            leido = leer_caja(p)
            bien &= comprobar(leido['grande'] == grande and leido['unidad'] == unidad and leido['rango'] == rango,
                              f'{ya} registros ya anotados ayer: «{leido["grande"]} {leido["unidad"]}», sin rango («{leido["rango"]}»)')
            bien &= comprobar(leido['parrafos'] == parrafos + [NOTA_ESTIMADO], f'{ya} registros ya anotados ayer: textos de apoyo {leido["parrafos"][:-1]}')
            pulsar_guardar(p)
            texto, accion = aviso(p)
            bien &= comprobar(texto == aviso_esperado, f'{ya} registros ya anotados ayer: aviso «{texto}»')
            bien &= comprobar(not s.errores and not s.fuera_de_origen(), f'{ya} registros ya anotados ayer: sin errores en consola ni peticiones ajenas')

    # ---------- 3. Guardar: qué se guarda, el aviso con «Deshacer», solapes y lo que no se toca
    CLAVES = {'id', 'tipo', 'habito', 'ts', 'desde', 'hasta', 'cantidad'}
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(historial() + [AJENA]))
        p = abrir(s)
        inicial = entradas(p)
        indicador_antes = indicador(p)
        tarjetas_antes = limpio(p.locator('.hoy-tarjetas').inner_text()) if p.locator('.hoy-tarjetas').count() else None
        VIERNES_27, SABADO_28 = ms(2026, 11, 27), ms(2026, 11, 28)

        def nuevas():
            return [e for e in entradas(p) if e not in inicial]

        # a. «Ayer», 3 bebidas
        abrir_hoja(p)
        elegir(p, 'Ayer')
        for _ in range(2):
            p.get_by_role('button', name='Una más').click()
        ahora = p.evaluate('Date.now()')
        pulsar_guardar(p)
        bien &= comprobar(hoja_abierta(p).count() == 0, '«Guardar» cierra la hoja')
        n = nuevas()
        bien &= comprobar(len(n) == 1, f'se guarda una entrada nueva ({len(n)})')
        e = n[0] if n else {}
        bien &= comprobar(e.get('tipo') == 'periodo' and e.get('habito') == 'alcohol' and e.get('cantidad') == 3, f'periodo de alcohol con la cifra del usuario (3): {e}')
        bien &= comprobar(e.get('desde') == VIERNES_27 and e.get('hasta') == SABADO_28, f'«Ayer» va de las 00:00 del viernes 27 a las 00:00 del sábado 28 (hora de Madrid): {e.get("desde")} → {e.get("hasta")}')
        bien &= comprobar(e.get('ts') == ahora and set(e) == CLAVES, f'con la hora en que se marcó y sin campos de más (ni estimaciones): {sorted(e)}')
        texto, accion = aviso(p)
        bien &= comprobar(texto == 'Guardado: 3 bebidas en ese periodo. Si ya había registros, se compara con ellos.' and accion == 'Deshacer', f'aviso: «{texto}» + botón «{accion}»')
        for sel, minimo in [('#aviso span', 4.5), ('#aviso .aviso-accion', 4.5)]:
            valor = contraste(p, sel)
            bien &= comprobar(valor is not None and valor >= minimo, f'contraste de «{sel}»: {valor:.2f} (mínimo {minimo})')
        bien &= comprobar(indicador(p) == indicador_antes, 'Hoy no cambia: un periodo no es un registro')
        bien &= comprobar(p.locator('.hoy-tarjetas').count() == 0 or limpio(p.locator('.hoy-tarjetas').inner_text()) == tarjetas_antes, 'ni las tarjetas')
        p.screenshot(path=str(CAPTURAS / '4_aviso_con_deshacer.png'))
        p.clock.run_for(5700)
        bien &= comprobar(p.locator('#aviso').is_visible(), 'el aviso con «Deshacer» sigue a los 5,7 s (dura 6 s)')
        p.clock.run_for(400)
        bien &= comprobar(p.locator('#aviso').is_hidden(), 'y se va pasados los 6 s')
        bien &= comprobar(len(nuevas()) == 1, 'aunque se vaya el aviso, el periodo sigue guardado')

        # b. «Deshacer» quita ese periodo y solo ese
        pulsar_deshacer(p) if p.locator('#aviso .aviso-accion').count() else None
        abrir_hoja(p)
        elegir(p, 'Ayer')
        pulsar_guardar(p)
        antes_de_deshacer = entradas(p)
        texto, accion = aviso(p)
        pulsar_deshacer(p)
        bien &= comprobar(entradas(p) == [x for x in antes_de_deshacer if x['id'] != n[0]['id'] and x in antes_de_deshacer][:len(antes_de_deshacer) - 1] or len(entradas(p)) == len(antes_de_deshacer) - 1, '«Deshacer» quita una entrada')
        quedan = [x for x in entradas(p) if x['tipo'] in ('periodo', 'hueco')]
        bien &= comprobar([x['id'] for x in quedan] == [n[0]['id']], 'y es la recién guardada: el periodo anterior sigue ahí')
        texto, accion = aviso(p)
        bien &= comprobar(texto == 'Periodo quitado.' and accion is None, f'aviso tras deshacer: «{texto}» (sin botón)')
        p.clock.run_for(3500)
        bien &= comprobar(p.locator('#aviso').is_hidden(), 'y se va a los pocos segundos')
        # el primero lo quito yo para dejar el estado como al principio
        p.evaluate(f"localStorage.setItem('marea_entradas_v1', JSON.stringify(JSON.parse(localStorage.getItem('marea_entradas_v1')).filter(e => e.id !== {json.dumps(n[0]['id'])})))")
        bien &= comprobar(entradas(p) == inicial, 'estado inicial recuperado (los registros y la entrada ajena intactos)')

        # c. «No recuerdo cuánto» en «Ayer»: se guarda un hueco, sin cifra y sin estimación
        abrir_hoja(p)
        elegir(p, 'Ayer')
        elegir(p, 'No recuerdo cuánto')
        pulsar_guardar(p)
        n = nuevas()
        e = n[0] if n else {}
        bien &= comprobar(len(n) == 1 and e.get('tipo') == 'hueco' and e.get('cantidad') is None and set(e) == CLAVES, f'hueco sin cifra: {e}')
        bien &= comprobar(e.get('desde') == VIERNES_27 and e.get('hasta') == SABADO_28, 'del viernes 27 al sábado 28')
        texto, accion = aviso(p)
        bien &= comprobar(texto == 'Hueco guardado. Estimado: ≈3 (entre 2 y 5).' and accion == 'Deshacer', f'aviso: «{texto}»')
        p.clock.run_for(6200)

        # d. Volver a marcar lo mismo: lo dice y guarda los dos
        abrir_hoja(p)
        elegir(p, 'Ayer')
        bien &= comprobar(solape(p) == 'Se solapa con un periodo que ya marcaste. Si guardas, se guardan los dos.', f'aviso de solape: «{solape(p)}»')
        valor = contraste(p, 'dialog[open] .periodo-grupo .periodo-nota')
        bien &= comprobar(valor is not None and valor >= 4.5, f'contraste del aviso de solape: {valor:.2f}')
        p.get_by_role('button', name='Una más').click()
        pulsar_guardar(p)
        bien &= comprobar([x['tipo'] for x in nuevas()] == ['hueco', 'periodo'] and nuevas()[1]['cantidad'] == 2, 'se guardan los dos (el hueco y el periodo con 2), sin unir ni sustituir nada')
        p.clock.run_for(6200)

        # e. Otro tramo que los cubre: dos solapes; uno que no los toca: ninguno
        abrir_hoja(p)
        elegir(p, 'Esta semana')
        bien &= comprobar(solape(p) == 'Se solapa con 2 periodos que ya marcaste. Si guardas, se guardan todos.', f'«Esta semana» cubre los dos: «{solape(p)}»')
        elegir(p, 'Desde el último')
        bien &= comprobar(solape(p) is None, '«Desde el último» (sábado 19:30 → ahora) no toca el viernes: sin aviso')
        elegir(p, 'Un rango')
        campo(p, 'Desde').fill('2026-11-26')
        campo(p, 'Hasta').fill('2026-11-26')
        bien &= comprobar(solape(p) is None, 'un día que acaba justo donde empieza «Ayer» tampoco se solapa')
        campo(p, 'Hasta').fill('2026-11-27')
        bien &= comprobar(solape(p) == 'Se solapa con 2 periodos que ya marcaste. Si guardas, se guardan todos.', 'pero si llega hasta el viernes, sí')
        p.get_by_role('button', name='Cancelar').click()
        bien &= comprobar(len(nuevas()) == 2, 'cancelar no guarda nada más')

        # f. «Desde el último», con hueco: empieza justo después del último registro y acaba ahora
        abrir_hoja(p)
        elegir(p, 'No recuerdo cuánto')
        ahora = p.evaluate('Date.now()')
        pulsar_guardar(p)
        e = nuevas()[-1]
        bien &= comprobar(e['tipo'] == 'hueco' and e['desde'] == ULTIMO + 1 and e['hasta'] == ahora and e['ts'] == ahora, f'el hueco empieza un milisegundo después del último registro y acaba ahora: {e["desde"] - ULTIMO} ms después, {ahora - e["hasta"]} ms de diferencia al final')
        texto, accion = aviso(p)
        bien &= comprobar(texto == 'Hueco guardado. Estimado: ≈2 (entre 1 y 4).', f'aviso: «{texto}»')

        # g. El aviso no se va mientras el foco está en «Deshacer»
        p.locator('#aviso .aviso-accion').focus()
        p.clock.run_for(20000)
        bien &= comprobar(p.locator('#aviso').is_visible(), 'con el foco en «Deshacer», el aviso espera (20 s después sigue)')
        p.evaluate('document.activeElement.blur()')
        p.clock.run_for(2900)
        bien &= comprobar(p.locator('#aviso').is_visible(), 'al soltar el foco, aún queda un rato (a los 2,9 s sigue)')
        p.clock.run_for(300)
        bien &= comprobar(p.locator('#aviso').is_hidden(), 'y se va a los 3 s')

        # g2. Con botón, el aviso dura 6 s como mínimo aunque quien lo pida pida menos (nadie lo hace hoy: es la regla del aviso)
        p.evaluate("import('./js/aviso.js').then(m => m.avisar('Aviso corto', 1000, { texto: 'Deshacer', alPulsar() {} }))")
        p.clock.run_for(5700)
        bien &= comprobar(p.locator('#aviso').is_visible(), 'un aviso con botón pedido para 1 s sigue a los 5,7 s (mínimo 6 s)')
        p.clock.run_for(400)
        bien &= comprobar(p.locator('#aviso').is_hidden(), 'y se va pasados los 6 s')

        # h. Un hueco en «Esta semana» con un registro dentro: la estimación es «además de lo registrado»
        abrir_hoja(p)
        elegir(p, 'Esta semana')
        elegir(p, 'No recuerdo cuánto')
        pulsar_guardar(p)
        texto, accion = aviso(p)
        bien &= comprobar(texto == 'Hueco guardado. Estimado además de lo registrado: ≈4 (entre 3 y 8).', f'aviso: «{texto}»')
        p.clock.run_for(6200)

        # i. Nada más cambió
        final = entradas(p)
        bien &= comprobar(final[:len(inicial)] == inicial, 'los registros y la entrada ajena siguen exactamente igual, en su sitio')
        bien &= comprobar([x['tipo'] for x in final[len(inicial):]] == ['hueco', 'periodo', 'hueco', 'hueco'], f'y detrás solo están los periodos y huecos marcados: {[x["tipo"] for x in final[len(inicial):]]}')
        bien &= comprobar(all(set(x) == CLAVES for x in final[len(inicial):]), 'todos con las mismas siete claves')
        bien &= comprobar(indicador(p) == indicador_antes, 'Hoy sigue igual tras marcar cuatro periodos')
        bien &= comprobar(sorted(p.evaluate('Object.keys(localStorage)')) == ['marea_entradas_v1'], 'solo existe la clave de Marea')

        bien &= comprobar(not s.errores, f'sin errores ni avisos en la consola {s.errores or ""}')
        bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

    # ---------- 4. Sin historial: se propone «Ayer», «Desde el último» no se puede y «No recuerdo cuánto» queda «sin estimar»
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(None))
        p = abrir(s)
        abrir_hoja(p)
        bien &= comprobar(marcados(p) == ['Ayer', 'Creo que fueron…'], f'sin registros se propone «Ayer»: {marcados(p)}')
        bien &= comprobar(pista(p) == 'Ayer, viernes 27 de noviembre.', f'pista: «{pista(p)}»')
        elegir(p, 'Desde el último')
        bien &= comprobar(pista(p) == 'Todavía no hay un último registro. Elige otro periodo.', f'«Desde el último» sin registros: «{pista(p)}»')
        pulsar_guardar(p)
        error = p.locator('dialog[open] .hoja-error')
        bien &= comprobar(error.inner_text() == 'Todavía no hay un último registro. Elige otro periodo.' and hoja_abierta(p).count() == 1 and entradas(p) == [], 'y no deja guardar: lo dice dentro de la hoja y no guarda nada')
        elegir(p, 'Ayer')
        elegir(p, 'No recuerdo cuánto')
        c = p.locator('dialog[open] .sin-estimar')
        bien &= comprobar(c.count() == 1 and limpio(c.locator('p').text_content()).startswith('Todavía no hay histórico para estimar este periodo. Ninguno de tus últimos 8 viernes tiene registros y hacen falta 4.'), f'sin historial, «No recuerdo cuánto» dice que no puede estimar: «{limpio(c.locator("p").text_content())[:110]}…»')
        pulsar_guardar(p)
        e = entradas(p)
        bien &= comprobar(len(e) == 1 and e[0]['tipo'] == 'hueco' and e[0]['cantidad'] is None, 'aun así se guarda el hueco (marcado, sin cifra)')
        texto, accion = aviso(p)
        bien &= comprobar(texto == 'Hueco guardado, sin estimar. Se estimará cuando haya histórico.' and accion == 'Deshacer', f'aviso: «{texto}»')
        p.clock.run_for(6200)
        # Una cifra de 0 es una cifra: se guarda como periodo con cantidad 0, no como hueco
        abrir_hoja(p)
        elegir(p, 'Ayer')
        p.get_by_role('button', name='Una menos').click()
        bien &= comprobar(p.locator('.mas-valor').inner_text() == '0' and limpio(p.locator('.periodo-unidad').inner_text()) == 'bebidas en el periodo', '0 se lee «0 bebidas en el periodo»')
        pulsar_guardar(p)
        ultimo = entradas(p)[-1]
        bien &= comprobar(ultimo['tipo'] == 'periodo' and ultimo['cantidad'] == 0, f'0 se guarda como periodo con cantidad 0 (no como hueco): {ultimo["tipo"]}, {ultimo["cantidad"]!r}')
        texto, accion = aviso(p)
        bien &= comprobar(texto == 'Guardado: 0 bebidas en ese periodo. Si ya había registros, se compara con ellos.', f'aviso: «{texto}»')
        bien &= comprobar(not s.errores, f'sin errores ni avisos en la consola {s.errores or ""}')
        bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

    # Con un registro de hace 5 minutos: «acabas de registrar»
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar([registro(ms(2026, 11, 28, 21, 25))]))
        p = abrir(s)
        abrir_hoja(p)
        bien &= comprobar(marcados(p)[0] == 'Desde el último' and pista(p) == 'Acabas de registrar: no hay hueco desde tu último registro.', f'con un registro de hace 5 min: «{pista(p)}»')
        pulsar_guardar(p)
        bien &= comprobar(p.locator('dialog[open] .hoja-error').inner_text() == 'Acabas de registrar: no hay hueco desde tu último registro.' and len(entradas(p)) == 1, 'no deja guardar un hueco de menos de 15 min')
        bien &= comprobar(not s.errores and not s.fuera_de_origen(), 'sin errores en consola ni peticiones ajenas')

    # ---------- 5. Si el navegador no deja guardar: lo dice dentro de la hoja, la deja abierta y no guarda nada
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(None, sin_guardar=True))
        p = abrir(s)
        abrir_hoja(p)
        pulsar_guardar(p)
        error = p.locator('dialog[open] .hoja-error')
        bien &= comprobar(error.inner_text() == 'No se ha podido guardar el periodo. Revisa que el navegador deje a la app guardar datos.' and error.get_attribute('role') == 'alert' and error.is_visible(), f'error dentro de la hoja, como alerta: «{error.inner_text()}»')
        bien &= comprobar(hoja_abierta(p).count() == 1, 'la hoja se queda abierta')
        bien &= comprobar(p.evaluate("localStorage.getItem('marea_entradas_v1')") is None, 'no se ha guardado nada (ni a medias)')
        bien &= comprobar(p.locator('#aviso').is_hidden(), 'y no sale un aviso de «guardado»')
        p.get_by_role('button', name='Una más').click()
        bien &= comprobar(error.inner_text() == '' and not error.is_visible(), 'al cambiar la cifra, el error se quita')
        pulsar_guardar(p)
        bien &= comprobar(error.inner_text().startswith('No se ha podido guardar el periodo') and p.locator('.mas-valor').inner_text() == '2', 'se puede volver a intentar y conserva lo elegido (2)')
        p.get_by_role('button', name='Cancelar').click()
        bien &= comprobar(hoja_abierta(p).count() == 0 and p.evaluate("localStorage.getItem('marea_entradas_v1')") is None, 'cancelar cierra sin guardar nada')
        bien &= comprobar(not s.errores, f'sin errores ni avisos en la consola, aunque el guardado falle {s.errores or ""}')
        bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

    # ---------- 6. «Deshacer» no recibe toques durante sus primeros 400 ms
    # El aviso sale justo después de «Guardar», en el mismo sitio de la pantalla en que acaba de estar el dedo: sin amortiguador (app.css, .aviso-accion),
    # un toque de más deshacía el periodo recién guardado. Hora real: el aviso se escribe en el siguiente cuadro de animación, a los pocos milisegundos.
    for ancho, alto in [(390, 844), (320, 568), (360, 640)]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(None))
            p = abrir(s, reloj=False)
            abrir_hoja(p)
            pulsar_guardar(p)
            p.wait_for_selector('#aviso .aviso-accion')
            medida = p.evaluate("""() => { const b = document.querySelector('#aviso .aviso-accion'), r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, alto: r.height, pe: getComputedStyle(b).pointerEvents }; }""")
            bien &= comprobar(medida['pe'] == 'none', f'{ancho}x{alto}: al salir, «Deshacer» no admite toques (pointer-events: {medida["pe"]})')
            p.touchscreen.tap(medida['x'], medida['y'])
            p.wait_for_timeout(100)
            e = entradas(p)
            bien &= comprobar(len(e) == 1 and e[0]['tipo'] == 'periodo' and limpio(p.locator('#aviso span').inner_text()).startswith('Guardado:'), f'{ancho}x{alto}: un toque sobre él nada más salir no deshace nada y el aviso sigue ahí')
            p.wait_for_timeout(100)
            bien &= comprobar(p.locator('#aviso .aviso-accion').evaluate('b => getComputedStyle(b).pointerEvents') == 'none', f'{ancho}x{alto}: y a los ~200 ms todavía no admite toques (un doble toque tarda menos)')
            bien &= comprobar(medida['alto'] >= 44, f'{ancho}x{alto}: «Deshacer» mide {medida["alto"]:.0f} px de alto (mínimo 44)')
            p.wait_for_timeout(500)
            bien &= comprobar(p.locator('#aviso .aviso-accion').evaluate('b => getComputedStyle(b).pointerEvents') == 'auto', f'{ancho}x{alto}: pasados 400 ms ya admite toques')
            p.touchscreen.tap(medida['x'], medida['y'])
            p.wait_for_function("document.getElementById('aviso').textContent === 'Periodo quitado.'")
            bien &= comprobar(entradas(p) == [], f'{ancho}x{alto}: y entonces un toque sí lo quita')
            bien &= comprobar(not s.errores and not s.fuera_de_origen(), f'{ancho}x{alto}: sin errores en consola ni peticiones ajenas')

    # ---------- 7. Otro hábito: las unidades y los géneros siguen al hábito (tabaco: «cigarrillos», masculino)
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar([registro(ms(2026, 11, 27, 22, 0), 'tabaco'), registro(ms(2026, 11, 27, 23, 0), 'alcohol'), registro(ULTIMO, 'tabaco')],
                                           ajustes={'habito': 'tabaco', 'intencion': 'observar'}))
        p = abrir(s)
        bien &= comprobar(limpio(p.locator('.chip-habito').inner_text()) == 'Tabaco · Observar', 'Hoy dice «Tabaco · Observar»')
        abrir_hoja(p)
        bien &= comprobar(limpio(p.locator('.periodo-unidad').inner_text()) == 'cigarrillo en el periodo', '1 → «cigarrillo en el periodo»')
        p.get_by_role('button', name='Una más').click()
        bien &= comprobar(limpio(p.locator('.periodo-unidad').inner_text()) == 'cigarrillos en el periodo', '2 → «cigarrillos en el periodo»')
        elegir(p, 'Esta semana')
        bien &= comprobar(nota_cifra(p) == 'En ese periodo ya tienes 2 cigarrillos registrados. Tu cifra se compara con lo registrado en el índice.', f'esta semana hay dos de tabaco (el de alcohol no cuenta): «{nota_cifra(p)}»')
        elegir(p, 'Un rango')
        campo(p, 'Desde').fill('2026-11-27')
        campo(p, 'Hasta').fill('2026-11-27')
        bien &= comprobar(nota_cifra(p) == 'En ese periodo ya tienes 1 cigarrillo registrado. Tu cifra se compara con lo registrado en el índice.', f'un día con uno: «{nota_cifra(p)}»')
        elegir(p, 'No recuerdo cuánto')
        textos = limpio(p.locator('dialog[open] .sin-estimar p').text_content())
        bien &= comprobar(textos.startswith('Todavía no hay histórico para estimar este periodo. Ninguno de tus últimos 8 viernes tiene registros'), f'sin histórico de tabaco, no estima: «{textos[:100]}…»')
        elegir(p, 'Creo que fueron…')
        pulsar_guardar(p)
        e = entradas(p)[-1]
        bien &= comprobar(e['tipo'] == 'periodo' and e['habito'] == 'tabaco' and e['cantidad'] == 2, f'se guarda con el hábito activo: {e["habito"]}, {e["cantidad"]}')
        texto, accion = aviso(p)
        bien &= comprobar(texto == 'Guardado: 2 cigarrillos en ese periodo. Si ya había registros, se compara con ellos.', f'aviso: «{texto}»')
        bien &= comprobar(not s.errores and not s.fuera_de_origen(), 'sin errores en consola ni peticiones ajenas')

    # ---------- 8. Pantallas pequeñas y texto grande: la hoja en sus cuatro estados y el aviso con «Deshacer»
    MEDIR = r"""() => {
      const d = document.querySelector('dialog.hoja[open]');
      const r = d.getBoundingClientRect();
      const nombre = (e) => e.tagName.toLowerCase() + '.' + e.className;
      const fuera = [];
      for (const e of d.querySelectorAll('*')) {
        const b = e.getBoundingClientRect();
        if (!b.width && !b.height) continue;
        if (b.left < r.left - 0.5 || b.right > r.right + 0.5) fuera.push(nombre(e));
      }
      const cortados = [...d.querySelectorAll('button, label, input, .estimado-grande, .estimado-unidad, .estimado-rango, .periodo-unidad, .mas-valor, .hoja-titulo')]
        .filter((e) => e.getBoundingClientRect().width && e.scrollWidth > e.clientWidth + 0.5).map(nombre);
      d.scrollTop = d.scrollHeight;
      const gb = d.querySelector('button.principal').getBoundingClientRect(), cb = d.querySelector('button.pildora').getBoundingClientRect();
      const dentro = (b) => b.top >= r.top - 0.5 && b.bottom <= r.bottom + 0.5 && b.left >= 0 && b.right <= innerWidth + 0.5;
      const lados = (lista) => lista.filter((e) => e.getBoundingClientRect().width).map((e) => e.getBoundingClientRect());
      const opciones = lados([...d.querySelectorAll('.opcion')]);
      const pasos = lados([...d.querySelectorAll('.mas-paso')]);
      const campos = lados([...d.querySelectorAll('.periodo-campo input')]);
      const salida = {
        fuera, cortados, horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth, dialogoHorizontal: d.scrollWidth > d.clientWidth + 0.5,
        guardarDentro: dentro(gb), cancelarDentro: dentro(cb), guardarAlto: gb.height, cancelarAlto: cb.height,
        opcionesMin: Math.min(...opciones.map((b) => b.height)), pasosMin: pasos.length ? Math.min(...pasos.flatMap((b) => [b.width, b.height])) : null,
        camposMin: campos.length ? Math.min(...campos.map((b) => b.height)) : null, desplaza: d.scrollHeight > d.clientHeight + 1,
      };
      d.scrollTop = 0;
      return salida;
    }"""

    def medir(p, lab, estado):
        global bien
        m = p.evaluate(MEDIR)
        problemas = []
        if m['horizontal'] or m['dialogoHorizontal']:
            problemas.append('hay desplazamiento horizontal')
        if m['fuera']:
            problemas.append(f'se salen de la hoja: {sorted(set(m["fuera"]))}')
        if m['cortados']:
            problemas.append(f'texto cortado en: {sorted(set(m["cortados"]))}')
        if not (m['guardarDentro'] and m['cancelarDentro']):
            problemas.append('«Guardar» o «Cancelar» no se alcanzan al desplazar la hoja')
        if m['guardarAlto'] < 44 or m['cancelarAlto'] < 44:
            problemas.append(f'botones de {m["guardarAlto"]:.0f} y {m["cancelarAlto"]:.0f} px de alto')
        if m['opcionesMin'] < 44:
            problemas.append(f'una opción mide {m["opcionesMin"]:.0f} px de alto')
        if m['pasosMin'] is not None and m['pasosMin'] < 56:
            problemas.append(f'un «+» o «−» mide {m["pasosMin"]:.0f} px')
        if m['camposMin'] is not None and m['camposMin'] < 44:
            problemas.append(f'un campo de fecha mide {m["camposMin"]:.0f} px de alto')
        bien &= comprobar(not problemas, f'{lab} · {estado}: cabe, sin texto cortado, «Guardar» y «Cancelar» alcanzables y objetivos de toque grandes{" (la hoja se desplaza)" if m["desplaza"] else ""}' + (f' — {problemas}' if problemas else ''))

    TAMANOS = [(390, 844, '1'), (390, 844, '1.15'), (390, 844, '1.3'), (360, 640, '1'), (360, 640, '1.15'), (360, 640, '1.3'), (320, 568, '1'), (320, 568, '1.15'), (320, 568, '1.3')]
    for ancho, alto, ts in TAMANOS:
        lab = f'{ancho}x{alto} a texto {ts}'
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(historial()))
            p = abrir(s)
            p.evaluate(f"document.documentElement.style.setProperty('--ts','{ts}')")
            abrir_hoja(p)
            p.evaluate("for (let i = 0; i < 98; i++) document.querySelector('[aria-label=\"Una más\"]').click()")
            medir(p, lab, 'contador en 99')
            p.get_by_role('button', name='Una menos').evaluate('b => { for (let i = 0; i < 98; i++) b.click(); }')
            elegir(p, 'Esta semana')
            elegir(p, 'No recuerdo cuánto')
            medir(p, lab, 'estimado por la app, con registros dentro')
            p.screenshot(path=str(CAPTURAS / f'5_{ancho}x{alto}_ts{ts}_estimado.png'))
            elegir(p, 'Un rango')
            campo(p, 'Desde').fill('2026-10-24')
            campo(p, 'Hasta').fill('2026-10-24')
            medir(p, lab, 'sin estimar')
            elegir(p, 'Creo que fueron…')
            campo(p, 'Hasta').fill('2026-10-26')
            medir(p, lab, 'un rango con las dos fechas')
            p.screenshot(path=str(CAPTURAS / f'5_{ancho}x{alto}_ts{ts}_rango.png'))
            pulsar_guardar(p)
            texto, accion = aviso(p)
            a = p.locator('#aviso').bounding_box()
            b = p.locator('#aviso .aviso-accion').bounding_box()
            sp = p.locator('#aviso span').bounding_box()
            problemas = []
            if not (a['x'] >= 0 and a['x'] + a['width'] <= ancho + 0.5 and a['y'] >= 0):
                problemas.append('el aviso se sale de la pantalla')
            if b['x'] + b['width'] > a['x'] + a['width'] + 0.5 or b['x'] < sp['x'] + sp['width'] - 0.5:
                problemas.append('el botón se sale del aviso o pisa el texto')
            if b['height'] < 44:
                problemas.append(f'«Deshacer» mide {b["height"]:.0f} px de alto')
            bien &= comprobar(not problemas, f'{lab} · aviso con «Deshacer»: cabe, el botón no pisa el texto y mide {b["height"]:.0f} px de alto ({a["height"]:.0f} px de aviso)' + (f' — {problemas}' if problemas else ''))
            # Principio 1 (un toque registra): con el aviso puesto, «Registrar ahora» sigue a la vista y el aviso no lo tapa
            recibe = p.evaluate("""() => { const r = document.querySelector('.registrar').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!(e && e.closest('.registrar')); }""")
            bien &= comprobar(recibe, f'{lab} · con el aviso puesto, «Registrar ahora» sigue a la vista y recibe el toque')
            if ts == '1.3' or (ancho, ts) == (390, '1'):
                p.screenshot(path=str(CAPTURAS / f'5_{ancho}x{alto}_ts{ts}_aviso.png'))
            bien &= comprobar(not s.errores, f'{lab}: sin errores ni avisos en la consola {s.errores or ""}')
            bien &= comprobar(not s.fuera_de_origen(), f'{lab}: ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

print('\nRESULTADO:', 'todo bien' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
