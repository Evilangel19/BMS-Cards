// @ts-check
// Weather page > Vertical profile (1.4.0-beta.80): the weather along the route of the flight, at the time the flight passes each point.
// Pure module: profileData() samples the route, profileSvg() draws it as an SVG string, profileAt() finds the sample under the pointer.
// Sources: the weather maps of the hours (fmap: condition, cumulus base and density, tower and shower cumulus, fog end, temperature, pressure, the
// 10 wind layers, the contrail altitude of each condition in the header); the Sun and the Moon from rules/ephemerides.js skyAt.
// The maps give the base of the cumulus, not their tops: the clouds fade upwards from the base. The 0 °C line is an estimate: the surface
// temperature less 2 °C every 1 000 ft (the lapse rate of the ICAO standard atmosphere, ICAO Doc 7488).
import { WX_ALT, WX_COND } from '../parsers/fmap.js';

const NM = 1.852,
  STEP_NM = 2, // one sample every 2 NM of the route
  MAX_N = 400,
  LAPSE = 2, // °C per 1 000 ft (ICAO standard atmosphere)
  SUN_H = -0.833, // a sunrise or a sunset: the upper limb on the horizon with refraction (as rules/ephemerides.js)
  MOON_H = 0.125, // a moonrise or a moonset (as rules/ephemerides.js)
  CIV_H = -6, // civil twilight: the centre of the Sun 6 deg under the horizon (the twilight of the VFR rules; 1.4.0-beta.81)
  LOW_VIS = 30, // km: the visibility band near the ground starts here
  IMC_VIS = 5; // km: under it the band is red: under the VMC visibility below 10 000 ft (ICAO Annex 2, Table 3-1; 1.4.0-beta.82)
export const WIND_LV = [1, 2, 3, 4, 5, 6]; // the wind layers drawn over each steerpoint: 3 000 to 24 000 ft
export const COND_COL = ['#5ec8ff', '#4cc38a', '#e8c547', '#e5484d']; // Sunny, Fair, Poor, Inclement (as the weather map)
// a target or an action point: any action but take-off, nav, push, split, refuel, land, holding (as core/flight.js actName)
export const TGT = a => ![0, 1, 2, 3, 4, 7, 8].includes(a);

/**
 * The samples of the route.
 * @param {{wps: any[], labels?: string[]}} fl the flight (wps: x, y km; arr, dep ms; z in tens of feet; act)
 * @param {(ms: number) => any} at the weather map of a time (fmap)
 * @param {((x: number, y: number, ms: number) => any) | null} sky the Sun and the Moon of a place and time (skyAt), or null
 */
