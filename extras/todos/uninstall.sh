#!/bin/bash
# Takes the To-dos panel off this Mac: stops its server and removes the panel.
# Your list stays in ~/.threadbear/todos/todos.json unless you pass --delete-list.
set -euo pipefail

LABEL="app.threadbear.todos"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/$LABEL.plist" "$HOME/.threadbear/patches/todos.ts"

DIR="$HOME/.threadbear/todos"
if [ "${1:-}" = "--delete-list" ]; then
  rm -rf "$DIR"
  echo "To-dos removed, list included."
else
  rm -f "$DIR/server.mjs" "$DIR/page.html" "$DIR/server.log" "$DIR/token"
  echo "To-dos removed. Your list is still in $DIR/todos.json."
fi
echo "If you set up the Slack sync, delete its schedule in Threadbear too (ask any thread: \"delete the Sync Slack to-dos schedule\")."
