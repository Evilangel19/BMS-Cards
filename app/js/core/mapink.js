// @ts-check
// The drawings of the pages on the light maps (1.5.0-beta.32; user: with the light BMS colours some of the Display filters were hard to read): the BMS pictures,
// the light coastlines, the topographic map. The colours stay the same as on the dark maps and in the legends; what is round them changes, as the flight plan
// does there (PAL.game of core/mapconst.js): a dark edge under each line, a full dark box behind each name (css/style-14.css, .game .sdtag), and in the box a
// colour that can be read. The dark maps are drawn as before.

/** the dark edge of a line, and the box of a name, on a light map */
export const EDGE = '#0b0f14';
export const BOX = '#10161d';

/** the map shows a light base (setPalette of core/mapview.js puts the class on the Map page, mirror() on the page that borrows the map) */
export const lightMap = map => !!(map && map.getContainer && map.getContainer().closest('.game'));

const rgb = h => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(h || '');
  if (!m) return null;
  const s = m[1].length == 3 ? [...m[1]].map(c => c + c).join('') : m[1],
    n = parseInt(s, 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
// relative luminance and contrast ratio: WCAG 2.1
const lum = c => {
  const [r, g, b] = c.map(v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** the contrast ratio of two colours (1 to 21); 1 when one of them is not a #rrggbb */
export function contrast(a, b) {
  const p = rgb(a),
    q = rgb(b);
  if (!p || !q) return 1;
  const x = lum(p),
    y = lum(q);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** the colour of a name in its dark box: the same when it can be read there (4.5:1, the WCAG minimum for small text), else made lighter until it can */
export function boxInk(col, box = BOX, min = 4.5) {
  const c = rgb(col);
  if (!c || contrast(col, box) >= min) return col;
  for (let k = 0.05; k <= 1; k += 0.05) {
    const h =
      '#' +
      c
        .map(v =>
          Math.round(v + (255 - v) * k)
            .toString(16)
            .padStart(2, '0')
        )
        .join('');
    if (contrast(h, box) >= min) return h;
  }
  return '#ffffff';
}
/** the colour of a name in a white box (the lines of the DTC on a light map): the same when it can be read there, else black */
export const paperInk = (col, min = 4.5) => (contrast(col, '#ffffff') >= min ? col : '#000000');

const CORE = 1.8; // px: a thinner line loses its colour between its two edges
/** the options of a line that gets an edge: a thin one a little wider, so its colour can still be seen */
export const coreOf = o => ((o.weight || 1) < CORE ? { ...o, weight: CORE } : o);
/** the edge of a line on the canvas of a card whose picture is a light map (the classic cards: `lt` of their picture, core/maptags.js pictureNames) */
export const CARD_EDGE = 'rgba(11,15,20,.85)';
/** the options of the edge of a Leaflet line, circle or polygon: the same shape and dash, dark, 1 px wider on each side, no fill */
export const edgeOf = o => ({
  ...o,
  color: EDGE,
  weight: Math.max(CORE, o.weight || 1) + 2,
  opacity: 0.85 * Math.max(0.85, o.opacity == null ? 1 : o.opacity),
  fill: false,
});
