// The labels that do not cover each other (core/maptags.js: the SEAD map of the page and of the card), the events that fit on the SEAD card (core/seadcard.js)
// and the rows of the timeline of the Smart SEAD cards (core/smartsead.js: your launches stay, the SAMs not covered are counted), on a made-up canvas.
import { placeLabels, drawTags, cornerBoxes } from '../app/js/core/maptags.js';
import { BOX, contrast } from '../app/js/core/mapink.js';
import { fitEvents } from '../app/js/core/seadcard.js';
import { seadTimeline } from '../app/js/core/smartsead.js';
let ok = 0,
  bad = 0;
const ck = (l, c, extra) => {
  c ? ok++ : (bad++, console.log('FAIL', l, extra === undefined ? '' : JSON.stringify(extra)));
};
const W = 90,
  H = 18,
  box = (p, w = W, h = H) => [p.x, p.y, p.x + w, p.y + h],
  over = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1],
  clear = B => B.every((a, i) => B.slice(i + 1).every(b => !over(a, b)));
// one label: beside its point, on the right, centred on it
const one = placeLabels([{ x: 100, y: 100, w: W, h: H }])[0];
ck('one label: on the right of its point, no line', one.x == 110 && one.y == 91 && !one.left && !one.lead, one);
ck('...its own distance from the point', placeLabels([{ x: 100, y: 100, w: W, h: H, dx: 14 }])[0].x == 114);
// two points on each other: the second one goes to the left
const two = placeLabels([
  { x: 100, y: 100, w: W, h: H },
  { x: 102, y: 100, w: W, h: H },
]);
ck(
  'two labels on one place: the second one on the left, still beside its point',
  two[1].left && !two[1].lead && clear(two.map(p => box(p))),
  two
);
// eight launches along a route, close to each other
const line = Array.from({ length: 8 }, (_, i) => ({ x: 200 + i, y: 200 + i * 6, w: W, h: H })),
  L8 = placeLabels(line);
ck('eight launches 6 px apart: no label over another', clear(L8.map(p => box(p))), L8);
ck('...the first one beside its point, a line to the ones farther', !L8[0].lead && L8.some(p => p.lead));
ck('...the same places each time', JSON.stringify(placeLabels(line)) == JSON.stringify(L8));
// the marks stay clear
const marks = [
    [205, 180, 320, 260],
    [120, 190, 195, 210],
  ],
  M = placeLabels([{ x: 200, y: 200, w: W, h: H }], { marks });
