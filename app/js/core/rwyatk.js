// @ts-check
// A-G > Strike (1.5.0-beta.63): the attack of a runway or a taxiway with a stick of high drag bombs. Pure functions, no DOM.
// The BMS files (Falcon4_FCD.xml, FED, PHD / PDX of 102 airbases, BMS 4.38): a runway is cut into features of 500 hit points ("Runway Section",
// "Section", "Long Section", "Runway THR nn", "TDZ", "Stopway"); the usual runway has 4 equal parts (THR, Section, Section, THR) of about 2 000 ft.
// BMS counts a runway as not operational when one of them is destroyed (core/objstatus.js). The size of a feature is in its 3D model, not in the
// files: a section is ESTIMATED as the stretch of the runway between the midpoints to its neighbours, as wide as the runway (PHD corners).
// The damage of a hit: the Strength of the weapon (WCD) times the Dam_% of its DamageType (FCD: 1 penetration, 2 high explosive, 3 heave). The
// page counts direct hits only (user, 2026-12-27): how BMS spreads the BlastRadius over a long feature is not known (to test in the game).
// Coordinates: BMS {n, e} in ft; air and features come in km (x east, y north), as the Target page has them (app/pages.js objFeatures).

const ftx = v => Math.round(v).toLocaleString('en-US').replace(/,/g, ' '); // 1 200 ft, as the pages write it
const FT_KM = 3280.84,
  KT_FPS = 1.68781,
  rad = d => (d * Math.PI) / 180,
  deg = r => (r * 180) / Math.PI;
export const RACK_MS = 60; // the least release interval of the racks (TO 1F-16CM-34-1-1 BMS; core/agrules.js)
export const SP_MAX = 999; // the largest impact spacing of the DTC / SMS (TO)
export const TAXI_FT = 75; // a taxiway about 23 m wide (as the Target picture draws it, core/tgtdraw.js); ESTIMATED
// TO 1F-16CMAM-34-1-1 BMS 4.2.13.1, BLU-107: release 200-1 000 ft AGL, above 500 kt, arming delay under 1.0 s, 0.10-0.80 s in practice
export const BLU107 = { altMin: 200, altMax: 1000, kt: 500, adMax: 1, adLo: 0.1, adHi: 0.8 };
// AFMAN 11-2F-16 Vol 3 6.5: a level delivery needs a ceiling of 1 500 ft AGL
export const CEIL_LEVEL = 1500;

// the high drag bombs of the WCD (user, 2026-12-27: the page is for them only): Snakeye (SE), ballute (AIR), the runway bombs with a drogue and a
// rocket (BLU-107 Durandal, BAP-100, BetAB-500ShP)
const HD = /(^|[\s/])(SE|AIR)(\s|$)|SNAKEYE|BALLUTE|BLU-?107|DURANDAL|BAP-?100|BETAB/i;
// RBK-500 / BetAB is a cluster of BetAB bomblets, not one runway bomb (beta.73)
export const isHighDrag = name => HD.test(String(name || '')) && !/RBK/i.test(String(name || ''));
// the drogue and rocket bombs: no fragment class; their fall is the Durandal law (BLU-107) or the Mk-82 SE / AIR set, ESTIMATED (core/popup.js)
export const isRocket = name =>
  /BLU-?107|DURANDAL|BAP-?100|BETAB/i.test(String(name || '')) && !/RBK/i.test(String(name || ''));

// the direct hits that destroy a feature: hp / (strength x Dam_% of the damage type); null when the files do not give them
// dam: {1: penetration %, 2: high explosive %, 3: heave %} of the feature (FCD)
export function directHits(hp, str, dtype, dam) {
  const p = dam ? +dam[dtype] : NaN;
  if (!(hp > 0) || !(str > 0) || !(p > 0)) return null;
  return Math.max(1, Math.ceil(hp / ((str * p) / 100) - 1e-9));
}

const KM = q => ({ n: q[1] * FT_KM, e: q[0] * FT_KM });
const sub = (a, b) => ({ n: a.n - b.n, e: a.e - b.e });
const dot = (a, b) => a.n * b.n + a.e * b.e;
// a true bearing (deg) of a unit vector {n, e}
const brgOf = u => (deg(Math.atan2(u.e, u.n)) + 360) % 360;
const SEC_RE = /runway|section|stopway|tdz|thr\b/i,
  SEC_OUT = /qfu|white|light|sign|marking|edge/i;

