// @ts-check
// Map page data: converts campaign grid coordinates (km, x = east, y = north, origin 512/512 at the theater
// center) to latitude/longitude and builds the point/line sets the map layers draw. Pure functions, no DOM.
import { carriers, carrierRadio } from './carriers.js';
import { tmInv, tmFwd, getGeo } from '../rules/geo.js';
import { ord, legKtOf } from './flight.js';
import { allyOf, hostileOf } from './coalitions.js';
import { clean } from './flight.js';
import { toMag } from './magvar.js';

// campaign km -> [lat, lon]
export const toLL = (gx, gy) => tmInv((gx - 512) * 1000, (gy - 512) * 1000);

// [lat, lon] -> campaign km [x, y] (inverse of toLL)
export const fromLL = (lat, lon) => {
  const [e, n] = tmFwd(lat, lon);
  return [e / 1000 + 512, n / 1000 + 512];
};

// "N 37° 05.000'  E 127° 01.000'"
export function fmtLL(lat, lon) {
  const f = (v, pz, ng, w) => {
    const s = v >= 0 ? pz : ng;
    v = Math.abs(v);
    let d = Math.floor(v),
      m = (v - d) * 60;
    if (m >= 59.9995) {
      d++;
      m = 0;
    }
    return s + ' ' + String(d).padStart(w, '0') + '° ' + m.toFixed(3).padStart(6, '0') + "'";
  };
  return f(lat, 'N', 'S', 2) + '  ' + f(lon, 'E', 'W', 3);
}

// Airbases of the theater: [{id, name, ll, kind, sub}] kind: 'ab' airbase, 'nav' navaid (sub: vortac / tacan / vor / vordme / dme / ndb), 'ship' carrier start spot
const NAV = /\b(VOR|VORTAC|TACAN|TCN|NDB|DME)\b/,
  SHIP = /^(USS|TAKR|CV-|CVN|LHD|LHA|HMS|JS )/;
export function mapAirbases(D) {
  const nb = D.navOcd || []; // objective classes named like a navigation beacon in the OCD file ("Air Nav Beacon")
  // airfields without a row in the Stations table (no frequencies, e.g. a Japanese airport of the Korea theater) are still airfields when the name carries an ICAO code: one marker for each code not already there
  const icao = o => (String(o[1]).match(/\(([A-Z]{4})\)/) || [])[1],
    have = new Set(
      D.ob
        .filter(o => D.ab[o[0]])
        .map(icao)
        .filter(Boolean)
    );
  const list = D.ob.filter(o => {
    if (D.ab[o[0]]) return true;
    const c = icao(o);
    if (!c || have.has(c) || NAV.test(o[1])) return false;
    have.add(c);
    return true;
  });
  return list.map(o => ({
    id: o[0],
    name: clean(o[1]),
    ll: toLL(o[2], o[3]),
    x: o[2],
    y: o[3],
    kind: NAV.test(o[1]) || nb.includes(o[4]) ? 'nav' : SHIP.test(o[1]) ? 'ship' : 'ab',
    sub: /VORTAC/.test(o[1])
      ? 'vortac'
      : /TACAN|\bTCN\b/.test(o[1])
        ? 'tacan'
        : /VOR/.test(o[1])
          ? /DME/.test(o[1])
            ? 'vordme'
            : 'vor'
          : /DME/.test(o[1])
            ? 'dme'
            : /NDB/.test(o[1])
              ? 'ndb'
              : nb.includes(o[4])
                ? 'vordme'
                : '',
  }));
}

// Team that owns an objective (campaign id of the theater files), or null when not known: the owners are read from the scenario file of the campaign (cam-core initialOwners)
// under the changes of the campaign file; without that file nothing is known (the numbering of the campaign file is another one, so squadrons cannot stand in).
export function airbaseOwner(C, id) {
  if (!C || !C.objOwn) return null;
  return C.objOwn.has(id) ? C.objOwn.get(id) : null;
}
// 'own' = the viewed team, 'ally', 'enemy', or 'unknown'
export const airbaseSide = (C, id, view) => {
  const o = airbaseOwner(C, id);
  return o == null || o == 0
    ? 'unknown'
    : o == view
      ? 'own'
      : allyOf(C, o, view)
        ? 'ally'
        : hostileOf(C, o, view)
          ? 'enemy'
          : 'neutral';
};

