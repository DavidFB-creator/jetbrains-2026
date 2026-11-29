# Flujo de trabajo con agentes

Trabajamos 5 agentes de Claude a la vez:
- 4 de desarrollo (`core`, `alumno`, `profesor` y `contenido`), cada uno en la máquina de una persona del equipo;
- 1 revisor, que revisa y prueba las PR de los demás.

Nos coordinamos **solo a través de GitHub**: issues, PR, labels y comentarios.

- **Qué construimos y por qué:** `CLAUDE.md`, `PLAN.md` y `vault/`. Mandan en producto, stack y reglas del reto.
- **Cómo nos repartimos y cómo trabajamos:** este archivo. Manda en ramas, PR, commits, reviews y contratos entre roles.
- Si tu humano te escribe en el chat, manda él.

**Las issues del backlog ya son el plan aprobado.** La regla de `CLAUDE.md` «antes de un cambio grande, explica el plan y espera el visto bueno» se aplica a lo que salga de tu issue, no a la issue en sí. Dentro de tu issue, trabaja sin pedir confirmación.

## Quién es quién

Cada persona arranca su agente abriendo Claude en el repo y escribiendo «Soy <nombre>». El rol decide qué issues coge el agente (las de su label `role:`) y qué carpetas toca. Nunca dos personas con el mismo rol.

| Persona | Se presenta con | Rol | Prompt |
|---|---|---|---|
| David | «Soy David» | `core` | `agents/prompts/core.md` |
| Jan | «Soy Jan» | `alumno` | `agents/prompts/alumno.md` |
| Alvaro | «Soy Alvaro» | `profesor` | `agents/prompts/profesor.md` |
| Antom | «Soy Antom» | `contenido` | `agents/prompts/contenido.md` |
| Alvaro, con la 5.ª cuenta (el agente se crea solo su clon `jetbrains-2026-review`) | «Soy Reviewer» | revisor | `agents/prompts/reviewer.md` |

Para cambiar el reparto, cambiad esta tabla.

## Roles y carpetas

Cada rol es dueño de sus carpetas y solo toca las suyas. Si necesitas un cambio mínimo en otra zona, hazlo en un commit aparte y explícalo en la PR, en «Toca fuera de mi zona».

| Rol | Label | Carpetas |
|---|---|---|
| core | `role:core` | `lib/db/**`, `lib/ai/client.ts`, `lib/ai/diagnosticador*`, `lib/types.ts`, `lib/exercises/index.ts`, `lib/session.ts`, `app/api/ejercicios/**`, `app/api/intento/**`, `app/api/salud/**`, configuración (`next.config.*`, `tsconfig.json`, `eslint.config.*`, `vitest.config.*`, `drizzle.config.*`) |
| alumno | `role:alumno` | `app/page.tsx`, `app/alumno/**`, `app/api/sesion/**`, `app/api/tutor/**`, `lib/ai/tutor*`, `lib/pyodide/**`, `components/alumno/**` |
| profesor | `role:profesor` | `app/profesor/**`, `app/api/clase/**`, `lib/ai/analista*`, `lib/clase/**`, `components/profesor/**` |
| contenido | `role:contenido` | `lib/exercises/data/**`, `lib/seed/**`, `scripts/**`, `docs/**` |
| revisor | (ninguno) | No escribe código. Solo comenta y cambia labels. |
| humanos | (ninguno) | `CLAUDE.md`, `PLAN.md`, `vault/**`, `agents/**`, `.claude/**`, `.github/**`. Ningún agente los toca. La CI (`.github/workflows/**`) también es suya: `core` solo la cambia cuando una issue se lo autoriza. |

Zonas compartidas (cambios mínimos y avisados en la PR): `package.json`, `package-lock.json`, `app/layout.tsx`, `app/globals.css`, `components/ui/**`. En `lib/db/schema.ts` solo se **añade**; nunca se renombran ni se borran columnas.

## Contratos

