import {
  loadConfig,
  isDesktop,
  pickFolder,
  saveConfig,
  fileExists,
  readBytes,
  canWriteAppDir,
  onSaveFail,
  appDir,
  join,
  freezeFiles,
  writeBytes,
} from '../platform/desktop.js';
import { APP_VERSION } from '../core/version.js';
import { ST } from './state.js';
import { $, animOn, applyAnim, esc, osNoMotion } from './base.js';
import { campDir, dtcDir, fillCampaigns, selectCampaign } from './campaign.js';
import { verCheck } from './ready.js';
import { kbDir, kbFmt, kbMemLoad, kbRender, kbToneSample, OKB, okbDefDir, okbSync } from './kneeboard.js';
import { inkRGBA, PAPER } from '../core/tone.js';
import { GAMEDATA, loadGameData } from './gamedata.js';
import { applyFormToggle, closeEd } from './editor.js';
import { mapV, sqPage } from './pages.js';
import { roeRefreshPage } from './roepage.js';
import { view, openDtc } from './dtcfile.js';
import { initAppear } from './appear.js';
import { ic, setOpen, setSwitch, swRow, top } from './settingsui.js';
import { diagInner, warnCount } from './settingsdiag.js';
import { dataBusy, dataPage, restartInfo } from './settingsdata.js';
import { helpFill, helpPdf } from './settingshelp.js';

/* ---------- Settings ---------- */
export const CFG_PATHS = [
  ['bmsInstall', 'BMS install folder'],
  ['campaigns', 'Campaigns folder'],
  ['dtc', 'DTC folder'],
  ['kneeboardDir', 'Kneeboard DDS folder'],
  ['missions', 'Missions folder'],
  ['okbDir', 'OpenKneeboard folder'],
];
export const AUTO_HINT = {
  campaigns: () => campDir(),
  dtc: () => dtcDir(),
  kneeboardDir: () => kbDir(),
  okbDir: () => okbDefDir(),
};
// start-up option: the last DTC and the last campaign / tactical engagement are opened again (desktop app)
export async function autoLoadLast() {
  const u = ST.CFG.ui || {};
  if (!isDesktop() || !u.autoLoad) return;
  const c = u.lastCamp,
    d = u.lastDtc;
  // a training mission opens its own DTC, unless the last DTC is opened just after (the last one opened wins, as before)
  ST.TRAINSKIP = !!(d && (await fileExists(d)));
  try {
    if (c && [...$('csel').options, ...$('tesel').options].some(o => o.value == c)) await selectCampaign(c);
  } finally {
    ST.TRAINSKIP = false;
  }
  if (d && (await fileExists(d))) {
    const b = await readBytes(d);
    await openDtc({
      name: d.split(/[\\/]/).pop(),
      path: d,
      arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
    });
  }
}

