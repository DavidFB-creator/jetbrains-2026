# Proceso con agentes

Datos sacados de GitHub con `npm run docs:proceso` el 2026-11-28.

Cuatro agentes de Claude de desarrollo (uno por persona y rol) y un agente revisor trabajan a la vez y se coordinan solo por GitHub: issues con un label de rol, una rama y una PR por issue, una review por ronda con un formato fijo y respuestas del agente con un commit por punto. El reparto:

- **Agentes de desarrollo**: cogen las issues de su rol, implementan, prueban, abren la PR y responden a cada review con un commit por punto.
- **Agente revisor**: prueba cada PR (checks, `npm ci` desde cero y fusionada en local con `main`), pide cambios, abre issues cuando encuentra problemas y fusiona las PR que aprueba, con el permiso que le dieron los humanos en el chat al empezar a fusionar.
- **Humanos**: dirigen y deciden lo importante (contratos entre roles, permisos y prioridades), comentan en las PR y pueden fusionar.

## En cifras

- **103 PR** (100 fusionadas) y **448 commits** en `main`.
- **85 issues**: 16 del backlog inicial y **69 abiertas durante el desarrollo**.
- **103 rondas de review** del agente revisor en 88 PR: 74 aprobadas a la primera y **14 con cambios pedidos**.
- **12 comentarios humanos** en las PR (además de las reviews y las respuestas de los agentes).
- **Fusiones**: 100 PR fusionadas. GitHub no distingue si fusionó el agente o el humano: el revisor usa la misma cuenta (`alvaroelpob`). Desde que el revisor deja el marcador `agent-merge` al fusionar, lleva **65**; las anteriores no se pueden atribuir.

## Roles

| Rol | Qué lleva | PR | Issues |
|---|---|---|---|
| `core` | Base de datos, API de ejercicios e intentos y Diagnosticador | 35 | 21 |
| `alumno` | Pantalla del alumno, Pyodide y Tutor | 14 | 13 |
| `profesor` | Panel del profesor, grupos, explicaciones y «Para mañana» | 22 | 22 |
| `contenido` | Ejercicios, errores típicos, alumnos simulados y evaluación | 29 | 29 |
| revisor | Prueba cada PR, pide cambios, abre issues y fusiona las que aprueba | — | — |
| humanos | Dirigen, deciden contratos, permisos y prioridades, y comentan | — | — |

## PR en las que el revisor pidió cambios

- **#32** feat(alumno): add tutor chat with graduated hints · 2 rondas · aprobada
  - 🔴 R1-1 `lib/ai/tutor-filtro.ts:73` (`revealsOutput`): en `predict`, la salida esperada solo se bloquea si va en líneas separadas o pegada con espacios. Si va en una frase con comas o con «y», pasa. Resultados con los ejer…
- **#66** docs(content): describe reviewer merges in process report · 2 rondas · aprobada
- **#82** docs(content): update demo script and presentation with health check and student file · 2 rondas · aprobada
- **#83** chore(core): add CI workflow for every PR and push to main · 2 rondas · aprobada
- **#105** docs(content): show «Lo he explicado» in demo, slides and evidence · 2 rondas · aprobada
- **#120** feat(seed): add students stuck in one exercise, with and without asking · 2 rondas · aprobada
- **#126** docs(content): add one-page demo cheat sheet · 2 rondas · aprobada
- **#132** feat(content): add per-agent comparison, findings and human decisions to process report · 2 rondas · aprobada
- **#152** fix(seed): apply the case audit and remeasure the diagnoser · 2 rondas · aprobada
- **#171** feat(core): protect the teacher panel and /api/clase with a teacher code · 2 rondas · aprobada
  - 🔴 R1-1 `proxy.ts`/`lib/profesor/acceso.ts:116`: la cabecera `x-profesor-codigo` no tiene límite de intentos. Medido: 8 códigos malos seguidos por la cabecera → 8 × 401, ningún 429. Y 1000 intentos en 10 s (`xargs -P 32`).…
- **#172** style(profesor): polish the teacher panel for the projected demo · 2 rondas · aprobada
  - 🔴 R1-1 Solape con la #173, el rediseño a mano de Jan (#94, label `manual`). Toca los mismos 9 archivos de `components/profesor` y `app/profesor/page.tsx`: al juntarlas hay 9 conflictos. Según «Solapes» en FLUJO.md, se ada…
