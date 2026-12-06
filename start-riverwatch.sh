#!/bin/bash
# Starts the RiverWatch bridge (if it isn't already running) so the website
# can read the boards. The bridge finds boards by itself when they're plugged in.
cd "$(dirname "$0")"
PY=/opt/homebrew/bin/python3; [ -x "$PY" ] || PY=/usr/bin/python3
if ! /usr/sbin/lsof -nP -iTCP:8765 -sTCP:LISTEN >/dev/null 2>&1; then
  nohup "$PY" -u bridge.py > "$HOME/Library/Logs/riverwatch-bridge.log" 2>&1 < /dev/null &
  # Wait (up to 6 s) until the website is ready.
  for i in $(seq 1 30); do /usr/bin/curl -s -o /dev/null http://localhost:8765/ && break; sleep 0.2; done
fi
