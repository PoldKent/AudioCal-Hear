# Historial de cambios

[English](CHANGELOG.md) | **Español**

## 2026-12-23 — Escuchar y elegir de oído

- **Volumen igualado al comparar.** «Sin EQ» y «Tu EQ completo» sonaban al mismo nivel digital, pero un EQ que sube bandas se oye más fuerte, y lo más fuerte suele parecer mejor. Ahora cada opción se baja lo necesario para sonar igual de fuerte, según el espectro de tu propia canción (ponderación K de ITU-R BS.1770).
- **Prueba a ciegas.** Ocho rondas de A contra B sin saber cuál es tu EQ. Hace falta la misma elección en 7 de 8 para hablar de preferencia clara. Con corrección del auricular también puedes comparar «Solo el auricular» con tu EQ completo, para saber si la parte de tu audición aporta.
- **Intensidad:** suave (30 %), recomendada (45 %, sin cambios) o intensa (60 %). A volumen bajo: 45, 60 y 70 %.
- **Graves y agudos** a tu gusto (±6 dB), aparte de la medición. Nunca suben una banda que marcaste como demasiado fuerte.
- Los ajustes hechos a mano se conservan al cambiar intensidad, graves o agudos. Una prueba nueva empieza en lo recomendado.

## 2026-12-23 — Revisión profunda: cálculo, datos y audio

**Resultado**
- Con una frecuencia justo en el límite de lo reproducible y respuestas contradictorias, la prueba de tonos con mapa podía terminar sin mostrar el resultado. Ya no ocurre.
- La corrección de fábrica del auricular se descontaba en las frecuencias medidas, pero no en las oídas al nivel mínimo ni en las no oídas. Ahora se trata igual en todas.
- El detalle del mapa se compensaba siempre al 60 %. Ahora usa la misma proporción que el resto: 45 %, o 60 % a volumen bajo.
- Si nadie aprieta durante el barrido inicial, no se toma como «no lo oigo».

**La prueba ya no se pierde**
- Al recargar durante el mapa o en el resultado, «Ver mi último resultado» lo abre de nuevo. También se conserva a mitad de «Mejorar este resultado».
- «Mantener apretado» se pausa al detenerla o al interrumpirse, y continúa con las frecuencias que faltan. Antes se empezaba de cero.
- Las marcas del barrido se conservan si recargas a mitad de los tonos.
- «Prueba nueva» pregunta antes de descartar un resultado sin guardar.

**Audio**
- Abrir «Mis EQ» durante el barrido o un tono dejaba el sonido encendido. Ahora se detiene.
- «Mantener apretado» se detiene si se desconecta el auricular, cambia la salida o el sistema interrumpe el audio.
- «Detener» responde siempre, también con el teclado y mientras el sonido está empezando. Los tonos de la medición de parlantes se pueden detener.
- Una canción detenida justo al empezar ya no puede sonar después.

**Pantalla**
- Un EQ guardado mostraba la corrección y la línea del auricular del resultado anterior.
- Al repetir una prueba a −12 dBFS se podía cambiar el nivel y quedar sin poder continuar.
- El mapa muestra el nombre del auricular.
- La medición de parlantes no se aplica al auto, ni al revés.
- Los micrófonos USB ya no se confunden con el micrófono propio del equipo.
- Preguntas y errores en los 8 idiomas (varios salían solo en español o en inglés técnico).

## 2026-12-09 — Depuración del código

- Se quitó código que ya no se usaba: funciones y estilos de pantallas antiguas (resultado en etapas, mapa como prueba aparte, botones sí/no del barrido, almohadilla de ajuste fino separada) y 21 textos sin uso en los 8 idiomas.
- Los mapas que una versión anterior guardaba aparte ya no se leían: se borran solos de este navegador (solo esa clave de Hear).
- Barrido inicial: si cambias de ventana mientras mantienes apretado, se suelta solo (antes podía quedar marcado como «lo oigo»).
- Las pruebas de navegador fallan ahora ante cualquier error de JavaScript en la página, aunque la pantalla se vea bien.
- README actualizado con el flujo actual; el historial en español recupera las entradas que estaban solo en la versión en inglés.

## 2026-12-07 — Todas las pruebas suman al ecualizador

- **Barrido a volumen constante:** usa el mismo gesto que «mantener apretado» (mantén mientras lo oigas, suelta cuando deje de oírse). Lo que marcas cuenta como evidencia débil en cada frecuencia de la prueba (la mitad del peso de un tono), lejos del momento en que aprietas o sueltas y solo hasta donde llegó el barrido. Con ambos oídos solo cuenta «no lo oigo».
- **Mapa (barrido a volumen variable):** sigue la curva ya medida de ese oído y empieza 10 dB por encima, en lugar de empezar alto y plano.
- **Mantener apretado:** el ajuste fino ocurre en el mismo botón y la misma pantalla.

## 2026-12-07 — Resultados: «Aplícalo» arriba, corrección del equipo visible y nuevo diseño

- «Aplícalo» va primero en la página de resultados.
- La casilla de la corrección de fábrica del equipo es ahora un interruptor en una tarjeta propia, justo entre «Aplícalo» y el ecualizador.
- «Escúchalo y compara»: fila para elegir la canción, botones grandes de reproducir y detener, y un selector segmentado (Sin EQ · Solo el auricular · Solo tu audición · Tu EQ completo).
- «Guárdalo o mejóralo»: botones en mosaico con ícono.

## 2026-12-02 — Compensación del 45 % (60 % a volumen bajo)

