// The tanker of a flight not on station during the flight (rules/support.js onStation, 1.4.0-beta.78): the time of the flight itself, not of its
// package. The user's EvilIron (tests/fixtures/eviliron, see tests/FIXTURES.md); skipped without it.
import fs from 'node:fs';
import { has, skip } from './fixture.mjs';
import { CAM } from '../app/js/core/cam-core.js';

let bad = 0;
const ok = (n, c) => {
  console.log((c ? 'OK   ' : 'FAIL ') + n);
  if (!c) bad++;
};
const F = 'eviliron/EvilIron.cam';
if (!has(F)) skip(F, 'tanker on station');
else {
  CAM.setBase('2026-09-30');
  const C = CAM.openCam(
    new Uint8Array(fs.readFileSync(new URL('./fixtures/' + F, import.meta.url))),
    CAM.D,
    'EvilIron.cam'
  );
  const L = CAM.listFlights(C),
    card = re => {
      const x = L.find(x => re.test(x.label));
      return x ? CAM.fillCard(C, x.f) : {};
    };
  for (const [re, tk] of [
    [/^Warhawk 2 /, 'Copper5'],
    [/^Cajun 7 /, 'Copper7'],
    [/^Bulldog 1 /, 'Copper7'],
    [/^Hammer 5 /, 'Copper7'],
  ]) {
    const c = card(re);
    ok(
      re.source.slice(1, -1).trim() + ': ' + tk + ' NOT ON STA (' + c.su0_0 + ' ' + c.sn0 + ')',
      String(c.su0_0).startsWith(tk) && / NOT ON STA$/.test(c.sn0 || '')
    );
  }
  const n = L.filter(x => / NOT ON STA$/.test(CAM.fillCard(C, x.f).sn0 || '')).length;
  ok('only the flights whose tanker comes after they land (' + n + ')', n >= 4 && n < L.length / 2);
}
console.log(bad ? bad + ' FAILED' : 'ALL OK');
process.exit(bad ? 1 : 0);
