# CLAUDE.md · app de autocontrol «Registro» / «Marea»

Este archivo vive en un repositorio público: no lleva datos personales ni enlaces privados, y no debe llevarlos.

## Qué es
App web instalable (PWA) y privada para registrar y reflejar el consumo de un hábito, con el alcohol primero. Hoy se llama «Registro» (un solo index.html, sin dependencias). El rediseño se llama «Marea», que es el nombre de la app (de momento, desde el 18 dic 2026 y por decisión del usuario, la app se muestra con el nombre «Registro»: está en `js/nombre.js`, `manifest.json` e `index.html`; «Marea» queda pendiente de decidir); la URL no cambia, así que se instala y se actualiza en la misma dirección (la comprobación de marca está pendiente antes de publicar). Todo el texto de la app y todas las respuestas, en español de España, tuteando.

## Principios (no se negocian)
1. Un toque registra. Lo rápido gana a lo completo. En Android, el acceso instantáneo es prioridad (el atajo «Registrar ahora» del icono).
2. Espejo, no premio: tendencias propias, sin medallas, puntos, rachas ni celebraciones.
3. Nada se autodeclara: un día sin registros lo confirma el sistema pasadas 42 h y siempre dice «según tus datos». Los datos del usuario nunca se «limpian» solos.
4. Sin umbrales ajenos: todo se calcula con los datos del propio usuario. Un aviso de salud solo sale cuando los datos lo justifican y con la intención «Dejarlo»; tono neutro, y se puede cerrar.
5. Nunca es tarde para registrar: registro con retraso, marcar un periodo, «No recuerdo cuánto». Lo estimado se ve siempre distinto de lo registrado (azul marino: registrado; ámbar: estimado por el usuario; violeta: estimado por la app) y no depende solo del color.
6. Los datos viven solo en el dispositivo. Sin cuentas, sin nube, sin analítica y sin peticiones de red con datos del usuario. Tampoco se cargan tipografías, scripts ni estilos de terceros. La copia de seguridad es un archivo que guarda el usuario. La app nunca contacta con nadie por su cuenta ni enseña datos sin que el usuario lo decida en ese momento. Sin notificaciones.
7. Las referencias científicas son reales. No entra ninguna cita ni afirmación de salud sin haber comprobado autores, año, revista y que lo afirmado coincide con lo que dice el estudio; si no se puede comprobar, no se muestra. Cada ficha dice también lo que el estudio no dice. Los datos de ayuda (teléfonos, webs) salen solo de fuentes oficiales, con su fuente a la vista; un dato con una sola fuente se marca como tal.
8. El compromiso es del usuario. La app es una herramienta para quien ha decidido mirarse con honestidad: no decide por nadie, no presiona, no insiste y no culpa si alguien se aparta o lo deja. Ninguna función puede sustituir esa decisión ni fingir que lo hace. La ayuda (sección Apoyo) sigue siempre disponible, también para quien aún no ha decidido.

## Tono
Neutro y técnico, pero cercano. Frases cortas, datos y acciones, sin sermón, en positivo. Humor opcional («Guiño»): siempre aparte, etiquetado y apagable; nunca en antojos, límites superados, recaídas, ayuda, emergencia, salud, borrado ni PIN.

## Cómo trabajar aquí
- Pregunta antes de implementar cuando haya una decisión de diseño sin cerrar. Lo que figura como pendiente en los documentos de diseño no se decide por el usuario.
- Pasos pequeños, cada uno verificado antes de seguir. Cambios quirúrgicos: se edita, no se reescribe un archivo entero. Un commit por paso, con un mensaje claro. Los commits y las pull requests no llevan enlaces a sesiones de Claude (son privados); basta la línea `Co-Authored-By`.
- Trabaja en una rama aparte. No toques main ni publiques nada sin el visto bueno expreso del usuario. La app publicada tiene que seguir funcionando mientras tanto.
- Prueba de verdad. En un navegador (con Playwright u otra herramienta solo de desarrollo, en tools/, que el service worker no guarda en caché) y, para lo que lo exige, en un Android real: instalación, selector de contactos, enlaces tel: y sms:, tamaño de letra del sistema, espera del antojo con la app cerrada. Di siempre qué probaste y qué no; no des por bueno lo que solo has leído.
- Comprueba que la app no hace peticiones de red salvo a los archivos de su propio origen.
- No inventes datos, cifras ni citas. Si falta un dato de ayuda o una referencia comprobada, la pantalla dice «pendiente»; no se rellena.
- Si algo de la maqueta no cuadra con la app actual o con estos principios, señálalo y pregunta; no lo resuelvas en silencio.
- Para probar en local, sirve la carpeta con cualquier servidor estático (por ejemplo, `python3 -m http.server`): el service worker funciona en localhost.

## Estructura
Carpeta de archivos pequeños, sin compilar y sin dependencias: `index.html`, `css/` y `js/` (módulos ES), con rutas relativas para que funcione en cualquier alojamiento estático. Instalar y compartir es lo mismo: el enlace. `sw.js` lleva la lista de archivos que guarda para usar la app sin conexión (hay que ponerla al día con cada archivo nuevo) y pide siempre al servidor que confirme su copia (`cache: 'no-cache'`), para no mezclar versiones por la caché de GitHub Pages.

## Datos y compatibilidad
- Marea empieza con los registros vacíos: no migra los datos de «Registro» ni lee sus copias de seguridad (JSON `registro-backup`, versión 1). Decisión del usuario: eran incompletos y no hay usuarios antiguos a quienes dar soporte. Marea usa claves propias de localStorage. Las de «Registro» (`registro_entries_v1`, `registro_settings_v1` y `registro_onboarded_v1`) no se leen ni se borran por su cuenta (principio 3); las elimina el usuario con «Borrar todos mis datos», que también las borra. Desde Marea en adelante, si el formato cambia, se versiona y se migra leyendo lo viejo sin tocarlo.
- Los datos son por origen (la URL): se publica en la misma dirección, para que la app instalada se actualice en su sitio. En cada publicación se sube la versión de la caché del service worker (la de Marea empieza en `marea-v1`; la de «Registro» era `registro-v5`).
- `GRACE_HOURS = 42`: pasadas 42 h desde el final de un día sin registros, ese día se confirma solo.

## Dónde está el diseño
El tablero de diseño con la maqueta clicable es un artefacto privado del proyecto del usuario en claude.ai; su dirección no se guarda en este repositorio. Las decisiones, las referencias comprobadas y el plan del porte están en los documentos del proyecto («decisiones-diseno-borrador-1», «referencias-cientificas» y «traspaso-a-code»); lo que se decida hacer público va en `docs/`.
