// @ts-check
// A-G > Interdiction: AI, BAI and SCAR (core/intpage.js). Pure maths, no DOM. Units: km of the theater (x east, y north), times in ms, speeds in kt,
// altitudes in ft, lat / lon in degrees.
//
// THE KILL BOX: the cells of the Global Area Reference System (GARS, NGA; JP 3-09 / ATP 3-09.34 "Kill Box Planning and Employment"): a cell of 30' x 30'
// named by its band of longitude (001-720 from 180° W) and two letters of latitude (AA-QZ from 90° S, no I and no O); 4 quadrants of 15' (1 NW, 2 NE,
// 3 SW, 4 SE); 9 keypads of 5' in a quadrant (1 NW to 9 SE, as a telephone keypad). Blue kill box only (the purple one adds surface fires: not in BMS).
// OPEN: air may attack in it without more coordination; CLOSED: no attack without clearance (ATP 3-09.34). Here it is closed when friendly units are
// near it (KB_FRIEND_KM).
//
// THE INTEL: the enemy units near the search and destroy steerpoints of the flight. Spotted: where our side saw them, at the time of the campaign.
// Estimated: the command knows where a unit was going (the route of the unit in the campaign file) and estimates where it is at the TOT. The page
// shows an area for it (an ellipse on the axis of march), never the route. Errors of the estimate (ESTIMATED, no source): the speed ±25 %, ±2.5 km
// across the axis.
//
// THE SEARCH PATTERNS (CNATRA P-481 "Search and Rescue", MCWP 3-26 / FM 3-04.126 for the armed reconnaissance of a route or an area):
//   creeping line: legs across the axis, the next leg one spacing further, from the front of the column back toward its origin;
//   sector (VS): three legs through the datum, 120° apart; for a stationary unit seen a short time ago;
//   expanding square: from the datum, legs of 1, 1, 2, 2, 3, 3... spacings; for an old estimate in a small area;
//   parallel track: lanes across the box at one spacing; no intel. The flight comes in on the near side and goes out on the far side.

export const KM_NM = 1.852,
  FT_KM = 3280.84;
// the defaults and the limits of the page (ESTIMATED unless a source is named)
export const SPEED_ERR = 0.25, // the speed of a column: ±25 % (estimated)
  CROSS_KM = 2.5, // ±2.5 km across the axis of march (estimated)
  MOVE_KMH = 1, // under it a unit is stationary
  NEAR_KM = 60, // the enemy units within 60 km of a search and destroy steerpoint
  KB_FRIEND_KM = 10, // a friendly unit within 10 km of the box: the box is closed (estimated)
  PID_KM = 5, // BAI: a datum within 5 km of the FLOT needs a positive ID (estimated)
  OLD_MIN = 60, // the intel is old after 60 min (estimated)
  FAR_KM = 15, // the datum more than 15 km from the search and destroy steerpoint (estimated)
  FRESH_MIN = 30, // AUTO: a sector on a stationary unit seen less than 30 min before (estimated)
  AAA_FT = 16400, // the ceiling of the AAA and SHORAD of a ground unit: TacRefDB ZSU-23-4 Shilka 16 400 ft (the common gun of BMS; estimated for the others)
  BUFFER_FT = 1000, // the floor 1 000 ft over the ceiling of the threat (AFTTP 3-3.F-16 altitude buffer; estimated)
  BLOCK_FT = 10000, // the ceiling of the box over its floor (estimated)
  SAM_KM = 15, // a ring over 15 km: a SAM, not a SHORAD
  ECHO_NM = 2; // the echo point 2 NM out of the box (estimated)

// ---- GARS
const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
/** the GARS name of a point: {cell '618LL', q 1-4, k 1-9, name '618LL29'} */
export function gars(lat, lon) {
  const bi = Math.floor((lon + 180) / 0.5),
    li = Math.floor((lat + 90) / 0.5),
    cell = String(Math.min(719, Math.max(0, bi)) + 1).padStart(3, '0') + LET[Math.floor(li / 24) % 24] + LET[li % 24],
    fx = (lon + 180) / 0.5 - bi, // 0..1 west to east
    fy = (lat + 90) / 0.5 - li, // 0..1 south to north
    q = (fy >= 0.5 ? 1 : 3) + (fx >= 0.5 ? 1 : 0),
    qx = (fx % 0.5) * 2,
    qy = (fy % 0.5) * 2,
    k = (2 - Math.min(2, Math.floor(qy * 3))) * 3 + Math.min(2, Math.floor(qx * 3)) + 1;
  return { cell, q, k, name: cell + q + k };
}
/** the corners of a cell, a quadrant or a keypad: {s, w, n, e} (degrees) */
export function garsBox(cell, q, k) {
  const b = +cell.slice(0, 3) - 1,
    l = LET.indexOf(cell[3]) * 24 + LET.indexOf(cell[4]);
  let w = -180 + b * 0.5,
    s = -90 + l * 0.5,
    d = 0.5;
  if (q) {
    d = 0.25;
    w += q == 2 || q == 4 ? d : 0;
    s += q == 1 || q == 2 ? d : 0;
    if (k) {
      d = 0.25 / 3;
      w += ((k - 1) % 3) * d;
      s += (2 - Math.floor((k - 1) / 3)) * d;
    }
  }
  return { s, w, n: s + d, e: w + d };
}

