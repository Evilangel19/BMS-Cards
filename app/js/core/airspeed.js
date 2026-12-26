// @ts-check
// The speeds the pilot reads. The calculations of the pages use the true airspeed (TAS); a card always gives the calibrated airspeed (KCAS), the scale of
// the HUD (TO 1F-16CMAM-34-1-1 BMS, Velocity Switch: CAS is the scale in dogfight and with the gear down; AFMAN 11-2F-16 Vol 3 gives its limits in KCAS;
// the FCR gives the speed of the target in KCAS too). User, 2026-12-25. Standard atmosphere, with the compressibility. Pure functions, no DOM.
import { atmos, cas } from './airperf.js';

/** the calibrated airspeed (kt) of a true airspeed (kt) at an altitude (ft MSL) */
export function kcasOf(tas, altFt) {
  const A = atmos(Math.max(0, +altFt || 0));
  return cas((+tas || 0) / A.a, A);
}
/** the same, a whole number for the cards */
export const kcas = (tas, altFt) => Math.round(kcasOf(tas, altFt));
/** the value beside a speed slider: the TAS it moves and, under it, the KCAS of the cards (HTML) */
export const spdHtml = (tas, altFt) => `${Math.round(+tas || 0)} KTAS<small>${kcas(tas, altFt)} KCAS</small>`;
/** the value beside an altitude slider, with its reference under it: MSL, as the HUD (Dash-34 BMS 2.1.7.6.17) (HTML). txt: the number with ' ft' */
export const mslHtml = txt => `${txt}<small>MSL</small>`;
