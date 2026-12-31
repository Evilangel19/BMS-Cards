// The Smart cards (core/smartcard.js) on made-up data: the contour lines of a cone (closed rings at the right radius, one line per level, the segments
// joined), the peaks of two hills (the highest first, one per hill), the box of a view (the proportions of the drawing, every point inside), the step of
// the lines, the labels that do not cover each other, and an attack card drawn on a context that records (the key box, the references, the contour values,
// the MRA in the side view).
import {
  contours,
  peaks,
  planBox,
  contourStep,
  cutName,
  labeller,
  drawSmartAttack,
  drawSmartText,
  scSide,
  scTerrain,
  aboveTgt,
  mslKey,
  fmt,
} from '../app/js/core/smartcard.js';
import { lettersApart } from '../app/js/core/smarttgt.js';
import { fitSize, fitTwo } from '../app/js/core/cardink.js';
import { checkLines, tafLines, drawSmartCombined } from '../app/js/core/smartcombo.js';
import { cloudCheck, windLevel } from '../app/js/core/smartwx.js';
let n = 0,
  bad = 0;
const ok = (name, c, x) => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x));
  }
};
// a cone 1000 high in the middle of a 41 x 41 grid, 50 per sample down from the top
const N = 41,
  cone = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) cone.push(1000 - 50 * Math.hypot(i - 20, j - 20));
const c500 = contours(cone, N, N, 500);
ok(
  'the 500 line of a cone: one line, closed',
  c500.length == 1 &&
    c500[0].length > 20 &&
    Math.hypot(c500[0][0][0] - c500[0].at(-1)[0], c500[0][0][1] - c500[0].at(-1)[1]) < 1e-6,
  c500.length
);
ok(
  '...on a circle of radius 10 samples',
  c500[0].every(p => Math.abs(Math.hypot(p[0] - 20, p[1] - 20) - 10) < 0.35)
);
ok(
  'no line above the top, none at a level everywhere above',
  contours(cone, N, N, 1200).length == 0 && contours(cone, N, N, -2000).length == 0
);
ok(
  'a gap in the heights (null) breaks no line around it',
  contours(
    cone.map((h, k) => (k == 0 ? null : h)),
    N,
    N,
    500
  ).length == 1
);
// two hills: 3000 and 2000
const hills = [];
for (let j = 0; j < 40; j++)
  for (let i = 0; i < 60; i++)
    hills.push(
      3000 * Math.exp(-((i - 15) ** 2 + (j - 20) ** 2) / 40) + 2000 * Math.exp(-((i - 45) ** 2 + (j - 18) ** 2) / 40)
    );
const P = peaks(hills, 60, 40, 4);
ok(
  'the peaks: one per hill, the highest first',
  P.length == 2 && P[0][0] == 15 && P[0][1] == 20 && P[1][0] == 45 && Math.round(P[0][2]) == 3000,
  P
);
// the box of a view
const pts = [
    { n: 0, e: 0 },
    { n: 10000, e: 30000 },
    { n: -5000, e: 12000 },
  ],
  [e0, e1, n0, n1] = planBox(pts, 436 / 246);
ok(
  'the box: the proportions of the drawing, every point inside with a margin',
  Math.abs((e1 - e0) / (n1 - n0) - 436 / 246) < 1e-9 && pts.every(p => p.e > e0 && p.e < e1 && p.n > n0 && p.n < n1)
);
ok(
  'the step of the lines: 250 / 500 / 1000 / 2000 ft',
  contourStep(800) == 250 && contourStep(2000) == 500 && contourStep(5000) == 1000 && contourStep(9000) == 2000
);
ok('figures with a thin space for the thousands', fmt(12434) == '12 434' && fmt(null) == '--');
// ---- a context that records
const T = [];
const ctx = () =>
  new Proxy(
    {},
    {
      get(o, k) {
        if (k in o) return o[k];
        if (k == 'measureText') return s => ({ width: String(s).length * 7 });
        if (k == 'fillText') return s => T.push(String(s));
        return () => {};
      },
      set(o, k, v) {
        o[k] = v;
        return true;
      },
    }
  );