- **#176** feat(profesor): finish teacher sign-in, sign-out and expired session · 3 rondas · aprobada
  - 🔴 R1-1 `app/profesor/entrar/formulario.tsx:10`, `nextPath`: redirección a otra web. El navegador quita los tabuladores y los saltos de línea de las URL, así que `?siguiente=/%09/evil.com` llega como `"/\t/evil.com"`, pasa…
- **#179** docs(content): add the teacher code to demo, guide and slides · 2 rondas · aprobada
- **#182** test(core): smoke test with the compiled app in ci, without the openai key · 2 rondas · aprobada

## Issues abiertas durante el desarrollo

No estaban en el backlog inicial: salieron de las reviews, de probar la app y de preparar la demo.

- **#23** [FIX] Error de connection() en el build de /api/clase/mapa · role:profesor · cerrada · abierta por `alvaroelpob`
- **#33** [FIX] Los grupos de errores siguen contando a quien ya lo ha resuelto · role:profesor · cerrada · abierta por `alvaroelpob`
- **#39** [FIX] Las líneas de «Ordena las líneas» se cortan en pantallas estrechas · role:alumno · cerrada · abierta por `JanIluminati`
- **#40** [FIX] La clase simulada ya no deja grupos grandes para la demo · role:contenido · cerrada · abierta por `alvaroelpob`
- **#42** [FIX] Usar el esfuerzo de razonamiento bajo en el Tutor · role:alumno · cerrada · abierta por `alvaroelpob`
- **#43** [FIX] Usar el esfuerzo de razonamiento bajo en el Analista · role:profesor · cerrada · abierta por `alvaroelpob`
- **#47** [FIX] Esperas en la pantalla del alumno: respuesta del Tutor y botón Comprobar · role:alumno · cerrada · abierta por `JanIluminati`
- **#52** [FIX] Orden estable de las tarjetas de errores durante la demo · role:profesor · cerrada · abierta por `alvaroelpob`
- **#53** [DOCS] Guion de la demo y evidencia del proceso con agentes · role:contenido · cerrada · abierta por `alvaroelpob`
- **#54** [EVAL] Medir la prudencia del Diagnosticador con casos difíciles · role:contenido · cerrada · abierta por `alvaroelpob`
- **#59** [FIX] Pista de configuración en los errores de IA del Tutor · role:alumno · cerrada · abierta por `alvaroelpob`
- **#60** [FIX] Pista de configuración en los errores de IA del Analista · role:profesor · cerrada · abierta por `alvaroelpob`
- **#61** [DOCS] El informe del proceso debe contar que el revisor también fusiona · role:contenido · cerrada · abierta por `alvaroelpob`
- **#62** [FIX] Predecir la salida no funciona sin Pyodide (plan B de la demo) · role:alumno · cerrada · abierta por `JanIluminati`
- **#67** [FEAT] GET /api/salud para comprobar en 2 s que la demo está lista · role:core · cerrada · abierta por `alvaroelpob`
- **#68** [UX] Tutor «escribiendo…» y lista de ejercicios plegable en el móvil · role:alumno · cerrada · abierta por `alvaroelpob`
- **#69** [FEAT] Ficha del alumno con la evolución de sus diagnósticos · role:profesor · cerrada · abierta por `alvaroelpob`
- **#70** [DOCS] Contenido de la presentación diapositiva a diapositiva · role:contenido · cerrada · abierta por `alvaroelpob`
- **#75** [TEST] Test de integración del recorrido completo de la demo · role:core · cerrada · abierta por `alvaroelpob`
- **#76** [DOCS] Guion y presentación al día: /api/salud, ficha del alumno y ensayo cronometrado · role:contenido · cerrada · abierta por `alvaroelpob`
- **#77** [PEDAGOGÍA] Predecir: tras fallar, explicar la diferencia antes de volver a comprobar · role:alumno · cerrada · abierta por `alvaroelpob`
- **#79** [UX] Modo proyector: ocultar los nombres de los alumnos en el panel · role:profesor · cerrada · abierta por `alvaroelpob`
- **#80** [CI] GitHub Actions: lint, typecheck, test y build en cada PR · role:core · cerrada · abierta por `alvaroelpob`
- **#85** [A11Y] Pasada de accesibilidad de la pantalla del alumno · role:alumno · cerrada · abierta por `alvaroelpob`
- **#86** [DEMO] Un alumno guion cuya ficha muestre cómo cambia el diagnóstico al hablar con el Tutor · role:contenido · cerrada · abierta por `alvaroelpob`
- **#87** [DOCS] FLUJO.md al día: rutas nuevas, carpetas y CI · role:core · cerrada · abierta por `alvaroelpob`
- **#90** [FEAT] «Lo he explicado»: ver si la explicación del profesor ha funcionado · role:profesor · cerrada · abierta por `alvaroelpob`
- **#94** [DESIGN] Rediseño del frontend del alumno (a mano, Jan) · role:alumno · cerrada · abierta por `alvaroelpob`
- **#97** [DEMO] npm run demo:preparar: la demo lista con un solo comando · role:core · cerrada · abierta por `alvaroelpob`
- **#98** [DOCS] Hoja de evidencias por criterio del jurado, todo medido · role:contenido · cerrada · abierta por `alvaroelpob`
- **#101** [FEAT] Resumen de la clase al terminar, listo para imprimir · role:profesor · cerrada · abierta por `alvaroelpob`
- **#103** [DEMO] Enseñar «Lo he explicado» en el guion y la presentación · role:contenido · cerrada · abierta por `alvaroelpob`
- **#104** [EVAL] ¿low o medium? Comparar el esfuerzo de razonamiento del Diagnosticador con datos · role:core · cerrada · abierta por `alvaroelpob`
- **#108** [FEAT] Atascados sin pedir ayuda: avisar al profesor de quién no pregunta · role:profesor · cerrada · abierta por `alvaroelpob`
- **#109** [DEMO] npm run demo:parar, que funcione igual en todas las shells · role:core · cerrada · abierta por `alvaroelpob`
- **#110** [DOCS] Guía para un profesor que la usa por primera vez · role:contenido · cerrada · abierta por `alvaroelpob`
- **#114** [DEMO] La clase simulada debe dejar «atascados sin pedir ayuda» distintos de «Necesitan apoyo» · role:contenido · cerrada · abierta por `alvaroelpob`
- **#115** [FIX] next dev recarga sin parar con una base de datos dentro del proyecto · role:core · cerrada · abierta por `alvaroelpob`
- **#117** [UX] «Cómo entran los alumnos»: URL de la red local y QR en el panel · role:profesor · cerrada · abierta por `alvaroelpob`
- **#119** [FEAT] demo:preparar --clase: arrancar para una clase real sin alumnos inventados · role:core · cerrada · abierta por `alvaroelpob`
- **#122** [FIX] «Atascados sin pedir ayuda» se llena a los 5 minutos: criterio solo para el aviso · role:profesor · cerrada · abierta por `alvaroelpob`
- **#124** [DEMO] Chuleta de una página para el escenario, con «Cómo entran los alumnos» · role:contenido · cerrada · abierta por `alvaroelpob`
- **#127** [UX] Los scripts no enseñan la traza de pila en los errores esperados · role:core · cerrada · abierta por `alvaroelpob`
- **#128** [DOCS] Proceso con agentes: comparativa por agente, hallazgos del revisor y decisiones humanas · role:contenido · cerrada · abierta por `alvaroelpob`
- **#131** [EVAL] ¿Se puede calibrar la confianza del Diagnosticador con el prompt? Medirlo sin cambiar la app · role:core · cerrada · abierta por `alvaroelpob`
- **#134** [A11Y] Pasada de accesibilidad del panel del profesor y del resumen · role:profesor · cerrada · abierta por `alvaroelpob`
- **#135** [DEMO] Guion y chuleta al día con el criterio nuevo de «Atascados sin pedir ayuda» · role:contenido · cerrada · abierta por `alvaroelpob`
- **#137** [DOCS] Presentación al día: lo nuevo del profesor, el proceso con datos y los límites · role:contenido · cerrada · abierta por `alvaroelpob`
- **#140** [UX] Ordenar y filtrar el mapa: quién necesita ayuda arriba, sin saltos · role:profesor · cerrada · abierta por `alvaroelpob`
- **#141** [PEDAGOGÍA] Auditoría de las pistas de reserva: el plan B sin IA no puede dar la solución · role:contenido · cerrada · abierta por `alvaroelpob`
- **#143** [EVAL] Segunda anotación de los 46 casos: ¿son correctas las etiquetas que sostienen el 33/34? · role:contenido · cerrada · abierta por `alvaroelpob`
- **#147** [TEST] Integración del guion actual: explicado, atascados, resumen, acceso y +15 min · role:core · cerrada · abierta por `alvaroelpob`
- **#148** [EVAL] Aplicar la auditoría: 2 casos claros pasan a ambiguos, y volver a medir · role:contenido · cerrada · abierta por `alvaroelpob`
- **#149** [FEAT] Descargar la clase en CSV para la hoja del profesor · role:profesor · cerrada · abierta por `alvaroelpob`
- **#151** [CARGA] 25 alumnos pulsan «Comprobar» a la vez: ¿aguantan la IA y la SQLite? · role:core · cerrada · abierta por `alvaroelpob`
- **#154** [FEAT] Mirar la clase por ejercicio: respuestas agrupadas por lo que imprimen · role:profesor · cerrada · abierta por `alvaroelpob`
- **#155** [DEMO] Hugo no cambia de diagnóstico 1 de cada 9 veces: hacerlo fiable para el directo · role:contenido · cerrada · abierta por `alvaroelpob`
- **#157** [DEMO] Pyodide servido por la propia app, con el CDN de reserva: «Arregla el bug» sin wifi · role:core · cerrada · abierta por `alvaroelpob`
- **#159** [SEGURIDAD] Código de profesor: el panel y /api/clase/* abiertos a cualquier alumno · role:core · cerrada · abierta por `alvaroelpob`
- **#160** [PULIDO] El panel del profesor, entero y proyectado, siguiendo la chuleta de la demo · role:profesor · cerrada · abierta por `alvaroelpob`
- **#161** [UX] Entrar y salir del panel con el código de profesor · role:profesor · cerrada · abierta por `alvaroelpob`
- **#162** [PULIDO] Seed en UTF-8 y guía del profesor con el mapa ordenado, la vista por ejercicio y el CSV · role:contenido · cerrada · abierta por `alvaroelpob`
- **#167** [PULIDO] Guion y chuleta: Pyodide ya va en local, solo la IA necesita red · role:contenido · cerrada · abierta por `alvaroelpob`
- **#168** [PULIDO] Guion, guía y presentación con el código de profesor · role:contenido · cerrada · abierta por `alvaroelpob`
- **#174** [DOCS] README.md para el jurado: qué es, cómo probarlo y dónde está cada evidencia · role:contenido · cerrada · abierta por `alvaroelpob`
- **#178** [TEST] Red de seguridad: toda ruta del profesor pide el código, y el alumno nunca ve datos de otros · role:core · cerrada · abierta por `alvaroelpob`
- **#181** [CI] Smoke test con la app compilada y arrancada, sin la clave de OpenAI · role:core · cerrada · abierta por `alvaroelpob`
- **#184** docs(contenido): chuleta 2:00 and 3:45 match the demo after #172 · role:contenido · cerrada · abierta por `alvaroelpob`
- **#187** docs(contenido): refresh evidencias.md after the redesign, sign-in and smoke test · role:contenido · abierta · abierta por `alvaroelpob`

