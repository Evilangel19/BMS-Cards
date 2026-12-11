// A-G > Interdiction (core/interdiction.js): GARS, the estimate of a unit, the kill box, the patterns, the DTC lines, the checks. Made-up data.
import {
  gars,
  garsBox,
  unitAt,
  estimate,
  ellipse,
  killBox,
  keypadOf,
  boxAlts,
  autoPattern,
  pattern,
  patternMin,
  split,
  dtcLines,
  checks,
  roeLines,
  intKind,
  inPoly,
  thin,
  AAA_FT,
} from '../app/js/core/interdiction.js';
import { cleanAg, agLines, agBox } from '../app/js/core/agrules.js';

let n = 0,
  bad = 0;
const ck = (name, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name);
  }
};
const near = (a, b, e) => Math.abs(a - b) <= e;

// GARS (NGA): 0°N 0°E is 361HN; quadrant 1 NW, keypad 1 NW, 9 SE
ck('GARS 0,0 = 361HN', gars(0.01, 0.01).cell == '361HN');
ck(
  'GARS band 001 at 180° W, letters AA at 90° S',
  gars(-89.9, -179.9).cell == '001AA' && gars(89.9, 179.9).cell == '720QZ'
);
ck(
  'quadrant 1 is NW',
  gars(0.49, 0.01).q == 1 && gars(0.49, 0.49).q == 2 && gars(0.01, 0.01).q == 3 && gars(0.01, 0.49).q == 4
);
ck('keypad 1 is NW, 9 SE', gars(0.49, 0.01).k == 1 && gars(0.26, 0.24).k == 9 && gars(0.375, 0.125).k == 5);
{
  const b = garsBox('361HN', 2, 9);
  ck(
    'the box of keypad 2-9',
    near(b.w, 0.25 + 2 * (0.25 / 3), 1e-9) && near(b.s, 0.25, 1e-9) && near(b.n - b.s, 0.25 / 3, 1e-9)
  );
  const g = gars((b.s + b.n) / 2, (b.w + b.e) / 2);
  ck('the centre of keypad 2-9 is 2-9', g.q == 2 && g.k == 9);
}

// a unit moving north 10 km in 1 h, then stationary
const H = 3600000,
  u = {
    x: 100,
    y: 100,
    wps: [
      { x: 100, y: 100, arr: H },
      { x: 100, y: 110, arr: 2 * H },
    ],
  };
{
  const a = unitAt(u, 1.5 * H);
  ck('half way at 1.5 h', near(a.y, 105, 1e-6) && a.moving && near(a.kmh, 10, 1e-6) && near(a.hdg, 0, 1e-6));
  const b = unitAt(u, 3 * H);
  ck('stationary at the end', near(b.y, 110, 1e-6) && !b.moving);
  const e = estimate(u, 1.25 * H, 1.75 * H);
  ck(
    'estimate: moved 5 km, area ±25 % but at least 2.5 km',
    near(e.km, 5, 1e-6) && near(e.a, 2.5, 1e-6) && e.moving && near(e.p.y, 107.5, 1e-6)
  );
  const e2 = estimate(
    {
      x: 0,
      y: 0,
      wps: [
        { x: 0, y: 0, arr: H },
        { x: 40, y: 0, arr: 3 * H },
      ],
    },
    H,
    3 * H
  );
  ck('estimate: 40 km east, ±10 km along, axis 090', near(e2.a, 10, 1e-6) && near(e2.hdg, 90, 1e-6));
  const el = ellipse(e2.p, e2.a, e2.b, e2.hdg);
  ck(
    'the ellipse is long east-west',
    near(Math.max(...el.map(p => p.x)) - 40, 10, 0.1) && near(Math.max(...el.map(p => p.y)), 2.5, 0.1)
  );
}