export function profileData(fl, at, sky) {
  if (!fl || !fl.wps) return null;
  const end = fl.wps.findIndex((p, i) => i > 0 && p.act == 7),
    wps = fl.wps.slice(0, end > 0 ? end + 1 : fl.wps.length).filter(p => p.arr || p.dep);
  if (wps.length < 2) return null;
  const tm = p => p.arr || p.dep,
    legs = wps.slice(1).map((b, i) => Math.hypot(b.x - wps[i].x, b.y - wps[i].y) / NM),
    total = legs.reduce((a, b) => a + b, 0),
    step = Math.max(STEP_NM, total / MAX_N),
    S = [],
    WP = [],
    sample = (x, y, t, alt, d) => {
      const W = at(t);
      if (!W) return;
      const c = W.at(x, y, 0),
        k = Math.min(3, Math.max(0, c.cond)),
        prof = W.profile(x, y),
        s = sky ? sky(x, y, t) : null;
      S.push({
        d,
        t,
        x,
        y,
        alt,
        cond: k,
        cu: c.cu,
        dens: c.dens,
        tcu: !!c.tcu,
        shower: !!c.shower,
        fog: c.fogEnd,
        fogZ: c.fogZ,
        T: c.t,
        p: c.p,
        wind: prof.map(q => [q.hdg, q.spd]),
        con: W.hdr && W.hdr.contrail ? W.hdr.contrail[k] : null,
        sun: s ? s.sun : null,
        moon: s ? s.moon : null,
        ill: s ? s.ill : null,
        wax: s ? s.wax : null,
      });
    };
  let d0 = 0;
  wps.forEach((a, i) => {
    WP.push({
      n: fl.wps.indexOf(a) + 1,
      d: d0,
      t: tm(a),
      alt: a.z * 10,
      act: a.act,
      x: a.x,
      y: a.y,
    });
    if (i == wps.length - 1) return sample(a.x, a.y, tm(a), a.z * 10, d0);
    const b = wps[i + 1],
      n = Math.max(1, Math.ceil(legs[i] / step));
    for (let k = 0; k < n; k++) {
      const u = k / n;
      sample(
        a.x + (b.x - a.x) * u,
        a.y + (b.y - a.y) * u,
        tm(a) + (tm(b) - tm(a)) * u,
        (a.z + (b.z - a.z) * u) * 10,
        d0 + legs[i] * u
      );
    }
    d0 += legs[i];
  });
  if (S.length < 2) return null;
  // the Sun or the Moon rising or setting while the flight flies (where it is then)
  // rs: the sunrise, sunset, moonrise and moonset themselves, drawn as the Sun or the Moon on the horizon line (1.4.0-beta.82)
  const ev = [],
    rs = [];
  for (let i = 1; i < S.length; i++) {
    const a = S[i - 1],
      b = S[i];
    [
      ['sun', CIV_H, 'Civil dawn', 'Civil dusk'],
      ['moon', MOON_H, 'Moonrise', 'Moonset'],
    ].forEach(([k, h, up, dn]) => {
      if (!a[k] || !b[k]) return;
      const ha = a[k].alt - h,
        hb = b[k].alt - h;
      if (ha < 0 == hb < 0) return;
      const u = ha / (ha - hb);
      ev.push({ kind: hb > ha ? up : dn, body: k, d: a.d + (b.d - a.d) * u, t: Math.round(a.t + (b.t - a.t) * u) });
    });
    [
      ['sun', SUN_H],
      ['moon', MOON_H],
    ].forEach(([k, h]) => {
      if (!a[k] || !b[k]) return;
      const ha = a[k].alt - h,
        hb = b[k].alt - h;
      if (ha < 0 == hb < 0) return;
      rs.push({ body: k, up: hb > ha, d: a.d + (b.d - a.d) * (ha / (ha - hb)), ill: a.ill, wax: a.wax });
    });
  }
  return { S, WP, ev, rs, total: d0 };
}

/**
 * The rises and the sets of the day of a time at a place (from its 00:00Z for 24 h), as rules/ephemerides.js ephem.
 * @param {(x: number, y: number, ms: number) => any} sky
 */
export function skyDay(sky, x, y, ms) {
  const D = 864e5,
    t0 = Math.floor(ms / D) * D,
    o = { 'Civil dawn': null, Sunrise: null, Sunset: null, 'Civil dusk': null, Moonrise: null, Moonset: null },
    H0 = { sun: SUN_H, civ: CIV_H, moon: MOON_H },
    h = (t, k) => {
      const s = sky(x, y, t);
      return s ? s[k == 'civ' ? 'sun' : k].alt - H0[k] : null;
    };
  [
    ['sun', 'Sunrise', 'Sunset'],
    ['civ', 'Civil dawn', 'Civil dusk'],
    ['moon', 'Moonrise', 'Moonset'],
  ].forEach(([k, up, dn]) => {
    let pv = h(t0, k);
    if (pv == null) return;
    for (let t = t0 + 300000; t <= t0 + D; t += 300000) {
      const v = h(t, k);
      if (pv < 0 != v < 0) {
        let lo = t - 300000,
          hi = t;
        for (let q = 0; q < 12; q++) {
          const mid = (lo + hi) / 2;
          if (h(mid, k) < 0 == pv < 0) lo = mid;
          else hi = mid;
        }
        const key = v >= 0 ? up : dn;
        if (o[key] == null) o[key] = Math.round(hi / 60000) * 60000;
      }
      pv = v;
    }
  });
  return o;
}

// ---- drawing
export const GEO = { W: 1000, H: 500, L: 52, R: 14, SKT: 16, SKH: 110, T: 152, B: 62, AMAX: 40000 };
const f1 = v => (Math.round(v * 10) / 10).toString(),
  z2 = v => String(v).padStart(2, '0'),
  hhmm = ms => {
    const s = Math.floor(ms / 1000);
    return z2(((s % 86400) / 3600) | 0) + ':' + z2(((s % 3600) / 60) | 0);
  },
  comp = az => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.floor((az + 22.5) / 45) % 8];
export const phaseName = (ill, wax) =>
  ill < 3
    ? 'new moon'
    : ill > 97
      ? 'full moon'
      : ill >= 45 && ill <= 55
        ? wax
          ? 'first quarter'
          : 'last quarter'
        : (wax ? 'waxing ' : 'waning ') + (ill < 50 ? 'crescent' : 'gibbous');
