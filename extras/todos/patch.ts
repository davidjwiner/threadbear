// To-dos (extras/todos in the Threadbear repo; install.sh puts this file at
// ~/.threadbear/patches/todos.ts). A panel on every thread's rail showing a page
// served by ~/.threadbear/todos/server.mjs, kept up by
// ~/Library/LaunchAgents/app.threadbear.todos.plist. Store: ~/.threadbear/todos/todos.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DIR = path.join(os.homedir(), '.threadbear', 'todos');
const STORE = path.join(DIR, 'todos.json');
const TOKEN = (() => { try { return fs.readFileSync(path.join(DIR, 'token'), 'utf8').trim(); } catch { return ''; } })();

type Todo = { title: string; done: boolean };
const open = (): Todo[] => {
  try { return (JSON.parse(fs.readFileSync(STORE, 'utf8')) as Todo[]).filter((t) => !t.done); } catch { return []; }
};

export default {
  icon: 'checklist',
  panels: [{
    title: 'To-dos',
    icon: 'checklist',
    url: `http://127.0.0.1:6439/?t=${TOKEN}`,
    note: 'Slack to-dos sync every couple of hours on weekdays.',
    badge: () => open().length,
    summary: () => {
      const o = open();
      return o.length ? [`${o.length} open`, ...o.slice(0, 3).map((t) => t.title)] : ['Nothing open'];
    },
  }],
};
