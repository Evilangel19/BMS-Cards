// The bombs of the A-G pages (core/bombs.js, bmsdata parseBombTable): kinds, the table of the WCD, the glide and the limits of the guided bombs.
import { bombKind, glideRatio, glideFall, fallOf, guidedBlank, JDAM_LD } from '../app/js/core/bombs.js';
import { parseBombTable } from '../app/js/bmsdata/bmsdata.js';
import { bombFall } from '../app/js/core/popup.js';
let n = 0,
  bad = 0;
const ck = (name, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name);
  }
};
const W = (num, name, lb, drag, guid, range, blast) =>
  `<WCD Num="${num}"><Name>${name}</Name><Weight>${lb}</Weight><Drag>${drag}</Drag><Guidance>${guid}</Guidance><Range>${range}</Range><BlastRadius>${blast}</BlastRadius></WCD>`;
const xml =
  '<WCDRecords>' +
  W(1, 'Mk-82', 500, 9, 0, 0, 293) +
  W(2, 'GBU-12B/B /HE', 611, 10, 8, 1, 293) +
  W(3, 'CBU-87/B CEM', 950, 20, 0, 0, 2000) +
  W(4, 'GBU-31(v)1/B /HE', 2036, 10, 0, 2, 550) +
  W(5, 'AGM-154A JSOW-A', 1200, 16, 2, 25, 1650) +
  W(6, 'GBU-39/B SDB /HE', 285, 7, 2, 90, 207) +
  W(7, 'AIM-120C', 335, 1, 4, 40, 0) +
  W(8, 'Mk-84', 0, 10, 0, 0, 550) +
  '</WCDRecords>';
const T = parseBombTable(xml),
  by = Object.fromEntries(T.map(b => [b.name, b]));
ck('table: bombs only, a weight is needed', T.length === 6 && !by['AIM-120C'] && !by['Mk-84']);
ck(
  'table: fields',
  by['AGM-154A JSOW-A'].lb === 1200 && by['AGM-154A JSOW-A'].range === 25 && by['GBU-12B/B /HE'].guid === 8
);
ck(
  'kinds',
  bombKind('Mk-82') === 'ff' &&
    bombKind('GBU-12B/B /HE') === 'ff' &&
    bombKind('GBU-24A/B /AP') === 'ff' &&
    bombKind('CBU-87/B CEM') === 'cbu' &&
    bombKind('CBU-103/B') === 'cbu' &&
    bombKind('GBU-31(v)3/B /AP') === 'jdam' &&
    bombKind('GBU-38/B /HE') === 'jdam' &&
    bombKind('GBU-49/B /HE') === 'jdam' &&
    bombKind('AGM-154C JSOW-C') === 'iam' &&
    bombKind('GBU-39/B SDB /HE') === 'iam' &&
    bombKind('GBU-53/B SDB II') === 'iam' &&
    bombKind('BDU-33D/B') === 'ff' &&
    bombKind('BLU-1/B') === 'other' &&
    bombKind('') === 'other'
);
ck(
  'GBU-10 / 12 / 16 are not taken for the JDAM (GBU-31...) or the SDB (GBU-39)',
  bombKind('GBU-10C/B /HE') === 'ff' && bombKind('GBU-16/B /HE') === 'ff'
);
// glide
const js = by['AGM-154A JSOW-A'],
  sdb = by['GBU-39/B SDB /HE'],
  jd = by['GBU-31(v)1/B /HE'];
ck(
  'glide ratio: IAM from the range over 40 000 ft, JDAM the estimate, others none',
  Math.abs(glideRatio(js) - (25 * 6076.12) / 40000) < 1e-9 &&
    glideRatio(jd) === JDAM_LD &&
    glideRatio(by['Mk-82']) === 0
);
const g = glideFall(js, 40000, 300);
ck(
  'JSOW from 40 000 ft glides 25 NM (the range of the WCD)',
  Math.abs(g.range / 6076.12 - 25) < 1e-6 && g.est === true
);
ck('glide: half the altitude, half the range', Math.abs(glideFall(js, 20000, 300).range - g.range / 2) < 1e-6);
ck(
  'glide: time = path / speed, track ends on the ground at the range',
  Math.abs(g.time - Math.hypot(40000, g.range) / (300 * 1.68781)) < 1e-6 &&
    g.track.at(-1).alt === 0 &&
    g.track.at(-1).x === g.range
);
ck(
  'SDB reaches farther than the JSOW from the same altitude',
  glideFall(sdb, 30000, 300).range > glideFall(js, 30000, 300).range
);
ck(
  'glide: nothing without altitude, speed or a ratio',
  glideFall(js, 0, 300) === null && glideFall(js, 100, 0) === null && glideFall(by['Mk-82'], 1000, 300) === null
);
const bf = bombFall(5000, 450, 10, 'low_drag', false),
  ff = fallOf(by['Mk-82'], 5000, 450, 10, 'low_drag', false);
ck(
  'free fall and CBU: the drag model of the pages, as before',
  ff.range === bf.range &&
    ff.time === bf.time &&
    fallOf(by['CBU-87/B CEM'], 5000, 450, 10, 'low_drag', false).range === bf.range
);
ck(
  'JDAM, JSOW and SDB: the glide',
  fallOf(jd, 20000, 450, 0).est === true && fallOf(js, 20000, 450, 0).range === glideFall(js, 20000, 450).range
);
// limits
const ok = { mach: 0.8, alt: 25000, pitch: 0, bank: 0, bearing: 10, impactDeg: 25, impactFps: 700 };
ck('IAM: in zone when all limits are met', guidedBlank('iam', ok).length === 0);
ck(
  'IAM: Mach 0.55 and 0.97, 41 000 ft, pitch 31, bank 31, bearing 61 each blank',
  [{ mach: 0.55 }, { mach: 0.97 }, { alt: 41000 }, { pitch: 31 }, { pitch: -31 }, { bank: 31 }, { bearing: -61 }].every(
    d => guidedBlank('iam', { ...ok, ...d }).length === 1
  )
);
ck(
  'IAM: the limits themselves are in (0.6, 0.95, 40 000, 30, 60)',
  guidedBlank('iam', { ...ok, mach: 0.6, alt: 40000, pitch: 30, bank: 30, bearing: 60 }).length === 0
);
ck('IAM: a loft is blanked with its reason', guidedBlank('iam', ok, true).join().includes('loft'));
ck('JDAM: in range when all limits are met, a loft is allowed', guidedBlank('jdam', ok, true).length === 0);
ck(
  'JDAM: Mach 0.45 and 1.6, bearing 61, pitch 61, impact 19 deg, 1 250 ft/s each blank',
  [{ mach: 0.45 }, { mach: 1.6 }, { bearing: 61 }, { pitch: 61 }, { impactDeg: 19 }, { impactFps: 1250 }].every(
    d => guidedBlank('jdam', { ...ok, ...d }).length === 1
  )
);
ck('free fall: no guided limits', guidedBlank('ff', { ...ok, mach: 3 }).length === 0);
console.log(bad ? 'bombs: ' + bad + ' FAILED' : 'bombs: ' + n + '/' + n + ' checks passed');
process.exit(bad ? 1 : 0);
