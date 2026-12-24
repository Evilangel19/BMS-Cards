import { createWeatherPage } from '../core/weatherpage.js';
import { windAt } from '../core/wxprofile.js';
import {
  join as joinPath,
  listDir,
  readBytes,
  isDesktop,
  pickFile,
  saveConfig,
  saveFailed,
} from '../platform/desktop.js';
import { CAM } from '../core/cam-core.js';
import { toLL as mToLL, fromLL as mFromLL, theaterBounds as mBounds } from '../core/mapdata.js';
import { parseLink16 } from '../parsers/link16.js';
import { parseIff } from '../parsers/iff.js';
import { parseTwx } from '../parsers/twx.js';
import { fmapDrift, fmapBlend } from '../parsers/fmap.js';
import { kbAddPic, KBX } from './kneeboard.js';
import { terrain, heightsOf } from './gamefiles.js';
import { FT_KM } from '../core/mapdtc.js';
import { coastKm } from './coast.js';
import { ST } from './state.js';
import { $, appToast, esc, jp, rememberLast } from './base.js';
import { F, dEl, MIR, pushOne } from './datacard.js';
import { draw } from './cardview.js';
import { perfFill } from './perf.js';
import { lines, openDtc, closeDtc } from './dtcfile.js';
import { lend } from './pages.js';
import { apply, cardClear, discardOk, loadCam, manClear } from './selection.js';
import { atoSearch, flightTag } from './ato.js';
import { msfLoad } from './mission.js';
import { busyEnd, busyStart } from '../core/busy.js';

/* Campaign list: every .cam in the BMS Campaign folder; selecting one also loads its weather (.fmap), Link16, IFF and date (.twx) files. */
export const dtcDir = () =>
  ST.CFG.paths.dtc || (ST.CFG.paths.bmsInstall ? joinPath(joinPath(ST.CFG.paths.bmsInstall, 'User'), 'Config') : '');
