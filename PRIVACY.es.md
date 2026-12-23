# AudioCal Hear 3 — Privacidad y datos locales

[English](PRIVACY.md) · **Español** · Revisión: 23 de diciembre de 2026.

## Resumen

Hear 3 es una aplicación web estática de personalización auditiva **experimental** alojada en GitHub Pages. El examen principal no requiere cuenta, inicio de sesión, micrófono ni archivos de música. El código de la aplicación no contiene un servicio propio de analíticas ni una API de subida de perfiles o de respuestas; las solicitudes de alojamiento a GitHub se tratan conforme a las políticas independientes de ese proveedor.

## Qué guarda el navegador y cuándo

- **Continuidad automática de una prueba:** mientras haces el barrido y los tonos, Hear puede conservar un *checkpoint* en el almacenamiento local del navegador (o en almacenamiento de la pestaña si el primero no está disponible). Contiene el dispositivo/tipo de EQ declarado, las frecuencias y niveles digitales de los tonos, las respuestas, el estado de recuperación, el historial de respuestas anuladas y las indicaciones **«Demasiado fuerte»** vinculadas a tonos verificados. Esto permite continuar una prueba sin reproducir audio automáticamente. Esta copia de progreso no necesita que guardes el EQ final.
- **Última prueba terminada:** al completar una prueba, Hear conserva sus mediciones en este navegador para que «Ver mi último resultado» pueda abrirla otra vez: el nivel digital estimado por frecuencia y oído, los puntos del mapa, los conteos de las pruebas de control, el tipo de equipo y, si mediste tus parlantes, su respuesta. No contiene audio. Solo se guarda una: la siguiente la reemplaza, y se borra con «Prueba nueva» desde el resultado o con «Borrar mis datos de este navegador».
- **Mis EQ (opcional):** solo cuando pulsas «Guardar en Mis EQ», Hear guarda en este navegador el nombre que elijas, el tipo de equipo, las frecuencias y los valores de la curva. No guarda tus respuestas a los tonos. Los resultados guardados con versiones anteriores se muestran en «Mis EQ» sin modificar la copia original.
- **Preferencias:** el idioma, la apariencia, el tipo de equipo y la distribución de bandas pueden recordarse localmente. Una marca de sonoridad histórica de versiones anteriores puede seguir existiendo en almacenamiento de pestaña hasta borrarse.
- **Audición base y modelos propios (opcional):** solo si pulsas «Guardar como mi audición base» o «Guardar modelo», Hear guarda en este navegador tus desviaciones de audición por frecuencia, o la corrección estimada de unos auriculares con el nombre que elijas. No guarda tus respuestas a los tonos. Se borran con «Borrar mis datos de este navegador».
- **Micrófono (opcional):** solo si pulsas «Medir el ruido», «Medir tus parlantes con el micrófono» o activas «Vigilar el ruido», el navegador te pide permiso para el micrófono. El sonido se analiza en memoria (niveles por bandas) y nunca se graba, guarda ni envía. El micrófono se cierra al terminar la medición, al detener la prueba o al salir.
- **Copia sin conexión retirada:** si en una versión anterior activaste el uso sin conexión, Hear elimina esa copia automáticamente la próxima vez que abres la página.

No se cifra el contenido del almacenamiento local.

## Exportar, conservar y eliminar

Puedes borrar un EQ guardado desde «Mis EQ», o descartar una prueba incompleta desde «¿Quieres empezar desde cero?».

En «Ayuda y datos», el botón **«Borrar mis datos de este navegador»** elimina, tras una confirmación, todo lo que AudioCal Hear guardó aquí (Mis EQ, la última prueba, pruebas a medias, preferencias y datos de versiones anteriores). Solo borra datos de Hear: no toca lo que guarden otros sitios. No puede borrar copias en otros dispositivos o navegadores ni registros de alojamiento. **Cierra otras pestañas de Hear** antes de borrar, para evitar que vuelvan a guardar datos.

Si el navegador borra los datos del sitio, tus EQ guardados desaparecen. Cualquier persona con acceso a tu dispositivo podría verlos.

## Qué NO mide ni envía Hear

Los tonos generados en dBFS **no son mediciones acústicas en dB SPL**. Las respuestas subjetivas y la curva EQ no son resultados clínicos, ni se convierten en un perfil médico. La aplicación no cambia por sí misma el ecualizador de otras aplicaciones ni controla el volumen físico del dispositivo. El micrófono y la música A/B de versiones anteriores no forman parte del examen principal Hear 3.

El alojamiento del sitio en GitHub Pages puede implicar registros de solicitudes, direcciones IP y datos técnicos administrados por GitHub conforme a su [política de privacidad](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). No podemos borrar esos registros desde las opciones de datos locales de Hear.

## Contacto

Para plantear una cuestión de privacidad, solicita un canal privado en [el proyecto de GitHub](https://github.com/PoldKent/AudioCal-Hear). No subas información auditiva personal, fotos, respaldos o datos de contacto sensibles a incidencias públicas.

Cualquier futura incorporación de sincronización remota, cuentas, servicios de terceros o medición acústica necesitará nuevas revisiones de privacidad y seguridad antes de su activación.
