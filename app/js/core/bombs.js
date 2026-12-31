// @ts-check
// The bombs of the A-G pages (Pop-up, HADB, TOSS): the kind of each bomb of the WCD (bmsdata.js parseBombTable), the fall of each kind and the limits of the
// guided ones. Pure functions, no DOM.
// Kinds: 'ff' free fall (general purpose, laser guided: they fall and can be lofted), 'cbu' cluster and dispenser bombs (a burst height: Bombdata),
// 'wcmd' the CBU-103 / 104 / 105 with the wind corrected kit (they glide: a smooth law measured by the user), 'jdam' GPS / INS guided bombs (they glide), 'iam' the glide weapons JSOW (AGM-154) and SDB (GBU-39, GBU-53): not ballistic, not for a loft, 'other'
// (napalm, practice and the rest: not calculated).
// Sources: the Mach 0.5-1.5 blanking of the WCMD and the JDAM and the +-45 deg bearing of the WCMD are the same paragraph of the TO; the glide limits are TO 1F-16CMAM-34-1-1 BMS 4.2.9.8.2 and Training Manual 15.1 (the blanking of the JIZ of the JSOW and of the DLZ of the JDAM).
// The glide itself is ESTIMATED (no file of BMS has it): see GLIDE.
import { bombFall, BOMB_DRAG, FT_KT, FT_NM } from './popup.js';
import { bombClass } from './lethal.js';

export const IAM_RE = /AGM-?154|JSOW|GBU-?(39|53)(?!\d)|SDB/i,
  JDAM_RE = /JDAM|GCS-?1\b|GBU-?(31|32|36|37|38|49|54|62)(?!\d)/i,
  WCMD_RE = /CBU-?(103|104|105)(?!\d)/i,
  CBU_RE = /CBU|ROCKEYE|MK-?20\b|RBK|SUU|DISPENSER/i,
  // beta.61, from the WCD (Drag, Guidance, Range): BGL-250 / 400 / 1000 laser guided (Guidance 8), BLG-66 cluster, SBU-38 / 64 and Al Tariq (Guidance 0 or 4, Range 0-1) fall free like a Mk-82 / 83 / 84, with no glide data
  // of their own (Estimated); OFAB, ODAB and the practice bombs BDU-59 / 60 are free fall bombs too (the fire bombs Mk-77 and BLU-1 / 10 / 27 / 32 stay out, as before); GCS-1 Mk-82 / JM117 are GPS guided with a 1 NM range like a JDAM (Guidance 2). The anti-runway bombs (BAP-100, BetAB) have a rocket or a parachute: not covered. PGM-1 has a 30 NM glide and no data: not covered.
  FF_RE =
    /^(MK-?8[1-4]|GBU-?(10|12|16|22|24|27|28|43)(?!\d)|M-?117|BLU-?109|BDU-?33|FAB|ZAB|KAB|BL[ -]?755|DURANDAL|BLU-?107|BGL-?\d|BLG-?66|SBU-?\d|AL TARIQ|OFAB|ODAB|BDU-?(59|60))/i;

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

// ESTIMATED glide (no file of BMS holds it). The longest range of a JSOW and an SDB comes from a table of the user's ACMI (2026-12-26, releases at the longest range
// of the HUD, ROB 4 NM, ISA, no wind): [altitude above the target ft, ground range NM]. Between two rows the range is a straight line, from 0 ft to the first row too.
// JSOW (AGM-154A, 4 releases 5-27 kft): the last row is the WCD range (25 NM) at the highest altitude of the JIZ (40 000 ft, TO 4.2.9.8.2); above it the range stays.
// SDB (GBU-39, 4 releases 4.9-20.5 kft, a 5th at 29.6 kft gave the same range): the range stops at 34.4 NM from 20.5 kft. JDAM: the Range of the WCD (2 NM) is not a glide
// range; ld is a guess (JDAM_LD) until it is read on the upper range tick of the HUD in the game.
// Time: a table [range NM, time s] of the same releases, a straight line between rows and from the origin; past the last row `tail` s per NM (the JSOW to the 25 NM of the WCD).
// It is at least the time of the path at the speed of the release.
// The speed of the release is not in the range: the releases were at 0.66-0.95 Mach and the table does not show it.
export const JIZ_MAX_ALT = 40000,
  JDAM_LD = 2.5,
  JSOW_RANGE_NM = 25;
