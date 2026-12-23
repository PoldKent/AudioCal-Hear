# AudioCal Hear

[English](README.md) · **Español**

### Escucha. Ajusta. Disfruta.

Herramienta web gratuita y experimental de escucha y personalización de EQ para auriculares, parlantes y automóviles estacionados. No requiere cuenta, instalación ni pago.

[**Abrir Hear 3**](https://poldkent.github.io/AudioCal-Hear/) · [Apoyar el proyecto](SUPPORT.md#español)

[![Pruebas de código y regresión](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/source-tests.yml/badge.svg)](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/source-tests.yml) [![Pruebas de navegador](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/browser-ui.yml/badge.svg)](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/browser-ui.yml)

## Cómo utilizar Hear 3

1. **Prepara** en pantallas cortas: tu equipo (auriculares, parlantes o auto detenido), las bandas de tu ecualizador (4 a 31, o frecuencias propias), el modelo de auriculares si quieres quitar su sonido de fábrica, el tipo de prueba y un volumen bajo, cómodo y fijo. Nunca subas el volumen para perseguir un tono inaudible.
2. **Haz la prueba**, oído por oído:
   - Eliges una de dos pruebas. **Tonos:** empieza con un barrido de 20 segundos (mantén apretado mientras lo oigas) y después respondes a cada tono: lo escucho, no lo escucho, no estoy seguro o demasiado fuerte. **Mantener apretado:** aprietas mientras escuches el tono, con ajuste fino opcional en el mismo botón.
   - Al final de cualquiera de las dos, el **mapa continuo**: un barrido que sigue tu curva medida y encuentra detalle entre frecuencias.
   - Todo lo que respondes suma al resultado. Puedes detener el sonido en cualquier momento: la prueba queda en pausa y continúa donde estaba.
3. **Revisa tu resultado** en una sola pantalla: «Aplícalo» arriba, la corrección del equipo, el ecualizador con ambos oídos en un gráfico editable (con deshacer y restablecer), escucharlo con una canción tuya comparando sin EQ / solo el auricular / solo tu audición / EQ completo con el volumen igualado, elegir de oído la intensidad, los graves y los agudos, una prueba a ciegas de 8 rondas, y el mapa.
4. **Aplícalo** a mano en tu ecualizador con la guía banda por banda. Si tu ecualizador tiene un solo ajuste para ambos oídos, usa el promedio.
5. Si quieres, **guárdalo** en «Mis EQ» o **mejóralo** repitiendo solo las frecuencias con más margen. Si cierras la página, «Ver mi último resultado» lo vuelve a abrir.

## Funciones actuales

| Área | Hear 3 |
|---|---|
| Prueba | Tonos (con barrido inicial) o «mantener apretado» con ajuste fino, mapa continuo; controles silenciosos, repetición de 1 kHz, vigilancia de ruido |
| EQ | Comparación con un oído normal (ISO 226, estilo HearID), compensa el 45 % de lo que se oye peor (60 % a volumen bajo), corrección de fábrica del auricular si se conoce, editable |
| Equipos | Auriculares (modelos de OPRA y mediciones con permiso, o modelos propios), parlantes y auto medidos con el micrófono |
| Datos | «Mis EQ»: hasta 50 curvas con nombre en este navegador; «Borrar mis datos» elimina solo lo de Hear |
| Privacidad | Sin cuentas, subidas, backend ni analítica propia; el micrófono nunca graba ni envía audio |
| Interfaz | Diseño adaptable, temas del sistema/claro/oscuro, ocho idiomas |

[Auditoría vigente](AUDIT.es.md) · [Control de evidencias](docs/hear3/release-evidence-gate.json) · [Estado del software](docs/hear3/62-software-closure-and-release-gate.md)

## Seguridad y privacidad

Esta ayuda experimental de escucha no es un audiómetro, dispositivo médico, prueba calibrada ni sustituto de un audiólogo. Los dBFS digitales no equivalen a dB SPL acústicos. Detén el sonido si causa incomodidad, dolor o zumbidos. Nunca pruebes al volumen máximo. No se aplica EQ automáticamente. No se han establecido equivalencias físicas por modelo ni validez clínica; se mantiene `stableReleaseClaim:false`. La aceptación del hardware por el responsable está registrada en [la incidencia #96](https://github.com/PoldKent/AudioCal-Hear/issues/96), no como informe independiente de mediciones.

Tus EQ guardados quedan solo en este navegador. La app no los cifra. GitHub puede procesar datos técnicos de acceso conforme a sus políticas. [Privacidad](PRIVACY.es.md) · [Condiciones](TERMS.es.md).

## Créditos de datos

La lista opcional de modelos de auriculares deriva de [OPRA](https://github.com/opra-project/OPRA) (CC BY-SA 4.0), que incluye datos de AutoEQ (MIT) y perfiles de oratory1990 y otros autores de mediciones. Detalles en [data/LICENSE-OPRA.md](data/LICENSE-OPRA.md). Algunos modelos que OPRA no tiene usan mediciones de sus autores con permiso ([SoundGuys](https://www.soundguys.com/product/logitech-h390/) para el Logitech H390 e [igor'sLAB](https://www.igorslab.de/en/roccat-khan-aimo-in-test-better-than-the-roccat-khan-pro-or-just-other-and-colorful/) para el Roccat Khan AIMO; ninguno de los dos avala esta app); ver [data/LICENSE-MEASUREMENTS.md](data/LICENSE-MEASUREMENTS.md).

## Desarrollo

Usa Node.js 22, referencia de CI. Ejecuta `npm run build` y `npm run verify` desde la raíz. La entrada pública se copia de `src/hear3-entry.html`; los módulos ES y CSS compartido están en `src/hear3/`. Los marcadores antiguos de vista previa y examen redirigen al inicio. [Guía de desarrollo](DEV_GUIDE.md) · [Pruebas de navegador](BROWSER_QA.md) · [CI](https://github.com/PoldKent/AudioCal-Hear/actions).

## Apoyo y colaboración

La aplicación oficial sigue siendo gratuita. Los aportes voluntarios no desbloquean funciones ni prioridad. [USDC o BBTC por Ethereum (ERC-20): instrucciones y verificación](SUPPORT.md#español). Comunica errores o propón mejoras en [GitHub Issues](https://github.com/PoldKent/AudioCal-Hear/issues) sin compartir datos privados. [Política de contribuciones](CONTRIBUTING.es.md).

## Derechos e historial

© 2026 PoldKent — Derechos reservados en la medida legalmente aplicable. El código visible públicamente no implica licencia de código abierto. Se respetan las condiciones de GitHub para repositorios públicos y las excepciones legales obligatorias. Proyecto independiente sin afiliación ni respaldo de fabricantes. [Derechos](LICENSE.md) · [Condiciones](TERMS.es.md) · [Historial](CHANGELOG.es.md) · [Notas históricas](https://github.com/PoldKent/AudioCal-Hear/releases) · [README anterior y funciones históricas](https://github.com/PoldKent/AudioCal-Hear/blob/e5bdc69d8ee537e891dcc79de839c511931c0963/README.es.md).
