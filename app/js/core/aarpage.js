// @ts-check
// Performance > AAR: the refuelling of the flight chosen at its tanker (core/aar.js). The tankers of the datacard (TANKER 1 / 2), the rendezvous with its
// ATP-56 name (RV GOLF: en route, the tanker where it is at the time of the Refuel steerpoint; RV ECHO: at the anchor as the tanker passes it; RV HEAD-ON:
// on the first leg, the receiver turns behind the tanker), the distance from the ARIP, the fuel (FULL, to the JOKER, an AMOUNT) from the fuel plan of the Performance page (deps.fuel), the procedure for the boom or the probe
// with the calls by their names, the map (the lent Leaflet map), the cards (Smart AAR, classic with the map), Display > AAR on the Map page, OA1 / OA2 of the
// Refuel steerpoint in the DTC. One list of shapes for the map and the cards (core/aakit.js).
// The page draws inside the Performance page (core/perfpage.js): left() is its card in the left column, mount() the middle and the right columns.
// deps: {esc, toast, confirm, ctx() -> X, cyclePlan, planMode, fuel(wps) -> {plan, need(k), loaded, joker, cap (the tanks full)} | null, toLL, attach, detach, snap, kbAdd, dtc {open, has, setOA}, sop(), trans() -> ft (the transition altitude)}
// X: {ok, why, me {key, name, n, ac, pkgNo, tag}, wps (the waypoints of the flight), k (index of its Refuel steerpoint), tankers [{name, type, tcn, uhf, win,
//     wps}], sop [{id, o, txt}] (the Tanker topics of its SOP)}
import { flOf as flightLevel } from './alt.js';
import {
  trackOf,
  racetrack,
  rendezvous,
  onload,
  procedure,
  methodOf,
  serves,
  tankerKind,
  offset,
  hm,
  CALLS,
  KM_NM,
  JOIN_BELOW,
  HEAD_TRAIL,
  CYCLE_MIN,
  rvSpeeds,
  windFix,
} from './aar.js';
import { toMag } from './magvar.js';
import D0 from '../data/index.js';
import { pptAct, pptCls, pptLook, oaHeld } from './pageppt.js';
import { tankerJB, jokerFor, BASIC } from './fuelplan.js';
import { timed } from './sead.js';
import { kcas } from './airspeed.js';
import { mapKeep } from './mapkeep.js';
import { SC_W, SC_H } from './smartcard.js';
import { drawSmartAar } from './smartaar.js';
import { drawAACard, aaBox, AAC_W, AAC_H } from './aacard.js';
import { busyRun } from './busy.js';
import { fmtLL } from './mapdata.js';
import { drawLeaflet, toPx, toInk, snapMap, addCards, allOf } from './aakit.js';
import { lightMap } from './mapink.js';

const COL = { trk: '#4aa3ff', me: '#3ddc84', anc: '#f0b040', ip: '#b07cff', stpt: '#8b98a8', tk: '#e6edf3' };
const KINDS = [
  ['smart', 'Smart AAR'],
  ['map', 'With the map'],
];
const DIST = [10, 80, 5];
const PFL = ['Map filters', 'No filters', 'Plan', 'Plan + PPT']; // the button of the filters of the map (as DEAD and TASMO)
const ARRIVE = 1000; // the least fuel at the join (lb): as the tanker arrival of the fuel plan
const MODE = { golf: 'RV GOLF', echo: 'RV ECHO', head: 'RV HEAD-ON' };
const fmt = v => (v == null || !isFinite(v) ? '--' : Math.round(v).toLocaleString('en-US'));
const kLb = v => (v == null || !isFinite(v) ? '--' : (Math.round(v / 100) / 10).toFixed(1));

