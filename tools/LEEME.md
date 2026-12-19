# tools/ · herramientas solo de desarrollo

Nada de esta carpeta forma parte de la app: `index.html` no la carga y `sw.js` no la guarda en caché. Los datos que usan las pruebas son siempre inventados.

## Qué hace falta
- Node 22 o posterior (sin dependencias).
- Python 3 con [Playwright](https://playwright.dev/python/) y un Chrome instalado. Por defecto se usa `/usr/bin/google-chrome`; con la variable `CHROME` se indica otro.

## Cómo se pasan (desde la raíz del repositorio)

```
node --test tools/probar_datos.mjs tools/probar_tiempo.mjs tools/probar_ritmo.mjs tools/probar_tendencias.mjs tools/probar_periodos.mjs tools/probar_espejo.mjs tools/probar_grafica.mjs tools/probar_senales.mjs   # datos, horas, ritmo, tarjetas, periodos, y las cuentas y el dibujo de Espejo (con sus señales, el índice y la cobertura)
node tools/comprobar_sw.mjs                                  # que sw.js guarde todos los archivos que la app necesita
python3 tools/probar_armazon.py                              # pestañas, tamaño de texto, red
python3 tools/probar_hoy.py                                  # Hoy: registrar, ánimo, deshacer, retraso, hoja «¿Hace cuánto?»
python3 tools/probar_ritmo_hoy.py                            # Hoy con ritmo propio: aguja, colores, «tu ritmo habitual», tarjetas y botón fijo en seis tamaños
python3 tools/probar_periodo.py                              # «Un periodo…»: tramos, cifra o «No recuerdo cuánto» con estimación, solapes, «Deshacer», fallo de guardado, nueve tamaños
python3 tools/probar_espejo.py                               # Espejo: sin datos, Hoy/Semana/Mes/Todo con cifras calculadas a mano, capas, leyenda, «Tus señales», índice y cobertura (orden según la intención, marcar y deshacer un periodo desde Espejo), contraste y seis tamaños (de 320 a 390 px, con texto «Muy grande»)
python3 tools/probar_atajo.py                                # atajo del icono (?log=1) y uso sin conexión
python3 tools/probar_actualizacion.py <commit publicado>     # actualizar en su sitio desde lo ya publicado (por defecto, origin/main)
```

Las pruebas de navegador sirven la carpeta en `127.0.0.1`, abren un Chrome con pantalla de móvil (390×844, español de España, hora de Madrid) y guardan capturas en `/tmp` (se puede indicar otra carpeta como primer argumento). Cada comprobación escribe `OK` o `FALLA`, y el código de salida es 0 solo si todo salió bien. La de Hoy tarda unos dos minutos, la de Hoy con ritmo algo más de uno, la de periodos algo más de dos y la de Espejo, cerca de dos; las demás, segundos. Con `PARAR_AL_FALLAR=1`, la de periodos termina en la primera comprobación que falla: sirve para probar a romper el código a propósito sin esperar a que acabe entera.

## Qué se comprueba y qué no
- **Sí:** lo que la app guarda y cómo lo guarda, las cuentas del ritmo y de las tarjetas (sesiones, hora de dormir aprendida, intervalo habitual, colores de la aguja, «Cuándo empezaste», «A qué ritmo», «Cantidad hoy») con datos inventados, las cuentas de los periodos (qué estima la app para un hueco, calculado a mano sobre cinco viernes y cinco sábados inventados, con el cambio de hora de octubre de por medio; cuándo dice «sin estimar»; que lo estimado no se guarda y no cuenta como registro), que el aviso con «Deshacer» dure lo que dice, espere con el foco encima y no admita toques los primeros 400 ms, las cuentas de Espejo (tu media, tu rango habitual, lo estimado por la app repartido por tiempo, las semanas de «Todo», los días anteriores al primer registro, que no cuentan como ceros) y dónde cae cada capa de la gráfica, las cuentas de «Tus señales» (horas y días que destacan solo si el texto lo dice, ánimo anotado), del índice de autoengaño (solo periodos con registros dentro) y de la cobertura, calculadas a mano sobre 92 registros inventados, el contraste de los textos nuevos, los textos y las medidas en pantallas de 320 a 390 px de ancho (también con el texto de la propia app a «Muy grande»), el comportamiento con la hora controlada, el doble toque, el fallo de guardado, que no haya peticiones fuera del propio origen y que sin conexión (con el servidor parado de verdad) se abra la app y el atajo. La de actualización sirve la versión ya publicada con la cabecera `max-age=600` de GitHub Pages, cambia a la carpeta actual en la misma dirección y mira que el service worker nuevo tome el mando, que la caché suba de versión y la vieja desaparezca, que los datos sigan igual, que las claves de «Registro» ni se lean ni se toquen y que sin conexión abra; desde la app antigua, la primera apertura puede seguir enseñando la vieja y la nueva llega a la siguiente.
- **No:** un Android real, la app instalada en la pantalla de inicio, el tamaño de letra del sistema, lectores de pantalla (se comprueban nombres y roles, no cómo suenan), la caché real de GitHub Pages (solo se imita su cabecera; no su CDN ni lo que tarda en servir lo recién subido) ni el selector de contactos. Eso se prueba aparte, en el móvil, antes de publicar.

## Cuando una prueba no falla porque no mira
Las pruebas se han comprobado rompiendo el código a propósito (cambiar una hora, quitar un límite, quitar el amortiguador de toques…) y viendo que fallan. Al añadir una prueba nueva, conviene hacer lo mismo con la parte que protege.

## Pruebas sin navegador (solo Node)
Todo lo de `tools/*.mjs` se pasa de una vez con `TZ=Europe/Madrid node --test tools/*.mjs`. Además:
```
node tools/auditar_red.mjs                    # por lectura del código: sin fetch ni XHR fuera de sw.js, sin recursos de otros orígenes, enlaces externos con noopener noreferrer
node --test tools/probar_rutinas.mjs          # «Mis rutinas»: datos, franjas, recordatorio de Hoy, lo que eliges y propuestas
node --test tools/probar_rutinas_hoja.mjs     # la hoja de rutinas, la tarjeta de Hoy y Hoy entero con una rutina en su franja
node --test tools/probar_primera_vez.mjs      # la primera vez: cuándo sale, saltarla, elegir, el punto de partida y qué se guarda
node --test tools/probar_hoja_periodo.mjs     # «Marcar un periodo»: cifra escrita, «Los últimos…», «Un periodo de antes» y que no se pisen
node --test tools/probar_recuerdo.mjs         # lo que calculabas de antes frente a lo que anotas: línea ponderada, contraste e índice
```
`tools/dom_falso.mjs` es un DOM mínimo para ejecutar en Node el código que construye pantallas y hojas: sirve para comprobar que no lanza errores y para «pulsar» botones y escribir en campos desde las pruebas. **No** mide nada visual (aspecto, tamaños, teclado del móvil, foco real, lectores de pantalla) ni sustituye a mirar las peticiones reales en un navegador: eso exige las pruebas de navegador o un Android real.

**Pruebas de Chrome desactualizadas:** `probar_yo.py` y `probar_pin.py` todavía hablan del «Modo discreto» y de su «Vista previa» (el modo se quitó en `marea`). Hay que quitar esas comprobaciones y ajustar el número de interruptores de Privacidad (ahora solo el PIN) antes de volver a pasarlas.
