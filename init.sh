#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cleanup() {
  echo -e "\nEncerrando..."
  kill "$MCP_PID" "$WEB_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

if [ ! -d "$ROOT/web/node_modules" ]; then
  (cd "$ROOT/web" && npm install)
fi

(cd "$ROOT/mcp-server" && uv run python -m mystats_mcp.server 2>&1 | sed 's/^/[mcp] /') &
MCP_PID=$!

(cd "$ROOT/web" && npm run dev 2>&1 | sed 's/^/[web] /') &
WEB_PID=$!

wait
