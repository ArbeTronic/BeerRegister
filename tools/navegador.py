"""Ayudas para probar Marea en un Chrome real sin pantalla (solo desarrollo; el service worker no guarda tools/ en caché).

Necesita Python con Playwright y un Chrome instalado (por defecto /usr/bin/google-chrome; se cambia con la variable CHROME).
Los datos que usan las pruebas son siempre inventados. Esto NO es un Android real ni una app instalada.
"""
import contextlib
import functools
import http.server
import os
import pathlib
import socket
import threading

from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')


class _Manejador(http.server.SimpleHTTPRequestHandler):
    cache = 'no-store'

    def end_headers(self):
        self.send_header('Cache-Control', self.cache)
        super().end_headers()

    def log_message(self, *args):
        pass


def puerto_libre():
    """Un puerto libre de 127.0.0.1 (para poder parar y volver a levantar el servidor en la misma dirección)."""
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


@contextlib.contextmanager
def servidor(directorio=RAIZ, cache='no-store', puerto=0):
    """Sirve una carpeta en 127.0.0.1 (en `puerto`, o en uno libre) y devuelve su dirección."""
    manejador = type('Manejador', (_Manejador,), {'cache': cache})
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', puerto), functools.partial(manejador, directory=str(directorio)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        yield f'http://127.0.0.1:{srv.server_address[1]}'
    finally:
        srv.shutdown()
        srv.server_close()


class Sesion:
    """Un Chrome con pantalla de móvil, que apunta lo que pasa en la consola y en la red."""

    def __init__(self, contexto, url_base):
        self.contexto = contexto
        self.url_base = url_base
        self.peticiones = []
        self.errores = []
        contexto.on('request', lambda r: self.peticiones.append(r.url))
        contexto.on('page', self._vigilar)

    def _vigilar(self, pagina):
        pagina.on('console', lambda m: self.errores.append(f'consola {m.type}: {m.text}') if m.type in ('error', 'warning') else None)
        pagina.on('pageerror', lambda e: self.errores.append(f'error de página: {e}'))

    def pagina(self, ruta='/index.html'):
        p = self.contexto.new_page()
        p.goto(self.url_base + ruta)
        return p

    def fuera_de_origen(self):
        """Peticiones a algo que no sea su propio origen (data: y blob: del propio origen no cuentan)."""
        malas = []
        for u in self.peticiones:
            if u.startswith(self.url_base) or u.startswith('data:') or u.startswith('blob:' + self.url_base):
                continue
            malas.append(u)
        return malas


@contextlib.contextmanager
def navegador(url_base, ancho=390, alto=844, escala=2, perfil=None, **extra):
    """Abre Chrome con pantalla de móvil, en español de España y hora de Madrid. `perfil` conserva los datos entre aperturas."""
    opciones = dict(
        viewport={'width': ancho, 'height': alto},
        device_scale_factor=escala,
        is_mobile=True,
        has_touch=True,
        locale='es-ES',
        timezone_id='Europe/Madrid',
    )
    opciones.update(extra)
    with sync_playwright() as p:
        if perfil:
            contexto = p.chromium.launch_persistent_context(str(perfil), executable_path=CHROME, headless=True, args=['--no-sandbox'], **opciones)
            cerrar = contexto.close
        else:
            lanzado = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
            contexto = lanzado.new_context(**opciones)
            cerrar = lanzado.close
        try:
            yield Sesion(contexto, url_base)
        finally:
            cerrar()


def comprobar(condicion, texto):
    """Imprime OK o FALLA y devuelve si salió bien."""
    print(('OK     ' if condicion else 'FALLA  ') + texto)
    return bool(condicion)