// The sections of the window. The switches and boxes of a section tell which section has unsaved changes (a dot on its entry).
const SECTIONS = ['folders', 'diag', 'general', 'datacard', 'kneeboard', 'mission', 'map', 'data', 'help'];
const SW_OF = {
  general: ['autoLoad', 'anim', 'upd', 'oneShot', 'oneCard', 'editTrain'],
  datacard: ['form', 'others', 'mfd'],
  kneeboard: ['paperOn', 'toneOn', 'toneDark'],
  mission: ['rulesEdit'],
  map: ['sat'],
};
let LAST = 'folders'; // the section shown the last time
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Mission radius: the default of config.js (60 NM) is the value tested with whole packages (tests/run-mission.mjs: every datacard the same after the trip
// through the file). Under it the mission still opens, but the targets of the other flights of the package can be left out (their names lost on the card).
const RAD_OK = 60;
const radLow = r => r !== '' && r != null && +r < RAD_OK;

// What the pilot has typed or switched, as plain values (the same shape for the values at the start, to see what changed)
function readForm(dlg) {
  const q = id => dlg.querySelector('#' + id),
    on = k => dlg.querySelector('[data-a=sw][data-k=' + k + ']').classList.contains('on');
  const sw = {};
  Object.values(SW_OF)
    .flat()
    .forEach(k => (sw[k] = on(k)));
  const rad = q('c-rad').value.trim(),
    zoom = q('c-zoom').value.trim();
  return {
    paths: Object.fromEntries(CFG_PATHS.map(([k]) => [k, q('f-' + k).value.trim()])),
    sw,
    radius: rad === '' ? '' : clamp(+rad || 0, 0, 300),
    trackers: q('c-trk').value.trim(),
    tone: { bright: +q('c-tb').value, contrast: +q('c-tc').value },
    paper: +q('c-pw').value,
    okb: /** @type {HTMLElement} */ (q('c-okb').querySelector('.on')).dataset.v,
    cards: /** @type {HTMLElement} */ (q('c-cards').querySelector('.on')).dataset.v,
    sat: {
      url: q('c-url').value.trim(),
      key: q('c-key').value.trim(),
      attr: q('c-attr').value.trim(),
      zoom: zoom === '' ? 18 : clamp(Math.round(+zoom || 18), 5, 22),
    },
  };
}
// the part of the values that belongs to a section
const OF = {
  folders: v => v.paths,
  general: v => [v.sw.autoLoad, v.sw.anim, v.sw.upd, v.sw.oneShot, v.sw.oneCard, v.sw.editTrain],
  datacard: v => [v.sw.form, v.sw.others, v.sw.mfd],
  kneeboard: v => [v.sw.paperOn, v.paper, v.sw.toneOn, v.sw.toneDark, v.tone, v.okb, v.cards],
  mission: v => [v.radius, v.trackers, v.sw.rulesEdit],
  map: v => [v.sw.sat, v.sat],
};

export async function openSettings() {
  const dlg = $('cfg');
  if (dlg.open) return;
  const desk = isDesktop(),
    [loc, chk, app] = await Promise.all([
      loadConfig().then(r => r.location),
      APPCHK || canWriteAppDir(), // the check made at start (it writes a small file: not again each time the window opens)
      desk ? appDir() : '',
    ]);
  const prog = { desktop: desk, dir: chk.dir, ok: chk.ok, why: chk.why, loc };
  const C = ST.CFG,
    ui = C.ui || {},
    mp = C.map || {};
  const sw = swRow;
  const input = (id, v, extra = '') =>
    '<input id="' +
    id +
    '" class="s-fd" type="text" value="' +
    esc(v) +
    '" spellcheck="false" autocomplete="off"' +
    extra +
    '>';
  const page = (id, inner) =>
    '<section class="s-pg s-ap" data-p="' + id + '" id="p-' + id + '" hidden>' + inner + '</section>';
  const ph = k =>
    k === 'bmsInstall'
      ? 'C:\\Games\\Falcon BMS 4.38'
      : k === 'missions'
        ? 'default: ' + (app ? join(app, 'missions') : 'the missions folder next to BMS-Cards.exe')
        : k === 'okbDir'
          ? 'automatic: ' + (okbDefDir() || 'Saved Games\\BMS Cards\\OpenKneeboard')
          : 'automatic: ' + (AUTO_HINT[k]() || 'set the BMS install folder');
  const nav = (id, label, icon, extra = '') =>
    '<button type="button" class="s-nv" data-a="go" data-p="' +
    id +
    '" id="nv-' +
    id +
    '" aria-current="false">' +
    ic(icon) +
    '<span class="t">' +
    label +
    '</span><span class="s-nd" aria-hidden="true"></span>' +
    extra +
    '</button>';

  const folders =
    top(
      'folders',
      'Folders',
      'Where BMS Cards reads your game and keeps your files. Leave a field empty to use the automatic folder.'
    ) +
    '<div class="s-gp">' +
    CFG_PATHS.map(
      ([k, lab]) =>
        '<div class="s-fr"><div class="s-lr"><label for="f-' +
        k +
        '">' +
        lab +
        '</label><span class="s-st" id="fs-' +
        k +
        '" role="status"></span></div>' +
        '<div class="s-ir">' +
        input('f-' + k, C.paths[k] || '', ' placeholder="' + esc(ph(k)) + '"') +
        (desk ? '<button type="button" class="btn g" data-a="browse" data-k="' + k + '">Browse</button>' : '') +
        '</div>' +
        (k === 'bmsInstall'
          ? '<p class="hint" style="margin-top:6px">Aircraft, weapons, airbases and radio data are read from here. Nothing works without it.</p>'
          : '') +
        (k === 'missions'
          ? '<p class="hint" style="margin-top:6px">Saved missions go here, one folder for each.</p>'
          : '') +
        (k === 'okbDir'
          ? '<p class="hint" style="margin-top:6px">Save to OpenKneeboard writes the kneeboard pages to the Left and Right folders in this folder. In OpenKneeboard, add a Folder tab on this folder.</p>'
          : '') +
        '</div>'
    ).join('') +
    '</div>';
  const general =
    top('general', 'General', 'How the program starts and how it looks.') +
    '<div class="s-gp">' +
    sw(
      'autoLoad',
      'Open last at start',
      'At start the last DTC and the last campaign / tactical engagement are opened again',
      !!ui.autoLoad
    ) +
    sw(
      'anim',
      'Animations',
      'Short transitions, and dragging the cards on the Kneeboard (on wins over the animations turned off in Windows)',
      animOn()
    ) +
    sw(
      'upd',
      'New version notice',
      'Once a day the program asks GitHub whether a newer version exists and shows a notice. Nothing is downloaded or installed.',
      ui.checkUpdates !== false
    ) +
    sw(
      'oneShot',
      'One map screenshot',
      'A new map screenshot replaces the last one, on the same kneeboard page. Off: each screenshot is a new card.',
      !!ui.oneMapShot
    ) +
    sw(
      'oneCard',
      'One card of each kind',
      'A new card made by the program (classic or Smart) replaces the last card of the same kind, of any flight, on the same kneeboard page. Each target keeps its own cards. Off: each card is a new card.',
      !!ui.oneCard
    ) +
    sw(
      'editTrain',
      'Edit TE and training DTCs',
      'The DTC of a TE or training mission (the .ini next to its .tac or .trn, loaded by BMS for that mission instead of the callsign.ini) is preset by the mission: off, Write DTC never changes it. On: it can be written, after a warning (the original is kept once in backup\\dtc).',
      !!ui.editTraining
    ) +
    '</div>';
  const datacard =
    top('datacard', 'Datacard', 'What the Datacard and Data Cartridge pages show.') +
    '<div class="s-gp">' +
    sw('form', 'Datacard form', 'Show the form with all the fields on the Datacard page', !!ST.FORMON) +
    sw(
      'others',
      'Other factions',
      'See the ATO and the map of the other factions. In a squadron only its commander can. For immersion: in BMS you can start the campaign as the other side. A TE has every faction open, with or without this.',
      !!ST.OBSERVER
    ) +
    // in a squadron, not its commander: the switch does nothing (ato.js); said here
    (ST.SQROLE && ST.SQROLE() == 'member'
      ? '<p class="hint wbad" id="s-obsno" style="margin:-4px 0 8px">You are in a squadron and not its commander: the other factions stay hidden whatever this says.</p>'
      : '') +
    sw('mfd', 'MFD 3 and 4', 'Show them in the Data Cartridge MFD page (BMS does not use them yet)', !!ui.showMfd34) +
    '</div>';
  const kb = C.kneeboard || {},
    bc7 = kbFmt() == 'bc7', // the format chosen on the Kneeboard page: Paper white with BC7, the Cockpit tone with DXT1 and DXT5
    papOn = bc7 && kb.paperOn !== false,
    tonOn = !bc7 && kb.toneOn !== false,
    slider = (id, lab, hint, lo, hi, v) =>
      '<div class="s-rw s-tone"><div class="tx"><label class="tt" for="' +
      id +
      '">' +
      lab +
      '</label><p class="hint">' +
      hint +
      '</p></div><input id="' +
      id +
      '" type="range" min="' +
      lo +
      '" max="' +
      hi +
      '" step="1" value="' +
      v +
      '"><output id="' +
      id +
      'o">' +
      v +
      '</output></div>';
  const kneeboard =
    top(
      'kneeboard',
      'Kneeboard',
      'How the program writes the pages for the cockpit. You select the format of the files on the Kneeboard page.'
    ) +
    '<div class="s-gp">' +
    sw(
      'paperOn',
      'Paper white',
      'For the BC7 format only. The paper is a little darker, so that you can see the pale colours in the sun. The colours stay correct.',
      papOn,
      !bc7
    ) +
    '<div class="s-xp' +
    (papOn ? ' open' : '') +
    '" id="paperbox"><div>' +
    slider(
      'c-pw',
      'White',
      'Less: better in the sun, darker at night. 255: the white does not change.',
      150,
      255,
      kb.paperWhite ?? PAPER
    ) +
    '</div></div>' +
    sw(
      'toneOn',
      'Cockpit tone',
      'For the DXT1 and DXT5 formats only. BMS shows these files too light. The program writes the pages darker and with more contrast.',
      tonOn,
      bc7
    ) +
    // the values of the Cockpit tone: shown only when it is on
    '<div class="s-xp' +
    (tonOn ? ' open' : '') +
    '" id="tonebox"><div>' +
    slider(
      'c-tb',
      'Brightness',
      'As in Photoshop (Brightness/Contrast). Less: the greys and the colours darker.',
      -100,
      100,
      kb.toneBright ?? -50
    ) +
    slider(
      'c-tc',
      'Contrast',
      'As in Photoshop. More: the light greys go to white, the dark ones to black.',
      -50,
      100,
      kb.toneContrast ?? 100
    ) +
    sw(
      'toneDark',
      'Also on dark pages',
      'The dark cards get the tone too (it darkens their light text a little)',
      !!kb.toneDark
    ) +
    '</div></div>' +
    // one preview for the two
    '<div class="s-xp' +
    (papOn || tonOn ? ' open' : '') +
    '" id="inkbox"><div>' +
    '<div class="s-rw"><div class="tx"><div class="tt">Preview</div><p class="hint">The top of the left page of the Kneeboard row chosen: as it is, and as it is written.</p></div><button type="button" class="btn g" data-a="tonedef">Default (' +
    (bc7 ? PAPER : '−50 / 100') +
    ')</button></div>' +
    '<div class="s-tonepv"><canvas id="c-tpv0" width="360" height="250"></canvas><canvas id="c-tpv1" width="360" height="250"></canvas></div>' +
    '</div></div>' +
    '<div class="s-rw"><div class="tx"><div class="tt">Save to OpenKneeboard</div><p class="hint">Shows the Save to OpenKneeboard button on the Kneeboard page. Automatic: the button shows when the program finds OpenKneeboard on this computer (' +
    (OKB.settings ? 'found' : 'not found') +
    '). Always: use this when the program does not find OpenKneeboard. Never: the button does not show.</p></div><span class="seg" id="c-okb">' +
    [
      ['auto', 'Automatic'],
      ['on', 'Always'],
      ['off', 'Never'],
    ]
      .map(
        ([v, l]) =>
          '<button type="button" data-a="okb" data-v="' +
          v +
          '"' +
          ((kb.okb || 'auto') == v ? ' class="on"' : '') +
          '>' +
          l +
          '</button>'
      )
      .join('') +
    '</span></div>' +
    // Cards (user, beta.93): Both as before; Smart only or Classic only: Add all cards makes them with no choice, Add card of each page shows only that look
    '<div class="s-rw"><div class="tx"><div class="tt">Cards</div><p class="hint">The cards that Add all cards and Add card make. Both: you choose. Smart only or Classic only: only that kind.</p></div><span class="seg" id="c-cards">' +
    [
      ['both', 'Both'],
      ['smart', 'Smart only'],
      ['classic', 'Classic only'],
    ]
      .map(
        ([v, l]) =>
          '<button type="button" data-a="okb" data-v="' +
          v +
          '"' +
          ((kb.cards || 'both') == v ? ' class="on"' : '') +
          '>' +
          l +
          '</button>'
      )
      .join('') +
    '</span></div>' +
    '</div>';
  const mission =
    top('mission', 'Mission & squadron', 'What a saved mission keeps, and how your squadron finds its pilots.').replace(
      'class="s-top"',
      'class="s-top" style="margin-bottom:6px"'
    ) +
    '<h3 class="s-gt">Mission</h3><div class="s-gp"><div class="s-rw"><div class="tx"><label class="tt" for="c-rad">Mission radius</label><p class="hint">A saved mission keeps the units within this distance (NM) of the route. 0 = only the units of the package.</p></div>' +
    '<div style="display:flex;align-items:center;gap:8px"><input id="c-rad" class="s-fd" type="text" inputmode="numeric" style="width:76px;text-align:right" value="' +
    (C.mission && C.mission.radiusNm != null ? C.mission.radiusNm : 60) +
    '" autocomplete="off">' +
    '<span class="s-nst"><button type="button" aria-label="Increase" data-a="step" data-d="1">' +
    ic('up') +
    '</button><button type="button" aria-label="Decrease" data-a="step" data-d="-1">' +
    ic('down') +
    '</button></span><span style="color:var(--mu)">NM</span></div></div>' +
    '<div class="s-xp' +
    (radLow(C.mission && C.mission.radiusNm != null ? C.mission.radiusNm : 60) ? ' open' : '') +
    '" id="radbox"><div><p class="s-radw">' +
    ic('warn', 's') +
    'Less than ' +
    RAD_OK +
    ' NM: the mission works. A very low value can remove the targets of the other flights of the package from the mission.</p></div></div></div>' +
    '<h3 class="s-gt">Squadron</h3><div class="s-gp">' +
    sw(
      'rulesEdit',
      'Edit the Smart card rules',
      'Shows the RULES sub-page in Squadron > ROE / SOP: the table of the rules that choose the SOP topics of the Smart ROE / SOP card. Your rules stay on this PC; the commander can change the rules of the squadron. The rules apply also when this is off.',
      !!(C.squadron && C.squadron.rulesEdit)
    ) +
    '<div class="s-fr"><label for="c-trk">Squadron trackers</label><textarea id="c-trk" class="s-fd" rows="3" spellcheck="false" placeholder="empty = the built-in public trackers (wss://tracker.openwebtorrent.com …)">' +
    esc((C.squadron && C.squadron.trackers) || '') +
    '</textarea><p class="hint" style="margin-top:8px">WebTorrent trackers (ws:// or wss://, one per line) used to see which pilots of the squadron are online. You can use your own.</p></div></div>';
  const map =
    top('map', 'Map', 'The satellite layer of the maps.') +
    '<div class="s-gp">' +
    sw(
      'sat',
      'Own satellite layer',
      'Replace the satellite layer of the maps (built-in: Sentinel-2 by EOX) with your own tile provider',
      !!mp.satOn
    ) +
    '<div class="s-xp' +
    (mp.satOn ? ' open' : '') +
    '" id="satbox"><div>' +
    '<div class="s-fr"><label for="c-url">Tile address</label>' +
    input('c-url', mp.satUrl || '', ' placeholder="https://provider/{z}/{y}/{x}?token={key}"') +
    '</div>' +
    '<div class="s-fr"><label for="c-key">Key</label>' +
    input('c-key', mp.satKey || '', ' placeholder="replaces {key} in the address (optional)"') +
    '</div>' +
    '<div class="s-fr"><label for="c-attr">Credit</label>' +
    input('c-attr', mp.satAttr || '', ' placeholder="credit shown on the map, as the provider asks"') +
    '</div>' +
    '<div class="s-fr"><label for="c-zoom">Deepest zoom</label>' +
    input('c-zoom', String(mp.satMaxZoom || 18), ' inputmode="numeric" style="width:76px"') +
    '<p class="hint" style="margin-top:10px">Address with {z}, {x} and {y} (XYZ tiles); the provider must allow CORS. Use only a service whose terms let you do so, with your own account or key.</p></div>' +
    '</div></div></div>';

  dlg.innerHTML =
    '<div class="s-hd"><h1>Settings</h1><span class="s-ch mu">v' +
    esc(APP_VERSION) +
    '</span><span style="flex:1"></span><button type="button" class="s-ib" id="cfgx" data-a="close" aria-label="Close">' +
    ic('close') +
    '</button></div>' +
    '<div class="s-bd"><nav class="s-sb" aria-label="Settings sections">' +
    '<div class="s-eg"><div class="s-gl"><span>Essentials</span><i>needed to work</i></div>' +
    nav('folders', 'Folders', 'folder', '<span id="nvf"></span>') +
    nav('diag', 'Diagnostics', 'pulse', '<span class="s-nb" id="nvdiag" hidden></span>') +
    '</div><div class="s-gl s-gap"><span>Preferences</span><i>optional</i></div>' +
    nav('general', 'General', 'sliders') +
    nav('datacard', 'Datacard', 'card') +
    nav('kneeboard', 'Kneeboard', 'card') +
    nav('mission', 'Mission &amp; squadron', 'people') +
    nav('map', 'Map', 'map') +
    '<div class="s-gl s-gap"><span>Data</span><i>move or back up</i></div>' +
    nav('data', 'Import &amp; backup', 'swap') +
    '<div class="s-gl s-gap"><span>Help</span><i>how it works</i></div>' +
    nav('help', 'User Guide', 'info') +
    '</nav><div class="s-ct">' +
    page('folders', folders) +
    page('diag', '') +
    page('general', general) +
    page('datacard', datacard) +
    page('kneeboard', kneeboard) +
    page('mission', mission) +
    page('map', map) +
    page('data', '') +
    page(
      'help',
      '<div class="s-top s-hlpt"><div><h2 id="h-help">User Guide</h2><p class="hint">The idea of the program, the way to a finished datacard and the technical data. The details are in the tooltips and the ⓘ notes of each page.</p></div><button type="button" class="btn g" data-a="guidepdf" title="Save the guide as a PDF file">Save as PDF…</button></div><div class="s-guide" id="s-guide"></div>'
    ) +
    '</div></div>' +
    '<div class="s-ft"><span class="s-note" id="cfgnote" role="status"></span><span style="flex:1"></span><button type="button" class="btn g" id="cfgcancel" data-a="close">Close</button><button type="button" class="btn" id="cfgsave" data-a="save" disabled>Save</button></div>';

  // ---------------- state of the window
  const q = id => dlg.querySelector('#' + id);
  let init = readForm(dlg),
    flash = 0,
    loading = false,
    reportOpen = false,
    busy = false;

  // the entry of the list that has something to say: unsaved changes (a dot), a folder that is not found, warnings of the game data
  function refresh() {
    const v = readForm(dlg);
    let any = false;
    Object.keys(OF).forEach(p => {
      const d = JSON.stringify(OF[p](v)) !== JSON.stringify(OF[p](init));
      q('nv-' + p)
        .querySelector('.s-nd')
        .classList.toggle('on', d);
      any = any || d;
    });
    const rs = restartInfo(),
      note = q('cfgnote');
    note.className = 's-note';
    if (loading) note.textContent = 'Reading the game data…';
    else if (any) note.innerHTML = '<span class="s-nd on" aria-hidden="true"></span>Unsaved changes';
    else if (flash) {
      note.classList.add('ok');
      note.innerHTML = ic('check', 's') + 'Saved';
    } else if (rs) {
      note.classList.add('wn');
      note.textContent = 'Restart BMS Cards to use the imported data.';
    } else note.textContent = '';
    q('radbox').classList.toggle('open', radLow(v.radius));
    q('cfgsave').disabled = !any || loading || busy || !!(rs && rs.cfg);
    q('cfgsave').title = rs && rs.cfg ? 'The settings were imported: restart BMS Cards first.' : '';
    q('cfgcancel').textContent = any ? 'Cancel' : 'Close';
    q('cfgcancel').disabled = q('cfgx').disabled = busy;
  }
  const show = id => {
    LAST = id;
    SECTIONS.forEach(p => {
      const on = p === id;
      dlg.querySelector('#p-' + p).hidden = !on;
      q('nv-' + p).classList.toggle('on', on);
      q('nv-' + p).setAttribute('aria-current', on ? 'page' : 'false');
    });
    if (id === 'help') helpFill(q('s-guide'));
    if (id === 'kneeboard') tonePreview();
  };
  // the preview of the Paper white or of the Cockpit tone: the top of the left page of the Kneeboard row chosen, as it is and as it is written
  let toneSrc = null;
  function tonePreview() {
    if (!toneSrc) toneSrc = kbToneSample(360, 250);
    const v = readForm(dlg),
      ink = bc7
        ? { paper: v.sw.paperOn ? v.paper : 0 }
        : { tone: { on: v.sw.toneOn, bright: v.tone.bright, contrast: v.tone.contrast, dark: v.sw.toneDark } };
    q('c-pwo').textContent = String(v.paper);
    q('c-tbo').textContent = String(v.tone.bright);
    q('c-tco').textContent = String(v.tone.contrast);
    [0, 1].forEach(i => {
      const c = /** @type {HTMLCanvasElement} */ (q('c-tpv' + i)),
        x = c.getContext('2d');
      x.drawImage(toneSrc, 0, 0);
      if (i) {
        // the sample is one page: its tone as for a half of a kneeboard file
        const im = x.getImageData(0, 0, c.width, c.height),
          w = c.width,
          h = c.height,
          d2 = new Uint8ClampedArray(w * 2 * h * 4);
        for (let y = 0; y < h; y++) d2.set(im.data.subarray(y * w * 4, (y + 1) * w * 4), y * w * 8);
        inkRGBA(d2, w * 2, h, ink);
        for (let y = 0; y < h; y++) im.data.set(d2.subarray(y * w * 8, y * w * 8 + w * 4), y * w * 4);
        x.putImageData(im, 0, 0);
      }
    });
  }

  // folders: what each one is (found, automatic, not found ...), said next to its name
  const seq = {};
  async function folderState(k, v) {
    if (!desk) return { c: 'nf', t: 'Used by the desktop app' };
    if (k === 'bmsInstall') {
      if (!v) return { c: 'wn', t: 'Not set' };
      if (!(await fileExists(v))) return { c: 'wn', t: 'Not found on this computer' };
      const b = GAMEDATA && GAMEDATA.info && GAMEDATA.info.bms,
        ver = b && b.version && v === C.paths.bmsInstall ? ' · Falcon BMS ' + b.version : '';
      return { c: 'ok', t: 'Found' + ver };
    }
    if (k === 'okbDir') {
      const d = v || okbDefDir();
      if (!d) return { c: 'nf', t: 'Set this folder to use Save to OpenKneeboard' };
      return (await fileExists(d))
        ? { c: 'ok', t: v ? 'Found' : 'Automatic · found' }
        : { c: 'nf', t: 'The program makes this folder at the first Save to OpenKneeboard' };
    }
    if (k === 'missions') {
      const d = v || join(app, 'missions');
      return (await fileExists(d))
        ? { c: 'ok', t: v ? 'Found' : 'Automatic · found' }
        : { c: 'nf', t: 'Created when you save your first mission' };
    }
    if (v) return (await fileExists(v)) ? { c: 'ok', t: 'Found' } : { c: 'wn', t: 'Not found on this computer' };
    const a = AUTO_HINT[k]();
    if (!a) return { c: 'nf', t: 'Set the BMS install folder first' };
    return (await fileExists(a)) ? { c: 'ok', t: 'Automatic · found' } : { c: 'wn', t: 'Automatic · not found' };
  }
  async function folderStatus(k) {
    const n = (seq[k] = (seq[k] || 0) + 1),
      s = await folderState(k, q('f-' + k).value.trim());
    if (n !== seq[k] || !dlg.open) return;
    const el = q('fs-' + k);
    el.className = 's-st ' + s.c;
    el.innerHTML = (s.c === 'ok' ? ic('check', 's') : s.c === 'wn' ? ic('warn', 's') : ic('info', 's')) + esc(s.t);
    el.dataset.c = s.c;
    const bad = CFG_PATHS.filter(([x]) => q('fs-' + x).dataset.c === 'wn').length,
      allSet = CFG_PATHS.every(([x]) => q('fs-' + x).dataset.c);
    q('nvf').innerHTML =
      !desk || !allSet
        ? ''
        : bad
          ? '<span class="s-nb" aria-label="' + bad + ' to check">' + bad + '</span>'
          : '<span class="s-okm">' + ic('check', 's') + '</span>';
  }
  const allFolders = () => CFG_PATHS.forEach(([k]) => folderStatus(k));
  function fillDiag() {
    q('p-diag').innerHTML = diagInner(prog, reportOpen);
    const n = warnCount(),
      b = q('nvdiag');
    b.hidden = !n;
    b.textContent = n;
    b.setAttribute('aria-label', n + (n === 1 ? ' warning' : ' warnings'));
  }

  dataPage(q('p-data'), {
    busy: on => {
      busy = on;
      refresh();
    },
    imported: () => refresh(),
  });
  fillDiag();
  allFolders();
  show(LAST);
  refresh();

  // ---------------- Save
  async function save() {
    if (q('cfgsave').disabled) return;
    const v = readForm(dlg);
    const n = JSON.parse(JSON.stringify(ST.CFG));
    CFG_PATHS.forEach(([k]) => (n.paths[k] = v.paths[k]));
    n.ui = {
      ...(n.ui || {}),
      animations: v.sw.anim,
      // on with Windows without animations: the program has them anyway; off: off, whatever Windows says
      osMotion: v.sw.anim && osNoMotion() ? 'on' : (n.ui || {}).osMotion || '',
      showMfd34: v.sw.mfd,
      autoLoad: v.sw.autoLoad,
      oneMapShot: v.sw.oneShot,
      oneCard: v.sw.oneCard,
      checkUpdates: v.sw.upd,
      editTraining: v.sw.editTrain,
    };
    n.squadron = { ...(n.squadron || {}), trackers: v.trackers, rulesEdit: v.sw.rulesEdit };
    n.kneeboard = {
      ...(n.kneeboard || {}),
      // the switch that the format locks shows off: its own value is kept
      ...(bc7 ? { paperOn: v.sw.paperOn } : { toneOn: v.sw.toneOn }),
      paperWhite: v.paper,
      toneBright: v.tone.bright,
      toneContrast: v.tone.contrast,
      toneDark: v.sw.toneDark,
      okb: v.okb,
      cards: v.cards,
    };
    n.mission = {
      ...(n.mission || {}),
      radiusNm: v.radius === '' ? ((ST.CFG.mission && ST.CFG.mission.radiusNm) ?? 60) : v.radius,
    };
    n.map = {
      ...(n.map || {}),
      satOn: v.sw.sat,
      satUrl: v.sat.url,
      satKey: v.sat.key,
      satAttr: v.sat.attr,
      satMaxZoom: v.sat.zoom,
    };
    // a folder typed with a mistake would leave the program without its data or write nowhere: said before saving
    if (isDesktop()) {
      const missing = [];
      for (const [k, lab] of CFG_PATHS) {
        const p = n.paths[k];
        // the missions folder is made when the first mission is saved
        if (k != 'missions' && k != 'okbDir' && p && p !== ST.CFG.paths[k] && !(await fileExists(p)))
          missing.push(lab + ': ' + p);
      }
      if (
        missing.length &&
        !(await confirm(
          'These folders do not exist on this computer:\n\n' +
            missing.join('\n') +
            '\n\nSave the settings anyway? (Cancel = go back and correct them)'
        ))
      )
        return;
    }
    try {
      await saveConfig(n);
      const changed = n.paths.bmsInstall !== ST.CFG.paths.bmsInstall;
      const trk = n.squadron.trackers !== ((ST.CFG.squadron && ST.CFG.squadron.trackers) || '');
      ST.CFG = n;
      verCheck();
      if (v.sw.form !== !!ST.FORMON) {
        closeEd(true);
        ST.FORMON = v.sw.form;
        try {
          localStorage.setItem('bmsform', ST.FORMON ? '1' : '0');
        } catch (e) {}
        applyFormToggle();
      }
      if (v.sw.others !== !!ST.OBSERVER) {
        ST.OBSERVER = v.sw.others;
        try {
          localStorage.setItem('bmsobs', ST.OBSERVER ? '1' : '0');
        } catch (e) {}
      }
      applyAnim();
      okbSync();
      roeRefreshPage();
      if (trk) sqPage.restart();
      try {
        mapV.rebase();
      } catch (e) {}
      view();
      if (!$('kn').classList.contains('hide')) kbRender();
      init = readForm(dlg);
      clearTimeout(flash);
      flash = setTimeout(() => {
        flash = 0;
        if (dlg.open) refresh();
      }, 2500);
      refresh();
      if (changed) {
        loading = true;
        refresh();
        try {
          await loadGameData();
        } finally {
          loading = false;
        }
      }
      fillCampaigns();
      // saved: the window closes (its steps are easy to undo, and the import of settings asks on its own)
      if (dlg.open) dlg.close();
    } catch (e) {
      loading = false;
      if (dlg.open) refresh();
      alert('Could not save settings: ' + ((e && e.message) || e), 'bad');
    }
  }

  // ---------------- the buttons and boxes
  dlg.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled || !dlg.contains(b)) return;
    const a = b.dataset.a;
    if (a === 'go') show(b.dataset.p);
    else if (a === 'close') dlg.close();
    else if (a === 'save') save();
    else if (a === 'guidepdf') helpPdf();
    else if (a === 'okb') {
      b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      refresh();
    } else if (a === 'tonedef') {
      if (bc7) /** @type {HTMLInputElement} */ (q('c-pw')).value = String(PAPER);
      else {
        /** @type {HTMLInputElement} */ (q('c-tb')).value = '-50';
        /** @type {HTMLInputElement} */ (q('c-tc')).value = '100';
      }
      tonePreview();
      refresh();
    } else if (a === 'sw') {
      const on = !b.classList.contains('on');
      setSwitch(b, on);
      if (b.dataset.k === 'sat') setOpen(q('satbox'), on);
      if (b.dataset.k === 'toneOn') setOpen(q('tonebox'), on);
      if (b.dataset.k === 'paperOn') setOpen(q('paperbox'), on);
      if (b.dataset.k === 'toneOn' || b.dataset.k === 'paperOn') setOpen(q('inkbox'), on);
      if (['toneOn', 'toneDark', 'paperOn'].includes(b.dataset.k)) tonePreview();
      refresh();
    } else if (a === 'report') {
      reportOpen = !reportOpen;
      setOpen(q('cfgreport'), reportOpen);
      setOpen(b.querySelector('.s-cv'), reportOpen);
      b.setAttribute('aria-expanded', String(reportOpen));
    } else if (a === 'step') {
      const r = q('c-rad');
      r.value = clamp((+r.value || 0) + 5 * +b.dataset.d, 0, 300);
      refresh();
    } else if (a === 'browse') {
      const i = q('f-' + b.dataset.k),
        lab = CFG_PATHS.find(([k]) => k === b.dataset.k)[1],
        d = await pickFolder({ startDir: i.value, title: lab });
      if (d) {
        i.value = d;
        folderStatus(b.dataset.k);
        refresh();
      }
    }
  };
  const later = {};
  dlg.oninput = e => {
    const t = e.target;
    if (t.id === 'c-rad') t.value = t.value.replace(/\D/g, '').slice(0, 3);
    else if (t.id === 'c-zoom') t.value = t.value.replace(/\D/g, '').slice(0, 2);
    if (t.id === 'c-rad' && +t.value > 300) t.value = '300';
    if (['c-tb', 'c-tc', 'c-pw'].includes(t.id)) tonePreview();
    const k = t.id.startsWith('f-') && t.id.slice(2);
    if (k) {
      clearTimeout(later[k]);
      later[k] = setTimeout(() => dlg.open && folderStatus(k), 350);
    }
    refresh();
  };
  dlg.onchange = e => {
    // a number box left empty goes back to what it was
    if (e.target.id === 'c-rad' && e.target.value === '')
      e.target.value = String(init.radius === '' ? 60 : init.radius);
    if (e.target.id === 'c-zoom' && e.target.value === '') e.target.value = String(init.sat.zoom);
    refresh();
  };
  dlg.oncancel = e => {
    if (busy || dataBusy()) e.preventDefault(); // Escape while something is being copied
  };
  dlg.onclose = () => {
    clearTimeout(flash);
    Object.values(later).forEach(clearTimeout);
    dlg.onclick = dlg.oninput = dlg.onchange = dlg.oncancel = dlg.onclose = null;
  };
  dlg.showModal();
  const cur = q('nv-' + LAST);
  if (cur) cur.focus();
}

