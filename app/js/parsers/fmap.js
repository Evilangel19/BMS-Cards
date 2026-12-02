// @ts-check
// Falcon BMS weather map (.fmap) reader.
// Layout (checked on real files; the BMS wiki page "fmap" lists the same fields): header of 44 bytes, then ONE ARRAY PER FIELD of X*Y cells (not interleaved):
// condition (int), pressure (mbar), temperature (C), wind speed (kt, 10 layers), wind heading (deg, 10 layers; where the wind comes FROM), cumulus altitude (ft),
// cumulus density (1-13), cumulus size (0-5), tower cumulus (0/1), shower cumulus (0/1), fog end (km, 60 = clear), fog layer altitude (ft).
// Condition: the files hold 1 sunny, 2 fair, 3 poor, 4 inclement (checked on the three real maps: 0 never appears). The reader gives it as 0..3 (0 sunny ... 3 inclement), the index of WX_COND.
// The 10 wind layers sit at the altitudes of the BMS manual (winds aloft table).
export const WX_ALT = [0, 3000, 6000, 9000, 12000, 18000, 24000, 30000, 40000, 50000];
export const WX_COND = ['Sunny', 'Fair', 'Poor', 'Inclement'];
// the wind layer nearest to an altitude in feet (a tie goes to the higher layer)
export const wxLevel = alt => {
  let b = 0;
  WX_ALT.forEach((a, i) => {
    if (Math.abs(a - alt) <= Math.abs(WX_ALT[b] - alt)) b = i;
  });
  return b;
};

export function parseFmap(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength),
    X = dv.getInt32(4, true),
    Y = dv.getInt32(8, true),
    N = X * Y,
    H = 44;
  // number of 4-byte arrays after the winds: 7 (version 8, Korea) or 5 (version 5, Balkans: no shower cumulus and no fog layer altitude)
  const T = Math.round((dv.byteLength - H - (12 + 80) * N) / (4 * N)),
    old = T === 5;
  if (dv.getInt32(0, true) < 4 || (T !== 7 && T !== 5) || N <= 0) throw new Error('unrecognized .fmap format');
  const f = o => dv.getFloat32(o, true),
    i32 = o => dv.getInt32(o, true),
    S0 = H + 12 * N,
    S1 = S0 + 40 * N,
    R = S1 + 40 * N,
    cs = 57344 / 3280.84,
    hdr = {
      wind: { hdg: i32(12), spd: f(16) },
      stratus: { fair: i32(20), inclement: i32(24) },
      contrail: [i32(28), i32(32), i32(36), i32(40)],
    },
    idx = (i, j) => (Y - 1 - j) * X + i,
    // one cell by its index in the file; lv = wind layer (0..9)
    at0 = (c, lv = 0) => ({
      cond: Math.max(0, Math.min(3, i32(H + 4 * c) - 1)),
      p: f(H + 4 * N + 4 * c),
      t: f(H + 8 * N + 4 * c),
      spd: f(S0 + 40 * c + 4 * lv),
      hdg: f(S1 + 40 * c + 4 * lv),
      cu: f(R + 4 * c),
      dens: i32(R + 4 * N + 4 * c),
      size: f(R + 8 * N + 4 * c),
      tcu: i32(R + 12 * N + 4 * c),
      shower: old ? 0 : i32(R + 16 * N + 4 * c),
      fogEnd: f(R + (old ? 16 : 20) * N + 4 * c),
      fogZ: old ? 0 : f(R + 24 * N + 4 * c),
    }),
    cellOf = (x, y) =>
      idx(Math.max(0, Math.min(X - 1, Math.floor(x / cs))), Math.max(0, Math.min(Y - 1, Math.floor(y / cs))));
  return {
    raw: u8,
    X,
    Y,
    cs,
    hdr,
    tail: T,
    // cell(i,j,lv): i east, j north (0 = south row)
    cell(i, j, lv = 0) {
      return at0(idx(i, j), lv);
    },
    // at(x,y,lv): the cell at a position in km (east, north)
    at(x, y, lv = 0) {
      return at0(cellOf(x, y), lv);
    },
    // the wind at a position and altitude (ft): the layer nearest to the altitude. hdg is where the wind comes from.
    wind(x, y, alt) {
      const lv = wxLevel(alt),
        c = cellOf(x, y);
      return { lv, alt: WX_ALT[lv], spd: f(S0 + 40 * c + 4 * lv), hdg: f(S1 + 40 * c + 4 * lv) };
    },
    // all 10 layers at a position
    profile(x, y) {
      const c = cellOf(x, y);
      return WX_ALT.map((alt, lv) => ({ lv, alt, spd: f(S0 + 40 * c + 4 * lv), hdg: f(S1 + 40 * c + 4 * lv) }));
    },
  };
}

