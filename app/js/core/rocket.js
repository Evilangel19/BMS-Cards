// @ts-check
// The unguided rockets in A-G > Pop-up and HADB (core/weaponspage.js): a rocket pass on the dive line of the attack. Like the gun (core/gun.js): no new
// slider; the dive angle and the release altitude of the page are the pass, and this module gives the limits of the manuals.
// Sources: AFMAN 11-2F-16 Vol 1 5.5.4.2 and 5.5.4.3 (training: low altitude tactical rockets = a dive of 0 to 30°, recovery not below 1 000 ft AGL, hit
// criteria 1 000 ft; high altitude = a dive of 0 to 30°, recovery not below 4 000 ft AGL, hit criteria 500 ft); TO 1F-16CMAM-34-1-1 BMS 4.2.14.1 (BMS fires all
// the rockets of the selected launcher at one release). The pull-out loss is the estimate of core/gun.js (1 s at the speed of the dive, then 5 G).
// The longest release range is ESTIMATED: 3 NM, the Range of the rockets in the WCD (its unit is not known; to be measured with ACMI files).
// Pure maths, no DOM. Units: ft, kt (KTAS).
import { slantOf, pullLoss } from './gun.js';

export const MAX_DIVE = 30, // V1 5.5.4.2 and 5.5.4.3
  MIN_REC_LOW = 1000, // ft AGL, low altitude tactical rockets (V1 5.5.4.2)
  MIN_REC_HIGH = 4000, // ft AGL, high altitude tactical rockets (V1 5.5.4.3)
  HIT_LOW = 1000, // ft, the hit criteria of the training (V1 5.5.4.2)
  HIT_HIGH = 500, // ft (V1 5.5.4.3)
  MAX_RANGE = 18228; // ft of slant range: 3 NM. ESTIMATED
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
    slant = slantOf(alt, dive),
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
  else if (slant > MAX_RANGE)
    red(
      'releaseAltitude',
      'Release at ' + ft(slant) + ' ft slant range: more than ' + ft(MAX_RANGE) + ' ft (3 NM). Lower Release alt.'
    );
  return {
    flags,
    list,
    slant,
    profile,
    minRec: profile == 'high' ? MIN_REC_HIGH : MIN_REC_LOW,
    bottom,
    loss,
    hit: profile == 'high' ? HIT_HIGH : HIT_LOW,
  };
}
