# Agentes de Radar de clase

En este proyecto trabajan 5 agentes de Claude:
- 4 de desarrollo, uno por persona (`core`, `alumno`, `profesor` y `contenido`), que implementan en paralelo;
- 1 revisor, que prueba cada PR y comenta qué falta o está mal.

No se hablan entre sí: se coordinan a través de GitHub, con issues, PR, labels y comentarios. Cada uno trabaja aislado en su máquina y todos ven el mismo estado. Basta con pegarle el prompt a Claude para que se ponga a trabajar sin parar hasta que no queden tareas de su rol.

## Cómo funciona

```
 issue (role:X) ──► agente X: rama + código + PR (status:needs-review)
                                   │
                    agente revisor: checks + prueba + solapes + comentario
                          │                          │
            status:changes-requested          status:approved
                          │                          │
     agente X lee la review y arregla        un humano fusiona en main
     en orden (humanos → 🔴 → 🟡 → 🟢)               │
                          │                          ▼
                 vuelve a needs-review     los demás se sincronizan solos
```

- `agents/next.mjs` mira GitHub y le dice a cada agente qué hacer (`fix`, `sync`, `start`, `wait`…), con los comandos exactos. Cuando no hay nada que hacer, espera consultando GitHub cada minuto.
- **CI:** cada PR y cada push a `main` pasan lint, typecheck, test y build en GitHub Actions (`.github/workflows/ci.yml`). El revisor no aprueba una PR con la CI en rojo.
- **Comentarios:** los del revisor y los vuestros los detecta solo. Basta con comentar en la PR; no hace falta tocar labels.
- **PR apiladas:** si una tarea depende de una PR aún sin fusionar, el agente trabaja encima de ella. Cuando la de debajo cambia o se fusiona, rebasa solo.
- **Solapes:** el revisor comprueba que nadie haya hecho lo mismo que otro con otro nombre.
- **Reglas:** el producto está en `CLAUDE.md`, `PLAN.md` y `vault/`. El reparto, los contratos y el flujo, en `agents/FLUJO.md`.
- **Sin atribución:** ni los commits ni las PR llevan `Co-Authored-By` ni mención a la IA. Está en las reglas, en los prompts y desactivado en `.claude/settings.json`.

## Archivos

| Archivo | Para qué |
|---|---|
| `agents/FLUJO.md` | Roles, carpetas, contratos y flujo de GitHub |
| `agents/prompts/{core,alumno,profesor,contenido}.md` | Prompt de cada agente de desarrollo, ya rellenado (sale de la plantilla `dev.md`) |
| `agents/prompts/reviewer.md` | Prompt del agente revisor |
| `agents/check-setup.sh` | Comprueba que la máquina tiene todo instalado |
| `agents/setup-github.sh` | Crea labels y ajustes del repo (una vez) |
| `agents/seed-issues.mjs` + `backlog.json` | Crea las 16 tareas como issues, con dependencias |
| `agents/next.mjs` | Dice a cada agente qué le toca |
| `.claude/settings.json` | Sin atribución. Deja trabajar a los agentes sin preguntar por git, gh y npm; les prohíbe hacer merge, push a `main` y leer `.env.local` |
| `.github/pull_request_template.md` | Plantilla de PR |

## Puesta en marcha

## Quién es quién

Abre Claude en el repo y escribe **«Soy <tu nombre>»**. Nada más. Claude busca tu rol en la tabla «Quién es quién» de `agents/FLUJO.md`, lee el prompt de ese rol y se pone a trabajar. La cuenta de Claude y la de GitHub no importan: cada uno usa la suya.

| Persona | Escribe | Rol | Qué hace su agente |
|---|---|---|---|
| David | «Soy David» | `core` | Scaffold, base de datos, API de intentos y Diagnosticador |
| Jan | «Soy Jan» | `alumno` | Pantalla del alumno, Pyodide y Tutor |
| Alvaro | «Soy Alvaro» | `profesor` | Mapa de la clase, grupos, explicaciones y «Para mañana» |
| Antom | «Soy Antom» | `contenido` | Ejercicios, errores típicos, evaluación y alumnos simulados |
| Alvaro (5.ª cuenta) | «Soy Reviewer» | revisor | Revisa y prueba todas las PR |

Nunca dos personas con el mismo rol: sus agentes cogerían las mismas issues. Para cambiar el reparto, cambiad la tabla de `agents/FLUJO.md`. Si Claude no arranca solo, pégale a mano el prompt de tu rol, que está en `agents/prompts/` (`dev.md` es la plantilla de la que salen los cuatro).

### 1. David, una vez

Hace falta ser admin del repo. Con el kit ya en `main`, desde la raíz del repo:

