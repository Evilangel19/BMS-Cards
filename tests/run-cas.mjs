// A-G > CAS (core/cas.js): the keyhole, the hold, the final attack heading, the egress, the checks, the PPT and the offsets, the 9-line, the
// check-in, the ROE lines. Made-up data: campaign km, x east, y north; the variation 8° west (magnetic = true + 8).
import {
  casKind,
  casPlan,
  cleanChoices,
  roeLines,
  nineLine,
  checkIn,
  egressPath,
  racetrack,
  nearPart,
  card8,
  brg,
  nm,
  at,
  n180,
  DEF,
  D_MIN,
  JTAC_NM,
  friDist,
} from '../app/js/core/cas.js';
import { cleanAg, agLines, agBox } from '../app/js/core/agrules.js';
import { KM_NM } from '../app/js/core/interdiction.js';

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
const mag = deg => (((deg + 8) % 360) + 360) % 360;
const S0 = o => cleanChoices({ ...DEF, ...o });
// the flight: in from the south-west, two CAS steerpoints, out to the west
const base = o => ({
  route: [
    { n: 1, x: -100, y: -50, ft: 20000 },
    { n: 2, x: -40, y: -20, ft: 20000 },
    { n: 3, x: 0, y: 0, ft: 15000, act: 14 },
    { n: 4, x: 10, y: 10, ft: 15000, act: 14 },
    { n: 5, x: -80, y: 0, ft: 25000 },
  ],
  cas: [2, 3],
  tgt: null,
  jtac: { name: '2nd Infantry HQ', x: -12, y: -18 },
  friends: [
    { name: '2nd Infantry HQ', cat: 'HQ', x: -12, y: -18 },
    { name: '31st Armor', cat: 'Armor', x: -10, y: -5 },
  ],
  enemies: [{ name: '9th Tank', cat: 'Armor', x: 15, y: 15 }],
  threats: [],
  flot: null,
  ...o,
});

// the missions
ck('CAS', casKind('CAS') == 'CAS');
ck('On Call CAS', casKind('On Call CAS') == 'ON CALL CAS');
ck('Pre-Plan CAS', casKind(' pre-plan cas ') == 'PRE-PLAN CAS');
ck('not FAC(A), not Interdiction', casKind('FAC(A)') == null && casKind('Interdiction') == null && casKind('') == null);

// the geometry
ck('bearing east 90', near(brg({ x: 0, y: 0 }, { x: 5, y: 0 }), 90, 1e-9));
ck(
  '10 NM north',
  near(nm({ x: 0, y: 0 }, at({ x: 0, y: 0 }, 0, 10)), 10, 1e-9) && near(at({ x: 0, y: 0 }, 0, 10).y, 10 * KM_NM, 1e-9)
);
ck(
  'the eight directions',
  card8(0) == 'N' &&
    card8(44) == 'NE' &&
    card8(181) == 'S' &&
    card8(330) == 'NW' &&
    card8(338) == 'N' &&
    card8(359) == 'N'
);
ck(
  'the nearest part of a line',
  near(
    nearPart(
      [
        { x: -10, y: 5 },
        { x: 10, y: 5 },
      ],
      { x: 0, y: 0 }
    ).d,
    5 / KM_NM,
    1e-9
  )
);
const rt = racetrack({ x: 0, y: 0 }, 270, 10, 10, 'L');
ck(
  'the hold: from the far end to the IP, the turns on the left of the inbound leg',
  near(rt[1].x, -10 * KM_NM, 1e-9) && rt.slice(2, 14).every(p => p.y > -1e-9)
);
const eg = egressPath({ x: 0, y: 0 }, 0, 'R', { x: 0, y: -30 });
ck(
  'the egress: north 1 NM, a right turn, then to the point',
  near(eg[1].y, KM_NM, 1e-9) && eg.slice(2, -1).every(p => p.x >= -1e-9) && eg[eg.length - 1].y == -30
);

// the choices
const c0 = cleanChoices({ echo: 'drag', hold: 'Z', dist: 99, leg: 'x', cone: 5, egTo: 'nope', turn: 'R' });
ck(
  'the choices checked: drag with no point is AUTO, the limits',
  c0.echo == '' &&
    c0.hold == 'auto' &&
    c0.dist == 40 &&
    c0.leg == 10 &&
    c0.cone == 10 &&
    c0.egTo == 'ip' &&
    c0.turn == 'R'
);
ck('no choices: the defaults', JSON.stringify(cleanChoices(null)) == JSON.stringify(cleanChoices(DEF)));

