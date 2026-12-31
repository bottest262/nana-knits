import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Wardrobe, unravel, MAX_ROWS } from './wardrobe.js';
import { talk } from './brain.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, '..', 'public');
const FILES = { '/': 'index.html', '/yarn.js': 'yarn.js', '/loom.js': 'loom.js', '/app.js': 'app.js', '/style.css': 'style.css', '/icon.svg': 'icon.svg', '/og.jpg': 'og.jpg' };
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', jpg: 'image/jpeg' };
const PER_PERSON = Number(process.env.NANA_PER_PERSON || 40); // messages a day for one sweater
const PER_DAY = Number(process.env.NANA_PER_DAY || 600); // messages a day for everybody: Nana is on a pension

const day = () => new Date().toISOString().slice(0, 10);

export function createServer({ dir = process.env.NANA_DIR || path.join(HERE, '..', 'wardrobe'), think = talk } = {}) {
  const wardrobe = new Wardrobe(dir);
  const queue = new Map(); // one thing at a time per sweater
  let today = { day: day(), total: 0, people: new Map() };

  const inTurn = (id, job) => {
    const p = (queue.get(id) || Promise.resolve()).then(job, job);
    const quiet = p.catch(() => {});
    queue.set(id, quiet);
    quiet.then(() => queue.get(id) === quiet && queue.delete(id));
    return p;
  };
  const spend = (id) => {
    if (today.day !== day()) today = { day: day(), total: 0, people: new Map() };
    const n = today.people.get(id) || 0;
    if (n >= PER_PERSON) return 'My fingers need a rest, dear. Come back tomorrow.';
    if (today.total >= PER_DAY) return 'The whole family visited today and I am out of yarn. Tomorrow, dear.';
    today.total++;
    today.people.set(id, n + 1);
    return null;
  };
  const view = (s) => ({ rows: s.rows, chat: s.chat.map(({ role, content }) => ({ role, content })), nags: s.nags.filter((n) => !n.done), note: s.note || null, max: MAX_ROWS });

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://nana');
    const send = (code, body, type = 'application/json') => {
      res.writeHead(code, {
        'content-type': type,
        'cache-control': type === 'application/json' ? 'no-store' : 'public, max-age=300',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
      });
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    try {
      if (req.method === 'GET' && FILES[url.pathname]) {
        const f = FILES[url.pathname];
        return send(200, await readFile(path.join(PUBLIC, f)), TYPES[f.split('.').pop()]);
      }
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { ok: true });
      if (!url.pathname.startsWith('/api/')) return send(404, { error: 'No such pocket.' });

      // The sweater number is the only key to a sweater, so it travels in a header, never in a URL.
      const id = req.headers['x-sweater'];
      if (req.method === 'POST' && url.pathname === '/api/cast-on') return send(200, { id: Wardrobe.newId() });
      if (!/^[0-9a-f-]{36}$/.test(id || '')) return send(400, { error: 'Whose sweater is this?' });

      if (req.method === 'GET' && url.pathname === '/api/sweater') return send(200, view(wardrobe.open(id)));
      if (req.method === 'GET' && url.pathname === '/api/nags') {
        return send(200, await inTurn(id, () => {
          const s = wardrobe.open(id);
          const due = s.nags.filter((n) => !n.done && n.at <= Date.now());
          if (due.length) {
            for (const n of due) n.done = true;
            wardrobe.save(s);
          }
          return { due: due.map((n) => n.text) };
        }));
      }
      if (req.method !== 'POST') return send(405, { error: 'Not like that, dear.' });
      if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(415, { error: 'JSON, dear.' });

      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 8000) return send(413, { error: 'That is a novel, dear. Shorter.' });
      }
      const body = JSON.parse(raw || '{}');

      if (url.pathname === '/api/unravel') {
        return send(200, await inTurn(id, () => {
          const s = wardrobe.open(id);
          const out = unravel(s, body.row);
          if (!out.error) {
            delete s.note; // the note may quote the row
            wardrobe.save(s);
          }
          return { ...out, sweater: view(s) };
        }));
      }
      if (url.pathname === '/api/burn') {
        await inTurn(id, () => wardrobe.burn(id));
        return send(200, { burned: true });
      }
      if (url.pathname === '/api/talk') {
        const text = String(body.text || '').trim().slice(0, 1200);
        if (!text) return send(400, { error: 'Speak up, dear.' });
        const tired = spend(id);
        if (tired) return send(429, { error: tired });
        const out = await inTurn(id, async () => {
          const s = wardrobe.open(id);
          const r = await think(s, text, String(body.clock || new Date().toISOString()).slice(0, 80));
          s.seen = Date.now();
          wardrobe.save(s);
          return { ...r, sweater: view(s) };
        });
        return send(200, out);
      }
      return send(404, { error: 'No such pocket.' });
    } catch (e) {
      if (e instanceof SyntaxError) return send(400, { error: 'I could not read that.' });
      console.error(new Date().toISOString(), e.message);
      return send(502, { error: 'I nodded off in my chair. Try me again in a minute.' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  createServer().listen(port, '0.0.0.0', () => console.log('Nana is in her chair on port ' + port));
}
