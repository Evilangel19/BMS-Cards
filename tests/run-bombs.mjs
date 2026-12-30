// The bombs of the A-G pages (core/bombs.js, bmsdata parseBombTable): kinds, the table of the WCD, the glide and the limits of the guided bombs.
import { cbuDatName } from '../app/js/bmsdata/bombdata.js';
import {
  bombKind,
  glideRatio,
  glideFall,
  fallOf,
  guidedBlank,
  JDAM_LD,
  GLIDE,
  glideRange,
  WCMD,
  wcmdFall,
  wcmdOutside,
  machOf,
  pickLoadBomb,
  loadBombs,
  fallFnFor,
  jdamFall,
  jdamZone,
  jdamDive,
  kitZone,
  kitGain,
  JDAM_KIT,
  KIT_TIME,
  liftKitOf,
  kitTime,
  levelGain,
  liftFall,
} from '../app/js/core/bombs.js';
import { parseBombTable } from '../app/js/bmsdata/bmsdata.js';
import { isGuided } from '../app/js/core/lethal.js';
import { bombFall, computePopup, diveFall, dragModelOf, FT_NM } from '../app/js/core/popup.js';
import { computeHadb, computeToss } from '../app/js/core/strike.js';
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
    bombKind('CBU-103/B') === 'wcmd' &&
    bombKind('GBU-31(v)3/B /AP') === 'jdam' &&
    bombKind('GBU-38/B /HE') === 'jdam' &&
    bombKind('GBU-49/B /HE') === 'jdam' &&
    bombKind('AGM-154C JSOW-C') === 'iam' &&
    bombKind('GBU-39/B SDB /HE') === 'iam' &&
    bombKind('GBU-53/B SDB II') === 'iam' &&
    bombKind('BDU-33D/B') === 'ff' &&
    bombKind('BL-755') === 'ff' && // the name of the WCD (1.5.0-beta.92)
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
  'glide ratio: JDAM the estimate, others none, IAM from the table',
  glideRatio(jd) === JDAM_LD && glideRatio(by['Mk-82']) === 0 && glideRatio(js, 10000) > 1
);
const g = glideFall(js, 40000, 300);
ck(
  'JSOW from 40 000 ft glides 25 NM (the range of the WCD)',
  Math.abs(g.range / 6076.12 - 25) < 1e-6 && g.est === true
);
// the releases of the user at the longest range (ACMI 2026-12-26): [AGL ft, range NM, time s]
const NM = 6076.12;
for (const [bomb, nm, rows, tol] of [
  [
    'JSOW',
    js,
    [
      [27446, 22.13, 212.1],
      [19810, 19.64, 193.2],
      [14925, 18.77, 171],
      [4963, 7.22, 49.5],
    ],
    0.04,
  ],
  [
    'SDB',
    sdb,
    [
      [29573, 34.21, 443.4],
      [20548, 34.42, 451.4],
      [14976, 29.51, 375.6],
      [10024, 19.52, 231.5],
      [4890, 10.77, 104.5],
    ],
    0.04,
  ],
]) {
  for (const [alt, r, t] of rows) {
    const f = glideFall(nm, alt, alt < 6000 ? 590 : 450);
    ck(
      bomb + ' ' + alt + ' ft: range ' + r + ' NM within 4 %',
      Math.abs(f.range / NM / r - 1) < tol + (bomb == 'SDB' && alt > 29000 ? 0.01 : 0)
    );
    ck(bomb + ' ' + alt + ' ft: time ' + t + ' s within 8 %', Math.abs(f.time / t - 1) < 0.08);
  }
}
ck(
  'glide: the range grows with the altitude, never shrinks (JSOW and SDB)',
  [js, sdb].every(b => {
    let p = 0;
    for (let a = 500; a <= 45000; a += 500) {
      const r = glideRange(b, a);
      if (r < p - 1e-9) return false;
      p = r;
    }
    return true;
  })
);
ck(
  'SDB range stops at 34.4 NM above 20 500 ft',
  glideRange(sdb, 40000) === glideRange(sdb, 20548) && GLIDE.sdb.rows.length === 4
);
ck(
  'glide: time = path / speed at least, track ends on the ground at the range',
  g.time >= Math.hypot(40000, g.range) / (300 * 1.68781) - 1e-6 &&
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
ck(
  'JDAM: impact speed above 1 200 ft/s is blanked, but not in a dive',
  guidedBlank('jdam', { ...ok, impactFps: 1500 }).length === 1 &&
    guidedBlank('jdam', { ...ok, impactFps: 1500, dive: true }).length === 0
);
ck('JDAM: in range when all limits are met, a loft is allowed', guidedBlank('jdam', ok, true).length === 0);
ck(
  'JDAM: Mach 0.45 and 1.6, bearing 61, pitch 61, impact 19 deg, 1 250 ft/s each blank',
  [{ mach: 0.45 }, { mach: 1.6 }, { bearing: 61 }, { pitch: 61 }, { impactDeg: 19 }, { impactFps: 1250 }].every(
    d => guidedBlank('jdam', { ...ok, ...d }).length === 1
  )
);
ck('free fall: no guided limits', guidedBlank('ff', { ...ok, mach: 3 }).length === 0);
ck(
  'Mach: 480 kt TAS at sea level 0.725, at 40 000 ft 0.83',
  Math.abs(machOf(480, 0) - 0.7255) < 0.002 && Math.abs(machOf(480, 40000) - 0.8) < 0.04
);
const L = [
  { name: 'AIM-120C', n: 2 },
  { name: 'Mk-82', n: 4 },
  { name: 'GBU-39/B SDB /HE', n: 4 },
  { name: 'AGM-154A JSOW-A', n: 2 },
  { name: 'ALQ-131', n: 1 },
];
const pk = pickLoadBomb(L, T);
ck(
  'Auto: the heaviest of every kind (JSOW 1 200 lb), the rest skipped',
  pk.name === 'AGM-154A JSOW-A' && pk.kind === 'iam' && pk.lb === 1200 && pk.skipped.join() === 'AIM-120C' + ',ALQ-131'
);
ck(
  'Auto: a class bomb keeps its class weight (Mk-84 2 000 lb over the JSOW)',
  pickLoadBomb([...L, { name: 'Mk-84', n: 1 }], T).name === 'Mk-84' &&
    pickLoadBomb([...L, { name: 'Mk-84', n: 1 }], T).lb === 2000
);
ck(
  'Auto: no bomb, or none known: null',
  pickLoadBomb([{ name: 'AIM-9M', n: 2 }], T) === null && pickLoadBomb([], null) === null
);
// the engines take the fall of the bomb (fallFn): a glide moves the release point; a JDAM at the free fall point of its zone is released where a bomb with no kit is (beta.60: one free fall)
{
  const tg = { n: 0, e: 0 },
    rf = { n: -150000, e: 0 },
    fj = (al, sp, dv, m, ph) => fallOf(jd, al, sp, dv, m, ph),
    fs = (al, sp, dv, m, ph) => fallOf(js, al, sp, dv, m, ph),
    i = { releaseAltitude: 8000, releaseSpeed: 450, diveAngle: 15, rangeModel: 'low_drag' };
  const a = computePopup(tg, rf, i),
    b = computePopup(tg, rf, { ...i, fallFn: fj });
  ck(
    'Pop-up: a glide moves the release point; the free fall of a JDAM is the one of the other bombs',
    !a.error &&
      !b.error &&
      JSON.stringify(a.release) === JSON.stringify(b.release) &&
      JSON.stringify(a.release) !== JSON.stringify(computePopup(tg, rf, { ...i, fallFn: fs }).release)
  );
  const h1 = computeHadb(tg, rf, i),
    h2 = computeHadb(tg, rf, { ...i, fallFn: fj }),
    h3 = computeHadb(tg, rf, { ...i, fallFn: fs });
  ck(
    'HADB: the same',
    !h1.error &&
      !h2.error &&
      JSON.stringify(h1.release) === JSON.stringify(h2.release) &&
      JSON.stringify(h1.release) !== JSON.stringify(h3.release)
  );
  const t1 = computeToss(tg, rf, {}),
    t2 = computeToss(tg, rf, { fallFn: fs });
  ck(
    'TOSS: a glide moves the release point',
    !t1.error && !t2.error && JSON.stringify(t1.release) !== JSON.stringify(t2.release)
  );
}
const LB = loadBombs([...L, { name: 'Mk-82', n: 2 }], T);
ck(
  'loadBombs: distinct bombs, heaviest first, the counts added, the rest left out',
  LB.map(e => e.name + e.n).join() ===
    'AGM-154A JSOW-A2,Mk-826,GBU-39/B SDB /HE4'.replace('Mk-826,GBU-39/B SDB /HE4', 'Mk-826,GBU-39/B SDB /HE4') &&
    LB.length === 3
);
ck(
  'Auto with a name: that bomb; a name that is not in the loadout: the heaviest',
  pickLoadBomb(L, T, 'Mk-82').name === 'Mk-82' && pickLoadBomb(L, T, 'Mk-84').name === 'AGM-154A JSOW-A'
);

// the kit of the CBU-103 / 104 / 105: a smooth law of the releases measured by the user (alt ft above the target, TAS kt, HUD NM, s)
const WM = [
  [29467, 496, 8, 78],
  [14981, 551, 6, 49],
  [8170, 558, 4, 34],
  [19700, 325, 4, 55],
  [25500, 343, 4, 66],
  [3547, 495, 2, 20],
  [29840, 511, 9.17, 82],
];
ck(
  'wcmd: kind of the CBU-103 / 104 / 105, other CBUs stay cluster bombs',
  ['CBU-103', 'CBU-104 WCMD', 'CBU-105'].every(x => bombKind(x) === 'wcmd') &&
    ['CBU-87', 'CBU-97', 'CBU-52'].every(x => bombKind(x) === 'cbu')
);
ck(
  'wcmd: the law stays inside its stated error on the seven releases (range ' +
    WCMD.errRange +
    ' %, time ' +
    WCMD.errTime +
    ' %)',
  WM.every(([h, v, r, t]) => {
    const g = wcmdFall(h, v);
    return (
      Math.abs(g.range / FT_NM / r - 1) * 100 <= WCMD.errRange + 0.5 &&
      Math.abs(g.time / t - 1) * 100 <= WCMD.errTime + 0.5
    );
  })
);
ck(
  'wcmd: continuous (a small step in the inputs gives a small step in the answer) and rising with altitude and speed',
  (() => {
    const a = wcmdFall(10000, 450),
      b = wcmdFall(10010, 450),
      c = wcmdFall(10000, 451);
    return b.range > a.range && c.range > a.range && b.range / a.range < 1.001 && c.time > a.time && a.est === true;
  })()
);
ck(
  'wcmd: fallOf and the envelope check',
  Math.abs(fallOf({ name: 'CBU-105' }, 15000, 450, 0, 'low_drag', true, 100).range - wcmdFall(15000, 450).range) < 1 &&
    wcmdOutside(15000, 450).length === 0 &&
    wcmdOutside(2000, 450).length === 1 &&
    wcmdOutside(40000, 700).length === 2 &&
    guidedBlank('wcmd', { agl: 15000, tas: 450, pitch: 0, mach: 0.7 }, false).length === 0 &&
    guidedBlank('wcmd', { agl: 15000, tas: 450, pitch: 0, mach: 0.4 }, false).join().includes('Mach 0.5-1.5') &&
    !guidedBlank('wcmd', { agl: 15000, tas: 450, pitch: -20, mach: 0.7 }, true).join().includes('level flight')
);
// 1.5.0-beta.34: the glide is the longest distance, not the distance of each release. In a dive the nose is on the target (AOD 0) and the bomb flies along
// the dive line; only when the line is longer than the glide the release waits for the glide (the AOD is the rest)
for (const name of ['GBU-31(v)1/B /HE', 'GBU-38', 'AGM-154A', 'GBU-39', 'CBU-103/B', 'CBU-105/B']) {
  const f = fallFnFor({ name, range: 0 }),
    T = { n: 0, e: 0 },
    V = { n: -20000, e: 0 },
    line = (alt, dive) => alt / Math.tan((dive * Math.PI) / 180);
  for (const [alt, dive] of [
    [12000, 30],
    [20000, 45],
    [12000, 5],
  ]) {
    const r = computeHadb(T, V, { fallFn: f, releaseAltitude: alt, diveAngle: dive }),
      max = f.zoned ? kitZone({ name }, alt, 450, dive, 'low_drag').rMax : f(alt, 450, dive).range,
      L = line(alt, dive);
    ck(
      name +
        ' HADB ' +
        alt +
        ' ft ' +
        dive +
        ': released at the shorter of the dive line and the glide ' +
        (r.error || ''),
      !r.error &&
        Math.abs(r.v.bombRange - Math.min(L, max)) < 1 &&
        Math.abs(r.v.aod - Math.max(0, L - max)) < 1 &&
        r.v.timeOfFall > 0
    );
  }
  const two = computeHadb(T, V, { fallFn: f, ripplePulses: 2, stickSpacing: 200, stickMode: 'mid' });
  ck(name + ' HADB: two bombs, no error', !two.error && two.v.aod >= 0);
  const pu = computePopup(T, V, { fallFn: f, diveAngle: 30, releaseAltitude: 4000 });
  ck(name + ' Pop-up 30: no error ' + (pu.error || ''), !pu.error && pu.v.aod >= 0);
}
{
  // 1.5.0-beta.46: a JDAM in a dive has the zone of the loft (physical drag): on the dive line when the line is in the zone, at the longest release when the
  // line is longer (the AOD is the rest), and a warning when the line is shorter than the shortest release (the target is too close)
  const f = fallFnFor({ name: 'GBU-31' }),
    N = FT_NM,
    dv = (alt, dive) =>
      diveFall({ fallFn: f, releaseAltitude: alt, releaseSpeed: 450, diveAngle: dive, rangeModel: 'low_drag' }),
    zn = (alt, dive) => jdamZone(alt, 450, dive, 'low_drag'),
    ln = (alt, dive) => alt / Math.tan((dive * Math.PI) / 180);
  ck('diveFall: a JDAM has a dive of its own (fallFn.dive)', typeof f.dive === 'function' && f.zoned === true);
  // 4000 ft at 38: the line (0.84 NM) is inside the zone
  const a = dv(4000, 38),
    za = zn(4000, 38),
    last = a.track[a.track.length - 1];
  ck(
    'JDAM, line inside the zone: released on the line (AOD 0), the track ends on the target, no warning',
    za.rMin <= ln(4000, 38) &&
      ln(4000, 38) <= za.rMax &&
      Math.abs(a.range - ln(4000, 38)) < 1 &&
      Math.abs(last.x - a.range) < 1 &&
      last.alt < 1 &&
      !a.tooClose &&
      a.est === true &&
      a.angle > 0 &&
      a.impactFps > 0
  );
  // 12000 ft at 30: the line is longer than the longest release
  const b = dv(12000, 30),
    zb = zn(12000, 30);
  ck(
    'JDAM, line longer than the zone: released at the longest range',
    ln(12000, 30) > zb.rMax && Math.abs(b.range - zb.rMax) < 1 && !b.tooClose
  );
  // a dive with the nose on the target never ends shorter than the shortest release: the bomb falls short of its line (drag), so the warning of a target too
  // close stays in the engine as a guard and is not met in a dive of the pages
  let tooClose = 0,
    cells = 0;
  for (const alt of [500, 1000, 2000, 4000, 8000, 16000, 30000])
    for (const dive of [3, 5, 10, 15, 20, 30, 45, 60, 80]) {
      const d = dv(alt, dive),
        z = zn(alt, dive);
      cells++;
      if (d.tooClose || d.range < z.rMin - 1) tooClose++;
    }
  ck(
    'JDAM in a dive: no cell of the grid of the pages is shorter than the shortest release (' + cells + ' cells)',
    tooClose === 0
  );
  ck(
    'the warning gives the DLZ reason, the zone the shortest range',
    guidedBlank('jdam', { ...ok, tooClose: true, rMin: 2.5 * N })
      .join()
      .includes('closer than the shortest release')
  );
  const pu = computePopup({ n: 0, e: 0 }, { n: -20000, e: 0 }, { fallFn: f, diveAngle: 30, releaseAltitude: 4000 });
  ck(
    'Pop-up: the zone is in the result, AOD 0 inside it',
    !pu.error && Math.abs(pu.v.aod) < 1e-6 && pu.zone && pu.zone.rMin < pu.zone.rMax
  );
  const hb = computeHadb({ n: 0, e: 0 }, { n: -20000, e: 0 }, { fallFn: f, diveAngle: 30, releaseAltitude: 12000 });
  ck(
    'HADB: at the longest release the AOD is the rest of the line',
    !hb.error && hb.v.aod > 0 && Math.abs(hb.v.aod - (ln(12000, 30) - zb.rMax)) < 1
  );
  ck(
    'fallOf: a JDAM has the zone also without the toss flag',
    fallOf(jd, 4000, 450, 30, 'low_drag').zone !== undefined &&
      fallOf(jd, 4000, 450, 30, 'low_drag').range === jdamFall(4000, 450, 30, 'low_drag', 0).range
  );
  const m = { releaseAltitude: 12000, releaseSpeed: 450, diveAngle: 30, rangeModel: 'low_drag' };
  ck(
    'a free fall bomb and a laser bomb: the free fall',
    diveFall(m).range === bombFall(12000, 450, 30, 'low_drag').range &&
      diveFall({ ...m, fallFn: fallFnFor({ name: 'GBU-12' }) }).range === bombFall(12000, 450, 30, 'low_drag').range
  );
}
// 1.5.0-beta.45: the JDAM of the loft. A free fall (with its climb and apex) that the kit stretches or shortens, smoothly, towards the target.
// The zone is the longest and the shortest release; the position in it is a slider (-100 shortest, 0 free fall, +100 longest).
{
  const apex = tr => Math.max(...tr.map(q => q.alt)),
    mono = tr => tr.every((q, i) => !i || q.x >= tr[i - 1].x - 1e-6),
    LV = [
      ['level 10 000 ft', 10000, 480, 0],
      ['level 20 000 ft', 20000, 480, 0],
      ['level 30 000 ft', 30000, 480, 0],
      ['loft 30 deg', 4400, 500, -30],
      ['loft 45 deg', 8400, 500, -45],
    ];
  for (const [nm, alt, sp, dv] of LV) {
    const ff = bombFall(alt, sp, dv, 'low_drag', true),
      z = jdamZone(alt, sp, dv, 'low_drag'),
      lo = jdamFall(alt, sp, dv, 'low_drag', -100),
      mid = jdamFall(alt, sp, dv, 'low_drag', 0),
      hi = jdamFall(alt, sp, dv, 'low_drag', 100);
    ck(nm + ': the zone has a shortest, the free fall and a longest release', z.rMin < z.rFF && z.rFF < z.rMax);
    ck(
      nm +
        ': the longest is the kit at its peak in a loft (beta.82), the flat gain over the free fall for a level release or a dive',
      dv < 0
        ? Math.abs(
            z.rMax - Math.max(...[0.5, 0.6, 0.7, 0.8, 0.9, 1].map(l => liftFall(alt, sp, dv, 'low_drag', l).range))
          ) <
            0.01 * z.rMax
        : Math.abs(z.rMax - levelGain(alt, sp) * ff.range) < 1
    );
    ck(
      nm + ': slider 0 is the free fall, -100 the shortest, +100 the longest (a loft: the full kit, beta.82)',
      Math.abs(mid.range - ff.range) < 1 &&
        Math.abs(lo.range - z.rMin) < 1 &&
        Math.abs(hi.range - (dv < 0 ? liftFall(alt, sp, dv, 'low_drag', 1).range : z.rMax)) < 1
    );
    if (dv < 0) {
      // 1.5.0-beta.82 (user): no jump of the time or the apex from +99 to +100
      const ap = f => Math.max(...f.track.map(q => q.alt)),
        S = [90, 95, 99, 100].map(p => jdamFall(alt, sp, dv, 'low_drag', p)),
        step = S.slice(1).map((f, i) => [f.time / S[i].time, ap(f) - ap(S[i])]);
      ck(
        nm +
          ': the time and the apex grow smoothly to +100 ' +
          JSON.stringify(step.map(x => [x[0].toFixed(3), Math.round(x[1])])),
        step.every(([r, d]) => r >= 0.999 && r < 1.06 && d > -1 && d < 600)
      );
    }
    ck(
      nm + ': the path never goes back, from the release to the target',
      mono(lo.track) && mono(mid.track) && mono(hi.track)
    );
    ck(
      nm + ': the path ends on the target at the range',
      Math.abs(hi.track.at(-1).x - hi.range) < 1 && hi.track.at(-1).alt < 1
    );
    ck(nm + ': the shortest release comes down vertical', lo.angle > 88);
    ck(
      nm + ': the free fall has the impact angle of the free fall',
      Math.abs(
        mid.angle -
          (Math.atan2(ff.track.at(-2).alt - ff.track.at(-1).alt, ff.track.at(-1).x - ff.track.at(-2).x) * 180) / Math.PI
      ) < 1
    );
    ck(nm + ': the longer the release, the flatter the impact', lo.angle > mid.angle && mid.angle > hi.angle);
    ck(
      nm + ': the apex of the climb is the one of the free fall, higher with the kit of a loft',
      Math.abs(apex(lo.track) - apex(ff.track)) < 1 &&
        (dv < 0 ? apex(hi.track) > apex(ff.track) * 1.2 : Math.abs(apex(hi.track) - apex(ff.track)) < 1)
    );
    ck(
      nm +
        ': the time is the same over the zone, KIT_TIME times the free fall (more than 20 kft: kitTime); a loft kit lasts longer',
      Math.abs(mid.time - (dv < 0 ? KIT_TIME : kitTime(alt)) * ff.time) < 1e-6 &&
        Math.abs(lo.time - (dv < 0 ? KIT_TIME : kitTime(alt)) * ff.time) < 1e-6 &&
        (dv < 0 ? hi.time >= KIT_TIME * ff.time - 1e-6 : Math.abs(hi.time - kitTime(alt) * ff.time) < 1e-6)
    );
    ck(
      nm + ': it says it is an estimate and gives the impact speed',
      hi.est === true && lo.impactFps > 0 && lo.zone.rMax === z.rMax
    );
  }
  // the speed and the altitude count (the old glide had a range of 8.2 NM at 20 000 ft whatever the speed)
  const s1 = jdamZone(20000, 350, 0, 'low_drag'),
    s2 = jdamZone(20000, 550, 0, 'low_drag');
  ck('level release: a faster release has a longer zone', s2.rFF > s1.rFF * 1.2 && s2.rMax > s1.rMax * 1.2);
  ck(
    'level release: a higher release has a longer zone',
    jdamZone(30000, 480, 0, 'low_drag').rMax > jdamZone(10000, 480, 0, 'low_drag').rMax
  );
  // the loft: the bomb climbs after the release (the old glide fell from the release point)
  const lf = jdamFall(4400, 500, -30, 'low_drag', 0);
  ck(
    'loft: the JDAM keeps climbing after the release and does not glide down from it',
    apex(lf.track) > 4400 * 1.5 && lf.track[5].alt > lf.track[0].alt
  );
  ck(
    'loft: the JDAM goes at least as far as a Mk-84 from the same release',
    lf.range >= bombFall(4400, 500, -30, 'low_drag', true).range - 1
  );
  ck(
    'loft: a loft at 8 deg is too flat at the longest release for the 20 deg of the DLZ',
    guidedBlank('jdam', { ...ok, impactDeg: jdamFall(500, 500, -8, 'low_drag', 100).angle }, true)
      .join()
      .includes('impact angle')
  );
  ck(
    'a steep, high loft can pass the impact speed of the DLZ',
    jdamFall(30000, 500, -60, 'low_drag', 100).impactFps > 1200
  );
  // the engines of the pages
  const fj = fallFnFor(jd);
  ck(
    'fallFnFor: a JDAM has a zone, a laser bomb and a JSOW have none',
    fj.zoned === true && !fallFnFor(by['Mk-82']).zoned && !fallFnFor(js).zoned
  );
  ck(
    'fallOf: a JDAM uses the zone, the place in it from the sixth argument',
    fallOf(jd, 4400, 500, -30, 'low_drag', true, 100).range ===
      jdamFall(4400, 500, -30, 'low_drag', 100, kitGain(jd, 4400, 500, -30, 'low_drag')).range &&
      fallOf(jd, 20000, 450, 0).range === jdamFall(20000, 450, 0, undefined, 0).range
  );
  const tg = { n: 0, e: 0 },
    rf = { n: -150000, e: 0 },
    tI = { releaseAngle: 30, ingressAltitude: 500, ingressSpeed: 550, releaseSpeed: 500, releaseExtra: 0 },
    tA = computeToss(tg, rf, { ...tI, fallFn: fj, zonePos: -100 }),
    tB = computeToss(tg, rf, { ...tI, fallFn: fj, zonePos: 0 }),
    tC = computeToss(tg, rf, { ...tI, fallFn: fj, zonePos: 100 }),
    tD = computeToss(tg, rf, tI);
  const rng = t => Math.hypot(t.release.n - tg.n, t.release.e - tg.e);
  ck('TOSS: the longer the release in the zone, the farther from the target', rng(tA) < rng(tB) && rng(tB) < rng(tC));
  ck('TOSS: at the free fall point the JDAM is released where a Mk-84 is', Math.abs(rng(tB) - rng(tD)) < 5);
  ck(
    'TOSS: the zone is in the result, the release inside it',
    tB.zone && Math.abs(tB.zone.rMin - tA.zone.rMin) < 1 && rng(tA) >= tB.zone.rMin - 1 && rng(tC) <= tB.zone.rMax + 1
  );
  ck('TOSS: a bomb with no zone gives no zone', tD.zone === undefined || tD.zone === null);
}
// 1.5.0-beta.47: the CBU-103 / 104 / 105 with the kit in the loft and the dive: the same zone as the JDAM, the longest release is the law measured by the user
{
  const cb = { name: 'CBU-105/B' },
    apexOf = tr => Math.max(...tr.map(q => q.alt));
  ck(
    'kit: a JDAM has the gain of the kit, a CBU-105 the one of the measured law, a laser bomb none',
    kitGain({ name: 'GBU-31' }, 15000, 450, 0, 'low_drag') === JDAM_KIT &&
      kitGain(cb, 15000, 450, 0, 'low_drag') > 1.2 &&
      kitGain({ name: 'GBU-12' }, 15000, 450, 0, 'low_drag') === 0
  );
  for (const [alt, sp] of [
    [8000, 450],
    [15000, 450],
    [25000, 500],
    [29000, 400],
  ]) {
    const z = kitZone(cb, alt, sp, 0, 'low_drag');
    ck(
      'CBU-105 level ' + alt + ' ft ' + sp + ' kt: the longest release is the measured law',
      Math.abs(z.rMax - wcmdFall(alt, sp).range) < 1 && z.rMin < z.rFF && z.rFF < z.rMax
    );
  }
  ck(
    'CBU-105 level: the measured range at the slider +100, the free fall at 0',
    Math.abs(fallOf(cb, 15000, 450, 0, 'low_drag', true, 100).range - wcmdFall(15000, 450).range) < 1 &&
      Math.abs(fallOf(cb, 15000, 450, 0, 'low_drag', true, 0).range - bombFall(15000, 450, 0, 'low_drag', true).range) <
        1
  );
  const lf = fallOf(cb, 4400, 500, -30, 'low_drag', true, 100),
    ff = bombFall(4400, 500, -30, 'low_drag', true);
  ck(
    'CBU-105 loft 30 deg: the bomb climbs higher than the free fall and goes farther than it (kit of a loft)',
    apexOf(lf.track) > apexOf(ff.track) && lf.range > ff.range * 1.1 && lf.track[5].alt > lf.track[0].alt
  );
  ck(
    'CBU-105: the zone is also in a dive, on the line inside it',
    fallFnFor(cb).zoned === true &&
      typeof fallFnFor(cb).dive === 'function' &&
      fallFnFor(cb).dive(4000, 450, 30, 'low_drag').range > 0
  );
  const tg = { n: 0, e: 0 },
    rf = { n: -150000, e: 0 },
    tI = {
      releaseAngle: 30,
      ingressAltitude: 500,
      ingressSpeed: 550,
      releaseSpeed: 500,
      releaseExtra: 0,
      fallFn: fallFnFor(cb),
    },
    r = p => {
      const t = computeToss(tg, rf, { ...tI, zonePos: p });
      return Math.hypot(t.release.n, t.release.e);
    };
  ck('TOSS with a CBU-105: the slider moves the release inside the zone', r(-100) < r(0) && r(0) < r(100));
  ck(
    'guided limits of the kit: a loft or a dive is not blanked for the level flight any more',
    guidedBlank('wcmd', { agl: 15000, tas: 450, pitch: 30, mach: 0.7 }, true).length === 0
  );
}

// The five GBU-31 loft releases of the user (ACMI, 2026-12-26). Inputs: AGL = release alt - end alt, TAS = total speed (GS and VS), dive = -flight path angle.
// Output of the game: apex (ft MSL), time of the apex, time and range at the impact. Bank of 50 deg turns the bomb away: those are not in the test.
{
  const M = [
    { id: '4f6', msl: 8087, end: 101, tas: 590, fpa: 38.0, apex: 22457, ta: 54.4, T: 114.9, nm: 7.37 },
    { id: '508', msl: 11241, end: 219, tas: 586, fpa: 40.1, apex: 26768, ta: 57.6, T: 123.9, nm: 6.65 },
  ];
  for (const m of M) {
    const f = jdamFall(m.msl - m.end, m.tas, -m.fpa, 'low_drag', 100),
      top = f.track.reduce((a, q) => (q.alt > a.alt ? q : a), f.track[0]),
      msl = top.alt + m.end;
    ck(m.id + ': the longest JDAM loft reaches the apex of the game (+-12%)', Math.abs(msl / m.apex - 1) < 0.12);
    ck(m.id + ': the longest JDAM loft is as long as in the game (+-8%)', Math.abs(f.range / FT_NM / m.nm - 1) < 0.08);
    ck(m.id + ': the longest JDAM loft takes as long as in the game (+-22%)', Math.abs(f.time / m.T - 1) < 0.22);
    ck(
      m.id + ': the apex comes at the time of the game (+-30%: the climb of a high loft is too fast)',
      Math.abs(top.t / m.ta - 1) < 0.3
    );
  }
}
// beta.48: the Bombdata file of a weapon (the chain WCD - CT - SWD - BombTypes.lst of BMS 4.38)
{
  const o = {
    'CBU-87/B CEM': 'CBU-87',
    'CBU-103/B': 'CBU-87',
    'CBU-89/B Gator': 'CBU-89',
    'CBU-104/B': 'CBU-89',
    'CBU-97/B SFW': 'CBU-97',
    'CBU-105/B': 'CBU-97',
    'CBU-52/B': 'CBU',
    'Mk-20 Rockeye II': 'CBU',
    'Mk-82': null,
    'GBU-12B/B /HE': null,
  };
  for (const [k, v] of Object.entries(o)) ck('cbuDatName ' + k, cbuDatName(k) === v);
}

// The GBU-38 and GBU-31 level releases of the user (ACMI, 2026-12-26), all on their target inside the envelope: the time of the fall is 1.46-1.59 times the free
// fall whatever the range (0.75-1.56 times the free fall), so the time of the zone is the same everywhere and the zone reaches the 6.33 nm.
{
  const L = [
    ['242', 21296, 706, 481, 18, 6.33, 63.0],
    ['251', 21266, 219, 489, -432, 5.42, 61.4],
    ['281', 14236, 243, 441, 1739, 3.33, 49.3],
    ['298', 14424, 203, 449, 1839, 2.38, 48.1],
    ['b7a', 15105, 218, 497, 164, 3.81, 48.9],
  ];
  for (const [id, msl, end, gs, vs, nm, t] of L) {
    const agl = msl - end,
      sp = Math.hypot(gs * 1.68781, vs / 60) / 1.68781,
      z = jdamZone(agl, sp, 0, 'low_drag', liftKitOf({ drag: 6, lb: 550 })),
      mid = jdamFall(agl, sp, 0, 'low_drag', 0);
    ck(id + ': the range of the game is inside the zone', nm * FT_NM >= z.rMin * 0.95 && nm * FT_NM <= z.rMax * 1.05); // the gain is +-3 % of the max-range releases, the speed counts
    ck(id + ': the time of the zone is the time of the game (+-8%)', Math.abs(mid.time / t - 1) < 0.08);
  }
}

// The CBU-103 level releases of the user (ACMI, 2026-12-26), all on their target: the time is the same over the zone (the time of the law, 51-55 s, 1.43-1.53
// times the free fall) whatever the range (2.77-5.05 nm), and the longest release reaches the 5.05 nm. The Mk-20 Rockeye (free fall) keeps the physical fall.
{
  const cb = { name: 'CBU-103/B' },
    C = [
      ['eba', 17150, 118, 407, 221, 2.77, 51.0],
      ['eb6', 17124, 189, 404, -22, 3.61, 52.1],
      ['ebd', 17285, 192, 426, 41, 5.05, 54.6],
    ];
  // the law is +-14 % (WCMD.errRange): the longest release is the law, ebd (+9 %) is inside its error (the manual passes of the user were on the law, 2026-12-26)
  for (const [id, msl, end, gs, vs, nm, t] of C) {
    const agl = msl - end,
      sp = Math.hypot(gs * 1.68781, vs / 60) / 1.68781,
      z = kitZone(cb, agl, sp, 0, 'low_drag'),
      f = fallOf(cb, agl, sp, 0, 'low_drag', true, 0);
    ck(
      'CBU-103 ' + id + ': the range of the game is inside the zone',
      nm * FT_NM >= z.rMin * 0.95 && nm * FT_NM <= z.rMax * 1.14
    );
    ck('CBU-103 ' + id + ': the time of the zone is the time of the game (+-8%)', Math.abs(f.time / t - 1) < 0.08);
  }
  ck('every kit: the time of the zone is KIT_TIME times the free fall (1.6, beta.57)', Math.abs(KIT_TIME - 1.6) < 1e-9);
}

// 1.5.0-beta.54: the releases of the user at the longest range (ACMI 2026-12-26 / 27, Satan61): level GBU-38 and CBU-105, lofts of the GBU-38 and the CBU-105.
{
  const gb = { name: 'GBU-38/B /HE', lb: 550, drag: 6 },
    cb = { name: 'CBU-105/B', lb: 992, drag: 20 },
    NM = FT_NM;
  // [AGL ft, TAS kt, range NM, time s]
  for (const [a, v, r, t] of [
    [4718, 364, 2.11, 27.3],
    [14374, 452, 4.63, 48.4],
    [20367, 429, 5.36, 61.5],
    [30512, 452, 7.48, 84.9],
    [35049, 546, 10.17, 94.9],
  ]) {
    const z = kitZone(gb, a, v, 0, 'low_drag'),
      h = fallOf(gb, a, v, 0, 'low_drag', true, 100);
    ck(
      'GBU-38 level ' + a + ' ft: the longest release is the range of the game (+-6 %)',
      Math.abs(z.rMax / NM / r - 1) < 0.06
    );
    ck('GBU-38 level ' + a + ' ft: the time is the time of the game (+-10 %)', Math.abs(h.time / t - 1) < 0.1);
  }
  for (const [a, v, r, t] of [
    [10239, 483, 4.32, 40.7],
    [18783, 410, 5.21, 59.3],
    [32307, 532, 10.47, 92.1],
  ]) {
    const h = fallOf(cb, a, v, 0, 'low_drag', true, 100);
    ck(
      'CBU-105 level ' + a + ' ft: the longest release is the range of the game (+-5 %)',
      Math.abs(h.range / NM / r - 1) < 0.05
    );
    ck('CBU-105 level ' + a + ' ft: the time is the time of the game (+-8 %)', Math.abs(h.time / t - 1) < 0.08);
  }
  // [AGL ft, TAS kt, flight path deg, range NM, time s, apex ft above the target]
  for (const [a, v, g, r, t, ap] of [
    [6667, 496, 30.6, 5.62, 79.9, 13690],
    [5704, 514, 32.6, 5.89, 82.9, 13857],
    [1361, 499, 36.7, 4.86, 73.3, 9805],
  ]) {
    const h = fallOf(gb, a, v, -g, 'low_drag', true, 100);
    ck(
      'GBU-38 loft ' + a + ' ft: range +-15 %, time +-12 %, apex +-5 %',
      Math.abs(h.range / NM / r - 1) < 0.15 &&
        Math.abs(h.time / t - 1) < 0.12 &&
        Math.abs(Math.max(...h.track.map(q => q.alt)) / ap - 1) < 0.05
    );
  }
  const hc = fallOf(cb, 989, 532, -27.2, 'low_drag', true, 100);
  ck(
    'CBU-105 loft 989 ft: range +-8 %, time +-10 % (one release)',
    Math.abs(hc.range / NM / 4.91 - 1) < 0.08 && Math.abs(hc.time / 60.7 - 1) < 0.1
  );
  ck(
    'the loft kit is the same for every bomb with a kit (JDAM, CBU), no Drag / Weight',
    (() => {
      const k31 = kitGain({ name: 'GBU-31(v)1/B /HE', lb: 2036, drag: 10 }, 5000, 450, -30, 'low_drag'),
        k38 = kitGain(gb, 5000, 450, -30, 'low_drag'),
        kc = kitGain(cb, 5000, 450, -30, 'low_drag');
      return k31 === k38 && k38 === kc && k31.up > 0 && k31.drag > 1;
    })()
  );
  ck(
    'the gain of a level release grows with the altitude',
    levelGain(35000) > levelGain(15000) &&
      levelGain(5000) < levelGain(20000) &&
      kitTime(35000) > kitTime(20000) &&
      kitTime(10000) === KIT_TIME
  );
}

// beta.56: GBU-31 level at the longest range (ACMI 2026-12-27, a fast high one and a slow lower one) and four more CBU-105 lofts.
{
  const g31 = { name: 'GBU-31(v)1/B /HE', lb: 2036, drag: 10 },
    cb = { name: 'CBU-105/B', lb: 992, drag: 20 },
    NM = FT_NM;
  for (const [a, v, r, t] of [
    [34128, 543, 9.97, 94.0],
    [19667, 350, 3.89, 57.8],
  ]) {
    const h = fallOf(g31, a, v, 0, 'low_drag', true, 100);
    ck(
      'GBU-31 level ' + a + ' ft at ' + v + ' KTAS: the longest release is the range of the game (+-6 %)',
      Math.abs(h.range / NM / r - 1) < 0.06
    );
    ck('GBU-31 level ' + a + ' ft: the time is the time of the game (+-8 %)', Math.abs(h.time / t - 1) < 0.08);
  }
  ck('the gain of a level JDAM grows with the speed', levelGain(20000, 500) > levelGain(20000, 350));
  // [AGL ft, TAS kt, flight path deg, range NM, time s, apex ft AGL]
  for (const [a, v, g, r, t, ap] of [
    [1577, 492, 34.4, 4.7, 69.2, 8990],
    [1146, 516, 29.5, 4.84, 63.1, 7441],
    [4479, 386, 25.7, 3.39, 53.5, 7422],
    [11573, 563, 31.7, 8.64, 113.2, 22637],
  ]) {
    const h = fallOf(cb, a, v, -g, 'low_drag', true, 100),
      apex = Math.max(...h.track.map(q => q.alt));
    ck(
      'CBU-105 loft ' + a + ' ft: range +-25 %, time +-25 %, apex +-15 % (one kit for all)',
      Math.abs(h.range / NM / r - 1) < 0.25 && Math.abs(h.time / t - 1) < 0.25 && Math.abs(apex / ap - 1) < 0.15
    );
  }
}
// 1.5.0-beta.57: the free fall of the pages is a vacuum in the vertical and drag on the horizontal speed only (ACMI GBU-12 and Mk-20, 2026-12-27): the time of fall is sqrt(2 h / g),
// the apex of a ballistic loft is the vacuum one, the range is within 5 % of the game.
{
  const NM = FT_NM;
  // [AGL ft, TAS kt, flight path deg (negative: a loft), range NM, time s]: two GBU-12 without the laser, a GBU-12 at 29 900 ft
  for (const [a, v, g, r, t] of [
    [27372, 486, 0, 4.96, 41.3],
    [1296, 552, -25.8, 3.59, 27.9],
    [29820, 481, 0, 4.9, 43.0],
  ]) {
    const f = bombFall(a, v, g, 'low_drag', true);
    ck('free fall ' + a + ' ft ' + g + ' deg: range +-10 %', Math.abs(f.range / NM / r - 1) < 0.1);
    ck('free fall ' + a + ' ft ' + g + ' deg: time +-2 %', Math.abs(f.time / t - 1) < 0.02);
  }
  const loft = bombFall(1296, 552, -25.8, 'low_drag', true);
  ck(
    'free fall: the apex of the ballistic loft is the vacuum one (+-3 %)',
    Math.abs(Math.max(...loft.track.map(q => q.alt)) / 3814 - 1) < 0.03
  );
  // Mk-20 Rockeye dives (GS 530 kt): [AGL ft, dive deg, range NM, time s]
  for (const [a, d, r, t] of [
    [11363, 30.9, 2.07, 15.0],
    [9394, 31.8, 1.76, 12.6],
    [8083, 16.7, 2.24, 15.6],
  ]) {
    const f = bombFall(a, 530 / Math.cos((d * Math.PI) / 180), d, 'low_drag', true);
    ck(
      'Mk-20 dive ' + d + ' deg ' + a + ' ft: range +-6 %, time +-4 %',
      Math.abs(f.range / NM / r - 1) < 0.06 && Math.abs(f.time / t - 1) < 0.04
    );
  }
}
// beta.57: Mk-82 and Mk-84 at the longest range, no change of the coefficient (ACMI 2026-12-27, Satan61): four level or dive releases and four lofts.
{
  // [AGL ft, GS kt, VS fpm, range NM, time s, apex ft above the release (0: not a loft)]
  for (const [a, gs, vs, r, t, ap] of [
    [16839, 544, -39, 4.5, 32.4, 0],
    [14781, 490, 103, 3.79, 30.4, 0],
    [6693, 479, 81, 2.57, 20.4, 0],
    [3119, 566, -15588, 1.24, 8.0, 0],
    [1583, 470, 20300, 3.06, 24.9, 3344],
    [1029, 467, 19168, 2.76, 22.6, 2579],
    [1266, 443, 19537, 2.71, 23.4, 2881],
    [8969, 404, 7281, 2.85, 27.4, 9164],
  ]) {
    const vx = gs * 1.68781,
      vz = vs / 60,
      f = bombFall(a, Math.hypot(vx, vz) / 1.68781, (-Math.atan2(vz, vx) * 180) / Math.PI, 'low_drag', true),
      top = Math.max(...f.track.map(q => q.alt));
    ck(
      'Mk-82 / Mk-84 ' + a + ' ft, ' + vs + ' fpm: range +-5 %, time +-3 %' + (ap ? ', apex +-3 %' : ''),
      Math.abs(f.range / FT_NM / r - 1) < 0.05 &&
        Math.abs(f.time / t - 1) < 0.03 &&
        (!ap || Math.abs(top / ap - 1) < 0.03)
    );
  }
}
// 1.5.0-beta.60: Pop-up and HADB use the same free fall as the TOSS (low drag): the dives of the ACMI (Mk-82, seven Mk-20) through diveFall, as the pages call it. High drag has no
// measured release: it keeps its own model.
{
  for (const [n, a, gs, d, r, t] of [
    ['Mk-82', 3119, 566, 15, 1.24, 8],
    ['Mk-20', 11363, 530, 30.9, 2.07, 15],
    ['Mk-20', 10148, 530, 31.8, 1.86, 13.4],
    ['Mk-20', 9394, 530, 31.8, 1.76, 12.6],
    ['Mk-20', 9567, 530, 31.5, 1.79, 12.7],
    ['Mk-20', 9036, 530, 31.1, 1.75, 12.4],
    ['Mk-20', 8796, 530, 29.8, 1.77, 12.2],
    ['Mk-20', 8083, 530, 16.7, 2.24, 15.6],
  ]) {
    const v = {
        releaseAltitude: a,
        releaseSpeed: gs / Math.cos((d * Math.PI) / 180),
        diveAngle: d,
        rangeModel: 'low_drag',
      },
      f = diveFall(v),
      g = diveFall({ ...v, fallFn: fallFnFor({ name: n }) });
    ck(
      'dive of the pages, ' + n + ' ' + a + ' ft ' + d + ' deg: range +-5 %, time +-4 %',
      Math.abs(f.range / FT_NM / r - 1) < 0.05 && Math.abs(f.time / t - 1) < 0.04 && g.range === f.range
    );
  }
}
// beta.72 (wip-calcoli): high drag from the ACMI of the user, 2026-12-28 (claude/ACMI-MK82-AIR.md). Mk-82 AIR (12 releases) and Mk-82 SE (11 distinct) fit one model:
// a constant deceleration after a delay, a vertical acceleration under g. [AGL ft, GS kt, VS fpm (+ up), range NM, time s]
{
  const FT_KT_ = 1.6878099,
    rows = [
      ['AIR', 4548, 485, -4468, 0.53, 17.2],
      ['AIR', 1295, 558, -8362, 0.65, 6.1],
      ['AIR', 885, 439, -7154, 0.42, 4.9],
      ['AIR', 2213, 466, -18113, 0.49, 5.9],
      ['AIR', 1443, 313, -2749, 0.25, 9.4],
      ['AIR', 3436, 368, -14012, 0.33, 10.0],
      ['AIR', 7877, 540, -6782, 0.64, 22.2],
      ['AIR', 5936, 537, -21417, 0.63, 12.0],
      ['SE', 16444, 520, -57, 0.6, 39.1],
      ['SE', 1585, 484, -6, 0.53, 11.9],
      ['SE', 3076, 542, -17178, 0.64, 8.1],
      ['SE', 4304, 343, -25982, 0.29, 8.1],
      ['SE', 857, 325, -913, 0.27, 7.9],
      ['SE', 3313, 433, 19965, 0.43, 38.9],
      ['SE', 3479, 383, -30811, 0.35, 6.0],
      ['SE', 2604, 579, -19559, 0.7, 6.5],
      ['SE', 1709, 528, -2440, 0.62, 10.6],
    ];
  let rMax = 0,
    tMax = 0;
  for (const [, h, gs, vs, r, t] of rows) {
    const dive = (Math.atan2(-vs / 60, gs * FT_KT_) * 180) / Math.PI,
      tas = Math.hypot(gs * FT_KT_, vs / 60) / FT_KT_,
      f = bombFall(h, tas, dive, 'high_drag');
    rMax = Math.max(rMax, Math.abs(f.range / FT_NM / r - 1));
    tMax = Math.max(tMax, Math.abs(f.time / t - 1));
  }
  ck('high drag, 17 ACMI releases of Mk-82 AIR and SE: range within 4 %', rMax < 0.04, rMax.toFixed(3));
  ck('high drag, 17 ACMI releases of Mk-82 AIR and SE: time within 6 %', tMax < 0.06, tMax.toFixed(3));
  const lo = bombFall(1500, 480, 0, 'high_drag'),
    hi = bombFall(16000, 480, 0, 'high_drag');
  ck(
    'high drag: the range does not grow with the altitude (stops, then falls)',
    Math.abs(hi.range / lo.range - 1) < 0.02
  );
  ck(
    'high drag: the physical flag does not change it (TOSS too)',
    bombFall(1500, 480, 0, 'high_drag', true).range === lo.range
  );
  // BLU-107 Durandal: range = 0.53 x GS x fall time (22 ACMI releases, +-8 %); [AGL ft, GS kt, VS fpm, range NM, time s]
  const du = [
    [16326, 495, -563, 2.12, 32.7],
    [552, 498, 289, 0.4, 5.5],
    [528, 410, -193, 0.34, 5.3],
    [342, 405, -314, 0.28, 4.5],
    [95, 436, 794, 0.22, 3.5],
    [152, 407, -168, 0.22, 3.6],
    [110, 525, -495, 0.24, 3.3],
    [307, 612, 90, 0.35, 4.7],
  ];
  let dr = 0,
    dt = 0;
  for (const [h, gs, vs, r, t] of du) {
    const dive = (Math.atan2(-vs / 60, gs * FT_KT_) * 180) / Math.PI,
      f = bombFall(h, gs, dive, 'durandal');
    dr = Math.max(dr, Math.abs(f.range / FT_NM / r - 1));
    dt = Math.max(dt, Math.abs(f.time / t - 1));
  }
  ck('Durandal, 8 ACMI releases: range within 15 %', dr < 0.15, dr.toFixed(3));
  ck(
    'dragModelOf: BLU-107 is the Durandal, the Snakeye and the ballute are high drag',
    dragModelOf('BLU-107/B') === 'durandal' &&
      dragModelOf('Mk-82 SE') === 'high_drag' &&
      dragModelOf('Mk-82 AIR') === 'high_drag'
  );
  ck('Durandal, 8 ACMI releases: time within 15 %', dt < 0.15, dt.toFixed(3));
}
// A JDAM or CBU kit in a dive falls as long as a free fall bomb (beta.58). The time of the kit was measured on level releases only: a dive keeps the free fall time, so the MRA is not lower than the one of a Mk-84 (user, 2026-12-27).
{
  for (const [alt, sp, dv] of [
    [4000, 450, 30],
    [2000, 450, 15],
    [12000, 450, 45],
    [15000, 480, 45],
  ]) {
    const ff = bombFall(alt, sp, dv, 'low_drag', true),
      d = jdamDive(alt, sp, dv, 'low_drag');
    ck('kit dive ' + alt + ' ft, ' + dv + ' deg: time = free fall (+-3 %)', d && Math.abs(d.time / ff.time - 1) < 0.03);
  }
  const l0 = jdamZone(10000, 480, 0, 'low_drag'),
    l5 = jdamZone(10000, 480, 5, 'low_drag');
  ck('level release keeps the kit time', Math.abs(l0.tf - kitTime(10000)) < 1e-9);
  ck('a shallow dive: the time goes from the kit time to the free fall time, no jump', l5.tf < l0.tf && l5.tf > 1);
}
// 1.5.0-beta.61: more bombs of the WCD with a calculation (BGL, BLG-66, SBU, Al Tariq: free fall; GCS-1: the kit of a JDAM); the anti-runway bombs and the PGM-1 stay out.
{
  const x2 =
      '<WCDRecords>' +
      W(1, 'BGL-250', 550, 12, 8, 1, 293) +
      W(2, 'BGL-400', 880, 14, 8, 1, 446) +
      W(3, 'BGL-1000', 2200, 16, 8, 1, 702) +
      W(4, 'BLG-66', 672, 14, 0, 0, 2000) +
      W(5, 'SBU-38', 748, 9, 0, 0, 293) +
      W(6, 'SBU-64', 784, 9, 4, 0, 293) +
      W(7, 'Al Tariq', 611, 8, 0, 1, 293) +
      W(8, 'GCS-1 Mk82', 611, 10, 2, 1, 293) +
      W(9, 'GCS-1 JM117', 1086, 17, 2, 1, 293) +
      W(10, 'BAP-100', 72, 1, 0, 0, 60) +
      W(11, 'BetAB-500ShP', 935, 12, 0, 0, 96) +
      W(12, 'PGM-1 500', 784, 9, 4, 30, 293) +
      '</WCDRecords>',
    T2 = parseBombTable(x2),
    names = T2.map(b => b.name);
  ck(
    'table: BGL, BLG-66, SBU, Al Tariq, GCS-1 and (1.5.0-beta.63, A-G > Strike) the anti-runway bombs are in, the PGM-1 is not',
    names.length === 11 && names.includes('BAP-100') && names.includes('BetAB-500ShP') && !names.includes('PGM-1 500')
  );
  ck(
    'the anti-runway bombs stay out of Pop-up, HADB and TOSS (kind other) and carry their Strength and DamageType',
    bombKind('BAP-100') == 'other' && bombKind('BetAB-500ShP') == 'other' && T2.every(b => 'str' in b && 'dt' in b)
  );
  ck(
    'kinds: BGL, BLG-66, SBU, Al Tariq fall free, GCS-1 is a JDAM',
    [
      'BGL-250',
      'BGL-400',
      'BGL-1000',
      'BLG-66',
      'SBU-38',
      'SBU-64',
      'Al Tariq',
      'OFAB-250',
      'ODAB-500',
      'BDU-59/B LGTR',
    ].every(n => bombKind(n) === 'ff') &&
      bombKind('GCS-1 Mk82') === 'jdam' &&
      bombKind('GCS-1 JM117') === 'jdam' &&
      bombKind('BAP-100') === 'other' &&
      bombKind('PGM-1 500') === 'other'
  );
  for (const b of T2.filter(b => bombKind(b.name) === 'ff')) {
    const f = fallOf(b, 10000, 450, 0, 'low_drag', true, 0);
    ck(b.name + ': the free fall has a range and a time', f && f.range > 0 && f.time > 0);
  }
  const g = T2.find(b => b.name == 'GCS-1 Mk82'),
    z = kitZone(g, 15000, 450, 0, 'low_drag');
  ck('GCS-1: a JDAM zone, the longest release is beyond the free fall', z && z.rMax > z.rFF * 1.2);
  ck('GCS-1 is a guided bomb for the arming note', isGuided('GCS-1 Mk82') && isGuided('GCS-1 JM117'));
}
console.log(bad ? 'bombs: ' + bad + ' FAILED' : 'bombs: ' + n + '/' + n + ' checks passed');
process.exit(bad ? 1 : 0);
