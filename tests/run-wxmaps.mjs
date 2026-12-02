// The METAR on real weather maps (tests/fixtures/wx, gitignored): the map of the training TR_BMS_21 against the ATIS of BMS 4.38.2 (Osan, Daegu), and
// four maps of F4Wx / the user (10000, 161500, 90500, 42300): rain only in Inclement cells, a thunderstorm only with shower cumulus. The gusts from the .twx.
import fs from 'node:fs';
import { parseFmap } from '../app/js/parsers/fmap.js';
import { parseTwx } from '../app/js/parsers/twx.js';
import { atisText, setGusts } from '../app/js/rules/weather.js';
import { setBase } from '../app/js/rules/ephemerides.js';
import { has, skip } from './fixture.mjs';
let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.error('FAIL', m);
  }
};
const F = rel => new URL('./fixtures/wx/' + rel, import.meta.url),
  load = rel => parseFmap(new Uint8Array(fs.readFileSync(F(rel)))),
  buf = rel => {
    const b = fs.readFileSync(F(rel));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  },
  H = 3600e3;
setBase(null);
if (!has('wx/TR_BMS_21_Osan_Daegu.fmap')) skip('wx/TR_BMS_21_Osan_Daegu.fmap', 'the ATIS of the training');
else {
  if (has('wx/TR_BMS_21_Osan_Daegu.twx')) {
    const g = parseTwx(buf('TR_BMS_21_Osan_Daegu.twx')).gust;
    ok(String(g) == '2,9,13,16', 'the gusts of the .twx: 2 / 9 / 13 / 16 kt ' + g);
    setGusts(g);
  }
  const W = load('TR_BMS_21_Osan_Daegu.fmap'),
    o = atisText(W, ['RKSO', 469.61, 354.64, 2 * H], 38),
    d = atisText(W, ['RKTN', 616.63, 223.55, 2 * H], 116);
  ok(
    / 02014G27KT 9999 BKN034 10\/\d\d Q1004 A2964$/.test(o),
    'Osan as the ATIS (019 14 kt gusts 27, 10 km, 3500 ft, 10 C, 2964) ' + o
  );
  ok(
    / 30014G30KT 9999 TSRA BKN033CB 10\/\d\d Q1004 A2964$/.test(d),
    'Daegu as the ATIS (300 14 kt gusts 30, thunderstorm rain) ' + d
  );
}
if (has('wx/TR_BMS_06_ILS_Weather.twx'))
  ok(
    String(parseTwx(buf('TR_BMS_06_ILS_Weather.twx')).gust) == '2,9,11,13',
    'a training with other gusts: read from its file'
  );
for (const m of ['10000', '161500', '90500', '42300']) {
  if (!has('wx/' + m + '.fmap')) {
    skip('wx/' + m + '.fmap', 'the METAR on the map ' + m);
    continue;
  }
  const W = load(m + '.fmap'),
    cs = W.cs;
  let wrong = [],
    rain = 0,
    ts = 0;
  for (let j = 0; j < W.Y; j++)
    for (let i = 0; i < W.X; i++) {
      const x = (i + 0.5) * cs,
        y = (j + 0.5) * cs,
        c = W.at(x, y),
        t = atisText(W, ['XXXX', x, y, 2 * H], 0),
        r = /(^| )(TS)?(RA|SN|RASN)( |$)/.test(t),
        s = / TS(RA|SN|RASN) /.test(t);
      rain += r;
      ts += s;
      if (r !== (c.cond == 3) || s !== (c.cond == 3 && !!c.shower)) wrong.push([i, j, c.cond, c.shower, t]);
    }
  ok(
    !wrong.length,
    `map ${m}: rain only in Inclement, TS only with shower (${rain} rain, ${ts} TS) ` +
      JSON.stringify(wrong.slice(0, 2))
  );
}
console.log(`run-wxmaps.mjs: ${bad ? 'FAIL' : 'OK'} - ${n} checks`);
if (bad) process.exit(1);