ST.THEATERS = [];
ST.TH = null;
ST.THGEO = null;
ST.GEOKEY = 'k';
ST.GEOWARN = '';
ST.D_BASE = null;
export let WXS;
export const WXDIR = { files: null };
export const wxKey = ms => {
  const t = Math.floor(ms / 1000);
  return (Math.floor(t / 86400) + 1) * 10000 + Math.floor((t % 86400) / 3600) * 100;
};
// the time of a key of the hourly maps (DHHMM, Zulu: day 1 = the first day of the campaign)
const keyMs = k => ((Math.floor(k / 10000) - 1) * 24 + Math.floor((k % 10000) / 100)) * 3600000;
// the weather of a time: the hourly map of that hour (WeatherMapsUpdates: BMS loads it at its hour and keeps it until the next one); without it the last
// hourly map before, moved with its wind; without hourly maps the map of the campaign, moved with its wind from the time of the campaign
// The ATIS of BMS 4.38.2 (campaign EvilIron, Gunsan, 01:15-03:00): the map of an hour is in use from its hour; BMS goes to it from the map before in
// about 15 min (fmapBlend), with no move of the maps.
const BLEND_MS = 15 * 60000;
export const wxAt = ms => {
  if (ms == null) return ST.WX;
  const k = wxKey(ms),
    w = WXS.get(k);
  if (w) {
    const d = ms - keyMs(k),
      p = d < BLEND_MS ? WXS.get(wxKey(keyMs(k) - 1)) : null;
    return p ? fmapBlend(p, w, d / BLEND_MS) : w;
  }
  let bk = -1;
  for (const kk of WXS.keys()) if (kk < k && kk > bk) bk = kk;
  if (bk > 0) return fmapDrift(WXS.get(bk), ms - keyMs(bk));
  if (WXDIR.files && Object.keys(WXDIR.files).length) return ST.WX;
  const now = ST.C && ST.C.now;
  return ST.WX && now != null ? fmapDrift(ST.WX, ms - now) : ST.WX;
};
// the weather of an hour of a forecast (TAF): the map of that hour after the 15 min of the change. At its first minute BMS still has the map before, so each
// group of the forecast had the weather of the hour before (1.4.0-beta.51 to 1.5.0-beta.27)
const wxHour = ms => wxAt(WXS.has(wxKey(ms)) ? ms + BLEND_MS : ms);
// the weather of the fuel plan (core/fuelplan.js o.wx, 1.4.0-beta.83): the wind at the altitude between the two layers (on the vector, as the Vertical profile)
// and the temperature of the cell as a deviation from ISA (the map temperature is taken at sea level, as the 0 °C line of the profile)
export const wxAir = (x, y, t, a) => {
  const W = wxAt(t);
  if (!W || !W.profile) return null;
  try {
    const pr = W.profile(x, y),
      c = W.at(x, y),
      [hdg, spd] = windAt({ wind: pr.map(q => [q.hdg, q.spd]) }, a);
    return { hdg, spd, alt: a, isa: c && isFinite(c.t) ? c.t - 15 : null };
  } catch (e) {
    return null;
  }
};
// wind aloft at a position (km), time and altitude (ft): the layer nearest to the altitude, from the map of that hour
export const wxWind = (x, y, t, a) => {
  const w = wxAt(t);
  return w && w.wind ? w.wind(x, y, a) : null;
};
export const wxKeys = f => {
  const ts = [];
  ((f && f.wps) || []).forEach(p => {
    if (p.arr) ts.push(p.arr);
    if (p.dep) ts.push(p.dep);
  });
  if (!ts.length) return [];
  const a = Math.min(...ts),
    b = Math.max(...ts),
    o = [];
  // from the hour before the first time: the 15 min after an hour blend the map of that hour with the one before (wxAt)
  for (let t = Math.floor(a / 3600000) * 3600000 - 3600000; t <= b; t += 3600000) if (t >= 0) o.push(wxKey(t));
  // the hours of the forecasts (TAF): from one hour before the target and the landing to two hours after
  [taMs(f), landMs(f)].forEach(m => {
    if (m == null) return;
    for (let t = Math.floor((m - 3600000) / 3600000) * 3600000 - 3600000; t <= m + 3 * 3600000; t += 3600000) {
      const k = wxKey(t);
      if (!o.includes(k)) o.push(k);
    }
  });
  return o;
};
const taMs = f => ((f && f.wps ? f.wps.find(p => ![0, 1, 2, 3, 4, 7, 8].includes(p.act)) : null) || {}).arr;
export async function wxList() {
  const c = [];
  try {
    const cd = campDir();
    if (cd) c.push(jp(cd, 'WeatherMapsUpdates'));
    const bi = ST.CFG.paths.bmsInstall;
    if (bi) c.push(jp(bi, 'Data', 'Campaign', 'WeatherMapsUpdates'));
  } catch (e) {}
  for (const d of c) {
    try {
      const es = await listDir(d),
        m = {};
      es.forEach(e => {
        const x = /^(\d+)\.fmap$/i.exec(e.name);
        if (!e.isDirectory && x) m[+x[1]] = joinPath(d, e.name);
      });
      if (Object.keys(m).length) return m;
    } catch (e) {}
  }
  return {};
}
export async function wxLoadKeys(keys) {
  if (!WXDIR.files) WXDIR.files = await wxList();
  let n = 0;
  for (const k of keys) {
    if (WXS.has(k) || !WXDIR.files[k]) continue;
    try {
      WXS.set(k, CAM.parseFmap(new Uint8Array(await readBytes(WXDIR.files[k]))));
      n++;
    } catch (e) {}
  }
  return n;
}
export const landMs = f => {
  const w = ((f && f.wps) || []).find((p, i) => i > 0 && p.act == 7);
  return w ? w.arr : null;
};
// the forecast of the datacard: of the target or of the landing airbase (choice kept in the settings)
export const tafMode = () => (ST.CFG.ui && ST.CFG.ui.wxTaf === 'LDG' ? 'LDG' : 'TGT');
// a flight with no target steerpoint: the forecast of the landing airbase, whatever the choice
const tgtOf = f => f.wps.find((p, i) => i > 0 && ![0, 1, 2, 3, 4, 7, 8].includes(p.act));
export const tafModeOf = f => (tgtOf(f) ? tafMode() : 'LDG');
// the ground under the target steerpoint (ft MSL), from the heights of the theater: the forecast of the target counts its clouds from there. Kept for each
// place; null: asked, not known (no heights in the BMS folder, a point outside the theater), and asked again the next time
const TGTEL = new Map();
const tgtKey = p => [ST.CFG.paths.bmsInstall || '', ST.TH ? ST.TH.name : '', p.x, p.y].join('|');
const noHeights = () => !isDesktop() || !ST.CFG.paths.bmsInstall;
const tgtGround = f => {
  const p = tgtOf(f);
  return p ? TGTEL.get(tgtKey(p)) : null; // undefined: not read yet
};
/** reads it -> true when it says something new @returns {Promise<boolean>} */
async function tgtGroundLoad(f) {
  const p = f && f.wps && tgtOf(f);
  if (!p || noHeights()) return false;
  const k = tgtKey(p),
    was = TGTEL.get(k);
  if (was != null) return false;
  let h = null;
  try {
    h = await tgtHeights([[p.x, p.y]]);
  } catch (e) {
    /* not known */
  }
  const v = h && h[0] != null ? Math.max(0, Math.round(h[0])) : null;
  TGTEL.set(k, v);
  return v !== was;
}
export function tafSite(f) {
  const o = (F.__ab || [])[1],
    arr = landMs(f);
  if (tafModeOf(f) != 'LDG' || !o || arr == null) return null;
  return { id: (o[1].match(/\((\w+)\)/) || [])[1] || o[1], x: o[2], y: o[3], arr, elev: +F.ab1_4 || 0 };
}
export const tafFor = f => {
  const site = tafSite(f),
    ta = (f.wps.find(p => ![0, 1, 2, 3, 4, 7, 8].includes(p.act)) || {}).arr,
    W = wxAt(site ? site.arr : ta);
  return W ? CAM.tafText(ST.C, W, f, site || undefined, wxHour, tgtGround(f)) : '';
};
export function setTafMode(m) {
  ST.CFG.ui = ST.CFG.ui || {};
  ST.CFG.ui.wxTaf = m == 'LDG' ? 'LDG' : 'TGT';
  saveConfig(ST.CFG).catch(e => saveFailed('config.json', e));
}
// ATIS, TAF and runways from the weather map of the right hour (the campaign map is the fallback); set(k,v) writes the field
export function wxApply(i, set) {
  const f = ST.CL[i] && ST.CL[i].f;
  if (!f || !(ST.WX || WXS.size)) return;
  const d = F.__dep,
    taf = tafFor(f);
  set('__taf', taf);
  const wd = wxAt(d && d[3]);
  if (wd && d) {
    set('atis', CAM.atisText(wd, d, F.ab0_4) + (taf ? '\n' + taf : ''));
    set('matis', CAM.atisText(wd, d, F.ab0_4)); // the MDC format: the ATIS of the airbase only
    set('matis_c', CAM.wxColour(wd, d, F.ab0_4)); // its colour code: shown instead of the METAR when this does not fit the cell at a size that can be read
  }
  (F.__ab || []).forEach((o, j) => {
    if (!o) return;
    const w = wxAt(j == 0 && d ? d[3] : landMs(f)),
      r = w && CAM.pickRwy(w, o);
    if (r) {
      set('ab' + j + '_5', r.nr);
      set('ab' + j + '_6', r.ils);
    }
  });
}
// the weather of the flight chosen: the hourly maps and the ground under its target are read after the first fill, then the datacard is filled again
let WXP = Promise.resolve();
export const wxPrep = i => (WXP = wxPrep0(i));
async function wxPrep0(i) {
  const f = ST.CL[i] && ST.CL[i].f;
  if (!f || !ST.C) return;
  const k = ST.CURK,
    opening = ST.NOPERF, // a mission being opened: its datacard stays as saved, only the pages use the ground
    ground = tgtGroundLoad(f);
  let n = 0;
  if (!opening)
    try {
      n = await wxLoadKeys(wxKeys(f));
    } catch (e) {}
  const g = await ground;
  if (!(n || g) || ST.CURK !== k || !ST.CL[i] || ST.CL[i].f !== f || !ST.AUTO) return;
  // the ground alone changes the forecast only, and not on the card of a mission (it stays as its author saved it)
  const card = n > 0 || !(opening || (ST.MSFCARD && ST.MSFCARD.C === ST.C));
  if (card)
    wxApply(i, (key, v) => {
      if (ST.MANK.has(key) || !(n || key == 'atis' || key == '__taf')) return;
      F[key] = v;
      ST.AUTO[key] = v;
      const e = dEl(key);
      if (e && e.el) e.el.value = v;
      if (MIR[key] && ST.DCS[MIR[key].grp] && lines.length) pushOne(key);
    });
  if (n) perfFill(i);
  else if (card) draw();
  wxPage.render();
}
// the weather of the flight chosen is complete (the cards wait for it)
async function wxReady() {
  await WXP.catch(() => {});
  const x = ST.C && ST.CL[+$('fsel').value || 0];
  if (x && x.f) await tgtGroundLoad(x.f);
}
// Weather page: the selected flight (route, hours of the maps, airbases with ATIS, target forecast) and the buttons of the datacard
export function wxFlight() {
  const i = +$('fsel').value || 0,
    x = ST.C && ST.CL[i];
  if (!x || !x.f || !x.f.wps || !x.f.wps.length) return null;
  const f = x.f,
    d = F.__dep,
    B = [0, 1, 2, 3, 4, 7, 8],
    ta = (f.wps.find(p => !B.includes(p.act)) || {}).arr,
    land = landMs(f);
  const hours = wxKeys(f)
      .filter(k => WXS.has(k))
      .map(k => ((Math.floor(k / 10000) - 1) * 24 + Math.floor((k % 10000) / 100)) * 3600000),
    end = f.wps.findIndex((p, j) => j > 0 && p.act == 7),
    w2 = end > 0 ? f.wps.slice(0, end + 1) : f.wps;
  const bases = [];
  (F.__ab || []).forEach((o, j) => {
    if (!o) return;
    const ms = j == 0 && d ? d[3] : land,
      Wb = wxAt(ms),
      id = (o[1].match(/\((\w+)\)/) || [])[1] || o[1],
      elev = +F['ab' + j + '_4'] || 0;
    bases.push({
      role: ['DEP', 'ARR', 'ALTN'][j],
      name: o[1],
      x: o[2],
      y: o[3],
      ms,
      elev,
      rwy: F['ab' + j + '_5'],
      ils: F['ab' + j + '_6'],
      atis: Wb && ms != null ? CAM.metarText(Wb, [id, o[2], o[3], ms], elev) : '', // the Weather page and its cards: the METAR
      col: Wb && ms != null ? CAM.wxColour(Wb, [id, o[2], o[3], ms], elev) : '',
    });
  });
  return {
    title: x.label,
    wps: f.wps,
    labels: f.wps.map((_, k) => F['fp' + k + '_0'] || ''),
    alt: Math.max(0, ...w2.map(p => p.z * 10)),
    dep: d ? d[3] : f.wps[0].dep || f.wps[0].arr,
    tot: ta || null,
    land,
    hours,
    bases,
    taf: tafFor(f),
    // both forecasts for the Weather card: of the target and of the landing airbase
    tafTgt: ta != null && wxAt(ta) ? CAM.tafText(ST.C, wxAt(ta), f, undefined, wxHour, tgtGround(f)) : '',
    tgtMsl: !!tgtOf(f) && (noHeights() || tgtGround(f) === null), // the ground of the target is not known: its clouds are over the sea
    tafLdg: (() => {
      const o = (F.__ab || [])[1];
      if (!o || land == null || !wxAt(land)) return '';
      const id = (o[1].match(/\((\w+)\)/) || [])[1] || o[1];
      return CAM.tafText(ST.C, wxAt(land), f, { id, x: o[2], y: o[3], arr: land, elev: +F.ab1_4 || 0 }, wxHour);
    })(),
    tafMode: tafModeOf(f),
    noTgt: !tgtOf(f), // no target steerpoint: TGT cannot be chosen
    tafId: (tafSite(f) || {}).id || '',
  };
}
// force: write ATIS, TAF and runways again, also over what was typed by hand; fillState tells whether the datacard already holds them
export function wxFill() {
  const i = +$('fsel').value || 0;
  wxApply(i, (key, v) => {
    ST.MANK.delete(key);
    F[key] = v;
    if (ST.AUTO) ST.AUTO[key] = v;
    const e = dEl(key);
    if (e && e.el) e.el.value = v;
    if (MIR[key] && ST.DCS[MIR[key].grp] && lines.length) pushOne(key);
  });
  perfFill(i);
}
export function wxFillState() {
  const i = +$('fsel').value || 0;
  let diff = false;
  try {
    wxApply(i, (key, v) => {
      if (String(F[key] == null ? '' : F[key]) !== String(v == null ? '' : v)) diff = true;
    });
  } catch (e) {}
  return { diff };
}
export let wxPage;
export const campDir = () =>
  ST.CFG.paths.campaigns ||
  (ST.CFG.paths.bmsInstall ? jp(ST.CFG.paths.bmsInstall, 'Data', ST.TH ? ST.TH.campaign : 'Campaign') : '');
