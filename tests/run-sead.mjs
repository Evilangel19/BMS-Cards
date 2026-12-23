// SEAD planning (core/sead.js) on made-up flight plans: the WEZ entry, the first impact at 85% of the ring radius, the launch from where the SEAD flight
// is then, out of range and its fix, all the HARMs of the flight spread over the time inside the ring (the next one arriving when the cover of the last
// one ends: its glide to the max range; none with no glide), ingress first, 8 s between two launches of one aircraft, the sort (Priority, Azimuth, by
// hand), the task of the protected flight (strike, time on station), POS (a steerpoint: by hand, the PPT on the SAM, the flight plan) and HAD (the SAM),
// the 9 nm/min rule for a steerpoint without a time; what comes first: the impact for the protected flights, then your own flight where it is the first in.
import {
  seadPlan,
  timed,
  posAt,
  inside,
  taskOf,
  BACKUP_NM_MIN,
  POS_AREA,
  MIN_GAP_S,
  MIN_IMPACT_S,
  MIN_LAUNCH_NM,
} from '../app/js/core/sead.js';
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
ck('the cover of a HARM: from its launch to its impact, not the glide', z.from == L.t && z.cover == z.imp);
ck('...then the SAM is presumed hit', r.hitAt == z.imp && r.hit.length > 0 && r.hit.every(v => v[0] >= z.imp), r.hit);
ck('...no part of it is not covered after the first impact', !r.gaps.some(g => g.t1 > r.hitAt));
const sum = v => v.reduce((a, [p, q]) => a + q - p, 0);
ck(
  'covered + presumed hit + not covered = the time of the protected flights inside the ring',
  Math.abs(r.covMs + r.hitMs + r.openMs - sum(r.need)) < 2 && r.need[0][0] == r.tin
);
// a SAM with a radar on each launcher: never presumed hit, the HARMs left go on it
{
  const S = [
      { ...SA6, id: 't', name: 'SA-11', telar: 4 },
      { ...SA6, id: 'b', y: 60.5, telar: -1 },
    ],
    Q = base({ sams: S, sead: { wps: route(-20, 450, T0 + 20000), n: 2, harms: [2, 2] } }).rows,
    t = Q.find(w => w.id == 't'),
    b = Q.find(w => w.id == 'b');
  ck(
    'a radar on each launcher: not presumed hit, not covered after the impact',
    t.hitAt == null && !t.hitMs && t.openMs > 0
  );
  ck('...telar -1 (one radar for the battery): presumed hit', b.hitAt != null && b.hitMs > 0);
  ck('...the HARMs left: two hits on each', t.shots.length == 2 && b.shots.length == 2, [
    t.shots.length,
    b.shots.length,
  ]);
}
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
  sead: {
    wps: [...route(-20, 450, T0 - 120000, 0, 90), { x: -18, y: 0, z: 2500, arr: T0 + 800000, act: 0 }],
    n: 1,
    harms: [2],
  },
  sams: [{ ...SA6, telar: 4 }],
  shot: shot(60),
}).rows[0];
ck(
  'egress too: the second HARM covers the way back through the ring, not the rest of the way in',
  EG.shots.length == 2 && EG.shots[1].imp > EG.task.t1,
  EG.shots.map(z => (z.imp - T0) / 1000)
);
// one aircraft: 8 s between its launches
const one = base({ sead: { wps: route(-20, 450, T0 - 120000), n: 1, harms: [4] } }).rows[0],
  tl = one.shots.map(s => s.launch.t).sort((a, b) => a - b);
