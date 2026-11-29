# Carga: muchos alumnos pulsan «Comprobar» a la vez

> **Nota (#260):** estas mediciones se hicieron con los ejercicios anteriores (la cuenta del 1 al 5, la cuenta atrás del cohete, la hucha…). Desde la #260 los 8 ejercicios tienen otro programa, con los mismos errores típicos. La carga no se ha vuelto a medir: cada intento es una llamada al Diagnosticador, igual que antes.

- Fecha: 2026-11-28
- Modelo: `gpt-5.6-luna` · esfuerzo `low`
- Servidor: `next start` (build de producción) en http://localhost:3088, con su propia base de datos

Generado con `npm run carga`. En cada ronda se crean N alumnos y, **todos a la vez**, cada uno manda un intento fallido de «Contar hasta 5» (`POST /api/intento`, que espera al Diagnosticador, con un límite de 8 s). Después, también a la vez, cada uno escribe al Tutor (`POST /api/tutor`). Las latencias son las que ve el navegador.

## Resultados

| Alumnos a la vez | «Comprobar»: p50 · p95 · máx | > 8 s | Sin diagnóstico | Tutor: p50 · p95 · máx | > 8 s |
|---|---|---|---|---|---|
| 10 | 2134 ms · 3438 ms · 3438 ms | 0 | 0 de 10 | 1993 ms · 2377 ms · 2377 ms | 0 |
| 25 | 2153 ms · 2371 ms · 2612 ms | 0 | 0 de 25 | 2377 ms · 2699 ms · 3558 ms | 0 |
| 40 | 2518 ms · 2633 ms · 2885 ms | 0 | 0 de 40 | 2826 ms · 3023 ms · 3761 ms | 0 |

## Errores

Del cliente: respuestas 5xx o peticiones sin respuesta. Del servidor (de su log): una línea por cada llamada fallida del Diagnosticador o del Tutor, y por cada ruta que respondió 500.

| Alumnos | Dónde | 429 | `SQLITE_BUSY` | timeout | 5xx | otros |
|---|---|---|---|---|---|---|
| 10 | Cliente: «Comprobar» | 0 | 0 | 0 | 0 | 0 |
| 10 | Cliente: Tutor | 0 | 0 | 0 | 0 | 0 |
| 10 | Servidor: Diagnosticador | 0 | 0 | 0 | 0 | 0 |
| 10 | Servidor: Tutor | 0 | 0 | 0 | 0 | 0 |
| 10 | Servidor: rutas (500) | 0 | 0 | 0 | 0 | 0 |
| 25 | Cliente: «Comprobar» | 0 | 0 | 0 | 0 | 0 |
| 25 | Cliente: Tutor | 0 | 0 | 0 | 0 | 0 |
| 25 | Servidor: Diagnosticador | 0 | 0 | 0 | 0 | 0 |
| 25 | Servidor: Tutor | 0 | 0 | 0 | 0 | 0 |
| 25 | Servidor: rutas (500) | 0 | 0 | 0 | 0 | 0 |
| 40 | Cliente: «Comprobar» | 0 | 0 | 0 | 0 | 0 |
| 40 | Cliente: Tutor | 0 | 0 | 0 | 0 | 0 |
| 40 | Servidor: Diagnosticador | 0 | 0 | 0 | 0 | 0 |
| 40 | Servidor: Tutor | 0 | 0 | 0 | 0 | 0 |
| 40 | Servidor: rutas (500) | 0 | 0 | 0 | 0 | 0 |

## Conclusiones

- **No ha fallado nada**: ni 429, ni `SQLITE_BUSY`, ni timeouts, ni 5xx. No hace falta ningún arreglo para estos tamaños de clase.

Errores en total por ronda: 10 alumnos → 0 · 25 alumnos → 0 · 40 alumnos → 0.

## Cómo se midió

- Con un servidor de medida aparte, con su propia base de datos y su log: `DATABASE_URL=file:data/carga.db npx next start -p 3088 > data/carga-server.log 2>&1`. Después, `npm run carga -- --url http://localhost:3088 --alumnos 10,25,40 --log data/carga-server.log --informe`.
- Las rondas van una detrás de otra y, dentro de cada ronda, todos a la vez. La IA es la real: unas 225 llamadas a OpenAI (por alumno, su diagnóstico, el Tutor y el rediagnóstico que lanza el Tutor).
- Servidor y alumnos en el mismo equipo y un solo proceso de Node: no mide la wifi de un aula, solo la IA y la base de datos.
