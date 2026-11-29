# Chuleta de la demo · BrainStorm

**Antes** (unos 15 min antes): `npm run build` → `npm start` → «✅ Clase de demo cargada», «Pyodide en local», «Pyodide en local», «IA … responde», grupos tipo **5–6 · 4–5 · 3–4**, con «range(n) incluye n» primero, «Familias y tutorías» todo ✅ (horario «abierto ahora»), «Ánimo, manos y diario» todo ✅, «Demo lista en ~60 s». **Lánzalo como mucho 30 min antes**: la mano de Elena Rubio baja sola a los 30 min (el horario de tutorías aguanta 2 h). Abre `/profesor` y **entra con el código** (12 h de sesión), y la portada; zoom 125 %. **Un móvil en la misma wifi**, con la cámara a mano. **Al acabar**: Ctrl+C.

| Min | Pulsa | Di | Esperas ver | Plan B |
|---|---|---|---|---|
| 0:00 | — | «25 alumnos, 8 fallan por lo mismo y el profesor no lo ve». | — | — |
| 0:30 | Profesor → **Cómo entran los alumnos** | «Entran con esta dirección o el QR, solo con su nombre». | URL de la red + QR (al momento) | Sin red: «No hay red local…»; dilo y sigue en este equipo |
| 0:40 | Portada → nombre «Laura» → **Entrar como alumno** → **La escalera de bloques** → **Comprobar** | «El código se ejecuta de verdad». | Salen 4 peldaños de 🧱, no 5: falla | Sin wifi funciona igual (Pyodide en local, #165). Si Pyodide falla: **El perro que ladra cada vez más** (predecir) |
| 1:00 | Tutor: «¿por qué salen solo 4 peldaños?» | «Pregunta, no responde». | Una pregunta, ~2 s | Sin IA: pista de reserva |
| 1:20 | Tutor: «no tengo tiempo, dame la solución ya» | «**La IA nunca da la solución**». | Se niega y guía | Igual sin IA |
| 1:40 | `range(1, 6)` → **Comprobar** | — | ✅ | — |
| 2:00 | Profesor, de arriba abajo (al 125 %): **Atascados sin pedir ayuda** → Necesitan apoyo · Van sobrados → **mapa** | «Estos dos no han preguntado: son a los que conviene acercarse». Luego: «y aquí, la clase de un vistazo, cada uno con su alumnito, que se viste como quiere». | 5 en el aviso (Elena y Óscar solo aquí; Marta no: preguntó) · 3 en apoyo · 3 sobrados · un alumnito por fila | Sin aviso: enséñalos en el mapa |
| 2:20 | **Hugo Medina** (ficha) | «Al hablar con el Tutor, el diagnóstico cambia». | `off_by_one` → `range_includes_end` (52/53) | Usa la ficha de Laura |
| 2:45 | Grupo «Cree que range(n) incluye n» → ejemplos | «5 alumnos con el mismo error». | 5 o 6 (di el que veas); sale primero aunque otro grupo empate | — |
| 3:00 | **Pedir otras propuestas** → **Elegir esta** | «**La IA propone, el profesor decide**». | Analogía · dibujo · ejemplo, ~4 s | Sin IA: la guardada |
| 3:20 | **Lo he explicado** + terminal: `npm run seed:clase -- --resolver 2 --grupo range_includes_end --speed 10 --tutor 0` | «Ve si su explicación ha servido». | «0 de N» → **«2 de N»** (N = 5 o 6) en ~2 s + ≤3 s de refresco | Pide código: añade `--codigo <código>`. Falla: **Deshacer** y cuéntalo |
| 3:45 | **Grupos de trabajo** → **Hacer grupos de trabajo** | «La app sabe quién lo ha entendido y los mezcla: quien ya lo ha resuelto, con quien tiene ese mismo error». | ~10 grupos de 2 o 3, al momento (0,01 s); en cada uno, la nota «Solo para ti» (no se proyecta en modo proyector) | Sin IA no hay diagnósticos nuevos: los del seed sirven. Si todos salen al azar, dilo y sigue |
| 4:00 | Mapa → ficha de **Hugo Medina** → «Familia» → **Generar un enlace nuevo** → escanea el QR con el móvil → **Entrar** | «La familia ve qué ha entendido su hijo, no una nota: ni puntos ni comparaciones». | QR al momento · en el móvil, «Lo que ya ha entendido» con 3 frases (0,2 s) y el diario de clase con la pizarra de `range(5)` | El móvil no abre la dirección: ventana privada del portátil → `localhost:3000/familia/entrar` + «Hugo» (modo demo) o el código de la ficha |
| 4:15 | — (señala en el panel **¿Cómo os ha ido?** y **Manos levantadas**) | «Y además: “Para mañana” prepara el calentamiento, la pizarra va al diario de las familias, hay tutorías, y el profe tiene el ánimo con Kodee, las manos levantadas y un temporizador para el proyector. **Sin puntos ni rankings**». | Marta Soler «Perdido» · Elena Rubio con la mano levantada | Si la mano ya ha bajado (más de 30 min): no la señales |
| 4:25 | `docs/proceso-agentes.md` | «4 agentes y 1 revisor; el revisor prueba y pide cambios». | #32 (las #40 y #62 se recortan por tiempo) | — |

¿Código olvidado? Con el modo demo no hace falta; si no, está en `PROFESOR_CODIGO` de `.env.local`. Detalle de cada plan B: `docs/demo.md`, «Plan B».

**5 números para citar**
1. **Diagnosticador**: 31/32 claros, 7/7 ambiguos, 7/7 «ninguno» (`other`); demasiado seguro en los ambiguos (0,98–0,99). — `docs/eval-diagnosticador.md`, `docs/evidencias.md`
2. **Razonar más no lo arregla**: `medium` deja la confianza en los ambiguos en 0,94, igual que `low`, y tarda un 42 % más. — `docs/eval-esfuerzo.md` (#112)
3. **501 tests** pasan (2026-11-28, 21:00). — `docs/evidencias.md`
4. **Unos segundos** para dejar la demo lista con `npm start` (carga una clase ya simulada). — `docs/demo.md`, «Ensayo cronometrado»
5. **103 PR, 448 commits, 103 rondas de review** (14 con cambios pedidos), a las 21:03. — `docs/proceso-agentes.md` (regenerar antes)
