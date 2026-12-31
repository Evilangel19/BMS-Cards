// Lethality, minimum acceptable release altitude and safe escape (core/lethal.js): the envelope classes, the bomb names, the three MRAs, the escape check.
import { computePopup } from '../app/js/core/popup.js';
import { computeHadb, computeToss } from '../app/js/core/strike.js';
import {
  analyse,
  envelope,
  bombClass,
  fragClass,
  pickBomb,
  isGuided,
  maneuvers,
  recoveryMra,
  escapePath,
} from '../app/js/core/lethal.js';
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
const T = { n: 0, e: 0 },
  R = { n: -30000, e: 0 };
// envelope: the maximum fragment envelopes of the graphs (frag.js), 1 000 lb blended and flagged
const e5 = envelope(500),
  e10 = envelope(1000),
  e20 = envelope(2000);
ck(
  '500 lb (MK-82 graph): about 3 700 ft out, 3 050 ft up over the impact, 26 s ' + [e5.out, e5.up, e5.t],
  near(e5.out, 3700, 60) && near(e5.up, 3050, 60) && near(e5.t, 26.5, 0.5) && !e5.approx
);
ck(
  '2000 lb (MK-84 graph): about 3 700 ft out, 3 100 ft up, 28 s ' + [e20.out, e20.up, e20.t],
  near(e20.out, 3700, 60) && near(e20.up, 3100, 60) && near(e20.t, 28, 0.5) && !e20.approx
);
ck('1000 lb lies between the two and is approximate', e10.t >= e5.t && e10.t <= e20.t && e10.approx);
ck(
  'weights outside the classes stay on the nearest class',
  envelope(250).up === e5.up && envelope(4000).up === e20.up && envelope(0) === null
);
// the fragments in time: high up for a moment, low down for most of the fall, the far edge late and briefly (read from the graph)
const W = (r, z) => e5.model.win(r, z);
ck('over the impact at 3 000 ft: about 7-11 s ' + W(0, 3000), W(0, 3000)[0] > 6 && W(0, 3000)[1] < 12);
ck('over the impact at 1 000 ft: about 1-23 s ' + W(0, 1000), W(0, 1000)[0] < 2 && W(0, 1000)[1] > 21);
ck('3 500 ft out, 300 ft up: briefly about 13 s ' + W(3500, 300), W(3500, 300)[0] > 11 && W(3500, 300)[1] < 16);
ck('2 500 ft out, 2 000 ft up: outside the envelope', W(2500, 2000) === null && W(5000, 0) === null);
// bomb names from the loadout
ck(
  'MK-82 / GBU-12 / GBU-38 are 500 lb',
  [bombClass('Mk-82'), bombClass('GBU-12'), bombClass('GBU-38')].every(c => c && c.lb === 500)
);
ck(
  'JDAM / GBU-54 / JSOW are guided, free-fall and laser bombs are not',
  isGuided('GBU-31(v)3/B /AP') &&
    isGuided('GBU-38') &&
    isGuided('GBU-54') &&
    isGuided('AGM-154A JSOW') &&
    !isGuided('Mk-82') &&
    !isGuided('GBU-12B/B') &&
    !isGuided('GBU-100') &&
    !isGuided('')
);
ck(
  'the BMS names with suffixes are recognised (GBU-12B/B /HE, Mk-82 AIR, GBU-31(v)1/B /HE, GBU-10C)',
  bombClass('GBU-12B/B /HE').lb === 500 &&
    bombClass('Mk-82 AIR').lb === 500 &&
    bombClass('GBU-31(v)1/B /HE').lb === 2000 &&
    bombClass('GBU-10C/B').lb === 2000 &&
    bombClass('GBU-100') === null
);
ck(
  'MK-83 and GBU-32 are 1000 lb, MK-84 and GBU-31 2000 lb',
  bombClass('Mk-83').lb === 1000 &&
    bombClass('GBU-32').lb === 1000 &&
    bombClass('Mk-84 AIR').lb === 2000 &&
    bombClass('GBU-31(V)1').lb === 2000
);
ck(
  'cluster, incendiary, armour-piercing, missiles and unknown weapons are not covered',
  ['CBU-87', 'CBU-105', 'Mk-77', 'BLU-109', 'GBU-24', 'AGM-65', 'JSOW', 'Mk-20 Rockeye', 'Fuel tank'].every(
    w => bombClass(w) === null
  )
);
// 1.5.0-beta.103 (user): the GBU-24 and GBU-27 had none; the WCD gives the GBU-24/B the BlastRadius of the Mk-84 (550)
ck(
  'GBU-24 and GBU-27: the fragments of the 2 000 lb class; GBU-28 none',
  ['GBU-24/B /HE', 'GBU-24A/B /AP', 'GBU-27/B /AP'].every(w => (fragClass(w) || {}).lb === 2000) &&
    fragClass('GBU-28/B /AP') === null
);
ck(
  'the other bombs of the WCD have the fragments of their class; cluster, fuel-air and practice bombs have none',
  fragClass('BGL-250').lb === 500 &&
    fragClass('SBU-64').lb === 500 &&
    fragClass('GCS-1 Mk82').lb === 500 &&
    fragClass('GCS-1 JM117').lb === 500 &&
    fragClass('Al Tariq').lb === 500 &&
    fragClass('BGL-400').lb === 1000 &&
    fragClass('OFAB-500').lb === 1000 &&
    fragClass('BGL-1000').lb === 2000 &&
    fragClass('Mk-84').lb === 2000 &&
    ['BLG-66', 'ODAB-500', 'BDU-59/B', 'OFAB-100', 'CBU-87', 'GBU-28'].every(w => fragClass(w) === null)
);
ck(
  'a mixed loadout picks the heaviest covered bomb and lists the others as skipped',
  (() => {
    const p = pickBomb([{ name: 'Mk-82' }, { name: 'Mk-84' }, { name: 'AIM-9M' }]);
    return p.lb === 2000 && p.name === 'Mk-84' && p.skipped.join() === 'AIM-9M';
  })() && pickBomb([{ name: 'CBU-87' }]) === null
);
ck(
  'manoeuvres by dive angle: turning to 20, level turning to 25, CLM to 60, none above',
  maneuvers(15).length === 3 && maneuvers(22).length === 2 && maneuvers(40).length === 1 && maneuvers(61).length === 0
);
// pop-up: the three MRAs and the escape check
const r = computePopup(T, R, { releaseAltitude: 2000, diveAngle: 15, ad1: 4, ad2: 6 });
ck('recovery MRA equals the engine MRA of the pop-up', near(recoveryMra(r.v), r.v.mra, 1));
const a = analyse(r, e5, [4, 6]);
ck(
  'the MRA is the highest of the three',
  a.mra.value === Math.max(a.mra.frag, a.mra.recovery, a.mra.arming) && a.mra.frag > 0
);
ck(
  '2000 ft is below the MRA of a 15 deg MK-82 drop (the arming delay of 6 s): the release altitude is red',
  a.below && a.flags.releaseAltitude
);
{
  const lo = analyse(computePopup(T, R, { releaseAltitude: 1000, diveAngle: 15 }), e5, [0]);
  ck(
    '1000 ft in a 15 deg dive: inside the fragments of the first bomb, below the fragmentation MRA ' + lo.mra.frag,
    lo.viol && lo.viol.bomb === 1 && lo.mra.frag > 1000 && lo.mra.frag < 2000
  );
}
const hi = analyse(
  computePopup(T, R, { releaseAltitude: a.mra.value + 200, diveAngle: 15, ad1: 1, ad2: 2 }),
  e5,
  [1, 2]
);
ck(
  'above the MRA the path is clear and nothing is red',
  !hi.below && hi.viol === null && Object.keys(hi.flags).length === 0
);
ck(
  'the MRA does not depend on the altitude chosen (a floor, the same value at 2 000 and 6 000 ft)',
  analyse(computePopup(T, R, { releaseAltitude: 6000, diveAngle: 15, ad1: 1, ad2: 2 }), e5, [1, 2]).mra.value ===
    analyse(computePopup(T, R, { releaseAltitude: 2000, diveAngle: 15, ad1: 1, ad2: 2 }), e5, [1, 2]).mra.value
);
ck(
  'a longer arming delay than the fall time turns the AD slider red',
  analyse(r, e5, [4, 9]).flags.ad1 && !analyse(r, e5, [1, 2]).flags.ad0
);
ck(
  'a steeper dive costs more altitude in the recovery',
  recoveryMra(computePopup(T, R, { diveAngle: 40, releaseAltitude: 5000 }).v) >
    recoveryMra(computePopup(T, R, { diveAngle: 20, releaseAltitude: 5000 }).v)
);
ck(
  'a dive release below the recovery altitude turns dive angle, speed and altitude red',
  (() => {
    const q = analyse(computePopup(T, R, { releaseAltitude: 300, diveAngle: 30 }), e5, [0, 0]);
    return q.flags.releaseAltitude && q.flags.diveAngle && q.flags.releaseSpeed;
  })()
);
ck(
  'without an envelope (bomb not covered) only the recovery and arming limits remain',
  (() => {
    const q = analyse(r, null, [4, 6]);
    return q.mra.frag === null && q.viol === undefined && q.mra.value === Math.max(q.mra.recovery, q.mra.arming);
  })()
);
ck('a heavier bomb needs at least as much altitude as the 500 lb one', analyse(r, e20, [4, 6]).mra.frag >= a.mra.frag);
ck(
  'a stick (4 bombs, 100 ft) is checked against the last impact too: its MRA is not lower than the single bomb',
  analyse(computePopup(T, R, { releaseAltitude: 3000, diveAngle: 30, ripplePulses: 4, stickSpacing: 100 }), e5, [1]).mra
    .frag >=
    analyse(computePopup(T, R, { releaseAltitude: 3000, diveAngle: 30 }), e5, [1]).mra.frag - 100
);
ck(
  'the lethal window runs from the first impact to the lethality time after the last',
  (() => {
    const q = analyse(
      computePopup(T, R, { releaseAltitude: 5000, diveAngle: 30, ripplePulses: 4, stickSpacing: 100 }),
      e5,
      [1]
    );
    return q.window.from > 0 && q.window.to > q.window.from + 25;
  })()
);
const p = escapePath({ alt: 3000, speedKt: 500, diveDeg: 20, stickDur: 0, x0: -8000 }, 12);
ck(
  'the escape path dives for 2 s, then pulls through level and climbs to 30 deg',
  p[0].g < 0 &&
    near(p[10].g, p[0].g, 1e-9) &&
    p[p.length - 1].g > 0.5 &&
    near(p[p.length - 1].g, (30 * Math.PI) / 180, 0.01)
);
// HADB and toss
const h = analyse(computeHadb(T, R, {}), e5, [4, 6]);
ck(
  'HADB: a high release has its own MRA, well under the release altitude',
  h.mra.value > 0 && h.mra.value < 12000 && !h.below
);
const t = analyse(computeToss(T, R, {}), e5, [4, 6]);
ck('TOSS: the aircraft is far outside the radius; the toss has no MRA', t.far.ok && t.mra.value === null);
console.log(`${n - bad}/${n} lethal checks passed`);
process.exit(bad ? 1 : 0);
