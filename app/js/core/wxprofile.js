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
  LOW_VIS = 30; // km: the visibility band near the ground starts here
export const WIND_LV = [1, 2, 3, 4, 5, 6]; // the wind layers drawn over each steerpoint: 3 000 to 24 000 ft
export const COND_COL = ['#5ec8ff', '#4cc38a', '#e8c547', '#e5484d']; // Sunny, Fair, Poor, Inclement (as the weather map)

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
      label: (fl.labels || [])[fl.wps.indexOf(a)] || '',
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
  const ev = [];
  for (let i = 1; i < S.length; i++) {
    const a = S[i - 1],
      b = S[i];
    [
      ['sun', SUN_H, 'Sunrise', 'Sunset'],
      ['moon', MOON_H, 'Moonrise', 'Moonset'],
    ].forEach(([k, h, up, dn]) => {
      if (!a[k] || !b[k]) return;
      const ha = a[k].alt - h,
        hb = b[k].alt - h;
      if (ha < 0 == hb < 0) return;
      const u = ha / (ha - hb);
      ev.push({ kind: hb > ha ? up : dn, body: k, d: a.d + (b.d - a.d) * u, t: Math.round(a.t + (b.t - a.t) * u) });
    });
  }
  return { S, WP, ev, total: d0 };
}

/**
 * The rises and the sets of the day of a time at a place (from its 00:00Z for 24 h), as rules/ephemerides.js ephem.
 * @param {(x: number, y: number, ms: number) => any} sky
 */
