// @ts-check
// The SEAD cards of the Kneeboard (1600 x 2400): your shots in big (launch, steerpoint or SAM, turn, range, impact), then either the plan on the map
// chosen on the Map page (kind 'map': the protected routes, your route, the rings, the launch points, the shots, the impacts, the task steerpoints) or
// the scheme (kind 'sch': a lane for each protected flight, a lane for each seat) with the events; at the bottom the table of the flight.
// The colours of the page: the HARM light blue, the impact red, what is not covered red, you green.
// D: {title, pkg, seat, seatName, k, mode, prot[], shots[{seat, mine, seatNo, sam, code, tab, ref, tl, imp, at, brg, d, tof, ok, why}], gaps[],
//     sm (the scheme model of seadpage.js), ev[{t, c, s, h}], note (the times when only your flight moves), px (the map picture and its points) | null}
import { northMark } from './northmark.js';
import { placeLabels } from './maptags.js';
import { kbPx, inkCard } from './cardink.js';
export const SDC_W = 1600,
  SDC_H = 2400;
export const SD_COL = {
  HARM: '#38bdf8',
  IMP: '#ff3b3b',
  YOU: '#4cc38a',
  GAP: '#ff3b3b',
  HIT: '#94a3b8', // presumed hit
  MATES: ['#c4b5fd', '#f9a8d4', '#fde68a', '#d6d3d1'], // the other protected flights on the scheme
};
const BG = '#f4f6f8',
  TX = '#111827',
  MU = '#3f4856',
  LN = '#a4aebb',
  AC = '#1f8a4c',
  BAD = '#c2410c',
  HB = '#0284c7', // the HARM on the light card
  F = 'system-ui, Segoe UI, sans-serif';
