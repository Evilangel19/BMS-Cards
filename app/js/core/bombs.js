// @ts-check
// The bombs of the A-G pages (Pop-up, HADB, TOSS): the kind of each bomb of the WCD (bmsdata.js parseBombTable), the fall of each kind and the limits of the
// guided ones. Pure functions, no DOM.
// Kinds: 'ff' free fall (general purpose, laser guided: they fall and can be lofted), 'cbu' cluster and dispenser bombs (a burst height: Bombdata),
// 'wcmd' the CBU-103 / 104 / 105 with the wind corrected kit (they glide: a smooth law measured by the user), 'jdam' GPS / INS guided bombs (they glide), 'iam' the glide weapons JSOW (AGM-154) and SDB (GBU-39, GBU-53): not ballistic, not for a loft, 'other'
// (napalm, practice and the rest: not calculated).
// Sources: the Mach 0.5-1.5 blanking of the WCMD and the JDAM and the +-45 deg bearing of the WCMD are the same paragraph of the TO; the glide limits are TO 1F-16CMAM-34-1-1 BMS 4.2.9.8.2 and Training Manual 15.1 (the blanking of the JIZ of the JSOW and of the DLZ of the JDAM).
// The glide itself is ESTIMATED (no file of BMS has it): see GLIDE.
import { bombFall, FT_KT, FT_NM } from './popup.js';
import { bombClass } from './lethal.js';

export const IAM_RE = /AGM-?154|JSOW|GBU-?(39|53)(?!\d)|SDB/i,
  JDAM_RE = /JDAM|GBU-?(31|32|36|37|38|49|54|62)(?!\d)/i,
  WCMD_RE = /CBU-?(103|104|105)(?!\d)/i,
  CBU_RE = /CBU|ROCKEYE|MK-?20\b|RBK|SUU|DISPENSER/i,
  FF_RE =
    /^(MK-?8[1-4]|GBU-?(10|12|16|22|24|27|28|43)(?!\d)|M-?117|BLU-?109|BDU-?33|FAB|ZAB|KAB|BL ?755|DURANDAL|BLU-?107)/i;

export const bombKind = name => {
  const n = String(name || '').trim();
  if (!n) return 'other';
  if (IAM_RE.test(n)) return 'iam';
  if (JDAM_RE.test(n)) return 'jdam';
  if (WCMD_RE.test(n)) return 'wcmd';
  if (CBU_RE.test(n)) return 'cbu';
  if (FF_RE.test(n)) return 'ff';
  return 'other';
};

// ESTIMATED glide (no file of BMS holds it). A constant lift / drag ratio: the ground range of a glide from `alt` ft is alt x ld.
// JSOW: ld = the range of the WCD (the maximum range of the weapon: 25 NM in 4.38.2) over the highest altitude of the JIZ (40 000 ft, TO 4.2.9.8.2).
// SDB: ld = 8 (user, 2026-12-24: the range of the WCD, 90 NM, would give 13.7). JDAM: the Range of the WCD (2 NM) is not a glide range; ld is a guess
// (JDAM_LD) until it is read on the upper range tick of the HUD in the game.
export const JIZ_MAX_ALT = 40000,
  JDAM_LD = 2.5,
  SDB_LD = 8,
  JSOW_RANGE_NM = 25;
export const glideRatio = b => {
  const n = String((b && b.name) || ''),
    k = bombKind(n);
  if (k == 'jdam') return JDAM_LD;
  if (k == 'iam')
    return /GBU-?(39|53)|SDB/i.test(n) ? SDB_LD : ((b.range > 0 ? b.range : JSOW_RANGE_NM) * FT_NM) / JIZ_MAX_ALT;
  return 0;
};

// ESTIMATED glide of the CBU-103 / 104 / 105 (WCMD kit): two smooth power laws fitted to the releases of the user (2026-12-24: seven level releases of a CBU-105,
// 3 500-30 000 ft above the target, 325-560 kt TAS, in the game, the distance read on the HUD or from the TGP). Not a table: any altitude and speed gives an answer.
// range (NM) = e^RNG[0] x alt^RNG[1] x tas^RNG[2], time (s) = e^TIM[0] x alt^TIM[1] x tas^TIM[2] (alt ft above the target, tas kt). The largest error against the
// seven releases: 14 % on the range (the HUD gives whole NM in PRE), 4 % on the time. The wind is not in it (the kit corrects it). Level release only.
export const WCMD = {
  rng: [-12.998, 0.665, 1.33],
  tim: [-3.478, 0.652, 0.181],
  altMin: 3500,
  altMax: 30000,
  tasMin: 325,
  tasMax: 560,
  errRange: 14,
  errTime: 4,
};
export function wcmdFall(alt, speedKt) {
  if (!(alt > 0) || !(speedKt > 0)) return null;
  const f = c => Math.exp(c[0]) * Math.pow(alt, c[1]) * Math.pow(speedKt, c[2]),
    range = f(WCMD.rng) * FT_NM,
    time = f(WCMD.tim),
    track = [];
  for (let i = 0; i <= 20; i++) track.push({ t: (time * i) / 20, x: (range * i) / 20, alt: alt * (1 - i / 20) });
  return { range, time, angle: (Math.atan2(alt, range) * 180) / Math.PI, track, est: true };
}
// why a release is outside what was measured: [] when inside
export function wcmdOutside(alt, speedKt) {
  const r = [];
  if (alt < WCMD.altMin || alt > WCMD.altMax)
    r.push('altitude above the target outside ' + WCMD.altMin + '-' + WCMD.altMax + ' ft');
  if (speedKt < WCMD.tasMin || speedKt > WCMD.tasMax)
    r.push('speed outside ' + WCMD.tasMin + '-' + WCMD.tasMax + ' kt TAS');
  return r;
}

