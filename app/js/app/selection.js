import { BMS_TESTED } from '../core/version.js';
import { coastKm } from './coast.js';
import { CAM } from '../core/cam-core.js';
import { groupPackages, playerPick } from '../core/ato.js';
import { ST } from './state.js';
import { F, FD, XD, dEl, CYC, buildForm } from './datacard.js';
import { $, esc } from './base.js';
import { ATOCAT, ATOL, ATOOPEN, PLAYER, atoCloseState, atoSearch, teSide } from './ato.js';
import { wxApply, wxPrep, campDir } from './campaign.js';
import { join as joinPath, listDir, readBytes, isDesktop } from '../platform/desktop.js';
import { applyDTC, msfFreeze, dtcBtns } from './dtcapply.js';
import { mdcAuto } from './mdcfill.js';
import { roeAuto, roeRefresh } from './roepage.js';
import { MFD, draw } from './cardview.js';
import { perfFill, bvrAuto } from './perf.js';
import { msaFill } from './msafill.js';
import { busyEnd, busyStart } from '../core/busy.js';
import { seatCheck, seatEnter } from './seat.js';
import { setMagRef } from '../core/magvar.js';

// Manual datacard changes are kept per flight (OVR: flight id -> {field: value}); they are the difference from the automatic fill (AUTO) and are put back when the flight is selected again
export const fkey = f => (f && f.campId != null ? String(f.campId) : null);
export const manDiff = () => {
  if (!ST.AUTO) return {};
  const o = {};
  ST.MANK.forEach(k => {
    if ((F[k] || '') !== (ST.AUTO[k] || '')) o[k] = F[k] || '';
  });
  return o;
}; // only the fields the user typed (the DTC and the rules also write into F)
export const hasMan = () => Object.keys(manDiff()).length > 0 || [...ST.OVR.values()].some(o => Object.keys(o).length);
export const flMan = f => {
  const k = fkey(f);
  return k != null && (k === ST.CURK ? Object.keys(manDiff()).length > 0 : ST.OVR.has(k));
};
export function markMan() {
  const df = manDiff();
  [...FD, ...MFD].forEach(d => {
    if (d.el) d.el.classList.toggle('man', d.k in df);
  });
  const r = $('rstf');
  if (r) r.style.display = Object.keys(df).length ? '' : 'none';
  document.querySelectorAll('#ato .fl').forEach(el => {
    const e = ATOL[+el.dataset.i];
    el.classList.toggle('man', !!e && flMan(e.f));
  });
}
// before anything that rebuilds every flight from scratch (other campaign, date, weather): the changes would be lost
export async function discardOk() {
  if (!hasMan()) return true;
  return await confirm('The datacard changes you made by hand will be discarded. Continue?');
}
export function manClear() {
  ST.LDX = new Map();
  ST.OVR = new Map();
  ST.L16OV = new Map(); // the Link 16 changes of the flights (app/l16link.js)
  ST.AUTO = null;
  ST.FTGT = null;
  ST.CURK = null;
  ST.MANK = new Set();
  ST.DCHAND = false;
  ST.XBASE = undefined;
}
// no campaign: the datacard goes back to empty as well (the map and the lists are empty already)
export function cardClear() {
  manClear();
  ST.MAPSHOT = null;
  ST.ATOSEL = null;
  FD.forEach(d => (F[d.k] = ''));
  XD.forEach(k => (F[k] = ''));
  buildForm();
  markMan();
  draw();
}
export function apply(i, mode) {
  if (mode !== 'reset' && mode !== 'fresh' && ST.CURK !== null && ST.AUTO) {
    const df = manDiff();
    if (Object.keys(df).length) ST.OVR.set(ST.CURK, df);
    else ST.OVR.delete(ST.CURK);
  }
  ST.MAPSHOT = null;
  ST.XBASE = undefined; // the other data of the mission (Weapons, HARM, BVR, tankers, map picture) start again from here
  ST.ATOSEL = ST.CL[i] && ST.CL[i].f;
  if (ST.ATOSEL) teSide(ST.ATOSEL.owner);
  if (ST.ATOSEL && ST.ATOSEL.owner == PLAYER) {
    ATOOPEN.add(ST.ATOSEL.pkg.n + ':' + ST.ATOSEL.pkg.c);
    const pg = groupPackages(ATOL.filter(z => z.pkg == ST.ATOSEL.pkg.n + ':' + ST.ATOSEL.pkg.c))[0];
    if (pg) ATOCAT.add(pg.cat);
    ST.VIEW = PLAYER;
  }
  {
    // the magnetic variation of the pages without a place of their own (attack, SEAD, DEAD, Target headings): the middle of the route of the flight
    const w = ((ST.CL[i] && ST.CL[i].f && ST.CL[i].f.wps) || []).filter(p => isFinite(p.x) && isFinite(p.y));
    if (w.length) setMagRef(w.reduce((a, p) => a + p.x, 0) / w.length, w.reduce((a, p) => a + p.y, 0) / w.length);
    else setMagRef();
  }
  FD.forEach(d => (F[d.k] = ''));
  XD.forEach(k => (F[k] = ''));
  {
    const lf = ST.CL[i].f,
      G = CAM.loadGroups(lf);
    if (!ST.LDX) ST.LDX = new Map();
    if (G.length > 1) CYC.ldsel = G.map(g => g.label);
    else delete CYC.ldsel;
    Object.assign(F, CAM.fillCard(ST.C, lf, ST.LDX.get(fkey(lf)) | 0));
    ST.FTGT = { k: fkey(lf), pri: F.pri, ll1: F.ll1, sec: F.sec, ll2: F.ll2 }; // the targets of the flight, under STPT 99 / 98 (app/dtcapply.js dtcTargets)
  }
  wxApply(i, (k, v) => {
    F[k] = v;
  });
  if (ST.L16) {
    const f = ST.CL[i].f,
      b = ST.L16[f.campId];
    if (b) {
      const n = CAM.nAcf(f);
      for (let q = 0; q < n; q++)
        F['fl' + q + '_3'] =
          b.s +
          (q + 1) +
          (b.mc >= 0 ? ' MC ' + b.mc : '') +
          (b.fc >= 0 ? ' FC ' + b.fc : '') +
          (b.ew >= 0 ? ' SC ' + b.ew : '');
      F.dl0_fc = b.fc >= 0 ? String(b.fc) : '';
      F.dl0_mc = b.mc >= 0 ? String(b.mc) : '';
      F.dl0_sc = b.ew >= 0 ? String(b.ew) : ''; // the Special channel (EW), not in the MDC format: the Link 16 file of the DTC has it
    }
    CAM.els0(ST.C, f)
      .slice(0, 5)
      .forEach((e, q) => {
        const t = ST.L16[e.campId];
        if (t) F['pk' + q + '_4'] = t.s + '1';
      });
  }
  seatCheck(); // the seat chosen must exist in this flight
  ST.MANK = new Set(); // the changes by hand of the flight before are not of this one (STPT 99 / 98 would be left out); its own come back below
  applyDTC(ST.CL[i].f);
  mdcAuto();
  roeAuto(ST.CL[i].f); // ROE / SOP: the default of the squadron for this kind of mission
  dtcBtns(); // Write DTC is on when the route of this flight is not in the DTC yet
  [
    ['ab', 3, 7],
    ['fl', 4, 7],
    ['pk', 5, 7],
    ['su', 5, 4],
  ].forEach(([p, n, m]) => {
    for (let r = 0; r < n; r++) {
      const ks = [];
      for (let c = 0; c < m; c++) if (FD.some(d => d.k === `${p}${r}_${c}`)) ks.push(`${p}${r}_${c}`);
      if (ks.some(k => F[k] && F[k] !== '---'))
        ks.forEach(k => {
          if (!F[k]) F[k] = '---';
        });
    }
  });
  if (mode !== 'reset') msfFreeze(ST.CL[i].f);
  {
    const k = fkey(ST.CL[i].f);
    ST.AUTO = {};
    FD.forEach(d => {
      ST.AUTO[d.k] = F[d.k] || '';
    });
    XD.forEach(k => {
      ST.AUTO[k] = F[k] || '';
    });
    ST.CURK = k;
    ST.MANK = new Set();
    if (mode === 'reset') ST.OVR.delete(k);
    else if (ST.OVR.has(k)) {
      Object.assign(F, ST.OVR.get(k));
      ST.MANK = new Set(Object.keys(ST.OVR.get(k)));
    }
  }
  seatEnter(); // B. CODE and the callsign of the pilot on his seat, with the final manual changes
  buildForm();
  markMan();
  draw();
  atoSearch();
  perfFill(i);
  wxPrep(i);
  msaFill(i);
  bvrAuto(i);
  if (ST.roeBlocks) ST.roeBlocks(); // the A-A or A-G block of the ROE, from the page of the mission (app/pages.js)
  roeRefresh(); // the page ROE / SOP shows this flight
  // the A-G page shown: its sub-page (Interdiction, HARM, TASMO) follows the flight chosen (beta.92: it showed the flight before)
  try {
    const wp = document.getElementById('wp');
    if (wp && wp.offsetParent && ST.wpPage && ST.wpPage.refresh) ST.wpPage.refresh();
  } catch (e) {}
  // the Briefing room follows the flight of its briefer
  try {
    window.dispatchEvent(new Event('bms:flight'));
  } catch (e) {}
}
// the flight the player chose in the campaign (a seat of it taken by a player, saved in the campaign file), else the next flight of the player's squadron
// (the first to take off from the campaign time on, else its first one); null: none (a random flight of the player's faction)
export function playerFlight() {
  const C = ST.C,
    L = ST.CL.map((x, i) => ({ i, f: x.f, t: (x.f.wps[0] && x.f.wps[0].arr) || 0 }));
  const p = playerPick(L, C.now);
  if (p) return { i: p.i, seat: p.f.pslots.findIndex(v => v != 255) };
  const sq = L.filter(x => C.playerSq && x.f.sqd && x.f.sqd.n == C.playerSq).sort((a, b) => a.t - b.t),
    nx = sq.find(x => !C.now || x.t >= C.now) || sq[0];
  return nx ? { i: nx.i, seat: -1 } : null;
}
export const pick = () => {
  const all = ST.CL.map((_, i) => i),
    mine = all.filter(i => ST.CL[i].f.owner == ST.C.playerTeam),
    hi = mine.filter(i => CAM.isHiFi((ST.CL[i].f && ST.C.D.ac[ST.CL[i].f.c.i]) || '')),
    hi2 = all.filter(i => CAM.isHiFi(ST.C.D.ac[ST.CL[i].f.c.i] || ''));
  return hi.length ? hi : mine.length ? mine : hi2.length ? hi2 : all;
};
// The owners of the untouched objectives are in the scenario file the campaign was saved from (Save3.cam ...: the campaign file holds only the changes): looked for in the Campaign folder
export async function loadBaseOwners(C) {
  try {
    if (!C || !C.base || !isDesktop()) return 0;
    const dir = campDir();
    if (!dir) return 0;
    const e = (await listDir(dir)).find(x => !x.isDirectory && x.name.toLowerCase() === C.base.toLowerCase() + '.cam');
    if (!e) return 0;
    return CAM.initialOwners(C, new Uint8Array(await readBytes(joinPath(dir, e.name))));
  } catch (x) {
    return 0;
  }
}
// stale(): true when another campaign was chosen meanwhile (then this one is dropped before it replaces anything)
export async function loadCam(file, stale) {
  const bz = busyStart('Reading the campaign ' + (file && file.name ? file.name : '') + '…');
  try {
    return await loadCam0(file, stale);
  } finally {
    busyEnd(bz);
  }
}
async function loadCam0(file, stale) {
  if (!CAM.D.ct.length)
    return alert(
      'The game data is missing: set the BMS install folder in Settings. The program reads the entity table, the objects and the names from your Falcon BMS installation.',
      'bad'
    );
  let C;
  try {
    const u8 = new Uint8Array(await file.arrayBuffer());
    if (stale && stale()) return;
    C = ST.C = CAM.openCam(u8, CAM.D, file.name);
    ST.CL = CAM.listFlights(ST.C, null);
    ST.MSQ = false; // a campaign of mine: the ROE / SOP of the button chosen
    manClear();
  } catch (e) {
    return alert(
      'Unable to read the campaign: ' +
        e.message +
        (ST.THEATERS.length > 1
          ? '\n\nThe selected theater is "' +
            (ST.TH ? ST.TH.name : '?') +
            '": a campaign of another theater cannot be read with its tables. Choose the right theater in the theater menu and open the campaign again.'
          : ''),
      'bad'
    );
  }
  await loadBaseOwners(C);
  await coastKm(); // the coast of the Smart cards (beta.93)
  if (ST.C !== C) return; // another campaign was opened meanwhile: it goes on from here
  if (ST.C.ver > CAM.CAM_VER_MAX)
    alert(
      'This campaign file is newer (' +
        ST.C.ver +
        ') than the versions this program was checked with (up to ' +
        CAM.CAM_VER_MAX +
        ', Falcon BMS ' +
        BMS_TESTED +
        '): some data may be read wrongly. Check the flight data against the game, or look for a newer BMS Cards.'
    );
  if (!ST.CL.length) return alert('No flight with a datacard found in this campaign.', 'bad');
  $('fsel').innerHTML = ST.CL.map((x, i) => `<option value="${i}">${esc(x.label)}</option>`).join('');
  const pk = () => {
    const m = pick();
    return m[Math.floor(Math.random() * m.length)];
  };
  const pf = playerFlight(),
    i = pf ? pf.i : pk();
  $('fsel').value = i;
  atoSearch();
  apply(i);
  atoCloseState();
  atoSearch();
  // the seat the player took in the campaign, when it is not the lead's (the lead's is the default) and no seat was chosen by hand
  if (pf && pf.seat > 0 && !ST.SEAT.set && ST.pickSeat) ST.pickSeat(pf.seat);
}

