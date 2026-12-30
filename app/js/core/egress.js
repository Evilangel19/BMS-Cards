// @ts-check
// THE EGRESS TURN of the attack pages (1.5.0-beta.98, user: "the egress of Pop-up, HADB and TOSS with a turn and G as Level"). After the release the
// aircraft flies straight on its attack heading for a lead-in, then turns left or right by a turn angle at a load factor, then flies straight on the
// new heading. Level (1.5.0-beta.91) had this turn first: its code moved here so that the four pages share it. Pure functions, no DOM; {n, e} feet.
//
// Sources:
// - Level: 2 s wings level after the release (LEVEL_STRAIGHT, ESTIMATED), then the turn (BMS Training Manual 11.2: 90° left, the target on the right).
// - Pop-up and HADB: TO 1F-16CMAM-34-1-1 BMS 4.2.16.1.4 (Level turning maneuver): a wings level pull of 5 G, and as the FPM comes to the horizon a level
//   turn at 5 G to 60° off the release heading. The manual gives it for dives of 0-25° (4.2.16.1.3-4: 60° off is "the key"; 4.2.16.1.5 the backup:
//   5 G to 60° of azimuth change); the steeper dives of HADB use it too (the user chose one turn for the pages). The ground run to the horizon is that
//   of the MRA of the pop-up (popup.js: the stick plus 2 s straight in the dive, then a 5 G pull).
// - TOSS: 2 s after the release, as Level, 90° to the left at 3 G (BMS Training Manual, the loft: the turn away; the G ESTIMATED).
// - A level turn at a constant load factor: radius v² / (g sqrt(G² - 1)), bank acos(1 / G).

const D = Math.PI / 180,
  G0 = 32.174,
  KT = 1.68781; // ft/s per knot (popup.js FT_KT)
const norm = b => ((b % 360) + 360) % 360;

/** the radius (ft) of a level turn at speed (KTAS) and load factor g */
export const turnRadiusOf = (speed, g) => {
  const vf = speed * KT,
    G = Math.max(1.05, g);
  return (vf * vf) / (G0 * Math.sqrt(G * G - 1));
};

/** the heading after the turn: o {side 'left' | 'right', angle °} */
export const turnHeading = (attack, o) => norm(attack + (o.side == 'right' ? 1 : -1) * Math.max(0, +o.angle || 0));

/**
 * The place, the heading and the bank s ft along the egress (s < 0: back along the attack heading). start {n, e} the release point, attack (°),
 * o {lead (ft straight before the turn), R (ft), side, angle (°), bankDeg}
 * @returns {(s: number) => {n: number, e: number, hdg: number, bank: number}}
 */
export function turnAlong(start, attack, o) {
  const s0 = o.side == 'right' ? 1 : -1,
    ang = Math.max(0, +o.angle || 0) * D,
    R = o.R,
    lead = Math.max(0, o.lead || 0),
    arc = ang * R,
    a0 = attack * D,
    fw = { n: Math.cos(a0), e: Math.sin(a0) },
    rt = { n: Math.cos(a0 + Math.PI / 2), e: Math.sin(a0 + Math.PI / 2) };
  return s => {
    let x = 0,
      y = Math.min(s, lead),
      h = 0,
      b = 0;
    if (s > lead) {
      const a = Math.min(ang, (s - lead) / R),
        m = Math.max(0, s - lead - arc);
      y += R * Math.sin(a) + m * Math.cos(ang);
      x += s0 * (R * (1 - Math.cos(a)) + m * Math.sin(ang));
      h = s0 * a;
      b = s - lead < arc ? s0 * (o.bankDeg || 0) : 0;
    }
    return { n: start.n + fw.n * y + rt.n * x, e: start.e + fw.e * y + rt.e * x, hdg: norm(attack + h / D), bank: b };
  };
}

/**
 * THE EGRESS of an attack: start {n, e} (the release), attack (°), o {speed (KTAS), side, angle, g, lead (ft), range (ft: OA2 along the egress)}
 * -> {along(s), path(t) (s after the release at the speed), pts (the drawing: to OA2 or to the end of the turn, the longer), oa2, hdg, R, bank,
 * turnTime, lead, arc, length}
 */
export function egressTurn(start, attack, o) {
  const vf = o.speed * KT,
    R = turnRadiusOf(o.speed, o.g),
    bankDeg = Math.acos(1 / Math.max(1.05, o.g)) / D,
    lead = Math.max(0, o.lead || 0),
    arc = Math.max(0, +o.angle || 0) * D * R,
    along = turnAlong(start, attack, { lead, R, side: o.side, angle: o.angle, bankDeg }),
    range = Math.max(0, +o.range || 0),
    end = Math.max(range, lead + arc),
    pts = Array.from({ length: 31 }, (_, i) => along((end * i) / 30));
  return {
    along,
    path: t => along(t * vf),
    pts,
    oa2: along(range),
    hdg: turnHeading(attack, o),
    R,
    bank: bankDeg,
    turnTime: vf > 0 ? arc / vf : 0,
    lead,
    arc,
    length: end,
  };
}

/** the lead-in of a dive (Pop-up, HADB): the ground run from the release to the nose on the horizon. speed KTAS, dive °, delay s straight, the pull 5 G */
export function diveLeadIn(speed, dive, delay, pullG = 5) {
  const vf = speed * KT,
    A = Math.max(0, dive) * D,
    Rp = (vf * vf) / (32.2 * pullG); // popup.js: the pull of the MRA
  return vf * Math.cos(A) * Math.max(0, delay) + Rp * Math.sin(A);
}

// the defaults of the turn per page (the sources above); Turn G 2-5 on all the pages
export const EGRESS_TURN = {
  popup: { egressSide: 'left', egressAngle: 60, egressG: 5 },
  hadb: { egressSide: 'left', egressAngle: 60, egressG: 5 },
  toss: { egressSide: 'left', egressAngle: 90, egressG: 3 },
};
export const EGRESS_LIMITS = { egressAngle: [0, 180, 5], egressG: [2, 5, 1] };
export const EGRESS_STRAIGHT = 2; // s: Level and TOSS, wings level after the release (ESTIMATED)
