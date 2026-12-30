// Eyeball / deadeye on the Level page (core/deadeye.js, 1.5.0-beta.94): the times of the two lasers, the path of the eyeball (turn, join, orbit), the
// mask of the pod on the orbit, the lead and the element too near, the calls.
import {
  deadTimes,
  eyeballPath,
  deadClose,
  levelTrack,
  deadCalls,
  deadCallLines,
  captureMask,
  DEAD_DEFAULTS,
  DEAD_LIMITS,
} from '../app/js/core/deadeye.js';
import { computeLevel, ownLaser } from '../app/js/core/level.js';
import { FT_NM } from '../app/js/core/popup.js';
import { podLimits } from '../app/js/core/buddylase.js';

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

ck(
  'defaults: Spacing 70 s, Capture 20 s, Orbit 6 NM; limits 10-120, 5-40, 3-15',
  DEAD_DEFAULTS.spacing == 70 &&
    DEAD_DEFAULTS.capture == 20 &&
    DEAD_DEFAULTS.orbit == 6 &&
    DEAD_LIMITS.spacing[0] == 10 &&
    DEAD_LIMITS.spacing[1] == 120 &&
    DEAD_LIMITS.capture[1] == 40 &&
    DEAD_LIMITS.orbit[0] == 3
);
// the times: falls of 35 s, laser start 12 s
const t = deadTimes({ fall1: 35, fall2: 35, start1: 12, start2: 12, spacing: 70, capture: 20 });
ck('LASER 1 from 23 s to 37 s (2 s after the impact)', t.on1 == 23 && t.off1 == 37);
ck('captured at 57 s; LASER 2 from 93 s to 107 s', t.cp == 57 && t.on2 == 93 && t.off2 == 107);
ck('Spacing at least 67 s: captured before the "10 seconds" call of #3', t.min == 67 && !t.short);
const t2 = deadTimes({ fall1: 35, fall2: 35, start1: 12, start2: 12, spacing: 60, capture: 20 });
ck('Spacing 60 s: too short ("10 seconds" at 50 s, captured at 57 s)', t2.short);
ck(
  'Spacing 67 s: just enough',
  !deadTimes({ fall1: 35, fall2: 35, start1: 12, start2: 12, spacing: 67, capture: 20 }).short
);
const t3 = deadTimes({ fall1: 8, fall2: 8, start1: 12, start2: 12, spacing: 40, capture: 20 });
ck('a fall shorter than the laser start: the laser on at the release', t3.on1 == 0 && t3.on2 == 40);
const t4 = deadTimes({ fall1: 35, fall2: 25, start1: 12, start2: 12, spacing: 40, capture: 20 });
ck(
  'different falls: F1 for the lead, F2 for the element (min ' + t4.min + ')',
  t4.on2 == 53 && t4.min == 67 && t4.short
);
const t5 = deadTimes({ fall1: 35, fall2: 5, start1: 12, start2: 12, spacing: 60, capture: 20 });
ck('a short fall of #3: LASER 2 at its release, after the capture (min ' + t5.min + ')', t5.min == 67);

// the eyeball: the Level page with its defaults (20 000 ft, 450 KTAS, 3 G), a target, 6 NM
const T = { n: 100000, e: 200000 },
  r = computeLevel(T, null, {}),
  v = r.v,
  E = eyeballPath(r.release, v.attackHeading, v, T, 6);
ck('the orbit: ground radius 5.0 NM, bank about 30°', E.ok && near(E.r / FT_NM, 5.03, 0.05) && near(E.bank, 30, 2));
const p0 = E.path(0),
  pj = E.path(E.join);
ck('t 0: the release point', near(p0.n, r.release.n, 1) && near(p0.e, r.release.e, 1));
ck('the end of the turn: heading 270, left of the line', near(pj.hdg, 270, 0.5) && pj.e < r.release.e);
const po = E.path(E.tj + 30),
  d = Math.hypot(po.n - T.n, po.e - T.e);