// labels: the second one at the same place goes elsewhere, a third with no free place left in its box is dropped
const L = labeller(ctx());
T.length = 0;
const a = L.put(100, 100, 'AAAA', { at: [[0, 0]] }),
  b = L.put(100, 100, 'BBBB', {
    at: [
      [0, 0],
      [0, 30],
    ],
  }),
  c = L.put(100, 100, 'CCCC', { at: [[0, 0]] });
ok('labels: placed, moved, dropped when no place is free', a && b && !c && T.join() == 'AAAA,BBBB', T);
// an attack card: a pop-up over a hill with a town and an enemy unit near the path
const FT = 6076.12,
  tgt = { n: 0, e: 0 },
  grid = { e0: -36000, e1: 8000, n0: -18000, n1: 8000, nx: 60, ny: 34, h: [] };
for (let j = 0; j < grid.ny; j++)
  for (let i = 0; i < grid.nx; i++) {
    const e = grid.e0 + ((i + 0.5) / grid.nx) * (grid.e1 - grid.e0),
      nn = grid.n1 - ((j + 0.5) / grid.ny) * (grid.n1 - grid.n0);
    grid.h.push(200 + 2600 * Math.exp(-((e + 15000) ** 2 + (nn - 4000) ** 2) / 2e7));
  }
