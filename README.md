<div align="center">

# BrainStorm

**Una clase de Python donde nadie copia la solución: el alumno piensa, la IA pregunta y el docente decide.**

Reto **JetBrains «No code / Low code»** · HackEPS 2026 · català · castellano · English

<img src="docs/capturas/readme/portada.webp" alt="Portada de BrainStorm: «Soc alumne o alumna», «Soc docent» y «Som la família», cada una con su Kodee" width="860">

<sub>Todas las capturas: 1280 × 800, la demo de <code>npm run demo:preparar</code>, en catalán.</sub>

</div>

---

## Qué es

Una web para dar una clase de programación (bucles y `range` en Python) con tres pantallas:

| | Qué hace | Qué nunca hace |
|---|---|---|
| **Alumno** | Arregla un programa con un error, predice qué mostrará u ordena líneas desordenadas. El código corre en su navegador (Pyodide). Si se encalla, un **Tutor de IA** le guía con preguntas y pistas. | Escribir código desde cero, o recibir la solución. |
| **Docente** | Ve la clase de un vistazo: quién ha resuelto, quién trabaja y quién está encallado, y **los errores agrupados por su causa de fondo**. La IA le propone 2 o 3 formas de explicar cada error, y él elige o edita. | Dejar que la IA decida por él. |
| **Familia** | Ve qué ha entendido su hijo o hija y en qué está trabajando, con una idea para casa, y puede escribir al docente en horario de tutorías. | Ver notas, puntos, diagnósticos o a otros alumnos. |

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/readme/alumno.webp" alt="Pantalla del alumno: lista de ejercicios, editor y Tutor"><br><sub><b>Alumno:</b> el ejercicio, el editor y el Tutor al lado.</sub></td>
    <td width="50%"><img src="docs/capturas/readme/mapa.webp" alt="Mapa de la clase: cada alumno, cada ejercicio y su estado"><br><sub><b>Docente:</b> el mapa de la clase, alumno por ejercicio.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/capturas/readme/ficha.webp" alt="Ficha de un alumno con la evolución de su diagnóstico"><br><sub><b>Ficha del alumno:</b> cómo cambia el diagnóstico al hablar con el Tutor.</sub></td>
    <td width="50%"><img src="docs/capturas/readme/familia.webp" alt="Vista de la familia"><br><sub><b>Familia:</b> el diario de clase y, debajo, lo que ya ha entendido y el chat con el docente.</sub></td>
  </tr>
</table>

## Las cuatro reglas que no se rompen

Están en todo el código y en todos los prompts:

1. **El Tutor nunca da la solución ni el código corregido.** Solo preguntas y pistas graduales, de más general a más concreta. Y por si el modelo se despista, un filtro determinista (`lib/ai/tutor-filtro.ts`) detiene cualquier respuesta que la delate antes de que llegue al alumno.
2. **El alumno nunca escribe desde cero.** Los ejercicios son de arreglar, predecir u ordenar.
3. **La IA no decide por el docente.** Propone de 2 a 3 opciones; él elige o edita.
4. **Diagnósticos con una lista cerrada de errores típicos**, siempre en JSON validado con Zod antes de usarlo.

Y una línea de producto: **sin puntos, niveles, insignias, rankings ni comparaciones.** Nada se gana. Nunca se enseña a un alumno lo de otro.

## La IA, por dentro

Tres papeles, todos en el servidor (la clave de OpenAI nunca llega al navegador):

| Papel | Qué hace | Dónde |
|---|---|---|
| **Tutor** | Habla con el alumno. Empieza con una pregunta y sube por una escalera de pistas: 1) una pregunta, 2) dónde mirar, 3) un ejemplo parecido. | `lib/ai/tutor*.ts` |
| **Diagnosticador** | Lee el intento fallido (y la conversación con el Tutor) y lo clasifica en un error típico de la lista, con su confianza y su evidencia. | `lib/ai/diagnosticador.ts` |
| **Analista de clase** | Con los errores de toda la clase, propone explicaciones para un grupo y el calentamiento del día siguiente. | `lib/ai/analista*.ts` |

