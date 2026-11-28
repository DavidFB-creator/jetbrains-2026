# Presentación · Radar de clase

Contenido diapositiva a diapositiva, listo para pasar a slides. Cada diapositiva lleva título, 2–4 puntos y qué imagen poner. La demo en directo va aparte, con su guion en `docs/demo.md`: se intercala después de la diapositiva 3.

**Cifras.** Todas salen de un archivo del repo o de una PR, y se cita la fuente entre corchetes. Las de `docs/proceso-agentes.md` cambian cada vez que se fusiona algo: **justo antes de presentar**, ejecuta `npm run docs:proceso` y copia las cifras de su sección «En cifras» en la diapositiva 8.

---

## 1. Radar de clase

- Una herramienta para una clase de programación que **ayuda al profesor a ver qué le pasa a su clase** y **ayuda a los alumnos a entender sin darles la respuesta**. [`PLAN.md`, §1]
- Reto JetBrains «No code / Low code», HackEPS 2026.

**Imagen:** captura del panel del profesor con el mapa de la clase lleno (después del seed de `docs/demo.md`).

---

## 2. El problema

- Un profesor con 25 alumnos pone un ejercicio de bucles. 8 fallan por el mismo motivo (creen que `range(5)` llega hasta el 5), 3 están perdidos y 2 levantan la mano. **El profesor no ve nada de eso.** [`PLAN.md`, §2]
- Las herramientas de IA educativa suelen ser un chatbot 1:1 con el alumno, como si el profesor no existiera. El reto lo llama «resolver, como mucho, la mitad del problema». [`PLAN.md`, §2; `vault/jetbrains-reto.md`, «Case Description»]

**Imagen:** un aula vista desde la mesa del profesor, o un esquema: 25 pantallas y un profesor que solo ve 2 manos levantadas.

---

## 3. La idea

- **La unidad es la clase**, no el alumno: el profesor ve a la clase entera y decide cómo reaccionar. [`PLAN.md`, §3.4]
- **La IA guía, no resuelve**: al alumno le da preguntas y pistas graduales, nunca la solución. [`CLAUDE.md`, regla 1]
- **La IA propone, el profesor decide**: 2 o 3 opciones y el profesor elige o edita. [`CLAUDE.md`, regla 3]
- **El alumno nunca escribe desde cero**: arregla, predice u ordena código. [`CLAUDE.md`, regla 2]

**Imagen:** esquema de dos columnas, «Alumno ↔ Tutor» y «Profesor ↔ Analista», unidas por el Diagnosticador en el centro.

> 🎬 **Aquí va la demo en directo** (`docs/demo.md`, de 0:30 a 4:00).

---

## 4. El alumno: aprender sin que le den la respuesta

