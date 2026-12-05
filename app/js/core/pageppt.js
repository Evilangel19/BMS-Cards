// @ts-check
// A PPT that a page writes into the DTC (A-G > Maverick: the Boresight point; Performance > AAR: the rendezvous point on the ARIP and the tanker on the
// anchor). The page keeps the slot it wrote; its button then writes the point, moves it to where the page puts it now, or removes it. A PPT of the same
// name placed by hand in another slot is not touched. The names are the types of the threat list of BMS (Ppt.ini: BST BORESIGHT, RVP Rendezvous Point,
// TNK TANKER).

/** the PPT is "at" the point of the page within 50 m (the sliders of the Boresight move it by 0.1 NM = 185 m) */
export const PPT_AT_KM = 0.05;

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
