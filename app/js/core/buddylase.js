// @ts-check
// Buddy lasing on Pop-up, HADB and TOSS (1.5.0-beta.89, user): the element (or the wingman) lases the target for the laser bombs or the AGM-65L of the
// lead. In a HADB it flies a circle around the target; in a Pop-up or a TOSS (a defended area) one straight pass, wings level, only for the time of the
// laser. Where it is, how long it lases, what stops the laser. Pure functions, no DOM.
//
// Sources:
// - TO 1F-16CMAM-34-1-1 BMS 2.6.1.4.1: the combat laser reaches 18 NM (Sniper) and 14 NM (AN/AAQ-14); it cannot fire above 40 000 ft MSL (Sniper) and
//   25 000 ft MSL (AN/AAQ-14). 2.6.1.4.2: no laser when the pod looks at the aircraft (mask). 2.6.1.4.4 and the LGB LOS note: clouds on the line from the
//   pod to the target, or from the bomb to the target, stop the guidance. 2.6.1.4.5: the automatic laser stops 2 s after the expected impact.
// - TO 4.2.8.1: the laser start time (core/laser.js laserStart). TO 4.2.4.1.10: the AGM-65L sees the laser before the launch and for its whole flight.
// - BMS Training Manual 11.2-11.3: the target on the side of the pod (right); the laser by hand when it is for another aircraft; the calls.
// - Sim\Acdata\<aircraft>.txtpb tgp_mask_table: the highest elevation the pod sees at each azimuth, in the frame of the aircraft (ESTIMATED: how BMS
//   reads the signs is not written; it agrees with Training Manual 11.2). Read from the installation (bmsdata/acperf.js), never kept here.

const FT_NM = 6076.12,
  D = Math.PI / 180,
  G0 = 32.174,
  KT = 1.68781; // ft/s of a knot

export const LASE_BASKET = 60, // ° from the attack line of the lead (ESTIMATED: the TO only says "in the vicinity")
  LASE_PAD = 5, // s of laser after the last impact (a margin by hand; the automatic laser stops after 2 s)
  LASE_CAP = 10, // s before LASER ON to capture the target (ESTIMATED)
  LASE_SEP = 0.5, // NM: the lead and the designator closer than this (and LASE_SEP_ALT) at the same time: a yellow line (user, 2026-12-30)
  LASE_SEP_ALT = 500, // ft
  LASE_MAV = 10; // s of laser before the launch of an AGM-65L: from the TEN SECONDS call (ESTIMATED)

// the values to start with (ESTIMATED, approved by the user 2026-12-30): low and fast where the area is defended; mav = the flight of the missile is longer
export const LASE_DEF = {
  popup: { alt: 5000, rng: 5, off: 35, spd: 480, dir: 'R' },
  hadb: { alt: 15000, rng: 6, off: 30, spd: 400, dir: 'R' },
  level: { alt: 15000, rng: 6, off: 30, spd: 400, dir: 'R' }, // the orbit of HADB (1.5.0-beta.91)
  toss: { alt: 10000, rng: 10, off: 35, spd: 480, dir: 'R' },
  popupmav: { alt: 5000, rng: 8, off: 35, spd: 480, dir: 'R' },
  hadbmav: { alt: 15000, rng: 6, off: 30, spd: 400, dir: 'R' },
};
/** the limits of the sliders: [min, max, step] */
export const LASE_LIM = { alt: [1000, 40000, 500], rng: [3, 20, 0.5], off: [-120, 120, 5], spd: [300, 550, 10] };

/** the limits of the laser of a pod (TO 2.6.1.4.1); a pod the TO does not name has those of the AN/AAQ-14 (est: ESTIMATED) */
export function podLimits(name) {
  const n = String(name || '');
  if (/AAQ-?33|SNIPER/i.test(n)) return { name: 'Sniper', nm: 18, msl: 40000, est: false };
  return {
    name: /AAQ-?14|LANTIRN/i.test(n) ? 'AN/AAQ-14' : 'TGP',
    nm: 14,
    msl: 25000,
    est: !/AAQ-?14|LANTIRN/i.test(n),
  };
}