// the runways of an airbase with their sections: air.rwy [{c: [[x, y] km x4], ends: [{n, dir}]}], feats [{name, x, y, hp, dam}]
// -> [{c (corners ft), o (centre), u (unit vector along, from end A), len, wid, ends: [nameA, nameB], secs: [{a, b, name, hp, dam}]}]
export function runwaysOf(air, feats = []) {
  const out = [];
  for (const r of (air && air.rwy) || []) {
    if (!r.c || r.c.length != 4) continue;
    const c = r.c.map(KM),
      o = { n: c.reduce((s, p) => s + p.n, 0) / 4, e: c.reduce((s, p) => s + p.e, 0) / 4 },
      s1 = sub(c[1], c[0]),
      s2 = sub(c[2], c[1]),
      l1 = Math.hypot(s1.n, s1.e),
      l2 = Math.hypot(s2.n, s2.e),
      long = l1 >= l2 ? s1 : s2,
      len = Math.max(l1, l2),
      wid = Math.min(l1, l2);
    if (!(len > 0)) continue;
    let u = { n: long.n / len, e: long.e / len };
    // end A is the end with the lower runway number (07 of 07 / 25), as the pilot names the runway
    const ends = (r.ends || []).map(x => ({ n: +x.n || 0, dir: +x.dir || 0 })).sort((p, q) => p.n - q.n);
    if (ends.length) {
      // the landing heading of end A points along u from end A to end B
      const d = rad(ends[0].dir),
        h = { n: Math.cos(d), e: Math.sin(d) };
      if (dot(h, u) < 0) u = { n: -u.n, e: -u.e };
    } else if (brgOf(u) >= 180) u = { n: -u.n, e: -u.e };
    const v = { n: -u.e, e: u.n },
      along = p => dot(sub(p, o), u),
      across = p => dot(sub(p, o), v);
    const F = feats
      .filter(f => SEC_RE.test(f.name || '') && !SEC_OUT.test(f.name || '') && +f.hp >= 200)
      .map(f => ({ f, p: KM([f.x, f.y]) }))
      .filter(q => Math.abs(across(q.p)) <= wid / 2 + 60 && Math.abs(along(q.p)) <= len / 2 + 300)
      .map(q => ({ s: along(q.p), name: q.f.name, hp: +q.f.hp, dam: q.f.dam || null }))
      .sort((p, q) => p.s - q.s)
      // two features at the same place (the big bases have pairs): one section
      .filter((q, i, A) => !i || q.s - A[i - 1].s > 60);
    const secs = F.length
      ? F.map((q, i) => ({
          a: i ? (F[i - 1].s + q.s) / 2 : -len / 2,
          b: i < F.length - 1 ? (q.s + F[i + 1].s) / 2 : len / 2,
          name: q.name,
          hp: q.hp,
          dam: q.dam,
        }))
      : [{ a: -len / 2, b: len / 2, name: 'Runway', hp: 0, dam: null }];
    const nm = i => (ends[i] ? String(ends[i].n).padStart(2, '0') : i ? 'B' : 'A');
    out.push({ c, o, u, len, wid, ends: [nm(0), nm(1)], secs });
  }
  return out;
}

// the straight runs of the taxi network (air.taxi: lines of [x, y] km) of at least `min` ft, the longest first -> [{p0, p1, o, u, len, wid, hp, dam}].
// The hit points: the taxiway feature nearest to the run (within 400 ft: "Taxiway extension", "Taxiway Curve", "Taxiway DPRK" have 300 HP and the
// damage of a runway section), else the feature "Taxiways" of the airbase. BMS 4.38: "Taxiways" (most airbases) takes 0 % of every kind of damage,
// so its taxiways cannot be cut (`immune`).
export function taxiwaysOf(air, feats = [], rw = [], min = 500) {
  const TF = feats.filter(f => /taxiway/i.test(f.name || '') && !/sign|light/i.test(f.name || '') && +f.hp > 0),
    gen = TF.find(f => /taxiways/i.test(f.name || '')) || TF[0] || null,
    near = (p0, p1) => {
      let best = null,
        bd = 400;
      for (const f of TF) {
        if (f === gen) continue;
        const p = KM([f.x, f.y]),
          d = segDist(p0, p1, p);
        if (d < bd) {
          bd = d;
          best = f;
        }
      }
      return best || gen;
    },
    out = [];
  const onRwy = p =>
    rw.some(
      r =>
        Math.abs(dot(sub(p, r.o), r.u)) < r.len / 2 && Math.abs(dot(sub(p, r.o), { n: -r.u.e, e: r.u.n })) < r.wid / 2
    );
  for (const l of (air && air.taxi) || []) {
    const P = l.map(KM);
    let i0 = 0;
    // a run goes on while the line turns less than 12°
    for (let i = 1; i <= P.length; i++) {
      const bend =
        i < P.length - 1
          ? Math.abs(((brgOf(norm(sub(P[i + 1], P[i]))) - brgOf(norm(sub(P[i], P[i - 1]))) + 540) % 360) - 180)
          : 999;
      if (i == P.length || bend > 12) {
        const p0 = P[i0],
          p1 = P[Math.min(i, P.length - 1)],
          d = sub(p1, p0),
          len = Math.hypot(d.n, d.e),
          o = { n: (p0.n + p1.n) / 2, e: (p0.e + p1.e) / 2 };
        if (len >= min && !onRwy(o)) {
          const tf = near(p0, p1);
          out.push({
            p0,
            p1,
            o,
            u: { n: d.n / len, e: d.e / len },
            len,
            wid: TAXI_FT,
            hp: tf ? +tf.hp : 0,
            dam: tf ? tf.dam : null,
            immune: !!(tf && tf.dam && ![1, 2, 3].some(k => +tf.dam[k] > 0)),
          });
        }
        i0 = i;
      }
    }
  }
  // the same run comes under each runway end: once
  const uniq = out.filter(
    (t, k) =>
      !out.some((q, j) => j < k && Math.hypot(q.o.n - t.o.n, q.o.e - t.o.e) < 80 && Math.abs(q.len - t.len) < 80)
  );
  return uniq.sort((p, q) => q.len - p.len);
}
function norm(d) {
  const l = Math.hypot(d.n, d.e) || 1;
  return { n: d.n / l, e: d.e / l };
}
function segDist(a, b, p) {
  const d = sub(b, a),
    L = dot(d, d) || 1,
    t = Math.max(0, Math.min(1, dot(sub(p, a), d) / L));
  return Math.hypot(p.n - a.n - d.n * t, p.e - a.e - d.e * t);
}

