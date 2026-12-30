import { makeDatacardTemplate } from '../core/dctemplate.js';
import { vhfPreset } from '../core/radioplan.js';
import { CLASSES as BVR_CLASSES } from '../core/bvrtimeline.js';
import { savePrefs } from '../platform/desktop.js';
import { readTarget } from '../core/targets.js';
import { CAM } from '../core/cam-core.js';
import { FT_KM, WT_N, dtcPoints } from '../core/mapdtc.js';
import { nearObj } from '../core/flight.js';
import { ST } from './state.js';
import { perfFill, perfLater, PERFP } from './perf.js';
import { jokerFor } from '../core/fuelplan.js';
import { $, esc, appToast } from './base.js';
import { G, S, lines } from './dtcfile.js';
import { markMan } from './selection.js';
import { MFD, draw } from './cardview.js';
import { dtcBtns } from './dtcapply.js';
import { mapV, sqPage, pfPage } from './pages.js';
import { wxAt, tafFor, tafSite } from './campaign.js';
import { mdcAuto } from './mdcfill.js';
import { fpStart, fpSpan } from '../core/fpcols.js';
import { seatIdx, seatCodes, seatToDtc } from './seat.js';
import { flightDtcPush } from './flightdtc.js';
import { l16Typed } from './l16link.js';
import { cellCodeOk, codeOk, codeText, isCodeCell } from '../core/laser.js';

/* ---------- DATACARD ---------- */
export const F = {};
export const FD = [];
// the keys of the cells that only the MDC format has (see cardview.js): not drawn on the datacard, but cleared, kept and saved with the other fields
export const XD = [];
// hidden keys of the card (not in a format): the Special channel of Link 16 and what the radio presets of the DTC need besides the cells of the card (core/radioplan.js)
['dl0_sc', 'matis_c', 'rd_u15', 'su0_v', 'su1_v', 'su2_v', 'su3_v', 'roesel'].forEach(k => XD.push(k)); // roesel: the choices of the ROE / SOP menu (JSON)
// the field (with its input) of a key in the format that is on the screen
export const dEl = k => (ST.MDCON ? MFD : FD).find(z => z.k == k);
export const ML = ['roe', 'sop', 'free', 'eph'];
export const add = (k, lab, x, y, w, grp) => FD.push({ k, lab, x, y, w, grp });
// Datacard <-> DTC. The DTC always fills the datacard (applyDTC). The other way round only for the groups switched on in the Data Cartridge page ("from Datacard").
export const FZ2 = { 0: 'NSTL', 1: 'NOSE', 2: 'TAIL' };
export const SB2 = { 7: 'CCIP', 8: 'CCRP' };
export const rv = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, String(k)]));
export const nz = v => {
  const n = parseFloat(String(v).replace(',', '.'));
  return isNaN(n) ? null : n;
};
export const lk = (o, n) => (/\./.test(String(o)) ? (+n).toFixed(6) : String(Math.round(+n)));
export const CYC = {};
export let TOPOWER = 'ab';
// the take-off power (TO Spec of the Datacard and the power of Performance, the same choice; 1.4.0-beta.83: it also sets the take-off of the fuel plan)
export function setToPower(m) {
  TOPOWER = m == 'mil' ? 'mil' : 'ab';
  try {
    localStorage.setItem('bmstopower', TOPOWER);
  } catch (e) {}
  ST.MANK.delete('tospec');
  perfFill(+$('fsel').value || 0);
  try {
    if (pfPage) pfPage.render();
  } catch (e) {}
}
// the fuel column of the flight plan (1.4.0-beta.83): 'min' = Min.Fuel (what each steerpoint needs), 'board' = the fuel on board expected there.
// A click on the head of the column or the button of Performance > Fuel plan; kept between sessions.
export let FUELCOL = 'min';
export function setFuelCol(m) {
  FUELCOL = m == 'board' ? 'board' : 'min';
  try {
    localStorage.setItem('bmsfuelcol', FUELCOL);
  } catch (e) {}
  perfFill(+$('fsel').value || 0);
  draw();
  try {
    if (pfPage) pfPage.render();
  } catch (e) {}
}
export const cycle = k => {
  if (k == 'tospec') return setToPower(TOPOWER == 'mil' ? 'ab' : 'mil');
  if (k == 'fpcol') return setFuelCol(FUELCOL == 'board' ? 'min' : 'board');
  const o = CYC[k],
    i = o.indexOf(String(F[k] || '').toUpperCase());
  setField(k, o[(i + 1) % o.length]);
};
export const MIR = {};
// the groups kept equal to the datacard ("from Datacard" on the Data Cartridge page): on at the first start, then the choice of the pilot (dtcprefs.json)
// lsr = the TGP code of the Laser page, equal to the CONF-LSR code of the chosen seat (app/seat.js); iff, l16 = the IFF codes and the Link 16 flags of the chosen seat (app/seatdtc.js);
// l16 also keeps the channels of the flight (Mission, Fighter, Special) and radio = the presets 5, 6, 13 and 15... of the Radio page (app/flightdtc.js)
export const DCS0 = { ews: true, icp: true, wpn: true, lsr: true, iff: true, l16: true, radio: true };
ST.DCS = { ...DCS0 };
// when(): optional, the cell is mirrored only while it answers true (the CONF-LSR cell of one seat feeds the DTC only while that seat is the chosen one)
export const mir = (k, grp, sec, key, to, from, when) => {
  MIR[k] = { grp, sec, key, to, from, when };
};
export const mInt = (k, grp, sec, key, pad) =>
  mir(
    k,
    grp,
    sec,
    key,
    v => (pad ? String(Math.round(+v)).padStart(pad, '0') : String(Math.round(+v))),
    (o, v) => {
      const n = nz(v);
      return n === null ? null : lk(o, n);
    }
  );
