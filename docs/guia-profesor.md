# Radar de clase · Guía para el profesor

Para una clase de bucles y `range` en Python. Tú ves a toda la clase; tus alumnos arreglan, predicen u ordenan código, y un tutor les ayuda **sin darles nunca la solución**.

## 1. Antes de clase (unos 5 minutos)

**Arrancarla.** En el ordenador del profesor, dentro de la carpeta del proyecto, con la clave de OpenAI en `.env.local` (`OPENAI_API_KEY` y `OPENAI_MODEL`; mira `.env.example`):

- **Para una clase de verdad**, sin alumnos inventados: `npm run demo:preparar -- --clase` (6 s la primera vez). Usa `data/clase.db` y **conserva** a tus alumnos de una clase a otra. Para empezar de cero, añade `--nueva`: te pregunta antes de borrar. Si el comando falla, la preparación a mano está en `docs/demo.md` («Preparación a mano»).
- **Para probarla o enseñarla**: `npm run demo:preparar`. Hace lo mismo y, además, **llena la clase con 24 alumnos inventados** (unos 50 s). No lo uses con tus alumnos. Para parar cualquiera de las dos: `npm run demo:parar`.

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

**Cómo entran.** En `/profesor`, el botón **«Cómo entran los alumnos»** enseña la dirección de la red local y un QR. Desde su navegador, en la misma red, la abren, escriben su nombre y pulsan «Entrar como alumno». No hay contraseñas: cada navegador es un alumno.

**Cómo entras tú.** `/profesor` pide un **código de profesor** de 6 cifras: lo escribe `demo:preparar` al arrancar («código de profesor: …»), y puedes fijar el tuyo con `PROFESOR_CODIGO` en `.env.local`. Sirve para que tus alumnos, que están en la misma red, no puedan abrir el panel. La sesión dura 12 horas; «Salir» la cierra.

**Qué hace el alumno.** Elige un ejercicio, cambia lo mínimo, predice o coloca las líneas, y pulsa «Comprobar»: el código se ejecuta en su navegador y se compara con la salida esperada. Si falla, puede escribir al Tutor. En los de predecir, después de fallar tiene que explicarle al Tutor por qué cree que sale lo que sale antes de volver a intentarlo.

## 2. Durante la clase: qué ves y qué puedes hacer

El panel se actualiza solo cada 3 segundos. Nada de lo que ves te obliga a nada: son señales para que decidas tú.

- **Mapa de la clase**: una fila por alumno y una celda por ejercicio. **Resuelto**, **Trabajando**, **Atascado** (3 intentos fallidos, o 5 minutos desde el primer intento, sin resolverlo) o **Sin empezar**. El número es cuántas veces ha pulsado «Comprobar». *Puedes* acercarte a quien lleva un rato atascado.
  - **Ordenar y filtrar** (encima del mapa): «Ordenar por» nombre, «Más atascados primero» o «Menos avance primero», y «Solo con algún atascado». Las filas no saltan solas mientras miras: si algo cambia, sale «N filas cambiarían de sitio» y tú pulsas «Reordenar».
  - **Por ejercicio**: pulsa la cabecera de una columna y verás «Lo que ha respondido la clase»: las últimas respuestas agrupadas por lo que imprimen, cuántos intentos de media necesitan y el diagnóstico más frecuente. En modo proyector no salen los nombres ni el código correcto.
- **Necesitan apoyo**: alumnos atascados en **2 o más** ejercicios. Uno atascado en un solo ejercicio sale como «Atascado» en el mapa, pero aún no aquí. **Van sobrados**: lo han resuelto todo en 2 intentos o menos por ejercicio. *Puedes* darles un reto extra.
- **Atascados sin pedir ayuda**: «Han fallado 3 veces el mismo ejercicio y no han escrito al Tutor en él». Aquí sí sale quien está atascado en un solo ejercicio, y no cuenta el tiempo: llevar 5 minutos sin resolverlo no basta. *Puedes* acercarte primero a estos: los demás, al menos, han preguntado.
- **Errores agrupados**: alumnos con el mismo error de fondo, según el Diagnosticador. Solo entra quien tiene un diagnóstico con una confianza del 60 % o más y no lo ha resuelto después. Ves quiénes son, su código y una frase que lo justifica. *Puedes* explicarlo a todos a la vez en lugar de uno por uno.
- **Explicaciones**: en cada grupo, «Proponer explicaciones» te da 2 o 3 formas de explicarlo (analogía, dibujo o ejemplo). Ninguna se usa hasta que pulsas «Elegir esta», y puedes editarla. Tras explicarlo, pulsa **«Lo he explicado»** y la tarjeta contará cuántos de los que estaban en el grupo lo resuelven después («2 de 5»). «Deshacer» quita la marca.
- **Ficha del alumno**: pulsa un nombre y verás, por ejercicio, su estado, su última respuesta, su conversación con el Tutor y **cómo ha cambiado su diagnóstico**. Se cierra con Esc.
- **Modo proyector**: el interruptor de arriba cambia los nombres por «Alumno 1», «Alumno 2»… en todo el panel. Úsalo antes de proyectar. Se recuerda en ese navegador.

## 3. Al terminar

- **Resumen de la clase** (enlace arriba en `/profesor`): cifras, errores del día con las explicaciones que marcaste, cómo le ha ido a cada alumno y el calentamiento aprobado. **«Imprimir o guardar como PDF»**, y **«Descargar CSV»** para una hoja de cálculo; con el modo proyector activo, te pregunta si la quieres «Con los nombres reales» (para la hoja del centro) o «Con los alias».
- **Para mañana**: «Proponer calentamiento» te sugiere un ejercicio para empezar la próxima clase, según el error más repetido, y explica por qué. Puedes añadirle tus notas y aprobarlo o descartarlo. Hace falta que **al menos 2 alumnos** compartan un error; si no, te lo dice.

## 4. Lo que hace la IA y lo que no

- **El Tutor nunca da la solución.** Contesta con preguntas y pistas que van de lo general a lo concreto, y solo sube de nivel si el alumno vuelve a fallar. Si su respuesta revela la solución, el programa la cambia por una pista escrita por nosotros. Si la IA no responde, también usa esas pistas.
- **El Diagnosticador propone, tú decides.** Elige entre los 6 errores típicos o «ninguno» (`other`). En nuestras pruebas acertó **31 de 32** casos claros, **7 de 7** ambiguos y **7 de 7** que no eran ningún error típico (`docs/eval-diagnosticador.md`, 2026-11-28). **Límite**: en los casos ambiguos se muestra **demasiado seguro** (confianza media de 0,98–0,99): no te avisa de que dudaba. Son casos escritos por el equipo, no alumnos reales. Antes de actuar, mira su código y la frase que lo justifica.
- La IA **propone** explicaciones y calentamientos; no se aplica nada que no elijas tú.

## 5. Privacidad

- **Qué se guarda**: el nombre que escribe cada alumno, sus intentos (código o predicción y la salida), sus mensajes con el Tutor, los diagnósticos y lo que tú eliges. Todo va en un archivo de tu ordenador (`data/*.db`), no en la nube. Para borrarlo todo, borra ese archivo.
- **Qué se envía a OpenAI** para que funcione la IA: el ejercicio, el código o la predicción del alumno con su salida, lo que escribe al Tutor y los diagnósticos anteriores. Para las explicaciones, el código y la frase de algunos alumnos del grupo. **No se envían los nombres de los alumnos**, pero si un alumno escribe datos personales en el chat, sí saldrán.
- El modo proyector solo afecta a la pantalla: los nombres reales siguen guardados.