export const GLIDE = {
  jsow: {
    rows: [
      [4963, 7.22],
      [14925, 18.77],
      [19810, 19.64],
      [27446, 22.13],
    ],
    time: [
      [7.22, 49.5],
      [18.77, 171],
      [19.64, 193.2],
      [22.13, 212.1],
    ],
    tail: 11,
  },
  sdb: {
    rows: [
      [4890, 10.77],
      [10024, 19.52],
      [14976, 29.51],
      [20548, 34.42],
    ],
    time: [
      [10.77, 104.5],
      [19.52, 231.5],
      [29.51, 375.6],
      [34.42, 451.4],
    ],
    tail: 14.7,
  },
};
const glideKind = b => (/GBU-?(39|53)|SDB/i.test(String((b && b.name) || '')) ? 'sdb' : 'jsow');
// the longest ground range (ft) of a glide from alt ft above the target; 0 when the bomb does not glide
export function glideRange(b, alt) {
  const n = String((b && b.name) || '');
  if (!(alt > 0)) return 0;
  const k = bombKind(n);
  if (k == 'jdam') return alt * JDAM_LD;
  if (k != 'iam') return 0;
  const g = GLIDE[glideKind(b)],
    rows = g.rows.map(r => [r[0], r[1] * FT_NM]);
  if (glideKind(b) == 'jsow') rows.push([JIZ_MAX_ALT, (b.range > 0 ? b.range : JSOW_RANGE_NM) * FT_NM]);
  const last = rows.at(-1);
  if (alt >= last[0]) return last[1];
  let lo = [0, 0];
  for (const r of rows) {
    if (alt <= r[0]) return lo[1] + ((r[1] - lo[1]) * (alt - lo[0])) / (r[0] - lo[0]);
    lo = r;
  }
  return last[1];
}
// the ratio range / altitude of a glide from alt ft (10 000 ft when alt is not given)
export const glideRatio = (b, alt = 10000) => (alt > 0 ? glideRange(b, alt) / alt : 0);

