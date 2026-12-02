// The METAR on real weather maps (tests/fixtures/wx, gitignored): the map of the training TR_BMS_21 against the ATIS of BMS 4.38.2 (Osan, Daegu), and
// four maps of F4Wx / the user (10000, 161500, 90500, 42300): rain only in Inclement cells, a thunderstorm only with shower cumulus. The gusts from the .twx.
import fs from 'node:fs';
import { parseFmap, fmapBlend } from '../app/js/parsers/fmap.js';
import { parseTwx } from '../app/js/parsers/twx.js';
import { atisText, metarText, setGusts } from '../app/js/rules/weather.js';
import { parseMagVar, setMagGrid } from '../app/js/core/magvar.js';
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
    / 019\/14G27 9999 BKN035 10\/01 A2964$/.test(o),
    'Osan as the ATIS of the manual (019 14 kt gusts 27, 10 km, 3500 ft, 10 C, 2964) ' + o
  );
  ok(
    / 300\/14G30 9999 TSRA BKN035CB 10\/02 A2964$/.test(d),
    'Daegu as the ATIS of the manual (300 14 kt gusts 30, thunderstorm rain) ' + d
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
        t = metarText(W, ['XXXX', x, y, 2 * H], 0),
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
// the campaign EvilIron (BMS 4.38.2, hourly maps 10100-10400): the ATIS of Gunsan at 01:15, 01:22, 01:30, 02:00, 02:10, 02:30, 02:45, 03:00 (the user): 317 magnetic
// (310.5 true, variation -7.5), gusts +13 (Poor), altimeter and temperature truncated, from the map of the hour blended with the one before in 15 min
// (02:10: 3005 11 C, between 3006.6 10.9 C and 3004.8 11.1 C). The speed: 13, 14, 18, 18
// heard (13 also at 01:15 and 01:22; the same when heard again), 13.4 / 14.3 / 14.7 in the maps: 14 and 18 not found, not checked
if (!has('wx/10100.fmap') || !has('wx/10200.fmap') || !has('wx/MagVarMap_korea.CSV'))
  skip('wx/10100.fmap', 'the ATIS of EvilIron');
else {
  setMagGrid(parseMagVar(fs.readFileSync(F('MagVarMap_korea.CSV'), 'utf8')));
  setGusts([2, 9, 13, 16]);
  const M = { 1: load('10100.fmap'), 2: load('10200.fmap'), 3: has('wx/10300.fmap') ? load('10300.fmap') : null },
    // as campaign.js wxAt: the map of the hour, blended with the one before in the 15 min after the hour
    at = t => {
      const h = Math.floor(t + 1e-9),
        f = (t - h) * 4;
      return f < 1 && M[h - 1] ? fmapBlend(M[h - 1], M[h], f) : M[h];
    },
    want = [
      [1.25, '10/', 'A3006'],
      [1.5, '10/', 'A3006'],
      [2, '10/', 'A3006'],
      [2 + 10 / 60, '11/', 'A3005'],
      [2.5, '11/', 'A3004'],
      [2.75, '11/', 'A3004'],
    ];
  if (M[3]) want.push([3, '11/', 'A3004']);
  for (const [t, tt, tail] of want) {
    const a = atisText(at(t), ['RKJK', 432.39, 224.44, t * H], 29),
      m = / (\d{3})\/(\d\d)G(\d\d) /.exec(a);
    ok(
      m && m[1] == '317' && +m[3] - +m[2] == 13 && a.includes(' ' + tt) && a.endsWith(tail),
      `Gunsan ${t} h as the ATIS (317 magnetic, gust +13, ${tt} ${tail}): ${a}`
    );
  }
  setMagGrid(null);
}
console.log(`run-wxmaps.mjs: ${bad ? 'FAIL' : 'OK'} - ${n} checks`);
if (bad) process.exit(1);