// ---- small geometry
const hyp = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const along = (p, deg, km) => {
  const r = (deg * Math.PI) / 180;
  return { x: p.x + Math.sin(r) * km, y: p.y + Math.cos(r) * km };
};
export const bearing = (a, b) => ((((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI) % 360) + 360) % 360;
/** is a km point in a polygon */
export function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a.y > p.y != b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
/** the distance (km) of a point to a polyline */
export function toLine(p, line) {
  let d = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i],
      b = line[i + 1],
      dx = b.x - a.x,
      dy = b.y - a.y,
      L = dx * dx + dy * dy,
      t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
    d = Math.min(d, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy));
  }
  return line.length == 1 ? hyp(p, line[0]) : d;
}
const len = pts => pts.slice(1).reduce((s, p, i) => s + hyp(pts[i], p), 0);

// ---- the intel
/**
 * where a unit is at time t, on its route: u {x, y, wps [{x, y, arr}]} -> {x, y, kmh, hdg (axis of march, deg) | null, moving, from {x, y} (the
 * start of its route)}. Before its first point it is where the campaign has it; after its last point it is stationary there.
 */
export function unitAt(u, t) {
  const w = (u.wps || []).filter(p => p.arr > 0);
  if (w.length < 2 || t <= w[0].arr) {
    const nx = w.length >= 2 ? w[1] : null;
    return { x: u.x, y: u.y, kmh: 0, hdg: nx ? bearing(u, nx) : null, moving: false, from: { x: u.x, y: u.y } };
  }
  if (t >= w[w.length - 1].arr) {
    const a = w[w.length - 2],
      b = w[w.length - 1];
    return { x: b.x, y: b.y, kmh: 0, hdg: bearing(a, b), moving: false, from: { x: w[0].x, y: w[0].y } };
  }
  let i = 0;
  while (i < w.length - 2 && t > w[i + 1].arr) i++;
  const a = w[i],
    b = w[i + 1],
    f = (t - a.arr) / (b.arr - a.arr),
    kmh = hyp(a, b) / ((b.arr - a.arr) / 3600000);
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    kmh,
    hdg: bearing(a, b),
    moving: kmh >= MOVE_KMH,
    from: { x: w[0].x, y: w[0].y },
  };
}
/**
 * the estimate of a unit at the TOT, as the command makes it from the intel of time t0: {p {x, y}, a (km along the axis), b (km across), hdg,
 * moving, km (the distance moved since t0)}. The area: the speed ±25 % gives the length, ±2.5 km the width (a stationary unit: a circle of 2.5 km).
 */
export function estimate(u, t0, tot) {
  const s = unitAt(u, t0),
    e = unitAt(u, tot),
    km = hyp(s, e);
  const moved = km > 0.2;
  return {
    p: { x: e.x, y: e.y },
    a: Math.max(CROSS_KM, km * SPEED_ERR),
    b: CROSS_KM,
    hdg: e.hdg != null ? e.hdg : s.hdg,
    // the long axis of the area: the way the unit went since t0 (the error grows along that track), else its heading (user, 1.4.0-beta.97:
    // the 504th came in from the SE, but its last short leg to the TOT made the area point NE)
    axis: moved ? (Math.atan2(e.x - s.x, e.y - s.y) * 180) / Math.PI : e.hdg != null ? e.hdg : s.hdg,
    moving: moved && (e.moving || s.moving),
    km,
    now: { x: s.x, y: s.y },
  };
}
/** the outline of an ellipse (km points) */
export function ellipse(c, a, b, hdg, n = 36) {
  const r = ((hdg || 0) * Math.PI) / 180,
    ux = Math.sin(r),
    uy = Math.cos(r);
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 * Math.PI,
      p = Math.cos(t) * a,
      q = Math.sin(t) * b;
    out.push({ x: c.x + ux * p + uy * q, y: c.y + uy * p - ux * q });
  }
  return out;
}

