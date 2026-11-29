"""Prueba del armazón: las cinco pestañas, sus iconos, el tamaño de texto y que no haya peticiones fuera de su origen.
Uso: python3 tools/probar_armazon.py [carpeta_para_capturas]"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from navegador import comprobar, navegador, servidor  # noqa: E402

CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_armazon')
CAPTURAS.mkdir(parents=True, exist_ok=True)
NOMBRES = ['Hoy', 'Espejo', 'Rumbo', 'Apoyo', 'Yo']
bien = True

with servidor() as base, navegador(base) as s:
    p = s.pagina()
    p.wait_for_selector('#pestanas button')

    botones = p.locator('#pestanas button')
    pestana = lambda nombre: p.locator(f'#pestanas button[data-id="{nombre.lower()}"]')
    bien &= comprobar(botones.count() == 5, 'hay cinco pestañas')
    bien &= comprobar([t.strip() for t in botones.all_inner_texts()] == NOMBRES, f'con los nombres {NOMBRES}')
    bien &= comprobar(p.locator('#pestanas button svg').count() == 5, 'cada pestaña lleva su icono')
    bien &= comprobar(p.locator('#pestanas button[aria-current="page"]').inner_text().strip() == 'Hoy', 'al abrir está activa «Hoy»')

    for nombre in NOMBRES:
        pestana(nombre).click()
        bien &= comprobar(p.locator('#pestanas button[aria-current="page"]').inner_text().strip() == nombre, f'al tocar «{nombre}» queda activa')
        if nombre == 'Hoy':
            bien &= comprobar(p.locator('#pantalla .hoy').count() == 1, '«Hoy» enseña su pantalla')
        else:
            bien &= comprobar(p.locator('#pantalla h1').inner_text() == nombre, f'«{nombre}» enseña su título (pendiente de construir)')
        bien &= comprobar(p.evaluate('location.hash') == '#' + nombre.lower(), f'la dirección pasa a #{nombre.lower()}')
    p.wait_for_function("document.getElementById('estado') && document.getElementById('estado').textContent.includes('caché')")  # se rellena después, cuando el navegador contesta
    estado = p.locator('#estado').inner_text()
    bien &= comprobar(estado.startswith('Marea 0.'), f'Yo enseña la versión: «{estado}»')

    # El tamaño de texto cambia en toda la app con una sola variable
    pestana('Hoy').click()
    tam = lambda: p.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)")
    normal = tam()
    p.evaluate("document.documentElement.style.setProperty('--ts','1.3')")
    grande = tam()
    bien &= comprobar(abs(grande / normal - 1.3) < 0.01, f'--ts 1,3 agranda el texto un 30 % ({normal:.0f} px → {grande:.1f} px)')
    p.screenshot(path=str(CAPTURAS / 'armazon_muy_grande.png'))
    p.evaluate("document.documentElement.style.setProperty('--ts','1')")
    pestana('Yo').click()
    p.screenshot(path=str(CAPTURAS / 'armazon_yo.png'))

    # La barra de pestañas no se sale de la pantalla ni se solapa con nada con el texto grande
    p.evaluate("document.documentElement.style.setProperty('--ts','1.3')")
    caja = p.locator('#pestanas').bounding_box()
    bien &= comprobar(caja['y'] + caja['height'] <= 844 + 0.5, 'con texto muy grande, la barra sigue dentro de la pantalla')
    anchos = [b.bounding_box()['width'] for b in botones.all()]
    bien &= comprobar(all(a > 60 for a in anchos), f'y los cinco botones siguen siendo tocables (anchos {[round(a) for a in anchos]})')

    bien &= comprobar(not s.errores, f'sin errores ni avisos en la consola {s.errores or ""}')
    bien &= comprobar(not s.fuera_de_origen(), f'ninguna petición fuera de su origen {s.fuera_de_origen() or ""}')

print('\nRESULTADO:', 'todo bien' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
