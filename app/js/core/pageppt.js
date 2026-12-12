// @ts-check
// A PPT that a page writes into the DTC (A-G > Maverick: the Boresight point; Performance > AAR: the rendezvous point on the ARIP and the tanker on the
// anchor). The page keeps the slot it wrote; its button then writes the point, moves it to where the page puts it now, or removes it. A PPT of the same
// name placed by hand in another slot is not touched. The names are the types of the threat list of BMS (Ppt.ini: BST BORESIGHT, RVP Rendezvous Point,
// TNK TANKER).

/** the PPT is "at" the point of the page within 50 m (the sliders of the Boresight move it by 0.1 NM = 185 m) */
export const PPT_AT_KM = 0.05;

/** the look of the button for what it does now: light green to write or move (it writes in the DTC), red to remove (1.4.0-beta.78: the button
 * took only the red class after a write, so a Remove stayed green and the next Write turned dark grey) */
export const pptCls = act => (act == 'remove' ? 'btn g rd' : 'btn');
/** @param {Element} b @param {'write'|'move'|'remove'} act */
export function pptLook(b, act) {
  b.classList.toggle('g', act == 'remove');
  b.classList.toggle('rd', act == 'remove');
}

/**
 * What the button of a page PPT does now.
 * @param {{slot:number, name:string, x:number, y:number}[]} ppts the PPT of the DTC (x, y in km)
 * @param {number|null|undefined} slot the slot the page wrote (null: none yet)
 * @param {string} name the PPT type (BST, RVP, TNK)
 * @param {{x:number, y:number}|null} at where the page puts the point now (km), null: no point
 * @returns {{act:'write'|'move'|'remove', p?:any}}
 */
export function pptAct(ppts, slot, name, at) {
  const lo = s => String(s || '').toLowerCase(),
    p = slot == null ? null : (ppts || []).find(q => q.slot === slot && lo(q.name) === lo(name));
  if (!p) return { act: 'write' };
  if (!at || Math.hypot(p.x - at.x, p.y - at.y) < PPT_AT_KM) return { act: 'remove', p };
  return { act: 'move', p };
}

/**
 * Does the DTC already hold the NAV OFFSETS rows a page writes (TASMO, DEAD, AAR: Write OA1 / OA2)? Then the button has nothing new to write and is
 * dimmed (1.4.0-beta.78). The numbers are compared, not the text ("125" = "125.000000").
 * @param {(key:string)=>string} get a row of the DTC
 * @param {[string, string][]} rows [key, "brg,rng,elev"] as the page writes them
 */
export function oaHeld(get, rows) {
  const num = v =>
    String(v || '')
      .split(',')
      .map(x => +x);
  return (
    !!rows.length &&
    rows.every(([k, v]) => {
      const a = num(v),
        b = num(get(k));
      return b.length >= a.length && a.every((x, i) => Math.abs(x - b[i]) < 0.05);
    })
  );
}