// ESTIMATED glide of the CBU-103 / 104 / 105 (WCMD kit): two smooth power laws fitted to the releases of the user (2026-12-24: seven level releases of a CBU-105,
// 3 500-30 000 ft above the target, 325-560 kt TAS, in the game, the distance read on the HUD or from the TGP). Not a table: any altitude and speed gives an answer.
// range (NM) = e^RNG[0] x alt^RNG[1] x tas^RNG[2], time (s) = e^TIM[0] x alt^TIM[1] x tas^TIM[2] (alt ft above the target, tas kt). The largest error against the
// seven releases: 20 % on the range of the HUD releases (whole NM in PRE), 2-4 % on the three ACMI ones (2026-12-27), 4 % on the time. The wind is not in it (the kit corrects it). Level release only.
export const WCMD = {
  rng: [-13.153, 0.675, 1.349], // refit 2026-12-27 on the 7 releases of the HUD (whole nm) and the 3 max-range releases of the ACMI (weight 4): ACMI -2 / -4 / -4 %
  tim: [-3.478, 0.652, 0.181],
  altMin: 3500,
  altMax: 35000,
  tasMin: 325,
  tasMax: 560,
  errRange: 20,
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
// the time (s) of a glide of nm NM, from the table of the releases
function glideTime(b, nm) {
  const g = GLIDE[glideKind(b)];
  let lo = [0, 0];
  for (const r of g.time) {
    if (nm <= r[0]) return lo[1] + ((r[1] - lo[1]) * (nm - lo[0])) / (r[0] - lo[0]);
    lo = r;
  }
  return lo[1] + g.tail * (nm - lo[0]);
}
export function glideFall(b, alt, speedKt) {
  const range = glideRange(b, alt);
  if (!(range > 0) || !(alt > 0) || !(speedKt > 0)) return null;
  const path = Math.hypot(alt, range),
    time = Math.max(path / (speedKt * FT_KT), bombKind(b.name) == 'iam' ? glideTime(b, range / FT_NM) : 0),
    track = [];
  for (let i = 0; i <= 20; i++) track.push({ t: (time * i) / 20, x: (range * i) / 20, alt: alt * (1 - i / 20) });
  return { range, time, angle: (Math.atan2(alt, range) * 180) / Math.PI, track, est: true };
}

// ESTIMATED loft of the JDAM. No file of BMS holds it (the flight model is in the program). Source: the five GBU-31 lofts of the user's ACMI (2026-12-26): the bomb
// climbs 49-58 s to 22-27 kft MSL and lands 106-124 s after the release, 6.1-7.4 nm away. A bomb that falls free climbs to 13-17 kft and lands in 47-73 s, so the
// JDAM has lift. The kit is a point mass with the drag law of the pages (popup.js) and a lift at right angles to the speed. Fit on the three releases with a
// bank under 7 deg (4f6, 508, 4fd): drag x0.025, lift 0.73 g in the climb, 0.54 g in the descent. Apex +-3%, range +-2%, time 12-18% short. The two releases with a
// bank of 50 deg are not in the fit: the bomb turns. It is calibrated for lofts of 28-42 deg from 8 000-13 500 ft; a level pass and a dive are Estimated.
// gain = 'lift' marks the kit of the JDAM for the functions below (the CBU-103 / 104 / 105 give a number: they use `stretch`).
// lam = 0 is the free fall of the pages, lam = 1 the full kit: drag, up and down change in a straight line with lam. The slider (pos 0 .. 100) is lam.
// These numbers are the only estimates: change them here, not on the pages.
// Level and dive: the free fall stretched, `flat` = the longest k (>= 1.56: the GBU-38 of the user's ACMI reached 6.33 nm, 1.56 times the free fall, inside the envelope; Estimated), and `time` = the time of the fall over the free fall: 1.46-1.59 for ten level GBU-38 / GBU-31 releases at 14-21 kft whatever the range (0.75-1.56 times the free fall; user ACMI 2026-12-26), so the time is the same over the whole zone.
// The two numbers that every kit with a zone shares (JDAM, CBU-103 / 104 / 105), one place to update them with a new ACMI: the time of the fall over the free fall
// (GBU-38 / GBU-31: 1.46-1.59 for 11 level releases; CBU-103: 1.43-1.53 for 8; the user's ACMI of 2026-12-26) and the shortest longest-release k (1.56 for the JDAM, 1.52 for
// the CBU-103: a lower limit, not a maximum). The time does not depend on the range.
export const KIT_TIME = 1.6,
  KIT_FLAT = 1.6;
export const JDAM_KIT = { gain: 'lift', drag: 2.38, up: 0.63, down: 0.66, flat: KIT_FLAT, time: KIT_TIME };
// The lift kit of the loft of every bomb with a kit (JDAM, CBU-103 / 104 / 105): one for all (beta.57). The lift is a force at right angles to the speed: 0.63 g in the climb, 0.66 g in the descent.
// The drag of the kit is 2.38 times the free fall drag of the pages (popup.js BOMB_DRAG, horizontal only). Fit on ten lofts of the ACMI (2 GBU-31, 3 GBU-38, 5 CBU-105; 2026-12-26 / 27):
// range -10 .. +20 %, apex -11 .. +4 %, time -19 .. +9 %. A fit with a drag that grows with Drag / Weight of the WCD (beta.55 / 56) is no better on the new free fall (error sum 0.162 against 0.174), so the kit has no Drag / Weight.
export const LIFT = { up: JDAM_KIT.up, down: JDAM_KIT.down, drag: JDAM_KIT.drag };
export const liftKitOf = () => JDAM_KIT;
// Level and dive: the longest release over the free fall of the pages (vertical in vacuum, drag on the horizontal speed only) grows with the altitude above the target and with the speed. Seven releases at the longest range
// (GBU-38 x5, GBU-31 x2; 4.7-35 kft AGL, 350-546 KTAS): gain = 1.335 + 0.00269 per kft + 0.00131 per kt over 450 KTAS; +-0.046. A GBU-31 and a GBU-38 have the same gain (1.550 and 1.551 at 34-35 kft and 543-546 KTAS),
// so Drag / Weight does not count. The CBU keeps its own law (WCMD).
export const LEVEL_GAIN = {
  base: 1.335,
  perKft: 0.00269,
  perKt: 0.00131,
  vRef: 450,
  min: 1.2,
  max: 1.95,
};
export const levelGain = (alt, speedKt = LEVEL_GAIN.vRef) =>
  Math.max(
    LEVEL_GAIN.min,
    Math.min(
      LEVEL_GAIN.max,
      LEVEL_GAIN.base + (LEVEL_GAIN.perKft * alt) / 1000 + LEVEL_GAIN.perKt * (speedKt - LEVEL_GAIN.vRef)
    )
  );
// The time of a level release or a dive over the free fall (vacuum in the vertical): KIT_TIME up to 14 kft, then 0.02 more per kft (ten level releases at 4.7-35 kft: 1.59 .. 2.05, error under 6 %).
export const kitTime = alt => KIT_TIME + 0.02 * Math.max(0, (alt - 14000) / 1000);
// The time of a release over the free fall, level or in a dive. The kit time was measured on level releases only. In a dive the bomb keeps the free fall time (11.5 s against 7.2 s at 4 000 ft, 30 deg, 520 KTAS: the bomb would be slower than the aircraft)
// (user, 2026-12-27; no ACMI of a dive). The MRA of the page does not use this time: it is the fragments, the recovery and the arming delay, and a guided bomb has no arming delay in the DTC. A shallow dive goes from the level time (0 deg) to the free fall (DIVE_FREE deg, Estimated) without a jump.
export const DIVE_FREE = 10;
export const diveTime = (alt, diveDeg) => 1 + (kitTime(alt) - 1) * Math.max(0, 1 - Math.max(0, diveDeg) / DIVE_FREE);
const isLift = g => g === JDAM_KIT.gain || (g && typeof g === 'object' && g.up > 0);
// The stretch of the CBU-105 kit (the seven releases of the user, 2026-12-24): x(s) = x_ff(s) x (1 + (k - 1) s^power), time x k^timeExp, the heights of the free fall.
const STRETCH = { power: 2 };

// a JDAM with the kit lam (0 .. 1), a point mass: {range, time, track}. Same arguments as bombFall (a loft: diveDeg negative).
export function liftFall(alt, speedKt, diveDeg, model, lam, kit = JDAM_KIT) {
  const dt = 0.05,
    g = 32.177,
    c = (model === 'high_drag' ? 1 / 0.165 : 1) * BOMB_DRAG * (1 + lam * (kit.drag - 1)),
    a = (diveDeg * Math.PI) / 180;
  let vx = Math.cos(a) * speedKt * FT_KT,
    vz = -Math.sin(a) * speedKt * FT_KT,
    x = 0,
    h = alt,
    t = 0;
  const track = [{ t: 0, x: 0, alt }];
  for (let n = 0; n < 20000; n++) {
    const sp = Math.hypot(vx, vz) || 1,
      k = c * Math.exp(-Math.max(0, h) / 26000) * Math.abs(vx),
      l = lam * (vz > 0 ? kit.up : kit.down) * g,
      ax = -k * vx - (l * vz) / sp,
      az = -g + (l * vx) / sp,
      nx = x + vx * dt + 0.5 * ax * dt * dt,
      nz = h + vz * dt + 0.5 * az * dt * dt;
    vx += ax * dt;
    vz += az * dt;
    if (vx < 0) vx = 0; // a guided bomb does not go back
    if (nz <= 0 && vz < 0) {
      const f = h / (h - nz || 1),
        end = { t: t + f * dt, x: x + (nx - x) * f, alt: 0 };
      track.push(end);
      return { range: end.x, time: end.t, track };
    }
    x = Math.max(x, nx);
    h = nz;
    t += dt;
    if (n % 4 == 3) track.push({ t, x, alt: h });
  }
  return null;
}

// the kit lam where the range stops growing (a loft: it peaks near 0.9, a stronger kit climbs more and lands shorter): 0 .. 1
function liftTop(alt, speedKt, diveDeg, model, kit) {
  let best = 0,
    top = 1;
  for (let i = 0; i <= 10; i++) {
    const f = liftFall(alt, speedKt, diveDeg, model, i / 10, kit);
    if (f && f.range > best + 1e-6) {
      best = f.range;
      top = i / 10;
    }
  }
  return top;
}

// the free fall `ff` (bombFall, with a track) with its path stretched by k: {track, time}
function stretch(ff, k, tf) {
  const tk = tf,
    T = ff.time;
  return {
    time: T * tk,
    track: ff.track.map(q => {
      const u = q.t / T;
      return { t: u * T * tk, x: q.x * (1 + (k - 1) * Math.pow(u, STRETCH.power)), alt: q.alt };
    }),
  };
}
const goesBack = tr => tr.some((q, i) => i && q.x < tr[i - 1].x - 1e-6);

// the zone of a release: the free fall and the shortest and longest range (ft). Same arguments as bombFall (the loft: diveDeg negative, physical).
export function jdamZone(alt, speedKt, diveDeg, model, gain = JDAM_KIT.gain) {
  const tf = diveDeg < 0 ? KIT_TIME : diveTime(alt, diveDeg); // every kit: the same time over the whole zone (level: kitTime; a dive: the free fall; a loft is the path of the kit)
  // gain: 'lift' (the JDAM) or the longest k of a stretch kit
  const ff = bombFall(alt, speedKt, diveDeg, model, true);
  if (!ff || !(ff.range > 0)) return null;
  const lk = isLift(gain) ? (gain === JDAM_KIT.gain ? JDAM_KIT : gain) : null,
    kit = lk && diveDeg < 0 ? liftFall(alt, speedKt, diveDeg, model, 1, lk) : null; // only a loft has the kit of the ACMI
  if (lk && diveDeg < 0 && !kit) return null;
  if (kit) gain = Math.max(1, kit.range / ff.range);
  else if (isLift(gain)) gain = levelGain(alt, speedKt);
  let lo = 0.1,
    hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (goesBack(stretch(ff, m).track)) lo = m;
    else hi = m;
  }
  const top = kit ? liftTop(alt, speedKt, diveDeg, model, lk) : 0;
  if (kit) {
    // the longest range of the loft is the kit near its peak, not the full kit (1.5.0-beta.82: the slider is the kit, see jdamFall)
    const pk = liftFall(alt, speedKt, diveDeg, model, top, lk);
    if (pk && pk.range > kit.range) gain = Math.max(1, pk.range / ff.range);
  }
  return {
    ff,
    kMin: hi,
    kMax: gain,
    rFF: ff.range,
    rMin: hi * ff.range,
    rMax: gain * ff.range,
    tf,
    lift: kit ? { alt, speedKt, diveDeg, model, kit: lk, top } : null,
  };
}

