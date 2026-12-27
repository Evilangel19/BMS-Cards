// @ts-check
// The gun in A-G > Pop-up and HADB (core/weaponspage.js): a strafe pass on the dive line of the attack. No new slider: the dive angle, the
// release altitude (here: the altitude of the open fire) and the release speed of the page are the pass; this module gives the limits of the manuals.
// Sources: AFMAN 11-2F-16 Vol 1 5.5.1.2 and 5.5.1.3 (training: low angle strafe = planned dive 15° or less, recovery not below 75 ft AGL, foul line
// 2 000 ft; high angle = more than 15°, recovery not below 1 000 ft AGL up to 30°, 1 500 ft AGL above 30°); AFMAN 11-2F-16 Vol 3 6.3.3 (an automated
// recovery can come near 2 000 ft slant range in low angle strafe); MCH 11-F16 Vol 5 5.9 and Korea BEM Vol 5 5.9 (low angle: 420-450 KCAS at most,
// in-range cue and open fire at about 4 000 ft slant range with the M56, about 2 s of tracking; high angle: open fire at about 6 200 ft slant range,
// recovery of 5 G in 2 s); TO 1F-16CMAM-34-1-1 BMS 2.1.9.1.2.3 (the time to reach the g of a pull-up: 1 s for 4 g or more) and 4.2.2.1.1 (the in-range cue).
// The pull-out loss is an estimate from these: 1 s at the speed on the dive line, then a 5 G arc. Pure maths, no DOM. Units: ft, kt (KTAS), s.
import { kcasOf } from './airspeed.js';

export const FT_KT = 1.68781,
  ROUNDS_S = 100, // the M61A1 (not shown: every gun of the game uses the same limits, Estimated for the other guns): 6 000 rounds a minute (TO 1F-16CMAM-34-1-1 BMS 4.2.3; BulletRoundsPerSec 100 in the WCD)
  IN_RANGE_M56 = 4000, // the default in-range value of the SMS with the M-56 and with the PGU-28 (TO 4.2.2.1.1)
  IN_RANGE_PGU28 = 12000,
  LOW_MAX_DIVE = 15, // the low angle strafe: a planned dive of 15° or less (AFMAN 11-2F-16 V1 5.5.1.2)
  FOUL_FT = 2000, // the foul line of the low angle strafe, in ft of slant range (V1 5.5.1.2; V3 6.3.3)
  MIN_REC_LOW = 75, // ft AGL (V1 5.5.1.2)
  MIN_REC_HIGH = 1000, // ft AGL, dive 30° or less (V1 5.5.1.3)
  MIN_REC_STEEP = 1500, // ft AGL, dive above 30° (V1 5.5.1.3)
  KCAS_MAX_LOW = 450, // low angle strafe: 420-450 KCAS at most (MCH 11-F16 V5 5.9.2)
  RANGE_LOW = 4000, // the in-range cue of the M56 and the usual open fire of the low angle strafe, slant range (TO 4.2.2.1.1; V5 5.9)
  RANGE_HIGH = 6200, // the usual open fire of the high angle strafe, slant range (MCH 11-F16 V5 5.9.3)
  TRACK_S = 1, // the least fire window of a pass: one second, a burst of 1-2 s (TO 4.3.2.3.1.1); about 2 s is the most of a pass (MCH 11-F16 V5 5.9.4). ESTIMATED
  RANGE_TOL = 1.1, // the open-fire ranges are "about" 4 000 and 6 200 ft (MCH 11-F16 V5 5.9): 10 % over them is still the usual one. ESTIMATED
  PULL_G = 5, // the recovery (V1; MCH 11-F16 V5 5.13)
  ONSET_S = 1; // the time to reach the g of the pull-up (TO 2.1.9.1.2.3)

/** the strafe of the dive angle: 'low' (15° or less) or 'high' */
export const strafeClass = dive => (dive <= LOW_MAX_DIVE ? 'low' : 'high');
/** the lowest altitude of the recovery (ft AGL) */
export const minRecovery = dive => (dive <= LOW_MAX_DIVE ? MIN_REC_LOW : dive <= 30 ? MIN_REC_HIGH : MIN_REC_STEEP);
/** the slant range (ft) from the open-fire altitude (ft AGL) on the dive line */
export const slantOf = (alt, dive) => alt / Math.sin((Math.max(0.5, dive) * Math.PI) / 180);
/** the altitude (ft) lost in the pull-out from the dive line: ONSET_S at the speed of the dive, then an arc of PULL_G */
export function pullLoss(tasKt, dive) {
  const a = (dive * Math.PI) / 180,
    v = tasKt * FT_KT;
  return v * Math.sin(a) * ONSET_S + (v * v * (1 - Math.cos(a))) / (32.174 * PULL_G);
}
const ft = x => Math.round(x).toLocaleString('en-US').replace(/,/g, ' ');

