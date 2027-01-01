// @ts-check
// A-G > CAS (1.5.0-beta.3): the keyhole of a CAS flight, planned before the flight. The JTAC of BMS gives the Echo point and the 9-line, but not the
// hold, the sitrep or the remarks and restrictions (BMS Training Manual 4.38.2, 27.3): the pilot plans them here. Pure: the geometry, the checks, the
// 9-line, the check-in, the ROE lines. Campaign km, x east, y north; bearings true unless named magnetic.
// Sources:
// - BMS Training Manual 4.38.2, Mission 27 JTAC: the keyhole (A north, B east, C south, D west, E the centre, "Echo point"), the hold "B25 Block
//   20-22", a left hand pattern with a 10 mile leg (B25-35), the Echo point on a PPT and the hold as OA1 of that PPT (range in NM, the bearing
//   90 for B, the elevation the block, 20000 ft), the IP = the hold point, the 9-line (line 2 the magnetic heading IP to target and the offset side,
//   line 3 the distance, line 8 the nearest friendlies, line 9 the egress), the restrictions (final attack heading as a cone given clockwise, the
//   minimum altitude, the TOT), the check-in (package, aircraft, position, gun, A-G stores, laser codes, playtime, TGP, abort code; "abort in the
//   clear" with one flight on station), "fly B40 Block 26-28" to check out.
// - BMS Comms & Nav Book 4.38.2, 2.2.3: the JTAC of BMS answers a CAS flight within 30 NM of it; a friendly HQ, infantry, mechanized, airmobile or
//   marine unit within 10 NM of a target waypoint or 6 NM of the enemy acts as JTAC (rules/support.js jtacPick).
// - JP 3-09.3 (2014) III-74: the Echo is usually the target; the aircraft hold outside the distance given; radials when the cardinal directions do not
//   suit ("the 240 at 8"). Line 8: the direction (N, NE ... NW) and the metres of the nearest friendlies. When the ordnance is a factor for the friendly
//   troops, the axis of attack parallel to their axis, so a weapon long or short does not fall on them (risk-estimate distance).
// - Dash-34 BMS 2.2.3.5 and 4.2.2.2.1.2.2: OA1 / OA2 = a true bearing, a range and an elevation from a steerpoint, two for each steerpoint (the PPT
//   too, from the DEST page). The DTC (callsign.ini) keeps them only for the steerpoints 1-24 of the flight plan: on a PPT they are typed on board
//   (user, 2026-12-21).
import { KM_NM, BUFFER_FT, kft, topOf } from './interdiction.js';
import { kBlock } from './alt.js';

export const JTAC_NM = 30, // the JTAC of BMS answers within 30 NM (Comms & Nav Book 2.2.3)
  FRONT_NM = 10, // AUTO final attack heading parallel to the FLOT when it passes within 10 NM of the Echo (estimated)
  AXIS_NM = 3, // a friendly unit on the attack axis within 3 NM of the Echo, the cone ± 10° (estimated: the danger close of JFIRE comes later)
  AXIS_DEG = 10,
  D_MIN = 8, // AUTO: the shortest IP distance with no threat ring, from 8 to 30 NM (estimated: the Training Manual holds at 25 NM, JP 3-09.3 at 8)
  D_MAX = 30,
  D_DEF = 15, // the IP distance when no distance is clear of the rings (estimated)
  LEG_NM = 10, // the hold: a 10 mile leg (Training Manual 27.2)
  CONE_DEG = 30, // the cone of the final attack heading: 220-250 in the Training Manual
  BLOCK_FT = 2000, // the block: 20-22 (Training Manual 27.2)
  FLOOR_MIN = 5000, // the minimum altitude with no AAA seen near the Echo (as the floor of the kill box of A-G > Interdiction)
  CROSS_DEG = 3, // a radial within 3° of a cardinal direction takes its letter (the IP dragged on the map)
  PASS_NM = 1, // the egress drawn: on the final attack heading 1 NM past the Echo, then a turn of 1.5 NM radius (a drawing, estimated)
  TURN_NM = 1.5,
  FRI_NM = 10, // the friendly units of the page and of line 8: within 10 NM of the Echo (user, 1.5.0-beta.113); the PPT FRI: the nearest, more than 1 NM from the JTAC (one PPT for one place)
  FRI_SAME_NM = 1;