// the top of the altitude scale: the highest of the flight, the cloud bases and the contrails, with some room, in steps of 5 000 ft
const amaxOf = D =>
  Math.min(
    GEO.AMAX,
    Math.max(
      15000,
      Math.ceil(
        (Math.max(
          ...D.S.map(s => Math.max(s.alt, s.cond > 0 && s.dens > 0 ? s.cu : 0, s.con || 0)),
          ...(D.ter || []).map(t => t[1])
        ) *
          1.12 +
          1) /
          5000
      ) * 5000
    )
  );
/**
 * The wind of a sample at a height: linear between the two map layers around it, on the wind vector (not on direction and speed apart, so
 * that two different directions do not give a wrong speed). BMS does not publish how it reads between the layers: an estimate (1.4.0-beta.82).
 * @returns {[number, number]} direction (from, deg true), speed (kt)
 */
export function windAt(s, alt) {
  let k = 0;
  while (k < WX_ALT.length - 2 && WX_ALT[k + 1] < alt) k++;
  const u = Math.max(0, Math.min(1, (alt - WX_ALT[k]) / (WX_ALT[k + 1] - WX_ALT[k]))),
    vec = ([h, v]) => [v * Math.sin((h * Math.PI) / 180), v * Math.cos((h * Math.PI) / 180)],
    a = vec(s.wind[k]),
    b = vec(s.wind[k + 1]),
    x = a[0] + (b[0] - a[0]) * u,
    y = a[1] + (b[1] - a[1]) * u;
  return [((Math.atan2(x, y) * 180) / Math.PI + 360) % 360, Math.hypot(x, y)];
}
// a meteorological barb (as the Wind map): the staff points to where the wind comes from
function barb(cx, cy, hdg, spd, L = 15, B = 7) {
  if (spd < 2.5) return `M${f1(cx + 3)} ${f1(cy)}a3 3 0 1 0 -6 0a3 3 0 1 0 6 0`;
  const a = (hdg * Math.PI) / 180,
    ux = Math.sin(a),
    uy = -Math.cos(a),
    px = -uy,
    py = ux,
    ex = cx + ux * L,
    ey = cy + uy * L;
  let d = `M${f1(cx)} ${f1(cy)}L${f1(ex)} ${f1(ey)}`,
    r = Math.round(spd / 5) * 5,
    o = 0;
  while (r >= 50) {
    const sx = ex - ux * o,
      sy = ey - uy * o;
    d += `M${f1(sx)} ${f1(sy)}L${f1(sx + px * B - ux * B * 0.4)} ${f1(sy + py * B - uy * B * 0.4)}L${f1(sx - ux * B * 0.7)} ${f1(sy - uy * B * 0.7)}Z`;
    r -= 50;
    o += B * 0.85;
  }
  while (r >= 10) {
    const sx = ex - ux * o,
      sy = ey - uy * o;
    d += `M${f1(sx)} ${f1(sy)}L${f1(sx + px * B - ux * B * 0.35)} ${f1(sy + py * B - uy * B * 0.35)}`;
    r -= 10;
    o += B * 0.5;
  }
  if (r >= 5) {
    if (o == 0) o = B * 0.5;
    const sx = ex - ux * o,
      sy = ey - uy * o;
    d += `M${f1(sx)} ${f1(sy)}L${f1(sx + px * B * 0.55 - ux * B * 0.2)} ${f1(sy + py * B * 0.55 - uy * B * 0.2)}`;
  }
  return d;
}
// the Moon as it is lit: dark disc, the lit limb on the side of the Sun, closed by the terminator (an ellipse)
export function moonIcon(cx, cy, r, ill, wax) {
  const k = Math.max(0, Math.min(1, (ill || 0) / 100)),
    rx = Math.abs(1 - 2 * k) * r,
    limb = wax ? 1 : 0,
    term = k < 0.5 ? (wax ? 0 : 1) : wax ? 1 : 0; // the terminator bulges to the lit side for a crescent, away from it for a gibbous Moon (SVG arcs: y down)
  let o = `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${r}" fill="#2a3441" stroke="#c4ccd6" stroke-width="1"></circle>`;
  if (k > 0.01)
    o += `<path d="M${f1(cx)} ${f1(cy - r)}A${r} ${r} 0 0 ${limb} ${f1(cx)} ${f1(cy + r)}A${f1(rx)} ${r} 0 0 ${term} ${f1(cx)} ${f1(cy - r)}Z" fill="#f1f3c4"></path>`;
  return o;
}
export const sunIcon = (cx, cy, r) =>
  `<g><circle cx="${f1(cx)}" cy="${f1(cy)}" r="${r}" fill="#ffb347"></circle>${[0, 45, 90, 135, 180, 225, 270, 315]
    .map(a => {
      const q = (a * Math.PI) / 180;
      return `<line x1="${f1(cx + Math.cos(q) * (r + 3))}" y1="${f1(cy + Math.sin(q) * (r + 3))}" x2="${f1(cx + Math.cos(q) * (r + 7))}" y2="${f1(cy + Math.sin(q) * (r + 7))}" stroke="#ffb347" stroke-width="2" stroke-linecap="round"></line>`;
    })
    .join('')}</g>`;

