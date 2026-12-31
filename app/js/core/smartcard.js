// @ts-check
// The Smart cards of the Kneeboard (1600 x 2400, the page of every card): the look of a real smart card, black on white (the dark look turned by
// cardink), monospaced figures, red only for the limits. One layout for all: the title bar, the key box (2 rows x 4 numbers), a drawing with its values on
// the points, a footer. Drawn in units of a 460 x 690 page (the context scaled), so the layouts read as numbers of that page.
// The terrain of the plan view: dashed contour lines from the BMS height map (marching squares on a grid of the view), the spot elevations of the peaks
// (ICAO), the references near the attack (ICAO symbols for places, bridges, airfields and obstacles; NATO for the enemy units).
// Pure drawing on a 2D context; the data come ready from the pages (Weapons, Weather, Target, ROE / SOP).
import { inkCard, fitSize } from './cardink.js';

export const SC_W = 1600,
  SC_H = 2400,
  U = SC_W / 460; // a unit of the layout in pixels of the card
const FM = 'Consolas, "DejaVu Sans Mono", "Courier New", monospace',
  INK = '#1c1c1c',
  GREY = '#666666',
  RED = '#cc0000',
  LAND = '#ffffff',
  SEA = '#e6e6e6';

// ---- text and shapes (units)
/** @param {CanvasRenderingContext2D} x */
function font(x, s, w = 400) {
  x.font = `${w} ${s}px ${FM}`;
}
/** text at (a, b); al: left / center / right; halo: a white edge under it (on a drawing) */
function txt(x, a, b, s, t, o = {}) {
  font(x, s, o.w || 400);
  x.textAlign = o.al || 'left';
  x.textBaseline = 'alphabetic';
  if (o.halo) {
    x.lineWidth = 3;
    x.lineJoin = 'round';
    x.strokeStyle = o.halo === true ? LAND : o.halo;
    x.strokeText(t, a, b);
  }
  x.fillStyle = o.c || INK;
  x.fillText(t, a, b);
}
const tw = (x, s, t, w = 400) => (font(x, s, w), x.measureText(t).width);
function line(x, pts, o = {}) {
  if (pts.length < 2) return;
  x.beginPath();
  pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
  if (o.close) x.closePath();
  if (o.fill) {
    x.fillStyle = o.fill;
    x.fill();
  }
  if (o.w !== 0) {
    x.setLineDash(o.dash || []);
    x.lineWidth = o.w || 1;
    x.strokeStyle = o.c || INK;
    x.lineJoin = 'round';
    x.lineCap = o.cap || 'butt';
    x.stroke();
    x.setLineDash([]);
  }
}
function dot(x, a, b, r, c = RED) {
  x.beginPath();
  x.arc(a, b, r, 0, Math.PI * 2);
  x.fillStyle = c;
  x.fill();
}
function ring(x, a, b, r, o = {}) {
  x.beginPath();
  x.arc(a, b, r, 0, Math.PI * 2);
  if (o.fill) {
    x.fillStyle = o.fill;
    x.fill();
  }
  x.setLineDash(o.dash || []);
  x.lineWidth = o.w || 1;
  x.strokeStyle = o.c || INK;
  x.stroke();
  x.setLineDash([]);
}
/** the target: a triangle with a red edge */
function tri(x, a, b, s = 8) {
  line(
    x,
    [
      [a - s, b + s * 0.75],
      [a + s, b + s * 0.75],
      [a, b - s * 0.9],
    ],
    { close: true, fill: LAND, c: RED, w: 2 }
  );
}
function arrow(x, a, b, ang, s = 7) {
  x.save();
  x.translate(a, b);
  x.rotate(ang);
  line(
    x,
    [
      [0, 0],
      [-s, -s * 0.55],
      [-s, s * 0.55],
    ],
    { close: true, fill: INK, w: 0 }
  );
  x.restore();
}
function diamond(x, a, b, s = 5) {
  line(
    x,
    [
      [a, b - s * 1.4],
      [a + s * 1.4, b],
      [a, b + s * 1.4],
      [a - s * 1.4, b],
    ],
    { close: true, fill: LAND, w: 2 }
  );
}

// ---- the frame: the title bar, the key box, the sections, the footer
/** @param {CanvasRenderingContext2D} x */
export function scFrame(x, title, right) {
  inkCard(x);
  x.save();
  x.setTransform(U, 0, 0, U, 0, 0);
  x.fillStyle = LAND;
  x.fillRect(0, 0, 460, 690);
  x.fillStyle = '#222222';
  x.fillRect(0, 0, 460, 30);
  // the title smaller when it would run into the right text (a 2 x 2 kill box of four cells, beta.93), down to 9
  const rt = String(right || '').slice(0, 26),
    room = 448 - tw(x, 13, rt, 700) - 12 - 12;
  let ts = 13;
  while (ts > 9 && tw(x, ts, String(title || ''), 700) > room) ts--;
  txt(x, 12, 20, ts, String(title || ''), { c: '#ffffff', w: 700 });
  txt(x, 448, 20, 13, rt, { c: '#ffffff', w: 700, al: 'right' });
  return x;
}
export function scEnd(x) {
  x.restore();
}
/** a cell for an altitude of the attack: MSL, the number to read on the HUD, and small under it the height above the target (Training Manual, pop-up: the
 *  numbers of the diagram + the elevation of the target). Elevation not known: the height only. h: ft above the target; elev: ft MSL | null */
export const mslKey = (label, h, elev, red = false) =>
  elev == null ? [label + ' AGL', fmt(h), red] : [label + ' MSL', fmt(h + elev), red, fmt(h) + ' AGL'];