T.length = 0;
drawSmartAttack(ctx(), {
  title: 'ATK · POP-UP T2',
  right: 'HAMMER 6',
  key: [
    ['TGT', 'STPT 6'],
    ['TOT', '09:25'],
    ['ATK HDG', '339°'],
    ['WPN', '2×MK82'],
    ['PUP', '3.4 NM'],
    ['APEX', '5 298'],
    ['REL', '3 500'],
    ['MRA', '947', true],
  ],
  side: {
    segs: [
      [
        'ingress',
        [
          [-34000, 500],
          [-20000, 500],
        ],
      ],
      [
        'climb',
        [
          [-20000, 500],
          [-15000, 4385],
        ],
      ],
      [
        'dive',
        [
          [-9000, 4900],
          [-5600, 3500],
        ],
      ],
      [
        'fall',
        [
          [-5600, 3500],
          [0, 0],
        ],
      ],
    ],
    marks: [[-20000, 500]],
    labels: [[-20000, 500, 'PUP 30°']],
    line: { h: 947, label: 'MRA 947' },
    ter: [
      [-34000, 200],
      [-15000, 1800],
      [2500, 300],
    ],
    x0: -34000,
    x1: 2500,
  },
  plan: {
    segs: [
      [
        'ingress',
        [
          { n: -3 * FT, e: -5 * FT },
          { n: -2.3 * FT, e: -2.5 * FT },
        ],
      ],
      [
        'dive',
        [
          { n: -1.4 * FT, e: 0.5 * FT },
          { n: -0.9 * FT, e: 0.3 * FT },
        ],
      ],
      ['fall', [{ n: -0.9 * FT, e: 0.3 * FT }, tgt]],
      [
        'egress',
        [
          { n: -0.9 * FT, e: 0.3 * FT },
          { n: -0.5 * FT, e: -1 * FT },
        ],
      ],
    ],
    marks: [
      [{ n: -2.3 * FT, e: -2.5 * FT }, 'PUP 279°', ''],
      [{ n: 0.6 * FT, e: -0.2 * FT }, 'OA1', 'dia'],
    ],
    target: tgt,
    grid,
    ingress: 500,
    refs: [
      { k: 'town', n: 1 * FT, e: -3 * FT, label: 'HWACHEON' },
      { k: 'unit', n: -2 * FT, e: -4 * FT, label: 'ARMOR BN' },
    ],
  },
  foot: [
    ['INGRESS', 'PULL 279°', '480 KCAS', '500 ft'],
    ['ROLL-IN', 'CLIMB 30°', 'AOD 3 960', 'TRACK 5 s'],
    ['BOMB', 'TOF 8.5 s', 'AD1 4 s ARM', '2 × 75 ft'],
  ],
  last: 'OA1 339° 3960 ft · EGR 289°',
});
const has = t => T.some(z => z.includes(t));
// a long name of a place on the plan is cut at a word (1.5.0-beta.104: "KUUM-NI AIRBAS")
ok(
  'names: cut at a word',
  cutName('KUUM-NI AIRBASE', 14) == 'KUUM-NI' &&
    cutName('OSAN AIRBASE', 14) == 'OSAN AIRBASE' &&
    cutName('CHEONGSONGGYONAM', 14) == 'CHEONGSONGGYON'
);
if (process.env.DBG) console.log(T.join(' | '));
ok(
  'the card: title, key box, the MRA of the side view, the footer',
  has('ATK · POP-UP T2') &&
    has('2×MK82') &&
    T.filter(z => z == '947').length == 1 &&
    has('MRA 947') &&
    has('AD1 4 s ARM') &&
    has('OA1 339°'),
  T.slice(0, 30)
);
ok(
  'the plan: the references and the attack labels',
  has('HWACHEON') && has('ARMOR BN') && has('PUP 279°') && has('TGT') && has('OA1')
);
ok(
  'the plan: the spot elevation of the hill and contour values',
  T.some(z => /^2 [5-9]\d\d$/.test(z)) && T.some(z => /^(500|1000|1500|2000|2500)$/.test(z)),
  T
);
ok('the scale and the north', has('NM') && has('N ↑'));
T.length = 0;
drawSmartText(ctx(), {
  title: 'ROE / SOP',
  right: 'HAMMER 6',
  key: [['WPN', 'TIGHT']],
  blocks: [['ENGAGE', ['Air: hostile by AWACS', ['SAM: self-defence only', true]]]],
  foot: [['ALT', 'RKTN']],
  last: 'preset',
});
ok(
  'a text card: the blocks with their bullets',
  has('ENGAGE') && has('• Air: hostile by AWACS') && has('• SAM: self-defence only')
);
// the letters of the main parts (Smart Target): side by side, they do not cover each other nor the aim points
{
  const box = [0, 0, 400, 300],
    far = lettersApart(
      [
        { id: 'A', a: 100, b: 100 },
        { id: 'B', a: 200, b: 100 },
      ],
      [],
      box
    ),
    near = lettersApart(
      [
        { id: 'A', a: 100, b: 100 },
        { id: 'B', a: 101, b: 100 },
        { id: 'C', a: 99, b: 102 },
      ],
      [[100, 80]],
      box
    ),
    off = (p, q) => Math.abs(p.a - q.a) >= 14 || Math.abs(p.b - q.b) >= 15;
  ok(
    'letters: two parts apart stay in their place',
    far.every(q => q.a == q.a0 && q.b == q.b0),
    far
  );
  ok(
    '...three parts side by side: the first in its place, the others beside it',
    near[0].a == 100 && near[0].b == 100 && near.every((p, i) => near.slice(i + 1).every(q => off(p, q))),
    near
  );
  ok(
    '...off the aim point, near their part',
    near.every(
      p => !(Math.abs(p.a - 100) < 14 && Math.abs(p.b - 80) < 14) && Math.hypot(p.a - p.a0, p.b - p.b0) <= 32.1
    ),
    near
  );
}
// a text in its room: smaller, then cut after a word; a small text of a box on two lines
{
  const w = (s, t) => t.length * s * 0.5,
    [s1, t1] = fitSize('619LR3/4/619LQ1/2', 326, 50, 30, w),
    [s2, t2] = fitSize('Only 649 lb at the join, less than 1,000: push from an earlier steerpoint', 400, 25, 22, w),
    [, l3] = fitTwo('ARIP 04:33 \u00b7 done 04:43 \u00b7 flight 05:06', 326, 24, 22, w),
    [s4, l4] = fitTwo('WPN TIGHT', 326, 24, 22, w),
    [, l5] = fitTwo('the first line of a long text without any point in it', 326, 24, 22, w);
  ok('fitSize: a kill box of four cells smaller, not cut', t1 == '619LR3/4/619LQ1/2' && s1 < 50 && w(s1, t1) <= 326, [
    s1,
    t1,
  ]);
  ok(
    '...a long line cut after a word',
    s2 == 22 &&
      /[a-z0-9]\u2026$/.test(t2) &&
      w(s2, t2) <= 400 &&
      'Only 649 lb at the join, less than'.startsWith(t2.slice(0, -1)),
    t2
  );
  const [s6, t6] = fitSize(
      'PLAYTIME 0 MIN (NOT ENOUGH FUEL AT THE SEARCH SPEED): THE PATTERN NEEDS 26 MIN.',
      300,
      12,
      9.6,
      w
    ),
    [, t7] = fitSize('KP 616LS 2-9 \u00b7 616LT 4-3 \u00b7 616LS 2-8 \u00b7 616LT 4-2', 180, 11, 8.8, w);
  ok(
    '...the note in brackets goes before the end',
    t6 == 'PLAYTIME 0 MIN: THE PATTERN NEEDS 26 MIN.' && w(s6, t6) <= 300,
    [s6, t6]
  );
  ok(
    '...a list cut at a whole item',
    t7 == 'KP 616LS 2-9 \u00b7 616LT 4-3 \u00b7 616LS 2-8\u2026' ||
      /^KP (61\d\w\w \d-\d \u00b7 )*61\d\w\w \d-\d\u2026$/.test(t7),
    t7
  );
  ok(
    'fitTwo: broken at a point',
    l3.length == 2 && l3[0] == 'ARIP 04:33 \u00b7 done 04:43' && l3[1] == 'flight 05:06',
    l3
  );
  ok('...a short text on one line in its size', l4.length == 1 && s4 == 24, l4);
  ok('...without a point: at a space, the end cut', l5.length == 2 && w(22, l5[0]) <= 326 && w(22, l5[1]) <= 326, l5);
}
// the forecast on the Smart mission: whole when it fits; else a FM group that does not fit is left out whole
{
  const x = { font: '', measureText: t => ({ width: t.length * 6.6 }), save() {}, restore() {} },
    long = 'TGT 012302Z 0201/0205 33014KT 9999 BKN040 FM020300 28012KT 6000 RA OVC020 FM020430 27010KT CAVOK',
    a = tafLines(x, 'TGT 012302Z 0201/0205 33014KT CAVOK', false),
    b = tafLines(x, long, false),
    c = tafLines(x, long, true);
  ok(
    'the forecast: short, two lines of 11',
    a.lines.length <= 2 && a.s == 11 && a.lines.join(' ').endsWith('CAVOK'),
    a
  );
  ok(
    '...long: three lines of 10, the group that does not fit left out whole',
    b.lines.length <= 3 &&
      b.s == 10 &&
      b.lines.join(' ').endsWith('\u2026') &&
      !/FM\d{6} \u2026$/.test(b.lines.join(' ')),
    b
  );
  ok('...on a wide card: all of it', c.lines.join(' ') == long, c);
}
// the line of the clouds on the Smart mission: never cut, its end (the tick) says good (1.5.0-beta.28: "BOMB TOP 2 492 < BASE 2 924 ABV TGT..." in TOSS)
{
  const x = {
      font: '',
      measureText: t => ({
        width:
          [...String(t)].reduce((a, c) => a + (c == '\u2009' ? 0.2 : c == ' ' ? 0.28 : 0.66), 0) *
          +/(\d+(?:\.\d+)?)px/.exec(x.font)[1],
      }),
      save() {},
      restore() {},
    },
    all = [];
  for (const what of ['APEX', 'BOMB TOP', 'ROLL-IN'])
    for (const top of [900, 3410, 15155])
      for (const base of [null, 1500, 6414, 9100, 22500])
        for (const elev of [0, 3490, null]) all.push(cloudCheck(what, top, { base, top: 9000 }, elev, fmt).label);
  const bad = [...new Set(all)].filter(l => {
    const k = checkLines(x, l, 210);
    return (
      k.lines.join(' ').replace(/ /g, '') != l.replace(/ \u00b7 /, ' ').replace(/ /g, '') ||
      k.lines.length > 2 ||
      k.s < 10 ||
      k.lines.some(q => ((x.font = '700 ' + k.s + 'px A'), x.measureText(q).width > 210))
    );
  });
  ok('the clouds: every line whole, two lines at most, 10 at least', !bad.length, bad);
  const k = checkLines(x, 'BOMB TOP 2\u2009492 < BASE 2\u2009924 ABV TGT \u2713', 210);
  ok(
    '...the clouds under the figure of the attack',
    k.lines.length == 2 && k.lines[0] == 'BOMB TOP 2\u2009492' && k.lines[1] == '< BASE 2\u2009924 ABV TGT \u2713',
    k
  );
  ok('...on a wide card: one line', checkLines(x, k.lines.join(' '), 432).lines.length == 1);
  ok('...a short one: one line, in its place', checkLines(x, 'TARGET IN CLOUD', 210).y == 492);
}
// ---- a target in the mountains (1.5.0-beta.27): one reference in each drawing and in the check of the clouds. Made up: a target at 4,000 ft
{
  const E = 4000,
    W = (base, top) => ({ base, top }),
    chk = (top, w, elev) => cloudCheck('APEX', top, w, elev, fmt),
    tick = '\u2713';
  let c = chk(3400, W(6500, 9000), E);
  ok(
    'clouds: under the base on the sea, in the clouds over the target: bad',
    c.bad && c.label == 'APEX 3\u2009400 IN CLOUD 2\u2009500 ABV TGT',
    c
  );
  c = chk(3400, W(7401, 9000), E);
  ok(
    '...1 ft under the base: good, the base above the target',
    !c.bad && c.label == 'APEX 3\u2009400 < BASE 3\u2009401 ABV TGT ' + tick,
    c
  );
  c = chk(3400, W(7400, 9000), E);
  ok('...at the base: bad', c.bad && !c.label.includes(tick), c);
  c = chk(3400, W(3900, 9000), E);
  ok('...the base under the target', c.bad && c.label == 'TARGET IN CLOUD', c);
  c = chk(1200, W(5900, 9000), E);
  ok(
    '...a base under 2 000 ft above the target: bad, as on the A-G page',
    c.bad && c.label == 'BASE 1\u2009900 < 2\u2009000 ABV TGT',
    c
  );
  // Level (1.5.0-beta.92): the ceiling of a level delivery is 1 500 ft, as on its page
  const lv = b => cloudCheck('RELEASE', 1200, W(E + b, 9000), E, fmt, 1500);
  ok('...Level: a base 1 900 ft above the target is good', !lv(1900).bad, lv(1900));
  ok(
    '...Level: a base 1 400 ft above the target is bad',
    lv(1400).bad && lv(1400).label.includes('1\u2009500'),
    lv(1400)
  );
  c = chk(3400, W(6500, 9000), null);
  ok('...the elevation of the target not known: no tick', !c.label.includes(tick) && c.label.includes('NOT KNOWN'), c);
  c = chk(3400, W(1500, 9000), null);
  ok('......a base under 2 000 ft MSL is bad whatever the elevation', c.bad, c);
  ok(
    '...no cloud: the tick, with or without the elevation',
    [E, null, 0].every(e => chk(3400, W(null, null), e).label.endsWith(tick))
  );
  c = chk(3400, W(3486, 9000), 0);
  ok('...a target at sea level: as before', c.label == 'APEX 3\u2009400 < BASE 3\u2009486 ' + tick, c);
  ok(
    'the level of the wind: at the ingress over the target, 3 000 ft at least, never under the target',
    windLevel(500, 0) == 3000 &&
      windLevel(500, 3490) == 4000 &&
      windLevel(500, 4422) == 5000 &&
      windLevel(15000, 0) == 15000 &&
      windLevel(500, null) == 3000 &&
      [...Array(90)].every((_, i) => windLevel(300, i * 100) >= i * 100)
  );
  // the side view: the points of every line, from a context that records
  const rec = () => {
    const P = [];
    let cur = [];
    const x = new Proxy(
      {},
      {
        get(o, k) {
          if (k in o) return o[k];
          if (k == 'measureText') return s => ({ width: String(s).length * 7 });
          if (k == 'fillText') return (s, a, b) => P.push({ t: String(s), a, b });
          if (k == 'beginPath') return () => (cur = []);
          if (k == 'moveTo' || k == 'lineTo') return (a, b) => cur.push([a, b]);
          if (k == 'fill') return () => P.push({ fill: o.fillStyle, p: cur });
          if (k == 'stroke') return () => P.push({ c: o.strokeStyle, p: cur });
          return () => {};
        },
        set(o, k, v) {
          o[k] = v;
          return true;
        },
      }
    );
    return [x, P];
  };
  const box = [24, 166, 416, 134],
    S = (ter, elev) => ({
      segs: [
        [
          'climb',
          [
            [-20000, 500],
            [-12000, 3400],
            [-6000, 2000],
          ],
        ],
        [
          'fall',
          [
            [-6000, 2000],
            [0, 0],
          ],
        ],
      ],
      ter: ter && ter.map(([a, h]) => [a, h - (elev || 0)]),
      elev,
      x0: -20000,
      x1: 2500,
    }),
    side = (ter, elev) => {
      const [x, P] = rec(),
        r = scSide(x, S(ter, elev), box);
      return { ...r, P, ground: P.find(z => z.fill == '#dddddd') };
    },
    M = side(
      [
        [-20000, 1500],
        [-10000, 2000],
        [0, 4000],
        [2500, 4150],
      ],
      E
    );
  const at0 = M.ground.p.find(p => Math.abs(p[0] - M.SX(0)) < 0.01);
  ok('the side: the ground at the target is at the target', Math.abs(at0[1] - M.SY(0)) < 0.01, at0);
  ok(
    '...the valley is under it, inside the box',
    M.ground.p[1][1] > M.SY(0) + 5 && M.ground.p.every(p => p[1] <= box[1] + box[3] + 0.01)
  );
  ok(
    '...the ground stays under the attack',
    M.ground.p.every(p => p[1] > M.SY(500))
  );
  const lab = M.P.find(z => z.t && z.t.startsWith('+'));
  ok(
    '...the peak above the target, with its sign, inside the card',
    lab && lab.t == '+150' && lab.a > 0 && lab.a + 4 * 7 <= 460,
    lab
  );
  const D = side(
    [
      [-20000, 0],
      [-10000, 0],
      [0, 9000],
      [2500, 9000],
    ],
    9000
  );
  ok(
    '...a valley too deep: no line drawn at the bottom of the box',
    !D.P.some(z => z.c == '#999999' && z.p.filter(p => Math.abs(p[1] - box[1] - box[3]) < 0.01).length > 1) &&
      D.SY(0) < box[1] + box[3]
  );
  ok('...no elevation: no ground', !side(null, null).ground);
  const Z = side(
    [
      [-20000, 100],
      [2500, 300],
    ],
    0
  );
  ok(
    '...a target at sea level: the ground as before, no sign',
    Z.P.some(z => z.t == '300') && Math.abs(Z.SY(0) - box[1] - box[3]) < 0.01
  );
  ok(
    'the heading says the reference',
    aboveTgt(4000) == ' \u00b7 FT ABOVE TGT (ELEV 4\u2009000)' && aboveTgt(0) == '' && aboveTgt(null) == ''
  );
  // the plan: a hill of 4,300 ft and one of 4,900 ft, the ingress 500 ft above a target at 4,000 ft
  const nx = 60,
    ny = 34,
    h = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      h.push(
        3000 +
          1300 * Math.exp(-((i - 14) ** 2 + (j - 17) ** 2) / 30) +
          1900 * Math.exp(-((i - 45) ** 2 + (j - 17) ** 2) / 90)
      );
  const plan = (ingress, mark) => {
      const [x, P] = rec(),
        col = {},
        ft = x.fillText;
      void ft;
      const y = new Proxy(x, {
        get: (o, k) => (k == 'fillText' ? s => (col[String(s)] = o.fillStyle) : o[k]),
        set: (o, k, v) => ((o[k] = v), true),
      });
      scTerrain(y, { nx, ny, h }, [12, 350, 436, 246], labeller(y), [12, 350, 448, 596], ingress, mark);
      return { col, dark: P.filter(z => z.c == '#333333').length };
    },
    A = plan(4500, true),
    hi = Object.entries(A.col)
      .filter(([, c]) => c == '#cc0000')
      .map(([t]) => t);
  ok(
    'the plan: only the peak above the ingress altitude is red',
    hi.length == 1 && /^4\u2009[89]/.test(hi[0]) && Object.keys(A.col).length > 1,
    A.col
  );
  ok('...dark lines above it only', A.dark >= 1 && plan(500, true).dark > A.dark && plan(6000, true).dark == 0, A.dark);
  // the two cards
  T.length = 0;
  const key = Array(8).fill(['K', 'V']),
    sd = S(
      [
        [-20000, 1500],
        [2500, 4150],
      ],
      E
    );
  drawSmartAttack(ctx(), {
    title: 'A',
    right: 'B',
    key,
    side: sd,
    plan: { segs: [], marks: [], target: tgt, grid: null, ingress: 500, elev: E, refs: [] },
    foot: [],
    last: '',
  });
  ok(
    'Smart Attack: the reference of each drawing',
    has('SIDE \u00b7 FT ABOVE TGT (ELEV 4\u2009000)') && has('PLAN \u00b7 GROUND FT MSL'),
    T
  );
  T.length = 0;
  const rows = [
    'PULL 329\u00b0 520 KCAS 500 ft \u00b7 CLIMB 20\u00b0 AOD 2 697 TRACK 5 s',
    'TOF 4.2 s AD1 4.00 AD2 6.00 6 \u00d7 110 ft MID',
  ];
  drawSmartCombined(ctx(), {
    title: 'M',
    right: 'B',
    key,
    mod: { kind: 'attack', label: 'ATTACK', side: sd, rows },
    tgt: null,
    wx: null,
    check: null,
    roe: null,
    last: [],
  });
  ok('Smart mission: the same', has('ATTACK \u00b7 FT ABOVE TGT (ELEV 4\u2009000)'), T);
  ok('...under it the attack and the weapon, each on its row, not cut (1.5.0-beta.30)', rows.every(has), T);
}
// 1.5.0-beta.43: the altitudes of the key box, MSL and small the height above the target
const MK = (...a) => mslKey(...a).map(z => (typeof z == 'string' ? z.replace(/\s/g, ' ') : z)); // the thin space of the thousands
ok(
  'KOTAR (Training Manual): 3 800 ft over a target at 2 570 ft = 6 370 MSL',
  JSON.stringify(MK('PDWN', 3800, 2570)) == '["PDWN MSL","6 370",false,"3 800 AGL"]'
);
ok('...the MRA in red', MK('MRA', 2100, 2570, true)[1] == '4 670' && MK('MRA', 2100, 2570, true)[2] === true);
ok('elevation not known: the height only', JSON.stringify(MK('REL', 2500, null)) == '["REL AGL","2 500",false]');
ok(
  'a target at sea level: both, the same number',
  MK('REL', 2500, 0)[1] == '2 500' && MK('REL', 2500, 0)[3] == '2 500 AGL'
);
if (process.env.DBG) console.log(T);
console.log((bad ? 'FAIL' : 'OK') + ' - ' + n + ' checks' + (bad ? ', ' + bad + ' failed' : ''));
process.exit(bad ? 1 : 0);