// AUTO: the letter nearest the way in (STPT 2, south-west of the Echo), the first distance clear
let P = casPlan(base(), S0({}), mag);
ck('AUTO: the Echo on the CAS steerpoint (no target)', P.echo == 'stpt' && P.E.x == 0 && P.E.y == 0);
ck(
  'AUTO: D, ' + D_MIN + ' NM (' + P.call + ')',
  P.letter == 'D' && P.call == 'D' + D_MIN && P.radT == 270 && near(P.IP.x, -D_MIN * KM_NM, 1e-9)
);
ck(
  'the run-in 090 true, 098 magnetic; the final attack heading on it, no offset',
  P.rinT == 90 && P.rinM == 98 && P.fahT == 90 && P.off == '' && P.fahTxt == '083-113'
);
ck(
  'no AAA: the floor 5 000 ft, the block from the CAS altitude 15 000',
  P.floor == 5000 && P.block == 15000 && !P.overAAA
);
ck(
  'the yellow line: no enemy battalion at STPT 3',
  P.checks.some(c => c[1] == 'y' && /No enemy battalion at STPT 3/.test(c[0]))
);
ck(
  'clear: the grey line',
  P.checks.some(c => c[1] === false && /clear of the threats seen/.test(c[0])) && !P.checks.some(c => c[1] === true)
);
// 1.5.0-beta.113 (user): within 10 NM; metres under 1 NM, then miles
ck(
  'distance of a friendly unit',
  friDist(0.54) == '1 000 M' && friDist(0.99) == '1 800 M' && friDist(1) == '1.0 NM' && friDist(5.08) == '5.1 NM'
);
ck('line 8: the nearest friendly SW 6.0 NM (' + P.l8 + ')', P.l8 == 'SW 6.0 NM' && P.near.name == '31st Armor');
ck('the PPT: ECH, IP1, JTA, FRI', P.ppt.map(p => p.k).join() == 'ech,ip1,jta,fri' && P.ppt[3].label == '31st Armor');
ck(
  'OA1 the IP, OA2 the end of the hold, the block',
  P.oa[0].brg == 270 && P.oa[0].nm == D_MIN && P.oa[1].nm == D_MIN + 10 && P.oa[0].ft == 15000
);
ck('the egress back to the IP', P.dest == P.IP && /back to D8/.test(P.egCall));

// the target seen: the Echo on it
P = casPlan(base({ tgt: { name: '9th Tank', x: 15, y: 15, spotted: true } }), S0({}), mag);
ck('the target seen: the Echo on it', P.echo == 'tgt' && P.E.x == 15 && P.E.y == 15);
P = casPlan(base({ tgt: { name: '9th Tank', x: 15, y: 15, spotted: false } }), S0({ echo: 'tgt' }), mag);
ck(
  'the target not seen: the Echo on the steerpoint, a yellow line',
  P.E.x == 0 && P.checks.some(c => c[1] == 'y' && /Target not seen: 9th Tank/.test(c[0]))
);
P = casPlan(base(), S0({ echo: 'jtac' }), mag);
ck('the Echo on the JTAC', P.E.x == -12 && P.E.y == -18);
P = casPlan(base(), S0({ echo: 'drag', ex: 5, ey: 0 }), mag);
ck('the Echo moved: a grey line', P.E.x == 5 && P.checks.some(c => c[1] === false && /The Echo moved/.test(c[0])));

// a radial, magnetic
P = casPlan(base(), S0({ hold: 'R', rad: 240, dist: 12 }), mag);
ck('a radial: the 240 at 12 (232 true)', P.call == 'the 240 at 12' && P.radT == 232 && P.letter == null);
P = casPlan(base(), S0({ hold: 'B', dist: 20 }), mag);
ck('B20', P.call == 'B20' && P.radT == 90 && near(P.IP.x, 20 * KM_NM, 1e-9));