// our own number steppers (the browser's spin buttons are hidden by the CSS): a pair of small buttons after every number box, also for boxes drawn later
export function stepper(i) {
  if (i.dataset.nst || i.closest('#ed')) return;
  i.dataset.nst = 1;
  const b = document.createElement('span');
  b.className = 'nst';
  b.innerHTML =
    '<button type="button" tabindex="-1" title="Increase">▲</button><button type="button" tabindex="-1" title="Decrease">▼</button>';
  {
    const n = i.nextSibling,
      u = n && n.nodeType == 3 && n.textContent.trim();
    if (u) b.style.marginLeft = '3px';
    (u ? n : i).after(b);
  }
  b.onclick = e => {
    const t = e.target.closest('button');
    if (!t || i.disabled) return; // a locked box stays as it is
    try {
      t === b.firstChild ? i.stepUp() : i.stepDown();
    } catch (x) {}
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new Event('change', { bubbles: true }));
  };
}

// The program keeps its files next to the exe (portable). A folder it cannot write to (Program Files, a protected, read-only or synced folder) would lose the settings,
// the squadron, the missions, the cards and the backups without a word: said once at start, or the first time a file of the program cannot be written.
let FOLDERWARN = false,
  APPCHK = null;
const MOVE_HINT =
  'Move the whole BMS Cards folder to a folder of yours (Documents, or C:\\Games for example) and start it from there.';
