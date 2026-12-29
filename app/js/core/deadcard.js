// @ts-check
// The DEAD card of the Kneeboard (1600 x 2400): your role in big (four boxes: the role, then the times and the headings of it), the warnings (one fire
// control radar on each launcher; the altitude or the speed), then the map (kind 'map': the picture of the Map page with the plan drawn on it) or the
// scheme (kind 'sch': a lane for each seat), the steps (yours green), the nav offsets of the anchors and the roles of the flight.
// D: {title, sub, tgt, rings, seatName, box[[label, big, small] x4], telar, alt, steps[{me, s}], oa, seats[{me, seat, role, times}],
//     lanes[{seat, me, col, name, ph[{a, b, k, l}], mk[{t, s}]}], px (the map picture and the plan in its pixels) | null}
import { northMark } from './northmark.js';
import { kbPx, inkCard, fitSize, fitTwo, textRows } from './cardink.js';
import { drawTags, cornerBoxes } from './maptags.js';
import { SD_COL } from './seadcard.js';
import { CARD_EDGE } from './mapink.js';

// the phases of the scheme (the page and the card): their colour and name
export const DD_PH = {
  run: ['#cbd5e1', 'approach, turn in'],
  arc: ['#f59e0b', 'bait (inside the WEZ)'],
  orb: ['#2dd4bf', 'the killer round outside the WEZ'],
  def: ['#f87171', 'defend, back to the anchor'],
  back: ['#64748b', 'on round, back, egress'],
  atk: ['#3b82f6', 'attack, turn in to shoot'],
  hold: ['#64748b', 'at the anchor'],
  cover: ['#e879f9', 'cover'],
  harm: [SD_COL.HARM, 'HARM in flight'],
};
export const DDC_W = 1600,
  DDC_H = 2400;
const BG = '#f4f6f8',
  TX = '#111827',
  MU = '#3f4856',
  LN = '#a4aebb',
  AC = '#1f8a4c',
  BAD = '#b91c1c',
  HD = '#374151', // the section titles
  F = 'system-ui, Segoe UI, sans-serif';
const hm = t => {
  const s = Math.round(t / 1000) % 86400;
  return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor((s % 3600) / 60)).padStart(2, '0');
};
const TOP = 190;
const warnH = D => (D.telar >= 0 ? 84 : 0) + (D.alt ? 70 : 0);
// the steps in the width of the card: one line, or two when the step is long
const STEP_W = DDC_W - 140;
const stepRows = D =>
  textRows(
    D.steps,
    STEP_W,
    o => o.s,
    o => (o.me || o.sh ? '700 ' : '500 ') + kbPx(23) + 'px ' + F
  ).slice(0, 8);
