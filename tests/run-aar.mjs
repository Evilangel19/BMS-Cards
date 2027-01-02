// Performance > AAR (core/aar.js): the tanker kinds, the racetrack, where the tanker is, the closure, the rendezvous, the fuel. Made-up data, no BMS file.
import {
  methodOf,
  serves,
  tankerKind,
  trackOf,
  onTrack,
  tankerAt,
  closeSec,
  rendezvous,
  rvSpeeds,
  gapFor,
  HEAD_TRAIL,
  START_NM,
  windFix,
  headTurn,
  hm,
  onload,
  procedure,
  offset,
  racetrack,
  TANKER_KCAS,
  KM_NM,
} from '../app/js/core/aar.js';
import { prefer, tankerPerf, refuelPerf, TANKER_RULES } from '../app/js/rules/tankers.js';
let bad = 0,
  n = 0;
const ok = (m, c) => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL', m);
  }
};
const near = (a, b, e) => Math.abs(a - b) <= e;

// the method of the receiver and what the tankers give (BMS 4.36+: the KC-135 and the KC-10 have a drogue too)
ok('F-16 takes the boom', methodOf('F-16CM-50') == 'boom');
ok('F/A-18 takes the drogue', methodOf('F/A-18C') == 'probe');
ok('KC-135 serves the probe', serves('KC-135', 'probe') === true);
ok('KC-130 does not serve the boom', serves('KC-130H', 'boom') === false);
ok('KC-10: distance and bearing', tankerKind('KC-10A').tcn == 'brg');
ok('KC-135: distance only', tankerKind('KC-135R').tcn == 'dme');
ok(
  'probe: a KC-130 before a KC-135, which comes before none',
  prefer('KC-130H', 'probe') > prefer('KC-135R', 'probe') && prefer('KC-135R', 'probe') > 0
);
ok('boom: never a KC-130', prefer('KC-130H', 'boom') == 0 && prefer('KC-10A', 'boom') == 2);
ok('an unknown type: not known', serves('XYZ', 'boom') === null);

// a tanker: take-off, nav, the track 50 NM north (two action-24 steerpoints) from 10:00 to 11:30, land
const H = 3600000,
  t0 = 10 * H,
  L = 50 * KM_NM,
  wps = [
    { x: 0, y: -200, z: 0, act: 1, arr: 9 * H, dep: 9 * H },
    { x: 0, y: -100, z: 2200, act: 0, arr: 9.5 * H, dep: 0 },
    { x: 0, y: 0, z: 2200, act: 24, arr: t0, dep: 0 },
    { x: 0, y: L, z: 2200, act: 24, arr: t0 + 0.12 * H, dep: 11.5 * H },
    { x: 0, y: -200, z: 0, act: 7, arr: 12 * H, dep: 0 },
  ],
  T = trackOf(wps);
ok('the track: 50 NM legs, north, 22,000 ft', T && near(T.leg, 50, 0.01) && near(T.hdg, 0, 0.01) && T.alt == 22000);
ok('on station 10:00 to 11:30', T && T.t0 == t0 && T.t1 == 11.5 * H);
ok('times to the nearest minute', hm(5 * H + 9 * 60000 + 50000) == '05:10' && hm(5 * H + 9 * 60000 + 20000) == '05:09');

// a KC-135 as it flew in a recording of BMS 4.38.2: the track of its plan in NM (the anchor, the second steerpoint), and the four points where its turns
// began and ended on the oval
const nmw = (x, y, act, arr, dep = 0) => ({ x: x * KM_NM, y: y * KM_NM, z: 2400, act, arr, dep }),
  T7 = trackOf([nmw(331.5, 212.7, 24, t0), nmw(287.8, 182.0, 24, t0 + 490000, t0 + 5 * H)], 'KC-135R'),
  half = Math.PI * T7.r,
  flown = (s, x, y) => {
    const p = onTrack(T7, s, T7.hold);
    return Math.hypot(p.x / KM_NM - x, p.y / KM_NM - y);
  };
