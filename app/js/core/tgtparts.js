// @ts-check
// The parts of a target for its Smart card (pure): the most important ones, each a reference of its own (a letter, its position), and the others counted by
// kind. Order of the user (2026-12-22): ammunition and fuel first, then the runways, the control tower, the radar, the hangars; the plants before the
// stores. Within a kind: the one with the highest value of the objective files, then the one farthest from those already taken.
import { featLook } from './tgtlook.js';

/** @type {[string, string, (n: string, k: string) => boolean, number][]} kind, name of the group, test, how many references at most */
const KINDS = [
  ['ammo', 'AMMO DUMPS', n => /ammo/i.test(n), 3],
  ['fuel', 'TANKS', (n, k) => ['tank', 'sphere', 'htank'].includes(k) || /fuel (depot|tank)|gaz station/i.test(n), 3],
  ['rwy', 'RWY SECTIONS', n => /runway|\brwy\b|highway/i.test(n) && !/sign|light/i.test(n), 2],
  ['twr', 'TOWERS', (n, k) => k == 'twr', 1],
  ['radar', 'RADARS', n => /radar/i.test(n), 2],
  ['react', 'REACTORS', (n, k) => k == 'react', 3],
  ['plant', 'PLANTS', (n, k) => k == 'plant' || k == 'cool', 3],
  ['saw', 'FACTORIES', (n, k) => k == 'saw', 2],
  ['span', 'SPANS', (n, k) => k == 'span' || k == 'dam', 3],
  ['hq', 'COMMAND', n => /control center|command|telecom/i.test(n), 1],
  ['hangar', 'HANGARS', (n, k) => k == 'hangar' && !/depot/i.test(n), 1],
  ['has', 'SHELTERS', (n, k) => k == 'has', 1],
  ['bunk', 'BUNKERS', (n, k) => k == 'bunk' || k == 'igloo', 2],
  ['trafo', 'TRANSFORMERS', (n, k) => k == 'trafo', 1],
  ['dock', 'DOCKS', (n, k) => k == 'dock', 1],
  ['ship', 'SHIPS', (n, k) => k == 'ship' || k == 'sub', 1],
  ['crane', 'CRANES', (n, k) => k == 'crane' || k == 'gantry', 1],
  ['mast', 'ANTENNAS', (n, k) => k == 'mast' || k == 'dish' || k == 'dome' || k == 'vor', 1],
  ['stack', 'STACKS', (n, k) => k == 'stack' || k == 'silo' || k == 'col', 1],
  ['store', 'STORES', (n, k) => k == 'gable' && !/barracks|barn/i.test(n), 1],
  ['bks', 'BARRACKS', n => /barracks|dormitory/i.test(n), 1],
  ['bldg', 'BUILDINGS', (n, k) => ['flat', 'apt', 'house', 'gable', 'hip', 'church', 'site', 'stad'].includes(k), 1],
];
/** the kind of a feature for the card, '' when it does not count (signs, lights, walls, vehicles, trees) */
export function partKind(name) {
  const n = String(name || ''),
    k = featLook(n).k;
  if (k == 'skip') return '';
  const q = KINDS.find(z => z[2](n, k));
  return q ? q[0] : '';
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/**
 * The references: at most max features [{f, kind, name}] in the order of KINDS; the destroyed ones are left out. rwy: the runways [{c (4 corners), ends}]:
 * one reference in the middle of each
 * @param {any[]} feats @param {number} max @param {any[]} [rwy]
 */
export function mainParts(feats, max = 10, rwy = []) {
  const G = new Map();
  for (const f of feats) {
    if (f.st == 2) continue;
    const k = partKind(f.name);
    if (k) (G.get(k) || G.set(k, []).get(k)).push(f);
  }
  const Q = new Map(); // kind -> the features chosen, in order
  for (const [k, , , n] of KINDS) {
    const L = G.get(k) || [];
    if (k == 'rwy' && rwy.length) {
      const M = rwy.slice(0, 2).map(r => {
          const m = {
            x: r.c.reduce((a, p) => a + p[0], 0) / r.c.length,
            y: r.c.reduce((a, p) => a + p[1], 0) / r.c.length,
          };
          return { ...m, name: 'RWY ' + (r.ends || []).map(e => String(e.n).padStart(2, '0')).join('/'), st: 0, h: 0 };
        }),
        [a, b] = M;
      // two parallel runways share the numbers: which one is it
      if (b && a.name == b.name) {
        const ns = Math.abs(a.y - b.y) > Math.abs(a.x - b.x),
          first = ns ? a.y > b.y : a.x > b.x;
        a.name += first ? (ns ? ' N' : ' E') : ns ? ' S' : ' W';
        b.name += first ? (ns ? ' S' : ' W') : ns ? ' N' : ' E';
      }
      Q.set(k, M);
      continue;
    }
    if (!L.length) continue;
    const v = Math.max(...L.map(f => f.value || 0)),
      top = L.filter(f => (f.value || 0) == v),
      c = { x: top.reduce((a, f) => a + f.x, 0) / top.length, y: top.reduce((a, f) => a + f.y, 0) / top.length },
      out = [top.reduce((a, f) => (dist(f, c) < dist(a, c) ? f : a))];
    while (out.length < Math.min(n, L.length)) {
      const far = f => Math.min(...out.map(o => dist(f, o)));
      out.push(L.reduce((a, f) => (far(f) > far(a) ? f : a)));
    }
    Q.set(k, out);
  }
  // one of each main kind, then more of the ones that matter most, then the other kinds
  const pick = [],
    main = KINDS.slice(0, 12).map(z => z[0]),
    more = ['ammo', 'fuel', 'rwy', 'react', 'plant', 'span'],
    rest = KINDS.slice(12).map(z => z[0]),
    take = (L, r) => {
      for (const k of L) {
        const f = (Q.get(k) || [])[r];
        // the common buildings only when nothing better is there
        if (f && pick.length < max && !((k == 'bks' || k == 'bldg') && pick.length > 2))
          pick.push({ f, kind: k, name: f.name, r });
      }
    };
  take(main, 0);
  take(more, 1);
  take(rest, 0);
  take(
    [...main, ...rest].filter(k => !more.includes(k)),
    1
  );
  take(more, 2);
  // no place twice
  const once = pick.filter((q, i) => pick.findIndex(z => z.f === q.f) == i);
  const o = k => KINDS.findIndex(z => z[0] == k);
  return once.sort((a, b) => o(a.kind) - o(b.kind) || a.r - b.r).map(({ f, kind, name }) => ({ f, kind, name }));
}
/** the features counted by kind: ['SHELTERS 76 (4 DESTR)', ...] in the order of KINDS */
export function partGroups(feats) {
  const n = new Map();
  for (const f of feats) {
    const k = partKind(f.name);
    if (!k) continue;
    const q = n.get(k) || [0, 0];
    q[0]++;
    if (f.st == 2) q[1]++;
    n.set(k, q);
  }
  return KINDS.filter(z => n.has(z[0])).map(z => {
    const [a, d] = n.get(z[0]);
    return z[1] + ' ' + a + (d ? ' (' + d + ' DESTR)' : '');
  });
}