export const MIRK = {};
export function pushOne(k) {
  const m = MIR[k];
  if (!m || !lines.length || (m.when && !m.when())) return false;
  const old = G(m.sec, m.key, ''),
    nv = m.from(old, F[k] || '');
  if (nv === null || String(nv) === String(old)) return false;
  S(m.sec, m.key, nv);
  dtcChanged(m.sec, m.key, true);
  return true;
}
export function dcSync(g, on) {
  ST.DCS[g] = !!on;
  try {
    savePrefs('dtcprefs.json', { sync: ST.DCS });
  } catch (e) {}
  if (on && lines.length) {
    Object.keys(MIR)
      .filter(k => MIR[k].grp == g && F[k] !== undefined && F[k] !== '')
      .forEach(pushOne);
    if (g == 'iff' || g == 'l16') seatToDtc({ [g]: true });
    if (g == 'l16' || g == 'radio') flightDtcPush({ [g]: true });
  }
}
// a DTC value was changed on the Data Cartridge page: the datacard shows it at once (and it is no longer a manual change)
// a value worked out by a page (AAR fuel): put on the datacard unless typed by hand there
export function autoField(k, v) {
  if (ST.MANK && ST.MANK.has(k)) return;
  v = v == null ? '' : String(v);
  if ((F[k] || '') === v) return;
  F[k] = v;
  if (ST.AUTO) ST.AUTO[k] = v;
  const d = dEl(k);
  if (d && d.el) d.el.value = v;
  markMan();
  draw();
}
export function mirrorToCard(sec, key, quiet) {
  (MIRK[sec + '|' + key] || []).forEach(k => {
    const m = MIR[k];
    if (m.when && !m.when()) return;
    const v = m.to(G(sec, key, ''));
    F[k] = v;
    if (ST.AUTO) ST.AUTO[k] = v;
    ST.MANK.delete(k);
    const d = dEl(k);
    if (d && d.el) d.el.value = v;
    if (k == 'bingo') {
      F.joker = String(jokerFor(Math.round(+v), PERFP.joker));
      if (ST.AUTO) ST.AUTO.joker = F.joker;
      ST.MANK.delete('joker');
      const j = dEl('joker');
      if (j && j.el) j.el.value = F.joker;
    }
  });
  if (sec == 'Laser') seatCodes(); // the B. CODE cells follow the laser code of the seat
  if (!quiet) {
    markMan();
    draw();
  }
}
// the whole DTC was changed at once (undo, mission applied): every mirrored value is shown on the datacard again
export function mirrorAll() {
  Object.keys(MIRK).forEach(sk => {
    const [sec, key] = sk.split('|');
    if (lines.some(l => l.s == sec && l.k === key)) mirrorToCard(sec, key, true);
  });
  markMan();
  draw();
}
// Primary / secondary of the datacard: the rules of the flight (fillCard), STPT 99 / 98 of the DTC when they are used, or a point chosen by hand (click on the box: ptMenu)
// Click on Primary / Secondary: the points the pilot can show there (w = 1 primary, 2 secondary, 3 the free third row of the target table of the MDC format). A point chosen by hand brings its name, the TOT of this flight's action steerpoint
// (the rule of the flight: time on station for CAS, the patrol time of a CAP...) and its coordinates; "Auto" gives the rules back.
export function ptChoices(w) {
  const pk = w == 1 ? 'pri' : 'sec',
    A = ST.AUTO || {},
    out = w == 3 ? [] : [{ grp: '', label: 'Auto' + (A[pk] ? ' · ' + A[pk] : ''), auto: true }]; // w = 3: the free third row of the MDC table, no rule behind it
  if (w >= 2) out.push({ grp: '', label: 'None (empty)', v: { name: '', tot: '', ll: '' } });
  const fl = ST.C && ST.CL[+$('fsel').value || 0] && ST.CL[+$('fsel').value || 0].f;
  let tot = '';
  try {
    const sv = fl && CAM.svc(ST.C, fl);
    tot = sv ? sv.tm : '';
  } catch (e) {}
  const near = (x, y) => {
      try {
        const o = nearObj(ST.C, x, y, 3);
        return o ? String(o[1]) : '';
      } catch (e) {
        return '';
      }
    },
    P = dtcPoints(lines);
  if (P) {
    [
      ['prec', 'Precision targets (TGT)', 'STPT '],
      ['ppt', 'Pre-planned threats (PPT)', 'PPT '],
    ].forEach(([g, grp, pre]) =>
      P[g]
        .filter(p => !p.empty)
        .forEach(p => {
          const nm = p.name || near(p.x, p.y) || 'STPT ' + p.stpt;
          out.push({
            grp,
            label: 'STPT ' + p.stpt + ' · ' + nm,
            v: {
              name: nm,
              tot,
              ll: CAM.geoLL(ST.C, p.x, p.y),
              st: String(p.stpt),
              alt: p.altFt != null ? String(Math.round(p.altFt)) : '',
            },
          });
        })
    );
  }
  for (let n = 0; n < WT_N; n++) {
    if (!lines.some(l => l.s == 'STPT' && l.k === 'wpntarget_' + n)) continue;
    const t = readTarget(G('STPT', 'wpntarget_' + n, ''));
    if (!t || !(t.n || t.e)) continue;
    const nm = t.name && !/^not set$/i.test(t.name) ? t.name : 'WPN TGT ' + (n + 1);
    out.push({
      grp: 'Weapon targets (SPICE)',
      label: 'WPN TGT ' + (n + 1) + ' · ' + nm,
      v: { name: nm, tot, ll: CAM.geoLL(ST.C, t.e / FT_KM, t.n / FT_KM), st: 'W' + (n + 1), alt: String(t.elv) },
    });
  }
  return out;
}
export function ptPick(w, c) {
  const K = w == 1 ? ['pri', 'd1', 'll1'] : ['sec', 'd2', 'll2'],
    A = ST.AUTO || {},
    R = 't' + (w - 1); // the row of the target table of the MDC format: 1 primary, 2 secondary, 3 free
  if (c.auto) {
    ['_0', '_1', '_2', '_3', '_4'].forEach(s => ST.MANK.delete(R + s));
    K.forEach(k => {
      ST.MANK.delete(k);
      F[k] = A[k] || '';
      const d = (ST.MDCON ? MFD : FD).find(z => z.k == k);
      if (d && d.el) d.el.value = F[k];
    });
    mdcAuto();
    markMan();
    draw();
    return;
  }
  if (w < 3) {
    // the WEZ exposure time belongs to the flight, not to the point: it stays after the TOT of the point picked
    const wz = c.v.name ? (/WEZ \d\d:\d\d-.*$/.exec(A[K[1]] || '') || [''])[0] : '';
    setField(K[0], c.v.name);
    setField(K[1], [c.v.tot, wz].filter(Boolean).join(' · '));
    setField(K[2], c.v.ll);
  }
  // the target row of the MDC format (ST / lat / long / elev / description) follows the choice
  const m = /^([NS].*?')\s+([EW].*)$/.exec(c.v.ll || '');
  [c.v.name ? c.v.st || '' : '', m ? m[1] : '', m ? m[2] : '', m ? c.v.alt || '' : '', c.v.name].forEach((v, j) =>
    setField(R + '_' + j, v)
  );
}
export function dtcChanged(sec, key, fromCard) {
  dtcBtns();
  try {
    if (mapV.isReady()) {
      mapV.refreshDtcButtons();
      if (sec == 'STPT') mapV.refreshDtc();
      if (sec == 'NAV OFFSETS') mapV.offsFromDtc(key);
    }
  } catch (e) {}
  if (!fromCard) {
    mirrorToCard(sec, key);
    l16Typed(sec, key); // an STN typed on the Link 16 page stays in its slot
  }
}
// who uses each frequency: the flights of the package, the support flights and the airbases of the datacard being shown
export function freqOwners() {
  const m = new Map(),
    add = (f, l) => {
      if (f && /^\d/.test(f) && l && !m.has(f)) m.set(f, l);
    };
  for (let i = 0; i < 5; i++) {
    const cs = F[`pk${i}_0`];
    add(F[`pk${i}_2`], cs && cs + ' · UHF');
    add(F[`pk${i}_3`], cs && cs + ' · VHF');
  }
  for (let i = 0; i < 5; i++) add(F[`su${i}_2`], F[`su${i}_0`]);
  for (let i = 0; i < 3; i++) {
    const n = F[`ab${i}_0`];
    add(F[`ab${i}_2`], n && n + ' GND');
    add(F[`ab${i}_3`], n && n + ' APP');
  }
  return m;
}
export function bvRow(i, cls) {
  const r = cls && ST.msPage && ST.msPage.calc ? ST.msPage.calc(cls) : null;
  [r && r.mtr, r && r.fr, r && r.mar, r && r.dr, r && r.dor].forEach((x, j) => {
    const kk = `bv${i}_${j + 1}`;
    F[kk] = x == null ? '' : String(Math.round(x));
    if (ST.AUTO) ST.MANK.add(kk);
    const e = dEl(kk);
    if (e && e.el) e.el.value = F[kk];
  });
}
// a value typed by hand: a laser code the TGP does not take is refused, the cell keeps what it had (1.5.0-beta.97, the rule of the A-G pages)
export function typedOk(k, v) {
  if (!isCodeCell(k) || cellCodeOk(v)) return true;
  appToast(codeText(v), true);
  return false;
}
export function setField(k, v, from) {
  if (from && ST.CURK == null) ST.DCHAND = true; // typed by hand with no flight chosen: the Kneeboard counts the datacard (kbUnsaved)
  if (k == 'ldsel' && ST.ldSet) {
    ST.ldSet(v);
    return;
  }
  F[k] = v;
  // the VHF preset of the flight follows its place in the package table (unless typed by hand)
  if ((k == 'cs' || /^pk\d_0$/.test(k)) && !(ST.MANK && ST.MANK.has('vhfp'))) {
    F.vhfp = vhfPreset(F);
    const ev = dEl('vhfp');
    if (ev && ev.el) ev.el.value = F.vhfp;
  }
  // what the performance figures depend on: the take-off data (weights, drag, runway, field elevation) and the landing steerpoints of Direct (elevation of the landing and alternate fields)
  if (['gw', 'fuel', 'drag', 'ab0_5', 'ab0_4', 'ab1_4', 'ab2_4'].includes(k)) perfLater();
  if (/^bv\d_0$/.test(k)) {
    const bi = +k[2];
    bvRow(bi, v);
  }
  if (ST.AUTO) {
    ST.MANK.add(k);
    if (k == 'ab0_4') {
      ST.MANK.add('atis');
      ST.MANK.add('matis');
    }
  }
  if (k == 'ab0_4' && wxAt(F.__dep && F.__dep[3]) && F.__dep) {
    F.atis = CAM.atisText(wxAt(F.__dep[3]), F.__dep, F.ab0_4) + (F.__taf ? '\n' + F.__taf : '');
    F.matis = CAM.atisText(wxAt(F.__dep[3]), F.__dep, F.ab0_4);
    F.matis_c = CAM.wxColour(wxAt(F.__dep[3]), F.__dep, F.ab0_4);
    const ea = dEl('atis');
    if (ea && ea.el) ea.el.value = F.atis;
  }
  // the elevation of the landing field: the forecast of the landing field (TAF on the landing field) is made again with it, unless the ATIS was typed
  if (k == 'ab1_4' && !ST.MANK.has('atis') && F.__dep && wxAt(F.__dep[3])) {
    const x = ST.CL && ST.CL[+$('fsel').value || 0];
    if (x && tafSite(x.f)) {
      F.__taf = tafFor(x.f);
      F.atis = CAM.atisText(wxAt(F.__dep[3]), F.__dep, F.ab0_4) + (F.__taf ? '\n' + F.__taf : '');
      if (ST.AUTO) ST.AUTO.atis = F.atis;
      const ea = dEl('atis');
      if (ea && ea.el) ea.el.value = F.atis;
    }
  }
  if (/^fl\d_5$/.test(k)) seatCodes(); // B. CODE of the weapon profiles = the CONF-LSR code of the chosen seat, until one is typed
  const d = (ST.MDCON ? MFD : FD).find(z => z.k == k);
  if (d && d.el && d.el !== from && d.el.value !== v) d.el.value = v;
  markMan();
  draw();
  if (MIR[k] && ST.DCS[MIR[k].grp]) pushOne(k);
}
export function closePilotMenu() {
  const m = $('pnmenu');
  if (m) m.remove();
  document.removeEventListener('mousedown', pnOut, true);
}
export function pnOut(e) {
  const m = $('pnmenu');
  if (m && !m.contains(e.target) && !e.target.classList.contains('pnb')) closePilotMenu();
}
export function pilotMenu(d, inp, btn) {
  const had = $('pnmenu');
  closePilotMenu();
  if (had && had.dataset.k == d.k) return;
  const L = sqPage.roster(),
    m = document.createElement('div');
  m.id = 'pnmenu';
  m.dataset.k = d.k;
  m.innerHTML = L.length
    ? L.map(n => `<button type="button" class="pni${n === inp.value ? ' on' : ''}">${esc(n)}</button>`).join('')
    : '<div class="pne">No pilots in the squadron roster yet.</div>';
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  m.style.left = Math.min(r.right - 200, innerWidth - 210) + 'px';
  m.style.top = Math.min(r.bottom + 4, innerHeight - Math.min(m.offsetHeight, 260) - 8) + 'px';
  m.onclick = e => {
    const b = e.target.closest('.pni');
    if (!b) return;
    inp.value = b.textContent;
    setField(d.k, b.textContent, inp);
    closePilotMenu();
  };
  setTimeout(() => document.addEventListener('mousedown', pnOut, true), 0);
}
export const GORDER = [
  'Airbase',
  'Flight',
  'Package',
  'Flightplan',
  'Loadout',
  'Target',
  'EWS',
  'Weapon',
  'Delivery',
  'Support',
  'BVR timeline',
  'Mission',
  'Data link',
  'Audio presets',
  'NAV',
  'Server',
  'Free text',
];
export function buildForm() {
  const f = $('form');
  f.innerHTML = '';
  const gr0 = {},
    seen = new Set();
  (ST.MDCON ? MFD : FD).forEach(d => {
    if (seen.has(d.k) || (d.k == 'ldsel' && !CYC.ldsel) || d.k == 'fpcol') return;
    seen.add(d.k);
    (gr0[d.grp] = gr0[d.grp] || []).push(d);
  });
  const gr = {};
  [...GORDER, ...Object.keys(gr0)].forEach(g => {
    if (gr0[g] && !gr[g]) gr[g] = gr0[g];
  });
  for (const g in gr) {
    const dt = document.createElement('details');
    dt.innerHTML = '<summary>' + g + '</summary>';
    const w = document.createElement('div');
    const cols = g == 'Flightplan' ? 9 : g == 'Airbase' || g == 'Flight' || g == 'Package' ? 7 : 4;
    w.className = 'gr';
    w.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    gr[g].forEach(d => {
      const c = document.createElement('div');
      const lab = document.createElement('label');
      lab.textContent = d.lab;
      const i = CYC[d.k]
        ? document.createElement('select')
        : ML.includes(d.k) || d.k == 'atis' || d.multi
          ? document.createElement('textarea')
          : document.createElement('input');
      if (i.tagName == 'TEXTAREA') i.rows = d.k == 'atis' ? 2 : 4;
      if (CYC[d.k]) {
        i.innerHTML = ['', ...CYC[d.k]].map(o => `<option>${esc(o)}</option>`).join('');
        i.value = F[d.k] || '';
        i.onchange = () => setField(d.k, i.value, i);
      } else {
        i.value = F[d.k] || '';
        if (isCodeCell(d.k))
          i.onchange = () => (typedOk(d.k, i.value) ? setField(d.k, i.value, i) : (i.value = F[d.k] || ''));
        else i.oninput = () => setField(d.k, i.value, i);
      }
      d.el = i;
      c.append(lab);
      if (d.grp == 'Flight' && /^fl\d_0$/.test(d.k)) {
        const r = document.createElement('div');
        r.className = 'pnrow';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn g pnb';
        b.title = 'Pick from squadron roster';
        b.textContent = '▾';
        b.onclick = e => pilotMenu(d, i, b);
        r.append(i, b);
        c.append(r);
      } else c.append(i);
      if (ML.includes(d.k) || d.k == 'atis') c.style.gridColumn = '1/-1';
      w.append(c);
    });
    dt.append(w);
    f.append(dt);
  }
  if (!f.querySelector('details[open]')) f.firstChild.open = true;
}
export let tpl;
export const LOAD = ['aa', 'ag', 'ecm', 'tanks'];
export function shortW(s) {
  const m = s.match(/^(\d+x)\s+(.*)$/);
  if (!m) return s;
  let n = m[2].replace(/^AN\//, '');
  const t = n.match(/^Tank\s+(\d+)/i);
  if (t) n = 'TK' + t[1];
  else if (/camera/i.test(n))
    n = 'Camera'; // "Low Altitude Camera": "Low" says nothing
  else n = n.split(/\s+/)[0];
  return m[1] + ' ' + n;
}
export const abTok = (t, nh) => {
  let m;
  if ((m = t.match(/^AIM-(\w+)$/))) return m[1];
  if ((m = t.match(/^([A-Za-z]{2,4})-(\d+[A-Z]?)(?:\([a-z]\)\d)?(?:\/([A-Z]))?$/)))
    return m[1] + (nh ? '' : '-') + m[2] + (m[3] || '');
  return nh ? t.replace(/-/g, '') : t;
};

// run 4: statements that run when the program starts (in the order of the original file)
export async function init4() {
  add('atis', 'ATIS', 108, 52, 675, 'Airbase');
  ['DEP', 'ARR', 'ALTN'].forEach((r, i) =>
    ['Airbase', 'TCN', 'GND', 'APP', 'Elev', 'RWY', 'ILS'].forEach((c, j) =>
      add(
        `ab${i}_${j}`,
        r + ' ' + c,
        [105, 318, 395, 473, 551, 630, 709][j],
        123 + 28 * i,
        [210, 74, 74, 74, 74, 74, 74][j],
        'Airbase'
      )
    )
  );
  ['Lead', 'Wing', 'Element', 'Wing 2'].forEach((r, i) =>
    ['Name', 'IDM', 'TCN', 'Link 16', 'LND', 'CONF', 'IFF 2/3 4'].forEach((c, j) => {
      if (j == 4) return;
      add(
        `fl${i}_${j}`,
        r + ' ' + c,
        [105, 318, 395, 473, 551, 630, 709][j],
        234 + 28 * i,
        [210, 74, 74, 155, 74, 74, 74][j],
        'Flight'
      );
    })
  );
  for (let i = 0; i < 5; i++)
    ['Callsign', 'Aircraft', 'UHF', 'VHF', 'STN', 'TCN', 'Task'].forEach((c, j) =>
      add(
        `pk${i}_${j}`,
        'Pack ' + (i + 1) + ' ' + c,
        [28, 183, 318, 395, 473, 551, 630][j],
        374 + 28 * i,
        [150, 132, 74, 74, 74, 74, 155][j],
        'Package'
      )
    );
  // the columns after the steerpoint number (core/fpcols.js): the field keys stay fp<row>_0 .. _7, the MSA column is fp<row>_11 (it feeds the Cont column of the MDC too)
  for (let i = 0; i < 24; i++)
    [
      ['Action', 0, 1],
      ['TOS', 1, 2],
      ['HDG', 2, 3],
      ['Dist', 3, 4],
      ['Mach/TAS', 4, 5],
      ['Alt', 5, 6],
      ['MSA', 11, 7],
      ['Min.Fuel', 6, 8],
      ['Formation', 7, 9],
    ].forEach(([c, j, col]) => add(`fp${i}_${j}`, c, fpStart(col) + 1, 542 + 28 * i, fpSpan(col) - 2, 'Flightplan'));
  // the head of the fuel column: a click switches Min.Fuel / On board (never written, not in the form)
  add('fpcol', 'Fuel column: Min.Fuel or On board', fpStart(8) + 1, 514, fpSpan(8) - 2, 'Flightplan');
  [
    ['vhfp', 'VHF preset', 843, 39, 76],
    ['cs', 'Callsign', 985, 39, 120],
    ['pkg', 'Package', 1192, 39, 66],
    ['mis', 'Mission', 1350, 39, 240],
    ['aa', 'A-A', 890, 94, 215],
    ['ag', 'A-G', 890, 122, 215],
    ['ecm', 'ECM', 890, 150, 215],
    ['tanks', 'Tanks', 890, 178, 215],
    ['gw', 'Gross Wgt', 1190, 94, 70],
    ['drag', 'Drag idx', 1190, 122, 70],
    ['alow', 'ALOW', 1190, 150, 70],
    ['msl', 'MSL', 1190, 178, 70],
    ['trim', 'Roll trim', 1111, 67, 147], // the two empty cells right of Config, one cell (1.4.0-beta.73)
    ['tospec', 'TO Spec', 1350, 67, 70],
    ['rot', 'Rotation', 1350, 94, 70],
    ['ref', 'Refusal', 1350, 122, 70],
    ['mp', 'Mil Power', 1350, 150, 70],
    ['mc', 'Mil Climb', 1350, 178, 70],
    ['fuel', 'Fuel', 1514, 67, 83],
    ['tof', 'TO Fuel', 1514, 94, 83],
    ['setf', 'AAR fuel', 1514, 122, 83], // the onload of Performance > AAR (Fill to), for the flight chosen (user request, 1.4.0-beta.79; was Set Fuel, unused)
    ['joker', 'Joker', 1514, 150, 83],
    ['bingo', 'Bingo', 1514, 178, 83],
  ].forEach(a => add(a[0], a[1], a[2], a[3], a[4], 'Loadout'));
  [
    ['pri', 'Primary', 925, 207, 330],
    ['sec', 'Secondary', 1350, 207, 240],
    ['d1', 'TOT/VUL Primary', 925, 235, 330],
    ['d2', 'TOT/VUL Secondary', 1350, 235, 240],
    ['ll1', 'Lat&Long 1', 925, 262, 330],
    ['ll2', 'Lat&Long 2', 1350, 262, 240],
  ].forEach(a => add(a[0], a[1], a[2], a[3], a[4], 'Target'));
  for (let i = 0; i < 6; i++)
    add(
      'ews' + i,
      'EWS THR ' + (i + 1),
      [947, 1048, 1156, 1260, 1370, 1500][i],
      290,
      [74, 80, 76, 80, 100, 94][i],
      'EWS'
    );
  [
    [1, 1054, 1188, 930],
    [2, 1421, 1544, 1296],
  ].forEach(([n, xa, xb, xm]) => {
    add(`wp${n}_mode`, `Profile ${n} mode`, xm, 326, 62, 'Weapon');
    [
      ['fuze', 'Fuze', xa, 318],
      ['sgl', 'SGL/PAIR', xb, 318],
      ['ad', 'AD', xa, 346],
      ['rp', 'RP', xb, 346],
      ['hb', 'BA', xa, 374],
      ['spc', 'SPACING', xb, 374],
      ['ang', 'REL ANG', xa, 402],
      ['bc', 'B. CODE', xb, 402],
    ].forEach(([k, l, x, y]) => add(`wp${n}_${k}`, `Profile ${n} ${l}`, x, y, 48, 'Weapon'));
  });
  add('dmode', 'Delivery mode', 924, 430, 180, 'Delivery');
  add('dlab', 'Attack', 842, 430, 77, 'Delivery');
  [
    ['0', 'TBRG', 458],
    ['1', 'RNG', 486],
    ['2', 'ELV', 514],
  ].forEach(([k, l, y]) => {
    add('dv' + k, l + ' (VRP/VIP)', 926, y, 176, 'Delivery');
    add('dp' + k, l + ' (PUP)', 1266, y, 74, 'Delivery');
    add('oa' + k, l + ' (OA1)', 1109, y, 72, 'Delivery');
    add('ob' + k, l + ' (OA2)', 1186, y, 72, 'Delivery');
  });
  [
    ['ph', 'Pull heading', 431],
    ['cl', 'Climb', 458],
    ['pd', 'Pull down', 486],
    ['tn', 'Turn', 514],
    ['ah', 'Attack heading', 543],
    ['th', 'Target in HUD', 571],
  ].forEach(([k, l, y]) => add('dl_' + k, l, 1431, y, 165, 'Delivery'));
  [
    ['ia', 'Ingress altitude', 925, 543, 180],
    ['is', 'Ingress speed', 925, 571, 180],
    ['rh', 'Release height', 1189, 543, 150],
    ['rs', 'Release speed', 1189, 571, 150],
  ].forEach(([k, l, x, y, w]) => add('dl_' + k, l, x, y, w, 'Delivery'));
  ['Tanker 1', 'Tanker 2', 'AWACS', 'JSTAR', 'FAC'].forEach((r, i) =>
    ['Type', 'TACAN', 'UHF', 'LOC'].forEach((c, j) =>
      add(`su${i}_${j}`, r + ' ' + c, [925, 1110, 1188, 1266][j], 625 + 28 * i, [180, 70, 70, 75][j], 'Support')
    )
  );
  ['Tanker 1', 'Tanker 2', 'AWACS', 'JSTAR', 'FAC'].forEach((r, i) =>
    add('sn' + i, 'Notes ' + r + ' (operating time)', 1352, 625 + 28 * i, 240, 'Support')
  );
  ['Tanker 1', 'Tanker 2', 'AWACS', 'JSTAR', 'FAC'].forEach((r, i) =>
    add('sn' + i, 'Notes ' + r + ' (times)', 1352, 625 + 28 * i, 240, 'Support')
  );
  for (let i = 0; i < 4; i++)
    [
      ['Class', 1265, 112],
      ['MTR', 1380, 40],
      ['FR', 1424, 40],
      ['MAR', 1468, 40],
      ['DR', 1512, 40],
      ['DOR', 1556, 40],
    ].forEach(([c, x, w], j) => add(`bv${i}_${j}`, 'BVR ' + (i + 1) + ' ' + c, x, 793 + 28 * i, w, 'BVR timeline'));
  add('roe', 'ROE', 1268, 931, 158, 'Free text');
  add('sop', 'SOP', 1436, 931, 158, 'Free text');
  add('free', 'Notes (airfield frequencies / backup)', 1272, 1036, 320, 'Free text');
  add('eph', 'Ephemerides (Sun / Moon)', 1272, 1157, 320, 'Free text');
  [1, 2].forEach(n => {
    CYC[`wp${n}_mode`] = ['CCRP', 'CCIP'];
    CYC[`wp${n}_fuze`] = ['NSTL', 'NOSE', 'TAIL'];
    CYC[`wp${n}_sgl`] = ['SGL', 'PAIR'];
  });
  add('ldsel', 'Loadout of aircraft', 1020, 67, 85, 'Loadout'); // only used when the aircraft of the flight carry different loadouts: a list of the groups (CYC.ldsel, set when a flight is applied)
  for (let i = 0; i < 4; i++) CYC[`bv${i}_0`] = BVR_CLASSES.map(c => c.n);
  CYC.tospec = ['AB', 'MIL']; // a click on TO Spec switches afterburner / military power take-off (the angle follows the aircraft)
  CYC.fpcol = ['Min.Fuel', 'On board'];
  try {
    TOPOWER = localStorage.getItem('bmstopower') === 'mil' ? 'mil' : 'ab';
    FUELCOL = localStorage.getItem('bmsfuelcol') === 'board' ? 'board' : 'min';
  } catch (e) {}
  for (let i = 0; i < 6; i++)
    mir(
      'ews' + i,
      'ews',
      'EWS',
      `PGM ${i} Comment`,
      v => v,
      (o, v) => String(v).replace(/[\r\n,]/g, ' ')
    );
  mInt('alow', 'icp', 'ICP', 'Alow AGL');
  mInt('msl', 'icp', 'ICP', 'Alow MSL');
  mInt('bingo', 'icp', 'ICP', 'Bingo_Fuel');
  [1, 2].forEach(n => {
    const K = t => `Profile${n}_${t}`,
      A = 'FCC_AGB';
    mir(
      `wp${n}_mode`,
      'wpn',
      A,
      K('Submode'),
      v => SB2[+v] || '',
      (o, v) => {
        const c = rv(SB2)[String(v).trim().toUpperCase()];
        return c === undefined ? null : c;
      }
    );
    mir(
      `wp${n}_fuze`,
      'wpn',
      A,
      K('Fuze'),
      v => FZ2[+v] || '',
      (o, v) => {
        const c = rv(FZ2)[String(v).trim().toUpperCase()];
        return c === undefined ? null : c;
      }
    );
    mir(
      `wp${n}_sgl`,
      'wpn',
      A,
      K('SGL/PAIR'),
      v => (+v ? 'PAIR' : 'SGL'),
      (o, v) => {
        const u = String(v).trim().toUpperCase();
        return u == 'PAIR' ? '1' : u == 'SGL' ? '0' : null;
      }
    );
    mir(
      `wp${n}_ad`,
      'wpn',
      A,
      K('C1_AD1'),
      v => (+v / 100).toFixed(2).padStart(5, '0'),
      (o, v) => {
        const x = nz(v);
        return x === null ? null : lk(o, x * 100);
      }
    );
    mir(
      `wp${n}_hb`,
      'wpn',
      A,
      K('C2_BA'),
      v => String(Math.round(+v)).padStart(4, '0'),
      (o, v) => {
        const x = nz(v);
        return x === null ? null : lk(o, x);
      }
    );
    mInt(`wp${n}_ang`, 'wpn', A, K('Release_Angle'));
    mInt(`wp${n}_spc`, 'wpn', A, K('Release_Spacing'));
    mir(
      `wp${n}_rp`,
      'wpn',
      A,
      K('Release_Pulse'),
      v => String(+v + 1),
      (o, v) => {
        const x = nz(v);
        return x === null ? null : lk(o, Math.max(0, x - 1));
      }
    );
  });
  // the laser: the TGP code of the DTC is the CONF-LSR code of the chosen seat (the B. CODE cells of the weapon profiles are only a reference on the card)
  for (let i = 0; i < 4; i++) {
    mir(
      `fl${i}_5`,
      'lsr',
      'Laser',
      'LaserTGP',
      v => v,
      (o, v) => (codeOk(v) ? String(v).trim() : null), // another number stays out of the DTC (1.5.0-beta.97)
      () => seatIdx() === i
    );
    // what the IFF files give to each seat (modes 2 and 3, see dtcapply.js): the MDC format shows the one of the chosen seat; kept and saved like the other cells of the MDC
    if (!XD.includes(`fl${i}_m`)) XD.push(`fl${i}_m`);
  }
  Object.entries(MIR).forEach(([k, m]) => {
    (MIRK[m.sec + '|' + m.key] = MIRK[m.sec + '|' + m.key] || []).push(k);
  });
  tpl = makeDatacardTemplate();
}