export async function checkAppFolder() {
  const r = await canWriteAppDir();
  APPCHK = r;
  if (r.ok || FOLDERWARN) return r.ok;
  FOLDERWARN = true;
  alert(
    'BMS Cards cannot write in its own folder:\n' +
      r.dir +
      '\n\nThe settings, the squadron, the missions, the kneeboard cards and the backups of the DTC and kneeboard files are kept there: nothing would be saved. ' +
      MOVE_HINT +
      (r.why ? '\n\n(' + r.why + ')' : ''),
    'bad'
  );
  return false;
}
onSaveFail((name, e) => {
  if (FOLDERWARN) return;
  FOLDERWARN = true;
  alert(
    'Could not save ' +
      name +
      ' in the folder of the program (' +
      String((e && e.message) || e || 'error') +
      ').\n\nIf the folder cannot be written (Program Files, a protected, read-only or synced folder, a full disk), your changes are not kept. ' +
      MOVE_HINT,
    'bad'
  );
});

// config.json is there but could not be used (unreadable, or not valid JSON): the program runs with the default settings. The pilot chooses: the file is left
// as it is (nothing is written to it in this session, it can be repaired by hand and the program started again), or the default settings take its place from now on
// (a file that was read but is not valid JSON is kept as config.json.bad)
async function configBlocked(r) {
  const over = await confirm(
    'Settings: ' +
      r.warnings.join('\n') +
      '.\n\nOK = use the default settings and write them into config.json from now on' +
      (r.badText != null ? ' (the old file is kept as config.json.bad)' : '') +
      '.\nCancel = leave config.json as it is: the changes made to the settings in this session are not saved (repair the file, then start the program again).'
  );
  if (!over) {
    freezeFiles(['config.json']);
    return;
  }
  if (r.badText != null)
    try {
      await writeBytes(join(await appDir(), 'config.json.bad'), new TextEncoder().encode(r.badText));
    } catch (e) {
      /* the copy could not be made: the file is replaced all the same, as chosen */
    }
  try {
    await saveConfig(ST.CFG);
  } catch (e) {
    alert('config.json could not be written: ' + ((e && e.message) || e), 'bad');
  }
}
// Windows has its animations turned off: asked once whether the program has them (they also allow dragging the Kneeboard cards); the answer is kept
async function askMotion() {
  const u = ST.CFG.ui || (ST.CFG.ui = {});
  if (!osNoMotion() || u.osMotion || u.animations === false) return;
  if (navigator.webdriver && !(/** @type {any} */ (window).__askMotion)) return; // the tests run without animations, unasked (tools/motion-test.py asks)
  const yes = await confirm(
    'Do you want the animations?\n\nWindows has them turned off. In BMS Cards they also allow dragging the cards on the Kneeboard. You can change it later in Settings > General > Animations.',
    { ok: 'Yes', no: 'No' }
  );
  u.osMotion = yes ? 'on' : 'off';
  applyAnim();
  try {
    await saveConfig(ST.CFG);
  } catch (e) {
    /* asked again next time */
  }
  if (yes && document.querySelector('#kn:not(.hide)')) kbRender();
}
// run 18: statements that run when the program starts (in the order of the original file)
export async function init18() {
  $('cfgbtn').onclick = openSettings;
  // the User Guide of the main bar: Settings open on it
  $('guidebtn').onclick = () => {
    LAST = 'help';
    openSettings();
  };
  const boot = loadConfig()
    .then(async r => {
      ST.CFG = r.config;
      applyAnim();
      await askMotion();
      if (r.blocked) await configBlocked(r);
      else if (r.warnings.length) alert('Settings: ' + r.warnings.join('\n'), 'bad');
      kbMemLoad();
      await loadGameData();
      await fillCampaigns();
    })
    .catch(() => {});
  await Promise.race([boot, new Promise(r => setTimeout(r, 30000))]); // the start-up bar waits for the game data and the campaign list (30 s at most)
  checkAppFolder().catch(() => {});
  document.querySelectorAll('input[type=number]').forEach(stepper);
  autoLoadLast().catch(() => {});
  initAppear();
  new MutationObserver(ms =>
    ms.forEach(r =>
      r.addedNodes.forEach(n => {
        if (n.nodeType != 1) return;
        if (n.matches('input[type=number]')) stepper(n);
        n.querySelectorAll('input[type=number]').forEach(stepper);
      })
    )
  ).observe(document.body, { childList: true, subtree: true });
}