// Route of a flight: [{n, act, ll}] with the waypoint number (1 = first waypoint) and its action
export function flightRoute(C, f) {
  if (!f || !f.wps) return [];
  return f.wps.map((w, i) => ({
    n: i + 1,
    act: w.act,
    ll: toLL(w.x, w.y),
    x: w.x,
    y: w.y,
    altFt: Math.round(w.z * 10),
    arr: w.arr,
  }));
}

// Bounds of the whole theater, [[south, west], [north, east]]
export const theaterBounds = () => {
  const g = getGeo();
  if (g.lat === 38.5 && g.lon === 127.5)
    return [
      [32, 121],
      [43.5, 133.5],
    ];
  const S = g.sizeKm || 1024,
    c = [
      [0, 0],
      [0, S],
      [S, 0],
      [S, S],
    ].map(([x, y]) => toLL(x, y)),
    la = c.map(q => q[0]),
    lo = c.map(q => q[1]);
  return [
    [Math.min(...la) - 0.3, Math.min(...lo) - 0.3],
    [Math.max(...la) + 0.3, Math.max(...lo) + 0.3],
  ];
};

// ---- units, SAM rings, flights at a given time ---------------------------------------------
// allyOf: the relations of the campaign, see coalitions.js (the map, the ATO and the datacard use the same rule)
export { allyOf, hostileOf };
// A unit is "spotted" when the low byte of its spotted field has the bit of one of the given teams (1 << team).
// (Reading checked on the sample campaigns: ROK, the player's allies in the data, hold the bits of enemy units they spotted.)
export const spottedBy = (u, teams) => teams.some(t => ((u.spA | 0) >> t) & 1);
// ... and identified by the high byte. BMS shows an enemy ground unit or ship only when it is identified, or when it cannot move (a fixed SAM: always); an enemy
// flight that is only spotted is a triangle with no type. Checked against the map of BMS with four saves (user, 1.5.0-beta.107).
export const identifiedBy = (u, teams) => teams.some(t => ((u.spA | 0) >> (8 + t)) & 1);
const FIXED_RX = /^SA-[235] |Nike/;
export const fixedUnit = (D, u) =>
  u.kind == 'gnd' && !!((D.fx || {})[u.c.i] || FIXED_RX.test((D.ac || {})[u.c.i] || ''));
export const friendsOf = (C, view) => [0, 1, 2, 3, 4, 5, 6, 7].filter(t => allyOf(C, t, view));
/** our side (the teams `mates`) knows what the unit is: its own, identified, a fixed SAM. The same in a TE: BMS shows the mobile units and
 * the aircraft only when our side is near them (user, in the game, 1.5.0-beta.115) */
export const knownTo = (C, u, mates) => mates.includes(u.owner) || identifiedBy(u, mates) || fixedUnit(C.D || {}, u);
export const UNKNOWN = 'UNKNOWN';
// what a unit that is not known shows: no name, no kind, no range (so no ring, and no part in the SAM calculations)
const MASK = {
  bn: UNKNOWN,
  name: UNKNOWN,
  cat: UNKNOWN,
  rng: 0,
  low: 0,
  det: 0,
  detAir: 0,
  slot: -1,
  sam: false,
  navSam: false,
  noFcr: false,
  telar: -1,
  carrier: null,
};
const SAMCAT = new Set(['Air Defense', 'SHORAD']);

