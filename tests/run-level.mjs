// The level attack (core/level.js, 1.5.0-beta.91): the release, the line-up, the egress turn, OA1 / OA2, the own laser and the mask of the pod.
import { computeLevel, levelPath, ownLaser, LEVEL_DEFAULTS, LEVEL_STRAIGHT } from '../app/js/core/level.js';
import { bombFall, FT_NM } from '../app/js/core/popup.js';
import { podLimits } from '../app/js/core/buddylase.js';
import { agChecks, agAttack, agLines } from '../app/js/core/agrules.js';
import { attackTrack } from '../app/js/core/deconf.js';

let n = 0,
  bad = 0;
const ck = (name, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name);
  }
};
const T = { n: 100000, e: 200000 },
  near = (a, b, e) => Math.abs(a - b) <= e;

const r = computeLevel(T, null, {});
ck(
  'defaults: 20 000 ft AGL, 450 KTAS, 6 NM line-up, egress 90° left at 3 G',
  LEVEL_DEFAULTS.releaseAltitude == 20000 &&
    LEVEL_DEFAULTS.releaseSpeed == 450 &&
    near(LEVEL_DEFAULTS.lineUp, 6 * FT_NM, 1) &&
    LEVEL_DEFAULTS.egressSide == 'left' &&
    LEVEL_DEFAULTS.egressAngle == 90 &&
    LEVEL_DEFAULTS.turnG == 3
);
const f = bombFall(20000, 450, 0, 'low_drag', true);
ck(
  'the release range is the level fall of the engine of the other pages ' + r.v.releaseRange.toFixed(0),
  near(r.v.releaseRange, f.range, 1) && near(r.v.timeOfFall, f.time, 0.01)
);
ck('heading 360: the release south of the target', near(r.release.e, T.e, 1) && near(T.n - r.release.n, f.range, 1));
ck(
  'the VRP 6 NM before the release, OA1 on the release',
  near(r.release.n - r.vrp.n, 6 * FT_NM, 1) && r.oa === r.release
);
ck('egress 90° left: heading 270', near(r.v.egressHeading, 270, 0.01));
const v = 450 * 1.68781,
  R = (v * v) / (32.174 * Math.sqrt(8));
ck(
  'turn radius at 3 G ' + (r.v.turnRadius / FT_NM).toFixed(2) + ' NM, bank 70.5°',
  near(r.v.turnRadius, R, 1) && near(r.v.turnBank, 70.53, 0.05)
);
const p = r.path(LEVEL_STRAIGHT + r.v.turnTime);
ck(
  'the path at the end of the turn: R left and R + 2 s ahead, heading 270',
  near(p.e, r.release.e - R, 2) &&
    near(p.n, r.release.n + v * LEVEL_STRAIGHT + R, 2) &&
    near(p.hdg, 270, 0.01) &&
    p.bank == 0
);
ck('the path in the turn: bank to the left', r.path(LEVEL_STRAIGHT + 3).bank < -70);
ck(
  'OA2 on the egress at 8 NM of path, at the release altitude',
  r.oa2 && r.oa2Alt == 20000 && r.v.oa2Time > LEVEL_STRAIGHT + r.v.turnTime
);
// 1.5.0-beta.99: the flown egress in the result, as Pop-up, HADB and TOSS: a joined egress puts the element's OA2 on the lead's (it was on a line
// straight from the release, without the turn)
ck(
  'the result has the flown egress, its OA2 is the OA2',
  r.egress && near(r.egress.oa2.n, r.oa2.n, 0.1) && near(r.egress.oa2.e, r.oa2.e, 0.1)
);
const rt = computeLevel(T, null, { oa2Mode: 'target' }),
  ro = computeLevel(T, null, { oa2Mode: 'off' });
ck('OA2 on the target at 0 ft, or off', rt.oa2.n == T.n && rt.oa2Alt == 0 && ro.oa2 == null);
const rr = computeLevel(T, null, { egressSide: 'right', egressAngle: 45, heading: 90 });
ck('egress 45° right of 090: 135', near(rr.v.egressHeading, 135, 0.01));
ck(
  'bad values: an error',
  !!computeLevel(T, null, { releaseAltitude: 0 }).error && !!computeLevel(T, null, { turnG: 1 }).error
);
ck(
  'the side view: the line-up at the release altitude, then the fall to 0',
  r.vert.segs[0][1][1][1] == 20000 && Math.abs(r.vert.segs[1][1].at(-1)[1]) < 50
);
const lo = computeLevel(T, null, { releaseAltitude: 2000 });
ck('lower: a shorter fall', lo.v.releaseRange < r.v.releaseRange && lo.v.timeOfFall < r.v.timeOfFall);

