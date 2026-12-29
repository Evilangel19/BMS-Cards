// The ground under an attack (core/terrclear.js, 1.5.0-beta.29): the points of the path the A-G page draws, the clearance over a made-up terrain, the
// line of the page and of the cards, the checks of core/agrules.js. Made-up attacks, no campaign.
import {
  groundPoints,
  groundClear,
  groundLine,
  groundKey,
  phaseName,
  TERR_MIN_FT,
  STEP_FT,
} from '../app/js/core/terrclear.js';
import { computePopup, popupSide } from '../app/js/core/popup.js';
import { computeHadb, computeToss } from '../app/js/core/strike.js';
import { agChecks } from '../app/js/core/agrules.js';

let n = 0,
  bad = 0;
const ck = (name, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name);
  }
};
const T = { n: 0, e: 0 },
  near = (a, b, d) => Math.hypot(a.n - b.n, a.e - b.e) <= d;

// the pop-up of the page with its first values: the path in the order flown, as the page gives it (weaponspage.js groundOf)
const P0 = computePopup(T, T, { heading: 360 });
const popPlan = r => [
  ['ingress', [r.vrp, r.pup]],
  ...(r.firstArc ? [['ingress', r.firstArc]] : []),
  ['climb', [r.climbStart, r.pdp]],
  ['pull', r.arc],
  ['dive', [r.map, r.release]],
];
const popO = (r, escape = null) => ({
  kind: 'popup',
  T,
  attack: r.v.attackHeading,
  plan: popPlan(r),
  side: popupSide(r).segs,
  escape,
});
const pts = groundPoints(popO(P0));
ck('the minimum is 100 ft (AFMAN 11-2F-16 Vol 1, Table 6.1)', TERR_MIN_FT == 100);
ck('the points: from the VRP to the release', near(pts[0], P0.vrp, 1) && near(pts[pts.length - 1], P0.release, 1));
ck(
  'the points: no more than about 100 m apart',
  pts.every((p, i) => !i || Math.hypot(p.n - pts[i - 1].n, p.e - pts[i - 1].e) <= STEP_FT + 1)
);
ck(
  'the approach: level at the ingress altitude',
  pts.filter(p => p.k == 'ingress').every(p => Math.abs(p.alt - P0.v.ingressAltitude) < 0.5)
);
{
  const s = popupSide(P0).segs,
    climb = s.find(z => z[0] == 'climb')[1],
    pup = pts.find(p => p.k == 'climb');
  ck(
    'the start of the climb: at the PUP, at the x of the side view',
    near(pup, P0.pup, 1) && Math.abs(pup.x - climb[0][0]) < 1
  );
  ck(
    'the approach: x before the PUP by the distance flown',
    Math.abs(pts[0].x - (climb[0][0] - Math.hypot(P0.vrp.n - P0.pup.n, P0.vrp.e - P0.pup.e))) < 1
  );
  const last = pts[pts.length - 1];
  ck('the release: at the release altitude', Math.abs(last.alt - P0.v.releaseAltitude) < 1);
  ck(
    'x grows along the path',
    pts.every((p, i) => !i || p.x >= pts[i - 1].x - 1)
  );
}

// the terrain: a hill of height h over the target ground (500 ft MSL) within r ft of a point, else the target ground
const hill =
  (c, r, h, base = 500) =>
  p =>
    Math.hypot(p.n - c.n, p.e - c.e) <= r ? base + h : base;
const H = f => pts.map(f);

