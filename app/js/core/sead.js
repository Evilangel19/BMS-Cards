// @ts-check
// SEAD: HARM shots that protect the flights of a package. Pure maths on the campaign waypoints (x east, y north in km; arr, dep in ms) and the SAM list
// (x, y, rng in km), the same rings as the WEZ exposure time of the map. For each SAM crossed by a protected flight: when the flight enters the ring, when
// it is at k (85%) of the radius from the SAM (the HARM must be there then: the SAM needs time to lock and shoot), and where the SEAD flight is when it
// has to launch (impact time - time of flight, worked out again from where it is then). The times come from the flight plan; a steerpoint without a
// time gets one at 9 nm/min (Mach 0.9) from the last timed one. The shots are shared among the aircraft of the SEAD flight: Priority (the first threat
// reached to the lead, the next to #2 ...) or Azimuth (from left to right as seen from the SEAD flight), as many as each aircraft has HARMs.
// What comes first (user, 2026-12-23), the same in POS and in HAD: one HARM for each SAM before the second ones, in time order. In each ring the first HARM is
// for the flight that is the first at k: a protected one, or yours (in the campaigns of BMS most of them: the SEAD flight flies 2 minutes ahead of its package,
// 4 with a DEAD package); then the HARM for the package comes after it, when one is left. The impact at that time comes first, also when your flight launches
// inside the ring (Dash-34 4.2.5.1.5.5: the impact planned for the time a friendly aircraft enters the envelope of the SAM; 4.2.5.1.8.2: in HAD the HARM is
// fired in POS mode at the position the pod gives). A launch is valid only in range, at MIN_LAUNCH_NM or more
// and with the SAM ahead of the 3-9 line: else the nearest valid time. All the HARMs are used (user, 2026-12-23): a second hit on every SAM, then a third ..., the
// impacts on one SAM MIN_IMPACT_S or more apart.
// The three states of the time inside a ring (user, 2026-12-23): covered from the launch to the impact (not the glide after it); presumed hit after an impact
// with the radar on (not a sure hit, Training Manual 12.3: a radar that goes silent makes a HARM miss, some SAMs shoot it down), never for a SAM with a radar on
// each launcher (a HARM stops one of them); not covered, the rest.
import { legIn, joinIv } from './wez.js';

const KM_NM = 1.852;
export const BACKUP_NM_MIN = 9;
const brg = (dx, dy) => ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
const rel = a => ((((a + 180) % 360) + 360) % 360) - 180;