- El EQ sube ahora el 45 % de lo que oyes peor que lo normal (antes 60 %). Base: la regla de la mitad (Lybarger; Byrne midió 0,46 dB por dB), NAL-R (0,31 dB por dB en cada frecuencia) y el estudio de Knowles sobre auriculares in-ear (la preferencia por agudos crece mucho menos que el umbral, y menos a volumen alto).
- Nueva opción en «Elige la prueba»: «Escucho música a volumen bajo (más refuerzo)», que usa 60 %. Se recuerda.
- En «Detalles» del resultado se explica qué proporción se usó y por qué.
- Las bandas que oyes mejor siguen con 50 %, y los topes por equipo no cambian.

## 2026-12-02 — Resultado en una pantalla, comparar al escuchar y EQ en líneas

- El resultado vuelve a una sola pantalla, con secciones: Tu ecualizador → Tu mapa de audición → Aplícalo → Guárdalo o mejóralo. Las explicaciones siguen en «Más información» / «Detalles».
- «Escúchalo y compara» está justo debajo del ecualizador. Mientras suena la canción se puede cambiar entre «Sin EQ», «Solo el auricular» (corrección de fábrica), «Solo tu audición» y «Tu EQ completo», todas al mismo nivel digital. Sin modelo de auricular solo aparecen «Sin EQ» y «Tu EQ completo».
- El ecualizador es un gráfico de líneas con los dos oídos superpuestos (izquierdo azul, derecho rojo) y la corrección de fábrica del auricular punteada. Los puntos se ajustan como antes (tocar y − / +, arrastrar, flechas); la leyenda elige qué oído se edita.

## 2026-12-02 — «Escúchalo»: escuchar el EQ con una canción, en su propia etapa

- «Escuchar mi EQ con una canción» estaba plegado y casi no se veía. Ahora es una etapa propia del resultado («Escúchalo», 3 de 5) con botones grandes: «Elegir una canción», «Reproducir» y «Escuchar sin EQ (comparar)».
- Medido en el navegador con ruido blanco: el EQ sí se aplica (ej.: −8 dB a 60 Hz, +8–11 dB a 910 Hz y 3,6 kHz).
- En «¿No tienes una canción a mano?» se sugieren fuentes gratuitas y legales: Jamendo, Live Music Archive y Free Music Archive.

## 2026-12-02 — Mapa dentro de la prueba y resultado en etapas

- El mapa continuo ya no tiene botón aparte: es la última etapa de la prueba principal (con tonos o con «mantener apretado»), con el mismo gesto de mantener apretado. Se puede omitir en esa pantalla y desactivar en el paso «Elige la prueba» («Incluir el mapa continuo al final»).
- El mapa cambia el resultado de dos formas: en las frecuencias de la prueba (200 Hz–10 kHz) se combina con la medición con menos peso (±3 dB), y entre ellas agrega a las bandas del ecualizador el detalle que la prueba no ve (si supera 3 dB; como máximo la mitad del refuerzo permitido). Si el mapa y la prueba difieren más de 6 dB en una frecuencia, se sugiere «Mejorar este resultado».
- El resultado se muestra en cuatro etapas cortas: Tu ecualizador → Tu mapa de audición (con «Cómo afecta a tu resultado») → Aplícalo → Guárdalo o mejóralo.

## 2026-12-01 — Ajuste fino en «mantener apretado»

- Opción nueva (activada por defecto, se recuerda): «Ajuste fino al final de cada frecuencia». Tras la parte automática, el tono sigue sonando un poco por encima del umbral y se ajusta con la rueda del mouse, arrastrando el dedo o el mouse arriba/abajo, las flechas del teclado o los botones − / +, hasta «Justo lo escucho».
- Para no influir en la respuesta, el nivel en dB se oculta durante el ajuste y cada ajuste empieza en un punto al azar (4–8 dB por encima). El ajuste se limita a ±12/15 dB del umbral y al rango autorizado.
- El valor ajustado se combina con el automático según su precisión. «Saltar este ajuste» conserva el automático; tras 45 s sin confirmar se salta solo.

## 2026-12-01 — Preparación paso a paso, menos texto y aviso de cambio de frecuencia

- La preparación ya no es una pantalla larga: un paso por pantalla (equipo, ecualizador, modelo de auriculares, tipo de prueba, lugar y volumen) con «Atrás» y «Siguiente». El modelo solo aparece con auriculares. Para mejorar un resultado solo se muestran «prueba» y «volumen»; para el mapa o una prueba a medias, solo «volumen». Al detener una prueba se vuelve directo al paso del volumen.
- Texto mínimo: cada pantalla tiene un título y una línea; las explicaciones largas quedan en «Más información» (o «Detalles» en el resultado).
- Al pasar a otra frecuencia aparece una tarjeta breve «Nueva frecuencia · 4 kHz · Frecuencia 2 de 5». En «mantener apretado» el sonido se pausa durante la tarjeta.

## 2026-12-01 — Mejorar el resultado con cualquiera de las dos pruebas

- «Mejorar este resultado» y «Probar de nuevo esas frecuencias» ahora usan el tipo de prueba elegido en la pantalla de confirmación: tonos (sí/no) o mantener apretado, sin importar con cuál se hizo la prueba original. Antes, un resultado de «mantener apretado» siempre se mejoraba manteniendo apretado.
- Las mediciones nuevas se combinan con las anteriores según su precisión; las marcas de «muy fuerte» y los controles silenciosos se conservan.
- La prueba de tonos temporal se borra al terminar, para que «Prueba nueva» empiece limpia.