// the aim points the slider snaps to: every runway section first (user, 2026-12-27: runways first), then the taxiway runs
// -> [{kind: 'rwy' | 'taxi', r (runway index), s (section index), label, o (middle), u (axis), len, wid, a, b (along the axis from o), hp, dam}]
export function aimList(rw, tx, maxTaxi = 8) {
  const L = [];
  rw.forEach((r, ri) =>
    r.secs.forEach((q, si) => {
      const mid = (q.a + q.b) / 2;
      L.push({
        kind: 'rwy',
        r: ri,
        s: si,
        label: (rw.length > 1 ? rwyName(rw, ri) + ' · ' : '') + secName(r, si),
        o: { n: r.o.n + r.u.n * mid, e: r.o.e + r.u.e * mid },
        u: r.u,
        len: q.b - q.a,
        wid: r.wid,
        hp: q.hp,
        dam: q.dam,
      });
    })
  );
  tx.slice(0, maxTaxi).forEach((t, k) =>
    L.push({
      kind: 'taxi',
      r: -1,
      s: k,
      label: 'Taxiway ' + (k + 1),
      o: t.o,
      u: t.u,
      len: t.len,
      wid: t.wid,
      hp: t.hp,
      dam: t.dam,
      immune: !!t.immune,
    })
  );
  return L;
}
// the name of a runway: its two ends; two runways with the same ends (parallel) get L and R from their place across the axis
export function rwyName(rw, ri) {
  const r = rw[ri],
    twin = rw.find((q, k) => k != ri && q.ends.join('/') == r.ends.join('/'));
  if (!twin) return 'RWY ' + r.ends.join('/');
  // looking along u (landing on end A), the runway on the left is L
  const left = dot(sub(r.o, twin.o), { n: -r.u.e, e: r.u.n }) < 0;
  return 'RWY ' + r.ends[0] + (left ? 'L' : 'R') + '/' + r.ends[1] + (left ? 'R' : 'L');
}
// the name of a section for the pilot: the thresholds by their runway number, the others in order
export function secName(r, si) {
  const q = r.secs[si],
    n = r.secs.length;
  if (n == 1) return 'RWY ' + r.ends.join('/');
  if (si == 0 && /thr|tdz|stopway/i.test(q.name)) return 'THR ' + r.ends[0];
  if (si == n - 1 && /thr|tdz|stopway/i.test(q.name)) return 'THR ' + r.ends[1];
  const mids = r.secs.filter((x, k) => !((k == 0 || k == n - 1) && /thr|tdz|stopway/i.test(x.name))),
    k = mids.indexOf(q);
  return 'Section ' + (k + 1);
}

// the attack: the heading of the run is the axis of the aim (from end A, or from end B with `fromB`) turned by `angle` (deg, to the right)
export function attackHeading(aim, angle, fromB) {
  const b = brgOf(aim.u) + (fromB ? 180 : 0) + (+angle || 0);
  return ((b % 360) + 360) % 360;
}
// the impacts of the stick: n pulses (2 bombs a pulse with a pair, 10 ft apart), spacing sp along the heading hdg; the aim is the middle of the
// stick (Ripple centre) or the first bomb (First bomb, at the near end of the aim along the run) -> [{n, e, i}]
export function stick(aim, hdg, n, sp, pair, first) {
  const h = { n: Math.cos(rad(hdg)), e: Math.sin(rad(hdg)) },
    s = { n: -h.e, e: h.n },
    L = (n - 1) * sp;
  let start = { n: aim.o.n - h.n * (L / 2), e: aim.o.e - h.e * (L / 2) };
  if (first) {
    // the first bomb on the edge of the aim where the run comes in (half its length back along the axis, as seen on the heading)
    const back = (aim.len / 2) * Math.abs(dot(h, aim.u)) || 0,
      k = Math.max(0, back - 30);
    start = { n: aim.o.n - h.n * k, e: aim.o.e - h.e * k };
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = { n: start.n + h.n * i * sp, e: start.e + h.e * i * sp };
    if (pair) out.push({ n: p.n + s.n * 5, e: p.e + s.e * 5, i }, { n: p.n - s.n * 5, e: p.e - s.e * 5, i });
    else out.push({ ...p, i });
  }
  return out;
}
// is a point on an aim (inside its rectangle)?
export const onAim = (q, p) =>
  Math.abs(dot(sub(p, q.o), q.u)) <= q.len / 2 && Math.abs(dot(sub(p, q.o), { n: -q.u.e, e: q.u.n })) <= q.wid / 2;
// the bombs on each aim: [{k (index in the aim list), n}] for the aims hit, in the order of the list; and the bombs on no aim
export function hitsOf(L, bombs) {
  const cnt = new Map();
  let off = 0;
  for (const b of bombs) {
    const k = L.findIndex(q => onAim(q, b));
    if (k < 0) off++;
    else cnt.set(k, (cnt.get(k) || 0) + 1);
  }
  return { hit: [...cnt.entries()].sort((p, q) => p[0] - q[0]).map(([k, n]) => ({ k, n })), off };
}

