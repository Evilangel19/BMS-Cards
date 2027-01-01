// Map page: Leaflet map of the theater with switchable base maps and layers. Leaflet is loaded the first time the page opens.
import { northMark } from './northmark.js';
import { wezOf, wezText, wezSams } from './wez.js';
import { radarUnits, neededCells, coverage, CELL_KM } from './radarcov.js';
import basemap from '../data/basemap.js';
import { koreaCoasts, KOREA_COAST } from './coastsit.js';
import { colorPicker } from './colorpick.js';
import { lowPart, noeSamples, noeWalls, SEARCH_NM, LOW_FT } from './noe.js';
import D0 from '../data/index.js';
const PPT = new Proxy([], { get: (_, k) => D0.ppt[k], has: (_, k) => k in D0.ppt }); // the threat list is read from the BMS installation (Ppt.ini) when the program starts
import { objState, featState } from '../parsers/cam.js';
import { operational } from './objstatus.js';
import { offsetRow } from './popup.js';
import { stacksOf, stackPlaces, stackFits, STACK_MIN, STACK_ALL } from './mapstack.js';
import { OFF_KEYS, OFF_COLORS } from './mapoffs.js';
import { WAIT as BUSY_WAIT, busyEnd, busyRun, busySet, busyStart } from './busy.js';
import {
  STPT_RANGE,
  GROUPS,
  FT_KM,
  FT_NM,
  LINE_LEN,
  lineOf,
  dtcLines,
  freeSlot,
  removePoint,
  parseLL,
  lineSpec,
  lineNo,
  lineName,
  sitShift,
  SIT_DASH,
  SIT_DASH_PX,
  SIT_QUICK,
  SIT_LEN,
} from './mapdtc.js';
import {
  toLL,
  fromLL,
  fmtLL,
  mapAirbases,
  airbaseOwner,
  airbaseSide,
  flightRoute,
  mapUnits,
  flightNow,
  flightTrail,
  isActivity,
  legs,
  bullseye,
  allyOf,
  hostileOf,
  frontLine,
  samEdge,
  spottedBy,
  identifiedBy,
  crossesRoute,
  theaterBounds,
} from './mapdata.js';
import { warpImageAsync } from './mapwarp.js';
import { ownLabel } from './maptags.js';
import { createSkyLayer } from './skylayer.js';
import { edgeOf, paperInk } from './mapink.js';
import { unitSymbol, placeIcon, glyphOf, BRIGADE } from './mapsymbols.js';
import { legendSections, legendHtml, GLYPH_WORD, SIDE_WORD } from './maplegend.js';
import { msaSymbol } from './msamap.js';
import { teamName } from './ato.js';
import { flagSvg } from './flags.js';
import { defaultStart, diffLines, kindRange, rangeText, slotName, startOptions } from './l16plan.js';
import { jtacPick } from '../rules/support.js';
import { actName, hms, els0, nearAb, opWin } from './flight.js';
import {
  AB_COL,
  AB_DARK,
  AB_GAME,
  BASES,
  BMS_MAP_URL,
  COAST,
  MAP_LAYERS,
  MAP_OPTS,
  NAME_MAX,
  NM,
  OBJ_LAYERS,
  PLACE_LAYERS,
  PAL,
  SHOTS,
  SUPPORT,
  WT_SEP,
  baseOk,
  coastRegion,
  clock,
  idb,
  loadLeaflet,
  store,
  tgtName,
} from './mapconst.js';
import { magAt } from './magvar.js';
import { patrolBoat } from './tasmo.js';
export function createMap(host, deps) {
  let map = null,
    G = {},
    st = null,
    TL = null,
    OV = null,
    OVC = {},
    baseTok = 0,
    CREG = '',
    mkCoastLayers = async () => {},
    curC = null,
    curView = null,
    imgName = '',
    shotK = 'dc',
    UL = [],
    LBL = [],
    DT = [],
    LNP = [],
    addM = null,
    PR = null,
    PRM = null, // the line of the selected flight has a canvas of its own, above the one of the package mates
    CR = null,
    pal = PAL.dark,
    LUM = {},
    shotOn = false,
    SAMR = [],
    SAVED = null,
    dtcMst = () => {},
    SX = false;
  const OBJ_ALL = OBJ_LAYERS.concat(PLACE_LAYERS); // objectives and places: all drawn by objDraw
  // choices (filters, level, open menus, view) are kept in the browser storage and, in the desktop app, in a file next to the program
  let PREF = store.get();
  // the look the pilot gave the map of a mission: labels moved along their route (lbl: key -> {i, f}) and the colours of the flights of the package
  // (col: flight id -> RRGGBB); kept with the preferences and with the mission (style / setStyle)
  const mstyOk = o => ({
    lbl: o && o.lbl && typeof o.lbl == 'object' ? o.lbl : {},
    col: o && o.col && typeof o.col == 'object' ? o.col : {},
  });
  let MSTY = mstyOk(PREF.msty);
  const migrate = o => {
    const r = Object.assign({}, o);
    OBJ_ALL.forEach(([t]) => {
      if (r['oa' + t] || r['oe' + t] || r['ox' + t]) r['o' + t] = true;
      delete r['oa' + t];
      delete r['oe' + t];
      delete r['ox' + t];
    });
    return r;
  }; /* the allied / enemy / neutral switches of a type (beta 5-6) became one */
  const mkSt = () => ({
    base: BASES[PREF.base] ? PREF.base : 'coast',
    cl: !!PREF.coastLight || PREF.base == 'coastl',
    on: Object.assign(
      Object.fromEntries(MAP_LAYERS.map(l => [l[0], l[2]]).concat(MAP_OPTS.map(o => [o[0], false]))),
      migrate(PREF.on || {})
    ),
    closed: Array.isArray(PREF.closed) ? PREF.closed : ['Objects'],
    dtcOpen: !!PREF.dtcOpen,
    dtcFilOpen: PREF.dtcFilOpen !== false,
    dtcFilMem: PREF.dtcFilMem || null,
    baseOpen: !!PREF.baseOpen,
    filOpen: !!PREF.filOpen,
  });
  st = mkSt();
  let DRY = false; // an AUTO run for its preview (autoPreview): the DTC is a copy, the helpers do nothing
  const persist = () => {
    if (DRY) return;
    store.set(PREF);
    if (deps.savePrefs) deps.savePrefs(PREF);
  };
  // the satellite layer: the built-in one (Sentinel-2 by EOX) or, when it is switched on in the Settings, the user's own tile provider
  const satDef = () => {
    const c = deps.satCfg && deps.satCfg();
    if (c && c.satOn && /\{z\}/.test(c.satUrl || '') && /\{x\}/.test(c.satUrl) && /\{y\}/.test(c.satUrl))
      return {
        label: 'Satellite (your provider, online)',
        url: c.satUrl.replace(/\{key\}/g, encodeURIComponent(c.satKey || '')),
        attr: deps.esc(c.satAttr || ''),
        maxNative: Math.max(5, Math.min(22, +c.satMaxZoom || 18)),
      };
    return BASES.sat;
  };
  const baseDef = k => (k == 'sat' ? satDef() : BASES[k]);
  // the filters a A-G page chose with its Map filters button (PLANMODE, below) are not the Map page's: what is kept is the Map page's (PLANSAVE)
  let PLANSAVE = null,
    PLANMODE = 0,
    LENTMODE = 0;
  const save = () => {
    Object.assign(PREF, {
      base: st.base,
      coastLight: st.cl,
      on: OWNON ? ownOn() : PLANMODE && PLANSAVE ? { ...st.on, ...PLANSAVE } : st.on,
      closed: st.closed,
      dtcOpen: st.dtcOpen,
      dtcFilOpen: st.dtcFilOpen,
      dtcFilMem: st.dtcFilMem,
      baseOpen: st.baseOpen,
      filOpen: st.filOpen,
    });
    persist();
    // the Briefing room sends the filters of its briefer
    if (!OWNON)
      try {
        window.dispatchEvent(new Event('bms:mapfilters'));
      } catch (e) {}
  };
  // THE FILTERS OF THE BRIEFER (Briefing room, 1.4.0-beta.63): while the room is on screen and the briefer has "Everyone follows my view" on,
  // a pilot sees the filters of the briefer (layers, their "only" switches, Display, objects, Ring fill, band opacity, radar altitude); his own
  // come back after (OWNON, kept on disk meanwhile). Not the DTC filters (each pilot has his own DTC) nor the opacity of the base map
  let OWNON = null;
  const ROOM_NO = ['bgop'],
    dtcKeys = () => MAP_LAYERS.filter(l => l[3] == 'DTC steerpoints').map(l => l[0]),
    roomKey = k => !dtcKeys().includes(k) && !ROOM_NO.includes(k),
    // one's own filters with the DTC filters as they are now
    ownOn = () => {
      const o = { ...OWNON };
      dtcKeys().forEach(k => (o[k] = st.on[k]));
      return o;
    };
  // the map (and its frame) may be borrowed by another page, the LEVELS menu by the Target tab (LEVW, declared below)
  const $ = id =>
    host.querySelector('#' + id) || (away && away.querySelector('#' + id)) || (LEVW && LEVW.querySelector('#' + id));

  let home = null,
    away = null,
    MO = null;
  /* the A-G page borrows the map and puts it in another element: the classes (palette, zoom, names) and the colour variables that the styles read on the map page are copied there */
  let LEVWAS = false, // the LEVELS menu was open when another page borrowed it
    LEVW = null; // the LEVELS menu while it is lent
  function levelsBack() {
    const w = LEVW;
    LEVW = null;
    if (w && w.parentNode !== host) {
      host.append(w);
      const m = w.querySelector('#mpbase');
      if (LEVWAS && m && m.style.display == 'none') w.querySelector('#mpbaseb').click();
    }
    LEVWAS = false;
  }
  const MIRROR = ['game', 'lt', 'sat', 'cl', 'names', 'nofd', 'zlo', 'zmid', 'wxlo', 'shoting'];
  function mirror() {
    if (!away) return;
    away.classList.add('mpx');
    MIRROR.forEach(k => away.classList.toggle(k, host.classList.contains(k)));
    for (const n of host.style) if (n.startsWith('--')) away.style.setProperty(n, host.style.getPropertyValue(n));
  }
  // the DTC points can be dragged on the Map page; on the A-G pages only after "Edit points"
  let EDIT = true,
    WEDIT = false; // WEDIT: the choice of the user for the A-G pages ("Edit points"), kept while the pages are redrawn
  const ro = w => {
    if (!EDIT)
      w.querySelectorAll('input,select,button:not([data-look])').forEach(x => {
        x.disabled = true;
      });
    return w;
  }; // with the editing off the popups only show (data-look: a button that changes nothing)
  function setEdit(b) {
    EDIT = !!b;
    if (map) map.closePopup();
    if (!EDIT) addStop && addStop();
    if (!EDIT && OFFP) offCancel(); // a point being placed is dropped when the editing goes off
    if (G.off)
      G.off.eachLayer(l => {
        try {
          if (l.dragging) EDIT ? l.dragging.enable() : l.dragging.disable(); // the offset points move only while the editing is on
        } catch (x) {
          /* none */
        }
      });
    DT.forEach(e => {
      try {
        if (EDIT) e.mk.dragging.enable();
        else e.mk.dragging.disable();
      } catch (x) {
        /* none */
      }
    });
    return EDIT;
  }
  // the zoom of the map locked (the Target tab: the width is chosen there), except while the frame of a picture is open
  let ZL = false;
  function zoomApply() {
    if (!map) return;
    const off = ZL && !shotOn;
    ['scrollWheelZoom', 'doubleClickZoom', 'touchZoom', 'boxZoom'].forEach(
      h => map[h] && map[h][off ? 'disable' : 'enable']()
    );
    map.getContainer().classList.toggle('mpzl', off);
  }
  function zoomLock(on) {
    ZL = !!on;
    zoomApply();
  }
  // the page that borrowed the map as it was before: its classes and variables taken off, no frame, the zoom free
  function unlend() {
    if (shotOn) shotStop(); // a frame opened on the page that borrowed the map goes with it
    if (ZL) zoomLock(false);
    if (MO) {
      MO.disconnect();
      MO = null;
    }
    away.classList.remove('mpx', ...MIRROR);
    for (const n of [...away.style]) if (n.startsWith('--')) away.style.removeProperty(n);
    away = null;
  }
  // the map back in the Map page. el: the box of the page that gives it back; when another page has the map by now, nothing (that page keeps it)
  function detach(el) {
    if (!away || !map || (el && el !== away)) return;
    unlend();
    setEdit(true);
    const c = map.getContainer();
    ['tilePane', 'coastP'].forEach(k => {
      const p = map.getPane(k);
      if (p) p.style.opacity = '';
    });
    home.insertBefore(c, home.firstChild);
    legLend(false);
    planHome();
    bgOp();
    map.invalidateSize();
  }
  // The loading bar of the map (1.5.0-beta.32; user: it came at every movement of the BMS map). It comes when the new part is not there in the time of the other
  // bars (BUSY_WAIT), and there are two ways to know it. The tiles of the BMS folder picture say when they start and when they are all there (tileBar). A map drawn in
  // one go (a picture, the big offline coastlines) freezes the window, and in a freeze no timer runs: the bar has to be there before, so it is shown at the first sign
  // of a movement, but only when the movement before froze the window for that time.
  let HEAVY = false, // the last movement froze the window
    HFIX = false, // the tests hold it
    HB = 0,
    HT = 0,
    HJ = 0,
    HLAST = 0,
    FROZE = 0; // ms, the longest freeze since the last movement started
  const tileBar = lay => {
    let id = 0;
    const off = () => {
      if (id) busyEnd(id);
      id = 0;
    };
    lay.on('loading', () => (id = id || busyStart('Drawing the map…')));
    lay.on('load remove', off);
  };
  function heavyMap() {
    const off = () => {
      HT = 0;
      if (HB) busyEnd(HB);
      HB = 0;
    };
    const on = ms => {
      HLAST = Date.now();
      if (!HEAVY && !HFIX) return;
      if (!HB) HB = busyStart('Drawing the map…', true);
      clearTimeout(HT);
      HT = setTimeout(off, ms); // a timer runs only when the window is free again: the bar stays as long as the freeze lasts
    };
    const c = map.getContainer();
    c.addEventListener('wheel', () => on(700), { passive: true });
    c.addEventListener('pointerdown', () => on(1500), { passive: true });
    map.on('movestart zoomstart', () => on(1500));
    map.on('moveend zoomend', () => {
      on(250);
      // the movement is over: what it cost decides for the next one (after the report of the freeze, which comes when the window is free)
      clearTimeout(HJ);
      HJ = setTimeout(() => {
        HEAVY = FROZE >= BUSY_WAIT;
        FROZE = 0;
      }, 500);
    });
    try {
      new PerformanceObserver(l => {
        if (Date.now() - HLAST < 2500) FROZE = Math.max(FROZE, ...l.getEntries().map(e => e.duration));
      }).observe({ entryTypes: ['longtask'] });
    } catch (e) {
      /* none */
    }
  }
  // the map is made once, also when two pages ask for it at the same time
  let MAKING = null;
  const init = () =>
    MAKING ||
    (map
      ? Promise.resolve()
      : (MAKING = make().finally(() => {
          MAKING = null;
        })));
  async function make() {
    const L = await loadLeaflet();
    if (deps.loadPrefs) {
      try {
        const fp = await deps.loadPrefs();
        if (fp && typeof fp == 'object') {
          PREF = Object.assign(PREF, fp);
          st = mkSt();
        }
      } catch (e) {
        /* no file */
      }
    }
    mergeTanks();
    host.innerHTML =
      '<div id="mpmap"></div><div id="mpfilw"><button class="btn" id="mpfilb">FILTERS <i>▾</i></button><div id="mpbar" class="mpp" style="display:none"></div></div><div id="mpnote" class="mpp" style="display:none"></div><div id="mpll" class="mpp"><span id="mpllc"></span><span id="mptm"></span></div><div id="mptm" class="mpp"></div><div id="mptoast" class="mpp" style="display:none"></div><div id="mpbasew"><button class="btn" id="mpbaseb">LEVELS <i>▾</i></button><div id="mpbase" class="mpp" style="display:none"></div></div><div id="mpdtcw"><div id="mpdtc" style="display:none"></div><div id="mpdrow"><button class="btn" id="mpdtcb">DTC <i>▴</i></button><div id="mpdfun"></div></div></div><div id="mpshots"><button class="btn" id="mplegb" title="Show the meaning of the symbols on the map">LEGEND <i>▴</i></button><div id="mpssw"><div id="mpssm" style="display:none"><button class="btn" id="mpshot" title="Take a picture of the map for the empty space of the datacard (page 2)">For datacard</button><button class="btn" id="mpshotkb" title="Take a picture of the map as a new kneeboard card (1 : 2)">For kneeboard</button><button class="btn" id="mpcopy" title="Copy the map as it is shown (with everything on it) to the clipboard, to paste it elsewhere">Copy to clipboard</button></div><button class="btn" id="mpssb" title="Take a picture of the map">SCREENSHOT <i>▴</i></button></div></div><input type="file" id="mpfile" accept="image/*" style="display:none">';
    map = L.map('mpmap', {
      preferCanvas: true,
      zoomControl: true,
      attributionControl: true,
      minZoom: 5,
      maxZoom: 18,
      zoomSnap: 0.25,
      zoomDelta: 0.5, // the + and - buttons by half a level (a scale of 10, 15, 20, 30 km...)
    });
    // hover tooltips: close any that is left on when the pointer is no longer over a unit (a redraw under the cursor can leave one orphaned)
    const TIPS = new Set();
    map.on('tooltipopen', e => TIPS.add(e.tooltip));
    map.on('tooltipclose', e => TIPS.delete(e.tooltip));
    const tipSweep = () =>
      TIPS.forEach(t => {
        if (!t.options.permanent && !t.options.plk) map.closeTooltip(t); // plk: the tooltip of the political places, which follows the mouse on its own (plHooks)
      });
    map.getContainer().addEventListener('mousemove', e => {
      if (
        TIPS.size &&
        !(e.target.closest && e.target.closest('.leaflet-marker-icon,.leaflet-interactive,.leaflet-tooltip'))
      )
        tipSweep();
    });
    map.getContainer().addEventListener('mouseleave', tipSweep);
    const wxz = () => host.classList.toggle('wxlo', map.getZoom() < 8);
    map.on('zoomend', wxz);
    wxz(); // the numbers of the wind arrows only show when zoomed in
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank">Leaflet</a>');
    L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(map);
    // an overlay that shows a canvas (Leaflet's own image overlay only takes pictures)
    L.CanvasOverlay = L.ImageOverlay.extend({
      _initImage() {
        const c = this._url;
        this._image = c;
        c.classList.add('leaflet-image-layer');
        if (this._zoomAnimated) c.classList.add('leaflet-zoom-animated');
        this._updateOpacity();
      },
    });
    // drawing order (bottom to top): picture / tiles (200), offline coastlines (250), units and rings (400), flight plans (450), markers (600).
    // Each level has its own pane, so nothing can be drawn over the flight plan whatever the order the layers were added in.
    map.createPane('wxP').style.zIndex = 320;
    map.createPane('wxA').style.zIndex = 330;
    ['wxP', 'wxA'].forEach(k => {
      map.getPane(k).style.pointerEvents = 'none';
    });
    map.createPane('coastP').style.zIndex = 250;
    map.createPane('planP').style.zIndex = 450;
    map.createPane('atkP').style.zIndex = 460; // the attack of the A-G page (pop-up line ...): above the flight plan
    CR = L.canvas({ pane: 'coastP' });
    PR = L.canvas({ pane: 'planP' });
    map.createPane('planM').style.zIndex = 452;
    PRM = L.canvas({ pane: 'planM' });
    // offline bases (dark and light): land, borders, rivers and lakes over the sea-coloured container
    const mkCoast = (c, basemap) => {
      const sch = L.layerGroup(),
        ll = rs => rs.map(r => r.map(p => [p[1], p[0]]));
      L.polygon(ll(basemap.land), {
        renderer: CR,
        stroke: true,
        color: c.coast,
        weight: 1,
        fillColor: c.land,
        fillOpacity: 1,
        interactive: false,
      }).addTo(sch);
      L.polygon(ll(basemap.lakes || []), {
        renderer: CR,
        stroke: true,
        color: c.river,
        weight: 0.8,
        fillColor: c.sea,
        fillOpacity: 1,
        interactive: false,
      }).addTo(sch);
      L.polyline(ll(basemap.rivers || []), {
        renderer: CR,
        color: c.river,
        weight: 1,
        opacity: 0.9,
        interactive: false,
      }).addTo(sch);
      L.polyline(ll(basemap.borders), {
        renderer: CR,
        color: c.border,
        weight: 1,
        dashArray: '4 4',
        interactive: false,
      }).addTo(sch);
      return sch;
    };
    mkCoastLayers = async () => {
      const reg = coastRegion() || 'asia';
      if (reg == CREG) return;
      const data =
        reg == 'med'
          ? (await busyRun('Loading the coastlines…', () => import('../data/basemap-med.js'))).default
          : basemap;
      if (G.coastD) map.removeLayer(G.coastD);
      if (G.coastL) map.removeLayer(G.coastL);
      G.coastD = mkCoast(COAST.dark, data);
      G.coastL = mkCoast(COAST.light, data);
      G.coast = st.cl ? G.coastL : G.coastD;
      CREG = reg;
    };
    G.coastD = mkCoast(COAST.dark, basemap);
    G.coastL = mkCoast(COAST.light, basemap);
    G.coast = G.coastD;
    CREG = 'asia';
    MAP_LAYERS.forEach(([k]) => (G[k] = L.layerGroup()));
    G.off = L.layerGroup().addTo(map); // offsets placed on a route steerpoint
    G.msaS = L.layerGroup(); // MSA symbols (airbase of the flight, the one under the mouse)
    G.su = L.layerGroup().addTo(map); // SAM units: shown with their unit layer or with their range layer
    // the legend: a panel inside the map container, so it goes with the map to the Briefing room; out of the pictures (ignoreElements of the shots)
    const lg = document.createElement('div');
    lg.id = 'mpleg';
    lg.style.display = 'none';
    map.getContainer().appendChild(lg);
    L.DomEvent.disableClickPropagation(lg);
    L.DomEvent.disableScrollPropagation(lg);
    let lgT = 0;
    // a control opened, closed or grown (Filters, DTC, a side panel): the legend makes room
    const lgP = () => legOn() && requestAnimationFrame(legPlace);
    window.addEventListener('resize', lgP);
    document.addEventListener('click', () => (lgP(), setTimeout(lgP, 320)), true);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(lgP);
      ['mpbar', 'mpdtc', 'mpdfun', 'mpdrow', 'mpdfrows'].forEach(i => $(i) && ro.observe($(i)));
    }
    map.on('moveend zoomend layeradd layerremove', () => {
      if (!legOn()) return;
      clearTimeout(lgT);
      lgT = setTimeout(legendDraw, 150);
    });
    heavyMap();
    map.fitBounds(PREF.view ? PREF.view.b : theaterBounds());
    map.on('moveend', () => {
      placeLabels();
      const b = map.getBounds();
      PREF.view = {
        b: [
          [b.getSouth(), b.getWest()],
          [b.getNorth(), b.getEast()],
        ],
      };
      persist();
    });
    const zc = () => {
      const z = map.getZoom();
      host.classList.toggle('zlo', z < 8);
      host.classList.toggle('zmid', z >= 8 && z < 9.5);
    };
    map.on('zoomend', zc);
    map.on('zoomend', () => stacks(true));
    map.on('layeradd layerremove', e => {
      if (e.layer._unit) stackSoon(); // a layer of units goes on or off: many at a time
    });
    map.on('zoomend', msaSyms);
    map.on('zoomend', () => st.on.hm && !away && harmDraw()); // the texts of the HARM drawing placed again for the scale
    map.on(
      'zoomend',
      () => (st.on.fa || st.on.oc || st.on.ar || st.on.ts || st.on.sk || st.on.ib || st.on.cs) && !away && faorDraw()
    );
    zc();
    // on the map container (not the page): the labels answer a click also on a map lent to another page (the Briefing room selects a flight with it)
    map.getContainer().addEventListener(
      'click',
      e => {
        const d = e.target.closest && e.target.closest('.flb div[data-lb]');
        if (d && Date.now() - LDRAG < 350) {
          e.stopPropagation(); // the end of a drag of the label
          e.preventDefault();
          return;
        }
        if (d && LBP[d.dataset.lb]) {
          e.stopPropagation();
          e.preventDefault();
          LBP[d.dataset.lb](e);
        }
      },
      true
    );
    map.on('click', e => {
      if (shotOn) return;
      if (OFFP) {
        offPlace(e.latlng);
        return;
      }
      foldAll();
      if (addM) addPlace(e.latlng);
    });
    document.addEventListener('keydown', e => {
      if (e.key == 'Escape' && OFFP) offCancel();
    });
    map.on('mousemove', e => {
      $('mpllc').textContent = fmtLL(e.latlng.lat, e.latlng.lng);
    });
    try {
      const b = await idb.get('mapimg');
      if (b) imgName = b.name || 'picture';
    } catch (e) {
      /* no database */
    }
    panel();
    setBase();
  }
  // a message over the map; with pct (0..1, or -1: unknown duration) it is a work that is going on: the loading bar of the program shows it (core/busy.js)
  let NB = 0;
  function note(msg, pct) {
    const load = !!msg && pct !== undefined,
      n = $('mpnote');
    if (load) {
      NB = NB || busyStart(msg);
      busySet(NB, pct < 0 ? -1 : Math.round(pct * 100), msg);
    } else if (NB) {
      busyEnd(NB);
      NB = 0;
    }
    if (!n) return;
    n.textContent = load ? '' : msg || '';
    n.style.display = msg && !load ? '' : 'none';
  }

  // The panel works like the ATO list: every section folds and unfolds with a short animation (the choice is remembered)
  const SAMTXT = {
    se: ['Enemy SAM range', 'Enemy SAM range · route only'],
    sx: 'Only crossing the flight plan',
    wz: 'WEZ exposure time',
    ff: ['Friendly flights', 'Friendly flights · support only'],
    fs: 'Only support',
    uf: ['Friendly units', 'Friendly units · JTAC only'],
    sj: 'Only the JTAC of the flight',
  };
  const DSPTXT = {
    rc: 'Enemy radar coverage',
    msa: 'MSA and ERAA',
    da: 'Pop-up/HADB/TOSS',
    hm: 'SEAD/DEAD',
    fa: 'DCA',
    oc: 'OCA',
    ts: 'TASMO',
    sk: 'Strike',
    ib: 'Interdiction',
    cs: 'CAS',
    ar: 'Tanker and rendezvous',
  };
  // the details of the filters, in the tooltips (the rows stay on one line)
  const TIP = {
    nav: 'VOR and TACAN stations',
    fp: 'The line and the steerpoints of the selected flight',
    fd: 'The label of the selected flight and the distances between its steerpoints',
    ue: 'The units that your side knows. A question mark is a unit that is spotted, but not identified',
    se: 'The rings of the enemy SAMs that your side knows',
    sx: 'Only the enemy SAMs whose ring crosses the flight plan of the selected flight',
    wz: 'WEZ exposure time of the selected flight: when and how long the route is inside each enemy SAM ring, and the total along the route (also on the flight label)',
    sf: 'The rings of the friendly SAMs',
    sj: 'Only the JTAC unit of the selected CAS flight',
    fs: 'Only support flights: tankers, AWACS, JSTARS...',
    fe: 'The enemy flights that your side has spotted. BANDIT: the type is not identified',
    rc: 'Approximate coverage of the enemy radars at the chosen altitude',
    da: 'The attack worked out on the A-G page: the lines of each phase and the marks (pop-up, HADB, toss, level)',
    hm: 'The drawing of A-G > HARM for the flight: its SEAD plan, its DEAD tactic, or else the Single shot',
    fa: 'The FAOR of the selected CAP flight (A-A > DCA): the FEZ, COMMIT, STOP and the HARDWALL',
    oc: 'The SWEEP or ESCORT of the selected flight (A-A > OCA): the package, your track, the sweep area, COMMIT, STOP and the target area',
    ts: 'The ship attacked by the selected flight (A-G > TASMO): its SAM rings, its area, the radar horizon, the launch and the descent',
    sk: 'The runway attack of the selected flight (A-G > Strike): the run-in, the release, the impacts and the egress of each member',
    ib: 'The kill box of the selected AI, BAI or SCAR flight (A-G > Interdiction): the box, the intel, the search pattern',
    cs: 'The keyhole of the selected CAS flight (A-G > CAS): the Echo point, the hold and the IP, the final attack heading, the egress',
    ar: 'The tanker of the selected flight (Performance > AAR): its racetrack, the anchor, the ARIP, the join and your path to it',
    msa: 'Minimum safe altitude: 5 NM each side of the route and around the airbases (MSA), 22 NM (ERAA)',
  };
  // the two "only ..." switches sit under their layer; when on, the layer's row is amber and says so
  function samRows() {
    const bar = $('mpbar');
    if (!bar) return;
    const se = bar.querySelector('[data-row=se]'),
      sx = bar.querySelector('[data-row=sx]'),
      ff = bar.querySelector('[data-row=ff]'),
      fs = bar.querySelector('[data-row=fs]');
    if (se && sx) {
      ltxt(se.querySelector('.lt'), SAMTXT.se[st.on.sx ? 1 : 0]);
      se.classList.toggle('fl', !!st.on.sx);
      ltxt(sx.querySelector('.lt'), SAMTXT.sx + (st.on.sx && !shownSel() ? ' (select a flight)' : ''));
    }
    const uf = bar.querySelector('[data-row=uf]'),
      sj = bar.querySelector('[data-row=sj]');
    if (uf && sj) {
      ltxt(uf.querySelector('.lt'), SAMTXT.uf[st.on.sj ? 1 : 0]);
      uf.classList.toggle('fl', !!st.on.sj);
      ltxt(
        sj.querySelector('.lt'),
        SAMTXT.sj +
          (st.on.sj && !jtacOf() ? (shownSel() ? ' (no JTAC for this flight)' : ' (select a CAS flight)') : '')
      );
    }
    if (ff && fs) {
      ltxt(ff.querySelector('.lt'), SAMTXT.ff[st.on.fs ? 1 : 0]);
      ff.classList.toggle('fl', !!st.on.fs);
      ltxt(fs.querySelector('.lt'), SAMTXT.fs);
    }
  }
  function toggleSec(h) {
    const body = h.nextElementSibling,
      name = h.dataset.sec,
      open = body.style.display == 'none',
      fast = deps.anim && !deps.anim();
    h.querySelector('i').textContent = open ? '▾' : '▸';
    st.closed = st.closed.filter(x => x != name);
    if (!open) st.closed.push(name);
    save();
    if (open) {
      body.style.display = '';
      if (!fast)
        body.animate(
          [
            { height: '0px', opacity: 0 },
            { height: body.scrollHeight + 'px', opacity: 1 },
          ],
          { duration: 150, easing: 'ease-out' }
        );
    } else if (fast) body.style.display = 'none';
    else {
      const an = body.animate(
        [
          { height: body.offsetHeight + 'px', opacity: 1 },
          { height: '0px', opacity: 0 },
        ],
        { duration: 150, easing: 'ease-out' }
      );
      an.onfinish = () => {
        body.style.display = 'none';
      };
    }
  }
  const MACRO = [
    'Navigation',
    'Selected flight',
    'Ground and naval units',
    'SAM range',
    'In flight',
    'Display',
    'Objects',
  ]; // sections with a switch for all their layers
  const secKeys = n => MAP_LAYERS.filter(l => l[3] == n).map(l => l[0]); // the "only ..." switches are not part of a section's master switch
  // the box of a section switches its layers. Objects: the objectives only; the political places (cities, towns, villages) only with their own
  // political button of the Objects panel (user request, 1.4.0-beta.78; before, the box switched them as well)
  const mstKeys = n => secKeys(n);
  // the all / none button of the Objects panel says what its next click does; the political button is lit while its three layers are on
  function objBtns() {
    const t = $('mpobj') && $('mpobj').querySelector('a[data-a=tog]'),
      p = $('mpobj') && $('mpobj').querySelector('a[data-a=pol]');
    if (t) t.textContent = secKeys('Objects').every(x => st.on[x]) ? 'none' : 'all';
    if (p)
      p.classList.toggle(
        'on',
        PLACE_LAYERS.every(([t]) => st.on['o' + t])
      );
  }
  // the switch of a section: on when all its layers are on, "mixed" when some are
  function masters() {
    host.querySelectorAll('#mpbar input.mst').forEach(i => {
      const k = mstKeys(i.dataset.sec),
        n = k.filter(x => st.on[x]).length;
      i.checked = n == k.length;
      i.indeterminate = n > 0 && n < k.length;
    });
    objBtns();
    host.querySelectorAll('#mpbar .mpo').forEach(r => {
      const n = mstKeys(r.dataset.sec).filter(x => st.on[x]).length;
      r.querySelector('.mpcn').textContent = n ? n + ' on' : '';
    });
    clrLabel();
  }
  function setLayers(keys, on) {
    if (DRY) return; // an AUTO previewed: nothing is drawn, said or kept
    keys.forEach(k => {
      st.on[k] = on;
      const c = host.querySelector(`input[data-k=${k}]`);
      if (c) c.checked = on;
    });
    save();
    masters();
    sync();
  }
  // "friendly" is written in blue and "enemy" in red in the filter names
  const fe = t =>
      t.replace(/\b(friendly)\b/gi, '<b class="cfr">$1</b>').replace(/\b(enemy)\b/gi, '<b class="cen">$1</b>'),
    ltxt = (el, t) => {
      el.innerHTML = fe(t);
    };
  const bgOp = () => {
    if (!map) return;
    const o = (st.on.bgop == null ? 100 : st.on.bgop) / 100;
    ['tilePane', 'coastP'].forEach(k => {
      const p = map.getPane(k);
      if (p) p.style.opacity = o < 1 ? o : '';
    });
  };
  const BDE = { ue: 'be', uf: 'bf' }; // the switch Brigades of a row of units
  const layerRow = l =>
    `<label class="mpr${l[3] ? ' sub' : ''}" data-row="${l[0]}"${TIP[l[0]] ? ` title="${TIP[l[0]]}"` : ''}><input type="checkbox" data-k="${l[0]}"${st.on[l[0]] ? ' checked' : ''}> <span class="lt">${fe(l[1])}</span>${BDE[l[0]] ? `<button type="button" class="mpill" data-b="${BDE[l[0]]}" aria-pressed="${!!st.on[BDE[l[0]]]}" title="Show the brigades in place of the battalions. The SAM sites stay.">Brigades</button>` : ''}</label>`;
  // THE LEGEND (1.4.0-beta.59): the symbols of the layers that are on, in the part of the map on the screen, as the map draws them (a copy of the icon
  // of a marker, its numbers and names taken out). Sorted and written by core/maplegend.js. ssSet / legSet: the SCREENSHOT and LEGEND buttons
  let ssSet = () => {},
    legSet = () => {};
  const NAV_WORD = { vor: 'VOR', vordme: 'VOR/DME', dme: 'DME', vortac: 'VORTAC', tacan: 'TACAN', ndb: 'NDB' };
  function legendItems() {
    if (!map) return [];
    const b = map.getBounds(),
      on = k => G[k] && map.hasLayer(G[k]),
      out = [],
      add = (sec, label, icon) => out.push({ sec, label, icon }),
      opt = l => l.options && l.options.icon && l.options.icon.options,
      inView = l => l.getLatLng && b.contains(l.getLatLng()),
      clean = h =>
        String(h || '')
          .replace(/<i class="(nm|dtn)"[^>]*>[\s\S]*?<\/i>/g, '')
          .replace(/<b[^>]*>[\s\S]*?<\/b>/g, '')
          .replace(/<span class="trl"[\s\S]*?<\/span>/g, '')
          .replace(/<span>[A-Z ]+<\/span>$/, ''),
      icon = l => {
        const o = opt(l);
        return o ? `<span class="${o.className} lgk">${clean(o.html)}</span>` : '';
      },
      line = (c, w, dash) =>
        `<svg width="34" height="12" class="lgln"><path d="M2 6H32" stroke="${pal.halo}" stroke-width="${w + 3}"/><path d="M2 6H32" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/></svg>`,
      ring = (c, dash) =>
        `<svg width="22" height="22"><circle cx="11" cy="11" r="9" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ''}/></svg>`,
      sw = c =>
        `<svg width="22" height="14"><rect x="1" y="2" width="20" height="10" fill="${c}" fill-opacity=".35"/></svg>`,
      any = k => {
        let n = false;
        G[k].eachLayer(l => {
          if (n) return;
          const bb = l.getBounds ? l.getBounds() : l.getLatLng ? null : null;
          if (bb ? b.intersects(bb) : inView(l)) n = true;
        });
        return n;
      };
    // the selected flight and its package
    if (on('fp') && any('fp')) {
      add('Selected flight', 'Flight plan', line(pal.plan, 2.5));
      G.fp.eachLayer(l => {
        const o = opt(l);
        if (!o || o.className != 'wps' || !inView(l)) return;
        add(
          'Selected flight',
          /<rect/.test(o.html) ? 'Refuel' : /<path/.test(o.html) ? 'Activity' : 'Steerpoint',
          icon(l)
        );
      });
    }
    if (on('pk') && any('pk')) {
      add('Selected flight', 'Package flight', line(pal.mate, 1.8));
      add('Selected flight', 'Package flight, after landing', line(pal.mate, 1.8, '7 6'));
    }
    // airbases (by their colour), navaids (by their shape), the bullseye
    if (on('ab')) {
      const T = pal === PAL.game ? { ...AB_COL, ...AB_GAME, unknown: '#000000' } : pal === PAL.dark ? AB_DARK : AB_COL,
        W = {
          own: 'Airbase, friendly',
          ally: 'Airbase, friendly',
          enemy: 'Airbase, enemy',
          neutral: 'Airbase, neutral',
          unknown: 'Airbase',
        };
      G.ab.eachLayer(l => {
        const o = opt(l);
        if (!o || !inView(l)) return;
        const c = (/--c:([^;"]+)/.exec(o.html) || [])[1],
          k = Object.keys(W).find(z => T[z] && c && T[z].toLowerCase() == c.toLowerCase());
        add('Navigation', W[k] || 'Airbase', icon(l));
      });
    }
    if (on('nav'))
      G.nav.eachLayer(l => {
        const o = opt(l);
        if (!o || !inView(l)) return;
        const sub = Object.keys(NAV_WORD).find(z => String(o.html).startsWith(placeIcon('nav', z, null).html));
        add('Navigation', NAV_WORD[sub] || 'Navaid', icon(l));
      });
    if (on('bull'))
      G.bull.eachLayer(l => {
        const o = opt(l);
        if (o && o.className == 'bulls' && inView(l)) add('Navigation', 'Bullseye (rings 20 NM)', icon(l));
      });
    // the units on the screen: side and inner sign
    if (on('uf') || on('ue') || on('se'))
      UL.forEach(m => {
        if (!m.mk || !map.hasLayer(m.mk) || !inView(m.mk)) return;
        const sd = (/class="u-(\w+)"/.exec((opt(m.mk) || {}).html || '') || [])[1] || 'neutral',
          g = glyphOf(m.cat, m.u.kind == 'sea');
        add(
          'Units in view',
          (SIDE_WORD[sd] || 'Neutral') + ' ' + (GLYPH_WORD[g] || g),
          icon(m.mk).replace(/<g class="ec bde">[\s\S]*?<\/g>/g, '')
        );
        if (isBrigade(m))
          add(
            'Units in view',
            'X above a unit: brigade',
            `<svg width="14" height="12" viewBox="9 -8 10 9"><path d="${BRIGADE}" stroke="currentColor" stroke-width="1.6"/></svg>`
          );
      });
    if (on('se') && any('se')) add('SAM range', 'Enemy SAM: missile range', ring(pal.sam.foe.c, pal.sam.foe.d));
    if (on('sf') && any('sf')) add('SAM range', 'Friendly SAM: missile range', ring(pal.sam.ally.c, pal.sam.ally.d));
    // DTC steerpoints: the group and its colour
    ['dp', 'dq', 'dl', 'ds'].forEach(k => {
      if (!on(k)) return;
      G[k].eachLayer(l => {
        const o = opt(l);
        if (!o || !/^dts /.test(o.className) || !inView(l)) return;
        const gr = o.className.split(' ')[1],
          c = ((/--c:([^;"]+)/.exec(o.html) || [])[1] || '').toLowerCase(),
          t =
            gr == 'prec'
              ? c == '#ef4444'
                ? 'Precision target, weapon set'
                : 'Precision target'
              : gr == 'ppt'
                ? c == String(pal.dtc.pptO).toLowerCase()
                  ? 'Pre-planned point'
                  : 'Pre-planned threat'
                : gr == 'sit'
                  ? 'SIT line point'
                  : 'Geo line point';
        add('DTC steerpoints', t, icon(l));
      });
    });
    // the flights in the air
    ['ff', 'fe'].forEach(k => {
      if (on(k))
        G[k].eachLayer(l => {
          const o = opt(l);
          if (o && /^trk/.test(o.className) && inView(l))
            add('In flight', / al/.test(o.className) ? 'Friendly flight' : 'Enemy flight', icon(l));
        });
    });
    // the enemy radar coverage: the colour of its first area on the screen, the altitude asked for (Filters > Display)
    if (on('rc')) {
      let c = null;
      G.rc.eachLayer(l => {
        if (!c && l.getBounds && b.intersects(l.getBounds())) c = l.options.color;
      });
      if (c)
        add(
          'Display',
          'Enemy radar coverage (' + rcAlt().toLocaleString('en-US') + ' ft)',
          `<svg width="22" height="14"><rect x="1.5" y="2.5" width="19" height="9" fill="${c}" fill-opacity=".12" stroke="${c}" stroke-opacity=".7"/></svg>`
        );
    }
    if (st.on.msa && (st.on.msaop == null ? 14 : st.on.msaop) > 0) {
      add('Display', 'MSA band (5 NM)', sw('#ff5d5d'));
      add('Display', 'ERAA band (22 NM)', sw('#4f8cff'));
    }
    return out;
  }
  // the map lent to another page: the legend shows only when that page asks for it (the Briefing room has its own Legend button); back home: as LEGEND says
  let LEGL = null; // null = at home; true / false = lent, the legend on / off
  function legLend(lent) {
    const g = $('mpleg');
    LEGL = lent ? false : null;
    if (!g) return;
    g.classList.toggle('lent', !!lent);
    g.style.display = !lent && st.legOpen ? '' : 'none';
    legendDraw();
  }
  const legOn = () => (LEGL === null ? !!st.legOpen : LEGL);
  // closed, the panel holds nothing: its copies of the icons (.nsym, .wps ...) would be found among the symbols of the map
  function legendDraw() {
    const g = $('mpleg');
    if (!g) return;
    // closing: the panel keeps its content while it fades out (1.4.0-beta.79; before, it emptied at once and an empty box faded)
    const fade = !legOn() && g.getAnimations && g.getAnimations().find(x => x.playState == 'running');
    if (fade) {
      fade.finished.then(() => legOn() || (g.innerHTML = '')).catch(() => null);
      return;
    }
    g.innerHTML = legOn() ? legendHtml(legendSections(legendItems())) : '';
    legPlace();
  }
  // the place of the legend (1.4.0-beta.60): low on the map, above the buttons at the bottom (DTC and its functions, LEGEND / SCREENSHOT), between
  // the controls on the left (DTC filters and edit buttons) and on the right (Filters and its side panels, the tools of the Briefing room). Only
  // the controls beside its band count. Two passes: the height of the panel changes with its width
  const LEG_LOW = '#mpdrow, #mpdfun > *, #mpshots',
    LEG_SIDE = '#mpdfil, #mpdham > *, #mpfilw, #mpdsp, #mpobj, .leaflet-control-scale, .brw .brside';
  function legPlace() {
    const g = $('mpleg');
    if (!g || !map || g.style.display == 'none' || !g.firstChild) return;
    const c = map.getContainer().getBoundingClientRect(),
      host = g.offsetParent ? g.offsetParent.getBoundingClientRect() : c,
      rects = q =>
        [...document.querySelectorAll(q)]
          .filter(e => !g.contains(e) && e.offsetParent)
          .map(e => {
            const r = e.getBoundingClientRect();
            return {
              left: r.left,
              right: r.right,
              top: r.top,
              bottom: r.bottom,
              width: r.width,
              height: r.height,
              k: e.id == 'mpdfil' ? 'dfil' : ['mpfilw', 'mpdsp', 'mpobj'].includes(e.id) ? 'fil' : '',
            };
          })
          .filter(
            r => r.width && r.height && r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom
          ),
      side = rects(LEG_SIDE);
    // above the buttons at the bottom
    let B = 10;
    rects(LEG_LOW).forEach(o => (B = Math.max(B, c.bottom - o.top + 8)));
    for (let k = 0; k < 2; k++) {
      const top = c.bottom - B - g.offsetHeight,
        lr = n => {
          let l = 10,
            r = 10;
          side.forEach(o => {
            if (o.bottom < top - 6 || o.top > c.bottom - B || n.includes(o.k)) return;
            const left = (o.left + o.right) / 2 < c.left + c.width / 2;
            if (left) l = Math.max(l, o.right - c.left + 10);
            else r = Math.max(r, c.right - o.left + 10);
          });
          return [l, r];
        };
      // too narrow: first the DTC filters, then the Filters of the map are covered (both can be closed), never the buttons
      let [l, r] = lr([]);
      if (c.width - l - r < 420) [l, r] = lr(['dfil']);
      if (c.width - l - r < 420) [l, r] = lr(['dfil', 'fil']);
      g.style.left = l + (c.left - host.left) + 'px';
      g.style.right = r + (host.right - c.right) + 'px';
      g.style.bottom = B + (host.bottom - c.bottom) + 'px';
    }
  }
  // a menu that opens from a button (like LEVELS): open state kept in st[key]; up = the menu opens upward
  function ddown(b, m, key, up) {
    const show = o => {
      b.querySelector('i').textContent = o ? (up ? '▾' : '▴') : up ? '▴' : '▾';
    };
    const set = (o, fade) => {
      st[key] = o;
      save();
      show(o);
      if (!o && fade && !(deps.anim && !deps.anim()) && m.style.display != 'none') {
        m.animate(
          [
            { opacity: 1, transform: 'none' },
            { opacity: 0, transform: `translateY(${up ? 6 : -6}px)` },
          ],
          { duration: 150, easing: 'ease-in' }
        ).onfinish = () => {
          if (!st[key]) m.style.display = 'none';
        };
        return;
      }
      if (o) {
        m.style.display = '';
        if (!(deps.anim && !deps.anim()))
          m.animate(
            [
              { opacity: 0, transform: `translateY(${up ? 6 : -6}px)` },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 150, easing: 'ease-out' }
          );
      } else m.style.display = 'none';
    };
    b.onclick = () => set(!st[key], true);
    m.style.display = st[key] ? '' : 'none';
    show(!!st[key]);
    return set;
  }
  // Side panels beside the filter menu (they keep the menu short): Objects (object types, political, owner colouring) and Display (radar coverage, MSA / ERAA).
  // A row of the menu (.mpo[data-fly=id]) opens its panel; one panel at a time; a click outside or Escape closes it.
  let OFLY = false;
  const FLY_IDS = ['mpobj', 'mpdsp'];
  const flyAn = () => !(deps.anim && !deps.anim());
  function flyHide(g) {
    if (!g || g.style.display == 'none') return;
    if (flyAn())
      g.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateX(8px)' },
        ],
        { duration: 110, easing: 'ease-in' }
      ).onfinish = () => {
        if (g.dataset.o != '1') g.style.display = 'none';
      };
    else g.style.display = 'none';
  }
  function flyShut(id) {
    const g = $(id);
    if (g) {
      g.dataset.o = '';
      flyHide(g);
    }
    const r = document.querySelector(`#mpbar .mpo[data-fly=${id}]`);
    if (r) {
      r.classList.remove('act');
      r.querySelector('i').textContent = '◂';
    }
  }
  function fly(el, id, html) {
    const w = $('mpfilw'),
      row = el.querySelector(`.mpo[data-fly=${id}]`);
    if (!w || !row) return null;
    let f = $(id);
    if (f) f.remove();
    f = document.createElement('div');
    f.id = id;
    f.className = 'mpfly';
    f.style.display = 'none';
    f.innerHTML = html;
    w.appendChild(f);
    const place = () => {
      const wt = w.getBoundingClientRect().top,
        mb = el.getBoundingClientRect().bottom - wt;
      f.style.maxHeight = Math.max(120, mb) + 'px';
      f.style.top = Math.max(0, mb - f.offsetHeight) + 'px';
    }; // the bottom edge lines up with the bottom of the filter menu
    const open = o => {
      if (o) FLY_IDS.filter(x => x != id).forEach(flyShut);
      f.dataset.o = o ? '1' : '';
      if (o) {
        f.style.display = '';
        place();
        if (flyAn())
          f.animate(
            [
              { opacity: 0, transform: 'translateX(8px)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 150, easing: 'ease-out' }
          );
      } else flyHide(f);
      row.classList.toggle('act', o);
      row.querySelector('i').textContent = o ? '▸' : '◂';
    };
    row.onclick = e => {
      e.stopPropagation();
      open(f.dataset.o != '1');
    };
    f.onclick = e => e.stopPropagation();
    f.querySelectorAll('input[data-k]').forEach(
      i =>
        (i.onchange = () => {
          st.on[i.dataset.k] = i.checked;
          save();
          masters();
          sync();
        })
    );
    if (!OFLY) {
      OFLY = true;
      document.addEventListener('mousedown', e => {
        FLY_IDS.forEach(x => {
          const g = $(x);
          if (g && g.style.display != 'none' && !g.contains(e.target) && !e.target.closest('.mpo')) flyShut(x);
        });
      });
      document.addEventListener('keydown', e => {
        if (e.key == 'Escape') FLY_IDS.forEach(flyShut);
      });
    }
    return f;
  }
  function objFly(el) {
    const f = fly(
      el,
      'mpobj',
      `<div class="mph"><b>Objects</b><button type="button" id="mpocol" class="btn${st.on.ocol ? '' : ' g'}" title="Allied objects get a blue ring, enemy ones a red ring; neutral and unknown stay as they are. The fill still shows intact / damaged / destroyed.">Colour by owner: ${st.on.ocol ? 'On' : 'Off'}</button><span style="flex:1"></span><a data-a="pol" title="Switch cities, towns and villages on or off">political</a><a data-a="tog"></a></div><div class="mpog">${OBJ_LAYERS.map(([t, l]) => layerRow(['o' + t, l])).join('')}</div><div class="mph mpps"><b>Political</b></div><div class="mpog">${PLACE_LAYERS.map(([t, l]) => layerRow(['o' + t, l])).join('')}</div>`
    );
    if (!f) return;
    // one button for all / none of the objects (the label says what the next click does), one for the political layer only
    f.querySelectorAll('a[data-a]').forEach(
      a =>
        (a.onclick = () => {
          const k = a.dataset.a == 'pol' ? PLACE_LAYERS.map(([t]) => 'o' + t) : secKeys('Objects');
          setLayers(k, !k.every(x => st.on[x]));
        })
    );
    objBtns();
    $('mpocol').onclick = () => {
      st.on.ocol = !st.on.ocol;
      save();
      host.classList.toggle('ocol', st.on.ocol);
      plRestyle();
      const b = $('mpocol');
      b.classList.toggle('g', !st.on.ocol);
      b.textContent = 'Colour by owner: ' + (st.on.ocol ? 'On' : 'Off');
    };
  }
  // Display: radar coverage with its altitude, MSA / ERAA with the opacity of the bands
  function dspFly(el) {
    const f = fly(
      el,
      'mpdsp',
      `<div class="mph"><b>Display</b></div>${layerRow(['rc', DSPTXT.rc])}<label class="mpr sub" title="Altitude (MSL) of the target the radars are asked to see"><span class="lt" id="mprcv"></span><input type="range" id="mprca" min="0" max="${RC_LEVELS.length - 1}" step="1" value="${RC_LEVELS.indexOf(rcAlt())}" style="flex:1;min-width:0"></label>${layerRow(['msa', DSPTXT.msa])}<label class="mpr sub" title="Opacity of the bands: red = 5 NM each side of the route (MSA), blue = 22 NM (ERAA). 0 = no bands, the labels stay"><span class="lt">Band opacity</span><input type="range" id="mpmsao" min="0" max="40" value="${st.on.msaop == null ? 14 : st.on.msaop}" style="flex:1;min-width:0"></label><div class="mpsh">A-A</div>${layerRow(['fa', DSPTXT.fa])}${layerRow(['oc', DSPTXT.oc])}<div class="mpsh">A-G</div>${layerRow(['da', DSPTXT.da])}${layerRow(['hm', DSPTXT.hm])}${layerRow(['ts', DSPTXT.ts])}${layerRow(['sk', DSPTXT.sk])}${layerRow(['ib', DSPTXT.ib])}${layerRow(['cs', DSPTXT.cs])}<div class="mpsh">AAR</div>${layerRow(['ar', DSPTXT.ar])}`
    );
    if (!f) return;
    const lab2 = () => {
      $('mprcv').textContent = 'Altitude ' + rcAlt().toLocaleString('en-US') + ' ft';
    };
    lab2();
    $('mprca').oninput = () => {
      st.on.rcalt = RC_LEVELS[+$('mprca').value];
      save();
      lab2();
      if (st.on.rc) radarCov();
    };
    $('mpmsao').oninput = () => {
      st.on.msaop = +$('mpmsao').value;
      save();
      msaDraw();
    };
  }
  function panel() {
    const el = $('mpbar'),
      ITEMS = [];
    // sub-rows ("only ..." switches, the WEZ labels) sit under their layer
    const SUBS = { uf: ['sj'], se: ['sx', 'wz'], ff: ['fs'] };
    MAP_LAYERS.filter(l => !['DTC steerpoints', 'Display'].includes(l[3])).forEach(l => {
      ITEMS.push([l[0], l[1], l[3]]);
      (SUBS[l[0]] || []).forEach(k => ITEMS.push([k, SAMTXT[k], l[3], 1]));
    });
    const secs = [...new Set(ITEMS.map(l => l[2]))].filter(n => n != 'Objects' && n != 'Political');
    const secHtml = n => {
      const closed = st.closed.includes(n);
      return `<div class="mps${MACRO.includes(n) ? ' mac' : ''}" data-sec="${n}"><i>${closed ? '▸' : '▾'}</i>${MACRO.includes(n) ? `<input type="checkbox" class="mst" data-sec="${n}" title="All of ${n}">` : ''}<span>${n}</span></div><div class="mpsb" data-sec="${n}"${closed ? ' style="display:none"' : ''}>${ITEMS.filter(
        l => l[2] == n
      )
        .map(layerRow)
        .join('')}</div>`;
    };
    const flyRow = (id, n, tip) =>
      `<div class="mps mac mpo" data-sec="${n}" data-fly="${id}" title="${tip}"><i>◂</i><input type="checkbox" class="mst" data-sec="${n}" title="All of ${n}"><span>${n}</span><em class="mpcn"></em></div>`;
    el.innerHTML =
      `<div class="mph"><button class="btn g" id="mpfa" title="Fold or unfold all the filter sections">Filters</button><button class="btn${st.on.names ? '' : ' g'}" id="mpnm" title="Names of airbases, steerpoints and objects on the map">Names</button><button class="btn g" id="mpclr" title="Switch every filter off; press again to bring them back">Clear filters</button></div>` +
      secs.map(secHtml).join('') +
      flyRow('mpdsp', 'Display', 'Radar coverage and MSA / ERAA, in a panel beside this menu') +
      flyRow('mpobj', 'Objects', 'Choose the object types in a panel beside this menu');
    const sb = el.querySelector('.mpsb[data-sec="SAM range"]'); // transparency of the colour inside the SAM unit rings
    if (sb) {
      sb.insertAdjacentHTML(
        'beforeend',
        `<label class="mpr" title="Colour inside the SAM rings of the units: 0 = transparent"><span class="lt">Ring fill</span><input type="range" id="mpfill" min="0" max="60" value="${st.on.ringfill == null ? 8 : st.on.ringfill}" style="flex:1;min-width:0"></label>`
      );
      $('mpfill').oninput = () => {
        st.on.ringfill = +$('mpfill').value;
        save();
        sams(deps.getC(), shownSel());
        DT.forEach(e => e.it.group == 'ppt' && e.ring && e.ring.setStyle({ fillOpacity: st.on.ringfill / 100 }));
      };
    }
    $('mpnm').onclick = () => {
      st.on.names = !st.on.names;
      save();
      masters();
      sync();
    };
    el.querySelectorAll('.mps:not(.mpo)').forEach(h => (h.onclick = () => toggleSec(h)));
    dspFly(el);
    objFly(el);
    el.querySelectorAll('input.mst').forEach(i => {
      i.onclick = e => e.stopPropagation();
      i.onchange = () => setLayers(mstKeys(i.dataset.sec), i.checked);
    });
    el.querySelectorAll('input[data-k]').forEach(
      i =>
        (i.onchange = () => {
          st.on[i.dataset.k] = i.checked;
          const par = { sx: 'se', wz: 'se', fs: 'ff', sj: 'uf' }[i.dataset.k];
          if (i.checked && par && !st.on[par]) {
            st.on[par] = true;
            const c = el.querySelector(`input[data-k=${par}]`);
            if (c) c.checked = true;
          } // an "only" switch needs its layer
          save();
          if (i.dataset.k == 'sx') {
            samRows();
            sams(deps.getC(), shownSel());
          }
          if (i.dataset.k == 'sj') {
            samRows();
          }
          if (i.dataset.k == 'wz') {
            sams(deps.getC(), shownSel());
            plan(deps.getC(), shownSel());
          }
          if (i.dataset.k == 'fs') {
            samRows();
            flights(deps.getC(), deps.getView(), shownSel());
          }
          masters();
          sync();
        })
    );
    el.querySelectorAll('.mpill').forEach(
      b =>
        (b.onclick = e => {
          e.preventDefault(); // the row is the label of its layer
          const k = b.dataset.b,
            par = k == 'bf' ? 'uf' : 'ue';
          st.on[k] = !st.on[k];
          b.setAttribute('aria-pressed', !!st.on[k]);
          map && map.closePopup();
          if (st.on[k] && !st.on[par]) setLayers([par], true);
          save();
          sync();
          if (!deps.anim || deps.anim())
            UL.forEach(m => {
              const i = m.mk && m.mk._icon;
              if (i && m.u.kind == 'gnd' && !m.sam && !!m.ally == (k == 'bf'))
                i.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
            });
        })
    );
    // SCREENSHOT opens its three buttons above it (no panel, as the DTC functions); a choice closes them. LEGEND and SCREENSHOT: one open at a time
    st.ssOpen = false;
    ssSet = ddown($('mpssb'), $('mpssm'), 'ssOpen', true);
    legSet = ddown($('mplegb'), $('mpleg'), 'legOpen', true);
    const ssFlip = $('mpssb').onclick,
      lgFlip = $('mplegb').onclick;
    $('mpssb').onclick = () => {
      if (!st.ssOpen && st.legOpen) {
        legSet(false, true);
        legendDraw();
      }
      ssFlip();
    };
    $('mplegb').onclick = () => {
      if (!st.legOpen && st.ssOpen) ssSet(false, true);
      lgFlip();
      legendDraw();
    };
    const pick = f => () => {
      ssSet(false);
      f();
    };
    $('mpshot').onclick = pick(() => shotStart('dc'));
    $('mpshotkb').onclick = pick(() => shotStart('kb'));
    $('mpcopy').onclick = pick(() => copyMap());
    legendDraw();
    $('mpfa').onclick = () => {
      // every section open, or - when all are open - every section folded
      const hs = [...el.querySelectorAll('.mps:not(.mpo)')],
        allOpen = hs.every(h => h.nextElementSibling.style.display != 'none');
      hs.forEach(h => {
        const open = h.nextElementSibling.style.display != 'none';
        if (open == allOpen) toggleSec(h);
      });
    };
    $('mpclr').onclick = clearFilters;
    ddown($('mpfilb'), el, 'filOpen', false);
    samRows();
    masters();
    baseMenu();
    dtcMenu();
  }
  // The levels (base maps) have their own menu (top left of the map, next to the zoom buttons). Opens downward from its button.
  function baseMenu() {
    const m = $('mpbase');
    if (!baseOk(st.base)) st.base = 'sat';
    m.innerHTML = Object.entries(BASES)
      .filter(([k]) => baseOk(k))
      .map(
        ([k, b]) =>
          `<label class="mpr"><input type="radio" name="mpbase" value="${k}"${st.base == k ? ' checked' : ''}> ${baseDef(k).label}</label>` +
          (k == 'coast'
            ? `<label class="mpr sub" id="mpcl" style="${st.base == 'coast' ? '' : 'display:none'}"><input type="checkbox" id="mpcll"${st.cl ? ' checked' : ''}> Light version</label>`
            : '') +
          (k == 'img'
            ? `<div id="mpimg" class="mpi" style="${st.base == 'img' ? '' : 'display:none'}"><button class="btn g" id="mpimp">${imgName ? 'Replace picture…' : 'Import picture…'}</button><div class="hint" id="mpimn">${imgName ? deps.esc(imgName) : 'Your own map picture (same area as the official BMS map).'}</div></div>`
            : '')
      )
      .join('');
    // opacity of the base map (pictures, tiles, coastlines): the data stay as they are
    m.insertAdjacentHTML(
      'beforeend',
      `<label class="mpr" title="Opacity of the base map: 0 = only the flat background"><span class="lt">Map opacity</span><input type="range" id="mpbgo" min="0" max="100" value="${st.on.bgop == null ? 100 : st.on.bgop}" style="flex:1;min-width:0"></label>`
    );
    $('mpbgo').oninput = () => {
      st.on.bgop = +$('mpbgo').value;
      save();
      bgOp();
    };
    bgOp();
    m.querySelectorAll('input[name=mpbase]').forEach(
      i =>
        (i.onchange = () => {
          st.base = i.value;
          $('mpimg').style.display = st.base == 'img' ? '' : 'none';
          if ($('mpcl')) $('mpcl').style.display = st.base == 'coast' ? '' : 'none';
          save();
          setBase();
          if (st.base != 'img' && st.base != 'coast') baseSet(false, true);
        })
    ); // the menu closes after a choice (not for the imported picture: its button is in the menu)
    if ($('mpcll'))
      $('mpcll').onchange = () => {
        st.cl = $('mpcll').checked;
        save();
        setBase();
      };
    $('mpimp').onclick = () => $('mpfile').click();
    $('mpfile').onchange = async () => {
      const f = $('mpfile').files[0];
      $('mpfile').value = '';
      if (!f) return;
      try {
        await idb.put('mapimg', Object.assign(f.slice(0, f.size, f.type), { name: f.name }));
      } catch (e) {
        /* kept for this session only */
      }
      imgName = f.name;
      OVC.img = null;
      OVC.imgBlob = f;
      $('mpimn').textContent = f.name;
      $('mpimp').textContent = 'Replace picture…';
      setBase();
    };
    baseSet = ddown($('mpbaseb'), m, 'baseOpen', false);
  }
  // "Clear filters": every layer off; pressed again ("All filters"), the previous choice comes back
  const filterKeys = () =>
    MAP_LAYERS.filter(l => l[3] != 'DTC steerpoints')
      .map(l => l[0])
      .concat(['sx', 'wz', 'fs', 'sj', 'names']); // layers and the "only ..." switches (not the DTC filters)
  const clrLabel = () => {
    const b = $('mpclr');
    if (b) b.textContent = SAVED || !filterKeys().some(k => st.on[k]) ? 'All filters' : 'Clear filters';
  };
  function clearFilters() {
    const keys = filterKeys(),
      put = f =>
        keys.forEach(k => {
          st.on[k] = f(k);
          const c = host.querySelector(`input[data-k=${k}]`);
          if (c) c.checked = st.on[k];
        });
    if (SAVED) {
      put(k => !!SAVED[k]);
      SAVED = null;
    } // brings the previous choice back
    else if (!keys.some(k => st.on[k]))
      put(k => !['sx', 'wz', 'fs', 'sj', 'names'].includes(k)); // everything is off: switch every layer on
    else {
      SAVED = Object.fromEntries(keys.map(k => [k, !!st.on[k]]));
      put(() => false);
    }
    save();
    masters();
    refilter();
  }
  // Map filters on the weapon pages, four states in a ring: 0 = the filters of the Map page, 1 = no filters (only the weapon drawing), 2 = the flight plan only, 3 = the flight plan and the PPT rings (the MAT toss is checked against them)
  function cyclePlan() {
    const keys = MAP_LAYERS.map(l => l[0]).concat(
      MAP_OPTS.map(o => o[0]),
      ['names']
    );
    PLANMODE = (PLANMODE + 1) % 4;
    if (PLANMODE == 1) PLANSAVE = Object.fromEntries(keys.map(k => [k, !!st.on[k]]));
    if (PLANMODE == 0) {
      keys.forEach(k => {
        st.on[k] = !!(PLANSAVE && PLANSAVE[k]);
      });
      PLANSAVE = null;
    } else
      keys.forEach(k => {
        st.on[k] = (PLANMODE >= 2 && k == 'fp') || (PLANMODE == 3 && k == 'dq');
      });
    keys.forEach(k => {
      const c = host.querySelector(`input[data-k=${k}]`);
      if (c) c.checked = !!st.on[k];
    });
    save();
    masters();
    refilter();
    return PLANMODE;
  }
  // the map back on the Map page: its own filters again (the choice of the A-G pages kept for when they borrow it again); borrowed: that choice again
  function planHome() {
    LENTMODE = PLANMODE;
    while (PLANMODE) cyclePlan();
  }
  function planLent() {
    const m = LENTMODE;
    LENTMODE = 0;
    while (PLANMODE != m) cyclePlan();
  }
  // everything that depends on the "only" switches is drawn again
  function refilter() {
    samRows();
    sams(deps.getC(), shownSel());
    flights(deps.getC(), deps.getView(), shownSel());
    sync();
  }
  // The DTC menu: bottom left of the map. Opens upward from its button. Filters and editing tools (only with an open DTC), then the function buttons.
  let baseSet = () => {},
    foldAll = () => {},
    dtcSet = null,
    dtcWant = false;
  const ICON = {
    prec: '<svg width="14" height="14" viewBox="0 0 18 18" class="mpic" style="--c:#4dd0e1"><circle cx="9" cy="9" r="5" class="dti"/><path d="M9 .5V4.5M9 13.5V17.5M.5 9H4.5M13.5 9H17.5" class="dti"/></svg>',
    ppt: '<svg width="14" height="14" viewBox="0 0 18 18" class="mpic" style="--c:#ff5d5d"><path d="M9 1.5L16.5 9L9 16.5L1.5 9Z" class="dti"/></svg>',
    fuel: '<svg width="14" height="14" viewBox="0 0 16 16" class="mpic" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M3 14V2.5h6.5V14M2 14h9M4.5 5h3.5v3H4.5zM9.5 6h2l1.5 1.5v4.5a1 1 0 0 1-2 0V9.5"/></svg>',
    tgt: '<svg width="20" height="20" viewBox="0 0 16 16" class="mpic" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="3"/><circle cx="8" cy="8" r="0.8" fill="currentColor"/><path d="M8 0.5V3M8 13V15.5M0.5 8H3M13 8H15.5"/></svg>',
    bull: '<svg width="14" height="14" viewBox="0 0 16 16" class="mpic" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="5.3"/><circle cx="8" cy="8" r="1.6"/><path d="M8 .5v4M8 11.5v4M.5 8h4M11.5 8h4"/></svg>',
    save: '<svg width="14" height="14" viewBox="0 0 16 16" class="mpic" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M2 2h9l3 3v9H2z"/><path d="M5 2v4h5V2M4.5 14V9h7v5"/></svg>',
    cam: '<svg width="14" height="14" viewBox="0 0 16 16" class="mpic" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M1.5 4.5h3l1-1.5h5l1 1.5h3v9h-13z"/><circle cx="8" cy="9" r="2.6"/></svg>',
    bolt: '<svg width="16" height="16" viewBox="0 0 16 16" class="mpic" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M9 1.5L3.5 9H8l-1 5.5L12.5 7H8z"/></svg>',
    trash:
      '<svg width="14" height="14" viewBox="0 0 16 16" class="mpic" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v5M9.2 6.5v5"/></svg>',
  };
  const sqAll = (k, tit) =>
    `<button class="btn g rd sqa" data-clr="${k}" title="${tit}">${ICON.trash}<b>ALL</b></button>`;
  function dtcMenu() {
    const m = $('mpdtc'),
      rows = MAP_LAYERS.filter(l => l[3] == 'DTC steerpoints');
    const ln4 = (attr, cls, tit, ns = [1, 2, 3, 4], xc = '') =>
      `<span class="mpg${xc}">` +
      ns
        .map(
          n =>
            `<button class="btn g ${cls}" ${attr}="${attr == 'data-add' ? 'line' + n : n}"${attr == 'data-add' ? ' disabled' : ''} title="${tit(n)}">${n}</button>`
        )
        .join('') +
      '</span>';
    const S7 = [6, 7, 8, 9, 10, 11, 12];
    m.innerHTML = `<div id="mpdedit" style="display:none"><div id="mpdfil"><div class="dtf"><button class="btn" id="mpdfb" title="Show or hide the DTC filters (hidden = the DTC points are off)">Filters <i>▾</i></button></div><div class="mpp mpbox" id="mpdfrows">${rows.map(l => layerRow([l[0], l[1]])).join('')}</div></div>
      <div id="mpdham"><div class="rail">
        <button class="btn g gn" id="mpdadd" data-fly="padd" title="Add: points, lines, rectangle">＋<small>ADD</small></button>
        <button class="btn g rd" id="mpddel" data-fly="pdel" title="Remove points from the DTC (asks first)">${ICON.trash}<small>DELETE</small></button>
        <button class="btn g bl" id="mpdauto" data-fly="pauto" title="Automatic points: pre-planned threats, bullseye line, front line, tanker tracks">${ICON.bolt}<small>AUTO</small></button>
        <button class="btn g am" id="mpdtgt" title="Add a weapon target of the DTC (the same as Add target in the Data Cartridge page, Targets): pick it from the campaign objectives. It is drawn on the map as a red blinking ring; click the ring to keep it as a TGT steerpoint.">${ICON.tgt}<small>TARGET</small></button></div>
        <div class="fly" id="padd" style="display:none"><div class="fh">Points</div><div class="tg">
          <button class="btn g gb tl" data-add="prec" disabled title="Click on the map to place a precision target (STPT ${STPT_RANGE.prec}). Click a point to edit it, drag it to move it.">${ICON.prec}<span>TGT Stpt</span></button>
          <button class="btn g gb tl" data-add="ppt" disabled title="Click on the map to place a pre-planned threat (STPT ${STPT_RANGE.ppt}); pick its type in the point's editor.">${ICON.ppt}<span>Pre-planned</span></button></div>
          <div class="fh">Lines</div>${ln4('data-add', 'gb', n => `LINE${n}: each click on the map adds the next point (up to 6 steerpoints); Esc or Done stops. Red = full, green = partly used, white = empty.`)}
          <div class="fh sitrow">SIT lines 6-12 · F-15</div>${ln4('data-add', 'gb', n => `SIT line ${n}: each click on the map adds the next point (up to ${SIT_LEN}); Break leaves a gap, Esc or Done stops. Red = full, green = partly used, white = empty.`, S7, ' sitrow')}
          <button class="btn g gb tl wide" id="mpdrect" disabled title="Closed rectangle of 5 steerpoints in a free LINE: click the map, scale it with the square corners, move it by the middle, turn it with the round handles.">▭<span>Rectangle</span></button>
          <div class="mpsnapw"><button type="button" class="btn" id="mpdsnap" title="Snap: a point of a line, added or dragged, goes exactly onto a point near it (14 px): the points of the lines, the PPTs, the TGT steerpoints and the steerpoints of the flight plan. Press to switch it on or off.">Snap to points</button></div></div>
        <div class="fly" id="pdel" style="display:none"><div class="fh">Points</div><div class="tg">
          <button class="btn g rd tl" data-clr="prec" title="Remove every precision target">${ICON.trash}<span>TGT Stpt</span></button>
          <button class="btn g rd tl" data-clr="sam" title="Remove the SAM pre-planned threats (SA-n, AAA, MANPADS)">${ICON.trash}<span>SAM</span></button>
          <button class="btn g rd tl" data-clr="oth" title="Remove the pre-planned threats that are not SAMs">${ICON.trash}<span>OTHER</span></button>
          <button class="btn g rd tl" data-clr="ppt" title="Remove every pre-planned threat">${ICON.trash}<span>ALL PPT</span></button></div>
          <div class="fh">Lines</div><span class="mrow">${ln4('data-del', 'rb', n => `Remove the 6 steerpoints of LINE${n}. Red = full, green = partly used, white = empty.`)}${sqAll('line', 'Remove every steerpoint of the 4 lines')}</span>
          <div class="fh sitrow">SIT lines 6-12 · F-15</div><span class="mrow sitrow">${ln4('data-del', 'rb', n => `Remove the points of SIT line ${n}. Red = full, green = partly used, white = empty.`, S7)}${sqAll('sit', 'Remove every point of the SIT lines 6-12')}</span>
          <button class="btn g rd tl wide" data-clr="all" title="Remove every pre-planned threat, precision target and line steerpoint">${ICON.trash}<span>CLEAR DTC</span></button></div>
        <div class="fly" id="pauto" style="display:none"><div class="fh fhrow">Automatic lines<button type="button" class="btn${PREF.aufit === false ? ' g' : ''}" id="mpdfit" title="Fit: after an AUTO the map shows what it wrote. Press to switch it off or on.">Fit</button></div><div class="tg">
          <button class="btn g bb tl" id="mpdppt" title="Replace the SAM pre-planned threats of the DTC with one for every enemy SAM crossing the flight plan of the selected flight">${ICON.ppt}<span>PPT</span></button>
          <button class="btn g bb tl" id="mpdbull" title="A whole LINE with 3 points shaped like an L: 30 NM east of the bullseye, the bullseye, 60 NM north">${ICON.bull}<span>BULLSEYE</span></button>
                    <button class="btn g bb tl" id="mpdfront" title="A whole LINE of 6 points along the front: the friendly units closest to the enemy, from end to end"><span>FLOT</span></button>
          <button class="btn g bb tl" id="mpdsam" title="A whole LINE of 6 points: the forward edge of the rings of the friendly SAMs near the route of the selected flight (beyond it they do not cover you; on the way back: altitude and IFF)"><span>SAM FRIENDLY</span></button>
          <button class="btn g bb tl" id="mpdatk" title="Two LINEs from the attack page of A-G (Pop-up, HADB, TOSS) with its target: the attack (IP, PUP, apex, release, target, egress) and the run-in V (the axis IP to target, 15° either side)"><span>ATTACK</span></button>
          <button class="btn g bb tl" id="mpdnoe" title="Two LINEs, VALLEY L and VALLEY R: the walls of the valley of the low part of the flight plan (steerpoints under 5 000 ft, not the take-off nor the landing): where the terrain rises to the altitude of the leg, up to 5 NM each side. Needs the terrain of the BMS folder."><span>NOE</span></button>
          <button class="btn g bb tl" id="mpdfez" title="The plan of the A-A page of the selected flight as lines: a CAP flight (DCA: the FEZ, COMMIT / STOP, the HARDWALL), a QRA (the scramble line or the vector), a SWEEP or ESCORT (OCA: the track and the target area); a whole LINE each (F-15: a SIT line). The lines it wrote before are replaced, after asking."><span>FEZ</span></button>
          <button class="btn g bb tl" id="mpdkb" title="The kill box of the selected AI, BAI or SCAR flight (A-G > Interdiction): LINE 1 the box, LINE 2 its quadrant lines (F-15: SIT line KILL). The search pattern is AUTO PATTERN of that page. The lines it wrote before are replaced, after asking. The FLOT is AUTO > FLOT."><span>KILL BOX</span></button>
          <button class="btn g bb tl sitrow" id="mpdcoast" title="F-15, Korea: the coast of the peninsula as the SIT lines ECOAST (6: the east coast and half of the south coast) and WCOAST (7: the other half and the west coast), 30 points each; lines 6 and 7 are replaced"><span>COAST</span></button></div>
          <div class="fh">Tankers ${ICON.fuel}</div><div class="tg" id="mpdtkl"></div></div></div></div>`;
    $('mpdfun').innerHTML =
      `<div class="mpcol"><button class="btn g" id="mpdopen" title="Open a DTC .ini" style="display:none">DTC</button><button class="btn g rd" id="mpdrev" disabled title="Undo every change made to the DTC since it was opened or last saved" style="display:none">↺ Reset</button></div><div class="mpcol" id="mpdcol2" style="display:none"><button class="btn g bl" id="mpdsave" disabled title="Write the changes into the open DTC file (the original is kept once in the program folder, backup\\dtc)">${ICON.save} DTC</button><button class="btn g bl" id="mpmsave" title="Save the mission: a folder with the mission file (package, DTC, datacard and weapons data) and the settings">${ICON.save} Mission</button></div>`;
    $('mpssb').innerHTML = ICON.cam + ' SCREENSHOT <i>' + (st.ssOpen ? '▾' : '▴') + '</i>';
    // closing the Filters macro switches every DTC filter off (the points disappear), opening it brings back what was on
    const keys = rows.map(l => l[0]),
      mst = () => {};
    const dfset = on => {
      keys.forEach(k => {
        st.on[k] = on ? !st.dtcFilMem || st.dtcFilMem[k] !== false : false;
        const c = host.querySelector(`input[data-k=${k}]`);
        if (c) c.checked = st.on[k];
      });
      save();
      masters();
      sync();
    };
    const dfs = ddown($('mpdfb'), $('mpdfrows'), 'dtcFilOpen', true);
    $('mpdfb').onclick = () => {
      const o = !st.dtcFilOpen;
      if (!o) {
        st.dtcFilMem = Object.fromEntries(keys.map(k => [k, !!st.on[k]]));
        dfset(false);
      } else dfset(true);
      dfs(o, true);
    };
    m.querySelectorAll('input[data-k]').forEach(
      i =>
        (i.onchange = () => {
          st.on[i.dataset.k] = i.checked;
          save();
          sync();
        })
    );
    if (!st.dtcFilOpen && keys.some(k => st.on[k])) {
      st.dtcFilMem = Object.fromEntries(keys.map(k => [k, !!st.on[k]]));
      keys.forEach(k => {
        st.on[k] = false;
        const c = host.querySelector(`input[data-k=${k}]`);
        if (c) c.checked = false;
      });
    }
    dtcMst = mst;
    mst();
    $('mpdopen').onclick = () => deps.dtc && deps.dtc.open();
    $('mpdsave').onclick = () => deps.dtc && deps.dtc.overwrite();
    $('mpmsave').onclick = () => deps.saveMission && deps.saveMission();
    $('mpdrev').onclick = () => deps.dtc && deps.dtc.revert && deps.dtc.revert();
    $('mpdtgt').onclick = async () => {
      if (!EDIT) return;
      if (!deps.dtc.wtAdd) return;
      const r = await deps.dtc.wtAdd();
      if (r == 'noinst')
        toast('Needs the BMS install folder (desktop app, Settings): the objectives are read from it.', true);
      else if (r == 'full') toast('All the weapon target numbers are used.', true);
      else if (r == 'ok') {
        const c = host.querySelector('input[data-k=dp]');
        if (!st.on.dp) {
          st.on.dp = true;
          save();
          if (c) c.checked = true;
        }
        dtc();
        const z = WTM[WTM.length - 1];
        if (z && z.mk) {
          map.setView(z.mk.getLatLng(), Math.max(map.getZoom(), 8));
          z.mk.openPopup();
        }
      }
    };
    $('mpdrect').onclick = () => rectStart();
    // Fit (the switch next to "Automatic lines"): after an AUTO the map shows the points it wrote (a threat with its ring)
    const fitAfter = fn => async () => {
      const P0 = deps.dtc && deps.dtc.points(),
        was = P0 ? JSON.stringify(P0) : '';
      await fn();
      const P1 = deps.dtc && deps.dtc.points();
      if (PREF.aufit === false || !P1 || !map || JSON.stringify(P1) == was) return;
      const old = new Map(),
        B = [];
      if (P0) Object.keys(P0).forEach(g => P0[g].forEach(p => old.set(g + p.slot, JSON.stringify(p))));
      Object.keys(P1).forEach(g =>
        P1[g].forEach(p => {
          if (p.empty || old.get(g + p.slot) == JSON.stringify(p)) return;
          const c = toLL(p.x, p.y);
          if (g == 'ppt' && p.rngNm) {
            const b = window.L.latLng(c).toBounds(p.rngNm * 1852 * 2); // the ring of the threat
            B.push(b.getSouthWest(), b.getNorthEast());
          } else B.push(c);
        })
      );
      if (B.length) map.fitBounds(window.L.latLngBounds(B).pad(0.25), { maxZoom: 10 });
    };
    $('mpdppt').onclick = fitAfter(autoPpt);
    $('mpdbull').onclick = fitAfter(autoBull);
    $('mpdfez').onclick = fitAfter(async () => {
      const r = deps.aaAuto ? await deps.aaAuto() : null;
      if (r && r.msg) toast(r.msg, !!r.bad);
      autoRefresh();
    });
    $('mpdkb').onclick = fitAfter(async () => {
      const r = deps.intAuto ? await deps.intAuto() : null;
      if (r && r.msg) toast(r.msg, !!r.bad);
      autoRefresh();
    });
    $('mpdfront').onclick = fitAfter(autoFront);
    $('mpdsam').onclick = fitAfter(autoSam);
    $('mpdatk').onclick = fitAfter(autoAttack);
    $('mpdnoe').onclick = fitAfter(autoNoe);
    $('mpdcoast').onclick = fitAfter(autoCoast);
    $('mpdfit').onclick = e => {
      e.stopPropagation();
      PREF.aufit = PREF.aufit === false;
      persist();
      $('mpdfit').classList.toggle('g', PREF.aufit === false);
    };
    // the pointer on an AUTO: what it would write, on the map (autoPreview)
    [
      ['mpdppt', autoPpt],
      ['mpdbull', autoBull],
      ['mpdfront', autoFront],
      ['mpdcoast', autoCoast],
      ['mpdsam', autoSam],
      ['mpdatk', autoAttack],
      ['mpdnoe', autoNoe],
      ['mpdfez', () => (deps.aaAuto ? deps.aaAuto() : null)],
      ['mpdkb', () => (deps.intAuto ? deps.intAuto() : null)],
    ].forEach(([id, run]) => {
      const b = $(id);
      if (!b) return;
      b.addEventListener('mouseenter', () => autoPreview(run));
      b.addEventListener('mouseleave', () => {
        AUQ++;
        autoUnpreview();
      });
      autoClickGuard(b);
    });
    // hamburgers: a button is replaced by its sub-buttons (150 ms fade); opening one closes the others; a leaf button, or a click on an empty spot of the map, closes them all
    // keep a panel clear of the DTC function buttons at the bottom and of the top of the map: shift it up, or let it scroll
    const tankPlace = p => {
      const mp = $('mpmap').getBoundingClientRect(),
        lim = $('mpdrow').getBoundingClientRect().top - 12,
        top = mp.top + 10;
      let r = p.getBoundingClientRect();
      if (r.height > lim - top) {
        p.style.maxHeight = lim - top + 'px';
        r = p.getBoundingClientRect();
      }
      let dy = 0;
      if (r.bottom > lim) dy = lim - r.bottom;
      if (r.top + dy < top) dy = top - r.top;
      if (dy) p.style.top = parseFloat(p.style.top) + dy + 'px';
    };
    const rail = [...m.querySelectorAll('[data-fly]')],
      flyOf = b => $(b.dataset.fly),
      ease = 'cubic-bezier(.22,.9,.3,1)';
    const flyShow = (b, o) => {
      const p = flyOf(b),
        fast = deps.anim && !deps.anim();
      b.classList.toggle('on', o);
      if (o) {
        p.style.display = '';
        p.style.maxHeight = '';
        p.style.top = Math.max(0, rail[0].offsetTop - 6) + 'px';
        tankPlace(p);
        if (!fast)
          p.animate(
            [
              { opacity: 0, transform: 'translateX(-8px) scale(.97)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 200, easing: ease }
          );
        return;
      }
      if (p.style.display == 'none') return;
      if (fast) {
        p.style.display = 'none';
        return;
      }
      p.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateX(-8px) scale(.97)' },
        ],
        { duration: 130, easing: 'ease-in' }
      ).onfinish = () => {
        if (!b.classList.contains('on')) p.style.display = 'none';
      };
    };
    foldAll = except =>
      rail.forEach(b => {
        if (b !== except) flyShow(b, false);
      });
    const onOpen = { mpdauto: tankerList };
    rail.forEach(b => {
      b.onclick = () => {
        const open = flyOf(b).style.display == 'none' || !b.classList.contains('on');
        if (open) {
          foldAll(b);
          if (onOpen[b.id]) onOpen[b.id]();
        }
        flyShow(b, open);
      };
    });
    m.querySelectorAll('.fly button:not(#mpdsnap):not(#mpdfit)').forEach(x =>
      x.addEventListener('click', () => foldAll())
    );
    m.querySelectorAll('[data-clr]').forEach(b => (b.onclick = () => clearPoints(b.dataset.clr)));
    // Snap to points: lit (green) when on, dark when off, like Names
    const snw = m.querySelector('#mpdsnap');
    if (snw) {
      const lit = () => snw.classList.toggle('g', !snapOn());
      lit();
      snw.onclick = ev => {
        ev.stopPropagation();
        PREF.snap = !snapOn();
        persist();
        lit();
      };
    }
    m.querySelectorAll('[data-del]').forEach(b => (b.onclick = () => lineDelete(+b.dataset.del)));
    m.querySelectorAll('[data-add]').forEach(
      b =>
        (b.onclick = () => {
          const a = b.dataset.add;
          if (a.startsWith('line')) lineTool(+a.slice(4));
          else addStart(a, 0);
        })
    );
    // the green DTC button shows / hides the filters, the editing tools and the functions; with no DTC open it asks for the file instead
    const els = [m, $('mpdfun')],
      grp = {
        style: {
          get display() {
            return els[0].style.display;
          },
          set display(v) {
            els.forEach(e => {
              e.style.display = v;
            });
          },
        },
        animate: (k, o) => {
          const a = els.map(e => e.animate(k, o));
          return {
            set onfinish(f) {
              a[0].onfinish = f;
            },
          };
        },
      };
    const tgl = ddown($('mpdtcb'), grp, 'dtcOpen', true);
    dtcSet = tgl;
    const flip = $('mpdtcb').onclick;
    $('mpdtcb').onclick = () => {
      if (deps.dtc && deps.dtc.points()) flip();
      else if (deps.dtc) {
        dtcWant = true;
        deps.dtc.open();
      }
    };
    dtcInfo();
  }
  // the lines that can be drawn: LINE1-4, with an F-15 also the SIT lines 6-12
  const LNS = () => (sitOn() ? [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12] : [1, 2, 3, 4]);
  const lnPts = (P, n) => {
    const { g, a, len } = lineSpec(n);
    return ((P && P[g]) || []).filter(q => q.slot >= a && q.slot < a + len);
  };
  const lnUsed = (P, n) => lnPts(P, n).filter(q => !q.empty).length;
  const lnName = n => {
    const m = n <= 4 ? sitM() : sitM() || {};
    return m ? lineName(n, m) : 'LINE' + n;
  };
  // the steerpoints of a part of a line, for the messages: "STPT 31-35" (LINE1-4) or "points 1-5" (SIT lines)
  const lnRange = (n, slot, k) =>
    n <= 4
      ? 'STPT ' + (GROUPS.line.first + slot) + '-' + (GROUPS.line.first + slot + k - 1)
      : 'points ' + (slot - lineSpec(n).a + 1) + '-' + (slot - lineSpec(n).a + k);
  // the first line (in LNS order) with room: need = 'whole' (an empty line) or a number of free points after its last one: {n, g, slot}
  const lineFor = (P, need) => {
    for (const n of LNS()) {
      const { g, a, len } = lineSpec(n),
        k = freeSlot(P, g, n);
      if (need == 'whole' ? k == a : k >= 0 && a + len - k >= need) return { n, g, slot: k };
    }
    return null;
  };
  // SNAPPING: a point of a line (added or dragged) within SNAP_PX of another point goes exactly onto it: the points of the lines, the PPTs, the TGT
  // steerpoints and the steerpoints of the flight plan. A ring shows the target. Switch in ADD (kept).
  const SNAP_PX = 14;
  const snapOn = () => PREF.snap !== false;
  let SNR = null;
  const snapRing = ll => {
    const L = window.L;
    if (!ll) {
      if (SNR) SNR.remove();
      SNR = null;
      return;
    }
    if (!SNR)
      SNR = L.circleMarker(ll, { radius: 11, color: '#4cc38a', weight: 2.5, fill: false, interactive: false }).addTo(
        map
      );
    else SNR.setLatLng(ll);
  };
  // the point to snap to: a Leaflet latlng with the exact grid position of the target (xy: [x, y] km), or null; self = the point being moved
  function snapTo(ll, self) {
    if (!snapOn() || !map) return null;
    const L = window.L,
      p = map.latLngToContainerPoint(ll),
      cand = DT.filter(e => e.it !== self && !e.it.empty)
        .map(e => ({ ll: e.mk.getLatLng(), xy: [e.it.x, e.it.y] }))
        .concat(OFFR.map(o => ({ ll: L.latLng(o.ll), xy: fromLL(o.ll[0], o.ll[1]) })));
    let best = null,
      bd = SNAP_PX * SNAP_PX;
    cand.forEach(c => {
      const q = map.latLngToContainerPoint(c.ll),
        d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d <= bd) {
        bd = d;
        best = c;
      }
    });
    if (!best) return null;
    const r = L.latLng(best.ll);
    r.xy = best.xy;
    return r;
  }
  // a length on a side ("20.0 NM"), a small label at the middle of the side
  const lenIcon = t => window.L.divIcon({ className: 'rclen', html: `<span>${t}</span>`, iconSize: [0, 0] });
  const nmTxt = nm => (nm < 100 ? nm.toFixed(1) : Math.round(nm)) + ' NM';
  // a closed box of 4 square corners (5 points, the last on the first): the lengths of its sides in NM, or null
  function boxSides(pts) {
    if (pts.length != 5 || Math.hypot(pts[0].x - pts[4].x, pts[0].y - pts[4].y) > 0.05) return null;
    const v = [0, 1, 2, 3].map(i => [pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y]),
      len = v.map(([a, b]) => Math.hypot(a, b));
    if (len.some(l => l < 0.1)) return null;
    for (let i = 0; i < 4; i++) {
      const [a, b] = v[i],
        [c, d] = v[(i + 1) % 4];
      if (Math.abs(a * c + b * d) / (len[i] * len[(i + 1) % 4]) > 0.05) return null; // not square (about 3°)
    }
    return len.map(l => l / 1.852);
  }
  const showLayer = k => {
    if (DRY) return;
    if (!st.on[k]) {
      st.on[k] = true;
      save();
      const c = host.querySelector(`input[data-k=${k}]`);
      if (c) c.checked = true;
      masters();
      dtcMst();
    }
  };
  // each AUTO works once: it is dimmed while the line (or the threats) it generated is still in the DTC and comes back when that is deleted
  const lineRoom = (P, whole) => !!lineFor(P, whole ? 'whole' : 5); // a LINE for a rectangle (5 free points) / a whole free LINE for a tanker track
  const AU = {};
  const auLine = (P, r) => {
    if (!r) return false;
    const q = lnPts(P, r.line).find(z => z.slot == lineSpec(r.line).a);
    return !!q && !q.empty && Math.hypot(q.x - r.x, q.y - r.y) < 3;
  };
  const auUsed = key => {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return false;
    const r = AU[key];
    if (key == 'ppt')
      return (
        !!r &&
        r.some(z => {
          const q = P.ppt[z.slot];
          return !!q && !q.empty && Math.hypot(q.x - z.x, q.y - z.y) < 3;
        })
      );
    return auLine(P, r);
  };
  // ---- THE PREVIEW OF AN AUTO: the pointer on its button runs it on a copy of the DTC (deps.dtc swapped for the time of the run, the helpers silent,
  // AU and the tanker labels put back) and draws what it would write, dashed and faint; a line or a threat it would replace blinks red
  let AUP = 0; // the preview in course (a newer one, or leaving the button, makes it go)
  // 1.4.0-beta.79: the previews run one at a time, and a click on an AUTO waits for the end of a preview. Before, a second preview (or the real run)
  // that started while NOE read the terrain took the copy of the DTC for the real one and left it in deps.dtc: the lines were drawn, never written,
  // and could not be deleted. PREVQ: the previews in course, in a row; AUQ: the last pointer request (leaving the button cancels the waiting ones).
  let PREVQ = Promise.resolve(),
    PREVN = 0,
    AUQ = 0;
  function autoPreview(run) {
    const q = ++AUQ;
    PREVN++;
    PREVQ = PREVQ.then(() => (q == AUQ ? autoPreview1(run) : null))
      .catch(() => null)
      .finally(() => PREVN--);
    return PREVQ;
  }
  // a click on an AUTO: no preview half done (capture phase, before the handler of the button)
  function autoClickGuard(b) {
    b.addEventListener(
      'click',
      e => {
        AUQ++;
        if (!PREVN && !DRY) return autoUnpreview();
        e.stopImmediatePropagation();
        e.preventDefault();
        PREVQ.then(() => {
          autoUnpreview();
          b.click();
        });
      },
      true
    );
  }
  async function autoPreview1(run) {
    const real = deps.dtc,
      P0 = real && real.points();
    autoUnpreview();
    if (!P0 || !map) return;
    const my = ++AUP,
      V = JSON.parse(JSON.stringify(P0)),
      W = [],
      at = (g, s) => V[g].find(p => p.slot == s);
    deps.dtc = {
      ...real,
      points: () => V,
      set: (g, s, v) => {
        let p = at(g, s);
        const was = !!p && !p.empty;
        if (!p) V[g].push((p = { group: g, slot: s }));
        if (was) W.push({ g, s, old: { ...p } });
        Object.assign(p, v, { empty: false });
        W.push({ g, s, p: { ...p } });
      },
      clear: (g, s) => {
        const p = at(g, s);
        if (p && !p.empty) {
          W.push({ g, s, old: { ...p } });
          p.empty = true;
        }
      },
      setMeta: () => {},
    };
    const au = JSON.stringify(AU),
      tk = JSON.stringify(PREF.tanks || null),
      cf = window.confirm;
    DRY = true;
    window.confirm = /** @type {any} */ (async () => true); // the questions of the AUTOs: yes, to see what would be written
    try {
      await run();
    } catch (e) {
      /* nothing to show */
    } finally {
      DRY = false;
      window.confirm = cf;
      deps.dtc = real;
      Object.keys(AU).forEach(k => delete AU[k]);
      Object.assign(AU, JSON.parse(au));
      if (JSON.parse(tk)) PREF.tanks = JSON.parse(tk);
      else delete PREF.tanks;
    }
    if (my != AUP || !W.length) return;
    const L = window.L;
    if (!G.au) G.au = L.layerGroup().addTo(map);
    if (!map._auR) map._auR = L.svg({ padding: 0.5 }); // SVG (the map draws on canvas): the blinking is a CSS animation
    const ll = p => toLL(p.x, p.y),
      key = (g, s) => (g == 'ppt' ? 'p' + s : g + ':' + (g == 'sit' ? Math.floor(s / SIT_LEN) : lineOf(s))),
      novel = new Map(),
      gone = new Map();
    W.forEach(w => {
      const k = key(w.g, w.s);
      if (w.p) (novel.get(k) || novel.set(k, []).get(k)).push(w.p);
      if (w.old && !(w.p && w.old.x == w.p.x && w.old.y == w.p.y)) (gone.get(k) || gone.set(k, []).get(k)).push(w.old);
    });
    const draw = (pts, cls, color) => {
      const q = [...new Map(pts.map(p => [p.slot, p])).values()].sort((a, b) => a.slot - b.slot);
      if (q[0] && q[0].group == 'ppt')
        q.forEach(p => {
          L.circle(ll(p), {
            radius: Math.max(1500, (p.rngNm || 0) * 1852),
            color,
            weight: 2,
            dashArray: '6 5',
            fill: false,
            className: cls,
            interactive: false,
            renderer: map._auR,
          }).addTo(G.au);
          L.circleMarker(ll(p), {
            radius: 4,
            color,
            weight: 2,
            fill: false,
            className: cls,
            interactive: false,
            renderer: map._auR,
          }).addTo(G.au);
        });
      else if (q.length > 1)
        L.polyline(q.map(ll), {
          color,
          weight: 3,
          dashArray: '8 6',
          className: cls,
          interactive: false,
          renderer: map._auR,
        }).addTo(G.au);
      else if (q.length)
        L.circleMarker(ll(q[0]), {
          radius: 4,
          color,
          weight: 2,
          className: cls,
          interactive: false,
          renderer: map._auR,
        }).addTo(G.au);
    };
    gone.forEach(pts => draw(pts, 'aublink', '#ef4444'));
    novel.forEach(pts => draw(pts, 'auprev', pts[0] && pts[0].group == 'ppt' ? pal.dtc.ppt : pal.dtc.line));
  }
  function autoUnpreview() {
    AUP++;
    if (G.au) G.au.clearLayers();
  }
  function autoRefresh() {
    // the delete buttons are red only when there is something to delete
    const P0 = deps.dtc && deps.dtc.points(),
      ne = g => (P0 ? P0[g].filter(q => !q.empty) : []),
      sm = ne('ppt').filter(q => isSamPpt(q.name)).length,
      n = {
        prec: ne('prec').length,
        sam: sm,
        oth: ne('ppt').length - sm,
        ppt: ne('ppt').length,
        line: ne('line').length,
        sit: P0 && P0.sit ? ne('sit').length : 0,
      };
    n.all =
      n.prec +
      n.ppt +
      n.line +
      (sitOn() ? n.sit : 0) +
      (deps.dtc && deps.dtc.wtargets ? deps.dtc.wtargets().length : 0);
    document.querySelectorAll('#pdel [data-clr]').forEach(b => b.classList.toggle('nil', !n[b.dataset.clr]));
    [
      ['mpdppt', 'ppt'],
      ['mpdbull', 'bull'],
      ['mpdfront', 'front'],
      ['mpdcoast', 'coast'],
      ['mpdsam', 'sam'],
      ['mpdatk', 'atk'],
      ['mpdnoe', 'noe'],
    ].forEach(([id, k]) => {
      const b = $(id);
      if (b) {
        const u = auUsed(k),
          off = !P0 || (k == 'coast' && !koreaOn()); // no DTC to write into; COAST only in Korea
        b.classList.toggle('used', u);
        b.disabled = u || off;
      }
    });
    // FEZ: only for a flight an A-A page plans (CAP, QRA, SWEEP, ESCORT)
    const fz = $('mpdfez');
    if (fz) {
      if (!fz.dataset.tip) fz.dataset.tip = fz.title;
      const ok = !!deps.aaCan && deps.aaCan();
      fz.disabled = !ok || !P0;
      fz.classList.toggle('used', !ok);
      fz.title = ok ? fz.dataset.tip : 'Choose a CAP, QRA, SWEEP or ESCORT flight: ' + fz.dataset.tip;
    }
    // KILL BOX: only for an AI, BAI or SCAR flight (A-G > Interdiction)
    const kb = $('mpdkb');
    if (kb) {
      if (!kb.dataset.tip) kb.dataset.tip = kb.title;
      const ok = !!deps.intCan && deps.intCan(),
        same = ok && !!P0 && !!deps.intSame && deps.intSame(); // the DTC holds these lines already: dimmed, as the other AUTO
      kb.disabled = !ok || !P0 || same;
      kb.classList.toggle('used', !ok || same);
      kb.title = ok ? kb.dataset.tip : 'Choose an AI, BAI or SCAR flight: ' + kb.dataset.tip;
    }
    const noTk = !P0 || !lineRoom(P0, true);
    document.querySelectorAll('#mpdtkl [data-tk]').forEach(b => {
      const u = auUsed('tk:' + b.textContent) || noTk;
      b.classList.toggle('used', u);
      b.disabled = u;
    });
  }
  // AUTO PPT: a pre-planned threat for every enemy SAM crossing the flight plan of the selected flight (longest range first), as many as there are free slots
  function autoPpt() {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first: the threats are added to it.', true);
    if (auUsed('ppt')) return toast('The automatic threats are already in the DTC.', true);
    const C = deps.getC(),
      f = deps.getSel(),
      r = C && f ? flightRoute(C, f) : [];
    if (!r.length) return toast('Select a flight with a flight plan first: the SAMs crossing it are added.', true);
    const cand = UL.filter(m => m.sam && !m.noFcr && m.hostile && crossesRoute(r, m.u.x, m.u.y, m.rng)).sort(
      (a, b) => b.rng - a.rng
    );
    const old = P.ppt.filter(p => !p.empty && isSamPpt(p.name));
    old.forEach(p => deps.dtc.clear('ppt', p.slot)); // the SAM threats of the DTC are replaced
    if (!cand.length) {
      dtc();
      return toast(
        (old.length ? old.length + ' SAM threats removed. ' : '') +
          'No enemy SAM crosses the flight plan of the selected flight, so no threat was added.',
        !!old.length ? false : true
      );
    }
    let added = 0,
      dup = 0,
      full = 0;
    AU.ppt = [];
    cand.forEach(m => {
      const Q = deps.dtc.points(),
        same = Q.ppt.some(p => !p.empty && Math.hypot(p.x - m.u.x, p.y - m.u.y) < 0.5);
      if (same) {
        dup++;
        return;
      }
      const slot = freeSlot(Q, 'ppt');
      if (slot < 0) {
        full++;
        return;
      }
      const k = pptForUnit(m.name),
        en = k >= 0 ? PPT[k] : null;
      deps.dtc.set('ppt', slot, {
        x: m.u.x,
        y: m.u.y,
        altFt: 0,
        name: en
          ? en[0]
          : String(m.name)
              .replace(/[\s,]+/g, ' ')
              .trim()
              .slice(0, 6),
        rngNm: en ? pptRng(en) : m.rng / 1.852,
      });
      added++;
      AU.ppt.push({ slot, x: m.u.x, y: m.u.y });
    });
    if (added) {
      showLayer('dq');
      setLayers(
        secKeys('Selected flight').filter(k => k != 'fd'),
        true
      ); // flight plan and package on, not the labels and distances
      sync();
      dtc();
    }
    if (full)
      toast(
        added +
          ' pre-planned threats added, but ' +
          full +
          ' more SAMs cross the flight plan and there are no free PPT slots left.',
        true
      );
    else
      toast(
        added
          ? (old.length ? old.length + ' SAM threats replaced by ' : '') +
              added +
              ' pre-planned threats added' +
              (dup ? ' (' + dup + ' already in the DTC)' : '') +
              '.'
          : 'The SAMs crossing the flight plan are already in the DTC.',
        !added
      );
  }
  // the AUTO PPT for a list of SAMs chosen elsewhere (A-G > HARM > SEAD: the threats assigned): each one not in the DTC yet in a free PPT slot; the
  // SAM threats already there stay. list: [{x, y (km), rng (km), name}]. The message of what was done.
  function autoPptFor(list) {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return { msg: 'Open a DTC first: the threats are added to it.', bad: true };
    let added = 0,
      dup = 0,
      full = 0;
    if (!AU.ppt) AU.ppt = [];
    list.forEach(m => {
      const Q = deps.dtc.points();
      if (Q.ppt.some(p => !p.empty && Math.hypot(p.x - m.x, p.y - m.y) < 0.5)) return dup++;
      const slot = freeSlot(Q, 'ppt');
      if (slot < 0) return full++;
      const k = pptForUnit(m.name),
        en = k >= 0 ? PPT[k] : null;
      deps.dtc.set('ppt', slot, {
        x: m.x,
        y: m.y,
        altFt: 0,
        name: en
          ? en[0]
          : String(m.name)
              .replace(/[\s,]+/g, ' ')
              .trim()
              .slice(0, 6),
        rngNm: en ? pptRng(en) : m.rng / 1.852,
      });
      added++;
      AU.ppt.push({ slot, x: m.x, y: m.y });
    });
    if (added && map) {
      showLayer('dq');
      sync();
      dtc();
    }
    return {
      added,
      msg:
        (added ? added + ' pre-planned threats added' : 'No pre-planned threat added') +
        (dup ? ' (' + dup + ' already in the DTC)' : '') +
        (full ? '; ' + full + ' more did not fit: no free PPT slot' : '') +
        '.',
      bad: !!full,
    };
  }
  // one point as a PPT with no threat ring (A-G > HARM > DEAD: an anchor): {x, y (km), name (a type of the threat list), label}. The message of what was done.
  function addPpt(m) {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return { msg: 'Open a DTC first: the point is added to it.', bad: true };
    const same = P.ppt.find(p => !p.empty && Math.hypot(p.x - m.x, p.y - m.y) < 0.5);
    const lb = m.label || m.name;
    if (same) return { msg: lb + ' is already PPT ' + same.stpt + ' of the DTC.', slot: same.slot };
    const slot = freeSlot(P, 'ppt');
    if (slot < 0) return { msg: 'No free PPT slot in the DTC.', bad: true };
    deps.dtc.set('ppt', slot, { x: m.x, y: m.y, altFt: 0, name: String(m.name), rngNm: 0 });
    if (map) {
      showLayer('dq');
      sync();
      dtc();
    }
    const Q = deps.dtc.points(),
      q = Q && Q.ppt.find(p => !p.empty && Math.hypot(p.x - m.x, p.y - m.y) < 0.5);
    return {
      msg: lb + ' added to the DTC' + (q ? ' as PPT ' + q.stpt : '') + ' (' + m.name + ').',
      slot: q ? q.slot : slot,
    };
  }
  // a PPT that a page wrote (the Boresight of the A-G page, the rendezvous and the anchor of the AAR page), by its slot: moved to {x, y} (km; its name,
  // altitude and ring stay) or removed. false = no DTC.
  function pagePpt(slot, m) {
    if (!(deps.dtc && deps.dtc.points())) return false;
    if (m) deps.dtc.set('ppt', slot, { x: m.x, y: m.y });
    else deps.dtc.clear('ppt', slot);
    if (map) {
      sync();
      dtc();
    }
    return true;
  }
  // CLEAR opens three buttons: PPT, TGT, LINES
  async function clearPoints(g) {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first.', true);
    const sel = { ppt: p => true, sam: p => isSamPpt(p.name), oth: p => !isSamPpt(p.name) };
    const kinds =
      g == 'all'
        ? [
            ['ppt', 'pre-planned threats', sel.ppt],
            ['prec', 'precision targets', () => true],
            ['line', 'line steerpoints', () => true],
            ...(sitOn() ? [['sit', 'SIT line points', () => true]] : []),
          ]
        : g == 'sam'
          ? [['ppt', 'SAM pre-planned threats', sel.sam]]
          : g == 'oth'
            ? [['ppt', 'other pre-planned threats', sel.oth]]
            : [
                [
                  g,
                  g == 'prec' ? 'precision targets' : g == 'sit' ? 'SIT line points' : 'line steerpoints',
                  () => true,
                ],
              ];
    const list = kinds.map(([gr, nm, f]) => [gr, nm, (P[gr] || []).filter(p => !p.empty && f(p))]),
      WT = g == 'all' && deps.dtc.wtargets ? deps.dtc.wtargets() : [];
    if (WT.length) list.push(['wt', 'weapon targets', WT]);
    const tot = list.reduce((n, l) => n + l[2].length, 0);
    if (!tot)
      return toast(
        'The DTC has no ' + (g == 'all' ? 'points to remove' : list[0][1]) + ', so nothing was removed.',
        true
      );
    addStop();
    if (
      !(await confirm(
        'Remove ' +
          (g == 'all'
            ? 'ALL ' +
              tot +
              ' points (' +
              list
                .filter(l => l[2].length)
                .map(l => l[2].length + ' ' + l[1])
                .join(', ') +
              ')'
            : 'all ' + tot + ' ' + list[0][1]) +
          ' from the DTC?'
      ))
    )
      return;
    list.forEach(([gr, , pts]) => pts.forEach(p => (gr == 'wt' ? deps.dtc.wtClear(p.n) : deps.dtc.clear(gr, p.slot))));
    dtc();
    toast(tot + ' ' + (g == 'all' ? 'points' : list[0][1]) + ' removed.');
  }
  // ADD TANKER: lists the tankers of the campaign (AIR REFUEL flights with their two FUEL waypoints); a click on a callsign opens the rectangle tool laid on
  // its track (width 10 NM) in the first LINE with 5 free steerpoints, ready to scale / turn
  const tankPts = (C, f) => (C && f && f.wps ? flightRoute(C, f) : []).filter(w => w.act == 24).slice(0, 2);
  let TK = [];
  // TANKER: the callsigns replace the AUTO buttons; a click places the track in an empty LINE
  function tankerList() {
    const C = deps.getC(),
      view = deps.getView(),
      sel = deps.getSel();
    // only the tankers on station during the selected flight (its element's waypoints, as the datacard picks its tankers); with no flight selected all of them
    const fWin = (() => {
      if (!C || !sel || !sel.wps) return null;
      const el = els0(C, sel),
        all = (el.length ? el : [sel]).flatMap(e => e.wps),
        ts = all.map(p => p.arr).filter(Boolean);
      return ts.length ? [Math.min(...ts), Math.max(...all.map(p => p.dep || p.arr))] : null;
    })();
    const tWin = u => {
      let g = u.wps.filter(p => p.act == 24);
      if (!g.length) g = u.wps.filter(p => p.arr);
      return g.length ? [g[0].arr, g[g.length - 1].dep || g[g.length - 1].arr] : [0, 0];
    };
    TK = !C
      ? []
      : C.units
          .filter(
            f =>
              f.kind == 'flight' &&
              f.wps &&
              f.wps.length &&
              (C.D.S[300 + f.omis] || '') == 'AIR REFUEL' &&
              allyOf(C, f.owner, view) &&
              tankPts(C, f).length == 2 &&
              (!fWin || (w => w[0] <= fWin[1] && w[1] >= fWin[0])(tWin(f)))
          )
          .map(f => [deps.flightInfo(f).cs, f])
          .sort((a, b) => a[0].localeCompare(b[0]));
    const w = $('mpdtkl');
    w.innerHTML = TK.length
      ? TK.map(
          ([cs], i) =>
            `<button class="btn g bb tl" data-tk="${i}" title="${deps.esc([deps.flightInfo(TK[i][1]).ac, opWin(TK[i][1])].filter(Boolean).join(' · '))}">${deps.esc(cs)}</button>`
        ).join('')
      : '<span class="hint">' +
        (sel
          ? 'No tanker (AIR REFUEL) on station during the selected flight.'
          : 'No tanker (AIR REFUEL) of your side in this campaign.') +
        '</span>';
    w.querySelectorAll('[data-tk]').forEach(b => {
      b.onclick = () => {
        autoUnpreview();
        tankAdd(TK[+b.dataset.tk][1]);
        foldAll();
      };
      b.addEventListener('mouseenter', () => autoPreview(() => tankAdd(TK[+b.dataset.tk][1])));
      b.addEventListener('mouseleave', () => {
        AUQ++;
        autoUnpreview();
      });
      autoClickGuard(b);
    });
    autoRefresh();
  }
  // the track goes straight into an empty LINE as a closed rectangle (10 NM wide) laid on the two FUEL waypoints, with its label (no editing, unlike the rectangle tool)
  function tankAdd(f) {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first: the track is added to it.', true);
    const wl = lineFor(P, 'whole'),
      line = wl ? wl.n : 0,
      slot = wl ? wl.slot : -1,
      lg = wl ? wl.g : 'line';
    if (!line) return toast('No empty LINE left: a tanker track needs a whole LINE for itself.', true);
    if (auUsed('tk:' + deps.flightInfo(f).cs))
      return toast('The track of ' + deps.flightInfo(f).cs + ' is already in the DTC.', true);
    addStop();
    const C = deps.getC(),
      [p, q] = tankPts(C, f).map(t => t.ll),
      c0 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
      kx = 111320 * Math.cos((c0[0] * Math.PI) / 180),
      ky = 110574;
    const dx = (q[1] - p[1]) * kx,
      dy = (q[0] - p[0]) * ky,
      a = 5 * NM,
      b = Math.max(Math.hypot(dx, dy) / 2, 1 * NM),
      r = Math.atan2(dx, dy);
    const at = (lx, ly) => [
      c0[0] + (-lx * Math.sin(r) + ly * Math.cos(r)) / ky,
      c0[1] + (lx * Math.cos(r) + ly * Math.sin(r)) / kx,
    ];
    const cs = [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([u, v]) => at(u * a, v * b)),
      pts = cs.concat([cs[0]]).map(z => fromLL(z[0], z[1]));
    if (pts.some(([x, y]) => x < 0 || x > 1024 || y < 0 || y > 1024))
      return toast('The track reaches outside the theater.', true);
    pts.forEach(([x, y], i) => deps.dtc.set(lg, slot + i, { x, y, altFt: 0 }));
    AU['tk:' + deps.flightInfo(f).cs] = { line, x: pts[0][0], y: pts[0][1] };
    PREF.tanks = (PREF.tanks || [])
      .filter(t => Math.hypot(t.x - pts[0][0], t.y - pts[0][1]) > 0.05)
      .concat([
        { x: pts[0][0], y: pts[0][1], cs: deps.flightInfo(f).cs, ac: deps.flightInfo(f).ac || '', t: opWin(f) },
      ]);
    persist();
    showLayer(GROUPS[lg].layer);
    sync();
    dtc();
    if (PREF.aufit !== false && !DRY) map.fitBounds(window.L.latLngBounds(cs).pad(0.5));
    toast(lnName(line) + ': track of ' + deps.flightInfo(f).cs + ' (' + lnRange(line, slot, 5) + ') added to the DTC.');
  }
  // FRONT LINE: a whole empty LINE of 6 points along the front (friendly units closest to the enemy, end to end)
  function autoFront() {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first: the line is added to it.', true);
    if (auUsed('front')) return toast('The front line is already in the DTC.', true);
    const wl = lineFor(P, 'whole'),
      line = wl ? wl.n : 0,
      slot = wl ? wl.slot : -1,
      lg = wl ? wl.g : 'line';
    if (!line) return toast('No empty LINE left: the front line needs a whole LINE for itself.', true);
    const f = deps.getC() ? frontLine(UL, LINE_LEN) : null; // the friendly units and every spotted enemy ground unit
    if (!f || f.length < LINE_LEN)
      return toast(
        f
          ? 'Only ' + f.length + ' friendly units near the enemy were found: not enough for a line of 6 points.'
          : 'No front found: it needs friendly and spotted enemy ground units.',
        true
      );
    addStop();
    f.forEach((p, i) => deps.dtc.set(lg, slot + i, { x: p.x, y: p.y, altFt: 0 }));
    AU.front = { line, x: f[0].x, y: f[0].y };
    showLayer(GROUPS[lg].layer);
    sync();
    dtc();
    toast(
      lnName(line) +
        ': front line, 6 points (' +
        lnRange(line, slot, 6) +
        ') on the friendly units closest to the enemy.'
    );
  }
  // LINES OF AN AUTO: each [AU key, name, points] in a whole free LINE (all or none: what was written is taken back when one does not fit) -> the
  // names of the lines, or null (the message said)
  function putLines(parts, what) {
    const done = [];
    for (const [key, , pts] of parts) {
      const P = deps.dtc.points(),
        wl = lineFor(P, 'whole');
      if (!wl) {
        done.forEach(d => d.slots.forEach(([g, sl]) => deps.dtc.clear(g, sl)));
        toast('Not enough empty LINEs: ' + what + ' needs ' + parts.length + ' whole LINEs.', true);
        return null;
      }
      pts.forEach((q, i) => deps.dtc.set(wl.g, wl.slot + i, { x: q.x, y: q.y, altFt: 0 }));
      AU[key] = { line: wl.n, x: pts[0].x, y: pts[0].y };
      done.push({ n: wl.n, g: wl.g, slots: pts.map((_, i) => [wl.g, wl.slot + i]) });
    }
    addStop();
    done.forEach(d => showLayer(GROUPS[d.g].layer));
    sync();
    dtc();
    return done.map(d => lnName(d.n));
  }
  const selRoute = () => {
    const C = deps.getC(),
      f = deps.getSel();
    return C && f ? flightRoute(C, f) : [];
  };
  // SAM FRIENDLY: the forward edge of the rings of the friendly SAMs within 30 NM of the route (core/mapdata.js samEdge), 6 points
  function autoSam() {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first: the line is added to it.', true);
    if (auUsed('sam')) return toast('The edge of the friendly SAMs is already in the DTC.', true);
    const r = selRoute();
    if (!r.length) return toast('Select a flight with a flight plan first: the friendly SAMs near it are used.', true);
    const e = samEdge(UL, r, LINE_LEN);
    if (!e) return toast('No friendly SAM near the route (or no enemy ground unit to tell the forward side).', true);
    const n = putLines([['sam', 'SAM FRIENDLY', e]], 'SAM FRIENDLY');
    if (n) toast(n[0] + ': the forward edge of the friendly SAMs near the route, 6 points.');
  }
  // ATTACK: the attack of the A-G page (deps.attackLines) and its run-in V, two LINEs
  function autoAttack() {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first: the lines are added to it.', true);
    if (auUsed('atk')) return toast('The attack is already in the DTC.', true);
    const a = deps.attackLines ? deps.attackLines() : { error: 'the A-G page is not there' };
    if (!a || a.error) return toast('ATTACK: ' + ((a && a.error) || 'no attack') + '.', true);
    const n = putLines(
      [
        ['atk', 'ATTACK', a.path],
        ['atk2', 'RUN-IN', a.vee],
      ],
      'ATTACK'
    );
    if (n) toast(n[0] + ': the ' + a.label + ' attack (IP to egress); ' + n[1] + ': the run-in V, 15° either side.');
  }
  // NOE: the walls of the valley of the low part of the flight plan (core/noe.js), two LINEs; the heights from the BMS folder (deps.elev)
  let NOEH = null;
  async function autoNoe() {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first: the lines are added to it.', true);
    if (auUsed('noe')) return toast('The valley is already in the DTC.', true);
    const r = selRoute(),
      part = r.length ? lowPart(r) : null;
    if (!part)
      return toast(
        'The flight plan has no leg under ' + LOW_FT.toLocaleString('en-US') + ' ft (take-off and landing apart).',
        true
      );
    if (!deps.elev) return toast('NOE needs the terrain of the BMS folder (the desktop app).', true);
    const S = noeSamples(r, part),
      hk = JSON.stringify([S.pts.length, S.pts[0], S.pts[S.pts.length - 1]]);
    let H = NOEH && NOEH.k == hk ? NOEH.H : null; // the heights of this route read once (the preview of the button, then the button)
    if (!H)
      try {
        H = await busyRun('NOE: reading the terrain…', () =>
          deps.elev(S.pts.map(q => ({ e: q.x * FT_KM, n: q.y * FT_KM })))
        );
        if (H) NOEH = { k: hk, H };
      } catch (e) {
        H = null;
      }
    if (!H) return toast('NOE: the terrain heights could not be read (the HeightMap of the BMS folder).', true);
    const W = noeWalls(S, H, LINE_LEN),
      n = putLines(
        [
          ['noe', 'VALLEY L', W.L],
          ['noe2', 'VALLEY R', W.R],
        ],
        'NOE'
      );
    if (n)
      toast(
        n[0] +
          ' / ' +
          n[1] +
          ': the walls of the valley, steerpoints ' +
          r[part.a].n +
          '-' +
          r[part.b].n +
          (W.wide > 0.3
            ? '; wider than ' + SEARCH_NM + ' NM in places: the line stays at ' + SEARCH_NM + ' NM there.'
            : '.'),
        W.wide > 0.3
      );
  }
  // COAST (F-15, Korea): the coast of the peninsula as ECOAST (SIT line 6) and WCOAST (SIT line 7), 30 points each, always in those two lines so that
  // their names keep their meaning (what they hold is replaced, after asking)
  const koreaOn = () => !Object.values(KOREA_COAST).some(([lo, la]) => fromLL(la, lo).some(v => v < 0 || v > 1024));
  async function autoCoast() {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first: the lines are added to it.', true);
    if (!sitOn()) return toast('The SIT lines are for the F-15.', true);
    if (!koreaOn()) return toast('COAST is for the Korea theater only.', true);
    const c = koreaCoasts(basemap.land, SIT_LEN);
    if (!c) return toast('The coast of Korea was not found in the map data.', true);
    const used = [6, 7].filter(n => lnUsed(P, n));
    if (
      used.length &&
      !(await confirm(
        used.map(n => lnName(n) + ' (SIT line ' + n + ')').join(' and ') +
          ' already ' +
          (used.length > 1 ? 'have' : 'has') +
          ' points: replace them with the coast?'
      ))
    )
      return;
    addStop();
    [
      [6, 'ECOAST', c.east],
      [7, 'WCOAST', c.west],
    ].forEach(([n, name, pts]) => {
      const { a } = lineSpec(n),
        have = new Set(lnPts(P, n).map(q => q.slot));
      for (let i = 0; i < SIT_LEN; i++) {
        const p = pts[i];
        if (p) {
          const [x, y] = fromLL(p[1], p[0]);
          deps.dtc.set('sit', a + i, { x, y });
        } else if (have.has(a + i)) deps.dtc.clear('sit', a + i);
      }
      if (deps.dtc.setMeta) deps.dtc.setMeta(n, { name });
    });
    const [x0, y0] = fromLL(c.east[0][1], c.east[0][0]);
    AU.coast = { line: 6, x: x0, y: y0 };
    showLayer('ds');
    sync();
    dtc();
    toast('ECOAST (6) and WCOAST (7): the coast of Korea, ' + SIT_LEN + ' points each, added to the DTC.');
  }
  // BULLSEYE LINE: a 3-point line shaped like an L, the bullseye in the corner: 30 NM due east, the bullseye, 60 NM due north
  function autoBull() {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first: the line is added to it.', true);
    if (auUsed('bull')) return toast('The bullseye line is already in the DTC.', true);
    const b = bullseye(deps.getC());
    if (!b) return toast('This campaign has no bullseye.', true);
    const wl = lineFor(P, 'whole'),
      line = wl ? wl.n : 0,
      slot = wl ? wl.slot : -1,
      lg = wl ? wl.g : 'line'; // an empty LINE: with other points in it the L would join them
    if (!line) return toast('No empty LINE left: the bullseye L needs a whole LINE for itself.', true);
    addStop();
    const pts = [
      [b[0], b[1] + (30 * NM) / (111320 * Math.cos((b[0] * Math.PI) / 180))],
      b,
      [b[0] + (60 * NM) / 110574, b[1]],
    ].map(p => fromLL(p[0], p[1]));
    if (pts.some(([x, y]) => x < 0 || x > 1024 || y < 0 || y > 1024))
      return toast('The line would reach outside the theater.', true);
    pts.forEach(([x, y], i) => deps.dtc.set(lg, slot + i, { x, y, altFt: 0 }));
    AU.bull = { line, x: pts[0][0], y: pts[0][1] };
    showLayer(GROUPS[lg].layer);
    sync();
    dtc();
    toast(lnName(line) + ': bullseye L (' + lnRange(line, slot, 3) + ') added to the DTC.');
  }
  // A-A (DCA, OCA): the lines of the plan of a page into the DTC. Fz: {parts [[key, label, pts]], sit (the SIT line of the F-15), sitName, key}.
  // F-16: a whole LINE each part, the lines written before by the same page taken back first; F-15: the SIT line given, the parts with a break between
  // them. -> {msg, bad} or null (not wanted)
  // does the DTC already hold the plan of a page, as autoAA would write it? Then its button has nothing new to write and is dimmed (1.4.0-beta.78).
  // The points are compared within 10 m; SIT line: the same points in the same slots; LINE1-4: each part is a whole line of the DTC.
  function autoSame(Fz) {
    const P = deps.dtc && deps.dtc.points();
    if (!P || !Fz || !Fz.parts || !Fz.parts.length) return false;
    const at = (a, b) => !!a && !!b && Math.hypot(a.x - b.x, a.y - b.y) < 0.01;
    const full = n =>
      lnPts(P, n)
        .filter(q => !q.empty)
        .sort((a, b) => a.slot - b.slot);
    if (sitOn()) {
      const { a } = lineSpec(Fz.sit),
        seq = [];
      Fz.parts.forEach(([, , q], k) => {
        if (k) seq.push(null);
        q.forEach(p => seq.push(p));
      });
      const have = full(Fz.sit);
      return (
        have.length == seq.filter(Boolean).length &&
        seq.every(
          (p, k) =>
            !p ||
            at(
              p,
              have.find(z => z.slot == a + k)
            )
        )
      );
    }
    return Fz.parts.every(([, , q]) =>
      LNS().some(n => {
        const h = full(n);
        return h.length == q.length && q.every((p, i) => at(p, h[i]));
      })
    );
  }
  async function autoAA(Fz, name) {
    let P = deps.dtc && deps.dtc.points();
    if (!P) return { msg: 'Open a DTC first: the lines are added to it.', bad: true };
    const parts = Fz.parts,
      K = Fz.key,
      n8 = Fz.sit;
    if (parts.some(([, , q]) => q.some(p => p.x < 0 || p.x > 1024 || p.y < 0 || p.y > 1024)))
      return { msg: 'The plan reaches outside the theater.', bad: true };
    if (sitOn()) {
      const { a, len } = lineSpec(n8),
        seq = [];
      parts.forEach(([, , q], k) => {
        if (k) seq.push(null);
        q.forEach(p => seq.push(p));
      });
      if (seq.length > len) return { msg: 'The plan has more points than a SIT line (' + len + ').', bad: true };
      if (
        lnUsed(P, n8) &&
        !auUsed(K + ':sit') &&
        !(await confirm(
          'SIT line ' + n8 + ' (' + lnName(n8) + ') already has points: replace them with the plan of ' + name + '?'
        ))
      )
        return null;
      addStop();
      const have = new Set(lnPts(P, n8).map(q => q.slot));
      for (let k = 0; k < len; k++) {
        const p = seq[k];
        if (p) deps.dtc.set('sit', a + k, { x: p.x, y: p.y });
        else if (have.has(a + k)) deps.dtc.clear('sit', a + k);
      }
      if (deps.dtc.setMeta) deps.dtc.setMeta(n8, { name: Fz.sitName });
      AU[K + ':sit'] = { line: n8, x: seq[0].x, y: seq[0].y };
      showLayer('ds');
      sync();
      dtc();
      return {
        msg:
          'SIT line ' +
          n8 +
          ' (' +
          Fz.sitName +
          '): ' +
          name +
          ' (' +
          parts.map(z => z[1]).join(', ') +
          ') added to the DTC.',
      };
    }
    // the lines written before by this page are emptied first, so that the new plan takes their place (after asking)
    const old = Object.keys(AU).filter(k => k.startsWith(K + ':') && k != K + ':sit' && AU[k] && auLine(P, AU[k]));
    if (
      old.length &&
      !(await confirm(
        old.map(k => lnName(AU[k].line)).join(', ') +
          (old.length > 1 ? ' hold' : ' holds') +
          ' the plan written before: replace ' +
          (old.length > 1 ? 'them' : 'it') +
          ' with the plan of ' +
          name +
          '?'
      ))
    )
      return null;
    addStop();
    Object.keys(AU)
      .filter(k => k.startsWith(K + ':') && k != K + ':sit')
      .forEach(k => {
        const r = AU[k];
        if (r && auLine(P, r)) {
          const { g, a, len } = lineSpec(r.line);
          for (let i = a; i < a + len; i++) deps.dtc.clear(g, i);
        }
        delete AU[k];
      });
    const done = [],
      miss = [];
    for (const [k, lab, q] of parts) {
      P = deps.dtc.points();
      const wl = lineFor(P, 'whole');
      if (!wl || q.length > lineSpec(wl.n).len) {
        miss.push(lab);
        continue;
      }
      q.forEach((p, i) => deps.dtc.set(wl.g, wl.slot + i, { x: p.x, y: p.y, altFt: 0 }));
      AU[K + ':' + k] = { line: wl.n, x: q[0].x, y: q[0].y };
      done.push(lnName(wl.n) + ' ' + lab);
    }
    showLayer(GROUPS.line.layer);
    sync();
    dtc();
    if (!done.length) return { msg: 'No empty LINE left: each part of the plan needs a whole LINE.', bad: true };
    return {
      msg:
        name +
        ' added to the DTC: ' +
        done.join(', ') +
        (miss.length ? '. No empty LINE left for ' + miss.join(', ') + '.' : '.'),
      bad: !!miss.length,
    };
  }
  // + LINEn adds points one click at a time; once the line is complete the same button is "- LINEn" and deletes the line (after asking)
  function lineTool(n) {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return;
    const { g, len } = lineSpec(n);
    if (freeSlot(P, g, n) >= 0) return addStart(g, n);
    toast(
      lnName(n) +
        ' is full (' +
        len +
        (n <= 4 ? ' steerpoints' : ' points') +
        '), so nothing was added. Use DELETE → Lines → ' +
        n +
        ' to empty it first.',
      true
    );
  }
  // empties a whole line (its 6 steerpoints, or the 30 points of a SIT line); asks first unless `sure`
  async function lineDelete(n, sure) {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return toast('Open a DTC first.', true);
    const { g, a, len } = lineSpec(n);
    if (!lnUsed(P, n)) return toast(lnName(n) + ' is already empty, so nothing was removed.', true);
    addStop();
    if (!sure && !(await confirm('Delete all the ' + (n <= 4 ? 'steerpoints' : 'points') + ' of ' + lnName(n) + '?')))
      return;
    const have = new Set(lnPts(P, n).map(q => q.slot));
    for (let i = a; i < a + len; i++) if (g == 'line' || have.has(i)) deps.dtc.clear(g, i);
    dtc();
    toast(lnName(n) + ' emptied.');
  }
  // picture (official or imported), re-projected once and kept. The BMS folder picture (16k, 100+ MB) is not re-projected as a whole: it is
  // decoded off the main thread and cut into tiles on demand at full resolution, so the program stays usable while it loads.
  async function pictureOverlay(key) {
    if (OVC[key]) return OVC[key];
    const L = window.L,
      O = OVC; // the pictures of the theater that was shown when this started: a theater change meanwhile must not get a layer of the old one
    let url = BMS_MAP_URL,
      obj = null;
    if (key == 'sky') {
      // one preparation at a time: asking again while the picture is being prepared waits for the same layer (it would be decoded twice otherwise)
      O.skyP =
        O.skyP ||
        skyLayer().catch(e => {
          O.skyP = null;
          throw e;
        });
      return (O.sky = await O.skyP);
    }
    const img = new Image();
    if (key == 'img') {
      let b = OVC.imgBlob;
      if (!b) {
        try {
          b = await idb.get('mapimg');
        } catch (e) {
          /* none */
        }
      }
      if (!b) throw new Error('Import a map picture first.');
      url = obj = URL.createObjectURL(b);
    }
    img.src = url;
    await img.decode().catch(() => {
      throw new Error(
        key == 'img' ? 'The picture could not be read.' : 'The official BMS map could not be loaded (internet?).'
      );
    });
    const w = await warpImageAsync(img, undefined, undefined, undefined, p => note('Preparing the map picture…', p));
    if (obj) URL.revokeObjectURL(obj);
    LUM[key] = lumOf(w.canvas);
    return (OVC[key] = new L.CanvasOverlay(w.canvas, w.bounds, { interactive: false, opacity: 1, pane: 'tilePane' }));
  }
  // The picture of the BMS folder: the layer (core/skylayer.js) takes the file's name and size and reads it only when it has to be decoded, which is the first time.
  async function skyLayer() {
    if (!deps.localMapInfo && !deps.localMap) throw new Error('Not available here.');
    const info = deps.localMapInfo
      ? await deps.localMapInfo()
      : await deps.localMap().then(f => ({ name: f.name, size: f.size, read: async () => f }));
    const lay = await createSkyLayer({ L: window.L, info, db: idb, note, onSmall: sm => (LUM.sky = lumOf(sm)) });
    tileBar(lay);
    return lay;
  }
  // average brightness (0-1) of a picture; null when the pixels cannot be read (cross-origin picture)
  function lumOf(cv) {
    try {
      const t = document.createElement('canvas');
      t.width = t.height = 48;
      const x = t.getContext('2d');
      x.drawImage(cv, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data;
      let s = 0,
        n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (d[i + 3] > 200) {
          s += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
          n++;
        }
      return n ? s / n : null;
    } catch (e) {
      return null;
    }
  }
  // light bases get dark flight-plan colours. The official picture cannot be measured (cross-origin) and is a light chart.
  function setPalette() {
    const game = st.base == 'bms' || st.base == 'sky',
      light =
        st.base == 'topo' ||
        (st.base == 'coast' && st.cl) ||
        st.base == 'bms' ||
        ((st.base == 'img' || st.base == 'sky') && (LUM[st.base] == null || LUM[st.base] > 0.5));
    const np = game || light ? PAL.game : PAL.dark,
      ch = np !== pal;
    pal = np;
    host.style.setProperty('--plan', pal.plan);
    host.style.setProperty('--mate', pal.mate);
    host.style.setProperty('--halo', pal.halo);
    host.style.setProperty('--bull', pal.bull);
    host.style.setProperty('--dtcl', pal.dtc.line);
    host.classList.toggle('lt', light || game);
    host.classList.toggle('game', game || light); // the BMS colours (and their outlines) for every light map
    if (map)
      try {
        plRestyle(); // the places on the canvas take the colours of the map
      } catch (e) {
        /* the objects are not set up yet */
      }
    if (ch && map) {
      refresh();
      plan(deps.getC(), shownSel());
      dtc();
      bull(deps.getC());
      flights(deps.getC(), deps.getView(), shownSel());
      sams(deps.getC(), shownSel());
    }
  }
  async function setBase() {
    if (!map) return;
    const L = window.L,
      tok = ++baseTok;
    if (!baseOk(st.base)) st.base = 'sat';
    if (TL) {
      map.removeLayer(TL);
      TL = null;
    }
    if (OV) {
      map.removeLayer(OV);
      OV = null;
    }
    if (st.base == 'coast') {
      await mkCoastLayers();
      if (tok != baseTok) return;
    }
    map.removeLayer(G.coastD);
    map.removeLayer(G.coastL);
    G.coast = st.cl ? G.coastL : G.coastD;
    note('');
    const b = baseDef(st.base);
    host.classList.toggle('sat', st.base != 'coast');
    host.classList.toggle('cl', st.base == 'coast' && st.cl);
    setPalette();
    if (st.base == 'coast') {
      G.coast.addTo(map);
      return;
    }
    if (st.base == 'bms' || st.base == 'img' || st.base == 'sky') {
      note(st.base == 'sky' ? 'Reading the picture from the BMS folder…' : 'Loading the map picture…', -1);
      try {
        const o = await pictureOverlay(st.base);
        if (tok != baseTok) return;
        OV = o;
        o.addTo(map);
        o.bringToBack();
        note('');
        setPalette();
      } catch (e) {
        if (tok == baseTok) note(e.message);
      }
      return;
    }
    TL = L.tileLayer(b.url, {
      maxZoom: 18,
      maxNativeZoom: Math.min(18, b.maxNative || 13),
      subdomains: b.sub || 'abc',
      attribution: b.attr || '',
      crossOrigin: true,
    });
    TL.on('tileerror', () => note('No tiles received: check the internet connection.'));
    TL.on('tileload', () => note(''));
    TL.addTo(map);
    TL.bringToBack();
  }
  // objectives (factories, power plants, radars ...): read when a type is first switched on and drawn as dots, white whatever the owner. The state comes from the
  // campaign file (the features of the objectives that were hit): grey = damaged, black = destroyed (the other way round on light maps, where intact is black and
  // destroyed white). A click zooms to the maximum and shows the sub-objectives as smaller dots; the full names are written next to the objectives only at the maximum zoom.
  let OBL = null,
    OBLP = null,
    OBK = '',
    OBJB = new Set(),
    OSUB = null,
    OLBL = null,
    OSEL = null,
    OHOOK = false,
    OJ = [];
  const objClear = () => {
    if (OSUB) OSUB.clearLayers();
    if (OLBL) OLBL.clearLayers();
    OSEL = null;
    OSL = [];
  };
  const dotSize = () => {
    const z = Math.min(13, map ? map.getZoom() : 8);
    return Math.round((3 + (z - 5) * 1.25) * 10) / 10;
  }; // 3 px zoomed out, about 13 px at the maximum zoom
  const dotIcon = (state, sub, side, place) =>
    window.L.divIcon({
      className: 'nobj' + (sub ? ' sub' : '') + (place ? ' pl pl' + place : ''),
      html: '<i class="s' + state + (side == 'a' || side == 'e' ? ' o' + side : '') + '"></i>',
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
  // the features (name, value) of the damaged objectives, read once from the objective files: the percentage "operational" needs their values
  const FEATS = new Map();
  let FEATQ = false;
  // state of an objective (0 intact, 1 damaged, 2 destroyed = 0% operational) and its text; before the values are read the old rule is used (destroyed when every feature is)
  const objInfo = (o, fs) => {
    const base = objState(fs),
      ft = FEATS.get(o.id);
    if (!base || !ft) return { state: base, pct: null, txt: base ? (base == 2 ? ' · destroyed' : ' · damaged') : '' };
    const pct = operational(ft, fs),
      state = pct <= 0 ? 2 : 1;
    return { state, pct, txt: (state == 2 ? ' · destroyed' : ' · damaged') + ' · ' + pct + '% operational' };
  };
  const featLoad = list => {
    const todo = list.filter(o => !FEATS.has(o.id));
    if (!todo.length || FEATQ || !deps.objects) return;
    FEATQ = true;
    (async () => {
      for (let i = 0; i < todo.length; i += 30) {
        await Promise.all(
          todo.slice(i, i + 30).map(o =>
            deps.objects
              .features(o)
              .then(f =>
                FEATS.set(
                  o.id,
                  f.map(x => ({ name: x.name, value: x.value }))
                )
              )
              .catch(() => FEATS.set(o.id, null))
          )
        );
      }
      FEATQ = false;
      OBK = ''; // drawn again with the percentages
      objDraw();
    })();
  };
  const NAMEZ = 13; // the names are written from this zoom (the maximum of the base maps); above it the sub-objectives get theirs too
  let ABV = null,
    OSL = [],
    ABM = new Map(),
    ABACT = new Map();
  // the names next to the objectives (from NAMEZ) and to the sub-objectives (from zoom 14), in the view: each label is made once and kept with its
  // objective (r.lb), then only added or removed as the view moves (speed: no new elements at every move; the same labels as before)
  function objLabels() {
    if (!OLBL || !map) return;
    const z = map.getZoom();
    if (z < NAMEZ - 0.01) {
      OLBL.clearLayers();
      return;
    }
    const bd = map.getBounds().pad(0.1),
      L = window.L,
      want = new Set();
    let n = 0;
    const lab = (r, name, cls) => {
      if (!r.lb)
        r.lb = L.marker(r.ll, {
          interactive: false,
          keyboard: false,
          icon: L.divIcon({
            className: 'nobjl' + cls,
            html: '<span>' + deps.esc(name) + '</span>',
            iconSize: [0, 0],
            iconAnchor: [-9, 7],
          }),
        });
      want.add(r.lb);
    };
    OJ.forEach(r => {
      if (n > 400 || !bd.contains(r.ll) || !map.hasLayer(r.g)) return;
      n++;
      lab(r, r.o.name, '');
    });
    if (z >= 14)
      OSL.forEach(r => {
        if (bd.contains(r.ll)) lab(r, r.name, ' sl');
      });
    OLBL.eachLayer(m => {
      if (!want.has(m)) OLBL.removeLayer(m);
    });
    want.forEach(m => {
      if (!OLBL.hasLayer(m)) OLBL.addLayer(m);
    });
  }
  // only the dots in the view (and half a view around it, so that a pan does not show them appearing at the edges) are in the page: the others
  // wait in their objective record (r.m) and come back, the same, when the view reaches them. Thousands of dots out of the view were moved by
  // the map at every zoom and drawn at every pan for nothing.
  function objCull() {
    if (!map || !OJ.length || map._animatingZoom) return; // during a zoom animation the map is moving its markers: zoomend comes after it
    const bd = map.getBounds().pad(0.5);
    OJ.forEach(r => {
      if (r.cv) return; // a place: on the canvas, always in its layer
      if (bd.contains(r.ll)) {
        if (!r.in) {
          r.g.addLayer(r.m);
          r.in = true;
        }
      } else if (r.in) {
        r.g.removeLayer(r.m);
        r.in = false;
      }
    });
  }
  // the size of the dots follows the zoom; written only when it changes (a write makes the browser restyle every dot, and 'zoom' comes at every frame)
  let OSZ = '';
  const objSize = () => {
    const v = dotSize() + 'px';
    if (v === OSZ) return;
    OSZ = v;
    host.style.setProperty('--os', v);
    host.style.setProperty('--ss', Math.max(3, dotSize() * 0.62) + 'px');
    plRestyle();
  };
  // The political places (cities, towns, villages) are drawn on one canvas instead of one element each: they are most of the dots, and the
  // browser moved and drew every one of them at every pan and zoom. They look as the other dots (the colours of .nobj in the css: white /
  // grey / black, the other way round on light maps, the owner ring) without the soft shadow, and they stay below the other symbols as before.
  // The canvas does not take the mouse (it would cover the lines and rings below it): the dot under the mouse is found here, over the same
  // 22 px square as the other dots, for the tooltip and the click (a place opens its window at the first click).
  let PLR = null,
    PLT = null,
    PLH = null,
    PLHOOK = false;
  const PLF = { 1: 1.25, 2: 0.9, 3: 0.62 };
  const plRend = () => {
    if (!PLR) {
      const pn = map.createPane('placeP');
      pn.style.zIndex = 590;
      pn.style.pointerEvents = 'none';
      // the soft dark shadow of the dots (box-shadow 0 0 2px #0008 in the css): a thin dark ring just outside each circle (a canvas blur would
      // also darken the inside of the dot, which is a little transparent)
      const Cv = window.L.Canvas.extend({
        _fillStroke(ctx, layer) {
          if (layer.options.halo) {
            const p = layer._point,
              r = layer._radius + layer.options.weight / 2 + 0.6;
            ctx.save();
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = 'rgba(0,0,0,0.18)';
            ctx.stroke();
            ctx.restore();
            ctx.beginPath();
            ctx.arc(p.x, p.y, layer._radius, 0, Math.PI * 2);
          }
          window.L.Canvas.prototype._fillStroke.call(this, ctx, layer);
        },
      });
      PLR = new Cv({ pane: 'placeP', padding: 0.5 });
    }
    return PLR;
  };
  const plStyle = r => {
    const lt = host.classList.contains('lt'),
      s = r.state || 0,
      d = dotSize() * (PLF[r.pl] || 1);
    return {
      radius: Math.max(0.5, d / 2 - 0.25),
      weight: 1,
      opacity: 0.85,
      fillOpacity: 0.85,
      fillColor: (lt ? ['#000', '#8a8f98', '#fff'] : ['#fff', '#8a8f98', '#000'])[s],
      color: (lt ? s == 0 : s == 2) ? '#ffffffdd' : '#000000cc',
    };
  };
  // the owner ring (Colour by owner): 1.5 px around the dot, blue / red (cyan / orange-red on the BMS colours)
  const plRing = r => {
    const on = st.on.ocol && (r.side == 'a' || r.side == 'e');
    if (!on) {
      if (r.rg) {
        r.g.removeLayer(r.rg);
        r.rg = null;
      }
      return;
    }
    const game = host.classList.contains('game'),
      c = r.side == 'a' ? (game ? '#38d6f2' : '#4f8cff') : game ? '#ff3b1e' : '#ff5d5d',
      rad = (dotSize() * (PLF[r.pl] || 1)) / 2 + 0.75;
    if (!r.rg) {
      r.rg = window.L.circleMarker(r.ll, {
        renderer: plRend(),
        interactive: false,
        fill: false,
        weight: 1.5,
        opacity: 0.85,
        color: c,
        radius: rad,
      });
      r.g.addLayer(r.rg);
    } else r.rg.setStyle({ color: c }).setRadius(rad);
  };
  function plRestyle() {
    OJ.forEach(r => {
      if (!r.cv) return;
      const y = plStyle(r);
      r.m.setStyle(y).setRadius(y.radius);
      plRing(r);
    });
  }
  // the place under a point of the map container (the 22 px square of a dot), or null
  // while a point is placed on the map (a steerpoint, a line, an offset) the places do not take the click nor show the hand: the click is the map's
  const placingNow = () => host.classList.contains('adding') || host.classList.contains('placing');
  const plAt = pt => {
    if (placingNow()) return null;
    let b = null,
      bd = 1e9;
    OJ.forEach(r => {
      if (!r.cv || !map.hasLayer(r.g)) return;
      const q = map.latLngToContainerPoint(r.ll),
        dx = Math.abs(q.x - pt.x),
        dy = Math.abs(q.y - pt.y);
      if (dx <= 11 && dy <= 11 && dx + dy < bd) {
        bd = dx + dy;
        b = r;
      }
    });
    return b;
  };
  const plHooks = () => {
    if (PLHOOK) return;
    PLHOOK = true;
    const L = window.L,
      ct = map.getContainer();
    PLT = L.tooltip({ direction: 'top', offset: [0, -6], plk: true }); // plk: not closed by the sweep of the left-over tooltips (the canvas is not an element under the mouse)
    const over = ev =>
      ev &&
      ev.target &&
      ev.target.closest &&
      ev.target.closest('.leaflet-marker-icon, .leaflet-popup, .leaflet-control, .leaflet-tooltip');
    let raf = 0;
    map.on('mousemove', e => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = over(e.originalEvent) ? null : plAt(e.containerPoint);
        if (r === PLH) return;
        PLH = r;
        ct.classList.toggle('plh', !!r);
        if (r) map.openTooltip(PLT.setContent(r.tip), r.ll);
        else map.closeTooltip(PLT);
      });
    });
    map.on('mouseout movestart zoomstart', () => {
      PLH = null;
      ct.classList.remove('plh');
      map.closeTooltip(PLT);
    });
    // a click (or a double click) on a place is the place's, as on a dot: the map does not get it (no zoom, no click on what is below)
    const take = ev => {
      if (over(ev) || (map.dragging && map.dragging.moved())) return null;
      return plAt(map.mouseEventToContainerPoint(ev));
    };
    ct.addEventListener(
      'click',
      ev => {
        const r = take(ev);
        if (!r) return;
        ev.stopPropagation();
        r.act();
      },
      true
    );
    ct.addEventListener(
      'dblclick',
      ev => {
        if (take(ev)) ev.stopPropagation();
      },
      true
    );
  };
  function objDraw() {
    const on = OBJ_ALL.filter(([t]) => st.on['o' + t]);
    if (!map) return;
    if (!on.length) {
      objClear();
      return;
    }
    if (!OBL) {
      if (!OBLP && deps.objects)
        OBLP = deps.objects
          .list()
          .then(l => {
            OBL = l;
            objDraw();
          })
          .catch(e => {
            OBLP = null;
            toast('Objects: ' + ((e && e.message) || e), true);
            OBJ_ALL.forEach(([t]) => {
              st.on['o' + t] = false;
            });
            save();
            panel();
            sync();
          });
      return;
    }
    const C = deps.getC(),
      view = deps.getView(),
      key = (C && C.name) + '|' + (C && C.now) + '|' + view,
      L = window.L;
    if (!OSUB) {
      OSUB = L.layerGroup().addTo(map);
      OLBL = L.layerGroup().addTo(map);
    }
    if (!OHOOK) {
      OHOOK = true;
      map.on('moveend zoomend', objCull);
      map.on('moveend zoomend', objLabels);
      map.on('zoom zoomend', objSize);
      map.on('click', () => {
        if (OSEL) objClear();
      });
    }
    objSize();
    const abv = map.hasLayer(G.ab);
    if (abv !== ABV) {
      ABV = abv;
      OBK = '';
    } // the airport symbols stand in for the dots only while the Airbases layer is shown
    if (key != OBK) {
      OBJ_ALL.forEach(([t]) => {
        G['o' + t].clearLayers();
      });
      OBK = key;
      OBJB = new Set();
      OJ = [];
      ABACT.clear();
      objClear();
    }
    on.forEach(([t, lab]) => {
      if (OBJB.has(t)) return;
      OBJB.add(t);
      OBL.filter(o => o.type == t).forEach(o => {
        const fs = C && C.objFeat ? C.objFeat.get(o.id) : null,
          info = objInfo(o, fs),
          state = info.state,
          ll = toLL(o.e / FT_KM, o.n / FT_KM);
        const ow = C ? airbaseOwner(C, o.id) : null,
          side =
            ow == null || ow == 0 ? 'u' : ow == view || allyOf(C, ow, view) ? 'a' : hostileOf(C, ow, view) ? 'e' : 'x',
          g = G['o' + t],
          own = ow ? ' · ' + teamName(C.D, ow) + (side == 'x' ? ' (neutral)' : '') : '';
        const am = (t == 1 || t == 2) && abv ? ABM.get(o.id) : null,
          tip = deps.esc(o.name) + ' · ' + lab + own + info.txt,
          act = () => {
            if (OSEL === o.id)
              window.L.popup({ className: 'mpop', closeButton: false, autoPan: false, minWidth: 200, offset: [0, -6] })
                .setLatLng(ll)
                .setContent(objPopup(o.name, lab + info.txt, o.n, o.e))
                .openOn(map);
            else objOpen(o, ll, lab);
          };
        if (am) {
          ABACT.set(o.id, { g, run: act });
          am.setTooltipContent(tip);
          return;
        } // an airfield: its own symbol is the clickable one, no dot over it
        const pl = PLACE_LAYERS.find(p => p[0] == t); // a place: its buildings are not shown, a click opens the window at once
        if (pl) {
          plHooks();
          const r = { t, o, ll, g, cv: true, state, side, pl: pl[2], tip, rg: null, m: null, in: true };
          r.act = () =>
            window.L.popup({ className: 'mpop', closeButton: false, autoPan: false, minWidth: 200, offset: [0, -6] })
              .setLatLng(ll)
              .setContent(objPopup(o.name, lab + info.txt, o.n, o.e))
              .openOn(map);
          r.m = L.circleMarker(ll, { renderer: plRend(), interactive: false, halo: true, tip, ...plStyle(r) });
          r.m.pr = r; // (read by the tests: the ring, the record)
          g.addLayer(r.m);
          plRing(r);
          OJ.push(r);
          return;
        }
        const m = L.marker(ll, {
          icon: dotIcon(state, false, side, pl ? pl[2] : 0),
          keyboard: false,
          zIndexOffset: pl ? 60 : 100,
        })
          .bindTooltip(deps.esc(o.name) + ' · ' + lab + own + info.txt, { direction: 'top', offset: [0, -6] })
          .on('click', () => {
            if (OSEL === o.id || pl)
              window.L.popup({ className: 'mpop', closeButton: false, autoPan: false, minWidth: 200, offset: [0, -6] })
                .setLatLng(ll)
                .setContent(objPopup(o.name, lab + info.txt, o.n, o.e))
                .openOn(map);
            else objOpen(o, ll, lab);
          }); // 1st click: zoom in and show the sub-objectives; 2nd click: the menu
        OJ.push({ t, o, ll, g, m, in: false }); // put in its layer by objCull when it is in the view
      });
    });
    if (C && C.objFeat)
      featLoad(
        OBL.filter(
          o => on.some(([t]) => t == o.type) && !PLACE_LAYERS.some(p => p[0] == o.type) && objState(C.objFeat.get(o.id))
        )
      );
    objCull();
    objLabels();
  }
  // zoom to the objective and show its sub-objectives
  function objOpen(o, ll, lab) {
    const L = window.L,
      C = deps.getC(),
      fs0 = C && C.objFeat ? C.objFeat.get(o.id) : null,
      an = !(deps.anim && !deps.anim());
    objClear();
    OSEL = o.id;
    OSL = [];
    // One smooth zoom to the final view (the sub-objectives filling it), instead of a jump to zoom 13 and then a second zoom: the sub-objectives are
    // read first (the zoom waits for them a quarter of a second at most; if they are slower the old two steps are kept). The zoom is the light
    // animation of the map (the picture is scaled), also for more than 4 levels, where the map would jump without animation; the
    // sub-objectives are put on the map when the zoom has ended, so that the animation does not move them.
    const zoomTo = (c, z, done) => {
      const th = map.options.zoomAnimationThreshold;
      map.options.zoomAnimationThreshold = 20;
      let ok = false;
      const end = () => {
        if (ok) return;
        ok = true;
        map.options.zoomAnimationThreshold = th;
        if (done) done();
      };
      const moving = map.getZoom() != z || map.getCenter().distanceTo(c) > 0.5;
      if (moving) map.once('moveend', end);
      map.setView(c, z, { animate: an });
      if (!moving) end();
      else setTimeout(end, 1500); // a lost moveend never blocks the sub-objectives
    };
    const target = fs => {
      if (!fs || !fs.length) return [ll, Math.max(map.getZoom(), NAMEZ)];
      // magnifier: enlarge until the sub-objectives fill the view (up to zoom 18)
      const bd = L.latLngBounds([ll]);
      fs.forEach(f => bd.extend(toLL(f.e / FT_KM, f.n / FT_KM)));
      return [bd.getCenter(), Math.min(18, Math.max(NAMEZ, map.getBoundsZoom(bd, false, [50, 50])))];
    };
    const show = fs => {
      if (OSEL !== o.id) return;
      fs.forEach((f, k) => {
        const sv = fs0 && fs0[k] !== undefined ? featState(fs0[k]) : 0,
          txt = sv ? (sv == 2 ? ' · destroyed' : ' · damaged') : '',
          fl = toLL(f.e / FT_KM, f.n / FT_KM);
        OSL.push({ ll: fl, name: f.name });
        L.marker(fl, { icon: dotIcon(sv, true), keyboard: false, zIndexOffset: 150 })
          .bindTooltip(deps.esc(f.name) + txt, { direction: 'top', offset: [0, -4] })
          .bindPopup(() => objPopup(o.name, f.name + ' · ' + o.name + txt, f.n, f.e, f.name), {
            className: 'mpop',
            closeButton: false,
            autoPan: false,
            minWidth: 200,
          })
          .addTo(OSUB);
      });
      objLabels();
    };
    const fail = () => toast('The sub-objectives could not be read.', true);
    let late = false;
    const slow = setTimeout(() => {
      late = true;
      if (OSEL === o.id) zoomTo(...target(null));
    }, 250);
    deps.objects
      .features(o)
      .then(fs => {
        clearTimeout(slow);
        if (OSEL !== o.id) return;
        if (!late) zoomTo(...target(fs), () => show(fs));
        else {
          // slower than the quarter of a second: the first zoom is running or done, the second one goes to the sub-objectives
          const go = () => {
            if (OSEL !== o.id) return;
            if (fs.length) zoomTo(...target(fs), () => show(fs));
            else show(fs);
          };
          if (map._animatingZoom) map.once('zoomend', go);
          else go();
        }
      })
      .catch(() => {
        clearTimeout(slow);
        if (!late && OSEL === o.id) zoomTo(...target(null));
        fail();
      });
  }
  function objPopup(name, sub, n, e, short) {
    // short: the sub-objective's own name; the weapon target is "sub-objective - objective", a TGT steerpoint takes the sub-objective's name (BMS accepts long steerpoint names)
    const d = document.createElement('div');
    d.className = 'dtp';
    const nm = (short && String(short) !== name ? String(short) + WT_SEP + name : name).slice(0, NAME_MAX);
    d.innerHTML = `<div><b>${deps.esc(nm)}</b></div><div class="hint" style="min-height:0">${deps.esc(sub)} · ${fmtLL(...toLL(e / FT_KM, n / FT_KM))}</div><div class="bar" style="margin:6px 0 0"><button type="button" class="btn" data-a="wt">Add as weapon target</button><button type="button" class="btn" data-a="st" title="Keep it as a TGT steerpoint (STPT ${STPT_RANGE.prec})">＋ TGT STPT</button></div><div class="hint err" style="color:#ff6b6b;min-height:0"></div>`;
    const err = t => {
      d.querySelector('.err').textContent = t;
    };
    d.querySelector('[data-a=wt]').onclick = async () => {
      if (!EDIT) return;
      const r = await deps.dtc.wtPut({ n, e, elv: 0, name: nm });
      if (r == 'full') return err('No free weapon target left in the DTC.');
      if (r == 'ok') {
        map.closePopup();
        dtc();
        toast('Weapon target added: ' + nm);
      }
    };
    d.querySelector('[data-a=st]').onclick = async () => {
      if (!EDIT) return;
      const P = deps.dtc.points(),
        slot = P ? freeSlot(P, 'prec') : -1;
      if (slot < 0) return err('There is no free TGT Steerpoint (STPT ' + STPT_RANGE.prec + ').');
      const alt = deps.dtc.elev ? await deps.dtc.elev({ n, e }) : 0,
        sn = tgtName(short || name) || 'Map STPT ' + (GROUPS.prec.first + slot);
      deps.dtc.set('prec', slot, { x: e / FT_KM, y: n / FT_KM, altFt: alt, name: sn });
      map.closePopup();
      dtc();
      toast('Added as STPT ' + (GROUPS.prec.first + slot) + '.');
    };
    return ro(d);
  }
  function sync() {
    if (DRY) return; // an AUTO previewed: nothing is drawn, said or kept
    unitVis();
    host.classList.toggle('names', !!st.on.names);
    const nb = $('mpnm');
    if (nb) nb.classList.toggle('g', !st.on.names);
    host.classList.toggle('nofd', !st.on.fd);
    host.classList.toggle('ocol', !!st.on.ocol);
    const vw = !!(VIEWF && VIEWC === deps.getC());
    MAP_LAYERS.forEach(([k]) => {
      if (st.on[k] && !(vw && VIEWHIDE.includes(k))) G[k].addTo(map);
      else map.removeLayer(G[k]);
    });
    if (G.off) {
      if (vw) map.removeLayer(G.off);
      else G.off.addTo(map);
    }
    if (st.on.msa) G.msaS.addTo(map);
    else map.removeLayer(G.msaS);
    if (!!st.on.hm !== HMON) {
      HMON = !!st.on.hm;
      harmDraw();
    }
    ['fa', 'oc', 'ar', 'ts', 'sk', 'ib', 'cs'].forEach(k => {
      if (!!st.on[k] !== AAON[k]) {
        AAON[k] = !!st.on[k];
        aaDraw(k);
      }
    });
    objDraw();
    radarCov();
    msaDraw();
  }

  // a country that is neither with us nor against us is neutral (core/coalitions.js), not hostile
  const side = m => (m.ally ? 'friend' : m.hostile ? 'hostile' : 'neutral');
  const isBrigade = m => m.u.kind == 'gnd' && m.u.c.t == 2;
  // as BMS: the battalions or the brigades, never both (Brigades next to Enemy units and Friendly units: st.on.be, st.on.bf). With the brigades on,
  // every battalion goes but the SAM sites: their ring would have no symbol (user, 1.5.0-beta.106)
  const shownU = m => m.u.kind != 'gnd' || m.sam || !!m.subs == !!(m.ally ? st.on.bf : st.on.be);
  // units and SAM rings (campaign / faction change)
  // the ring of a SAM (km): the range of its pre-planned threat in Ppt.ini when the list has one, else the range of its unit class (the same on the
  // Map page, SEAD and DEAD)
  function samRng(name, rng) {
    const k = pptForUnit(name);
    return k >= 0 && PPT[k] && PPT[k][1] > 1000 ? Math.round((PPT[k][1] / FT_KM) * 10) / 10 : rng;
  }
  function units(C, view) {
    const L = window.L;
    ['uf', 'ue'].forEach(k => G[k].clearLayers());
    G.su.clearLayers();
    UL = [];
    if (!C) return;
    UL = mapUnits(C, view).filter(m => m.spotted);
    UL.forEach(m => {
      if (m.sam) m.rng = samRng(m.name, m.rng);
    }); // same ring as the pre-planned threat of the list
    UL.forEach(m => {
      const s = unitSymbol(m.cat, side(m), { sea: m.u.kind == 'sea', brigade: isBrigade(m) });
      const tip =
        '<b>' +
        deps.esc(m.bn) +
        '</b><br>' +
        (m.unk ? 'Spotted, not identified · ' : deps.esc(m.name) + ' · ' + deps.esc(m.cat) + ' · ') +
        deps.esc(teamName(C.D, m.owner)) +
        (m.sam || m.navSam ? '<br>Range ' + m.rng + ' km (low ' + m.low + ' km)' : '') +
        (m.u.kind == 'sea' && patrolBoat(m) ? '<br>MANPADS ' + m.low + ' km, under 15,000 ft' : '') +
        (m.telar >= 0
          ? m.telar
            ? '<br>TELARs ' + m.telar
            : '<br><b style="color:#ff8a8a">No TELAR</b>'
          : m.noFcr
            ? '<br><b style="color:#ff8a8a">No FCR</b>'
            : '') +
        (m.carrier
          ? '<br>' +
            deps.esc(m.carrier.name) +
            (m.carrier.tcn ? ' · TACAN ' + m.carrier.tcn : '') +
            (m.carrier.uhf ? ' · UHF ' + m.carrier.uhf : '')
          : '');
      const mk = L.marker(m.ll, {
        icon: L.divIcon({
          className: s.gk == 'hq' ? 'nsym hq' : 'nsym',
          html: s.html + '<i class="nm">' + deps.esc(m.bn) + '</i>',
          iconSize: [s.w, s.h],
        }),
        keyboard: false,
        zIndexOffset: m.sam ? 800 + Math.round(Math.min(m.rng || 0, 190)) : m.ally ? 0 : m.unk ? 100 : 200,
      }).bindTooltip(tip, { direction: 'top', offset: [0, -s.h / 2] }); // exact position; when icons overlap the SAM / air defense units are on top (the dangerous ones), the longest range on top (SA-10 over SHORAD), then the enemy ones
      if (!m.ally || (deps.details && deps.details.ok()))
        mk.bindPopup(() => ro(withDetails(m.ally ? allyPopup(m) : samPopup(m), m)), {
          className: 'mpop',
          closeButton: false,
          autoPan: false,
          minWidth: 190,
          maxWidth: 420,
        }); // an enemy unit can become a PPT threat
      m.mk = mk;
      mk._unit = { m, s, tip };
      if (m.sam) G.su.addLayer(mk);
      else if (shownU(m)) mk.addTo(G[m.ally ? 'uf' : 'ue']);
    });
  }
  // ---- the units on one point (core/mapstack.js): open in two columns, or the first one with their number; a click on it goes nearer and opens them
  let stkT = false;
  function stackSoon() {
    if (stkT) return;
    stkT = true;
    queueMicrotask(() => {
      stkT = false;
      stacks(false);
    });
  }
  // the symbols are smaller when the map is far (.zlo, .zmid of style-03.css)
  const stkK = z => (z < 8 ? 0.55 : z < 9.5 ? 0.8 : 1);
  function stacks(anim) {
    if (!map) return;
    const z = map.getZoom(),
      k = stkK(z),
      V = UL.filter(m => m.mk && m.mk._map && m.mk._icon),
      S = stacksOf(V),
      inS = new Set(S.flat()),
      pts = [
        ...S.map(g => ({ g, n: g.length, m: g[0] })),
        ...V.filter(m => !inS.has(m)).map(m => ({ g: null, n: 1, m })),
      ];
    const at = {}, // the places in px for each zoom asked
      PX = zz => at[zz] || (at[zz] = pts.map(q => Object.assign(xy(map.project(q.m.ll, zz)), { n: q.n }))),
      fits = (q, zz) => {
        if (zz >= STACK_ALL || zz < STACK_MIN) return zz >= STACK_ALL;
        const P = PX(zz),
          n = pts.indexOf(q);
        return stackFits(
          P[n],
          P.filter((_, i) => i !== n),
          28 * stkK(zz),
          Math.max(...q.g.map(m => m.mk._unit.s.h)) * stkK(zz)
        );
      };
    V.filter(m => !inS.has(m)).forEach(m => stkPut(m, null, anim));
    pts.forEach(q => {
      if (!q.g) return;
      const g = q.g,
        h = Math.max(...g.map(m => m.mk._unit.s.h)) * k;
      if (fits(q, z)) {
        const P = stackPlaces(g.length, 28 * k, h);
        g.forEach((m, i) => stkPut(m, { dx: P[i][0], dy: P[i][1], side: P[i][2] }, anim));
      } else {
        g.forEach((m, i) =>
          stkPut(
            m,
            i
              ? { hide: true }
              : {
                  n: g.length,
                  tip: `<b>${g.length} units here</b><br>${g.map(o => deps.esc(o.bn) + (o.unk || o.name == o.bn ? '' : ' · ' + deps.esc(o.name))).join('<br>')}<br><i>Click to see each one</i>`,
                  go: () => {
                    let zz = Math.max(Math.floor(z * 2) / 2 + 0.5, STACK_MIN);
                    while (zz < STACK_ALL && !fits(q, zz)) zz += 0.5;
                    g[0].mk.closeTooltip();
                    // after this click: with no animation the group opens at once, and the same click would open a popup too
                    setTimeout(() => map.setView(g[0].ll, zz, { animate: !deps.anim || deps.anim() }));
                  },
                },
            anim
          )
        );
      }
    });
  }
  const xy = p => ({ x: p.x, y: p.y });
  // one symbol: its shift from the point (the marker stays on it), its name, its badge, what a click does
  function stkPut(m, o, anim) {
    const mk = m.mk,
      { s, tip } = mk._unit,
      i = mk._icon,
      key = o ? [o.hide, o.n, o.dx, o.dy, o.side].join() : '';
    if ((i.dataset.stk || '') === key && mk._stkI === i) return;
    const was = [i.style.marginLeft, i.style.marginTop],
      first = mk._stkI !== i,
      dx = (o && o.dx) || 0,
      dy = (o && o.dy) || 0;
    mk._stkI = i;
    i.dataset.stk = key;
    i.style.marginLeft = -s.w / 2 + dx + 'px';
    i.style.marginTop = -s.h / 2 + dy + 'px';
    i.classList.toggle('sth', !!(o && o.hide));
    ['l', 'r', 't'].forEach(c => i.classList.toggle('st' + c, !!o && o.side == c));
    let b = i.querySelector('.stn');
    if (o && o.n) {
      if (!b) i.appendChild((b = Object.assign(document.createElement('b'), { className: 'stn' })));
      b.textContent = String(o.n);
    } else if (b) b.remove();
    const T = mk.getTooltip(),
      pop = mk.getPopup(),
      P = window.L.point;
    if (T) {
      T.options.offset = P(dx, dy - s.h / 2);
      mk.setTooltipContent(o && o.tip ? o.tip : tip);
    }
    if (pop) pop.options.offset = P(dx, dy + 7);
    if (mk._stkGo) mk.off('click', mk._stkGo);
    mk._stkGo = null;
    if (pop) {
      mk.off('click', mk._openPopup, mk);
      if (!(o && o.go)) mk.on('click', mk._openPopup, mk);
    }
    if (o && o.go) mk.on('click', (mk._stkGo = o.go));
    if (anim && !first && !(o && o.hide) && (!deps.anim || deps.anim()))
      i.animate(
        [
          { marginLeft: was[0], marginTop: was[1] },
          { marginLeft: i.style.marginLeft, marginTop: i.style.marginTop },
        ],
        { duration: 180, easing: 'ease-out' }
      );
  }
  // SAM range rings. With the "crossing" switch on and a flight selected, only the enemy rings that touch its flight plan are drawn (thicker).
  // an enemy SAM unit that already has a SAM pre-planned threat of the DTC on it (same place, with its ring): only the red PPT ring is shown
  function pptCovers(m) {
    const P = deps.dtc && deps.dtc.points();
    return (
      !!P &&
      P.ppt.some(p => !p.empty && p.rngNm > 0.5 && isSamPpt(p.name) && Math.hypot(p.x - m.u.x, p.y - m.u.y) < 0.5)
    );
  }
  function sams(C, f) {
    const L = window.L;
    ['sf', 'se'].forEach(k => G[k].clearLayers());
    SAMR = [];
    if (!C) return;
    const r = f ? flightRoute(C, f) : [],
      only = !!st.on.sx && r.length > 0;
    SX = only;
    UL.forEach(m => {
      m.hit = false;
    });
    UL.filter(m => (m.sam && !m.noFcr) || m.navSam).forEach(m => {
      // no FCR: no ring; a ship with a SAM has its ring too
      const hit = !m.ally && only && crossesRoute(r, m.u.x, m.u.y, m.rng);
      m.hit = hit;
      if (!m.ally && only && !hit) return;
      if (!m.ally && !m.hostile) return; // a neutral unit is no threat: no ring
      if (!m.ally && pptCovers(m)) return; // its red PPT ring is drawn instead
      const sty = pal.sam[m.ally ? 'ally' : 'foe'],
        fo = (st.on.ringfill == null ? 8 : st.on.ringfill) / 100;
      L.circle(m.ll, {
        radius: m.rng * 1000,
        color: sty.c,
        weight: hit ? 2.8 : sty.w,
        dashArray: sty.d,
        fillColor: sty.c,
        fillOpacity: hit && fo > 0 ? Math.max(0.2, fo + 0.1) : fo,
        interactive: false,
      }).addTo(G[m.ally ? 'sf' : 'se']);
      if (!m.ally) SAMR.push(m);
    });
    // the enemy patrol boats (no SAM of their class, a ring against low targets: their MANPADS, under 15,000 ft): a thin dashed ring
    UL.filter(m => m.u.kind == 'sea' && m.hostile && patrolBoat(m)).forEach(m => {
      if (only && !crossesRoute(r, m.u.x, m.u.y, m.low)) return;
      L.circle(m.ll, {
        radius: m.low * 1000,
        color: pal.sam.foe.c,
        weight: 1.2,
        dashArray: '3 4',
        fill: false,
        interactive: false,
      }).addTo(G.se);
    });
    // WEZ exposure time of the selected flight: on every enemy ring it crosses, the minutes spent inside (the total is in the label of the flight)
    if (st.on.wz && f && f.wps) {
      const list = UL.filter(m => m.sam && !m.noFcr && m.hostile && m.spotted),
        z = wezOf(
          f.wps,
          list.map(m => ({ x: m.u.x, y: m.u.y, rng: m.rng, name: m.name }))
        );
      (z ? z.per : []).forEach(p => {
        const m = list[p.i],
          min = p.ms / 60000;
        L.marker(toLL(m.u.x, m.u.y + m.rng), {
          icon: L.divIcon({
            className: 'wzl',
            html: `<span>${deps.esc(m.name)} · ${min < 10 ? min.toFixed(1) : Math.round(min)} min</span>`,
            iconSize: [0, 0],
          }),
          interactive: false,
          keyboard: false,
          zIndexOffset: 900,
        }).addTo(G.se);
      });
    }
    unitVis();
  }
  // SAM units follow their range: visible when their unit layer is on, or their range layer is on (enemy: only the ones crossing the plan when that filter is on)
  // the JTAC unit of the selected flight (CAS missions): the same rule as the datacard
  function jtacOf() {
    const C = deps.getC(),
      f = shownSel();
    if (!C || !f) return null;
    try {
      const b = jtacPick(C, f);
      return b ? b.u : null;
    } catch (e) {
      return null;
    }
  }
  function unitVis() {
    const sj = !!st.on.sj,
      jt = sj ? jtacOf() : null;
    UL.filter(m => !m.sam && m.mk).forEach(m => {
      const g = G[m.ally ? 'uf' : 'ue'];
      if (sj && m.ally ? m.u === jt : shownU(m)) g.addLayer(m.mk);
      else g.removeLayer(m.mk);
    }); // "JTAC only": that unit alone - and none when the flight has no JTAC
    UL.filter(m => m.sam && m.mk).forEach(m => {
      const on = m.ally ? (st.on.uf && !sj) || st.on.sf : st.on.ue || (st.on.se && (!SX || m.hit)); // allied air defense: not part of "JTAC only" (its own range switch still shows it)
      if (on) G.su.addLayer(m.mk);
      else G.su.removeLayer(m.mk);
    });
  }
  // an enemy unit can be added to the open DTC (click on the unit): a SAM / AAA unit becomes a pre-planned threat (name from the list, ring = its range),
  // any other unit a precision target
  // the popup of a unit: its side and name, what it is, its range and place; the buttons on one row; a line of help
  function unitBox(m, btn, hint) {
    const w = document.createElement('div'),
      k = pptForUnit(m.name), // a unit with no range of its own: the ring of its pre-planned threat (SA-19)
      nm = m.sam || m.navSam ? m.rng / 1.852 : k >= 0 && m.u.kind == 'gnd' ? pptRng(PPT[k]) : 0,
      X = deps.details && deps.details.ok(),
      row = (k, v, c = '') => `<span>${k}</span><b${c}>${v}</b>`,
      dead = m.telar == 0 ? 'No TELAR' : m.noFcr ? 'No FCR' : '';
    w.className = 'dtp unb';
    w.innerHTML = `${unitHead(m)}<div class="ung">${row('Type', m.unk ? 'Not identified' : m.name == m.bn || m.name == m.cat ? deps.esc(m.cat) : deps.esc(m.name) + ' · ' + deps.esc(m.cat))}${
      nm
        ? row(
            'Range',
            nm.toFixed(1) + ' NM' + (dead ? ' · ' + dead : m.telar > 0 ? ' · ' + m.telar + ' TELAR' : ''),
            dead ? ' class="bad"' : ''
          )
        : ''
    }${m.subs ? row(m.ally ? 'Battalions' : 'Battalions seen', m.subs.length) : ''}${X && m.u.c && !m.unk ? row('Vehicles', '…', ' data-a="cnt"') : ''}${row('Position', fmtLL(m.ll[0], m.ll[1]))}</div><div class="unbar">${btn}</div>${hint ? `<div class="hint">${hint}</div>` : ''}`;
    return w;
  }
  const unitHead = m => `<div class="unh">${flagSvg(teamName(deps.getC().D, m.owner))}<b>${deps.esc(m.bn)}</b></div>`;
  const allyPopup = m => unitBox(m, '', '');
  // Details (1.5.0-beta.11): the vehicles of the battalion with how many are left, each one opens its entry of the TacRef; a type with
  // none left is red and opens too. A unit with one type opens it at once.
  let BACK = null; // the unit whose list opens at once: back from its entry of the TacRef
  function withDetails(w, m) {
    const X = deps.details,
      bar = w.querySelector('.unbar');
    if (!X || !X.ok() || !bar || !m.u.c || m.unk) return w; // not identified: no vehicles
    const b = document.createElement('button'),
      cnt = w.querySelector('[data-a=cnt]'),
      sum = L => L.reduce((t, v) => t + v.left, 0) + ' of ' + L.reduce((t, v) => t + v.all, 0),
      list = X.list((m.ids || [m.u]).map(u => [u.c.i, u.roster])); // a brigade: its battalions (of the enemy: the ones identified)
    list.then(L => {
      cnt.textContent = L.length ? sum(L) : '--';
    });
    b.type = 'button';
    b.className = 'btn g';
    b.dataset.a = 'det';
    b.dataset.look = '';
    b.textContent = 'Details';
    bar.prepend(b);
    const relay = () => {
      // the size of the popup follows the new content (update() would build the content again)
      const p = m.mk.getPopup();
      p._updateLayout();
      p._updatePosition();
    };
    const open = (v, L) => {
      map.closePopup();
      X.open(v.i, m.bn, () => {
        const q = UL.find(x => x.u === m.u);
        if (!q || !q.mk._map) return; // another campaign, or its layer is off
        BACK = L.length > 1 ? { u: m.u, L } : null;
        q.mk.openPopup();
        BACK = null;
      });
    };
    const show = L => {
      const old = [...w.childNodes];
      w.classList.add('unl');
      w.innerHTML = `${unitHead(m)}<div class="hint">${m.name == m.bn ? '' : deps.esc(m.name) + ' · '}${sum(L)} vehicles</div><div class="dtv">${L.map(
        (v, k) =>
          `<button type="button" class="${v.left ? '' : 'gone'}${v.i < 0 ? ' noe' : ''}" data-look data-k="${k}"><span>${deps.esc(v.n)}</span><b>${v.left}<i>/${v.all}</i></b></button>`
      ).join(
        ''
      )}</div><div class="unbar"><button type="button" class="btn g" data-look data-a="bk">‹ Back</button></div>`;
      w.querySelectorAll('.dtv button').forEach(
        x =>
          (x.onclick = later(() => {
            const v = L[+x.dataset.k];
            if (v.i < 0) toast(v.n + ' is not in the TacRef.', true);
            else open(v, L);
          }))
      );
      w.querySelector('[data-a=bk]').onclick = later(() => {
        w.classList.remove('unl');
        w.replaceChildren(...old);
        relay();
      });
    };
    b.onclick = later(async () => {
      b.disabled = true;
      const L = await list;
      b.disabled = false;
      if (!w.isConnected) return; // the popup was closed while the files were read
      if (!L.length) return toast('The game data has no vehicles for this unit.', true);
      if (L.length == 1 && L[0].i >= 0) return open(L[0], L);
      show(L);
      relay();
    });
    if (BACK && BACK.u === m.u) show(BACK.L);
    return w;
  }
  function samPopup(m) {
    const P = deps.dtc && deps.dtc.points(),
      k = pptForUnit(m.name),
      en = k >= 0 ? PPT[k] : null,
      g = m.sam || en ? 'ppt' : 'prec';
    const slot = P ? freeSlot(P, g) : -1,
      name =
        g == 'prec'
          ? tgtName(m.bn)
          : en
            ? en[0]
            : String(m.name)
                .replace(/[\s,]+/g, ' ')
                .trim()
                .slice(0, 6),
      rngNm = en ? pptRng(en) : m.sam ? m.rng / 1.852 : 0;
    const what = g == 'ppt' ? 'Pre-planned' : 'precision target',
      btn = slot >= 0 ? 'Add STPT ' + (GROUPS[g].first + slot) : g == 'ppt' ? 'Add PPT' : 'Add TGT';
    const have = P ? P[g].find(q => !q.empty && Math.hypot(q.x - m.u.x, q.y - m.u.y) < 0.5) : null;
    if (have) {
      // already in the DTC: the same unit offers to remove it
      const n = GROUPS[g].first + have.slot,
        w = unitBox(
          m,
          `<button class="btn g rd" data-a="rm">Remove STPT ${n}</button>`,
          `In the DTC as STPT ${n}${have.name ? ' (' + deps.esc(have.name) + ')' : ''}.`
        );
      w.querySelector('[data-a=rm]').onclick = () => {
        deps.dtc.clear(g, have.slot);
        map.closePopup();
        sync();
        dtc();
        toast('STPT ' + (GROUPS[g].first + have.slot) + ' removed from the DTC.');
      };
      return w;
    }
    const w = unitBox(
      m,
      `<button class="btn" data-a="ppt">${btn}</button>`,
      !P
        ? 'Open a DTC to add it.'
        : slot < 0
          ? 'No free slot left for this kind of point.'
          : g == 'prec'
            ? 'Target steerpoint ' + deps.esc(name) + '.'
            : 'Pre-planned threat ' +
              (en ? deps.esc(en[2]) + (rngNm ? ', ring ' + rngNm.toFixed(1) + ' NM' : '') : deps.esc(name)) +
              '.'
    );
    w.querySelector('[data-a=ppt]').onclick = () => {
      if (!P) {
        toast('Open a DTC first: the point is added to it.', true);
        return;
      }
      if (slot < 0) {
        toast('No free ' + what + ' slot left in the DTC.', true);
        return;
      }
      deps.dtc.set(
        g,
        slot,
        g == 'ppt' ? { x: m.u.x, y: m.u.y, altFt: 0, name, rngNm } : { x: m.u.x, y: m.u.y, altFt: 0, name }
      );
      map.closePopup();
      showLayer(GROUPS[g].layer);
      sync();
      dtc();
      toast('STPT ' + (GROUPS[g].first + slot) + ' added to the DTC as a ' + what.toLowerCase() + ' (' + m.name + ').');
    };
    return w;
  }
  // flights as radar tracks at the campaign time: hollow square, speed vector, callsign and basics
  function flights(C, view, sel) {
    const L = window.L;
    G.ff.clearLayers();
    G.fe.clearLayers();
    if (!C || C.now == null) return;
    const mates = [0, 1, 2, 3, 4, 5, 6, 7].filter(t => allyOf(C, t, view));
    C.units.forEach(f => {
      if (f.kind != 'flight') return;
      const s = flightNow(C, f);
      if (!s) return;
      const ally = allyOf(C, f.owner, view);
      if (!ally && !C.isTe && !spottedBy(f, mates)) return; // a TE has nothing spotted (no time has run): every flight
      if (ally && st.on.fs && !SUPPORT.has(deps.flightInfo(f).cat)) return; // "support only": tankers, AWACS, airlift, CSAR...
      // an enemy flight spotted but not identified: the same square, with the name BANDIT (user, 1.5.0-beta.108)
      const bandit = !ally && !C.isTe && !identifiedBy(f, mates),
        col = ally ? pal.trk : pal.foe,
        info = bandit ? { cs: 'BANDIT', text: 'BANDIT · not identified' } : deps.flightInfo(f),
        g = G[ally ? 'ff' : 'fe'],
        fl = Math.round(s.altFt / 100);
      const ahead = (s.gsKt * 1.852 * 2) / 60 / 111.12; // 2 minutes of flight, degrees of latitude (small-scale vector)
      const rad = (s.hdg * Math.PI) / 180,
        end = [
          s.ll[0] + ahead * Math.cos(rad),
          s.ll[1] + (ahead * Math.sin(rad)) / Math.cos((s.ll[0] * Math.PI) / 180),
        ];
      if (pal === PAL.game)
        L.polyline([s.ll, end], { color: '#000', weight: 4.6, opacity: 1, lineCap: 'butt', interactive: false }).addTo(
          g
        ); /* BMS colours: a black edge round the vector and the dots */
      L.polyline([s.ll, end], { color: col, weight: 1.6, interactive: false }).addTo(g);
      const back = flightTrail(C, f, s); // the track behind the aircraft: dots over the last 90 seconds (one dotted line, so there is little to draw)
      if (back.length > 1 && pal === PAL.game)
        L.polyline(back, {
          color: '#000',
          weight: 6.2,
          opacity: 1,
          lineCap: 'round',
          dashArray: '0.1 7',
          interactive: false,
        }).addTo(g);
      if (back.length > 1)
        L.polyline(back, {
          color: col,
          weight: 3,
          opacity: 0.85,
          lineCap: 'round',
          dashArray: '0.1 7',
          interactive: false,
        }).addTo(g);
      const mark = `<svg width="14" height="14" viewBox="0 0 14 14"><rect x=".25" y=".25" width="13.5" height="13.5" class="ol"/><rect x="2.75" y="2.75" width="8.5" height="8.5" class="ol"/><rect x="2" y="2" width="10" height="10" class="${f === sel ? 'sel' : ''}${deps.canSelect && !deps.canSelect(f) ? ' ns' : ''}" style="--c:${col}"/></svg>`,
        html = `${mark}<span class="trl" style="color:${col};--c:${col}">${deps.esc(info.cs)}<br>${String(fl).padStart(3, '0')} ${s.gsKt}</span>`;
      L.marker(s.ll, {
        icon: L.divIcon({ className: ally ? 'trk al' : 'trk', html, iconSize: [14, 14] }),
        zIndexOffset: 500,
        keyboard: false,
      })
        .on('click', () => {
          if (ally && EDIT && deps.selectFlight) deps.selectFlight(f);
        }) // an enemy flight cannot be selected: no flight plan, no datacard
        .bindTooltip(
          deps.esc(info.text) +
            '<br>FL' +
            String(fl).padStart(3, '0') +
            ' · ' +
            s.gsKt +
            ' kt · ' +
            Math.round(s.mhdg) +
            '°',
          { direction: 'right', offset: [10, 0] }
        )
        .addTo(g);
    });
  }

  // selected flight plan: line with a halo, steerpoints (circle / triangle, hollow, click to fill and read), leg distances and a label box.
  // Line and steerpoints are in the "fp" layer, leg distances and the label box in "fd", the package mates in "pk". Lines go to their own pane, above rings and units.
  // ---- MSA and ERAA (filter "MSA and ERAA" of Display) ----
  // route: the bands (5 NM red, 22 NM blue; their opacity is the slider), the MSA label of each leg and one ERAA label; airbases: the symbol of the airbase the flight takes off
  // from, the others when the mouse is on them. All from the terrain of the BMS folder (deps.msa), information only.
  let MSAT = 0,
    MSAHOME = null,
    MSAHOV = null,
    MSANOTE = false;
  const msaZ = () => (map ? map.getZoom() : 8);
  function msaMark(ll, secs, hov) {
    const L = window.L,
      sy = msaSymbol(secs, msaZ(), magAt(...fromLL(ll[0], ll[1]))); // the bearings of the sectors magnetic, with the variation of the place
    return L.marker(ll, {
      icon: L.divIcon({ className: hov ? 'msas fxh' : 'msas', html: sy.html, iconSize: [0, 0] }), // fxh: the symbol under the mouse fades in
      interactive: false,
      keyboard: false,
      zIndexOffset: hov ? -50 : -90,
    });
  }
  function msaSyms() {
    if (!map || !G.msaS) return;
    G.msaS.clearLayers();
    if (!st.on.msa) return;
    if (MSAHOME && MSAHOME.secs) msaMark(MSAHOME.ll, MSAHOME.secs, false).addTo(G.msaS);
    if (MSAHOV && MSAHOV.secs && !(MSAHOME && MSAHOME.id === MSAHOV.id))
      msaMark(MSAHOV.ll, MSAHOV.secs, true).addTo(G.msaS);
  }
  async function msaHover(a) {
    if (!a || !st.on.msa || !deps.msa) {
      MSAHOV = null;
      return msaSyms();
    }
    const id = a.id;
    MSAHOV = { id, ll: a.ll, secs: null };
    let secs = null;
    try {
      secs = await deps.msa.base(a.x, a.y);
    } catch (e) {
      secs = null;
    }
    if (MSAHOV && MSAHOV.id === id) {
      MSAHOV.secs = secs;
      msaSyms();
    }
  }
  const msaNote = () => {
    if (MSANOTE) return;
    MSANOTE = true;
    toast('MSA: the terrain heights need the BMS install folder (desktop app, Settings).', true);
  };
  async function msaDraw() {
    if (!map || !G.msa) return;
    const tk = ++MSAT,
      L = window.L,
      C = deps.getC(),
      f = shownSel();
    G.msa.clearLayers();
    MSAHOME = null;
    msaSyms();
    if (!st.on.msa || !deps.msa || !C || !f || !f.wps || f.wps.length < 2) return;
    const r = flightRoute(C, f);
    // the airbase the flight takes off from (the same rule as the colour of the airbases)
    const w0 = f.wps[0],
      home = nearAb(C, w0.x, w0.y),
      ab = home ? mapAirbases(C.D).find(a => a.id == home[0]) : null;
    if (ab && ab.x !== undefined)
      deps.msa
        .base(ab.x, ab.y)
        .then(secs => {
          if (tk !== MSAT) return;
          if (!secs) return msaNote();
          MSAHOME = { id: ab.id, ll: ab.ll, secs };
          msaSyms();
        })
        .catch(() => {});
    let m = null;
    try {
      m = await deps.msa.route(f);
    } catch (e) {
      m = null;
    }
    if (tk !== MSAT || !st.on.msa) return;
    if (!m) return msaNote();
    const op = (st.on.msaop == null ? 14 : st.on.msaop) / 100,
      ring = (a, b, h) => {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1,
          nx = (-dy / d) * h,
          ny = (dx / d) * h;
        return [
          [a.x + nx, a.y + ny],
          [b.x + nx, b.y + ny],
          [b.x - nx, b.y - ny],
          [a.x - nx, a.y - ny],
        ].map(q => toLL(q[0], q[1]));
      },
      band = (h, color, o) =>
        o > 0 &&
        L.polygon(
          r.slice(1).map((p, i) => ring(r[i], p, h)),
          { stroke: false, fillColor: color, fillOpacity: o, fillRule: 'nonzero', interactive: false }
        ).addTo(G.msa);
    band(22 * 1.852, '#4f8cff', op); // ERAA: 22 NM each side of the route
    band(5 * 1.852, '#ff5d5d', Math.min(0.9, op * 1.6)); // route MSA: 5 NM each side
    r.slice(1).forEach((p, i) => {
      const v = m.legs[i + 1];
      if (v === null || v === undefined) return;
      const a = r[i],
        ll = toLL((a.x + p.x) / 2, (a.y + p.y) / 2);
      L.marker(ll, {
        icon: L.divIcon({ className: 'msal', html: `<span>MSA ${v}</span>`, iconSize: [0, 0] }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 800,
      }).addTo(G.msa);
    });
    if (m.eraa !== null) {
      const top = r.reduce((q, p) => (p.y > q.y ? p : q), r[0]),
        x = (Math.min(...r.map(p => p.x)) + Math.max(...r.map(p => p.x))) / 2,
        ll = toLL(x, top.y + 22 * 1.852 + 3);
      L.marker(ll, {
        icon: L.divIcon({
          className: 'msae',
          html: `<span title="Highest terrain within 22 NM of the route + ${m.mountainous ? '2,000 ft (mountainous terrain)' : '1,000 ft'}">ERAA ${m.eraa.toLocaleString('en-US')} ft${m.mountainous ? ' · mountainous' : ''}</span>`,
          iconSize: [0, 0],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 900,
      }).addTo(G.msa);
    }
  }
  // speed, MSA and minimum fuel of the steerpoint (the flight-plan cells of the datacard)
  function stpExtra(f, i) {
    const v = deps.stp ? deps.stp(f, i) : null,
      a = v
        ? [
            v.speed && 'Speed ' + v.speed,
            v.msa && v.msa !== '---' && 'MSA ' + v.msa + ' ft',
            v.fuel && v.fuel !== '---' && 'Fuel ' + v.fuel,
          ].filter(Boolean)
        : [];
    return a.length ? '<br>' + a.map(deps.esc).join(' · ') : '';
  }
  // the WEZ exposure time of the flight as a line of its label: the window and the minutes inside the enemy rings (filter "WEZ exposure time")
  function wzLine(f) {
    if (!st.on.wz || !f || !f.wps) return '';
    const z = wezOf(f.wps, wezSams(UL));
    return z ? '<i class="wz">' + deps.esc(wezText(z, false).replace(/ (\d+)'$/, ' · $1 min')) + '</i>' : '';
  }
  function plan(C, f) {
    const L = window.L;
    ['fp', 'fd', 'pk'].forEach(k => G[k].clearLayers());
    LBL = [];
    const r = C && f ? flightRoute(C, f) : [];
    OFFR = r.map(p => ({ n: p.n, ll: p.ll }));
    if (!offFromDtc()) offDraw();
    if (!r.length) return;
    els0(C, f)
      .filter(m => m !== f && m.wps && m.wps.length > 1)
      .forEach((m, i) => member(C, m, i));
    const mn = C.D.S[300 + f.omis] || '',
      lg = legs(r),
      ll = r.map(p => p.ll),
      oc = colOf(f); // the colour the pilot gave the selected flight
    // from the first landing steerpoint on (recovery, diversion) the line is dashed
    const li = r.findIndex(p => p.act == 7),
      parts2 =
        li > 0 && li < r.length - 1
          ? [
              [ll.slice(0, li + 1), null],
              [ll.slice(li), '7 6'],
            ]
          : [[ll, null]];
    parts2.forEach(([pl, dash]) => {
      if (pal.casing)
        L.polyline(pl, {
          renderer: PRM,
          color: pal.casing,
          weight: 6,
          opacity: 1,
          dashArray: dash,
          interactive: false,
        }).addTo(G.fp);
      L.polyline(pl, {
        renderer: PRM,
        color: oc || pal.plan,
        weight: 2.5,
        opacity: 0.95,
        dashArray: dash,
        interactive: false,
      }).addTo(G.fp);
    });
    r.forEach((p, i) => {
      const act = isActivity(p.act),
        shape =
          p.act == 4
            ? '<rect x="2.5" y="2.5" width="13" height="13" class="wpi"/>'
            : act
              ? '<path d="M9 2.5L16 15H2Z" class="wpi"/>'
              : '<circle cx="9" cy="9" r="6.5" class="wpi"/>'; // refuel = square, other activity = triangle
      const mk = L.marker(p.ll, {
        icon: L.divIcon({
          className: 'wps',
          html: `<span${oc ? ` style="--plan:${oc}"` : ''}><svg width="18" height="18" viewBox="0 0 18 18">${shape}</svg><b>${p.n}</b></span>`,
          iconSize: [18, 18],
        }),
        zIndexOffset: 1000,
        keyboard: false,
      });
      const l = lg[i],
        t = p.arr > 0 ? hms(p.arr).slice(0, 8) + 'Z' : '';
      mk.bindPopup(
        () =>
          stpPopup(
            `<b>Steerpoint ${p.n}</b> · ${deps.esc(actName(f.wps, i, mn))}<br>${fmtLL(p.ll[0], p.ll[1])}<br>${p.altFt ? p.altFt.toLocaleString('en-US') + ' ft' : 'Ground'}${t ? ' · ' + t : ''}${l ? '<br>Leg ' + l.nm.toFixed(1) + ' NM · ' + String(Math.round(l.mhdg) % 360).padStart(3, '0') + '°' : ''}${stpExtra(f, i)}`,
            p,
            mk
          ),
        { className: 'mpop', closeButton: false, autoPan: false, offset: [0, -4] }
      );
      mk.on('popupopen', () => mk._icon && mk._icon.classList.add('sel'));
      mk.on('popupclose', () => mk._icon && mk._icon.classList.remove('sel'));
      mk.addTo(G.fp);
      if (l)
        L.marker(l.mid, {
          icon: L.divIcon({
            className: 'leg',
            html: `<span>${l.nm >= 100 ? Math.round(l.nm) : l.nm.toFixed(1)} NM</span>`,
            iconSize: [0, 0],
          }),
          interactive: false,
          keyboard: false,
        }).addTo(G.fd);
    });
    const info = deps.flightInfo(f),
      parts = String(info.text).split(' · '),
      t0 = r.find(p => p.arr > 0);
    label(
      G.fd,
      ll,
      `<b>${deps.esc(info.cs)}</b><i>${deps.esc(parts.slice(1, 3).join(' · '))}</i>${t0 ? '<i>T/O ' + hms(t0.arr).slice(0, 8) + 'Z</i>' : ''}${wzLine(f)}`,
      'clk',
      0,
      null,
      ev => ownColour(f, ev && (ev.clientX || ev.clientY) ? map.mouseEventToLatLng(ev) : ll[0]),
      { key: 'f:' + info.cs, ...(oc ? { sty: '--plan:' + oc } : {}) }
    );
    placeLabels();
    msaDraw();
  }
  // a box tied to the flight plan by a short leader line, next to the distance label of a leg: placeLabels() puts it on the leg whose middle is
  // nearest to the view centre (and inside the visible map), and moves it whenever the map moves
  let PENDTK = null;
  const mergeTanks = () => {
    if (!PENDTK) return;
    const cur = PREF.tanks || [];
    PREF.tanks = cur.filter(t => !PENDTK.some(n => Math.hypot(t.x - n.x, t.y - n.y) <= 0.05)).concat(PENDTK);
    PENDTK = null;
    persist();
  };
  let TLB = []; // labels of the tanker tracks (the DTC lines)
  let LBN = 0;
  const LBP = {}; // click actions of the labels
  // a label drawn again (a switch of the map draws the plan again: the WEZ line, a layer) does not pop in again: a label taken away a moment ago and
  // put back is known by its kind and its first bold text (the callsign)
  const LBGONE = new Map();
  // o: {key, sty}: key, a label the pilot can drag along its route (the flight, a tanker track): it stays where it is let go (MSTY.lbl, kept with the
  // mission), a double click gives it back to placeLabels(); sty, CSS variables of the box (the colour of a flight of the package)
  function label(group, route, html, cls, k, list, pick, o = {}) {
    const L = window.L,
      at = route.length > 1 ? [(route[0][0] + route[1][0]) / 2, (route[0][1] + route[1][1]) / 2] : route[0];
    const lk = cls + '|' + (String(html).match(/<b>.*?<\/b>/) || [html])[0],
      still = Date.now() - (LBGONE.get(lk) || 0) < 400;
    const mk = L.marker(at, {
      icon: L.divIcon({
        className: 'flb ' + cls + (still ? ' still' : '') + (o.key ? ' drg' : ''),
        html: `<div style="--o:${k * 34}px${o.sty ? ';' + o.sty : ''}"${pick ? ` data-lb="${++LBN}"` : ''}${o.key ? ` data-k="${o.key}"` : ''}${o.key ? ' title="Drag along the route to move it; double click: back to its place"' : ''}>${html}</div>`,
        iconSize: [0, 0],
      }),
      interactive: false,
      keyboard: false,
      zIndexOffset: 1500,
    }).addTo(group);
    mk.on('remove', () => LBGONE.set(lk, Date.now()));
    if (pick) LBP[LBN] = pick;
    const it = { mk, r: route, key: o.key || '' };
    (list || LBL).push(it);
    if (o.key) {
      const wire = () => {
        const el = mk.getElement() && mk.getElement().querySelector('div');
        if (el) labelDrag(it, el);
      };
      mk.on('add', wire); // the element is made again each time the layer comes back
      wire();
    }
  }
  // the point of a route nearest to a point of the screen: {ll, i (the leg), f (along it, 0-1)}
  function onRoute(r, pt) {
    let best = null;
    for (let i = 0; i < r.length - 1; i++) {
      const a = map.latLngToContainerPoint(r[i]),
        b = map.latLngToContainerPoint(r[i + 1]),
        vx = b.x - a.x,
        vy = b.y - a.y,
        L2 = vx * vx + vy * vy,
        f = L2 ? Math.max(0, Math.min(1, ((pt.x - a.x) * vx + (pt.y - a.y) * vy) / L2)) : 0,
        d = Math.hypot(pt.x - a.x - f * vx, pt.y - a.y - f * vy);
      if (!best || d < best.d) best = { d, i, f };
    }
    return best ? { i: best.i, f: best.f, ll: anchorLL(r, best) } : null;
  }
  const anchorLL = (r, a) => [
    r[a.i][0] + (r[a.i + 1][0] - r[a.i][0]) * a.f,
    r[a.i][1] + (r[a.i + 1][1] - r[a.i][1]) * a.f,
  ];
  let LDRAG = 0; // the time a label was let go: the click that follows the drag does not open it
  function labelDrag(o, el) {
    el.addEventListener('pointerdown', ev => {
      if (ev.button || o.r.length < 2) return;
      ev.stopPropagation();
      const sx = ev.clientX,
        sy = ev.clientY;
      let moved = false,
        a = null;
      map.dragging.disable();
      const mv = e => {
        if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) < 4) return;
        moved = true;
        el.classList.add('grab');
        a = onRoute(o.r, map.mouseEventToContainerPoint(e));
        if (a) o.mk.setLatLng(a.ll);
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        map.dragging.enable();
        el.classList.remove('grab');
        if (!moved || !a) return;
        LDRAG = Date.now();
        MSTY.lbl[o.key] = { i: a.i, f: Math.round(a.f * 1e4) / 1e4 };
        PREF.msty = MSTY;
        persist();
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });
    el.addEventListener('dblclick', e => {
      e.stopPropagation();
      if (!MSTY.lbl[o.key]) return;
      delete MSTY.lbl[o.key];
      PREF.msty = MSTY;
      persist();
      placeLabels();
    });
  }
  function placeLabels() {
    if (!map || (!LBL.length && !TLB.length)) return;
    const sz = map.getSize(),
      c = { x: sz.x / 2, y: sz.y / 2 };
    LBL.concat(TLB).forEach(o => {
      const an = o.key && MSTY.lbl[o.key];
      if (an && an.i >= 0 && an.i < o.r.length - 1) {
        o.mk.setLatLng(anchorLL(o.r, an)); // moved by the pilot: it stays there
        o.mk.setOpacity(1);
        return;
      }
      let best = null,
        bd = Infinity;
      const cand = o.r.length > 1 ? o.r.slice(1).map((q, i) => [(o.r[i][0] + q[0]) / 2, (o.r[i][1] + q[1]) / 2]) : o.r;
      cand.forEach(ll => {
        const x = map.latLngToContainerPoint(ll);
        if (x.x < 24 || x.x > sz.x - 210 || x.y < 90 || x.y > sz.y - 50) return;
        const d = Math.hypot(x.x - c.x, x.y - c.y);
        if (d < bd) {
          bd = d;
          best = ll;
        }
      });
      if (best) {
        o.mk.setLatLng(best);
        o.mk.setOpacity(1);
      } else o.mk.setOpacity(0);
    });
  }
  // ---- offsets of a route steerpoint (1-24), placed on the map: OA1, OA2, VRP, VRP PUP, VIP, VIP PUP (deps.offs; the A-G page shows and writes them) ----
  let OFFR = [],
    OFFP = null,
    OFFRE = 0; // OFFR: the route steerpoints of the picked flight; OFFP: the point waiting for a click {n, at, key, mk}; OFFRE: steerpoint whose panel opens again after a placement
  const neOf = ll => {
    const [x, y] = fromLL(ll[0], ll[1]);
    return { n: y * FT_KM, e: x * FT_KM };
  };
  const posLL = q => toLL(q.e / FT_KM, q.n / FT_KM);
  // the points follow the store whoever changes it (the A-G page: Clear offsets)
  if (deps.offs)
    deps.offs.onChange(() => {
      try {
        offDraw();
      } catch (e) {
        /* the map is not ready */
      }
    });
  // The NAV OFFSETS of the DTC on the map (1.4.0-beta.53): the offsets the pages write (A-G, AAR, DEAD, TASMO: Write OA1 / OA2, Apply) go into the DTC,
  // not into the points of the map, so the menu of a steerpoint did not show them. Each row of the DTC for a route steerpoint becomes its point here
  // when the map has none there (or one more than 100 ft away). The rows as the A-G page writes them (mapWrite): OA1-n / OA2-n, VRP and VRPPUP from the
  // steerpoint, VIP to the steerpoint, VIPPUP from the VIP (stpt, bearing, range ft, elevation).
  const OFFK = new Set();
  let OFFT = 0;
  const polar = (a, brg, rng, sign = 1) => {
    const r = (brg * Math.PI) / 180;
    return { n: a.n + sign * rng * Math.cos(r), e: a.e + sign * rng * Math.sin(r) };
  };
  // only: the keys of the rows to read (a page wrote them); none: all of them (a DTC opened, the route drawn)
  function offFromDtc(only) {
    if (!deps.offs || !deps.dtc || !deps.dtc.nav) return false;
    let n0 = 0;
    const row = (key, stpt) => {
      if (only && !only.has(key)) return null;
      const a = String(deps.dtc.nav(key) || '')
          .split(',')
          .map(t => +t.trim()),
        r = stpt ? { stpt: a[0], brg: a[1], rng: a[2], elev: a[3] } : { brg: a[0], rng: a[1], elev: a[2] };
      return r.rng > 0 && isFinite(r.brg) ? r : null;
    };
    // the route of the flight: the one drawn, else the one chosen (the map may not have drawn it yet)
    let R = OFFR;
    if (!R.length && deps.getC)
      try {
        const f = (deps.cardFlight && deps.cardFlight()) || (deps.getSel && deps.getSel());
        R = f ? flightRoute(deps.getC(), f).map(p => ({ n: p.n, ll: p.ll })) : [];
      } catch (e) {
        R = [];
      }
    R.forEach(rp => {
      if (rp.n < 1 || rp.n > 24) return;
      const at = neOf(rp.ll),
        have = deps.offs.get(rp.n, at),
        put = (k, pos, el) => {
          const q = have[k];
          if (q && Math.hypot(q.n - pos.n, q.e - pos.e) < 100) return;
          deps.offs.set(rp.n, at, k, { ...pos, alt: isFinite(el) && el > 0 ? el : undefined }, 'dtc');
          n0++;
        };
      [
        ['oa1', 'OA1-' + rp.n],
        ['oa2', 'OA2-' + rp.n],
      ].forEach(([k, key]) => {
        const r = row(key, false);
        if (r) put(k, polar(at, r.brg, r.rng), r.elev);
      });
      const v = key => {
        const r = row(key, true);
        return r && r.stpt == rp.n ? r : null;
      };
      const vrp = v('VRP'),
        vrpPup = v('VRPPUP'),
        vip = v('VIP'),
        vipPup = v('VIPPUP');
      if (vrp) put('vrp', polar(at, vrp.brg, vrp.rng), vrp.elev);
      if (vrpPup) put('vrpPup', polar(at, vrpPup.brg, vrpPup.rng), vrpPup.elev);
      const vp = vip ? polar(at, vip.brg, vip.rng, -1) : null;
      if (vip) put('vip', vp, vip.elev);
      if (vipPup) put('vipPup', polar(vp || at, vipPup.brg, vipPup.rng), vipPup.elev);
    });
    return n0 > 0;
  }
  function offDraw() {
    if (!G.off) return;
    G.off.clearLayers();
    if (!deps.offs) return;
    const L = window.L,
      all = deps.offs.all();
    Object.keys(all).forEach(n => {
      const rp = OFFR.find(x => x.n == +n);
      if (!rp) return;
      const at = neOf(rp.ll),
        p = deps.offs.get(+n, at);
      OFF_KEYS.forEach(([k, lab]) => {
        const q = p[k];
        if (!q) return;
        const ll = posLL(q),
          c = OFF_COLORS[k];
        const ln = L.polyline([rp.ll, ll], {
          renderer: PR,
          color: c,
          weight: 1.5,
          opacity: 0.8,
          dashArray: '4 4',
          interactive: false,
        }).addTo(G.off);
        const mk = L.marker(ll, {
          icon: L.divIcon({
            className: 'offp',
            html: `<i style="background:${c}"></i><b>${lab} · ${n}</b>`,
            iconSize: [0, 0],
          }),
          draggable: EDIT, // not on the pages that only show the map (Weather, Weapons with the editing off)
          zIndexOffset: 900,
          keyboard: false,
        }).addTo(G.off);
        mk.on('drag', () => ln.setLatLngs([rp.ll, mk.getLatLng()])); // the leader follows the point while it is dragged
        mk.on('dragend', () => {
          const g = mk.getLatLng(),
            np = neOf([g.lat, g.lng]);
          deps.offs.set(+n, at, k, { ...np, alt: undefined });
          offDraw();
          offElev(+n, at, k, np).then(offDraw);
        });
        mk.bindTooltip(() => `${lab} of STPT ${n}${EDIT ? ': drag to move' : ''}`, {
          direction: 'top',
          offset: [0, -6],
        });
      });
    });
  }
  async function offElev(n, at, k, pos) {
    // the terrain elevation under the point (when the BMS folder is known)
    try {
      const a = deps.dtc && deps.dtc.elev ? await deps.dtc.elev(pos) : null;
      if (a !== null && a !== undefined && !isNaN(a)) deps.offs.set(n, at, k, { ...pos, alt: a });
    } catch (e) {
      /* none */
    }
  }
  function offCancel() {
    OFFP = null;
    host.classList.remove('placing');
    if (map) map.getContainer().style.cursor = '';
    toast('Placing cancelled.');
  }
  function offPlace(latlng) {
    const o = OFFP,
      [x, y] = fromLL(latlng.lat, latlng.lng);
    if (x < 0 || x > 1024 || y < 0 || y > 1024) return toast('That is outside the theater.', true);
    OFFP = null;
    host.classList.remove('placing');
    map.getContainer().style.cursor = '';
    const pos = { n: y * FT_KM, e: x * FT_KM };
    deps.offs.set(o.n, o.at, o.key, pos);
    OFFRE = o.n;
    offDraw();
    offElev(o.n, o.at, o.key, pos).then(() => {
      offDraw();
      if (o.mk && o.mk.isPopupOpen && o.mk.isPopupOpen()) {
        OFFRE = o.n;
        o.mk.openPopup();
      }
    });
    o.mk.openPopup();
  }
  // a handler that redraws the popup runs after the click has finished (the clicked button is gone by then, and the click must not reach the map and close the popup)
  const later = f => ev => {
    ev.stopPropagation();
    setTimeout(f, 0);
  };
  function stpPopup(html, p, mk) {
    const d = document.createElement('div');
    d.innerHTML =
      html +
      (deps.offs && p.n >= 1 && p.n <= 24
        ? `<div class="bar" style="margin:6px 0 0"><button class="btn g${deps.dtc && deps.dtc.points() ? '' : ' nil'}" type="button" data-a="offs" title="Place OA1, OA2, VRP, VIP and the pull-up points of this steerpoint on the map (written into the NAV OFFSETS of the DTC: a DTC must be open)">Offsets</button><button class="btn g rd${Object.keys(deps.offs.get(p.n, neOf(p.ll))).length ? '' : ' nil'}" type="button" data-a="offdel" title="Delete every offset of this steerpoint">Delete offsets</button></div>`
        : '');
    const b = d.querySelector('[data-a=offs]');
    if (b)
      b.onclick = later(() => {
        // the offsets go into the NAV OFFSETS of the DTC: without a DTC open they would go nowhere
        if (!(deps.dtc && deps.dtc.points())) return toast('Open a DTC first: the offsets are written into it.', true);
        offPanel(d, p, mk);
      });
    const dl = d.querySelector('[data-a=offdel]');
    if (dl)
      dl.onclick = later(() => {
        if (dl.classList.contains('nil')) return;
        deps.offs.clear(p.n);
        offDraw();
        map.closePopup();
        mk.openPopup();
      });
    if (OFFRE === p.n) {
      OFFRE = 0;
      if (EDIT) offPanel(d, p, mk);
    }
    return ro(d); // with the editing off the offsets can only be looked at
  }
  function offPanel(d, p, mk) {
    const at = neOf(p.ll),
      line = k => {
        const q = deps.offs.get(p.n, at)[k];
        return q ? q : null;
      };
    const paint = () => {
      const rows = OFF_KEYS.map(([k, lab]) => {
        const q = line(k),
          r = q ? offsetRow(at, q) : null;
        return `<tr><td style="color:${OFF_COLORS[k]};font-weight:600">${lab}</td><td>${r ? String(r.brg.toFixed(1)).padStart(5, '0') + '° · ' + r.rng.toLocaleString('en-US') + ' ft' : '<span class="hint">not placed</span>'}</td><td>${q && k != 'vip' ? `<input type="number" data-el="${k}" value="${q.alt !== undefined ? q.alt : ''}" placeholder="elev" style="width:62px" title="Elevation (ft MSL) written with the offset: from the terrain, editable"> ft` : ''}</td><td><button class="btn g" type="button" data-pl="${k}">${q ? 'Move' : 'Place'}</button>${q ? `<button class="btn g" type="button" data-rm="${k}" title="Remove">×</button>` : ''}</td></tr>`;
      }).join('');
      d.innerHTML = `<div><b>Steerpoint ${p.n} · offsets</b></div><table class="dt moff">${rows}</table><div class="bar" style="margin:6px 0 0"><button class="btn g" type="button" data-bk>Back</button></div>`;
      d.querySelectorAll('[data-pl]').forEach(
        b =>
          (b.onclick = later(() => {
            OFFP = { n: p.n, at, key: b.dataset.pl, mk };
            host.classList.add('placing'); // the dots of the objects let the click through to the map while a point is placed (styles: .placing .nobj)
            map.closePopup();
            map.getContainer().style.cursor = 'crosshair';
            toast(
              'Click the map to place ' +
                OFF_KEYS.find(z => z[0] == b.dataset.pl)[1] +
                ' of STPT ' +
                p.n +
                ' (Esc cancels).'
            );
          }))
      );
      d.querySelectorAll('[data-rm]').forEach(
        b =>
          (b.onclick = later(() => {
            deps.offs.remove(p.n, at, b.dataset.rm);
            offDraw();
            paint();
          }))
      );
      d.querySelectorAll('[data-el]').forEach(
        i =>
          (i.onchange = () => {
            const q = line(i.dataset.el);
            if (q) deps.offs.set(p.n, at, i.dataset.el, { n: q.n, e: q.e, alt: i.value === '' ? undefined : +i.value });
          })
      );
      d.querySelector('[data-bk]').onclick = later(() => {
        map.closePopup();
        mk.openPopup();
      });
    };
    paint();
  }

  // other flights of the selected package: white, dimmer, dashed after the first landing; a click selects the flight (when it can be loaded)
  const fid = m => m.id.n + ':' + m.id.c;
  // THE COLOUR OF A FLIGHT (the selected one or one of its package): a row of a popup, the colour picker of the program under it
  // in the Briefing room a pilot sees the colours of the briefer (RCOL: flight id -> RRGGBB, beta.60); a change made there goes to the briefer (RCOLSET)
  let RCOL = null,
    RCOLSET = null;
  // THE FLIGHT SHOWN (Briefing room, 1.4.0-beta.62): another flight drawn as if it were the selected one (yellow, its label, distances, MSA, SAMs on its
  // route); the selected flight is drawn as a flight of its package. Nothing else changes (datacard, DTC, ATO). The drawings of the pages and the
  // NAV OFFSETS belong to the selected flight: hidden meanwhile (VIEWHIDE)
  let VIEWF = null,
    VIEWC = null;
  const VIEWHIDE = ['da', 'hm', 'fa', 'oc', 'ts', 'sk', 'ib', 'cs', 'ar'];
  const shownSel = () => (VIEWF && VIEWC === deps.getC() ? VIEWF : deps.getSel());
  const colHex = id => {
    const v = (RCOL || MSTY.col)[id];
    return /^[0-9A-F]{6}$/i.test(v || '') ? v.toUpperCase() : '';
  };
  const colOf = m => (colHex(fid(m)) ? '#' + colHex(fid(m)) : null);
  const colRow = cur =>
    `<div class="bar" style="margin:6px 0 0;align-items:center;gap:6px"><span class="hint" style="min-height:0;margin:0">Colour</span><button class="btn g" type="button" data-a="col" title="The colour of this flight on the map and on its pictures (kept with the mission)" style="min-width:34px;padding:4px 8px;background:${cur ? '#' + cur : 'transparent'}">${cur ? '&nbsp;' : 'Pick'}</button><button class="btn g" type="button" data-a="cold"${cur ? '' : ' disabled'} title="The colour of the map palette again">Default</button></div><div class="sitpk" data-a="colpk" hidden></div>`;
  function colWire(w, m, cur, grown) {
    const setCol = h => {
      if (RCOL) {
        if (RCOLSET) RCOLSET(fid(m), h ? h.toUpperCase() : '');
        return;
      }
      if (h) MSTY.col[fid(m)] = h.toUpperCase();
      else delete MSTY.col[fid(m)];
      PREF.msty = MSTY;
      persist();
      refresh();
      try {
        window.dispatchEvent(new Event('bms:mapstyle')); // the Briefing room sends the colours of its briefer
      } catch (e) {}
    };
    const cb = /** @type {HTMLElement} */ (w.querySelector('[data-a=col]')),
      cw = /** @type {HTMLElement} */ (w.querySelector('[data-a=colpk]'));
    let PK = null;
    cb.onclick = () => {
      cw.hidden = !cw.hidden;
      if (!PK && !cw.hidden)
        PK = colorPicker(cw, cur || 'FFFFFF', {
          live: h => (cb.style.background = '#' + h),
          pick: h => setCol(h),
        });
      grown();
    };
    /** @type {HTMLElement} */ (w.querySelector('[data-a=cold]')).onclick = later(() => {
      map.closePopup();
      setCol('');
    });
  }
  // the label of the selected flight clicked: a small window with its colour
  function ownColour(f, at) {
    const w = document.createElement('div'),
      cur = colHex(fid(f));
    w.className = 'dtp';
    w.innerHTML = `<div><b>${deps.esc(deps.flightInfo(f).cs)}</b></div>${colRow(cur)}`;
    let pop = null;
    colWire(w, f, cur, () => pop && pop.update());
    pop = window.L.popup({ className: 'mpop', closeButton: false, autoPan: true, minWidth: 236, offset: [0, -6] })
      .setLatLng(at)
      .setContent(w)
      .openOn(map);
  }
  function member(C, m, k) {
    const L = window.L,
      r = flightRoute(C, m),
      info = deps.flightInfo(m),
      pick = ev => EDIT && mateOpen(m, ev && ev.latlng),
      ll = r.map(p => p.ll),
      cc = colOf(m); // the colour the pilot gave it
    // solid up to the first landing steerpoint, dashed from there on (same rule as the selected flight)
    const li = r.findIndex(p => p.act == 7);
    (li > 0 && li < r.length - 1
      ? [
          [ll.slice(0, li + 1), null],
          [ll.slice(li), '7 6'],
        ]
      : [[ll, null]]
    ).forEach(([pl, dash]) =>
      L.polyline(pl, {
        renderer: PR,
        color: cc || pal.mate,
        weight: cc ? 2.2 : 1.8,
        opacity: cc ? 0.9 : 0.75,
        dashArray: dash,
        interactive: false,
      }).addTo(G.pk)
    );
    r.forEach(p => {
      const shape =
        p.act == 4
          ? '<rect x="3.5" y="3.5" width="11" height="11" class="wpi"/>'
          : isActivity(p.act)
            ? '<path d="M9 3.5L15 14.5H3Z" class="wpi"/>'
            : '<circle cx="9" cy="9" r="5.5" class="wpi"/>';
      L.marker(p.ll, {
        icon: L.divIcon({
          className: 'wps dim',
          html: `<span${cc ? ` style="--mate:${cc}"` : ''}><svg width="18" height="18" viewBox="0 0 18 18">${shape}</svg><b>${p.n}</b></span>`,
          iconSize: [18, 18],
        }),
        zIndexOffset: 400,
        keyboard: false,
      })
        .on('click', pick)
        .bindTooltip(deps.esc(info.text) + '<br>Steerpoint ' + p.n, { direction: 'top', offset: [0, -6] })
        .addTo(G.pk);
    });
    label(
      G.pk,
      ll,
      `<b>${deps.esc(info.cs)}</b>`,
      'm clk',
      k,
      null,
      ev => mateOpen(m, ev && (ev.clientX || ev.clientY) ? map.mouseEventToLatLng(ev) : ll[0]),
      { key: 'm:' + fid(m), ...(cc ? { sty: '--plan:' + cc + ';--mate:' + cc } : {}) } // dragged along its route too; a click opens it
    );
  }
  // a flight of the package is clicked: with the editing on a small window offers to select it or to add it to the Link 16 files of the DTC; otherwise it is just selected
  function mateOpen(m, at) {
    if (!EDIT || !at) {
      if (deps.selectFlight && deps.selectFlight(m) === false) toast('That flight cannot be selected.', true);
      return;
    }
    // the panel is taller than the first view: the map moves to keep it inside (below the bars of the map) each time it is drawn again
    let pop = null;
    pop = window.L.popup({
      className: 'mpop',
      closeButton: false,
      autoPan: true,
      autoPanPaddingTopLeft: [16, 70],
      autoPanPaddingBottomRight: [16, 16],
      minWidth: 236,
      offset: [0, -6],
    })
      .setLatLng(at)
      .setContent(matePopup(m, () => pop && pop.update()))
      .openOn(map);
  }
  // what the pilot chose last (kept for the next flight): file, "team" or "donor", only the leader or the whole flight
  const L16S = { file: 'A', kind: 'donor', mode: 'a' };
  function matePopup(m, grown) {
    const w = document.createElement('div'),
      info = deps.flightInfo(m),
      A = deps.l16,
      d = A ? A.mate(m) : null,
      esc = deps.esc,
      parts = String(info.text).split(' · '),
      pick = { start: null }; // the slot chosen in the menu (null: the first free)
    w.className = 'dtp';
    const home = () => {
      const can = A ? A.can() : { ok: false, why: 'Link 16 is not available here' },
        in2 = d ? ['A', 'B'].map(f => [f, A.has(f, d.cs)]).filter(z => z[1].length) : [],
        cur = colHex(fid(m));
      w.innerHTML = `<div><b>${esc(parts[0])}</b></div><div class="hint" style="min-height:0">${esc(parts.slice(1).join(' · '))}</div>${
        in2.length
          ? `<div class="hint" style="min-height:0">Link 16: ${in2.map(z => 'file ' + z[0] + ' · slot ' + rangeText(z[1])).join(' · ')}</div>`
          : ''
      }<div class="bar bar3" style="margin:6px 0 0"><button class="btn g" type="button" data-a="sel" title="Load this flight on the Datacard">Select flight</button><button class="btn g" type="button" data-a="l16"${
        d ? '' : ' disabled'
      } title="${esc(d ? (can.ok ? 'Put this flight in file A or B of the Link 16 of the DTC (team or donor)' : can.why) : 'This flight has no STN in the Link 16 file of the campaign')}">Add Link 16</button></div>${colRow(cur)}`;
      colWire(w, m, cur, grown);
      w.querySelector('[data-a=sel]').onclick = later(() => {
        map.closePopup();
        if (deps.selectFlight && deps.selectFlight(m) === false) toast('That flight cannot be selected.', true);
      });
      w.querySelector('[data-a=l16]').onclick = later(panel);
      grown();
    };
    const panel = () => {
      const st = L16S,
        count = st.mode == 'l' ? 1 : d.n,
        plan = A.plan(st.file),
        [a] = kindRange(st.kind),
        okStart = pick.start != null && pick.start >= a && pick.start + count <= kindRange(st.kind)[1];
      const start = okStart ? pick.start : defaultStart(st.kind, count, plan, d.cs),
        opts = startOptions(st.kind, count, plan, d.cs),
        pv = A.preview(st.file, st.kind, start, st.mode, d),
        can = A.can(),
        here = A.has(st.file, d.cs),
        lines = pv.why ? [] : diffLines(pv.diff),
        tg = (k, v, t, tip) =>
          `<button class="btn g${st[k] == v ? ' on' : ''}" type="button" data-k="${k}" data-v="${v}"${tip ? ` title="${esc(tip)}"` : ''}>${t}</button>`;
      w.innerHTML = `<div><b>Add Link 16 · ${esc(d.cs)}</b></div><div class="hint" style="min-height:0">${d.n} aircraft · STN ${esc(d.stn)}</div>
<div class="mps2">File</div><div class="bar bar3" style="margin:0">${tg('file', 'A', 'File A')}${tg('file', 'B', 'File B', 'File B is empty unless you put something in')}</div>
<div class="mps2">As</div><div class="bar bar3" style="margin:0">${tg('kind', 'team', 'Team 5-8')}${tg('kind', 'donor', 'Donor 9-16')}</div>${
        d.n > 1
          ? `<div class="mps2">Aircraft</div><div class="bar bar3" style="margin:0">${tg('mode', 'l', 'Only leader')}${tg('mode', 'a', 'Whole flight')}</div>`
          : ''
      }<label class="mps2" style="margin:6px 0 0">Start at slot<select data-s>${opts
        .map(
          o =>
            `<option value="${o.slot}"${o.slot == start ? ' selected' : ''}${o.ok ? '' : ' disabled'}>${o.num} · ${esc(o.name)} — ${esc(o.who ? o.who + (o.mine ? ' (this flight)' : '') : 'empty')}</option>`
        )
        .join('')}</select></label>
<div class="l16pv">${lines.length ? lines.map(x => `<div>${esc(x)}</div>`).join('') : pv.why ? '' : '<div>No change.</div>'}</div>
<div class="hint err" style="color:#ff8a8a;min-height:0">${esc(pv.why || (can.ok ? '' : can.why))}</div>
<div class="bar" style="margin:6px 0 0"><button class="btn g" type="button" data-a="bk">Back</button>${
        here.length
          ? `<button class="btn g rd" type="button" data-a="rm" title="Take this flight out of file ${st.file} (all its slots)">Remove</button>`
          : ''
      }<button class="btn" type="button" data-a="add"${pv.why || !can.ok ? ' disabled' : ''}>Add</button></div>`;
      w.querySelectorAll('[data-k]').forEach(
        b =>
          (b.onclick = later(() => {
            st[b.dataset.k] = b.dataset.v;
            pick.start = null;
            panel();
          }))
      );
      w.querySelector('[data-s]').onchange = ev => {
        pick.start = +ev.target.value;
        setTimeout(panel, 0);
      };
      w.querySelector('[data-a=bk]').onclick = later(home);
      const rm = w.querySelector('[data-a=rm]');
      if (rm)
        rm.onclick = later(() => {
          const why = A.remove(st.file, d.cs);
          if (why) return toast(why, true);
          map.closePopup();
          toast(d.cs + ' taken out of file ' + st.file + ' of the Link 16.');
        });
      w.querySelector('[data-a=add]').onclick = later(() => {
        const why = A.add(st.file, st.kind, start, st.mode, d);
        if (why) {
          toast(why, true);
          return;
        }
        map.closePopup();
        toast(
          d.cs +
            (st.mode == 'l' ? ' (leader)' : '') +
            ' is in file ' +
            st.file +
            ' of the Link 16, slot ' +
            (start + 1) +
            (count > 1 ? '-' + (start + count) : '') +
            ' (' +
            slotName(start) +
            ').'
        );
      });
      grown();
    };
    home();
    return w;
  }
  function bull(C) {
    const L = window.L;
    G.bull.clearLayers();
    const b = bullseye(C);
    if (!b) return;
    for (let n = 20; n <= 100; n += 20)
      L.circle(b, {
        radius: n * NM,
        color: pal.bull,
        weight: 1,
        opacity: 0.6,
        dashArray: n % 40 ? '2 5' : null,
        fill: false,
        interactive: false,
      }).addTo(G.bull);
    const d = (100 * NM) / 111120,
      dl = d / Math.cos((b[0] * Math.PI) / 180);
    L.polyline(
      [
        [b[0] - d, b[1]],
        [b[0] + d, b[1]],
      ],
      { color: pal.bull, weight: 1, opacity: 0.45, interactive: false }
    ).addTo(G.bull);
    L.polyline(
      [
        [b[0], b[1] - dl],
        [b[0], b[1] + dl],
      ],
      { color: pal.bull, weight: 1, opacity: 0.45, interactive: false }
    ).addTo(G.bull);
    L.marker(b, {
      icon: L.divIcon({
        className: 'bulls',
        html: '<svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="8"/><circle cx="11" cy="11" r="3.5"/><path d="M11 0v22M0 11h22"/></svg><span>BULLSEYE</span>',
        iconSize: [22, 22],
      }),
      interactive: false,
      keyboard: false,
    }).addTo(G.bull);
  }

  // ---- DTC steerpoints: read from / written to the open DTC (deps.dtc) --------------------------------
  const SAMPPT = 26; // entries 0-25 of the list are the weapon systems with a ring (SA-n, AAA, ManPad, Hawk...): "SAM" threats, all the others "other"
  const isSamPpt = n => {
    const k = pptIndex(n);
    return k >= 0 && k < SAMPPT;
  };
  const otherPptNames = () =>
    Array.from({ length: PPT.length || 0 }, (_, i) => PPT[i])
      .slice(SAMPPT)
      .filter(e => e && e[0])
      .map(e => ({ name: e[0], label: e[2] || e[0] }));
  // the F-15 (its kneeboard chosen by the aircraft of the flight): the SIT lines, LINE1-4 with their looks and the lines 6-12 of [F15_SIT_LINES]
  const sitOn = () => !!(deps.dtc && deps.dtc.sitOn && deps.dtc.sitOn());
  const sitM = () => (sitOn() && deps.dtc.sitMeta ? deps.dtc.sitMeta() : null);
  const dtcCol = (g, it) => {
    const m = (g == 'line' || g == 'sit') && it && it.slot != null ? sitM() : null;
    if (m) return '#' + m[lineNo(it)].hex;
    return g == 'ppt' && it && !isSamPpt(it.name) ? pal.dtc.pptO : pal.dtc[g == 'sit' ? 'line' : g];
  };
  const P0 = () => deps.dtc.points();
  function dtcInfo() {
    const ob = $('mpdopen');
    if (!ob || !deps.dtc) return;
    const has = !!deps.dtc.points(),
      ed = $('mpdedit');
    if (has && dtcWant && dtcSet && !st.dtcOpen) dtcSet(true);
    if (has) dtcWant = false;
    if (ed) {
      const was = ed.style.display != 'none';
      ed.style.display = has ? '' : 'none';
      if (has && !was && !(deps.anim && !deps.anim()))
        ed.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
    }
    $('mpdrev').style.display = has ? '' : 'none';
    $('mpdcol2').style.display = has ? '' : 'none';
    $('mpdsave').disabled = !has || !(deps.dtc.canOverwrite && deps.dtc.canOverwrite()) || !deps.dtc.dirty();
    $('mpdsave').classList.toggle('nil', $('mpdsave').disabled);
    $('mpmsave').classList.toggle('nil', !(deps.missionDirty && deps.missionDirty()));
    $('mpdtcb').classList.toggle('nodtc', !has); // red: no DTC open
    if (ob) {
      ob.classList.toggle('g', !has);
      ob.style.display = has ? '' : 'none';
      ob.textContent = has ? deps.dtc.fileName() : 'DTC';
      ob.title = has ? 'DTC open: ' + deps.dtc.fileName() + ' (click to open another)' : 'Open a DTC .ini';
    }
    $('mpdrev').disabled = !has || !deps.dtc.dirty();
    $('mpdrev').classList.toggle('nil', $('mpdrev').disabled);
    host.querySelectorAll('[data-add]').forEach(b => {
      b.disabled = !has;
    });
    $('mpdrect').disabled = !has;
    const so = sitOn();
    host.querySelectorAll('.sitrow').forEach(el => (el.style.display = so ? '' : 'none'));
    host.querySelectorAll('.mpp [data-k=ds]').forEach(el => {
      const r = el.closest('label') || el.parentElement;
      if (r) r.style.display = so ? '' : 'none';
    });
    [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12].forEach(n =>
      host.querySelectorAll(`[data-add=line${n}],[data-del="${n}"]`).forEach(b => {
        const u = has ? lnUsed(P0(), n) : 0,
          full = has && u >= lineSpec(n).len && (n > 4 || freeSlot(P0(), 'line', n) < 0),
          none = has && !u;
        if (n > 4) b.title = b.title.replace(/^(SIT line \d+|[A-Z][A-Z0-9 ]*?)(?=:)/, lnName(n));
        b.classList.toggle('lnr', full);
        b.classList.toggle('lng', has && !full && !none);
        b.classList.toggle('lnw', none);
        // the SIT lines: the number and the initial of the name (6E ECOAST, 11H HAZARD)
        b.textContent = n > 4 && so ? n + (String(lnName(n)).match(/[A-Z0-9]/i) || [''])[0].toUpperCase() : n;
      })
    );
    $('mpdrect').classList.toggle('lnr', has && !lineRoom(P0(), false)); // no LINE with 5 free points: red
    ['prec', 'ppt'].forEach(g =>
      host.querySelectorAll(`[data-add=${g}]`).forEach(b => b.classList.toggle('lnr', has && freeSlot(P0(), g) < 0))
    ); // no room left: red
  }
  // the names and numbers of the DTC lines are in a white box on the light maps: a pale SIT colour (white, yellow) cannot be read there
  const onPaper = col => (pal === PAL.game ? paperInk(col) : col);
  const dtcIcon = it => {
    const L = window.L,
      col = it.group == 'prec' && it.wt ? '#ef4444' : dtcCol(it.group, it);
    const sh =
      it.group == 'prec'
        ? '<circle cx="9" cy="9" r="5" class="dti"/><path d="M9 0.5V4.5M9 13.5V17.5M0.5 9H4.5M13.5 9H17.5" class="dti"/>'
        : it.group == 'ppt'
          ? '<path d="M9 1.5L16.5 9L9 16.5L1.5 9Z" class="dti"/>'
          : '<rect x="4.5" y="4.5" width="9" height="9" class="dti"/>';
    return L.divIcon({
      className: 'dts ' + it.group,
      html:
        `<svg width="18" height="18" viewBox="0 0 18 18" style="--c:${col}">${sh}</svg><b style="color:${it.group == 'line' || it.group == 'sit' ? onPaper(col) : col}">${it.group == 'sit' ? it.slot - lineSpec(lineNo(it)).a + 1 : it.stpt}</b>` +
        (it.group == 'ppt' && it.name ? `<i class="dtn" style="color:${col}">${deps.esc(pptLabel(it.name))}</i>` : ''),
      iconSize: [18, 18],
    });
  };
  const dtcTip = it =>
    (it.group == 'sit'
      ? `<b>${deps.esc(lnName(lineNo(it)))}</b> · point ${it.slot - lineSpec(lineNo(it)).a + 1}`
      : `<b>STPT ${it.stpt}</b> · ${it.group == 'line' ? deps.esc(lnName(lineOf(it.slot))) + ' point ' + ((it.slot % LINE_LEN) + 1) : GROUPS[it.group].label}`) +
    `${it.name ? '<br>' + deps.esc(it.name) : ''}${it.group == 'prec' && !it.name && deps.nearName && deps.nearName(it.x, it.y) ? '<br>near ' + deps.esc(deps.nearName(it.x, it.y)) : ''}<br>${fmtLL(...toLL(it.x, it.y))}${it.group == 'ppt' && it.rngNm ? '<br>Range ' + it.rngNm.toFixed(1) + ' NM' : ''}`;
  // after a change (a point or a whole line deleted ...) an unfinished line is recalculated: the highlighted point and the Done button follow
  function dtc() {
    if (DRY) return; // an AUTO previewed: nothing is drawn, said or kept
    const am = addM && (addM.g == 'line' || addM.g == 'sit') && !addM.rect ? addM : null;
    try {
      dtc0();
    } finally {
      if (am && addM === am) addStart(am.g, am.line);
    }
  }
  function dtc0() {
    ['dp', 'dq', 'dl', 'ds', 'dn', 'da'].forEach(k => G[k].clearLayers());
    DT = [];
    LNP = [];
    attackDraw();
    harmDraw();
    faorDraw();
    const P = deps.dtc && deps.dtc.points();
    dtcInfo();
    sams(deps.getC(), shownSel());
    autoRefresh();
    if (!P) return;
    ['prec', 'ppt', 'line', ...(sitOn() ? ['sit'] : [])].forEach(g =>
      (P[g] || []).filter(p => !p.empty).forEach(dtcMark)
    );
    dtcLinesDraw();
    wtDraw();
    placeLabels();
  }
  // the weapon targets of the DTC (STPT wpntarget_n): a red blinking ring; its menu keeps the target as a TGT steerpoint (STPT 81-99)
  let WTM = [];
  const WTK = P0 => (deps.dtc && deps.dtc.wtargets ? deps.dtc.wtargets() : []);
  const wtKept = (w, P) =>
    !!P && P.prec.some(p => !p.empty && Math.abs(p.x - w.x) < 0.02 && Math.abs(p.y - w.y) < 0.02);
  function wtDraw() {
    WTM = [];
    const W = WTK(),
      P1 = deps.dtc && deps.dtc.points();
    const L = window.L;
    W.filter(w => !wtKept(w, P1)).forEach(w => {
      const mk = L.marker(toLL(w.x, w.y), {
        icon: L.divIcon({ className: 'nxr red', html: '<i></i>', iconSize: [34, 34] }),
        keyboard: false,
        zIndexOffset: 1040, // above the units, as the DTC points (1.4.0-beta.79; was 880)
      }).addTo(G.dp);
      mk.bindTooltip(deps.esc('Wpn TGT ' + (w.n + 1) + ' · ' + w.name), { direction: 'top', offset: [0, -14] });
      mk.bindPopup(() => wtPopup(w), { className: 'mpop', closeButton: false, autoPan: false, minWidth: 210 });
      WTM.push({ w, mk });
    });
  }
  function wtPopup(w) {
    const d = document.createElement('div');
    d.className = 'dtp';
    d.innerHTML = `<div><b>Wpn TGT ${w.n + 1}</b> · ${deps.esc(w.name)}</div><div class="hint">${fmtLL(...toLL(w.x, w.y))} · ${w.altFt} ft</div><div class="bar" style="margin:6px 0 0"><button class="btn" data-a="tgt"${EDIT ? '' : ' disabled'} title="Keep this target as a TGT steerpoint (STPT ${STPT_RANGE.prec})">＋ Add to TGT STPTs</button><button class="btn g rd" data-a="wdel"${EDIT ? '' : ' disabled'} title="Remove this weapon target from the DTC">− Remove</button></div><div class="err"></div>`;
    d.querySelector('[data-a=tgt]').onclick = () => {
      const P = deps.dtc.points(),
        slot = P ? freeSlot(P, 'prec') : -1,
        err = d.querySelector('.err');
      if (slot < 0) {
        err.textContent = 'There is no free TGT Steerpoint (STPT ' + STPT_RANGE.prec + ').';
        return;
      }
      const nm = tgtName(String(w.name).split(WT_SEP)[0]) || 'Map STPT ' + (GROUPS.prec.first + slot);
      deps.dtc.set('prec', slot, { x: w.x, y: w.y, altFt: w.altFt, name: nm });
      map.closePopup();
      dtc();
      toast('Added as STPT ' + (GROUPS.prec.first + slot) + '.');
    };
    d.querySelector('[data-a=wdel]').onclick = () => {
      if (!EDIT) return;
      deps.dtc.wtClear(w.n);
      map.closePopup();
      dtc();
      toast('Weapon target ' + (w.n + 1) + ' removed.');
    };
    return ro(d);
  }
  // the drawing of the HARM page of the flight (SEAD, DEAD or Single shot: deps.harm(group) draws it in the group and says whether there was one); the HARM
  // page draws it itself while it has the map. Drawn again at every zoom (the texts of DEAD are placed for the scale); the last call wins.
  let HMN = 0,
    HMON = false;
  // Display > DCA, OCA and AAR: the pages of A-A and Performance > AAR draw the plan of the flight in a group given to them (deps.faor, deps.oca, deps.aar),
  // as the HARM page does
  const AAN = { fa: 0, oc: 0, ar: 0, ts: 0, sk: 0, ib: 0, cs: 0 },
    AAON = { fa: false, oc: false, ar: false, ts: false, sk: false, ib: false, cs: false },
    AADEP = { fa: 'faor', oc: 'oca', ar: 'aar', ts: 'tasmo', sk: 'strike', ib: 'int', cs: 'cas' };
  function aaDraw(k) {
    const n = ++AAN[k],
      dep = deps[AADEP[k]];
    if (!G[k]) return;
    G[k].clearLayers();
    if (away || !dep || !st.on[k]) return;
    const g = window.L.layerGroup();
    new Promise(r => r(dep({ L: window.L, map, WL: g })))
      .then(ok => {
        if (n !== AAN[k] || away) return;
        G[k].clearLayers();
        if (ok)
          g.getLayers().forEach(l => {
            g.removeLayer(l);
            G[k].addLayer(l);
          });
      })
      .catch(() => {});
  }
  const faorDraw = () => {
    aaDraw('fa');
    aaDraw('oc');
    aaDraw('ar');
    aaDraw('ts');
    aaDraw('sk');
    aaDraw('ib');
    aaDraw('cs');
  };
  function harmDraw() {
    const n = ++HMN;
    if (!G.hm) return;
    G.hm.clearLayers();
    if (away || !deps.harm || !st.on.hm) return;
    const g = window.L.layerGroup();
    new Promise(r => r(deps.harm({ L: window.L, map, WL: g })))
      .then(ok => {
        if (n !== HMN || away) return;
        G.hm.clearLayers();
        if (ok)
          g.getLayers().forEach(l => {
            g.removeLayer(l);
            G.hm.addLayer(l);
          });
      })
      .catch(() => {});
  }
  // the attack worked out on the A-G page (deps.attack(): lines per phase and marks as [lat, lon]); the A-G page draws it itself while it has the map
  function attackDraw() {
    const A = !away && deps.attack && deps.attack();
    if (!A) return;
    const L = window.L,
      lt = pal === PAL.game; // a light map: full dark edges (core/mapink.js)
    // the other group of the flight (lead / element) in white, under the attack shown
    (A.ghost || []).forEach(q => {
      L.polyline(q, { pane: 'atkP', color: '#000', weight: 5, opacity: lt ? 0.85 : 0.4, interactive: false }).addTo(
        G.da
      );
      L.polyline(q, { pane: 'atkP', color: '#fff', weight: 2.5, opacity: 0.95, interactive: false }).addTo(G.da);
    });
    A.segs.forEach(z => {
      const q = z.pts;
      L.polyline(q, {
        pane: 'atkP',
        color: '#000',
        weight: 6,
        opacity: lt ? 0.85 : 0.35,
        dashArray: lt ? z.dash || null : null,
        interactive: false,
      }).addTo(G.da);
      L.polyline(q, { pane: 'atkP', color: z.color, weight: 3.5, dashArray: z.dash || null, interactive: false }).addTo(
        G.da
      );
    });
    A.marks.forEach(m => {
      const c = L.circleMarker(m.ll, {
        pane: 'atkP',
        radius: m.r || 5,
        fillColor: m.color,
        fillOpacity: 1,
        color: '#111',
        weight: 2,
      }).addTo(G.da);
      if (m.label) c.bindTooltip(deps.esc(m.label), { permanent: !!m.perm, direction: 'right', offset: [8, 0] });
    });
  }
  function dtcRing(e) {
    const L = window.L,
      it = e.it,
      g = GROUPS[it.group];
    if (e.ring) {
      G[g.layer].removeLayer(e.ring);
      e.ring = null;
    }
    if (it.group == 'ppt' && it.rngNm > 0.5)
      e.ring = L.circle(e.mk.getLatLng(), {
        radius: it.rngNm * 1852,
        color: dtcCol('ppt', it),
        weight: 1.4,
        fillColor: dtcCol('ppt', it),
        fillOpacity: (st.on.ringfill == null ? 8 : st.on.ringfill) / 100,
        interactive: false,
      }).addTo(G[g.layer]);
  }
  function dtcMark(it) {
    if (it.group == 'prec') it.wt = WTK().some(w => wtKept(w, { prec: [it] }));
    const L = window.L,
      g = GROUPS[it.group],
      mk = L.marker(toLL(it.x, it.y), {
        icon: dtcIcon(it),
        draggable: EDIT,
        zIndexOffset: it.group == 'ppt' ? 1100 : 1050, // above the units (SAM 800-990): a TGT STPT made on a SAM can be picked (1.4.0-beta.79; was 700)
        keyboard: false,
      }).addTo(G[g.layer]),
      e = { it, mk, ring: null };
    mk.bindTooltip(() => dtcTip(it), { direction: 'top', offset: [0, -8] });
    mk.bindPopup(() => ro(dtcPopup(e)), {
      className: 'mpop',
      closeButton: false,
      autoPan: false,
      offset: [0, -4],
      minWidth: 230,
    });
    const isLine = it.group == 'line' || it.group == 'sit';
    // while a line is drawn, a click on a point adds the next point of the line exactly there (snapped), its menu does not open
    mk.on('preclick', () => {
      if (!addM || addM.rect || (addM.g != 'line' && addM.g != 'sit')) return;
      e.skipPop = true;
      const ll = mk.getLatLng();
      setTimeout(() => addM && addPlace(ll), 0);
    });
    mk.on('popupopen', () => {
      if (e.skipPop) {
        e.skipPop = false;
        mk.closePopup();
      }
    });
    mk.on('drag', () => {
      const sn = isLine ? snapTo(mk.getLatLng(), it) : null,
        ll = sn || mk.getLatLng(),
        [x, y] = sn ? sn.xy : fromLL(ll.lat, ll.lng);
      if (isLine) snapRing(sn);
      it.x = x;
      it.y = y;
      if (e.ring) e.ring.setLatLng(ll);
      if (isLine) dtcLinesDraw();
    });
    mk.on('dragend', () => {
      const sn = isLine ? snapTo(mk.getLatLng(), it) : null;
      snapRing(null);
      if (sn) mk.setLatLng(sn);
      const ll = mk.getLatLng(),
        [x, y] = sn ? sn.xy : fromLL(ll.lat, ll.lng);
      if (x < 0 || x > 1024 || y < 0 || y > 1024) {
        dtc();
        toast('That is outside the theater.', true);
        return;
      }
      deps.dtc.set(it.group, it.slot, { x, y });
      dtcInfo();
      G.da.clearLayers();
      attackDraw();
      if (it.group == 'ppt') sams(deps.getC(), shownSel());
    });
    DT.push(e);
    dtcRing(e);
    return e;
  }
  function dtcLinesDraw() {
    const L = window.L,
      SM = sitM();
    LNP.forEach(l => {
      G.dl.removeLayer(l);
      G.ds.removeLayer(l);
      G.dn.removeLayer(l);
    });
    LNP = [];
    TLB.forEach(o => G.dl.removeLayer(o.mk));
    TLB = [];
    dtcLines({
      line: DT.filter(e => e.it.group == 'line').map(e => e.it),
      sit: SM ? DT.filter(e => e.it.group == 'sit').map(e => e.it) : [],
    }).forEach(run => {
      const tk = (PREF.tanks || []).find(
        t => run.pts.length > 1 && Math.hypot(t.x - run.pts[0].x, t.y - run.pts[0].y) < 0.05
      );
      if (tk)
        label(
          G.dl,
          run.pts.map(p => toLL(p.x, p.y)),
          `<b>${deps.esc(tk.cs)}</b>${tk.ac ? `<i>${deps.esc(tk.ac)}</i>` : ''}<i>${deps.esc(tk.t || '')}</i>`,
          'tk clk',
          0,
          TLB,
          () => {
            const C = deps.getC(),
              f = C && C.units.find(u => u.kind == 'flight' && u.wps && deps.flightInfo(u).cs == tk.cs);
            if (!f || !deps.selectFlight || deps.selectFlight(f) === false)
              toast('That flight cannot be selected.', true);
          },
          { key: 'tk:' + tk.cs }
        );
      if (run.pts.length > 1) {
        // an F-15: the colour, the dash and the name of the SIT line (dimmed when it is not shown on the SIT)
        const m = SM && SM[run.line],
          px = m && SIT_DASH_PX[m.dash];
        const lo = {
            color: m ? '#' + m.hex : dtcCol('line'),
            weight: m ? 2.4 : 2,
            opacity: m && !m.on ? 0.4 : 0.9,
            dashArray: px ? px.join(' ') : null,
            interactive: false,
          },
          lp = run.pts.map(p => toLL(p.x, p.y));
        // a SIT line of a pale colour on a light map: a dark edge (the lines without a colour of their own are black there)
        if (m && pal === PAL.game && paperInk(lo.color) != lo.color)
          LNP.push(L.polyline(lp, { ...edgeOf(lo), opacity: m.on ? 0.85 : 0.4 }).addTo(G[run.line > 4 ? 'ds' : 'dl']));
        const pl = L.polyline(lp, lo)
          .bindTooltip(deps.esc(lnName(run.line)), { permanent: true, direction: 'center', className: 'lnlab' })
          .addTo(G[run.line > 4 ? 'ds' : 'dl']);
        LNP.push(pl);
        // a rectangle (a closed box of square corners, also a tanker track): the lengths of its sides
        const bs = run.line && boxSides(run.pts);
        if (bs)
          bs.forEach((nm, i) => {
            const p = run.pts[i],
              q = run.pts[i + 1];
            LNP.push(
              L.marker(toLL((p.x + q.x) / 2, (p.y + q.y) / 2), {
                icon: lenIcon(nmTxt(nm)),
                interactive: false,
                keyboard: false,
                zIndexOffset: 600,
              }).addTo(G.dn)
            );
          });
        // the label in the colour of the line (its element is kept by the tooltip while the layer is hidden)
        const te = m && pl.getTooltip() ? pl.getTooltip().getElement() : null;
        if (te) te.style.color = onPaper('#' + m.hex);
      }
    });
  }
  // pre-planned threat list of BMS (data/ppt.js): the ring range comes from the list (feet), the same value the game uses
  const pptIndex = n => PPT.findIndex(e => e[0].toLowerCase() == String(n).toLowerCase());
  const pptLabel = n => {
    const k = pptIndex(n);
    return k >= 0 ? PPT[k][2] : n;
  };
  const pptRng = e => (e[1] > 1000 ? e[1] / FT_NM : 0);
  // the list entry (weapon systems only) that matches the name of a unit: the longest label found in it, or -1
  const lbl = t =>
    String(t)
      .toLowerCase()
      .replace(/\s*\(.*\)/, '')
      .trim();
  function pptForUnit(name) {
    const n = String(name).toLowerCase();
    let best = -1,
      bl = 0;
    PPT.slice(0, 26).forEach((e, i) => {
      const l = lbl(e[2]);
      if (l.length > bl && n.includes(l)) {
        best = i;
        bl = l.length;
      }
    });
    return best;
  }
  function dtcPopup(e) {
    const it = e.it,
      g = GROUPS[it.group],
      w = document.createElement('div'),
      ll = toLL(it.x, it.y);
    w.className = 'dtp';
    const isLn = it.group == 'line' || it.group == 'sit',
      ln = isLn ? lineNo(it) : 0,
      sp = isLn ? lineSpec(ln) : null,
      SM = isLn ? sitM() : null;
    const head =
      it.group == 'sit'
        ? `<div><b>${deps.esc(lnName(ln))}</b> · SIT line ${ln}, point ${it.slot - sp.a + 1} of ${SIT_LEN}</div>`
        : it.group == 'line'
          ? `<div><b>STPT ${it.stpt}</b> · ${deps.esc(lnName(ln))}, point ${(it.slot % LINE_LEN) + 1} of ${LINE_LEN}</div>`
          : it.group == 'prec'
            ? `<label>STPT<input data-f="stpt" type="number" min="${g.first}" max="${g.first + g.n - 1}" step="1" value="${it.stpt}"></label>`
            : `<div><b>STPT ${it.stpt}</b> · ${g.label}</div>`;
    const cur = pptIndex(it.name),
      PL = deps.dtc.points();
    const more = isLn && PL && lnUsed(PL, ln) < sp.len && freeSlot(PL, it.group, ln) == it.slot + 1; // the last point of an unfinished line
    const body =
      it.group == 'prec'
        ? `<label>Position<input data-f="pos" value="${fmtLL(ll[0], ll[1])}"></label><label>Altitude (ft)<input data-f="alt" type="number" value="${it.altFt}"></label>`
        : it.group == 'ppt'
          ? `<label>Threat<select data-f="type">${cur >= 0 ? '' : !it.name ? '<option value="" selected disabled>— choose a threat —</option>' : `<option value="" selected>${deps.esc(it.name)} (other)</option>`}${PPT.map((e, i) => `<option value="${i}"${i == cur ? ' selected' : ''}>${deps.esc(e[2])}</option>`).join('')}</select></label>`
          : '';
    // an F-15: the looks of the SIT line (name, shown on the SIT, colour, dash), written into [F15_SIT_LINES]
    const m = SM && SM[ln],
      look = m
        ? `<div class="sitlook"><div class="fh">${ln <= 4 ? 'SIT line' : 'Line'}</div><label>Name<input data-f="sname" maxlength="16" value="${deps.esc(lnName(ln))}"></label><div class="slr2"><span>Shown</span><span class="seg sm"><button type="button" class="${m.on ? 'on' : ''}" data-son="1">On</button><button type="button" class="${m.on ? '' : 'on'}" data-son="0">Off</button></span></div><div class="slr2"><span>Colour</span><span class="sitcols">${SIT_QUICK.map(h => `<button type="button" class="sitcol${h == m.hex ? ' on' : ''}" data-shex="${h}" style="background:#${h}" title="#${h}" aria-label="Colour ${h}"></button>`).join('')}<input data-f="shex" maxlength="6" value="${m.hex}" title="Colour, hex RRGGBB"><button type="button" class="sitpkb" data-a="pick" style="background:#${m.hex}" title="Any colour" aria-label="Pick any colour"></button></span></div><div class="sitpk" hidden></div><div class="slr2"><span>Dash</span><span class="seg sm">${SIT_DASH.map((d, i) => `<button type="button" class="${i == m.dash ? 'on' : ''}" data-sdash="${i}" title="${d}">${['—', 'XL', 'L', 'M', '···'][i]}</button>`).join('')}</span></div></div>`
        : '';
    w.innerHTML =
      head +
      body +
      look +
      '<div class="bar' +
      (isLn ? ' bar3' + (it.group == 'sit' ? ' barw' : '') : '') +
      '" style="margin:6px 0 0">' +
      (more ? '<button class="btn" data-a="addn" title="Add the next point of this line">＋ Add point</button>' : '') +
      (it.group == 'sit'
        ? '<button class="btn" data-a="ins" title="A new point between this one and the next (half way)">＋ Insert after</button><button class="btn g" data-a="brk" title="A break after this point: the line goes on in a new piece">⌇ Break after</button>'
        : '') +
      (isLn
        ? ''
        : '<button class="btn g" data-a="conv" title="' +
          (it.group == 'ppt'
            ? 'Turn this pre-planned threat into a precision target (TGT Steerpoint) at the same place'
            : 'Turn this precision target into a pre-planned threat at the same place: pick its type afterwards') +
          '">' +
          (it.group == 'ppt' ? '⇄ TGT Steerpoint' : '⇄ Pre-planned STPT') +
          '</button>') +
      '<button class="btn g rd" data-a="del">' +
      (isLn ? '− Delete point' : ICON.trash + ' Delete') +
      '</button>' +
      (isLn ? '<button class="btn g rd" data-a="dline">' + ICON.trash + ' Delete line</button>' : '') +
      '</div><div class="hint err" style="color:#ff8a8a;min-height:0"></div>';
    const err = m => {
        w.querySelector('.err').textContent = m || '';
      },
      f = k => w.querySelector(`[data-f=${k}]`);
    const put = patch => {
      Object.assign(it, patch);
      deps.dtc.set(it.group, it.slot, patch);
      dtcInfo();
    };
    if (f('stpt'))
      f('stpt').onchange = () => {
        if (!EDIT) return; // move the point to another steerpoint number
        const n = Math.round(+f('stpt').value),
          slot = n - g.first,
          P = deps.dtc.points();
        if (!(n >= g.first && n < g.first + g.n))
          return err('STPT must be ' + g.first + '-' + (g.first + g.n - 1) + '.');
        if (slot == it.slot) return err();
        if (P.prec.some(p => p.slot == slot && !p.empty)) return err('STPT ' + n + ' is already used.');
        const nm = /^Map STPT \d+$/.test(it.name) ? 'Map STPT ' + n : it.name;
        deps.dtc.set(it.group, slot, { x: it.x, y: it.y, altFt: it.altFt, name: nm });
        deps.dtc.clear(it.group, it.slot);
        map.closePopup();
        dtc();
        const z = DT.find(q => q.it.group == it.group && q.it.slot == slot);
        if (z) z.mk.openPopup();
      };
    if (f('alt'))
      f('alt').onchange = () => {
        if (!EDIT) return;
        const v = Math.round(+f('alt').value);
        if (isNaN(v)) return err('Altitude must be a number.');
        err();
        put({ altFt: v });
      };
    if (f('type'))
      f('type').onchange = () => {
        if (!EDIT) return;
        if (f('type').value === '') return;
        const en = PPT[+f('type').value];
        put({ name: en[0], rngNm: pptRng(en) });
        dtcRing(e);
        e.mk.setIcon(dtcIcon(it));
        sams(deps.getC(), shownSel());
        autoRefresh();
      };
    if (f('pos'))
      f('pos').onchange = () => {
        if (!EDIT) return;
        const c = parseLL(f('pos').value);
        if (!c) return err("Use N 37° 05.000'  E 127° 01.000' or 37.0833 127.0167");
        const [x, y] = fromLL(c[0], c[1]);
        if (x < 0 || x > 1024 || y < 0 || y > 1024) return err('That is outside the theater.');
        err();
        e.mk.setLatLng(c);
        put({ x, y });
        dtcRing(e);
      };
    const cv = w.querySelector('[data-a=conv]');
    if (cv)
      cv.onclick = () => {
        // PPT <-> TGT: the point moves to a free slot of the other group (the DTC, the lists and the pages follow)
        const P = deps.dtc.points(),
          to = it.group == 'ppt' ? 'prec' : 'ppt',
          slot = P ? freeSlot(P, to) : -1;
        if (slot < 0)
          return err(
            it.group == 'ppt'
              ? 'There is no free TGT Steerpoint (STPT ' + STPT_RANGE.prec + ').'
              : 'There is no free pre-planned slot (STPT ' + STPT_RANGE.ppt + ').'
          );
        const nm =
          it.group == 'ppt' ? tgtName(pptLabel(it.name) || '') || 'Map STPT ' + (GROUPS.prec.first + slot) : '';
        deps.dtc.set(
          to,
          slot,
          to == 'prec'
            ? { x: it.x, y: it.y, altFt: it.altFt, name: nm }
            : { x: it.x, y: it.y, altFt: 0, name: '', rngNm: 0 }
        );
        removePoint(deps.dtc.points(), it.group, it.slot, deps.dtc.set, deps.dtc.clear);
        map.closePopup();
        dtc();
        const z = DT.find(q => q.it.group == to && q.it.slot == slot);
        if (z && to == 'ppt') z.mk.openPopup();
      };
    w.querySelector('[data-a=del]').onclick = () => {
      dtcDelete(it);
      map.closePopup();
    };
    const an = w.querySelector('[data-a=addn]');
    if (an)
      an.onclick = () => {
        map.closePopup();
        addStart(it.group, ln);
      };
    const dl = w.querySelector('[data-a=dline]');
    if (dl)
      dl.onclick = async () => {
        // the whole line (its 6 rows, or the 30 points of a SIT line)
        if (!(await confirm('Delete all the ' + (ln <= 4 ? 'steerpoints' : 'points') + ' of ' + lnName(ln) + '?')))
          return;
        map.closePopup();
        lineDelete(ln, true);
      };
    // SIT lines 6-12: a point in the middle of the next piece, or a break (the points after it move down one)
    const shift = put => {
      if (!EDIT) return;
      const P = deps.dtc.points();
      if (!P || !sitShift(P, it.slot, 1, deps.dtc.set, deps.dtc.clear, put))
        return err(lnName(ln) + ' is full (' + SIT_LEN + ' points).');
      map.closePopup();
      dtc();
    };
    const ins = w.querySelector('[data-a=ins]');
    if (ins)
      ins.onclick = () => {
        const P = deps.dtc.points(),
          nx = P && P.sit.find(q => q.slot == it.slot + 1 && !q.empty);
        shift(nx ? { x: (it.x + nx.x) / 2, y: (it.y + nx.y) / 2 } : { x: it.x + 2, y: it.y });
      };
    const brk = w.querySelector('[data-a=brk]');
    if (brk) brk.onclick = () => shift(null);
    // the looks: written at once; the lines and the points of that line drawn again, the menu stays open
    const look1 = patch => {
      if (!EDIT || !deps.dtc.setMeta) return;
      deps.dtc.setMeta(ln, patch);
      dtcLinesDraw();
      DT.filter(z => (z.it.group == 'line' || z.it.group == 'sit') && lineNo(z.it) == ln).forEach(z =>
        z.mk.setIcon(dtcIcon(z.it))
      );
      const m2 = sitM()[ln];
      w.querySelectorAll('[data-son]').forEach(b => b.classList.toggle('on', (b.dataset.son == '1') == m2.on));
      w.querySelectorAll('[data-shex]').forEach(b => b.classList.toggle('on', b.dataset.shex == m2.hex));
      w.querySelectorAll('[data-sdash]').forEach(b => b.classList.toggle('on', +b.dataset.sdash == m2.dash));
      if (f('shex')) f('shex').value = m2.hex;
      const pb = w.querySelector('[data-a=pick]');
      if (pb) pb.style.background = '#' + m2.hex;
      if (PK && !fromPk) PK.set(m2.hex);
      autoRefresh();
      dtcInfo(); // the buttons of the lines: the initial of a new name
    };
    if (f('sname')) f('sname').onchange = () => look1({ name: f('sname').value });
    w.querySelectorAll('[data-son]').forEach(b => (b.onclick = () => look1({ on: b.dataset.son == '1' })));
    w.querySelectorAll('[data-shex]').forEach(b => (b.onclick = () => look1({ hex: b.dataset.shex })));
    w.querySelectorAll('[data-sdash]').forEach(b => (b.onclick = () => look1({ dash: +b.dataset.sdash })));
    // any colour: the picker of the program opens under the colours; the line follows while a knob moves, the colour is written when it is let go
    let PK = null,
      fromPk = false;
    const pkb = w.querySelector('[data-a=pick]'),
      pkw = w.querySelector('.sitpk');
    if (pkb && pkw)
      pkb.onclick = () => {
        pkw.hidden = !pkw.hidden;
        pkb.classList.toggle('on', !pkw.hidden);
        if (!PK && !pkw.hidden)
          PK = colorPicker(pkw, sitM()[ln].hex, {
            live: h => {
              pkb.style.background = '#' + h;
              if (f('shex')) f('shex').value = h;
              LNP.filter(
                l => l.getLatLngs && l.getTooltip() && String(l.getTooltip().getContent()) == deps.esc(lnName(ln))
              ).forEach(l => l.setStyle({ color: '#' + h }));
            },
            pick: h => {
              fromPk = true;
              look1({ hex: h });
              fromPk = false;
            },
          });
      };
    if (f('shex'))
      f('shex').onchange = () => {
        const v = f('shex').value.replace(/^#/, '').trim();
        if (!/^[0-9a-f]{6}$/i.test(v)) return err('The colour is 6 hex digits, RRGGBB (FF0000 is red).');
        err();
        look1({ hex: v });
      };
    return w;
  }
  // delete a point; in a line the following points move up so the line stays in one piece
  function dtcDelete(it) {
    const P = deps.dtc.points();
    if (!P || !EDIT) return;
    removePoint(P, it.group, it.slot, deps.dtc.set, deps.dtc.clear);
    dtc();
  }
  // add mode: the next click on the map places the point in the next free slot
  let ADL = null; // the highlight of the point the next click connects to, and the Done button beside it
  const addKey = e => {
    if (e.key == 'Escape') addStop(true);
  };
  // an element that goes away fades out first (its id is dropped at once so that a new one can take its place)
  const fadeOut = el => {
    if (!el) return;
    el.removeAttribute('id');
    if (deps.anim && !deps.anim()) return el.remove();
    const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-in' });
    a.onfinish = a.oncancel = () => el.remove();
  };
  // while a line is drawn the ring shows where the next click would snap
  const addHover = ev =>
    snapRing(addM && (addM.g == 'line' || addM.g == 'sit') && !addM.rect ? snapTo(ev.latlng, null) : null);
  let ADDT = 0; // when the add banner was last taken away without fading: a new one right after only follows the next point (no animation)
  function addStop(fade) {
    if (fade !== true && $('mpadd')) ADDT = Date.now();
    addM = null;
    if (map) map.off('mousemove', addHover);
    snapRing(null);
    rectClear();
    if (ADL) {
      ADL.remove();
      ADL = null;
    }
    host.classList.remove('adding');
    const b = $('mpadd');
    if (b) {
      if (fade === true) fadeOut(b);
      else b.remove();
    }
    window.removeEventListener('keydown', addKey, true);
  }
  function addStart(g, line) {
    const P = deps.dtc && deps.dtc.points();
    if (!P || !EDIT) return;
    addStop();
    const slot = freeSlot(P, g, line);
    if (slot < 0)
      return toast(
        g == 'line'
          ? lnName(line) + ' already has its 6 steerpoints.'
          : g == 'sit'
            ? lnName(line) + ' already has its ' + SIT_LEN + ' points.'
            : 'No free slot left for this kind of point.',
        true
      );
    addM = { g, slot, line };
    if (g == 'line' || g == 'sit') map.on('mousemove', addHover);
    host.classList.add('adding');
    const b = document.createElement('div');
    b.id = 'mpadd';
    b.className = 'mpp' + (Date.now() - ADDT < 400 ? ' still' : '');
    const sa = g == 'sit' ? lineSpec(line).a : 0;
    b.innerHTML =
      g == 'line'
        ? `${deps.esc(lnName(line))}: click on the map to add point ${(slot % LINE_LEN) + 1} of ${LINE_LEN} (STPT ${GROUPS[g].first + slot}); every click adds the next one <button class="btn g">Done</button>`
        : g == 'sit'
          ? `${deps.esc(lnName(line))}: click on the map to add point ${slot - sa + 1} of ${SIT_LEN}; every click adds the next one${slot > sa && slot - sa < SIT_LEN - 1 ? ' <button class="btn g" data-a="brk" title="Leave a gap: the next point starts a new piece of the line">⌇ Break</button>' : ''} <button class="btn g">Done</button>`
          : `Click on the map to place STPT ${GROUPS[g].first + slot} (${GROUPS[g].label}) <button class="btn g">Cancel</button>`;
    host.append(b);
    b.querySelector('button:not([data-a])').onclick = () => addStop(true);
    const bk = b.querySelector('[data-a=brk]');
    if (bk)
      bk.onclick = () => {
        // a break: the next click goes one point further, the empty point between them splits the line
        addM.slot = slot + 1;
        if (ADL) {
          ADL.remove();
          ADL = null;
        }
        bk.remove();
        b.firstChild.textContent = `${lnName(line)}: after a break, click on the map to start the next piece (point ${slot - sa + 2} of ${SIT_LEN}) `;
      };
    window.addEventListener('keydown', addKey, true);
    const prev =
      g == 'line' && slot % LINE_LEN > 0
        ? P.line[slot - 1]
        : g == 'sit' && slot > sa
          ? P.sit.find(q => q.slot == slot - 1)
          : null;
    if (prev && !prev.empty) {
      // an unfinished line: the last point is highlighted and Done sits beside it
      const L = window.L,
        ll = toLL(prev.x, prev.y);
      ADL = L.layerGroup().addTo(map);
      L.marker(ll, {
        icon: L.divIcon({ className: 'nxr', html: '<i></i>', iconSize: [34, 34] }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 900,
      }).addTo(ADL);
      const dm = L.marker(ll, {
          icon: L.divIcon({ className: 'nxd', html: '<button class="btn g">Done</button>', iconSize: [0, 0] }),
          zIndexOffset: 950,
          keyboard: false,
        }).addTo(ADL),
        de = dm.getElement();
      L.DomEvent.disableClickPropagation(de);
      de.querySelector('button').onclick = () => addStop(true);
      b.querySelector('button:not([data-a])').remove();
    }
  }
  function addPlace(latlng) {
    if (addM.rect) return rectPlace(latlng);
    const { g, slot } = addM;
    let sn = null;
    if (g == 'line' || g == 'sit') {
      sn = snapTo(latlng, null);
      snapRing(null);
    }
    const [x, y] = sn ? sn.xy : fromLL(latlng.lat, latlng.lng);
    if (x < 0 || x > 1024 || y < 0 || y > 1024) return toast('That is outside the theater.', true);
    const d = g == 'prec' ? { name: 'Map STPT ' + (GROUPS[g].first + slot) } : {};
    deps.dtc.set(g, slot, Object.assign({ x, y, altFt: 0 }, d));
    addStop();
    const k = GROUPS[g].layer;
    if (!st.on[k]) {
      st.on[k] = true;
      save();
      const c = host.querySelector(`input[data-k=${k}]`);
      if (c) c.checked = true;
    }
    sync();
    dtc();
    if (g == 'line' || g == 'sit') {
      // a line is drawn point after point: stay in add mode until it is full (Done / Esc to stop earlier)
      const line = lineNo({ group: g, slot }),
        P = deps.dtc.points(),
        nx = P ? freeSlot(P, g, line) : -1;
      if (nx >= 0) addStart(g, line);
      else toast(lnName(line) + ' is complete (' + (g == 'sit' ? SIT_LEN + ' points' : '6 steerpoints') + ').');
      return;
    }
    const e = DT.find(z => z.it.group == g && z.it.slot == slot);
    if (e) e.mk.openPopup();
  }

  // Rectangle tool: a closed box (4 corners + the first again = 5 steerpoints) for a geo line. Click the map for its centre, scale it by dragging the corners, move it by
  // its centre handle, then write the corners (NW, NE, SE, SW, NW) into the first LINE that has 5 free steerpoints.
  let RC = null;
  function rectClear() {
    if (RC) {
      map.off('zoomend', RC.upd);
      RC.g.remove();
      RC = null;
    }
  }
  function rectStart(pre) {
    const P = deps.dtc && deps.dtc.points();
    if (!P) return;
    addStop();
    const wl = lineFor(P, pre && pre.whole ? 'whole' : 5),
      line = wl ? wl.n : 0,
      slot = wl ? wl.slot : -1,
      lg = wl ? wl.g : 'line';
    if (!line)
      return toast(
        pre && pre.whole
          ? 'No empty LINE left: a tanker track needs a whole LINE for itself.'
          : 'No LINE has 5 free steerpoints left (a closed rectangle needs 5).',
        true
      );
    addM = { rect: true, line, slot, lg };
    host.classList.add('adding');
    const b = document.createElement('div');
    b.id = 'mpadd';
    b.className = 'mpp';
    b.innerHTML = `Click on the map to place the closed rectangle for ${deps.esc(lnName(line))} (5 ${lg == 'sit' ? 'points' : 'steerpoints'}) <button class="btn g">Cancel</button>`;
    host.append(b);
    b.querySelector('button').onclick = addStop;
    window.addEventListener('keydown', addKey, true);
    if (pre && pre.c) rectPlace({ lat: pre.c[0], lng: pre.c[1] }, pre);
  }
  function rectPlace(c, pre) {
    const L = window.L,
      { line, slot, lg } = addM;
    addM = null;
    rectClear();
    const g = L.layerGroup().addTo(map),
      col = dtcCol(lg, { group: lg, slot }),
      rc = (RC = {
        g,
        line,
        slot,
        c: [c.lat, c.lng],
        a: pre ? pre.a : 10 * NM,
        b: pre ? pre.b : 6 * NM,
        rot: pre ? pre.rot : 0,
        tank: pre && pre.tank,
      }); // half sizes in metres, heading of its "up" side
    const kx = () => 111320 * Math.cos((rc.c[0] * Math.PI) / 180),
      ky = 110574,
      R = () => (rc.rot * Math.PI) / 180;
    const toLLm = (lx, ly) => {
      const r = R();
      return [
        rc.c[0] + (-lx * Math.sin(r) + ly * Math.cos(r)) / ky,
        rc.c[1] + (lx * Math.cos(r) + ly * Math.sin(r)) / kx(),
      ];
    };
    const toLoc = ll => {
      const dx = (ll.lng - rc.c[1]) * kx(),
        dy = (ll.lat - rc.c[0]) * ky,
        r = R();
      return [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)];
    };
    const corners = () =>
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([u, v]) => toLLm(u * rc.a, v * rc.b)); // NW, NE, SE, SW (before turning)
    const rotPos = k => {
      // a turning handle (k = 1 top side, -1 opposite side): 15 px outside the middle of the side
      const t = map.latLngToContainerPoint(toLLm(0, k * rc.b)),
        o = map.latLngToContainerPoint(rc.c),
        d = Math.hypot(t.x - o.x, t.y - o.y) || 1;
      return map.containerPointToLatLng([t.x + ((t.x - o.x) / d) * 15, t.y + ((t.y - o.y) / d) * 15]);
    };
    rc.poly = L.polygon(corners(), {
      color: col,
      weight: 2,
      dashArray: '6 4',
      fillColor: col,
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(g);
    // the lengths of the sides while it is placed (NW-NE and SE-SW: 2a, NE-SE and SW-NW: 2b)
    rc.lens = [0, 1, 2, 3].map(() =>
      L.marker(rc.c, { icon: lenIcon(''), interactive: false, keyboard: false, zIndexOffset: 880 }).addTo(g)
    );
    const lens = () => {
      const cs = corners();
      rc.lens.forEach((mk, i) => {
        const p = cs[i],
          q = cs[(i + 1) % 4];
        mk.setLatLng([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
        const el = mk.getElement();
        if (el) el.firstChild.textContent = nmTxt(((i % 2 ? rc.b : rc.a) * 2) / NM);
      });
    };
    rc.lead = L.polyline([toLLm(0, rc.b), rotPos(1)], { color: col, weight: 1.5, interactive: false }).addTo(g);
    rc.lead2 = L.polyline([toLLm(0, -rc.b), rotPos(-1)], { color: col, weight: 1.5, interactive: false }).addTo(g);
    const mkH = (cls, size) => L.divIcon({ className: 'rch ' + cls, html: '<i></i>', iconSize: [size, size] });
    const btnPos = () => {
      // the Create / Cancel buttons hang under the lowest point of the box and its handles
      const pts = corners().concat([rotPos(1), rotPos(-1)]);
      return [Math.min(...pts.map(p => (p instanceof Array ? p[0] : p.lat))), rc.c[1]];
    };
    const heading = () => {
      if (rc.rm) rc.rm.setTooltipContent(String(Math.round(((rc.rot % 360) + 360) % 360)).padStart(3, '0') + '°');
    };
    const upd = skip => {
      rc.poly.setLatLngs(corners());
      const cs = corners();
      rc.hs.forEach((h, i) => {
        if (skip !== h) h.setLatLng(cs[i]);
      });
      if (skip !== rc.cm) rc.cm.setLatLng(rc.c);
      const rp = rotPos(1),
        rq = rotPos(-1);
      if (skip !== rc.rm) rc.rm.setLatLng(rp);
      if (skip !== rc.rm2) rc.rm2.setLatLng(rq);
      rc.lead.setLatLngs([toLLm(0, rc.b), rp]);
      rc.lead2.setLatLngs([toLLm(0, -rc.b), rq]);
      rc.bm.setLatLng(btnPos());
      heading();
      lens();
    };
    rc.upd = () => upd();
    rc.hs = corners().map((p, i) => {
      const h = L.marker(p, { icon: mkH('', 14), draggable: true, zIndexOffset: 900, keyboard: false }).addTo(g);
      let opp = null;
      h.on('dragstart', () => {
        opp = corners()[(i + 2) % 4];
      });
      h.on('drag', e => {
        // the opposite corner stays: new size and centre from the two corners, in the turned frame
        const ll = e.target.getLatLng(),
          mid = { lat: (ll.lat + opp[0]) / 2, lng: (ll.lng + opp[1]) / 2 },
          [lx, ly] = toLoc({ lat: ll.lat, lng: ll.lng }),
          [ox, oy] = toLoc({ lat: opp[0], lng: opp[1] });
        rc.a = Math.max(0.25 * NM, Math.abs(lx - ox) / 2);
        rc.b = Math.max(0.25 * NM, Math.abs(ly - oy) / 2);
        rc.c = [mid.lat, mid.lng];
        upd(h);
      });
      return h;
    });
    rc.cm = L.marker(rc.c, { icon: mkH('c', 18), draggable: true, zIndexOffset: 900, keyboard: false })
      .addTo(g)
      .on('drag', e => {
        const ll = e.target.getLatLng();
        rc.c = [ll.lat, ll.lng];
        upd(rc.cm);
      });
    const turn = (h, k) =>
      h.on('drag', e => {
        // either round handle turns the box: the heading is that of the handle seen from the middle (+ 180 for the opposite one)
        const ll = e.target.getLatLng(),
          dx = (ll.lng - rc.c[1]) * kx(),
          dy = (ll.lat - rc.c[0]) * ky;
        rc.rot = (Math.atan2(dx, dy) * 180) / Math.PI + (k < 0 ? 180 : 0);
        upd(h);
      });
    rc.rm = turn(
      L.marker(rotPos(1), { icon: mkH('r', 16), draggable: true, zIndexOffset: 900, keyboard: false }).addTo(g),
      1
    );
    rc.rm2 = turn(
      L.marker(rotPos(-1), { icon: mkH('r', 16), draggable: true, zIndexOffset: 900, keyboard: false }).addTo(g),
      -1
    );
    rc.rm.bindTooltip('000°', { permanent: true, direction: 'right', offset: [8, 0], className: 'rtip' });
    map.on('zoomend', rc.upd);
    lens();
    const ban = $('mpadd');
    if (ban) ban.style.display = 'none'; // the buttons are next to the rectangle, not in the banner
    rc.bm = L.marker(btnPos(), {
      icon: L.divIcon({
        className: 'rcb',
        html: `<div class="rcbi"><span>${deps.esc(lnName(line))}</span><button class="btn" data-a="ok">Place</button><button class="btn g" data-a="no">Cancel</button></div>`,
        iconSize: [0, 0],
      }),
      zIndexOffset: 950,
      keyboard: false,
    }).addTo(g);
    const b = rc.bm.getElement();
    L.DomEvent.disableClickPropagation(b);
    L.DomEvent.disableScrollPropagation(b);
    b.querySelector('[data-a=no]').onclick = addStop;
    if (pre) map.fitBounds(rc.poly.getBounds().pad(0.7)); // a rectangle laid on something (tanker track): show it
    b.querySelector('[data-a=ok]').onclick = () => {
      const cs = corners(),
        pts = cs.concat([cs[0]]).map(p => fromLL(p[0], p[1])); // NW, NE, SE, SW and NW again: the box is closed
      if (pts.some(([x, y]) => x < 0 || x > 1024 || y < 0 || y > 1024))
        return toast('The rectangle reaches outside the theater.', true);
      pts.forEach(([x, y], i) => deps.dtc.set(lg, slot + i, { x, y, altFt: 0 }));
      if (rc.tank) {
        PREF.tanks = (PREF.tanks || [])
          .filter(t => Math.hypot(t.x - pts[0][0], t.y - pts[0][1]) > 0.05)
          .concat([{ x: pts[0][0], y: pts[0][1], cs: rc.tank.cs, t: rc.tank.t }]);
        persist();
      } // the line keeps its tanker label
      addStop();
      showLayer(GROUPS[lg].layer);
      sync();
      dtc();
      toast(lnName(line) + ': closed rectangle, 5 points (' + lnRange(line, slot, 5) + ') added to the DTC.');
    };
  }

  // ---- screenshot for the datacard -------------------------------------------------------------
  let H2C = null;
  function loadH2C() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    return (
      H2C ||
      (H2C = new Promise((res, rej) => {
        const e = document.createElement('script');
        e.src = './vendor/html2canvas/html2canvas.min.js';
        e.onload = () => res(window.html2canvas);
        e.onerror = () => {
          H2C = null;
          rej(new Error('The screenshot module could not be loaded'));
        };
        document.head.append(e);
      }))
    );
  }
  let toastT = 0;
  // a warning stays until it is closed
  // notices: informational ones sit at the bottom of the map, danger ones (a refusal and its reason) are red in the middle; both fade by themselves
  let toastA = null;
  function toast(msg, warn) {
    if (DRY) return; // an AUTO previewed: nothing is drawn, said or kept
    const t = $('mptoast');
    // the Map page not shown (an AUTO pressed on another page, A-G > Interdiction): the message of the app
    // (1.4.0-beta.95: the page that holds the toast, not the toast itself, which is hidden between two messages: every message of the Map went to the app)
    if ((!t || !t.parentElement || !t.parentElement.offsetParent) && deps.toastOut) return deps.toastOut(msg, !!warn);
    if (!t) return;
    clearTimeout(toastT);
    if (toastA) {
      toastA.cancel();
      toastA = null;
    }
    t.textContent = msg;
    t.classList.toggle('warn', !!warn);
    t.style.display = '';
    toastT = setTimeout(
      () => {
        if (deps.anim && !deps.anim()) {
          t.style.display = 'none';
          return;
        }
        const a = (toastA = t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in' }));
        a.onfinish = () => {
          t.style.display = 'none';
          toastA = null;
        };
      },
      warn ? 7500 : 5000
    );
  }
  function shotBtn() {
    const s = $('mpshots');
    if (s) s.style.display = shotOn ? 'none' : '';
    const g = $('mpleg');
    if (g) g.classList.toggle('shot', !!shotOn); // the legend is not in the frame of a picture
  }
  // the frame shows the area that will be saved, with the shape of the free space on the datacard
  function sizeFrame() {
    const fr = $('mpfr');
    if (!fr) return;
    const fi = $('mpfi'),
      at = away || host;
    const W = at.clientWidth,
      H = at.clientHeight,
      ar = shotDim().w / shotDim().h,
      a = (shotAng * Math.PI) / 180,
      c = Math.abs(Math.cos(a)),
      sn = Math.abs(Math.sin(a));
    // the size does not depend on the angle (the turned frame always fits the map: its diagonal fits), so turning it only changes the transform: smooth
    let h = Math.max(120, H - 150),
      w = h * ar;
    const diag = Math.hypot(w, h),
      k = Math.min(1, (W - 60) / diag, (H - 150) / diag);
    w = Math.max(60, w * k);
    h = Math.max(60 / ar, h * k);
    const BW = w * c + h * sn,
      BH = w * sn + h * c;
    fr.style.width = Math.round(BW) + 'px';
    fr.style.height = Math.round(BH) + 'px';
    fr.style.left = Math.round((W - BW) / 2) + 'px';
    fr.style.top = Math.round((H - BH) / 2 - 20) + 'px';
    fi.style.width = w + 'px';
    fi.style.height = h + 'px';
    fi.style.left = (BW - w) / 2 + 'px';
    fi.style.top = (BH - h) / 2 + 'px';
    fi.style.transform = `rotate(${shotAng}deg)`;
  }
  // size of the picture of the screenshot: the free space of the datacard (the MDC format has a box of another shape)
  const shotDim = () => (shotK == 'dc' && deps.mdcShot && deps.mdcShot()) || SHOTS[shotK];
  let shotAng = 0; // the frame is turned by this angle (degrees, clockwise): the picture is straightened into the card
  const onKey = e => {
    if (e.key == 'Escape') shotStop();
  };
  let ZO = null;
  // opt.toast: where the message at the end goes (the Briefing page, which borrows the map, shows it on its own map)
  let SHOTOPT = {};
  function shotStart(k, opt) {
    if (!map || shotOn) return;
    shotOn = true;
    SHOTOPT = opt || {};
    shotAng = 0;
    shotK = k || 'dc';
    host.classList.add('shoting');
    if (ZL) zoomApply();
    map.closePopup();
    if (addM) addStop(true);
    const fr = document.createElement('div');
    fr.id = 'mpfr';
    fr.innerHTML =
      '<div id="mpfi"></div><div id="mpfb"><button class="btn" id="mpcap">Capture</button><label class="hint" style="margin:0;display:flex;align-items:center;gap:6px" title="Turn the frame: the map inside it is straightened into the picture">Angle <input type="range" id="mpang" min="0" max="359" step="1" value="0" style="width:130px"><b id="mpangv" style="min-width:34px;text-align:right">0°</b></label><button class="btn g" id="mprot" title="Turn the frame by another quarter">+90°</button><button class="btn g" id="mpcan">Cancel</button></div>';
    (away || host).append(fr); // a page that borrows the map (Briefing) frames it where it is
    sizeFrame();
    shotBtn();
    ZO = { snap: map.options.zoomSnap, wheel: map.options.wheelPxPerZoomLevel };
    map.options.zoomSnap = 0.05;
    map.options.wheelPxPerZoomLevel = 240; // finer, less sensitive wheel zoom while framing
    $('mpcan').onclick = shotStop;
    $('mpcap').onclick = shotTake;
    const setAng = v => {
      shotAng = ((Math.round(v) % 360) + 360) % 360;
      $('mpang').value = shotAng;
      $('mpangv').textContent = shotAng + '°';
      sizeFrame();
    };
    let angRaf = 0;
    if ($('mpang'))
      $('mpang').oninput = () => {
        if (angRaf) return;
        angRaf = requestAnimationFrame(() => {
          angRaf = 0;
          setAng(+$('mpang').value);
        });
      };
    if ($('mprot')) $('mprot').onclick = () => setAng(shotAng + 90);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', sizeFrame);
  }
  function shotStop() {
    shotOn = false;
    host.classList.remove('shoting');
    if (ZO) {
      map.options.zoomSnap = ZO.snap;
      map.options.wheelPxPerZoomLevel = ZO.wheel;
      ZO = null;
    }
    const fr = $('mpfr');
    if (fr) fadeOut(fr);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', sizeFrame);
    shotBtn();
    if (ZL) zoomApply();
  }
  const tainted = c => {
    try {
      c.getContext('2d').getImageData(0, 0, 1, 1);
      return false;
    } catch (e) {
      return true;
    }
  };
  // a picture of the whole map as it is (base map, flight plan, objects), for a card of another page: scale times its size, without the label of the
  // flight (the card has the flight in its title, and the label covered the plan: 1.5.0-beta.26).
  // A base map that cannot be copied (cross-origin) is replaced by the offline coastlines, as for the screenshots. -> {canvas, coast} or null
  async function snap(scale = 2) {
    if (!$('mpmap') || !map) return null;
    try {
      const { c, warn } = await mapPicture({}, scale, undefined, 0, ownLabel);
      return { canvas: c, coast: !!warn };
    } catch (e) {
      return null;
    }
  }
  // THE PICTURE OF THE MAP (html2canvas) of a box of #mpmap {x, y, width, height} ({}: all of it) at a scale: {c, warn}. A base map that cannot be exported (a
  // cross-origin picture: html2canvas leaves it blank without an error) is replaced by the offline coastlines, with a warning
  // turn: the angle of a turned screenshot frame (degrees). The picture is turned back by it to straighten the frame, so the names and labels are
  // turned by it first, each round its point (a label of the map) or its middle (a text next to a symbol, a unit symbol): they come out level in
  // the card
  // skip: an element left out of the picture
  async function mapPicture(box, scale, el, turn = 0, skip = e => false) {
    const h2c = await loadH2C(),
      mp = $('mpmap');
    // what the picture cannot show is not copied: the pages that are hidden, the markers and the labels out of the view (with room for the names that stick
    // out of their markers). The copy takes every style of every part of a symbol, and a campaign has thousands of them all over the theater
    const vb = mp.getBoundingClientRect(),
      ROOM = 400,
      unseen = e => {
        const c = e.classList;
        if (c.contains('hide')) return !e.contains(mp);
        if (!c.contains('leaflet-marker-icon') && !c.contains('leaflet-tooltip')) return false;
        const r = e.getBoundingClientRect();
        return (
          r.right < vb.left - ROOM || r.left > vb.right + ROOM || r.bottom < vb.top - ROOM || r.top > vb.bottom + ROOM
        );
      };
    const run = () =>
      h2c(el || mp, {
        ...box,
        scale,
        useCORS: true,
        logging: false,
        backgroundColor: st.base == 'coast' ? (st.cl ? COAST.light : COAST.dark).sea : '#000',
        ignoreElements: e =>
          e.classList &&
          (e.classList.contains('leaflet-control-container') ||
            e.classList.contains('brhdr') ||
            e.id == 'mpfr' ||
            e.id == 'mpleg' ||
            unseen(e) ||
            skip(e)),
        onclone: doc => {
          // SVG symbols take their colours from the page style sheet: copy them into the SVG so they survive the conversion
          const w = doc.defaultView,
            props = [
              'fill',
              'fill-opacity',
              'stroke',
              'stroke-width',
              'stroke-opacity',
              'stroke-dasharray',
              'opacity',
              'font-family',
              'font-size',
              'font-weight',
            ];
          doc.querySelectorAll('#mpmap svg *, .brcurs svg *').forEach(e => {
            const cs = w.getComputedStyle(e);
            props.forEach(p => e.style.setProperty(p, cs.getPropertyValue(p)));
          });
          if (turn) {
            const rot = (e, origin) => {
              const t = w.getComputedStyle(e).transform;
              e.style.transformOrigin = origin;
              e.style.transform = (t && t != 'none' ? t + ' ' : '') + 'rotate(' + turn + 'deg)';
            };
            doc.querySelectorAll('#mpmap .leaflet-marker-icon').forEach(ic => {
              const e = /** @type {HTMLElement} */ (ic);
              if (e.style.width == '0px' && !e.querySelector('svg')) rot(e, '0 0');
              else if (e.classList.contains('nsym')) {
                rot(e, 'center'); // a unit (friendly, enemy, SAM): its symbol and name upright, as a label
                // one of a group (core/mapstack.js): its place in the group turns too
                const [, , dx, dy] = (e.dataset.stk || '').split(',').map(Number),
                  a = (turn * Math.PI) / 180;
                if (dx || dy) {
                  e.style.marginLeft = parseFloat(e.style.marginLeft) - dx + dx * Math.cos(a) - dy * Math.sin(a) + 'px';
                  e.style.marginTop = parseFloat(e.style.marginTop) - dy + dx * Math.sin(a) + dy * Math.cos(a) + 'px';
                }
              } else
                e.querySelectorAll('span, b, i.nm').forEach(t => {
                  if (!t.querySelector('svg')) rot(t, 'center');
                });
            });
            doc.querySelectorAll('#mpmap .leaflet-tooltip').forEach(t => rot(t, 'center'));
          }
        },
      });
    let c,
      warn = '';
    if (OV && OV._url && tainted(OV._url)) c = null;
    else {
      c = await run();
      if (tainted(c)) c = null;
    }
    if (!c) {
      // the coastlines map (light or dark, as the flight-plan colours) takes the place of the base map
      const base = OV || TL,
        lt = pal !== PAL.dark,
        cg = lt ? G.coastL : G.coastD,
        bg = (lt ? COAST.light : COAST.dark).sea,
        ob = mp.style.background;
      if (base) map.removeLayer(base);
      cg.addTo(map);
      mp.style.background = bg;
      try {
        c = await run();
      } finally {
        map.removeLayer(cg);
        mp.style.background = ob;
        if (base) {
          base.addTo(map);
          base.bringToBack();
        }
      }
      if (tainted(c)) throw new Error('the map contains an image that cannot be exported.');
      warn =
        'WARNING: the base map is not in the screenshot (its server does not allow copying, a browser security rule): the offline coastlines map was used instead. To include it, import the picture: Base map → Imported map picture.';
    }
    return { c, warn };
  }
  // COPY (the button by the screenshots, also in the Briefing room: el, the box of its map, with the cursors of the pilots): the whole map as it is
  // shown, as a picture in the clipboard
  async function copyMap(say, el) {
    const t = say || toast;
    if (!map) return;
    let warn = '';
    try {
      if (!navigator.clipboard || !window.ClipboardItem)
        throw new Error('this browser cannot put a picture in the clipboard');
      const mp = $('mpmap'),
        blob = await busyRun('Copying the map…', async () => {
          const box = el || mp,
            { c, warn: w } = await mapPicture(
              { x: 0, y: 0, width: box.clientWidth, height: box.clientHeight },
              Math.max(1, window.devicePixelRatio || 1),
              el
            );
          warn = w;
          return new Promise(r => c.toBlob(r, 'image/png'));
        });
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
      t(
        warn
          ? warn + ' The map was copied to the clipboard.'
          : 'The map was copied to the clipboard: paste it where you want.',
        !!warn
      );
    } catch (e) {
      t('Copy failed: ' + ((e && e.message) || e), true);
    }
  }
  async function shotTake() {
    const fr = $('mpfr'),
      cap = $('mpcap');
    if (!fr || cap.disabled) return;
    cap.disabled = true;
    cap.textContent = 'Capturing…';
    try {
      const mp = $('mpmap'),
        fb = fr.getBoundingClientRect(),
        mb = mp.getBoundingClientRect(),
        fw = fb.width,
        fh = fb.height,
        cw = parseFloat($('mpfi').style.width); // fb: the box around the turned frame, cw: the width of the frame itself
      const to =
        shotK == 'tg'
          ? 'the target picture (A-G > Target)'
          : shotK == 'kb'
            ? 'the kneeboard cards'
            : deps.mdcShot && deps.mdcShot()
              ? 'the datacard (MDC format, the big white box)'
              : 'the datacard (page 2, bottom left)';
      let { c, warn } = await busyRun('Taking the screenshot…', () =>
        mapPicture(
          { x: fb.left - mb.left, y: fb.top - mb.top, width: fw, height: fh },
          shotDim().out / cw,
          undefined,
          shotAng
        )
      );
      if (shotAng && c) {
        // straighten: turn the picture back by the angle of the frame and keep the middle, of the proportions of the card
        const ow = shotDim().out,
          oh = Math.round((ow * shotDim().h) / shotDim().w),
          r = document.createElement('canvas');
        r.width = ow;
        r.height = oh;
        const q = r.getContext('2d');
        q.fillStyle = '#000';
        q.fillRect(0, 0, ow, oh);
        q.imageSmoothingQuality = 'high';
        q.translate(ow / 2, oh / 2);
        q.rotate((-shotAng * Math.PI) / 180);
        q.drawImage(c, -c.width / 2, -c.height / 2);
        q.setTransform(1, 0, 0, 1, 0, 0); // the north is drawn on it after this: it was in the middle of a turned picture
        c = r;
      }
      // the north on the screenshot (turned with the frame; the target picture has its own, on the Target page) (user, beta.93)
      if (c && shotK != 'tg')
        northMark(
          /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')),
          c.width * 0.012,
          c.width * 0.012,
          -shotAng,
          c.width / 1600
        );
      // the target picture: where its corners are (the frame may be turned: its corners go round its middle)
      let geo = null;
      if (shotK == 'tg') {
        const fe = $('mpfi'),
          fi = fe.getBoundingClientRect(),
          mx = (fi.left + fi.right) / 2,
          my = (fi.top + fi.bottom) / 2,
          hw = fe.offsetWidth / 2,
          hh = fe.offsetHeight / 2,
          an = (shotAng * Math.PI) / 180,
          co = Math.cos(an),
          sn = Math.sin(an),
          at = (dx, dy) => {
            const l = map.containerPointToLatLng([mx + dx * co - dy * sn - mb.left, my + dx * sn + dy * co - mb.top]);
            return [l.lat, l.lng];
          };
        geo = { tl: at(-hw, -hh), tr: at(hw, -hh), bl: at(-hw, hh) };
      }
      const k0 = shotK;
      shotStop();
      deps.setShot(c, k0, geo);
      (SHOTOPT.toast || toast)(
        warn ? warn + ' The screenshot was added to ' + to + '.' : 'Screenshot added to ' + to + '.',
        !!warn
      );
    } catch (e) {
      cap.disabled = false;
      cap.textContent = 'Capture';
      (SHOTOPT.toast || toast)('Screenshot failed: ' + ((e && e.message) || e), true);
    }
  }

  // redraw the data layers for the campaign / selected flight / faction
  // RADAR COVERAGE at 5,000 ft (approximate): the spotted radars (ground / naval units with a long detection range) with the terrain hiding what is below the line of
  // sight (radarcov.js). Heights come from the HeightMap.raw of the BMS folder (deps.elev); without it only the radar horizon limits the range.
  const RC_LEVELS = [1000, 2500, 5000, 10000, 20000],
    rcAlt = () => (RC_LEVELS.includes(st.on.rcalt) ? st.on.rcalt : 5000);
  const RC_IDS = new WeakMap();
  let rcSeq = 0;
  const rcId = C => {
    if (!RC_IDS.has(C)) RC_IDS.set(C, ++rcSeq);
    return RC_IDS.get(C);
  };
  let RCK = '',
    RCBUSY = false,
    RCNOTE = false;
  async function radarCov() {
    if (!map || !G.rc) return;
    const C = deps.getC(),
      alive = C ? radarUnits(UL).filter(r => r.hostile) : [];
    // the key: the campaign file (each opening is a new one), the team seen, the radars still alive (position and range), the altitude, the colours
    const key =
      !st.on.rc || !C
        ? ''
        : rcId(C) +
          '|' +
          (curView == null ? '' : curView) +
          '|' +
          rcAlt() +
          '|' +
          (pal === PAL.dark ? 'd' : 'l') +
          '|' +
          alive.map(r => Math.round(r.x) + ',' + Math.round(r.y) + ',' + r.rng).join(';');
    if ((key === RCK && key !== '') || (key === '' && !RCK)) return;
    if (!key) {
      RCK = '';
      G.rc.clearLayers();
      return;
    }
    if (RCBUSY) return;
    RCBUSY = true;
    RCK = key;
    const rcb = busyStart('Computing the radar coverage…');
    try {
      const radars = alive.slice(),
        L = window.L,
        H = new Map(),
        view = deps.getView(); // the radars of the allies (and of the team seen) are not drawn
      // fixed radar stations: their radar features that are not destroyed (state of the campaign); the owner of an untouched station is not in the campaign file: neutral colour
      try {
        const td = deps.objects && deps.objects.radars ? await deps.objects.radars() : [];
        td.forEach(({ o, feats }) => {
          const fs = C.objFeat ? C.objFeat.get(o.id) : null,
            ow = airbaseOwner(C, o.id),
            side =
              ow == null || ow == 0
                ? 'n'
                : ow == view || allyOf(C, ow, view)
                  ? 'a'
                  : hostileOf(C, ow, view)
                    ? 'f'
                    : 'x',
            seen = new Set();
          if (side == 'a' || side == 'x') return;
          /* the radars of the allies and of the neutral teams are not drawn */ feats.forEach(f => {
            if (fs && fs[f.k] !== undefined && featState(fs[f.k]) == 2) return;
            const x = f.e / FT_KM,
              y = f.n / FT_KM,
              kk = Math.round(x) + ',' + Math.round(y);
            if (seen.has(kk)) return;
            seen.add(kk);
            radars.push({ x, y, rng: f.det, rngAir: f.detAir || f.det, side, name: o.name });
          });
        });
      } catch (e) {
        /* no BMS folder: only the radars of the units */
      }
      /* the campaign knows two detection ranges of a radar: low (up to 5,000 ft) and high (above it); the altitude asked for picks one */
      const hiAlt = rcAlt() > 5000;
      radars.forEach(r => {
        if (hiAlt && r.rngAir) r.rng = r.rngAir;
      });
      if (deps.elev && radars.length) {
        const cells = neededCells(radars),
          pts = cells.map(([i, j]) => ({ e: i * CELL_KM * 3280.84, n: j * CELL_KM * 3280.84 }));
        note('Radar coverage: reading the terrain heights…', -1);
        let hs = null;
        try {
          hs = await deps.elev(pts);
        } catch (e) {
          hs = null;
        }
        if (hs) cells.forEach(([i, j], k) => H.set(i + ',' + j, hs[k] || 0));
        else if (!RCNOTE) {
          RCNOTE = true;
          toast(
            'Radar coverage: terrain heights need the BMS install folder (desktop app, Settings); only the radar horizon is used.',
            true
          );
        }
      }
      if (RCK !== key) return;
      G.rc.clearLayers();
      radars.forEach(r => {
        const poly = coverage(r, (i, j) => H.get(i + ',' + j) || 0, rcAlt()).map(p => toLL(p[0], p[1])),
          c = r.side == 'n' ? '#9aa4b2' : r.ally || r.side == 'a' ? pal.sam.ally.c : pal.sam.foe.c;
        L.polygon(poly, {
          color: c,
          weight: 1,
          opacity: 0.7,
          fillColor: c,
          fillOpacity: 0.12,
          className: 'rcov',
          interactive: false,
        }).addTo(G.rc);
      });
    } catch (e) {
      RCK = key;
      toast('Radar coverage could not be drawn: ' + ((e && e.message) || e), true);
    } finally {
      RCBUSY = false;
      busyEnd(rcb);
      note('');
      if (st.on.rc && RCK !== key) radarCov();
    }
  }
  function refresh() {
    if (!map) return;
    const C = deps.getC(),
      f = shownSel(),
      L = window.L,
      view = deps.getView();
    ['ab', 'nav'].forEach(k => G[k].clearLayers());
    ABM = new Map();
    if (st.on.oa1 || st.on.oe1 || st.on.ox1) OBK = '';
    const D = C ? C.D : deps.D;
    // airbases are white; only the one the selected flight takes off from (same rule as the ATO "Airport" filter: nearest base to the first
    // steerpoint) is coloured, by the faction of the flight: the viewed team, its allies or an enemy
    const w0 = C && f && f.wps && f.wps[0],
      home = w0 ? nearAb(C, w0.x, w0.y) : null,
      hs = !f ? 'unknown' : f.owner == view ? 'own' : allyOf(C, f.owner, view) ? 'ally' : 'enemy';
    mapAirbases(D)
      .filter(a => a.kind != 'ship')
      .forEach(a => {
        const nav = a.kind == 'nav',
          sd = nav || !C ? 'unknown' : airbaseSide(C, a.id, view),
          k = sd != 'unknown' ? sd : home && home[0] == a.id ? hs : 'unknown',
          ic = placeIcon(
            a.kind,
            a.sub,
            nav
              ? null
              : pal === PAL.game
                ? k == 'unknown'
                  ? '#000000'
                  : AB_GAME[k] || AB_COL[k]
                : (pal === PAL.dark ? AB_DARK : AB_COL)[k]
          );
        const mk = L.marker(a.ll, {
          icon: L.divIcon({
            className: 'ico',
            html: ic.html + '<i class="nm">' + deps.esc(a.name) + '</i>',
            iconSize: [ic.w, ic.h],
          }),
          keyboard: false,
          zIndexOffset: nav ? -200 : -100,
        })
          .bindTooltip(deps.esc(a.name), { direction: 'top', offset: [0, -8] })
          .addTo(nav ? G.nav : G.ab);
        if (deps.msa && a.x !== undefined) {
          mk.on('mouseover', () => msaHover(a));
          mk.on('mouseout', () => msaHover(null));
        }
        if (a.kind == 'ab') {
          ABM.set(a.id, mk);
          mk.on('click', () => {
            const r = ABACT.get(a.id);
            if (r && map.hasLayer(r.g)) r.run();
          });
        }
      });
    if (curC !== C || curView !== view) {
      curC = C;
      curView = view;
      units(C, view);
      bull(C);
      OBK = '';
    }
    radarCov();
    sams(C, f);
    plan(C, f);
    flights(C, view, f);
    dtc();
    sync();
    shotBtn();
    samRows();
    const t = $('mptm');
    t.textContent = C && C.now != null ? clock(C.now).split(' · ')[1] : '';
    t.style.display = '';
  }
  return {
    units: () => UL, // for the tests
    // called when the page becomes visible
    async show() {
      levelsBack(); // the LEVELS menu comes home if a page still holds it
      detach();
      if (!map || MAKING) {
        try {
          await init();
        } catch (e) {
          host.innerHTML = '<p class="hint">The map could not be loaded: ' + deps.esc(e.message) + '</p>';
          return;
        }
      }
      map.invalidateSize();
      refresh();
    },
    dtcItems: () => DT.map(e => ({ stpt: e.it.stpt, name: e.it.name, group: e.it.group })),
    // the lines drawn (for the tests): colour, dash, opacity and label
    dtcLineLooks: () =>
      LNP.filter(l => l.getLatLngs).map(l => ({
        col: l.options.color,
        dash: l.options.dashArray || '',
        op: l.options.opacity,
        lab: l.getTooltip() ? String(l.getTooltip().getContent()) : '',
      })),
    refresh,
    fromLL,
    // the NAV OFFSETS of the DTC changed (a page wrote them, or another DTC was opened): their points on the map
    // rows of the NAV OFFSETS written (key): read once the writing is over (a page writes several rows one after the other; the map, when it deletes
    // its points, zeroes them one by one: a row read in the middle would bring a deleted point back)
    offsFromDtc: key => {
      OFFK.add(key);
      clearTimeout(OFFT);
      OFFT = setTimeout(() => {
        const k = new Set(OFFK);
        OFFK.clear();
        offFromDtc(k);
      }, 0);
    },
    offsAll: () => (deps.offs ? deps.offs.all() : {}), // the points of the offsets (tests)
    refreshDtc: () => {
      if (map) {
        dtc();
        sync();
      }
      offFromDtc(); // a DTC opened: its NAV OFFSETS on the steerpoints
    },
    refreshDtcButtons: () => {
      if (map) dtcInfo();
    },
    autoPptFor: list => autoPptFor(list),
    autoAA: (Fz, name) => autoAA(Fz, name),
    autoSame: Fz => autoSame(Fz),
    // AUTO > PPT and AUTO > FLOT for a page (A-G > Interdiction); they say what they did
    autoPpt: () => autoPpt(),
    // an AUTO of the DTC editing already in the DTC (its button dims): 'front', 'ppt', ...
    autoUsed: k => auUsed(k),
    sitOn: () => sitOn(), // the DTC of an F-15 (SIT lines)
    autoFront: () => autoFront(),
    addPpt: m => addPpt(m),
    // the PPT of the DTC ([] without a DTC), and one of them moved (m {x, y}) or removed (no m)
    ppts: () => {
      const P = deps.dtc && deps.dtc.points();
      return P ? P.ppt.filter(p => !p.empty) : [];
    },
    pagePpt: (slot, m) => pagePpt(slot, m),
    isSamPpt: n => !(PPT.length > 0) || isSamPpt(n),
    samRng: (name, rng) => samRng(name, rng),
    // the PPT types of the threat list (Ppt.ini) that are not SAMs: [name]
    otherPpt: () => otherPptNames(),
    palette: () => pal,
    autoPptSlots: () => {
      const P = deps.dtc && deps.dtc.points(),
        o = new Set();
      if (P && AU.ppt)
        AU.ppt.forEach(z => {
          const q = P.ppt[z.slot];
          if (q && !q.empty && Math.hypot(q.x - z.x, q.y - z.y) < 3) o.add(z.slot);
        });
      return o;
    },
    lineNotes: () => {
      const P = deps.dtc && deps.dtc.points(),
        o = {};
      if (!P) return o;
      Object.entries(AU).forEach(([k, r]) => {
        if (k != 'ppt' && auLine(P, r))
          o[r.line] =
            k == 'bull'
              ? 'Bullseye line (AUTO)'
              : k == 'front'
                ? 'Front line (AUTO)'
                : k.startsWith('tk:')
                  ? 'Tanker ' + k.slice(3)
                  : k.startsWith('dca:')
                    ? 'DCA (AUTO)'
                    : k.startsWith('oca:')
                      ? 'OCA (AUTO)'
                      : k;
      });
      dtcLines({ line: P.line.filter(p => !p.empty) }).forEach(run => {
        const tk = (PREF.tanks || []).find(
          t => run.pts.length > 1 && Math.hypot(t.x - run.pts[0].x, t.y - run.pts[0].y) < 0.05
        );
        if (tk && !o[run.line]) o[run.line] = 'Tanker ' + tk.cs;
      });
      return o;
    },
    shotStart,
    shotTake,
    shotStop,
    snap,
    // the LEVELS menu (base map and layers) lent to another page (A-G > Target): moved into el, then back
    // (the menu comes closed; if it was open on the Map page it opens again there)
    // (kept in LEVW while it is away: $ only finds what is in the map page or in the page that borrows the map)
    levelsTo: el => {
      const w = LEVW || $('mpbasew');
      if (!w || !el) return false;
      const m = w.querySelector('#mpbase');
      if (!LEVW) LEVWAS = !!(m && m.style.display != 'none');
      if (m && m.style.display != 'none') w.querySelector('#mpbaseb').click();
      LEVW = w;
      el.append(w);
      return true;
    },
    levelsBack,
    // the map made ready without showing it (for a page that lends a part of it)
    ensure: async () => {
      if (!map || MAKING)
        try {
          await init();
        } catch (e) {}
      return !!map;
    },
    // the colours of the DTC steerpoints in the palette of the base map shown (dark, light or BMS): TGT STPT, weapon target, flight plan
    dtcColors: () => ({ prec: pal.dtc.prec, wpn: '#ef4444', stpt: pal.plan, light: pal === PAL.light }),
    toLL,
    fmtLL,
    isReady: () => !!map,
    get leaflet() {
      return map;
    },
    state: () => st,
    // number of objects drawn in a layer (0 when the layer is off); picture overlay (for tests)
    objectsAll: on => {
      // the Objects switch of the pages (A-G, HARM): the objectives, not the political places (1.4.0-beta.78)
      OBJ_LAYERS.forEach(([t]) => {
        st.on['o' + t] = !!on;
        const c = host.querySelector(`input[data-k=o${t}]`);
        if (c) c.checked = !!on;
      });
      save();
      masters();
      sync();
    },
    objectsOn: () => OBJ_LAYERS.every(([t]) => st.on['o' + t]),
    count: k => (map && G[k] && map.hasLayer(G[k]) ? G[k].getLayers().length : 0),
    overlay: () => OV,
    // the picture now shown as the base of the map page, as {canvas, bounds: [[south, west], [north, east]]} (null when there is none): used by the A-G page as a background
    // the A-G page borrows the Leaflet map (with the layer and flight plan chosen here) and gives it back with detach()
    // view: the page does not edit anything (the Weather page): the points cannot be moved whatever the choice made on the A-G pages
    async attach(el, view) {
      if (!map || MAKING) {
        try {
          await init();
        } catch (e) {
          return null;
        }
      }
      const c = map.getContainer();
      if (!home) home = c.parentNode;
      if (away && away !== el) unlend(); // straight from one page to another
      el.appendChild(c);
      away = el;
      mirror();
      MO = new MutationObserver(mirror);
      MO.observe(host, { attributes: true, attributeFilter: ['class', 'style'] });
      setEdit(view ? false : WEDIT);
      legLend(true);
      planLent();
      map.invalidateSize();
      refresh();
      return { L: window.L, map };
    },
    // the labels moved by the pilot and the colours of the flights of the package, kept with the mission
    style: () => JSON.parse(JSON.stringify(MSTY)),
    setStyle: o => {
      MSTY = mstyOk(o && typeof o == 'object' ? JSON.parse(JSON.stringify(o)) : null);
      PREF.msty = MSTY;
      persist();
      if (map) refresh();
    },
    // the labels of the tanker tracks are kept with the mission (they belong to the DTC lines drawn from the tanker list)
    tanks: () => (PREF.tanks || []).slice(),
    setTanks: a => {
      PENDTK = a;
      if (map) {
        mergeTanks();
        dtc();
        sync();
      }
    },
    detach: el => detach(el),
    // the legend of a lent map (the Briefing room): on, off or switched (no argument); returns the new state
    legend: on => {
      if (LEGL === null) return !!st.legOpen;
      LEGL = on == null ? !LEGL : !!on;
      const g = $('mpleg');
      if (g) {
        g.style.display = LEGL ? '' : 'none';
        if (LEGL && !(deps.anim && !deps.anim()))
          g.animate(
            [
              { opacity: 0, transform: 'translateY(6px)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 150, easing: 'ease-out' }
          );
      }
      legendDraw();
      return LEGL;
    },
    // the Briefing room (beta.60): the colours of the briefer's flights shown instead of one's own (null: one's own again); set(id, hex) gets the
    // changes made while they are shown (they go to the briefer)
    roomCols: (col, set) => {
      const was = JSON.stringify(RCOL);
      RCOL = col && typeof col == 'object' ? col : null;
      RCOLSET = RCOL ? set || null : null;
      if (map && JSON.stringify(RCOL) !== was) refresh();
    },
    // the colours of one's flights (the briefer sends them to the room)
    colours: () => ({ ...MSTY.col }),
    // the Briefing room shows another flight as if it were selected (null, or the selected flight: the map as it is). True when it changed
    viewAs: f => {
      const C = deps.getC();
      if (!f || f === deps.getSel() || !C) f = null;
      if (f === VIEWF && (!f || VIEWC === C)) return false;
      VIEWF = f;
      VIEWC = f ? C : null;
      if (map) {
        sync();
        refresh();
      }
      return true;
    },
    viewing: () => (VIEWF && VIEWC === deps.getC() ? VIEWF : null),
    // the filters the briefer sends to his room
    filters: () => Object.fromEntries(Object.entries(st.on).filter(([k]) => roomKey(k))),
    // the filters of the briefer on this map (null: one's own again)
    roomFilters: on => {
      if (on && typeof on == 'object') {
        if (!OWNON) OWNON = { ...st.on };
        const n = { ...st.on };
        Object.keys(on).forEach(k => {
          if (roomKey(k)) n[k] = on[k];
        });
        if (JSON.stringify(n) === JSON.stringify(st.on)) return;
        st.on = n;
      } else {
        if (!OWNON) return;
        st.on = ownOn();
        OWNON = null;
      }
      if (!map) return;
      // the controls of the Filters menu show the filters on the map
      host.querySelectorAll('input[type=checkbox][data-k]').forEach(c => (c.checked = !!st.on[c.dataset.k]));
      const v = (id, x) => $(id) && ($(id).value = String(x));
      v('mpfill', st.on.ringfill == null ? 8 : st.on.ringfill);
      v('mpmsao', st.on.msaop == null ? 14 : st.on.msaop);
      v('mprca', RC_LEVELS.indexOf(rcAlt()));
      if ($('mprcv')) $('mprcv').textContent = 'Altitude ' + rcAlt().toLocaleString('en-US') + ' ft';
      masters();
      refilter();
      refresh();
    },
    legendText: () => {
      const g = $('mpleg');
      return g && g.style.display != 'none' ? g.innerText : '';
    },
    copy: o => copyMap(o && o.toast, o && o.el),
    zoomLock,
    toggleEdit: () => {
      const r = setEdit(!EDIT);
      if (away) WEDIT = r;
      return r;
    },
    // the borrowing page asks between two drawings too (the map gone home, where it edits): the page's own choice then, so its button does not flicker
    isEdit: () => (away ? EDIT : WEDIT),
    // the map is taken for a heavy one (the bar shows while it is moved); the tests use it
    heavy: b => (HFIX = !!b),
    cyclePlan,
    planMode: () => PLANMODE || LENTMODE,
    // the Settings changed the satellite provider: the layer (and its name in the menu) is made again
    // another theater was chosen: the pictures are placed again, the view goes to the theater, the base map is checked
    // the objects of the theater (list of the game data) were read again: the map asks for them anew
    objectsChanged: () => {
      OBL = null;
      OBLP = null;
      OBK = '';
      if (!map) return;
      try {
        OBJ_ALL.forEach(([t]) => G['o' + t].clearLayers());
        objClear();
        OJ = [];
        objDraw();
      } catch (e) {
        /* the map is not ready */
      }
    },
    theaterChanged: () => {
      // the blocks of the old picture leave the memory (and a picture still being prepared is given up as soon as it is ready)
      if (OVC.sky && OVC.sky._dispose) OVC.sky._dispose();
      else if (OVC.skyP)
        OVC.skyP.then(
          l => l._dispose && l._dispose(),
          () => {}
        );
      OVC = { imgBlob: OVC.imgBlob };
      PREF.view = null;
      if (!map) return;
      try {
        baseMenu();
      } catch (e) {
        /* menu not drawn yet */
      }
      map.fitBounds(theaterBounds());
      setBase();
      refresh();
    },
    rebase: () => {
      if (!map) return;
      try {
        baseMenu();
      } catch (e) {
        /* menu not drawn yet */
      }
      if (st.base == 'sat') setBase();
    },
    underlay: () => {
      const c = OV && OV._url;
      if (!c || !c.getContext || !OV.getBounds) return null;
      const b = OV.getBounds();
      return {
        canvas: c,
        bounds: [
          [b.getSouth(), b.getWest()],
          [b.getNorth(), b.getEast()],
        ],
      };
    },
  };
}