/**
 * The profile as an SVG string (fills its width: viewBox GEO.W x GEO.H).
 * @param {any} D profileData()
 */
export function profileSvg(D) {
  const G = GEO,
    PW = G.W - G.L - G.R,
    PH = G.H - G.T - G.B,
    AM = amaxOf(D),
    X = d => G.L + (d / Math.max(1, D.total)) * PW,
    Y = a => G.T + PH - (Math.max(0, Math.min(AM, a)) / AM) * PH,
    YS = a => G.SKT + G.SKH - ((Math.max(-10, Math.min(90, a)) + 10) / 100) * G.SKH,
    S = D.S,
    o = [];
  const seg = (fn, i) => {
    const a = S[i],
      b = S[i + 1];
    return fn(a, X(a.d), X(b.d) - X(a.d) + 0.4);
  };
  o.push(
    `<svg class="wxpsvg" viewBox="0 0 ${G.W} ${G.H}" role="img" aria-label="Vertical profile of the weather along the route" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="wxpcg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e6edf3" stop-opacity="1"></stop><stop offset="1" stop-color="#e6edf3" stop-opacity="0"></stop></linearGradient><pattern id="wxpvis" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#c9a86a" stroke-width="2" stroke-opacity=".55"></line></pattern><pattern id="wxpimc" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#e5484d" stroke-width="2.4" stroke-opacity=".8"></line></pattern><pattern id="wxpsnp" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#f2f5f8" fill-opacity=".85"></circle><circle cx="6" cy="6" r="1.1" fill="#f2f5f8" fill-opacity=".85"></circle></pattern><pattern id="wxprn" width="5" height="8" patternUnits="userSpaceOnUse"><line x1="1" y1="0" x2="0" y2="5" stroke="#5ec8ff" stroke-width="1.2" stroke-opacity=".7"></line></pattern></defs>`
  );
  // ---- the light, over the sky panel and the plot: day (Sun up), civil twilight (Sun 0 to -6 deg), night (1.4.0-beta.81: the whole height)
  const LIGHT = a => (a > 0 ? '#16283a' : a > CIV_H ? '#1f2140' : '#06090d'),
    night = !S[0].sun;
  o.push(
    `<g class="wxpsky"><rect x="${G.L}" y="${G.SKT}" width="${PW}" height="${G.T + PH - G.SKT}" fill="#0b1016"></rect>`
  );
  // the line between the sky panel and the plot
  const sep = `<line x1="${G.L}" x2="${G.L + PW}" y1="${(G.SKT + G.SKH + G.T) / 2}" y2="${(G.SKT + G.SKH + G.T) / 2}" stroke="#ffffff26"></line>`;
  if (!night)
    for (let i = 0; i < S.length - 1; i++)
      o.push(
        seg(
          (a, x, w) =>
            `<rect x="${f1(x)}" y="${G.SKT}" width="${f1(w)}" height="${G.T + PH - G.SKT}" fill="${LIGHT(a.sun.alt)}"></rect>`,
          i
        )
      );
  [0, 30, 60, 90].forEach(a =>
    o.push(
      `<line x1="${G.L}" x2="${G.L + PW}" y1="${f1(YS(a))}" y2="${f1(YS(a))}" stroke="${a ? '#ffffff10' : '#ffffff40'}"></line><text x="${G.L - 6}" y="${f1(YS(a) + 4)}" class="wxpax" text-anchor="end">${a}°</text>`
    )
  );
  // the Sun by day, the Moon by night (Sun under the horizon) while it is up: only the parts of the lines that hold
  const part = (k, keep) => {
    const out = [];
    let cur = [];
    S.forEach(q => {
      if (keep(q)) cur.push(f1(X(q.d)) + ',' + f1(YS(q[k].alt)));
      else if (cur.length) (out.push(cur), (cur = []));
    });
    if (cur.length) out.push(cur);
    return out.filter(c => c.length > 1);
  };
  if (!night) {
    const sp = part('sun', q => q.sun.alt > 0),
      mp = part('moon', q => q.sun.alt <= 0 && q.moon.alt > 0);
    sp.forEach(c =>
      o.push(
        `<polyline class="wxpsl" points="${c.join(' ')}" fill="none" stroke="#ffb347" stroke-width="2.2"></polyline>`
      )
    );
    mp.forEach(c =>
      o.push(
        `<polyline class="wxpml" points="${c.join(' ')}" fill="none" stroke="#d9dce8" stroke-width="1.8" stroke-dasharray="6 3"></polyline>`
      )
    );
    const lab = (c, t, col) => {
      const [x, y] = c[c.length - 1].split(',').map(Number);
      return `<text x="${f1(Math.min(x, G.L + PW - 4))}" y="${f1(y - 5)}" class="wxpevt" fill="${col}" text-anchor="end">${t}</text>`;
    };
    if (sp.length) o.push(lab(sp[sp.length - 1], 'Sun', '#ffb347'));
    if (mp.length) o.push(lab(mp[mp.length - 1], 'Moon', '#d9dce8'));
    // civil dawn and dusk, moonrise and moonset while the flight flies: a line across the profile, its time
    D.ev.forEach((e, k) => {
      const x = X(e.d),
        sun = e.body == 'sun';
      o.push(
        `<line class="wxpev" x1="${f1(x)}" x2="${f1(x)}" y1="${G.SKT}" y2="${G.T + PH}" stroke="${sun ? '#ffb347' : '#d9dce8'}" stroke-width="1.2" stroke-dasharray="3 3"></line><text x="${f1(x + 4)}" y="${G.SKT + 14 + (k % 2) * 14}" class="wxpevt" fill="${sun ? '#ffb347' : '#d9dce8'}">${e.kind} ${hhmm(e.t)}Z</text>`
      );
    });
  }
  // the Sun or the Moon on the horizon line at its rise or set during the flight
  if (!night)
    (D.rs || []).forEach((e, k, A) => {
      // two at the same moment (a sunset and a moonrise): the second one a little higher
      const y = YS(0) - (A.slice(0, k).some(q => Math.abs(X(q.d) - X(e.d)) < 22) ? 20 : 0);
      o.push(`<g class="wxprs">${e.body == 'sun' ? sunIcon(X(e.d), y, 7) : moonIcon(X(e.d), y, 8, e.ill, e.wax)}</g>`);
    });
  o.push(sep, '</g>');
  for (let a = 0; a <= AM; a += 5000)
    o.push(
      `<line x1="${G.L}" x2="${G.L + PW}" y1="${f1(Y(a))}" y2="${f1(Y(a))}" stroke="#ffffff10"></line><text x="${G.L - 6}" y="${f1(Y(a) + 4)}" class="wxpax" text-anchor="end">${a / 1000}k</text>`
    );
  // the ground under the route (the HeightMap of the BMS folder: the highest point of each 0.5 NM)
  if (D.ter && D.ter.length > 1)
    o.push(
      `<path class="wxpter" d="M${f1(X(D.ter[0][0]))} ${f1(Y(0))}${D.ter.map(([d, h]) => `L${f1(X(d))} ${f1(Y(h))}`).join('')}L${f1(X(D.ter[D.ter.length - 1][0]))} ${f1(Y(0))}Z" fill="#3b3024" stroke="#8a6d4f" stroke-width="1"></path>`
    );
  // clouds: from the base of the cumulus up, whiter when denser; tower cumulus higher; rain under Inclement, a CB under shower cumulus
  // the same cloud over several points is one block (no seams between the points)
  const cloudKey = q =>
    q.cond > 0 && q.dens > 0 && q.cu < AM ? [Math.round(q.cu / 50), q.dens, q.tcu || q.shower].join() : '';
  for (let i = 0; i < S.length - 1;) {
    const k = cloudKey(S[i]);
    let j = i + 1;
    while (j < S.length - 1 && cloudKey(S[j]) == k) j++;
    if (k) {
      const a = S[i],
        yb = Y(a.cu),
        top = Y(a.cu + (a.tcu || a.shower ? 15000 : 4000));
      o.push(
        `<rect class="wxpcl" x="${f1(X(a.d))}" y="${f1(top)}" width="${f1(X(S[j].d) - X(a.d))}" height="${f1(yb - top)}" fill="url(#wxpcg)" opacity="${(0.14 + 0.55 * Math.min(1, a.dens / 13)).toFixed(2)}"></rect>`
      );
    }
    i = j;
  }
  for (let i = 0; i < S.length - 1; i++) {
    const s = S[i];
    // under Inclement: rain under the 0 °C line, snow over it (as the METAR of rules/weather.js: snow under 0 °C; 1.4.0-beta.82)
    if (s.cond == 3)
      o.push(
        seg((a, x, w) => {
          const cb = Math.min(a.cu, AM),
            fz = Math.min(cb, a.T > 0 ? (a.T / LAPSE) * 1000 : 0);
          return (
            (fz > 0
              ? `<rect x="${f1(x)}" y="${f1(Y(fz))}" width="${f1(w)}" height="${f1(Y(0) - Y(fz))}" fill="url(#wxprn)"></rect>`
              : '') +
            (cb > fz
              ? `<rect class="wxpsn" x="${f1(x)}" y="${f1(Y(cb))}" width="${f1(w)}" height="${f1(Y(fz) - Y(cb))}" fill="url(#wxpsnp)"></rect>`
              : '')
          );
        }, i)
      );
    if (s.fog < LOW_VIS)
      o.push(
        seg(
          (a, x, w) =>
            `<rect x="${f1(x)}" y="${f1(Y(1500))}" width="${f1(w)}" height="${f1(Y(0) - Y(1500))}" fill="url(#${a.fog < IMC_VIS ? 'wxpimc' : 'wxpvis'})"></rect>`,
          i
        )
      );
  }
  S.forEach((s, i) => {
    if (s.shower && (i == 0 || !S[i - 1].shower))
      o.push(
        `<circle cx="${f1(X(s.d))}" cy="${f1(Y(Math.min(s.cu, AM)) - 8)}" r="6" fill="#e5484d"></circle><text x="${f1(X(s.d))}" y="${f1(Y(Math.min(s.cu, AM)) - 5)}" class="wxpcb" text-anchor="middle">CB</text>`
      );
  });
  const line = (k, fn) =>
    S.filter(fn || (() => true))
      .map(s => f1(X(s.d)) + ',' + f1(Y(k(s))))
      .join(' ');
  o.push(
    `<polyline points="${line(
      s => s.cu,
      s => s.cond > 0 && s.dens > 0
    )}" fill="none" stroke="#e6edf3" stroke-width="1.2" opacity=".85"></polyline>`
  );
  o.push(
    `<polyline points="${line(s => (s.T > 0 ? (s.T / LAPSE) * 1000 : 0))}" fill="none" stroke="#5ec8ff" stroke-width="1.5" stroke-dasharray="6 4"></polyline>`
  );
  if (S[0].con != null && S[0].con < AM)
    o.push(
      `<polyline points="${line(s => s.con)}" fill="none" stroke="#b39ddb" stroke-width="1.5" stroke-dasharray="1 4" stroke-linecap="round"></polyline>`
    );
  // the wind at the height of each steerpoint, over it (1.4.0-beta.82; all the layers under the pointer: profileWinds)
  D.WP.slice(1, -1).forEach(w => {
    const s = S.reduce((b, q) => (Math.abs(q.d - w.d) < Math.abs(b.d - w.d) ? q : b), S[0]),
      [h, v] = windAt(s, w.alt);
    o.push(
      `<path class="wxpwb" d="${barb(X(w.d), Y(w.alt) - 22, h, v)}" stroke="#aab6c4" stroke-width="1.3" fill="#aab6c4"></path>`
    );
  });
  // the flight, coloured by the weather of the place it flies through (as the map: Sunny, Fair, Poor, Inclement; 1.4.0-beta.81)
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i],
      b = S[i + 1];
    o.push(
      `<line class="wxpfl" x1="${f1(X(a.d))}" y1="${f1(Y(a.alt))}" x2="${f1(X(b.d))}" y2="${f1(Y(b.alt))}" stroke="${COND_COL[a.cond]}" stroke-width="2.6" stroke-linecap="round"></line>`
    );
  }
  // the steerpoints; the targets and action points (a triangle), the air refuelling (a dot)
  D.WP.forEach(w => {
    const x = X(w.d),
      y = Y(w.alt);
    if (TGT(w.act))
      o.push(
        `<path class="wxptgt" d="M${f1(x)} ${f1(y - 8)}L${f1(x + 7)} ${f1(y + 5)}L${f1(x - 7)} ${f1(y + 5)}Z" fill="#e5484d" stroke="#0b1016" stroke-width="1.5"></path>`
      );
    else if (w.act == 4)
      o.push(
        `<circle class="wxpaar" cx="${f1(x)}" cy="${f1(y)}" r="6" fill="#5ec8ff" stroke="#0b1016" stroke-width="1.5"></circle>`
      );
    else
      o.push(
        `<circle cx="${f1(x)}" cy="${f1(y)}" r="3.5" fill="#0b1016" stroke="#e6e9ee" stroke-width="1.6"></circle>`
      );
  });
  // steerpoints close together: the number only (or nothing), so that the labels do not overlap
  let lastN = -1e9,
    lastT = -1e9;
  D.WP.forEach((w, i) => {
    const x = X(w.d),
      an = i == 0 ? 'start' : i == D.WP.length - 1 ? 'end' : 'middle',
      gapN = i == D.WP.length - 1 ? 22 : 14,
      gapT = i == D.WP.length - 1 ? 64 : 38;
    o.push(`<line x1="${f1(x)}" x2="${f1(x)}" y1="${G.SKT}" y2="${G.T + PH + 12}" stroke="#ffffff14"></line>`);
    if (x - lastN >= gapN) {
      o.push(`<text x="${f1(x)}" y="${G.T + PH + 26}" class="wxpstn" text-anchor="${an}">${w.n}</text>`);
      lastN = x;
    }
    if (x - lastT >= gapT) {
      o.push(`<text x="${f1(x)}" y="${G.T + PH + 40}" class="wxpax" text-anchor="${an}">${hhmm(w.t)}</text>`);
      lastT = x;
    }
  });
  o.push(
    `<text x="${G.L + PW}" y="${G.H - 6}" class="wxpax" text-anchor="end">${Math.round(D.total)} NM · steerpoint and time over it (Z)</text>`
  );
  // the pointer (moved by the page): a line, the flight point, the Sun and the Moon where you are
  o.push(
    `<g class="wxpcur" style="display:none"><line x1="0" x2="0" y1="${G.SKT}" y2="${G.T + PH}" stroke="#e6e9ee" stroke-width="1.2" stroke-opacity=".7"></line><circle class="wxpme" cx="0" cy="0" r="5" fill="#e6e9ee"></circle><g class="wxpwnd"></g><g class="wxpsun"></g><g class="wxpmoon"></g></g>`
  );
  o.push('</svg>');
  return o.join('');
}

