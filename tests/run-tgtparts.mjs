// the parts of a target on its Smart card: core/tgtparts.js
import { mainParts, partGroups, partKind } from '../app/js/core/tgtparts.js';
let bad = 0,
  n = 0;
const ok = (c, name) => {
  n++;
  if (!c) bad++;
  console.log((c ? 'ok   ' : 'FAIL ') + name);
};
const F = (name, x, y, o = {}) => ({ name, x, y, st: 0, value: 5, h: 0, ...o });
const base = [
  F('Barracks', 0, 0),
  F('Control Tower', 1, 0),
  F('HAS NATO DD Open', 0.5, 0.5),
  F('HAS NATO DD Open', 0.6, 0.5, { st: 2 }),
  F('Fuel Tank', 0.2, 1),
  F('Ammo Dump', 0, -1, { st: 2, value: 90 }),
  F('Ammo Dump', 0.1, -1),
  F('Ammo Dump', 3, -1),
  F('Radar AN/TPN-24', 1, 1),
  F('RKSO Runway Section', 0, 2),
  F('Taxi Sign - DMS 1', 0, 2),
  F('Lights ALSF 1', 0, 2),
  F('Hangar', 2, 2),
];
const rwy = [1, 2].map(k => ({
  c: [
    [0, k],
    [2, k],
    [2, k + 0.1],
    [0, k + 0.1],
  ],
  ends: [{ n: 9 }, { n: 27 }],
}));
const M = mainParts(base, 10, rwy);
ok(
  M.map(q => q.kind).join() == 'ammo,ammo,fuel,rwy,rwy,twr,radar,hangar,has',
  'ammunition and fuel first, then the runways, the tower, the radar, the hangars: ' + M.map(q => q.kind)
);
ok(
  M.every(q => q.f.st != 2),
  'a destroyed part is no reference'
);
ok(
  M[3].name == 'RWY 09/27 S' && M[4].name == 'RWY 09/27 N' && Math.abs(M[3].f.x - 1) < 1e-9,
  'the middle of each runway, north and south one'
);
ok(mainParts(base, 4, rwy).length == 4 && mainParts(base, 4, rwy)[0].kind == 'ammo', 'never more than asked');
ok(
  mainParts([F('House', 0, 0), F('Barracks', 1, 0)]).length == 2,
  'a village: its buildings, when nothing better is there'
);
ok(
  mainParts([1, 2, 3, 4, 5].map(k => F('Bridge Concrete', 0, k)))
    .map(q => q.f.y)
    .join() == '3,1,5',
  'a bridge: its middle, then its ends'
);
ok(
  partGroups(base).includes('SHELTERS 2 (1 DESTR)') && partGroups(base)[0] == 'AMMO DUMPS 3 (1 DESTR)',
  'the parts counted by kind, with the destroyed ones'
);
ok(
  ['Taxi Sign - DMS 1', 'Lights ALSF 1', 'Wall U 3', 'Cars 9A', 'Tree Line x5'].every(q => partKind(q) == ''),
  'signs, lights, walls, cars and trees do not count'
);
console.log(bad ? `run-tgtparts.mjs: ${bad} of ${n} checks FAILED` : `run-tgtparts.mjs: OK - ${n} checks`);
process.exit(bad ? 1 : 0);
