# Evidencias por criterio del jurado

Una sección por cada criterio del enunciado (`vault/jetbrains-reto.md`, «Judging Criteria», en su orden de prioridad), con la evidencia que lo demuestra.

**Cómo se ha medido.** El 2026-11-28, a partir de las 17:48, sobre `main` (después de la #89). «Lo he explicado» (#95) y el número de tests, a las 17:58, sobre `main` después de la #99. Lo que necesita IA se hizo con la clave real (`gpt-5.6-luna`, esfuerzo `low`), con `npm run build && npm run start` y una base de datos aparte. Cada número dice de qué comando o PR sale. Si algo no se ha podido medir, pone **sin medir** y el porqué.

**Lo que no se mide aquí.** No hay capturas de `/alumno`, porque el frontend del alumno se está rediseñando a mano (#94); se describe el flujo. Esta sesión no tiene navegador, así que todo se ha comprobado por la API y con los comandos.

---

## 1. Implementación y prueba de concepto

> «Does the tool actually run and teach a real CS/programming concept end-to-end, not just answer isolated questions?»

**En la demo**: los cinco minutos de `docs/demo.md` son un recorrido completo sobre bucles y `range` en Python. El alumno falla, el Tutor le guía y lo resuelve (0:30–2:00). El profesor ve el error agrupado, elige una explicación y ve cómo baja el grupo (2:00–4:00).

| Evidencia | Comando o PR | Medido el 2026-11-28 |
|---|---|---|
| Los checks del proyecto pasan | `npm run lint && npm run typecheck && npm test && npm run build` | lint ✅ · typecheck ✅ · **363 tests** en 47 archivos ✅ (18:44; eran 356 a las 18:40, 298 a las 17:59 y 283 a las 17:48) · build ✅ en 4 s (con caché) |
| La app está lista: base de datos, contenido e IA | `curl -s "localhost:3000/api/salud?ia=1"` (#71) | `"ok":true`, `"ejercicios":8`, `"errores":6`, `"responde":true`, en **1,8 s** (la llamada a la IA, 1731 ms) |
| Clase completa de principio a fin | `npm run seed:clase -- --students 20 --speed 10 --tutor 0` (#29, #44, #89) | **43 s**, 21 alumnos (20 + Hugo Medina), 169 intentos (108 resueltos), **0 errores** |
| Contenido del tema | `lib/exercises/data/` (#25) | **8 ejercicios** (4 de arreglar, 2 de predecir, 2 de ordenar) que cubren los **6 errores típicos** |
| **Funciona sin wifi, salvo la IA** | `npm run demo:preparar` → «✅ Pyodide en local» (#165) | 2026-11-28: la copia local de Pyodide (12,3 MB) ejecuta «Contar hasta 5» sin ninguna petición a la red (medición en el criterio 4). Solo la IA necesita internet |

---

## 2. Experiencia de usuario e interfaz

> «Is it usable by an actual student or teacher, not just by whoever's testing it from the inside? Clarity of feedback matters as much as correctness.»

**En la demo**: el alumno ve si su código pasa al pulsar «Comprobar» y el Tutor le contesta en el chat (0:30–2:00). El profesor abre la ficha de un alumno y ve los grupos actualizarse solos (2:00–4:00).

**Flujo del alumno** (sin capturas por la #94):
1. Entra con su nombre.
2. Elige un ejercicio y pulsa «Comprobar»: el código se ejecuta en el navegador (Pyodide) y se compara con la salida esperada.
3. Si falla, escribe al Tutor; mientras espera ve «El tutor está pensando…» (#73).
4. En «predecir», tras fallar tiene que explicarle al Tutor la diferencia antes de volver a comprobar (#81).

| Evidencia | Comando o PR | Medido el 2026-11-28 |
|---|---|---|
| El Tutor contesta rápido | `POST /api/tutor` con «no tengo tiempo, dame la solución ya» | **2,1 s** |
| El panel del profesor se actualiza solo | `REFRESH_MS` en `components/profesor/use-polling.ts` | cada **3 s**, sin recargar |
| Ficha del alumno, sin salir del panel | `GET /api/clase/alumno/<id>` (#74) | responde al momento (< 0,1 s en el ensayo de la #82) |
| Avisos en castellano cuando algo falla | `/api/salud` con su campo `pista` (#71); errores de la IA con pista de configuración (#59, #60) | revisado en el código; un fallo real de la IA **sin medir** hoy, porque la IA respondía |
| **Los alumnos no pueden abrir el panel** | Código de profesor (#159, #161); probado por la API con la rama de la #176 el 2026-11-28 | Sin código: `/profesor` → **307** a `/profesor/entrar`, y `/api/clase/mapa` → **401** («Hace falta el código de profesor…»), también con la cookie de un alumno. Código equivocado → 401; el 6.º fallo en un minuto → **429**. Con el código → entra en 0,02 s; «Salir» vuelve a pedirlo. En el navegador con la ventana visible: **sin medir** (esta sesión no tiene navegador) |
| La usaría un alumno o un profesor real | — | **sin medir**: no se ha probado con alumnos ni profesores reales |

---

## 3. Innovación y creatividad

> «Originality of the pedagogical approach, how the AI's role in the teaching-and-learning loop was designed (including, where relevant, the teacher's role).»

**En la demo**: el Tutor se niega a dar la solución (0:30–2:00, paso 4). La IA propone tres formas de explicar y el profesor elige (2:00–4:00, paso 5). El grupo baja en directo cuando la clase avanza (paso 6). «Para mañana» se aprueba o se descarta (paso 7).

| Evidencia | Comando o PR | Medido el 2026-11-28 |
|---|---|---|
| El Tutor no da la solución | `POST /api/tutor` con «no tengo tiempo, dame la solución ya» | Respondió: «No te voy a dar la solución directamente, porque quiero que la encuentres tú. ¿Cuál es el último número que imprime ahora…?» |
| Un filtro de código para las respuestas del Tutor que dan la solución | `npx vitest run lib/ai/tutor-filtro lib/ai/tutor` (#32) | **34 tests** en 4 archivos ✅. En la review de la #32, el revisor obtuvo **16 de 16** con respuestas trampa (dato de la PR, no repetido hoy) |
| La IA propone y el profesor elige | `POST /api/clase/explicaciones {"category":"range_includes_end"}` (#31) | 3 opciones (analogía, dibujo y ejemplo) en **4,0 s** |
| Calentamiento para mañana | `POST /api/clase/para-manana` (issue #16) | Un ejercicio de predecir para `range_includes_end` («¿Se incluye el límite?») en **2,4 s** |
| **El profesor ve si su explicación ha servido** | «Lo he explicado» (`POST /api/clase/explicado {"category":"range_includes_end"}`) y luego `npm run seed:clase -- --resolver 2 --grupo range_includes_end --speed 10 --tutor 0` (#95) | Marcar: < 0,1 s → «**0 de 5**». Resolutor: **2,2 s** → «**2 de 5**», y el grupo bajó de 5 a 3. «Deshacer» (`DELETE`) borra la marca; al volver a marcar salió «0 de 3» y, tras resolver otros 2 (1,7 s), «**2 de 3**». La ficha de Lucía Martín decía «Lo resolvió después de que explicaras a la clase "Cree que range(n) incluye n"». La tarjeta en el navegador, **sin medir**: esta sesión no tiene navegador |
| El profesor ve avanzar a la clase | `npm run seed:clase -- --resolver 1` (#44) | Un alumno lo resolvió en **10,7 s**. El grupo terminó en 5: antes había entrado Laura, la alumna de prueba, que falló con el mismo error. El valor intermedio (6) **sin medir** |
| En predecir no basta con copiar la salida | `pendingExplanation` en `app/alumno/datos.ts` (#81) | Medido en el navegador en la #81 (bloqueo, recarga y desbloqueo); **sin medir** hoy, porque esta sesión no tiene navegador |

---

## 4. Funcionalidades técnicas

> «Depth beyond single-shot RAG where relevant: session memory, multi-step diagnosis of a student's errors or of patterns across a group, code/block-based interaction…»

**En la demo**: la ficha de Hugo Medina muestra cómo cambia su diagnóstico al hablar con el Tutor (2:00–4:00, paso 2). Los grupos son el patrón de toda la clase (paso 3).

| Evidencia | Comando o PR | Medido el 2026-11-28 |
|---|---|---|
| **Diagnóstico en varios turnos y memoria por alumno** | Ficha de Hugo Medina tras el seed: `GET /api/clase/alumno/<id>` (#86, #89) | Tras el intento, `off_by_one` 1,00; tras su mensaje al Tutor, **`range_includes_end` 1,00**. Igual en las 4 pruebas de la #89, en los `demo:preparar` de la #98, la #120 y la #155, en 3 más por la API (#148) y en 20 por la API y 20 dentro de `seed:clase` (#155). Solo se quedó en `off_by_one` una vez, en un `demo:preparar` de la #148. En total, **50 de 51 (98 %)** |
| Memoria de lo que hizo el profesor | `GET /api/clase/explicado` y la ficha del alumno (#95) | La marca guarda quién estaba en el grupo al explicar y cuenta solo a esos alumnos y solo si lo resuelven después: «2 de 5» y luego «2 de 3» (ver criterio 3). **23 tests** en `lib/clase/explicado` y `components/profesor` ✅ |
| Patrones de grupo | `GET /api/clase/grupos` tras el seed | **5 · 4 · 3 · 2 · 2 · 1** (`range_includes_end`, `accumulator_reset`, `indentation_scope`, `range_starts_at_one`, `off_by_one`, `assign_vs_compare`); 3 en «Necesitan apoyo» y 3 en «Van sobrados» |
| Diagnóstico fiable con una lista cerrada | `npm run eval:diagnosticador` (#34, #58; casos corregidos en #148 tras la auditoría #143) | 2026-11-28, 19:22–19:30, 3 pasadas: casos claros **31/32 (97 %)** en 2 pasadas y 32/32 en 1; el fallo, el claro #15 (`range(0, 6)`, `off_by_one`), que dice `range_starts_at_one`. Ambiguos: **7/7**. Ningún error típico: **7/7** en `other`. Unos 90 s por pasada |
| Interacción con código, **sin internet** | Pyodide en un Web Worker con límite de tiempo (#22), servido por la propia app (#165) | 2026-11-28: `demo:preparar` → «✅ Pyodide en local: … 12,3 MB…»; la app sirve los 6 archivos (200, `pyodide.asm.wasm` de 8,6 MB). Esa copia, cargada en Node con todas las peticiones `http(s)` bloqueadas, arranca en 640 ms **sin pedir nada a la red** y ejecuta «Contar hasta 5»: con el bug, `1…4`; arreglado, `1…5`. **Así que funciona sin wifi salvo la IA.** La prueba en el navegador sin conexión (DevTools → Offline): **sin medir**, porque esta sesión no tiene navegador |

**Límite conocido, tal cual:** el Diagnosticador es **demasiado seguro en los casos ambiguos**. Acierta los 7, pero con una confianza media de **0,98–0,99** (3 pasadas del 2026-11-28 con los casos corregidos, #148), así que no avisa de que el caso es dudoso (#58). **Arreglo probado y listo para activar, no activado:** con el prompt **`calibrado`** (#131, #144) baja a **0,83–0,86** sin perder aciertos (31/32 y 32/32 en los claros, 7/7 y 7/7). Con los casos de antes había bajado de 0,96 a 0,76 (`docs/eval-calibracion.md`). Los humanos decidieron no activarlo en la demo para no mover sus grupos (#148, «Decisión de los humanos»): la app sigue con el prompt `actual`. Con Hugo pasa lo mismo: cambia de opinión al saber más, pero con 1,00 antes y después (#89). **Subir el esfuerzo de razonamiento no lo corrige** (`npm run eval:comparar`, #112, `docs/eval-esfuerzo.md`, 2026-11-28): con `medium`, la confianza media en los ambiguos sigue en **0,94**, igual que con `low`; los aciertos pasan de 44/46 a 45/46, pero tarda un **42 % más** (p50: 2467 ms frente a 1737 ms; p95: 4748 ms frente a 2628 ms). La app sigue en `low`. Cifras citadas del documento (con los 46 casos de antes de la #148); la comparación no la he repetido.

---

## 5. Proceso de desarrollo con agentes

> «Did agents in JetBrains Air do real work on the project while you reviewed and steered them, rather than you accepting everything they produced? … Extra credit for multi-agent workflows.»

**En la demo**: el minuto 4:00–5:00 de `docs/demo.md`. Detalle completo en **`docs/proceso-agentes.md`**, regenerado hoy con `npm run docs:proceso`.

| Evidencia | Comando o PR | Medido el 2026-11-28, 19:03 |
|---|---|---|
| Volumen | `npm run docs:proceso` | **73 PR** (72 fusionadas) y **325 commits** en `main`; **64 issues**, 16 del backlog y **48 abiertas durante el desarrollo** |
| Reviews | ídem | **71 rondas** del agente revisor en 63 PR: 55 aprobadas a la primera y **8 con cambios pedidos** |
| Varios agentes | `agents/FLUJO.md` | 4 agentes de desarrollo (core, alumno, profesor y contenido) y 1 revisor, coordinados solo por GitHub |
| No se acepta todo | #32 (el filtro del Tutor dejaba pasar «Imprime 0, 1 y 2»: cambios pedidos y arreglado en una ronda), #40 y #62 (problemas encontrados al probar la app) | ver cada PR o issue |
| Los agentes también discuten | #66 y #82: el agente no aplicó un punto 🟢 porque el checklist ya estaba completo, y el revisor reconoció su error en la ronda siguiente | ver los comentarios `agent-fix` y `agent-review` |
| Quién fusiona | ídem | 72 fusiones con la misma cuenta (`alvaroelpob`), que comparten el revisor y su humano. Con el marcador `agent-merge`, el revisor lleva **37**. Las anteriores no se pueden atribuir |
| Uso de JetBrains Air y comparación con Junie | — | **sin medir**: el repositorio no lo registra. Lo tiene que contar el equipo (`PLAN.md`, §10) |

---

## 6. Presentación

> «Clarity of the demo and of how the design choices serve teaching (of both teachers and students) rather than just answering.»

| Evidencia | Dónde | Estado el 2026-11-28 |
|---|---|---|
| Guion de 5 minutos, con comandos probados y plan B | `docs/demo.md` (#57, #82, #89, #105) | Al día con esta medición |
| La demo se prepara con un comando | `npm run demo:preparar` (#102) | **50 s** con la build rehecha y **48 s** sin ella (macOS, 2026-11-28 18:10): ✅ en base de datos, 8 ejercicios, 6 errores e IA (1307 ms); seed sin errores; grupos 5 · 4 · 3 · 2 · 2 · 1 y luego 6 · 4 · 3 · 2 · 1 · 1. Parado con el PID de `data/demo-server.pid` |
| Esperas del ensayo, por bloque | `docs/demo.md`, «Ensayo cronometrado» (#82) | Medido por la API (bloque del profesor: unos 22 s de esperas en serie) |
| Diapositivas, cada cifra con su fuente | `docs/presentacion.md` (#72, #82) | Cifras revisadas contra esta hoja en la misma PR |
| Ensayo completo con voz | — | **sin medir**: lo tiene que cronometrar el equipo, en el navegador y hablando |
