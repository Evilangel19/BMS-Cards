// The unguided rockets in A-G > Pop-up and HADB (core/rocket.js): the limits of the training rules (AFMAN 11-2F-16 V1 5.5.4) on the sliders of the page.
import { rocketChecks, MAX_RANGE, MIN_REC_LOW, MIN_REC_HIGH } from '../app/js/core/rocket.js';
import { parseRocketTable } from '../app/js/bmsdata/bmsdata.js';

let n = 0,
  bad = 0;
const ok = (name, c) => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL', name);
  }
};
const R = (dive, alt, tas = 440) => rocketChecks({ dive, alt, tas });
const none = r => Object.keys(r.flags).length == 0;

ok('constants: 1 000 / 4 000 ft', MIN_REC_LOW == 1000 && MIN_REC_HIGH == 4000);
let r = R(20, 4000);
ok('20° / 4 000 ft: no red, low altitude profile', none(r) && r.profile == 'low' && r.minRec == 1000 && r.hit == 1000);
r = R(20, 2500);
ok('20° / 2 500 ft: still above 1 000 ft after the pull-out', none(r));
r = R(20, 1200);
ok(
  '20° / 1 200 ft: the pull-out ends under 1 000 ft: Release alt. red',
  !!r.flags.releaseAltitude && !r.flags.diveAngle
);
r = R(30, 9000, 450);
ok(
  '30° / 9 000 ft: no red, high altitude profile, hit 500 ft',
  none(r) && r.profile == 'high' && r.minRec == 4000 && r.hit == 500
);
r = R(20, 5200);
ok('20° / 5 200 ft: the recovery stays above 4 000 ft: high profile', none(r) && r.profile == 'high');
r = R(35, 9000, 450);
ok('35°: beyond the 30° of the pass: Dive angle red', !!r.flags.diveAngle && !r.flags.releaseAltitude);
r = R(10, 4000);
ok('10° / 4 000 ft: slant range over 3 NM: Release alt. red', r.slant > MAX_RANGE && !!r.flags.releaseAltitude);
r = R(10, 3000);
ok('10° / 3 000 ft: 17 276 ft slant range: no red', none(r));
ok('no speed limit: the speed has no flag', !('releaseSpeed' in R(20, 4000, 600).flags));
ok('the list has the line of every red', R(35, 900).list.length == 2);
// the rocket table of the WCD (made-up file): the warheads of the launchers and the rocket types, no racks, no AI copies, no smoke
const w = (num, name, str) => `<WCD Num="${num}"><Name>${name}</Name><Strength>${str}</Strength></WCD>`;
const rt = parseRocketTable(
  [
    w(1, 'LAU-68/131 /HE', 105),
    w(2, 'LAU-68/131 /WP', 0),
    w(3, 'LAU-3/A /HE (G)', 110),
    w(4, 'R LAU-7', 0),
    w(5, 'M151 2.75in HE', 125),
    w(6, 'LAU-68/131 /HE', 105),
    w(7, '20mm M61', 15),
  ].join('\n')
);
ok(
  'rocket table: LAU-68 HE and M151 only, once each',
  rt.length == 2 && rt[0].name == 'LAU-68/131 /HE' && rt[1].n == 5
);

console.log(bad ? bad + ' FAILED of ' + n : 'run-rocket: ' + n + ' ok');
process.exit(bad ? 1 : 0);
