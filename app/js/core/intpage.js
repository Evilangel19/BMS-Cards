// @ts-check
// A-G > Interdiction: the AI, BAI and SCAR flights (core/interdiction.js). The page as TASMO (core/tasmopage.js), its layout as the preview of beta.86:
// on the left the intel, the kill box, the search pattern and the DTC; the map in the middle; on the right the key values, the targets, the search
// plan, the threats near the box, the checks and the target brief. The kill box is a block of GARS keypads centred on the first search and destroy
// steerpoint. Intel Spotted: the area where a unit our side saw can be at the TOT, a dashed line from where it was seen (its symbol is on the map
// already). Intel Estimated: the units the command expects inside the box at the TOT, seen or not (unknown: yellow, dashed). The cards: Smart
// Interdiction and the classic card with the map; Zoom Grid | Pattern for the page and the cards. Display > Interdiction on the Map page.
// deps: {esc, toast, confirm, ctx() -> X, toLL, attach, detach, snap, kbAdd, cyclePlan, planMode, fuel(key) -> Promise<{extra lb, rate lb/min, kt} | null>, wxBase() -> Promise<ft | null>, dtcLines(F, name), dtcSame(F), autoPpt(), autoFront(),
//   roeSet(block), addPpt, ppts, pagePpt, gunElev(points km) -> Promise<ft[] | null>}
// X: {ok, why, mis, me {key, name, n, ac, tag}, kind 'AI' | 'BAI' | 'SCAR', sd [{n, x, y, arr}], entry {x, y}, now (ms), tot (ms),
//   units [{id, name, cat, gk, x, y, wps, spotted, spot (the time last spotted)}], friends [{x, y}], threats [{x, y, rng, kind, name}], flot [{x, y}] | null, ag [text], lrc (kt) | null}
import { kBlock } from './alt.js';
import { kcas, spdHtml, mslHtml } from './airspeed.js';
import { gunElev } from './gunelev.js';
import D0 from '../data/index.js';
import { toLL as kmLL, fromLL as kmXY } from './mapdata.js';
import { toMag } from './magvar.js';
import {
  KM_NM,
  patLines,
  unitAt,
  estimate,
  ellipse,
  killBox,
  autoBox,
  keypadOf,
  boxAlts,
  autoPattern,
  pattern,
  patternMin,
  split,
  dtcLines,
  checks as intChecks,
  roeLines,
  inPoly,
  toLine,
  bearing,
  kft,
  PNAME,
  PATTERNS,
  KB_FRIEND_KM,
  CROSS_KM,
  hash2,
  clipArea,
  clipPath,
} from './interdiction.js';
import { pptAct, pptCls, pptLook } from './pageppt.js';
import { mapKeep } from './mapkeep.js';
import { SC_W, SC_H } from './smartcard.js';
import { drawSmartAar } from './smartaar.js';
import { drawSmartCombined } from './smartcombo.js';
import { wxAtTarget } from './smartwx.js';
import { drawAACard, aaBox, AAC_W, AAC_H } from './aacard.js';
import { busyRun } from './busy.js';
import { drawLeaflet, toPx, toInk, snapMap, addCards, allOf, hm, h3 } from './aakit.js';
import { lightMap } from './mapink.js';

const COL = {
  box: '#4f8cff',
  grid: '#7aa7ff',
  kp: '#9db8e8',
  gridL: '#1d4ed8', // the grid on a light map (1.5.0-beta.32): dark blue, no edge
  kpL: '#33527f',
  flot: '#3ddc84',
  sam: '#e5484d',
  aaa: '#f0b040',
  pat: '#a3e635', // the search pattern: lime (the lead element); the second element magenta (user, beta.87)
  pat2: '#e879f9',
  est: '#e5e7eb', // the areas: a unit not seen white, a unit seen cyan (not the red of the SAMs or the orange of the AAA; user, beta.90)
  spot: '#22d3ee',
};
const KINDS = [
  ['combo', 'Smart mission'], // beta.94 (user): the combined card, as SEAD, DEAD, DCA, OCA, QRA
  ['smart', 'Smart Interdiction'],
  ['map', 'With the map'],
];
const PFL = ['Map filters', 'No filters', 'Plan', 'Plan + PPT'];
// the sliders a pattern uses (the others are dimmed): creeping line spacing and leg; sector the leg (its radius x 2); square spacing and size; parallel
// the spacing (the lanes cross the box)
const USES = { creep: ['sp', 'leg'], sector: ['leg'], square: ['sp', 'leg'], parallel: ['sp'], pew: ['sp'] };
const fmt = v => (v == null || !isFinite(v) ? '--' : Math.round(v).toLocaleString('en-US').replace(/,/g, ' '));
const ll = (x, y) => kmLL(x, y),
  xy = (la, lo) => kmXY(la, lo);
const mag = (a, b) => toMag(bearing(a, b), (a.x + b.x) / 2, (a.y + b.y) / 2);
// the PPT of the page: ENT the entry point (the start of the pattern), ECH the echo point (the hold), EGF the enemy ground force (the datum). Types of
// the Ppt.ini of BMS.
const PP = {
  ent: { code: 'ENT', re: /entry/i },
  ech: { code: 'ECH', re: /echo/i },
  egf: { code: 'EGF', re: /enemy ground/i },
};
const PPK = ['ent', 'ech', 'egf'];
// the name of a unit, short (user, beta.89): "22nd Spec Ops Battalion" -> "22nd Spec Ops"
const short = n =>
  String(n || '')
    .replace(/\s*\bBattalion\b/gi, '')
    .replace(/\bBrigade\b/gi, 'Bde')
    .replace(/\bRegiment\b/gi, 'Rgt')
    .replace(/\bDivision\b/gi, 'Div')
    .replace(/\s+/g, ' ')
    .trim();
// a logistic or support unit (AI: the priority of the interdiction, with the units that move toward the front)
const LOGI = /supply|logist|transport|truck|engineer|hq|headquarter|command|ammo|fuel|bridg|repair/i;
// BAI: a datum this near the friendly troops is a red check (fratricide). Estimated: JP 3-09.3 risk-estimate distances of the bombs are under 1 km;
// 1 NM leaves room for the error of the estimate
const FRIEND_NM = 1;
// a unit not seen (Estimated): its area at least 5 km round its place (estimated: the command knows its sector, not its place; about a keypad)
const EST_KM = 5;
// 1.4.0-beta.96 (user): the areas 30 % larger; a LOST unit (spotted before, not now) for 6 h at most, its area growing from 2.5 km by 0.05 km a minute
// since it was lost (3 km/h: estimate); the order of the intel in the lists
const AREA_K = 1.3,
  LOST_MAX = 360,
  LOST_KMMIN = 0.05,
  ST_RANK = { seen: 0, lost: 1, est: 2 };
// the search patterns, one line each (the ⓘ of the Search card)
const PTIP =
  'The page chooses the pattern for the intel first; press another to change it. Creeping: legs across the route of a moving column, from one end of its area to the other. Sector: three legs through the datum; for a stationary unit seen a short time ago. Square: legs that grow around the datum; for an old estimate in a small area. Parallel N-S and E-W: lanes across the whole kill box, north-south or east-west; with no intel. The arrow on the map shows the start and the first heading.';