/**
 * The ground under the route: the highest point of each 0.5 NM, from four points (the HeightMap of the BMS folder). Sets D.ter ([NM, ft]) and the
 * terrain of each sample (s.ter); false without the terrain.
 * @param {any} D profileData()
 * @param {(pts: {e:number,n:number}[]) => Promise<number[]|null>} elev heights (ft) of points in BMS feet
 */
export async function profileTerrain(D, elev) {
  const FT_KM = 3280.84,
    BIN = 0.5,
    SUB = 4,
    W = D.WP,
    pts = [],
    ds = [];
  for (let i = 0; i < W.length - 1; i++) {
    const a = W[i],
      b = W[i + 1],
      L = b.d - a.d,
      n = Math.max(1, Math.ceil((L / BIN) * SUB));
    for (let k = 0; k < n; k++) {
      const u = k / n;
      pts.push({ e: (a.x + (b.x - a.x) * u) * FT_KM, n: (a.y + (b.y - a.y) * u) * FT_KM });
      ds.push(a.d + L * u);
    }
  }
  const z = W[W.length - 1];
  pts.push({ e: z.x * FT_KM, n: z.y * FT_KM });
  ds.push(z.d);
  const H = await elev(pts);
  if (!H || !H.length) return false;
  const bins = new Map();
  ds.forEach((d, i) => {
    const k = Math.floor(d / BIN);
    bins.set(k, Math.max(bins.get(k) ?? -1e9, H[i] || 0));
  });
  D.ter = [...bins.entries()].sort((a, b) => a[0] - b[0]).map(([k, h]) => [Math.min(D.total, k * BIN + BIN / 2), h]);
  D.ter.unshift([0, H[0] || 0]);
  D.ter.push([D.total, H[H.length - 1] || 0]);
  D.S.forEach(s => (s.ter = bins.get(Math.floor(s.d / BIN)) ?? null));
  return true;
}