const stepsH = D => 50 + stepRows(D).reduce((h, l) => h + 8 + l.length * 32, 0);
const oaH = D => (D.oa ? 50 + (D.oa.oa2 ? 3 : 2) * 40 + 10 : 0);
const seatsH = D => 50 + 36 + D.seats.length * 40;
/** the box of the map or the scheme: under the role and the warnings, over the steps, the offsets and the flight */
export function deadBox(D) {
  const y = TOP + 60 + warnH(D) + 210 + 20,
    bottom = DDC_H - 56 - 20 - seatsH(D) - oaH(D) - stepsH(D) - 20;
  return { x: 40, y, w: DDC_W - 80, h: Math.max(300, bottom - y) };
}
/** @param {CanvasRenderingContext2D} x @param {string} kind 'map' | 'sch' */
export function drawDeadCard(x, D, kind = 'map') {
  inkCard(x);
  const W = DDC_W,
    H = DDC_H,
    font = (w, s) => (x.font = w + ' ' + kbPx(s) + 'px ' + F),
    text = (t, X, Y, c = TX, a = 'left') => {
      x.fillStyle = c;
      x.textAlign = /** @type {CanvasTextAlign} */ (a);
      x.fillText(t, X, Y);
    },
    // a text in its room: smaller (a big one down to 60 %, a small one down to the 22 px that the cockpit can read), then cut
    fitText = (t, X, Y, maxW, c, w, s) => {
      const [k, v] = fitSize(t, maxW, kbPx(s), s >= 40 ? s * 0.6 : 22, (z, q) => {
        x.font = w + ' ' + z + 'px ' + F;
        return x.measureText(q).width;
      });
      x.font = w + ' ' + k + 'px ' + F;
      text(v, X, Y, c);
    },
    // the small text of a box: one line, or two when it is long
    small = (t, X, Y, maxW) => {
      const [k, l] = fitTwo(t, maxW, kbPx(22), 22, (z, q) => {
        x.font = '500 ' + z + 'px ' + F;
        return x.measureText(q).width;
      });
      x.font = '500 ' + k + 'px ' + F;
      l.forEach((q, i) => text(q, X, Y + (l.length > 1 ? 28 * i - 13 : 0), MU));
    };
  x.fillStyle = BG;
  x.fillRect(0, 0, W, H);
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#e3e8ee';
  x.fillRect(0, 0, W, 170);
  font('700', 30);
  text('DEAD', 40, 56, BAD);
  text('BMS CARDS', W - 40, 56, AC, 'right');
  font('700', 48);
  text(D.title, 40, 116);
  font('500', 28);
  text(D.sub, 40, 156, MU);
  if (D.seatName) {
    font('700', 30);
    const t = 'YOUR SEAT ' + D.seatName,
      w = x.measureText(t).width + 40;
    x.fillStyle = '#374151';
    x.beginPath();
    x.roundRect(W - 40 - w, 84, w, 48, 10);
    x.fill();
    text(t, W - 60, 119, '#fff', 'right');
  }
  let y = TOP;
  font('700', 32);
  text('▲ ' + D.tgt, 40, y + 30, '#c2410c');
  font('500', 24);
  text(D.rings, 40, y + 62, MU);
  y += 80;
  // the warnings
  if (D.telar >= 0) {
    x.fillStyle = '#fde8e8';
    x.strokeStyle = BAD;
    x.lineWidth = 4;
    x.beginPath();
    x.roundRect(40, y, W - 80, 72, 10);
    x.fill();
    x.stroke();
    font('800', 30);
    text('⚠ ONE FCR ON EACH TELAR', 64, y + 46, BAD);
    font('500', 24);
    text('a hit kills one launcher (' + D.telar + ' alive): the others keep shooting', 560, y + 46, BAD);
    y += 84;
  }
  if (D.alt) {
    x.fillStyle = '#fff6c2';
    x.strokeStyle = '#d4a106';
    x.lineWidth = 3;
    x.beginPath();
    x.roundRect(40, y, W - 80, 58, 10);
    x.fill();
    x.stroke();
    fitText('⚠ ' + D.alt, 64, y + 38, W - 130, '#7a5a00', '600', 24);
    y += 70;
  }
  // your role
  const bw = (W - 80 - 3 * 16) / 4;
  // green only for a launch or an attack (the 4th field); the role in its colour
  D.box.forEach(([l, b, s, go], i) => {
    const bx = 40 + i * (bw + 16);
    x.fillStyle = '#fff';
    x.strokeStyle = go ? AC : i ? LN : roleInk(b);
    x.lineWidth = i && !go ? 2 : 4;
    x.beginPath();
    x.roundRect(bx, y, bw, 190, 12);
    x.fill();
    x.stroke();
    if (!l && !b) return;
    font('600', 22);
    text(l, bx + 22, y + 40, MU);
    fitText(b, bx + 22, y + 112, bw - 40, go ? AC : i ? TX : roleInk(b), '800', i ? 50 : 54);
    small(s, bx + 22, y + 160, bw - 40);
  });
  // the map or the scheme
  const B = deadBox(D);
  if (kind == 'sch') scheme(x, D, B.x, B.y, B.w, B.h);
  else {
    // the map picture is dark already: its colours (and its labels) are left as they are in the dark look
    /** @type {any} */ (x).__raw = true;
    map(x, D, B.x, B.y, B.w, B.h);
    /** @type {any} */ (x).__raw = false;
  }
  // the steps
  y = B.y + B.h + 20;
  font('700', 26);
  text('STEPS', 40, y + 30, HD);
  y += 50;
  const R = stepRows(D);
  D.steps.slice(0, 8).forEach((o, i) => {
    const h = 8 + R[i].length * 32,
      b = o.me || o.sh ? '700' : '500';
    if (o.me) {
      x.fillStyle = '#e8f5ee';
      x.fillRect(30, y - 2, W - 60, h - 2);
    }
    font(b, 23);
    text(i + 1 + '.', 44, y + 26, o.me ? AC : MU);
    R[i].forEach((l, k) => fitText(l, 84, y + 26 + k * 32, STEP_W, o.me ? AC : TX, b, 23));
    y += h;
  });
  // the nav offsets
  if (D.oa) {
    y += 10;
    font('700', 26);
    text(
      'NAV OFFSETS · FROM STPT ' + D.oa.n + (D.oa.n >= 1 && D.oa.n <= 24 ? '' : ' (TYPE THEM ON BOARD, DED)'),
      40,
      y + 30,
      HD
    );
    y += 50;
    const C = [40, 260, 520, 760, 980];
    font('600', 20);
    ['', 'BRG', 'RNG', 'ELEV', 'ANCHOR'].forEach((h, i) => text(h, C[i], y + 24, MU));
    y += 40;
    [
      ['OA1', D.oa.oa1, 'ANCHOR', TX],
      ['OA2', D.oa.oa2, 'K · KILLER', '#1d4ed8'],
    ]
      .filter(r => r[1])
      .forEach(([k, a, l, c]) => {
        font('700', 26);
        text(k, C[0], y + 26);
        text(String(a.brg).padStart(3, '0') + '°', C[1], y + 26);
        text(a.nm.toFixed(1) + ' NM', C[2], y + 26);
        text(
          Math.round(a.el || 0)
            .toLocaleString('en-US')
            .replace(/,/g, ' ') + ' FT',
          C[3],
          y + 26
        );
        text(l, C[4], y + 26, c);
        y += 40;
      });
  }
  // the flight
  y = H - 56 - 20 - seatsH(D);
  font('700', 26);
  text('THE FLIGHT', 40, y + 30, HD);
  y += 50;
  const C = [40, 340, 580];
  font('600', 20);
  ['SEAT', 'ROLE', 'TIMES'].forEach((h, i) => text(h, C[i], y + 24, MU));
  y += 36;
  D.seats.forEach(r => {
    if (r.me) {
      x.fillStyle = '#e5e7eb';
      x.fillRect(30, y, W - 60, 38);
    }
    font(r.me ? '700' : '500', 23);
    text(r.seat + (r.me ? ' · YOU' : ''), C[0], y + 27, TX);
    font('700', 23);
    text(r.role, C[1], y + 27, roleInk(r.role));
    font(r.me ? '700' : '500', 23);
    text(r.times, C[2], y + 27, r.me && r.go ? AC : TX);
    x.strokeStyle = LN;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(30, y + 38);
    x.lineTo(W - 30, y + 38);
    x.stroke();
    y += 40;
  });
  x.fillStyle = '#e3e8ee';
  x.fillRect(0, H - 56, W, 56);
  font('600', 22);
  text('FOR SIMULATION USE ONLY · FALCON BMS', W / 2, H - 20, MU, 'center');
}
// the role colours of the page are for a dark screen: darker ones on the light card
const roleInk = r => ({ SHOOTER: '#1d4ed8', HUNTER: '#15803d', KILLER: '#1d4ed8', COVER: '#a21caf' })[r] || TX;

