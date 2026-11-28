#!/usr/bin/env bash
# Checks that this machine has everything needed for Radar de clase.
# Run it from the repo root:  bash agents/check-setup.sh
set -u

if [ -t 1 ]; then G=$'\e[32m'; Y=$'\e[33m'; R=$'\e[31m'; D=$'\e[2m'; B=$'\e[1m'; N=$'\e[0m'
else G=; Y=; R=; D=; B=; N=; fi
oks=0; warns=0; fails=0
pass()  { printf '%s✔%s %s\n' "$G" "$N" "$1"; oks=$((oks + 1)); }
warn()  { printf '%s⚠%s %s\n' "$Y" "$N" "$1"; [ -n "${2:-}" ] && printf '   %s→ %s%s\n' "$D" "$2" "$N"; warns=$((warns + 1)); }
fail()  { printf '%s✖%s %s\n' "$R" "$N" "$1"; [ -n "${2:-}" ] && printf '   %s→ %s%s\n' "$D" "$2" "$N"; fails=$((fails + 1)); }
have()  { command -v "$1" >/dev/null 2>&1; }
section() { printf '\n%s%s%s\n' "$B" "$1" "$N"; }
# Install hint: Arch-based distros (CachyOS, Manjaro…) get pacman/yay, others a generic pointer.
if have pacman; then arch=1; else arch=0; fi
hint() { if [ "$arch" = 1 ]; then echo "$1"; else echo "$2"; fi; }

section "Herramientas"

if have git; then
  pass "git $(git --version | awk '{print $3}')"
  [ -n "$(git config user.name)" ] && [ -n "$(git config user.email)" ] \
    && pass "git user: $(git config user.name) <$(git config user.email)>" \
    || fail "git no tiene nombre o email configurado" 'git config --global user.name "Tu Nombre" && git config --global user.email tu@email'
else
  fail "Falta git" "$(hint 'sudo pacman -S git' 'https://git-scm.com/downloads')"
fi

if have node; then
  v=$(node -p 'process.versions.node')
  major=${v%%.*}; rest=${v#*.}; minor=${rest%%.*}
  if [ "$major" -lt 20 ] || { [ "$major" -eq 20 ] && [ "$minor" -lt 9 ]; }; then
    fail "Node $v es demasiado antiguo (Next.js pide 20.9 o más)" "Instala Node LTS: https://nodejs.org (o con fnm/nvm)"
  elif [ $((major % 2)) -eq 1 ]; then
    warn "Node $v no es LTS (las versiones impares no lo son)" "Recomendado: Node LTS, para que los 4 tengáis la misma"
  else
    pass "Node $v"
  fi
else
  fail "Falta Node.js" "Instala Node LTS: https://nodejs.org (o con fnm/nvm)"
fi

if have npm; then
  pass "npm $(npm --version)"
else
  fail "Falta npm" "Viene con Node.js: reinstala Node LTS"
fi

if have gh; then
  pass "GitHub CLI $(gh --version | head -1 | awk '{print $3}')"
  if gh auth status >/dev/null 2>&1; then
    pass "gh con sesión iniciada ($(gh api user -q .login 2>/dev/null || echo '?'))"
  else
    fail "gh no tiene sesión iniciada" "gh auth login"
  fi
else
  fail "Falta GitHub CLI (gh)" "$(hint 'sudo pacman -S github-cli' 'https://cli.github.com')"
fi

if have claude; then
  pass "Claude Code $(claude --version 2>/dev/null | head -1)"
else
  fail "Falta Claude Code (claude)" "npm install -g @anthropic-ai/claude-code   y después: claude  →  /login con tu cuenta"
fi

if have webstorm || have jetbrains-toolbox || [ -d "$HOME/.local/share/JetBrains/Toolbox" ]; then
  pass "WebStorm / JetBrains Toolbox"
else
  warn "No encuentro WebStorm ni JetBrains Toolbox (hace falta para Air, criterio 5)" "$(hint 'yay -S jetbrains-toolbox' 'https://www.jetbrains.com/webstorm/')"
fi
warn "El plugin de Air no se puede comprobar desde aquí" "WebStorm → Settings → Plugins → comprueba que Air está instalado y con un agente conectado"

section "Repositorio"

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  root=$(git rev-parse --show-toplevel)
  if [ "$(pwd -P)" != "$(cd "$root" && pwd -P)" ]; then
    warn "No estás en la raíz del repo" "cd $root"
  fi
  if have gh && repo=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null); then
    pass "Repo de GitHub: $repo"
    if git ls-remote --exit-code --heads origin main >/dev/null 2>&1; then
      pass "Existe la rama main en GitHub"
    else
      fail "No hay rama main en GitHub" "Sube el kit: git add -A && git commit -m 'chore: add agent workflow' && git push origin main"
    fi
    labels=$(gh label list --limit 100 --json name -q '.[].name' 2>/dev/null || true)
    if printf '%s\n' "$labels" | grep -qx 'status:needs-review'; then
      pass "Labels del flujo creados"
    else
      fail "Faltan los labels del flujo" "Una sola persona: bash agents/setup-github.sh"
    fi
    count=$(gh issue list --state all --limit 300 --json title -q '[.[] | select(.title | test("^\\[T[0-9]+\\]"))] | length' 2>/dev/null || echo 0)
    if [ "${count:-0}" -gt 0 ]; then
      pass "Issues del backlog creadas ($count)"
    else
      fail "No están las issues del backlog" "Una sola persona: node agents/seed-issues.mjs"
    fi
  else
    fail "gh no ve el repo en GitHub" "Comprueba que el remoto origin apunta al repo y que tienes acceso: git remote -v"
  fi
  for f in CLAUDE.md agents/FLUJO.md agents/next.mjs agents/prompts/dev.md agents/prompts/reviewer.md .claude/settings.json; do
    [ -f "$f" ] || fail "Falta $f" "Copia el kit completo en la raíz del repo"
  done
  [ -f agents/FLUJO.md ] && [ -f agents/next.mjs ] && pass "Kit de agentes presente"
else
  fail "Esta carpeta no es un repo de git" "git clone <url-del-repo> y ejecuta el script desde dentro"
fi

if [ -f .env.local ] && grep -Eq '^OPENAI_API_KEY=.+' .env.local; then
  pass ".env.local con OPENAI_API_KEY (no se muestra)"
else
  warn "Falta OPENAI_API_KEY en .env.local (hará falta desde la tarea T07, el Diagnosticador)" "Crea .env.local con OPENAI_API_KEY=... y OPENAI_MODEL=... (la clave del hackathon, nunca en git)"
fi

printf '\n%s%d bien · %d avisos · %d errores%s\n' "$B" "$oks" "$warns" "$fails" "$N"
if [ "$fails" -gt 0 ]; then
  echo "Arregla los errores (✖) antes de arrancar tu agente."
  exit 1
fi
echo "Todo listo para arrancar tu agente."
