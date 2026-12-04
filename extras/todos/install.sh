#!/bin/bash
# Installs the To-dos panel for this Mac's Threadbear (see README.md):
#   ~/.threadbear/todos/            the page, its server, the CLI and your list
#   ~/.threadbear/patches/todos.ts  the panel on every thread's rail
#   ~/Library/LaunchAgents/app.threadbear.todos.plist  keeps the page's server up
# Safe to run again to update: your list and key are kept.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
DIR="$HOME/.threadbear/todos"
PATCHES="$HOME/.threadbear/patches"
LABEL="app.threadbear.todos"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
PORT=6439

NODE="$(command -v node || true)"
[ -n "$NODE" ] || { echo "Node isn't on your PATH; install Node 22 or later first." >&2; exit 1; }
NODE="$(cd "$(dirname "$NODE")" && pwd -P)/$(basename "$NODE")"

if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1 && ! launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1; then
  echo "Port $PORT is already in use by something else, so the page can't run there." >&2
  exit 1
fi

mkdir -p "$DIR" "$PATCHES" "$HOME/Library/LaunchAgents"
cp "$HERE/server.mjs" "$HERE/page.html" "$HERE/todos.mjs" "$DIR/"
cp "$HERE/patch.ts" "$PATCHES/todos.ts"
[ -f "$DIR/todos.json" ] || echo "[]" > "$DIR/todos.json"
# The page's key, made here so the panel's patch can read it on its first load.
[ -f "$DIR/token" ] || (umask 077 && openssl rand -hex 24 > "$DIR/token")

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>$NODE</string><string>$DIR/server.mjs</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$DIR/server.log</string>
  <key>StandardErrorPath</key><string>$DIR/server.log</string>
</dict>
</plist>
EOF

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fs -o /dev/null "http://127.0.0.1:$PORT/?t=$(cat "$DIR/token")"; then
    echo "To-dos installed. Open the To-dos panel (checklist icon) on any thread's rail in Threadbear."
    exit 0
  fi
  sleep 0.5
done
echo "Installed, but the page didn't answer yet; see $DIR/server.log" >&2
exit 1
