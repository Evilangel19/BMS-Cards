// @ts-check
// THE GROUND UNDER AN ATTACK (1.5.0-beta.29, user): the path that the A-G page draws for a Pop-up, HADB or TOSS, checked against the terrain of BMS.
// The altitudes of the attack are in ft above the target (BMS Training Manual 4.38.2, the pop-up: "All altitudes given are AGL" of the target), so a target
// lower than the ground on the way in can put the plan under the ground. The parts checked (user, 2026-12-24): the approach (the VRP, or OA1 / OA2 in HADB
// and TOSS, to the PUP, at the ingress altitude), the attack (the PUP to the release) and the escape after the release where the page draws it (a bomb of
// the data: core/lethal.js). The least clearance (user, 2026-12-24): 100 ft, AFMAN 11-2F-16 Vol 1 (17 June 2019), Table 6.1: the lowest LOWAT category
// (III) goes down to 100 ft AGL. The terrain not known (no BMS folder, a point off the map): no check, and nothing that says the path is clear.
// Pure functions, no DOM. Plane geometry in the page's feet {n, e} (north, east); the side view of the page: x in ft from the target (negative before it),
// along the flown path for the pop-up (its pull-down arc unrolled), along the attack line for HADB and TOSS.
export const TERR_MIN_FT = 100;
export const STEP_FT = 330; // about 100 m between two points: the height map of BMS has about 31 m a pixel (Korea: 32 768 pixels on 1 024 km)
const FT_NM = 6076.12,
  PUP_FT = 300; // within this of the PUP the line says "at the PUP"

const dist = (a, b) => Math.hypot(b.n - a.n, b.e - a.e);
const len = P => P.reduce((s, p, i) => (i ? s + dist(P[i - 1], p) : 0), 0);
/** the point at a distance along a polyline of {n, e} */
function atLen(P, d) {
  let s = 0;
  for (let i = 1; i < P.length; i++) {
    const l = dist(P[i - 1], P[i]);
    if (s + l >= d) {
      const f = l ? (d - s) / l : 0;
      return { n: P[i - 1].n + (P[i].n - P[i - 1].n) * f, e: P[i - 1].e + (P[i].e - P[i - 1].e) * f };
    }
    s += l;
  }
  return { n: P[P.length - 1].n, e: P[P.length - 1].e };
}
/** the point at a fraction of the length of a polyline of [x, alt] (the side view) */
function atFrac(Q, f) {
  const L = Q.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - Q[i - 1][0], p[1] - Q[i - 1][1]) : 0), 0);
  let d = f * L,
    s = 0;
  for (let i = 1; i < Q.length; i++) {
    const l = Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]);
    if (s + l >= d) {
      const g = l ? (d - s) / l : 0;
      return [Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * g, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * g];
    }
    s += l;
  }
  return Q[Q.length - 1];
}
/** a polyline cut into pieces of STEP_FT at most: the points, the first and the last included */
function cut(P) {
  const L = len(P),
    n = Math.max(1, Math.ceil(L / STEP_FT));
  return Array.from({ length: n + 1 }, (_, i) => ({ p: atLen(P, (L * i) / n), f: i / n, d: (L * i) / n, L }));
}

/**
 * THE POINTS TO CHECK, in the order flown: each {n, e (the ground under it), x (of the side view), alt (ft above the target), k (the phase)}.
 * @param {{kind: string, T: {n: number, e: number}, attack: number,
 *   plan: [string, {n: number, e: number}[]][], side: [string, number[][]][], escape?: number[][] | null}} o
 *   plan: the path of the page in the order flown, the phases 'ingress', 'climb', 'pull', 'dive' (no bomb fall, no egress line); side: the side view of
 *   the page (the same phases, no bomb fall); escape: [x, alt] after the release, along the attack line (null: not drawn)
 */