/** the sample nearest to a point of the drawing (x in viewBox units), with the positions of its marks */
export function profileAt(D, vx) {
  const G = GEO,
    PW = G.W - G.L - G.R,
    PH = G.H - G.T - G.B,
    AM = amaxOf(D),
    d = ((vx - G.L) / PW) * D.total;
  if (vx < G.L - 4 || vx > G.L + PW + 4) return null;
  const s = D.S.reduce((b, q) => (Math.abs(q.d - d) < Math.abs(b.d - d) ? q : b), D.S[0]),
    X = G.L + (s.d / Math.max(1, D.total)) * PW,
    YS = a => G.SKT + G.SKH - ((Math.max(-10, Math.min(90, a)) + 10) / 100) * G.SKH;
  return {
    s,
    x: X,
    y: G.T + PH - (Math.max(0, Math.min(AM, s.alt)) / AM) * PH,
    sunY: s.sun ? YS(s.sun.alt) : null,
    moonY: s.moon ? YS(s.moon.alt) : null,
  };
}

/** the barbs of all the wind layers up to the top of the profile, over a point of the pointer (SVG) */
export function profileWinds(D, p) {
  const G = GEO,
    PH = G.H - G.T - G.B,
    AM = amaxOf(D);
  return WIND_LV.filter(lv => WX_ALT[lv] <= AM)
    .map(lv => {
      const [h, v] = p.s.wind[lv];
      return `<path d="${barb(p.x, G.T + PH - (WX_ALT[lv] / AM) * PH, h, v)}" stroke="#e6e9ee" stroke-width="1.3" fill="#e6e9ee"></path>`;
    })
    .join('');
}

