"""Actualización en su sitio: lo que ya está publicado se sustituye por la carpeta actual, en la MISMA dirección y sin perder datos.

Uso (desde la raíz del repositorio):  python3 tools/probar_actualizacion.py [versión_publicada ...]
Cada versión es un commit, una rama o una etiqueta; sin argumentos, origin/main. Por ejemplo:
  python3 tools/probar_actualizacion.py d43c341      # el esqueleto de Marea que se publicó primero (caché marea-v1)
  python3 tools/probar_actualizacion.py b39bed5      # «Registro», la app antigua (caché registro-v5)

Qué hace: exporta esa versión a una carpeta temporal y la sirve en 127.0.0.1 con Cache-Control: max-age=600 (lo que manda GitHub Pages),
la abre en un Chrome con pantalla de móvil hasta que su service worker la controla y guarda datos inventados. Después para el servidor,
levanta la carpeta actual en el MISMO puerto (mismo origen) y abre la app como la abriría la persona. Comprueba que se actualiza sola
(aunque a veces hagan falta dos aperturas), que la caché sube de versión y la antigua desaparece, que los datos siguen ahí, que las claves
de «Registro» ni se leen ni se tocan (principio 3) y que, sin conexión de verdad (servidor parado), la app nueva abre.

NO es GitHub Pages (ni su CDN, que tarda en servir lo recién subido), ni un Android real, ni la app instalada en la pantalla de inicio.
La vigilancia de claves ve getItem, setItem, removeItem, clear y key de localStorage; no ve un acceso directo como localStorage['clave']."""
import io
import json
import pathlib
import re
import subprocess
import sys
import tarfile
import tempfile
import time
from urllib.parse import urljoin

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from navegador import RAIZ, comprobar, navegador, puerto_libre, servidor  # noqa: E402

MAX_AGE = 'max-age=600'
TOLERANCIA_MIN = 3  # lo que puede tardar en pasar el reloj entre sembrar y leer, en minutos

# Datos inventados de la app antigua: la app nueva no puede leerlos ni borrarlos por su cuenta.
CLAVES_REGISTRO = {
    'registro_entries_v1': json.dumps([{'id': 'antiguo-1', 'ts': 1700000000000, 'cantidad': 2}], separators=(',', ':')),
    'registro_settings_v1': json.dumps({'ajuste': 'inventado'}, separators=(',', ':')),
    'registro_onboarded_v1': '1',
}

# Apunta qué claves de localStorage toca la página (en sessionStorage, que sobrevive a recargas de la misma pestaña).
ESPIA = """
(() => {
  const G = Storage.prototype.getItem, S = Storage.prototype.setItem, R = Storage.prototype.removeItem, C = Storage.prototype.clear, K = Storage.prototype.key;
  const es = (almacen) => { try { return almacen === window.localStorage; } catch (e) { return false; } };
  const anotar = (accion, clave) => {
    try {
      const usos = JSON.parse(G.call(window.sessionStorage, '__usos') || '[]');
      usos.push(accion + ':' + clave);
      S.call(window.sessionStorage, '__usos', JSON.stringify(usos));
    } catch (e) {}
  };
  Storage.prototype.getItem = function (k) { if (es(this)) anotar('get', k); return G.call(this, k); };
  Storage.prototype.setItem = function (k, v) { if (es(this)) anotar('set', k); return S.call(this, k, v); };
  Storage.prototype.removeItem = function (k) { if (es(this)) anotar('remove', k); return R.call(this, k); };
  Storage.prototype.clear = function () { if (es(this)) anotar('clear', ''); return C.call(this); };
  Storage.prototype.key = function (i) { if (es(this)) anotar('key', i); return K.call(this, i); };
  window.__sin = { get: (k) => G.call(window.localStorage, k) };
  // Cuando un service worker nuevo toma el mando de esta página (así se sabe que la actualización ha llegado aunque la caché conserve el nombre).
  try {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      try { S.call(window.sessionStorage, '__cambio', String(Date.now())); } catch (e) {}
    });
  } catch (e) {}
})();
"""


