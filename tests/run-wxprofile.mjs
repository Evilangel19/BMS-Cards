// Weather > Vertical profile (core/wxprofile.js) and the Sun and the Moon (rules/ephemerides.js skyAt), 1.4.0-beta.80.
// The real part uses the user's EvilIron and its hourly maps (tests/fixtures/eviliron/WeatherMapsUpdates, gitignored); skipped without them.
import fs from 'node:fs';
import { setBase, skyAt } from '../app/js/rules/ephemerides.js';
import {
  profileData,
  profileSvg,
  profileAt,
  profileText,
  profileTerrain,
  profileWinds,
  windAt,
  skyDay,
  phaseName,
} from '../app/js/core/wxprofile.js';
import { has, skip } from './fixture.mjs';

let bad = 0;
const ok = (n, c) => {
  console.log((c ? 'OK   ' : 'FAIL ') + n);
  if (!c) bad++;
};
const H = 3600e3,
  hm = t => new Date(t).toISOString().slice(11, 16),
  OSAN = [469.61, 354.64];
// ---- the Sun and the Moon (published times: USNO / timeanddate for Seoul, 2026-12-09: sunrise 07:37 KST = 22:37Z, sunset 17:14 KST = 08:14Z;
// new moon 2026-12-09 ~01Z, full moon 2026-12-24 ~01Z)
setBase(null);
ok('no date of Day 1: no Sun and no Moon', skyAt(...OSAN, 0) === null);
setBase('2026-12-09');
const sky = (x, y, ms) => skyAt(x, y, ms);
const noon = skyAt(...OSAN, 3.3 * H),
  night = skyAt(...OSAN, 15 * H);
ok(
  'noon in Korea (03:20Z, December): the Sun about 29° high in the south ' +
    noon.sun.alt.toFixed(1) +
    ' ' +
    noon.sun.az.toFixed(0),
  Math.abs(noon.sun.alt - 29) < 2 && Math.abs(noon.sun.az - 180) < 10
);
ok('midnight: the Sun under the horizon ' + night.sun.alt.toFixed(1), night.sun.alt < -50);
ok(
  '9 December 2026: new moon ' + noon.ill.toFixed(1) + '%',
  noon.ill < 3 && phaseName(noon.ill, noon.wax) == 'new moon'
);
const full = skyAt(...OSAN, 15 * 24 * H);
ok(
  '24 December 2026: full moon ' + full.ill.toFixed(1) + '%',
  full.ill > 97 && phaseName(full.ill, full.wax) == 'full moon'
);
const q1 = skyAt(...OSAN, 8 * 24 * H);
ok(
  '17 December: waxing, near the first quarter ' + q1.ill.toFixed(0) + '% ' + phaseName(q1.ill, q1.wax),
  q1.wax && q1.ill > 35 && q1.ill < 70
);
const day = skyDay(sky, ...OSAN, 2 * H);
const near = (t, h, m) => t != null && Math.abs(((t / 60000) % 1440) - (h * 60 + m)) <= 6;
ok(
  'sunrise 22:37Z and sunset 08:14Z within 6 min (' + hm(day.Sunrise) + ', ' + hm(day.Sunset) + ')',
  near(day.Sunrise, 22, 37) && near(day.Sunset, 8, 14)
);
const civ = (day.Sunrise - day['Civil dawn']) / 60000,
  civ2 = (day['Civil dusk'] - day.Sunset) / 60000;
ok(
  'civil twilight: about half an hour before the sunrise and after the sunset (' +
    civ.toFixed(0) +
    ', ' +
    civ2.toFixed(0) +
    ' min)',
  civ > 24 && civ < 34 && civ2 > 24 && civ2 < 34
);
ok(
  'moonrise and moonset found ' + hm(day.Moonrise || 0) + ' ' + hm(day.Moonset || 0),
  day.Moonrise != null && day.Moonset != null
);
// ---- the profile on a made-up map: one cell type per half of the theater, winds that grow with altitude
const cell = x => ({
    cond: x < 500 ? 3 : 1,
    cu: x < 500 ? 2000 : 8000,
    dens: x < 500 ? 13 : 4,
    tcu: 0,
    shower: x < 500 ? 1 : 0,
    fogEnd: x < 500 ? 8 : 60,
    fogZ: 2000,
    t: 12,
    p: 1013,
  }),
  W = {
    hdr: { contrail: [30000, 28000, 26000, 24000] },
    at: (x, y) => cell(x),
    profile: () =>
      [0, 3000, 6000, 9000, 12000, 18000, 24000, 30000, 40000, 50000].map((alt, lv) => ({
        lv,
        alt,
        hdg: 270 + lv * 4,
        spd: 10 + lv * 2.5,
      })),
  };
