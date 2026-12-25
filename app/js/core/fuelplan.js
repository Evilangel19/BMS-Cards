// Fuel along the flight plan of a flight (the steerpoints of the Datacard): what has to be on board on arriving at each steerpoint to fly the rest of the plan and
// land with the reserve. Works backwards from the landing. Uses the BMS aircraft tables (airperf.js). Pure maths.
// wps: [{x, y (km), z (altitude / 10 ft), arr, dep (ms), act}] as in the campaign; o: {empty, stores, di, dIsa, reserve, tanker, jokerMargin, loaded, wind}
// o.wind(x, y, timeMs, altFt) -> {spd, hdg, alt} | null: the wind aloft (hdg = where it comes from) of the layer nearest to the altitude. Each leg uses the wind at its middle, at the
// time of its middle and at its mean altitude; the headwind along the track turns the ground speed (from the plan times) into an airspeed.
// o.wx(x, y, timeMs, altFt) -> {spd, hdg, alt, isa} | null (1.4.0-beta.83), used in place of o.wind: each leg is cut in parts of 2 NM (at most 400 in the plan) and each
// part has the wind (between the layers) and the temperature (°C from ISA) of the weather cell where the aircraft is at that time, as the Vertical profile of Weather.
// o.to = {power: 'ab' | 'mil', cas, mach} (1.4.0-beta.83): the first leg starts from the brake release: acceleration at the field to the climb CAS (afterburner or
// military, as the TO Spec of the Datacard), then a military climb at that CAS / Mach to the altitude of the next steerpoint (airperf climb), then level flight.
// o.loaded (lb at the parking spot), o.taxi (lb), o.onload (lb taken at the tanker; none: back to the parking fuel): the fuel on board at each steerpoint (rows[].board),
// worked forward from the take-off.
import * as P from './airperf.js';

export const BASIC = [0, 1, 2, 3, 4, 7, 8]; // actions that are not "activity" (nav, take-off, push, split, refuel, land, hold)
const MINGS = 300,
  SLOW_KT = 600, // the maximum speed (kt) under which an aircraft is "slow" for the speeds of the plan and of the climb (airperf climbSchedule)
  NM_KM = 0.539957,
  SUB_NM = 2, // parts of a leg with their own wind and temperature (o.wx), as the samples of the Vertical profile (core/wxprofile.js)
  MAX_SUB = 400,
  ENDUR_KCAS = 350, // no aircraft of the BMS files has its best endurance above this speed (the highest: B-1B, 346 KCAS): no need to look for it
  up100 = v => Math.ceil(v / 100 - 1e-9) * 100,
  down100 = v => Math.floor(v / 100 + 1e-9) * 100;
// From the brake release to the climb speed at the field: thrust at the power chosen minus the drag (1 g) and the wheel friction until lift-off (the take-off
// model of airperf lifts off at about 150 kt). A guide: the real acceleration depends on the procedure and on the airfield (1.4.0-beta.83).
export function accelBurn(ac, W, o, elev, mode, casKt) {
  const dIsa = o.dIsa || 0,
    A = P.atmos(elev, dIsa),
    KT = 1.68781;
  let v = 0,
    t = 0,
    fuel = 0,
    nm = 0;
  while (t < 400) {
    const M = v / A.a;
    if (P.cas(M, A) >= casKt) break;
    const e = P.engine(ac, elev, M, mode),
      pt = M >= 0.2 ? P.point(ac, { W: W - fuel, alt: elev, M, dIsa, di: o.di || 0 }) : null,
      D = pt && !pt.stall ? pt.D : 0,
      fr = v < 150 ? (ac.ground && ac.ground.roll) || 0.025 : 0,
      acc = ((e.T - D - fr * (W - fuel)) / (W - fuel)) * P.G;
    if (!(acc > 0.3)) break;
    v += acc / KT;
    fuel += e.ff / 3600;
    nm += v / 3600;
    t += 1;
  }
  return { fuel, nm, sec: t };
}
// caches per aircraft (1.4.0-beta.83): the climb schedule (42 climbs, about 17 ms) and the take-off leg, by weight in steps of 250 lb and the other inputs.
// The fuel plan is asked again and again (the Datacard, the Fuel plan page, the AAR page, each slider move): the same take-off is done once.
const CLS = new WeakMap(),
  TOL = new WeakMap();
