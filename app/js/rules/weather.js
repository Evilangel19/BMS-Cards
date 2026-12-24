// @ts-check
// Part of the datacard core: the ATIS (datacard, as BMS says it), the METAR (Weather page, weather cards) and the TAF of a weather map (.fmap).
// ATIS of BMS 4.38.2 (campaign EvilIron, Gunsan, 4 times; PSIKorea, Gunsan): the wind magnetic (the variation of the BMS grid: 310.5 true -> 317.97 ->
// "317"; 346.9 -> 354.4 -> "354"), every value truncated (wind, temperature 10.9 -> 10, altimeter), the gust always (wind + the burst of the condition),
// the cloud base MSL at any height. The datacard writes it as BMS says it, but 9999 for "10 km or more". The METAR and the TAF are real (true wind).
// Sources (1.4.0-beta.48): the fields of a map as F4Wx (github.com/syn111/f4wx, grib_converter.cpp) makes them from the real weather; the ATIS of BMS
// 4.38.2 on the map of the training TR_BMS_21 (Osan: Poor, 020/15.0, base 3 500 ft MSL, density 9, 1004.0 hPa -> "019 degrees, 14 knots, gusts 27,
// visibility 10 km or more, overcast 3500 feet, 10 degrees, altimeter 2964"; Daegu: Inclement with shower cumulus -> "300 degrees, 14 knots, gusts 30,
// thunderstorm rain"); the METAR / TAF rules of the Aeronautica Militare (meteoam.it, metar-info and taf) and ICAO Annex 3.
// - Condition (F4Wx): Inclement = rain 2 mm/h or more and clouds 62.5 % or more; Poor = clouds 62.5 % or more (no rain); Fair = 12.5 %; Sunny: no cloud.
// - Density 1-13 (F4Wx bands 1 FEW, 5 SCT, 9 BKN, 13 OVC): 1-4 FEW, 5-8 SCT, 9-12 BKN, 13 OVC. Poor and Inclement are BKN or more.
// - The cumulus base is MSL; every cell has one, also with no cloud (F4Wx fills it from the cells around).
// - Visibility: the "fog end" field (km, 60 max) is the visibility under the fog layer altitude (F4Wx and BMS: the cumulus base), so on the ground.
// - Weather: rain only with Inclement; with shower cumulus BMS says "thunderstorm rain" (TSRA), else RA (the user, 2026-12-02: no TS without shower).
//   Under 0 C snow (SN), to 2 C rain and snow (RASN). Poor gives no weather, also with shower cumulus (the ATIS of Osan).
// - Wind: the METAR rounds (true, to the 10 deg); the ATIS truncates as BMS (15.0 -> 14) and is magnetic. The gust: the wind plus the "wind burst"
//   speed of the condition in the .twx (2 / 9 / 13 / 16 kt in all the files seen); the METAR writes it from 10 kt over the wind (ICAO), the ATIS always.
// - QNH and altimeter: rounded down (meteoam.it; the ATIS of BMS: 1004.0 hPa -> 29.64).
// - Dew point: not in the map. Estimated from the cumulus base over the ground: base (ft) = 400 x (T - Td), about 2.5 C each 1 000 ft (the rule of
//   the convective cloud base), 15 C at most (the base of a cell with no cloud is only filled from the cells around); mist 1 C, fog 0 C. An estimate.
// - Clouds in the METAR (ICAO): the layer under 5 000 ft, or CB / TCU at any height; else NSC. CAVOK: 10 km or more, no cloud under 5 000 ft, no CB / TCU,
//   no weather. The cirrus layer is not given (no cover in the map, and above 5 000 ft).
import { dayOfMonth } from './ephemerides.js';
import { toMag } from '../core/magvar.js';
const p2w = n => String(n).padStart(2, '0'),
  mt = t => (t < 0 ? 'M' : '') + p2w(Math.abs(t));