ok('no receiver: 390 KTAS, turns at 28.8°, 4 NM of radius ' + T7.r, T7.tas == 390 && near(T7.r, 4.03, 0.05));
ok('its leg away from the anchor on 226°, 8° from the line of the steerpoints ' + T7.out, near(T7.out, 226.2, 1));
ok('the oval in 8.6 min ' + T7.ovalPer / 60000, near(T7.ovalPer / 60000, 8.6, 0.1));
ok('the turn at the anchor starts where it flew', flown(0, 333.7, 214.8) < 1);
ok('...ends', flown(half, 328.0, 220.6) < 1);
ok('the second turn starts', flown(half + T7.hold, 316.8, 209.8) < 1);
ok('...ends', flown(2 * half + T7.hold, 322.5, 204.1) < 1);
ok(
  'after the call: 22,000 ft at 310 KCAS, about 425 KTAS',
  T7.ref.alt == 22000 && T7.ref.kcas == 310 && near(T7.ref.tas, 425, 3)
);
ok(
  'a plan under 22,000 ft: it stays there',
  trackOf([nmw(0, 0, 24, t0), { ...nmw(0, 50, 24, t0), z: 1800 }].map(p => ({ ...p, z: 1800 }))).ref.alt == 18000
);
// the other side: the outbound leg on the other side of the line
const T7r = trackOf([nmw(331.5, 212.7, 24, t0), nmw(287.8, 182.0, 24, t0 + 490000, t0 + 5 * H)], 'KC-135R', 1);
ok('right turns: the leg turned the other way', T7r.out > T7r.hdg && T7.out < T7.hdg);
ok(
  'the whole track: its far turn starts at the second steerpoint',
  (() => {
    const p = onTrack(T7, half + T7.full);
    return Math.hypot(p.x / KM_NM - 287.8, p.y / KM_NM - 182.0) < 0.2;
  })()
);
const e3 = onTrack(T, 2 * T.full + 2 * Math.PI * T.r),
  e0 = onTrack(T, 0);
ok('a whole period: back at the start', near(e3.x, e0.x, 0.01) && near(e3.y, e0.y, 0.01));
let jump = 0;
for (let i = 1, p = e0; i < 1200; i++) {
  const q = onTrack(T, i * 0.1);
  jump = Math.max(jump, Math.abs(Math.hypot(q.x - p.x, q.y - p.y) / KM_NM - 0.1));
  p = q;
}
ok('no jump along the track ' + jump, jump < 0.002);
ok('the racetrack is a closed line', racetrack(T).length == 96 && racetrack(T, T.hold).length == 96);
// where the tanker is: on its route before the track, on the track after
const p1 = tankerAt(T, 9.75 * H);
ok('before the track: on its route', p1 && near(p1.y, -50, 0.5));
ok('after the station: null', tankerAt(T, 13 * H) === null);

// the closure: 100 kt to 10,000 ft, then 10 kt per 1,000 ft, then 10 kt to 50 ft
const c6 = closeSec(6);
ok('closure from 6 NM about 5.8 min ' + (c6 / 60).toFixed(2), near(c6, 349, 10));
ok('a larger gap takes longer', closeSec(10) > c6 && closeSec(1) < c6);

// the gap at the ARIP: the receiver flies the distance while the tanker flies on and the gap closes
const g30 = gapFor(30, T.tas);
ok(
  'ARIP 30 NM before the ARCP: the tanker about 3 NM ahead ' + g30.toFixed(2),
  g30 > 2 && g30 < 4 && near(g30 + (T.tas * closeSec(g30)) / 3600, 30, 0.01)
);

// RV GOLF: the ARCT at the planned time where the plan puts the tanker; the ARIP back on its path
const plan = t0 + 0.11 * H,
  from = { x: 0, y: -150, t: plan - 0.25 * H },
  R = rendezvous({ T, mode: 'golf', dist: 20, plan, from });