export function createIntPage(deps) {
  const { esc } = deps,
    root = document.createElement('div');
  root.id = 'wpint';
  let st = { f: {} },
    X = null,
    S = null, // the choices of the flight
    U = [], // the units shown: [{...unit, e (estimate), d}]
    OU = [], // the units out of the box at the TOT (SEEN, LOST; beta.96)
    T = null, // the unit of the datum
    DT = null, // the datum {p, a, b, hdg, moving, km, now}
    K = null, // the kill box
    A = null, // the default altitudes
    PAT = null, // the pattern
    SPL = null, // the split
    FU = {}, // the fuel of each flight: {extra, rate, kt} | null
    roeKey = '', // the flight whose block of the ROE this page wrote
    WXB = undefined,
    M = null,
    pend = null,
    failed = false,
    fit = true,
    fitKey = '',
    shown = false,
    SZ = ['q', 'r', 'c'], // the sizes of the box with units
    BN = []; // the units in each size of box (for the tests)
  try {
    const o = JSON.parse(sessionStorage.getItem('int2') || 'null'); // int2: the sizes and the sliders in NM (beta.88)
    if (o && typeof o == 'object' && o.f) st = { ...st, ...o };
  } catch (e) {
    /* none */
  }
  const GE = gunElev(() => deps.gunElev);
  const save = () => {
    try {
      sessionStorage.setItem('int2', JSON.stringify(st));
    } catch (e) {
      /* none */
    }
  };

  // ---- the numbers
  function compute() {
    X = deps.ctx();
    if (X && X.ok) GE.apply(X.threats);
    U = [];
    OU = [];
    T = DT = K = A = PAT = SPL = null;
    SZ = ['q', 'r', 'c'];
    if (!X || !X.ok) return;
    const raw = st.f[X.me.key] || {};
    S = {
      src: raw.src == 'hide' ? 'hide' : 'all', // All, or Hide estimates (the units never spotted; beta.96: one view)
      unit: raw.unit || '',
      size: ['q', 'r', 'c'].includes(raw.size) ? raw.size : '',
      pat: PATTERNS.includes(raw.pat) ? raw.pat : '', // '' AUTO: the pattern for the intel, shown chosen
      sp: +raw.sp || 0,
      leg: +raw.leg || 0,
      kt: +raw.kt || 0,
      floor: +raw.floor || 0,
      ceil: +raw.ceil || 0,
      split: raw.split ? 1 : 0,
      zoom: raw.zoom == 'pat' ? 'pat' : 'grid',
      // the box moved on the map: [ox, oy, w, h] in quadrants, for the size it was moved at
      org: Array.isArray(raw.org) && raw.org.length == 4 && raw.orgOf == raw.size ? raw.org : null,
      hd: raw.hd == null || raw.hd === '' ? null : +raw.hd, // the first heading of the pattern (magnetic); null: AUTO
      ex: +raw.ex || 0, // minutes added to the S&D window of the ATO
      ppt: raw.ppt && typeof raw.ppt == 'object' ? raw.ppt : {},
    };
    const sd0 = X.sd[0],
      age = Math.max(0, (X.tot - X.now) / 60000);
    // the intel in one view (user, 1.4.0-beta.96). Where a unit is at the TOT: the estimate of the command from its route (the campaign file), from the
    // intel of the time: a unit spotted now (SEEN) from now, a unit spotted before and lost (LOST, under 6 h) from the time it was lost, a unit never
    // spotted (EST, hidden with "Hide estimates") from now with a larger area. The areas 30 % larger than the error of the estimate; the area of a LOST
    // or EST unit moved by a fixed random offset (up to half its size: the intel is never on the point; the same for every pilot, from the unit and
    // the time of the intel). Before: Spotted moved a unit straight on for the whole time to the TOT (84 km for the 502nd of Mako 7, at the end of its route)
    const ALL = X.units
      .map(u => {
        const lost = !u.spotted && u.spot > 0 && X.now - u.spot <= LOST_MAX * 60000,
          st = u.spotted ? 'seen' : lost ? 'lost' : 'est';
        if (st == 'est' && S.src == 'hide') return null;
        const t0 = st == 'lost' ? u.spot : X.now,
          e0 = estimate(u, t0, X.tot),
          gr = st == 'lost' ? CROSS_KM + (LOST_KMMIN * (X.tot - u.spot)) / 60000 : st == 'est' ? EST_KM : 0,
          a = Math.max(e0.a, gr) * AREA_K,
          b = Math.max(e0.b, gr) * AREA_K,
          [r1, r2] = hash2(u.id + '|' + t0),
          o1 = st == 'seen' ? 0 : (r1 * 2 - 1) * 0.5 * a,
          o2 = st == 'seen' ? 0 : (r2 * 2 - 1) * 0.5 * b,
          h = ((e0.axis || 0) * Math.PI) / 180,
          p = { x: e0.p.x + Math.sin(h) * o1 + Math.cos(h) * o2, y: e0.p.y + Math.cos(h) * o1 - Math.sin(h) * o2 },
          // the path of the estimate (from the intel to the TOT): where it crosses the edge of the box
          path = [];
        for (let k = 0; k <= 40; k++) {
          const t = t0 + ((X.tot - t0) * k) / 40,
            q = unitAt(u, t);
          path.push({ x: q.x, y: q.y, t });
        }
        const e = { ...e0, p, a, b, moving: unitAt(u, X.tot).moving, path };
        return { ...u, st, t0, spotted: st == 'seen', e, d: Math.hypot(e.p.x - sd0.x, e.p.y - sd0.y) };
      })
      .filter(Boolean);
    // the kill box: whole GARS quadrants around the search and destroy steerpoints. The sizes whose box has no unit while a bigger one has are left
    // out (user, beta.90). AUTO: the smallest box with units that holds the S&D steerpoints a quarter of a quadrant (3.75') or more from its edges;
    // else the box that centres them best
    const AB = autoBox(
      X.sd,
      ll,
      xy,
      ALL.map(u => u.e.p)
    );
    SZ = AB.SZ;
    BN = AB.B.map(b => [b.size, b.n]);
    if (!S.size || !SZ.includes(S.size)) {
      K = AB.K;
      S.size = K.size;
    } else K = S.org ? killBox(X.sd, S.size, ll, xy, S.org) : AB.B.find(b => b.size == S.size);
    // in the box at the TOT: the centre of the area in it (the area drawn only in the box). A unit in the box at the time of the intel that is out at
    // the TOT, or near the box: "Out of the box at the TOT" (SEEN and LOST only; not a datum). The edge: where the path of the estimate crosses it
    // (an arrow and the time, IN or OUT). A unit never seen that leaves the box: not shown (user, beta.96)
    const edge = u => {
      const P = u.e.path,
        k = P.findIndex((q, i) => i > 0 && inPoly(q, K.poly) != inPoly(P[i - 1], K.poly));
      return k > 0 ? { p: P[k], into: inPoly(P[k], K.poly), t: P[k].t, hdg: bearing(P[k - 1], P[k]) } : null;
    };
    const tag = u => ({
      ...u,
      fr: friendKm(u.e.p),
      front: toFront(u),
      logi: LOGI.test(u.cat + ' ' + u.name),
      cross: edge(u),
    });
    U = ALL.filter(u => inPoly(u.e.p, K.poly))
      .map(tag)
      .sort((a, b) => prio(a) - prio(b) || ST_RANK[a.st] - ST_RANK[b.st] || a.d - b.d);
    OU = ALL.filter(
      u =>
        u.st != 'est' &&
        !inPoly(u.e.p, K.poly) &&
        (inPoly(u.e.path[0], K.poly) || toLine(u.e.p, K.poly) < Math.max(u.e.a, u.e.b))
    ).map(tag);
    // the units at the same place (the battalions of a brigade on one objective): one datum, the others with it
    // (only units seen with units seen, units not seen with units not seen: a group is drawn as one or the other)
    const G = [];
    U.forEach(u => {
      const g = G.find(v => v.st == u.st && Math.hypot(v.e.p.x - u.e.p.x, v.e.p.y - u.e.p.y) < 1);
      if (g) g.with.push(u);
      else G.push({ ...u, with: [] });
    });
    U = G;
    // the datum: the group of the unit chosen (the list of the Intel card has every battalion)
    T = U.find(u => u.id == S.unit || u.with.some(w => w.id == S.unit)) || U[0] || null;
    DT = T ? T.e : null;
    A = boxAlts(X.threats, K.poly);
    if (!S.floor) S.floor = A.floor;
    if (!S.ceil || S.ceil <= S.floor) S.ceil = Math.max(S.floor + 2000, A.floor == S.floor ? A.ceil : S.floor + 10000);
    let kind =
      S.pat ||
      autoPattern({ datum: DT, age: T ? Math.max(0, (X.tot - T.t0) / 60000) : age, spotted: !!(T && T.spotted) });
    if (!DT && kind != 'parallel' && kind != 'pew') kind = 'parallel';
    // the sliders in NM (user, beta.88): spacing and leg at least 2 NM
    const dleg = DT ? (2 * (kind == 'creep' ? DT.b : Math.max(DT.a, DT.b)) + 2) / KM_NM : 5;
    // the defaults (user, 1.4.0-beta.96: larger): spacing 4 NM for the parallel lanes (about a keypad), 3 NM for creeping and square; the leg the
    // size of the area of the datum, at least 6 NM (estimated)
    if (!S.sp) S.sp = kind == 'parallel' || kind == 'pew' ? 4 : 3;
    if (!S.leg) S.leg = Math.max(6, Math.min(16, Math.round(dleg * 2) / 2));
    const lrc = X.lrc || (FU[X.me.key] && FU[X.me.key].kt); // the speed of the Fuel plan at the steerpoint (its LRC)
    if (!S.kt) S.kt = lrc ? Math.max(300, Math.min(480, Math.round(lrc / 10) * 10)) : 420;
    // the first heading chosen: parallel lanes north-south (0°, 180°) or east-west (90°, 270°) as the heading says
    const h0 = S.hd == null ? null : magTrue(S.hd);
    if (h0 != null && (kind == 'parallel' || kind == 'pew')) kind = Math.round(S.hd / 90) % 2 ? 'pew' : 'parallel';
    PAT = pattern({
      h0,
      kind,
      datum: DT,
      box: K.poly,
      sp: S.sp * KM_NM,
      leg: S.leg * KM_NM,
      entry: X.entry,
      route: X.route,
    });
    SPL = S.split && X.me.n >= 4 ? split(PAT, S.floor, S.ceil) : null;
  }
  const age = () => (X ? Math.max(0, (X.tot - X.now) / 60000) : 0);
  // a magnetic heading as true, at the first S&D steerpoint
  const magTrue = h => {
    const v = toMag(0, X.sd[0].x, X.sd[0].y);
    return (((h - v) % 360) + 360) % 360;
  };
  // the distance (km) of a point to the nearest friendly unit
  function friendKm(p) {
    return X.friends.length ? Math.min(...X.friends.map(f => Math.hypot(f.x - p.x, f.y - p.y))) : null;
  }
  // a unit that moves toward the FLOT (a reinforcement)
  function toFront(u) {
    return !!X.flot && u.e.km > 0.2 && toLine(u.e.p, X.flot) < toLine(u.e.now, X.flot) - 0.2;
  }
  // the priority of a unit for the mission (smaller first). AI: the units that move to the front, then the logistic units. BAI: the units nearest
  // the friendly troops. SCAR: the units that move, then the others
  function prio(u) {
    if (X.kind == 'AI') return (u.front ? 0 : 2) + (u.logi ? 0 : 1);
    if (X.kind == 'BAI') return u.fr == null ? 999 : u.fr;
    return u.e.moving ? 0 : 1;
  }
  const uName = u => short(u.name) + (u.with && u.with.length ? ' +' + u.with.length : '');
  const open = () => !X.friends.some(f => inPoly(f, K.poly) || toLine(f, K.poly) <= KB_FRIEND_KM);
  // the playtime: the time of the ATO between the first and the last S&D steerpoint, and the fuel over the rest of the plan at the search speed
  // (the burn of the Fuel plan x (search speed / speed of the plan)^2: estimated, drag at a constant altitude); the smaller of the two
  // the S&D window: from the arrival at the first S&D steerpoint to the departure from the last (user, beta.90)
  const vulMin = () => {
    const l = X.sd[X.sd.length - 1],
      t = ((l.dep > 0 ? l.dep : l.arr) - X.sd[0].arr) / 60000;
    return t > 0 ? t + S.ex : null;
  };
  const fuelMin = () => {
    const f = FU[X.me.key];
    if (!f || !(f.rate > 0)) return null;
    const r = f.kt ? (S.kt / f.kt) ** 2 : 1;
    return Math.max(0, f.extra) / (f.rate * r);
  };
  const playMin = () => {
    const a = vulMin(),
      b = fuelMin();
    return a == null ? b : b == null ? a : Math.min(a, b);
  };
  // what sets the playtime: 'vul' the S&D window, 'fuel' the fuel
  const playWhy = () => {
    const a = vulMin(),
      b = fuelMin();
    return a == null && b == null ? '' : a == null ? 'fuel' : b == null ? 'vul' : a <= b ? 'vul' : 'fuel';
  };
  // the end of the pattern: the TOT plus the pattern time
  const endT = () => X.tot + patMin() * 60000;
  const patMin = () => patternMin(PAT, S.kt);
  const srchKcas = () => kcas(S.kt, (S.floor + S.ceil) / 2); // the search speed as the pilot reads it, in the middle of the block
  // the threats whose ring reaches the box (the SAMs without a fire control radar are left out by the context)
  const near = () => X.threats.filter(t => inPoly(t, K.poly) || toLine(t, K.poly) <= t.rng);
  // one line a kind of threat: "SA-2 (S-75) ×3"
  const nearRows = () => {
    const m = new Map();
    near().forEach(t => {
      const r = m.get(t.name);
      if (r) r.n++;
      else m.set(t.name, { ...t, n: 1, d: toLine(t, K.poly) });
    });
    return [...m.values()].sort((a, b) => (a.kind == b.kind ? b.rng - a.rng : a.kind == 'sam' ? -1 : 1));
  };
  // the checks on the cards: without the reason of a short playtime when it is the S&D window (the page says it; user, beta.95)
  const cardChecks = () =>
    checks()
      .filter(c => c[1] === true)
      .map(c => [String(c[0]).replace(' (the S&D window of the ATO ends first)', ''), true]);
  function checks() {
    return intChecks({
      kind: X.kind,
      datum: DT,
      box: K.poly,
      open: open(),
      flot: X.flot,
      threats: X.threats,
      floor: S.floor,
      ceil: S.ceil,
      playMin: playMin(),
      playWhy: playWhy(),
      patMin: patMin(),
      base: WXB == null ? null : WXB,
      age: age(),
      sdKm: DT ? Math.hypot(DT.p.x - X.sd[0].x, DT.p.y - X.sd[0].y) : null,
      agWpn: X.ag.length > 0,
    }).concat(
      X.kind == 'BAI' && T && T.fr != null && T.fr / KM_NM < FRIEND_NM
        ? [['Friendly troops ' + (T.fr / KM_NM).toFixed(1) + ' NM from the datum: fratricide risk.', true]]
        : []
    );
  }
  const set = (k, v) => {
    const f = { ...(st.f[X.me.key] || {}), [k]: v };
    // a new intel source, unit, box or pattern: the sliders that follow them come back to their defaults
    if (k == 'src' || k == 'unit') f.leg = 0;
    if (k == 'src') f.unit = '';
    if (k == 'src' || k == 'unit') f.pat = ''; // new intel: the pattern for it again (AUTO)
    if (k == 'size') Object.assign(f, { floor: 0, ceil: 0 });
    if (k == 'pat') Object.assign(f, { leg: 0, sp: 0, hd: null }); // the defaults of the new pattern
    if (k == 'size') Object.assign(f, { org: null, orgOf: '' });
    if (k == 'src' || k == 'unit') f.hd = null;
    if (k == 'floor' && f.ceil && f.ceil <= v) f.ceil = v + 2000;
    st.f[X.me.key] = f;
    save();
  };
  const entOnDatum = () => !!DT && Math.hypot(PAT.ent.x - DT.p.x, PAT.ent.y - DT.p.y) < 0.5;
  // the keypads the pattern goes through, in order ('3-5', or with the cell when it is not the first cell of the box)
  // the keypads of a sequence of points: '617LP 2-7', then 'q-k' alone while the cell stays the same (user, beta.92)
  const kpSeq = () => {
    let last = '';
    return p => {
      const g = keypadOf(p, ll),
        t = (g.cell != last ? g.cell + ' ' : '') + g.q + '-' + g.k;
      last = g.cell;
      return t;
    };
  };
  // the sector order: the first and the last keypad of each leg, in the order flown (the same keypad twice in a row once)
  // the legs of the pattern: [from, to]. A pattern of lanes (creeping, parallel): the lanes only, the short moves between them left out
  const lanes = () => PAT.kind == 'creep' || PAT.kind == 'parallel' || PAT.kind == 'pew';
  const legPairs = () => {
    const P = PAT.pts,
      out = [];
    if (lanes()) for (let i = 0; i + 1 < P.length; i += 2) out.push([P[i], P[i + 1]]);
    else for (let i = 0; i + 1 < P.length; i++) out.push([P[i], P[i + 1]]);
    return out;
  };
  const patKps = () => {
    const full = [],
      L2 = legPairs();
    // the start of the first leg, then the end of each leg (user, beta.92: "617LP 2-7 → 617LQ 4-1 → 617LP 2-7 → 617LQ 4-2 …")
    [L2.length ? L2[0][0] : PAT.pts[0], ...L2.map(l => l[1])].forEach(p => {
      const n = keypadOf(p, ll).name;
      if (full[full.length - 1] !== n) full.push(n);
    });
    let last = '';
    return full.map(n => {
      const c = n.slice(0, 5),
        t = (c != last ? c + ' ' : '') + n.slice(5);
      last = c;
      return t;
    });
  };
  const kpFull = p => {
    const g = keypadOf(p, ll);
    return g.cell + ' ' + g.kp;
  };
  const kpOf = p => {
    const g = keypadOf(p, ll);
    return g.cell == K.cell ? g.kp : g.cell + ' ' + g.kp;
  };

  // ---- the shapes: the map, the classic card, the Smart card. zoom: 'grid' fits the box, 'pat' the pattern and the area of the datum
  function spec(zoom) {
    const out = [],
      pz = zoom == 'pat';
    out.push({ t: 'poly', pts: K.poly, col: COL.box, w: 3, close: true, ink: { w: 2 }, fit: !pz });
    K.grid.forEach(g =>
      out.push({
        t: 'poly',
        pts: g.pts,
        col: g.k == 'kp' ? COL.kp : COL.grid,
        lt: g.k == 'kp' ? COL.kpL : COL.gridL,
        w: g.k == 'kp' ? 1 : 1.5,
        dash: g.k == 'kp' ? [2, 4] : g.k == 'quad' ? [6, 4] : [],
        ink: {
          w: g.k == 'kp' ? 0.6 : 0.9,
          dash: g.k == 'kp' ? [1, 3] : g.k == 'quad' ? [4, 3] : [],
          grey: g.k == 'kp',
        },
        fit: false,
      })
    );
    // the keypad numbers (quadrant-keypad), the cell names when the box crosses cells
    // the keypad numbers on the map; on the Smart card the quadrant numbers only (user, beta.88)
    K.labels.forEach(l => out.push({ t: 'label', p: l.p, text: l.t, col: COL.kp, small: true, ink: false }));
    K.quads.forEach(q =>
      out.push({
        t: 'label',
        p: q.c,
        text: q.cell + ' ' + q.q, // the quadrant with its cell ('614LP 1'; user, beta.92)
        col: COL.grid,
        map: false,
        ink: { s: 13, grey: true, at: 'c' },
      })
    );
    K.cells.forEach(c => out.push({ t: 'label', p: c.p, text: c.t, col: COL.grid, ink: false }));
    out.push({
      t: 'label',
      p: { x: K.poly[0].x, y: K.poly[0].y + 0.9 }, // a little over the top edge, not on its line
      text: K.name + ' ' + (open() ? 'OPEN' : 'CLOSED') + ' BLOCK ' + kBlock([S.floor, S.ceil]),
      col: COL.box,
      ink: false, // the Smart card has the name and the block in its title and key
    });
    if (X.flot)
      out.push({
        t: 'poly',
        pts: X.flot,
        col: COL.flot,
        w: 2,
        dash: [10, 6],
        ink: { w: 1.5, dash: [8, 4] },
        fit: false,
      });
    const N = near();
    nearRows().forEach(r =>
      N.filter(t => t.name == r.name).forEach((t, i) => {
        const sam = t.kind == 'sam';
        // the Map draws the rings of the threats: on the cards only (user, beta.91: no double ring)
        out.push({
          t: 'ring',
          c: t,
          r: t.rng,
          col: sam ? COL.sam : COL.aaa,
          w: 1.5,
          dash: [4, 4],
          ink: { red: sam },
          map: false,
        });
        if (!i) {
          const tx = t.name + (r.n > 1 ? ' ×' + r.n : '');
          // the Map page draws the threats with their names: on the cards only
          out.push({
            t: 'label',
            p: t,
            text: tx,
            col: sam ? COL.sam : COL.aaa,
            ink: { red: sam, text: tx.toUpperCase() },
            map: false,
          });
        }
      })
    );
    // the units (beta.96): only what is in the kill box is drawn. A unit seen now (SEEN, cyan): its area at the TOT and a dashed line from where it was
    // seen (no symbol on the map: the map has it). A unit lost or never seen (white, dashed): its area. The datum: the symbol of the unit, yellow and
    // dashed (user, beta.96). An arrow and the time on the edge where a unit comes in (IN) or goes out (OUT)
    const at = (p, h, km) => {
        const r = (h * Math.PI) / 180;
        return { x: p.x + Math.sin(r) * km, y: p.y + Math.cos(r) * km };
      },
      cut = pts => clipArea(pts, K.poly),
      arrow = (c, hdg, into) => {
        const a = into ? c : at(c, hdg + 180, 2.2),
          b = into ? at(c, hdg, 2.2) : c;
        return [a, b, at(b, hdg + 150, 0.8), b, at(b, hdg - 150, 0.8)];
      };
    U.forEach(u => {
      const isT = u === T,
        seen = u.st == 'seen',
        c = seen ? COL.spot : COL.est,
        moved = u.e.km > 0.2,
        area = cut(ellipse(u.e.p, u.e.a, u.e.b, u.e.axis));
      if (area.length)
        out.push({
          t: 'poly',
          pts: area,
          col: c,
          w: isT ? 2 : 1,
          dash: [5, 4],
          close: true,
          // Smart card, Grid: a seen unit is a black dot, a unit not seen its dashed area (user, beta.90)
          ink: seen && !pz ? false : { w: isT ? 1.2 : 0.8, dash: [3, 3] },
          fit: isT && pz,
        });
      if (seen && !pz) out.push({ t: 'dot', p: u.e.p, col: c, k: 'dot', map: false });
      if (u.st != 'est' && moved) {
        const ln = clipPath([u.e.path[0], u.e.p], K.poly);
        if (ln && ln.length > 1)
          out.push({
            t: 'poly',
            pts: ln,
            col: c,
            w: 1,
            dash: [3, 5],
            ink: pz ? { w: 0.8, dash: [2, 3] } : false,
            fit: false,
          });
      }
      // the datum: the symbol of the unit; the Smart card, Pattern: a seen unit has its symbol where it was seen (the card has no map under it)
      if (isT) out.push({ t: 'sym', p: u.e.p, gk: u.gk, side: 'unknown', est: true });
      else if (seen && pz && inPoly(u.e.path[0], K.poly))
        out.push({ t: 'sym', p: u.e.path[0], gk: u.gk, side: 'hostile', est: false, map: false });
      if (u.cross && u.cross.into) {
        out.push({ t: 'poly', pts: arrow(u.cross.p, u.cross.hdg, true), col: c, w: 2, ink: { w: 1.2 }, fit: false });
        out.push({
          t: 'label',
          p: at(u.cross.p, u.cross.hdg, 2.6),
          text: 'IN ' + hm(u.cross.t),
          col: c,
          ink: { text: 'IN ' + hm(u.cross.t) },
        });
      }
      // the names: the map writes the names of the units it shows (a seen unit: only DATUM here); the cards write them all
      if (isT || U.length <= 6) {
        const tg = u.st == 'lost' ? ' · LOST ' + hm(u.spot) : '',
          ink = { bold: isT, text: (isT ? 'DATUM ' : '') + uName(u).toUpperCase() + tg.toUpperCase() };
        if (seen) {
          if (isT) out.push({ t: 'label', p: u.e.p, text: 'DATUM · ' + uName(u), col: c, ink: false });
          out.push({ t: 'label', p: u.e.p, text: uName(u), col: c, map: false, ink });
        } else out.push({ t: 'label', p: u.e.p, text: (isT ? 'DATUM · ' : '') + uName(u) + tg, col: c, ink });
      }
    });
    // the units that leave the box: the part of their area still in it, and the arrow out
    OU.forEach(u => {
      const c = u.st == 'seen' ? COL.spot : COL.est,
        area = cut(ellipse(u.e.p, u.e.a, u.e.b, u.e.axis));
      if (area.length)
        out.push({
          t: 'poly',
          pts: area,
          col: c,
          w: 1,
          dash: [5, 4],
          close: true,
          ink: { w: 0.8, dash: [3, 3] },
          fit: false,
        });
      if (u.cross && !u.cross.into) {
        out.push({ t: 'poly', pts: arrow(u.cross.p, u.cross.hdg, false), col: c, w: 2, ink: { w: 1.2 }, fit: false });
        const tx = uName(u) + ' OUT ' + hm(u.cross.t);
        out.push({
          t: 'label',
          p: at(u.cross.p, u.cross.hdg + 180, 3),
          text: tx,
          col: c,

          ink: { text: tx.toUpperCase() },
        });
      }
    });
    // the pattern: lime, the second element magenta when split; its entry and echo points
    if (SPL)
      SPL.forEach((e, i) =>
        out.push({
          t: 'poly',
          pts: e.pts,
          col: i ? COL.pat2 : COL.pat,
          w: 2.5,
          ink: { w: 1.5, dash: i ? [5, 3] : [] },
          fit: pz,
        })
      );
    else out.push({ t: 'poly', pts: PAT.pts, col: COL.pat, w: 2.5, ink: { w: 1.5 }, fit: pz });
    // the start of the pattern: a small arrow on its first heading (as the Hunter-killer of the SEAD page)
    if (PAT.pts.length > 1) {
      const h = PAT.hdg0,
        tip = at(PAT.ent, h, 2.4);
      out.push({ t: 'poly', pts: [PAT.ent, tip], col: COL.pat, w: 3, ink: { w: 1.8 }, fit: false });
      out.push({
        t: 'poly',
        pts: [at(tip, h + 150, 1), tip, at(tip, h - 150, 1)],
        col: COL.pat,
        w: 3,
        ink: { w: 1.8 },
        fit: false,
      });
    }
    // sector and square start on the datum: no ENT there (the EGF is the datum; user, beta.88)
    if (!entOnDatum())
      out.push(
        { t: 'dot', p: PAT.ent, col: COL.pat, k: 'sq' },
        { t: 'label', p: PAT.ent, text: 'ENT', col: COL.pat, ink: { bold: true } }
      );
    out.push({ t: 'dot', p: PAT.ech, col: COL.pat, k: 'dot' }, { t: 'label', p: PAT.ech, text: 'ECH', col: COL.pat });
    // the search and destroy steerpoints: on the Smart card (the map and its picture have the route)
    X.sd.forEach(s => out.push({ t: 'dot', p: s, col: '#3ddc84', k: 'tri', map: false, ink: { label: String(s.n) } }));
    // the Smart card: the flight plan (thin, grey)
    if (X.route && X.route.length > 1)
      out.push({ t: 'poly', pts: X.route, col: '#888', w: 1, map: false, fit: false, ink: { w: 0.8, grey: true } });
    return out;
  }
  const layers = (L, map, WL) => drawLeaflet(L, map._inR, WL, deps.toLL, spec(S.zoom), esc, lightMap(map));

  // ---- the page
  const kv = (a, b, c) => `<span>${a}</span><b${c ? ` class="${c}"` : ''}>${b}</b>`;
  const seg = (k, opts, c, cls = '') =>
    `<span class="seg${cls ? ' ' + cls : ''}">${opts.map(([v, l, t]) => `<button type="button" class="${String(c) === String(v) ? 'on' : ''}" data-inset="${k}" data-v="${v}"${t ? ` title="${esc(t)}"` : ''}>${l}</button>`).join('')}</span>`;
  const row = (l, c, off) => `<div class="wrow${off ? ' woff' : ''}"><label>${l}</label>${c}</div>`;
  const SL = {
    floor: ['Floor', [1000, 40000, 500], v => mslHtml(fmt(v) + ' ft')],
    ceil: ['Ceiling', [3000, 50000, 500], v => mslHtml(fmt(v) + ' ft')],
    sp: ['Leg spacing', [2, 8, 0.1], v => v.toFixed(1) + ' NM'], // 1.4.0-beta.96 (user): 2-8 NM (was 2-5)
    leg: ['Leg length', [2, 16, 0.5], v => v.toFixed(1) + ' NM'], // 2-16 NM (was 2-11)
    kt: ['Search speed', [300, 480, 10], v => spdHtml(v, (S.floor + S.ceil) / 2)],
    hd: ['Start heading', [0, 359, 1], v => h3(v) + '°' + (S.hd == null ? ' A' : '')], // A: AUTO, the heading the page chose
    ex: ['Extra time', [0, 30, 1], v => '+' + v + ' min'],
  };
  const slBad = k =>
    (k == 'floor' && A && A.aaa > S.floor) ||
    (k == 'floor' && WXB != null && WXB < S.floor) ||
    (k == 'kt' && playMin() != null && patMin() > playMin() && playWhy() == 'fuel') ||
    (k == 'ex' && playMin() != null && patMin() > playMin() && playWhy() == 'vul');
  const slOff = k => (k == 'sp' || k == 'leg') && !USES[PAT.kind].includes(k);
  const slv = k => (k == 'hd' && S.hd == null ? Math.round(toMag(PAT.hdg0, PAT.ent.x, PAT.ent.y)) % 360 : S[k]);
  const slr = k => {
    const [lab, r, f] = SL[k],
      off = slOff(k);
    return `<div class="slr${slBad(k) ? ' bad' : ''}${off ? ' woff' : ''}"><label>${lab}</label><input type="range" min="${r[0]}" max="${r[1]}" step="${r[2]}" value="${slv(k)}" data-insl="${k}"${off ? ' disabled' : ''}><em data-ine="${k}">${f(slv(k))}</em></div>`;
  };
  // the start heading a pattern can have (magnetic): sector and square any; parallel the four lanes; creeping across the axis of the column
  const snapHd = v => {
    const k = PAT.kind;
    if (k == 'sector' || k == 'square') return ((Math.round(v) % 360) + 360) % 360;
    const opts =
      k == 'creep' && DT
        ? [toMag(DT.hdg + 90, DT.p.x, DT.p.y), toMag(DT.hdg - 90, DT.p.x, DT.p.y)].map(
            h => ((Math.round(h) % 360) + 360) % 360
          )
        : [0, 90, 180, 270];
    const d = h => Math.abs(((((v - h) % 360) + 540) % 360) - 180);
    return opts.sort((a, b) => d(a) - d(b))[0];
  };
  const zoomSeg = () =>
    seg(
      'zoom',
      [
        ['grid', 'Grid', 'The page and the cards show the whole kill box'],
        ['pat', 'Pattern', 'The page and the cards show the search pattern'],
      ],
      S ? S.zoom : 'grid'
    );
  function build() {
    if (!X || !X.ok) {
      root.innerHTML = `<div class="wcard sdnone fx${X && X.mis ? ' wlow' : ''}"><h3>Interdiction</h3><p class="hint">${esc(X ? X.why : '')}</p></div>`;
      return;
    }
    root.innerHTML = `<div class="wpg sdg dg ts ib"><div class="wpl sdl"><div class="wcard" id="inintel"></div><div class="wcard" id="inbox"></div><div class="wcard" id="inpat"></div><div class="wcard" id="indtc"></div></div>
      <div class="wpc"><div class="wcard"><div class="wh"><h3>Kill box<span class="wtip" title="${esc(
        'GARS: a cell of 30 minutes (616LS), 4 quadrants of 15 minutes (1 NW, 2 NE, 3 SW, 4 SE), 9 keypads of 5 minutes in a quadrant (1 NW to 9 SE, as a telephone). Say a place as cell, quadrant and keypad: "616LS 3-1". The box is a block of keypads around your first search and destroy steerpoint. Blue box: air attack only. OPEN: attack without more coordination. CLOSED: get clearance first.'
      )}">ⓘ</span></h3><button class="btn g${deps.isEdit && deps.isEdit() ? ' on' : ''}" type="button" data-inedit title="Edit points: the DTC points of the map (PPT, targets, lines) can be dragged only when this is on. Off by default, so a point is not moved by mistake.">Edit points: ${deps.isEdit && deps.isEdit() ? 'On' : 'Off'}</button><span style="flex:1"></span><span id="inzoom">${zoomSeg()}</span><button class="btn g" type="button" data-infit>Fit view</button><button class="btn g" type="button" style="min-width:104px" data-inpf>Map filters</button></div>
      <div id="inmapw"><div id="inmap" class="wmapbox"></div><div class="wleg" id="inleg"></div></div></div><div class="inb2"><div class="wcard" id="inbrief"></div><div class="wcard" id="inroe"></div></div></div>
      <div class="wpr"><div class="invals" id="invals"></div><div class="wcard" id="intgt"></div><div id="inwn"></div><div class="wcard" id="inplan"></div><div class="wcard" id="inthr"></div></div></div>`;
    wire();
  }
  function update() {
    if (!shown) return;
    compute();
    if (!root.querySelector('.ib') || !X || !X.ok) {
      build();
      if (!X || !X.ok) return detachMap(true);
      const pf = root.querySelector('[data-inpf]');
      if (pf) pf.textContent = PFL[deps.planMode ? deps.planMode() : 0];
    }
    loadAsync();
    const fk = X.me.key + ':' + K.name + ':' + S.zoom;
    if (fk != fitKey) {
      fitKey = fk;
      fit = true;
    }
    const q = s => /** @type {HTMLElement} */ (root.querySelector(s));
    q('#inintel').innerHTML = intel();
    q('#inbox').innerHTML = boxCard();
    q('#inpat').innerHTML = patCard();
    q('#indtc').innerHTML = dtcCard();
    q('#inleg').innerHTML = legend();
    root
      .querySelectorAll('#inzoom [data-inset=zoom]')
      .forEach(b => b.classList.toggle('on', /** @type {HTMLElement} */ (b).dataset.v == S.zoom));
    live();
  }
  // the parts that a slider changes
  function live() {
    const q = s => /** @type {HTMLElement} */ (root.querySelector(s));
    q('#invals').innerHTML = valsHtml();
    q('#intgt').innerHTML = targetsHtml();
    q('#inplan').innerHTML = planHtml();
    q('#inthr').innerHTML = threatsHtml();
    q('#inwn').innerHTML = checksHtml();
    q('#inbrief').innerHTML = briefHtml();
    q('#inroe').innerHTML = roeHtml();
    root.querySelectorAll('[data-ine]').forEach(e => {
      const k = /** @type {HTMLElement} */ (e).dataset.ine;
      e.innerHTML = SL[k][2](slv(k));
      e.closest('.slr').classList.toggle('bad', !!slBad(k));
    });
    // the pattern buttons follow the start heading (parallel N-S / E-W)
    root
      .querySelectorAll('[data-inset=pat]')
      .forEach(b => b.classList.toggle('on', /** @type {HTMLElement} */ (b).dataset.v == PAT.kind));
    pptSync();
    dtcSync();
    paint();
  }
  const checksHtml = () => {
    const C = checks();
    return C.length
      ? `<div class="wcard${C.some(c => c[1] === true) ? ' sdpb' : ''}"><h3>Checks</h3>${C.map(([t, l]) => `<p class="tsck ${l === true ? 'wbad' : l == 'y' ? 'sdw' : 'hint'}">${esc(t)}</p>`).join('')}</div>`
      : '';
  };
  // the intel of a unit: SEEN (spotted now), LOST hh:mm (spotted then, not now), EST (never spotted: the estimate of the command)
  const catSm = u => (String(u.name).startsWith(u.cat) ? '' : `<br><small>${esc(u.cat)}</small>`); // UNKNOWN 1: no kind under it
  const stTag = u => (u.st == 'seen' ? 'SEEN' : u.st == 'lost' ? 'LOST ' + hm(u.spot) : 'EST');
  function intel() {
    const sel = U.length
      ? `<select data-inunit aria-label="Datum">${U.flatMap(u => [u, ...u.with])
          .map(
            u =>
              `<option value="${esc(u.id)}"${u.id == (S.unit || (T && T.id)) ? ' selected' : ''}>${esc(u.name)} · ${stTag(u)} · ${(u.d / KM_NM).toFixed(0)} NM</option>`
          )
          .join('')}</select>`
      : `<span class="wbad">${S.src == 'hide' ? 'No spotted enemy unit in the box' : 'No unit expected in the box'}</span>`;
    return `<div class="wh"><h3>Intel · ${esc(X.kind)}</h3><span style="flex:1"></span>${seg(
      'src',
      [
        ['all', 'All', 'Every unit expected in the box at the TOT: seen, lost and estimated'],
        ['hide', 'Hide estimates', 'Hide the units our side never spotted'],
      ],
      S.src,
      'inseg2'
    )}</div>${row('Datum', sel)}<div class="kv">${kv(
      'INTEL AS OF',
      hm(T ? T.t0 : X.now) +
        ' · ' +
        Math.round(T ? Math.max(0, (X.tot - T.t0) / 60000) : age()) +
        ' min before the TOT',
      (T ? (X.tot - T.t0) / 60000 : age()) > 60 ? 'sdw' : ''
    )}${
      T
        ? kv('UNIT', esc(T.cat) + ' · ' + stTag(T), T.st == 'seen' ? '' : 'sdw') +
          kv('AT THE TOT', DT.moving ? 'moving ' + h3(toMag(DT.hdg, DT.p.x, DT.p.y)) + '°' : 'stationary')
        : ''
    }</div>`;
  }
  function boxCard() {
    return `<div class="wh"><h3>Kill box</h3><span style="flex:1"></span>${seg(
      'size',
      // the sizes whose box has no unit while a bigger box has are left out (user, beta.90)
      [
        ['q', '15′'],
        ['r', '15′×30′'],
        ['c', '30′'],
      ].filter(z => SZ.includes(z[0])),
      S.size
    )}</div><div class="kv">${kv('NAME', esc(K.name))}${kv(
      'STATUS',
      open() ? 'OPEN' : 'CLOSED · friendly units near',
      open() ? '' : 'sdw'
    )}${kv('AAA', A.aaa ? 'up to ' + fmt(A.aaa) + ' ft (estimated)' : 'none spotted')}${
      K.moved ? kv('MOVED', '<button class="btn g insm" type="button" data-inreset>Back to AUTO</button>') : ''
    }</div>${slr('floor')}${slr('ceil')}`;
  }
  function patCard() {
    const spOk = PAT.kind == 'creep' || PAT.kind == 'parallel' || PAT.kind == 'pew';
    return `<h3>Search<span class="wtip" title="${esc(PTIP)}">ⓘ</span></h3><span class="seg inpb">${[
      ['creep', 'Creeping'],
      ['sector', 'Sector'],
      ['square', 'Square'],
      ['parallel', 'Parallel N-S'],
      ['pew', 'Parallel E-W'],
    ]
      .map(([v, l]) => {
        // AUTO: the pattern for the intel is shown chosen until the pilot chooses one (user, beta.90)
        const no = !DT && v != 'parallel' && v != 'pew';
        return `<button type="button" class="${PAT.kind == v ? 'on' : ''}${no ? ' woff' : ''}" data-inset="pat" data-v="${v}"${no ? ' disabled' : ''}${!S.pat && PAT.kind == v ? ' title="Chosen by the page for the intel"' : ''}>${l}</button>`;
      })
      .join(
        ''
      )}</span>${DT ? '' : '<p class="tsck wbad">No datum: Parallel only.</p>'}${slr('hd')}${slr('sp')}${slr('leg')}${slr('kt')}${slr('ex')}${
      X.me.n >= 4
        ? row(
            'Split',
            seg(
              'split',
              [
                [0, 'Off'],
                [1, 'Elements'],
              ],
              S.split
            ),
            !spOk
          )
        : ''
    }`;
  }
  // the key values at the top of the right column
  function valsHtml() {
    const pm = playMin(),
      v = (h, b, s, c) => `<div><span>${h}</span><b${c ? ` class="${c}"` : ''}>${b}</b><em>${esc(s)}</em></div>`,
      s1 = X.sd[1];
    return (
      v('TOT', hm(X.tot), 'S&D ' + X.sd[0].n + (s1 ? ' → ' + s1.n + ' ' + hm(s1.arr) : '')) +
      v(
        'PLAYTIME',
        pm == null ? '--' : Math.round(pm) + ' min',
        pm == null
          ? 'no S&D window, no fuel plan'
          : (playWhy() == 'vul' ? 'S&D window' + (S.ex ? ' +' + S.ex : '') : 'fuel') + ' · ends ' + hm(endT()),
        pm != null && patMin() > pm ? 'wbad' : ''
      ) +
      v('DATUM', T ? kpOf(DT.p) : '--', T ? uName(T) : 'no intel: search the box')
    );
  }
  const td = (a, c) => `<td${c ? ` class="${c}"` : ''}>${a}</td>`;
  // the targets in the box, in the order of the mission (AI: to the front, logistic; BAI: nearest the friendly troops; SCAR: moving first)
  function targetsHtml() {
    const col = X.kind == 'BAI' ? 'Friends' : X.kind == 'AI' ? 'Role' : 'Moving',
      kmh = u => Math.round((u.e.km / Math.max(1, (X.tot - u.t0) / 60000)) * 60),
      area = u =>
        Math.abs(u.e.a - u.e.b) > 0.3
          ? ((2 * u.e.a) / KM_NM).toFixed(0) + '×' + ((2 * u.e.b) / KM_NM).toFixed(0) + ' NM'
          : 'r ' + (u.e.b / KM_NM).toFixed(1) + ' NM',
      // the intel column (beta.96): SEEN, LOST hh:mm, EST; IN hh:mm when the unit comes into the box
      intl = u => stTag(u) + (u.cross && u.cross.into ? '<br><small>in ' + hm(u.cross.t) + '</small>' : '');
    const out = OU.length
      ? `<p class="intout">Out of the box at the TOT</p><table class="intab">${OU.slice(0, 4)
          .map(u => {
            const c = centroidOf(K.poly),
              brg = h3(toMag(bearing(c, u.e.p), u.e.p.x, u.e.p.y)),
              nm = (Math.max(0, toLine(u.e.p, K.poly)) / KM_NM).toFixed(0);
            return `<tr>${td(esc(uName(u)) + catSm(u))}${td(stTag(u))}${td(
              (u.cross && !u.cross.into ? 'left ' + hm(u.cross.t) + ' · ' : 'near the box · ') + brg + '° ' + nm + ' NM'
            )}</tr>`;
          })
          .join('')}</table>`
      : '';
    return `<h3>Targets · intel ${hm(X.now)} · ${esc(X.kind)} order</h3>${
      U.length
        ? `<table class="intab"><tr><th>Unit</th><th>Intel</th><th>At ${hm(X.tot)}</th><th>${col}</th><th>Area</th></tr>${U.slice(
            0,
            8
          )
            .map(u => {
              const mv = u.e.moving ? h3(toMag(u.e.hdg, u.e.p.x, u.e.p.y)) + '° ' + kmh(u) + ' km/h' : 'stationary',
                third =
                  X.kind == 'BAI'
                    ? u.fr == null
                      ? '--'
                      : (u.fr / KM_NM).toFixed(1) + ' NM'
                    : X.kind == 'AI'
                      ? [u.front ? 'to the front' : '', u.logi ? 'logistic' : ''].filter(Boolean).join(', ') || mv
                      : mv,
                bad = X.kind == 'BAI' && u.fr != null && u.fr / KM_NM < FRIEND_NM;
              return `<tr${u === T ? ' class="on"' : ''}>${td(esc(uName(u)) + catSm(u))}${td(
                intl(u),
                u.st == 'seen' ? 'inseen' : ''
              )}${td(kpOf(u.e.p))}${td(esc(third), bad ? 'wbad' : '')}${td(area(u))}</tr>`;
            })
            .join('')}</table>`
        : '<p class="wbad">No unit in the box.</p>'
    }${out}<div class="kv">${kv('A-G', X.ag.length ? esc(X.ag.join(' · ')) : 'none', X.ag.length ? '' : 'sdw')}</div>`;
  }
  const centroidOf = P => ({
    x: P.reduce((s, p) => s + p.x, 0) / P.length,
    y: P.reduce((s, p) => s + p.y, 0) / P.length,
  });
  // the legs of the pattern: from keypad to keypad, the heading (magnetic), the time at the search speed
  function legRows(full) {
    const kmMin = (S.kt * KM_NM) / 60,
      rows = [];
    // the keypads of the legs: the cell the first time and when it changes (user, beta.92)
    const seq = kpSeq(),
      kp = p => (full ? kpOf(p) : seq(p));
    legPairs().forEach(([a, b], i) => {
      const sec = Math.round((Math.hypot(b.x - a.x, b.y - a.y) / kmMin) * 60);
      rows.push([i + 1, kp(a), kp(b), h3(mag(a, b)), Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')]);
    });
    return rows;
  }
  function planHtml() {
    const rows = legRows(),
      sh = rows.slice(0, 8);
    return `<h3>Search plan · ${esc(PNAME[PAT.kind])}${S.pat ? '' : ' (AUTO)'}</h3><table class="intab"><tr><th>Leg</th><th>From</th><th>To</th><th>Heading</th><th>Time</th></tr>${sh
      .map(r => '<tr>' + r.map((x, i) => td(esc(String(x) + (i == 3 ? '°' : '')))).join('') + '</tr>')
      .join(
        ''
      )}${rows.length > sh.length ? `<tr><td colspan="5" class="hint">+ ${rows.length - sh.length} legs</td></tr>` : ''}</table><div class="kv">${kv(
      'TOTAL',
      (PAT.km / KM_NM).toFixed(0) + ' NM · ' + Math.round(patMin()) + ' min at ' + srchKcas() + ' KCAS',
      playMin() != null && patMin() > playMin() ? 'wbad' : ''
    )}${kv('END', hm(endT()))}${kv(X.kind == 'SCAR' ? 'SECTOR ORDER' : 'KEYPADS', esc(patKps().join(' → ')))}${
      SPL ? kv('ELEMENTS', 'lead ' + kBlock([SPL[0].lo, SPL[0].hi]) + ' · 2nd ' + kBlock([SPL[1].lo, SPL[1].hi])) : ''
    }</div>`;
  }
  // the spotted SAMs over the way in (the route to the first S&D steerpoint) and the way out (from the last one)
  function routeThreats() {
    const r = X.route || [],
      n0 = X.sd[0].n,
      n1 = X.sd[X.sd.length - 1].n,
      inn = r.filter(p => p.n <= n0),
      out = r.filter(p => p.n >= n1),
      hit = (t, L) => L.length > 1 && toLine(t, L) <= t.rng;
    const m = new Map();
    X.threats
      .filter(t => t.kind == 'sam' && !near().includes(t))
      .forEach(t => {
        const w = [hit(t, inn) ? 'in' : '', hit(t, out) ? 'out' : ''].filter(Boolean);
        if (!w.length) return;
        const k = t.name + w.join();
        const o = m.get(k);
        if (o) o.n++;
        else m.set(k, { ...t, n: 1, w });
      });
    return [...m.values()];
  }
  function threatsHtml() {
    const R = nearRows(),
      W = routeThreats();
    return `<h3>Threats</h3>${
      R.length || W.length
        ? `<table class="intab"><tr><th>Threat</th><th>Where</th><th>Range</th></tr>${R.map(
            r =>
              `<tr>${td(esc(r.name) + (r.n > 1 ? ' ×' + r.n : ''), r.kind == 'sam' ? 'wbad' : '')}${td(inPoly(r, K.poly) ? 'in ' + kpOf(r) : r.d < 0.1 ? 'covers the box' : Math.round(r.d / KM_NM) + ' NM out')}${td((r.rng / KM_NM).toFixed(0) + ' NM')}</tr>`
          ).join('')}${W.map(
            r =>
              `<tr>${td(esc(r.name) + (r.n > 1 ? ' ×' + r.n : ''), 'wbad')}${td(r.w.map(x => (x == 'in' ? 'ingress' : 'egress')).join(' and '))}${td((r.rng / KM_NM).toFixed(0) + ' NM')}</tr>`
          ).join('')}</table>`
        : '<p class="hint">No spotted threat on the box or the route.</p>'
    }`;
  }
  // the A-G block of the ROE of the flight, as the ROE page and the cards write it
  function roeHtml() {
    return `<h3>ROE</h3><p class="inbr">${roeLines(
      { name: K.name, open: open(), floor: S.floor, ceil: S.ceil, kind: X.kind },
      false
    )
      .map(esc)
      .join('<br>')}</p>`;
  }
  // the target brief of the Kill Box MTTP, filled where the page knows (the markpoint number is the pilot's). SCAR: the short format to pass a
  // target found to another flight, one item a line
  function briefHtml() {
    const t = nearRows()[0],
      axis = DT && DT.moving ? toMag(DT.hdg, DT.p.x, DT.p.y) : mag(X.entry || X.sd[0], X.sd[0]),
      kp = T ? kpOf(DT.p) : K.name,
      desc = T ? short(T.cat).toUpperCase() + (DT.moving ? ' MOVING ' + h3(axis) : ' STATIONARY') : 'SEARCH',
      thr = t ? t.name.toUpperCase() : 'NO THREAT';
    if (X.kind == 'SCAR')
      return `<h3>Target handoff · SCAR</h3><p class="inbr">1 KEYPAD ${esc(kp)}<br>2 TARGET ${esc(desc)}<br>3 MARK __<br>4 THREATS ${esc(
        thr
      )}<br>5 BLOCK ${kBlock([S.floor, S.ceil])}<br>6 AXIS ${h3(axis)}<br>7 TIME ${hm(X.tot)}</p><p class="hint">Say it in this order to pass a target you found.</p>`;
    return `<h3>Target brief</h3><p class="inbr">${esc(kp)} · MARK __ · ${esc(desc)}<br>${esc(thr)} · ${kft(S.floor)}-${kft(
      S.ceil
    )} · AXIS ${h3(axis)} · ${hm(X.tot)}</p><p class="hint">Keypad · markpoint · description, then threats · block · attack axis · time.</p>`;
  }
  function legend() {
    const it = (c, t, d) =>
      `<span><i style="border-top:2px ${d ? 'dashed' : 'solid'} ${c};width:18px;display:inline-block;vertical-align:middle;margin-right:4px"></i>${t}</span>`;
    return [
      it(COL.box, 'KILL BOX'),
      it(COL.flot, 'FLOT', true),
      it(COL.spot, 'AREA AT THE TOT', true),
      it(COL.est, 'LOST / NOT SPOTTED', true),
      it(COL.pat, 'PATTERN'),
      ...(SPL ? [it(COL.pat2, '2ND ELEMENT')] : []),
      it(COL.sam, 'SAM', true),
      it(COL.aaa, 'AAA / SHORAD', true),
    ].join(' ');
  }

  // ---- the DTC: the kill box lines (core/mapview.js autoAA), AUTO > FLOT, AUTO > PPT, the PPT of the page
  // the kill box (AUTO KILL BOX here and on the Map) and the pattern (AUTO PATTERN, this page only) as two AUTOs (user, beta.91)
  const linesOf = () => ({ parts: dtcLines(K), sit: 10, sitName: 'KILL', key: 'int' });
  // AUTO PATTERN: up to the four LINEs (6 points each, the next one starting where the last one ends; user, beta.92); F-15: SIT MISC, 30 points
  const patOf = () => {
    if (deps.sitOn && deps.sitOn()) return { parts: patLines(PAT, 30), sit: 9, sitName: 'MISC', key: 'intp' };
    const P = PAT.pts,
      parts = [];
    for (let i = 0; i < P.length - 1 && parts.length < 4; i += 5)
      parts.push(['pat' + (parts.length + 1), 'PATTERN ' + (parts.length + 1), P.slice(i, i + 6)]);
    return { parts, sit: 9, sitName: 'MISC', key: 'intp', cut: P.length > 21 };
  };
  function dtcCard() {
    return `<h3>DTC</h3><span class="indh">LINES</span><div class="indg"><button class="btn" type="button" data-indtc title="${esc(
      'Two LINEs: the kill box, and its keypad 5 (15′), the line between its quadrants (15′×30′) or its cross (30′). F-15: SIT line KILL. The lines written before by this page are replaced, after asking.'
    )}">Kill box · 2 LINEs</button><button class="btn" type="button" data-inpat title="${esc(
      'The search pattern on up to the four LINEs (6 points each; F-15: SIT line MISC, 30 points). The LINEs not empty stay: the pattern is then written in part. The lines written before by this button are replaced, after asking.'
    )}">AUTO PATTERN</button><button class="btn" type="button" data-inflot>FLOT · 1 LINE</button>${pptBtn()}</div>`;
  }
  async function dtcAuto() {
    compute();
    if (!X || !X.ok) return { msg: 'Interdiction: ' + (X ? X.why : 'no AI, BAI or SCAR flight'), bad: true };
    if (!deps.dtcLines) return null;
    return deps.dtcLines(linesOf(), X.me.name);
  }
  function dtcSync() {
    const b = root.querySelector('[data-indtc]');
    if (!b) return;
    let same = false;
    try {
      same = !!deps.dtcSame && deps.dtcSame(linesOf());
    } catch (e) {
      same = false;
    }
    b.classList.toggle('nil', same);
    const pb = root.querySelector('[data-inpat]');
    if (pb) {
      let s2 = false;
      try {
        s2 = !!deps.dtcSame && deps.dtcSame(patOf());
      } catch (e) {
        s2 = false;
      }
      pb.classList.toggle('nil', s2);
    }
    // FLOT and AUTO PPT: dimmed when the AUTO of the Map page is in the DTC (as its own buttons)
    [['[data-inflot]', 'front']].forEach(([q, k]) => {
      const e = root.querySelector(q);
      let u = false;
      try {
        u = !!deps.autoUsed && deps.autoUsed(k);
      } catch (er) {
        u = false;
      }
      if (e) e.classList.toggle('nil', u);
    });
  }
  const pptAt = k => (k == 'ent' ? PAT.ent : k == 'ech' ? PAT.ech : DT ? DT.p : null);
  const pptName = k => {
    const L = (D0.ppt || []).filter(x => x && x[0]),
      e = L.find(x => String(x[0]).toUpperCase() == PP[k].code) || L.find(x => PP[k].re.test(String(x[2] || '')));
    return e ? String(e[0]) : '';
  };
  const pptOf = k => {
    const at = pptAt(k);
    return pptAct(deps.ppts ? deps.ppts() : [], S.ppt[k], pptName(k), at ? { x: at.x, y: at.y } : null);
  };
  // the three PPT of the page on one button: write them; then move them (one is not where the page puts it now) or remove them
  const pptKeys = () => PPK.filter(k => pptName(k) && pptAt(k) && !(k == 'ent' && entOnDatum()));
  const pptAll = () => {
    const a = pptKeys().map(k => pptOf(k).act);
    return !a.length || a.every(x => x == 'write')
      ? 'write'
      : a.some(x => x == 'move' || x == 'write')
        ? 'move'
        : 'remove';
  };
  const PPT_TXT = { write: 'Write', move: 'Move', remove: 'Remove' };
  const pptLab = () =>
    pptKeys()
      .map(k => pptName(k))
      .join(' · ') || 'ENT · ECH · EGF';
  const pptTip = a =>
    a == 'remove'
      ? 'Removes the PPT of the page from the DTC'
      : (a == 'move' ? 'Moves to where the page puts them now: ' : 'Adds to the DTC as PPT: ') +
        'ENT the start of the pattern, ECH the hold, EGF the datum';
  const pptBtn = () => {
    if (!pptKeys().length || !deps.addPpt)
      return `<button class="btn" type="button" data-inppt disabled title="No ENT, ECH or EGF entry in the Ppt.ini of BMS">ENT · ECH · EGF</button>`;
    const a = pptAll();
    return `<button class="${pptCls(a)}" type="button" data-inppt title="${esc(pptTip(a))}">${PPT_TXT[a]} ${esc(pptLab())}</button>`;
  };
  const pptSync = () => {
    const b = root.querySelector('[data-inppt]');
    if (!b || /** @type {HTMLButtonElement} */ (b).disabled) return;
    const a = pptAll();
    b.textContent = PPT_TXT[a] + ' ' + pptLab();
    /** @type {HTMLElement} */ (b).title = pptTip(a);
    pptLook(b, a);
  };
  function pptDo() {
    if (!X || !X.ok || !deps.addPpt) return;
    const all = pptAll(),
      slots = { ...S.ppt },
      msg = [];
    let bad = false;
    pptKeys().forEach(k => {
      const n = pptName(k),
        at = pptAt(k),
        a = pptOf(k);
      if (all == 'remove') {
        if (deps.pagePpt && deps.pagePpt(slots[k], null)) {
          delete slots[k];
          msg.push(n + ' removed');
        }
        return;
      }
      if (a.act == 'write') {
        const r = deps.addPpt({
          x: at.x,
          y: at.y,
          name: n,
          label: k == 'ent' ? 'Entry point' : k == 'ech' ? 'Echo point' : 'Enemy ground force',
        });
        if (r && r.slot != null && !r.bad) {
          slots[k] = r.slot;
          msg.push(n + ' written');
        } else if (r) {
          bad = true;
          msg.push(r.msg);
        }
      } else if (a.act == 'move' && deps.pagePpt && deps.pagePpt(slots[k], { x: at.x, y: at.y }))
        msg.push(n + ' moved');
    });
    if (msg.length) deps.toast('PPT: ' + msg.join(', ') + '.', bad);
    set('ppt', slots);
    compute();
    pptSync();
  }

  // ---- the ROE: the A-G block of the flight (core/agrules.js kind INT)
  const roeBlock = () => ({
    kind: 'INT',
    box: K.name,
    open: open(),
    floor: S.floor,
    ceil: S.ceil,
    bai: X.kind == 'BAI',
  });
  function roeNow() {
    compute();
    if (X && X.ok && deps.roeSet) {
      roeKey = deps.roeSet(roeBlock()) === false ? '' : X.me.key;
      guns();
    }
  }
  // the elevation of the guns: the floor over them, and the block of the ROE again when it was written with another floor
  async function guns() {
    if (!X || !X.ok) return;
    const k = X.me.key;
    if (!(await GE.load(X.threats)) || !X || !X.ok || X.me.key != k) return;
    const f0 = S.floor;
    compute();
    if (!X || !X.ok || S.floor == f0) return;
    if (roeKey == k) deps.roeSet(roeBlock());
    if (shown) update();
  }

  // ---- the async parts: the fuel (the playtime), the cloud base
  function loadAsync() {
    const key = X.me.key;
    if (!(key in FU) && deps.fuel) {
      FU[key] = null;
      Promise.resolve(deps.fuel(key))
        .then(f => {
          FU[key] = f || null;
          if (shown && f) update();
        })
        .catch(() => {});
    }
    guns();
    if (WXB === undefined && deps.wxBase) {
      WXB = null;
      Promise.resolve(deps.wxBase())
        .then(b => {
          WXB = b == null ? null : b;
          if (shown && b != null) update();
        })
        .catch(() => {});
    }
  }

  function wire() {
    root.onclick = e => {
      const t = /** @type {HTMLElement} */ (e.target),
        b = /** @type {HTMLElement|null} */ (t.closest('[data-inset]'));
      if (b && X && X.ok) {
        const k = b.dataset.inset;
        set(k, k == 'split' ? +b.dataset.v : b.dataset.v);
        update();
        if (k == 'size' || k == 'src') roeNow();
      }
      if (t.closest('[data-inreset]') && X && X.ok) {
        st.f[X.me.key] = { ...(st.f[X.me.key] || {}), org: null, orgOf: '' };
        save();
        update();
        roeNow();
      }
      const pf = /** @type {HTMLElement|null} */ (t.closest('[data-inpf]'));
      if (pf && deps.cyclePlan) {
        pf.textContent = PFL[deps.cyclePlan()];
        paint();
      }
      const eb = /** @type {HTMLElement|null} */ (t.closest('[data-inedit]'));
      if (eb && deps.toggleEdit) {
        deps.toggleEdit();
        const on = !!(deps.isEdit && deps.isEdit());
        eb.textContent = 'Edit points: ' + (on ? 'On' : 'Off');
        eb.classList.toggle('on', on);
      }
      if (t.closest('[data-infit]') && M) {
        fit = true;
        paint();
      }
      if (t.closest('[data-indtc]'))
        dtcAuto().then(r => {
          if (r && r.msg) deps.toast(r.msg, !!r.bad);
          dtcSync();
        });
      if (t.closest('[data-inflot]') && deps.autoFront)
        Promise.resolve(deps.autoFront()).then(() => {
          dtcSync();
          paint();
        });
      if (t.closest('[data-inpat]') && deps.dtcLines) {
        compute();
        const F = patOf();
        Promise.resolve(deps.dtcLines(F, X.me.name)).then(r => {
          if (r && r.msg)
            deps.toast(
              r.msg +
                (F.cut ? ' The pattern has more legs than four LINEs hold: only its first 21 points are written.' : ''),
              !!r.bad || !!F.cut
            );
          dtcSync();
          paint();
        });
      }
      const pp = /** @type {HTMLButtonElement|null} */ (t.closest('[data-inppt]'));
      if (pp && !pp.disabled) pptDo();
    };
    root.onchange = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (i.dataset.inunit != null) set('unit', i.value);
      else if (i.dataset.insl == 'hd') set('hd', snapHd(+i.value));
      else if (i.dataset.insl) set(i.dataset.insl, +i.value);
      else return;
      update();
      roeNow();
    };
    let raf = 0;
    root.oninput = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (!i.dataset || !i.dataset.insl || !X || !X.ok) return;
      if (i.dataset.insl == 'hd') {
        const v = snapHd(+i.value);
        set('hd', v);
        // parallel: the slider lights N-S or E-W as it goes (no heading between them)
        if (PAT.kind == 'parallel' || PAT.kind == 'pew') {
          const f = st.f[X.me.key];
          f.pat = Math.round(v / 90) % 2 ? 'pew' : 'parallel';
          save();
        }
      } else set(i.dataset.insl, +i.value);
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          compute();
          if (X && X.ok) live();
        });
    };
  }

  // ---- the map
  const VK = mapKeep();
  async function ensureMap() {
    const box = root.querySelector('#inmap');
    if (!box || !deps.attach) return (failed = true);
    const o = await deps.attach(box);
    if (!o) return (failed = true);
    if (!o.map._inR) {
      o.map.createPane('inP').style.zIndex = 470;
      o.map._inR = o.L.canvas({ pane: 'inP' });
    }
    M = { ...o, WL: o.L.layerGroup().addTo(o.map) };
    fit = !VK.restore(o.map, fitKey);
  }
  function detachMap(nosave) {
    if (!M) return;
    if (!nosave && M.map.getContainer().clientWidth) VK.save(M.map, fitKey);
    try {
      M.WL.remove();
    } catch (e) {
      /* none */
    }
    M = null;
    try {
      deps.detach();
    } catch (e) {
      /* none */
    }
  }
  let DRAG = false; // the kill box handle is dragged: the map is not drawn again under it
  function paint() {
    if (!X || !X.ok || DRAG) return;
    if (!M) {
      if (!failed && !pend)
        pend = ensureMap().then(() => {
          pend = null;
          if (M) paint();
        });
      return;
    }
    const { L, map, WL } = M;
    WL.clearLayers();
    const b = layers(L, map, WL);
    // the handle of the kill box (its NE corner): drag it to move the box, a quadrant at a time (user, beta.91)
    const c = K.poly[1],
      c0 = L.latLng(deps.toLL(c.x, c.y)), // (toLL gives [lat, lon])
      mk = L.marker(c0, {
        keyboard: false,
        icon: L.divIcon({
          className: 'inmove',
          html: '<span title="Drag to move the kill box (a quadrant at a time)">✥</span>',
          iconSize: [24, 24],
          iconAnchor: [32, -8], // inside the box, under and left of its NE corner: not on a DTC point of the corner
        }),
      }).addTo(WL);
    // the drag by hand (pointer events): the map does not pan meanwhile; the handle follows the pointer; at the release the box moves by whole
    // quadrants
    const el = mk.getElement();
    if (el)
      el.addEventListener('pointerdown', ev => {
        if (ev.button) return;
        ev.preventDefault();
        ev.stopPropagation();
        DRAG = true;
        const pan = map.dragging.enabled();
        if (pan) map.dragging.disable();
        const at = e => map.containerPointToLatLng(map.mouseEventToContainerPoint(e)),
          p0 = at(ev),
          // where the box goes at the release: a dashed box on the whole quadrants under the pointer; red when it holds no S&D steerpoint
          // (the box must hold one; user, beta.92)
          shift = e => {
            const q = at(e);
            return [Math.round((q.lng - p0.lng) * 4) || 0, Math.round((q.lat - p0.lat) * 4) || 0];
          },
          boxAt = ([dx, dy]) => killBox(X.sd, S.size, ll, xy, [K.ox + dx, K.oy + dy, K.w, K.h]),
          holds = B2 => X.sd.some(p => inPoly(p, B2.poly));
        let ghost = null,
          lastD = '';
        const mv = e => {
            const q = at(e),
              la = c0.lat + q.lat - p0.lat,
              lo = c0.lng + q.lng - p0.lng;
            if (!(isFinite(la) && isFinite(lo))) return;
            mk.setLatLng([la, lo]);
            const d = shift(e),
              key = d.join();
            if (key == lastD) return;
            lastD = key;
            const B2 = boxAt(d),
              okB = holds(B2),
              lls = B2.poly.map(p => deps.toLL(p.x, p.y));
            /** @type {any} */ (window).__intGhost = okB ? 'white' : 'red'; // for the tests
            if (!ghost)
              ghost = L.polygon(lls, {
                color: okB ? '#ffffff' : COL.sam,
                weight: 2,
                dashArray: '6 5',
                fill: false,
                interactive: false,
              }).addTo(WL);
            else ghost.setLatLngs(lls).setStyle({ color: okB ? '#ffffff' : COL.sam });
          },
          up = e => {
            document.removeEventListener('pointermove', mv);
            document.removeEventListener('pointerup', up);
            if (pan) map.dragging.enable();
            DRAG = false;
            const [dx, dy] = shift(e);
            if (dx || dy) {
              if (!holds(boxAt([dx, dy]))) deps.toast('The kill box must hold a search and destroy steerpoint.', true);
              else {
                st.f[X.me.key] = {
                  ...(st.f[X.me.key] || {}),
                  size: S.size,
                  org: [K.ox + dx, K.oy + dy, K.w, K.h],
                  orgOf: S.size,
                };
                save();
              }
            }
            update();
            roeNow();
          };
        document.addEventListener('pointermove', mv);
        document.addEventListener('pointerup', up);
      });
    if (fit && b.length) {
      fit = false;
      try {
        map.invalidateSize();
        map.fitBounds(L.latLngBounds(b), { padding: [30, 30], animate: false });
      } catch (e) {
        /* none */
      }
    }
  }

  // ---- the cards
  const tgtLine = () =>
    T
      ? uName(T).toUpperCase() +
        (DT.moving ? ' MOVING ' + h3(toMag(DT.hdg, DT.p.x, DT.p.y)) : ' STATIONARY') +
        (T.st == 'seen' ? '' : T.st == 'lost' ? ' · LOST ' + hm(T.spot) : ' · EST.')
      : 'NO INTEL: SEARCH THE BOX';
  const kpLine = () => {
    const k = patKps();
    return k.slice(0, 8).join(' · ') + (k.length > 8 ? ' …' : '');
  };
  // ... on the classic card: four in a row, two rows at most; a row starts with its kill box
  const kpRows = () => {
    const k = patKps(),
      out = [];
    let box = '';
    k.forEach((t, i) => {
      if (t.includes(' ')) box = t.split(' ')[0];
      if (i < 8 && i % 4 == 0) out.push([i ? '' : 'KEYPADS', t.includes(' ') ? t : box + ' ' + t]);
      else if (i < 8) out[out.length - 1][1] += ' · ' + t;
    });
    if (k.length > 8) out[1][1] += ' …';
    return out.length ? out : [['KEYPADS', '--']];
  };
  // the headings of the pattern on the Smart card: two legs a line, "1 243° 0:31 · 2 333° 0:17", four lines at most
  const legLines = () => {
    const r = legRows().map(x => x[0] + ' ' + x[3] + '° ' + x[4]),
      out = [];
    for (let i = 0; i < r.length && out.length < 4; i += 2) out.push(r.slice(i, i + 2).join(' · '));
    if (r.length > 8) out[3] += ' …';
    return out;
  };
  const pptText = () => (entOnDatum() ? '' : 'ENT start · ') + 'ECH hold' + (DT ? ' · EGF datum' : '');
  function smartData() {
    const red = cardChecks(),
      pm = playMin();
    const plan = toInk(spec(S.zoom));
    plan.coast = true; // the coast under the plan (core/smartcoast.js, beta.93)
    return {
      title: X.kind + ' · KILL BOX ' + K.name,
      right: X.me.tag,
      key: [
        ['BOX', (open() ? 'OPEN' : 'CLOSED') + ' ' + { q: "15'", r: "15'×30'", c: "30'" }[K.size], !open()],
        ['BLOCK', kBlock([S.floor, S.ceil])],
        ['DATUM', T ? kpFull(DT.p) : '--'], // with its cell, always (user, beta.92)
        ['TOT', hm(X.tot)],
        ['PATTERN', PNAME[PAT.kind].toUpperCase()],
        ['END', hm(endT())],
        ['PLAYTIME', pm == null ? '--' : Math.round(pm) + ' MIN', pm != null && patMin() > pm],
        ['INTEL', hm(X.now), age() > 60],
      ],
      plan,
      planTitle: S.zoom == 'pat' ? 'PATTERN' : 'KILL BOX',
      legend: 'INTEL AS OF ' + hm(X.now) + ' · GARS ' + K.cell,
      blocks: [
        ...(red.length ? [['CHECK', red.map(r => [r[0].toUpperCase(), true])]] : []),
        [
          'TARGET',
          [
            tgtLine(),
            ...(T
              ? [
                  kpOf(DT.p) +
                    ' · AREA ' +
                    ((2 * DT.a) / KM_NM).toFixed(0) +
                    ' × ' +
                    ((2 * DT.b) / KM_NM).toFixed(0) +
                    ' NM',
                ]
              : []),
          ],
        ],
        [
          'SEARCH',
          [
            PNAME[PAT.kind].toUpperCase() + ' · ' + S.sp.toFixed(1) + ' × ' + S.leg.toFixed(1) + ' NM',
            srchKcas() + ' KCAS · ' + (PAT.km / KM_NM).toFixed(0) + ' NM · ' + Math.round(patMin()) + ' MIN',
            'KP ' + kpLine(),
            ...(SPL ? ['LEAD ' + kBlock([SPL[0].lo, SPL[0].hi]) + ' · 2ND ' + kBlock([SPL[1].lo, SPL[1].hi])] : []),
          ],
        ],
        ['PPT', [pptText().toUpperCase()]],
        ['LEGS', legLines()],
        ['A-G', X.ag.length ? X.ag.map(a => a.toUpperCase()) : ['NONE']],
      ],
      boxTitle: 'THREATS · ROE',
      sop: [
        ...roeLines({ name: K.name, open: open(), floor: S.floor, ceil: S.ceil, kind: X.kind }, false),
        ...nearRows()
          .slice(0, 3)
          .map(t => t.name.toUpperCase() + (t.n > 1 ? ' ×' + t.n : '') + ' ' + (t.rng / KM_NM).toFixed(0) + 'NM'),
      ],
      empty: 'NO THREAT NEAR THE BOX',
    };
  }
  function classicData() {
    const pm = playMin();
    return {
      head: X.kind + ' · KILL BOX ' + K.name + ' · ' + (open() ? 'OPEN' : 'CLOSED'),
      rowsHead: 'TARGET · SEARCH · THREATS',
      title: X.me.name + ' · ' + X.me.n + '× ' + X.me.ac,
      sub: 'TOT ' + hm(X.tot) + ' · STPT ' + X.sd.map(s => s.n).join(', ') + ' · INTEL AS OF ' + hm(X.now),
      box: [
        ['BOX', K.name, kBlock([S.floor, S.ceil]) + ' ft'],
        [
          'DATUM',
          T ? kpFull(DT.p) : '--',
          T ? (DT.moving ? 'moving ' + h3(toMag(DT.hdg, DT.p.x, DT.p.y)) + '°' : 'stationary') : 'no intel',
        ],
        ['PATTERN', PNAME[PAT.kind], Math.round(patMin()) + ' min · ' + srchKcas() + ' KCAS'],
        [
          'PLAYTIME',
          pm == null ? '--' : Math.round(pm) + ' min',
          (playWhy() == 'vul' ? 'S&D window' : 'fuel') + ' · end ' + hm(endT()),
          pm != null && patMin() > pm,
        ],
      ],
      warn: cardChecks().map(c => c[0]),
      rows: [
        ['TARGET', T ? uName(T) + (T.name.startsWith(T.cat) ? '' : ' · ' + T.cat) : 'none'],
        ['AREA', T ? ((2 * DT.a) / KM_NM).toFixed(0) + ' × ' + ((2 * DT.b) / KM_NM).toFixed(0) + ' NM' : '--'],
        ['SPACING', S.sp.toFixed(1) + ' NM · legs ' + S.leg.toFixed(1) + ' NM'],
        ...kpRows(),
        ['LENGTH', (PAT.km / KM_NM).toFixed(0) + ' NM · ' + Math.round(PAT.legs) + ' legs'],
        ...(SPL
          ? [
              ['LEAD', kBlock([SPL[0].lo, SPL[0].hi])],
              ['2ND', kBlock([SPL[1].lo, SPL[1].hi])],
            ]
          : []),
        ['PPT', pptText()],
        ...(X.ag.length ? X.ag.map((a, i) => [i ? '' : 'A-G', a]) : [['A-G', 'none', true]]),
        ...nearRows()
          .slice(0, 4)
          .map(t => [
            t.kind == 'sam' ? 'SAM' : 'AAA',
            t.name + (t.n > 1 ? ' ×' + t.n : '') + ' · ' + (t.rng / KM_NM).toFixed(0) + ' NM',
            t.kind == 'sam',
          ]),
      ],
      calls: roeLines({ name: K.name, open: open(), floor: S.floor, ceil: S.ceil, kind: X.kind }, true),
      px: null,
    };
  }
  let CL = null;
  async function snapPlan(AR) {
    if (!deps.snap) return null;
    if (pend) await pend; // the map is being opened for the page
    // the card is fitted to its zoom (the box or the pattern), not to the view of the page
    if (!M) {
      failed = false;
      await ensureMap();
      if (!M) return null;
    }
    M.map.invalidateSize();
    paint();
    const S0 = spec(S.zoom),
      pts = S0.filter(s => s.t == 'poly' && s.fit !== false).flatMap(s => s.pts),
      p = await snapMap(M, deps, pts.length ? pts : K.poly, AR, false, [
        K.poly[0],
        { x: K.poly[0].x + 10 * KM_NM, y: K.poly[0].y },
      ]);
    return p ? { img: p.img, coast: p.coast, nm: p.nm, ...p.names, ...toPx(S0, p.px, p.nm) } : null;
  }
  function drawCard(k) {
    const c = document.createElement('canvas');
    if (k == 'map') {
      c.width = AAC_W;
      c.height = AAC_H;
      drawAACard(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), CL || classicData());
    } else {
      c.width = SC_W;
      c.height = SC_H;
      if (k == 'combo') drawSmartCombined(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), comboData());
      else drawSmartAar(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), smartData());
    }
    return c;
  }
  const cardName = k =>
    (k == 'map' ? 'Interdiction · ' : k == 'combo' ? 'Smart · Mission · ' : 'Smart · Interdiction · ') + X.me.name;
  // ---- the Smart mission (beta.94): the kill box and the search as the module, the datum as the target, the clouds against the floor, the ROE / SOP
  let COMBO = null;
  async function comboLoad() {
    try {
      COMBO = deps.combo ? await deps.combo() : null;
    } catch (e) {
      COMBO = null;
    }
  }
  function comboData() {
    const D = smartData(),
      B = COMBO || {},
      W0 = B.wx ? wxAtTarget(B.wx, S.floor) : null,
      // the floor of the box under the clouds: the targets are seen from it
      check = !W0
        ? null
        : W0.base == null
          ? { label: 'NO CLOUD ✓' }
          : W0.base > S.floor
            ? { label: 'BASE ' + kft(W0.base) + ' OVER THE FLOOR ✓' }
            : { label: 'BASE ' + kft(W0.base) + ' UNDER THE FLOOR', bad: true },
      bl = h => ((D.blocks.find(b => b[0] == h) || [])[1] || []).map(r => (Array.isArray(r) ? r[0] : r)),
      red = bl('CHECK');
    return {
      title: 'MISSION · ' + X.kind,
      right: D.right,
      key: D.key,
      mod: {
        kind: 'aa',
        label: 'KILL BOX ' + K.name,
        plan: D.plan,
        lines: [...bl('SEARCH'), ...bl('PPT'), ...bl('A-G')],
        line: D.legend,
      },
      tgt: null,
      sam: {
        label: 'DATUM',
        name: T ? kpFull(DT.p) : 'NONE',
        text: [
          ...bl('TARGET'),
          ...nearRows()
            .slice(0, 3)
            .map(t => t.name.toUpperCase() + (t.n > 1 ? ' ×' + t.n : '') + ' ' + (t.rng / KM_NM).toFixed(0) + 'NM'),
        ],
        sketch: false,
      },
      wx: W0,
      windLabel: 'WIND ' + kft(S.floor),
      check,
      roe: B.roe || null,
      wxLabel: 'WEATHER',
      last: [bl('LEGS').slice(0, 2).join(' · '), red.join(' · ')],
    };
  }
  async function ready(pic = true) {
    compute();
    if (!X || !X.ok) return false;
    await guns();
    await comboLoad();
    CL = classicData();
    if (pic) {
      const B = aaBox(CL);
      try {
        CL.px = await busyRun('Preparing the Interdiction cards…', () => snapPlan(B.w / B.h));
      } catch (e) {
        CL.px = null;
      }
    }
    return true;
  }
  async function addCard(btn) {
    if (!deps.kbAdd) return;
    if (btn) btn.disabled = true;
    try {
      if (!(await ready())) return deps.toast('Interdiction card: ' + (X ? X.why : 'no flight'), true);
    } finally {
      if (btn) btn.disabled = false;
    }
    await addCards(deps, KINDS, drawCard, cardName, 'Add Interdiction cards to the Kneeboard', 'intcardkinds', [
      'smart',
      'map',
    ]);
  }
  async function allCards() {
    if (!(await ready())) return [];
    return allOf(KINDS, drawCard, cardName, 'Interdiction');
  }

  return {
    root,
    canCard: () => (compute(), !!(X && X.ok)),
    addCard,
    allCards,
    render: () => {
      shown = true;
      update();
    },
    refresh: () => {
      if (shown) update();
    },
    leave: () => {
      shown = false;
      detachMap();
    },
    usable: () => {
      const c = deps.ctx();
      return !!(c && c.ok);
    },
    roeNow,
    dtcAuto,
    // the DTC holds the kill box lines of now (AUTO > KILL BOX of the Map page dims)
    dtcSame: () => {
      compute();
      try {
        return !!(X && X.ok && deps.dtcSame && deps.dtcSame(linesOf()));
      } catch (e) {
        return false;
      }
    },
    // Display > Interdiction of the Map page
    overlay: o => {
      compute();
      if (!X || !X.ok) return false;
      if (!o.map._inR) {
        o.map.createPane('inP').style.zIndex = 470;
        o.map._inR = o.L.canvas({ pane: 'inP' });
      }
      layers(o.L, o.map, o.WL);
      return true;
    },
    // for the tests
    plan: () => (
      compute(),
      X && X.ok
        ? {
            S,
            box: K.name,
            size: K.size,
            bn: BN,
            kps: patKps(),
            poly: K.poly,
            sd: X.sd[0],
            open: open(),
            pat: PAT.kind,
            km: PAT.km,
            min: patMin(),
            play: playMin(),
            datum: T && T.id,
            dp: DT && DT.p,
            fr: T && T.fr,
            units: U.map(u => ({
              id: u.id,
              spotted: u.spotted,
              st: u.st,
              moving: u.e.moving,
              cross: u.cross && [u.cross.into, hm(u.cross.t)],
              axis: Math.round((u.e.axis + 360) % 360),
              ab: [+u.e.a.toFixed(1), +u.e.b.toFixed(1)],
              ch: u.cross && Math.round(u.cross.hdg),
            })),
            out: OU.map(u => ({ id: u.id, st: u.st, cross: u.cross && [u.cross.into, hm(u.cross.t)] })),
            near: nearRows().map(r => [r.name, r.n]),
            split: SPL ? SPL.length : 0,
            off: ['sp', 'leg'].filter(slOff),
            checks: checks(),
            lines: linesOf().parts.map(p => [p[0], p[2].length]),
            alts: A,
          }
        : { why: X ? X.why : 'no ctx' }
    ),
    // the shapes on the map (for the tests): kind, '-' when not on the map, the side of a symbol
    spec: () => {
      compute();
      return X && X.ok
        ? spec(S.zoom)
            .filter(s => s.map !== false)
            .map(s => s.t + (s.side ? ':' + s.side : ''))
        : [];
    },
    smart: () => (compute(), X && X.ok ? smartData() : null),
    cardCanvas: async k => ((await ready(k == 'map')) ? drawCard(k || 'smart') : null),
    _test: o => {
      if (o.ctx) deps.ctx = o.ctx;
      if ('fuel' in o) FU = o.fuel;
      if ('base' in o) WXB = o.base;
      if ('gunElev' in o) deps.gunElev = o.gunElev;
      if (o.roeSet) deps.roeSet = o.roeSet;
    },
  };
}
