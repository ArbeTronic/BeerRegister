"""Prueba de Hoy en un Chrome real con pantalla de móvil: «Registrar ahora», registro con retraso, hoja de ánimo, deshacer y qué se guarda.
Datos inventados. Uso: python3 tools/probar_hoy.py [carpeta_para_capturas]"""
import datetime
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from navegador import comprobar, navegador, servidor  # noqa: E402

CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_hoy')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

# Datos de la app antigua, inventados, para comprobar que Marea ni los lee ni los toca.
ANTIGUO = json.dumps([{'id': 'ej1', 'ts': 1700000000000, 'type': 'drink', 'mood': None, 'note': '', 'adjusted': False, 'origin': 'exacta'}])
# Solo en las páginas de la app (en about:blank el navegador no deja tocar localStorage y saltaría un error que no es de la app).
SEMBRAR = f"""
if (location.protocol === 'http:' && !localStorage.getItem('registro_entries_v1')) {{
  localStorage.setItem('registro_entries_v1', {json.dumps(ANTIGUO)});
  localStorage.setItem('registro_settings_v1', '{{"sensitivity":1.6}}');
}}
"""


def entradas(p):
    return p.evaluate("JSON.parse(localStorage.getItem('marea_entradas_v1') || '[]')")


def hoja(p):
    return p.locator('dialog.hoja[open]')


def ids(p):
    return {x['id'] for x in entradas(p)}


def nuevas(p, ids_antes):
    """Los registros guardados desde que se tomó `ids_antes` (con ids(p))."""
    return [x for x in entradas(p) if x['id'] not in ids_antes]


def texto_indicador(p):
    return p.locator('.indicador-texto').inner_text().replace('\n', ' | ')


