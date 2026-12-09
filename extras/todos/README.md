# To-dos panel

A to-do list in a panel beside every Threadbear thread, with your Slack to-dos
synced in automatically.

- Type in the box at the top and press Return to add one.
- Click the circle to tick it off: it gets a check, is struck through and moves
  to **Done** (click the heading to fold it). Done items drop off after 7 days.
- Double-click a title to edit it; hover one of your own for **×** to delete it.
- Slack to-dos (Slack's own **To-dos**, the `is:todos` search) come in under
  **From Slack** with a **↗** link to the message. One Slack no longer lists
  goes away at the next sync. Ticking one here doesn't change it in Slack.
- The panel's rail button shows how many are open.

It's a [Threadbear patch](../../docs/protocol/patches.md) plus a tiny page
server; nothing in Threadbear itself changes.

## Install

Needs macOS, Threadbear and Node 22 or later.

```sh
./extras/todos/install.sh
```

That copies the files into `~/.threadbear/todos/` and the panel into
`~/.threadbear/patches/todos.ts` (patches there apply to every thread and are
trusted without asking), and adds a LaunchAgent,
`~/Library/LaunchAgents/app.threadbear.todos.plist`, that keeps the page's
server running and starts it at login. Run it again after pulling to update;
your list is kept.

The server listens on `127.0.0.1:6439`, so only your Mac can reach it, and
every request needs the random key in `~/.threadbear/todos/token`, so other web
pages open in your browser can't read or change your list.

## Sync your Slack to-dos

This needs the Slack connector signed in on claude.ai (Settings > Connectors)
for the login your threads run on. Then ask any Threadbear thread:

> Schedule a message with new_thread: true, cron "0 8-18/2 * * 1-5", effort low
> and title "Sync Slack to-dos", whose text is the contents of
> extras/todos/slack-sync.md.

Every two hours from 8 to 6 on weekdays, a short thread searches Slack, turns
each to-do into a one-line action, merges them in with
`todos.mjs sync-slack`, and archives itself. Change the cron to taste. Each run
is a small agent turn, so it uses a little of your plan.

## From the command line

```sh
node ~/.threadbear/todos/todos.mjs add "Book flights"
node ~/.threadbear/todos/todos.mjs list
```

## Uninstall

```sh
./extras/todos/uninstall.sh                # keeps your list
./extras/todos/uninstall.sh --delete-list  # removes it too
```

and delete the Sync Slack to-dos schedule, if you made one.

## Files

| File | What it is |
| --- | --- |
| `patch.ts` | The panel: a page panel, with the open count as its badge and the first few in Highlights |
| `server.mjs` | Serves `page.html` and a small JSON API over `todos.json` |
| `page.html` | The list itself (follows light and dark mode) |
| `todos.mjs` | The same list from the command line; the Slack sync uses `sync-slack` |
| `slack-sync.md` | The scheduled sync's instructions |
| `install.sh`, `uninstall.sh` | Set it up or take it off |