## 2026-12-01 — Mapa continuo de la audición (prueba complementaria)

- Nuevo botón en el resultado: «Mapa continuo de mi audición». Usa «mantener apretado» mientras la frecuencia sube poco a poco de 200 Hz a 10 kHz (unos 2 minutos por oído).
- El gráfico compara cada zona con las mejor oídas del mismo oído (forma normal ISO 226; también descuenta el auricular si se conoce) y marca zonas estrechas menos sensibles entre las frecuencias de la prueba.
- Es un registro: no cambia el ecualizador y no es un diagnóstico. Se guardan los últimos 5 mapas solo en este navegador («Ver mi último mapa», «Borrar mapas guardados»).

## 2026-12-01 — Prueba «mantener apretado» junto a la de tonos

- Nuevo tipo de prueba en la pantalla de inicio: «Tonos: respondo sí o no» (la de siempre, sigue por defecto) o «Mantener apretado mientras escucho» (seguimiento tipo Békésy): mientras se mantiene apretado el tono baja y al soltar sube; el umbral es el promedio de los giros. Se recuerda la elección.
- Incluye silencios de control: si se sigue apretando cuando el tono se calla, el resultado lo advierte.
- Funciona por oído (izquierdo y luego derecho) con auriculares, con pantalla táctil, ratón o barra espaciadora. Se detiene si la página pierde el foco.
- «Mejorar este resultado» y «Probar de nuevo las no escuchadas» también funcionan con esta prueba: repiten solo las frecuencias necesarias y combinan por precisión.
- Simulación (tools/simulate-hold-tracking.mjs): error medio ≈0,8 dB frente a 2–2,7 dB con tonos, y menos tiempo por frecuencia. Falta validarlo con personas reales antes de cambiar la prueba inicial.

## Hear 3 — rango más amplio y micrófono del propio celular · 2026-12-01

- El nivel más bajo de la prueba baja de −80 a **−100 dBFS**. Así, las frecuencias que se oyen incluso a −80 (frecuente en agudos) reciben una estimación real en lugar de quedar «oído al mínimo». La prueba que estaba a medias con el rango anterior se reinicia con un aviso.
- El cálculo del EQ usa la misma referencia de frecuencias vecinas que la prueba, así que una frecuencia que la prueba dio por resuelta ya no queda «sin resultado» en el EQ.
- La app **recuerda el nivel inicial** que elegiste (por ejemplo −12). El nivel elevado sigue pidiendo su comprobación de comodidad.
- **Micrófono**: para medir parlantes o el auto, la app elige el micrófono del propio celular o computadora en vez de uno Bluetooth (auto, auriculares), para que el audio no pase a «manos libres». Si hay varios, aparece «Micrófono» para elegir; si eliges uno Bluetooth, avisa. La elección se recuerda.
- La medición con dos dispositivos queda como alternativa, solo si con un celular el sonido se corta.

## Hear 3 — banderas e íconos · 2026-11-30

- **Idiomas con bandera**: España, EE. UU., Francia, Brasil, Italia, Alemania, China y Japón. Están dibujadas como imágenes, así que también se ven en Windows (donde los emojis de bandera no aparecen).
- **Tipo de equipo con íconos**: auriculares, altavoces, automóvil, aplicación e interfaz de audio, como botones grandes en vez de una lista desplegable. **Apariencia** también: sistema, claro y oscuro.
- Íconos en los botones principales: reproducir y detener, «Lo escucho bien», «No lo escucho», «Demasiado fuerte», «No estoy seguro», micrófono, guía, guardar, mejorar, prueba nueva, deshacer, restablecer, Mis EQ y borrar datos. Los textos siguen visibles y traducidos.

## Hear 3 — «Mejorar este resultado» y repetir frecuencias no escuchadas · 2026-11-30

- Nuevo botón **«Mejorar este resultado»**: repite solo las frecuencias menos seguras de cada oído (hasta 3: primero las que quedaron sin resultado, luego las de mayor margen de error). Las respuestas nuevas **se suman** a las anteriores, así que el resultado se vuelve más preciso en vez de empezar de cero.
- Si el aviso dice que no escuchaste algunas frecuencias ni al nivel más alto, ahora trae el botón **«Probar de nuevo esas frecuencias»**. Primero revisas la conexión y luego se repiten solo esas frecuencias; las respuestas anteriores de esas frecuencias se descartan, pero quedan en el registro.
- «Hacer otra prueba» pasa a llamarse **«Prueba nueva»** y sigue empezando de cero, por ejemplo para otro equipo.
- Si recargas la página en medio de la mejora, se retoma donde estabas, incluso con los dos oídos.

## Hear 3 — ajustar el EQ directamente en el gráfico · 2026-11-30

- El gráfico del resultado ahora es el editor. Toca una barra y ajústala con **− / +** (0,5 dB), **arrástrala** hacia arriba o abajo, o usa las flechas del teclado.
- **«Restablecer al resultado original»** vuelve a los valores medidos; «Deshacer» revierte el último cambio. Las bandas cambiadas a mano se marcan en el gráfico.
- Se quitó la sección aparte «Ajustar mi EQ a mano». La guía paso a paso, «Mis EQ» y la canción de prueba usan los valores que ves.

## Hear 3 — medir el auto con dos dispositivos · 2026-11-30

