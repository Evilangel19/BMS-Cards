import { inkDc } from '../core/cardink.js';
import { SHOT, LAYOUT, paintBlank } from '../core/cardlayout.js';
import { DC_ROW, seatCell, seatShift } from '../core/seatgeo.js';
import { FP_NAMES, fpCx, fpTextX } from '../core/fpcols.js';
import { CAM } from '../core/cam-core.js';
import { ST } from './state.js';
import { F, FD, XD, LOAD, ML, abTok, shortW, tpl, FUELCOL } from './datacard.js';
import { $ } from './base.js';
import { apply, discardOk, manClear } from './selection.js';

export let LBL;
export let LB = [];
export function findCell(id, sx, sy, px0, py0) {
  const dk = (X, Y) =>
    X >= 0 &&
    Y >= 0 &&
    X < 2048 &&
    Y < 2048 &&
    id[(Y * 2048 + X) * 4] + id[(Y * 2048 + X) * 4 + 1] + id[(Y * 2048 + X) * 4 + 2] < 330;
  const vl = (X, Y) => {
      let n = 0;
      for (let k = -16; k <= 16; k++) if (dk(X, Y + k)) n++;
      return n >= 32;
    },
    hl = (X, Y) => {
      let n = 0;
      for (let k = -16; k <= 16; k++) if (dk(X + k, Y)) n++;
      return n >= 32;
    };
  for (const [ox, oy] of [
    [0, 0],
    [0, 5],
    [0, -5],
    [8, 0],
    [-8, 0],
    [0, 9],
    [0, -9],
  ]) {
    const px = px0 + ox,
      py = py0 + oy;
    if (vl(px, py) || hl(px, py)) continue;
    let L = px,
      R = px,
      T = py,
      B = py;
    while (L > px - 500 && !vl(L, py)) L--;
    while (R < px + 500 && !vl(R, py)) R++;
    while (T > py - 300 && !hl(px, T)) T--;
    while (B < py + 300 && !hl(px, B)) B++;
    if (R - L >= 14 && B - T >= 14 && R - L < 1000 && B - T < 700) return { L, R, T, B };
  }
  return null;
}
export function calcLB(id) {
  const sx = 2048 / 1600,
    sy = 2048 / 1200;
  LB = [];
  LBL.forEach(l => {
    const c = findCell(id, sx, sy, Math.round((l.px || l.x) * sx), Math.round(l.y * sy));
    if (!c) return;
    const i = ((c.T + 5) * 2048 + c.R - 5) * 4,
      bg = `rgb(${id[i]},${id[i + 1]},${id[i + 2]})`;
    LB.push(
      Object.assign({}, l, {
        bg,
        rx: (c.L + 2) / sx,
        ry: (c.T + 2) / sy,
        rw: (c.R - c.L - 3) / sx,
        rh: (c.B - c.T - 3) / sy,
      })
    );
  });
}
export function drawLabels(x) {
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#000';
  LB.forEach(l0 => {
    // the head of the fuel column follows the choice Min.Fuel / On board (1.4.0-beta.83)
    const l = l0.t == 'Min.Fuel' && FUELCOL == 'board' ? { ...l0, t: 'On board' } : l0;
    x.fillStyle = l.bg;
    x.fillRect(l.rx, l.ry, l.rw, l.rh);
    x.fillStyle = '#000';
    const cx = l.rx + l.rw / 2,
      cy = l.ry + l.rh / 2,
      pre = l.b ? 'bold ' : '';
    const fit = (w, s0) => {
      for (let f = s0; f > 9; f--) {
        x.font = pre + f + 'px Arial';
        if (x.measureText(l.t).width <= w) return f;
      }
      x.font = pre + '9px Arial';
      return 9;
    };
    if (l.r) {
      const fs = fit(l.rh - 6, 15);
      x.save();
      x.translate(cx, cy);
      x.rotate(-Math.PI / 2);
      x.textAlign = 'center';
      x.fillText(l.t, 0, 0.358 * fs);
      x.restore();
      return;
    }
    const fs = 16;
    x.font = pre + fs + 'px Arial';
    if (l.l) {
      x.textAlign = 'left';
      x.fillText(l.t, l.rx + 3, cy + 0.358 * fs, l.rw - 5);
    } else {
      x.textAlign = 'center';
      x.fillText(l.t, cx, cy + 0.358 * fs, l.rw - 5);
    }
  });
  x.textBaseline = 'middle';
}
export let YC = null;
ST.MAPSHOT = null;
export const fitF = (x, t, w, s0, m) => {
  for (let f = s0; f > m; f--) {
    x.font = f + 'px Arial';
    if (x.measureText(t).width <= w) return f;
  }
  return m;
};
// A TAF too long for the ATIS cell at 14 px is shortened, step by step, only as much as needed (at 12 px or squeezed it could not be read): first without
// the time it was issued (290125Z), then the FM groups without their day (FM290400 -> FM0400), then the validity with one day (2903/2907 -> 2903/07),
// then without "KT" after the winds. Other lines and a TAF that fits stay as they are.
export function tafFit(x, t, w) {
  if (!/^TAF /.test(t)) return t;
  x.font = '14px Arial';
  const fit = s => x.measureText(s).width <= w,
    steps = [
      s => s.replace(/^(TAF \S+) \d{6}Z /, '$1 '),
      s => s.replace(/ FM\d\d(\d{4})/g, ' FM$1'),
      s => s.replace(/ (\d\d)(\d\d)\/\1(\d\d) /, ' $1$2/$3 '),
      s => s.replace(/(\d{5}(?:G\d\d)?|VRB\d\d)KT\b/g, '$1'),
    ];
  for (const f of steps) {
    if (fit(t)) break;
    t = f(t);
  }
  return t;
}
// the WEZ exposure time after the TOT carries the name of the SAM ("WEZ 12:41-13:05 9' SA-6"): each card format drops the name where the cell is too short
// for the whole line at a size that reads well (fs, with the horizontal squeeze sq of the MDC)
const WEZ_NAME = /(WEZ \d\d:\d\d-\d\d:\d\d \d+') .+$/;
export const wezFit = (x, v, w, fs, sq = 1) => {
  if (!WEZ_NAME.test(v)) return v;
  x.font = fs + 'px Arial';
  return x.measureText(v).width * sq <= w ? v : v.replace(WEZ_NAME, '$1');
};
// The ROE and SOP boxes of the Datacard: the biggest size from 14 to 12 at which every line fits the box (7 lines at most). A line that starts with a label (WPN, COMMIT, or
// a short word with a colon: "ID:", "BUGOUT:", "T/O:") has the label in bold and its text after it; a text too long goes on in the lines under it, a
// little in from the left (the label stands out), broken at a space or right after a "+" or a "/". When even at 12 the box is too short the lines get closer; what
// still does not fit is left out (fit: false; the ROE / SOP page does not let the boxes get so full: roepage.js setBoxFit).
const FREE_ROOM = 116;
const BOX_LAB = /^(WPN|COMMIT|[A-Z][A-Z0-9/&-]{0,6}:) +(\S.*)$/;
export function freeLayout(x, v, w, room = FREE_ROOM) {
  const L = String(v)
    .split('\n')
    .map(t => {
      const m = t.match(BOX_LAB);
      return m ? { lab: m[1].replace(/:$/, ''), t: m[2] } : { lab: '', t };
    });
  const wrap = (t, fs, W, W2 = W) => {
    x.font = fs + 'px Arial';
    if (x.measureText(t).width <= W) return [t];
    const P = [];
    let cur = '';
    for (const ch of t) {
      if (ch == ' ') {
        if (cur) P.push({ w: cur, sp: 1 });
        cur = '';
      } else {
        cur += ch;
        if (ch == '+' || ch == '/') {
          P.push({ w: cur, sp: 0 });
          cur = '';
        }
      }
    }
    if (cur) P.push({ w: cur, sp: 1 });
    const out = [];
    let line = '',
      prev = null;
    P.forEach(p => {
      const q = line ? line + (prev.sp ? ' ' : '') + p.w : p.w;
      if (line && x.measureText(q).width > (out.length ? W2 : W)) {
        out.push(line);
        line = p.w;
      } else line = q;
      prev = p;
    });
    if (line) out.push(line);
    return out;
  };
  // a label: in bold, then a space; the lines under it start a little in
  const labW = (lab, fs) => ((x.font = 'bold ' + fs + 'px Arial'), Math.ceil(x.measureText(lab).width + fs * 0.35));
  const rowsAt = fs => {
    const ind = Math.round(fs * 0.8);
    return L.flatMap(l => {
      if (l.t === '' && !l.lab) return [{ sep: 1 }];
      if (!l.lab) return wrap(l.t, fs, w).map(r => ({ t: r, ind: 0 }));
      const lw = labW(l.lab, fs);
      return wrap(l.t, fs, w - lw, w - ind).map((r, i) => (i ? { t: r, ind } : { t: r, lab: l.lab, ind: lw }));
    });
  };
  const hOf = (R, lh, gp) => R.reduce((s, r) => s + (r.sep ? gp : lh), 0);
  // the biggest size (half a pixel at a time) that fits, first with the normal spacing, then with closer lines; never under 12 (7 lines at most:
  // smaller is hard to read in the cockpit)
  const MIN = 12,
    cap = Math.floor(room / (MIN + 1)),
    used = rowsAt(MIN).length;
  for (let fs = 14; fs >= MIN; fs -= 0.5) {
    const R = rowsAt(fs);
    for (const [lh, gp] of [
      [fs + 2, 7],
      [fs + 1, 5],
    ])
      if (hOf(R, lh, gp) <= room) return { fs, lh, gp, rows: R, fit: true, used, cap };
  }
  const fs = MIN,
    lh = fs + 0.5,
    gp = 4,
    R = rowsAt(fs);
  while (R.length > 1 && hOf(R, lh, gp) > room) R.pop();
  while (R.length && R[R.length - 1].sep) R.pop();
  return { fs, lh, gp, rows: R, fit: false, used, cap };
}
// The notes of the Datacard: one section a label (TWR, UHF2, TGT, JTAC, IFF...), the label and the cells of a line divided by tabs (core/fillcard.js).
// The labels in a narrow column on the left, the text from the left, the cells of a line in columns of the same width (the UHF2 backups line up); a
// line too long is squeezed in width, never wrapped. The biggest size from 16 to 12 that fits; then closer lines; what still does not fit is left out.
export const NOTES_ROOM = 116,
  NOTES_GUT = 36;
export function notesLayout(x, v, room = NOTES_ROOM) {
  const rows = [];
  let lab = null;
  String(v || '')
    .replace(/\r/g, '')
    .split('\n')
    .forEach(l => {
      if (!l.trim()) {
        if (rows.length && !rows[rows.length - 1].gap) rows.push({ gap: 1 });
        return;
      }
      if (l.includes('\t')) {
        const p = l.split('\t');
        if (p[0].trim()) lab = p[0].trim();
        rows.push({ lab: p[0].trim(), cells: p.slice(1).map(c => c.trim()), sec: !!p[0].trim() && rows.length > 0 });
      } else {
        lab = null;
        rows.push({ lab: '', cells: [l.trim()], plain: 1, sec: rows.length > 0 });
      }
    });
  while (rows.length && rows[rows.length - 1].gap) rows.pop();
  const H = (lh, gp) => rows.reduce((s, r) => s + (r.gap ? 4 : lh + (r.sec ? gp : 0)), 0);
  // the biggest size from 16 (the size of the other cells) to 12 at which every line fits
  let fs = 16,
    lh = 18,
    gp = 5;
  while (fs > 12 && H(lh, gp) > room) lh = --fs + 2;
  if (H(lh, gp) > room) {
    lh = 12.5;
    gp = 3;
  }
  while (rows.length > 1 && H(lh, gp) > room) rows.pop();
  // the cells of a section share their columns
  let n = 1;
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r.gap) continue;
    n = Math.max(n, r.cells.length);
    r.cols = n;
    if (r.lab || r.plain) n = 1;
  }
  for (let i = 0, c = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.gap) continue;
    if (r.lab || r.plain) c = r.cols;
    r.cols = c;
  }
  void lab;
  return { fs, lh, gp, rows, gut: rows.some(r => r.lab) ? NOTES_GUT : 0, h: H(lh, gp) };
}
export function notesDraw(x, v, d, top, room = NOTES_ROOM) {
  const L = notesLayout(x, v, room),
    x0 = d.x + 2,
    W = d.w - 4 - L.gut;
  let yy = top;
  x.save();
  x.textAlign = 'left';
  x.textBaseline = 'middle';
  L.rows.forEach(r => {
    if (r.gap) {
      yy += 4;
      return;
    }
    if (r.sec) {
      // a thin grey line between two sections
      x.fillStyle = '#aaa';
      x.fillRect(x0, yy + L.gp / 2 - 0.5, d.w - 4, 1);
      yy += L.gp;
    }
    const cy = yy + L.lh / 2;
    if (r.lab) {
      x.font = 'bold ' + (L.fs - 2) + 'px Arial';
      x.fillStyle = '#555';
      x.fillText(r.lab, x0, cy, L.gut - 3);
    }
    x.font = L.fs + 'px Arial';
    x.fillStyle = '#000';
    const cw = W / r.cols;
    r.cells.forEach((c, i) => x.fillText(c, x0 + L.gut + i * cw, cy, (r.cells.length == 1 ? W : cw) - 4));
    yy += L.lh;
  });
  x.restore();
}
// top: the top of the box (card units), room its height
export function freeDraw(x, v, d, cx, room = FREE_ROOM, top = d.y) {
  const { fs, lh, gp, rows } = freeLayout(x, v, d.w - 4, room);
  let yy = top;
  rows.forEach(r => {
    if (r.sep) {
      const ry = yy + gp / 2;
      x.save();
      x.strokeStyle = '#999';
      x.lineWidth = 0.6;
      x.beginPath();
      x.moveTo(d.x + 30, ry);
      x.lineTo(d.x + d.w - 30, ry);
      x.stroke();
      x.restore();
      yy += gp;
      return;
    }
    x.save();
    if (r.lab) {
      x.font = 'bold ' + fs + 'px Arial';
      x.fillText(r.lab, cx, yy + lh / 2, r.ind);
    }
    x.font = fs + 'px Arial';
    x.fillText(r.t, cx + r.ind, yy + lh / 2, d.w - r.ind);
    x.restore();
    yy += lh;
  });
}
export const vy = (d, fs) => (!d.mdc && YC && YC[d.k] !== undefined ? YC[d.k] : d.y) + 0.358 * fs;
export function calcYC(x) {
  YC = {};
  const sx = 2048 / 1600,
    sy = 2048 / 1200,
    id = x.getImageData(0, 0, 2048, 2048).data;
  calcLB(id);
  FD.forEach(d => {
    const x0 = Math.round(d.x * sx) + 3,
      x1 = Math.round((d.x + d.w) * sx) - 3,
      yc = Math.round(d.y * sy);
    if (x1 - x0 < 8) return;
    const ln = y => {
      if (y < 0 || y > 2047) return false;
      let n = 0;
      for (let X = x0; X < x1; X++) {
        const i = (y * 2048 + X) * 4;
        if (id[i] + id[i + 1] + id[i + 2] < 200) n++;
      }
      return n / (x1 - x0) > 0.8;
    };
    let t = yc,
      b = yc;
    while (t > yc - 60 && !ln(t)) t--;
    while (b < yc + 60 && !ln(b)) b++;
    if (t <= yc - 60 || b >= yc + 60) return;
    while (ln(t + 1) && t < b) t++;
    while (ln(b - 1) && b > t) b--;
    if (b - t < 10 || b - t > 90) return;
    YC[d.k] = (t + b) / 2 / sy;
  });
}
export function drawLoad(x, v, d) {
  const raw = v.split(/,\s*/),
    full = raw.map(shortW),
    W = d.w - 8,
    cx = d.x + 4;
  x.fillStyle = '#000';
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  const ab = nh =>
    raw.map(s => {
      const m = s.match(/^(\d+x)\s+(.*)$/);
      if (!m) return s;
      return m[1] + abTok(shortW(s).replace(/^\d+x\s+/, ''), nh);
    });
  const one = a => a.map(s => s.replace(/^1x\s*/, '')),
    lv = d.k == 'ecm' ? [full, one(full), one(ab(false)), one(ab(true))] : [full, ab(false), ab(true)];
  x.textBaseline = 'alphabetic';
  for (const fs of [16, 15])
    for (const it of lv) {
      x.font = fs + 'px Arial';
      const t = it.join(' ');
      if (x.measureText(t).width <= W) {
        x.fillText(t, cx, vy(d, fs));
        x.textBaseline = 'middle';
        return;
      }
    }
  x.font = '15px Arial';
  const it = lv[lv.length - 1];
  let bk = 1,
    bw = 1e9;
  for (let k = 1; k < it.length; k++) {
    const a = x.measureText(it.slice(0, k).join(' ')).width,
      b = x.measureText(it.slice(k).join(' ')).width;
    if (Math.max(a, b) < bw) {
      bw = Math.max(a, b);
      bk = k;
    }
  }
  if (it.length < 2) {
    x.fillText(it.join(' '), cx, vy(d, 15), W);
    x.textBaseline = 'middle';
    return;
  }
  x.fillText(it.slice(0, bk).join(' '), cx, vy(d, 15) - 7, W);
  x.fillText(it.slice(bk).join(' '), cx, vy(d, 15) + 7, W);
  x.textBaseline = 'middle';
}
ST.MDCON = false;
export const loadImg = src =>
  new Promise((r, j) => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = j;
    i.src = src;
  });
