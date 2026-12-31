import { MOTIFS, YARNS } from './yarn.js';
import { Loom, tackiness } from './loom.js';

const $ = (id) => document.getElementById(id);
const loom = new Loom($('loom'));
let mine = { rows: [], chat: [], nags: [], note: null };
let showing = localStorage.getItem('sweater') ? 'mine' : 'sample'; // first-time visitors see a finished one
let busy = false;
let audio = null;

// A pretend grandchild, so nobody has to wait for a full sweater.
const SAMPLE = [
  ['Loads trucks on the night shift', 'truck', 'Office Party'],
  ['Eats instant noodles at 6 in the morning', 'cup', 'Mustard Regret'],
  ['Cat is called Biscuit and bites', 'cat', 'Flamingo Lawsuit'],
  ['Afraid of the dentist', 'skull', 'Toxic Cranberry'],
  ['Learning the trumpet, sorry neighbours', 'music', 'Nuclear Mint'],
  ['Mum lives far away. Call on Sundays', 'phone', 'Divorce Teal'],
  ['Wants to grow onions on the balcony', 'onion', 'Grape Emergency'],
  ['Always one sock missing', 'sock', 'Eggnog Incident'],
].map(([text, motif, yarn], i) => ({ id: i + 1, text, motif, yarn }));

const rowsNow = () => (showing === 'sample' ? SAMPLE : mine.rows);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, body) {
  let id = localStorage.getItem('sweater');
  if (!id) {
    id = (await (await fetch('/api/cast-on', { method: 'POST' })).json()).id;
    localStorage.setItem('sweater', id);
  }
  const res = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-sweater': id, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
  });
  const out = await res.json().catch(() => ({ error: 'The line went dead. Try again.' }));
  if (!res.ok) throw new Error(out.error || 'Something came loose. Try again.');
  return out;
}

const say = (text) => ($('bubble').textContent = text);
const setBusy = (on) => {
  busy = on;
  document.body.classList.toggle('busy', on);
  $('send').disabled = on;
};

function bell(notes = [880, 1174, 1568], gap = 0.09) {
  if (!audio) return;
  notes.forEach((f, i) => {
    const t = audio.currentTime + i * gap;
    for (const [mult, vol] of [[1, 0.12], [2.76, 0.05], [5.4, 0.02]]) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = f * mult;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7 / mult);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.8);
    }
  });
}

const VERDICTS = [[1, 'Barely a collar'], [25, 'Mildly embarrassing'], [45, 'Do not wear near horses'], [65, 'Banned from the office'], [85, 'A crime in three countries'], [101, 'Perfect. Nana is crying']];

function details() {
  const rows = rowsNow();
  const t = tackiness(rows);
  $('tag').textContent = showing === 'sample' ? 'Sample sweater' : 'Tackiness: ' + t + '%';
  const small = document.createElement('small');
  small.textContent = showing === 'sample' ? 'Made for a grandchild who does not exist' : VERDICTS.find(([top]) => t < top)[1];
  $('tag').append(small);
  $('loom').setAttribute('aria-label', rows.length ? `Sweater with ${rows.length} rows: ${rows.map((r) => r.text).join('; ')}` : 'Only a collar and a hem so far');

  $('rows').replaceChildren(...(rows.length ? rows.map(line) : [empty()]));
  $('sample').textContent = showing === 'sample' ? 'Back to my sweater' : 'Show a finished one';
  $('starters').hidden = mine.rows.length > 0 || mine.chat.length > 0;

  const note = showing === 'mine' && mine.note;
  $('note').hidden = !note;
  if (note) {
    const b = document.createElement('b');
    b.textContent = 'Pinned to your collar last night';
    $('note').replaceChildren(b, note.text);
  }
  $('log').replaceChildren(...mine.chat.map((m) => {
    const p = document.createElement('p');
    p.className = m.role === 'user' ? 'me' : '';
    p.textContent = (m.role === 'user' ? 'You: ' : 'Nana: ') + m.content;
    return p;
  }));
  nags();
}

function empty() {
  const li = document.createElement('li');
  li.className = 'none';
  li.textContent = 'Nothing yet. Tell her something and she will reach for the wool.';
  return li;
}