// The loadout follows the pilot seat: the group of aircraft that holds the aircraft of the seat (the leader's group when no seat is chosen). force = the pilot pressed a round button
// (the choice of the list is replaced); otherwise only a flight whose list was never touched follows. The list in the Config cell still changes it by hand.
export function ldFollow(force) {
  const i = +$('fsel').value || 0,
    x = ST.CL && ST.CL[i];
  if (!x || !ST.AUTO || !ST.ldSet) return;
  const G = CAM.loadGroups(x.f);
  if (G.length < 2 || (!force && ST.LDX && ST.LDX.has(fkey(x.f)))) return;
  const s = ST.SEAT && ST.SEAT.set && ST.SEAT.n >= 0 ? ST.SEAT.n : 0,
    g = G.find(z => z.ac.includes(s + 1));
  if (g) ST.ldSet(g.label);
}
// The aircraft of a flight carry different loadouts: choosing a group (the list in the Config cell) redoes everything that comes from the loadout (rows, gross weight, drag, fuel and what follows from them in Performance)
ST.ldSet = v => {
  const i = +$('fsel').value || 0,
    x = ST.CL && ST.CL[i];
  if (!x || !ST.AUTO) return;
  const G = CAM.loadGroups(x.f),
    n = G.findIndex(g => g.label == v);
  if (n < 0) return;
  if (!ST.LDX) ST.LDX = new Map();
  ST.LDX.set(fkey(x.f), n);
  const N = CAM.fillCard(ST.C, x.f, n);
  ['ldsel', 'aa', 'ag', 'ecm', 'tanks', 'gw', 'drag', 'fuel'].forEach(k => {
    const t = N[k] == null ? '' : String(N[k]);
    F[k] = t;
    ST.AUTO[k] = t;
    ST.MANK.delete(k);
    const d = dEl(k);
    if (d && d.el) d.el.value = t;
  });
  markMan();
  draw();
  perfFill(i);
};
