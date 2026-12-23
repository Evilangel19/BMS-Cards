// SEAD planning (core/sead.js) on made-up flight plans: the WEZ entry, the first impact at 85% of the ring radius, the launch from where the SEAD flight
// is then, out of range and its fix, all the HARMs of the flight spread over the time inside the ring (the next one arriving when the cover of the last
// one ends: its glide to the max range; none with no glide), ingress first, 8 s between two launches of one aircraft, the sort (Priority, Azimuth, by
// hand), the task of the protected flight (strike, time on station), POS (a steerpoint: by hand, the PPT on the SAM, the flight plan) and HAD (the SAM),
// the 9 nm/min rule for a steerpoint without a time; what comes first: the impact for the protected flights, then your own flight where it is the first in.
import { seadPlan, timed, posAt, inside, taskOf, BACKUP_NM_MIN, POS_AREA, MIN_GAP_S } from '../app/js/core/sead.js';
let n = 0,
  bad = 0;
const ck = (name, ok, x) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x));
  }
};
const KMH = kt => kt * 1.852,
  T0 = 10 * 3600000;
const route = (x, kt, t0 = T0, y0 = 0, y1 = 120) => [
  { x, y: y0, z: 2500, arr: t0, dep: 0, act: 0 },
  { x, y: y1, z: 2500, arr: t0 + ((y1 - y0) / KMH(kt)) * 3600000, dep: 0, act: 0 },
];
const viper = route(0, 480),
  SA6 = { id: 'a', x: 5, y: 60, rng: 25, name: 'SA-6', code: 106 },
  shot =
    (rTh = 25, rMax = 25) =>
    () => ({ rTh, rMax, vm: 0.33 });
const base = (o = {}) =>
  seadPlan({
    prot: [{ key: 'v', name: 'Viper 2', wps: viper }],
    sead: { wps: route(-20, 450, T0 - 120000), n: 2, harms: [1, 1] },
    sams: [SA6],
    shot: shot(),
    ...o,
  });
const P = base(),
  r = P.rows[0],
  z = r.shots[0],
  T = (y, kt = 480) => T0 + (y / KMH(kt)) * 3600000;
ck('one SAM crossed, by Viper 2', P.rows.length == 1 && r.flight == 'Viper 2', P.rows.length);
ck('WEZ entry where the route meets the ring', Math.abs(r.tin - T(60 - Math.sqrt(25 * 25 - 25))) < 300);
ck(
  'first impact at 85% of the radius',
  Math.abs(z.imp - T(60 - Math.sqrt(21.25 * 21.25 - 25))) < 300 &&
    Math.abs(Math.hypot(r.p85.x - 5, r.p85.y - 60) - 21.25) < 0.2
);
const L = z.launch,
  sp = posAt(timed(route(-20, 450, T0 - 120000)), L.t);
