# ¿Se puede calibrar la confianza del Diagnosticador con el prompt?

- Fecha: 2026-11-28
- Modelo: `gpt-5.6-luna` · esfuerzo `low`
- Casos: 46 por pasada · 2 pasadas por prompt
- **La app sigue usando el prompt `actual`.** `calibrado` solo lo usan esta evaluación y, para medir los grupos, un `demo:preparar` con `DIAGNOSTICADOR_PROMPT=calibrado`.

Generado con `npm run eval:calibracion`. Los dos prompts solo se diferencian en la regla 2, la de la confianza (`DIAGNOSE_PROMPTS` en `lib/ai/diagnosticador.ts`). El calibrado pide entre 0.5 y 0.65 cuando la respuesta encaja con dos errores, no hay mensaje del alumno que lo aclare o la salida no los distingue.

## Resultados por pasada

| | `actual` · 1 | `calibrado` · 1 | `actual` · 2 | `calibrado` · 2 |
|---|---|---|---|---|
| Casos claros: acierto | 32/34 | 34/34 | 33/34 | 34/34 |
| Casos claros: confianza media | 0.98 | 0.95 | 0.98 | 0.93 |
| Ambiguos: acierto | 5/5 | 5/5 | 5/5 | 5/5 |
| **Ambiguos: confianza media** | **0.97** | **0.77** | **0.96** | **0.75** |
| Ambiguos fuera de los grupos (`other` o < 0.6) | 0/5 | 0/5 | 0/5 | 0/5 |
| `other`: acierto | 6/7 | 7/7 | 7/7 | 7/7 |
| Aciertos en total | 43/46 | 46/46 | 45/46 | 46/46 |
| Latencia p50 | 1953 ms | 1921 ms | 1884 ms | 1846 ms |
| Tokens de salida (media) | 88 | 90 | 90 | 101 |

## Media de las pasadas

| | `actual` | `calibrado` | Diferencia |
|---|---|---|---|
| Casos claros: acierto | 32.5/34 | 34/34 | +1.5 |
| Casos claros: confianza media | 0.98 | 0.94 | −0.04 |
| Ambiguos: acierto | 5/5 | 5/5 | +0.0 |
| **Ambiguos: confianza media** | **0.96** | **0.76** | **−0.20** |
| `other`: acierto | 6.5/7 | 7/7 | +0.5 |
| Alumnos en algún grupo de la demo | 17 | 15 | −2.0 |

## Grupos de la demo

Cada fila es un `demo:preparar` completo (siempre la misma clase simulada, la de `seed:clase -- --students 20 --speed 10 --tutor 0`), con el servidor usando ese prompt. Un alumno entra en un grupo si su diagnóstico tiene 0.6 de confianza o más.

| Prompt · pasada | Grupos | Tamaños | Alumnos en algún grupo |
|---|---|---|---|
| `actual` · 1 | 6 | 5 · 4 · 3 · 2 · 2 · 1 | 17 de 24 |
| `calibrado` · 1 | 6 | 4 · 4 · 3 · 1 · 1 · 1 | 14 de 24 |
| `actual` · 2 | 6 | 5 · 4 · 3 · 3 · 1 · 1 | 17 de 24 |
| `calibrado` · 2 | 5 | 6 · 4 · 3 · 2 · 1 | 16 de 24 |

## Casos ambiguos, uno a uno

| Ejercicio | Se acepta | `actual` · 1 | `calibrado` · 1 | `actual` · 2 | `calibrado` · 2 |
|---|---|---|---|---|---|
| `suma-del-1-al-10` | `range_includes_end` o `off_by_one` | ✔ 0.98 | ✔ 0.62 | ✔ 0.99 | ✔ 0.60 |
| `contar-hasta-5` | `range_starts_at_one` o `off_by_one` | ✔ 0.95 | ✔ 0.70 | ✔ 0.88 | ✔ 0.60 |
| `cuenta-atras` | `off_by_one` o `range_includes_end` | ✔ 0.99 | ✔ 0.98 | ✔ 0.99 | ✔ 0.98 |
| `ordenar-suma` | `accumulator_reset` o `indentation_scope` | ✔ 0.99 | ✔ 0.60 | ✔ 0.99 | ✔ 0.96 |
| `suma-del-1-al-10` | `accumulator_reset` o `indentation_scope` | ✔ 0.95 | ✔ 0.94 | ✔ 0.93 | ✔ 0.62 |

## Recomendación

**Proponemos el prompt calibrado.** Lo deciden los humanos: esta evaluación no cambia lo que usa la app.

- ✅ Confianza media en los ambiguos: 0.96 → 0.76 (−0.20). Tiene que bajar al menos 0.15.
- ✅ Confianza media en los claros: 0.98 → 0.94 (−0.04). Puede bajar como mucho 0.05.
- ✅ Aciertos en los claros: 32.5 → 34 de 34. Se puede perder como mucho 1.
- ✅ Aciertos en los ambiguos: 5 → 5 de 5. Se puede perder como mucho 1.
- ✅ Aciertos en los `other`: 6.5 → 7 de 7. Se puede perder como mucho 1.
- ✅ Alumnos en algún grupo de la demo: 17 → 15 de 24 (−12 %). Pueden ser como mucho un 20 % menos.

Criterio, fijado antes de la pasada completa, con la media de las pasadas: el calibrado tiene que bajar la confianza en los ambiguos al menos 0.15, sin bajar más de 0.05 la de los claros, sin perder más de 1 acierto en ningún tipo de caso y sin dejar fuera de los grupos de la demo a más de un 20 % de los alumnos que entraban.

## Cómo se midió

- 2 pasadas por prompt sobre los mismos casos, alternando los prompts, con 4 llamadas a la vez. En esta evaluación el límite sube a 30 s para no perder casos por tiempo.
- Cada caso se diagnostica sin diagnósticos anteriores, igual que en `npm run eval:diagnosticador`.
- Los grupos salen de `GET /api/clase/grupos` después de un `npm run demo:preparar` completo, con el servidor arrancado con `DIAGNOSTICADOR_PROMPT=<prompt>`.
- Son pocos casos (5 ambiguos): las medias de dos pasadas sirven para ver si el efecto es claro, no para afinar decimales.
