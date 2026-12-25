// The calibrated airspeed of the cards (core/airspeed.js) and the rule of the pop-up speed that uses it.
import { kcas, kcasOf, spdHtml } from '../app/js/core/airspeed.js';
import { tasOf, procedure } from '../app/js/core/aar.js';
import { agChecks } from '../app/js/core/agrules.js';
let n = 0,
  bad = 0;
const ck = (t, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL ' + t);
  }
};
ck('sea level: CAS is the TAS', kcas(400, 0) == 400 && kcas(520, 0) == 520);
// MCH 11-F16 Vol 5, the example of the pop-up: 520 KTAS is about 500 KCAS at the release (2 000 ft over the target)
ck('520 KTAS at 2 500 ft is about 500 KCAS', Math.abs(kcasOf(520, 2500) - 503) < 4);
ck('400 KTAS at 15 155 ft is 323 KCAS', kcas(400, 15155) == 323);
ck('480 KTAS at 20 000 ft is 364 KCAS (with the compressibility)', kcas(480, 20000) == 364);
for (const [c, h] of [
  [310, 22000],
  [350, 10000],
  [250, 38000],
])
  ck(`${c} KCAS at ${h} ft to TAS and back`, Math.abs(kcasOf(tasOf(c, h), h) - c) < 0.1);
ck('no altitude: as at sea level, never NaN', kcas(400, undefined) == 400 && kcas(undefined, 1000) == 0);
ck('beside a slider: both speeds', spdHtml(400, 15155) == '400 KTAS<small>323 KCAS</small>');
// the pop-up aborted under 350 KCAS: 480 KTAS over a target at 20 000 ft is 350 with the old formula, 364 with this one
{
  const r = agChecks({ mode: 'popup', v: { releaseSpeed: 400, releaseAltitude: 2000 }, elev: 6900 });
  ck(
    '400 KTAS at 8 900 ft: ' + kcas(400, 8900) + ' KCAS, no abort line',
    kcas(400, 8900) >= 350 && !r.flags.releaseSpeed
  );
}
{
  const t = procedure('boom', 'left', { sd: 1, range: 15, clock: 10, kcas: 291 }).find(q => q[0] == 'Head-on')[1];
  ck('the head-on turn of the AAR in KCAS', /, 291 KCAS · roll out/.test(t));
}
console.log(`airspeed: ${n - bad}/${n} ok`);
if (bad) process.exit(1);