ck('the launch: the SEAD flight is there at the launch time', sp && Math.hypot(sp.x - L.x, sp.y - L.y) < 0.05);
ck('...the time of flight is the range over the missile speed', Math.abs(L.d / 0.33 - (z.imp - L.t) / 1000) < 1);
ck(
  '...in range, the seat #1, outside the ring by the margin',
  L.ok && z.seat === 0 && Math.abs(L.margin - (L.d - 25 / 1.852)) < 0.01
);
ck(
  'the cover of a HARM: to its max range (25 nm at 0.33 nm/s from the launch)',
  Math.abs(z.cover - (L.t + (25 / 0.33) * 1000)) < 1000,
  [z.cover - L.t]
);
const z2 = r.shots[1];
ck(
  'the cover of a HARM starts at its launch (in the air), never before the SAM is on',
  z.from <= Math.max(z.launch.t, r.on[0][0]) + 1 && z.from >= r.on[0][0] - 1,
  [z.from - z.launch.t, z.from - r.on[0][0]]
);
ck(
  'the second HARM: on the same SAM, launched when the cover of the first ends, from #2',
  z2 && Math.abs(z2.from - z.cover) < 5000 && z2.seat === 1,
  z2 && [z2.from - z.cover, z2.seat]
);
ck(
  'two HARMs: what is not covered is listed (the rest of the time inside)',
  r.gaps.length == 1 && Math.abs(r.gaps[0].t0 - z2.cover) < 1000 && Math.abs(r.gaps[0].t1 - r.tout) < 1000
);
const NG = base({ glide: false }).rows[0];
ck(
  'no glide (TI and GI on): a HARM covers while it flies, to its impact; the next one launched then',
  NG.shots.length == 2 &&
    Math.abs(NG.shots[0].cover - NG.shots[0].imp) < 1 &&
    Math.abs(NG.shots[1].from - NG.shots[0].imp) < 2000,
  NG.shots.map(z => [(z.from - NG.tin) / 1000, (z.imp - NG.tin) / 1000])
);
// the SAM is on as soon as any flight of the package is inside (the SEAD flight here, ahead of the protected one): the cover may start before
const ON = base({ act: [route(3, 450, T0 - 240000)] }).rows[0];
ck('the SAM switched on by another flight of the package (earlier)', ON.on[0][0] < ON.tin - 60000);
// the way back through the same ring: the second HARM goes to the egress, not to the ingress
const back = [
  { x: 0, y: 0, z: 2500, arr: T0, act: 0 },
  { x: 0, y: 100, z: 2500, arr: T(100), act: 17 },
  { x: 2, y: 0, z: 2500, arr: T(200), act: 0 },
];
const EG = seadPlan({
  prot: [{ key: 'v', name: 'Viper 2', wps: back }],
  sead: { wps: route(-20, 450, T0 - 120000, 0, 300), n: 1, harms: [2] },
  sams: [SA6],
  glide: false,
  shot: shot(60),
}).rows[0];
ck(
  'egress too: the second HARM covers the way back through the ring, not the rest of the way in',
  EG.shots.length == 2 && EG.shots[1].imp > EG.task.t1 && EG.gaps.some(g => g.ing),
  EG.shots.map(z => (z.imp - T0) / 1000)
);
const BIG = base({ shot: shot(25, 60), sead: { wps: route(-20, 450, T0 - 120000), n: 2, harms: [2, 2] } }).rows[0];
ck(
  'a long glide covers the whole time inside with fewer HARMs',
  BIG.gaps.length == 0 && BIG.shots.length < 4,
  BIG.shots.length
);
// one aircraft: 8 s between its launches
const one = base({ glide: false, sead: { wps: route(-20, 450, T0 - 120000), n: 1, harms: [4] } }).rows[0],
  tl = one.shots.map(s => s.launch.t).sort((a, b) => a - b);
ck(
  'one aircraft: at least 8 s between two launches',
  tl.every((t, i) => !i || t - tl[i - 1] >= MIN_GAP_S * 1000 - 1),
  tl.map(t => (t - tl[0]) / 1000)
);
// out of range: the fix
const F = base({ shot: shot(14), sead: { wps: route(-20, 450, T0 + 120000), n: 2, harms: [1, 1] } }).rows[0].shots[0]
  .launch;
ck('out of range: flagged, with the nearest launch time that reaches (later)', !F.ok && F.fix && F.fix.dt > 0, F);
const F2 = base({ shot: shot(8) }).rows[0];
ck(
  '...no fix when the route never comes within range; no extra shot then',
  !F2.shots[0].launch.ok && F2.shots[0].launch.fix === null && F2.shots.length == 1
);
// the sort among the aircraft: the first HARM of each SAM
const S2 = [
  { id: 'a', x: 5, y: 60, rng: 25, name: 'SA-6' },
  { id: 'b', x: -6, y: 90, rng: 20, name: 'SA-3' },
  { id: 'c', x: 8, y: 100, rng: 12, name: 'SA-8' },
];
const pkg = r => r.shots.find(z => z.kind == 'pkg'), // the first HARM for the protected flights
  first = p => Object.fromEntries(p.rows.map(r => [r.id, pkg(r) ? pkg(r).seat : null]));
