// Buddy lasing (core/buddylase.js, 1.5.0-beta.89): the times of the laser, the orbit and the pass, the mask of the pod, the checks.
import {
  podLimits,
  maskLimit,
  laseTimes,
  laseGeo,
  lasePath,
  laseChecks,
  LASE_DEF,
  LASE_LIM,
} from '../app/js/core/buddylase.js';
import { parseAcPerf } from '../app/js/bmsdata/acperf.js';

let n = 0,
  bad = 0;
const ck = (name, ok, got = '') => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name, got);
  }
};
const near = (a, b, d) => Math.abs(a - b) <= d;
const T = { n: 1e6, e: 5e5 },
  NM = 6076.12,
  dist = (a, b) => Math.hypot(a.n - b.n, a.e - b.e) / NM;
// a mask in the shape of the BMS tables, made up: the pod under the right side, a wall on the left above -12°
const mask = { x: [-180, -80, -80, 0, 0, 150, 107, 180], y: [-20, -12, 10, 10, 40, 40, 0, -30] };

ck(
  'pods: Sniper 18 NM, 40 000 ft',
  podLimits('AN/AAQ-33 SNIPER').nm == 18 && podLimits('AN/AAQ-33 SNIPER').msl == 40000
);
ck(
  'pods: AN/AAQ-14 14 NM, 25 000 ft',
  podLimits('AN/AAQ-14 LANTIRN').nm == 14 && podLimits('AN/AAQ-14 LANTIRN').msl == 25000
);
ck('pods: another pod is an estimate', podLimits('AN/AAQ-28(v)').est && podLimits('AN/AAQ-28(v)').nm == 14);

ck('mask: between two points', near(maskLimit(mask, -130), -16, 1e-6));
ck('mask: an axis that goes back', maskLimit(mask, 120) == 40 && maskLimit(mask, 165) < 0);

const t1 = laseTimes({ kind: 'pw2', start: 12, fall: 18 });
ck('times: Paveway II, 18 s of fall: on +6, off +23, 17 s', t1.on == 6 && t1.off == 23 && t1.hold == 17);
ck('times: a short fall: on before the release', laseTimes({ kind: 'pw2', start: 12, fall: 6 }).on == -6);
ck('times: AGM-65L: 10 s before the launch, the whole flight', laseTimes({ kind: 'mav', fall: 40 }).hold == 55);
ck('times: Laser JDAM: from the release', laseTimes({ kind: 'ljdam', fall: 30 }).on == 0);

const base = { T, hdg: 8, hold: 17, mask };
const orb = laseGeo({ ...base, orbit: true, ...LASE_DEF.hadb });
ck('orbit: the slant range at LASER ON', near(Math.hypot(dist(orb.at(0), T), 15000 / NM), 6, 1e-3));
ck('orbit: the same distance at LASER OFF', near(dist(orb.at(17), T), dist(orb.at(0), T), 1e-6));
ck('orbit: bank about 23°, 1.09 G', near(orb.bank, 23, 1) && near(orb.g, 1.09, 0.01), orb.bank);
ck('orbit: 30° right of the attack line', near(orb.a0, 30, 1e-6));
{
  // target on the right: the bearing to the target is 90° right of the heading
  const p = orb.at(0),
    b = (Math.atan2(T.e - p.e, T.n - p.n) * 180) / Math.PI;
  ck('orbit right: the target 90° right', near((((b - orb.hdg0) % 360) + 360) % 360, 90, 1e-3));
  ck('...and it comes from the south east of a target attacked to the north', p.e > T.e && p.n < T.n);
}
ck('orbit right: the pod is clear', !orb.masked);
ck('orbit left: the turn hides the target', laseGeo({ ...base, orbit: true, ...LASE_DEF.hadb, dir: 'L' }).masked);
ck('no mask table: no mask', !laseGeo({ ...base, mask: null, orbit: true, ...LASE_DEF.hadb, dir: 'L' }).masked);