// the campaign menu (.cam) and the menu of the Tactical Engagements (.tac) and training missions (.trn, the same format) are separate; choosing in one clears the other
export const setSel = n => {
  const te = /\.(tac|trn)$/i.test(n || '');
  $('csel').value = te ? '' : n || '';
  $('tesel').value = te ? n : '';
  $('csel').classList.toggle('dimsel', !!n && te);
  $('tesel').classList.toggle('dimsel', !!n && !te);
}; // the menu not in use is darkened
export async function fillCampaigns() {
  const sel = $('csel'),
    tsel = $('tesel'),
    d = campDir();
  if (!isDesktop() || !d) {
    sel.innerHTML = '<option value="">— set the BMS folder in Settings, or use Open ▾ › Campaign —</option>';
    tsel.innerHTML = '<option value="">— Select a TE or Training —</option>';
    return;
  }
  const all = (await listDir(d)).filter(e => !e.isDirectory),
    srt = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }),
    opt = (n, rx) => `<option value="${esc(n)}">${esc(n.replace(rx, ''))}</option>`;
  const names = all
      .filter(e => /\.cam$/i.test(e.name) && !/^instant/i.test(e.name) && !/^save\d+\.cam$/i.test(e.name))
      .map(e => e.name)
      .sort(srt),
    tacs = all
      .filter(e => /\.(tac|trn)$/i.test(e.name) && !/^te_new(_nt)?\.tac$/i.test(e.name)) // TE_New, TE_New_NT: the blanks of BMS for a new TE
      .map(e => e.name)
      .sort(srt);
  sel.innerHTML = '<option value="">— select a campaign —</option>' + names.map(n => opt(n, /\.cam$/i)).join('');
  if (!names.length)
    sel.innerHTML = '<option value="">— no campaigns found in ' + d.replace(/</g, '&lt;') + ' —</option>';
  tsel.innerHTML =
    '<option value="">— Select a TE or Training —</option>' +
    tacs
      .map(n =>
        /\.trn$/i.test(n) ? opt(n, /\.trn$/i).replace(/<\/option>$/, ' · Training</option>') : opt(n, /\.tac$/i)
      )
      .join('');
  if (!tacs.length) tsel.innerHTML = '<option value="">— no TE or training found —</option>';
}
// the last choice wins: the arrow keys on the menu choose one campaign after the other, and a slow file of a campaign left behind must not end up over the one chosen last
// the Weather card: the BMS terrain heights (ft) at points in km, null without the BMS folder
async function tgtHeights(pts) {
  const t = await terrain();
  return t
    ? heightsOf(
        t,
        pts.map(p => ({ n: p[1] * FT_KM, e: p[0] * FT_KM }))
      )
    : null;
}
let CAMGEN = 0;
// a campaign or a mission opened another way (Open menu): a choice of the menu still loading is dropped
export const campCancel = () => ++CAMGEN;
export async function selectCampaign(name) {
  const bz = name ? busyStart('Loading the campaign…') : 0;
  try {
    return await selectCampaign0(name);
  } finally {
    if (bz) busyEnd(bz);
  }
}
async function selectCampaign0(name) {
  const gen = ++CAMGEN,
    stale = () => gen !== CAMGEN;
  if (ST.C && !(await discardOk())) {
    if (!stale()) setSel(ST.CAMSEL);
    return;
  }
  if (stale()) return;
  if (name !== ST.CAMSEL) await leaveTeDtc();
  if (stale()) return;
  ST.CAMSEL = name;
  setSel(name);
  rememberLast('lastCamp', name);
  if (!name) {
    ST.C = null;
    ST.CL = [];
    ST.WX = null;
    ST.L16 = null;
    ST.IFFP = null;
    cardClear();
    atoSearch();
    $('fsel').innerHTML = '<option>— select a flight —</option>';
    $('cinfo').textContent = '';
    return;
  }
  const dir = campDir(),
    es = await listDir(dir),
    stem = name.replace(/\.(cam|tac|trn)$/i, '');
  if (stale()) return;
  const find = (...sfx) => {
    const e =
      es.find(e => !e.isDirectory && sfx.some(s => e.name.toLowerCase() === (stem + s).toLowerCase())) ||
      (sfx.some(s => /txtpb/.test(s))
        ? es.find(
            e =>
              !e.isDirectory &&
              e.name.toLowerCase().startsWith(stem.toLowerCase()) &&
              /l16.*\.(txtpb|txt)$|\.txtpb$/i.test(e.name)
          )
        : null);
    return e && e.name;
  };
  const got = [],
    miss = [];
  ST.WX = null;
  WXS.clear();
  WXDIR.files = null;
  ST.L16 = null;
  ST.IFFP = null;
  const tryLoad = async (label, names, fn) => {
    const n = find(...names);
    if (!n) {
      miss.push(label);
      return;
    }
    try {
      const b = await readBytes(joinPath(dir, n));
      if (stale()) return;
      await fn(b);
      got.push(label);
    } catch (e) {
      miss.push(label + ' (unreadable)');
    }
  };
  const txt = b => new TextDecoder('latin1').decode(b);
  await tryLoad('weather', ['.fmap'], b => {
    ST.WX = CAM.parseFmap(new Uint8Array(b));
  });
  await tryLoad('Link16', ['_l16.txtpb', '.l16.txtpb', '-l16.txtpb', '.txtpb', '_link16.txtpb'], b => {
    const m = parseLink16(txt(b));
    if (!Object.keys(m).length) throw 0;
    ST.L16 = m;
  });
  await tryLoad('IFF', ['.iff'], b => {
    const m = parseIff(txt(b));
    if (!Object.keys(m).length) throw 0;
    ST.IFFP = m;
  });
  await tryLoad('date', ['.twx'], b => {
    const T = parseTwx(new Uint8Array(b).buffer),
      v = T.iso;
    CAM.setGusts(T.gust); // the gusts of the METAR
    $('d1').value = v;
    ST.D1PREV = v;
    CAM.setBase(v);
    try {
      localStorage.setItem('bmsd1', v);
    } catch (e) {}
  });
  if (stale()) return;
  $('cinfo').textContent =
    (got.length ? 'Loaded: ' + got.join(', ') + '. ' : '') +
    (miss.length ? 'Not found: ' + miss.join(', ') + '.' : '') +
    (miss.includes('Link16')
      ? ' (files starting with "' +
        stem +
        '": ' +
        (es
          .filter(e => e.name.toLowerCase().startsWith(stem.toLowerCase()))
          .map(e => e.name.slice(stem.length))
          .join(' ') || 'none') +
        ')'
      : '');
  let bytes;
  try {
    bytes = await readBytes(joinPath(dir, name));
  } catch (e) {
    if (!stale()) alert('Unable to read the campaign file: ' + ((e && e.message) || e), 'bad');
    return;
  }
  if (stale()) return;
  await loadCam(new File([bytes], name), stale);
  if (ST.C) ST.C.isTrn = /\.trn$/i.test(name); // a training mission: the Training SOP on the Smart ROE / SOP card
  if (stale()) return;
  if (ST.C && ST.C.isTe)
    $('cinfo').textContent =
      (/\.trn$/i.test(name) ? 'Training mission. ' : 'Tactical Engagement. ') + $('cinfo').textContent;
  // a TE (.tac) or a training mission (.trn) with its DTC <name>.ini next to it: BMS loads that file for the mission (the callsign.ini is for the
  // campaigns). It is opened with it, unless the last DTC is about to be opened at start (Settings > Open last at start: the last one opened wins, as
  // before); choosing another TE, a campaign or nothing closes it again (leaveTeDtc). The file is protected: dtcfile.js dtcOverwrite.
  const ini = /\.(tac|trn)$/i.test(name) ? find('.ini') : null;
  const prev = ST.DTCF && ST.DTCF.path;
  ST.TRAIN = ini ? { path: joinPath(dir, ini), name: ini, prev: prev || null } : null;
  if (ST.TRAIN) {
    $('cinfo').textContent =
      (/\.trn$/i.test(name) ? 'Training mission' : 'Tactical Engagement') +
      ' (its DTC: ' +
      ini +
      '). ' +
      $('cinfo').textContent.replace(/^(Tactical Engagement|Training mission)\. /, '');
    const open = prev;
    if (open && open.toLowerCase() == ST.TRAIN.path.toLowerCase()) ST.TRAIN.prev = null;
    if (!ST.TRAINSKIP && (!open || open.toLowerCase() != ST.TRAIN.path.toLowerCase())) {
      const dirty = lines.some(l => l.dirty);
      if (
        !dirty ||
        (await confirm(
          'Open the DTC of the mission (' +
            ini +
            ')?\n\nThe DTC open now has changes not written: they are lost. Cancel keeps it open.'
        ))
      )
        try {
          const b = await readBytes(ST.TRAIN.path);
          if (stale()) return;
          await openDtc({
            name: ini,
            path: ST.TRAIN.path,
            arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
          });
        } catch (e) {
          appToast('The DTC of the mission could not be read: ' + ((e && e.message) || e), true);
        }
    }
  }
}
// another TE, a campaign or nothing chosen: the DTC of the TE / training mission opened with it is closed, and the DTC open before it comes back (else none).
// A DTC opened by hand since then stays.
async function leaveTeDtc() {
  const t = ST.TRAIN;
  ST.TRAIN = null;
  if (!t) return;
  const open = ST.DTCF && ST.DTCF.path;
  if (!open || open.toLowerCase() != t.path.toLowerCase()) return;
  if (
    lines.some(l => l.dirty) &&
    !(await confirm('The DTC of the mission (' + t.name + ') has changes not written: they are lost.', {
      ok: 'Close it',
      no: 'Keep it open',
    }))
  )
    return;
  if (t.prev)
    try {
      const b = await readBytes(t.prev);
      await openDtc({
        name: t.prev.split(/[\\/]/).pop(),
        path: t.prev,
        arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
      });
      return;
    } catch (e) {
      /* the DTC before it is gone: none */
    }
  closeDtc();
}
export async function loadFmap(file) {
  let W;
  try {
    W = CAM.parseFmap(new Uint8Array(await file.arrayBuffer()));
  } catch (e) {
    return alert('Unable to read the .fmap: ' + e.message, 'bad');
  }
  if (ST.C && ST.CL.length && !(await discardOk())) return;
  manClear();
  ST.WX = W;
  if (ST.C && ST.CL.length) apply(+$('fsel').value || 0, 'fresh');
  else alert('Weather loaded: open a campaign to fill in the ATIS.');
}
export async function loadL16(file) {
  const m = parseLink16(await file.text());
  if (!Object.keys(m).length) return alert('No STN found in the Link16 file.', 'bad');
  ST.L16 = m;
  atoSearch();
  if (ST.C && ST.CL.length) apply(+$('fsel').value || 0);
  else alert('Link16 loaded: open a campaign to fill in the STNs.');
}
export async function loadIFF(file) {
  const m = parseIff(await file.text());
  if (!Object.keys(m).length) return alert('No IFF policy found in the file.', 'bad');
  ST.IFFP = m;
  if (ST.C && ST.CL.length) apply(+$('fsel').value || 0);
  else alert('IFF policy loaded: open a campaign to fill in the IFF column.');
}
export async function loadTwx(file) {
  let T;
  try {
    T = parseTwx(await file.arrayBuffer());
  } catch (e) {
    return alert(e.message, 'bad');
  }

  const v = T.iso;
  if (ST.C && ST.CL.length && !(await discardOk())) return;
  CAM.setGusts(T.gust);
  manClear();
  $('d1').value = v;
  ST.D1PREV = v;
  CAM.setBase(v);
  try {
    localStorage.setItem('bmsd1', v);
  } catch (e) {}
  if (ST.C && ST.CL.length) apply(+$('fsel').value || 0, 'fresh');
  else alert('Date imported: campaign day 1 = ' + v);
}