Cómo se ha medido, con cifras y fechas: [evaluación del Diagnosticador](docs/eval-diagnosticador.md), [calibración](docs/eval-calibracion.md), [esfuerzo de razonamiento](docs/eval-esfuerzo.md) y [carga](docs/carga.md).

## Todo lo que hay

**Para el docente**
- **Mapa de la clase**: quién ha resuelto, quién trabaja y quién está atascado, ejercicio por ejercicio.
- **Errores repetidos** con propuestas de explicación, y **«Lo he explicado»**: después ve cuántos lo resolvieron.
- **Atascados sin pedir ayuda**, **manos levantadas** y **«Sacar a alguien»**.
- **Grupos de trabajo**: juntan a quien ya lo ha resuelto con quien tiene ese mismo error.
- **Pizarra** que la clase ve en directo y que se guarda en el **diario de las familias**, con un **temporizador** compartido con el panel.
- **Tutorías** con horario, una bandeja tipo mensajería y ticks de «visto».
- **Ánimo de la clase** («¿Cómo os ha ido?»), **resumen de la clase**, CSV y **modo proyector** con alias en vez de nombres.

**Para el alumno**
- Ocho ejercicios de bucles y `range`: arreglar, predecir y ordenar.
- El Tutor al lado, con Kodee «escribiendo» mientras él escribe.
- Su **alumnito**: un Kodee de su color, con los disfraces que quiera. Todos libres desde el primer día.

**Para la familia**
- Lo que ya ha entendido, en qué trabaja y una idea para casa.
- El diario de clase y el chat con el docente.

**En todas partes**
- **Català** (por defecto), castellano e inglés, con su norma (IEC, RAE, británico) y un selector en cada barra.
- Accesible: contraste medido, lectores de pantalla y «reducir movimiento».

## Probarlo

Hace falta **Node 20.9 o superior** y una **clave de OpenAI**.

```bash
npm ci
cp .env.example .env.local     # rellena OPENAI_API_KEY y OPENAI_MODEL
npm run demo:preparar          # base limpia, build, servidor y una clase simulada
```

Al acabar, imprime las direcciones:

| Quién | Dónde | Cómo entra (modo demo) |
|---|---|---|
| Docente | http://localhost:3000/profesor | «Soc docent», sin código |
| Alumno | http://localhost:3000/alumno | escribe su nombre en la portada |
| Familia | http://localhost:3000/familia/entrar | escribe «Hugo» (Hugo Medina, el alumno del guion) |

Para pararlo: `npm run demo:parar`.

> **Modo demo** (`MODO_DEMO=1`, activo por defecto): el docente entra sin código y las familias con el nombre del alumno. **Cualquiera que abra la URL ve el panel del docente y las vistas de las familias**: vale para datos de demo. Con una clase de verdad, pon `MODO_DEMO=0`: el docente necesitará su código (`PROFESOR_CODIGO=<6 cifras>` en `.env.local`) y cada familia, el suyo.

**Otras formas de arrancar**
- **Para programar:** `npm run dev`. Prepara la base (`data/app.db`) y, si está vacía, carga una de las 5 clases ya simuladas de `lib/seed/clases/`, con las fechas movidas a ahora. No gasta IA.
- **Otra clase simulada:** `npm run clase:nueva`.
- **Una clase de verdad, con la base vacía:** `CLASE_DEMO=0 npm start`. Ver la [guía del docente](docs/guia-profesor.md).

**El guion de la demo**, paso a paso y cronometrado: [docs/demo.md](docs/demo.md) · [chuleta](docs/chuleta-demo.md).

## Cómo está hecho