// ---- the kill box: whole GARS quadrants around the search and destroy steerpoints (Kill Box MTTP: a kill box is made of cells, quadrants or
// keypads; whole quadrants keep the keypads 1-9 in order, as on the maps of the pilots). Sizes: 'q' one quadrant (15'), 'r' two quadrants
// (15' x 30', the long side along the route between the S&D steerpoints), 'c' 2 x 2 quadrants (30'). AUTO: the block that holds the S&D
// steerpoints with the most room to its edges.
const KP = 12, // keypads a degree (5')
  QD = 4; // quadrants a degree (15')
/** the GARS keypad of a km point: {cell, q, k, kp '3-1', name '616LS3-1'} */
export function keypadOf(p, ll) {
  const [lat, lon] = ll(p.x, p.y),
    g = gars(lat, lon);
  return { ...g, kp: g.q + '-' + g.k, name: g.cell + g.q + '-' + g.k };
}
/** the name of a block of quadrants: a whole cell '614LP', else the quadrants of each cell '614LP3/4', '613LP4/614LP3' */
function boxName(Q) {
  const by = new Map();
  Q.forEach(q => by.set(q.cell, [...(by.get(q.cell) || []), q.q]));
  return [...by].map(([c, qs]) => (qs.length == 4 ? c : c + qs.sort().join('/'))).join('/');
}
/**
 * the kill box over the S&D steerpoints sd [{x, y}] (the first one first): size 'q' | 'r' | 'c'. ll(x, y) -> [lat, lon]; xy(lat, lon) -> [x, y].
 * -> {size, w, h (quadrants east-west, north-south), name, cell (of the NW quadrant), poly [5 km points, closed], quads [{cell, q, c (centre)}],
 *    grid [{pts, k: 'kp' | 'quad' | 'cell'}] (the inner lines), labels [{p, t}] (each keypad 'q-k'), cells [{p, t}] (the cell names, more than
 *    one cell only), mid (LINE 2: the keypad 5 of one quadrant, the line between two quadrants, the cross of four, its joins on the border)}
 */