ck('the marks stay clear, a line to the label', marks.every(m => !over(m, box(M[0]))) && M[0].lead, M);
// inside the view for a point inside it, free for a point outside
const V = placeLabels(
  [
    { x: 390, y: 5, w: W, h: H },
    { x: 700, y: 50, w: W, h: H },
  ],
  { view: [0, 0, 400, 300] }
);
ck('at the edge: the label of a point in the view stays in it', V[0].x >= 0 && V[0].x + W <= 400 && V[0].y >= 0, V[0]);
ck('...a point outside keeps its label beside it', V[1].x == 710 && !V[1].lead);
ck(
  'no free place: beside its point',
  (p => p.x == 110 && p.y == 91)(placeLabels([{ x: 100, y: 100, w: W, h: H }], { marks: [[-9e3, -9e3, 9e3, 9e3]] })[0])
);
// the names of the picture (soft): kept clear when a place near the point does it, else covered; the marks stay clear in both cases
{
  const P = [{ x: 200, y: 200, w: W, h: H }],
    right = [205, 188, 320, 212],
    left = [80, 188, 195, 212],
    s1 = placeLabels(P, { soft: [right] })[0],
    s2 = placeLabels(P, { soft: [[-500, -500, 900, 900]] })[0],
    s3 = placeLabels(P, { soft: [right], marks: [left] })[0];
  ck('a name at its right: the label on the left', s1.left && !over(right, box(s1)) && !s1.lead, s1);
  ck('...names all around: beside its point, over one', s2.x == 210 && !s2.lead, s2);
  ck('...a mark on the left too: off both', !over(right, box(s3)) && !over(left, box(s3)), s3);
}
// drawTags on a canvas that records: the boxes apart, a line for the ones not beside their point; the corners of the map kept clear
{
  const R = [],
    L = [];
  let from = null;
  const x = {
    font: '',
    measureText: t => ({ width: t.length * 12 }),
    fillRect: (a, b, w, h) => R.push([a, b, a + w, b + h]),
    fillText() {},
    setLineDash() {},
    beginPath() {},
    moveTo: (a, b) => (from = [a, b]),
    lineTo: (a, b) => L.push([from, [a, b]]),
    stroke() {},
  };
  const view = [0, 0, 1500, 900],
    corners = cornerBoxes(0, 0, 1500, 900, { nm: 10, coast: true }, 1),
    T = [
      { x: 30, y: 60, t: 'AT THE NORTH MARK', c: '#fff' },
      { x: 600, y: 400, t: 'FEZ FL260-360', c: '#fff' },
      { x: 603, y: 402, t: 'ON STN 02:09-03:11', c: '#fff' },
      { x: 604, y: 404, t: 'THREAT 283', c: '#fff' },
    ];
  drawTags(x, T, { marks: corners, view, font: 'x', px: 25 });
  ck('drawTags: four boxes, apart', R.length == 4 && clear(R), R);
  ck(
    '...off the corners of the map and inside it',
    R.every(b => corners.every(c => !over(b, c)) && b[0] >= 0 && b[3] <= 900)
  );
  ck(
    '...a line to each label that is not beside its point',
    L.length >= 1 && L.every(l => T.some(t => t.x == l[0][0] && t.y == l[0][1])),
    L
  );
  ck('the corners: north, scale of 10 NM, note', corners.length == 3 && corners[1][2] == 160, corners);
}
// the events of the card
const ev = [
  { t: 1, c: 'me' },
  { t: 2, c: 'in' },
  { t: 3, c: 'k' },
  { t: 4, c: 'imp' },
  { t: 5, c: 'gap' },
  { t: 6, c: 'in' },
  { t: 7, c: 'k' },
  { t: 8, c: 'task' },
];
const f = n => fitEvents(ev, n);
ck('events: all when there is room', f(8).list.length == 8 && f(8).more == 0);
ck('...first the ones at 85% go', f(6).list.every(e => e.c != 'k') && f(6).list.length == 6 && f(6).more == 2);
ck(
  '...then the flights that come into a ring',
  f(5)
    .list.map(e => e.t)
    .join() == '1,4,5,8' && f(5).more == 4
);
ck(
  '...then the last ones, all counted',
  f(3)
    .list.map(e => e.t)
    .join() == '1,4,5' && f(3).more == 5
);
// the rows of the Smart timeline
const T0 = 36e5,
  m = n => T0 + n * 60000,
  row = (name, a, marks, gaps = []) => ({
    name,
    on: [[m(a), m(a + 5)]],
    cover: marks.map(k => [k.t, k.t + 60000]),
    gaps,
    hit: marks.length ? [[m(a + 2), m(a + 5)]] : [],
    marks,
  }),
  mk = (seat, t, mine) => ({ t: m(t), label: '#' + seat + ' ' + t, mine }),
  D = {
    t0: T0,
    t1: m(30),
    note: 'NOTE',
    rows: [
      row('OPEN1', 1, [], [[m(1), m(6)]]),
      row('MATE1', 2, [mk(2, 2, false)]),
      row('OPEN2', 3, [], [[m(3), m(8)]]),
      row('MINE1', 4, [mk(1, 4, true)]),
      row('MATE2', 5, [mk(2, 5, false)]),
      row('MINE2', 6, [mk(1, 6, true)]),
    ],
  };
const texts = rows => {
  const T = [],
    x = new Proxy(
      { measureText: t => ({ width: String(t).length * 6 }) },
      {
        get: (o, k) => (k in o ? o[k] : k == 'fillText' ? t => T.push(String(t)) : () => ({ addColorStop() {} })),
        set: () => true,
      }
    );
  seadTimeline(x, D, 146, 'T', rows, 100);
  return T;
};
const T4 = texts(4),
  T5 = texts(5),
  names = T => T.filter(t => /^(OPEN|MATE|MINE)\d$/.test(t)).join();
ck(
  'Smart timeline, 4 rows for 6 SAMs: your SAMs, then the other launches, in time order',
  names(T4) == 'MATE1,MINE1,MATE2,MINE2',
  T4
);
ck(
  '...the others counted, the open ones with their time',
  T4.some(t => t.startsWith('+2 more SAMs · 2 open 01:01–01:08')),
  T4
);
ck(
  '...5 rows: the first open one comes back in',
  names(T5) == 'OPEN1,MATE1,MINE1,MATE2,MINE2' && T5.some(t => t.startsWith('+1 more SAM · 1 open 01:03')),
  T5
);
ck('...6 rows: no line under them', names(texts(6)).split(',').length == 6 && !texts(6).some(t => t.startsWith('+')));
ck('...the note about the times', T4.includes('NOTE'));
// the names on the map of a card: a half transparent box on a dark picture, as always; a full one and a colour that can be read on a light picture (1.5.0-beta.32)
{
  const draw = lt => {
    const log = [],
      x = {
        measureText: t => ({ width: 10 * t.length }),
        setLineDash() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        stroke() {},
        fillRect() {
          log.push('box ' + this.fillStyle);
        },
        fillText(t) {
          log.push(t + ' ' + this.fillStyle);
        },
      };
    drawTags(x, [{ x: 100, y: 100, t: 'SA-2', c: '#e0200f' }], { view: [0, 0, 400, 400], font: 'F', lt });
    return log;
  };
  ck(
    'a card on a dark map: the box and the colour as before',
    draw(false).join('|') == 'box rgba(0,0,0,.65)|SA-2 #e0200f'
  );
  const [b, t] = draw(true);
  ck(
    'a card on a light map: a full box, the dark red of the SAM lighter: ' + b + ', ' + t,
    b == 'box ' + BOX && contrast(t.split(' ')[1], BOX) >= 4.5
  );
}
console.log(ok + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
