#!/usr/bin/env bash
# Stop hook (.claude/settings.json): keeps the workflow agents running.
#
# - Normal session (no .agent-tmp/rol): Claude may stop.
# - Agent in pause (.agent-tmp/pausa exists): may stop, and the human gets a notification.
# - Agent without pause: may NOT stop. Exit 2 sends this text back to Claude,
#   which carries on with its loop.
dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"
tmp="$dir/.agent-tmp"

[ -f "$tmp/rol" ] || exit 0
rol=$(tr -d '[:space:]' < "$tmp/rol")

if [ -f "$tmp/pausa" ]; then
  bash "$dir/agents/avisar.sh" "Agente $rol en pausa: $(head -c 200 "$tmp/pausa")" >/dev/null 2>&1 || true
  exit 0
fi

cat >&2 <<EOF
No pares: eres el agente «$rol» y tu ciclo no ha terminado.
- Si tienes trabajo a medias, sigue con él.
- Si no, ejecuta EN PRIMER PLANO, con timeout de 600000 ms:
    node agents/next.mjs --role $rol --wait --max-minutes 9
  y haz lo que diga ACTION. Si vuelve a decir wait, vuelve a lanzarlo.
- Si de verdad necesitas a un humano, sigue «Necesito a un humano» de tu prompt
  (escribe el motivo en .agent-tmp/pausa y avisa). Solo entonces podrás parar.
EOF
exit 2
