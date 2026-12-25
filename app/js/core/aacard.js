// @ts-check
// The A-A cards of the Kneeboard (1600 x 2400: A-A > DCA, A-A > OCA), in the look of the other cards of the program (DEAD, SEAD): the kind and the flight,
// four boxes, the warnings of the page, the picture of the map of the page with the plan drawn on it, two columns of label / value, the calls.
// D: {head, title, sub, box [[label, big, small, red] x4], warn [text], rowsHead, rows [[label, value, red]], calls [text], px | null}
// px, the map picture and the plan in its pixels: {img, coast, nm (px per NM), rings [{c, r, col, w, dash}], polys [{pts, col, w, dash, close, fill}],
//     dots [{p, col, k: 'dot' | 'sq' | 'tri' | 'sym', est}], labels [{p, t, col}], notes [{p, t, col}] (small plain texts),
//     avoid, soft: the names that are in the picture (core/maptags.js pictureNames)}
import { northMark } from './northmark.js';
import { kbPx, inkCard, fitSize, fitTwo, textRows } from './cardink.js';
import { drawTags, cornerBoxes } from './maptags.js';
import { CARD_EDGE } from './mapink.js';

export const AAC_W = 1600,
  AAC_H = 2400;
const BG = '#f4f6f8',
  TX = '#111827',
  MU = '#3f4856',
  LN = '#a4aebb',
  AC = '#1f8a4c',
  BAD = '#b91c1c',
  HD = '#374151',
  F = 'system-ui, Segoe UI, sans-serif';
const TOP = 190;
const rowsH = D => 50 + Math.ceil(D.rows.length / 2) * 40;
// the calls and the steps in the width of the card: one line, or two when they are long
const callRows = D =>
  textRows(
    D.calls,
    AAC_W - 80,
    t => t,
    () => '600 ' + kbPx(24) + 'px ' + F
  );
const callsH = D => 70 + callRows(D).reduce((h, l) => h + 6 + l.length * 32, 0);
/** the box of the map: under the boxes and the warnings, over the FEZ and the calls */
export function aaBox(D) {
  const y = TOP + 210 + Math.min(3, D.warn.length) * 66 + 10,
    bottom = AAC_H - 56 - 20 - callsH(D) - rowsH(D) - 20;
  return { x: 40, y, w: AAC_W - 80, h: Math.max(300, bottom - y) };
}
/** @param {CanvasRenderingContext2D} x */
export function drawAACard(x, D) {
  inkCard(x);
  const W = AAC_W,
    H = AAC_H,
    font = (w, s) => (x.font = w + ' ' + kbPx(s) + 'px ' + F),
    text = (t, X, Y, c = TX, a = 'left') => {
      x.fillStyle = c;
      x.textAlign = /** @type {CanvasTextAlign} */ (a);
      x.fillText(t, X, Y);
    },
    // a text in its room: smaller (a big one down to 60 %, a small one down to the 22 px that the cockpit can read), then cut
    fitText = (t, X, Y, maxW, c, w, s) => {
      const [k, v] = fitSize(t, maxW, kbPx(s), s >= 40 ? s * 0.6 : 22, (z, q) => {
        x.font = w + ' ' + z + 'px ' + F;
        return x.measureText(q).width;
      });
      x.font = w + ' ' + k + 'px ' + F;
      text(v, X, Y, c);
    },
    // the value of a box: a kill box of four cells goes on two lines
    big = (t, X, Y, maxW, c) => {
      const w = (z, q) => {
          x.font = '800 ' + z + 'px ' + F;
          return x.measureText(q).width;
        },
        P = t.split('/'),
        h = Math.ceil(P.length / 2);
      if (P.length < 3 || fitSize(t, maxW, 50, 30, w)[1] === t) return fitText(t, X, Y, maxW, c, '800', 50);
      const L = [P.slice(0, h).join('/') + '/', P.slice(h).join('/')],
        k = Math.min(...L.map(q => fitSize(q, maxW, 38, 24, w)[0]));
      x.font = '800 ' + k + 'px ' + F;
      L.forEach((q, i) => text(q, X, Y - 24 + i * (k + 4), c));
    },
    // the small text of a box: one line, or two when it is long
    small = (t, X, Y, maxW) => {
      const [k, l] = fitTwo(t, maxW, kbPx(22), 22, (z, q) => {
        x.font = '500 ' + z + 'px ' + F;
        return x.measureText(q).width;
      });
      x.font = '500 ' + k + 'px ' + F;
      l.forEach((q, i) => text(q, X, Y + (l.length > 1 ? 28 * i - 13 : 0), MU));
    };
  x.fillStyle = BG;
  x.fillRect(0, 0, W, H);
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#e3e8ee';
  x.fillRect(0, 0, W, 170);
  font('700', 30);
  text(D.head, 40, 56, '#1d4ed8');
  text('BMS CARDS', W - 40, 56, AC, 'right');
  fitText(D.title, 40, 116, W - 80, TX, '700', 48);
  fitText(D.sub, 40, 156, W - 80, MU, '500', 28);
  // the four boxes
  let y = TOP;
  const bw = (W - 80 - 3 * 16) / 4;
  D.box.forEach(([l, b, s, red], i) => {
    const bx = 40 + i * (bw + 16);
    x.fillStyle = '#fff';
    x.strokeStyle = red ? BAD : i ? LN : '#1d4ed8';
    x.lineWidth = i && !red ? 2 : 4;
    x.beginPath();
    x.roundRect(bx, y, bw, 190, 12);
    x.fill();
    x.stroke();
    font('600', 22);
    text(l, bx + 22, y + 40, MU);
    big(String(b), bx + 22, y + 112, bw - 40, red ? BAD : TX);
    small(s, bx + 22, y + 160, bw - 40);
  });
  y += 210;
  // the warnings (three at most)
  D.warn.slice(0, 3).forEach(w => {
    x.fillStyle = '#fde8e8';
    x.strokeStyle = BAD;
    x.lineWidth = 3;
    x.beginPath();
    x.roundRect(40, y, W - 80, 56, 10);
    x.fill();
    x.stroke();
    fitText('⚠ ' + w, 64, y + 37, W - 130, BAD, '700', 24);
    y += 66;
  });
  // the map (its picture is dark already: left as it is in the dark look)
  const B = aaBox(D);
  /** @type {any} */ (x).__raw = true;
  map(x, D, B.x, B.y, B.w, B.h);
  /** @type {any} */ (x).__raw = false;
  // the FEZ and the ROE: two columns of label / value
  y = B.y + B.h + 20;
  font('700', 26);
  text(D.rowsHead || '', 40, y + 30, HD);
  y += 50;
  const half = Math.ceil(D.rows.length / 2),
    colX = [40, W / 2 + 10];
  D.rows.forEach(([l, v, red], i) => {
    const c = i < half ? 0 : 1,
      ry = y + (i % half) * 40;
    font('600', 21);
    // a row that goes on from the one before (no label): the label again at the top of the second column
    const go = !l && i == half ? D.rows.slice(0, i).findLast(r => r[0]) : null;
    text(l || (go ? go[0] : ''), colX[c], ry + 27, MU);
    fitText(String(v), colX[c] + 210, ry + 27, W / 2 - 270, red ? BAD : TX, '700', 23);
    x.strokeStyle = LN;
    x.lineWidth = 1.5;
    x.beginPath();
    x.moveTo(colX[c], ry + 38);
    x.lineTo(colX[c] + W / 2 - 60, ry + 38);
    x.stroke();
  });
  // the calls
  y = B.y + B.h + 20 + rowsH(D) + 20;
  font('700', 26);
  text('CALLS', 40, y + 30, HD);
  y += 50;
  callRows(D).forEach(l => {
    l.forEach((t, k) => fitText(t, k ? 64 : 40, y + 27 + k * 32, W - (k ? 104 : 80), TX, '600', 24));
    y += 6 + l.length * 32;
  });
  x.fillStyle = '#e3e8ee';
  x.fillRect(0, H - 56, W, 56);
  font('600', 22);
  text('FOR SIMULATION USE ONLY · FALCON BMS', W / 2, H - 20, MU, 'center');
}