export function createAarPage(deps) {
  const { esc } = deps;
  const flOf = ft => flightLevel(ft, deps.trans ? deps.trans() : 14000); // a flight level from the transition altitude of the theater
  let st = { f: {} },
    X = null, // the context of the flight
    S = null, // the choices for it
    T = null, // the track of the tanker
    R = null, // the rendezvous
    WD = null, // the wind at the join
    V = null, // the speeds of the receiver (rvSpeeds)
    FU = null, // the fuel
    PU = null, // the push: {i (index of the steerpoint in the waypoints), n (its number), next (index of the steerpoint after the refuelling), fixed, list}
    why = '',
    M = null,
    pend = null,
    failed = false,
    fit = true,
    fitKey = '',
    host = null;
  try {
    const o = JSON.parse(sessionStorage.getItem('aar1') || 'null');
    if (o && typeof o == 'object' && o.f && typeof o.f == 'object') st = o;
  } catch (e) {
    /* none */
  }
  const save = () => {
    try {
      sessionStorage.setItem('aar1', JSON.stringify(st));
    } catch (e) {
      /* none */
    }
  };
  // the defaults of a flight: the rendezvous and the offload of its SOP (Tanker), the ARIP 40 NM before the ARCP, a left turn
  const sopOf = id => ((X && X.sop) || []).find(t => t.id == id);
  // the rendezvous of the page and its choice in the SOP (core/roesop.js, Tanker > Rendezvous)
  const RV_SOP = { golf: 'enr', echo: 'anchor', head: 'pp' };
  function defaults() {
    const rv = sopOf('rv'),
      off = sopOf('offload');
    return {
      tk: 0,
      mode: rv && rv.o == 'anchor' ? 'echo' : rv && rv.o == 'pp' ? 'head' : 'golf',
      fill: off && (off.o == 'topoff' || off.o == 'plan') ? 'joker' : 'full',
      amount: 4000,
      dist: 40,
      turn: 'L',
    };
  }

  // the refuelling speed and altitude of the receiver, from its file (read once for each aircraft; null until then or without the BMS folder)
  const RX = new Map();
  function rxLoad(ac) {
    if (!deps.refuel || !ac) return Promise.resolve();
    const q = RX.get(ac);
    if (q) return q.p;
    const o = { v: null, p: null };
    RX.set(ac, o);
    o.p = Promise.resolve(deps.refuel(ac))
      .catch(() => null)
      .then(v => {
        o.v = v;
        // only when it changes the page (the F-16 has the values used without the file)
        if (
          v &&
          host &&
          X &&
          X.me &&
          X.me.ac == ac &&
          T &&
          (v.kcas != T.kcas || Math.min(v.alt, T.alt) != T.ref.alt || T.ref.est)
        )
          update();
      });
    return o.p;
  }
  const rxOf = ac => (RX.get(ac) || { v: null }).v;
  // ---- the numbers
  function compute() {
    X = deps.ctx();
    T = R = FU = PU = null;
    why = '';
    if (!X || !X.ok) return;
    const d = defaults(),
      raw = st.f[X.me.key] || {};
    S = {
      tk: +raw.tk > 0 && +raw.tk < X.tankers.length ? +raw.tk : 0,
      mode: sopOf('rv') ? d.mode : ['golf', 'echo', 'head'].includes(raw.mode) ? raw.mode : d.mode, // the SOP first: the page writes its choice there
      fill: ['full', 'joker', 'amount'].includes(raw.fill) ? raw.fill : d.fill,
      amount: Math.max(0, Math.min(20000, +raw.amount || d.amount)),
      dist: Math.max(DIST[0], Math.min(DIST[1], +raw.dist || d.dist)),
      turn: raw.turn == 'R' ? 'R' : 'L',
      side: raw.side == 'R' ? 'R' : 'L', // the turns of the tanker
      push: +raw.push || 0, // the steerpoint to go to the tanker from (the Refuel steerpoint with no time)
      ppt: raw.ppt && typeof raw.ppt == 'object' ? raw.ppt : {}, // the slots of the RVP / TNK PPT written by the page
      at: +raw.at || 0, // the join time chosen with the slider (the Refuel steerpoint with no time); 0: the earliest
    };
    const tk = X.tankers[S.tk];
    if (!tk) return void (why = 'No tanker on the datacard of ' + X.me.name + ' (TANKER 1 / 2).');
    rxLoad(X.me.ac);
    T = trackOf(tk.wps, tk.type, S.side == 'R' ? 1 : -1, X.me.ac, rxOf(X.me.ac));
    if (!T) return void (why = tk.name + ' has no track (two Fuel steerpoints of a tanker).');
    V = rvSpeeds(topAt(joinAlt()), T.ref.tas);
    // the rendezvous at a join time, from a steerpoint, with the wind of the receiver at the anchor
    const rv = (plan, from) =>
      rendezvous({ T, mode: S.mode, dist: S.dist, turn: S.turn, plan, from, v: V, wind: (WD = windAt(plan)) });
    const w = timed(X.wps),
      ref = w.find(p => p.n == X.k + 1), // the Refuel steerpoint in the route, with its time
      dep = p => (p.dep > p.arr ? p.dep : p.arr);
    let pp, plan;
    if (ref) {
      // the Refuel steerpoint in the route: from the steerpoint before it, at its time
      pp = w.find(p => p.n == X.k);
      PU = { i: X.k - 1, n: X.k, next: X.k + 1, fixed: true, list: [] };
      plan = ref.arr;
    } else {
      // BMS puts the Refuel steerpoint after the landing, with no time, or the flight has none: the pilot chooses the steerpoint of the route he goes to
      // the tanker from
      // every steerpoint of the route with a time, but the Refuel steerpoint (with no Refuel steerpoint: all of them)
      const list = w.filter(p => p.act != 4);
      if (!list.length) return void (why = X.me.name + ' has no steerpoint of the route to go to the tanker from.');
      const mid = { x: (T.a.x + T.b.x) / 2, y: (T.a.y + T.b.y) / 2 },
        nmTo = p => Math.hypot(p.x - mid.x, p.y - mid.y) / KM_NM,
        inWin = list.filter(p => dep(p) + (nmTo(p) / V.push) * 3600000 >= T.t0 && dep(p) <= T.t1),
        lastAct = list.reduce((a, p) => (BASIC.includes(p.act) ? a : p), null),
        after = lastAct && list.find(p => p.n > lastAct.n),
        def = inWin.length ? inWin.reduce((a, p) => (nmTo(p) < nmTo(a) ? p : a)) : after || list[list.length - 1];
      pp = list.find(p => p.n == S.push) || def;
      PU = { i: pp.n - 1, n: pp.n, next: pp.n, fixed: false, list: list.map(p => ({ n: p.n, t: dep(p) })), def: def.n };
    }
    const from = pp ? { x: pp.x, y: pp.y, t: dep(pp) } : null;
    if (!ref) {
      // the earliest join: the first time at which the push steerpoint reaches the ARIP at 420 kt or slower (the ARIP moves with the tanker: a scan
      // by 1 min, as the slider, at most to the end of its station)
      const reach = t => {
        const r = rv(t, from);
        return !!(r && r.gs && r.gs <= V.push + 1);
      };
      // the slider: the whole station of the tanker after you leave the steerpoint, by 1 min
      PU.min = Math.ceil(Math.max(from.t, T.t0) / 60000) * 60000;
      PU.max = Math.max(PU.min, Math.floor(T.t1 / 60000) * 60000);
      let lo = PU.min;
      while (lo < Math.max(T.t1, from.t) && !reach(lo)) lo += 60000;
      // the times that work (green): from the earliest join to the latest one, at which the whole flight is done before the tanker goes off station and
      // you have 1,000 lb at the join with the hold. null: none.
      PU.lo = PU.hi = null;
      // the plan at a join time t: R and FU (null: the tanker does not fly then). Early at the ARIP: you hold there
      const tryAt = t => {
        R = rv(t, from);
        if (!R) return (FU = null);
        R.from = from;
        fuel();
        return R;
      };
      const fits = t => tryAt(t) && (!FU || (flightEnd() <= T.t1 && FU.fArct >= ARRIVE));
      if (lo <= T.t1 && fits(lo)) {
        // a first guess from the earliest join, then back by 1 min to the first time that fits (the onloads grow with the hold)
        const busy = FU ? flightEnd() - R.arct : 60000,
          perMin = FU ? FU.hb : 0;
        let hi = lo + Math.floor((T.t1 - busy - lo) / 60000) * 60000;
        if (FU && perMin > 0) hi = Math.min(hi, lo + Math.floor((FU.fArct - ARRIVE) / perMin) * 60000);
        while (hi > lo && !fits(hi)) hi -= 60000;
        PU.lo = lo;
        PU.hi = Math.max(lo, hi);
      }
      R = FU = null;
      plan = S.at ? Math.max(PU.min, Math.min(PU.max, S.at)) : PU.lo != null ? PU.lo : PU.min;
      PU.at = plan;
      R = rv(plan, from);
    } else R = rv(plan, from);
    if (!R) return void (why = 'The tanker does not fly at the time of the join (' + hm(plan) + ').');
    R.from = from;
    // OA1 / OA2 go on the steerpoint the pilot goes to the tanker from: the Refuel steerpoint when it has a time, else the steerpoint chosen in Join after
    // (BMS puts the Refuel steerpoint with no time after the landing: offsets on it pointed at the wrong place, and stayed there when Join after changed)
    R.oaN = ref ? X.k + 1 : PU.n;
    R.at = ref || pp;
    fuel();
    // the join time chosen with the slider: why the refuelling does not work then ('' when it works)
    if (!ref)
      PU.why =
        PU.lo == null
          ? 'No join time works: you cannot reach the tanker from STPT ' +
            PU.n +
            ' in time, or the fuel or the station of the tanker is too short.'
          : plan < PU.lo - 1000 || !R.gs || R.gs > V.push + 1
            ? 'Too early: from STPT ' + PU.n + ' you cannot reach the ARIP at ' + V.push + ' kt GS.'
            : FU && flightEnd() > T.t1
              ? 'Too late: the flight is not done before the tanker goes off station at ' + hm(T.t1) + '.'
              : FU && FU.fArct < ARRIVE
                ? 'Too late: you have less than ' + fmt(ARRIVE) + ' lb at the join.'
                : '';
  }
  // the fuel along the plan to the tanker, and after it; null without the aircraft data
  function fuel() {
    const F = deps.fuel ? deps.fuel(X.wps) : null;
    if (!F || !F.plan) return;
    const rows = F.plan.rows,
      i = PU.i,
      used = j => rows[0].minExact - rows[j].minExact,
      lg = rows[PU.fixed ? X.k : Math.min(i + 1, rows.length - 1)], // the leg after the push: its burn per NM
      pn = lg && lg.nm > 0 && lg.burn > 0 ? lg.burn / lg.nm : 15,
      // the burn a minute in the hold at the ARIP and behind the tanker: as the leg after the push at 420 kt (an estimate, more than a
      // hold at the endurance speed: the safe side)
      hb = (pn * V.push) / 60,
      fk1 = F.loaded - used(i),
      fh = (R.hold / 60000) * hb, // the hold at the ARIP
      d1 = R.from ? Math.hypot(R.arip.x - R.from.x, R.arip.y - R.from.y) / KM_NM : 0,
      nm = (p, q) => Math.hypot(q.x - p.x, q.y - p.y) / KM_NM,
      d2 = R.turn ? nm(R.arip, R.turn.p) + (V.tas * R.turn.sec) / 3600 + nm(R.turn.roll, R.arcp) : nm(R.arip, R.arcp),
      fArip = fk1 - pn * d1,
      fArct = fArip - fh - pn * d2,
      nx = rows[PU.next] && rows[PU.next].minExact != null ? PU.next : -1,
      // the rest of the plan after the join: from the ARCP back to the next steerpoint of the route, then its fuel plan (to the landing with the reserve)
      need = PU.fixed
        ? F.need(X.k)
        : nx >= 0
          ? rows[nx].minExact + pn * nm(R.arcp, X.wps[nx])
          : F.plan.reserve + pn * nm(R.arcp, X.wps[i]),
      cap = F.cap || F.loaded, // the tanks full (internal and drop tanks): FULL, and the most the tanks take at the join
      O = onload({ at: fArct, need, full: cap, joker: F.joker, fill: S.fill, amount: S.amount, rate: T.rate }),
      // TANK J/B: the fuel at the push to reach the join with 1,000 lb (the plan gives it when the Refuel steerpoint is in the route)
      b0 = ARRIVE + fh + pn * (d1 + d2),
      jb = (PU.fixed && tankerJB(F.plan, X.wps, null, F.joker)) || {
        bingo: Math.ceil(b0 / 100) * 100,
        joker: jokerFor(Math.ceil(b0 / 100) * 100, F.joker),
      },
      // the flight, one after the other (ATP-56: one receiver on the boom or on the basket): the lead, then each wingman from the observation
      // position, CYCLE_MIN after the one before him disconnects. A wingman burns fuel while he waits: his onload is more than the lead's.
      seq = [];
    let t = R.arct + 60000;
    for (let k = 0; k < nAc(); k++) {
      const wait = k ? (t - R.arct) / 60000 : 0,
        o = k
          ? onload({
              at: fArct - wait * hb,
              need,
              full: cap,
              joker: F.joker,
              fill: S.fill,
              amount: S.amount,
              rate: T.rate,
            })
          : O;
      t += o.min * 60000;
      seq.push({ n: k + 1, onload: o.onload, end: t });
      t += CYCLE_MIN * 60000;
    }
    FU = { fk1, fArip, fh, fArct, need, d1, d2, ...O, jb, full: cap, hb, seq };
  }
  const tk = () => X.tankers[S.tk];
  const method = () => methodOf(X.me.ac);
  // below the altitude at which the tanker refuels: after the call it goes down to it
  const joinAlt = () => Math.max(1000, T.ref.alt - JOIN_BELOW);
  // the wind of the receiver at the join (the weather of the campaign): {from (true), kt} or null
  function windAt(t) {
    const w = deps.wind ? deps.wind(T.a.x, T.a.y, t, joinAlt()) : null;
    return w && w.kt >= 1 ? w : null;
  }
  // the top speed (KTAS) of the receiver at military power, with the load of the page; null without the aircraft data
  const topAt = alt => (deps.topTas ? deps.topTas(alt) : null);
  // RV GOLF: the speed behind the tanker, never over what the aircraft holds
  const gTas = () => (V.limited ? Math.min(V.tas, T.ref.tas + V.over) : T.tas + V.over);
  const turnK = () => (R.turn ? { ...R.turn, kcas: kcas(V.tas, joinAlt()) } : null); // the head-on turn with its speed in KCAS (the steps)
  const holdMin = () => Math.round((R.hold || 0) / 60000);
  // when to leave the ARIP by the distance of the TACAN: the tanker on its oval
  const cueTxt = () =>
    R.cue
      ? (R.cue.max
          ? 'Leave it when the distance of the tanker is at its maximum, about ' + R.cue.nm.toFixed(0) + ' NM'
          : 'Leave it when the tanker is at ' +
            R.cue.nm.toFixed(0) +
            ' NM and ' +
            (R.cue.closing ? 'comes nearer' : 'goes away')) + (holdMin() ? '. Until then hold there' : '')
      : '';
  // the same for the cards, short
  const cueInk = () =>
    R.cue
      ? (R.cue.max ? 'MAX DME ' : '') +
        R.cue.nm.toFixed(0) +
        'NM' +
        (R.cue.max ? '' : R.cue.closing ? ' CLOSING' : ' OPENING')
      : '';
  const done = () => R.arct + 60000 + (FU ? FU.min * 60000 : 0);
  // the whole flight (one after the other: FU.seq); null without the fuel
  const nAc = () => Math.max(1, +(X && X.me && X.me.n) || 1),
    flightEnd = () => (FU ? FU.seq[FU.seq.length - 1].end : null),
    doneAll = flightEnd;
  // the headings to fly (magnetic, as the HSI): ARIP -> ARCP; head-on: the parallel course to the turn (the reciprocal of the first leg, the track at
  // two turn radii on the side of the turn), then the course of the track after the 180° turn
  const tb = (p, q) => ((Math.atan2(q.x - p.x, q.y - p.y) * 180) / Math.PI + 360) % 360,
    m3 = (d, p) => String(Math.round(toMag(d, p.x, p.y)) % 360 || 360).padStart(3, '0') + '°';
  // the lines at the top left of the plan of the Smart card: one item a line
  function noteLines(P) {
    const L = legs(),
      side = R.turn && (R.turn.sd > 0 ? 'LEFT' : 'RIGHT');
    return [
      'OA1 ' + P.o1,
      'OA2 ' + P.o2,
      'OA STPT ' + P.n,
      ...(R.turn
        ? [
            'FLY HDG ' + L[0].fly + ' TRK ' + L[0].hdg,
            'TANKER ' + R.turn.off.toFixed(1) + 'NM ' + side,
            'OUT HDG ' + L[1].fly + ' TRK ' + L[1].hdg,
          ]
        : ['FLY HDG ' + L[0].fly + ' TRK ' + L[0].hdg]),
    ];
  }
  // the legs to fly: hdg the track, fly the heading with the wind (magnetic)
  function legs() {
    const back = (T.out + 180) % 360,
      fl = (trk, kt, p) => m3(windFix(trk, kt, WD).hdg, p);
    if (R.turn) {
      const side = R.turn.sd > 0 ? 'left' : 'right';
      return [
        {
          leg: 'ARIP → turn',
          hdg: m3(back, R.arip),
          fly: m3(R.turn.h0, R.arip),
          note: 'tanker ' + R.turn.off.toFixed(1) + ' NM ' + side,
        },
        {
          leg: 'Turn → ARCP',
          hdg: m3(T.out, R.turn.roll),
          fly: m3(R.turn.h1, R.turn.roll),
          note: 'behind the tanker',
        },
      ];
    }
    const h = tb(R.arip, R.arcp);
    return [
      {
        leg: 'ARIP → ARCP',
        hdg: m3(h, R.arip),
        fly: fl(h, S.mode == 'echo' ? V.tas : gTas(), R.arip),
        note: S.mode == 'echo' ? 'on its leg' : 'tanker ahead',
      },
    ];
  }
  // the checks: the rendezvous, the tanker for the method, the fuel
  function warns() {
    const W = [
        ...R.warn,
        ...(S.mode == 'golf'
          ? [
              [
                'RV GOLF: the place and the time of the join are an estimate. The plan does not say where the tanker is on its track: use the distance of the TACAN.',
                false,
              ],
            ]
          : []),
      ],
      m = method(),
      s = serves(tk().type, m);
    if (s === false)
      W.unshift([tk().type + ' has no ' + (m == 'probe' ? 'drogue' : 'boom') + ': choose the other tanker.', true]);
    // the fuel to reach the tanker: at the push (TANK J/B), at the join; and what if the tanker is not there
    const earlier = PU.fixed ? 'carry more fuel' : 'push from an earlier steerpoint or carry more fuel';
    if (FU && FU.fArct < 0)
      W.push([
        'Not enough fuel to reach the tanker: ' +
          fmt(-FU.fArct) +
          ' lb short at the join (' +
          fmt(FU.fk1) +
          ' lb at STPT ' +
          PU.n +
          ', TANK Bingo ' +
          fmt(FU.jb.bingo) +
          '): ' +
          earlier +
          '.',
        true,
      ]);
    else if (FU && FU.fArct < ARRIVE)
      W.push([
        'Only ' +
          fmt(FU.fArct) +
          ' lb at the join, less than ' +
          fmt(ARRIVE) +
          ' (TANK Bingo ' +
          fmt(FU.jb.bingo) +
          ' at STPT ' +
          PU.n +
          '): ' +
          earlier +
          '.',
        true,
      ]);
    if (FU && FU.fArct >= 0 && FU.fArct < FU.need)
      W.push([
        'No tanker, no way home: ' +
          fmt(FU.fArct) +
          ' lb at the join, the rest of the plan needs ' +
          fmt(FU.need) +
          ' lb (with the reserve). Know your divert.',
        false,
      ]);
    if (V.limited)
      W.push([
        'You are slow with this load: the rendezvous is at ' +
          kcas(V.tas, joinAlt()) +
          ' KCAS, a speed that you can hold at MIL.',
        false,
      ]);
    if (T.ref.est)
      W.push([
        flOf(T.ref.alt) +
          ' · ' +
          T.kcas +
          ' KCAS after the call is an estimate for the ' +
          X.me.ac +
          '. Match the speed of the tanker when you join.',
        false,
      ]);
    if (FU && FU.short) W.push(['The onload does not cover the rest of the plan (' + fmt(FU.need) + ' lb).', true]);
    if (done() > T.t1) W.push(['The refuelling ends after the tanker leaves (' + hm(T.t1) + ').', true]);
    return W;
  }

  // ---- the shapes (the map, the classic card, the Smart card)
  // the heading of each leg at its middle: head-on, the parallel course and the course after the turn; else ARIP -> ARCP
  function hdgLabels() {
    const L = legs(),
      mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
      at = R.turn ? [mid(R.arip, R.turn.p), mid(R.turn.roll, R.arcp)] : [mid(R.arip, R.arcp)];
    // the cards, head-on: the heading to the turn is in the label of the turn (the two legs are near, its label went to the side of the other leg)
    return at.map((p, i) => ({
      t: 'label',
      p,
      text: L[i].hdg,
      col: COL.me,
      ink: R.turn && !i ? false : { text: L[i].hdg, bold: true },
    }));
  }
  function spec() {
    const lab = (p, text, col, ink) => ({ t: 'label', p, text, col, ink: ink || false });
    return [
      // before the call of a receiver: the oval at the anchor; after it: the whole track, dashed
      {
        t: 'poly',
        pts: racetrack(T),
        col: COL.trk,
        w: 1.5,
        dash: [4, 6],
        close: true,
        ink: { dash: [2, 4], grey: true },
      },
      {
        t: 'poly',
        pts: racetrack(T, T.hold),
        col: COL.trk,
        w: 3,
        close: true,
        ink: { w: 1.5, dash: [7, 4], grey: true },
      },
      // the join leg fits the view; the way in from the steerpoint before does not (the cards stay on the track)
      ...(R.from
        ? [
            { t: 'poly', pts: [R.from, R.arip], col: COL.me, w: 2.5, fit: false, ink: { w: 2 } },
            { t: 'edge', a: R.from, b: R.arip, text: 'STPT ' + PU.n, ink: {} },
          ]
        : []),
      ...(R.turn
        ? [
            { t: 'poly', pts: [R.arip, R.turn.p, ...R.turn.arc, R.arcp], col: COL.me, w: 2.5, ink: { w: 2 } },
            {
              t: 'dot',
              p: R.turn.p,
              col: COL.me,
              k: 'dot',
              ink: { label: 'TURN ' + R.turn.range.toFixed(0) + 'NM · ' + legs()[0].hdg, bold: true },
            },
            lab(R.turn.p, 'TURN · tanker at ' + R.turn.range.toFixed(0) + ' NM · ≈' + hm(R.turn.t), COL.me),
          ]
        : [{ t: 'poly', pts: [R.arip, R.arcp], col: COL.me, w: 2.5, ink: { w: 2 } }]),
      // the headings to fly, on their legs (magnetic)
      ...hdgLabels(),
      { t: 'dot', p: R.at, col: COL.stpt, k: 'sq', ink: { label: 'STPT ' + R.oaN } },
      lab(R.at, 'STPT ' + R.oaN, COL.stpt),
      { t: 'dot', p: T.a, col: COL.anc, k: 'dot', ink: { label: 'ANCHOR', bold: true } },
      lab(T.a, 'ANCHOR', COL.anc),
      {
        t: 'dot',
        p: R.arip,
        col: COL.ip,
        k: 'dot',
        ink: { label: 'ARIP ' + hm(R.arr) + (holdMin() ? ' · HOLD ' + holdMin() + 'MIN' : ''), bold: true },
      },
      lab(R.arip, 'ARIP · OA2 · ' + hm(R.arr) + (holdMin() ? ' · hold ' + holdMin() + ' min' : ''), COL.ip),
      { t: 'dot', p: R.arcp, col: COL.tk, k: 'tri', ink: { label: 'ARCP ' + hm(R.arct), bold: true } },
      lab(R.arcp, 'ARCP · OA1 · ' + tk().name + ' at ' + hm(R.arct) + ' (ARCT)', COL.tk),
      lab(T.at(T.full, 0), flOf(T.ref.alt) + ' · ' + T.kcas + ' KCAS after the call', COL.trk, {
        text: flOf(T.ref.alt),
      }),
    ];
  }
  const layers = (L, map, WL) => drawLeaflet(L, map._arR, WL, deps.toLL, spec(), esc, lightMap(map));

  // ---- the page
  const seg = (k, opts, c) =>
    `<span class="seg">${opts.map(([v, l, t, off, cl]) => `<button type="button" class="${[String(c) === String(v) ? 'on' : '', cl || ''].join(' ').trim()}"${off ? ' disabled' : ''} data-arset="${k}" data-v="${v}"${t ? ` title="${esc(t)}"` : ''}>${l}</button>`).join('')}</span>`;
  const kv = (a, b, c) => `<span>${a}</span><b${c ? ` class="${c}"` : ''}>${b}</b>`;
  const tile = (a, b, s) =>
    `<div class="tile"><span>${a}</span><b>${b}</b>${s ? `<small class="hint">${s}</small>` : ''}</div>`;
  // a table; nl: the number of columns from the left that are aligned left
  const tbl = (H, rows, nl = 1) => {
    const al = i => (i < nl ? ' style="text-align:left"' : '');
    return `<div class="wtbl"><table><tr>${H.map((h, i) => `<th${al(i)}>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td${al(i)}>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
  };
  const tcnTxt = t =>
    (t.tcn ? t.tcn + ' · ' : '') +
    ({ brg: 'distance and bearing', dme: 'distance only' }[tankerKind(t.type).tcn] || 'A-A TACAN');
  /** the card of the left column (Performance builds it with its own inputs) */
  function left() {
    compute();
    return `<div class="wcard" id="aarl">${leftIn()}</div>`;
  }
  // the join times that work, under the slider
  const okTxt = () => (PU && PU.lo != null ? 'Join times that work: ' + hm(PU.lo) + ' to ' + hm(PU.hi) + '.' : '');
  function leftIn() {
    if (!X || !X.ok)
      return `<h3>AAR</h3><p class="hint">${esc(X ? X.why : 'Open a campaign and choose a flight.')}</p>`;
    if (!X.tankers.length) return `<h3>AAR</h3><p class="hint">${esc(why)}</p>`;
    const t = tk(),
      m = method();
    // all the tankers on station during the flight (TANKER 1 / 2 of the datacard first): buttons for two, a list for more
    // (beta.67) the tanker of the package can be on station only later: orange, with a note at the Tanker label when it is the one chosen. To refuel from
    // it the pilot must make the flight longer
    const OFF = 'Not on station during the flight',
      tkName = (q, i) =>
        (i < 2 ? 'TANKER ' + (i + 1) + ' · ' : '') +
        esc(q.name) +
        (i < 2 ? '' : ' · ' + esc(q.type)) +
        (q.off && X.tankers.length > 2 ? ' · NOT ON STATION' : '');
    return `<h3>AAR · ${m == 'probe' ? 'PROBE' : 'BOOM'}</h3><div class="wrow"><label>Tanker${t.off ? ` <span class="aroff">${OFF}</span>` : ''}</label>${
      X.tankers.length > 2
        ? `<select data-artk aria-label="Tanker"${t.off ? ' class="aroffs"' : ''} title="All the tankers on station during your flight, and the tanker of your package. TANKER 1 and 2 are the tankers of the datacard.">${X.tankers.map((q, i) => `<option value="${i}"${i == S.tk ? ' selected' : ''}>${tkName(q, i)}</option>`).join('')}</select>`
        : seg(
            'tk',
            X.tankers.map((q, i) => [
              i,
              tkName(q, i),
              q.off
                ? q.type +
                  ' · ' +
                  OFF +
                  ' (on station ' +
                  (q.win || '--') +
                  '). To refuel from it, make your flight longer.'
                : q.type,
              false,
              q.off ? 'aroffb' : '',
            ]),
            S.tk
          )
    }</div><div class="kv">${kv('TYPE', esc(t.type) + ' · ' + (serves(t.type, m) === false ? 'no ' + (m == 'probe' ? 'drogue' : 'boom') : m == 'probe' ? 'drogue' : 'boom'), serves(t.type, m) === false ? 'wbad' : '')}${kv('A-A TACAN', esc(tcnTxt(t)))}${kv('UHF', esc(t.uhf || '--'))}${T ? kv('TRACK', Math.round(T.leg) + ' NM legs · ' + flOf(T.alt) + ' · ' + kcas(T.tas, T.alt) + ' KCAS · after the call ' + flOf(T.ref.alt) + ' · ' + T.kcas + ' KCAS') : ''}${kv('ON STATION', esc(t.win || '--'), t.off ? 'aroffk' : '')}</div>${
      PU && !PU.fixed
        ? `<div class="wrow"><label>Join after</label><select data-arpush aria-label="Join after" title="The default: the steerpoint nearest to the track while the tanker is on station, else the first one after the target">${PU.list
            .map(
              p =>
                `<option value="${p.n}"${p.n == PU.n ? ' selected' : ''}>STPT ${p.n} · ${hm(p.t)}${p.n == PU.def ? ' (default)' : ''}</option>`
            )
            .join(
              ''
            )}</select></div>${slr('at', 'Join time', [PU.min, PU.max, 60000], PU.at, R ? hm(R.arct) : hm(PU.at), !!PU.why, PU.max <= PU.min, 'The station of the tanker. Red: the refuelling does not work at this time.')}<p class="hint wbad" data-arwhy${PU.why ? '' : ' hidden'}>${esc(PU.why || '')}</p><p class="hint wnote" data-arok>${okTxt()}</p><p class="hint wnote">${X.k > 0 ? 'BMS gives the Refuel steerpoint ' + (X.k + 1) + ' no time.' : X.me.name + ' has no Refuel steerpoint.'} Choose the steerpoint and the join time. You fly to the ARIP at ${V.push} kt GS. When you are early, you hold at the ARIP. The slider shows the ARCT.</p>`
        : ''
    }<div class="wrow"><label>Rendezvous</label>${seg(
      'mode',
      [
        [
          'golf',
          'RV GOLF',
          'En route (ATP-56 RV Golf): join the tanker where the plan puts it at the join time, from behind on its path (an estimate)',
        ],
        [
          'echo',
          'RV ECHO',
          'Anchor (ATP-56 RV Echo): come along the track from behind the anchor. You are 2.5 NM behind the tanker when it ends its turn at the anchor',
        ],
        [
          'head',
          'RV HEAD-ON',
          'Head-on: fly the opposite course beside the leg of the tanker, turn 180° behind it, roll out 2.5 NM in trail',
        ],
      ],
      S.mode
    )}</div><div class="wrow"><label>Fill to</label>${seg(
      'fill',
      [
        ['full', 'FULL', 'The tanks full: the internal fuel and the drop tanks of the load'],
        ['joker', 'JOKER', 'What the rest of the plan needs plus the Joker margin of the Fuel plan'],
        ['amount', 'AMOUNT', 'A fixed onload'],
      ],
      S.fill
    )}</div>${S.fill == 'amount' ? slr('amount', amLab(S.amount), [500, 20000, 500], S.amount, fmt(S.amount) + ' lb', FU && S.amount > maxOn()) : ''}${
      S.mode == 'head'
        ? `<div class="wrow"><label>Your turn</label>${seg(
            'turn',
            [
              ['L', 'LEFT'],
              ['R', 'RIGHT'],
            ],
            S.turn
          )}</div>`
        : ''
    }<div class="wrow"><label title="The side of the turns of the tanker at the ends of its track. When you see the tanker turn the other way, change this side: its leg moves by about ${Math.round(2 * (T ? T.r : 4))} NM">Tanker turns</label>${seg(
      'side',
      [
        ['L', 'LEFT'],
        ['R', 'RIGHT'],
      ],
      S.side
    )}</div>${slr('dist', { head: 'ARIP to the turn', echo: 'ARIP to the track', golf: 'ARIP to the ARCP' }[S.mode], DIST, S.dist, S.dist + ' NM')}<div class="wbtns aarbt"><button class="btn" type="button" data-aroa${R ? '' : ' disabled'} title="On ${PU && !PU.fixed ? 'the Join after steerpoint ' + PU.n : 'the Refuel steerpoint ' + (X.k + 1)}: OA1 = the ARCP (where you reach the tanker), OA2 = the ARIP (where the rendezvous starts), at the join altitude">Write OA1/OA2</button>${pptBtn('rvp')}${pptBtn('tnk')}</div>${why ? `<p class="wbad">${esc(why)}</p>` : ''}`;
  }
  // ---- the PPT of the rendezvous: RVP (Rendezvous Point) on the ARIP, TNK (TANKER) on the anchor of the track (the types of the Ppt.ini of BMS). The
  // slot written is kept with the flight: the button then moves the PPT where the page puts it now, or removes it (core/pageppt.js).
  const PP = {
    rvp: { code: 'RVP', re: /rendezvous/i, lab: 'the ARIP', at: () => R && R.arip },
    tnk: { code: 'TNK', re: /^tanker$/i, lab: 'the anchor', at: () => R && R.anchor },
  };
  const pptName = k => {
    const L = (D0.ppt || []).filter(x => x && x[0]),
      e = L.find(x => String(x[0]).toUpperCase() == PP[k].code) || L.find(x => PP[k].re.test(String(x[2] || '')));
    return e ? String(e[0]) : '';
  };
  const pptOf = k => {
    const at = PP[k].at();
    return pptAct(deps.ppts ? deps.ppts() : [], ((S && S.ppt) || {})[k], pptName(k), at ? { x: at.x, y: at.y } : null);
  };
  const PPT_BTN = {
    write: ['Write', (n, w) => 'Adds ' + w + ' to the DTC as a PPT named ' + n],
    move: ['Move', (n, w) => 'Moves PPT ' + n + ' of the DTC to ' + w + ' shown now'],
    remove: ['Remove', n => 'Removes PPT ' + n + ' from the DTC'],
  };
  const pptBtn = k => {
    const n = pptName(k);
    if (!n || !deps.addPpt)
      return `<button class="btn" type="button" data-arppt="${k}" disabled title="No ${PP[k].code} entry in the Ppt.ini of BMS">Write PPT ${PP[k].code}</button>`;
    const a = R ? pptOf(k).act : 'write';
    return `<button class="${pptCls(a)}" type="button" data-arppt="${k}"${R ? '' : ' disabled'} title="${esc(PPT_BTN[a][1](n, PP[k].lab))}">${PPT_BTN[a][0]} PPT ${esc(n)}</button>`;
  };
  const pptSync = () => {
    if (!host) return;
    host.querySelectorAll('[data-arppt]').forEach(b => {
      const k = /** @type {HTMLElement} */ (b).dataset.arppt,
        n = pptName(k);
      if (!n || !R || /** @type {HTMLButtonElement} */ (b).disabled) return;
      const a = pptOf(k).act;
      b.textContent = PPT_BTN[a][0] + ' PPT ' + n;
      /** @type {HTMLElement} */ (b).title = PPT_BTN[a][1](n, PP[k].lab);
      pptLook(b, a);
    });
    // Write OA1 / OA2: dimmed when the DTC already holds the two rows (1.4.0-beta.78)
    const ob = host.querySelector('[data-aroa]');
    if (ob) {
      let held = false;
      try {
        const rw = oaRows();
        held = !!rw && !!deps.dtc.getOA && oaHeld(deps.dtc.getOA, rw);
      } catch (e) {
        held = false;
      }
      ob.classList.toggle('nil', held);
    }
  };
  function pptDo(k) {
    if (!X || !X.ok || !R || !deps.addPpt) return;
    const n = pptName(k),
      at = PP[k].at(),
      a = pptOf(k),
      slots = { ...((S && S.ppt) || {}) };
    if (!n || !at) return;
    if (a.act == 'write') {
      const r = deps.addPpt({ x: at.x, y: at.y, name: n, label: k == 'rvp' ? 'Rendezvous (ARIP)' : 'Tanker (anchor)' });
      if (r && r.slot != null && !r.bad) slots[k] = r.slot;
      if (r) deps.toast(r.msg, r.bad);
    } else if (deps.pagePpt && deps.pagePpt(slots[k], a.act == 'move' ? { x: at.x, y: at.y } : null)) {
      deps.toast('PPT ' + a.p.stpt + ' (' + n + ') ' + (a.act == 'move' ? 'moved.' : 'removed from the DTC.'));
      if (a.act == 'remove') delete slots[k];
    }
    st.f[X.me.key] = { ...S, ppt: slots };
    save();
    compute();
    pptSync();
  }
  // the most the tanks take at the join; the Onload slider is red above it
  // a tanker not on station during the flight (NOT ON STA): no onload, the amounts are '--' (1.4.0, user: FULL and JOKER make no sense then)
  const offSta = () => !!(X && X.ok && X.tankers && X.tankers[S.tk] && X.tankers[S.tk].off);
  const maxOn = () => (FU ? Math.max(0, Math.round(FU.full - FU.fArct)) : Infinity);
  const amLab = v => 'Onload' + (FU && v > maxOn() ? ' · max ' + fmt(maxOn()) + ' lb' : '');
  const slr = (k, lab, r, v, txt, bad, off, tip) =>
    `<div class="slr${bad ? ' bad' : ''}"${tip ? ` title="${tip}"` : ''}><label>${lab}</label><input type="range" min="${r[0]}" max="${r[1]}" step="${r[2]}" value="${v}" data-arsl="${k}"${off ? ' disabled' : ''}><em data-are="${k}">${txt}</em></div>`;
  function tiles() {
    const ab = R.from ? Math.round(R.gs || 0) : 0,
      on = FU && !offSta() ? fmt(FU.onload) + ' lb' : '--';
    return `<div class="wpt">${tile('ARCT', hm(R.arct), 'ARIP ' + hm(R.arr) + (ab ? ' · ' + ab + ' kt GS from STPT ' + PU.n : '') + (R.hold >= 60000 ? ' · hold ' + Math.round(R.hold / 60000) + ' min there, leave at ' + hm(R.tip) : ''))}${tile('Onload', on, offSta() ? 'tanker not on station' : FU ? (S.fill == 'full' ? 'to full' : S.fill == 'joker' ? 'to the Joker' : 'a fixed amount') + ' · ≈ ' + Math.ceil(FU.min) + ' min at the ' + (method() == 'probe' ? 'basket' : 'boom') : 'no aircraft data')}${tile('Join', flOf(joinAlt()), R.turn ? 'turn ' + (R.turn.sd > 0 ? 'left' : 'right') + ' at ' + R.turn.range.toFixed(0) + ' NM, the tanker at ' + R.turn.clock + " o'clock" : fmt(JOIN_BELOW) + ' ft below the tanker after the call · ' + (S.mode == 'echo' ? HEAD_TRAIL + ' NM behind it when it ends its turn' : R.gap.toFixed(1) + ' NM behind it at the ARIP'))}${tile('Fuel at the join', FU ? fmt(FU.fArct) + ' lb' : '--', FU ? 'after: ' + (offSta() ? '--' : fmt(FU.after)) + ' · need ' + fmt(FU.need) : '')}</div>`;
  }
  function tables() {
    const n = X.k + 1,
      ja = joinAlt(),
      tas = gTas(),
      f = v => (FU ? fmt(v) : '--'),
      gsK = R.gs ? kcas(R.gs, ja) + ' KCAS' : '--',
      nxt = timed(X.wps).find(p => p.n == (PU.fixed ? n + 1 : PU.n + 1)),
      times = [
        ...(R.from
          ? [
              [
                'Push · STPT ' + PU.n,
                hm(R.from.t),
                '0',
                fmt(Math.round((X.wps[PU.i].z || 0) * 10)),
                gsK,
                f(FU && FU.fk1),
              ],
            ]
          : []),
        [
          'ARIP · OA2',
          hm(R.arr),
          FU ? Math.round(FU.d1) : '--',
          fmt(ja),
          kcas(S.mode == 'golf' ? tas : V.tas, ja) + ' KCAS',
          f(FU && FU.fArip),
        ],
        ...(holdMin()
          ? [['Leave ARIP', hm(R.tip), '—', fmt(ja), 'hold ' + holdMin() + ' min', f(FU && FU.fArip - FU.fh)]]
          : []),
        ...(R.turn
          ? [
              [
                'Turn ' + (R.turn.sd > 0 ? 'left' : 'right'),
                hm(R.turn.t),
                S.dist,
                fmt(ja),
                kcas(V.tas, ja) + ' KCAS',
                '',
              ],
            ]
          : []),
        [
          'ARCP · OA1',
          hm(R.arct),
          FU ? Math.round(FU.d2 - (R.turn ? S.dist : 0)) : '--',
          fmt(ja),
          T.kcas + ' KCAS',
          f(FU && FU.fArct),
        ],
        ['Done · lead', hm(done()), '—', fmt(T.ref.alt), T.kcas + ' KCAS', offSta() ? '--' : f(FU && FU.after)],
        ...(FU && !offSta()
          ? FU.seq.slice(1).map(q => ['Done · #' + q.n, hm(q.end), '—', '', '+' + fmt(q.onload) + ' lb', ''])
          : []),
        ['Tanker off station', hm(T.t1), '—', '', '', ''],
        ...(nxt
          ? [
              [
                'Next · STPT ' + nxt.n,
                hm(nxt.arr) + (done() > nxt.arr ? ' <span class="wbad">late</span>' : ''),
                '',
                '',
                '',
                '',
              ],
            ]
          : []),
      ],
      proc = procedure(method(), (sopOf('obs') || {}).o, turnK()).map(r => [r[0], esc(r[1])]),
      cue = cueTxt(),
      W = warns();
    return {
      mid: `<div class="wcard"><h3>Procedure · ${method() == 'probe' ? 'PROBE' : 'BOOM'}<span class="wtip" title="The calls by their names. Each pilot says them his own way.">ⓘ</span></h3><div class="arproc">${tbl(['When', 'What'], cue ? [proc[0], ['ARIP', esc(cue)], ...proc.slice(1)] : proc, 2)}<div class="arcalls"><h4>Calls to the tanker</h4><ul>${CALLS.tanker.map(c => `<li>${esc(c)}</li>`).join('')}</ul><h4>To the AWACS</h4><ul>${CALLS.awacs.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div></div></div>`,
      times: `${W.length ? `<div class="wcard"><h3>Checks</h3>${W.map(([t, red]) => `<div class="${red ? 'wbad' : 'hint'}">${esc(t)}</div>`).join('')}</div>` : ''}<div class="wcard" id="aartm"><h3>Times<span class="wtip" title="Rear aspect: you join from behind, inside the 2-10 line of the tanker. The gap closes at ${V.over} kt to ${fmt(V.over * 100)} ft, then 10 kt per 1,000 ft, 10 kt inside 1,000 ft. Fuel: the fuel plan of the Performance page to the steerpoint before, then its burn per NM (≈). Transfer ${fmt(T.rate)} lb a minute${T.est ? ' (an estimate)' : ''}. Tanker after the call: ${T.kcas} KCAS${T.est ? ' (an estimate)' : ''}. The flight: one aircraft at a time. A wingman waits at the observation position and burns fuel. He gets to contact ${CYCLE_MIN} min after the aircraft before him disconnects (an estimate). Magnetic. The heading has the wind of the weather${WD ? ' (' + String(Math.round(WD.from) || 360).padStart(3, '0') + '° / ' + Math.round(WD.kt) + ' kt)' : ''}; the wind does not move the tanker.">ⓘ</span></h3>${tbl(['Point', 'Time', 'nm', 'Alt (ft)', 'Speed', 'Fuel (lb)'], times)}${tbl(
        ['Leg', 'Track', 'Heading', ''],
        legs().map(l => [l.leg, l.hdg, l.fly, esc(l.note)])
      )}</div>`,
    };
  }
  /** the middle and right columns, in the Performance page (#pfr, #pfr2) */
  function mount(root) {
    host = root;
    const c = root.querySelector('#pfr'),
      r = root.querySelector('#pfr2');
    if (!c || !r) return;
    detachMap(true);
    failed = false;
    pend = null;
    c.innerHTML = `<div id="aartl"></div><div class="wcard" id="aarmc"><div class="wh"><h3 id="aarmh">Map</h3><span style="flex:1"></span><button class="btn g" type="button" data-arfit>Fit view</button><button class="btn g" type="button" style="min-width:104px" data-arpf>${PFL[deps.planMode ? deps.planMode() : 0]}</button></div><div id="aarmap" class="wmapbox"></div><div class="wleg" id="aarleg"></div></div><div id="aartb"></div>`;
    // the right column: the Checks, then the Times (the preview of the Smart card was taken away in 1.4.0-beta.69: Add card shows it)
    r.innerHTML = `<div id="aartt"></div>`;
    wire(root);
    for (const [ac, o] of RX) if (!o.v) RX.delete(ac); // no file the last time: the BMS folder can be set now
    update();
  }
  function fillSync() {
    const b = document.querySelector('#pf [data-aarfill]');
    if (!b) return;
    const v = X && X.ok && R && FU && !offSta() ? FU.onload : null;
    b.classList.toggle('nil', v == null || !!(deps.aarSame && deps.aarSame(v)));
  }
  /** the numbers again: the left card, the tiles, the tables, the preview, the map */
  // keepLeft: a slider moves (the left column with it is not drawn again)
  function update(keepLeft) {
    if (!host || !host.isConnected) return;
    compute();
    fillSync();
    const q = s => host.querySelector(s),
      l = q('#aarl');
    if (l && !keepLeft) l.innerHTML = leftIn();
    const ok = !!(X && X.ok && R),
      mc = q('#aarmc');
    if (mc) mc.hidden = !ok;
    if (!ok) {
      if (q('#aartl')) q('#aartl').innerHTML = '';
      if (q('#aartb')) q('#aartb').innerHTML = '';
      if (q('#aartt')) q('#aartt').innerHTML = '';
      detachMap(true);
      return;
    }
    const fk = X.me.key + ':' + S.tk + ':' + S.mode;
    if (fk !== fitKey) {
      fitKey = fk;
      fit = true;
    }
    q('#aartl').innerHTML = tiles();
    const tb = tables();
    q('#aartb').innerHTML = tb.mid;
    q('#aartt').innerHTML = tb.times; // the Checks and the Times, at the right
    q('#aarmh').textContent =
      'Map · ' + (PU.fixed ? 'STPT ' + (X.k + 1) + ' Refuel' : 'join after STPT ' + PU.n) + ' · ' + tk().name;
    const it = (c, t, dash) =>
      `<span><i style="border-top:2px ${dash ? 'dashed' : 'solid'} ${c};width:18px;display:inline-block;vertical-align:middle;margin-right:4px"></i>${t}</span>`;
    q('#aarleg').innerHTML = [
      it(COL.trk, 'TANKER BEFORE YOUR CALL'),
      it(COL.trk, 'AFTER YOUR CALL', true),
      it(COL.me, 'YOU: STPT ' + PU.n + ' > ARIP > JOIN'),
    ].join(' ');
    paint();
    pptSync();
  }
  function wire(root) {
    const l = () => root.querySelector('#aarl'),
      set = (k, v) => {
        st.f[X.me.key] = { ...S, [k]: v };
        save();
      };
    root.onclick = e => {
      const t = /** @type {HTMLElement} */ (e.target),
        b = /** @type {HTMLElement|null} */ (t.closest('[data-arset]'));
      if (b && X && X.ok && !(/** @type {HTMLButtonElement} */ (b).disabled)) {
        const k = b.dataset.arset;
        set(k, k == 'tk' || k == 'push' ? +b.dataset.v : b.dataset.v);
        // the rendezvous chosen here goes on the SOP of the flight (Tanker > Rendezvous): the card and the page say the same
        if (k == 'mode' && deps.sopSet) deps.sopSet('rv', RV_SOP[b.dataset.v]);
        update();
      }
      if (t.closest('[data-aroa]')) writeOA();
      const pp = /** @type {HTMLButtonElement|null} */ (t.closest('[data-arppt]'));
      if (pp && !pp.disabled) pptDo(pp.dataset.arppt);
      const pf = /** @type {HTMLElement|null} */ (t.closest('[data-arpf]'));
      if (pf && deps.cyclePlan) {
        pf.textContent = PFL[deps.cyclePlan()];
        paint();
      }
      if (t.closest('[data-arfit]') && M) {
        fit = true;
        paint();
      }
    };
    let raf = 0;
    root.oninput = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (!i.dataset || !i.dataset.arsl || !X || !X.ok) return;
      const k = i.dataset.arsl;
      set(k, +i.value);
      const em = l() && l().querySelector(`[data-are="${k}"]`);
      if (em) em.textContent = k == 'dist' ? i.value + ' NM' : k == 'at' ? hm(+i.value) : fmt(+i.value) + ' lb';
      // the plan in real time: drawn again at each frame while the slider moves
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          update(true);
          pptSync();
          if (k == 'at' && i.isConnected && PU) {
            i.closest('.slr').classList.toggle('bad', !!PU.why);
            const w = l().querySelector('[data-arwhy]');
            if (w) {
              w.hidden = !PU.why;
              w.textContent = PU.why || '';
            }
            if (em && R) em.textContent = hm(R.arct);
          }
          if (k == 'amount' && i.isConnected) {
            const sl = i.closest('.slr');
            sl.classList.toggle('bad', !!FU && +i.value > maxOn());
            sl.querySelector('label').textContent = amLab(+i.value);
          }
        });
    };
    root.onchange = e => {
      const i = /** @type {HTMLInputElement} */ (e.target);
      if (i.dataset && i.dataset.artk != null && X && X.ok) {
        set('tk', +i.value);
        update();
      } else if (i.dataset && i.dataset.arpush != null && X && X.ok) {
        st.f[X.me.key] = { ...S, push: +i.value, at: 0 };
        save();
        update();
      } else if (i.dataset && i.dataset.arsl) update();
    };
  }

  // ---- the map
  const VK = mapKeep();
  async function ensureMap() {
    const box = host && host.querySelector('#aarmap');
    if (!box || !deps.attach) return (failed = true);
    const o = await deps.attach(box);
    if (!o) return (failed = true);
    if (!o.map._arR) {
      o.map.createPane('arP').style.zIndex = 470;
      o.map._arR = o.L.canvas({ pane: 'arP' });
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
    if (!X || !X.ok || !R) return;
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

  // ---- OA1 / OA2 of the Refuel steerpoint
  // the two rows Write OA1 / OA2 puts in the DTC: [[key, "brg,rng,elev"], ...], null without a plan or beyond STPT 24
  const oaRows = () => {
    if (!X || !X.ok || !R || R.oaN > 24) return null;
    const o1 = offset(R.at, R.arcp),
      o2 = offset(R.at, R.arip),
      el = joinAlt();
    return [
      ['OA1-' + R.oaN, [o1.brg, o1.rngFt, el].join(',')],
      ['OA2-' + R.oaN, [o2.brg, o2.rngFt, el].join(',')],
    ];
  };
  async function writeOA() {
    if (!X || !X.ok || !R) return;
    const n = R.oaN,
      at = R.at;
    if (n > 24) return deps.toast('OA1 / OA2: the steerpoint ' + n + ' is beyond the 24 of the DTC.', true);
    if (deps.dtc.open && !deps.dtc.open()) return deps.toast('No DTC: open one first.', true);
    if (!deps.dtc.has('NAV OFFSETS')) return deps.toast('This DTC has no NAV OFFSETS section.', true);
    const p1 = R.arcp,
      o1 = offset(at, p1),
      o2 = offset(at, R.arip),
      el = joinAlt(),
      txt = o => o.brg + '°, ' + o.nm.toFixed(1) + ' nm, ' + el + ' ft';
    if (
      !(await deps.confirm(
        `Write on STPT ${n} (${PU.fixed ? 'Refuel' : 'Join after'}):\n\nOA1-${n} = the ARCP: ${txt(o1)}\nOA2-${n} = the ARIP: ${txt(o2)}`
      ))
    )
      return;
    deps.dtc.setOA('OA1-' + n, [o1.brg, o1.rngFt, el].join(','));
    deps.dtc.setOA('OA2-' + n, [o2.brg, o2.rngFt, el].join(','));
    deps.toast('OA1 and OA2 of STPT ' + n + ' written to the DTC.');
    pptSync();
  }

  // the points of the rendezvous for the cards: ARIP, ARCP and the anchor of the track (lat / long), and OA1 / OA2 from the steerpoint they go on
  // (the values Write OA1 / OA2 puts in the DTC)
  function pointsOf() {
    const ll = p => deps.toLL(p.x, p.y),
      el = joinAlt(),
      o1 = offset(R.at, R.arcp),
      o2 = offset(R.at, R.arip),
      oa = o => String(o.brg).padStart(3, '0') + '° ' + o.nm.toFixed(1) + ' NM ' + fmt(el) + ' FT';
    return {
      arip: ll(R.arip),
      arcp: ll(R.arcp),
      anchor: ll(R.anchor),
      same: Math.hypot(R.arcp.x - R.anchor.x, R.arcp.y - R.anchor.y) < 0.1, // RV ECHO: the ARCP is the anchor
      n: R.oaN,
      oa1: oa(o1),
      oa2: oa(o2),
      o1: String(o1.brg).padStart(3, '0') + '°/' + o1.nm.toFixed(1),
      o2: String(o2.brg).padStart(3, '0') + '°/' + o2.nm.toFixed(1),
    };
  }
  // N37°05.00 E127°01.00: degrees and minutes to the hundredth (the Smart card, monospaced and narrow)
  const dm = (v, pz, ng, w) => {
    const sg = v >= 0 ? pz : ng;
    v = Math.abs(v);
    let d = Math.floor(v),
      m = Math.round((v - d) * 6000) / 100;
    if (m >= 60) {
      d++;
      m = 0;
    }
    return sg + String(d).padStart(w, '0') + '°' + m.toFixed(2).padStart(5, '0');
  };
  const llShort = c => dm(c[0], 'N', 'S', 2) + ' ' + dm(c[1], 'E', 'W', 3);

  // ---- the cards
  function smartData() {
    const t = tk(),
      m = method(),
      ja = joinAlt(),
      W = warns(),
      jb = FU && FU.jb,
      sop = (X.sop || []).map(s => s.txt);
    return {
      title: 'AAR · ' + (m == 'probe' ? 'PROBE' : 'BOOM') + ' · ' + MODE[S.mode],
      right: X.me.tag,
      key: [
        ['TANKER', t.name.toUpperCase()],
        ['TACAN', t.tcn ? t.tcn + (tankerKind(t.type).tcn == 'brg' ? ' BRG' : ' DME') : '--'],
        ['UHF', t.uhf || '--'],
        ['ALT', flOf(T.alt) + (T.ref.alt < T.alt ? '›' + flOf(T.ref.alt).replace(/^FL/, '') : '')], // on station, then after the call
        ['ARCT', hm(R.arct)],
        ['TYPE', m == 'probe' ? 'PROBE' : 'BOOM', serves(t.type, m) === false],
        ['ONLOAD', FU && !offSta() ? kLb(FU.onload) + 'K' : '--'],
        ['BINGO', jb ? kLb(jb.bingo) : '--', true],
      ],
      // the offsets and the headings in the plan, under TRACK (1.4.0-beta.45: the plan keeps its full height)
      plan: toInk(spec(), {
        coast: true, // user, beta.93
        note: noteLines(pointsOf()),
      }),
      legend:
        'LEGS ' +
        Math.round(T.leg) +
        'NM · TURNS ' +
        (S.side == 'R' ? 'RIGHT' : 'LEFT') +
        ' · ' +
        T.kcas +
        'KCAS · OFF ' +
        hm(T.t1) +
        (R.cue ? ' · LEAVE ARIP ' + cueInk() : ''),
      blocks: [
        ...(W.some(w => w[1]) ? [['CHECK', W.filter(w => w[1]).map(w => [w[0].toUpperCase(), true])]] : []),
        [
          'TIMES',
          [
            // short lines: the TIMES block keeps one column with FUEL under it
            (R.from ? 'PUSH STPT ' + PU.n + ' ' + hm(R.from.t) + ' · ' : '') + 'ARIP ' + hm(R.arr),
            ...(holdMin() ? ['LEAVE ARIP ≈' + hm(R.tip)] : []),
            (R.turn ? 'TURN ≈' + hm(R.turn.t) + ' · ' : '') + 'ARCT ≈' + hm(R.arct),
            // the player (his seat) and the whole flight
            nAc() > 1 && FU
              ? 'DONE ' +
                (X.me.seat ? '#' + (X.me.seat + 1) + ' ' : '') +
                hm(FU.seq[Math.min(X.me.seat || 0, FU.seq.length - 1)].end) +
                ' · FLIGHT ' +
                hm(flightEnd())
              : 'DONE ' + hm(done()),
          ],
        ],
        [
          'FUEL',
          FU
            ? [
                'ARIP ' + kLb(FU.fArip) + ' · JOIN ' + kLb(FU.fArct),
                offSta() ? 'ONLOAD -- · AFTER --' : 'ONLOAD ' + kLb(FU.onload) + ' · AFTER ' + kLb(FU.after),
                'NEED ' + kLb(FU.need) + (jb ? ' · TANK J/B ' + kLb(jb.joker) + '/' + kLb(jb.bingo) : ''),
              ]
            : ['NO AIRCRAFT DATA'],
        ],
        [
          'JOIN',
          [
            ...(R.turn
              ? [
                  'TURN ' +
                    (R.turn.sd > 0 ? 'L' : 'R') +
                    ' AT ' +
                    R.turn.range.toFixed(0) +
                    'NM, TKR ' +
                    R.turn.clock +
                    " O'CLOCK",
                  flOf(ja) + ' · 30° BANK · ' + kcas(V.tas, ja) + 'KCAS',
                ]
              : S.mode == 'echo'
                ? [HEAD_TRAIL + 'NM BEHIND AS IT ENDS ITS TURN', flOf(ja) + ' · ' + kcas(V.tas, ja) + 'KCAS']
                : ['TANKER ' + R.gap.toFixed(1) + 'NM AHEAD AT ARIP', flOf(ja) + ' · OVERTAKE ' + V.over + 'KT']),
            'CALL INSIDE 10NM' + (R.turn && R.turn.range > 10 ? ' IN THE TURN' : ''), // a slow tanker: the turn starts inside 10 NM
          ],
        ],
        (P => [
          'POINTS · OA ON STPT ' + P.n + ' · ' + flOf(joinAlt()),
          [
            'ARIP ' + llShort(P.arip),
            ...(P.same ? ['ARCP/ANCH ' + llShort(P.arcp)] : ['ARCP ' + llShort(P.arcp), 'ANCH ' + llShort(P.anchor)]),
          ],
        ])(pointsOf()),
      ],
      sop,
      // the checklist of the method and the calls: in the box of the SOP, on its right
      box2: [
        [
          m == 'probe' ? 'PROBE' : 'BOOM',
          m == 'probe'
            ? ['EMITTERS SAFE · ARM SAFE', 'PROBE OUT AT 5NM', 'STABLE BEHIND THE BASKET']
            : ['EMITTERS SAFE · ARM SAFE', 'AR DOOR 5NM (400/.85)', 'PRE-CONTACT 50FT · 30° DOWN'],
        ],
        ['CALLS', ['REQUEST FLIGHT REFUELING', 'DONE · TERMINATE FLIGHT REFUEL', 'AWACS: VECTOR TO TANKER']],
      ],
    };
  }
  function classicData() {
    const t = tk(),
      m = method(),
      jb = FU && FU.jb,
      n = X.k + 1,
      P = pointsOf();
    return {
      head: 'AAR · ' + (m == 'probe' ? 'PROBE' : 'BOOM') + ' · ' + MODE[S.mode],
      rowsHead: 'TANKER · TIMES · FUEL',
      title: X.me.name + ' · ' + X.me.n + '× ' + X.me.ac,
      sub: 'TANKER ' + t.name + ' · ' + t.type + (PU.fixed ? ' · STPT ' + n + ' REFUEL' : ' · JOIN AFTER STPT ' + PU.n),
      box: [
        [
          'ARCT',
          hm(R.arct),
          'ARIP ' +
            hm(R.arr) +
            (holdMin() ? ' hold ' + holdMin() + ' min' : '') +
            ' · done ' +
            hm(done()) +
            (nAc() > 1 && FU ? ' · flight ' + hm(doneAll()) : ''),
        ],
        [
          'ONLOAD',
          FU && !offSta() ? fmt(FU.onload) + ' lb' : '--',
          FU
            ? (S.fill == 'full' ? 'to full' : S.fill == 'joker' ? 'to the Joker' : 'amount') +
              ' · ≈ ' +
              Math.ceil(FU.min) +
              ' min'
            : '',
        ],
        [
          'JOIN',
          flOf(joinAlt()),
          R.turn
            ? 'turn ' + (R.turn.sd > 0 ? 'left' : 'right') + ' at ' + R.turn.range.toFixed(0) + ' NM'
            : fmt(JOIN_BELOW) + ' ft below · call inside 10 NM',
        ],
        ['TANK BINGO', jb ? fmt(jb.bingo) : '--', jb ? 'joker ' + fmt(jb.joker) : '', true],
      ],
      warn: warns()
        .filter(w => w[1])
        .map(w => w[0]),
      rows: [
        ['TANKER', t.name + ' · ' + t.type],
        ['A-A TACAN', tcnTxt(t)],
        ['UHF', t.uhf || '--'],
        [
          'TRACK',
          Math.round(T.leg) + ' NM · ' + flOf(T.alt) + ' · after the call ' + flOf(T.ref.alt) + ' ' + T.kcas + ' KCAS',
        ],
        ['ON STATION', t.win || '--'],
        ['ARIP · OA2', hm(R.arr) + ' · ' + fmtLL(...P.arip)],
        ...(holdMin() || R.cue
          ? [
              [
                'LEAVE ARIP',
                hm(R.tip) + (holdMin() ? ' · hold ' + holdMin() + ' min' : '') + (R.cue ? ' · ' + cueInk() : ''),
              ],
            ]
          : []),
        ['ARCP · OA1', hm(R.arct) + ' · ' + fmtLL(...P.arcp)],
        ['ANCHOR', fmtLL(...P.anchor)],
        ...legs().map(l => [
          'HDG · ' + l.leg.split(' → ')[0].toUpperCase(),
          l.fly + ' · track ' + l.hdg + ' · ' + l.note,
        ]),
        ...(nAc() > 1 ? [['FLIGHT DONE', FU ? FU.seq.map(q => '#' + q.n + ' ' + hm(q.end)).join(' · ') : '--']] : []),
        ['OA1 · STPT ' + P.n, P.oa1],
        ['OA2 · STPT ' + P.n, P.oa2],
        ...(R.turn
          ? [['TURN', hm(R.turn.t) + ' · ' + R.turn.range.toFixed(0) + ' NM · ' + R.turn.clock + " o'clock"]]
          : []),
        ['FUEL AT JOIN', FU ? fmt(FU.fArct) + ' lb' : '--', !!(FU && FU.fArct < 1000)],
        ['AFTER / NEED', FU ? fmt(FU.after) + ' / ' + fmt(FU.need) + ' lb' : '--', !!(FU && FU.short)],
        ['SOP', (X.sop || []).map(s => s.txt).join(' · ') || 'none chosen'],
      ],
      calls: [
        ...procedure(m, (sopOf('obs') || {}).o, turnK())
          .slice(R.turn ? 1 : 2, 7)
          .map(r => r[0] + ': ' + r[1]),
        'Tanker: ' + CALLS.tanker.join(' · '),
        'AWACS: ' + CALLS.awacs.join(' · '),
      ],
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
      // the steerpoint of the push too when it is near: from far away the track would be small
      near = R.from && Math.hypot(R.from.x - R.arip.x, R.from.y - R.arip.y) < 60 * KM_NM,
      pts = [...racetrack(T), R.arip, R.arcp, ...(near ? [R.from] : [])],
      p = await snapMap(M, deps, pts, AR, keep, [T.a, { x: T.a.x + 10 * KM_NM, y: T.a.y }]);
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
      drawSmartAar(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), smartData());
    }
    return c;
  }
  const cardName = k => (k == 'map' ? 'AAR · ' : 'Smart · AAR · ') + X.me.name;
  async function ready(pic = true) {
    compute();
    if (X && X.ok && !rxOf(X.me.ac)) {
      await rxLoad(X.me.ac);
      compute();
    }
    if (!X || !X.ok || !R) return false;
    CL = classicData();
    if (pic) {
      const B = aaBox(CL);
      try {
        CL.px = await busyRun('Preparing the AAR cards…', () => snapPlan(B.w / B.h));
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
      if (!(await ready())) return deps.toast('AAR card: ' + (X && !X.ok ? X.why : why || 'no flight'), true);
    } finally {
      if (btn) btn.disabled = false;
    }
    await addCards(deps, KINDS, drawCard, cardName, 'Add AAR cards to the Kneeboard', 'aarcardkinds', ['smart', 'map']);
  }
  async function allCards() {
    if (!(await ready())) return [];
    return allOf(KINDS, drawCard, cardName, 'AAR');
  }

  return {
    left,
    mount,
    update,
    leave: () => {
      detachMap();
      if (host) host.onclick = host.oninput = host.onchange = null;
      host = null;
    },
    addCard,
    allCards,
    // FILL DATACARD (1.4.0, user): the AAR fuel cell of the datacard gets the onload of the lead only with this button (a flight that does not refuel
    // keeps the cell empty); dim when the cell already holds it
    fill: () => {
      compute();
      const v = X && X.ok && R && FU && !offSta() ? FU.onload : null;
      if (v == null)
        return (
          deps.toast &&
          deps.toast(
            'AAR fuel: ' +
              (offSta() ? 'the tanker is not on station.' : X && !X.ok ? X.why : 'no refuelling for this flight.'),
            true
          )
        );
      if (deps.aarFuel) deps.aarFuel(v);
      fillSync();
    },
    fillSync: () => fillSync(),
    canCard: () => (compute(), !!(X && X.ok && R)),
    // the onload of the lead with the Fill to of the page (datacard AAR fuel, 1.4.0-beta.79); null without a refuelling
    onload: () => (compute(), X && X.ok && R && FU && !offSta() ? FU.onload : null),
    usable: () => {
      const c = deps.ctx();
      return !!(c && c.ok);
    },
    // Display > AAR of the Map page
    overlay: o => {
      compute();
      if (!X || !X.ok || !R) return false;
      if (!o.map._arR) {
        o.map.createPane('arP').style.zIndex = 470;
        o.map._arR = o.L.canvas({ pane: 'arP' });
      }
      layers(o.L, o.map, o.WL);
      return true;
    },
    state: () => st,
    // for the tests
    plan: () => (compute(), R ? { S, T, R, V, FU, PU, warn: warns() } : { why: X && !X.ok ? X.why : why }),
    smart: () => (compute(), R ? smartData() : null),
    cardCanvas: async k => ((await ready(k == 'map')) ? drawCard(k || 'smart') : null),
    _test: o => {
      if (o.ctx) deps.ctx = o.ctx;
      if (o.fuel) deps.fuel = o.fuel;
      if (o.topTas) deps.topTas = o.topTas;
      if (o.refuel) ((deps.refuel = o.refuel), RX.clear());
      if (o.sopSet) deps.sopSet = o.sopSet;
    },
  };
}