const pr = base({ sams: S2, sead: { wps: route(-20, 450, T0 - 120000), n: 2, harms: [2, 2] } });
ck(
  'Priority: the first reached to the lead, the next to #2, then the lead again',
  JSON.stringify(first(pr)) == '{"a":0,"b":1,"c":0}',
  first(pr)
);
const az = first(base({ sams: S2, sort: 'az', sead: { wps: route(0, 450, T0 - 120000), n: 2, harms: [2, 2] } }));
ck(
  'Azimuth: the SAMs left of your route to #1 (SA-3), right to #2 (SA-6, SA-8)',
  az.b === 0 && az.a === 1 && az.c === 1,
  az
);
const hd = base({
  sams: S2,
  seat: { c: 1 },
  sead: { wps: route(-20, 450, T0 - 120000), n: 2, harms: [2, 2] },
}).rows.find(z => z.id == 'c');
ck('a seat chosen by hand stays', hd.shots[0].seat === 1 && hd.shots[0].hand);
const cap = base({ sams: S2, sead: { wps: route(-20, 450, T0 - 120000), n: 2, harms: [1, 1] } }).rows;
ck('one HARM each: the third SAM has none', cap[2].shots.length == 0 && cap[2].noHarm);
ck(
  '...and it is not covered: all the time of the protected flight inside its ring',
  cap[2].gaps.reduce((t, g) => t + g.t1 - g.t0, 0) == cap[2].need.reduce((t, v) => t + v[1] - v[0], 0) &&
    cap[2].gaps.length > 0
);
const sk = base({ sams: S2, skip: { a: true } }).rows;
ck('a SAM left out gets no shot; the others move up', !sk[0].shots.length && sk[1].shots[0].seat === 0);
ck('...and no gap: the pilot left it out', sk[0].gaps.length == 0);
// two SAMs side by side, one aircraft: two launches at the same time are not possible (8 s), the second HARM a little earlier or later, not left out
const tw2 = base({
  sams: [SA6, { id: 'b', x: 5, y: 60.2, rng: 25, name: 'SA-3' }],
  sead: { wps: route(-20, 450, T0 - 120000), n: 1, harms: [2] },
}).rows;
ck(
  'two SAMs reached together, one aircraft: a HARM each, 8 s apart, within 16 s of 85%',
  tw2.every(r => pkg(r) && Math.abs(pkg(r).imp - r.t85) <= 16001) &&
    Math.abs(pkg(tw2[0]).launch.t - pkg(tw2[1]).launch.t) >= MIN_GAP_S * 1000 - 1,
  tw2.map(r => r.shots.map(z => [z.kind, (z.imp - r.t85) / 1000]))
);
// the task of the protected flight: strike, time on station; ingress first
const stk = [
  { x: 0, y: 0, z: 2500, arr: T0, act: 0 },
  { x: 0, y: 60, z: 2500, arr: T(60), act: 17 },
  { x: 0, y: 0, z: 2500, arr: T(120), act: 0 },
];
const tk = taskOf(stk);
ck('the task: the strike steerpoint (STPT 2), no time on station', tk && tk.n == 2 && !tk.loiter && tk.t0 == T(60));
const cas = stk.map((p, i) => (i == 1 ? { ...p, act: 15, dep: p.arr + 15 * 60000 } : p)),
  tc = taskOf(cas);
ck('...CAS with 15 minutes on station: two times', tc.loiter && tc.t1 - tc.t0 == 15 * 60000);
// two SAMs: one met on the way in, one on the way out (the strike at y = 60 going north, back south): one extra HARM goes to the way in
const io = seadPlan({
  prot: [
    {
      key: 'v',
      name: 'Viper 2',
      wps: [
        { x: 0, y: 0, z: 2500, arr: T0, act: 0 },
        { x: 0, y: 100, z: 2500, arr: T(100), act: 17 },
        { x: 40, y: 0, z: 2500, arr: T(100) + (Math.hypot(40, 100) / KMH(480)) * 3600000, act: 0 },
      ],
    },
  ],
  sead: { wps: route(-20, 450, T0 - 120000, 0, 200), n: 1, harms: [3] },
  sams: [
    { id: 'in', x: 3, y: 50, rng: 25, name: 'IN' },
    { id: 'out', x: 25, y: 45, rng: 25, name: 'OUT' },
  ],
  glide: false,
  shot: shot(60),
});
const inR = io.rows.find(r => r.id == 'in'),
  outR = io.rows.find(r => r.id == 'out');