// the path of a JDAM released with the length k of the zone (k = range over the free fall range), from its zone z; lam (a loft): the kit itself, 0 .. 1
function pathAt(z, k, lam = null) {
  let st;
  if (z.lift && lam != null) {
    const L = z.lift;
    st = liftFall(L.alt, L.speedKt, L.diveDeg, L.model, lam, L.kit) || stretch(z.ff, 1, z.tf);
  } else if (z.lift && k > 1) {
    // the lam of the kit that goes k times the free fall (the range grows with lam up to L.top; the longest release is the full kit, lam 1)
    const L = z.lift;
    let lo = 0,
      hi = k >= z.kMax - 1e-9 ? 1 : L.top;
    if (hi == 1 && k >= z.kMax - 1e-9) lo = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2,
        f = liftFall(L.alt, L.speedKt, L.diveDeg, L.model, m, L.kit);
      if (f && f.range < k * z.rFF) lo = m;
      else hi = m;
    }
    st = liftFall(L.alt, L.speedKt, L.diveDeg, L.model, hi, L.kit) || stretch(z.ff, 1, z.tf);
  } else st = stretch(z.ff, k, z.tf);
  if (z.tf && st.time < z.tf * z.ff.time) {
    // the fall of a JDAM lasts about the same over the whole zone (see JDAM_KIT.time): a short kit path is slowed down to it
    const f = (z.tf * z.ff.time) / st.time;
    st = { time: st.time * f, track: st.track.map(q => ({ ...q, t: q.t * f })) };
  }
  const n = st.track.length,
    a = st.track[Math.max(0, n - 2)],
    b = st.track[n - 1],
    dx = b.x - a.x,
    dz = a.alt - b.alt,
    dt = b.t - a.t;
  return {
    range: b.x,
    time: st.time,
    angle: (Math.atan2(dz, dx) * 180) / Math.PI,
    impactFps: dt > 0 ? Math.hypot(dx, dz) / dt : 0,
    track: st.track,
    est: true,
    zone: { rMin: z.rMin, rFF: z.rFF, rMax: z.rMax, pos: 0 },
  };
}