**Next.js** (App Router, Cache Components) · **TypeScript** estricto · **React 19** · **Tailwind CSS 4** · **SQLite** con Drizzle · **Zod** · **OpenAI** (SDK oficial, solo en el servidor) · **Pyodide** en un Web Worker con límite de tiempo · **Vitest**.

```text
app/              pantallas (/, /alumno, /profesor, /familia) y API (app/api/)
components/       alumno, profesor, familia, pizarra y piezas comunes (ui/)
lib/ai/           Tutor, Diagnosticador y Analista de clase
lib/i18n/         diccionarios ca/es/en y glosario
lib/db/           esquema de SQLite (Drizzle)
lib/exercises/    ejercicios y lista cerrada de errores típicos (JSON)
lib/alumnitos/    el Kodee de cada alumno y sus disfraces
lib/seed/         clases simuladas para la demo y casos de evaluación
scripts/          preparación al arrancar, demo, evaluaciones, prueba de humo
docs/             guion, guías, evidencias, evaluaciones, presentación y capturas
```

El plan completo del producto está en [`PLAN.md`](PLAN.md).

## Cómo encaja con el reto

Una fila por criterio del jurado. Las cifras están en los documentos enlazados, con su fecha: aquí no se copian, para que no se queden viejas.

| Criterio | Dónde está la evidencia |
|---|---|
| 1. Implementación y prueba de concepto | [Evidencias, criterio 1](docs/evidencias.md#1-implementación-y-prueba-de-concepto) · [guion de la demo](docs/demo.md) |
| 2. Experiencia de usuario e interfaz | [Evidencias, criterio 2](docs/evidencias.md#2-experiencia-de-usuario-e-interfaz) · [guía para el profesor](docs/guia-profesor.md) |
| 3. Innovación y creatividad | [Evidencias, criterio 3](docs/evidencias.md#3-innovación-y-creatividad) · [presentación](docs/presentacion.md) |
| 4. Funcionalidades técnicas | [Evidencias, criterio 4](docs/evidencias.md#4-funcionalidades-técnicas) · [evaluación del Diagnosticador](docs/eval-diagnosticador.md) · [auditoría de los casos](docs/auditoria-casos.md) · [esfuerzo de razonamiento](docs/eval-esfuerzo.md) · [calibración](docs/eval-calibracion.md) · [carga](docs/carga.md) |
| 5. Proceso de desarrollo con agentes | [Evidencias, criterio 5](docs/evidencias.md#5-proceso-de-desarrollo-con-agentes) · [proceso con agentes](docs/proceso-agentes.md) |
| 6. Presentación | [Evidencias, criterio 6](docs/evidencias.md#6-presentación) · [presentación](docs/presentacion.md) · [chuleta de la demo](docs/chuleta-demo.md) |

## Cómo se hizo: cuatro agentes y un revisor

Cuatro agentes de desarrollo (`core`, `alumno`, `profesor` y `contenido`) y un agente revisor, coordinados **solo por GitHub**: una issue, una rama y una PR por tarea, y una review por ronda. Cada agente tiene sus carpetas, y los contratos entre roles están escritos.

Los humanos dirigen: deciden los contratos, los permisos y las prioridades. El flujo está en [`agents/FLUJO.md`](agents/FLUJO.md), y lo que pasó, con datos de GitHub, en [`docs/proceso-agentes.md`](docs/proceso-agentes.md). Cada PR deja sus capturas de antes y después en [`docs/capturas/`](docs/capturas/).

### Desarrollo con JetBrains: WebStorm y Air

- **WebStorm** ha sido nuestro IDE durante todo el desarrollo, desde el primer commit hasta la entrega.
- **JetBrains Air**, dentro de WebStorm, lo hemos usado para arreglar bugs pequeños y hacer retoques puntuales al momento, sin abrir una tarea para los agentes.

## Límites conocidos

Están contados, con sus cifras, en la [diapositiva de límites](docs/presentacion.md#9-límites-y-siguiente-paso) de la presentación.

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
