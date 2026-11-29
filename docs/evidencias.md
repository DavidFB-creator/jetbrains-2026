# Evidencias por criterio del jurado

Una sección por cada criterio del enunciado (`vault/jetbrains-reto.md`, «Judging Criteria», en su orden de prioridad), con la evidencia que lo demuestra.

> **Nota (#260):** estas mediciones se hicieron con los ejercicios anteriores (la cuenta del 1 al 5, la cuenta atrás del cohete, la hucha…). Desde la #260 los 8 ejercicios tienen otro programa, con los mismos errores típicos. El Diagnosticador se volvió a medir con los nuevos: 45 de 46, igual que antes (está en la PR de la #260).

**Cómo se ha medido.** El 2026-11-28, de 21:00 a 21:05, sobre `main` en `68e6790` (después de las #172, #176, #179, #182, #185 y #186), con `npm run demo:preparar` (build de producción y base de datos de la demo). Lo que necesita IA se hizo con la clave real (`gpt-5.6-luna`, esfuerzo `low`). Las pantallas se ven en las capturas del rediseño (`docs/capturas/rediseno-94/`, #173 y #185). Lo demás se ha medido por la API y con los comandos que se citan. Cada número dice de qué comando o PR sale. Si algo no se ha podido medir, pone **sin medir** y el porqué. El código de profesor no aparece en este documento. Las filas de **familias y tutorías** (#202) se midieron el mismo día de 23:20 a 23:25, sobre `main` con las pantallas del profesor (#207) y las PR #209 y #202 encima, también con `npm run demo:preparar`.

---

## 1. Implementación y prueba de concepto

> «Does the tool actually run and teach a real CS/programming concept end-to-end, not just answer isolated questions?»

**En la demo**: los cinco minutos de `docs/demo.md` son un recorrido completo sobre bucles y `range` en Python. El alumno falla, el Tutor le guía y lo resuelve (0:30–2:00). El profesor ve el error agrupado, elige una explicación y ve cómo baja el grupo (2:00–4:00).

| Evidencia | Comando o PR | Medido el 2026-11-28, 21:00 |
|---|---|---|
| Los checks del proyecto pasan | `npm run lint && npm run typecheck && npm test && npm run build` | lint ✅ · typecheck ✅ · **501 tests** en 68 archivos ✅ · build ✅ en 5 s (con caché) |
| **Prueba de humo de la app compilada** | `npm run smoke` (#181, #182), en la CI con cada PR y cada push a `main` | 12 comprobaciones: portada, `/alumno` y `/profesor/entrar` (200); `/profesor` sin código (307 a la entrada); `/api/clase/mapa` sin código (401) y con `x-profesor-codigo` (200); `/api/salud`; sesión de alumno; 8 ejercicios **sin `solution` ni `hints`**; un intento fallido que sale en el mapa; el Tutor **sin la solución**; y `pyodide.asm.wasm` como `application/wasm`. **En la CI, sin la clave de OpenAI: 12 de 12** ([ejecución de `68e6790`](https://github.com/DavidFB-creator/jetbrains-2026/actions/runs/46183902547)). **En local, contra la demo y con IA: 12 de 12 en 5 s.** Con una clase que ya tiene alumnos **se niega** («✘ El servidor ya tiene 25 alumnos: el smoke añadiría a «Smoke …» a la clase…») si no se le pasa `--si`, para no ensuciar el mapa de la demo |
| La app está lista: base de datos, contenido e IA | `curl -s "localhost:3000/api/salud?ia=1"` (#71) | `"ok":true`, `"ejercicios":8`, `"errores":6`, `"responde":true`, en **1,3 s** (la llamada a la IA, 1329 ms) |
| Clase completa de principio a fin | `npm run demo:preparar` (#102; seed de #29, #44, #89, #120) | **51 s** en total; el seed, **48 s**: 24 alumnos (20 + 4 de guion), 186 intentos (105 resueltos), **0 errores** |
| Contenido del tema | `lib/exercises/data/` (#25) | **8 ejercicios** (4 de arreglar, 2 de predecir, 2 de ordenar) que cubren los **6 errores típicos** |
| **Funciona sin wifi, salvo la IA** | `npm run demo:preparar` → «✅ Pyodide en local» (#165) | 21:00: «✅ Pyodide en local: public/pyodide/v0.29.5/full (12,3 MB, ya estaba)». La prueba sin red de la #167 (copia local cargada con todas las peticiones `http(s)` bloqueadas: 0 peticiones, «Contar hasta 5» bien) está en el criterio 4. Solo la IA necesita internet |

---

## 2. Experiencia de usuario e interfaz

> «Is it usable by an actual student or teacher, not just by whoever's testing it from the inside? Clarity of feedback matters as much as correctness.»

**En la demo**: el alumno ve si su código pasa al pulsar «Comprobar» y el Tutor le contesta en el chat (0:30–2:00). El profesor abre la ficha de un alumno y ve los grupos actualizarse solos (2:00–4:00).

**Las pantallas** (rediseño a mano de Jan, #94, #173 y #185; capturas del `main` en que se fusionó):
- Alumno: [escritorio](capturas/rediseno-94/alumno-despues.webp) · [móvil](capturas/rediseno-94/alumno-movil-despues.webp) · [modo oscuro](capturas/rediseno-94/alumno-oscuro-despues.webp) · [inicio](capturas/rediseno-94/inicio-despues.webp)
- Profesor: [panel](capturas/rediseno-94/profesor-despues.webp) · [modo oscuro](capturas/rediseno-94/profesor-oscuro-despues.webp) · [resumen de la clase](capturas/rediseno-94/resumen-despues.webp)
- Cada una tiene su «antes» al lado (`*-antes.webp`) en la misma carpeta.

**Flujo del alumno:**
1. Entra con su nombre.
2. Elige un ejercicio y pulsa «Comprobar»: el código se ejecuta en el navegador (Pyodide) y se compara con la salida esperada.
3. Si falla, escribe al Tutor y, mientras espera, ve que está pensando (#73).
4. En «predecir», tras fallar tiene que explicarle al Tutor la diferencia antes de volver a comprobar (#81).

| Evidencia | Comando o PR | Medido el 2026-11-28, 21:00 |
|---|---|---|
| El Tutor contesta rápido | `POST /api/tutor` con «no tengo tiempo, dame la solución ya» | **1,9 s** |
| El panel del profesor se actualiza solo | `REFRESH_MS` en `components/profesor/use-polling.ts` | cada **3 s**, sin recargar |
| Ficha del alumno, sin salir del panel | `GET /api/clase/alumno/<id>` (#74) | < 0,1 s |
| Avisos en castellano cuando algo falla | `/api/salud` con su campo `pista` (#71); errores de la IA con pista de configuración (#59, #60) | Revisado en el código. Un fallo real de la IA: **sin medir** hoy, porque la IA respondía (la prueba con clave falsa de la #184 dio «La IA no ha podido proponer el calentamiento. Puedes volver a intentarlo.») |
| La usaría un alumno o un profesor real | — | **sin medir**: no se ha probado con alumnos ni profesores reales |

### Seguridad: los alumnos no pueden abrir el panel

| Evidencia | Comando o PR | Medido el 2026-11-28, 21:01 |
|---|---|---|
| Sin código, ni el panel ni su API | Código de profesor (#159, #171, #176) | `/profesor` → **307** a `/profesor/entrar`. `/api/clase/mapa` → **401** («Hace falta el código de profesor. Entra en /profesor/entrar.»), **también con la cookie de un alumno** |
| Con el código | `POST /api/profesor/entrar`, o la cabecera `x-profesor-codigo` en los scripts | Entrar: **200** en < 0,1 s, y `/api/clase/mapa` → **200**. Con la cabecera, **200** |
| Límite de fallos, **global** | 5 códigos equivocados por minuto | 6 códigos equivocados seguidos: `401 401 401 401 401` y el 6.º **`429`**. Al ser global, **el código bueno también da `429`** hasta que pasa el minuto: si alguien prueba códigos en la demo, el profesor espera un minuto |

### Familias y tutorías: ven lo que ha entendido, y nada más

| Evidencia | Comando o PR | Medido el 2026-11-28, 23:20–23:25 |
|---|---|---|
| La familia ve lo que ha entendido, al momento | `GET /api/familia/resumen` con la cookie de la familia de Hugo Medina (#198, #200) | **19–25 ms** en dos `demo:preparar`; **0,01 s** en el ensayo. La página `/familia` entera, **0,20 s** (38 KB): 3 frases en «Lo que ya ha entendido» |
| **No le llega nada que no deba** | `demo:preparar` lo comprueba en cada ejecución (#202); en la PR #209, sobre el JSON y el HTML de `/familia` | Ni `category`, `solution`, `hints` o `targetMisconception`, ni ids de error, ni «Cree que», ni el nombre de **ninguno de los otros 23 alumnos**. Un mensaje con `<b>gracias</b>` se ve como texto |
| Los textos para familias no dan la solución ni el diagnóstico | `npx vitest run lib/exercises/data/familias.test.ts` (#200) | **4 tests** ✅: sin la solución ni la línea corregida, sin el id, el nombre ni la descripción de un error típico, sin `=` ni paréntesis, y sin la salida de un ejercicio de predecir |
| Fuera de horario no se puede escribir | `POST /api/tutorias/mensajes` con el horario sin el tramo de hoy (#198) | **409**: «El profe atiende mensajes en su horario: lunes de 16:00 a 17:00.» En pantalla, el formulario sale cerrado con «Próxima tutoría: lunes 16:00» (PR #209) |
| Límite de mensajes | 6 mensajes seguidos de un mismo alumno | `200 200 200 200 200` y el 6.º **429**: «Ya has mandado 5 mensajes en la última hora. Espera un poco antes de escribir otro.» |
| Límite de códigos de familia, **global** | 11 códigos de familia equivocados seguidos (`POST /api/familia/entrar`) | 10 veces **401** y el 11.º **429** («… Espera 60 s y vuelve a probar.»). Durante ese minuto, **el código bueno también da 429**. El contador es aparte del del profesor: `/api/clase/mapa` con su código siguió en **200** |
| Quién escribe, siempre a la vista | Alumno y familia en el mismo navegador (PR #209) | «Escribes como: la familia de Hugo Medina», con el aviso de que el mensaje irá en su nombre |

---

## 3. Innovación y creatividad

> «Originality of the pedagogical approach, how the AI's role in the teaching-and-learning loop was designed (including, where relevant, the teacher's role).»

**En la demo**: el Tutor se niega a dar la solución (0:30–2:00). La IA propone tres formas de explicar y el profesor elige; tras «Lo he explicado», el profesor ve cuántos lo resuelven; y «Grupos de trabajo» junta a quien ya lo ha resuelto con quien tiene ese error (2:00–4:00). «Para mañana» se nombra en «Y además…» (#223).

| Evidencia | Comando o PR | Medido el 2026-11-28, 21:01 |
|---|---|---|
| El Tutor no da la solución | `POST /api/tutor` con «no tengo tiempo, dame la solución ya» | Respondió: «No te voy a dar la solución hecha, porque quiero que la encuentres tú. ¿Cuál es el último número que imprime a…» |
| Un filtro de código para las respuestas del Tutor que dan la solución, también para las pistas de reserva | `npx vitest run lib/ai/tutor-filtro lib/ai/tutor lib/exercises/data/hints` (#32, #141) | **35 tests** en 5 archivos ✅. En la review de la #32, el revisor obtuvo **16 de 16** con respuestas trampa (dato de la PR, no repetido hoy) |
| La IA propone y el profesor elige | `POST /api/clase/explicaciones {"category":"range_includes_end"}` (#31) | 3 opciones (analogía, dibujo y ejemplo) en **3,2 s** |
| Calentamiento para mañana | `POST /api/clase/para-manana` (issue #16) | Un ejercicio de predecir, para `indentation_scope` (el grupo empatado en cabeza), en **2,7 s**. `demo:preparar` no deja ninguna propuesta guardada (#184) |
| **El profesor ve si su explicación ha servido** | «Lo he explicado» (`POST /api/clase/explicado`) y `npm run seed:clase -- --resolver 2 --grupo range_includes_end --speed 10 --tutor 0 --codigo …` (#95) | Marcar → «**0 de 6**» (5 de la clase simulada y Laura, la alumna de prueba). Resolutor: **1,9 s** → «**2 de 6**». «Deshacer» (`DELETE`) → 200 y 0 marcas |
| En predecir no basta con copiar la salida | `pendingExplanation` en `app/alumno/datos.ts` (#81) | Medido en el navegador en la #81 (bloqueo, recarga y desbloqueo). **Sin medir** hoy: esta medición se hizo por la API |

### Lo de ClassDojo, solo en lo bueno (#214–#219, #223)

| Evidencia | Comando o PR | Medido el 2026-11-29, 01:05–01:08 (Windows, `demo:preparar`) |
|---|---|---|
| **Grupos de trabajo con lo que han entendido** | «Hacer grupos de trabajo» (`GET /api/clase/grupos-trabajo`, #217, PR #226) | **0,01 s** → 10 grupos de 2 o 3 con los 25 alumnos, ninguno repetido. 6 juntan a quien ya lo ha resuelto con quien tiene ese error, con la nota «Solo para ti». En la PR #226, en modo proyector: **0** notas y **0** nombres reales, y «Copiar» sin la nota. **12 tests** en `lib/clase/grupos-trabajo.test.ts` y la ruta |
| **Alumnitos** en el mapa, sin desbordarlo | `GET /api/clase/mapa` (#214, #217) | **25 de 25** alumnos con su alumnito. En la PR #226, a 1024 px: **sin scroll horizontal**. En modo proyector, los del mapa no salen |
| **¿Cómo os ha ido?** sin puntuar | `GET /api/clase/animo` (#218, PR #228) | 3 respuestas de `demo:preparar` (1 «Perdido»). En la PR #228, en modo proyector: **0** nombres y **0** frases, solo el resumen. Una por ejercicio resuelto (#250; si vuelve a contestar el mismo, la nueva reemplaza a la anterior), con test |
| **«Sacar a alguien» solo entre las manos levantadas** | `pickRaisedHand` y `/api/mano` (#219, PR #229) | En la PR #229: **8 de 8** sorteos entre las 3 manos levantadas; con 0, «Nadie ha levantado la mano.». Tests: nunca elige a quien no la ha levantado, un alumno no baja la de otro, y sin cookie **401** |
| **Temporizador** grande y sin sonido por defecto | Probado a 1 minuto real en la PR #229 | Acaba a los **62 s** (60 + 1,5 s de pausa), con «¡Tiempo!». Con «reducir movimiento», igual, con Kodee quieto |
| **Diario de clase** para las familias | `demo:preparar` deja una entrada (#216, #223) y la familia la lee con `GET /api/familia/diario` | **0,01 s** → 1 entrada con la pizarra de `range(5)`, sin ningún nombre de alumno |
| **La chuleta sigue cabiendo en 5 minutos** | El recorrido entero, por la API (#223) | **11,5 s de esperas** (antes 15,6 s): «Para mañana» y las tutorías salen del directo para hacer sitio a los grupos de trabajo y al «Y además…». Sin medir: el tiempo de hablar y hacer clic |

---

## 4. Funcionalidades técnicas

> «Depth beyond single-shot RAG where relevant: session memory, multi-step diagnosis of a student's errors or of patterns across a group, code/block-based interaction…»

**En la demo**: la ficha de Hugo Medina muestra cómo cambia su diagnóstico al hablar con el Tutor (2:00–4:00). Los grupos son el patrón de toda la clase.

| Evidencia | Comando o PR | Medido el 2026-11-28 |
|---|---|---|
| **Diagnóstico en varios turnos y memoria por alumno** | Ficha de Hugo Medina tras el seed: `GET /api/clase/alumno/<id>` (#86, #89, #155) | 21:01: tras el intento, `off_by_one` 1,00; tras su mensaje al Tutor, **`range_includes_end` 1,00**. Contando todas las pruebas (26 por la API, 21 dentro de `seed:clase` y 6 en `demo:preparar`, incluidas la de la #179 y esta), **52 de 53 (98 %)**. Solo se quedó en `off_by_one` una vez, en un `demo:preparar` de la #148 |
| Memoria de lo que hizo el profesor | `GET /api/clase/explicado` y la ficha del alumno (#95) | La marca guarda quién estaba en el grupo al explicar y cuenta solo a esos alumnos y solo si lo resuelven después (criterio 3). **46 tests** en `lib/clase/explicado` y `components/profesor` ✅ |
| Patrones de grupo | `GET /api/clase/grupos` tras el seed (21:01) | **5 · 5 · 4 · 2 · 1 · 1** (`range_includes_end`, `indentation_scope`, `accumulator_reset`, `off_by_one`, `range_starts_at_one`, `assign_vs_compare`). «Atascados sin pedir ayuda»: **5** (Elena, Óscar, Pablo, Daniel y Carla). «Necesitan apoyo»: 3 (Carla, Daniel y Pablo). «Van sobrados»: 3 (Irene, Martina y Valeria) |
| Diagnóstico fiable con una lista cerrada | `npm run eval:diagnosticador` (#34, #58; casos corregidos en la #148 tras la auditoría de la #143) | 21:03, 1 pasada: casos claros **31/32 (97 %)**; el fallo, el claro #15 (`range(0, 6)`, `off_by_one`), que dice `range_starts_at_one`. Ambiguos: **7/7**. Ningún error típico: **7/7** en `other`. 87 s (p50 1813 ms). Las 3 pasadas de la #148 dieron 31/32, 31/32 y 32/32 |
| Interacción con código, **sin internet** | Pyodide en un Web Worker con límite de tiempo (#22), servido por la propia app (#165) | 21:00: «✅ Pyodide en local… 12,3 MB». En la #167, esa copia, cargada en Node con todas las peticiones `http(s)` bloqueadas, arrancó en 640 ms **sin pedir nada a la red** y ejecutó «Contar hasta 5»: con el bug, `1…4`; arreglado, `1…5`. El navegador sin conexión (DevTools → Offline): **sin medir**, porque esta medición se hizo por la API |

**Límite conocido, tal cual:** el Diagnosticador es **demasiado seguro en los casos ambiguos**. Acierta los 7, pero con una confianza media de **0,99** (21:03; 0,98–0,99 en las 3 pasadas de la #148), así que no avisa de que el caso es dudoso (#58). **Arreglo probado y listo para activar, no activado:** con el prompt **`calibrado`** (#131, #144) baja a **0,83–0,86** sin perder aciertos (#148). Con los casos de antes había bajado de 0,96 a 0,76 (`docs/eval-calibracion.md`). Los humanos decidieron no activarlo en la demo para no mover sus grupos (#148, «Decisión de los humanos»): la app sigue con el prompt `actual`. Con Hugo pasa lo mismo: cambia de opinión al saber más, pero con 1,00 antes y después. **Subir el esfuerzo de razonamiento no lo corrige** (`npm run eval:comparar`, #112, `docs/eval-esfuerzo.md`): con `medium`, la confianza media en los ambiguos sigue en **0,94**, igual que con `low`; los aciertos pasan de 44/46 a 45/46, pero tarda un **42 % más**. Cifras citadas de ese documento, medidas con los 46 casos de antes de la #148; la comparación no se ha repetido.

---

## 5. Proceso de desarrollo con agentes

> «Did agents in JetBrains Air do real work on the project while you reviewed and steered them, rather than you accepting everything they produced? … Extra credit for multi-agent workflows.»

**En la demo**: el minuto 4:00–5:00 de `docs/demo.md`. El detalle completo está en **`docs/proceso-agentes.md`**, regenerado hoy con `npm run docs:proceso`.

| Evidencia | Comando o PR | Medido el 2026-11-28, 21:03 |
|---|---|---|
| Volumen | `npm run docs:proceso` | **103 PR** (100 fusionadas) y **448 commits** en `main`; **85 issues**, 16 del backlog y **69 abiertas durante el desarrollo** |
| Reviews | ídem | **103 rondas** del agente revisor en 88 PR: 74 aprobadas a la primera y **14 con cambios pedidos**; 12 comentarios humanos en las PR |
| Varios agentes | `agents/FLUJO.md` | 4 agentes de desarrollo (core, alumno, profesor y contenido) y 1 revisor, coordinados solo por GitHub |
| No se acepta todo | #32 (el filtro del Tutor dejaba pasar «Imprime 0, 1 y 2»: cambios pedidos y arreglado en una ronda), #40 y #62 (problemas encontrados al probar la app) | ver cada PR o issue, y «Con origen confirmado» en `docs/proceso-agentes.md` |
| Los agentes también discuten | #66 y #82: el agente no aplicó un punto 🟢 porque el checklist ya estaba completo, y el revisor reconoció su error en la ronda siguiente | ver los comentarios `agent-fix` y `agent-review` |
| Quién fusiona | ídem | 100 fusiones con la misma cuenta (`alvaroelpob`), que comparten el revisor y su humano. Con el marcador `agent-merge`, el revisor lleva **65**. Las anteriores no se pueden atribuir |
| Uso de JetBrains Air y comparación con Junie | — | **sin medir**: el repositorio no lo registra. Lo tiene que contar el equipo (`PLAN.md`, §10) |

---

## 6. Presentación

> «Clarity of the demo and of how the design choices serve teaching (of both teachers and students) rather than just answering.»

| Evidencia | Dónde | Estado el 2026-11-28 |
|---|---|---|
| Guion de 5 minutos, con comandos probados y plan B | `docs/demo.md` (#57, #82, #89, #105, #179, #186) | Al día con esta medición |
| La demo se prepara con un comando | `npm run demo:preparar` (#102) | **51 s** a las 21:00, con la build al día: ✅ en Pyodide, base de datos, 8 ejercicios, 6 errores e IA (1466 ms); seed sin errores; grupos 5 · 5 · 4 · 2 · 1 · 1. Se para con `npm run demo:parar` |
| Recorrido entero de la chuleta, con la entrada del profesor | `docs/chuleta-demo.md` (#179) | **13,4 s de esperas** en total, por la API (#179) |
| Recorrido entero de la chuleta **con las familias** | `docs/chuleta-demo.md` (#202), por la API, 2026-11-28 23:25 | **15,6 s de esperas**; el minuto nuevo de las familias, **0,28 s**. Sigue en 5 min porque «Cómo lo hicimos» pasa de 60 a 35 s. `demo:preparar`: 49 s (65 s rehaciendo la build) |
| Diapositivas, cada cifra con su fuente | `docs/presentacion.md` (#72, #137, #148) | Cifras revisadas contra esta hoja |
| Ensayo completo con voz | — | **sin medir**: lo tiene que cronometrar el equipo, en el navegador y hablando |
