// @ts-check
// LEVEL: the level attack of the A-G page (1.5.0-beta.91, user): a straight line-up at the release altitude, a level release, a turn away. The fourth
// page of the Attack tab, after Pop-up, HADB and TOSS. Pure functions, no DOM. Coordinates are BMS {n, e} feet; altitudes are feet above the target.
//
// Sources:
// - BMS Training Manual 11.2-11.3: a level release of laser bombs, then a turn of 90° to the left, so that the target stays on the right, on the side of
//   the pod; the laser to the impact (the defaults of the egress).
// - TO 1F-16CMAM-34-1-1 BMS 2.6.1.4.1-2.6.1.4.5: the reach and the highest altitude of the laser, the mask of the pod, the automatic laser stops 2 s
//   after the expected impact (core/buddylase.js podLimits, maskLimit).
// - The fall of the bomb: the same engine as the other pages (popup.js bombFall, or the fallFn of a guided bomb: core/bombs.js).
// - The release altitude 500-40 000 ft AGL and the speed 300-600 KTAS, from 20 000 ft and 450 KTAS (ESTIMATED, approved by the user 2026-12-30).
import { FT_NM, FT_KT, norm, project, dist, bearing, bombFall, stickImpacts, fuzeData } from './popup.js';
import { maskLimit } from './buddylase.js';

const D = Math.PI / 180,
  G0 = 32.174;
const thou = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '\u2009');

export const LEVEL_DEFAULTS = {
  ripplePulses: 1,
  stickSpacing: 0,
  stickMode: 'mid',
  releaseMode: 'single',
  rangeModel: 'low_drag',
  heading: 360,
  releaseAltitude: 20000, // ESTIMATED (user, 2026-12-30)
  releaseSpeed: 450, // ESTIMATED (user, 2026-12-30)
  lineUp: 6 * FT_NM, // ft: the straight run before the release; the VRP at its start
  oa1ToVip: 18228,
  oa2Mode: 'egress',
  egressSide: 'left', // Training Manual 11.2: the target stays on the right, the side of the pod
  egressAngle: 90,
  turnG: 3,
  egressRange: 8 * FT_NM,
  egressAltitude: 2000,
  zonePos: 0,
  fuzeMode: 'c1',
  ad1: 4,
  ad2: 6,
  burstAltitude: 500,
};
export const LEVEL_LIMITS = {
  releaseAltitude: [500, 40000, 500],
  releaseSpeed: [300, 600, 10],
  lineUp: [1 * FT_NM, 15 * FT_NM, 0.5 * FT_NM],
  egressAngle: [0, 180, 5],
  turnG: [2, 5, 1],
  egressRange: [2 * FT_NM, 15 * FT_NM, 0.5 * FT_NM],
  zonePos: [-100, 100, 1],
  stickSpacing: [0, 1000, 25],
};
export const LEVEL_STRAIGHT = 2; // s wings level after the release before the turn (ESTIMATED: the bombs leave the rails)

/**
 * The place, the heading and the bank of the aircraft t s after the release (t < 0: on the line-up). v.egressSide, egressAngle, turnG, releaseSpeed
 * @returns {(t: number) => {n: number, e: number, hdg: number, bank: number}}
 */
export function levelPath(release, attack, v) {
  const vf = v.releaseSpeed * FT_KT,
    g = Math.max(1.05, v.turnG),
    R = (vf * vf) / (G0 * Math.sqrt(g * g - 1)),
    s = v.egressSide == 'right' ? 1 : -1,
    ang = Math.max(0, v.egressAngle) * D,
    tt = (ang * R) / vf,
    bank = Math.acos(1 / g) / D,
    a0 = attack * D;
  const fw = { n: Math.cos(a0), e: Math.sin(a0) },
    rt = { n: Math.cos(a0 + Math.PI / 2), e: Math.sin(a0 + Math.PI / 2) };
  return t => {
    const t1 = Math.min(t, LEVEL_STRAIGHT);
    let x = 0,
      y = vf * t1,
      h = 0,
      b = 0;
    if (t > LEVEL_STRAIGHT) {
      const a = Math.min(ang, (vf * (t - LEVEL_STRAIGHT)) / R),
        m = Math.max(0, t - LEVEL_STRAIGHT - tt) * vf;
      y += R * Math.sin(a) + m * Math.cos(ang);
      x += s * (R * (1 - Math.cos(a)) + m * Math.sin(ang));
      h = s * a;
      b = t - LEVEL_STRAIGHT < tt ? s * bank : 0;
    }
    return {
      n: release.n + fw.n * y + rt.n * x,
      e: release.e + fw.e * y + rt.e * x,
      hdg: norm(attack + h / D),
      bank: b,
    };
  };
}