// the own laser: the F-16 table (Sim\Acdata\F-16C-50 HAF.txtpb tgp_mask_table, the shape of BMS 4.38.2: here only for the test)
const MASK = {
  x: [
    -180, -165, -160, -150, -80.001, -80, -68, -55, -30, -8, -5, 0, 0.001, 15, 30, 40, 60, 80, 90, 100, 110, 130, 150,
    158, 180,
  ],
  y: [-30, -25, -20, -12, -12, 6, 8, 28, 20, 7, 15, 20, 30, 60, 65, 68, 72, 74, 74, 74, 73, 65, 45, 25, -30],
};
const pod = podLimits('AN/AAQ-33 SNIPER'),
  on = r.v.timeOfFall - 12,
  off = r.v.timeOfFall + 2;
const L = ownLaser({ path: r.path, T, alt: 20000, on, off, mask: MASK, pod, elev: 0 });
ck(
  'own laser, 20 000 ft, 90° left: the target on the right, clear ' +
    JSON.stringify([L.masked, L.least.toFixed(0), L.far.toFixed(1)]),
  L.masked == null && L.far < pod.nm && !L.high
);
const rR = computeLevel(T, null, { egressSide: 'right', egressAngle: 150, turnG: 5, releaseAltitude: 8000 }),
  LR = ownLaser({
    path: rR.path,
    T,
    alt: 8000,
    on: rR.v.timeOfFall - 12,
    off: rR.v.timeOfFall + 2,
    mask: MASK,
    pod,
    elev: 0,
  });
ck(
  'own laser, a turn of 150° to the right: the target on the left, masked ' + JSON.stringify(LR.masked),
  Array.isArray(LR.masked)
);
const LH = ownLaser({
  path: r.path,
  T,
  alt: 20000,
  on,
  off,
  mask: MASK,
  pod: podLimits('AN/AAQ-14 LANTIRN'),
  elev: 6000,
});
ck('own laser: 26 000 ft MSL is over the 25 000 ft of the AN/AAQ-14', LH.high);
ck(
  'own laser without a table: no mask',
  ownLaser({ path: r.path, T, alt: 20000, on, off, mask: null, pod, elev: 0 }).masked == null
);
ck(
  'levelPath before the release: on the line-up',
  near(levelPath(r.release, 360, r.v)(-10).n, r.release.n - v * 10, 1)
);

// the rules of the page (core/agrules.js): the 1 500 ft ceiling of a level delivery, a cloud under the release with a laser bomb, the ROE block
const cv = { releaseAltitude: 20000, releaseSpeed: 450 };
ck(
  'ceiling 1 200 ft AGL: no level delivery',
  agChecks({ mode: 'level', v: cv, elev: 0, base: 1200 }).list.some(t => /no level delivery/.test(t))
);
ck(
  'ceiling 1 800 ft AGL: a level delivery is cleared (a dive is not)',
  !agChecks({ mode: 'level', v: cv, elev: 0, base: 1800 }).list.length &&
    agChecks({ mode: 'popup', v: cv, elev: 0, base: 1800 }).list.length == 1
);
const cl = agChecks({ mode: 'level', v: cv, elev: 0, base: 9000, laser: true });
ck(
  'a laser bomb, the cloud base under the release: Release alt. red',
  !!cl.flags.releaseAltitude && /pod does not see/.test(cl.list[0])
);
ck('...a GPS bomb: no line', !agChecks({ mode: 'level', v: cv, elev: 0, base: 9000, laser: false }).list.length);
const rb = agAttack('level', 1200, false);
ck(
  'the ROE block LEVEL, ceiling 1 500 ft: ' + JSON.stringify(rb),
  rb && rb.kind == 'LEVEL' && rb.ceil == 1500 && !rb.abort
);
ck(
  '...its lines: no level delivery under 1 500 ft',
  agLines(rb, true).some(t => /No level delivery under a ceiling of 1 500/.test(t))
);

// the path for the check of the two attacks and of the designator (1.5.0-beta.95): level at the release altitude, on the turn that is drawn
for (const o of [
  {},
  { egressAngle: 180, turnG: 4 },
  { egressAngle: 0 },
  { egressSide: 'right', releaseAltitude: 5000 },
]) {
  const q = computeLevel({ n: 0, e: 0 }, null, { ...LEVEL_DEFAULTS, ...o }),
    post = attackTrack(q.draw.segs, q.v, 'level').filter(p => p.post),
    off = Math.max(...post.map(p => Math.hypot(p.n - q.path(p.t).n, p.e - q.path(p.t).e))) / FT_NM;
  ck(
    `the track after the release ${JSON.stringify(o)}: at the release altitude, on the drawn egress (${off.toFixed(2)} NM off)`,
    post.length > 20 && post.every(p => p.alt == q.v.releaseAltitude) && off < 0.05
  );
}

console.log(`level: ${n - bad}/${n} passed`);
if (bad) process.exit(1);
