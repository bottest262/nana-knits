// The yarn basket: every motif Nana can knit and every colour nobody asked for.
// Shared by the server (to check what the model asks for) and the page (to draw it).
// A motif is 7 rows tall. '.' is the background, a/b/c are the yarns of the chosen set.

export const MOTIFS = {
  truck: ['...........', '.aaaaaa....', '.aaaaaabb..', '.aaaaaabcb.', '.aaaaaabbb.', '..cc...cc..', '...........'],
  moon: ['..aaa..', '.aa....', 'aa....b', 'aa.....', 'aa..b..', '.aa....', '..aaa..'],
  tree: ['...b...', '...a...', '..aaa..', '..aca..', '.aaaaa.', '.acaca.', '...b...'],
  heart: ['.......', '.aa.aa.', 'aaaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'],
  star: ['...a...', '...a...', 'aaaaaaa', '.aabaa.', '..aaa..', '.aa.aa.', '.a...a.'],
  cat: ['........', 'a....a..', 'aa..aa..', 'aaaaaa..', 'abaaba.a', 'aacaaa.a', '.aaaaaa.'],
  dog: ['.........', '.aa......', 'abaa....a', 'caaaaaaaa', '..aaaaaa.', '..a..a.a.', '..a..a.a.'],
  fish: ['........', 'a..aaa..', 'aaaaaba.', 'aaaaaaaa', 'aaaaaaa.', 'a..aaa..', '........'],
  cup: ['.b..b...', '..b..b..', 'aaaaaa..', 'aaaaaaa.', 'aaaaa.a.', 'aaaaaa..', '.aaaa...'],
  onion: ['..b.b..', '...b...', '..aaa..', '.acaca.', 'aacacaa', '.acaca.', '..aaa..'],
  phone: ['.aaaaa.', '.abbba.', '.abbba.', '.abbba.', '.aaaaa.', '.aacaa.', '.aaaaa.'],
  house: ['...a...', '..aaa..', '.aaaaa.', 'aaaaaaa', '.bbbbb.', '.bcbcb.', '.bcbbb.'],
  snowflake: ['a..a..a', '.a.a.a.', '..aaa..', 'aaabaaa', '..aaa..', '.a.a.a.', 'a..a..a'],
  gift: ['.bb.bb.', '...b...', 'aaabaaa', 'aaabaaa', 'bbbbbbb', 'aaabaaa', 'aaabaaa'],
  music: ['..aaaaa', '..a...a', '..a...a', '..a...a', 'aaa.aaa', 'aaa.aaa', '.......'],
  sleep: ['aaaa....', '..a.....', '.a..bbb.', 'aaaa..b.', '.....b..', '....bbb.', '........'],
  money: ['...b...', '..aaaa.', '.a.b...', '..aaa..', '...b.a.', '.aaaa..', '...b...'],
  skull: ['.aaaaa.', 'aaaaaaa', 'abbabba', 'abbabba', 'aaabaaa', '.aaaaa.', '.a.a.a.'],
  flower: ['..bbb..', '.bbabb.', '..bbb..', '...c...', '.c.c.c.', '..ccc..', '...c...'],
  pizza: ['aaaaaaa', 'bbbbbbb', '.bcbbb.', '.bbbcb.', '..bbb..', '..bcb..', '...b...'],
  clock: ['..aaa..', '.abbba.', 'abbcbba', 'abbccba', 'abbbbba', '.abbba.', '..aaa..'],
  bug: ['a.....a', '.a.b.a.', '..bbb..', 'aabcbaa', '..bbb..', '.abcba.', 'a..b..a'],
  sock: ['.aaaa..', '.bbbb..', '.aaaa..', '.aaaa..', '.aaaaa.', '.aaaaac', '..aaaac'],
  book: ['........', 'aaa.aaa.', 'abbabba.', 'abbabba.', 'abbabba.', 'aaaaaaa.', '...a....'],
  person: ['..bbb..', '..bbb..', '.aaaaa.', 'a.aaa.a', '..aaa..', '..c.c..', '..c.c..'],
  bike: ['.........', '...a..aa.', '...aaaa..', '.bb.a.bb.', 'b..bab..b', 'b..b.b..b', '.bb...bb.'],
};

// ground = background yarn, a/b/c = motif yarns, edge = the little dotted border.
export const YARNS = {
  'Office Party': { ground: '#c8102e', a: '#f7f3e3', b: '#1fa34a', c: '#ffd23f', edge: '#1fa34a' },
  'Mustard Regret': { ground: '#c98f0a', a: '#5b1a6b', b: '#f05a28', c: '#fff1c1', edge: '#5b1a6b' },
  'Nuclear Mint': { ground: '#0fae7d', a: '#ff3ea5', b: '#fff7d6', c: '#2b2d8f', edge: '#ff3ea5' },
  'Divorce Teal': { ground: '#0b6e78', a: '#ffb400', b: '#ff5a5f', c: '#e9fbff', edge: '#ffb400' },
  'Toxic Cranberry': { ground: '#7a0f3c', a: '#a8e10c', b: '#ff9bd2', c: '#fff', edge: '#a8e10c' },
  "Grandpa's Sofa": { ground: '#7b4a1e', a: '#f2a541', b: '#5c8d3a', c: '#f6e2b8', edge: '#5c8d3a' },
  'Eggnog Incident': { ground: '#f3dfa2', a: '#b3202a', b: '#177245', c: '#6b3f1d', edge: '#b3202a' },
  'Grape Emergency': { ground: '#5a2ca0', a: '#ffe600', b: '#ff6f3c', c: '#b9f3ff', edge: '#ff6f3c' },
  'Flamingo Lawsuit': { ground: '#ff5fa2', a: '#0a3d2c', b: '#fff04d', c: '#fff', edge: '#0a3d2c' },
  'Wet Reindeer': { ground: '#4c5b61', a: '#e63946', b: '#f1faee', c: '#e9a23b', edge: '#e63946' },
};

export const MOTIF_NAMES = Object.keys(MOTIFS);
export const YARN_NAMES = Object.keys(YARNS);

/** Accepts a home-made motif only if it is really knittable: 7 rows, 5-13 wide, known yarns. */
export function checkPixels(rows) {
  if (!Array.isArray(rows) || rows.length !== 7) return null;
  const w = String(rows[0]).length;
  if (w < 5 || w > 13) return null;
  if (!rows.every((r) => typeof r === 'string' && r.length === w && /^[.abc]+$/.test(r))) return null;
  const inked = rows.join('').replace(/\./g, '').length;
  return inked >= 6 && inked < w * 7 ? rows : null;
}

/** Same text, same yarn. Never the same yarn as the row above: Nana has standards. */
export function pickYarn(text, previous) {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  let i = h % YARN_NAMES.length;
  if (YARN_NAMES[i] === previous) i = (i + 1) % YARN_NAMES.length;
  return YARN_NAMES[i];
}
