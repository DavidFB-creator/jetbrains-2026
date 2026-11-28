# Esfuerzo de razonamiento del Diagnosticador: ¿`low` o `medium`?

- Fecha: 2026-11-28
- Modelo: `gpt-5.6-luna`
- Esfuerzo que usa la app ahora: `low`
- Casos: 46 por esfuerzo (claros de `lib/seed/attempts.json` y difíciles de `lib/seed/attempts-dificiles.json`)
- `minimal`: no se ha medido, porque el modelo no lo admite (la API rechaza `reasoning.effort: minimal`).

Generado con `npm run eval:comparar`. Cada esfuerzo diagnostica los mismos casos, igual que `npm run eval:diagnosticador`.

## Resultados

| | `low` | `medium` |
|---|---|---|
| Casos claros: acierto | 97 % (33/34) | 97 % (33/34) |
| Ambiguos: acierto | 80 % (4/5) | 100 % (5/5) |
| Ambiguos: confianza media | 0.94 | 0.94 |
| `other`: acierto (dice `other`) | 100 % (7/7) | 100 % (7/7) |
| `other`: fuera de los grupos | 7/7 | 7/7 |
| **Aciertos en total** | **44/46** | **45/46** |
| Latencia p50 | 1737 ms | 2467 ms |
| Latencia p95 | 2628 ms | 4748 ms |
| Casos de más de 8 s | 0/46 | 0/46 |
| Tiempo total (suma de las llamadas) | 90 s | 124 s |
| Tokens de salida por diagnóstico (media) | 90 | 174 |
| · de ellos, de razonamiento | 32 | 114 |

## Casos en los que no coinciden

| Ejercicio | Se acepta | `low` | `medium` |
|---|---|---|---|
| `contar-hasta-5` | `range_starts_at_one` o `off_by_one` | ✘ `range_includes_end` 0.78 | ✔ `off_by_one` 0.82 |

## Recomendación

**Nos quedamos en `low`.** Ningún otro esfuerzo mejora lo bastante cabiendo en los 8 s de «Comprobar».

- `medium`: 45/46 aciertos (+1 frente a `low`), p50 2467 ms y p95 4748 ms (con `low`: 1737 ms y 2628 ms), 0 de más de 8 s y confianza media en los ambiguos 0.94. Tarda un 42 % más (p50) y gasta 1.9 veces los tokens de salida. Cabe en los 8 s, pero **no mejora lo bastante**: haría falta +2 aciertos, o los mismos con la confianza en los ambiguos 0.1 más baja.
- Con todos los esfuerzos, la confianza media en los ambiguos sigue en 0.9 o más: subir el esfuerzo no corrige la sobreconfianza. Para eso hace falta otra cosa (por ejemplo, el umbral de 0.6 de los grupos o cambiar el prompt), no más razonamiento.

Criterio, fijado antes de la pasada completa: solo se cambia a un esfuerzo que **cabe** (no pasa de 8 s en más casos que `low`, su p95 queda por debajo y no falla más) y que **mejora claramente**: +2 aciertos, o los mismos con la confianza media en los ambiguos 0.1 más baja, porque la sobreconfianza es nuestro límite conocido.

## Cómo se midió

- Una pasada por esfuerzo, con 4 llamadas a la vez, como `eval:diagnosticador`.
- La latencia es la de cada llamada vista desde aquí, con la red incluida. Para medir la real, el límite sube a 30 s en la evaluación. En la app, lo que pasa de 8 s se pierde: el intento se guarda sin diagnóstico.
- Los tokens salen de `usage` de la API de Responses.
- Son pocos casos y una sola pasada: entre dos pasadas iguales pueden cambiar 1 o 2 casos. Por eso el criterio pide al menos 2 aciertos más.