// THE AUTOMATIC WEAPON SETTINGS of the Attack profile (user, 2026-12-27; ESTIMATED): all the bombs on board, the stick covers the aim along its axis
// (each bomb in the middle of its equal share of the aim, so no bomb falls on the line between two sections) and, at an angle, stays inside 90 % of
// its width; never under the rack interval (rounded up to 10 ft), never over 999 ft (rounded down to 10 ft).
// The arming delay is 10 % of the fall time, 0.10-0.80 s (TO 4.2.13.1), in steps of 0.05 s.
export function autoSettings({ aim, angle, bombs, pair, speedKt, fallT }) {
  const pulses = Math.max(1, pair ? Math.floor(bombs / 2) : bombs),
    c = Math.max(Math.abs(Math.cos(rad(angle))), 0.05),
    tn = Math.abs(Math.tan(rad(angle))),
    along = tn > 1e-6 ? Math.min(aim.len, (aim.wid * 0.9) / tn) : aim.len,
    raw = along / pulses / c,
    floor = Math.ceil((speedKt * KT_FPS * RACK_MS) / 10000) * 10,
    sp = pulses > 1 ? Math.min(990, Math.max(floor, Math.floor(raw / 10) * 10)) : 0,
    ad = Math.min(0.8, Math.max(0.1, Math.round(((fallT || 0) * 0.1) / 0.05) * 0.05));
  return { pulses, sp, ad: Math.round(ad * 100) / 100, short: pulses > 1 && (raw > SP_MAX || along < aim.len - 1) };
}

// THE CHECKS of the page: [[text, red]] (red = a limit of the manuals; amber = a warning)
// o: {weapon, alt (ft AGL), kt (KTAS), ad (s, the delay of the fuze used), fallT (s), sp, pulses, offRwy, hits [{label, n, need}], short, base (ft
// AGL of the cloud base over the target, or null), fragMra (ft AGL or null), vipRun (ft from the VIP to the release, or null), finalRun (ft, the straight run of a split member after
// its turn, or null)}
export const VIP_MIN = 2 * 6076.12; // ft
export function strikeChecks(o) {
  const C = [];
  if (isRocket(o.weapon) && /BLU-?107|DURANDAL/i.test(o.weapon)) {
    if (o.alt < BLU107.altMin || o.alt > BLU107.altMax) C.push(['Release altitude is outside 200-1 000 ft AGL.', true]);
    if (o.kt < BLU107.kt) C.push(['Speed is below 500 KTAS. Release the BLU-107 above 500 KTAS.', false]);
    if (o.ad >= BLU107.adMax)
      C.push(['Arming delay is 1.0 s or more. The bomb can pass the runway before it arms.', true]);
    else if (o.ad > BLU107.adHi) C.push(['Arming delay is above 0.80 s. Use 0.10-0.80 s.', false]);
  }
  if (o.ad > 0 && o.fallT > 0 && o.ad + 0.5 > o.fallT)
    C.push([`Arming delay ${o.ad.toFixed(2)} s: the bomb falls only ${o.fallT.toFixed(1)} s. It does not arm.`, true]);
  if (o.pulses > 1 && o.sp > 0 && o.kt > 0) {
    const ms = (o.sp / (o.kt * KT_FPS)) * 1000;
    if (ms < RACK_MS) C.push([`${Math.round(ms)} ms between bombs: the racks need ${RACK_MS} ms.`, true]);
  }
  // no fragment data for the bomb (a class other than 500 / 1 000 / 2 000 lb, as the Mk-81 SE): say it, the drogue and rocket bombs have none (1.5.0-beta.75)
  if (o.fragMra == null && o.weapon && !isRocket(o.weapon))
    C.push([`Fragments not calculated for the ${o.weapon}: no fragment data for its class.`, false]);
  // the VIP: a straight run before the release to settle on the heading (1.5.0-beta.75, user: a VIP near the runway sent the runs back over the field);
  // VIP_MIN 2 NM ESTIMATED: no BMS or USAF value for the distance from a VIP to the release
  if (o.vipRun != null && o.vipRun < VIP_MIN)
    C.push([
      `The VIP is ${(o.vipRun / 6076.12).toFixed(1)} NM before the release. Choose a VIP 2 NM or more before the release.`,
      true,
    ]);
  // the final run of a member of a split flight after its turn at the PUP (or after its extension, cross): the same 2 NM as the VIP (1.5.0-beta.76)
  if (o.finalRun != null && o.finalRun < VIP_MIN)
    C.push([
      `The final run after the split is ${(o.finalRun / 6076.12).toFixed(1)} NM. Move the split point away from the target.`,
      true,
    ]);
  if (o.fragMra != null && o.alt < o.fragMra)
    C.push([`Release altitude is below ${ftx(o.fragMra)} ft AGL: the fragments reach the aircraft.`, true]);
  if (o.base != null && o.base < CEIL_LEVEL) C.push(['Cloud base over the target is under 1 500 ft AGL.', true]);
  if (!o.hits.length) C.push(['No bomb falls on the runway or the taxiway.', true]);
  if (o.offRwy > 0)
    C.push([o.offRwy + (o.offRwy > 1 ? ' bombs fall' : ' bomb falls') + ' off the runway and the taxiways.', false]);
  o.hits.forEach(h => {
    if (h.immune) C.push([`${h.label}: in BMS this taxiway takes no damage.`, false]);
    else if (h.need && h.n < h.need) C.push([`${h.label} gets ${h.n} of the ${h.need} direct hits it needs.`, false]);
  });
  // no line when the stick does not cover the whole target (1.5.0-beta.78, user): the hits per section say it
  // the fall (core/popup.js, ACMI of 2026-12-28): Mk-82 SE and AIR measured; the BLU-107 has its own law from 22 releases, mostly low level (no line
  // for it since 1.5.0-beta.77, user: it is the bomb of the page); the other high drag bombs take the Mk-82 set with no release of their own
  if (!/MK-?82\s*(SE|AIR)|BLU-?107|DURANDAL/i.test(o.weapon))
    C.push([`The fall of the ${o.weapon} is Estimated: the model is measured on the Mk-82 SE and AIR.`, false]);
  return C;
}

