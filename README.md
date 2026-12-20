# Registro

Una app de autocontrol para cuando el control cuesta.

**Pruébala ahora, sin instalar nada:** https://arbetronic.github.io/BeerRegister/

![QR para abrir la app](./docs/qr.png)

> **Versión de prueba.** Es una herramienta de autoconocimiento, no un tratamiento ni un servicio médico, y no sustituye a un profesional de la salud. Los textos de salud aún están pendientes de revisión profesional. Si algo no se entiende o no funciona, quiero saberlo (ver «Probarla y contármelo»).

<p>
<img src="./docs/capturas/1-bienvenida.png" width="150" alt="Pantalla de bienvenida">
<img src="./docs/capturas/2-punto-de-partida.png" width="150" alt="Primera vez: ¿desde dónde partes?">
<img src="./docs/capturas/4-hoy.png" width="150" alt="Pantalla Hoy con el botón Registrar ahora">
<img src="./docs/capturas/5-espejo.png" width="150" alt="Espejo: gráfica con tu media y la línea violeta">
<img src="./docs/capturas/6-contraste.png" width="150" alt="Contraste entre lo que calculabas y lo que anotas">
</p>

*Capturas con datos de ejemplo inventados.*

## Qué es

No es un contador para avergonzarte. Es una herramienta de registro honesto para hábitos donde la memoria falla justo cuando más falta hace — pensada originalmente para consumo de alcohol, pero adaptable a tabaco, juego, compras compulsivas o cualquier otro hábito que quieras observar con datos en vez de con la memoria.

El problema que resuelve no es de funciones, es de **fricción y honestidad**: cualquier sistema de registro que dependa de rellenar campos con calma, en el momento exacto, falla precisamente cuando el estado de la persona está más alterado. Esta app está diseñada alrededor de esa fricción, no a pesar de ella.

## Cómo

- **Un toque registra.** El botón principal es un anillo que además funciona como barómetro visual: cambia de color según cuánto llevas respecto a tu propio ritmo habitual.
- **El registro tardío está integrado, no es una excepción.** Chips de "hace 30 min / 1h / 1h30 / 2h", un selector para más tiempo, y un modo "no recuerdo" que permite estimar una cantidad aproximada en vez de forzar una precisión falsa.
- **Los días limpios no se autodeclaran.** Se confirman solos tras un margen de gracia sin ningún registro — para que el propio sistema no se preste a la misma negación que intenta combatir.
- **Índice de autoengaño:** compara lo que crees recordar de un periodo pasado con lo que quedó registrado en caliente en su momento. La brecha entre ambos, reduciéndose con el tiempo de uso, es la métrica de progreso real.
- **Los datos no salen del dispositivo.** Todo vive en el almacenamiento local del navegador. Nada se envía a ningún servidor. En ajustes puedes hacer una copia de seguridad y recuperarla si vas a borrar datos del navegador.

## Novedades de la 0.0.10

- **Punto de partida opcional en la primera vez:** empezar de cero, cargar una copia de seguridad o registrar una pauta anterior (días, semanas, meses o años; varios periodos; sin solaparse). Es una estimación tuya y se ve como tal.
- **Contraste con tu pasado:** pasados 7 días de registros, el índice de autoengaño compara lo que calculabas de antes con lo que anotas, en los dos sentidos y sin veredictos. Una línea violeta en las gráficas pondera ambos hasta que, a los 28 días, solo cuenta lo registrado.
- **Cifra escrita** al marcar un periodo, además de − y +.

## Instalarla en el móvil

No hay tienda ni cuenta: es una web que se instala desde el navegador.

- **Android (Chrome):** abre el enlace, menú ⋮ → «Instalar aplicación» (o «Añadir a pantalla de inicio»).
- **iPhone (Safari):** abre el enlace, botón Compartir → «Añadir a pantalla de inicio». En iPhone aún no está probada.

Después de instalarla funciona sin conexión. Si ves una versión antigua, ciérrala del todo y ábrela otra vez.

## Lo que no es

- No es un tratamiento, ni un diagnóstico, ni da consejos médicos.
- No decide por ti ni te empuja: te enseña tus propios datos para que decidas tú. El compromiso es tuyo.
- No te puntúa, no da medallas ni rachas, y no te escribe: no hay notificaciones.
- No tiene cuentas ni nube: si borras los datos del navegador o cambias de móvil, sin tu copia de seguridad se pierden.

## Probarla y contármelo

Úsala una semana y cuéntame, sin prisa: qué no entendiste, qué te sobró y qué echaste en falta. Hay un cuestionario corto en [docs/cuestionario.md](./docs/cuestionario.md). Puedes responder por donde te la pasaron o abrir una [incidencia](https://github.com/ArbeTronic/BeerRegister/issues) (requiere cuenta de GitHub). No recojo nada de forma automática: no hay analítica.

## Stack

HTML/CSS/JS vanilla, sin frameworks ni dependencias externas. PWA instalable con service worker para uso offline.

## Licencia

MIT — libre para usar, copiar o modificar, manteniendo el aviso de autoría. Ver [LICENSE](./LICENSE).

## Autor

[ArbeTronic](https://github.com/ArbeTronic)
