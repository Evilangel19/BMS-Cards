// A-G > Strike (core/rwyatk.js): runway sections, taxiway runs, the aim list, the stick, the hits, the automatic settings and the checks.
// Made-up airbase: a runway 8 200 x 150 ft along the east axis in 4 sections (THR, Section, Section, THR), one taxiway parallel to it.
import {
  isHighDrag,
  isRocket,
  directHits,
  runwaysOf,
  taxiwaysOf,
  aimList,
  rwyName,
  attackHeading,
  stick,
  hitsOf,
  autoSettings,
  strikeChecks,
  dtcRows,
  vipHeading,
  strikePath,
  pathPoints,
  threatsOn,
  pathChecks,
  formMember,
  memberTot,
  pathTimes,
  splitChecks,
  splitPoint,
  splitLeg,
  CROSS_ANGLE,
  fillet,
  turnTo,
} from '../app/js/core/rwyatk.js';
let n = 0,
  bad = 0;
const ck = (name, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name);
  }
};
const near = (a, b, t = 1) => Math.abs(a - b) <= t;
const FT_KM = 3280.84,
  km = ft => ft / FT_KM;
// the damage of a runway section in BMS 4.38 (FCD): 500 HP, penetration 50 %, high explosive 30 %, heave 200 %
const DAM = { 1: 50, 2: 30, 3: 200 },
  sec = (name, eFt) => ({ name, hp: 500, dam: DAM, x: km(eFt), y: 0 });

// high drag names of the WCD
ck(
  'Snakeye, ballute and runway bombs are high drag',
  ['Mk-82 SE', 'Mk-82 SE Ex', 'Mk-84 AIR', 'BLU-107/B', 'BAP-100', 'BetAB-500ShP'].every(isHighDrag)
);
ck(
  'low drag bombs are not high drag',
  !['Mk-82', 'Mk-84', 'GBU-12B/B /HE', 'CBU-87/B CEM', 'BLU-109/B'].some(isHighDrag)
);
ck('rocket bombs', isRocket('BLU-107/B') && isRocket('BAP-100') && !isRocket('Mk-82 SE'));
ck(
  'RBK-500/BetAB is a cluster: not a runway bomb (beta.73)',
  !isHighDrag('RBK-500/BetAB') && !isRocket('RBK-500/BetAB') && isHighDrag('BetAB-500ShP')
);
// direct hits: hp / (strength x Dam_% / 100), rounded up
ck('BLU-107 (434, heave): 1 hit', directHits(500, 434, 3, DAM) === 1);
ck('Mk-82 (333, HE): 6 hits (99.9 a hit)', directHits(500, 333, 2, DAM) === 6);
ck('Mk-84 (465, HE): 4 hits', directHits(500, 465, 2, DAM) === 4);
ck('BLU-109 (650, penetration): 2 hits', directHits(500, 650, 1, DAM) === 2);
ck(
  'no damage: no number',
  directHits(300, 434, 3, { 1: 0, 2: 0, 3: 0 }) === null && directHits(0, 434, 3, DAM) === null
);