// A glide from alt ft above the target at speedKt (TAS, held): {range ft, time s, angle deg (the path under the horizon), track [{t, x, alt}], est: true}.
// Range from the point of the release, still air. null when the bomb has no glide ratio.
export function glideFall(b, alt, speedKt) {
  const ld = glideRatio(b);
  if (!(ld > 0) || !(alt > 0) || !(speedKt > 0)) return null;
  const range = alt * ld,
    path = Math.hypot(alt, range),
    time = path / (speedKt * FT_KT),
    track = [];
  for (let i = 0; i <= 20; i++) track.push({ t: (time * i) / 20, x: (range * i) / 20, alt: alt * (1 - i / 20) });
  return { range, time, angle: (Math.atan2(alt, range) * 180) / Math.PI, track, est: true };
}

// The fall of a bomb of the table: the glide for a JDAM, JSOW and SDB, else the drag model of the pages (popup.js bombFall)
export function fallOf(b, alt, speedKt, diveDeg, model, physical) {
  const k = bombKind(b && b.name);
  if (k == 'wcmd') return wcmdFall(alt, speedKt);
  if (k == 'jdam' || k == 'iam') return glideFall(b, alt, speedKt);
  return bombFall(alt, speedKt, diveDeg, model, physical);
}

// The limits of the guided bombs. s = {mach, alt (ft MSL), agl (ft above the target), tas (kt), pitch (deg, + climb), bank (deg), bearing (deg off the nose to the target), impactDeg, impactFps}.
// Returns the reasons the weapon cue is blanked (empty = the weapon reports in zone / in range). `loft` = the release is a toss.
export function guidedBlank(kind, s, loft = false) {
  const r = [],
    a = Math.abs;
  if (kind == 'iam') {
    if (s.mach < 0.6 || s.mach > 0.95) r.push('speed outside Mach 0.60-0.95');
    if (s.alt > JIZ_MAX_ALT) r.push('altitude above 40 000 ft');
    if (a(s.pitch) > 30) r.push('climb or dive angle above 30 deg');
    if (a(s.bank) > 30) r.push('bank above 30 deg');
    if (a(s.bearing) > 60) r.push('target more than 60 deg off the nose');
    if (loft) r.push('not made for a loft');
  } else if (kind == 'wcmd') {
    if (s.mach < 0.5 || s.mach > 1.5) r.push('speed outside Mach 0.5-1.5');
    r.push(...wcmdOutside(s.agl, s.tas));
    if (loft || a(s.pitch) > 5) r.push('measured in level flight only');
  } else if (kind == 'jdam') {
    if (s.mach < 0.5 || s.mach > 1.5) r.push('speed outside Mach 0.5-1.5');
    if (a(s.bearing) > 60) r.push('target more than 60 deg off the nose');
    if (a(s.pitch) > 60) r.push('pitch above 60 deg');
    if (s.impactDeg < 20) r.push('impact angle under 20 deg');
    if (s.impactFps > 1200) r.push('impact speed above 1 200 ft/s');
  }
  return r;
}

// The fall of the bomb for the engines of the pages (inputs `fallFn`): the same arguments as bombFall
// `glide`: the bomb is guided to its target and `range` is the longest distance it can go (see diveFall of popup.js).
export const fallFnFor = b =>
  Object.assign((alt, speedKt, diveDeg, model, physical) => fallOf(b, alt, speedKt, diveDeg, model, physical), {
    glide: ['jdam', 'iam', 'wcmd'].includes(bombKind(b && b.name)),
  });

// Mach from the true airspeed (kt) at an altitude (ft MSL), standard atmosphere
export function machOf(tasKt, altFt) {
  const h = Math.max(0, Math.min(altFt, 65000)),
    t = h <= 36089 ? 288.15 - 0.0019812 * h : 216.65;
  return tasKt / (38.9679 * Math.sqrt(t));
}

// The bomb of the loadout for Auto: of [{name, n}] the heaviest of the kinds the pages calculate (the class weight for the general purpose bombs, else the
// weight of the WCD table when it is read). table = [{name, lb, range}] or null. skipped = the names of the other weapons.
export function pickLoadBomb(list, table, want) {
  const T = new Map((table || []).map(b => [b.name, b]));
  let best = null,
    pick = null;
  const skipped = [];
  for (const w of list || []) {
    const kind = bombKind(w.name);
    if (kind == 'other') {
      skipped.push(w.name);
      continue;
    }
    const t = T.get(w.name),
      lb = (bombClass(w.name) || {}).lb || (t && t.lb) || 0,
      e = { name: w.name, lb, kind, n: w.n || 1, bomb: { name: w.name, lb, range: t ? t.range : 0 } };
    if (!best || lb > best.lb) best = e;
    if (want && w.name == want && !pick) pick = e;
  }
  const r = pick || best;
  return r ? { ...r, skipped } : null;
}

// the distinct bombs of the loadout (the kinds the pages calculate), the heaviest first: [{name, lb, kind, n}]
export function loadBombs(list, table) {
  const T = new Map((table || []).map(b => [b.name, b])),
    M = new Map();
  for (const w of list || []) {
    const kind = bombKind(w.name);
    if (kind == 'other') continue;
    const t = T.get(w.name),
      e = M.get(w.name) || { name: w.name, lb: (bombClass(w.name) || {}).lb || (t && t.lb) || 0, kind, n: 0 };
    e.n += w.n || 1;
    M.set(w.name, e);
  }
  return [...M.values()].sort((a, b) => b.lb - a.lb);
}