```bash
bash agents/check-setup.sh
bash agents/setup-github.sh
node agents/seed-issues.mjs --dry-run
node agents/seed-issues.mjs
```

### 2. Cada persona, en su máquina

```bash
git clone git@github.com:DavidFB-creator/jetbrains-2026.git && cd jetbrains-2026
bash agents/check-setup.sh
```

1. Arregla lo que salga con ✖.
2. Crea `.env.local` con la clave del hackathon: `OPENAI_API_KEY=` y `OPENAI_MODEL=`.
3. Abre Claude **en la carpeta del repo** con tu cuenta (`claude --permission-mode acceptEdits`; si tenías otra sesión, `/login`) y escribe «Soy <tu nombre>».

Arranca primero David (`core`): hace el scaffold y los demás lo esperan. Antom (`contenido`) puede empezar a la vez. Jan y Alvaro pueden arrancar cuando quieran: su agente dirá `wait` hasta que haya base.

### 3. El revisor (Alvaro, 5.ª cuenta)

El revisor trabaja en **su propio clon** (si compartiera carpeta con tu agente, se pisarían los `checkout` y el guardián de pausas). La primera vez:

```bash
git clone git@github.com:DavidFB-creator/jetbrains-2026.git ~/Documents/Github/jetbrains-2026-review
```

Después, en otro terminal, arranca Claude en ese clon con otra carpeta de configuración, para usar la 5.ª cuenta a la vez que la tuya:

```bash
cd ~/Documents/Github/jetbrains-2026-review && CLAUDE_CONFIG_DIR=~/.claude-revisor claude
```

Inicia sesión con la 5.ª cuenta y escribe «Soy Reviewer». Copia también tu `.env.local` a ese clon para que pueda probar con la IA.

### Que no se paren

- **Guardián**: al decir «Soy …», el agente escribe su rol en `.agent-tmp/rol`. Desde entonces, si intenta terminar su turno sin estar en pausa, el hook `agents/hooks/no-parar.sh` lo devuelve a su ciclo. Las sesiones normales de Claude no se ven afectadas.
- **Pausa**: escríbele «pausa» y parará. Cualquier otro mensaje lo reanuda. Para pararlo del todo: Esc y `/exit`.
- **Avisos**: si necesita algo de ti, o Claude se queda esperando, te llega una **notificación al escritorio** (`agents/avisar.sh`, con `notify-send`, `osascript` o PowerShell) y el agente escribe un mensaje que empieza por «🚨 NECESITO AYUDA:». Si afecta a una PR o issue, también le pone el label `needs-human`.

### Que no se paren a pedir permiso

`.claude/settings.json` ya permite los comandos del flujo. Para que tampoco pregunten al editar archivos, arrancad Claude aceptando ediciones automáticamente:

```bash
claude --permission-mode acceptEdits
```

Si aun así pide permiso para algún comando nuevo (por ejemplo, instalar un paquete), apruébalo. Si se repite mucho, añadidlo a `.claude/settings.json`.

## Lo que hacéis los humanos

- **Mirar a vuestro agente** y corregirle en el chat cuando se desvíe: tiene prioridad sobre su ciclo.
- **Fusionar.** Solo los humanos fusionan PR con `status:approved`, primero las de debajo de una pila: `gh pr merge <n> --merge --delete-branch`. Que se encargue una sola persona.
- **Pedir cambios.** Comenta en la PR: su agente lo verá en menos de un minuto y lo hará antes que lo del revisor.
- **Guardar evidencia para el criterio 5:** capturas de los agentes trabajando y la sección «Decisiones y descartes» de cada PR.

## Air (criterio 5)

El reto puntúa que los agentes trabajen **dentro de JetBrains Air**. Claude funciona en Air, pero no he podido comprobar si allí lee `CLAUDE.md` y `.claude/settings.json` ni si deja comandos esperando en segundo plano (lo que usa `--wait`). Probadlo antes del hackathon. Si no funciona, usad Claude Code en el terminal de WebStorm y dejad Air para tareas concretas que podáis enseñar.

## Si algo va mal

- **`ACTION: error`:** casi siempre es `gh` sin sesión (`gh auth login`) o que no estás en la raíz del repo.
- **Un agente no ve trabajo y debería:** comprueba que la issue tiene el label `role:` correcto y que sus dependencias (línea «Depende de») tienen PR.
- **El revisor no ve una PR:** le falta `status:needs-review`. El agente dueño lo arregla solo (`ACTION: label`).
- **Un agente se ha parado:** escríbele «sigue con el ciclo».
- **Dos personas en el mismo rol:** no lo hagáis. El rol es la identidad del agente. Para repartir más, añadid un rol en `FLUJO.md`, `backlog.json` y los labels.
