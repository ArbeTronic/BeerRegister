# Registro

Una app de autocontrol para cuando el control cuesta.

**Pruébala ahora, sin instalar nada:** https://registro-autocontrol-consumos.netlify.app

## Qué es

No es un contador para avergonzarte. Es una herramienta de registro honesto para hábitos donde la memoria falla justo cuando más falta hace — pensada originalmente para consumo de alcohol, pero adaptable a tabaco, juego, compras compulsivas o cualquier otro hábito que quieras observar con datos en vez de con la memoria.

El problema que resuelve no es de funciones, es de **fricción y honestidad**: cualquier sistema de registro que dependa de rellenar campos con calma, en el momento exacto, falla precisamente cuando el estado de la persona está más alterado. Esta app está diseñada alrededor de esa fricción, no a pesar de ella.

## Cómo

- **Un toque registra.** El botón principal es un anillo que además funciona como barómetro visual: cambia de color según cuánto llevas respecto a tu propio ritmo habitual.
- **El registro tardío está integrado, no es una excepción.** Chips de "hace 30 min / 1h / 1h30 / 2h", un selector para más tiempo, y un modo "no recuerdo" que permite estimar una cantidad aproximada en vez de forzar una precisión falsa.
- **Los días limpios no se autodeclaran.** Se confirman solos tras un margen de gracia sin ningún registro — para que el propio sistema no se preste a la misma negación que intenta combatir.
- **Índice de autoengaño:** compara lo que crees recordar de un periodo pasado con lo que quedó registrado en caliente en su momento. La brecha entre ambos, reduciéndose con el tiempo de uso, es la métrica de progreso real.
- **Los datos no salen del dispositivo.** Todo vive en el almacenamiento local del navegador. Nada se envía a ningún servidor. En ajustes puedes hacer una copia de seguridad y recuperarla si vas a borrar datos del navegador.

## Stack

HTML/CSS/JS vanilla, sin frameworks ni dependencias externas. PWA instalable con service worker para uso offline.

## Licencia

MIT — libre para usar, copiar o modificar, manteniendo el aviso de autoría. Ver [LICENSE](./LICENSE).

## Autor

[ArbeTronic](https://github.com/ArbeTronic)
