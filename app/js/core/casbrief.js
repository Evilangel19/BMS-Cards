// @ts-check
// The CAS brief card of A-G > CAS (1.5.0-beta.3; core/smartcard.js look): what the flight says at the check-in, the game plan to circle, the 9-line
// planned by the page beside a column to write the 9-line of the JTAC, the remarks and restrictions, the readback. The JTAC of BMS gives the 9-line
// and no remarks or restrictions (BMS Training Manual 27.3): the card keeps both side by side.
// Sources: BMS Training Manual 4.38.2, Mission 27 (the check-in items, the 9-line, the restrictions); JP 3-09.3 (2014) the game plan (type of control
// 1, 2, 3; method of attack bomb on target / bomb on coordinate) and the readback of lines 4 and 6 and the restrictions.
// D: {title, right, key, checkin [lines], nine [[n, label, planned]], remarks [lines], readback, jtac}
import { scFrame, scKey, scSec, scEnd, scText, scLine, scWidth } from './smartcard.js';

const GREY = '#666666';

/** a text that fits a width: smaller down to 9, then cut */
function fitText(x, a, b, t, w, s = 11, o = {}) {
  let k = s,
    v = String(t);
  while (k > 9 && scWidth(x, k, v, o.w || 400) > w) k -= 0.5;
  while (v.length > 3 && scWidth(x, k, v, o.w || 400) > w) v = v.slice(0, -2).trim() + '…';
  scText(x, a, b, k, v, o);
}
/** a line to write on */
const blank = (x, a, b, c) =>
  scLine(
    x,
    [
      [a, b],
      [c, b],
    ],
    { w: 0.6, c: '#999999' }
  );

/** @param {CanvasRenderingContext2D} x */
export function drawCasBrief(x, D) {
  scFrame(x, D.title, D.right);
  scKey(x, D.key);
  // the check-in
  scSec(x, 146, 'CHECK-IN');
  D.checkin.slice(0, 5).forEach((t, i) => fitText(x, 12, 178 + i * 15, t, 436, 12));
  // the game plan: to circle
  scSec(x, 246, 'GAME PLAN');
  const g = 'TYPE  1   2   3     BOT   BOC',
    a = 12 + scWidth(x, 12, g) + 24;
  scText(x, 12, 279, 12, g, {});
  scText(x, a, 279, 12, 'TOT', {});
  blank(x, a + 30, 281, a + 94);
  scText(x, a + 104, 279, 12, 'TTT', {});
  blank(x, a + 134, 281, 452);
  // the 9-line: planned | the JTAC
  scSec(x, 288, '9-LINE');
  scText(x, 72, 304, 10, 'PLANNED', { c: GREY, w: 700 });
  scText(x, 318, 304, 10, 'JTAC', { c: GREY, w: 700 });
  scLine(
    x,
    [
      [312, 292],
      [312, 496],
    ],
    { w: 0.5, c: '#bbbbbb' }
  );
  D.nine.slice(0, 9).forEach(([n, l, t], i) => {
    const y = 322 + i * 21;
    scText(x, 12, y, 12, n, { w: 700 });
    scText(x, 28, y, 10, l, { c: GREY, w: 700 });
    fitText(x, 72, y, t, 234, 11);
    blank(x, 318, y + 4, 452);
  });
  // the remarks and the restrictions: planned, then room for the JTAC
  scSec(x, 500, 'REMARKS · RESTRICTIONS');
  D.remarks.slice(0, 2).forEach((t, i) => fitText(x, 12, 533 + i * 15, t, 436, 11));
  blank(x, 12, 568, 452);
  blank(x, 12, 586, 452);
  // the JTAC, the readback, the BDA
  scSec(x, 596, 'JTAC · READBACK · BDA');
  fitText(x, 12, 630, 'JTAC ' + D.jtac, 436, 11);
  fitText(x, 12, 648, D.readback, 436, 11);
  scText(x, 12, 670, 11, 'BDA', { w: 700 });
  blank(x, 44, 672, 452);
  scEnd(x);
}
