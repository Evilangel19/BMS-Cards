// @ts-check
// Air-to-air refuelling (Performance > AAR, core/aarpage.js): the tanker, its track, where it is at a time, the rendezvous of the flight with it, the fuel
// to take and the procedure. Pure maths, no DOM. Units: km of the theater (x east, y north), times in ms, speeds in kt, altitudes in ft.
// BMS 4.38 (TANKER_RULES, rules/tankers.js): near the player the tanker flies an oval at the first track steerpoint (the anchor) until a receiver calls it
// (10 NM at most), then the whole track between the two steerpoints, lower and at its refuelling speed. Its legs are parallel, one turn diameter apart and
// turned by about 8° from the line of the two steerpoints, because it flies at a steerpoint from the far side of the turn. It does not turn to meet the
// receiver: the receiver joins it. The wind moves the receiver, not the tanker; it goes to zero
// for the receiver too inside about 1 NM: no correction there.
// The side of its turns: the shortest way to the other steerpoint. It comes along the track, so the two ways are nearly the same: left in the recordings, a
// choice of the pilot on the page. The time at which it passes the anchor is not known: the distance of the TACAN is the reference, the times are a plan.
// A-A TACAN: the KC-10 gives distance and bearing, the KC-135 and the KC-130H the distance only. Drogue (probe): KC-135, KC/DC-10, KC-130H, C-160R NG,
// IL-78M (since BMS 4.36); boom: KC-135 and KC/DC-10.
import { timed, posAt } from './sead.js';
import { atmos, machFromCas } from './airperf.js';

export const KM_NM = 1.852;
const FT_NM = 6076.12,
  KT_FTS = 1.68781;
export const TANKER_KCAS = 310, // the tanker while it refuels when its type is not known: 310 kt measured in BMS 4.38.2 behind a KC-135
  // (F-16, the HUD); the Training Manual says about 300-305 kt. Each type: tankerPerf (rules/tankers.js)
  TURN_BANK = 30, // the receiver in the head-on turn
  OVERTAKE = 100, // kt of overtake beyond 2 NM, then 10 kt per 1,000 ft
  JOIN_BELOW = 1000, // ft below the tanker to join
  RATE = 1000, // lb a minute: the flow of fuel when the tanker type is not known, an estimate (each type: tankerPerf, rules/tankers.js)
  CYCLE_MIN = 1; // minutes between two receivers: disconnect, the next from the observation position to contact (an estimate)

import { tankerPerf, refuelPerf, TANKER_RULES as TR } from '../rules/tankers.js';
export { PROBE, methodOf, tankerKind, serves, tankerPerf } from '../rules/tankers.js';

const CUE_SEC = 30; // s: the largest DME is the sign to leave the ARIP when it comes this near to the best moment (an estimate)
// ---- the track
export const hm = t => {
  const m = Math.round((t || 0) / 60000); // to the nearest minute: 05:09:50 is 05:10
  return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};
const DEG = 180 / Math.PI;
const brg = (dx, dy) => ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
/** the true airspeed (kt) of a calibrated airspeed at an altitude (ISA) */
export const tasOf = (kcas, altFt) => {
  const A = atmos(altFt);
  return machFromCas(kcas, A) * A.a;
};
/** the turn radius (NM) at a TAS and a bank */
export const turnNm = (tas, bank = TURN_BANK) =>
  (tas * KT_FTS) ** 2 / (32.174 * Math.tan((bank * Math.PI) / 180)) / FT_NM;
/**
 * The track of a tanker from its route (the campaign waypoints): the two track steerpoints, the time on station, the altitude, the speeds and the legs it
 * flies. null without two track steerpoints. side: -1 it turns left, 1 right. ac, rx: the receiver and the values of its file (refuelPerf).
 * alt / tas: with no receiver; ref: {alt, kcas, tas} after the call; out: the true course of its leg away from the anchor; full: that leg on the whole
 * track, hold: on the oval (NM); r: its turn radius; per / ovalPer: the time around (ms); at(al, ac): the point al NM along the leg and ac NM from the
 * inbound leg to the outbound one (2 r: on the outbound one).
 */
