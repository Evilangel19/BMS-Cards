// The roll trim of an asymmetric take-off (core/trim.js) against points read on the chart of the TO 1F-16CM/AM-1 BMS (page 185), and the station
// weights of a loadout (core/fillcard.js stationLoads). Usage: node tests/run-trim.mjs
import { rollTrim, trimText, FULL_DOTS } from '../app/js/core/trim.js';
import { stationLoads } from '../app/js/core/fillcard.js';

let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.log('FAIL', m);
  }
};
const near = (a, b, e) => Math.abs(a - b) <= e;
const at46 = (lb, kt) => {
  const w = Array(10).fill(0);
  w[4] = lb;
  return rollTrim(w, kt);
};

// points of the curves (stations 4/6), read on the page: lb, KIAS, dots
[
  [500, 121, 1.14],
  [500, 151, 0.73],
  [500, 199, 0.46],
  [1000, 151, 1.45],
  [1000, 199, 0.86],
  [2000, 159, 2.6],
  [2000, 199, 1.76],
  [3000, 183, 3.07],
  [3000, 199, 2.66],
].forEach(([lb, kt, d]) => {
  const t = at46(lb, kt);
  ok(t && near(t.dots, d, 0.12), `${lb} lb at ${kt} kt: ${d} dots (${t && t.dots.toFixed(2)})`);
});
// left heavy: trim to the right; right heavy: to the left
ok(at46(1000, 160).side == 'R', 'left wing heavy: trim right');
{
  const w = Array(10).fill(0);
  w[6] = 1000;
  ok(rollTrim(w, 160).side == 'L', 'right wing heavy: trim left');
}
// the outer stations: x 1.72 at 3/7, x 2.23 at 2/8 (the example of the page: 1.2 dots at 4/6 are 2.0 at 3/7)
{
  const w = Array(10).fill(0);
  w[3] = 500;
  const a = rollTrim(w, 160),
    b = at46(500, 160);
  ok(near(a.dots / b.dots, 1.72, 0.01), 'station 3/7: 1.72 times 4/6');
  w[3] = 0;
  w[2] = 500;
  ok(near(rollTrim(w, 160).dots / b.dots, 2.23, 0.01), 'station 2/8: 2.23 times 4/6');
}
// symmetric: nothing; stores on both sides balance; the wing tips are not counted
{
  const w = [0, 338, 338, 2000, 475, 0, 475, 2000, 338, 338];
  ok(rollTrim(w, 160) === null && trimText(null) === '', 'symmetric: no trim');
  w[1] = 0;
  ok(rollTrim(w, 160) === null, 'a missile on one wing tip only: not in the chart, no trim');
  w[3] = 0; // one 2000 lb bomb on 7 only: 3440 lb at 4/6
  const t = rollTrim(w, 160);
  ok(
    t && t.side == 'L' && t.full && trimText(t) == 'TRIM >FULL L',
    'a 2000 lb bomb on 7 only: beyond FULL, to the left (' + trimText(t) + ')'
  );
}
{
  const t = at46(1000, 160);
  ok(
    t.kt == Math.round(2 * t.dots) && trimText(t) == 'TRIM ' + t.dots.toFixed(1) + ' R +' + t.kt + 'KT',
    'text and +2 kt a dot: ' + trimText(t)
  );
  ok(!t.full && FULL_DOTS == 4, 'FULL is 4 dots');
}
// stationLoads: stores, tank fuel and racks on their station
{
  const D = {
    wt: { 10: [475, 0], 20: [500, 0] },
    tf: { 10: 2400 },
    wn: { 10: 'Tank 370gal', 20: 'MK-82' },
    rk: null,
  };
  const w = stationLoads(
    D,
    { ids: [492, 0, 0, 20, 10, 0, 10, 0, 0, 0], cn: [510, 0, 0, 2, 1, 0, 1, 0, 0, 0] },
    'F-16C-50'
  );
  ok(
    w[0] == 0 && w[3] == 1000 && w[4] == 2875 && w[6] == 2875,
    'stationLoads: gun out, 2 MK-82 on 3, tanks with fuel on 4 and 6 ' + w
  );
}
console.log(`run-trim.mjs: ${bad ? 'FAILED' : 'OK'} - ${n} checks`);
process.exit(bad ? 1 : 0);