export function killBox(sd, size, ll, xy, org) {
  const pts = (Array.isArray(sd) ? sd : [sd]).map(p => ({ p, g: ll(p.x, p.y) })),
    fq = pts.map(({ g: [la, lo] }) => [(lo + 180) * QD, (la + 90) * QD]),
    P = (qx, qy) => {
      const [x, y] = xy(qy / QD - 90, qx / QD - 180);
      return { x, y };
    };
  // the shapes: two quadrants along the route (east-west when the S&D steerpoints run more east-west), or the other way when it centres them better
  const shapes =
    size == 'c'
      ? [[2, 2]]
      : size == 'r'
        ? [
            [2, 1],
            [1, 2],
          ]
        : [[1, 1]];
  if (size == 'r' && pts.length > 1) {
    const a = pts[0].p,
      b = pts[pts.length - 1].p;
    if (Math.abs(b.y - a.y) > Math.abs(b.x - a.x)) shapes.reverse();
  }
  // AUTO: every block that can hold the first steerpoint; the one holding the most steerpoints, the most room (in quadrants) to its edges
  const [fx0, fy0] = fq[0];
  let best = null;
  const score = (ox, oy, sw, sh) => {
    const ins = fq.filter(([x, y]) => x >= ox && x <= ox + sw && y >= oy && y <= oy + sh),
      room = ins.length ? Math.min(...ins.map(([x, y]) => Math.min(x - ox, ox + sw - x, y - oy, oy + sh - y))) : 0;
    return { ox, oy, w: sw, h: sh, room, all: ins.length == fq.length, sc: ins.length * 10 + room };
  };
  // the box moved by the pilot (dragged on the map): its NW origin and shape in quadrants [ox, oy, w, h] (user, beta.91)
  if (org && org.length == 4) best = score(org[0], org[1], org[2], org[3]);
  else
    shapes.forEach(([sw, sh], si) => {
      for (let ox = Math.floor(fx0) - sw + 1; ox <= Math.floor(fx0); ox++)
        for (let oy = Math.floor(fy0) - sh + 1; oy <= Math.floor(fy0); oy++) {
          const ins = fq.filter(([x, y]) => x >= ox && x <= ox + sw && y >= oy && y <= oy + sh),
            room = Math.min(...ins.map(([x, y]) => Math.min(x - ox, ox + sw - x, y - oy, oy + sh - y))),
            sc = ins.length * 10 + room - si * 0.05; // the shape along the route first, when it is as good
          if (!best || sc > best.sc + 1e-9) best = { ox, oy, sc, w: sw, h: sh, room, all: ins.length == fq.length };
        }
    });
  const w = best.w,
    h = best.h;
  const { ox, oy } = best,
    moved = !!(org && org.length == 4),
    kx0 = ox * 3,
    ky0 = oy * 3,
    nx = w * 3,
    ny = h * 3,
    K = (kx, ky) => P(kx / 3, ky / 3),
    poly = [K(kx0, ky0 + ny), K(kx0 + nx, ky0 + ny), K(kx0 + nx, ky0), K(kx0, ky0), K(kx0, ky0 + ny)],
    kind = i => (i % 6 == 0 ? 'cell' : i % 3 == 0 ? 'quad' : 'kp'),
    grid = [],
    labels = [],
    cells = new Map(),
    quads = [];
  for (let i = 1; i < nx; i++) grid.push({ pts: [K(kx0 + i, ky0 + ny), K(kx0 + i, ky0)], k: kind(kx0 + i) });
  for (let j = 1; j < ny; j++) grid.push({ pts: [K(kx0, ky0 + j), K(kx0 + nx, ky0 + j)], k: kind(ky0 + j) });
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const g = gars((ky0 + j + 0.5) / KP - 90, (kx0 + i + 0.5) / KP - 180);
      labels.push({ p: K(kx0 + i + 0.5, ky0 + j + 0.5), t: g.q + '-' + g.k });
    }
  for (let j = h - 1; j >= 0; j--)
    for (let i = 0; i < w; i++) {
      const g = gars((oy + j + 0.5) / QD - 90, (ox + i + 0.5) / QD - 180),
        c = P(ox + i + 0.5, oy + j + 0.5);
      quads.push({ cell: g.cell, q: g.q, c });
      if (!cells.has(g.cell)) cells.set(g.cell, P(ox + i + 0.12, oy + j + 0.88));
    }
  // LINE 2: one quadrant: its keypad 5; two: the line between them; four: the cross (top middle, bottom middle, along the bottom border to the
  // corner, up the right border to the middle, across to the left border)
  const mid =
    w * h == 1
      ? [K(kx0 + 1, ky0 + 2), K(kx0 + 2, ky0 + 2), K(kx0 + 2, ky0 + 1), K(kx0 + 1, ky0 + 1), K(kx0 + 1, ky0 + 2)]
      : w * h == 2
        ? w == 2
          ? [K(kx0 + 3, ky0 + 3), K(kx0 + 3, ky0)]
          : [K(kx0, ky0 + 3), K(kx0 + 3, ky0 + 3)]
        : [K(kx0 + 3, ky0 + 6), K(kx0 + 3, ky0), K(kx0 + 6, ky0), K(kx0 + 6, ky0 + 3), K(kx0, ky0 + 3)];
  return {
    size,
    w,
    h,
    ox,
    oy,
    moved,
    room: best.room, // the least room of the S&D steerpoints to the edges, in quadrants (0.5 at most for 15' and 15'×30', 1 for 30')
    all: best.all, // the box holds all the S&D steerpoints
    name: boxName(quads),
    cell: quads[0].cell,
    poly,
    quads,
    grid,
    labels,
    cells: cells.size > 1 ? [...cells].map(([t, p]) => ({ p, t })) : [],
    mid,
  };
}
/** the ceiling of an AAA or SHORAD over the sea: over the gun + the elevation of the gun (t.el, ft MSL; not known: 0) */
export const topOf = t => (t.ceil || AAA_FT) + (t.el || 0);
/** the default floor and ceiling of the box: 1 000 ft over the highest AAA / SHORAD in it, then 10 000 ft (rounded to 500 ft) */
// The AUTO kill box (beta.93, shared by the Interdiction page and the datacard): the three sizes, each with the number of points (the units) in it.
// The sizes with no unit are left out when a bigger one has units (user, beta.90). AUTO: the smallest box left that holds the S&D steerpoints a
// quarter of a quadrant (3.75') or more from its edges; else the one that centres them best. Returns {B (every size, with n), SZ (the sizes left), K}
export function autoBox(sd, ll, xy, pts) {
  const B = ['q', 'r', 'c'].map(z => killBox(sd, z, ll, xy));
  B.forEach(b => (b.n = pts.filter(p => inPoly(p, b.poly)).length));
  const any = B.some(b => b.n),
    SZ = B.filter(b => !any || b.n).map(b => b.size),
    ok = B.filter(b => SZ.includes(b.size)),
    K =
      ok.find(b => b.all && b.room >= 0.25) ||
      ok.filter(b => b.all).sort((x, y) => y.room - x.room)[0] ||
      ok[ok.length - 1];
  return { B, SZ, K };
}
export function boxAlts(threats, poly) {
  const top = threats
    .filter(t => t.kind == 'aaa' && (inPoly(t, poly) || toLine(t, poly) <= t.rng))
    .reduce((m, t) => Math.max(m, topOf(t)), 0);
  const floor = Math.max(5000, Math.ceil((top + BUFFER_FT) / 500) * 500);
  return { floor, ceil: floor + BLOCK_FT, aaa: top };
}