export function skyDay(sky, x, y, ms) {
  const D = 864e5,
    t0 = Math.floor(ms / D) * D,
    o = { Sunrise: null, Sunset: null, Moonrise: null, Moonset: null },
    h = (t, k) => {
      const s = sky(x, y, t);
      return s ? s[k].alt - (k == 'sun' ? SUN_H : MOON_H) : null;
    };
  [
    ['sun', 'Sunrise', 'Sunset'],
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
        (Math.max(...D.S.map(s => Math.max(s.alt, s.cond > 0 && s.dens > 0 ? s.cu : 0, s.con || 0))) * 1.12 + 1) / 5000
      ) * 5000
    )
  );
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
    `<svg class="wxpsvg" viewBox="0 0 ${G.W} ${G.H}" role="img" aria-label="Vertical profile of the weather along the route" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="wxpcg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e6edf3" stop-opacity="1"></stop><stop offset="1" stop-color="#e6edf3" stop-opacity="0"></stop></linearGradient><pattern id="wxpvis" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#c9a86a" stroke-width="2" stroke-opacity=".55"></line></pattern><pattern id="wxprn" width="5" height="8" patternUnits="userSpaceOnUse"><line x1="1" y1="0" x2="0" y2="5" stroke="#5ec8ff" stroke-width="1.2" stroke-opacity=".7"></line></pattern></defs>`
  );
  // ---- the sky: day (Sun up), twilight (Sun 0 to -6 deg), night; the heights of the Sun and the Moon
  o.push(`<g class="wxpsky"><rect x="${G.L}" y="${G.SKT}" width="${PW}" height="${G.SKH}" fill="#0b1016"></rect>`);
  for (let i = 0; i < S.length - 1; i++)
    if (S[i].sun)
      o.push(
        seg(
          (a, x, w) =>
            `<rect x="${f1(x)}" y="${G.SKT}" width="${f1(w)}" height="${G.SKH}" fill="${a.sun.alt > 0 ? '#1d3147' : a.sun.alt > -6 ? '#152232' : '#0b1016'}"></rect>`,
          i
        )
      );
  [0, 30, 60, 90].forEach(a =>
    o.push(
      `<line x1="${G.L}" x2="${G.L + PW}" y1="${f1(YS(a))}" y2="${f1(YS(a))}" stroke="${a ? '#ffffff10' : '#ffffff40'}"></line><text x="${G.L - 6}" y="${f1(YS(a) + 4)}" class="wxpax" text-anchor="end">${a}°</text>`
    )
  );
  if (S[0].sun) {
    o.push(
      `<polyline points="${S.map(s => f1(X(s.d)) + ',' + f1(YS(s.sun.alt))).join(' ')}" fill="none" stroke="#ffb347" stroke-width="2.2"></polyline><polyline points="${S.map(s => f1(X(s.d)) + ',' + f1(YS(s.moon.alt))).join(' ')}" fill="none" stroke="#d9dce8" stroke-width="1.8" stroke-dasharray="6 3"></polyline>`
    );
    const sL = S[S.length - 1];
    o.push(
      `<text x="${G.L + PW - 4}" y="${f1(YS(sL.sun.alt) - 5)}" class="wxpevt" fill="#ffb347" text-anchor="end">Sun</text><text x="${G.L + PW - 4}" y="${f1(YS(sL.moon.alt) + (Math.abs(sL.moon.alt - sL.sun.alt) < 12 ? 13 : -5))}" class="wxpevt" fill="#d9dce8" text-anchor="end">Moon</text>`
    );
    // rises and sets while the flight flies: a line across the sky and the plot, the time
    D.ev.forEach(e => {
      const x = X(e.d),
        sun = e.body == 'sun';
      o.push(
        `<line class="wxpev" x1="${f1(x)}" x2="${f1(x)}" y1="${G.SKT}" y2="${G.T + PH}" stroke="${sun ? '#ffb347' : '#d9dce8'}" stroke-width="1.2" stroke-dasharray="3 3"></line><text x="${f1(x + 4)}" y="${G.SKT + G.SKH - 6}" class="wxpevt" fill="${sun ? '#ffb347' : '#d9dce8'}">${e.kind} ${hhmm(e.t)}Z</text>`
      );
    });
  }
  o.push('</g>');
  // ---- the plot
  o.push(`<rect x="${G.L}" y="${G.T}" width="${PW}" height="${PH}" fill="#0b1016"></rect>`);
  for (let a = 0; a <= AM; a += 5000)
    o.push(
      `<line x1="${G.L}" x2="${G.L + PW}" y1="${f1(Y(a))}" y2="${f1(Y(a))}" stroke="#ffffff10"></line><text x="${G.L - 6}" y="${f1(Y(a) + 4)}" class="wxpax" text-anchor="end">${a / 1000}k</text>`
    );
  // clouds: from the base of the cumulus up, whiter when denser; tower cumulus higher; rain under Inclement, a CB under shower cumulus
  for (let i = 0; i < S.length - 1; i++) {
    const s = S[i];
    if (s.cond > 0 && s.dens > 0 && s.cu < AM)
      o.push(
        seg((a, x, w) => {
          const yb = Y(a.cu),
            top = Y(a.cu + (a.tcu || a.shower ? 15000 : 4000));
          return `<rect x="${f1(x)}" y="${f1(top)}" width="${f1(w)}" height="${f1(yb - top)}" fill="url(#wxpcg)" opacity="${(0.1 + 0.42 * Math.min(1, a.dens / 13)).toFixed(2)}"></rect>`;
        }, i)
      );
    if (s.cond == 3)
      o.push(
        seg(
          (a, x, w) =>
            `<rect x="${f1(x)}" y="${f1(Y(Math.min(a.cu, AM)))}" width="${f1(w)}" height="${f1(Y(0) - Y(Math.min(a.cu, AM)))}" fill="url(#wxprn)"></rect>`,
          i
        )
      );
    if (s.fog < LOW_VIS)
      o.push(
        seg(
          (a, x, w) =>
            `<rect x="${f1(x)}" y="${f1(Y(1500))}" width="${f1(w)}" height="${f1(Y(0) - Y(1500))}" fill="url(#wxpvis)"></rect>`,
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
    )}" fill="none" stroke="#e6edf3" stroke-width="1.2" stroke-dasharray="2 3" opacity=".8"></polyline>`
  );
  o.push(
    `<polyline points="${line(s => (s.T > 0 ? (s.T / LAPSE) * 1000 : 0))}" fill="none" stroke="#5ec8ff" stroke-width="1.5" stroke-dasharray="6 4"></polyline>`
  );
  if (S[0].con != null && S[0].con < AM)
    o.push(
      `<polyline points="${line(s => s.con)}" fill="none" stroke="#b39ddb" stroke-width="1.5" stroke-dasharray="1 4" stroke-linecap="round"></polyline>`
    );
  // winds aloft over each steerpoint
  D.WP.slice(1, -1).forEach(w => {
    const s = S.reduce((b, q) => (Math.abs(q.d - w.d) < Math.abs(b.d - w.d) ? q : b), S[0]);
    WIND_LV.forEach(lv => {
      if (WX_ALT[lv] > AM) return;
      const [h, v] = s.wind[lv];
      o.push(
        `<path d="${barb(X(w.d), Y(WX_ALT[lv]), h, v)}" stroke="#8b98a8" stroke-width="1.2" fill="#8b98a8"></path>`
      );
    });
  });
  // the flight
  o.push(
    `<polyline class="wxpfl" points="${line(s => s.alt)}" fill="none" stroke="#ffd23f" stroke-width="2.4" stroke-linejoin="round"></polyline>`
  );
  D.WP.forEach(w =>
    o.push(
      `<circle cx="${f1(X(w.d))}" cy="${f1(Y(w.alt))}" r="4" fill="#0f1419" stroke="#ffd23f" stroke-width="2"></circle>`
    )
  );
  // the condition strip and the steerpoints
  for (let i = 0; i < S.length - 1; i++)
    o.push(
      seg(
        (a, x, w) =>
          `<rect x="${f1(x)}" y="${G.T + PH + 4}" width="${f1(w)}" height="6" fill="${COND_COL[a.cond]}" opacity=".85"></rect>`,
        i
      )
    );
  D.WP.forEach((w, i) => {
    const x = X(w.d),
      an = i == 0 ? 'start' : i == D.WP.length - 1 ? 'end' : 'middle';
    o.push(
      `<line x1="${f1(x)}" x2="${f1(x)}" y1="${G.SKT}" y2="${G.T + PH + 12}" stroke="#ffffff14"></line><text x="${f1(x)}" y="${G.T + PH + 26}" class="wxpstn" text-anchor="${an}">${w.n}</text><text x="${f1(x)}" y="${G.T + PH + 40}" class="wxpax" text-anchor="${an}">${hhmm(w.t)}</text>`
    );
  });
  o.push(
    `<text x="${G.L + PW}" y="${G.H - 6}" class="wxpax" text-anchor="end">${Math.round(D.total)} NM · steerpoint and time over it (Z)</text>`
  );
  // the pointer (moved by the page): a line, the flight point, the Sun and the Moon where you are
  o.push(
    `<g class="wxpcur" style="display:none"><line x1="0" x2="0" y1="${G.SKT}" y2="${G.T + PH}" stroke="#4cc38a" stroke-width="1.2"></line><circle class="wxpme" cx="0" cy="0" r="5" fill="#4cc38a"></circle><g class="wxpsun"></g><g class="wxpmoon"></g></g>`
  );
  o.push('</svg>');
  return o.join('');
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
    `<b>${r(s.d)} NM · ${hhmm(s.t)}Z</b><br>You at ${n(r(s.alt / 100) * 100)} ft`,
    `<b>${esc(WX_COND[s.cond])}${s.shower ? ' · shower' : s.tcu ? ' · tower cumulus' : ''}</b><br>${s.cond > 0 && s.dens > 0 ? 'Cloud base ' + n(Math.floor(s.cu / 100) * 100) + ' ft · density ' + s.dens + '/13' : 'No cloud'}`,
    `<b>Wind</b><br>Surface ${wd(w0)}${wl ? ' · ' + n(WX_ALT[lv]) + ' ft ' + wd(wl) : ''}`,
    `<b>${r(s.T)} °C · ${r(s.p)} hPa</b><br>0 °C about ${fz ? n(fz) + ' ft' : 'the surface'} · visibility ${s.fog >= 60 ? '60+' : r(s.fog)} km`,
  ];
  if (s.sun)
    cells.push(
      `<b>Sun ${r(s.sun.alt)}° ${comp(s.sun.az)}</b> (${String(r(s.sun.az)).padStart(3, '0')}°)<br>Moon ${r(s.moon.alt)}° ${comp(s.moon.az)} · ${r(s.ill)}% ${phaseName(s.ill, s.wax)}`
    );
  return cells.map(c => `<div>${c}</div>`).join('');
}