// the kill box on a flat projection: 1 degree = 100 km
const ll = (x, y) => [y / 100, x / 100],
  xy = (la, lo) => [lo * 100, la * 100];
{
  const K = killBox({ x: 40, y: 40 }, 'quad', ll, xy);
  ck(
    'kill box: 3 x 3 keypads named by the middle keypad ' + K.name,
    K.name == '361HN2-5' && K.n == 3 && K.labels.length == 9
  );
  ck('the box holds the point, centred on its keypad', inPoly({ x: 40, y: 40 }, K.poly) && K.poly.length == 5);
  ck('a keypad is 5 minutes (8.33 km on this map)', Math.abs(K.poly[1].x - K.poly[0].x - 25) < 1e-6);
  ck('inner lines: 2 vertical, 2 horizontal', K.grid.length == 4);
  ck('keypadOf', keypadOf({ x: 40, y: 40 }, ll).name == '361HN2-5');
  const C = killBox({ x: 40, y: 40 }, 'cell', ll, xy);
  ck(
    'the cell size: 6 x 6 keypads, 36 labels',
    C.n == 6 && C.labels.length == 36 && Math.abs(C.poly[1].x - C.poly[0].x - 50) < 1e-6
  );
  ck('...around the nearest keypad corner', Math.abs((C.poly[0].x + C.poly[1].x) / 2 - 41.67) < 0.01);
  // a box across two cells (lat 0.49: the line of 0.5 inside it): the cell names, a cell line
  const X2 = killBox({ x: 40, y: 49 }, 'quad', ll, xy);
  ck('across two cells: both names, a cell line', X2.cells.length == 2 && X2.grid.some(g => g.k == 'cell'));
  const L = dtcLines(K, null);
  ck(
    'kill box lines: the box and the middle keypad, inside the box',
    L.length == 2 && L[0][2].length == 5 && L[1][2].length == 5 && L[1][2].every(p => inPoly(p, K.poly))
  );
  const LC = dtcLines(C, { pts: Array.from({ length: 10 }, (_, i) => ({ x: i, y: i })) });
  const inside = p =>
    p.x >= C.poly[0].x - 1e-6 && p.x <= C.poly[1].x + 1e-6 && p.y <= C.poly[0].y + 1e-6 && p.y >= C.poly[2].y - 1e-6;
  ck(
    'cell: the cross on the border, the pattern cut to 6 points',
    LC[1][2].length == 5 && LC[1][2].every(inside) && LC[2][0] == 'pat' && LC[2][2].length == 6
  );
  ck('thin keeps the ends', thin([1, 2, 3, 4, 5, 6, 7, 8, 9], 3).join() == '1,5,9');
  const A = boxAlts([{ x: 40, y: 40, rng: 5, kind: 'aaa' }], K.poly);
  ck(
    'floor = AAA + 1000 rounded up to 500',
    A.floor == Math.ceil((AAA_FT + 1000) / 500) * 500 && A.ceil == A.floor + 10000
  );
  ck('no AAA: floor 5000', boxAlts([], K.poly).floor == 5000);
}

