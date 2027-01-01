// Air Tasking Order: every flight of the campaign, any faction, grouped by package.
import {
  ord,
  isHiFi,
  hasAcData,
  isHeli,
  els0,
  acOf,
  csOf,
  nAcf,
  hms,
  rmf,
  clean,
  nearAb,
  nearObj,
  totMs,
} from './flight.js';
import { svc } from '../rules/support.js';
const CAT = {
  'Offensive Counter Air': ['OCA STRIKE', 'SWEEP', 'ESCORT'],
  'Defensive Counter Air': ['DCA', 'BARCAP', 'HAVCAP', 'TARCAP', 'RESCORT', 'AMBUSHCAP', 'QRA', 'INTERCEPTION'],
  SEAD: ['DEAD', 'SEAD'],
  Airstrike: ['AI STRIKE', 'STRIKE', 'DEEP STRIKE', 'STEALTH STK', 'STRAT STRIKE'],
  'Air Interdiction': ['AI', 'BAI', 'SCAR'],
  CAS: ['FAC(A)', 'ON CALL CAS', 'PRE-PLAN CAS', 'CAS'],
  C3I: ['AEW/ABCCC', 'ELINT', 'EWS/ESJ', 'RECCE', 'RECCE PATROL'],
  Countersea: ['ASW', 'TASMO', 'PATROL'],
  Support: ['AIR REFUEL', 'AIRLIFT', 'AIRMOBILE', 'CSAR'],
};
export const CATEGORIES = [...Object.keys(CAT), 'Other'];
export const categoryOf = m => CATEGORIES.find(c => (CAT[c] || []).includes(m)) || 'Other';
const TEAMS = ['None', 'U.S.', 'ROK', 'Japan', 'CIS', 'PRC', 'DPRK', 'NATO'];
export const teamName = (D, t) => D.S[40 + t] || TEAMS[t] || 'Team ' + t;
const B = [0, 1, 2, 3, 4, 7, 8],
  GROUND = [14, 15, 16, 17, 19]; // the actions against a ground target or a ship