export function trackOf(wps, type, side = -1, ac = '', rx = null) {
  const K = tankerPerf(type),
    C = refuelPerf(type, ac, rx),
    w = timed(wps || []),
    g = w.filter(p => p.act == 24);
  if (g.length < 2) return null;
  const a = { x: g[0].x, y: g[0].y },
    b = { x: g[1].x, y: g[1].y },
    alt = Math.round((g[0].z || 0) * 10) || 22000,
    tas = K.idle,
    leg = Math.hypot(b.x - a.x, b.y - a.y) / KM_NM;
  if (!(leg > 1)) return null;
  const r = turnNm(tas, TR.bank),
    last = g[g.length - 1],
    refAlt = Math.min(alt, C.alt),
    hdg = brg(b.x - a.x, b.y - a.y),
    // from the far side of the turn at the anchor the leg aims at the second steerpoint
    del = Math.asin(Math.min(0.9, (2 * r) / leg)),
    out = (hdg + side * del * DEG + 360) % 360,
    u = out / DEG,
    U = { x: Math.sin(u), y: Math.cos(u) },
    N = { x: -side * Math.cos(u), y: side * Math.sin(u) }, // from the inbound leg to the outbound one: right of the course for left turns
    full = leg * Math.cos(del) + TR.over,
    hold = Math.min(full, (tas * TR.legS) / 3600);
  return {
    w,
    a,
    b,
    t0: g[0].arr,
    t1: last.dep > last.arr ? last.dep : last.arr,
    alt,
    tas,
    kcas: C.kcas,
    ref: { alt: refAlt, kcas: C.kcas, tas: tasOf(C.kcas, refAlt), est: C.est },
    rate: K.rate, // lb a minute to the receiver
    est: K.est,
    leg,
    r,
    side,
    hdg,
    out,
    full,
    hold,
    U,
    per: ((2 * full + 2 * Math.PI * r) / tas) * 3600000,
    ovalPer: ((2 * hold + 2 * Math.PI * r) / tas) * 3600000,
    at: (al, ac) => ({
      x: a.x + (U.x * (al - TR.over) + N.x * ac) * KM_NM,
      y: a.y + (U.y * (al - TR.over) + N.y * ac) * KM_NM,
    }),
  };
}
/** a point s NM after the start of the turn at the anchor, on the whole track or on the oval (L: the length of the legs): {x, y, hdg} */
export function onTrack(T, s, L = T.full) {
  const r = T.r,
    half = Math.PI * r,
    P = 2 * L + 2 * half;
  s = ((s % P) + P) % P;
  const back = (T.out + 180) % 360,
    turn = (al, dir, f, h0) => ({
      ...T.at(al + dir * r * Math.sin(f), r + dir * r * Math.cos(f)),
      hdg: (h0 + T.side * f * DEG + 360) % 360,
    });
  if (s < half) return turn(0, -1, s / r, back);
  s -= half;
  if (s < L) return { ...T.at(s, 2 * r), hdg: T.out };
  s -= L;
  if (s < half) return turn(L, 1, s / r, T.out);
  return { ...T.at(L - (s - half), 0), hdg: back };
}
/** the whole track (or the oval with L = T.hold) as a closed line of points */
export const racetrack = (T, L = T.full, n = 96) =>
  Array.from({ length: n }, (_, i) => onTrack(T, (i / n) * (2 * L + 2 * Math.PI * T.r), L)).map(p => ({
    x: p.x,
    y: p.y,
  }));
/** where the tanker is at a time: on its track while on station (an estimate: far from the player it goes to and fro at times that the plan does not
 * give), else on its route ({x, y, hdg}); null when it does not fly then */
export function tankerAt(T, t) {
  if (t >= T.t0 && t <= T.t1) return onTrack(T, ((t - T.t0) / 3600000) * T.tas);
  const p = posAt(T.w, t);
  return p ? { x: p.x, y: p.y, hdg: p.hdg } : null;
}

// ---- the join
/** seconds to close from a gap (NM) behind the tanker to the pre-contact: 100 kt of overtake (over: less for a slow
 * receiver), from 10,000 ft 10 kt per 1,000 ft, 10 kt inside 1,000 ft */
