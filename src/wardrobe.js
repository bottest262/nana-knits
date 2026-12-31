// The wardrobe keeps one sweater per person as a JSON file on the Sprite's disk.
// The disk survives sleep and restarts, so Nana does too.
import { mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { randomUUID, randomBytes } from 'node:crypto';
import path from 'node:path';
import { MOTIFS, YARNS, checkPixels, pickYarn } from '../public/yarn.js';

export const MAX_ROWS = 60;
const ID = /^[0-9a-f-]{36}$/;
// Things that must never end up in wool.
const SECRET = /\b(pass(word|code|phrase)|pin code|cvv|seed phrase|private key|api key|social security)\b|\b\d{13,19}\b|\b(sk|ghp|xox[bp])[-_][\w-]{10,}/i;

export class Wardrobe {
  constructor(dir) {
    this.dir = dir;
    mkdirSync(dir, { recursive: true });
  }

  static newId() {
    return randomUUID();
  }

  file(id) {
    if (!ID.test(id)) throw new Error('bad sweater id');
    return path.join(this.dir, id + '.json');
  }

  open(id) {
    const f = this.file(id);
    if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
    return { id, born: Date.now(), rows: [], chat: [], nags: [], bell: null, tz: 'UTC', next: 1 };
  }

  save(s) {
    const f = this.file(s.id);
    s.chat = s.chat.slice(-24);
    s.nags = s.nags.filter((n) => !n.done || Date.now() - n.at < 864e5).slice(-30);
    writeFileSync(f + '.tmp', JSON.stringify(s));
    renameSync(f + '.tmp', f);
  }

  burn(id) {
    rmSync(this.file(id), { force: true });
  }

  all() {
    return readdirSync(this.dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((i) => ID.test(i));
  }
}

/** Remember = knit one more row. */
export function knit(s, { memory, motif, pixels, yarn }) {
  const text = String(memory || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  if (text.length < 3) return { error: 'Nothing to knit.' };
  if (SECRET.test(text)) return { error: 'Refused: wool leaks. Never knit passwords, card numbers or keys. Tell them so.' };
  const same = s.rows.find((r) => r.text.toLowerCase() === text.toLowerCase());
  if (same) return { error: `Already knitted as row ${same.id}.` };
  if (s.rows.length >= MAX_ROWS) return { error: 'The sweater reaches the floor. Unravel something first.' };
  const own = checkPixels(pixels);
  const last = s.rows.at(-1)?.yarn;
  const row = {
    id: s.next++,
    text,
    motif: own ? 'custom' : MOTIFS[motif] ? motif : 'heart',
    yarn: YARNS[yarn] && yarn !== last ? yarn : pickYarn(text, last),
    at: Date.now(),
  };
  if (own) row.pixels = own;
  s.rows.push(row);
  return { knitted: row };
}

/** Forget = pull the thread. The row is really gone from the disk. */
export function unravel(s, id) {
  const i = s.rows.findIndex((r) => r.id === Number(id));
  if (i < 0) return { error: `There is no row ${id}.` };
  const [row] = s.rows.splice(i, 1);
  // The chat could still hold what was said about it, so that goes too.
  s.chat = s.chat.filter((m) => !m.rows?.includes(row.id));
  return { unravelled: row };
}

export function setNag(s, { minutes, message }) {
  const m = Number(minutes);
  const text = String(message || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!(m >= 1 && m <= 60 * 24 * 14) || !text) return { error: 'Need a message and 1 minute to 14 days.' };
  if (s.nags.filter((n) => !n.done).length >= 12) return { error: 'Twelve nags are waiting already. Even Nana has limits.' };
  const nag = { id: randomBytes(4).toString('hex'), at: Date.now() + m * 60e3, text, done: false };
  s.nags.push(nag);
  return { nag_set: { text, at: new Date(nag.at).toISOString() } };
}