// ---- the search patterns
export const PATTERNS = ['creep', 'sector', 'square', 'parallel', 'pew'];
// parallel: lanes north-south (along the meridians); pew: lanes east-west (along the parallels of latitude)
export const PNAME = {
  creep: 'Creeping line',
  sector: 'Sector',
  square: 'Expanding square',
  parallel: 'Parallel N-S',
  pew: 'Parallel E-W',
};
/** AUTO: the pattern for the intel: o {datum: estimate | null, age (min), spotted} */
export function autoPattern(o) {
  const d = o.datum;
  if (!d) return 'parallel';
  if (d.moving) return 'creep';
  if (o.spotted && o.age <= FRESH_MIN) return 'sector';
  return 'square';
}
/**
 * the pattern: o {kind, datum {p, a, b, hdg, moving}, box (km poly), sp (km, the leg spacing), leg (km, the leg length), entry {x, y} (where the flight
 * comes from)} -> {kind, pts [km], km (the length), legs (the number of legs), ent {x, y}, ech {x, y}}
 */
export function pattern(o) {
  const sp = Math.max(0.5, o.sp),
    L = Math.max(1, o.leg),
    d = o.datum,
    k = o.kind,
    // the heading the flight comes in on (from the steerpoint before the box to the datum or the box)
    inb0 = o.entry ? bearing(o.entry, d ? d.p : centroid(o.box || [o.entry])) : (d && d.hdg) || 0,
    // o.h0: the first heading chosen by the pilot (true; user, beta.91). Sector and square: any; creeping and parallel: the variant that has it
    inb = o.h0 != null && (k == 'sector' || k == 'square') ? o.h0 : inb0;
  // the variants of a pattern (its start at one end or the other, its first leg one way or the other): the one that starts nearest the flight
  // plan (user, beta.89), so the flight turns into it with the least flying
  const vars = [];
  if (k == 'creep' && d) {
    // legs across the axis, from one end of the area to the other
    // at least 3 legs (user, 1.4.0-beta.96: 2 legs with the largest spacing): the legs reach past the area when it is short
    const h = d.hdg || 0,
      n = Math.max(3, Math.ceil((2 * d.a) / sp) + 1),
      a0 = Math.max(d.a, ((n - 1) * sp) / 2);
    for (const back of [false, true])
      for (const flip of [false, true]) {
        const start = along(d.p, back ? h + 180 : h, a0),
          pts = [];
        for (let i = 0; i < n; i++) {
          // a leg whose middle is in the box is flown whole, even past the edge (user, beta.90: a leg cut at the edge is not flown)
          const c = along(start, back ? h : h + 180, i * sp);
          if (o.box && !inPoly(c, o.box)) continue;
          const leg = [along(c, h - 90, L / 2), along(c, h + 90, L / 2)];
          pts.push(...((pts.length / 2) % 2 == +flip ? leg : [leg[1], leg[0]]));
        }
        if (pts.length >= 2) vars.push(pts);
      }
  } else if (k == 'sector' && d) {
    // three legs through the datum, 120° apart; the first one on the heading of the flight
    const r = L / 2,
      pts = [d.p];
    for (let i = 0; i < 3; i++) pts.push(along(d.p, inb + i * 120, r), along(d.p, inb + i * 120 + 60, r), d.p);
    vars.push(pts);
  } else if (k == 'square' && d) {
    // legs of 1, 1, 2, 2, 3, 3... spacings until the square is as wide as the leg length (the area of the estimate) plus one spacing; the first leg
    // on the heading of the flight
    const top = Math.min(20, Math.ceil(L / sp) + 1);
    let c = d.p;
    const pts = [c];
    for (let i = 0; i < 2 * top - 1; i++) {
      c = along(c, inb + i * 90, (Math.floor(i / 2) + 1) * sp);
      pts.push(c);
    }
    vars.push(pts);
  } else if (k == 'pew') {
    // parallel E-W: lanes east-west across the box (its keypad rows) at the leg spacing, the first half a spacing from the edge
    const B = o.box,
      xs = B.map(p => p.x),
      ys = B.map(p => p.y),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys),
      n = Math.max(1, Math.ceil((y1 - y0) / sp - 0.5));
    for (const fromNorth of [false, true])
      for (const fromEast of [false, true]) {
        const pts = [];
        for (let i = 0; i < n; i++) {
          const y = fromNorth
              ? y1 - Math.min(y1 - y0 - sp / 2, (i + 0.5) * sp)
              : y0 + Math.min(y1 - y0 - sp / 2, (i + 0.5) * sp),
            a = { x: fromEast ? x1 - 1 : x0 + 1, y },
            b = { x: fromEast ? x0 + 1 : x1 - 1, y };
          pts.push(...(i % 2 ? [b, a] : [a, b]));
        }
        vars.push(pts);
      }
  } else {
    // parallel: lanes north-south across the box (its keypad columns) at the leg spacing, the first half a spacing from the edge
    const B = o.box,
      xs = B.map(p => p.x),
      ys = B.map(p => p.y),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys),
      n = Math.max(1, Math.ceil((x1 - x0) / sp - 0.5));
    for (const fromEast of [false, true])
      for (const fromSouth of [false, true]) {
        const pts = [];
        for (let i = 0; i < n; i++) {
          const x = fromEast
              ? x1 - Math.min(x1 - x0 - sp / 2, (i + 0.5) * sp)
              : x0 + Math.min(x1 - x0 - sp / 2, (i + 0.5) * sp),
            a = { x, y: fromSouth ? y0 + 1 : y1 - 1 },
            b = { x, y: fromSouth ? y1 - 1 : y0 + 1 };
          pts.push(...(i % 2 ? [b, a] : [a, b]));
        }
        vars.push(pts);
      }
  }
  const adiff = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
  if (o.h0 != null && (k == 'creep' || k == 'parallel' || k == 'pew')) {
    const f = vars.filter(v => v.length > 1 && adiff(bearing(v[0], v[1]), o.h0) < 45);
    if (f.length) vars.splice(0, vars.length, ...f);
  }
  const ref = o.route && o.route.length > 1 ? o.route : o.entry ? [o.entry] : null,
    dist = p => (ref ? toLine(p, ref) + (o.entry ? 0.01 * hyp(p, o.entry) : 0) : 0),
    pts = vars.filter(v => v.length).sort((a, b) => dist(a[0]) - dist(b[0]))[0] || [d ? d.p : centroid(o.box)];
  // the echo point (the hold): outside the box, 2 NM from its edge, on the line from the entry point toward the flight (Kill Box MTTP: the flight
  // holds outside the box before it enters; 2 NM estimated)
  const ent = pts[0],
    back = o.entry ? bearing(ent, o.entry) : inb + 180;
  let out = 0;
  if (o.box) while (out < 200 && inPoly(along(ent, back, out), o.box)) out += 0.2;
  const ech = along(ent, back, out + ECHO_NM * KM_NM);
  return {
    kind: k,
    pts,
    km: len(pts),
    legs: Math.max(1, k == 'creep' || k == 'parallel' || k == 'pew' ? pts.length / 2 : pts.length - 1),
    ent,
    ech,
    hdg0: pts.length > 1 ? bearing(pts[0], pts[1]) : inb, // the first heading (the arrow on the map)
  };
}
const centroid = P => {
  const Q = P.length > 1 && P[0].x == P[P.length - 1].x && P[0].y == P[P.length - 1].y ? P.slice(0, -1) : P;
  return { x: Q.reduce((s, p) => s + p.x, 0) / Q.length, y: Q.reduce((s, p) => s + p.y, 0) / Q.length };
};
/** a segment cut to a convex polygon (Cyrus-Beck): [a, b] inside, or null; no polygon: the segment */
/** a closed shape (an area) cut to a convex box (Sutherland-Hodgman): the part inside, or [] (1.4.0-beta.96: nothing drawn out of the kill box) */
export function clipArea(pts, poly) {
  const B =
      poly.length > 1 && poly[0].x == poly[poly.length - 1].x && poly[0].y == poly[poly.length - 1].y
        ? poly.slice(0, -1)
        : poly,
    c = centroid(B);
  let out = pts.slice();
  for (let i = 0; i < B.length && out.length; i++) {
    const a = B[i],
      b = B[(i + 1) % B.length],
      side = q => (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x),
      sg = Math.sign(side(c)) || 1,
      inside = q => side(q) * sg >= 0,
      cut = (p, q) => {
        const sp = side(p),
          sq = side(q),
          t = sp / (sp - sq);
        return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
      },
      src = out;
    out = [];
    for (let k = 0; k < src.length; k++) {
      const p = src[k],
        q = src[(k + 1) % src.length];
      if (inside(q)) {
        if (!inside(p)) out.push(cut(p, q));
        out.push(q);
      } else if (inside(p)) out.push(cut(p, q));
    }
  }
  return out.length > 2 ? [...out, out[0]] : [];
}
/** a deterministic number pair in [0, 1) from a text (the offset of an estimated area: the same each time and for every pilot) */
export function hash2(t) {
  let h = 2166136261 >>> 0,
    g = 0x9e3779b9;
  for (let i = 0; i < t.length; i++) {
    h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0;
    g = Math.imul(g ^ t.charCodeAt(i), 2246822519) >>> 0;
  }
  return [(h % 100000) / 100000, (g % 100000) / 100000];
}
export function clipSeg(a, b, poly) {
  if (!poly || poly.length < 4) return [a, b];
  const c = centroid(poly),
    dx = b.x - a.x,
    dy = b.y - a.y;
  let t0 = 0,
    t1 = 1;
  for (let i = 0; i + 1 < poly.length; i++) {
    const p = poly[i],
      q = poly[i + 1];
    let nx = -(q.y - p.y),
      ny = q.x - p.x;
    if (nx * (c.x - p.x) + ny * (c.y - p.y) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const num = nx * (a.x - p.x) + ny * (a.y - p.y),
      den = nx * dx + ny * dy;
    if (Math.abs(den) < 1e-12) {
      if (num < 0) return null;
    } else {
      const t = -num / den;
      if (den > 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return null;
    }
  }
  return [
    { x: a.x + dx * t0, y: a.y + dy * t0 },
    { x: a.x + dx * t1, y: a.y + dy * t1 },
  ];
}
/** a path cut to a convex polygon: the parts inside, joined (the joins inside the polygon) */
export function clipPath(pts, poly) {
  if (!poly) return pts;
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const s = clipSeg(pts[i], pts[i + 1], poly);
    if (!s) continue;
    const l = out[out.length - 1];
    if (!l || hyp(l, s[0]) > 1e-6) out.push(s[0]);
    out.push(s[1]);
  }
  return out;
}
/** the time (min) to fly a pattern at kt */
export const patternMin = (P, kt) => (P.km / KM_NM / Math.max(100, kt)) * 60;
/**
 * a 4-ship split in two elements: the legs in two halves (the first for the lead element, the second for the other), two altitude blocks.
 * Only for the creeping line and the parallel track (null for the others).
 */
export function split(P, floor, ceil) {
  if (!(P.kind == 'creep' || P.kind == 'parallel' || P.kind == 'pew') || P.pts.length < 4) return null;
  const n = P.pts.length / 2,
    h = Math.ceil(n / 2) * 2,
    mid = Math.round((floor + ceil) / 2 / 500) * 500;
  return [
    { pts: P.pts.slice(0, h), lo: floor, hi: mid },
    { pts: P.pts.slice(h), lo: mid, hi: ceil },
  ];
}

// ---- the DTC lines: 4 LINEs of 6 points each (BMS DTC: lineSTPT 0-23, a LINE is drawn on the HSD as one path). Kill box: LINE 1 the box, LINE 2
// the keypad 5 (one quadrant), the line between two quadrants or the cross of four, its joins on the border of the box, LINE 3 the search pattern
// (its first 6 points when it has more). FLOT: AUTO > FLOT of the Map page, on its own button.
export const LINE_LEN = 6;
/** the kill box lines as [[key, label, pts]] (at most 6 points each) */
export function dtcLines(K, pat) {
  const out = [
    ['box', 'KILL BOX ' + K.name, K.poly],
    ['grid', 'QUADRANTS ' + K.name, K.mid],
  ];
  // the pattern has its own AUTO since beta.91 (patLines); pat is kept for the old callers
  if (pat && pat.pts && pat.pts.length >= 2) out.push(['pat', 'PATTERN', pat.pts]);
  return out.map(([k, l, p]) => [k, l, p.slice(0, LINE_LEN)]);
}
/** the pattern line (AUTO PATTERN of A-G > Interdiction): its first n points (6 on a LINE, 30 on an F-15 SIT line) */
export const patLines = (pat, n = LINE_LEN) => [['pat', 'PATTERN', pat.pts.slice(0, n)]];
/** at most n points of a line, its ends kept */
export function thin(pts, n) {
  if (pts.length <= n) return pts.slice();
  const out = [];
  for (let i = 0; i < n; i++) out.push(pts[Math.round((i * (pts.length - 1)) / (n - 1))]);
  return out;
}

// ---- the checks: [[text, true (red) | 'y' (yellow) | false (grey)]]
/**
 * o {kind 'AI' | 'BAI' | 'SCAR', datum, box (km poly), open, flot (km line | null), threats [{x, y, rng, kind 'aaa' | 'sam', name, ceil, el (ft MSL)}], floor, ceil,
 *   playMin | null, patMin, base (ft MSL) | null, age (min), sdKm (the datum to the S&D steerpoint), agWpn (bool)}
 */
export function checks(o) {
  const C = [];
  const d = o.datum;
  if (d && o.kind == 'BAI' && o.flot && toLine(d.p, o.flot) <= PID_KM)
    C.push([
      'Datum ' + (toLine(d.p, o.flot) / KM_NM).toFixed(1) + ' NM from the FLOT: positive ID before every release.',
      true,
    ]);
  if (d && !inPoly(d.p, o.box)) C.push(['The datum is outside the kill box.', true]);
  const aaa = o.threats.filter(t => t.kind == 'aaa' && (inPoly(t, o.box) || toLine(t, o.box) <= t.rng));
  const top = aaa.reduce((m, t) => Math.max(m, topOf(t)), 0),
    hi = aaa.filter(t => topOf(t) > o.floor);
  // the AAA and SHORAD on the box under the floor: said, not red (user, beta.91: on the drawing, not in the checks)
  if (aaa.length && !hi.length)
    C.push([
      [...new Set(aaa.map(t => t.name))].join(', ') +
        ' on the kill box: under the floor (estimated ' +
        Math.round(top / 100) * 100 +
        ' ft MSL).',
      'y',
    ]);
  if (hi.length)
    C.push([
      hi.length + ' AAA / SHORAD reach ' + Math.round(top / 100) * 100 + ' ft MSL: over the floor of the box.',
      true,
    ]);
  const sam = o.threats.filter(t => t.kind == 'sam' && (inPoly(t, o.box) || toLine(t, o.box) <= t.rng));
  if (sam.length) C.push([sam.map(t => t.name).join(', ') + ' covers the kill box.', true]);
  // the playtime, and what makes it short: the fuel or the S&D window of the ATO (o.playWhy)
  if (o.playMin != null && o.patMin > o.playMin)
    C.push([
      'Playtime ' +
        Math.round(o.playMin) +
        ' min' +
        (o.playWhy == 'fuel'
          ? ' (not enough fuel at the search speed)'
          : o.playWhy == 'vul'
            ? ' (the S&D window of the ATO ends first)'
            : '') +
        ': the pattern needs ' +
        Math.round(o.patMin) +
        ' min.',
      true,
    ]);
  if (o.base != null && o.base < o.floor)
    C.push(['Cloud base ' + Math.round(o.base / 100) * 100 + ' ft: under the floor of the box.', true]);
  if (!o.agWpn) C.push(['No A-G weapon in the loadout.', 'y']);
  C.push([
    o.open ? 'Kill box OPEN: attack without more coordination.' : 'Kill box CLOSED: friendly units near it.',
    false,
  ]);
  if (o.age > OLD_MIN) C.push(['The intel is ' + Math.round(o.age) + ' min old at the TOT.', false]);
  if (o.sdKm != null && o.sdKm > FAR_KM)
    C.push(['The datum is ' + Math.round(o.sdKm / KM_NM) + ' NM from the search and destroy steerpoint.', false]);
  return C;
}

// ---- the A-G block of the ROE
/** an altitude in thousands of feet: 12K, 17.5K */
export const kft = v =>
  (Math.round(v / 100) % 10 ? (Math.round(v / 100) / 10).toFixed(1) : String(Math.round(v / 1000))) + 'K';
/** the lines of the block: o {name, open, floor, ceil, kind} */
export function roeLines(o, long) {
  const k = kft;
  const box = 'KILL BOX ' + o.name + ' BLUE ' + (o.open ? 'OPEN' : 'CLOSED') + ' ' + k(o.floor) + '-' + k(o.ceil);
  return long
    ? [
        'Kill box ' +
          o.name +
          ' blue, ' +
          (o.open ? 'open' : 'closed') +
          ', ' +
          o.floor.toLocaleString('en-US') +
          ' to ' +
          o.ceil.toLocaleString('en-US') +
          ' ft',
        'Positive ID with the eyes or the TGP before every release',
        ...(o.kind == 'BAI' ? ['No release on the friendly side of the FLOT'] : []),
      ]
    : [box, 'PID: VISUAL/TGP BEFORE RELEASE', ...(o.kind == 'BAI' ? ['NO RELEASE ON FRIENDLY SIDE OF FLOT'] : [])];
}
/** the mission of a flight as the page plans it: 'AI' | 'BAI' | 'SCAR' | null */
export function intKind(m) {
  const s = String(m || '')
    .toUpperCase()
    .trim();
  return s == 'AI' || s == 'BAI' || s == 'SCAR' ? s : null; // core/ato.js: the group Air Interdiction
}
