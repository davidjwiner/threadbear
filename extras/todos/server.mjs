#!/usr/bin/env node
// The page behind Threadbear's To-dos panel: http://127.0.0.1:6439/?t=<token>.
// Kept running by ~/Library/LaunchAgents/app.threadbear.todos.plist (install.sh).
// Same store as todos.mjs (todos.json); the Slack sync writes it, this page reads
// it every few seconds. Only this Mac can reach it, and every request needs the
// token in ~/.threadbear/todos/token, so other web pages can't read or change it.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

const PORT = 6439;
const DIR = path.join(os.homedir(), '.threadbear', 'todos');
const STORE = path.join(DIR, 'todos.json');
const TOKEN_FILE = path.join(DIR, 'token');
const PAGE = path.join(DIR, 'page.html');
const DONE_KEEP_DAYS = 7;

fs.mkdirSync(DIR, { recursive: true });
if (!fs.existsSync(TOKEN_FILE)) fs.writeFileSync(TOKEN_FILE, crypto.randomBytes(24).toString('hex'), { mode: 0o600 });
const TOKEN = fs.readFileSync(TOKEN_FILE, 'utf8').trim();

const load = () => { try { return JSON.parse(fs.readFileSync(STORE, 'utf8')); } catch { return []; } };
const save = (todos) => {
  const cutoff = Date.now() - DONE_KEEP_DAYS * 864e5;
  todos = todos.filter((t) => !t.done || !t.doneAt || Date.parse(t.doneAt) > cutoff);
  const tmp = `${STORE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(todos, null, 2) + '\n');
  fs.renameSync(tmp, STORE);
  return todos;
};
const now = () => new Date().toISOString();

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-frame-options': 'SAMEORIGIN' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};
const sameToken = (t) => typeof t === 'string' && t.length === TOKEN.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(TOKEN));

const readJson = (req) => new Promise((resolve, reject) => {
  let raw = '';
  req.on('data', (c) => { raw += c; if (raw.length > 1e5) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (e) { reject(e); } });
});

http.createServer(async (req, res) => {
  try {
    // Only this address: a page on another site renamed to point here (DNS rebinding) gets nothing.
    if (req.headers.host !== `127.0.0.1:${PORT}` && req.headers.host !== `localhost:${PORT}`) return send(res, 403, { error: 'bad host' });
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    if (req.method === 'GET' && url.pathname === '/') {
      if (!sameToken(url.searchParams.get('t'))) return send(res, 403, 'Wrong or missing key.', 'text/plain');
      return send(res, 200, fs.readFileSync(PAGE, 'utf8'), 'text/html; charset=utf-8');
    }
    // The API takes its key in a header and JSON bodies, so a browser won't send it cross-site.
    if (!sameToken(req.headers['x-todos-key'])) return send(res, 403, { error: 'bad key' });
    if (req.method === 'GET' && url.pathname === '/api/todos') return send(res, 200, load());
    if (req.method !== 'POST') return send(res, 404, { error: 'not found' });
    if (!String(req.headers['content-type']).startsWith('application/json')) return send(res, 415, { error: 'json only' });
    const body = await readJson(req);
    let todos = load();
    if (url.pathname === '/api/add') {
      const title = String(body.title ?? '').trim().slice(0, 200);
      if (!title) return send(res, 400, { error: 'empty' });
      todos.push({ id: `mine:${Date.now().toString(36)}`, title, source: 'mine', done: false, added: now() });
    } else if (url.pathname === '/api/toggle') {
      const t = todos.find((x) => x.id === body.id);
      if (!t) return send(res, 404, { error: 'no such to-do' });
      t.done = !!body.done;
      t.doneAt = t.done ? now() : undefined;
    } else if (url.pathname === '/api/delete') {
      const t = todos.find((x) => x.id === body.id);
      if (!t || t.source !== 'mine') return send(res, 400, { error: 'only your own to-dos can be deleted' });
      todos = todos.filter((x) => x.id !== body.id);
    } else if (url.pathname === '/api/rename') {
      const t = todos.find((x) => x.id === body.id);
      const title = String(body.title ?? '').trim().slice(0, 200);
      if (!t || !title) return send(res, 400, { error: 'bad rename' });
      t.title = title;
    } else {
      return send(res, 404, { error: 'not found' });
    }
    return send(res, 200, save(todos));
  } catch (e) {
    return send(res, 500, { error: String(e?.message ?? e) });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`To-dos page on http://127.0.0.1:${PORT}/`));