// The fall of a JDAM released in a loft or a level pass: pos = the place in the zone, -100 the shortest release, 0 the free fall, +100 the longest.
// {range ft, time s, angle deg (the impact), impactFps, track [{t, x, alt}], est: true, zone: {rMin, rFF, rMax, pos}}
export function jdamFall(alt, speedKt, diveDeg, model, pos = 0, gain = JDAM_KIT.gain) {
  const z = jdamZone(alt, speedKt, diveDeg, model, gain);
  if (!z) return null;
  const p = Math.max(-100, Math.min(100, +pos || 0)) / 100,
    // a loft above 0: the slider is the kit (0 the free fall, +100 the full kit of the ACMI). 1.5.0-beta.82 (user): before, it was the range, and two kits
    // give the same range near the end (the range peaks near 0.8-0.9 of the kit): from +99 to +100 the time jumped about 20 % and the apex about 2 000 ft.
    // Now time, apex and impact angle grow smoothly; the range peaks a little before +100 (about 3 % more).
    f = z.lift && p > 0 ? pathAt(z, 0, p) : pathAt(z, p >= 0 ? 1 + p * (z.kMax - 1) : 1 + p * (1 - z.kMin));
  f.zone.pos = p * 100;
  return f;
}

// The fall of a JDAM in a dive (Pop-up, HADB; diveDeg positive). The nose is on the target and the bomb is released on the dive line (AOD 0) while the line
// is inside the zone; a longer line releases at the longest range (the AOD is the rest, as the beta.34 did with the glide); a shorter line is too close: released
// on the line anyway, `tooClose` set (the shortest range is in `zone`). User, 2026-12-26 (the same zone as the loft).
export function jdamDive(alt, speedKt, diveDeg, model, gain = JDAM_KIT.gain, relMax = 0) {
  const z = jdamZone(alt, speedKt, diveDeg, model, gain);
  if (!z || !(diveDeg > 0)) return null;
  const line = alt / Math.tan((diveDeg * Math.PI) / 180);
  if (line >= z.rMin) {
    // relMax: a nearer release, with range left for the turn of an azimuth (1.5.0-beta.103)
    const f = pathAt(z, Math.min(line, z.rMax, relMax > 0 ? Math.max(z.rMin, relMax) : Infinity) / z.rFF);
    f.line = line;
    return f;
  }
  const f = pathAt(z, z.kMin),
    q = line / f.range;
  f.track = f.track.map(p => ({ ...p, x: p.x * q }));
  return { ...f, range: line, line, tooClose: true };
}

