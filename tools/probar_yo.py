"""Prueba de la pantalla Yo en un Chrome real con pantalla de móvil: orden de las tarjetas y valores de serie, hoja «Cambiar de hábito», intención, tamaño del texto
(que se aplica a toda la app y se recuerda), ambiente del fondo (su descripción sale de los datos propios), guiños, chequeo de la mañana, comunidad (compartida con la hoja
de ayuda), personas de confianza, privacidad (modo discreto y su «Vista previa»), «Acerca de», fallo de guardado y tamaños de pantalla.
Datos inventados y hora controlada: sábado 28 de noviembre de 2026, 21:30 en Madrid (la hora de la página está parada y solo avanza si la prueba la mueve).
Todas las cuentas están hechas a mano (ver más abajo).
Uso: python3 tools/probar_yo.py [carpeta_para_capturas]
Esto NO es un Android real: la app instalada y el tamaño de letra del sistema hay que probarlos en el móvil."""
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


CAPTURAS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path('/tmp/capturas_yo')
CAPTURAS.mkdir(parents=True, exist_ok=True)
bien = True

MADRID = ZoneInfo('Europe/Madrid')
AHORA = datetime.datetime(2026, 11, 28, 21, 30, tzinfo=MADRID)  # sábado
AHORA_UTC = AHORA.astimezone(datetime.timezone.utc)
UN_SEGUNDO = datetime.timedelta(seconds=1)
MENSAJE_NO_GUARDADO = 'No se ha podido guardar el cambio. Revisa que el navegador deje a la app guardar datos.'
PISTA_COMUNIDAD = 'País: España. Se usa solo para enseñarte los recursos de tu zona en «Ayuda profesional». No usa la ubicación del móvil.'
TEXTO_LOCAL = 'Tus datos viven en este móvil: sin cuenta, sin nube y sin estadísticas de uso. La app no envía nada sobre ti; solo sale un mensaje si tú lo envías a una persona de confianza.'
TEXTO_SERVIDOR = 'Al abrirla, el móvil puede pedir al servidor que aloja la app las novedades de la propia app. Como en cualquier web, ese servidor ve la petición, pero no recibe tus datos.'
TEXTO_GUINO = 'Tus datos no tienen ni cuenta, ni nube, ni ganas de viajar: están muy a gusto en tu móvil.'
TEXTO_SIN_AVISOS = 'Sin avisos ni notificaciones: la app no te escribe por su cuenta. Lo que necesites te espera al abrirla.'
PISTA_DISCRETO = 'Oculta cifras y palabras tuyas hasta que las tocas. Solo afecta a lo que se ve dentro de la app: no cambia su nombre ni su icono en el móvil.'
PISTA_VISTA = {'apagado': 'Así se ve ahora. Enciéndelo y toca esta muestra.', 'oculto': 'Toca para ver un momento.', 'visto': 'Se vuelve a ocultar sola.'}


def registro(ts, habito='alcohol'):
    return {'id': f'ej{ts}', 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': 'exacta', 'animo': None}


def ms(a, m, d, h=0, mi=0):
    return int(datetime.datetime(a, m, d, h, mi, tzinfo=MADRID).timestamp() * 1000)


def semana(k, cuantos, habito='alcohol'):
    """`cuantos` registros dentro de la ventana k de «Todo» en Espejo (los 7 días que acaban hoy para k = 0, hace 7 días para k = 1…): el primero, a las 08:00 de su primer
    día, y los demás cada hora a partir de ahí. Con AHORA = sábado 28 de noviembre, la ventana k empieza el domingo 22 de noviembre menos 7 días por k."""
    primero = datetime.datetime(2026, 11, 22, 8, tzinfo=MADRID) - datetime.timedelta(days=7 * k)
    return [registro(int((primero + datetime.timedelta(hours=i)).timestamp() * 1000), habito) for i in range(cuantos)]


def con_semanas(cuentas, habito='alcohol'):
    """Registros de las semanas dadas, de la más antigua a la más reciente (la última es k = 0)."""
    return [r for i, c in enumerate(cuentas) for r in semana(len(cuentas) - 1 - i, c, habito)]


# Base [5, 6, 7, 8, 5, 6, 7, 8] → ordenada 5 5 6 6 7 7 8 8: el percentil 25 cae en la posición 1,75 (5 + 0,75 = 5,75) y el 75, en la 5,25 (7 + 0,25 = 7,25).
# Lo reciente es la media de las 4 últimas semanas: 8 → peor (más que 7,25), 6,5 → estable (dentro) y 5 → mejor (menos que 5,75).
BASE = [5, 6, 7, 8, 5, 6, 7, 8]
DATOS_PEOR = con_semanas(BASE + [8, 8, 8, 8])
DATOS_ESTABLE = con_semanas(BASE + [6, 7, 6, 7])
DATOS_MEJOR = con_semanas(BASE + [5, 5, 5, 5])

ANA = {'id': 'p1', 'nombre': 'Ana (ejemplo)', 'telefono': '+34600112233', 'mensaje': 'Estoy con un antojo. ¿Puedes hablar conmigo un rato?'}
BEA = {'id': 'p2', 'nombre': 'Bea (ejemplo)', 'telefono': '+34600445566', 'mensaje': 'Hoy me está costando. ¿Me haces compañía?'}


def sembrar(entradas=None, ajustes=None, apoyo=None, sin_guardar=False):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez (solo en la app: en about:blank no se puede tocar localStorage) y, si se pide,
    hace que guardar falle como con el almacenamiento lleno."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes), ('marea_apoyo_v1', apoyo)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    js += "}\n"
    if sin_guardar:
        js += "Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };\n"
    return js