// A brigade (class type 2) is in the save as a unit with no vehicles, on the place of one of its battalions: subs = its battalions.
// Ground and naval units: [{u, ll, owner, name, cat, rng, low, sam, navSam, noFcr, ally, spotted}] seen from team `view`.
// noFcr: a SAM unit whose fire control radar vehicle is gone (the class names the slot of that vehicle, the roster has 2 bits of count per slot): it cannot engage, so no ring and no automatic threat.
// telar: for the classes whose radar is in every launcher vehicle (slot 0, SA-8/11/15/17/19...) the TELARs that are left (-1 for the others); 0 = no TELAR, the same as noFcr there.
// unk: spotted, but not known (knownTo): the map shows a "?". Every enemy or neutral unit not known is masked (MASK), spotted or not; `real` keeps what
// it is, only for the FLOT and the sides of a drawing that do not say it. order: the unit that the plan of `flight` names (its steerpoints): not masked.
// spot0: spotted in the save, without the fixed SAMs (the FLOT and the threat axis of DCA / OCA: as before beta.107, user).
export function mapUnits(C, view, flight = null) {
  const cvs = new Map(carriers(C).map(r => [r.unit, r]));
  const D = C.D,
    mates = friendsOf(C, view),
    orders = new Set(((flight && flight.wps) || []).filter(w => w.tid && w.tid.n).map(w => w.tid.n + ':' + w.tid.c)),
    subs = new Map(); // brigade -> its battalions
  for (const u of C.units)
    if (u.kind == 'gnd' && u.parent && u.parent.n) {
      const k = u.parent.n + ':' + u.parent.c;
      (subs.get(k) || subs.set(k, []).get(k)).push(u);
    }
  // a brigade has no "spotted" of its own in the save: the other sides know it by its battalions that they spotted, where one of them is (its own
  // place only when one of those is there), and know only those (1.5.0-beta.106)
  const known = u => {
    const all = subs.get(u.id.n + ':' + u.id.c) || [];
    if (allyOf(C, u.owner, view)) return { u, all, seen: true, known: true, ids: all };
    const S = all.filter(s => spottedBy(s, mates)),
      K = S.filter(s => knownTo(C, s, mates)),
      Q = K.length ? K : S, // where it is: a battalion identified, else one only spotted
      at = Q.find(s => s.x == u.x && s.y == u.y) || Q[0];
    return {
      u: at && (at.x != u.x || at.y != u.y) ? { ...u, x: at.x, y: at.y } : u,
      all: S,
      seen: S.length > 0,
      known: K.length > 0,
      ids: K,
    };
  };
  return C.units
    .filter(u => (u.kind == 'gnd' || u.kind == 'sea') && u.c)
    .map(u0 => {
      const bde = u0.kind == 'gnd' && u0.c.t == 2 ? known(u0) : null,
        u = bde ? bde.u : u0;
      const i = (D.un || {})[u.c.i] || ['?', 0, 0, -1, 0],
        ally = allyOf(C, u.owner, view),
        hostile = hostileOf(C, u.owner, view);
      const id = u.id ? u.id.n + ':' + u.id.c : '',
        order = !ally && orders.has(id),
        spot0 = bde ? bde.seen : ally || spottedBy(u, mates),
        isKnown = bde ? bde.known : ally || order || knownTo(C, u, mates);
      const m = {
        u,
        ll: toLL(u.x, u.y),
        owner: u.owner,
        name: D.ac[u.c.i] || i[0],
        bn:
          u.kind == 'gnd'
            ? ord(u.nameId) + ' ' + ((D.gu || {})[u.c.i] || i[0]) + (u.c.t == 2 ? ' Brigade' : ' Battalion')
            : D.ac[u.c.i] || i[0],
        cat: i[0],
        subs: bde ? bde.all : null,
        rng: i[1],
        low: i[2],
        det: i[4] || 0,
        detAir: i[5] || i[4] || 0,
        slot: i[3] == null ? -1 : i[3],
        sam: SAMCAT.has(i[0]) && i[1] > 0,
        navSam: u.kind == 'sea' && i[1] > 0, // a ship with a SAM: its ring with the SAM rings of the Map page (not a SAM site for SEAD / DEAD)
        noFcr: SAMCAT.has(i[0]) && i[1] > 0 && i[3] >= 0 && u.roster != null && ((u.roster >>> (i[3] * 2)) & 3) === 0,
        telar: SAMCAT.has(i[0]) && i[1] > 0 && i[3] === 0 && u.roster != null ? u.roster & 3 : -1,
        ally,
        hostile,
        spotted: spot0 || (!bde && fixedUnit(D, u)),
        spot0,
        order,
        unk: false,
        ids: bde ? bde.ids : null, // the battalions of a brigade that are known
        carrier: cvs.has(u) ? Object.assign({ name: cvs.get(u)[1] }, carrierRadio(C, cvs.get(u))) : null,
      };
      return isKnown ? m : { ...m, ...MASK, unk: m.spotted, real: m };
    });
}

