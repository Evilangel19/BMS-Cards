// The colours of the drawings on the light maps (app/js/core/mapink.js): contrast, the colour of a name in its box, the edge of a line. Usage: node tests/run-mapink.mjs
import { contrast, boxInk, paperInk, coreOf, edgeOf, lightMap, BOX, EDGE } from '../app/js/core/mapink.js';
let bad = 0;
const ok = (n, c) => {
  if (!c) bad++;
  console.log((c ? 'OK   ' : 'FAIL ') + n);
};
const near = (a, b, t = 0.05) => Math.abs(a - b) <= t;
ok(
  'contrast: black on white 21, a colour on itself 1, both ways the same',
  near(contrast('#000', '#ffffff'), 21) &&
    contrast('#4f8cff', '#4f8cff') == 1 &&
    contrast('#fff', '#767676') == contrast('#767676', '#fff')
);
ok('contrast: #767676 on white is the known 4.54', near(contrast('#767676', '#ffffff'), 4.54, 0.01));
ok(
  'a colour that is not a hex gives 1 and stays as it is',
  contrast('red', '#fff') == 1 && boxInk('var(--c)') == 'var(--c)' && boxInk(undefined) === undefined
);
// the colours of the pages (DCA, OCA, TASMO, Interdiction, AAR, CAS, SEAD, DEAD): they can be read in the box, so they stay
const PAGES = [
  '#4cc38a',
  '#4aa3ff',
  '#f0b040',
  '#ef4444',
  '#ffffff',
  '#cbd5e1',
  '#e5484d',
  '#c9d1d9',
  '#3ddc84',
  '#38bdf8',
  '#4f8cff',
  '#7aa7ff',
  '#a3e635',
  '#e879f9',
  '#22d3ee',
  '#a78bfa',
  '#ffd23f',
  '#c9a7ff',
  '#ff5a5a',
  '#3b82f6',
];
ok(
  'the colours of the pages stay the same in the box: ' + PAGES.filter(c => boxInk(c) != c),
  PAGES.every(c => boxInk(c) == c)
);
const red = boxInk('#e0200f');
ok(
  'the dark red of the SAMs gets lighter, still red: ' + red,
  contrast(red, BOX) >= 4.5 && red != '#e0200f' && parseInt(red.slice(1, 3), 16) > parseInt(red.slice(3, 5), 16) + 60
);
ok('black in the box becomes readable', contrast(boxInk('#000000'), BOX) >= 4.5);
ok(
  'on white: a dark colour stays, white and yellow become black',
  paperInk('#8f1d1d') == '#8f1d1d' && paperInk('#FFFFFF') == '#000000' && paperInk('#ffff00') == '#000000'
);
const e = edgeOf({
  color: '#f0b040',
  weight: 2,
  dashArray: '8 6',
  interactive: false,
  fill: true,
  fillColor: '#f0b040',
});
ok(
  'the edge: dark, wider, the same dash, no fill',
  e.color == EDGE &&
    e.weight > 3.5 &&
    e.dashArray == '8 6' &&
    e.fill === false &&
    e.interactive === false &&
    e.opacity >= 0.7
);
const thin = { color: '#4cc38a', weight: 1, opacity: 0.4, dashArray: '3 5' };
ok(
  'a thin line gets wider, so its colour is seen between the edges; a wide one stays',
  coreOf(thin).weight == 1.8 &&
    coreOf(thin).color == '#4cc38a' &&
    coreOf(thin).dashArray == '3 5' &&
    coreOf(e).weight == e.weight
);
ok(
  'its edge: 1 px on each side, dark enough also when the line is pale',
  near(edgeOf(thin).weight, 3.8) && edgeOf(thin).opacity >= 0.7
);
const at = cl => ({ getContainer: () => ({ closest: s => (s == '.game' && cl ? {} : null) }) });
ok('a light map is known from the class of its page', lightMap(at(true)) && !lightMap(at(false)) && !lightMap(null));
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