ck('on the orbit: at the radius, bank right, heading 90° from the bearing', near(d, E.r, 5) && po.bank > 0);
const bo = (Math.atan2(po.e - T.e, po.n - T.n) * 180) / Math.PI,
  rel = (((po.hdg - bo) % 360) + 360) % 360;
ck('clockwise: the target on the right wing (' + Math.round(rel) + '°)', near(rel, 90, 1));
// the mask of the F-16 (as the BMS test): a pod on the right sees the target down on the right; the whole second laser is clear
const MASK = {
  x: [
    -180, -165, -160, -150, -80.001, -80, -68, -55, -30, -8, -5, 0, 0.001, 15, 30, 40, 60, 80, 90, 100, 110, 130, 150,
    158, 180,
  ],
  y: [-30, -25, -20, -12, -12, 6, 8, 28, 20, 7, 15, 20, 30, 60, 65, 68, 72, 74, 74, 74, 73, 65, 45, 25, -30],
};
const P = podLimits('AN/AAQ-14 LANTIRN'),
  L2 = ownLaser({ path: E.path, T, alt: v.releaseAltitude, on: t.on2, off: t.off2, mask: MASK, pod: P, elev: 0 });
ck('LASER 2 from the orbit: clear, 6 NM', !L2.masked && near(L2.far, 6, 0.1) && !L2.high);
const L1 = ownLaser({ path: E.path, T, alt: v.releaseAltitude, on: t.on1, off: t.off1, mask: MASK, pod: P, elev: 0 });
ck('LASER 1 on the join: clear', !L1.masked);
const Lx = ownLaser({ path: E.path, T, alt: v.releaseAltitude, on: 0, off: 300, mask: MASK, pod: P, elev: 0 });
ck('the orbit keeps the target in sight for 5 min (from the join)', !Lx.masked || Lx.masked[1] < E.tj + 5);
const E3 = eyeballPath(r.release, v.attackHeading, v, T, 3);
ck('Orbit range 3 NM at 20 000 ft: not an orbit (slant under the altitude)', !E3.ok);
const E12 = eyeballPath(r.release, v.attackHeading, v, T, 12);
ck('Orbit range 12 NM: radius 11.5 NM', E12.ok && near(E12.r / FT_NM, 11.5, 0.1));
const L12 = ownLaser({
  path: E12.path,
  T,
  alt: v.releaseAltitude,
  on: t.on2,
  off: t.off2,
  mask: MASK,
  pod: P,
  elev: 0,
});
ck('...over the 14 NM of the AAQ-14? no: ' + L12.far.toFixed(1) + ' NM', L12.far < 14);

// too near: the element on the same line as the lead, at the same altitude
const lead = levelTrack(r.release, v.attackHeading, v, v.lineUpNm * FT_NM),
  same = deadClose(E.path, tt => lead(tt - 1), 0, 30, 0);
ck('the element 1 s behind on the same line: too near (' + same.nm.toFixed(2) + ' NM)', same.nm < 0.5);
ck('...2 000 ft higher: not checked', deadClose(E.path, tt => lead(tt - 1), 0, 30, 2000) == null);
ck('levelTrack before the VRP: null', lead(-200) == null && !!lead(-10));

const C = deadCalls(t, 1513, 70, 35);
ck(
  'the calls in order: captured, 10 seconds, laser on, bombs away, 15 seconds',
  C.map(c => c[1].split('"')[1]).join('|') == 'CODE SET 1513, CAPTURED|10 SECONDS|LASER ON|BOMBS AWAY|15 SECONDS' &&
    C[0][0] == 57 &&
    C[4][0] == 90
);

