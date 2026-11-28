# Proceso con agentes

Datos sacados de GitHub con `npm run docs:proceso` el 2026-11-28.

Cuatro agentes de Claude de desarrollo (uno por persona y rol) y un agente revisor trabajan a la vez y se coordinan solo por GitHub: issues con un label de rol, una rama y una PR por issue, una review por ronda con un formato fijo y respuestas del agente con un commit por punto. Los humanos dirigen, comentan y fusionan.

## En cifras

- **30 PR** (29 fusionadas) y **162 commits** en `main`.
- **26 issues**: 16 del backlog inicial y **10 abiertas durante el desarrollo**.
- **29 rondas de review** del agente revisor en 28 PR: 27 aprobadas a la primera y **1 con cambios pedidos**.
- **3 comentarios humanos** en las PR (además de las reviews y las respuestas de los agentes).

## Roles

| Rol | Qué lleva | PR | Issues |
|---|---|---|---|
| `core` | Base de datos, API de ejercicios e intentos y Diagnosticador | 8 | 4 |
| `alumno` | Pantalla del alumno, Pyodide y Tutor | 7 | 7 |
| `profesor` | Panel del profesor, grupos, explicaciones y «Para mañana» | 8 | 8 |
| `contenido` | Ejercicios, errores típicos, alumnos simulados y evaluación | 6 | 7 |
| revisor | Prueba cada PR (checks, `npm ci` desde cero, fusión en local con `main`) y comenta qué falta | — | — |

## PR en las que el revisor pidió cambios

- **#32** feat(alumno): add tutor chat with graduated hints · 2 rondas · aprobada
  - 🔴 R1-1 `lib/ai/tutor-filtro.ts:73` (`revealsOutput`): en `predict`, la salida esperada solo se bloquea si va en líneas separadas o pegada con espacios. Si va en una frase con comas o con «y», pasa. Resultados con los ejer…

## Issues abiertas durante el desarrollo

No estaban en el backlog inicial: salieron de las reviews, de probar la app y de preparar la demo.

- **#23** [FIX] Error de connection() en el build de /api/clase/mapa · role:profesor · cerrada · abierta por `alvaroelpob`
- **#33** [FIX] Los grupos de errores siguen contando a quien ya lo ha resuelto · role:profesor · cerrada · abierta por `alvaroelpob`
- **#39** [FIX] Las líneas de «Ordena las líneas» se cortan en pantallas estrechas · role:alumno · cerrada · abierta por `JanIluminati`
- **#40** [FIX] La clase simulada ya no deja grupos grandes para la demo · role:contenido · cerrada · abierta por `alvaroelpob`
- **#42** [FIX] Usar el esfuerzo de razonamiento bajo en el Tutor · role:alumno · cerrada · abierta por `alvaroelpob`
- **#43** [FIX] Usar el esfuerzo de razonamiento bajo en el Analista · role:profesor · cerrada · abierta por `alvaroelpob`
- **#47** [FIX] Esperas en la pantalla del alumno: respuesta del Tutor y botón Comprobar · role:alumno · cerrada · abierta por `JanIluminati`
- **#52** [FIX] Orden estable de las tarjetas de errores durante la demo · role:profesor · abierta · abierta por `alvaroelpob`
- **#53** [DOCS] Guion de la demo y evidencia del proceso con agentes · role:contenido · abierta · abierta por `alvaroelpob`
- **#54** [EVAL] Medir la prudencia del Diagnosticador con casos difíciles · role:contenido · abierta · abierta por `alvaroelpob`

## Todas las PR

| PR | Título | Rol | Rondas | Estado |
|---|---|---|---|---|
| #17 | chore(core): scaffold next.js app with tooling | core | 1 | fusionada |
| #18 | feat(core): add database schema, shared types and exercise loader | core | 1 | fusionada |
| #19 | feat(core): add exercises and attempts api | core | 1 | fusionada |
| #20 | feat(alumno): add home screen and student session | alumno | 1 | fusionada |
| #21 | feat(profesor): add live class map | profesor | 1 | fusionada |
| #22 | feat(alumno): run fix exercises in a pyodide web worker | alumno | 1 | fusionada |
| #24 | feat(alumno): add predict and parsons exercises | alumno | 1 | fusionada |
| #25 | feat(content): add range exercises and misconception list | contenido | 1 | fusionada |
| #26 | feat(seed): add labeled wrong-attempt fixtures | contenido | 1 | fusionada |
| #27 | fix(api): await connection() outside try in class map route | profesor | 1 | fusionada |
| #28 | feat(ai): add multi-step diagnoser with per-student memory | core | 1 | fusionada |
| #29 | feat(seed): add simulated class | contenido | 1 | fusionada |
| #30 | feat(profesor): group students by misconception | profesor | 1 | fusionada |
| #31 | feat(profesor): propose alternative explanations for a group | profesor | 1 | fusionada |
| #32 | feat(alumno): add tutor chat with graduated hints | alumno | 2 | fusionada |
| #34 | test(content): add diagnoser evaluation script | contenido | 1 | fusionada |
| #35 | feat(profesor): draft a warm-up for the next class | profesor | 1 | fusionada |
| #36 | fix(profesor): drop students who solved the exercise from error groups | profesor | 1 | fusionada |
| #37 | feat(ai): low reasoning effort and neutral evidence in the diagnoser | core | 1 | fusionada |
| #38 | docs(content): add diagnoser evaluation results | contenido | 1 | fusionada |
| #41 | fix(alumno): stop clipping parsons lines on narrow screens | alumno | 1 | fusionada |
| #44 | fix(seed): keep demo groups and add live resolver | contenido | 1 | fusionada |
| #45 | feat(ai): log config hints when the diagnoser fails | core | 1 | fusionada |
| #46 | feat(ai): use the configured reasoning effort in the tutor | alumno | 1 | fusionada |
| #48 | chore(core): apply pending review points | core | 1 | fusionada |
| #49 | perf(alumno): cut waits for tutor replies and the check button | alumno | 1 | fusionada |
| #50 | feat(api): keep the diagnosis on the server | core | 1 | fusionada |
| #51 | perf(ai): use low reasoning effort in class analyst | profesor | 1 | fusionada |
| #55 | fix(profesor): keep error cards in a stable order during the demo | profesor | — | abierta |
| #56 | chore(agents): keep agents running and notify when they need a human | — | — | fusionada |