// The kit of a bomb with a zone: the longest release over the free fall (0 = no kit). JDAM: JDAM_KIT.gain. CBU-103 / 104 / 105: what the law measured on level (the law alone)
// releases (wcmdFall) gives over the free fall of the same release, 1 at least and 2.5 at most (outside the measured altitudes and speeds the law is an
// extrapolation: wcmdOutside says it). A dive uses the gain of the level release at its altitude and speed, a loft the one at its apex (user, 2026-12-26).
export function kitGain(b, alt, speedKt, diveDeg, model) {
  const k = bombKind(b && b.name);
  if (k == 'jdam') return liftKitOf(b); // the kit of the loft from the WCD; a level release or a dive uses levelGain
  if (k != 'wcmd') return 0;
  if (diveDeg < 0) return liftKitOf(b); // a loft: the same pattern as the JDAM
  const h = alt;
  const w = wcmdFall(h, speedKt),
    ff = bombFall(h, speedKt, 0, model, true);
  return w && ff && ff.range > 0 ? Math.max(1, Math.min(2.5, w.range / ff.range)) : KIT_FLAT; // the law: the manual releases of the user were at the longest range (2026-12-26)
}
export const kitZone = (b, alt, speedKt, diveDeg, model) =>
  jdamZone(alt, speedKt, diveDeg, model, kitGain(b, alt, speedKt, diveDeg, model) || JDAM_KIT.gain);

