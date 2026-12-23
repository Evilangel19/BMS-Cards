// @ts-check
// The labels of a map kept apart: each one on the right or on the left of its point, moved up or down by rows when it would cover a label placed before it
// or a mark (a launch point, a triangle, an impact). Pixels, x to the right, y down. placeLabels is pure maths, for the canvas of a card and for a page;
// keepApart puts it on the labels of a Leaflet map (the 'sdtag' icons), with a thin line from the point to a label that is not beside it.

/** @typedef {[number, number, number, number]} Box x0, y0, x1, y1 */

/**
 * @param {{x: number, y: number, w: number, h: number, dx?: number}[]} L the points and the sizes of their labels, the most important first; dx: from the
 *   point to its label
 * @param {{dx?: number, gap?: number, rows?: number, cols?: number, marks?: Box[], view?: Box}} [o] gap: between two rows; rows: how many rows up or down
 *   at most; cols: how many steps farther from the point (half a label each); marks: boxes to keep clear; view: the label of a point inside it stays
 *   inside it
 * @returns {{x: number, y: number, left: boolean, lead: boolean}[]} the top left corner of each label; left: on the left of its point; lead: not beside
 *   its point (a line to it helps)
 */
export function placeLabels(L, o = {}) {
  const { dx = 10, gap = 2, rows = 8, cols = 4, marks = [], view } = o,
    used = [...marks],
    hits = b => used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]),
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
      k =
        P.find(z => {
          const b = box(z);
          return !hits(b) && !(inside && out(b));
        }) || P[0], // no place: beside its point, over the others
      b = box(k);
    used.push(b);
    return { x: b[0], y: b[1], left: k.left, lead: k.r !== 0 || k.c !== 0 };
  });
}

/** the boxes of the labels that the Map page draws itself on a Leaflet map (the flights, the distances of the legs), in pixels of its container
 * @returns {Box[]} */
export function mapLabels(map) {
  const c = map.getContainer(),
    o = c.getBoundingClientRect(),
    B = /** @type {Box[]} */ ([]);
  c.querySelectorAll('.flb, .leg').forEach(e => {
    const r = (e.firstElementChild || e).getBoundingClientRect();
    if (r.width && r.height) B.push([r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]);
  });
  return B;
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
