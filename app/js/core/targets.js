// Weapon targets (wpntarget_n of the DTC): objectives of the campaign and their features (buildings), read from the BMS install.
// Objective centre: CampObjData.XML (PositionX = north ft, PositionY = east ft). Features of an objective: ObjectiveRelatedData/OCD_nnnnn/FED_nnnnn.XML,
// each with an offset from the centre (OffsetY = north ft, OffsetX = east ft, checked against a file saved by WDP to 0.5 ft); its name is
// FeatureCtIdx -> CT EntityIdx -> Falcon4_FCD.xml Name. The ini line is "north, east, -elevation, -1, <objective name> <feature name>".
export const OBJ_TYPES = {
  0: 'SAM site',
  1: 'Airbase',
  2: 'AirStrip',
  3: 'ArmyBase',
  4: 'Beach',
  5: 'Border',
  6: 'Bridge',
  7: 'Chemical',
  8: 'City',
  9: 'Com Control',
  10: 'Depot',
  11: 'Factory',
  12: 'Fort',
  13: 'Fortification',
  14: 'Scenery',
  15: 'Intersection',
  16: 'Nav Beacon',
  17: 'Nuclear',
  18: 'Pass',
  19: 'Port',
  20: 'Power Plant',
  21: 'Radar',
  22: 'Radio Tower',
  23: 'Rail Terminal',
  24: 'Railroad',
  25: 'Refinery',
  26: 'Road',
  27: 'Sea',
  28: 'Town',
  29: 'Village',
  30: 'Harts',
  31: 'SAM / AAA site',
};
const tag = (b, k) => {
  const q = b.match(new RegExp('<' + k + '>([^<]*)<'));
  return q ? q[1] : '';
};
const decode = s =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
export const pad5 = n => String(n).padStart(5, '0');
export const fedPath = n => `ObjectiveRelatedData/OCD_${pad5(n)}/FED_${pad5(n)}.XML`;
export const phdPath = n => `ObjectiveRelatedData/OCD_${pad5(n)}/PHD_${pad5(n)}.XML`;
export const pdxPath = n => `ObjectiveRelatedData/OCD_${pad5(n)}/PDX_${pad5(n)}.XML`;
export const ocdPath = n => `ObjectiveRelatedData/OCD_${pad5(n)}/OCD_${pad5(n)}.XML`;
// CampObjData.XML -> [{id, name, ocd, n, e, h}] ; h: the heading of the objective, its features turn with it (one bridge model has hundreds of headings)
export const parseObjectives = xml =>
  [...xml.matchAll(/<CampObj CampId="(\d+)">([\s\S]*?)<\/CampObj>/g)].map(m => ({
    id: +m[1],
    name: decode(tag(m[2], 'CampName')).trim(),
    ocd: +tag(m[2], 'OcdIndex'),
    n: +tag(m[2], 'PositionX'),
    e: +tag(m[2], 'PositionY'),
    h: +tag(m[2], 'Heading') || 0,
  }));