/** the key box: 8 cells [label, value, red, small (a second value under the first)] */
export function scKey(x, items) {
  line(
    x,
    [
      [8, 38],
      [452, 38],
      [452, 142],
      [8, 142],
    ],
    { close: true, w: 2 }
  );
  [119, 230, 341].forEach(a =>
    line(
      x,
      [
        [a, 38],
        [a, 142],
      ],
      { w: 0.5 }
    )
  );
  line(
    x,
    [
      [8, 90],
      [452, 90],
    ],
    { w: 0.5 }
  );
  items.slice(0, 8).forEach(([l, v, red, sub], i) => {
    const a = 14 + (i % 4) * 111,
      b = i < 4 ? 52 : 104;
    txt(x, a, b, 11, String(l || ''), { c: red ? RED : GREY, w: 700 });
    const K = keyFit(x, v),
      o = { c: red ? RED : INK, w: 700 };
    if (sub && K.l2 == null) {
      txt(x, a, b + 18, K.s, K.l1, o);
      txt(x, a, b + 32, 11, sub, { c: red ? RED : GREY });
    } else if (K.l2 == null) txt(x, a, b + 26, K.s, K.l1, o);
    else {
      txt(x, a, b + 18, K.s, K.l1, o);
      txt(x, a, b + 31, K.s, K.l2, o);
    }
  });
}
// a value of the key box in its cell (100 wide): one line from 16 down to 11; then two lines of 10, broken after a "+", a "/" or a space; then the
// second line cut with "…" (cut: the whole value goes in the text of the card, roepage.js)
export function keyFit(x, v) {
  const t = String(v == null ? '--' : v),
    W = 100;
  for (let s = 16; s >= 11; s--) if (tw(x, s, t, 700) <= W) return { s, l1: t, l2: null, cut: false };
  const s = 10,
    P = t.match(/[^+/ ]+[+/ ]?/g) || [t],
    fit = q => tw(x, s, q.trim(), 700) <= W;
  let l1 = '',
    i = 0;
  while (i < P.length && fit(l1 + P[i])) l1 += P[i++];
  if (!l1) return { s, l1: t, l2: null, cut: true };
  let l2 = P.slice(i).join('');
  if (fit(l2)) return { s, l1: l1.trim(), l2: l2.trim(), cut: false };
  const R = P.slice(i);
  l2 = '';
  for (const p of R) {
    if (!fit(l2 + p + '…')) break;
    l2 += p;
  }
  return { s, l1: l1.trim(), l2: l2.replace(/[+/ ]$/, '').trim() + '…', cut: true };
}
export function scSec(x, y, label) {
  line(
    x,
    [
      [0, y],
      [460, y],
    ],
    { w: y > 590 ? 1 : 0.5 }
  );
  if (label) txt(x, 12, y + 16, 12, label, { w: 700 });
}
/** the footer: three columns (a grey head and up to three rows), and a last line */
export function scFoot(x, y, cols, last, lastRed) {
  const two = Array.isArray(last) && last.length > 1, // two last lines (the calls of the deadeye, 1.5.0-beta.95): the rows a little closer
    dy = two ? 14 : 16;
  scSec(x, y);
  cols.slice(0, 3).forEach((col, c) =>
    col.slice(0, 4).forEach((s, i) => {
      let f = i ? 13 : 11;
      while (f > 9 && tw(x, f, String(s)) > 142) f -= 0.5; // the width of a column
      txt(x, 12 + c * 150, y + 16 + i * dy, f, String(s), i ? {} : { c: GREY, w: 700 });
    })
  );
  if (last) {
    // the last line fits the page: smaller, then cut
    (two ? last.slice(0, 2) : [last]).forEach((l, i) => {
      const [fs, t] = fitSize(String(l), 436, 12, 9.5, (z, q) => tw(x, z, q));
      txt(x, 12, y + (two ? 71 + i * 13 : 82), fs, t, { c: lastRed ? RED : INK });
    });
  }
}
/** lines of text from y, each [text, red]; size s, step d */
export function scLines(x, a, y, rows, s = 13, d = 16) {
  rows.forEach((r, i) => {
    const [t, red] = Array.isArray(r) ? r : [r, false];
    txt(x, a, y + i * d, s, t, { c: red ? RED : INK });
  });
}

// ---- labels that do not cover each other: a box is placed at the first free place of a few around its point, else dropped
export function labeller(x) {
  const used = [],
    soft = []; // the lines drawn (beta.94): a label keeps off them when it can (the ARCP of the Smart AAR was crossed by the push line)
  const off = (L, b) => L.every(u => b[0] >= u[2] || b[2] <= u[0] || b[1] >= u[3] || b[3] <= u[1]),
    free = b => off(used, b);
  return {
    /** a line [[x, y], ...] that labels keep off when another of their places is free */
    line(pts, close = false) {
      const P = close && pts.length > 2 ? [...pts, pts[0]] : pts;
      for (let i = 1; i < P.length; i++) {
        const [a, b] = P[i - 1],
          [c, d] = P[i],
          n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 4));
        for (let k = 0; k <= n; k++) {
          const u = a + ((c - a) * k) / n,
            v = b + ((d - b) * k) / n;
          soft.push([u - 1.5, v - 1.5, u + 1.5, v + 1.5]);
        }
      }
    },
    /** a box that labels must keep off (a mark) */
    block: (a, b, r = 5) => used.push([a - r, b - r, a + r, b + r]),
    /** a rectangle that labels must keep off (the scale, the north) */
    rect: (a, b, c, d) => used.push([a, b, c, d]),
    /** places t near (a, b): the offsets tried in turn; false when none is free (box: the area it must stay in) */
    put(a, b, t, o = {}) {
      const s = o.s || 12,
        w = tw(x, s, t, o.w || 400),
        h = s;
      const d = o.r || 8,
        // at 'c': centred on the point (A-G > Interdiction: the keypad numbers)
        tries =
          o.at == 'c'
            ? [[-w / 2, h / 2]]
            : o.at || [
                [d, 4],
                [-d - w, 4],
                [-w / 2, -d],
                [-w / 2, h + d - 2],
                [d, -d],
                [-d - w, -d],
                [d, h + d - 4],
                [-d - w, h + d - 4],
              ];
      // first a place off the lines too, then any place off the other labels
      for (const strict of soft.length ? [true, false] : [false])
        for (const [dx, dy] of tries) {
          const b0 = [a + dx, b + dy - h, a + dx + w, b + dy + 2];
          if (o.box && (b0[0] < o.box[0] || b0[2] > o.box[2] || b0[1] < o.box[1] || b0[3] > o.box[3])) continue;
          if (!o.force && !free(b0)) continue;
          if (strict && !o.force && !off(soft, b0)) continue;
          used.push(b0);
          txt(x, a + dx, b + dy, s, t, { c: o.c, w: o.w, halo: o.halo === undefined ? true : o.halo });
          return true;
        }
      return false;
    },
  };
}

