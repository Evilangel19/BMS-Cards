// @ts-check
// The coast on the Smart cards (user, beta.93): the land rings of the offline coastlines in km of the theater, as thin grey lines under the plan.
// The app gives the rings (app/coast.js, per region of the theater); the cards draw them with their own view.

/** @type {{pts: number[][], x0: number, x1: number, y0: number, y1: number}[]} */
let RINGS = [];
/** the land rings in km [[x, y], ...] of the theater shown (none: no coast) */
export function setCoast(rings) {
  RINGS = (rings || []).map(pts => {
    const xs = pts.map(p => p[0]),
      ys = pts.map(p => p[1]);
    return { pts, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
}
export const hasCoast = () => RINGS.length > 0;
/**
 * the coast in a box of the card: X(km x) and Y(km y) are the card units of the view (north up)
 * @param {CanvasRenderingContext2D} x
 * @param {(v: number) => number} X
 * @param {(v: number) => number} Y
 * @param {number[]} box [x, y, w, h]
 */
export function drawCoast(x, X, Y, box, col = '#999999', w = 0.8) {
  if (!RINGS.length) return;
  const [bx, by, bw, bh] = box;
  x.save();
  x.beginPath();
  x.rect(bx, by, bw, bh);
  x.clip();
  x.strokeStyle = col;
  x.lineWidth = w;
  x.setLineDash([]);
  x.lineJoin = 'round';
  x.beginPath();
  RINGS.forEach(r => {
    // the ring near the box only (its frame in card units: north up, so y0 is at the bottom)
    if (X(r.x1) < bx || X(r.x0) > bx + bw || Y(r.y0) < by || Y(r.y1) > by + bh) return;
    r.pts.forEach((p, i) => (i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))));
    x.closePath();
  });
  x.stroke();
  x.restore();
}