// the runway: corners [x, y] km, end A 09 (heading 090), end B 27
const air = {
  rwy: [
    {
      c: [
        [km(-4100), km(-75)],
        [km(4100), km(-75)],
        [km(4100), km(75)],
        [km(-4100), km(75)],
      ],
      ends: [
        { n: 27, dir: 270 },
        { n: 9, dir: 90 },
      ],
    },
  ],
  taxi: [
    [
      [km(-3000), km(600)],
      [km(0), km(600)],
      [km(3000), km(600)],
    ],
  ],
};
const feats = [
  sec('Runway THR 09', -3075),
  sec('Runway Section', -1025),
  sec('Runway Section', 1025),
  sec('Runway THR 27', 3075),
  { name: 'Runway QFU XX', hp: 100, dam: DAM, x: km(-3900), y: 0 },
  { name: 'Taxiways', hp: 300, dam: { 1: 0, 2: 0, 3: 0 }, x: 0, y: km(600) },
];
const rw = runwaysOf(air, feats);
ck('one runway, 8 200 x 150 ft', rw.length == 1 && near(rw[0].len, 8200) && near(rw[0].wid, 150));
ck('end A is 09, the axis points east', rw[0].ends[0] == '09' && rw[0].ends[1] == '27' && near(rw[0].u.e, 1, 1e-6));
ck(
  '4 sections of 2 050 ft, the QFU sign left out',
  rw[0].secs.length == 4 && rw[0].secs.every(q => near(q.b - q.a, 2050, 1))
);
const tx = taxiwaysOf(air, feats, rw);
ck('one taxiway run of 6 000 ft, straight through the middle point', tx.length == 1 && near(tx[0].len, 6000));
ck('the taxiway of "Taxiways" takes no damage', tx[0].immune === true);
const L = aimList(rw, tx);
ck(
  'aim list: the runway sections first, then the taxiway',
  L.map(q => q.label).join('|') == 'THR 09|Section 1|Section 2|THR 27|Taxiway 1'
);
ck('a section aim is in its middle', near(L[1].o.e, -1025) && near(L[1].o.n, 0));
// two parallel runways with the same ends: L and R
const two = runwaysOf({ rwy: [air.rwy[0], { ...air.rwy[0], c: air.rwy[0].c.map(([x, y]) => [x, y + km(1500)]) }] }, []);
ck(
  'parallel runways: the north one is on the left landing on 09',
  rwyName(two, 1) == 'RWY 09L/27R' && rwyName(two, 0) == 'RWY 09R/27L'
);

// the attack along the runway from end A: heading 090, 12 bombs over Section 1
const hdg = attackHeading(L[1], 0, false);
ck('attack heading along the axis', near(hdg, 90, 1e-6) && near(attackHeading(L[1], 30, true), 300, 1e-6));
const A = autoSettings({ aim: L[1], angle: 0, bombs: 12, pair: false, speedKt: 520, fallT: 5.6 });
ck(
  'auto: 12 pulses, spacing 2 050 / 12 rounded down (each bomb in the middle of its share)',
  A.pulses == 12 && A.sp == 170 && !A.short
);
ck('auto: AD 10 % of the fall, 0.55 s', near(A.ad, 0.55, 1e-9));
const S = stick(L[1], hdg, A.pulses, A.sp, false, false);
const H = hitsOf(L, S);
ck('all 12 bombs on Section 1', H.hit.length == 1 && H.hit[0].k == 1 && H.hit[0].n == 12 && H.off == 0);
// at 30° the stick stays inside 90 % of the width
const A30 = autoSettings({ aim: L[1], angle: 30, bombs: 6, pair: false, speedKt: 520, fallT: 5.6 });
const S30 = stick(L[1], attackHeading(L[1], 30, false), A30.pulses, A30.sp, false, false);
ck(
  '30°: rack floor 60 ft, all 6 on the runway, short of the section',
  A30.sp == 60 && hitsOf(L, S30).off == 0 && A30.short
);
// a pair: 2 bombs a pulse
const P = autoSettings({ aim: L[1], angle: 0, bombs: 12, pair: true, speedKt: 520, fallT: 5.6 });
ck('pair: 6 pulses of 2', P.pulses == 6 && stick(L[1], hdg, P.pulses, P.sp, true, false).length == 12);
// First bomb: the stick starts at the near edge of the aim
const F = stick(L[1], hdg, 4, 400, false, true);
ck('first bomb at the west edge of Section 1', near(F[0].e, -2050 + 30, 1) && F[3].e > F[0].e);
// a long stick from the middle of the runway spills over two sections
const W = hitsOf(L, stick(L[1], hdg, 12, 400, false, false));
ck('a 4 400 ft stick hits three sections', W.hit.length == 3 && W.hit.reduce((s, h) => s + h.n, 0) == 12);

