// @ts-check
// A-G > Interdiction: the AI, BAI and SCAR flights (core/interdiction.js). The page as TASMO (core/tasmopage.js): the intel (Spotted | Estimated), the
// kill box (a GARS cell or quadrant, open or closed, its floor and ceiling), the search pattern (AUTO or chosen) and its sliders, the split of a 4-ship,
// the map, the checks, the DTC (the kill box as LINEs, PPT ENT / ECH / EGF). The cards: Smart Interdiction and the classic card with the map (Grid or
// Pattern zoom). Display > Interdiction on the Map page. One list of shapes for the map and the cards (core/aakit.js).
// deps: {esc, toast, confirm, ctx() -> X, toLL, attach, detach, snap, kbAdd, cyclePlan, planMode, elev(pts {n, e} ft) -> heights | null,
//   fuel(key) -> Promise<{extra lb, rate lb/min} | null>, wxBase() -> Promise<ft | null>, dtcLines(F, name), dtcSame(F), roeSet(block), addPpt, ppts,
//   pagePpt}
// X: {ok, why, mis, me {key, name, n, ac, tag}, kind 'AI' | 'BAI' | 'SCAR', sd [{n, x, y, arr}], entry {x, y}, now (ms), tot (ms),
//   units [{id, name, cat, gk, x, y, wps, spotted}], friends [{x, y}], threats [{x, y, rng, kind, name}], flot [{x, y}] | null, ag [text], lrc (kt) | null}
import D0 from '../data/index.js';
import { toLL as kmLL, fromLL as kmXY } from './mapdata.js';
import {
  KM_NM,
  FT_KM,
  unitAt,
  estimate,
  ellipse,
  killBox,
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
  KB_FRIEND_KM,
  CROSS_KM,
  SPEED_ERR,
} from './interdiction.js';
import { pptAct, pptCls, pptLook } from './pageppt.js';
import { mapKeep } from './mapkeep.js';
import { SC_W, SC_H } from './smartcard.js';
import { drawSmartAar } from './smartaar.js';
import { planExtent } from './smartaa.js';
import { drawAACard, aaBox, AAC_W, AAC_H } from './aacard.js';
import { busyRun } from './busy.js';
import { drawLeaflet, toPx, toInk, snapMap, addCards, allOf, hm, h3 } from './aakit.js';

const COL = {
  box: '#4f8cff',
  grid: '#7aa7ff',
  flot: '#3ddc84',
  sam: '#e5484d',
  aaa: '#f0b040',
  pat: '#38bdf8',
  pat2: '#b07cff',
  est: '#f5d742',
  spot: '#ff6b6b',
  me: '#3ddc84',
};
const KINDS = [
  ['smart', 'Smart Interdiction'],
  ['map', 'With the map'],
];
const PFL = ['Map filters', 'No filters', 'Plan', 'Plan + PPT'];
const fmt = v => (v == null || !isFinite(v) ? '--' : Math.round(v).toLocaleString('en-US'));
const ll = (x, y) => kmLL(x, y),
  xy = (la, lo) => kmXY(la, lo);
// the PPT of the page: ENT the entry point (the start of the pattern), ECH the echo point (the hold), EGF the enemy ground force (the datum). Types of
// the Ppt.ini of BMS.
const PP = {
  ent: { code: 'ENT', re: /entry/i, lab: 'the start of the pattern' },
  ech: { code: 'ECH', re: /echo/i, lab: 'the hold' },
  egf: { code: 'EGF', re: /enemy ground/i, lab: 'the datum' },
};

