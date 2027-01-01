// The units on one point of the map: their order, their places, the groups that open (core/mapstack.js)
import { stacksOf, stackPlaces, stackFits, stackBox } from '../app/js/core/mapstack.js';
let n = 0,
  bad = 0;
const ck = (t, c) => {
  n++;
  if (!c) bad++;
  console.log((c ? 'OK  ' : 'FAIL') + ' ' + t);
};
const u = (bn, x, o = {}) => ({ bn, cat: 'Mech', rng: 0, u: { x, y: 5 }, ...o });
const G = stacksOf([
  u('23rd Mech Battalion', 1),
  u('UNKNOWN', 1, { unk: true, cat: 'UNKNOWN' }),
  u('3rd AAA Battalion', 1, { cat: 'AAA' }),
  u('9th SHORAD Battalion', 1, { cat: 'SHORAD', sam: true, rng: 12 }),
  u('50th Air Defense Battalion', 1, { cat: 'Air Defense', sam: true, rng: 90 }),
  u('4th Mech Battalion', 1),
  u('5th Mech Battalion', 2),
]);
ck('one group; a unit alone is not one', G.length == 1 && G[0].length == 6);
ck(
  'the SAM of the longest range first, then the air defense, the units by number, the unknown last',
  G[0].map(m => m.bn.split(' ')[0]).join() == '50th,9th,3rd,4th,23rd,UNKNOWN'
);
const P = k => stackPlaces(k, 28, 20);
const sum = (k, i) => P(k).reduce((a, p) => a + p[i], 0);
ck('two: one above the other, the first on top', P(2).every(p => p[0] == 0) && P(2)[0][1] < 0 && P(2)[1][1] > 0);
ck('three: one on top, two under it', P(3)[0][0] == 0 && P(3)[1][1] == P(3)[2][1] && P(3)[1][0] == -P(3)[2][0]);
ck('four: two and two', new Set(P(4).map(p => p[0])).size == 2 && new Set(P(4).map(p => p[1])).size == 2);
ck('five: one, two, two', P(5)[0][0] == 0 && new Set(P(5).map(p => p[1])).size == 3);
ck(
  'no symbol covers another',
  [2, 3, 4, 5, 6].every(k =>
    P(k).every((a, i) => P(k).every((b, j) => i == j || Math.abs(a[0] - b[0]) >= 28 || Math.abs(a[1] - b[1]) >= 20))
  )
);
ck(
  'the group is centred on the point',
  [2, 3, 4, 5].every(
    k =>
      Math.abs(sum(k, 0)) < 1e-9 && Math.abs(Math.min(...P(k).map(p => p[1])) + Math.max(...P(k).map(p => p[1]))) < 1e-9
  )
);
ck(
  'inside its box',
  [2, 3, 4, 5].every(k =>
    P(k).every(
      p => Math.abs(p[0]) + 14 <= stackBox(k, 28, 20)[0] + 1 && Math.abs(p[1]) + 10 <= stackBox(k, 28, 20)[1] + 1
    )
  )
);
ck(
  'open when nothing touches it',
  stackFits({ x: 0, y: 0, n: 4 }, [{ x: 50, y: 0, n: 1 }], 28, 20) &&
    !stackFits({ x: 0, y: 0, n: 4 }, [{ x: 40, y: 0, n: 1 }], 28, 20)
);
console.log(bad ? `FAIL - ${bad} of ${n}` : `OK - ${n} map stack checks`);
process.exit(bad ? 1 : 0);
