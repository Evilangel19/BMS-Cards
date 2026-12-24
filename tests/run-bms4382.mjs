// BMS 4.38.2 (1.3.0-beta.12). The BVR classes: the Su-30SM2 with the AA-13 and the AA-12B, their MAR from estimated values.
// The weather reports with the maps of BMS 4.38.2 and of F4Wx: clouds told by the condition and the density (not by the base, which
// every cell has), bases above 10 000 ft, the cover in eighths, shower cumulus, the map drifting with its wind (Map Model), the TAF with the changes of
// the hourly maps. Small maps made here, no BMS file.
import { atisText, metarText, tafText, wxColour } from '../app/js/rules/weather.js';
import { fmapDrift, fmapBlend } from '../app/js/parsers/fmap.js';
import { setBase } from '../app/js/rules/ephemerides.js';
import { CLASSES } from '../app/js/core/bvrtimeline.js';
import { marShot } from '../app/js/core/airmissile.js';
import { BMS_TESTED } from '../app/js/core/version.js';
import { shortW } from '../app/js/app/datacard.js';
import { tafFit } from '../app/js/app/cardview.js';

let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.error('FAIL', m);
  }
};
const H = 3600e3;
setBase(null);
const cell = o => ({
  spd: 5,
  hdg: 270,
  t: 12,
  cond: 1,
  cu: 4000,
  dens: 5,
  size: 3,
  tcu: 0,
  shower: 0,
  fogZ: 4000,
  fogEnd: 60,
  p: 1013,
  ...o,
});
const map = o => ({ at: () => cell(o) });
const met = (o, el = 0) => metarText(map(o), ['RKJK', 0, 0, 2 * H], el);

