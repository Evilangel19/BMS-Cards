// The gun (every gun of the game, the F-16 M61A1 limits) in A-G > Pop-up and HADB (core/gun.js): the limits of the training rules (AFMAN 11-2F-16 V1 5.5.1, V3 6.3.3; MCH 11-F16 V5 5.9).
// Made-up passes, no BMS file.
import { parseGunTable } from '../app/js/bmsdata/bmsdata.js';
import { gunChecks, strafeClass, minRecovery, slantOf, pullLoss, FOUL_FT } from '../app/js/core/gun.js';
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

// the classes and the minimum altitudes
ok('15° is low angle', strafeClass(15) == 'low' && strafeClass(15.1) == 'high');
ok('minimum recovery 75 / 1000 / 1500', minRecovery(12) == 75 && minRecovery(30) == 1000 && minRecovery(31) == 1500);
ok('slant of 600 ft at 10°', near(slantOf(600, 10), 3455, 2));
ok('pull-out loss grows with the dive', pullLoss(450, 30) > pullLoss(450, 15) && pullLoss(450, 15) > pullLoss(450, 5));

// low angle strafe, 10°, 440 KTAS (about 440 KCAS low down), open fire at 4 000 ft slant range (the usual one): no check
let r = gunChecks({ dive: 10, alt: 4000 * Math.sin((10 * Math.PI) / 180), tas: 440, elev: 0 });
ok('usual low angle pass: no red', r.list.length == 0 && r.kind == 'low');
ok('the window is about 2.7 s', near(r.window, (4000 - FOUL_FT) / (440 * 1.68781), 0.01));
// inside the foul line
r = gunChecks({ dive: 10, alt: 300, tas: 500, elev: 0 });
ok(
  'open fire inside the foul line: Release alt. red',
  !!r.flags.releaseAltitude && /foul line/.test(r.flags.releaseAltitude)
);
// less than 1 s of fire
r = gunChecks({ dive: 10, alt: 2400 * Math.sin((10 * Math.PI) / 180), tas: 500, elev: 0 });
ok('2 400 ft slant: under 1 s of fire, red', !!r.flags.releaseAltitude && /s of fire/.test(r.flags.releaseAltitude));
// too far for the in-range cue
r = gunChecks({ dive: 10, alt: 6000 * Math.sin((10 * Math.PI) / 180), tas: 500, elev: 0 });
ok('6 000 ft slant: beyond the in-range cue', !!r.flags.releaseAltitude && /in-range/.test(r.flags.releaseAltitude));
// speed
r = gunChecks({ dive: 10, alt: 700, tas: 560, elev: 0 });
ok('560 KTAS low: over 450 KCAS, Release speed red', !!r.flags.releaseSpeed);
r = gunChecks({ dive: 10, alt: 700, tas: 450, elev: 0 });
ok('450 KTAS low: no speed flag', !r.flags.releaseSpeed);
// a dive too shallow for the pull-out above 75 ft at the foul line
r = gunChecks({ dive: 3, alt: 400, tas: 450, elev: 0 });
ok('3° dive: the recovery is below 75 ft, Dive angle red', !!r.flags.diveAngle);
r = gunChecks({ dive: 10, alt: 700, tas: 450, elev: 0 });
ok('10° dive: the recovery is above 75 ft', !r.flags.diveAngle);

// high angle strafe, 30°: 4 000-3 500 ft AGL open fire is the usual one (V5 5.9.3)
r = gunChecks({ dive: 30, alt: 3600, tas: 400, elev: 0 });
ok('30°, 3 600 ft AGL: high angle, minimum 1 000 ft', r.kind == 'high' && r.minRec == 1000);
ok(
  '30°, 3 600 ft AGL: about 7 200 ft slant range, red (the usual is 6 200)',
  !!r.flags.releaseAltitude && r.slant > 7000
);
r = gunChecks({ dive: 30, alt: 3000, tas: 400, elev: 0 });
ok('30°, 3 000 ft AGL: 6 000 ft slant range, a window of fire', r.list.length == 0 && r.window > 2);
r = gunChecks({ dive: 30, alt: 1500, tas: 400, elev: 0 });
ok('30°, 1 500 ft AGL: the pull-out does not fit above 1 000 ft', !!r.flags.releaseAltitude);
r = gunChecks({ dive: 45, alt: 3000, tas: 400, elev: 0 });
ok('45°: the minimum is 1 500 ft', r.minRec == 1500);
r = gunChecks({ dive: 45, alt: 4300, tas: 400, elev: 0 });
ok('45°, 4 300 ft AGL: 6 080 ft slant range, a window of fire', !r.flags.releaseAltitude);
// the HADB at 12 000 ft and 45° is far from the gun range
r = gunChecks({ dive: 45, alt: 12000, tas: 450, elev: 0 });
ok('HADB 12 000 ft / 45°: beyond the usual open fire', !!r.flags.releaseAltitude);

// the gun table of the WCD (made-up file): guns with a rate above 1; AAA, CIWS, tail guns and machine guns are left out
const w = (n, name, rps) => `<WCD Num="${n}"><Name>${name}</Name><BulletRoundsPerSec>${rps}</BulletRoundsPerSec></WCD>`;
const gt = parseGunTable(
  [
    w(1, '20mm M61', 100),
    w(2, '30mm GAU8', 61),
    w(3, '23mm AAA', 24),
    w(4, '20mm Phalanx', 75),
    w(5, '12.7mm Quad', 65),
    w(6, '7.62mm MG', 1),
    w(7, '20mm M61', 100),
  ].join('\n')
);
ok(
  'gun table: M61 and GAU-8 only, once each',
  gt.length == 2 && gt[0].name == '20mm M61' && gt[1].name == '30mm GAU8' && gt[1].n == 2
);

console.log(bad ? bad + ' FAILED of ' + n : 'run-gun: ' + n + ' ok');
process.exit(bad ? 1 : 0);