// flat ground: the path is never under the ingress altitude (500 ft over the target)
{
  const c = groundClear(
    pts,
    H(() => 500),
    500
  );
  ck('flat ground: clear', c && !c.bad && Math.abs(c.low.clr - 500) < 1);
  ck('flat ground: no line', groundLine(c, { kind: 'popup', T, pup: P0.pup }) === '');
}
// a hill higher than the attack under the PUP: 900 ft over the target, the ingress is at 500
{
  const c = groundClear(pts, H(hill(P0.pup, 250, 900)), 500),
    l = groundLine(c, { kind: 'popup', T, pup: P0.pup });
  ck('a hill higher than the attack: under the ground', c && c.bad && Math.round(c.low.clr) == -400);
  ck('...the line: the phase, how much, where', /^(Ingress|Climb) 400 ft below the ground, at the PUP$/.test(l));
}
// a lower hill: 300 ft over the target, the attack passes 200 ft over it
{
  const c = groundClear(pts, H(hill(P0.pup, 600, 300)), 500);
  ck('a lower hill: clear by 200 ft', c && !c.bad && Math.round(c.low.clr) == 200);
}
// the limit: exactly 100 ft over the ground is enough, 99 is not
{
  const mid = pts[Math.floor(pts.filter(p => p.k == 'ingress').length / 2)],
    c1 = groundClear(pts, H(hill(mid, 200, 400)), 500),
    c2 = groundClear(pts, H(hill(mid, 200, 401)), 500),
    l2 = groundLine(c2, { kind: 'popup', T, pup: P0.pup });
  ck('the limit: 100 ft over the ground is not red', c1 && !c1.bad && Math.round(c1.low.clr) == 100);
  ck('the limit: 99 ft over the ground is red', c2 && c2.bad && Math.round(c2.low.clr) == 99);
  ck('...the line says how little', /^Ingress only 99 ft above the ground, \d+\.\d NM from the target$/.test(l2));
}
// the clearance in whole feet: 99.6 ft is 100 ft (not red), 0.3 ft is at ground level
{
  const mid = pts[3],
    c1 = groundClear(
      pts,
      H(p => (p === mid ? 500 + 400.4 : 500)),
      500
    ),
    c2 = groundClear(
      pts,
      H(p => (p === mid ? 500 + 499.7 : 500)),
      500
    );
  ck('99.6 ft over the ground: 100 ft, not red', c1 && !c1.bad);
  ck(
    '0.3 ft over the ground: at ground level',
    c2 && c2.bad && /^Ingress at ground level, /.test(groundLine(c2, { kind: 'popup', T, pup: P0.pup }))
  );
}
// the terrain not known: no check (no warning and nothing that says clear)
{
  const h = H(() => 500);
  h[5] = null;
  ck('a point not known: no answer', groundClear(pts, h, 500) === null);
  ck(
    'the target not known: no answer',
    groundClear(
      pts,
      H(() => 500),
      null
    ) === null
  );
  ck('no heights at all: no answer', groundClear(pts, null, 500) === null);
  ck('no answer: no line', groundLine(null, { kind: 'popup', T }) === '');
}
// the sea: negative heights count as 0 ft, as the attack
{
  const c = groundClear(
    pts,
    H(() => -41),
    -41
  );
  ck('the sea: clear by the ingress altitude', c && !c.bad && Math.abs(c.low.clr - 500) < 1);
}
// the escape after the release: a hill past the target
{
  const esc = [
      [-2000, 2000],
      [-1000, 1700],
      [0, 1600],
      [1000, 1700],
    ],
    P = groundPoints(popO(P0, esc)),
    c = groundClear(
      P,
      P.map(p => (p.k == 'escape' && p.x >= 0 ? 500 + 1650 : 500)),
      500
    );
  ck('the escape: after the release, along the attack line', P.filter(p => p.k == 'escape').length == 4);
  ck(
    'the escape over a hill past the target: red, named',
    c &&
      c.bad &&
      /^Escape 50 ft below the ground, 0\.0 NM from the target$/.test(groundLine(c, { kind: 'popup', T, pup: P0.pup }))
  );
}
// the names of the phases, as the page draws them
ck(
  'the arc: pull-down, roll-in, pull-up',
  phaseName('pull', 'popup') == 'Pull-down' &&
    phaseName('pull', 'hadb') == 'Roll-in' &&
    phaseName('pull', 'toss') == 'Pull-up'
);
// the key: the places only; another path, another key
{
  const P1 = computePopup(T, T, { heading: 360, ingressAltitude: 1500 }),
    k0 = groundKey(pts),
    k1 = groundKey(groundPoints(popO(P1)));
  ck('the key: the same path, the same key', groundKey(groundPoints(popO(P0))) === k0);
  ck('the key: another ingress altitude moves the PUP, another key', k0 !== k1);
}
// raising the ingress altitude clears a ridge under the approach
{
  const ridge = p => (p.n < -15000 && p.n > -30000 ? 500 + 800 : 500),
    lo = groundClear(pts, pts.map(ridge), 500),
    P1 = computePopup(T, T, { heading: 360, ingressAltitude: 1000 }),
    q = groundPoints(popO(P1)),
    hi = groundClear(q, q.map(ridge), 500);
  ck('a ridge under the approach: red at 500 ft', lo && lo.bad);
  ck('...clear at 1 000 ft', hi && !hi.bad && Math.round(hi.low.clr) >= 100);
}