ck(
  'one aircraft: at least 8 s between two launches',
  tl.every((t, i) => !i || t - tl[i - 1] >= MIN_GAP_S * 1000 - 1),
  tl.map(t => (t - tl[0]) / 1000)
);
// all the HARMs used (user, 2026-12-23): one on each SAM, a second hit on every SAM, then the third; 15 s between two impacts on one SAM
{
  const S3 = [
      { ...SA6, id: 'p', name: 'SA-2' },
      { ...SA6, id: 'q', y: 64, name: 'SA-3' },
      { ...SA6, id: 'r', y: 68, name: 'SA-6' },
    ],
    hits = harms => {
      const P = base({ sams: S3, sead: { wps: route(-20, 450, T0 + 60000), n: 4, harms }, shot: shot(40, 40) });
      return { P, n: P.rows.map(w => w.shots.length) };
    };
  for (const [harms, want] of [
    [
      [1, 1, 1, 0],
      [1, 1, 1],
    ],
    [
      [1, 1, 1, 1],
      [2, 1, 1],
    ],
    [
      [2, 2, 1, 1],
      [2, 2, 2],
    ],
    [
      [2, 2, 2, 2],
      [3, 3, 2],
    ],
  ]) {
    const { P, n } = hits(harms);
    ck(
      `${harms.join('+')} HARMs on 3 SAMs: ${want.join(' ')} hits`,
      n
        .slice()
        .sort((a, b) => b - a)
        .join() == want.join(),
      n
    );
    ck(
      '...15 s or more between two impacts on a SAM',
      P.rows.every(w => w.shots.every((z, i) => !i || z.imp - w.shots[i - 1].imp >= MIN_IMPACT_S * 1000 - 1))
    );
  }
  // a launch over the SAM: your route crosses it, the package late (EvilIron Mudhen 7: 0.2 nm, 1 s before the impact)
  const over = route(5, 480, T0 - 400000),
    V = base({ sead: { wps: over, n: 1, harms: [2] }, act: [over, viper], shot: shot(40, 40) }).rows[0],
    near = z => Math.hypot(z.launch.x - 5, z.launch.y - 60) / 1.852;
  ck(
    'no launch at less than 5 nm from the SAM',
    V.shots.length > 0 && V.shots.every(z => near(z) >= MIN_LAUNCH_NM),
    V.shots.map(near)
  );
  const low = base({ sead: { wps: route(-20, 450, T0 + 20000), n: 1, harms: [1] }, shot: shot(4.9, 9) }).rows[0];
  ck('in range only at less than 5 nm: no shot', low.noShot && !low.shots.length);
}
// only launches that can be flown: in range, the SAM ahead of the 3-9 line; else the nearest time with one, the radar on at the impact
const rel = a => Math.abs(((((a + 180) % 360) + 360) % 360) - 180),
  ahead = z => rel(z.launch.brg - z.launch.hdg) <= 90;
const F = base({ shot: shot(14), sead: { wps: route(-20, 450, T0 - 20000), n: 2, harms: [1, 1] } }).rows[0];
ck(
  'out of range at 85%: moved to the nearest time in range (later)',
  F.shots[0].launch.ok && F.shots[0].launch.near > 0 && F.shots[0].imp > F.t85 && F.shots.every(ahead),
  F.shots[0].launch
);
ck(
  '...the time before that launch is not covered',
  F.gaps.length == 1 && F.gaps[0].t0 == F.tin && F.gaps[0].t1 == F.shots[0].launch.t
);
const F2 = base({ shot: shot(8) }).rows[0];
ck(
  'never in range: no shot, all of its time not covered',
  F2.noShot && !F2.noHarm && !F2.shots.length && F2.openMs > 0 && !F2.covMs && !F2.hitMs
);
{
  const wp = route(-6, 480, T0 - 400000), // past the SAM when the package is at 85%
    B = base({ sead: { wps: wp, n: 1, harms: [1] }, act: [wp, viper], shot: shot(40, 40) }).rows[0];
  ck(
    'your flight past the SAM: the launch before it, the SAM ahead',
    B.shots.length == 1 && ahead(B.shots[0]) && B.shots[0].launch.ok
  );
  const gone = route(-6, 480, T0 - 400000, 70, 200), // it takes off past the SAM: always behind
    N = base({ sead: { wps: gone, n: 1, harms: [1] }, act: [gone, viper], shot: shot(60, 60) }).rows[0];
  // in range only after the package has left, the SAM still on for your own flight: a HARM then protects nobody
  const slow = route(-6, 300, T0 + 100000),
    U = base({ sead: { wps: slow, n: 1, harms: [1] }, act: [slow, viper], shot: shot(6, 6) }).rows[0];
  ck(
    'in range only when the package is out of the ring: no shot',
    U.noShot && !U.shots.length,
    U.shots.map(z => z.imp - U.tout)
  );
  ck('...always behind you: no shot', N.noShot && !N.shots.length && !N.covMs);
}
// the sort among the aircraft: the first HARM of each SAM
const S2 = [
  { id: 'a', x: 5, y: 60, rng: 25, name: 'SA-6' },
  { id: 'b', x: -6, y: 90, rng: 20, name: 'SA-3' },
  { id: 'c', x: 8, y: 100, rng: 12, name: 'SA-8' },
];
const pkg = r => r.shots.find(z => z.kind == 'pkg'), // the first HARM for the protected flights
  first = p => Object.fromEntries(p.rows.map(r => [r.id, pkg(r) ? pkg(r).seat : null]));
