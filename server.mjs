// Trackarr server: serves the original artifact page from public/, stores its documents in SQLite,
// and reads Jellyfin, Sonarr and Radarr (read-only) for /api/stack. No dependencies beyond Node 24.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { openDb } from './lib/db.mjs';
import { loadStack } from './lib/stack.mjs';
import { details, updates } from './lib/lookup.mjs';

const PUBLIC = join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const STACK_TTL_MS = 60_000;

const db = openDb(process.env.TRACKARR_DB || 'trackarr.db');
if (!db.all().config) {
  const starter = JSON.parse(await readFile(join(import.meta.dirname, 'lib/starter-config.json'), 'utf8'));
  db.put('config', 'main', { ...starter, updated: new Date().toISOString().slice(0, 10) });
}

function required(name) {
  if (!process.env[name]) { console.error(`Set ${name} (see .env.example).`); process.exit(1); }
  return process.env[name];
}
const stackCfg = {
  jellyfinUrl: process.env.JELLYFIN_URL || 'http://127.0.0.1:8096',
  jellyfinUser: process.env.JELLYFIN_USER || '',
  sonarrUrl: process.env.SONARR_URL || 'http://127.0.0.1:8989',
  radarrUrl: process.env.RADARR_URL || 'http://127.0.0.1:7878',
  jellyfinKey: required('JELLYFIN_KEY'),
  sonarrKey: required('SONARR_API_KEY'),
  radarrKey: required('RADARR_API_KEY'),
};
// Where a browser reaches Jellyfin, which can differ from where this server does (a container name, say).
const jellyfinPublicUrl = process.env.JELLYFIN_PUBLIC_URL || stackCfg.jellyfinUrl;
let stackCache = null;

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function getStack() {
  if (stackCache && Date.now() - stackCache.at < STACK_TTL_MS) return stackCache.data;
  const data = { ...await loadStack(stackCfg), jellyfinUrl: jellyfinPublicUrl };
  stackCache = { at: Date.now(), data };
  return data;
}

async function sendLookup(res, run) {
  try { return send(res, 200, await run()); }
  catch (e) { console.error('lookup:', e); return send(res, 502, { error: String(e.message || e) }); }
}

// Document paths are "<collection>/<id>", the same paths the artifact's db.doc() used.
const DOC_PATH = /^\/api\/doc\/(shows|discover|config)\/([^/]+)$/;

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  if (p === '/api/rev' && req.method === 'GET') return send(res, 200, { rev: db.rev() });
  if (p === '/api/db' && req.method === 'GET') return send(res, 200, db.all());
  const m = DOC_PATH.exec(p);
  if (m) {
    const [, coll, id] = m;
    if (req.method === 'PUT') { db.put(coll, decodeURIComponent(id), await readBody(req)); return send(res, 200, { rev: db.rev() }); }
    if (req.method === 'DELETE') { db.del(coll, decodeURIComponent(id)); return send(res, 200, { rev: db.rev() }); }
    return send(res, 405, { error: 'method' });
  }
  if (p === '/api/stack' && req.method === 'GET') {
    try { return send(res, 200, await getStack()); }
    catch (e) { console.error('stack:', e); return send(res, 502, { error: String(e.message || e) }); }
  }
  if (p === '/api/lookup' && req.method === 'POST') {
    const q = await readBody(req);
    if (typeof q.title !== 'string' || !q.title.trim()) return send(res, 400, { error: 'title required' });
    return sendLookup(res, () => details(stackCfg, q));
  }
  if (p === '/api/updates' && req.method === 'POST') {
    const { shows } = await readBody(req);
    if (!Array.isArray(shows)) return send(res, 400, { error: 'shows required' });
    return sendLookup(res, () => updates(stackCfg, shows));
  }
  if (p.startsWith('/api/')) return send(res, 404, { error: 'not found' });

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method' });
  const rel = normalize(p === '/' ? '/index.html' : decodeURIComponent(p));
  if (rel.includes('..')) return send(res, 400, { error: 'bad path' });
  try {
    const body = await readFile(join(PUBLIC, rel));
    return send(res, 200, body, TYPES[extname(rel)] || 'application/octet-stream');
  } catch {
    return send(res, 404, 'Not found', 'text/plain');
  }
}

const server = createServer((req, res) => {
  handle(req, res).catch((e) => { console.error(e); if (!res.headersSent) send(res, 500, { error: 'server error' }); });
});
const port = Number(process.env.PORT || 8075), host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => console.log(`trackarr on http://${host}:${port}`));