- En «Automóvil» y «Altavoces», la medición con micrófono ofrece **«¿Audio por Bluetooth? Mide con dos dispositivos»**.
- El celular conectado al auto solo reproduce los tonos, sin abrir su micrófono, así el Bluetooth no pasa a «manos libres». Otro celular o computadora, en el asiento, escucha y muestra un **código corto** (por ejemplo, `ANPS-PLHH-HHHH-HHHH-HH77-23S`).
- Ese código se escribe en el primer dispositivo y la corrección de la cabina se usa igual que con la medición normal. No se envía nada por internet; el código lleva la respuesta medida y un control contra errores de tipeo.

## Hear 3 — curva suave entre frecuencias · 2026-11-30

- Las bandas del ecualizador que quedan entre dos frecuencias medidas ahora siguen una **curva suave** (cúbica monótona) en vez de una línea recta. Así acompañan la tendencia de tu audición, por ejemplo una subida progresiva en agudos.
- La curva nunca se sale del rango de las dos mediciones vecinas, así que no inventa picos ni valles. Un tramo plano sigue plano.

## Hear 3 — control de repetibilidad a 1 kHz · 2026-11-30

- Al final de cada oído la app vuelve a medir **1 kHz** por separado («Control: 1 kHz otra vez»). Son unos 5 tonos más.
- El resultado dice cuánto difieren las dos mediciones. Si la diferencia supera lo esperable (7 dB en la prueba rápida, 5 dB en la precisa), avisa y sugiere repetir la prueba: puede haber habido una distracción, un auricular movido o un cambio de volumen.
- Las dos mediciones se combinan, así que 1 kHz queda más preciso. El tiempo estimado ya incluye este control.

## Hear 3 — modelos propios para auriculares sin medición publicada · 2026-11-30

- Cuando la app estima unos auriculares con tu **audición base**, el resultado ofrece **«Guardar estos auriculares como modelo propio»** con el nombre que elijas (por ejemplo, «Trust Roha II Wireless ENC», que nadie ha medido públicamente).
- Desde entonces aparece en el buscador de modelos como «Tu modelo» y se usa como cualquier otro, sin necesidad de la audición base. Se aplica el 70 % de la estimación, igual que antes.
- Si vuelves a guardar con el mismo nombre, la app **promedia las pruebas**, y la estimación se vuelve más estable. Se puede borrar desde el buscador. Todo queda solo en tu navegador (máximo 20 modelos).

## Hear 3 — Roccat Khan AIMO con medición de igor'sLAB · 2026-11-30

- El buscador de modelos incluye el **Roccat Khan AIMO**. Su corrección de fábrica sale de la medición publicada por **igor'sLAB**, usada con su permiso y con enlace al artículo original.
- igor'sLAB solo publicó la medición como gráfico: la curva se leyó del gráfico punto por punto (error de lectura ≈ ±0,5 dB). Como su equipo de medición de 2019 era semiprofesional, la corrección se suaviza más y no cambia nada por encima de 8 kHz.
- La corrección sube los medios graves (≈200–500 Hz) y baja la zona de 1–2 kHz y el pico cerca de 6 kHz. Mide con los efectos de la tarjeta de sonido USB (Swarm) apagados.
- Las correcciones con permiso ahora se centran igual que en la app antes de aplicar los límites; el Logitech H390 conserva la misma forma.

## Hear 3 — enlace a la medición original y permisos registrados · 2026-11-30

- Al elegir el Logitech H390 (y en el resultado) aparece un enlace al **artículo original de SoundGuys**, con la aclaración de que SoundGuys no ha revisado ni avala la app, como piden las condiciones del permiso.
- `data/LICENSE-MEASUREMENTS.md` registra las condiciones de SoundGuys y de igor'sLAB (Roccat Khan AIMO, aún sin datos numéricos).
- Corregido: el texto de créditos de la lista de modelos se partía en dos columnas.

## Hear 3 — «No estoy seguro» en cada tono · 2026-11-30

- Durante la prueba aparece **«No estoy seguro»** debajo de las respuestas. Úsalo cuando el tono está justo en el límite, en lugar de adivinar.
- La app lo cuenta como información débil: indica que tu umbral está cerca de ese nivel. No reemplaza a un «sí» o «no» firme.
- En simulación, decir «no estoy seguro» en vez de adivinar reduce el error típico de ≈2,9 a ≈2,3 dB en la prueba rápida y de ≈1,9 a ≈1,7 dB en la precisa, con la misma cantidad de tonos.

## Hear 3 — Logitech H390 con medición de SoundGuys · 2026-11-30

- El buscador de modelos ahora incluye el **Logitech H390** (también «ClearChat Comfort»), que OPRA no tiene. Su corrección de fábrica sale de la medición de **SoundGuys** (B&K 5128), usada con su permiso; el resultado y la lista lo indican.
- Solo se publica la curva de corrección derivada, no la medición original. La corrección sube los graves (el H390 cae por debajo de 100 Hz) y los agudos, con un máximo de +6 dB.
- Detalles y permisos en `data/LICENSE-MEASUREMENTS.md`. La auditoría del repositorio falla si se agrega un modelo sin su permiso registrado.

## Hear 3 — medición de parlantes y auto con el micrófono (entrega 6 del plan de precisión) · 2026-11-29