// the checks
const base = {
  weapon: 'BLU-107/B',
  alt: 500,
  kt: 520,
  ad: 0.55,
  fallT: 5.6,
  sp: 180,
  pulses: 12,
  offRwy: 0,
  hits: [{ label: 'Section 1', n: 12, need: 1 }],
  short: false,
  base: null,
  fragMra: null,
};
const red = o => strikeChecks({ ...base, ...o }).filter(c => c[1]).length;
ck('BLU-107 inside the TO: no red line', red({}) == 0);
ck('BLU-107 at 1 200 ft: red', red({ alt: 1200 }) == 1);
ck('arming delay 1.0 s: red', red({ ad: 1 }) == 1);
ck('rack interval: 50 ft at 520 KTAS is red', red({ sp: 50 }) == 1);
ck('cloud base 1 200 ft: red (AFMAN 1 500 ft for a level delivery)', red({ base: 1200 }) == 1);
ck('fragments above the release: red', red({ weapon: 'Mk-82 SE', fragMra: 600 }) == 1);
ck('no hit: red', red({ hits: [] }) == 1);
ck(
  'fewer hits than needed and an immune taxiway: amber lines',
  strikeChecks({
    ...base,
    weapon: 'Mk-82 SE',
    hits: [
      { label: 'THR 09', n: 3, need: 6 },
      { label: 'Taxiway 1', n: 2, immune: true },
    ],
  })
    .map(c => c[0])
    .filter(t => /3 of the 6|no damage/.test(t)).length == 2
);
ck('the BLU-107: no Estimated line (beta.77, user)', !strikeChecks(base).some(c => /Estimated/.test(c[0])));
ck(
  'the fall: Mk-82 SE and AIR measured, the others Estimated (beta.72)',
  !strikeChecks({ ...base, weapon: 'Mk-82 SE' }).some(c => /Estimated/.test(c[0])) &&
    !strikeChecks({ ...base, weapon: 'Mk-82 AIR' }).some(c => /Estimated/.test(c[0])) &&
    strikeChecks({ ...base, weapon: 'Mk-84 AIR' }).some(c => /Estimated/.test(c[0])) &&
    strikeChecks({ ...base, weapon: 'BAP-100' }).some(c => /Estimated/.test(c[0]))
);
ck(
  'DTC rows',
  dtcRows({ prof: 1, sub: 'CCRP', ftype: 'NSTL', ad1: 0.55, ad2: 0.55, pulses: 12, pair: false, sp: 180 })
    .map(r => r[1])
    .join('|') == '1 · CCRP · NSTL|AD1 0.55 s · AD2 0.55 s|12 pulses · single|180 ft'
);

// beta.64: the path
const bs = stick(L[1], 90, 6, 300, false, false),
  P1 = strikePath({
    aim: L[1],
    bombs: bs,
    hdg: 90,
    fallRange: 3000,
    runIn: 6 * 6076,
    vip: null,
    egHdg: 180,
    egRange: 30000,
    oa2Mode: 'egress',
  });
