#!/bin/zsh

set -u

SCRIPT_DIR="${0:A:h}"
APP_DIR="${SCRIPT_DIR:h}"
RUNTIME_DIR="$APP_DIR/.macos-runtime"
PID_FILE="$RUNTIME_DIR/server.pid"
LOG_FILE="$RUNTIME_DIR/server.log"
PORT="${PORT:-8000}"
BASE_URL="http://localhost:$PORT"

mkdir -p "$RUNTIME_DIR"

server_is_ready() {
  /usr/bin/curl --silent --fail --max-time 1 "$BASE_URL/host" >/dev/null 2>&1
}

if ! server_is_ready; then
  if [[ -f "$PID_FILE" ]]; then
    OLD_PID="$(<"$PID_FILE")"
    if ! /bin/kill -0 "$OLD_PID" 2>/dev/null; then
      /bin/rm -f "$PID_FILE"
    fi
  fi

  if [[ ! -f "$PID_FILE" ]]; then
    cd "$APP_DIR" || exit 1
    NODE_ENV=production PORT="$PORT" /usr/bin/nohup \
      "$APP_DIR/node_modules/.bin/tsx" server.ts >>"$LOG_FILE" 2>&1 &
    SERVER_PID=$!
    echo "$SERVER_PID" >"$PID_FILE"
  fi

  echo "Starting Smart Buzzer…"
  for _ in {1..60}; do
    server_is_ready && break
    if [[ -f "$PID_FILE" ]]; then
      SERVER_PID="$(<"$PID_FILE")"
      if ! /bin/kill -0 "$SERVER_PID" 2>/dev/null; then
        break
      fi
    fi
    /bin/sleep 1
  done
fi

if ! server_is_ready; then
  echo "Smart Buzzer did not start. Recent log output:"
  /usr/bin/tail -n 30 "$LOG_FILE"
  echo
  read "?Press Return to close this window."
  exit 1
fi

SCREEN_DATA="$(/usr/bin/osascript -l JavaScript <<'JXA'
ObjC.import('AppKit');
const screens = $.NSScreen.screens.js;
const primaryIndex = screens.findIndex((screen) => {
  const origin = screen.frame.origin;
  return Number(origin.x) === 0 && Number(origin.y) === 0;
});
const primary = screens[primaryIndex >= 0 ? primaryIndex : 0].frame;
const primaryTop = Number(primary.origin.y) + Number(primary.size.height);
const orderedScreens = primaryIndex > 0
  ? [screens[primaryIndex], ...screens.filter((_, index) => index !== primaryIndex)]
  : screens;
const bounds = orderedScreens.map((screen) => {
  const f = screen.frame;
  const left = Math.round(Number(f.origin.x));
  const top = Math.round(primaryTop - Number(f.origin.y) - Number(f.size.height));
  const right = Math.round(left + Number(f.size.width));
  const bottom = Math.round(top + Number(f.size.height));
  return [left, top, right, bottom].join(',');
});
bounds.join('\n');
JXA
)"

SCREEN_ONE="$(echo "$SCREEN_DATA" | /usr/bin/sed -n '1p')"
SCREEN_TWO="$(echo "$SCREEN_DATA" | /usr/bin/sed -n '2p')"

if [[ -z "$SCREEN_ONE" ]]; then
  SCREEN_ONE="0,0,1280,800"
fi

if [[ -z "$SCREEN_TWO" ]]; then
  IFS=',' read -r LEFT TOP RIGHT BOTTOM <<<"$SCREEN_ONE"
  MID=$(( (LEFT + RIGHT) / 2 ))
  HOST_BOUNDS="$LEFT,$TOP,$MID,$BOTTOM"
  AUDIENCE_BOUNDS="$MID,$TOP,$RIGHT,$BOTTOM"
else
  HOST_BOUNDS="$SCREEN_ONE"
  AUDIENCE_BOUNDS="$SCREEN_TWO"
fi

/usr/bin/osascript - "$BASE_URL/host" "$HOST_BOUNDS" <<'APPLESCRIPT'
on csvToBounds(csvText)
  set AppleScript's text item delimiters to ","
  set parts to text items of csvText
  set AppleScript's text item delimiters to ""
  return {(item 1 of parts) as integer, (item 2 of parts) as integer, (item 3 of parts) as integer, (item 4 of parts) as integer}
end csvToBounds

on run argv
  set hostURL to item 1 of argv
  set hostBounds to csvToBounds(item 2 of argv)

  tell application "Google Chrome"
    activate
    set hostWindow to make new window
    set URL of active tab of hostWindow to hostURL
    set bounds of hostWindow to hostBounds
    delay 1
    set bounds of hostWindow to hostBounds
    set index of hostWindow to 1
  end tell
end run
APPLESCRIPT

IFS=',' read -r AUDIENCE_LEFT AUDIENCE_TOP AUDIENCE_RIGHT AUDIENCE_BOTTOM <<<"$AUDIENCE_BOUNDS"
AUDIENCE_WIDTH=$(( AUDIENCE_RIGHT - AUDIENCE_LEFT ))
AUDIENCE_HEIGHT=$(( AUDIENCE_BOTTOM - AUDIENCE_TOP ))
CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CHROME_PROFILE="$RUNTIME_DIR/audience-chrome-profile"

if [[ -x "$CHROME_BIN" ]]; then
  /usr/bin/nohup "$CHROME_BIN" \
    --user-data-dir="$CHROME_PROFILE" \
    --no-first-run \
    --no-default-browser-check \
    --disable-session-crashed-bubble \
    --app="$BASE_URL/jumbotron" \
    --window-position="$AUDIENCE_LEFT,$AUDIENCE_TOP" \
    --window-size="$AUDIENCE_WIDTH,$AUDIENCE_HEIGHT" \
    >>"$RUNTIME_DIR/chrome-audience.log" 2>&1 &
else
  /usr/bin/open "$BASE_URL/jumbotron"
fi

echo "Smart Buzzer is running at $BASE_URL"
/bin/sleep 2
