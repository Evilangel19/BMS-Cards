import { navRow } from '../core/weaponspage.js';
import { iffModes, seatIffCode } from '../core/iffseat.js';
import { mdcAuto } from './mdcfill.js';
import { CAM } from '../core/cam-core.js';
import { dtcKey, dtcValue, dtcEmpty, secOf, sitMetaRows, SIT_SEC } from '../core/mapdtc.js';
import { ST } from './state.js';
import { G, S, lines, view, routeDiffers, MERGED } from './dtcfile.js';
import { F, mirrorAll } from './datacard.js';
import { $ } from './base.js';
import { mapV } from './pages.js';
import { kbSet } from './kneeboard.js';
import { draw } from './cardview.js';
import { seatIdx, seatCodes } from './seat.js';
import { PERFP } from './perf.js';
import { jokerFor } from '../core/fuelplan.js';

// The datacard of a received mission is the sender's: what his DTC, his Link 16 / IFF files and his pilot list filled in (IFF, Link 16, laser, delivery data, pilots, MAR table...) is kept
// whenever the card is built again on this computer (another DTC opened, the flight selected again). ST.MSFCARD = {C, key, vals} is set by msfLoad; values changed by hand here (ST.MANK) win.
export function msfFreeze(fl) {
  const c = ST.MSFCARD;
  if (!c || c.C !== ST.C || !fl || !fl.id || c.key !== fl.id.n + ':' + fl.id.c) return;
  Object.keys(c.vals).forEach(k => {
    if (!ST.MANK || !ST.MANK.has(k)) F[k] = c.vals[k];
  });
}
export function applyDTC(fl) {
  applyDTC0(fl);
  // AAR fuel: the onload of Performance > AAR with its Fill to (1.4.0-beta.79), unless typed by hand
  if (ST.aarOnload && !(ST.MANK && ST.MANK.has('setf')))
    try {
      const v = ST.aarOnload();
      F.setf = v ? String(v) : '';
    } catch (e) {
      /* no refuelling for this flight */
    }
  msfFreeze(fl);
  seatCodes(); // B. CODE of the weapon profiles: the CONF-LSR code of the chosen seat
}
function applyDTC0(fl) {
  if (!lines.length) return;
  const g = (s, k) => G(s, k, '');
  for (let i = 0; i < 6; i++) {
    const c = g('EWS', `PGM ${i} Comment`);
    if (c) F['ews' + i] = c;
  }
  const al = g('ICP', 'Alow AGL'),
    ms = g('ICP', 'Alow MSL'),
    bf = g('ICP', 'Bingo_Fuel');
  if (al !== '') F.alow = String(Math.round(+al));
  if (ms !== '') F.msl = String(Math.round(+ms));
  if (bf !== '') {
    F.bingo = String(Math.round(+bf));
    F.joker = String(jokerFor(Math.round(+bf), PERFP.joker)); // the margin of the Performance page, as the fuel plan
  }
  // the laser: the TGP code of the DTC is the CONF-LSR code of the chosen seat (the B. CODE cells of the weapon profiles only show it: seatCodes)
  const tgp = g('Laser', 'LaserTGP');
  if (tgp !== '') F[`fl${seatIdx()}_5`] = tgp;
  const SUB = { 7: 'CCIP', 8: 'CCRP' },
    FZ = { 0: 'NSTL', 1: 'NOSE', 2: 'TAIL' };
  [1, 2].forEach(n => {
    const k = s => g('FCC_AGB', `Profile${n}_${s}`);
    if (k('Submode') === '') return;
    F[`wp${n}_mode`] = SUB[+k('Submode')] || '';
    F[`wp${n}_fuze`] = FZ[+k('Fuze')] || '';
    F[`wp${n}_sgl`] = +k('SGL/PAIR') ? 'PAIR' : 'SGL';
    F[`wp${n}_ad`] = (+k('C1_AD1') / 100).toFixed(2).padStart(5, '0');
    F[`wp${n}_hb`] = String(Math.round(+k('C2_BA'))).padStart(4, '0');
    F[`wp${n}_ang`] = String(Math.round(+k('Release_Angle')));
    F[`wp${n}_rp`] = String(+k('Release_Pulse') + 1);
    F[`wp${n}_spc`] = String(Math.round(+k('Release_Spacing')));
  });
  // the attack data of the card (Delivery section) are built again from the DTC and the A-G page every time: what is no longer there (offsets cleared, another attack) must not stay on the card; values typed by hand (MANK) are kept
  [
    'dmode',
    'dlab',
    ...['dv', 'dp', 'oa', 'ob'].flatMap(p => [0, 1, 2].map(i => p + i)),
    ...['ph', 'cl', 'pd', 'tn', 'ah', 'th', 'ia', 'is', 'rh', 'rs'].map(k => 'dl_' + k),
  ].forEach(k => {
    if (!ST.MANK || !ST.MANK.has(k)) F[k] = '';
  });
  const wc0 = ST.wpPage && ST.wpPage.card && ST.wpPage.card(),
    held = key => {
      const n = navRow(g('NAV OFFSETS', key));
      return [n.brg, n.rng, n.elev].some(x => +x);
    },
    modesel = (g('NAV OFFSETS', 'Modesel') || '').toUpperCase(),
    // the mode of the Delivery section: the DTC's (when it holds offsets of it) or the one of the attack applied on the A-G page
    ms2 =
      (modesel === 'VRP' || modesel === 'VIP') && (held(modesel) || held(modesel + 'PUP'))
        ? modesel
        : wc0
          ? String(wc0.ref).toUpperCase()
          : '';
  if (ms2 === 'VRP' || ms2 === 'VIP') {
    F.dmode = ms2;
    const fill = (key, pre) => {
      const n = navRow(g('NAV OFFSETS', key)),
        v = [n.brg, n.rng, n.elev].map(Number);
      if (v.some(x => x)) v.slice(0, 3).forEach((x, i) => (F[pre + i] = i ? x + ' ft' : String(x)));
    };
    fill(ms2, 'dv');
    fill(ms2 + 'PUP', 'dp');
    // attack data of the A-G page (written by its Apply): label, OA1 / OA2 rows of the steerpoint and the profile numbers
    const wc = wc0,
      n4 = navRow(g('NAV OFFSETS', ms2)).stpt || (wc && wc.stpt) || 0; // a loft needs no VRP row: the steerpoint is the one of the attack
    if (wc && String(wc.ref).toUpperCase() === ms2) {
      F.dlab = wc.label;
      if (wc.man) {
        const m = wc.man;
        F.dmode = ms2 + ' · STPT ' + m.stpt;
        [
          ['dv', m.dv],
          ['dp', m.dp],
          ['oa', m.oa],
          ['ob', m.ob],
        ].forEach(([pre, v]) => {
          if (v && v.some(x => +x)) v.forEach((x, i) => (F[pre + i] = i ? x + ' ft' : String(x)));
        });
      }
      [
        ['OA1-', 'oa'],
        ['OA2-', 'ob'],
      ].forEach(([a, pre]) => {
        const n = n4 ? navRow(g('NAV OFFSETS', a + n4), false) : null,
          v = n ? [n.brg, n.rng, n.elev].map(Number) : [];
        if (v.some(x => x)) v.forEach((x, i) => (F[pre + i] = i ? x + ' ft' : String(x)));
      });
      ['ph', 'cl', 'pd', 'tn', 'ah', 'th', 'ia', 'is', 'rh', 'rs'].forEach(k => {
        if (wc[k] !== undefined) F['dl_' + k] = String(wc[k]);
      });
    }
  }
  if (fl && ST.C) {
    const u6 = +g('Radio', 'UHF_6'),
      jt = CAM.jtac(ST.C, fl, u6 > 0);
    if (jt) {
      F.su4_0 = 'JTAC - ' + (jt.name || jt.cat);
      F.free = (F.free ? F.free + '\n' : '') + 'JTAC\tRedwolf/Eyeball/Troll + n. (random)';
      F.su4_3 = jt.loc;
      F.su4_2 = (u6 / 1000).toFixed(3);
      const sv = CAM.svc(ST.C, fl);
      if (sv) F.sn4 = sv.tm;
    } else {
      const fc = CAM.fac(ST.C, fl, u6 > 0);
      if (fc) {
        F.su4_0 = fc.ty;
        F.su4_2 = (u6 / 1000).toFixed(3);
        F.su4_3 = fc.loc;
        F.sn4 = fc.tm;
      }
    }
  }
  if (fl && ST.C && g('IFF', 'Mode2 Code') !== '') {
    const P = ST.IFFP && ST.IFFP[fl.owner],
      tot = CAM.totMs(ST.C, fl),
      { a2, a4 } = iffModes(P, fl);
    const DAY = 864e5,
      ap = fl.wps.map(p => p.arr).filter(Boolean),
      t0 = (fl.wps.find(p => p.act == 1) || { arr: ap[0] }).arr,
      t1 = Math.max(...ap),
      EV = [];
    for (let n = 0; n < 48; n++) {
      const c = g('IFF', `TIME ${n} Criteria`);
      if (c === '') break;
      let T = Math.floor(t0 / DAY) * DAY + (Math.floor(+c / 100) * 60 + (+c % 100)) * 60000;
      if (T <= t0) T += DAY;
      EV.push({ T, n });
    }
    const atAbs = (t, key) => {
      let b = -1,
        v = g('IFF', key);
      EV.forEach(e => {
        const x = g('IFF', `TIME ${e.n} ${key}`);
        if (x !== '' && e.T <= t && e.T > b) {
          b = e.T;
          v = x;
        }
      });
      return v;
    };
    let k4 = +g('IFF', 'Mode4 Key');
    if (P && P.M4Rotation) {
      const per = (24 * 3600000) / Math.max(1, Math.min(4, P.M4Rotation)),
        st = (fl.wps.find(p => p.arr) || { arr: tot }).arr;
      if ((Math.floor(tot / per) - Math.floor(st / per)) % 2) k4 = k4 == 1 ? 2 : 1;
    } else k4 = +atAbs(tot, 'Mode4 Key');
    const K = +g('IFF', 'Mode4 On') && a4 ? { 1: 'A', 2: 'B' }[k4] || '' : '',
      el = CAM.els0(ST.C, fl),
      fi = Math.max(
        0,
        el.findIndex(e => e.id.n == fl.id.n && e.id.c == fl.id.c)
      ),
      st2 = P && P.M2Setting !== undefined ? P.M2Setting : 0,
      st3 = P && P.M3Setting !== undefined ? P.M3Setting : 0;
    const c3 = atAbs(tot, 'Mode3A Code');
    // the code of each aircraft from the one of the DTC (core/iffseat.js): the same rule that writes the DTC for the chosen seat (app/seatdtc.js)
    const m2of = i => (+g('IFF', 'Mode2 On') && a2 ? seatIffCode(g('IFF', 'Mode2 Code'), fi, i, st2) : '');
    const m3of = i => (c3 ? seatIffCode(c3, fi, i, st3) : '');
    // what the IFF files give to each seat (modes 2 and 3): the MDC format shows the one of the chosen seat (mdcAuto -> core/mdcfill.js); kept and saved with the card
    for (let i = 0; i < 4; i++) F['fl' + i + '_m'] = i < CAM.nAcf(fl) ? [m2of(i), m3of(i)].join('|') : '';
    // the IFF cells of the MDC format (M1..M4): the ones of the lead until mdcAuto puts the ones of the chosen seat
    F.m1 = +g('IFF', 'Mode1 On') ? atAbs(tot, 'Mode1 Code') : '';
    F.m2 = m2of(0);
    F.m3 = m3of(0);
    F.m4 = K;
    for (let i = 0; i < CAM.nAcf(fl); i++) {
      let m2 = m2of(i);
      if (m2) m2 = '2 ' + m2;
      else {
        const v3 = m3of(i);
        if (v3) m2 = '3 ' + v3;
      }
      const tx = [m2, K].filter(Boolean).join(' ');
      if (tx) F['fl' + i + '_6'] = tx;
    }
    {
      const show3 = [0, 1, 2, 3].some(q => /^3 /.test(F['fl' + q + '_6'] || '')),
        k4f = t => (+g('IFF', 'Mode4 On') && a4 ? { 1: 'A', 2: 'B' }[+atAbs(t, 'Mode4 Key')] || '' : ''),
        c3at = t => {
          const v = atAbs(t, 'Mode3A Code');
          if (v === '') return '';
          const o = parseInt(v, 8),
            y = o & 63,
            b = [4, 24, 44].find(q => y >= q && y - q < 20);
          return b === undefined ? '' : (((o >> 6) << 6) | (b + fi * 4)).toString(8).padStart(4, '0');
        },
        out = [];
      let pk = k4f(t0),
        p3 = show3 ? c3at(t0) : '';
      EV.map(e => e.T)
        .filter(T => T > t0 && T <= t1)
        .sort((x, y) => x - y)
        .forEach(T => {
          const k = k4f(T),
            c = show3 ? c3at(T) : '',
            s = [];
          if (show3 && c && c !== p3) {
            s.push('M3 ' + c);
            p3 = c;
          }
          if (k && k !== pk) {
            s.push('M4 ' + k);
            pk = k;
          }
          if (s.length)
            out.push(
              (q =>
                String(Math.floor(q / 36e5) % 24).padStart(2, '0') +
                ':' +
                String(Math.floor(q / 6e4) % 60).padStart(2, '0'))(T) +
                ' ' +
                s.join(' ')
            );
        });
      if (out.length)
        F.free =
          (F.free ? F.free + '\n' : '') + 'IFF\tfrom ' + out.slice(0, 3).join(' | ') + (show3 ? ' (M3 Leader)' : '');
    }
  }
  [
    ['target_98', 'pri', 'll1', 'STPT 99'],
    ['target_97', 'sec', 'll2', 'STPT 98'],
  ].forEach(([k, fk, lk, dn]) => {
    if (ST.MANK && ST.MANK.has(fk)) return;
    const s = g('STPT', k)
      .split(',')
      .map(x => x.trim());
    if (s.length >= 4 && (+s[0] || +s[1]) && ST.C) {
      F[fk] = s[4] && !/^not set$/i.test(s[4]) ? s[4] : dn;
      F[lk] = CAM.geoLL(ST.C, +s[1] / 3280.84, +s[0] / 3280.84);
      F[fk + '_alt'] = +s[2] ? String(Math.round(-s[2])) : ''; // feet, for the ELEV cell of the MDC
    }
  });
}
/* ATO column: mission categories > packages > flights, for one faction at a time. The player's faction (from the campaign's player squadron) is selectable; other factions can be read but are locked (red). Only F-16 flights fill the datacard. */
// a DTC steerpoint was changed on the map: keep the DTC page and the datacard (STPT 98 / 99 -> secondary / primary) in step
export function dtcSet(g, slot, patch, fromPage) {
  const k = dtcKey(g, slot),
    s = secOf(g);
  S(s, k, dtcValue(g, G(s, k, ''), patch));
  afterDtc(k, fromPage);
}
export function dtcClear(g, slot, fromPage) {
  const k = dtcKey(g, slot);
  S(secOf(g), k, dtcEmpty(g));
  afterDtc(k, fromPage);
}
// the F-15 SIT lines are shown and edited when the kneeboard of the flight is the F-15 one (the aircraft of the Datacard package); window.__sitOn forces it (tests)
export const sitOn = () =>
  typeof window != 'undefined' && window.__sitOn != null ? !!window.__sitOn : kbSet().id == 'f15';
