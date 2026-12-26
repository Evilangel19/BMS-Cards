// The altitudes as the pilot says and reads them (pure). All in ft MSL (the HUD and the MSL FLOOR are MSL: TO 1F-16CMAM-34-1-1 BMS 2.1.7.6.17).
// In the tactical phase: thousands of feet (ATP 1-02.1 ANGELS = height in thousands of feet MSL; the AWACS of BMS says "25 thousand"), two altitudes are a
// BLOCK (ATP 1-02.1 STACK "assigned altitude block"). Flight levels only for the refueling (AFMAN 11-2F-16 Vol 5), from the transition altitude.

/** an altitude in thousands of feet: 12K, 17.5K */
export const kft = v =>
  (Math.round(v / 100) % 10 ? (Math.round(v / 100) / 10).toFixed(1) : String(Math.round(v / 1000))) + 'K';
/** two altitudes, to write after BLOCK: 25-35K */
export const kBlock = a => kft(a[0]).slice(0, -1) + '-' + kft(a[1]);
/** the transition altitude of a theater (BMS Comms & Nav Book 3.1.9: Korea 14 000 ft, Balkans 7 000 ft; Estimated as Korea for the others) */
export const transAlt = theater => (/balkan/i.test(theater || '') ? 7000 : 14000);
/** a flight level from the transition altitude up, feet under it */
export const flOf = (ft, trans) =>
  ft >= trans
    ? 'FL' + String(Math.round(ft / 100)).padStart(3, '0')
    : Math.round(ft).toLocaleString('en-US').replace(/,/g, ' ') + ' ft';
/** the altitude of the overhead pattern on the altimeter: h ft over the field (1 500 ft AGL: BMS Training Manual 3.3, Comms & Nav Book 1.4.1) + its elevation;
 *  to 10 ft, as the HUD. Elevation not known: h */
export const overheadMsl = (h, elev) => (elev == null || !isFinite(elev) ? h : Math.round((h + elev) / 10) * 10);