// the gust of each condition (kt over the wind): the wind burst speed of the .twx of the campaign (setGusts), else the values of the BMS files
let GUST = [2, 9, 13, 16];
export function setGusts(g) {
  GUST = Array.isArray(g) && g.length == 4 && g.every(v => v >= 0 && v <= 60) ? g.slice() : [2, 9, 13, 16];
}
// rain and storms of a cell as the METAR below says them (F4Wx: rain only in Inclement, 2 mm/h or more; Poor is cloud without rain): rain in every
// Inclement cell, a storm (CB, TSRA) where Inclement has shower cumulus. The cards draw them so (wxcard, smartwx); before 1.4.0-beta.69 they drew rain
// in Poor and a CB on tower cumulus.
export const rains = c => !!c && c.cond == 3;
export const storm = c => rains(c) && !!c.shower;
const trunc = v => Math.max(0, Math.floor(v - 1e-3)); // as BMS: 15.0 -> 14
function wxCore(W, x, y, elev) {
  const w = W.at(x, y),
    e = +elev || 0,
    c = w.cond,
    sp = Math.round(w.spd),
    t = Math.round(w.t);
  // the METAR: true wind, to the 10 deg; the gust when 10 kt or more over the wind (ICAO)
  const dr = String((Math.round(w.hdg / 10) * 10) % 360 || 360).padStart(3, '0'),
    gd = GUST[c] || 0,
    gu = sp > 3 && gd >= 10 ? sp + gd : 0;
  const wind = sp < 1 ? '00000KT' : sp <= 3 ? 'VRB' + p2w(sp) + 'KT' : dr + p2w(sp) + (gu ? 'G' + p2w(gu) : '') + 'KT';
  // the ATIS of BMS: magnetic, truncated, the gust always
  const am = Math.floor(toMag(w.hdg, x, y) - 1e-3) % 360 || 360, // BMS: 20.0 -> 019
    as = trunc(w.spd),
    aWind = as < 1 ? '000/00' : String(am).padStart(3, '0') + '/' + p2w(as) + 'G' + p2w(as + gd);
  // clouds: none in Sunny; the cover by the density
  // the base of exactly 10 000 ft was "no cloud" in the maps of 4.38.1 and before
  const hasCu = c > 0 && w.dens > 0 && w.cu > 0 && w.cu < 30000 && w.cu !== 10000,
    dn = c >= 2 ? Math.max(9, w.dens) : w.dens,
    cov = dn <= 4 ? 'FEW' : dn <= 8 ? 'SCT' : dn <= 12 ? 'BKN' : 'OVC',
    agl = Math.max(0, Math.floor((w.cu - e) / 100) * 100);
  // visibility on the ground (under the fog layer altitude)
  const vkm = e < w.fogZ || !w.fogZ ? w.fogEnd : 60,
    vm = vkm >= 10 ? 9999 : Math.max(0, vkm < 5 ? Math.round(vkm * 10) * 100 : Math.round(vkm) * 1000);
  // weather
  const pr = t <= 0 ? 'SN' : t <= 2 ? 'RASN' : 'RA';
  let wx = c == 3 ? (w.shower ? 'TS' + pr : pr) : '';
  if (!wx && vm < 5000) wx = vm < 1000 ? 'FG' : 'BR';
  const ty = /^TS/.test(wx) ? 'CB' : w.tcu && hasCu ? 'TCU' : '',
    sig = hasCu && (agl < 5000 || ty),
    cloud = sig ? cov + String(Math.min(999, agl / 100)).padStart(3, '0') + ty : 'NSC',
    vis = vm >= 9999 ? '9999' : String(vm).padStart(4, '0'),
    cavok = vm >= 9999 && !wx && !sig;
  const spread =
      wx == 'FG'
        ? 0
        : wx == 'BR'
          ? 1
          : hasCu || w.cu > 0
            ? Math.min(15, Math.max(1, Math.round(Math.max(0, w.cu - e) / 400)))
            : 10,
    dp = t - spread,
    sky = cavok ? 'CAVOK' : vis + (wx ? ' ' + wx : '') + ' ' + cloud;
  return {
    wind,
    wx,
    vm,
    hasCu,
    agl,
    cov,
    ty,
    cavok,
    sky,
    t,
    dp,
    q: Math.floor(w.p + 1e-6),
    a: Math.floor(w.p * 2.953 + 1e-6),
    aWind,
    aT: Math.trunc(w.t), // BMS: 10.9 -> 10
    aCloud: hasCu ? cov + String(Math.min(999, Math.floor(w.cu / 100))).padStart(3, '0') + ty : 'NSC', // MSL, any height
    c,
    sp,
    gu,
    dr,
    ceil: hasCu && (cov == 'BKN' || cov == 'OVC') ? agl : 99999,
  };
}
// the time of a report, DDHHMMZ. A time before day 1 of the campaign (the forecast of a flight of its first hours) is a time of the day before
const daySec = ms => ((Math.floor(ms / 1000) % 86400) + 86400) % 86400;
const ddhh = ms => p2w(dayOfMonth(ms)) + p2w((daySec(ms) / 3600) | 0);
const stamp = ms => ddhh(ms) + p2w(((daySec(ms) % 3600) / 60) | 0) + 'Z';
// the METAR of a place d [id, x, y, ms] (real: true wind, QNH and dew point; no trend group: the TAF gives it)
function metarText(W, d, elev) {
  if (!W || !d) return '';
  const k = wxCore(W, d[1], d[2], elev);
  return `${d[0]} ${stamp(d[3] || 0)} ${k.wind} ${k.sky} ${mt(k.t)}/${mt(k.dp)} Q${k.q} A${k.a}`;
}
// the ATIS of the airbase as BMS says it (datacard): magnetic wind with its gust, visibility (9999: 10 km or more), weather, cloud MSL, temperature (as
// BMS) / dew point (the estimate of the METAR: BMS does not say it; the user, 2026-12-02), altimeter
function atisText(W, d, elev) {
  if (!W || !d) return '';
  const k = wxCore(W, d[1], d[2], elev),
    vis = k.vm >= 9999 ? '9999' : String(k.vm).padStart(4, '0');
  return `${d[0]} ${stamp(d[3] || 0)} ${k.aWind} ${vis}${k.wx ? ' ' + k.wx : ''} ${k.aCloud} ${mt(k.aT)}/${mt(k.aT - (k.t - k.dp))} A${k.a}`;
}
// the band of a report (the colour code: ceiling and visibility), its weather and wind, to tell a change worth a TAF group
const band = k => {
  const i = COL.findIndex(x => k.ceil >= x[1] && k.vm >= x[2]);
  return i < 0 ? COL.length : i;
};
const bigChange = (a, b) => {
  if (band(a) !== band(b) || (a.wx || '') !== (b.wx || '') || (a.cavok !== b.cavok && band(a) < 2)) return true;
  const dd = Math.abs(((((+b.dr - +a.dr) % 360) + 540) % 360) - 180);
  return (
    Math.abs(b.sp - a.sp) >= 10 ||
    (dd >= 60 && Math.max(a.sp, b.sp) >= 10) ||
    (!!a.gu !== !!b.gu && Math.max(a.sp, b.sp) >= 15)
  );
};
// site {id, x, y, arr, elev}: the forecast of an airbase (the landing one) instead of the target. elev: the ground under the target (ft MSL): a TAF gives the
// clouds over the ground of its place (ICAO Annex 3), the map over the sea. Not known: counted from the sea (1.5.0-beta.28: it was always so).
// getW(ms): the weather map of an hour (the hourly map of that hour, else the map moved by its air mass: wxHour of campaign.js). The forecast is the weather the game
// will have, from 1 h before the arrival to 2 h after: the conditions at the start, then FM at each hour a change worth a group comes (ICAO Annex 3:
// the wind turns 60 deg or more or changes 10 kt or more, the colour code of ceiling and visibility changes, a weather starts or ends), at most three.
// No TEMPO and no PROB: the maps are the weather, not a chance. No map for the hours: the conditions only.
function tafText(C, W, f, site, getW, elev) {
  if (!W || !C || !f) return '';
  const B = [0, 1, 2, 3, 4, 7, 8],
    a = site || f.wps.find((p, i) => i > 0 && !B.includes(p.act));
  if (!a || !a.arr) return '';
  const H = 3600000,
    hh = ddhh,
    el = (site ? site.elev : elev) || 0,
    tm = stamp(a.arr - 3 * H),
    t0 = Math.floor((a.arr - H) / H) * H,
    t1 = Math.ceil((a.arr + 2 * H) / H) * H,
    kAt = t => {
      const w = getW && getW(t);
      return w ? wxCore(w, a.x, a.y, el) : null;
    };
  let cur = kAt(t0) || wxCore(W, a.x, a.y, el),
    o = `TAF ${site ? site.id : 'TGT'} ${tm} ${hh(t0)}/${hh(t1)} ${cur.wind} ${cur.sky}`,
    n = 0;
  for (let t = t0 + H; t < t1 && n < 3; t += H) {
    const k2 = kAt(t);
    if (!k2 || !bigChange(cur, k2)) continue;
    o += ` FM${hh(t)}00 ${k2.wind} ${k2.sky}${cur.wx && !k2.wx ? ' NSW' : ''}`;
    cur = k2;
    n++;
  }
  return o;
}
// NATO colour state of an airfield (military aerodromes): the base of the lowest cloud of 3/8 or more (SCT, BKN, OVC: FEW does not count) and the
// visibility; BLU best .. RED worst (YLO1 and YLO2 are one YLO here)
/** @type {[string, number, number][]} */
const COL = [
  ['BLU', 2500, 8000],
  ['WHT', 1500, 5000],
  ['GRN', 700, 3700],
  ['YLO', 300, 1600],
  ['AMB', 200, 800],
];
function wxColour(W, d, elev) {
  if (!W || !d) return '';
  const k = wxCore(W, d[1], d[2], elev),
    ceil = k.hasCu && k.cov !== 'FEW' ? k.agl : 99999; // the colour code counts SCT too
  const hit = COL.find(x => ceil >= +x[1] && k.vm >= +x[2]);
  return hit ? String(hit[0]) : 'RED';
}
export { atisText, metarText, tafText, wxColour };
