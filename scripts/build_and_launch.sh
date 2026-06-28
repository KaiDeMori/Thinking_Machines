#!/usr/bin/env bash
#
# One-shot dev launcher: build the project (fail fast on a type error), restart the Vite
# dev server on a known port, and open the dedicated Chrome with its own profile once the
# server answers. Ctrl+C stops the dev server.
#
# This is a dev convenience, not part of the build. It targets the same not-installed Chrome
# and profile folder as .vscode/launch.json ("Otis app (Vite dev)"). Override any of the
# settings below via environment variables.

set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_root"

dev_port="${OTIS_DEV_PORT:-5173}"
dev_url="${OTIS_DEV_URL:-http://localhost:${dev_port}/Thinking_Machines/}"
chrome_executable="${OTIS_CHROME:-$HOME/Downloads/chrome-win/chrome.exe}"
profile_directory="${OTIS_CHROME_PROFILE:-${project_root}/chrome_user_profile}"

# Chrome on Windows wants a native path for the profile; cygpath converts the Git Bash path.
profile_directory_native="$(cygpath -w "$profile_directory" 2>/dev/null || echo "$profile_directory")"

free_dev_port() {
  # Kill whatever still holds the dev port so the next start is a clean restart, not a
  # silent fall-through to a different port. Best-effort: a missing listener is fine.
  local holding_pids
  holding_pids="$(netstat -ano 2>/dev/null | grep LISTENING | grep ":${dev_port} " | awk '{print $NF}' | sort -u || true)"
  for holding_pid in $holding_pids; do
    taskkill //F //PID "$holding_pid" >/dev/null 2>&1 || true
  done
}

open_browser_when_ready() {
  until curl -sf -o /dev/null "$dev_url"; do
    sleep 0.3
  done
  "$chrome_executable" --user-data-dir="$profile_directory_native" --disable-spell-checking "$dev_url" &
}

echo "Building (typecheck + bundle)…"
npm run build

echo "Restarting the dev server on port ${dev_port}…"
free_dev_port

# Open the browser in the background as soon as the server responds, while the dev server
# itself runs in the foreground so Ctrl+C cleanly stops it.
open_browser_when_ready &

exec npm run dev -- --port "$dev_port" --strictPort