// the lines the page writes into the DTC (the A-G profile of FCC_AGB, as Pop-up, HADB and TOSS write them) -> [[label, value]]
export function dtcRows({ prof, sub, ftype, ad1, ad2, pulses, pair, sp }) {
  return [
    ['Profile', prof + ' · ' + sub + ' · ' + ftype],
    ['Arming delay', 'AD1 ' + (+ad1).toFixed(2) + ' s · AD2 ' + (+ad2).toFixed(2) + ' s'],
    ['Release', pulses + ' pulse' + (pulses > 1 ? 's' : '') + ' · ' + (pair ? 'pair' : 'single')],
    ['Impact spacing', sp + ' ft'],
  ];
}

// ---- beta.64: THE PATH (user, 2026-12-27; Pop-up as the model): a straight run-in on the attack heading to the release, the stick, the egress of the
// Egress card. The reference is the VRP (the start of the run-in, `runIn` ft before the first release) or a VIP chosen on the route (the run-in
// starts there and its bearing to the aim is the attack heading: vipHeading). OA1 = the first release, OA2 = the egress point (written by Apply).
const brgTo = (a, b) => (deg(Math.atan2(b.e - a.e, b.n - a.n)) + 360) % 360;
const go = (p, hdg, d) => ({ n: p.n + Math.cos(rad(hdg)) * d, e: p.e + Math.sin(rad(hdg)) * d });
// the attack heading from a VIP to the aim, and the angle to the runway axis it gives (0-90, with the end the run comes from)
export function vipHeading(aim, vip) {
  const h = brgTo(vip, aim.o),
    ax = brgOf(aim.u),
    d = ((((h - ax) % 360) + 540) % 360) - 180, // -180..180 from end A
    fromB = Math.abs(d) > 90,
    // the angle with its sign as attackHeading uses it (plus to the right of the run, minus to the left; beta.71: it lost its sign)
    a = fromB ? ((((d - 180) % 360) + 540) % 360) - 180 : d;
  return { hdg: h, angle: Math.round(a), fromB };
}
// bombs: the impacts of the stick (stick()), in the order of the run; fallRange: the ground run of a bomb (ft); egHdg (true) and egRange (ft) of the
// egress, oa2Mode 'off' | 'target' | 'egress' -> {rel, relLast, start, oa2, segs: [[kind, [p, ...]]]}
// via (1.5.0-beta.76, a split flight): the points flown between the start and the release, in order: the PUP where the members split, and for the
// member that extends in a cross the point where it turns onto its final run. The start is the common VRP or VIP of the flight.
// turnR (1.5.0-beta.77): the radius of the turns (the corners of via and the turn of the egress, ft; 0 = corners); oa2At: the egress point given (the
// common egress of a split flight: the OA2 of #1), else egHdg and egRange from the last release
export function strikePath({
  aim,
  bombs,
  hdg,
  fallRange,
  runIn,
  vip,
  egHdg,
  egRange,
  oa2Mode,
  via = [],
  turnR = 0,
  oa2At = null,
}) {
  const first = bombs[0],
    last = bombs[bombs.length - 1],
    rel = go(first, hdg, -fallRange),
    relLast = go(last, hdg, -fallRange),
    start = vip ? { n: vip.n, e: vip.e } : go(rel, hdg, -runIn),
    // the turn at this speed (1.5.0-beta.103, user): a point inside the turn circle is never reached (the egress was one straight line), so OA2 goes out
    // along its bearing to the first point the turn reaches: the chord 2 R sin(th), and a little more
    egD = Math.max(
      egRange,
      turnR > 0 ? 2 * turnR * Math.sin(rad(Math.abs(wrap(egHdg - hdg)))) * 1.02 + 0.02 * turnR : 0
    ),
    oa2 =
      oa2Mode == 'egress'
        ? oa2At
          ? { n: oa2At.n, e: oa2At.e }
          : go(relLast, egHdg, egD)
        : oa2Mode == 'target'
          ? { n: aim.o.n, e: aim.o.e }
          : null,
    V = via.filter(q => q && Math.hypot(q.n - start.n, q.e - start.e) > 1 && Math.hypot(q.n - rel.n, q.e - rel.e) > 1),
    ing = fillet([start, ...V, rel], turnR),
    segs = [
      ['ingress', ing],
      ['attack', [rel, relLast]],
      ['fall', [rel, first]],
    ];
  if (oa2Mode == 'egress') segs.push(['escape', turnR > 0 ? turnTo(relLast, hdg, oa2, turnR) : [relLast, oa2]]);
  // final: the straight run before the release, from the end of the last turn (or the start)
  const fin = ing[ing.length - 2];
  return {
    rel,
    relLast,
    start,
    via: V,
    final: Math.hypot(rel.n - fin.n, rel.e - fin.e),
    oa2,
    oa2Out: oa2Mode == 'egress' && !oa2At && egD > egRange + 1 ? egD : 0, // OA2 is farther than Egress range (ft)
    segs,
  };
}
// THE SPLIT OF A FLIGHT (1.5.0-beta.76, user 2026-12-28): the members fly together from the VRP or VIP to the PUP, the split point, then each flies to
// its section. trail and abreast: straight from the PUP to the aim (trail one after the other, abreast together); cross: the last member extends to the
// side away from its aim and turns onto a final run that crosses the runs of the others. -> the PUP: on the line from the start to the aim of #1,
// splitFt from that aim (at the start if the start is nearer)
export function splitPoint(start, aim0, splitFt) {
  const d = Math.hypot(start.n - aim0.n, start.e - aim0.e) || 1,
    f = Math.min(1, splitFt / d);
  return { n: aim0.n + (start.n - aim0.n) * f, e: aim0.e + (start.e - aim0.e) * f, atStart: splitFt >= d };
}
// CROSS_ANGLE 45° ESTIMATED: the default angle between the final run of the member that extends and the run-in of the flight (the user's picture
// of a cross, 2026-12-28: no BMS or USAF value). Its leg after the PUP (1.5.0-beta.77, user: less off and shorter than the beta.76 extension): by
// default straight to the start of its final, CROSS_FINAL (3.5 NM, ESTIMATED: 2 NM straight before the release, VIP_MIN, the fall and the turn) before
// the aim; set by the pilot as an angle off the run-in and a distance, then a turn onto the final at CROSS_ICPT (45°, ESTIMATED), not nearer the aim
// than CROSS_MIN (2.6 NM: 2 NM before the release with the fall of about 0.6 NM)
export const CROSS_ANGLE = 45;
const CROSS_FINAL = 3.5 * 6076.12,
  CROSS_MIN = 2.6 * 6076.12,
  CROSS_ICPT = 45;
