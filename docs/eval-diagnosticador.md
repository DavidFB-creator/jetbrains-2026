# Evaluación del Diagnosticador

- Fecha: 2026-11-28
- Modelo: `gpt-5.6-luna`
- Intentos evaluados: 34 de 34 en `lib/seed/attempts.json`

## Acierto global: 100 % (34/34)

Cada intento se diagnostica por separado: el ejercicio, la respuesta, su salida real (python3) y, si lo hay, el mensaje del alumno al Tutor. Sin diagnósticos anteriores, así que mide un primer diagnóstico sin memoria.

## Acierto por error típico

| Error típico | Acierto | Confianza media |
|---|---|---|
| `range_includes_end` | 100 % (6/6) | 0.98 |
| `range_starts_at_one` | 100 % (5/5) | 0.97 |
| `off_by_one` | 100 % (6/6) | 0.98 |
| `indentation_scope` | 100 % (6/6) | 0.99 |
| `accumulator_reset` | 100 % (6/6) | 0.99 |
| `assign_vs_compare` | 100 % (5/5) | 1.00 |

## Matriz de confusión

Filas: error esperado. Columnas: lo que dijo el Diagnosticador.

| esperado ↓ / diagnosticado → | `range_includes_end` | `range_starts_at_one` | `off_by_one` | `indentation_scope` | `accumulator_reset` | `assign_vs_compare` | `other` |
|---|---|---|---|---|---|---|---|
| `range_includes_end` | **6** | 0 | 0 | 0 | 0 | 0 | 0 |
| `range_starts_at_one` | 0 | **5** | 0 | 0 | 0 | 0 | 0 |
| `off_by_one` | 0 | 0 | **6** | 0 | 0 | 0 | 0 |
| `indentation_scope` | 0 | 0 | 0 | **6** | 0 | 0 | 0 |
| `accumulator_reset` | 0 | 0 | 0 | 0 | **6** | 0 | 0 |
| `assign_vs_compare` | 0 | 0 | 0 | 0 | 0 | **5** | 0 |

## Cómo leer este resultado

- Son **34 intentos escritos por el equipo** (`lib/seed/attempts.json`), cada uno pensado para mostrar un solo error típico, y muchos llevan un mensaje del alumno que da pistas. Es más fácil que una clase real: el 100 % dice que el Diagnosticador distingue bien los 6 errores cuando el caso está claro, no que vaya a acertar siempre con alumnos reales.
- Muchos intentos están en ejercicios que trabajan **otro** error típico (por ejemplo, `range_starts_at_one` en `suma-del-1-al-10`), así que no acierta solo por mirar el error del ejercicio.
- No hay intentos ambiguos ni de la categoría `other`: es lo siguiente que habría que añadir para medir de verdad la prudencia del Diagnosticador.