ok(
  'golf: the ARCT is the plan, the ARCP the place of the tanker then',
  R && R.arct == plan && near(R.arcp.y, tankerAt(T, plan).y, 0.01)
);
ok(
  'golf: the ARIP 20 NM before the ARCP',
  R && near(Math.hypot(R.arcp.y - R.arip.y, R.arcp.x - R.arip.x) / KM_NM, 20, 0.05)
);
// early: the pilot flies at 420 kt and holds at the ARIP
const early = rendezvous({ T, mode: 'golf', dist: 20, plan, from: { x: 0, y: -40, t: plan - 0.5 * H } });
ok(
  'early: 420 kt to the ARIP, then a hold there until it starts ' + early.hold / 60000,
  early.gs == 420 && early.hold > 60000 && near(early.arr + early.hold, early.tip, 1)
);
ok('not early: no hold, at the ARIP when it starts', R.hold == 0 && R.arr == R.tip && R.gs > 350);
ok(
  'too late: red',
  rendezvous({ T, mode: 'golf', dist: 20, plan, from: { x: 0, y: -300, t: plan - 0.1 * H } }).warn.some(
    w => w[1] && /^Too late/.test(w[0])
  )
);
// a point in the frame of the leg of the tanker away from the anchor: NM along it and to its right
const inLeg = (T, p) => {
  const o = T.at(0, 2 * T.r),
    dx = (p.x - o.x) / KM_NM,
    dy = (p.y - o.y) / KM_NM;
  return [dx * T.U.x + dy * T.U.y, dx * T.U.y - dy * T.U.x];
};
// RV ECHO: along the leg from behind the anchor
const A = rendezvous({ T: T7, mode: 'echo', dist: 30, plan: t0 + 1.0 * H, from: null }),
  aI = inLeg(T7, A.arip),
  aC = inLeg(T7, A.arcp);
ok('echo: the ARIP 30 NM before the leg of the tanker, on its line', near(aI[0], -30, 0.01) && near(aI[1], 0, 0.01));
ok(
  'echo: the ARCP on that leg, the ARCT the plan',
  aC[0] > 20 && aC[0] < T7.full && near(aC[1], 0, 0.01) && A.arct == t0 + H
);
ok('echo: a distance of the tanker to leave the ARIP', A.cue && A.cue.nm > 15 && A.cue.nm < 50);
// RV HEAD-ON: left, no wind: the offset of the Training Manual (8-9 NM), the turn at 13-15 NM
const Hd = rendezvous({ T: T7, mode: 'head', dist: 20, turn: 'L', plan: t0 + 1.0 * H, from: null }),
  rt = Hd && Hd.turn,
  tI = inLeg(T7, rt.p),
  rI = inLeg(T7, rt.roll);
