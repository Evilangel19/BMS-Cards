// @ts-check
// DEADEYE (1.5.0-beta.94, user): eyeball / deadeye on the Level page. The lead (eyeball) releases, lases its own bombs, sets the code of the bombs of the
// element and lases them too; the element (deadeye) attacks with LASER ARM OFF. Pure functions, no DOM. Coordinates are BMS {n, e} feet; times are
// seconds from the release of the lead; altitudes are feet above the target of the lead.
//
// Sources:
// - BMS Training Manual 11.3 (Buddy Lasing): spread formation; the wingman turns LASER ARM OFF and arcs with the target at 9 o'clock; the lead releases,
//   turns left 90° and lases its bombs; after its impact it sets the code of the wingman ("code set 1512 - captured"); the wingman calls "10 seconds"
//   before its release, the lead "laser on"; "bombs away", then "15 seconds" (pre-briefed) before the impact; the lead lases by hand to the impact.
// - TO 1F-16CMAM-34-1-1 BMS 2.6.1.4.5: the automatic laser stops 2 s after the expected impact (LASER 1 off).
// - The orbit after the turn (user, 2026-12-30): with the turn alone the TGP loses the target about 60 s after the release (mask of the F-16, the Level page),
//   too soon for the second bomb; the lead orbits the target with the target on the right (the side of the pod) to the second impact.
// - Spacing 70 s (10-120; 60 s in the preview, raised for the call order), Capture time 20 s (5-40), Orbit range 6 NM (3-15, as the LASE orbit): ESTIMATED, approved by the user 2026-12-30. The manual
//   gives no capture time and no orbit.
import { FT_NM, FT_KT, norm } from './popup.js';
import { levelPath, ownLaser, LEVEL_STRAIGHT } from './level.js';

const D = Math.PI / 180,
  G0 = 32.174;

export const DEAD_DEFAULTS = { spacing: 70, capture: 20, orbit: 6 }; // 70 s: the capture (37 + 20 s at 20 000 ft) before the "10 seconds" call
export const DEAD_LIMITS = { spacing: [10, 120, 1], capture: [5, 40, 1], orbit: [3, 15, 0.5] };
export const DEAD_CALL = 10; // s: the "10 seconds" call of the element before its release (Training Manual 11.3)
export const DEAD_CUE = 15; // s before the impact: the least time call of the element (Training Manual 11.3)
export const DEAD_HOLD = 2; // s: the laser after the expected impact (TO 2.6.1.4.5); LASER 2 by hand stops at the same time
export const DEAD_CLOSE = { nm: 0.5, ft: 500 }; // the lead and the element too near (the rule of 1.5.0-beta.90, user)

/**
 * THE TIMES: o {fall1, fall2 (s: the falls of the lead and the element), start1, start2 (s: laser start before the impact), spacing, capture}
 * -> {on1, off1, cp (the second target captured), on2, off2, free (s from LASER 1 off to LASER 2 on), min (the least Spacing), short}
 */
export function deadTimes(o) {
  const on1 = Math.max(0, o.fall1 - (+o.start1 || 0)),
    off1 = o.fall1 + DEAD_HOLD,
    cp = off1 + o.capture,
    l2 = Math.max(0, o.fall2 - (+o.start2 || 0)),
    on2 = o.spacing + l2,
    off2 = o.spacing + o.fall2 + DEAD_HOLD,
    // "captured" is the cue of the element to turn in; its "10 seconds" call comes after it (Training Manual 11.3), and LASER 2 after the capture
    min = Math.ceil(Math.max(cp + DEAD_CALL, cp - l2));
  return { on1, off1, cp, on2, off2, free: on2 - off1, min, short: o.spacing < min - 1e-6 };
}

/**
 * THE PATH OF THE EYEBALL: release {n, e}, attack (° true), v (the v of computeLevel: releaseSpeed, releaseAltitude, turnG), T {n, e} (the target of the
 * lead), orbit (NM slant to the target, at the release altitude)
 * -> {path(t) {n, e, hdg, bank}, ok (the orbit is longer than the altitude), r (ft: the radius on the ground), bank (°), g, join (s: the end of the turn),
 * t0, tj (s: the turn onto the orbit starts, ends), sweep (°: its angle)}. The turn is 90° to the left (Training Manual 11.3), then straight, then to the right
 * at Turn G onto the circle, then the circle to the right (the target on the right wing).
 */