/**
 * The checks of the pass. o: {dive (°), alt (ft AGL: the open fire), tas (KTAS), elev (ft MSL of the target)}
 * @returns {{flags: Record<string, string>, list: string[], slant: number, kind: 'low' | 'high', minRec: number, window: number, loss: number}}
 *   flags: slider -> text (the slider turns red); list: the red lines of the page; window: the seconds of fire between the open fire and the recovery
 */
export function gunChecks(o) {
  const dive = +o.dive || 0,
    alt = +o.alt || 0,
    tas = +o.tas || 0,
    kind = strafeClass(dive),
    slant = slantOf(alt, dive),
    minRec = minRecovery(dive),
    vFps = Math.max(1, tas * FT_KT),
    loss = pullLoss(tas, dive),
    s = Math.sin((dive * Math.PI) / 180);
  /** @type {Record<string, string>} */
  const flags = {},
    list = [];
  // a limit of the manuals: the slider turns red and the line goes to the list of the page (the first text of a slider stays)
  const red = (k, t) => {
    if (!flags[k]) flags[k] = t;
    list.push(t);
  };
  let window = 0;
  if (kind == 'low') {
    // the recovery starts at the foul line; the pull-out must end above the minimum
    const altFoul = FOUL_FT * s;
    window = (slant - FOUL_FT) / vFps;
    if (slant <= FOUL_FT)
      red(
        'releaseAltitude',
        'Open fire at ' +
          ft(slant) +
          ' ft slant range: inside the foul line of ' +
          ft(FOUL_FT) +
          ' ft. Raise Release alt.'
      );
    else if (window < TRACK_S)
      red(
        'releaseAltitude',
        'Open fire at ' +
          ft(slant) +
          ' ft slant range: ' +
          window.toFixed(1) +
          ' s of fire before the foul line. Raise Release alt.'
      );
    else if (slant > RANGE_LOW * RANGE_TOL)
      red(
        'releaseAltitude',
        'Open fire at ' +
          ft(slant) +
          ' ft slant range: the in-range cue shows at ' +
          ft(RANGE_LOW) +
          ' ft. Lower Release alt.'
      );
    if (altFoul - loss < MIN_REC_LOW)
      red(
        'diveAngle',
        'Dive ' +
          Math.round(dive * 10) / 10 +
          '°: at the foul line you are ' +
          ft(altFoul) +
          ' ft AGL and the pull-out needs ' +
          ft(loss) +
          ' ft. The recovery must stay above ' +
          MIN_REC_LOW +
          ' ft AGL. Increase Dive angle.'
      );
    const cas = kcasOf(tas, alt + (+o.elev || 0));
    if (cas > KCAS_MAX_LOW)
      red(
        'releaseSpeed',
        'Low angle strafe at ' + Math.round(cas) + ' KCAS: fly 420-' + KCAS_MAX_LOW + ' KCAS. Lower Release speed.'
      );
  } else {
    // the recovery starts at the minimum altitude plus the pull-out; the fire is between the open fire and that altitude
    const altRec = minRec + loss;
    window = (alt - altRec) / (vFps * s);
    if (alt <= altRec)
      red(
        'releaseAltitude',
        'Release alt. ' +
          ft(alt) +
          ' ft AGL: the pull-out needs ' +
          ft(altRec) +
          ' ft to stay above ' +
          ft(minRec) +
          ' ft AGL. Raise Release alt.'
      );
    else if (window < TRACK_S)
      red(
        'releaseAltitude',
        'Open fire at ' +
          ft(alt) +
          ' ft AGL: ' +
          window.toFixed(1) +
          ' s of fire before the recovery at ' +
          ft(altRec) +
          ' ft. Raise Release alt.'
      );
    else if (slant > RANGE_HIGH * RANGE_TOL)
      red(
        'releaseAltitude',
        'Open fire at ' +
          ft(slant) +
          ' ft slant range: the usual open fire is ' +
          ft(RANGE_HIGH) +
          ' ft. Lower Release alt.'
      );
  }
  return { flags, list, slant, kind, minRec, window, loss };
}
