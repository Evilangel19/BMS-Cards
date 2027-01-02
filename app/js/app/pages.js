import { transAlt } from '../core/alt.js';
import { cutName } from '../core/smartcard.js';
import { runwayNumber } from '../core/targets.js';
import { toMag } from '../core/magvar.js';
import { createMap } from '../core/mapview.js';
import { createOffsets } from '../core/mapoffs.js';
import { busyWrap } from '../core/busy.js';
import { CAM } from '../core/cam-core.js';
import { createMissilesPage } from '../core/missilespage.js';
import { createSeadPage } from '../core/seadpage.js';
import { createDeadPage } from '../core/deadpage.js';
import { taskOf } from '../core/sead.js';
import { harmCode } from '../core/harmcodes.js';
import { createWeaponsPage } from '../core/weaponspage.js';
import { createTargetPage } from '../core/tgtpage.js';
import { openTargetPicker } from '../core/targetpicker.js';
import { glyphOf } from '../core/mapsymbols.js';
import { SHOTS } from '../core/mapconst.js';
import { featState } from '../parsers/cam.js';
import { operational } from '../core/objstatus.js';
import { createSquadronPage } from '../core/squadron.js';
import {
  isDesktop,
  loadPrefs,
  savePrefs,
  loadPrefsSafe,
  savePrefsSafe,
  beforeClose,
  readBytes,
  fileSize,
  listDir,
  findFiles,
  join as joinPath,
  onFilesDropped,
} from '../platform/desktop.js';
import { createPerfPage } from '../core/perfpage.js';
import { msaOfFlight, msaOfBase, msaOfArea } from './msafill.js';
import { dtcPoints, WT_N, FT_KM, sitMeta } from '../core/mapdtc.js';
import { targetLine, readTarget } from '../core/targets.js';
import { parseBombList, parseBombDat } from '../bmsdata/bombdata.js';
import {
  flightRoute as mFlightRoute,
  toLL as mToLL,
  fromLL as mFromLL,
  fmtLL as mFmtLL,
  mapUnits,
  mapAirbases,
  airbaseSide,
  allyOf,
  spottedBy,
  flightNow,
  UNKNOWN,
  frontLine,
} from '../core/mapdata.js';
import { radarUnits } from '../core/radarcov.js';
import { createFaorPage } from '../core/faorpage.js';
import { createQraPage } from '../core/qrapage.js';
import { qraKind } from '../core/qra.js';
import { categoryOf } from '../core/ato.js';
import { createOcaPage } from '../core/ocapage.js';
import { ocaKind } from '../core/oca.js';
import { timed } from '../core/sead.js';
import { sunAlt } from '../rules/ephemerides.js';
import { wxAtTarget } from '../core/smartwx.js';
import { capKind } from '../core/faor.js';
import { nearAb, nearObj, csOf, acOf, tcnStr, rmf, opWin, holdWps } from '../core/flight.js';
import { createAarPage } from '../core/aarpage.js';
import { createTasmoPage } from '../core/tasmopage.js';
import { createIntPage } from '../core/intpage.js';
import { createCasPage } from '../core/caspage.js';
import { casKind } from '../core/cas.js';
import { intKind, NEAR_KM, SAM_KM } from '../core/interdiction.js';
import { patrolBoat } from '../core/tasmo.js';
import { pickTankers, onStation, jtacPick } from '../rules/support.js';
import { sopPhase } from '../core/roesop.js';
// name of the campaign object closest to a point (campaign km), '' when there is none: precision targets have no name of their own
export const nearName = (x, y) => {
  try {
    const o = ST.C && nearObj(ST.C, x, y, 3);
    return o ? String(o[1]) : '';
  } catch (e) {
    return '';
  }
};
import { ST } from './state.js';
import { $, animOn, appToast, esc, jp } from './base.js';
import { acFolder, misLoad, perfAcGet, terrain, heightsOf } from './gamefiles.js';
import { G, S, dtcOverwrite, dtcRevert, lines, stpts, MERGED } from './dtcfile.js';
import { isShipBase, shipKind } from '../core/carriers.js';
import {
  PERFP,
  RLI,
  baseName,
  bvrCells,
  perfEnv,
  perfFill,
  perfSave,
  rwyAuto,
  rwyFt,
  imcOpt,
  TAXIMIN,
  perfCalc,
} from './perf.js';
import { engine as acEngine } from '../core/airperf.js';
import { targetData, wtAdd, wtList, wtPut } from './dtctargets.js';
import { ATOL, PLAYER, msLocked, atoSearch, flightTag } from './ato.js';
import { l16Add, l16Can, l16Has, l16Mate, l16Plan, l16Preview, l16Remove } from './l16link.js';
import { apply, fkey } from './selection.js';
import { stationLoads } from '../core/fillcard.js';
import { F, dtcChanged, setField, TOPOWER, setToPower, FUELCOL, setFuelCol } from './datacard.js';
import { applyDTC, dtcClear, dtcSet, sitOn, sitSetMeta } from './dtcapply.js';
import { kbAddShot, kbAddTray, kbAddPic, KBX, dcPage, trPage } from './kneeboard.js';
import { draw } from './cardview.js';
import { SHOT } from '../core/cardlayout.js';
import { dtcDir, wxWind, wxAir, wxAt, wxKey, wxLoadKeys, wxFlight, wxPage, WXS } from './campaign.js';
import { openSettings } from './settings.js';
import { APP_VERSION } from '../core/version.js';
import {
  msfIdent,
  msfBuild,
  msfLoad,
  msfSources,
  msfGroupsOf,
  msfForSend,
  msfStoreReceived,
  msfFolders,
  msfFolderAdd,
  msfFolderRename,
  msfFolderDel,
  msfFolderMove,
  msfMove,
  msfSave,
  msfList,
  msfRemove,
  msfText,
  missionToSave,
} from './mission.js';
import {
  roeDraw,
  roeAllCards,
  roeSmartNow,
  roeOfFlight,
  roeFaorSet,
  roeAgSet,
  roeAgIs,
  roeSopSet,
  setRoeCtx,
  roeCtxLoad,
} from './roepage.js';
import { seatIdx, seatExists } from './seat.js';

export let mapV;
// the map lent to a page (its deps attach and detach): only the page that has it gives it back. A page left after another one took the map does not take
// it away from that one. view: the points of the map are not edited on the page
export const lend = view => {
  let box = null;
  return {
    attach: el => mapV.attach((box = el), view),
    detach: () => box && mapV.detach(box),
  };
};
export const OFFS = createOffsets(); // offsets placed on the Map page (route steerpoints 1-24), shown and written by the A-G page
export let harmRoot;
export let harmPage;
export let seadPage; // A-G > HARM > SEAD
export let deadPage; // A-G > HARM > DEAD
export let harmTab; // the HARM tab of the A-G page: SEAD or Single shot
// Squadron page: the pilot is read from the logbook (User\Config\*.lbk), the mission of the leader goes to the pilots peer to peer
export let sqPage;
export let pfPage;
export let aarPage; // Performance > AAR
export let tasmoPage; // A-G > TASMO
export let intPage; // A-G > Interdiction
export let casPage; // A-G > CAS (1.5.0-beta.3)
export let faorPage; // A-A > DCA (the FAOR)
export let ocaPage; // A-A > OCA
export let qraPage; // A-A > DCA for a QRA flight
// the page of A-A > DCA for the flight chosen: the QRA page for a QRA flight, else the FAOR
export const dcaPage = () => (qraPage && qraPage.usable() ? qraPage : faorPage);
// a flight chosen from the map (a click on a flight of the package, the Briefing room): as a choice in the ATO
function selectFlightOf(f) {
  const e = ATOL.find(z => z.f === f);
  if (!e || ST.VIEW != PLAYER || e.heli || msLocked(f)) return false;
  const k = ST.CL.findIndex(x => x.f === f);
  if (k < 0) return false;
  $('fsel').value = k;
  apply(k);
  return true;
}

// run 6: statements that run when the program starts (in the order of the original file)
export async function init6() {
  mapV = createMap($('mpbody'), {
    toastOut: (m, w) => appToast(m, w),
    // the button Details of a unit: its vehicles in the TacRef (Docs page)
    details: {
      ok: () => isDesktop() && !!ST.CFG.paths.bmsInstall && !!trPage,
      list: L => trPage.vehicles(L),
      open: (i, n, back) => {
        const tab = t => /** @type {HTMLElement} */ (document.querySelector('.tab[data-t=' + t + ']')).click();
        dcPage.tacref();
        tab('dc');
        trPage.open(i, {
          n,
          go: () => {
            tab('mp');
            setTimeout(back, 0);
          },
        });
      },
    },
    nearName,
    offs: OFFS,
    objects: {
      list: () => {
        const d = targetData();
        return d
          ? busyWrap('Loading the map objects…', d.objectives())
          : Promise.reject(new Error('Needs the BMS install folder (desktop app, Settings).'));
      },
      features: o => targetData().features(o),
      radars: () => {
        const d = targetData();
        return d && d.radars ? busyWrap('Loading the radars…', d.radars()) : Promise.resolve([]);
      },
    },
    // Display > SEAD/DEAD: the drawing of the HARM page of the flight (SEAD plan, DEAD tactic, else Single shot) in the group of the map
    harm: o => (seadPage.usable() ? seadPage : deadPage.usable() ? deadPage : harmPage).overlay(o),
    // Display > FAOR: the FAOR of the CAP flight (A-A > DCA)
    faor: o => (faorPage ? dcaPage().overlay(o) : false),
    // Display > OCA: the SWEEP or ESCORT of the flight (A-A > OCA)
    oca: o => (ocaPage ? ocaPage.overlay(o) : false),
    // Display > AAR: the tanker track and the rendezvous of the flight (Performance > AAR)
    aar: o => (aarPage ? aarPage.overlay(o) : false),
    // Display > TASMO: the ship, its rings, the attack of the flight (A-G > TASMO)
    tasmo: o => (tasmoPage ? tasmoPage.overlay(o) : false),
    // Display > Interdiction: the kill box, the intel, the search pattern of the flight (A-G > Interdiction)
    int: o => (intPage ? intPage.overlay(o) : false),
    // Display > CAS: the keyhole of the flight (A-G > CAS)
    cas: o => (casPage ? casPage.overlay(o) : false),
    // Display > Strike: the runway attack of the flight (A-G > Strike, 1.5.0-beta.80)
    strike: o => (ST.wpPage ? ST.wpPage.strikeOverlay(o) : false),
    // AUTO > FEZ of the DTC editing: the lines of the A-A page of the flight (DCA, QRA or OCA)
    aaCan: () => [dcaPage(), ocaPage].some(p => p && p.usable()),
    attackLines: () => (ST.wpPage ? ST.wpPage.attackLines() : null),
    // AUTO > KILL BOX of the DTC editing: the lines of A-G > Interdiction of the flight
    intCan: () => !!intPage && intPage.usable(),
    intSame: () => !!intPage && intPage.dtcSame(),
    intAuto: () =>
      intPage ? intPage.dtcAuto() : { msg: 'AUTO > KILL BOX: choose an AI, BAI or SCAR flight.', bad: true },
    aaAuto: () => {
      const pg = [dcaPage(), ocaPage].find(p => p && p.usable());
      return pg ? pg.dtcAuto() : { msg: 'AUTO > FEZ: choose a CAP, QRA, SWEEP or ESCORT flight.', bad: true };
    },
    attack: () => {
      const a = ST.wpPage && ST.wpPage.spec && ST.wpPage.spec();
      if (!a) return null;
      const ll = p => mapV.toLL(p.e / 3280.84, p.n / 3280.84);
      return {
        ghost: (a.ghost || []).map(pts => pts.map(ll)),
        segs: a.segs.map(z => ({ color: z.color, dash: z.dash, pts: z.pts.map(ll) })),
        marks: a.marks.map(m => ({ ll: ll(m.p), label: m.label, color: m.color, r: m.r, perm: m.perm })),
      };
    },
    selectFlight: f => selectFlightOf(f),
    // Link 16 of the DTC: a flight of the package put in a file from the map (app/l16link.js)
    l16: {
      mate: f => l16Mate(ATOL.find(z => z.f === f)),
      can: l16Can,
      plan: l16Plan,
      has: l16Has,
      preview: l16Preview,
      add: l16Add,
      remove: l16Remove,
    },
    getC: () => ST.C,
    getWx: () => ST.WX,
    elev: async pts => {
      const t = await terrain();
      return t ? heightsOf(t, pts) : null;
    },
    getSel: () => ST.ATOSEL,
    // the flight of the datacard (its steerpoints carry the NAV OFFSETS of the DTC)
    cardFlight: () => {
      const i = +(/** @type {HTMLSelectElement|null} */ (document.getElementById('fsel'))?.value || 0);
      return (ST.CL && ST.CL[i] && ST.CL[i].f) || null;
    },
    msa: { route: msaOfFlight, base: msaOfBase },
    // speed (Mach/TAS), MSA and minimum fuel of steerpoint i of flight f, as the datacard holds them (only for the flight selected there)
    stp: (f, i) => {
      const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0];
      if (!x || x.f !== f) return null;
      const g = j => String(F[`fp${i}_${j}`] == null ? '' : F[`fp${i}_${j}`]).trim();
      return { speed: g(4), msa: g(11), fuel: g(6) };
    },
    dtc: {
      nav: key => G('NAV OFFSETS', key, ''), // a row of the NAV OFFSETS (the map shows them on the steerpoints)
      points: () => dtcPoints(lines),
      wtargets: () => wtList(),
      wtAdd: () => wtAdd(),
      wtPut: t => wtPut(t),
      elev: async t => {
        try {
          const tr = await terrain();
          const h = tr ? await heightsOf(tr, [t]) : null;
          return h && h[0] !== null && h[0] !== undefined ? h[0] : 0;
        } catch (e) {
          return 0;
        }
      },
      wtClear: n => {
        S('STPT', 'wpntarget_' + n, targetLine(null));
        dtcChanged('STPT', 'wpntarget_' + n);
      },
      fileName: () => ST.name,
      dirty: () => lines.some(l => l.dirty) || MERGED.length > 0,
      open: () => $('open').click(),
      overwrite: () => dtcOverwrite(),
      revert: () => dtcRevert(),
      canOverwrite: () => !!(ST.DTCF && ST.DTCF.path),
      set: (g, slot, patch) => dtcSet(g, slot, patch, false),
      clear: (g, slot) => dtcClear(g, slot, false),
      sitOn: () => sitOn(),
      sitMeta: () => sitMeta(lines),
      setMeta: (n, patch) => sitSetMeta(n, patch, false),
    },
    saveMission: () => msfSave(),
    missionDirty: () => missionToSave(),
    satCfg: () => ST.CFG.map,
    loadPrefs: () => loadPrefs('mapprefs.json'),
    savePrefs: o => savePrefs('mapprefs.json', o),
    // The picture of the BMS folder, found but not read: its name and size (they are all that is needed to know whether the copies kept in the database are still
    // good) and read(), which gives the whole file, only called when the picture has to be decoded (the first time, or after a change of the file).
    localMapInfo: async () => {
      if (window.__localMapInfo) return window.__localMapInfo();
      if (window.__localMap) {
        const f = await window.__localMap();
        return { name: f.name, size: f.size, read: async () => f };
      }
      if (!isDesktop()) throw new Error('Only in the desktop app.');
      const d = ST.CFG.paths.bmsInstall;
      if (!d) throw new Error('Set the BMS folder in Settings first.');
      const sub = async (dir, rx) => (await listDir(dir)).find(e => rx.test(e.name)),
        pic = e => !e.isDirectory && /\.(jpe?g|png)$/i.test(e.name);
      let dir, f;
      if (ST.TH && ST.TH.docs) {
        // add-on theater: Data\<add-on>\Docs\<n> Maps\<theater>_UI_Map_16K.png
        const dd = jp(d, 'Data', ST.TH.docs),
          mp = await sub(dd, /maps/i);
        dir = mp && jp(dd, mp.name);
        const ls = dir ? await listDir(dir) : [];
        // the biggest picture of the folder: <theater>_UI_Map_16K (Hellas: HellasMap16K) or the 8K one (Israel: ITO_UI_Map_8K)
        const kk = e => +((/(\d+)k(?![a-z0-9])/i.exec(e.name.replace(/\.[^.]+$/, '')) || [])[1] || 0);
        f =
          ls.filter(e => pic(e) && kk(e) >= 4).sort((a, b) => kk(b) - kk(a))[0] ||
          ls.find(e => pic(e) && /map/i.test(e.name));
        if (!f)
          throw new Error('The map picture of ' + ST.TH.name + ' was not found (Docs\\...Maps folder of the theater).');
      } else {
        const docs = await sub(d, /^docs$/i),
          mp = docs && (await sub(jp(d, docs.name), /^05 maps$/i));
        dir = mp && jp(d, docs.name, mp.name);
        f = dir && (await listDir(dir)).find(e => !e.isDirectory && /^8_kto_16k_skyvector/i.test(e.name));
        if (!f) throw new Error('8_KTO_16k_Skyvector not found in Docs\\05 Maps of the BMS folder.');
      }
      const path = jp(dir, f.name);
      return {
        name: f.name,
        size: await fileSize(path),
        read: async () =>
          new File([await readBytes(path)], f.name, { type: /\.jpe?g$/i.test(f.name) ? 'image/jpeg' : 'image/png' }),
      };
    },
    canSelect: f => {
      const e = ATOL.find(z => z.f === f);
      return !!e && ST.VIEW == PLAYER && !e.heli && ST.CL.findIndex(x => x.f === f) >= 0;
    },
    mdcShot: () => {
      if (!ST.MDCON) return null;
      const w = SHOT[2] - SHOT[0],
        h = SHOT[3] - SHOT[1];
      return { w, h, out: 1124 };
    },
    setShot: (c, k, g) => {
      if (k == 'kb') kbAddShot(c);
      else if (k == 'tg') ST.tgPage && ST.tgPage.setShot(c, g);
      else {
        ST.MAPSHOT = c;
        draw();
      }
    },
    hasShot: () => !!ST.MAPSHOT,
    anim: animOn,
    getView: () => (ST.VIEW !== null ? ST.VIEW : ST.C && ST.C.playerTeam != null ? ST.C.playerTeam : 1),
    flightInfo: f => {
      const e = ATOL.find(z => z.f === f);
      return e
        ? {
            cat: e.cat,
            ac: e.ac,
            cs: e.callsign.toUpperCase().replace(/\s+/g, ''),
            text: e.callsign + ' · ' + e.n + '× ' + e.ac + ' · ' + e.mission + ' · ' + e.teamName,
          }
        : { cs: '?', text: 'Flight' };
    },
    esc: t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
    D: CAM.D,
  });
}

