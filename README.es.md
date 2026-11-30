# AudioCal Hear

[English](README.md) · **Español**

### Escucha. Ajusta. Disfruta.

Herramienta web gratuita y experimental de escucha y personalización de EQ para auriculares, parlantes y automóviles estacionados. No requiere cuenta, instalación ni pago.

[**Abrir Hear 3**](https://poldkent.github.io/AudioCal-Hear/) · [Apoyar el proyecto](SUPPORT.md#español)

[![Pruebas de código y regresión](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/source-tests.yml/badge.svg)](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/source-tests.yml) [![Pruebas de navegador](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/browser-ui.yml/badge.svg)](https://github.com/PoldKent/AudioCal-Hear/actions/workflows/browser-ui.yml)

## Cómo utilizar Hear 3

1. Selecciona tu equipo y frecuencias reales de EQ: 4, 5, 7, 10, 15 o 31 bandas, o 2–31 frecuencias personalizadas. Cinco bandas por defecto.
2. Ajusta y confirma expresamente un volumen físico bajo, cómodo y fijo. Nunca subas el volumen para perseguir un tono inaudible.
3. Escucha el barrido opcional; inicia cada tono y responde: lo escucho bien, no lo escucho o demasiado fuerte. Puedes detener el sonido en cualquier momento.
4. Revisa tu EQ. Puedes corregir una frecuencia, ajustarla a mano en pasos de 0,5 dB (con deshacer y rehacer) o escucharla con una canción propia.
5. Pulsa «Aplicar en mi ecualizador paso a paso»: Hear te muestra una banda por pantalla, con su frecuencia, el valor y hacia dónde mover el control, para copiarlo a mano en tu ecualizador físico o en la app. Si tu resultado es por oído y tu ecualizador tiene un solo ajuste, usa el promedio de ambos oídos.
6. Si quieres, guárdalo con un nombre en «Mis EQ» para volver a abrirlo después.

## Funciones actuales

| Área | Hear 3 |
|---|---|
| Escucha | Barrido opcional de 20 segundos, tonos iniciados por el usuario, corrección selectiva e interrupción |
| EQ | Curva por comparación con un oído normal (estilo HearID), editable, guía banda por banda para aplicarla a mano |
| Datos | «Mis EQ»: hasta 50 curvas con nombre en este navegador; «Borrar mis datos» elimina solo lo de Hear |
| Privacidad | Sin cuentas, subidas, backend ni analítica propia |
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
