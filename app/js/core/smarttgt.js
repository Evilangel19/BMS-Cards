// @ts-check
// The Smart Target card (core/smartcard.js look): the key box (the target, its elevation, the DMPIs, the attack heading, the position, the status), a
// sketch of the target area north up (the buildings of the objective at their size, the DMPIs numbered in red, the way in and out of the attack, the
// attack heading), the DMPIs with their position and elevation (or, with no DMPI, the main parts of the target, a letter each), the other parts counted by
// kind, the threats, the remarks.
// D: {title, right, key, cx, cy (km), feats [{x, y, kind, st, name}], dmpis [{x, y, n, short}], ing [[[x, y]...]], egr, hdg, around (features of the other parts of the place), rows [{id, name, la, lo, elv, dmpi}], refs [{id, x, y}], groups [text], comps [text], notes [text]}
import {
  scFrame,
  scKey,
  scSec,
  scEnd,
  scText,
  scLine,
  scTri,
  scArrow,
  scRing,
  scDot,
  refSymbol,
  labeller,
  wrap,
  scTerrain,
} from './smartcard.js';
import { featLook } from './tgtlook.js';

// the target area box (units of the card) and its view: the buildings, the DMPIs and the runways of an airbase, at least 600 m. The page asks the
// terrain for this view (tgtArea(D).grid: the cell centres in km) before drawing
// the grey of the runways and the taxiways (light: the buildings, the DMPIs and the lines read over them; the ink of the cards makes them darker)
export const RWY = '#c4c4c4',
  TAXI = '#dcdcdc';
export const TGT_BOX = [12, 168, 436, 236],
  TGT_NX = 120,
  TGT_NY = Math.round((TGT_NX * 236) / 436);
export function tgtArea(D) {
  const [, , BW, BH] = TGT_BOX,
    pts = [
      ...D.feats,
      ...D.dmpis,
      ...(D.refs || []),
      { x: D.cx, y: D.cy },
      ...((D.air && D.air.rwy) || []).flatMap(r => r.c.map(q => ({ x: q[0], y: q[1] }))),
    ],
    xs = pts.map(p => p.x),
    ys = pts.map(p => p.y),
    span = Math.max(
      0.6,
      (Math.max(...xs) - Math.min(...xs)) * 1.3,
      ((Math.max(...ys) - Math.min(...ys)) * 1.3 * BW) / BH
    ),
    cx = (Math.max(...xs) + Math.min(...xs)) / 2,
    cy = (Math.max(...ys) + Math.min(...ys)) / 2,
    sc = BW / span, // units per km
    grid = [];
  for (let j = 0; j < TGT_NY; j++)
    for (let i = 0; i < TGT_NX; i++)
      grid.push([cx + (((i + 0.5) / TGT_NX) * BW - BW / 2) / sc, cy - (((j + 0.5) / TGT_NY) * BH - BH / 2) / sc]);
  return { span, cx, cy, sc, grid, key: [cx, cy, span].map(v => v.toFixed(3)).join(',') };
}

/** the letters (boxes 13 x 14) that do not cover each other nor the triangles of the aim points: each at its place, else the nearest free one around it
 * @param {{id: string, a: number, b: number}[]} L in order @param {number[][]} tri @param {number[]} box the centres stay in it
 * @returns {{id: string, a: number, b: number, a0: number, b0: number}[]} */
export function lettersApart(L, tri, box) {
  const at = [],
    ways = [[0, 0]];
  for (const r of [17, 24, 32])
    for (let k = 0; k < 8; k++) ways.push([Math.sin((k * Math.PI) / 4) * r, -Math.cos((k * Math.PI) / 4) * r]);
  const free = (a, b) =>
    a >= box[0] &&
    a <= box[2] &&
    b >= box[1] &&
    b <= box[3] &&
    !at.some(q => Math.abs(q.a - a) < 14 && Math.abs(q.b - b) < 15) &&
    !tri.some(q => Math.abs(q[0] - a) < 14 && Math.abs(q[1] - b) < 14);
  L.forEach(q => {
    const w = ways.find(([u, v]) => free(q.a + u, q.b + v)) || ways[0];
    at.push({ id: q.id, a: q.a + w[0], b: q.b + w[1], a0: q.a, b0: q.b });
  });
  return at;
}