export const LETTERS = /** @type {const} */ ({ A: 0, B: 90, C: 180, D: 270 });
const CARD = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** the mission of a flight the page plans: 'CAS' | 'ON CALL CAS' | 'PRE-PLAN CAS' | null (FAC(A) is not one: it marks, it does not attack) */
export function casKind(m) {
  const s = String(m || '')
    .toUpperCase()
    .trim();
  return /^(CAS|ON CALL CAS|PRE-PLAN CAS)$/.test(s) ? s : null;
}

// ---- geometry
export const n360 = a => ((a % 360) + 360) % 360;
export const n180 = a => {
  const b = n360(a);
  return b > 180 ? b - 360 : b;
};
/** the true bearing from a to b (degrees) */
export const brg = (a, b) => n360((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI);
/** the distance in NM */
export const nm = (a, b) => Math.hypot(b.x - a.x, b.y - a.y) / KM_NM;
/** the distance of a friendly unit: metres under 1 NM, as line 8 of the 9-line; then miles (the save has the units on a grid of 1 km) */
export const friDist = d => (d < 1 ? fmt(Math.round((d * 1852) / 100) * 100) + ' M' : d.toFixed(1) + ' NM');
/** the point at a true bearing and a distance (NM) from p */
export const at = (p, b, d) => {
  const r = (b * Math.PI) / 180;
  return { x: p.x + Math.sin(r) * d * KM_NM, y: p.y + Math.cos(r) * d * KM_NM };
};
/** N, NE ... NW of a bearing */
export const card8 = b => CARD[Math.round(n360(b) / 45) % 8];
/** the nearest part of a line to a point: {d (NM), brg (true, of the part)} */
export function nearPart(L, p) {
  let best = { d: Infinity, brg: 0 };
  for (let i = 0; i < L.length - 1; i++) {
    const a = L[i],
      b = L[i + 1],
      dx = b.x - a.x,
      dy = b.y - a.y,
      l2 = dx * dx + dy * dy || 1,
      t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)),
      d = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)) / KM_NM;
    if (d < best.d) best = { d, brg: brg(a, b) };
  }
  return best;
}
/** the points of a path every half NM */
export function sample(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const k = Math.max(1, Math.ceil(nm(pts[i], pts[i + 1]) * 2));
    for (let j = 0; j < k; j++)
      out.push({
        x: pts[i].x + ((pts[i + 1].x - pts[i].x) * j) / k,
        y: pts[i].y + ((pts[i + 1].y - pts[i].y) * j) / k,
      });
  }
  if (pts.length) out.push(pts[pts.length - 1]);
  return out;
}
/** the egress: on the final attack heading past the Echo, a turn to the side, then straight to the point */
export function egressPath(E, h0, turn, dest) {
  const s = turn == 'R' ? 1 : -1,
    p1 = at(E, h0, PASS_NM),
    c = at(p1, n360(h0 + 90 * s), TURN_NM),
    out = [E, p1];
  let h = h0;
  for (let k = 0; k < 72; k++) {
    h = n360(h + 5 * s);
    const p = at(c, n360(h - 90 * s), TURN_NM);
    out.push(p);
    if (Math.abs(n180(brg(p, dest) - h)) <= 5) break;
  }
  out.push(dest);
  return out;
}
/** the hold: the inbound leg on the radial from the far end to the IP, the turns on the side chosen (left: the outbound leg on the left of the
 * inbound one), 2.4 NM between the legs (estimated, a drawing) */
