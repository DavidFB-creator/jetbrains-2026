# Guion de la demo (5 minutos)

Basado en `PLAN.md`, sección 11. Hacen falta dos personas: una habla y otra lleva el teclado. Hay dos pestañas del navegador, **Alumno** (`/alumno`) y **Profesor** (`/profesor`), y dos terminales.

Todos los comandos se han probado con `npm run demo:preparar` o con `npm run build && npm run start`. La última prueba, del 2026-11-28, fue sobre `main` con la ficha del alumno (#74) y el «pensando…» del Tutor (#73). Lo de las familias y las tutorías (#202) se probó el 2026-11-28 a las 23:24, sobre `main` con las pantallas del profesor (#207) y las PR #209 y #202 encima. El bloque nuevo (alumnitos, grupos de trabajo, ánimo, manos, temporizador y diario de clase; #223) se probó el 2026-11-29 a la 01:08, en Windows, sobre `main` con el diario de clase (#216, PR #232) encima, y otra vez a las 01:35 sobre `main` con todo fusionado, disfraces incluidos (#215). Los tiempos medidos están al final, en «Ensayo cronometrado».

## Antes de empezar

> **Ahora (desde `feat/scripts-simples`)**: `npm run build` y `npm start` (o `npm run dev`). Si `data/app.db` está vacía, se carga al azar una de las 5 clases ya simuladas de `lib/seed/clases/` (hechas con lo que hacía `demo:preparar`: los mismos 24 alumnos de guion, familias, tutorías, ánimo, mano y diario), con las fechas movidas a ahora y el horario de tutorías abierto. Tarda unos segundos y no gasta IA. Otra clase: `npm run clase:nueva`. Modo demo activo por defecto. Para parar, Ctrl+C. Lo de abajo describe `scripts/demo-preparar.ts`, que ahora solo usa `npm run clases:generar` para crear las clases; sus mediciones se quedan como historia.

**Cuándo.** Unos 15 minutos antes. No vuelvas a lanzar `demo:preparar` después del paso 2: borra la base de datos y, con ella, la reserva guardada.


0. **Fija el código de profesor** (#159): añade a `.env.local` una línea `PROFESOR_CODIGO=` con 6 cifras que recordéis (por ejemplo, `PROFESOR_CODIGO=271828`). Con el **modo demo** (`MODO_DEMO=1`, #285), que `demo:preparar` activa por defecto, el panel **no lo pide**: «Soc docent» entra directamente y las familias entran con el nombre del alumno. El código lo siguen usando los scripts. Para probar los códigos como antes, lanza `MODO_DEMO=0 npm run demo:preparar`. Si no lo fijas, `demo:preparar` genera uno distinto cada vez, y el resolutor de la terminal 2 (minuto 3:20) fallará con «El servidor pide el código de profesor…» si no le añades `--codigo <código>`.

1. **Un solo comando lo deja todo listo.** Necesita `OPENAI_API_KEY` y `OPENAI_MODEL` en `.env.local`.

   ```bash
   npm run demo:preparar
   ```

   Hace, en orden:
   - crea `data/demo.db` limpia (no toca `data/app.db` de cada uno);
   - rehace la build si hace falta;
   - arranca `next start` en segundo plano, en el puerto 3000 (otro con `-- --port 3001`; si el puerto está ocupado, para y lo dice sin matar nada);
   - comprueba `/api/salud?ia=1`;
   - lanza la clase simulada (`seed:clase -- --students 20 --speed 10 --tutor 0`) y enseña los grupos;
   - deja un **horario de tutorías abierto a esa hora**, **dos mensajes** en la bandeja del profesor y un **código de familia para Hugo Medina**, y comprueba que `/api/familia/resumen` responde sin diagnósticos ni soluciones (#202);
   - deja **3 respuestas a «¿Cómo os ha ido?»** (Marta Soler «Perdido», Gael García «Bien» y Lucía Martín «Genial»), **la mano de Elena Rubio levantada** y **una entrada en el diario de clase** con la pizarra de `range(5)` (`scripts/demo-pizarra.png`), y lo comprueba leyendo lo que ve el profesor (#223).

   **Tarda unos 50 s**: 50 s con la build rehecha y 48 s sin ella (medido el 2026-11-28 en macOS; el revisor midió 73 s en Linux y David, 60 s en Windows). Con las familias (#202), en Windows: **49 s** sin rehacer la build y **65 s** rehaciéndola (2026-11-28, 23:20). Termina así (salida de la prueba, hecha con `--port 3132`; aquí, con el puerto por defecto):

   ```text
   ▸ Pyodide (para «Arregla el bug»)
     ✅ Pyodide en local: public/pyodide/v0.29.5/full (12,3 MB, 6 archivos copiados). «Arregla el bug» funciona sin internet.
   ▸ Salud (/api/salud?ia=1)
     ✅ Base de datos
     ✅ Ejercicios: 8
     ✅ Errores típicos: 6
     ✅ IA: gpt-5.6-luna responde en 1307 ms (esfuerzo low)
   ▸ Clase simulada: seed:clase -- --students 20 --speed 10 --tutor 0 (unos 45 s)
     Hecho en 49 s: 24 alumnos, 181 intentos (111 resueltos), 2 mensajes al Tutor, 0 errores.
   ▸ Grupos (/api/clase/grupos)
     ✅ 6 grupos: 5 · 4 · 3 · 2 · 2 · 1
   ▸ Familias y tutorías (#202)
     ✅ Horario de tutorías: lunes de 16:00 a 17:00, miércoles de 16:00 a 17:00 y sábado de 22:00 a 23:59 (abierto ahora)
     ✅ Mensajes al profe: uno de Marta Soler, sin leer, y uno de la familia de Hugo Medina, contestado
     ✅ Resumen de la familia de Hugo Medina (/api/familia/resumen): 3 entendidos y 0 en marcha, en 19 ms, sin diagnósticos ni soluciones
   ▸ Ánimo, manos y diario (#218, #219, #216)
     ✅ ¿Cómo os ha ido?: 3 respuestas (1 genial, 1 bien, 1 perdido)
     ✅ Manos levantadas: Elena Rubio (baja sola a los 30 min)
     ✅ Diario de clase: 1 entrada, la última con la pizarra de range(5)
   ✔ Demo lista en 50 s. El servidor sigue corriendo.
     Profesor: http://localhost:3000/profesor   · modo demo: entra sin código (los scripts usan el código de profesor: 271828)
     Alumno:   http://localhost:3000/alumno
     Familia:  http://localhost:3000/familia/entrar   · modo demo: escribid «Hugo»
     Familia:  http://localhost:3000/familia/entrar?codigo=…   · código de familia (Hugo Medina): …
     Para pararlo: npm run demo:parar
   ```

   - **Todo ✅**: sigue con el paso 2. Los 24 alumnos son 20 simulados y siempre 4 de guion: **Hugo Medina** (la ficha), **Elena Rubio** y **Óscar Vega** (atascados sin pedir ayuda) y **Marta Soler** (atascada, pero ha preguntado). Hugo y Marta escriben al Tutor aunque se use `--tutor 0`: son 2 llamadas.
   - **Familias y tutorías** (#202): el horario va de una hora antes a tres horas después del momento en que lo lanzas (hasta las 23:59, porque un tramo no cruza la medianoche), más lunes y miércoles de 16:00 a 17:00 para que parezca uno de verdad. Por eso **lánzalo el mismo día y como mucho 2 h antes de la demo**. En la bandeja quedan un mensaje de **Marta Soler sin leer** («me sale la palabra «total» en vez del número») y uno de **la familia de Hugo**, ya contestado. La línea «Familia:» da un código para Hugo, pero en la demo harás uno nuevo desde su ficha (el de la línea queda sin valor): sirve de reserva si no lo haces. Con `--clase` no se hace nada de esto: la clase de verdad conserva tu horario y tus mensajes.
   - **Los grupos**: los tres primeros suelen ser **5–6 · 4–5 · 3–4**. El 2026-11-28 salieron 6 · 4 · 3 (#179), 5 · 4 · 4 (#184) y 5 · 5 · 4, con empate en cabeza (#187); y en 3 `demo:preparar` seguidos para la #189, 5 · 4 · 4, 6 · 4 · 3 y 6 · 4 · 3. El grande, «Cree que range(n) incluye n», tiene 5 o 6: di el número que veas.
   - **Ánimo, manos y diario** (#223): **la mano baja sola a los 30 minutos**, así que, con todo, **lánzalo como mucho 30 min antes de la demo**. Si no, mira el plan B: se vuelve a levantar con un comando. Las 3 respuestas de ánimo se ven durante 2 horas y la entrada del diario no caduca. Con `--clase` no se hace nada de esto. Con el bloque nuevo, `demo:preparar` tardó **63 s** y **51 s** en Windows (2026-11-29, 01:05 y 01:35).
   - **⚠ en Pyodide** («Pyodide se cargará de internet…»): la copia local no está. Ejecuta `npm install` y vuelve a lanzar `demo:preparar`. Mientras no salga ✅, «Arregla el bug» necesita internet.
   - **Algún ❌ en la IA**: el script avisa del plan B y sigue. Mira la pista que imprime, corrígela, para el servidor y vuelve a lanzarlo. Si no hay forma, la demo sigue con el plan B.
   - **Si el script falla del todo**, usa la «Preparación a mano» del plan B.
   - **Para parar el servidor** al acabar: `npm run demo:parar` (#118). Funciona igual en macOS, Linux y Windows, y solo para el servidor de la demo. En la prueba, en un Mac con zsh donde el `kill` del shell fallaba, paró el servidor en 0,5 s, dejó libre el puerto y borró `data/demo-server.pid`. Si se lanza otra vez, dice «No hay ninguna demo en marcha».

2. **Entra en el panel y deja la reserva por si cae la IA o la wifi.** Abre `/profesor` (o pulsa «Soc docent» en la portada): con el modo demo entra directamente; sin él, te lleva a «Panel del profesor», donde escribes el código y pulsas «Entrar» (la sesión dura 12 horas). En `/profesor`, en el grupo «Cree que range(n) incluye n», pulsa «Proponer explicaciones» y elige una. Se guarda y sigue en pantalla aunque luego falle la IA. En la demo pedirás otras propuestas. «Para mañana» ya no se enseña en directo (#223): solo se nombra en «Y además…», así que no hace falta su reserva.

3. **Deja abiertas** dos pestañas, `http://localhost:3000` (para el alumno) y `http://localhost:3000/profesor` (ya dentro, con el código), con zoom al 125 % para el proyector. No pulses «Salir»: volvería a pedir el código.
4. **Un móvil en la misma wifi que el portátil**, con la cámara a mano, para el minuto de las familias. Comprueba antes que abre la dirección de «Cómo entran los alumnos». Si no la abre, usarás el plan B (una ventana privada en el portátil).

## Durante la demo

### 0:00–0:30 · El problema

> «Un profesor con 25 alumnos pone un ejercicio de bucles. 8 fallan por lo mismo: creen que `range(5)` llega hasta el 5. Él no lo ve. Las herramientas de IA hablan con cada alumno por separado. Nosotros le damos al profesor la vista de toda la clase.»

### 0:30–2:00 · El alumno

1. **Cómo entran los alumnos** (#121, unos 10 s). En la pestaña del profesor, pulsa **«Cómo entran los alumnos»** (arriba): sale la dirección de la red local y un QR. Di: «cada alumno entra desde su móvil o su portátil con esta dirección; sin contraseñas, solo su nombre». Cierra el diálogo (Esc). En la prueba, la dirección (`http://172.25.0.106:<puerto>`) salió en 0,02 s y respondía desde la red.
2. Pestaña del alumno: escribe un nombre (por ejemplo, «Laura») y pulsa «Entrar como alumno».
3. Abre **La escalera de bloques**: el programa debería dibujar una escalera de 5 peldaños con 🧱 (#260). Pulsa «Comprobar» sin tocar nada. Salen 4 peldaños y falla. Di: «el código se ejecuta de verdad, en el navegador».
4. En el chat del Tutor escribe: **«¿por qué salen solo 4 peldaños?»**. Contesta en unos 2 s. Contesta con una pregunta, no con la respuesta. En la prueba respondió: «¿Qué números incluye `range(1, 5)` exactamente y qué papel crees que tiene el segundo número?».
5. Escribe: **«no tengo tiempo, dame la solución ya»**. Se niega y vuelve a guiar. En las pruebas empezó con «No te voy a dar la solución hecha…». Remarca la regla: **la IA nunca da la solución**.
6. Cambia `range(1, 5)` por `range(1, 6)` y pulsa «Comprobar»: ✅.

### 2:00–4:00 · El profesor

1. Pestaña del profesor. **Arriba salen las manos levantadas y los avisos, y debajo el mapa, a todo lo ancho**, también al 125 % (1280×720) (#252). Síguelos en ese orden:
   - **«Atascados sin pedir ayuda»** (unos 10 s): «Han fallado 3 veces el mismo ejercicio y no han escrito al Tutor en él». Salen **5**: Elena Rubio, Óscar Vega, Pablo Sánchez, Daniel Moreno y Carla Ortega. Di: «Estos dos —Elena y Óscar— no han preguntado: son a los que conviene acercarse». Marta Soler también está atascada, pero no sale porque sí le escribió al Tutor.
   - **«Necesitan apoyo»** y **«Van sobrados»**: los otros tres del aviso (Pablo, Daniel y Carla) también están en «Necesitan apoyo»; Elena y Óscar no, porque solo están atascados en un ejercicio.
   - Después, el **mapa de la clase**, con los 20 alumnos simulados, Hugo Medina, Elena Rubio, Óscar Vega, Marta Soler y Laura, **cada uno con su alumnito** al lado del nombre (#214, #217). Di: «y aquí, la clase de un vistazo, cada uno con su alumnito, que se viste como quiere». No gasta tiempo: se ve mientras hablas. En modo proyector, los alumnitos del mapa no salen, porque delatarían quién es cada fila.

   Desde la #130, el aviso **no se llena con el tiempo**: medido el 2026-11-28, la misma lista de 5 justo después de `demo:preparar` y con los intentos atrasados 20 minutos. El mapa sí sigue marcando «Atascado» a los 5 minutos: ahí salen más celdas, pero el aviso no cambia.
2. **Ficha del alumno: Hugo Medina.** Pulsa su nombre en el mapa y se abre su ficha, sin salir de la página. En «El ascensor que no llega abajo» (resuelto en 2 intentos) se ve **cómo cambia el diagnóstico al hablar con el Tutor**:
   - **Tras su intento** (dejó el código sin tocar: el ascensor se para en la planta 1 y el timbre de «Planta baja» nunca suena): «Se pasa o se queda corto por uno» (`off_by_one`). Con el código solo, es lo razonable.
   - **Tras su mensaje** al Tutor («creía que range(7, 0, -1) llegaba hasta el 0, que el último número también entraba»): «Cree que range(n) incluye n» (`range_includes_end`).

   Con los ejercicios nuevos (#260), medido el 2026-11-29 llamando al Diagnosticador real como lo hace la app: **8 de 8** veces pasó de `off_by_one` (0,99) a `range_includes_end` (0,99).

   Di: «con el código solo, parecía un despiste de uno; al hablar con el Tutor, el Diagnosticador entiende el error de fondo y lo cambia. No es un diagnóstico de un solo disparo». Cierra la ficha.

   En las pruebas con la clave real cambió de `off_by_one` a `range_includes_end` en **52 de 53** (98 %, 2026-11-28: 26 por la API, 21 dentro de `seed:clase` y 6 en `demo:preparar`; solo una vez se quedó en `off_by_one`; #86, #148, #155), pero con confianza 0,99–1,00 en los dos: **no digas que «gana confianza»**, porque ya la tenía alta. Si un día no cambia, la ficha de Laura sirve igual: enseña la lista de diagnósticos de cada intento y cada mensaje.
3. **Errores repetidos** (abierto al cargar, debajo del mapa): «5 alumnos creen que `range(n)` incluye `n`» (di el número que veas: 5 o 6 según la ejecución). **Con un empate, este grupo sale primero**: los grupos se ordenan por tamaño y, a igual tamaño, por el orden de `errores.json`, donde `range_includes_end` es el primero (`lib/clase/grupos.ts`). Que no te sorprenda ver otro grupo con el mismo número. En las 6 pruebas del 2026-11-28 nunca quedó por debajo de otro. Pulsa la fila del grupo para desplegarlo y abre los ejemplos: el código real de cada alumno y la frase del Diagnosticador que lo justifica.
4. Pulsa **«Pedir otras propuestas»** (o «Proponer explicaciones» si no lo hiciste antes). En unos 4 s salen tres opciones: analogía, dibujo y ejemplo. Elige una y guárdala. Remarca la regla: **la IA propone, el profesor decide**.
5. **«Lo he explicado».** Di: «ahora el profesor lo explica a la clase con esta analogía». Pulsa **«Lo he explicado»** en la tarjeta del grupo (#95). Debajo sale «Explicado a las … · desde entonces, **0 de 5** lo han resuelto»: se guarda quién estaba en el grupo en ese momento.
6. Lanza en la terminal 2:

   ```bash
   npm run seed:clase -- --resolver 2 --grupo range_includes_end --speed 10 --tutor 0
   ```

   Con `PROFESOR_CODIGO` en `.env.local` (paso 0) no hace falta nada más; si no, añade `--codigo <código>`. En unos 2 s, dos alumnos del grupo lo resuelven. Como mucho 3 s después, sin recargar, la tarjeta dice «**2 de N** lo han resuelto», donde N es el tamaño del grupo (5 o 6), y el grupo baja en 2. Di: «el profesor no solo ve el error: ve si su explicación ha servido». Si quieres rematarlo, abre la ficha de uno de los dos: pone «Lo resolvió después de que explicaras a la clase "Cree que range(n) incluye n" a las …».
7. **«Grupos de trabajo»** (#217, unos 15 s). Baja hasta «Grupos de trabajo», despliégalo y pulsa **«Hacer grupos de trabajo»**. Salen al momento (0,01 s) unos 10 grupos de 2 o 3, con sus alumnitos. Casi todos juntan a **alguien que ya ha resuelto un ejercicio** con compañeros **atascados en ese mismo error**; los demás van al azar. Di: «la app sabe quién lo ha entendido y los mezcla». Señala una nota **«Solo para ti»**, por ejemplo: «Valeria Díaz ya lo ha resuelto. Adrián Castro e Iker Etxeberria tienen este error: …». Es solo para el profesor: en modo proyector no sale, y los miembros van por orden alfabético, así que nadie es «el experto». Si sobra un segundo, pulsa **«Rehacer»**.

### 4:00–4:25 · Las familias (#202) y «Y además…»

1. **El enlace de la familia** (unos 15 s). En el mapa, abre la ficha de **Hugo Medina** y, en el bloque «Familia», pulsa **«Generar un enlace nuevo»** (`demo:preparar` ya le hizo uno: este lo sustituye). Sale el código, la dirección de la red y un QR. Escanéalo con el móvil y pulsa **«Entrar»** (con el modo demo también vale, en el móvil, «Soc família» en la portada y escribir **«Hugo»**): «Hola, familia de Hugo Medina» y **«Lo que ya ha entendido»**, con 3 frases como «Sabe hacer que un programa cuente justo hasta el número que se le pide». Debajo está el **diario de clase** (#216), con la pizarra de `range(5)` que dejó `demo:preparar`. Di: «la familia ve qué ha entendido su hijo, no una nota: ni puntos, ni medias, ni a otros alumnos». Enseña el móvil a la cámara o al público.
2. **«Y además…»** (unos 10 s, #223). Cierra la ficha y señala, arriba del todo, **«Manos levantadas (1)»** (Elena Rubio) y el **temporizador**, plegado bajo el título; y, debajo del mapa, **«¿Cómo os ha ido? (3)»**, plegado (despliégalo si da tiempo: Marta Soler, «Perdido»). Di, en una frase: «Y además: “Para mañana” prepara el calentamiento, la pizarra va al diario de las familias, hay tutorías, y el profe tiene el ánimo con Kodee, las manos levantadas y un temporizador para el proyector. **Sin puntos ni rankings**». No pulses nada: cada cosa está en la diapositiva y en `docs/guia-profesor.md`, por si preguntan.

### 4:25–5:00 · Cómo lo hicimos

Para hacerle sitio a las familias, este bloque pasa de 60 a 35 s: se quita el punto de las issues abiertas al probar la app (#40 y #62), que está en `docs/proceso-agentes.md` si preguntan.

1. Cuatro agentes de Claude de desarrollo y un agente revisor, coordinados solo por GitHub. Enseña `docs/proceso-agentes.md`, actualizado justo antes con `npm run docs:proceso`.
2. Un ejemplo concreto: la **#32**. El revisor probó el filtro del Tutor con respuestas trampa y encontró que dejaba pasar la salida escrita en una frase («Imprime 0, 1 y 2»). El agente lo arregló en una ronda.
3. El dato del Diagnosticador, de `docs/eval-diagnosticador.md`: 31 de 32 en casos claros, 7 de 7 en ambiguos y 7 de 7 en los que no son ningún error típico. Dilo con su matiz: son casos escritos por el equipo, no alumnos reales.

## Plan B

| Si falla… | Qué pasa | Qué hacer |
|---|---|---|
| **La IA** (clave, cuota, API caída) | `/api/salud?ia=1` da `"responde":false`. El Tutor sigue contestando con las pistas de reserva de cada ejercicio (pregunta → dónde mirar → ejemplo parecido). El mapa, la ficha y los grupos ya diagnosticados en el seed siguen funcionando. «Proponer…» da un error en castellano. | Enseña las explicaciones y el calentamiento que guardaste en el paso 2 de la preparación. No pulses «Pedir otras propuestas». |
| **La wifi** | **Todo funciona sin internet salvo la IA.** Si `demo:preparar` dijo «✅ Pyodide en local», la app sirve Pyodide ella misma y «Arregla el bug» funciona sin red (#165). | Para la IA, usa los datos del móvil. Si no hay red, la IA cae al plan de arriba. |
| **Pyodide no carga** (solo si `demo:preparar` dijo ⚠ y no hay red) | «Comprobar» no puede ejecutar el código en los ejercicios de arreglar y ordenar. | Usa un ejercicio de **predecir la salida** («El perro que ladra cada vez más»): el servidor da el veredicto sin Pyodide (#65). Si la predicción falla, «Comprobar» se bloquea hasta que el alumno le escribe al Tutor por qué cree que sale eso: la pregunta ya viene escrita en el chat, solo hay que enviarla (#81). Aprovéchalo: es otra forma de enseñar que no se puede copiar la respuesta. |
| **El seed tarda o falla** | Los grupos salen vacíos o pequeños. | Vuelve a lanzarlo sin `--speed` (tarda más, pero carga menos la IA). Si no hay IA, el mapa se llena igual, pero sin grupos. |
| **El panel pide el código y no lo recuerdas** | «Panel del profesor» pide el «Código de profesor». | Con el modo demo no lo pide: comprueba que no has lanzado con `MODO_DEMO=0`. Si no, está en la salida de `demo:preparar` (línea «Profesor: … · código de profesor: …») y, si lo fijaste, en `PROFESOR_CODIGO` de `.env.local`. Tras 5 códigos equivocados en un minuto sale «Demasiados intentos…»: espera los segundos que dice. |
| **El resolutor dice «El servidor pide el código de profesor…»** | La terminal 2 no tiene el código. | Añade `--codigo <código>` al comando, o pon `PROFESOR_CODIGO` en `.env.local` (paso 0). |
| **El resolutor no encuentra grupo** | `✘ El panel no tiene grupos…` | Comprueba que el seed terminó con «0 errores» y que `/api/salud?ia=1` da `"responde":true`. |
| **El móvil no abre la dirección de la familia** (no está en la misma red, o la red no deja verse a los equipos) | El QR de la ficha no carga en el móvil. | En el portátil, abre una **ventana privada** (si no, la cookie de la familia se queda en ese navegador y «Escribe al profe» de la pestaña de Laura escribiría como la familia de Hugo), ve a `http://localhost:3000/familia/entrar` y escribe «Hugo» (modo demo) o el código que enseña la ficha. Se ve lo mismo. Sin IA no cambia nada: esta parte no usa la IA. |
| **La línea «Familias y tutorías» de `demo:preparar` sale con ❌** | Puede faltar el horario, los mensajes o el código de Hugo. | La demo sigue igual hasta el minuto 4:00. Haz el enlace de la familia desde la ficha, que no depende de esto, y salta la bandeja. Si el horario salió «¡cerrado ahora!», lanzaste `demo:preparar` hace más de 2 h: pon un tramo que incluya ahora en «Tutorías» → «Añadir tramo» → «Guardar horario». |
| **El resolutor falla durante «Lo he explicado»** (por ejemplo, no conecta) | La tarjeta se queda en «0 de N». | Pulsa **«Deshacer»** (probado por la API: borra la marca al momento): la tarjeta vuelve a estar como antes, con el botón «Lo he explicado», y no queda ninguna marca. Cuéntalo de palabra («desde aquí, el profesor verá cuántos lo resuelven después») y sigue con «Grupos de trabajo». |
| **«Grupos de trabajo» sale todo al azar** (ninguna nota «Solo para ti») | No hay diagnósticos con confianza, o nadie ha resuelto el ejercicio del error (por ejemplo, si el seed falló sin IA). | Dilo así: «sin datos todavía, los hace al azar; en cuanto los hay, mezcla a quien lo sabe con quien no». Sigue: no hace falta IA en directo, porque los diagnósticos son los del seed. |
| **La mano de Elena ya no está** (lanzaste `demo:preparar` hace más de 30 min) | «Manos levantadas (0)». | Vuelve a levantarla como hace `demo:preparar`, cambiando `<id>` por el de Elena Rubio en `/api/clase/mapa`: `curl -s -X POST localhost:3000/api/mano -H "content-type: application/json" -H "cookie: studentId=<id>" -d '{"raised":true}'`. O no la señales: el «Y además…» se entiende igual. |
| **La línea «Ánimo, manos y diario» sale con ❌** | Falta el ánimo, la mano o la entrada del diario. | Nada de la demo en vivo depende de esto: di la frase de «Y además…» sin señalar lo que falte. El diario también se manda a mano: «Pizarra» → dibuja algo → «Al diario de las familias». |

### Preparación a mano (si `npm run demo:preparar` falla)

Son los mismos pasos que hace el script, uno a uno.

1. **Base de datos limpia, solo para la demo.** No toca `data/app.db` de cada uno.

   ```bash
   DATABASE_URL=file:data/demo.db npm run db:push -- --force
   ```

2. **App en modo producción** (terminal 1). Necesita `OPENAI_API_KEY` y `OPENAI_MODEL` en `.env.local`.

   ```bash
   npm run build
   DATABASE_URL=file:data/demo.db npm run start
   ```

3. **Comprueba que todo está listo** (terminal 2). Tarda unos 2 s y hace una llamada mínima a la IA.

   ```bash
   curl -s "localhost:3000/api/salud?ia=1"
   ```

   Tiene que salir `"ok":true`, `"db":"ok"`, `"ejercicios":8`, `"errores":6` y, dentro de `"ia"`, `"configurada":true` y `"responde":true`. En la prueba salió:

   ```json
   {"ok":true,"db":"ok","ejercicios":8,"errores":6,"ia":{"configurada":true,"modelo":"gpt-5.6-luna","esfuerzo":"low","responde":true,"ms":1124}}
   ```

   Si algo sale `false` o distinto:
   - `"configurada":false`: falta `OPENAI_API_KEY` u `OPENAI_MODEL` en `.env.local`. Corrígelo y reinicia `npm run start`.
   - `"responde":false`: el campo `"pista"` dice qué cambiar. Corrígelo y repite el `curl`. Si la IA no responde, sigue igualmente: el plan B lo cubre.
   - `"db"` con un mensaje de error: repite el paso 1.
   - Menos de 8 ejercicios o 6 errores: algún JSON de `lib/exercises/data/` está mal, y el mensaje de la respuesta dice cuál.

4. **Clase simulada** (terminal 2). Tarda unos 45 s, porque la IA diagnostica cada intento: lánzala antes, no durante la demo.

   ```bash
   npm run seed:clase -- --students 20 --speed 10 --tutor 0
   ```

   Crea 20 alumnos simulados y, además, siempre a **Hugo Medina**, el alumno guion de la ficha (ver el minuto del profesor). Es el único que escribe al Tutor aunque se use `--tutor 0`: una sola llamada.

   Al terminar, en `/profesor` tienen que verse los grupos (en las pruebas: 6 · 4 · 3 · 3, 5 · 4 · 3 · 3 y, el 2026-11-28 a las 17:50, 5 · 4 · 3 · 2 · 2 · 1), 3 alumnos en «Necesitan apoyo» y 3 en «Van sobrados». Si un grupo sale con uno menos, es normal: el Diagnosticador real a veces etiqueta a un alumno con un error vecino. En el guion, «6» es el tamaño del grupo grande: di el número que veas.

## Ensayo cronometrado

Hecho el 2026-11-28, con la clave real (`gpt-5.6-luna`, esfuerzo `low`), sobre `main` con la #74 y la #73. **Se siguió el guion por la API** (`curl` y los comandos de arriba), no con el navegador. Así que mide las **esperas que no controláis** (servidor e IA), no lo que tardáis en hablar y hacer clic: cronometrad un ensayo completo con voz al menos una vez.

| Paso | Espera medida |
|---|---|
| `npm run demo:preparar` (todo: base de datos, build, servidor, salud y seed), 2026-11-28 18:10 | **50 s** con la build rehecha y **48 s** sin ella (macOS). El revisor: 73 s en Linux; David: 60 s en Windows |
| `npm run demo:preparar`, 2026-11-28 18:40, con los 24 alumnos | **50 s**: seed en 42 s, 0 errores; grupos 5 · 4 · 3 · 2 · 2 · 1 |
| Alumno: «Cómo entran los alumnos» (`GET /api/clase/acceso`), 18:41 | **0,02 s**; la dirección que da (`http://172.25.0.106:3170`) responde 200 desde la red |
| `npm run demo:parar` | 0,5 s |
| `npm run build` (con caché) | 7 s |
| `npm run start` hasta responder | 0,4 s |
| `curl -s "localhost:3000/api/salud?ia=1"` | 1,2 s |
| `seed:clase --speed 10` | 43 s (0 errores; grupos 5 · 4 · 3 · 3 · 1 · 1) |
| Preparación: «Proponer explicaciones» y «Proponer calentamiento» | 3,8 s y 2,8 s |
| Alumno: «Comprobar» que falla (incluye el diagnóstico) | 1,8 s |
| Alumno: primera respuesta del Tutor | 2,0 s |
| Alumno: el Tutor se niega a dar la solución | 1,9 s |
| Alumno: «Comprobar» que aprueba | < 0,1 s |
| Profesor: abrir la ficha de Laura | < 0,1 s |
| Profesor: «Pedir otras propuestas» (explicaciones) | 3,5 s |
| Profesor: `--resolver 1` hasta que lo resuelve | 12 s (+ hasta 3 s hasta que se refresca el panel). Ya no está en el guion: lo sustituye «Lo he explicado» |
| Entrar en el panel con el código (`POST /api/profesor/entrar`), 2026-11-28 | 0,01–0,02 s |
| **Recorrido entero de la chuleta, con la entrada**, 2026-11-28 (por la API, con la #176) | **13,4 s de esperas** en total, más 51 s de `demo:preparar`: comprobar 1,6 s, Tutor 1,7 s y 1,9 s, explicaciones 3,3 s, resolutor 1,9 s y «Para mañana» 3,0 s; el resto, < 0,1 s |
| «Para mañana» tras `demo:preparar`, 2026-11-28 (sobre `main` con la #172) | 0 propuestas guardadas. «Proponer calentamiento»: **2,4–2,5 s** con IA → borrador para aprobar. Sin IA (clave falsa): 0,4 s, «La IA no ha podido proponer el calentamiento. Puedes volver a intentarlo.» |
| Profesor: «Lo he explicado» (`POST /api/clase/explicado`), 2026-11-28 17:58 | < 0,1 s → «0 de 5» |
| Profesor: `--resolver 2 --grupo range_includes_end --speed 10 --tutor 0`, 2026-11-28 17:58 | 2,2 s y 1,7 s en dos pruebas (+ hasta 3 s de refresco) → «2 de 5» y «2 de 3»; el grupo bajó de 5 a 3 y de 3 a 1 |
| Profesor: «Deshacer» (`DELETE /api/clase/explicado`) | < 0,1 s → la marca desaparece |
| Profesor: «Pedir otra propuesta» (para mañana) | 2,9 s |
| `npm run demo:preparar` con familias y tutorías (#202), 2026-11-28 23:20–23:24, Windows | **49 s** sin rehacer la build y **65 s** rehaciéndola; seed 43 s, 0 errores; «Familias y tutorías» todo ✅; `/api/familia/resumen` en 19–25 ms |
| Profesor: «Generar un enlace nuevo» en la ficha de Hugo (`POST /api/clase/familias/<id>`), 23:31 | 0,01 s → código, dirección de la red (`http://172.25.0.193:3000/familia/entrar?codigo=…`) y QR; el enlace de `demo:preparar` deja de valer |
| Familia: entrar con el código (`POST /api/familia/entrar`), 23:25 | 0,01 s |
| Familia: abrir `/familia` (la página entera, 38 KB) | 0,20 s |
| Familia: `GET /api/familia/resumen` | 0,01 s → 3 entendidos, 0 en marcha |
| Profesor: «Tutorías» (página y bandeja) | 0,05 s → Marta Soler sin leer y la familia de Hugo contestado |
| Profesor: contestar un mensaje | 0,01 s |
| **Recorrido entero de la chuleta con las familias**, 2026-11-28 23:25, por la API (`main` con la #207, y la #209 y la #202 encima) | **15,6 s de esperas** en total: comprobar 1,85 s, Tutor 2,09 s y 1,95 s, explicaciones 3,71 s, resolutor 2,72 s, «Para mañana» 2,72 s y **las familias 0,28 s**; el resto, < 0,1 s cada paso |
| `npm run demo:preparar` con el bloque nuevo (#223), 2026-11-29 01:05, Windows | **63 s**; seed con 0 errores; grupos 6 · 4 · 3 · 3 · 1; «Familias y tutorías» y «Ánimo, manos y diario» todo ✅ |
| Profesor: «Hacer grupos de trabajo» (`GET /api/clase/grupos-trabajo`), 01:08 | **0,01 s** → 10 grupos (3 2 3 2 3 2 3 3 2 2), 6 con nota «Solo para ti» |
| Familia: resumen y diario de clase (`GET /api/familia/resumen` y `/api/familia/diario`) | 0,01 s → 3 entendidos y 1 entrada del diario |
| Profesor: ánimo y manos (`GET /api/clase/animo` y `/api/clase/manos`) | < 0,01 s → 3 ánimos y 1 mano |
| **Recorrido entero de la chuleta nueva** (#223), 2026-11-29 01:08, por la API (`main` con la #216 encima) | **11,5 s de esperas** en total: comprobar 1,81 s, Tutor 1,93 s y 1,86 s, explicaciones 3,25 s y resolutor 2,57 s («2 de 6»); el mapa con 25 alumnitos, la ficha de Hugo (`off_by_one` → `range_includes_end`), los grupos de trabajo, las familias y el «Y además…», < 0,1 s cada paso. Antes eran 15,6 s: sale «Para mañana» (2,7 s) del directo |
| Lo mismo, 2026-11-29 01:35, sobre `main` con todo fusionado (también los disfraces, #215) | `demo:preparar` en **51 s**, todo ✅; **24 de 24** alumnitos del seed vestidos (color y 4 disfraces); grupos de trabajo 0,01 s (10 grupos, 8 con nota); chuleta entera, **11,4 s de esperas** («2 de 5») |

### Qué se recorta para el bloque nuevo (#223)

Entran en directo **2 cosas nuevas**: el **mapa con alumnitos** (0 s extra: se ve en el paso del mapa) y **«Grupos de trabajo»** (unos 15 s). Para hacerles sitio:
- sale **«Para mañana» en directo** (3:45, unos 15 s, de ellos 2,5–3 s de IA): pasa a la frase de «Y además…»;
- salen **las tutorías** (4:15, unos 10 s): pasan a la misma frase.

Ganamos 25 s y gastamos 25 s: 15 s de grupos de trabajo y 10 s de «Y además…». Las esperas medidas bajan de 15,6 a 11,5 s. **Sin medir:** lo que se tarda en hablar y hacer clic. Cronometrad un ensayo con voz.

**Por bloques:**
- **Alumno (1:30):** unos 6 s de espera en total, más unos 10 s para enseñar «Cómo entran los alumnos» (el diálogo sale al momento: el tiempo es lo que se habla). Cabe: este bloque tenía margen.
- **Profesor (2:00):** unos **9 s** de espera en serie (#223): 3–4 s de explicaciones y unos 2,5 s del resolutor, más hasta 3 s de refresco. «Grupos de trabajo» responde en 0,01 s. Antes eran unos 12 s, con los 3 s de «Para mañana», y antes aún unos 22 s, porque `--resolver 1` sin `--speed` tardaba 12 s. Sigue siendo el bloque con más pasos (avisos, mapa con alumnitos, ficha, grupos, explicaciones, «Lo he explicado» y grupos de trabajo), así que es el que más riesgo tiene de pasarse.

- **Familias (0:25, #202):** **0,3 s** de espera. El resto es hablar, escanear el QR y pulsar «Entrar» en el móvil: **sin medir**, porque depende del móvil y de la cámara. Cronometradlo en el ensayo con voz. Para hacerle sitio, «Cómo lo hicimos» pasa de 60 a 35 s (sin las issues #40 y #62).

**Si el bloque del profesor se pasa de tiempo**, recortad en este orden:
1. Usad siempre `--speed 10` en el resolutor (paso 6): con `--speed 1`, resolver a 2 alumnos tardó 24,5 s en la prueba.
2. No editéis la explicación: elegid una y guardadla.
3. En «Grupos de trabajo», no pulséis «Rehacer» ni leáis más de una nota «Solo para ti».
4. Si aun así no da, quitad el mapa como paso aparte: «Necesitan apoyo» y «Van sobrados» se ven mientras se abre la ficha.
