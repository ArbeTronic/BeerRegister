"""Prueba de la pantalla Espejo en un Chrome real con pantalla de móvil: la tarjeta «Reuniendo datos», los cuatro periodos (Hoy, Semana, Mes
y Todo) con las cifras, los textos, las capas y la leyenda, el selector, y las medidas en pantallas de 320 a 390 px de ancho (también con el
texto de la propia app a «Muy grande»). Datos inventados y hora controlada: miércoles 25 de noviembre de 2026, 21:30 en Madrid.
Uso: python3 tools/probar_espejo.py [carpeta_para_capturas]"""
import datetime
import json
import os
import pathlib
import re
import sys
from zoneinfo import ZoneInfo

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from navegador import comprobar as _comprobar, navegador, servidor  # noqa: E402

PARAR_AL_FALLAR = bool(os.environ.get('PARAR_AL_FALLAR'))


def comprobar(condicion, texto):
    ok = _comprobar(condicion, texto)
    if PARAR_AL_FALLAR and not ok:
        print('\nRESULTADO: HAY FALLOS (parado en el primero)')
        raise SystemExit(1)
    return ok


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_espejo')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
AHORA = datetime.datetime(2026, 11, 25, 21, 30, tzinfo=MADRID)  # miércoles
AHORA_UTC = AHORA.astimezone(datetime.timezone.utc)
UN_SEGUNDO = datetime.timedelta(seconds=1)


def ms(a, m, d, h=0, mi=0):
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


# ---------- Datos inventados (cuentas a mano de lo que debe pintar cada periodo, más abajo)
# Del domingo 4 de octubre al martes 24 de noviembre (52 días): un registro a las 13:30 cada día; viernes y sábados, otros dos (20:15 y 21:45);
# y en cinco miércoles, unos registros por la tarde (para que la app pueda estimar el hueco de hoy). Hoy (miércoles 25): 13:30 y 18:40.
MIERCOLES = {(11, 18): [(20, 0), (21, 0)], (11, 11): [(20, 0), (20, 30), (21, 0)], (11, 4): [(20, 0), (21, 0)], (10, 28): [(20, 0)], (10, 21): [(20, 0), (21, 0)]}