export function racetrack(E, rad, d, leg, turn) {
  const w = 2.4,
    side = turn == 'L' ? -1 : 1,
    inb = n360(rad + 180),
    off = n360(inb + 90 * side),
    ip = at(E, rad, d),
    far = at(E, rad, d + leg),
    ip2 = at(ip, off, w),
    far2 = at(far, off, w),
    arc = (c, from) => Array.from({ length: 13 }, (_, k) => at(c, n360(from + (180 * side * k) / 12), w / 2));
  const cI = at(ip, off, w / 2),
    cF = at(far, off, w / 2);
  return [far, ip, ...arc(cI, brg(cI, ip)), ip2, far2, ...arc(cF, brg(cF, far2)), far];
}
const pad3 = d => String(Math.round(n360(d)) || 360).padStart(3, '0');
const fmt = v => Math.round(v).toLocaleString('en-US').replace(/,/g, ' ');

// ---- the choices of a flight
/** the choices with their defaults: echo '' (AUTO: the target seen, else the CAS steerpoint) | 'tgt' | 'stpt' | 'jtac' | 'drag' (ex, ey);
 * hold 'auto' | 'A'-'D' | 'R' (a radial, magnetic); null: AUTO */
export const DEF = Object.freeze({
  echo: '',
  ex: null,
  ey: null,
  hold: 'auto',
  rad: null,
  dist: null,
  leg: LEG_NM,
  turn: 'L',
  block: null,
  fah: null,
  cone: CONE_DEG,
  off: 'auto',
  floor: null,
  egT: 'auto',
  egTo: 'ip',
});
/** the choices kept for a flight, checked (what comes from the storage or a mission of another pilot) */
export function cleanChoices(o) {
  const r = o && typeof o == 'object' ? o : {},
    num = (v, a, b) => (v == null || v === '' || !isFinite(+v) ? null : Math.max(a, Math.min(b, +v)));
  const echo = ['', 'tgt', 'stpt', 'jtac', 'drag'].includes(r.echo) ? r.echo : '';
  const ex = num(r.ex, -1e5, 1e5),
    ey = num(r.ey, -1e5, 1e5);
  return {
    echo: echo == 'drag' && (ex == null || ey == null) ? '' : echo,
    ex,
    ey,
    hold: ['auto', 'A', 'B', 'C', 'D', 'R'].includes(r.hold) ? r.hold : 'auto',
    rad: num(r.rad, 0, 359),
    dist: num(r.dist, 5, 40),
    leg: num(r.leg, 4, 15) || LEG_NM,
    turn: r.turn == 'R' ? 'R' : 'L',
    block: num(r.block, 1000, 40000),
    fah: num(r.fah, 0, 359),
    cone: num(r.cone, 10, 90) || CONE_DEG,
    off: ['auto', 'L', 'R'].includes(r.off) ? r.off : 'auto',
    floor: num(r.floor, 500, 30000),
    egT: ['auto', 'L', 'R'].includes(r.egT) ? r.egT : 'auto',
    egTo: r.egTo == 'rt' ? 'rt' : 'ip',
  };
}

/**
 * The plan of the keyhole.
 * X: {route [{n, x, y, ft, act, arr, dep}], cas [indices of the CAS steerpoints in route], tgt {name, x, y, spotted} | null, jtac {name, x, y} | null,
 *     friends [{name, cat, x, y}], enemies [{name, cat, x, y}] (seen), threats [{name, x, y, rng (km), kind 'sam' | 'aaa'}], flot [{x, y}] | null}
 * S: the choices (cleanChoices); mag(deg true, x, y) -> magnetic
 */