- Con «Parlantes» o «Automóvil», **«Medir tus parlantes con el micrófono»** (opcional): el dispositivo, en el lugar donde escuchas, reproduce tonos ondulados de 63 Hz a 5 kHz durante unos 12 segundos mientras su micrófono los escucha. No se graba ni se envía nada.
- El resultado detecta picos de la sala o de la cabina (por ejemplo, graves que retumban) y los **reduce en parte** (50 %, con subidas de como máximo +3 dB); por encima de 5 kHz no cambia nada, porque los micrófonos de teléfonos y computadoras no están calibrados.
- Igual que con los auriculares, el sonido de los parlantes se separa de tu audición para no corregirlo dos veces. Se puede quitar en el resultado.
- Con audio por Bluetooth (por ejemplo, el auto), el micrófono puede pasar a «manos libres»: la app recomienda conectar por cable o usar los parlantes del propio dispositivo.

## Hear 3 — márgenes y control de calidad (entrega 7 del plan de precisión) · 2026-11-29

- Cada valor recomendado lleva su **margen** (incertidumbre de la medición ajustada a la compensación). El resultado muestra el margen típico y la guía paso a paso lo indica en cada banda (por ejemplo, «margen ±1,5 dB»).
- Si respondiste «lo escucho» en controles silenciosos (2 o más, o más del 30 %), el resultado lo avisa y sugiere repetir la prueba respondiendo «no lo escucho» cuando dudes.

## Hear 3 — audición base para auriculares que no están en la lista (entrega 4 del plan de precisión) · 2026-11-29

- Después de una prueba con un modelo de la lista (por ejemplo, Soundcore Liberty 2 Pro), puedes pulsar **«Guardar como mi audición base»**. Se guarda solo la forma de tu audición por oído, sin el sonido del auricular (conviene hacerlo con la prueba «Precisa»).
- Con auriculares que **no** están en la lista (por ejemplo, Logitech H390 o Roccat Khan AIMO), la app compara la nueva prueba con tu audición base y **estima cómo suenan**: corrige el 70 % de esa diferencia (porque es la diferencia de dos pruebas) y mantiene tu compensación auditiva.
- Se puede desactivar antes de la prueba, quitar en el resultado y borrar cuando quieras; «Borrar mis datos» también la elimina.

## Hear 3 — modelo de auriculares y corrección de fábrica (entrega 5 del plan de precisión) · 2026-11-29

- Con auriculares puedes buscar tu **modelo** (opcional) entre unos 6.200 de la base abierta **OPRA** (CC BY-SA 4.0, que incluye AutoEQ y perfiles de oratory1990 y otros medidores). La lista solo se descarga cuando empiezas a escribir.
- Si eliges un modelo, la app **separa el sonido de fábrica de tu audición**: primero quita de tus respuestas lo que el auricular ya suena de más o de menos, calcula tu compensación auditiva y luego suma su corrección de fábrica (promediada en el ancho de cada banda de tu ecualizador). Así nada se cuenta dos veces.
- En el resultado puedes incluir o quitar la corrección de fábrica; se indica de quién es el perfil (por ejemplo, oratory1990) y que viene de OPRA.
- Los Soundcore Liberty 2 Pro están en la lista (perfil de oratory1990). Los modelos que no están (por ejemplo, Logitech H390 o Roccat Khan AIMO) funcionan igual que antes, sin corrección de fábrica.
- Datos y licencia en `data/LICENSE-OPRA.md`; se regeneran con `node tools/build-headphone-db.mjs`.

## Hear 3 — ruido del ambiente y efectos de sonido (entrega 3 del plan de precisión) · 2026-11-29

- **Medir el ruido (opcional):** 5 segundos con el micrófono del celular o la computadora, sin grabar ni enviar nada. Resultado: silencioso, algo de ruido o demasiado ruido, y aviso si el ruido es grave (motor, ventilador) porque afecta a las frecuencias bajas. Si el navegador no deja apagar el ajuste automático del micrófono, se indica que es solo orientativo.
- **Vigilar el ruido durante la prueba (opcional):** si hubo un ruido fuerte justo mientras sonaba un tono y respondiste «no lo escucho», ese tono se repite al mismo nivel (máximo 3 veces por frecuencia). El micrófono se cierra al detener la prueba o salir. No se recomienda con auriculares Bluetooth.
- **Antes de empezar: apaga los efectos de sonido.** Consejos según el sistema: Audio espacial y ecualizador de Música en iPhone; Dolby Atmos y ecualizador del sistema en Android; «Mejoras de audio» y «Audio espacial» en Windows; software de auriculares o tarjeta de sonido (7.1 virtual de Roccat Swarm, Realtek, Dolby, Sonic, Blue VO!CE).
- En iPhone, la prueba suena aunque el interruptor de silencio esté activado (Safari 16.4 o posterior).

## Hear 3 — modos rápida y precisa (entrega 2 del plan de precisión) · 2026-11-29

- La prueba ya no mide en las bandas de tu ecualizador, sino en **frecuencias fijas de audiometría** (63 Hz a 12 kHz). El resultado se adapta después a las bandas de tu ecualizador, así que la precisión no depende de si tiene 5 o 31 bandas.
- **Precisión de la prueba:** «Rápida» (unas 5 frecuencias por oído, ≈4 min con auriculares) o «Precisa» (hasta 11 frecuencias y más tonos por frecuencia, ≈13 min). La app muestra cuántas frecuencias y cuánto tiempo antes de empezar.
- En el resultado puedes **elegir otro ecualizador** (por ejemplo, de 5 a 10 bandas) y la misma medición se adapta sin repetir la prueba.
- Ya no se recomiendan cambios menores de 2 dB: están dentro del margen de error de la prueba.
- Simulación: la rápida tiene un error típico de ≈3 dB por frecuencia; la precisa, ≈2 dB, y dos pruebas de la misma persona difieren ≈2,7 dB.

