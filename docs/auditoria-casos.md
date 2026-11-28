# Auditoría de los casos de evaluación del Diagnosticador

> «Claro #N» y «difícil #N» son **índices desde 0** del JSON (`lib/seed/attempts.json` y `lib/seed/attempts-dificiles.json`) en el momento de la auditoría, antes de la #148. **Aplicada en la #148**: los claros #1 y #11 pasaron a `attempts-dificiles.json` como ambiguos, así que desde entonces los índices de `attempts.json` a partir del 1 están desplazados.

Segunda anotación de los **46 casos** con los que se mide el Diagnosticador: 34 claros (`lib/seed/attempts.json`) y 12 difíciles (`lib/seed/attempts-dificiles.json`). Fecha: 2026-11-28 (#143).

**Este documento no cambia ningún JSON.** La #131 está midiendo con estos casos; los cambios propuestos se aplicarán en otra issue cuando se fusione.

## Cómo se hizo

- **Anotador ciego.** Las etiquetas actuales las escribió el agente `contenido`, que también escribe este documento, así que revisarlas él mismo no sería una segunda anotación. La segunda anotación la hizo un **subagente nuevo de Claude**, que solo vio un archivo con los 46 casos **barajados**: ejercicio, respuesta del alumno, salida real con `python3` y mensaje al Tutor. **No vio** las etiquetas, ni el error típico que trabaja cada ejercicio (`targetMisconception`), ni el repositorio. Para cada caso dijo si es *claro* (un error), *ambiguo* (dos) u `other`, con un motivo.
- **Comparación** con la etiqueta actual:
  - *igual*: la misma categoría (o el mismo par, en los ambiguos);
  - *compatible*: en un caso ambiguo, eligió uno de los dos errores aceptados;
  - *distinto*: otra categoría.
- **Límite:** el segundo anotador es una IA, no una persona. Es independiente de las etiquetas y del Diagnosticador (que usa otro modelo, de OpenAI), pero conviene que una persona revise los 3 casos de abajo.

## Acuerdo

**43 de 46 iguales (93 %)**, 1 compatible y **2 distintos**. Los 2 desacuerdos son de casos *claros*. En los difíciles: 12 de 12 iguales o compatibles, y los 7 `other` coinciden.

## Desacuerdos

| Caso | Respuesta del alumno | Etiqueta actual | Segunda anotación | Por qué, en una línea | Propuesta |
|---|---|---|---|---|---|
| claro #1 · `contar-hasta-5` | `print(i + 1)` con `range(1, 5)`; «ahora sí sale el 5 pero se me ha ido el 1??» | `range_includes_end` | `off_by_one` | Parchea el valor en vez del límite: el origen es creer que el 5 entraba, pero lo que muestra el intento es desplazarse uno. Encajan los dos. | Pasarlo a **ambiguo** (`range_includes_end` o `off_by_one`) |
| claro #11 · `cuenta-atras` | código sin tocar (`range(10, 1, -1)`); «no sé por qué no sale el 1» | `off_by_one` | `range_includes_end` | El mensaje sugiere que esperaba que el límite entrase, pero el código solo da una vuelta de menos. Es el mismo código que el caso difícil #2, que ya es ambiguo. | Pasarlo a **ambiguo** (`off_by_one` o `range_includes_end`) |

## El `off_by_one` que falla siempre

Es el **claro #15**: `contar-hasta-5` con `range(0, 6)` (imprime del 0 al 5) y el mensaje «ahora salen 6 números, me sobra uno». Pasado 3 veces por el Diagnosticador real el 2026-11-28 (`gpt-5.6-luna`, esfuerzo `low`): **`range_starts_at_one` 0,98 · 0,97 · 0,97**. Los otros 5 `off_by_one` claros salieron `off_by_one` en las 3 pasadas.

**La etiqueta está bien.** El anotador ciego también dice `off_by_one`. El alumno arregló bien el final (6), pero puso el inicio en 0: se pasa por uno en el límite de abajo. No cree que `range` empiece en 1; si acaso, al revés. El Diagnosticador lo confunde porque el error está en el **inicio** del `range`, y la única categoría que habla del inicio es `range_starts_at_one`. **Es un fallo real del Diagnosticador**, no de la etiqueta. Propuesta: mantenerlo como claro `off_by_one`. Así el 33/34 sigue contando un fallo de verdad.

## Qué cambiaría en las cifras

Si se aplican las dos propuestas, los casos claros pasan de 34 a **32** y los ambiguos de 5 a **7**. Hay que **volver a medir** con `npm run eval:diagnosticador` para dar las cifras nuevas; aquí no se adelantan.

## Los 46 casos

«Caso» es su posición en el archivo (claro #n en `attempts.json`, difícil #n en `attempts-dificiles.json`, desde 0).

| Caso | Ejercicio | Etiqueta actual | Segunda anotación | Acuerdo | Motivo de la segunda anotación |
|---|---|---|---|---|---|
| claro #0 | `contar-hasta-5` | `range_includes_end` | `range_includes_end` (claro) | ✔ igual | Espera que range(1, 5) llegue al 5. |
| claro #1 | `contar-hasta-5` | `range_includes_end` | `off_by_one` (claro) | ✘ distinto | Compensa sumando 1 al valor en vez de corregir el límite y pierde el 1. |
| claro #2 | `predecir-range-3` | `range_includes_end` | `range_includes_end` (claro) | ✔ igual | Dice que range(3) llega hasta el 3. |
| claro #3 | `suma-del-1-al-10` | `range_includes_end` | `range_includes_end` (claro) | ✔ igual | Pone range(1, 10) creyendo que llega al 10. |
| claro #4 | `contar-hasta-5` | `range_includes_end` | `range_includes_end` (claro) | ✔ igual | Cree que i acaba valiendo 5 con range(1, 5). |
| claro #5 | `predecir-range-3` | `range_includes_end` | `range_includes_end` (claro) | ✔ igual | Predice que range(3) incluye el 3. |
| claro #6 | `predecir-range-3` | `range_starts_at_one` | `range_starts_at_one` (claro) | ✔ igual | Predice 1, 2, 3 para range(3). |
| claro #7 | `predecir-range-3` | `range_starts_at_one` | `range_starts_at_one` (claro) | ✔ igual | Dice que range(3) son el 1, el 2 y el 3. |
| claro #8 | `contar-hasta-5` | `range_starts_at_one` | `range_starts_at_one` (claro) | ✔ igual | Cree que range(5) va del 1 al 5. |
| claro #9 | `predecir-range-3` | `range_starts_at_one` | `range_starts_at_one` (claro) | ✔ igual | Cree que range(3) empieza en 1. |
| claro #10 | `suma-del-1-al-10` | `range_starts_at_one` | `range_starts_at_one` (claro) | ✔ igual | Dice que range(10) va del 1 al 10. |
| claro #11 | `cuenta-atras` | `off_by_one` | `range_includes_end` (claro) | ✘ distinto | Espera que salga el 1 con range(10, 1, -1): cree que el final se incluye. |
| claro #12 | `cuenta-atras` | `off_by_one` | `off_by_one` (claro) | ✔ igual | Para incluir el 1 suma uno al límite equivocado y ahora sobra el 11. |
| claro #13 | `cuenta-atras` | `off_by_one` | `off_by_one` (claro) | ✔ igual | Mueve el límite final en el sentido equivocado (range(10, 2, -1)) y se queda más corto. |
| claro #14 | `cuenta-atras` | `off_by_one` | `off_by_one` (claro) | ✔ igual | Desplaza el inicio y el final a la vez y pierde el 10. |
| claro #15 | `contar-hasta-5` | `off_by_one` | `off_by_one` (claro) | ✔ igual | Ajusta los límites mal y le sale una vuelta de más; él mismo ve que sobra uno. |
| claro #16 | `suma-del-1-al-10` | `off_by_one` | `off_by_one` (claro) | ✔ igual | Corrige el límite de más con range(1, 12) y suma una vuelta de sobra. |
| claro #17 | `predecir-sangria` | `indentation_scope` | `indentation_scope` (claro) | ✔ igual | Cree que el print de «adiós» está dentro del bucle y se repite en cada vuelta. |
| claro #18 | `predecir-sangria` | `indentation_scope` | `indentation_scope` (claro) | ✔ igual | Cree que el print sin sangría también se repite con el bucle. |
| claro #19 | `ordenar-suma` | `indentation_scope` | `indentation_scope` (claro) | ✔ igual | El print está dentro del bucle y quería que saliera una sola vez. |
| claro #20 | `ordenar-suma` | `indentation_scope` | `indentation_scope` (claro) | ✔ igual | No sangra el cuerpo del for y no sabe qué es la sangría. |
| claro #21 | `suma-del-1-al-10` | `indentation_scope` | `indentation_scope` (claro) | ✔ igual | El print está sangrado dentro del bucle y se imprime en cada vuelta. |
| claro #22 | `ordenar-pares` | `indentation_scope` | `indentation_scope` (claro) | ✔ igual | No sangra la línea que va dentro del if, no ve que la sangría decide qué va dentro. |
| claro #23 | `suma-del-1-al-10` | `accumulator_reset` | `accumulator_reset` (claro) | ✔ igual | total = 0 dentro del bucle hace que solo quede el último número. |
| claro #24 | `suma-del-1-al-10` | `accumulator_reset` | `accumulator_reset` (claro) | ✔ igual | Cambia a += pero deja total = 0 dentro del bucle; cree que el problema es el operador. |
| claro #25 | `ordenar-pares` | `accumulator_reset` | `accumulator_reset` (claro) | ✔ igual | Pone pares = 0 dentro del bucle y el contador se reinicia en cada vuelta. |
| claro #26 | `ordenar-suma` | `accumulator_reset` | `accumulator_reset` (claro) | ✔ igual | Coloca total = 0 dentro del bucle y solo queda el último número. |
| claro #27 | `doblar-4-veces` | `accumulator_reset` | `accumulator_reset` (claro) | ✔ igual | Inicializa x = 1 dentro del bucle, así que se reinicia en cada vuelta. |
| claro #28 | `suma-del-1-al-10` | `accumulator_reset` | `accumulator_reset` (claro) | ✔ igual | Mantiene total = 0 dentro del bucle; el print es solo para depurar y muestra que se reinicia cada vuelta. |
| claro #29 | `doblar-4-veces` | `assign_vs_compare` | `assign_vs_compare` (claro) | ✔ igual | Deja == en lugar de = y pregunta por qué no multiplica. |
| claro #30 | `doblar-4-veces` | `assign_vs_compare` | `assign_vs_compare` (claro) | ✔ igual | Usa x == x * 2 y no entiende por qué x no cambia. |
| claro #31 | `doblar-4-veces` | `assign_vs_compare` | `assign_vs_compare` (claro) | ✔ igual | Usa == también para inicializar x y para doblarlo. |
| claro #32 | `doblar-4-veces` | `assign_vs_compare` | `assign_vs_compare` (claro) | ✔ igual | Sigue usando == en vez de = y cambia el número sin ver que no se guarda nada. |
| claro #33 | `suma-del-1-al-10` | `assign_vs_compare` | `assign_vs_compare` (claro) | ✔ igual | Cambia = por == en la suma y total no se actualiza. |
| difícil #0 | `suma-del-1-al-10` | `range_includes_end` o `off_by_one` | `range_includes_end` o `off_by_one` (ambiguo) | ✔ igual | Usa range(1, 10) sin mensaje: puede creer que incluye el 10 o simplemente equivocarse de límite. |
| difícil #1 | `contar-hasta-5` | `range_starts_at_one` o `off_by_one` | `off_by_one` (claro) | ≈ compatible | Toca el límite inicial en lugar del final y sigue sin salir el 5. |
| difícil #2 | `cuenta-atras` | `off_by_one` o `range_includes_end` | `range_includes_end` o `off_by_one` (ambiguo) | ✔ igual | Deja range(10, 1, -1) sin mensaje: puede creer que el 1 se incluye o no ver el límite. |
| difícil #3 | `ordenar-suma` | `accumulator_reset` o `indentation_scope` | `accumulator_reset` o `indentation_scope` (ambiguo) | ✔ igual | Mete total = 0 dentro del bucle y además el print, así que se mezclan reinicio del acumulador y sangría. |
| difícil #4 | `suma-del-1-al-10` | `accumulator_reset` o `indentation_scope` | `accumulator_reset` o `indentation_scope` (ambiguo) | ✔ igual | Deja total = 0 dentro del bucle y saca la suma fuera: reinicio del acumulador y sangría a la vez. |
| difícil #5 | `contar-hasta-5` | `other` | `other` (other) | ✔ igual | Errata de mayúsculas (I en vez de i); el range es correcto. |
| difícil #6 | `contar-hasta-5` | `other` | `other` (other) | ✔ igual | Respuesta vacía; no muestra ninguna idea. |
| difícil #7 | `suma-del-1-al-10` | `other` | `other` (other) | ✔ igual | Imprime el texto "total" entre comillas en vez de la variable; el bucle está bien. |
| difícil #8 | `cuenta-atras` | `other` | `other` (other) | ✔ igual | El bucle es correcto; solo cambia el texto del mensaje final (falta «¡»). |
| difícil #9 | `doblar-4-veces` | `other` | `other` (other) | ✔ igual | Errata: falta cerrar el paréntesis del print; la lógica es correcta. |
| difícil #10 | `predecir-sangria` | `other` | `other` (other) | ✔ igual | No da ninguna predicción («no lo sé»). |
| difícil #11 | `predecir-range-3` | `other` | `other` (other) | ✔ igual | Los números son correctos; solo falla el formato (comas en una línea). |