// ---- version and BVR
ok(BMS_TESTED === '4.38.2', 'the readers are checked with BMS 4.38.2');
{
  const c = CLASSES.find(x => x.n === 'Su-30SM2');
  ok(
    c &&
      c.m === 'AA-13' &&
      c.ms.includes('AA-12B') &&
      CLASSES.filter(x => x.ms.includes('AA-12B') || x.ms.includes('AA-13')).length === 1,
    'the AA-13 and the AA-12B: the Su-30SM2 only'
  );
  const i = CLASSES.findIndex(x => x.n === 'Su-30SM2');
  ok(i > 0 && /^Su-30/.test(CLASSES[i - 1].n), 'the Su-30SM2 next to the other Su-30 in the list (1.4.0-beta.37)');
  const a = marShot('AA-12', 30 * 6076, 600, 25000),
    b = marShot('AA-12B', 30 * 6076, 600, 25000),
    r = marShot('AA-13', 60 * 6076, 600, 25000);
  ok(
    b.known && b.est && !a.est && b.variable > a.variable && r.est && r.vMax > 3500,
    'their MAR: estimated values, the AA-12B farther than the AA-12 at the same range ' +
      [a.variable, b.variable, r.variable].map(x => x.toFixed(1))
  );
}
// ---- clouds
ok(
  /CAVOK|NSC/.test(met({ cond: 0, dens: 9, cu: 3000 })),
  'Sunny: no clouds, whatever the density (BMS: cloud base 35 000 ft) ' + met({ cond: 0, dens: 9, cu: 3000 })
);
ok(
  /CAVOK/.test(met({ cond: 2, dens: 13, cu: 13900, size: 0 })),
  'a base above 5 000 ft is not significant (ICAO, meteoam.it): CAVOK ' + met({ cond: 2, dens: 13, cu: 13900 })
);
ok(/CAVOK|NSC/.test(met({ cond: 1, dens: 9, cu: 10000 })), 'the base of exactly 10 000 ft of the older maps: no cloud');
ok(
  / FEW040 /.test(met({ dens: 4 })) &&
    / SCT040 /.test(met({ dens: 5 })) &&
    / SCT040 /.test(met({ dens: 8 })) &&
    / BKN040 /.test(met({ dens: 9 })) &&
    / BKN040 /.test(met({ dens: 12 })) &&
    / OVC040 /.test(met({ dens: 13 })),
  'the density in the bands of F4Wx (1 FEW, 5 SCT, 9 BKN, 13 OVC): 1-4 FEW, 5-8 SCT, 9-12 BKN, 13 OVC'
);
ok(/ BKN040 /.test(met({ cond: 2, dens: 5 })), 'Poor and Inclement: BKN or more (Technical Manual)');
ok(
  wxColour(map({ cond: 2, dens: 12, cu: 13900 }), ['RKJK', 0, 0, H], 0) === 'BLU' &&
    wxColour(map({ cond: 2, dens: 12, cu: 1200 }), ['RKJK', 0, 0, H], 0) === 'GRN',
  'colour code from the real base'
);
// ---- the ATIS of BMS 4.38.2 on the map of the training TR_BMS_21 (Osan, Daegu): the same wind, gust, cloud, temperature and altimeter
{
  const os = cell({
      cond: 2,
      hdg: 20,
      spd: 15,
      cu: 3500,
      dens: 9,
      size: 0,
      shower: 1,
      t: 10,
      p: 1004,
      fogEnd: 59.8,
      fogZ: 3500,
    }),
    dg = { ...os, cond: 3, hdg: 301 },
    mo = metarText({ at: () => os }, ['RKSO', 0, 0, 2 * H], 38),
    md = metarText({ at: () => dg }, ['RKTN', 0, 0, 2 * H], 116),
    ao = atisText({ at: () => os }, ['RKSO', 0, 0, 2 * H], 38),
    ad = atisText({ at: () => dg }, ['RKTN', 0, 0, 2 * H], 116);
  ok(/ 02015G28KT 9999 BKN034 10\/01 Q1004 A2964$/.test(mo), 'Osan METAR: true, rounded ' + mo);
  ok(/ 30015G31KT 9999 TSRA BKN033CB 10\/02 Q1004 A2964$/.test(md), 'Daegu METAR ' + md);
  ok(
    / 019\/14G27 9999 BKN035 10\/01 A2964$/.test(ao),
    'Osan ATIS as BMS (no variation grid here): 019 14 gusts 27, cloud MSL ' + ao
  );
  ok(/ 300\/14G30 9999 TSRA BKN035CB 10\/02 A2964$/.test(ad), 'Daegu ATIS: thunderstorm rain ' + ad);
  ok(
    !/G\d\d/.test(met({ cond: 1, spd: 15 })) && /G\d\d/.test(met({ cond: 2, spd: 15 })),
    'gusts written from 10 kt over the wind (Poor +13, Fair +9: no)'
  );
}
// ---- weather: rain only with Inclement, a thunderstorm with shower cumulus, snow in the cold
ok(
  / TSRA /.test(met({ cond: 3, dens: 13, shower: 1 })) && / RA /.test(met({ cond: 3, dens: 13, shower: 0 })),
  'Inclement: TSRA with shower cumulus, else RA ' + met({ cond: 3, dens: 13, shower: 1 })
);
ok(
  !/RA|SN/.test(met({ cond: 2, dens: 12, shower: 1 })),
  'Poor: no weather, also with shower cumulus (the ATIS of Osan)'
);
ok(
  / TSSN /.test(met({ cond: 3, dens: 13, shower: 1, t: -3 })) &&
    / SN /.test(met({ cond: 3, dens: 13, t: -3 })) &&
    / RASN /.test(met({ cond: 3, dens: 13, t: 1 })),
  'snow at 0 C and under, rain and snow to 2 C'
);
ok(
  / 3000 BR /.test(met({ fogEnd: 3 })) && / 0500 FG /.test(met({ fogEnd: 0.5 })) && / 9999 /.test(met({ fogEnd: 12 })),
  'visibility of the map: mist under 5 km, fog under 1 km'
);

