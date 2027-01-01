// Friend and foe come from the relations of the campaign (.tea), the same everywhere: map, ATO, tankers, JTAC, FAC(A), hostile battalion near a target
import { allyOf, hostileOf, neutralOf } from '../app/js/core/coalitions.js';
import { allyOf as allyMap } from '../app/js/core/mapdata.js';
import { jtacPick, pickTankers, svc } from '../app/js/rules/support.js';
import { fac } from '../app/js/core/flight.js';
let ok = true;
const ck = (n, c) => {
  ok &&= !!c;
  console.log(c ? 'ok  ' : 'FAIL', n);
};
// relations 0 hostile, 1 allied, 2 friendly, 3 neutral, 4 unfriendly, 5 at war.  Here: 2 and 5 are allied, 3 is hostile to them, 6 is neutral.
const st = Array.from({ length: 8 }, () => Array(8).fill(0));
st[2][5] = st[5][2] = 1;
st[2][6] = st[6][2] = 3;
st[3][6] = st[6][3] = 3;
const C = { stance: st };
ck('same team: friend', allyOf(C, 2, 2));
ck('allied by the campaign although 5 is not below 4', allyOf(C, 2, 5) && allyOf(C, 5, 2));
ck('teams 2 and 3 are NOT friends here (the old "both below 4" rule said so)', !allyOf(C, 2, 3) && hostileOf(C, 2, 3));
ck('neutral is not a friend', !allyOf(C, 2, 6));
st[2][7] = st[7][2] = 5;
st[3][5] = st[5][3] = 4;
ck(
  'neutral (3) is neither a friend nor hostile: a third class',
  neutralOf(C, 2, 6) && !hostileOf(C, 2, 6) && !allyOf(C, 2, 6)
);
ck(
  'hostile (0), unfriendly (4) and at war (5) are hostile, in either direction',
  hostileOf(C, 2, 3) && hostileOf(C, 2, 7) && hostileOf(C, 7, 2) && hostileOf(C, 3, 5) && !neutralOf(C, 2, 7)
);
ck(
  'every team falls in exactly one class (ally, hostile, neutral) for a real team',
  [1, 2, 3, 4, 5, 6, 7].every(a =>
    [1, 2, 3, 4, 5, 6, 7].every(
      b => [allyOf(C, a, b), hostileOf(C, a, b), neutralOf(C, a, b)].filter(Boolean).length === 1
    )
  )
);
ck('without relations nothing is neutral', !neutralOf({}, 1, 4) && !neutralOf({}, 1, 2));
ck('team 0 (unknown) is never hostile', !hostileOf(C, 0, 2) && !hostileOf(C, 2, 0));
ck(
  'without relations: teams 1-3 stand together, 4 and above against them',
  allyOf({}, 1, 3) && !allyOf({}, 1, 4) && hostileOf({}, 1, 4) && !hostileOf({}, 1, 3)
);
ck('the map uses the same function', allyMap === allyOf);
// units of a small campaign
const D = {
  S: { 2001: 'Viper', 300: 'CAS', 301: 'AIR REFUEL', 302: 'FAC(A)' },
  gu: { 1: 'AAA', 2: 'Armor' },
  ac: { 5: 'KC-135R', 6: 'A-10A' },
  un: {},
};
const wp = (x, y, act, arr) => ({ x, y, z: 0, act, arr, dep: arr });
const flight = (n, owner, omis, wps, ci) => ({
  kind: 'flight',
  id: { n, c: 1 },
  owner,
  omis,
  wps,
  c: { i: ci },
  nameId: n,
  pkg: { n: 99, c: 1 },
  csId: 1,
  csNum: n,
});
const gnd = (n, owner, ci, x, y) => ({ kind: 'gnd', id: { n, c: 1 }, owner, nameId: n, x, y, c: { i: ci }, wps: [] });
const f = flight(1, 2, 0, [wp(100, 100, 0, 1000), wp(110, 110, 17, 2000), wp(120, 120, 7, 3000)], 6);
const tk5 = flight(2, 5, 1, [wp(100, 100, 24, 1500)], 5),
  tk3 = flight(3, 3, 1, [wp(100, 100, 24, 1500)], 5);
const jt5 = gnd(10, 5, 1, 111, 111),
  en3 = gnd(11, 3, 1, 112, 112);
