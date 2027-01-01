// The units that the save has on one point, on the map (user, 1.5.0-beta.114: the 21st, 22nd and 23rd Spec Ops of EvilIron). Near, a group of two columns
// centred on the point; far, the first symbol with their number. Pure: no map, no page (tests/run-mapstack.mjs).
export const STACK_MIN = 9, // the zoom from which a group can open, when it touches no other symbol
  STACK_ALL = 12.5; // the zoom from which every group is open (two points 1 km apart are about 50 px apart)
const GAP = 2; // px between two symbols
const num = m => +(/^\d+/.exec(m.bn || '') || [1e9])[0];
// the first is the one that the pilot must see: the SAM with the longest range, the other air defense, the units identified, the unknown ones
const rank = m => (m.sam || m.navSam ? 0 : /^(AAA|SHORAD|Air Defense)$/i.test(m.cat || '') ? 1 : m.unk ? 3 : 2);
/** @param {any[]} U */
export const stackOrder = U =>
  [...U].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (rank(a) == 0 ? (b.rng || 0) - (a.rng || 0) : 0) ||
      num(a) - num(b) ||
      String(a.bn).localeCompare(String(b.bn))
  );
/** the groups: the units (two or more) with the same position, in the order of stackOrder
 * @param {any[]} U units of mapUnits
 * @returns {any[][]} */
export function stacksOf(U) {
  const by = new Map();
  U.forEach(m => {
    const k = m.u.x + ',' + m.u.y;
    (by.get(k) || by.set(k, []).get(k)).push(m);
  });
  return [...by.values()].filter(g => g.length > 1).map(stackOrder);
}
/** the places of n symbols of w x h px: [dx, dy, side] from the point (dy down). Two: one above the other. An odd number: the first alone on top. Side of
 * the name: 't' above, 'l' left, 'r' right
 * @returns {[number, number, string][]} */
export function stackPlaces(n, w, h) {
  const W = (w + GAP) / 2,
    H = h + GAP;
  if (n < 2) return [[0, 0, '']];
  if (n == 2)
    return [
      [0, -H / 2, 'r'],
      [0, H / 2, 'r'],
    ];
  const odd = n % 2,
    rows = (n + odd) / 2;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor((i + odd) / 2),
      y = (row - (rows - 1) / 2) * H;
    if (odd && !i) return [0, y, 't'];
    const left = (i - odd) % 2 == 0;
    return [left ? -W : W, y, left ? 'l' : 'r'];
  });
}
/** the half width and height of a group of n symbols */
export const stackBox = (n, w, h) => [n < 3 ? w / 2 : w + GAP / 2, (Math.ceil(n / 2) * (h + GAP)) / (n == 2 ? 1 : 2)];
/** does the group at p (px) touch a symbol of the others: [{x, y, n}]
 * @param {{x: number, y: number, n: number}} p
 * @param {{x: number, y: number, n: number}[]} others */
export function stackFits(p, others, w, h) {
  const [a, b] = stackBox(p.n, w, h);
  return !others.some(q => {
    const [c, d] = stackBox(q.n, w, h);
    return Math.abs(q.x - p.x) < a + c && Math.abs(q.y - p.y) < b + d;
  });
}
