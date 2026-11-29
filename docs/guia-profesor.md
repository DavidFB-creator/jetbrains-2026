# Radar de clase · Guía para el profesor

Para una clase de bucles y `range` en Python. Tú ves a toda la clase; tus alumnos arreglan, predicen u ordenan código, y un tutor les ayuda **sin darles nunca la solución**.

## 1. Antes de clase (unos 5 minutos)

**Arrancarla.** En el ordenador del profesor, dentro de la carpeta del proyecto, con la clave de OpenAI en `.env.local` (`OPENAI_API_KEY` y `OPENAI_MODEL`; mira `.env.example`):

- **Para una clase de verdad**, sin alumnos inventados: `npm run demo:preparar -- --clase` (6 s la primera vez). Usa `data/clase.db` y **conserva** a tus alumnos de una clase a otra. Para empezar de cero, añade `--nueva`: te pregunta antes de borrar. Si el comando falla, la preparación a mano está en `docs/demo.md` («Preparación a mano»).
- **Para probarla o enseñarla**: `npm run demo:preparar`. Hace lo mismo y, además, **llena la clase con 24 alumnos inventados** (unos 60 s), y deja un horario de tutorías abierto a esa hora, dos mensajes en la bandeja, un código de familia para Hugo Medina, 3 respuestas a «¿Cómo os ha ido?», una mano levantada y una entrada en el diario de clase. No lo uses con tus alumnos. Para parar cualquiera de las dos: `npm run demo:parar`.

**Qué van a hacer tus alumnos.** Hay 8 ejercicios. Cada uno trabaja un error típico:

| Ejercicio | Qué hace el alumno | Error típico que trabaja |
|---|---|---|
| Los escalones del tobogán | Arregla el código | Cree que `range(n)` incluye `n` |
| El robot aspirador cuenta sus vueltas | Predice la salida | Cree que `range` empieza en 1 |
| El cohete de papel | Arregla el código | Se pasa o se queda corto por uno |
| Saludos en la puerta de clase | Predice la salida | Sangría que mete o saca una línea del bucle |
| La hucha de diez días | Arregla el código | Reinicia el acumulador dentro del bucle |
| Las canicas de los tres bolsillos | Ordena las líneas | Sangría que mete o saca una línea del bucle |
| La planta que dobla su altura | Arregla el código | Confunde `=` con `==` |
| Las taquillas azules | Ordena las líneas | Reinicia el acumulador dentro del bucle |

**Cómo entran.** En `/profesor`, el botón **«Cómo entran los alumnos»** enseña la dirección de la red local y un QR. Desde su navegador, en la misma red, la abren, escriben su nombre y pulsan «Entrar como alumno». No hay contraseñas: cada navegador es un alumno. Cada uno tiene su **alumnito**, un Kodee de su color y con los disfraces que quiera («Elige tu alumnito»): no se gana con nada, todo es de libre elección. Lo verás junto a su nombre en el mapa y en los grupos de trabajo.

**Cómo entras tú.** `/profesor` pide un **código de profesor** de 6 cifras: lo escribe `demo:preparar` al arrancar («código de profesor: …»), y puedes fijar el tuyo con `PROFESOR_CODIGO` en `.env.local`. Sirve para que tus alumnos, que están en la misma red, no puedan abrir el panel. La sesión dura 12 horas; «Salir» la cierra.

**Qué hace el alumno.** Elige un ejercicio, cambia lo mínimo, predice o coloca las líneas, y pulsa «Comprobar»: el código se ejecuta en su navegador y se compara con la salida esperada. Si falla, puede escribir al Tutor. En los de predecir, después de fallar tiene que explicarle al Tutor por qué cree que sale lo que sale antes de volver a intentarlo.

## 2. Durante la clase: qué ves y qué puedes hacer

El panel se actualiza solo cada 3 segundos (encima del mapa, a la derecha, pone «Al día» y la hora). Nada de lo que ves te obliga a nada: son señales para que decidas tú.