# ---------- Ayudas
def limpio(texto):
    return re.sub(r'\s+', ' ', (texto or '').replace(' ', ' ')).strip()


def guardado(p, clave='marea_ajustes_v1'):
    return p.evaluate(f"JSON.parse(localStorage.getItem('{clave}') || 'null')")


def abrir(s, ruta='/index.html#yo', clase='yo'):
    """Una página de la app. La hora está parada en AHORA + 1 s y solo avanza con p.clock.run_for o p.clock.fast_forward."""
    p = s.contexto.new_page()
    p.clock.install(time=AHORA_UTC)
    p.clock.pause_at(AHORA_UTC + UN_SEGUNDO)
    p.goto(s.url_base + ruta)
    p.wait_for_selector('.' + clase)
    return p


def ir_a(p, pestana):
    """Toca una pestaña de la barra de abajo (la dirección no se vuelve a leer sola)."""
    p.locator(f'button[data-id="{pestana}"]').click()
    p.wait_for_selector('.' + pestana)


def titulos(p):
    """Los rótulos de las tarjetas que se ven, en orden (el texto, no lo que se ve: el CSS lo pone en mayúsculas)."""
    return [limpio(t.text_content()) for t in p.locator('.yo > .sec:not([hidden]) .sec-etiqueta').all()]


def tarjeta(p, rotulo):
    return p.locator('.yo > .sec:not([hidden])', has=p.locator('.sec-etiqueta', has_text=re.compile(f'^{re.escape(rotulo)}$')))


def fila(p, nombre):
    """La fila de ajustes con ese nombre."""
    return p.locator('.ajuste-fila', has=p.locator('.ajuste-nombre', has_text=re.compile(f'^{re.escape(nombre)}$')))


def valor_de(p, nombre):
    return limpio(fila(p, nombre).locator('.ajuste-valor').text_content())


def grupo(p, etiqueta):
    return p.get_by_role('group', name=etiqueta, exact=True)


def pulsadas(g):
    """Los textos de las fichas marcadas de un grupo."""
    return [limpio(b.text_content()) for b in g.locator('button[aria-pressed="true"]').all()]


def pista_de(p, etiqueta):
    """La pista que hay debajo de un grupo de fichas (el bloque con esa etiqueta)."""
    return limpio(p.locator('.ajuste-bloque', has=p.locator('.ajuste-etiqueta', has_text=re.compile(f'^{re.escape(etiqueta)}$'))).locator('.ajuste-pista').text_content())


def interruptor(p, nombre):
    return p.get_by_role('switch', name=re.compile(f'^{re.escape(nombre)}'))


def activo(p, nombre):
    return interruptor(p, nombre).get_attribute('aria-checked') == 'true'


def pista_interruptor(p, nombre):
    return limpio(interruptor(p, nombre).locator('.interruptor-pista').text_content())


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


def esperar_cierre(p):
    p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 0")
    p.wait_for_timeout(100)


def boton(p, nombre, dentro=None):
    return (dentro or p).get_by_role('button', name=nombre, exact=True)


def sin_desborde(p):
    """True si nada de la pantalla se sale por los lados."""
    return p.evaluate("(() => { const e = document.getElementById('pantalla'); return e.scrollWidth <= e.clientWidth + 1; })()")


def escala_css(p):
    """(el valor de --ts de la raíz, el tamaño de letra calculado de la raíz)."""
    return p.evaluate("[document.documentElement.style.getPropertyValue('--ts'), getComputedStyle(document.documentElement).fontSize]")


def discreto_en_raiz(p):
    """True si la raíz lleva el atributo del modo discreto."""
    return p.evaluate("document.documentElement.hasAttribute('data-discreto')")


def pista_vista(p):
    return limpio(p.locator('.vp-pista').text_content())


def privado(p, i):
    """El i-ésimo texto «privado» de la «Vista previa»."""
    return p.locator('.vista-previa .privado').nth(i)


def mascara(p, i):
    """Lo que se pinta detrás de ese privado (el contenido de su ::after; «none» si no hay nada)."""
    return privado(p, i).evaluate("e => getComputedStyle(e, '::after').content")


def a_la_vista(p, i):
    """True si el texto real de ese privado ocupa sitio a la vista (no está recortado a un punto)."""
    return privado(p, i).locator('.privado-texto').evaluate("e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; }")


def enseñados(p):
    """Cuántos privados de la «Vista previa» están enseñándose ahora."""
    return p.locator('.vista-previa .privado.visto').count()


