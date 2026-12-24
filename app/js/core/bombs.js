// @ts-check
// The bombs of the A-G pages (Pop-up, HADB, TOSS): the kind of each bomb of the WCD (bmsdata.js parseBombTable), the fall of each kind and the limits of the
// guided ones. Pure functions, no DOM.
// Kinds: 'ff' free fall (general purpose, laser guided: they fall and can be lofted), 'cbu' cluster and dispenser bombs (a burst height: Bombdata),
// 'jdam' GPS / INS guided bombs (they glide), 'iam' the glide weapons JSOW (AGM-154) and SDB (GBU-39, GBU-53): not ballistic, not for a loft, 'other'
// (napalm, practice and the rest: not calculated).
// Sources: the glide limits are TO 1F-16CMAM-34-1-1 BMS 4.2.9.8.2 and Training Manual 15.1 (the blanking of the JIZ of the JSOW and of the DLZ of the JDAM).
// The glide itself is ESTIMATED (no file of BMS has it): see GLIDE.
import { bombFall, FT_KT, FT_NM } from './popup.js';

export const IAM_RE = /AGM-?154|JSOW|GBU-?(39|53)(?!\d)|SDB/i,
  JDAM_RE = /JDAM|GBU-?(31|32|36|37|38|49|54|62)(?!\d)/i,
  CBU_RE = /CBU|ROCKEYE|MK-?20\b|RBK|SUU|DISPENSER/i,
  FF_RE =
    /^(MK-?8[1-4]|GBU-?(10|12|16|22|24|27|28|43)(?!\d)|M-?117|BLU-?109|BDU-?33|FAB|ZAB|KAB|BL ?755|DURANDAL|BLU-?107)/i;

export const bombKind = name => {
  const n = String(name || '').trim();
  if (!n) return 'other';
  if (IAM_RE.test(n)) return 'iam';
  if (JDAM_RE.test(n)) return 'jdam';
  if (CBU_RE.test(n)) return 'cbu';
  if (FF_RE.test(n)) return 'ff';
  return 'other';
};

// ESTIMATED glide (no file of BMS holds it). A constant lift / drag ratio: the ground range of a glide from `alt` ft is alt x ld.
// IAM: ld = the range of the WCD (the maximum range of the weapon) over the highest altitude of the JIZ (40 000 ft, TO 4.2.9.8.2).
// JDAM: the Range of the WCD (2 NM) is not a glide range; ld is a guess (JDAM_LD) until it is read on the upper range tick of the HUD in the game.
export const JIZ_MAX_ALT = 40000,
  JDAM_LD = 2.5;
export const glideRatio = b => {
  const k = bombKind(b && b.name);
  if (k == 'jdam') return JDAM_LD;
  if (k == 'iam' && b.range > 0) return (b.range * FT_NM) / JIZ_MAX_ALT;
  return 0;
};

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
  if (k == 'jdam' || k == 'iam') return glideFall(b, alt, speedKt);
  return bombFall(alt, speedKt, diveDeg, model, physical);
}

// The limits of the guided bombs. s = {mach, alt (ft MSL), pitch (deg, + climb), bank (deg), bearing (deg off the nose to the target), impactDeg, impactFps}.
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
  } else if (kind == 'jdam') {
    if (s.mach < 0.5 || s.mach > 1.5) r.push('speed outside Mach 0.5-1.5');
    if (a(s.bearing) > 60) r.push('target more than 60 deg off the nose');
    if (a(s.pitch) > 60) r.push('pitch above 60 deg');
    if (s.impactDeg < 20) r.push('impact angle under 20 deg');
    if (s.impactFps > 1200) r.push('impact speed above 1 200 ft/s');
  }
  return r;
}
