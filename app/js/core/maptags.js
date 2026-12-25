// @ts-check
// The labels of a map kept apart: each one on the right or on the left of its point, moved up or down by rows when it would cover a label placed before it
// or a mark (a launch point, a triangle, an impact). Pixels, x to the right, y down. placeLabels is pure maths, for the canvas of a card and for a page;
// keepApart puts it on the labels of a Leaflet map (the 'sdtag' icons), with a thin line from the point to a label that is not beside it; drawTags draws
// them on the map of a card (core/seadcard.js, deadcard.js, aacard.js), off the names that are in its picture (pictureNames).
import { BOX, CARD_EDGE, boxInk, lightMap } from './mapink.js';

/** @typedef {[number, number, number, number]} Box x0, y0, x1, y1 */

/**
 * @param {{x: number, y: number, w: number, h: number, dx?: number}[]} L the points and the sizes of their labels, the most important first; dx: from the
 *   point to its label
 * @param {{dx?: number, gap?: number, rows?: number, cols?: number, marks?: Box[], soft?: Box[], view?: Box}} [o] gap: between two rows; rows: how many
 *   rows up or down at most; cols: how many steps farther from the point (half a label each); marks: boxes to keep clear; soft: boxes to keep clear when a
 *   place near the point does it; view: the label of a point inside it stays inside it
 * @returns {{x: number, y: number, left: boolean, lead: boolean}[]} the top left corner of each label; left: on the left of its point; lead: not beside
 *   its point (a line to it helps)
 */
export function placeLabels(L, o = {}) {
  const { dx = 10, gap = 2, rows = 8, cols = 4, marks = [], soft = [], view } = o,
    used = [...marks],
    over = (b, U) => U.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]),
    out = b => !!view && (b[0] < view[0] || b[1] < view[1] || b[2] > view[2] || b[3] > view[3]);
  return L.map(q => {
    const d = q.dx ?? dx,
      inside = !out([q.x, q.y, q.x, q.y]),
      // the places, the nearest to the point first
      P = [];
    for (let r = -rows; r <= rows; r++)
      for (let c = 0; c <= cols; c++)
        for (const left of [false, true])
          P.push({
            r,
            left,
            a: d + (c * q.w) / 2,
            cost: Math.abs(r) * (q.h + gap) + (c * q.w) / 2 + (left ? 0.1 : 0) + (r < 0 ? 0.2 : 0),
            c,
          });
    P.sort((a, b) => a.cost - b.cost);
    const box = k => {
        const x = k.left ? q.x - k.a - q.w : q.x + k.a,
          y = q.y - q.h / 2 + k.r * (q.h + gap);
        return /** @type {Box} */ ([x, y, x + q.w, y + q.h]);
      },
      free = z => {
        const b = box(z);
        return !over(b, used) && !(inside && out(b));
      },
      near = 3 * (q.h + gap) + q.w / 2,
      k = (soft.length && P.find(z => z.cost <= near && free(z) && !over(box(z), soft))) || P.find(free) || P[0], // no place: beside its point, over the others
      b = box(k);
    used.push(b);
    return { x: b[0], y: b[1], left: k.left, lead: k.r !== 0 || k.c !== 0 };
  });
}

const boxesOf = (map, sel, of) => {
  const c = map.getContainer(),
    o = c.getBoundingClientRect(),
    B = /** @type {Box[]} */ ([]);
  c.querySelectorAll(sel).forEach(e => {
    const r = of(e).getBoundingClientRect(),
      b = /** @type {Box} */ ([r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]);
    if (r.width && r.height && b[2] > 0 && b[3] > 0 && b[0] < o.width && b[1] < o.height) B.push(b);
  });
  return B;
};
/** the label of the flight chosen on the Map page: the pictures of the cards leave it out (mapview.js snap: the card has the flight in its title) */
export const ownLabel = e => e.classList.contains('flb') && !!e.querySelector('[data-k^="f:"]');
/** the boxes of the labels that the Map page draws itself on a Leaflet map (the flights, the distances of the legs), in pixels of its container
 * @returns {Box[]} */
export const mapLabels = map => boxesOf(map, '.flb, .leg', e => e.firstElementChild || e);
/** the names in the picture of the map of a card, in the pixels of the picture (k: pixels of the picture per pixel of the map; ox, oy: its corner on the
 * map): avoid, the labels to keep clear; soft, the names and numbers to keep clear when it is easy (the other flights, the steerpoints and points of the DTC, the places) */
export function pictureNames(map, k, ox, oy) {
  const to = B => B.map(b => /** @type {Box} */ ([(b[0] - ox) * k, (b[1] - oy) * k, (b[2] - ox) * k, (b[3] - oy) * k]));
  return {
    lt: lightMap(map), // the picture is a light map: the lines and the names of the card get the edges and the boxes for it (core/mapink.js)
    avoid: to([
      ...boxesOf(map, '.flb', e => (ownLabel(e) ? document.createElement('i') : e.firstElementChild || e)),
      ...boxesOf(map, '.leg', e => e.firstElementChild || e),
    ]),
    soft: to(
      boxesOf(map, '.trk span, .wps span, .dts b, .dts .dtn, .nobjl span, .bulls span, .ico .nm, .nsym .nm', e => e)
    ),
  };
}