// The fall of a bomb of the table: the glide for a JSOW and SDB, the zone for a JDAM (pos = the place in the zone), else the drag model of the pages (popup.js bombFall)
export function fallOf(b, alt, speedKt, diveDeg, model, physical, pos) {
  const k = bombKind(b && b.name);
  if (k == 'jdam' || k == 'wcmd')
    return jdamFall(alt, speedKt, diveDeg, model, pos, kitGain(b, alt, speedKt, diveDeg, model));
  if (k == 'iam') return glideFall(b, alt, speedKt);
  return bombFall(alt, speedKt, diveDeg, model, physical);
}

// The limits of the guided bombs. s = {mach, alt (ft MSL), agl (ft above the target), tas (kt), pitch (deg, + climb), bank (deg), bearing (deg off the nose to the target), impactDeg, impactFps, dive (a dive release: no speed limit)}.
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
  } else if (kind == 'jdam') {
    if (s.mach < 0.5 || s.mach > 1.5) r.push('speed outside Mach 0.5-1.5');
    if (a(s.bearing) > 60) r.push('target more than 60 deg off the nose');
    if (a(s.pitch) > 60) r.push('pitch above 60 deg');
    if (s.impactDeg < 20) r.push('impact angle under 20 deg');
    if (s.impactFps > 1200 && !s.dive) r.push('impact speed above 1 200 ft/s'); // not in a dive: a free fall bomb is above it in an ordinary dive and BMS does not blank the DLZ (user, 2026-12-27)
    if (s.tooClose) r.push('target closer than the shortest release (' + ((s.rMin || 0) / FT_NM).toFixed(1) + ' nm)');
  }
  return r;
}

// The fall of the bomb for the engines of the pages (inputs `fallFn`): the same arguments as bombFall
// `glide`: the bomb is guided to its target and `range` is the longest distance it can go (see diveFall of popup.js).
// `zoned`: a JDAM has a zone of releases and the sixth argument is the place in it (-100 .. 100, see jdamFall).
export const fallFnFor = b =>
  Object.assign(
    (alt, speedKt, diveDeg, model, physical, pos) => fallOf(b, alt, speedKt, diveDeg, model, physical, pos),
    {
      glide: ['jdam', 'iam', 'wcmd'].includes(bombKind(b && b.name)),
      zoned: ['jdam', 'wcmd'].includes(bombKind(b && b.name)),
      ...(['jdam', 'wcmd'].includes(bombKind(b && b.name))
        ? { dive: (alt, sp, dv, m, far) => jdamDive(alt, sp, dv, m, kitGain(b, alt, sp, dv, m), far) } // in a dive (Pop-up, HADB): core/bombs.js jdamDive
        : {}),
    }
  );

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