// OCD_nnnnn.XML -> class table number of the objective
export const parseOcdCt = xml => {
  const v = tag(xml, 'CtIdx');
  return v === '' ? -1 : +v;
};
// Falcon4_FCD.xml -> {number: name}
export function parseFcdNames(xml) {
  const o = {};
  for (const m of xml.matchAll(/<FCD Num="(\d+)">([\s\S]*?)<\/FCD>/g)) o[m[1]] = decode(tag(m[2], 'Name')).trim();
  return o;
}
// Falcon4_FCD.xml -> {number: {hp, dam: {1: penetration %, 2: high explosive %, 3: heave %}}}: what a hit does to a feature (A-G > Strike, core/rwyatk.js)
export function parseFcdHits(xml) {
  const o = {};
  for (const m of xml.matchAll(/<FCD Num="(\d+)">([\s\S]*?)<\/FCD>/g))
    o[m[1]] = {
      hp: +tag(m[2], 'HitPoints') || 0,
      dam: {
        1: +tag(m[2], 'Dam_Penetration') || 0,
        2: +tag(m[2], 'Dam_HighExplosive') || 0,
        3: +tag(m[2], 'Dam_Heave') || 0,
      },
    };
  return o;
}
// Falcon4_FCD.xml -> {number: [RadarIdx, Det_LowAir km]}: the radar of a feature (fixed radar stations, control towers ...)
export function parseFcdRadar(xml) {
  const o = {};
  for (const m of xml.matchAll(/<FCD Num="(\d+)">([\s\S]*?)<\/FCD>/g))
    o[m[1]] = [+tag(m[2], 'RadarIdx') || 0, +tag(m[2], 'Det_LowAir') || 0, +tag(m[2], 'Det_Air') || 0];
  return o;
}
// the radar features of an objective: [{k (index in the feature list), n, e (ft), det (km)}] for features that have a radar and a detection range of at least minKm
// the place of a feature: its offset turned clockwise by the heading of the objective. Checked on the service gear of the airbases, an objective of its own
// with a heading of 351-359: turned, it stands 72 ft from the parking points (median of 1,499), not turned 229 ft, turned the other way 334 ft (2026-12-22)
export const featPlace = (obj, f) => {
  const a = ((obj.h || 0) * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return { n: obj.n + f.dn * c - f.de * s, e: obj.e + f.de * c + f.dn * s };
};
export const radarFeatures = (obj, fed, ct, fcdR, minKm = 30) =>
  fed
    .map((f, k) => {
      const r = fcdR[(ct[f.ct] || [])[4]] || [0, 0];
      return { k, ...featPlace(obj, f), det: r[1], detAir: r[2] || r[1], radar: r[0] };
    })
    .filter(f => f.radar > 0 && Math.max(f.det, f.detAir) >= minKm);
// FED_nnnnn.XML -> [{i, ct, value, dn, de}] with dn / de = offset north / east in ft from the objective centre
export const parseFed = xml =>
  [...xml.matchAll(/<FED Num="(\d+)">([\s\S]*?)<\/FED>/g)].map(m => ({
    i: +m[1],
    ct: +tag(m[2], 'FeatureCtIdx'),
    value: +tag(m[2], 'Value'),
    dn: +tag(m[2], 'OffsetY'),
    de: +tag(m[2], 'OffsetX'),
    h: +tag(m[2], 'Heading') || 0,
  }));
// the features of an objective with their name and position; `ct` is the table of parseCt (entityIdx at [4]), `fcd` the one of parseFcdNames,
// `hits` (optional) the one of parseFcdHits: then each feature has its hit points and damage too
export const featuresOf = (obj, fed, ct, fcd, hits = null) =>
  fed.map(f => ({
    i: f.i,
    name: fcd[(ct[f.ct] || [])[4]] || '#' + f.ct,
    ...(hits && hits[(ct[f.ct] || [])[4]] ? hits[(ct[f.ct] || [])[4]] : {}),
    value: f.value,
    ...featPlace(obj, f),
    h: ((f.h || 0) + (obj.h || 0)) % 360,
  }));
// ini value of a target; empty slot when `t` is null
export const targetLine = (t, old) => {
  if (!t) return '0.000000, 0.000000, 0.000000, -1, Not set';
  const f = (old || '').split(',').map(x => x.trim());
  return `${t.n.toFixed(6)}, ${t.e.toFixed(6)}, ${(-t.elv).toFixed(6)}, ${f[3] !== undefined && f[3] !== '' && f[4] !== 'Not set' ? f[3] : '-1'}, ${t.name}`;
};
// a line of the ini -> {n, e, elv, name} or null when the slot is empty
export function readTarget(v) {
  const p = String(v)
    .split(',')
    .map(x => x.trim());
  if (p.length < 5) return null;
  if (p[4] === 'Not set' && +p[0] === 0 && +p[1] === 0) return null;
  return { n: +p[0], e: +p[1], elv: Math.round(-p[2]), name: p.slice(4).join(', ') };
}

// The trees of an objective: ObjectiveRelatedData/OCD_nnnnn/OTD_nnnnn_L0000k.TPB (text, 157 files in BMS 4.38.2): proto_trees {pos_x pos_y pos_z}, offsets in
// ft from the centre, pos_x NORTH and pos_y east as in CampObjData (a value of 0 is not written). Checked on the 26,931 trees: read so, 297 stand within
// 50 ft of a building or a taxiway and 5,687 within 150 ft; the other way round 783 and 3,677
export const otdPath = (n, k) => `ObjectiveRelatedData/OCD_${pad5(n)}/OTD_${pad5(n)}_L${pad5(k)}.TPB`;
export const parseTrees = txt =>
  [...String(txt).matchAll(/proto_trees\s*\{([^}]*)\}/g)].map(m => {
    const v = k => +(m[1].match(new RegExp(k + ':\\s*(-?[\\d.eE+-]+)')) || [0, 0])[1] || 0;
    return { dn: v('pos_x'), de: v('pos_y') };
  });