/* MDC format: a second layout of the card (js/core/cardlayout.js), drawn by the program: no image is needed. Its cells (MFD) use the same F values as the Datacard
   where the information is the same, plus a few cells of its own (M1-M4, audio presets, data link...). The cells are scaled to the 1600 x 1200 space of the card. */
export const MFD = [];
export const MSHOT = [
  (SHOT[0] * 1600) / LAYOUT.w,
  (SHOT[1] * 1200) / LAYOUT.h,
  ((SHOT[2] - SHOT[0]) * 1600) / LAYOUT.w,
  ((SHOT[3] - SHOT[1]) * 1200) / LAYOUT.h,
];
export let BLK = null;
// the blank of the MDC format in the dark look (Kneeboard, dark datacard pages)
let BLKD = null;
const blankDark = () => {
  if (!BLKD) {
    BLKD = document.createElement('canvas');
    BLKD.width = LAYOUT.w;
    BLKD.height = LAYOUT.h;
    paintBlank(inkDc(BLKD.getContext('2d')), LAYOUT);
  }
  return BLKD;
};
export const blank = () => {
  if (!BLK) {
    BLK = document.createElement('canvas');
    BLK.width = LAYOUT.w;
    BLK.height = LAYOUT.h;
    paintBlank(BLK.getContext('2d'), LAYOUT);
  }
  return BLK;
};
// the cells of the MDC format whose text is centred (numbers, times, frequencies, codes); the others are written from the left
export const CENTERK =
  /^(step|start|chkin|taxi|to_time|ld_time|aux|tk_\w+|m[1-4]|d1|joker|bingo|ps\d|nav\d_\d|fl\d_[12fios5]|fp\d+_(st|1|2|3|5|6|10|11)|dl\d_\w+|rc\d_[1-7]|gw|drag|rot|tospec|cfg_\w+|ref|t\d_[0-3]|u\d_[0-3]|x(AD|AJ)(2[5-9]|3[0-3]))$/;
