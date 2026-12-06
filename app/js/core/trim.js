// Roll trim for a take-off with asymmetric stores (F-16). Pure module.
// Source: TO 1F-16CM/AM-1 BMS (Change 4.38), page 185, "Takeoff Roll trim with Asymmetric Stores", and its NOTE: increase the take-off speed 2 kt
// for each dot of roll trim; the lateral trim authority can be exceeded (FULL = 4 dots).
// The chart was read from the page at 300 dpi (1.4.0-beta.73): every curve (500 to 3000 lb at stations 4/6) gives dots = K(V) x W / V^2 within
// 0.1 dot, with K slowly changing with the take-off speed (the table KV below, KIAS 120-200). The lower part of the chart carries the dots from 4/6
// to the outer stations along straight guide lines: x 1.72 at 3/7, x 2.23 at 2/8 (read on the guide lines; the example of the page, 1.2 dots at 4/6
// to 2.0 at 3/7, agrees). Stations 1/9 (wing tips) and the chin pods are not in the chart: not counted.

const KV = [
  [120, 33.6],
  [130, 33.3],
  [140, 33.1],
  [150, 32.85],
  [160, 33.0],
  [170, 33.4],
  [180, 34.05],
  [190, 34.65],
  [200, 35.2],
];
/** the station pairs of the chart (left, right) and their factor to the baseline 4/6 */
export const PAIRS = [
  [4, 6, 1],
  [3, 7, 1.72],
  [2, 8, 2.23],
];
export const FULL_DOTS = 4; // the last mark of the chart (FULL)
export const KT_PER_DOT = 2; // the NOTE: +2 kt of take-off speed for each dot

const kOf = v => {
  if (v <= KV[0][0]) return KV[0][1];
  for (let i = 1; i < KV.length; i++)
    if (v <= KV[i][0]) {
      const [a, ka] = KV[i - 1],
        [b, kb] = KV[i];
      return ka + ((kb - ka) * (v - a)) / (b - a);
    }
  return KV[KV.length - 1][1];
};

/**
 * @param {number[]} w the weight (lb) on each station, index = station number (1-9; stores, racks and the fuel of the tanks)
 * @param {number} kias the take-off speed
 * @returns {{dots: number, side: 'L'|'R', full: boolean, kt: number, moment: number, pairs: {l: number, r: number, diff: number}[]} | null}
 *   null when the stores are symmetric (less than 0.05 dot); side: the direction of the trim (away from the heavy wing)
 */
export function rollTrim(w, kias) {
  if (!(kias > 0) || !w) return null;
  const pairs = PAIRS.map(([l, r, f]) => ({ l, r, f, diff: (+w[l] || 0) - (+w[r] || 0) }));
  const moment = pairs.reduce((a, p) => a + p.diff * p.f, 0); // lb at 4/6 that roll as much (left heavy > 0)
  const v = Math.min(Math.max(kias, 120), 250),
    dots = (kOf(v) * Math.abs(moment)) / (v * v);
  if (dots < 0.05) return null;
  return {
    dots,
    side: moment > 0 ? 'R' : 'L',
    full: dots > FULL_DOTS,
    kt: Math.round(KT_PER_DOT * Math.min(dots, FULL_DOTS)),
    moment,
    pairs: pairs.map(({ l, r, diff }) => ({ l, r, diff })),
  };
}

/** the text of the datacard: "TRIM 1.4 R +3KT", "TRIM >FULL R" */
export const trimText = t =>
  !t ? '' : t.full ? 'TRIM >FULL ' + t.side : 'TRIM ' + t.dots.toFixed(1) + ' ' + t.side + ' +' + t.kt + 'KT';