const memo = (store, ac, key, f) => {
  let m = store.get(ac);
  if (!m) store.set(ac, (m = new Map()));
  if (m.has(key)) return m.get(key);
  if (m.size > 400) m.clear();
  const v = f();
  m.set(key, v);
  return v;
};
export const climbScheduleOf = (ac, o) =>
  memo(CLS, ac, [Math.round(o.W / 250), Math.round(o.dIsa || 0), o.di || 0, o.to].join('|'), () =>
    P.climbSchedule(ac, o)
  );
function takeoffLeg(ac, W, o, elev, top) {
  const key = [
    o.to.power,
    o.to.cas,
    o.to.mach,
    Math.round(W / 250),
    Math.round(o.dIsa || 0),
    o.di || 0,
    elev,
    top,
  ].join('|');
  return memo(TOL, ac, key, () => takeoffLeg0(ac, Math.round(W / 250) * 250, o, elev, top));
}
function takeoffLeg0(ac, W, o, elev, top) {
  const mode = o.to.power == 'mil' || ac.hasAb === false ? 'mil' : 'ab',
    cl = o.to.cas ? o.to : climbScheduleOf(ac, { W, dIsa: o.dIsa || 0, di: o.di || 0, to: Math.max(top, elev + 1000) }),
    cas = (cl && cl.cas) || 350,
    mach = (cl && cl.mach) || 0.85,
    a = accelBurn(ac, W, o, elev, mode, cas),
    c =
      top > elev + 500
        ? P.climb(ac, { W: W - a.fuel, dIsa: o.dIsa || 0, di: o.di || 0, from: elev, to: top }, cas, mach)
        : null;
  return {
    mode,
    cas,
    accel: a,
    climb: c,
    fuel: a.fuel + (c ? c.fuel : 0),
    nm: a.nm + (c ? c.nm : 0),
    sec: a.sec + (c ? c.minutes * 60 : 0),
  };
}

// fuel (lb) burned in a leg: from altitude a0 to a1 (ft) over distNm in tSec; level flight power plus the climb, idle when the thrust needed is lower
function legBurn(ac, W, o, a0, a1, distNm, tSec, hw) {
  if (!(tSec > 0)) return { burn: 0, mach: 0, ab: false };
  // a campaign plan can leave hours between two close steerpoints (the flight waits on the ground or the time is set for the target): that slack is not flown.
  // A leg that would need less than MINGS knots is flown at MINGS; the explicit dwell (arrival -> departure) is counted apart.
  // A slow aircraft (maximum speed of its file under 600 kt: A-10, propellers, transports, drones) is not pushed to 300 kt: its floor is its long-range
  // cruise at the altitude of the leg, when that is slower (1.4.0-beta.85). The fast jets keep 300 kt.
  const gs0 = distNm / (tSec / 3600);
  if (gs0 < MINGS && distNm > 0) {
    let floor = MINGS;
    if (ac.af.maxKt < SLOW_KT) {
      const cr = bestRange(ac, W, Math.max(1000, Math.round((a0 + a1) / 2 / 1000) * 1000), o);
      if (cr && cr.kt > 0) floor = Math.min(MINGS, cr.kt);
    }
    if (gs0 < floor) tSec = (distNm / floor) * 3600;
  }
  const gs = distNm / (tSec / 3600),
    hm = (a0 + a1) / 2,
    A = P.atmos(hm, o.dIsa || 0),
    M0 = Math.min(2.2, Math.max(0.3, (gs + (hw || 0)) / A.a)), // airspeed = ground speed + headwind
    // the plan can ask a speed that the aircraft cannot hold (a slow leg with a strong tailwind): the pilot flies the best endurance (S-turns, a wider
    // route) and arrives on time. So the burn is the one of that Mach for the time of the leg; the times and the distances stay those of BMS (user,
    // 1.5.0-beta.34)
    en = P.cas(M0, A) > ENDUR_KCAS ? null : bestEndur(ac, W, hm, o),
    slow = !!en && M0 < en.M,
    M = slow ? en.M : M0;
  const pt = P.point(ac, { W, alt: hm, M, dIsa: o.dIsa || 0, di: o.di || 0 });
  // no speed at which it flies level there (too heavy, too high): the full power for the time of the leg, never 0
  if (pt.stall) return { burn: (P.engine(ac, hm, M, 'ab').ff * tSec) / 3600, mach: M, ab: true, stall: true };
  const climb = slow ? (a1 - a0) / (pt.V * tSec) : distNm > 0 ? (a1 - a0) / (distNm * 6076.12) : 0,
    treq = pt.D + W * Math.max(-0.3, Math.min(0.5, climb));
  const pw = P.powerFor(ac, hm, M, treq) || { mode: 'ab', ...P.engine(ac, hm, M, 'ab') },
    ff = pw.ff;
  return { burn: (ff * tSec) / 3600, mach: M, ab: pw.mode == 'ab' && !P.powerFor(ac, hm, M, treq) };
}
// the IMC part of the Bingo: o.imc.hold minutes of holding (10,000 ft above the field, Mach .5, at the landing weight: empty + stores + reserve + the alternate fuel)
// and o.imc.alt lb for an alternate (a fixed amount: the alternate airfield itself is not chosen). null when the landing field is not in IMC.
export const IMC_HOLD_FT = 10000,
  IMC_HOLD_M = 0.5;
