// @ts-check
// A-G > TASMO: the attack of a ship by the flight chosen (core/tasmo.js). The page as the DEAD page (core/deadpage.js): the target (the ship, its group, spotted
// or not: the area of uncertainty), the weapon of the load (an anti-ship missile and its options; with a Maverick or bombs the attack is planned on A-G >
// Pop-up), the altitudes, the map or the profile, the steps; the shot, the nav offsets (OA1 the launch, OA2 the radar acquisition or the descent, from
// the steerpoint of the route nearest to the ship) and the ship as the Harpoon steerpoint 90 in the DTC, the checks. The cards: Smart TASMO and the
// classic card with the map. Display > TASMO on the Map page. One list of shapes for the map and the cards (core/aakit.js).
// deps: {esc, toast, confirm, ctx() -> X, mis() -> Promise<Misdata table | null>, toLL, attach, detach, snap, kbAdd, openMode(mode, {x, y}) -> {label, nm, man} | null,
//   nearTarget({x, y}) -> {label, nm} | null, cyclePlan, planMode,
//   dtc {open(), has(sec), setOA(key, v), setTarget(key, t)}}
// X: {ok, why, me {key, name, n, ac, pkgNo, tag}, wps, task {n, x, y, t0}, ships [{id, x, y, name, cat, rng, low, det, detAir, spotted, boat, d, grp}],
//   friends [{x, y, name}] (the friendly ships),
//   weapons [{id, name, n, rngKm, kind: 'asm' | 'mav' | 'bomb'}], radar (NM), target (ship id)}
import { stickCols } from './stick.js';
import { kcas, spdHtml, mslHtml } from './airspeed.js';
import { oaHeld } from './pageppt.js';
import {
  tasmoPlan,
  defaultDist,
  tasmoSteps,
  horizonNm,
  altForHorizon,
  misKey,
  missileKt,
  isHarpoon,
  seekerNm,
  areaNm,
  missilePath,
  POP_NM,
  hpnWpt,
  hpnLaunch,
  HPN_MIN_FT,
  HPN_PITCH,
  defaultWpt,
  bolWarn,
  inTheWay,
  minNm,
  KM_NM,
  MANPADS_FT,
  LOW_FT,
} from './tasmo.js';
import { rmax } from '../bmsdata/missiledata.js';
import { timed } from './sead.js';
import { mapKeep } from './mapkeep.js';
import { SC_W, SC_H } from './smartcard.js';
import { drawSmartAar } from './smartaar.js';
import { drawSmartCombined } from './smartcombo.js';
import { wxAtTarget } from './smartwx.js';
import { drawAACard, aaBox, AAC_W, AAC_H } from './aacard.js';
import { busyRun } from './busy.js';
import { drawLeaflet, toPx, toInk, snapMap, addCards, allOf } from './aakit.js';
import { lightMap } from './mapink.js';

const COL = {
  sam: '#e5484d',
  hor: '#f0b040',
  me: '#3ddc84',
  msl: '#38bdf8',
  acq: '#b07cff',
  unc: '#c9d1d9',
  ship: '#ff6b6b',
};
const KINDS = [
  ['combo', 'Smart mission'], // beta.94 (user): the combined card, as SEAD, DEAD, DCA, OCA, QRA
  ['smart', 'Smart TASMO'],
  ['map', 'With the map'],
];
const FT_NM = 6076.12,
  PFL = ['Map filters', 'No filters', 'Plan', 'Plan + PPT']; // the button of the filters of the map (as DEAD)
const fmt = v => (v == null || !isFinite(v) ? '--' : Math.round(v).toLocaleString('en-US').replace(/,/g, ' '));
const hm = t => {
  const m = Math.floor((t || 0) / 60000);
  return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};