const ps = laseGeo({ ...base, orbit: false, ...LASE_DEF.popup });
ck('pass: wings level', ps.bank == 0 && ps.g == 1);
ck(
  'pass: the ends at the same distance, the middle nearer',
  near(dist(ps.at(0), T), dist(ps.at(17), T), 1e-6) && dist(ps.at(8.5), T) < dist(ps.at(0), T)
);
ck('pass: 17 s at 480 KTAS = 2.27 NM', near(dist(ps.at(0), ps.at(17)), (480 * 17) / 3600, 0.01));
ck(
  'pass: a leg longer than the range is refused',
  laseGeo({ ...base, hold: 90, orbit: false, ...LASE_DEF.popup }).why == 'long'
);
ck(
  'range shorter than the altitude is refused',
  laseGeo({ ...base, orbit: true, ...LASE_DEF.hadb, alt: 25000, rng: 4 }).why == 'near'
);
{
  const P = lasePath(ps, T, 480),
    e = P.out[P.out.length - 1],
    p = ps.at(17);
  ck(
    'pass: the turn away starts at LASER OFF and goes from the target',
    dist(P.out[0], p) < 1e-6 && dist(e, T) > dist(p, T)
  );
  ck('pass: 10 s to capture before LASER ON', near(dist(P.in[0], ps.at(0)), (480 * 10) / 3600, 0.01));
  ck('orbit: a circle and the lasing', lasePath(orb, T, 400).circle.length == 73);
}
Object.keys(LASE_DEF).forEach(k =>
  ck(
    'start values inside the sliders: ' + k,
    Object.keys(LASE_LIM).every(f => LASE_DEF[k][f] >= LASE_LIM[f][0] && LASE_DEF[k][f] <= LASE_LIM[f][1])
  )
);
ck(
  'AGM-65L: the pass of the start values can be flown (55 s)',
  laseGeo({ ...base, hold: 55, orbit: false, ...LASE_DEF.popupmav }).ok
);

const c = (o = {}) =>
  laseChecks({
    g: orb,
    t: t1,
    kind: 'pw2',
    fall: 18,
    alt: 15000,
    elev: 1900,
    pod: podLimits('AAQ-14'),
    base: null,
    drop: 12000,
    noTgp: '',
    sams: [],
    ground: '',
    ...o,
  });
ck('checks: nothing', !c().red.length && !c().amb.length, JSON.stringify(c()));
ck('checks: no TGP', c({ noTgp: 'No TGP on #3.' }).red.length == 1);
ck(
  'checks: 14 NM for the AN/AAQ-14, not for the Sniper',
  !!c({ g: { ...orb, far: 16 } }).flags.rng && !c({ g: { ...orb, far: 16 }, pod: podLimits('AAQ-33') }).flags.rng
);
ck(
  'checks: the ceiling of the laser',
  !!c({ alt: 24000 }).flags.alt && !c({ alt: 24000, pod: podLimits('AAQ-33') }).flags.alt
);
ck(
  'checks: clouds under the pod and under the bomb',
  c({ base: 11900 }).red.length == 2 && !!c({ base: 11900 }).flags.alt
);
ck('checks: clouds under the pod only', c({ base: 14900 }).red.length == 1);
ck('checks: mask, ground', !!c({ g: { ...orb, masked: true } }).flags.dir && !!c({ ground: 'x' }).flags.alt);
ck(
  'checks: yellow: 60°, WEZ, laser before the release',
  c({ g: { ...orb, aMax: 70 }, sams: [{ name: 'SA-6' }], t: { on: -6 }, fall: 6 }).amb.length == 3
);
ck('checks: AGM-65L: the laser before the launch is normal', !c({ kind: 'mav', t: { on: -10 } }).amb.length);

// the mask table of an aircraft file of BMS (made up)
{
  const tb =
      '{ x_axis { breakpoints: [0, 1] } y_axis { breakpoints: [0, 1] } data { values: [1, 1] } data { values: [1, 1] } }',
    txt = `airframe { area_sqft: 300 } aero { mach_alpha_cl_table ${tb} mach_alpha_cd_table ${tb} } engine { alt_mach_thrust_idle_table ${tb} alt_mach_thrust_mil_table ${tb} alt_mach_thrust_ab_table ${tb} } auxaero { tgp { tgp_mask_table { x_axis { breakpoints: [-180, 0, 180] } data { values: [-30, 10, -30] } } } }`;
  const p = parseAcPerf(txt, 'X');
  ck(
    'aircraft file: the mask of the pod',
    !!p && !!p.tgpMask && p.tgpMask.x.length == 3 && p.tgpMask.y[1] == 10,
    JSON.stringify(p && p.tgpMask)
  );
}
console.log(bad ? bad + ' of ' + n + ' FAILED' : 'buddylase: ' + n + ' OK');
process.exit(bad ? 1 : 0);
