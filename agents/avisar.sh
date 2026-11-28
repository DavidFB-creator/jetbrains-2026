#!/usr/bin/env bash
# Sends a desktop notification to the person at this machine.
#   bash agents/avisar.sh "core: necesito que decidas X"
# Also used as the Notification hook: with no argument it reads Claude Code's
# JSON from stdin and shows its "message".
title="Radar de clase"
msg="${1:-}"

if [ -z "$msg" ] && [ ! -t 0 ]; then
  msg=$(node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{console.log(JSON.parse(d).message||"")}catch{}})' 2>/dev/null)
fi
[ -n "$msg" ] || msg="Un agente de Radar de clase necesita tu atención."

if command -v notify-send >/dev/null 2>&1; then
  notify-send -u critical -a "$title" "$title" "$msg" 2>/dev/null
elif command -v osascript >/dev/null 2>&1; then
  osascript -e "display notification \"${msg//\"/\\\"}\" with title \"$title\" sound name \"Glass\"" 2>/dev/null
elif command -v powershell.exe >/dev/null 2>&1; then
  powershell.exe -NoProfile -Command "(New-Object -ComObject Wscript.Shell).Popup('${msg//\'/}',15,'$title',48)" >/dev/null 2>&1 &
fi
{ printf '\a' > /dev/tty; } 2>/dev/null || true
exit 0