## Hear 3 — nuevo motor de medición (entrega 1 del plan de precisión) · 2026-11-29

- Cada frecuencia ya no se mide con "subir/bajar 6 dB y partir a la mitad". Ahora un **estimador bayesiano** (tipo Psi) guarda la probabilidad de dónde está tu umbral, elige el siguiente tono donde más información aporta y entrega el umbral con su margen de error.
- **Tonos pulsados** (250 ms encendido / 150 ms apagado): se distinguen mejor de un zumbido o del ruido de fondo.
- **Pruebas de control silenciosas**: una por frecuencia. Si alguien responde "lo escucho" cuando no sonó nada, la app lo tiene en cuenta en el cálculo.
- El EQ usa todas tus respuestas, no solo dos: una respuesta suelta equivocada ya no deja la banda sin resultado ni mueve mucho el valor.
- En simulación con oyentes virtuales (`node tools/simulate-threshold-precision.mjs`): las bandas sin resultado bajan de ≈40 % a menos de 2 %, el error típico por frecuencia queda en ≈3 dB y dos pruebas de la misma persona difieren ≈4 dB, con la misma cantidad de tonos que antes.
- Las pruebas a medias guardadas antes de esta versión deben empezarse de nuevo.

## Hear 3 — resultado más claro, guía paso a paso y «Mis EQ» · 2026-11-29

- Nuevo botón principal en el resultado: **«Aplicar en mi ecualizador paso a paso»**. Muestra una banda por pantalla (frecuencia grande, valor, un control que indica hacia dónde moverlo y la instrucción «Sube/Baja este control a…»), con Anterior / Listo, siguiente y una pantalla final. Pensado para copiar los valores a mano en un ecualizador físico o en una app.
- Si el resultado es por oído, la guía pregunta si tu ecualizador tiene un solo ajuste (usa el promedio de ambos oídos, redondeado a 0,5 dB) o izquierdo y derecho por separado.
- **«Mis EQ»**: guarda el resultado con un nombre (por ejemplo «Auriculares · 29/11/2026») y vuelve a abrirlo desde la portada o desde «Ayuda y datos» para verlo o aplicarlo otra vez. Se puede renombrar al guardar de nuevo y borrar. Los resultados guardados con la biblioteca anterior aparecen automáticamente en la lista.
- **«Borrar mis datos de este navegador»** en «Ayuda y datos», con confirmación. Solo elimina datos de AudioCal Hear, nunca los de otros sitios.
- Eliminado: copiar texto y descargas TXT/CSV/PNG, la lista de valores repetida bajo el gráfico, la descarga de la prueba en curso, Historial, Editar EQ guardado, Restaurar copia, Privacidad y datos, Imagen privada del ecualizador, Diagnóstico técnico y Uso sin conexión. Sus direcciones antiguas redirigen a la pantalla principal.
- Quien había activado el uso sin conexión recibe una limpieza automática: la copia guardada se borra sola.
- Diseño: botón principal más legible en móvil, acciones secundarias alineadas, aviso de volumen con ancho limitado, menú de ayuda con buen contraste en tema claro y botones que ya no «tiemblan» al pasar el puntero por el borde.
- Código: se retiraron 24 módulos, 26 archivos de pruebas unitarias, 18 pruebas de navegador y unas 350 traducciones sin uso (el diccionario pasa de 386 KB a 132 KB). La auditoría del repositorio ahora avisa si queda algún módulo sin usar.

## Hear 3 — revisión visual y depuración · 2026-11-29

- Las seis páginas secundarias (historial, EQ guardado, restaurar, privacidad, imagen privada y diagnóstico) usan el mismo diseño que la pantalla principal: marca «hear.», colores, letra, tema claro/oscuro y un menú simple (Inicio · Mi ecualizador · Historial · Más).
- Textos técnicos reemplazados por lenguaje claro en 8 idiomas (sin «Catálogo V3», «Web Locks», «claves», etc.).
- Resultado: gráfico agrupado por oído que ya no se superpone, etiquetas cortas (3,6 kHz), paneles legibles en tema claro, gráfico accesible con teclado, textos que explican el nuevo método.
- Eliminado el examen antiguo duplicado (su dirección redirige a la prueba principal) y nueve módulos que solo él usaba.
- Eliminada la copia de respaldo de Hear 2 con su código fuente, paquete beta y pruebas. Los datos guardados por la versión anterior se siguen pudiendo leer y restaurar.
- Eliminados también tres módulos de investigación sin uso, unos 150 textos de traducción sin uso (el diccionario pasa de 411 KB a 325 KB) y los estilos de la portada antigua.
- Ícono de pestaña en todas las páginas.

## Hear 3 — EQ estilo HearID · 2026-11-28

- El EQ se calcula comparando tus umbrales con los de un oído normal (forma de la curva ISO 226:2003), no con tu propio promedio. Con audición normal la curva queda casi plana; solo se suben las frecuencias (o el oído) que oyes peor.
- Con auriculares la prueba es por oído: primero el izquierdo y luego el derecho, con una curva para cada uno. Parlantes, auto y navegadores sin panorama estéreo siguen con una sola curva.
- Compensación parcial (≈60 % de un déficit, 50 % de un exceso) con límites de +12 / −8 dB en auriculares, aplicaciones e interfaces, y +8 / −6 dB en parlantes y auto.
- Las frecuencias no oídas ni al nivel máximo reciben como mucho la mitad de la subida permitida; las oídas incluso al mínimo solo pueden bajar.
- La vista previa con canción propia aplica la curva de cada oído por separado.
- Si se interrumpe la prueba en el oído derecho, se retoma sin perder el izquierdo.
- Pendiente: guardar este EQ por oído en la biblioteca del navegador; por ahora se conserva descargando TXT, CSV o PNG.