export function groundPoints(o) {
  const T = o.T,
    A = (o.attack * Math.PI) / 180,
    ua = { n: Math.cos(A), e: Math.sin(A) },
    along = p => (p.n - T.n) * ua.n + (p.e - T.e) * ua.e,
    side = o.side.filter(z => z[1] && z[1].length > 1 && z[0] != 'fall'),
    out = [];
  const plan = o.plan
    .map(([k, P]) => [k, P.filter(p => p && isFinite(p.n) && isFinite(p.e))])
    .filter(z => z[1].length > 1);
  if (o.kind == 'popup') {
    // the pop-up: its side view is unrolled along the path, so each phase of the plan goes on the same phase of the side view, at the same fraction of
    // its length; the approach (level) at its distance from the start of the climb
    const sd = k => (side.find(z => z[0] == k) || [k, null])[1],
      climb = sd('climb'),
      x0 = climb ? climb[0][0] : null,
      ia = climb ? climb[0][1] : null,
      ing = plan.filter(z => z[0] == 'ingress').flatMap(z => z[1]);
    // the approach: one line in the order flown (VRP - PUP, then the turn of a Type 1 to the start of the climb)
    if (ing.length > 1 && x0 != null) {
      const L = len(ing);
      cut(ing).forEach(q => out.push({ ...q.p, x: x0 - (L - q.d), alt: ia, k: 'ingress' }));
    }
    plan
      .filter(z => z[0] != 'ingress')
      .forEach(([k, P]) => {
        const Q = sd(k);
        if (!Q) return;
        cut(P).forEach(q => {
          const [x, alt] = atFrac(Q, q.f);
          out.push({ ...q.p, x, alt, k });
        });
      });
  } else {
    // HADB and TOSS: the side view runs along the attack line; a point takes the altitude of the side view at its place on that line (level before it)
    const S = side.flatMap(z => z[1].map(p => [p[0], p[1], z[0]])).sort((a, b) => a[0] - b[0]);
    const at = x => {
      if (x <= S[0][0]) return [S[0][1], 'ingress'];
      for (let i = 1; i < S.length; i++)
        if (x <= S[i][0]) {
          const a = S[i - 1],
            b = S[i],
            f = b[0] > a[0] ? (x - a[0]) / (b[0] - a[0]) : 1;
          return [a[1] + (b[1] - a[1]) * f, b[2]];
        }
      return [S[S.length - 1][1], S[S.length - 1][2]];
    };
    if (S.length)
      plan.forEach(([pk, P]) =>
        cut(P).forEach(q => {
          const x = along(q.p),
            [alt, k] = at(x);
          out.push({ ...q.p, x, alt, k: pk == 'egress' ? pk : k }); // the egress of Level is off the attack line, at the altitude of the release
        })
      );
  }
  (o.escape || []).forEach(([x, alt]) => out.push({ n: T.n + ua.n * x, e: T.e + ua.e * x, x, alt, k: 'escape' }));
  return out;
}

/** the key of the places of the points (the heights read for them are kept under it) */
export const groundKey = P => P.map(p => Math.round(p.n / 10) + ',' + Math.round(p.e / 10)).join(';');

/**
 * THE CLEARANCE: H the ground under each point (ft MSL, null: not known), elev the ground of the target (ft MSL, null: not known), min the least clearance.
 * The sea and the ground under it count as 0 ft (as the attack: core/smartwx.js, the Smart cards).
 * @returns {null | {low: {n: number, e: number, x: number, alt: number, k: string, i: number, clr: number}, bad: boolean, min: number, elev: number}}
 *   null when the terrain is not known (the target or any point); low the point nearest the ground (clr ft above it, negative: under it)
 */
export function groundClear(P, H, elev, min = TERR_MIN_FT, pick = null) {
  if (
    elev == null ||
    !isFinite(elev) ||
    !P.length ||
    !H ||
    H.length != P.length ||
    H.some(h => h == null || !isFinite(h))
  )
    return null;
  const el = Math.max(0, elev);
  let low = null;
  // a point can have its own least clearance (p.min: the line of sight of a Maverick, 0 ft); the point shown is the one with the least margin
  const mn = p => (p.min != null ? p.min : min);
  P.forEach((p, i) => {
    if (pick && !pick(p)) return; // only some points (the path, or the line of sight of a Maverick): the index i stays the one in P
    const clr = el + p.alt - Math.max(0, /** @type {number} */ (H[i]));
    if (!low || clr - mn(p) < low.clr - mn(low)) low = { ...p, i, clr };
  });
  // the answer on the clearance shown (in whole feet): 99.6 ft is 100 ft, enough
  return low ? { low, bad: Math.round(low.clr) < mn(low), min: mn(low), elev: el } : null;
}

const ft = v => Math.round(v).toLocaleString('en-US').replace(/,/g, ' ');
const PHASE = {
  ingress: 'Ingress',
  climb: 'Climb',
  dive: 'Dive',
  escape: 'Escape',
  egress: 'Egress', // Level: the turn away (1.5.0-beta.92)
};
/** the name of a phase as the page draws it: the arc of the pull is the pull-down of a pop-up, the roll-in of a HADB, the pull-up of a TOSS */
export const phaseName = (k, kind) =>
  k == 'pull' ? (kind == 'hadb' ? 'Roll-in' : kind == 'toss' ? 'Pull-up' : 'Pull-down') : PHASE[k] || 'Attack';
/**
 * THE LINE of a clearance under the minimum, the same on the page and on the cards: the phase, how far under (or how little over) the ground, where.
 * @param {{low: {n: number, e: number, k: string, clr: number}, bad: boolean} | null} c @param {{kind: string, T: {n: number, e: number},
 *   pup?: {n: number, e: number} | null}} o
 */
export function groundLine(c, o) {
  if (!c || !c.bad) return '';
  const w = c.low,
    where =
      o.pup && dist(w, o.pup) <= PUP_FT ? 'at the PUP' : (dist(w, o.T) / FT_NM).toFixed(1) + ' NM from the target',
    ph = phaseName(w.k, o.kind);
  const f = Math.round(w.clr);
  // the line of sight of a Maverick (1.5.0-beta.83): the ground between the launch point and the target
  if (w.k == 'los')
    return 'The ground hides the target from the launch point, ' + where + ': launch higher or nearer (a steeper dive)';
  return f < 0
    ? ph + ' ' + ft(-f) + ' ft below the ground, ' + where
    : f == 0
      ? ph + ' at ground level, ' + where
      : ph + ' only ' + ft(f) + ' ft above the ground, ' + where;
}