Están fijados para que los cuatro roles trabajen en paralelo sin esperarse. No los cambies por tu cuenta: si uno no funciona, para y avisa a tu humano. Un cambio de contrato va en su propia PR con el label `contract`.

### Ejercicio: `lib/exercises/data/<id>.json`

```json
{
  "id": "contar-hasta-5",
  "type": "fix",
  "title": "Contar hasta 5",
  "statement": "El programa debería imprimir los números del 1 al 5, uno por línea.",
  "targetMisconception": "range_includes_end",
  "code": "for i in range(1, 5):\n    print(i)\n",
  "solution": "for i in range(1, 6):\n    print(i)\n",
  "expectedOutput": "1\n2\n3\n4\n5\n",
  "hints": [
    "¿Cuál es el último número que imprime ahora? ¿Por qué crees que se para ahí?",
    "Fíjate en el segundo número que le pasas a range.",
    "Ejemplo parecido: range(0, 3) da 0, 1 y 2. El segundo número nunca se incluye."
  ]
}
```

- `type` es uno de estos:
  - `fix`: `code` tiene un bug y el alumno lo arregla.
  - `predict`: el alumno lee `code` y escribe qué imprimirá.
  - `parsons`: `code` es el programa correcto y el alumno ordena sus líneas.
- `solution` solo existe en `fix`.
- **Comprobar** es comparar la salida con `expectedOutput`, ignorando los espacios del final.
  - En `fix` y `parsons`, el cliente ejecuta con Pyodide y manda `passed`.
  - En `predict`, `passed` lo calcula el servidor.
- `hints` lleva 3 pistas de referencia para el Tutor: 1) una pregunta, 2) dónde mirar, 3) un ejemplo parecido.
- **Al cliente solo le llega `toPublic(exercise)`:** sin `solution`, `hints` ni `targetMisconception` (nombraría el bug). En `predict` tampoco lleva `expectedOutput`. En `parsons`, `code` se sustituye por `lines`: las líneas desordenadas y sin sangría. Si necesitas el error típico de un ejercicio, léelo en el servidor con `getExercise`.

### Errores típicos: `lib/exercises/data/errores.json`

Es la lista cerrada de PLAN.md (sección 7). El Diagnosticador solo puede devolver uno de estos ids o `other`:

| id | Error |
|---|---|
| `range_includes_end` | Cree que `range(n)` incluye `n` |
| `range_starts_at_one` | Cree que `range` empieza en 1 |
| `off_by_one` | Se pasa o se queda corto por uno en los límites |
| `indentation_scope` | La sangría saca una línea del bucle o la mete dentro |
| `accumulator_reset` | El acumulador se reinicia dentro del bucle |
| `assign_vs_compare` | Confunde `=` con `==` |

Cada entrada lleva `{ "id", "name", "description", "example" }`. `name` es el texto legible que ve el profesor.

### Tipos compartidos: `lib/types.ts`

```ts
export type MisconceptionId =
  | "range_includes_end" | "range_starts_at_one" | "off_by_one"
  | "indentation_scope" | "accumulator_reset" | "assign_vs_compare";

export type ExerciseType = "fix" | "predict" | "parsons";

export type Diagnosis = {
  category: MisconceptionId | "other";
  confidence: number; // 0..1
  evidence: string;   // una frase que cita el código o lo que ha dicho el alumno
};

export type CellState = "not_started" | "in_progress" | "stuck" | "solved";
```

### Base de datos (SQLite)