export function createIntPage(deps) {
  const { esc } = deps,
    root = document.createElement('div');
  root.id = 'wpint';
  let st = { f: {}, view: 'map' },
    X = null,
    S = null, // the choices of the flight
    U = [], // the units shown: [{...unit, e (estimate), est (an estimate, not a sighting)}]
    T = null, // the unit of the datum
    DT = null, // the datum {p, a, b, hdg, moving, km, now}
    K = null, // the kill box
    A = null, // the default altitudes
    PAT = null, // the pattern
    SPL = null, // the split
    FU = {}, // the fuel of each flight: {extra, rate} | null
    WXB = undefined,
    M = null,
    pend = null,
    failed = false,
    fit = true,
    fitKey = '',
    shown = false,
    GRID = null; // the terrain of the Smart card
  try {
    const o = JSON.parse(sessionStorage.getItem('int1') || 'null');
    if (o && typeof o == 'object' && o.f) st = { ...st, ...o };
  } catch (e) {
    /* none */
  }
  const save = () => {
    try {
      sessionStorage.setItem('int1', JSON.stringify(st));
    } catch (e) {
      /* none */
    }
  };

  // ---- the numbers
  function compute() {
    X = deps.ctx();
    U = [];
    T = DT = K = A = PAT = SPL = null;
    if (!X || !X.ok) return;
    const raw = st.f[X.me.key] || {};
    S = {
      src: raw.src == 'est' ? 'est' : 'spot',
      unit: raw.unit || '',
      size: raw.size == 'cell' ? 'cell' : 'quad',
      pat: raw.pat || 'auto',
      sp: +raw.sp || 0,
      leg: +raw.leg || 0,
      kt: +raw.kt || 0,
      floor: +raw.floor || 0,
      ceil: +raw.ceil || 0,
      split: raw.split ? 1 : 0,
      zoom: raw.zoom == 'pat' ? 'pat' : 'grid',
      ppt: raw.ppt && typeof raw.ppt == 'object' ? raw.ppt : {},
    };
    const sd0 = X.sd[0],
      age = Math.max(0, (X.tot - X.now) / 60000);
    // the units: Spotted = what our side saw, moved on by its own heading and speed (dead reckoning); Estimated = the command estimate from the route
    // of the unit (the campaign file), the units not spotted too
    U = X.units
      .filter(u => S.src == 'est' || u.spotted)
      .map(u => {
        let e;
        if (S.src == 'est') e = estimate(u, X.now, X.tot);
        else {
          const s = unitAt(u, X.now),
            km = s.moving ? (s.kmh * age) / 60 : 0,
            r = ((s.hdg || 0) * Math.PI) / 180,
            p = { x: s.x + Math.sin(r) * km, y: s.y + Math.cos(r) * km };
          e = {
            p,
            a: Math.max(CROSS_KM, km * SPEED_ERR),
            b: CROSS_KM,
            hdg: s.hdg,
            moving: s.moving,
            km,
            now: { x: s.x, y: s.y },
          };
        }
        return { ...u, e, d: Math.hypot(e.p.x - sd0.x, e.p.y - sd0.y) };
      })
      .sort((a, b) => a.d - b.d);
    T = U.find(u => u.id == S.unit) || U[0] || null;
    DT = T ? T.e : null;
    K = killBox(DT ? DT.p : sd0, S.size, ll, xy);
    A = boxAlts(X.threats, K.poly);
    if (!S.floor) S.floor = A.floor;
    if (!S.ceil || S.ceil <= S.floor) S.ceil = Math.max(S.floor + 2000, A.floor == S.floor ? A.ceil : S.floor + 10000);
    const kind = S.pat == 'auto' ? autoPattern({ datum: DT, age, spotted: !!(T && T.spotted) }) : S.pat,
      dleg = DT ? Math.round(2 * (kind == 'creep' ? DT.b : Math.max(DT.a, DT.b)) + 2) : 10;
    if (!S.sp) S.sp = 3.8; // half a keypad (5' of latitude ≈ 9.3 km, the keypad 7.6 km wide at 37° N; estimated)
    if (!S.leg) S.leg = Math.max(4, Math.min(20, dleg));
    const lrc = X.lrc || (FU[X.me.key] && FU[X.me.key].kt); // the speed of the Fuel plan at the steerpoint (its LRC)
    if (!S.kt) S.kt = lrc ? Math.max(300, Math.min(480, Math.round(lrc / 10) * 10)) : 420;
    PAT = pattern({
      kind: (kind == 'creep' || kind == 'sector' || kind == 'square') && !DT ? 'parallel' : kind,
      datum: DT,
      box: K.poly,
      sp: S.sp,
      leg: S.leg,
      entry: X.entry,
    });
    SPL = S.split && X.me.n >= 4 ? split(PAT, S.floor, S.ceil) : null;
  }
  const age = () => (X ? Math.max(0, (X.tot - X.now) / 60000) : 0);
  const open = () => !X.friends.some(f => inPoly(f, K.poly) || toLine(f, K.poly) <= KB_FRIEND_KM);
  const playMin = () => {
    const f = FU[X.me.key];
    return f && f.rate > 0 ? Math.max(0, f.extra) / f.rate : null;
  };
  const patMin = () => patternMin(PAT, S.kt);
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
      patMin: patMin(),
      base: WXB == null ? null : WXB,
      age: age(),
      sdKm: DT ? Math.hypot(DT.p.x - X.sd[0].x, DT.p.y - X.sd[0].y) : null,
      agWpn: X.ag.length > 0,
    });
  }
  const set = (k, v) => {
    const f = { ...(st.f[X.me.key] || {}), [k]: v };
    // a new intel source, unit, box or pattern: the sliders that follow them come back to their defaults
    if (k == 'src' || k == 'unit') Object.assign(f, { leg: 0, floor: 0, ceil: 0 });
    if (k == 'size') Object.assign(f, { floor: 0, ceil: 0 });
    if (k == 'pat') f.leg = 0;
    if (k == 'floor' && f.ceil && f.ceil <= v) f.ceil = v + 2000;
    st.f[X.me.key] = f;
    save();
  };

  // ---- the shapes: the map, the classic card, the Smart card
  function spec(zoom) {
    const out = [];
    // the kill box, its quadrant lines and the keypads of the quadrant of the datum
    out.push({ t: 'poly', pts: K.poly, col: COL.box, w: 3, close: true, ink: { w: 2 }, fit: zoom != 'pat' });
    if (S.size == 'cell')
      K.quads.forEach(q =>
        out.push({ t: 'poly', pts: q, col: COL.grid, w: 1, dash: [6, 4], ink: { w: 0.8, dash: [4, 3] }, fit: false })
      );
    [...K.kv, ...K.kh].forEach(q =>
      out.push({
        t: 'poly',
        pts: q,
        col: COL.grid,
        w: 1,
        dash: [2, 4],
        ink: { w: 0.6, dash: [1, 3], grey: true },
        fit: false,
      })
    );
    out.push({
      t: 'label',
      p: K.poly[0],
      text: K.name + ' ' + (open() ? 'OPEN' : 'CLOSED') + ' ' + kft(S.floor) + '-' + kft(S.ceil),
      col: COL.box,
      ink: { bold: true, at: 'se' },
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
    // the threats near the box
    X.threats
      .filter(t => toLine(t, K.poly) <= t.rng + 20)
      .forEach(t => {
        out.push({
          t: 'ring',
          c: t,
          r: t.rng,
          col: t.kind == 'sam' ? COL.sam : COL.aaa,
          w: 1.5,
          dash: [4, 4],
          ink: { red: t.kind == 'sam' },
        });
        out.push({ t: 'dot', p: t, col: t.kind == 'sam' ? COL.sam : COL.aaa, k: 'tri' });
        out.push({
          t: 'label',
          p: t,
          text: t.name,
          col: t.kind == 'sam' ? COL.sam : COL.aaa,
          ink: { red: t.kind == 'sam' },
        });
      });
    // the units: where seen (red) or estimated (yellow, dashed); the area of the estimate (dashed); the datum
    U.forEach(u => {
      const side = S.src == 'est' && !u.spotted ? 'unknown' : 'hostile',
        isT = u === T;
      if (u.e.km > 0.2 || isT)
        out.push({
          t: 'poly',
          pts: ellipse(u.e.p, u.e.a, u.e.b, u.e.hdg),
          col: side == 'unknown' ? COL.est : COL.spot,
          w: isT ? 2 : 1,
          dash: [5, 4],
          close: true,
          ink: { w: isT ? 1.2 : 0.8, dash: [3, 3] },
          fit: isT && zoom == 'pat',
        });
      out.push({ t: 'sym', p: u.e.p, gk: u.gk, side, est: side == 'unknown' || u.e.km > 0.2 });
      if (isT || U.length <= 6)
        out.push({
          t: 'label',
          p: u.e.p,
          text: (isT ? 'DATUM · ' : '') + u.name + (u.e.moving ? ' ' + h3(u.e.hdg) : ''),
          col: side == 'unknown' ? COL.est : COL.spot,
          ink: { bold: isT, text: (isT ? 'DATUM ' : '') + u.name.toUpperCase() },
        });
    });
    // the pattern (one colour an element when split), its entry and echo points
    if (SPL)
      SPL.forEach((e, i) =>
        out.push({
          t: 'poly',
          pts: e.pts,
          col: i ? COL.pat2 : COL.pat,
          w: 2,
          ink: { w: 1.5, dash: i ? [5, 3] : [] },
          fit: zoom == 'pat',
        })
      );
    else out.push({ t: 'poly', pts: PAT.pts, col: COL.pat, w: 2, ink: { w: 1.5 }, fit: zoom == 'pat' });
    // the entry point: a square, unless it is on the datum (sector, square): the symbol of the unit stays visible
    const onDatum = DT && Math.hypot(PAT.ent.x - DT.p.x, PAT.ent.y - DT.p.y) < 0.5;
    out.push(
      { t: 'dot', p: PAT.ent, col: COL.pat, k: 'sq', ...(onDatum ? { ink: false, map: false } : {}) },
      { t: 'label', p: PAT.ent, text: 'ENT', col: COL.pat, ink: { bold: true } }
    );
    out.push({ t: 'dot', p: PAT.ech, col: COL.pat, k: 'dot' }, { t: 'label', p: PAT.ech, text: 'ECH', col: COL.pat });
    // the search and destroy steerpoints of the flight
    X.sd.forEach(s => {
      out.push({ t: 'dot', p: s, col: COL.me, k: 'dot', ink: false });
      out.push({ t: 'label', p: s, text: 'STPT ' + s.n, col: COL.me, ink: false });
    });
    return out;
  }
  const layers = (L, map, WL) => drawLeaflet(L, map._inR, WL, deps.toLL, spec('grid'), esc);

  // ---- the page
  const kv = (a, b, c) => `<span>${a}</span><b${c ? ` class="${c}"` : ''}>${b}</b>`;
  const seg = (k, opts, c) =>
    `<span class="seg">${opts.map(([v, l, t]) => `<button type="button" class="${String(c) === String(v) ? 'on' : ''}" data-inset="${k}" data-v="${v}"${t ? ` title="${esc(t)}"` : ''}>${l}</button>`).join('')}</span>`;
  const row = (l, c) => `<div class="wrow"><label>${l}</label>${c}</div>`;
  const SL = {
    floor: ['Floor', [1000, 40000, 500], v => fmt(v) + ' ft'],
    ceil: ['Ceiling', [3000, 50000, 500], v => fmt(v) + ' ft'],
    sp: ['Leg spacing', [2, 8, 0.1], v => v.toFixed(1) + ' km'],
    leg: ['Leg length', [4, 20, 1], v => v + ' km'],
    kt: ['Search speed', [300, 480, 10], v => v + ' kt'],
  };
  const slBad = k =>
    (k == 'floor' && A && A.aaa > S.floor) ||
    (k == 'floor' && WXB != null && WXB < S.floor) ||
    (k == 'kt' && playMin() != null && patMin() > playMin());
  const slr = k => {
    const [lab, r, f] = SL[k];
    return `<div class="slr${slBad(k) ? ' bad' : ''}"><label>${lab}</label><input type="range" min="${r[0]}" max="${r[1]}" step="${r[2]}" value="${S[k]}" data-insl="${k}"><em data-ine="${k}">${f(S[k])}</em></div>`;
  };
  function build() {
    if (!X || !X.ok) {
      root.innerHTML = `<div class="wcard sdnone fx${X && X.mis ? ' wlow' : ''}"><h3>Interdiction</h3><p class="hint">${esc(X ? X.why : '')}</p></div>`;
      return;
    }
    root.innerHTML = `<div class="wpg sdg dg ts ib"><div class="wpl sdl"><div class="wcard" id="inintel"></div><div class="wcard" id="inbox"></div><div class="wcard" id="inpat"></div></div>
      <div class="wpc"><div class="wcard"><div class="wh"><h3>Kill box<span class="wtip" title="${esc(
        'GARS: a cell of 30 minutes (618LL), 4 quadrants of 15 minutes (1 NW, 2 NE, 3 SW, 4 SE), 9 keypads of 5 minutes in a quadrant (1 NW to 9 SE, as a telephone). Say a place as cell, quadrant and keypad: "618LL 2-9". Blue box: air attack only. OPEN: attack without more coordination. CLOSED: get clearance first.'
      )}">ⓘ</span></h3><span style="flex:1"></span><button class="btn g" type="button" data-infit>Fit view</button><button class="btn g" type="button" style="min-width:104px" data-inpf>Map filters</button></div>
      <div id="inmapw"><div id="inmap" class="wmapbox"></div><div class="wleg" id="inleg"></div></div></div></div>
      <div class="wpr"><div class="wcard" id="inplan"></div><div id="inwn"></div><div class="wcard" id="indtc"></div></div></div>`;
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
    const fk = X.me.key + ':' + K.name;
    if (fk != fitKey) {
      fitKey = fk;
      fit = true;
    }
    const q = s => /** @type {HTMLElement} */ (root.querySelector(s));
    q('#inintel').innerHTML = intel();
    q('#inbox').innerHTML = boxCard();
    q('#inpat').innerHTML = patCard();
    q('#inleg').innerHTML = legend();
    live();
  }
  // the parts that a slider changes
  function live() {
    const q = s => /** @type {HTMLElement} */ (root.querySelector(s));
    q('#inplan').innerHTML = planCard();
    q('#inwn').innerHTML = checksHtml();
    q('#indtc').innerHTML = dtcCard();
    root.querySelectorAll('[data-ine]').forEach(e => {
      const k = /** @type {HTMLElement} */ (e).dataset.ine;
      e.textContent = SL[k][2](S[k]);
      e.closest('.slr').classList.toggle('bad', !!slBad(k));
    });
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
  function intel() {
    const sel = U.length
      ? `<select data-inunit aria-label="Datum">${U.map(u => `<option value="${esc(u.id)}"${u === T ? ' selected' : ''}>${esc(u.name)} · ${u.d.toFixed(0)} km${u.spotted ? '' : ' · not spotted'}</option>`).join('')}</select>`
      : '';
    return `<div class="wh"><h3>Intel · ${esc(X.kind)}</h3><span style="flex:1"></span>${seg(
      'src',
      [
        ['spot', 'Spotted', 'The units our side saw, moved on by their heading and speed'],
        [
          'est',
          'Estimated',
          'The estimate of the command: where each unit goes, the units not spotted too. An area, not a place.',
        ],
      ],
      S.src
    )}</div>${row('Datum', sel || '<span class="hint">No enemy unit near the task</span>')}<div class="kv">${kv(
      'INTEL AS OF',
      hm(X.now) + ' · ' + Math.round(age()) + ' min before the TOT',
      age() > 60 ? 'sdw' : ''
    )}${kv('TOT', hm(X.tot) + ' · STPT ' + X.sd.map(s => s.n).join(', '))}${
      T
        ? kv('UNIT', esc(T.cat) + (T.spotted ? ' · spotted' : ' · NOT SPOTTED'), T.spotted ? '' : 'sdw') +
          kv(
            'MOVEMENT',
            DT.moving ? 'moving ' + h3(DT.hdg) + '° · ' + DT.km.toFixed(0) + ' km since the intel' : 'stationary'
          ) +
          kv(
            'AREA',
            DT.km > 0.2 ? '±' + DT.a.toFixed(1) + ' × ±' + DT.b.toFixed(1) + ' km' : '±' + DT.b.toFixed(1) + ' km'
          )
        : ''
    }</div>`;
  }
  function boxCard() {
    return `<div class="wh"><h3>Kill box ${esc(K.name)}</h3><span style="flex:1"></span>${seg(
      'size',
      [
        ['quad', 'Quadrant'],
        ['cell', 'Cell'],
      ],
      S.size
    )}</div><div class="kv">${kv('STATUS', open() ? 'OPEN' : 'CLOSED · friendly units near', open() ? '' : 'sdw')}${kv(
      'DATUM',
      esc(K.at)
    )}${kv('AAA', A.aaa ? 'up to ' + fmt(A.aaa) + ' ft (estimated)' : 'none spotted')}</div>${slr('floor')}${slr('ceil')}`;
  }
  function patCard() {
    return `<h3>Search pattern</h3><div class="wbtns inpb">${[
      ['auto', 'AUTO'],
      ['creep', 'Creeping'],
      ['sector', 'Sector'],
      ['square', 'Square'],
      ['parallel', 'Parallel'],
    ]
      .map(
        ([v, l]) =>
          `<button type="button" class="btn${S.pat == v ? '' : ' g'}" data-inset="pat" data-v="${v}">${l}</button>`
      )
      .join('')}</div>${slr('sp')}${slr('leg')}${slr('kt')}${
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
            )
          )
        : ''
    }${zoomRow()}`;
  }
  function planCard() {
    const pm = playMin();
    return `<h3>Plan</h3><div class="kv">${kv('PATTERN', PNAME[PAT.kind] + (S.pat == 'auto' ? ' (AUTO)' : ''))}${kv(
      'LENGTH',
      (PAT.km / KM_NM).toFixed(0) + ' NM · ' + Math.round(PAT.legs) + ' legs'
    )}${kv('TIME', Math.round(patMin()) + ' min at ' + S.kt + ' kt', pm != null && patMin() > pm ? 'wbad' : '')}${kv(
      'PLAYTIME',
      pm == null ? '--' : Math.round(pm) + ' min (fuel plan)'
    )}${kv('ENTRY', h3(bearing(PAT.ent, PAT.pts[1] || PAT.ent)) + '° · ECHO ' + (DT ? (Math.hypot(PAT.ech.x - DT.p.x, PAT.ech.y - DT.p.y) / KM_NM).toFixed(0) + ' NM from the datum' : ''))}${
      SPL
        ? kv('LEAD ELEMENT', kft(SPL[0].lo) + '-' + kft(SPL[0].hi)) +
          kv('2ND ELEMENT', kft(SPL[1].lo) + '-' + kft(SPL[1].hi))
        : ''
    }${kv('A-G', X.ag.length ? esc(X.ag.join(' · ')) : 'none', X.ag.length ? '' : 'sdw')}</div>`;
  }
  function legend() {
    const it = (c, t, d) =>
      `<span><i style="border-top:2px ${d ? 'dashed' : 'solid'} ${c};width:18px;display:inline-block;vertical-align:middle;margin-right:4px"></i>${t}</span>`;
    return [
      it(COL.box, 'KILL BOX'),
      it(COL.flot, 'FLOT', true),
      it(COL.spot, 'SPOTTED', true),
      it(COL.est, 'ESTIMATED', true),
      it(COL.pat, 'PATTERN'),
      ...(SPL ? [it(COL.pat2, '2ND ELEMENT')] : []),
      it(COL.sam, 'SAM', true),
      it(COL.aaa, 'AAA / SHORAD', true),
    ].join(' ');
  }

  // ---- the DTC: the lines (core/mapview.js autoAA) and the PPT
  const linesOf = () => ({ parts: dtcLines(K, X.flot), sit: 9, sitName: 'MISC', key: 'int' });
  function dtcCard() {
    return `<h3>DTC</h3><div class="wbtns"><button class="btn" type="button" data-indtc title="${esc(
      'LINE 1 the kill box, LINE 2 the quadrant lines, LINE 3 the keypads of the quadrant of the datum, LINE 4 the FLOT (else more keypad lines). The lines written before by this page are replaced, after asking.'
    )}">Write KILL BOX lines</button>${pptBtn('ent')}${pptBtn('ech')}${pptBtn('egf')}</div>`;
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
  const PPT_BTN = {
    write: ['Write', (n, w) => 'Adds ' + w + ' to the DTC as a PPT named ' + n],
    move: ['Move', (n, w) => 'Moves PPT ' + n + ' of the DTC to ' + w + ' shown now'],
    remove: ['Remove', n => 'Removes PPT ' + n + ' from the DTC'],
  };
  const pptBtn = k => {
    const n = pptName(k),
      ok = !!pptAt(k);
    if (!n || !deps.addPpt)
      return `<button class="btn" type="button" data-inppt="${k}" disabled title="No ${PP[k].code} entry in the Ppt.ini of BMS">Write PPT ${PP[k].code}</button>`;
    const a = ok ? pptOf(k).act : 'write';
    return `<button class="${pptCls(a)}" type="button" data-inppt="${k}"${ok ? '' : ' disabled'} title="${esc(PPT_BTN[a][1](n, PP[k].lab))}">${PPT_BTN[a][0]} PPT ${esc(n)}</button>`;
  };
  const pptSync = () => {
    root.querySelectorAll('[data-inppt]').forEach(b => {
      const k = /** @type {HTMLElement} */ (b).dataset.inppt,
        n = pptName(k);
      if (!n || /** @type {HTMLButtonElement} */ (b).disabled) return;
      const a = pptOf(k).act;
      b.textContent = PPT_BTN[a][0] + ' PPT ' + n;
      /** @type {HTMLElement} */ (b).title = PPT_BTN[a][1](n, PP[k].lab);
      pptLook(b, a);
    });
  };
  function pptDo(k) {
    if (!X || !X.ok || !deps.addPpt) return;
    const n = pptName(k),
      at = pptAt(k),
      a = pptOf(k),
      slots = { ...S.ppt };
    if (!n || !at) return;
    if (a.act == 'write') {
      const r = deps.addPpt({
        x: at.x,
        y: at.y,
        name: n,
        label: k == 'ent' ? 'Entry point' : k == 'ech' ? 'Echo point' : 'Enemy ground force',
      });
      if (r && r.slot != null && !r.bad) slots[k] = r.slot;
      if (r) deps.toast(r.msg, r.bad);
    } else if (deps.pagePpt && deps.pagePpt(slots[k], a.act == 'move' ? { x: at.x, y: at.y } : null)) {
      deps.toast('PPT ' + a.p.stpt + ' (' + n + ') ' + (a.act == 'move' ? 'moved.' : 'removed from the DTC.'));
      if (a.act == 'remove') delete slots[k];
    }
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
    if (X && X.ok && deps.roeSet) deps.roeSet(roeBlock());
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
        if (k == 'size' || k == 'src' || k == 'unit') roeNow();
      }
      const pf = /** @type {HTMLElement|null} */ (t.closest('[data-inpf]'));
      if (pf && deps.cyclePlan) {
        pf.textContent = PFL[deps.cyclePlan()];
        paint();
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
      const pp = /** @type {HTMLButtonElement|null} */ (t.closest('[data-inppt]'));
      if (pp && !pp.disabled) pptDo(pp.dataset.inppt);
    };
    root.onchange = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (i.dataset.inunit != null) set('unit', i.value);
      else if (i.dataset.insl) set(i.dataset.insl, +i.value);
      else return;
      update();
      roeNow();
    };
    let raf = 0;
    root.oninput = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (!i.dataset || !i.dataset.insl || !X || !X.ok) return;
      set(i.dataset.insl, +i.value);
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
    const { L, map, WL } = M;
    WL.clearLayers();
    const b = layers(L, map, WL);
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
      ? T.name.toUpperCase() +
        (DT.moving ? ' MOVING ' + h3(DT.hdg) : ' STATIONARY') +
        (T.spotted ? '' : ' · NOT SPOTTED')
      : 'NO INTEL: SEARCH THE BOX';
  function smartData() {
    const red = checks().filter(c => c[1] === true),
      pm = playMin();
    const plan = toInk(spec(S.zoom));
    if (GRID) plan.grid = GRID;
    return {
      title: X.kind + ' · KILL BOX ' + K.name,
      right: X.me.tag,
      key: [
        ['BOX', K.name + ' ' + (open() ? 'OPEN' : 'CLSD'), !open()],
        ['ALT', kft(S.floor) + '-' + kft(S.ceil)],
        ['DATUM', K.at],
        ['TOT', hm(X.tot)],
        ['PATTERN', PNAME[PAT.kind].toUpperCase()],
        ['TIME', Math.round(patMin()) + ' MIN'],
        ['PLAY', pm == null ? '--' : Math.round(pm) + ' MIN', pm != null && patMin() > pm],
        ['INTEL', hm(X.now), age() > 60],
      ],
      plan,
      planTitle: S.zoom == 'pat' ? 'PATTERN' : 'KILL BOX',
      legend: (S.src == 'est' ? 'ESTIMATED' : 'SPOTTED') + ' · INTEL AS OF ' + hm(X.now) + ' · GARS ' + K.cell,
      blocks: [
        ...(red.length ? [['CHECK', red.map(r => [r[0].toUpperCase(), true])]] : []),
        ['TARGET', [tgtLine(), ...(T ? ['AREA ±' + DT.a.toFixed(1) + ' × ±' + DT.b.toFixed(1) + ' KM'] : [])]],
        [
          'SEARCH',
          [
            PNAME[PAT.kind].toUpperCase() + ' · ' + S.sp.toFixed(1) + ' KM × ' + S.leg + ' KM',
            S.kt + ' KT · ' + (PAT.km / KM_NM).toFixed(0) + ' NM',
            ...(SPL
              ? ['LEAD ' + kft(SPL[0].lo) + '-' + kft(SPL[0].hi) + ' · 2ND ' + kft(SPL[1].lo) + '-' + kft(SPL[1].hi)]
              : []),
          ],
        ],
        ['PPT', ['ENT START · ECH HOLD' + (DT ? ' · EGF DATUM' : '')]],
        ['A-G', X.ag.length ? X.ag.map(a => a.toUpperCase()) : ['NONE']],
      ],
      boxTitle: 'THREATS · ROE',
      sop: [
        ...roeLines({ name: K.name, open: open(), floor: S.floor, ceil: S.ceil, kind: X.kind }, false),
        ...near().map(t => t.name.toUpperCase() + ' ' + (t.rng / KM_NM).toFixed(0) + 'NM'),
      ],
      empty: 'NO THREAT NEAR THE BOX',
    };
  }
  const near = () => X.threats.filter(t => toLine(t, K.poly) <= t.rng + 10).slice(0, 4);
  function classicData() {
    const pm = playMin();
    return {
      head: X.kind + ' · KILL BOX ' + K.name + ' · ' + (open() ? 'OPEN' : 'CLOSED'),
      rowsHead: 'TARGET · SEARCH · THREATS',
      title: X.me.name + ' · ' + X.me.n + '× ' + X.me.ac,
      sub:
        'TOT ' +
        hm(X.tot) +
        ' · STPT ' +
        X.sd.map(s => s.n).join(', ') +
        ' · INTEL AS OF ' +
        hm(X.now) +
        (S.src == 'est' ? ' (estimated)' : ''),
      box: [
        ['BOX', K.name, kft(S.floor) + '-' + kft(S.ceil) + ' ft'],
        ['DATUM', K.at, T ? (DT.moving ? 'moving ' + h3(DT.hdg) + '°' : 'stationary') : 'no intel'],
        ['PATTERN', PNAME[PAT.kind], Math.round(patMin()) + ' min · ' + S.kt + ' kt'],
        ['PLAY', pm == null ? '--' : Math.round(pm) + ' min', 'from the fuel plan', pm != null && patMin() > pm],
      ],
      warn: checks()
        .filter(c => c[1] === true)
        .map(c => c[0]),
      rows: [
        ['TARGET', T ? T.name + ' · ' + T.cat : 'none'],
        ['AREA', T ? '±' + DT.a.toFixed(1) + ' × ±' + DT.b.toFixed(1) + ' km' : '--'],
        ['SPACING', S.sp.toFixed(1) + ' km · legs ' + S.leg + ' km'],
        ['LENGTH', (PAT.km / KM_NM).toFixed(0) + ' NM · ' + Math.round(PAT.legs) + ' legs'],
        ...(SPL
          ? [
              ['LEAD', kft(SPL[0].lo) + '-' + kft(SPL[0].hi)],
              ['2ND', kft(SPL[1].lo) + '-' + kft(SPL[1].hi)],
            ]
          : []),
        ['PPT', 'ENT start · ECH hold' + (DT ? ' · EGF datum' : '')],
        ['A-G', X.ag.length ? X.ag.join(' · ') : 'none', !X.ag.length],
        ...near().map(t => [
          t.kind == 'sam' ? 'SAM' : 'AAA',
          t.name + ' · ' + (t.rng / KM_NM).toFixed(0) + ' NM',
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
    return p ? { img: p.img, coast: p.coast, nm: p.nm, ...toPx(S0, p.px, p.nm) } : null;
  }
  // the terrain under the plan of the Smart card: a grid of heights over what the plan shows (110 x 49, the box of drawSmartAar)
  async function terrain() {
    GRID = null;
    if (!deps.elev) return;
    const E = planExtent(toInk(spec(S.zoom)), [12, 160, 436, 196]),
      nx = 110,
      ny = 49,
      q = [];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        q.push({
          e: (E.x0 + ((i + 0.5) / nx) * (E.x1 - E.x0)) * FT_KM,
          n: (E.y1 - ((j + 0.5) / ny) * (E.y1 - E.y0)) * FT_KM,
        });
    try {
      const h = await deps.elev(q);
      if (h && h.length == q.length) GRID = { nx, ny, h: h.map(v => (v == null ? null : Math.max(0, v))) };
    } catch (e) {
      GRID = null;
    }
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
      drawSmartAar(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), smartData());
    }
    return c;
  }
  const cardName = k => (k == 'map' ? 'Interdiction · ' : 'Smart · Interdiction · ') + X.me.name;
  async function ready(pic = true) {
    compute();
    if (!X || !X.ok) return false;
    CL = classicData();
    await terrain();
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
  // the zoom of the cards: the whole box (Grid) or the pattern
  function zoomRow() {
    return row(
      'Card zoom',
      seg(
        'zoom',
        [
          ['grid', 'Grid'],
          ['pat', 'Pattern'],
        ],
        S.zoom
      )
    );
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
            at: K.at,
            open: open(),
            pat: PAT.kind,
            km: PAT.km,
            min: patMin(),
            play: playMin(),
            datum: T && T.id,
            units: U.map(u => ({ id: u.id, spotted: u.spotted, moving: u.e.moving })),
            split: SPL ? SPL.length : 0,
            checks: checks(),
            lines: linesOf().parts.map(p => [p[0], p[2].length]),
            alts: A,
          }
        : { why: X ? X.why : 'no ctx' }
    ),
    smart: () => (compute(), X && X.ok ? smartData() : null),
    cardCanvas: async k => ((await ready(k == 'map')) ? drawCard(k || 'smart') : null),
    _test: o => {
      if (o.ctx) deps.ctx = o.ctx;
      if ('fuel' in o) FU = o.fuel;
      if ('base' in o) WXB = o.base;
    },
  };
}