/**
 * The highest elevation (°) the pod sees at an azimuth (°, + right) from a mask table {x, y} of BMS: the first segment that holds it (the axis of the
 * F-16 goes back after 158°).
 * @param {{x: number[], y: number[]}} t @param {number} az
 */
export function maskLimit(t, az) {
  for (let i = 0; i + 1 < t.x.length; i++) {
    const a = t.x[i],
      b = t.x[i + 1];
    if (b > a && az >= a && az <= b) return t.y[i] + ((t.y[i + 1] - t.y[i]) * (az - a)) / (b - a);
  }
  return t.y[t.y.length - 1];
}

/**
 * When the laser is on, in s from the release of the lead: o {kind (core/laser.js laserKind), start (s), fall (s: the last bomb or missile at the target,
 * the interval of a ripple included)}
 */
export function laseTimes(o) {
  const on = o.kind == 'mav' ? -LASE_MAV : o.kind == 'ljdam' ? 0 : o.fall - (+o.start || 0),
    off = o.fall + LASE_PAD;
  return { on, off, hold: off - on };
}

const dev = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

/**
 * THE DESIGNATOR: o {orbit, T {n, e} (ft), hdg (° true: the attack heading of the lead), alt (ft over the target), rng (NM slant at LASER ON), off (°
 * from the attack line of the lead, + right), spd (KTAS), dir 'R' | 'L' (the side of the target), hold (s: laseTimes), mask
 * {x, y} | null}
 * -> {ok, why, ...}: at(t) its place t s after LASER ON; hdg0 the heading at LASER ON; bank, g, radius (NM); a0, a1 the angles to the attack line at
 * LASER ON and OFF, aMax; far the longest slant range (NM) of the lasing, dep the angle down to the target at LASER ON; masked
 */
export function laseGeo(o) {
  const slant = o.rng * FT_NM,
    s = o.dir == 'L' ? -1 : 1,
    v = o.spd * KT,
    hold = o.hold,
    bad = why => ({ ok: false, why, s, hold });
  if (!(o.alt < slant * 0.98)) return bad('near');
  const R = Math.sqrt(slant * slant - o.alt * o.alt),
    b0 = o.hdg + 180 - o.off,
    pos = b => ({ n: o.T.n + Math.cos(b * D) * R, e: o.T.e + Math.sin(b * D) * R });
  const half = (v * hold) / 2;
  if (!o.orbit && !(half < R * 0.95)) return bad('long');
  const arc = o.orbit ? (v * hold) / R / D : (2 * Math.asin(half / R)) / D,
    hdg0 = o.orbit ? b0 + s * 90 : b0 + s * (arc / 2 + 90),
    P0 = pos(b0),
    tan = o.orbit ? (v * v) / R / G0 : 0,
    bank = Math.atan(tan) / D,
    at = t =>
      o.orbit
        ? pos(b0 + (s * (v * t)) / R / D)
        : { n: P0.n + Math.cos(hdg0 * D) * v * t, e: P0.e + Math.sin(hdg0 * D) * v * t };
  // the line of sight in the frame of the aircraft, each second of the capture and of the laser
  let masked = false,
    far = 0,
    aMax = 0;
  const N = Math.ceil(hold + LASE_CAP);
  for (let i = 0; i <= N; i++) {
    const t = Math.min(hold, i - LASE_CAP),
      p = at(t),
      dn = o.T.n - p.n,
      de = o.T.e - p.e,
      gr = Math.hypot(dn, de),
      hd = o.orbit ? hdg0 + (s * (v * t)) / R / D : hdg0,
      br = Math.atan2(de, dn) / D,
      rel = (br - hd) * D,
      sl = Math.hypot(gr, o.alt),
      // forward, right and up of the level aircraft, then the roll into the turn (+ right wing down)
      x = (Math.cos(rel) * gr) / sl,
      y = (Math.sin(rel) * gr) / sl,
      z = -o.alt / sl,
      rl = s * bank * D,
      y2 = y * Math.cos(rl) - z * Math.sin(rl),
      z2 = y * Math.sin(rl) + z * Math.cos(rl);
    if (o.mask && Math.asin(Math.max(-1, Math.min(1, z2))) / D > maskLimit(o.mask, Math.atan2(y2, x) / D))
      masked = true;
    if (t >= 0) {
      far = Math.max(far, sl / FT_NM);
      aMax = Math.max(aMax, dev(br, o.hdg));
    }
  }
  const h360 = h => ((h % 360) + 360) % 360;
  return {
    ok: true,
    why: '',
    s,
    hold,
    at,
    R: R / FT_NM,
    hdg0: h360(hdg0),
    brg0: h360(b0), // from the target
    arc,
    bank,
    g: Math.hypot(1, tan),
    dep: Math.asin(o.alt / slant) / D,
    a0: dev(b0 + 180, o.hdg),
    a1: dev(b0 + s * arc + 180, o.hdg),
    aMax,
    far,
    masked,
  };
}