// ---- the map drifts with its wind (Map Model): the weather of a place later is the weather upwind
{
  const cs = 57344 / 3280.84;
  const W = {
    X: 59,
    Y: 59,
    cs,
    hdr: { wind: { hdg: 270, spd: 50 } },
    at: (x, y) => cell({ t: Math.round(x) }), // the temperature tells the column
    wind: () => ({ spd: 0, hdg: 0 }),
    profile: () => [],
  };
  const D = fmapDrift(W, 2 * H);
  ok(
    D.at(500, 500).t === Math.round(500 - 50 * 1.852 * 2),
    'two hours later with a west wind of 50 kt: the weather from 185 km west ' + D.at(500, 500).t
  );
  ok(fmapDrift(W, 0) === W && fmapDrift(W, 2 * H) === D, 'no time: the map itself; the same time: the same moved map');
}

// ---- two hourly maps blended in the 15 min after the hour (the ATIS of BMS 4.38.2)
{
  const mk = o => ({
      raw: { length: 1 },
      hdr: {},
      at: () => cell(o),
      cell: () => cell(o),
      wind: () => ({ spd: o.spd, hdg: o.hdg }),
      profile: () => [],
    }),
    A = mk({ p: 1018, t: 10, spd: 10, hdg: 350, cond: 1 }),
    B = mk({ p: 1016, t: 12, spd: 10, hdg: 10, cond: 2 }),
    q = fmapBlend(A, B, 0.25).at(0, 0),
    r = fmapBlend(A, B, 0.75).at(0, 0);
  ok(
    Math.abs(q.p - 1017.5) < 1e-9 && Math.abs(q.t - 10.5) < 1e-9 && q.cond == 1 && r.cond == 2,
    'a quarter: the numbers a quarter of the way, the condition of the first map; three quarters: of the second'
  );
  ok(
    Math.abs(fmapBlend(A, B, 0.5).at(0, 0).hdg) < 1e-6 || Math.abs(fmapBlend(A, B, 0.5).at(0, 0).hdg - 360) < 1e-6,
    'the wind as a vector: 350 and 010 give 360, not 180'
  );
  ok(fmapBlend(A, B, 0) === A && fmapBlend(A, B, 1) === B, 'at the hour the map before, after 15 min the new map');
}

// ---- TAF with the hourly maps
{
  const f = {
    wps: [
      { act: 0, arr: 0, x: 0, y: 0 },
      { act: 9, arr: 3 * H + 30 * 60e3, x: 0, y: 0 },
    ],
  };
  const byHour = h => map(h < 3 ? { cond: 0 } : { cond: 2, dens: 12, cu: 2500, size: 0, t: 8 });
  const taf = tafText({}, byHour(3), f, undefined, t => byHour(Math.floor(t / H)));
  ok(
    /^TAF TGT \d{6}Z 0102\/0106 \S+ CAVOK FM010300 \S+ CAVOK$/.test(taf) || /FM010300 \S+ (CAVOK|\d{4})/.test(taf),
    'a lasting change: FM at the hour of the map ' + taf
  );
  const wet = h => map(h < 3 ? { cond: 0 } : { cond: 3, dens: 12, cu: 2500, size: 0, t: 8 });
  const t3 = tafText({}, wet(3), f, undefined, t => wet(Math.floor(t / H)));
  ok(/CAVOK FM010300 \S+ 9999 RA BKN025$/.test(t3), 'rain from the hour of the map ' + t3);
  const one = h => map(h == 3 ? { cond: 3, dens: 12, cu: 2500, size: 0, t: 8 } : { cond: 0 });
  const t2 = tafText({}, one(3), f, undefined, t => one(Math.floor(t / H)));
  ok(
    /CAVOK FM010300 \S+ 9999 RA BKN025 FM010400 \S+ CAVOK NSW$/.test(t2) && !/TEMPO/.test(t2),
    'one hour only: FM and FM back, no TEMPO ' + t2
  );
  const same = tafText({}, map({ cond: 0 }), f, undefined, () => map({ cond: 0 }));
  ok(/CAVOK$/.test(same), 'no change: no group ' + same);
  const old = tafText({}, map({ cond: 3, dens: 12, cu: 2500 }), f);
  ok(!/ TEMPO /.test(old) && / RA /.test(old), 'without the hourly maps: the conditions only, no TEMPO made up ' + old);
  // a flight of the first hours of the campaign: the forecast is issued 3 h before the arrival, on the day before day 1 (it was "00-1-14Z", 1.5.0-beta.26)
  const early = {
      wps: [
        { act: 0, arr: 0, x: 0, y: 0 },
        { act: 9, arr: 46 * 60e3, x: 0, y: 0 },
      ],
    },
    e1 = tafText({}, map({ cond: 0 }), early, undefined, () => map({ cond: 0 }));
  ok(/^TAF TGT \d\d2146Z \d\d23\/\d\d03 /.test(e1), 'a forecast issued before day 1: the time of the day before ' + e1);
}

