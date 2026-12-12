// @ts-check
// The tankers of BMS 4.36+ and the refuelling method of an aircraft (the datacard picks the tankers with it: rules/support.js; Performance > AAR:
// core/aar.js). Drogue (probe): KC-135, KC/DC-10, KC-130H, C-160R NG, IL-78M; boom: KC-135 and KC/DC-10. A-A TACAN: the KC-10 gives distance and bearing,
// the KC-135 and the KC-130H the distance only.

// aircraft refuelled with a probe (a drogue tanker); the others take the boom
export const PROBE =
  /F\/A-18|F-18|EF-18|CF-188|AV-8|Harrier|F-14|Tornado|Typhoon|EF-2000|Rafale|Mirage|^A-4|^A-6|EA-6|^S-3|Su-30|Su-33|J-15|MiG-29K|F-35[BC]/i;
export const methodOf = ac => (PROBE.test(String(ac || '')) ? 'probe' : 'boom');
/** @type {[RegExp, {boom: boolean | null, drogue: boolean | null, tcn: string, kcas: number, rate: number, est: boolean}][]} */
// kcas: the speed on the track and while it refuels; rate: lb a minute of fuel to the receiver. Measured by the user in BMS 4.38.2 (2026-11): the KC-135
// flies 310 KCAS (F-16 HUD) and gives 1,000 lb in 30 s; the KC-10 1,000 lb in 20 s; the KC-130 flies 280-300 KCAS (290 taken) and gives 1,000 lb in
// 40-60 s (50 s taken). The KC-10 speed and the C-160 / IL-78 are not measured: est marks them.
const TANKERS = [
  [/KC-10|DC-10/i, { boom: true, drogue: true, tcn: 'brg', kcas: 310, rate: 3000, est: true }],
  [/C-135/i, { boom: true, drogue: true, tcn: 'dme', kcas: 310, rate: 2000, est: false }],
  [/C-130/i, { boom: false, drogue: true, tcn: 'dme', kcas: 290, rate: 1200, est: false }],
  [/C-160/i, { boom: false, drogue: true, tcn: '', kcas: 310, rate: 1000, est: true }],
  [/IL-78/i, { boom: false, drogue: true, tcn: '', kcas: 310, rate: 1000, est: true }],
];
/** the speed (KCAS) and the flow (lb a minute) of a tanker type; est: not measured (the KC-135 values or an estimate) */
export function tankerPerf(type) {
  const t = TANKERS.find(([re]) => re.test(String(type || '')));
  return t ? { kcas: t[1].kcas, rate: t[1].rate, est: t[1].est } : { kcas: 310, rate: 1000, est: true };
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
