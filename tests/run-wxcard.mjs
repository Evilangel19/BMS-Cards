// The Weather card of the Kneeboard (1.3.0-beta.13): the plain words of the METAR and of the TAF, and the card drawn on a context that only
// records what is drawn (no browser): the chart, the profile, the big H and L, the small h and l, the reports, the contrails. Small maps made here.
import {
  decodeWx,
  tafParts,
  drawWxCard,
  placeBox,
  placeOnLine,
  routeNumbers,
  axisLabels,
  WXC_W,
  WXC_H,
  WIND_LEVELS,
} from '../app/js/core/wxcard.js';
import { setCardDark, themeAlpha } from '../app/js/core/cardink.js';
import { D } from './wxdata.mjs';
import { qnhIn, axisNames, onePoint } from '../app/js/core/smartwx.js';
import { rains, storm } from '../app/js/rules/weather.js';

let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.error('FAIL', m);
  }
};

// ---- plain words
{
  const d = decodeWx('RKJK 010342Z 06005KT 8000 -RA BKN096 10/07 Q1032 A3047 NOSIG');
  ok(
    d == 'wind 060° 5 kt · vis 8.0 km · light rain · broken 9600 ft AGL · temp 10 / dew 07 · QNH 1032 · alt 30.47',
    'a METAR in plain words: ' + d
  );
  ok(/calm/.test(decodeWx('00000KT CAVOK')) && /CAVOK/.test(decodeWx('00000KT CAVOK')), 'calm and CAVOK');
  ok(
    /heavy showers of rain/.test(decodeWx('+SHRA')) && /thunderstorm with rain/.test(decodeWx('TSRA')),
    'showers and storms'
  );
  // the QNH of the Smart Weather card in inHg (1.4.0-beta.68): the A group of the METAR, else the Q group rounded down
  ok(qnhIn('RKJK 010342Z 06005KT Q1032 A3047') === '30.47', 'Smart QNH from the A group');
  ok(qnhIn('RKJK Q1004') === '29.64', 'Smart QNH from the Q group: ' + qnhIn('RKJK Q1004'));
  ok(qnhIn('') === '--', 'Smart QNH without a report');
  ok(/temp -03 \/ dew -05/.test(decodeWx('M03/M05')), 'temperatures below zero');
  const p = tafParts(
    'TAF TGT 010115Z 0103/0107 30005KT 8000 -RA OVC027 FM010400 07003KT 2900 -RASN OVC027 TEMPO 0105/0106 4000 BR'
  );
  ok(
    p.length == 3 &&
      p[0][0] == 'from start' &&
      p[0][1].startsWith('30005KT') &&
      p[1][0] == 'from 04:00Z' &&
      p[1][1].startsWith('07003KT') &&
      p[2][0] == 'temporarily 0105/0106',
    'a TAF in its parts ' + JSON.stringify(p)
  );
}