- Tres tipos de ejercicio sobre bucles y `range`: **arreglar el bug**, **predecir la salida** y **ordenar líneas** (Parsons). En total son 8 y cubren los 6 errores típicos. [`lib/exercises/data/`]
- El código se ejecuta **de verdad en el navegador** (Pyodide) y se compara con la salida esperada. [`PLAN.md`, §5] En **predecir**, si falla, el alumno ve la salida real, pero no puede copiarla y volver a comprobar: antes tiene que explicarle al Tutor la diferencia («Yo esperaba… y sale…, ¿por qué?»). El bloqueo se mantiene al recargar y el mensaje queda en su ficha. [PR #81]
- El **Tutor** da pistas en tres escalones (una pregunta, dónde mirar y un ejemplo parecido) y solo sube de escalón si el alumno vuelve a fallar. [`agents/FLUJO.md`, «Contratos»; PR #32]
- Un **filtro en el código** revisa cada respuesta del modelo. Si da la solución o la salida esperada, el alumno recibe la pista de reserva. El revisor lo atacó con respuestas trampa: en la ronda 1 se colaba «Imprime 0, 1 y 2»; tras el arreglo, **16 de 16** casos salen como se esperaba (se bloquean las trampas y pasan las preguntas legítimas). [PR #32, reviews de las rondas 1 y 2]

**Imagen:** captura del chat del Tutor contestando a «no tengo tiempo, dame la solución ya» con «No te voy a dar la solución hecha, porque quiero que la encuentres tú…». [`docs/demo.md` y PR #57]

---

## 5. El profesor: ver la clase y decidir

- **Mapa en directo**: quién va bien, quién trabaja y quién se ha atascado en cada ejercicio, con «Necesitan apoyo» y «Van sobrados». [`PLAN.md`, §5]
- **Errores agrupados**: «5 alumnos creen que `range(n)` incluye `n`» (5 o 6 según la ejecución: di el número que veas), con el código real de cada alumno y la frase del Diagnosticador que lo justifica. [`docs/evidencias.md`: grupos 5 · 4 · 3 · 2 · 2 · 1 el 2026-11-28; antes, 6 · 4 · 3 · 3]
- **Explicaciones**: para cada grupo, la IA propone una analogía, un dibujo y un ejemplo; el profesor **elige o edita**. **«Para mañana»**: un calentamiento para la próxima clase según lo que más ha fallado; el profesor lo **aprueba o lo descarta**. [`PLAN.md`, §5] Tras explicar, pulsa **«Lo he explicado»** y la tarjeta le dice cuántos de ese grupo lo han resuelto después («2 de 5» en la prueba del 2026-11-28). [#95; `docs/evidencias.md`]
- **Ficha del alumno**: al pulsar un nombre se ve, por ejercicio, la lista de sus diagnósticos en orden, cada uno con su evidencia y diciendo si salió de un intento o de un mensaje al Tutor. Es la memoria por alumno, a la vista del profesor. En la demo, la de **Hugo Medina**: su intento en «Cuenta atrás» sale `off_by_one`, y tras su mensaje al Tutor («creía que… llegaba hasta el 1») pasa a `range_includes_end`. Así fue en 5 de 5 pruebas con la clave real. [#69, PR #74; #86; `docs/demo.md`]

**Imagen:** captura de `/profesor` con un grupo desplegado y las tres explicaciones, y otra con la ficha de Laura abierta. Si se puede, un GIF del grupo bajando de tamaño con `--resolver 1`.

---

## 6. Tres papeles para la IA, más allá de un RAG de un paso

- **Tutor** (alumno): conversa con preguntas y pistas graduales. **Diagnosticador** (sistema): etiqueta el error de fondo con una lista cerrada de 6 errores típicos o `other`, y siempre devuelve JSON validado. **Analista** (profesor): propone explicaciones y el calentamiento. [`PLAN.md`, §6; `CLAUDE.md`, regla 4]
- **Memoria por alumno**: cada diagnóstico se guarda, y el siguiente se hace con los 10 últimos del alumno delante. [`lib/ai/diagnosticador.ts`, `MAX_PREVIOUS`]
- **Diagnóstico en varios turnos**: el alumno se vuelve a diagnosticar con cada intento fallido y con cada mensaje al Tutor, así que la etiqueta puede cambiar con la conversación: Hugo pasa de `off_by_one` a `range_includes_end` cuando explica lo que pensaba (5 de 5 pruebas). [`lib/ai/tutor-servicio.ts`; #86]
- **Patrones de grupo**: los diagnósticos de toda la clase se agrupan por error, y solo cuentan con confianza ≥ 0,6 si el alumno no lo ha resuelto después. Los grupos los calcula el código, no la IA: así no hay grupos que la IA se invente. [`lib/clase/grupos.ts`]

**Imagen:** diagrama del flujo: intento o mensaje → Diagnosticador (con memoria) → base de datos → grupos → Analista → profesor.

---

## 7. ¿Acierta el Diagnosticador?

- **Casos claros**: 33 de 34 (97 %). El único fallo fue un `off_by_one` etiquetado como `range_starts_at_one`. [`docs/eval-diagnosticador.md`]
- **Casos ambiguos**, donde valen dos errores: 5 de 5. **Casos que no son ningún error típico** (erratas, código vacío, formato): 7 de 7 en `other`, así que esos alumnos no entran en ningún grupo. [`docs/eval-diagnosticador.md`]
- **Con su matiz**: los casos los escribió el equipo y son pocos (34 + 12). Indican una tendencia, no son un porcentaje fino ni datos de alumnos reales. [`docs/eval-diagnosticador.md`, «Cómo leer este resultado»]

**Imagen:** la matriz de confusión de `docs/eval-diagnosticador.md` (casi toda en la diagonal) y, al lado, la tabla de casos difíciles.

---

## 8. Cómo lo hicimos: agentes dirigidos por humanos

- **Cuatro agentes de desarrollo** (core, alumno, profesor y contenido) y **un agente revisor**, coordinados solo por GitHub: una issue, una rama y una PR; una review por ronda y un commit por punto. [`agents/FLUJO.md`]
- **Cifras** (regeneradas el 2026-11-28 a las 17:50; actualizad antes de presentar): 52 PR y 237 commits en `main`; 46 issues, 30 de ellas abiertas durante el desarrollo; 50 rondas de review en 46 PR, 42 aprobadas a la primera y 4 con cambios pedidos. [`docs/proceso-agentes.md`, «En cifras»]
- **Se prueba, no solo se lee**:
  - #32: el revisor atacó el filtro del Tutor con respuestas trampa.
  - #36 → #40: un arreglo correcto en los grupos dejó la demo con grupos de 1 · 1 · 1; al probarlo se abrió la #40 para volver a 6 · 4 · 3.
  - #62: se probó sin red el plan B del guion y «predecir la salida» no funcionaba sin Pyodide; se arregló en la #65.

  [issues #40 y #62; PR #32 y #65]
- **Los humanos dirigen**: deciden contratos, permisos y prioridades, abren issues y comentan. [`docs/proceso-agentes.md`]

**Imagen:** captura de una review del revisor en GitHub (la ronda 1 de la #32, con el 🔴) junto a la respuesta `agent-fix` del agente.

---

## 9. Límites y siguiente paso

- **Exceso de confianza en lo ambiguo**: en los casos ambiguos el Diagnosticador acierta, pero con una confianza media de 0,96 (0,99 en la ejecución anterior), así que no avisa de que el caso es dudoso. Lo mismo con Hugo: cambia de opinión al saber más, pero con 0,99–1,00 de confianza antes y después. **Subir el esfuerzo de razonamiento no lo arregla**: con `medium`, la confianza media en los ambiguos sigue en 0,94 (igual que con `low`), solo gana 1 acierto (45/46 frente a 44/46) y tarda un 42 % más (p50: 2467 ms frente a 1737 ms). Seguimos en `low`. Siguiente paso: pedirle en el prompt que baje la confianza cuando dos errores encajan. [`docs/eval-diagnosticador.md`; `docs/eval-esfuerzo.md`, #112; #86]
- **No está probado con alumnos reales**: los 20 alumnos de la demo son simulados y los casos de la evaluación los escribió el equipo. Siguiente paso: una clase de verdad.
- **Un solo tema**: bucles y `range` en Python. Los ejercicios y los errores son datos (JSON), así que añadir un tema es añadir contenido, pero no lo hemos probado. [`PLAN.md`, §7; `lib/exercises/data/`]

**Imagen:** ninguna, o una lista con casillas por marcar.

---

## 10. Gracias

- Radar de clase: el profesor ve la clase, la IA guía y propone, y nadie le da la solución al alumno.
- Repositorio y guion de la demo: `docs/demo.md`, `docs/eval-diagnosticador.md` y `docs/proceso-agentes.md`.

**Imagen:** la misma captura del panel que en la portada.

---

## Preguntas probables del jurado

**¿En qué se diferencia de un chatbot que ayuda al alumno?**
En que la unidad es la clase. El profesor ve en directo los errores agrupados de todos sus alumnos y decide qué hacer: qué explicación usar y qué calentamiento poner mañana. Es justo lo que pide el reto: «hacer al profesor mejor profesor». [`vault/jetbrains-reto.md`; `PLAN.md`, §3]

**¿Cómo os aseguráis de que la IA no da la solución?**
Con tres capas: el prompt del Tutor lo prohíbe, un filtro en el código revisa cada respuesta antes de enviarla y, si algo se cuela, el alumno recibe la pista de reserva escrita por nosotros. El revisor lo probó con respuestas trampa (16 de 16 en la #32). La solución tampoco llega nunca al navegador.

**¿Cómo sabe el profesor si su explicación ha servido?**
Al pulsar «Lo he explicado», se guarda quién estaba en ese momento en el grupo. Desde entonces, la tarjeta solo cuenta a esos alumnos y solo si resuelven el ejercicio **después** de la explicación («desde entonces, 2 de 5 lo han resuelto»). Los que entran después en el grupo no cuentan. Y en la ficha de cada alumno pone «Lo resolvió después de que explicaras a la clase…». Si se marcó por error, «Deshacer» la borra. [#95; medido el 2026-11-28 en `docs/evidencias.md`]

**¿Y si el Diagnosticador se equivoca?**
Un alumno solo entra en un grupo con confianza ≥ 0,6. El profesor ve, junto a cada grupo, el código del alumno y la frase que justifica el diagnóstico, así que puede no creérselo. En la **ficha del alumno** ve además toda la lista de diagnósticos en orden, con su evidencia y de dónde salió cada uno (#74). Además, el diagnóstico se rehace con cada intento y cada mensaje. Lo hemos medido: 33/34 en casos claros, 5/5 en ambiguos y 7/7 en `other`, con su límite (casos escritos por el equipo). En los ambiguos se muestra demasiado seguro, y razonar más no lo corrige: con esfuerzo `medium`, la confianza media sigue en 0,94 y tarda un 42 % más. Por eso la defensa es el umbral del 60 % y que el profesor vea la evidencia, no más IA. [`docs/eval-diagnosticador.md`; `docs/eval-esfuerzo.md`]

**En predecir, ¿no puede el alumno copiar la salida real y aprobar?**
No a la primera. Tras una predicción fallida, «Comprobar» se bloquea hasta que el alumno le explica al Tutor por qué cree que sale lo que sale (la pregunta viene preparada y la puede editar). Ese mensaje lo lee el Diagnosticador y el profesor lo ve en la ficha. El bloqueo sigue aunque recargue la página. [PR #81]

**¿Por qué una lista cerrada de errores y no texto libre?**
Para que los grupos sean fiables y comparables entre alumnos: con texto libre, «se pasa uno» y «no llega al final» saldrían como dos grupos. El Diagnosticador devuelve JSON validado con uno de los 6 ids o `other`. [`CLAUDE.md`, regla 4]

**¿Qué hace la IA y qué decide el profesor?**
La IA diagnostica y propone. El profesor elige la explicación, la edita, aprueba o descarta el calentamiento y decide a quién ayudar. Ninguna propuesta se aplica sola. [`CLAUDE.md`, regla 3]

**¿Funciona si falla la IA o la red?**
El Tutor sigue con las pistas de reserva, el mapa funciona sin IA, los grupos ya diagnosticados siguen ahí y «predecir la salida» se comprueba en el servidor sin Pyodide. Las explicaciones y el calentamiento necesitan la IA, pero se guardan. [`docs/demo.md`, «Plan B»; #65]

**¿Cómo habéis usado los agentes? ¿Lo aceptabais todo?**
No. El revisor pidió cambios cuando algo no estaba bien (#32), al probar la app se abrieron issues nuevas (#40 y #62), y los agentes contestaban punto por punto o explicaban por qué no aplicaban alguno. Los humanos decidían contratos y prioridades. [`docs/proceso-agentes.md`]
*Completad vosotros* qué parte se hizo dentro de JetBrains Air en WebStorm y si llegasteis a comparar una pieza con Junie (`PLAN.md`, §10): el repo no guarda ese dato.

**¿Cómo se usa la clave de OpenAI?**
Solo para la IA del producto (Tutor, Diagnosticador y Analista), siempre desde el servidor y nunca en el navegador ni en git. El código no se escribió con esa clave, como pide el reto. [`CLAUDE.md`, «Reglas técnicas»; `vault/jetbrains-reto.md`, «Important Reminders»]

**¿Se puede usar con otro tema?**
Los ejercicios y la lista de errores son archivos JSON validados al cargar, así que un tema nuevo es contenido nuevo, no código nuevo. No lo hemos probado con otro tema. [`lib/exercises/data/`]