// the text of a cell that has a round button of the pilot seat starts after the button (card units, core/seatgeo.js): only while the buttons are there (a campaign with a card)
const seatOn = () => !!(ST.C && ST.CL && ST.CL.length && F.cs);
const seatInd = d => (seatOn() && seatCell(d.k, !!d.mdc) ? seatShift(d.mdc ? d.h : DC_ROW) : 0);
// the text of a cell of the MDC format. Several lines (a text with line breaks, or a multi-line cell): broken at the words to the width of the cell, in the biggest size that
// fits. One line: squeezed in width (down to 60%) before its size is reduced, so that a frequency in a narrow cell is still tall enough to read.
function mdcText(x, v, d) {
  const left = !CENTERK.test(d.k),
    ind = left ? seatInd(d) : 0,
    W = d.w - 8 - ind;
  x.textBaseline = 'middle';
  if (d.multi || v.includes('\n')) {
    const SQ = 0.82,
      top = d.y0 + (d.lt ? 13 : 3),
      room = d.h - (d.lt ? 15 : 6),
      L = v.split('\n');
    const wrap = (t, fs) => {
      x.font = fs + 'px Arial';
      const out = [];
      let cur = '';
      t.split(' ').forEach(w => {
        const q = cur ? cur + ' ' + w : w;
        if (cur && x.measureText(q).width * SQ > W) {
          out.push(cur);
          cur = w;
        } else cur = q;
      });
      out.push(cur);
      return out;
    };
    // a cell with an alternative text (d.alt: the METAR and its colour code): the text must be readable (9) or the alternative takes its place
    const MIN = d.alt && F[d.alt] ? 9 : 7;
    let fs = Math.min(15, Math.max(MIN, Math.floor(room / L.length) - 1)),
      rows = [];
    for (; fs >= MIN; fs--) {
      rows = L.flatMap(t => (t === '' ? [''] : wrap(t, fs)));
      if (rows.length * fs * 1.12 <= room) break;
    }
    if (MIN == 9 && (fs < MIN || rows.length * fs * 1.12 > room)) {
      x.save();
      x.font = 'bold ' + Math.round(Math.min(d.h * 0.55, 30)) + 'px Arial';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(F[d.alt], d.x + d.w / 2, d.y0 + (d.lt ? 13 : 3) + room / 2);
      x.restore();
      return;
    }
    const lh = Math.min(fs * 1.12, room / rows.length);
    x.font = fs + 'px Arial';
    x.textAlign = left ? 'left' : 'center';
    rows.forEach((t, i) => {
      const yy = top + lh * (i + 0.5);
      if (t === '') {
        x.save();
        x.strokeStyle = '#777';
        x.lineWidth = 0.8;
        x.beginPath();
        x.moveTo(d.x + 8, yy);
        x.lineTo(d.x + d.w - 8, yy);
        x.stroke();
        x.restore();
        return;
      }
      x.save();
      x.translate(left ? d.x + 5 + ind : d.x + d.w / 2, yy);
      x.scale(SQ, 1);
      x.fillText(t, 0, 0);
      x.restore();
    });
  } else {
    const mx = Math.max(9, Math.min(15, d.h - 4));
    let fs = mx;
    x.font = fs + 'px Arial';
    let w = x.measureText(v).width;
    while (fs > 7 && w * 0.6 > W) {
      fs--;
      x.font = fs + 'px Arial';
      w = x.measureText(v).width;
    }
    x.textAlign = left ? 'left' : 'center';
    x.textBaseline = 'alphabetic';
    let yy = vy(d, fs);
    if (!/[A-Z0-9]/.test(v)) {
      const m = x.measureText(v);
      yy = vy(d, 0) + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    }
    x.save();
    x.translate(left ? d.x + 4 + ind : d.x + d.w / 2, yy);
    x.scale(Math.min(1, W / w), 1);
    x.fillText(v, 0, 0);
    x.restore();
  }
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  x.fillStyle = '#000';
}
// dk: the dark look (x wrapped by inkDc: the colours turned as they are drawn)
// the head of the fuel column follows the choice Min.Fuel / On board (1.4.0-beta.83): the blank is painted again when it changes
const mdcFuelHead = () => {
  const s = LAYOUT.shapes.find(z => z.a == 'Y19'),
    t = FUELCOL == 'board' ? 'ON BOARD' : 'MIN FUEL';
  if (s && s.t != t) {
    s.t = t;
    BLK = null;
    BLKD = null;
  }
};
export function mdcDraw(x, dk = false) {
  mdcFuelHead();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 2048, 2048);
  x.imageSmoothingQuality = 'high';
  x.drawImage(dk ? blankDark() : blank(), 0, 0, 2048, 2048);
  x.setTransform(2048 / 1600, 0, 0, 2048 / 1200, 0, 0);
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  MFD.forEach(d => {
    let v = F[d.k];
    if (!v || (v === '---' && /^fl\d_/.test(d.k))) return;
    if (d.k == 'd1') {
      // TOT / VUL of the MDC: the times to the minute ("03:58-04:02 · WEZ 03:55-04:13 11'"); the SAM only when the line still reads well
      v = String(v)
        .replace(/(\d\d:\d\d):\d\d/g, '$1')
        .replace(/\s+-\s+/g, '-');
      const W = d.w - 8 - (CENTERK.test(d.k) ? 0 : seatInd(d));
      v = d.multi ? wezFit(x, v, W * 1.6, 11, 0.82) : wezFit(x, v, W, Math.max(9, Math.min(15, d.h - 4)) - 1, 0.85);
    }
    x.fillStyle = d.red ? '#c00000' : '#000';
    if (LOAD.includes(d.k)) {
      drawLoad(x, v, d);
      x.textAlign = 'left';
      x.fillStyle = '#000';
      return;
    }
    mdcText(x, v, d);
  });
  if (ST.MAPSHOT) {
    // the picture fills the box of the MDC without being stretched (a screenshot taken for the other card format is cut at the sides)
    const im = ST.MAPSHOT,
      k = Math.max(MSHOT[2] / im.width, MSHOT[3] / im.height),
      sw = MSHOT[2] / k,
      sh = MSHOT[3] / k;
    x.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, MSHOT[0], MSHOT[1], MSHOT[2], MSHOT[3]);
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
}
export function draw() {
  ST.CVV = (ST.CVV || 0) + 1; // the card was drawn again (the kneeboard checks then whether it changed since its last Save)
  draw0();
  if (ST.hlDraw) ST.hlDraw();
}
function draw0() {
  const c = $('cv'),
    x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (ST.MDCON) {
    mdcDraw(x);
    return;
  }
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 2048, 2048);
  x.setTransform(2048 / 1600, 0, 0, 2048 / 1200, 0, 0);
  x.drawImage(tpl, 0, 0, 1600, 1200);
  x.drawImage(tpl, 480, 195, 4, 24, 473, 195, 155, 24);
  x.drawImage(tpl, 480, 219, 12, 113, 544, 219, 12, 113);
  x.fillStyle = '#000';
  x.font = '15px Arial';
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  x.fillText('Link 16', 550, 206);
  x.drawImage(tpl, 397, 84, 4, 24, 396, 84, 74, 24);
  x.drawImage(tpl, 475, 84, 4, 24, 474, 84, 75, 24);
  x.textAlign = 'center';
  x.font = '14px Arial';
  x.fillText('GND', 433, 98);
  x.fillText('APP', 511, 98);
  x.drawImage(tpl, 476, 335, 4, 24, 474, 335, 75, 24);
  x.fillText('STN', 511, 347);
  x.fillStyle = '#c0c0c0';
  x.fillRect(843, 727, 75, 21);
  x.fillStyle = '#000';
  x.fillText('JTAC/FAC', 880, 738);
  x.fillStyle = '#c0c0c0';
  x.fillRect(711, 197, 76, 21);
  x.fillStyle = '#000';
  x.fillText('IFF 2/3 4', 749, 208, 72);
  x.fillStyle = '#c0c0c0';
  x.fillRect(843, 615, 75, 23);
  x.fillRect(843, 643, 75, 23);
  x.fillStyle = '#000';
  x.fillText('Tanker 1', 880, 627);
  x.fillText('Tanker 2', 880, 655);
  x.textAlign = 'left';
  x.textAlign = 'left';
  x.fillStyle = '#000';
  x.textBaseline = 'middle';
  x.fillStyle = '#000';
  x.font = '15px Arial';
  x.textBaseline = 'middle';
  x.fillText('Formation', 714 + fpTextX(749) - 749, 514, 70);
  const dm = fpTextX(512) - 512; // the Mach/TAS column moved
  x.drawImage(tpl, 476 + dm, 503, 3, 23, 475 + dm, 503, 37, 23);
  x.drawImage(tpl, 545 + dm, 503, 3, 23, 511 + dm, 503, 37, 23);
  x.textAlign = 'center';
  x.font = '14px Arial';
  x.fillStyle = '#333';
  x.fillText('Mach/TAS', 511 + dm, 514, 68);
  x.fillStyle = '#000';
  x.font = '15px Arial';
  x.textAlign = 'left';
  x.textAlign = 'center';
  [
    [842, 880],
    [1267, 1305],
  ].forEach(([rx, cx]) => {
    x.fillStyle = '#c0c0c0';
    x.fillRect(rx, 225, 76, 23);
    x.fillStyle = '#000';
    x.fillText('TOT/VUL', cx, 236);
  });
  x.textAlign = 'left';
  x.fillStyle = '#000';
  // the right column under the ROE / SOP heading is drawn again from white (the blank had two cells there: its line in between left black marks)
  x.fillStyle = '#fff';
  x.fillRect(1264, 921, 334, 277);
  x.fillStyle = '#000';
  x.fillRect(1261, 1024, 339, 3); // ROE | SOP, then the notes, then the ephemerides (two lines)
  x.fillRect(1261, 1147, 339, 3);
  x.fillRect(1430, 894, 3, 130);
  if (!YC) calcYC(x);
  drawLabels(x);
  x.textAlign = 'left';
  x.fillStyle = '#000';
  FD.forEach(d => {
    let v = F[d.k];
    if (!v) return;
    if (LOAD.includes(d.k)) {
      drawLoad(x, v, d);
      x.textAlign = 'left';
      return;
    }
    // the elevation of the target steerpoint (STPT 99 / 98: the Elev of the target table of the MDC) after its coordinates
    if ((d.k == 'll1' || d.k == 'll2') && /^\d+$/.test(String(F[d.k == 'll1' ? 't0_3' : 't1_3'] || '').trim()))
      v += ' · ' + Number(F[d.k == 'll1' ? 't0_3' : 't1_3']).toLocaleString('en-US') + ' ft';
    const CT = !/^(ews\d|wp\d_mode|atis|ab\d_0|fl\d_[03]|pk\d_[016]|su\d_0|sn\d|pri|sec|d1|d2|ll1|ll2)$/.test(d.k),
      cx = CT ? d.x + d.w / 2 : d.x;
    x.textAlign = CT ? 'center' : 'left';
    if (d.k == 'free') {
      notesDraw(x, v, d, 1029);
    } else if (d.k == 'roe' || d.k == 'sop') {
      // ROE and SOP side by side: the same layout as the notes (biggest size that fits, long lines wrapped), from the left
      x.textAlign = 'left';
      freeDraw(x, v, d, d.x + 2, 97, 924);
    } else if (ML.includes(d.k) || d.k == 'atis') {
      v.split('\n').forEach((t, i) => {
        if (d.k == 'atis') t = tafFit(x, t, d.w - 4);
        const fs = fitF(x, t, d.w - 4, 16, 12);
        x.font = fs + 'px Arial';
        x.fillText(
          t,
          cx,
          d.y + (d.k == 'atis' ? (v.includes('\n') ? -11 : 0) : 6) + i * (d.k == 'atis' ? 22 : d.k == 'eph' ? 20 : 17),
          d.w
        ); // the METAR and the TAF well apart
      });
    } else if (/^fl\d_3$/.test(d.k)) {
      const W = d.w - 8,
        c = [
          [16, v],
          [15, v],
          [14, v],
          [16, v.split(/\s+/)[0]],
        ];
      for (let q = 0; q < 4; q++) {
        x.font = c[q][0] + 'px Arial';
        if (q == 3 || x.measureText(c[q][1]).width <= W) {
          x.textBaseline = 'alphabetic';
          x.fillText(c[q][1], d.x + 4, vy(d, c[q][0]));
          x.textBaseline = 'middle';
          break;
        }
      }
    } else {
      const ind = CT ? 0 : seatInd(d);
      if (d.k == 'd1' || d.k == 'd2') v = wezFit(x, v, d.w - 4 - ind, 13);
      const fs = fitF(x, v, d.w - 4 - ind, 16, 11);
      x.textBaseline = 'alphabetic';
      let yy = vy(d, fs);
      if (!/[A-Z0-9]/.test(v)) {
        const m = x.measureText(v);
        yy = vy(d, 0) + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      }
      x.fillText(v, CT ? cx : d.x + 3 + ind, yy, d.w - 4 - ind);
      x.textBaseline = 'middle';
    }
    x.textAlign = 'left';
  });
  // the Bingo carries the fuel for a holding and an alternate (the landing field in IMC): marked on the card
  if (F.__bimc && F.bingo) {
    const d = FD.find(z => z.k == 'bingo');
    if (d) {
      x.save();
      x.font = 'bold 10px Arial';
      x.fillStyle = '#c00000';
      x.textAlign = 'right';
      x.textBaseline = 'top';
      x.fillText('IMC', d.x + d.w - 2, d.y - 11);
      x.restore();
    }
  }
  if (ST.MAPSHOT) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(ST.MAPSHOT, 1048, 1290, 564, 752);
  }
}
// src: the card as drawn (the canvas of the page), or a copy of it (the dark look of the Kneeboard)
export function gapless(src) {
  const cut = ST.MDCON ? [1002, 1041] : [1012, 1040],
    c = src || $('cv'),
    o = document.createElement('canvas');
  o.width = o.height = 2048;
  const q = o.getContext('2d');
  q.fillStyle = '#fff';
  q.fillRect(0, 0, 2048, 2048);
  q.imageSmoothingEnabled = true;
  q.imageSmoothingQuality = 'high';
  q.drawImage(c, 0, 0, cut[0], 2048, 0, 0, 1024, 2048);
  q.drawImage(c, cut[1], 0, 2048 - cut[1], 2048, 1024, 0, 1024, 2048);
  return o;
}
ST.C = null;
ST.CL = [];
ST.WX = null;
ST.L16 = null;
ST.IFFP = null;
ST.AUTO = null;
ST.CURK = null;
ST.CAMSEL = '';
ST.D1PREV = '';