// a SAM west of the Echo: AUTO goes to C
const sam = { name: 'SA-6', x: -40, y: 0, rng: 35, kind: 'sam' };
P = casPlan(base({ threats: [sam] }), S0({}), mag);
ck('the SAM west: AUTO C8 (' + P.call + ')', P.call == 'C8' && P.radT == 180);
ck('...the run-in north, the egress right, clear', P.rinT == 0 && P.egT == 'R' && !P.checks.some(c => c[1] === true));
P = casPlan(base({ threats: [sam] }), S0({ hold: 'D', dist: 10 }), mag);
const red = P.checks.filter(c => c[1] === true).map(c => c[0]);
ck('...the IP slider red', P.bad.ip && !P.bad.block && !P.bad.axis);
ck(
  'D10 in the ring: a red line (' + red[0] + ')',
  red.length == 1 && /^SA-6 21\.6 NM W of the Echo, ring 19 NM: the IP is in it\.$/.test(red[0])
);
// the egress into the ring: the other turn
P = casPlan(base({ threats: [{ name: 'SA-8', x: 8, y: -8, rng: 6, kind: 'sam' }] }), S0({ hold: 'A', dist: 10 }), mag);
const pA = egressPath(P.E, P.fahT, 'L', P.dest),
  pB = egressPath(P.E, P.fahT, 'R', P.dest);
ck(
  'the run-in south, a SAM south-east: the egress turns the other way (' + P.egT + ')',
  P.rinT == 180 && P.egT == 'R' && pA.length > 0 && pB.length > 0
);
P = casPlan(base({ threats: [{ name: 'SA-8', x: -8, y: -8, rng: 6, kind: 'sam' }] }), S0({ hold: 'A', dist: 10 }), mag);
ck('...a SAM south-west: the left turn is the other one (' + P.egT + ')', P.egT == 'L');
P = casPlan(
  base({ threats: [{ name: 'SA-8', x: -8, y: -8, rng: 6, kind: 'sam' }] }),
  S0({ hold: 'A', dist: 10, egT: 'R' }),
  mag
);
ck(
  '...the turn chosen: right, a red line for the egress',
  P.egT == 'R' && P.checks.some(c => c[1] === true && /the egress is in it/.test(c[0]))
);
// more than three rings
const many = [1, 2, 3, 4, 5].map(k => ({ name: 'SA-' + k, x: 2 * k, y: 0, rng: 20, kind: 'sam' }));
P = casPlan(base({ threats: many }), S0({ hold: 'B', dist: 8 }), mag);
ck(
  'five rings: three lines and "2 more"',
  P.checks.filter(c => /^SA-\d/.test(c[0])).length == 3 && P.checks.some(c => /^2 more rings/.test(c[0]))
);

// the AAA on the Echo: the floor over it, the block over the floor; the hold is over the AAA
const aaa = { name: 'ZSU-23-4', x: 1, y: 1, rng: 4, kind: 'aaa' };
P = casPlan(base({ threats: [aaa] }), S0({}), mag);
ck(
  'AAA on the Echo: floor 17 500, block 18 000, over the AAA',
  P.floorA == 17500 && P.floor == 17500 && P.block == 18000 && P.overAAA
);
ck(
  '...a grey line, no red line',
  P.checks.some(c => c[1] === false && /AAA seen near the Echo: minimum altitude 17 500 ft/.test(c[0])) &&
    !P.checks.some(c => c[1] === true)
);
P = casPlan(base({ threats: [aaa] }), S0({ floor: 12000 }), mag);
ck('...the floor slider red', P.bad.floor);
ck(
  'the floor 12 000 under the AAA: a red line for the attack',
  P.checks.some(c => c[1] === true && /ZSU-23-4 .*the attack under 17 400 ft is in it/.test(c[0]))
);
// 1.5.0-beta.42: the same gun on a hill of 2 300 ft
P = casPlan(base({ threats: [{ ...aaa, el: 2300 }] }), S0({}), mag);
ck(
  'AAA on a hill: floor 20 000, block 21 000 (' + P.floor + ', ' + P.block + ')',
  P.floor == 20000 && P.block == 21000 && P.overAAA
);
P = casPlan(base({ threats: [{ ...aaa, el: 2300 }] }), S0({ floor: 17500 }), mag);
ck(
  '...17 500 ft is not over it: red',
  P.bad.floor && P.checks.some(c => c[1] === true && /the attack under 19 700 ft/.test(c[0]))
);
P = casPlan(base(), S0({ block: 10000, floor: 12000 }), mag);
ck(
  'the block under the floor: a red line',
  P.checks.some(c => c[1] === true && c[0] == 'The block is under the minimum altitude.')
);