// ---- contour lines: marching squares on a grid (row 0 at the top), the segments joined into lines
/** @param {ArrayLike<number>} v the heights, nx x ny, row by row from the top; @returns {number[][][]} lines of [col, row] points */
export function contours(v, nx, ny, lev) {
  lev += 1e-6; // a sample exactly at the level would give lines of no length
  const seg = [],
    at = (i, j) => v[j * nx + i];
  // the crossing on an edge, known by the edge (so the two cells that share it give the same point): h = from (i, j) to (i + 1, j), v = to (i, j + 1)
  const cross = (i, j, h) => {
    const a = at(i, j),
      b = h ? at(i + 1, j) : at(i, j + 1),
      f = (lev - a) / (b - a || 1e-9);
    return { k: (h ? 'h' : 'v') + i + ',' + j, p: h ? [i + f, j] : [i, j + f] };
  };
  const T = {
    1: [[2, 3]],
    2: [[1, 2]],
    3: [[1, 3]],
    4: [[0, 1]],
    5: [
      [0, 1],
      [2, 3],
    ],
    6: [[0, 2]],
    7: [[0, 3]],
    8: [[0, 3]],
    9: [[0, 2]],
    10: [
      [0, 3],
      [1, 2],
    ],
    11: [[0, 1]],
    12: [[1, 3]],
    13: [[1, 2]],
    14: [[2, 3]],
  };
  for (let j = 0; j + 1 < ny; j++)
    for (let i = 0; i + 1 < nx; i++) {
      const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      if (c.some(h => h == null || !isFinite(h))) continue;
      const k = (c[0] >= lev ? 8 : 0) | (c[1] >= lev ? 4 : 0) | (c[2] >= lev ? 2 : 0) | (c[3] >= lev ? 1 : 0);
      if (k == 0 || k == 15) continue;
      const e = [
        () => cross(i, j, true),
        () => cross(i + 1, j, false),
        () => cross(i, j + 1, true),
        () => cross(i, j, false),
      ];
      T[k].forEach(([a, b]) => seg.push([e[a](), e[b]()]));
    }
  // join the segments by the edges they share
  const ends = new Map(),
    used = new Array(seg.length).fill(false);
  seg.forEach((s, n) =>
    [0, 1].forEach(k => {
      if (!ends.has(s[k].k)) ends.set(s[k].k, []);
      ends.get(s[k].k).push(n);
    })
  );
  const out = [];
  for (let n = 0; n < seg.length; n++) {
    if (used[n]) continue;
    used[n] = true;
    const L = [seg[n][0], seg[n][1]];
    for (const dir of [1, 0]) {
      for (;;) {
        const tip = dir ? L[L.length - 1] : L[0],
          m = (ends.get(tip.k) || []).find(q => !used[q]);
        if (m === undefined) break;
        used[m] = true;
        const far = seg[m][0].k == tip.k ? seg[m][1] : seg[m][0];
        if (dir) L.push(far);
        else L.unshift(far);
      }
    }
    out.push(L.map(q => q.p));
  }
  return out;
}
/** the peaks of a grid: the highest sample of its neighbourhood (r samples each way), highest first: [i, j, h] */
export function peaks(v, nx, ny, r = 4, min = 300) {
  const o = [];
  for (let j = 1; j < ny - 1; j++)
    for (let i = 1; i < nx - 1; i++) {
      const h = v[j * nx + i];
      if (h == null || h < min) continue;
      let top = true;
      for (let b = -r; b <= r && top; b++)
        for (let a = -r; a <= r; a++) {
          const jj = j + b,
            ii = i + a;
          if ((a || b) && jj >= 0 && jj < ny && ii >= 0 && ii < nx && v[jj * nx + ii] > h) {
            top = false;
            break;
          }
        }
      if (top) o.push([i, j, h]);
    }
  return o.sort((a, b) => b[2] - a[2]);
}
/** a grid smoothed by box blurs of 3 x 3 (pass times; the gaps kept) */
export function smooth(v, nx, ny, pass = 1) {
  let a = Array.from(v);
  for (let p = 0; p < pass; p++) {
    const b = a.slice();
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        if (a[j * nx + i] == null) continue;
        let s = 0,
          n = 0;
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) {
            const ii = i + di,
              jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
            const q = a[jj * nx + ii];
            if (q == null) continue;
            s += q;
            n++;
          }
        b[j * nx + i] = s / n;
      }
    a = b;
  }
  return a;
}
/** the corners of a line rounded (Chaikin), its ends kept */
export function chaikin(p, n = 1) {
  let a = p;
  for (let k = 0; k < n && a.length > 2; k++) {
    const o = [a[0]];
    for (let i = 0; i + 1 < a.length; i++) {
      const [x0, y0] = a[i],
        [x1, y1] = a[i + 1];
      o.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25], [x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]);
    }
    o.push(a[a.length - 1]);
    a = o;
  }
  return a;
}
export const pathLen = p => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
/** the step of the lines over the range of the ground of a view: at most four levels (250 ft at least) */
export const levelStep = (lo, hi) => [250, 500, 1000, 2000, 4000].find(s => (hi - lo) / s <= 4) || 4000;
/** a name of n characters at most, cut at a word: "KUUM-NI AIRBASE" is KUUM-NI and not KUUM-NI AIRBAS; one long word is cut */
export function cutName(t, n) {
  if (t.length <= n) return t;
  const i = t.lastIndexOf(' ', n);
  return i > 0 ? t.slice(0, i) : t.slice(0, n);
}
/** the step of the contour lines for the highest ground of the view: a few lines, never a crowd */
export const contourStep = top => (top > 6000 ? 2000 : top > 3000 ? 1000 : top > 1200 ? 500 : 250);