// the flight of 2027-01-02: the ARIP 10 NM before the turn, the largest DME (27.5 NM) 9 s after the best moment
const H10 = rendezvous({ T: T7, mode: 'head', dist: 10, turn: 'L', plan: t0 + 1.0 * H, from: null });
ok(
  'head-on, 10 NM: leave the ARIP at the largest distance of the tanker ' + JSON.stringify(H10.cue),
  H10.cue.max && near(H10.cue.nm, 27.5, 1)
);
ok('echo: no largest distance near that moment', !A.cue.max && A.cue.closing);
ok('head-on: offset 8.1 NM to the left of the leg', near(tI[1], -8.1, 0.1) && near(rt.off, 8.1, 0.1) && rt.sd == 1);
ok(
  "head-on: the turn at 13-14 NM, the tanker at 11 o'clock " + rt.range.toFixed(1) + ' ' + rt.clock,
  rt.range > 13 && rt.range < 14 && rt.clock == 11
);
ok('head-on: the roll-out on the leg', near(rI[1], 0, 0.02));
ok(
  'head-on: 2.5 NM behind the tanker, which goes from 390 KTAS towards 425 after the call',
  (() => {
    const way = rI[0] + HEAD_TRAIL - START_NM;
    return way > (390 * rt.sec) / 3600 && way < (425 * rt.sec) / 3600;
  })()
);
ok('head-on: the ARIP 20 NM before the turn', near(inLeg(T7, Hd.arip)[0] - tI[0], 20, 0.01));
ok('head-on: no red warning, the ARCP on the leg', !Hd.warn.some(w => w[1]) && inLeg(T7, Hd.arcp)[0] < T7.full);
const Hr = rendezvous({ T: T7, mode: 'head', dist: 20, turn: 'R', plan: t0 + 1.0 * H, from: null });
ok(
  "head-on right: offset to the right, the tanker at 1 o'clock",
  near(inLeg(T7, Hr.turn.p)[1], 8.1, 0.1) && Hr.turn.clock == 1
);
// the wind moves the receiver only: 75 kt from 263° (the recording), it blows him to the left of the leg and back
const wind = { from: 263, kt: 75 },
  Hw = rendezvous({ T: T7, mode: 'head', dist: 20, turn: 'L', plan: t0 + 1.0 * H, from: null, wind }).turn,
  end = headTurn(T7.out, 1, wind).path.at(-1);
ok('wind: less offset to the left, the drift brings the rest ' + Hw.off.toFixed(1), near(Hw.off, 6.7, 0.2));
ok('wind: the roll-out still on the leg', near(end.ri, Hw.off, 0.01) && near(inLeg(T7, Hw.roll)[1], 0, 0.02));
ok(
  'wind: the headings into the wind, 7° ' + Hw.h0.toFixed(0) + ' ' + Hw.h1.toFixed(0),
  near(Hw.h0, 40, 1) && near(Hw.h1, 233, 1)
);
const wf = windFix(90, 400, { from: 90, kt: 50 });
ok('a headwind: the same heading, 50 kt less over the ground', near(wf.hdg, 90, 0.01) && near(wf.gs, 350, 0.01));
ok('a wind from the left: the heading to the left', windFix(90, 400, { from: 0, kt: 50 }).hdg < 84);
// a short track: the join does not fit
const Ts = trackOf([nmw(0, 0, 24, t0), nmw(0, 25, 24, t0 + 300000, t0 + 2 * H)], 'KC-135R');
ok(
  'a 25 NM track: the head-on does not fit in one leg, red',
  rendezvous({ T: Ts, mode: 'head', dist: 20, turn: 'L', plan: t0 + H, from: null }).warn.some(
    w => w[1] && /does not fit/.test(w[0])
  )
);
// due east or west (BMS 4.38: the tanker can dive)
const line = brg => {
  const u = (brg * Math.PI) / 180;
  return trackOf([nmw(0, 0, 24, t0), nmw(53 * Math.sin(u), 53 * Math.cos(u), 24, t0 + 490000, t0 + 3 * H)], 'KC-135R');
};
const ew = T =>
  rendezvous({ T, mode: 'echo', dist: 20, plan: t0 + H, from: null }).warn.some(
    w => !w[1] && /due east or west/.test(w[0])
  );
const d8 = T7.hdg - T7.out;
ok(
  'a leg on 091°: a yellow note; on 095°: none',
  ew(line(91 + d8)) && !ew(line(95 + d8)) && ew(line(269 + d8)) && !ew(T7)
);
const late = rendezvous({ T, mode: 'golf', dist: 30, plan: 12 * H, from: null });
ok('the tanker gone at the ARCT: null or a red warning', !late || late.warn.some(w => w[1]));

// the fuel: full, to the joker, an amount
const f = { at: 3000, need: 5200, full: 12000, joker: 1000, amount: 4000 };
ok('full: 9000 lb', onload({ ...f, fill: 'full' }).onload == 9000);
ok('joker: to 6200 lb', onload({ ...f, fill: 'joker' }).after == 6200);
ok('amount 4000: after 7000', onload({ ...f, fill: 'amount' }).after == 7000);
ok('too little: short', onload({ ...f, fill: 'amount', amount: 1000 }).short);
ok('the transfer time', onload({ ...f, fill: 'full' }).min == 9);