const pr = base({ sams: S2, sead: { wps: route(-20, 450, T0 + 20000), n: 2, harms: [2, 2] } });
ck(
  'Priority: the first reached to the lead, the next to #2, then the lead again',
  JSON.stringify(first(pr)) == '{"a":0,"b":1,"c":0}',
  first(pr)
);
const az = first(base({ sams: S2, sort: 'az', sead: { wps: route(0, 450, T0 + 20000), n: 2, harms: [2, 2] } }));
ck(
  'Azimuth: the SAMs left of your route to #1 (SA-3), right to #2 (SA-6, SA-8)',
  az.b === 0 && az.a === 1 && az.c === 1,
  az
);
const hd = base({
  sams: S2,
  seat: { c: 1 },
  sead: { wps: route(-20, 450, T0 + 20000), n: 2, harms: [2, 2] },
}).rows.find(z => z.id == 'c');
ck('a seat chosen by hand stays', hd.shots[0].seat === 1 && hd.shots[0].hand);
const cap = base({ sams: S2, sead: { wps: route(-20, 450, T0 + 20000), n: 2, harms: [1, 1] } }).rows;
ck('one HARM each: the third SAM has none', cap[2].shots.length == 0 && cap[2].noHarm);
ck(
  '...and it is not covered: all the time of the protected flight inside its ring',
  cap[2].gaps.reduce((t, g) => t + g.t1 - g.t0, 0) == cap[2].need.reduce((t, v) => t + v[1] - v[0], 0) &&
    cap[2].gaps.length > 0
);
const sk = base({ sams: S2, skip: { a: true }, sead: { wps: route(-20, 450, T0 + 20000), n: 2, harms: [1, 1] } }).rows;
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
  sead: {
    wps: [...route(-20, 450, T0 - 60000, 0, 90), { x: -18, y: 0, z: 2500, arr: T0 + 900000, act: 0 }],
    n: 1,
    harms: [3],
  },
  sams: [
    { id: 'in', x: 3, y: 50, rng: 25, name: 'IN', telar: 4 },
    { id: 'out', x: 25, y: 45, rng: 25, name: 'OUT', telar: 4 },
  ],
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
// what comes first (user, 2026-12-23): in each ring the first HARM is for the flight that is the first at 85%, yours or a protected one, in POS and in HAD; the
// one for the package comes after yours, when one is left; one HARM for each SAM before the second ones
{
  const lead = route(2, 480, T0 - 120000), // 2 minutes ahead of the package, over the SAM: as BMS plans a SEAD flight
    A = o => base({ sead: { wps: lead, n: 2, harms: [2, 2] }, act: [lead, viper], shot: shot(40, 40), ...o });
  for (const [name, o] of [
    ['POS', { mode: 'pos', refs: [{ n: 57, x: 5, y: 60, ppt: true }] }],
    ['HAD', { mode: 'had' }],
  ]) {
    const r = A(o).rows[0],
      z = pkg(r),
      w = r.shots[0];
    ck(
      name + ': your flight is the first at 85%: the first HARM arrives then, launched outside the ring',
      r.own != null &&
        Math.abs(Math.hypot(posAt(timed(lead), r.own).x - 5, posAt(timed(lead), r.own).y - 60) - 21.25) < 0.1 &&
        w.kind == 'own' &&
        Math.abs(w.imp - r.own) < 1 &&
        w.launch.margin > 0 &&
        r.ownBy === w &&
        r.hitAt == w.imp,
      [w.kind, w.imp - r.own, w.launch.margin]
    );
    ck(name + ': it has no number and a key of its own', w.k === 0 && w.key == 'a#own' && z.k >= 1 && z.key == 'a');
    ck(
      name + ': the one for the package after it, every SAM ahead at the launch',
      z.imp > w.imp && r.shots.every(ahead)
    );
  }
  const P1 = A({ sead: { wps: lead, n: 1, harms: [1] } }).rows[0];
  ck(
    'one HARM: it is for your flight, the first at 85%',
    P1.shots.length == 1 && P1.shots[0].kind == 'own' && !P1.noHarm
  );
  const P2 = A({
    sams: [SA6, { id: 'b', x: -4, y: 100, rng: 18, name: 'SA-3' }],
    sead: { wps: lead, n: 2, harms: [1, 1] },
  });
  ck(
    'two SAMs, two HARMs: one each',
    P2.rows.every(r => r.shots.length == 1 && r.shots[0].kind == 'own')
  );
  const P3 = A({ seat: { 'a#own': 1 } }).rows[0].shots.find(z => z.kind == 'own');
  ck('a seat chosen by hand for the HARM of your flight stays', P3 && P3.hand && P3.seat === 1);
  const late = route(2, 480, T0 + 60000),
    P4 = A({ sead: { wps: late, n: 2, harms: [2, 2] }, act: [late, viper] }).rows[0];
  ck(
    'your flight behind the protected one: the first HARM is for the package, at its 85%',
    P4.own === null &&
      P4.ownBy === null &&
      P4.shots.every(z => z.kind != 'own') &&
      Math.abs(P4.shots[0].imp - P4.t85) < 1
  );
  const near = route(2, 480, T0 - 10000),
    P5 = A({ sead: { wps: near, n: 2, harms: [1, 1] }, act: [near, viper] }).rows[0];
  ck(
    'your flight 10 s ahead: yours first, then the one for the package 15 s after it',
    P5.shots.length == 2 &&
      P5.shots[0].kind == 'own' &&
      P5.shots[1].kind == 'pkg' &&
      P5.shots[1].imp - P5.shots[0].imp >= 14999 &&
      P5.shots[1].imp - P5.shots[0].imp < 20000,
    P5.shots.map(z => z.imp - P5.t85)
  );
  // the time order takes both: a SAM that the package reaches first and a farther one that you reach first; one HARM: the one reached first
  const wide = [...route(2, 480, T0 + 30000, 0, 40), ...route(60, 900, T0 + 330000, 100, 160)],
    T1 = A({
      sams: [SA6, { id: 'b', x: 62, y: 150, rng: 18, name: 'SA-3' }],
      prot: [{ key: 'v', name: 'Viper 2', wps: [...viper, { x: 60, y: 200, z: 2500, arr: T0 + 1200000, act: 0 }] }],
      sead: { wps: wide, n: 1, harms: [1] },
      act: [],
    }).rows;
  ck(
    'one HARM, two SAMs: the ring reached first gets it',
    T1[0].id == 'a' && T1[0].shots.length == 1 && T1.slice(1).every(r => !r.shots.length)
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
  // without the switch: the impact at 85% of the protected flight as long as the SAM is ahead at the launch
  const q2 = pkg(base(o2).rows[0]);
  ck(
    '...without it: the impact not before 85% of the protected flight when it can, launched inside, flagged',
    q2 && q2.launch.inside && q2.imp > q.imp && ahead(q2),
    q2 && { inside: q2.launch.inside }
  );
}
console.log(bad ? `run-sead.mjs: ${bad} of ${n} FAILED` : `run-sead.mjs: OK - ${n} checks`);
process.exit(bad ? 1 : 0);
