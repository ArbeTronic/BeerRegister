"""Prueba del fondo de ambiente en Hoy (Yo → Mi pantalla → «Ambiente del fondo»), en un Chrome real con pantalla de móvil:
  1. «Neutro» (de serie) deja el fondo como está con cualquier dato; «Refleja» y «Acompaña» lo tiñen según las últimas semanas del propio usuario
     (los seis colores de la maqueta) y, sin con qué comparar (sin registros, con menos de 4 semanas anteriores o con un ajuste que no existe), lo dejan neutro.
  2. El color es el de toda la pantalla de Hoy, incluido el degradado de debajo de «Registrar ahora»; las demás pantallas y el cuerpo de la página siguen neutros.
  3. Se actualiza en el momento: al registrar, al cambiar el ambiente en Yo y al volver a Hoy.
  4. El texto de Hoy se lee sobre los cuatro fondos teñidos (contraste de al menos 4,5 a 1 con el fondo que tiene debajo).
Datos inventados y hora controlada: sábado 28 de noviembre de 2026, 21:30 en Madrid (la hora de la página está parada y solo avanza si la prueba la mueve).
Uso: python3 tools/probar_hoy_ambiente.py [carpeta_para_capturas]
Esto NO es un Android real: cómo se ve el color en una pantalla de verdad y con el brillo del móvil hay que mirarlo en el móvil."""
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


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_hoy_ambiente')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
AHORA = datetime.datetime(2026, 11, 28, 21, 30, tzinfo=MADRID)  # sábado
UN_SEGUNDO = datetime.timedelta(seconds=1)