// HADB: the roll-in high over the target; along the attack line
{
  const r = computeHadb(T, T, { heading: 360 }),
    P = groundPoints({
      kind: 'hadb',
      T,
      attack: r.v.attackHeading,
      plan: r.draw.segs.filter(z => !['fall', 'egress'].includes(z[0])),
      side: r.vert.segs,
    }),
    c = groundClear(
      P,
      P.map(() => 2000),
      500
    );
  ck('HADB: the points from OA1 to the release', near(P[0], r.oa, 1) && near(P[P.length - 1], r.release, 1));
  ck('HADB: high over a 1 500 ft hill', c && !c.bad && c.low.clr > 5000);
  ck(
    'HADB: the roll-in named',
    /^Roll-in /.test(
      groundLine({ low: { ...P[Math.floor(P.length / 2)], k: 'pull', clr: -10 }, bad: true }, { kind: 'hadb', T })
    )
  );
}
// TOSS: level at 300 ft, a ridge of 500 ft under the line-up
{
  const r = computeToss(T, T, { heading: 360 }),
    P = groundPoints({
      kind: 'toss',
      T,
      attack: r.v.attackHeading,
      plan: r.draw.segs.filter(z => !['fall', 'egress'].includes(z[0])),
      side: r.vert.segs,
    }),
    lu = P.find(p => p.k == 'ingress'),
    c = groundClear(P, P.map(hill(lu, 400, 500)), 500),
    l = groundLine(c, { kind: 'toss', T, pup: r.pup });
  ck('TOSS: the points end at the release', near(P[P.length - 1], r.release, 1));
  ck('TOSS: the line-up level at the ingress altitude', Math.abs(lu.alt - r.v.ingressAltitude) < 1);
  ck(
    'TOSS: a ridge of 500 ft under the line-up at 300 ft: 200 ft under the ground',
    c && c.bad && Math.round(c.low.clr) == -200
  );
  ck('...the line', /^Ingress 200 ft below the ground, \d+\.\d NM from the target$/.test(l));
  // with a turn before the line-up (angle off): the turn is level at the ingress altitude too
  const r2 = computeToss(T, T, { heading: 360, angleOff: 45 }),
    P2 = groundPoints({
      kind: 'toss',
      T,
      attack: r2.v.attackHeading,
      plan: r2.draw.segs.filter(z => !['fall', 'egress'].includes(z[0])),
      side: r2.vert.segs,
    });
  ck('TOSS with a turn: from OA2', near(P2[0], r2.oa2, 1));
  ck(
    'TOSS with a turn: level before the pull-up',
    P2.filter(p => p.x < r2.vert.segs.find(z => z[0] == 'pull')[1][0][0] - 1).every(
      p => Math.abs(p.alt - r2.v.ingressAltitude) < 1
    )
  );
}

// the checks of the page: the slider red, the line and what to change
{
  const g = { line: 'Ingress 400 ft below the ground, at the PUP', slider: 'ingressAltitude', label: 'Ingress alt.' },
    a = agChecks({ mode: 'popup', v: { releaseSpeed: 520, releaseAltitude: 2000 }, elev: 500, base: null, ground: g }),
    h = agChecks({
      mode: 'hadb',
      v: { releaseSpeed: 520, releaseAltitude: 12000 },
      elev: 500,
      base: null,
      ground: { ...g, slider: 'releaseAltitude', label: 'Release alt.' },
    }),
    none = agChecks({
      mode: 'popup',
      v: { releaseSpeed: 520, releaseAltitude: 2000 },
      elev: 500,
      base: null,
      ground: null,
    });
  ck('the check: Ingress alt. red with the line', a.flags.ingressAltitude == g.line);
  ck(
    'the check: one line, then what to change',
    a.list.length == 1 &&
      a.list[0] ==
        'Ingress 400 ft below the ground, at the PUP. Keep 100 ft or more above the ground: raise Ingress alt. or change the Heading.'
  );
  ck('HADB: Release alt. red', h.flags.releaseAltitude == g.line && /raise Release alt\./.test(h.list[0]));
  ck('no ground line: nothing', !none.flags.ingressAltitude && none.list.length == 0);
}

// 1.5.0-beta.83: a point with its own least clearance (the line of sight of a Maverick, 0 ft) and its line
{
  const P = [
    { n: 0, e: 0, x: -3000, alt: 1000, k: 'dive' },
    { n: 0, e: 0, x: -1000, alt: 300, k: 'los', min: 0 },
  ];
  const a = groundClear(P, [500, 250], 0),
    b = groundClear(P, [500, 350], 0);
  ck('line of sight: 50 ft over the ground is enough (least 0 ft)', a && !a.bad);
  ck('line of sight: under the ground, the los point', b && b.bad && b.low.k == 'los' && b.min == 0);
  const L = groundLine(b, { kind: 'popup', T: { n: 0, e: 0 } });
  ck('line of sight: the line ' + L, /^The ground hides the target from the launch point/.test(L));
  const ag = agChecks({
    mode: 'popup',
    v: { releaseAltitude: 2000, diveAngle: 20, releaseSpeed: 450 },
    ground: { line: L, slider: 'mAlt', label: 'Launch alt.' },
  });
  ck(
    'line of sight: Launch alt. red, one line without the 100 ft rule',
    ag.flags.mAlt == L && ag.list.some(x => x == L + '.') && !ag.list.some(x => /Keep 100/.test(x))
  );
}

console.log(`terrclear: ${n - bad}/${n} passed`);
if (bad) process.exit(1);