/** @param {CanvasRenderingContext2D} x */
export function drawSmartTarget(x, D) {
  scFrame(x, D.title, D.right);
  scKey(x, D.key);
  // ---- the target area: the box around the buildings and the DMPIs, at least 600 m
  scSec(x, 146, 'TARGET AREA');
  const [BX, BY, BW, BH] = TGT_BOX,
    { span, cx, cy, sc } = tgtArea(D),
    PX = gx => BX + BW / 2 + (gx - cx) * sc,
    PY = gy => BY + BH / 2 - (gy - cy) * sc,
    L = labeller(x),
    box = [BX + 2, BY + 2, BX + BW - 2, BY + BH - 2];
  x.save();
  x.beginPath();
  x.rect(BX, BY, BW, BH);
  x.clip();
  x.fillStyle = '#f4f4f4';
  x.fillRect(BX, BY, BW, BH);
  // the terrain of BMS (as the Smart PopUp card): the sea, contour lines and spot elevations, when the page could read the height map (beta.57)
  const tl =
    D.grid && D.grid.h && D.grid.h.length == TGT_NX * TGT_NY
      ? scTerrain(x, { nx: TGT_NX, ny: TGT_NY, h: D.grid.h }, TGT_BOX, L, box, Infinity)
      : [];
  // an airbase: its taxiways and runways from the point files of BMS (as the Target page), grey under the buildings; the runway numbers at the ends
  if (D.air && D.air.rwy && D.air.rwy.length) {
    const tw = Math.max(2, (23 / 1000) * sc); // a taxiway about 23 m wide
    (D.air.taxi || []).forEach(l =>
      scLine(
        x,
        l.map(q => [PX(q[0]), PY(q[1])]),
        { c: TAXI, w: tw }
      )
    );
    D.air.rwy.forEach(r => {
      const P = r.c.map(q => [PX(q[0]), PY(q[1])]);
      scLine(x, P, { close: true, fill: RWY, c: '#808080', w: 1 });
      // the long axis: the middles of the two short sides; the number of an end where it is landed from
      const d = i => Math.hypot(P[(i + 1) % 4][0] - P[i][0], P[(i + 1) % 4][1] - P[i][1]),
        k = d(0) < d(1) ? 0 : 1,
        mid = i => [(P[i][0] + P[(i + 1) % 4][0]) / 2, (P[i][1] + P[(i + 1) % 4][1]) / 2],
        A = mid(k),
        B = mid(k + 2),
        len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (len < 30) return;
      const ux = (B[0] - A[0]) / len,
        uy = (B[1] - A[1]) / len;
      (r.ends || []).forEach(e => {
        const hx = Math.sin((e.dir * Math.PI) / 180),
          hy = -Math.cos((e.dir * Math.PI) / 180),
          at = hx * ux + hy * uy > 0 ? A : B,
          sg = at == A ? -1 : 1,
          a = at[0] + ux * sg * 10,
          b = at[1] + uy * sg * 10,
          t = String(e.n).padStart(2, '0');
        scText(x, a, b + 4, 11, t, { w: 700, al: 'center', halo: '#f4f4f4' });
        L.block(a, b, 8);
      });
    });
  } // the way of the attack in and out (thin), the attack heading as an arrow to the first DMPI
  (D.ing || []).forEach(l =>
    scLine(
      x,
      l.map(p => [PX(p[0]), PY(p[1])]),
      { c: '#555555', w: 1.5 }
    )
  );
  (D.egr || []).forEach(l =>
    scLine(
      x,
      l.map(p => [PX(p[0]), PY(p[1])]),
      { c: '#555555', w: 1.5, dash: [6, 4] }
    )
  );
  // the buildings at their size and heading, a destroyed one dark; not the signs, the lights, the walls, the vehicles
  [...(D.around || []), ...D.feats].forEach(f => {
    const K = featLook(f.name);
    if (['skip', 'rwy', 'pole', 'wall', 'uwall', 'veh', 'cars', 'tree', 'pad', 'crater'].includes(K.k)) return;
    const a = PX(f.x),
      b = PY(f.y);
    if (a < BX - 9 || a > BX + BW + 9 || b < BY - 9 || b > BY + BH + 9) return;
    const w = Math.max(2.6, (K.w / 1000) * sc) / 2,
      h = Math.max(2.6, (K.l / 1000) * sc) / 2,
      A = ((f.h || 0) * Math.PI) / 180,
      P = (u, v) => [a + u * Math.cos(A) - v * Math.sin(A), b + u * Math.sin(A) + v * Math.cos(A)],
      o = { fill: f.st == 2 ? '#555555' : '#ffffff', w: w < 2.4 && h < 2.4 ? 0.7 : 1 };
    if (['tank', 'sphere', 'dome', 'cool', 'stack', 'wtr'].includes(K.k))
      scRing(x, a, b, w, { c: '#111111', w: o.w, fill: o.fill });
    else scLine(x, [P(-w, -h), P(w, -h), P(w, h), P(-w, h)], { close: true, ...o });
    if (w > 5 || h > 5) L.block(a, b, Math.max(w, h));
  });
  // what the page shows with Fill from the datacard: the impacts, the SAMs (their ring, or an arrow at the edge toward them), the enemy units
  const inBox = (a, b, m = 0) => a > BX + m && a < BX + BW - m && b > BY + m && b < BY + BH - m,
    edges = [];
  const edge = (gx, gy, label) => {
    // where the line from the middle toward (gx, gy) leaves the box (14 units in)
    const mx = BX + BW / 2,
      my = BY + BH / 2,
      dx = PX(gx) - mx,
      dy = PY(gy) - my,
      k = Math.min((BW / 2 - 14) / Math.abs(dx || 1e-9), (BH / 2 - 14) / Math.abs(dy || 1e-9)),
      a = mx + dx * k,
      b = my + dy * k;
    scArrow(x, a, b, Math.atan2(dy, dx), 9);
    edges.push([a, b, label]);
  };
  (D.imp || []).forEach(p => scRing(x, PX(p[0]), PY(p[1]), 4, { c: '#cc0000', w: 1.5 }));
  (D.sams || []).forEach(z => {
    const a = PX(z.x),
      b = PY(z.y);
    scRing(x, a, b, z.r * sc, { c: '#cc0000', w: 1.5, dash: [8, 5] });
    if (inBox(a, b, 8)) {
      refSymbol(x, 'sam', a, b);
      L.block(a, b, 9);
      edges.push([a, b, String(z.name).toUpperCase()]);
    } else edge(z.x, z.y, String(z.name).toUpperCase() + ' ' + z.nm.toFixed(1) + ' NM');
  });
  (D.units || []).forEach(u => {
    const a = PX(u.x),
      b = PY(u.y);
    if (inBox(a, b, 10)) {
      refSymbol(x, 'unit', a, b);
      L.block(a, b, 10);
      edges.push([a, b, String(u.name).toUpperCase()]);
    } else edge(u.x, u.y, String(u.name).toUpperCase() + ' ' + u.nm.toFixed(1) + ' NM');
  });
  // the places and objectives near it (ICAO symbols), inside the view
  const nearL = [];
  (D.near || []).forEach(r => {
    const a = PX(r.x),
      b = PY(r.y);
    if (!inBox(a, b, 12)) return;
    refSymbol(x, r.k, a, b);
    L.block(a, b, 10);
    nearL.push([a, b, r.label]);
  });
  D.dmpis.forEach(d => {
    scTri(x, PX(d.x), PY(d.y), 8);
    L.block(PX(d.x), PY(d.y), 9);
  });
  // the main parts: their letter in a box; two parts side by side: the second letter moves aside, with a line to its part (under the letters)
  const letters = lettersApart(
    (D.refs || []).map(q => ({ id: q.id, a: PX(q.x), b: PY(q.y) })),
    D.dmpis.map(d => [PX(d.x), PY(d.y)]),
    [BX + 8, BY + 9, BX + BW - 8, BY + BH - 9]
  );
  letters.forEach(({ a, b, a0, b0 }) => {
    if (a == a0 && b == b0) return;
    scLine(
      x,
      [
        [a0, b0],
        [a, b],
      ],
      { w: 1 }
    );
    scDot(x, a0, b0, 2, '#111111');
  });
  letters.forEach(({ id, a, b }) => {
    scLine(
      x,
      [
        [a - 6.5, b - 7],
        [a + 6.5, b - 7],
        [a + 6.5, b + 7],
        [a - 6.5, b + 7],
      ],
      { close: true, fill: '#111111', c: '#ffffff', w: 1 }
    );
    scText(x, a, b + 4.5, 12, id, { w: 700, al: 'center', c: '#ffffff' });
    L.block(a, b, 9);
  });
  if (D.hdg != null && D.dmpis.length) {
    const d = D.dmpis[0],
      A = (D.hdgTrue * Math.PI) / 180,
      a = PX(d.x) - Math.sin(A) * 22,
      b = PY(d.y) + Math.cos(A) * 22,
      a0 = a - Math.sin(A) * 70,
      b0 = b + Math.cos(A) * 70;
    scLine(
      x,
      [
        [a0, b0],
        [a, b],
      ],
      { w: 2.5 }
    );
    scArrow(x, a, b, Math.atan2(b - b0, a - a0), 9);
    L.put((a + a0) / 2, (b + b0) / 2, 'ATK ' + D.hdg, { s: 12, w: 700, box, r: 10 });
  }
  D.dmpis.forEach(
    d =>
      L.put(PX(d.x), PY(d.y), String(d.n), { s: 15, w: 700, c: '#cc0000', box, r: 10 }) ||
      L.put(PX(d.x), PY(d.y), String(d.n), { s: 15, w: 700, c: '#cc0000', r: 10, force: true })
  );
  nearL.forEach(([a, b, t]) => L.put(a, b, t, { s: 11, box, r: 12 }));
  edges.forEach(([a, b, t]) => L.put(a, b, t, { s: 11, c: '#cc0000', box, r: 11 }));
  tl.forEach(([p, lev]) => L.put(p[0], p[1], String(lev), { s: 10, c: '#999999', box, at: [[-12, 4]] }));
  x.restore();
  scLine(
    x,
    [
      [BX, BY],
      [BX + BW, BY],
      [BX + BW, BY + BH],
      [BX, BY + BH],
    ],
    { close: true, c: '#999999', w: 0.5 }
  );
  // the scale (100 / 250 / 500 m) and the north
  const m = span > 2.5 ? 500 : span > 1 ? 250 : 100,
    w = (m / 1000) * sc;
  scLine(
    x,
    [
      [BX + BW - 12 - w, BY + 16],
      [BX + BW - 12, BY + 16],
    ],
    { w: 2 }
  );
  scText(x, BX + BW - 12 - w / 2, BY + 30, 10, m + ' m', { al: 'center', halo: '#f4f4f4' });
  scText(x, BX + 8, BY + 18, 12, 'N ↑', { w: 700, halo: '#f4f4f4' });
  // ---- the DMPIs, or the main parts of the target, with their position; then the other parts and the threats
  const rows = D.rows || [],
    notes = (D.notes || []).flatMap(t => wrap(x, t, 13, 432)),
    end = notes.length ? 634 : 686; // no remarks: their place goes to the list
  let y = 446;
  scSec(x, 412, rows.length && !rows[0].dmpi ? 'MAIN COMPONENTS' : 'DMPI / COMPONENTS');
  if (rows.length) {
    scText(x, 212, y, 10, 'LAT', { c: '#666666' });
    scText(x, 304, y, 10, 'LONG', { c: '#666666' });
    scText(x, 448, y, 10, 'ELEV FT', { c: '#666666', al: 'right' });
    y += 14;
  }
  for (const q of rows) {
    if (y > end) break;
    const c = q.dmpi ? '#cc0000' : undefined;
    scText(x, 12, y, 12, q.id, { w: 700, c });
    scText(x, 28, y, 12, q.name);
    scText(x, 212, y, 12, q.la);
    scText(x, 304, y, 12, q.lo);
    scText(x, 448, y, 12, q.elv, { al: 'right' });
    y += 15;
  }
  if (rows.length) y += 3;
  for (const l of D.groups && D.groups.length ? wrap(x, D.groups.join(' · '), 11, 432).slice(0, 4) : []) {
    if (y > end) break;
    scText(x, 12, y, 11, l, { c: '#444444' });
    y += 13;
  }
  if (D.groups && D.groups.length) y += 3;
  for (const r of D.comps) {
    if (y > end) break;
    const [t, red] = Array.isArray(r) ? r : [r, false];
    scText(x, 12, y, 12, t, { c: red ? '#cc0000' : undefined });
    y += 14;
  }
  // ---- the remarks
  if (notes.length) {
    scSec(x, 638, 'REMARKS');
    y = 670;
    for (const l of notes) {
      if (y > 688) break;
      scText(x, 12, y, 13, l);
      y += 16;
    }
  }
  scEnd(x);
}