// A-G > Target: the target picture (core/tgtpage.js) reads the DTC, the campaign, the objective files, the attack planner and the Map page through these
const curFlight = () => {
  try {
    const x = ST.C && ST.CL.length && ST.CL[+$('fsel').value || 0];
    return x ? x.f : null;
  } catch (e) {
    return null;
  }
};
// the Add card buttons of the A-G and A-A tabs follow what the page shown can put on a card (dimmed otherwise)
const wpCardSync = () => ST.wpPage && ST.wpPage.cardSync && ST.wpPage.cardSync(),
  aaCardSync = () => ST.bvrPage && ST.bvrPage.cardSync && ST.bvrPage.cardSync();
// the ring of a unit as the Map page draws it: the range of Ppt.ini for a SAM that has one, else the unit table (one WEZ on every page and card)
const ringOf = m => (m.sam && mapV.samRng ? mapV.samRng(m.name, m.rng) : m.rng);
// A-G > Strike (1.5.0-beta.63): the airbase at a target point (x, y km): the nearest objective within 2 km that has runways, with its features and
// runways as the Target page reads them (tgtDeps().features). One answer kept for each objective
const RWYC = new Map();
// the cache of the airbases belongs to a BMS folder, a campaign folder and a campaign read (beta.71): another one empties it
let RWYC_SIG = '',
  RWYC_C = null,
  RWYC_N = 0;
function rwySig() {
  if (ST.C !== RWYC_C) {
    RWYC_C = ST.C;
    RWYC_N++;
  }
  return (ST.OBJDIR || '') + '|' + (ST.OBJCAMP || '') + '|' + RWYC_N;
}
async function rwyAt(x, y) {
  return objAt(x, y, true);
}
// the objective at a point (campaign km), the nearest within 2 km, with its features as the Target page reads them; rwy: only an airbase with a runway.
// A-G > Strike (its runway) and the Impact pattern of Pop-up, HADB and TOSS (1.5.0-beta.82: the buildings of the target under the impacts)
async function objAt(x, y, rwy = false) {
  const td = targetData();
  if (!td) return null;
  const L = (await td.objectives())
    .map(o => ({ o, d: Math.hypot(o.e / FT_KM - x, o.n / FT_KM - y) }))
    .filter(q => q.d < 2)
    .sort((p, q) => p.d - q.d);
  const sg = rwySig();
  if (sg !== RWYC_SIG) {
    RWYC.clear();
    RWYC_SIG = sg;
  }
  for (const { o } of L) {
    const k = o.id;
    if (!RWYC.has(k))
      RWYC.set(
        k,
        tgtDeps()
          .features(o.id)
          .catch(() => null)
      );
    const pr = RWYC.get(k),
      r = await pr;
    if (!r && RWYC.get(k) === pr) RWYC.delete(k); // a read that failed is not kept: the next look reads again
    if (r && (!rwy || (r.air && r.air.rwy && r.air.rwy.length)))
      return { ...r, name: o.name, id: o.id, c: [o.e / FT_KM, o.n / FT_KM] };
  }
  return null;
}
// the enemy SAMs and units our side spotted (the fog of war), campaign km: the Target page and A-G > Strike
function campThreats() {
  try {
    if (!ST.C) return { sams: [], units: [] };
    const v = ST.VIEW !== null ? ST.VIEW : ST.C.playerTeam != null ? ST.C.playerTeam : 1,
      UL = mapUnits(ST.C, v);
    return {
      sams: UL.filter(m => m.sam && !m.noFcr && m.hostile && m.spotted).map(m => ({
        name: m.name,
        x: m.u.x,
        y: m.u.y,
        r: ringOf(m),
      })),
      units: UL.filter(m => m.hostile && m.spotted && !m.sam && !m.carrier && !m.subs).map(m => ({
        name: m.bn,
        glyph: glyphOf(m.cat, m.u.kind == 'sea'),
        x: m.u.x,
        y: m.u.y,
      })),
    };
  } catch (e) {
    return { sams: [], units: [] };
  }
}
function tgtDeps() {
  const PLACES = [8, 28, 29], // cities, towns, villages: a target is never put on them
    tgLend = lend(true); // the points of the map are not edited on the Target tab
  return {
    fkey: () => ST.CURK,
    cardSync: wpCardSync,
    esc,
    anim: animOn,
    toast: appToast,
    async points() {
      const pts = [],
        P = dtcPoints(lines);
      const f = curFlight(),
        sv = f && f.wps && ST.C ? CAM.svc(ST.C, f) : null,
        unit = sv && sv.open && sv.unit,
        site = sv && !sv.open && sv.unit ? { name: sv.tgt } : null, // a SEAD / DEAD on a battalion: its name, with the picture of the place
        // a flight with no target, or a CAS with a known battalion: the name of the datacard, not the object near its steerpoint
        free = sv && (sv.none || unit) ? { name: sv.tgt, alone: true, ...(unit ? { reach: 5 } : null) } : null;
      let act0 = -1; // the action of the flight
      if (f && f.wps) {
        const a = f.wps.find(p => ![0, 1, 2, 3, 4, 7, 8].includes(p.act));
        if (a) act0 = a.act;
        if (a && [14, 15, 16, 17, 19].includes(a.act))
          pts.push({
            kind: 'flight',
            short: 'FLIGHT',
            ref: '',
            name: F.pri || 'Flight target',
            x: a.x,
            y: a.y,
            dmpi: false,
            ...free,
            ...(site ? { ...site, unit: sv.unit } : null),
            ...unit, // the position of the battalion, as on the datacard
          });
      }
      if (P)
        (P.prec || [])
          .filter(q => !q.empty)
          .forEach(q =>
            pts.push({
              kind: 'prec',
              slot: q.slot,
              ref: 'TGT STPT ' + q.stpt,
              short: 'STPT ' + q.stpt,
              name: q.name || nearName(q.x, q.y) || 'STPT ' + q.stpt,
              x: q.x,
              y: q.y,
              altFt: q.altFt,
              dmpi: true,
            })
          );
      for (let n = 0; n < WT_N; n++) {
        if (!lines.some(l => l.s == 'STPT' && l.k === 'wpntarget_' + n)) continue;
        const t = readTarget(G('STPT', 'wpntarget_' + n, ''));
        if (t && (t.n || t.e))
          pts.push({
            kind: 'wpn',
            n,
            ref: 'WPN TGT ' + (n + 1),
            short: 'WPN ' + (n + 1),
            name: t.name && !/^not set$/i.test(t.name) ? t.name : 'Weapon target ' + (n + 1),
            x: t.e / FT_KM,
            y: t.n / FT_KM,
            altFt: t.elv,
            dmpi: true,
          });
      }
      try {
        const a = ST.wpPage && ST.wpPage.attack(),
          wp = a && a.t && f && f.wps ? f.wps[a.t.stpt - 1] : null;
        // the target of the attack planner, unless it is a steerpoint that is no target (take-off, landing, nav...): with no target chosen the planner
        // takes the first steerpoint, the airbase of departure, which is not a target
        if (a && a.t && a.t.stpt > 0 && a.t.stpt < 31 && !(wp && [0, 1, 2, 3, 4, 7, 8].includes(wp.act)))
          pts.push({
            kind: 'stpt',
            ref: 'STPT ' + a.t.stpt,
            short: 'STPT ' + a.t.stpt,
            name: nearName(a.t.e / FT_KM, a.t.n / FT_KM) || 'STPT ' + a.t.stpt,
            x: a.t.e / FT_KM,
            y: a.t.n / FT_KM,
            altFt: 0,
            dmpi: true,
            ...(wp && wp.act == act0 ? { ...free, ...site, ...(unit ? { dmpi: false } : null) } : null), // the battalion is the target, not the steerpoint
          });
      } catch (e) {}
      let objs = [];
      try {
        const td = targetData();
        if (td)
          objs = (await td.objectives()).map(o => ({
            id: o.id,
            name: o.name,
            x: o.e / FT_KM,
            y: o.n / FT_KM,
            type: o.type,
          }));
      } catch (e) {}
      if (!objs.length && ST.C && ST.C.D && ST.C.D.ob)
        objs = ST.C.D.ob.map(o => ({ id: o[0], name: String(o[1]), x: o[2], y: o[3], type: -1 }));
      return { points: pts, objs: objs.filter(o => !PLACES.includes(o.type)) };
    },
    async features(id) {
      const td = targetData();
      if (!td) return null;
      const o = (await td.objectives()).find(z => z.id === id);
      if (!o) return null;
      const feat = (q, z) => ({
          name: q.name,
          value: q.value,
          hp: q.hp || 0, // the hit points and the damage of a hit (FCD), for A-G > Strike
          dam: q.dam || null,
          x: q.e / FT_KM,
          y: q.n / FT_KM,
          h: q.h || 0,
          st: z && z[q.k] !== undefined ? featState(z[q.k]) : 0,
        }),
        stOf = n => (ST.C && ST.C.objFeat ? ST.C.objFeat.get(n) : null);
      const fs = await td.features(o),
        S = stOf(id),
        parts = td.parts ? await td.parts(o) : [],
        K = ([n, e]) => [e / FT_KM, n / FT_KM],
        around = [],
        wood = td.trees ? await td.trees(o) : [];
      let af = td.airfield ? await td.airfield(o) : null,
        base = id;
      // the other parts of the same place (the depot and the service gear of an airbase); a part may hold the runways
      for (const q of parts) {
        try {
          around.push(...(await td.features(q)).map((z, k) => feat({ ...z, k }, stOf(q.id))));
          if (td.trees) wood.push(...(await td.trees(q)));
          if (!(af && af.rwy.length) && td.airfield) {
            af = await td.airfield(q);
            base = q.id;
          }
        } catch (e) {}
      }
      // the number painted on a runway end: the ATC file of the airbase (Osan: heading 084, runway 09), else its magnetic heading
      const ap = (ST.C && ST.C.D && ST.C.D.ap && ST.C.D.ap[base] && ST.C.D.ap[base].rw) || [],
        num = d => runwayNumber(d, ap, toMag(d, o.e / FT_KM, o.n / FT_KM));
      return {
        air:
          af && af.rwy.length
            ? {
                rwy: af.rwy.map(r => ({ c: r.c.map(K), ends: r.ends.map(e => ({ n: num(e.dir), dir: e.dir })) })),
                taxi: af.taxi.map(l => l.map(K)),
                park: (af.park || []).map(q => ({ p: K(q.p), a: K(q.a), big: q.big })),
              }
            : null,
        around,
        wood: wood.map(q => [q.e / FT_KM, q.n / FT_KM]),
        feats: fs.map((q, k) => feat({ ...q, k }, S)),
        pct: S ? operational(fs, S) : null,
      };
    },
    threats: campThreats,
    attack: () => (ST.wpPage ? ST.wpPage.attack() : null),
    // the wind at the target (weather of the campaign) at the time of the attack of the flight, else the time of the campaign
    wind(x, y, alt) {
      try {
        const f = curFlight(),
          a = f && f.wps && f.wps.find(p => [14, 15, 16, 17, 19].includes(p.act)),
          t = (a && (a.arr || a.dep)) || (ST.C && ST.C.time);
        return t ? wxWind(x, y, t, alt) : null;
      } catch (e) {
        return null;
      }
    },
    route() {
      try {
        const f = curFlight();
        return f && f.wps ? mFlightRoute(ST.C, f).map(w => ({ n: w.n, x: w.x, y: w.y })) : [];
      } catch (e) {
        return [];
      }
    },
    refs: box => smartRefs(box), // the places and objectives near the target, for its Smart card
    info: () => ({
      cs: F.cs || '',
      mis: F.mis || '',
      tot: String(F.d1 || '').split(' · ')[0],
      wpn: F.ag || '',
      tag: flightTag(),
    }),
    geoLL: (x, y) => {
      try {
        return ST.C ? CAM.geoLL(ST.C, x, y) : mFmtLL(...mToLL(x, y));
      } catch (e) {
        return '';
      }
    },
    async pick() {
      const data = targetData();
      if (!data) {
        appToast('The objectives are read from the BMS folder: set it in Settings > Folders.', true);
        return null;
      }
      const t = await openTargetPicker({
        data,
        fmt: (a, b) => {
          try {
            return mFmtLL(...mToLL(b / FT_KM, a / FT_KM));
          } catch (x) {
            return '';
          }
        },
        esc,
        anim: animOn,
        title: 'Target picture',
      });
      return t ? { x: t.e / FT_KM, y: t.n / FT_KM, name: t.name, altFt: 0 } : null;
    },
    // the Map page lent to the Target tab, with the frame of the screenshot; the width of the frame on the ground is nm
    // the map lent to the Target tab, around the target (nm wide); mapShoot opens the frame on it
    async mapShow(el, c, nm) {
      const lm = mapV.leaflet;
      if (!(lm && el.contains(lm.getContainer()))) {
        const r = await tgLend.attach(el);
        if (!r) return false;
      }
      const map = mapV.leaflet,
        fi = document.getElementById('mpfi'),
        fw = (fi && fi.offsetWidth) || el.clientWidth * 0.7,
        ll = mToLL(c[0], c[1]),
        mpp = (nm * 1852) / fw,
        z = Math.log2((156543.03392 * Math.cos((ll[0] * Math.PI) / 180)) / mpp);
      map.setView(ll, Math.max(5, Math.min(18, z)), { animate: false });
      mapV.zoomLock(true); // the width chosen on the tab: the zoom comes back only for the frame of the picture
      return true;
    },
    // the frame on the lent map: as wide as nm, around the middle of the map as it was left
    mapShoot(nm) {
      const map = mapV.leaflet;
      if (!map || document.getElementById('mpfr')) return;
      const ll = map.getCenter();
      mapV.shotStart('tg', { toast: appToast });
      const fi = document.getElementById('mpfi'),
        fw = (fi && fi.offsetWidth) || map.getContainer().clientWidth * 0.7,
        z = Math.log2((156543.03392 * Math.cos((ll.lat * Math.PI) / 180)) / ((nm * 1852) / fw));
      map.setView(ll, Math.max(5, Math.min(18, z)), { animate: false });
      map.panBy([0, 20], { animate: false }); // the frame stands 20 px above the middle of the map
    },
    mapDetach: () => tgLend.detach(),
    cyclePlan: () => mapV.cyclePlan(),
    planMode: () => mapV.planMode(),
    // Add target on the Target tab: a weapon target of the DTC, as on the Map page ('ok', 'full', or 'none' without a DTC)
    addWpn: p => (lines.length ? wtPut({ n: p.y * FT_KM, e: p.x * FT_KM, elv: 0, name: p.name }) : 'none'),
    levelsTo: async el => (await mapV.ensure()) && mapV.levelsTo(el),
    levelsBack: () => mapV.levelsBack(),
    mapPal: () => (mapV.isReady() ? mapV.dtcColors() : null),
    confirm: m => confirm(m),
    // the aim points taken away on the Target tab: the TGT steerpoints and the weapon targets of the DTC
    removeDtc(pts) {
      for (const d of pts) {
        if (d.kind == 'prec' && d.slot != null) dtcClear('prec', d.slot, false);
        else if (d.kind == 'wpn' && d.n != null) {
          S('STPT', 'wpntarget_' + d.n, targetLine(null));
          dtcChanged('STPT', 'wpntarget_' + d.n);
        }
      }
    },
    // the heights of the BMS terrain (ft) at points in km, null without the BMS folder
    async heights(pts) {
      const t = await terrain();
      return t
        ? heightsOf(
            t,
            pts.map(p => ({ n: p[1] * FT_KM, e: p[0] * FT_KM }))
          )
        : null;
    },
    fromLL: (lat, lon) => mFromLL(lat, lon),
    kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
    putShot: c => {
      ST.MAPSHOT = c;
      draw();
    },
    shotDim: () =>
      ST.MDCON
        ? { w: SHOT[2] - SHOT[0], h: SHOT[3] - SHOT[1], out: 1124, name: 'MDC' }
        : { ...SHOTS.dc, name: 'Datacard' },
    prefs: { load: () => loadPrefs('tgtprefs.json'), save: o => savePrefs('tgtprefs.json', o) },
  };
}

