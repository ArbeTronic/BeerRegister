"""Prueba de Hoy en un Chrome real con pantalla de móvil: «Registrar ahora», hoja de ánimo, deshacer y qué se guarda.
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

print('\nRESULTADO:', 'todo bien' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
