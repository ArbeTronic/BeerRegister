"""Prueba de la pantalla Rumbo en un Chrome real con pantalla de móvil: orden de las tarjetas, límite (con su contador y su media), objetivo de días,
porqué, dudas, planes, compromiso, revisión, pregunta de la semana, cambio de intención, fichas de ciencia, fallo de guardado y tamaños de pantalla.
Datos inventados y hora controlada: sábado 28 de noviembre de 2026, 21:30 en Madrid. Todas las cuentas están hechas a mano (ver más abajo).
Uso: python3 tools/probar_rumbo.py [carpeta_para_capturas]
Esto NO es un Android real ni la app instalada."""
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


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_rumbo')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
AHORA = datetime.datetime(2026, 11, 28, 21, 30, tzinfo=MADRID)  # sábado
AHORA_UTC = AHORA.astimezone(datetime.timezone.utc)
UN_SEGUNDO = datetime.timedelta(seconds=1)


def ms(a, m, d, h=0, mi=0):
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


def registro(ts, habito='alcohol'):
    return {'id': f'ej{ts}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


# ---------- Datos inventados
# «Con historial»: ocho semanas completas (de lunes a domingo) y esta semana. Cada semana tiene su total (el viernes, hasta tres a las
# 20:00, 21:00, 22:00 y 19:00; el sábado, hasta tres a las 20:00, 21:00 y 19:00; la semana más antigua, además, uno el lunes 28 de septiembre a las 20:00,
# que es el primer dato). Cuentas a mano:
#   semanas (de la más antigua a la más reciente): 5, 6, 5, 5, 6, 5, 7, 4 → ordenadas: 4, 5, 5, 5, 5, 6, 6, 7 → suman 43 → media 5,375 → «5,4».
#   percentil 25: posición 1,75 entre 5 y 5 → 5. Percentil 75: posición 5,25 entre 6 y 6 → 6. «Tu rango habitual: 5–6».
#   Esta semana (lunes 23 → ahora): viernes 27 con tres registros → «3 de 10».
#   Revisión (ventanas de 7 días hasta las 21:30): últimos 7 días 3, hace 1 semana 4, hace 2 semanas 7, hace 3 semanas 5 → con límite 10, las cuatro dentro.
SEMANAS = [  # (lunes de la semana, total)
    ((2026, 9, 28), 5), ((2026, 10, 5), 6), ((2026, 10, 12), 5), ((2026, 10, 19), 5),
    ((2026, 10, 26), 6), ((2026, 11, 2), 5), ((2026, 11, 9), 7), ((2026, 11, 16), 4),
]
HORAS_VIE = [(20, 0), (21, 0), (22, 0), (19, 0)]  # los tres primeros son los de esta semana; el cuarto solo hace falta en semanas de 6 o 7
HORAS_SAB = [(20, 0), (21, 0), (19, 0)]  # todas antes de las 21:30, para que cada semana caiga entera en su ventana de 7 días


def historial():
    r = []
    for i, ((a, m, d), total) in enumerate(SEMANAS):
        lunes = datetime.date(a, m, d)
        resto = total
        if i == 0:  # el primer dato: el lunes 28 de septiembre
            r.append(registro(ms(a, m, d, 20, 0)))
            resto -= 1
        vie, sab = lunes + datetime.timedelta(days=4), lunes + datetime.timedelta(days=5)
        n_vie = min(len(HORAS_VIE), resto)
        n_sab = resto - n_vie
        assert n_sab <= len(HORAS_SAB), (lunes, total)
        r += [registro(ms(vie.year, vie.month, vie.day, h, mi)) for h, mi in HORAS_VIE[:n_vie]]
        r += [registro(ms(sab.year, sab.month, sab.day, h, mi)) for h, mi in HORAS_SAB[:n_sab]]
    r += [registro(ms(2026, 11, 27, h, mi)) for h, mi in HORAS_VIE[:3]]  # esta semana: viernes 27, tres
    return r


def sembrar(entradas=None, ajustes=None, rumbo=None, sin_guardar=False):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez (solo en la app: en about:blank no se puede tocar localStorage)
    y, si se pide, hace que guardar falle como con el almacenamiento lleno."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes), ('marea_rumbo_v1', rumbo)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    js += "}\n"
    if sin_guardar:
        js += "Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };\n"
    return js


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


def guardado(p, clave='marea_rumbo_v1'):
    return p.evaluate(f"JSON.parse(localStorage.getItem('{clave}') || 'null')")


def ficha(p, habito='alcohol'):
    """Lo guardado de Rumbo para un hábito (o un diccionario vacío)."""
    g = guardado(p)
    return (g or {}).get(habito, {})


def abrir(s, ruta='/index.html#rumbo', reloj=True):
    """Una página de la app. Con reloj, la hora está parada en AHORA + 1 s y solo avanza con p.clock.run_for."""
    p = s.contexto.new_page()
    if reloj:
        p.clock.install(time=AHORA_UTC)
        p.clock.pause_at(AHORA_UTC + UN_SEGUNDO)
    p.goto(s.url_base + ruta)
    p.wait_for_selector('.rumbo')
    return p


def titulos(p):
    """Los rótulos de las tarjetas que se ven, en orden."""
    return [limpio(t.text_content()) for t in p.locator('.rumbo > .sec:not([hidden]) .sec-etiqueta').all()]  # el texto, no lo que se ve: el CSS lo pone en mayúsculas


def tarjeta(p, rotulo):
    return p.locator('.rumbo > .sec', has=p.locator('.sec-etiqueta', has_text=re.compile(f'^{re.escape(rotulo)}$')))


def aviso(p):
    """(texto, texto de la acción) del aviso de abajo; (None, None) si no se ve."""
    p.clock.run_for(50)
    caja = p.locator('#aviso')
    if caja.is_hidden():
        return None, None
    accion = caja.locator('.aviso-accion')
    texto = limpio(caja.locator('span').inner_text()) if accion.count() else limpio(caja.inner_text())
    return texto, (limpio(accion.inner_text()) if accion.count() else None)


def hoja(p):
    return p.locator('dialog.hoja[open]').last


def esperar_hoja(p):
    p.wait_for_selector('dialog.hoja[open]')
    p.wait_for_timeout(500)  # durante los primeros 400 ms las hojas no admiten toques


def cerrar_hoja(p, texto='Cancelar'):
    hoja(p).get_by_role('button', name=texto, exact=True).click()
    p.wait_for_selector('dialog.hoja[open]', state='detached')


def boton(p, nombre, dentro=None):
    return (dentro or p).get_by_role('button', name=nombre, exact=True)


def reloj_ms(p):
    """La hora de la página (el reloj está parado, pero avanza 50 ms cada vez que se lee un aviso)."""
    return p.evaluate('Date.now()')


def sin_desborde(p):
    """True si nada de la pantalla se sale por los lados."""
    return p.evaluate("(() => { const e = document.getElementById('pantalla'); return e.scrollWidth <= e.clientWidth + 1; })()")