/** the corners of the map of a card (at PX, PY, PW x PH): the north, the 10 NM scale (p.nm: pixels per NM of the picture, s: its scale on the card), the note
 * of a picture without its tiles (p.coast)
 * @returns {Box[]} */
export const cornerBoxes = (PX, PY, PW, PH, p, s) => [
  [PX + 20, PY + 20, PX + 80, PY + 112],
  ...(p.nm > 0 ? [/** @type {Box} */ ([PX + 20, PY + PH - 70, PX + 60 + 10 * p.nm * s, PY + PH - 20])] : []),
  ...(p.coast ? [/** @type {Box} */ ([PX + PW - 540, PY + PH - 46, PX + PW - 10, PY + PH - 10])] : []),
];
/**
 * the labels of the map of a card: dark box, coloured text; they do not cover each other nor the marks, a thin line goes to the ones not beside their point
 * @param {CanvasRenderingContext2D} x
 * @param {{x: number, y: number, t: string, c: string, bold?: boolean, dx?: number}[]} L the most important first
 * @param {{marks?: Box[], soft?: Box[], view: Box, font: string, px?: number, lt?: boolean}} o font: the family; px: the size of the text; lt: the picture is a
 *   light map (a full box, a colour that can be read in it)
 */
export function drawTags(x, L, o) {
  const s = o.px || 24,
    h = Math.round(s * 1.34),
    font = q => (x.font = (q.bold === false ? '600 ' : '700 ') + s + 'px ' + o.font),
    B = L.map(q => {
      font(q);
      return { x: q.x, y: q.y, w: x.measureText(q.t).width + 12, h, dx: q.dx || 16 };
    }),
    at = placeLabels(B, { marks: o.marks, soft: o.soft, view: o.view }),
    ink = c => (o.lt ? boxInk(c) : c);
  x.setLineDash([]);
  at.forEach((p, i) => {
    if (!p.lead) return;
    x.beginPath();
    x.moveTo(B[i].x, B[i].y);
    x.lineTo(p.left ? p.x + B[i].w : p.x, p.y + h / 2);
    if (o.lt) {
      x.strokeStyle = CARD_EDGE;
      x.lineWidth = 5;
      x.stroke();
    }
    x.strokeStyle = L[i].c;
    x.lineWidth = 2;
    x.stroke();
  });
  at.forEach((p, i) => {
    font(L[i]);
    x.fillStyle = o.lt ? BOX : 'rgba(0,0,0,.65)';
    x.fillRect(p.x, p.y, B[i].w, h);
    x.fillStyle = ink(L[i].c);
    x.textAlign = 'left';
    x.fillText(L[i].t, p.x + 6, p.y + h * 0.75);
  });
  return at;
}

/**
 * the labels of the markers of a Leaflet map, placed in order for the zoom of now, off the labels of the Map page. T: {m: the marker, dx} the most important
 * first; marks: {m, r} the markers with no label, r: half their size
 */
export function keepApart(map, T, marks = []) {
  const px = m => map.latLngToContainerPoint(m.getLatLng()),
    box = (m, r) => {
      const p = px(m);
      return /** @type {Box} */ ([p.x - r, p.y - r, p.x + r, p.y + r]);
    },
    E = T.map(t => {
      const el = t.m.getElement && t.m.getElement();
      return { ...t, el, sp: /** @type {HTMLElement|null} */ (el && el.querySelector('span')) };
    }).filter(t => t.sp && t.sp.offsetWidth);
  if (!E.length) return;
  const q = E.map(t => ({ ...px(t.m), w: t.sp.offsetWidth, h: t.sp.offsetHeight, dx: t.dx })),
    at = placeLabels(
      q.map(z => ({ x: z.x, y: z.y, w: z.w, h: z.h, dx: z.dx })),
      {
        marks: [...mapLabels(map), ...E.map(t => box(t.m, 7)), ...marks.map(k => box(k.m, k.r))],
        view: [2, 2, map.getSize().x - 2, map.getSize().y - 2],
      }
    );
  E.forEach((t, i) => {
    const p = at[i],
      l = p.x - q[i].x,
      tp = p.y - q[i].y;
    t.sp.style.left = l.toFixed(1) + 'px';
    t.sp.style.top = tp.toFixed(1) + 'px';
    let ld = /** @type {HTMLElement|null} */ (t.el.querySelector('.sdld'));
    if (!p.lead) {
      if (ld) ld.remove();
      return;
    }
    if (!ld) {
      ld = document.createElement('i');
      ld.className = 'sdld';
      t.el.insertBefore(ld, t.el.firstChild);
    }
    const ex = p.left ? l + q[i].w : l,
      ey = tp + q[i].h / 2;
    ld.style.width = Math.hypot(ex, ey).toFixed(1) + 'px';
    ld.style.transform = `rotate(${Math.atan2(ey, ex).toFixed(4)}rad)`;
    ld.style.color = getComputedStyle(t.sp).color;
  });
}