with servidor() as base:
    # ---------- 1. Sin datos
    with navegador(base) as s:
        s.contexto.add_init_script(SEMBRAR)
        p = s.pagina()
        p.wait_for_selector('.hoy')
        bien &= comprobar(p.locator('.chip-habito').inner_text().strip() == 'Alcohol · Observar', 'la etiqueta dice «Alcohol · Observar» (lo básico)')
        bien &= comprobar(re.fullmatch(r'(lun|mar|mié|jue|vie|sáb|dom) \d{1,2} (ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)', p.locator('.hoy-fecha').inner_text().strip()), f'fecha corta: «{p.locator(".hoy-fecha").inner_text()}»')
        bien &= comprobar(texto_indicador(p) == 'Sin registros | todavía no hay datos | aquí verás tu ritmo', f'sin datos: «{texto_indicador(p)}»')
        bien &= comprobar(p.locator('.indicador-arco').evaluate('e => getComputedStyle(e).display') == 'none', 'el arco de color no se pinta sin ritmo')
        bien &= comprobar(entradas(p) == [], 'no hay nada guardado todavía')
        bien &= comprobar('Todavía no hay registros' in p.locator('.registrar').get_attribute('aria-label'), 'el botón dice para lectores de pantalla que aún no hay registros')
        p.screenshot(path=str(CAPTURAS / '1_sin_datos.png'))

        # ---------- 2. Un toque registra
        p.locator('.registrar').click()
        bien &= comprobar(hoja(p).count() == 1, 'un toque abre la hoja de ánimo')
        bien &= comprobar(p.get_by_role('dialog', name='Registro guardado').count() == 1, 'la hoja se llama «Registro guardado» para lectores de pantalla')
        titulo = p.locator('dialog .hoja-titulo').inner_text()
        bien &= comprobar(re.fullmatch(r'Registrado · \d\d:\d\d', titulo), f'título con la hora: «{titulo}»')
        bien &= comprobar(p.locator('dialog .hoja-sub').inner_text() == 'Anotado ahora.', 'subtítulo «Anotado ahora.»')
        ahora = p.evaluate('Date.now()')
        e = entradas(p)
        bien &= comprobar(len(e) == 1, 'se ha guardado un registro')
        r = e[0]
        bien &= comprobar(r['tipo'] == 'registro' and r['habito'] == 'alcohol' and r['origen'] == 'exacta' and r['animo'] is None, f'tipo, hábito y origen correctos, sin ánimo aún: {r}')
        bien &= comprobar(abs(ahora - r['ts']) < 5000, 'la hora guardada es la de ahora')
        p.screenshot(path=str(CAPTURAS / '2_hoja_animo.png'))
        bien &= comprobar(p.locator('dialog .animo').count() == 4, 'cuatro ánimos')
        bien &= comprobar([t.strip() for t in p.locator('dialog .animo').all_inner_texts()] == ['Bien', 'Normal', 'Tenso', 'Mal'], 'Bien, Normal, Tenso, Mal')

        # ---------- 3. Elegir un ánimo
        p.locator('dialog .animo', has_text='Tenso').click()
        bien &= comprobar(hoja(p).count() == 0, 'elegir un ánimo cierra la hoja')
        p.wait_for_function("document.getElementById('aviso').textContent.length > 0")
        bien &= comprobar(p.locator('#aviso').inner_text() == 'Ánimo guardado: Tenso.', f'aviso: «{p.locator("#aviso").inner_text()}»')
        bien &= comprobar(entradas(p)[0]['animo'] == 'tenso', 'el ánimo queda guardado en el registro')
        bien &= comprobar(texto_indicador(p).startswith('0 min | desde el último registro'), f'el indicador cuenta desde el registro: «{texto_indicador(p)}»')
        p.screenshot(path=str(CAPTURAS / '3_despues_de_registrar.png'))
        p.wait_for_selector('#aviso', state='hidden', timeout=6000)
        bien &= comprobar(True, 'el aviso se esconde solo')

        # ---------- 4. Deshacer
        p.locator('.registrar').click()
        bien &= comprobar(len(entradas(p)) == 2, 'un segundo toque guarda un segundo registro')
        p.locator('dialog .enlace', has_text='Deshacer registro').click()
        bien &= comprobar(hoja(p).count() == 0, 'deshacer cierra la hoja')
        bien &= comprobar(len(entradas(p)) == 1 and entradas(p)[0]['animo'] == 'tenso', 'deshacer quita solo el registro nuevo')
        p.wait_for_function("document.getElementById('aviso').textContent.length > 0")
        bien &= comprobar(p.locator('#aviso').inner_text() == 'Registro deshecho.', 'aviso «Registro deshecho.»')

        # ---------- 5. Omitir y Escape dejan el registro
        p.locator('.registrar').click()
        p.locator('dialog .pildora', has_text='Omitir').click()
        bien &= comprobar(hoja(p).count() == 0 and len(entradas(p)) == 2, '«Omitir» cierra y el registro se queda')
        p.locator('.registrar').click()
        p.keyboard.press('Escape')
        bien &= comprobar(hoja(p).count() == 0 and len(entradas(p)) == 3, 'Escape cierra y el registro se queda')
        p.locator('.registrar').click()
        p.wait_for_timeout(500)  # durante los primeros 400 ms las hojas no admiten toques (ver 8c)
        p.mouse.click(195, 100)  # sobre el fondo oscuro, fuera de la hoja
        bien &= comprobar(hoja(p).count() == 0 and len(entradas(p)) == 4, 'tocar el fondo cierra y el registro se queda')
        sin_animo = [x for x in entradas(p) if x['animo'] is None]
        bien &= comprobar(len(sin_animo) == 3, 'los registros sin ánimo quedan con ánimo vacío (no se inventa uno)')

        # ---------- 6. Teclado
        p.keyboard.press('Tab')
        p.focus('.registrar')
        p.keyboard.press('Enter')
        bien &= comprobar(hoja(p).count() == 1 and len(entradas(p)) == 5, 'con el teclado, Enter en «Registrar ahora» también registra')
        p.keyboard.press('Escape')

        # ---------- 7. Persistencia al recargar y lo antiguo intacto
        p.reload()
        p.wait_for_selector('.hoy')
        bien &= comprobar(len(entradas(p)) == 5, 'tras recargar siguen los cinco registros')
        bien &= comprobar(re.match(r'\d+ min \| desde el último registro', texto_indicador(p)), f'tras recargar: «{texto_indicador(p)}»')
        viejo = p.evaluate("localStorage.getItem('registro_entries_v1')")
        bien &= comprobar(viejo == ANTIGUO, 'los datos de «Registro» siguen idénticos, byte a byte')
        bien &= comprobar(p.evaluate("localStorage.getItem('registro_settings_v1')") == '{"sensitivity":1.6}', 'y sus ajustes también')
        claves = sorted(p.evaluate('Object.keys(localStorage)'))
        bien &= comprobar(claves == ['marea_entradas_v1', 'registro_entries_v1', 'registro_settings_v1'], f'claves en el almacenamiento: {claves}')

        bien &= comprobar(not s.errores, f'sin errores ni avisos en la consola {s.errores or ""}')
        bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

    # ---------- 8. Hora controlada: cuánto tiempo ha pasado
    T0 = datetime.datetime(2026, 11, 28, 20, 30, tzinfo=datetime.timezone.utc)  # 21:30 en Madrid
    with navegador(base) as s:
        p = s.contexto.new_page()
        p.clock.install(time=T0)
        p.clock.pause_at(T0 + datetime.timedelta(seconds=1))
        p.goto(base + '/index.html')
        p.wait_for_selector('.hoy')
        p.locator('.registrar').click()
        bien &= comprobar(p.locator('dialog .hoja-titulo').inner_text() == 'Registrado · 21:30', 'con la hora fijada a las 21:30, la hoja dice «Registrado · 21:30»')
        p.locator('dialog .pildora', has_text='Omitir').click()
        p.clock.run_for(5 * 3600 * 1000 + 12 * 60 * 1000)
        bien &= comprobar(texto_indicador(p).startswith('5 h 12 min |'), f'a las 5 h 12 min: «{texto_indicador(p)}»')
        p.clock.run_for(60 * 1000)
        bien &= comprobar(texto_indicador(p).startswith('5 h 13 min |'), 'se actualiza solo con el paso del tiempo (cada medio minuto)')
        p.clock.run_for(43 * 3600 * 1000 + 47 * 60 * 1000)
        bien &= comprobar(texto_indicador(p).startswith('2 días |'), f'pasadas 48 h, en días: «{texto_indicador(p)}»')
        bien &= comprobar('Han pasado 2 días' in p.locator('.registrar').get_attribute('aria-label'), 'el botón lo dice también para lectores de pantalla')

    # ---------- 8b. Registro con retraso: atajos, «Más…» y «ayer»
    # Con «dialog[open]»: la hoja que se cierra sigue un instante en el DOM (se quita en su evento «close») y no debe contarse.
    T1 = datetime.datetime(2026, 11, 28, 20, 30, tzinfo=datetime.timezone.utc)  # 21:30 en Madrid
    ATAJOS = [('30 min', 30, '30 min', '21:00'), ('1 h', 60, '1 h', '20:30'), ('1 h 30', 90, '1 h 30 min', '20:00'), ('2 h', 120, '2 h', '19:30')]
    with navegador(base) as s:
        p = s.contexto.new_page()
        p.clock.install(time=T1)
        p.clock.pause_at(T1 + datetime.timedelta(seconds=1))
        p.goto(base + '/index.html')
        p.wait_for_selector('.hoy')
        etiqueta = p.locator('.retraso-etiqueta').inner_text()
        bien &= comprobar(etiqueta == '¿Se te pasó anotar? Registra con retraso: hace…', f'etiqueta de los atajos: «{etiqueta}»')
        visibles = [t.strip() for t in p.locator('.retraso-atajos .atajo').all_inner_texts()]
        bien &= comprobar(visibles == ['30 min', '1 h', '1 h 30', '2 h', 'Más…', 'Un periodo…'], f'cinco atajos de «hace…» y «Un periodo…»: {visibles}')
        nombres = [b.get_attribute('aria-label') for b in p.locator('.retraso-atajos .atajo').all()]
        bien &= comprobar(all(n.startswith('Registrar con retraso: hace ') or n.startswith('Más…') or n.startswith('Un periodo…') for n in nombres), f'nombres para lectores de pantalla: {nombres}')
        alturas = [b.bounding_box()['height'] for b in p.locator('.retraso-atajos .atajo').all()]
        bien &= comprobar(min(alturas) >= 44, f'cada atajo mide 44 px o más de alto: {alturas}')
        p.screenshot(path=str(CAPTURAS / '8b_atajos.png'))

        for texto, minutos, duracion_texto, hora_esperada in ATAJOS:
            antes = ids(p)
            p.locator('.retraso-atajos .atajo', has_text=re.compile(f'^{re.escape(texto)}$')).click()
            guardadas = nuevas(p, antes)
            bien &= comprobar(len(guardadas) == 1, f'«{texto}»: se guarda un registro')
            reg = guardadas[0]
            esperado = int((T1 + datetime.timedelta(seconds=1)).timestamp() * 1000) - minutos * 60000
            bien &= comprobar(reg['ts'] == esperado, f'«{texto}»: la hora guardada es la de hace {minutos} min, al milisegundo (diferencia {reg["ts"] - esperado} ms)')
            bien &= comprobar(reg['origen'] == 'aproximada' and reg['animo'] is None and reg['habito'] == 'alcohol', f'«{texto}»: origen «aproximada», sin ánimo inventado')
            titulo = p.locator('dialog[open] .hoja-titulo').inner_text().replace('\u00a0', ' ')  # los tiempos llevan espacios duros para no partirse
            bien &= comprobar(titulo == f'Registrado con retraso · hace {duracion_texto}', f'«{texto}»: título «{titulo}»')
            sub = p.locator('dialog[open] .hoja-sub').inner_text()
            bien &= comprobar(sub == f'Hora anotada: {hora_esperada}.', f'«{texto}»: subtítulo «{sub}»')
            if texto == '1 h 30':
                p.screenshot(path=str(CAPTURAS / '8b_hoja_animo_con_retraso.png'))
                final = p.evaluate("(() => { const t = document.querySelector('dialog[open] .hoja-titulo').firstChild; const r = document.createRange(); const i = t.textContent.search(/1[\u00a0 ]h/); r.setStart(t, i); r.setEnd(t, t.textContent.length); return new Set([...r.getClientRects()].map(c => Math.round(c.top))).size; })()")
                bien &= comprobar(final == 1, f'«1 h 30 min» queda entero en una línea del título (no se parte entre «1» y «h»)')
            p.locator('dialog[open] .pildora', has_text='Omitir').click()
        bien &= comprobar(len(entradas(p)) == 4, 'cuatro atajos, cuatro registros')
        bien &= comprobar(len({x['id'] for x in entradas(p)}) == 4, 'con identificadores distintos')
        # El indicador cuenta desde el registro más reciente por hora (el de hace 30 min), no desde el último que se guardó.
        bien &= comprobar(texto_indicador(p).startswith('30 min |'), f'el indicador usa el más reciente por hora: «{texto_indicador(p)}»')

        # Ánimo y deshacer funcionan igual con retraso
        antes = ids(p)
        p.locator('.retraso-atajos .atajo', has_text=re.compile('^1 h$')).click()
        p.locator('dialog[open] .animo', has_text=re.compile('^Mal$')).click()  # «Mal» está también dentro de «Normal»
        g = nuevas(p, antes)
        bien &= comprobar(len(g) == 1 and g[0]['animo'] == 'mal', 'el ánimo se guarda también en un registro con retraso, y solo en ese')
        bien &= comprobar(sum(1 for x in entradas(p) if x['animo'] == 'mal') == 1, 'y ningún otro registro cambia')
        antes = ids(p)
        p.locator('.retraso-atajos .atajo', has_text=re.compile('^2 h$')).click()
        g = nuevas(p, antes)
        p.locator('dialog[open] .enlace', has_text='Deshacer registro').click()
        bien &= comprobar(len(g) == 1 and ids(p) == antes, 'deshacer quita solo el registro con retraso recién hecho')

    with navegador(base) as s:
        p = s.contexto.new_page()
        p.clock.install(time=T1)
        p.clock.pause_at(T1 + datetime.timedelta(seconds=1))
        p.goto(base + '/index.html')
        p.wait_for_selector('.hoy')
        ahora_ms = int((T1 + datetime.timedelta(seconds=1)).timestamp() * 1000)

        # «Más…»
        p.get_by_role('button', name='Más…, elegir cuánto hace').click()
        bien &= comprobar(p.get_by_role('dialog', name='¿Hace cuánto?').count() == 1, 'la hoja se llama «¿Hace cuánto?» para lectores de pantalla')
        bien &= comprobar(p.locator('dialog[open] .hoja-titulo').inner_text() == '¿Hace cuánto?', 'título «¿Hace cuánto?»')
        sub = p.locator('dialog[open] .hoja-sub').inner_text().replace('\u00a0', ' ')
        bien &= comprobar(sub == 'Desde 2 h, en pasos de 15 minutos. Hasta 24 h.', f'subtítulo: «{sub}»')
        valor = lambda: p.locator('.mas-valor').inner_text()
        anotada = lambda: p.locator('.mas-hora').inner_text()
        bien &= comprobar(valor() == '2 h 30 min' and anotada() == 'Hora anotada: 19:00', f'empieza en 2 h 30 min: «{valor()}», «{anotada()}»')
        bien &= comprobar(p.locator('.mas-valor').get_attribute('aria-live') == 'polite', 'la cifra se anuncia a los lectores de pantalla (aria-live)')
        bien &= comprobar(len(entradas(p)) == 0, 'abrir la hoja no guarda nada')
        p.get_by_role('button', name='Menos tiempo').click()
        bien &= comprobar(valor() == '2 h 15 min' and anotada() == 'Hora anotada: 19:15', f'un paso menos: «{valor()}», «{anotada()}»')
        p.get_by_role('button', name='Menos tiempo').click()
        bien &= comprobar(valor() == '2 h' and anotada() == 'Hora anotada: 19:30', f'otro paso: «{valor()}», «{anotada()}»')
        bien &= comprobar(p.get_by_role('button', name='Menos tiempo').get_attribute('aria-disabled') == 'true', 'en el mínimo (2 h), «Menos tiempo» queda marcado como no disponible')
        p.get_by_role('button', name='Menos tiempo').click(force=True)  # Playwright no pulsa lo que está «no disponible»: se fuerza
        bien &= comprobar(valor() == '2 h', 'por debajo de 2 h no baja (ahí están los atajos)')
        p.get_by_role('button', name='Más tiempo').click()
        bien &= comprobar(valor() == '2 h 15 min' and p.get_by_role('button', name='Menos tiempo').get_attribute('aria-disabled') == 'false', 'al subir, «Menos tiempo» vuelve a estar disponible')
        # hasta el máximo: de 2 h 15 min a 24 h son 87 pasos de 15 minutos
        for _ in range(87):
            p.get_by_role('button', name='Más tiempo').click()
        bien &= comprobar(valor() == '24 h', f'el máximo es 24 h: «{valor()}»')
        bien &= comprobar(anotada() == 'Hora anotada: ayer 21:30', f'a 24 h, la hora es de ayer y lo dice: «{anotada()}»')
        bien &= comprobar(p.get_by_role('button', name='Más tiempo').get_attribute('aria-disabled') == 'true', 'en el máximo, «Más tiempo» queda marcado como no disponible')
        p.get_by_role('button', name='Más tiempo').click(force=True)
        bien &= comprobar(valor() == '24 h', 'por encima de 24 h no sube')
        p.screenshot(path=str(CAPTURAS / '8b_mas_maximo.png'))
        # Cancelar no guarda
        p.get_by_role('button', name='Cancelar').click()
        bien &= comprobar(hoja(p).count() == 0 and len(entradas(p)) == 0, '«Cancelar» cierra y no guarda nada')

        # Escape y el fondo oscuro también cancelan
        p.get_by_role('button', name='Más…, elegir cuánto hace').click()
        p.keyboard.press('Escape')
        bien &= comprobar(hoja(p).count() == 0 and len(entradas(p)) == 0, 'Escape cierra «¿Hace cuánto?» sin guardar')
        p.get_by_role('button', name='Más…, elegir cuánto hace').click()
        p.wait_for_timeout(500)
        p.mouse.click(195, 60)
        bien &= comprobar(hoja(p).count() == 0 and len(entradas(p)) == 0, 'tocar el fondo cierra «¿Hace cuánto?» sin guardar')

        # Registrar desde «Más…»: valor por defecto (2 h 30 min)
        p.get_by_role('button', name='Más…, elegir cuánto hace').click()
        p.get_by_role('button', name='Más tiempo').click()  # 2 h 45 min
        p.get_by_role('button', name='Registrar', exact=True).click()
        e = entradas(p)
        bien &= comprobar(len(e) == 1, '«Registrar» guarda un registro')
        bien &= comprobar(e[0]['ts'] == ahora_ms - 165 * 60000, f'con la hora que se enseñaba (hace 2 h 45 min), al milisegundo (diferencia {e[0]["ts"] - (ahora_ms - 165 * 60000)} ms)')
        bien &= comprobar(e[0]['origen'] == 'aproximada' and e[0]['animo'] is None and e[0]['habito'] == 'alcohol', 'origen «aproximada», sin ánimo, hábito activo')
        bien &= comprobar(p.get_by_role('dialog', name='Registro guardado').count() == 1 and p.get_by_role('dialog', name='¿Hace cuánto?').count() == 0, 'se cierra «¿Hace cuánto?» y se abre la hoja de ánimo')
        titulo = p.locator('dialog[open] .hoja-titulo').inner_text().replace('\u00a0', ' ')
        sub = p.locator('dialog[open] .hoja-sub').inner_text()
        bien &= comprobar(titulo == 'Registrado con retraso · hace 2 h 45 min' and sub == 'Hora anotada: 18:45.', f'«{titulo}» / «{sub}»')
        bien &= comprobar(hoja(p).count() == 1, 'solo hay una hoja abierta')
        p.locator('dialog[open] .animo', has_text='Normal').click()
        bien &= comprobar(entradas(p)[0]['animo'] == 'normal', 'el ánimo se guarda en ese registro')
        bien &= comprobar(texto_indicador(p).startswith('2 h 45 min |'), f'el indicador cuenta desde ese registro: «{texto_indicador(p)}»')

        # Registro de hace 24 h: «ayer»
        p.get_by_role('button', name='Más…, elegir cuánto hace').click()
        for _ in range(86):  # de 2 h 30 min (el valor de partida) a 24 h
            p.get_by_role('button', name='Más tiempo').click()
        p.get_by_role('button', name='Registrar', exact=True).click()
        sub = p.locator('dialog[open] .hoja-sub').inner_text()
        bien &= comprobar(p.locator('dialog[open] .hoja-titulo').inner_text().replace('\u00a0', ' ') == 'Registrado con retraso · hace 24 h' and sub == 'Hora anotada: ayer 21:30.', f'registro de hace 24 h: «{sub}»')
        p.locator('dialog[open] .pildora', has_text='Omitir').click()
        bien &= comprobar(len(entradas(p)) == 2 and sorted(x['ts'] for x in entradas(p))[0] == ahora_ms - 1440 * 60000, 'queda guardado con su hora de ayer')
        bien &= comprobar(texto_indicador(p).startswith('2 h 45 min |'), 'el indicador sigue contando desde el más reciente por hora, no desde el último guardado')

        # La hora que se enseña es la que se guarda aunque pase el tiempo con la hoja abierta
        antes = ids(p)
        p.get_by_role('button', name='Más…, elegir cuánto hace').click()
        anotada_antes = anotada()
        p.clock.run_for(3 * 60 * 1000)
        bien &= comprobar(anotada() == anotada_antes, 'con la hoja abierta, la hora enseñada no cambia sola')
        p.get_by_role('button', name='Registrar', exact=True).click()
        g = nuevas(p, antes)
        hora_guardada = p.evaluate("ts => new Date(ts).toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid'})", g[0]['ts'])
        bien &= comprobar(len(g) == 1 and anotada_antes == f'Hora anotada: {hora_guardada}', f'y es la que se guarda: enseñaba «{anotada_antes}», guarda {hora_guardada}')
        p.locator('dialog[open] .pildora', has_text='Omitir').click()

    # Cruce de medianoche con un atajo: a las 00:20 «1 h» cae en ayer
    T2 = datetime.datetime(2026, 11, 27, 23, 20, tzinfo=datetime.timezone.utc)  # 00:20 del 28 en Madrid
    with navegador(base) as s:
        p = s.contexto.new_page()
        p.clock.install(time=T2)
        p.clock.pause_at(T2 + datetime.timedelta(seconds=1))
        p.goto(base + '/index.html')
        p.wait_for_selector('.hoy')
        p.locator('.retraso-atajos .atajo', has_text=re.compile('^1 h$')).click()
        sub = p.locator('dialog[open] .hoja-sub').inner_text()
        bien &= comprobar(sub == 'Hora anotada: ayer 23:20.', f'a las 00:20, «1 h» es de ayer y lo dice: «{sub}»')

    # ---------- 8c. Un doble toque no debe caer sobre lo que aparece bajo el dedo
    # Sin el amortiguador de app.css, el segundo toque de «Registrar» (en «¿Hace cuánto?») caía sobre «Deshacer registro»
    # y, en pantallas pequeñas, un doble toque en un atajo marcaba un ánimo sin querer.
    for ancho, alto in [(390, 844), (320, 568), (360, 640)]:
        def doble_toque(p, x, y):
            p.touchscreen.tap(x, y)
            p.wait_for_timeout(120)
            p.touchscreen.tap(x, y)
            p.wait_for_timeout(300)

        with navegador(base, ancho=ancho, alto=alto) as s:
            p = s.pagina()
            p.wait_for_selector('.hoy')
            p.get_by_role('button', name='Más…, elegir cuánto hace').click()
            p.wait_for_timeout(600)
            c = p.get_by_role('button', name='Registrar', exact=True).bounding_box()
            doble_toque(p, c['x'] + 40, c['y'] + c['height'] / 2)
            bien &= comprobar(len(entradas(p)) == 1 and p.get_by_role('dialog', name='Registro guardado').count() == 1 and p.locator('#aviso').is_hidden(),
                              f'{ancho}x{alto}: doble toque en «Registrar» de «¿Hace cuánto?»: queda 1 registro y la hoja de ánimo abierta (no se deshace)')
        with navegador(base, ancho=ancho, alto=alto) as s:
            p = s.pagina()
            p.wait_for_selector('.hoy')
            atajo = p.locator('.retraso-atajos .atajo', has_text='1 h 30')
            atajo.scroll_into_view_if_needed()  # con las tarjetas encima, en 320x568 y 360x640 los atajos quedan bajo la barra de pestañas
            c = atajo.bounding_box()
            doble_toque(p, c['x'] + c['width'] / 2, c['y'] + c['height'] / 2)
            e = entradas(p)
            bien &= comprobar(len(e) == 1 and e[0]['animo'] is None and hoja(p).count() == 1,
                              f'{ancho}x{alto}: doble toque en un atajo: 1 registro, sin ánimo marcado por error y la hoja de ánimo abierta')
        with navegador(base, ancho=ancho, alto=alto) as s:
            p = s.pagina()
            p.wait_for_selector('.hoy')
            c = p.locator('.registrar').bounding_box()
            doble_toque(p, c['x'] + c['width'] / 2, c['y'] + c['height'] / 2)
            e = entradas(p)
            bien &= comprobar(len(e) == 1 and e[0]['animo'] is None and hoja(p).count() == 1,
                              f'{ancho}x{alto}: doble toque en «Registrar ahora»: 1 registro, sin ánimo marcado por error y la hoja de ánimo abierta')
            # Pasado el amortiguador, la hoja responde con normalidad
            p.wait_for_timeout(500)
            c = p.locator('dialog[open] .animo', has_text='Bien').bounding_box()
            p.touchscreen.tap(c['x'] + c['width'] / 2, c['y'] + c['height'] / 2)
            bien &= comprobar(hoja(p).count() == 0 and entradas(p)[0]['animo'] == 'bien', f'{ancho}x{alto}: pasados 0,5 s, un toque en «Bien» sí vale')

    # ---------- 9. Si el navegador no deja guardar
    with navegador(base) as s:
        s.contexto.add_init_script("Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };")
        p = s.pagina()
        p.wait_for_selector('.hoy')
        p.locator('.registrar').click()
        p.wait_for_function("document.getElementById('aviso').textContent.length > 0")
        bien &= comprobar(hoja(p).count() == 0, 'si no se puede guardar, no se abre la hoja de ánimo (no se finge un registro)')
        bien &= comprobar(p.locator('#aviso').inner_text().startswith('No se ha podido guardar el registro'), f'y lo dice: «{p.locator("#aviso").inner_text()}»')
        bien &= comprobar(texto_indicador(p).startswith('Sin registros'), 'el indicador sigue sin registros')
        p.wait_for_selector('#aviso', state='hidden', timeout=6000)
        # Un atajo con retraso: lo mismo
        p.locator('.retraso-atajos .atajo', has_text=re.compile('^1 h$')).click()
        p.wait_for_function("document.getElementById('aviso').textContent.length > 0")
        bien &= comprobar(hoja(p).count() == 0 and p.locator('#aviso').inner_text().startswith('No se ha podido guardar el registro'), 'un atajo con retraso que no se puede guardar tampoco abre la hoja de ánimo y lo dice')
        # «Más…»: la hoja se queda abierta, con lo elegido, y el error se lee dentro (el aviso de abajo quedaría tapado)
        p.wait_for_selector('#aviso', state='hidden', timeout=6000)
        p.get_by_role('button', name='Más…, elegir cuánto hace').click()
        p.get_by_role('button', name='Más tiempo').click()
        p.get_by_role('button', name='Registrar', exact=True).click()
        bien &= comprobar(p.get_by_role('dialog', name='¿Hace cuánto?').count() == 1 and hoja(p).count() == 1, 'desde «Más…», si no se puede guardar, la hoja se queda abierta')
        bien &= comprobar(p.locator('.mas-valor').inner_text() == '2 h 45 min', 'y conserva lo elegido (2 h 45 min)')
        error = p.locator('dialog[open] .hoja-error')
        bien &= comprobar(error.inner_text().startswith('No se ha podido guardar el registro') and error.is_visible(), f'y dice el error dentro de la hoja: «{error.inner_text()}»')
        bien &= comprobar(error.get_attribute('role') == 'alert', 'como alerta para lectores de pantalla')
        p.screenshot(path=str(CAPTURAS / '9_mas_sin_poder_guardar.png'))
        p.get_by_role('button', name='Más tiempo').click()
        bien &= comprobar(error.inner_text() == '' and not error.is_visible(), 'al cambiar el tiempo, el error se quita')
        p.get_by_role('button', name='Cancelar').click()
        bien &= comprobar(p.evaluate("localStorage.getItem('marea_entradas_v1')") is None, 'no se ha guardado nada (ni a medias)')

    # ---------- 10. Pantallas pequeñas y texto grande
    for ancho, alto, ts, nombre in [(320, 568, '1', 'pequena'), (390, 844, '1.3', 'muy_grande'), (360, 640, '1.3', 'media_muy_grande')]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            p = s.pagina()
            p.wait_for_selector('.hoy')
            p.evaluate(f"document.documentElement.style.setProperty('--ts','{ts}')")
            p.locator('.registrar').click()
            cortada = p.evaluate("(() => { const t = document.querySelector('.chip-habito .texto'); return t.scrollWidth > t.clientWidth; })()")
            bien &= comprobar(not cortada, f'{ancho}x{alto} a texto {ts}: la etiqueta «Alcohol · Observar» se ve entera')
            desborde = p.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth')
            bien &= comprobar(not desborde, f'{ancho}x{alto} a texto {ts}: sin desplazamiento horizontal')
            caja = p.locator('dialog.hoja').bounding_box()
            bien &= comprobar(caja['x'] >= 0 and caja['x'] + caja['width'] <= ancho + 0.5, f'{ancho}x{alto} a texto {ts}: la hoja cabe a lo ancho')
            botones = p.locator('dialog .animo').all()
            dentro = all(b.bounding_box()['x'] >= 0 and b.bounding_box()['x'] + b.bounding_box()['width'] <= ancho for b in botones)
            bien &= comprobar(dentro, f'{ancho}x{alto} a texto {ts}: los cuatro ánimos caben')
            p.screenshot(path=str(CAPTURAS / f'10_hoja_{nombre}.png'))
            p.locator('dialog .pildora', has_text='Omitir').click()
            p.screenshot(path=str(CAPTURAS / f'10_hoy_{nombre}.png'))
            # Atajos de retraso: dentro de la pantalla y sin cortar el texto
            atajos = p.locator('.retraso-atajos .atajo').all()
            dentro = all(0 <= a.bounding_box()['x'] and a.bounding_box()['x'] + a.bounding_box()['width'] <= ancho for a in atajos)
            bien &= comprobar(dentro, f'{ancho}x{alto} a texto {ts}: los seis atajos de retraso caben a lo ancho')
            cortados = p.evaluate("[...document.querySelectorAll('.atajo')].filter(b => b.scrollWidth > b.clientWidth).length")
            bien &= comprobar(cortados == 0, f'{ancho}x{alto} a texto {ts}: ningún atajo corta su texto')
            # «Más…» con el valor más largo (23 h 45 min)
            p.get_by_role('button', name='Más…, elegir cuánto hace').click()
            for _ in range(85):
                p.get_by_role('button', name='Más tiempo').click()
            valor = p.locator('dialog[open] .mas-valor')
            bien &= comprobar(valor.inner_text() == '23 h 45 min', f'{ancho}x{alto} a texto {ts}: valor más largo «{valor.inner_text()}»')
            una_linea = p.evaluate("(() => { const v = document.querySelector('dialog[open] .mas-valor'); const e = getComputedStyle(v); return v.getBoundingClientRect().height < parseFloat(e.lineHeight) * 1.5; })()")
            bien &= comprobar(una_linea, f'{ancho}x{alto} a texto {ts}: la cifra cabe en una línea')
            cabe = p.evaluate("(() => { const v = document.querySelector('dialog[open] .mas-valor'); return v.scrollWidth <= v.parentElement.clientWidth + 0.5; })()")
            bien &= comprobar(cabe, f'{ancho}x{alto} a texto {ts}: la cifra no se sale de su hueco')
            for nombre_boton in ['Menos tiempo', 'Más tiempo']:
                caja = p.get_by_role('button', name=nombre_boton).bounding_box()
                bien &= comprobar(caja['width'] >= 56 and caja['height'] >= 56 and caja['x'] >= 0 and caja['x'] + caja['width'] <= ancho, f'{ancho}x{alto} a texto {ts}: «{nombre_boton}» mide {caja["width"]:.0f}x{caja["height"]:.0f} y cabe')
            caja = p.locator('dialog.hoja[open]').bounding_box()
            bien &= comprobar(caja['x'] >= 0 and caja['x'] + caja['width'] <= ancho + 0.5 and caja['y'] >= 0, f'{ancho}x{alto} a texto {ts}: la hoja «¿Hace cuánto?» cabe en la pantalla')
            bien &= comprobar(not p.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth'), f'{ancho}x{alto} a texto {ts}: sin desplazamiento horizontal con «¿Hace cuánto?» abierta')
            p.screenshot(path=str(CAPTURAS / f'10_mas_{nombre}.png'))
            p.get_by_role('button', name='Cancelar').click()

print('\nRESULTADO:', 'todo bien' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