## Hear 3 — precisión del EQ y vista previa · 2026-11-28

- Las bandas por defecto ahora cubren graves y agudos: 5 bandas de 60 Hz a 14 kHz (las del ecualizador integrado de Android). Las 5 bandas de 125 Hz a 2 kHz siguen disponibles.
- El tipo de equipo y las bandas se eligen a la vista, antes de empezar.
- Si casi todo se oye incluso al nivel digital más bajo, Hear explica que el volumen físico está demasiado alto y pide repetir la prueba, en lugar de mostrar una curva plana sin motivo. También avisa cuando varias bandas no se oyen ni al nivel más alto, sin pedir subir el volumen.
- «Demasiado fuerte» ya no reduce un recorte mayor: conserva el recorte calculado y garantiza al menos −1 dB.
- Una banda distinta ya no provoca cambios en sentido contrario en sus vecinas.
- Nuevo: escuchar el EQ con una canción propia, con comparación con y sin EQ al mismo nivel. El archivo no se sube ni se guarda y nada suena sin pulsar Reproducir.
- El texto copiado, el TXT y la imagen PNG salen en el idioma elegido.

## Hear 2.0 — versión preliminar de desarrollo · 2026-11-02

- Se consolidaron las mejoras en `main` y se eliminaron 27 ramas obsoletas sin fusionar de nuevo algoritmos antiguos de EQ.
- Resultados con un único EQ conservador y editable, refinamiento musical opcional, transferencia manual, auditoría de evidencia y exportación de texto e imagen.
- Se ampliaron las traducciones de resultados en ocho idiomas y la accesibilidad de teclado, lectores de pantalla, anuncios de frecuencia y progreso del examen.
- Pruebas automatizadas de navegador en móvil/WebKit/escritorio; se conservan los umbrales originales y los perfiles existentes.
- **Pendiente en hardware real:** rutas Bluetooth, separación auditiva de canales, nivel SPL medido y respuesta de equipos. Ver [guía de dispositivos](docs/HEAR-V2-DEVICE-QA.md).

## v1.9.0 — 2026-10-31

- Nuevo asistente **Aplicar mis ajustes** para trasladar manualmente el EQ a Spotify, YouTube Music, auriculares, parlantes o automóvil.
- Se conserva el reproductor de archivos musicales locales con comparación A/B y ecualización efectiva.
- Rutas de configuración diferenciadas por Android, iPhone y escritorio, sin controlar las aplicaciones externas.
- Bandas de origen originales de 7/10 frecuencias y otras estándar o personalizadas, con límites ajustables del equipo.
- Correspondencias exactas, aproximaciones logarítmicas identificadas y aviso cuando no hay equivalencia fiable.
- Guía paso a paso por banda, progreso, opción de marcar revisadas y copia completa de valores.
- Sin permisos de cuentas, captura de streaming, nuevas dependencias ni migraciones de perfiles.
- Pruebas de regresión de traducción de frecuencias y recorridos en navegadores; sin sustituir la validación acústica.

## v1.8.2 — 2026-10-31

- Cuando una respuesta contradice otra cerca del umbral, se realizan hasta seis comprobaciones alternas adicionales en vez de descartar inmediatamente la frecuencia.
- Solo se confirma un umbral si el nivel más alto se escucha repetidamente y el más bajo no se escucha repetidamente. Si falta consistencia se conservan las respuestas, sin inventar un valor de dB.
- Nuevo botón **Repetir esta frecuencia** cuando no se pudo confirmar el límite, sin rehacer las demás pruebas.
- Se reemplaza el mensaje «Resultado incierto» por una explicación concreta sobre la falta de confirmación.
- Se mantiene el límite de 20 tonos / 60 segundos automáticos, el rango −24…−84 dBFS y la compatibilidad con perfiles.
- Pruebas para respuestas contradictorias recuperables e irreproducibles, más un escenario de navegador real.

## v1.8.1 — 2026-10-30

- Validación de perfiles importados y locales, arrays de mediciones y ganancias acotadas, con límite de respaldo de 2 MB.
- Interpolación controlada de frecuencias internas no medidas en modo rápido, sin contar estimaciones como mediciones reales para la cobertura.
- Estimación del margen digital de toda la cadena de filtros, estable durante A/B y bypass.
- Corrección de la conexión Web Audio al volver al reproductor y limpieza de nodos al terminar tonos.
- Eliminación de funciones, contadores y referencias obsoletas, y traducción de los nuevos avisos.
- Superadas 12 pruebas de regresión más verificaciones DSP, datos y reproducción; todavía faltan pruebas acústicas físicas.

## v1.8.0 — 2026-10-30