def exportar(ref, destino):
    """Deja en `destino` los archivos de ese commit tal como estaban."""
    try:
        datos = subprocess.run(['git', '-C', str(RAIZ), 'archive', '--format=tar', ref], check=True, capture_output=True).stdout
    except subprocess.CalledProcessError as e:
        sys.exit(f'No se puede exportar «{ref}»: {e.stderr.decode(errors="replace").strip()}')
    with tarfile.open(fileobj=io.BytesIO(datos)) as t:
        t.extractall(destino, filter='data')


def leer(carpeta, ruta):
    f = pathlib.Path(carpeta) / ruta
    return f.read_text(encoding='utf-8') if f.exists() else ''


def nombre_cache(carpeta):
    m = re.search(r"const CACHE = '([^']+)'", leer(carpeta, 'sw.js'))
    return m.group(1) if m else None


def version(carpeta):
    m = re.search(r"VERSION = '([^']+)'", leer(carpeta, 'js/version.js'))
    return m.group(1) if m else None


def direcciones_del_sw(carpeta, base):
    """Las direcciones que sw.js dice que guarda (se leen de su lista FILES, para no apuntarlas a mano)."""
    lista = re.search(r'const FILES = \[(.*?)\];', leer(carpeta, 'sw.js'), re.S).group(1)
    return {urljoin(base + '/', f) for f in re.findall(r"'([^']+)'", lista)}


def esperar(p, condicion, segundos=20):
    """Espera (dejando que el navegador siga a lo suyo) a que la condición se cumpla; devuelve si se cumplió."""
    fin = time.time() + segundos
    while time.time() < fin:
        if condicion():
            return True
        p.wait_for_timeout(250)
    return condicion()


def abrir(p, base, ruta='/index.html'):
    p.goto(base + ruta)
    p.wait_for_selector('.hoy')


def usos(p):
    return p.evaluate("JSON.parse(sessionStorage.getItem('__usos') || '[]')")