export function eyeballPath(release, attack, v, T, orbit) {
  const vf = v.releaseSpeed * FT_KT,
    g = Math.max(1.05, v.turnG),
    Rt = (vf * vf) / (G0 * Math.sqrt(g * g - 1)),
    tt = ((Math.PI / 2) * Rt) / vf,
    join = LEVEL_STRAIGHT + tt,
    turn = levelPath(release, attack, { ...v, egressSide: 'left', egressAngle: 90 }),
    E = turn(join),
    h = norm(attack - 90),
    u = { n: Math.cos(h * D), e: Math.sin(h * D) },
    sl = orbit * FT_NM,
    ok = sl > v.releaseAltitude * 1.02,
    r0 = ok ? Math.sqrt(sl * sl - v.releaseAltitude * v.releaseAltitude) : 0.2 * FT_NM;
  // straight on from the end of the turn, then a turn to the right at Turn G that ends on the circle with its heading (1.5.0-beta.96: before, a corner).
  // The centre of that turn is Rt to the right of the straight leg; the turn touches the circle from inside when its centre is r0 - Rt from the target
  const rt = { n: -u.e, e: u.n },
    in0 = r0 - Rt,
    cx = E.n + Rt * rt.n - T.n,
    cy = E.e + Rt * rt.e - T.e,
    b = cx * u.n + cy * u.e,
    q = b * b - (cx * cx + cy * cy - in0 * in0),
    // the turn that starts s ft along the leg: its centre (from the target), the radius of the orbit it ends on, the place on it (rad) and the angle turned
    turnAt = s => {
      const cn = cx + s * u.n,
        ce = cy + s * u.e,
        a = Math.hypot(cn, ce) < 1 ? (h - 90) * D : Math.atan2(ce, cn),
        w = (((a / D + 90 - h) % 360) + 720) % 360;
      return { s, cn, ce, a, sweep: (w > 359.5 ? 0 : w) * D, r: Math.hypot(cn, ce) + Rt };
    };
  // the places ahead where the turn can start (the one that is the first on the orbit); none: the nearest place, and the circle that the turn meets
  const fit =
      in0 > 0 && q >= 0
        ? [-b - Math.sqrt(q), -b + Math.sqrt(q)]
            .filter(s => s >= 0)
            .map(turnAt)
            .sort((x, y) => x.s + x.sweep * Rt - (y.s + y.sweep * Rt))
        : [],
    K = fit[0] || turnAt(Math.max(0, -b)),
    r = K.r,
    t0 = join + K.s / vf,
    tj = t0 + (K.sweep * Rt) / vf,
    turnBank = Math.acos(1 / g) / D,
    w = vf / r, // rad/s, clockwise (the bearing grows)
    tb = Math.atan2((vf * vf) / r, G0),
    bank = tb / D;
  const path = t => {
    if (t <= join) return turn(t);
    if (t <= t0) {
      const d = (t - join) * vf;
      return { n: E.n + u.n * d, e: E.e + u.e * d, hdg: h, bank: 0 };
    }
    if (t < tj) {
      const a = (h - 90) * D + ((t - t0) * vf) / Rt; // the bearing of the aircraft from the centre of the turn
      return {
        n: T.n + K.cn + Math.cos(a) * Rt,
        e: T.e + K.ce + Math.sin(a) * Rt,
        hdg: norm(a / D + 90),
        bank: turnBank,
      };
    }
    const a = K.a + (t - tj) * w;
    return { n: T.n + Math.cos(a) * r, e: T.e + Math.sin(a) * r, hdg: norm(a / D + 90), bank };
  };
  return { path, ok, r, bank, g: 1 / Math.cos(tb), join, t0, tj, sweep: K.sweep / D };
}

/**
 * THE CAPTURE of the second target: from LASER 1 off to "captured" the TGP must see it, on the leg, the turn and the orbit (1.5.0-beta.96). o {path, T, alt
 * (ft over the target of the element), t (deadTimes), mask | null} -> [from, to] (s: the target hidden by the aircraft) or null
 */
export function captureMask(o) {
  return ownLaser({ path: o.path, T: o.T, alt: o.alt, on: o.t.off1, off: o.t.cp, mask: o.mask, pod: null, elev: null })
    .masked;
}

/**
 * THE LEAD AND THE ELEMENT TOO NEAR: lead(t), elem(t) {n, e} | null, t0, t1 (s), dAlt (ft between the two release altitudes)
 * -> {nm, t} the least distance and its time, or null (another altitude block, or no time in common)
 */
export function deadClose(lead, elem, t0, t1, dAlt) {
  if (Math.abs(dAlt) >= DEAD_CLOSE.ft) return null;
  let best = null;
  for (let t = t0; t <= t1 + 1e-6; t += 0.5) {
    const a = lead(t),
      b = elem(t);
    if (!a || !b) continue;
    const d = Math.hypot(a.n - b.n, a.e - b.e) / FT_NM;
    if (!best || d < best.nm) best = { nm: d, t };
  }
  return best;
}

/** the place of an aircraft of a level attack t s after its release (negative: on its line-up, back from the release; null before the VRP) */
export function levelTrack(release, attack, v, lineUp) {
  const vf = v.releaseSpeed * FT_KT,
    path = levelPath(release, attack, v),
    a = attack * D;
  return t => {
    if (t >= 0) return path(t);
    const d = -t * vf;
    if (d > lineUp + 0.5 * FT_NM) return null;
    return { n: release.n - Math.cos(a) * d, e: release.e - Math.sin(a) * d, hdg: attack, bank: 0 };
  };
}

/** the calls of the two cards (Training Manual 11.3), sorted by time: [t (s from the release of the lead), text]. The time call of the element ("15
 * seconds, but it could be longer") is the cue of LASER 2: start2 (the laser start of its bombs) when it is longer; no call when the fall is not longer */
export function deadCalls(t, code2, spacing, fall2, start2 = 0) {
  const cue = Math.max(DEAD_CUE, Math.round(+start2 || 0));
  return [
    [t.cp, `#1 "CODE SET ${code2}, CAPTURED"`],
    [spacing - DEAD_CALL, '#3 "10 SECONDS"'],
    [spacing - 9, '#1 "LASER ON"'],
    [spacing, '#3 "BOMBS AWAY"'],
    ...(fall2 > cue ? [[spacing + fall2 - cue, `#3 "${cue} SECONDS"`]] : []),
  ].sort((a, b) => a[0] - b[0]);
}
/** the calls on two lines of the Smart card: before "BOMBS AWAY", and from it on. "LASER ON" is the answer to the call before it: no time; the code is in
 * the box at the top. clock(t): the time as text */
export function deadCallLines(calls, clock) {
  const k = calls.findIndex(c => /BOMBS AWAY/.test(c[1])),
    one = ([t, x]) => x.replace(/CODE SET \d+, /, '') + (/LASER ON/.test(x) ? '' : ' ' + clock(t));
  return [calls.slice(0, k), calls.slice(k)].map(L => L.map(one).join(' · '));
}