// the FLOT near the Echo: the final attack heading parallel to it, the side of the offset
const flot = [
  { x: -50, y: 0 },
  { x: 50, y: 30 },
];
P = casPlan(base({ flot }), S0({}), mag);
ck(
  'the FLOT 8 NM north: the final attack heading along it, 080 magnetic, offset right (' + P.fahM + ' ' + P.off + ')',
  P.par && P.fahM == 80 && P.off == 'R' && P.fahTxt == '065-095'
);
P = casPlan(base({ flot }), S0({ fah: 120 }), mag);
ck('the final attack heading chosen: 120, offset left', P.fahM == 120 && P.off == 'L' && P.lo == 105 && P.hi == 135);
P = casPlan(base({ flot }), S0({ fah: 120, off: 'R' }), mag);
ck('...the offset chosen', P.off == 'R');
P = casPlan(
  base({
    flot: [
      { x: -50, y: 40 },
      { x: 50, y: 40 },
    ],
  }),
  S0({}),
  mag
);
ck('a FLOT far from the Echo: the final attack heading on the run-in', !P.par && P.fahT == P.rinT);

// the friendly unit on the attack axis
P = casPlan(base({ friends: [{ name: '5th Infantry', cat: 'Infantry', x: 3, y: 0.3 }] }), S0({ hold: 'D' }), mag);
ck(
  'a friendly 1.6 NM east, the run-in east: a long weapon (' + P.checks.filter(c => c[1] === true).map(c => c[0]) + ')',
  P.checks.some(
    c =>
      c[1] === true &&
      /5th Infantry, 1\.6 NM E of the Echo, is on the attack axis: a long weapon can hit it\./.test(c[0])
  )
);
P = casPlan(
  base({ friends: [{ name: '5th Infantry', cat: 'Infantry', x: -3, y: 0 }] }),
  S0({ hold: 'D', dist: 15 }),
  mag
);
ck(
  '...behind the Echo: a short weapon',
  P.checks.some(c => c[1] === true && /a short weapon/.test(c[0]))
);
P = casPlan(base({ friends: [{ name: '5th Infantry', cat: 'Infantry', x: 0, y: 3 }] }), S0({ hold: 'D' }), mag);
ck('...north of the Echo, the run-in east: not on the axis', !P.checks.some(c => /attack axis/.test(c[0])));

// the JTAC and the enemy side
P = casPlan(base({ jtac: { name: 'HQ', x: 0, y: 40 } }), S0({ hold: 'C', dist: 25 }), mag);
ck(
  'the IP 46 NM from the JTAC: a red line',
  P.checks.some(
    c => c[1] === true && /The IP is \d+ NM from the JTAC: the JTAC of BMS answers only within 30 NM\./.test(c[0])
  )
);
P = casPlan(base({ jtac: { name: 'HQ', x: 0, y: 40 } }), S0({}), mag);
ck('AUTO: an IP within ' + JTAC_NM + ' NM of the JTAC (' + P.call + ')', nm(P.IP, { x: 0, y: 40 }) <= JTAC_NM);
P = casPlan(base({ jtac: null, kind: 'CAS' }), S0({}), mag);
ck(
  'a CAS flight with no JTAC: a yellow line, no JTA',
  P.checks.some(c => c[1] == 'y' && /No JTAC of BMS/.test(c[0])) && P.ppt.map(p => p.k).join() == 'ech,ip1,fri'
);
P = casPlan(base({ jtac: null, kind: 'PRE-PLAN CAS' }), S0({}), mag);
ck('a Pre-Plan CAS flight with no JTAC (the page is for it): no JTAC line', !P.checks.some(c => /JTAC/.test(c[0])));
P = casPlan(base({ kind: 'PRE-PLAN CAS' }), S0({}), mag);
ck(
  'a JTAC: a yellow line, the keyhole can be different',
  P.checks.some(c => c[1] == 'y' && /^The JTAC of BMS \(2nd Infantry HQ\) gives the Echo point, the IP/.test(c[0]))
);
P = casPlan(base(), S0({ hold: 'B', dist: 10 }), mag);
ck(
  'the IP east, near the enemy: a red line',
  P.checks.some(c => c[1] === true && c[0] == 'The IP is nearer to the enemy units seen than to the friendly units.')
);
P = casPlan(base({ enemies: [] }), S0({ hold: 'B', dist: 10 }), mag);
ck('...no enemy seen: no line', !P.checks.some(c => /nearer to the enemy/.test(c[0])));
const hq = { name: 'HQ', cat: 'HQ', x: -5, y: -5 },
  recon = { name: 'Recon', cat: 'Recon', x: -5.5, y: -5 };