ck('ingress first: the HARM left goes to the SAM met on the way in', inR.shots.length == 2 && outR.shots.length == 1, [
  inR.shots.length,
  outR.shots.length,
]);
ck(
  '...its gaps are marked ingress / egress (the way back through the first ring too)',
  outR.gaps.every(g => !g.ing) && inR.gaps.some(g => !g.ing) && inR.gaps.filter(g => !g.ing).every(g => g.t0 > inR.tEnd)
);
// POS / HAD
const refs = [
  { n: 1, x: -20, y: 0 },
  { n: 2, x: 4.5, y: 61 },
  { n: 3, x: -20, y: 120 },
  { n: 57, x: 5.1, y: 60.1, ppt: true },
];
const pp = base({ mode: 'pos', refs }).rows[0];
ck('POS: the PPT on the SAM is its steerpoint (STPT 57)', pp.ref && pp.ref.n == 57 && pp.ref.inArea);
const pf = base({ mode: 'pos', refs: refs.slice(0, 3), sub: 'EOM' }).rows[0];
ck(
  'POS: no PPT, the nearest flight plan steerpoint that has the SAM in the seeker area (STPT 2, 0.6 nm)',
  pf.ref && pf.ref.n == 2 && pf.ref.inArea,
  pf.ref
);
const pfar = base({ mode: 'pos', refs: [refs[0], refs[2]], sub: 'EOM' }).rows[0];
ck(
  'POS: the nearest steerpoint is too far for EOM (1.4 nm): flagged',
  pfar.ref && !pfar.ref.inArea && POS_AREA.EOM < 1.5
);
const pfPB = base({ mode: 'pos', refs: [refs[0], { n: 9, x: 10, y: 60 }], sub: 'PB' }).rows[0];
ck('POS PB: 2.7 nm away is inside its wider area', pfPB.ref.n == 9 && pfPB.ref.inArea);
const ph = base({ mode: 'pos', refs, ref: { a: 3 } }).rows[0];
ck('POS: a steerpoint chosen by hand stays (flagged out of the area)', ph.ref.n == 3 && ph.ref.hand && !ph.ref.inArea);
const had = base({ mode: 'had', refs }).rows[0];
ck(
  'HAD: no steerpoint, the shot at the SAM',
  had.ref == null &&
    Math.abs(had.shots[0].launch.d - Math.hypot(had.shots[0].launch.x - 5, had.shots[0].launch.y - 60) / 1.852) < 0.01
);
// the 9 nm/min rule
const tw = timed([
  { x: 0, y: 0, z: 2000, arr: T0, act: 0 },
  { x: 0, y: 18.52, z: 2000, arr: 0, act: 0 },
]);
ck(
  'a steerpoint without a time: 9 nm/min from the last timed one',
  tw.length == 2 && tw[1].est && Math.abs(tw[1].arr - T0 - (10 / BACKUP_NM_MIN) * 60000) < 1
);
ck('inside(): one interval for a straight crossing', inside(timed(viper), 5, 60, 25).length == 1);
ck(
  'a flight not crossing the ring is not a row',
  base({ sams: [{ id: 'z', x: 80, y: 60, rng: 10, name: 'X' }] }).rows.length == 0
);
// what comes first (user, 2026-12-23): the impact when the protected flight is at 85% of the ring, also when your flight launches inside it, in POS and
// in HAD; then your own flight, where it is at 85% before the protected one, with the HARMs left
{
  const lead = route(2, 480, T0 - 120000), // 2 minutes ahead of the package, over the SAM: as BMS plans a SEAD flight
    A = o => base({ sead: { wps: lead, n: 2, harms: [2, 2] }, act: [lead, viper], shot: shot(40, 40), ...o }),
    lim = (-0.15 * SA6.rng) / 1.852;
  for (const [name, o] of [
    ['POS', { mode: 'pos', refs: [{ n: 57, x: 5, y: 60, ppt: true }] }],
    ['HAD', { mode: 'had' }],
  ]) {
    const r = A(o).rows[0],
      z = pkg(r);
    ck(
      name + ': the impact at 85% of the protected flight comes first, launched deep inside the ring',
      Math.abs(z.imp - r.t85) < 1 && z.launch.margin < lim && z.launch.inside,
      [z.imp - r.t85, z.launch.margin]
    );
    const w = r.shots.find(q => q.kind == 'own');
    ck(
      name + ': your flight is the first at 85%: a HARM arrives then, launched outside the ring',
      r.own != null &&
        Math.abs(Math.hypot(posAt(timed(lead), r.own).x - 5, posAt(timed(lead), r.own).y - 60) - 21.25) < 0.1 &&
        w &&
        Math.abs(w.imp - r.own) < 1 &&
        w.launch.margin > 0 &&
        r.ownBy === w,
      w && [w.imp - r.own, w.launch.margin]
    );
    ck(
      name + ': it has no number and a key of its own',
      w && w.k === 0 && w.key == 'a#own' && z.k === 1 && z.key == 'a'
    );
  }
  const P1 = A({ sead: { wps: lead, n: 1, harms: [1] } }).rows[0];
  ck(
    'one HARM: it goes to the protected flight; your flight has none in the air',
    P1.shots.length == 1 && P1.shots[0].kind == 'pkg' && P1.own != null && P1.ownBy === null
  );
  const P2 = A({
    sams: [SA6, { id: 'b', x: -4, y: 100, rng: 18, name: 'SA-3' }],
    sead: { wps: lead, n: 2, harms: [1, 1] },
  });
  ck(
    'two SAMs, two HARMs: one each for the protected flight before any for your flight',
    P2.rows.every(r => r.own != null && r.shots.length == 1 && r.shots[0].kind == 'pkg')
  );
  const G = A({ glide: false }).rows[0];
  ck(
    'no glide: the HARM that arrives when your flight is at 85% is the one that protects it',
    G.ownBy && G.ownBy.kind == 'own'
  );
  const P3 = A({ seat: { 'a#own': 1 } }).rows[0].shots.find(z => z.kind == 'own');
  ck('a seat chosen by hand for the HARM of your flight stays', P3 && P3.hand && P3.seat === 1);
  const late = route(2, 480, T0 + 60000),
    P4 = A({ sead: { wps: late, n: 2, harms: [2, 2] }, act: [late, viper] }).rows[0];
  ck(
    'your flight behind the protected one: no HARM for it',
    P4.own === null && P4.ownBy === null && P4.shots.every(z => z.kind != 'own')
  );
  const near = route(2, 480, T0 - 10000),
    P5 = A({ sead: { wps: near, n: 2, harms: [2, 2] }, act: [near, viper] }).rows[0];
  ck(
    'your flight 10 s ahead: the HARM of the protected flight is in the air already, no other',
    P5.own != null && P5.ownBy && P5.ownBy.kind == 'pkg' && P5.shots.every(z => z.kind != 'own')
  );
  const P6 = A({ k: 0.5, shot: shot(40, 40) }).rows[0];
  ck(
    'before the first impact: the HARM of your flight does not count for the protected ones',
    P6.shots.some(z => z.kind == 'own') &&
      P6.pre &&
      P6.pre.t1 == Math.min(...P6.shots.filter(z => z.kind != 'own').map(z => z.from)),
    P6.pre
  );
  // POS on a steerpoint that is not on the SAM: the plan is for the SAM (its PPT), not for the steerpoint that you fly over
  const R = base({ mode: 'pos', refs: [{ n: 3, x: 2, y: 30 }] }),
    q = R.rows[0].shots[0];
  ck(
    'POS: a steerpoint away from the SAM is no aim',
    q &&
      !q.ref.inArea &&
      q.aim.x == 5 &&
      q.aim.y == 60 &&
      Math.abs(q.launch.d - Math.hypot(q.launch.x - 5, q.launch.y - 60) / 1.852) < 0.01
  );
  const R2 = base({ mode: 'pos', refs: [{ n: 3, x: 6, y: 61 }] }).rows[0].shots[0];
  ck('...one near it is: the HARM flies to the steerpoint', R2.ref.inArea && R2.aim.x == 6 && R2.aim.y == 61);
}
// your SEAD flight with the package, ahead of it: a launch for the impact at 85% would be inside the ring
{
  const o2 = {
      sead: { wps: route(2, 480, T0 - 90000), n: 2, harms: [1, 1] },
      act: [route(2, 480, T0 - 90000), viper],
      shot: shot(40, 40),
    },
    Q = base({ ...o2, outside: true }),
    q = pkg(Q.rows[0]);
  ck(
    'Launch outside the rings: moved earlier, outside it, the impact earlier',
    q && q.launch.margin >= 0.4 && q.launch.moved > 0 && q.imp < Q.rows[0].t85,
    q && { m: q.launch.margin, moved: q.launch.moved }
  );
  // without the switch: the impact stays at 85% of the protected flight, which covers more of the time it needs
  const Q2 = base(o2),
    q2 = pkg(Q2.rows[0]),
    cv = X =>
      X.rows[0].need.reduce((a, [t0, t1]) => a + t1 - t0, 0) - X.rows[0].gaps.reduce((a, g) => a + g.t1 - g.t0, 0);
  ck(
    '...without it: the impact at 85% of the protected flight (inside, flagged), more covered',
    q2 && q2.launch.inside && Math.abs(q2.imp - Q2.rows[0].t85) < 1 && cv(Q2) > cv(Q),
    q2 && { inside: q2.launch.inside, a: cv(Q2), b: cv(Q) }
  );
}
// before the first impact: from the ring entry to the first cover (shown, not planned)
{
  const Q = base({ k: 0.5 }),
    w = Q.rows[0];
  ck(
    'before the first impact: the time from the entry to the first cover',
    w.pre && w.pre.t0 >= w.tin - 1 && w.pre.t1 == Math.min(...w.shots.map(z => z.from)),
    w.pre
  );
}
console.log(bad ? `run-sead.mjs: ${bad} of ${n} FAILED` : `run-sead.mjs: OK - ${n} checks`);
process.exit(bad ? 1 : 0);
