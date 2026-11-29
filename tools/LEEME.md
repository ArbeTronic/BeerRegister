# tools/ · herramientas solo de desarrollo

Nada de esta carpeta forma parte de la app: `index.html` no la carga y `sw.js` no la guarda en caché. Los datos que usan las pruebas son siempre inventados.

## Qué hace falta
- Node 22 o posterior (sin dependencias).
- Python 3 con [Playwright](https://playwright.dev/python/) y un Chrome instalado. Por defecto se usa `/usr/bin/google-chrome`; con la variable `CHROME` se indica otro.

## Cómo se pasan (desde la raíz del repositorio)

```
node --test tools/probar_datos.mjs tools/probar_tiempo.mjs tools/probar_ritmo.mjs tools/probar_tendencias.mjs   # datos, horas, ritmo y tarjetas
node tools/comprobar_sw.mjs                                  # que sw.js guarde todos los archivos que la app necesita
python3 tools/probar_armazon.py                              # pestañas, tamaño de texto, red
python3 tools/probar_hoy.py                                  # Hoy: registrar, ánimo, deshacer, retraso, hoja «¿Hace cuánto?»
python3 tools/probar_ritmo_hoy.py                            # Hoy con ritmo propio y tarjetas: aguja, colores, «tu ritmo habitual», tres tarjetas en seis tamaños
python3 tools/probar_atajo.py                                # atajo del icono (?log=1) y uso sin conexión
```

Las pruebas de navegador sirven la carpeta en `127.0.0.1`, abren un Chrome con pantalla de móvil (390×844, español de España, hora de Madrid) y guardan capturas en `/tmp` (se puede indicar otra carpeta como primer argumento). Cada comprobación escribe `OK` o `FALLA`, y el código de salida es 0 solo si todo salió bien. La de Hoy tarda unos dos minutos y la de Hoy con ritmo, algo más de uno; las demás, segundos.

## Qué se comprueba y qué no
- **Sí:** lo que la app guarda y cómo lo guarda, las cuentas del ritmo y de las tarjetas (sesiones, hora de dormir aprendida, intervalo habitual, colores de la aguja, «Cuándo empezaste», «A qué ritmo», «Cantidad hoy») con datos inventados, los textos y las medidas en pantallas de 320 a 390 px de ancho (también con el texto de la propia app a «Muy grande»), el comportamiento con la hora controlada, el doble toque, el fallo de guardado, que no haya peticiones fuera del propio origen y que sin conexión (con el servidor parado de verdad) se abra la app y el atajo.
- **No:** un Android real, la app instalada en la pantalla de inicio, el tamaño de letra del sistema, lectores de pantalla (se comprueban nombres y roles, no cómo suenan), la caché de GitHub Pages ni el selector de contactos. Eso se prueba aparte, en el móvil, antes de publicar.

## Cuando una prueba no falla porque no mira
Las pruebas se han comprobado rompiendo el código a propósito (cambiar una hora, quitar un límite, quitar el amortiguador de toques…) y viendo que fallan. Al añadir una prueba nueva, conviene hacer lo mismo con la parte que protege.