const C2 = { stance: st, D, units: [f, tk5, tk3, jt5, en3], byId: {}, bull: null };
const reg = C => {
  C.units.forEach(u => {
    C.byId[u.id.n + ':' + u.id.c] = u;
  });
  C.byId['99:1'] = { els: [{ n: 1, c: 1 }] };
};
reg(C2);
let jp = null;
try {
  jp = jtacPick(C2, f);
} catch (e) {
  console.log('jtacPick:', e.message);
}
ck('JTAC: an allied battalion of team 5 serves, the hostile one of team 3 is the enemy', jp && jp.u === jt5);
const C3 = { ...C2, units: [f, jt5, gnd(12, 5, 1, 112, 112), gnd(13, 6, 1, 112.5, 112.5)] };
ck('JTAC: no hostile unit (a neutral one is not an enemy), no JTAC', jtacPick(C3, f) === null);
// the target of the datacard: a battalion that our side did not identify gives no name (1.5.0-beta.107)
{
  const hit = { act: 17, arr: 2, dep: 3, x: 110, y: 110 },
    at = (spA, tid) => {
      const en = { ...gnd(21, 9, 4, 110, 110), spA },
        fl = { ...f, omis: 41, wps: [{ act: 1, arr: 1, dep: 1, x: 90, y: 90 }, tid ? { ...hit, tid: en.id } : hit] };
      return (
        svc({ ...C2, D: { ...C2.D, S: { ...C2.D.S, 341: 'CAS', 300: '' }, ob: [] }, units: [fl, en] }, fl) || {
          tgt: '',
        }
      ).tgt;
    };
  ck('datacard: an identified battalion is named', /Battalion/.test(at(0x2424)));
  ck('datacard: only spotted, or not: no name', !/Battalion/.test(at(0x24)) && !/Battalion/.test(at(0)));
  ck('datacard: the one that the plan names keeps its name', /Battalion/.test(at(0, true)));
}
// 1.5.0-beta.109 (user, Falcon 1 of Bear Trap: "Expo 1 School 2"): the name of a place only when BMS gives it as the target, to the flight or to its
// package; else the mission and its steerpoints
{
  const school = [7, 'School 2', 110.5, 110.5, 1],
    plant = [8, 'Steel Plant', 110.2, 110.2, 2],
    S = { ...C2.D.S, 341: 'CAS', 342: 'SEAD', 343: 'TASMO', 344: 'STRIKE', 345: 'PRE-PLAN CAS', 300: '' },
    wp = (act, x, tid) => ({ act, arr: 2, dep: 3, x, y: x, ...(tid ? { tid: { n: tid, c: 0 } } : {}) }),
    fl = (omis, wps, o = {}) => ({
      ...f,
      omis,
      id: { n: 6000, c: 0 },
      wps: [{ act: 1, arr: 1, dep: 1, x: 90, y: 90 }, ...wps],
      ...o,
    }),
    run = (me, units = [], ob = [school]) => {
      const C = { ...C2, D: { ...C2.D, S, ob, un: { 1: ['Osa II', 0, 0, -1, 0] } }, units: [me, ...units] };
      C.byId = Object.fromEntries(C.units.map(u => [u.id.n + ':' + u.id.c, u]));
      return svc(C, me) || {};
    };
  const g2 = [wp(16, 110), wp(16, 111)];
  ck(
    'target: a CAS with no battalion gives its steerpoints, not the nearest place',
    run(fl(41, g2)).tgt === 'CAS STPT 2-3'
  );
  ck('target: with the position of the first of them', !!run(fl(41, g2)).ll);
  ck('target: a pre-planned CAS too', run(fl(45, [wp(14, 110)])).tgt === 'CAS STPT 2');
  ck('target: a unit of the plan that is gone is not a place', run(fl(45, [wp(14, 110, 9000)])).tgt === 'CAS STPT 2');
  ck('target: the place that BMS names', run(fl(44, [wp(17, 110, 3)]), [], [plant]).tgt === 'Steel Plant');
  ck('target: a TASMO with no ship', run(fl(43, [wp(11, 110), wp(11, 111)])).tgt === 'TASMO STPT 2-3');
  const ship = (n, owner) => ({ kind: 'sea', id: { n, c: 0 }, owner, x: 130, y: 130, c: { i: 1 } }),
    cv = fl(43, [wp(2, 100, 6001), wp(11, 110), wp(11, 111, 6002)]);
  ck('target: a TASMO never has its own ship', run(cv, [ship(6001, 2)]).tgt === 'TASMO STPT 3-4');
  ck(
    'target: a TASMO with a ship of the plan gives its name',
    !/STPT/.test(run(cv, [ship(6001, 2), ship(6002, 3)]).tgt)
  );
  ck('target: a SEAD alone', run(fl(42, [wp(19, 110)])).tgt === 'SEAD STPT 2');
}
// a brigade has no vehicles and stands on one of its battalions: the JTAC is the battalion, also when the brigade is first in the save (1.5.0-beta.104)
{
  const bde = { ...gnd(14, 5, 1, 111, 111), c: { i: 1, t: 2 } },
    C5 = { ...C2, units: [f, bde, jt5, en3] };
  ck('JTAC: the battalion, not the brigade on the same place', jtacPick(C5, f)?.u === jt5);
}
let tk = [];
try {
  tk = pickTankers(C2, f, null);
} catch (e) {
  console.log('pickTankers:', e.message);
}
ck('tankers: the allied tanker (team 5) is offered, the hostile one (team 3) is not', tk.length === 1 && tk[0] === tk5);
const fa5 = flight(20, 5, 2, [wp(105, 105, 17, 1500)], 6),
  fa3 = flight(21, 3, 2, [wp(105, 105, 17, 1500)], 6);
const C4 = { stance: st, D, units: [f, fa3, fa5], byId: {}, bull: { x: 90, y: 90 } };
reg(C4);
let fc = null;
try {
  fc = fac(C4, f, true);
} catch (e) {
  console.log('fac:', e.message);
}
ck('FAC(A): the allied one (team 5) is found, not the hostile one (team 3)', fc && /Viper20/.test(fc.ty));
console.log(ok ? 'ALL OK' : 'SOME FAILED');
process.exit(ok ? 0 : 1);