// the procedure and the offsets
ok(
  'boom: the AR door',
  procedure('boom').some(r => /AR door/.test(r[1]))
);
ok(
  'probe: the probe, no AR door',
  procedure('probe').some(r => /probe OUT/.test(r[1])) && !procedure('probe').some(r => /AR door/.test(r[1]))
);
ok(
  'observation right',
  procedure('boom', 'right').some(r => /^Right wing/.test(r[1]))
);
const o = offset({ x: 0, y: 0 }, { x: 0, y: -6 * KM_NM });
ok('offset 180°, 6 NM ' + JSON.stringify(o), o.brg == 180 && o.rngFt == 36457);

ok(
  'the call: inside 10 NM, while the tanker flies away from the anchor',
  procedure('boom').some(r => r[0] == 'Call' && /^Inside 10 NM, while the tanker flies away from the anchor/.test(r[1]))
);
ok(
  'the rules of BMS 4.38 in one block',
  TANKER_RULES.bank == 28.8 && TANKER_RULES.wind === false && TANKER_RULES.callNm == 10
);
ok('the tanker flies 310 KCAS (measured behind a KC-135 in BMS 4.38.2)', TANKER_KCAS === 310);
// the speed and the flow of each tanker (measured by the user in BMS 4.38.2)
const pk = t => JSON.stringify(tankerPerf(t));
ok(
  'KC-135: 310 KCAS, 1,000 lb in 30 s ' + pk('KC-135R'),
  tankerPerf('KC-135R').kcas == 310 && tankerPerf('KC-135R').rate == 2000 && !tankerPerf('KC-135R').est
);
ok(
  'KC-10: 1,000 lb in 20 s, its speed not measured ' + pk('KC-10A'),
  tankerPerf('KC-10A').rate == 3000 && tankerPerf('KC-10A').est
);
ok(
  'KC-130: 280-300 KCAS (290), 1,000 lb in 40-60 s (50) ' + pk('KC-130H'),
  tankerPerf('KC-130H').kcas == 290 && tankerPerf('KC-130H').rate == 1200
);
ok(
  'a tanker not known: 310 KCAS, 1,000 lb a minute, estimated',
  tankerPerf('IL-99').kcas == 310 && tankerPerf('IL-99').est
);
const tw = [
  { x: 0, y: 0, z: 2200, arr: 9 * 3600000, dep: 0, act: 24 },
  { x: 0, y: 50 * KM_NM, z: 2200, arr: 9.2 * 3600000, dep: 11 * 3600000, act: 24 },
];
ok(
  'the track of a KC-130 at its own speed, slower than a KC-135',
  trackOf(tw, 'KC-130H').kcas == 290 &&
    trackOf(tw, 'KC-130H').tas < trackOf(tw, 'KC-135R').tas &&
    trackOf(tw, 'KC-130H').ref.tas < trackOf(tw, 'KC-135R').ref.tas &&
    trackOf(tw, 'KC-135R').rate == 2000
);
// after the call: the speed and the altitude of the receiver, not of the tanker (measured: a KC-135 with two F/A-18D, then with F-16s)
const wpT7 = [nmw(331.5, 212.7, 24, t0), nmw(287.8, 182.0, 24, t0 + 490000, t0 + 5 * H)],
  refOf = (type, ac, rx) => {
    const r = trackOf(wpT7, type, -1, ac, rx).ref;
    return [r.alt, r.kcas, r.est].join(' ');
  };