// run 14: statements that run when the program starts (in the order of the original file)
export async function init14() {
  WXS = new Map();
  KBX.src.wx = () => (wxPage ? wxPage.allCards() : []); // Add all cards (Kneeboard)
  wxPage = createWeatherPage({
    root: $('wx'),
    esc,
    flight: () => {
      const f = wxFlight();
      return f ? { ...f, tag: flightTag() } : f;
    },
    at: wxAt,
    // the terrain under the route of the Vertical profile (the HeightMap of the BMS folder; none in the browser)
    elev: async pts => {
      const t = await terrain();
      return t ? heightsOf(t, pts) : null;
    },
    fill: wxFill,
    fillState: wxFillState,
    setTaf: setTafMode,
    ...lend(true),
    toLL: (x, y) => mToLL(x, y),
    fromLL: (a, b) => mFromLL(a, b),
    get bounds() {
      return mBounds();
    },
    // the Weather card: terrain heights, coasts in km, the Kneeboard
    heights: pts => tgtHeights(pts),
    ready: wxReady,
    coast: () => coastKm(),
    kbAdd: (blob, name, alt, dark) => kbAddPic(blob, name, alt, dark),
    toast: (m, bad) => appToast(m, bad),
  });
  // the TE / Training menu as wide as the campaign menu (its names are longer: it would grow)
  const cs = $('csel'),
    syncW = () => {
      if (cs.offsetWidth) $('tesel').style.width = cs.offsetWidth + 'px';
    };
  if (window.ResizeObserver) new ResizeObserver(syncW).observe(cs);
  syncW();
  $('csel').onchange = () => selectCampaign($('csel').value);
  $('tesel').onchange = () => selectCampaign($('tesel').value);
  $('cam').onclick = async () => {
    const f = await pickFile({
      exts: ['cam', 'tac', 'trn', 'bcrd'],
      startDir: ST.CFG.paths.campaigns,
      title: 'Open a campaign, a Tactical Engagement, a training mission or a mission',
    });
    if (!f) return;
    if (/\.bcrd$/i.test(f.name)) {
      msfLoad(await f.text(), f);
      return;
    }
    if (await discardOk()) {
      const gen = campCancel();
      loadCam(f, () => gen !== CAMGEN);
    }
  };
  $('fsel').onchange = () => ST.C && apply(+$('fsel').value);
  $('rstf').onclick = async () => {
    if (!ST.C || !(await confirm("Discard the changes made by hand to this flight's datacard?"))) return;
    apply(+$('fsel').value || 0, 'reset');
  };
}
