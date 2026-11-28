#!/usr/bin/env bash
# SessionStart hook (startup only): a new Claude session starts as a normal
# session. It only becomes an agent when it says «Soy …» and writes .agent-tmp/rol.
tmp="${CLAUDE_PROJECT_DIR:-$(pwd)}/.agent-tmp"
mkdir -p "$tmp"
rm -f "$tmp/rol" "$tmp/pausa"
exit 0
