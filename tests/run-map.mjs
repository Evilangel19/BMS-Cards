// Map page data: coordinate conversion, airbases, flight routes.
import fs from 'node:fs';
import { objState } from '../app/js/parsers/cam.js';
import { CAM } from '../app/js/core/cam-core.js';
import { has, skip } from './fixture.mjs';
const EK = has('evilkorea/EvilKorea.cam') || skip('evilkorea/EvilKorea.cam', 'the EvilKorea checks');
import {
  frontLine,
  toLL,
  fmtLL,
  mapAirbases,
  flightRoute,
  mapUnits,
  flightState,
  flightNow,
  flightTrail,
  isActivity,
  legs,
  bullseye,
  allyOf,
  spottedBy,
  airbaseSide,
  distToRoute,
  crossesRoute,
  theaterBounds,
} from '../app/js/core/mapdata.js';
import { warpFrame, affine, BMS_EXTENT } from '../app/js/core/mapwarp.js';
import { unitSymbol, glyphOf, placeIcon, BRIGADE } from '../app/js/core/mapsymbols.js';
import {
  dtcPoints,
  dtcValue,
  dtcKey,
  dtcEmpty,
  freeSlot,
  dtcLines,
  parseLL,
  FT_KM,
  lineOf,
} from '../app/js/core/mapdtc.js';
import { csOf, legKt, legKtOf, holdWps } from '../app/js/core/flight.js';
import { parseDtc } from '../app/js/parsers/dtc.js';
import { fromLL } from '../app/js/core/mapdata.js';
import { tmInv, tmFwd } from '../app/js/rules/geo.js';
import basemap from '../app/js/data/basemap.js';
let n = 0,
  bad = 0;
const ck = (name, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name);
  }
};
const near = (a, b, t) => Math.abs(a - b) < t;
const abs = mapAirbases(CAM.D);
const find = rx => abs.find(a => rx.test(a.name));
const osan = find(/Osan/),
  sunan = find(/Sunan/),
  seoul = find(/^Seoul$/);
