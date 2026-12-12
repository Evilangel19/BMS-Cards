// @ts-check
// The north on the classic cards with the picture of a map (user, beta.93): a triangle and an N, as on the Attack and Weather cards (atkcard.js,
// wxcard.js), white on a dark box as the scale of those cards. The Smart cards write "N ↑" (smartcard.js scPlan, smarttgt.js).
import { kbPx } from './cardink.js';

const F = 'system-ui, Segoe UI, sans-serif';

/**
 * the north at the top left corner (x0, y0) of a map picture; deg: where north points, degrees clockwise from the top of the card (a turned picture)
 * @param {CanvasRenderingContext2D} x
 * @param {number} x0
 * @param {number} y0
 * @param {number} [deg]
 * @param {number} [k] the size (1: as on a 1600 px wide card)
 */
export function northMark(x, x0, y0, deg = 0, k = 1) {
  const cx = x0 + 30 * k,
    cy = y0 + 34 * k,
    a = (deg * Math.PI) / 180;
  x.save();
  x.setLineDash([]);
  x.fillStyle = 'rgba(0,0,0,.6)';
  x.fillRect(x0, y0, 60 * k, 92 * k);
  x.fillStyle = '#ffffff';
  x.translate(cx, cy);
  x.rotate(a);
  x.beginPath();
  x.moveTo(0, -16 * k);
  x.lineTo(-10 * k, 12 * k);
  x.lineTo(10 * k, 12 * k);
  x.closePath();
  x.fill();
  x.rotate(-a);
  x.translate(-cx, -cy);
  x.font = '700 ' + kbPx(24 * k) + 'px ' + F;
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.fillText('N', cx, y0 + 80 * k);
  x.restore();
}
