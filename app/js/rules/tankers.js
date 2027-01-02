// @ts-check
// The tankers of BMS 4.36+ and the refuelling method of an aircraft (the datacard picks the tankers with it: rules/support.js; Performance > AAR:
// core/aar.js). Drogue (probe): KC-135, KC/DC-10, KC-130H, C-160R NG, IL-78M; boom: KC-135 and KC/DC-10. A-A TACAN: the KC-10 gives distance and bearing,
// the KC-135 and the KC-130H the distance only.

// aircraft refuelled with a probe (a drogue tanker); the others take the boom
export const PROBE =
  /F\/A-18|F-18|EF-18|CF-188|AV-8|Harrier|F-14|Tornado|Typhoon|EF-2000|Rafale|Mirage|^A-4|^A-6|EA-6|^S-3|Su-30|Su-33|J-15|MiG-29K|F-35[BC]/i;
export const methodOf = ac => (PROBE.test(String(ac || '')) ? 'probe' : 'boom');
// kcas: the speed while it refuels; rate: lb a minute of fuel to the receiver; idle: the KTAS on station with no receiver. Measured by the user in BMS
// 4.38.2 (2026-11, and the recording of 2027-01-02): the KC-135 refuels at 310 KCAS (F-16 HUD), gives 1,000 lb in 30 s and flies 390 KTAS with no receiver;
// the KC-10 1,000 lb in 20 s; the KC-130 flies 280-300 KCAS (290 taken) and gives 1,000 lb in 40-60 s (50 s taken), 311 KTAS between its two track
// steerpoints in the campaign files. The KC-10 speed and the C-160 / IL-78 are not measured: est marks them. With a receiver the speed and the altitude are
// those of the receiver (refuelPerf).
/** @type {[RegExp, {boom: boolean | null, drogue: boolean | null, tcn: string, kcas: number, rate: number, idle: number, est: boolean}][]} */
const TANKERS = [
  [/KC-10|DC-10/i, { boom: true, drogue: true, tcn: 'brg', kcas: 310, rate: 3000, idle: 390, est: true }],
  [/C-135/i, { boom: true, drogue: true, tcn: 'dme', kcas: 310, rate: 2000, idle: 390, est: false }],
  [/C-130/i, { boom: false, drogue: true, tcn: 'dme', kcas: 290, rate: 1200, idle: 311, est: false }],
  [/C-160/i, { boom: false, drogue: true, tcn: '', kcas: 310, rate: 1000, idle: 311, est: true }],
  [/IL-78/i, { boom: false, drogue: true, tcn: '', kcas: 310, rate: 1000, idle: 390, est: true }],
];
/** How BMS 4.38 flies a tanker on station near the player (measured in a recording of 4.38.2 with two KC-135R, and the post of the BMS developer of the
 * tanker code, December 2026). All the rules that change with the version of BMS are here: the next update of BMS has the wind on the tanker, a track
 * that is symmetrical over the ground and turns at 10-25° of bank. Then measure again and change this block only.
 * No wind on the tanker. Near the anchor (the first track steerpoint) it flies an oval: OVER_NM past the anchor, a turn at BANK, LEG_S seconds towards the
 * second steerpoint, a turn, back. After the call (CALL_NM at most) it flies the whole track and goes to the altitude of the receiver (refuelPerf). */
export const TANKER_RULES = {
  bank: 28.8,
  over: 2.5,
  legS: 140,
  callNm: 10,
  refAlt: 22000, // ft, without the file of the receiver (the F-16); or the altitude of its plan when it is lower (User Manual 10.7.1)
  wind: false,
};
/** the speed (KCAS) and the flow (lb a minute) of a tanker type, its KTAS with no receiver; est: not measured (the KC-135 values or an estimate) */
export function tankerPerf(type) {
  const t = TANKERS.find(([re]) => re.test(String(type || '')));
  return t
    ? { kcas: t[1].kcas, rate: t[1].rate, idle: t[1].idle, est: t[1].est }
    : { kcas: 310, rate: 1000, idle: 390, est: true };
}
/** the speed (KCAS) and the altitude (ft) of a tanker after the call of a receiver: refuel_speed_kts and refuel_altitude_ft of air_air_refuel in the file
 * of the receiver (Sim/Acdata), not those in the file of the tanker. User Manual 10.7.1: the lower of its plan and the file of the aircraft, for
 * aircraft as the A-10. Measured in two recordings of 2027-01-02: the same KC-135 at 20,000 ft with two F/A-18D, then at 22,000 ft with the F-16s, 310 KCAS
 * for both, as their files. A speed other than 310 is not measured: est. The KC-130 was measured at 280-300 KCAS: not above its own speed.
 * rx: {kcas, alt} of the file, null without it. */
export function refuelPerf(type, ac, rx) {
  const K = tankerPerf(type),
    slow = /C-130/i.test(String(type || ''));
  if (rx && rx.kcas > 0 && rx.alt > 0)
    return {
      kcas: slow ? Math.min(K.kcas, rx.kcas) : rx.kcas,
      alt: rx.alt,
      est: slow ? rx.kcas < K.kcas : rx.kcas != 310,
    };
  const hornet = /F\/A-18|F-18|CF-188/i.test(String(ac || ''));
  return { kcas: K.kcas, alt: hornet ? 20000 : TANKER_RULES.refAlt, est: !!ac && !hornet && !/F-16/i.test(String(ac)) };
}
/** what a tanker type gives: {boom, drogue (true, false or null: not known), tcn: 'brg' (distance and bearing), 'dme' (distance only), '' (not known)} */
export function tankerKind(type) {
  const t = TANKERS.find(([re]) => re.test(String(type || '')));
  return t ? { boom: t[1].boom, drogue: t[1].drogue, tcn: t[1].tcn } : { boom: null, drogue: null, tcn: '' };
}
/** true when the tanker refuels this method, false when it cannot, null when the type is not known */
export function serves(type, method) {
  const k = tankerKind(type);
  return method == 'probe' ? k.drogue : k.boom;
}
/** the tanker to take first: 2 = made for the method (the boom for a boom aircraft, a drogue-only tanker for a probe one, so the boom tankers stay
 * free), 1 = it refuels the method (a KC-135 or KC-10 for a probe aircraft) or the type is not known, 0 = it cannot */
export function prefer(type, method) {
  const s = serves(type, method);
  if (s === false) return 0;
  if (s === null) return 1;
  return method == 'probe' && tankerKind(type).boom ? 1 : 2;
}
