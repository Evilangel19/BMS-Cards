// @ts-check
// Weather/time file (.twx): int32 version, year, month, day, then campaign time (ms).
// The date is the campaign start date (day 1).
// The wind burst speed of each condition (sunny, fair, poor, inclement: kt over the wind), the gust of the ATIS of BMS (4.38.2: Osan Poor 14 kt gusts
// 27 = +13, Daegu Inclement 14 gusts 30 = +16). Version 8 (728 bytes): blocks of 5 int32 from byte 300 (speed, interval, duration, burst speed,
// direction), the burst speed at 312 + 20 k. Version 7 (812 bytes, the Save files): blocks of 7 from byte 324, the burst speed at 336 + 28 k.
// null when the values are not there or out of 0-60.
function gusts(b) {
  const v = b.getInt32(0, true),
    at = v >= 8 ? [312, 20] : v == 7 ? [336, 28] : null;
  if (!at || b.byteLength < at[0] + 3 * at[1] + 4) return null;
  const g = [0, 1, 2, 3].map(k => b.getInt32(at[0] + k * at[1], true));
  return g.every(x => x >= 0 && x <= 60) ? g : null;
}
export function parseTwx(buffer) {
  const b = new DataView(buffer);
  if (b.byteLength < 20) throw new Error('Invalid .twx file');
  const year = b.getInt32(4, true),
    month = b.getInt32(8, true),
    day = b.getInt32(12, true),
    ms = b.getUint32(16, true);
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31)
    throw new Error('Date not recognized in the .twx file');
  return {
    year,
    month,
    day,
    ms,
    iso: new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10),
    gust: gusts(b),
  };
}
