// The loom: draws a sweater stitch by stitch on a canvas.
import { MOTIFS, YARNS } from './yarn.js';

const BODY = 45; // stitches across the body
const SLEEVE = 12;
const BAND = 9; // rows of stitches per memory: border, 7 of motif, border
const YOKE = 6;
const HEM = 4;
const SLEEVE_BANDS = 5;
const RATIO = 0.84; // a knitted stitch is wider than tall
const TILT = 0.14;
const WIDE = BODY + 2 * (SLEEVE + 7);
const RIB = ['#b3122d', '#e8dcc0'];

const shade = (hex, k) => {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = parseInt(h, 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/** Colour of one stitch of a memory row. x counts across the panel, y from 0 to 8. */
function stitchColour(row, x, y, width) {
  const yarn = YARNS[row.yarn] || YARNS['Office Party'];
  if (y === 0 || y === BAND - 1) return (x + y) % 2 ? yarn.edge : yarn.ground;
  const art = row.pixels || MOTIFS[row.motif] || MOTIFS.heart;
  const w = art[0].length;
  const gap = 3;
  const n = Math.max(1, Math.floor((width + gap) / (w + gap)));
  const start = Math.floor((width - (n * (w + gap) - gap)) / 2);
  const inside = x - start;
  if (inside >= 0 && inside < n * (w + gap)) {
    const col = inside % (w + gap);
    const ch = art[y - 1][col];
    if (ch && ch !== '.') return yarn[ch];
    if (col === w + 1 && y === 4) return yarn.edge; // a lonely dot between pictures
  }
  return yarn.ground;
}

export class Loom {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rows = [];
    this.tiles = new Map();
    this.spots = [];
  }

  /** Size everything for the given CSS width, then draw all rows. */
  draw(rows, cssWidth = this.cssWidth, dpr = Math.min(2.5, globalThis.devicePixelRatio || 1)) {
    this.rows = rows;
    this.cssWidth = cssWidth;
    this.dpr = dpr;
    this.s = (cssWidth * dpr) / WIDE; // stitch width in canvas pixels
    this.h = this.s * RATIO;
    const bands = Math.max(rows.length, 1);
    this.top = this.h * 6;
    const tall = this.top + this.h * (YOKE + bands * BAND + HEM + 7);
    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(Math.max(tall, this.top + this.h * (YOKE + 2 * BAND + 14)));
    this.canvas.style.width = cssWidth + 'px';
    this.canvas.style.height = this.canvas.height / dpr + 'px';
    this.tiles.clear();
    this.left = ((WIDE - BODY) / 2) * this.s;
    this.sleeves();
    this.yoke();
    rows.forEach((r, i) => this.band(r, i));
    this.hem(rows.length);
    this.lights();
    return this;
  }

  tile(colour) {
    let t = this.tiles.get(colour);
    if (t) return t;
    const w = Math.ceil(this.s) + 2;
    const h = Math.ceil(this.h * 1.5) + 2;
    t = document.createElement('canvas');
    t.width = w;
    t.height = h;
    const c = t.getContext('2d');
    const leg = (dir) => {
      c.save();
      c.translate(w / 2 + dir * this.s * 0.24, h / 2);
      c.rotate(dir * 0.42);
      const g = c.createLinearGradient(-this.s * 0.25, 0, this.s * 0.25, 0);
      g.addColorStop(0, shade(colour, -0.28));
      g.addColorStop(0.45, shade(colour, 0.16));
      g.addColorStop(1, shade(colour, -0.2));
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 0, this.s * 0.27, this.h * 0.72, 0, 0, 7);
      c.fill();
      c.restore();
    };
    leg(-1);
    leg(1);
    this.tiles.set(colour, t);
    return t;
  }

  stitch(colour, x, y) {
    const c = this.ctx;
    c.fillStyle = shade(colour, -0.45);
    c.fillRect(x, y, this.s + 0.6, this.h + 0.6);
    const t = this.tile(colour);
    c.drawImage(t, x + this.s / 2 - t.width / 2, y + this.h / 2 - t.height / 2);
  }

  bandTop(i) {
    return this.top + this.h * (YOKE + i * BAND);
  }

  /** Draw stitches [from, to) of memory row i. Knitting goes back and forth, like the real thing. */
  band(row, i, from = 0, to = BODY * BAND) {
    for (let n = from; n < to; n++) {
      const y = Math.floor(n / BODY);
      const x = y % 2 ? BODY - 1 - (n % BODY) : n % BODY;
      this.stitch(stitchColour(row, x, y, BODY), this.left + x * this.s, this.bandTop(i) + y * this.h);
    }
  }

  yoke() {
    const c = this.ctx;
    const mid = this.left + (BODY / 2) * this.s;
    for (let y = 0; y < YOKE; y++) {
      const half = Math.min(BODY / 2, 13 + y * 2.1);
      const n = Math.floor(half) * 2 + 1;
      for (let k = 0; k < n; k++) {
        const x = mid + (k - n / 2) * this.s;
        const fromMid = Math.abs(k - (n - 1) / 2);
        if (fromMid < 7 - y * 2) continue; // neckline
        this.stitch((k + y) % 4 === 0 ? '#1d8a48' : RIB[0], x, this.top + y * this.h);
      }
    }
    // Collar: ribbed, standing up, two rows folded over.
    for (let y = -4; y < 1; y++) {
      for (let k = -8; k <= 8; k++) {
        const dip = (1 - (k / 8) ** 2) * 2.4 * this.h;
        this.stitch(RIB[Math.abs(k) % 2], mid + (k - 0.5) * this.s, this.top + y * this.h + dip);
      }
    }
    c.fillStyle = 'rgba(20,0,5,.35)';
    c.beginPath();
    c.ellipse(mid, this.top - 3.6 * this.h, 8 * this.s, 1.3 * this.h, 0, 0, 7);
    c.fill();
  }

  sleeves() {
    const c = this.ctx;
    const n = Math.min(this.rows.length, SLEEVE_BANDS);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(this.left + (side < 0 ? 1.5 : BODY - 1.5) * this.s, this.top + 2.2 * this.h);
      c.rotate(-side * TILT);
      const x0 = side < 0 ? -SLEEVE * this.s : 0;
      for (let y = 0; y < 4; y++) for (let x = 0; x < SLEEVE; x++) this.stitch((x + y) % 4 ? RIB[0] : '#1d8a48', x0 + x * this.s, y * this.h);
      for (let i = 0; i < n; i++) {
        for (let y = 0; y < BAND; y++) for (let x = 0; x < SLEEVE; x++) this.stitch(stitchColour(this.rows[i], x, y, SLEEVE), x0 + x * this.s, (4 + i * BAND + y) * this.h);
      }
      for (let y = 0; y < 3; y++) for (let x = 0; x < SLEEVE; x++) this.stitch(RIB[x % 2], x0 + x * this.s, (4 + n * BAND + y) * this.h);
      c.restore();
    }
  }

  /** The hem is never finished: it is still on the needle. */
  hem(i) {
    const c = this.ctx;
    const y0 = this.bandTop(i);
    for (let y = 0; y < HEM; y++) for (let x = 0; x < BODY; x++) this.stitch(RIB[x % 2], this.left + x * this.s, y0 + y * this.h);
    const y = y0 + (HEM + 0.6) * this.h;
    const L = this.left - 4 * this.s;
    const R = this.left + (BODY + 4) * this.s;
    c.lineCap = 'round';
    c.strokeStyle = '#8a5a22';
    c.lineWidth = this.s * 0.95;
    c.beginPath();
    c.moveTo(L, y + this.h * 0.5);
    c.lineTo(R, y - this.h * 0.5);
    c.stroke();
    c.strokeStyle = '#e2b268';
    c.lineWidth = this.s * 0.4;
    c.beginPath();
    c.moveTo(L, y + this.h * 0.3);
    c.lineTo(R, y - this.h * 0.7);
    c.stroke();
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.arc(L, y + this.h * 0.5, this.s * 1.3, 0, 7);
    c.fill();
    c.strokeStyle = RIB[0];
    c.lineWidth = this.s * 0.38;
    for (let x = 0; x < BODY; x += 1.5) {
      c.beginPath();
      c.ellipse(this.left + (x + 0.5) * this.s, y, this.s * 0.42, this.h * 1.1, 0, 0, 7);
      c.stroke();
    }
  }

  /** Where the fairy lights sit, in canvas pixels. */
  lights() {
    this.spots = [];
    const colours = ['#ff4d4d', '#ffe14d', '#4dff88', '#4dc3ff', '#ff7bf2'];
    this.rows.forEach((_, i) => {
      for (let k = 0; k < 4; k++) {
        this.spots.push({
          x: this.left + (5 + k * 11.6 + (i % 2) * 4) * this.s,
          y: this.bandTop(i) + (k % 2 ? 0.4 : 0.8) * this.h,
          colour: colours[(i * 3 + k) % colours.length],
          beat: (i + k) % 3,
        });
      }
    });
  }

  /** Which memory row is under this point (CSS pixels inside the canvas)? */
  rowAt(px, py) {
    const y = py * this.dpr;
    const x = px * this.dpr;
    if (x < this.left - 14 * this.s || x > this.left + (BODY + 14) * this.s) return null;
    const i = Math.floor((y - this.bandTop(0)) / (BAND * this.h));
    return i >= 0 && i < this.rows.length ? i : null;
  }

  bandBox(i) {
    return { left: this.left / this.dpr, top: this.bandTop(i) / this.dpr, width: (BODY * this.s) / this.dpr, height: (BAND * this.h) / this.dpr };
  }

  /** Knit the newest row stitch by stitch. */
  knitLast(rows, ms, tick) {
    this.draw(rows);
    const row = rows.at(-1);
    const i = rows.length - 1;
    this.ctx.clearRect(this.left - 1, this.bandTop(i), BODY * this.s + 2, BAND * this.h);
    return this.play(ms, (f, g) => {
      const total = BODY * BAND;
      this.band(row, i, Math.floor(f * total), Math.floor(g * total));
      tick?.(g);
    }).then(() => this.draw(rows));
  }

  /** Pull the thread: stitches vanish from the end, the yarn whips away. */
  pull(index, rest, ms, tick) {
    const c = this.ctx;
    const total = BODY * BAND;
    const colour = (YARNS[this.rows[index].yarn] || YARNS['Office Party']).ground;
    return this.play(ms, (f, g) => {
      for (let n = total - 1 - Math.floor(f * total); n >= total - Math.floor(g * total); n--) {
        const y = Math.floor(n / BODY);
        const x = y % 2 ? BODY - 1 - (n % BODY) : n % BODY;
        c.clearRect(this.left + x * this.s, this.bandTop(index) + y * this.h, this.s + 1, this.h + 1);
        if (n % 9 === 0) {
          c.strokeStyle = colour;
          c.lineWidth = this.s * 0.3;
          c.beginPath();
          const sx = this.left + x * this.s;
          const sy = this.bandTop(index) + y * this.h;
          c.moveTo(sx, sy);
          c.bezierCurveTo(sx + 6 * this.s, sy + 5 * this.h, sx - 5 * this.s, sy + 3 * this.h, sx + 3 * this.s, sy + 2 * this.h);
          c.stroke();
        }
      }
      tick?.(g);
    }).then(() => this.draw(rest));
  }

  play(ms, frame) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1;
    return new Promise((done) => {
      const t0 = performance.now();
      let last = 0;
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / ms);
        frame(last, p);
        last = p;
        // A hidden tab gets no animation frames, so fall back to a timer there.
        if (p < 1) document.hidden ? setTimeout(step, 60) : requestAnimationFrame(step);
        else done();
      };
      step();
    });
  }
}

/** How bad is it? 0 to 100. */
export function tackiness(rows) {
  if (!rows.length) return 0;
  const yarns = new Set(rows.map((r) => r.yarn)).size;
  const motifs = new Set(rows.map((r) => r.motif + (r.pixels?.join('') || ''))).size;
  return Math.min(100, Math.round(8 + rows.length * 5 + yarns * 5 + motifs * 2));
}