// ---- the reference symbols (ICAO style; enemy units NATO)
export function refSymbol(x, k, a, b) {
  if (k == 'city')
    line(
      x,
      [
        [a - 11, b - 2],
        [a + 7, b - 8],
        [a + 12, b + 4],
        [a + 2, b + 10],
        [a - 9, b + 7],
      ],
      { close: true, fill: '#cccccc', w: 1.5 }
    );
  else if (k == 'town') ring(x, a, b, 6, { fill: LAND, w: 2 });
  else if (k == 'village') ring(x, a, b, 3.5, { fill: LAND, w: 1.5 });
  else if (k == 'airfield') {
    ring(x, a, b, 9, { fill: LAND, w: 2 });
    line(
      x,
      [
        [a - 6, b + 6],
        [a + 6, b - 6],
      ],
      { w: 3 }
    );
  } else if (k == 'bridge') {
    line(
      x,
      [
        [a - 8, b - 6],
        [a - 4, b - 2],
        [a + 4, b - 2],
        [a + 8, b - 6],
      ],
      { w: 2 }
    );
    line(
      x,
      [
        [a - 8, b + 6],
        [a - 4, b + 2],
        [a + 4, b + 2],
        [a + 8, b + 6],
      ],
      { w: 2 }
    );
  } else if (k == 'obst') {
    line(
      x,
      [
        [a - 6, b + 4],
        [a, b - 12],
        [a + 6, b + 4],
      ],
      { w: 2 }
    );
    dot(x, a, b + 4, 2, INK);
  } else if (k == 'unit') {
    line(
      x,
      [
        [a - 10, b - 7],
        [a + 10, b - 7],
        [a + 10, b + 6],
        [a - 10, b + 6],
      ],
      { close: true, fill: LAND, c: RED, w: 2 }
    );
    line(
      x,
      [
        [a - 10, b - 7],
        [a + 10, b + 6],
      ],
      { c: RED, w: 1.5 }
    );
    line(
      x,
      [
        [a + 10, b - 7],
        [a - 10, b + 6],
      ],
      { c: RED, w: 1.5 }
    );
  } else if (k == 'sam')
    line(
      x,
      [
        [a - 7, b + 6],
        [a + 7, b + 6],
        [a, b - 7],
      ],
      { close: true, fill: LAND, c: RED, w: 2 }
    );
  else
    line(
      x,
      [
        [a - 9, b - 6],
        [a + 9, b - 6],
        [a + 9, b + 6],
        [a - 9, b + 6],
      ],
      { close: true, fill: LAND, w: 1.5 }
    ); // an objective: a box with its code
}

// ---- the side profile: S {segs: [[phase, [[x, alt]...]]...], marks: [[x, alt]...], ter: [[x, h]...], line: {h, label}, cloud: {x0, x1, base, top, label},
//      labels: [[x, alt, text]...], x0, x1, elev}. Every height is in ft above the target (0: the target), the ground too: under the target it is negative.
//      elev (ft MSL of the target): not 0, the value of the ground gets its sign
export function scSide(x, S, box) {
  const [bx, by, bw, bh] = box,
    all = S.segs.flatMap(z => z[1]),
    x0 = S.x0 != null ? S.x0 : Math.min(...all.map(p => p[0])),
    x1 = S.x1 != null ? S.x1 : Math.max(...all.map(p => p[0])),
    hs = [...all.map(p => p[1]), ...(S.ter || []).map(p => p[1]), S.cloud ? S.cloud.top : 0],
    amax = Math.max(1000, ...hs) * 1.15,
    // the ground under the target: the drawing goes down to it, at most 0.6 of the height over it (a deeper valley leaves the
    // drawing at its bottom, without a line there)
    low = Math.max(-amax * 0.6, Math.min(0, ...(S.ter || []).map(p => p[1]))),
    SX = a => bx + ((a - x0) / (x1 - x0 || 1)) * bw,
    SY = h => by + bh - ((Math.max(low, h) - low) / (amax - low)) * bh,
    L = labeller(x);
  let peak = () => {}; // the value of the ground, after the labels of the attack
  if (S.ter && S.ter.length > 1) {
    const T = S.ter.filter(p => p[0] >= x0 && p[0] <= x1);
    if (T.length > 1) {
      line(x, [[SX(T[0][0]), SY(low)], ...T.map(p => [SX(p[0]), SY(p[1])]), [SX(T[T.length - 1][0]), SY(low)]], {
        close: true,
        fill: '#dddddd',
        ...(S.elev ? { w: 0 } : { c: '#999999', w: 0.8 }),
      });
      if (S.elev) {
        // the line of the ground only where it is in the drawing
        let run = [];
        T.concat([[0, -Infinity]]).forEach(p => {
          if (p[1] > low) run.push([SX(p[0]), SY(p[1])]);
          else {
            if (run.length > 1) line(x, run, { c: '#999999', w: 0.8 });
            run = [];
          }
        });
      }
      const top = T.reduce((m, p) => (p[1] > m[1] ? p : m));
      if (top[1] > 50) {
        dot(x, SX(top[0]), SY(top[1]), 2.5, INK);
        const t = (S.elev ? '+' : '') + fmt(top[1]);
        peak = () =>
          L.put(SX(top[0]), SY(top[1]) - 4, t, {
            s: 11,
            c: '#555555',
            box: [bx - 18, by - 14, bx + bw + 18, by + bh + 16],
            at: [
              [5, -2],
              [-5 - tw(x, 11, t), -2],
              [5, 18],
              [5, 24],
              [36, 24],
              [-5 - tw(x, 11, t), 24],
            ],
          });
      }
    }
  }
  line(
    x,
    [
      [bx - 4, SY(0)],
      [bx + bw + 6, SY(0)],
    ],
    { c: '#999999', w: 0.8 }
  );
  if (S.cloud) {
    const c = S.cloud,
      a = SX(Math.max(x0, c.x0)),
      b = SX(Math.min(x1, c.x1));
    if (b > a) {
      line(
        x,
        [
          [a, SY(c.top)],
          [b, SY(c.top)],
          [b, SY(c.base)],
          [a, SY(c.base)],
        ],
        { close: true, fill: '#f2f2f2', c: '#888888', w: 1, dash: [3, 2] }
      );
      L.put(a + 2, SY(c.base) - 3, c.label, { s: 10, c: '#777777', at: [[2, 0]] });
    }
  }
  if (S.line) {
    line(
      x,
      [
        [bx - 4, SY(S.line.h)],
        [bx + bw + 6, SY(S.line.h)],
      ],
      { c: RED, w: 1, dash: [6, 4] }
    );
    L.put(bx, SY(S.line.h) - 5, S.line.label, {
      s: 11,
      c: RED,
      at: [
        [0, 0],
        [0, 16],
      ],
    });
  }
  for (const [k, pts] of S.segs) {
    const P = pts.map(p => [SX(p[0]), SY(p[1])]);
    line(x, P, k == 'fall' ? { w: 1.5, dash: [3, 3] } : { w: 3, cap: 'round' });
  }
  (S.marks || []).forEach(p => {
    dot(x, SX(p[0]), SY(p[1]), 4.5);
    L.block(SX(p[0]), SY(p[1]), 6);
  });
  tri(x, SX(0), SY(0) - 5);
  L.block(SX(0), SY(0) - 5, 9);
  (S.labels || []).forEach(([a, h, t]) =>
    L.put(SX(a), SY(h), t, { s: 11, box: [bx - 18, by - 14, bx + bw + 18, by + bh + 16] })
  );
  S.segs.forEach(z => L.line(z[1].map(p => [SX(p[0]), SY(p[1])]))); // it keeps off the attack
  peak();
  return { SX, SY };
}