/**
 * THE LEVEL ATTACK. target {n, e} ft; ref (VIP steerpoint) unused here, as computeToss; inp: the sliders and the weapon (fallFn of a guided bomb).
 */
export function computeLevel(target, ref, inp) {
  const v = { ...LEVEL_DEFAULTS, ...inp };
  if (!(
    v.releaseAltitude > 0 &&
    v.releaseSpeed > 0 &&
    v.lineUp > 0 &&
    v.turnG > 1 &&
    v.egressAngle >= 0 &&
    v.egressAngle <= 180 &&
    v.egressRange >= 0 &&
    v.stickSpacing >= 0
  ))
    return { error: 'Level parameters are outside valid ranges.' };
  const pulses = Math.max(1, Math.round(v.ripplePulses)),
    stickLen = (pulses - 1) * v.stickSpacing;
  const fall =
    v.rangeModel === 'manual'
      ? { range: v.bombRange, time: NaN }
      : (v.fallFn || bombFall)(v.releaseAltitude, v.releaseSpeed, 0, v.rangeModel, true, v.zonePos);
  if (!fall || !(fall.range > 0)) return { error: 'Could not compute bomb range.' };
  const gsFps = v.releaseSpeed * FT_KT,
    relRange = fall.range + (v.stickMode === 'mid' ? stickLen / 2 : 0),
    attack = norm(v.heading),
    release = project(target, attack + 180, relRange),
    vrp = project(release, attack + 180, v.lineUp),
    path = levelPath(release, attack, v),
    vf = gsFps,
    g = Math.max(1.05, v.turnG),
    R = (vf * vf) / (G0 * Math.sqrt(g * g - 1)),
    tt = (v.egressAngle * D * R) / vf,
    turnEnd = LEVEL_STRAIGHT + tt,
    arcLen = vf * LEVEL_STRAIGHT + v.egressAngle * D * R,
    // OA2 along the egress: the place on the path at Egress range from the release (on the turn when the turn is longer)
    tOa2 = v.egressRange <= arcLen ? Math.min(turnEnd, v.egressRange / vf) : turnEnd + (v.egressRange - arcLen) / vf,
    egressHdg = norm(attack + (v.egressSide == 'right' ? 1 : -1) * v.egressAngle);
  const oa2 = v.oa2Mode === 'target' ? { ...target } : v.oa2Mode === 'egress' ? path(tOa2) : null;
  const egr = Array.from({ length: 31 }, (_, i) => path((Math.max(tOa2, turnEnd) * i) / 30));
  const rr = -relRange;
  return {
    target,
    release,
    vrp,
    oa: release, // OA1 on the release point, at the release altitude
    oa2: oa2 ? { n: oa2.n, e: oa2.e } : null,
    oa2Alt: v.oa2Mode === 'egress' ? v.releaseAltitude : v.oa2Mode === 'target' ? 0 : undefined,
    fuze: fuzeData(fall, v),
    impacts: stickImpacts(target, attack, v, pulses, stickLen, gsFps),
    kind: 'level',
    zone: fall.zone || null,
    impact: fall.angle === undefined ? null : { deg: fall.angle, fps: fall.impactFps },
    path,
    draw: {
      segs: [
        ['ingress', [vrp, release]],
        ['fall', [release, target]],
        ['egress', egr],
      ],
      marks: [
        [vrp, 'VRP · line-up', '#f0b040'],
        [release, 'Release', '#4aa3ff'], // OA1 is marked by the page (oa1Plan)
      ],
      arrows: [[vrp, release, 'ingress']],
      labels: [],
    },
    vert: {
      segs: [
        [
          'ingress',
          [
            [rr - v.lineUp, v.releaseAltitude],
            [rr, v.releaseAltitude],
          ],
        ],
        [
          'fall',
          fall.track
            ? fall.track.map(q => [rr + q.x, q.alt])
            : [
                [rr, v.releaseAltitude],
                [0, 0],
              ],
        ],
      ],
      marks: [[[rr, v.releaseAltitude], 'Release · ' + thou(v.releaseAltitude) + ' ft AGL', '#4aa3ff']],
    },
    v: {
      ...v,
      ripplePulses: pulses,
      bombRange: fall.range,
      timeOfFall: fall.time,
      stickLength: stickLen,
      releaseRange: relRange,
      ingressAltitude: v.releaseAltitude, // the run-in is level: the wind and the KCAS of the cards (1.5.0-beta.92)
      ingressSpeed: v.releaseSpeed,
      diveAngle: 0, // a level release: the MRA (core/lethal.js analyse) counts no dive recovery
      level: true, // the escape of the fragments check goes on level (core/lethal.js escapePath), as Strike: no pull-up (the turn away only adds distance)
      groundSpeed: gsFps / FT_KT,
      attackHeading: attack,
      ingressHeading: attack,
      approachHeading: attack,
      egressHeading: egressHdg,
      side: v.egressSide, // the side of the turn, as Pop-up and HADB name it (the cards of the page)
      turnRadius: R,
      turnTime: tt,
      turnBank: Math.acos(1 / g) / D,
      tofStick: fall.time + (gsFps > 0 ? stickLen / gsFps : 0),
      pupToTarget: dist(vrp, target),
      pupBearing: bearing(vrp, target),
      lineUpNm: v.lineUp / FT_NM,
      oa2Time: tOa2,
    },
  };
}

