// @ts-check
// The unguided rockets in A-G > Pop-up and HADB (core/weaponspage.js): a rocket pass on the dive line of the attack. Like the gun (core/gun.js): no new
// slider; the dive angle and the release altitude of the page are the pass, and this module gives the limits of the manuals.
// Sources: AFMAN 11-2F-16 Vol 1 5.5.4.2 and 5.5.4.3 (training: low altitude tactical rockets = a dive of 0 to 30°, recovery not below 1 000 ft AGL, hit
// criteria 1 000 ft; high altitude = a dive of 0 to 30°, recovery not below 4 000 ft AGL, hit criteria 500 ft); TO 1F-16CMAM-34-1-1 BMS 4.2.14.1 (BMS fires all
// the rockets of the selected launcher at one release). The pull-out loss is the estimate of core/gun.js (1 s at the speed of the dive, then 5 G).
// The longest release range is ESTIMATED: 3 NM, the Range of the rockets in the WCD (its unit is not known; to be measured with ACMI files).
// Pure maths, no DOM. Units: ft, kt (KTAS).
import { pullLoss, FT_KT } from './gun.js';

// The flight of an M151 rocket (ACMI of the user, 2026-12-28, claude/ACMI-ROCKETS-M151.md; 48 rockets, six profiles: level, dives 1.9 to 15.9 deg and a +25.7 deg climb):
// a point mass that leaves along the flight path of the aircraft with BOOST ft/s more than the aircraft, falls under gravity and slows by DRAG x density x v^2
// (density = exp(-altitude / 26 000 ft)). Fit: rms 5.9 %; range within 8 % (the long level shot 6 % short), time up to 12 % short on the 27 s shot, the apex of the climb 3 % low. ESTIMATED for the other rockets (one
// motor measured). BMS destroys a rocket after LIFE s (the ACMI: 'self-destructed (timed out)'). Altitudes AGL (the target on the ground).
export const BOOST = 2135,
  DRAG = 7.0e-5,
  LIFE = 30;
/**
 * The fall of a rocket from the release: {range ft (ground), time s, track}. Same arguments as bombFall (diveDeg > 0 = a dive).
 * @param {number} alt @param {number} speedKt @param {number} diveDeg
 */
export function rocketFall(alt, speedKt, diveDeg) {
  const dt = 0.05,
    a = (diveDeg * Math.PI) / 180,
    v0 = speedKt * FT_KT + BOOST;
  let vx = Math.cos(a) * v0,
    vz = -Math.sin(a) * v0, // + up
    x = 0,
    z = alt,
    t = 0;
  const track = [{ t: 0, x: 0, alt }];
  while (t < LIFE + 1e-9) {
    const nx = x + vx * dt,
      nz = z + vz * dt,
      v = Math.hypot(vx, vz),
      k = DRAG * Math.exp(-Math.max(0, z) / 26000) * v;
    vx -= k * vx * dt;
    vz -= (32.174 + k * vz) * dt;
    t += dt;
    if (nz <= 0 && vz < 0) {
      const f = z / (z - nz || 1),
        end = { t: t - dt + f * dt, x: x + (nx - x) * f, alt: 0 };
      track.push(end);
      return { range: end.x, time: end.t, track, air: false };
    }
    x = nx;
    z = nz;
    track.push({ t, x, alt: z });
  }
  return { range: x, time: LIFE, track, air: true }; // still in the air at LIFE s: BMS destroys it
}
export const MAX_DIVE = 30, // V1 5.5.4.2 and 5.5.4.3
  MIN_REC_LOW = 1000, // ft AGL, low altitude tactical rockets (V1 5.5.4.2)
  MIN_REC_HIGH = 4000, // ft AGL, high altitude tactical rockets (V1 5.5.4.3)
  HIT_LOW = 1000, // ft, the hit criteria of the training (V1 5.5.4.2)
  HIT_HIGH = 500; // ft (V1 5.5.4.3)
const ft = x => Math.round(x).toLocaleString('en-US').replace(/,/g, ' ');

/**
 * The checks of the pass. o: {dive (°), alt (ft AGL: the release), tas (KTAS)}
 * @returns {{flags: Record<string, string>, list: string[], slant: number, profile: 'low' | 'high', minRec: number, bottom: number, loss: number, hit: number}}
 *   bottom: the altitude (ft AGL) at the end of the pull-out from the release; profile: 'high' when the recovery stays above 4 000 ft AGL
 */
export function rocketChecks(o) {
  const dive = +o.dive || 0,
    alt = +o.alt || 0,
    tas = +o.tas || 0,
    fall = rocketFall(alt, tas, dive),
    slant = Math.hypot(fall.range, alt), // the line from the release to the point where the rocket arrives
    loss = pullLoss(tas, dive),
    bottom = alt - loss,
    profile = bottom >= MIN_REC_HIGH ? 'high' : 'low';
  /** @type {Record<string, string>} */
  const flags = {},
    list = [];
  const red = (k, t) => {
    if (!flags[k]) flags[k] = t;
    list.push(t);
  };
  if (dive > MAX_DIVE)
    red(
      'diveAngle',
      'Dive ' + Math.round(dive * 10) / 10 + '°: the rocket pass is 0 to ' + MAX_DIVE + '°. Decrease Dive angle.'
    );
  if (bottom < MIN_REC_LOW)
    red(
      'releaseAltitude',
      'Release alt. ' +
        ft(alt) +
        ' ft AGL: the pull-out needs ' +
        ft(loss) +
        ' ft to stay above ' +
        ft(MIN_REC_LOW) +
        ' ft AGL. Raise Release alt.'
    );
  else if (fall.air)
    red(
      'releaseAltitude',
      'Release alt. ' +
        ft(alt) +
        ' ft AGL: the rocket is still in the air after ' +
        LIFE +
        ' s. BMS destroys it. Lower Release alt.'
    );
  return {
    flags,
    list,
    slant,
    range: fall.range,
    time: fall.time,
    profile,
    minRec: profile == 'high' ? MIN_REC_HIGH : MIN_REC_LOW,
    bottom,
    loss,
    hit: profile == 'high' ? HIT_HIGH : HIT_LOW,
  };
}
