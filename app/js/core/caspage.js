// @ts-check
// A-G > CAS (1.5.0-beta.3): the keyhole of a CAS flight (core/cas.js). The page as A-G > Interdiction (core/intpage.js), its layout as the preview of
// 2026-12-20: on the left the situation, the hold and the IP, the attack, the egress and the DTC; the map in the middle with the CAS brief and the ROE
// under it; on the right the key values, the targets, the checks, the friendly units and the threats. The Echo point (E) and the IP are dragged on the
// map. The JTAC of BMS gives no hold, no remarks and no restrictions (BMS Training Manual 27.3): the page plans them, and the CAS brief card has room
// for the 9-line of the JTAC. Display > CAS on the Map page.
// deps: {esc, toast, confirm, ctx() -> X, combo, isEdit, toggleEdit, autoUsed, toLL, attach, detach, snap, kbAdd, cyclePlan, planMode,
//   fuel() -> Promise<{extra lb, rate lb/min} | null>, elev(p {x, y} km) -> Promise<ft | null>, gunElev(points km) -> Promise<ft[] | null>, roeSet(block), autoFront(), addPpt, ppts, pagePpt}
// X: {ok, why, mis, kind, me {key, name, n, ac, tag, pkg}, route [{n, x, y, ft, act, arr, dep}], cas [indices], win [ms, ms], now, tgt {name, cat,
//   veh, x, y, spotted, spot} | null, jtac {id, name, cat, x, y} | null, friends [{id, name, cat, x, y}], enemies [{name, cat, veh, x, y, spot}],
//   threats [{name, x, y, rng (km), kind}], flot, ag [text], gun text, tgp text, lgb}
import D0 from '../data/index.js';
import { toLL as kmLL, fromLL as kmXY, fmtLL } from './mapdata.js';
import { toMag } from './magvar.js';
import {
  casPlan,
  cleanChoices,
  roeLines,
  nineLine,
  checkIn,
  racetrack,
  at,
  brg,
  nm,
  card8,
  n360,
  n180,
  LETTERS,
  JTAC_NM,
  FRI_NM,
  friDist,
  BLOCK_FT,
  CROSS_DEG,
} from './cas.js';
import { mslHtml } from './airspeed.js';
import { kBlock } from './alt.js';
import { gunElev } from './gunelev.js';
import { KM_NM, BUFFER_FT, kft, topOf } from './interdiction.js';
import { pptAct, pptCls, pptLook } from './pageppt.js';
import { mapKeep } from './mapkeep.js';
import { SC_W, SC_H } from './smartcard.js';
import { drawSmartAar } from './smartaar.js';
import { drawSmartCombined } from './smartcombo.js';
import { drawCasBrief } from './casbrief.js';
import { wxAtTarget } from './smartwx.js';
import { drawAACard, aaBox, AAC_W, AAC_H } from './aacard.js';
import { busyRun } from './busy.js';
import { drawLeaflet, toPx, toInk, snapMap, addCards, allOf, hm, h3 } from './aakit.js';
import { lightMap, boxInk } from './mapink.js';

// the colours of the preview (user, 2026-12-20)
const COL = {
  key: '#6b7480', // the keyhole: the rings and the cross (dim)
  keyL: '#3b4554', // the keyhole on a light map (1.5.0-beta.32): a fine dark line, no edge
  letter: '#e5e7eb',
  echo: '#ffd23f', // E and the final attack heading
  hold: '#a3e635', // the IP, the hold, the run-in
  egr: '#22d3ee',
  flot: '#3ddc84',
  fr: '#4f8cff',
  frTx: '#9ec1ff',
  en: '#e5484d',
  sam: '#e5484d',
  aaa: '#f0b040',
  jtac: '#c9a7ff',
  stpt: '#9aa8b8',
};
const KINDS = [
  ['combo', 'Smart mission'],
  ['smart', 'Smart CAS'],
  ['brief', 'CAS brief'],
  ['map', 'With the map'],
];
const PFL = ['Map filters', 'No filters', 'Plan', 'Plan + PPT'];
// the PPT of the page (user, 2026-12-20: ECH, the IP as a PPT, JTA or FRI on the friendly units as a reference). Types of the Ppt.ini of BMS
const PP = {
  ech: { code: 'ECH', re: /echo/i, label: 'Echo point' },
  ip1: { code: 'IP1', re: /initial point/i, label: 'Initial point' },
  jta: { code: 'JTA', re: /jtac/i, label: 'JTAC' },
  fri: { code: 'FRI', re: /friendly/i, label: 'Friendly forces' },
};
const PPK = ['ech', 'ip1', 'jta', 'fri'];
const TGT_NM = 7; // Zoom Target: 7 NM around the Echo
const FIT_FR_NM = 8; // Zoom Keyhole: the friendly units within 8 NM of the Echo in the view
const friTxt = d => friDist(d).replace(/ M$/, ' m');
const fmt = v => (v == null || !isFinite(v) ? '--' : Math.round(v).toLocaleString('en-US').replace(/,/g, ' '));
const pad3 = d => h3(d);
// the name of a unit, short: "22nd Spec Ops Battalion" -> "22nd Spec Ops"
// when our side saw a unit; a fixed SAM that nobody spotted is known all the same
const seenAt = t => (t.spot ? 'SEEN ' + hm(t.spot) : 'KNOWN');
const short = n =>
  String(n || '')
    .replace(/\s*\bBattalion\b/gi, '')
    .replace(/\bBrigade\b/gi, 'Bde')
    .replace(/\bRegiment\b/gi, 'Rgt')
    .replace(/\s+/g, ' ')
    .trim();
// one tooltip a card (the letters and the drags: the tooltip of the map)
const ECHO_TIP =
  'E is the Echo point. Target: the enemy battalion of the CAS, when your side saw it. STPT: the first CAS steerpoint. JTAC: the friendly unit that is the JTAC.';
const HOLD_TIP =
  'The IP is also the hold point. The hold goes out from the IP for the length of Leg. AUTO puts the IP out of the threat rings, near the friendly units, within 30 NM of the JTAC and near your way in. Radial is magnetic.';
const ATK_TIP =
  'AUTO: the final attack heading is parallel to the friendly front near the Echo. The minimum altitude is above the AAA that your side saw. Own: you set the values.';
const MAP_TIP =
  'The keyhole: A north, B east, C south, D west of the Echo point (E), rings every 10 NM. The IP is the hold point, on a letter or on a radial. Drag E or the IP to move them. Yellow: the final attack heading. Lime: the hold and the run-in. Cyan: the egress.';

