// The laser of the A-G pages (core/laser.js, 1.5.0-beta.87): the laser kinds, the start time, the targeting pods, the codes, who lases.
import { laserKind, laserStart, isTgp, codeOk, laseCheck, LASER_CODE_DEF } from '../app/js/core/laser.js';

let n = 0,
  bad = 0;
const ck = (name, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name);
  }
};

// the names of the WCD of BMS 4.38.2 and their Guidance flags
ck('GBU-12 Paveway II', laserKind('GBU-12B/B /HE', 8) == 'pw2');
ck('GBU-10 Paveway II', laserKind('GBU-10C/B /HE', 8) == 'pw2');
ck('GBU-16 Paveway II', laserKind('GBU-16/B /HE', 8) == 'pw2');
ck('GBU-49 Paveway II (Guidance 0 in the WCD, laser by the TO)', laserKind('GBU-49/B /HE', 0) == 'pw2');
ck('GBU-24 Paveway III', laserKind('GBU-24A/B /AP', 8) == 'pw3');
ck(
  'GBU-22, 27, 28 Paveway III',
  ['GBU-22/B /HE', 'GBU-27/B /AP', 'GBU-28/B /AP'].every(x => laserKind(x, 8) == 'pw3')
);
ck('GBU-54 Laser JDAM (Guidance 0)', laserKind('GBU-54/B /HE', 0) == 'ljdam');
ck(
  'KAB-500L and BGL: laser by the Guidance flag',
  laserKind('KAB-500L', 8) == 'lgb' && laserKind('BGL-1000', 8) == 'lgb'
);
ck('AGM-65L', laserKind('AGM-65L', 0) == 'mav');
ck(
  'GBU-31, GBU-38, Mk-82, AGM-65D: no laser',
  ['GBU-31(v)1/B /HE', 'GBU-38/B /HE', 'Mk-82', 'AGM-65D'].every(x => !laserKind(x, 0))
);
ck('KAB-500/Kr (TV, Guidance 16): no laser', !laserKind('KAB-500/Kr', 16));

ck('start time: Paveway II 12 s, Paveway III 20 s', laserStart('pw2') == 12 && laserStart('pw3') == 20);
ck('start time: the other laser bombs 8 s (estimated)', laserStart('lgb') == 8);
ck('start time: none for the Laser JDAM and the AGM-65L', laserStart('ljdam') == null && laserStart('mav') == null);

ck(
  'targeting pods',
  [
    'AN/AAQ-33 SNIPER',
    'AN/AAQ-28(v)',
    'AN/ASQ-228 ATFLIR',
    'AN/AAS-38',
    'AN/AAQ-14 LANTIRN',
    'Damocles Pod',
    'ATLIS-2',
    'EOTGP',
    'R B-1 TGP',
  ].every(isTgp)
);
ck(
  'not targeting pods',
  !['AN/AAQ-13 NAVPOD', 'J/AAQ-2 NAVPOD', 'Aeros Recon Pod', 'U95 ECM Pod', 'AN/ASQ-213 HTS', 'AN/AAS-35'].some(isTgp)
);

ck('codes: 1688 is the default and valid', LASER_CODE_DEF == 1688 && codeOk(1688));
ck('codes: 1111, 1511, 1788 valid', [1111, 1511, '1788'].every(codeOk));
ck(
  'codes: 1110, 1789, 1819, 2111, 1590, blank not valid',
  [1110, 1789, 1819, 2111, 1590, ''].every(c => !codeOk(c))
);

ck('a TGP: nothing', laseCheck({ kind: 'pw2', tgp: true, jtac: false }).level == null);
ck('loadout not known: nothing', laseCheck({ kind: 'pw2', tgp: null, jtac: false }).level == null);
ck('not a laser weapon: nothing', laseCheck({ kind: null, tgp: false, jtac: false }).level == null);
ck('no TGP, no JTAC: red', laseCheck({ kind: 'pw2', tgp: false, jtac: false }).level == 'red');
// 1.5.0-beta.88: the pod is on another aircraft of the flight
const w = laseCheck({ kind: 'pw2', tgp: false, jtac: false, other: 2 });
ck(
  'no TGP here, one on #2: red, the line says who',
  w.level == 'red' && /#2 has one/.test(w.text) && !/nobody/.test(w.text)
);
const j = laseCheck({ kind: 'pw3', tgp: false, jtac: true });
ck(
  'no TGP, a JTAC: yellow, ask the JTAC (radio menu 5)',
  j.level == 'yellow' && /JTAC/.test(j.text) && /menu 5/.test(j.text)
);

console.log(`laser: ${n - bad}/${n} passed`);
if (bad) process.exit(1);