with servidor() as base:
    # ======================================================================
    # 1. Moderar, con historial y todo lo guardado
    # ======================================================================
    AJUSTES_MODERAR = {'habito': 'alcohol', 'intencion': 'moderar', 'guinos': True}
    RUMBO_COMPLETO = {
        'alcohol': {
            'porque': 'Quiero dormir mejor y estar presente con los míos.',
            'limite': 10,
            'limiteActivo': True,
            'planes': [{'id': 'p1', 'cuando': 'son las 20:30', 'entonces': 'salgo a caminar 10 minutos', 'origen': 'senales'}],
            'compromiso': {'desde': ms(2026, 11, 23, 10), 'semanas': 2, 'premio': 'cena'},
            'dudas': {'cambiar': ['Dormiría mejor'], 'seguir': ['Me relaja', 'Es mi costumbre']},
            'campo_de_otra_version': {'x': 1},
        }
    }
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(historial(), AJUSTES_MODERAR, RUMBO_COMPLETO))
        p = abrir(s)
        bien &= comprobar(titulos(p) == ['Mi porqué', 'Mis dudas', 'Mi rumbo ahora', 'Mis planes', 'Compromisos', 'Revisión'], f'Moderar: las tarjetas, en el orden de la maqueta y sin «Pregunta de la semana»: {titulos(p)}')
        bien &= comprobar(p.locator('.rumbo h1').inner_text() == 'Rumbo' and limpio(p.locator('.pt-sub').inner_text()) == 'Tu límite, tu plan y lo que te mueve.', 'cabecera «Rumbo» y su frase de Moderar')
        bien &= comprobar(limpio(tarjeta(p, 'Mi porqué').locator('.sec-texto.destacado').inner_text()) == 'Quiero dormir mejor y estar presente con los míos.', 'se ve el porqué escrito')
        bien &= comprobar(limpio(tarjeta(p, 'Mi rumbo ahora').locator('.chip-etiqueta').inner_text()) == 'Moderar', 'la tarjeta «Mi rumbo ahora» lleva la intención «Moderar»')
        ahora = tarjeta(p, 'Mi rumbo ahora')
        bien &= comprobar(limpio(ahora.locator('.sec-titulo').first.inner_text()) == 'Mi límite semanal', 'título «Mi límite semanal»')
        bien &= comprobar(ahora.locator('.mas-valor').inner_text() == '10' and limpio(ahora.locator('.mas-hora').inner_text()) == 'bebidas por semana', 'el límite es 10 «bebidas por semana»')
        bien &= comprobar(limpio(ahora.locator('.fila-dato .cifra').first.inner_text()) == '3 de 10', f'«Esta semana»: {limpio(ahora.locator(".fila-dato .cifra").first.inner_text())} (el viernes 27 tuvo tres)')
        bien &= comprobar('Tu media de las 8 semanas anteriores: 5,4 por semana. Tu rango habitual: 5–6.' in limpio(ahora.inner_text()), 'media 5,4 y rango 5–6, como en la cuenta a mano')
        p.screenshot(path=str(CAPTURAS / '1_rumbo_moderar.png'))
        bien &= comprobar(sin_desborde(p), 'nada se sale por los lados')

        # ---------- 1b. El contador del límite y los interruptores
        t0 = reloj_ms(p)
        bien &= comprobar(t0 == int(AHORA_UTC.timestamp() * 1000) + 1000, 'el reloj de la página está parado a las 21:30:01 del sábado 28 de noviembre')
        boton(p, 'Subir el número').click()
        g = ficha(p)
        bien &= comprobar(g.get('limite') == 11, f'«+»: el límite guardado es 11 ({g.get("limite")})')
        bien &= comprobar(ahora.locator('.mas-valor').inner_text() == '11' and limpio(ahora.locator('.fila-dato .cifra').first.inner_text()) == '3 de 11', 'se ve 11 y «3 de 11»')
        bien &= comprobar((g.get('compromiso') or {}).get('desde') == t0, f'cambiar el límite reinicia el compromiso (desde = ahora): {g.get("compromiso")}')
        bien &= comprobar(g.get('campo_de_otra_version') == {'x': 1} and g.get('porque', '').startswith('Quiero dormir'), 'lo que esta versión no entiende se conserva al guardar')
        boton(p, 'Bajar el número').click()
        bien &= comprobar(ficha(p).get('limite') == 10 and ahora.locator('.mas-valor').inner_text() == '10', '«−»: vuelve a 10')

        recordar = p.get_by_role('switch', name=re.compile('^Recordármelo'))
        bien &= comprobar(recordar.get_attribute('aria-checked') == 'true', 'el interruptor «Recordármelo…» empieza encendido')
        recordar.click()
        bien &= comprobar(recordar.get_attribute('aria-checked') == 'false' and ficha(p).get('recordar') is False, 'apagarlo: queda apagado y guardado')
        bien &= comprobar('No se mostrará. Queda guardado solo para ti.' in limpio(recordar.inner_text()), 'su pista cambia a «No se mostrará…»')
        recordar.click()
        bien &= comprobar(recordar.get_attribute('aria-checked') == 'true' and ficha(p).get('recordar') is True, 'encenderlo otra vez')
        escalera = p.get_by_role('switch', name=re.compile('^Proponerme bajar poco a poco'))
        bien &= comprobar(escalera.get_attribute('aria-checked') == 'false', 'en Moderar, «Proponerme bajar poco a poco» empieza apagado')
        escalera.click()
        bien &= comprobar(escalera.get_attribute('aria-checked') == 'true' and ficha(p).get('escalera') is True, 'encenderlo lo guarda')
        bien &= comprobar('Si cumples tu límite 4 semanas seguidas, te propongo bajarlo 1.' in limpio(escalera.inner_text()), 'su pista habla de 4 semanas seguidas')

        # ---------- 1c. Mi porqué
        TEXTO_PORQUE = 'Quiero dormir mejor y estar presente con los míos.'
        porque = tarjeta(p, 'Mi porqué')
        bien &= comprobar(boton(p, 'Cambiar mi porqué', porque).count() == 1, 'con porqué escrito, el botón dice «Cambiar mi porqué»')
        boton(p, 'Cambiar mi porqué', porque).click()
        esperar_hoja(p)
        h = hoja(p)
        campo = h.locator('#porque-texto')
        bien &= comprobar(campo.input_value() == TEXTO_PORQUE and limpio(h.locator('#porque-letras').inner_text()) == f'{len(TEXTO_PORQUE)} de 400 letras', f'la hoja trae el texto de siempre y su contador ({limpio(h.locator("#porque-letras").inner_text())})')
        campo.fill(TEXTO_PORQUE + ' Algo más.')
        cerrar_hoja(p)
        bien &= comprobar(ficha(p).get('porque') == TEXTO_PORQUE, 'Cancelar no guarda lo escrito')
        boton(p, 'Cambiar mi porqué', porque).click()
        esperar_hoja(p)
        h = hoja(p)
        estado_hoja = h.locator('p.campo-nota[role=status]')
        boton(p, 'Ahorrar', h).click()
        bien &= comprobar(h.locator('#porque-texto').input_value() == TEXTO_PORQUE + ' Quiero ahorrar.', f'tocar la idea «Ahorrar» la añade al final sin tocar lo escrito: {h.locator("#porque-texto").input_value()!r}')
        boton(p, 'Ahorrar', h).click()
        bien &= comprobar(h.locator('#porque-texto').input_value() == TEXTO_PORQUE + ' Quiero ahorrar.' and 'Ya está en tu texto.' in limpio(estado_hoja.inner_text()), 'tocarla otra vez no la repite y lo dice')
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Tu porqué está guardado, solo en este dispositivo.', f'aviso al guardar: {texto}')
        bien &= comprobar(ficha(p).get('porque') == TEXTO_PORQUE + ' Quiero ahorrar.' and limpio(porque.locator('.sec-texto.destacado').inner_text()) == TEXTO_PORQUE + ' Quiero ahorrar.', 'se guarda y se ve en la tarjeta')
        boton(p, 'Cambiar mi porqué', porque).click()
        esperar_hoja(p)
        hoja(p).locator('#porque-texto').fill('')
        boton(p, 'Guardar', hoja(p)).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Tu porqué queda vacío. Puedes escribirlo cuando quieras.' and ficha(p).get('porque') == '', f'dejarlo vacío se permite y lo dice: {texto}')
        bien &= comprobar(boton(p, 'Escribir mi porqué', porque).count() == 1 and 'Todavía no has escrito tu porqué' in limpio(porque.inner_text()), 'la tarjeta vuelve a «Escribir mi porqué»')
        boton(p, 'Escribir mi porqué', porque).click()
        esperar_hoja(p)
        hoja(p).locator('#porque-texto').fill(TEXTO_PORQUE)
        boton(p, 'Guardar', hoja(p)).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        bien &= comprobar(ficha(p).get('porque') == TEXTO_PORQUE, 'se vuelve a dejar el texto de siempre para lo que sigue')

        # ---------- 1d. Mis dudas
        dudas = tarjeta(p, 'Mis dudas')
        bien &= comprobar(limpio(dudas.locator('.valor-fuerte').inner_text()) == 'A favor de cambiar: 1 · A favor de seguir igual: 2.' and boton(p, 'Abrir mi hoja', dudas).count() == 1, 'Mis dudas: resumen «1 · 2» y botón «Abrir mi hoja»')
        boton(p, 'Abrir mi hoja', dudas).click()
        esperar_hoja(p)
        h = hoja(p)
        col_cambiar = h.locator('ul[aria-label="A favor de cambiar"] li .frase')
        col_seguir = h.locator('ul[aria-label="A favor de seguir igual"] li .frase')
        frases = lambda col: [limpio(x.text_content()) for x in col.all()]  # noqa: E731
        estado_hoja = h.locator('p.campo-nota[role=status]')
        bien &= comprobar(frases(col_cambiar) == ['Dormiría mejor'] and frases(col_seguir) == ['Me relaja', 'Es mi costumbre'], 'la hoja trae las tres frases guardadas, cada una en su columna')
        campo = h.get_by_label('Añadir a «A favor de cambiar»')
        campo.fill('Dormir más tranquilo')
        campo.press('Enter')
        bien &= comprobar(frases(col_cambiar) == ['Dormiría mejor', 'Dormir más tranquilo'] and campo.input_value() == '', 'escribir una frase y pulsar Intro la añade y vacía el campo')
        campo.fill('  dormiría MEJOR ')
        campo.press('Enter')
        bien &= comprobar('Esa frase ya está en la columna.' in limpio(estado_hoja.inner_text()) and len(frases(col_cambiar)) == 2, 'una frase repetida (aunque cambie mayúsculas o espacios) no se añade y lo dice')
        campo.fill('')
        campo.press('Enter')
        bien &= comprobar('Escribe una frase primero.' in limpio(estado_hoja.inner_text()), 'un campo vacío no añade nada y lo dice')
        ideas_seguir = h.locator('div[role=group][aria-label="Ideas para «A favor de seguir igual»"]')
        boton(p, 'Me ayuda a estar con gente', ideas_seguir).click()
        bien &= comprobar('Me ayuda a estar con gente' in frases(col_seguir) and boton(p, 'Me ayuda a estar con gente', ideas_seguir).count() == 0, 'tocar una idea la añade a su columna y deja de ofrecerse')
        h.get_by_role('button', name='Quitar: Me relaja', exact=True).click()
        bien &= comprobar(frases(col_seguir) == ['Es mi costumbre', 'Me ayuda a estar con gente'] and boton(p, 'Me relaja', ideas_seguir).count() == 1, 'quitar una frase la saca de la columna y vuelve a ofrecerse como idea')
        antes = (frases(col_cambiar), frases(col_seguir))
        boton(p, 'Vaciar', h).click()
        bien &= comprobar(len(frases(col_cambiar)) == 0 and len(frases(col_seguir)) == 0 and 'Hoja vaciada.' in limpio(estado_hoja.inner_text()) and ficha(p).get('dudas') == {'cambiar': [], 'seguir': []}, 'Vaciar deja las dos columnas vacías, lo dice y lo guarda')
        boton(p, 'Deshacer', h).click()
        bien &= comprobar((frases(col_cambiar), frases(col_seguir)) == antes and 'Frases recuperadas.' in limpio(estado_hoja.inner_text()), f'Deshacer recupera las frases: {frases(col_cambiar)} {frases(col_seguir)}')
        bien &= comprobar(ficha(p).get('dudas') == {'cambiar': antes[0], 'seguir': antes[1]}, 'y lo recuperado está guardado')
        boton(p, 'Listo', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        bien &= comprobar(limpio(dudas.locator('.valor-fuerte').inner_text()) == 'A favor de cambiar: 2 · A favor de seguir igual: 2.', 'el resumen de la tarjeta pasa a «2 · 2»')

        # ---------- 1e. Mis planes
        planes = tarjeta(p, 'Mis planes')
        bien &= comprobar('De tus señales en Espejo: son las 20:00 y es viernes por la noche. Son momentos candidatos para un plan.' in limpio(planes.inner_text()), f'la sugerencia sale de las señales: {limpio(planes.locator(".caja-azul").inner_text())}')
        bien &= comprobar(len(planes.locator('.planes-lista .caja-suave').all()) == 1 and 'Basado en tus señales' in limpio(planes.locator('.planes-lista').inner_text()) and 'son las 20:30' in planes.locator('.plan-si').first.inner_text(), 'el plan guardado se ve con su «Si», su «Entonces» y su origen')
        boton(p, 'Añadir un plan (1 de 4)', planes).click()
        esperar_hoja(p)
        h = hoja(p)
        chips_si = [limpio(x.text_content()) for x in h.locator('div.fichas[aria-labelledby="plan-si"] .ficha').all()]
        chips_entonces = [limpio(x.text_content()) for x in h.locator('div.fichas[aria-labelledby="plan-entonces"] .ficha').all()]
        bien &= comprobar(chips_si == ['Son las 20:00', 'Es viernes por la noche', 'Me ofrecen una copa', 'Me entran ganas', 'Estoy tenso o cansado', 'Llego a mi límite'], f'momentos: primero los de tus señales y luego los fijos: {chips_si}')
        bien &= comprobar(chips_entonces == ['Salgo a caminar 10 minutos', 'Espero 15 minutos y bebo agua', 'Escribo a mi persona de confianza', 'Abro «Tengo un antojo ahora»', 'Pido algo sin alcohol'], f'respuestas: {chips_entonces}')
        previa = h.locator('p.periodo-pista')
        bien &= comprobar(limpio(previa.inner_text()) == 'Elige un momento y una respuesta.', 'la vista previa empieza pidiendo elegir')
        boton(p, 'Guardar plan', h).click()
        bien &= comprobar(limpio(h.locator('p.hoja-error').inner_text()) == 'Elige un momento y una respuesta.', 'guardar sin elegir dice qué falta')
        boton(p, 'Son las 20:00', h).click()
        bien &= comprobar(h.locator('p.hoja-error').inner_text() == '', 'al elegir, el error se quita')
        boton(p, 'Salgo a caminar 10 minutos', h).click()
        bien &= comprobar(limpio(previa.inner_text()) == 'Si son las 20:00, entonces salgo a caminar 10 minutos.', f'vista previa: {limpio(previa.inner_text())}')
        bien &= comprobar(boton(p, 'Son las 20:00', h).get_attribute('aria-pressed') == 'true' and boton(p, 'Es viernes por la noche', h).get_attribute('aria-pressed') == 'false', 'solo queda marcada la elegida (no solo por color: aria-pressed)')
        boton(p, 'Guardar plan', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Plan guardado.', f'aviso: {texto}')
        g = ficha(p)
        bien &= comprobar(len(g['planes']) == 2 and g['planes'][1]['cuando'] == 'son las 20:00' and g['planes'][1]['entonces'] == 'salgo a caminar 10 minutos' and g['planes'][1]['origen'] == 'senales', f'el plan nuevo se guarda con origen «senales»: {g["planes"][1:]}')
        bien &= comprobar(len(planes.locator('.planes-lista .caja-suave').all()) == 2 and boton(p, 'Añadir un plan (2 de 4)', planes).count() == 1, 'la tarjeta pasa a «2 de 4»')
        boton(p, 'Añadir un plan (2 de 4)', planes).click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Son las 20:00', h).click()
        boton(p, 'Salgo a caminar 10 minutos', h).click()
        boton(p, 'Guardar plan', h).click()
        bien &= comprobar(limpio(h.locator('p.hoja-error').inner_text()) == 'Ya tienes ese plan.' and len(ficha(p)['planes']) == 2, 'el mismo plan dos veces no se guarda y lo dice')
        boton(p, 'Me ofrecen una copa', h).click()
        boton(p, 'Pido algo sin alcohol', h).click()
        boton(p, 'Guardar plan', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        g = ficha(p)
        bien &= comprobar(len(g['planes']) == 3 and g['planes'][2]['origen'] == 'propio' and g['planes'][2]['cuando'] == 'me ofrecen una copa', f'un momento fijo se guarda con origen «propio»: {g["planes"][2:]}')
        boton(p, 'Añadir un plan (3 de 4)', planes).click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Llego a mi límite', h).click()
        boton(p, 'Espero 15 minutos y bebo agua', h).click()
        bien &= comprobar(limpio(h.locator('p.periodo-pista').inner_text()) == 'Si llego a mi límite de la semana, entonces espero 15 minutos y bebo agua.', 'vista previa del cuarto plan')
        boton(p, 'Guardar plan', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        bien &= comprobar(len(ficha(p)['planes']) == 4 and boton(p, 'Añadir un plan (4 de 4)', planes).get_attribute('aria-disabled') == 'true', 'con cuatro planes el botón queda marcado como no disponible')
        boton(p, 'Añadir un plan (4 de 4)', planes).click(force=True)
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Ya tienes 4 planes: quita uno para añadir otro. Es un tope para no abrumarte.' and p.locator('dialog.hoja[open]').count() == 0, f'con cuatro planes no se abre la hoja y se explica: {texto}')
        p.get_by_role('button', name='Quitar el plan: si son las 20:00, entonces salgo a caminar 10 minutos', exact=True).click()
        texto, _ = aviso(p)
        g = ficha(p)
        bien &= comprobar(texto == 'Plan quitado.' and [x['cuando'] for x in g['planes']] == ['son las 20:30', 'me ofrecen una copa', 'llego a mi límite de la semana'], f'quitar un plan: {texto}; quedan {[x["cuando"] for x in g["planes"]]}')

        # ---------- 1f. Compromisos
        compromisos = tarjeta(p, 'Compromisos')
        activo = compromisos.locator('.caja-suave.amplia')
        bien &= comprobar(limpio(activo.locator('.sec-titulo').inner_text()) == 'No pasar de 10 bebidas por semana, 2 semanas seguidas', f'condición: {limpio(activo.locator(".sec-titulo").inner_text())}')
        bien &= comprobar(limpio(activo.locator('.sec-texto.fuerte').inner_text()) == 'En curso · esta semana: 3 de 10 (semana 1 de 2). Queda 1 día.', f'estado: {limpio(activo.locator(".sec-texto.fuerte").inner_text())}')
        bien &= comprobar(limpio(activo.locator('.valor-fuerte').inner_text()) == 'Una cena que me guste', 'la autorrecompensa que pactó')
        boton(p, 'Editar', activo).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(boton(p, '2 semanas', h).get_attribute('aria-pressed') == 'true' and boton(p, 'Una cena que me guste', h).get_attribute('aria-pressed') == 'true', 'la hoja trae marcado lo pactado: 2 semanas y la cena')
        bien &= comprobar(len(h.locator('.guino').all()) == 1 and 'Guiño' in h.locator('.guino').inner_text(), 'con los guiños encendidos hay uno, aparte y con su etiqueta «Guiño»')
        boton(p, '1 semana', h).click()
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'No pasar de 10 bebidas en la semana', 'con 1 semana, la condición dice «en la semana»')
        boton(p, '4 semanas', h).click()
        boton(p, 'Un rato solo para mí', h).click()
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'No pasar de 10 bebidas por semana, 4 semanas seguidas', 'con 4 semanas, la condición lo dice')
        boton(p, 'Guardar compromiso', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        c = ficha(p).get('compromiso')
        bien &= comprobar(texto == 'Compromiso guardado. La app lo comprobará con tus datos.' and c == {'desde': t0, 'semanas': 4, 'premio': 'rato'}, f'se guarda lo editado sin mover el «desde»: {c}')
        bien &= comprobar(limpio(activo.locator('.sec-texto.fuerte').inner_text()) == 'En curso · esta semana: 3 de 10 (semana 1 de 4). Queda 1 día.' and limpio(activo.locator('.valor-fuerte').inner_text()) == 'Un rato solo para mí', 'la tarjeta refleja el cambio')
        boton(p, 'Quitar', activo).click()
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Compromiso quitado. No se pierde nada.' and ficha(p).get('compromiso') is None and 'Aún no tienes ningún compromiso.' in limpio(compromisos.inner_text()), f'quitar el compromiso: {texto}')
        boton(p, 'Crear un compromiso', compromisos).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'No pasar de 10 bebidas en la semana' and boton(p, '1 semana', h).get_attribute('aria-pressed') == 'true' and boton(p, 'Sin autorrecompensa', h).get_attribute('aria-pressed') == 'true', 'uno nuevo parte de 1 semana y sin autorrecompensa')
        t1 = reloj_ms(p)
        boton(p, 'Guardar compromiso', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        bien &= comprobar(ficha(p).get('compromiso') == {'desde': t1, 'semanas': 1, 'premio': 'sin'} and limpio(activo.locator('.sec-texto.fuerte').inner_text()) == 'En curso · esta semana: 3 de 10. Queda 1 día.' and limpio(activo.locator('.valor-fuerte').inner_text()) == 'Sin autorrecompensa (es opcional)', 'se crea y se ve')

        # ---------- 1g. Revisión
        revision = tarjeta(p, 'Revisión')
        bien &= comprobar('Todavía no has hecho ninguna revisión.' in limpio(revision.inner_text()), 'antes de revisar: «Todavía no has hecho ninguna revisión.»')
        boton(p, 'Revisar mi rumbo', revision).click()
        esperar_hoja(p)
        h = hoja(p)
        filas = h.locator('.revision-fila')
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'Tus últimas 4 semanas frente a tu límite de 10', f'cabecera: {limpio(h.locator(".sec-titulo").inner_text())}')
        bien &= comprobar([limpio(x.text_content()) for x in filas.locator('.rotulo').all()] == ['Hace 3 semanas', 'Hace 2 semanas', 'Hace 1 semana', 'Últimos 7 días'], 'las cuatro ventanas, de la más antigua a la más reciente')
        bien &= comprobar([limpio(x.text_content()) for x in filas.locator('.cifra').all()] == ['5', '7', '4', '3'], f'cifras (cuentas a mano: 5, 7, 4, 3): {[limpio(x.text_content()) for x in filas.locator(".cifra").all()]}')
        bien &= comprobar([x.get_attribute('style').replace(' ', '').rstrip(';') for x in filas.locator('.relleno').all()] == ['width:43.5%', 'width:60.9%', 'width:34.8%', 'width:26.1%'] and h.locator('.raya').first.get_attribute('style').replace(' ', '').rstrip(';') == 'left:87.0%', 'anchos de las barras y raya del límite (máximo 11,5 = 1,15 × 10)')
        bien &= comprobar('La raya negra marca tu límite. Incluye lo estimado por la app.' in limpio(h.inner_text()), 'la clave dice qué es la raya y que incluye lo estimado')
        bien &= comprobar('Dentro de tu límite: 4 de 4 semanas.' in limpio(h.inner_text()) and 'Las cuatro semanas quedaron dentro. Es información tuya, no un premio.' in limpio(h.inner_text()), 'resumen y lectura sin premio ni aplauso')
        bien &= comprobar('Propuesta, según tus datos: bajar tu límite a 9. Tú decides.' in limpio(h.inner_text()) and boton(p, 'Bajar a 9', h).count() == 1, 'con «bajar poco a poco» encendido y 4 semanas dentro, propone 9')
        bien &= comprobar([limpio(x.text_content()) for x in h.locator('.revision-salidas .pildora').all()] == ['Seguir igual', 'Ajustar mi límite', 'Cambiar mi intención'], 'las salidas: sin «Ver apoyo» porque hubo semanas dentro')
        p.screenshot(path=str(CAPTURAS / '1_revision.png'))
        t2 = reloj_ms(p)
        boton(p, 'Bajar a 9', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        g = ficha(p)
        bien &= comprobar(texto == 'Límite: 9 por semana. Tú lo decides y lo puedes mover.' and g.get('limite') == 9 and g['ultimaRevision'] == {'ts': t2, 'salida': 'ajustar'} and g['compromiso']['desde'] == t2, f'bajar a 9: {texto}; {g.get("ultimaRevision")}')
        bien &= comprobar('Última revisión: sábado 28 nov · ajustar.' in limpio(revision.inner_text()) and ahora.locator('.mas-valor').inner_text() == '9', f'la tarjeta dice la última revisión y el límite pasa a 9: {limpio(revision.locator(".sec-texto.pequeno").inner_text())}')
        boton(p, 'Revisar mi rumbo', revision).click()
        esperar_hoja(p)
        boton(p, 'Seguir igual', hoja(p)).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Rumbo sin cambios. Queda anotada tu revisión.' and ficha(p)['ultimaRevision']['salida'] == 'igual' and ficha(p).get('limite') == 9, f'«Seguir igual» no cambia nada: {texto}')
        boton(p, 'Revisar mi rumbo', revision).click()
        esperar_hoja(p)
        boton(p, 'Ajustar mi límite', hoja(p)).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Ajusta el número en «Mi rumbo ahora».' and ficha(p)['ultimaRevision']['salida'] == 'ajustar', f'«Ajustar mi límite» lo anota y manda al contador: {texto}')
        boton(p, 'Revisar mi rumbo', revision).click()
        esperar_hoja(p)
        antes_rev = ficha(p)['ultimaRevision']
        cerrar_hoja(p, 'Cerrar')
        bien &= comprobar(ficha(p)['ultimaRevision'] == antes_rev, 'cerrar la revisión sin elegir no anota nada')

        # ---------- 1h. «¿De qué ciencia sale esto?»
        titulos_fichas = p.evaluate("import('/js/ciencia-datos.js').then(m => Object.fromEntries(Object.entries(m.FICHAS).map(([k, f]) => [k, f.title])))")
        for rotulo, clave in [('Mi porqué', 'auto'), ('Mis dudas', 'dudas'), ('Mi rumbo ahora', 'metas'), ('Mis planes', 'plan'), ('Compromisos', 'recomp')]:
            tarjeta(p, rotulo).get_by_role('button', name='¿De qué ciencia sale esto?').click()
            esperar_hoja(p)
            h = hoja(p)
            bien &= comprobar(limpio(h.locator('.hoja-subtitulo-marino').inner_text()) == titulos_fichas[clave], f'«{rotulo}»: la ficha «{clave}» se abre con su título: {limpio(h.locator(".hoja-subtitulo-marino").inner_text())}')
            partes = [limpio(x.text_content()) for x in h.locator('.hoja-bloque .mini-etiqueta').all()]
            bien &= comprobar(partes == ['La idea', 'Cómo la usa la app', 'De dónde viene', 'Lo que no dice'] and limpio(h.locator('.insignia-verde').inner_text()).startswith('Referencias comprobadas · '), f'«{clave}»: cuatro apartados (también «Lo que no dice») y la insignia de comprobación')
            cerrar_hoja(p, 'Cerrar')

        # ---------- 1i. Cambiar la intención
        ahora_tarjeta = tarjeta(p, 'Mi rumbo ahora')
        ahora_tarjeta.get_by_role('button', name='Cambiar mi intención', exact=True).click()
        esperar_hoja(p)
        h = hoja(p)
        filas_op = h.locator('.fila-opcion')
        bien &= comprobar([limpio(x.locator('.opcion-nombre').inner_text()) for x in filas_op.all()] == ['Observar', 'Moderar', 'Dejarlo', 'Mantenerme', 'Entender mis porqués'], 'la hoja ofrece las cinco intenciones, en el orden de la maqueta')
        bien &= comprobar([x.get_attribute('aria-pressed') for x in filas_op.all()] == ['false', 'true', 'false', 'false', 'false'], 'la actual (Moderar) va marcada')
        filas_op.nth(1).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        bien &= comprobar(ficha(p).get('limite') == 9 and guardado(p, 'marea_ajustes_v1')['intencion'] == 'moderar', 'elegir la que ya está cierra la hoja sin cambiar nada')
        ahora_tarjeta.get_by_role('button', name='Cambiar mi intención', exact=True).click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Dejarlo').click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Intención: Dejarlo. Tus datos siguen ahí.' and guardado(p, 'marea_ajustes_v1')['intencion'] == 'dejarlo', f'cambiar a Dejarlo: {texto}')
        bien &= comprobar(limpio(p.locator('.pt-sub').inner_text()) == 'Tu objetivo, tu plan y lo que te mueve.' and limpio(ahora_tarjeta.locator('.chip-etiqueta').inner_text()) == 'Dejarlo', 'cambian la frase de la cabecera y el chip')
        g = ficha(p)
        bien &= comprobar(g.get('limite') == 9 and g.get('compromiso') == {'desde': t2, 'semanas': 1, 'premio': 'sin'} and len(g['planes']) == 3, 'no se pierde nada: el límite, el compromiso y los planes siguen guardados')
        bien &= comprobar('Aún no has fijado un objetivo.' in limpio(ahora_tarjeta.inner_text()) and boton(p, 'Fijar mi objetivo', ahora_tarjeta).count() == 1, 'sin objetivo, la tarjeta ofrece «Fijar mi objetivo»')
        bien &= comprobar('Fija antes tu límite o tu objetivo para poder comprobarlo.' in limpio(compromisos.inner_text()) and compromisos.locator('.caja-suave.amplia').is_hidden(), 'en Dejarlo sin objetivo, el compromiso explica qué falta (y el de antes sigue guardado)')
        boton(p, 'Fijar mi objetivo', ahora_tarjeta).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar([x.get_attribute('aria-pressed') for x in h.locator('.segmento').all()] == ['false'] * 5 and [limpio(x.text_content()) for x in h.locator('.segmento').all()] == ['7', '14', '30', '60', '90'], 'sin ninguno marcado de antemano: 7, 14, 30, 60 y 90')
        boton(p, 'Guardar', h).click()
        bien &= comprobar(limpio(h.locator('p.hoja-error').inner_text()) == 'Elige cuántos días.', 'guardar sin elegir lo dice')
        boton(p, '7', h).click()
        t3 = reloj_ms(p)
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        g = ficha(p)
        bien &= comprobar(texto == 'Objetivo: 7 días confirmados seguidos. Es tuyo y lo puedes mover.' and g.get('objetivo') == 7 and g.get('objetivoDesde') == t3, f'objetivo 7 guardado con su «desde»: {texto}')
        cifras = ahora_tarjeta.locator('.bloque:not([hidden]) .fila-dato .cifra')
        bien &= comprobar([limpio(x.inner_text()) for x in cifras.all()] == ['0 de 7', '45 días'], f'«0 de 7» y 45 días acumulados (60 días confirmables desde el 28 de septiembre menos 15 con registros): {[limpio(x.inner_text()) for x in cifras.all()]}')
        bien &= comprobar([x.get_attribute('aria-pressed') for x in ahora_tarjeta.locator('.segmento').all()] == ['true', 'false', 'false', 'false', 'false'], 'el objetivo elegido queda marcado en la tarjeta')
        t4 = reloj_ms(p)
        ahora_tarjeta.locator('.segmento', has_text=re.compile('^30$')).click()
        bien &= comprobar(ficha(p).get('objetivo') == 30 and (ficha(p).get('compromiso') or {}).get('desde') == t4 and limpio(cifras.first.inner_text()) == '0 de 30', 'mover el objetivo a 30 se guarda en el momento (y reinicia el compromiso)')
        p.screenshot(path=str(CAPTURAS / '1_rumbo_dejarlo.png'))
        bien &= comprobar(sin_desborde(p), 'Dejarlo: nada se sale por los lados')
        bien &= comprobar(len(s.errores) == 0, f'sin errores en la consola: {s.errores}')
        bien &= comprobar(s.fuera_de_origen() == [], f'ninguna petición fuera del propio origen: {s.fuera_de_origen()}')

    # ======================================================================
    # 2. Observar, sin ningún dato: el límite es opcional y se puede quitar
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(None, {'habito': 'alcohol', 'intencion': 'observar'}, None))
        p = abrir(s)
        bien &= comprobar(titulos(p) == ['Mi porqué', 'Mis dudas', 'Mi rumbo ahora', 'Mis planes', 'Compromisos', 'Revisión'], f'Observar: las tarjetas: {titulos(p)}')
        bien &= comprobar(limpio(p.locator('.pt-sub').inner_text()) == 'Por ahora solo observas. Cuando quieras, aquí pones un rumbo.', 'cabecera de Observar')
        bien &= comprobar('Todavía no has escrito tu porqué' in limpio(tarjeta(p, 'Mi porqué').inner_text()) and boton(p, 'Escribir mi porqué').count() == 1, 'sin porqué: «Escribir mi porqué»')
        bien &= comprobar(limpio(tarjeta(p, 'Mis dudas').locator('.valor-fuerte').inner_text()) == 'Todavía vacía.' and boton(p, 'Empezar mi hoja').count() == 1, 'sin dudas: «Todavía vacía.» y «Empezar mi hoja»')
        ahora = tarjeta(p, 'Mi rumbo ahora')
        bien &= comprobar(limpio(ahora.locator('.chip-etiqueta').inner_text()) == 'Observar' and 'Sin objetivo, por ahora' in limpio(ahora.inner_text()) and 'Observar no necesita metas.' in limpio(ahora.inner_text()), 'sin objetivo: «Sin objetivo, por ahora»')
        bien &= comprobar(ahora.locator('.mas-fila').is_hidden() and ahora.locator('.caja-punteada').is_hidden(), 'no se ve ni el contador ni la caja «Sin fijar» (eso es de Moderar)')
        planes = tarjeta(p, 'Mis planes')
        bien &= comprobar('Todavía no tienes ningún plan.' in limpio(planes.inner_text()) and boton(p, 'Añadir un plan (0 de 4)', planes).count() == 1 and planes.locator('.guino').count() == 0 and planes.locator('.caja-azul').is_hidden(), 'sin planes: sin sugerencias de señales y sin guiño (los guiños están apagados)')
        bien &= comprobar('Un compromiso comprueba una condición con tus datos y aquí todavía no hay ninguna.' in limpio(tarjeta(p, 'Compromisos').inner_text()), 'sin límite no hay compromiso que crear y lo explica')
        bien &= comprobar('Todavía no has hecho ninguna revisión.' in limpio(tarjeta(p, 'Revisión').inner_text()), 'sin revisiones')
        p.screenshot(path=str(CAPTURAS / '2_rumbo_observar_vacio.png'))

        boton(p, 'Poner un límite semanal (opcional)', ahora).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Poner un límite semanal (opcional)' and limpio(h.locator('.hoja-sub').inner_text()).startswith('Aún no hay historial, así que no hay una media de la que partir.'), 'la hoja de fijar no propone ningún número sin historial')
        campo = h.locator('#fijar-numero')
        bien &= comprobar(campo.input_value() == '' and limpio(h.locator('#fijar-unidad').inner_text()) == 'Un número entero de 1 a 99, por semana.', 'el campo empieza vacío')
        boton(p, 'Guardar', h).click()
        bien &= comprobar(limpio(h.locator('p.hoja-error').inner_text()) == 'Escribe un número entero de 1 a 99.', 'guardar sin número lo dice')
        for malo in ['0', '100', '2.5']:
            campo.fill(malo)
            boton(p, 'Guardar', h).click()
            bien &= comprobar(limpio(h.locator('p.hoja-error').inner_text()) == 'Escribe un número entero de 1 a 99.' and guardado(p) is None, f'«{malo}» no se acepta y no se guarda nada')
        campo.fill('1')
        bien &= comprobar(limpio(h.locator('#fijar-unidad').inner_text()) == '1 bebida por semana', 'con 1 dice «1 bebida por semana»')
        campo.fill('6')
        bien &= comprobar(limpio(h.locator('#fijar-unidad').inner_text()) == '6 bebidas por semana' and h.locator('p.hoja-error').inner_text() == '', 'con 6 dice «6 bebidas por semana» y quita el error')
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        g = ficha(p)
        bien &= comprobar(texto == 'Límite semanal activado. Ajusta el número cuando quieras.' and g.get('limite') == 6 and g.get('limiteActivo') is True, f'se guarda y se activa: {texto}')
        bien &= comprobar(limpio(ahora.locator('.sec-titulo').first.inner_text()) == 'Mi límite semanal (opcional)' and ahora.locator('.mas-valor').inner_text() == '6' and limpio(ahora.locator('.mas-hora').inner_text()) == 'bebidas por semana', 'la tarjeta pasa a «Mi límite semanal (opcional)» con 6')
        bien &= comprobar(limpio(ahora.locator('.fila-dato .cifra').first.inner_text()) == '0 de 6' and 'Aún no hay historial: este número es solo tuyo y lo puedes cambiar cuando quieras.' in limpio(ahora.inner_text()), '«0 de 6» y, sin historial, no se inventa una media')
        bien &= comprobar(p.get_by_role('switch', name=re.compile('^Proponerme bajar poco a poco')).is_hidden() and boton(p, 'Quitar el límite', ahora).is_visible(), 'en Observar no hay «bajar poco a poco» y sí «Quitar el límite»')
        bien &= comprobar('Crear un compromiso' in limpio(tarjeta(p, 'Compromisos').inner_text()), 'con límite activo ya se puede crear un compromiso')
        boton(p, 'Crear un compromiso', tarjeta(p, 'Compromisos')).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'No pasar de 6 bebidas en la semana' and h.locator('.guino').count() == 0, 'la hoja del compromiso toma el 6 y, con los guiños apagados, no lleva ninguno')
        cerrar_hoja(p)
        bien &= comprobar(ficha(p).get('compromiso') is None, 'cancelar no crea el compromiso')

        boton(p, 'Revisar mi rumbo', tarjeta(p, 'Revisión')).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'Tus últimas 4 semanas frente a tu límite de 6' and h.locator('.revision-barras').count() == 0, 'revisión sin historial: sin barras')
        bien &= comprobar('Todavía no hay semanas que comparar.' in limpio(h.inner_text()) and 'La primera revisión útil llega cuando tengas una semana de registros.' in limpio(h.inner_text()), 'lo dice sin inventar nada')
        bien &= comprobar([limpio(x.text_content()) for x in h.locator('.revision-salidas .pildora').all()] == ['Seguir igual', 'Ajustar mi límite', 'Cambiar mi intención'], 'sin semanas fuera del límite no se ofrece «Ver apoyo»')
        cerrar_hoja(p, 'Cerrar')

        boton(p, 'Quitar el límite', ahora).click()
        texto, _ = aviso(p)
        g = ficha(p)
        bien &= comprobar(texto == 'Límite quitado. Tus datos siguen igual.' and g.get('limite') == 6 and g.get('limiteActivo') is False, f'quitar el límite lo desactiva sin borrar el número: {texto}')
        bien &= comprobar('Sin objetivo, por ahora' in limpio(ahora.inner_text()) and ahora.locator('.mas-fila').is_hidden(), 'vuelve «Sin objetivo, por ahora»')
        boton(p, 'Poner un límite semanal (opcional)', ahora).click()
        texto, _ = aviso(p)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 0 and texto == 'Límite semanal activado. Ajusta el número cuando quieras.' and ficha(p).get('limiteActivo') is True and ahora.locator('.mas-valor').inner_text() == '6', f'volver a activarlo no pide el número otra vez: {texto}')
        bien &= comprobar(sin_desborde(p) and len(s.errores) == 0 and s.fuera_de_origen() == [], f'sin desborde, sin errores de consola ({s.errores}) y sin peticiones fuera del origen ({s.fuera_de_origen()})')

    # ======================================================================
    # 3. Entender: la pregunta de la semana sale de sus horas (todos sus registros, a las 21:00)
    # ======================================================================
    # Diez registros, uno cada día del miércoles 18 al viernes 27 de noviembre, a las 21:00. Cuentas a mano:
    #   horas: el percentil 25 y el 75 son 21 → «sobre las 21:00». Pico por hora: la 21 (los 10) → «Son las 21:00».
    #   días: miércoles, jueves y viernes tienen 2 y el resto 1 → tres empatados en el máximo: no se propone ningún día (sería arbitrario).
    #   «Tus señales» de la revisión: «Registras sobre todo a las 21 h. Miércoles, jueves y viernes reúnen el 60 %.» (6 de 10).
    #   No hay ninguna semana completa desde el primer dato (18 de nov.): «llevas 0».
    DIEZ = [registro(ms(2026, 11, d, 21, 0)) for d in range(18, 28)]
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(DIEZ, {'habito': 'alcohol', 'intencion': 'entender'}, None))
        p = abrir(s)
        bien &= comprobar(titulos(p) == ['Mi porqué', 'Mis dudas', 'Mi rumbo ahora', 'Pregunta de la semana', 'Mis planes', 'Compromisos', 'Revisión'], f'Entender: la «Pregunta de la semana» va después de «Mi rumbo ahora»: {titulos(p)}')
        bien &= comprobar(limpio(p.locator('.pt-sub').inner_text()) == 'Lo que te mueve y lo que dicen tus datos.' and limpio(tarjeta(p, 'Mi rumbo ahora').locator('.chip-etiqueta').inner_text()) == 'Entender mis porqués', 'cabecera y chip de Entender')
        pregunta = tarjeta(p, 'Pregunta de la semana')
        bien &= comprobar(limpio(pregunta.locator('.sec-texto.fuerte').inner_text()) == 'Sueles registrar sobre las 21:00. ¿Qué suele pasar justo antes?', f'la pregunta sale de sus horas: {limpio(pregunta.locator(".sec-texto.fuerte").inner_text())}')
        motivos = pregunta.locator('.ficha')
        bien &= comprobar([limpio(x.text_content()) for x in motivos.all()] == ['Cansancio', 'Aburrimiento', 'Compañía', 'Costumbre', 'Otra cosa'] and all(x.get_attribute('aria-pressed') == 'false' for x in motivos.all()), 'cinco respuestas posibles, ninguna marcada de antemano')
        boton(p, 'Cansancio', pregunta).click()
        texto, _ = aviso(p)
        g = ficha(p)
        bien &= comprobar(texto == 'Anotado: «Cansancio». Es solo tuyo.' and [(a['semana'], a['motivo']) for a in g['respuestas']] == [('2026-11-23', 'Cansancio')], f'se anota para la semana del lunes 23: {texto}')
        boton(p, 'Costumbre', pregunta).click()
        g = ficha(p)
        bien &= comprobar([(a['semana'], a['motivo']) for a in g['respuestas']] == [('2026-11-23', 'Costumbre')] and boton(p, 'Costumbre', pregunta).get_attribute('aria-pressed') == 'true' and boton(p, 'Cansancio', pregunta).get_attribute('aria-pressed') == 'false', 'contestar otra vez sustituye la de esa semana (hay una sola)')
        p.close()
        p = abrir(s)
        bien &= comprobar(boton(p, 'Costumbre', tarjeta(p, 'Pregunta de la semana')).get_attribute('aria-pressed') == 'true', 'al volver a abrir, la respuesta sigue marcada')
        planes = tarjeta(p, 'Mis planes')
        bien &= comprobar(limpio(planes.locator('.caja-azul').inner_text()) == 'De tus señales en Espejo: son las 21:00. Son momentos candidatos para un plan.', f'planes: solo la hora, porque tres días empatan: {limpio(planes.locator(".caja-azul").inner_text())}')
        bien &= comprobar('Todavía hay pocas semanas completas para una media: hacen falta 4 (llevas 0).' in limpio(tarjeta(p, 'Mi rumbo ahora').inner_text()) or tarjeta(p, 'Mi rumbo ahora').locator('.mas-fila').is_hidden(), 'sin límite activo no se habla de medias')
        boton(p, 'Revisar mi rumbo', tarjeta(p, 'Revisión')).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'Tus señales' and 'Registras sobre todo a las 21 h. Miércoles, jueves y viernes reúnen el 60 %.' in limpio(h.inner_text()), f'la revisión de Entender habla de sus señales: {limpio(h.locator(".sec-texto.fuerte").inner_text())}')
        bien &= comprobar([limpio(x.text_content()) for x in h.locator('.revision-salidas .pildora').all()] == ['Seguir igual', 'Poner un límite semanal (opcional)', 'Cambiar mi intención'], 'salidas de Entender')
        boton(p, 'Poner un límite semanal (opcional)', h).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(ficha(p)['ultimaRevision']['salida'] == 'ajustar' and limpio(h.locator('.hoja-titulo').inner_text()) == 'Poner un límite semanal (opcional)', 'elegir «Poner un límite…» anota la revisión y abre la hoja de fijar')
        bien &= comprobar(limpio(h.locator('.hoja-sub').inner_text()).startswith('Todavía hay pocas semanas completas para una media: hacen falta 4 (llevas 0).'), f'con datos pero sin semana completa no dice «aún no hay historial»: {limpio(h.locator(".hoja-sub").inner_text())}')
        h.locator('#fijar-numero').fill('5')
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        ahora = tarjeta(p, 'Mi rumbo ahora')
        bien &= comprobar(limpio(ahora.locator('.fila-dato .cifra').first.inner_text()) == '5 de 5' and ahora.locator('.mas-valor').inner_text() == '5', f'límite 5 y «5 de 5» (de lunes 23 a viernes 27 hay un registro cada día): {limpio(ahora.locator(".fila-dato .cifra").first.inner_text())}')
        p.screenshot(path=str(CAPTURAS / '3_rumbo_entender.png'))
        bien &= comprobar(sin_desborde(p) and len(s.errores) == 0 and s.fuera_de_origen() == [], f'sin desborde, sin errores de consola ({s.errores}) y sin peticiones fuera del origen')

    # ======================================================================
    # 4. Dejarlo: días confirmados desde el último registro
    # ======================================================================
    # Tres registros, el 18, el 19 y el 20 de noviembre a las 21:00; ahora, sábado 28 a las 21:30. Un día se confirma 42 h después de acabar:
    # el 21 se confirmó el lunes 23 a las 18:00 … el 26, el sábado 28 a las 18:00; el 27 se confirmaría el domingo 29 a las 18:00 (aún no).
    # Días confirmados seguidos: 21, 22, 23, 24, 25 y 26 → 6. Acumulados: esos mismos 6 (del 18 al 20 hubo registros).
    TRES = [registro(ms(2026, 11, d, 21, 0)) for d in (18, 19, 20)]
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(TRES, {'habito': 'alcohol', 'intencion': 'dejarlo'}, None))
        p = abrir(s)
        ahora = tarjeta(p, 'Mi rumbo ahora')
        bien &= comprobar(titulos(p) == ['Mi porqué', 'Mis dudas', 'Mi rumbo ahora', 'Mis planes', 'Compromisos', 'Revisión'] and limpio(p.locator('.pt-sub').inner_text()) == 'Tu objetivo, tu plan y lo que te mueve.', 'Dejarlo: tarjetas y cabecera')
        bien &= comprobar('Aún no has fijado un objetivo.' in limpio(ahora.inner_text()) and boton(p, 'Fijar mi objetivo', ahora).count() == 1, 'sin objetivo: «Fijar mi objetivo»')
        planes = tarjeta(p, 'Mis planes')
        # Como en Espejo, las señales se enseñan con 7 días desde el primer dato (aquí 10): la hora (21:00) sale; los días no, porque tres empatan.
        bien &= comprobar(limpio(planes.locator('.caja-azul').inner_text()) == 'De tus señales en Espejo: son las 21:00. Son momentos candidatos para un plan.', f'planes: {limpio(planes.locator(".caja-azul").inner_text())}')
        boton(p, 'Fijar mi objetivo', ahora).click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, '7', h).click()
        boton(p, 'Guardar', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        cifras = ahora.locator('.bloque:not([hidden]) .fila-dato .cifra')
        bien &= comprobar([limpio(x.inner_text()) for x in cifras.all()] == ['6 de 7', '6 días'], f'«6 de 7» y 6 días acumulados (cuentas a mano): {[limpio(x.inner_text()) for x in cifras.all()]}')
        bien &= comprobar(ahora.locator('.bloque:not([hidden]) .barra-fina span').get_attribute('style').replace(' ', '').rstrip(';') == 'width:85.7%', 'la barra marca 6/7 = 85,7 %')
        compromisos = tarjeta(p, 'Compromisos')
        boton(p, 'Crear un compromiso', compromisos).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'Llegar a 7 días confirmados' and h.get_by_role('button', name='1 semana', exact=True).count() == 0, 'el compromiso de Dejarlo es «Llegar a 7 días confirmados» y no pregunta por semanas')
        h.get_by_role('button', name='Una salida con alguien', exact=True).click()
        boton(p, 'Guardar compromiso', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        activo = compromisos.locator('.caja-suave.amplia')
        bien &= comprobar(limpio(activo.locator('.sec-titulo').inner_text()) == 'Llegar a 7 días confirmados' and limpio(activo.locator('.sec-texto.fuerte').inner_text()) == 'En curso · 0 de 7 días confirmados.' and limpio(activo.locator('.valor-fuerte').inner_text()) == 'Una salida con alguien', f'se cuenta desde que se fija, sin abonarle lo anterior: {limpio(activo.locator(".sec-texto.fuerte").inner_text())}')
        boton(p, 'Revisar mi rumbo', tarjeta(p, 'Revisión')).click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.sec-titulo').inner_text()) == 'Tus días' and '6 días confirmados · objetivo 7 · acumulados 6.' in limpio(h.inner_text()) and h.locator('.revision-barras').count() == 0, 'revisión de Dejarlo: «6 días confirmados · objetivo 7 · acumulados 6.»')
        bien &= comprobar('Un tropiezo empieza una cuenta nueva de días seguidos, pero los acumulados se quedan.' in limpio(h.inner_text()), 'dice que un tropiezo no borra lo acumulado')
        bien &= comprobar([limpio(x.text_content()) for x in h.locator('.revision-salidas .pildora').all()] == ['Seguir igual', 'Ajustar mi objetivo', 'Cambiar mi intención'], 'salidas de Dejarlo')
        boton(p, 'Ajustar mi objetivo', h).click()
        p.wait_for_selector('dialog.hoja[open]', state='detached')
        texto, _ = aviso(p)
        bien &= comprobar(texto == 'Ajusta el número en «Mi rumbo ahora».', f'«Ajustar mi objetivo» manda a los números de la tarjeta: {texto}')
        p.screenshot(path=str(CAPTURAS / '4_rumbo_dejarlo.png'))
        bien &= comprobar(sin_desborde(p) and len(s.errores) == 0 and s.fuera_de_origen() == [], f'sin desborde, sin errores de consola ({s.errores}) y sin peticiones fuera del origen')

    # ======================================================================
    # 5. Pantallas pequeñas y texto grande: nada se sale ni se corta
    # ======================================================================
    JS_FUERA = """(() => {
      const w = document.documentElement.clientWidth;
      const raiz = document.querySelector('dialog.hoja[open]') || document.getElementById('pantalla');
      const fuera = [];
      for (const e of raiz.querySelectorAll('*')) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.left < -0.5 || r.right > w + 0.5) fuera.push(e.tagName + '.' + e.className + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
      }
      const cortados = [...raiz.querySelectorAll('.chip-etiqueta, .pildora, .ficha, .segmento, .principal, .enlace, .enlace-ciencia, .interruptor-titulo, .mas-valor, .cifra')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ': ' + e.textContent.trim().slice(0, 30));
      return { fuera: fuera.slice(0, 4), cortados: cortados.slice(0, 4), desborde: document.documentElement.scrollWidth > w };
    })()"""
    for ancho, alto, ts, nombre in [(320, 568, '1', 'pequena'), (390, 844, '1.3', 'muy_grande'), (360, 640, '1.3', 'media_muy_grande')]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(historial(), AJUSTES_MODERAR, RUMBO_COMPLETO))
            p = abrir(s)
            p.evaluate(f"document.documentElement.style.setProperty('--ts','{ts}')")
            r = p.evaluate(JS_FUERA)
            bien &= comprobar(not r['fuera'] and not r['cortados'] and not r['desborde'], f'{ancho}x{alto} a texto {ts}: la pantalla de Rumbo cabe a lo ancho y no corta textos {r}')
            p.screenshot(path=str(CAPTURAS / f'5_rumbo_{nombre}.png'), full_page=False)
            hojas_a_abrir = [
                ('Mi porqué', 'Cambiar mi porqué', 'Cancelar'),
                ('Mis dudas', 'Abrir mi hoja', 'Listo'),
                ('Mis planes', 'Añadir un plan (1 de 4)', 'Cancelar'),
                ('Compromisos', 'Editar', 'Cancelar'),
                ('Revisión', 'Revisar mi rumbo', 'Cerrar'),
            ]
            for rotulo, abre, cierra in hojas_a_abrir:
                boton(p, abre, tarjeta(p, rotulo)).click()
                esperar_hoja(p)
                r = p.evaluate(JS_FUERA)
                caja = hoja(p).bounding_box()
                bien &= comprobar(not r['fuera'] and not r['cortados'] and caja['x'] >= 0 and caja['x'] + caja['width'] <= ancho + 0.5, f'{ancho}x{alto} a texto {ts}: la hoja «{abre}» cabe {r}')
                if rotulo == 'Revisión':
                    p.screenshot(path=str(CAPTURAS / f'5_revision_{nombre}.png'))
                cerrar_hoja(p, cierra)
            bien &= comprobar(len(s.errores) == 0, f'{ancho}x{alto} a texto {ts}: sin errores de consola {s.errores}')

    # ======================================================================
    # 6. Si el navegador no deja guardar: se dice, y no cambia nada
    # ======================================================================
    NO_GUARDA = 'No se ha podido guardar. Revisa que el navegador deje a la app guardar datos.'
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(historial(), AJUSTES_MODERAR, RUMBO_COMPLETO, sin_guardar=True))
        p = abrir(s)
        antes = guardado(p)
        ahora = tarjeta(p, 'Mi rumbo ahora')
        boton(p, 'Subir el número').click()
        texto, _ = aviso(p)
        bien &= comprobar(texto == NO_GUARDA and ahora.locator('.mas-valor').inner_text() == '10', f'el contador: lo dice y no cambia lo que se ve: {texto}')
        p.get_by_role('switch', name=re.compile('^Recordármelo')).click()
        texto, _ = aviso(p)
        bien &= comprobar(texto == NO_GUARDA and p.get_by_role('switch', name=re.compile('^Recordármelo')).get_attribute('aria-checked') == 'true', 'el interruptor: lo dice y se queda como estaba')
        boton(p, 'Cambiar mi porqué', tarjeta(p, 'Mi porqué')).click()
        esperar_hoja(p)
        hoja(p).locator('#porque-texto').fill('Otro texto')
        boton(p, 'Guardar', hoja(p)).click()
        bien &= comprobar(limpio(hoja(p).locator('p.hoja-error').inner_text()) == NO_GUARDA and p.locator('dialog.hoja[open]').count() == 1 and hoja(p).locator('#porque-texto').input_value() == 'Otro texto', 'porqué: el error sale dentro de la hoja, que sigue abierta con lo escrito')
        cerrar_hoja(p)
        boton(p, 'Abrir mi hoja', tarjeta(p, 'Mis dudas')).click()
        esperar_hoja(p)
        h = hoja(p)
        campo = h.get_by_label('Añadir a «A favor de cambiar»')
        campo.fill('Una frase nueva')
        campo.press('Enter')
        bien &= comprobar(limpio(h.locator('p.hoja-error').inner_text()) == NO_GUARDA and campo.input_value() == 'Una frase nueva' and len(h.locator('ul[aria-label="A favor de cambiar"] li').all()) == 1, 'dudas: no se añade, lo dice y no se pierde lo escrito')
        cerrar_hoja(p, 'Listo')
        boton(p, 'Añadir un plan (1 de 4)', tarjeta(p, 'Mis planes')).click()
        esperar_hoja(p)
        h = hoja(p)
        boton(p, 'Me entran ganas', h).click()
        boton(p, 'Pido algo sin alcohol', h).click()
        boton(p, 'Guardar plan', h).click()
        bien &= comprobar(limpio(h.locator('p.hoja-error').inner_text()) == NO_GUARDA, 'plan: lo dice (y no confunde un fallo de guardado con «ya tienes 4 planes»)')
        cerrar_hoja(p)
        boton(p, 'Editar', tarjeta(p, 'Compromisos')).click()
        esperar_hoja(p)
        boton(p, 'Guardar compromiso', hoja(p)).click()
        bien &= comprobar(limpio(hoja(p).locator('p.hoja-error').inner_text()) == NO_GUARDA, 'compromiso: lo dice dentro de la hoja')
        cerrar_hoja(p)
        boton(p, 'Revisar mi rumbo', tarjeta(p, 'Revisión')).click()
        esperar_hoja(p)
        boton(p, 'Seguir igual', hoja(p)).click()
        bien &= comprobar(limpio(hoja(p).locator('p.hoja-error').inner_text()) == NO_GUARDA and p.locator('dialog.hoja[open]').count() == 1, 'revisión: no se anota, lo dice y la hoja sigue abierta')
        cerrar_hoja(p, 'Cerrar')
        ahora.get_by_role('button', name='Cambiar mi intención', exact=True).click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Observar').click()
        bien &= comprobar(limpio(hoja(p).locator('p.hoja-error').inner_text()) == 'No se ha podido guardar el cambio. Revisa que el navegador deje a la app guardar datos.' and guardado(p, 'marea_ajustes_v1')['intencion'] == 'moderar', 'intención: lo dice y sigue siendo Moderar')
        cerrar_hoja(p)
        bien &= comprobar(guardado(p) == antes, 'al final no ha cambiado ni un solo dato guardado')
        bien &= comprobar(len(s.errores) == 0, f'sin errores de consola {s.errores}')

    print('\nRESULTADO:', 'TODO BIEN' if bien else 'HAY FALLOS')
    sys.exit(0 if bien else 1)