with servidor() as base:
    # ======================================================================
    # 1. Pantalla con los ajustes de serie
    # ======================================================================
    with navegador(base) as s:
        p = abrir(s)
        bien &= comprobar(titulos(p) == ['Mi hábito', 'Mi pantalla', 'Ayuda y personas', 'Privacidad', 'Acerca de'], f'De serie: las tarjetas, en el orden de la maqueta: {titulos(p)}')
        bien &= comprobar(p.locator('.yo h1').inner_text() == 'Yo' and limpio(p.locator('.pt-sub').inner_text()) == 'La app, tus ajustes y tus datos. Todo se queda en este móvil.', 'cabecera «Yo» y su frase')
        bien &= comprobar(valor_de(p, 'Hábito activo') == 'Alcohol' and valor_de(p, 'Intención') == 'Observar', 'hábito «Alcohol» e intención «Observar»')
        bien &= comprobar('Un hábito activo a la vez; los datos de cada uno se guardan por separado. Cambiar de intención no borra nada.' in limpio(tarjeta(p, 'Mi hábito').inner_text()), 'nota de «Mi hábito»')
        bien &= comprobar([limpio(b.text_content()) for b in grupo(p, 'Tamaño del texto').locator('button').all()] == ['Normal', 'Grande', 'Muy grande'], 'tamaño del texto: Normal, Grande y Muy grande')
        bien &= comprobar(pulsadas(grupo(p, 'Tamaño del texto')) == ['Normal'], 'de serie, «Normal»')
        bien &= comprobar(pista_de(p, 'Tamaño del texto') == 'Cambia el tamaño de las letras en toda la app.', 'pista del tamaño del texto')
        bien &= comprobar(escala_css(p) == ['1', '16px'], f'--ts = 1 y letra de 16 px: {escala_css(p)}')
        bien &= comprobar([limpio(b.text_content()) for b in grupo(p, 'Ambiente del fondo').locator('button').all()] == ['Neutro', 'Refleja', 'Acompaña'], 'ambiente: Neutro, Refleja y Acompaña')
        bien &= comprobar(pulsadas(grupo(p, 'Ambiente del fondo')) == ['Neutro'], 'de serie, «Neutro»')
        bien &= comprobar(pista_de(p, 'Ambiente del fondo') == 'Neutro (por defecto): el fondo no cambia. La aguja y el arco sí llevan color.', 'descripción del ambiente neutro')
        bien &= comprobar('Es solo ambiente, sin promesas: la investigación sobre el color y el funcionamiento psicológico es todavía incipiente (Elliot, 2015). El color de fondo se ve en Hoy.' in limpio(tarjeta(p, 'Mi pantalla').inner_text()), 'nota del ambiente con su fuente (Elliot, 2015)')
        bien &= comprobar(not activo(p, 'Guiños (humor)') and not activo(p, 'Chequeo de la mañana'), 'guiños y chequeo, apagados de serie')
        bien &= comprobar(pista_interruptor(p, 'Guiños (humor)') == 'Un toque de humor, siempre aparte y marcado como «Guiño». Nunca en antojos, recaídas, ayuda ni mensajes de salud.', 'pista de guiños')
        bien &= comprobar(pista_interruptor(p, 'Chequeo de la mañana') == 'Dos preguntas al empezar el día: cómo has dormido y cómo te levantas. Aparece en Hoy, sin avisos.', 'pista del chequeo apagado')
        bien &= comprobar([limpio(b.text_content()) for b in grupo(p, 'Mi comunidad').locator('button').all()] == ['Euskadi', 'Otra comunidad', 'Prefiero no decirlo'], 'comunidad: Euskadi, Otra comunidad y Prefiero no decirlo')
        bien &= comprobar(pulsadas(grupo(p, 'Mi comunidad')) == [], 'de serie, ninguna comunidad elegida')
        bien &= comprobar(pista_de(p, 'Mi comunidad') == PISTA_COMUNIDAD + ' Aún no has elegido.', 'pista de la comunidad sin elegir')
        bien &= comprobar(valor_de(p, 'Personas de confianza') == 'Ninguna elegida todavía · hasta tres', 'personas de confianza: ninguna todavía')
        acerca = limpio(tarjeta(p, 'Acerca de').inner_text())
        bien &= comprobar('Marea' in acerca and 'Creada por ArbeTronic. Licencia: pendiente de decidir.' in acerca and 'no diagnostica ni sustituye a un profesional' in acerca, 'Acerca de: nombre, autoría, licencia pendiente y que no diagnostica')
        p.wait_for_function("document.getElementById('estado').textContent.startsWith('Marea ')")
        bien &= comprobar(limpio(p.locator('#estado').text_content()).startswith('Marea '), 'la línea de estado (versión, service worker y caché) está en «Acerca de»')
        p.screenshot(path=str(CAPTURAS / '1_yo_arriba.png'))
        bien &= comprobar(sin_desborde(p), 'nada se sale por los lados')
        bien &= comprobar(guardado(p) is None, 'abrir Yo no guarda nada por su cuenta')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores de consola y sin peticiones fuera de su origen ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 2. Lo guardado que no se entiende: se enseña lo de serie y no se toca lo guardado
    # ======================================================================
    RARO = {'habito': 'raro', 'intencion': 'rara', 'escala': 'z', 'ambiente': 'rara', 'guinos': 'si', 'chequeo': 1, 'comunidad': 'zz', 'discreto': 'si'}
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=RARO))
        p = abrir(s)
        bien &= comprobar(valor_de(p, 'Hábito activo') == 'Otro hábito' and valor_de(p, 'Intención') == 'Observar', f'hábito e intención desconocidos: «Otro hábito» y «Observar» ({valor_de(p, "Hábito activo")}, {valor_de(p, "Intención")})')
        bien &= comprobar(pulsadas(grupo(p, 'Tamaño del texto')) == ['Normal'] and escala_css(p)[0] == '1', 'tamaño desconocido: Normal')
        bien &= comprobar(pulsadas(grupo(p, 'Ambiente del fondo')) == ['Neutro'], 'ambiente desconocido: Neutro')
        bien &= comprobar(not activo(p, 'Guiños (humor)') and not activo(p, 'Chequeo de la mañana') and not activo(p, 'Modo discreto'), 'interruptores con valores que no son verdadero: apagados')
        bien &= comprobar(not discreto_en_raiz(p) and p.locator('.guino').count() == 0, 'modo discreto «si» (texto): no se enciende, y el Guiño no sale con guiños «si»')
        bien &= comprobar(pulsadas(grupo(p, 'Mi comunidad')) == [] and pista_de(p, 'Mi comunidad').endswith('Aún no has elegido.'), 'comunidad desconocida: sin elegir')
        bien &= comprobar(guardado(p) == RARO, 'lo guardado sigue igual (nada se limpia solo)')

    # ======================================================================
    # 3. Hábito e intención
    # ======================================================================
    REGISTROS = [registro(ms(2026, 11, 27, 20)), registro(ms(2026, 11, 27, 21)), registro(ms(2026, 11, 28, 19), 'tabaco')]
    SERIE = {'habito': 'alcohol', 'intencion': 'observar'}
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=REGISTROS, ajustes=SERIE))
        p = abrir(s)
        fila(p, 'Hábito activo').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Cambiar de hábito' and limpio(h.locator('.hoja-sub').inner_text()) == 'Un hábito activo a la vez. Los datos de cada uno se guardan por separado.', 'hoja «Cambiar de hábito» con su frase')
        nombres = [limpio(x.inner_text()) for x in h.locator('.opcion-nombre').all()]
        detalles = [limpio(x.inner_text()) for x in h.locator('.opcion-detalle').all()]
        bien &= comprobar(nombres == ['Alcohol', 'Tabaco o vapeo', 'Juego o apuestas', 'Otro hábito'], f'los cuatro hábitos: {nombres}')
        bien &= comprobar(detalles == ['Perfil completo', 'Perfil básico', 'Perfil básico', 'Observación neutra'], f'y su detalle: {detalles}')
        bien &= comprobar([limpio(x.locator('.opcion-nombre').inner_text()) for x in h.locator('.fila-opcion[aria-pressed="true"]').all()] == ['Alcohol'], 'el activo está marcado')
        p.screenshot(path=str(CAPTURAS / '3_hoja_habito.png'))
        boton(p, 'Cancelar', h).click()
        esperar_cierre(p)
        bien &= comprobar(guardado(p) == SERIE and aviso(p) == (None, None), 'Cancelar: no cambia nada ni avisa')
        fila(p, 'Hábito activo').click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Alcohol').click()
        esperar_cierre(p)
        bien &= comprobar(guardado(p) == SERIE and aviso(p) == (None, None), 'elegir el que ya está activo: cierra, no guarda y no avisa')
        bien &= comprobar(p.evaluate("document.activeElement.classList.contains('ajuste-fila')"), 'al cerrar la hoja, el foco vuelve a la fila')
        fila(p, 'Hábito activo').click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Tabaco o vapeo').click()
        esperar_cierre(p)
        bien &= comprobar(aviso(p)[0] == 'Hábito activo: Tabaco o vapeo.', f'cambiar a Tabaco: aviso «Hábito activo: Tabaco o vapeo.» ({aviso(p)[0]})')
        bien &= comprobar(valor_de(p, 'Hábito activo') == 'Tabaco o vapeo', 'la fila enseña el nuevo hábito')
        bien &= comprobar(guardado(p)['habito'] == 'tabaco' and guardado(p, 'marea_entradas_v1') == REGISTROS, 'se guarda el hábito y los registros no se tocan (cada hábito, por separado)')
        p.reload()
        p.wait_for_selector('.yo')
        bien &= comprobar(valor_de(p, 'Hábito activo') == 'Tabaco o vapeo', 'al recargar, sigue el hábito elegido')
        fila(p, 'Intención').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Cambiar mi intención', 'la fila «Intención» abre «Cambiar mi intención»')
        bien &= comprobar([limpio(x.inner_text()) for x in h.locator('.opcion-nombre').all()] == ['Observar', 'Moderar', 'Dejarlo', 'Mantenerme', 'Entender mis porqués'], 'las cinco intenciones')
        h.locator('.fila-opcion', has_text='Moderar').click()
        esperar_cierre(p)
        bien &= comprobar(aviso(p)[0] == 'Intención: Moderar. Tus datos siguen ahí.' and valor_de(p, 'Intención') == 'Moderar' and guardado(p)['intencion'] == 'moderar', 'cambiar la intención: aviso, fila y guardado')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 4. Tamaño del texto: se aplica a toda la app y se recuerda
    # ======================================================================
    with navegador(base) as s:
        p = abrir(s)
        g = grupo(p, 'Tamaño del texto')
        boton(p, 'Grande', g).click()
        bien &= comprobar(pulsadas(g) == ['Grande'] and guardado(p)['escala'] == 'g', 'Grande: marcado y guardado')
        bien &= comprobar(escala_css(p) == ['1.15', '18.4px'], f'Grande: --ts 1,15 y letra de 18,4 px (16 × 1,15): {escala_css(p)}')
        boton(p, 'Muy grande', g).click()
        bien &= comprobar(pulsadas(g) == ['Muy grande'] and guardado(p)['escala'] == 'x', 'Muy grande: marcado y guardado')
        bien &= comprobar(escala_css(p) == ['1.3', '20.8px'], f'Muy grande: --ts 1,3 y letra de 20,8 px (16 × 1,3): {escala_css(p)}')
        bien &= comprobar(p.evaluate("parseFloat(getComputedStyle(document.querySelector('.yo h1')).fontSize)") == 41.6, 'el título «Yo» crece con él (2 rem = 41,6 px)')
        p.screenshot(path=str(CAPTURAS / '4_escala_muy_grande.png'))
        ir_a(p, 'hoy')
        bien &= comprobar(escala_css(p) == ['1.3', '20.8px'], 'al ir a Hoy, el tamaño sigue (es de toda la app)')
        p.reload()
        p.wait_for_selector('.hoy')
        bien &= comprobar(escala_css(p) == ['1.3', '20.8px'], 'al recargar, la app arranca con el tamaño elegido')
        ir_a(p, 'yo')
        bien &= comprobar(pulsadas(grupo(p, 'Tamaño del texto')) == ['Muy grande'], 'y Yo lo muestra marcado')
        boton(p, 'Normal', grupo(p, 'Tamaño del texto')).click()
        bien &= comprobar(escala_css(p) == ['1', '16px'] and guardado(p)['escala'] == 'n', 'volver a Normal')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 5. Ambiente del fondo: la descripción sale de los datos propios
    # ======================================================================
    TEXTOS_AMBIENTE = {
        ('Refleja', 'peor'): 'Refleja: el fondo se tiñe de un tono cálido y suave. Es un barómetro, no un castigo.',
        ('Refleja', 'estable'): 'Refleja: fondo neutro. Nada que señalar.',
        ('Refleja', 'mejor'): 'Refleja: el fondo se aclara hacia un verde apagado. Informa, no premia.',
        ('Acompaña', 'peor'): 'Acompaña: el fondo se vuelve fresco y sereno para bajar la tensión justo cuando más falta hace.',
        ('Acompaña', 'estable'): 'Acompaña: fondo neutro.',
        ('Acompaña', 'mejor'): 'Acompaña: el fondo se calienta con una luz suave. Sin confeti.',
    }
    for estado, datos in [('peor', DATOS_PEOR), ('estable', DATOS_ESTABLE), ('mejor', DATOS_MEJOR)]:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(entradas=datos, ajustes=SERIE))
            p = abrir(s)
            g = grupo(p, 'Ambiente del fondo')
            for modo in ['Refleja', 'Acompaña']:
                boton(p, modo, g).click()
                bien &= comprobar(pulsadas(g) == [modo] and pista_de(p, 'Ambiente del fondo') == TEXTOS_AMBIENTE[(modo, estado)], f'{modo} con tus datos «{estado}»: {pista_de(p, "Ambiente del fondo")}')
            bien &= comprobar(guardado(p)['ambiente'] == 'acompana', 'se guarda como «acompana»')
            if estado == 'peor':
                bien &= comprobar(p.evaluate("getComputedStyle(document.body).backgroundColor") == 'rgb(247, 242, 233)', 'en Yo el fondo sigue neutro (el color solo se ve en Hoy)')
                p.reload()
                p.wait_for_selector('.yo')
                bien &= comprobar(pulsadas(grupo(p, 'Ambiente del fondo')) == ['Acompaña'] and pista_de(p, 'Ambiente del fondo') == TEXTOS_AMBIENTE[('Acompaña', 'peor')], 'al recargar, sigue elegido')
                boton(p, 'Neutro', grupo(p, 'Ambiente del fondo')).click()
                bien &= comprobar(pista_de(p, 'Ambiente del fondo') == 'Neutro (por defecto): el fondo no cambia. La aguja y el arco sí llevan color.' and guardado(p)['ambiente'] == 'neutro', 'volver a Neutro')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=con_semanas([6, 6, 6, 6, 6, 6, 6]), ajustes=SERIE))  # siete semanas: la base tiene solo tres
        p = abrir(s)
        boton(p, 'Refleja', grupo(p, 'Ambiente del fondo')).click()
        bien &= comprobar(pista_de(p, 'Ambiente del fondo') == 'Sin datos todavía: el fondo se queda neutro.', 'con poco historial (menos de 4 semanas anteriores): «Sin datos todavía»')
    with navegador(base) as s:
        p = abrir(s)
        boton(p, 'Acompaña', grupo(p, 'Ambiente del fondo')).click()
        bien &= comprobar(pista_de(p, 'Ambiente del fondo') == 'Sin datos todavía: el fondo se queda neutro.', 'sin registros: «Sin datos todavía»')

    # ======================================================================
    # 6. Guiños y chequeo de la mañana
    # ======================================================================
    with navegador(base) as s:
        p = abrir(s)
        interruptor(p, 'Guiños (humor)').click()
        bien &= comprobar(activo(p, 'Guiños (humor)') and guardado(p)['guinos'] is True and aviso(p) == (None, None), 'guiños: se enciende, se guarda y no avisa')
        p.reload()
        p.wait_for_selector('.yo')
        bien &= comprobar(activo(p, 'Guiños (humor)'), 'al recargar, sigue encendido')
        interruptor(p, 'Guiños (humor)').click()
        bien &= comprobar(not activo(p, 'Guiños (humor)') and guardado(p)['guinos'] is False, 'y se apaga')
        interruptor(p, 'Chequeo de la mañana').click()
        bien &= comprobar(activo(p, 'Chequeo de la mañana') and guardado(p)['chequeo'] is True, 'chequeo: se enciende y se guarda')
        bien &= comprobar(aviso(p)[0] == 'Activado. Aparece en Hoy por la mañana, sin avisos.', f'chequeo: avisa de lo que hará ({aviso(p)[0]})')
        bien &= comprobar(pista_interruptor(p, 'Chequeo de la mañana') == 'Activado: aparece en Hoy por la mañana, sin avisos ni notificaciones.', 'chequeo encendido: la pista lo dice')
        p.clock.run_for(5000)
        interruptor(p, 'Chequeo de la mañana').click()
        bien &= comprobar(not activo(p, 'Chequeo de la mañana') and guardado(p)['chequeo'] is False and aviso(p) == (None, None), 'chequeo: al apagarlo no avisa')
        bien &= comprobar(pista_interruptor(p, 'Chequeo de la mañana').startswith('Dos preguntas al empezar el día'), 'y vuelve la pista de apagado')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 7. Comunidad (compartida con «Ayuda profesional») y personas de confianza
    # ======================================================================
    with navegador(base) as s:
        p = abrir(s)
        g = grupo(p, 'Mi comunidad')
        boton(p, 'Euskadi', g).click()
        bien &= comprobar(pulsadas(g) == ['Euskadi'] and guardado(p)['comunidad'] == 'euskadi' and pista_de(p, 'Mi comunidad') == PISTA_COMUNIDAD, 'Euskadi: marcada, guardada y sin añadidos en la pista')
        boton(p, 'Prefiero no decirlo', g).click()
        bien &= comprobar(guardado(p)['comunidad'] == 'ninguna' and pista_de(p, 'Mi comunidad') == PISTA_COMUNIDAD + ' Verás solo los recursos de toda España.', 'Prefiero no decirlo: guardada como «ninguna» y la pista dice qué verás')
        boton(p, 'Otra comunidad', g).click()
        bien &= comprobar(pulsadas(g) == ['Otra comunidad'] and guardado(p)['comunidad'] == 'otra' and pista_de(p, 'Mi comunidad') == PISTA_COMUNIDAD, 'Otra comunidad: marcada y guardada')
        ir_a(p, 'apoyo')
        boton(p, 'Ver recursos').click()
        esperar_hoja(p)
        bien &= comprobar(pulsadas(grupo(hoja(p), 'Mi comunidad')) == ['Otra comunidad'], 'la hoja de ayuda profesional enseña la comunidad elegida en Yo')
        boton(p, 'Euskadi', grupo(hoja(p), 'Mi comunidad')).click()
        p.keyboard.press('Escape')
        esperar_cierre(p)
        ir_a(p, 'yo')
        bien &= comprobar(pulsadas(grupo(p, 'Mi comunidad')) == ['Euskadi'], 'y lo que se elige en la hoja de ayuda aparece en Yo')
    for personas, texto in [([ANA], '1 de 3 · se gestionan en Apoyo'), ([ANA, BEA], '2 de 3 · se gestionan en Apoyo'), ([ANA, BEA, {**ANA, 'id': 'p3', 'nombre': 'Carlos (ejemplo)'}], '3 de 3 · se gestionan en Apoyo')]:
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(apoyo={'personas': personas}))
            p = abrir(s)
            bien &= comprobar(valor_de(p, 'Personas de confianza') == texto, f'{len(personas)} persona(s): «{valor_de(p, "Personas de confianza")}»')
            if len(personas) == 2:
                fila(p, 'Personas de confianza').click()
                p.wait_for_selector('.apoyo')
                bien &= comprobar(p.locator('button[data-id="apoyo"]').get_attribute('aria-current') == 'page', 'la fila lleva a la pestaña Apoyo')

    # ======================================================================
    # 8. Si no se puede guardar, se dice y todo se queda como estaba
    # ======================================================================
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes=SERIE, sin_guardar=True))
        p = abrir(s)
        fila(p, 'Hábito activo').click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Tabaco o vapeo').click()
        bien &= comprobar(limpio(hoja(p).locator('.hoja-error').inner_text()) == MENSAJE_NO_GUARDADO and p.locator('dialog.hoja[open]').count() == 1, 'hábito: el error sale dentro de la hoja y la hoja sigue abierta')
        boton(p, 'Cancelar', hoja(p)).click()
        esperar_cierre(p)
        bien &= comprobar(valor_de(p, 'Hábito activo') == 'Alcohol', 'y el hábito sigue siendo Alcohol')
        casos = [
            ('tamaño del texto', lambda: boton(p, 'Grande', grupo(p, 'Tamaño del texto')).click(), lambda: pulsadas(grupo(p, 'Tamaño del texto')) == ['Normal'] and escala_css(p)[0] == '1'),
            ('ambiente', lambda: boton(p, 'Refleja', grupo(p, 'Ambiente del fondo')).click(), lambda: pulsadas(grupo(p, 'Ambiente del fondo')) == ['Neutro']),
            ('guiños', lambda: interruptor(p, 'Guiños (humor)').click(), lambda: not activo(p, 'Guiños (humor)')),
            ('chequeo', lambda: interruptor(p, 'Chequeo de la mañana').click(), lambda: not activo(p, 'Chequeo de la mañana')),
            ('modo discreto', lambda: interruptor(p, 'Modo discreto').click(), lambda: not activo(p, 'Modo discreto') and not discreto_en_raiz(p) and enseñados(p) == 0),
            ('comunidad', lambda: boton(p, 'Euskadi', grupo(p, 'Mi comunidad')).click(), lambda: pulsadas(grupo(p, 'Mi comunidad')) == []),
        ]
        for nombre, accion, sigue in casos:
            p.clock.run_for(5000)
            accion()
            texto, _ = aviso(p)
            bien &= comprobar(texto == MENSAJE_NO_GUARDADO and sigue(), f'{nombre}: avisa de que no se ha guardado y se queda como estaba ({texto})')
        bien &= comprobar(guardado(p) == SERIE, 'no se ha escrito nada')

    # ======================================================================
    # 9. Tamaños de pantalla
    # ======================================================================
    for ancho, alto, escala_texto, etiqueta in [(320, 568, 'n', '320×568'), (390, 844, 'x', '390×844 con texto Muy grande'), (320, 568, 'x', '320×568 con texto Muy grande')]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(ajustes={**SERIE, 'escala': escala_texto, 'chequeo': True, 'discreto': True, 'guinos': True}, apoyo={'personas': [ANA, BEA]}))
            p = abrir(s)
            bien &= comprobar(sin_desborde(p), f'{etiqueta}: nada se sale por los lados')
            pequenos = p.evaluate("""[...document.querySelectorAll('.yo .ajuste-fila, .yo .ficha, .yo .interruptor, .yo .vista-previa')].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent.slice(0, 30))""")
            bien &= comprobar(pequenos == [], f'{etiqueta}: todo lo que se toca mide al menos 44 px de alto ({pequenos})')
            cortados = p.evaluate("""[...document.querySelectorAll('.yo .ajuste-nombre, .yo .ajuste-valor, .yo .ajuste-pista, .yo .interruptor-pista, .yo .vp-linea, .yo .vp-pista, .yo .guino p')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.slice(0, 30))""")
            bien &= comprobar(cortados == [], f'{etiqueta}: ningún texto queda cortado ({cortados})')
            nombre_archivo = re.sub(r'[^a-z0-9]+', '_', etiqueta.lower())
            p.screenshot(path=str(CAPTURAS / f'9_yo_{nombre_archivo}.png'))
            p.evaluate("document.getElementById('pantalla').scrollTop = 99999")
            p.screenshot(path=str(CAPTURAS / f'9_yo_{nombre_archivo}_abajo.png'))
            p.locator('.vista-previa').click()
            bien &= comprobar(enseñados(p) == 2 and sin_desborde(p), f'{etiqueta}: con la muestra enseñada tampoco se sale nada por los lados')
            p.locator('.vista-previa').scroll_into_view_if_needed()
            p.screenshot(path=str(CAPTURAS / f'9_yo_{nombre_archivo}_muestra_vista.png'))

    # ======================================================================
    # 10. Privacidad: lo que dice la app y el modo discreto con su «Vista previa»
    # ======================================================================
    with navegador(base) as s:
        p = abrir(s)
        priv = tarjeta(p, 'Privacidad')
        bien &= comprobar(limpio(priv.locator('.sec-titulo').inner_text()) == 'Solo en tu dispositivo', 'Privacidad: subtítulo «Solo en tu dispositivo»')
        textos = [limpio(x.inner_text()) for x in priv.locator('.sec-texto').all()]
        bien &= comprobar(textos == [TEXTO_LOCAL, TEXTO_SERVIDOR, TEXTO_SIN_AVISOS], f'Privacidad: los tres textos de la maqueta: {textos}')
        orden = priv.evaluate("e => [...e.children].map((c) => c.className)")
        bien &= comprobar(orden == ['sec-cab', 'sec-titulo', 'sec-texto', 'sec-texto pequeno', 'separador', 'interruptor', 'vista-previa', 'separador', 'sec-texto'], f'Privacidad: el orden de la tarjeta: {orden}')
        bien &= comprobar(priv.locator('.guino').count() == 0, 'con los guiños apagados no hay Guiño en Privacidad')
        bien &= comprobar(not activo(p, 'Modo discreto') and pista_interruptor(p, 'Modo discreto') == PISTA_DISCRETO, 'Modo discreto: apagado de serie y con su pista')
        bien &= comprobar(limpio(p.locator('.vp-rotulo').text_content()) == 'Vista previa' and [limpio(x.text_content()) for x in p.locator('.vp-linea').all()] == ['Esta semana: 4 de 10', 'Mi porqué: estar presente con los míos'], 'Vista previa: rótulo y las dos líneas de muestra, con su texto real')
        bien &= comprobar(pista_vista(p) == PISTA_VISTA['apagado'] and not discreto_en_raiz(p), 'apagado: la muestra dice «Así se ve ahora…» y la raíz no lleva el atributo')
        bien &= comprobar(mascara(p, 0) == 'none' and a_la_vista(p, 0) and a_la_vista(p, 1), 'apagado: las dos cifras y palabras se ven tal cual, sin puntos')
        p.locator('.vista-previa').click()
        bien &= comprobar(enseñados(p) == 0 and pista_vista(p) == PISTA_VISTA['apagado'], 'apagado: tocar la muestra no hace nada')
        p.screenshot(path=str(CAPTURAS / '10_privacidad_apagado.png'))

        # ---- Encender
        interruptor(p, 'Modo discreto').click()
        bien &= comprobar(activo(p, 'Modo discreto') and guardado(p)['discreto'] is True and discreto_en_raiz(p), 'encender: el interruptor, lo guardado y el atributo de la raíz')
        bien &= comprobar(aviso(p) == (None, None), 'encender: sin aviso (no hace falta)')
        bien &= comprobar('•• de ••' in mascara(p, 0) and '••••••••••••' in mascara(p, 1), f'encendido: puntos en lugar de la cifra y de las palabras ({mascara(p, 0)}, {mascara(p, 1)})')
        bien &= comprobar(not a_la_vista(p, 0) and not a_la_vista(p, 1), 'encendido: el texto real queda escondido a la vista')
        bien &= comprobar([limpio(x.text_content()) for x in p.locator('.vp-linea').all()] == ['Esta semana: 4 de 10', 'Mi porqué: estar presente con los míos'], 'encendido: el texto real sigue en la página, para los lectores de pantalla')
        heredado = p.locator('.vp-linea').first.evaluate("e => { const a = getComputedStyle(e, '::after'); const b = getComputedStyle(e); return [a.fontSize === b.fontSize, a.color === b.color, a.fontFamily === b.fontFamily]; }")
        bien &= comprobar(heredado == [True, True, True], f'encendido: los puntos llevan la letra y el color de su línea ({heredado})')
        bien &= comprobar(pista_vista(p) == PISTA_VISTA['oculto'], 'encendido: «Toca para ver un momento.»')
        bien &= comprobar(sin_desborde(p), 'encendido: nada se sale por los lados')
        p.locator('.vista-previa').scroll_into_view_if_needed()
        p.screenshot(path=str(CAPTURAS / '10_privacidad_oculto.png'))

        # ---- Enseñar un momento
        p.locator('.vista-previa').click()
        bien &= comprobar(enseñados(p) == 2 and a_la_vista(p, 0) and a_la_vista(p, 1) and mascara(p, 0) == 'none', 'tocar la muestra: se enseñan las dos líneas (sin puntos)')
        bien &= comprobar(pista_vista(p) == PISTA_VISTA['visto'], 'y la muestra dice «Se vuelve a ocultar sola.»')
        p.screenshot(path=str(CAPTURAS / '10_privacidad_visto.png'))
        p.clock.run_for(2900)
        bien &= comprobar(enseñados(p) == 2, 'a los 2,9 s sigue enseñándose')
        p.clock.run_for(200)
        bien &= comprobar(enseñados(p) == 0 and not a_la_vista(p, 0) and '••' in mascara(p, 0) and pista_vista(p) == PISTA_VISTA['oculto'], 'a los 3,1 s se oculta sola y la muestra vuelve a «Toca para ver un momento.»')
        p.locator('.vista-previa').click()
        p.clock.run_for(2000)
        p.locator('.vista-previa').click()
        p.clock.run_for(2000)
        bien &= comprobar(enseñados(p) == 2, 'volver a tocar reinicia la cuenta: a los 4 s del primer toque (2 s del segundo) sigue enseñándose')
        p.clock.run_for(1100)
        bien &= comprobar(enseñados(p) == 0, 'y se oculta 3 s después del último toque')
        p.locator('.yo h1').click()
        p.locator('.yo .sec-texto').first.click()
        bien &= comprobar(enseñados(p) == 0, 'tocar otra cosa de la pantalla no enseña nada')

        # ---- Con el teclado
        p.locator('.vista-previa').focus()
        p.keyboard.press('Enter')
        bien &= comprobar(enseñados(p) == 2, 'con el teclado (Intro sobre la muestra) también se enseña')
        p.clock.run_for(3100)
        p.keyboard.press('Space')
        bien &= comprobar(enseñados(p) == 2, 'y con la barra espaciadora')
        p.clock.run_for(3100)

        # ---- Apagar mientras se enseña, y volver a encender
        p.locator('.vista-previa').click()
        bien &= comprobar(enseñados(p) == 2, 'se enseña…')
        interruptor(p, 'Modo discreto').click()
        bien &= comprobar(not activo(p, 'Modo discreto') and guardado(p)['discreto'] is False and not discreto_en_raiz(p), 'apagar: interruptor, guardado (false) y atributo quitado')
        bien &= comprobar(enseñados(p) == 0 and a_la_vista(p, 0) and a_la_vista(p, 1) and pista_vista(p) == PISTA_VISTA['apagado'], 'apagar: lo que se enseñaba deja de estar «enseñado» al momento y la muestra vuelve a «Así se ve ahora…»')
        interruptor(p, 'Modo discreto').click()
        bien &= comprobar(enseñados(p) == 0 and not a_la_vista(p, 0) and pista_vista(p) == PISTA_VISTA['oculto'], 'volver a encender: oculto al momento, sin restos de lo enseñado antes')

        # ---- Recargar y cambiar de pestaña
        p.reload()
        p.wait_for_selector('.yo')
        bien &= comprobar(discreto_en_raiz(p) and activo(p, 'Modo discreto') and not a_la_vista(p, 0), 'al recargar, el modo sigue encendido y la muestra, oculta')
        ir_a(p, 'hoy')
        bien &= comprobar(discreto_en_raiz(p), 'es de toda la app: en Hoy la raíz lleva el atributo')
        ir_a(p, 'yo')
        p.locator('.vista-previa').click()
        bien &= comprobar(enseñados(p) == 2, 'otra vez en Yo: se enseña')
        ir_a(p, 'hoy')
        p.clock.run_for(5000)
        ir_a(p, 'yo')
        bien &= comprobar(enseñados(p) == 0 and pista_vista(p) == PISTA_VISTA['oculto'], 'salir de Yo enseñando y volver pasados unos segundos: todo oculto y sin sobras')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')

    # ---- El Guiño de Privacidad: solo con los guiños encendidos, aparte y con su etiqueta
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(ajustes={'guinos': True}))
        p = abrir(s)
        priv = tarjeta(p, 'Privacidad')
        bien &= comprobar(priv.locator('.guino').count() == 1 and limpio(priv.locator('.guino-etiqueta').inner_text()) == 'Guiño' and limpio(priv.locator('.guino p').inner_text()) == TEXTO_GUINO, 'guiños encendidos: sale el Guiño de Privacidad, con su etiqueta')
        orden = priv.evaluate("e => [...e.children].map((c) => c.className)")
        bien &= comprobar(orden == ['sec-cab', 'sec-titulo', 'sec-texto', 'sec-texto pequeno', 'guino', 'separador', 'interruptor', 'vista-previa', 'separador', 'sec-texto'], f'va después de los textos y antes del modo discreto: {orden}')
        interruptor(p, 'Guiños (humor)').click()
        bien &= comprobar(priv.locator('.guino').count() == 0, 'al apagar los guiños desaparece al momento')
        interruptor(p, 'Guiños (humor)').click()
        bien &= comprobar(priv.locator('.guino').count() == 1, 'y al encenderlos vuelve, una sola vez')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')

print('\nRESULTADO: ' + ('todo bien' if bien else 'HAY FALLOS'))
sys.exit(0 if bien else 1)