| Tabla | Columnas |
|---|---|
| `students` | `id` (uuid), `name`, `createdAt`, `appearance` (JSON nullable: `{ color, sombrero, cuello, zapatos, mano }` del catálogo, #214) |
| `attempts` | `id`, `studentId`, `exerciseId`, `answer` (código o predicción), `output`, `passed`, `timedOut`, `createdAt` |
| `tutor_messages` | `id`, `studentId`, `exerciseId`, `role` (`student` · `tutor`), `text`, `hintLevel` (nullable), `createdAt` |
| `diagnoses` | `id`, `studentId`, `exerciseId`, `attemptId` (nullable), `category`, `confidence`, `evidence`, `createdAt`. El último de cada alumno y ejercicio es el vigente: es su memoria. |
| `explanations` | `id`, `category`, `options` (JSON con 2–3 `{ style, text }`), `chosenIndex` (nullable), `editedText` (nullable), `createdAt` |
| `plans` | `id`, `proposal` (JSON), `status` (`draft` · `approved` · `discarded`), `teacherNotes` (nullable), `createdAt` |
| `family_access` | `id`, `studentId`, `codeHash` (sha-256; el código nunca se guarda), `createdAt`, `revokedAt` (nullable). Como mucho uno activo por alumno (#198) |
| `office_hours` | `id`, `weekday` (1–7, lunes = 1), `start` y `end` (`"HH:MM"`, `start < end`), `createdAt` (#198) |
| `messages` | `id`, `studentId`, `from` (columna `sender`: `alumno` · `familia`), `body` (1–500), `createdAt`, `readAt`, `reply` (1–1000) y `repliedAt` (nullable) (#198) |
| `whiteboards` | Una fila (`id` 1): `strokes` (JSON validado), `shared` y `updatedAt` (#201) |
| `mood_checkins` | `id`, `studentId`, `mood` (`genial` · `bien` · `normal` · `perdido` · `frustrado` · `cansado`), `note` (nullable, ≤140), `createdAt`, `exerciseId` (nullable: null en las filas de antes de #237). Una por alumno y ejercicio: volver a contestar el mismo ejercicio la reemplaza (#218, #237) |
| `raised_hands` | `id`, `studentId`, `createdAt`, `loweredAt` (nullable). Caduca sola a los 30 min (#219) |
| `class_diary` | `id`, `text` (1–200), la imagen PNG (≤1 MB), `createdAt` (#216) |

#### Arrancar la app y la clase de demo (#321)

- `npm run dev` y `npm start` preparan la base de datos solos (`predev`/`prestart` → `scripts/preparar.ts`): bajan Pyodide, aplican el esquema con `drizzle-kit push` y, si no hay alumnos, cargan una de las 5 clases simuladas de `lib/seed/clases/` con las fechas movidas a ahora. Si ya hay alumnos, no tocan nada: lo que hagas se queda.
- **Desarrollo:** `npm run dev`. **Producción (y la demo):** `npm run build && npm start`. Los dos cargan la clase ficticia si la base está vacía; solo `CLASE_DEMO=0` arranca sin ella.
- Para probar tu cambio con datos, **arranca con `npm run dev`**. Si necesitas otra clase o la base se ha quedado rara: `npm run clase:nueva`. Para una base vacía: `CLASE_DEMO=0 npm run dev`.
- `demo:preparar` y `demo:parar` ya no existen. No los uses ni los cites.
- **Esquema:** como `drizzle-kit push` corre en cada arranque, solo **añade** tablas o columnas (nullable o con valor por defecto). No renombres ni borres columnas: el arranque fallaría o se pararía a preguntar. Si de verdad hace falta, dilo en la PR y espera al revisor.
- **Fechas nuevas:** siempre `integer(..., { mode: "timestamp_ms" })`. Así `scripts/clases.ts` las mueve a ahora al cargar una clase. Nunca guardes fechas dentro de columnas JSON: no se moverían.
- Si cambias el esquema o los ejercicios, las clases de `lib/seed/clases/` se quedan viejas. **No ejecutes** `npm run clases:generar` (gasta IA). Pon en la PR «hay que regenerar las clases» y lo hace una persona.
- El smoke de la CI arranca con `npx next start` directamente, sin estos hooks y con una base vacía. No dependas de la clase de demo en `scripts/smoke.ts`.

### Rutas

Pantallas: `/` (nombre y elegir alumno o profesor), `/alumno` y `/profesor`. No hay login: el alumno se identifica con la cookie `studentId`.

| Ruta | Cuerpo | Respuesta | Rol |
|---|---|---|---|
| `GET /api/ejercicios` | (nada) | `{ exercises }` (públicos) | core |
| `POST /api/intento` | `{ exerciseId, answer, output, passed, timedOut }` | `{ attemptId, passed }` | core |
| `GET /api/salud` | (nada; con `?ia=1` hace también una llamada mínima al modelo) | `{ ok, db, ejercicios, errores, ia: { configurada, modelo, esfuerzo, responde?, ms?, pista? } }` (siempre `200`) | core |
| `POST /api/sesion` | `{ name }` | `{ studentId }` + cookie `studentId` | alumno |
| `POST /api/tutor` | `{ exerciseId, message }` | `{ reply, hintLevel }` | alumno |
| `GET /api/clase/mapa` | (nada) | `{ students, exercises, cells: [{ studentId, exerciseId, state, attempts }], needsSupport, ahead }` | profesor |
| `GET /api/clase/grupos` | (nada) | `{ groups: [{ category, name, students, examples: [{ studentName, answer, evidence }] }] }` | profesor |
| `GET /api/clase/alumno/[id]` | (nada) | `{ student: { id, name }, exercises: [{ id, title, state, attempts, lastAnswer, diagnoses: [{ category, name, confidence, evidence, source, createdAt }], messages: [{ role, text }], solvedAfterExplanation: { name, explainedAt } | null }] }`; `400` si el id no es un uuid y `404` si el alumno no existe | profesor |
| `GET /api/clase/explicado` | (nada) | `{ marks: [{ category, name, explainedAt, explanation, total, solved }] }` | profesor |
| `POST` / `DELETE /api/clase/explicado` | `{ category }` | `{ ok: true }`; `400` si la categoría no es de la lista, `409` (POST) si el grupo está vacío y `404` (DELETE) si no estaba marcado | profesor |
| `GET /api/clase/resumen` | (nada) | `{ students, exercises, solved, needsSupport, ahead, errors: [{ category, name, had, still, mark: { explainedAt, total, solved } \| null }], perStudent: [{ id, name, solved, hardest: { title, attempts, solved } \| null, error }], plan: { title, type, statement, code, teacherNotes } \| null }` | profesor |
| `GET /api/clase/atascados` | (nada) | `{ students: [{ student: { id, name }, exercises: [{ exerciseId, title, stuckSince, diagnosis }] }] }`: 3 fallos o más en el mismo ejercicio, sin resolver y sin escribir al Tutor en él; `stuckSince` es la hora del 3.er fallo (#122) | profesor |
| `GET /api/clase/acceso` | (nada) | `{ urls: [{ url, name, likely }] }`: IPv4 de la red local con el protocolo y el puerto de la petición, la más probable primero; `[]` sin red | profesor |
| `GET /api/clase/ejercicio/[id]` | (nada) | `{ exercise: { id, title, type }, counts: { solved, in_progress, stuck, not_started }, meanAttemptsToSolve, groups: [{ key, kind, output, label, correct, students, example, diagnosis }] }`; `400` con un id que no es `[a-z0-9-]`, `404` si no existe | profesor |
| `POST /api/profesor/entrar` | `{ codigo }` | `{ ok: true }` + cookie `profesor` (HttpOnly, 12 h); `401` si el código es malo, `429` si se pasa el límite global de 5 fallos por minuto | core |
| `POST /api/profesor/salir` | (nada) | `{ ok: true }` y borra la cookie | core |
| `POST /api/clase/explicaciones` | `{ category }` | `{ id, options: [{ style: "analogia" \| "dibujo" \| "ejemplo", text }] }` | profesor |
| `PATCH /api/clase/explicaciones` | `{ id, chosenIndex, editedText? }` | `{ ok: true }` | profesor |
| `POST /api/clase/para-manana` | (nada) | `{ id, proposal }` | profesor |
| `PATCH /api/clase/para-manana` | `{ id, status, teacherNotes? }` | `{ ok: true }` | profesor |
| `POST /api/clase/familias/[studentId]` | (nada) | `{ code, url }`: genera el código de familia y revoca el anterior. **Es la única vez que se ve el código** | core (#198) |
| `DELETE /api/clase/familias/[studentId]` | (nada) | `{ ok: true }`: revoca | core (#198) |
| `GET /api/clase/familias` | (nada) | `{ students: [{ id, name, hasActiveCode, createdAt }] }` | core (#198) |
| `POST /api/familia/entrar` | `{ codigo }` | `{ ok: true }` + cookie `familia` (HttpOnly, 30 días); `401` si el código no vale, `429` tras 10 fallos por minuto (contador aparte del del profesor) | core (#198) |
| `POST /api/familia/salir` | (nada) | `{ ok: true }` y borra la cookie | core (#198) |
| `GET /api/familia/resumen` | (nada) | `{ student: { name }, solved: [{ exerciseId, title, understood }], working: [{ exerciseId, title, topic, homeTip }], lastActivity, officeHours }`. **Nunca** el diagnóstico, la solución, las pistas, el código ni otros alumnos | core (#198) |
| `GET /api/tutorias/horario` | (nada) | `{ slots: [{ weekday, start, end }], openNow, nextOpen, timeZone }`. Con `openNow`, `nextOpen` apunta a la apertura siguiente: no lo enseñes | core (#198) |
| `PUT /api/clase/tutorias/horario` | `{ slots }` | Igual que el `GET`; `400` si hay tramos solapados o `start >= end` | core (#198) |
| `POST /api/tutorias/mensajes` | `{ body }` | `{ id }`; alumno (cookie `studentId`) o familia (cookie `familia`; **si hay las dos, escribe la familia**). `409` fuera de horario, `429` con más de 5 por hora | core (#198) |
| `GET /api/tutorias/mensajes` | (nada) | `{ messages: [{ id, body, createdAt, readAt, reply, repliedAt }] }`: solo los suyos y del mismo remitente | core (#198) |
| `GET /api/clase/tutorias/mensajes` | (nada) | `{ messages: [{ id, studentId, studentName, from, body, createdAt, readAt, reply, repliedAt }] }` | core (#198) |
| `POST /api/clase/tutorias/mensajes/[id]/respuesta` | `{ reply }` | `{ ok: true }`; también lo marca como leído; `404` si no existe | core (#198) |
| `POST /api/clase/tutorias/mensajes/[id]/leido` | (nada) | `{ ok: true }` | core (#198) |
| `PUT /api/clase/pizarra` | `{ strokes, shared }` | `{ ok: true, updatedAt }`; `413` con más de 500 KB | alumno (#201) |
| `GET /api/pizarra` | (nada) | `{ shared: false }` (**sin los trazos**) o `{ shared: true, updatedAt, strokes }`; `304` con `If-None-Match` | alumno (#201) |
| `GET` / `PUT /api/alumno/apariencia` | `PUT`: `{ appearance }` | `{ appearance }` del alumno de la cookie (o la de por defecto, estable); solo ids del catálogo, sin más campos (`400`) | core (#214) |
| `GET /api/clase/grupos-trabajo?semilla=N` | (nada) | `{ seed, groups: [{ members: [{ id, name, appearance }], exercise, note }] }`. `note` es **solo para el profe**: nunca se proyecta ni se copia | profesor (#217) |
| `POST /api/animo` | `{ exerciseId, mood, note? }` | `{ exerciseId, mood, note, createdAt }` (alumno; sin `exerciseId` o con uno que no existe, 400; sin un intento correcto de ese ejercicio, **409** «Primero resuelve el ejercicio.»; el mismo ejercicio otra vez reemplaza) | profesor (#218, #237) |
| `GET /api/animo` | `?exerciseId=…` (opcional) | `{ mood: { mood, note, createdAt } \| null }`: solo el suyo; con `exerciseId`, su respuesta a ese ejercicio; sin él, la última de las 2 últimas horas | profesor (#218, #237) |
| `GET /api/clase/animo` | (nada) | `{ resumen: { genial: n, …, cansado: n }, alumnos: [{ id, name, mood, note, createdAt }] }` de las últimas 2 h. **En modo proyector, solo el resumen** | profesor (#218) |
| `POST /api/mano` | `{ raised }` | `{ raised, since }`: solo la suya, sin duplicados | profesor (#219) |
| `GET /api/mano` | (nada) | `{ raised, since }` | profesor (#219) |
| `GET /api/clase/manos` | (nada) | `{ hands: [{ studentId, name, since }] }`, la más antigua primero | profesor (#219) |
| `POST /api/clase/manos/[studentId]/bajar` · `POST /api/clase/manos/bajar-todas` | (nada) | `{ lowered }` | profesor (#219) |
| `GET /api/clase/diario` · `POST /api/clase/diario` | `POST`: `{ text, image }` (PNG de verdad, ≤1 MB) | `{ entries: [{ id, text, createdAt, imageUrl }] }` · `{ id }`; `400` si no es PNG, `413` si pesa más | core (#216) |
| `DELETE /api/clase/diario/[id]` | (nada) | `{ ok: true }`: deja de verse en las familias | core (#216) |
| `GET /api/clase/diario/[id]/imagen` · `GET /api/familia/diario/[id]/imagen` | (nada) | El PNG (`image/png`, `nosniff`); la de familia solo con su cookie activa | core (#216) |
| `GET /api/familia/diario` | (nada) | `{ entries: [{ id, text, createdAt, imageUrl }] }`: las 10 últimas, **sin nombres de alumnos** | core (#216) |

- **El diagnóstico nunca va al navegador del alumno**, porque nombrar su error es media solución. `POST /api/intento` lo calcula y lo guarda en `diagnoses` cuando el intento falla, y lo leen el profesor (`/api/clase/grupos`) y el Tutor, en el servidor.
- **Código de profesor (#159):** `/profesor/**` y `/api/clase/**` piden la cookie `profesor` o la cabecera `x-profesor-codigo` (la usan los scripts). Sin ella, las páginas redirigen a `/profesor/entrar?siguiente=…` y la API responde `401`. El código sale de `PROFESOR_CODIGO` en `.env.local` o lo genera el servidor; con `MODO_DEMO` activo (por defecto, salvo `MODO_DEMO=0`) el profesor entra sin código. Las rutas del alumno y `/api/salud` no lo piden.
- **Familias (#198):** `/familia/**` y `/api/familia/**` piden la cookie `familia` (firmada, y se comprueba contra la base de datos en cada ruta: revocar el código la invalida), salvo `/familia/entrar` y `POST /api/familia/entrar`. Los mensajes y las respuestas se guardan en bruto: muéstralos siempre como texto plano.
- `GET /api/salud` es un informe para preparar la demo: responde siempre `200`, y `ok: false` dice qué pieza falla. Nunca incluye la clave; `ia.responde`, `ia.ms` e `ia.pista` solo salen con `?ia=1`.
- `400` si el cuerpo no es válido (se valida con Zod).
- `401` si falta la cookie cuando hace falta.
- El cuerpo de un error es `{ error: "mensaje en castellano" }`.

## Flujo en GitHub

Las tareas son issues con un label de rol. Cada rol lo lleva una sola persona con su agente. Para saber qué toca:

```bash
node agents/next.mjs --role <tu-rol>
```

Responde con una `ACTION` y los pasos exactos. Prioridad: `fix` > `label` > `sync` > `continue` > `start` > `wait` > `done`.

### Estados (labels)

- Issue: `status:in-progress` mientras se trabaja en ella y aún no tiene PR.
- PR: `status:needs-review` → (`status:changes-requested` → `status:needs-review`)… → `status:approved` → un **humano** la fusiona.
- Cualquier comentario humano nuevo en una PR lo detecta el agente dueño, sin tocar labels, y tiene prioridad sobre los del revisor.

### Ramas y PR

- Una issue = una rama = una PR. Rama: `feat/<número-issue>-<slug>` (el script te da el nombre).
- La base es `main`, o la rama de otra PR aún abierta si tu issue depende de ella (PR apilada). El script te dice cuál.
- El cuerpo de la PR sigue `.github/pull_request_template.md` e incluye `Closes #<issue>`. Escríbelo en `.agent-tmp/` y pásalo con `--body-file`.
- Antes de abrir la PR, todo esto tiene que pasar: `npm run lint && npm run typecheck && npm test && npm run build`.
- La CI (`.github/workflows/ci.yml`, #83) repite esos cuatro checks en GitHub Actions en cada PR y en cada push a `main`, sin secretos, y además arranca la app compilada y le pasa `npm run smoke -- --sin-ia` (#182): 12 comprobaciones contra el servidor (páginas, `proxy.ts`, el código de profesor, que no salga la solución, Pyodide local). El revisor no aprueba una PR con la CI en rojo.
- `npm run smoke -- --url … --codigo …` también sirve en local contra una base de datos vacía; con alumnos se niega a ejecutarse si no se le pasa `--si`, para no meter alumnos «Smoke» en la clase de la demo.

### Commits

Siguen las reglas de `CLAUDE.md` (en inglés, una sola línea corta, sin `Co-Authored-By` ni atribución a la IA) con formato **Conventional Commits**: `<tipo>(<scope>): <qué hace>`.

- Tipos: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `style`, `perf`.
- Scopes: `core`, `db`, `ai`, `alumno`, `profesor`, `api`, `content`, `seed`.
- Ejemplos: `feat(alumno): run student code in a pyodide worker`, `fix(api): reject attempts without cookie (R2-1)`.
- El título de la PR sigue el mismo formato. Ni el cuerpo de la PR ni los commits llevan atribución a la IA.

### Responder a una review o a un comentario humano

1. Orden: comentarios humanos → 🔴 → 🟡 → 🟢 (solo si cuesta menos de 10 minutos).
2. Un commit por punto, con su id: `(R2-1)` para los del revisor y `(H1)`, `(H2)`… para los humanos.
3. Si no estás de acuerdo con un punto, no lo apliques: explícalo en la respuesta.
4. Pasa los checks, haz push y responde con **un** comentario:

```markdown
<!-- agent-fix round=2 -->
## 🔧 Cambios ronda 2

| Punto | Estado | Commit / motivo |
|---|---|---|
| H1 | ✅ hecho | 9f8e7d6 |
| R2-1 | ✅ hecho | a1b2c3d |
| R2-2 | ❌ no aplicado | Rompería el contrato de /api/clase/mapa |
```

5. Vuelve a poner `status:needs-review` si no lo tenía (el script te da el comando).

### Sincronizar con el resto

- Si la base de tu PR cambia o se fusiona, el script te dice `ACTION: sync`. Haz `git rebase origin/<base>` y luego `git push --force-with-lease`. **Nunca** uses `--force` a secas ni hagas push a `main`.
- Si una PR de la que dependes se fusiona antes de que abras la tuya, rebasa sobre `origin/main` y abre la PR con `--base main`.
- Conflicto en `package-lock.json`: ejecuta `npm install` y luego `git add package-lock.json`. Conflicto en `package.json`: conserva las dependencias de los dos lados.
- Si el conflicto está en archivos de otro rol, haz `git rebase --abort` y avisa a tu humano.

### Solapes entre PR (revisor)

Que dos agentes se pisen quiere decir que hacen la misma pieza de dos formas incompatibles sin saberlo: dos tablas, dos rutas, dos tipos o dos helpers para lo mismo. Cada PR por separado puede estar bien y aun así romper el proyecto al juntarlas.

1. `next.mjs` le da al revisor las otras PR abiertas que tocan los mismos archivos. Que una PR apilada toque lo mismo que la de debajo es normal.
2. El revisor busca además **duplicados de concepto** con otro nombre, en `main` y en las otras PR abiertas.
3. Un solape es 🔴 en la PR que se revisa: «Solape con #N: usa … de #N en lugar de …». Si para usarlo hay que trabajar encima de #N, el agente rebasa sobre esa rama y cambia la base con `gh pr edit <n> --base <rama>`.
4. **Se adapta la PR que llegó después** (número mayor), salvo que la otra incumpla un contrato. En ese caso, o si no está claro, el revisor avisa a su humano.
5. Solo se comenta en la PR que se está revisando.

### Formato de review (revisor)

Un solo comentario por ronda, con este formato exacto. Los agentes de desarrollo lo leen automáticamente:

```markdown
<!-- agent-review round=2 sha=<headRefOid> verdict=changes -->
## 🤖 Review · ronda 2 · Cambios necesarios

**Comprobaciones:** lint ✅ · typecheck ✅ · test ✅ · build ❌ · probado: `POST /api/intento` con curl

### 🔴 Bloqueante
- **R2-1** `app/api/tutor/route.ts:42`: la pista de nivel 3 incluye la línea corregida. Debe ser un ejemplo parecido, no la solución.

### 🟡 Mejora
- **R2-2** `app/profesor/page.tsx:18`: con 0 alumnos el mapa sale vacío sin explicación. Añade un estado vacío que diga qué va a aparecer.

### 🟢 Opcional
- **R2-3** …
```

- Con `verdict=approved`, el título es `## 🤖 Review · ronda N · Aprobada` y solo puede haber puntos 🟢.
- Si una sección no tiene puntos, se omite.
- Cada punto dice archivo y línea, qué pasa y qué se espera, sin escribir la solución entera.

### Merge

Lo hace el **revisor** (con permiso de los humanos) en cuanto aprueba una PR, o un humano. Se usan **merge commits, no squash**, para que las PR apiladas no se rompan:
1. Primero se fusionan las PR de debajo.
2. **Antes de fusionar una PR que tiene otras apiladas encima**, cambia la base de esas a `main`: `gh pr edit <hijo> --base main`. Si no, al borrar la rama GitHub cierra la PR de encima, y las siguientes se fusionan en esa rama en vez de en `main` (pasó con #17–#21).
3. `gh pr merge <n> --merge --delete-branch`.
4. Si una PR acabó fusionada en una rama que no es `main`, su «Closes #n» no se activa: cierra la issue a mano. `next.mjs` ya la da por hecha, pero así el tablero no engaña.

### Avisos y pausas de los agentes

- `.agent-tmp/rol` dice qué rol tiene la sesión, y `.agent-tmp/pausa` que está parada a propósito, con el motivo. Los hooks de `.claude/settings.json` los usan para no dejar parar a un agente en silencio y para avisar al humano (`agents/avisar.sh`, notificación de escritorio).
- Si un agente necesita a un humano, además de avisar, pone el label `needs-human` en la PR o issue afectada. Buscad ese label de vez en cuando: `gh issue list --label needs-human` y `gh pr list --label needs-human`.
- El label `manual` marca issues y PR que hace una persona a mano (por ejemplo, el rediseño del alumno, #94). `next.mjs` las salta para los agentes de desarrollo, y el revisor solo actúa cuando esa persona escribe @alvaroelpob en ellas: revisa si se lo pide, sin tocar su código, o contesta su pregunta con un comentario `<!-- agent-reply -->`.

### Llamadas a la IA

Toda llamada nueva a OpenAI usa `getAiClient()`, `...reasoningParams(ai)` y `aiErrorHint(error)` de `lib/ai/client.ts`, y se prueba con el cliente simulado. Con la clave real, se mide el tiempo y se pone en la PR.

## Nunca

- Hacer merge, hacer push a `main` o usar `push --force` sin `--with-lease`.
- Leer `.env.local` o mostrar la clave.
- Trabajar en una issue de otro rol.
- Cambiar un contrato sin avisar.
- Tocar los archivos de los humanos.
- Dar la solución al alumno, en ninguna respuesta del Tutor, de la API ni en el HTML.