// waypoints with a time (the last ones of a route are often not timed)
const timed = f => (f.wps || []).filter(w => w.arr > 0);
const KM_NM = 1.852;
// State of a flight at campaign time t (ms), flying its timed waypoints: {ll, hdg (deg), altFt, gsKt} or null when it is not flying then.
export function flightState(f, t) {
  const w = timed(f);
  if (w.length < 2 || t < w[0].arr || t > w[w.length - 1].arr) return null;
  let i = 0;
  while (i < w.length - 2 && t > w[i + 1].arr) i++;
  const a = w[i],
    b = w[i + 1],
    dt = b.arr - a.arr,
    k = dt > 0 ? (t - a.arr) / dt : 0;
  const x = a.x + (b.x - a.x) * k,
    y = a.y + (b.y - a.y) * k,
    km = Math.hypot(b.x - a.x, b.y - a.y);
  return {
    x,
    y,
    ll: toLL(x, y),
    hdg: ((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI + 360) % 360,
    mhdg: toMag((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI, x, y), // magnetic: what the pilot reads
    altFt: Math.round((a.z + (b.z - a.z) * k) * 10),
    gsKt: dt > 0 ? Math.round(km / KM_NM / (dt / 3600000)) : 0,
  };
}
// The state of a flight at the time of the save: where BMS says it is, not where the plan puts it (user, 1.5.0-beta.34). In the 5 campaigns of the tests a
// third of the flights in the air was more than 5 NM from the plan: late, holding, on station, or on the way home before the end of the plan.
// From the .cam: x, y (km), z (feet, negative up) and curwp, the steerpoint the flight goes to (1 = the first one: still at its base).
// The file has no heading and no speed. The speed (1.5.0-beta.106): the distance left to its steerpoint in the time left, as the flights of BMS fly to be there on
// time (Lightning 2 of Bear Trap at 00:37: 456 kt, about 490 in BMS a few seconds later; the plan of the leg gave 33 kt to a tanker with a wait in it), not
// over the maximum of the aircraft; late at its steerpoint, or with a wait, the speed of the plan, or the cruise when that is no speed of the aircraft. ESTIMATED. The heading goes from the aircraft to its steerpoint or, close to
// it, along the leg (the place is in whole km). A TE has not run yet: the plan.
const NEAR_NM = 2,
  NEED_NM = 3, // the place is in whole km: too rough under this distance
  SLOW = 0.5, // under half the cruise it is a wait, not a speed
  LAND_NM = 3,
  LAND_FT = 300;
export function flightNow(C, f) {
  if (!C || C.now == null) return null;
  if (C.isTe || !(f.curwp > 0) || f.z == null) return flightState(f, C.now);
  const p = f.wps[f.curwp - 1],
    a = f.wps[f.curwp - 2];
  if (!p || !a) return null; // not taken off, whatever the plan says
  const nm = Math.hypot(p.x - f.x, p.y - f.y) / KM_NM,
    altFt = Math.max(0, Math.round(-f.z));
  if (p.act == 7 && nm < LAND_NM && altFt < LAND_FT) return null; // on the ground at its landing base
  const near = nm < NEAR_NM,
    dx = near ? p.x - a.x : p.x - f.x,
    dy = near ? p.y - a.y : p.y - f.y,
    brg = (Math.atan2(dx, dy) * 180) / Math.PI;
  const sp = C.D && C.D.sp && f.c && C.D.sp[f.c.i],
    left = (p.arr - C.now) / 3600000,
    plan = legKtOf(C, f, f.curwp - 1, 0);
  let kt = plan;
  if (sp) {
    const slow = sp[0] * SLOW,
      need = left > 0 && nm >= NEED_NM ? nm / left : 0;
    kt = need >= slow ? Math.min(need, sp[1]) : plan >= slow && plan <= sp[1] ? plan : sp[0];
  }
  return {
    x: f.x,
    y: f.y,
    ll: toLL(f.x, f.y),
    hdg: (brg + 360) % 360,
    mhdg: toMag(brg, f.x, f.y),
    altFt,
    gsKt: Math.round(kt),
  };
}
// The track behind a flight (s: its state from flightNow), n points, one every sec seconds, from the aircraft back: [lat, lon]. A flight on its leg came
// along the plan (the line bends at the steerpoints); off its leg, straight back from the heading.
export function flightTrail(C, f, s, n = 9, sec = 10) {
  const out = [s.ll],
    step = (s.gsKt * KM_NM * sec) / 3600;
  if (!(step > 0)) return out;
  if (C.isTe) {
    for (let k = 1; k <= n; k++) {
      const q = flightState(f, C.now - k * sec * 1000);
      if (!q) break;
      out.push(q.ll);
    }
    return out;
  }
  const p = f.wps[f.curwp - 1],
    on = p && distToRoute([f.wps[f.curwp - 2], p].filter(Boolean), s.x, s.y) < NEAR_NM * KM_NM,
    h = (s.hdg * Math.PI) / 180;
  let i = on ? f.curwp - 2 : -1,
    x = s.x,
    y = s.y;
  for (let k = 1; k <= n; k++) {
    let left = step;
    while (i >= 0) {
      const w = f.wps[i],
        d = Math.hypot(w.x - x, w.y - y);
      if (d > left) {
        x += ((w.x - x) * left) / d;
        y += ((w.y - y) * left) / d;
        left = 0;
        break;
      }
      x = w.x;
      y = w.y;
      left -= d;
      i--;
    }
    if (on && left > 0) break; // back to the take-off
    if (!on) {
      x -= Math.sin(h) * left;
      y -= Math.cos(h) * left;
    }
    out.push(toLL(x, y));
  }
  return out;
}
// Steerpoint kinds: circle = navigation / take-off / landing / push / split / holding, triangle = any mission activity
// (CAP, strike, SEAD, ground attack, refuel, recon, jamming, ...). Codes as in the campaign file.
const PLAIN = new Set([0, 1, 2, 3, 7, 8]);
export const isActivity = act => !PLAIN.has(act);
// Distance (nm) and course (deg) of the leg that ends at each steerpoint (the first one has none)
export function legs(route) {
  return route.map((p, i) => {
    if (!i) return null;
    const q = route[i - 1],
      dx = p.x - q.x,
      dy = p.y - q.y;
    return {
      nm: Math.hypot(dx, dy) / KM_NM,
      hdg: ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360,
      mhdg: toMag((Math.atan2(dx, dy) * 180) / Math.PI, (p.x + q.x) / 2, (p.y + q.y) / 2), // magnetic: the texts
      from: q.ll,
      to: p.ll,
      mid: [(q.ll[0] + p.ll[0]) / 2, (q.ll[1] + p.ll[1]) / 2],
    };
  });
}
// Bullseye [lat, lon] or null
export const bullseye = C => (C && C.bull ? toLL(C.bull.x, C.bull.y) : null);
// Shortest distance (km, campaign grid) from the point x,y to the route (a polyline of waypoints with x, y in km)
export function distToRoute(route, x, y) {
  if (!route || !route.length) return Infinity;
  let best = Infinity;
  for (let i = 0; i < route.length; i++) {
    const a = route[i],
      b = route[i + 1] || a,
      dx = b.x - a.x,
      dy = b.y - a.y,
      l2 = dx * dx + dy * dy;
    const k = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - a.x - k * dx, y - a.y - k * dy));
  }
  return best;
}
// A SAM site of range rng (km) "crosses" the flight plan when its range circle touches any leg of the route
export const crossesRoute = (route, x, y, rng) => distToRoute(route, x, y) <= rng;

