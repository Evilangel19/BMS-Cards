// @ts-check
// IMPACT / ATTACK AZIMUTH of the guided weapons (JDAM IMP AZ, JSOW and SDB ATK AZ, WCMD ATK AZ): the heading of the last leg of the weapon.
// Sources: TO 1F-16CMAM-34-1-1 BMS 4.2.9.7.4.3 and 4.2.12.2.7 (value 0-360 referenced to North; 0 = invalid: the weapon flies direct from the release to the target);
// Training Manual 15.2 (when the azimuth needs an impossible turn the weapon flies direct; plan 60 deg at most from the bearing of the target; a large turn
// takes much range). The turn radius is ESTIMATED (no file of BMS has it): AZ_TURN, test in the game. Pure functions, no DOM; x = east, y = north, feet.
export const AZ_TURN = { g: 2, speedFactor: 0.8, maxOffset: 60 };

const rad = d => (d * Math.PI) / 180,
  n360 = d => ((d % 360) + 360) % 360,
  brg = (a, b) => n360((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI);
const right = h => ({ x: Math.cos(rad(h)), y: -Math.sin(rad(h)) });

/** the turn radius (ft) of the weapon released at speedKt */
export const azRadius = speedKt => {
  const v = speedKt * 1.68781 * AZ_TURN.speedFactor;
  return (v * v) / (AZ_TURN.g * 32.174);
};

// one arc: from p with heading h, turn s (+1 right, -1 left) by a degrees
function arc(p, h, s, a, R) {
  const r0 = right(h),
    c = { x: p.x + s * R * r0.x, y: p.y + s * R * r0.y },
    h2 = h + s * a,
    r1 = right(h2);
  return { p: { x: c.x - s * R * r1.x, y: c.y - s * R * r1.y }, h: n360(h2) };
}

/** the shortest Dubins path (arc, line, arc) from p0 heading h0 to p1 heading h1 with radius R: {length, pts, turn} or null */
export function dubins(p0, h0, p1, h1, R) {
  let best = null;
  for (const s of [1, -1])
    for (const e of [1, -1]) {
      const r0 = right(h0),
        r1 = right(h1),
        c1 = { x: p0.x + s * R * r0.x, y: p0.y + s * R * r0.y },
        c2 = { x: p1.x + e * R * r1.x, y: p1.y + e * R * r1.y },
        d = Math.hypot(c2.x - c1.x, c2.y - c1.y),
        th = brg(c1, c2);
      let cand;
      if (s == e) cand = [{ hl: th, len: d }];
      else if (d >= 2 * R) {
        const phi = (Math.asin((2 * R) / d) * 180) / Math.PI,
          t = Math.sqrt(d * d - 4 * R * R);
        cand = [
          { hl: th + phi, len: t },
          { hl: th - phi, len: t },
        ];
      } else continue;
      for (const k of cand) {
        const a1 = n360(s * (k.hl - h0)),
          a2 = n360(e * (h1 - k.hl)),
          m = arc(p0, h0, s, a1, R),
          q = { x: m.p.x + Math.sin(rad(k.hl)) * k.len, y: m.p.y + Math.cos(rad(k.hl)) * k.len },
          z = arc(q, k.hl, e, a2, R);
        if (Math.hypot(z.p.x - p1.x, z.p.y - p1.y) > 2) continue;
        const length = ((a1 + a2) * Math.PI * R) / 180 + k.len;
        if (best && length >= best.length) continue;
        const pts = [p0],
          n1 = Math.max(1, Math.ceil(a1 / 10)),
          n2 = Math.max(1, Math.ceil(a2 / 10));
        for (let i = 1; i <= n1; i++) pts.push(arc(p0, h0, s, (a1 * i) / n1, R).p);
        pts.push(q);
        for (let i = 1; i <= n2; i++) pts.push(arc(q, k.hl, e, (a2 * i) / n2, R).p);
        best = { length, pts, turn: a1 + a2 };
      }
    }
  return best;
}

/**
 * The path of a weapon with an azimuth. rel, tgt {x, y} ft; az deg true (0 or less = none); speedKt of the release; reach = the longest path of the weapon (ft, Infinity when not known).
 * Returns {mode: 'none' | 'az' | 'direct', offset (deg, + the azimuth is to the right of the bearing), over (the offset is over 60 deg), pts, length, direct (ft), why}.
 * rob (ft, JSOW and SDB): the last leg on the azimuth is at least ROB long (TO 4.2.9.7.5.3: the weapon is on the azimuth at or beyond the ROB from the target): the path goes to a point ROB before the target.
 * 'direct': the weapon cannot do the turn (no path, or longer than its reach): it flies direct to the target (Training Manual 15.2).
 */
export function azPlan(rel, tgt, az, speedKt, reach = Infinity, rob = 0) {
  const direct = Math.hypot(tgt.x - rel.x, tgt.y - rel.y);
  if (!(az > 0)) return { mode: 'none', offset: 0, over: false, pts: [rel, tgt], length: direct, direct };
  const b = brg(rel, tgt),
    off = ((az - b + 540) % 360) - 180,
    over = Math.abs(off) > AZ_TURN.maxOffset,
    out = { offset: off, over, direct };
  const roP = rob > 0 ? { x: tgt.x - Math.sin(rad(az)) * rob, y: tgt.y - Math.cos(rad(az)) * rob } : null,
    d0 = dubins(rel, b, roP || tgt, az, azRadius(speedKt)),
    d = d0 && roP ? { ...d0, length: d0.length + rob, pts: [...d0.pts, tgt] } : d0;
  if (!d)
    return { ...out, mode: 'direct', pts: [rel, tgt], length: direct, why: 'the turn does not fit before the target' };
  if (d.length > reach)
    return {
      ...out,
      mode: 'direct',
      pts: [rel, tgt],
      length: direct,
      why: 'the turn is longer than the weapon can fly',
      need: d.length, // the length the path would have (ft)
    };
  return { ...out, mode: 'az', pts: d.pts, length: d.length, turn: d.turn };
}

/** ROB limits [min, max, default] in NM by weapon (TO 4.2.9.7.5.3: JSOW-A 4-9 NM, default 4.0; JSOW-C / B 2.5-9, default 2.5). The SDB has a ROB but the TO gives no limits: the JSOW-C values, ESTIMATED. */
export const robLimits = name => (/154A|JSOW-A/i.test(String(name || '')) ? [4, 9, 4] : [2.5, 9, 2.5]);

/**
 * The impact points of a ripple of two JSOW or WCMD (TO 4.2.9.7.5.1, 4.2.9.7.5.2, 4.2.12.2.4; Training Manual 15.2): the target is the middle of the two points.
 * option 'single' | 'tandem' (short then long, along the attack axis) | 'side' (left then right of the axis); spacing ft between the centres; axis = heading deg of the attack axis.
 */
export function impactPoints(tgt, axis, option, spacing) {
  const h = (spacing || 0) / 2,
    u = { x: Math.sin(rad(axis)), y: Math.cos(rad(axis)) },
    r = right(axis);
  if (option == 'tandem')
    return [
      { x: tgt.x - u.x * h, y: tgt.y - u.y * h },
      { x: tgt.x + u.x * h, y: tgt.y + u.y * h },
    ];
  if (option == 'side')
    return [
      { x: tgt.x - r.x * h, y: tgt.y - r.y * h },
      { x: tgt.x + r.x * h, y: tgt.y + r.y * h },
    ];
  return [{ x: tgt.x, y: tgt.y }];
}