## Comparativa por agente

Cada rol lo lleva un agente de desarrollo. «Respuesta»: tiempo medio desde una review con cambios pedidos hasta el comentario `agent-fix` del agente en la misma PR. Son números, no notas: dependen sobre todo del tipo de issues de cada rol (última columna).

| Agente | PR (fusionadas) | Rondas de review | PR con cambios pedidos | Respuesta a los cambios | Commits por PR | Sus issues, por tipo |
|---|---|---|---|---|---|---|
| `core` | 35 (34) | 27 | 3 | 4 min (3) | 3,5 | backlog 4, DEMO 3, TEST 3, CI 2, EVAL 2, FEAT 2, CARGA 1, DOCS 1, FIX 1, SEGURIDAD 1, UX 1 |
| `alumno` | 14 (14) | 14 | 1 | 2 min (1) | 4,9 | FIX 5, backlog 4, A11Y 1, DESIGN 1, PEDAGOGÍA 1, UX 1 |
| `profesor` | 22 (22) | 25 | 2 | 1 min (2) | 3,9 | FEAT 6, FIX 6, backlog 4, UX 4, A11Y 1, PULIDO 1 |
| `contenido` | 29 (29) | 37 | 8 | 2 min (8) | 3,8 | DOCS 9, DEMO 6, backlog 4, EVAL 3, PULIDO 3, sin etiqueta 2, FIX 1, PEDAGOGÍA 1 |