P = casPlan(base({ jtac: hq, friends: [hq, recon] }), S0({}), mag);
ck('FRI not on the JTAC (within 1 NM)', P.ppt.map(p => p.k).join() == 'ech,ip1,jta');
P = casPlan(base({ jtac: hq, friends: [hq, recon, { name: 'Armor', cat: 'Armor', x: -10, y: -5 }] }), S0({}), mag);
ck('...FRI the next friendly unit', P.ppt.map(p => p.k).join() == 'ech,ip1,jta,fri' && P.ppt[3].label == 'Armor');

// the egress to the steerpoint after the CAS
P = casPlan(base(), S0({ egTo: 'rt' }), mag);
ck('the egress to STPT 5', P.dest.x == -80 && /to STPT 5/.test(P.egCall));

// the 9-line, the check-in
P = casPlan(base({ flot }), S0({}), mag);
const L9 = nineLine(P, { elev: 820, desc: 'ARMOR', ll: 'N 37 30.000 E 127 00.000' });
ck(
  'the 9-line: D8, 098 offset right, 8.0 NM, 820 FT, the location, no mark, SW, the egress',
  L9.map(l => l[2]).join('|') ==
    'D8|098 · RIGHT|8.0 NM|820 FT|ARMOR|N 37 30.000 E 127 00.000|NONE|' + P.l8 + '|' + P.egCall.toUpperCase()
);
ck('the 9-line with no elevation: blank', nineLine(P, {})[3][2] == '____ FT' && nineLine(P, {})[5][2] == '____');
const ci = checkIn(P, {
  pkg: '4021',
  n: 2,
  ac: 'F-16C',
  gun: '510 × 20MM',
  ag: ['2 GBU-12'],
  tgp: 'SNIPER',
  laser: '1688',
  play: 22.4,
});
ck(
  'the check-in',
  ci.join('|') ==
    'MSN 4021 · 2 × F-16C|D8 · BLOCK 15-17K|510 × 20MM · 2 GBU-12 EACH|TGP SNIPER · LASER 1688 · PLAYTIME 22|ABORT IN THE CLEAR'
);
ck(
  'the check-in with no stores, no TGP',
  checkIn(P, { pkg: '1', n: 1, ac: 'F-16C', gun: '', ag: [], tgp: '', play: null }).slice(2, 4).join('|') ==
    'NO A-G STORES|NO TGP'
);

// the ROE block
ck(
  'the ROE lines',
  roeLines({ lo: 65, hi: 95, floor: 17500 }).join('|') ==
    'CLEARED HOT BEFORE RELEASE|FAH 065-095 · ABOVE 17.5K|ABORT IN THE CLEAR'
);
ck(
  'the long ROE lines',
  /^Final attack heading 065-095, at or above 17 500 ft MSL$/.test(roeLines({ lo: 65, hi: 95, floor: 17500 }, true)[1])
);
const b = cleanAg({ kind: 'CAS', lo: 355, hi: 385, floor: 12000, junk: 1 });
ck(
  'the A-G block of the ROE: kind CAS kept',
  b && b.kind == 'CAS' && b.lo == 355 && b.hi == 25 && b.floor == 12000 && !('junk' in b)
);
ck(
  '...its lines (a cone through north)',
  agLines(b).join('|') == 'CLEARED HOT BEFORE RELEASE|FAH 355-025 · ABOVE 12K|ABORT IN THE CLEAR'
);
ck('...the box of the card', agBox(b).join('|') == 'CLEARED HOT BEF RLS|FAH 355-025 · ABV 12K');
ck('n180', n180(270) == -90 && n180(-190) == 170);

console.log(bad ? 'FAIL - ' + bad + ' of ' + n : 'OK - ' + n + ' CAS checks');
process.exit(bad ? 1 : 0);