/** the timed waypoints up to the first landing: {x, y, z, arr, dep, act, n (number of the steerpoint), est (time from the 9 nm/min rule)} */
export function timed(wps) {
  const W = wps || [],
    end = W.findIndex((p, i) => i > 0 && p.act == 7),
    w = (end > 0 ? W.slice(0, end + 1) : W).map((p, i) => ({ ...p, n: i + 1, est: false }));
  for (let i = 1; i < w.length; i++) {
    const a = w[i - 1],
      b = w[i];
    if (!(b.arr > 0) && a.arr > 0) {
      b.arr = (a.dep > a.arr ? a.dep : a.arr) + (Math.hypot(b.x - a.x, b.y - a.y) / KM_NM / BACKUP_NM_MIN) * 60000;
      b.est = true;
    }
  }
  return w.filter(p => p.arr > 0);
}
const dep = p => (p.dep > p.arr ? p.dep : p.arr);
/** where a flight is at time t (ms): {x, y, hdg, altFt, gsKt, leg (number of the steerpoint it comes from), from (nm from it)}, null when it is not flying then */
export function posAt(w, t) {
  if (!w.length || t < w[0].arr || t > dep(w[w.length - 1])) return null;
  for (let i = 0; i < w.length; i++) {
    const a = w[i],
      b = w[i + 1];
    if (t <= dep(a)) {
      return {
        x: a.x,
        y: a.y,
        hdg: b ? brg(b.x - a.x, b.y - a.y) : 0,
        altFt: Math.round(a.z * 10),
        gsKt: 0,
        leg: a.n,
        from: 0,
      };
    }
    if (b && t <= b.arr) {
      const t0 = dep(a),
        k = b.arr > t0 ? (t - t0) / (b.arr - t0) : 0,
        km = Math.hypot(b.x - a.x, b.y - a.y);
      return {
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        hdg: brg(b.x - a.x, b.y - a.y),
        altFt: Math.round((a.z + (b.z - a.z) * k) * 10),
        gsKt: b.arr > t0 ? Math.round(km / KM_NM / ((b.arr - t0) / 3600000)) : 0,
        leg: a.n,
        from: (km * k) / KM_NM,
      };
    }
  }
  return null;
}
/** the times [t0, t1] the flight is inside the circle (cx, cy, r km), joined */
export function inside(w, cx, cy, r) {
  const iv = [];
  for (let k = 0; k < w.length; k++) {
    const a = w[k],
      d = dep(a);
    if (d > a.arr && Math.hypot(a.x - cx, a.y - cy) <= r) iv.push([a.arr, d]);
    const b = w[k + 1];
    if (b && b.arr > d) iv.push(legIn(a, b, d, b.arr, cx, cy, r));
  }
  return joinIv(iv);
}
/** the time of the closest point of the flight to (cx, cy) inside [t0, t1] */
function closest(w, cx, cy, t0, t1) {
  let best = null,
    bd = Infinity;
  for (let t = t0; t <= t1; t += 1000) {
    const p = posAt(w, t);
    if (!p) continue;
    const d = Math.hypot(p.x - cx, p.y - cy);
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}
export const seatLabels = n =>
  n >= 4
    ? ['#1 LEAD', '#2', '#3 ELEMENT', '#4']
    : n == 3
      ? ['#1 LEAD', '#2', '#3']
      : n == 2
        ? ['#1 LEAD', '#2']
        : ['#1'];

// POS: the HARM flies to a steerpoint (of the flight plan or a PPT) and opens its seeker before it (EOM 8 nm, PB 13, RUK 30: airmissile HARM_SUB), narrow
// (EOM) or wide (PB, RUK). The SAM must be in what the seeker sees there: taken as a circle round the steerpoint, the seeker-on distance x the tangent of
// half the field of view (narrow 10 deg, wide 30 deg): EOM 1.4 nm, PB 7.5, RUK 17.3 (an estimate)
export const POS_AREA = {
  EOM: 8 * Math.tan((10 * Math.PI) / 180),
  PB: 13 * Math.tan((30 * Math.PI) / 180),
  RUK: 30 * Math.tan((30 * Math.PI) / 180),
};
export const MIN_GAP_S = 8; // the least time between two launches of one aircraft
// the least time between two impacts on one SAM (user, 2026-12-23): the example of the Training Manual 12.1, 4 HARMs for 1 minute, an impact every 15 s
export const MIN_IMPACT_S = 15;
// the least range of a launch, from the SAM and from the aim. An estimate (user, 2026-12-23): the files of BMS give no min range for the AGM-88
export const MIN_LAUNCH_NM = 5;
const NON_ACT = new Set([0, 1, 2, 3, 4, 7, 8]); // nav, takeoff, push, split, refuel, land, holding: not the task of the flight
/** the task of a flight: the first steerpoint with an action (strike, CAS, CAP, ...) and how long it stays (the steerpoints with an action that follow
 * it, the time on station): {n, x, y, t0, t1, loiter} or null */
export function taskOf(wps) {
  const w = timed(wps),
    i = w.findIndex((p, k) => k > 0 && !NON_ACT.has(p.act));
  if (i < 0) return null;
  let j = i;
  while (j + 1 < w.length && !NON_ACT.has(w[j + 1].act)) j++;
  const t0 = w[i].arr,
    t1 = Math.max(dep(w[j]), w[j].arr);
  return { n: w[i].n, n1: w[j].n, x: w[i].x, y: w[i].y, x1: w[j].x, y1: w[j].y, t0, t1, loiter: t1 - t0 > 60000 };
}
// the times to cover joined: [t0, t1, ingress]; overlapping ones are one (ingress if either is)
function joinNeed(v) {
  const o = [];
  v.filter(z => z[1] > z[0])
    .sort((a, b) => a[0] - b[0])
    .forEach(z => {
      const l = o[o.length - 1];
      if (l && z[0] <= l[1]) {
        l[1] = Math.max(l[1], z[1]);
        l[2] = l[2] || z[2];
      } else o.push([z[0], z[1], z[2]]);
    });
  return o;
}
// the parts of [t0, t1] not covered by the intervals iv
function uncovered(t0, t1, iv) {
  const o = [];
  let t = t0;
  iv.slice()
    .sort((a, b) => a[0] - b[0])
    .forEach(([a, b]) => {
      if (a > t) o.push([t, Math.min(a, t1)]);
      t = Math.max(t, b);
    });
  if (t < t1) o.push([t, t1]);
  return o.filter(z => z[1] - z[0] > 1000);
}

/**
 * @param {object} o
 * @param {{key:string,name:string,wps:any[]}[]} o.prot the protected flights
 * @param {{wps:any[],n:number,harms:number[]}} o.sead the SEAD flight: its waypoints, its aircraft, the HARMs of each
 * @param {{id:string,x:number,y:number,rng:number,name:string,code:number|null}[]} o.sams the SAMs that count (enemy, spotted, radar alive)
 * @param {number} [o.k] where the first HARM must arrive, a share of the ring radius from the SAM (0.85)
 * @param {'prio'|'az'} [o.sort]
 * @param {'pos'|'had'} [o.mode] POS: to a steerpoint (flight plan or PPT); HAD: to the position of the SAM that the HTS pod gives. The times are the same
 * @param {'EOM'|'PB'|'RUK'} [o.sub]
 * @param {{n:number,x:number,y:number,ppt?:boolean}[]} [o.refs] the steerpoints for POS: the flight plan and the PPTs of the DTC
 * @param {Object<string,number>} [o.ref] a steerpoint chosen by hand for a SAM (POS)
 * @param {Object<string,number>} [o.seat] seats chosen by hand (shot key -> 0..3; a SAM's first shot: its id, the next ones id#2, id#3...)
 * @param {Object<string,boolean>} [o.skip] the SAMs not to shoot
 * @param {any[][]} [o.act] the waypoints of every flight of the package (yours too): the SAM radiates while any of them is inside its ring
 * @param {(p:{x:number,y:number,altFt:number,gsKt:number}, aim:{x:number,y:number}, d:number) => {rTh:number, rMax:number, vm:number}} o.shot the HARM range
 *   at that aim (nm), its max range (nm) and mean speed (nm/s) from there
 */
export function seadPlan(o) {
  const k = o.k || 0.85,
    W = timed(o.sead.wps),
    mode = o.mode == 'had' ? 'had' : 'pos',
    sub = POS_AREA[o.sub] ? o.sub : 'EOM',
    area = POS_AREA[sub],
    est = W.some(p => p.est) || o.prot.some(f => timed(f.wps).some(p => p.est)),
    task = Object.fromEntries(o.prot.map(f => [f.key, taskOf(f.wps)])),
    rows = [];
  // the SAM radiates while any flight of the package is inside its ring (the protected ones, yours, the others): o.act
  const actW = (o.act || []).map(timed);
  o.sams.forEach(s => {
    if (!(s.rng > 0)) return;
    let best = null;
    const by = [],
      all = [];
    o.prot.forEach(f => {
      const w = timed(f.wps),
        iv = inside(w, s.x, s.y, s.rng).filter(v => v[1] - v[0] >= 1000);
      if (!iv.length) return;
      by.push(f.name);
      all.push(...iv.map(v => [...v, f.key]));
      const v = iv[0],
        e = inside(w, s.x, s.y, s.rng * k).find(z => z[0] >= v[0] - 1 && z[0] <= v[1]),
        t85 = e ? e[0] : closest(w, s.x, s.y, v[0], v[1]);
      if (t85 == null) return;
      if (!best || t85 < best.t85) {
        const p = posAt(w, t85);
        best = {
          flight: f.name,
          key: f.key,
          tin: v[0],
          tout: v[1],
          ms: iv.reduce((a, z) => a + z[1] - z[0], 0),
          t85,
          p85: p ? { x: p.x, y: p.y } : { x: s.x, y: s.y },
          deep: !e,
        };
      }
    });
    if (!best) return;
    // the time to cover: all the time a protected flight is inside the ring (from its entry); ingress until the task of that flight is done, egress after
    // own: when your flight is at k of the ring, if it gets there before the protected ones (the SAM shoots at you first)
    const w85 = inside(W, s.x, s.y, s.rng * k)[0],
      own = w85 && w85[0] < best.t85 - 1000 ? w85[0] : null,
      need = joinNeed(all.map(([a, b, key]) => [a, b, !task[key] || a <= task[key].t1])),
      on = joinIv([...all.map(v => [v[0], v[1]]), ...actW.flatMap(w => inside(w, s.x, s.y, s.rng))]),
      tk = task[best.key];
    rows.push({ id: s.id, sam: s, by, own, ...best, iv: all, need, on, task: tk, tEnd: tk ? tk.t1 : null, shots: [] });
  });
  rows.sort((a, b) => a.t85 - b.t85);
  const act = rows.filter(r => !(o.skip && o.skip[r.id]));
  if (o.sort == 'az')
    act.forEach(r => {
      const p = posAt(W, r.t85 - 60000) || posAt(W, W.length ? W[0].arr : 0);
      r.az = p ? rel(brg(r.sam.x - p.x, r.sam.y - p.y) - p.hdg) : 0;
    });
  const ord = o.sort == 'az' ? act.slice().sort((a, b) => a.az - b.az) : act,
    n = Math.max(1, Math.min(4, o.sead.n || 1)),
    H = o.sead.harms && o.sead.harms.some(h => h > 0) ? o.sead.harms.slice(0, n) : null,
    left = Array.from({ length: n }, (_, i) => (H ? H[i] || 0 : 1)), // no AGM-88 in the loadout: one shot each
    shots = [];
  // the steerpoint of a SAM for POS: chosen by hand, else the PPT on it, else the nearest steerpoint of the flight plan that has it in the seeker's area
  const refs = o.refs || [],
    dNm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / KM_NM,
    refFor = r => {
      if (mode != 'pos') return null;
      const h = o.ref && o.ref[r.id] != null ? refs.find(z => z.n == o.ref[r.id]) : null;
      if (h) return { ...h, hand: true, d: dNm(h, r.sam), inArea: dNm(h, r.sam) <= area };
      const p = refs.filter(z => z.ppt && dNm(z, r.sam) < 0.3)[0];
      if (p) return { ...p, d: dNm(p, r.sam), inArea: true };
      const f = refs
        .filter(z => !z.ppt)
        .map(z => ({ ...z, d: dNm(z, r.sam) }))
        .sort((a, b) => a.d - b.d)[0];
      return f ? { ...f, inArea: f.d <= area } : null;
    };
  ord.forEach(r => (r.ref = refFor(r)));
  // the aim of the shots of a SAM: in POS its steerpoint when the seeker finds the SAM from there, else the SAM (its PPT, to add; HAD: the position of the pod)
  const aimOf = r => (mode == 'pos' && r.ref && r.ref.inArea ? r.ref : r.sam);
  // a shot of a SAM for an impact time: the seat (by hand, else the next one with a HARM and 8 s from its other launches), the launch, its cover
  const seatOk = (q, tl) =>
    left[q] > 0 && !shots.some(z => z.seat === q && z.launch && Math.abs(z.launch.t - tl) < MIN_GAP_S * 1000);
  let ptr = 0;
  // the time (ms) a window adds to the cover of what the protected flights need of a SAM
  function gain(r, a, b) {
    return r.need.reduce((g, [t0, t1]) => {
      const u0 = Math.max(a, t0),
        u1 = Math.min(b, t1);
      return u1 <= u0 ? g : g + uncovered(u0, u1, cov(r)).reduce((x, [p, q]) => x + q - p, 0);
    }, 0);
  }
  // the radar of a SAM on at a time; a launch that can be flown: in range, not too close, the SAM ahead of the 3-9 line; an impact apart from the others
  const radarOn = (r, t) => r.on.some(v => t >= v[0] - 1 && t <= v[1] + 1),
    valid = L => !L.off && L.ok && !L.behind && !L.close,
    apart = (r, t) => r.shots.every(z => Math.abs(z.imp - t) >= MIN_IMPACT_S * 1000);
  const endOf = r => Math.max(...r.need.map(v => v[1]));
  // kind: 'pkg' the first HARM of a SAM, 'next' a protected flight in its ring again (both: the impact at k of the ring comes first), 'own' for your
  // flight, 'gap' one more hit, on a part not covered when there is one
  function addShot(r, imp0, kind, before) {
    let imp = imp0;
    const nk = r.shots.filter(z => z.kind != 'own').length, // the key of the own one apart: a seat chosen by hand keeps its shot
      key = kind == 'own' ? r.id + '#own' : nk ? r.id + '#' + (nk + 1) : r.id,
      aim = aimOf(r),
      m = o.seat && o.seat[key];
    let L = launchFor(W, { ...r, t85: imp, sam: { ...r.sam, x: aim.x, y: aim.y } }, o.shot, o.sams, r.sam);
    // the SAM behind the 3-9 line, out of range or too close at that time, or another impact on it then: the nearest time with a launch that is valid, the SAM on at the impact
    const end = endOf(r), // for the package: before the last protected flight leaves the ring
      own1 = kind == 'pkg' && r.shots.find(z => z.kind == 'own'), // the HARM for the package after the one for your flight
      after = r.shots.length && !before ? Math.min(...(own1 ? [own1] : r.shots).map(z => z.imp)) : -Infinity, // the first HARM of a SAM stays the first (before: no launch is left after it)
      free = t => m != null || !left.some(q => q > 0) || left.some((_, q) => seatOk(q, t)), // an aircraft 8 s from its other launches
      useful = t => radarOn(r, t) && apart(r, t) && (kind == 'own' || t < end - 1000) && t > after;
    if (!valid(L) || !useful(imp)) {
      const N = nearValid(W, r, aim, L.t, o.shot, o.sams, useful, free);
      if (!N) {
        r.noShot = !r.shots.length;
        return null;
      }
      // an extra HARM moved to a time already covered, or when no protected flight is in the ring: kept for another SAM
      if ((kind == 'gap' || kind == 'next') && gain(r, N.t, N.imp) < 1000) return null;
      L = { ...N, near: Math.round((N.imp - imp0) / 1000) };
      imp = N.imp;
    }
    // a launch inside the ring of its SAM: the other choice is the last launch before your flight enters it, the impact earlier (still while the SAM is
    // on, or the HARM finds it off). o.outside (Launch outside the rings): taken whenever there is one. Else only for a part not covered, when it covers
    // as much as the one inside; the impact for a protected flight at k of the ring does not move
    if (L.margin < 0) {
      const onAt = r.on.find(v => imp >= v[0] - 1 && imp <= v[1] + 1),
        E = earlierOut(W, aim, r.sam, L.t, onAt ? onAt[0] : imp, o.shot, o.sams);
      if (E && !E.behind && apart(r, E.imp) && E.imp > after) {
        const gE = gain(r, E.t, E.imp),
          gL = gain(r, L.t, imp);
        if (o.outside || (kind == 'gap' && gE > 0 && gE >= gL)) {
          L = { ...E, moved: Math.round((L.t - E.t) / 1000), useless: kind != 'own' && gE <= 0 };
          imp = E.imp;
        } else L = { ...L, inside: true };
      }
    }
    let s = -1;
    if (m != null && m >= 0 && m < n) s = m;
    else {
      // Azimuth: the SAMs left of your route to #1 (and #3), right to #2 (and #4), all the HARMs of a SAM to the same aircraft when it can; Priority:
      // the next aircraft with a HARM
      const az = o.sort == 'az' && n > 1,
        same = az && r.shots.length ? [r.shots[0].seat] : [],
        side = az ? [...Array(n).keys()].filter(q => q % 2 == (r.az > 0 ? 1 : 0)) : [],
        pool = [...same, ...side, ...[...Array(n).keys()].map(j => (ptr + j) % n)];
      for (const q of pool)
        if (seatOk(q, L.t)) {
          s = q;
          break;
        }
    }
    if (s < 0) return null;
    const hand = m != null && s === m;
    if (left[s] > 0) left[s]--;
    if (!hand) ptr = s + 1;
    const z = {
      key,
      kind,
      id: r.id,
      sam: r.sam,
      aim: { x: aim.x, y: aim.y }, // where the HARM flies to: the steerpoint, or the SAM
      k: r.shots.length + 1,
      seat: s,
      hand,
      imp,
      from: L.t, // it covers from its launch to its impact
      cover: imp,
      launch: L,
      ref: r.ref,
      mode,
    };
    r.shots.push(z);
    shots.push(z);
    return z;
  }
  const cov = r => r.shots.map(z => [z.from, z.cover]),
    airAt = (r, t) => r.shots.find(z => z.from <= t && z.cover > t); // the HARM in the air for a SAM at a time
  // the first impact on a SAM with its radar on: presumed hit from then (not a SAM with a radar on each launcher: a HARM stops one of them)
  const hitOf = r => {
    if (r.sam.telar >= 0) return null;
    const v = r.shots.filter(z => radarOn(r, z.imp)).map(z => z.imp);
    return v.length ? Math.min(...v) : null;
  };
  const tries = (r, t, kind) => {
    if (addShot(r, t, kind)) return true;
    for (const i of [-1, 1, -2, 2, -3, 3, -4, 4])
      if (left.some(q => q > 0) && addShot(r, t + i * MIN_GAP_S * 1000, kind)) return true;
    return false;
  };
  // 1) one HARM for each SAM, for the flight that is the first at k of its ring (yours or a protected one), the ring reached first gets it first
  const first = r => (r.own != null ? r.own : r.t85),
    seq = o.sort == 'az' ? ord : ord.slice().sort((a, b) => first(a) - first(b));
  seq.forEach(r => {
    if (!tries(r, first(r), r.own != null ? 'own' : 'pkg')) r.noHarm = !r.noShot;
  });
  // 2) the HARMs left, all of them: the SAMs with the fewest hits first (a second hit on every SAM, then a third ...). Among these: the one that waits for
  // the HARM of the package (your flight was the first), then the SAMs that are open, then the presumed hit, in the order above
  const pkgDue = r => r.own != null && !r.shots.some(z => z.kind == 'pkg'),
    done = new Set();
  while (left.some(q => q > 0)) {
    const c = seq.filter(r => r.shots.length && !done.has(r.id)),
      m = Math.min(...c.map(r => r.shots.length)),
      rank = r => (pkgDue(r) ? 0 : hitOf(r) == null ? 1 : 2),
      r = c.filter(z => z.shots.length == m).sort((a, b) => rank(a) - rank(b) || (rank(a) == 0 ? a.t85 - b.t85 : 0))[0];
    if (!r) break;
    if (!again(r)) done.add(r.id);
  }
  // one more HARM on a SAM: for the package after yours; when a protected flight comes inside the ring again (the way back, another flight); on a part not
  // covered; else at any time it can be launched and arrive. False when there is none
  function again(r) {
    if (pkgDue(r) && !airAt(r, r.t85) && tries(r, r.t85, 'pkg')) return true;
    const seen = (r.seen = r.seen || new Set());
    for (const v of r.need.slice(1)) {
      if (seen.has(v[0])) continue;
      seen.add(v[0]);
      if (!airAt(r, v[0]) && addShot(r, v[0], 'next')) return true;
    }
    return onGap(r) || spare(r);
  }
  // the parts not covered after the first impact, ingress first, the earliest first; the HARM launched when the part begins (its time of flight after it)
  // and arriving while the SAM is on
  function onGap(r) {
    const tof = (r.shots[r.shots.length - 1].launch.tof || 45) * 1000,
      first1 = Math.min(...r.shots.map(z => z.imp)),
      aim = aimOf(r),
      parts = r.need
        .flatMap(([a, b, ing]) => uncovered(Math.max(a, first1), b, cov(r)).map(([u0, u1]) => ({ a, u0, u1, ing })))
        .sort((x, y) => Number(!!y.ing) - Number(!!x.ing) || x.u0 - y.u0);
    for (const { a, u0, u1 } of parts) {
      const onAt = r.on.find(v => u0 >= v[0] - 1 && u0 <= v[1]),
        hi = Math.max(a, Math.min(u1, onAt ? onAt[1] : u1));
      // the launch at the start of the part: the impact moved by the difference (its time of flight changes with the range), a few rounds
      let t = Math.min(hi, u0 + tof),
        Lt = null;
      for (let i = 0; i < 4; i++) {
        const L = launchFor(W, { ...r, t85: t, sam: { ...r.sam, x: aim.x, y: aim.y } }, o.shot, o.sams, r.sam);
        Lt = L.off ? null : L.t;
        if (L.off || Math.abs(L.t - u0) < 1500) break;
        t = Math.min(hi, Math.max(a, t - (L.t - u0)));
      }
      if (Lt != null && Lt < u1 - 1000 && addShot(r, t, 'gap')) return true;
    }
    return false;
  }
  // any launch that is left: after the first impact (before it only when there is no other), the one that covers the most, then a protected flight in the ring at the impact, then from outside the ring, then the earliest
  function spare(r) {
    const aim = aimOf(r),
      end = endOf(r) - 1000,
      first1 = Math.min(...r.shots.map(z => z.imp));
    if (!r.can) {
      r.can = [];
      for (const [a, b] of r.on)
        for (let t = a; t <= Math.min(b, end); t += 3000) {
          const L = launchFor(W, { ...r, t85: t, sam: { ...r.sam, x: aim.x, y: aim.y } }, o.shot, o.sams, r.sam);
          if (valid(L)) r.can.push({ t, tl: L.t, out: L.margin >= 0, in: r.need.some(v => t >= v[0] && t <= v[1]) });
        }
    }
    const v = r.can
      .filter(c => apart(r, c.t) && left.some((_, q) => seatOk(q, c.tl)))
      .map(c => ({ ...c, late: c.t > first1, g: gain(r, c.tl, c.t) }))
      .sort(
        (x, y) =>
          Number(y.late) - Number(x.late) ||
          y.g - x.g ||
          Number(y.in) - Number(x.in) ||
          Number(y.out) - Number(x.out) ||
          x.t - y.t
      );
    return v.some(c => !!addShot(r, c.t, 'gap', !c.late));
  }
  // the shots of a SAM numbered in the order they arrive, the one for your flight 0 (their keys stay: a seat chosen by hand keeps its shot); ownBy: the
  // HARM for your flight where it is the first at k, or another one in the air then (null: none)
  rows.forEach(r => {
    delete r.can; // the work lists of the plan
    delete r.seen;
    let i = 0;
    r.shots.sort((a, b) => a.imp - b.imp);
    r.shots.forEach(z => (z.k = z.kind == 'own' ? 0 : ++i));
    r.ownBy = r.own != null ? r.shots.find(z => z.kind == 'own') || airAt(r, r.own) || null : null;
  });
  // what stays uncovered of each SAM, ingress and egress
  // a SAM with no HARM left for it: all of its time (it counted as covered before 1.5.0-beta.22); a SAM left out by the pilot: none
  rows.forEach(r => {
    r.gaps =
      o.skip && o.skip[r.id]
        ? []
        : r.need.flatMap(([a, b, ing]) => uncovered(a, b, cov(r)).map(([u0, u1]) => ({ t0: u0, t1: u1, ing })));
    // presumed hit: what is not covered after the first impact
    r.hitAt = hitOf(r);
    r.hit = [];
    if (r.hitAt != null) {
      r.hit = r.gaps.filter(g => g.t1 > r.hitAt).map(g => [Math.max(g.t0, r.hitAt), g.t1]);
      r.gaps = r.gaps.filter(g => g.t0 < r.hitAt).map(g => ({ ...g, t1: Math.min(g.t1, r.hitAt) }));
    }
    const T = r.need.reduce((x, v) => x + v[1] - v[0], 0);
    r.hitMs = r.hit.reduce((x, v) => x + v[1] - v[0], 0);
    r.openMs = r.gaps.reduce((x, g) => x + g.t1 - g.t0, 0);
    r.covMs = o.skip && o.skip[r.id] ? 0 : Math.max(0, T - r.hitMs - r.openMs);
  });
  shots.sort((a, b) => a.launch.t - b.launch.t);
  const L = seatLabels(n);
  return {
    rows,
    shots,
    est,
    mode,
    sub,
    area,
    task,
    seats: L.slice(0, n).map((l, i) => ({
      i,
      label: l,
      harms: H ? H[i] || 0 : null,
      used: shots.filter(z => z.seat === i).length,
    })),
    noLoadout: !H,
  };
}
// the launch for the impact at r.t85 at the aim point (r.sam: the SAM or, in POS, its steerpoint): the time of flight comes from the range from where
// the SEAD flight is then (a few rounds until it settles). sam0: the SAM itself (its ring, the margin)
function launchFor(W, r, shot, sams, sam0) {
  const s = r.sam,
    at = t => {
      const p = posAt(W, t);
      if (!p) return null;
      const d = Math.hypot(p.x - s.x, p.y - s.y) / KM_NM,
        h = shot(p, s, d);
      return { p, d, h };
    };
  let tof = 60,
    q = null;
  for (let i = 0; i < 8; i++) {
    q = at(r.t85 - tof * 1000);
    if (!q) break;
    const nt = q.d / q.h.vm;
    if (Math.abs(nt - tof) < 0.3) {
      tof = nt;
      break;
    }
    tof = nt;
  }
  const t = r.t85 - tof * 1000;
  q = at(t);
  if (!q) return { t, off: true };
  const ok = q.d <= q.h.rTh,
    S0 = sam0 || s;
  return {
    t,
    x: q.p.x,
    y: q.p.y,
    hdg: q.p.hdg,
    brg: brg(s.x - q.p.x, s.y - q.p.y),
    altFt: q.p.altFt,
    gsKt: q.p.gsKt,
    leg: q.p.leg,
    from: q.p.from,
    d: q.d,
    tof: Math.round(tof),
    rTh: q.h.rTh,
    rMax: q.h.rMax,
    vm: q.h.vm,
    ok,
    behind: behind(q.p.hdg, brg(S0.x - q.p.x, S0.y - q.p.y)),
    close: tooClose(q.p, q.d, S0),
    margin: Math.hypot(q.p.x - S0.x, q.p.y - S0.y) / KM_NM - S0.rng / KM_NM, // nm outside the SAM's ring (negative: inside)
    rings: sams.filter(z => z.id !== S0.id && Math.hypot(z.x - q.p.x, z.y - q.p.y) < z.rng).map(z => z.name),
  };
}
// the SAM behind the 3-9 line of your flight: more than 90 degrees from its heading
const behind = (hdg, b) => Math.abs(rel(b - hdg)) > 90;
// a launch at less than MIN_LAUNCH_NM from the SAM or from the aim (d nm)
const tooClose = (p, d, sam) => Math.min(d, Math.hypot(p.x - sam.x, p.y - sam.y) / KM_NM) < MIN_LAUNCH_NM;
// the launch nearest in time to t that is valid: in range, not too close, the SAM ahead of the 3-9 line, its radar on at the impact
function nearValid(W, r, aim, t, shot, sams, onAt, free) {
  for (let dt = 0; dt <= 1200000; dt += 2000)
    for (const sg of dt ? [-1, 1] : [1]) {
      const p = posAt(W, t + sg * dt);
      if (!p) continue;
      const d = Math.hypot(p.x - aim.x, p.y - aim.y) / KM_NM,
        h = shot(p, aim, d),
        imp = t + sg * dt + (d / h.vm) * 1000;
      if (d > h.rTh || tooClose(p, d, r.sam) || behind(p.hdg, brg(r.sam.x - p.x, r.sam.y - p.y)) || !onAt(imp))
        continue;
      const L = launchFor(W, { ...r, t85: imp, sam: { ...r.sam, x: aim.x, y: aim.y } }, shot, sams, r.sam);
      if (!L.off && L.ok && !L.behind && !L.close && free(L.t)) return { ...L, imp };
    }
  return null;
}
// a launch inside the ring of its SAM (sam0): back along your route, the last time you are still outside it (0.5 nm) and in HARM range of the aim,
// the HARM arriving not before t0 (the SAM on). The launch as launchFor gives it, with its impact; null when there is none in 10 minutes
function earlierOut(W, aim, sam0, t, t0, shot, sams) {
  for (let dt = 2000; dt <= 600000; dt += 2000) {
    const p = posAt(W, t - dt);
    if (!p) return null;
    if (Math.hypot(p.x - sam0.x, p.y - sam0.y) / KM_NM < sam0.rng / KM_NM + 0.5) continue;
    const d = Math.hypot(p.x - aim.x, p.y - aim.y) / KM_NM;
    if (tooClose(p, d, sam0)) continue;
    const h = shot(p, aim, d);
    if (d > h.rTh) return null; // farther back is farther away
    const tl = t - dt,
      imp = tl + (d / h.vm) * 1000;
    if (imp < t0) return null;
    return {
      t: tl,
      imp,
      x: p.x,
      y: p.y,
      hdg: p.hdg,
      brg: brg(aim.x - p.x, aim.y - p.y),
      altFt: p.altFt,
      gsKt: p.gsKt,
      leg: p.leg,
      from: p.from,
      d,
      tof: Math.round(d / h.vm),
      rTh: h.rTh,
      rMax: h.rMax,
      vm: h.vm,
      ok: true,
      behind: behind(p.hdg, brg(sam0.x - p.x, sam0.y - p.y)),
      margin: Math.hypot(p.x - sam0.x, p.y - sam0.y) / KM_NM - sam0.rng / KM_NM,
      rings: sams.filter(z => z.id !== sam0.id && Math.hypot(z.x - p.x, z.y - p.y) < z.rng).map(z => z.name),
    };
  }
  return null;
}