def probar(ref):
    bien = True
    print(f'\n=== Actualizar desde {ref} ===')
    with tempfile.TemporaryDirectory() as tmp:
        antes = pathlib.Path(tmp)
        exportar(ref, antes)
        cache_antes, cache_despues = nombre_cache(antes), nombre_cache(RAIZ)
        version_antes, version_despues = version(antes), version(RAIZ)
        if not cache_antes:
            sys.exit(f'«{ref}» no tiene sw.js con una caché con nombre: no hay nada que actualizar.')
        puerto = puerto_libre()
        base = f'http://127.0.0.1:{puerto}'
        ahora = int(time.time() * 1000)
        con_datos_de_marea = (antes / 'js' / 'datos.js').exists()
        sembrados = dict(CLAVES_REGISTRO)
        if con_datos_de_marea:
            entradas = [
                {'id': 'prueba-1', 'tipo': 'registro', 'habito': 'alcohol', 'ts': ahora - 70 * 60000, 'origen': 'exacta', 'animo': 'bien'},
                {'id': 'prueba-2', 'tipo': 'registro', 'habito': 'alcohol', 'ts': ahora - 10 * 60000, 'origen': 'exacta', 'animo': None},
            ]
            sembrados['marea_entradas_v1'] = json.dumps(entradas, separators=(',', ':'))
        es_marea_antes = bool(version_antes)  # el «Registro» antiguo no tiene js/version.js

        with navegador(base) as s:
            p = s.contexto.new_page()

            # ---------- 1. Lo que hay publicado: se abre con conexión hasta que su service worker lo controla
            with servidor(directorio=antes, cache=MAX_AGE, puerto=puerto):
                p.goto(base + '/index.html')
                p.wait_for_load_state('load')
                p.evaluate('navigator.serviceWorker.ready.then(() => true)')
                if not p.evaluate('navigator.serviceWorker.controller !== null'):
                    p.reload()
                p.wait_for_function('navigator.serviceWorker.controller !== null', timeout=10000)
                titulo_antes = p.title()
                claves = p.evaluate('caches.keys()')
                bien &= comprobar(claves == [cache_antes], f'antes: «{titulo_antes}» con su service worker al mando y una sola caché, {claves}')
                for k, v in sembrados.items():
                    p.evaluate('([k, v]) => localStorage.setItem(k, v)', [k, v])
                bien &= comprobar(all(p.evaluate('(k) => localStorage.getItem(k)', k) == v for k, v in sembrados.items()),
                                  f'antes: guardados {len(sembrados)} datos inventados ({", ".join(sembrados)})')
            errores_antes, peticiones_antes = len(s.errores), len(s.peticiones)

            # ---------- 2. Se publica la carpeta actual: mismo puerto, mismo origen, mismas reglas de caché de GitHub Pages
            s.contexto.add_init_script(ESPIA)
            esperadas = direcciones_del_sw(RAIZ, base)
            with servidor(directorio=RAIZ, cache=MAX_AGE, puerto=puerto):
                t0 = time.time()
                p.goto(base + '/index.html')
                p.wait_for_load_state('load')
                titulo_1 = p.title()
                uso_1 = usos(p) if titulo_1 == 'Marea' else []
                print(f'INFO   primera apertura tras publicar: se ve «{titulo_1}»' + ('' if titulo_1 == 'Marea' else ' (la copia que ya tenía; la nueva llega a continuación)'))

                def actualizada():
                    if p.evaluate("sessionStorage.getItem('__cambio')") is None:
                        return False  # todavía no ha tomado el mando un service worker nuevo
                    if p.evaluate('caches.keys()') != [cache_despues]:
                        return False
                    guardadas = set(p.evaluate(f'caches.open({json.dumps(cache_despues)}).then(c => c.keys()).then(rs => rs.map(r => r.url))'))
                    return esperadas <= guardadas

                ok = esperar(p, actualizada)
                bien &= comprobar(ok, f'se actualiza sola: un service worker nuevo toma el mando, queda una sola caché, {p.evaluate("caches.keys()")}, con todo lo que dice sw.js ({len(esperadas)} direcciones), en {time.time() - t0:.1f} s')
                bien &= comprobar(cache_despues != cache_antes, f'la caché sube de versión: {cache_antes} → {cache_despues}')
                if es_marea_antes:
                    bien &= comprobar(version_despues != version_antes, f'la versión que enseña la app cambia: «{version_antes}» → «{version_despues}»')
                registro =p.evaluate("navigator.serviceWorker.getRegistration().then(r => ({activo: !!r.active, esperando: !!r.waiting, instalando: !!r.installing}))")
                bien &= comprobar(registro == {'activo': True, 'esperando': False, 'instalando': False}, f'el service worker nuevo está activo y no queda ninguno esperando: {registro}')

                # Segunda apertura: ya con el service worker nuevo. Si en la primera seguía la app antigua, esa app pudo reescribir sus propios
                # datos al arrancar (la de «Registro» confirma sola los días sin registros): se toma la foto justo antes de que entre la nueva.
                foto = lambda: dict(p.evaluate('Object.keys(localStorage).map((k) => [k, window.__sin.get(k)])'))
                referencia = sembrados if titulo_1 == 'Marea' else {k: foto().get(k) for k in sembrados}
                reescritas = [k for k in sembrados if referencia[k] != sembrados[k]]
                if reescritas:
                    print(f'INFO   la app que seguía abierta en la primera apertura ({titulo_1}) reescribió sus datos: {reescritas}')
                p.evaluate("sessionStorage.removeItem('__usos')")
                abrir(p, base)
                bien &= comprobar(p.title() == 'Marea' and p.locator('.hoy').count() == 1, 'segunda apertura: se ve Marea (Hoy)')
                lectura = p.locator('button.registrar').get_attribute('aria-label')
                if con_datos_de_marea:
                    m = re.search(r'Han pasado (\d+) min desde el último registro', lectura or '')
                    bien &= comprobar(m and abs(int(m.group(1)) - 10) <= TOLERANCIA_MIN, f'Hoy lee los registros que había (el último, de hace unos 10 min): «{lectura}»')
                else:
                    bien &= comprobar('Todavía no hay registros' in (lectura or ''), f'Marea empieza con los registros vacíos, sin migrar nada de «Registro»: «{lectura}»')
                p.locator('#pestanas button[data-id="yo"]').click()
                p.wait_for_function("document.getElementById('estado') && document.getElementById('estado').textContent.includes('caché')")
                estado = p.locator('#estado').inner_text()
                bien &= comprobar((version_despues or '') in estado and cache_despues in estado and 'service worker con control' in estado, f'Yo enseña la versión y la caché nuevas: «{estado}»')
                # Ya han pasado dos pantallas por el service worker nuevo: lo que la app ha pedido y se ha guardado por el camino tiene que estar en su lista
                guardadas = set(p.evaluate(f'caches.open({json.dumps(cache_despues)}).then(c => c.keys()).then(rs => rs.map(r => r.url))'))
                bien &= comprobar(guardadas == esperadas, f'la caché nueva guarda justo lo que dice sw.js: nada de lo que la app pide queda fuera de su lista {sorted(guardadas ^ esperadas) or ""}')

                # Datos: siguen exactamente como estaban, y la app nueva no ha leído ni tocado «Registro»
                actuales = foto()
                igual = {k: actuales.get(k) == v for k, v in referencia.items()}
                bien &= comprobar(all(igual.values()), f'los datos guardados siguen igual, letra por letra, tras abrir la app nueva {[k for k, v in igual.items() if not v] or ""}')
                nuevas = sorted(set(actuales) - set(sembrados))
                print(f'INFO   claves que ha creado la app nueva solo por abrirla: {nuevas or "ninguna"}')
                uso = uso_1 + usos(p)
                tocan_registro = [u for u in uso if ':registro_' in u]
                bien &= comprobar(not tocan_registro, f'la app nueva no lee ni toca las claves de «Registro» {tocan_registro or ""}')
                borrados = [u for u in uso if u.startswith(('remove:', 'clear:'))]
                bien &= comprobar(not borrados, f'la app nueva no borra nada por su cuenta al abrir {borrados or ""}')

            # ---------- 3. Sin conexión de verdad (servidor parado): la app nueva abre desde su caché
            try:
                abrir(p, base)
                abierta = p.title() == 'Marea' and p.locator('.hoy').count() == 1
            except Exception as e:  # sin copia guardada el navegador no llega a abrir nada
                abierta = False
                print(f'INFO   sin conexión no se pudo abrir: {str(e).strip().splitlines()[0][:150]}')
            bien &= comprobar(abierta, 'SIN CONEXIÓN: la app nueva abre desde la caché nueva')
            if abierta:
                actuales = dict(p.evaluate('Object.keys(localStorage).map((k) => [k, window.__sin.get(k)])'))
                bien &= comprobar(all(actuales.get(k) == v for k, v in referencia.items()), 'SIN CONEXIÓN: los datos siguen igual')

            malas = s.fuera_de_origen()
            bien &= comprobar(not malas, f'ninguna petición fuera de su origen {malas or ""} (de {len(s.peticiones) - peticiones_antes} desde la actualización)')
            nuevos = s.errores[errores_antes:]
            bien &= comprobar(not nuevos, f'ningún error ni aviso en la consola desde la actualización {nuevos or ""}')
    return bien


refs = sys.argv[1:] or ['origin/main']
todo = True
for ref in refs:
    todo &= probar(ref)
print('\nRESULTADO:', 'todo bien' if todo else 'HAY FALLOS')
sys.exit(0 if todo else 1)