function map(x, D, PX, PY, PW, PH) {
  x.save();
  x.beginPath();
  x.roundRect(PX, PY, PW, PH, 12);
  x.clip();
  x.fillStyle = '#0d1a22';
  x.fillRect(PX, PY, PW, PH);
  const p = D.px;
  if (p && p.img) {
    const s = Math.min(PW / p.img.width, PH / p.img.height),
      iw = p.img.width * s,
      ih = p.img.height * s,
      ox = PX + (PW - iw) / 2,
      oy = PY + (PH - ih) / 2;
    x.drawImage(p.img, ox, oy, iw, ih);
    const Q = q => /** @type {[number, number]} */ ([ox + q[0] * s, oy + q[1] * s]),
      [cx, cy] = Q(p.sam.c),
      circ = (r, col, w, dash, fill) => {
        x.setLineDash(dash);
        x.beginPath();
        x.arc(cx, cy, r * s, 0, 7);
        if (fill) {
          x.fillStyle = fill;
          x.fill();
        }
        // a light map: a dark edge, but for the red of the SAM rings, which can be read without (core/mapink.js)
        if (p.lt && col != p.ring) {
          x.lineWidth = w + 5;
          x.strokeStyle = CARD_EDGE;
          x.stroke();
          w += 1;
        }
        x.lineWidth = w;
        x.strokeStyle = col;
        x.stroke();
        x.setLineDash([]);
      };
    circ(p.sam.R, p.ring, 3, [14, 10], 'rgba(255,159,26,.08)');
    circ(p.sam.Recm, '#ff3b3b', 2.5, [6, 6]);
    circ(p.sam.Rdet, p.ring, 2, [3, 9]);
    if (p.sam.rTh) circ(p.sam.rTh, SD_COL.HARM, 2.5, [12, 10]);
    if (p.sam.seek) circ(p.sam.seek, '#22d3ee', 2.5, [3, 9]);
    if (p.sam.foot && p.sam.foot.length > 2) {
      // the footprint of the HARM submode (the heart of EOM / RUK, the wedge of PB)
      x.beginPath();
      p.sam.foot.forEach((q, i) => (i ? x.lineTo(...Q(q)) : x.moveTo(...Q(q))));
      x.fillStyle = 'rgba(255,255,255,.07)';
      x.fill();
      if (p.lt) {
        x.lineWidth = 7;
        x.strokeStyle = CARD_EDGE;
        x.stroke();
      }
      x.lineWidth = 3;
      x.strokeStyle = '#fff';
      x.stroke();
    }
    p.paths.forEach(a => {
      if (a.pts.length < 2) return;
      x.setLineDash(a.dash ? [14, 12] : []);
      x.beginPath();
      a.pts.forEach((q, i) => (i ? x.lineTo(...Q(q)) : x.moveTo(...Q(q))));
      x.lineWidth = a.w + (a.me ? 9 : 5);
      x.strokeStyle = p.lt ? CARD_EDGE : 'rgba(0,0,0,.55)';
      x.stroke();
      x.lineWidth = a.me ? a.w * 1.6 : a.w;
      x.strokeStyle = a.col;
      x.stroke();
      x.setLineDash([]);
    });
    const tags = [],
      marks = [/** @type {[number, number, number, number]} */ ([cx - 15, cy - 17, cx + 15, cy + 13])];
    p.marks.forEach(m => {
      const [mx, my] = Q(m.p);
      if (m.k == 'imp') {
        x.fillStyle = SD_COL.IMP;
        x.strokeStyle = '#fff';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(mx, my - 15);
        x.lineTo(mx + 15, my);
        x.lineTo(mx, my + 15);
        x.lineTo(mx - 15, my);
        x.closePath();
        x.fill();
        x.stroke();
        marks.push([mx - 16, my - 16, mx + 16, my + 16]);
        return;
      }
      marks.push([mx - 12, my - 12, mx + 12, my + 12]);
      x.fillStyle = m.col;
      x.strokeStyle = '#000';
      x.lineWidth = 3;
      x.beginPath();
      if (m.k == 'anc') x.rect(mx - 10, my - 10, 20, 20);
      else x.arc(mx, my, 11, 0, 7);
      x.fill();
      x.stroke();
      if (m.l) tags.push({ x: mx, y: my, t: m.l, c: m.tc || m.col });
    });
    x.fillStyle = p.ring;
    x.strokeStyle = '#000';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(cx, cy - 16);
    x.lineTo(cx + 14, cy + 11);
    x.lineTo(cx - 14, cy + 11);
    x.closePath();
    x.fill();
    x.stroke();
    // the names: apart from each other, off the points and off the names in the picture
    const box = b => /** @type {[number, number, number, number]} */ ([...Q([b[0], b[1]]), ...Q([b[2], b[3]])]);
    drawTags(x, [{ x: cx, y: cy, t: p.sam.name, c: p.ring, dx: 20 }, ...tags], {
      marks: [...(p.avoid || []).map(box), ...cornerBoxes(PX, PY, PW, PH, p, s), ...marks],
      soft: (p.soft || []).map(box),
      lt: p.lt,
      view: [PX + 6, PY + 6, PX + PW - 6, PY + PH - 6],
      font: F,
      px: kbPx(24),
    });
    northMark(x, PX + 20, PY + 20); // the north (user, beta.93)
    if (p.nm > 0) {
      const L = 10 * p.nm * s;
      x.fillStyle = 'rgba(0,0,0,.6)';
      x.fillRect(PX + 20, PY + PH - 70, L + 40, 50);
      x.strokeStyle = '#fff';
      x.lineWidth = 4;
      x.beginPath();
      x.moveTo(PX + 40, PY + PH - 32);
      x.lineTo(PX + 40 + L, PY + PH - 32);
      x.stroke();
      x.font = '600 ' + kbPx(22) + 'px ' + F;
      x.fillStyle = '#fff';
      x.textAlign = 'left';
      x.fillText('10 NM', PX + 40, PY + PH - 42);
    }
    if (p.coast) {
      x.font = '500 ' + kbPx(20) + 'px ' + F;
      x.fillStyle = p.lt ? '#1d2733' : '#cbd5e1';
      x.textAlign = 'right';
      x.fillText('Offline coastlines (the map tiles could not be read)', PX + PW - 20, PY + PH - 20);
    }
  } else {
    x.font = '500 ' + kbPx(28) + 'px ' + F;
    x.fillStyle = '#cbd5e1';
    x.textAlign = 'center';
    x.fillText('No map picture: show the map on the DEAD page first.', PX + PW / 2, PY + PH / 2);
  }
  x.restore();
  x.strokeStyle = LN;
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(PX, PY, PW, PH, 12);
  x.stroke();
}
function scheme(x, D, PX, PY, PW, PH) {
  x.fillStyle = '#fff';
  x.strokeStyle = LN;
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(PX, PY, PW, PH, 12);
  x.fill();
  x.stroke();
  const L = D.lanes,
    ts = L.flatMap(l => l.ph.flatMap(p => [p.a, p.b]));
  if (!ts.length) return;
  const t0 = Math.min(...ts) - 30000,
    t1 = Math.max(...ts) + 30000,
    X0 = PX + 250,
    XR = PX + PW - 30,
    Xt = t => X0 + ((t - t0) / (t1 - t0)) * (XR - X0),
    span = t1 - t0,
    step = span > 1800000 ? 300000 : span > 900000 ? 120000 : 60000,
    lh = Math.min(170, (PH - 170) / Math.max(1, L.length)),
    yy = PY + 76,
    used = new Set(),
    um = new Set(),
    dark = {
      run: '#64748b',
      arc: '#d97706',
      orb: '#0d9488',
      def: '#dc2626',
      back: '#64748b',
      atk: '#1d4ed8',
      hold: '#475569',
      cover: '#a21caf',
      harm: '#0284c7',
    },
    way = (p, dir) => (p.d == 'in' ? '→' : p.d == 'out' ? '←' : dir > 0 ? '↻' : '↺');
  x.font = '500 ' + kbPx(22) + 'px ' + F;
  x.textAlign = 'center';
  for (let t = Math.ceil(t0 / step) * step; t <= t1; t += step) {
    x.strokeStyle = '#e5e9ee';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(Xt(t), PY + 50);
    x.lineTo(Xt(t), yy + L.length * lh - 10);
    x.stroke();
    x.fillStyle = MU;
    x.fillText(hm(t), Xt(t), PY + 38);
  }
  // the SAM shoots: a red line across the lanes
  (D.samAt || []).forEach(t => {
    x.strokeStyle = '#dc2626';
    x.lineWidth = 2.5;
    x.setLineDash([8, 6]);
    x.beginPath();
    x.moveTo(Xt(t), PY + 50);
    x.lineTo(Xt(t), yy + L.length * lh - 10);
    x.stroke();
    x.setLineDash([]);
  });
  L.forEach((l, i) => {
    const y = yy + i * lh,
      ink = roleInk(l.name);
    x.textAlign = 'left';
    x.font = '700 ' + kbPx(28) + 'px ' + F;
    x.fillStyle = TX;
    x.fillText(l.seat + (l.me ? ' · YOU' : ''), PX + 24, y + 36);
    x.font = '700 ' + kbPx(22) + 'px ' + F;
    x.fillStyle = ink;
    x.fillText(l.name, PX + 24, y + 68);
    const rows = [-1e9, -1e9]; // the labels: a second row when they would overlap
    l.ph.forEach(p => {
      const a = Xt(p.a),
        b = Xt(p.b),
        w = Math.max(3, b - a),
        dash = p.k == 'def' || p.k == 'cover' || p.k == 'back',
        pc = dark[p.k] || ink;
      used.add(p.k);
      if (p.k == 'harm') {
        x.fillStyle = pc;
        x.fillRect(a, y + 60, w, 10);
        return;
      }
      x.globalAlpha = p.k == 'def' ? 0.06 : dash ? 0.25 : 0.85;
      x.fillStyle = pc;
      x.fillRect(a, y + 14, w, 38);
      x.globalAlpha = 1;
      x.strokeStyle = pc;
      x.lineWidth = p.k == 'def' ? 3 : 2;
      x.setLineDash(dash ? [10, 7] : []);
      x.strokeRect(a, y + 14, w, 38);
      x.setLineDash([]);
      // the way, along the bar
      const n = Math.max(1, Math.floor(w / 140));
      x.font = '800 ' + kbPx(26) + 'px ' + F;
      x.textAlign = 'center';
      x.fillStyle = dash ? pc : '#fff';
      if (w > 30) for (let k = 0; k < n; k++) x.fillText(way(p, l.dir), a + ((k + 0.5) * w) / n, y + 42);
      x.textAlign = 'left';
      if (p.l) {
        x.font = '500 ' + kbPx(20) + 'px ' + F;
        x.fillStyle = MU;
        const s = p.l + ' ' + hm(p.a),
          r = rows.findIndex(e => a + 4 >= e + 12);
        if (r >= 0 && (r == 0 || lh >= 125)) {
          x.fillText(s, a + 4, y + 92 + r * 24);
          rows[r] = a + 4 + x.measureText(s).width;
        }
      }
    });
    l.mk.forEach(m => {
      const mx = Xt(m.t);
      um.add(m.s);
      if (m.s == '◆') {
        x.fillStyle = SD_COL.IMP;
        x.beginPath();
        x.moveTo(mx, y + 50);
        x.lineTo(mx + 13, y + 64);
        x.lineTo(mx, y + 78);
        x.lineTo(mx - 13, y + 64);
        x.closePath();
        x.fill();
      } else if (m.s == 'L') {
        x.fillStyle = '#0284c7';
        x.beginPath();
        x.arc(mx, y + 64, 9, 0, 7);
        x.fill();
        x.font = '800 ' + kbPx(22) + 'px ' + F;
        x.textAlign = 'center';
        x.fillStyle = l.me ? AC : '#0284c7';
        x.fillText('L ' + hm(m.t), mx, y + 8);
      } else if (m.s == 'SAM') {
        x.fillStyle = '#dc2626';
        x.beginPath();
        x.moveTo(mx, y - 6);
        x.lineTo(mx + 11, y + 12);
        x.lineTo(mx - 11, y + 12);
        x.closePath();
        x.fill();
      } else if (m.s == 'A') {
        x.strokeStyle = '#475569';
        x.lineWidth = 3;
        x.beginPath();
        x.moveTo(mx, y + 20);
        x.lineTo(mx + 12, y + 33);
        x.lineTo(mx, y + 46);
        x.lineTo(mx - 12, y + 33);
        x.closePath();
        x.stroke();
      } else if (m.s == 'T') {
        x.fillStyle = TX;
        x.beginPath();
        x.moveTo(mx - 7, y - 4);
        x.lineTo(mx + 9, y + 5);
        x.lineTo(mx - 7, y + 14);
        x.closePath();
        x.fill();
      } else {
        x.font = '900 ' + kbPx(26) + 'px ' + F;
        x.textAlign = 'center';
        x.fillStyle = m.s == '+' ? '#1d4ed8' : '#dc2626';
        x.fillText(m.s == '+' ? '✚' : m.s, mx, y + 10);
      }
      x.textAlign = 'left';
    });
  });
  // the legend: the phases, the ways and the events used
  let lx = PX + 24,
    ly = PY + PH - 70,
    dry = true,
    rows = 1;
  x.font = '500 ' + kbPx(20) + 'px ' + F;
  x.textAlign = 'left';
  // laid out twice: first only counted (its rows), then drawn from as high as they need
  const item = (draw, label, sw = 32) => {
    x.font = '500 ' + kbPx(20) + 'px ' + F;
    const w = sw + 8 + x.measureText(label).width;
    if (lx + w > PX + PW - 20) {
      lx = PX + 24;
      ly += 30;
      rows++;
    }
    if (dry) {
      lx += w + 18;
      return;
    }
    draw(lx, ly);
    x.font = '500 ' + kbPx(20) + 'px ' + F;
    x.fillStyle = MU;
    x.fillText(label, lx + sw, ly + 16);
    lx += w + 18;
  };
  const legend = () => {
    Object.keys(DD_PH)
      .filter(k => used.has(k))
      .forEach(k =>
        item((X, Y) => {
          x.fillStyle = dark[k];
          x.globalAlpha = k == 'def' ? 0.15 : 0.85;
          x.fillRect(X, Y + 2, 24, 16);
          x.globalAlpha = 1;
        }, DD_PH[k][1])
      );
    item(
      (X, Y) => {
        x.font = '800 ' + kbPx(18) + 'px ' + F;
        x.fillStyle = TX;
        x.fillText('→ ← ↻', X, Y + 17);
      },
      'to, away from, round the SAM',
      80
    );
    [
      ['L', '#0284c7', 'HARM launch'],
      ['◆', SD_COL.IMP, 'HARM impact'],
      ['SAM', '#dc2626', 'the SAM shoots'],
      ['N', '#dc2626', 'notch, chaff'],
      ['+', '#1d4ed8', 'mark'],
      ['A', '#475569', 'at the anchor'],
    ]
      .filter(([k]) => um.has(k))
      .forEach(([k, col, lab]) =>
        item((X, Y) => {
          x.font = '900 ' + kbPx(20) + 'px ' + F;
          x.fillStyle = col;
          x.fillText(k == '+' ? '✚' : k == 'SAM' ? '▲' : k == 'A' ? '◇' : k == 'L' ? '●' : k, X + 2, Y + 17);
        }, lab)
      );
  };
  legend();
  dry = false;
  lx = PX + 24;
  ly = PY + PH - 10 - rows * 30;
  legend();
}