const BLEND = new WeakMap();
// Two maps of the hours blended, f 0 (A) .. 1 (B): BMS changes from the map of an hour to the next one in about 15 min after the hour (the ATIS of BMS
// 4.38.2, campaign EvilIron, Gunsan: 02:00 3006 10 C = the 01:00 map, 02:10 3005 11 C = between the two, 02:30 3004 11 C = the 02:00 map). The values
// of numbers go from one to the other (the wind as a vector); the condition and the clouds change at the middle.
export function fmapBlend(A, B, f) {
  if (!A || !B || A === B || !(f > 0)) return A;
  if (f >= 1) return B;
  let m = BLEND.get(A);
  if (!m) BLEND.set(A, (m = new Map()));
  const key = B.raw.length + ':' + Math.round(f * 1000);
  const hit = m.get(key);
  if (hit && hit.B === B) return hit.o;
  const L = (a, b) => a + (b - a) * f,
    vec = (a, b) => {
      const r = Math.PI / 180,
        u = L(a.spd * Math.sin(a.hdg * r), b.spd * Math.sin(b.hdg * r)),
        v = L(a.spd * Math.cos(a.hdg * r), b.spd * Math.cos(b.hdg * r));
      return { spd: Math.hypot(u, v), hdg: (((Math.atan2(u, v) / r) % 360) + 360) % 360 };
    },
    mix = (a, b) => ({
      ...(f < 0.5 ? a : b),
      p: L(a.p, b.p),
      t: L(a.t, b.t),
      cu: L(a.cu, b.cu),
      size: L(a.size, b.size),
      fogEnd: L(a.fogEnd, b.fogEnd),
      fogZ: L(a.fogZ, b.fogZ),
      ...vec(a, b),
    }),
    o = Object.create(B);
  o.at = (x, y, lv) => mix(A.at(x, y, lv), B.at(x, y, lv));
  o.cell = (i, j, lv) => mix(A.cell(i, j, lv), B.cell(i, j, lv));
  o.wind = (x, y, a) => ({ ...B.wind(x, y, a), ...vec(A.wind(x, y, a), B.wind(x, y, a)) });
  o.profile = (x, y) => {
    const pa = A.profile(x, y);
    return B.profile(x, y).map((w, i) => ({ ...w, ...vec(pa[i], w) }));
  };
  o.blend = f;
  if (m.size > 100) m.clear();
  m.set(key, { B, o });
  return o;
}
const DRIFT = new WeakMap();
// A map moved by the wind of its header: the "Map Model" of BMS makes the whole map drift with it (from hdg, kt), so the weather of a place dt ms
// later is the weather of the place upwind. The briefing of BMS reads it so (take off, target, landing): checked on KoreaU2 (4.38.2).
export function fmapDrift(W, dt) {
  if (!W || !W.hdr || !W.hdr.wind || !dt || !isFinite(dt)) return W;
  const h = (W.hdr.wind.hdg * Math.PI) / 180,
    d = (W.hdr.wind.spd * 1.852 * dt) / 3600000,
    ox = Math.sin(h) * d,
    oy = Math.cos(h) * d;
  if (!isFinite(d) || Math.hypot(ox, oy) < 0.5) return W;
  let m = DRIFT.get(W);
  if (!m) DRIFT.set(W, (m = new Map()));
  const key = Math.round(dt / 60000);
  if (m.has(key)) return m.get(key);
  const o = Object.create(W);
  o.at = (x, y, lv) => W.at(x + ox, y + oy, lv);
  o.wind = (x, y, a) => W.wind(x + ox, y + oy, a);
  o.profile = (x, y) => W.profile(x + ox, y + oy);
  o.cell = (i, j, lv) => W.at((i + 0.5) * W.cs + ox, (j + 0.5) * W.cs + oy, lv);
  o.drift = dt;
  if (m.size > 200) m.clear();
  m.set(key, o);
  return o;
}
