#!/usr/bin/env node
// The To-dos panel's store from the command line (extras/todos in the Threadbear repo).
// The Slack sync uses sync-slack; the page (server.mjs) edits the same file.
// Store: ~/.threadbear/todos/todos.json, a list of
//   { id, title, detail?, url?, source: "slack" | "mine", done, added, doneAt? }
//
//   node todos.mjs sync-slack <file.json>   merge Slack's is:todos (a JSON array of
//                                           { id, title, detail?, url?, when? })
//   node todos.mjs add "Buy milk"           add one of your own
//   node todos.mjs done <id> [on|off]       tick (or untick) one
//   node todos.mjs list                     print the store
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const DIR = path.join(os.homedir(), '.threadbear', 'todos');
const STORE = path.join(DIR, 'todos.json');
const DONE_KEEP_DAYS = 7;

const load = () => {
  try { return JSON.parse(fs.readFileSync(STORE, 'utf8')); } catch { return []; }
};
const save = (todos) => {
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = `${STORE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(todos, null, 2) + '\n');
  fs.renameSync(tmp, STORE);
};
const now = () => new Date().toISOString();
const prune = (todos) => {
  const cutoff = Date.now() - DONE_KEEP_DAYS * 864e5;
  return todos.filter((t) => !t.done || !t.doneAt || Date.parse(t.doneAt) > cutoff);
};

const [cmd, ...args] = process.argv.slice(2);
let todos = load();

if (cmd === 'sync-slack') {
  const incoming = JSON.parse(fs.readFileSync(args[0], 'utf8'));
  if (!Array.isArray(incoming)) throw new Error('sync-slack wants a JSON array');
  const byId = new Map(todos.map((t) => [t.id, t]));
  const seen = new Set();
  let added = 0;
  for (const s of incoming) {
    if (!s.id || !s.title) continue;
    const id = s.id.startsWith('slack:') ? s.id : `slack:${s.id}`;
    seen.add(id);
    const old = byId.get(id);
    const fresh = { id, title: String(s.title).slice(0, 200), detail: s.detail, url: s.url, when: s.when, source: 'slack' };
    if (old) Object.assign(old, fresh);
    else { todos.push({ ...fresh, done: false, added: now() }); added++; }
  }
  // Open Slack to-dos that Slack no longer lists were dealt with there: drop them.
  // Ticked ones stay until they age out, so a tick isn't undone by the next sync.
  const before = todos.length;
  todos = todos.filter((t) => t.source !== 'slack' || t.done || seen.has(t.id));
  todos = prune(todos);
  save(todos);
  console.log(`synced: ${incoming.length} from Slack, ${added} new, ${before - todos.length} gone`);
} else if (cmd === 'add') {
  const title = args.join(' ').trim();
  if (!title) throw new Error('add wants a title');
  const t = { id: `mine:${Date.now().toString(36)}`, title, source: 'mine', done: false, added: now() };
  todos.push(t);
  save(todos);
  console.log(`added ${t.id}`);
} else if (cmd === 'done') {
  const [id, state = 'on'] = args;
  const t = todos.find((x) => x.id === id);
  if (!t) throw new Error(`no to-do ${id}`);
  t.done = state !== 'off';
  t.doneAt = t.done ? now() : undefined;
  save(prune(todos));
  console.log(`${id} ${t.done ? 'done' : 'open'}`);
} else if (cmd === 'list' || !cmd) {
  console.log(JSON.stringify(todos, null, 2));
} else {
  throw new Error(`unknown command ${cmd}`);
}