ck('release: the fall range before the first impact', near(P1.rel.e, bs[0].e - 3000) && near(P1.rel.n, 0));
ck('VRP: the run-in before the release', near(P1.start.e, P1.rel.e - 6 * 6076));
ck('egress: from the last release on its heading', near(P1.oa2.n, -30000) && near(P1.oa2.e, P1.relLast.e));
const vh = vipHeading(L[1], { n: -20000, e: -1025 });
ck(
  'a VIP south of Section 1: heading 000, -90° (to the left of the run from 09)',
  near(vh.hdg, 0, 1e-6) && vh.angle == -90
);
// beta.71: the angle of a VIP keeps its sign, attackHeading gives the heading back (both sides, both ends)
ck(
  'VIP angle with its sign: attackHeading gives back the heading',
  [
    [-20000, -1025],
    [20000, -1025],
    [-8000, -15000],
    [8000, -15000],
    [-8000, 15000],
    [8000, 15000],
  ].every(([n, e]) => {
    const v = vipHeading(L[1], { n, e }),
      h = attackHeading(L[1], v.angle, v.fromB);
    return Math.abs(((((h - v.hdg) % 360) + 540) % 360) - 180) < 0.6;
  })
);
const vw = vipHeading(L[1], { n: 0, e: 20000 });
ck(
  'a VIP east of the runway: run from 27 (heading 270), angle 0',
  near(vw.hdg, 270, 1e-6) && vw.angle == 0 && vw.fromB
);
const pp = pathPoints(P1, k => (k == 'escape' ? 2000 : 500));
ck(
  'path points every 330 ft, no fall, the egress at its altitude',
  pp.length > 100 && pp.every(p => p.k != 'fall') && pp.some(p => p.k == 'escape' && p.alt == 2000)
);
const T = threatsOn(
  P1,
  [
    { name: 'SA-6', n: 3000, e: -20000, ringFt: 5000, min: 550 },
    { name: 'SA-2', n: 50000, e: 50000, ringFt: 10000, min: 300 },
    { name: 'ZSU', n: -20000, e: P1.relLast.e + 1000, ringFt: 8000, min: 0 },
  ],
  k => (k == 'escape' ? 2000 : 500)
);
ck(
  'threats: the SA-6 on the ingress under its floor, the ZSU on the egress, not the SA-2',
  T.length == 2 && T[0].name == 'SA-6' && T[0].k == 'ingress' && T[0].under && T[1].k == 'escape' && !T[1].under
);
const PC = pathChecks({ threats: T, aimFt: 1200, stpt: 7 });
ck(
  'threat lines: amber under the floor, red inside; no line for the aim far from the STPT (beta.79)',
  PC.length == 2 && !PC[0][1] && PC[1][1]
);

// beta.65: the split flight
const SEC = [0, 1, 2, 3],
  ld = { aim: 1, angle: 0, fromB: false };
ck(
  'trail: the next sections, the same run',
  JSON.stringify([1, 2, 3].map(k => formMember('trail', k, ld, SEC))) ==
    JSON.stringify([
      { aim: 2, angle: 0, fromB: false },
      { aim: 3, angle: 0, fromB: false },
      { aim: 0, angle: 0, fromB: false },
    ])
);
ck(
  'abreast: 30° at least, one pass',
  formMember('abreast', 1, ld, SEC).angle == 30 && memberTot('abreast', 3, 20) == 0
);
const ldN = { aim: 1, angle: -10, fromB: false };
ck(
  'abreast with a negative angle: the members stay on the same side (beta.71)',
  formMember('abreast', 1, ldN, SEC).angle == -30 && formMember('abreast', 1, { ...ldN, angle: -50 }, SEC).angle == -50
);
ck(
  'cross with a negative angle: the angles of the members on the same side',
  formMember('cross', 2, ldN, SEC).angle == -25
);
ck(
  'cross: other angles and ends',
  formMember('cross', 1, ld, SEC).angle == 45 &&
    formMember('cross', 1, ld, SEC).fromB === true &&
    memberTot('cross', 2, 15) == 30
);
const pt = pathTimes(P1, 520 * 1.68781, 10, () => 500);
ck(
  'path times: before the release on the ingress, after it on the egress',
  pt[0].t < 10 &&
    pt[pt.length - 1].t > 10 &&
    pt.every((p, i) => !i || p.k != pt[i - 1].k || (p.k == 'ingress' ? p.t >= pt[i - 1].t : p.t >= pt[i - 1].t))
);
// two members on the same track 10 s apart: the second flies over the impacts of the first while the fragments fly
const fr = (r, z, t) => r < 3000 && z < 3000 && t < 26,
  A1 = { name: '#1', pts: pt, imp: bs.map((b, i) => ({ n: b.n, e: b.e, t: 17 + i })), frag: fr },
  A2 = { name: '#2', pts: pathTimes(P1, 520 * 1.68781, 20, () => 500), imp: [], frag: fr },
  A3 = { name: '#3', pts: pathTimes(P1, 520 * 1.68781, 60, () => 500), imp: [], frag: fr };