// ---- the terrain of a plan box (Smart PopUp and Smart Target): G {nx, ny, h (ft, row by row from the top; the cells fill the box)}; the sea filled, the
//      coast, contour lines over the range of the view (dashed; darker at or above `ingress`), up to three spot elevations. `ingress` in ft MSL as
//      the ground; `mark`: the peaks above it in red. Returns the contour labels
//      [[point, level, hi, length]], put last by the caller. `keep`: points [x, y, r] drawn later (the target, the egress) that the spot elevations keep off. L: the labeller of the box, lbox its bounds. Taken out of scPlan in beta.57 (Smart Target)
export function scTerrain(x, G, box, L, lbox, ingress, mark = false, keep = []) {
  const [bx, by, bw, bh] = box;
  const { nx, ny, h } = G,
    gx = i => bx + ((i + 0.5) / nx) * bw,
    gy = j => by + ((j + 0.5) / ny) * bh;
  // the ground smoothed (the small bumps of the height map are noise at this scale), the sea where it is at 0: filled, its coast without the small bits
  const sm = smooth(h, nx, ny, 5),
    minLen = Math.min(bw, bh) * 0.22,
    cw = bw / nx + 0.6,
    ch = bh / ny + 0.6;
  x.fillStyle = SEA;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      if (sm[j * nx + i] != null && sm[j * nx + i] < 0.5) x.fillRect(gx(i) - cw / 2, gy(j) - ch / 2, cw, ch);
  contours(sm, nx, ny, 0.5).forEach(c => {
    const pts = chaikin(
      c.map(q => [gx(q[0]), gy(q[1])]),
      2
    );
    if (pathLen(pts) >= minLen) line(x, pts, { c: '#888888', w: 1 });
  });
  // the lines of a smoothed ground (the small bumps of the height map are noise at this scale): a few levels over the range of the view, the short
  // pieces and the small rings dropped, the corners rounded; a value on the longest lines only
  let lo = Infinity,
    top = 0;
  for (let k = 0; k < sm.length; k++)
    if (sm[k] != null) {
      if (sm[k] > top) top = sm[k];
      if (sm[k] < lo) lo = sm[k];
    }
  const step = levelStep(Math.max(0, lo), top),
    labs = Object.assign([], { late: /** @type {(() => void)[]} */ ([]) });
  for (let lev = Math.max(step, Math.ceil((lo + 1) / step) * step); lev < top; lev += step) {
    const hi = lev >= (ingress || 0);
    contours(sm, nx, ny, lev).forEach(c => {
      const pts = chaikin(
          c.map(q => [gx(q[0]), gy(q[1])]),
          2
        ),
        len = pathLen(pts);
      if (len < minLen) return;
      line(x, pts, { c: hi ? '#333333' : '#999999', w: hi ? 1.3 : 0.9, dash: hi ? [7, 4] : [4, 4] });
      labs.push([pts[Math.floor(pts.length / 2)], lev, hi, len]);
    });
  }
  labs.sort((a, b) => b[3] - a[3]);
  labs.splice(3);
  // the spot elevations: the highest of the view in bold; red above the ingress altitude
  const pk = [];
  for (const q of peaks(h, nx, ny, Math.max(4, Math.round(nx / 12)))) {
    if (pk.length >= 3) break;
    if (q[2] - lo < step * 0.75) continue; // not a peak at this scale
    if (pk.some(o => Math.hypot(gx(o[0]) - gx(q[0]), gy(o[1]) - gy(q[1])) < 70)) continue;
    pk.push(q);
  }
  pk.forEach(([i, j, v], k) => {
    const a = gx(i),
      b = gy(j),
      red = mark && ingress != null && v >= ingress;
    dot(x, a, b, 3, red ? RED : INK);
    L.block(a, b, 4);
    const s = k ? 12 : 14,
      tl = tw(x, s, fmt(v), k ? 400 : 700),
      at = [
        [6, 4],
        [-6 - tl, 4],
        [-10, -7],
        [-10, 18],
      ],
      // 1.5.0-beta.100: a peak at the target had its first digits under the triangle or the egress: farther places, the first clear of them
      far = [
        [16, 4],
        [-16 - tl, 4],
        [-tl / 2, -20],
        [-tl / 2, 32],
        [16, -14],
        [-16 - tl, -14],
        [30, 4],
        [-30 - tl, 4],
      ],
      clear = ([p, q]) =>
        keep.every(([u, w, r]) => a + p > u + r || a + p + tl < u - r || b + q - s > w + r || b + q + 2 < w - r);
    const hit = !at.every(clear),
      put = () =>
        L.put(a, b, fmt(v), {
          s,
          w: k ? 400 : 700,
          c: red ? RED : INK,
          box: lbox,
          at: hit ? [...at.filter(clear), ...far.filter(clear)] : at,
        });
    // near the attack: after the names of the attack (TGT, REL ...), which come first
    if (hit) labs.late.push(put);
    else put();
  });
  return labs;
}