// run 5: statements that run when the program starts (in the order of the original file)
export async function init5() {
  LBL = (() => {
    const L = [],
      a = (t, x, y, o) => L.push(Object.assign({ t, x, y }, o || {}));
    a('Page 1', 51, 14);
    a('DATACARD', 450, 14, { b: 1 });
    a('ATIS', 51, 52);
    [
      ['Airbase', 210],
      ['TCN', 355],
      ['GND', 433],
      ['APP', 511],
      ['Elv', 590],
      ['RWY', 669],
      ['ILS', 749],
    ].forEach(([t, x]) => a(t, x, 99));
    ['DEP', 'ARR', 'ALTN'].forEach((t, i) => a(t, 65, 123 + 28 * i));
    [
      ['Pos', 51],
      ['Name', 210],
      ['IDM', 355],
      ['TCN', 433],
      ['Link 16', 550, { px: 511 }],
      ['CONF-LSR', 669],
      ['IFF 2/3 4', 749],
    ].forEach(([t, x, o]) => a(t, x, 207, o));
    ['1 Lead', '2 Wing', '3 Element', '4 Wing'].forEach((t, i) => a(t, 65, 234 + 28 * i));
    [
      ['Callsign Pack', 104],
      ['Aircraft Type', 248],
      ['UHF', 355],
      ['VHF', 433],
      ['STN', 511],
      ['TCN', 590],
      ['Task', 710],
    ].forEach(([t, x]) => a(t, x, 347));
    FP_NAMES.forEach((t, j) => a(t, fpCx(j) + 0.5, 514));
    for (let i = 0; i < 24; i++) a(String(i + 1), fpCx(0) + 0.5, 542 + 28 * i);
    a('Page 2', 860, 14);
    a('DATACARD', 1260, 14, { b: 1 });
    a('Callsign', 948, 39);
    a('Package', 1145, 39);
    a('Mission', 1303, 39);
    a('Config', 973, 67, { px: 950 });
    a('TO Spec', 1305, 67);
    a('Fuel', 1470, 67);
    [
      ['A-A', 'Gross Wgt', 'Rotation', 'TO Fuel'],
      ['A-G', 'Drag ind', 'Refusal', 'AAR fuel'],
      ['ECM', 'ALOW', 'Mil Power', 'JOKER'],
      ['Tanks', 'MSL', 'Mil Climb', 'BINGO'],
    ].forEach((r, i) => r.forEach((t, j) => a(t, [865, 1145, 1305, 1470][j], 94 + 28 * i)));
    a('Primary', 881, 207);
    a('Secondary', 1304, 207);
    a('TOT/VUL', 880, 235);
    a('TOT/VUL', 1305, 235);
    a('Lat&Long', 881, 262);
    a('Lat&Long', 1304, 262);
    a('EWS = THR', 880, 290);
    [
      [970, '1 ='],
      [1080, '2 ='],
      [1185, '3 ='],
      [1290, '4 ='],
      [1430, '5 ='],
      [1560, '6 ='],
    ].forEach(([x, t]) => a(t, x, 290, { l: 1 }));
    [1023, 1388].forEach(x => ['Fuze', 'AD', 'BA', 'REL AGL'].forEach((t, i) => a(t, x, 318 + 28 * i)));
    [1145, 1510].forEach(x => ['SGL/PAIR', 'RP', 'SPACING', 'B. CODE'].forEach((t, i) => a(t, x, 318 + 28 * i)));
    a('OA1', 1145, 431);
    a('OA2', 1225, 431);
    a('PUP', 1304, 431);
    a('Pull Hdg', 1390, 431);
    [
      ['TBRG', 881, 458],
      ['RNG', 881, 486],
      ['ELV', 881, 513],
      ['Climb', 1390, 458],
      ['Pull Dwn', 1390, 486],
      ['Turn', 1390, 513],
      ['Ingress Alt', 881, 542],
      ['Rel Height', 1145, 542],
      ['Attack hdg', 1390, 542],
      ['Ingress Spd', 881, 570],
      ['Rel Spd', 1145, 570],
      ['TGT in HUD', 1390, 570],
    ].forEach(([t, x, y]) => a(t, x, y));
    [
      ['AC Type', 1010],
      ['TACAN', 1146],
      ['UHF', 1225],
      ['LOC', 1303],
    ].forEach(([t, x]) => a(t, x, 597));
    a('Notes:', 1344, 597, { l: 1 });
    ['Tanker 1', 'Tanker 2', 'AWACS', 'JSTAR', 'JTAC/FAC'].forEach((t, i) => a(t, 880, 625 + 28 * i));
    [
      ['Class', 1321],
      ['MTR', 1401],
      ['FR', 1445],
      ['MAR', 1489],
      ['DR', 1533],
      ['DOR', 1577],
    ].forEach(([t, x]) => a(t, x, 765));
    a('ROE', 1347, 905);
    a('SOP', 1515, 905);
    [
      ['Airbase', 15, 138],
      ['Flight', 15, 265],
      ['Package', 15, 417],
      ['Flightplan', 15, 849],
      ['TO / Loadout', 828, 123],
      ['TGT', 828, 235],
      ['Weapon', 828, 360],
      ['Delivery', 828, 500],
      ['Support', 828, 676],
      ['Profile 1', 856, 360],
      ['Profile 2', 1243, 360],
    ].forEach(([t, x, y]) => a(t, x, y, { r: 1 }));
    return L;
  })();
  try {
    ST.MDCON = localStorage.getItem('bmsmdc') === '1';
  } catch (e) {}
  {
    const kx = 1600 / LAYOUT.w,
      ky = 1200 / LAYOUT.h,
      inFD = new Set(FD.map(d => d.k));
    LAYOUT.fields.forEach(f => {
      if (f.img) return;
      const [x0, y0, x1, y1] = f.r,
        h = y1 - y0;
      MFD.push({
        k: f.k,
        lab: f.lab,
        grp: f.grp,
        x: x0 * kx,
        w: (x1 - x0) * kx,
        y0: y0 * ky,
        h: h * ky,
        y: (y0 + h / 2) * ky,
        multi: f.multi,
        alt: f.alt,
        lt: f.lt,
        red: f.red,
        mdc: 1,
      });
      // the cells that only the MDC has: they are cleared and kept per flight like the fields of the datacard
      if (!inFD.has(f.k) && !XD.includes(f.k)) XD.push(f.k);
    });
    // the head of the fuel column: a click switches Min.Fuel / On board (as on the Datacard)
    const fh = LAYOUT.shapes.find(z => z.a == 'Y19');
    if (fh) {
      const [x0, y0, x1, y1] = fh.r;
      MFD.push({
        k: 'fpcol',
        lab: 'Fuel column: Min.Fuel or On board',
        grp: 'Flightplan',
        x: x0 * kx,
        w: (x1 - x0) * kx,
        y0: y0 * ky,
        h: (y1 - y0) * ky,
        y: ((y0 + y1) / 2) * ky,
        mdc: 1,
      });
    }
  }
  ST.OVR = new Map();
  ST.MANK = new Set(); // manual datacard changes kept per flight (see apply)
  {
    const d1 = $('d1');
    let v = '';
    try {
      v = localStorage.getItem('bmsd1') || '';
    } catch (e) {}
    if (!v) v = new Date().toISOString().slice(0, 10);
    d1.value = v;
    CAM.setBase(v);
    ST.D1PREV = v;
    d1.onchange = async () => {
      if (!(await discardOk())) {
        d1.value = ST.D1PREV;
        return;
      }
      ST.D1PREV = d1.value;
      manClear();
      CAM.setBase(d1.value);
      try {
        localStorage.setItem('bmsd1', d1.value);
      } catch (e) {}
      if (ST.C && ST.CL.length) apply(+$('fsel').value || 0, 'fresh');
    };
  }
}
