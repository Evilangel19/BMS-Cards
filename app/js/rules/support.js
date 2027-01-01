// @ts-check
// Part of the datacard core (prototype logic, moved as-is from cam-core.js).
import { ord, acOf, actName, els0, hms, nearObj, csOf, nAcf } from '../core/flight.js';
import { mapUnits, toLL, fromLL, friendsOf, knownTo } from '../core/mapdata.js';
import { autoBox } from '../core/interdiction.js';
import { geoLL, hmN, locXY } from './geo.js';
import { allyOf, hostileOf } from '../core/coalitions.js';
import { methodOf, prefer } from './tankers.js';
function svc(C, f) {
  const B = [0, 1, 2, 3, 4, 7, 8],
    w = f.wps,
    a = w.find(p => !B.includes(p.act));
  // QRA scrambled against a flight: the flight to intercept (a QRA on alert has only take-off and landing)
  if (/^QRA$/.test(C.D.S[300 + f.omis] || '') || /^(QRA|INTERCEPT)$/.test(C.D.S[300 + f.mission] || '')) {
    const q = qraTgt(C, f);
    if (q) return { tm: a && a.arr ? hmN(a.arr) : '', ...q };
  }
  if (!a) return null;
  const g = w.filter(p => p.act == a.act),
    st = g[0].arr,
    en = g[g.length - 1].dep || g[g.length - 1].arr,
    nm = actName(w, w.indexOf(g[0]), C.D.S[300 + f.omis] || '');
  const gnd = [14, 15, 16, 17, 19].includes(a.act),
    mn = C.D.S[300 + f.omis] || '';
  // CAS (on call, pre-planned, plain): the time that counts is the time on station, from the first attack point to the last one; the other ground attacks have a single TOT
  const cas = /^(ON CALL CAS|PRE-PLAN CAS|CAS)$/.test(mn),
    // search and destroy (SCAR, BAI, AI and the S&D points of a CAS): the whole window, from the first S&D steerpoint to the departure from the last (user, beta.93)
    sad = a.act == 16;
  // missions against ground units (DEAD, SEAD, the three CAS, BAI, SCAR, AI, FAC(A)): the target is the hostile battalion at the attack point (a radar or a site next to it must not take its place)
  // 1.4.0-beta.93: a CAS looks 5 km around each of its attack points (the troops in contact are near the point, not on it: a VORTAC 2 km away took their place; user, Bear Trap Mudhen 2)
  const bn =
    gnd && /^(DEAD|SEAD|CAS|ON CALL CAS|PRE-PLAN CAS|BAI|SCAR|AI|FAC\(A\))$/.test(mn)
      ? cas
        ? g
            .map(p => hostileGnd(C, f, p.x, p.y, 5))
            .filter(Boolean)
            .sort((x, y) => x.d - y.d)[0] || null
        : hostileGnd(C, f, g[0].x, g[0].y)
      : null;
  // SCAR, BAI, AI with no battalion on the S&D steerpoint: the AUTO kill box of the Interdiction page ("S&D 617LP2/4"), from the hostile ground units our
  // side has spotted (where they are now; the page moves them to the TOT), not a village near the point (user, beta.93)
  const box = sad && !bn && /^(BAI|SCAR|AI)$/.test(mn) ? sdBox(C, f, g) : '';
  // the place, only when BMS gives it as the target: to this flight, else to a flight of the package at the same point (the SEAD of a strike). Never the
  // place that is only the nearest one (user, 1.5.0-beta.109: a CAS with two S&D points had a school as its target)
  const pl = gnd && !bn && !box ? placeOf(C, f, g) : null,
    o = pl ? nearObj(C, pl.x, pl.y) : null,
    ship = mn == 'TASMO' ? shipOf(C, f) : null,
    // no target: the mission and its steerpoints, "CAS STPT 6-7"
    gen = (gnd || mn == 'TASMO') && !bn && !box && !o && !ship ? (cas ? 'CAS' : mn || nm) + ' STPT ' + stpts(w, g) : '';
  // ESCORT: the flights of the package that attack ground targets are the ones escorted: "Escort Cobra 6, Viper 2"
  const esc =
    mn == 'ESCORT'
      ? els0(C, f)
          .filter(e => e !== f && e.kind == 'flight' && (e.wps || []).some(p => [14, 15, 16, 17, 19].includes(p.act)))
          .map(e => csOf(C, e))
      : [];
  // HAVCAP: the asset protected (the flight of the CAP steerpoint): "HAVCAP Dragnet 3 RC-135W" (user, beta.93)
  const hv = mn == 'HAVCAP' ? tgtFlight(C, g) : null;
  return {
    tm: !st
      ? ''
      : gnd
        ? (cas || sad) && en && en > st
          ? hms(st) + ' - ' + hms(en)
          : hms(st)
        : hmN(st) + ' - ' + hmN(en),
    tgt: esc.length
      ? nm + ' ' + esc.join(', ')
      : hv
        ? 'HAVCAP ' + csOf(C, hv) + ' ' + acOf(C, hv)
        : bn
          ? bn.name
          : box || (o && o[1]) || ship || gen || nm,
    unit: bn ? { x: bn.u.x, y: bn.u.y } : null, // the battalion that is the target, for the Target page; the one of a CAS is in the open, the others can be on a site
    open: cas,
    none: !!gen, // the flight has no target: its steerpoints are not on the object near them (the Target page)
    fl: hv, // the flight protected: not the secondary target too
    nm, // the name of the action (the other HAVCAP of the same asset shows "CAP")
    ll: bn ? geoLL(C, bn.u.x, bn.u.y) : box || ship || gen ? geoLL(C, g[0].x, g[0].y) : o ? geoLL(C, o[2], o[3]) : '',
  };
}
// "6-7", "6": the steerpoints of the action
const stpts = (w, g) => {
  const a = w.indexOf(g[0]) + 1,
    b = w.indexOf(g[g.length - 1]) + 1;
  return a == b ? String(a) : a + '-' + b;
};
// The target of a steerpoint is an objective or a unit of the save. The objectives have the low numbers, the units start after them: a number that is no unit
// of the save and is not under the first of them is a unit that is gone (checked on the five campaigns: objectives to 5661, units from 5823)
const firstUnit = new WeakMap();
function isPlace(C, t) {
  if (!t || !t.n || C.byId[t.n + ':' + t.c]) return false;
  let m = firstUnit.get(C);
  if (m == null) firstUnit.set(C, (m = C.units.reduce((a, u) => Math.min(a, u.id.n), Infinity)));
  return t.n < m;
}
// the steerpoint whose target is an objective: one of the action g of this flight, else one of its package within 3 km of it
function placeOf(C, f, g) {
  const own = g.find(p => isPlace(C, p.tid));
  if (own) return own;
  return (
    els0(C, f)
      .filter(e => e !== f && e.kind == 'flight')
      .flatMap(e => (e.wps || []).filter(p => isPlace(C, p.tid)))
      .find(p => Math.hypot(p.x - g[0].x, p.y - g[0].y) < 3) || null
  );
}
// the ship that BMS gives to a TASMO flight, '' when there is none (the position of the ship is not ours to know: the place is the steerpoint)
function shipOf(C, f) {
  for (const p of f.wps || []) {
    const u = p.tid && C.byId[p.tid.n + ':' + p.tid.c];
    // (the take-off and the landing of a flight of a carrier name its own ship)
    if (u && u.kind == 'sea' && hostileOf(C, u.owner, f.owner))
      return C.D.ac[u.c.i] || ((C.D.un || {})[u.c.i] || [])[0] || '';
  }
  return '';
}
// the flight a steerpoint points at (the target of a CAP or an intercept steerpoint)
function tgtFlight(C, ws) {
  for (const p of ws) {
    const t = p.tid && C.byId[p.tid.n + ':' + p.tid.c];
    if (t && t.kind == 'flight') return t;
  }
  return null;
}
// "S&D 617LP2/4": the AUTO kill box of the S&D steerpoints, with the hostile ground units the side of the flight has spotted
function sdBox(C, f, g) {
  try {
    const pts = mapUnits(C, f.owner)
      .filter(m => m.hostile && m.spot0 && !(m.real || m).sam && m.u.kind == 'gnd' && !m.subs)
      .map(m => ({ x: m.u.x, y: m.u.y }));
    const { K } = autoBox(
      g.map(p => ({ x: p.x, y: p.y })),
      (x, y) => toLL(x, y),
      (la, lo) => fromLL(la, lo),
      pts
    );
    return K && K.name ? 'S&D ' + K.name : '';
  } catch (e) {
    return '';
  }
}
// QRA: the flight to intercept, when the QRA has one (a steerpoint that points at a hostile flight): "INTERCEPT 2 × MiG-29" (user, beta.93; no file with a
// QRA scrambled to check it)
function qraTgt(C, f) {
  const t = tgtFlight(C, f.wps || []);
  if (!t || !hostileOf(C, t.owner, f.owner)) return null;
  const n = nAcf(t);
  return { tgt: 'INTERCEPT ' + (n ? n + ' × ' : '') + acOf(C, t), ll: geoLL(C, t.x, t.y) };
}
// a brigade (class type 2) has no vehicles and stands on one of its battalions: never a target or a JTAC, the battalion is (1.5.0-beta.104)
const isBde = u => u.c.t == 2;
// the hostile ground unit (battalion) closest to a point, within km; null when there is none
function hostileGnd(C, f, x, y, km = 1) {
  /** @type {any} */
  let b = null,
    bd = km;
  const mates = friendsOf(C, f.owner),
    // the unit in the plan of the flight, or of its package (the SEAD of a strike has no target of its own)
    ids = new Set(
      [f, ...els0(C, f)]
        .flatMap(e => e.wps || [])
        .filter(w => w.tid && w.tid.n)
        .map(w => w.tid.n + ':' + w.tid.c)
    );
  C.units.forEach(u => {
    if (u.kind != 'gnd' || isBde(u) || u.nameId == null || !hostileOf(C, u.owner, f.owner)) return;
    if (!ids.has(u.id.n + ':' + u.id.c) && !knownTo(C, u, mates)) return; // its name is not ours to know: the place of the steerpoint
    const d = Math.hypot(u.x - x, u.y - y);
    if (d < bd) {
      bd = d;
      b = u;
    }
  });
  return b ? { u: b, d: bd, name: gndName(C, b) } : null;
}
// "1153rd AAA Battalion": ordinal + category of the unit class + Battalion
function gndName(C, u) {
  const c = (C.D.gu && C.D.gu[u.c.i]) || (C.D.un && C.D.un[u.c.i] && C.D.un[u.c.i][0]) || '';
  return (ord(u.nameId) + ' ' + c + ' Battalion').replace(/\s+/g, ' ').trim();
}
// the time of the package of a flight (its elements: first arrival, last departure) and the time a tanker is on station (its FUEL waypoints)
function pkgWin(C, f) {
  const all = els0(C, f).flatMap(e => e.wps),
    ts = all.map(p => p.arr).filter(Boolean);
  return [ts.length ? Math.min(...ts) : -1e15, all.length ? Math.max(...all.map(p => p.dep || p.arr)) : 1e15];
}
function tkWin(u) {
  let g = u.wps.filter(p => p.act == 24);
  if (!g.length) g = u.wps.filter(p => p.arr);
  return g.length ? [g[0].arr, g[g.length - 1].dep || g[g.length - 1].arr] : [0, 0];
}
// a tanker on station during the flight (beta.67; beta.78: the flight, no longer its package): the tanker the campaign assigns to the package can be on station only later (EvilIron:
// Copper 7 for the package of Hammer 5, from 04:25, when the package has landed). The datacard and the AAR page keep it (it is TANKER 1, the tanker
// BMS puts in preset 13) and say it is not on station; the TANKER list of the map shows only the tankers on station
// 1.4.0-beta.78: the time of the flight itself (take-off to landing), not of its package: a package with a late element (EvilIron Pkg 2897: Vandal 4
// takes off at 05:10) kept Copper 5 (on station from 04:35) "on station" for Warhawk 2, landed at 03:34
function fltWin(f) {
  const ts = f.wps.map(p => p.arr).filter(Boolean);
  return ts.length ? [Math.min(...ts), Math.max(...f.wps.map(p => p.dep || p.arr))] : [-1e15, 1e15];
}
function onStation(C, f, u) {
  const [a, b] = fltWin(f),
    w = tkWin(u);
  return w[0] <= b && w[1] >= a;
}
function pickTankers(C, f, P, max = 2) {
  const el = els0(C, f),
    [a, b] = pkgWin(C, f);
  const win = tkWin;
  const asg = P && P.tanker && C.byId[P.tanker.n + ':' + P.tanker.c],
    ty = u => acOf(C, u),
    // the tankers made for the method of the flight first, then the others that refuel it (rules/tankers.js: since BMS 4.36 the KC-135 and the
    // KC-10 have a drogue too; the KC-130, C-160 and IL-78 have only the drogue)
    m = methodOf(ty(f));
  const pref = u => prefer(ty(u), m);
  const c = C.units.filter(
    u =>
      u.kind == 'flight' &&
      (/^KC-/.test(ty(u)) || (C.D.S[300 + u.omis] || '') == 'AIR REFUEL') &&
      u.wps.length &&
      (u === asg || (allyOf(C, u.owner, f.owner) && (w => w[0] <= b && w[1] >= a)(win(u))))
  );
  return c
    .filter(u => u !== f && !el.some(e => e.id.n == u.id.n && e.id.c == u.id.c))
    .sort((x, y) => Number(pref(y)) - Number(pref(x)) || Number(y === asg) - Number(x === asg) || win(x)[0] - win(y)[0])
    .slice(0, max); // the datacard: TANKER 1 / 2; Performance > AAR: all of them
}
// Surveillance support of a flight whose package has none assigned (the campaign leaves the AWACS or JSTARS of a package empty when it has none to give,
// but in the game an allied aircraft on station can still be called). The candidates are the allied flights of one mission type (C.D.S name:
// 'AEW/ABCCC' for the AWACS, 'ELINT' for the JSTARS: in BMS the ELINT mission is the JSTARS one, flown by the E-8C and the RC-135), on station during
// the package (on-station window: the action waypoints, as opWin), the one whose station is nearest to the route of the package first.
// `skip` = flights already on the card. The choice is an estimate: the card marks it with an asterisk.
function pickSurv(C, f, mis, skip = []) {
  const el = els0(C, f),
    all = el.flatMap(e => e.wps || []),
    ts = all.map(p => p.arr).filter(Boolean),
    a = ts.length ? Math.min(...ts) : -1e15,
    b = all.length ? Math.max(...all.map(p => p.dep || p.arr || 0)) : 1e15,
    pts = all.filter(p => p.x != null);
  const st = u => (u.wps || []).filter(p => ![0, 1, 2, 3, 4, 7, 8].includes(p.act) && p.arr);
  const win = u => {
    const w = st(u);
    return w.length ? [Math.min(...w.map(p => p.arr)), Math.max(...w.map(p => p.dep || p.arr))] : null;
  };
  const dist = u => {
    const w = st(u);
    if (!w.length || !pts.length) return 1e9;
    return Math.min(...w.flatMap(q => pts.map(p => Math.hypot(q.x - p.x, q.y - p.y))));
  };
  return (
    C.units
      .filter(u => {
        if (u.kind != 'flight' || u === f || skip.includes(u) || el.includes(u)) return false;
        if ((C.D.S[300 + u.omis] || '') != mis || !allyOf(C, u.owner, f.owner)) return false;
        const w = win(u);
        return !!w && w[0] <= b && w[1] >= a;
      })
      .map(u => ({ u, d: dist(u) }))
      .sort((x, y) => x.d - y.d)
      .map(x => x.u)[0] || null
  );
}
// The AWACS and JSTARS rows of the card: [flight, row (2 AWACS, 3 JSTARS), estimate]. The flights assigned to the package first; when one is missing,
// an allied flight on station (an estimate): JSTARS first, so an ELINT flight goes to the JSTARS row (it is not an AWACS: no Link 16 from it); the AWACS
// row takes an AEW/ABCCC flight, an ELINT one only when a second one is on station. `skip` = flights already on the card (tankers, the package).
function survRows(C, f, P, skip = []) {
  const U = id => id && (id.kind ? id : C.byId[id.n + ':' + id.c]),
    ok = u => !!u && u.kind == 'flight' && !skip.includes(u),
    used = [...skip],
    out = [];
  const take = (u, row, est) => {
    if (!ok(u) || used.includes(u)) return false;
    used.push(u);
    out.push([u, row, est]);
    return true;
  };
  const aw = take(U(P && P.awacs), 2, false),
    js = take(U(P && P.jstar), 3, false);
  if (!js) take(pickSurv(C, f, 'ELINT', used), 3, true);
  if (!aw) take(pickSurv(C, f, 'AEW/ABCCC', used) || pickSurv(C, f, 'ELINT', used), 2, true);
  return out.sort((x, y) => x[1] - y[1]);
}
// the friendly ground unit that acts as JTAC of a CAS flight: {u, cat, name, d, loc} or null
function jtacPick(C, f) {
  if (!/CAS$/.test(C.D.S[300 + f.omis] || '')) return null;
  // the target waypoints of BMS (Comms & Nav Book 2.2.3): the CAS steerpoints (act 14 or 16; 1.5.0-beta.4); a flight without them: the steerpoints
  // that are not take-off, navigation, refuel or landing. The unit types (HQ, Infantry, Mech, Airmobile, Marine) are C.D.gu (bmsdata parseGroundUnits)
  const B = [0, 1, 2, 3, 4, 7, 8],
    cs = f.wps.filter(p => p.act == 14 || p.act == 16),
    tg = cs.length ? cs : f.wps.filter(p => !B.includes(p.act));
  if (!tg.length) return null;
  const ally = o => allyOf(C, o, f.owner),
    g = C.units.filter(u => u.kind == 'gnd' && !isBde(u)),
    en = g.filter(u => hostileOf(C, u.owner, f.owner));
  if (!en.length) return null;
  const dm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 1.852;
  let best = null;
  g.filter(u => ally(u.owner) && C.D.gu[u.c.i]).forEach(u => {
    const dt = Math.min(...tg.map(p => dm(u, p))),
      de = Math.min(...en.map(e => dm(u, e)));
    if ((dt <= 10 || de <= 6) && dt <= 30 && (!best || dt < best.d))
      best = {
        u,
        cat: C.D.gu[u.c.i],
        name: ord(u.nameId) + ' ' + C.D.gu[u.c.i] + ' Battalion',
        d: dt,
        loc: locXY(C, u.x, u.y),
      };
  });
  return best;
}
function jtac(C, f, uhf6) {
  if (!uhf6) return null;
  const b = jtacPick(C, f);
  return b && { cat: b.cat, name: b.name, d: b.d, loc: b.loc };
}
export { svc, pickTankers, onStation, pickSurv, survRows, jtac, jtacPick };