def registro(ts, habito='alcohol'):
    return {'id': f'ej{ts}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


def semana(k, cuantos, habito='alcohol'):
    """`cuantos` registros dentro de la ventana k de «Todo» en Espejo (los 7 días que acaban hoy para k = 0, hace 7 días para k = 1…): el primero, a las 08:00 de su primer
    día, y los demás cada hora a partir de ahí. Con AHORA = sábado 28 de noviembre, la ventana k empieza el domingo 22 de noviembre menos 7 días por k."""
    primero = datetime.datetime(2026, 11, 22, 8, tzinfo=MADRID) - datetime.timedelta(days=7 * k)
    return [registro(int((primero + datetime.timedelta(hours=i)).timestamp() * 1000), habito) for i in range(cuantos)]


def con_semanas(cuentas, habito='alcohol'):
    """Registros de las semanas dadas, de la más antigua a la más reciente (la última es k = 0)."""
    return [r for i, c in enumerate(cuentas) for r in semana(len(cuentas) - 1 - i, c, habito)]


# Base [5, 6, 7, 8, 5, 6, 7, 8] → ordenada 5 5 6 6 7 7 8 8: el percentil 25 cae en 5,75 y el 75, en 7,25.
# Lo reciente es la media de las 4 últimas semanas: 8 → peor (más que 7,25), 6,5 → estable (dentro) y 5 → mejor (menos que 5,75).
BASE = [5, 6, 7, 8, 5, 6, 7, 8]
DATOS = {
    'peor': con_semanas(BASE + [8, 8, 8, 8]),
    'estable': con_semanas(BASE + [6, 7, 6, 7]),
    'mejor': con_semanas(BASE + [5, 5, 5, 5]),
}
# En el borde: las últimas cuatro semanas dan 7 (estable, dentro de hasta 7,25). Con dos registros más hoy: (7 + 7 + 7 + 9) / 4 = 7,5 → peor.
AL_BORDE = con_semanas(BASE + [7, 7, 7, 7])
SIETE_SEMANAS = con_semanas([6, 6, 6, 6, 6, 6, 6])  # la base tiene solo tres semanas: no hay con qué comparar

NEUTRO = 'rgb(247, 242, 233)'
COLORES = {  # los de la maqueta
    ('refleja', 'peor'): 'rgb(248, 231, 221)',     # #F8E7DD
    ('refleja', 'estable'): NEUTRO,
    ('refleja', 'mejor'): 'rgb(229, 240, 231)',    # #E5F0E7
    ('acompana', 'peor'): 'rgb(226, 237, 241)',    # #E2EDF1
    ('acompana', 'estable'): NEUTRO,
    ('acompana', 'mejor'): 'rgb(255, 240, 210)',   # #FFF0D2
}


def sembrar(entradas=None, ajustes=None):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    js += "}\n"
    return js


def ajustes(ambiente, **otros):
    return {'habito': 'alcohol', 'intencion': 'observar', 'ambiente': ambiente, **otros}


# ---------- Ayudas
def abrir(s, ruta='/index.html#hoy', clase='hoy'):
    """Una página de la app. La hora está parada en AHORA + 1 s y solo avanza con p.clock.run_for."""
    utc = AHORA.astimezone(datetime.timezone.utc)
    p = s.contexto.new_page()
    p.clock.install(time=utc)
    p.clock.pause_at(utc + UN_SEGUNDO)
    p.goto(s.url_base + ruta)
    p.wait_for_selector('.' + clase)
    return p


def limpia(s, nombre):
    """Sin errores de consola ni de página y sin peticiones fuera del propio origen en toda la sesión."""
    ok = comprobar(s.errores == [], f'{nombre}: sin errores de consola ni de página {s.errores[:2]}')
    return comprobar(s.fuera_de_origen() == [], f'{nombre}: ninguna petición fuera de su propio origen {s.fuera_de_origen()[:2]}') and ok


def fondo(p):
    """(el fondo de Hoy, el del degradado de debajo de «Registrar ahora», lo que lleva puesto en línea --fondo)."""
    return p.evaluate("""(() => {
      const h = document.querySelector('.hoy');
      return [getComputedStyle(h).backgroundColor, getComputedStyle(document.querySelector('.registrar-zona'), '::before').backgroundColor, h.style.getPropertyValue('--fondo')];
    })()""")


def del_resto(p):
    """El fondo del cuerpo de la página y el que se ve de verdad en la pantalla que hay dentro de #pantalla (el suyo, o el del cuerpo si ella no pinta ninguno)."""
    return p.evaluate("""(() => {
      let visto = null;
      for (let n = document.querySelector('#pantalla > *'); n && !visto; n = n.parentElement) {
        const c = getComputedStyle(n).backgroundColor;
        if (c !== 'rgba(0, 0, 0, 0)') visto = c;
      }
      return [getComputedStyle(document.body).backgroundColor, visto];
    })()""")


def ir_a(p, pestana):
    """Toca una pestaña de la barra de abajo."""
    p.locator(f'button[data-id="{pestana}"]').click()
    p.wait_for_selector('.' + pestana)


def pulsar_ambiente(p, nombre):
    g = p.get_by_role('group', name='Ambiente del fondo', exact=True)
    g.get_by_role('button', name=nombre, exact=True).click()


CONTRASTE = """(() => {
  const lum = (c) => {
    const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const partes = (css) => (css.match(/[\\d.]+/g) || []).map(Number);
  const fondoReal = (e) => {
    for (let n = e; n; n = n.parentElement) {
      const c = partes(getComputedStyle(n).backgroundColor);
      if (c.length >= 3 && (c.length === 3 || c[3] > 0.99)) return c.slice(0, 3);
    }
    return partes(getComputedStyle(document.body).backgroundColor).slice(0, 3);
  };
  const malos = [];
  let miradas = 0;
  document.querySelectorAll('.hoy *').forEach((e) => {
    const propio = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!propio) return;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const estilo = getComputedStyle(e);
    if (estilo.visibility === 'hidden' || e.closest('[hidden]')) return;
    const color = partes(e instanceof SVGElement ? estilo.fill : estilo.color);
    if (color.length < 3) return;
    const a = lum(color.slice(0, 3)), b = lum(fondoReal(e));
    const razon = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    miradas++;
    if (razon < 4.5) malos.push([e.className || e.tagName, e.textContent.trim().slice(0, 30), Math.round(razon * 100) / 100]);
  });
  return { miradas, malos };
})()"""


with servidor() as base:
    # ======================================================================
    # 1. Los tres ambientes con cada estado de los datos
    # ======================================================================
    for ambiente in ['neutro', 'refleja', 'acompana']:
        for estado in ['peor', 'estable', 'mejor']:
            with navegador(base) as s:
                s.contexto.add_init_script(sembrar(entradas=DATOS[estado], ajustes=ajustes(ambiente)))
                p = abrir(s)
                esperado = NEUTRO if ambiente == 'neutro' else COLORES[(ambiente, estado)]
                f = fondo(p)
                bien &= comprobar(f[0] == esperado, f'{ambiente} con tus datos «{estado}»: el fondo de Hoy es {esperado} · {f[0]}')
                bien &= comprobar(f[1] == esperado, f'{ambiente} con tus datos «{estado}»: el degradado de debajo de «Registrar ahora» es el mismo · {f[1]}')
                bien &= comprobar((f[2] == '') == (ambiente == 'neutro'), f'{ambiente}: «Neutro» no pone nada en línea y los otros dos sí · «{f[2]}»')
                bien &= comprobar(del_resto(p) == [NEUTRO, esperado], f'el cuerpo de la página sigue neutro y Hoy lleva el color · {del_resto(p)}')
                if estado != 'estable' and ambiente != 'neutro':
                    p.screenshot(path=str(CAPTURAS / f'1_{ambiente}_{estado}.png'))
                bien &= limpia(s, f'{ambiente} · {estado}')

    # Sin con qué comparar, o con un ajuste que no existe: neutro.
    for nombre, datos, ajuste in [
        ('sin registros', None, ajustes('refleja')),
        ('con siete semanas iguales (la base tiene solo tres)', SIETE_SEMANAS, ajustes('acompana')),
        ('con un ambiente que no existe', DATOS['peor'], ajustes('rara')),
        ('con ajustes de serie (sin la clave «ambiente»)', DATOS['peor'], {'habito': 'alcohol', 'intencion': 'observar'}),
    ]:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(entradas=datos, ajustes=ajuste))
            p = abrir(s)
            f = fondo(p)
            bien &= comprobar(f[0] == NEUTRO and f[1] == NEUTRO, f'{nombre}: el fondo es el neutro · {f[:2]}')
            bien &= limpia(s, nombre)

    # Con tabaco activo se miran los datos del tabaco, no los del alcohol.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=DATOS['peor'], ajustes=ajustes('refleja', habito='tabaco')))
        p = abrir(s)
        bien &= comprobar(fondo(p)[0] == NEUTRO, f'con Tabaco activo y todos los datos en Alcohol, no hay con qué comparar: neutro · {fondo(p)[0]}')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=con_semanas(BASE + [8, 8, 8, 8], 'tabaco') + DATOS['mejor'], ajustes=ajustes('refleja', habito='tabaco')))
        p = abrir(s)
        bien &= comprobar(fondo(p)[0] == COLORES[('refleja', 'peor')], f'con Tabaco activo se miran sus datos («peor») y no los del alcohol («mejor») · {fondo(p)[0]}')
        bien &= limpia(s, 'Tabaco')

    # Lo estimado cuenta, como en Espejo: un «No recuerdo cuánto» el martes (de 19:00 a 23:00) se estima con tus martes anteriores (3 registros, de 20 a 22 h).
    # Las semanas valen 5 6 7 8 5 6 7 8 | 6 7 6 y la última tiene solo 2 registros del domingo: sin el hueco, lo reciente es (6 + 7 + 6 + 2) / 4 = 5,25, por debajo de 5,75 → «mejor»;
    # con él suma sus 3 estimados en la última semana y lo reciente es 5,25 + 3 / 4 = 6 → «estable».
    HUECO = {'id': 'h1', 'tipo': 'hueco', 'habito': 'alcohol', 'ts': int(AHORA.timestamp() * 1000), 'cantidad': None,
             'desde': int(datetime.datetime(2026, 11, 24, 19, tzinfo=MADRID).timestamp() * 1000), 'hasta': int(datetime.datetime(2026, 11, 24, 23, tzinfo=MADRID).timestamp() * 1000)}
    DATOS_HUECO = con_semanas([2, 3, 4, 5, 2, 3, 4, 5, 3, 4, 3, 2])  # los registros del domingo de cada semana
    for k in range(1, 12):  # y tres el martes (de 20 a 22 h) en todas menos en la última
        primero = datetime.datetime(2026, 11, 24, 20, tzinfo=MADRID) - datetime.timedelta(days=7 * k)
        DATOS_HUECO += [registro(int((primero + datetime.timedelta(hours=i)).timestamp() * 1000) + 1) for i in range(3)]
    for nombre, extra, esperado in [('sin el hueco', [], 'mejor'), ('con el hueco «No recuerdo cuánto» estimado', [HUECO], 'estable')]:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(entradas=DATOS_HUECO + extra, ajustes=ajustes('refleja')))
            p = abrir(s)
            bien &= comprobar(fondo(p)[0] == COLORES[('refleja', esperado)], f'{nombre}: lo reciente da «{esperado}» y el fondo es {COLORES[("refleja", esperado)]} · {fondo(p)[0]}')
            bien &= limpia(s, nombre)

    # ======================================================================
    # 2. Solo en Hoy: las demás pantallas siguen neutras
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=DATOS['peor'], ajustes=ajustes('refleja')))
        p = abrir(s)
        bien &= comprobar(fondo(p)[0] == COLORES[('refleja', 'peor')], 'Hoy lleva el tono cálido')
        for pestana in ['espejo', 'rumbo', 'apoyo', 'yo']:
            ir_a(p, pestana)
            bien &= comprobar(del_resto(p) == [NEUTRO, NEUTRO], f'{pestana}: el fondo es el neutro de siempre · {del_resto(p)}')
        ir_a(p, 'hoy')
        bien &= comprobar(fondo(p)[0] == COLORES[('refleja', 'peor')], 'y al volver a Hoy, el tono sigue ahí al instante')
        bien &= limpia(s, 'Solo en Hoy')

    # ======================================================================
    # 3. Se actualiza en el momento
    # ======================================================================
    # 3a. Al registrar: dos registros más cambian lo reciente y el fondo pasa de neutro a cálido.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=AL_BORDE, ajustes=ajustes('refleja')))
        p = abrir(s)
        bien &= comprobar(fondo(p)[0] == NEUTRO, f'Al borde del rango habitual, el fondo es neutro · {fondo(p)[0]}')
        for n in (1, 2):
            p.locator('.registrar').click()
            p.wait_for_selector('dialog.hoja[open][aria-label="Registro guardado"]')
            p.keyboard.press('Escape')
            p.wait_for_selector('dialog.hoja[open]', state='detached')
            esperado = NEUTRO if n == 1 else COLORES[('refleja', 'peor')]
            bien &= comprobar(fondo(p)[0] == esperado, f'Registro {n}: el fondo {"sigue neutro" if n == 1 else "pasa a cálido en el momento"} · {fondo(p)[0]}')
        bien &= limpia(s, 'registrar')

    # 3b. Al cambiar el ambiente en Yo y volver a Hoy.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=DATOS['mejor'], ajustes=ajustes('neutro')))
        p = abrir(s)
        bien &= comprobar(fondo(p)[0] == NEUTRO, 'Con Neutro, el fondo es el de siempre')
        ir_a(p, 'yo')
        pulsar_ambiente(p, 'Acompaña')
        ir_a(p, 'hoy')
        bien &= comprobar(fondo(p)[0] == COLORES[('acompana', 'mejor')], f'Acompaña con tus datos «mejor»: la luz cálida al volver a Hoy · {fondo(p)[0]}')
        ir_a(p, 'yo')
        pulsar_ambiente(p, 'Refleja')
        ir_a(p, 'hoy')
        bien &= comprobar(fondo(p)[0] == COLORES[('refleja', 'mejor')], f'Refleja con tus datos «mejor»: el verde apagado · {fondo(p)[0]}')
        ir_a(p, 'yo')
        pulsar_ambiente(p, 'Neutro')
        ir_a(p, 'hoy')
        f = fondo(p)
        bien &= comprobar(f[0] == NEUTRO and f[2] == '', f'y al volver a Neutro, el fondo vuelve al de siempre sin dejar nada puesto · {f}')
        p.reload()
        p.wait_for_selector('.hoy')
        bien &= comprobar(fondo(p)[0] == NEUTRO, 'tras recargar, sigue neutro')
        bien &= limpia(s, 'cambiar el ambiente')

    # 3d. Si lo guardado cambia con Hoy abierto (por ejemplo, desde otra pestaña de la app), el fondo lo sigue en el siguiente repaso, sin recargar.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=DATOS['peor'], ajustes=ajustes('refleja')))
        p = abrir(s)
        bien &= comprobar(fondo(p)[0] == COLORES[('refleja', 'peor')], 'Con Refleja y datos «peor», Hoy está teñido')
        for ambiente, esperado, en_linea in [('neutro', NEUTRO, False), ('acompana', COLORES[('acompana', 'peor')], True), ('rara', NEUTRO, False)]:
            p.evaluate("(a) => { const x = JSON.parse(localStorage.getItem('marea_ajustes_v1')); x.ambiente = a; localStorage.setItem('marea_ajustes_v1', JSON.stringify(x)); }", ambiente)
            p.clock.run_for(60000)
            f = fondo(p)
            bien &= comprobar(f[0] == esperado and f[1] == esperado and (f[2] != '') == en_linea, f'con «{ambiente}» guardado y Hoy abierto, el siguiente repaso lo sigue · {f}')
        bien &= limpia(s, 'ajuste cambiado con Hoy abierto')

    # 3c. Con la hora: lo reciente se calcula con la hora de ahora, no con la del primer pintado.
    #     Con los datos «estable» (semanas 5 6 7 8 5 6 7 8 | 6 7 6 7), siete días después sin registrar nada la serie queda 6 7 8 5 6 7 8 6 | 7 6 7 0:
    #     la base va de 5 a 7,25 en los percentiles 25 y 75 (6 y 7,25) y lo reciente es (7 + 6 + 7 + 0) / 4 = 5, por debajo del rango: «mejor».
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=DATOS['estable'], ajustes=ajustes('refleja')))
        p = abrir(s)
        bien &= comprobar(fondo(p)[0] == NEUTRO, 'Con los datos «estable», el fondo es el neutro')
        p.clock.fast_forward(7 * 24 * 3600 * 1000)
        p.wait_for_timeout(200)
        bien &= comprobar(fondo(p)[0] == COLORES[('refleja', 'mejor')], f'siete días después sin registrar nada, lo reciente cae por debajo de tu rango y el fondo se pone «mejor» sin tocar nada · {fondo(p)[0]}')
        bien &= limpia(s, 'con el paso de los días')

    # ======================================================================
    # 4. El texto de Hoy se lee sobre cada fondo teñido
    # ======================================================================
    for ambiente, estado in [('refleja', 'peor'), ('refleja', 'mejor'), ('acompana', 'peor'), ('acompana', 'mejor')]:
        for ancho, alto in [(390, 844), (320, 568)]:
            with navegador(base, ancho, alto) as s:
                s.contexto.add_init_script(sembrar(entradas=DATOS[estado], ajustes=ajustes(ambiente)))
                p = abrir(s)
                r = p.evaluate(CONTRASTE)
                bien &= comprobar(r['miradas'] >= 8 and r['malos'] == [], f'{ancho}×{alto}, {ambiente} · {estado}: los {r["miradas"]} textos de Hoy se leen con contraste de 4,5 o más · {r["malos"]}')
                if ancho == 320:
                    p.screenshot(path=str(CAPTURAS / f'4_{ambiente}_{estado}_320.png'))

print('\nRESULTADO:', 'TODO BIEN' if bien else 'HAY FALLOS')
sys.exit(0 if bien else 1)