/** the text of the readout under the profile (HTML), for a sample */
export function profileText(s, esc) {
  const r = v => Math.round(v),
    w0 = s.wind[0],
    lv = WIND_LV.reduce((b, k) => (Math.abs(WX_ALT[k] - s.alt) < Math.abs(WX_ALT[b] - s.alt) ? k : b), WIND_LV[0]),
    wl = s.alt > 1500 ? s.wind[lv] : null,
    wd = ([h, v]) => String(r(h) % 360 || 360).padStart(3, '0') + '/' + r(v) + ' kt',
    fz = s.T > 0 ? Math.round(((s.T / LAPSE) * 1000) / 500) * 500 : 0,
    n = v => Number(v).toLocaleString('en-US').replace(/,/g, ' ');
  const cells = [
    `<b>${r(s.d)} NM · ${hhmm(s.t)}Z</b><br>You at ${n(r(s.alt / 100) * 100)} ft${s.ter != null ? ' · terrain ' + n(r(s.ter / 10) * 10) + ' ft (+' + n(Math.max(0, r((s.alt - s.ter) / 100) * 100)) + ')' : ''}`,
    `<b>${esc(WX_COND[s.cond])}${s.shower ? ' · shower' : s.tcu ? ' · tower cumulus' : ''}</b><br>${s.cond > 0 && s.dens > 0 ? 'Cloud base ' + n(Math.floor(s.cu / 100) * 100) + ' ft · density ' + s.dens + '/13' : 'No cloud'}`,
    `<b>Wind</b><br>Surface ${wd(w0)}${wl ? ' · ' + n(WX_ALT[lv]) + ' ft ' + wd(wl) : ''}`,
    `<b>${r(s.T)} °C · ${r(s.p)} hPa</b><br>0 °C about ${fz ? n(fz) + ' ft' : 'the surface'} · visibility ${s.fog >= 60 ? '60+' : r(s.fog)} km${s.fog < IMC_VIS ? ' (IMC)' : ''}`,
  ];
  if (s.sun)
    cells.push(
      `<b>Sun ${r(s.sun.alt)}° ${comp(s.sun.az)}</b> (${String(r(s.sun.az)).padStart(3, '0')}°)<br>Moon ${r(s.moon.alt)}° ${comp(s.moon.az)} · ${r(s.ill)}% ${phaseName(s.ill, s.wax)}`
    );
  return cells.map(c => `<div>${c}</div>`).join('');
}