def registro(ts, habito='alcohol'):
    return {'id': f'ej{ts}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


def historial():
    r = []
    d = datetime.date(2026, 10, 4)
    while d <= datetime.date(2026, 11, 24):
        r.append(registro(ms(d.year, d.month, d.day, 13, 30)))
        if d.weekday() in (4, 5):  # viernes y sábado
            r += [registro(ms(d.year, d.month, d.day, 20, 15)), registro(ms(d.year, d.month, d.day, 21, 45))]
        for h, mi in MIERCOLES.get((d.month, d.day), []):
            r.append(registro(ms(d.year, d.month, d.day, h, mi)))
        d += datetime.timedelta(days=1)
    r += [registro(ms(2026, 11, 25, 13, 30)), registro(ms(2026, 11, 25, 18, 40))]
    return r


def marcar(id_, tipo, desde, hasta, cantidad):
    return {'id': id_, 'tipo': tipo, 'habito': 'alcohol', 'ts': ms(2026, 11, 25, 21, 29), 'desde': desde, 'hasta': hasta, 'cantidad': cantidad}


PERIODOS = [
    marcar('pe1', 'periodo', ms(2026, 11, 20), ms(2026, 11, 22), 6),            # tu estimación: 2 días, 6 bebidas (3 por día)
    marcar('pe2', 'periodo', ms(2026, 10, 8), ms(2026, 10, 18), 20),            # tu estimación: 10 días, 20 bebidas (14 por semana)
    marcar('hu1', 'hueco', ms(2026, 11, 25, 19, 30), ms(2026, 11, 25, 21, 30), None),  # hoy: la app lo estima con los cinco miércoles: ≈2 (1–3)
    marcar('hu2', 'hueco', ms(2026, 11, 22, 3, 0), ms(2026, 11, 22, 5, 0), None),      # domingo de madrugada: sin registros a esa hora, sin estimar
]
NOTA_HUECO = 'Círculo hueco violeta: lo que estima la app donde faltan registros (el rango, en la barra).'


def sembrar(entradas=None, ajustes=None):
    js = "if (location.protocol === 'http:') {\n"
    if entradas is not None:
        js += f"  if (localStorage.getItem('marea_entradas_v1') === null) localStorage.setItem('marea_entradas_v1', {json.dumps(json.dumps(entradas))});\n"
    if ajustes is not None:
        js += f"  if (localStorage.getItem('marea_ajustes_v1') === null) localStorage.setItem('marea_ajustes_v1', {json.dumps(json.dumps(ajustes))});\n"
    return js + "}\n"


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


def abrir(s, ruta='/index.html#espejo'):
    """Con la hora parada en AHORA + 1 s (solo avanza con p.clock.run_for)."""
    p = s.contexto.new_page()
    p.clock.install(time=AHORA_UTC)
    p.clock.pause_at(AHORA_UTC + UN_SEGUNDO)
    p.goto(s.url_base + ruta)
    p.wait_for_selector('.espejo')
    return p


def elegir(p, nombre):
    p.locator('.periodos button', has_text=re.compile(f'^{nombre}$')).click()
    p.wait_for_function("(n) => document.querySelector('.periodos button[aria-pressed=\"true\"]').textContent === n", arg=nombre)


def leer(p):
    """Todo lo que dice la tarjeta del periodo elegido."""
    return p.evaluate(r"""() => {
      const t = (s) => { const e = document.querySelector(s); return e && !e.hidden ? e.textContent.replace(/[\s ]+/g, ' ').trim() : null; };
      const capas = {};
      for (const c of ['g-rejilla', 'g-zona', 'g-banda', 'g-banda-linea', 'g-media', 'g-ahora', 'g-app-rango', 'g-app-tallo', 'g-linea', 'g-puntos', 'g-app-circulo']) capas[c] = document.querySelectorAll('.grafica .' + c).length;
      return {
        titulo: t('.espejo-titulo'), etiqueta: t('.lectura-etiqueta'), cifra: t('.lectura-grande'), unidad: t('.lectura-unidad'),
        delta: t('.lectura-delta'), registradas: t('.lectura-partes span:first-child'), estimadas: t('.lectura-partes .app'),
        sinEstimar: t('.lectura-sin-estimar'), sub: t('.lectura-sub'),
        leyenda: [...document.querySelectorAll('.leyenda-item')].map((e) => e.textContent.trim()),
        ejeX: [...document.querySelectorAll('.g-xl')].map((e) => e.textContent.trim()),
        ejeY: [...document.querySelectorAll('.g-yl')].map((e) => e.textContent.trim()),
        capas, ultimo: document.querySelectorAll('.g-ultimo').length,
        aria: document.querySelector('.grafica').getAttribute('aria-label'),
        pulsado: document.querySelector('.periodos button[aria-pressed="true"]').textContent,
        pulsados: document.querySelectorAll('.periodos button[aria-pressed="true"]').length,
      };
    }""")


def puntos_de(p, clase):
    """Cuántos subtrazos tiene una capa de la gráfica (cada «M» es uno)."""
    d = p.locator(f'.grafica .{clase}')
    return (d.first.get_attribute('d') or '').count('M') if d.count() else 0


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

MEDIDAS = r"""() => {
  const caja = (e) => e.getBoundingClientRect();
  const tarjeta = caja(document.querySelector('.espejo-tarjeta'));
  const todas = [...document.querySelectorAll('.g-xl')];
  const etiquetas = todas.filter((e) => !e.hidden).map(caja);
  let solapan = 0;
  for (let i = 1; i < etiquetas.length; i++) if (etiquetas[i].left < etiquetas[i - 1].right - 0.5) solapan += 1;
  const botones = [...document.querySelectorAll('.periodos button')];
  const cortados = botones.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent);
  const yl = [...document.querySelectorAll('.g-yl')].map(caja);
  const g = caja(document.querySelector('.grafica'));
  const sale = (c) => c.left < tarjeta.left - 0.5 || c.right > tarjeta.right + 0.5;
  const pantalla = document.getElementById('pantalla');
  return {
    horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth || pantalla.scrollWidth > pantalla.clientWidth,
    tarjetaAncho: tarjeta.width, graficaAncho: g.width, graficaAlto: g.height,
    nEtiquetas: etiquetas.length, nTodas: todas.length, ultimaVisible: !todas[todas.length - 1].hidden, solapan, etiquetasFuera: etiquetas.filter(sale).length, yFuera: yl.filter(sale).length,
    cortados, filasDeBotones: new Set(botones.map((b) => Math.round(caja(b).top))).size,
    // la última etiqueta del eje no debe pisar la leyenda de debajo
    ejeXBajo: etiquetas.length ? Math.max(...etiquetas.map((c) => c.bottom)) : 0,
    leyendaArriba: document.querySelector('.leyenda') ? caja(document.querySelector('.leyenda')).top : 0,
  };
}"""

with servidor() as base:
    # ---------- 1. Sin datos: «Reuniendo datos»
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(None))
        p = abrir(s)
        bien &= comprobar(p.locator('.reuniendo').is_visible() and p.locator('.espejo-tarjeta').is_hidden(), 'sin datos se ve «Reuniendo datos» y no la tarjeta del periodo')
        bien &= comprobar(limpio(p.locator('.espejo-sub').inner_text()) == 'Aquí aparecerá lo que dicen tus datos.', 'con la frase de «sin datos» bajo el título')
        textos = [limpio(x) for x in p.locator('.reuniendo').locator('p, li, .reuniendo-sobre').all_text_contents()]
        bien &= comprobar(textos == ['Reuniendo datos', 'Tu primer reflejo aparece tras unos días de registros.', 'Mientras tanto, solo hace falta registrar. Aquí verás:',
                                      'Tu ritmo por día, semana y mes', 'Las horas y los días en que más registras', 'La diferencia entre lo que recuerdas y lo que anotaste'],
                          'y dice lo de la maqueta, sin el «Guiño» (ese irá aparte y apagable)')
        bien &= comprobar(limpio(p.locator('h1').inner_text()) == 'Espejo', 'el título de la pantalla es «Espejo»')
        p.screenshot(path=str(CAPTURAS / '0_reuniendo.png'))

    # ---------- 2. Con datos: los cuatro periodos
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(historial() + PERIODOS))
        p = abrir(s)
        bien &= comprobar(p.locator('.reuniendo').is_hidden() and p.locator('.espejo-tarjeta').is_visible(), 'con datos se ve la tarjeta del periodo y no «Reuniendo datos»')
        bien &= comprobar(limpio(p.locator('.espejo-sub').inner_text()) == 'Tus datos, sin metas.', 'la frase de la intención «Observar»')
        l = leer(p)
        bien &= comprobar([b.strip() for b in p.locator('.periodos button').all_text_contents()] == ['Hoy', 'Semana', 'Mes', 'Todo'], 'el selector tiene Hoy, Semana, Mes y Todo, en ese orden')
        bien &= comprobar(p.locator('.periodos').get_attribute('role') == 'group' and p.locator('.periodos').get_attribute('aria-label') == 'Periodo', 'agrupado como «Periodo» para lectores de pantalla')

        # Semana (jue 19 – mié 25): registrado 12 (1+3+3+1+1+1+2) + ≈2 por la app (1–3) = 14. Media: 90 registros en 52 días = 1,7 por día, 12,1 por semana.
        bien &= comprobar(l['pulsado'] == 'Semana' and l['pulsados'] == 1, 'al abrir está elegida «Semana», y solo ella')
        bien &= comprobar(l['titulo'] == 'Bebidas por día · últimos 7 días' and l['etiqueta'] == 'Últimos 7 días', 'Semana: título y etiqueta')
        bien &= comprobar(l['cifra'] == '14' and l['unidad'] == 'bebidas', f'Semana: 14 bebidas (12 registradas + ≈2 estimadas) · sale {l["cifra"]} {l["unidad"]}')
        bien &= comprobar(l['delta'] == '+1,9 sobre tu media', f'Semana: «+1,9 sobre tu media» (14 frente a 12,1) · sale {l["delta"]}')
        bien &= comprobar(l['registradas'] == '12 registradas +' and l['estimadas'] == '≈2 estimadas por la app (1–3)', f'Semana: desglose «12 registradas + ≈2 estimadas por la app (1–3)» · sale {l["registradas"]} {l["estimadas"]}')
        bien &= comprobar(l['sinEstimar'] == 'Hay 1 hueco sin estimar; no suma a la cifra.', f'Semana: dice que hay 1 hueco sin estimar y que no suma · sale {l["sinEstimar"]}')
        bien &= comprobar(l['sub'] == 'Tu media: 1,7 por día (12,1 por semana). La franja gris es tu rango habitual. ' + NOTA_HUECO, f'Semana: texto de la media y del círculo violeta · sale {l["sub"]}')
        bien &= comprobar(l['leyenda'] == ['Registrado en el momento', 'Estimado por ti', 'Estimado por la app', 'Tu media', 'Tu rango habitual'], f'Semana: leyenda con las cinco capas que hay · sale {l["leyenda"]}')
        bien &= comprobar(l['ejeX'] == ['J', 'V', 'S', 'D', 'L', 'M', 'hoy'], f'Semana: eje horizontal J V S D L M hoy · sale {l["ejeX"]}')
        bien &= comprobar(l['ejeY'] == ['0', '1', '2', '3', '4', '5'], f'Semana: eje vertical de 0 a 5 · sale {l["ejeY"]}')
        c = l['capas']
        bien &= comprobar(all(c[k] == 1 for k in ['g-rejilla', 'g-zona', 'g-banda', 'g-banda-linea', 'g-media', 'g-app-rango', 'g-app-tallo', 'g-linea', 'g-puntos', 'g-app-circulo']) and c['g-ahora'] == 0 and l['ultimo'] == 1,
                          f'Semana: están todas las capas (línea, puntos, media, franja, banda tuya, círculo, barra y tallo de la app) y no la de «ahora» · {c}')
        bien &= comprobar(puntos_de(p, 'g-app-circulo') == 1 and puntos_de(p, 'g-banda') == 1, 'Semana: un solo círculo violeta (hoy) y una sola banda tuya (vie 20 y sáb 21)')
        bien &= comprobar(l['aria'] == 'Bebidas por día · últimos 7 días. Últimos 7 días: 14 bebidas. +1,9 sobre tu media. Incluye ≈2 estimadas por la app.', f'Semana: la gráfica se describe con palabras para lectores de pantalla · {l["aria"]}')
        p.screenshot(path=str(CAPTURAS / '1_semana.png'))

        # El foco se queda en el botón pulsado y el estado del botón cambia
        p.locator('.periodos button', has_text='Mes').click()
        p.wait_for_function("() => document.querySelector('.periodos button[aria-pressed=\"true\"]').textContent === 'Mes'")
        bien &= comprobar(p.evaluate("document.activeElement === document.querySelector('.periodos button[aria-pressed=\"true\"]')"), 'al cambiar de periodo el foco se queda en el botón pulsado')

        # Mes (27 oct – 25 nov): 55 registradas + ≈2 = 57; media 1,7 × 30 = 51,9.
        l = leer(p)
        bien &= comprobar(l['titulo'] == 'Bebidas por día · últimos 30 días' and l['etiqueta'] == 'Últimos 30 días', 'Mes: título y etiqueta')
        bien &= comprobar(l['cifra'] == '57' and l['delta'] == '+5,1 sobre tu media', f'Mes: 57 bebidas, «+5,1 sobre tu media» (frente a 51,9) · sale {l["cifra"]} / {l["delta"]}')
        bien &= comprobar(l['registradas'] == '55 registradas +' and l['estimadas'] == '≈2 estimadas por la app (1–3)', f'Mes: «55 registradas + ≈2 estimadas por la app (1–3)» · sale {l["registradas"]} {l["estimadas"]}')
        bien &= comprobar(l['sub'] == 'Tu media: 1,7 por día (51,9 en 30 días). La franja gris es tu rango habitual. ' + NOTA_HUECO, f'Mes: texto de la media · sale {l["sub"]}')
        bien &= comprobar(l['ejeX'] == ['27 oct', '1 nov', '6', '11', '16', '21', 'hoy'], f'Mes: eje horizontal con fechas · sale {l["ejeX"]}')
        bien &= comprobar(l['capas']['g-banda'] == 1 and l['sinEstimar'] == 'Hay 1 hueco sin estimar; no suma a la cifra.', 'Mes: la banda tuya del 20–21 de noviembre y el hueco sin estimar')
        p.screenshot(path=str(CAPTURAS / '2_mes.png'))

        # Todo: 12 semanas; completas, las 7 últimas (la primera semana que empieza el 8 oct). Base = 3 semanas (12, 13 y 11 = 12); recientes = 13, 14, 13 y 12 → 13 + 0,5 estimado.
        elegir(p, 'Todo')
        l = leer(p)
        bien &= comprobar(l['titulo'] == 'Bebidas por semana · últimas 12 semanas' and l['etiqueta'] == 'Últimas 4 semanas, por semana', 'Todo: título y etiqueta')
        bien &= comprobar(l['cifra'] == '13,5' and l['unidad'] == 'bebidas por semana' and l['delta'] == '+1,5 sobre tu media', f'Todo: 13,5 bebidas por semana, «+1,5 sobre tu media» · sale {l["cifra"]} {l["unidad"]} / {l["delta"]}')
        bien &= comprobar(l['registradas'] == '13 registradas +' and l['estimadas'] == '≈0,5 estimadas por la app (0,3–0,8)', f'Todo: «13 registradas + ≈0,5 estimadas por la app (0,3–0,8)» · sale {l["registradas"]} {l["estimadas"]}')
        bien &= comprobar(l['sub'] == 'Tu media sale de tus 3 semanas anteriores: 12 por semana. Cada punto son los 7 días que terminan en esa fecha. ' + NOTA_HUECO, f'Todo: texto de la media (con 3 semanas, no «8») · sale {l["sub"]}')
        bien &= comprobar(l['ejeX'] == ['16 sep', '30 sep', '14 oct', '28 oct', '11 nov', 'hoy'], f'Todo: eje horizontal con la fecha final de cada semana · sale {l["ejeX"]}')
        bien &= comprobar(l['leyenda'] == ['Registrado en el momento', 'Estimado por ti', 'Estimado por la app', 'Tu media', 'Tu rango habitual'], 'Todo: leyenda con las cinco capas (la banda tuya es de 10 días, cuenta)')
        bien &= comprobar(puntos_de(p, 'g-linea') == 1 and (p.locator('.grafica .g-linea').first.get_attribute('d') or '').count('L') == 6, 'Todo: la línea tiene 7 puntos (las semanas incompletas no se dibujan como ceros)')
        bien &= comprobar(l['sinEstimar'] == 'Hay 1 hueco sin estimar; no suma a la cifra.', 'Todo: el hueco sin estimar también se dice')
        p.screenshot(path=str(CAPTURAS / '3_todo.png'))

        # Hoy (21:30): registradas 2 (13:30 y 18:40) + ≈2 (1–3) = 4; media acumulada a las 21:30 = 1,56
        elegir(p, 'Hoy')
        l = leer(p)
        bien &= comprobar(l['titulo'] == 'Acumulado de hoy, hora a hora' and l['etiqueta'] == 'Hasta ahora · 21:30', f'Hoy: título y «Hasta ahora · 21:30» · sale {l["etiqueta"]}')
        bien &= comprobar(l['cifra'] == '4' and l['unidad'] == 'bebidas hoy' and l['delta'] == '+2,4 sobre tu media a esta hora', f'Hoy: 4 bebidas hoy, «+2,4 sobre tu media a esta hora» · sale {l["cifra"]} {l["unidad"]} / {l["delta"]}')
        bien &= comprobar(l['registradas'] == '2 registradas +' and l['estimadas'] == '≈2 estimadas por la app (1–3)', 'Hoy: «2 registradas + ≈2 estimadas por la app (1–3)»')
        bien &= comprobar(l['sub'] == 'Tu media a esta hora: 1,6. ' + NOTA_HUECO and l['sinEstimar'] is None, f'Hoy: «Tu media a esta hora: 1,6.» y sin avisos de huecos sin estimar · sale {l["sub"]}')
        bien &= comprobar(l['leyenda'] == ['Lo de hoy', 'Tu media a cada hora', 'Ahora', 'Estimado por la app'], f'Hoy: leyenda · sale {l["leyenda"]}')
        bien &= comprobar(l['ejeX'] == ['0', '4', '8', '12', '16', '20', '24'], 'Hoy: eje horizontal de horas')
        bien &= comprobar(l['capas']['g-ahora'] == 1 and l['capas']['g-zona'] == 0 and l['capas']['g-banda'] == 0 and l['capas']['g-app-circulo'] == 1, f'Hoy: línea de «ahora», círculo violeta del hueco, sin franja ni banda · {l["capas"]}')
        d = p.locator('.grafica .g-media').first.get_attribute('d')
        bien &= comprobar(d.count('M') + d.count('L') == 25, 'Hoy: tu media a cada hora tiene 25 puntos (de las 0 a las 24)')
        p.screenshot(path=str(CAPTURAS / '4_hoy.png'))

        # La elección se recuerda al cambiar de pestaña y volver
        elegir(p, 'Mes')
        p.locator('#pestanas button[data-id="hoy"]').click()
        p.wait_for_selector('.hoy')
        p.locator('#pestanas button[data-id="espejo"]').click()
        p.wait_for_selector('.espejo')
        bien &= comprobar(leer(p)['pulsado'] == 'Mes', 'al volver a Espejo sigue elegido el periodo que se dejó')

        # Contraste de los textos nuevos (AA: 4,5)
        for sel, nombre in [('.lectura-delta .texto', 'la diferencia con tu media'), ('.lectura-partes .app', 'lo estimado por la app'), ('.lectura-sub', 'el texto de la media'), ('.g-xl', 'los números del eje'), ('.leyenda-item', 'la leyenda'), ('.periodos button[aria-pressed="false"]', 'un botón de periodo sin elegir'), ('.periodos button[aria-pressed="true"]', 'el botón de periodo elegido')]:
            r = p.evaluate(CONTRASTE, sel)
            bien &= comprobar(r is not None and r >= 4.5, f'contraste de {nombre}: {r:.1f} (mínimo 4,5)' if r else f'contraste de {nombre}: no se pudo medir')

        bien &= comprobar(not s.errores, 'sin errores ni avisos en la consola' + (f' · {s.errores}' if s.errores else ''))
        bien &= comprobar(not s.fuera_de_origen(), 'ninguna petición fuera del propio origen' + (f' · {s.fuera_de_origen()}' if s.fuera_de_origen() else ''))

    # ---------- 3. Otra intención y otro hábito
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(historial() + PERIODOS, {'habito': 'alcohol', 'intencion': 'dejarlo'}))
        p = abrir(s)
        bien &= comprobar(limpio(p.locator('.espejo-sub').inner_text()) == 'Tus días y tu tendencia, sin contador a cero.', 'con la intención «Dejarlo», la frase cambia')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar([registro(e['ts'], 'tabaco') for e in historial()], {'habito': 'tabaco', 'intencion': 'observar'}))
        p = abrir(s)
        l = leer(p)
        bien &= comprobar(l['titulo'] == 'Cigarrillos por día · últimos 7 días' and l['unidad'] == 'cigarrillos', f'con tabaco, las unidades son cigarrillos · sale {l["titulo"]} / {l["unidad"]}')

    # ---------- 4. Medidas: ancho de pantalla y tamaño de texto, en cada periodo
    TAMANOS = [(320, 568, '1'), (360, 640, '1'), (390, 844, '1'), (320, 568, '1.3'), (360, 640, '1.3'), (390, 844, '1.3')]
    for ancho, alto, ts in TAMANOS:
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(historial() + PERIODOS))
            p = abrir(s)
            p.evaluate(f"document.documentElement.style.setProperty('--ts','{ts}')")
            for periodo in ['Hoy', 'Semana', 'Mes', 'Todo']:
                elegir(p, periodo)
                m = p.evaluate(MEDIDAS)
                lab = f'{ancho}x{alto} a texto {ts}, {periodo}'
                bien &= comprobar(not m['horizontal'], f'{lab}: sin desplazamiento horizontal')
                bien &= comprobar(m['solapan'] == 0 and m['ultimaVisible'] and m['nEtiquetas'] >= 3, f'{lab}: las fechas del eje no se pisan, queda la última y se ven {m["nEtiquetas"]} de {m["nTodas"]}')
                bien &= comprobar(m['etiquetasFuera'] == 0 and m['yFuera'] == 0, f'{lab}: los números de los ejes caben en la tarjeta')
                bien &= comprobar(not m['cortados'], f'{lab}: los botones de periodo no cortan su texto' + (f' · {m["cortados"]}' if m['cortados'] else ''))
                bien &= comprobar(m['ejeXBajo'] <= m['leyendaArriba'] + 0.5, f'{lab}: el eje horizontal no pisa la leyenda')
            elegir(p, 'Semana')
            p.screenshot(path=str(CAPTURAS / f'5_{ancho}x{alto}_texto_{ts}.png'))
            bien &= comprobar(not s.errores, f'{ancho}x{alto} a texto {ts}: sin errores en la consola')

print('\nRESULTADO: ' + ('TODO BIEN' if bien else 'HAY FALLOS'))
sys.exit(0 if bien else 1)