const wrap = a => (((a % 360) + 540) % 360) - 180; // -180..180
// the member k of a split flight after the PUP -> {hdg (true, its attack heading), via: [the points after the start], off, dist (the leg after the PUP:
// deg off the run-in, plus to the right; ft)}; ext: this member extends (cross), with o = {hdg: its attack heading (null: CROSS_ANGLE off the run-in, to
// the side of its aim), off, dist (null: straight to the start of its final), R (the radius of the turns, ft)}
export function splitLeg(start, pup, aimO, ext, o = {}) {
  const direct = brgTo(pup, aimO);
  if (!ext) return { hdg: direct, via: [pup] };
  const hc = brgTo(start, pup),
    side = Math.sign(wrap(direct - hc)) || 1, // the side of the aim from the run-in: plus = to the right
    hdg = o.hdg != null ? o.hdg : (((hc + side * CROSS_ANGLE) % 360) + 360) % 360;
  // the turn onto the final takes R tan(turn / 2) of it (fillet): the start of the final that far back (o.R, the radius of the turns)
  const back = t => {
    const R = +o.R || 0,
      th = Math.abs(wrap(hdg - brgTo(pup, t)));
    return R > 0 ? R * Math.tan(rad(Math.min(th, 150)) / 2) : 0;
  };
  if (o.off == null || o.dist == null) {
    const t1 = go(aimO, hdg, -CROSS_FINAL),
      t0 = go(aimO, hdg, -(CROSS_FINAL + back(t1)));
    return {
      hdg,
      via: [pup, t0],
      off: Math.round(wrap(brgTo(pup, t0) - hc)),
      dist: Math.hypot(t0.n - pup.n, t0.e - pup.e),
    };
  }
  const q = go(pup, hc + o.off, o.dist),
    ux = Math.cos(rad(hdg)),
    uy = Math.sin(rad(hdg)),
    along = -((q.n - aimO.n) * ux + (q.e - aimO.e) * uy), // ft before the aim
    cross = Math.abs((q.n - aimO.n) * uy - (q.e - aimO.e) * ux),
    t = go(
      aimO,
      hdg,
      -Math.max(CROSS_MIN + (+o.R || 0) * Math.tan(rad(CROSS_ICPT) / 2), along - cross / Math.tan(rad(CROSS_ICPT)))
    );
  return { hdg, via: cross < 100 ? [pup, q] : [pup, q, t], off: o.off, dist: o.dist };
}
// the radius of a level turn at kt KTAS and G (ft): the formula of the Pop-up page (core/popup.js)
export const turnRadius = (kt, g) => (kt * 1.69) ** 2 / (32.2 * Math.max(1.1, g));
// THE TURNS OF A PATH (1.5.0-beta.77, user: one line with the turns): each corner of pts (not the ends) made an arc of radius R, smaller where the legs
// are too short (half of each leg at most); a point every 10° of turn
export function fillet(pts, R) {
  if (!(R > 0) || pts.length < 3) return pts.slice();
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1],
      b = pts[i],
      c = pts[i + 1],
      h1 = brgTo(a, b),
      h2 = brgTo(b, c),
      th = wrap(h2 - h1),
      L1 = Math.hypot(b.n - a.n, b.e - a.e),
      L2 = Math.hypot(c.n - b.n, c.e - b.e);
    if (Math.abs(th) < 1 || L1 < 1 || L2 < 1) {
      out.push(b);
      continue;
    }
    const tn = Math.tan(rad(Math.abs(th)) / 2),
      r = Math.min(R, (0.5 * Math.min(L1, L2)) / tn),
      d = r * tn,
      p0 = go(b, h1, -d),
      s = Math.sign(th),
      ctr = go(p0, h1 + s * 90, r),
      n = Math.max(2, Math.ceil(Math.abs(th) / 10));
    for (let j = 0; j <= n; j++) {
      const hh = h1 + (th * j) / n;
      out.push(go(ctr, hh - s * 90, r));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
// a turn from p0 on hdg0 toward the point tg, radius R, then straight to it -> the points (the straight line alone when tg is inside the turn)
export function turnTo(p0, hdg0, tg, R) {
  const th = wrap(brgTo(p0, tg) - hdg0);
  if (!(R > 0) || Math.abs(th) < 1) return [p0, tg];
  const s = Math.sign(th),
    ctr = go(p0, hdg0 + s * 90, R),
    dc = Math.hypot(tg.n - ctr.n, tg.e - ctr.e);
  if (dc <= R * 1.01) return [p0, tg];
  // the heading at the tangent point: the bearing from the centre to the target, turned by the angle of the tangent
  const bc = brgTo(ctr, tg),
    al = deg(Math.acos(R / dc)),
    hEnd = bc - s * al + s * 90, // the heading flown at the point the turn ends
    sweep = (((s * (hEnd - hdg0)) % 360) + 360) % 360,
    n = Math.max(2, Math.ceil(sweep / 10)),
    P = [];
  for (let j = 0; j <= n; j++) P.push(go(ctr, hdg0 + (s * (sweep * j)) / n - s * 90, R));
  P.push(tg);
  return P;
}
// the points of the path flown (no fall) every `step` ft, at `alt(k)` ft above the target, for the ground check (core/terrclear.js groundClear)
export function pathPoints(path, alt, step = 330) {
  const P = [];
  for (const [k, pts] of path.segs) {
    if (k == 'fall') continue;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i],
        L = Math.hypot(b.n - a.n, b.e - a.e),
        n = Math.max(1, Math.ceil(L / step));
      for (let j = i == 1 ? 0 : 1; j <= n; j++)
        P.push({ n: a.n + ((b.n - a.n) * j) / n, e: a.e + ((b.e - a.e) * j) / n, alt: alt(k), k });
    }
  }
  return P;
}
// THE THREATS on the path: the rings of the DTC (PPT with a range) that a leg of the path enters -> [{name, k (the first leg inside), under (the
// planned height above the target is under the lowest altitude of the threat, both AGL: an estimate over flat ground)}]; t: [{name, n, e, ringFt, min (ft AGL, or null)}], altAgl(k)
export function threatsOn(path, t, altAgl) {
  const out = [];
  for (const q of t) {
    if (!(q.ringFt > 0)) continue;
    for (const [k, pts] of path.segs) {
      if (k == 'fall') continue;
      let hit = false;
      for (let i = 1; i < pts.length && !hit; i++) {
        const a = pts[i - 1],
          b = pts[i],
          d = { n: b.n - a.n, e: b.e - a.e },
          L = d.n * d.n + d.e * d.e || 1,
          s = Math.max(0, Math.min(1, ((q.n - a.n) * d.n + (q.e - a.e) * d.e) / L));
        hit = Math.hypot(a.n + d.n * s - q.n, a.e + d.e * s - q.e) < q.ringFt;
      }
      if (hit) {
        out.push({ name: q.name, k, under: q.min != null && altAgl(k) < q.min });
        break;
      }
    }
  }
  return out;
}
// the lines of the threats and of the aim for the Checks card: [[text, red]]
export function pathChecks({ threats, aimFt, stpt }) {
  const C = [];
  for (const t of threats) {
    const leg = t.k == 'escape' ? 'The egress' : t.k == 'attack' ? 'The attack run' : 'The ingress';
    C.push(
      t.under
        ? [`${leg} enters the ring of ${t.name}, under its lowest altitude.`, false]
        : [`${leg} enters the ring of ${t.name}.`, true]
    );
  }
  // no line when the target is far from the steerpoint (1.5.0-beta.79, user): OA1 and the NAV OFFSETS give the aim (the CCRP cursor slews
  // move the aim from the steerpoint, TO 1F-16CMAM-34-1-1 4.2.2.2.1.1)
  return C;
}