// 1.5.0-beta.95: the time call follows the laser start of the bombs of the element, 15 s or more; none when the fall is not longer
const last = c => c[c.length - 1];
ck(
  'laser start 20 s: "20 SECONDS", at LASER 2 on',
  /"20 SECONDS"/.test(last(deadCalls(t, 1513, 70, 35, 20))[1]) && last(deadCalls(t, 1513, 70, 35, 20))[0] == 85
);
ck('laser start 8 s: "15 SECONDS"', /"15 SECONDS"/.test(last(deadCalls(t, 1513, 70, 35, 8))[1]));
ck(
  'a fall of 13.7 s: no time call, "BOMBS AWAY" is the last',
  /BOMBS AWAY/.test(last(deadCalls(t, 1513, 70, 13.7, 12))[1])
);
const CL = deadCallLines(deadCalls(t, 1513, 70, 35, 12), () => '10:20:22');
ck(
  'the calls on two lines of the Smart card, all five, 76 characters or less: ' + CL.join(' | '),
  CL.length == 2 &&
    ['CAPTURED', '10 SECONDS', 'LASER ON'].every(x => CL[0].includes(x)) &&
    ['BOMBS AWAY', '15 SECONDS'].every(x => CL[1].includes(x)) &&
    CL.every(l => l.length <= 76)
);

// 1.5.0-beta.96: the lead turns onto its orbit (no corner): the heading, the place and the speed go on without a step, in every case
let worst = 0,
  slip = 0,
  badR = 0,
  cases = 0;
for (const releaseAltitude of [3000, 10000, 20000, 30000])
  for (const turnG of [2, 3, 5])
    for (const releaseSpeed of [300, 450, 600])
      for (const orbit of [3, 4, 6, 8, 15]) {
        const q = computeLevel(T, null, { releaseAltitude, turnG, releaseSpeed, heading: 77 });
        if (q.error) continue;
        const F = eyeballPath(q.release, q.v.attackHeading, q.v, T, orbit),
          vf = releaseSpeed * 1.68781,
          rate = ((vf / q.v.turnRadius) * 180) / Math.PI; // °/s of the turn at Turn G
        cases++;
        for (let s = 0.1; s < F.tj + 60; s += 0.1) {
          const a = F.path(s - 0.1),
            b = F.path(s),
            dh = Math.abs(((b.hdg - a.hdg + 540) % 360) - 180);
          worst = Math.max(worst, dh / (Math.max(rate, F.rate || 0) * 0.1));
          slip = Math.max(slip, Math.abs(Math.hypot(b.n - a.n, b.e - a.e) / (vf * 0.1) - 1));
        }
        const e = F.path(F.tj + 40);
        if (!near(Math.hypot(e.n - T.n, e.e - T.e), F.r, 5)) badR++;
      }
ck(
  `${cases} paths: never faster than the turn (${worst.toFixed(2)}), no jump (${slip.toFixed(3)})`,
  worst < 1.02 && slip < 0.02
);
ck('...then on the orbit, all of them (' + badR + ' not)', badR == 0);
const pt = E.path((E.t0 + E.tj) / 2);
ck(
  `the turn onto the orbit: right, at Turn G, ${E.t0.toFixed(1)} s to ${E.tj.toFixed(1)} s`,
  near(E.t0, 35.3, 0.5) && near(E.tj, 44.6, 0.5) && near(pt.bank, 70.5, 1)
);
// a made-up mask: the tail hides what is more than 158° off the nose
const TAIL = { x: [-180, 0, 158, 158.001, 180], y: [74, 74, 74, -20, -30] };
const cap = (alt, orbit) => {
  const q = computeLevel(T, null, { releaseAltitude: alt }),
    F = eyeballPath(q.release, q.v.attackHeading, q.v, T, orbit),
    k = deadTimes({ fall1: q.v.timeOfFall, fall2: q.v.timeOfFall, start1: 12, start2: 12, spacing: 70, capture: 20 });
  return captureMask({ path: F.path, T, alt, t: k, mask: TAIL });
};
ck('the capture at 20 000 ft, 6 NM: clear', cap(20000, 6) == null);
const c10 = cap(10000, 6);
ck(
  'the capture at 10 000 ft, 6 NM: hidden from 39 to 44 s ' + c10,
  !!c10 && near(c10[0], 39, 1) && near(c10[1], 44, 1)
);
ck('...with an orbit of 4 NM: clear', cap(10000, 4) == null);
ck('...no mask known: not checked', captureMask({ path: E.path, T, alt: 20000, t, mask: null }) == null);

console.log(`deadeye: ${n - bad}/${n} passed`);
if (bad) process.exit(1);