// the looks of an F-15 SIT line (name, shown, colour, dash): [F15_SIT_LINES] SITLINE_<n>_...
export function sitSetMeta(n, patch, fromPage) {
  sitMetaRows(n, patch).forEach(([k, v]) => S(SIT_SEC, k, v));
  afterDtc('SITLINE_' + n, fromPage);
}
// the open DTC holds something that is not in its file yet (a change, the route of the flight, copies of a line to merge)
export const dtcToWrite = () => lines.length > 0 && (lines.some(l => l.dirty) || routeDiffers() || MERGED.length > 0);
export function dtcBtns() {
  const d = lines.some(l => l.dirty);
  [
    ['saveow', !d && !routeDiffers() && !MERGED.length], // the route of the flight is also written
    ['dtcrev', !d],
  ].forEach(([i, n]) => {
    const b = $(i);
    if (b) b.classList.toggle('nil', n);
  });
}
// the whole DTC changed at once (undo of the changes, mission applied): the datacard shows the DTC again
export function dtcReloaded() {
  afterDtc('target_98', true);
  mirrorAll();
  applyDTC();
  mdcAuto();
  draw();
}
export function afterDtc(k, fromPage) {
  dtcBtns();
  try {
    ST.wpPage && ST.wpPage.refresh && ST.wpPage.refresh();
  } catch (e) {}
  try {
    view();
  } catch (e) {}
  if (fromPage) {
    try {
      if (mapV.isReady()) mapV.refreshDtc();
    } catch (e) {}
  }
  if (ST.C && /^(target_9[78]|wpntarget_\d+)$/.test(k)) {
    [
      ['target_98', 'pri', 'll1', 'STPT 99'],
      ['target_97', 'sec', 'll2', 'STPT 98'],
    ].forEach(([kk, fk, lk, dn]) => {
      if (ST.MANK && ST.MANK.has(fk)) return;
      const q = G('STPT', kk)
        .split(',')
        .map(x => x.trim());
      if (q.length >= 4 && (+q[0] || +q[1])) {
        F[fk] = q[4] && !/^not set$/i.test(q[4]) ? q[4] : dn;
        F[lk] = CAM.geoLL(ST.C, +q[1] / 3280.84, +q[0] / 3280.84);
        F[fk + '_alt'] = +q[2] ? String(Math.round(-q[2])) : '';
      } else {
        F[fk] = '';
        F[lk] = '';
      }
    });
    mdcAuto();
    draw();
  } else if (/^ppt_\d+$/.test(k)) {
    mdcAuto();
    draw();
  }
}