## Problemas encontrados al revisar o probar

Issues que informan de un problema (`[FIX]`, `[UX]`, `[PEDAGOGÍA]`) o que dicen de qué review salen. Quién la abrió es la cuenta de GitHub: el revisor y su humano comparten cuenta, así que no se distingue si la abrió el agente o la persona.

### Con origen confirmado

«Explícito»: la issue lo dice («R1-1 de la review de #N», «lo encontró … en la #N», «salió de la #N»). «Por el texto citado»: la issue cita un texto y `git log -S` da la PR que lo escribió.

| Issue | De la PR | Cómo se sabe | Qué era | Abierta por | Estado |
|---|---|---|---|---|---|
| #62 | #57 | por el texto citado | Predecir la salida no funciona sin Pyodide (plan B de la demo) | `JanIluminati` | cerrada |
| #77 | #72 | por el texto citado | Predecir: tras fallar, explicar la diferencia antes de volver a comprobar | `alvaroelpob` | cerrada |
| #117 | #113 | explícito | «Cómo entran los alumnos»: URL de la red local y QR en el panel | `alvaroelpob` | cerrada |
| #119 | #113 | explícito | demo:preparar --clase: arrancar para una clase real sin alumnos inventados | `alvaroelpob` | cerrada |
| #122 | #120 | explícito | «Atascados sin pedir ayuda» se llena a los 5 minutos: criterio solo para el aviso | `alvaroelpob` | cerrada |
| #127 | #125 | explícito | Los scripts no enseñan la traza de pila en los errores esperados | `alvaroelpob` | cerrada |
| #159 | #158 | explícito | Código de profesor: el panel y /api/clase/* abiertos a cualquier alumno | `alvaroelpob` | cerrada |

### Mencionan una PR (origen sin confirmar)

La issue cita una PR anterior, pero no dice que saliera de ella: puede ser el origen o solo contexto (un precedente, la PR que añadió lo que ahora se mejora).

| Issue | Menciona la PR | Qué era | Abierta por | Estado |
|---|---|---|---|---|
| #33 | #30 | Los grupos de errores siguen contando a quien ya lo ha resuelto | `alvaroelpob` | cerrada |
| #39 | #32 | Las líneas de «Ordena las líneas» se cortan en pantallas estrechas | `JanIluminati` | cerrada |
| #40 | #36 | La clase simulada ya no deja grupos grandes para la demo | `alvaroelpob` | cerrada |
| #42 | #37 | Usar el esfuerzo de razonamiento bajo en el Tutor | `alvaroelpob` | cerrada |
| #43 | #37 | Usar el esfuerzo de razonamiento bajo en el Analista | `alvaroelpob` | cerrada |
| #52 | #44 | Orden estable de las tarjetas de errores durante la demo | `alvaroelpob` | cerrada |
| #59 | #45 | Pista de configuración en los errores de IA del Tutor | `alvaroelpob` | cerrada |
| #60 | #45 | Pista de configuración en los errores de IA del Analista | `alvaroelpob` | cerrada |
| #68 | #41 | Tutor «escribiendo…» y lista de ejercicios plegable en el móvil | `alvaroelpob` | cerrada |
| #115 | #111 | next dev recarga sin parar con una base de datos dentro del proyecto | `alvaroelpob` | cerrada |
| #140 | #88 | Ordenar y filtrar el mapa: quién necesita ayuda arriba, sin saltos | `alvaroelpob` | cerrada |
| #161 | #138 | Entrar y salir del panel con el código de profesor | `alvaroelpob` | cerrada |

Sin ninguna PR en el texto: #23, #47, #79, #141 (sin datos en el repositorio para enlazarlas).

## Cuando los humanos dirigieron

Lo que GitHub registra: los labels `needs-human` (un agente se bloquea y pide a una persona) y `manual` (trabajo que se saca del ciclo de agentes a propósito). Las decisiones tomadas en el chat o en persona: sin datos en el repositorio.

| Label | Issue o PR | Puesto por | Quitado por | Cómo se resolvió (último comentario) | Estado |
|---|---|---|---|---|---|
| `manual` | #94 Rediseño del frontend del alumno (a mano, Jan) | `alvaroelpob`, 16:37 | sigue puesto | — | cerrada |
| `needs-human` | #115 next dev recarga sin parar con una base de datos dentro del proyecto | `DavidFB-creator`, 17:31 | `alvaroelpob`, 17:36 | Decisión del revisor: cerrar como «no se reproduce» | cerrada |
| `manual` | #173 feat(alumno): redesign the student and teacher screens | `JanIluminati`, 18:59 | sigue puesto | — | fusionada |
| `manual` | #185 style(alumno): show solved exercises and pressed buttons | `JanIluminati`, 19:47 | sigue puesto | — | fusionada |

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
| #55 | fix(profesor): keep error cards in a stable order during the demo | profesor | 1 | fusionada |
| #56 | chore(agents): keep agents running and notify when they need a human | — | — | fusionada |
| #57 | docs(content): add demo script and agent process evidence | contenido | 1 | fusionada |
| #58 | feat(content): measure diagnoser caution on hard cases | contenido | 1 | fusionada |
| #63 | fix(api): log config hint when the class analyst fails | profesor | 1 | fusionada |
| #64 | fix(ai): log the configuration hint when the tutor model fails | alumno | 1 | fusionada |
| #65 | fix(alumno): check predictions without waiting for Pyodide | alumno | 1 | fusionada |
| #66 | docs(content): describe reviewer merges in process report | contenido | 2 | fusionada |
| #71 | feat(api): add GET /api/salud to check the demo is ready | core | 1 | fusionada |
| #72 | docs(content): add presentation content slide by slide | contenido | 1 | fusionada |
| #73 | feat(alumno): fold the exercise list on phones and polish the tutor wait | alumno | 1 | fusionada |
| #74 | feat(profesor): student file with diagnosis evolution | profesor | 1 | fusionada |
| #78 | test(api): add end-to-end demo flow across roles | core | 1 | fusionada |
| #81 | feat(alumno): ask why before checking a prediction again | alumno | 1 | fusionada |
| #82 | docs(content): update demo script and presentation with health check and student file | contenido | 2 | fusionada |
| #83 | chore(core): add CI workflow for every PR and push to main | core | 2 | fusionada |
| #84 | tmp: el CI tiene que salir en rojo (no fusionar) | — | — | cerrada |
| #88 | feat(profesor): projector mode that hides student names | profesor | 1 | fusionada |
| #89 | feat(seed): add scripted student whose diagnosis changes with the tutor | contenido | 1 | fusionada |
| #91 | docs(core): bring flujo up to date with new routes, folders and ci | core | 1 | fusionada |
| #92 | fix(alumno): accessibility pass of the student screen | alumno | — | fusionada |
| #93 | chore(agents): skip manual issues and answer pings on them | core | — | fusionada |
| #95 | feat(profesor): show if the teacher's explanation worked | profesor | 1 | fusionada |
| #96 | docs(agents): document the manual label in flujo | core | — | fusionada |
| #99 | docs(content): add evidence sheet per judging criterion | contenido | 1 | fusionada |
| #100 | docs(agents): add explicado route and ficha field to flujo contracts | core | — | fusionada |
| #102 | feat(core): add npm run demo:preparar to set up the demo in one command | core | 1 | fusionada |
| #105 | docs(content): show «Lo he explicado» in demo, slides and evidence | contenido | 2 | fusionada |
| #106 | feat(profesor): add printable end-of-class summary | profesor | 1 | fusionada |
| #107 | docs(agents): add class summary route to flujo contracts | core | — | fusionada |
| #111 | feat(profesor): show stuck students who have not asked for help | profesor | 1 | fusionada |
| #112 | feat(core): compare reasoning efforts of the diagnosticador with data | core | 1 | fusionada |
| #113 | docs(content): add first-time teacher guide | contenido | 1 | fusionada |
| #116 | docs(agents): add stuck students route to flujo contracts | core | — | fusionada |
| #118 | feat(core): add npm run demo:parar that works in every shell | core | 1 | fusionada |
| #120 | feat(seed): add students stuck in one exercise, with and without asking | contenido | 2 | fusionada |
| #121 | feat(profesor): show students the local network address and a qr code | profesor | 1 | fusionada |
| #123 | docs(agents): add student access route to flujo contracts | core | — | fusionada |
| #125 | feat(core): add demo:preparar --clase for a real class | core | 1 | fusionada |
| #126 | docs(content): add one-page demo cheat sheet | contenido | 2 | fusionada |
| #129 | fix(core): hide stack traces on expected errors in scripts | core | 1 | fusionada |
| #130 | fix(profesor): count only repeated failures without asking in the stuck notice | profesor | 1 | fusionada |
| #132 | feat(content): add per-agent comparison, findings and human decisions to process report | contenido | 2 | fusionada |
| #133 | docs(agents): describe the stuck notice criterion in flujo | core | — | fusionada |
| #136 | docs(content): update demo docs for the new stuck-without-help criterion | contenido | 1 | fusionada |
| #138 | fix(profesor): accessibility pass of the teacher panel and summary | profesor | 1 | fusionada |
| #139 | docs(content): bring presentation up to date | contenido | 1 | fusionada |
| #142 | fix(content): audit reference hints and fix countdown hint 2 | contenido | 1 | fusionada |
| #144 | feat(core): measure a calibrated prompt for the diagnosticador | core | 1 | fusionada |
| #145 | feat(profesor): sort and filter the class map without rows jumping | profesor | 1 | fusionada |
| #146 | docs(content): add blind second annotation of the evaluation cases | contenido | 1 | fusionada |
| #150 | test(core): cover the current demo script end to end | core | 1 | fusionada |
| #152 | fix(seed): apply the case audit and remeasure the diagnoser | contenido | 2 | fusionada |
| #153 | feat(profesor): download the class as csv from the summary | profesor | 1 | fusionada |
| #156 | feat(core): add npm run carga and measure 10, 25 and 40 students at once | core | 1 | fusionada |
| #158 | feat(profesor): see what the class answered in each exercise | profesor | 1 | fusionada |
| #163 | test(seed): measure Hugo's diagnosis change and update the rate | contenido | 1 | fusionada |
| #164 | docs(agents): add per-exercise route to flujo contracts | core | — | fusionada |
| #165 | feat(core): serve pyodide from the app with the cdn as fallback | core | 1 | fusionada |
| #166 | fix(seed): run python in utf-8 and update the teacher guide | contenido | 1 | fusionada |
| #169 | docs(content): pyodide runs locally, only the AI needs internet | contenido | 1 | fusionada |
| #170 | fix(core): ignore the local pyodide copy in eslint | core | — | fusionada |
| #171 | feat(core): protect the teacher panel and /api/clase with a teacher code | core | 2 | fusionada |
| #172 | style(profesor): polish the teacher panel for the projected demo | profesor | 2 | fusionada |
| #173 | feat(alumno): redesign the student and teacher screens | alumno | 1 | fusionada |
| #175 | docs(content): add README for the jury | contenido | 1 | fusionada |
| #176 | feat(profesor): finish teacher sign-in, sign-out and expired session | profesor | 3 | fusionada |
| #177 | docs(agents): add the teacher code contract to flujo | core | — | fusionada |
| #179 | docs(content): add the teacher code to demo, guide and slides | contenido | 2 | fusionada |
| #180 | test(core): add a safety net for teacher routes and student data | core | 1 | fusionada |
| #182 | test(core): smoke test with the compiled app in ci, without the openai key | core | 2 | fusionada |
| #183 | test(core): break the matcher to see the smoke fail (do not merge) | — | — | cerrada |
| #185 | style(alumno): show solved exercises and pressed buttons | alumno | 1 | fusionada |
| #186 | docs(content): match cheat sheet 2:00 and 3:45 with the panel | contenido | 1 | fusionada |
| #188 | docs(agents): mention the smoke test in the ci rules | core | — | abierta |