function line(r) {
  const li = document.createElement('li');
  const c = document.createElement('canvas');
  const art = r.pixels || MOTIFS[r.motif] || MOTIFS.heart;
  const yarn = YARNS[r.yarn] || YARNS['Office Party'];
  c.width = art[0].length + 2;
  c.height = 9;
  const g = c.getContext('2d');
  g.fillStyle = yarn.ground;
  g.fillRect(0, 0, 99, 9);
  art.forEach((l, y) => [...l].forEach((ch, x) => ch !== '.' && ((g.fillStyle = yarn[ch]), g.fillRect(x + 1, y + 1, 1, 1))));
  const span = document.createElement('span');
  span.textContent = r.text;
  li.append(c, span);
  if (showing === 'mine') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Pull';
    b.setAttribute('aria-label', 'Pull this row: ' + r.text);
    b.onclick = () => pull(r.id);
    li.append(b);
  }
  return li;
}

function draw() {
  const width = Math.min(620, $('loom').parentElement.clientWidth);
  loom.draw(rowsNow(), width);
  $('pick').hidden = true;
  details();
}

// On a phone the sweater hangs below the chat: bring it into view while the needles move.
function look() {
  const box = $('loom').getBoundingClientRect();
  if (box.bottom > innerHeight) $('loom').parentElement.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

async function pull(id) {
  if (busy) return;
  const index = mine.rows.findIndex((r) => r.id === id);
  if (index < 0) return;
  setBusy(true);
  $('pick').hidden = true;
  try {
    const out = await api('unravel', { row: id });
    bell([1568, 1174, 880, 587], 0.12);
    await loom.pull(index, out.sweater.rows, 1100);
    mine = out.sweater;
    draw();
    say('Gone. I pulled the thread and I do not know what it said any more.');
  } catch (e) {
    say(e.message);
  }
  setBusy(false);
}

async function tell(text) {
  if (busy || !text.trim()) return;
  if (showing === 'sample') {
    showing = 'mine';
    draw();
  }
  setBusy(true);
  say('click click click…');
  try {
    const before = mine.rows;
    const out = await api('talk', { text, clock: new Date().toString() });
    $('say').value = '';
    grow();
    say(out.reply);
    let rows = before;
    if (out.done.some((d) => d.knitted || d.unravelled)) look();
    for (const d of out.done) {
      if (d.unravelled) {
        const i = rows.findIndex((r) => r.id === d.unravelled.id);
        if (i >= 0) {
          const rest = rows.filter((r) => r.id !== d.unravelled.id);
          await loom.pull(i, rest, 900);
          rows = rest;
        }
      }
      if (d.knitted) {
        rows = [...rows, d.knitted];
        bell();
        await loom.knitLast(rows, 1900);
      }
    }
    mine = out.sweater;
    draw();
  } catch (e) {
    say(e.message);
  }
  setBusy(false);
}

// Nags ring from this page, so the Sprite can sleep until then.
const timers = new Map();
function nags() {
  const box = $('nags');
  box.hidden = !mine.nags.length;
  box.replaceChildren(...mine.nags.map((n) => {
    const p = document.createElement('p');
    const a = document.createElement('a');
    const when = new Date(n.at);
    p.textContent = `Nana will nag you ${when.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}: ${n.text} `;
    a.textContent = 'Put it in my calendar';
    a.download = 'nana.ics';
    a.href = URL.createObjectURL(new Blob([ics(n)], { type: 'text/calendar' }));
    p.append(a);
    return p;
  }));
  for (const n of mine.nags) {
    const left = n.at - Date.now();
    if (!timers.has(n.id) && left < 2 ** 31) timers.set(n.id, setTimeout(ring, Math.max(500, left + 400)));
  }
}
async function ring() {
  try {
    const { due } = await api('nags');
    if (!due.length) return;
    mine.nags = (await api('sweater')).nags;
    say(due.join(' '));
    bell([1568, 1568, 1568, 2093], 0.16);
    const title = document.title;
    document.title = 'Nana is calling';
    nags();
    await wait(15000);
    document.title = title;
  } catch {
    setTimeout(ring, 20000);
  }
}
function ics(n) {
  const t = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
  const text = n.text.replace(/([\\,;])/g, '\\$1');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nana Knits//EN', 'BEGIN:VEVENT', `UID:${n.id}@nana-knits`, `DTSTAMP:${t(Date.now())}`, `DTSTART:${t(n.at)}`, `DTEND:${t(n.at + 6e5)}`, `SUMMARY:Nana says: ${text}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Nana', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

const grow = () => {
  const t = $('say');
  t.style.height = 'auto';
  t.style.height = Math.min(160, t.scrollHeight + 6) + 'px';
};

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  tell($('say').value);
});
$('say').addEventListener('input', grow);
$('say').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    tell($('say').value);
  }
});
for (const b of $('starters').children) b.onclick = () => tell(b.textContent);