// The flight the player chose in BMS: a flight with a seat taken by a player (pslots, saved in the campaign file). BMS keeps that mark on a flight
// already flown (PSI BEAR TRAP 26: Gamble 1, landed at 22:55, and Jackal 6, the flight of the DTC, at 23:06), so a flight that lands before the campaign
// time loses against one still to fly. list: [{f}]; returns the item or undefined.
export function playerPick(list, now) {
  const ps = list.filter(x => x.f.pslots && x.f.pslots.some(v => v != 255));
  const land = x => Math.max(0, ...x.f.wps.map(w => w.arr)); // the last time of the route (the alternate steerpoint has none)
  return ps.find(x => !now || land(x) >= now) || ps[0];
}
export function buildAto(C, L16) {
  const D = C.D,
    out = [];
  C.units
    .filter(u => u.kind == 'flight' && u.wps && u.wps.length)
    .forEach(f => {
      const mission = D.S[300 + f.omis] || (f.omis == 41 ? 'RELOCATE' : '?'),
        w = f.wps,
        t0 = w[0],
        tg = w.find(p => !B.includes(p.act)),
        ab = t0 && nearAb(C, t0.x, t0.y),
        // a ground target: the name of the datacard (never the nearest place: 1.5.0-beta.109); a patrol: the place near it
        sv = tg && GROUND.includes(tg.act) ? svc(C, f) : null,
        ob = tg && !sv && nearObj(C, tg.x, tg.y),
        cs = csOf(C, f),
        r = rmf(C, cs),
        l = L16 && L16[f.campId],
        sq = C.byId[f.sqd.n + ':' + f.sqd.c];
      const eo = Math.max(
        0,
        els0(C, f).findIndex(x => x.id.n == f.id.n && x.id.c == f.id.c)
      );
      out.push({
        f,
        eo,
        team: f.owner,
        teamName: teamName(D, f.owner),
        // the package: its whole id (two packages of two sides can have the same number with another creator; 1.4.0-beta.96: Snake 3 of CIS in a U.S. package)
        pkg: f.pkg.n + ':' + f.pkg.c,
        pkgNo: (C.byId[f.pkg.n + ':' + f.pkg.c] || {}).campId || f.pkg.n,
        mission,
        cat: categoryOf(mission),
        callsign: cs,
        ac: acOf(C, f),
        n: nAcf(f),
        squadron: (sq && C.squads && C.squads[sq.id.n]) || (sq ? ord(sq.nameId) + ' Sqn' : ''),
        base: ab ? clean(ab[1]) : '',
        takeoff: t0 ? hms(t0.arr).slice(0, 5) : '',
        t0: t0 && t0.arr ? t0.arr : 0, // the take-off time with its day (ms of the campaign): the list is in this order, a flight after midnight comes after the evening
        tot: totMs(C, f) ? hms(totMs(C, f)).slice(0, 5) : '',
        totMs: totMs(C, f) || 0,
        target: sv ? clean(sv.tgt) : ob ? clean(ob[1]) : '',
        uhf: r[0],
        vhf: r[1],
        stn: l ? l.s : '',
        fc: l && l.fc >= 0 ? l.fc : '',
        mc: l && l.mc >= 0 ? l.mc : '',
        sc: l && l.ew >= 0 ? l.ew : '',
        hifi: isHiFi(acOf(C, f)),
        calc: hasAcData(D, acOf(C, f)),
        heli: isHeli(acOf(C, f)),
      });
    });
  return out.sort(byTime);
}
// in the order of the time of the campaign (day and hour), then of the package number
const byTime = (a, b) => (a.t0 || 0) - (b.t0 || 0) || a.pkgNo - b.pkgNo;
// "1430", "14:30", "930", "14" -> prefix to compare with hh:mm
export function timePrefix(v) {
  const d = String(v || '')
    .replace(/\D/g, '')
    .slice(0, 4);
  if (!d) return '';
  if (d.length <= 2) return d;
  const h = d.length == 3 && +d.slice(0, 2) > 23 ? '0' + d : d;
  return h.slice(0, 2) + ':' + h.slice(2);
}
export function filterAto(list, q) {
  const m = (s, v) => !v || String(s).toLowerCase().includes(v.toLowerCase()),
    to = timePrefix(q.to),
    tt = timePrefix(q.tot);
  return list.filter(
    e =>
      (q.team == null || q.team === '' || e.team == q.team) &&
      (!q.cat || e.cat == q.cat) &&
      m(e.callsign, q.cs) &&
      m(e.ac, q.ac) &&
      m(e.pkgNo, q.pkg) &&
      m(e.mission, q.mis) &&
      m(e.base, q.ap) &&
      m(e.squadron, q.sq) &&
      (!to || e.takeoff.startsWith(to)) &&
      (!tt || e.tot.startsWith(tt))
  );
}
// Flights grouped by package (one row per package, flights inside).
export function groupPackages(list) {
  const g = new Map();
  list.forEach(e => {
    if (!g.has(e.pkg)) g.set(e.pkg, []);
    g.get(e.pkg).push(e);
  });
  // the first flight of the package to take off (the time with its day: 23:40 comes before 00:20 of the next day)
  const firstOf = fl => fl.filter(e => e.t0).reduce((m, e) => (!m || e.t0 < m.t0 ? e : m), null);
  return [...g.values()]
    .map(fl => {
      fl.sort((a, b) => a.eo - b.eo);
      const h = fl[0];
      const tm = [...new Map(fl.map(e => [e.team, e.teamName])).entries()].sort((a, b) => a[0] - b[0]);
      return {
        pkg: h.pkg,
        pkgNo: h.pkgNo,
        team: h.team,
        teams: tm.map(t => t[0]),
        teamName: tm.map(t => t[1]).join(' + '),
        mission: h.mission,
        cat: h.cat,
        base: h.base,
        takeoff: (firstOf(fl) || fl[0]).takeoff,
        t0: (firstOf(fl) || fl[0]).t0 || 0,
        tot: (fl.filter(e => e.tot).sort((a, b) => (a.totMs || 0) - (b.totMs || 0))[0] || {}).tot || '',
        target: (fl.find(e => e.target) || {}).target || '',
        flights: fl,
      };
    })
    .sort(byTime);
}