ck('Osan lat/lon', osan && near(osan.ll[0], 37.09, 0.05) && near(osan.ll[1], 127.03, 0.05));
ck('Sunan lat/lon', sunan && near(sunan.ll[0], 39.22, 0.08) && near(sunan.ll[1], 125.67, 0.08));
ck('Seoul AB lat/lon', seoul && near(seoul.ll[0], 37.44, 0.08) && near(seoul.ll[1], 127.11, 0.08));
ck(
  'navaid kinds',
  abs.some(a => a.sub == 'vor') && abs.some(a => a.sub == 'vortac') && abs.every(a => a.kind != 'nav' || a.sub)
);
ck(
  'navaids and ships are told apart',
  abs.some(a => a.kind == 'nav' && /VOR|TACAN/.test(a.name)) &&
    abs.some(a => a.kind == 'ship') &&
    find(/^Osan$/).kind == 'ab'
);
ck(
  'theater center is the projection origin',
  near(toLL(512, 512)[0], 38.5, 0.001) && near(toLL(512, 512)[1], 127.5, 0.001)
);
ck(
  'all airbases inside the theater bounds',
  abs.length > 30 &&
    abs
      .filter(a => a.kind != 'ship')
      .every(
        a =>
          a.ll[0] > theaterBounds()[0][0] &&
          a.ll[0] < theaterBounds()[1][0] &&
          a.ll[1] > theaterBounds()[0][1] &&
          a.ll[1] < theaterBounds()[1][1]
      )
);
ck(
  'coordinate format',
  fmtLL(37.0833, 127.0167) === "N 37° 04.998'  E 127° 01.002'" || fmtLL(37.0833, 127.0167).startsWith('N 37° 04.99')
);
ck('south/west signs', fmtLL(-5.5, -10.25).startsWith('S 05° 30.000') && fmtLL(-5.5, -10.25).includes('W 010° 15.000'));
ck('offline base map has land and borders', basemap.land.length > 50 && basemap.borders.length >= 1);
ck(
  'offline base map has rivers and lakes of the region',
  basemap.rivers.length > 50 &&
    basemap.lakes.length > 10 &&
    basemap.rivers.some(r => r.some(p => near(p[0], 126.9, 0.6) && near(p[1], 37.5, 0.6)))
);
ck(
  'base map covers the Korean peninsula',
  basemap.land.some(r => r.some(p => near(p[0], 127, 1) && near(p[1], 37, 1)))
);
for (const f of ['beartrap/PSI_BEAR_TRAP_26.cam', 'psikorea/PSIKorea.cam', 'evilkorea/EvilKorea.cam'].filter(has)) {
  const C = CAM.openCam(new Uint8Array(fs.readFileSync(new URL('./fixtures/' + f, import.meta.url))), CAM.D, f);
  const fl = C.units.filter(u => u.kind == 'flight' && u.wps.length);
  const routes = fl.map(x => flightRoute(C, x));
  ck(
    f + ' every flight has a route',
    routes.every((r, i) => r.length === fl[i].wps.length && r[0].n === 1)
  );
  ck(
    f + ' waypoints are in the theater region',
    routes.every(r => r.every(p => p.ll[0] > 25 && p.ll[0] < 50 && p.ll[1] > 115 && p.ll[1] < 140))
  );
}
if (EK) {
  const C = CAM.openCam(
    new Uint8Array(fs.readFileSync(new URL('./fixtures/evilkorea/EvilKorea.cam', import.meta.url))),
    CAM.D,
    'x'
  );
  const U = mapUnits(C, C.playerTeam),
    sam = U.filter(u => u.sam);
  ck(
    'ground and naval units listed',
    U.length === C.units.filter(u => u.kind == 'gnd' || u.kind == 'sea').length && U.length > 300
  );
  ck(
    'friendly units are never "enemy"',
    U.filter(u => u.ally).every(u => allyOf(C, u.owner, C.playerTeam)) && U.filter(u => u.ally).length > 50
  );
  ck(
    'enemy units spotted by an allied team only',
    U.filter(u => !u.ally && u.spot0).every(u =>
      (u.subs || [u.u]).every(x =>
        spottedBy(
          x,
          [0, 1, 2, 3, 4, 5, 6, 7].filter(t => allyOf(C, t, C.playerTeam))
        )
      )
    )
  );
  ck('some enemies are spotted, some are not', U.some(u => !u.ally && u.spotted) && U.some(u => !u.ally && !u.spotted));
  ck(
    'SAM units have a name and a range',
    sam.length > 20 && sam.every(u => u.name && u.rng > 0 && ['Air Defense', 'SHORAD'].includes(u.cat))
  );
  ck(
    'SA-2 ring is 30 km',
    sam.some(u => /SA-2/.test(u.name) && u.rng === 30)
  );
  {
    // FCR: the class names the slot of the radar vehicle, the roster (2 bits per slot) the count of vehicles left
    const saved = {};
    const cls = [...new Set(sam.map(m => m.u.c.i))];
    cls.forEach(c => {
      saved[c] = CAM.D.un[c];
      CAM.D.un[c] = [...CAM.D.un[c].slice(0, 3), 3];
    });
    const u0 = sam[0].u,
      r0 = u0.roster;
    u0.roster = (r0 | (1 << 6)) >>> 0;
    const withFcr = mapUnits(C, C.playerTeam).find(m => m.u === u0);
    u0.roster = (r0 & ~(3 << 6)) >>> 0;
    const lost = mapUnits(C, C.playerTeam).find(m => m.u === u0);
    ck(
      'a SAM with a radar vehicle left has an FCR, one without it is marked noFcr',
      withFcr.noFcr === false && lost.noFcr === true
    );
    ck(
      'a class without a radar slot (-1) is never marked',
      (() => {
        cls.forEach(c => {
          CAM.D.un[c] = [...CAM.D.un[c].slice(0, 3), -1];
        });
        return mapUnits(C, C.playerTeam).every(m => !m.noFcr);
      })()
    );
    {
      // TELAR: the classes with the radar in every launcher vehicle (slot 0) count the vehicles of slot 0; the others give -1
      cls.forEach(c => {
        CAM.D.un[c] = [...saved[c].slice(0, 3), 0];
      });
      u0.roster = ((r0 & ~3) | 2) >>> 0;
      const two = mapUnits(C, C.playerTeam).find(m => m.u === u0);
      u0.roster = (r0 & ~3) >>> 0;
      const none = mapUnits(C, C.playerTeam).find(m => m.u === u0);
      cls.forEach(c => {
        CAM.D.un[c] = [...saved[c].slice(0, 3), 3];
      });
      const sep = mapUnits(C, C.playerTeam).find(m => m.u === u0);
      ck(
        'TELAR count: 2 left, none left (also noFcr), and -1 for a class with a separate radar',
        two.telar === 2 && none.telar === 0 && none.noFcr === true && sep.telar === -1
      );
    }
    u0.roster = r0;
    cls.forEach(c => {
      CAM.D.un[c] = saved[c];
    });
  }
  ck(
    'unit positions in the theater region',
    U.every(u => u.ll[0] > 25 && u.ll[0] < 50 && u.ll[1] > 115 && u.ll[1] < 140)
  );
  const fl = C.units.filter(u => u.kind == 'flight' && u.wps.length > 2);
  ck('campaign time is read (day 4, 11:00:53)', C.now === 298853532 && Math.floor(C.now / 86400000) + 1 === 4);
  const air = fl.map(f => flightNow(C, f)).filter(Boolean);
  ck(
    'some flights are airborne at the campaign time',
    air.length > 2 && air.every(a => a.gsKt >= 0 && a.gsKt < 2500 && a.altFt >= 0 && a.altFt < 80000)
  );
  ck(
    'flights outside their timed route are not shown',
    fl.every(f => {
      const m = f.wps.filter(w => w.arr > 0);
      return !m.length || (!flightState(f, m[0].arr - 1) && !flightState(f, m[m.length - 1].arr + 1));
    })
  );
  const f0 = fl.find(f => flightState(f, (f.wps[0].arr + f.wps[1].arr) / 2));
  ck(
    'flight position lies between its waypoints',
    (() => {
      const m = f0.wps.filter(w => w.arr > 0),
        t = (m[0].arr + m[1].arr) / 2,
        p = flightState(f0, t).ll,
        A = toLL(m[0].x, m[0].y),
        B = toLL(m[1].x, m[1].y);
      return (
        p[0] >= Math.min(A[0], B[0]) - 1e-6 &&
        p[0] <= Math.max(A[0], B[0]) + 1e-6 &&
        p[1] >= Math.min(A[1], B[1]) - 1e-6 &&
        p[1] <= Math.max(A[1], B[1]) + 1e-6
      );
    })()
  );
  // 1.5.0-beta.34: the flights are where BMS saved them, not where the plan puts them
  ck(
    'flights in the air: the place of the .cam',
    fl.every(f => {
      const s = flightNow(C, f);
      return !s || (s.x === f.x && s.y === f.y);
    })
  );
  ck(
    'flights still at their base are not in the air',
    fl.filter(f => f.curwp == 1).every(f => !flightNow(C, f))
  );
  const r = flightRoute(C, fl[3]),
    L = legs(r);
  ck(
    'legs: none for the first steerpoint, distance in nm for the others',
    L[0] === null &&
      L.slice(1).every(l => l.nm >= 0 && l.hdg >= 0 && l.hdg < 360) &&
      Math.abs(L[1].nm - Math.hypot(r[1].x - r[0].x, r[1].y - r[0].y) / 1.852) < 1e-9
  );
  ck(
    'activity steerpoints are triangles, navigation ones circles',
    [17, 12, 14, 16, 19, 4, 21, 26].every(isActivity) && [0, 1, 2, 3, 7, 8].every(a => !isActivity(a))
  );
  ck(
    'bullseye is read and inside the theater',
    (() => {
      const b = bullseye(C);
      return b && b[0] > 33 && b[0] < 43 && b[1] > 123 && b[1] < 133;
    })()
  );
}
for (const f of ['beartrap/PSI_BEAR_TRAP_26.cam', 'psikorea/PSIKorea.cam', 'evilkorea/EvilKorea.cam'].filter(has)) {
  const C = CAM.openCam(new Uint8Array(fs.readFileSync(new URL('./fixtures/' + f, import.meta.url))), CAM.D, f);
  ck(
    f + ' every unit category has a NATO sign',
    mapUnits(C, C.playerTeam).every(u => glyphOf((u.real || u).cat) !== 'unk')
  );
}
{
  const a = unitSymbol('Air Defense', 'friend'),
    b = unitSymbol('Armored', 'hostile'),
    c = unitSymbol('HQ', 'neutral');
  ck(
    'NATO symbols: friendly rectangle, hostile diamond, neutral square, a staff for a headquarters',
    a.html.includes('M2 2H26V18H2Z') &&
      b.html.includes('<path d="M14 2L26 14') &&
      c.html.includes('M4 2H24V22H4Z') &&
      c.html.includes('class="ec"') &&
      a.w === 28 &&
      b.h === 28
  );
  ck(
    'NATO symbols: every type that a pilot must tell apart has its own sign, in each frame',
    ['friend', 'hostile', 'neutral'].every(s => {
      const L =
        'Infantry,Mech,Armored,Cavalry,Airborne,Air Assault,Marine,Spec Ops,Towed Gun,SP Guns,Rocket,Missile,Air Defense,SHORAD,AAA,Base Defense,Engineer,Supply,HQ,CSG,ARG,SAG,MV,Sub'
          .split(',')
          .map(t => unitSymbol(t, s).html);
      return new Set(L).size == L.length;
    })
  );
  ck(
    'NATO symbols: X on a brigade only; a ship of an unknown type is an anchor; SS Missile is known',
    unitSymbol('Tank', 'hostile', { brigade: true }).html.includes(BRIGADE) &&
      !b.html.includes(BRIGADE) &&
      glyphOf('Nothing', true) == 'mv' &&
      glyphOf('Nothing') == 'unk' &&
      glyphOf('SS Missile') == 'missile'
  );
  ck(
    'NATO symbols are valid svg strings',
    [a, b, c].every(x => x.html.startsWith('<svg') && x.html.endsWith('</svg>'))
  );
}
ck(
  'airbase and navaid icons',
  !placeIcon('ab').html.includes('<circle') &&
    placeIcon('ab').html.includes('class="th"') &&
    ['vor', 'vordme', 'dme', 'vortac', 'tacan', 'ndb'].every(k => placeIcon('nav', k).html.startsWith('<svg')) &&
    placeIcon('nav', 'vor').html.includes('<path') &&
    placeIcon('nav', 'ndb').html.includes('dt') &&
    placeIcon('nav', 'vortac').html !== placeIcon('nav', 'vor').html
);
ck('no flight -> empty route', flightRoute({}, null).length === 0);
// picture re-projection geometry
{
  const F = warpFrame(BMS_EXTENT, 3840, 3840, 4096),
    c = toLL(512, 512);
  ck('warp: frame covers the whole theater square', F.bounds[0][0] < 35 && F.bounds[1][0] > 42 && F.outH > 3000);
  const [px] = F.dst(
    (3840 * (512 - BMS_EXTENT.x0)) / (BMS_EXTENT.x1 - BMS_EXTENT.x0),
    (3840 * (BMS_EXTENT.y1 - 512)) / (BMS_EXTENT.y1 - BMS_EXTENT.y0)
  );
  const lonFrac = (c[1] - F.bounds[0][1]) / (F.bounds[1][1] - F.bounds[0][1]);
  ck('warp: theater center lands at its longitude', near(px / F.outW, lonFrac, 0.002));
  const [ax, ay] = F.dst(0, 0),
    [bx, by] = F.dst(3840, 3840);
  ck('warp: north-west corner is top-left, south-east bottom-right', ax < bx && ay < by);
  const m = affine(
    [
      [0, 0],
      [10, 0],
      [0, 10],
    ],
    [
      [5, 7],
      [25, 7],
      [5, 27],
    ]
  );
  ck('warp: affine maps the corners', m[0] === 2 && m[3] === 2 && m[4] === 5 && m[5] === 7 && m[1] === 0 && m[2] === 0);
}
const rt = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
];
ck(
  'distance to route: on the line, beside a leg, beyond the end',
  near(distToRoute(rt, 50, 0), 0, 1e-9) &&
    near(distToRoute(rt, 50, 30), 30, 1e-9) &&
    near(distToRoute(rt, 130, 140), 50, 1e-9) &&
    distToRoute([], 1, 1) === Infinity
);
ck(
  'SAM crossing: range circle touching a leg',
  crossesRoute(rt, 50, 40, 41) &&
    !crossesRoute(rt, 50, 40, 39) &&
    crossesRoute(rt, 100, 150, 50) &&
    !crossesRoute(rt, 300, 300, 50)
);
// ---- DTC steerpoints
{
  const rt = tmFwd(...tmInv(123456, -234567));
  ck('forward projection inverts tmInv (< 1 mm)', near(rt[0], 123456, 1e-3) && near(rt[1], -234567, 1e-3));
  const g = fromLL(...toLL(469.6, 354.6));
  ck('fromLL inverts toLL', near(g[0], 469.6, 1e-6) && near(g[1], 354.6, 1e-6));
  // a DTC made here (no BMS file): STPT 96-98 precision targets (96 on Yangyang, 190 ft), PPT 0-12 (0 a waypoint, 8 an SA-10 ring of 50 nm),
  // LINE1 slots 0-4, LINE2 6-10, LINE3 12-17 (full), LINE4 18-20
  const row = (x, y, a) => (y * FT_KM).toFixed(6) + ', ' + (x * FT_KM).toFixed(6) + ', ' + (-a).toFixed(6),
    yy = fromLL(38.06, 128.66),
    rows = ['[STPT]'];
  for (let i = 0; i < 19; i++)
    rows.push(
      'target_' +
        (80 + i) +
        '=' +
        (i < 15 || i > 17
          ? '0.000000, 0.000000, 0.000000, -1, Not set'
          : row(i == 15 ? yy[0] : 500 + i, i == 15 ? yy[1] : 400, i == 15 ? 190 : 100) +
            ', -1, ' +
            (i == 15 ? 'Yangyang AB' : 'Target ' + i))
    );
  for (let i = 0; i < 15; i++)
    rows.push(
      'ppt_' +
        i +
        '=' +
        (i > 12
          ? '0.000000, 0.000000, 0.000000, 0.000000,'
          : row(450 + i, 450, 0) +
            ', ' +
            (i == 0 ? '0.100000' : (i == 8 ? 50 : 10) * 6076.12) +
            ', ' +
            (i == 0 ? 'WPT' : i == 8 ? '10' : '6'))
    );
  const LINE_USED = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  for (let i = 0; i < 24; i++)
    rows.push('lineSTPT_' + i + '=' + (LINE_USED.includes(i) ? row(420 + i, 380, 0) : '0.000000, 0.000000, 0.000000'));
  const ini = rows.join('\r\n') + '\r\n',
    lines = parseDtc(ini),
    P = dtcPoints(lines);
  ck(
    'DTC points read: 19 precision slots, 15 PPT rows, 24 line rows (4 lines of 6)',
    P.prec.length == 19 &&
      P.ppt.length == 15 &&
      P.line.length == 24 &&
      lineOf(0) == 1 &&
      lineOf(5) == 1 &&
      lineOf(6) == 2 &&
      lineOf(23) == 4
  );
  const used = a => a.filter(p => !p.empty);
  ck(
    'used rows: 3 precision targets (STPT 96-98), 13 PPT, 19 line points in 4 lines of 5, 5, 6 and 3',
    used(P.prec).length == 3 &&
      used(P.prec)[0].stpt == 96 &&
      used(P.ppt).length == 13 &&
      used(P.line).length == 19 &&
      dtcLines(P)
        .map(r => r.line + ':' + r.pts.length)
        .join() == '1:5,2:5,3:6,4:3'
  );
  const y = used(P.prec)[0];
  ck(
    'precision target position is the airfield (Yangyang, N 38° E 128°)',
    near(toLL(y.x, y.y)[0], 38.06, 0.1) &&
      near(toLL(y.x, y.y)[1], 128.66, 0.1) &&
      y.altFt == 190 &&
      /Yangyang/.test(y.name)
  );
  const ppt = used(P.ppt);
  ck(
    'PPT: name and range ring (SA-10 "10" = 50 nm), waypoints without range',
    ppt[8].name == '10' && near(ppt[8].rngNm, 50, 0.05) && ppt[0].rngNm == 0
  );
  const v = dtcValue('prec', lines.find(l => l.k == 'target_95').v, {
    x: 400,
    y: 300,
    altFt: 120,
    name: 'Bridge, east',
  });
  ck(
    'precision value written in the ini format (6 decimals, keeps the type field, no comma in the name)',
    v == `${(300 * FT_KM).toFixed(6)}, ${(400 * FT_KM).toFixed(6)}, -120.000000, -1, Bridge  east`
  );
  const p2 = dtcPoints(parseDtc('[STPT]\r\ntarget_80=' + v + '\r\n'));
  ck(
    'written value reads back',
    near(p2.prec[0].x, 400, 1e-3) &&
      near(p2.prec[0].y, 300, 1e-3) &&
      p2.prec[0].altFt == 120 &&
      p2.prec[0].name == 'Bridge  east'
  );
  ck(
    'PPT range written in feet, 0 means the 0.1 marker; line value has 3 fields',
    dtcValue('ppt', dtcEmpty('ppt'), { x: 1, y: 2, name: 'SA6', rngNm: 12 }).split(', ')[3] ==
      (12 * 6076.12).toFixed(6) &&
      dtcValue('ppt', dtcEmpty('ppt'), { x: 1, y: 2 }).split(', ')[3] == '0.100000' &&
      dtcValue('line', dtcEmpty('line'), { x: 1, y: 2 }).split(', ').length == 3
  );
  ck(
    'empty values and keys',
    dtcKey('prec', 0) == 'target_80' &&
      dtcKey('prec', 18) == 'target_98' &&
      dtcKey('ppt', 3) == 'ppt_3' &&
      dtcKey('line', 24) == 'lineSTPT_24' &&
      dtcEmpty('prec').endsWith('Not set')
  );
  ck(
    'free slots: last empty precision (STPT 99, filled downwards), PPT 13 (STPT 69), LINE1 slot 5, LINE3 full, LINE4 slot 21, LINE2 slot 11',
    freeSlot(P, 'prec') == 18 &&
      freeSlot(P, 'ppt') == 13 &&
      freeSlot(P, 'line', 1) == 5 &&
      freeSlot(P, 'line', 3) == -1 &&
      freeSlot(P, 'line', 4) == 21 &&
      freeSlot(P, 'line', 2) == 11
  );
  ck(
    'place names read: DM and decimal',
    near(parseLL("N 37° 05.130'  E 127° 01.000'")[0], 37.0855, 1e-6) &&
      near(parseLL("N 37° 05.130'  E 127° 01.000'")[1], 127.01667, 1e-4) &&
      near(parseLL('37.5, 127.25')[1], 127.25, 1e-9) &&
      near(parseLL('S 1 30.0 W 2 0')[0], -1.5, 1e-9) &&
      parseLL('nonsense') === null
  );
  ck('no [STPT] section: no points', dtcPoints(parseDtc('[EWS]\r\na=1\r\n')) === null);
}
{
  {
    const D = {
      ob: [
        [7, 'Chioggia', 1, 1, 10],
        [8, 'Aviano', 2, 2, 3],
      ],
      ab: { 7: [], 8: [] },
      navOcd: [10],
    };
    const m = mapAirbases(D);
    ck(
      'objective of a beacon class (OCD name) is a navaid even without VOR in its name',
      m[0].kind == 'nav' && m[1].kind == 'ab'
    );
  }
  const subs = new Set(mapAirbases(CAM.D).map(a => a.sub));
  ck('navaid sub types incl. TACAN (own icon, not VORTAC)', subs.has('tacan') && subs.has('vortac') && subs.has('vor'));
  ck(
    'NDB icon: dotted rings; TACAN icon: three-lobed outline',
    placeIcon('nav', 'ndb').html.includes('class="dr"') &&
      placeIcon('nav', 'tacan').html.includes('M1.5 8.6') &&
      placeIcon('ab', '', '#3ddc84').html.includes('--c:#3ddc84')
  );
  if (EK) {
    const C0 = CAM.openCam(
      new Uint8Array(fs.readFileSync(new URL('./fixtures/evilkorea/EvilKorea.cam', import.meta.url))),
      CAM.D,
      'x.cam'
    );
    {
      const sv = new URL('./fixtures/saves/Save1.cam', import.meta.url);
      if (fs.existsSync(sv)) CAM.initialOwners(C0, new Uint8Array(fs.readFileSync(sv)));
    } // EvilKorea starts from Save1: the changes of the campaign are keyed by another id and need that file
    const sides = new Set(
      mapAirbases(CAM.D)
        .filter(a => a.kind == 'ab')
        .map(a => airbaseSide(C0, a.id, C0.playerTeam))
    );
    {
      const st = [...C0.objFeat.values()].map(f => objState(f));
      ck(
        'objective states from the feature statuses: intact, damaged and destroyed all occur',
        C0.objFeat.size > 100 &&
          [0, 1, 2].every(v => st.includes(v)) &&
          objState(new Uint8Array([0, 3, 3])) == 1 &&
          objState(new Uint8Array([3, 3])) == 2 &&
          objState(new Uint8Array([0, 6])) == 0 &&
          objState(undefined) == 0
      );
    }
    ck(
      'airbase owners from the scenario file under the changes: own, allied and enemy bases occur, all known',
      C0.objOwn.size > 5900 &&
        !sides.has('unknown') /* 5999 with the EvilKorea of 1.0, 5998 with the copy of 2026-09-20 (BMS 4.38.2) */ &&
        sides.has('enemy') &&
        sides.size >= 3
    );
  }
}
{
  const C = CAM.openCam(
    new Uint8Array(fs.readFileSync(new URL('./fixtures/beartrap/PSI_BEAR_TRAP_26.cam', import.meta.url))),
    CAM.D,
    'x'
  );
  const U = mapUnits(C, C.playerTeam ?? 1).filter(m => m.spotted),
    F = frontLine(U, 6);
  ck(
    'front line: 6 distinct friendly units',
    F && F.length === 6 && new Set(F.map(p => p.m)).size === 6 && F.every(p => p.m.ally)
  );
  const fds = U.filter(m => m.u.kind == 'gnd' && m.ally)
    .map(m =>
      Math.min(
        ...U.filter(e => e.u.kind == 'gnd' && !e.ally && e.owner != 0).map(e =>
          Math.hypot(e.u.x - m.u.x, e.u.y - m.u.y)
        )
      )
    )
    .sort((a, b) => a - b);
  ck(
    'front line: the units are among the ones closest to the enemy',
    F && F.every(p => p.m.fd <= fds[Math.floor(fds.length * 0.5)])
  );
  ck('front line: ordered along the front', F && F.every((p, i) => i == 0 || p.m.t >= F[i - 1].m.t));
  ck(
    'front line: nothing without enemy units',
    frontLine(
      U.filter(m => m.ally),
      6
    ) === null
  );
}
// 1.5.0-beta.34: flights at the time of the save (flightNow) and the speed of a leg (legKt)
{
  const w = (x, y, z, arr, dep, act) => ({ x, y, z, arr, dep: dep || arr, act }),
    wps = [
      w(500, 500, 0, 0 + 1000, 0, 1),
      w(500, 600, 2000, 600e3, 900e3, 8),
      w(600, 600, 2000, 1300e3, 0, 0),
      w(500, 500, 0, 2e6, 0, 7),
    ],
    T = { isTe: false, now: 1200e3 },
    fl = (curwp, x, y, z) => ({ wps, curwp, x, y, z }),
    dNm = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) * 0.539957,
    late = flightNow(T, fl(3, 510, 600, -19000));
  ck('late flight: its place, altitude and course', late.x == 510 && late.altFt == 19000 && near(late.hdg, 90, 0.1));
  ck('late flight: the speed of the leg counts the hold', near(late.gsKt, 486, 1));
  const back = flightTrail(T, fl(3, 510, 600, -19000), late).map(ll => fromLL(ll[0], ll[1]));
  ck(
    'trail: 10 points, 90 s of flight, bends at the steerpoint',
    back.length == 10 && near(back[1][0], 507.5, 0.1) && near(back[9][0], 500, 0.1) && near(back[9][1], 587.5, 0.3)
  );
  const off = flightNow(T, fl(4, 700, 700, -9000));
  ck('flight that goes home early: heading to the base', near(off.hdg, 225, 0.1));
  const bo = flightTrail(T, fl(4, 700, 700, -9000), off).map(ll => fromLL(ll[0], ll[1]));
  ck(
    'trail of a flight off its leg: straight back',
    bo.length == 10 && bo[9][0] > 700 && near(bo[9][0], bo[9][1], 0.2)
  );
  ck('at the base, late: not in the air', flightNow(T, fl(1, 500, 500, -120)) === null);
  ck('landed: not in the air', flightNow(T, fl(4, 501, 500, -20)) === null);
  ck('a TE has not run: the plan', flightNow({ ...T, isTe: true }, fl(1, 500, 500, 0)).x > 500);
  ck('no saved altitude (old file): the plan', flightNow(T, { wps, curwp: 1, x: 500, y: 500 }).x > 500);
  const opn = f =>
      has(f) && CAM.openCam(new Uint8Array(fs.readFileSync(new URL('./fixtures/' + f, import.meta.url))), CAM.D, f),
    find = (C, cs) => C.units.find(u => u.kind == 'flight' && csOf(C, u) == cs),
    PK = opn('psikorea/PSIKorea.cam');
  if (PK) {
    const l3 = find(PK, 'Lancer 3'),
      j5 = find(PK, 'Jump 5');
    ck('PSIKorea, Lancer 3: on STPT 3', dNm(flightNow(PK, l3), l3.wps[2]) < 1);
    ck('PSIKorea, Jump 5: about 11 NM from STPT 8', near(dNm(flightNow(PK, j5), j5.wps[7]), 11, 1));
  }
  // 1.5.0-beta.106 (user): the speed on the map = what is left to the steerpoint in the time left (BMS gives about 490 kt for Lightning 2 at 00:37)
  {
    const D = { sp: { 7: [420, 551] } },
      go = (x, now, arr, extra) =>
        flightNow(
          { isTe: false, now, D },
          {
            c: { i: 7 },
            curwp: 2,
            x,
            y: 500,
            z: -12000,
            wps: [w(400, 500, 0, 1000, 0, 1), w(600, 500, 1200, arr)],
            ...extra,
          }
        ).gsKt;
    ck('map: the distance left in the time left', near(go(507.4, 600e3, 1000e3), 450, 1));
    ck('map: late, or too little time: not over the maximum', go(507.4, 600e3, 700e3) == 551);
    ck('map: late at its steerpoint, a slow plan: the cruise', go(500, 9000e3, 8000e3) == 420);
    ck('map: a wait in the plan is not a speed (33 kt)', go(507.4, 600e3, 6000e3) == 420);
  }
  // 1.5.0-beta.107 (user, checked on the pictures of BMS): the name of an enemy unit only when it is identified (the high byte of the field), is a fixed SAM, or
  // is the one the plan of the flight names; a unit only spotted is UNKNOWN, with no range
  {
    const g = (c, cls, spA, x = 50, kind = 'gnd') => ({
        kind,
        c: { i: cls, t: 1 },
        id: { n: c, c: 1 },
        owner: 4,
        x,
        y: 100,
        nameId: c,
        roster: -1,
        spA,
      }),
      st = Array.from({ length: 8 }, (_, a) => Array.from({ length: 8 }, (_, b) => (a == b ? 1 : 5))),
      C = {
        D: {
          ac: { 7: 'SA-2 (S-75)', 8: 'SA-10 (S-300P)', 9: 'T-90', 10: 'Osa II CLS' },
          un: {
            7: ['Air Defense', 40, 20, 1, 60, 100],
            8: ['Air Defense', 90, 20, 1, 60, 100],
            9: ['Tank', 0, 0, -1, 0, 0],
            10: ['MV', 0, 9, -1, 0, 0],
          },
          gu: {},
          fx: { 7: 1 },
        },
        stance: st,
        units: [g(1, 7, 0), g(2, 8, 2), g(3, 8, 0x202), g(4, 9, 2), g(5, 9, 0), g(6, 10, 2, 60, 'sea'), g(7, 9, 0x400)],
      },
      of = (U, n) => U.find(m => m.u.id.n == n),
      U = mapUnits(C, 1);
    ck(
      'fixed SAM never spotted: known, with its ring',
      of(U, 1).spotted && of(U, 1).sam && of(U, 1).name == 'SA-2 (S-75)'
    );
    ck(
      'mobile SAM only spotted: UNKNOWN, no ring',
      of(U, 2).spotted && of(U, 2).unk && !of(U, 2).sam && of(U, 2).rng === 0
    );
    ck(
      'UNKNOWN: no name, no kind',
      [2, 4, 5, 6].every(n => of(U, n).bn == 'UNKNOWN' && of(U, n).name == 'UNKNOWN' && of(U, n).cat == 'UNKNOWN')
    );
    ck('identified: its name and its ring', of(U, 3).sam && of(U, 3).rng == 90 && !of(U, 3).unk);
    ck('not spotted stays not spotted', !of(U, 5).spotted && !of(U, 7).spotted);
    const V = mapUnits(C, 1, { wps: [{ tid: { n: 2, c: 1 } }] });
    ck(
      'the unit that the plan of the flight names keeps its name',
      of(V, 2).name == 'SA-10 (S-300P)' && of(V, 2).order && of(V, 4).unk
    );
    // 1.5.0-beta.115 (user, checked in BMS: in a TE the mobile SAMs and the aircraft show only when our side is near them)
    ck(
      'a TE: the rule of a campaign',
      of(mapUnits({ ...C, isTe: true }, 1), 4).name == 'UNKNOWN' &&
        JSON.stringify(mapUnits({ ...C, isTe: true }, 1).map(m => [m.bn, m.spotted, m.unk])) ==
          JSON.stringify(mapUnits(C, 1).map(m => [m.bn, m.spotted, m.unk]))
    );
    ck('the symbol of an unknown unit and ship: ?', glyphOf('UNKNOWN') == 'unk' && glyphOf('UNKNOWN', true) == 'unk');
  }
  // 1.5.0-beta.106 (user): a brigade of the enemy is known by its battalions that our side spotted, where one of them is
  {
    const g = (c, t, owner, x, spA, parent) => ({
        kind: 'gnd',
        c: { i: 9, t },
        id: { n: c, c: 1 },
        parent: parent ? { n: parent, c: 1 } : null,
        owner,
        x,
        y: 100,
        nameId: c,
        roster: 3,
        spA,
      }),
      st = Array.from({ length: 8 }, (_, a) => Array.from({ length: 8 }, (_, b) => (a == b ? 1 : 5))),
      C = {
        D: { ac: {}, un: {}, gu: {} },
        stance: st,
        units: [g(1, 2, 4, 50, 0), g(2, 1, 4, 50, 0, 1), g(3, 1, 4, 60, 2, 1), g(4, 2, 4, 70, 0), g(5, 1, 4, 70, 0, 4)],
      },
      U = mapUnits(C, 1),
      b = U.find(m => m.u.id.n == 1);
    ck('enemy brigade: known by its spotted battalion, at its place', b.spotted && b.u.x == 60 && b.subs.length == 1);
    ck('enemy brigade: no battalion spotted, not known', !U.find(m => m.u.id.n == 4).spotted);
  }
  // 1.5.0-beta.105 (user): the save puts the arrival at a hold a few seconds after the steerpoint before it: 2 430 kt on the datacard and on the map
  {
    const D = { sp: { 7: [420, 551] } },
      hold = (arr, act = 8) => ({
        c: { i: 7 },
        curwp: 3,
        x: 510,
        y: 500,
        z: -12000,
        wps: [w(450, 500, 0, 1000, 0, 1), w(500, 500, 1100, 600e3), w(512, 500, 1200, arr, 960e3, act)],
      });
    ck('hold: a speed over the maximum of the aircraft = its cruise', legKtOf({ D }, hold(609e3), 2) == 420);
    ck('hold: an arrival before the steerpoint before it = the cruise', legKtOf({ D }, hold(540e3), 2) == 420);
    ck('hold: a speed that the aircraft can fly stays', legKtOf({ D }, hold(650e3), 2) == 465);
    ck('not a hold: the speed of the plan', legKtOf({ D }, hold(630e3, 0), 2) == 780);
    ck('no table of the speeds: the speed of the plan', legKtOf({ D: {} }, hold(609e3), 2) == 2590);
    // the fuel plan: the time of that leg at the cruise, taken from the time of the hold (the push does not move)
    const hp = holdWps({ D }, hold(609e3)),
      ok = hold(650e3);
    ck(
      'fuel: the arrival at the hold at the cruise speed',
      near((hp[2].arr - 600e3) / 1000, 55.5, 0.2) && hp[2].dep == 960e3
    );
    ck('fuel: a plan that can be flown stays the same object', holdWps({ D }, ok) === ok.wps);
    ck('map: the flight that goes to its hold', flightNow({ ...T, D }, hold(609e3)).gsKt == 420);
    const BT = opn('beartrap/PSI_BEAR_TRAP_26.cam');
    if (BT && CAM.D.sp) {
      const l2 = find(BT, 'Lightning 2');
      ck('Bear Trap, Lightning 2: 420 kt to the hold', / 420$/.test(CAM.fillCard(BT, l2).fp2_4));
    }
  }
  const EI = opn('eviliron/EvilIron.cam');
  if (EI) {
    const l2 = find(EI, 'Lancer 2');
    ck('EvilIron, Lancer 2: 480 kt to STPT 4 (it holds at STPT 3)', legKt(l2.wps[2], l2.wps[3]) == 480);
    ck(
      'the speed of each leg is the one of the Datacard',
      CAM.listFlights(EI)
        .slice(0, 60)
        .every(({ f }) => {
          const F = CAM.fillCard(EI, f);
          return f.wps.slice(0, 23).every((p, i) => {
            const c = /\/ (\d+)$/.exec(F['fp' + i + '_4'] || '');
            return !i || !c || p.act == 7 || (f.wps[i - 1].act == 7 && i > 1) || +c[1] == legKtOf(EI, f, i);
          });
        })
    );
  }
}
console.log(`map: ${n - bad}/${n} checks passed`);
process.exit(bad ? 1 : 0);
