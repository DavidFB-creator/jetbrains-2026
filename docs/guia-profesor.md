# Radar de clase · Guía para el profesor

Para una clase de bucles y `range` en Python. Tú ves a toda la clase; tus alumnos arreglan, predicen u ordenan código, y un tutor les ayuda **sin darles nunca la solución**.

## 1. Antes de clase (unos 5 minutos)

**Arrancarla.** En el ordenador del profesor, dentro de la carpeta del proyecto, con la clave de OpenAI en `.env.local` (`OPENAI_API_KEY` y `OPENAI_MODEL`; mira `.env.example`):

- **Para una clase de verdad**, sin alumnos inventados: `npm run demo:preparar -- --clase`. Usa `data/clase.db`. La primera vez la crea vacía y la deja lista en unos segundos (6 s en la prueba, con la build rehecha), y termina con «La clase aún no tiene alumnos…». Las siguientes veces **conserva** a tus alumnos y su trabajo («La clase ya tiene 1 alumno», en 2 s). Para empezar de cero, `npm run demo:preparar -- --clase --nueva`: te pregunta antes de borrar («Vas a borrar data/clase.db y sus N alumnos, y no se puede deshacer. Escribe s para seguir»). Con cualquier otra respuesta no toca nada. Para pararla: `npm run demo:parar`.
- **Si el comando falla**, a mano:
  ```bash
  DATABASE_URL=file:data/clase.db npm run db:push -- --force
  npm run build
  DATABASE_URL=file:data/clase.db npm run start
  ```
  En otra terminal, `curl -s "localhost:3000/api/salud?ia=1"` tiene que decir `"ok":true` y `"responde":true`. Si no, el campo `"pista"` dice qué cambiar.
- **Para probarla o enseñarla**: `npm run demo:preparar`. Hace lo mismo y, además, **llena la clase con 24 alumnos inventados** (tarda unos 50 s). No lo uses con tus alumnos. Para pararla: `npm run demo:parar`.

**Qué van a hacer tus alumnos.** Hay 8 ejercicios. Cada uno trabaja un error típico:

| Ejercicio | Qué hace el alumno | Error típico que trabaja |
|---|---|---|
| Contar hasta 5 | Arregla el código | Cree que `range(n)` incluye `n` |
| ¿Desde dónde cuenta range? | Predice la salida | Cree que `range` empieza en 1 |
| Cuenta atrás | Arregla el código | Se pasa o se queda corto por uno |
| ¿Qué se repite? | Predice la salida | Sangría que mete o saca una línea del bucle |
| Sumar del 1 al 10 | Arregla el código | Reinicia el acumulador dentro del bucle |
| Ordena la suma | Ordena las líneas | Sangría que mete o saca una línea del bucle |
| Doblar cuatro veces | Arregla el código | Confunde `=` con `==` |
| Ordena el contador de pares | Ordena las líneas | Reinicia el acumulador dentro del bucle |

**Cómo entran.** Desde su navegador, en la misma red, abren `http://<IP de tu ordenador>:3000` (en un Mac, la IP la da `ipconfig getifaddr en0`), escriben su nombre y pulsan «Entrar como alumno». No hay contraseñas: cada navegador es un alumno. Tú pulsas «Soy el profesor» o vas a `/profesor`.

**Qué hace el alumno.** Elige un ejercicio, cambia lo mínimo, predice o coloca las líneas, y pulsa «Comprobar»: el código se ejecuta en su navegador y se compara con la salida esperada. Si falla, puede escribir al Tutor. En los de predecir, después de fallar tiene que explicarle al Tutor por qué cree que sale lo que sale antes de volver a intentarlo.

## 2. Durante la clase: qué ves y qué puedes hacer

El panel se actualiza solo cada 3 segundos. Nada de lo que ves te obliga a nada: son señales para que decidas tú.