// the mission of the flight chosen against a tab of a mission page (1.4.0-beta.73: the tab is orange when they do not fit; it stays usable):
// harm (SEAD or DEAD), tasmo, dca (CAP or QRA), oca. True with no campaign or no flight chosen
export function misFit(k) {
  const x = ST.C && ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return true;
  const m = e.mission;
  if (k == 'harm') return isSeadM(m) || isDeadM(m);
  if (k == 'tasmo') return m == 'TASMO' || categoryOf(m) == 'Countersea';
  if (k == 'int') return !!intKind(m);
  if (k == 'cas') return !!casKind(m);
  if (k == 'dca') return !!(capKind(m) || qraKind(m));
  if (k == 'oca') return !!ocaKind(m);
  // A-G > Strike (1.5.0-beta.63, user): the strike missions of the ATO (core/ato.js Airstrike, and OCA STRIKE); STRAT STRIKE is "STRAT BOMB" in BMS
  if (k == 'strike')
    return ['STRIKE', 'OCA STRIKE', 'DEEP STRIKE', 'AI STRIKE', 'STEALTH STK', 'STRAT STRIKE'].includes(m);
  return true;
}
// ---- A-G > HARM > SEAD: the package of the flight chosen in the datacard, the SAMs of the map, the HARMs of the loadout, the DTC
const isSeadM = m => /^SEAD/.test(String(m || ''));
function seadCtx() {
  if (!ST.C) return { ok: false, why: 'Open a campaign: SEAD plans the HARM shots of a SEAD flight of its ATO.' };
  const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  if (!isSeadM(e.mission))
    return { ok: false, mis: true, why: e.callsign + ' flies ' + e.mission + ': SEAD is planned for a SEAD flight.' };
  const pk = ATOL.filter(z => z.pkg == e.pkg && z.f !== e.f && z.f.wps && z.f.wps.length >= 2);
  if (!pk.some(z => !isSeadM(z.mission)))
    return { ok: false, why: 'Package ' + e.pkgNo + ' has no other flight to protect.' };
  const D = ST.C.D,
    n = Math.max(1, Math.min(4, CAM.nAcf(e.f))),
    G = CAM.loadGroups(e.f),
    harms = Array.from({ length: n }, (_, i) => {
      const g = G.find(z => z.ac.includes(i + 1));
      return g ? g.ids.reduce((a, id, k) => a + (/AGM-88|\bHARM\b/i.test(D.wn[id] || '') ? g.cn[k] || 0 : 0), 0) : 0;
    });
  let sams = [];
  try {
    sams = mapUnits(ST.C, e.team, e.f)
      .filter(m => m.sam && !m.noFcr && m.hostile && (m.spotted || m.order))
      .map(m => ({
        id: m.u.id.n + ':' + m.u.id.c,
        x: m.u.x,
        y: m.u.y,
        rng: ringOf(m), // the ring of the Map page (the Ppt.ini range when it has one)
        name: m.name,
        code: harmCode(m.name),
        telar: m.telar,
      }));
  } catch (er) {
    /* no unit table */
  }
  // the HTS pod in the loadout (HAD), the steerpoints for POS: the flight plan and the pre-planned threats of the DTC
  const hts = G.some(g => g.ids.some(id => /\bHTS\b|ASQ-213/i.test(D.wn[id] || ''))),
    P = lines.length ? dtcPoints(lines) : null,
    refs = e.f.wps
      .map((w, i) => ({ n: i + 1, x: w.x, y: w.y }))
      .filter(w => w.x || w.y)
      .concat(P ? P.ppt.filter(p => !p.empty).map(p => ({ n: p.stpt, x: p.x, y: p.y, ppt: true, name: p.name })) : []);
  const fl = z => ({
    key: String(z.f.id.n),
    name: z.callsign,
    ac: z.ac,
    n: z.n,
    mission: z.mission,
    tot: z.tot,
    f: z.f,
    sead: isSeadM(z.mission),
  });
  return {
    ok: true,
    me: { ...fl(e), n, pkgNo: e.pkgNo },
    flights: pk.map(fl),
    sams,
    seat: ST.SEAT && ST.SEAT.set && seatExists(seatIdx()) ? seatIdx() : 0,
    harms,
    hts,
    refs,
  };
}
const HARM_K = (t, n) => `THREAT ${t} ${n}`;
// ---- what the A-G pages (attack, SEAD, DEAD) ask: the A-G block of the ROE of the flight (not for an air-to-air flight), the night over its task
// (the date of the campaign on the Datacard), the cloud base over the target (the weather of the Weather page)
// the flight and its weather maps: the same text as long as the weather over the target is the same (the A-G page asks for the cloud base once)
let wxMap = null,
  wxMapN = 0;
function wxSig() {
  if (ST.WX !== wxMap) {
    wxMap = ST.WX;
    wxMapN++;
  }
  return [ST.CURK, wxMapN, WXS ? WXS.size : 0].join('|');
}
const atoFlight = () => {
  const f = curFlight();
  return f ? ATOL.find(z => z.f === f) : null;
};
// ---- the conditions of the mission for the Smart ROE / SOP card (roesop.js smartSop): IMC at the fields (a cloud base under 1,500 ft AGL in
// Poor or Inclement weather, or fog under 5 km), bad weather (Poor / Inclement, or a base under 3,000 ft AGL, at a field or over the target),
// night (the sun under -6° at take-off, over the task or at landing), a training mission (.trn), a tanker (a refuel steerpoint or a tanker in the
// package), an A-G mission, over the enemy (not a DCA, support or C3I flight)
async function roeCtx() {
  const e = atoFlight();
  if (!e) return {};
  let D = null;
  try {
    D = wxPage && wxPage.smartData ? await wxPage.smartData() : null;
  } catch (er) {
    D = null;
  }
  const S = (D && D.prof) || [],
    agl = p => (p ? p.cu - (p.elev || 0) : 1e9),
    imc = p => !!p && ((p.cond >= 2 && agl(p) < 1500) || p.fogEnd < 5),
    // marginal weather (MVFR) or worse: IMC, Inclement, clouds below 3,000 ft AGL or a visibility below 8 km
    bad = p => !!p && (imc(p) || p.cond >= 3 || (p.cond >= 1 && agl(p) < 3000) || p.fogEnd < 8),
    T = D && D.route && D.route[D.tgt >= 0 ? D.tgt : 0],
    sT = T && S.length ? S.reduce((b, q) => (Math.abs(q.d - T.d) < Math.abs(b.d - T.d) ? q : b)) : null,
    w = timed(e.f.wps),
    t = taskOf(e.f.wps),
    dark = (x, y, tm) => {
      const a = tm ? sunAlt(x, y, tm) : null;
      return a != null && a < -6;
    },
    w0 = w[0],
    wl = w[w.length - 1],
    pk = ATOL.filter(z => z.pkg === e.pkg && z !== e),
    m = e.mission;
  return {
    imcDep: imc(S[0]),
    imcArr: imc(S[S.length - 1]),
    wxDep: bad(S[0]),
    wxArr: bad(S[S.length - 1]),
    wxTgt: bad(sT),
    night:
      (!!w0 && dark(w0.x, w0.y, w0.dep || w0.arr)) ||
      (!!t && dark(t.x, t.y, t.t0)) ||
      (!!wl && dark(wl.x, wl.y, wl.arr || wl.dep)),
    train: !!(ST.C && ST.C.isTrn),
    tank: e.f.wps.some(p => p.act == 4) || pk.some(z => z.mission == 'AIR REFUEL'),
    ag: !!agKindOf(m),
    enemy: !['Defensive Counter Air', 'Support', 'C3I'].includes(categoryOf(m)),
  };
}
// the kind of A-G mission of a flight: SEAD, DEAD, an attack (strike, interdiction, CAS, an airfield strike, anti-ship) or null (A-A, support...)
const agKindOf = m =>
  m == 'SEAD' || m == 'DEAD'
    ? m
    : m == 'OCA STRIKE' || m == 'TASMO' || ['Airstrike', 'Air Interdiction', 'CAS'].includes(categoryOf(m))
      ? 'ATK'
      : null;
// an anti-radiation missile in the loadout of a flight (HARM, AARGM, ALARM, Kh-31P, Kh-58, Kh-25MP): its A-G block of the ROE is the SEAD / DEAD one
const ARM_RX = /AGM-88|\bHARM\b|AARGM|ALARM|Kh-31P|Kh-58|Kh-25MP|AS-11|AS-12|AS-17/i;
function flightArm(e) {
  try {
    const D = ST.C && ST.C.D;
    return (
      !!D && CAM.loadGroups(e.f).some(g => g.ids.some((id, k) => (g.cn[k] || 0) > 0 && ARM_RX.test(D.wn[id] || '')))
    );
  } catch (er) {
    return false;
  }
}
// the kind of the A-G block of a flight that carries an ARM: DEAD for a DEAD mission, else SEAD
const armKind = e => (e.mission == 'DEAD' ? 'DEAD' : 'SEAD');
// a flight for an attack card (Pop-up, HADB, TOSS): an A-G mission with a bomb, a rocket or a Maverick (not only HARMs or anti-ship missiles). No card
// "POP-UP" with AIM-9 for a CAP (the audit of the cards, 2026-12-23)
function agAttackFlight() {
  const e = atoFlight();
  if (!e) return true;
  if (!agKindOf(e.mission)) return false;
  try {
    const D = ST.C.D;
    return CAM.loadGroups(e.f).some(g =>
      g.ids.some((id, k) => {
        const n = D.wn[id] || '';
        return (g.cn[k] || 0) > 0 && AG_RX.test(n) && !ARM_RX.test(n) && !(D.as || {})[id];
      })
    );
  } catch (er) {
    return true;
  }
}
function agDeps() {
  return {
    // the A-G block of the ROE from an A-G page (1.4.0-beta.58): with an ARM in the loadout only the SEAD / DEAD pages write it (an attack page opened to
    // try a delivery leaves it), and a SEAD / DEAD page writes the kind of the flight; without an ARM the last page computed writes it, as before (a DEAD
    // can be flown with bombs and Mavericks only)
    // 1.4.0 (user, 2026-12-13): the datacard changes only when the pilot asks. how = 'mission' (the block of the flight, ST.roeBlocks), 'fill' (Fill
    // datacard of Pop-up / HADB / TOSS: written whatever the flight) or nothing (a page that computes): a SEAD / DEAD page writes alone only for a
    // SEAD / DEAD flight or a flight with an ARM; an attack page never writes alone (it computes also when it is not shown, and a look at TOSS made
    // the kneeboard "not saved")
    roeAgSame: b => roeAgIs(b),
    fkey: () => ST.CURK,
    roeAg: (b, how) => {
      const e = atoFlight();
      if (how == 'fill') return roeAgSet(b);
      if (e && !agKindOf(e.mission)) return false; // an A-A or a support flight: no A-G block
      if (how != 'mission' && b && !['SEAD', 'DEAD'].includes(b.kind)) return false;
      if (how != 'mission' && e && !flightArm(e) && agKindOf(e.mission) != 'SEAD' && agKindOf(e.mission) != 'DEAD')
        return false;
      if (e && b && flightArm(e)) {
        if (b.kind != 'SEAD' && b.kind != 'DEAD') return false;
        b = { ...b, kind: armKind(e) };
      } else if (e && b && b.kind == 'DEAD') b = { ...b, noArm: true };
      return roeAgSet(b);
    },
    night: () => {
      const e = atoFlight(),
        t = e && taskOf(e.f.wps),
        a = t ? sunAlt(t.x, t.y, t.t0) : null;
      return a != null && a < -6;
    },
    wxBase: async () => {
      try {
        const D = wxPage && wxPage.smartData ? await wxPage.smartData() : null;
        return D ? wxAtTarget(D, 3000).base : null;
      } catch (e) {
        return null;
      }
    },
    wxSig,
  };
}
function seadDeps() {
  return {
    cardSync: wpCardSync,
    ...agDeps(),
    combo: () => comboBase(),
    esc,
    toast: appToast,
    confirm: m => confirm(m),
    ctx: seadCtx,
    harm: () => harmPage.harm(),
    toLL: (x, y) => mapV.toLL(x, y),
    ...lend(),
    cyclePlan: () => mapV.cyclePlan(),
    planMode: () => mapV.planMode(),
    layerOn: k => !!mapV.state().on[k],
    pal: () => mapV.palette(),
    dtc: {
      open: () => lines.length > 0,
      harm: () =>
        lines.some(l => l.s == 'HARM')
          ? [0, 1, 2].map(t => [0, 1, 2, 3, 4].map(n => parseInt(G('HARM', HARM_K(t, n), ''), 10)))
          : null,
      setHarm: (t, n, code) => {
        S('HARM', HARM_K(t, n), String(code).padStart(4, '0'));
        dtcChanged('HARM', HARM_K(t, n));
      },
    },
    // the AUTO PPT of the Map page for the threats assigned: the ones not in the DTC yet, after asking -> {msg, bad} (bad: a warning, in red) or null
    ppt: async list => {
      const P = dtcPoints(lines);
      if (!lines.length || !P) return { msg: 'Open a DTC first: the threats are added to it.', bad: true };
      const miss = list.filter(s => !P.ppt.some(p => !p.empty && Math.hypot(p.x - s.x, p.y - s.y) < 0.5));
      if (!miss.length) return { msg: 'Your threats are already pre-planned threats of the DTC.', bad: false };
      if (
        !(await confirm(
          'Add ' +
            miss.length +
            ' pre-planned threats to the DTC (the AUTO PPT of the Map page): ' +
            miss.map(s => s.name).join(', ') +
            '?\n\nThe pre-planned threats already in the DTC stay.'
        ))
      )
        return null;
      const r = mapV.autoPptFor(miss);
      return { msg: r.msg, bad: !!r.bad };
    },
    snap: scale => mapV.snap(scale),
    kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
  };
}
// ---- A-G > HARM > DEAD: the SAM of the task of a DEAD flight (its target, else the enemy SAMs near the task steerpoint), the HARMs of the loadout
const isDeadM = m => /^DEAD/.test(String(m || ''));
function deadCtx() {
  if (!ST.C)
    return { ok: false, why: 'Open a campaign: DEAD plans the attack of a DEAD flight of its ATO on its SAM.' };
  const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  if (!isDeadM(e.mission))
    return { ok: false, mis: true, why: e.callsign + ' flies ' + e.mission + ': DEAD is planned for a DEAD flight.' };
  const tk = taskOf(e.f.wps);
  if (!tk) return { ok: false, why: e.callsign + ' has no task steerpoint.' };
  const D = ST.C.D,
    n = Math.max(1, Math.min(4, CAM.nAcf(e.f))),
    G = CAM.loadGroups(e.f),
    harms = Array.from({ length: n }, (_, i) => {
      const g = G.find(z => z.ac.includes(i + 1));
      return g ? g.ids.reduce((a, id, k) => a + (/AGM-88|\bHARM\b/i.test(D.wn[id] || '') ? g.cn[k] || 0 : 0), 0) : 0;
    }),
    tw = e.f.wps[tk.n - 1],
    tid = tw && tw.tid,
    KM = 1.852;
  let sams = [];
  try {
    sams = mapUnits(ST.C, e.team, e.f)
      .filter(m => m.sam && m.hostile) // the SAM of the plan, and the ones our side knows (mapUnits masks the others)
      .map(m => ({
        id: m.u.id.n + ':' + m.u.id.c,
        x: m.u.x,
        y: m.u.y,
        rng: ringOf(m), // the ring of the Map page (the Ppt.ini range when it has one)
        det: m.detAir || m.det || m.rng,
        name: m.name,
        code: harmCode(m.name),
        telar: m.telar,
        fcr: !m.noFcr,
        spotted: !!m.spotted,
        tgt: !!(tid && m.u.id && m.u.id.n == tid.n && m.u.id.c == tid.c),
        d: Math.hypot(m.u.x - tk.x, m.u.y - tk.y) / KM,
      }))
      .filter(m => m.tgt || m.d < 25)
      .sort((a, b) => b.tgt - a.tgt || a.d - b.d)
      .slice(0, 12);
  } catch (er) {
    /* no unit table */
  }
  const t = sams.find(m => m.tgt) || sams.find(m => m.fcr) || sams[0];
  return {
    ok: true,
    me: {
      key: String(e.f.id.n),
      name: e.callsign,
      ac: e.ac,
      n,
      mission: e.mission,
      tot: e.tot,
      f: e.f,
      pkgNo: e.pkgNo,
    },
    sams,
    target: t ? t.id : null,
    seat: ST.SEAT && ST.SEAT.set && seatExists(seatIdx()) ? seatIdx() : 0,
    harms,
  };
}
const shipMissile = () => {
  const c = tasmoCtx();
  return !!(c && c.ok && (c.weapons || []).some(w => w.kind == 'asm'));
};
// ---- A-G > TASMO: the flight chosen, the enemy ships near its task (the patrol boats with their MANPADS), its weapons for a ship, its radar
function tasmoCtx() {
  if (!ST.C) return { ok: false, why: 'Open a campaign: TASMO plans the attack of a ship by a flight of its ATO.' };
  const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  if (e.mission != 'TASMO' && categoryOf(e.mission) != 'Countersea')
    return {
      ok: false,
      mis: true,
      why: e.callsign + ' flies ' + e.mission + ': TASMO is planned for a TASMO (Countersea) flight.',
    };
  const tk = taskOf(e.f.wps);
  if (!tk) return { ok: false, why: e.callsign + ' has no task steerpoint.' };
  const D = ST.C.D,
    KM = 1.852,
    tw = e.f.wps[tk.n - 1],
    tid = tw && tw.tid;
  let ships = [],
    friends = [];
  try {
    const MU = mapUnits(ST.C, e.team, e.f);
    // the friendly ships: always known; LOS and BOL must not find one first on the line of the missile
    friends = MU.filter(m => m.u.kind == 'sea' && m.ally).map(m => ({ x: m.u.x, y: m.u.y, name: m.name }));
    ships = MU.filter(m => m.u.kind == 'sea' && m.hostile)
      .map(m => ({
        id: m.u.id.n + ':' + m.u.id.c,
        x: m.u.x,
        y: m.u.y,
        name: m.name,
        cat: m.cat,
        rng: m.rng,
        low: m.low,
        det: m.det,
        detAir: m.detAir,
        spotted: !!m.spotted,
        boat: patrolBoat(m),
        tgt: !!(tid && m.u.id && m.u.id.n == tid.n && m.u.id.c == tid.c),
        d: Math.hypot(m.u.x - tk.x, m.u.y - tk.y) / KM,
      }))
      // only what our side knows: the ships it spotted, and the ship of the task (the ATO gives it, spotted or not); no peek at the others
      .filter(m => m.tgt || (m.spotted && m.d < 150))
      .sort((a, b) => b.tgt - a.tgt || a.d - b.d);
  } catch (er) {
    /* no unit table */
  }
  if (!ships.length)
    return { ok: false, why: 'No enemy ship spotted within 150 NM of the task of ' + e.callsign + '.' };
  // the weapons of the lead for a ship: the anti-ship missiles (the weapon table), the Mavericks, the bombs
  const g = CAM.loadGroups(e.f).find(z => z.ac.includes(1)),
    weapons = g
      ? g.ids
          .map((id, k) => {
            const name = D.wn[id] || '',
              rk = (D.as || {})[id];
            return {
              id: String(id),
              name,
              n: g.cn[k] || 0,
              rngKm: rk || 0,
              kind: rk
                ? 'asm'
                : /AGM-65|Maverick/i.test(name)
                  ? 'mav'
                  : /^(Mk-|GBU|CBU|JDAM|BLU|KAB|FAB|OFAB|SAB)/i.test(name)
                    ? 'bomb'
                    : '',
            };
          })
          .filter(w => w.kind && w.n > 0)
          // one entry a weapon: the same missile on two stations is one choice (the count is the Missiles button)
          .reduce((o, w) => {
            const q = o.find(z => z.name == w.name);
            if (q) q.n += w.n;
            else o.push(w);
            return o;
          }, [])
      : [];
  return {
    ok: true,
    me: {
      key: String(e.f.id.n),
      name: e.callsign,
      ac: e.ac,
      n: Math.max(1, Math.min(4, CAM.nAcf(e.f))),
      pkgNo: e.pkgNo,
      seat: Math.min(Math.max(0, seatIdx()), Math.max(0, (+e.n || 1) - 1)), // the aircraft of the player in the flight (0: the lead)
      tag: flightTag() || e.callsign.toUpperCase() + ' · PKG ' + e.pkgNo,
    },
    wps: e.f.wps,
    task: { n: tk.n, x: tk.x, y: tk.y, t0: tk.t0 },
    ships: ships.slice(0, 30),
    friends,
    weapons,
    radar: (D.rr || {})[e.ac] || 0,
    // the ship of the task, else the nearest to the task steerpoint that is not a patrol boat, else the nearest
    target: (ships.find(s => s.tgt) || ships.find(s => !s.boat) || ships[0]).id,
  };
}
// ---- A-G > Interdiction: an AI, BAI or SCAR flight, its search and destroy steerpoints, the enemy ground units near them (with their routes: the
// estimate of the command), the friendly units (an open or closed kill box), the threats our side spotted, the FLOT, its A-G weapons
const AG_RX =
  /AGM-|GBU|CBU|JDAM|JSOW|Mk-?\s?\d|MK-?\d|BLU|Rockeye|LAU|Hydra|Zuni|BL\s?755|BLG|Durandal|KAB|FAB|OFAB|RBK|Kh-|S-5|S-8|S-13|S-24|S-25|B-8|UB-|SUU|Maverick|Paveway/i;