export function casPlan(X, S, mag) {
  const toM = (t, p) => n360(mag(t, p.x, p.y)),
    st0 = X.route[X.cas[0]],
    stL = X.route[X.cas[X.cas.length - 1]];
  let echo = S.echo || (X.tgt && X.tgt.spotted ? 'tgt' : 'stpt');
  // a choice the flight cannot have now (the target not seen, no JTAC): the steerpoint
  if (
    (echo == 'tgt' && !(X.tgt && X.tgt.spotted)) ||
    (echo == 'jtac' && !X.jtac) ||
    (echo == 'drag' && (S.ex == null || S.ey == null))
  )
    echo = 'stpt';
  const E =
    echo == 'drag' && S.ex != null && S.ey != null
      ? { x: S.ex, y: S.ey }
      : echo == 'tgt' && X.tgt && X.tgt.spotted
        ? { x: X.tgt.x, y: X.tgt.y }
        : echo == 'jtac' && X.jtac
          ? { x: X.jtac.x, y: X.jtac.y }
          : { x: st0.x, y: st0.y };
  const var0 = n180(mag(0, E.x, E.y)), // magnetic = true + var0 (Korea: about +8)
    toT = m => n360(m - var0),
    rngNm = t => t.rng / KM_NM;
  // the altitudes: the floor over the AAA seen whose ring covers the Echo (the ceiling of A-G > Interdiction, estimated), the block over it and
  // not under the CAS altitude of the ATO
  const aaaE = X.threats.filter(t => t.kind == 'aaa' && nm(t, E) <= rngNm(t));
  const topE = aaaE.reduce((m, t) => Math.max(m, topOf(t)), -BUFFER_FT),
    clear = (alt, t) => alt >= topOf(t) + BUFFER_FT; // over the guns of t, with their elevation
  const floorA = Math.max(FLOOR_MIN, Math.ceil((topE + BUFFER_FT) / 500) * 500),
    floor = S.floor != null ? S.floor : floorA;
  const blockA = Math.max(Math.ceil((floor + 500) / 1000) * 1000, Math.floor((st0.ft || 15000) / 1000) * 1000),
    block = S.block != null ? S.block : blockA,
    overAAA = aaaE.length > 0 && aaaE.every(t => clear(block, t));
  // the friendly side: an IP nearer to a friendly unit than to an enemy unit seen. The FLOT of BMS is a line through the friendly units nearest to
  // the enemy, not a border (PSI Bear Trap 26: friendly units 15-25 NM behind the enemy)
  const near0 = (L, p) => L.reduce((m, u) => Math.min(m, nm(u, p)), Infinity),
    enemySide = p => X.enemies.length > 0 && near0(X.enemies, p) < near0(X.friends, p);
  const ringOf = p => X.threats.filter(t => nm(t, p) <= rngNm(t) && (t.kind == 'sam' || !overAAA));
  const viol = (ip, end) => {
    const v = [];
    if (ringOf(ip).length || ringOf(end).length) v.push('ring');
    if (enemySide(ip)) v.push('enemy');
    if (X.jtac && nm(ip, X.jtac) > JTAC_NM) v.push('jtac');
    return v;
  };
  const bestDist = b => {
    let best = null;
    for (let d = D_MIN; d <= D_MAX; d++) {
      const v = viol(at(E, b, d), at(E, b, d + S.leg));
      if (!v.length) return { d, v };
      if (
        !best ||
        v.length < best.v.length ||
        (v.length == best.v.length && Math.abs(d - D_DEF) < Math.abs(best.d - D_DEF))
      )
        best = { d, v };
    }
    return /** @type {{d: number, v: string[]}} */ (best);
  };
  // AUTO: the letters A-D with no fault first, then the one nearest the way in (the steerpoint before the CAS)
  const inB = brg(E, X.route[Math.max(0, X.cas[0] - 1)]);
  let letter = null,
    radT = 0,
    dist = 0;
  if (S.hold == 'auto') {
    const C = Object.entries(LETTERS)
      .map(([L, b]) => {
        const r = S.dist != null ? { d: S.dist, v: viol(at(E, b, S.dist), at(E, b, S.dist + S.leg)) } : bestDist(b);
        return { L, b, d: r.d, v: r.v, a: Math.abs(n180(b - inB)) };
      })
      .sort((p, q) => p.v.length - q.v.length || p.a - q.a || p.d - q.d);
    letter = C[0].L;
    radT = C[0].b;
    dist = C[0].d;
  } else if (S.hold == 'R') {
    radT = toT(S.rad != null ? S.rad : toM(inB, E));
    dist = S.dist != null ? S.dist : bestDist(radT).d;
  } else {
    letter = S.hold;
    radT = LETTERS[S.hold];
    dist = S.dist != null ? S.dist : bestDist(radT).d;
  }
  const IP = at(E, radT, dist),
    END = at(E, radT, dist + S.leg),
    call = letter ? letter + Math.round(dist) : 'the ' + pad3(toM(radT, E)) + ' at ' + Math.round(dist);
  // the run-in and the final attack heading: parallel to the friendly front near the Echo (JP 3-09.3), the way nearer the run-in, to 5°
  const rinT = n360(radT + 180),
    front = X.flot && X.flot.length > 1 ? nearPart(X.flot, E) : null,
    par = !!front && front.d <= FRONT_NM;
  let fahT = rinT;
  if (S.fah != null) fahT = toT(S.fah);
  else if (par && front) {
    const c1 = front.brg,
      c2 = n360(front.brg + 180);
    fahT = toT(Math.round(toM(Math.abs(n180(c1 - rinT)) <= Math.abs(n180(c2 - rinT)) ? c1 : c2, E) / 5) * 5);
  }
  const fahM = toM(fahT, E),
    lo = n360(Math.round(fahM - S.cone / 2)),
    hi = n360(Math.round(fahM + S.cone / 2)),
    dl = n180(fahT - rinT);
  // the offset: the side of the run-in the aircraft comes from onto the final attack heading
  const off = S.off != 'auto' ? S.off : Math.abs(dl) < 5 ? '' : dl < 0 ? 'R' : 'L';
  // the egress: the shorter turn to the IP (or to the steerpoint after the CAS), the other one when the first goes into a ring
  const after = X.route[X.cas[X.cas.length - 1] + 1] || stL,
    dest = S.egTo == 'rt' ? { x: after.x, y: after.y } : IP,
    tA = n180(brg(at(E, fahT, PASS_NM), dest) - fahT) >= 0 ? 'R' : 'L',
    tB = tA == 'R' ? 'L' : 'R',
    hits = pts =>
      X.threats.filter(
        t => (t.kind == 'sam' || !clear(floor, t)) && nm(t, E) > rngNm(t) && sample(pts).some(p => nm(t, p) <= rngNm(t))
      );
  let egT = S.egT != 'auto' ? S.egT : tA;
  if (S.egT == 'auto' && hits(egressPath(E, fahT, tA, dest)).length && !hits(egressPath(E, fahT, tB, dest)).length)
    egT = tB;
  const eg = egressPath(E, fahT, egT, dest);
  // the friendly units from the Echo; line 8 the nearest
  const fr = X.friends.map(u => ({ ...u, d: nm(E, u), b: brg(E, u) })).sort((p, q) => p.d - q.d),
    near = fr[0] && fr[0].d <= FRI_NM ? fr[0] : null,
    l8 = near ? card8(near.b) + ' ' + friDist(near.d) : 'NONE WITHIN ' + FRI_NM + ' NM';
  // ---- the checks: [text, true red | 'y' yellow | false grey]; bad: what turns a slider of the page red
  const C = [],
    R = [],
    bad = { ip: false, egress: false, floor: false, block: false, axis: false };
  X.threats.forEach(t => {
    const r = rngNm(t),
      inE = nm(t, E) <= r,
      parts = [];
    if (t.kind == 'sam') {
      if (inE) parts.push('the Echo');
      if (nm(t, IP) <= r) parts.push('the IP');
      else if (nm(t, END) <= r) parts.push('the hold');
      // the egress back to an IP in the ring: told by the IP
      if (!inE && !(S.egTo != 'rt' && nm(t, IP) <= r) && sample(eg).some(p => nm(t, p) <= r)) parts.push('the egress');
    } else {
      if (inE && !clear(floor, t)) parts.push('the attack under ' + fmt(topOf(t) + BUFFER_FT) + ' ft');
      if ((nm(t, IP) <= r || nm(t, END) <= r) && !clear(block, t)) parts.push('the hold');
    }
    if (parts.length) R.push({ t, parts, d: nm(t, E) });
    if (parts.includes('the IP') || parts.includes('the hold')) bad.ip = true;
    if (parts.includes('the egress')) bad.egress = true;
    if (t.kind == 'aaa' && parts.some(x => /^the attack/.test(x))) bad.floor = true;
  });
  R.sort((p, q) => p.d - q.d)
    .slice(0, 3)
    .forEach(({ t, parts, d }) =>
      C.push([
        `${t.name} ${d.toFixed(1)} NM ${card8(brg(E, t))} of the Echo, ring ${rngNm(t).toFixed(0)} NM: ${parts.join(', ').replace(/, ([^,]*)$/, ' and $1')} ${parts.length > 1 ? 'are' : 'is'} in it.`,
        true,
      ])
    );
  if (R.length > 3) C.push([R.length - 3 + ' more rings of threats cover the plan.', true]);
  if (X.jtac && nm(IP, X.jtac) > JTAC_NM) {
    bad.ip = true;
    C.push([
      `The IP is ${Math.round(nm(IP, X.jtac))} NM from the JTAC: the JTAC of BMS answers only within ${JTAC_NM} NM.`,
      true,
    ]);
  }
  if (enemySide(IP)) {
    bad.ip = true;
    C.push(['The IP is nearer to the enemy units seen than to the friendly units.', true]);
  }
  if (block < floor) {
    bad.block = true;
    C.push(['The block is under the minimum altitude.', true]);
  }
  fr.filter(u => u.d <= AXIS_NM).forEach(u => {
    const lng = Math.abs(n180(u.b - fahT)) <= S.cone / 2 + AXIS_DEG,
      sht = Math.abs(n180(u.b - fahT - 180)) <= S.cone / 2 + AXIS_DEG;
    if (lng || sht) bad.axis = true;
    if (lng || sht)
      C.push([
        `${u.name}, ${u.d.toFixed(1)} NM ${card8(u.b)} of the Echo, is on the attack axis: a ${lng ? 'long' : 'short'} weapon can hit it.`,
        true,
      ]);
  });
  // the page is for a Pre-Plan CAS flight without a JTAC (user, 1.5.0-beta.4): with a JTAC, or another CAS, the keyhole can change in flight
  if (X.jtac)
    C.push([
      `The JTAC of BMS (${X.jtac.name}) gives the Echo point, the IP and the attack heading in the 9-line. They can be different from this plan.`,
      'y',
    ]);
  else if (X.kind && X.kind != 'PRE-PLAN CAS')
    C.push(['No JTAC of BMS for this flight. The Echo point and the IP can change in flight.', 'y']);
  if (echo == 'stpt')
    C.push([
      X.tgt
        ? `Target not seen: ${X.tgt.name}. The Echo is on STPT ${st0.n}.`
        : `No enemy battalion at STPT ${st0.n}: the Echo is on the steerpoint.`,
      'y',
    ]);
  if (echo == 'drag') C.push([`The Echo moved on the map: ${nm(E, st0).toFixed(1)} NM from STPT ${st0.n}.`, false]);
  if (aaaE.length)
    C.push([
      `AAA seen near the Echo: minimum altitude ${fmt(floorA)} ft (AAA up to ${fmt(topE)} ft MSL, estimated).`,
      false,
    ]);
  if (!C.some(c => c[1] === true))
    C.push(['The hold, the attack and the egress are clear of the threats seen.', false]);
  // ---- the DTC: the PPT (Ppt.ini of BMS: ECH Echo Point, IP1 Initial Point 1, JTA JTAC, FRI Friendly forces) and the offsets of the PPT ECH
  const ppt = [
    { k: 'ech', p: E, label: 'Echo point' },
    { k: 'ip1', p: IP, label: 'IP ' + call },
  ];
  if (X.jtac) ppt.push({ k: 'jta', p: { x: X.jtac.x, y: X.jtac.y }, label: X.jtac.name });
  const fri = fr.find(u => u.d <= FRI_NM && (!X.jtac || nm(u, X.jtac) > FRI_SAME_NM));
  if (fri) ppt.push({ k: 'fri', p: { x: fri.x, y: fri.y }, label: fri.name });
  const oa = [
    { k: 'OA1', of: 'IP', brg: radT, nm: dist, ft: block },
    { k: 'OA2', of: 'END', brg: radT, nm: dist + S.leg, ft: block },
  ];
  return {
    echo,
    E,
    IP,
    END,
    letter,
    radT,
    radM: toM(radT, E),
    dist,
    call,
    rinT,
    rinM: toM(rinT, E),
    fahT,
    fahM,
    lo,
    hi,
    fahTxt: pad3(lo) + '-' + pad3(hi),
    par,
    off,
    eg,
    egT,
    dest,
    after,
    egCall: (egT == 'R' ? 'Right' : 'Left') + ' · ' + (S.egTo == 'rt' ? 'to STPT ' + after.n : 'back to ' + call),
    floor,
    floorA,
    block,
    blockA,
    overAAA,
    aaaE,
    fr,
    near,
    l8,
    checks: C,
    bad,
    ppt,
    oa,
    st0,
  };
}