// ---- the edge of the friendly SAMs ---------------------------------------------------------------
// n points along the forward edge of the rings of the friendly SAMs within `near` km of the route: across the axis toward the enemy (from the
// friendly SAMs to the middle of the enemy ground units), for each place along it the furthest point a ring reaches toward the enemy; the line
// is that edge from end to end. `U` = mapUnits() of the viewed team; `route` [{x, y}] km. [{x, y}] (n) or null (no friendly SAM near the route, no
// enemy to say which side is forward)
export function samEdge(U, route, n = 6, near = 30 * 1.852) {
  const S = U.filter(m => m.ally && m.sam && m.u.kind == 'gnd' && distToRoute(route, m.u.x, m.u.y) <= m.rng + near),
    E = U.filter(m => m.hostile && m.u.kind == 'gnd');
  if (!S.length || !E.length) return null;
  const mid = A => ({ x: A.reduce((t, m) => t + m.u.x, 0) / A.length, y: A.reduce((t, m) => t + m.u.y, 0) / A.length }),
    s0 = mid(S),
    e0 = mid(E),
    L = Math.hypot(e0.x - s0.x, e0.y - s0.y) || 1,
    f = { x: (e0.x - s0.x) / L, y: (e0.y - s0.y) / L }, // forward
    a = { x: -f.y, y: f.x }, // along the edge
    R = S.map(m => ({
      t: (m.u.x - s0.x) * a.x + (m.u.y - s0.y) * a.y,
      s: (m.u.x - s0.x) * f.x + (m.u.y - s0.y) * f.y,
      r: m.rng,
    })),
    t0 = Math.min(...R.map(q => q.t - q.r)),
    t1 = Math.max(...R.map(q => q.t + q.r)),
    K = 80,
    E2 = [];
  for (let i = 0; i <= K; i++) {
    const t = t0 + ((t1 - t0) * i) / K;
    let best = null;
    R.forEach(q => {
      const d = Math.abs(t - q.t);
      if (d <= q.r) {
        const v = q.s + Math.sqrt(q.r * q.r - d * d);
        if (best == null || v > best) best = v;
      }
    });
    if (best != null) E2.push({ t, s: best });
  }
  if (E2.length < 2) return null;
  // n points: the two ends and the n - 2 points that keep the shape best (Visvalingam, the smallest triangles go first)
  const P = E2.map(q => ({ x: s0.x + a.x * q.t + f.x * q.s, y: s0.y + a.y * q.t + f.y * q.s })),
    tri = (p, q, r) => Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  while (P.length > n) {
    let k = 1,
      b = Infinity;
    for (let i = 1; i < P.length - 1; i++) {
      const v = tri(P[i - 1], P[i], P[i + 1]);
      if (v < b) {
        b = v;
        k = i;
      }
    }
    P.splice(k, 1);
  }
  return P;
}

