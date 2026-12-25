// What the A-A kind of pages share (core/aakit.js), on a made-up map: the picture of the map for the classic card (the plan keeps the view of the picture
// when the map goes back to the view of the page), the short names of the missiles and of the SAMs; the view of the pilot told from the one that the page
// fitted (core/mapkeep.js).
import { snapMap, armShort, samShort } from '../app/js/core/aakit.js';
import { mapKeep } from '../app/js/core/mapkeep.js';
let ok = 0,
  bad = 0;
const ck = (l, c, extra) => {
  c ? ok++ : (bad++, console.log('FAIL', l, extra === undefined ? '' : JSON.stringify(extra)));
};
// a map of 800 x 400 pixels: a flat projection, 2^z pixels per degree
const W = 800,
  H = 400;
function fakeMap(c, z) {
  const S = { c, z },
    K = v => Math.pow(2, v),
    project = ([lat, lng], v = S.z) => ({ x: lng * K(v), y: -lat * K(v) }),
    corner = () => {
      const q = project([S.c.lat, S.c.lng]);
      return { x: q.x - W / 2, y: q.y - H / 2 };
    };
  return {
    S,
    getContainer: () => ({
      clientWidth: W,
      clientHeight: H,
      getBoundingClientRect: () => ({ left: 0, top: 0, right: W, bottom: H, width: W, height: H }),
      querySelectorAll: () => [],
      closest: q => (q == '.game' && S.light ? {} : null), // the class of a light map on its page
    }),
    getCenter: () => ({ ...S.c }),
    getZoom: () => S.z,
    setView: (p, v) => ((S.c = { lat: p.lat, lng: p.lng }), (S.z = v)),
    project,
    getPixelBounds: () => ({ min: corner() }),
    latLngToContainerPoint: p => {
      const q = project(Array.isArray(p) ? p : [p.lat, p.lng]),
        o = corner();
      return { x: q.x - o.x, y: q.y - o.y };
    },
    // the points in the room left by the paddings, the zoom by quarters as the map of the program
    fitBounds: (b, o) => {
      const [px, py] = o.paddingTopLeft,
        lat = b.map(p => p[0]),
        lng = b.map(p => p[1]),
        w = Math.max(...lng) - Math.min(...lng),
        h = Math.max(...lat) - Math.min(...lat),
        v = Math.log2(Math.min((W - 2 * px) / w, (H - 2 * py) / h));
      S.c = { lat: (Math.max(...lat) + Math.min(...lat)) / 2, lng: (Math.max(...lng) + Math.min(...lng)) / 2 };
      S.z = Math.floor(v * 4) / 4;
    },
  };
}
globalThis.document = /** @type {any} */ ({
  createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }),
});
const L = { latLngBounds: a => a },
  toLL = (x, y) => [y / 100, x / 100],
  deps = { toLL, snap: async k => ({ canvas: { width: W * k, height: H * k }, coast: false }) },
  layer = { on: true, remove: () => (layer.on = false), addTo: () => (layer.on = true) };
// a plan 200 km wide and 40 km high on a tall card (its box: 200 x 400 pixels of the map)
const A = { x: 0, y: 0 },
  B = { x: 200, y: 40 },
  map = fakeMap({ lat: 0.2, lng: 1 }, 8),
  v0 = { ...map.S.c, z: map.S.z },
  p = await snapMap({ L, map, WL: layer }, deps, [A, B], 0.5, false, [A, { x: 18.52, y: 0 }]);
const a = p.px(A),
  b = p.px(B);
ck('the picture has the shape of the card', p.img.width == 400 && p.img.height == 800, [p.img.width, p.img.height]);
ck(
  'the map is back to the view of the page, with its plan',
  map.S.z == v0.z && map.S.c.lat == v0.lat && map.S.c.lng == v0.lng && layer.on
);
ck(
  'the two ends of a wide plan are in the picture',
  [a, b].every(q => q[0] >= 0 && q[0] <= 400 && q[1] >= 0 && q[1] <= 800),
  [a, b]
);
ck('...in its middle, as wide as it can be', Math.abs(a[0] + b[0] - 400) < 1 && b[0] - a[0] > 260, [a, b]);
ck('10 NM in its pixels', Math.abs(p.nm * 10 - (p.px({ x: 18.52, y: 0 })[0] - a[0])) < 0.5, p.nm);
// the view of the pilot kept: the same scale as the page
const k = await snapMap({ L, map, WL: layer }, deps, [A, B], 0.5, true, [A, { x: 18.52, y: 0 }]),
  q = k.px(B)[0] - k.px(A)[0];
ck('the view of the pilot kept: the scale of the page', Math.abs(q - 2 * 2 * Math.pow(2, 8)) < 0.5, q);
ck('a dark map: the card knows it', k.names.lt === false);
map.S.light = true;
ck(
  'a light map: the card knows it (its edges and boxes)',
  (await snapMap({ L, map, WL: layer }, deps, [A, B], 0.5, true, [A, { x: 18.52, y: 0 }])).names.lt === true
);
map.S.light = false;
ck(
  'the map on a page that is not shown: no picture',
  (await snapMap(
    { L, map: { ...map, getContainer: () => ({ clientWidth: 0, clientHeight: 0 }) }, WL: layer },
    deps,
    [A, B],
    0.5,
    false,
    [A, B]
  )) === null
);
// the view fitted by the page or left by the pilot
{
  const m = fakeMap({ lat: 1, lng: 1 }, 8),
    K = mapKeep();
  ck('a map never fitted by the page: the view is a choice', K.moved(m));
  K.fitted(m);
  ck('just fitted: not moved', !K.moved(m));
  m.setView({ lat: 1.005, lng: 1.005 }, 8);
  ck('...a pixel or two (the view put back): not moved', !K.moved(m));
  m.setView({ lat: 1.2, lng: 1 }, 8);
  ck('...dragged: moved', K.moved(m));
  m.setView({ lat: 1, lng: 1 }, 8.5);
  ck('...zoomed: moved', K.moved(m));
}
ck(
  'the missiles without their nicknames',
  armShort('4× AIM-120C AMRAAM · 2× AA-11 (R-73) · 2× AIM-9M Sidewinder · 6× AIM-7M Sparrow') ==
    '4× AIM-120C · 2× AA-11 · 2× AIM-9M · 6× AIM-7M',
  armShort('4× AIM-120C AMRAAM · 2× AA-11 (R-73) · 2× AIM-9M Sidewinder · 6× AIM-7M Sparrow')
);
ck('...nothing in the load', armShort('') === '' && armShort(undefined) === '');
ck('the SAMs, each one once', samShort(['SA-2 (S-75)', 'SA-2 (S-75)', 'SA-5 (S-200)']) == '2× SA-2, SA-5');
console.log(ok + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
