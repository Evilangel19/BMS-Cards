// The offline coastlines in km of the theater, kept per region (moved from campaign.js in beta.93); the Smart cards get them too (core/smartcoast.js)
import { fromLL as mFromLL, theaterBounds as mBounds } from '../core/mapdata.js';
import { coastRegion } from '../core/mapconst.js';
import { setCoast } from '../core/smartcoast.js';
import basemap from '../data/basemap.js';

const COASTKM = {};
export async function coastKm() {
  const reg = coastRegion();
  if (!reg) return (setCoast([]), []);
  if (COASTKM[reg]) return (setCoast(COASTKM[reg]), COASTKM[reg]);
  const data = reg == 'med' ? (await import('../data/basemap-med.js')).default : basemap,
    [[la0, lo0], [la1, lo1]] = mBounds(),
    pad = 2,
    inBox = r => r.some(([lo, la]) => lo > lo0 - pad && lo < lo1 + pad && la > la0 - pad && la < la1 + pad);
  COASTKM[reg] = data.land.filter(inBox).map(r => r.map(([lo, la]) => mFromLL(la, lo)));
  setCoast(COASTKM[reg]);
  return COASTKM[reg];
}