// ---- front line ---------------------------------------------------------------------------------
// n points along the front: among the friendly combat units, the ones closest to the (spotted) enemy ground units, spread from one end of the front to the other.
// `U` = mapUnits() of the viewed team. The front axis is the main direction of those units (west -> east, or south -> north when it runs north-south).
// Returns [{x, y, m}] in order along the axis (x, y in campaign km, m = the unit), or null when there is no front (no friendly / enemy ground units).
const REAR = new Set(['Supply', 'HQ', 'Engineer']),
  AIRDEF = new Set(['Air Defense', 'SHORAD', 'AAA', 'Missile']);
export function frontLine(U, n = 6) {
  // an enemy brigade is its battalions; the units spotted in the save, whatever our side knows of them
  const catOf = m => (m.real || m).cat,
    g = U.filter(m => m.u.kind == 'gnd' && (m.ally || (!m.subs && m.spot0 !== false))),
    fr = g.filter(m => m.ally && !REAR.has(m.cat) && !AIRDEF.has(m.cat)),
    en = g.filter(m => !m.ally && m.owner != 0 && !REAR.has(catOf(m)));
  if (fr.length < 2 || !en.length) return null;
  fr.forEach(m => {
    m.fd = Math.min(...en.map(e => Math.hypot(e.u.x - m.u.x, e.u.y - m.u.y)));
  });
  const ds = fr.map(m => m.fd).sort((a, b) => a - b),
    lim = Math.max(Math.min(ds[Math.floor(ds.length * 0.3)], 60), ds[Math.min(n, ds.length) - 1]);
  const cand = fr.filter(m => m.fd <= lim);
  if (cand.length < 2) return null;
  const mx = cand.reduce((s, m) => s + m.u.x, 0) / cand.length,
    my = cand.reduce((s, m) => s + m.u.y, 0) / cand.length;
  let cxx = 0,
    cyy = 0,
    cxy = 0;
  cand.forEach(m => {
    const a = m.u.x - mx,
      b = m.u.y - my;
    cxx += a * a;
    cyy += b * b;
    cxy += a * b;
  });
  const th = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  let ax = Math.cos(th),
    ay = Math.sin(th);
  if (ax < -1e-9 || (Math.abs(ax) < 1e-9 && ay < 0)) {
    ax = -ax;
    ay = -ay;
  }
  cand.forEach(m => {
    m.t = (m.u.x - mx) * ax + (m.u.y - my) * ay;
  });
  const t0 = Math.min(...cand.map(m => m.t)),
    t1 = Math.max(...cand.map(m => m.t)),
    w = (t1 - t0) / n || 1,
    used = new Set(),
    out = [];
  for (let i = 0; i < n; i++) {
    const a = t0 + i * w,
      b = a + w,
      mid = a + w / 2,
      free = cand.filter(m => !used.has(m));
    let pick = free.filter(m => m.t >= a && (m.t < b || i == n - 1)).sort((p, q) => p.fd - q.fd)[0]; // in its stretch of the front: the unit closest to the enemy
    if (!pick) pick = free.sort((p, q) => Math.abs(p.t - mid) - Math.abs(q.t - mid))[0];
    if (!pick) break;
    used.add(pick);
    out.push(pick);
  }
  return out.sort((p, q) => p.t - q.t).map(m => ({ x: m.u.x, y: m.u.y, m }));
}
