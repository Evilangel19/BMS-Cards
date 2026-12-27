// The legend of the map (core/maplegend.js, 1.4.0-beta.59): sections in their order, one item per label, the units by frequency, the cap of a section,
// two columns for many units, the empty map. Usage: node tests/run-maplegend.mjs
import { legendSections, legendHtml, LEG_SECS, LEG_MAX, LEG_COL, GLYPH_WORD } from '../app/js/core/maplegend.js';
import { GLYPH_KEYS } from '../app/js/core/mapsymbols.js';

let fails = 0,
  n = 0;
const ck = (t, c) => {
  n++;
  if (!c) fails++;
  console.log((c ? 'OK   ' : 'FAIL ') + t);
};
const S = legendSections([
  { sec: 'SAM range', label: 'Enemy SAM: missile range', icon: '<i>r</i>' },
  { sec: 'Units in view', label: 'Enemy armor', icon: '<i>a</i>' },
  { sec: 'Units in view', label: 'Friendly infantry', icon: '<i>b</i>' },
  { sec: 'Units in view', label: 'Friendly infantry', icon: '<i>c</i>' },
  { sec: 'Selected flight', label: 'Flight plan', icon: '<i>p</i>' },
  { sec: 'Selected flight', label: 'Steerpoint', icon: '<i>s</i>' },
  { sec: 'Selected flight', label: 'Steerpoint', icon: '<i>s2</i>' },
  { sec: 'Nowhere', label: 'x' },
  { sec: 'Navigation', label: '' },
]);
ck(
  'sections in the order of the panel, unknown ones and empty labels left out',
  S.map(s => s.sec).join() == 'Selected flight,Units in view,SAM range'
);
ck(
  'one item per label, the first icon kept',
  S[0].items.length == 2 && S[0].items[1].icon == '<i>s</i>' && S[0].items[1].n == 2
);
ck('units: the most frequent first', S[1].items[0].label == 'Friendly infantry' && S[1].items[0].n == 2);
const many = legendSections(
  Array.from({ length: 12 }, (_, i) => ({ sec: 'Navigation', label: 'Type ' + i, n: 12 - i }))
);
ck(
  'a section shows at most ' + LEG_MAX + ' items, the rest counted',
  many[0].items.length == LEG_MAX && many[0].more == 12 - LEG_MAX
);
ck('the rest written as "+ n more"', /\+ 4 more/.test(legendHtml(many)));
const all = legendSections(Array.from({ length: 20 }, (_, i) => ({ sec: 'Units in view', label: 'Type ' + i })));
ck(
  'the units are all there, in more columns when they are more than ' + LEG_COL,
  all[0].items.length == 20 && !all[0].more && /class="lgcol lg2"/.test(legendHtml(all))
);
ck(
  'another section with many items stays in one column',
  !/lg2/.test(
    legendHtml(legendSections(Array.from({ length: 6 }, (_, i) => ({ sec: 'Selected flight', label: 'L' + i }))))
  )
);
ck('nothing on the screen: one line says so', /No symbols/.test(legendHtml([])));
ck(
  'the words of the labels are escaped',
  /&lt;b&gt;/.test(legendHtml(legendSections([{ sec: 'Navigation', label: '<b>' }])))
);
ck(
  'every inner sign of the unit symbols has its word',
  GLYPH_KEYS.every(k => GLYPH_WORD[k])
);
ck('the sections of the panel: ' + LEG_SECS.length, LEG_SECS.length == 7);
console.log(fails ? fails + ' FAILED of ' + n : 'OK - ' + n + ' map legend checks');
process.exit(fails ? 1 : 0);
