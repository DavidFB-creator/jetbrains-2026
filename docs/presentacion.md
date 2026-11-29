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

- **Mapa en directo**: quién va bien, quién trabaja y quién se ha atascado, con «Necesitan apoyo», «Van sobrados» y **«Atascados sin pedir ayuda»**: han fallado 3 veces el mismo ejercicio y no han escrito al Tutor en él. En la clase simulada salen 5, y 2 de ellos no están en «Necesitan apoyo». [#130; `docs/demo.md`] Los alumnos entran con la URL de la red local o un QR («Cómo entran los alumnos»). [#121]
- **Errores agrupados**: «5 alumnos creen que `range(n)` incluye `n`» (5 o 6 según la ejecución: di el número que veas), con su código y la frase del Diagnosticador. Para cada grupo, la IA propone una analogía, un dibujo y un ejemplo; el profesor **elige o edita**. [`docs/evidencias.md`; `PLAN.md`, §5]
- **¿Ha servido la explicación?** Tras explicarlo, pulsa **«Lo he explicado»** y la tarjeta cuenta cuántos de ese grupo lo resuelven después: «0 de 5» → «2 de 5» en la prueba. Al terminar, el **resumen de la clase** recoge cifras, errores del día, explicaciones marcadas y el calentamiento **«Para mañana»**, que el profesor aprueba o descarta; se imprime o se guarda en PDF. [#95, #106; `docs/evidencias.md`]
- **Ficha del alumno**: sus diagnósticos en orden, con su evidencia. La de **Hugo Medina** pasa de `off_by_one` a `range_includes_end` tras su mensaje al Tutor (52 de 53 pruebas). [#74, #86; `docs/demo.md`]

**Imagen:** la tarjeta del grupo con «Lo he explicado» pasando de «0 de 5» a «2 de 5» (captura antes y después, o un GIF), y la ficha de Hugo abierta.

---

## 6. Tres papeles para la IA, más allá de un RAG de un paso

- **Tutor** (alumno): conversa con preguntas y pistas graduales. **Diagnosticador** (sistema): etiqueta el error de fondo con una lista cerrada de 6 errores típicos o `other`, y siempre devuelve JSON validado. **Analista** (profesor): propone explicaciones y el calentamiento. [`PLAN.md`, §6; `CLAUDE.md`, regla 4]
- **Memoria por alumno**: cada diagnóstico se guarda, y el siguiente se hace con los 10 últimos del alumno delante. [`lib/ai/diagnosticador.ts`, `MAX_PREVIOUS`]
- **Diagnóstico en varios turnos**: el alumno se vuelve a diagnosticar con cada intento fallido y con cada mensaje al Tutor, así que la etiqueta puede cambiar con la conversación: Hugo pasa de `off_by_one` a `range_includes_end` cuando explica lo que pensaba (52 de 53 pruebas). [`lib/ai/tutor-servicio.ts`; #86]
- **Patrones de grupo**: los diagnósticos de toda la clase se agrupan por error, y solo cuentan con confianza ≥ 0,6 si el alumno no lo ha resuelto después. Los grupos los calcula el código, no la IA: así no hay grupos que la IA se invente. [`lib/clase/grupos.ts`]

**Imagen:** diagrama del flujo: intento o mensaje → Diagnosticador (con memoria) → base de datos → grupos → Analista → profesor.

---

## 7. ¿Acierta el Diagnosticador?

- **Casos claros**: 31 de 32 (97 %; 32/32 en una de 3 pasadas). El único fallo es el claro #15 (`range(0, 6)`), un `off_by_one` que dice `range_starts_at_one`; una segunda anotación ciega confirma que la etiqueta está bien. [`docs/eval-diagnosticador.md`, 2026-11-28; `docs/auditoria-casos.md`, #143, #148]
- **Casos ambiguos**, donde valen dos errores: 7 de 7. **Casos que no son ningún error típico** (erratas, código vacío, formato): 7 de 7 en `other`, así que esos alumnos no entran en ningún grupo. [`docs/eval-diagnosticador.md`]
- **Con su matiz**: los casos los escribió el equipo y son pocos (32 + 14). Indican una tendencia, no son un porcentaje fino ni datos de alumnos reales. [`docs/eval-diagnosticador.md`, «Cómo leer este resultado»]

**Imagen:** la matriz de confusión de `docs/eval-diagnosticador.md` (casi toda en la diagonal) y, al lado, la tabla de casos difíciles.

---

## 8. Cómo lo hicimos: agentes dirigidos por humanos

- **Cuatro agentes de desarrollo y un revisor**, coordinados solo por GitHub. A 2026-11-28, 21:03: **103 PR** y **448 commits** en `main`; **103 rondas de review** en 88 PR, 74 aprobadas a la primera y **14 con cambios pedidos**; 69 issues abiertas durante el desarrollo. [`docs/proceso-agentes.md`, «En cifras»; regenerar antes de presentar]
- **Por agente**: `core` 35 PR (3 con cambios pedidos), `alumno` 14 (1), `profesor` 22 (2) y `contenido` 29 (8). Cuando se piden cambios, el agente responde en 1–4 minutos, según las horas de GitHub. Las diferencias las explica sobre todo el tipo de issues: `contenido` lleva documentos y demo, y `profesor`, funciones y arreglos. [`docs/proceso-agentes.md`, «Comparativa por agente»]
- **Problemas con origen confirmado** al revisar o probar: #62 (el plan B no funcionaba sin Pyodide, de la #57), #77 (en predecir se podía copiar la salida, de la #72), #122 (el aviso se llenaba a los 5 minutos, de la #120) y #127 (trazas de pila en los scripts, de la #125). [`docs/proceso-agentes.md`, «Con origen confirmado»]
- **Cuando dirigieron los humanos**: el agente `core` se bloqueó en la #115 (`needs-human`) y a los 5 minutos se cerró como «no se reproduce»; el rediseño del alumno (#94) se sacó del ciclo de agentes a propósito (`manual`) para hacerlo a mano. [`docs/proceso-agentes.md`, «Cuando los humanos dirigieron»]

**Imagen:** la tabla «Comparativa por agente» de `docs/proceso-agentes.md`, junto a la ronda 1 de la #32 (con el 🔴) y su `agent-fix`.

---

## 9. Límites y siguiente paso

- **Exceso de confianza en lo ambiguo**: en los casos ambiguos el Diagnosticador acierta, pero con una confianza media de 0,98–0,99, así que no avisa de que el caso es dudoso. Lo mismo con Hugo: cambia de opinión al saber más, pero con 0,99–1,00 de confianza antes y después. **Subir el esfuerzo de razonamiento no lo arregla**: con `medium`, la confianza media en los ambiguos sigue en 0,94 (igual que con `low`), solo gana 1 acierto (45/46 frente a 44/46) y tarda un 42 % más (p50: 2467 ms frente a 1737 ms). Seguimos en `low`. **Arreglo probado y listo para activar**: un prompt que pide prudencia (`calibrado`) la baja a 0,83–0,86 sin perder aciertos (con los casos de antes: de 0,96 a 0,76). Decidimos **no activarlo** en la demo para no mover sus grupos; la app sigue con el prompt `actual`. [`docs/eval-diagnosticador.md`; `docs/eval-esfuerzo.md`, #112; `docs/eval-calibracion.md`, #131; #148; #86]
- **No está probado con alumnos reales**: los 24 alumnos de la demo (20 simulados, Hugo y 3 de guion) son inventados y los casos de la evaluación los escribió el equipo. Siguiente paso: una clase de verdad.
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

**¿Y si el profesor quiere usarla mañana con su clase?**
`npm run demo:preparar -- --clase` la arranca sin alumnos inventados, en `data/clase.db`. La primera vez la crea; las siguientes conserva a los alumnos y su trabajo; `--nueva` empieza de cero, pero pregunta antes de borrar. La guía para el profesor (`docs/guia-profesor.md`) explica cómo entran los alumnos, qué significa cada señal del panel y qué se envía a OpenAI. [#125, #113, #126]

**¿Es como ClassDojo?**
Un poco, solo en lo bueno. Como ClassDojo, **las familias entran** con un código o un QR que les da el profesor y **pueden escribirle** en su horario de tutorías, igual que los alumnos [#198, #199, #200; PR #204, #207, #209]. Y ahora, como ClassDojo, hay **alumnitos**: un Kodee propio que cada alumno viste libremente, con su color y sus disfraces [#214, #215]; un **diario de clase** con la pizarra del día para las familias [#216]; y **herramientas del profe** para el proyector: ánimo de la clase con los Kodee, manos levantadas con «Sacar a alguien» solo entre quien la levanta, y un temporizador [#218, #219]. Pero en vez de puntos por conducta, **el profesor ve qué ha entendido cada uno y decide**, y la familia ve **qué ha entendido su hijo o hija** («Sabe hacer que un programa cuente justo hasta el número que se le pide») y en qué trabaja, con una idea para casa. ClassDojo no sabe qué ha entendido un alumno; Radar de clase sí: diagnostica el error de fondo, agrupa a la clase por la idea equivocada, tras «Lo he explicado» le dice al profesor si su explicación funcionó [#95] y ahora, además, **hace grupos de trabajo con eso**: junta a quien ya lo ha resuelto con quien tiene ese mismo error, sin señalar a nadie como «el experto» [#217]. **Siguen sin existir** puntos, niveles, insignias, rankings ni comparaciones, y **nada se gana**: los disfraces no se desbloquean con nada, son de libre elección. La familia nunca ve a otros alumnos, ni el diagnóstico, ni la solución (medido en `docs/evidencias.md`). Kodee, la mascota de Kotlin, solo acompaña: saluda, celebra un mensaje enviado o una respuesta, nunca puntúa [#197, #203].

**¿Y si un alumno abre /profesor?**
No puede entrar: el panel y su API piden un código de profesor de 6 cifras. Sin código, `/profesor` lleva a la pantalla de entrada y `/api/clase/*` responde 401, también con la sesión de un alumno; tras 5 códigos equivocados en un minuto, espera obligatoria (429). [#159, #161; medido en `docs/evidencias.md`]

**¿Cómo sabe el profesor si su explicación ha servido?**
Al pulsar «Lo he explicado», se guarda quién estaba en ese momento en el grupo. Desde entonces, la tarjeta solo cuenta a esos alumnos y solo si resuelven el ejercicio **después** de la explicación («desde entonces, 2 de 5 lo han resuelto»). Los que entran después en el grupo no cuentan. Y en la ficha de cada alumno pone «Lo resolvió después de que explicaras a la clase…». Si se marcó por error, «Deshacer» la borra. [#95; medido el 2026-11-28 en `docs/evidencias.md`]

**¿Y si el Diagnosticador se equivoca?**
Un alumno solo entra en un grupo con confianza ≥ 0,6. El profesor ve, junto a cada grupo, el código del alumno y la frase que justifica el diagnóstico, así que puede no creérselo. En la **ficha del alumno** ve además toda la lista de diagnósticos en orden, con su evidencia y de dónde salió cada uno (#74). Además, el diagnóstico se rehace con cada intento y cada mensaje. Lo hemos medido: 31/32 en casos claros, 7/7 en ambiguos y 7/7 en `other`, con su límite (casos escritos por el equipo). En los ambiguos se muestra demasiado seguro, y razonar más no lo corrige: con esfuerzo `medium`, la confianza media sigue en 0,94 y tarda un 42 % más. Un prompt que pide prudencia (`calibrado`) sí la baja, a 0,83–0,86: está probado y listo para activar, pero no lo activamos en la demo para no mover sus grupos. Por eso la defensa es el umbral del 60 % y que el profesor vea la evidencia, no más IA. [`docs/eval-diagnosticador.md`; `docs/eval-esfuerzo.md`]

**En predecir, ¿no puede el alumno copiar la salida real y aprobar?**
No a la primera. Tras una predicción fallida, «Comprobar» se bloquea hasta que el alumno le explica al Tutor por qué cree que sale lo que sale (la pregunta viene preparada y la puede editar). Ese mensaje lo lee el Diagnosticador y el profesor lo ve en la ficha. El bloqueo sigue aunque recargue la página. [PR #81]

**¿Por qué una lista cerrada de errores y no texto libre?**
Para que los grupos sean fiables y comparables entre alumnos: con texto libre, «se pasa uno» y «no llega al final» saldrían como dos grupos. El Diagnosticador devuelve JSON validado con uno de los 6 ids o `other`. [`CLAUDE.md`, regla 4]

**¿Qué hace la IA y qué decide el profesor?**
La IA diagnostica y propone. El profesor elige la explicación, la edita, aprueba o descarta el calentamiento y decide a quién ayudar. Ninguna propuesta se aplica sola. [`CLAUDE.md`, regla 3]

**¿Funciona si falla la IA o la red?**
**Sin wifi funciona todo salvo la IA**: la app sirve Pyodide ella misma (12,3 MB en local), así que «Arregla el bug» se ejecuta sin internet. Si falla la IA, el Tutor sigue con las pistas de reserva, el mapa funciona, los grupos ya diagnosticados siguen ahí y «predecir la salida» se comprueba en el servidor. Las explicaciones y el calentamiento necesitan la IA, pero se guardan. [`docs/demo.md`, «Plan B»; #65; #165]

**¿Cómo habéis usado los agentes? ¿Lo aceptabais todo?**
No. El revisor pidió cambios cuando algo no estaba bien (#32), al probar la app se abrieron issues nuevas (#40 y #62), y los agentes contestaban punto por punto o explicaban por qué no aplicaban alguno. Los humanos decidían contratos y prioridades. [`docs/proceso-agentes.md`]
*Completad vosotros* qué parte se hizo dentro de JetBrains Air en WebStorm y si llegasteis a comparar una pieza con Junie (`PLAN.md`, §10): el repo no guarda ese dato.

**¿Cómo se usa la clave de OpenAI?**
Solo para la IA del producto (Tutor, Diagnosticador y Analista), siempre desde el servidor y nunca en el navegador ni en git. El código no se escribió con esa clave, como pide el reto. [`CLAUDE.md`, «Reglas técnicas»; `vault/jetbrains-reto.md`, «Important Reminders»]

**¿Se puede usar con otro tema?**
Los ejercicios y la lista de errores son archivos JSON validados al cargar, así que un tema nuevo es contenido nuevo, no código nuevo. No lo hemos probado con otro tema. [`lib/exercises/data/`]
