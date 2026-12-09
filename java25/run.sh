#!/usr/bin/env bash
set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

# Detect platform and choose OS run script
OS_NAME="$(uname -s 2>/dev/null || echo unknown)"
case "$OS_NAME" in
  Linux*)  RUN_SCRIPT="./run-linux.sh" ;;
  Darwin*) RUN_SCRIPT="./run-macos.sh" ;;
  MINGW*|MSYS*|CYGWIN*)
    echo "Detected Windows shell ($OS_NAME). Use run-windows.cmd or run this from Git Bash."
    RUN_SCRIPT="./run-linux.sh"
    ;;
  *)
    echo "ERROR: Unsupported platform: $OS_NAME"
    echo "Run the appropriate script manually: ./run-linux.sh or ./run-macos.sh"
    exit 1
    ;;
esac

if [ ! -f "$RUN_SCRIPT" ]; then
  echo "ERROR: Run script not found in current dir: $RUN_SCRIPT"
  exit 1
fi

# Check port 8080 and kill existing process(es)
PORT=8080
PIDS=""
if command -v ss >/dev/null 2>&1; then
  PIDS="$(ss -ltnpH "sport = :$PORT" 2>/dev/null | grep -oP 'pid=\K[0-9]+' | sort -u || true)"
fi
if [ -z "$PIDS" ] && command -v lsof >/dev/null 2>&1; then
  PIDS="$(lsof -ti tcp:$PORT -sTCP:LISTEN 2>/dev/null || true)"
fi
if [ -z "$PIDS" ] && command -v fuser >/dev/null 2>&1; then
  PIDS="$(fuser ${PORT}/tcp 2>/dev/null | tr -s ' ' '\n' | grep -E '^[0-9]+$' || true)"
fi

if [ -n "$PIDS" ]; then
  echo "Port $PORT is in use. Stopping existing process(es)..."
  for PID in $PIDS; do
    kill -TERM "$PID" 2>/dev/null || true
  done
  # wait briefly for graceful shutdown
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    STILL=""
    for PID in $PIDS; do
      if kill -0 "$PID" 2>/dev/null; then STILL="$STILL $PID"; fi
    done
    [ -z "$STILL" ] && break
    sleep 1
  done
  # force kill if still running
  for PID in $PIDS; do
    if kill -0 "$PID" 2>/dev/null; then
      echo "Force killing PID $PID..."
      kill -KILL "$PID" 2>/dev/null || true
    fi
  done
  echo "Port $PORT cleared."
fi

echo "Platform: $OS_NAME"
echo "Press ENTER to stop the app."
echo

# Start the OS-specific script in background (exec inside it becomes java with same PID)
bash "$RUN_SCRIPT" &
APP_PID=$!

cleanup() {
  if kill -0 "$APP_PID" 2>/dev/null; then
    echo
    echo "Stopping app (PID $APP_PID)..."
    kill -TERM "$APP_PID" 2>/dev/null || true
    # give it time to shut down nicely
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      kill -0 "$APP_PID" 2>/dev/null || break
      sleep 1
    done
    if kill -0 "$APP_PID" 2>/dev/null; then
      echo "Force killing app (PID $APP_PID)..."
      kill -KILL "$APP_PID" 2>/dev/null || true
    fi
  fi
}

trap cleanup INT TERM

# Wait for Enter (or process exit). If not a TTY, just wait.
if [ -t 0 ]; then
  while kill -0 "$APP_PID" 2>/dev/null; do
    if read -r -t 1 _; then
      echo "Enter pressed. Shutting down..."
      cleanup
      break
    fi
  done
else
  wait "$APP_PID" 2>/dev/null || true
fi

wait "$APP_PID" 2>/dev/null || EXIT_CODE=$?
EXIT_CODE=${EXIT_CODE:-0}
echo "App stopped (exit code: $EXIT_CODE)."
exit "$EXIT_CODE"
