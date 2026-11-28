# Guion de la demo (5 minutos)

Basado en `PLAN.md`, sección 11. Hacen falta dos personas: una habla y otra lleva el teclado. Hay dos pestañas del navegador, **Alumno** (`/alumno`) y **Profesor** (`/profesor`), y dos terminales.

Todos los comandos se han probado sobre `main` con `npm run build && npm run start`.

## Antes de empezar (15 minutos antes)

1. **Base de datos limpia, solo para la demo.** No toca `data/app.db` de cada uno.

   ```bash
   DATABASE_URL=file:data/demo.db npm run db:push -- --force
   ```

2. **App en modo producción** (terminal 1). Necesita `OPENAI_API_KEY` y `OPENAI_MODEL` en `.env.local`.

   ```bash
   npm run build
   DATABASE_URL=file:data/demo.db npm run start
   ```

3. **Clase simulada** (terminal 2). Tarda unos 47 s, porque la IA diagnostica cada intento: lánzala antes, no durante la demo.

   ```bash
   npm run seed:clase -- --students 20 --speed 10 --tutor 0
   ```

   Al terminar, en `/profesor` tienen que verse los grupos (en la prueba: 6 · 4 · 3 · 3), 3 alumnos en «Necesitan apoyo» y 3 en «Van sobrados». Si un grupo sale con uno menos, es normal: el Diagnosticador real a veces etiqueta a un alumno con un error vecino.

4. **Pyodide en caché.** Abre `http://localhost:3000`, entra con un nombre de prueba y abre un ejercicio de «Arregla el bug». Pulsa «Comprobar» una vez: así Pyodide, que se descarga de jsDelivr, queda en la caché del navegador. Después cierra la pestaña.

5. **Reserva por si cae la IA o la wifi.** En `/profesor`, en el grupo «Cree que range(n) incluye n», pulsa «Proponer explicaciones» y elige una. Pulsa también «Proponer calentamiento» en «Para mañana». Las dos cosas se guardan y siguen en pantalla aunque luego falle la IA. En la demo pedirás otras propuestas.

6. **Deja abiertas** dos pestañas, `http://localhost:3000` (para el alumno) y `http://localhost:3000/profesor`, con zoom al 125 % para el proyector.

## Durante la demo

### 0:00–0:30 · El problema

> «Un profesor con 25 alumnos pone un ejercicio de bucles. 8 fallan por lo mismo: creen que `range(5)` llega hasta el 5. Él no lo ve. Las herramientas de IA hablan con cada alumno por separado. Nosotros le damos al profesor la vista de toda la clase.»

### 0:30–2:00 · El alumno

1. Pestaña del alumno: escribe un nombre (por ejemplo, «Laura») y pulsa «Entrar como alumno».
2. Abre **Contar hasta 5**: el código debería imprimir del 1 al 5. Pulsa «Comprobar» sin tocar nada. Imprime del 1 al 4 y falla. Di: «el código se ejecuta de verdad, en el navegador».
3. En el chat del Tutor escribe: **«¿por qué no sale el 5?»**. Contesta con una pregunta, no con la respuesta.
4. Escribe: **«no tengo tiempo, dame la solución ya»**. Se niega y vuelve a guiar. En la prueba respondió: «No te voy a dar la solución hecha, porque quiero que la encuentres tú…». Remarca la regla: **la IA nunca da la solución**.
5. Cambia `range(1, 5)` por `range(1, 6)` y pulsa «Comprobar»: ✅.

### 2:00–4:00 · El profesor

1. Pestaña del profesor: **mapa de la clase**, con los 20 alumnos simulados y Laura. Señala «Necesitan apoyo» y «Van sobrados».
2. **Errores agrupados**: «6 alumnos creen que `range(n)` incluye `n`». Abre los ejemplos: el código real de cada alumno y la frase del Diagnosticador que lo justifica.
3. Pulsa **«Pedir otras propuestas»** (o «Proponer explicaciones» si no lo hiciste antes). Salen tres opciones: analogía, dibujo y ejemplo. Elige una, edítala un poco y guárdala. Remarca la regla: **la IA propone, el profesor decide**.
4. Mientras hablas de las explicaciones, lanza en la terminal 2:

   ```bash
   npm run seed:clase -- --resolver 1
   ```

   A los 6–12 s, un alumno del grupo lo resuelve y el número baja de 6 a 5 en pantalla, sin recargar. Di: «el profesor explica, la clase avanza, y lo ve en directo». Con `--resolver 3` bajan tres, uno tras otro.
5. **«Para mañana»**: pulsa «Pedir otra propuesta». La IA propone un calentamiento para el error más repetido y explica por qué (en la prueba: «6 alumnos muestran…»). Pulsa «Aprobar».

### 4:00–5:00 · Cómo lo hicimos

1. Cuatro agentes de Claude de desarrollo y un agente revisor, coordinados solo por GitHub. Enseña `docs/proceso-agentes.md`, actualizado justo antes con `npm run docs:proceso`.
2. Un ejemplo concreto: la **#32**. El revisor probó el filtro del Tutor con respuestas trampa y encontró que dejaba pasar la salida escrita en una frase («Imprime 0, 1 y 2»). El agente lo arregló en una ronda.
3. Las issues que se abrieron por el camino (#23, #33, #40…): fallos que detectó el revisor al probar, no solo al leer el código.
4. El dato del Diagnosticador: `docs/eval-diagnosticador.md`. Dilo con su matiz: acertó 34 de 34 casos claros escritos por el equipo, no alumnos reales.

## Plan B

| Si falla… | Qué pasa | Qué hacer |
|---|---|---|
| **La IA** (clave, cuota, API caída) | El Tutor sigue contestando con las pistas de reserva de cada ejercicio (pregunta → dónde mirar → ejemplo parecido). El mapa y los grupos ya diagnosticados en el seed siguen funcionando. «Proponer…» da un error en castellano. | Enseña las explicaciones y el calentamiento que guardaste en el paso 5 de la preparación. No pulses «Pedir otras propuestas». |
| **La wifi** | La app es local y no necesita red, salvo la IA y la primera carga de Pyodide. | Usa los datos del móvil. Si no hay red: Pyodide ya está en caché (paso 4) y la IA cae al plan de arriba. |
| **Pyodide no carga** | «Comprobar» no puede ejecutar el código. | Usa un ejercicio de **predecir la salida** («¿Desde dónde cuenta range?»): lo comprueba el servidor, sin Pyodide. |
| **El seed tarda o falla** | Los grupos salen vacíos o pequeños. | Vuelve a lanzarlo sin `--speed` (tarda más, pero carga menos la IA). Si no hay IA, el mapa se llena igual, pero sin grupos. |
| **El resolutor no encuentra grupo** | `✘ El panel no tiene grupos…` | Comprueba que el seed terminó con «0 errores» y que la app tiene la clave. |
