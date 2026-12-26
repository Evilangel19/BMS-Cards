// A-G > Interdiction (core/interdiction.js): GARS, the estimate of a unit, the kill box, the patterns, the DTC lines, the checks. Made-up data.
import {
  gars,
  garsBox,
  unitAt,
  estimate,
  ellipse,
  killBox,
  autoBox,
  keypadOf,
  boxAlts,
  autoPattern,
  pattern,
  clipSeg,
  patternMin,
  split,
  dtcLines,
  checks,
  roeLines,
  intKind,
  inPoly,
  toLine,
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
  // flat map: 1 degree = 100 km, a quadrant 25 km
  const K = killBox([{ x: 40, y: 40 }], 'q', ll, xy);
  ck(
    'one quadrant: the quadrant of the steerpoint ' + K.name,
    K.name == '361HN2' && K.w == 1 && K.h == 1 && K.labels.length == 9
  );
  ck(
    'whole quadrant: 25 km a side, on the GARS grid',
    Math.abs(K.poly[1].x - K.poly[0].x - 25) < 1e-6 && Math.abs(K.poly[0].x - 25) < 1e-6
  );
  const order = [...K.labels]
    .sort((a, b) => b.p.y - a.p.y || a.p.x - b.p.x)
    .map(l => l.t.split('-')[1])
    .join('');
  ck('keypads read 123456789 row by row ' + order, order == '123456789');
  ck('LINE 2 of one quadrant: its keypad 5', K.mid.length == 5 && Math.abs(K.mid[0].x - (25 + 25 / 3)) < 1e-6);
  ck('keypadOf', keypadOf({ x: 40, y: 40 }, ll).name == '361HN2-5');
  // two quadrants along an east-west route
  const R = killBox(
    [
      { x: 40, y: 40 },
      { x: 55, y: 41 },
    ],
    'r',
    ll,
    xy
  );
  ck(
    '15 x 30: two quadrants east-west along the route ' + R.name,
    R.w == 2 && R.h == 1 && R.labels.length == 18 && inPoly({ x: 55, y: 41 }, R.poly)
  );
  ck(
    '...across two cells: both names, a cell line',
    R.cells.length == 2 && R.grid.some(g => g.k == 'cell') && R.name == '361HN2/362HN1'
  );
  const RN = killBox(
    [
      { x: 40, y: 40 },
      { x: 41, y: 60 },
    ],
    'r',
    ll,
    xy
  );
  ck('15 x 30 north-south', RN.w == 1 && RN.h == 2 && RN.mid.length == 2);
  const C = killBox([{ x: 40, y: 40 }], 'c', ll, xy);
  ck(
    '30: 2 x 2 quadrants, 36 keypads, the point with room to the edges',
    C.w == 2 && C.h == 2 && C.labels.length == 36 && inPoly({ x: 40, y: 40 }, C.poly)
  );
  ck('...a whole cell is named by the cell', killBox([{ x: 25, y: 25 }], 'c', ll, xy).name == '361HN');
  const L = dtcLines(K, null);
  ck(
    'kill box lines: the box and the keypad 5, inside the box',
    L.length == 2 && L[0][2].length == 5 && L[1][2].every(p => inPoly({ x: p.x + 1e-6, y: p.y - 1e-6 }, K.poly))
  );
  const LC = dtcLines(C, { pts: Array.from({ length: 10 }, (_, i) => ({ x: i, y: i })) });
  ck('cell: the cross, the pattern cut to 6 points', LC[1][2].length == 5 && LC[2][0] == 'pat' && LC[2][2].length == 6);
  ck('thin keeps the ends', thin([1, 2, 3, 4, 5, 6, 7, 8, 9], 3).join() == '1,5,9');
  const A = boxAlts([{ x: 40, y: 40, rng: 5, kind: 'aaa' }], K.poly);
  ck(
    'floor = AAA + 1000 rounded up to 500',
    A.floor == Math.ceil((AAA_FT + 1000) / 500) * 500 && A.ceil == A.floor + 10000
  );
  // 1.5.0-beta.42: the ceiling of a gun is over the gun, the floor over the sea
  const gun = { x: 40, y: 40, rng: 5, kind: 'aaa', name: 'ZSU-23-4' },
    AE = boxAlts([gun, { ...gun, el: 2300 }], K.poly);
  ck('floor: the guns on a hill of 2 300 ft (' + AE.floor + ')', AE.aaa == 18700 && AE.floor == 20000);
  const cx = floor =>
    checks({ kind: 'AI', box: K.poly, threats: [gun, { ...gun, el: 2300 }], floor, ceil: 40000, agWpn: true }).map(
      c => c[0]
    );
  ck(
    'check: 17 500 ft is not over the guns on the hill',
    cx(17500).some(t => t.startsWith('1 AAA / SHORAD reach 18700'))
  );
  ck(
    'check: 20 000 ft is',
    cx(20000).some(t => /under the floor \(estimated 18700 ft MSL\)/.test(t))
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
    'no box: the echo point 2 NM from the entry, toward the flight',
    near(Math.hypot(P.ech.x - P.ent.x, P.ech.y - P.ent.y), 3.704, 1e-6) && P.ech.y < P.ent.y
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
  ck(
    'the echo point out of the box, about 2 NM on the way to the flight',
    !inPoly(R.ech, box) && toLine(R.ech, box) > 2 && toLine(R.ech, box) <= 3.71
  );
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
  ck(
    'ROE: KILL BOX 618LL BLUE OPEN BLOCK 12-25K ' + L[0],
    L[0] == 'KILL BOX 618LL BLUE OPEN BLOCK 12-25K' && L.length == 3
  );
  ck('ROE AI: no FLOT line', roeLines({ name: 'X', open: false, floor: 1, ceil: 2, kind: 'AI' }, true).length == 2);
  ck(
    'missions',
    intKind('BAI') == 'BAI' && intKind('SCAR') == 'SCAR' && intKind('AI') == 'AI' && intKind('AI STRIKE') == null
  );
}

// the pattern inside the box, its start near the flight plan
{
  const box = [
    { x: 0, y: 20 },
    { x: 20, y: 20 },
    { x: 20, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 20 },
  ];
  const c = clipSeg({ x: -5, y: 10 }, { x: 25, y: 10 }, box);
  ck(
    'clipSeg cuts to the box',
    c && near(c[0].x, 0, 1e-9) && near(c[1].x, 20, 1e-9) && clipSeg({ x: -5, y: 30 }, { x: 25, y: 30 }, box) == null
  );
  const d = { p: { x: 10, y: 10 }, a: 8, b: 2.5, hdg: 90, moving: true };
  const P = pattern({
    kind: 'creep',
    datum: d,
    box,
    sp: 3,
    leg: 30,
    entry: { x: -20, y: 10 },
    route: [
      { x: -20, y: 10 },
      { x: 10, y: 10 },
    ],
  });
  ck(
    'a creeping leg is flown whole (30 km) when its middle is in the box',
    near(Math.abs(P.pts[1].y - P.pts[0].y), 30, 1e-6) && P.pts.every(q => q.x >= -1e-6 && q.x <= 20 + 1e-6)
  );
  ck('...it starts at the end of the area nearest the flight (west)', P.pts[0].x < 10);
  const R = pattern({
    kind: 'parallel',
    datum: null,
    box,
    sp: 9,
    leg: 5,
    entry: { x: 30, y: -5 },
    route: [
      { x: 30, y: -5 },
      { x: 40, y: -5 },
    ],
  });
  ck(
    'parallel lanes at the spacing (9 km: 2 lanes 9 km apart), from the corner nearest the flight',
    R.legs == 2 && near(Math.abs(R.pts[2].x - R.pts[0].x), 9, 1e-6) && R.pts[0].x > 10 && R.pts[0].y < 10
  );
  const Q = pattern({ kind: 'square', datum: { ...d, moving: false }, box, sp: 3, leg: 40, entry: { x: 10, y: -20 } });
  ck('a square: its first leg on the heading of the flight (north)', near(Q.hdg0, 0, 1e-6));
  const W = pattern({ kind: 'pew', datum: null, box, sp: 9, leg: 5, entry: { x: 10, y: 40 } });
  ck(
    'parallel E-W: 2 lanes east-west, from the north (the flight)',
    W.legs == 2 && near(W.pts[0].y, W.pts[1].y, 1e-9) && W.pts[0].y > 10
  );
}

// the first heading chosen, the box moved
{
  const box = [
    { x: 0, y: 20 },
    { x: 20, y: 20 },
    { x: 20, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 20 },
  ];
  const d = { p: { x: 10, y: 10 }, a: 8, b: 2.5, hdg: 90, moving: true };
  const S = pattern({
    kind: 'sector',
    datum: { ...d, moving: false },
    box,
    sp: 3,
    leg: 8,
    entry: { x: 10, y: -20 },
    h0: 200,
  });
  ck('sector: the first heading chosen (200)', near(S.hdg0, 200, 1e-6));
  const P = pattern({ kind: 'parallel', datum: null, box, sp: 4, leg: 5, entry: { x: 30, y: -5 }, h0: 180 });
  ck('parallel: the variant that flies south first', near(P.hdg0, 180, 1e-6));
  const C = pattern({ kind: 'creep', datum: d, box, sp: 3, leg: 6, entry: { x: -20, y: 10 }, h0: 0 });
  ck('creeping: the variant whose first leg flies north', near(C.hdg0, 0, 1e-6));
  const K = killBox([{ x: 40, y: 40 }], 'q', ll, xy),
    M = killBox([{ x: 40, y: 40 }], 'q', ll, xy, [K.ox + 1, K.oy, 1, 1]);
  ck('a box moved one quadrant east', M.moved && near(M.poly[0].x - K.poly[0].x, 25, 1e-6) && !M.all);
}

// the A-G block of the ROE (core/agrules.js kind INT)
{
  const b = cleanAg({ kind: 'INT', box: '618LL2', open: false, floor: 17500, ceil: 27500, bai: true });
  ck('INT block kept', b && b.box == '618LL2' && b.floor == 17500 && b.bai);
  ck(
    'INT short lines ' + agLines(b, false)[0],
    agLines(b, false)[0] == 'KILL BOX 618LL2 BLUE CLOSED BLOCK 17.5-27.5K' && agLines(b, false).length == 3
  );
  ck('INT datacard box', agBox(b).length == 2 && /KB 618LL2 CLSD/.test(agBox(b)[0]));
}

// beta.93: the AUTO box (page and datacard): no unit -> the one quadrant (all sizes left); units only in the 2x2 box -> the 2x2 box
{
  const sd = [{ x: 40, y: 40 }],
    a0 = autoBox(sd, ll, xy, []);
  ck('AUTO box with no unit: every size, one quadrant ' + a0.K.name, a0.SZ.length == 3 && a0.K.size == 'q');
  const bq = killBox(sd, 'q', ll, xy),
    br = killBox(sd, 'r', ll, xy),
    bc = killBox(sd, 'c', ll, xy),
    pts = [];
  for (let x = 1; x < 100; x += 2)
    for (let y = 1; y < 100; y += 2) {
      const p = { x, y };
      if (inPoly(p, bc.poly) && !inPoly(p, bq.poly) && !inPoly(p, br.poly)) pts.push(p);
    }
  const far = autoBox(sd, ll, xy, pts.slice(0, 1));
  ck(
    "AUTO box: the units only in the 30' box -> that size " + far.K.size + ' ' + far.SZ,
    far.SZ.join() == 'c' && far.K.size == 'c'
  );
}
// beta.93: the datacard of S&D flights and HAVCAP (BMS files: skipped without them)
{
  const fs = await import('node:fs');
  const f = new URL('./fixtures/psikorea/PSIKorea.cam', import.meta.url);
  if (fs.existsSync(f)) {
    const { CAM } = await import('../app/js/core/cam-core.js');
    const { escShort } = await import('../app/js/core/mdcfill.js');
    const C = CAM.openCam(new Uint8Array(fs.readFileSync(f)), CAM.D, 'PSIKorea.cam'),
      L = CAM.listFlights(C),
      card = cs => CAM.fillCard(C, L.find(x => x.label.startsWith(cs)).f);
    const s = card('Mustang 5');
    ck(
      'BAI: the S&D kill box and the whole window ' + s.pri + ' ' + s.d1,
      /^S&D \d{3}[A-Z]{2}/.test(s.pri) && / - /.test(s.d1)
    );
    const h = card('Beast 5');
    ck(
      'HAVCAP: the asset protected ' + h.pri + ' / ' + h.sec,
      /^HAVCAP Texaco 3 KC-135R$/.test(h.pri) && h.sec == 'CAP'
    );
    ck('HAVCAP short on the MDC ' + escShort(h.pri), escShort(h.pri) == 'HAVCAP TO3');
  } else console.log('skip  the datacard checks (needs tests/fixtures/psikorea/PSIKorea.cam, a BMS file)');
}

console.log(bad ? 'FAIL - ' + bad + ' of ' + n : 'OK - ' + n + ' interdiction checks');
process.exit(bad ? 1 : 0);