// the patterns
{
  const d = { p: { x: 0, y: 0 }, a: 5, b: 2.5, hdg: 90, moving: true };
  ck('AUTO: moving -> creeping line', autoPattern({ datum: d, age: 10, spotted: true }) == 'creep');
  ck(
    'AUTO: stationary fresh -> sector',
    autoPattern({ datum: { ...d, moving: false }, age: 10, spotted: true }) == 'sector'
  );
  ck(
    'AUTO: stationary old -> square',
    autoPattern({ datum: { ...d, moving: false }, age: 90, spotted: true }) == 'square'
  );
  ck('AUTO: no intel -> parallel', autoPattern({ datum: null, age: 0 }) == 'parallel');
  const P = pattern({ kind: 'creep', datum: d, sp: 4, leg: 8, entry: { x: 0, y: -50 } });
  ck('creeping line starts at the front (east)', P.pts[0].x > 4 && P.pts[P.pts.length - 1].x < -4);
  ck('creeping legs across the axis, 8 km long', near(Math.abs(P.pts[1].y - P.pts[0].y), 8, 1e-6));
  ck(
    'the echo point 5 km from the entry, toward the flight',
    near(Math.hypot(P.ech.x - P.ent.x, P.ech.y - P.ent.y), 5, 1e-6) && P.ech.y < P.ent.y
  );
  ck('pattern time at 420 kt', near(patternMin(P, 420), (P.km / 1.852 / 420) * 60, 1e-9));
  const S = pattern({ kind: 'sector', datum: d, sp: 4, leg: 8, entry: null });
  ck('sector: 10 points, back over the datum', S.pts.length == 10 && S.pts[3].x == 0 && S.pts[9].y == 0);
  const Q = pattern({ kind: 'square', datum: d, sp: 2, leg: 8, entry: null });
  ck('square: grows to the leg length', Q.pts.length >= 8);
  const box = [
    { x: 0, y: 20 },
    { x: 20, y: 20 },
    { x: 20, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 20 },
  ];
  const R = pattern({ kind: 'parallel', datum: null, box, sp: 4, leg: 10, entry: { x: 30, y: 10 } });
  ck('parallel: from the east side (the entry)', R.pts[0].x > 15 && R.pts[R.pts.length - 1].x < 5 && R.legs == 5);
  const T = split(R, 15000, 25000);
  ck(
    'split in two elements, blocks 15-20K and 20-25K',
    T && T[0].hi == 20000 && T[1].lo == 20000 && T[0].pts.length + T[1].pts.length == R.pts.length
  );
  ck('no split for a sector', split(S, 15000, 25000) == null);

  // the checks
  const base = {
    kind: 'BAI',
    datum: { p: { x: 10, y: 10 } },
    box,
    open: true,
    flot: [
      { x: 12, y: 0 },
      { x: 12, y: 20 },
    ],
    threats: [],
    floor: 17500,
    ceil: 27500,
    playMin: 30,
    patMin: 10,
    base: null,
    age: 20,
    sdKm: 5,
    agWpn: true,
  };
  const red = o => checks({ ...base, ...o }).filter(c => c[1] === true).length;
  ck('BAI near the FLOT: red (PID)', red({}) == 1);
  ck('AI near the FLOT: no red', red({ kind: 'AI' }) == 0);
  ck('datum out of the box: red', red({ kind: 'AI', datum: { p: { x: 50, y: 50 } } }) == 1);
  ck('AAA over the floor: red', red({ kind: 'AI', threats: [{ x: 5, y: 5, rng: 5, kind: 'aaa' }], floor: 10000 }) == 1);
  ck(
    'SAM over the box: red',
    red({ kind: 'AI', threats: [{ x: 40, y: 10, rng: 30, kind: 'sam', name: 'SA-6' }] }) == 1
  );
  ck('playtime short: red', red({ kind: 'AI', playMin: 5 }) == 1);
  ck('cloud base under the floor: red', red({ kind: 'AI', base: 9000 }) == 1);
  const g = checks({ ...base, kind: 'AI', open: false, age: 90, sdKm: 30 }).filter(c => c[1] === false);
  ck('grey: closed, old intel, far datum', g.length == 3 && /CLOSED/.test(g[0][0]));
  ck(
    'no A-G weapon: yellow',
    checks({ ...base, agWpn: false }).some(c => c[1] == 'y')
  );
}

// the ROE block and the missions
{
  const L = roeLines({ name: '618LL', open: true, floor: 12000, ceil: 25000, kind: 'BAI' }, false);
  ck('ROE: KILL BOX 618LL BLUE OPEN 12K-25K ' + L[0], L[0] == 'KILL BOX 618LL BLUE OPEN 12K-25K' && L.length == 3);
  ck('ROE AI: no FLOT line', roeLines({ name: 'X', open: false, floor: 1, ceil: 2, kind: 'AI' }, true).length == 2);
  ck(
    'missions',
    intKind('BAI') == 'BAI' && intKind('SCAR') == 'SCAR' && intKind('AI') == 'AI' && intKind('AI STRIKE') == null
  );
}

// the A-G block of the ROE (core/agrules.js kind INT)
{
  const b = cleanAg({ kind: 'INT', box: '618LL2', open: false, floor: 17500, ceil: 27500, bai: true });
  ck('INT block kept', b && b.box == '618LL2' && b.floor == 17500 && b.bai);
  ck(
    'INT short lines ' + agLines(b, false)[0],
    agLines(b, false)[0] == 'KILL BOX 618LL2 BLUE CLOSED 17.5K-27.5K' && agLines(b, false).length == 3
  );
  ck('INT datacard box', agBox(b).length == 2 && /KB 618LL2 CLSD/.test(agBox(b)[0]));
}

console.log(bad ? 'FAIL - ' + bad + ' of ' + n : 'OK - ' + n + ' interdiction checks');
process.exit(bad ? 1 : 0);