De arriba abajo (#252): el **temporizador**, plegado bajo el título; lo urgente, en dos columnas: **manos levantadas**, **atascados sin pedir ayuda**, **necesitan apoyo** y **van sobrados**; el **mapa**, a todo lo ancho; y debajo, plegados, **¿Cómo os ha ido?**, **Errores repetidos** (abierto al cargar), **Grupos de trabajo** y **Para mañana**. Cada bloque tiene un **«?»** al lado del título que dice qué es.

- **Mapa de la clase**: una fila por alumno, con su alumnito, y una celda por ejercicio. **Resuelto**, **Trabajando**, **Atascado** (3 intentos fallidos, o 5 minutos desde el primer intento, sin resolverlo) o **Sin empezar**. El número es cuántas veces ha pulsado «Comprobar». *Puedes* acercarte a quien lleva un rato atascado.
  - **Ordenar y filtrar** (encima del mapa): «Ordenar por» nombre, «Más atascados primero» o «Menos avance primero», y «Solo con algún atascado». Las filas no saltan solas mientras miras: si algo cambia, sale «N filas cambiarían de sitio» y tú pulsas «Reordenar».
  - **Por ejercicio**: pulsa la cabecera de una columna y verás «Lo que ha respondido la clase»: las últimas respuestas agrupadas por lo que imprimen, cuántos intentos de media necesitan y el diagnóstico más frecuente. En modo proyector no salen los nombres ni el código correcto.
- **Necesitan apoyo**: alumnos atascados en **2 o más** ejercicios. Uno atascado en un solo ejercicio sale como «Atascado» en el mapa, pero aún no aquí. **Van sobrados**: lo han resuelto todo en 2 intentos o menos por ejercicio. *Puedes* darles un reto extra.
- **Atascados sin pedir ayuda**: «Han fallado 3 veces el mismo ejercicio y no han escrito al Tutor en él». Aquí sí sale quien está atascado en un solo ejercicio, y no cuenta el tiempo: llevar 5 minutos sin resolverlo no basta. *Puedes* acercarte primero a estos: los demás, al menos, han preguntado.
- **Errores repetidos**: alumnos con el mismo error de fondo, según el Diagnosticador. Solo entra quien tiene un diagnóstico con una confianza del 60 % o más y no lo ha resuelto después. Ves quiénes son, su código y una frase que lo justifica. *Puedes* explicarlo a todos a la vez en lugar de uno por uno.
- **Explicaciones**: en cada grupo, «Proponer explicaciones» te da 2 o 3 formas de explicarlo (analogía, dibujo o ejemplo). Ninguna se usa hasta que pulsas «Elegir esta», y puedes editarla. Tras explicarlo, pulsa **«Lo he explicado»** y la tarjeta contará cuántos de los que estaban en el grupo lo resuelven después («2 de 5»). «Deshacer» quita la marca.
- **Grupos de trabajo** (plegado, debajo de «Errores repetidos»): **«Hacer grupos de trabajo»** reparte a la clase en grupos de 2 a 4 para trabajar juntos. Cada grupo junta a **alguien que ya ha resuelto un ejercicio** con compañeros **atascados en ese mismo error**, y quien no encaja va a un grupo al azar. Los nombres salen por orden alfabético, así que nadie es «el experto». La nota **«Solo para ti»** te dice quién lo ha resuelto y qué error tienen los demás: no se proyecta ni se copia. **«Rehacer»** hace otros grupos y **«Copiar»** copia la lista (con alias, si estás proyectando). No cambian solos mientras hablas. *Puedes* usarlos para que se expliquen entre ellos.
- **¿Cómo os ha ido?** (plegado, debajo del mapa; el título dice cuántos han contestado): cómo dicen tus alumnos que se sienten, con los Kodee de «Genial», «Bien», «Normal», «Perdido», «Frustrado» y «Cansado», y cuántos han elegido cada uno en las 2 últimas horas. **«Quién ha dicho qué»** despliega los nombres, primero quien está «Perdido» o «Frustrado», con su frase si la escribió. Es para saber **a quién acercarte**, no para puntuar: no hay medias ni comparaciones. En modo proyector solo se ve el resumen, sin nombres. En la ficha de cada alumno salen sus últimas respuestas.
- **Manos levantadas** (arriba del todo, a la izquierda): quién ha levantado la mano, por orden de llegada, con **«Bajar»** y **«Bajar todas»**. Las manos bajan solas a los 30 minutos. **«Sacar a alguien»** elige al azar **solo entre quienes tienen la mano levantada**, nunca entre toda la clase. Con ninguna, dice «Nadie ha levantado la mano.». En modo proyector, la lista no sale: solo el nombre elegido, en grande.
- **Temporizador** (plegado, bajo el título «Mapa de la clase»; en marcha, el título enseña el tiempo que queda): 1, 3, 5 o 10 minutos, u «Otro» (de 1 a 60). **Iniciar**, **Pausar**, **Seguir** y **Reiniciar**. En modo proyector, las cifras salen enormes. Al acabar, «¡Tiempo!» y Kodee saltando. El sonido es opcional («Sonido corto al acabar») y empieza apagado. Funciona solo en tu navegador.
- **Ficha del alumno**: pulsa un nombre y verás, por ejercicio, su estado, su última respuesta, su conversación con el Tutor y **cómo ha cambiado su diagnóstico**, y cómo dice que le ha ido. Se cierra con Esc.
- **Modo proyector**: el interruptor de arriba cambia los nombres por «Alumno 1», «Alumno 2»… en todo el panel. Úsalo antes de proyectar. Se recuerda en ese navegador.
- **Pizarra** (enlace **«Pizarra»** en la barra de arriba, o **«Explicarla en la pizarra»** en la explicación elegida): para dibujar mientras explicas, con ratón, dedo o lápiz. Tiene lápiz de 3 grosores, 5 colores, goma, **Deshacer** y **Rehacer** (Ctrl+Z y Ctrl+Y), **Borrar todo** (pide confirmación y también se puede deshacer) y **Descargar PNG**. Con **«Compartir con la clase»** activado, tus alumnos ven un aviso, «El profe está usando la pizarra», y la pueden abrir solo para mirar: se les actualiza en 2 s como mucho. Al desactivarlo, dejan de verla. Se guarda sola: sigue ahí si recargas o vuelves al panel. (#201)
- **Diario de clase** (en la pizarra, **«Al diario de las familias»**): manda la pizarra de hoy a las familias, con una frase de lo que habéis aprendido («¿Qué habéis aprendido hoy?», hasta 200 caracteres). **Todas las familias** la ven, con la fecha, y **no sale ningún nombre de alumno**. Desde ahí también puedes borrar una entrada. (#216)

## 3. Familias y tutorías

Las familias pueden ver **lo que ya ha entendido** su hijo o hija y escribirte en tu horario de tutorías. Los alumnos también pueden escribirte desde su pantalla («Escribe al profe»). Para las familias hay una guía aparte: `docs/guia-familias.md`.

- **Horario de tutorías** (enlace **«Tutorías»** en la barra de arriba): «Añadir tramo» con el día y las horas, y **«Guardar horario»**. Los alumnos y las familias **solo pueden escribirte dentro de esos tramos**. Fuera, ven el formulario cerrado y cuándo es la próxima tutoría. Sin ningún tramo, nadie puede escribirte.
- **Bandeja** (en la misma página): los mensajes de alumnos y familias, los **sin leer** primero. **«Contestar»** guarda tu respuesta y lo marca como leído, y **«Marcar como leído»** solo lo marca. El enlace «Tutorías» enseña cuántos tienes sin leer. Cada alumno o familia puede mandarte 5 mensajes por hora como mucho.
- **Enlace para la familia** (en la **ficha del alumno**, bloque «Familia»): **«Generar enlace para la familia»** crea un código de 10 letras y números, con su dirección y un QR. **Es la única vez que se ve el código**: imprímelo con **«Imprimir la hoja para la familia»** o apúntalo. **«Generar un enlace nuevo»** deja sin valor el anterior, y **«Revocar»** lo anula del todo: la familia ya no puede entrar, ni con el código ni desde el móvil donde ya había entrado.
- **Qué ve la familia**: lo que ha entendido en cada ejercicio resuelto, en qué está trabajando con una idea para casa, el diario de clase y sus mensajes contigo. **Nunca** ve el código del alumno, sus diagnósticos, las soluciones ni a otros alumnos, y no hay puntos, medias ni rankings.

## 4. Al terminar

- **Resumen de la clase** (enlace arriba en `/profesor`): cifras, errores del día con las explicaciones que marcaste, cómo le ha ido a cada alumno y el calentamiento aprobado. **«Imprimir o guardar como PDF»**, y **«Descargar CSV»** para una hoja de cálculo; con el modo proyector activo, te pregunta si la quieres «Con los nombres reales» (para la hoja del centro) o «Con los alias».
- **Para mañana** (plegado, al final del panel): «Proponer calentamiento» te sugiere un ejercicio para empezar la próxima clase, según el error más repetido, y explica por qué. Puedes añadirle tus notas y aprobarlo o descartarlo. Hace falta que **al menos 2 alumnos** compartan un error; si no, te lo dice.

## 5. Lo que hace la IA y lo que no

- **El Tutor nunca da la solución.** Contesta con preguntas y pistas que van de lo general a lo concreto, y solo sube de nivel si el alumno vuelve a fallar. Si su respuesta revela la solución, el programa la cambia por una pista escrita por nosotros. Si la IA no responde, también usa esas pistas.
- **El Diagnosticador propone, tú decides.** Elige entre los 6 errores típicos o «ninguno» (`other`). En nuestras pruebas acertó **31 de 32** casos claros, **7 de 7** ambiguos y **7 de 7** que no eran ningún error típico (`docs/eval-diagnosticador.md`, 2026-11-28). **Límite**: en los casos ambiguos se muestra **demasiado seguro** (confianza media de 0,98–0,99): no te avisa de que dudaba. Son casos escritos por el equipo, no alumnos reales. Antes de actuar, mira su código y la frase que lo justifica.
- La IA **propone** explicaciones y calentamientos; no se aplica nada que no elijas tú.

## 6. Privacidad

- **Qué se guarda**: el nombre que escribe cada alumno, sus intentos (código o predicción y la salida), sus mensajes con el Tutor, los diagnósticos, lo que tú eliges, tu horario de tutorías, los mensajes de alumnos y familias con tus respuestas, la pizarra, el diario de clase, cómo dice cada alumno que le ha ido y las manos levantadas. De los códigos de familia solo se guarda una huella (no el código). Todo va en un archivo de tu ordenador (`data/*.db`), no en la nube. Para borrarlo todo, borra ese archivo.
- **Las familias** solo ven lo de su hijo o hija, y solo mientras su código siga activo. Los mensajes de las tutorías, el ánimo y las manos **no se envían a OpenAI**: los lees tú. Los grupos de trabajo se hacen sin IA, con los diagnósticos que ya hay.
- **Qué se envía a OpenAI** para que funcione la IA: el ejercicio, el código o la predicción del alumno con su salida, lo que escribe al Tutor y los diagnósticos anteriores. Para las explicaciones, el código y la frase de algunos alumnos del grupo. **No se envían los nombres de los alumnos**, pero si un alumno escribe datos personales en el chat, sí saldrán.
- El modo proyector solo afecta a la pantalla: los nombres reales siguen guardados.