/**
 * THE OWN LASER of a level attack (1.5.0-beta.91, user): from LASER ON to 2 s after the impact, the aircraft on its egress turn must not hide the target
 * from the pod, and the target must be in the reach of the laser. o {path (levelPath), T {n, e}, alt (ft over the target), on, off (s from the release),
 * mask {x, y} | null, pod (core/buddylase.js podLimits), elev (ft MSL of the target) | null}
 * @returns {{masked: [number, number] | null, far: number, least: number, high: boolean}}
 */
export function ownLaser(o) {
  let m0 = null,
    m1 = null,
    far = 0,
    least = 99;
  for (let t = o.on; t <= o.off + 1e-6; t += 0.5) {
    const p = o.path(t),
      dn = o.T.n - p.n,
      de = o.T.e - p.e,
      gr = Math.hypot(dn, de),
      sl = Math.hypot(gr, o.alt),
      rel = (Math.atan2(de, dn) / D - p.hdg) * D,
      x = (Math.cos(rel) * gr) / sl,
      y = (Math.sin(rel) * gr) / sl,
      z = -o.alt / sl,
      rl = p.bank * D,
      y2 = y * Math.cos(rl) - z * Math.sin(rl),
      z2 = y * Math.sin(rl) + z * Math.cos(rl);
    far = Math.max(far, sl / FT_NM);
    if (o.mask) {
      const mg = maskLimit(o.mask, Math.atan2(y2, x) / D) - Math.asin(Math.max(-1, Math.min(1, z2))) / D;
      least = Math.min(least, mg);
      if (mg < 0) {
        if (m0 == null) m0 = t;
        m1 = t;
      }
    }
  }
  return {
    masked: m0 == null ? null : [m0, m1],
    far,
    least,
    high: !!o.pod && o.alt + Math.max(0, o.elev || 0) > o.pod.msl,
  };
}