// the height of the BMS terrain (ft MSL) at points in km, for the guns seen (core/gunelev.js); null without the BMS folder
const gunElevKm = async pts => {
  const t = await terrain();
  return t
    ? heightsOf(
        t,
        pts.map(p => ({ n: p.y * FT_KM, e: p.x * FT_KM }))
      )
    : null;
};
function intCtx() {
  if (!ST.C) return { ok: false, why: 'Open a campaign: Interdiction plans an AI, BAI or SCAR flight of its ATO.' };
  const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  const kind = intKind(e.mission);
  if (!kind)
    return {
      ok: false,
      mis: true,
      why: e.callsign + ' flies ' + e.mission + ': Interdiction is planned for an AI, BAI or SCAR flight.',
    };
  const w = e.f.wps || [],
    sd = w
      .map((p, i) => ({ n: i + 1, x: p.x, y: p.y, arr: p.arr, dep: p.dep, act: p.act }))
      .filter(p => p.act == 16 && p.arr > 0);
  if (!sd.length) {
    const tk = taskOf(w);
    if (!tk) return { ok: false, why: e.callsign + ' has no search and destroy steerpoint.' };
    sd.push({ n: tk.n, x: tk.x, y: tk.y, arr: tk.t0, act: 16 });
  }
  const i0 = sd[0].n - 1,
    prev = w[Math.max(0, i0 - 1)],
    units = [],
    friends = [],
    threats = [];
  let flot = null;
  try {
    const MU = mapUnits(ST.C, e.team, e.f),
      nearSd = (m, km) => sd.some(p => Math.hypot(m.u.x - p.x, m.u.y - p.y) <= km);
    MU.forEach(m => {
      if (m.u.kind != 'gnd' || m.u.c.t == 2) return; // a brigade has no vehicle: its battalions are in the list
      if (m.ally) {
        if (nearSd(m, 120)) friends.push({ x: m.u.x, y: m.u.y });
        return;
      }
      if (!m.hostile) return;
      // the threats: only those our side spotted (the fog of war); AAA / SHORAD under 15 km, else a SAM
      // a SAM without a fire control radar left cannot shoot: left out (as AUTO > PPT)
      if (m.rng > 0 && m.spotted && !m.noFcr && nearSd(m, 150))
        threats.push({
          x: m.u.x,
          y: m.u.y,
          rng: ringOf(m),
          kind: m.rng <= SAM_KM || m.cat == 'AAA' || m.cat == 'SHORAD' ? 'aaa' : 'sam',
          name: m.name,
        });
      if (nearSd(m, NEAR_KM))
        units.push({
          id: m.u.id.n + ':' + m.u.id.c,
          name: m.bn,
          cat: m.cat,
          gk: glyphOf(m.cat, m.u.kind == 'sea'),
          x: m.u.x,
          y: m.u.y,
          wps: m.u.wps || [],
          spotted: !!m.spotted,
          spot: m.u.spot || 0, // the time it was last spotted (the campaign file; 1.4.0-beta.96)
        });
    });
    // the FLOT as AUTO > FLOT draws it: the friendly units and the spotted enemy ground units
    const f = frontLine(
      MU.filter(m => m.ally || m.spot0),
      12
    );
    flot = f && f.length >= 2 ? f.map(p => ({ x: p.x, y: p.y })) : null;
    // the units our side does not know: UNKNOWN 1, 2 ... from the nearest to the first S&D steerpoint (the list of the datum tells them apart)
    units
      .filter(u => u.cat == UNKNOWN)
      .map(u => ({ u, d: Math.hypot(u.x - sd[0].x, u.y - sd[0].y) }))
      .sort((a, b) => a.d - b.d)
      .forEach(({ u }, i) => (u.name = UNKNOWN + ' ' + (i + 1)));
  } catch (er) {
    /* no unit table */
  }
  const D = ST.C.D,
    g = CAM.loadGroups(e.f).find(z => z.ac.includes(1)),
    agN = new Map();
  // the A-G stores of the lead, one line a weapon (the stations added up)
  if (g)
    g.ids.forEach((id, k) => {
      const n = D.wn[id] || '',
        c = g.cn[k] || 0;
      if (c > 0 && AG_RX.test(n)) agN.set(n, (agN.get(n) || 0) + c);
    });
  const ag = [...agN].map(([n, c]) => c + '× ' + n);
  return {
    ok: true,
    kind,
    me: {
      key: String(e.f.id.n),
      name: e.callsign,
      ac: e.ac,
      n: Math.max(1, Math.min(4, CAM.nAcf(e.f))),
      tag: flightTag() || e.callsign.toUpperCase() + ' · PKG ' + e.pkgNo,
    },
    sd: sd.map(p => ({ n: p.n, x: p.x, y: p.y, arr: p.arr, dep: p.dep || 0 })),
    route: w.map((p, i) => ({ n: i + 1, x: p.x, y: p.y })).filter(p => p.x || p.y),
    entry: prev ? { x: prev.x, y: prev.y } : null,
    now: ST.C.now || 0,
    tot: sd[0].arr,
    // the nearest units to the S&D steerpoints first (1.4.0-beta.96: the first 40 of the file were taken, the 503rd and 504th of Mako 7 left out)
    units: units
      .map(u => ({ u, d: Math.min(...sd.map(p => Math.hypot(u.x - p.x, u.y - p.y))) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 60)
      .map(z => z.u),
    friends,
    threats,
    flot,
    ag,
    lrc: null,
  };
}
// the fuel of the flight at its first search and destroy steerpoint (Performance > Fuel plan): what is left over the need of the rest of the plan, the
// burn of the leg to it, the speed there (true) for the search. acts: the actions of the steerpoints of the task (A-G > CAS: 14 and 16)
// ---- A-G > CAS (1.5.0-beta.3): a CAS, On Call CAS or Pre-Plan CAS flight, its CAS steerpoints (act 14 or 16), the hostile battalion of the task (the
// datacard: rules/support.js svc), the JTAC of BMS (jtacPick, as the datacard and the Map page), the friendly units, the enemy units and the threats our
// side saw (the fog of war), the FLOT, the stores of the lead
const GUN_RX = /^(\d+)\s*mm\b/i, // "20mm M61": 51 = 510 rounds (the loadout counts the gun by 10)
  TGP_RX = /AAQ-(13|14|28|33)|SNIPER|LITENING|LANTIRN|ATFLIR|PAVE ?(TACK|SPIKE)/i,
  LGB_RX = /GBU-(10|12|16|22|24|27|28|49|50|54)\b|Paveway|KAB-\d+L|Kh-29L|Kh-25ML|AGM-114|AGM-65E/i;
function casCtx() {
  if (!ST.C) return { ok: false, why: 'Open a campaign: CAS plans a CAS flight of its ATO.' };
  const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  const kind = casKind(e.mission);
  if (!kind)
    return {
      ok: false,
      mis: true,
      why: e.callsign + ' flies ' + e.mission + ': CAS is planned for a CAS, On Call CAS or Pre-Plan CAS flight.',
    };
  const route = (e.f.wps || [])
      .map((p, i) => ({
        n: i + 1,
        x: p.x,
        y: p.y,
        ft: p.z ? -p.z * 10 : 0,
        act: p.act,
        arr: p.arr || 0,
        dep: p.dep || 0,
      }))
      .filter(p => p.x || p.y),
    cas = route.map((p, i) => (p.act == 14 || p.act == 16 ? i : -1)).filter(i => i >= 0);
  if (!cas.length) return { ok: false, why: e.callsign + ' has no CAS steerpoint.' };
  const c0 = route[cas[0]],
    cl = route[cas[cas.length - 1]],
    nearC = (u, km) => cas.some(i => Math.hypot(u.x - route[i].x, u.y - route[i].y) <= km),
    friends = [],
    enemies = [],
    threats = [];
  let tgt = null,
    td = 5,
    jtac = null,
    flot = null;
  try {
    const j = jtacPick(ST.C, e.f);
    if (j) jtac = { id: j.u.id.n + ':' + j.u.id.c, name: j.name, cat: j.cat, x: j.u.x, y: j.u.y };
  } catch (er) {
    jtac = null;
  }
  try {
    const MU = mapUnits(ST.C, e.team, e.f);
    MU.forEach(m => {
      if (m.u.kind != 'gnd' || m.u.c.t == 2) return; // a brigade has no vehicle: its battalions are in the list
      const id = m.u.id.n + ':' + m.u.id.c;
      if (m.ally) {
        if (nearC(m.u, 90)) friends.push({ id, name: m.bn, cat: m.cat, x: m.u.x, y: m.u.y });
        return;
      }
      if (!m.hostile) return;
      // the target of the task: the hostile battalion nearest a CAS steerpoint within 5 km, seen or not; its name only when our side knows it or the
      // plan names it (mapUnits)
      if (m.u.nameId != null)
        cas.forEach(i => {
          const d = Math.hypot(m.u.x - route[i].x, m.u.y - route[i].y);
          if (d < td) {
            td = d;
            tgt = m;
          }
        });
      if (!m.spotted) return;
      if (nearC(m.u, 60))
        enemies.push({
          name: m.bn,
          cat: m.unk ? '' : m.cat,
          veh: m.unk ? '' : m.name,
          x: m.u.x,
          y: m.u.y,
          spot: m.u.spot || 0,
        });
      // a SAM without a fire control radar left cannot shoot: left out (as AUTO > PPT); AAA / SHORAD under 15 km
      if (m.rng > 0 && !m.noFcr && nearC(m.u, 150))
        threats.push({
          name: m.name,
          x: m.u.x,
          y: m.u.y,
          rng: ringOf(m),
          kind: m.rng <= SAM_KM || m.cat == 'AAA' || m.cat == 'SHORAD' ? 'aaa' : 'sam',
        });
    });
    const f = frontLine(
      MU.filter(m => m.ally || m.spot0),
      12
    );
    flot = f && f.length >= 2 ? f.map(p => ({ x: p.x, y: p.y })) : null;
  } catch (er) {
    /* no unit table */
  }
  const T = /** @type {any} */ (tgt);
  const D = ST.C.D,
    g = CAM.loadGroups(e.f).find(z => z.ac.includes(1)),
    ld = new Map();
  if (g)
    g.ids.forEach((id, k) => {
      const n = D.wn[id] || '',
        c = g.cn[k] || 0;
      if (c > 0 && n) ld.set(n, (ld.get(n) || 0) + c);
    });
  const L = [...ld].map(([n, c]) => ({ n, c })),
    gn = L.find(l => GUN_RX.test(l.n)),
    tp = L.find(l => TGP_RX.test(l.n));
  return {
    ok: true,
    kind,
    me: {
      key: String(e.f.id.n),
      name: e.callsign,
      ac: e.ac,
      n: Math.max(1, Math.min(4, CAM.nAcf(e.f))),
      tag: flightTag() || e.callsign.toUpperCase() + ' · PKG ' + e.pkgNo,
      pkg: String(e.pkgNo),
    },
    route,
    cas,
    win: [c0.arr, cl.dep || cl.arr],
    now: ST.C.now || 0,
    tgt: T
      ? {
          name: T.bn,
          cat: T.cat,
          veh: T.real ? '' : T.name,
          x: T.u.x,
          y: T.u.y,
          spotted: !!T.spotted,
          spot: T.u.spot || 0,
          order: T.order,
        }
      : null,
    jtac,
    friends,
    enemies,
    threats,
    flot,
    ag: L.filter(l => AG_RX.test(l.n)).map(l => l.c + ' × ' + l.n),
    gun: gn ? gn.c * 10 + ' × ' + (gn.n.match(GUN_RX) || ['', ''])[1] + 'MM' : '',
    tgp: tp ? tp.n.replace(/^AN\/AAQ-\d+\s*/i, '') : '',
    lgb: L.some(l => LGB_RX.test(l.n)),
  };
}
async function intFuel(acts = [16]) {
  try {
    const i = +(/** @type {HTMLSelectElement|null} */ (document.getElementById('fsel'))?.value || 0),
      r = await perfCalc(i),
      f = ST.CL && ST.CL[i] && ST.CL[i].f,
      k = f ? (f.wps || []).findIndex(p => acts.includes(p.act)) : -1;
    if (!r || !r.plan || k < 1) return null;
    const row = r.plan.rows[k];
    if (!row || row.boardExact == null || row.minExact == null || !(row.t > 0) || !(row.burn > 0)) return null;
    // the fuel of the search: on board at the first S&D steerpoint minus the minimum at the departure from the last one (the Min.Fuel of the next
    // steerpoint plus the burn of the leg to it). The time of the S&D window (the legs and the hold between the S&D steerpoints) is playtime: the
    // Min.Fuel of the first S&D steerpoint has it in already (user, 1.4.0-beta.96: the playtime was 0 with 8 600 lb on board)
    let j = k;
    while (f.wps[j + 1] && acts.includes(f.wps[j + 1].act)) j++;
    const nx = r.plan.rows[j + 1],
      after = nx && nx.minExact != null ? nx.minExact + (nx.burn || 0) : r.plan.rows[j].minExact;
    const a = 661.47 * Math.sqrt(Math.max(0.5, 1 - 6.8756e-6 * Math.min(36089, row.alt))); // speed of sound (kt), standard atmosphere
    return { extra: row.boardExact - after, rate: row.burn / (row.t / 60), kt: row.mach ? row.mach * a : null };
  } catch (er) {
    return null;
  }
}
function deadDeps() {
  const d = seadDeps();
  return {
    cardSync: wpCardSync,
    ...d,
    ctx: deadCtx,
    dtc: {
      ...d.dtc,
      has: sec => lines.some(l => l.s == sec),
      setOA: (key, v) => {
        S('NAV OFFSETS', key, v);
        dtcChanged('NAV OFFSETS', key);
      },
      getOA: key => G('NAV OFFSETS', key, ''),
    },
    addPpt: m => mapV.addPpt(m),
    pptTypes: () => mapV.otherPpt(),
    // the lines of a Weapons attack page (popup, hadb, toss) on the target steerpoint nearest to the SAM (pt), drawn on the DEAD map
    planLines: (m, pt) => (ST.wpPage && ST.wpPage.planLines ? ST.wpPage.planLines(m, pt.x, pt.y) : null),
    // a A-G page of the attack (Pop-up, HADB, TOSS), its target the steerpoint nearest to the SAM (pt): the target chosen (or null), then the tab
    openMode: (m, pt) => {
      const a = pt && ST.wpPage && ST.wpPage.aimAt ? ST.wpPage.aimAt(pt.x, pt.y) : null,
        w = ST.wpPage;
      if (w && w.go) w.go(m);
      return a;
    },
  };
}
// the HARM tab: SEAD (a SEAD flight protecting its package) or DEAD (a DEAD flight on its SAM; without a DEAD flight the HARM standoff shot at a PPT of the
// DTC); SEAD first when the flight chosen is a SEAD flight of a package with flights to protect, until the pilot chooses
function makeHarmTab() {
  const root = document.createElement('div'),
    bar = document.createElement('div'),
    body = document.createElement('div');
  root.id = 'wpharmtab';
  bar.className = 'hsub';
  root.append(bar, body);
  let sub = null,
    on = false,
    pg = null;
  try {
    sub = sessionStorage.getItem('harmsub');
  } catch (e) {
    /* none */
  }
  const cur = () => (sub == 'sead' || sub == 'dead' ? sub : seadPage.usable() ? 'sead' : 'dead'),
    page = s => (s == 'sead' ? seadPage : deadPage.usable() ? deadPage : harmPage);
  const all = () => [seadPage, deadPage, harmPage];
  function show() {
    on = true;
    const s = cur(),
      p = page(s);
    bar.innerHTML = `<span class="seg">${[
      ['sead', 'SEAD'],
      ['dead', 'DEAD'],
    ]
      .map(([v, l]) => `<button type="button" class="${s == v ? 'on' : ''}" data-hsub="${v}">${l}</button>`)
      .join('')}</span><span class="hint">${
      s == 'sead'
        ? 'The HARM shots of your SEAD flight that protect the flights of its package.'
        : p == deadPage
          ? 'Your DEAD flight against its SAM: HARM standoff, Hunter-Killer or bombs.'
          : (atoFlight() || {}).mission == 'DEAD'
            ? 'No enemy SAM within 25 NM of the target of this DEAD flight: HARM standoff, one HARM shot at a pre-planned threat of the DTC.'
            : 'No DEAD flight chosen: HARM standoff, one HARM shot at a pre-planned threat of the DTC.'
    }</span>`;
    bar.querySelectorAll('[data-hsub]').forEach(
      b =>
        (b.onclick = () => {
          if (cur() == b.dataset.hsub) return;
          sub = b.dataset.hsub;
          try {
            sessionStorage.setItem('harmsub', sub);
          } catch (e) {
            /* none */
          }
          all().forEach(q => q.leave());
          show();
        })
    );
    all()
      .filter(q => q != p)
      .forEach(q => q.leave());
    if (body.firstChild !== p.root || body.children.length != 1) {
      body.innerHTML = '';
      body.appendChild(p.root);
    }
    pg = p;
    if (p.acts) bar.append(p.acts()); // the buttons of the page (HARM tables, Auto PPT, Add card) at the right of this bar
    p.render();
    wpCardSync();
  }
  return {
    root,
    render: show,
    leave: () => {
      on = false;
      all().forEach(q => q.leave());
    },
    refresh: () => {
      if (!on) return;
      if (page(cur()) != pg) return show();
      pg.refresh();
    },
    sub: () => cur(),
    canCard: () => !!(pg && pg.addCard && (!pg.canCard || pg.canCard())),
    // Add card of the Weapons tabs: the card of the SEAD or DEAD page shown
    addCard: b =>
      pg && pg.addCard ? pg.addCard(b) : appToast('No card for this page: choose a SEAD or a DEAD flight.', true),
  };
}

// the references of a Smart card in a box {e0, e1, n0, n1} (feet): places, airfields, bridges, towers and other objectives of the campaign
// (ICAO symbols), the enemy ground units spotted (NATO): [{k, n, e, label}]
const REF_KIND = {
    8: 'city',
    28: 'town',
    29: 'village',
    1: 'airfield',
    2: 'airfield',
    6: 'bridge',
    21: 'obst',
    22: 'obst',
  },
  REF_CODE = {
    11: 'FAC',
    20: 'PWR',
    25: 'REF',
    7: 'CHM',
    17: 'NUC',
    21: 'RDR',
    9: 'C2',
    22: 'TWR',
    10: 'DEP',
    19: 'PRT',
    3: 'ARM',
    13: 'FRT',
  };
let REFOBJ = null;
async function smartRefs(b) {
  const inBox = p => p.e >= b.e0 && p.e <= b.e1 && p.n >= b.n0 && p.n <= b.n1,
    out = [],
    nm = t =>
      cutName(
        String(t || '')
          .replace(/\s*\(.*$/, '')
          .replace(/\s+\d+$/, '')
          .toUpperCase(),
        14
      );
  try {
    const d = targetData();
    if (d) {
      if (!REFOBJ) REFOBJ = d.objectives().catch(() => (REFOBJ = null));
      const L = (await REFOBJ) || [];
      L.filter(inBox).forEach(o => {
        const k = REF_KIND[o.type] || (REF_CODE[o.type] ? 'obj' : '');
        if (!k) return;
        out.push({
          k,
          n: o.n,
          e: o.e,
          label: k == 'obst' ? REF_CODE[o.type] : k == 'obj' ? REF_CODE[o.type] : nm(o.name),
        });
      });
    }
  } catch (e) {
    /* no objectives */
  }
  try {
    if (ST.C) {
      const v = ST.VIEW !== null ? ST.VIEW : ST.C.playerTeam != null ? ST.C.playerTeam : 1;
      mapUnits(ST.C, v)
        .filter(m => m.hostile && m.spotted && m.u.kind == 'gnd' && !m.subs)
        .forEach(m => {
          const p = { n: m.u.y * 3280.84, e: m.u.x * 3280.84 };
          if (inBox(p))
            out.push({
              k: m.sam ? 'sam' : 'unit',
              ...p,
              label: String(m.name || m.cat || '')
                .toUpperCase()
                .slice(0, 12),
            });
        });
    }
  } catch (e) {
    /* no units */
  }
  return out;
}

// the fixed base of the combined Smart cards: the target of the Target page, the weather of the flight, its ROE / SOP (each null when it has none)
// ---- A-A > DCA: the CAP flight chosen (its CAP steerpoints, the enemy airbases, the other CAP flights of its side, the targets of its package)
const ACT_B = [0, 1, 2, 3, 4, 7, 8],
  ACT_ATK = [14, 15, 16, 17, 19];
const capPts = f => {
  const W = (f && f.wps) || [],
    L = W.map((w, i) => ({ w, n: i + 1 })).filter(z => z.w.act == 12);
  const T = L.length
    ? L
    : W.map((w, i) => ({ w, n: i + 1 }))
        .filter(z => !ACT_B.includes(z.w.act))
        .slice(0, 1);
  return T.map(({ w, n }) => ({ x: w.x, y: w.y, n, arr: w.arr || 0, dep: w.dep || 0 }));
};
const AA = /AIM-|\bAA-\d|\bR-\d|\bPL-\d|MICA|Meteor|Python|Derby|IRIS-T|Magic|Super 530|Sky Sword/i;
// the threat of a side: the enemy ground units and SAMs (the spotted ones when there are any) and the enemy airbases; the pages weigh the nearest
const enemyAbs = (C, team) =>
  mapAirbases(C.D)
    .filter(a => a.kind == 'ab' && airbaseSide(C, a.id, team) == 'enemy')
    .map(a => ({ x: a.x, y: a.y, name: a.name }));
function threatOf(C, team) {
  try {
    const H = mapUnits(C, team).filter(m => m.hostile && m.u.kind == 'gnd'),
      S = H.filter(m => m.spot0);
    return [...(S.length ? S : H).map(m => ({ x: m.u.x, y: m.u.y, name: m.name })), ...enemyAbs(C, team)];
  } catch (er) {
    return [];
  }
}
function faorCtx() {
  if (!ST.C) return { ok: false, why: 'Open a campaign: the FAOR is planned for the CAP flights of its ATO.' };
  const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  const kind = capKind(e.mission);
  if (!kind)
    return {
      ok: false,
      mis: true,
      why:
        e.callsign +
        ' flies ' +
        e.mission +
        (ocaKind(e.mission) ? ': an OCA mission (A-A > OCA).' : ': the FAOR is planned for the CAP flights.'),
    };
  const C = ST.C,
    cap = capPts(e.f);
  if (!cap.length) return { ok: false, why: e.callsign + ' has no CAP steerpoint.' };
  const enemy = threatOf(C, e.team);

  const win = c => [c[0].arr || 0, c[c.length - 1].dep || c[c.length - 1].arr || 0],
    w0 = win(cap),
    mates = ATOL.filter(z => z.f !== e.f && capKind(z.mission) && (z.team == e.team || allyOf(C, z.team, e.team)))
      .map(z => ({ z, c: capPts(z.f) }))
      .filter(({ c }) => {
        if (!c.length) return false;
        const w = win(c);
        return !w0[0] || !w[0] || (w[0] < w0[1] && w[1] > w0[0]); // on station at the same time
      })
      .map(({ z, c }) => ({
        name: z.callsign,
        anchor: { x: (c[0].x + c[c.length - 1].x) / 2, y: (c[0].y + c[c.length - 1].y) / 2 },
      })),
    targets = ATOL.filter(z => z.f !== e.f && z.pkg == e.pkg).flatMap(z =>
      (z.f.wps || [])
        .map((w, i) => ({ w, n: i + 1 }))
        .filter(q => ACT_ATK.includes(q.w.act))
        .slice(0, 1)
        .map(q => ({ x: q.w.x, y: q.w.y, name: z.callsign + ' STPT ' + q.n }))
    );
  return {
    ok: true,
    me: {
      key: String(e.f.id.n),
      name: e.callsign,
      mission: e.mission,
      kind,
      n: e.n,
      ac: e.ac,
      pkgNo: e.pkgNo,
      team: e.team,
      tag: flightTag() || e.callsign.toUpperCase() + ' · PKG ' + e.pkgNo,
    },
    cap,
    // the flight plan, for the Smart card (user, beta.93)
    route: (e.f.wps || []).filter(p => p.x || p.y).map(p => ({ x: p.x, y: p.y })),
    enemy,
    bull: C.bull ? { x: C.bull.x, y: C.bull.y } : null,
    mates,
    targets,
    joker: F.joker || '',
    bingo: F.bingo || '',
    aa: aaLoad(e.f),
  };
}
// the air-to-air missiles of the loadout of the flight (the first group), as text
function aaLoad(f) {
  try {
    const g = CAM.loadGroups(f)[0],
      D = ST.C.D;
    if (!g) return '';
    const ws = new Map(); // one count per missile (the loadout is read station by station, as on the datacard)
    g.ids.forEach((id, k) => {
      const n = D.wn[id] || '',
        c = g.cn[k] || 0;
      if (c && AA.test(n)) ws.set(n, (ws.get(n) || 0) + c);
    });
    return [...ws].map(([n, c]) => c + '× ' + n).join(' · ');
  } catch (er) {
    return '';
  }
}
// ---- A-A > OCA: the SWEEP or ESCORT flight chosen, the flights it protects (the ones of its package with an attack steerpoint, else the others but the
// air-to-air and support ones), the enemy SAMs
const SUPPORT = /AIR REFUEL|AEW|ELINT|EWS|RECCE|AIRLIFT|AIRMOBILE|CSAR|PATROL/;
function ocaCtx() {
  if (!ST.C) return { ok: false, why: 'Open a campaign: OCA plans the SWEEP and ESCORT flights of its ATO.' };
  const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  const kind = ocaKind(e.mission);
  if (!kind)
    return {
      ok: false,
      mis: true,
      why:
        e.callsign +
        ' flies ' +
        e.mission +
        (qraKind(e.mission) ? ': a DCA mission (A-A > DCA).' : ': OCA plans the SWEEP and ESCORT flights.'),
    };
  const mine = timed(e.f.wps);
  const others = ATOL.filter(
      z => z.f !== e.f && z.pkg == e.pkg && !capKind(z.mission) && !ocaKind(z.mission) && !SUPPORT.test(z.mission)
    ),
    withTgt = others
      .map(z => {
        const w = timed(z.f.wps),
          t = w.find(p => ACT_ATK.includes(p.act));
        return { name: z.callsign, w, tgt: t ? { x: t.x, y: t.y, n: t.n, t: t.arr } : null };
      })
      .filter(f => f.w.length > 1),
    prot = withTgt.some(f => f.tgt) ? withTgt.filter(f => f.tgt) : withTgt;
  let main = [...prot].filter(f => f.tgt).sort((a, b) => a.tgt.t - b.tgt.t)[0],
    indep = false;
  // a SWEEP alone in its package (as BMS makes them): an independent sweep (FS-1D) along its own sweep steerpoints
  if (!main && kind == 'SWEEP') {
    const sw = mine.filter(p => p.act == 11),
      a = sw[0] || mine.find(p => ACT_ATK.includes(p.act));
    if (a && a.arr) {
      main = { name: e.callsign, w: mine, tgt: { x: a.x, y: a.y, n: a.n, t: a.arr }, end: (sw[sw.length - 1] || a).n };
      indep = true;
    }
  }
  if (!main)
    return {
      ok: false,
      why: prot.length
        ? 'No flight of package ' + e.pkgNo + ' has a target steerpoint with a time.'
        : e.callsign + ': no flight to protect in package ' + e.pkgNo + '.',
    };
  let sams = [];
  try {
    sams = mapUnits(ST.C, e.team)
      .filter(m => m.sam && m.hostile && !m.noFcr)
      .map(m => ({ x: m.u.x, y: m.u.y, r: mapV.samRng ? mapV.samRng(m.name, m.rng) : m.rng, name: m.name }))
      .filter(m => m.r > 0);
  } catch (er) {
    sams = [];
  }
  const C = ST.C;
  return {
    ok: true,
    me: {
      key: String(e.f.id.n),
      name: e.callsign,
      mission: e.mission,
      kind,
      n: e.n,
      ac: e.ac,
      pkgNo: e.pkgNo,
      team: e.team,
      tag: flightTag() || e.callsign.toUpperCase() + ' · PKG ' + e.pkgNo,
      w: mine,
    },
    prot: indep ? [] : prot,
    main,
    indep,
    sun: (x, y, t) => sunAlt(x, y, t),
    sams,
    bull: C.bull ? { x: C.bull.x, y: C.bull.y } : null,
    joker: F.joker || '',
    bingo: F.bingo || '',
    aa: aaLoad(e.f),
  };
}
// ---- Performance > AAR: the flight chosen, its Refuel steerpoint, its tankers (as the datacard picks them: TANKER 1 / 2), the Tanker topics of its SOP
function aarCtx() {
  if (!ST.C) return { ok: false, why: 'Open a campaign: AAR plans the refuelling of a flight of its ATO.' };
  const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
    e = x && ATOL.find(z => z.f === x.f);
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  const C = ST.C,
    f = e.f,
    wps = f.wps || [],
    k = wps.findIndex((p, i) => i > 0 && p.act == 4); // -1: no Refuel steerpoint (the pilot chooses the steerpoint he goes to the tanker from)
  let tk = [];
  try {
    tk = pickTankers(C, f, f.pkg && C.byId[f.pkg.n + ':' + f.pkg.c], Infinity); // all the tankers on station during the flight
  } catch (er) {
    tk = [];
  }
  let sop = [];
  try {
    sop = sopPhase(roeOfFlight(), 'Tanker');
  } catch (er) {
    sop = [];
  }
  return {
    ok: true,
    me: {
      key: String(f.id.n),
      name: e.callsign,
      n: e.n,
      ac: e.ac,
      pkgNo: e.pkgNo,
      seat: Math.min(Math.max(0, seatIdx()), Math.max(0, (+e.n || 1) - 1)), // the aircraft of the player in the flight (0: the lead)
      tag: flightTag() || e.callsign.toUpperCase() + ' · PKG ' + e.pkgNo,
    },
    wps,
    k,
    tankers: tk.map(u => ({
      name: csOf(C, u).replace(' ', ''),
      type: acOf(C, u),
      tcn: tcnStr(u.tcn && u.tcn[0], u.band && u.band[0]),
      uhf: rmf(C, csOf(C, u))[0],
      win: opWin(u),
      off: !onStation(C, f, u), // not on station during the package of the flight (the tanker of the package, later)
      wps: u.wps,
    })),
    sop,
  };
}
// ---- A-A > DCA for a QRA flight: its base and take-off, the Intercept steerpoint once the campaign launched it and the enemy flight it names (its
// state now only when the side of the flight has spotted it), the friendly radars and AWACS, the enemy airbases
function qraCtx() {
  if (!ST.C) return { ok: false, why: 'Open a campaign: the QRA is planned for the QRA flights of its ATO.' };
  const e = atoFlight();
  if (!e) return { ok: false, why: 'Choose a flight in the ATO.' };
  if (!qraKind(e.mission)) return { ok: false, mis: true, why: e.callsign + ' flies ' + e.mission + ': not a QRA.' };
  const C = ST.C,
    w = timed(e.f.wps),
    t0 = w.length ? w[0].dep || w[0].arr : 0,
    k = e.f.wps.findIndex(p => p.act == 13),
    ic = k >= 0 ? { x: w[k].x, y: w[k].y, n: k + 1, arr: w[k].arr } : null,
    mates = [0, 1, 2, 3, 4, 5, 6, 7].filter(t => allyOf(C, t, e.team));
  let tgt = null;
  if (ic) {
    const id = e.f.wps[k].tid,
      u = id ? C.byId[id.n + ':' + id.c] : null;
    if (!u || u.kind != 'flight') tgt = { name: 'gone', ac: '', gone: true, st: null };
    else {
      const z = ATOL.find(q => q.f === u),
        s = spottedBy(u, mates) ? flightNow(C, u) : null;
      tgt = {
        name: z ? z.callsign : 'enemy flight',
        ac: z ? z.n + '× ' + z.ac : '',
        gone: false,
        st: s ? { x: s.x, y: s.y, t: C.now, hdg: s.hdg, gs: s.gsKt, alt: s.altFt } : null,
      };
    }
  }
  let radars = [];
  try {
    radars = radarUnits(mapUnits(C, e.team))
      .filter(r => r.ally)
      .map(r => ({ x: r.x, y: r.y, rng: r.rngAir }));
  } catch (er) {
    radars = [];
  }
  const awacs = ATOL.some(z => {
    if (!/AWACS|AEW/.test(z.mission) || !(z.team == e.team || allyOf(C, z.team, e.team))) return false;
    const q = timed(z.f.wps);
    return q.length > 1 && q[0].arr <= t0 && q[q.length - 1].arr >= t0;
  });
  return {
    ok: true,
    me: {
      key: String(e.f.id.n),
      name: e.callsign,
      mission: e.mission,
      kind: 'QRA',
      n: e.n,
      ac: e.ac,
      pkgNo: e.pkgNo,
      team: e.team,
      tag: flightTag() || e.callsign.toUpperCase() + ' · PKG ' + e.pkgNo,
    },
    base: { x: e.f.wps[0].x, y: e.f.wps[0].y, name: e.base || '' },
    t0,
    ic,
    tgt,
    enemy: threatOf(C, e.team),
    abs: enemyAbs(C, e.team),
    radars,
    awacs,
    bull: C.bull ? { x: C.bull.x, y: C.bull.y } : null,
    joker: F.joker || '',
    bingo: F.bingo || '',
    aa: aaLoad(e.f),
  };
}
function faorDeps() {
  return {
    cardSync: aaCardSync,
    esc,
    toast: appToast,
    ctx: faorCtx,
    toLL: (x, y) => mapV.toLL(x, y),
    ...lend(),
    cyclePlan: () => mapV.cyclePlan(),
    planMode: () => mapV.planMode(),
    msa: poly => msaOfArea(poly),
    roeGet: () => roeOfFlight(),
    roeSet: fa => roeFaorSet(fa),
    dtcLines: async (L, name) => {
      if (!lines.length) return { msg: 'Open a DTC first: the lines are added to it.', bad: true };
      await mapV.ensure();
      return mapV.autoAA(L, name);
    },
    dtcSame: L => !!lines.length && !!mapV.autoSame && mapV.autoSame(L),
    timeline: () => (ST.msPage && ST.msPage.rowsReady ? ST.msPage.rowsReady() : []),
    combo: () => comboBase(),
    snap: scale => mapV.snap(scale),
    kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
  };
}
async function comboBase() {
  let tgt = null,
    wx = null,
    roe = null;
  try {
    tgt = ST.tgPage && ST.tgPage.smart && ST.tgPage.flight() === ST.CURK ? await ST.tgPage.smart() : null;
  } catch (e) {
    tgt = null;
  }
  try {
    wx = wxPage && wxPage.smartData ? await wxPage.smartData() : null;
  } catch (e) {
    wx = null;
  }
  try {
    await roeCtxLoad();
    roe = roeSmartNow();
  } catch (e) {
    roe = null;
  }
  // a CAS flight: the target of its task (A-G > CAS) for the cards of an attack (1.5.0-beta.86)
  const e = atoFlight(),
    cas = e && casKind(e.mission) && casPage ? casPage.target() : null;
  return { tgt, wx, roe, cas };
}

// run 9: statements that run when the program starts (in the order of the original file)
export async function init9() {
  setRoeCtx(roeCtx);
  harmRoot = document.createElement('div');
  harmRoot.id = 'wpharm';
  harmPage = createMissilesPage({
    esc,
    points: () => dtcPoints(lines),
    route: () => stpts(),
    isSam: n => mapV.isSamPpt(n),
    ll: (n, e) => mapV.toLL(e / 3280.84, n / 3280.84),
    ...lend(),
    root: harmRoot,
    missiles: misLoad,
    only: 'harm',
    key: 'msmissiles1h',
    objectsAll: on => mapV.objectsAll(on),
    objectsOn: () => mapV.objectsOn(),
    cyclePlan: () => mapV.cyclePlan(),
    planMode: () => mapV.planMode(),
    toggleEdit: () => mapV.toggleEdit(),
    isEdit: () => mapV.isEdit(),
  });
  seadPage = createSeadPage(seadDeps());
  deadPage = createDeadPage(deadDeps());
  harmTab = makeHarmTab();
  {
    const d = deadDeps();
    tasmoPage = createTasmoPage({
      esc,
      toast: appToast,
      confirm: m => confirm(m),
      ctx: tasmoCtx,
      combo: () => comboBase(), // the Smart mission (beta.94)
      mis: misLoad,
      toLL: (x, y) => mapV.toLL(x, y),
      ...lend(),
      snap: scale => mapV.snap(scale),
      kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
      openMode: d.openMode,
      nearTarget: pt => (ST.wpPage && ST.wpPage.nearTarget ? ST.wpPage.nearTarget(pt.x, pt.y) : null),
      cyclePlan: () => mapV.cyclePlan(),
      planMode: () => mapV.planMode(),
      dtc: {
        open: () => lines.length > 0,
        has: d.dtc.has,
        setOA: d.dtc.setOA,
        getOA: d.dtc.getOA,
        setTarget: (key, t) => {
          S('STPT', key, targetLine(t, G('STPT', key, '')));
          dtcChanged('STPT', key);
        },
      },
    });
  }
  {
    const a = agDeps();
    intPage = createIntPage({
      esc,
      toast: appToast,
      confirm: m => confirm(m),
      ctx: intCtx,
      gunElev: gunElevKm,
      combo: () => comboBase(), // the Smart mission (beta.94)
      isEdit: () => mapV.isEdit(),
      toggleEdit: () => mapV.toggleEdit(),
      autoUsed: k => !!lines.length && !!mapV.autoUsed && mapV.autoUsed(k),
      sitOn: () => !!lines.length && !!mapV.sitOn && mapV.sitOn(),
      toLL: (x, y) => mapV.toLL(x, y),
      ...lend(),
      snap: scale => mapV.snap(scale),
      kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
      cyclePlan: () => mapV.cyclePlan(),
      planMode: () => mapV.planMode(),
      fuel: () => intFuel(),
      wxBase: a.wxBase,
      dtcLines: async (L, name) => {
        if (!lines.length) return { msg: 'Open a DTC first: the lines are added to it.', bad: true };
        await mapV.ensure();
        return mapV.autoAA(L, name);
      },
      dtcSame: L => !!lines.length && !!mapV.autoSame && mapV.autoSame(L),
      // the kill box block goes on the card by itself only for an AI, BAI or SCAR flight (1.4.0: Interdiction opened on another flight is a look)
      roeSet: b => {
        const e = atoFlight();
        return e && !intKind(e.mission) ? false : roeAgSet(b);
      },
      autoPpt: async () => {
        if (!lines.length) return appToast('Open a DTC first: the threats are added to it.', true);
        await mapV.ensure();
        return mapV.autoPpt();
      },
      autoFront: async () => {
        if (!lines.length) return appToast('Open a DTC first: the line is added to it.', true);
        await mapV.ensure();
        return mapV.autoFront();
      },
      addPpt: m => mapV.addPpt(m),
      ppts: () => mapV.ppts(),
      pagePpt: (slot, m) => mapV.pagePpt(slot, m),
    });
  }
  {
    casPage = createCasPage({
      esc,
      toast: appToast,
      confirm: m => confirm(m),
      ctx: casCtx,
      gunElev: gunElevKm,
      combo: () => comboBase(), // the Smart mission
      isEdit: () => mapV.isEdit(),
      toggleEdit: () => mapV.toggleEdit(),
      autoUsed: k => !!lines.length && !!mapV.autoUsed && mapV.autoUsed(k),
      toLL: (x, y) => mapV.toLL(x, y),
      ...lend(),
      snap: scale => mapV.snap(scale),
      kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
      cyclePlan: () => mapV.cyclePlan(),
      planMode: () => mapV.planMode(),
      fuel: () => intFuel([14, 16]), // the CAS steerpoints of the campaign: act 14 or 16
      // the height of the BMS terrain at the Echo point (line 4 of the 9-line), null without the BMS folder
      elev: async p => {
        const t = await terrain();
        if (!t) return null;
        const h = await heightsOf(t, [{ n: p.y * FT_KM, e: p.x * FT_KM }]);
        return h && h[0] != null ? h[0] : null;
      },
      // the CAS block goes on the card by itself only for a CAS flight (CAS opened on another flight is a look)
      roeSet: b => {
        const e = atoFlight();
        return e && !casKind(e.mission) ? false : roeAgSet(b);
      },
      autoFront: async () => {
        if (!lines.length) return appToast('Open a DTC first: the line is added to it.', true);
        await mapV.ensure();
        return mapV.autoFront();
      },
      addPpt: m => mapV.addPpt(m),
      ppts: () => mapV.ppts(),
      pagePpt: (slot, m) => mapV.pagePpt(slot, m),
    });
  }
  ST.tgPage = createTargetPage(tgtDeps());
  // Add all cards (Kneeboard): the cards of these pages, in the order of the window. The pages with a map make their cards on screen (the picture of
  // the map is taken from the map shown in them), under the cover of the Kneeboard: Weapons is opened on their tab, then put back as it was.
  const wpGo = async (mode, hsub) => {
    const q = s => /** @type {HTMLElement|null} */ (document.querySelector(s)),
      wait = ms => new Promise(r => setTimeout(r, ms));
    if (!q('#wp:not(.hide)') || !q('#wp .wtabs')) {
      const t = q('.tab[data-t=wp]');
      if (t) t.click();
      await wait(400);
    }
    if (ST.wpPage.mode() != mode) {
      ST.wpPage.go(mode);
      await wait(500);
    }
    if (hsub) {
      const h = q('#wp [data-hsub="' + hsub + '"]');
      if (h && !h.classList.contains('on')) {
        h.click();
        await wait(500);
      }
    }
    await wait(700); // the map in its place, its tiles
  };
  // THE ROE BLOCKS when a flight is chosen (app/selection.js apply): the page of its mission writes its block at once, without being opened
  ST.roeBlocks = () => {
    const e = atoFlight();
    if (!e) return;
    // the flight of an opened mission keeps the block of its card (the page plans with the units saved in the mission only: a CAS got another FAH)
    const mc = ST.MSFCARD;
    if (
      mc &&
      mc.C === ST.C &&
      e.f.id &&
      mc.key === e.f.id.n + ':' + e.f.id.c &&
      /"(ag|faor)":\{/.test(String(F.roesel || ''))
    )
      return;
    try {
      if (capKind(e.mission) || qraKind(e.mission)) dcaPage().roeNow();
      else if (ocaKind(e.mission)) ocaPage.roeNow();
      else if (agKindOf(e.mission) && flightArm(e))
        roeAgSet({ kind: armKind(e) }); // an ARM in the loadout: the SEAD / DEAD block
      else if (agKindOf(e.mission) == 'SEAD' || agKindOf(e.mission) == 'DEAD')
        roeAgSet({ kind: e.mission, noArm: e.mission == 'DEAD' });
      else if (intKind(e.mission) && intPage)
        intPage.roeNow(); // AI, BAI, SCAR: the kill box block
      else if (casKind(e.mission) && casPage)
        casPage.roeNow(); // CAS: the restrictions of the keyhole
      else if (e.mission == 'TASMO' && shipMissile())
        roeAgSet({ kind: 'POP-UP', mra: null, abort: null }); // an anti-ship missile: no limit of a bomb release
      else if (agKindOf(e.mission) == 'ATK' && ST.wpPage) ST.wpPage.roeNow();
    } catch (er) {
      /* the page cannot plan this flight */
    }
  };
  // the ROE page (Edit in A-G): the A-G page of the block
  ST.agGo = b => {
    const k = b && b.kind;
    wpGo(
      k == 'SEAD' || k == 'DEAD'
        ? 'harm'
        : k == 'HADB'
          ? 'hadb'
          : k == 'TOSS'
            ? 'toss'
            : k == 'STRIKE'
              ? 'strike'
              : k == 'LEVEL'
                ? 'level'
                : k == 'INT'
                  ? 'int'
                  : k == 'CAS'
                    ? 'cas'
                    : 'popup',
      k == 'SEAD' ? 'sead' : k == 'DEAD' ? 'dead' : undefined
    );
  };
  let wp0 = null;
  KBX.begin = () => {
    let hs = null;
    try {
      hs = sessionStorage.getItem('harmsub');
    } catch (e) {
      /* none */
    }
    wp0 = { mode: ST.wpPage && ST.wpPage.mode ? ST.wpPage.mode() : null, hs };
  };
  KBX.end = async () => {
    const q = s => /** @type {HTMLElement|null} */ (document.querySelector(s));
    if (wp0 && wp0.hs) {
      const h = q('#wp [data-hsub="' + wp0.hs + '"]');
      if (h && !h.classList.contains('on')) h.click();
    }
    if (wp0 && wp0.mode && ST.wpPage.mode() != wp0.mode) ST.wpPage.go(wp0.mode);
    wp0 = null;
  };
  KBX.src.sead = async () => {
    if (!seadPage.usable()) return [];
    await wpGo('harm', 'sead');
    return seadPage.allCards();
  };
  KBX.src.dead = async () => {
    if (!deadPage.usable()) return [];
    await wpGo('harm', 'dead');
    return deadPage.allCards();
  };
  KBX.src.atk = async () => {
    if (!ST.wpPage || !agAttackFlight()) return [];
    await wpGo('tgt'); // the target of this flight for the Smart mission card (it was the one of the flight before)
    await ST.tgPage.loaded();
    const m = ST.wpPage.amode ? ST.wpPage.amode() : 'popup';
    await wpGo(m);
    return ST.wpPage.allCards();
  };
  // A-G > Strike (1.5.0-beta.81): the cards of the member of the seat
  KBX.src.strike = async () => {
    if (!ST.wpPage || !agAttackFlight()) return [];
    await wpGo('strike');
    // the runway of the target is read when the tab opens: up to 3 s for it
    for (let i = 0; i < 10 && !ST.wpPage.strikeUsable(); i++) await new Promise(r => setTimeout(r, 300));
    return ST.wpPage.strikeUsable() ? ST.wpPage.strikeAllCards() : [];
  };
  KBX.src.tasmo = async () => {
    if (!tasmoPage.usable()) return [];
    await wpGo('tasmo');
    return tasmoPage.allCards();
  };
  KBX.src.int = async () => {
    if (!intPage.usable()) return [];
    await wpGo('int');
    return intPage.allCards();
  };
  KBX.src.cas = async () => {
    if (!casPage.usable()) return [];
    await wpGo('cas');
    return casPage.allCards();
  };
  KBX.src.tgt = async () => {
    await wpGo('tgt');
    return ST.tgPage.allCards();
  };
  KBX.src.roe = roeAllCards;
  // the desktop program takes the files dropped on its window: a picture dropped on A-G > Target is its screenshot
  if (isDesktop()) onFilesDropped(files => ST.tgPage.drop(files));
  ST.wpPage = createWeaponsPage({
    // the JTAC of the flight chosen (rules/support.js jtacPick): the laser of the JTAC when nobody in the flight has a TGP (1.5.0-beta.87)
    jtac: () => {
      try {
        const x = ST.C && ST.CL.length && ST.CL[+$('fsel').value || 0];
        return !!(x && x.f && jtacPick(ST.C, x.f));
      } catch (e) {
        return false;
      }
    },
    hasCamp: () => !!ST.C || lines.length > 0, // A-G with neither a campaign nor a DTC: the grey card (1.5.0-beta.83; with a DTC the pages plan on its steerpoints)
    misFit,
    ...agDeps(),
    mis: misLoad, // the Misdata of the Maverick (its range)
    rocketTable: () => (ST.C && ST.C.D && ST.C.D.rt) || [], // the unguided rockets of the WCD (the Rockets line)
    gunTable: () => (ST.C && ST.C.D && ST.C.D.gt) || [], // the guns of the WCD (the Gun line of Pop-up and HADB)
    bombTable: () => ST.C && ST.C.D && ST.C.D.bw, // the bombs of the WCD (Auto picks the bomb of the loadout from it)
    addPpt: m => mapV.addPpt(m), // the Boresight PPT of the Maverick
    ppts: () => mapV.ppts(),
    pagePpt: (slot, m) => mapV.pagePpt(slot, m),
    offs: OFFS,
    harm: harmTab,
    tasmo: tasmoPage,
    int: intPage,
    cas: casPage,
    tgt: ST.tgPage,
    rwyAt, // A-G > Strike: the airbase at the target
    objAt, // A-G > Pop-up, HADB, TOSS: the objective at the target, its buildings in the Impact pattern
    rwySig, // A-G > Strike: the airbase is read again with another folder or campaign
    threats: campThreats, // A-G > Strike: the enemy units on the runway pattern
    cyclePlan: () => mapV.cyclePlan(),
    planMode: () => mapV.planMode(),
    toggleEdit: () => mapV.toggleEdit(),
    isEdit: () => mapV.isEdit(),
    objectsAll: on => mapV.objectsAll(on),
    objectsOn: () => mapV.objectsOn(),
    applyBtn: $('wpapply'),
    clearBtn: $('wpclear'),
    applyNote: $('wpnote'),
    applied: () => {
      try {
        applyDTC(null);
        draw();
      } catch (e) {}
    },
    bombs: async () => {
      // Data\Sim\...\Bombdata: BombTypes.lst + <name>.dat
      try {
        const inst = ST.CFG.paths.bmsInstall;
        if (!isDesktop() || !inst) return null;
        const lst = (await findFiles(jp(inst, 'Data', 'Sim'), ['BombTypes.lst'], 3))['BombTypes.lst'];
        if (!lst) return null;
        const dir = lst.replace(/[\\/][^\\/]*$/, ''),
          dec = b => new TextDecoder('latin1').decode(b),
          o = {};
        for (const n of parseBombList(dec(await readBytes(lst)))) {
          try {
            const d = parseBombDat(dec(await readBytes(jp(dir, n + '.dat'))));
            if (d) o[n] = d;
          } catch (e) {}
        }
        return o;
      } catch (e) {
        return null;
      }
    },
    elev: async pts => {
      const t = await terrain();
      return t ? heightsOf(t, pts) : null;
    },
    root: $('wp'),
    esc,
    lines: () => lines,
    G,
    S,
    route: () => stpts(),
    fplan: () => {
      try {
        const f = ST.C && ST.CL.length && ST.CL[+$('fsel').value || 0] && ST.CL[+$('fsel').value || 0].f;
        return f && f.wps ? mFlightRoute(ST.C, f) : [];
      } catch (e) {
        return [];
      }
    },
    // a flight is chosen in a campaign: its loadout is known (an empty loadout then means no weapon, the gun only)
    loadKnown: () => !!(ST.C && ST.CL.length && ST.CL[+$('fsel').value || 0]),
    // the gun of aircraft k of the flight (1.5.0-beta.77): the loadout entry that is a gun of the WCD (the M61, id 492, is not in loadout()) -> name | ''
    flightGun: (k = 0) => {
      try {
        const f = ST.C && ST.CL.length && ST.CL[+$('fsel').value || 0] && ST.CL[+$('fsel').value || 0].f,
          L = f && f.loads && (f.loads[k] || f.loads[0]),
          Dd = ST.C && ST.C.D,
          G = new Set(((Dd && Dd.gt) || []).map(g => g.name));
        if (!L || !Dd) return '';
        const id = L.ids.find((id, j) => id && L.cn[j] && G.has(Dd.wn[id] || ''));
        return id ? Dd.wn[id] : '';
      } catch (e) {
        return '';
      }
    },
    // the loadout of aircraft k of the flight (0 the lead; the element's is 2): the first one's when the flight has no other
    loadout: (k = 0) => {
      try {
        const f = ST.C && ST.CL.length && ST.CL[+$('fsel').value || 0] && ST.CL[+$('fsel').value || 0].f,
          L = f && f.loads && (f.loads[k] || f.loads[0]),
          Dd = ST.C && ST.C.D;
        if (!L || !Dd) return [];
        const o = [];
        L.ids.forEach((id, k) => {
          const c = L.cn[k],
            name = Dd.wn[id] || '',
            w = o.find(z => z.name == name); // one count per weapon (the loadout is read station by station)
          if (id && c && id != 492) w ? (w.n += c) : o.push({ name, n: c });
        });
        return o;
      } catch (e) {
        return [];
      }
    },
    points: () => dtcPoints(lines),
    // the seat chosen on the Datacard and the aircraft of the flight (lead / element envelopes)
    seat: () => ({ n: seatIdx(), size: [0, 1, 2, 3].filter(seatExists).length }),
    // buddy lasing (1.5.0-beta.89): the laser code of aircraft k on the datacard (CONF-LSR), and the mask of the TGP of the aircraft of the flight
    // (Sim\\Acdata; null: no BMS folder)
    codeOf: k => F['fl' + k + '_5'],
    acName: () => {
      const x = ST.C && ST.CL.length && ST.CL[+$('fsel').value || 0];
      return (x && x.f && ST.C.D.ac[x.f.c.i]) || '';
    },
    tgpMask: async n => {
      const a = n ? await perfAcGet(n) : null;
      return (a && a.tgpMask) || null;
    },
    // the flight chosen in the datacard, for the Attack card
    title: () => {
      const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
        e = x && ATOL.find(z => z.f === x.f);
      return e ? e.callsign + ' · ' + e.n + '× ' + e.ac + ' · ' + e.mission : '';
    },
    // the Smart Attack card: the time over steerpoint n of the flight chosen (hh:mm), and the references of the map in a box (feet)
    tot: n => {
      try {
        const f = ST.C && ST.CL.length && ST.CL[+$('fsel').value || 0] && ST.CL[+$('fsel').value || 0].f,
          w = f && f.wps && f.wps[n - 1];
        if (!w || !(w.arr > 0)) return '';
        const m = Math.floor(w.arr / 60000);
        return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      } catch (e) {
        return '';
      }
    },
    refs: box => smartRefs(box),
    fromLL: (lat, lon) => mFromLL(lat, lon),
    tag: () => flightTag(),
    combo: () => comboBase(),
    comboRoe: b => roeSmartNow(b), // the ROE / SOP of a Smart mission card with the block of its attack
    changed: (sec, key) => dtcChanged(sec, key),
    confirm: m => confirm(m),
    alert: (m, k) => alert(m, k),
    ll: (n, e) => mapV.toLL(e / 3280.84, n / 3280.84),
    ...lend(),
    // the Attack cards of the Kneeboard: a picture of the lent map, the cards, the messages
    snap: scale => mapV.snap(scale),
    kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
    toast: appToast,
  });
}

// run 11: statements that run when the program starts (in the order of the original file)
export async function init11() {
  sqPage = createSquadronPage({
    esc,
    roeDraw, // the page Squadron > ROE / SOP (app/roepage.js)
    root: $('sq'),
    toast: appToast,
    lbk: isDesktop()
      ? {
          list: async () => {
            const d = dtcDir();
            return d ? (await listDir(d)).filter(e => !e.isDirectory && /\.lbk$/i.test(e.name)).map(e => e.name) : [];
          },
          read: async n => readBytes(joinPath(dtcDir(), n)),
        }
      : null,
    trackers: () => ST.CFG.squadron && ST.CFG.squadron.trackers,
    openSettings: () => openSettings(),
    squadInfo: u => {
      const ab = nearAb(ST.C, u.x, u.y);
      return {
        owner:
          ST.C.D.S[40 + u.owner] ||
          ['None', 'U.S.', 'ROK', 'Japan', 'CIS', 'PRC', 'DPRK', 'NATO'][u.owner] ||
          'Team ' + u.owner,
        base: ab ? ab[1] : '',
      };
    },
    phonebook: isDesktop()
      ? {
          read: async () => {
            const d = dtcDir();
            if (!d) return null;
            const n = (await listDir(d)).find(e => !e.isDirectory && /^phonebkn\.ini$/i.test(e.name));
            return n ? new TextDecoder().decode(await readBytes(joinPath(d, n.name))) : null;
          },
        }
      : null,
    store: {
      load: async () => {
        const r = await loadPrefsSafe('squadron.json');
        if (r.issue)
          setTimeout(
            () =>
              appToast(
                r.issue == 'repaired'
                  ? 'The squadron file was damaged: it was restored from its copy.'
                  : 'The squadron file could not be read. A copy of it was kept as squadron.json.bad in the program folder.',
                true
              ),
            1500
          );
        return r.value;
      },
      save: o => savePrefsSafe('squadron.json', o),
    },
    campaign: () => ST.C,
    swarm: window.__swarmTest,
    // the Briefing tab: the map of the Map page (not editable), its kneeboard frame, the flight chosen in the datacard and the theater
    briefing: {
      ...lend(true),
      shot: o => mapV.shotStart('kb', o),
      copy: o => mapV.copy(o),
      mission: () => {
        const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0],
          e = x && ATOL.find(z => z.f === x.f);
        return e ? e.callsign + ' · ' + e.n + '× ' + e.ac + ' · ' + e.mission : '';
      },
      theater: () => (ST.TH ? ST.TH.name : ''),
      // the selected flight: the key of its unit in the campaign (the same for every pilot of the campaign)
      flightKey: () => {
        const x = ST.CL && ST.CL[+(document.getElementById('fsel') || {}).value || 0];
        return x && x.f && x.f.id ? x.f.id.n + ':' + x.f.id.c : null;
      },
      // the flight shown by the room (1.4.0-beta.62): the map draws it as if it were selected; nothing else changes. Any flight of the campaign or
      // of the mission file (also one a received mission cannot select). cs: the callsign the briefer sees (another campaign may have a unit with the
      // same key). False: this pilot has no such flight. k null: the map as it is
      viewKey: (k, cs) => {
        if (!k) return (mapV.viewAs(null), true);
        const x = ST.CL && ST.CL.find(z => z.f && z.f.id && z.f.id.n + ':' + z.f.id.c === k),
          e = x && ATOL.find(z => z.f === x.f);
        if (!x || (cs && e && e.callsign !== cs)) return false;
        mapV.viewAs(x.f);
        return true;
      },
      // the callsign of a flight (key n:c), for the room state
      callsignOf: k => {
        const x = ST.CL && ST.CL.find(z => z.f && z.f.id && z.f.id.n + ':' + z.f.id.c === k),
          e = x && ATOL.find(z => z.f === x.f);
        return e ? e.callsign : '';
      },
      // the colours of the flights: the briefer's go to the room; the others see them while the room is on screen
      colours: () => mapV.colours(),
      setColour: (id, h) => {
        const st = mapV.style();
        if (/^[0-9A-F]{6}$/i.test(h || '')) st.col[id] = h.toUpperCase();
        else delete st.col[id];
        mapV.setStyle(st);
        window.dispatchEvent(new Event('bms:mapstyle'));
      },
      roomCols: (c, set) => mapV.roomCols(c, set),
      // the filters of the map: the briefer's go to the room (beta.63)
      filters: () => mapV.filters(),
      roomFilters: on => mapV.roomFilters(on),
      // a received mission: the flights of its package and its support (beta.63; the other flights came only because they fly near its route).
      // null: not a received mission
      missionScope: () => {
        const L = ST.MSFLOCK,
          C = ST.C;
        if (!L || L.C !== C || !C || !C.byId) return null;
        const k = id => (id && (id.n || id.c) ? id.n + ':' + id.c : ''),
          f = C.byId[L.key],
          out = new Set([L.key]),
          P = f && C.byId[k(f.pkg)];
        if (P) {
          (P.els || []).forEach(e => k(e) && out.add(k(e)));
          ['awacs', 'jstar', 'ecm', 'tanker'].forEach(t => k(P[t]) && out.add(k(P[t])));
        }
        return [...out];
      },
      legend: on => mapV.legend(on),
      // the wide page of the room; narrow again only while the Squadron is the page on screen (the Map and the others keep their width)
      wide: b => {
        if (b || !document.getElementById('sq').classList.contains('hide'))
          document.querySelector('main').classList.toggle('wide', !!b);
      },
      // the weather of the room: the map of an hour (loaded from the weather files of the campaign), the hours of the flight of the briefer
      wx: {
        at: ms => wxAt(ms),
        load: ms => wxLoadKeys([wxKey(ms)]),
        flight: () => {
          const f = wxFlight();
          return f ? { hours: f.hours, dep: f.dep, tot: f.tot, land: f.land, alt: f.alt } : null;
        },
        toLL: (x, y) => mToLL(x, y),
      },
    },
    buildMission: () => msfBuild(),
    loadMission: t => msfLoad(t, null),
    roleChanged: () => {
      atoSearch();
      if (mapV && mapV.isReady()) mapV.refresh();
    },
    version: APP_VERSION,
    saveReceived: (t, n, from, squad) => msfStoreReceived(t, n, from, squad),
    receiveCard: async (c, from) => {
      // the picture arrives as a data: address already checked by the squadron; it is decoded here (no fetch, so a strict CSP can stay)
      const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(c.img);
      if (!m) throw new Error('not a picture');
      const bin = atob(m[2]),
        u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      await kbAddTray(new Blob([u], { type: m[1] }), c.name + ' · from ' + from);
    },
    mission: {
      ident: () => msfIdent(),
      sources: () => msfSources(),
      list: () => msfList(),
      remove: id => msfRemove(id),
      text: id => msfText(id),
      groups: id => msfGroupsOf(id),
      forSend: (id, t) => msfForSend(id, t),
      folders: () => msfFolders(),
      folderAdd: (name, parent) => msfFolderAdd(name, parent),
      folderRename: (id, name) => msfFolderRename(id, name),
      folderDel: id => msfFolderDel(id),
      folderMove: (id, parent) => msfFolderMove(id, parent),
      move: (keys, fid) => msfMove(keys, fid),
    },
  });
  ST.SQROLE = () => sqPage.role();
  beforeClose(() => sqPage.flush());
  KBX.send = it => sqPage.sendCard(it);
  KBX.can = () => sqPage.canSendCard();
  aarPage = createAarPage({
    esc,
    toast: appToast,
    confirm: m => confirm(m),
    ctx: aarCtx,
    trans: () => transAlt(ST.TH ? ST.TH.name : ''),
    cyclePlan: () => mapV.cyclePlan(),
    planMode: () => mapV.planMode(),
    fuel: w => {
      const x = ST.CL[+$('fsel').value];
      return pfPage ? pfPage.fuelFor(x && x.f && w ? holdWps(ST.C, { ...x.f, wps: w }) : w) : null;
    },
    topTas: alt => (pfPage ? pfPage.topMil(alt) : null),
    aarFuel: v => setField('setf', v ? String(v) : '', 'fill'), // Fill datacard (1.4.0): a choice of the pilot, kept with the mission
    aarSame: v => (F.setf || '') === String(v),
    // the speed and the altitude at which a tanker refuels the aircraft (its file in Sim\\Acdata; null: no BMS folder)
    refuel: async n => {
      const a = await perfAcGet(n);
      return (a && a.aar) || null;
    },
    // the wind aloft at the join: where it comes from (true), kt
    wind: (x, y, t, a) => {
      const w = wxAir(x, y, t, a);
      return w ? { from: w.hdg, kt: w.spd } : null;
    },
    toLL: (x, y) => mapV.toLL(x, y),
    ...lend(),
    snap: scale => mapV.snap(scale),
    kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
    sopSet: (id, o) => roeSopSet(id, o), // the rendezvous chosen on the page is the SOP of the flight
    addPpt: m => mapV.addPpt(m), // the RVP (ARIP) and TNK (anchor) PPT of the rendezvous
    ppts: () => mapV.ppts(),
    pagePpt: (slot, m) => mapV.pagePpt(slot, m),
    dtc: {
      open: () => lines.length > 0,
      has: sec => lines.some(l => l.s == sec),
      setOA: (key, v) => {
        S('NAV OFFSETS', key, v);
        dtcChanged('NAV OFFSETS', key);
      },
      getOA: key => G('NAV OFFSETS', key, ''),
    },
  });
  ST.aarOnload = () => aarPage.onload(); // the datacard AAR fuel when a flight is filled (dtcapply)
  // Add all cards: the classic card takes the picture of the map of the page, so Performance > AAR is shown while it is made, then the page as it was
  KBX.src.aar = async () => {
    if (!aarPage.usable()) return [];
    const m0 = pfPage.state().mode,
      t = /** @type {HTMLElement|null} */ (document.querySelector('.tab[data-t=pf]'));
    pfPage.setState({ mode: 'aar' });
    if (t && !t.classList.contains('on')) t.click();
    else pfPage.render();
    await new Promise(r => setTimeout(r, 1200));
    try {
      return await aarPage.allCards();
    } finally {
      if (m0 != 'aar') {
        aarPage.leave();
        pfPage.setState({ mode: m0 });
        pfPage.render();
      }
    }
  };
  pfPage = createPerfPage({
    esc,
    root: $('pf'),
    aar: aarPage,
    wind: (x, y, t, a) => wxWind(x, y, t, a),
    // 1.4.0-beta.83: the weather every 2 NM, the take-off power and the fuel column shared with the Datacard, the onload of the AAR page, the taxi burn
    wx: (x, y, t, a) => wxAir(x, y, t, a),
    toPower: { get: () => TOPOWER, set: setToPower },
    fuelCol: { get: () => FUELCOL, set: setFuelCol },
    onload: () => {
      try {
        return ST.aarOnload ? ST.aarOnload() : null;
      } catch (e) {
        return null;
      }
    },
    taxi: ac => {
      try {
        const e = acEngine(ac, +F.ab0_4 || 0, 0, 'idle');
        return e && e.ff > 0 ? (e.ff * TAXIMIN) / 60 : 300;
      } catch (e) {
        return 300;
      }
    },
    aircraft: {
      list: async () => {
        const f = await acFolder(),
          a = new Set([...(f ? f.names : Object.keys(CAM.D.acfb)), ...Object.keys(ST.MSFAC)]);
        return [...a].sort();
      },
      get: perfAcGet,
    },
    loadout: () => {
      const x = ST.CL[+$('fsel').value];
      if (!x || !ST.C) return null;
      // the fuel of the drop tanks of the lead (the weapon table: D.tf, lb a tank)
      let tank = 0;
      try {
        const L = x.f.loads && x.f.loads[0],
          tf = ST.C.D.tf || {};
        if (L) L.ids.forEach((id, k) => (tank += (tf[id] || 0) * (L.cn[k] || 0)));
      } catch (e) {
        tank = 0;
      }
      return { ac: ST.C.D.ac[x.f.c.i], gw: +F.gw || 0, fuel: +F.fuel || 0, drag: +F.drag || 0, tank };
    },
    // the weight on each station of the loadout chosen for the flight (the roll trim of an asymmetric take-off): {ac, w} or null
    stations: () => {
      const x = ST.C && ST.CL[+$('fsel').value];
      if (!x) return null;
      try {
        const ac = ST.C.D.ac[x.f.c.i],
          G = CAM.loadGroups(x.f),
          L0 = G[Math.max(0, Math.min((ST.LDX && ST.LDX.get(fkey(x.f))) | 0, G.length - 1))];
        return L0 ? { ac, w: stationLoads(ST.C.D, L0, String(ac).replace(/\s*ROK\w*$/, '')) } : null;
      } catch (e) {
        return null;
      }
    },
    flightPlan: () => {
      const x = ST.C && ST.CL[+$('fsel').value];
      if (!x || !x.f.wps) return null;
      return { wps: holdWps(ST.C, x.f), labels: x.f.wps.map((_, i) => F['fp' + i + '_0'] || ''), imc: imcOpt(x.f) };
    },
    env: { get: perfEnv },
    runway: {
      get: () => {
        const d = F.__dep;
        if (!d) return null;
        const a = rwyAuto(d);
        return {
          id: d[0],
          name: baseName(d),
          ft: rwyFt(d),
          man: PERFP.rwy[d[0]] || 0,
          auto: a ? a.ft : 0,
          wid: a ? a.w : 0,
          info: RLI,
          ship: isShipBase(F.__ab && F.__ab[0]),
          kind: isShipBase(F.__ab && F.__ab[0]) ? shipKind(F.__ab[0][1]) : '',
        };
      },
      set: v => {
        const d = F.__dep;
        if (!d) return;
        if (v > 0) PERFP.rwy[d[0]] = v;
        else delete PERFP.rwy[d[0]];
        perfSave();
        perfFill(+$('fsel').value || 0);
      },
    },
    prefs: {
      get: () => ({
        reserve: PERFP.reserve,
        joker: PERFP.joker,
        ohalt: PERFP.ohalt,
        ohspd: PERFP.ohspd,
        lmode: PERFP.lmode,
        lstores: PERFP.lstores,
        imcHold: PERFP.imcHold,
        imcAlt: PERFP.imcAlt,
      }),
      set: o => {
        if (o.imcHold != null) PERFP.imcHold = o.imcHold;
        if (o.imcAlt != null) PERFP.imcAlt = o.imcAlt;
        PERFP.reserve = o.reserve;
        PERFP.joker = o.joker;
        PERFP.ohalt = o.ohalt;
        PERFP.ohspd = o.ohspd;
        PERFP.lmode = o.lmode || 'ovhd';
        PERFP.lstores = o.lstores || 'on';
        perfSave();
        clearTimeout(ST.PFT);
        ST.PFT = setTimeout(() => perfFill(+$('fsel').value || 0), 500);
      },
    },
  });
}

// run 13: statements that run when the program starts (in the order of the original file)
export async function init13() {
  // A-A (the tab ms): three pages under tabs, as A-G: DCA (the FAOR of a CAP flight; internal key 'faor'), OCA (SWEEP, ESCORT) and Timeline (the BVR
  // timeline of the datacard); the last one shown comes back. ARCHITECTURE.md lists the internal names that stayed.
  const host = $('ms'),
    tlRoot = document.createElement('div');
  tlRoot.id = 'bvrtl';
  faorPage = createFaorPage(faorDeps());
  ocaPage = createOcaPage({ ...faorDeps(), ctx: ocaCtx, msa: null });
  qraPage = createQraPage({ ...faorDeps(), ctx: qraCtx, msa: null });
  const SUBS = [
      ['faor', 'DCA'],
      ['oca', 'OCA'],
      ['tl', 'Timeline'],
    ],
    page = k => (k == 'faor' ? dcaPage() : k == 'oca' ? ocaPage : ST.msPage),
    rootOf = k => (k == 'oca' ? ocaPage.root : k == 'tl' ? tlRoot : null);
  let sub = 'faor';
  try {
    const v = localStorage.getItem('aasub');
    if (v == 'tl' || v == 'oca') sub = v;
  } catch (e) {
    /* none */
  }
  host.innerHTML = `<div class="wtabs" role="tablist" id="bvrtabs">${SUBS.map(([k, l]) => `<button type="button" role="tab" data-bsub="${k}">${l}</button>`).join('')}<button type="button" class="btn wtcard" data-bcard title="Kneeboard cards of the page shown: with the map, Smart, Smart mission">Add card</button></div>`;
  host.append(faorPage.root, qraPage.root, ocaPage.root, tlRoot);
  const show = () => {
    host.querySelectorAll('[data-bsub]').forEach(b => b.classList.toggle('on', b.dataset.bsub == sub));
    // a tab orange (still usable) when the flight flies another mission (1.4.0-beta.73)
    host.querySelectorAll('[data-bsub]').forEach(b => {
      const k = b.dataset.bsub,
        w =
          k == 'faor' && !misFit('dca')
            ? 'The flight is not a CAP or QRA flight.'
            : k == 'oca' && !misFit('oca')
              ? 'The flight is not a SWEEP or ESCORT flight.'
              : '';
      b.classList.toggle('warn', !!w);
      b.title = w;
    });
    SUBS.forEach(([k]) => k != 'faor' && rootOf(k).classList.toggle('hide', k != sub));
    const d = dcaPage(); // DCA: the QRA page or the FAOR, for the flight chosen
    faorPage.root.classList.toggle('hide', sub != 'faor' || d != faorPage);
    qraPage.root.classList.toggle('hide', sub != 'faor' || d != qraPage);
    host.querySelector('[data-bcard]').hidden = sub == 'tl';
    document.body.classList.toggle('onfaor', sub != 'tl');
  };
  // DCA is two pages (the QRA one for a QRA flight): leaving it leaves both
  const leaveSub = k => (k == 'faor' ? (faorPage.leave(), qraPage.leave()) : page(k).leave());
  ST.bvrPage = {
    render: () => {
      show();
      if (sub == 'faor') (dcaPage() == qraPage ? faorPage : qraPage).leave(); // another flight: the other page lets the map go
      page(sub).render();
      ST.bvrPage.cardSync();
    },
    leave: () => {
      faorPage.leave();
      qraPage.leave();
      ocaPage.leave();
      ST.msPage.leave();
      document.body.classList.remove('onfaor');
    },
    sub: () => sub,
    cardSync: () => {
      const b = /** @type {HTMLButtonElement|null} */ (host.querySelector('[data-bcard]')),
        p = sub == 'faor' ? dcaPage() : page(sub);
      if (b && sub != 'tl') b.disabled = !(p && p.canCard && p.canCard());
    },
  };
  // another page (the ROE / SOP: Edit in DCA / OCA) opens A-A on one of its tabs
  ST.bvrGo = k => {
    if (k != sub) leaveSub(sub);
    sub = k;
    const t = /** @type {HTMLElement|null} */ (document.querySelector('.tab[data-t=ms]'));
    if (t && !t.classList.contains('on')) t.click();
    else ST.bvrPage.render();
  };
  host.querySelector('#bvrtabs').addEventListener('click', e => {
    const t = /** @type {HTMLElement} */ (e.target);
    const b = /** @type {HTMLElement|null} */ (t.closest('[data-bsub]'));
    if (b && b.dataset.bsub != sub) {
      leaveSub(sub);
      sub = b.dataset.bsub;
      try {
        localStorage.setItem('aasub', sub);
      } catch (er) {
        /* none */
      }
      ST.bvrPage.render();
    }
    const c = /** @type {HTMLButtonElement|null} */ (t.closest('[data-bcard]'));
    if (c && sub != 'tl') page(sub).addCard(c);
  });
  show();
  // Add all cards: the classic cards take the picture of the page's map, so the page is shown while they are made, then A-A as it was
  const allOn = k => async () => {
    if (!page(k).usable()) return [];
    const s0 = sub;
    ST.bvrGo(k);
    await new Promise(r => setTimeout(r, 1200));
    try {
      return await page(k).allCards();
    } finally {
      if (s0 != k) ST.bvrGo(s0);
    }
  };
  KBX.src.faor = allOn('faor');
  KBX.src.oca = allOn('oca');
  ST.msPage = createMissilesPage({
    fillBvr: rows => bvrCells(rows).forEach(([k, v]) => setField(k, v)),
    bvrSame: rows => bvrCells(rows).every(([k, v]) => (F[k] || '') === v),
    esc,
    points: () => dtcPoints(lines),
    ll: (n, e) => mapV.toLL(e / 3280.84, n / 3280.84),
    ...lend(),
    root: tlRoot,
    missiles: misLoad,
    only: 'bvr',
    key: 'msmissiles1b',
    prefs: { load: () => loadPrefs('bvrprefs.json'), save: o => savePrefs('bvrprefs.json', o) }, // kept from one session to the next
    cyclePlan: () => mapV.cyclePlan(),
    planMode: () => mapV.planMode(),
    toggleEdit: () => mapV.toggleEdit(),
    isEdit: () => mapV.isEdit(),
  });
}
