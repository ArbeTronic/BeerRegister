"""Prueba de la pantalla Yo en un Chrome real con pantalla de móvil: orden de las tarjetas y valores de serie, hoja «Cambiar de hábito», intención, tamaño del texto
(que se aplica a toda la app y se recuerda), ambiente del fondo (su descripción sale de los datos propios), guiños, chequeo de la mañana, comunidad (compartida con la hoja
de ayuda), personas de confianza, privacidad (modo discreto y su «Vista previa»), «Mis datos» (copia de seguridad, recuperar, borrar), «Mis registros» (por días, quitar), «Acerca de» con «Ciencia en la app», fallo de guardado y tamaños de pantalla.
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
SERIE = {'habito': 'alcohol', 'intencion': 'observar'}  # los ajustes de serie de Hábito e Intención


def sembrar(entradas=None, ajustes=None, apoyo=None, sin_guardar=False, otros=None, sin_borrar=False):
    """Un script que se ejecuta al abrir cada página: deja datos inventados la primera vez (solo en la app: en about:blank no se puede tocar localStorage) y, si se pide,
    hace que guardar falle como con el almacenamiento lleno (sin_guardar) o que borrar falle (sin_borrar). otros: {clave: texto tal cual} para cualquier otra clave."""
    js = "if (location.protocol === 'http:') {\n"
    for clave, valor in [('marea_entradas_v1', entradas), ('marea_ajustes_v1', ajustes), ('marea_apoyo_v1', apoyo)]:
        if valor is not None:
            js += f"  if (localStorage.getItem('{clave}') === null) localStorage.setItem('{clave}', {json.dumps(json.dumps(valor))});\n"
    for clave, texto in (otros or {}).items():
        js += f"  if (localStorage.getItem({json.dumps(clave)}) === null) localStorage.setItem({json.dumps(clave)}, {json.dumps(texto)});\n"
    js += "}\n"
    if sin_guardar:
        js += "Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError'); };\n"
    if sin_borrar:
        js += "Storage.prototype.removeItem = function () { throw new DOMException('no se puede', 'SecurityError'); };\n"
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


def esperar_hojas(p, cuantas):
    """Espera a que haya `cuantas` hojas abiertas (las apiladas cuentan) y a que la de arriba admita toques."""
    p.wait_for_function(f"document.querySelectorAll('dialog.hoja[open]').length === {cuantas}")
    p.wait_for_timeout(500)


def error_de_hoja(p):
    """El texto del error que sale dentro de la hoja de arriba (espera a que aparezca)."""
    loc = hoja(p).locator('.hoja-error')
    loc.wait_for(state='visible')
    return limpio(loc.inner_text())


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


def almacenamiento(p):
    """Todo lo que hay en localStorage, tal cual (clave → texto)."""
    return p.evaluate("Object.fromEntries(Object.entries(localStorage))")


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
        bien &= comprobar(titulos(p) == ['Mi hábito', 'Mi pantalla', 'Ayuda y personas', 'Privacidad', 'Mis datos', 'Acerca de'], f'De serie: las tarjetas, en el orden de la maqueta: {titulos(p)}')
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
    ENTRADAS_TAM = [registro(ms(2026, 11, 28, 19, 5)), registro(ms(2026, 11, 28, 20, 20)), registro(ms(2026, 11, 27, 21, 15)), registro(ms(2026, 11, 25, 20, 40)),
                    {'id': 'pt', 'tipo': 'periodo', 'habito': 'alcohol', 'ts': ms(2026, 11, 25, 10), 'desde': ms(2026, 11, 24), 'hasta': ms(2026, 11, 25), 'cantidad': 2}]
    for ancho, alto, escala_texto, etiqueta in [(320, 568, 'n', '320×568'), (390, 844, 'x', '390×844 con texto Muy grande'), (320, 568, 'x', '320×568 con texto Muy grande')]:
        with navegador(base, ancho=ancho, alto=alto) as s:
            s.contexto.add_init_script(sembrar(ajustes={**SERIE, 'escala': escala_texto, 'chequeo': True, 'discreto': True, 'guinos': True}, apoyo={'personas': [ANA, BEA]}, entradas=ENTRADAS_TAM))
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
            fila(p, 'Borrar todos mis datos').scroll_into_view_if_needed()
            fila(p, 'Borrar todos mis datos').click()
            esperar_hoja(p)
            h = hoja(p)
            boton(p, 'Borrar todo', h).scroll_into_view_if_needed()
            caja = boton(p, 'Borrar todo', h).bounding_box()
            lateral = h.evaluate("e => e.scrollWidth <= e.clientWidth + 1")
            cortados = h.evaluate("""e => [...e.querySelectorAll('.confirmar-texto, .confirmar-nota, .confirmar-ir, .hoja-titulo')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent.slice(0, 20))""")
            bien &= comprobar(lateral and cortados == [] and caja['y'] >= 0 and caja['y'] + caja['height'] <= alto and caja['height'] >= 44, f'{etiqueta}: la hoja de «Borrar todos mis datos» cabe, no corta texto y sus botones se alcanzan ({caja}, {cortados})')
            p.screenshot(path=str(CAPTURAS / f'9_yo_{nombre_archivo}_hoja_borrar.png'))
            p.keyboard.press('Escape')
            esperar_cierre(p)
            fila(p, 'Ciencia en la app').scroll_into_view_if_needed()
            fila(p, 'Ciencia en la app').click()
            esperar_hojas(p, 1)
            h = hoja(p)
            lateral = h.evaluate("e => e.scrollWidth <= e.clientWidth + 1")
            bajas = h.evaluate("e => [...e.querySelectorAll('.ajuste-fila, .pildora, .hoja-enlace')].filter((x) => x.getBoundingClientRect().height < 44).map((x) => x.textContent.slice(0, 20))")
            cortados = h.evaluate("""e => [...e.querySelectorAll('.ajuste-nombre, .hoja-titulo, .hoja-sub, .insignia-verde, .pildora, .sec-texto')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent.slice(0, 20))""")
            bien &= comprobar(lateral and bajas == [] and cortados == [], f'{etiqueta}: la lista «Ciencia en la app» no se sale por los lados, no corta texto y todo se toca bien ({bajas}, {cortados})')
            p.screenshot(path=str(CAPTURAS / f'9_yo_{nombre_archivo}_ciencia.png'))
            boton(p, 'Ver todas las referencias, con su DOI', h).scroll_into_view_if_needed()
            boton(p, 'Ver todas las referencias, con su DOI', h).click()
            esperar_hojas(p, 2)
            r = hoja(p)
            lateral = r.evaluate("e => e.scrollWidth <= e.clientWidth + 1")
            fuera = r.evaluate("e => [...e.querySelectorAll('a.ref-id, .ref p')].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).map((x) => x.textContent.slice(0, 20))")
            bajas = r.evaluate("e => [...e.querySelectorAll('a.ref-id, .hoja-enlace')].filter((x) => x.getBoundingClientRect().height < 44).map((x) => x.textContent.slice(0, 20))")
            bien &= comprobar(lateral and fuera == [] and bajas == [], f'{etiqueta}: «Referencias y DOI» no se sale por los lados (ni los DOI largos) y sus enlaces miden 44 px o más ({fuera}, {bajas})')
            r.evaluate("e => { e.querySelector('a.ref-id[href*=\"10.1046\"]').scrollIntoView({block: 'center'}); }")
            p.screenshot(path=str(CAPTURAS / f'9_yo_{nombre_archivo}_referencias.png'))
            p.keyboard.press('Escape')
            p.keyboard.press('Escape')
            esperar_cierre(p)
            fila(p, 'Mis registros').scroll_into_view_if_needed()
            fila(p, 'Mis registros').click()
            esperar_hojas(p, 1)
            h = hoja(p)
            lateral = h.evaluate("e => e.scrollWidth <= e.clientWidth + 1")
            bajas = h.evaluate("""e => [...e.querySelectorAll('.reg-quitar, .pildora, .hoja-enlace')].filter((x) => x.getBoundingClientRect().height < 44 || x.getBoundingClientRect().width < 44).map((x) => x.getAttribute('aria-label') || x.textContent.slice(0, 20))""")
            fuera = h.evaluate("e => [...e.querySelectorAll('.reg-fila *, .reg-dia-cab *, .reg-nota')].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).map((x) => x.textContent.slice(0, 20))")
            bien &= comprobar(lateral and bajas == [] and fuera == [], f'{etiqueta}: «Mis registros» no se sale por los lados y sus botones «Quitar» miden 44 px o más ({bajas}, {fuera})')
            p.screenshot(path=str(CAPTURAS / f'9_yo_{nombre_archivo}_registros.png'))
            h.get_by_role('button', name=re.compile('^Quitar el registro de las 19:05')).scroll_into_view_if_needed()
            h.get_by_role('button', name=re.compile('^Quitar el registro de las 19:05')).click()
            esperar_hojas(p, 2)
            c = hoja(p)
            boton(p, 'Quitar', c).scroll_into_view_if_needed()
            caja = boton(p, 'Quitar', c).bounding_box()
            bien &= comprobar(c.evaluate("e => e.scrollWidth <= e.clientWidth + 1") and caja['y'] >= 0 and caja['y'] + caja['height'] <= alto and caja['height'] >= 44, f'{etiqueta}: la confirmación de «Quitar este registro» cabe y su botón se alcanza ({caja})')
            p.keyboard.press('Escape')
            p.keyboard.press('Escape')
            esperar_cierre(p)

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
        bien &= comprobar(orden == ['sec-cab', 'sec-titulo', 'sec-texto', 'sec-texto pequeno', 'separador', 'interruptor', 'vista-previa', 'separador', 'interruptor', 'separador', 'sec-texto'], f'Privacidad: el orden de la tarjeta (modo discreto, vista previa y bloqueo con PIN): {orden}')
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
        bien &= comprobar(orden == ['sec-cab', 'sec-titulo', 'sec-texto', 'sec-texto pequeno', 'guino', 'separador', 'interruptor', 'vista-previa', 'separador', 'interruptor', 'separador', 'sec-texto'], f'va después de los textos y antes del modo discreto: {orden}')
        interruptor(p, 'Guiños (humor)').click()
        bien &= comprobar(priv.locator('.guino').count() == 0, 'al apagar los guiños desaparece al momento')
        interruptor(p, 'Guiños (humor)').click()
        bien &= comprobar(priv.locator('.guino').count() == 1, 'y al encenderlos vuelve, una sola vez')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')

    # ======================================================================
    # 11. Mis datos: copia de seguridad, recuperar y borrar
    # ======================================================================
    TEXTO_COPIA = 'Un archivo con todo lo tuyo, que guardas tú donde quieras. Sirve también para cambiar de móvil.'
    NOTA_COPIA = 'Lleva todo: registros, estimaciones, planes, tu porqué, personas de confianza y «Mis antojos». El archivo no va cifrado: guárdalo donde tú decidas.'
    SIN_COPIA = 'Todavía no has guardado ninguna copia.'
    MSG_RECUPERAR = {
        'ilegible': 'Ese archivo no se puede leer como copia de Marea. Elige otro.',
        'formato': 'Ese archivo no tiene el formato de una copia de Marea. Elige otro.',
        'antigua': 'Ese archivo es una copia de la app anterior («Registro»). Marea empieza de cero y no la lee.',
        'nueva': 'Ese archivo es de una versión más nueva de Marea. Actualiza la app y vuelve a probar.',
        'grande': 'Ese archivo es demasiado grande para ser una copia de Marea. Elige otro.',
        'no-guardado': 'No se ha podido recuperar la copia: el navegador no deja a la app guardar datos. Lo que había en este móvil sigue igual.',
    }
    ENTRADAS_X = [registro(ms(2026, 11, 27, 20)), registro(ms(2026, 11, 27, 21)), registro(ms(2026, 11, 28, 19), 'tabaco')]
    AJUSTES_X = {'habito': 'alcohol', 'intencion': 'moderar', 'escala': 'x', 'guinos': True, 'discreto': True, 'comunidad': 'euskadi'}
    ANTOJOS_X = [
        {'id': 'n1', 'habito': 'alcohol', 'ts': ms(2026, 11, 28, 20), 'minutos': 10, 'como': 'fin', 'intensidad': None},
        {'id': 'n2', 'habito': 'alcohol', 'ts': ms(2026, 11, 27, 22), 'minutos': 5, 'como': 'parada', 'intensidad': None},
        {'id': 'n3', 'habito': 'tabaco', 'ts': ms(2026, 11, 26, 9), 'minutos': 5, 'como': 'fin', 'intensidad': None},
    ]
    APOYO_X = {'personas': [ANA], 'antojos': ANTOJOS_X, 'espera': None, 'resumen': {'reg': True, 'sen': False, 'rum': False, 'por': False}}
    RUMBO_X = {'alcohol': {'porque': 'estar presente con los míos'}}
    CHEQUEOS_X = [{'id': 'c1', 'dia': '2026-11-28', 'ts': ms(2026, 11, 28, 8), 'sueno': 'bien', 'despertar': 'normal'}]
    PIN_X = '{"sal":"s","huella":"h"}'
    OTROS_X = {'marea_rumbo_v1': json.dumps(RUMBO_X), 'marea_chequeos_v1': json.dumps(CHEQUEOS_X), 'marea_pin_v1': PIN_X, 'registro_entries_v1': '[{"id":"viejo"}]', 'otra_pagina_clave': 'de otra página'}
    CLAVES_COPIA = ['marea_entradas_v1', 'marea_ajustes_v1', 'marea_rumbo_v1', 'marea_apoyo_v1', 'marea_chequeos_v1']
    LLENO = dict(entradas=ENTRADAS_X, ajustes=AJUSTES_X, apoyo=APOYO_X, otros=OTROS_X)

    def pedir_archivo(p, contenido, nombre='copia.json'):
        """Abre «Elegir archivo…» en la hoja de recuperar y le da ese contenido (bytes o texto)."""
        buffer = contenido if isinstance(contenido, bytes) else contenido.encode('utf-8')
        with p.expect_file_chooser() as fc:
            boton(p, 'Elegir archivo…', hoja(p)).click()
        fc.value.set_files({'name': nombre, 'mimeType': 'application/json', 'buffer': buffer})

    # ---- De serie
    with navegador(base) as s:
        p = abrir(s)
        datos = tarjeta(p, 'Mis datos')
        bien &= comprobar(limpio(datos.locator('.sec-titulo').inner_text()) == 'Copia de seguridad', 'Mis datos: subtítulo «Copia de seguridad»')
        textos = [limpio(x.inner_text()) for x in datos.locator('.sec-texto').all()]
        bien &= comprobar(textos == [TEXTO_COPIA, SIN_COPIA, NOTA_COPIA], f'Mis datos: los textos y «Todavía no has guardado ninguna copia»: {textos}')
        bien &= comprobar('marino' in boton(p, 'Guardar una copia').get_attribute('class') and 'marino' not in boton(p, 'Recuperar de un archivo').get_attribute('class'), '«Guardar una copia» es el botón grande y «Recuperar de un archivo», el de contorno')
        bien &= comprobar(valor_de(p, 'Borrar «Mis antojos»') == 'No hay ninguno guardado', 'sin antojos: «No hay ninguno guardado»')
        bien &= comprobar(valor_de(p, 'Borrar todos mis datos') == 'Registros, planes, porqué, personas y antojos. No se puede deshacer.', 'borrar todo: su aviso en la fila')
        bien &= comprobar(fila(p, 'Borrar todos mis datos').locator('.ajuste-nombre').evaluate("e => getComputedStyle(e).color") == 'rgb(168, 69, 43)', '«Borrar todos mis datos» va en terracota')
        bien &= comprobar(sin_desborde(p), 'nada se sale por los lados')
        p.locator('.yo .sec', has=p.locator('.sec-etiqueta', has_text=re.compile('^Mis datos$'))).scroll_into_view_if_needed()
        p.screenshot(path=str(CAPTURAS / '11_mis_datos.png'))
        bien &= comprobar(guardado(p) is None, 'mirar «Mis datos» no guarda nada')

    # ---- Guardar una copia
    COPIA_TEXTO = None
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**LLENO))
        p = abrir(s)
        antes = almacenamiento(p)
        ahora_ms = p.evaluate('Date.now()')
        with p.expect_download() as d:
            boton(p, 'Guardar una copia').click()
        descarga = d.value
        COPIA_TEXTO = pathlib.Path(descarga.path()).read_text(encoding='utf-8')
        copia = json.loads(COPIA_TEXTO)
        bien &= comprobar(descarga.suggested_filename == 'marea-copia-2026-11-28.json', f'se descarga «marea-copia-2026-11-28.json»: {descarga.suggested_filename}')
        bien &= comprobar(copia['app'] == 'marea-copia' and copia['version'] == 1 and copia['creada'] == '2026-11-28T20:30:01.000Z', f'la copia dice qué es, su versión y cuándo se creó: {copia["app"]}, {copia["version"]}, {copia["creada"]}')
        bien &= comprobar(sorted(copia['datos']) == sorted(CLAVES_COPIA) and 'ilegibles' not in copia, f'lleva las cinco claves del usuario: {sorted(copia["datos"])}')
        bien &= comprobar(copia['datos']['marea_entradas_v1'] == ENTRADAS_X and copia['datos']['marea_apoyo_v1'] == APOYO_X and copia['datos']['marea_rumbo_v1'] == RUMBO_X and copia['datos']['marea_chequeos_v1'] == CHEQUEOS_X, 'registros, apoyo, rumbo y chequeos, tal cual')
        bien &= comprobar(copia['datos']['marea_ajustes_v1'] == {**AJUSTES_X, 'ultimaCopia': ahora_ms}, 'los ajustes, tal cual y con la hora de la copia')
        bien &= comprobar('"sal"' not in COPIA_TEXTO and 'otra página' not in COPIA_TEXTO and 'viejo' not in COPIA_TEXTO, 'sin el PIN, sin lo de otras páginas y sin la app anterior')
        bien &= comprobar(aviso(p)[0] == 'Copia creada: marea-copia-2026-11-28.json. El navegador la guarda en las descargas.', f'aviso con el nombre del archivo ({aviso(p)[0]})')
        bien &= comprobar(limpio(tarjeta(p, 'Mis datos').locator('.copia-cuando').text_content()) == 'Última copia: hoy, 21:30.', 'la fila dice «Última copia: hoy, 21:30.»')
        despues = almacenamiento(p)
        cambiadas = sorted(k for k in set(antes) | set(despues) if antes.get(k) != despues.get(k))
        bien &= comprobar(cambiadas == ['marea_ajustes_v1'] and json.loads(despues['marea_ajustes_v1']) == {**AJUSTES_X, 'ultimaCopia': ahora_ms}, f'en el móvil solo cambia la hora de la última copia ({cambiadas})')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')
    # Con el almacenamiento lleno el archivo sale igualmente y se dice que no se pudo anotar la hora.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**LLENO, sin_guardar=True))
        p = abrir(s)
        with p.expect_download() as d:
            boton(p, 'Guardar una copia').click()
        bien &= comprobar(json.loads(pathlib.Path(d.value.path()).read_text(encoding='utf-8'))['datos']['marea_entradas_v1'] == ENTRADAS_X, 'sin poder guardar: el archivo sale igualmente')
        bien &= comprobar(aviso(p)[0] == 'Copia creada: marea-copia-2026-11-28.json. El navegador la guarda en las descargas. No se ha podido anotar la hora de la última copia.', 'y avisa de que no se ha podido anotar la hora')
        bien &= comprobar(limpio(tarjeta(p, 'Mis datos').locator('.copia-cuando').text_content()) == SIN_COPIA, 'y la fila sigue diciendo que no hay copia anotada')

    # ---- Recuperar de un archivo
    DESTINO = dict(entradas=[registro(ms(2026, 11, 1, 10))], ajustes={'habito': 'tabaco', 'intencion': 'observar', 'escala': 'n'},
                   otros={'marea_pin_v1': PIN_X, 'otra_pagina_clave': 'intacta', 'registro_settings_v1': '{"viejo":true}'})
    COPIA = json.loads(COPIA_TEXTO)
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**DESTINO))
        p = abrir(s)
        antes = almacenamiento(p)
        boton(p, 'Recuperar de un archivo').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Recuperar una copia', 'la hoja se llama «Recuperar una copia»')
        bien &= comprobar(limpio(h.locator('.confirmar-texto').inner_text()) == 'Elige un archivo de copia. Lo que hay ahora en este móvil se sustituye por lo que traiga el archivo.', 'dice que lo de ahora se sustituye')
        bien &= comprobar(limpio(h.locator('.confirmar-nota').inner_text()) == 'Si dudas, guarda antes una copia de lo de ahora.', 'y la nota «Si dudas, guarda antes…»')
        bien &= comprobar([limpio(b.text_content()) for b in h.locator('.confirmar-botones button').all()] == ['Cancelar', 'Elegir archivo…'], 'dos botones: «Cancelar» y «Elegir archivo…»')
        p.screenshot(path=str(CAPTURAS / '11_recuperar.png'))
        boton(p, 'Cancelar', h).click()
        esperar_cierre(p)
        bien &= comprobar(almacenamiento(p) == antes and aviso(p) == (None, None), 'Cancelar: no cambia nada y no avisa')
        bien &= comprobar(p.locator('input[type="file"]').count() == 0, 'y no deja ningún selector de archivos suelto en la página')

        # Lo que se rechaza: se dice dentro de la hoja, la hoja sigue abierta y el móvil queda igual.
        boton(p, 'Recuperar de un archivo').click()
        esperar_hoja(p)
        rechazos = [
            ('un texto que no es JSON', 'esto no es json', 'ilegible'),
            ('un JSON que no es un objeto', '[1, 2, 3]', 'formato'),
            ('la copia de la app anterior («Registro»)', json.dumps({'app': 'registro-backup', 'version': 1, 'exportedAt': '2026-01-01', 'entries': [], 'settings': {}}), 'antigua'),
            ('una copia de una versión más nueva', json.dumps({**COPIA, 'version': 2}), 'nueva'),
            ('otra aplicación', json.dumps({**COPIA, 'app': 'otra'}), 'formato'),
            ('datos con la forma cambiada (los registros como objeto)', json.dumps({**COPIA, 'datos': {**COPIA['datos'], 'marea_entradas_v1': {}}}), 'formato'),
            ('datos sin ninguna clave de Marea (vaciaría el móvil)', json.dumps({**COPIA, 'datos': {'marea_pin_v1': {'sal': 'x'}, 'otra': 1}}), 'formato'),
        ]
        for nombre, contenido, motivo in rechazos:
            pedir_archivo(p, contenido)
            texto = error_de_hoja(p)
            bien &= comprobar(texto == MSG_RECUPERAR[motivo] and p.locator('dialog.hoja[open]').count() == 1 and almacenamiento(p) == antes and aviso(p) == (None, None), f'rechaza {nombre}: «{texto}»')
        bien &= comprobar(hoja(p).locator('.hoja-error').get_attribute('role') == 'alert', 'el error se anuncia a los lectores de pantalla (role alert)')
        p.screenshot(path=str(CAPTURAS / '11_recuperar_error.png'))
        # Se cuentan las lecturas de archivos para saber que el enorme se rechaza por su tamaño, sin leerlo entero en memoria.
        p.evaluate("""() => {
            window.__lecturas = 0;
            const contar = (proto, nombre) => { const original = proto[nombre]; proto[nombre] = function (...argumentos) { window.__lecturas += 1; return original.apply(this, argumentos); }; };
            contar(Blob.prototype, 'text'); contar(Blob.prototype, 'arrayBuffer'); contar(FileReader.prototype, 'readAsText');
        }""")
        pedir_archivo(p, b' ' * (25 * 1024 * 1024 + 1))
        texto = error_de_hoja(p)
        bien &= comprobar(texto == MSG_RECUPERAR['grande'] and almacenamiento(p) == antes and p.evaluate('window.__lecturas') == 0, f'rechaza un archivo enorme sin abrirlo: «{texto}» ({p.evaluate("window.__lecturas")} lecturas)')
        pedir_archivo(p, 'esto no es json')
        bien &= comprobar(error_de_hoja(p) == MSG_RECUPERAR['ilegible'] and p.evaluate('window.__lecturas') == 1, 'y el contador de lecturas funciona: un archivo normal sí se lee, una vez')
        with p.expect_file_chooser() as fc:
            boton(p, 'Elegir archivo…', hoja(p)).click()
        bien &= comprobar(limpio(hoja(p).locator('.hoja-error').inner_text()) == '', 'al volver a pulsar «Elegir archivo…» se borra el error anterior')
        fc.value.set_files([])
        p.wait_for_timeout(300)
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 1 and almacenamiento(p) == antes and aviso(p) == (None, None), 'si se cancela el selector de archivos no pasa nada')

        # La buena.
        pedir_archivo(p, COPIA_TEXTO, 'marea-copia-2026-11-28.json')
        esperar_cierre(p)
        bien &= comprobar(aviso(p)[0] == 'Copia recuperada. Ahora ves lo que traía el archivo.', f'copia buena: se cierra la hoja y avisa ({aviso(p)[0]})')
        despues = almacenamiento(p)
        bien &= comprobar(all(json.loads(despues[k]) == COPIA['datos'][k] for k in CLAVES_COPIA), 'las cinco claves son ahora las de la copia')
        bien &= comprobar(despues['marea_pin_v1'] == PIN_X and despues['otra_pagina_clave'] == 'intacta' and despues['registro_settings_v1'] == '{"viejo":true}' and 'marea_pin_v1' in despues, 'el PIN de este móvil, lo de otras páginas y la app anterior, sin tocar')
        bien &= comprobar(sorted(k for k in despues if k.startswith('marea_')) == sorted(CLAVES_COPIA + ['marea_pin_v1']), 'no queda nada de Marea que no sea de la copia (más el PIN)')
        bien &= comprobar(valor_de(p, 'Hábito activo') == 'Alcohol' and valor_de(p, 'Intención') == 'Moderar', 'Yo vuelve a leer: hábito e intención de la copia')
        bien &= comprobar(escala_css(p) == ['1.3', '20.8px'] and pulsadas(grupo(p, 'Tamaño del texto')) == ['Muy grande'], 'el tamaño del texto de la copia se aplica al momento')
        bien &= comprobar(discreto_en_raiz(p) and activo(p, 'Modo discreto') and activo(p, 'Guiños (humor)'), 'el modo discreto y los guiños de la copia, también')
        bien &= comprobar(valor_de(p, 'Personas de confianza') == '1 de 3 · se gestionan en Apoyo' and valor_de(p, 'Borrar «Mis antojos»') == '2 guardados en este móvil', 'personas y antojos de la copia')
        bien &= comprobar(limpio(tarjeta(p, 'Mis datos').locator('.copia-cuando').text_content()) == 'Última copia: hoy, 21:30.', 'y «Última copia» es la de la copia recuperada')
        ir_a(p, 'apoyo')
        bien &= comprobar(p.locator('.persona', has_text='Ana (ejemplo)').count() >= 1 or 'Ana (ejemplo)' in limpio(p.locator('.apoyo').inner_text()), 'en Apoyo está la persona de confianza de la copia')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')
    # Una copia con algo ilegible: lo ilegible no se pierde ni vuelve a su clave.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**{**DESTINO, 'otros': {**DESTINO['otros'], 'marea_chequeos_v1': '[roto'}}))
        p = abrir(s)
        boton(p, 'Recuperar de un archivo').click()
        esperar_hoja(p)
        pedir_archivo(p, COPIA_TEXTO)
        esperar_cierre(p)
        despues = almacenamiento(p)
        bien &= comprobar(despues.get('marea_ilegible_marea_chequeos_v1') == '[roto' and json.loads(despues['marea_chequeos_v1']) == CHEQUEOS_X, 'lo ilegible que había se guarda aparte antes de sustituirlo (los datos no se limpian solos)')
    # Sin poder guardar: se dice y el móvil queda igual.
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**DESTINO, sin_guardar=True))
        p = abrir(s)
        antes = almacenamiento(p)
        boton(p, 'Recuperar de un archivo').click()
        esperar_hoja(p)
        pedir_archivo(p, COPIA_TEXTO)
        texto = error_de_hoja(p)
        bien &= comprobar(texto == MSG_RECUPERAR['no-guardado'] and almacenamiento(p) == antes and p.locator('dialog.hoja[open]').count() == 1, f'sin poder guardar: lo dice dentro de la hoja y todo queda igual («{texto}»)')

    # ---- Borrar «Mis antojos» (los del hábito activo)
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**LLENO))
        p = abrir(s)
        antes = almacenamiento(p)
        bien &= comprobar(valor_de(p, 'Borrar «Mis antojos»') == '2 guardados en este móvil', 'con 2 antojos del hábito activo: «2 guardados en este móvil» (el de Tabaco no cuenta)')
        fila(p, 'Borrar «Mis antojos»').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Borrar «Mis antojos»', 'hoja «Borrar «Mis antojos»»')
        bien &= comprobar(limpio(h.locator('.confirmar-texto').inner_text()) == 'Se quitan de este móvil las 2 esperas guardadas, con su día, su hora y cómo acabaron.', 'dice cuántas se quitan')
        bien &= comprobar(limpio(h.locator('.confirmar-nota').inner_text()) == 'No se puede deshacer. Si guardaste una copia de seguridad, siguen en ella. Los de otros hábitos no se tocan.', 'la nota avisa de que no se deshace y de que los de otros hábitos no se tocan')
        bien &= comprobar([limpio(b.text_content()) for b in h.locator('.confirmar-botones button').all()] == ['Cancelar', 'Borrar mis antojos'], 'botones «Cancelar» y «Borrar mis antojos»')
        bien &= comprobar(h.locator('.confirmar-ir').evaluate("e => getComputedStyle(e).borderTopColor + ' ' + getComputedStyle(e).color") == 'rgb(168, 69, 43) rgb(168, 69, 43)', 'el botón de borrar lleva contorno terracota')
        p.screenshot(path=str(CAPTURAS / '11_borrar_antojos.png'))
        boton(p, 'Cancelar', h).click()
        esperar_cierre(p)
        bien &= comprobar(almacenamiento(p) == antes and aviso(p) == (None, None), 'Cancelar: no se quita nada')
        fila(p, 'Borrar «Mis antojos»').click()
        esperar_hoja(p)
        boton(p, 'Borrar mis antojos', hoja(p)).click()
        esperar_cierre(p)
        bien &= comprobar(aviso(p)[0] == 'Antojos borrados de este móvil.', f'avisa de lo hecho ({aviso(p)[0]})')
        despues = almacenamiento(p)
        apoyo = json.loads(despues['marea_apoyo_v1'])
        bien &= comprobar([a['id'] for a in apoyo['antojos']] == ['n3'] and apoyo['personas'] == [ANA] and apoyo['resumen'] == APOYO_X['resumen'], 'solo quedan los de otros hábitos; personas y resumen, intactos')
        bien &= comprobar(all(despues[k] == antes[k] for k in antes if k != 'marea_apoyo_v1'), 'el resto de lo guardado, igual')
        bien &= comprobar(valor_de(p, 'Borrar «Mis antojos»') == 'No hay ninguno guardado', 'la fila dice «No hay ninguno guardado»')
        fila(p, 'Borrar «Mis antojos»').click()
        bien &= comprobar(aviso(p)[0] == 'No hay ningún antojo guardado.' and p.locator('dialog.hoja[open]').count() == 0, 'sin antojos, tocar la fila solo avisa («No hay ningún antojo guardado.»)')
        fila(p, 'Hábito activo').click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Tabaco o vapeo').click()
        esperar_cierre(p)
        bien &= comprobar(valor_de(p, 'Borrar «Mis antojos»') == '1 guardado en este móvil', 'con Tabaco, «1 guardado en este móvil» (en singular)')
        p.clock.run_for(5000)
        fila(p, 'Borrar «Mis antojos»').click()
        esperar_hoja(p)
        bien &= comprobar(limpio(hoja(p).locator('.confirmar-texto').inner_text()) == 'Se quita de este móvil la espera guardada, con su día, su hora y cómo acabó.' and limpio(hoja(p).locator('.confirmar-nota').inner_text()) == 'No se puede deshacer. Si guardaste una copia de seguridad, siguen en ella.', 'en singular, y sin la frase de otros hábitos cuando no hay otros')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**LLENO, sin_guardar=True))
        p = abrir(s)
        antes = almacenamiento(p)
        fila(p, 'Borrar «Mis antojos»').click()
        esperar_hoja(p)
        boton(p, 'Borrar mis antojos', hoja(p)).click()
        texto = error_de_hoja(p)
        bien &= comprobar(texto == 'No se ha podido borrar: el navegador no deja a la app cambiar lo guardado. No se ha quitado nada.' and almacenamiento(p) == antes and p.locator('dialog.hoja[open]').count() == 1, f'sin poder guardar: lo dice en la hoja y no se quita nada («{texto}»)')

    # ---- Borrar todos mis datos
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**LLENO))
        p = abrir(s)
        antes = almacenamiento(p)
        fila(p, 'Borrar todos mis datos').click()
        esperar_hoja(p)
        h = hoja(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Borrar todos mis datos', 'hoja «Borrar todos mis datos»')
        bien &= comprobar(limpio(h.locator('.confirmar-texto').inner_text()) == 'Se borran de este móvil tus registros, estimaciones, planes, tu porqué, tus personas de confianza y tus antojos guardados.', 'dice qué se borra')
        bien &= comprobar(limpio(h.locator('.confirmar-nota').inner_text()) == 'No se puede deshacer. Si tienes una copia de seguridad, podrás recuperarla.', 'y que no se deshace')
        bien &= comprobar([limpio(b.text_content()) for b in h.locator('.confirmar-botones button').all()] == ['Cancelar', 'Borrar todo'], 'botones «Cancelar» y «Borrar todo»')
        bien &= comprobar(h.locator('.guino').count() == 0, 'en el borrado no hay Guiño (aunque estén encendidos)')
        p.screenshot(path=str(CAPTURAS / '11_borrar_todo.png'))
        boton(p, 'Cancelar', h).click()
        esperar_cierre(p)
        bien &= comprobar(almacenamiento(p) == antes and aviso(p) == (None, None), 'Cancelar: no se borra nada')
        p.keyboard.press('Escape')
        fila(p, 'Borrar todos mis datos').click()
        esperar_hoja(p)
        p.keyboard.press('Escape')
        esperar_cierre(p)
        bien &= comprobar(almacenamiento(p) == antes, 'cerrar la hoja con Escape tampoco borra nada')
        fila(p, 'Borrar todos mis datos').click()
        esperar_hoja(p)
        boton(p, 'Borrar todo', hoja(p)).click()
        esperar_cierre(p)
        bien &= comprobar(aviso(p)[0] == 'Datos borrados de este móvil.', f'avisa de lo hecho ({aviso(p)[0]})')
        despues = almacenamiento(p)
        bien &= comprobar(not any(k.startswith('marea_') or k.startswith('registro_') for k in despues), f'no queda nada de Marea ni de «Registro»: {sorted(despues)}')
        bien &= comprobar(despues.get('otra_pagina_clave') == 'de otra página', 'lo de otras páginas del mismo origen no se toca')
        bien &= comprobar(valor_de(p, 'Hábito activo') == 'Alcohol' and valor_de(p, 'Intención') == 'Observar' and valor_de(p, 'Borrar «Mis antojos»') == 'No hay ninguno guardado', 'Yo vuelve a los ajustes de serie')
        bien &= comprobar(escala_css(p) == ['1', '16px'] and not discreto_en_raiz(p) and not activo(p, 'Modo discreto') and not activo(p, 'Guiños (humor)'), 'el tamaño del texto y el modo discreto vuelven a lo de serie')
        bien &= comprobar(limpio(tarjeta(p, 'Mis datos').locator('.copia-cuando').text_content()) == SIN_COPIA, 'y «Última copia» vuelve a «Todavía no has guardado ninguna copia.»')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(**LLENO, sin_borrar=True))
        p = abrir(s)
        antes = almacenamiento(p)
        fila(p, 'Borrar todos mis datos').click()
        esperar_hoja(p)
        boton(p, 'Borrar todo', hoja(p)).click()
        texto = error_de_hoja(p)
        bien &= comprobar(texto == 'No se ha podido borrar todo: puede que quede algo guardado. Vuelve a intentarlo.' and p.locator('dialog.hoja[open]').count() == 1 and aviso(p) == (None, None), f'si falla el borrado: lo dice en la hoja y no avisa de nada hecho («{texto}»)')

    # ======================================================================
    # 12. Acerca de: «Ciencia en la app» (la lista de fichas) y «Referencias y DOI»
    # ======================================================================
    FECHA_REF = '26 nov 2026'
    INSIGNIA_REF = f'Referencias comprobadas · {FECHA_REF}'
    SUB_LISTA = 'Las ideas de las que sale lo que ves. Cada una dice de dónde viene y lo que no dice.'
    SUB_REFS = 'Las fuentes de las fichas, con su identificador cuando se pudo comprobar. Tocar uno abre su página en el navegador, solo si tú lo pulsas.'
    NOTA_REFS = 'Comprobadas el 26 nov 2026 contra una ficha, un resumen o el propio texto, en la revista, en una biblioteca o en una web oficial. No se han leído los artículos completos. Lo que no se pudo comprobar (algunos DOI y números) no se muestra. Los datos de «Ayuda profesional» llevan su fuente en su propia ventana.'
    SALUD_PENDIENTE = 'Los textos de salud siguen pendientes de revisión profesional.'
    FICHAS_ALCOHOL = [
        'Reactividad a señales', 'Recuerdo frente a registro', 'Motivación propia (autodeterminación)', 'Intenciones «si pasa X, hago Y»',
        'Recompensas y motivación propia', 'Metas propias y revisión', 'Surf del impulso', 'Entrenamiento para familiares (CRAFT)',
        'Dejar el alcohol de golpe', 'Efecto de violación de la abstinencia', 'Ambivalencia (entrevista motivacional)',
    ]
    SOLO_ALCOHOL = ('Entrenamiento para familiares (CRAFT)', 'Dejar el alcohol de golpe')
    FICHAS_OTROS = [t for t in FICHAS_ALCOHOL if t not in SOLO_ALCOHOL]

    def abrir_ciencia(p):
        fila(p, 'Ciencia en la app').click()
        esperar_hojas(p, 1)
        return hoja(p)

    def nombres_de_fila(h):
        return [limpio(x.text_content()) for x in h.locator('.ajuste-nombre').all()]

    # ---- La fila en la tarjeta, la lista y las fichas
    with navegador(base) as s:
        p = abrir(s)
        acerca = tarjeta(p, 'Acerca de')
        bien &= comprobar(acerca.locator('.ajuste-fila').count() == 1 and valor_de(p, 'Ciencia en la app') == 'Las ideas de las que sale lo que ves, con su fuente', '«Acerca de» tiene la fila «Ciencia en la app» con su explicación')
        y_fila = fila(p, 'Ciencia en la app').bounding_box()['y']
        y_marea = acerca.locator('.sec-titulo', has_text=re.compile('^Marea$')).bounding_box()['y']
        y_estado = acerca.locator('#estado').bounding_box()['y']
        bien &= comprobar(y_fila < y_marea < y_estado, 'la fila va arriba; luego «Marea» y la línea de versión (que no se mueve)')
        bien &= comprobar(limpio(acerca.locator('.sec-texto').nth(1).text_content()) == 'Es una herramienta de autoconocimiento: no diagnostica ni sustituye a un profesional.', 'y se conserva «no diagnostica ni sustituye a un profesional»')

        h = abrir_ciencia(p)
        bien &= comprobar(limpio(h.locator('.insignia-verde').inner_text()) == INSIGNIA_REF, f'la lista lleva la insignia «{INSIGNIA_REF}»')
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Ciencia en la app' and limpio(h.locator('.hoja-sub').inner_text()) == SUB_LISTA, 'título «Ciencia en la app» y su subtítulo')
        nombres = nombres_de_fila(h)
        bien &= comprobar(nombres == FICHAS_ALCOHOL, f'con alcohol salen las 11 fichas, en su orden: {nombres}')
        bien &= comprobar(boton(p, 'Ver todas las referencias, con su DOI', h).count() == 1 and limpio(h.locator('.sec-texto').last.text_content()) == SALUD_PENDIENTE, '«Ver todas las referencias, con su DOI» y «Los textos de salud siguen pendientes…»')
        bien &= comprobar(boton(p, 'Cerrar', h).count() == 1, 'y «Cerrar»')
        p.screenshot(path=str(CAPTURAS / '12_ciencia_lista.png'))
        bien &= comprobar(guardado(p) is None and s.fuera_de_origen() == [], 'abrir la lista no guarda nada ni pide nada a la red')

        # Cada ficha se abre encima de la lista y, al cerrarla, la lista sigue ahí.
        datos = p.evaluate("import('/js/ciencia-datos.js').then((m) => ({ fichas: m.FICHAS, orden: m.ORDEN_FICHAS }))")
        for clave in datos['orden']:
            ficha = datos['fichas'][clave]
            fila_ficha = hoja(p).locator('.ajuste-fila', has=p.locator('.ajuste-nombre', has_text=re.compile(f'^{re.escape(ficha["title"])}$')))
            fila_ficha.click()
            esperar_hojas(p, 2)
            f = hoja(p)
            rotulos = [limpio(x.text_content()) for x in f.locator('.mini-etiqueta').all()]
            parrafos = [limpio(x.text_content()) for x in f.locator('.hoja-bloque p').all()]
            esperado = [limpio(ficha['idea']), limpio(ficha['use']), limpio(ficha['source']), limpio(ficha['limit'])]
            ok = (limpio(f.locator('.hoja-titulo').inner_text()) == '¿De qué ciencia sale esto?' and limpio(f.locator('.hoja-subtitulo-marino').inner_text()) == ficha['title']
                  and rotulos == ['La idea', 'Cómo la usa la app', 'De dónde viene', 'Lo que no dice'] and parrafos == esperado and all(parrafos))
            boton(p, 'Volver a la lista', f).click()
            p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1")
            volvio = limpio(hoja(p).locator('.hoja-titulo').inner_text()) == 'Ciencia en la app'
            bien &= comprobar(ok and volvio, f'ficha «{ficha["title"]}»: se abre encima con sus cuatro bloques (idea, uso, de dónde viene y lo que no dice) y al cerrarla sigue la lista')
        # Una ficha por dentro: lo que dice que NO dice (principio 7), tal cual, en una ficha concreta.
        hoja(p).locator('.ajuste-fila', has=p.locator('.ajuste-nombre', has_text=re.compile('^Surf del impulso$'))).click()
        esperar_hojas(p, 2)
        bien &= comprobar(limpio(hoja(p).locator('.hoja-bloque').nth(3).locator('p').text_content()).startswith('No promete que el antojo desaparezca'), '«Surf del impulso» dice lo que no dice: «No promete que el antojo desaparezca…»')
        p.keyboard.press('Escape')
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1")
        bien &= comprobar(limpio(hoja(p).locator('.hoja-titulo').inner_text()) == 'Ciencia en la app', 'Escape cierra solo la ficha de arriba; la lista sigue')
        boton(p, 'Cerrar', hoja(p)).click()
        esperar_cierre(p)
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')

    # ---- Con otros hábitos no salen las dos fichas del alcohol; y la lista sigue al hábito de ese momento
    for habito in ('tabaco', 'juego', 'otro'):
        with navegador(base) as s:
            s.contexto.add_init_script(sembrar(ajustes={'habito': habito}))
            p = abrir(s)
            h = abrir_ciencia(p)
            nombres = nombres_de_fila(h)
            bien &= comprobar(nombres == FICHAS_OTROS, f'hábito «{habito}»: 9 fichas, sin CRAFT ni «Dejar el alcohol de golpe» ({len(nombres)})')
    with navegador(base) as s:
        p = abrir(s)
        fila(p, 'Hábito activo').click()
        esperar_hoja(p)
        hoja(p).locator('.fila-opcion', has_text='Tabaco o vapeo').click()
        esperar_cierre(p)
        bien &= comprobar(nombres_de_fila(abrir_ciencia(p)) == FICHAS_OTROS, 'si cambias de hábito en Yo, la lista ya es la del nuevo hábito')

    # ---- «Referencias y DOI»
    with navegador(base) as s:
        p = abrir(s)
        abrir_ciencia(p)
        boton(p, 'Ver todas las referencias, con su DOI', hoja(p)).click()
        esperar_hojas(p, 2)
        r = hoja(p)
        bien &= comprobar(limpio(r.locator('.insignia-verde').inner_text()) == INSIGNIA_REF and limpio(r.locator('.hoja-titulo').inner_text()) == 'Referencias y DOI' and limpio(r.locator('.hoja-sub').inner_text()) == SUB_REFS, 'título, insignia y subtítulo (el aviso de que solo se abre si tú lo pulsas)')
        etiquetas = [limpio(x.text_content()) for x in r.locator('.refs-seccion > .mini-etiqueta').all()]
        bien &= comprobar(etiquetas == ['Libros y artículos científicos', 'Páginas de revistas y organismos de salud'], f'dos secciones: {etiquetas}')
        todas = p.evaluate("import('/js/referencias-datos.js').then((m) => m.REFERENCIAS)")
        bien &= comprobar(r.locator('.ref').count() == len(todas) and len(todas) > 20, f'salen todas las fuentes: {r.locator(".ref").count()} de {len(todas)}')
        bien &= comprobar('undefined' not in limpio(r.inner_text()) and 'null' not in limpio(r.inner_text()), 'no sale ningún «undefined» (todos los «Se usa en» tienen nombre)')
        sin_id = r.locator('.ref', has=p.locator('.ref-sin-id')).count()
        con_id = r.locator('.ref', has=p.locator('a.ref-id')).count()
        bien &= comprobar(sin_id + con_id == len(todas) and sin_id == sum(1 for x in todas if not x['ids']) and sin_id > 0, f'cada fuente trae su identificador o dice «Sin identificador comprobado» ({con_id} con, {sin_id} sin)')
        bien &= comprobar(all(limpio(x.text_content()) == 'Sin identificador comprobado' for x in r.locator('.ref-sin-id').all()) and all(limpio(x.text_content()).startswith('Se usa en: ') for x in r.locator('.ref-usos').all()), 'los textos fijos de cada fuente («Sin identificador comprobado», «Se usa en: …»)')
        marlatt = r.locator('.ref', has_text='Marlatt, G. A. y Gordon, J. R. (eds.) (1985)')
        bien &= comprobar(marlatt.locator('a').count() == 0 and limpio(marlatt.locator('.ref-sin-id').text_content()) == 'Sin identificador comprobado' and limpio(marlatt.locator('.ref-usos').text_content()) == 'Se usa en: Efecto de violación de la abstinencia; Surf del impulso', 'Marlatt y Gordon (1985): sin identificador comprobado, y dónde se usa')
        carter = r.locator('.ref', has_text='Carter, B. L. y Tiffany, S. T. (1999)')
        enlaces_carter = [(limpio(a.text_content()), a.get_attribute('href')) for a in carter.locator('a.ref-id').all()]
        bien &= comprobar(enlaces_carter == [('DOI 10.1046/j.1360-0443.1999.9433273.x', 'https://doi.org/10.1046/j.1360-0443.1999.9433273.x'), ('PMID 10605857', 'https://pubmed.ncbi.nlm.nih.gov/10605857/')], f'Carter y Tiffany (1999): un enlace por identificador, DOI y PMID ({enlaces_carter})')
        gollwitzer = r.locator('a.ref-id', has_text='DOI 10.1016/S0065-2601(06)38002-1')
        bien &= comprobar(gollwitzer.get_attribute('href') == 'https://doi.org/10.1016/S0065-2601(06)38002-1', 'DOI con paréntesis y mayúsculas, tal cual')
        medline = r.locator('a.ref-id', has_text='medlineplus.gov/ency/article/000766.htm')
        bien &= comprobar(medline.get_attribute('href') == 'https://medlineplus.gov/ency/article/000766.htm', 'las páginas web: se enseña la dirección y se abre con https://')
        enlaces = r.locator('a.ref-id')
        malos = [a.get_attribute('href') for a in enlaces.all() if not (a.get_attribute('href') or '').startswith('https://') or a.get_attribute('target') != '_blank' or 'noopener' not in (a.get_attribute('rel') or '') or 'noreferrer' not in (a.get_attribute('rel') or '')]
        bien &= comprobar(enlaces.count() > 20 and malos == [], f'todos los enlaces son https, se abren aparte y sin pasar la dirección de la app ({enlaces.count()} enlaces; mal: {malos})')
        sin_descripcion = p.evaluate("""() => [...document.querySelectorAll('dialog.hoja[open] a.ref-id')].filter((a) => { const d = document.getElementById(a.getAttribute('aria-describedby')); return !d || !d.classList.contains('ref-cita') || d.closest('.ref') !== a.closest('.ref'); }).map((a) => a.textContent)""")
        ids_repetidos = p.evaluate("(() => { const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); return ids.length - new Set(ids).size; })()")
        bien &= comprobar(sin_descripcion == [] and ids_repetidos == 0, f'cada enlace apunta (aria-describedby) a la cita de su propia fuente para los lectores de pantalla, sin ids repetidos ({sin_descripcion}, {ids_repetidos})')
        pies = [limpio(x.text_content()) for x in r.locator('.hoja-cuerpo > .sec-texto').all()]
        bien &= comprobar(pies == [NOTA_REFS, SALUD_PENDIENTE], f'el pie dice cuándo y cómo se comprobó, y que los textos de salud siguen pendientes ({[x[:30] for x in pies]})')
        p.screenshot(path=str(CAPTURAS / '12_referencias.png'))
        r.evaluate("e => { e.scrollTop = 99999; }")
        p.screenshot(path=str(CAPTURAS / '12_referencias_abajo.png'))
        bien &= comprobar(s.fuera_de_origen() == [] and s.errores == [], f'abrir las referencias no pide nada a la red ({s.fuera_de_origen()}, {s.errores})')
        # Solo si se pulsa un identificador se sale a su página: una sola petición, la de esa página, sin la dirección de la app.
        pedidas = []
        def atajar(ruta):
            pedidas.append((ruta.request.url, ruta.request.headers.get('referer')))
            ruta.abort()
        s.contexto.route(re.compile(r'^https://(?!127\.0\.0\.1)'), atajar)
        with s.contexto.expect_page() as nueva:
            r.locator('a.ref-id', has_text='PMID 10890810').click()
        nueva.value.wait_for_timeout(300)
        nueva.value.close()
        bien &= comprobar(pedidas == [('https://pubmed.ncbi.nlm.nih.gov/10890810/', None)], f'al pulsar «PMID 10890810» se pide solo su página de PubMed, sin referente ({pedidas})')
        bien &= comprobar(p.locator('dialog.hoja[open]').count() == 2 and guardado(p) is None, 'y la app queda como estaba: las dos hojas abiertas y nada guardado')
        boton(p, 'Volver a la lista', r).click()
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1")
        bien &= comprobar(limpio(hoja(p).locator('.hoja-titulo').inner_text()) == 'Ciencia en la app', '«Volver a la lista» cierra las referencias y deja la lista')

    # ======================================================================
    # 13. Mis registros: la lista por días, los periodos marcados y quitar con confirmación
    # ======================================================================
    SUB_REG = 'Lo que has anotado en este móvil, por días. Si te equivocaste, puedes quitar un registro.'
    NOTA_FINAL_REG = 'Un día sin registros se confirma solo cuando pasan 42 h desde que acabó, y siempre «según tus datos»: la app no sabe si no hubo consumo o si no lo anotaste. Nunca lo declaras tú.'
    NOTA_QUITAR_REG = 'No se puede deshacer. Si guardaste una copia de seguridad, sigue en ella. Si te equivocaste con la hora, quita el registro y anota otro con retraso.'
    NOTA_QUITAR_PER = 'No se puede deshacer. Si guardaste una copia de seguridad, sigue en ella. Si te equivocaste, puedes volver a marcar el periodo.'
    NO_SE_PUDO_QUITAR = 'No se ha podido quitar: el navegador no deja a la app cambiar lo guardado. No se ha quitado nada.'
    DIA_CONFIRMADO = 'Día confirmado, según tus datos · automático.'
    DIA_MARCADO = 'Sin registros. Marcaste un periodo que incluye este día.'

    def reg(id_, ts, animo=None, origen='exacta', habito='alcohol'):
        return {'id': id_, 'tipo': 'registro', 'habito': habito, 'ts': ts, 'origen': origen, 'animo': animo}

    def per(id_, desde, hasta, cantidad, ts, habito='alcohol'):
        return {'id': id_, 'tipo': 'hueco' if cantidad is None else 'periodo', 'habito': habito, 'ts': ts, 'desde': desde, 'hasta': hasta, 'cantidad': cantidad}

    ENTRADAS_R = [
        reg('r1', ms(2026, 11, 28, 19, 5), 'normal'), reg('r2', ms(2026, 11, 28, 20, 20)),
        reg('r3', ms(2026, 11, 27, 21, 15), 'tenso', 'aproximada'),
        reg('r4', ms(2026, 11, 25, 22, 10), 'mal'), reg('r5', ms(2026, 11, 25, 20, 40), 'bien'),
        reg('r6', ms(2026, 11, 20, 18, 55), 'bien'),
        reg('t1', ms(2026, 11, 27, 9, 0), None, 'exacta', 'tabaco'),
        per('p1', ms(2026, 11, 24), ms(2026, 11, 25), 2, ms(2026, 11, 25, 10)),
        per('p2', ms(2026, 11, 22, 19, 30), ms(2026, 11, 22, 21, 30), None, ms(2026, 11, 23, 9)),
        per('p3', ms(2026, 11, 10), ms(2026, 11, 12), 9, ms(2026, 11, 13, 9)),
    ]
    CABECERAS_7 = ['Hoy · sáb 28 nov', 'Ayer · vie 27 nov', 'Jue 26 nov', 'Mié 25 nov', 'Mar 24 nov', 'Lun 23 nov', 'Dom 22 nov']

    def esperar_quitado(p):
        """Tras pulsar «Quitar» en la confirmación: espera a que se cierre y a que la lista se haya repintado con su aviso (el cierre y el repintado van en dos momentos)."""
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1 && document.querySelector('dialog.hoja[open] .registros-estado').textContent !== ''")

    def abrir_registros(p):
        fila(p, 'Mis registros').click()
        esperar_hojas(p, 1)
        return hoja(p)

    def dias_de(h):
        """[(cabecera, cuenta, [filas: (hora, etiqueta, sub, botón), …], nota)] de la hoja."""
        return h.evaluate("""e => [...e.querySelectorAll('.registros > .reg-dia')].filter((d) => d.querySelector('.reg-dia-titulo')).map((d) => [
            d.querySelector('.reg-dia-titulo').textContent.trim(), d.querySelector('.reg-dia-cuenta').textContent.trim(),
            [...d.querySelectorAll('.reg-fila')].map((f) => [f.querySelector('.reg-hora').textContent.trim(), f.querySelector('.reg-nombre').textContent.trim(), f.querySelector('.reg-sub').textContent.trim(), f.querySelector('.reg-quitar').getAttribute('aria-label')]),
            (d.querySelector('.reg-nota') || {textContent: ''}).textContent.trim()])""")

    def periodos_de(h):
        return h.evaluate("""e => [...e.querySelectorAll('.registros > .reg-dia')].filter((d) => !d.querySelector('.reg-dia-titulo')).flatMap((d) => [...d.querySelectorAll('.reg-fila')].map((f) => [f.querySelector('.reg-nombre').textContent.trim(), f.querySelector('.reg-sub').textContent.trim(), f.querySelector('.reg-quitar').getAttribute('aria-label')]))""")

    def entradas_guardadas(p):
        return p.evaluate("JSON.parse(localStorage.getItem('marea_entradas_v1') || '[]')")

    # ---- La fila de Yo, arriba de «Mis datos»
    with navegador(base) as s:
        p = abrir(s)
        y_fila = fila(p, 'Mis registros').bounding_box()['y']
        y_copia = tarjeta(p, 'Mis datos').locator('.sec-titulo', has_text=re.compile('^Copia de seguridad$')).bounding_box()['y']
        bien &= comprobar(y_fila < y_copia and valor_de(p, 'Mis registros') == 'Todavía no hay registros', 'sin datos: la fila «Mis registros» va arriba de «Mis datos» y dice «Todavía no hay registros»')
        h = abrir_registros(p)
        bien &= comprobar(limpio(h.locator('.hoja-titulo').inner_text()) == 'Mis registros' and limpio(h.locator('.hoja-sub').inner_text()) == SUB_REG, 'la hoja se llama «Mis registros» y explica que se puede quitar un registro')
        bien &= comprobar(limpio(h.locator('.reg-vacio-titulo').text_content()) == 'Sin registros' and limpio(h.locator('.reg-vacio p').text_content()) == 'Todavía no has registrado nada. Cuando lo hagas, aparecerá aquí, día a día.', 'estado vacío: «Sin registros» y su explicación')
        bien &= comprobar(h.locator('.reg-dia').count() == 0 and h.locator('.guino').count() == 0 and boton(p, 'Ver 7 días más', h).count() == 0, 'sin días, sin «Ver 7 días más» y sin Guiño (aquí se habla de quitar y el humor no entra en borrados)')
        p.screenshot(path=str(CAPTURAS / '13_registros_vacio.png'))
        bien &= comprobar(guardado(p) is None and s.errores == [] and s.fuera_de_origen() == [], 'ver el estado vacío no guarda nada ni pide nada a la red')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=ENTRADAS_R, ajustes={**SERIE}))
        p = abrir(s)
        bien &= comprobar(valor_de(p, 'Mis registros') == 'Tus registros por días, para revisar o quitar', 'con datos: «Tus registros por días, para revisar o quitar»')
        antes = almacenamiento(p)
        h = abrir_registros(p)
        dias = dias_de(h)
        bien &= comprobar([d[0] for d in dias] == CABECERAS_7, f'siete días, de hoy hacia atrás: {[d[0] for d in dias]}')
        bien &= comprobar([d[1] for d in dias] == ['2 registros', '1 registro', '', '2 registros', '', '', ''], f'cuántos registros tiene cada día: {[d[1] for d in dias]}')
        bien &= comprobar([[f[0] for f in d[2]] for d in dias] == [['19:05', '20:20'], ['21:15'], [], ['20:40', '22:10'], [], [], []], 'las filas de cada día van por hora')
        bien &= comprobar(dias[0][2][0][1:3] == ['Bebida', 'Ánimo: Normal'] and dias[0][2][1][1:3] == ['Bebida', 'Sin ánimo anotado'] and dias[1][2][0][1:3] == ['Bebida', 'Ánimo: Tenso · Hora aproximada'] and dias[3][2][0][2] == 'Ánimo: Bien', 'cada fila dice su ánimo, o «Sin ánimo anotado», y si la hora es aproximada')
        bien &= comprobar(dias[0][2][0][3] == 'Quitar el registro de las 19:05, Hoy · sáb 28 nov' and dias[1][2][0][3] == 'Quitar el registro de las 21:15, Ayer · vie 27 nov', 'cada botón «Quitar» dice de qué registro es (el nombre accesible empieza por «Quitar»)')
        bien &= comprobar([d[3] for d in dias] == ['', '', DIA_CONFIRMADO, '', DIA_MARCADO, DIA_CONFIRMADO, DIA_MARCADO], f'notas de los días sin registros: {[d[3] for d in dias]}')
        bien &= comprobar(h.locator('.reg-dia-titulo').first.evaluate("e => e.tagName") == 'H3', 'cada día es un encabezado (los lectores de pantalla saltan de día en día)')
        bien &= comprobar(periodos_de(h) == [['mar 24 nov', 'Estimación tuya: ~2 bebidas', 'Quitar la estimación: mar 24 nov'], ['dom 22 nov · 19:30–21:30', 'Sin cifra tuya: «No recuerdo cuánto»', 'Quitar el periodo: dom 22 nov · 19:30–21:30'], ['10–11 nov', 'Estimación tuya: ~9 bebidas', 'Quitar la estimación: 10–11 nov']], f'«Periodos que marcaste»: {periodos_de(h)}')
        bien &= comprobar(limpio(h.locator('.mini-etiqueta').text_content()) == 'Periodos que marcaste', 'con su rótulo')
        bien &= comprobar(boton(p, 'Ver 7 días más', h).count() == 1 and limpio(h.locator('.sec-texto').last.text_content()) == NOTA_FINAL_REG and boton(p, 'Cerrar', h).count() == 1, '«Ver 7 días más», la nota de las 42 h («según tus datos») y «Cerrar»')
        bien &= comprobar('Cigarrillo' not in limpio(h.inner_text()), 'lo de otros hábitos no sale (hay un registro de tabaco guardado y el hábito activo es alcohol)')
        p.screenshot(path=str(CAPTURAS / '13_registros.png'))
        bien &= comprobar(almacenamiento(p) == antes and s.fuera_de_origen() == [], 'mirar la lista no cambia nada de lo guardado ni pide nada a la red')

        # Ver 7 días más
        boton(p, 'Ver 7 días más', h).click()
        dias = dias_de(h)
        bien &= comprobar([d[0] for d in dias][-2:] == ['Sáb 21 nov', 'Vie 20 nov'] and len(dias) == 9 and dias[-1][1] == '1 registro' and dias[-2][3] == DIA_CONFIRMADO, f'«Ver 7 días más»: salen los dos días que faltan, hasta el primer registro ({[d[0] for d in dias][-3:]})')
        bien &= comprobar(boton(p, 'Ver 7 días más', h).count() == 0, 'y el botón desaparece porque no hay más')
        enfocado = p.evaluate("(document.activeElement.textContent || '').trim()")
        bien &= comprobar(enfocado == 'Sáb 21 nov', f'el foco pasa al primer día nuevo, porque el botón ya no existe ({enfocado})')
        boton(p, 'Cerrar', h).click()
        esperar_cierre(p)

    # ---- Quitar un registro
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=ENTRADAS_R, ajustes={**SERIE}))
        p = abrir(s)
        antes = almacenamiento(p)
        h = abrir_registros(p)
        h.get_by_role('button', name='Quitar el registro de las 19:05, Hoy · sáb 28 nov', exact=True).click()
        esperar_hojas(p, 2)
        c = hoja(p)
        bien &= comprobar(limpio(c.locator('.hoja-titulo').inner_text()) == 'Quitar este registro', 'la confirmación se llama «Quitar este registro»')
        bien &= comprobar(limpio(c.locator('.confirmar-texto').inner_text()) == 'Se quita el registro de las 19:05 (Hoy · sáb 28 nov) de este móvil y de tus gráficas.', 'dice qué registro se quita')
        bien &= comprobar(limpio(c.locator('.confirmar-nota').inner_text()) == NOTA_QUITAR_REG, 'y que no se deshace, que la copia de seguridad lo conserva y qué hacer si fue la hora')
        bien &= comprobar([limpio(b.text_content()) for b in c.locator('.confirmar-botones button').all()] == ['Cancelar', 'Quitar'], 'botones «Cancelar» y «Quitar»')
        p.screenshot(path=str(CAPTURAS / '13_quitar_registro.png'))
        boton(p, 'Cancelar', c).click()
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1")
        bien &= comprobar(almacenamiento(p) == antes and dias_de(hoja(p))[0][1] == '2 registros', 'Cancelar: no se quita nada')
        # Escape también cancela
        h.get_by_role('button', name='Quitar el registro de las 19:05, Hoy · sáb 28 nov', exact=True).click()
        esperar_hojas(p, 2)
        p.keyboard.press('Escape')
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1")
        bien &= comprobar(almacenamiento(p) == antes, 'Escape tampoco quita nada')
        h.get_by_role('button', name='Quitar el registro de las 19:05, Hoy · sáb 28 nov', exact=True).click()
        esperar_hojas(p, 2)
        boton(p, 'Quitar', hoja(p)).click()
        esperar_quitado(p)
        dias = dias_de(hoja(p))
        bien &= comprobar(dias[0][1] == '1 registro' and [f[0] for f in dias[0][2]] == ['20:20'] and len(dias) == 7, 'Quitar: la lista se repinta sin ese registro y con su cuenta al día')
        bien &= comprobar(limpio(hoja(p).locator('.registros-estado').text_content()) == 'Registro quitado.' and hoja(p).locator('.registros-estado').get_attribute('role') == 'status', 'y dice «Registro quitado.» en un texto de estado que leen los lectores de pantalla')
        guardadas = entradas_guardadas(p)
        bien &= comprobar([e['id'] for e in guardadas] == [e['id'] for e in ENTRADAS_R if e['id'] != 'r1'] and all(e in ENTRADAS_R for e in guardadas), 'en el móvil falta solo ese registro; todo lo demás, tal cual')
        bien &= comprobar(p.evaluate("document.activeElement === document.querySelector('dialog.hoja[open]') || !!document.activeElement.closest('dialog.hoja[open]')"), 'el foco se queda dentro de la hoja (el botón que se pulsó ya no existe)')
        boton(p, 'Cerrar', hoja(p)).click()
        esperar_cierre(p)
        ir_a(p, 'hoy')
        texto_hoy = limpio(p.locator('.hoy').inner_text())
        bien &= comprobar('Cantidad hoy 1 ·' in texto_hoy and 'Cantidad hoy 2' not in texto_hoy, f'Hoy se recalcula solo: «Cantidad hoy» pasa de 2 a 1 ({texto_hoy[texto_hoy.find("Cantidad hoy"):][:40]})')
        bien &= comprobar(s.errores == [] and s.fuera_de_origen() == [], f'sin errores y sin red ({s.errores}, {s.fuera_de_origen()})')

    # ---- Quitar una estimación y un periodo sin cifra
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=ENTRADAS_R, ajustes={**SERIE}))
        p = abrir(s)
        h = abrir_registros(p)
        h.get_by_role('button', name='Quitar la estimación: mar 24 nov', exact=True).click()
        esperar_hojas(p, 2)
        c = hoja(p)
        bien &= comprobar(limpio(c.locator('.hoja-titulo').inner_text()) == 'Quitar esta estimación' and limpio(c.locator('.confirmar-texto').inner_text()) == 'Se quita tu estimación de «mar 24 nov» de este móvil y de tus gráficas.' and limpio(c.locator('.confirmar-nota').inner_text()) == NOTA_QUITAR_PER, 'estimación: título, texto y nota propios')
        boton(p, 'Quitar', c).click()
        esperar_quitado(p)
        h = hoja(p)
        bien &= comprobar([x[0] for x in periodos_de(h)] == ['dom 22 nov · 19:30–21:30', '10–11 nov'] and limpio(h.locator('.registros-estado').text_content()) == 'Estimación quitada.', 'la estimación desaparece de la lista y se dice')
        bien &= comprobar([d[3] for d in dias_de(h)][4] == DIA_CONFIRMADO, 'y el martes 24, que estaba «marcado» por esa estimación, pasa a «Día confirmado, según tus datos»: la app no sabe si no hubo consumo')
        h.get_by_role('button', name='Quitar el periodo: dom 22 nov · 19:30–21:30', exact=True).click()
        esperar_hojas(p, 2)
        c = hoja(p)
        bien &= comprobar(limpio(c.locator('.hoja-titulo').inner_text()) == 'Quitar este periodo' and limpio(c.locator('.confirmar-texto').inner_text()) == 'Se quita el periodo «dom 22 nov · 19:30–21:30» de este móvil y de tus gráficas.', 'periodo sin cifra: «Quitar este periodo»')
        boton(p, 'Quitar', c).click()
        esperar_quitado(p)
        bien &= comprobar([x[0] for x in periodos_de(hoja(p))] == ['10–11 nov'] and limpio(hoja(p).locator('.registros-estado').text_content()) == 'Periodo quitado.', 'el periodo sin cifra también se quita y se dice')
        guardadas = entradas_guardadas(p)
        bien &= comprobar(sorted(e['id'] for e in guardadas) == sorted(e['id'] for e in ENTRADAS_R if e['id'] not in ('p1', 'p2')), 'en el móvil faltan solo esas dos entradas')

    # ---- Quitar el último registro deja el estado vacío; y un día sin registros ni nada
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=[reg('solo', ms(2026, 11, 27, 21, 15))], ajustes={**SERIE}))
        p = abrir(s)
        h = abrir_registros(p)
        dias = dias_de(h)
        bien &= comprobar([d[0] for d in dias] == ['Hoy · sáb 28 nov', 'Ayer · vie 27 nov'] and dias[0][3] == 'Todavía sin registros hoy. Un día se confirma solo cuando pasan 42 h desde que acaba.', f'hoy sin registros: «Todavía sin registros hoy. Un día se confirma solo cuando pasan 42 h desde que acaba.» ({dias[0][3][:40]})')
        h.get_by_role('button', name='Quitar el registro de las 21:15, Ayer · vie 27 nov', exact=True).click()
        esperar_hojas(p, 2)
        boton(p, 'Quitar', hoja(p)).click()
        esperar_quitado(p)
        bien &= comprobar(limpio(hoja(p).locator('.reg-vacio-titulo').text_content()) == 'Sin registros' and hoja(p).locator('.reg-dia').count() == 0, 'sin ningún registro vuelve el estado vacío')
        boton(p, 'Cerrar', hoja(p)).click()
        esperar_cierre(p)
        bien &= comprobar(valor_de(p, 'Mis registros') == 'Todavía no hay registros', 'y la fila de Yo, que estaba detrás, dice «Todavía no hay registros»')
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=[reg('a', ms(2026, 11, 26, 21, 15))], ajustes={**SERIE}))
        p = abrir(s)
        dias = dias_de(abrir_registros(p))
        bien &= comprobar(dias[1][3] == 'Sin registros. Se confirmará solo el dom 29 nov a las 18:00, si no anotas nada. Siempre «según tus datos».', f'ayer sin registros: se dice cuándo se confirmará y que es «según tus datos» ({dias[1][3][:50]})')
    # Otro hábito
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=ENTRADAS_R, ajustes={**SERIE, 'habito': 'tabaco'}))
        p = abrir(s)
        dias = dias_de(abrir_registros(p))
        bien &= comprobar(len(dias) == 2 and dias[1][2] == [['09:00', 'Cigarrillo', 'Sin ánimo anotado', 'Quitar el registro de las 09:00, Ayer · vie 27 nov']] and periodos_de(hoja(p)) == [], 'con tabaco: solo sus registros, con «Cigarrillo», y nada de los periodos de alcohol')
    # Sin poder guardar
    with navegador(base) as s:
        s.contexto.add_init_script(sembrar(entradas=ENTRADAS_R, ajustes={**SERIE}, sin_guardar=True))
        p = abrir(s)
        antes = almacenamiento(p)
        h = abrir_registros(p)
        h.get_by_role('button', name='Quitar el registro de las 19:05, Hoy · sáb 28 nov', exact=True).click()
        esperar_hojas(p, 2)
        boton(p, 'Quitar', hoja(p)).click()
        texto = error_de_hoja(p)
        bien &= comprobar(texto == NO_SE_PUDO_QUITAR and p.locator('dialog.hoja[open]').count() == 2 and almacenamiento(p) == antes, f'sin poder guardar: lo dice en la hoja y no se quita nada («{texto}»)')
        boton(p, 'Cancelar', hoja(p)).click()
        p.wait_for_function("document.querySelectorAll('dialog.hoja[open]').length === 1")
        bien &= comprobar(dias_de(hoja(p))[0][1] == '2 registros' and limpio(hoja(p).locator('.registros-estado').text_content()) == '', 'y la lista sigue como estaba, sin decir que se quitó')

print('\nRESULTADO: ' + ('todo bien' if bien else 'HAY FALLOS'))
sys.exit(0 if bien else 1)