$('loom').addEventListener('click', (e) => {
  const box = $('loom').getBoundingClientRect();
  const i = loom.rowAt(e.clientX - box.left, e.clientY - box.top);
  const pick = $('pick');
  if (i === null || busy) return (pick.hidden = true);
  const row = rowsNow()[i];
  const p = document.createElement('p');
  p.textContent = row.text;
  const div = document.createElement('div');
  if (showing === 'mine') {
    const cut = document.createElement('button');
    cut.textContent = 'Pull the thread';
    cut.onclick = () => pull(row.id);
    div.append(cut);
  }
  const keep = document.createElement('button');
  keep.textContent = 'Keep it';
  keep.onclick = () => (pick.hidden = true);
  div.append(keep);
  pick.replaceChildren(p, div);
  const at = loom.bandBox(i);
  pick.style.top = at.top + at.height + 6 + 'px';
  pick.hidden = false;
});

$('sample').onclick = () => {
  if (busy) return;
  showing = showing === 'sample' ? 'mine' : 'sample';
  draw();
};
$('bells').onclick = () => {
  const on = !audio;
  if (on) audio = new AudioContext();
  else {
    audio.close();
    audio = null;
  }
  $('bells').textContent = on ? 'Bells on' : 'Bells off';
  $('bells').setAttribute('aria-pressed', on);
  bell();
};
$('burn').onclick = async () => {
  if (busy || !confirm('Unravel the whole sweater? Nana forgets everything about you.')) return;
  try {
    await api('burn', {});
  } catch (e) {
    return say(e.message);
  }
  localStorage.removeItem('sweater');
  mine = { rows: [], chat: [], nags: [], note: null };
  showing = 'mine';
  draw();
  say('All of it is wool again. Have we met, dear?');
};
$('save').onclick = () => {
  const src = $('loom');
  const c = document.createElement('canvas');
  const pad = Math.round(src.width * 0.07);
  c.width = src.width + pad * 2;
  c.height = src.height + pad * 3;
  const g = c.getContext('2d');
  g.fillStyle = '#12402f';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#d9a420';
  for (let y = 0; y < c.height; y += pad) for (let x = ((y / pad) % 2) * (pad / 2); x < c.width; x += pad) g.fillRect(x, y, pad / 14, pad / 14);
  g.drawImage(src, pad, pad);
  g.fillStyle = '#fff04d';
  g.textAlign = 'center';
  g.font = `700 ${Math.round(c.width / 24)}px Georgia, serif`;
  g.fillText(`Nana knows ${rowsNow().length} things about me`, c.width / 2, c.height - pad);
  c.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ugly-sweater.png';
    a.click();
  });
};

// Fairy lights: a second canvas, repainted twice a second.
function bulbs(beat) {
  const src = $('loom');
  const c = $('bulbs');
  if (c.width !== src.width || c.height !== src.height) {
    c.width = src.width;
    c.height = src.height;
    c.style.width = src.style.width;
    c.style.height = src.style.height;
  }
  c.style.left = src.offsetLeft + 'px';
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  for (const b of loom.spots) {
    const on = b.beat === beat % 3;
    g.globalAlpha = on ? 1 : 0.55;
    g.shadowColor = b.colour;
    g.shadowBlur = on ? loom.s * 3 : 0;
    g.fillStyle = b.colour;
    g.beginPath();
    g.arc(b.x, b.y, loom.s * (on ? 0.85 : 0.6), 0, 7);
    g.fill();
  }
}
let beat = 0;
setInterval(() => !document.hidden && bulbs(beat++), 520);

let lastWidth = 0;
addEventListener('resize', () => {
  const w = $('loom').parentElement.clientWidth;
  if (w !== lastWidth && !busy) {
    lastWidth = w;
    draw();
  }
});

draw();
say('Sit down, you are letting the heat out. Now. Who are you, and are you eating?');
if (localStorage.getItem('sweater')) {
  api('sweater')
    .then((s) => {
      mine = s;
      draw();
      if (s.rows.length) say('There you are. I kept your sweater warm. What happened since?');
    })
    .catch((e) => say(e.message));
}
