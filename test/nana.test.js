import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MOTIFS, YARNS, checkPixels } from '../public/yarn.js';
import { Wardrobe, knit, unravel, setNag, MAX_ROWS } from '../src/wardrobe.js';
import { talk } from '../src/brain.js';
import { createServer } from '../src/server.js';

process.env.NANA_LLM_URL = 'http://gateway.test/chat/completions';
const box = () => new Wardrobe(mkdtempSync(path.join(tmpdir(), 'nana-')));
const answers = (...list) => {
  const seen = [];
  const f = async (url, o) => {
    seen.push(JSON.parse(o.body));
    return new Response(JSON.stringify({ choices: [{ message: list.shift() }] }));
  };
  f.seen = seen;
  return f;
};
const call = (name, args, id = 'c1') => ({ id, type: 'function', function: { name, arguments: JSON.stringify(args) } });

test('every motif is knittable and every yarn complete', () => {
  for (const [name, art] of Object.entries(MOTIFS)) assert.ok(checkPixels(art), name);
  for (const y of Object.values(YARNS)) for (const k of ['ground', 'a', 'b', 'c', 'edge']) assert.match(y[k], /^#/);
});

test('a memory survives on disk and is really gone after unravelling', () => {
  const w = box();
  const id = Wardrobe.newId();
  const s = w.open(id);
  knit(s, { memory: 'Has a cat called Biscuit', motif: 'cat', yarn: 'Nuclear Mint' });
  s.chat.push({ role: 'user', content: 'my cat Biscuit', rows: [1] }, { role: 'user', content: 'hello', rows: [] });
  w.save(s);
  const again = w.open(id);
  assert.equal(again.rows[0].text, 'Has a cat called Biscuit');
  unravel(again, 1);
  w.save(again);
  assert.ok(!JSON.stringify(w.open(id)).includes('Biscuit'));
  assert.equal(w.open(id).chat.length, 1);
  w.burn(id);
  assert.deepEqual(w.all(), []);
});

test('no secrets in wool, no duplicates, no two same yarns in a row, and it ends somewhere', () => {
  const s = box().open(Wardrobe.newId());
  assert.match(knit(s, { memory: 'Password is hunter2', motif: 'cat' }).error, /Refused/);
  assert.match(knit(s, { memory: 'Card 4111111111111111', motif: 'cat' }).error, /Refused/);
  knit(s, { memory: 'Likes tea', motif: 'cup', yarn: 'Divorce Teal' });
  assert.ok(knit(s, { memory: 'likes TEA', motif: 'cup' }).error);
  assert.notEqual(knit(s, { memory: 'Hates tea bags', motif: 'cup', yarn: 'Divorce Teal' }).knitted.yarn, 'Divorce Teal');
  for (let i = 0; i < 100; i++) knit(s, { memory: 'Fact ' + i, motif: 'star' });
  assert.equal(s.rows.length, MAX_ROWS);
});

test('home-made pictures are checked', () => {
  assert.equal(checkPixels(['aaaaa']), null);
  assert.equal(checkPixels(Array(7).fill('aaaa<')), null);
  assert.equal(checkPixels(Array(7).fill('.....')), null);
  const s = box().open(Wardrobe.newId());
  const pixels = ['..a..', '.aaa.', 'aabaa', 'aaaaa', '.aaa.', '..a..', '..a..'];
  assert.equal(knit(s, { memory: 'Owns a kite', motif: 'star', pixels }).knitted.motif, 'custom');
});

test('nags need a sane time', () => {
  const s = box().open(Wardrobe.newId());
  assert.ok(setNag(s, { minutes: 0, message: 'x' }).error);
  assert.ok(setNag(s, { minutes: 5, message: 'Call your mother' }).nag_set);
});

test('Nana knits through the gateway, without any key', async () => {
  const s = box().open(Wardrobe.newId());
  const f = answers(
    { content: '', tool_calls: [call('knit_memory', { memory: 'Loads trucks at night', motif: 'truck', yarn: 'Office Party' }), { id: 'c2', type: 'function', function: { name: 'knit_memory', arguments: '{oops' } }] },
    { content: 'Trucks at night! Eat something.' },
  );
  const r = await talk(s, 'I load trucks at night', 'now', f);
  assert.equal(r.reply, 'Trucks at night! Eat something.');
  assert.equal(s.rows[0].motif, 'truck');
  assert.equal(r.done.length, 1);
  assert.equal(f.seen[1].messages.filter((m) => m.role === 'tool').length, 2);
  const g = answers({ content: 'You load trucks.' });
  await talk(s, 'what do I do?', 'now', g);
  assert.match(g.seen[0].messages[0].content, /row 1: Loads trucks at night/);
});

test('the server keeps sweaters apart and says no politely', async (t) => {
  const srv = createServer({
    dir: mkdtempSync(path.join(tmpdir(), 'nana-')),
    think: async (s, text) => {
      if (text === 'crash') throw new Error('gateway 500');
      const out = knit(s, { memory: text, motif: 'star' });
      return { reply: 'ok', done: [out] };
    },
  });
  await new Promise((r) => srv.listen(0, r));
  t.after(() => srv.close());
  const at = 'http://127.0.0.1:' + srv.address().port;
  const post = (p, id, body, type = 'application/json') => fetch(at + p, { method: 'POST', headers: { 'content-type': type, ...(id ? { 'x-sweater': id } : {}) }, body: JSON.stringify(body) });
  const a = (await (await post('/api/cast-on')).json()).id;
  const b = (await (await post('/api/cast-on')).json()).id;
  const both = await Promise.all([post('/api/talk', a, { text: 'First fact' }), post('/api/talk', a, { text: 'Second fact' })]);
  assert.ok(both.every((r) => r.status === 200));
  const see = async (id) => (await fetch(at + '/api/sweater', { headers: { 'x-sweater': id } })).json();
  assert.equal((await see(a)).rows.length, 2);
  assert.equal((await see(b)).rows.length, 0);
  assert.equal((await post('/api/talk', '../../etc/passwd', { text: 'x' })).status, 400);
  assert.equal((await post('/api/talk', a, { text: 'x' }, 'text/plain')).status, 415);
  assert.equal((await post('/api/talk', a, { text: 'crash' })).status, 502);
  assert.equal((await post('/api/talk', a, { text: 'y'.repeat(9000) })).status, 413);
  assert.equal((await fetch(at + '/src/brain.js')).status, 404);
  await post('/api/burn', a, {});
  assert.equal((await see(a)).rows.length, 0);
  let last;
  for (let i = 0; i < 41; i++) last = await post('/api/talk', b, { text: 'fact number ' + i });
  assert.equal(last.status, 429);
});