// ---- the plan view: P {segs: [[phase, [{n, e}...]]...], marks: [[{n, e}, label, shape]...], target {n, e}, grid {n0, n1, e0, e1, nx, ny, h}, ingress,
//      refs: [{k, n, e, label}], scale: true, under: [{pts, c, w, dash, close, fill}] (drawn under the attack), dots: [{n, e, r, c}]}; box in units; the
//      view fitted to the segments (north up)
export function scPlan(x, P, box) {
  const [bx, by, bw, bh] = box,
    G = P.grid,
    all = [...P.segs.flatMap(z => z[1]), ...P.marks.map(m => m[0]), P.target].filter(
      p => p && isFinite(p.n) && isFinite(p.e)
    );
  let e0, e1, n1;
  if (P.box)
    [e0, e1, n1] = P.box; // a view given (the runway of A-G > Strike)
  else if (G) [e0, e1, n1] = [G.e0, G.e1, G.n1];
  else [e0, e1, , n1] = planBox(all, bw / bh);
  const sc = bw / (e1 - e0),
    PX = p => bx + (p.e - e0) * sc,
    PY = p => by + (n1 - p.n) * sc,
    L = labeller(x),
    lbox = [bx + 2, by + 2, bx + bw - 2, by + bh - 2];
  // the scale and the north kept free
  {
    const u = 6076.12 * sc,
      w0 = u * (u > 30 ? 1 : u * 5 > 30 ? 5 : 10);
    L.rect(bx + bw - 16 - w0, by, bx + bw, by + 34);
    L.rect(bx, by, bx + 40, by + 24);
  }
  x.save();
  x.beginPath();
  x.rect(bx, by, bw, bh);
  x.clip();
  x.fillStyle = LAND;
  x.fillRect(bx, by, bw, bh);
  // the ground is in ft MSL: the ingress altitude (above the target) is compared at the elevation of the target
  const keep = P.target ? [[PX(P.target), PY(P.target), 12]] : [];
  P.segs.forEach(([, pts]) => {
    const Q = pts.filter(p => p && isFinite(p.n)).map(p => [PX(p), PY(p)]);
    Q.forEach((q, i) => {
      const o = Q[i - 1] || q,
        n = Math.max(1, Math.ceil(Math.hypot(q[0] - o[0], q[1] - o[1]) / 8));
      for (let k = 1; k <= n; k++)
        keep.push([
          o[0] + ((q[0] - o[0]) * k) / n,
          o[1] + ((q[1] - o[1]) * k) / n,
          i == Q.length - 1 && k == n ? 9 : 3,
        ]);
    });
  });
  if (G) G.labs = scTerrain(x, G, box, L, lbox, (P.ingress || 0) + (P.elev || 0), P.ingress < 3000, keep);
  // the references
  (P.refs || []).forEach(r => {
    const a = PX(r),
      b = PY(r);
    if (a < bx || a > bx + bw || b < by || b > by + bh) return;
    refSymbol(x, r.k, a, b);
    L.block(a, b, 10);
  });
  // under the attack (A-G > Strike, 1.5.0-beta.66): the runway and its sections, the paths of the other members faded; the impacts as small dots
  (P.under || []).forEach(u =>
    line(
      x,
      u.pts.filter(p => p && isFinite(p.n)).map(p => [PX(p), PY(p)]),
      { c: u.c || '#9a9a9a', w: u.w ?? 1.5, dash: u.dash, close: u.close, fill: u.fill }
    )
  );
  (P.dots || []).forEach(d => d && isFinite(d.n) && dot(x, PX(d), PY(d), d.r || 2.5, d.c || RED));
  // the direction of the runs (A-G > Strike runway box, 1.5.0-beta.78): an arrow from a toward b
  // the arrows of a line (pts): where it comes into the box and where it goes out, 30 px inside, pointing along the line; hollow (the other
  // members, 1.5.0-beta.80, user): white with an outline
  const head = (tx, ty, ux, uy, c, hollow) => {
    const s = 20,
      w = 6; // long and narrow: the direction reads at a glance; corners worked out here (no canvas rotation)
    line(
      x,
      [
        [tx, ty],
        [tx - ux * s - uy * w, ty - uy * s + ux * w],
        [tx - ux * s * 0.7, ty - uy * s * 0.7],
        [tx - ux * s + uy * w, ty - uy * s - ux * w],
      ],
      hollow ? { close: true, fill: '#ffffff', c, w: 1 } : { close: true, fill: c, w: 0 } // hollow: the width of the line (beta.81)
    );
  };
  const inBox = ([u, v]) => u > bx + 4 && u < bx + bw - 4 && v > by + 4 && v < by + bh - 4;
  (P.arrows || []).forEach(q => {
    if (!q || !q.pts) return;
    const Q = q.pts.filter(p => p && isFinite(p.n)).map(p => [PX(p), PY(p)]);
    // the line cut into 5 px steps, then the first and the last step inside the box
    const S = [];
    for (let i = 1; i < Q.length; i++) {
      const [a0, b0] = Q[i - 1],
        [a1, b1] = Q[i],
        n = Math.max(1, Math.ceil(Math.hypot(a1 - a0, b1 - b0) / 5));
      for (let j = 0; j < n; j++) S.push([a0 + ((a1 - a0) * j) / n, b0 + ((b1 - b0) * j) / n, a1 - a0, b1 - b0]);
    }
    const I = S.map((p, i) => (inBox(p) ? i : -1)).filter(i => i >= 0);
    if (!I.length) return;
    [I[0] + 6, I[I.length - 1] - 2].forEach(k => {
      const p = S[Math.max(I[0], Math.min(I[I.length - 1], k))],
        d = Math.hypot(p[2], p[3]) || 1;
      head(p[0], p[1], p[2] / d, p[3] / d, q.c || INK, !!q.hollow);
    });
  });
  // the attack: a white edge under the lines (they read over the contours)
  for (const [k, pts] of P.segs) {
    const Q = pts.filter(p => p && isFinite(p.n)).map(p => [PX(p), PY(p)]);
    line(x, Q, { c: LAND, w: 6 });
    if (k == 'fall') line(x, Q, { w: 1.5, dash: [3, 3] });
    else if (k == 'orbit') line(x, Q, { w: 1.5, dash: [4, 4] });
    else if (k == 'lase') line(x, Q, { w: 5, c: RED });
    else if (k == 'egress' || k == 'laseout') {
      line(x, Q, { w: 2, dash: [7, 4] });
      if (Q.length > 1) {
        const a = Q[Q.length - 2],
          b = Q[Q.length - 1];
        arrow(x, b[0], b[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
      }
    } else line(x, Q, { w: 3, cap: 'round' });
  }
  P.marks.forEach(([p, , sh]) => {
    if (!p || !isFinite(p.n)) return;
    if (sh == 'txt') return; // a name only (the sections of the runway of A-G > Strike)
    if (sh == 'dia') diamond(x, PX(p), PY(p));
    else dot(x, PX(p), PY(p), 5);
    L.block(PX(p), PY(p), 7);
  });
  if (P.target) {
    tri(x, PX(P.target), PY(P.target));
    L.block(PX(P.target), PY(P.target), 9);
  }
  // the labels: the attack first, then the references, then the contour values (each dropped when there is no room)
  P.marks.forEach(([p, lab]) => p && isFinite(p.n) && lab && L.put(PX(p), PY(p), lab, { s: 12, box: lbox }));
  if (P.target) L.put(PX(P.target), PY(P.target), P.tlabel || 'TGT', { s: 12, w: 700, box: lbox, r: 11 });
  if (G && G.labs.late) G.labs.late.forEach(put => put()); // the peaks at the attack (scTerrain)
  // the routes and speeds of each attack axis (A-G > Strike, beta.70): beside the middle of its line, inside the box
  // a label of an axis: at its place (f), else further along the leg, last near its start (the VRP or the PUP, where the drawing has room;
  // 1.5.0-beta.81, user: a run-in label could find no free place and was left out)
  (P.axes || []).forEach(a => {
    const f0 = a.f ?? 0.5,
      w = tw(x, 11, a.text);
    for (const f of [f0, 0.3, 0.7, 0.2, 0.8, 0.1, 0.05]) {
      const p = { n: a.a.n + (a.b.n - a.a.n) * f, e: a.a.e + (a.b.e - a.a.e) * f },
        u = PX(p),
        v = PY(p);
      if (u < bx + 4 || u > bx + bw - 4 || v < by + 4 || v > by + bh - 4) continue;
      if (
        L.put(u, v, a.text, {
          s: 11,
          w: a.bold ? 700 : 400,
          c: a.c || INK,
          box: lbox,
          at: [
            [8, -6],
            [-8 - w, -6],
            [8, 15],
            [-8 - w, 15],
            [-w / 2, -10],
            [-w / 2, 20],
          ],
        })
      )
        break;
    }
  });
  (P.refs || []).forEach(r => {
    const a = PX(r),
      b = PY(r);
    if (a < bx || a > bx + bw || b < by || b > by + bh || !r.label) return;
    L.put(a, b, r.label, {
      s: 12,
      c: r.k == 'unit' || r.k == 'sam' ? RED : INK,
      box: lbox,
      at: [
        [13, 4],
        [-13 - tw(x, 12, r.label), 4],
        [-tw(x, 12, r.label) / 2, -11],
        [-tw(x, 12, r.label) / 2, 22],
      ],
    });
  });
  if (G && G.labs)
    G.labs.forEach(([p, lev, hi]) =>
      L.put(p[0], p[1], String(lev), { s: 10, c: hi ? '#333333' : '#999999', box: lbox, at: [[-12, 4]] })
    );
  x.restore();
  line(
    x,
    [
      [bx, by],
      [bx + bw, by],
      [bx + bw, by + bh],
      [bx, by + bh],
    ],
    { close: true, c: '#999999', w: 0.5 }
  );
  // the scale (1 NM, or 5 / 10 when the view is wide) and the north
  const nmU = 6076.12 * sc,
    ftS = nmU > bw * 0.45 ? [500, 1000, 2000].find(f => f * sc >= 40) || 2000 : 0, // a close view (the runway): a scale in feet
    k = ftS ? 0 : nmU > 30 ? 1 : nmU * 5 > 30 ? 5 : 10,
    w = ftS ? ftS * sc : nmU * k;
  line(
    x,
    [
      [bx + bw - 12 - w, by + 16],
      [bx + bw - 12, by + 16],
    ],
    { w: 2 }
  );
  txt(x, bx + bw - 12 - w / 2, by + 30, 10, ftS ? ftS.toLocaleString('en-US').replace(',', ' ') + ' FT' : k + ' NM', {
    al: 'center',
    halo: true,
  });
  txt(x, bx + 8, by + 18, 12, 'N ↑', { w: 700, halo: true });
  return { PX, PY, sc };
}
/** the box of a view around the points with a margin, of the proportions of the drawing (w / h): [e0, e1, n0, n1] in feet */
export function planBox(pts, ar, margin = 0.18) {
  const es = pts.map(p => p.e),
    ns = pts.map(p => p.n);
  let e0 = Math.min(...es),
    e1 = Math.max(...es),
    n0 = Math.min(...ns),
    n1 = Math.max(...ns);
  const m = Math.max(e1 - e0, n1 - n0, 6000) * margin;
  e0 -= m;
  e1 += m;
  n0 -= m;
  n1 += m;
  const ce = (e0 + e1) / 2,
    cn = (n0 + n1) / 2;
  let w = e1 - e0,
    h = n1 - n0;
  if (w / h > ar) h = w / ar;
  else w = h * ar;
  return [ce - w / 2, ce + w / 2, cn - h / 2, cn + h / 2];
}
export const fmt = v => (v == null || !isFinite(v) ? '--' : Math.round(v).toLocaleString('en-US').replace(/,/g, ' '));

// ---- the cards
/** the reference of the altitudes of a side view, for its heading: none when the target is at sea level (the two are the same) or has no elevation */
export const aboveTgt = elev => (elev ? ' · FT ABOVE TGT (ELEV ' + fmt(elev) + ')' : '');
/** the box of the plan of an attack card without the side view (beta.67), not used since beta.70 */
export const SC_PLAN_TALL = [12, 170, 436, 426];
/** A-G > Strike (1.5.0-beta.70, user): the plan as large as the target area of the Smart Target card, the runway under it */
export const SC_PLAN_STRIKE = [12, 168, 436, 236];
export const SC_RWY = [12, 432, 436, 164];
/** an attack card (Pop-up, HADB, TOSS): A {title, right, key, side, plan, foot, last, lastRed, noSide} */
export function drawSmartAttack(x, A) {
  scFrame(x, A.title, A.right);
  scKey(x, A.key);
  if (A.noSide) {
    // a level attack (A-G > Strike): no side view; the plan of the size of the Smart Target's area, the runway under it (sections, impacts)
    scSec(x, 146, 'PLAN' + (A.plan.elev ? ' · GROUND FT MSL' : ''));
    scPlan(x, A.plan, A.rwy ? SC_PLAN_STRIKE : SC_PLAN_TALL);
    if (A.rwy) {
      scSec(x, 410, A.rwy.title || 'RUNWAY');
      scPlan(x, A.rwy, SC_RWY);
    }
  } else {
    scSec(x, 146, 'SIDE' + aboveTgt(A.side.elev));
    scSide(x, A.side, [24, 166, 416, 134]);
    scSec(x, 326, 'PLAN' + (A.plan.elev ? ' · GROUND FT MSL' : ''));
    scPlan(x, A.plan, [12, 350, 436, 246]);
  }
  scFoot(x, 602, A.foot, A.last, A.lastRed);
  scEnd(x);
}
/** a card of text blocks (ROE / SOP): T {title, right, key, blocks: [[head, [lines]]...], foot, last} */
// T.emerg (lines): a box under a line at the bottom (the Emergencies of the ROE / SOP card), the blocks above it
export function drawSmartText(x, T) {
  scFrame(x, T.title, T.right);
  scKey(x, T.key);
  scSec(x, 146);
  const E = T.emerg || [],
    eRows = E.map(t => wrap(x, '• ' + t, 13, 432)),
    eH = eRows.reduce((a, r) => a + r.length * 16, 0),
    yE = E.length ? 684 - 26 - eH - 22 : 0, // the line over the Emergencies
    yMax = E.length ? yE - 12 : T.emerg ? 652 : 588;
  let y = 168;
  for (const [head, rows] of T.blocks) {
    if (y > yMax - 8) break;
    txt(x, 12, y, 13, head, { w: 700 });
    y += 18;
    for (const r of rows) {
      if (y > yMax) break;
      // a row: a text, or [text, red, n]: its first n characters in bold (the tag of a SOP phase: MSN, T/O…)
      const [t, red, nb] = Array.isArray(r) ? r : [r, false, 0];
      wrap(x, '• ' + t, 13, 432).forEach((l, k) => {
        if (y > yMax) return;
        const c = { c: red ? RED : INK };
        if (!k && nb) {
          const b = l.slice(0, nb + 2);
          txt(x, 12, y, 13, b, { ...c, w: 700 });
          font(x, 13, 700);
          const wb = x.measureText(b).width;
          txt(x, 12 + wb, y, 13, l.slice(nb + 2), c);
        } else txt(x, k ? 24 : 12, y, 13, k ? l.trim() : l, c);
        y += 16;
      });
    }
    y += 10;
  }
  if (T.emerg) {
    // the Emergencies at the bottom, then the last line
    if (E.length) {
      scSec(x, yE, 'EMERGENCIES');
      let ye = yE + 34;
      eRows.forEach(L =>
        L.forEach((l, k) => {
          txt(x, k ? 24 : 12, ye, 13, k ? l.trim() : l, {});
          ye += 16;
        })
      );
    }
    scSec(x, 668);
    if (T.last) txt(x, 12, 684, 12, String(T.last));
  } else scFoot(x, 602, T.foot, T.last);
  scEnd(x);
}
/** the words of t in lines no wider than w */
export function wrap(x, t, s, w) {
  const words = String(t).split(' '),
    out = [];
  let cur = '';
  for (const wd of words) {
    const nx = cur ? cur + ' ' + wd : wd;
    if (tw(x, s, nx) > w && cur) {
      out.push(cur);
      cur = '   ' + wd;
    } else cur = nx;
  }
  if (cur) out.push(cur);
  return out;
}
export {
  txt as scText,
  line as scLine,
  dot as scDot,
  ring as scRing,
  tri as scTri,
  diamond as scDiamond,
  arrow as scArrow,
  tw as scWidth,
};