// ---- the card, on a context that records
const T = [];
const ctx = () =>
  new Proxy(
    {},
    {
      get(o, k) {
        if (k in o) return o[k];
        if (k == 'measureText') return s => ({ width: String(s).length * 9 });
        if (k == 'createImageData') return (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
        if (k == 'fillText') return s => T.push(String(s));
        return () => {};
      },
      set(o, k, v) {
        o[k] = v;
        return true;
      },
    }
  );
globalThis.document = /** @type {any} */ ({ createElement: () => ({ width: 1, height: 1, getContext: ctx }) });
globalThis.Path2D = /** @type {any} */ (class {});
ok(WXC_W == 1600 && WXC_H == 2400, 'the size of a Kneeboard card');
for (const st of ['sigwx', 'radar']) {
  T.length = 0;
  let err = null;
  try {
    drawWxCard(/** @type {any} */ (ctx()), D, st);
  } catch (e) {
    err = e;
  }
  ok(!err, st + ': drawn without errors ' + (err && err.stack));
  ok(T.includes('WEATHER') && T.includes(st == 'sigwx' ? 'SIGWX' : 'RADAR'), st + ': the title and the style');
  ok(T.includes('H') && T.includes('L'), st + ': the big H and L of the centres of pressure');
  ok(T.includes('h') && T.includes('l'), st + ': the small h and l by the isobars');
  ok(
    T.some(s => /^10\d\d$/.test(s)),
    st + ': the values of the isobars'
  );
  ok(T.includes('TGT') && T.some(s => /RKJJ/.test(s)), st + ': the target and the alternate on the chart');
  ok(
    T.some(s => s.includes('RKJK 010100Z')) && T.some(s => /wind 270° 20 kt/.test(s)),
    st + ': the reports, with their plain words'
  );
  ok(
    T.some(s => /CONTRAILS/.test(s) || /30000/.test(s)),
    st + ': the contrail levels'
  );
  if (st == 'sigwx') ok(T.includes('CB'), 'sigwx: the storm cells');
}

// rain and storms as the METAR (1.4.0-beta.69): Poor is cloud without rain (no rain dot, no storm, no rain shaft in the profile), a storm only with
// shower cumulus in Inclement (tower cumulus alone is not a CB)
{
  const as = f => {
    const W0 = D.at(),
      W1 = { ...W0, cell: (i, j) => f(W0.cell(i, j)), at: (x, y) => f(W0.at(x, y)) };
    return { ...D, at: () => W1, prof: D.prof.map(p => f(p)) };
  };
  const draw = d => {
    T.length = 0;
    drawWxCard(/** @type {any} */ (ctx()), d, 'sigwx');
    return T.slice();
  };
  const poor = draw(as(c => (c.cond == 3 ? { ...c, cond: 2, tcu: 1, shower: 1 } : c)));
  ok(!poor.includes('•') && !poor.includes('CB'), 'Poor: no rain and no storm on the SIGWX chart');
  const noShower = draw(as(c => (c.cond == 3 ? { ...c, tcu: 1, shower: 0 } : c)));
  ok(noShower.includes('•') && !noShower.includes('CB'), 'Inclement without shower: rain, no CB (tower cumulus alone)');
  ok(
    rains({ cond: 3 }) &&
      !rains({ cond: 2, dens: 13 }) &&
      storm({ cond: 3, shower: 1 }) &&
      !storm({ cond: 2, shower: 1 }),
    'rains / storm'
  );
}

// the WIND card: three levels, no reports
{
  T.length = 0;
  let err = null;
  try {
    drawWxCard(/** @type {any} */ (ctx()), D, 'wind');
  } catch (e) {
    err = e;
  }
  ok(!err, 'wind: drawn without errors ' + (err && err.stack));
  ok(
    T.includes('WIND') && WIND_LEVELS.every(a => T.includes('FL' + String(a / 100).padStart(3, '0'))),
    'wind: the three levels ' + WIND_LEVELS
  );
  ok(!T.some(s => s.includes('RKJK 010100Z')) && !T.includes('PROFILE ALONG THE ROUTE'), 'wind: no METAR, no profile');
  ok(
    T.some(s => /^\d+ kt$/.test(s)),
    'wind: the lines of the speed'
  );
  ok(
    T.some(s => /^[+-]\d+$/.test(s)),
    'wind: the temperatures by the barbs'
  );
  ok(
    T.some(s => /CONTRAILS/.test(s)),
    'wind: the contrail levels'
  );
}

// ---- the texts of a chart kept apart (1.5.0-beta.26)
{
  const V = [0, 0, 400, 300],
    T = [[100, 100, 140, 120]],
    near = [
      [0, 0],
      [0, 40],
      [60, 0],
    ];
  let c = placeBox(T, 120, 110, 40, 20, near, V);
  ok(c[0] == 120 && c[1] == 150 && T.length == 2, 'a name: the first offset that covers nothing, and it is taken ' + c);
  c = placeBox(T, 120, 110, 40, 20, near, V);
  ok(c[0] == 180 && c[1] == 110, 'the next name: not over the first one ' + c);
  c = placeBox([], 5, 295, 40, 20, [[0, 0]], V);
  ok(c[0] == 20 && c[1] == 290, 'a name at the corner: moved into the view ' + c);
  c = placeBox([], 200, 100, 40, 20, near, V, [[190, 95, 210, 105]]);
  ok(c[0] == 200 && c[1] == 140, 'beside the route when there is room ' + c);
  c = placeBox([[180, 120, 260, 160]], 200, 100, 40, 20, near.slice(0, 2), V, [[190, 95, 210, 105]]);
  ok(c[0] == 200 && c[1] == 100, 'over the route when nothing else is free ' + c);
  const line = [
    [0, 50],
    [400, 50],
  ];
  const m = placeOnLine([[180, 40, 220, 60]], line, 30, 20, [0.5, 0.25], V);
  ok(m && m.x == 100, 'the value of a line: where it covers nothing ' + (m && m.x));
  ok(placeOnLine([[0, 0, 400, 300]], line, 30, 20, [0.5, 0.25], V) === null, 'no free place: no value');
  const N = routeNumbers(
    [
      [10, 10],
      [50, 50],
      [12, 11],
    ],
    [1, 2, 3]
  );
  ok(N.length == 2 && N[0][2] == '1 / 3' && N[1][2] == '2', 'steerpoints at the same place: one label ' + N);
  const on = axisLabels([
    { x: 0, w: 60 },
    { x: 100, w: 60 },
    { x: 150, w: 60, keep: true },
    { x: 380, w: 60 },
    { x: 400, w: 60 },
  ]);
  ok(on.join() == 'true,false,true,false,true', 'under the profile: the first, the target and the last always ' + on);
}
// the see-through colours of the dark look: turned, with their alpha (the white box under a light text was not readable)
{
  setCardDark(false);
  ok(themeAlpha('rgba(255,255,255,.85)') == 'rgba(255,255,255,.85)', 'light look: as it is');
  setCardDark(true);
  const p = themeAlpha('rgba(255,255,255,.85)')
    .match(/[\d.]+/g)
    .map(Number);
  ok(p[0] < 40 && p[1] < 40 && p[2] < 40 && p[3] == 0.85, 'dark look: a dark box, as see-through as it was ' + p);
  ok(themeAlpha('#ffffff') == '#ffffff', 'an opaque colour is left to the card, which turns it when it is set');
  for (const st of ['sigwx', 'radar', 'wind']) {
    T.length = 0;
    let err = null;
    try {
      drawWxCard(/** @type {any} */ (ctx()), D, st);
    } catch (e) {
      err = e;
    }
    ok(!err && T.includes('WEATHER'), st + ' in the dark look: drawn without errors ' + (err && err.stack));
  }
  setCardDark(false);
}
// the plain words of the reports: as many as there is room for, not all or none
{
  const long =
      'TAF RKJK 010100Z 0101/0105 27020KT 9999 FEW030 FM010200 28020KT 9999 SCT030 FM010300 29020KT 9999 BKN030',
    d = {
      ...D,
      reports: [
        { lab: 'DEP', text: 'RKJK 010100Z 27020KT CAVOK 08/05 Q1004 A2965', col: 'BLU' },
        ...[1, 2, 3, 4, 5].map(k => ({ lab: 'TAF ' + k, text: long })),
      ],
    };
  T.length = 0;
  drawWxCard(/** @type {any} */ (ctx()), d, 'sigwx');
  const w = T.filter(s => s.startsWith('\u203a')).length;
  ok(T.filter(s => s.startsWith('TAF RKJK')).length == 5 && w > 0 && w < 16, 'every report, the words of some ' + w);
}

{
  // 1.5.0-beta.102: the names under the profile of the Smart Weather card do not cover each other (a QRA has them all at one place)
  const j = l => JSON.stringify(axisNames(l));
  ok(
    j([
      [44, 'DEP'],
      [44, 'TGT'],
      [44, 'LDG'],
    ]) == '[[44,"DEP · TGT · LDG"]]',
    'one place: one name ' +
      j([
        [44, 'DEP'],
        [44, 'TGT'],
        [44, 'LDG'],
      ])
  );
  ok(
    j([
      [44, 'DEP'],
      [430, 'TGT'],
      [444, 'LDG'],
    ]) == '[[44,"DEP"],[430,"TGT · LDG"]]',
    'the target near the landing: one name'
  );
  ok(
    axisNames([
      [44, 'DEP'],
      [240, 'TGT'],
      [444, 'LDG'],
    ]).length == 3,
    'far from each other: three names'
  );
  ok(
    onePoint([]) && onePoint([{ d: 0 }, { d: 0 }]) && !onePoint([{ d: 0 }, { d: 40 }]),
    'a route of one point has no profile'
  );
}

console.log(bad ? `run-wxcard.mjs: ${bad} of ${n} FAILED` : `run-wxcard.mjs: OK - ${n} checks`);
if (bad) process.exit(1);