const SC = splitChecks([A1, A2, A3]).map(c => c[0]);
ck(
  '#2 10 s behind flies into the fragments of #1; #3 50 s behind does not',
  SC.some(t => /^#2 flies into the fragments of #1/.test(t)) && !SC.some(t => /^#3 flies/.test(t))
);
const SC2 = splitChecks([
  { ...A1, frag: null },
  { ...A2, pts: pathTimes(P1, 520 * 1.68781, 11, () => 500) },
]).map(c => c[0]);
ck(
  'two members 1 s apart on the same path: same place, same time',
  SC2.some(t => /pass the same place .* on the /.test(t))
);
// beta.73: the fan from the VIP (a turn point), the time along the legs, the VIP left out of the same-place check
{
  const aimF = { o: { n: 0, e: 0 }, u: { n: 0, e: 1 } },
    bombsF = [{ n: 0, e: 0 }],
    vipF = { n: -60000, e: -30000 },
    pf = strikePath({
      aim: aimF,
      bombs: bombsF,
      hdg: 45,
      fallRange: 3000,
      runIn: 30000,
      vip: vipF,
      egHdg: 45,
      egRange: 18000,
      oa2Mode: 'egress',
      via: [{ n: -2121.3 - 20000 * Math.SQRT1_2, e: -2121.3 - 20000 * Math.SQRT1_2 }],
    }),
    ingF = pf.segs.find(z => z[0] == 'ingress')[1],
    tp = pf.via[0];
  ck(
    'via: the ingress is VIP, the point of via, release; final = the last leg',
    ingF.length == 3 && ingF[0] === pf.start && Math.abs(pf.final - 20000) < 2
  );
  const tf = pathTimes(pf, 800, 100, () => 500, 1000),
    t0 = tf[0].t,
    legs = Math.hypot(tp.n - vipF.n, tp.e - vipF.e) + 20000;
  ck('fan: the time at the VIP is along the two legs', Math.abs(100 - t0 - legs / 800) < 0.5);
  const A2 = { name: '#1', pts: [{ n: vipF.n, e: vipF.e, t: 0, alt: 500 }], imp: [], frag: null },
    B2 = { name: '#2', pts: [{ n: vipF.n + 100, e: vipF.e, t: 1, alt: 500 }], imp: [], frag: null };
  ck(
    'same place: at the common VIP it is not a fault, elsewhere it is',
    splitChecks([A2, B2], vipF).length == 0 && splitChecks([A2, B2]).length == 1
  );
}
// beta.75: the VIP 2 NM or more before the release, the fragments not calculated said
{
  const b75 = {
    weapon: 'Mk-82 SE',
    alt: 500,
    kt: 520,
    ad: 0.3,
    fallT: 6.6,
    sp: 60,
    pulses: 12,
    offRwy: 0,
    hits: [],
    short: false,
    base: null,
    fragMra: 200,
  };
  ck(
    'VIP 1.0 NM before the release: red; 3 NM: nothing',
    strikeChecks({ ...b75, vipRun: 6076 }).some(c => /VIP is 1\.0 NM/.test(c[0]) && c[1]) &&
      !strikeChecks({ ...b75, vipRun: 3 * 6076 }).some(c => /VIP/.test(c[0]))
  );
  ck(
    'Mk-81 SE (no fragment data): an amber line; BLU-107: none',
    strikeChecks({ ...b75, weapon: 'Mk-81 SE', fragMra: null }).some(
      c => /Fragments not calculated for the Mk-81 SE/.test(c[0]) && !c[1]
    ) && !strikeChecks({ ...b75, weapon: 'BLU-107/B', fragMra: null }).some(c => /Fragments not/.test(c[0]))
  );
}
// beta.76: the split from a common PUP; the last member of a cross extends and crosses; the final run 2 NM; the common leg in the checks
{
  const st0 = { n: -40000, e: 0 },
    a0 = { n: 0, e: 0 },
    P = splitPoint(st0, a0, 4 * 6076.12);
  ck(
    'PUP: on the line from the start to the aim of #1, 4 NM from it',
    Math.abs(P.n + 4 * 6076.12) < 1 && Math.abs(P.e) < 1 && !P.atStart
  );
  ck(
    'PUP: past the start it stays at the start',
    splitPoint(st0, a0, 50000).atStart && splitPoint(st0, a0, 50000).n == st0.n
  );
  const aR = { n: 0, e: 3000 },
    d = splitLeg(st0, P, aR, false),
    x = splitLeg(st0, P, aR, true);
  ck(
    'direct: the heading from the PUP to the aim, via the PUP only',
    d.via.length == 1 && Math.abs(d.hdg - (Math.atan2(3000, 4 * 6076.12) * 180) / Math.PI) < 0.01
  );
  const q = x.via[1];
  ck(
    'cross (beta.77): by default the last member flies from the PUP to the start of its final, 3.5 NM before its aim on a heading 45° right of the run-in, from the left',
    x.via.length == 2 &&
      q.e < 0 &&
      Math.abs(x.hdg - CROSS_ANGLE) < 0.01 &&
      Math.abs(Math.hypot(aR.n - q.n, aR.e - q.e) - 3.5 * 6076.12) < 1 &&
      x.off < 0 &&
      x.dist > 0
  );
  const xs = splitLeg(st0, P, aR, true, { off: -60, dist: 12000, hdg: 45 }),
    q2 = xs.via[1],
    t2 = xs.via[2];
  ck(
    'cross set: the leg after the PUP at 60° left, 12 000 ft, then north, a 45° intercept onto the final (045°), not nearer than 2.6 NM',
    xs.via.length == 3 &&
      Math.abs(Math.hypot(q2.n - P.n, q2.e - P.e) - 12000) < 1 &&
      Math.abs((((Math.atan2(t2.e - q2.e, t2.n - q2.n) * 180) / Math.PI + 360) % 360) - 0) < 1 &&
      Math.hypot(aR.n - t2.n, aR.e - t2.e) >= 2.6 * 6076.12 - 1
  );
  // the turns: a corner made an arc (the ends kept), the egress turning then straight to OA2
  const F = fillet(
    [
      { n: 0, e: 0 },
      { n: 20000, e: 0 },
      { n: 20000, e: 20000 },
    ],
    5000
  );
  ck(
    'fillet: the corner is an arc of radius 5 000 ft, the ends stay',
    F.length > 5 && F[0].n == 0 && F[F.length - 1].e == 20000 && F.every(p => !(p.n == 20000 && p.e == 0))
  );
  const T = turnTo({ n: 0, e: 0 }, 0, { n: 20000, e: 20000 }, 8000),
    hz = (a, b) => ((Math.atan2(b.e - a.e, b.n - a.n) * 180) / Math.PI + 360) % 360;
  ck(
    'turnTo: an arc from the heading, then straight to the point',
    T.length > 4 && Math.abs(hz(T[0], T[1]) - 0) < 10 && T[T.length - 1].n == 20000
  );
  const sp = strikePath({
    aim: { o: { n: 0, e: 0 } },
    bombs: [{ n: 0, e: 0 }],
    hdg: 90,
    fallRange: 3000,
    runIn: 30000,
    vip: null,
    egHdg: 180,
    egRange: 30000,
    oa2Mode: 'egress',
    turnR: 8000,
  });
  ck(
    'strikePath: the egress with a turn is more than two points and ends at OA2',
    sp.segs.find(z => z[0] == 'escape')[1].length > 3
  );
  // 1.5.0-beta.103 (user): a high release speed made the turn too wide for OA2, and the egress was one straight line: OA2 goes out along its bearing
  {
    const at = (R, th, rg = 9000) => {
        const q = strikePath({
            aim: { o: { n: 0, e: 0 } },
            bombs: [{ n: 0, e: 0 }],
            hdg: 90,
            fallRange: 3000,
            runIn: 30000,
            vip: null,
            egHdg: 90 + th,
            egRange: rg,
            oa2Mode: 'egress',
            turnR: R,
          }),
          P = q.segs.find(z => z[0] == 'escape')[1],
          d = Math.hypot(q.oa2.n - q.relLast.n, q.oa2.e - q.relLast.e);
        return {
          q,
          P,
          d,
          b: hz(q.relLast, q.oa2),
          end: Math.hypot(P[P.length - 1].n - q.oa2.n, P[P.length - 1].e - q.oa2.e),
          h0: hz(P[0], P[1]),
        };
      },
      bad = [];
    for (const R of [4000, 9000, 14000, 20000])
      for (const th of [-150, -90, -45, -20, 20, 45, 90, 150]) {
        const a = at(R, th);
        if (!(
          a.P.length > 3 &&
          a.end < 1 &&
          Math.abs(a.b - ((90 + th + 360) % 360)) < 0.1 &&
          Math.abs(a.h0 - 90) < 10 &&
          a.d >= 8999
        ))
          bad.push([R, th, a.P.length, Math.round(a.d)].join('/'));
      }
    ck(
      'strikePath: the egress is a turn at every speed, it ends at OA2 on the egress heading ' + bad.slice(0, 4),
      !bad.length
    );
    ck(
      'strikePath: OA2 stays at Egress range when the turn fits',
      Math.abs(at(4000, 45, 30000).d - 30000) < 1 && !at(4000, 45, 30000).q.oa2Out && at(20000, 90).q.oa2Out > 9000
    );
  }
  // its final run crosses the line of a member that runs straight to an aim on the left
  const aL = { n: 0, e: -3000 },
    cr = (p1, p2, p3, p4) => {
      const s1 = (p2.e - p1.e) * (p3.n - p1.n) - (p2.n - p1.n) * (p3.e - p1.e),
        s2 = (p2.e - p1.e) * (p4.n - p1.n) - (p2.n - p1.n) * (p4.e - p1.e),
        s3 = (p4.e - p3.e) * (p1.n - p3.n) - (p4.n - p3.n) * (p1.e - p3.e),
        s4 = (p4.e - p3.e) * (p2.n - p3.n) - (p4.n - p3.n) * (p2.e - p3.e);
      return s1 * s2 < 0 && s3 * s4 < 0;
    };
  ck('cross: the final run of the last member crosses the run of another', cr(q, aR, P, aL));
  const b76 = {
    weapon: 'Mk-82 SE',
    alt: 500,
    kt: 520,
    ad: 0.3,
    fallT: 6.6,
    sp: 60,
    pulses: 6,
    offRwy: 0,
    hits: [{ label: 'S', n: 6, need: 6 }],
    base: null,
    fragMra: 200,
  };
  ck(
    'final run 1.5 NM after the split: red; 3 NM: nothing',
    strikeChecks({ ...b76, finalRun: 1.5 * 6076.12 }).some(
      c => /final run after the split is 1\.5 NM/.test(c[0]) && c[1]
    ) && !strikeChecks({ ...b76, finalRun: 3 * 6076.12 }).some(c => /final run/.test(c[0]))
  );
  const A3 = { name: '#1', pts: [{ n: -20000, e: 0, t: 5, alt: 500 }], imp: [], frag: null },
    B3 = { name: '#2', pts: [{ n: -20000, e: 200, t: 6, alt: 500 }], imp: [], frag: null },
    A4 = { name: '#1', pts: [{ n: -5000, e: 2000, t: 5, alt: 500 }], imp: [], frag: null },
    B4 = { name: '#2', pts: [{ n: -5000, e: 2200, t: 6, alt: 500 }], imp: [], frag: null };
  ck(
    'same place: on the common leg it is not a fault, after the PUP it is',
    splitChecks([A3, B3], [st0, P]).length == 0 && splitChecks([A4, B4], [st0, P]).length == 1
  );
  const I = o => ({ ...o, pts: o.pts.map(p => ({ ...p, k: 'ingress' })) });
  ck(
    'abreast: side by side on the run-in is not a fault, on the release run it is',
    splitChecks([I(A4), I(B4)], [st0, P], true).length == 0 &&
      splitChecks(
        [
          { ...A4, pts: [{ ...A4.pts[0], k: 'attack' }] },
          { ...B4, pts: [{ ...B4.pts[0], k: 'attack' }] },
        ],
        [st0, P],
        true
      ).length == 1
  );
}
console.log(`${n - bad}/${n} rwyatk checks passed`);

process.exit(bad ? 1 : 0);