/** the lines of the drawing: {circle | in, lase, out} of {n, e} (ft): the orbit, or the capture, the lasing and the turn away */
export function lasePath(g, T, spd) {
  const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => g.at(a + ((b - a) * i) / n));
  if (g.bank > 0)
    return {
      circle: Array.from({ length: 73 }, (_, i) => {
        const b = i * 5 * D;
        return { n: T.n + Math.cos(b) * g.R * FT_NM, e: T.e + Math.sin(b) * g.R * FT_NM };
      }),
      lase: line(0, g.hold, 40),
    };
  // the turn away from the target: 90°
  const v = spd * KT,
    T90 = (turnR(v) * Math.PI) / 2 / v,
    out = Array.from({ length: 13 }, (_, i) => placeAt(g, v, g.hold + (T90 * i) / 12));
  return { in: line(-LASE_CAP, 0, 1), lase: line(0, g.hold, 1), out };
}

const TURN_G = 4; // the turn away of a pass (ESTIMATED: a drawing)
const turnR = v => (v * v) / (G0 * Math.sqrt(TURN_G * TURN_G - 1)); // ft
/** the place of the designator t s after LASER ON, the turn away of a pass included (90°, then straight on) */
function placeAt(g, v, t) {
  if (g.bank > 0 || t <= g.hold) return g.at(t);
  const r = turnR(v),
    e = g.at(g.hold),
    h = g.hdg0 * D,
    side = h - (g.s * Math.PI) / 2, // away from the target
    a = Math.min(Math.PI / 2, (v * (t - g.hold)) / r),
    more = Math.max(0, v * (t - g.hold) - (r * Math.PI) / 2);
  return {
    n: e.n + Math.cos(h) * r * Math.sin(a) + Math.cos(side) * (r * (1 - Math.cos(a)) + more),
    e: e.e + Math.sin(h) * r * Math.sin(a) + Math.sin(side) * (r * (1 - Math.cos(a)) + more),
  };
}
// the drawn attack is short: straight on for LONG s before its first point and after its last one (the lead comes in and goes out across the place of the
// designator; ESTIMATED: the same heading, speed and altitude)
const LONG = 30;
function longer(trk) {
  const n = trk.length;
  if (n < 2) return trk;
  const go = (p, q, sign) => {
    const dt = p.t - q.t;
    if (!(Math.abs(dt) > 0.01)) return [];
    const vn = (p.n - q.n) / dt,
      ve = (p.e - q.e) / dt;
    return Array.from({ length: LONG * 2 }, (_, i) => {
      const s = (sign * (i + 1)) / 2;
      return { n: p.n + vn * s, e: p.e + ve * s, alt: p.alt, t: p.t + s };
    });
  };
  return [...go(trk[0], trk[1], -1), ...trk, ...go(trk[n - 1], trk[n - 2], 1)];
}
/**
 * Where the lead and the designator are the nearest at the same time, inside LASE_SEP and LASE_SEP_ALT: trk the path of the lead [{n, e, alt, t}] (t from
 * its release, core/deconf.js attackTrack), t laseTimes. A pass counts from the capture to 30 s after LASER OFF; an orbit all the time.
 * @returns {{nm: number, ft: number, t: number, p: {n: number, e: number}} | null}
 */
export function laseClose(g, trk, t, alt, spd) {
  const v = spd * KT;
  let best = null;
  for (const p of longer(trk)) {
    const s = p.t - t.on;
    if (!(g.bank > 0) && (s < -LASE_CAP || s > g.hold + LONG)) continue;
    const q = placeAt(g, v, s),
      nm = Math.hypot(p.n - q.n, p.e - q.e) / FT_NM,
      dh = Math.abs(p.alt - alt);
    if (nm >= LASE_SEP || dh >= LASE_SEP_ALT) continue;
    if (!best || nm < best.nm) best = { nm, ft: dh, t: p.t, p: { n: p.n, e: p.e } };
  }
  return best;
}