// The number painted on a runway end with the heading d (true). rw: the ends of the airbase from its ATC file [['09', 85, ...]]: the nearest one within 12
// degrees (Osan: 084 is runway 09); with no ATC file, from the magnetic heading
export function runwayNumber(d, rw, mag) {
  const off = a => Math.abs(((a - d + 540) % 360) - 180),
    q = (rw || []).filter(z => off(z[1]) < 12).sort((a, b) => off(a[1]) - off(b[1]))[0];
  return q ? parseInt(q[0], 10) : Math.round(mag / 10) % 36 || 36;
}

// The runways and taxiways of an airbase from its point files (PHD / PDX: offsets in ft, OffsetX east, OffsetY north, from the centre of the objective):
// the four corners of each runway (header and points of Type 8, as bmsdata/runways.js), the numbers of its ends (the landing headers, Type 1: Data = heading)
// and the taxi network: under each landing header a tree of points (Type 2 take-off, 15 line-up, 3 taxi), one after another; RootIdx (counted from the
// first point of the header) starts a branch; a parking point (Type 11 small, 12 large) hangs from the taxi point before it. The same edges come under
// each runway end: drawn once. Type 4 are SAM places, not taxiways.
// -> {rwy: [{c: [[n, e] x4], ends: [{n, dir}]}], taxi: [[[n, e], ...]], park: [{p: [n, e], a: [n, e] (its taxi point), big}]} in ft on the ground
export function parseAirfield(phdXml, pdxXml, obj) {
  const tg = (b, k) => {
      const q = b.match(new RegExp('<' + k + '>([^<]*)<'));
      return q ? q[1].trim() : '';
    },
    pts = [...String(pdxXml).matchAll(/<PD Num="(\d+)">([\s\S]*?)<\/PD>/g)].map(m => ({
      n: obj.n + +tg(m[2], 'OffsetY'),
      e: obj.e + +tg(m[2], 'OffsetX'),
      t: +tg(m[2], 'Type'),
      root: tg(m[2], 'RootIdx'),
    })),
    H = [...String(phdXml).matchAll(/<PHD Num="(\d+)">([\s\S]*?)<\/PHD>/g)].map(m => ({
      t: +tg(m[2], 'Type'),
      rw: +tg(m[2], 'RunwayNumber'),
      dir: +tg(m[2], 'Data'),
      first: +tg(m[2], 'FirstPtIdx'),
      count: +tg(m[2], 'PointCount'),
    })),
    rwy = [],
    taxi = [],
    park = new Map(),
    seen = new Set(),
    key = p => Math.round(p[0]) + ',' + Math.round(p[1]);
  for (const h of H) {
    const P = pts.slice(h.first, h.first + h.count);
    if (h.t === 8) {
      const c = P.filter(p => p.t === 8);
      if (c.length !== 4) continue;
      // the corners in order around the centre
      const cn = c.reduce((a, p) => a + p.n, 0) / 4,
        ce = c.reduce((a, p) => a + p.e, 0) / 4;
      c.sort((a, b) => Math.atan2(a.n - cn, a.e - ce) - Math.atan2(b.n - cn, b.e - ce));
      const ends = H.filter(x => x.t === 1 && x.rw === h.rw).map(x => ({
        n: Math.round(x.dir / 10 + 0.01) % 36 || 36,
        dir: x.dir,
      }));
      rwy.push({ c: c.map(p => [p.n, p.e]), ends: ends.filter((x, i) => ends.findIndex(y => y.n === x.n) === i) });
      continue;
    }
    let run = [];
    const flush = () => {
      if (run.length >= 2) taxi.push(run);
      run = [];
    };
    for (const p of P) {
      const at = [p.n, p.e];
      if (p.root !== '' && P[+p.root]) {
        flush();
        run = [[P[+p.root].n, P[+p.root].e]];
      }
      const q = run[run.length - 1];
      if (p.t === 11 || p.t === 12) {
        if (q && !park.has(key(at))) park.set(key(at), { p: at, a: q, big: p.t === 12 });
        continue;
      }
      if (p.t !== 2 && p.t !== 3 && p.t !== 15) {
        flush();
        continue;
      }
      if (q) {
        const k = [key(q), key(at)].sort().join('|');
        if (Math.hypot(q[0] - p.n, q[1] - p.e) > 2500 || seen.has(k)) {
          flush();
          run = [];
        } else seen.add(k);
      }
      run.push(at);
    }
    flush();
  }
  return { rwy, taxi, park: [...park.values()] };
}