- **Mapa de la clase**: una fila por alumno y una celda por ejercicio. **Resuelto**, **Trabajando**, **Atascado** (3 intentos fallidos, o 5 minutos desde el primer intento, sin resolverlo) o **Sin empezar**. El número es cuántas veces ha pulsado «Comprobar». *Puedes* acercarte a quien lleva un rato atascado.
- **Necesitan apoyo**: alumnos atascados en **2 o más** ejercicios. Uno atascado en un solo ejercicio sale como «Atascado» en el mapa, pero aún no aquí. **Van sobrados**: lo han resuelto todo en 2 intentos o menos por ejercicio. *Puedes* darles un reto extra.
- **Atascados sin pedir ayuda**: «Han fallado 3 veces el mismo ejercicio y no han escrito al Tutor en él». Aquí sí sale quien está atascado en un solo ejercicio, y no cuenta el tiempo: llevar 5 minutos sin resolverlo no basta. *Puedes* acercarte primero a estos: los demás, al menos, han preguntado.
- **Errores agrupados**: alumnos con el mismo error de fondo, según el Diagnosticador. Solo entra quien tiene un diagnóstico con una confianza del 60 % o más y no lo ha resuelto después. Ves quiénes son, su código y una frase que lo justifica. *Puedes* explicarlo a todos a la vez en lugar de uno por uno.
- **Explicaciones**: en cada grupo, «Proponer explicaciones» te da 2 o 3 formas de explicarlo (analogía, dibujo o ejemplo), en unos 4 segundos. Ninguna se usa hasta que pulsas «Elegir esta», y puedes editarla. Cuando lo hayas explicado en clase, pulsa **«Lo he explicado»**: desde ese momento la tarjeta dice cuántos de ese grupo lo han resuelto («desde entonces, 2 de 5 lo han resuelto»). Solo cuenta a quien estaba en el grupo cuando lo explicaste. «Deshacer» quita la marca.
- **Ficha del alumno**: pulsa un nombre y verás, por ejercicio, su estado, su última respuesta, su conversación con el Tutor y **cómo ha cambiado su diagnóstico** con cada intento y cada mensaje. Si lo resolvió después de que lo explicaras, también lo pone. Se cierra con Esc.
- **Modo proyector**: el interruptor de arriba cambia los nombres por «Alumno 1», «Alumno 2»… en todo el panel. Úsalo antes de proyectar. Se recuerda en ese navegador.

## 3. Al terminar

- **Resumen de la clase** (el enlace de arriba en `/profesor`): las cifras de la clase, los errores del día con las explicaciones que marcaste, cómo le ha ido a cada alumno y el calentamiento aprobado para mañana. Tiene un botón **«Imprimir o guardar como PDF»**.
- **Para mañana**: «Proponer calentamiento» te sugiere un ejercicio para empezar la próxima clase, según el error más repetido, y explica por qué. Puedes añadirle tus notas y aprobarlo o descartarlo. Hace falta que **al menos 2 alumnos** compartan un error; si no, te lo dice.

## 4. Lo que hace la IA y lo que no

- **El Tutor nunca da la solución.** Contesta con preguntas y pistas que van de lo general a lo concreto, y solo sube de nivel si el alumno vuelve a fallar. Si su respuesta revela la solución, el programa la cambia por una pista escrita por nosotros. Si la IA no responde, también usa esas pistas.
- **El Diagnosticador propone, tú decides.** Elige entre los 6 errores típicos o «ninguno» (`other`). En nuestras pruebas acertó **31 de 32** casos claros, **7 de 7** ambiguos y **7 de 7** que no eran ningún error típico (`docs/eval-diagnosticador.md`, 2026-11-28). **Límite**: en los casos ambiguos se muestra **demasiado seguro** (confianza media de 0,98–0,99): no te avisa de que dudaba. Son casos escritos por el equipo, no alumnos reales. Antes de actuar, mira su código y la frase que lo justifica.
- La IA **propone** explicaciones y calentamientos; no se aplica nada que no elijas tú.

## 5. Privacidad

- **Qué se guarda**: el nombre que escribe cada alumno, sus intentos (código o predicción y la salida), sus mensajes con el Tutor, los diagnósticos y lo que tú eliges. Todo va en un archivo de tu ordenador (`data/*.db`), no en la nube. Para borrarlo todo, borra ese archivo.
- **Qué se envía a OpenAI** para que funcione la IA: el ejercicio, el código o la predicción del alumno con su salida, lo que escribe al Tutor y los diagnósticos anteriores. Para las explicaciones, el código y la frase de algunos alumnos del grupo. **No se envían los nombres de los alumnos**, pero si un alumno escribe datos personales en el chat, sí saldrán.
- El modo proyector solo afecta a la pantalla: los nombres reales siguen guardados.
