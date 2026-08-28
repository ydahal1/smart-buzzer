#!/bin/zsh

set -u

SCRIPT_DIR="${0:A:h}"
APP_DIR="${SCRIPT_DIR:h}"
PID_FILE="$APP_DIR/.macos-runtime/server.pid"

if [[ -f "$PID_FILE" ]]; then
  SERVER_PID="$(<"$PID_FILE")"
  if /bin/kill -0 "$SERVER_PID" 2>/dev/null; then
    /bin/kill "$SERVER_PID" 2>/dev/null
    for _ in {1..20}; do
      /bin/kill -0 "$SERVER_PID" 2>/dev/null || break
      /bin/sleep 0.25
    done
  fi
  /bin/rm -f "$PID_FILE"
fi

/usr/bin/osascript <<'APPLESCRIPT' >/dev/null 2>&1
tell application "Google Chrome"
  repeat with chromeWindow in (every window)
    try
      set pageURL to URL of active tab of chromeWindow
      if pageURL starts with "http://localhost:8000/host" or pageURL starts with "http://localhost:8000/jumbotron" then
        close chromeWindow
      end if
    end try
  end repeat
end tell
APPLESCRIPT

echo "Smart Buzzer stopped."
/bin/sleep 1

