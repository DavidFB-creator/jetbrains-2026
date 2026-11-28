# Radar de clase

Proyecto para el reto JetBrains «No code / Low code» de la HackEPS 2026. El plan completo está en @PLAN.md: léelo antes de cualquier tarea.

## Documentación del reto (`vault/`)

La documentación oficial del reto está en `vault/`. Es la fuente de verdad: si algo de PLAN.md o de este fichero choca con ella, manda `vault/` y avísanos.
- `vault/jetbrains-reto.md`: enunciado oficial, objetivos, criterios del jurado y recursos con enlaces.
- `vault/jetbrains-presentacion.md`: diapositivas de la presentación del reto, con la imagen de cada una.
- `vault/img/`: imágenes de los documentos (`presentacion/slide-01.jpg` … `slide-14.jpg` y `reto/jetbrains-logo.png`). Míralas cuando el texto no baste; por ejemplo, las diapositivas 7 y 8 son ejemplos visuales de inspiración (Scratch y un editor de nodos).
- Las imágenes de `vault/img/` son material de referencia: no las uses en la app salvo que lo pidamos.

Consúltala antes de tomar decisiones de diseño o de alcance, y cuando dudes de si algo cumple el reto. Si añadimos documentos nuevos, irán también en `vault/`.

## Qué es

Web app con dos pantallas para una clase de programación:
- **Alumno:** arregla, predice u ordena código (nunca escribe desde cero) y recibe pistas de un tutor de IA.
- **Profesor:** ve los errores de toda la clase agrupados y elige entre las opciones que le propone la IA.

## Stack

**Next.js** (App Router) con **TypeScript** en modo `strict`, React y Tailwind CSS. Un solo proyecto (ver estructura en PLAN.md, sección 8):
- `app/alumno/` y `app/profesor/`: las dos pantallas.
- `app/api/`: Route Handlers (el backend).
- `lib/ai/`: prompts y llamadas a OpenAI con el SDK oficial para Node.
- `lib/db/`: SQLite.
- Validación con Zod.

Notas:
- El código Python del alumno se ejecuta en el navegador con **Pyodide**, en un Web Worker y con límite de tiempo.
- Server Components por defecto; `"use client"` solo donde haga falta interactividad.
- Nada de JavaScript suelto: todo `.ts` / `.tsx`.
- Gestor de paquetes: `npm`.

## Reglas pedagógicas (obligatorias en todo el código y en todos los prompts)

1. **El Tutor nunca da la solución ni el código corregido.** Solo preguntas y pistas graduales, de más general a más concreta.
2. **El alumno nunca escribe código desde cero.** Los ejercicios son de arreglar, predecir u ordenar.
3. **La IA no decide por el profesor.** Propone 2 o 3 opciones; el profesor elige o edita.
4. Los diagnósticos usan una lista cerrada de errores típicos (ver PLAN.md, sección 7) y siempre devuelven JSON validado.

## Reglas técnicas

- La clave de OpenAI va en `.env.local` (`OPENAI_API_KEY`), nunca en el repositorio. Crea `.env.example` sin la clave. **Nunca** uses el prefijo `NEXT_PUBLIC_` para la clave.
- La clave de OpenAI es **solo para la IA del producto**. No la uses para generar código.
- Todas las llamadas a OpenAI se hacen en el servidor (Route Handlers o `lib/ai/` con `import "server-only"`), nunca desde componentes de cliente.
- Respuestas de la IA que alimentan la interfaz o la base de datos: JSON con esquema, validado antes de usarlo.
- Los textos de la interfaz, en castellano.

## Forma de trabajar

- Trabaja **por fases** (PLAN.md, sección 9). Al acabar cada fase tiene que haber algo que funcione y se pueda enseñar.
- Antes de un cambio grande que no esté en tu issue, explica el plan y espera el visto bueno. Las issues del backlog ya son el plan aprobado: dentro de ellas, trabaja sin pedir confirmación.
- Commits pequeños y frecuentes: forman parte de la evaluación.
- Mensajes de commit **en inglés, de una sola línea corta y en formato Conventional Commits** (por ejemplo `feat(profesor): add teacher dashboard`, `fix(alumno): fix hint ladder`). Sin cuerpo largo.
- **Nunca** añadas `Co-Authored-By` ni ninguna atribución a Claude o a la IA en commits ni en PR: ni en el mensaje, ni en el título, ni en la descripción, ni en los comentarios.
- No añadas funcionalidades fuera del plan sin preguntar.

## Trabajo en paralelo con agentes

Somos 4 agentes de desarrollo (`core`, `alumno`, `profesor` y `contenido`) y 1 revisor, coordinados solo por GitHub. Los roles, las carpetas de cada uno, los contratos entre roles y el flujo de issues, PR y reviews están en @agents/FLUJO.md: léelo antes de cualquier tarea.

### Arranque: «Soy …»

Si el primer mensaje de la sesión es una presentación («Soy Alvaro», «soy jan», «Soy Reviewer»…), arranca así:
1. Busca a esa persona en la tabla «Quién es quién» de `agents/FLUJO.md`, sin importar mayúsculas ni tildes.
2. Lee el prompt de su rol (`agents/prompts/<rol>.md`) y síguelo como si te lo hubieran pegado: empieza el ciclo ya, sin preguntar nada.
3. Antes de empezar, dile en una línea qué rol has cogido («Hola, Jan: soy el agente de `alumno`. Empiezo.»).
4. Lo primero del prompt es escribir el rol en `.agent-tmp/rol`. Desde ese momento un hook (`agents/hooks/no-parar.sh`) no deja que la sesión termine su turno salvo que haya `.agent-tmp/pausa`. Si el humano dice «pausa» o «para», escribe el motivo en `.agent-tmp/pausa` y para. Una sesión normal (sin «Soy …») no se ve afectada.

«Soy Reviewer» (o «Soy el revisor») arranca el agente revisor, aunque quien lo lleve también tenga un rol de desarrollo. Si el nombre no está en la tabla, pregunta qué rol tiene antes de hacer nada.