function map(x, D, PX, PY, PW, PH) {
  x.save();
  x.beginPath();
  x.roundRect(PX, PY, PW, PH, 12);
  x.clip();
  x.fillStyle = '#0d1a22';
  x.fillRect(PX, PY, PW, PH);
  const p = D.px;
  if (p && p.img) {
    const s = Math.min(PW / p.img.width, PH / p.img.height),
      iw = p.img.width * s,
      ih = p.img.height * s,
      ox = PX + (PW - iw) / 2,
      oy = PY + (PH - ih) / 2;
    x.drawImage(p.img, ox, oy, iw, ih);
    const Q = q => /** @type {[number, number]} */ ([ox + q[0] * s, oy + q[1] * s]),
      lt = !!p.lt, // the picture is a light map: full dark edges, dark small numbers (core/mapink.js)
      path = (pts, col, w, dash, close, fill, fine) => {
        if (!pts || pts.length < 2) return;
        x.beginPath();
        pts.forEach((q, i) => (i ? x.lineTo(...Q(q)) : x.moveTo(...Q(q))));
        if (close) x.closePath();
        if (fill) {
          x.fillStyle = fill;
          x.fill();
        }
        if (!lt || !fine) {
          x.setLineDash(lt ? dash : []);
          x.lineWidth = w + 4;
          x.strokeStyle = lt ? CARD_EDGE : 'rgba(0,0,0,.5)';
          x.stroke();
        }
        x.setLineDash(dash);
        x.lineWidth = w;
        x.strokeStyle = (lt && fine) || col;
        x.stroke();
        x.setLineDash([]);
      };
    (p.rings || []).forEach(r => {
      const [a, b] = Q(r.c);
      x.setLineDash(r.dash || []);
      x.beginPath();
      x.arc(a, b, r.r * s, 0, 7);
      const fine = lt && r.lt; // a fine ring (the keyhole of CAS): its dark colour, no edge
      if (lt && !fine) {
        x.lineWidth = Math.max(4, r.w || 2.5) + 4;
        x.strokeStyle = CARD_EDGE;
        x.stroke();
      }
      x.lineWidth = lt && !fine ? Math.max(4, r.w || 2.5) : r.w || 2.5;
      x.strokeStyle = fine || r.col;
      x.stroke();
      x.setLineDash([]);
    });
    (p.polys || []).forEach(q => path(q.pts, q.col, q.w || 4, q.dash || [], !!q.close, q.fill, q.lt));
    (p.dots || []).forEach(d => {
      const [a, b] = Q(d.p);
      x.fillStyle = d.col;
      x.strokeStyle = '#000';
      x.lineWidth = 3;
      x.beginPath();
      if (d.k == 'sym') {
        // a hostile or unknown unit (APP-6 diamond), dashed when its place is estimated
        x.setLineDash(d.est ? [8, 6] : []);
        x.moveTo(a, b - 16);
        x.lineTo(a + 16, b);
        x.lineTo(a, b + 16);
        x.lineTo(a - 16, b);
        x.closePath();
        x.fill();
        x.stroke();
        x.setLineDash([]);
        return;
      }
      if (d.k == 'sq') x.rect(a - 10, b - 10, 20, 20);
      else if (d.k == 'tri') {
        x.moveTo(a, b - 14);
        x.lineTo(a + 12, b + 9);
        x.lineTo(a - 12, b + 9);
        x.closePath();
      } else x.arc(a, b, 11, 0, 7);
      x.fill();
      x.stroke();
    });
    // small plain texts at their point (A-G > Interdiction: the keypad numbers), under the labels
    const /** @type {[number, number, number, number][]} */ small = [];
    (p.notes || []).forEach(l => {
      const [X, Y] = Q(l.p);
      small.push([X - 16, Y - 14, X + 16, Y + 12]);
      x.font = '600 ' + kbPx(18) + 'px ' + F;
      x.textAlign = 'center';
      x.lineWidth = 4;
      x.strokeStyle = lt ? 'rgba(255,255,255,.8)' : 'rgba(0,0,0,.7)';
      x.strokeText(l.t, X, Y + 6);
      x.fillStyle = lt ? '#1d2733' : l.col;
      x.fillText(l.t, X, Y + 6);
      x.textAlign = 'left';
    });
    // the labels: apart from each other, off the points and off the names in the picture; the one of a point out of the picture at its edge
    const box = b => /** @type {[number, number, number, number]} */ ([...Q([b[0], b[1]]), ...Q([b[2], b[3]])]),
      view = /** @type {[number, number, number, number]} */ ([PX + 6, PY + 6, PX + PW - 6, PY + PH - 6]);
    drawTags(
      x,
      (p.labels || [])
        .filter(l => l.p && l.t)
        .map(l => {
          const [X, Y] = Q(l.p);
          return {
            x: Math.min(Math.max(X, view[0] + 1), view[2] - 1),
            y: Math.min(Math.max(Y, view[1] + 1), view[3] - 1),
            t: l.t,
            c: l.col,
          };
        }),
      {
        marks: [
          ...(p.avoid || []).map(box),
          ...cornerBoxes(PX, PY, PW, PH, p, s),
          ...(p.dots || []).map(d => {
            const [X, Y] = Q(d.p);
            return /** @type {[number, number, number, number]} */ ([X - 14, Y - 14, X + 14, Y + 14]);
          }),
        ],
        soft: [...(p.soft || []).map(box), ...small],
        lt,
        view,
        font: F,
        px: kbPx(24),
      }
    );
    northMark(x, PX + 20, PY + 20); // the north (user, beta.93)
    if (p.nm > 0) {
      const Ls = 10 * p.nm * s;
      x.fillStyle = 'rgba(0,0,0,.6)';
      x.fillRect(PX + 20, PY + PH - 70, Ls + 40, 50);
      x.strokeStyle = '#fff';
      x.lineWidth = 4;
      x.beginPath();
      x.moveTo(PX + 40, PY + PH - 32);
      x.lineTo(PX + 40 + Ls, PY + PH - 32);
      x.stroke();
      x.font = '600 ' + kbPx(22) + 'px ' + F;
      x.fillStyle = '#fff';
      x.textAlign = 'left';
      x.fillText('10 NM', PX + 40, PY + PH - 42);
    }
    if (p.coast) {
      x.font = '500 ' + kbPx(20) + 'px ' + F;
      x.fillStyle = p.lt ? '#1d2733' : '#cbd5e1';
      x.textAlign = 'right';
      x.fillText('Offline coastlines (the map tiles could not be read)', PX + PW - 20, PY + PH - 20);
    }
  } else {
    x.font = '500 ' + kbPx(28) + 'px ' + F;
    x.fillStyle = '#cbd5e1';
    x.textAlign = 'center';
    x.fillText('No map picture: show the map of the page first.', PX + PW / 2, PY + PH / 2);
  }
  x.restore();
  x.strokeStyle = LN;
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(PX, PY, PW, PH, 12);
  x.stroke();
}