// a flight west to east at sunrise (22:00Z to 23:00Z), 20 000 ft
const fl = {
  wps: [
    { x: 300, y: 350, z: 0, act: 1, arr: 22 * H, dep: 22 * H },
    { x: 420, y: 350, z: 2000, act: 4, arr: 22.4 * H },
    { x: 700, y: 350, z: 2000, act: 17, arr: 22.8 * H },
    { x: 760, y: 350, z: 0, act: 7, arr: 23 * H },
    { x: 100, y: 100, z: 0, act: 7, arr: 0 },
  ],
};
const D = profileData(fl, () => W, sky);
ok(
  'the route stops at the landing; its length in NM ' + D.total.toFixed(1),
  Math.abs(D.total - 460 / 1.852) < 0.5 && D.WP.length == 4
);
ok('one sample every 2 NM or so (' + D.S.length + ')', D.S.length > 110 && D.S.length < 140);
const mid = D.S.find(s => s.d > 100);
ok('the altitude in feet (z is in tens of feet) ' + mid.alt, mid.alt == 20000);
ok('the weather of the place: Inclement with rain west, Fair east', D.S[2].cond == 3 && D.S[D.S.length - 2].cond == 1);
ok(
  'the time of each point between the steerpoints',
  D.S.every((s, i) => !i || s.t >= D.S[i - 1].t)
);
ok(
  'only the civil dawn (no sunrise) while flying: ' + D.ev.map(e => e.kind + ' ' + hm(e.t)).join(', '),
  D.ev.some(e => e.kind == 'Civil dawn' && near(e.t, 22, 8)) && !D.ev.some(e => /Sunrise|Sunset/.test(e.kind))
);
const svg = profileSvg(D);
ok(
  'the drawing: sky, flight line, clouds, rain, CB, visibility band, contrails, the civil dawn',
  /class="wxpsky"/.test(svg) &&
    /class="wxpfl"/.test(svg) &&
    /url\(#wxpcg\)/.test(svg) &&
    /url\(#wxprn\)/.test(svg) &&
    />CB</.test(svg) &&
    /url\(#wxpvis\)/.test(svg) &&
    /#b39ddb/.test(svg) &&
    /Civil dawn \d\d:\d\dZ/.test(svg)
);
ok(
  'the route coloured by the weather: red over Inclement, green over Fair',
  /class="wxpfl"[^>]*stroke="#e5484d"/.test(svg) && /class="wxpfl"[^>]*stroke="#4cc38a"/.test(svg)
);
ok(
  'a triangle on the target (Strike), a dot on the refuelling, no condition strip',
  (svg.match(/class="wxptgt"/g) || []).length == 1 &&
    (svg.match(/class="wxpaar"/g) || []).length == 1 &&
    !/height="6" fill="#/.test(svg)
);
ok('the target triangle is red', /class="wxptgt"[^>]*fill="#e5484d"/.test(svg));
ok(
  'one wind barb at the height of each steerpoint in the air (' + (svg.match(/class="wxpwb"/g) || []).length + ')',
  (svg.match(/class="wxpwb"/g) || []).length == D.WP.length - 2
);
const wv = windAt(
    {
      wind: [
        [0, 0],
        [90, 10],
        [270, 10],
      ],
    },
    4500
  ),
  wm = windAt(D.S[5], 4500);
ok(
  'the wind between two layers on the vector: 090/10 and 270/10 half way = calm (' +
    wv[1].toFixed(2) +
    '); 4 500 ft between 3 000 and 6 000 ft (' +
    wm.map(v => v.toFixed(1)).join('/') +
    ')',
  wv[1] < 0.01 && Math.abs(wm[0] - 276) < 0.5 && Math.abs(wm[1] - 13.75) < 0.1
);
const pw = profileAt(D, 500);
ok(
  'under the pointer: the barbs of all the layers up to the top',
  (profileWinds(D, pw).match(/<path/g) || []).length >= 4
);
ok(
  'the sunrise during the flight: the Sun on the horizon line (' +
    D.rs.map(e => e.body + (e.up ? ' up' : ' down')).join(', ') +
    ')',
  D.rs.some(e => e.body == 'sun' && e.up) && /class="wxprs"/.test(svg)
);
{
  const Wc = { ...W, at: () => ({ ...cell(0), t: -1, fogEnd: 3, cu: 3000 }) },
    Dc = profileData(fl, () => Wc, sky),
    sc = profileSvg(Dc);
  ok(
    'under 0 °C: snow, no rain; visibility under 5 km: the red IMC band and "(IMC)" in the readout',
    /class="wxpsn"/.test(sc) &&
      !/url\(#wxprn\)"/.test(sc) &&
      /url\(#wxpimc\)/.test(sc) &&
      /\(IMC\)/.test(profileText(Dc.S[3], q => q))
  );
  ok('over 0 °C (12 °C, base 2 000 ft): rain, no snow', /url\(#wxprn\)/.test(svg) && !/class="wxpsn"/.test(svg));
}
ok('the Sun line only by day', /class="wxpsl"/.test(svg) && D.S.some(q => q.sun.alt > 0));
const p = profileAt(D, 600);
ok('the pointer finds a point of the route', p && p.s && p.y > 0 && p.sunY != null);
ok('outside the plot: nothing', profileAt(D, 2) === null);
const asked = [];
const tok = await profileTerrain(
  D,
  async pts => (asked.push(pts.length), pts.map(q => 1000 + (q.e / 3280.84 > 500 ? 3000 : 0)))
);
ok(
  'the terrain: one height every 0.5 NM, the highest of four points (' +
    asked[0] +
    ' points, ' +
    D.ter.length +
    ' heights)',
  tok && asked[0] > (4 * D.total) / 0.5 - 8 && D.ter.length > D.total / 0.5 - 2 && D.ter.some(t => t[1] == 4000)
);
ok(
  'the terrain drawn under the route and in the readout',
  /class="wxpter"/.test(profileSvg(D)) && /terrain \d/.test(profileText(D.S[D.S.length - 3], q => q))
);
ok('no terrain (the browser): nothing drawn', !(await profileTerrain({ ...D, ter: null }, async () => null)));
const txt = profileText(p.s, s => s);
ok(
  'the readout: place and time, weather, wind, temperature, Sun and Moon',
  /NM · \d\d:\d\dZ/.test(txt) && /Wind/.test(txt) && /°C/.test(txt) && /Sun -?\d+° /.test(txt) && /Moon/.test(txt)
);
setBase(null);
ok(
  'no date: the profile has no Sun nor Moon and draws no sky line',
  (() => {
    const D2 = profileData(fl, () => W, sky);
    return D2.S[0].sun === null && !/#ffb347" stroke-width="2.2"/.test(profileSvg(D2));
  })()
);
// ---- the real campaign: the hourly maps of EvilIron, the flight Hammer 5
const F = 'eviliron/EvilIron.cam',
  U = 'eviliron/WeatherMapsUpdates/10100.fmap';
if (!has(F) || !has(U)) skip(has(F) ? U : F, 'the profile on EvilIron');
else {
  const { CAM } = await import('../app/js/core/cam-core.js');
  const { parseFmap } = await import('../app/js/parsers/fmap.js');
  CAM.setBase('2026-12-09');
  const C = CAM.openCam(
      new Uint8Array(fs.readFileSync(new URL('./fixtures/' + F, import.meta.url))),
      CAM.D,
      'EvilIron.cam'
    ),
    M = {};
  for (const h of [0, 1, 2, 3])
    M[h] = parseFmap(
      new Uint8Array(fs.readFileSync(new URL(`./fixtures/eviliron/WeatherMapsUpdates/10${h}00.fmap`, import.meta.url)))
    );
  const at = t => M[Math.min(3, Math.floor(t / H))],
    f = CAM.listFlights(C).find(x => /^Hammer 5 /.test(x.label)).f,
    P = profileData(f, at, sky);
  ok(
    'Hammer 5: the whole route, ' + Math.round(P.total) + ' NM, ' + P.S.length + ' points',
    P.total > 550 && P.total < 650
  );
  const s = P.S.find(q => q.t > 1.5 * H),
    c = M[1].at(s.x, s.y, 0);
  ok(
    'a point at 01:3x takes the map of 01:00 (cloud base ' + Math.round(s.cu) + ' ft)',
    Math.abs(s.cu - c.cu) < 1 && s.cond == Math.min(3, c.cond)
  );
  ok('Hammer 5 flies at 24 000 ft (not 2 400)', Math.max(...P.S.map(q => q.alt)) >= 20000);
}
console.log(bad ? bad + ' FAILED' : 'ALL OK');
process.exit(bad ? 1 : 0);