const ft = v => Math.round(v).toLocaleString('en-US').replace(/,/g, ' ');
/**
 * THE CHECKS: o {g (laseGeo), t (laseTimes), kind, alt, elev (ft MSL of the target) | null, pod (podLimits), base (cloud base ft MSL) | null, drop (ft over
 * the target: the highest point of the bomb or missile) | null, noTgp (text) | '', sams [{name}], ground (text) | '', near (laseClose) | null, me (the number of
 * the designator)}
 * -> {flags {alt | rng | dir: text}, red [text], amb [text], close (the line of near) | ''}
 */
export function laseChecks(o) {
  /** @type {Record<string, string>} */
  const flags = {},
    red = [],
    amb = [],
    bad = (t, ...k) => {
      red.push(t);
      k.forEach(x => flags[x] || (flags[x] = t));
    },
    g = o.g,
    what = o.kind == 'mav' ? 'missile' : 'bomb',
    msl = o.alt + Math.max(0, o.elev || 0); // the elevation not known: at least this
  if (o.noTgp) bad(o.noTgp);
  if (!g.ok)
    bad(
      g.why == 'near'
        ? 'Laser range is shorter than Laser alt.: increase Laser range.'
        : 'The leg of ' + Math.round(g.hold) + ' s is too long for this range: increase Laser range or reduce Speed.',
      'rng'
    );
  else {
    if (g.masked) bad('The aircraft hides the target from the TGP: change Target side.', 'dir');
    if (g.far > o.pod.nm + 0.05)
      bad(
        'The laser point is ' +
          g.far.toFixed(1) +
          ' NM from the target: the ' +
          o.pod.name +
          ' lases to ' +
          o.pod.nm +
          ' NM' +
          (o.pod.est ? ' (an estimate).' : '.'),
        'rng'
      );
  }
  if (msl > o.pod.msl)
    bad(
      'Laser alt. is ' +
        ft(msl) +
        ' ft MSL: the laser of the ' +
        o.pod.name +
        ' does not fire above ' +
        ft(o.pod.msl) +
        ' ft MSL.',
      'alt'
    );
  if (o.base != null) {
    const b = Math.max(0, o.base - Math.max(0, o.elev || 0));
    if (o.alt > b)
      bad('Clouds between the TGP and the target: base ' + ft(b) + ' ft AGL. Set a lower Laser alt.', 'alt');
    if (o.drop != null && o.drop > b)
      red.push(
        'Clouds between the ' + what + ' and the target: base ' + ft(b) + ' ft AGL. The ' + what + ' loses the laser.'
      );
  }
  if (o.ground) bad(o.ground, 'alt');
  if (g.ok && g.aMax > LASE_BASKET)
    amb.push(
      'The laser is ' +
        Math.round(g.aMax) +
        '° off the attack line of the lead: keep it within ' +
        LASE_BASKET +
        '° (an estimate).'
    );
  (o.sams || []).forEach(s => amb.push('The laser point is inside the WEZ of ' + s.name + '.'));
  if (o.kind != 'mav' && o.t.on < -0.5)
    amb.push('The fall is ' + o.fall.toFixed(0) + ' s: LASER ON ' + Math.round(-o.t.on) + ' s before the release.');
  let close = '';
  if (o.near) {
    const n = o.near,
      w = Math.round(Math.abs(n.t)),
      what2 = o.kind == 'mav' ? 'launch' : 'release';
    close =
      '#1 and #' +
      o.me +
      ' pass ' +
      (n.nm < 0.1 ? 'less than 0.1' : n.nm.toFixed(1)) +
      ' NM and ' +
      ft(Math.round(n.ft / 10) * 10) +
      ' ft apart, ' +
      (w ? w + ' s ' + (n.t < 0 ? 'before' : 'after') : 'at') +
      ' the ' +
      what2 +
      '. Change Laser alt. or Laser angle.';
    amb.unshift(close);
  }
  return { flags, red, amb, close };
}
