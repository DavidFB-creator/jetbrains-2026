#!/usr/bin/env bash
# Prepares the GitHub repo for the agent workflow. ONE person runs it, once,
# after the first commit is on main. Safe to run again.
#
#   bash agents/setup-github.sh
set -euo pipefail

command -v gh >/dev/null || { echo "✖ Falta gh (GitHub CLI). Ejecuta antes: bash agents/check-setup.sh"; exit 1; }
repo=$(gh repo view --json nameWithOwner -q .nameWithOwner)
echo "Repo: $repo"

label() {
  gh label create "$1" --color "$2" --description "$3" --force >/dev/null
  echo "  ✔ $1"
}

echo "Labels:"
label "role:core"                "1d4ed8" "Rol core: scaffold, base de datos, intentos y Diagnosticador"
label "role:alumno"              "0e7490" "Rol alumno: pantalla del alumno, Pyodide y Tutor"
label "role:profesor"            "7c3aed" "Rol profesor: mapa, grupos, explicaciones y Para mañana"
label "role:contenido"           "b45309" "Rol contenido: ejercicios, errores, evaluación y alumnos simulados"
label "status:in-progress"       "fbca04" "Issue en curso, aún sin PR"
label "status:needs-review"      "0052cc" "PR esperando al agente revisor"
label "status:changes-requested" "d93f0b" "El revisor o un humano ha pedido cambios"
label "status:approved"          "0e8a16" "Aprobada: un humano la fusiona"
label "contract"                 "5319e7" "Cambia un contrato de agents/FLUJO.md"

echo "Ajustes de merge:"
gh repo edit "$repo" \
  --enable-merge-commit \
  --enable-squash-merge=false \
  --enable-rebase-merge=false \
  --delete-branch-on-merge >/dev/null
echo "  ✔ solo merge commits (las PR apiladas no se rompen) y la rama se borra al fusionar"

echo "Protección de main:"
if gh api -X PUT "repos/$repo/branches/main/protection" --input - >/dev/null 2>&1 <<'JSON'
{
  "required_status_checks": null,
  "enforce_admins": false,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
then
  echo "  ✔ a main solo se llega por PR y no admite force push"
else
  echo "  ⚠ No se ha podido proteger main. En repos privados hace falta GitHub Pro/Team (o el repo público),"
  echo "    y permisos de admin. El flujo funciona igual: es solo una red de seguridad."
fi

echo
echo "Siguiente: node agents/seed-issues.mjs --dry-run   y luego sin --dry-run"