// ---- beta.65: THE SPLIT FLIGHT (user, 2026-12-27): up to four members, each its own profile and section, in trail, abreast or cross (the paths of
// the members cross over the airbase, from different directions). Times are seconds from the first impact of #1; each member has its TOT, its first
// impact (`tot`, from the formation and the gap). ESTIMATED: the ground speed is the release speed (KTAS, no wind) on every leg.
export const FORMS = ['trail', 'abreast', 'cross'];
// the default profile of member k (1-3) made from the lead's for a formation: its section (the next sections of the same runway), its angle and end,
// its gap. sec: the aim indexes of the sections of the lead's runway, in order; lead: {aim, angle, fromB}
export function formMember(form, k, lead, sec) {
  const i = Math.max(0, sec.indexOf(lead.aim)),
    aim = sec.length ? sec[(i + k) % sec.length] : lead.aim;
  // the side of the lead's angle (minus = to the left, beta.69): the members keep it, so that abreast runs do not cross (beta.71)
  const sg = lead.angle < 0 ? -1 : 1;
  if (form == 'abreast') return { aim, angle: sg * Math.max(30, Math.abs(lead.angle)), fromB: lead.fromB };
  if (form == 'cross') {
    // the picture of the user: four runs from both sides at different angles, crossing over the runway
    const A = [lead.angle, sg * 45, sg * 25, sg * 60],
      B = [lead.fromB, !lead.fromB, lead.fromB, !lead.fromB];
    return { aim, angle: A[k] ?? 30, fromB: B[k] ?? lead.fromB };
  }
  return { aim, angle: lead.angle, fromB: lead.fromB };
}
// the TOT of member k: abreast all together, trail and cross one gap after the other
export const memberTot = (form, k, gap) => (form == 'abreast' ? 0 : k * (+gap || 0));
// the points of a path with their time: the aircraft at the first release at tRel, gs ft/s; the ingress before it, the attack run and the egress after
// -> [{n, e, t, alt, k}]
export function pathTimes(path, gsFps, tRel, alt, step = 330) {
  const P = pathPoints(path, alt, step),
    rel = path.rel,
    out = [];
  let acc = 0,
    prev = null;
  // the ingress: the time back from the release along its legs (VIP, turn point, release; beta.73), not the straight line
  const ing = (path.segs.find(z => z[0] == 'ingress') || [, []])[1],
    toRel = p => {
      let d = 0,
        on = false;
      for (let i = 0; i < ing.length - 1; i++) {
        const a = ing[i],
          b = ing[i + 1],
          L = Math.hypot(b.n - a.n, b.e - a.e) || 1,
          s = ((p.n - a.n) * (b.n - a.n) + (p.e - a.e) * (b.e - a.e)) / (L * L),
          off = Math.abs((p.n - a.n) * (b.e - a.e) - (p.e - a.e) * (b.n - a.n)) / L;
        if (!on && s >= -1e-6 && s <= 1 + 1e-6 && off < 1) {
          on = true;
          d += (1 - s) * L;
        } else if (on) d += L;
      }
      return on ? d : Math.hypot(rel.n - p.n, rel.e - p.e);
    };
  for (const p of P) {
    if (p.k == 'ingress') {
      out.push({ ...p, t: tRel - toRel(p) / gsFps });
      continue;
    }
    if (!prev || prev.k == 'ingress') {
      acc = Math.hypot(p.n - rel.n, p.e - rel.e);
      prev = p;
    } else {
      acc += Math.hypot(p.n - prev.n, p.e - prev.e);
      prev = p;
    }
    out.push({ ...p, t: tRel + acc / gsFps });
  }
  return out;
}
// THE CHECKS BETWEEN THE MEMBERS: M [{name, pts (pathTimes), imp: [{n, e, t}] (the impacts with their time), frag (inFrags of the bomb, or null)}]
// -> [[text, red]]: a member in the fragments of a bomb of another (as lethal.js: r from the impact, z above it, t after it), two members at the same
// place at the same time (500 ft, 3 s, ESTIMATED)
// common: the leg the members fly together as a formation, [start, PUP] (1.5.0-beta.76; beta.73: the VIP alone): on it and in the first nm after its
// end the same place is not checked (ESTIMATED: the formation spreads there)
// together (abreast, 1.5.0-beta.76): the members fly the run-in side by side at the same time, so the same place is checked from the release on
// rejoin: an egress point the members fly to together, where they rejoin: the last nm before it is not checked either (not used by the page now)
// hint (1.5.0-beta.79): what to change, added to the line of two members at the same place (the page gives it for the formation)
const PHASE = { ingress: 'run-in', attack: 'release run', escape: 'egress' };
const phaseOf = p => PHASE[p && p.k] || 'path';
export function splitChecks(M, common = null, together = false, rejoin = null, hint = '') {
  const C0 = !common ? [] : Array.isArray(common) ? common : [common],
    end = C0[C0.length - 1],
    onLeg = p => {
      if (C0.length < 2) return false;
      const [a, b] = C0,
        d = { n: b.n - a.n, e: b.e - a.e },
        L = d.n * d.n + d.e * d.e || 1,
        s = Math.max(0, Math.min(1, ((p.n - a.n) * d.n + (p.e - a.e) * d.e) / L));
      return Math.hypot(a.n + d.n * s - p.n, a.e + d.e * s - p.e) < 1000;
    },
    atVip = p => !!end && (Math.hypot(p.n - end.n, p.e - end.e) < 6076 || onLeg(p));
  const C = [];
  for (const a of M)
    for (const b of M) {
      if (a === b || !b.frag) continue;
      let hit = null,
        hp = null;
      for (const p of a.pts) {
        for (const q of b.imp) {
          const dt = p.t - q.t;
          if (dt < 0 || dt > 60) continue;
          if (b.frag(Math.hypot(p.n - q.n, p.e - q.e), p.alt, dt)) {
            hit = Math.round(dt);
            hp = p;
            break;
          }
        }
        if (hit != null) break;
      }
      // where (1.5.0-beta.79, user): the phase of the member that flies into them
      if (hit != null)
        C.push([
          `${a.name} flies into the fragments of ${b.name} on its ${phaseOf(hp)}, ${hit} s after an impact.`,
          true,
        ]);
    }
  for (let i = 0; i < M.length; i++)
    for (let j = i + 1; j < M.length; j++) {
      const a = M[i],
        b = M[j];
      const skip = p =>
          atVip(p) ||
          (together && p.k == 'ingress') ||
          (!!rejoin && p.k == 'escape' && Math.hypot(p.n - rejoin.n, p.e - rejoin.e) < 6076),
        at = (() => {
          for (const p of a.pts) {
            if (skip(p)) continue;
            const q = b.pts.find(q => !skip(q) && Math.abs(p.t - q.t) < 3 && Math.hypot(p.n - q.n, p.e - q.e) < 500);
            if (q) return [p, q];
          }
          return null;
        })();
      // where and how far apart in time (1.5.0-beta.79, user): the phase of each member, and what to change
      if (at) {
        const [p, q] = at,
          ph = phaseOf(p) == phaseOf(q) ? `on the ${phaseOf(p)}` : `(${a.name} ${phaseOf(p)}, ${b.name} ${phaseOf(q)})`,
          dt = Math.round(Math.abs(p.t - q.t));
        C.push([
          `${a.name} and ${b.name} pass the same place ${dt ? dt + ' s apart' : 'at the same time'} ${ph}.${hint ? ' ' + hint : ''}`,
          true,
        ]);
      }
    }
  return C;
}