- Nuevo rango digital configurable de −24 a −84 dBFS, inicio seguro predeterminado de −36 dBFS, confirmaciones al aproximarse a −24 y advertencias en el mínimo.
- Respuestas explícitas escucho/no escucho, búsqueda aproximada de 12 dB, ajuste de 1 dB y dos tonos de confirmación; hasta 60 segundos de reproducción por primera prueba de frecuencia.
- Se conserva la opción «Lo seguía escuchando» al alcanzar el mínimo sin generar recortes EQ automáticos.
- Preparación guiada de tres pasos, micrófono opcional para ruido relativo no calibrado, modo rápido de hasta seis frecuencias y modo completo, auriculares por oído predeterminados y gráfica no clínica izquierda/derecha.
- Se mantienen los ecualizadores de 7 y 10 bandas de las fotografías, los demás formatos y los perfiles anteriores.
- Comprobaciones de sintaxis, adaptación de pantalla, traducciones y simulación de umbrales; pendiente validación acústica real.

## v1.7.0 — 2026-10-30

- Nuevo módulo opcional de **Equilibrio tonal inteligente**: dos comparaciones musicales A/B por banda, invirtiendo el orden y afinando en la verificación.
- Se aplican **±2 dB** solo con respuestas coherentes, **±1 dB** con una preferencia respaldada parcialmente y **0 dB** con respuestas contradictorias o iguales. Recortes limitados a −6 dB y aumentos a +3 dB mediante sesiones repetidas.
- Los datos auditivos antiguos siguen siendo compatibles y se guardan ajustes de balance e historial de decisiones por equipo.
- Al terminar el tono se pregunta si aún era audible; oírlo hasta el final **no provoca recortes automáticos**.
- Margen de salida fijo entre A/B; la sonoridad percibida no queda perfectamente igualada.
- Comprobaciones en Chromium simulado para móvil, escritorio, filtros de audio y persistencia local; faltan pruebas con hardware Bluetooth real.

## v1.6.1 — 2026-10-30

- El indicador «Sin instalar» se alinea a la izquierda en su propia fila para móviles estrechos, incluidos los de proporción 9:21.
- Tamaño adaptable del contenido y distribución en dos columnas en Configuración y Ajustes para pantallas de escritorio 4:3 a 21:9.
- Eliminados espacios vacíos innecesarios junto al reproductor musical en pantallas ultrapanorámicas.
- Verificados varios tamaños y ocho traducciones sin desbordamiento horizontal.
- Sin alterar los algoritmos de audio, perfiles guardados ni frecuencias.

## v1.6 — 2026-10-30

- Localización integrada para ocho idiomas (español, inglés, francés, portugués, italiano, alemán, chino simplificado y japonés), con selector persistente y detección del idioma del navegador.
- Traducidas las pantallas principales, avisos de seguridad, mensajes y etiquetas de accesibilidad; se respetan los nombres que escribió el usuario.
- Eliminados una función duplicada, estados y constantes sin uso, reglas CSS antiguas y procesamiento redundante del deslizador.
- Sin modificar el motor auditivo, los algoritmos de EQ ni la compatibilidad de los perfiles anteriores.
- Pruebas con los ocho idiomas en Chromium móvil simulado, examen de tonos y controles de EQ.

## v1.5 — 2026-10-30

- Configuración rediseñada con tarjetas de dispositivo y ecualizador, opciones directas de escucha y verificación, y resumen compacto de duración.
- El perfil activo es protagonista; los respaldos y la lista de frecuencias quedan en paneles plegables.
- Nuevo editor de EQ: tocar una banda para seleccionarla y ajustar con deslizador o botones ±, sin reiniciar la música.
- Valores detallados y estadísticas disponibles al expandir sus paneles; pantalla principal más compacta.
- Compatibilidad con perfiles previos y motor de prueba auditiva conservados.

## v1.4 — 2026-10-30

- Tres rondas opcionales de preferencias musicales A/B (graves, voces y agudos), guardadas por separado del examen auditivo.
- Aviso de frecuencias sin umbral utilizable y opción de repetir solo esas bandas.
- Se evita calcular la compensación auditiva si menos del 60% de las bandas tienen resultados utilizables; siguen activos los ajustes de preferencias y los manuales.
- Los cambios manuales de EQ ya no reinician la reproducción de música.
- Aviso del rango ±6 dB exclusivamente para el ecualizador original de automóvil de 7 bandas.
- Advertencias más claras sobre el uso de volumen cómodo y los límites de precisión.

## v1.3 — 2026-10-30

- Nueva prueba adaptativa: saltos de hasta 6 dB al principio y ajustes de 1 dB al final, con 3 segundos de escucha por nivel.
- Máximo de 42 segundos en la primera pasada; la verificación opcional añade hasta 15 segundos: **57 segundos por frecuencia y oído**.
- Una pasada por defecto y actualización de los avisos de duración y las indicaciones del examen.
- Si no se encuentra el umbral, se registra como no determinado, sin inventar un resultado.
- Se conservan los perfiles guardados anteriormente.

## v1.2 — 2026-10-30

- Aviso de duración estimada en Configuración, actualizado al elegir bandas, canales, repeticiones o frecuencias propias.
- Máximo del barrido calculado a partir de 41 niveles × 3 segundos × número de muestras.
- Tiempo pendiente visible en el examen; estimación personalizada a partir de dos umbrales medidos, cuando existan.
- Se registra el tiempo de cada prueba, manteniendo la compatibilidad con perfiles anteriores.
- Sin cambios en el motor de generación de tonos ni en el algoritmo de EQ.

## v1.1 — 2026-10-30

- 3 segundos por nivel, descenso de 1 dB y visualización de la cuenta regresiva.

## v1.0 — 2026-10-30

- Examen auditivo con tonos descendentes, perfiles y resultados en dB.
- Perfiles de ecualizadores de 7 y 10 bandas, estándares adicionales y personalizado.
- Escucha A/B con archivo de audio local, exportación e importación.