// the clouds of the forecast of the target are over its ground (1.5.0-beta.28: they were over the sea, so a target in the mountains said CAVOK)
{
  const f = {
      wps: [
        { act: 0, arr: 0, x: 0, y: 0 },
        { act: 9, arr: 3 * H, x: 0, y: 0 },
      ],
    },
    W = map({ cond: 1, dens: 9, cu: 6414, size: 0, t: 8 }),
    taf = (elev, site, w = W) =>
      tafText({}, w, f, site, () => w, elev)
        .split(' ')
        .slice(5)
        .join(' ');
  ok(/^CAVOK$/.test(taf(0)), 'clouds at 6 414 ft over a target at sea level: CAVOK ' + taf(0));
  ok(/^9999 BKN029$/.test(taf(3490)), '...over a target at 3 490 ft: 2 924 ft over it ' + taf(3490));
  ok(taf(1414) == 'CAVOK' && taf(1415) == '9999 BKN049', '...5 000 ft over the ground is the limit ' + taf(1415));
  ok(taf(7000) == '9999 BKN000', '...the target higher than the base: in the clouds ' + taf(7000));
  ok(taf(undefined) == taf(0) && taf(null) == taf(0), '...the ground not known: over the sea, as before');
  const site = { id: 'RKJK', x: 0, y: 0, arr: 3 * H, elev: 0 };
  ok(taf(3490, site) == 'CAVOK', 'the forecast of an airbase uses its own elevation, not the one of the target');
  const fog = map({ cond: 0, fogEnd: 3, fogZ: 2000 });
  ok(
    taf(500, undefined, fog) == '3000 BR NSC' && taf(3490, undefined, fog) == 'CAVOK',
    'a target over the fog: its visibility is good ' + taf(3490, undefined, fog)
  );
}

// a TAF too long for the ATIS cell of the datacard: shortened step by step, only as much as needed
{
  const x = { font: '', measureText: t => ({ width: t.length * 7 }) },
    T = 'TAF TGT 290125Z 2903/2907 27007KT CAVOK FM290400 27008KT 9999 SCT048 FM290500 27010G23KT CAVOK';
  ok(tafFit(x, T, 9999) === T, 'a TAF that fits stays as it is');
  ok(tafFit(x, T, 88 * 7) === T.replace(' 290125Z', ''), 'first without the time it was issued');
  ok(
    /FM0400 .* FM0500 /.test(tafFit(x, T, 75 * 7)) && !/290125Z/.test(tafFit(x, T, 75 * 7)),
    'then the FM groups without their day'
  );
  ok(
    / 2903\/07 27007 CAVOK /.test(tafFit(x, T, 60 * 7)),
    'last: one day in the validity and no KT ' + tafFit(x, T, 60 * 7)
  );
  ok(
    tafFit(x, 'RKTN 290331Z 309/11G24 9999', 10) === 'RKTN 290331Z 309/11G24 9999',
    'the ATIS line is never shortened'
  );
}
// the loadout in short: the low altitude camera is "Camera", not "Low" (1.4.0-beta.37)
ok(
  shortW('1x Low Altitude Camera') === '1x Camera' && shortW('2x AIM-9M') === '2x AIM-9M',
  'the short loadout: Camera'
);
console.log(bad ? `run-bms4382.mjs: ${bad} of ${n} FAILED` : `run-bms4382.mjs: OK - ${n} checks`);
if (bad) process.exit(1);