const hm = t => {
  const s = Math.round(t / 1000) % 86400;
  return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor((s % 3600) / 60)).padStart(2, '0');
};
const ms = t => {
  const s = Math.round(t / 1000) % 86400;
  return String(Math.floor((s % 3600) / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};

// the box of the map or the scheme on the card: under your shots, over the table of the flight (the map picture is taken in its shape)
export function cardBox(D) {
  const n = D.shots.filter(r => D.seat == null || r.mine).length,
    y = 224 + (n ? Math.min(3, n) * 162 : 70) + (n > 3 ? 30 : 0),
    nT = Math.min(10, D.shots.length),
    tableH = 50 + 36 + nT * 40 + 44 + (D.gaps.length ? 36 : 0);
  return { x: 40, y: y + 10, w: SDC_W - 80, h: SDC_H - 56 - 30 - tableH - (y + 10) - 20, tableH };
}
/** @param {CanvasRenderingContext2D} x @param {string} kind 'map' | 'sch' */
export function drawSeadCard(x, D, kind = 'map') {
  inkCard(x);
  const W = SDC_W,
    H = SDC_H,
    font = (w, s) => (x.font = w + ' ' + kbPx(s) + 'px ' + F),
    text = (t, X, Y, c = TX, a = 'left') => {
      x.fillStyle = c;
      x.textAlign = /** @type {CanvasTextAlign} */ (a);
      x.fillText(t, X, Y);
    };
  x.fillStyle = BG;
  x.fillRect(0, 0, W, H);
  x.textBaseline = 'alphabetic';
  // header
  x.fillStyle = '#e3e8ee';
  x.fillRect(0, 0, W, 170);
  font('700', 30);
  text('SEAD', 40, 56, AC);
  text('BMS CARDS', W - 40, 56, AC, 'right');
  font('700', 48);
  text(D.title, 40, 116);
  font('500', 28);
  text(D.pkg + ' · FIRST IMPACT AT ' + D.k + '% OF THE RING · ' + D.mode, 40, 156, MU);
  if (D.seatName) {
    font('700', 30);
    const t = 'YOUR SEAT ' + D.seatName,
      w = x.measureText(t).width + 40;
    x.fillStyle = AC;
    x.beginPath();
    x.roundRect(W - 40 - w, 84, w, 48, 10);
    x.fill();
    text(t, W - 60, 119, '#fff', 'right');
  }
  // your shots
  const mine = D.shots.filter(r => D.seat == null || r.mine);
  let y = 210;
  font('700', 26);
  text(D.seatName ? 'YOUR SHOTS' : 'SHOTS', 40, y, AC);
  if (D.note) {
    font('600', 22);
    text(D.note.toUpperCase(), W - 40, y, BAD, 'right');
  }
  y += 14;
  const BH = 150;
  mine.slice(0, 3).forEach(r => {
    x.strokeStyle = r.ok ? LN : BAD;
    x.lineWidth = r.ok ? 2 : 4;
    x.fillStyle = '#fff';
    x.beginPath();
    x.roundRect(40, y, W - 80, BH, 12);
    x.fill();
    x.stroke();
    x.fillStyle = AC;
    x.fillRect(40, y, 14, BH);
    font('700', 40);
    text(r.sam, 76, y + 50);
    font('500', 24);
    text((r.code != null ? 'ALIC ' + r.code : 'NO ALIC') + (r.tab ? ' · ' + r.tab : ''), 76, y + 86, MU);

    text(r.ref, 76, y + 118, MU);
    if (r.why || r.telar) {
      font('700', 22);
      text(r.why || '⚠ ONE FCR ON EACH TELAR: THE OTHERS KEEP SHOOTING', 76, y + 142, BAD);
    }
    font('500', 22);
    text('LAUNCH', 640, y + 36, MU);
    font('700', 52);
    text(r.tl, 640, y + 92, AC);
    font('500', 22);
    text(r.at, 640, y + 128, MU);
    text('TURN TO', 1060, y + 36, MU);
    font('700', 36);
    text(r.brg ? r.brg + '°' : '—', 1060, y + 80);
    font('500', 22);
    text('RANGE · TOF', 1260, y + 36, MU);
    font('700', 30);
    text(r.d ? r.d.toFixed(1) + ' NM · ' + r.tof + ' S' : '—', 1260, y + 78);
    x.fillStyle = SD_COL.IMP;
    diamond(x, 1072, y + 118, 11);
    font('600', 24);
    text('IMPACT ' + r.imp, 1092, y + 127);
    y += BH + 12;
  });
  if (!mine.length) {
    font('500', 28);
    text('No shot for your seat.', 40, y + 40, MU);
    y += 70;
  }
  if (mine.length > 3) {
    font('500', 24);
    text('+ ' + (mine.length - 3) + ' more in the table below', 40, y + 10, MU);
    y += 30;
  }
  // the table of the flight takes its room at the bottom; the map or the scheme the rest
  const B = cardBox(D),
    nT = Math.min(10, D.shots.length),
    tableH = B.tableH,
    footer = 56;
  if (kind == 'sch') scheme(x, D, B.x, B.y, B.w, B.h);
  else {
    // the map picture is dark already: its colours (and its labels) are left as they are in the dark look
    /** @type {any} */ (x).__raw = true;
    map(x, D, B.x, B.y, B.w, B.h);
    /** @type {any} */ (x).__raw = false;
  }
  // the flight
  y = H - footer - 20 - tableH;
  font('700', 26);
  text('THE FLIGHT', 40, y + 26, AC);
  y += 36;
  const C = [40, 150, 400, 620, 830, 1030, 1200];
  font('600', 20);
  ['SEAT', 'SAM', 'STPT / AIM', 'LAUNCH', 'IMPACT', 'TURN TO', 'WHERE'].forEach((h, i) => text(h, C[i], y + 26, MU));
  y += 36;
  D.shots.slice(0, nT).forEach(r => {
    if (r.mine) {
      x.fillStyle = '#e8f5ee';
      x.fillRect(30, y, W - 60, 38);
    }
    font(r.mine ? '700' : '500', 22);
    text(r.seatNo, C[0], y + 27, r.mine ? AC : TX);
    text(r.sam, C[1], y + 27);
    text(r.ref.replace('AT THE SAM', 'SAM'), C[2], y + 27);
    text(r.tl, C[3], y + 27, r.ok ? (r.mine ? AC : TX) : BAD);
    text(r.imp, C[4], y + 27);
    text(r.brg ? r.brg + '°' : '—', C[5], y + 27);
    text(r.why || r.at, C[6], y + 27, r.why ? BAD : TX);
    x.strokeStyle = LN;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(30, y + 38);
    x.lineTo(W - 30, y + 38);
    x.stroke();
    y += 40;
  });
  // the three times of the protected flights inside the rings
  {
    let X = 40;
    [
      ['COVERED', D.t3.cov, HB],
      ['PRESUMED HIT', D.t3.hit, '#64748b'],
      ['NOT COVERED', D.t3.open, D.t3.bad ? SD_COL.GAP : MU],
    ].forEach(([l, v, c]) => {
      x.fillStyle = l == 'PRESUMED HIT' ? SD_COL.HIT : c;
      x.fillRect(X, y + 14, 22, 22);
      font('600', 22);
      text(l, X + 32, y + 33, MU);
      const w = x.measureText(l).width;
      font('800', 26);
      text(v, X + 44 + w, y + 34, c);
      X += 44 + w + x.measureText(v).width + 50;
    });
    y += 36;
  }
  if (D.gaps.length) {
    font('600', 22);
    let g = D.gaps.length;
    const line = () =>
      'NOT COVERED: ' + D.gaps.slice(0, g).join(' · ') + (g < D.gaps.length ? ' · +' + (D.gaps.length - g) : '');
    while (g > 1 && x.measureText(line()).width > W - 80) g--; // the width of the card
    text(line(), 40, y + 32, SD_COL.GAP);
  }
  x.fillStyle = '#e3e8ee';
  x.fillRect(0, H - footer, W, footer);
  font('600', 22);
  text('FOR SIMULATION USE ONLY · FALCON BMS', W / 2, H - 20, MU, 'center');
}
/** the events that fit in n lines, in time order: when they are too many the ones at k% of the ring go first (the scheme has their mark), then the flights that
 * come into a ring, then the last ones; more: how many are left out
 * @template {{c: string}} T @param {T[]} ev @param {number} n @returns {{list: T[], more: number}} */
export function fitEvents(ev, n) {
  let list = ev;
  for (const c of ['k', 'in']) if (list.length > n) list = list.filter(e => e.c != c);
  list = list.slice(0, n);
  return { list, more: ev.length - list.length };
}
function diamond(x, cx, cy, r) {
  x.beginPath();
  x.moveTo(cx, cy - r);
  x.lineTo(cx + r, cy);
  x.lineTo(cx, cy + r);
  x.lineTo(cx - r, cy);
  x.closePath();
  x.fill();
}
function tri(x, cx, cy, r, fill, stroke) {
  x.fillStyle = fill;
  x.strokeStyle = stroke;
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(cx, cy - r);
  x.lineTo(cx + r * 0.9, cy + r * 0.7);
  x.lineTo(cx - r * 0.9, cy + r * 0.7);
  x.closePath();
  x.fill();
  x.stroke();
}
/** the labels on the map: dark box, coloured text; they do not cover each other nor the marks, a thin line goes to the ones not beside their point
 * @param {{x: number, y: number, t: string, c: string, bold?: boolean, dx?: number}[]} L the most important first
 * @param {[number, number, number, number][]} marks @param {[number, number, number, number]} view */
function tagsDark(x, L, marks, view) {
  const font = q => (x.font = (q.bold === false ? '600' : '700') + ' 24px ' + F),
    B = L.map(q => {
      font(q);
      return { x: q.x, y: q.y, w: x.measureText(q.t).width + 12, h: 32, dx: q.dx || 16 };
    }),
    at = placeLabels(B, { marks, view });
  at.forEach((p, i) => {
    if (!p.lead) return;
    x.strokeStyle = L[i].c;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(B[i].x, B[i].y);
    x.lineTo(p.left ? p.x + B[i].w : p.x, p.y + 16);
    x.stroke();
  });
  at.forEach((p, i) => {
    font(L[i]);
    x.fillStyle = 'rgba(0,0,0,.65)';
    x.fillRect(p.x, p.y, B[i].w, 32);
    x.fillStyle = L[i].c;
    x.textAlign = 'left';
    x.fillText(L[i].t, p.x + 6, p.y + 24);
  });
}
// the plan on the map picture
function map(x, D, PX, PY, PW, PH) {
  x.save();
  x.beginPath();
  x.roundRect(PX, PY, PW, PH, 12);
  x.clip();
  x.fillStyle = '#0d1a22';
  x.fillRect(PX, PY, PW, PH);
  const p = D.px;
  if (p && p.img) {
    // the picture keeps its shape: fitted in the box, centred
    const s = Math.min(PW / p.img.width, PH / p.img.height),
      iw = p.img.width * s,
      ih = p.img.height * s,
      ox = PX + (PW - iw) / 2,
      oy = PY + (PH - ih) / 2;
    x.drawImage(p.img, ox, oy, iw, ih);
    const c = p.pal || {},
      Q = q => /** @type {[number, number]} */ ([ox + q[0] * s, oy + q[1] * s]),
      path = (a, col, w, dash) => {
        if (a.length < 2) return;
        x.setLineDash(dash || []);
        x.lineWidth = w + 5;
        x.strokeStyle = 'rgba(0,0,0,.55)';
        x.beginPath();
        a.forEach((q, i) => (i ? x.lineTo(...Q(q)) : x.moveTo(...Q(q))));
        x.stroke();
        x.lineWidth = w;
        x.strokeStyle = col;
        x.stroke();
        x.setLineDash([]);
      };
    const ring = c.ring || '#ff9f1a';
    p.sams.forEach(z => {
      const [cx, cy] = Q(z.c),
        r = z.r * s;
      x.fillStyle = 'rgba(255,159,26,.08)';
      x.strokeStyle = ring;
      x.lineWidth = 3;
      x.setLineDash([14, 10]);
      x.beginPath();
      x.arc(cx, cy, r, 0, 7);
      x.fill();
      x.stroke();
      x.setLineDash([3, 8]);
      x.lineWidth = 2;
      x.beginPath();
      x.arc(cx, cy, r * p.k, 0, 7);
      x.stroke();
      x.setLineDash([]);
    });
    const mine = [],
      others = [],
      names = [],
      marks = /** @type {[number, number, number, number][]} */ ([]),
      mark = (mx, my, r) => marks.push([mx - r, my - r, mx + r, my + r]);
    // the labels in the picture (the flights, the distances): the ones of the card keep off them
    (p.avoid || []).forEach(b => marks.push([...Q([b[0], b[1]]), ...Q([b[2], b[3]])]));
    p.prot.forEach(a => path(a, c.mate || '#fff', 5));
    (p.segs || []).forEach(z => path(z.p, z.c, 20));
    path(p.me, c.plan || '#ffd23f', 5);
    p.shots.forEach(z => {
      path([z.l, z.a], SD_COL.HARM, z.mine ? 5 : 3, z.ok ? [] : [4, 10]);
      const [lx, ly] = Q(z.l);
      x.globalAlpha = z.mine ? 1 : 0.7;
      x.fillStyle = SD_COL.HARM;
      x.strokeStyle = '#000';
      x.lineWidth = 3;
      x.beginPath();
      x.arc(lx, ly, z.mine ? 14 : 10, 0, 7);
      x.fill();
      x.stroke();
      x.globalAlpha = 1;
      (z.mine ? mine : others).push({ x: lx, y: ly, t: z.t, c: z.mine ? SD_COL.YOU : SD_COL.HARM, bold: z.mine });
      mark(lx, ly, 12);
      if (z.imp) {
        const [ix, iy] = Q(z.imp);
        mark(ix, iy, 13);
        x.fillStyle = SD_COL.IMP;
        x.strokeStyle = '#fff';
        x.lineWidth = 2;
        diamond(x, ix, iy, 13);
        x.stroke();
      }
    });
    p.sams.forEach(z => {
      const [cx, cy] = Q(z.c);
      tri(x, cx, cy, 14, ring, '#000');
      names.push({ x: cx, y: cy, t: z.name, c: ring });
      mark(cx, cy, 13);
    });
    p.tasks.forEach(t => {
      const [tx, ty] = Q(t.p);
      tri(x, tx, ty, 18, '#fff', '#000');
      names.push({ x: tx, y: ty, t: t.name + ' · STPT ' + t.n, c: '#fff', dx: 20 });
      mark(tx, ty, 16);
    });
    tagsDark(x, [...mine, ...names, ...others], marks, [PX + 6, PY + 6, PX + PW - 6, PY + PH - 6]);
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
      x.fillStyle = '#cbd5e1';
      x.textAlign = 'right';
      x.fillText('Offline coastlines (the map tiles could not be read)', PX + PW - 20, PY + PH - 20);
    }
  } else {
    x.font = '500 ' + kbPx(28) + 'px ' + F;
    x.fillStyle = '#cbd5e1';
    x.textAlign = 'center';
    x.fillText('No map picture: show the map on the SEAD page first.', PX + PW / 2, PY + PH / 2);
  }
  x.restore();
  x.strokeStyle = LN;
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(PX, PY, PW, PH, 12);
  x.stroke();
}
// the scheme and the events (the same layout as the page, on the light card)
function scheme(x, D, PX, PY, PW, PH) {
  const m = D.sm,
    font = (w, s) => (x.font = w + ' ' + kbPx(s) + 'px ' + F),
    text = (t, X, Y, c = TX, a = 'left') => {
      x.fillStyle = c;
      x.textAlign = /** @type {CanvasTextAlign} */ (a);
      x.fillText(t, X, Y);
    },
    tw = (t, w, s) => {
      font(w, s);
      return x.measureText(t).width;
    },
    line = (x0, y0, x1, y1, c, w, dash) => {
      x.strokeStyle = c;
      x.lineWidth = w;
      x.setLineDash(dash || []);
      x.beginPath();
      x.moveTo(x0, y0);
      x.lineTo(x1, y1);
      x.stroke();
      x.setLineDash([]);
    },
    arrowHead = (xh, yh, dir, c) => {
      x.fillStyle = c;
      x.beginPath();
      x.moveTo(xh, yh);
      x.lineTo(xh - dir * 12, yh - 6);
      x.lineTo(xh - dir * 12, yh + 6);
      x.closePath();
      x.fill();
    },
    X0 = PX + 330,
    XR = PX + PW - 20,
    Xt = t => X0 + ((Math.min(Math.max(t, m.t0), m.t1) - m.t0) / (m.t1 - m.t0)) * (XR - X0),
    ring = '#d97706',
    MATES = ['#7c3aed', '#db2777', '#a16207', '#57534e'], // darker for the light card
    col = i => (i ? MATES[(i - 1) % MATES.length] : '#111827'),
    n = m.prot.length;
  // the room the parts need: A + B k (the fixed parts, the seats among them with a row for each launch, and the scaled ones)
  let rowH = 32;
  const seatH = s => Math.max(1, s.shots.length) * rowH + 12,
    A = 130 + 10 + 14 + 40 + 16 + 10 + 2 * n * 8 + m.rows.length * 6 + m.seats.reduce((a, s) => a + seatH(s), 0),
    B = 2 * n * 22 + m.rows.length * 40;
  // the events take the lower part, two columns: up to 12 rows, fewer (4 at least) when the scheme needs the room to be read (k 0.65)
  const ev = D.ev || [],
    evRows = Math.min(Math.ceil(ev.length / 2), 12, Math.max(4, Math.floor((PH - 30 - 50 - A - B * 0.65) / 32))),
    evH = ev.length ? 50 + evRows * 32 : 0,
    k = Math.max(0.3, Math.min(1.6, (PH - evH - 30 - A) / B)),
    lanes = m.seats.reduce((a, s) => a + Math.max(1, s.shots.length), 0),
    more = Math.max(0, Math.min(22, (PH - evH - 30 - A - B * k) / Math.max(1, lanes))), // the room left goes to the lanes of the seats
    SH = Math.min(PH - evH, A + B * k + lanes * more + 50); // the frame as high as what is in it
  rowH += more;
  x.fillStyle = '#fff';
  x.strokeStyle = LN;
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(PX, PY, PW, SH, 12);
  x.fill();
  x.stroke();
  const span = m.t1 - m.t0,
    step = span > 1800000 ? 300000 : span > 900000 ? 120000 : 60000;
  font('500', 20);
  const lw = x.measureText('00:00').width;
  let last = -1e9;
  for (let t = Math.ceil(m.t0 / step) * step; t <= m.t1; t += step) {
    const X = Math.min(Xt(t), PX + PW - 12 - lw / 2); // inside the frame, and only when it does not touch the one before
    if (X - last > lw + 8) text(hm(t), (last = X), PY + 28, MU, 'center');
    line(Xt(t), PY + 36, Xt(t), PY + SH - 10, '#e5e9ef', 1);
  }
  let y = PY + 60 * k + 20;
  const P0 = m.prot[0];
  font('800', 26);
  text('PACKAGE ' + m.pkg, PX + 16, PY + 70);
  font('500', 20);
  text(n + ' PROTECTED' + (P0 ? ' · FIRST IN: ' + P0.name.toUpperCase() : ''), PX + 16, PY + 96, MU);
  y = Math.max(y, PY + 110);
  const yIn = y + 20,
    gIn = 22 * k + 8,
    yRows = yIn + n * gIn + 10,
    gR = 40 * k + 6,
    yOut = yRows + m.rows.length * gR + 14,
    yEnd = yOut + n * gIn;
  // the task of the first flight in
  if (P0 && P0.task) {
    const tx = Xt(P0.task.t0);
    tri(x, tx, y - 4, 18, '#fff', '#111');
    font('800', 22);
    const lab =
        P0.name.toUpperCase() +
        ' · STPT ' +
        P0.task.n +
        ' · ' +
        hm(P0.task.t0) +
        (P0.task.loiter ? '–' + hm(P0.task.t1) : ''),
      right = tx + 24 + x.measureText(lab).width < XR;
    // on station: the line runs beside the triangle, the text goes over it
    text(lab, right ? tx + 24 : tx - 24, P0.task.loiter ? y - 22 : y + 4, TX, right ? 'left' : 'right');
    line(tx, y + 10, tx, yOut + 4, '#111', 2, [6, 6]);
    if (P0.task.loiter) {
      line(tx, y - 14, Xt(P0.task.t1), y - 14, '#111', 4);
      line(Xt(P0.task.t1), y + 10, Xt(P0.task.t1), yOut + 4, '#111', 2, [6, 6]);
    }
  }
  font('600', 18);
  text('INGRESS →', PX + 16, yIn + ((n - 1) * gIn) / 2 + 7, MU);
  // the arrows: the way in (the others above), the way out (the others below), labels in the time area, arrows shortened for them
  m.prot.forEach((f, i) => {
    const c = col(i),
      w = i ? 2 : 4,
      lab = f.name.toUpperCase(),
      role = ' ' + f.role,
      lw = tw(lab, '700', 19) + tw(role, '500', 15) + 12,
      tA = f.task ? f.task.t0 : f.t1,
      yi = yIn + (n - 1 - i) * gIn,
      xa = Math.max(Xt(f.t0), X0 + lw),
      xb = Xt(tA) - 10;
    const label = (xl, yl, align) => {
      font('700', 19);
      const a = x.measureText(lab).width;
      font('500', 15);
      const b = x.measureText(role).width;
      const x0 = align == 'right' ? xl - a - b : xl;
      font('700', 19);
      text(lab, x0, yl + 7, c);
      font('500', 15);
      text(role, x0 + a, yl + 7, c);
    };
    if (xb > xa + 14) {
      label(xa - 6, yi, 'right');
      line(xa, yi, xb, yi, c, w);
      arrowHead(xb + 2, yi, 1, c);
      if (i && f.task) {
        font('500', 16);
        text(hm(f.task.t0), xb + 8, yi + 6, c);
      }
    }
    if (!f.task) return;
    const yo = yOut + i * gIn,
      xc = Xt(f.task.t1) + 10,
      xd = Math.min(Xt(f.t1), XR - lw);
    if (xd > xc + 14) {
      line(xc, yo, xd, yo, c, w);
      arrowHead(xc - 2, yo, -1, c);
      label(xd + 6, yo, 'left');
    }
  });
  font('600', 18);
  text('← EGRESS', PX + 16, yOut + ((n - 1) * gIn) / 2 + 7, MU);
  // the SAMs
  m.rows.forEach((r, i) => {
    const yy = yRows + i * gR,
      bh = 26 * k + 4;
    font('800', 22);
    text(r.sam, X0 - 12, yy + bh - 6, ring, 'right');
    (r.on || []).forEach(([a, b]) => {
      x.globalAlpha = 0.5;
      line(Xt(a), yy + bh + 4, Xt(b), yy + bh + 4, ring, 3);
      x.globalAlpha = 1;
    });
    r.iv.forEach(([a, b]) => {
      x.fillStyle = 'rgba(217,119,6,.16)';
      x.fillRect(Xt(a), yy, Math.max(2, Xt(b) - Xt(a)), bh);
      x.strokeStyle = ring;
      x.setLineDash([8, 5]);
      x.lineWidth = 2;
      x.strokeRect(Xt(a), yy, Math.max(2, Xt(b) - Xt(a)), bh);
      x.setLineDash([]);
    });
    (r.cov || []).forEach(([a, b]) => {
      x.fillStyle = HB;
      x.fillRect(Xt(a), yy, Math.max(2, Xt(b) - Xt(a)), bh);
    });
    (r.hit || []).forEach(([a, b]) => {
      x.fillStyle = '#94a3b8';
      x.fillRect(Xt(a), yy, Math.max(2, Xt(b) - Xt(a)), bh);
    });
    r.gaps.forEach(([a, b]) => {
      x.fillStyle = 'rgba(255,59,59,.55)';
      x.fillRect(Xt(a), yy, Math.max(2, Xt(b) - Xt(a)), bh);
    });
    line(Xt(r.t85), yy - 4, Xt(r.t85), yy + bh + 4, ring, 4);
    r.imp.forEach(t => {
      x.fillStyle = SD_COL.IMP;
      x.strokeStyle = '#fff';
      x.lineWidth = 2;
      diamond(x, Xt(t), yy + bh / 2, 12);
      x.stroke();
    });
  });
  y = yEnd + 40;
  line(PX + 10, y, PX + PW - 10, y, LN, 2);
  y += 16;
  // the seats: a row for each launch (its time is in the table under the scheme); beside the bar the SAM, the impact and the aim, on the right, or on the
  // left when there is no room, shorter when neither side has the room
  m.seats.forEach(s => {
    font(s.mine ? '800' : '700', 24);
    text(s.label + (s.mine ? ' · YOU' : ''), PX + 16, y + 28, s.mine ? AC : TX);
    font('500', 20);
    text(s.used + '/' + (s.harms == null ? '?' : s.harms), X0 - 34, y + 28, MU, 'right');
    if (!s.shots.length) line(X0, y + 20, XR, y + 20, '#e5e9ef', 2);
    s.shots.forEach((z, i) => {
      const ry = y + i * rowH,
        xl = Xt(z.tl),
        xi = Xt(z.imp),
        xc = Xt(z.cover),
        w = s.mine ? '700' : '500';
      line(X0, ry + 20, XR, ry + 20, '#e5e9ef', 2);
      x.globalAlpha = s.mine ? 1 : 0.65;
      x.fillStyle = HB;
      x.fillRect(xl, ry + 12, Math.max(3, xi - xl), 16);
      x.globalAlpha = s.mine ? 0.3 : 0.2;
      x.fillRect(xi, ry + 12, Math.max(0, xc - xi), 16);
      x.globalAlpha = 1;
      font('800', 20);
      text('L', xl - 6, ry + 28, s.mine ? AC : HB, 'right');
      x.fillStyle = SD_COL.IMP;
      x.strokeStyle = '#fff';
      x.lineWidth = 2;
      diamond(x, xi, ry + 20, 13);
      x.stroke();
      const t1 = z.sam + ' · ◆ ' + ms(z.imp),
        xr = Math.max(xi + 22, xc + 8), // the text on the right starts here, on the left it ends at xe
        xe = xl - 32,
        full = [t1 + (z.aim ? ' · ' + z.aim : '') + (z.ok ? '' : ' · !'), t1 + (z.ok ? '' : ' · !'), '◆ ' + ms(z.imp)],
        fits = t => (xr + tw(t, w, 19) <= XR ? 1 : xe - tw(t, w, 19) >= X0 ? -1 : 0),
        t = full.find(fits) || full[2],
        right = fits(t) >= 0;
      font(w, 19);
      x.fillStyle = '#fff'; // the text stays readable over the grid
      const tl = x.measureText(t).width;
      x.fillRect(right ? xr - 4 : xe - tl - 4, ry + 8, tl + 8, 24);
      text(t, right ? xr : xe, ry + 27, s.mine ? AC : MU, right ? 'left' : 'right');
    });
    y += seatH(s);
  });
  // the events
  if (ev.length) {
    let ey = PY + SH + 40;
    const { list, more: out } = fitEvents(ev, evRows * 2);
    font('700', 26);
    text('EVENTS', PX, ey, AC);
    if (out) {
      const w = x.measureText('EVENTS').width;
      font('500', 20);
      text('+ ' + out + ' more on the page', PX + w + 18, ey, MU);
    }
    ey += 8;
    const colE = c =>
      c == 'me'
        ? AC
        : c == 'harm'
          ? HB
          : c == 'imp'
            ? SD_COL.IMP
            : c == 'gap'
              ? SD_COL.GAP
              : c == 'in' || c == 'k'
                ? '#b45309'
                : TX;
    list.forEach((e, i) => {
      const cx = PX + (i < evRows ? 0 : PW / 2),
        cy = ey + 28 + (i % evRows) * 32;
      font('500', 21);
      text(e.t, cx, cy, MU);
      const tw = x.measureText(e.t).width; // the time as wide as it is drawn (heavier for the cockpit)
      font(e.c == 'me' || e.c == 'task' ? '800' : '600', 21);
      const X = cx + Math.max(104, tw + 14);
      text(e.s, X, cy, colE(e.c));
      if (e.h) text('· ' + e.h, X + x.measureText(e.s).width + 10, cy, '#64748b');
    });
  }
}