/** the A-G block of the ROE of a CAS flight (core/agrules.js kind CAS): the clearance, the restrictions, the abort */
export function roeLines(o, long) {
  const fah = pad3(o.lo) + '-' + pad3(o.hi);
  return long
    ? [
        'Release only after CLEARED HOT',
        'Final attack heading ' + fah + ', at or above ' + fmt(o.floor) + ' ft MSL',
        'Abort in the clear: ABORT ABORT ABORT',
      ]
    : ['CLEARED HOT BEFORE RELEASE', 'FAH ' + fah + ' · ABOVE ' + kft(o.floor), 'ABORT IN THE CLEAR'];
}

/** the 9-line as the page plans it: [[n, label, text]]. elev: the elevation of the Echo (ft) or null; desc: the target; mark: the JTAC marks */
export function nineLine(P, o) {
  const ll = o.ll || '____';
  return [
    ['1', 'IP', P.call.toUpperCase()],
    ['2', 'HDG', pad3(P.rinM) + (P.off ? ' · ' + (P.off == 'R' ? 'RIGHT' : 'LEFT') : '')],
    ['3', 'DIST', P.dist.toFixed(1) + ' NM'],
    ['4', 'ELEV', o.elev != null ? fmt(o.elev) + ' FT' : '____ FT'],
    ['5', 'DESC', o.desc || '____'],
    ['6', 'LOC', ll],
    ['7', 'MARK', o.mark || 'NONE'],
    ['8', 'FRND', P.l8],
    ['9', 'EGRS', P.egCall.toUpperCase()],
  ];
}

/** the check-in the flight lead says (Training Manual 27.2), the parts the page knows. o: {pkg, n, ac, gun, ag [text], tgp, laser, play (min)} */
export function checkIn(P, o) {
  return [
    'MSN ' + o.pkg + ' · ' + o.n + ' × ' + o.ac,
    P.call.toUpperCase() + ' · BLOCK ' + kBlock([P.block, P.block + BLOCK_FT]),
    [o.gun, o.ag && o.ag.length ? o.ag.join(' + ') + ' EACH' : ''].filter(Boolean).join(' · ') || 'NO A-G STORES',
    [
      o.tgp ? 'TGP ' + o.tgp : 'NO TGP',
      o.laser ? 'LASER ' + o.laser : '',
      o.play != null ? 'PLAYTIME ' + Math.round(o.play) : '',
    ]
      .filter(Boolean)
      .join(' · '),
    'ABORT IN THE CLEAR',
  ];
}