export function closeSec(gapNm, over = OVERTAKE) {
  const g = Math.max(0, gapNm) * FT_NM,
    far = over * 100, // ft: from here 10 kt per 1,000 ft
    a = g > far ? (g - far) / (over * KT_FTS) : 0,
    g2 = Math.min(g, far),
    b = g2 > 1000 ? Math.log(g2 / 1000) / (0.01 * KT_FTS) : 0,
    c = (Math.min(g, 1000) - 50) / (10 * KT_FTS);
  return a + b + Math.max(0, c);
}
/** the gap (NM) the tanker is ahead when the receiver crosses the ARIP, the ARIP d NM (along the track) before the ARCP: the receiver flies the d NM
 * while the tanker flies on and the gap closes, so d = gap + the way of the tanker during the closure */
export function gapFor(d, tas, over = OVERTAKE) {
  let a = 0,
    b = Math.max(0, d);
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2;
    if (m + (tas * closeSec(m, over)) / 3600 < d) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
// RV Head-on (BMS Training Manual 4.38): 30° of bank and 8-9 NM of lateral offset from the leg of the tanker. That offset is the diameter of a turn at
// 400-424 KTAS (in KCAS at the altitude of a tanker it would be 10.8 NM or more), so this speed is TAS (user, 1.5.0-beta.34)
export const HEAD_KT = 400,
  HEAD_TRAIL = 2.5, // NM behind the tanker at the roll-out
  START_NM = 2, // the head-on turn starts this far after the tanker rolls out on its leg: the whole turn beside a straight leg
  PUSH_KT = 420, // kt GS to the ARIP (the speed of the fuel plan without times)
  SLOW_KT = 350; // below this GS the flight does not slow down more: it flies PUSH_KT and holds at the ARIP (an estimate)
/** the speeds of the receiver for the rendezvous: {tas, push, slow (kt: HEAD_KT, PUSH_KT, SLOW_KT or less), over (kt of overtake), limited, cannot}. top:
 * its fastest level flight at military power at the altitude of the join with its load (airperf topMil; null: not known, the speeds of a fast jet); ref:
 * the KTAS of the tanker after the call. User Manual 10.7.1: with loaded receivers consider their top speed at MIL at the refuelling altitude.
 * All the fast jets of BMS 4.38.2 go over 420 KTAS with a heavy load; an A-10 340-377. 95 %: a margin to hold the speed (an estimate). */
export function rvSpeeds(top, ref) {
  const v = top > 0 ? Math.floor((0.95 * top) / 5) * 5 : Infinity,
    limited = v < HEAD_KT,
    push = limited ? v : PUSH_KT,
    gain = top > 0 ? top - ref : OVERTAKE;
  return {
    tas: Math.min(HEAD_KT, v),
    push,
    slow: limited ? Math.round((push * SLOW_KT) / PUSH_KT) : SLOW_KT,
    over: Math.max(MIN_OVER, Math.min(OVERTAKE, Math.floor(gain / 5) * 5)),
    limited,
    cannot: gain < MIN_OVER,
  };
}
const MIN_OVER = 20; // kt: with less the receiver does not reach the tanker in a leg (an estimate)
/** the heading and the ground speed to fly a true track at a TAS with a wind {from, kt} */
export function windFix(trk, tas, wind) {
  const W = wind && wind.kt ? wind : { from: 0, kt: 0 },
    d = (W.from - trk) / DEG,
    c = Math.max(-0.9, Math.min(0.9, (W.kt * Math.sin(d)) / tas));
  return { hdg: (trk + Math.asin(c) * DEG + 360) % 360, gs: tas * Math.sqrt(1 - c * c) - W.kt * Math.cos(d) };
}
/** the head-on turn of the receiver (v: its KTAS, TURN_BANK) from the reciprocal of the leg of the tanker to its leg, with the wind: {sec, h0, h1, path: [{al,
 * ri}] (NM along the leg and to its right)}; sd: 1 left, -1 right */
export function headTurn(out, sd, wind, v = HEAD_KT) {
  const back = (out + 180) % 360,
    h0 = windFix(back, v, wind).hdg,
    h1 = windFix(out, v, wind).hdg,
    rate = ((32.174 * Math.tan(TURN_BANK / DEG)) / (v * KT_FTS)) * DEG, // deg a second
    sec = ((sd * (h0 - h1) + 720) % 360) / rate,
    W = wind && wind.kt ? wind : { from: 0, kt: 0 },
    wa = W.kt * Math.cos((W.from + 180 - out) / DEG),
    wr = W.kt * Math.sin((W.from + 180 - out) / DEG),
    n = 120,
    path = [{ al: 0, ri: 0 }];
  let al = 0,
    ri = 0;
  for (let i = 0; i < n; i++) {
    const h = (h0 - sd * rate * ((i + 0.5) / n) * sec - out) / DEG;
    al += ((v * Math.cos(h) + wa) * sec) / n / 3600;
    ri += ((v * Math.sin(h) + wr) * sec) / n / 3600;
    path.push({ al, ri });
  }
  return { sec, h0, h1, path };
}
/**
 * The rendezvous (ATP-56 names). o: {T (trackOf), mode: 'golf' | 'echo' | 'head', dist (NM: from the ARIP to the ARCP, to the leg of the tanker or to the
 * turn), turn (head-on: 'L' | 'R'), plan (the ARCT), from {x, y, t}: the steerpoint before it (its departure), wind {from (true), kt} at the join, v: the speeds of the receiver (rvSpeeds)}.
 * The ARIP is where the rendezvous starts, the ARCP where the receiver reaches the tanker (observation / astern) at the ARCT.
 * RV GOLF (en route): the ARCP where the plan puts the tanker at the ARCT; the ARIP dist NM back on the path of the tanker.
 * RV ECHO (anchor): the receiver comes along the leg of the tanker from behind the anchor and is HEAD_TRAIL behind it as it rolls out of its turn, then
 *   closes. The ARIP dist NM before that leg.
 * RV HEAD-ON: the receiver flies the reciprocal of the leg, offset by its turn with the wind; it turns behind the tanker and rolls out HEAD_TRAIL in
 *   trail, then closes. The ARIP dist NM before the turn.
 * arr: at the ARIP, tip: leaves it (hold: the ms between them); cue: the tanker from the ARIP at tip {nm, closing, max: its largest distance} (the oval; null: RV GOLF).
 * @returns {{mode: string, arct: number, tip: number, arr: number, hold: number, arcp: {x: number, y: number}, arip: {x: number, y: number}, anchor: {x:
 *   number, y: number}, gap: number, close: number, gs: number | null, turn: any, cue: {nm: number, closing: boolean, max: boolean} | null, warn: [string, boolean][]} | null}
 */
export function rendezvous(o) {
  const T = o.T,
    V = o.v || rvSpeeds(null, T.ref.tas),
    warn = [],
    arct = o.plan,
    leg = (al, ri) => {
      // al NM along the leg of the tanker away from the anchor, ri NM to its right
      const p = T.at(al, 2 * T.r);
      return { x: p.x + T.U.y * ri * KM_NM, y: p.y - T.U.x * ri * KM_NM };
    };
  let tip,
    arcp,
    arip,
    gap = 0,
    close = 0,
    turn = null,
    cue = null;
  if (o.mode == 'golf') {
    // behind the tanker, which slows down after the call for a slow receiver
    gap = gapFor(o.dist, Math.min(T.tas, T.ref.tas), V.over);
    close = closeSec(gap, V.over) * 1000;
    arcp = tankerAt(T, arct);
    arip = tankerAt(T, arct - (o.dist / T.tas) * 3600000);
    tip = arct - close;
  } else {
    gap = HEAD_TRAIL;
    close = closeSec(HEAD_TRAIL, V.over) * 1000;
    const tRoll = arct - close; // behind the tanker, on its leg
    let al, // the receiver then, along the leg
      s; // the tanker at tip, NM after its roll-out on the leg
    if (o.mode == 'head') {
      const sd = o.turn == 'R' ? -1 : 1, // a left turn: the receiver to the left of the leg (seen from the tanker)
        M = headTurn(T.out, sd, o.wind, V.tas),
        end = M.path[M.path.length - 1],
        off = -end.ri,
        // the way of the tanker during the turn when it starts sep NM from the receiver: it gains or loses 1 kt a second from the call
        way = sep => {
          const dt = M.sec / (M.path.length - 1);
          let d = 0,
            v = T.tas,
            called = false;
          for (const q of M.path.slice(1)) {
            d += (v * dt) / 3600;
            called = called || Math.hypot(sep + q.al - d, off + q.ri) < TR.callNm;
            if (called) v = v < T.ref.tas ? Math.min(T.ref.tas, v + dt) : Math.max(T.ref.tas, v - dt);
          }
          return d;
        };
      let sep = 10;
      for (let i = 0; i < 20; i++) sep = way(sep) - end.al - HEAD_TRAIL;
      const x = START_NM + sep,
        gs = windFix((T.out + 180) % 360, V.tas, o.wind).gs,
        tStart = tRoll - M.sec * 1000,
        range = Math.hypot(sep, off),
        b = (Math.atan2(-off, -sep) * DEG + T.out - M.h0 + 720) % 360; // the tanker off the nose
      al = x + end.al;
      arip = leg(x + o.dist, off);
      tip = tStart - (o.dist / gs) * 3600000;
      s = START_NM - ((tStart - tip) / 3600000) * T.tas;
      turn = {
        p: leg(x, off),
        roll: leg(al, 0),
        t: tStart,
        sec: M.sec,
        off: Math.abs(off),
        sd,
        range,
        clock: Math.round(b / 30) % 12 || 12,
        h0: M.h0,
        h1: M.h1,
        arc: M.path.filter((_, i) => i % 5 == 0).map(q => leg(x + q.al, off + q.ri)),
      };
    } else {
      al = 0;
      arip = leg(-o.dist, 0);
      tip = tRoll - (o.dist / windFix(T.out, V.tas, o.wind).gs) * 3600000;
      s = HEAD_TRAIL - ((tRoll - tip) / 3600000) * T.tas;
    }
    const to = al + HEAD_TRAIL + (T.ref.tas * close) / 3600000;
    arcp = leg(Math.min(T.full, to), 0);
    if (to > T.full) warn.push(['The join does not fit in one leg of the tanker: it turns before you reach it.', true]);
    const c = d => {
      const p = onTrack(T, Math.PI * T.r + s + d, T.hold);
      return Math.hypot(p.x - arip.x, p.y - arip.y) / KM_NM;
    };
    // the largest distance of the tanker from the ARIP, when it comes within CUE_SEC of that moment: the pilot sees the DME stop, a clearer sign than a
    // number (measured: 27.5 NM, 9 s after the best moment)
    let top = 0;
    const lim = (T.tas * CUE_SEC) / 3600;
    for (let d = -2 * lim; d <= 2 * lim; d += lim / 30) if (c(d) > c(top)) top = d;
    const max = Math.abs(top) <= lim;
    cue = { nm: c(max ? top : 0), closing: c(0.5) < c(0), max };
  }
  if (!arcp || !arip) return null;
  if (V.cannot)
    warn.push(['You are too slow with this load: you cannot close on the tanker at its refuelling speed.', true]);
  arip = { x: arip.x, y: arip.y };
  if (arct < T.t0)
    warn.push([
      'The tanker is not on its track yet at the ARCT (on station ' + hm(T.t0) + '): you join it on its way.',
      false,
    ]);
  if (arct > T.t1) warn.push(['The tanker leaves its track at ' + hm(T.t1) + ', before the ARCT.', true]);
  // BMS 4.38 (the developer of the tanker code): a receiver that joins on a heading of exactly 090° or 270° true can send the tanker into a dive. 3°: an
  // estimate (a flight that joined on 093.5° had no fault)
  const ew = Math.abs((((T.out % 180) + 180) % 180) - 90);
  if (ew <= 3)
    warn.push([
      'The leg of the tanker is almost due east or west. Do not join on exactly 090° or 270° true: the tanker can dive.',
      false,
    ]);
  let gs = null,
    arr = tip,
    hold = 0;
  if (o.from) {
    const nm = Math.hypot(arip.x - o.from.x, arip.y - o.from.y) / KM_NM,
      h = (tip - o.from.t) / 3600000;
    gs = h > 0 ? nm / h : null;
    if (gs == null || gs > 600)
      warn.push(['Too late for the ARIP from the steerpoint before: push earlier or fly faster.', true]);
    else if (gs < V.slow) {
      gs = V.push;
      arr = o.from.t + (nm / V.push) * 3600000;
      hold = tip - arr;
    }
  }
  return { mode: o.mode, arct, tip, arr, hold, arcp, arip, anchor: { ...T.a }, gap, close, gs, turn, cue, warn };
}

// ---- the fuel
/**
 * The fuel at the tanker and what to take. o: {at (lb on board at the join), need (lb needed after the tanker to fly the rest and land with the reserve),
 * full (lb: the tanks full), joker (lb over the need), fill: 'full' | 'joker' | 'amount', amount (lb), rate? (lb a minute: the tanker; RATE)}.
 * @returns {{onload: number, after: number, min: number, short: boolean}}
 */
export function onload(o) {
  const up = v => Math.ceil(v / 100 - 1e-9) * 100,
    to =
      o.fill == 'amount'
        ? Math.min(o.full, o.at + Math.max(0, o.amount))
        : o.fill == 'joker'
          ? Math.min(o.full, up(o.need + o.joker))
          : o.full,
    on = Math.max(0, Math.round(to - o.at));
  return { onload: on, after: o.at + on, min: on / (o.rate || RATE), short: o.at + on < o.need };
}

// ---- the procedure (the calls by their names in the menus of the game: each pilot sends them his own way)
export const CALLS = {
  tanker: ['Request Air Flight Refueling', 'Back in Pre-Contact Position', 'Done Refueling', 'Terminate Flight Refuel'],
  awacs: ['Vector to Tanker', 'Vector to Nearest Tanker'],
};
/** the steps of the refuelling: [[when, what]] for the boom or the probe; obs: the observation position of the SOP ('left' | 'right'); head: the head-on
 * turn (R.turn) with `kcas`, its speed as the pilot reads it at the altitude of the join */
export function procedure(method, obs = 'left', head = null) {
  const boom = method != 'probe';
  return [
    ['ARCT − 15 min', 'Confirm the levels, the A-A TACAN, Mode 3, the armament and the timing'],
    ...(head
      ? [
          [
            'Head-on',
            'Turn ' +
              (head.sd > 0 ? 'left' : 'right') +
              ' at ' +
              head.range.toFixed(0) +
              ' NM, the tanker at ' +
              head.clock +
              " o'clock: 30° of bank, " +
              head.kcas +
              ' KCAS · roll out ' +
              HEAD_TRAIL +
              ' NM in trail',
          ],
        ]
      : []),
    ['Before 10 NM', 'Emitters safe or off · Master Arm SAFE · lights as the SOP'],
    [
      'Call',
      'Inside ' +
        TR.callNm +
        ' NM, while the tanker flies away from the anchor: Request Air Flight Refueling (or Element / Individual) · it then flies the whole track, lower',
    ],
    [
      '5 NM',
      boom ? 'AR door OPEN (400 KCAS / M .85 at most to open, 420 / .95 open) · RDY light' : 'Refuelling probe OUT',
    ],
    [
      'Join',
      JOIN_BELOW.toLocaleString('en-US') +
        ' ft below its refuelling altitude · overtake 10 kt per 1,000 ft, 10 kt at most inside 1,000 ft',
    ],
    ['Observation', (obs == 'right' ? 'Right' : 'Left') + ' wing of the tanker until your turn'],
    [
      'Pre-contact',
      boom
        ? '50 ft below and behind the boom, 30° down · wait to be cleared to contact'
        : 'Stable behind the basket · then a small closure into it',
    ],
    ['Contact', 'Hold the position · the tanker calls "1000 lbs to go"'],
    ['After', 'Done Refueling · reform on the right wing · the last one: Terminate Flight Refuel'],
  ];
}

/** a nav offset from a steerpoint to a point: {brg (true), rngFt, nm} */
export function offset(from, p) {
  const nm = Math.hypot(p.x - from.x, p.y - from.y) / KM_NM;
  return { brg: Math.round(brg(p.x - from.x, p.y - from.y)) || 360, rngFt: Math.round(nm * FT_NM), nm };
}