ok(
  'receiver F/A-18D: 20,000 ft, 310 KCAS',
  refOf('KC-135R', 'F/A-18D', { kcas: 310, alt: 20000 }) == '20000 310 false'
);
ok('...also without its file', refOf('KC-135R', 'F/A-18D', null) == '20000 310 false');
ok('receiver F-16: 22,000 ft, 310 KCAS', refOf('KC-135R', 'F-16CM-52', { kcas: 310, alt: 22000 }) == '22000 310 false');
ok(
  'receiver A-10C: 15,000 ft, 220 KCAS, not measured',
  refOf('KC-135R', 'A-10C', { kcas: 220, alt: 15000 }) == '15000 220 true'
);
ok('another aircraft without its file: an estimate', refOf('KC-135R', 'F-15E', null) == '22000 310 true');
ok(
  'the KC-130 not above its own speed',
  refuelPerf('KC-130H', 'F/A-18C', { kcas: 310, alt: 20000 }).kcas == 290 &&
    refuelPerf('KC-130H', 'F-14A', { kcas: 270, alt: 18500 }).kcas == 270
);
ok(
  'the plan of the tanker when it is lower',
  trackOf(
    wpT7.map(p => ({ ...p, z: 1400 })),
    'KC-135R',
    -1,
    'A-10C',
    { kcas: 220, alt: 15000 }
  ).ref.alt == 14000
);
// a tanker that slows down after the call: no jump of its speed, the join still fits
const Hs = rendezvous({
  T: trackOf(wpT7, 'KC-135R', -1, 'A-10C', { kcas: 220, alt: 15000 }),
  mode: 'head',
  dist: 20,
  turn: 'L',
  plan: t0 + H,
  from: null,
});
ok(
  'head-on behind a slow tanker: the turn farther away ' + Hs.turn.range.toFixed(1),
  Hs.turn.range > 10 && Hs.turn.range < 20
);
// the speeds of the receiver (User Manual 10.7.1: its top speed at MIL at the refuelling altitude)
const fast = rvSpeeds(560, 425),
  slow = rvSpeeds(365, 275);
ok(
  'a fast jet: 400 KTAS, 420 kt to the ARIP, 100 kt of overtake',
  fast.tas == 400 && fast.push == 420 && fast.over == 100 && !fast.limited
);
ok('no aircraft data: the same', JSON.stringify(rvSpeeds(null, 425)) == JSON.stringify(fast));
ok(
  'an A-10: 95 % of its top speed, 90 kt of overtake ' + JSON.stringify(slow),
  slow.tas == 345 && slow.push == 345 && slow.over == 90 && slow.limited && !slow.cannot
);
ok('slower than the tanker: it cannot join', rvSpeeds(280, 275).cannot);
const Ta = trackOf(wpT7, 'KC-135R', -1, 'A-10C', { kcas: 220, alt: 15000 }),
  hd = v => rendezvous({ T: Ta, mode: 'head', dist: 20, turn: 'L', plan: t0 + H, from: null, v });
ok(
  'head-on at 345 KTAS: a smaller offset, by the square of the speed ' + hd(slow).turn.off.toFixed(1),
  near(hd(slow).turn.off / hd(fast).turn.off, (345 / 400) ** 2, 0.01) && hd(slow).tip < hd(fast).tip
);
for (const mode of ['golf', 'echo', 'head']) {
  const r = rendezvous({
    T: Ta,
    mode,
    dist: 20,
    turn: 'L',
    plan: t0 + H,
    from: { x: 300 * KM_NM, y: 150 * KM_NM, t: t0 },
    v: slow,
  });
  ok(
    'A-10, ' + mode + ': all numbers, never over its speed on the way',
    [r.tip, r.arr, r.arip.x, r.arcp.y, r.gs].every(Number.isFinite) && (r.hold == 0 || r.gs == 345)
  );
}
ok(
  'the transfer time at the flow of the tanker',
  onload({ at: 3000, need: 5000, full: 12000, joker: 1000, fill: 'full', rate: 2000 }).min == 4.5
);
console.log(bad ? `${bad} of ${n} FAILED` : `aar: ${n} checks ok`);
process.exit(bad ? 1 : 0);