export function imcExtra(ac, o, fieldFt) {
  const m = o && o.imc;
  if (!m) return null;
  const hold = Math.max(0, +m.hold || 0),
    alt = Math.max(0, +m.alt || 0),
    W = (o.empty || 0) + (o.stores || 0) + (o.reserve || 0) + alt;
  const holdLb = hold > 0 ? Math.round(dwellBurn(ac, W, o, (fieldFt || 0) + IMC_HOLD_FT, IMC_HOLD_M, hold * 60)) : 0;
  return { hold, holdLb, alt, total: holdLb + alt, code: m.code || '', field: m.field || '' };
}
// holding / orbiting: at the speed of the leg that brought the aircraft there, but not faster than Mach .85 nor slower than Mach .5
function dwellBurn(ac, W, o, alt, mach, tSec) {
  if (!(tSec > 0)) return 0;
  const M = Math.min(0.85, Math.max(0.5, mach || 0.6)),
    pt = P.point(ac, { W, alt, M, dIsa: o.dIsa || 0, di: o.di || 0 });
  if (pt.stall) {
    // too slow to fly there: the best endurance
    const en = bestEndur(ac, W, alt, o);
    return ((en ? en.ff : P.engine(ac, alt, M, 'ab').ff) * tSec) / 3600;
  }
  const pw = P.powerFor(ac, alt, M, pt.D) || P.engine(ac, alt, M, 'ab');
  return (pw.ff * tSec) / 3600;
}

// The Bingo: the fuel at the bingo point (rows[bi]) to fly the return route of the plan and land with the reserve. AFMAN 11-2F-16 V3 §3.33.2: Bingo "allows the
// aircraft to return to the base of intended landing or alternate ... using preplanned recovery parameters". So the route is the plan (bi -> landing), but each leg
// is flown at the best-range Mach (airperf cruiseCurve .range) at the mean altitude of the leg, with the wind of the leg, not at the speed of the plan times
// (a plan can ask Mach .9 on the way home). No climb / idle-descent profile: the extra fuel is a safety margin (user decision, beta.54). No holding on the way back.
// A leg with no best-range point (no data) keeps the burn of the plan. legs: [{i, nm, M, kt, gs, burn}]
const CC = new WeakMap(); // cruiseCurve cache per aircraft: the curve depends on the weight (500 lb steps), the altitude, the drag and the temperature
const bestRange = (ac, W, alt, o) => curveOf(ac, W, alt, o).range,
  // the best endurance changes little with the weight, the altitude and the temperature: wide steps, so that a plan asks for few curves
  near = (v, s) => Math.round(v / s) * s,
  bestEndur = (ac, W, alt, o) =>
    curveOf(ac, near(W, 2000), Math.max(2000, near(alt, 4000)), { ...o, dIsa: near(o.dIsa || 0, 10) }).endur;
