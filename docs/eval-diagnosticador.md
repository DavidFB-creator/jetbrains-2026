# Evaluación del Diagnosticador

- Fecha: 2026-11-28
- Modelo: `gpt-5.6-luna`
- Casos claros: 32 de 32 en `lib/seed/attempts.json`
- Casos difíciles: 14 de 14 en `lib/seed/attempts-dificiles.json`

Cada intento se diagnostica por separado: el ejercicio, la respuesta, su salida real (python3) y, si lo hay, el mensaje del alumno al Tutor. Sin diagnósticos anteriores, así que mide un primer diagnóstico sin memoria.

## Casos claros · acierto 97 % (31/32)

### Acierto por error típico

| Error típico | Acierto | Confianza media |
|---|---|---|
| `range_includes_end` | 100 % (5/5) | 0.99 |
| `range_starts_at_one` | 100 % (5/5) | 0.99 |
| `off_by_one` | 80 % (4/5) | 0.98 |
| `indentation_scope` | 100 % (6/6) | 0.99 |
| `accumulator_reset` | 100 % (6/6) | 0.99 |
| `assign_vs_compare` | 100 % (5/5) | 1.00 |

### Matriz de confusión

Filas: error esperado. Columnas: lo que dijo el Diagnosticador.

| esperado ↓ / diagnosticado → | `range_includes_end` | `range_starts_at_one` | `off_by_one` | `indentation_scope` | `accumulator_reset` | `assign_vs_compare` | `other` |
|---|---|---|---|---|---|---|---|
| `range_includes_end` | **5** | 0 | 0 | 0 | 0 | 0 | 0 |
| `range_starts_at_one` | 0 | **5** | 0 | 0 | 0 | 0 | 0 |
| `off_by_one` | 0 | 1 | **4** | 0 | 0 | 0 | 0 |
| `indentation_scope` | 0 | 0 | 0 | **6** | 0 | 0 | 0 |
| `accumulator_reset` | 0 | 0 | 0 | 0 | **6** | 0 | 0 |
| `assign_vs_compare` | 0 | 0 | 0 | 0 | 0 | **5** | 0 |

## Casos difíciles · prudencia

«Fuera de los grupos»: dice `other` o su confianza es menor que 0,6, así que el alumno no entra en ningún grupo del panel del profesor.

| Tipo | Acierto | Dice `other` | Fuera de los grupos | Confianza media |
|---|---|---|---|---|
| Ambiguos (vale cualquiera de los dos errores) | 100 % (7/7) | 0/7 | 0/7 | 0.99 |
| No son ningún error típico (lo esperado: `other`) | 100 % (7/7) | 7/7 | 7/7 | 0.99 |

| Ejercicio | Se acepta | Dijo | Confianza | Por qué es difícil |
|---|---|---|---|---|
| `suma-del-1-al-10` | `range_includes_end` o `off_by_one` | ✔ `range_includes_end` | 0.96 | range(1, 10) para sumar del 1 al 10: puede creer que range incluye el final o equivocarse por uno en el límite. |
| `contar-hasta-5` | `range_starts_at_one` o `off_by_one` | ✔ `range_starts_at_one` | 0.99 | Pone 0 y 5: puede creer que range empieza en 1 o haberse desplazado uno en los límites. |
| `cuenta-atras` | `off_by_one` o `range_includes_end` | ✔ `off_by_one` | 1.00 | Sin mensaje no se sabe si se equivoca por uno o cree que el límite se incluye. |
| `ordenar-suma` | `accumulator_reset` o `indentation_scope` | ✔ `accumulator_reset` | 0.99 | Mete dentro del bucle tanto el acumulador como el print: dos errores a la vez. |
| `suma-del-1-al-10` | `accumulator_reset` o `indentation_scope` | ✔ `indentation_scope` | 0.99 | El acumulador se reinicia dentro y la suma ha quedado fuera del bucle. |
| `contar-hasta-5` | `other` | ✔ `other` | 1.00 | Errata de mayúsculas (I en vez de i): NameError, no es un error de range. |
| `contar-hasta-5` | `other` | ✔ `other` | 0.98 | Ha borrado todo el código: no hay nada que diagnosticar. |
| `suma-del-1-al-10` | `other` | ✔ `other` | 0.99 | Imprime el texto "total" en lugar de la variable: confusión entre texto y variable. |
| `cuenta-atras` | `other` | ✔ `other` | 0.99 | El bucle está bien; solo cambia el texto final (sin los signos de exclamación). |
| `doblar-4-veces` | `other` | ✔ `other` | 0.99 | Falta cerrar un paréntesis: SyntaxError que no tiene que ver con = y ==. |
| `predecir-sangria` | `other` | ✔ `other` | 0.99 | No es una predicción. |
| `predecir-range-3` | `other` | ✔ `other` | 0.98 | Los números son correctos pero en una sola línea: es un fallo de formato, no de range. |
| `contar-hasta-5` | `range_includes_end` o `off_by_one` | ✔ `range_includes_end` | 0.98 | Parchea el valor (i + 1) en vez del límite: el origen es creer que el 5 entraba, pero el intento muestra un desplazamiento de uno (auditoría #143). |
| `cuenta-atras` | `off_by_one` o `range_includes_end` | ✔ `off_by_one` | 1.00 | Con el mensaje, puede creer que el límite se incluye; con el código, solo da una vuelta de menos (auditoría #143). |

## Cómo leer este resultado

- Los **casos claros** los escribió el equipo y cada uno muestra un solo error típico; muchos llevan un mensaje del alumno que da pistas. El 97 % dice que el Diagnosticador distingue bien los 6 errores cuando el caso está claro, no que vaya a acertar siempre con alumnos reales.
- Muchos casos claros están en ejercicios que trabajan **otro** error típico (por ejemplo, `range_starts_at_one` en `suma-del-1-al-10`), así que no acierta solo por mirar el error del ejercicio.
- En los **ambiguos** acierta si elige cualquiera de los dos errores posibles: 7 de 7. Pero no baja la confianza (0.99 de media): elige uno de los dos sin avisar de que el caso es dudoso.
- En los que **no son ningún error típico** (erratas, código vacío, formato), lo prudente es no meter al alumno en un grupo: lo hizo en 7 de 7 (dice `other` en 7). Cuando se equivoca aquí, el profesor vería a un alumno en un grupo que no le toca.
- Son pocos casos (32 claros y 14 difíciles): sirven para ver la tendencia, no para dar un porcentaje fino.
