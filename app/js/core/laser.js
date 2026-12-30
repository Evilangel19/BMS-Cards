// The laser of the A-G pages (1.5.0-beta.87, user): which weapons guide on a laser, when the laser of the TGP starts, the targeting pods of the
// loadout and the check that someone can lase. Pure functions, no DOM.
//
// Sources:
// - TO 1F-16CMAM-34-1-1 BMS 4.2.8.1: Paveway II lase 12 s before the impact, Paveway III 20 s or more; 4.2.8.1.3: the bomb code is set in the UI
//   LOADOUT and cannot change in flight, the TGP code must be the code of the bombs (yours, or your wingman's to buddy lase).
// - TO 4.2.11 (Dual mode weapons): the GBU-54 Laser JDAM guides on a laser with its receiver on AFTER (SMS CNTL page 2); a short lasing is enough on
//   a target that does not move. The GBU-49 (Enhanced Paveway II) lases as a Paveway II (user, 2026-12-29).
// - TO 2.6.1.7.4: LST codes 1111-1788. TO 4.2.11.1.2: Laser JDAM codes 1511-1788.
// - BMS Training Manual 11.1: the default laser code of a TE is 1688. CAS mission (pp. 370-371): the JTAC of BMS lases on request (radio menu 5)
//   with the code of the bombs set in the UI.
// - WCD Guidance flag 8: laser guided (bmsdata parseBombTable).

export const LASER_CODE_DEF = 1688; // Training Manual 11.1: the default code of a TE (user, 2026-12-29: the default when the DTC has none)
export const CODE_MIN = 1111; // TO 2.6.1.7.4: the LST code range 1111-1788
export const CODE_MAX = 1788;

const PW2 = /GBU-?(10|12|16|49)(?!\d)/i; // Paveway II (the GBU-49 is the Enhanced Paveway II)
const PW3 = /GBU-?(22|24|27|28)(?!\d)/i; // Paveway III
const LJDAM = /GBU-?54(?!\d)/i; // Laser JDAM

/**
 * The kind of laser guidance of a weapon: 'pw2', 'pw3', 'ljdam', 'lgb' (another laser guided bomb: KAB-L, BGL...), 'mav' (the AGM-65L), or null.
 * @param {string} name the WCD name
 * @param {number} [guid] the WCD Guidance flags
 */
export function laserKind(name, guid = 0) {
  const n = String(name || '');
  if (/AGM-?65L/i.test(n)) return 'mav';
  if (LJDAM.test(n)) return 'ljdam';
  if (PW2.test(n)) return 'pw2';
  if (PW3.test(n)) return 'pw3';
  if ((+guid & 8) === 8) return 'lgb';
  return null;
}

/**
 * The laser start time of the TGP for a kind (s before the impact), or null when the kind needs none from the page (the Laser JDAM: a short lasing;
 * the AGM-65L: the laser is on before the launch).
 */
export function laserStart(kind) {
  if (kind == 'pw2') return 12; // TO 4.2.8.1
  if (kind == 'pw3') return 20; // TO 4.2.8.1: 20 s or more
  if (kind == 'lgb') return 8; // ESTIMATED (user, 2026-12-29): KAB-L, BGL and the other laser bombs, no source
  return null;
}

// the targeting pods of the WCD (AN/AAQ-14 LANTIRN, AAQ-28 Litening, AAQ-33 Sniper, ATLIS, Damocles, PDLCT, Sapsan, EOTGP, the ATFLIR and the AAS-38 of the F/A-18, the TGP of the B-1 and the
// Rafale); not the navigation pods (AN/AAQ-13, J/AAQ-2), not the AAS-35 (it only sees a laser), not the recon and ECM pods
const TGP =
  /AAQ-?(14|28|33)\b|ASQ-?228|ATFLIR|AAS-?38|SNIPER|LITENING|LANTIRN|ATLIS|DAMOCLES|PDLCT|SAPSAN|EOTGP|\bTGP\b/i;
export const isTgp = name => TGP.test(String(name || '')) && !/NAVPOD/i.test(String(name || ''));

/** a code the TGP, the LST and the bombs accept: 1111-1788, each digit 1-8 after the first (as the UFC takes it) */
export function codeOk(c) {
  const s = String(c == null ? '' : c).trim();
  return /^1[1-7][1-8][1-8]$/.test(s) && +s >= CODE_MIN && +s <= CODE_MAX;
}
/** the cells of the datacard with a laser code (1.5.0-beta.97): the CONF-LSR of an aircraft, the B. CODE of a weapon profile */
export const isCodeCell = k => /^(fl\d_5|wp\d_bc)$/.test(k);
/** what such a cell takes: a code the TGP takes, or nothing ('' and the '---' of an empty place) */
export const cellCodeOk = v => /^-*$/.test(String(v == null ? '' : v).trim()) || codeOk(v);
export const codeText = v =>
  `${String(v).trim()} is not a laser code. Use a code from 1111 to 1788: the second digit is 1 to 7, the last two are 1 to 8.`;

/**
 * Who lases: o = {kind (laserKind), tgp (the aircraft that must lase has a TGP: true / false, null when the loadout is not known), jtac (a JTAC
 * supports the flight), other (the number of another aircraft of the flight with a TGP; 0 or missing: none)}.
 * @returns {{level: 'red' | 'yellow' | null, text: string}}
 */
export function laseCheck(o) {
  if (!o || !o.kind || o.tgp !== false) return { level: null, text: '' };
  if (o.jtac)
    return {
      level: 'yellow',
      text: 'No TGP in the loadout: ask the JTAC for the laser (radio menu 5). He lases with the code of your weapons',
    };
  if (o.other)
    return { level: 'red', text: 'No TGP on this aircraft. #' + o.other + ' has one and must lase for this weapon' };
  return { level: 'red', text: 'No TGP in the loadout: nobody can lase for this weapon' };
}