export function createCasPage(deps) {
  const { esc } = deps,
    root = document.createElement('div');
  root.id = 'wpcas';
  let st = { f: {} },
    X = null,
    S = null, // the choices of the flight
    P = null, // the plan
    FU = {}, // the fuel of each flight: {extra, rate} | null
    EL = { k: '', v: null }, // the elevation of the Echo (ft)
    roeKey = '', // the flight whose block of the ROE this page wrote
    M = null,
    pend = null,
    failed = false,
    fit = true,
    fitKey = '',
    shown = false,
    DRAG = null; // a handle dragged: 'e' | 'ip'
  try {
    const o = JSON.parse(sessionStorage.getItem('cas1') || 'null');
    if (o && typeof o == 'object' && o.f) st = { ...st, ...o };
  } catch (e) {
    /* none */
  }
  const GE = gunElev(() => deps.gunElev);
  const save = () => {
    try {
      sessionStorage.setItem('cas1', JSON.stringify(st));
    } catch (e) {
      /* none */
    }
  };
  const mag = (t, x, y) => toMag(t, x, y);

  // ---- the numbers
  function compute() {
    X = deps.ctx();
    P = null;
    if (!X || !X.ok) return;
    GE.apply(X.threats);
    const raw = st.f[X.me.key] || {};
    S = {
      ...cleanChoices(raw),
      zoom: raw.zoom == 'tgt' ? 'tgt' : 'key',
      ppt: raw.ppt && typeof raw.ppt == 'object' ? raw.ppt : {},
    };
    P = casPlan(X, S, mag);
  }
  const set = (k, v) => {
    const f = { ...(st.f[X.me.key] || {}), [k]: v };
    // the Echo back on a button: not where it was dragged
    if (k == 'echo') Object.assign(f, { ex: null, ey: null });
    // AUTO: the distance and the block of the page again
    if (k == 'hold' && v == 'auto') Object.assign(f, { dist: null, block: null, rad: null });
    if (k == 'hold' && v == 'R' && f.rad == null) f.rad = Math.round(P.radM);
    st.f[X.me.key] = f;
    save();
  };
  const setMany = o => {
    st.f[X.me.key] = { ...(st.f[X.me.key] || {}), ...o };
    save();
  };
  // the time on station: the ATO window (from the first CAS steerpoint to the departure from the last) and the fuel left over the rest of the plan
  const winMin = () => (X.win[1] > X.win[0] ? (X.win[1] - X.win[0]) / 60000 : null);
  const fuelMin = () => {
    const f = FU[X.me.key];
    return f && f.rate > 0 ? Math.max(0, f.extra) / f.rate : null;
  };
  const playMin = () => {
    const a = winMin(),
      b = fuelMin();
    return a == null ? b : b == null ? a : Math.min(a, b);
  };
  const playWhy = () => {
    const a = winMin(),
      b = fuelMin();
    return a == null && b == null ? '' : a == null ? 'fuel' : b == null ? 'win' : a <= b ? 'win' : 'fuel';
  };
  const elevNow = () => (EL.k == ekey() ? EL.v : null);
  const ekey = () => (P ? P.E.x.toFixed(2) + ',' + P.E.y.toFixed(2) : '');
  const block2 = () => kBlock([P.block, P.block + BLOCK_FT]);
  const llE = () => fmtLL(...kmLL(P.E.x, P.E.y));
  const tgtDesc = () =>
    X.tgt
      ? (short(X.tgt.name) + (X.tgt.spotted ? (X.tgt.veh ? ' · ' + X.tgt.veh : '') : ' (not seen)')).toUpperCase()
      : '';
  const mark = () => (X.jtac ? 'LASER / SMOKE ON REQUEST' : 'NONE');
  const nine = () => nineLine(P, { elev: elevNow(), desc: tgtDesc(), ll: llE(), mark: mark() });
  const ci = () => {
    const pm = playMin();
    return checkIn(P, {
      pkg: X.me.pkg,
      n: X.me.n,
      ac: X.me.ac,
      gun: X.gun,
      ag: X.ag.map(a => a.toUpperCase()),
      tgp: X.tgp ? X.tgp.toUpperCase() : '',
      laser: X.tgp || X.lgb ? '____' : '',
      play: pm,
    });
  };
  // the nearest SAM whose ring covers the Echo (the remarks)
  const samOnE = () =>
    X.threats.filter(t => t.kind == 'sam' && nm(t, P.E) <= t.rng / KM_NM).sort((a, b) => nm(a, P.E) - nm(b, P.E))[0] ||
    null;
  const remarks = () => {
    const t = samOnE();
    return [
      'FAH ' +
        P.fahTxt +
        ' · ABOVE ' +
        fmt(P.floor) +
        (t ? ' · ' + t.name + ' ' + nm(t, P.E).toFixed(0) + ' NM ' + card8(brg(P.E, t)) : ''),
      'ON STATION ' + hm(X.win[0]) + '-' + hm(X.win[1]),
    ];
  };
  // the threats seen near the plan: the ones whose ring covers the Echo, the IP or the hold first, then the nearest; one line a kind and place
  const thrRows = () => {
    const cov = t =>
      (t.kind == 'sam' || P.floor < topOf(t) + BUFFER_FT) && [P.E, P.IP, P.END].some(p => nm(t, p) <= t.rng / KM_NM);
    const seen = new Set();
    return X.threats
      .map(t => ({ ...t, d: nm(P.E, t), b: brg(P.E, t), cv: cov(t) }))
      .filter(t => t.cv || t.d - t.rng / KM_NM <= 25)
      .sort((a, b) => +b.cv - +a.cv || a.d - b.d)
      .filter(t => (seen.has(t.name + Math.round(t.d)) ? false : (seen.add(t.name + Math.round(t.d)), true)));
  };
  const redChecks = () => P.checks.filter(c => c[1] === true);
  // where the Echo is: on the target, on a steerpoint, on the JTAC, moved
  const echoTxt = () =>
    P.echo == 'tgt' ? 'TARGET' : P.echo == 'jtac' ? 'JTAC' : P.echo == 'drag' ? 'MOVED' : 'STPT ' + P.st0.n;

  // ---- the shapes: the map, the classic card, the Smart card. zoom: 'key' the keyhole, 'tgt' 7 NM round the Echo
  const fitPts = zoom =>
    zoom == 'tgt'
      ? [0, 90, 180, 270].map(b => at(P.E, b, TGT_NM))
      : [
          // 5 NM round the Echo at least: the letters of the keyhole off its marks
          ...[0, 90, 180, 270].map(b => at(P.E, b, 5)),
          P.IP,
          P.END,
          ...P.eg,
          ...(X.jtac && nm(X.jtac, P.E) <= JTAC_NM ? [X.jtac] : []),
          ...P.fr.filter(u => u.d <= FIT_FR_NM),
        ];
  function spec(zoom) {
    const out = [],
      E = P.E,
      R = Math.max(20, Math.ceil((P.dist + S.leg) / 10) * 10),
      arrow = (tip, h, s) => [at(tip, n360(h + 150), s), tip, at(tip, n360(h - 150), s)],
      V = fitPts(zoom),
      // the room from the Echo to the edge of the plan of the cards along a letter (NM): the view widened as the narrowest plan (the Smart mission,
      // 1.5 times as wide as high) for the width and as the widest plan (the Smart CAS, 2.3 times) for the height, so the letters stay in both
      vx = V.map(p => p.x),
      vy = V.map(p => p.y),
      x0 = Math.min(...vx),
      x1 = Math.max(...vx),
      y0 = Math.min(...vy),
      y1 = Math.max(...vy),
      vw = Math.max(x1 - x0, (y1 - y0) * 1.5) / 2,
      vh = Math.max(y1 - y0, (x1 - x0) / 2.3) / 2,
      room = b =>
        (b == 0
          ? (y0 + y1) / 2 + vh - E.y
          : b == 180
            ? E.y - (y0 + y1) / 2 + vh
            : b == 90
              ? (x0 + x1) / 2 + vw - E.x
              : E.x - (x0 + x1) / 2 + vw) / KM_NM;
    // the threat rings and names: on the cards (the Map page draws them)
    thrRows()
      .slice(0, 8)
      .forEach(t => {
        const sam = t.kind == 'sam';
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
        out.push({
          t: 'label',
          p: t,
          text: t.name,
          col: sam ? COL.sam : COL.aaa,
          ink: { red: sam, text: t.name.toUpperCase() },
          map: false,
          pr: 8,
        });
      });
    // the JTAC of BMS answers within 30 NM
    if (X.jtac)
      out.push({
        t: 'ring',
        c: X.jtac,
        r: JTAC_NM * KM_NM,
        col: COL.jtac,
        w: 1.2,
        dash: [3, 6],
        ink: { grey: true, dash: [2, 5], w: 0.8 },
      });
    if (X.flot)
      out.push({
        t: 'poly',
        pts: X.flot,
        col: COL.flot,
        w: 2,
        dash: [9, 6],
        ink: { w: 1.5, dash: [8, 4] },
        fit: false,
      });
    // the flight plan and its steerpoints: on the cards (user, 2026-12-21: on the Smart card too; the Map page draws them)
    if (X.route.length > 1)
      out.push({ t: 'poly', pts: X.route, col: '#888', w: 1, map: false, fit: false, ink: { w: 0.8, grey: true } });
    X.route.forEach(r =>
      out.push({ t: 'dot', p: r, col: COL.stpt, k: 'tri', map: false, ink: { label: String(r.n) } })
    );
    // the keyhole: rings every 10 NM, the cross, the letters, the distances
    for (let r = 10; r <= R; r += 10)
      out.push({
        t: 'ring',
        c: E,
        r: r * KM_NM,
        col: COL.key,
        lt: COL.keyL,
        w: 1,
        dash: [],
        ink: { grey: true, dash: [], w: 0.5 },
      });
    for (const [L, b] of Object.entries(LETTERS)) {
      out.push({
        t: 'poly',
        pts: [at(E, b, 1.2), at(E, b, R + 1)],
        col: COL.key,
        lt: COL.keyL,
        w: 1.2,
        ink: { w: 0.6, grey: true },
        fit: false,
      });
      out.push({
        t: 'label',
        p: at(E, b, R + 3),
        c: E,
        text: L,
        col: P.letter == L ? COL.echo : COL.letter,
        cls: 'cslt',
        ink: { p: at(E, b, Math.max(2, Math.min(R + 3, room(b) * 0.9))), text: L, bold: true, s: 13, at: 'c' },
      });
    }
    for (let r = 10; r <= R; r += 10)
      out.push({
        t: 'label',
        p: at(E, 45, r),
        text: String(r),
        col: COL.stpt,
        cls: 'cssm',
        small: true,
        ink: { text: String(r), s: 9, grey: true },
      });
    // the IP distance
    out.push({
      t: 'ring',
      c: E,
      r: P.dist * KM_NM,
      col: COL.hold,
      w: 1,
      dash: [2, 5],
      ink: false,
    });
    // the side of the offset: a band along the run-in
    if (P.off) {
      const side = P.off == 'R' ? 90 : -90,
        a = P.IP,
        b = at(E, P.radT, 1.5);
      out.push({
        t: 'poly',
        pts: [a, b, at(b, n360(P.rinT + side), 4), at(a, n360(P.rinT + side), 4)],
        col: COL.hold,
        w: 1,
        dash: [2, 5],
        close: true,
        fill: true,
        ink: false,
        fit: false,
      });
    }
    // the final attack heading: the cone the aircraft comes from, an arrow to the Echo
    {
      const r = Math.min(7, P.dist * 0.6),
        pts = [E];
      for (let k = 0; k <= 16; k++) pts.push(at(E, n360(P.fahT + 180 - S.cone / 2 + (S.cone * k) / 16), r));
      out.push({
        t: 'poly',
        pts,
        col: COL.echo,
        w: 1.2,
        close: true,
        fill: true,
        ink: { w: 1, fill: '#ececec' },
        fit: false,
      });
      const s0 = at(E, n360(P.fahT + 180), r),
        tip = at(E, n360(P.fahT + 180), 0.6);
      out.push({ t: 'poly', pts: [s0, tip], col: COL.echo, w: 2, ink: { w: 1.4 }, fit: false });
      out.push({
        t: 'poly',
        pts: arrow(tip, n360(P.fahT + 180), 0.5),
        col: COL.echo,
        w: 2,
        ink: { w: 1.4 },
        fit: false,
      });
      out.push({
        t: 'label',
        p: at(E, n360(P.fahT + 180), r + 0.8),
        text: 'FAH ' + P.fahTxt,
        col: COL.echo,
        ink: { text: 'FAH ' + P.fahTxt, bold: true },
        pr: 4,
      });
    }
    // the run-in
    out.push({
      t: 'poly',
      pts: [P.IP, at(E, P.radT, 1.5)],
      col: COL.hold,
      w: 1.8,
      dash: [8, 6],
      ink: { w: 1, dash: [5, 3] },
      fit: false,
    });
    {
      const side = P.off == 'R' ? -90 : 90,
        m = at(at(E, P.radT, P.dist * 0.62), n360(P.rinT + side), 0.9),
        tx =
          pad3(P.rinM) + '° · ' + P.dist.toFixed(0) + ' NM' + (P.off ? ' · ' + (P.off == 'R' ? 'RIGHT' : 'LEFT') : '');
      out.push({ t: 'label', p: m, text: tx, col: COL.hold, ink: { text: tx }, pr: 5 });
    }
    // the hold: the racetrack, an arrow on the inbound leg
    out.push({
      t: 'poly',
      pts: racetrack(E, P.radT, P.dist, S.leg, S.turn),
      col: COL.hold,
      w: 2.2,
      ink: { w: 1.4 },
      fit: false,
    });
    out.push({
      t: 'poly',
      pts: arrow(at(E, P.radT, P.dist + S.leg / 2), n360(P.radT + 180), 0.7),
      col: COL.hold,
      w: 2.2,
      ink: { w: 1.4 },
      fit: false,
    });
    // the egress
    out.push({ t: 'poly', pts: P.eg, col: COL.egr, w: 2, ink: { w: 1.2, dash: [4, 2] }, fit: false });
    {
      const n = P.eg.length,
        a = P.eg[n - 2],
        b = P.eg[n - 1],
        m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      out.push({ t: 'poly', pts: arrow(m, brg(a, b), 0.6), col: COL.egr, w: 2, ink: { w: 1.2 }, fit: false });
      const q = P.eg[Math.max(2, Math.round((n - 2) * 0.55))],
        tx = 'EGRESS ' + (P.egT == 'R' ? 'RIGHT' : 'LEFT');
      out.push({ t: 'label', p: q, text: tx, col: COL.egr, ink: { text: tx }, pr: 6 });
    }
    // line 8: the nearest friendly unit
    if (P.near && P.near.d <= 12)
      out.push({
        t: 'poly',
        pts: [E, P.near],
        col: COL.letter,
        w: 1,
        dash: [2, 4],
        ink: { w: 0.6, dash: [1, 3] },
        fit: false,
      });
    // the friendly units (the Map page draws their symbols): a square on the cards; JTA and FRI named on the map too
    const fri = P.ppt.find(p => p.k == 'fri');
    P.fr
      .filter(u => u.d <= 25)
      .forEach(u => {
        const jt = !!X.jtac && u.id == X.jtac.id,
          fr = !!fri && fri.p.x == u.x && fri.p.y == u.y;
        out.push({ t: 'dot', p: u, col: COL.fr, k: 'sq', map: jt || fr, ink: {} });
        if (jt || fr) {
          const tx = (jt ? 'JTA · ' : 'FRI · ') + short(u.name);
          out.push({
            t: 'label',
            p: u,
            text: tx,
            col: COL.frTx,
            border: jt ? COL.fr : '',
            ink: { text: tx.toUpperCase(), bold: jt },
            pr: 3,
          });
        }
      });
    // the enemy units seen: a diamond on the cards (the Map page draws them)
    X.enemies.forEach(u => out.push({ t: 'sym', p: u, gk: '', side: 'hostile', est: false, map: false }));
    // the target of the task
    if (X.tgt) {
      const p = X.tgt.spotted ? X.tgt : P.st0,
        tx = 'TGT · ' + short(X.tgt.name) + (X.tgt.spotted ? '' : ' (not seen)');
      out.push({
        t: 'ring',
        c: p,
        r: 0.9,
        col: COL.echo,
        w: 1.6,
        dash: X.tgt.spotted ? [] : [4, 3],
        ink: { w: 1, dash: X.tgt.spotted ? [] : [2, 2], grey: false },
      });
      out.push({ t: 'label', p, text: tx, col: COL.echo, ink: { text: tx.toUpperCase() }, pr: 2, left: true });
    }
    // the IP and the Echo (on the page map: the handles in their place)
    out.push({ t: 'dot', p: P.IP, col: COL.hold, k: 'dot', h: 'ip', ink: { label: '', bold: true } });
    out.push({
      t: 'label',
      p: P.IP,
      text: 'IP1 · ' + P.call.toUpperCase(),
      col: COL.hold,
      border: COL.hold,
      ink: { text: 'IP1 ' + P.call.toUpperCase(), bold: true },
      pr: 1,
    });
    out.push({ t: 'dot', p: E, col: COL.echo, k: 'dot', h: 'e', ink: {} });
    const sp = X.cas.map(i => X.route[i]).find(r => nm(r, E) <= 0.5);
    out.push({
      t: 'label',
      p: E,
      text: 'ECH · E' + (sp ? ' · STPT ' + sp.n : ''),
      col: COL.echo,
      border: COL.echo,
      ink: { text: 'E', bold: true },
      pr: 0,
    });
    // the labels after the shapes, in the order the labeller of the Smart cards places them: the letters, E, the IP, the target, JTA / FRI, the
    // final attack heading, the run-in, the egress, the distances, the threats
    const ik = q => (q.cls == 'cslt' ? -1 : q.cls == 'cssm' ? 7 : (q.pr ?? 8)),
      isL = q => q.t == 'label';
    return [...out.filter(q => !isL(q)), ...out.filter(isL).sort((a, b) => ik(a) - ik(b))];
  }
  // ---- the tags of the map: placed by priority, a tag moves up, down or to the left when it covers one placed before (the preview)
  // the place of a tag from its point: E up and right of its cross, the IP right of its triangle (the handles of the page map)
  const TAG_OFF = { 0: [8, -16], 1: [6, 0] };
  function tagsOn(L, map, WL, T, clamp) {
    const lt = lightMap(map); // on a light map a colour that can be read in the box (core/mapink.js)
    const mk = T.slice()
      .sort((a, b) => (a.pr ?? 9) - (b.pr ?? 9))
      .map(t => ({
        t,
        m: L.marker(deps.toLL(t.p.x, t.p.y), {
          icon: L.divIcon({
            className: 'sdtag cstag' + (t.cls ? ' ' + t.cls : ''),
            html: `<span style="color:${lt && !t.cls ? boxInk(t.col) : t.col}${t.border ? ';box-shadow:inset 0 0 0 1px ' + t.border : ''}">${esc(t.text)}</span>`,
            iconSize: [0, 0],
          }),
          interactive: false,
          keyboard: false,
        }).addTo(WL),
      }));
    return () => placeTags(mk, clamp ? map : null);
  }
  // the letters of the keyhole out of the view: moved back to its edge, on their line from the Echo (the preview)
  function clampLetter(map, t, sp) {
    const sz = map.getSize(),
      m = 16,
      q = map.latLngToContainerPoint(deps.toLL(t.p.x, t.p.y)),
      e = map.latLngToContainerPoint(deps.toLL(t.c.x, t.c.y));
    sp.style.transform = '';
    if (e.x < m || e.y < m || e.x > sz.x - m || e.y > sz.y - m) return;
    let f = 1;
    const lim = (a, b, lo, hi) => {
      if (b > hi) f = Math.min(f, (hi - a) / (b - a));
      if (b < lo) f = Math.min(f, (lo - a) / (b - a));
    };
    lim(e.x, q.x, m, sz.x - m);
    lim(e.y, q.y, m, sz.y - m);
    let dx = (q.x - e.x) * (f - 1),
      dy = (q.y - e.y) * (f - 1);
    // not under a control of the map (the zoom buttons at the top left, the scale at the bottom left)
    const c0 = map.getContainer().getBoundingClientRect(),
      x1 = q.x + dx,
      y1 = q.y + dy;
    map
      .getContainer()
      .querySelectorAll('.leaflet-control')
      .forEach(c => {
        const r = c.getBoundingClientRect(),
          l = r.left - c0.left - 10,
          t = r.top - c0.top - 10,
          rr = r.right - c0.left + 10,
          b = r.bottom - c0.top + 10;
        if (x1 > l && x1 < rr && y1 > t && y1 < b) dy += t < sz.y / 2 ? b - y1 : t - y1;
      });
    if (dx || dy) sp.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
  }
  function placeTags(mk, map) {
    const boxes = [],
      hit = r => boxes.some(b => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top);
    mk.forEach(({ t, m }) => {
      const el = m.getElement && m.getElement(),
        sp = /** @type {HTMLElement|null} */ (el && el.querySelector('span'));
      if (!el || !sp) return;
      if (t.cls) {
        if (map && t.cls == 'cslt') clampLetter(map, t, sp);
        boxes.push(sp.getBoundingClientRect()); // the letters and the distances stay on their point
        return;
      }
      const [ox, oy] = TAG_OFF[t.pr] || [0, 0],
        lf0 = !!t.left,
        put = (lf, dy) => {
          sp.style.left = lf ? 'auto' : 10 + ox + 'px';
          sp.style.right = lf ? 10 + ox + 'px' : '';
          sp.style.top = -9 + oy + dy + 'px';
        };
      let done = false;
      for (const [lf, dy] of [
        [lf0, 0],
        [lf0, 19],
        [lf0, -19],
        [!lf0, 0],
        [!lf0, 19],
        [!lf0, -19],
        [lf0, 38],
        [lf0, -38],
      ]) {
        put(lf, dy);
        const r = sp.getBoundingClientRect();
        if (!hit(r)) {
          boxes.push(r);
          done = true;
          break;
        }
      }
      if (!done) {
        put(lf0, 0);
        boxes.push(sp.getBoundingClientRect());
      }
    });
  }
  // the shapes on a Leaflet map: the lines and rings by drawLeaflet, the tags placed; hd: the page map (its handles stand for E and the IP)
  function layers(L, map, WL, hd) {
    const S0 = spec(S.zoom),
      shapes = S0.filter(s => s.t != 'label' && !(hd && s.h)),
      tags = S0.filter(s => s.t == 'label' && s.map !== false);
    drawLeaflet(L, map._csR, WL, deps.toLL, shapes, esc, lightMap(map));
    return tagsOn(L, map, WL, tags, hd);
  }

  // ---- the page
  const kv = (a, b, c) => `<span>${a}</span><b${c ? ` class="${c}"` : ''}>${b}</b>`;
  const seg = (k, opts, cur, cls = '') =>
    `<span class="seg${cls ? ' ' + cls : ''}">${opts
      .map(
        ([v, l, dis, t]) =>
          `<button type="button" class="${String(cur) === String(v) ? 'on' : ''}" data-csset="${k}" data-v="${v}"${dis ? ' disabled' : ''}${t ? ` title="${esc(t)}"` : ''}>${l}</button>`
      )
      .join('')}</span>`;
  const row = (l, c) => `<div class="wrow"><label>${l}</label>${c}</div>`;
  // the sliders: [label, [min, max, step], value, text]
  const SL = {
    rad: [
      'Radial',
      [0, 359, 1],
      () => Math.round(P.radM) % 360,
      v => pad3(v) + '°' + (S.hold == 'R' && S.rad == null ? ' A' : ''),
    ],
    dist: ['Distance', [5, 40, 1], () => Math.round(P.dist), v => v + ' NM' + (S.dist == null ? ' A' : '')],
    leg: ['Leg', [4, 15, 1], () => S.leg, v => v + ' NM'],
    block: [
      'Block from',
      [5000, 35000, 1000],
      () => P.block,
      v => mslHtml(fmt(v) + ' ft' + (S.block == null ? ' A' : '')),
    ],
    fah: [
      'Final attack hdg',
      [0, 359, 1],
      () => Math.round(P.fahM) % 360,
      v => pad3(v) + '°' + (S.fah == null ? ' A' : ''),
    ],
    cone: ['Cone', [10, 90, 5], () => S.cone, v => v + '°'],
    floor: [
      'Minimum alt.',
      [1000, 25000, 500],
      () => P.floor,
      v => mslHtml(fmt(v) + ' ft' + (S.floor == null ? ' A' : '')),
    ],
  };
  const slBad = k =>
    ((k == 'dist' || k == 'rad' || k == 'leg') && P.bad.ip) ||
    (k == 'block' && P.bad.block) ||
    (k == 'floor' && (P.bad.floor || P.bad.block)) ||
    ((k == 'fah' || k == 'cone') && P.bad.axis);
  const slOff = k => k == 'rad' && S.hold != 'R';
  const slr = k => {
    const [lab, r, val, f] = SL[k],
      v = val(),
      off = slOff(k);
    return `<div class="slr${slBad(k) ? ' bad' : ''}${off ? ' woff' : ''}"><label>${lab}</label><input type="range" min="${r[0]}" max="${r[1]}" step="${r[2]}" value="${v}" data-cssl="${k}"${off ? ' disabled' : ''}><em data-cse="${k}">${f(v)}</em></div>`;
  };
  const atkAuto = () => S.fah == null && S.off == 'auto' && S.floor == null;
  // the values of the cards that the sliders and the drags change (live)
  const sitKv = () => {
    const t = X.tgt,
      tt = t ? short(t.name) + (t.spotted ? ' · ' + seenAt(t) : ' · not seen') : 'no battalion at STPT ' + P.st0.n,
      pm = winMin();
    return `${kv('TARGET', esc(tt), t && t.spotted ? 'cy' : t ? 'sdw' : '')}${kv(
      'ON STATION',
      hm(X.win[0]) + '–' + hm(X.win[1]) + (pm != null ? ' · ' + Math.round(pm) + ' min' : '')
    )}${kv('JTAC', X.jtac ? esc(short(X.jtac.name)) + ' · ' + nm(P.E, X.jtac).toFixed(1) + ' NM' : 'none', X.jtac ? '' : 'sdw')}${kv(
      'FRIENDLIES',
      P.near
        ? card8(P.near.b) + ' ' + friTxt(P.near.d) + ' · ' + esc(short(P.near.name))
        : 'none within ' + FRI_NM + ' NM'
    )}`;
  };
  const holdKv = () =>
    `${kv('CALL', esc(P.call) + ' · BLOCK ' + block2(), 'yl')}${kv(
      'HOLD',
      (S.turn == 'L' ? 'Left' : 'Right') +
        ' hand · ' +
        S.leg +
        ' NM leg · ' +
        esc(P.letter ? P.call + '-' + Math.round(P.dist + S.leg) : 'to ' + Math.round(P.dist + S.leg) + ' NM')
    )}`;
  const atkKv = () =>
    `${kv('RUN-IN', pad3(P.rinM) + '° · ' + P.dist.toFixed(1) + ' NM' + (P.off ? ' · offset ' + (P.off == 'R' ? 'right' : 'left') : ''))}${kv('FAH', P.fahTxt, 'yl')}`;
  const egrKv = () => kv('LINE 9', esc(P.egCall));
  const oaRows = () =>
    P.oa
      .map(
        o =>
          `<tr><td>${o.k} · ${o.of}</td><td>${n360(o.brg).toFixed(1).padStart(5, '0')}°</td><td>${o.nm.toFixed(1)} NM</td><td>${fmt(o.ft)} FT</td></tr>`
      )
      .join('');
  function sitCard() {
    return `<div class="wh"><h3>Situation · ${esc(X.kind)}<span class="wtip" title="${esc(ECHO_TIP)}">ⓘ</span></h3></div>${row(
      'Echo',
      seg(
        'echo',
        [
          ['tgt', 'Target', !(X.tgt && X.tgt.spotted)],
          ['stpt', 'STPT ' + P.st0.n],
          ['jtac', 'JTAC', !X.jtac],
        ],
        P.echo == 'drag' ? '' : P.echo,
        'cs3'
      )
    )}<div class="kv" id="cssitkv">${sitKv()}</div><p class="cshint hint" id="csehint">${
      P.echo == 'drag'
        ? 'You moved the Echo on the map. Click a button above to put it back.'
        : 'Drag E on the map to move the Echo.'
    }</p>`;
  }
  function holdCard() {
    return `<div class="wh"><h3>Hold · IP<span class="wtip" title="${esc(HOLD_TIP)}">ⓘ</span></h3></div>${seg(
      'hold',
      [
        ['auto', 'AUTO'],
        ['A', 'A'],
        ['B', 'B'],
        ['C', 'C'],
        ['D', 'D'],
        ['R', 'Radial'],
      ],
      S.hold,
      'cs6'
    )}<div class="kv" id="csholdkv">${holdKv()}</div>${slr('rad')}${slr('dist')}${slr('leg')}${slr('block')}${row(
      'Turns',
      seg(
        'turn',
        [
          ['L', 'Left'],
          ['R', 'Right'],
        ],
        S.turn,
        'cs2'
      )
    )}`;
  }
  function atkCard() {
    return `<div class="wh"><h3>Attack<span class="wtip" title="${esc(ATK_TIP)}">ⓘ</span></h3><span style="flex:1"></span>${seg(
      'atk',
      [
        ['auto', 'AUTO'],
        ['own', 'Own'],
      ],
      atkAuto() ? 'auto' : 'own',
      'cs2'
    )}</div><div class="kv" id="csatkkv">${atkKv()}</div>${slr('fah')}${slr('cone')}${row(
      'Offset',
      seg(
        'off',
        [
          ['auto', 'AUTO'],
          ['L', 'Left'],
          ['R', 'Right'],
        ],
        S.off,
        'cs3'
      )
    )}${slr('floor')}`;
  }
  function egrCard() {
    return `<div class="wh"><h3>Egress</h3></div>${row(
      'Turn',
      seg(
        'egT',
        [
          ['auto', 'AUTO'],
          ['L', 'Left'],
          ['R', 'Right'],
        ],
        S.egT,
        'cs3'
      )
    )}${row(
      'Then',
      seg(
        'egTo',
        [
          ['ip', 'IP'],
          ['rt', 'STPT ' + P.after.n],
        ],
        S.egTo,
        'cs2'
      )
    )}<div class="kv" id="csegrkv">${egrKv()}</div>`;
  }
  // the DTC: the PPT of the page and the FLOT side by side, one size (user, 2026-12-21); the offsets of the PPT ECH to type on board
  function dtcCard() {
    return `<h3>DTC</h3><div class="indg">${pptBtn()}<button class="btn" type="button" data-csflot${X.flot ? '' : ' disabled'} title="${esc(
      'The FLOT as one LINE of the DTC, as AUTO > FLOT of the Map page'
    )}">FLOT · 1 LINE</button></div><span class="indh">NAV OFFSETS OF PPT ECH · TYPE THEM ON BOARD (DED) · BRG TRUE</span><table class="csoa" id="csoa">${oaRows()}</table><p class="cshint hint">The DTC keeps the NAV OFFSETS only for STPT 1-24. When the JTAC gives a new Echo, type it into PPT ECH: OA1 and OA2 follow it.</p>`;
  }
  const zoomSeg = () =>
    seg(
      'zoom',
      [
        ['key', 'Keyhole'],
        ['tgt', 'Target'],
      ],
      S ? S.zoom : 'key'
    );
  function build() {
    if (!X || !X.ok) {
      root.innerHTML = `<div class="wcard sdnone fx${X && X.mis ? ' wlow' : ''}"><h3>CAS</h3><p class="hint">${esc(X ? X.why : '')}</p></div>`;
      return;
    }
    root.innerHTML = `<div class="wpg sdg dg ts cs"><div class="wpl sdl"><div class="wcard" id="cssit"></div><div class="wcard" id="cshold"></div><div class="wcard" id="csatk"></div><div class="wcard" id="csegr"></div><div class="wcard" id="csdtc"></div></div>
      <div class="wpc"><div class="wcard"><div class="wh"><h3>Keyhole<span class="wtip" title="${esc(MAP_TIP)}">ⓘ</span></h3><button class="btn g${deps.isEdit && deps.isEdit() ? ' on' : ''}" type="button" data-csedit title="Edit points: the DTC points of the map (PPT, targets, lines) can be dragged only when this is on. Off by default, so a point is not moved by mistake.">Edit points: ${deps.isEdit && deps.isEdit() ? 'On' : 'Off'}</button><span style="flex:1"></span><span id="cszoom">${zoomSeg()}</span><button class="btn g" type="button" data-csfit>Fit view</button><button class="btn g" type="button" style="min-width:104px" data-cspf>Map filters</button></div>
      <div id="csmapw"><div id="csmap" class="wmapbox"></div><div class="wleg" id="csleg"></div></div></div><div class="inb2"><div class="wcard" id="csbrief"></div><div class="wcard" id="csroe"></div></div></div>
      <div class="wpr"><div class="invals" id="csvals"></div><div class="wcard" id="cstgt"></div><div id="csck"></div><div class="wcard" id="csfr"></div><div class="wcard" id="csthr"></div></div></div>`;
    wire();
  }
  function update() {
    if (!shown) return;
    compute();
    if (!root.querySelector('.cs') || !X || !X.ok) {
      build();
      if (!X || !X.ok) return detachMap(true);
      const pf = root.querySelector('[data-cspf]');
      if (pf) pf.textContent = PFL[deps.planMode ? deps.planMode() : 0];
    }
    loadAsync();
    const fk = X.me.key + ':' + S.zoom;
    if (fk != fitKey) {
      fitKey = fk;
      fit = true;
    }
    const q = s => /** @type {HTMLElement} */ (root.querySelector(s));
    q('#cssit').innerHTML = sitCard();
    q('#cshold').innerHTML = holdCard();
    q('#csatk').innerHTML = atkCard();
    q('#csegr').innerHTML = egrCard();
    q('#csdtc').innerHTML = dtcCard();
    q('#csleg').innerHTML = legend();
    root
      .querySelectorAll('#cszoom [data-csset=zoom]')
      .forEach(b => b.classList.toggle('on', /** @type {HTMLElement} */ (b).dataset.v == S.zoom));
    live();
  }
  // the parts that a slider or a drag changes; act: the slider moved (its value stays as the hand puts it)
  function live(act) {
    const q = s => /** @type {HTMLElement|null} */ (root.querySelector(s)),
      put = (s, h) => {
        const e = q(s);
        if (e) e.innerHTML = h;
      };
    put('#csvals', valsHtml());
    put('#cstgt', targetsHtml());
    put('#csck', checksHtml());
    put('#csfr', friendsHtml());
    put('#csthr', threatsHtml());
    put('#csbrief', briefHtml());
    put('#csroe', roeHtml());
    put('#cssitkv', sitKv());
    put('#csholdkv', holdKv());
    put('#csatkkv', atkKv());
    put('#csegrkv', egrKv());
    put('#csoa', oaRows());
    root.querySelectorAll('[data-cssl]').forEach(e => {
      const i = /** @type {HTMLInputElement} */ (e),
        k = i.dataset.cssl,
        v = SL[k][2]();
      if (i !== act) i.value = String(v);
      const em = q(`[data-cse="${k}"]`);
      if (em) em.innerHTML = SL[k][3](i === act ? +i.value : v);
      const r = i.closest('.slr');
      if (r) {
        r.classList.toggle('bad', !!slBad(k));
        r.classList.toggle('woff', slOff(k));
      }
      i.disabled = slOff(k);
    });
    // the buttons follow the choices (a slider of the attack makes it Own; a drag of the IP picks a letter or the radial)
    const on = {
      echo: P.echo == 'drag' ? '' : P.echo,
      hold: S.hold,
      atk: atkAuto() ? 'auto' : 'own',
      off: S.off,
      egT: S.egT,
      egTo: S.egTo,
      turn: S.turn,
    };
    root.querySelectorAll('[data-csset]').forEach(b => {
      const e = /** @type {HTMLElement} */ (b),
        k = e.dataset.csset;
      if (k in on) e.classList.toggle('on', String(on[k]) === e.dataset.v);
    });
    const eh = q('#csehint');
    if (eh)
      eh.textContent =
        P.echo == 'drag'
          ? 'You moved the Echo on the map. Click a button above to put it back.'
          : 'Drag E on the map to move the Echo.';
    pptSync();
    dtcSync();
    paint();
  }
  const checksHtml = () => {
    const C = P.checks;
    return `<div class="wcard${C.some(c => c[1] === true) ? ' sdpb' : ''}"><h3>Checks</h3>${C.map(([t, l]) => `<p class="tsck ${l === true ? 'wbad' : l == 'y' ? 'sdw' : 'hint'}">${esc(t)}</p>`).join('')}</div>`;
  };
  function valsHtml() {
    const pm = playMin(),
      v = (h, b, s, c) => `<div><span>${h}</span><b${c ? ` class="${c}"` : ''}>${b}</b><em>${esc(s)}</em></div>`;
    return (
      v(
        'ON STATION',
        hm(X.win[0]),
        (pm == null ? '--' : Math.round(pm) + ' min') + ' · ' + (playWhy() == 'fuel' ? 'fuel' : 'to ' + hm(X.win[1])),
        pm != null && playWhy() == 'fuel' && winMin() != null && pm < winMin() ? 'wbad' : ''
      ) +
      v(
        'IP · HOLD',
        esc(P.call.replace(/^the /, '')),
        'block ' + block2() + ' · ' + (S.turn == 'L' ? 'left' : 'right')
      ) +
      v('FAH', P.fahTxt, 'run-in ' + pad3(P.rinM) + '°' + (P.off ? ' · ' + (P.off == 'R' ? 'right' : 'left') : ''))
    );
  }
  const td = (a, c) => `<td${c ? ` class="${c}"` : ''}>${a}</td>`;
  function targetsHtml() {
    const en = X.enemies
      .map(u => ({ ...u, d: nm(P.E, u), b: brg(P.E, u) }))
      .filter(u => u.d <= 10)
      .sort((a, b) => a.d - b.d);
    const rows = en
      .slice(0, 8)
      .map(
        u =>
          `<tr>${td(esc(short(u.name)) + (u.cat ? `<br><small>${esc(u.cat)}${u.veh ? ' · ' + esc(u.veh) : ''}</small>` : ''))}${td(u.spot ? 'SEEN<br><small>' + hm(u.spot) + '</small>' : 'KNOWN', 'inseen')}${td(card8(u.b) + ' ' + u.d.toFixed(1) + ' NM')}</tr>`
      )
      .join('');
    const tg =
      X.tgt && !X.tgt.spotted
        ? `<tr>${td(esc(short(X.tgt.name)) + '<br><small>' + (X.tgt.order ? 'tasked by the ATO' : 'near the CAS steerpoint') + '</small>')}${td('not seen')}${td('STPT ' + P.st0.n)}</tr>`
        : '';
    return `<h3>Targets · seen within 10 NM of the Echo</h3>${
      rows || tg
        ? `<table class="intab"><tr><th>Unit</th><th>Intel</th><th>From E</th></tr>${tg}${rows}</table>`
        : '<p class="hint">No enemy unit seen within 10 NM.</p>'
    }${en.length > 8 ? `<p class="hint">${en.length - 8} more.</p>` : ''}<div class="kv">${kv('A-G', X.ag.length ? esc(X.ag.join(' · ')) : 'none', X.ag.length ? '' : 'sdw')}</div>`;
  }
  function friendsHtml() {
    // within 10 NM of the Echo, and the JTAC at any distance (user, 1.5.0-beta.113)
    const isJ = u => !!X.jtac && u.id == X.jtac.id,
      fr = P.fr.filter(u => u.d <= FRI_NM || isJ(u)).slice(0, 6);
    if (X.jtac && !fr.some(isJ)) fr.push(...P.fr.filter(isJ));
    return `<h3>Friendlies · nearest to the Echo</h3>${
      fr.length
        ? `<table class="intab"><tr><th>Unit</th><th>From E</th><th></th></tr>${fr
            .map(
              u =>
                `<tr>${td(esc(short(u.name)) + `<br><small>${esc(u.cat)}</small>`)}${td(card8(u.b) + ' ' + friTxt(u.d))}${td(isJ(u) ? 'JTAC' : '', 'jt')}</tr>`
            )
            .join('')}</table>`
        : '<p class="hint">No friendly unit within ' + FRI_NM + ' NM of the Echo.</p>'
    }`;
  }
  function threatsHtml() {
    const th = thrRows().slice(0, 7);
    return `<h3>Threats · seen</h3>${
      th.length
        ? `<table class="intab"><tr><th>Threat</th><th>From E</th><th>Ring</th></tr>${th
            .map(
              t =>
                `<tr>${td(esc(t.name) + `<br><small>${t.kind == 'sam' ? 'SAM' : 'AAA / SHORAD'}</small>`, t.cv ? 'rd' : '')}${td(card8(t.b) + ' ' + t.d.toFixed(1) + ' NM')}${td((t.rng / KM_NM).toFixed(0) + ' NM')}</tr>`
            )
            .join('')}</table>`
        : '<p class="hint">No threat seen near the Echo.</p>'
    }`;
  }
  function briefHtml() {
    return `<h3>CAS brief · planned</h3><div class="csbr"><h4>CHECK-IN</h4><p class="inbr">${ci()
      .map(esc)
      .join('<br>')}</p><h4>9-LINE</h4><p class="inbr cs9">${nine()
      .map(([n, , t]) => `<span>${n}</span><b>${esc(t)}</b>`)
      .join('')}</p><h4>REMARKS · RESTRICTIONS</h4><p class="inbr">${remarks()
      .map(esc)
      .join('<br>')}</p></div><p class="hint">The CAS brief card has room to write the 9-line of the JTAC.</p>`;
  }
  function roeHtml() {
    return `<h3>ROE</h3><p class="inbr">${roeLines(P, false).map(esc).join('<br>')}</p>`;
  }
  function legend() {
    const it = (c, t, d) =>
      `<span><i style="border-top:2px ${d ? 'dashed' : 'solid'} ${c};width:18px;display:inline-block;vertical-align:middle;margin-right:4px"></i>${t}</span>`;
    return [
      it(COL.echo, 'FINAL ATTACK HEADING'),
      it(COL.hold, 'HOLD · RUN-IN'),
      it(COL.egr, 'EGRESS'),
      it(COL.flot, 'FLOT', true),
      it(COL.jtac, 'JTAC 30 NM', true),
    ].join(' ');
  }

  // ---- the DTC: the PPT of the page, AUTO > FLOT
  function dtcSync() {
    const e = root.querySelector('[data-csflot]');
    if (!e) return;
    let u = false;
    try {
      u = !!deps.autoUsed && deps.autoUsed('front');
    } catch (er) {
      u = false;
    }
    e.classList.toggle('nil', u);
  }
  const pptAt = k => {
    const p = P.ppt.find(q => q.k == k);
    return p ? p.p : null;
  };
  const pptName = k => {
    const L = (D0.ppt || []).filter(x => x && x[0]),
      e = L.find(x => String(x[0]).toUpperCase() == PP[k].code) || L.find(x => PP[k].re.test(String(x[2] || '')));
    return e ? String(e[0]) : '';
  };
  const pptOf = k => {
    const p = pptAt(k);
    return pptAct(deps.ppts ? deps.ppts() : [], S.ppt[k], pptName(k), p ? { x: p.x, y: p.y } : null);
  };
  const pptKeys = () => PPK.filter(k => pptName(k) && pptAt(k));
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
      .join(' · ') || 'ECH · IP1';
  const pptTip = a =>
    a == 'remove'
      ? 'Removes the PPT of the page from the DTC'
      : (a == 'move' ? 'Moves to where the page puts them now: ' : 'Adds to the DTC as PPT: ') +
        'ECH the Echo point, IP1 the IP' +
        (pptAt('jta') ? ', JTA the JTAC' : '') +
        (pptAt('fri') ? ', FRI the nearest friendly unit' : '');
  const pptBtn = () => {
    if (!pptKeys().length || !deps.addPpt)
      return `<button class="btn" type="button" data-csppt disabled title="No ECH or IP1 entry in the Ppt.ini of BMS">ECH · IP1</button>`;
    const a = pptAll();
    return `<button class="${pptCls(a)}" type="button" data-csppt title="${esc(pptTip(a))}">${PPT_TXT[a]} ${esc(pptLab())}</button>`;
  };
  const pptSync = () => {
    const b = root.querySelector('[data-csppt]');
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
        p = pptAt(k),
        a = pptOf(k);
      if (all == 'remove') {
        if (deps.pagePpt && deps.pagePpt(slots[k], null)) {
          delete slots[k];
          msg.push(n + ' removed');
        }
        return;
      }
      if (a.act == 'write') {
        const r = deps.addPpt({ x: p.x, y: p.y, name: n, label: PP[k].label });
        if (r && r.slot != null && !r.bad) {
          slots[k] = r.slot;
          msg.push(n + ' written');
        } else if (r) {
          bad = true;
          msg.push(r.msg);
        }
      } else if (a.act == 'move' && deps.pagePpt && deps.pagePpt(slots[k], { x: p.x, y: p.y })) msg.push(n + ' moved');
    });
    if (msg.length) deps.toast('PPT: ' + msg.join(', ') + '.', bad);
    set('ppt', slots);
    compute();
    pptSync();
  }

  // ---- the ROE: the A-G block of the flight (core/agrules.js kind CAS)
  const roeBlock = () => ({ kind: 'CAS', lo: P.lo, hi: P.hi, floor: P.floor });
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
    const f0 = P.floor;
    compute();
    if (!X || !X.ok || P.floor == f0) return;
    if (roeKey == k) deps.roeSet(roeBlock());
    if (shown && !DRAG) update();
  }

  // ---- the async parts: the fuel (the playtime), the elevation of the Echo (line 4)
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
    const k = ekey();
    if (EL.k != k && deps.elev) {
      EL = { k, v: null };
      const p = { ...P.E };
      Promise.resolve(deps.elev(p))
        .then(v => {
          if (EL.k != k) return;
          EL.v = v == null || !isFinite(v) ? null : Math.max(0, Math.round(v));
          if (shown && EL.v != null && P && !DRAG) {
            const b = root.querySelector('#csbrief');
            if (b) b.innerHTML = briefHtml();
          }
        })
        .catch(() => {});
    }
  }

  function wire() {
    root.onclick = e => {
      const t = /** @type {HTMLElement} */ (e.target),
        b = /** @type {HTMLButtonElement|null} */ (t.closest('[data-csset]'));
      if (b && !b.disabled && X && X.ok) {
        const k = b.dataset.csset,
          v = b.dataset.v;
        if (k == 'atk') {
          if (v == 'auto') setMany({ fah: null, floor: null, off: 'auto' });
          else setMany({ fah: Math.round(P.fahM) % 360, floor: P.floor, off: P.off || 'auto' });
        } else if (k == 'zoom') {
          setMany({ zoom: v });
          fit = true;
        } else set(k, v);
        update();
        if (k != 'zoom') roeNow();
      }
      const pf = /** @type {HTMLElement|null} */ (t.closest('[data-cspf]'));
      if (pf && deps.cyclePlan) {
        pf.textContent = PFL[deps.cyclePlan()];
        paint();
      }
      const eb = /** @type {HTMLElement|null} */ (t.closest('[data-csedit]'));
      if (eb && deps.toggleEdit) {
        deps.toggleEdit();
        const on = !!(deps.isEdit && deps.isEdit());
        eb.textContent = 'Edit points: ' + (on ? 'On' : 'Off');
        eb.classList.toggle('on', on);
      }
      if (t.closest('[data-csfit]') && M) {
        fit = true;
        paint();
      }
      const fl = /** @type {HTMLButtonElement|null} */ (t.closest('[data-csflot]'));
      if (fl && !fl.disabled && deps.autoFront)
        Promise.resolve(deps.autoFront()).then(() => {
          dtcSync();
          paint();
        });
      const pp = /** @type {HTMLButtonElement|null} */ (t.closest('[data-csppt]'));
      if (pp && !pp.disabled) pptDo();
    };
    root.onchange = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (!i.dataset || !i.dataset.cssl || !X || !X.ok) return;
      slSet(i.dataset.cssl, +i.value);
      update();
      roeNow();
    };
    let raf = 0;
    root.oninput = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (!i.dataset || !i.dataset.cssl || !X || !X.ok) return;
      slSet(i.dataset.cssl, +i.value);
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          compute();
          if (X && X.ok) live(i);
        });
    };
  }
  // a slider moved: its choice (AUTO keeps choosing the letter at the distance given, as the preview)
  function slSet(k, v) {
    if (k == 'rad') return setMany({ hold: 'R', rad: v });
    setMany({ [k]: v });
  }

  // ---- the map
  const VK = mapKeep();
  let TAGFIX = null;
  const HM = { e: null, ip: null }; // the handle markers
  const fixTags = () => {
    if (TAGFIX && !DRAG) TAGFIX();
  };
  async function ensureMap() {
    const box = root.querySelector('#csmap');
    if (!box || !deps.attach) return (failed = true);
    const o = await deps.attach(box);
    if (!o) return (failed = true);
    if (!o.map._csR) {
      o.map.createPane('csP').style.zIndex = 470;
      o.map._csR = o.L.canvas({ pane: 'csP' });
    }
    M = { ...o, WL: o.L.layerGroup().addTo(o.map), HL: o.L.layerGroup().addTo(o.map) };
    o.map.on('moveend', fixTags);
    fit = !VK.restore(o.map, fitKey);
  }
  function detachMap(nosave) {
    if (!M) return;
    if (!nosave && M.map.getContainer().clientWidth) VK.save(M.map, fitKey);
    try {
      M.map.off('moveend', fixTags);
      M.WL.remove();
      M.HL.remove();
    } catch (e) {
      /* none */
    }
    M = null;
    TAGFIX = null;
    try {
      deps.detach();
    } catch (e) {
      /* none */
    }
  }
  function paint() {
    if (!X || !X.ok) return;
    if (!M) {
      if (!failed && !pend)
        pend = ensureMap().then(() => {
          pend = null;
          if (M) paint();
        });
      return;
    }
    const { L, map, WL, HL } = M;
    WL.clearLayers();
    TAGFIX = layers(L, map, WL, true);
    if (!DRAG) {
      HL.clearLayers();
      HM.e = handle(L, map, HL, 'e');
      HM.ip = handle(L, map, HL, 'ip');
    } else {
      // the handle not dragged follows the plan (the IP moves with the Echo)
      const o = DRAG == 'e' ? 'ip' : 'e',
        p = o == 'e' ? P.E : P.IP;
      if (HM[o]) HM[o].setLatLng(deps.toLL(p.x, p.y));
    }
    if (fit) {
      fit = false;
      try {
        map.invalidateSize();
        map.fitBounds(L.latLngBounds(fitPts(S.zoom).map(p => deps.toLL(p.x, p.y))), {
          padding: [30, 30],
          animate: false,
        });
      } catch (e) {
        /* none */
      }
    }
    if (!DRAG) fixTags();
  }
  // the handles: E (a yellow cross) and the IP (a lime triangle); dragged by hand (pointer events, the map does not pan meanwhile). The page follows
  // the handle at each frame; the choice is kept at the release
  const HSVG = {
    e: '<svg width="34" height="34" viewBox="-17 -17 34 34"><circle r="8" fill="rgba(11,15,20,.6)" stroke="#ffd23f" stroke-width="2.2"/><path d="M-13 0h26M0-13v26" stroke="#ffd23f" stroke-width="1.6"/></svg>',
    ip: '<svg width="34" height="34" viewBox="-17 -17 34 34"><path d="M0-9l8 13h-16z" fill="#a3e635" stroke="#0b0f14" stroke-width="1.4"/></svg>',
  };
  function handle(L, map, HL, k) {
    const p0 = k == 'e' ? P.E : P.IP,
      mk = L.marker(deps.toLL(p0.x, p0.y), {
        keyboard: false,
        zIndexOffset: 1000,
        icon: L.divIcon({
          className: 'cshdl cshdl' + k,
          html: `<span title="${k == 'e' ? 'Drag to move the Echo point' : 'Drag to move the IP: on a letter, or on a radial'}">${HSVG[k]}</span>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        }),
      }).addTo(HL);
    const el = mk.getElement();
    if (!el) return mk;
    el.addEventListener('pointerdown', ev => {
      if (ev.button) return;
      ev.preventDefault();
      ev.stopPropagation();
      DRAG = k;
      const pan = map.dragging.enabled();
      if (pan) map.dragging.disable();
      const keep = JSON.stringify(st.f[X.me.key] || {});
      let raf = 0,
        last = null;
      const kmAt = e => {
        const q = map.containerPointToLatLng(map.mouseEventToContainerPoint(e)),
          [x, y] = kmXY(q.lat, q.lng);
        return { q, x, y };
      };
      const apply = p => {
        if (k == 'e') return setMany({ echo: 'drag', ex: +p.x.toFixed(3), ey: +p.y.toFixed(3) });
        const b = brg(P.E, p),
          d = Math.max(5, Math.min(40, Math.round(nm(P.E, p)))),
          L2 = Object.entries(LETTERS).find(([, lb]) => Math.abs(n180(b - lb)) <= CROSS_DEG);
        setMany(
          L2 ? { hold: L2[0], rad: null, dist: d } : { hold: 'R', rad: Math.round(mag(b, P.E.x, P.E.y)) % 360, dist: d }
        );
      };
      const mv = e => {
        const p = kmAt(e);
        if (!isFinite(p.x) || !isFinite(p.y)) return;
        mk.setLatLng(p.q);
        last = p;
        if (!raf)
          raf = requestAnimationFrame(() => {
            raf = 0;
            if (!last || !DRAG) return;
            apply(last);
            compute();
            if (X && X.ok) live();
          });
      };
      const up = e => {
        document.removeEventListener('pointermove', mv);
        document.removeEventListener('pointerup', up);
        if (pan) map.dragging.enable();
        const p = kmAt(e);
        DRAG = null;
        // a click without a move keeps the plan
        if (last && isFinite(p.x) && isFinite(p.y)) apply(p);
        else st.f[X.me.key] = JSON.parse(keep);
        save();
        update();
        roeNow();
      };
      document.addEventListener('pointermove', mv);
      document.addEventListener('pointerup', up);
    });
    return mk;
  }

  // ---- the cards
  const nineShort = () => {
    const N = nine();
    return [
      'IP ' + N[0][2] + ' · HDG ' + N[1][2] + ' · ' + N[2][2],
      'ELEV ' + N[3][2] + ' · ' + (N[4][2] == '____' ? 'DESC ____' : N[4][2]),
      'LOC ' + N[5][2],
      'MARK ' + N[6][2],
      'FRND ' + N[7][2] + ' · EGRS ' + N[8][2],
    ];
  };
  const oaLine = o => o.k + ' ' + n360(o.brg).toFixed(1) + '° ' + o.nm.toFixed(1) + ' NM ' + fmt(o.ft);
  // shorter, for the narrow column of the Smart mission
  const oaShort = o => o.k + ' ' + n360(o.brg).toFixed(1) + '° ' + o.nm.toFixed(1) + 'NM ' + Math.round(o.ft);
  // a threat: its ring, where it is from the Echo
  const thrLine = t =>
    t.name.toUpperCase() + ' ' + (t.rng / KM_NM).toFixed(0) + 'NM RING · ' + card8(t.b) + ' ' + t.d.toFixed(0) + ' NM';
  const keyOf = () => {
    const pm = playMin();
    return [
      ['IP · HOLD', P.call.toUpperCase()],
      ['BLOCK', block2()],
      ['FAH', P.fahTxt],
      ['MIN ALT', kft(P.floor), P.bad.floor || P.bad.block],
      ['RUN-IN', pad3(P.rinM) + '° ' + P.dist.toFixed(0) + ' NM' + (P.off ? ' ' + P.off : '')],
      ['ON STATION', hm(X.win[0]) + '-' + hm(X.win[1])],
      [
        'PLAYTIME',
        pm == null ? '--' : Math.round(pm) + ' MIN',
        playWhy() == 'fuel' && winMin() != null && pm != null && pm < winMin(),
      ],
      ['JTAC', X.jtac ? 'UHF 6' : 'NONE', !X.jtac],
    ];
  };
  const pptText = () =>
    P.ppt
      .filter(p => pptName(p.k))
      .map(p => pptName(p.k))
      .join(' · ');
  function smartData() {
    const red = redChecks();
    const plan = toInk(spec(S.zoom), { view: fitPts(S.zoom) });
    plan.coast = true; // the coastlines under the plan (user, 2026-12-21)
    const thr = thrRows().slice(0, 3);
    return {
      title: X.kind + ' · ' + P.call.toUpperCase(),
      right: X.me.tag,
      key: keyOf(),
      plan,
      planTitle: S.zoom == 'tgt' ? 'TARGET AREA' : 'KEYHOLE',
      legend: 'ECHO ' + echoTxt() + ' · RINGS 10 NM · INTEL AS OF ' + hm(X.now),
      blocks: [
        ...(red.length ? [['CHECK', red.map(r => [r[0].toUpperCase(), true])]] : []),
        ['9-LINE · PLANNED', nineShort()],
        [
          'HOLD',
          [
            (S.turn == 'L' ? 'LEFT' : 'RIGHT') + ' HAND · ' + S.leg + ' NM LEG',
            'BLOCK ' + block2() + ' · MIN ALT ' + fmt(P.floor),
          ],
        ],
        ['PPT · TYPE THE OA ON BOARD', [pptText() || 'ECH · IP1', ...P.oa.map(oaLine)]],
        ['A-G', X.ag.length ? X.ag.map(a => a.toUpperCase()) : ['NONE']],
      ],
      boxTitle: 'THREATS · ROE',
      sop: [...roeLines(P, false), ...thr.map(thrLine)],
      empty: 'NO THREAT NEAR THE ECHO',
    };
  }
  function briefData() {
    return {
      title: 'CAS BRIEF' + (X.kind == 'CAS' ? '' : ' · ' + X.kind),
      right: X.me.tag,
      key: keyOf(),
      checkin: ci(),
      nine: nine(),
      remarks: remarks(),
      readback: 'READBACK LINES 4 · 6 · RESTRICTIONS',
      jtac: X.jtac ? short(X.jtac.name).toUpperCase() + ' · UHF 6' : 'NO JTAC OF BMS FOR THIS FLIGHT',
    };
  }
  function classicData() {
    const pm = playMin(),
      N = nine();
    return {
      head: X.kind + ' · ' + P.call.toUpperCase() + ' · BLOCK ' + block2(),
      rowsHead: '9-LINE PLANNED · DTC · THREATS',
      title: X.me.name + ' · ' + X.me.n + '× ' + X.me.ac,
      sub:
        'ON STATION ' +
        hm(X.win[0]) +
        '-' +
        hm(X.win[1]) +
        ' · STPT ' +
        X.cas.map(i => X.route[i].n).join(', ') +
        ' · INTEL AS OF ' +
        hm(X.now),
      box: [
        ['IP · HOLD', P.call.toUpperCase(), 'block ' + block2() + ' · ' + (S.turn == 'L' ? 'left' : 'right') + ' hand'],
        [
          'FAH',
          P.fahTxt,
          'run-in ' + pad3(P.rinM) + '°' + (P.off ? ' · offset ' + (P.off == 'R' ? 'right' : 'left') : ''),
        ],
        [
          'MIN ALT',
          fmt(P.floor) + ' MSL',
          P.aaaE.length ? 'over the AAA seen' : 'no AAA seen',
          P.bad.floor || P.bad.block,
        ],
        [
          'PLAYTIME',
          pm == null ? '--' : Math.round(pm) + ' min',
          playWhy() == 'fuel' ? 'fuel' : 'ATO window',
          playWhy() == 'fuel' && winMin() != null && pm != null && pm < winMin(),
        ],
      ],
      warn: redChecks().map(c => c[0]),
      rows: [
        ...N.map(l => [l[0] + ' ' + l[1], l[2]]),
        ['PPT', pptText() || 'ECH · IP1'],
        ...P.oa.map(o => [
          'ECH ' + o.k,
          n360(o.brg).toFixed(1) + '° · ' + o.nm.toFixed(1) + ' NM · ' + fmt(o.ft) + ' ft',
        ]),
        ['JTAC', X.jtac ? short(X.jtac.name) + ' · UHF 6' : 'none', !X.jtac],
        ...(X.ag.length ? X.ag.map((a, i) => [i ? '' : 'A-G', a]) : [['A-G', 'none', true]]),
        ...thrRows()
          .slice(0, 3)
          .map(t => [t.kind == 'sam' ? 'SAM' : 'AAA', t.name + ' · ' + (t.rng / KM_NM).toFixed(0) + ' NM', t.cv]),
      ],
      calls: roeLines(P, true),
      px: null,
    };
  }
  let CL = null;
  async function snapPlan(AR) {
    if (!deps.snap) return null;
    if (pend) await pend; // the map is being opened for the page
    if (!M) {
      failed = false;
      await ensureMap();
      if (!M) return null;
    }
    M.map.invalidateSize();
    paint();
    const S0 = spec(S.zoom),
      H = M.HL;
    // snapMap takes the plan layer off for the picture: the handles too
    H.remove();
    let p = null;
    try {
      p = await snapMap(M, deps, fitPts(S.zoom), AR, false, [P.E, { x: P.E.x + 10 * KM_NM, y: P.E.y }]);
    } finally {
      if (M) H.addTo(M.map);
    }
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
      const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
      if (k == 'combo') drawSmartCombined(x, comboData());
      else if (k == 'brief') drawCasBrief(x, briefData());
      else drawSmartAar(x, smartData());
    }
    return c;
  }
  // the CAS brief has the look of the Smart cards: "Smart" in its name, so Add all Smart cards takes it (app/kneeboard.js kbAddAll)
  const cardName = k =>
    (k == 'map'
      ? 'CAS · '
      : k == 'combo'
        ? 'Smart · Mission · '
        : k == 'brief'
          ? 'Smart · CAS brief · '
          : 'Smart · CAS · ') + X.me.name;
  // ---- the Smart mission: the keyhole as the module, the target, the clouds against the minimum altitude, the ROE / SOP
  let COMBO = null;
  async function comboLoad() {
    try {
      COMBO = deps.combo ? await deps.combo() : null;
    } catch (e) {
      COMBO = null;
    }
  }
  // what the cards say of the target of the task: seen (when, its vehicle), not seen, or no battalion
  const seenTxt = () =>
    X.tgt
      ? X.tgt.spotted
        ? seenAt(X.tgt) + (X.tgt.veh ? ' · ' + X.tgt.veh.toUpperCase() : '')
        : 'NOT SEEN'
      : 'NO ENEMY BATTALION AT THE STPT';
  /** the target of the task for the Smart mission card of an attack (A-G > Pop-up, HADB, TOSS; 1.5.0-beta.86, user), without the page shown: {name ('' = no
   *  battalion), seen, at (km, only when it is seen), pts (the CAS steerpoints), lines} or null when the flight is no CAS */
  function target() {
    try {
      compute();
      if (!X || !X.ok || !P) return null;
      return {
        name: X.tgt ? short(X.tgt.name).toUpperCase() : '',
        seen: seenTxt(),
        at: X.tgt && X.tgt.spotted ? { x: X.tgt.x, y: X.tgt.y } : null,
        pts: X.cas.map(i => ({ x: X.route[i].x, y: X.route[i].y })),
        lines: ['FRIENDLIES ' + P.l8, ...thrRows().slice(0, 2).map(thrLine)],
      };
    } catch (e) {
      return null;
    }
  }
  function comboData() {
    const D = smartData(),
      B = COMBO || {},
      W0 = B.wx ? wxAtTarget(B.wx, P.floor) : null,
      check = !W0
        ? null
        : W0.base == null
          ? { label: 'NO CLOUD ✓' }
          : W0.base > P.floor
            ? { label: 'BASE ' + kft(W0.base) + ' OVER THE MIN ALT ✓' }
            : { label: 'BASE ' + kft(W0.base) + ' UNDER THE MIN ALT', bad: true },
      red = redChecks().map(c => c[0].toUpperCase()),
      thr = thrRows().slice(0, 3);
    return {
      title: 'MISSION · ' + X.kind,
      right: D.right,
      key: D.key,
      mod: {
        kind: 'aa',
        label: 'KEYHOLE',
        plan: D.plan,
        lines: [
          P.call.toUpperCase() + ' · BLOCK ' + block2(),
          'RUN-IN ' + pad3(P.rinM) + (P.off ? ' ' + P.off : '') + ' · ' + P.dist.toFixed(1) + ' NM',
          'FAH ' + P.fahTxt + ' · MIN ' + kft(P.floor),
          'EGRESS ' + P.egCall.toUpperCase(),
          'ELEV ' + nine()[3][2],
          'FRND ' + P.l8,
          pptText() || 'ECH · IP1',
          ...P.oa.map(oaShort),
        ],
        line: D.legend,
      },
      tgt: null,
      sam: {
        label: 'TARGET',
        name: X.tgt ? short(X.tgt.name).toUpperCase() : 'STPT ' + P.st0.n,
        text: [seenTxt(), 'FRIENDLIES ' + P.l8, ...thr.map(thrLine)],
        sketch: false,
      },
      wx: W0,
      windLabel: 'WIND ' + kft(P.block),
      check,
      roe: B.roe || null,
      wxLabel: 'WEATHER',
      last: ['FAH ' + P.fahTxt + ' · ABOVE ' + kft(P.floor) + ' · ABORT IN THE CLEAR', red.join(' · ')],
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
        CL.px = await busyRun('Preparing the CAS cards…', () => snapPlan(B.w / B.h));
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
      if (!(await ready())) return deps.toast('CAS card: ' + (X ? X.why : 'no flight'), true);
    } finally {
      if (btn) btn.disabled = false;
    }
    await addCards(deps, KINDS, drawCard, cardName, 'Add CAS cards to the Kneeboard', 'cascardkinds', [
      'smart',
      'brief',
    ]);
  }
  async function allCards() {
    if (!(await ready())) return [];
    return allOf(KINDS, drawCard, cardName, 'CAS');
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
      if (shown && !DRAG) update();
    },
    leave: () => {
      shown = false;
      detachMap();
    },
    target,
    usable: () => {
      const c = deps.ctx();
      return !!(c && c.ok);
    },
    roeNow,
    // the orange tab (core/weaponspage.js tabWarn): the page plans the keyhole of a Pre-Plan CAS flight without a JTAC (user, 1.5.0-beta.4)
    warn: () => {
      const c = deps.ctx();
      if (!c || !c.ok) return '';
      if (c.jtac) return 'The JTAC of BMS gives the Echo point and the IP: the keyhole can be different.';
      return c.kind != 'PRE-PLAN CAS' ? 'Not a Pre-Plan CAS flight: the Echo point and the IP can change.' : '';
    },
    // Display > CAS of the Map page: the plan without the handles (E and the IP as dots)
    overlay: o => {
      compute();
      if (!X || !X.ok) return false;
      if (!o.map._csR) {
        o.map.createPane('csP').style.zIndex = 470;
        o.map._csR = o.L.canvas({ pane: 'csP' });
      }
      const fix = layers(o.L, o.map, o.WL, false);
      // the tags are placed once they are on the map (the Map page moves the group onto it)
      setTimeout(() => requestAnimationFrame(fix), 0);
      return true;
    },
    // for the tests
    plan: () => (
      compute(),
      X && X.ok
        ? {
            S,
            echo: P.echo,
            E: P.E,
            IP: P.IP,
            call: P.call,
            letter: P.letter,
            radT: P.radT,
            dist: P.dist,
            fah: P.fahTxt,
            off: P.off,
            egT: P.egT,
            floor: P.floor,
            block: P.block,
            checks: P.checks,
            bad: P.bad,
            ppt: P.ppt.map(p => p.k),
            oa: P.oa,
            play: playMin(),
            elev: elevNow(),
            nine: nine(),
          }
        : { why: X ? X.why : 'no ctx' }
    ),
    spec: () => {
      compute();
      return X && X.ok
        ? spec(S.zoom)
            .filter(s => s.map !== false)
            .map(s => s.t)
        : [];
    },
    smart: () => (compute(), X && X.ok ? smartData() : null),
    brief: () => (compute(), X && X.ok ? briefData() : null),
    cardCanvas: async k => ((await ready(k == 'map')) ? drawCard(k || 'smart') : null),
    _test: o => {
      if (o.ctx) deps.ctx = o.ctx;
      if ('fuel' in o) FU = o.fuel;
      if ('elev' in o) deps.elev = o.elev;
      if ('gunElev' in o) deps.gunElev = o.gunElev;
      if (o.roeSet) deps.roeSet = o.roeSet;
      EL = { k: '', v: null };
    },
  };
}
