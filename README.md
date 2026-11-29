# BrainStorm

Una herramienta para una clase de programación (bucles y `range` en Python). **El alumno** arregla, predice u ordena código, nunca lo escribe desde cero, y un Tutor de IA le guía con preguntas y pistas **sin darle la solución**. **El profesor** ve los errores de toda la clase agrupados por su causa de fondo, recibe propuestas de la IA para explicarlos y **decide él**.

Reto **JetBrains «No code / Low code»**, HackEPS 2026.

Además:
- **Pizarra** (`/profesor/pizarra`): el profesor dibuja mientras explica y, si la comparte, la clase la ve en directo, solo para mirar (#201).
- **Familias** (`/familia`): con un código o un QR del profesor, la familia ve lo que su hijo o hija ya ha entendido y en qué trabaja, con una idea para casa. Nunca ve a otros alumnos, notas ni diagnósticos (#198, #200; [guía para las familias](docs/guia-familias.md)).
- **Tutorías**: alumnos y familias escriben al profesor dentro de su horario de tutorías, y él contesta desde su bandeja (#198, #199, #200).
- **Alumnitos**: cada alumno tiene un Kodee propio, de su color y con los disfraces que quiera; sale junto a su nombre en el mapa del profesor. No se gana con nada: todo es de libre elección (#214, #215).
- **Grupos de trabajo**: el profesor reparte la clase en grupos que juntan a quien ya ha resuelto un ejercicio con quien tiene ese mismo error, sin señalar a nadie como «el experto» (#217).
- **¿Cómo os ha ido?**: cada alumno dice cómo se siente con una emoción de Kodee y el profesor ve el ánimo de la clase, para saber a quién acercarse; sin medias ni comparaciones (#218).
- **Manos levantadas y temporizador**: «Sacar a alguien» elige solo entre quienes levantan la mano, y un temporizador grande para el proyector (#219).
- **Diario de clase**: el profesor manda la pizarra del día a las familias, sin nombres de alumnos (#216).
- **Kodee**, la mascota de Kotlin, acompaña en algunos momentos (al entrar, mientras la IA prepara algo, al enviar un mensaje o al recibir una respuesta), sin puntos ni premios (#197, #203).

<!-- Imagen: poned aquí una captura del panel del profesor (/profesor con la clase simulada). En el repositorio no hay ninguna todavía. -->

## Probarlo

Hace falta Node 20.9 o superior (mejor una versión LTS) y una clave de OpenAI.

```bash
npm ci
cp .env.example .env.local     # y rellena OPENAI_API_KEY y OPENAI_MODEL
npm run build
npm start                      # o npm run dev mientras programas
```

`npm start` y `npm run dev` preparan solos la base de datos (`data/app.db`) y, si está vacía, cargan **una de las 5 clases ya simuladas** de `lib/seed/clases/`, al azar, con las fechas movidas a ahora: tarda unos segundos y no gasta IA. Lo que hagas se queda para el siguiente arranque. Otra clase: `npm run clase:nueva`. Base vacía, para una clase de verdad: `CLASE_DEMO=0 npm start`. Para volver a simular las clases con la IA (cuando cambien los ejercicios): `npm run clases:generar -- 5`.

Direcciones:
- **Modo demo** (activo salvo con `MODO_DEMO=0`): el docente entra sin código y las familias con el nombre del alumno. **Cualquiera que abra la URL ve el panel del profesor y las vistas de las familias**: es aceptable porque los datos son de demo; con datos reales, pon `MODO_DEMO=0`.
- **Profesor:** http://localhost:3000/profesor. Sin el modo demo, pide un **código de profesor** de 6 cifras: fíjalo con `PROFESOR_CODIGO=<6 cifras>` en `.env.local`.
- **Alumno:** http://localhost:3000/alumno (sin sesión, te lleva a la portada para poner un nombre)
- **Familia:** http://localhost:3000/familia/entrar, escribiendo «Hugo» (Hugo Medina, el alumno del guion). Cada clase guardada deja también un horario de tutorías abierto a esa hora y dos mensajes en la bandeja del profesor (#202), y 3 respuestas a «¿Cómo os ha ido?», una mano levantada y una entrada del diario de clase (#223).

Para una clase de verdad, ver la [guía del profesor](docs/guia-profesor.md).

## Cómo encaja con el reto

Una fila por cada criterio del jurado. Las cifras están en los documentos enlazados, con su fecha: aquí no se copian, para que no se queden viejas.

| Criterio | Dónde está la evidencia |
|---|---|
| 1. Implementación y prueba de concepto | [Evidencias, criterio 1](docs/evidencias.md#1-implementación-y-prueba-de-concepto) · [guion de la demo](docs/demo.md) |
| 2. Experiencia de usuario e interfaz | [Evidencias, criterio 2](docs/evidencias.md#2-experiencia-de-usuario-e-interfaz) · [guía para el profesor](docs/guia-profesor.md) |
| 3. Innovación y creatividad | [Evidencias, criterio 3](docs/evidencias.md#3-innovación-y-creatividad) · [presentación](docs/presentacion.md) |
| 4. Funcionalidades técnicas | [Evidencias, criterio 4](docs/evidencias.md#4-funcionalidades-técnicas) · [evaluación del Diagnosticador](docs/eval-diagnosticador.md) · [auditoría de los casos](docs/auditoria-casos.md) · [esfuerzo de razonamiento](docs/eval-esfuerzo.md) · [calibración](docs/eval-calibracion.md) · [carga](docs/carga.md) |
| 5. Proceso de desarrollo con agentes | [Evidencias, criterio 5](docs/evidencias.md#5-proceso-de-desarrollo-con-agentes) · [proceso con agentes](docs/proceso-agentes.md) |
| 6. Presentación | [Evidencias, criterio 6](docs/evidencias.md#6-presentación) · [presentación](docs/presentacion.md) · [chuleta de la demo](docs/chuleta-demo.md) |

## Cómo se hizo

Cuatro agentes de desarrollo (`core`, `alumno`, `profesor` y `contenido`) y un agente revisor, coordinados solo por GitHub: una issue, una rama y una PR por tarea, y una review por ronda. Los humanos dirigen: deciden los contratos, los permisos y las prioridades. El flujo está en [`agents/FLUJO.md`](agents/FLUJO.md), y lo que pasó, con datos de GitHub, en [`docs/proceso-agentes.md`](docs/proceso-agentes.md).

### Desarrollo en JetBrains Air

<!-- completar por los humanos -->

## Límites conocidos

Están contados, con sus cifras, en la [diapositiva de límites](docs/presentacion.md#9-límites-y-siguiente-paso) de la presentación.

## Estructura

```text
app/          pantallas (/alumno, /profesor) y API (app/api/)
components/   componentes del alumno y del profesor
lib/ai/       Tutor, Diagnosticador y Analista de clase (OpenAI, solo en el servidor)
lib/db/       SQLite
lib/exercises/data/   ejercicios y lista de errores típicos (JSON)
lib/seed/     clase simulada para la demo y casos de evaluación
scripts/      preparación al arrancar, clases guardadas, evaluaciones e informe del proceso
docs/         guion, guía, evidencias, evaluaciones y presentación
```

El plan completo del producto está en [`PLAN.md`](PLAN.md).

## Créditos

**Kodee**, la mascota de Kotlin, es de JetBrains. Usamos sus archivos oficiales tal cual, sin redibujarlos, recolorearlos ni recortarlos, sacados de los [recursos de marca de Kotlin](https://kotlinlang.org/docs/kotlin-brand-assets.html#kotlin-mascot) (`kotlin_mascot_2.zip`, #197). Hay cuatro excepciones, explicadas abajo: la pose «Drawing», que no está en el zip, los Kodees de las tarjetas de la portada, reencuadrados, los de «¿Cómo te ha ido?», reescalados, y el Kodee de cada alumno. Como piden las [normas de la Kotlin Foundation](https://kotlinfoundation.org/guidelines/):

> Kodee by JetBrains s.r.o. is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

La pose «Drawing» está adaptada de la lámina de emociones del post [«The Kotlin Mascot Returns»](https://blog.jetbrains.com/kotlin/2023/04/the-kotlin-mascot-returns/) (recortada y sin el fondo negro, #212).

Los Kodees de las tarjetas «alumno», «profe» y «familia» de la portada (#243) son las poses oficiales «Jumping», «Greeting» y «Sharing» del zip (`Digital/SVG`), dibujadas a la misma escala. Solo les hemos cambiado el encuadre (el `viewBox` del SVG): el mismo cuadrado para las tres, centrado en cada figura y con los pies a la misma altura. El dibujo no se toca.

Los seis Kodees de «¿Cómo te ha ido?» (#244) son poses oficiales del zip:
- «Electrified», «Welcoming», «Lost» y «Angry», de los emojis (`Digital/Emoji/png`);
- el Kodee de pie (`Kodee-regular-156px-more.svg`);
- «Relaxing», de `Kodee-states.svg`.

Para que se vean del mismo tamaño, cada una está escalada para que la cara negra mida lo mismo, centrada y con los pies a la misma altura, en un lienzo transparente de 256 × 256 (WebP sin pérdida). El dibujo y los colores no se tocan.

El Kodee de cada alumno (los «alumnitos», #214) está adaptado con permiso de JetBrains: es el Kodee oficial de pie (`Kodee-regular-156px-more.svg`), con el morado del cuerpo cambiado por el color que elige cada alumno. Los disfraces de los alumnitos (sombreros, cosas para el cuello, zapatos y cosas para la mano, #215) están generados con IA (Codex) a partir de nuestra plantilla (`public/alumnitos/plantilla-anclas.svg`).

El cartel de la HackEPS que puede sostener un alumnito (#304) lleva el logo oficial de la **10.ª edición de la HackEPS** (2026), de [hackeps.dev](https://hackeps.dev), el evento de LleidaHack donde presentamos el proyecto. La web no publica licencia para el logo: lo usamos tal cual, reducido, solo como guiño al evento.