const h3 = d => String(Math.round(((d % 360) + 360) % 360) || 360).padStart(3, '0');
const brg = (a, b) => (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI;
const nmOf = (a, b) => Math.hypot(b.x - a.x, b.y - a.y) / KM_NM;

export function createTasmoPage(deps) {
  const { esc } = deps,
    root = document.createElement('div');
  root.id = 'wptasmo';
  let st = { f: {}, view: 'map' },
    X = null,
    S = null, // the choices for the flight
    ship = null,
    W = null, // the weapon
    G = null, // the geometry: {from, near, cruise, gs, tot, rmax, src}
    P = null, // the plan (an anti-ship missile)
    H = null, // the Harpoon waypoint of RBL (TGT-TO-WPT): {p, leg, path, turn0, turnW, warn, brg, rng}
    MIS = undefined,
    M = null,
    pend = null,
    failed = false,
    fit = true,
    fitKey = '',
    shown = false;
  try {
    const o = JSON.parse(sessionStorage.getItem('tasmo1') || 'null');
    if (o && typeof o == 'object' && o.f) st = { ...st, ...o };
  } catch (e) {
    /* none */
  }
  const save = () => {
    try {
      sessionStorage.setItem('tasmo1', JSON.stringify(st));
    } catch (e) {
      /* none */
    }
  };
  const loadMis = () => {
    if (MIS !== undefined || !deps.mis) return;
    MIS = null;
    Promise.resolve(deps.mis())
      .then(t => {
        MIS = t || null;
        if (shown) update();
      })
      .catch(() => {});
  };

  // ---- the numbers
  // the seeker and the search area of the missile (the Harpoon options): RBL its area (LARGE grows with the range), BOL the enable range, LOS none
  const area = () => (P ? areaNm(S.area, S.dist) : 0);
  const mode = () => (hpn() ? S.mode : 'rbl');
  const seeker = () => seekerNm(mode(), P.path || S.dist, mode() == 'rbl' ? area() : 0, P.enable);
  function compute() {
    X = deps.ctx();
    P = G = W = H = ship = null;
    if (!X || !X.ok) return;
    // the flight: its ship and its weapon; the choices of each weapon kept apart (f.by[weapon id]; an older store had them on f)
    const f = st.f[X.me.key] || {};
    ship = X.ships.find(s => s.id == f.ship) || X.ships.find(s => s.id == X.target) || X.ships[0] || null;
    W =
      X.weapons.find(w => w.id == f.wpn) ||
      X.weapons.find(w => w.kind == 'asm') ||
      X.weapons.find(w => w.kind == 'mav') ||
      X.weapons[0] ||
      null;
    if (!ship) return;
    const raw = (f.by ? W && f.by[W.id] : f) || {};
    const w = timed(X.wps),
      at = w.find(p => p.n == X.task.n) || w[w.length - 1],
      prev = w.find(p => p.n == X.task.n - 1) || w[0],
      cruise = Math.round((prev.z || at.z || 0) * 10) || 20000,
      legNm = nmOf(prev, at),
      legH = (at.arr - (prev.dep > prev.arr ? prev.dep : prev.arr)) / 3600000,
      gs = legH > 0 ? Math.max(250, Math.min(700, legNm / legH)) : 480,
      // the steerpoint of the route nearest to the ship (not the take-off nor the landing): the OAs and their numbers
      near = w
        .filter(p => p.act != 1 && p.act != 7 && p.n <= 24)
        .reduce((a, p) => (!a || nmOf(p, ship) < nmOf(a, ship) ? p : a), null);
    G = { from: prev, at, near, cruise, gs, tot: at.arr };
    S = {
      // the Harpoon: 1,500 ft by default, over the 1,000 ft of AIRCRAFT TOO LOW
      alt: Math.max(200, Math.min(40000, +raw.alt || (W && isHarpoon(W.name) ? 1500 : 500))),
      dist: +raw.dist || 0,
      n: Math.max(1, Math.min(6, +raw.n || 2)),
      mode: raw.mode || '',
      area: raw.area || 'LARGE',
      prio: raw.prio || 'NORM',
      fly: raw.fly || 'LOW',
      term: raw.term || 'POP',
      wpt: raw.wpt ? 1 : 0, // RBL: the Harpoon waypoint on
      wbrg: +raw.wbrg || 0, // its true bearing from the ship (0: the default)
      wrng: +raw.wrng || 0, // its range from the ship (NM; 0: the default)
      en: +raw.en || 0, // BOL: the enable range (0: from the plan)
      ds: +raw.ds || 0, // BOL: the destruct range (0: from the plan)
      kt: +raw.kt || 0, // the speed of the run to the launch and of the launch (kt true; 0: the speed of the route to the target)
    };
    G.kt = S.kt || Math.round(gs / 10) * 10;
    if (!W || W.kind != 'asm') return;
    S.n = Math.min(S.n, Math.max(1, Math.min(6, W.n))); // the missiles of the aircraft
    // the range: the Misdata of the missile at the launch altitude (else the range of the campaign)
    const m = MIS && MIS[misKey(W.name)],
      r = m && m.range ? rmax(m, S.alt, G.kt * 1.68781, 0) : null;
    G.rmax = r ? r / FT_NM : W.rngKm / KM_NM;
    G.src = r ? 'Misdata' : 'the campaign';
    if (!S.dist) S.dist = defaultDist(ship, S.alt, G.rmax);
    const po = {
      ship,
      from: prev,
      cruise,
      alt: S.alt,
      dist: S.dist,
      rmax: G.rmax,
      radar: X.radar,
      tot: at.arr,
      gs: G.kt,
      mslKt: missileKt(W.name),
      n: S.n,
    };
    P = tasmoPlan(po);
    if (!S.mode) S.mode = P.mode;
    // BOL: the enable and destruct ranges of the pilot (else those of the plan)
    if (S.en) P.enable = S.en;
    if (S.ds) P.destruct = S.ds;
    // RBL: the waypoint; the missile flies through it (the range, the time of flight)
    if (hpn() && S.mode == 'rbl' && S.wpt) {
      const sk = seekerNm('rbl', S.dist, area(), 0),
        d = defaultWpt(ship, P.launch, sk);
      if (!S.wbrg) S.wbrg = d.brg;
      if (!S.wrng) S.wrng = d.rng;
      H = {
        ...hpnWpt({ ship, launch: P.launch, brg: S.wbrg, rng: S.wrng, seek: sk, alt: S.alt }),
        brg: S.wbrg,
        rng: S.wrng,
      };
      const en = P.enable,
        ds = P.destruct;
      P = { ...tasmoPlan({ ...po, path: H.path }), enable: en, destruct: ds };
    }
  }
  // a choice: the ship and the weapon for the flight, the rest for the weapon (each missile keeps its own choices). A new ship: the distance, the mode,
  // the BOL ranges and the waypoint again, for every weapon
  const set = (k, v) => {
    const f0 = st.f[X.me.key] || {},
      by = { ...(f0.by || {}) },
      f = { ship: ship && ship.id, wpn: W && W.id, by };
    if (W && !(k == 'ship' || k == 'wpn')) by[W.id] = { ...S, [k]: v, ...(k == 'alt' ? { dist: 0 } : {}) };
    else if (W && !by[W.id]) by[W.id] = { ...S };
    if (k == 'ship') {
      f.ship = v;
      Object.keys(by).forEach(id => (by[id] = { ...by[id], dist: 0, mode: '', en: 0, ds: 0, wbrg: 0, wrng: 0 }));
    }
    if (k == 'wpn') f.wpn = v;
    st.f[X.me.key] = f;
    save();
  };
  const hpn = () => !!W && isHarpoon(W.name);
  // the nearest launch: the descent of the missile and its seeker on before the ship (an estimate)
  const nearest = () => minNm(mode(), S.alt, mode() == 'rbl' ? area() : 0, P.enable);
  const grp = () => X.ships.filter(s => s !== ship && nmOf(s, ship) <= 10);
  const threats = () => X.ships.filter(s => s.rng > 0 && !s.boat && (s === ship || nmOf(s, ship) <= 60));
  const boats = () => X.ships.filter(s => s.boat && s !== ship && nmOf(s, ship) <= 80);
  // all the checks: the plan, the patrol boats near the way in
  function checks() {
    const C = P ? [...P.warn] : [];
    if (P && H) C.push(...H.warn);
    if (P && hpn()) C.push(...hpnLaunch(S.alt, G.kt).W);
    // the descent: from the cruise at the descent point to the launch altitude, level before the launch (PITCH TOO GREAT over a 22° dive)
    const dd = P && descDeg();
    if (dd != null && dd > -HPN_PITCH[0])
      C.push([
        'The descent to the launch altitude takes ' +
          Math.round(dd) +
          '° (from ' +
          fmt(G.cruise) +
          ' ft in ' +
          (P.desc.nm - S.dist).toFixed(0) +
          ' NM): start it earlier, and be level at the launch (PITCH TOO GREAT over a ' +
          -HPN_PITCH[0] +
          '° dive).',
        'y',
      ]);
    if (P && hpn() && mode() == 'rbl' && P.U > area())
      C.push([
        'The area of the ship (±' +
          P.U +
          ' NM) is larger than the search area of the seeker (±' +
          area() +
          ' NM): spot the ship, or BOL.',
        'y',
      ]);
    if (P && hpn() && mode() == 'bol') C.push(...bolWarn(P.enable, P.destruct, S.dist, P.U));
    if (P && S.dist < nearest())
      C.push([
        'Too near: the missile needs about ' +
          nearest() +
          ' NM to descend from ' +
          fmt(S.alt) +
          ' ft and turn on its seeker before the ship (an estimate).',
        true,
      ]);
    // LOS and BOL fly the bearing: the first ship that the seeker finds is the target
    if (P && hpn() && mode() != 'rbl')
      inTheWay(P.launch, ship, [...X.ships, ...(X.friends || []).map(f => ({ ...f, friend: true }))]).forEach(s =>
        C.push([
          (s.friend ? 'Friendly ship ' : '') +
            s.name +
            ' is on the line of the missile, before ' +
            ship.name +
            ': in ' +
            mode().toUpperCase() +
            ' the seeker can take it first.',
          !!s.friend || mode() == 'los',
        ])
      );
    if (W && W.kind != 'asm')
      C.push([W.name + ': the attack is planned in A-G > Pop-up or HADB (the ship as the target).', false]);
    if (!W) C.push(['No anti-ship weapon, Maverick or bomb in the load of the flight.', true]);
    const way = P ? [G.from, P.desc || P.launch, P.launch] : [G.from, ship];
    boats().forEach(b => {
      const d = Math.min(...way.slice(1).map((p, i) => segNm(way[i], p, b)));
      if (d < b.low / KM_NM + 3 && (P ? S.alt : G.cruise) < MANPADS_FT)
        C.push([
          b.name +
            ' (MANPADS ' +
            (b.low / KM_NM).toFixed(0) +
            ' NM) ' +
            d.toFixed(0) +
            ' NM from your way in: keep above ' +
            fmt(MANPADS_FT) +
            ' ft or away.',
          false,
        ]);
    });
    return C;
  }
  const segNm = (a, b, p) => {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      l = dx * dx + dy * dy,
      k = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
    return Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y) / KM_NM;
  };

  // ---- the shapes (the map, the classic card, the Smart card)
  function spec() {
    const lab = (p, text, col, ink) => ({ t: 'label', p, text, col, ink: ink || false }),
      U = ship.spotted ? 3 : 40,
      O = [];
    threats().forEach(s => {
      O.push({ t: 'ring', c: s, r: s.rng, col: COL.sam, w: 2, ink: { red: true, w: 1.5, dash: [] } });
      if (s.low > 0 && s.low < s.rng)
        O.push({ t: 'ring', c: s, r: s.low, col: COL.sam, w: 1.5, dash: [6, 5], ink: { red: true, dash: [3, 3] } });
    });
    boats().forEach(b =>
      O.push({ t: 'ring', c: b, r: b.low, col: COL.sam, w: 1.2, dash: [3, 4], ink: { red: true, dash: [2, 3] } })
    );
    O.push({ t: 'ring', c: ship, r: U * KM_NM, col: COL.unc, w: 1.5, dash: [3, 3], ink: { dash: [2, 3] } });
    if (P)
      O.push({
        t: 'ring',
        c: ship,
        r: horizonNm(S.alt) * KM_NM,
        col: COL.hor,
        w: 1.5,
        dash: [8, 6],
        ink: { dash: [5, 4] },
      });
    X.ships
      .filter(s => s === ship || nmOf(s, ship) <= 60)
      .forEach(s =>
        O.push({
          t: 'dot',
          p: s,
          col: s === ship ? COL.ship : COL.sam,
          k: 'tri',
          ink: s === ship ? { label: s.name.toUpperCase(), bold: true } : {},
        })
      );
    O.push(
      lab(ship, ship.name + (ship.spotted ? ' · spotted ±3 NM' : ' · NOT SPOTTED ±40 NM') + ' · HPN STPT 90', COL.ship)
    );
    if (!P) {
      O.push({ t: 'poly', pts: [G.from, ship], col: COL.me, w: 2, dash: [6, 6], ink: { dash: [4, 3] } });
      return O;
    }
    const path = [G.from, ...(P.desc ? [P.desc] : []), P.launch];
    O.push({ t: 'poly', pts: path, col: COL.me, w: 2.5, fit: false, ink: { w: 2 } });
    O.push({ t: 'poly', pts: [P.desc || P.launch, P.launch], col: COL.me, w: 2.5, ink: { w: 2 } });
    O.push({
      t: 'poly',
      pts: H ? [P.launch, H.p, ship] : [P.launch, ship],
      col: COL.msl,
      w: 2,
      dash: [7, 5],
      ink: { dash: [5, 3] },
    });
    // the seeker on the last leg: from the waypoint, else on the line of the launch
    const dir = H ? { x: (H.p.x - ship.x) / (H.rng * KM_NM), y: (H.p.y - ship.y) / (H.rng * KM_NM) } : P.axis,
      sk = Math.min(seeker(), H ? H.rng : seeker()),
      on = { x: ship.x + dir.x * sk * KM_NM, y: ship.y + dir.y * sk * KM_NM };
    if (H) {
      O.push({ t: 'dot', p: H.p, col: COL.msl, k: 'sq', ink: { label: 'HPN WPT', bold: true } });
      O.push(lab(H.p, 'HPN WPT · TBRG ' + h3(H.brg) + '° · RNG ' + H.rng + ' NM', COL.msl));
    }
    if (mode() == 'rbl') {
      O.push({ t: 'ring', c: ship, r: area() * KM_NM, col: COL.msl, w: 1.5, dash: [2, 4], ink: { dash: [1, 3] } });
      O.push(
        lab(
          { x: ship.x - area() * KM_NM * 0.7, y: ship.y - area() * KM_NM * 0.7 },
          'SEARCH ' + S.area + ' ≈' + area() + ' NM · ' + S.prio,
          COL.msl
        )
      );
    } else if (mode() == 'bol') {
      // the bearing only: the seeker on at the enable range, the missile on until the destruct range
      const end = { x: P.launch.x - P.axis.x * P.destruct * KM_NM, y: P.launch.y - P.axis.y * P.destruct * KM_NM };
      O.push({ t: 'poly', pts: [ship, end], col: COL.msl, w: 1.2, dash: [2, 5], fit: false, ink: { dash: [1, 3] } });
      O.push({ t: 'dot', p: end, col: COL.msl, k: 'sq', ink: { label: 'DESTRUCT' } });
      O.push(lab(end, 'DESTRUCT · ' + P.destruct + ' NM', COL.msl));
    }
    if (mode() != 'los') {
      O.push({ t: 'dot', p: on, col: COL.msl, k: 'dot', ink: { label: 'SEEKER ON' } });
      O.push(lab(on, 'SEEKER ON' + (mode() == 'bol' ? ' · enable ' + P.enable + ' NM' : ' ≈'), COL.msl));
    }
    O.push({
      t: 'dot',
      p: P.launch,
      col: COL.me,
      k: 'dot',
      ink: { label: 'LAUNCH ' + S.dist + 'NM ' + hm(P.tLaunch), bold: true },
    });
    O.push(lab(P.launch, 'LAUNCH · OA1 · ' + S.dist + ' NM · ' + hm(P.tLaunch), COL.me));
    if (P.desc) {
      O.push({ t: 'dot', p: P.desc, col: COL.me, k: 'sq', ink: { label: 'DESCEND ' + hm(P.tDesc) } });
      O.push(lab(P.desc, 'DESCEND' + (oa2Acq() ? '' : ' · OA2') + ' · ' + hm(P.tDesc), COL.me));
    }
    if (P.acq) {
      O.push({ t: 'dot', p: P.acq, col: COL.acq, k: 'dot', ink: { label: 'RADAR ' + P.acq.nm.toFixed(0) + 'NM' } });
      O.push(
        lab(P.acq, 'RADAR ACQUISITION' + (oa2Acq() ? ' · OA2' : '') + ' · ≈' + P.acq.nm.toFixed(0) + ' NM', COL.acq)
      );
    }
    return O;
  }
  const layers = (L, map, WL) => drawLeaflet(L, map._tsR, WL, deps.toLL, spec(), esc, lightMap(map));

  // ---- the profile, in the look of the vertical envelope of the attack pages (core/weaponspage.js): one colour a phase, rounded turns, the points
  // marked, OA1 / OA2 as triangles, the target as a diamond. The altitude on a square-root scale (the low altitudes readable over 70 NM).
  const PHT = {
    cruise: ['Cruise · low run', '#34d399', ''],
    descent: ['Descent', '#fbbf24', ''],
    fly: ['Missile fly-out', '#38bdf8', ''],
    search: ['Seeker on: search', '#38bdf8', '6 4'],
    term: ['Terminal', '#e879f9', ''],
    hor: ['Radar horizon of the ship (shaded: it sees you)', '#f0b040', '2 4'],
    sam: ['SAM', '#ff5d5d', '5 4'],
  };
  // a polyline with its corners rounded (a quadratic curve on each corner, r px at most)
  const smooth = (P, r = 18) => {
    if (P.length < 3 || !r) return 'M' + P.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
    let d = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
    for (let i = 1; i < P.length - 1; i++) {
      const [a, b, c] = [P[i - 1], P[i], P[i + 1]],
        l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1,
        k1 = Math.min(r, l1 / 2) / l1,
        k2 = Math.min(r, l2 / 2) / l2;
      d += ` L${(b[0] - (b[0] - a[0]) * k1).toFixed(1)} ${(b[1] - (b[1] - a[1]) * k1).toFixed(1)} Q${b[0].toFixed(1)} ${b[1].toFixed(1)} ${(b[0] + (c[0] - b[0]) * k2).toFixed(1)} ${(b[1] + (c[1] - b[1]) * k2).toFixed(1)}`;
    }
    const z = P[P.length - 1];
    return d + ` L${z[0].toFixed(1)} ${z[1].toFixed(1)}`;
  };
  // the part of a path [[NM, ft]] (NM from the ship, going down) between two distances
  const cut = (L, from, to) => {
    const at = d => {
      for (let i = 1; i < L.length; i++)
        if (L[i][0] <= d) {
          const [a, b] = [L[i - 1], L[i]],
            k = a[0] == b[0] ? 0 : (a[0] - d) / (a[0] - b[0]);
          return [d, a[1] + (b[1] - a[1]) * k];
        }
      return L[L.length - 1];
    };
    return [at(from), ...L.filter(p => p[0] < from && p[0] > to), at(to)];
  };
  function profile() {
    const w = 860,
      h = 300,
      Dm =
        Math.ceil(Math.max(S.dist * 1.3, (P.desc ? P.desc.nm : 0) + 8, (P.acq ? P.acq.nm : 0) + 8, P.ring + 8) / 10) *
        10,
      Am = Math.max(G.cruise, S.alt, 5000) * 1.3,
      x = d => 40 + (1 - d / Dm) * (w - 72),
      y = a => h - 22 - Math.sqrt(Math.max(0, a) / Am) * (h - 40),
      xy = L => L.map(([d, a]) => [x(d), y(a)]),
      path = (L, k, wd = 2.6) =>
        `<path d="${smooth(xy(L))}" fill="none" stroke="${PHT[k][1]}" stroke-width="${wd}"${PHT[k][2] ? ` stroke-dasharray="${PHT[k][2]}"` : ''}/>`,
      det = Math.min(Dm, (ship.detAir || ship.det || 0) / KM_NM),
      curve = D => Array.from({ length: 61 }, (_, i) => (i / 60) * D).map(d => [d, Math.min(Am, altForHorizon(d))]),
      down = Math.max(2, (G.cruise - S.alt) / 1500), // the descent: about 1 NM a 1,500 ft
      d0 = P.desc ? P.desc.nm : Math.max(S.dist + down, S.dist + 2),
      me = [
        [Dm, G.cruise],
        [d0, G.cruise],
        [Math.max(S.dist + 0.5, d0 - down), S.alt],
        [S.dist, S.alt],
      ],
      // the missile on the NM it has to go (through the waypoint), drawn at its distance from the ship
      pl = P.path,
      term = !hpn() ? 'SKIM' : mode() == 'los' ? 'POP' : S.term,
      msl = missilePath({
        dist: pl,
        alt: S.alt,
        fly: hpn() && mode() != 'los' ? S.fly : 'LOW',
        term,
        mode: mode(),
        enable: P.enable,
        wpt: H ? H.leg : 0,
      }),
      shipD = g => {
        if (!H || g <= H.rng) return g;
        const f = Math.min(1, (pl - g) / H.leg),
          q = { x: P.launch.x + (H.p.x - P.launch.x) * f, y: P.launch.y + (H.p.y - P.launch.y) * f };
        return nmOf(q, ship);
      },
      // the points of a part of the flight, every NM on the leg to the waypoint (its distance from the ship is not straight)
      mcut = (a, b) => {
        const L = cut(msl, a, b),
          o = [];
        L.forEach((p, i) => {
          if (i && H && L[i - 1][0] > H.rng)
            for (let g = L[i - 1][0] - 1; g > Math.max(p[0], H.rng); g--)
              o.push([g, L[i - 1][1] + ((p[1] - L[i - 1][1]) * (L[i - 1][0] - g)) / (L[i - 1][0] - p[0] || 1)]);
          o.push(p);
        });
        return o.map(([g, a2]) => [shipD(g), a2]);
      },
      tm = term == 'POP' ? POP_NM : 1,
      sk = Math.max(tm, Math.min(pl - 0.5, seeker())),
      altAt = d => cut(msl, d, d)[0][1],
      dot = (d, a, c, r = 4) => `<circle cx="${x(d).toFixed(1)}" cy="${y(a).toFixed(1)}" r="${r}" fill="${c}"/>`,
      tri = (d, a, t) =>
        `<path d="M${x(d).toFixed(1)} ${(y(a) - 7).toFixed(1)} l5.5 12 h-11z" fill="#a78bfa" stroke="#111" stroke-width="1.5"><title>${t}</title></path>`,
      tx = (d, a, t, dx = 6, dy = -8, c = '#9aa8b8', anc = 'start') =>
        `<text x="${(x(d) + dx).toFixed(1)}" y="${(y(a) + dy).toFixed(1)}" fill="${c}" text-anchor="${anc}">${esc(t)}</text>`,
      ticks = [500, 2000, 5000, 10000, 20000, 30000, 40000].filter(a => a < Am),
      ringHi = (ship.rng || 0) / KM_NM,
      ringLo = (ship.low || 0) / KM_NM,
      sam = (nm, a0, a1, t) =>
        nm > 0
          ? `<rect x="${x(Math.min(Dm, nm)).toFixed(1)}" y="${y(a1).toFixed(1)}" width="${(x(0) - x(Math.min(Dm, nm))).toFixed(1)}" height="${(y(a0) - y(a1)).toFixed(1)}" rx="8" fill="#ff5d5d" fill-opacity=".1" stroke="#ff5d5d" stroke-dasharray="5 4"/><text x="${(x(Math.min(Dm, nm)) + 6).toFixed(1)}" y="${(y(a1) + 13).toFixed(1)}" fill="#ff9d9d">${esc(t)}</text>`
          : '',
      flyEnd = sk;
    return `<div class="wpvs"><svg viewBox="0 0 ${w} ${h}" class="wpv tsprof" data-wide role="img" aria-label="The profile of the attack">
      <rect width="${w}" height="${h}" rx="6" fill="#0f1419"/><path d="M0 ${y(0)} H${w}" stroke="#2a3441"/>
      <g stroke="#2a3441" stroke-dasharray="2 4" fill="#8b98a8" font-size="9" font-family="system-ui,sans-serif">${ticks.map(a => `<path d="M0 ${y(a).toFixed(1)} H${w}"/><text x="3" y="${(y(a) - 2).toFixed(1)}" stroke="none">${fmt(a)}</text>`).join('')}${Array.from(
        { length: Dm / 10 },
        (_, i) => (i + 1) * 10
      )
        .map(d => `<text x="${x(d).toFixed(1)}" y="${h - 6}" stroke="none" text-anchor="middle">${d} NM</text>`)
        .join('')}</g>
      <g font-size="10" font-family="system-ui,sans-serif">${
        ringLo > 0 && ringLo < ringHi
          ? sam(ringLo, 0, Math.min(Am, LOW_FT), 'SAM low ' + ringLo.toFixed(0) + ' NM') +
            sam(ringHi, LOW_FT, Am / 1.04, 'SAM ' + ringHi.toFixed(0) + ' NM')
          : sam(ringHi, 0, Am / 1.04, 'SAM ' + ringHi.toFixed(0) + ' NM')
      }</g>
      <polygon points="${xy([[0, Am], ...curve(det), [det, Am]])
        .map(p => p.join(','))
        .join(' ')}" fill="#f0b040" fill-opacity=".07"/>
      <path d="${smooth(xy(curve(Dm)), 0)}" fill="none" stroke="${PHT.hor[1]}" stroke-width="1.4" stroke-dasharray="${PHT.hor[2]}"/>
      ${mode() == 'rbl' ? `<rect x="${x(Math.min(Dm, area())).toFixed(1)}" y="${(y(0) - 6).toFixed(1)}" width="${(x(0) - x(Math.min(Dm, area()))).toFixed(1)}" height="6" fill="#38bdf8" fill-opacity=".35"><title>The search area</title></rect>` : ''}
      <rect x="${x(Math.min(Dm, P.U)).toFixed(1)}" y="${(y(0) + 1).toFixed(1)}" width="${(x(0) - x(Math.min(Dm, P.U))).toFixed(1)}" height="5" fill="#c9d1d9" fill-opacity=".35"><title>The area of the ship</title></rect>
      ${path(me.slice(0, 2), 'cruise')}${path(me.slice(1, 3), 'descent')}${path(me.slice(2), 'cruise')}
      ${path(mcut(pl, flyEnd), 'fly')}${path(mcut(sk, tm), 'search')}${path(mcut(tm, 0), 'term')}
      ${P.desc ? dot(d0, G.cruise, PHT.descent[1]) : ''}${dot(shipD(sk), altAt(sk), '#38bdf8')}${dot(tm, altAt(tm), PHT.term[1])}
      ${H ? `<path d="M${x(shipD(H.rng)).toFixed(1)} ${(y(altAt(H.rng)) - 6).toFixed(1)} l6 6 l-6 6 l-6 -6z" fill="none" stroke="#38bdf8" stroke-width="2"><title>HPN WPT</title></path>` : ''}
      ${oa2Acq() ? tri(P.acq.nm, P.acq.alt, 'OA2') : P.desc ? tri(d0, G.cruise, 'OA2') : ''}${tri(S.dist, S.alt, 'OA1')}
      <path d="M${x(0)} ${y(0) - 6} l6 6 l-6 6 l-6 -6z" fill="#fff" stroke="#111" stroke-width="1.5"/>
      <g font-size="10" font-family="system-ui,sans-serif">
        ${P.desc ? tx(d0, G.cruise, 'DESCEND ' + d0.toFixed(0) + ' NM' + (oa2Acq() ? '' : ' · OA2'), 6, -8, PHT.descent[1]) : ''}
        ${tx(S.dist, S.alt, 'LAUNCH · OA1 · ' + S.dist + ' NM · ' + fmt(S.alt) + ' FT', 8, -12, '#34d399')}
        ${P.acq ? dot(P.acq.nm, P.acq.alt, COL.acq) + tx(P.acq.nm, P.acq.alt, 'RADAR ≈' + P.acq.nm.toFixed(0) + ' NM' + (oa2Acq() ? ' · OA2' : ''), 6, 16, COL.acq) : ''}
        ${tx(shipD(sk), altAt(sk), 'SEEKER ON ≈' + sk.toFixed(0) + ' NM', -6, -6, '#38bdf8', 'end')}
        ${tx(tm, altAt(tm), term + (term == 'POP' ? ' ' + POP_NM + ' NM' : ''), -4, -16, PHT.term[1], 'end')}
        ${H ? tx(shipD(H.rng), altAt(H.rng), 'HPN WPT · ' + H.rng + ' NM', 0, -26, '#38bdf8', 'middle') : ''}
        ${tx(0, 0, 'TGT ±' + P.U, -10, -10, '#e6edf3', 'end')}
      </g></svg></div><div class="wleg">${['cruise', 'descent', 'fly', 'search', 'term', 'hor', 'sam']
        .map(
          k =>
            `<span><svg width="26" height="8" aria-hidden="true"><path d="M0 4H26" stroke="${PHT[k][1]}" stroke-width="3"${PHT[k][2] ? ` stroke-dasharray="${PHT[k][2]}"` : ''}/></svg>${PHT[k][0]}</span>`
        )
        .join('')}</div>`;
  }

  // ---- the page
  const kv = (a, b, c) => `<span>${a}</span><b${c ? ` class="${c}"` : ''}>${b}</b>`;
  const seg = (k, opts, c) =>
    `<span class="seg">${opts.map(([v, l, t]) => `<button type="button" class="${String(c) === String(v) ? 'on' : ''}" data-tsset="${k}" data-v="${v}"${t ? ` title="${esc(t)}"` : ''}>${l}</button>`).join('')}</span>`;
  const row = (l, c) => `<div class="wrow"><label>${l}</label>${c}</div>`;
  const slr = (k, lab, r, v, txt, bad) =>
    `<div class="slr${bad ? ' bad' : ''}"><label>${lab}</label><input type="range" min="${r[0]}" max="${r[1]}" step="${r[2]}" value="${v}" data-tssl="${k}"><em data-tse="${k}">${txt}</em></div>`;
  function build() {
    if (!X || !X.ok || !ship) {
      root.innerHTML = `<div class="wcard sdnone fx${X && X.mis ? ' wlow' : ''}"><h3>TASMO</h3><p class="hint">${esc(X && !X.ok ? X.why : 'No enemy ship near the task of the flight.')}</p></div>`;
      return;
    }
    root.innerHTML = `<div class="wpg sdg dg ts"><div class="wpl sdl"><div class="wcard" id="tstg"></div><div class="wcard" id="tswp"></div><div class="wcard" id="tsal"></div></div>
      <div class="wpc wstick"><div class="wcard"><div class="wh"><h3 id="tsph">${st.view == 'map' ? 'Horizontal plan' : 'Profile'}</h3><span class="seg sdvw">${[
        ['map', 'Map'],
        ['prof', 'Profile'],
      ]
        .map(([v, l]) => `<button type="button" class="${st.view == v ? 'on' : ''}" data-tsview="${v}">${l}</button>`)
        .join(
          ''
        )}</span><span style="flex:1"></span><button class="btn g" type="button" data-tsfit>Fit view</button><button class="btn g" type="button" style="min-width:104px" data-tspf>Map filters</button></div>
      <div id="tsmapw"${st.view == 'map' ? '' : ' hidden'}><div id="tsmap" class="wmapbox"></div><div class="wleg" id="tsleg"></div></div><div id="tsprof"${st.view == 'prof' ? '' : ' hidden'}></div></div></div>
      <div class="wpr"><div class="wcard" id="tssh"></div><div class="wcard" id="tsoa"></div><div id="tswn"></div><div class="wcard" id="tsstp"></div></div></div>`;
    wire();
    stickCols(root);
  }
  function update() {
    if (!shown) return;
    compute();
    if (!root.querySelector('.ts') || !X || !X.ok || !ship) {
      build();
      if (!X || !X.ok || !ship) return detachMap(true);
      const pf = root.querySelector('[data-tspf]');
      if (pf) pf.textContent = PFL[deps.planMode ? deps.planMode() : 0];
    }
    const q = s => /** @type {HTMLElement} */ (root.querySelector(s));
    const fk = X.me.key + ':' + ship.id;
    if (fk != fitKey) {
      fitKey = fk;
      fit = true;
    }
    q('#tstg').innerHTML = target();
    q('#tswp').innerHTML = weapon();
    q('#tsal').innerHTML = alts();
    q('#tsleg').innerHTML = legend();
    live();
  }
  // the checks in one card: red (the plan fails or a limit of the game), yellow (a risk to know), grey (a note)
  const checksHtml = () => {
    const C = checks();
    return C.length
      ? `<div class="wcard${C.some(c => c[1] === true) ? ' sdpb' : ''}"><h3>Checks</h3>${C.map(([t, l]) => `<p class="tsck ${l === true ? 'wbad' : l == 'y' ? 'sdw' : 'hint'}">${esc(t)}</p>`).join('')}</div>`
      : '';
  };
  // the parts that a slider changes: drawn again while it moves (not the sliders themselves)
  function live() {
    const q = s => /** @type {HTMLElement} */ (root.querySelector(s));
    q('#tsstp').innerHTML = stepsHtml();
    q('#tssh').innerHTML = shot();
    q('#tsoa').innerHTML = oaHtml();
    oaSync();
    q('#tswn').innerHTML = checksHtml();
    q('#tsprof').innerHTML = P ? profile() : '<p class="hint">The profile needs an anti-ship missile.</p>';
    if (P) {
      const ak = q('#tsalkv'),
        ds = /** @type {HTMLInputElement|null} */ (root.querySelector('[data-tssl="dist"]'));
      if (ak) ak.innerHTML = altKv();
      root.querySelectorAll('[data-tse]').forEach(e => {
        const k = /** @type {HTMLElement} */ (e).dataset.tse;
        e.innerHTML = slTxt(k);
        e.closest('.slr').classList.toggle('bad', slBad(k));
      });
      if (ds && document.activeElement !== ds) {
        ds.max = String(Math.max(10, Math.ceil(G.rmax + 10)));
        ds.value = String(S.dist);
      }
    }
    paint();
  }
  function target() {
    const g = grp(),
      U = ship.spotted ? 3 : 40;
    return `<div class="wh"><h3>Target</h3><span style="flex:1"></span><select data-tsship aria-label="Ship">${X.ships
      .map(
        s =>
          `<option value="${esc(s.id)}"${s === ship ? ' selected' : ''}>${esc(s.name)} · ${s.d.toFixed(0)} NM${s.spotted ? '' : ' · not spotted'}</option>`
      )
      .join(
        ''
      )}</select></div><div class="kv">${kv('GROUP', g.length ? esc(ship.name) + ' + ' + g.length + ' (within 10 NM)' : 'alone')}${kv('SAM', ship.rng > 0 ? (ship.rng / KM_NM).toFixed(0) + ' NM (' + ship.rng + ' km)' + (ship.low > 0 ? ' · low ' + (ship.low / KM_NM).toFixed(0) + ' NM' : '') : ship.boat ? 'MANPADS ' + (ship.low / KM_NM).toFixed(0) + ' NM under ' + fmt(MANPADS_FT) + ' ft' : 'none', ship.rng > 0 ? 'wbad' : '')}${kv('RADAR', ship.detAir || ship.det ? 'detects at ' + ((ship.detAir || ship.det) / KM_NM).toFixed(0) + ' NM' + (ship.det ? ' (low ' + (ship.det / KM_NM).toFixed(0) + ')' : '') : '--')}${kv('POSITION', ship.spotted ? 'spotted · ±' + U + ' NM' : 'NOT SPOTTED · ±' + U + ' NM', ship.spotted ? '' : 'wbad')}</div><p class="hint wnote">The ship can be anywhere in this area.</p>`;
  }
  function weapon() {
    const sel = `<select data-tswpn aria-label="Weapon">${X.weapons
      .map(
        w =>
          `<option value="${esc(String(w.id))}"${w === W ? ' selected' : ''}>${esc(w.name)} ×${w.n}${w.kind == 'asm' ? '' : w.kind == 'mav' ? ' · Maverick' : ' · bomb'}</option>`
      )
      .join('')}</select>`;
    if (!W)
      return `<h3>Weapon</h3><p class="wbad">No anti-ship weapon, Maverick or bomb in the load of ${esc(X.me.name)}.</p>`;
    if (W.kind != 'asm')
      return `<div class="wh"><h3>Weapon</h3><span style="flex:1"></span>${sel}</div><p class="hint">${esc(W.name)}: the attack is planned in A-G > Pop-up or HADB, the ship as the target (sea level). This page keeps the ship, its rings, its radar horizon and the times.</p><div class="ddbtns"><button class="btn" type="button" data-tspop>Attack in A-G &gt; Pop-up</button><button class="btn g" type="button" data-tshadb>HADB</button></div>`;
    const h = hpn();
    return `<div class="wh"><h3>Weapon</h3><span style="flex:1"></span>${sel}</div><div class="kv">${kv('RANGE', G.rmax.toFixed(0) + ' NM at ' + fmt(S.alt) + ' ft (' + esc(G.src) + ')')}${kv('SPEED', '≈ ' + missileKt(W.name) + ' kt')}</div>${
      h
        ? row(
            'Mode',
            seg(
              'mode',
              [
                ['rbl', 'RBL', 'Range and bearing: on the position of the ship (STPT 90 or the SPI)'],
                ['bol', 'BOL', 'Bearing only: the seeker on at the enable range, no search area'],
                ['los', 'LOS', 'Line of sight'],
              ],
              S.mode
            )
          ) +
          (S.mode == 'rbl'
            ? row(
                'Search area',
                seg(
                  'area',
                  [
                    ['LARGE', 'LARGE', 'Grows with the range: the default'],
                    ['MED', 'MED'],
                    ['SMALL', 'SMALL'],
                  ],
                  S.area
                )
              ) +
              (S.area == 'LARGE'
                ? row(
                    'Priority',
                    seg(
                      'prio',
                      ['NORM', 'NEAR', 'FAR', 'LEFT', 'RIGHT'].map(v => [v, v]),
                      S.prio
                    )
                  )
                : '') +
              row(
                'Waypoint',
                seg(
                  'wpt',
                  [
                    [0, 'OFF'],
                    [1, 'ON', 'TGT-TO-WPT: the missile flies to the waypoint, then turns to the ship (on STPT 90)'],
                  ],
                  S.wpt
                )
              ) +
              (H
                ? slr('wbrg', 'WPT bearing', [0, 355, 5], H.brg % 360, slTxt('wbrg'), slBad('wbrg')) +
                  slr('wrng', 'WPT range', [3, 60, 1], H.rng, slTxt('wrng'), slBad('wrng'))
                : '')
            : S.mode == 'bol'
              ? slr('en', 'ENBL', [1, 99, 1], P.enable, slTxt('en'), slBad('en')) +
                slr('ds', 'DSTR', [1, 99, 1], P.destruct, slTxt('ds'), slBad('ds'))
              : '') +
          (S.mode == 'los'
            ? '<p class="hint wnote">LOS: no options. Fly wings level to the ship for 40 s after PWR ON; the seeker turns on shortly after the launch.</p>'
            : row(
                'Fly-out',
                seg(
                  'fly',
                  [
                    ['LOW', 'LOW'],
                    ['HIGH', 'HIGH', 'High to 10 NM, the waypoint or the enable range'],
                  ],
                  S.fly
                )
              ) +
              row(
                'Terminal',
                seg(
                  'term',
                  [
                    ['POP', 'POP'],
                    ['SKIM', 'SKIM'],
                  ],
                  S.term
                )
              ))
        : ''
    }${row(
      'Missiles',
      seg(
        'n',
        Array.from({ length: Math.max(1, Math.min(6, W.n)) }, (_, i) => [i + 1, String(i + 1)]),
        S.n
      )
    )}`;
  }
  function alts() {
    if (!P)
      return `<h3>Altitude · speed</h3><div class="kv">${kv('CRUISE', fmt(G.cruise) + ' ft · ' + kcas(G.gs, G.cruise) + ' KCAS')}${kv('RADAR HORIZON', horizonNm(G.cruise).toFixed(0) + ' NM at the cruise')}</div>`;
    return `<h3>Altitude · speed</h3>${slr('alt', 'Launch altitude', [200, 35000, 100], S.alt, mslHtml(fmt(S.alt) + ' ft'), slBad('alt'))}${slr('dist', 'Launch distance', [5, Math.max(10, Math.ceil(G.rmax + 10)), 1], S.dist, S.dist + ' NM', bad())}${slr('kt', 'Launch speed', [250, 700, 10], G.kt, slTxt('kt'), slBad('kt'))}<div class="kv" id="tsalkv">${altKv()}</div>`;
  }
  const bad = () => P.reach < 0 || P.samRed || S.dist < nearest();
  // the angle of the descent from the descent point to the launch (°), or null without one
  const descDeg = () =>
    P && P.desc && P.desc.nm > S.dist
      ? (Math.atan((G.cruise - S.alt) / ((P.desc.nm - S.dist) * FT_NM)) * 180) / Math.PI
      : null;
  const machOf = () => hpnLaunch(S.alt, G.kt).mach;
  // the sliders: their text and when they are red (the checks of the Dash-34 alerts)
  const slTxt = k =>
    k == 'alt'
      ? mslHtml(fmt(S.alt) + ' ft')
      : k == 'dist'
        ? S.dist + ' NM'
        : k == 'kt'
          ? spdHtml(G.kt, S.alt)
          : k == 'wbrg'
            ? h3(H ? H.brg : S.wbrg) + '° T'
            : k == 'en'
              ? P.enable + ' NM'
              : k == 'ds'
                ? P.destruct + ' NM'
                : (H ? H.rng : S.wrng) + ' NM';
  const slBad = k =>
    k == 'dist'
      ? bad()
      : k == 'wrng'
        ? !!(H && H.warn.some(w => w[1] === true && /RANGE TOO SMALL/.test(w[0])))
        : k == 'wbrg'
          ? !!(H && H.warn.some(w => w[1] === true && /WPT TOO CLOSE/.test(w[0])))
          : k == 'en' || k == 'ds'
            ? bolWarn(P.enable, P.destruct, S.dist, P.U).some(w => w[1] === true)
            : k == 'alt'
              ? hpn() && S.alt <= HPN_MIN_FT
              : k == 'kt'
                ? hpn() && hpnLaunch(S.alt, G.kt).W.some(w => /MACH/.test(w[0]))
                : false;
  const altKv = () =>
    kv('LAUNCH', 'Mach ' + machOf().toFixed(2)) +
    kv('CRUISE', fmt(G.cruise) + ' ft · ' + kcas(G.gs, G.cruise) + ' KCAS') +
    kv(
      'RADAR HORIZON',
      horizonNm(S.alt).toFixed(0) +
        ' NM at ' +
        fmt(S.alt) +
        ' ft · ' +
        horizonNm(G.cruise).toFixed(0) +
        ' at the cruise'
    ) +
    (S.alt < LOW_FT ? kv('UNDER 5,000 FT', 'the low ring and the low detection of the ship') : '');
  // the options of the WPN page, short (the cards)
  const wpnTxt = () =>
    S.mode.toUpperCase() +
    (S.mode == 'rbl'
      ? ' · ' +
        S.area +
        (S.area == 'LARGE' ? ' · ' + S.prio : '') +
        (H ? ' · WPT ' + h3(H.brg) + '°/' + H.rng + 'NM' : '')
      : S.mode == 'bol'
        ? ' · ENBL ' + P.enable + ' · DSTR ' + P.destruct
        : '');
  const launchTxt = () => S.dist + ' NM · ' + fmt(S.alt) + ' ft · heading ' + h3(brg(P.launch, ship));
  const stepOpt = () => ({
    ...S,
    enable: P.enable,
    destruct: P.destruct,
    wpt: H ? { brg: H.brg, rng: H.rng } : null,
    rmax: G.rmax,
    hdg: h3(brg(P.launch, ship)),
  });
  function stepsHtml() {
    if (!P)
      return `<h3>Steps</h3><p class="hint">With ${esc(W ? W.name : 'no weapon')} the steps are those of the attack page.</p>`;
    const T = {
        Descent: P.tDesc,
        Radar: P.tAcq,
        Power: P.tLaunch - (mode() == 'los' ? 60000 : 300000), // PWR ON: 5 min before the launch (LOS: 1 min, the 40 s wings level)
        Launch: P.tLaunch,
        After: P.tLaunch + P.tof,
      },
      L = tasmoSteps(W.name, stepOpt(), P, launchTxt());
    return `<h3>Steps · ${esc(W.name)}${hpn() ? ' · ' + S.mode.toUpperCase() : ''}</h3><ol class="ddsteps">${L.map(([a, b]) => `<li><b>${T[a] ? hm(T[a]) + ' ' : ''}${esc(a)}</b> · ${esc(b)}</li>`).join('')}</ol>`;
  }
  function shot() {
    if (!P) return `<h3>Shot</h3><p class="hint">No anti-ship missile chosen.</p>`;
    return `<h3>Shot · ${S.n}× ${esc(W.name)}</h3><div class="kv">${kv('LAUNCH', hm(P.tLaunch) + ' · ' + launchTxt(), P.samRed || P.reach < 0 ? 'wbad' : 'sdme')}${H ? kv('HPN WPT', 'TGT-TO-WPT · TGT 90 · TBRG ' + h3(H.brg) + '° · RNG ' + H.rng.toFixed(1) + ' NM · the missile flies ' + P.path.toFixed(0) + ' NM', H.warn.some(w => w[1] === true) ? 'wbad' : '') : ''}${kv('RANGE', G.rmax.toFixed(0) + ' NM · ' + (P.reach >= 0 ? P.reach.toFixed(0) + ' NM to spare' : 'SHORT by ' + (-P.reach).toFixed(0) + ' NM'), P.reach < 0 ? 'wbad' : '')}${kv('FLIGHT TIME', '≈ ' + (P.tof / 60000).toFixed(1) + ' min')}${kv('IMPACT', hm(P.tLaunch + P.tof) + ' · the time of STPT ' + X.task.n)}${kv('SAM MARGIN', (P.margin >= 0 ? '+' : '−') + Math.abs(P.margin).toFixed(0) + ' NM ' + (P.margin >= 0 ? 'outside' : 'INSIDE') + ' the ' + (P.ringLow ? 'low ' : '') + 'ring' + (P.margin < 0 && !P.samRed ? ' (the area of the ship)' : ''), P.samRed ? 'wbad' : P.margin < 0 ? 'sdw' : 'sdok')}${hpn() ? kv('MACH', machOf().toFixed(2) + ' at the launch (' + kcas(G.kt, S.alt) + ' KCAS' + (S.kt ? '' : ', the speed of the route') + ')', slBad('kt') ? 'wbad' : '') : ''}${kv('SEEN', P.hidden ? 'no: under the horizon (' + P.seen.toFixed(0) + ' NM)' : 'yes, from ' + P.seen.toFixed(0) + ' NM', P.hidden ? 'sdok' : 'sdw')}${hpn() && S.mode == 'bol' ? kv('BOL', 'ENBL ' + P.enable + ' NM · DSTR ' + P.destruct + ' NM') : ''}${hpn() && S.mode == 'los' ? kv('LOS', 'wings level 40 s after PWR ON · heading ' + h3(brg(P.launch, ship))) : ''}${P.acq ? kv('RADAR', '≈ ' + P.acq.nm.toFixed(0) + ' NM at ' + fmt(P.acq.alt) + ' ft (the range of the radar of the aircraft, the horizon)') : ''}</div>`;
  }
  // the nav offsets from the steerpoint of the route nearest to the ship: OA1 the launch, OA2 the radar acquisition (not spotted) or the descent
  const oa2Acq = () => !!(P && P.acq && P.acq.nm > S.dist); // the radar acquisition before the launch: OA2 (else the descent)
  function oas() {
    if (!P || !G.near) return [];
    const o = [['OA1', 'Launch', P.launch, S.alt]],
      p2 = oa2Acq()
        ? ['OA2', 'Radar acquisition', P.acq, P.acq.alt]
        : P.desc
          ? ['OA2', 'Descent', P.desc, G.cruise]
          : null;
    if (p2) o.push(p2);
    return o.map(([k, l, p, el]) => ({
      k: k + '-' + G.near.n,
      l,
      brg: Math.round(((brg(G.near, p) % 360) + 360) % 360) || 360,
      rngFt: Math.round(nmOf(G.near, p) * FT_NM),
      nm: nmOf(G.near, p),
      el: Math.round(el),
    }));
  }
  // Write OA: dimmed when the DTC already holds the rows (1.4.0-beta.78)
  function oaSync() {
    const b = root && root.querySelector('[data-tsoa]'),
      O = b ? oas() : [];
    if (b)
      b.classList.toggle(
        'nil',
        !!O.length &&
          !!deps.dtc.getOA &&
          oaHeld(
            deps.dtc.getOA,
            O.map(o => [o.k, [o.brg, o.rngFt, o.el].join(',')])
          )
      );
  }
  function oaHtml() {
    const O = oas();
    return `<h3>Nav offsets · STPT ${G.near ? G.near.n : '--'}</h3>${O.length ? `<table class="oat"><tr><th>OA</th><th>Point</th><th>Bearing</th><th>Range</th><th>Elev MSL</th></tr>${O.map(o => `<tr><td>${o.k}</td><td>${o.l}</td><td>${h3(o.brg)}° T</td><td>${o.nm.toFixed(1)} NM</td><td>${fmt(o.el)}</td></tr>`).join('')}</table>` : '<p class="hint">No point for an offset.</p>'}<div class="ddbtns"><button class="btn" type="button" data-tsoa${O.length ? '' : ' disabled'}>Write OA1 / OA2</button><button class="btn" type="button" data-tshpn title="The ship (the centre of its area) as the Harpoon target, steerpoint 90 of the DTC">Write HPN STPT 90</button></div>`;
  }
  function legend() {
    const it = (c, t, d) =>
      `<span><i style="border-top:2px ${d ? 'dashed' : 'solid'} ${c};width:18px;display:inline-block;vertical-align:middle;margin-right:4px"></i>${t}</span>`;
    return [
      it(COL.sam, 'SAM'),
      it(COL.sam, 'LOW / MANPADS (patrol boats, under ' + fmt(MANPADS_FT) + ' ft)', true),
      it(COL.hor, 'RADAR HORIZON (launch altitude)', true),
      it(COL.unc, 'POSITION ±NM', true),
      it(COL.me, 'YOU'),
      it(COL.msl, 'MISSILE', true),
    ].join(' ');
  }
  function wire() {
    root.onclick = e => {
      const t = /** @type {HTMLElement} */ (e.target),
        b = /** @type {HTMLElement|null} */ (t.closest('[data-tsset]'));
      if (b && X && X.ok) {
        set(b.dataset.tsset, ['n', 'wpt'].includes(b.dataset.tsset) ? +b.dataset.v : b.dataset.v);
        update();
      }
      const v = /** @type {HTMLElement|null} */ (t.closest('[data-tsview]'));
      if (v) {
        st.view = v.dataset.tsview;
        save();
        root.querySelectorAll('[data-tsview]').forEach(x => x.classList.toggle('on', x === v));
        root.querySelector('#tsmapw').toggleAttribute('hidden', st.view != 'map');
        root.querySelector('#tsprof').toggleAttribute('hidden', st.view != 'prof');
        root.querySelector('#tsph').textContent = st.view == 'map' ? 'Horizontal plan' : 'Profile';
        if (st.view == 'map') paint();
      }
      const pf = /** @type {HTMLElement|null} */ (t.closest('[data-tspf]'));
      if (pf && deps.cyclePlan) {
        pf.textContent = PFL[deps.cyclePlan()];
        paint();
      }
      if (t.closest('[data-tsfit]') && M) {
        fit = true;
        paint();
      }
      if (t.closest('[data-tsoa]')) writeOA();
      if (t.closest('[data-tshpn]')) writeHpn();
      if (t.closest('[data-tspop]')) attack('popup');
      if (t.closest('[data-tshadb]')) attack('hadb');
    };
    root.onchange = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (i.dataset.tsship != null) set('ship', i.value);
      else if (i.dataset.tswpn != null) set('wpn', i.value);
      else if (i.dataset.tssl) set(i.dataset.tssl, +i.value);
      else return;
      update();
    };
    // the sliders in real time: the plan drawn again at each frame while one moves
    let raf = 0;
    root.oninput = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (!i.dataset || !i.dataset.tssl || !X || !X.ok) return;
      set(i.dataset.tssl, +i.value);
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          compute();
          if (X && X.ok && ship) live();
        });
    };
  }

  // ---- the map
  const VK = mapKeep();
  async function ensureMap() {
    const box = root.querySelector('#tsmap');
    if (!box || !deps.attach) return (failed = true);
    const o = await deps.attach(box);
    if (!o) return (failed = true);
    if (!o.map._tsR) {
      o.map.createPane('tsP').style.zIndex = 470;
      o.map._tsR = o.L.canvas({ pane: 'tsP' });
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
  function paint() {
    if (!X || !X.ok || !ship || st.view != 'map') return;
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
    if (fit && b.length) {
      fit = false;
      try {
        map.invalidateSize();
        map.fitBounds(L.latLngBounds(b), { padding: [30, 30], animate: false });
        VK.fitted(map);
      } catch (e) {
        /* none */
      }
    }
  }

  // ---- the DTC
  async function writeOA() {
    const O = oas();
    if (!O.length) return;
    if (deps.dtc.open && !deps.dtc.open()) return deps.toast('No DTC: open one first.', true);
    if (!deps.dtc.has('NAV OFFSETS')) return deps.toast('This DTC has no NAV OFFSETS section.', true);
    if (
      !(await deps.confirm(
        'Write on STPT ' +
          G.near.n +
          ':\n\n' +
          O.map(
            o => o.k + ' = ' + o.l.toLowerCase() + ': ' + o.brg + '°, ' + o.nm.toFixed(1) + ' NM, ' + o.el + ' ft MSL'
          ).join('\n')
      ))
    )
      return;
    O.forEach(o => deps.dtc.setOA(o.k, [o.brg, o.rngFt, o.el].join(',')));
    deps.toast(O.map(o => o.k).join(' and ') + ' written to the DTC.');
    oaSync();
  }
  async function writeHpn() {
    if (deps.dtc.open && !deps.dtc.open()) return deps.toast('No DTC: open one first.', true);
    if (
      !(await deps.confirm(
        'Write ' +
          ship.name +
          ' (the centre of its area, ±' +
          (ship.spotted ? 3 : 40) +
          ' NM) as the Harpoon target, steerpoint 90?'
      ))
    )
      return;
    deps.dtc.setTarget('target_89', shipTgt());
    deps.toast(ship.name + ' written as STPT 90.');
  }
  // the ship (the centre of its area, sea level) as a target of the DTC; target_N = STPT N + 1
  const shipTgt = () => ({ n: ship.y * 3280.84, e: ship.x * 3280.84, elv: 0, name: ship.name });
  const tgt99 = () => deps.dtc.setTarget('target_98', shipTgt());
  // A-G > Pop-up or HADB on the ship: its steerpoint chosen as the target (no steerpoint within 10 NM: the ship written as STPT 99 first, on a yes)
  async function attack(m) {
    if (!deps.openMode) return;
    if (deps.nearTarget && !deps.nearTarget(ship)) {
      if (deps.dtc.open && !deps.dtc.open()) return deps.toast('No DTC: open one first.', true);
      if (
        !(await deps.confirm(
          'No steerpoint within 10 NM of ' +
            ship.name +
            '. Write the ship (the centre of its area) as the target, steerpoint 99?'
        ))
      )
        return;
      tgt99();
    }
    const a = deps.openMode(m, ship);
    deps.toast(
      a
        ? 'Target: ' + a.label + (a.man ? ' (Manual entry: type the offsets in the DED)' : '')
        : 'No steerpoint within 10 NM of ' + ship.name + '.',
      !a
    );
  }

  // ---- the cards
  function smartData() {
    const w = W ? W.name : 'no weapon',
      red = checks().filter(c => c[1] === true),
      O = oas();
    return {
      title: 'TASMO · ' + (P ? misKey(w) + (hpn() ? ' · ' + S.mode.toUpperCase() : '') : w.toUpperCase()),
      right: X.me.tag,
      key: [
        ['TARGET', ship.name.toUpperCase()],
        ['STPT', 'HPN 90'],
        ['LAUNCH', P ? S.dist + ' NM' : '--'],
        ['ALT', P ? fmt(S.alt) + ' FT' : '--'],
        ['TOT', hm(G.tot)],
        ['TOF', P ? (P.tof / 60000).toFixed(1) + ' MIN' : '--'],
        ['SAM', ship.rng > 0 ? (ship.rng / KM_NM).toFixed(0) + ' NM' : 'NONE', ship.rng > 0],
        ['POSITION', '±' + (ship.spotted ? 3 : 40) + ' NM', !ship.spotted],
      ],
      plan: toInk(spec(), { coast: true }), // the coast: user, beta.93
      legend:
        (ship.spotted ? 'SPOTTED' : 'NOT SPOTTED') +
        ' · RADAR HORIZON ' +
        horizonNm(P ? S.alt : G.cruise).toFixed(0) +
        'NM · STPT ' +
        (G.near ? G.near.n : '--'),
      blocks: [
        ...(red.length ? [['CHECK', red.map(r => [r[0].toUpperCase(), true])]] : []),
        [
          'TIMES',
          P
            ? [
                ...(P.tDesc ? ['DESCEND ' + hm(P.tDesc)] : []),
                ...(P.tAcq ? ['RADAR ' + hm(P.tAcq)] : []),
                'LAUNCH ' + hm(P.tLaunch) + ' · IMPACT ' + hm(P.tLaunch + P.tof),
              ]
            : ['TOT ' + hm(G.tot)],
        ],
        ...(P && hpn()
          ? [['WPN', [wpnTxt(), (S.mode == 'los' ? '' : S.fly + ' · ' + S.term + ' · ') + S.n + ' MSL']]]
          : []),
        ...(P
          ? [
              [
                'PROFILE',
                [
                  (P.desc ? 'DESCEND ' + P.desc.nm.toFixed(0) + 'NM · ' : '') + fmt(S.alt) + 'FT',
                  P.hidden ? 'UNDER THE HORIZON ' + P.seen.toFixed(0) + 'NM' : 'SEEN FROM ' + P.seen.toFixed(0) + 'NM',
                ],
              ],
            ]
          : W
            ? [['PROFILE', ['ATTACK: A-G > POP-UP']]]
            : []),
        ...(P && P.acq ? [['RADAR', ['SEA ≈' + P.acq.nm.toFixed(0) + 'NM · AREA ±' + P.U + 'NM']]] : []),
        ...(O.length
          ? [['OA', O.map(o => o.k + ' ' + o.l.toUpperCase() + ' ' + h3(o.brg) + '/' + o.nm.toFixed(0))]]
          : []),
      ],
      planTitle: 'PLAN',
      boxTitle: 'THREATS',
      sop: [
        ...threats().map(
          s =>
            s.name.toUpperCase() +
            ' SAM ' +
            (s.rng / KM_NM).toFixed(0) +
            'NM' +
            (s.low > 0 ? ' · LOW ' + (s.low / KM_NM).toFixed(0) + 'NM' : '')
        ),
        ...(boats().length
          ? [
              boats().length +
                (boats().length == 1 ? ' PATROL BOAT' : ' PATROL BOATS') +
                ' · MANPADS ' +
                (boats()[0].low / KM_NM).toFixed(0) +
                'NM <' +
                MANPADS_FT / 1000 +
                'K',
            ]
          : []),
      ],
      empty: 'NO SAM NEAR THE SHIP',
    };
  }
  function classicData() {
    const O = oas();
    return {
      head: 'TASMO · ' + (W ? W.name : 'NO WEAPON') + (P && hpn() ? ' · ' + S.mode.toUpperCase() : ''),
      rowsHead: 'SHIP · SHOT · OFFSETS',
      title: X.me.name + ' · ' + X.me.n + '× ' + X.me.ac,
      sub: 'TARGET ' + ship.name + (ship.spotted ? ' · spotted' : ' · NOT SPOTTED') + ' · STPT ' + X.task.n,
      box: [
        [
          'LAUNCH',
          P ? hm(P.tLaunch) : '--',
          P ? S.dist + ' NM · ' + fmt(S.alt) + ' ft' : W ? 'A-G > Pop-up' : 'no weapon for a ship',
        ],
        [
          P ? 'IMPACT' : 'TOT',
          P ? hm(P.tLaunch + P.tof) : hm(G.tot),
          P ? '≈ ' + (P.tof / 60000).toFixed(1) + ' min' : '',
        ],
        [
          'HORIZON',
          horizonNm(P ? S.alt : G.cruise).toFixed(0) + ' NM',
          P ? (P.hidden ? 'hidden at the launch' : 'SEEN at the launch') : '',
        ],
        [
          'SAM',
          ship.rng > 0 ? (ship.rng / KM_NM).toFixed(0) + ' NM' : 'none',
          P ? 'margin ' + P.margin.toFixed(0) + ' NM' : '',
          ship.rng > 0,
        ],
      ],
      warn: checks()
        .filter(c => c[1] === true)
        .map(c => c[0]),
      rows: [
        ['SHIP', ship.name + ' · ±' + (ship.spotted ? 3 : 40) + ' NM'],
        ['GROUP', grp().length ? grp().length + 1 + ' ships' : 'alone'],
        [
          'SAM',
          ship.rng > 0
            ? (ship.rng / KM_NM).toFixed(0) + ' NM' + (ship.low > 0 ? ' · low ' + (ship.low / KM_NM).toFixed(0) : '')
            : 'none',
          ship.rng > 0,
        ],
        ['WEAPON', W ? S.n + '× ' + W.name : '--'],
        ...(P && hpn() ? [['WPN', wpnTxt() + (S.mode == 'los' ? '' : ' · ' + S.fly + ' · ' + S.term)]] : []),
        ...(P && P.desc ? [['DESCEND', hm(P.tDesc) + ' · ' + P.desc.nm.toFixed(0) + ' NM']] : []),
        ...(P && P.acq ? [['RADAR', '≈ ' + P.acq.nm.toFixed(0) + ' NM' + (P.tAcq ? ' · ' + hm(P.tAcq) : '')]] : []),
        ...O.map(o => [o.k, o.l + ' · ' + h3(o.brg) + '° ' + o.nm.toFixed(1) + ' NM · ' + fmt(o.el) + ' ft']),
        ['STPT 90', 'HPN target: the centre of the area'],
      ],
      calls: P
        ? tasmoSteps(W.name, stepOpt(), P, launchTxt()).map(r => r[0] + ': ' + r[1])
        : W
          ? ['The attack: A-G > Pop-up or HADB, the ship as the target']
          : ['No attack: the flight has no weapon for a ship'],
      px: null,
    };
  }
  let CL = null;
  async function snapPlan(AR) {
    if (!deps.snap) return null;
    if (pend) await pend; // the map is being opened for the page
    let keep = !!M;
    if (!M) {
      failed = false;
      await ensureMap();
      if (!M) return null;
      keep = !fit;
    }
    M.map.invalidateSize();
    paint();
    if (keep) keep = VK.moved(M.map); // the view of the pilot; not the one of the page, which is wide: the sides would be cut off the card
    const S0 = spec(),
      R = Math.max(ship.rng / KM_NM, 10),
      pts = [
        ship,
        ...(P ? [P.launch, ...(P.desc ? [P.desc] : [])] : [G.from]),
        { x: ship.x + R * KM_NM, y: ship.y },
        { x: ship.x - R * KM_NM, y: ship.y },
      ],
      p = await snapMap(M, deps, pts, AR, keep, [ship, { x: ship.x + 10 * KM_NM, y: ship.y }]);
    return p ? { img: p.img, coast: p.coast, nm: p.nm, ...p.names, ...toPx(S0, p.px, p.nm) } : null;
  }
  // ---- the Smart mission (beta.94): the plan and the times as the module, the ship as the target, the weather at the attack altitude, the ROE / SOP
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
      alt = P ? S.alt : G.cruise,
      W0 = B.wx ? wxAtTarget(B.wx, alt) : null,
      fl = v => fmt(v) + ' FT',
      check = !W0
        ? null
        : W0.base == null
          ? { label: 'NO CLOUD ✓' }
          : alt < W0.base
            ? { label: fl(alt) + ' UNDER THE BASE ✓' }
            : alt > W0.top
              ? { label: fl(alt) + ' ABOVE THE TOPS' }
              : { label: fl(alt) + ' IN CLOUD', bad: true },
      bl = h => ((D.blocks.find(b => b[0] == h) || [])[1] || []).map(r => (Array.isArray(r) ? r[0] : r)),
      red = bl('CHECK');
    return {
      title: 'MISSION · TASMO',
      right: D.right,
      key: D.key,
      mod: {
        kind: 'aa',
        label: D.title.replace(/^TASMO · /, ''),
        plan: D.plan,
        lines: ['TOT ' + hm(G.tot), ...bl('TIMES').filter(t => t != 'TOT ' + hm(G.tot)), ...bl('PROFILE'), ...bl('OA')],
        line: D.legend,
      },
      tgt: null,
      sam: {
        label: 'TARGET SHIP',
        name: ship.name.toUpperCase(),
        text: D.sop.map(t => t.replace(ship.name.toUpperCase() + ' SAM ', 'SAM ')), // the ship is the title of the box
        sketch: false,
      },
      wx: W0,
      windLabel: 'WIND ' + fmt(alt),
      check,
      roe: B.roe || null,
      wxLabel: 'WEATHER',
      last: [bl('WPN').join(' · '), red.join(' · ')],
    };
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
    (k == 'map' ? 'TASMO · ' : k == 'combo' ? 'Smart · Mission · ' : 'Smart · TASMO · ') + X.me.name;
  async function ready(pic = true) {
    compute();
    if (!X || !X.ok || !ship) return false;
    await comboLoad();
    CL = classicData();
    if (pic) {
      const B = aaBox(CL);
      try {
        CL.px = await busyRun('Preparing the TASMO cards…', () => snapPlan(B.w / B.h));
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
      if (!(await ready())) return deps.toast('TASMO card: ' + (X && !X.ok ? X.why : 'no ship'), true);
    } finally {
      if (btn) btn.disabled = false;
    }
    await addCards(deps, KINDS, drawCard, cardName, 'Add TASMO cards to the Kneeboard', 'tasmocardkinds', [
      'smart',
      'map',
    ]);
  }
  async function allCards() {
    if (!(await ready())) return [];
    return allOf(KINDS, drawCard, cardName, 'TASMO');
  }

  return {
    root,
    canCard: () => (compute(), !!(X && X.ok && ship)),
    addCard,
    allCards,
    render: () => {
      shown = true;
      loadMis();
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
      return !!(c && c.ok && c.ships && c.ships.length);
    },
    // Display > TASMO of the Map page
    overlay: o => {
      loadMis();
      compute();
      if (!X || !X.ok || !ship) return false;
      if (!o.map._tsR) {
        o.map.createPane('tsP').style.zIndex = 470;
        o.map._tsR = o.L.canvas({ pane: 'tsP' });
      }
      layers(o.L, o.map, o.WL);
      return true;
    },
    // for the tests
    plan: () => (
      compute(),
      {
        why: X && !X.ok ? X.why : ship ? '' : 'no ship',
        S,
        G,
        P,
        ship: ship && ship.id,
        wpn: W && W.name,
        checks: X && X.ok && ship ? checks() : [],
        oas: X && X.ok && ship ? oas() : [],
      }
    ),
    smart: () => (compute(), X && X.ok && ship ? smartData() : null),
    cardCanvas: async k => ((await ready(k == 'map')) ? drawCard(k || 'smart') : null),
    _test: o => {
      if (o.ctx) deps.ctx = o.ctx;
      if ('mis' in o) {
        MIS = o.mis;
        deps.mis = null;
      }
    },
  };
}