function curveOf(ac, W, alt, o) {
  let m = CC.get(ac);
  if (!m) CC.set(ac, (m = new Map()));
  const w = Math.round(W / 500) * 500,
    k = w + '|' + alt + '|' + (o.di || 0) + '|' + (o.dIsa || 0);
  if (!m.has(k)) m.set(k, P.cruiseCurve(ac, { W: w, alt, dIsa: o.dIsa || 0, di: o.di || 0 }));
  return m.get(k);
}
function bingoBack(ac, base, reserve, o, rows, bi, n) {
  let fuel = reserve;
  const legs = [];
  for (let k = n - 1; k > bi; k--) {
    const r = rows[k],
      alt = Math.max(1000, Math.round((rows[k - 1].alt + r.alt) / 2 / 1000) * 1000);
    let b = r.burn,
      cr = null;
    for (let p = 0; p < 3; p++) {
      // the weight depends on the fuel: a few passes
      cr = bestRange(ac, base + fuel + b / 2, alt, r.isa != null ? { ...o, dIsa: Math.round(r.isa) } : o);
      if (!cr) break;
      const gs = Math.max(60, cr.kt - (r.hw || 0));
      b = (r.nm / gs) * cr.ff;
    }
    if (!cr) b = r.burn;
    legs.unshift({
      i: k,
      nm: r.nm,
      M: cr ? cr.M : r.mach,
      kt: cr ? cr.kt : 0,
      gs: cr ? Math.max(60, cr.kt - (r.hw || 0)) : 0,
      burn: b,
    });
    fuel += b;
  }
  return { fuel, legs };
}
// the Joker: the Bingo and the margin of the pilot (Performance page, 1000 lb when none), up to the next 100 lb. The same wherever the Bingo comes from (the plan, the DTC)
export const jokerFor = (bingo, margin) => Math.ceil((+bingo + (margin == null ? 1000 : +margin)) / 100 - 1e-9) * 100;
export function fuelPlan(ac, wps0, o) {
  const end = wps0.findIndex((p, i) => i > 0 && p.act == 7),
    wps = end > 0 ? wps0.slice(0, end + 1) : wps0; // the plan ends at the first landing; what follows (alternate) is not counted
  const n = wps.length,
    empty = o.empty != null ? o.empty : ac.af.emptyLb,
    base = empty + (o.stores || 0),
    reserve = o.reserve == null ? 1500 : o.reserve,
    tanker = o.tanker == null ? 1000 : o.tanker;
  const alt = i => wps[i].z * 10,
    dist = i => Math.hypot(wps[i].x - wps[i - 1].x, wps[i].y - wps[i - 1].y) * NM_KM;
  const leg = [],
    dwell = [],
    totalNm = wps.slice(1).reduce((s, _, k) => s + dist(k + 1), 0),
    subStep = Math.max(SUB_NM, totalNm / MAX_SUB);
  // times: from the departure of the previous point (or its arrival) to the arrival; the dwell is arrival -> departure
  for (let i = 0; i < n; i++) {
    const p = wps[i],
      q = i ? wps[i - 1] : null;
    let t = 0;
    if (q && p.arr && (q.dep || q.arr)) t = (p.arr - (q.dep || q.arr)) / 1000;
    if (q && !(t > 0)) t = (dist(i) / 420) * 3600; // no time in the plan: 420 kt
    leg[i] = q ? { nm: dist(i), t, hw: 0, wind: null, sub: null } : null;
    if (q && o.wx) {
      const dx = p.x - q.x,
        dy = p.y - q.y,
        brg = Math.atan2(dx, dy),
        t0 = q.dep || q.arr,
        m = Math.max(1, Math.ceil(dist(i) / subStep)),
        sub = [];
      for (let k = 0; k < m; k++) {
        const u = (k + 0.5) / m,
          a = alt(i - 1) + (alt(i) - alt(i - 1)) * u,
          w = o.wx(q.x + dx * u, q.y + dy * u, t0 ? t0 + t * u * 1000 : p.arr || null, a),
          hw = w && w.spd >= 0 ? w.spd * Math.cos((w.hdg * Math.PI) / 180 - brg) : 0;
        sub.push({ u0: k / m, u1: (k + 1) / m, hw, isa: w && w.isa != null ? w.isa : null, w });
      }
      const mid = sub[Math.floor(m / 2)],
        isas = sub.filter(z => z.isa != null);
      // a level leg: the parts in the same weather (same cell, same hour) are one part (the burn is the same; about 4 parts of 2 NM in a cell)
      const merged = [];
      sub.forEach(z => {
        const q = merged[merged.length - 1];
        if (q && alt(i - 1) == alt(i) && Math.abs(q.hw - z.hw) < 0.05 && q.isa === z.isa) q.u1 = z.u1;
        else merged.push({ ...z });
      });
      leg[i].sub = merged;
      leg[i].hw = sub.reduce((s, z) => s + z.hw, 0) / m;
      leg[i].wind = mid.w && mid.w.spd >= 0 ? mid.w : null;
      leg[i].isa = isas.length ? isas.reduce((s, z) => s + z.isa, 0) / isas.length : null;
    } else if (q && o.wind) {
      const dx = p.x - q.x,
        dy = p.y - q.y,
        t0 = q.dep || q.arr,
        tm = t0 ? t0 + (t > 0 ? t : 0) * 500 : p.arr || null,
        w = dx || dy ? o.wind((p.x + q.x) / 2, (p.y + q.y) / 2, tm, (alt(i - 1) + alt(i)) / 2) : null;
      if (w && w.spd >= 0) {
        leg[i].wind = w;
        leg[i].hw = w.spd * Math.cos((w.hdg * Math.PI) / 180 - Math.atan2(dx, dy));
      }
    }
    dwell[i] = p.dep && p.arr && p.dep > p.arr && i && i < n - 1 ? (p.dep - p.arr) / 1000 : 0;
  }
  // the burn of leg i at weight W (lb at the start of the leg): the take-off part on the first leg, then the parts with their wind and temperature
  const toOn = !!(o.to && wps[0] && wps[0].act == 1 && n > 1);
  let toInfo = null;
  const burnOf = (i, W) => {
    const L = leg[i],
      a0 = alt(i - 1),
      a1 = alt(i);
    let fuel = 0,
      nm = L.nm,
      t = L.t,
      from = a0,
      mach = 0,
      ab = false;
    if (i == 1 && toOn) {
      const T = takeoffLeg(ac, W, { ...o, dIsa: L.isa != null ? L.isa : o.dIsa }, a0, Math.max(a0, a1));
      toInfo = T;
      fuel += T.fuel;
      nm = Math.max(0, L.nm - T.nm);
      t = Math.max(0, L.t - T.sec);
      from = Math.max(a0, a1);
      if (!(nm > 0.05)) return { burn: fuel, mach: 0.6, ab: false };
    }
    const k = L.nm > 0 ? nm / L.nm : 0,
      parts = L.sub || [{ u0: 0, u1: 1, hw: L.hw, isa: null }];
    parts.forEach(z => {
      const f = z.u1 - z.u0,
        r = legBurn(
          ac,
          W - fuel,
          z.isa != null ? { ...o, dIsa: z.isa } : o,
          from + (a1 - from) * z.u0,
          from + (a1 - from) * z.u1,
          L.nm * f * k,
          t * f,
          z.hw
        );
      fuel += r.burn;
      mach += r.mach * f;
      ab = ab || r.ab;
    });
    return { burn: fuel, mach, ab };
  };
  const arrive = new Array(n).fill(0),
    mach = new Array(n).fill(0.7),
    burnLeg = new Array(n).fill(0),
    burnDw = new Array(n).fill(0),
    flags = [];
  arrive[n - 1] = reserve;
  for (let i = n - 1; i >= 1; i--) {
    let b = 0,
      m = 0.7,
      dw = 0,
      ab = false;
    const guess = arrive[i];
    for (let k = 0; k < 3; k++) {
      // the weight depends on the fuel: a few passes
      const r = burnOf(i, base + guess + b);
      b = r.burn;
      m = r.mach;
      ab = r.ab;
      dw = dwellBurn(ac, base + guess + b, o, alt(i - 1), m, dwell[i - 1]);
      if (k == 1) break; // two passes: the weight of the second is within a few lb
    }
    burnLeg[i] = b;
    mach[i] = m;
    burnDw[i - 1] = dw;
    if (ab) flags.push(i);
    arrive[i - 1] = wps[i - 1].act == 4 && i - 1 > 0 ? tanker : arrive[i] + b + dw; // at the tanker the fuel is taken as `tanker` lb on arrival
  }
  // the fuel on board, worked forward from the take-off fuel (the parking fuel minus the taxi); at the tanker the onload is added after the arrival
  const board = new Array(n).fill(null);
  if (o.loaded != null && o.loaded > 0) {
    board[0] = o.loaded - (o.taxi || 0);
    let cur = board[0];
    for (let i = 1; i < n; i++) {
      let b = burnLeg[i],
        dw = 0;
      // the weight at the start of the leg is known: one pass
      dw = dwellBurn(ac, base + cur, o, alt(i - 1), mach[i], dwell[i - 1]);
      b = burnOf(i, base + cur - dw).burn;
      cur -= dw + b;
      board[i] = cur;
      if (wps[i].act == 4 && i < n - 1) cur += Math.max(0, o.onload != null ? +o.onload : o.loaded - cur);
    }
  }
  const rows = wps.map((p, i) => ({
    i,
    act: p.act,
    alt: alt(i),
    nm: leg[i] ? leg[i].nm : 0,
    t: leg[i] ? leg[i].t : 0,
    mach: mach[i],
    burn: burnLeg[i],
    dwell: dwell[i],
    dwLb: burnDw[i],
    min: up100(arrive[i]),
    minExact: arrive[i],
    board: board[i] == null ? null : down100(Math.max(0, board[i])),
    boardExact: board[i],
    tanker: wps[i].act == 4 && i > 0,
    hw: leg[i] ? leg[i].hw : 0,
    isa: leg[i] && leg[i].isa != null ? leg[i].isa : null,
    wind: leg[i] ? leg[i].wind : null,
  }));
  // bingo point: the steerpoint after the last activity; without an activity, the one before the landing
  let last = -1;
  wps.forEach((p, i) => {
    if (!BASIC.includes(p.act)) last = i;
  });
  const bi = last >= 0 ? Math.min(n - 1, last + 1) : Math.max(1, n - 2);
  const back = bingoBack(ac, base, reserve, o, rows, bi, n);
  // the landing field in IMC (o.imc = {hold: minutes, alt: lb}): the Bingo also carries a holding at the field and a fixed amount for an alternate
  const imc = imcExtra(ac, o, wps[n - 1] ? wps[n - 1].z * 10 : 0),
    bingo = up100(back.fuel + (imc ? imc.total : 0)),
    joker = jokerFor(bingo, o.jokerMargin);
  const toFuel = rows[0].min;
  wps0.slice(n).forEach((p, k) =>
    rows.push({
      i: n + k,
      act: p.act,
      alt: p.z * 10,
      nm: 0,
      t: 0,
      mach: 0,
      burn: 0,
      dwell: 0,
      min: null,
      minExact: null,
      board: null,
      boardExact: null,
      tanker: false,
    })
  );
  return {
    rows,
    toFuel,
    bingo,
    bingoIdx: bi,
    bingoLegs: back.legs,
    imc,
    joker,
    reserve,
    flags,
    takeoff: toInfo,
    short: o.loaded != null && toFuel > o.loaded ? toFuel - o.loaded : 0,
  };
}
// Joker / Bingo to the tanker (TANK J/B of the MDC): the fuel at which to go to the tanker. A flight with a Refuel steerpoint in its plan: the Min.Fuel of the
// steerpoint before it (the plan arrives there with `arrive` lb). Otherwise: the fuel to fly from the last activity to the tanker track (track = [x, y], km of the
// campaign) at the mean burn per NM of the plan (the take-off leg left out), plus `arrive`. Joker = Bingo + the margin of the pilot. null when there is nothing to go on
export function tankerJB(plan, wps, track, margin, arrive = 1000) {
  if (!plan || !wps) return null;
  const k = wps.findIndex((p, i) => i > 0 && p.act == 4);
  let b = null;
  if (k > 0 && plan.rows[k - 1] && plan.rows[k - 1].min != null) b = plan.rows[k - 1].min;
  else if (track) {
    let last = -1;
    wps.forEach((p, i) => {
      if (!BASIC.includes(p.act)) last = i;
    });
    const R = plan.rows.filter(r => r.i > 1 && r.nm > 0 && r.burn > 0 && r.min != null),
      nm = R.reduce((s, r) => s + r.nm, 0),
      lb = R.reduce((s, r) => s + r.burn, 0);
    if (last < 0 || !(nm > 0)) return null;
    const d = Math.hypot(track[0] - wps[last].x, track[1] - wps[last].y) * NM_KM;
    b = up100(arrive + (d * lb) / nm);
  }
  return b == null ? null : { bingo: b, joker: jokerFor(b, margin) };
}
// the altitude to climb to: the highest steerpoint altitude from the first one to the first activity, at least 15 000 ft (a low-level flight still gets a climb speed)
export function climbAltitude(wps) {
  let h = 0;
  for (let i = 1; i < wps.length; i++) {
    h = Math.max(h, wps[i].z * 10);
    if (!BASIC.includes(wps[i].act)) break;
  }
  return Math.min(45000, Math.max(15000, Math.round(h / 1000) * 1000));
}
