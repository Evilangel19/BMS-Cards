// A-G > HARM > SEAD: the HARM shots of a SEAD flight that protect the other flights of its package. The maths is in sead.js (the rings of the map, the
// times of the flight plans, 9 nm/min where a steerpoint has no time, all the HARMs of the flight spread over the time inside the rings, ingress first,
// POS to a steerpoint or HAD at the SAM); the range, the time of flight and the max range of each shot come from the HARM model of the Single shot page
// (airmissile.js harmShot). The page: the package and the flights it protects, the threats on their routes (ALIC, place in the HARM tables), the
// shots (Priority or Azimuth, POS or HAD, a seat or a steerpoint changed by hand), the map or the scheme (a lane for each protected flight: inside the
// rings, presumed hit, not covered, its task; a lane for each seat: launch, flight, impact), the events, the shot chosen and the cover of its SAM.
// A shot for your own flight (kind 'own': your flight first in the ring, sead.js) is named self-protect, SELF on the cards.
// Colours: as on the Map page (your route = the flight plan colour, the protected ones = the package colour, the SAM rings = the enemy SAM colour),
// the HARM light blue, the impact red, presumed hit grey, what is not covered red, you (your flight, your seat, your launches) green; amber for the warnings only.
// Three buttons, each writing nothing before it asks: HARM tables (adds a missing threat), PPT (the threats as pre-planned threats, the AUTO PPT of the
// Map page), Add card (the SEAD card of the Kneeboard, with the map or with the scheme).
// deps: {esc, toast, confirm, ctx() -> {ok, why} | {ok, me, flights, sams, seat, harms, hts, refs}, harm() -> Promise<{m, v}>, toLL(x, y), attach(el),
//   detach(), cyclePlan(), planMode(), layerOn(k), pal(), dtc: {harm(), setHarm(t, n, code)}, ppt([{x, y, rng, name}]) -> Promise<string>, snap(scale),
//   kbAdd(blob, name)}
import { kft } from './alt.js';
import { otherLook, cardDark } from './cardink.js';
import { pickAll } from './tgdlg.js';
import {
  MIN_IMPACT_S,
  MIN_LAUNCH_NM,
  seadPlan,
  timed,
  posAt,
  inside,
  seatLabels,
  BACKUP_NM_MIN,
  POS_AREA,
  MIN_GAP_S,
} from './sead.js';
import { busyRun } from './busy.js';
import { mapKeep } from './mapkeep.js';
import { kcas } from './airspeed.js';
import { harmShot, NM } from './airmissile.js';
import { keepApart, pictureNames } from './maptags.js';
import { threatOf } from './harmcodes.js';
import { drawSeadCard, cardBox, SDC_W, SDC_H, SD_COL } from './seadcard.js';
import { toMag } from './magvar.js';
import { drawSmartSead } from './smartsead.js';
import { drawSmartCombined } from './smartcombo.js';
import { wxAtTarget } from './smartwx.js';
import { lightMap, boxInk, coreOf, edgeOf } from './mapink.js';

const FT_KM = 3280.84,
  KM_NM = 1.852;
const hms = t => {
  const s = Math.round(t / 1000) % 86400,
    q = n => String(n).padStart(2, '0');
  return q(Math.floor(s / 3600)) + ':' + q(Math.floor((s % 3600) / 60)) + ':' + q(s % 60);
};
const mmss = s => {
  const a = Math.abs(Math.round(s));
  return Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0');
};
const h3 = d => String(Math.round(((d % 360) + 360) % 360) || 360).padStart(3, '0');
const { HARM, IMP, YOU, GAP, HIT } = SD_COL;

// the name of a SAM on the Smart cards: the NATO name only, "SA-2 (S-75)" -> "SA-2" (user request, beta.56: the cards were crowded)
export const samShort = n =>
  String(n || '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim() || String(n || '');

export function createSeadPage(deps) {
  const { esc } = deps,
    root = document.createElement('div');
  root.id = 'wpsead';
  const acts = document.createElement('span');
  acts.className = 'hacts';
  let st = {
      prot: {},
      skip: {},
      k: 85,
      dt: 0, // the package late (+, ROLEX) or early (−, LEEROY), s: the times of every flight but the SEAD ones moved
      sort: 'prio',
      seat: {},
      ref: {},
      mode: null,
      sub: null,
      view: 'map',
      sel: null,
    },
    M = null,
    pend = null,
    failed = false,
    fit = true,
    fitKey = '',
    P = null, // the plan worked out
    X = null, // the context: the package, the SAMs
    H = null, // the missile and the HARM settings of the Single shot page
    shown = false;
  try {
    const o = JSON.parse(sessionStorage.getItem('sead2') || 'null');
    if (o) st = { ...st, ...o };
  } catch (e) {
    /* none */
  }
  const norm = () => {
    const ob = v => (v && typeof v == 'object' && !Array.isArray(v) ? v : {});
    st.prot = ob(st.prot);
    st.skip = ob(st.skip);
    st.seat = ob(st.seat);
    st.ref = ob(st.ref);
    st.k = Math.min(100, Math.max(50, Math.round((+st.k || 85) / 5) * 5));
    st.dt = Math.min(300, Math.max(-300, Math.round((+st.dt || 0) / 15) * 15));
    st.sort = st.sort == 'az' ? 'az' : 'prio';
    st.out = st.out === true;
    st.mode = st.mode == 'pos' || st.mode == 'had' ? st.mode : null;
    st.sub = POS_AREA[st.sub] ? st.sub : null;
    st.view = st.view == 'sch' ? 'sch' : 'map';
    st.sel = typeof st.sel == 'string' ? st.sel : null;
  };
  norm();
  const save = () => {
    try {
      sessionStorage.setItem('sead2', JSON.stringify(st));
    } catch (e) {
      /* none */
    }
  };
  const mode = () => st.mode || ((X && X.hts) || (H && H.v && H.v.mode == 'had') ? 'had' : 'pos'),
    sub = () => st.sub || (H && H.v && POS_AREA[H.v.sub] ? H.v.sub : 'EOM');
  // the HARM range, max range and mean speed from a point of the SEAD flight to an aim point (the SAM or its steerpoint): the Single shot model, the
  // shooter turned to the aim point
  function shot(p, s) {
    if (!H || !H.m) return { rTh: 0, rMax: 0, vm: 0.33 };
    const brg = ((Math.atan2(s.x - p.x, s.y - p.y) * 180) / Math.PI + 360) % 360,
      r = harmShot(H.m, H.m.loft, {
        alt: p.altFt > 500 ? p.altFt : 25000,
        speed: p.gsKt > 150 ? p.gsKt : 450,
        tgtAlt: 0,
        heading: brg,
        offNose: 0,
        shotPct: 100,
        mode: 'pos',
        sub: sub(),
        emitter: { n: s.y * FT_KM, e: s.x * FT_KM },
      });
    if (!r || r.error) return { rTh: 0, rMax: 0, vm: 0.33 };
    return { rTh: r.rTh / NM, rMax: r.rMax / NM, vm: r.flight > 0 ? r.shot / NM / r.flight : 0.33 };
  }
  // the Add card of the tabs follows what the page can put on a card
  function compute() {
    const r = compute0();
    if (deps.cardSync) deps.cardSync();
    // HARM tables and Auto PPT: dimmed without a DTC (HARM tables: without its HARM section)
    const d = deps.dtc,
      bt = /** @type {HTMLButtonElement|null} */ (acts.querySelector('[data-sdtab]')),
      bp = /** @type {HTMLButtonElement|null} */ (acts.querySelector('[data-sdppt]'));
    if (bt) bt.disabled = !(d && d.harm && d.harm());
    if (bp) bp.disabled = !(d && d.open && d.open());
    return r;
  }
  function compute0() {
    X = deps.ctx();
    P = null;
    if (!X || !X.ok) return;
    // ROLEX / LEEROY: the times of the package moved, the SEAD flights on their own plan
    if (st.dt) {
      const d = st.dt * 1000,
        mv = w =>
          (w || []).map(p => ({ ...p, arr: p.arr > 0 ? p.arr + d : p.arr, dep: p.dep > 0 ? p.dep + d : p.dep }));
      X = { ...X, flights: X.flights.map(f => (f.sead ? f : { ...f, f: { ...f.f, wps: mv(f.f.wps) } })) };
    }
    const prot = X.flights.filter(f => st.prot[f.key] !== false && !f.sead);
    P = seadPlan({
      prot: prot.map(f => ({ key: f.key, name: f.name, wps: f.f.wps })),
      sead: { wps: X.me.f.wps, n: X.me.n, harms: X.harms },
      act: [X.me.f.wps, ...X.flights.map(f => f.f.wps)], // the SAM radiates while any flight of the package is inside its ring
      sams: X.sams,
      k: st.k / 100,
      sort: st.sort,
      outside: st.out, // Launch outside the rings: safety first; off: the launch that covers most
      mode: mode(),
      sub: sub(),
      refs: X.refs || [],
      ref: st.ref,
      seat: st.seat,
      skip: st.skip,
      shot,
    });
    if (st.sel && !P.shots.some(z => z.key == st.sel)) st.sel = null;
    if (!st.sel) {
      const z = P.shots.find(q => q.seat === X.seat) || P.shots[0];
      st.sel = z ? z.key : null;
    }
  }
  // the package time: ROLEX +m:ss (late), LEEROY −m:ss (early), '' on time
  const dtTxt = () => {
    const a = Math.abs(st.dt),
      t = Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0');
    return st.dt > 0 ? 'ROLEX +' + t : st.dt < 0 ? 'LEEROY −' + t : '';
  };
  const seatName = i => (i == null ? '—' : seatLabels(X.me.n)[i] || '#' + (i + 1)),
    seatNo = i => (i == null ? '—' : '#' + (i + 1)),
    mine = z => X.seat != null && z.seat === X.seat,
    nth = (z, self = 'self-protect') =>
      z.kind == 'own' ? ' · ' + self : z.k > 1 ? ' · ' + (['', '1st', '2nd', '3rd'][z.k] || z.k + 'th') : '',
    // POS with no steerpoint from which the seeker finds the SAM: the plan is for a PPT on the SAM, which is not there yet
    noStpt = z => mode() == 'pos' && (!z.ref || !z.ref.inArea),
    impAt = (z, r, me, fw) => (z.kind == 'own' ? posAt(me, z.imp) : r && fw[r.key] ? posAt(fw[r.key], z.imp) : null),
    shotOf = key => P && P.shots.find(z => z.key == key),
    refName = r => (r ? 'STPT ' + r.n + (r.ppt ? ' (PPT ' + (r.n - 55) + ')' : '') : '—');
  // where each threat is in the HARM tables of the DTC: [[table, slot]...]
  function inTables(code) {
    const T = deps.dtc.harm();
    if (!T || code == null) return [];
    const o = [];
    T.forEach((row, t) => row.forEach((c, n) => c == code && o.push([t, n])));
    return o;
  }
  const tabTxt = code =>
    inTables(code)
      .map(([t, n]) => 'T' + (t + 1) + '/' + (n + 1))
      .join(' ');
  const tabTag = r => {
    if (r.sam.code == null) return '<span class="sdw" title="The HARM has no ALIC for this system">no ALIC</span>';
    if (!deps.dtc.harm()) return '<span class="hint">no DTC</span>';
    const w = inTables(r.sam.code);
    return w.length
      ? w
          .map(([t, n]) => `<span class="sdht" title="HARM table ${t + 1}, slot ${n + 1}">T${t + 1}/${n + 1}</span>`)
          .join('')
      : '<span class="wbad">not in a table</span>';
  };
  // the colours of the map now (the basemap decides them, as on the Map page)
  const pal = () => {
    const p = deps.pal ? deps.pal() : null;
    return {
      plan: (p && p.plan) || '#ffd23f',
      mate: (p && p.mate) || '#ffffff',
      ring: (p && p.sam && p.sam.foe && p.sam.foe.c) || '#ff9f1a',
      halo: (p && p.halo) || 'rgba(0,0,0,.65)',
      harm: p && p.plan == '#d6007a' ? '#0369a1' : HARM,
    };
  };

  // ---- the page
  function build() {
    const r = root;
    if (!X || !X.ok) {
      r.innerHTML = `<div class="wcard sdnone fx${X && X.mis ? ' wlow' : ''}"><h3>SEAD</h3><p class="hint">${esc(X ? X.why : 'Open a campaign and choose a SEAD flight.')}</p><p class="hint">SEAD works for a package with a SEAD flight and other flights to protect: choose the SEAD flight in the ATO. Without a DEAD flight, DEAD plans one HARM standoff shot at a PPT of the DTC.</p></div>`;
      acts.innerHTML = '';
      return;
    }
    r.innerHTML = `<div class="wpg sdg"><div class="wpl sdl"><div class="wcard" id="sdpk"></div><div class="wcard" id="sdth"></div><div class="wcard" id="sdso"></div></div>
      <div class="wpc"><div class="wcard"><div class="wh"><h3>Horizontal plan</h3><span class="seg sdvw">${[
        ['map', 'Map'],
        ['sch', 'Scheme'],
      ]
        .map(([v, l]) => `<button type="button" class="${st.view == v ? 'on' : ''}" data-sdview="${v}">${l}</button>`)
        .join(
          ''
        )}</span><span style="flex:1"></span><button class="btn g" type="button" data-sdfit>Fit view</button><button class="btn g" type="button" style="min-width:104px" data-sdpf title="Map filters: as chosen on the Map page, none, only the flight plan, or the flight plan with the PPT rings. Press to change.">Map filters</button></div>
      <div id="sdmapw"><div id="sdmap" class="wmapbox"></div><div class="sddt" id="sddtm" hidden></div><div class="wleg" id="sdmleg"></div></div><div id="sdsch" hidden></div></div></div>
      <div class="wpr"><div class="wcard" id="sdsh"></div><div class="wcard" id="sdcv"></div><div id="sdpr"></div></div></div>
      <div class="sdbar"><span class="hint" id="sdnote"></span></div>`;
    // the buttons of the page at the top, in the bar of the HARM tab (harmTab puts them there)
    acts.innerHTML = `<button type="button" class="btn g" data-sdtab title="Checks the HARM tables of the DTC against the threats of your seat: adds a missing one only after asking">HARM tables</button><button type="button" class="btn" data-sdppt title="The threats of your seat as pre-planned threats of the DTC (the AUTO PPT of the Map page): an exact steerpoint for POS. Adds the missing ones after asking.">Auto PPT</button>`;
    wire();
  }
  function fill() {
    if (!X || !X.ok || !root.querySelector('#sdpk')) return;
    const me = X.me,
      q = s => root.querySelector(s),
      md = mode();
    q('#sdpk').innerHTML = `<h3>Package ${esc(String(me.pkgNo))}${me.tot ? ' · TOT ' + esc(me.tot) : ''}</h3>
      <div class="sdf"><span class="sdyou">YOU</span><b class="sdme">${esc(me.name)}</b><span class="hint">${me.n}× ${esc(me.ac)} · ${esc(me.mission)} · ${X.harms.some(h => h > 0) ? 'AGM-88 ' + X.harms.join(' · ') + ' = ' + X.harms.reduce((a, b) => a + b, 0) : 'no AGM-88 in the loadout'}${X.hts ? ' · HTS' : ''}</span></div>
      ${X.flights
        .map(f => {
          const tk = P.task[f.key];
          return f.sead
            ? `<div class="sdf"><span class="sdbx"></span><b>${esc(f.name)}</b><span class="hint">${f.n}× ${esc(f.ac)} · ${esc(f.mission)} · another SEAD flight</span></div>`
            : `<label class="sdf"><input type="checkbox" data-sdprot="${esc(f.key)}"${st.prot[f.key] !== false ? ' checked' : ''}><b>${esc(f.name)}</b><span class="hint">${f.n}× ${esc(f.ac)} · ${esc(f.mission)}${tk ? ' · STPT ' + tk.n + ' ' + (tk.loiter ? hms(tk.t0).slice(0, 5) + '–' + hms(tk.t1).slice(0, 5) : hms(tk.t0)) : f.tot ? ' · TOT ' + esc(f.tot) : ''}${P.rows.some(r => r.by.includes(f.name)) ? '' : ' · no ring crossed'}</span></label>`;
        })
        .join('')}`;
    const R = P.rows;
    const thb =
      `<h3>Threats on the protected routes</h3>` +
      (R.length
        ? `<table class="sdt"><tr><th></th><th>SAM</th><th>ALIC</th><th>Flight</th><th>WEZ in</th><th>Inside</th><th>HARMs</th><th>Table</th></tr>${R.map(
            r => {
              const s = shotOf(st.sel);
              return `<tr data-sdsam="${esc(r.id)}" class="${s && s.id == r.id ? 'on' : ''}${st.skip[r.id] ? ' off' : ''}"><td><input type="checkbox" data-sdskip="${esc(r.id)}"${st.skip[r.id] ? '' : ' checked'} title="Shoot at this SAM"></td><td><b>${esc(r.sam.name)}</b>${r.sam.telar >= 0 ? ' <span class="sdtel" title="One fire control radar on each launcher (TELAR): a HARM kills one launcher, the others keep shooting">⚠ TELAR</span>' : ''}</td><td>${r.sam.code == null ? '—' : r.sam.code}</td><td>${esc(r.flight)}${r.by.length > 1 ? ' +' + (r.by.length - 1) : ''}</td><td>${hms(r.tin)}</td><td>${mmss(r.ms / 1000)}</td><td><b>${st.skip[r.id] ? '—' : r.shots.length}</b>${st.skip[r.id] ? '' : (r.hit.length ? ' <span class="sdhit">●</span>' : '') + (r.gaps.length ? ' <span class="sdgap">●</span>' : '')}</td><td>${tabTag(r)}</td></tr>`;
            }
          ).join('')}</table>`
        : '<p class="hint">No enemy SAM ring (spotted, radar alive) on the routes of the protected flights.</p>');
    // the slider stays while it moves (the plan follows it): the table and the note are written again, not the slider
    if (!q('#sdthb'))
      q('#sdth').innerHTML =
        `<div id="sdthb"></div><div class="slr"><label>First impact at</label><input type="range" min="50" max="100" step="5" value="${st.k}" data-sdk><em data-sdke>${st.k}% R</em></div><p class="hint wnote" id="sdkn"></p><div class="slr sdtm"><label>Package time</label><input type="range" min="-300" max="300" step="15" value="${st.dt}" data-sddt aria-label="The package late (ROLEX) or early (LEEROY)"><em data-sddte></em></div><p class="hint wnote" id="sddtn"></p>`;
    // how much of the time the protected flights spend inside the rings the HARMs cover
    const act = P.rows.filter(r => !st.skip[r.id]),
      T3 = three(act),
      nH = P.seats.reduce((a, z) => a + (z.harms != null ? z.harms : 1), 0);
    q('#sdthb').innerHTML =
      thb +
      (T3.all > 0
        ? `<div class="sd3">${[
            ['cv', 'Covered', T3.cov],
            ['ht', 'Presumed hit', T3.hit],
            ['op', 'Not covered', T3.open],
          ]
            .map(
              ([c, l, v]) =>
                `<div class="${c}${v < 1000 ? ' nil' : ''}"><span>${l}</span><b>${mmss(v / 1000)}</b></div>`
            )
            .join('')}</div><div class="sd3b">${[
            ['cv', T3.cov],
            ['ht', T3.hit],
            ['op', T3.open],
          ]
            .map(([c, v]) => `<i class="${c}" style="width:${(100 * v) / T3.all}%"></i>`)
            .join(
              ''
            )}</div><p class="sdtot">${mmss(T3.all / 1000)} inside the rings · ${nH} HARM${nH == 1 ? '' : 's'} for ${act.length} SAM${act.length == 1 ? '' : 's'}</p>`
        : '') +
      ownLine(act);
    const sk = q('[data-sdk]');
    if (sk && document.activeElement !== sk) sk.value = st.k;
    q('[data-sdke]').textContent = st.k + '% R';
    const sd = q('[data-sddt]');
    if (sd && document.activeElement !== sd) sd.value = st.dt;
    const de = q('[data-sddte]');
    de.textContent = dtTxt() || 'on time';
    de.style.color = st.dt > 0 ? '#f59e0b' : st.dt < 0 ? '#38bdf8' : '';
    const dm = q('#sddtm');
    if (dm) {
      dm.hidden = !st.dt;
      dm.textContent = dtTxt();
      dm.style.color = de.style.color;
    }
    {
      const f0 = X.flights.find(f => !f.sead && st.prot[f.key] !== false && P.task[f.key]),
        tk = f0 && P.task[f0.key];
      q('#sddtn').textContent = tk
        ? `TOT ${f0.name} STPT ${tk.n} ${st.dt ? hms(tk.t0 - st.dt * 1000) + ' → ' + hms(tk.t0) + ' (' + dtTxt() + (st.dt > 0 ? ': the package late)' : ': the package early)') : hms(tk.t0) + ' (as planned)'}. Every flight of the package but the SEAD ones moves; your flight plan stays.${st.dt ? ` If you move your flight and not the package: the launch points stay, and all the times are ${lateTxt()}.` : ''}`
        : 'Every flight of the package but the SEAD ones moves by this time; your flight plan stays.';
    }
    q('#sdkn').textContent =
      `The first HARM on each SAM is for the flight that is the first at ${st.k}% of the ring: yours or a protected flight. The HARM for the package comes next. The HARMs left hit every SAM a second time, then a third time. Two impacts on a SAM are ${MIN_IMPACT_S} s or more apart. A launch is ${MIN_LAUNCH_NM} NM or more from the SAM (estimated). A HARM covers from its launch to its impact. After an impact with the radar on, the SAM is presumed hit (grey). A SAM with a radar on each launcher is never presumed hit. Flight plan times${P.est ? '; ' + BACKUP_NM_MIN + ' nm/min where a steerpoint has no time' : ''}.`;
    const S = P.seats,
      Z = P.shots.filter(z => !st.skip[z.id]),
      refs = X.refs || [];
    q('#sdso').innerHTML =
      `<div class="wh"><h3>Shots · ${X.me.n}-ship</h3><span style="flex:1"></span><span class="seg">${[
        ['prio', 'Priority'],
        ['az', 'Azimuth'],
      ]
        .map(([v, l]) => `<button type="button" class="${st.sort == v ? 'on' : ''}" data-sdsort="${v}">${l}</button>`)
        .join('')}</span></div>
      <div class="sdmd"><span class="seg">${[
        ['pos', 'POS'],
        ['had', 'HAD'],
      ]
        .map(
          ([v, l]) =>
            `<button type="button" class="${md == v ? 'on' : ''}" data-sdmode="${v}" title="${v == 'pos' ? 'POS: the HARM flies to a steerpoint (of the flight plan or a PPT) and looks for the threat chosen in the HARM table around it; the SAM need not be radiating at the launch' : 'HAD: the HARM flies to the position that the HTS pod gives and looks for the radar there, as in POS. The pod must see the radar before the launch'}">${l}</button>`
        )
        .join('')}</span><span class="seg">${['EOM', 'PB', 'RUK']
        .map(v => `<button type="button" class="${sub() == v ? 'on' : ''}" data-sdsub="${v}">${v}</button>`)
        .join(
          ''
        )}</span><span class="hint">${md == 'pos' ? 'the SAM within ' + POS_AREA[sub()].toFixed(1) + ' NM of the steerpoint' : X.hts ? 'the HTS must see the radar before the launch' : '<span class="wbad">no HTS pod in the loadout</span>'}</span></div>
      <label class="sdout" title="On: you launch before you go into the ring of the SAM, also when the HARM then covers less. Off: the impact for the protected flights comes first, also when you are inside the ring (red)"><input type="checkbox" data-sdout${st.out ? ' checked' : ''}> Launch outside the rings</label>` +
      (Z.length
        ? Z.map(z => {
            const L = z.launch,
              me = mine(z),
              r = P.rows.find(w => w.id == z.id);
            return `<div class="sdsr${st.sel == z.key ? ' on' : ''}${me ? ' me' : ''}" data-sdrow="${esc(z.key)}"><select class="${me ? 'sdme' : ''}" data-sdseat="${esc(z.key)}" aria-label="Seat for ${esc(z.sam.name)}">${S.map(s => `<option value="${s.i}"${z.seat === s.i ? ' selected' : ''}>${esc(s.label)}</option>`).join('')}</select><span class="sdsn">${esc(z.sam.name)}<em>${esc(nth(z).replace(' · ', ''))}</em></span>${
              md == 'pos'
                ? `<select data-sdref="${esc(z.id)}" aria-label="Steerpoint for ${esc(z.sam.name)}"${r.shots[0] !== z ? ' disabled' : ''}>${refs.map(f => `<option value="${f.n}"${r.ref && r.ref.n == f.n ? ' selected' : ''}>${f.ppt ? 'PPT ' + (f.n - 55) + ' · ' : ''}STPT ${f.n}</option>`).join('')}</select>`
                : '<span class="hint">at the SAM</span>'
            }<span class="mono${me ? ' sdme' : ''}" style="color:${me ? '' : HARM}">L ${hms(L.t)}</span><span class="mono sdimp">◆ ${hms(z.imp)}</span>${!noStpt(z) ? '<span class="sdok">✓</span>' : '<span class="sdw">!</span>'}</div>`;
          }).join('') +
          `<p class="hint wnote">${st.sort == 'az' ? 'Azimuth: the SAMs left of your route to #1' + (X.me.n > 2 ? ' and #3' : '') + ', right of it to #2' + (X.me.n > 2 ? ' and #4' : '') + '; all the HARMs of a SAM to the same aircraft when it can.' : 'Priority: the first HARM of each SAM to the lead, the next to #2…, in the order the SAMs are reached.'} At least ${MIN_GAP_S} s between two launches of one aircraft. A seat${md == 'pos' ? ' or a steerpoint' : ''} chosen in the lists stays. ${P.noLoadout ? 'The loadout has no AGM-88: one shot for each aircraft.' : S.map(s => s.label.split(' ')[0] + ' ' + s.used + '/' + s.harms).join(' · ')}</p>`
        : '<p class="hint">No threat to shoot.</p>');
    q('#sdsh').innerHTML = details();
    q('#sdcv').innerHTML = coverCard();
    q('#sdpr').innerHTML = problems();
    const n = q('#sdnote');
    if (n) n.innerHTML = X.seat != null ? 'Your seat: <b class="sdme">' + esc(seatName(X.seat)) + '</b>' : '';
    const vm = st.view == 'map';
    root.querySelectorAll('[data-sdview]').forEach(b => b.classList.toggle('on', b.dataset.sdview == st.view));
    q('#sdmapw').hidden = !vm;
    if (vm && M) M.map.invalidateSize(); // shown again after the scheme: its size, the view kept
    q('#sdsch').hidden = vm;
    q('[data-sdfit]').style.visibility = vm ? '' : 'hidden'; // hidden but in place: the header keeps its height
    q('[data-sdpf]').style.visibility = vm ? '' : 'hidden'; // hidden but in place: the header keeps its height
    if (vm) q('#sdmleg').innerHTML = mapLegend();
    else q('#sdsch').innerHTML = schemeSvg(schemeModel()) + schemeLegend() + eventsHtml();
  }
  // your flight first in the rings: in how many, how far ahead of the protected flights, in how many with no HARM that protects it
  function ownLine(act) {
    const F = act.filter(r => r.own != null);
    if (!F.length) return '';
    const a = F.map(r => r.t85 - r.own).sort((x, y) => x - y),
      n = F.filter(r => !r.ownBy).length;
    return `<p class="sdtot sdown">Your flight is the first at ${st.k}% in ${F.length} of ${act.length} ring${act.length == 1 ? '' : 's'}, ${mmss(a[a.length >> 1] / 1000)} ahead. ${n ? `<b class="wbad">No HARM protects it</b> in ${n}: fly closer to the package (try it with Package time).` : 'The first HARM there is for you.'}</p>`;
  }
  // the three times of the protected flights inside the rings (ms)
  const three = R => {
    const q = k => R.reduce((a, r) => a + r[k], 0),
      o = { cov: q('covMs'), hit: q('hitMs'), open: q('openMs'), all: 0 };
    o.all = o.cov + o.hit + o.open;
    return o;
  };
  const sw = (c, d, w = 3) =>
    `<svg width="26" height="8" aria-hidden="true"><path d="M0 4H26" stroke="${c}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''}/></svg>`;
  function mapLegend() {
    const c = pal();
    return `<span>${sw(c.plan)}your route (as on the Map page)</span><span>${sw(c.mate)}protected route</span><span>${sw(c.ring, '7 5')}SAM ring · dotted ${st.k}%</span><span>${sw(c.harm)}HARM: launch and shot · yours bright</span><span><b style="color:${IMP}">◆</b> HARM impact</span><span>${sw(HIT, '', 5)}presumed hit</span><span>${sw(GAP, '', 5)}not covered</span><span><b>▲</b> task steerpoint</span>`;
  }
  function schemeLegend() {
    const c = pal();
    return `<div class="wleg"><span>${sw('#fff', '', 3)}the first flight in (it has the priority)</span><span>${SD_COL.MATES.slice(
      0,
      2
    )
      .map(q => sw(q, '', 2))
      .join(
        ''
      )}the other protected flights: → ingress above, ← egress below</span><span><b>▲</b> the task of the first flight in</span><span><svg width="18" height="8" aria-hidden="true"><rect width="18" height="8" fill="${c.ring}" opacity=".45"/></svg>inside a ring · tick ${st.k}% · line: the SAM on</span><span><svg width="18" height="8" aria-hidden="true"><rect width="18" height="8" fill="${HIT}"/></svg>presumed hit</span><span><svg width="18" height="8" aria-hidden="true"><rect width="18" height="8" fill="${GAP}"/></svg>not covered</span><span>${sw(HARM, '', 6)}HARM in the air: covered · L launch</span><span><b style="color:${IMP}">◆</b> HARM impact</span></div>`;
  }
  // the package (one lane): the protected flights that cross a ring, the first one in first (the priority: never a SEAD flight, never yours), each
  // with its role, its route start, its task and its end; a row for each SAM (the time any of them is inside, the SAM on, the first k, not covered,
  // the impacts); a lane for each seat, a row for each launch
  function schemeModel() {
    const Z = P.shots.filter(z => !st.skip[z.id]),
      R = P.rows.filter(r => !st.skip[r.id]),
      firstIn = f => Math.min(...R.flatMap(r => r.iv.filter(v => v[2] == f.key).map(v => v[0]))),
      prot = X.flights
        .filter(f => !f.sead && st.prot[f.key] !== false && R.some(r => r.by.includes(f.name)))
        .map(f => {
          const w = timed(f.f.wps);
          return {
            name: f.name,
            role: f.mission,
            task: P.task[f.key],
            t0: w.length ? w[0].arr : 0,
            t1: w.length ? w[w.length - 1].arr : 0,
            tin: firstIn(f),
          };
        })
        .sort((a, b) => a.tin - b.tin),
      rows = R.map(r => ({
        sam: r.sam.name,
        on: r.on,
        iv: r.iv.map(v => [v[0], v[1]]),
        t85: r.t85,
        gaps: r.gaps.map(g => [g.t0, g.t1]),
        hit: r.hit,
        cov: r.need.flatMap(([a, b]) =>
          r.shots.map(z => [Math.max(a, z.from), Math.min(b, z.cover)]).filter(v => v[1] > v[0])
        ),
        imp: Z.filter(z => z.id == r.id).map(z => z.imp),
      })),
      seats = P.seats.map(s => ({
        label: s.label,
        mine: s.i === X.seat,
        harms: s.harms,
        used: s.used,
        shots: Z.filter(z => z.seat === s.i)
          .sort((a, b) => a.launch.t - b.launch.t)
          .map(z => ({
            sam: z.sam.name + nth(z),
            tl: z.launch.t,
            imp: z.imp,
            tof: Math.round((z.imp - z.launch.t) / 1000),
            cover: z.cover,
            ok: z.launch.ok,
            aim: mode() == 'had' ? 'HAD' : noStpt(z) ? 'NO STPT' : 'STPT ' + z.ref.n,
          })),
      })),
      ts = [];
    rows.forEach(r => r.iv.forEach(v => ts.push(v[0], v[1])));
    prot.forEach(f => f.task && ts.push(f.task.t0, f.task.t1));
    seats.forEach(s => s.shots.forEach(z => ts.push(z.tl, z.imp)));
    const t0 = ts.length ? Math.min(...ts) - 60000 : 0,
      t1 = ts.length ? Math.max(...ts) + 60000 : 1;
    seats.forEach(s => s.shots.forEach(z => (z.cover = Math.min(z.cover, t1))));
    return {
      t0,
      t1,
      pkg: X.me.pkgNo,
      prot,
      rows,
      seats,
      ring: pal().ring,
      mates: SD_COL.MATES,
      dt: dtTxt(),
      dtc: st.dt > 0 ? '#f59e0b' : '#38bdf8',
    };
  }
  // the scheme in SVG: the arrows are kept in the time area with their labels (shortened when a label needs the room)
  function schemeSvg(m) {
    if (!m.rows.length) return '<p class="hint">No shot.</p>';
    const W = 900,
      X0 = 170,
      XR = W - 12,
      TW = XR - X0,
      Xt = t => X0 + ((Math.min(Math.max(t, m.t0), m.t1) - m.t0) / (m.t1 - m.t0)) * TW,
      span = m.t1 - m.t0,
      step = span > 1800000 ? 300000 : span > 900000 ? 120000 : 60000,
      cw = (t, px) => t.length * px * 0.58, // text width, about
      col = i => (i ? m.mates[(i - 1) % m.mates.length] : '#ffffff'),
      n = m.prot.length,
      P0 = m.prot[0],
      o = [];
    let y = 26;
    // the header, the task of the first flight in (a triangle, a dashed line down to its way back)
    o.push(
      `<text x="8" y="${y}" class="sdsl">PACKAGE ${esc(String(m.pkg))}${m.dt ? `<tspan dx="8" fill="${m.dtc}">${m.dt}</tspan>` : ''}</text><text x="8" y="${y + 15}" class="sdss">${n} protected${P0 ? ' · first in: ' + esc(P0.name) : ''}</text>`
    );
    const tkx = P0 && P0.task ? Xt(P0.task.t0) : null;
    y += 30;
    const yIn = y + 8,
      yRows = yIn + n * 13 + 8,
      yOut = yRows + m.rows.length * 26 + 10,
      yEnd = yOut + n * 13;
    if (tkx != null) {
      o.push(`<path d="M${tkx - 10} ${y - 4}l10-18 10 18z" fill="#fff" stroke="#000" stroke-width="1.5"/>`);
      const lab =
          esc(P0.name) +
          ' · STPT ' +
          P0.task.n +
          ' · ' +
          hms(P0.task.t0).slice(0, 5) +
          (P0.task.loiter ? '–' + hms(P0.task.t1).slice(0, 5) : ''),
        right = tkx + 14 + cw(lab, 11.5) < XR;
      // on station: the line runs beside the triangle, the text goes over it
      o.push(
        `<text x="${right ? tkx + 14 : tkx - 14}" y="${y - (P0.task.loiter ? 18 : 8)}" class="sdtk"${right ? '' : ' text-anchor="end"'}>${lab}</text>`
      );
      o.push(`<path d="M${tkx} ${y - 2}V${yOut + 2}" stroke="#fff" stroke-dasharray="3 3" opacity=".7"/>`);
      if (P0.task.loiter)
        o.push(
          `<path d="M${tkx} ${y - 12}H${Xt(P0.task.t1)}" stroke="#fff" stroke-width="3"/><path d="M${Xt(P0.task.t1)} ${y - 2}V${yOut + 2}" stroke="#fff" stroke-dasharray="3 3" opacity=".7"/>`
        );
    }
    // the way in: the others farther (above), the first one in next to the SAMs; the way out: the first one in next to the SAMs, the others below
    m.prot.forEach((f, i) => {
      const c = col(i),
        w = i ? 1.4 : 2.4,
        lab = `${esc(f.name)} <tspan class="sdrole">${esc(f.role)}</tspan>`,
        lw = cw(f.name + ' ' + f.role, 10.5) + 8,
        tA = f.task ? f.task.t0 : f.t1,
        yi = yIn + (n - 1 - i) * 13,
        xa = Math.max(Xt(f.t0), X0 + lw),
        xb = Xt(tA) - 8;
      if (xb > xa + 10)
        o.push(
          `<text x="${xa - 4}" y="${yi + 4}" class="sdar" fill="${c}" text-anchor="end">${lab}</text><path d="M${xa} ${yi}H${xb}" stroke="${c}" stroke-width="${w}"/><path d="M${xb} ${yi}l-7-4v8z" fill="${c}"/>`
        );
      if (i && f.task)
        o.push(`<text x="${xb + 4}" y="${yi + 4}" class="sdar" fill="${c}">${hms(f.task.t0).slice(0, 5)}</text>`);
      if (!f.task) return;
      const yo = yOut + i * 13,
        xc = Xt(f.task.t1) + 8,
        xd = Math.min(Xt(f.t1), XR - lw);
      if (xd > xc + 10)
        o.push(
          `<path d="M${xc} ${yo}H${xd}" stroke="${c}" stroke-width="${w}"/><path d="M${xc} ${yo}l7-4v8z" fill="${c}"/><text x="${xd + 4}" y="${yo + 4}" class="sdar" fill="${c}">${lab}</text>`
        );
    });
    o.push(
      `<text x="8" y="${yIn + ((n - 1) * 13) / 2 + 4}" class="sdss">INGRESS →</text><text x="8" y="${yOut + ((n - 1) * 13) / 2 + 4}" class="sdss">← EGRESS</text>`
    );
    // the SAMs: inside (any protected flight), the SAM on, the first k, not covered, the impacts
    m.rows.forEach((r, i) => {
      const yy = yRows + i * 26;
      o.push(`<text x="${X0 - 8}" y="${yy + 13}" fill="${m.ring}" class="sdsm" text-anchor="end">${esc(r.sam)}</text>`);
      r.on.forEach(([a, b]) =>
        o.push(
          `<path d="M${Xt(a)} ${yy + 20}H${Xt(b)}" stroke="${m.ring}" stroke-width="2" opacity=".5"><title>${esc(r.sam)} on (a flight of the package inside its ring) ${hms(a)}–${hms(b)}</title></path>`
        )
      );
      r.iv.forEach(([a, b]) =>
        o.push(
          `<rect x="${Xt(a)}" y="${yy}" width="${Math.max(2, Xt(b) - Xt(a))}" height="16" rx="2" fill="${m.ring}" fill-opacity=".2" stroke="${m.ring}" stroke-dasharray="5 3"/>`
        )
      );
      r.cov.forEach(([a, b]) =>
        o.push(
          `<rect x="${Xt(a)}" y="${yy}" width="${Math.max(2, Xt(b) - Xt(a))}" height="16" fill="${HARM}" fill-opacity=".75"/>`
        )
      );
      r.hit.forEach(([a, b]) =>
        o.push(
          `<rect x="${Xt(a)}" y="${yy}" width="${Math.max(2, Xt(b) - Xt(a))}" height="16" fill="${HIT}" fill-opacity=".7" stroke="${HIT}"><title>presumed hit ${hms(a)}–${hms(b)}</title></rect>`
        )
      );
      r.gaps.forEach(([a, b]) =>
        o.push(
          `<rect x="${Xt(a)}" y="${yy}" width="${Math.max(2, Xt(b) - Xt(a))}" height="16" fill="${GAP}" fill-opacity=".6" stroke="${GAP}"><title>not covered ${hms(a)}–${hms(b)}</title></rect>`
        )
      );
      o.push(`<path d="M${Xt(r.t85)} ${yy - 3}V${yy + 19}" stroke="${m.ring}" stroke-width="2.5"/>`);
      r.imp.forEach(t =>
        o.push(`<path d="M${Xt(t)} ${yy}l8 8-8 8-8-8z" fill="${IMP}" stroke="#fff" stroke-width="1.1"/>`)
      );
    });
    y = yEnd + 24;
    o.push(`<path d="M6 ${y - 8}H${W - 6}" stroke="#2a3441"/>`);
    // the seats: under the name a row for each launch: its time and time of flight, the bar, and beside the bar the SAM, the impact and the aim (on the
    // right, or on the left when there is no room)
    m.seats.forEach(s => {
      const a = s.mine ? 1 : 0.62,
        rows = Math.max(1, s.shots.length);
      o.push(
        `<text x="8" y="${y + 12}" class="sdsl${s.mine ? ' sdme' : ''}">${esc(s.label)}${s.mine ? ' · YOU' : ''}</text><text x="${X0 - 8}" y="${y + 12}" class="sdss" text-anchor="end">${s.used}/${s.harms == null ? '?' : s.harms}</text>`
      );
      if (!s.shots.length) o.push(`<path d="M${X0} ${y + 26}H${XR}" stroke="#202a36"/>`);
      s.shots.forEach((z, i) => {
        const yy = y + 16 + i * 20,
          xl = Xt(z.tl),
          xi = Xt(z.imp),
          xc = Xt(z.cover),
          tx = `${esc(z.sam)} · ◆ ${hms(z.imp).slice(3)}${z.aim ? ' · ' + esc(z.aim) : ''}${z.ok ? '' : ' · !'}`,
          tr = Math.max(xi + 14, xc + 4) + cw(tx, 11) > XR;
        o.push(
          `<text x="8" y="${yy + 14}" class="sdss${s.mine ? ' sdme' : ''}">L ${hms(z.tl)} · TOF ${z.tof} s</text><path d="M${X0} ${yy + 10}H${XR}" stroke="#202a36"/><g opacity="${a}"><rect x="${xl}" y="${yy + 5}" width="${Math.max(2, xi - xl)}" height="10" rx="2" fill="${HARM}"/><rect x="${xi}" y="${yy + 5}" width="${Math.max(0, xc - xi)}" height="10" fill="${HARM}" fill-opacity=".28"/><text x="${xl - 4}" y="${yy + 14}" text-anchor="end" class="sdsm" fill="${s.mine ? YOU : HARM}">L</text><path d="M${xi} ${yy + 1}l9 9-9 9-9-9z" fill="${IMP}" stroke="#fff" stroke-width="1.2"/></g><text x="${tr ? xl - 16 : Math.max(xi + 14, xc + 4)}" y="${yy + 14}" class="sdss sdlb${s.mine ? ' sdme' : ''}"${tr ? ' text-anchor="end"' : ''}>${tx}</text>`
        );
      });
      y += 16 + rows * 20 + 8;
    });
    // the time scale
    for (let t = Math.ceil(m.t0 / step) * step; t <= m.t1; t += step)
      o.unshift(
        `<path d="M${Xt(t)} 18V${y - 6}" stroke="#202a36"/><text x="${Math.min(Xt(t), W - 20)}" y="12" class="sdss" text-anchor="middle">${hms(t).slice(0, 5)}</text>`
      );
    return `<svg viewBox="0 0 ${W} ${y}" class="sdscv" role="img" aria-label="SEAD scheme"><rect width="${W}" height="${y}" rx="6" fill="#121820"/>${o.join('')}</svg>`;
  }
  // the events of the plan in time order: the launches (yours in green), the impacts (h: the SAM presumed hit from then), the protected flights entering
  // the rings, at k (c 'k'), their tasks, the parts not covered (in the line of the flight that enters the ring, when they begin there)
  function events() {
    const E = [];
    P.rows
      .filter(r => !st.skip[r.id])
      .forEach(r => {
        const g0 = r.gaps.find(g => Math.abs(g.t0 - r.tin) < 1000),
          inTxt = r.flight + ' IN ' + r.sam.name;
        E.push(
          g0 ? { t: r.tin, c: 'gap', s: inTxt + ' · NOT COVERED to ' + hms(g0.t1) } : { t: r.tin, c: 'in', s: inTxt }
        );
        E.push({ t: r.t85, c: 'k', s: r.flight + ' ' + r.sam.name + ' ' + st.k + '%' });
        r.gaps.forEach(g => {
          if (g !== g0)
            E.push({ t: g.t0, c: 'gap', s: r.sam.name + ' NOT COVERED to ' + hms(g.t1) + (g.ing ? ' (ingress)' : '') });
        });
      });
    P.shots
      .filter(z => !st.skip[z.id])
      .forEach(z => {
        E.push({
          t: z.launch.t,
          c: mine(z) ? 'me' : 'harm',
          s:
            seatNo(z.seat) +
            ' LAUNCH ' +
            z.sam.name +
            ' ' +
            mode().toUpperCase() +
            (mode() == 'had' ? '' : noStpt(z) ? ' (NO STPT)' : ' STPT ' + z.ref.n) +
            (z.kind == 'own' ? ' · SELF' : ''),
        });
        const r = P.rows.find(q => q.id == z.id);
        E.push({
          t: z.imp,
          c: 'imp',
          s: '◆ ' + z.sam.name + ' (' + seatNo(z.seat) + ')',
          h: r && r.hit.length && Math.abs(r.hitAt - z.imp) < 1 ? 'PRESUMED HIT' : '',
        });
      });
    X.flights
      .filter(
        f =>
          !f.sead &&
          st.prot[f.key] !== false &&
          P.task[f.key] &&
          P.rows.some(r => !st.skip[r.id] && r.by.includes(f.name))
      )
      .forEach(f => {
        const tk = P.task[f.key];
        E.push({
          t: tk.t0,
          c: 'task',
          s: '▲ ' + f.name + (tk.loiter ? ' ON STATION' : ' TASK') + ' (STPT ' + tk.n + ')',
        });
        if (tk.loiter) E.push({ t: tk.t1, c: 'task', s: '▲ ' + f.name + ' OFF STATION' });
      });
    return E.sort((a, b) => a.t - b.t);
  }
  const eventsHtml = () =>
    `<h3 class="sdevh">Events</h3><div class="sdev">${events()
      .map(
        e =>
          `<div class="e-${e.c}"><span class="mono">${hms(e.t)}</span><span>${esc(e.s)}${e.h ? ` <em>· ${e.h}</em>` : ''}</span></div>`
      )
      .join('')}</div>`;
  const kv = (a, b, c) => `<span>${a}</span><b${c ? ` class="${c}"` : ''}>${b}</b>`;
  function details() {
    const z = shotOf(st.sel);
    if (!z) return '<h3>Shot</h3><p class="hint">Choose a shot.</p>';
    const L = z.launch,
      me = mine(z),
      md = mode();
    let h = `<h3>Shot · <span class="${me ? 'sdme' : ''}">${esc(seatName(z.seat))}</span> · ${esc(z.sam.name)}${esc(nth(z))}</h3>`;
    const th = threatOf(z.sam.code),
      r = P.rows.find(w => w.id == z.id),
      next = r.shots[r.shots.indexOf(z) + 1],
      tb = tabTxt(z.sam.code);
    return (
      h +
      `<div class="kv">${kv('LAUNCH', hms(L.t) + ' · ' + L.from.toFixed(1) + ' NM after STPT ' + L.leg + (L.near ? ' <span class="hint">(moved to the nearest valid launch)</span>' : L.moved ? ' <span class="hint">(' + L.moved + ' s earlier: outside its ring)</span>' : ''), me ? 'sdme' : '')}${kv('TURN TO', h3(toMag(L.brg)) + '° (route ' + h3(toMag(L.hdg)) + '°)')}${kv(
        'MODE',
        md == 'pos'
          ? 'POS ' +
              sub() +
              ' · ' +
              refName(z.ref) +
              (z.ref
                ? z.ref.inArea
                  ? ''
                  : ' <span class="sdw">' + z.ref.d.toFixed(1) + ' NM from the SAM: the values are for its PPT</span>'
                : ' <span class="sdw">no steerpoint</span>')
          : 'HAD · at the SAM' + (X.hts ? '' : ' <span class="wbad">no HTS pod</span>')
      )}${kv('THREAT', (z.sam.code == null ? 'no ALIC' : 'ALIC ' + z.sam.code + (th ? ' ' + esc(th[1]) : '')) + (tb ? ' · ' + tb : z.sam.code != null && deps.dtc.harm() ? ' <span class="wbad">not in a table</span>' : ''))}${kv('RANGE', L.d.toFixed(1) + ' NM · HARM ' + L.rTh.toFixed(1) + ' NM (' + Math.round(L.altFt).toLocaleString('en-US').replace(/,/g, ' ') + ' ft MSL, ' + kcas(L.gsKt, L.altFt) + ' KCAS)', L.ok ? '' : 'wbad')}${kv('FLIGHT TIME', L.tof + ' s')}${kv('IMPACT', hms(z.imp) + ' · ' + impWhy(z, r))}${kv('COVERS', hms(z.from) + ' – ' + hms(z.cover) + (r.hitAt === z.imp ? ', then presumed hit' : '') + (next ? ', then ' + seatNo(next.seat) : ''))}${kv('YOUR MARGIN', (L.margin >= 0 ? '+' : '−') + Math.abs(L.margin).toFixed(1) + ' NM ' + (L.margin >= 0 ? 'outside' : 'INSIDE') + ' its ring' + (L.margin < 0 ? (L.inside ? (z.kind == 'gap' ? ': it covers more than a launch outside' : ': the time of the impact comes first') + ' (to change it: Launch outside the rings)' : ': no earlier launch outside in range, with the SAM on') : L.useless ? ' · <span class="wbad">it covers none of the time the protected flights need</span>' : ''), L.margin < 0 ? 'wbad' : 'sdok')}${kv('OTHER RINGS', L.rings.length ? 'inside ' + L.rings.map(esc).join(', ') : 'clear', L.rings.length ? 'wbad' : 'sdok')}</div>`
    );
  }
  // why the HARM arrives at that time
  function impWhy(z, r) {
    if (z.kind == 'gap') return 'one more hit, ' + MIN_IMPACT_S + ' s or more from the others';
    if (z.kind == 'next') return 'a protected flight in the ring again';
    const own = z.kind == 'own',
      who = own ? 'your flight' : esc(r.flight),
      at = !own && r.deep ? ' at its closest point' : ' at ' + st.k + '% of the ring';
    const d = ((own ? r.own : r.t85) - z.imp) / 1000; // the impact moved (a launch outside the ring, 8 s between two launches)
    return Math.abs(d) < 1.5 ? who + at : mmss(d) + (d > 0 ? ' before ' : ' after ') + who + ' is' + at;
  }
  function coverCard() {
    const z = shotOf(st.sel),
      r = z && P.rows.find(w => w.id == z.id);
    if (!r) return '<h3>Cover</h3><p class="hint">Choose a shot.</p>';
    const g = r.gaps;
    return `<h3>${esc(r.sam.name)} · cover</h3>${r.sam.telar >= 0 ? '<div class="ddtel"><b>⚠ ONE FCR ON EACH TELAR</b> · a HARM silences one launcher (' + r.sam.telar + ' alive): the others keep shooting.</div>' : ''}<div class="kv">${kv('SAM ON', r.on.map(v => hms(v[0]) + '–' + hms(v[1])).join('<br>'))}${kv(esc(r.flight).toUpperCase() + ' INSIDE', hms(r.tin) + ' – ' + hms(r.tout) + ' (' + mmss((r.tout - r.tin) / 1000) + ')')}${r.own != null ? kv('YOUR FLIGHT', 'first at ' + st.k + '%: ' + hms(r.own) + ', ' + mmss((r.t85 - r.own) / 1000) + ' before ' + esc(r.flight) + (r.ownBy ? ' · HARM of ' + seatNo(r.ownBy.seat) + ', impact ' + hms(r.ownBy.imp) : ' · no HARM protects it'), r.ownBy ? 'sdok' : 'wbad') : ''}${r.task ? kv('TASK', 'STPT ' + r.task.n + ' ' + (r.task.loiter ? hms(r.task.t0) + '–' + hms(r.task.t1) : hms(r.task.t0))) : ''}${kv('HARMS', r.shots.length + (r.shots.length ? ': ' + r.shots.map(w => seatNo(w.seat) + ' ' + hms(w.from) + '–' + hms(w.cover)).join('<br>') : ''))}${kv('COVERED', mmss(r.covMs / 1000), r.covMs > 999 ? 'sdcov' : '')}${kv('PRESUMED HIT', r.hitMs > 999 ? 'from ' + hms(r.hitAt) + ' (' + mmss(r.hitMs / 1000) + ')' : r.sam.telar >= 0 ? 'never: one radar on each launcher' : 'no', r.hitMs > 999 ? 'sdhit' : '')}${kv('NOT COVERED', g.length ? g.map(q => hms(q.t0) + '–' + hms(q.t1) + ' (' + mmss((q.t1 - q.t0) / 1000) + (q.ing ? ', ingress' : ', egress') + ')').join('<br>') : 'none', g.length ? 'sdgapt' : 'sdok')}</div>`;
  }
  function problems() {
    const card = (h, a, b, k = 'PROBLEM') =>
        `<div class="wcard sdpb"><h3>${esc(h)}</h3><div class="kv">${kv(k, a, 'sdw')}${kv('FIX', b)}</div></div>`,
      R = P.rows.filter(r => !st.skip[r.id]);
    // the names of the SAMs, the equal ones counted: "SA-2 (S-75) ×3, SA-5 (S-200)"
    const names = L => {
        const n = new Map();
        L.forEach(r => n.set(r.sam.name, (n.get(r.sam.name) || 0) + 1));
        return [...n].map(([t, k]) => t + (k > 1 ? ' ×' + k : '')).join(', ');
      },
      Z = P.shots.filter(z => !st.skip[z.id] && noStpt(z)),
      seats = L => [...new Set(L.map(z => seatNo(z.seat)))].sort().join(', '),
      noShot = R.filter(r => r.noShot),
      noHarm = R.filter(r => r.noHarm);
    return [
      // POS: one card for all the SAMs with no steerpoint in the area of the seeker, a line for each SAM
      Z.length
        ? card(
            'POS · no steerpoint within ' + POS_AREA[sub()].toFixed(1) + ' NM (' + sub() + ')',
            [...new Set(Z.map(z => z.id))]
              .map(id => {
                const L = Z.filter(z => z.id == id),
                  f = L[0].ref;
                return `${esc(L[0].sam.name)} · ${seats(L)}: ${f ? refName(f) + ' at ' + f.d.toFixed(1) + ' NM' : 'no steerpoint'}`;
              })
              .join('<br>'),
            'press Auto PPT: it adds each SAM as a steerpoint. Or choose another steerpoint, PB or HAD',
            'SAM'
          )
        : '',
      noShot.length
        ? card(
            names(noShot),
            'no launch in range, ' + MIN_LAUNCH_NM + ' NM or more away, with the SAM ahead of your 3-9 line',
            'change Package time, or move a steerpoint closer to the SAM'
          )
        : '',
      noHarm.length
        ? card(names(noHarm), 'no HARM left', 'leave out another SAM, or choose a seat that has a HARM')
        : '',
    ].join('');
  }

  // ---- the map (Leaflet lent by the Map page)
  async function ensureMap() {
    const box = root.querySelector('#sdmap');
    if (!box || !deps.attach) return (failed = true);
    const o = await deps.attach(box);
    if (!o) return (failed = true);
    if (!o.map._sdR) {
      o.map.createPane('sdP').style.zIndex = 470;
      o.map._sdR = o.L.canvas({ pane: 'sdP' });
    }
    M = { ...o, WL: o.L.layerGroup().addTo(o.map) };
    fit = !VK.restore(o.map, fitKey); // back from another tab: the view as it was left
  }
  const VK = mapKeep();
  function detachMap(nosave) {
    if (!M) return;
    if (!nosave && M.map.getContainer().clientWidth) VK.save(M.map, fitKey);
    try {
      M.WL.remove();
    } catch (e) {
      /* none */
    }
    M = null;
    try {
      deps.detach();
    } catch (e) {
      /* none */
    }
  }
  function paint(force) {
    if (!X || !X.ok || (st.view != 'map' && !force)) return;
    if (!M) {
      if (!failed && !pend)
        pend = ensureMap().then(() => {
          pend = null;
          if (M) paint();
        });
      return;
    }
    const { L, map, WL } = M,
      RN = map._sdR,
      c = pal(),
      on = k => !!(deps.layerOn && deps.layerOn(k)),
      ll = p => deps.toLL(p.x, p.y),
      all = [];
    WL.clearLayers();
    const line = (pts, o) => L.polyline(pts.map(ll), { renderer: RN, interactive: false, ...o }).addTo(WL);
    // a light map (core/mapink.js): full dark edges, a dark edge for the thin circles, the red of the names lighter in their box
    const lt = lightMap(map),
      he = o => (lt ? 0.9 : o),
      ringTx = lt ? boxInk(c.ring) : c.ring;
    // the labels, kept apart at the end (pr: the most important first), and the marks with no label
    const tags = [],
      marks = [];
    const tag = (p, html, cls, pr, dx = 10) =>
      tags.push({
        pr,
        dx,
        m: L.marker(ll(p), {
          icon: L.divIcon({ className: 'sdtag ' + cls, html, iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
          zIndexOffset: 1200, // over the units, under the labels of the flights
        }).addTo(WL),
      });
    // the routes: drawn here only when the Map page does not show them (its flight plan and package layers)
    X.flights
      .filter(f => !f.sead && st.prot[f.key] !== false)
      .forEach(f => {
        const w = timed(f.f.wps);
        if (w.length < 2) return;
        if (!on('pk')) {
          line(w, { color: c.halo, weight: 6 });
          line(w, { color: c.mate, weight: 3 });
        }
        if (P.rows.some(r => r.by.includes(f.name))) all.push(...w); // the view: the flights that cross a ring
        const tk = P.task[f.key];
        if (tk && P.rows.some(r => !st.skip[r.id] && r.by.includes(f.name)))
          tag(
            { x: tk.x, y: tk.y },
            `<i class="sdtri"></i><span>${esc(f.name)} · STPT ${tk.n} ${tk.loiter ? 'ON STATION ' + hms(tk.t0).slice(0, 5) + '–' + hms(tk.t1).slice(0, 5) : hms(tk.t0).slice(0, 5)}</span>`,
            '',
            2,
            14
          );
      });
    const mw = timed(X.me.f.wps);
    if (mw.length > 1) {
      if (!on('fp')) {
        line(mw, { color: c.halo, weight: 6 });
        line(mw, { color: c.plan, weight: 3 });
      }
      all.push(...mw);
    }
    const md = mode();
    P.rows.forEach(r => {
      const s = r.sam,
        off = !!st.skip[r.id];
      if (!on('se'))
        L.circle(ll(s), {
          renderer: RN,
          radius: s.rng * 1000,
          color: c.ring,
          weight: 2,
          opacity: off ? 0.35 : 0.9,
          dashArray: '8 6',
          fillOpacity: 0.06,
          interactive: false,
        }).addTo(WL);
      L.circle(ll(s), {
        renderer: RN,
        radius: s.rng * 1000 * (st.k / 100),
        color: c.ring,
        weight: lt ? 1.6 : 1.2,
        opacity: off ? 0.3 : 0.8,
        dashArray: '2 5',
        fill: false,
        interactive: false,
      }).addTo(WL);
      tag(
        s,
        `<b class="sdsamt" style="color:${c.ring}">▲</b><span style="color:${ringTx}">${esc(s.name)}</span>`,
        'sdsamm',
        1
      );
      all.push({ x: s.x - s.rng, y: s.y }, { x: s.x + s.rng, y: s.y });
      // POS: the steerpoint and the area the seeker looks at
      if (!off && md == 'pos' && r.ref) {
        const o = {
          renderer: RN,
          radius: POS_AREA[sub()] * KM_NM * 1000,
          color: c.harm,
          weight: 1.2,
          dashArray: '3 4',
          fill: false,
          opacity: r.ref.inArea ? 0.8 : 0.5,
          interactive: false,
        };
        if (lt) L.circle(ll(r.ref), edgeOf(o)).addTo(WL);
        L.circle(ll(r.ref), lt ? coreOf(o) : o).addTo(WL);
      }
    });
    // the parts of the protected routes inside a ring: the SAM presumed hit (grey), not covered (red)
    const pw = X.flights.filter(f => !f.sead && st.prot[f.key] !== false).map(f => timed(f.f.wps));
    const seg = (r, t0, t1, col) =>
      pw.forEach(w =>
        inside(w, r.sam.x, r.sam.y, r.sam.rng).forEach(([a, b]) => {
          const u0 = Math.max(a, t0),
            u1 = Math.min(b, t1);
          if (u1 - u0 < 1000) return;
          const pts = [];
          for (let t = u0; t < u1; t += 5000) pts.push(posAt(w, t));
          pts.push(posAt(w, u1));
          const q = pts.filter(Boolean);
          if (q.length < 2) return;
          line(q, { color: c.halo, weight: 16, opacity: he(0.6) });
          line(q, { color: col, weight: 12 });
        })
      );
    P.rows
      .filter(r => !st.skip[r.id])
      .forEach(r => {
        r.hit.forEach(v => seg(r, v[0], v[1], HIT));
        (r.gaps || []).forEach(g => seg(r, g.t0, g.t1, GAP));
      });
    // your route stays readable on the wide parts
    if (mw.length > 1) {
      if (lt) line(mw, edgeOf({ color: c.plan, weight: 3 }));
      line(mw, { color: c.plan, weight: 3 });
    }
    // the shots: yours bright, the others pale; the impact on the protected route
    const Z = P.shots.filter(z => !st.skip[z.id]),
      fw = Object.fromEntries(X.flights.map(f => [f.key, timed(f.f.wps)]));
    Z.forEach(z => {
      const Lp = z.launch,
        me = mine(z),
        sel = st.sel == z.key,
        a = me || sel ? 1 : 0.55,
        aim = z.aim;
      line([Lp, aim], {
        color: c.halo,
        weight: me ? 6 : 4,
        opacity: he(0.6 * a),
        dashArray: lt && !Lp.ok ? '2 6' : '',
      });
      line([Lp, aim], { color: c.harm, weight: me ? 3.2 : 2, opacity: a, dashArray: Lp.ok ? '' : '2 6' });
      L.circleMarker(ll(Lp), {
        renderer: RN,
        radius: me || sel ? 7 : 5,
        fillColor: c.harm,
        fillOpacity: a,
        color: sel ? '#fff' : '#000',
        weight: 2,
        interactive: false,
      }).addTo(WL);
      tag(
        Lp,
        `<span class="${me ? 'sdme' : ''}" style="${me ? '' : 'color:' + c.harm + ';opacity:' + (a < 1 ? 0.85 : 1)}">${seatNo(z.seat)} L ${hms(Lp.t).slice(3)} ${md.toUpperCase()}</span>`,
        'sdl',
        me ? 0 : 3
      );
      const r = P.rows.find(w => w.id == z.id),
        p = impAt(z, r, mw, fw);
      if (p)
        marks.push({
          r: 8,
          m: L.marker(ll(p), {
            icon: L.divIcon({ className: 'sdtag sdimp', html: '<i class="sdimpm"></i>', iconSize: [0, 0] }),
            interactive: false,
            keyboard: false,
          }).addTo(WL),
        });
    });
    // the labels do not cover each other: placed now, and again when the map moves (the Map page moves its own labels then), as long as this drawing is on it
    tags.sort((a, b) => a.pr - b.pr);
    const place = () => (map.hasLayer(WL) ? keepApart(map, tags, marks) : map.off('moveend', place));
    if (map._sdPlace) map.off('moveend', map._sdPlace);
    map._sdPlace = place;
    map.on('moveend', place);
    if (fit && all.length) {
      fit = false;
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(all.map(ll)), { padding: [30, 30], maxZoom: 10, animate: false });
    }
    place();
  }
  async function draw(rebuild) {
    if (!shown) return;
    if (!H && deps.harm) {
      try {
        H = await deps.harm();
      } catch (e) {
        H = null;
      }
      if (!shown) return;
    }
    const was = X && X.ok;
    compute();
    const fk = X && X.ok ? X.me.key : ''; // another flight: the map fits again
    if (fk !== fitKey) {
      fitKey = fk;
      fit = true;
    }
    if (rebuild || !root.querySelector('.sdg') !== !(X && X.ok) || was !== (X && X.ok)) {
      detachMap();
      failed = false;
      pend = null;
      build();
    }
    fill();
    paint();
    // the A-G block of the ROE of the flight: the MAGNUM calls
    if (X && X.ok && P && deps.roeAg)
      try {
        deps.roeAg({ kind: 'SEAD' });
      } catch (e) {
        /* no flight */
      }
  }

  // ---- the buttons
  function wire() {
    acts.onclick = e => root.onclick && root.onclick(e); // the buttons at the top (outside the page) work as the page's
    const q = s => root.querySelector(s);
    root.onclick = e => {
      const c = s => e.target.closest && e.target.closest(s);
      if (c('select, input')) return;
      const set = (k, v) => {
        st[k] = v;
        save();
        return draw(false);
      };
      const so = c('[data-sdsort]');
      if (so) return set('sort', so.dataset.sdsort);
      const mo = c('[data-sdmode]');
      if (mo) return set('mode', mo.dataset.sdmode);
      const sb = c('[data-sdsub]');
      if (sb) return set('sub', sb.dataset.sdsub);
      const vw = c('[data-sdview]');
      if (vw) {
        if (st.view == vw.dataset.sdview) return;
        st.view = vw.dataset.sdview;
        save();
        return draw(false);
      }
      const rw = c('[data-sdrow]');
      if (rw) return set('sel', rw.dataset.sdrow);
      const sm = c('[data-sdsam]');
      if (sm) {
        const z = P.shots.find(w => w.id == sm.dataset.sdsam);
        if (z) return set('sel', z.key);
        return;
      }
      if (c('[data-sdfit]')) {
        fit = true;
        return paint();
      }
      if (c('[data-sdtab]')) return tables();
      if (c('[data-sdppt]')) return ppt();
    };
    root.onchange = e => {
      const t = e.target,
        d = t.dataset || {};
      if (d.sdprot) {
        st.prot[d.sdprot] = t.checked;
      } else if (d.sdskip) {
        if (t.checked) delete st.skip[d.sdskip];
        else st.skip[d.sdskip] = true;
      } else if (d.sdout != null) st.out = t.checked;
      else if (d.sdseat) st.seat[d.sdseat] = +t.value;
      else if (d.sdref) st.ref[d.sdref] = +t.value;
      else if (d.sdk != null) st.k = +t.value;
      else if (d.sddt != null) st.dt = +t.value;
      else return;
      save();
      draw(false);
    };
    // the first impact: the plan follows the slider while it moves
    root.oninput = e => {
      const d = e.target.dataset || {};
      if (d.sdk != null) st.k = +e.target.value;
      else if (d.sddt != null) st.dt = +e.target.value;
      else return;
      draw(false);
    };
    const po = q('[data-sdpf]');
    if (po) {
      const LAB = ['Map filters', 'No filters', 'Plan', 'Plan + PPT'];
      po.onclick = () => {
        const m = deps.cyclePlan ? deps.cyclePlan() : 0;
        po.textContent = LAB[m];
        paint();
      };
      po.textContent = LAB[deps.planMode ? deps.planMode() : 0];
    }
  }
  const myShots = () => (P ? P.shots.filter(z => !st.skip[z.id] && (X.seat == null || z.seat === X.seat)) : []);
  // HARM tables: nothing is written without asking; a threat already in a table is fine where it is
  async function tables() {
    const T = deps.dtc.harm();
    if (!T) return deps.toast('Open a DTC with a HARM section first: the tables are in it.', true);
    const R = [
        ...new Map(
          myShots()
            .filter(z => z.sam.code != null)
            .map(z => [z.sam.code, z])
        ).values(),
      ],
      miss = R.filter(z => !inTables(z.sam.code).length);
    if (!R.length) return deps.toast('No threat with an ALIC for your seat.', true);
    if (!miss.length)
      return deps.toast(
        'All your threats are in the HARM tables: ' + R.map(z => z.sam.name + ' ' + tabTxt(z.sam.code)).join(', ') + '.'
      );
    const free = [];
    T.forEach((row, t) => row.forEach((c, n) => (!c || isNaN(c)) && free.push([t, n])));
    const plan = miss.map((z, i) => ({ z, at: free[i] || null }));
    const need = plan.filter(q => !q.at);
    let txt =
      'Your threats not in the HARM tables: ' +
      miss.map(z => z.sam.name + ' (ALIC ' + z.sam.code + ')').join(', ') +
      '.\n\n' +
      plan
        .filter(q => q.at)
        .map(q => q.z.sam.name + ' → table ' + (q.at[0] + 1) + ', slot ' + (q.at[1] + 1) + ' (free)')
        .join('\n');
    // no free slot: the last slots of the tables are offered, the threats that are not of this mission first
    if (need.length) {
      const used = new Set(P.shots.map(z => z.sam.code)),
        rep = [];
      for (let t = 2; t >= 0 && rep.length < need.length; t--)
        for (let n = 4; n >= 0 && rep.length < need.length; n--)
          if (!used.has(T[t][n]) && !rep.some(q => q[0] == t && q[1] == n)) rep.push([t, n]);
      need.forEach((q, i) => (q.at = rep[i] || null));
      txt +=
        (txt.endsWith('\n\n') ? '' : '\n') +
        need
          .filter(q => q.at)
          .map(q => {
            const o = threatOf(T[q.at[0]][q.at[1]]);
            return (
              q.z.sam.name +
              ' → table ' +
              (q.at[0] + 1) +
              ', slot ' +
              (q.at[1] + 1) +
              ' (replaces ' +
              (o ? o[1] : T[q.at[0]][q.at[1]]) +
              ')'
            );
          })
          .join('\n');
    }
    if (!(await deps.confirm(txt + '\n\nWrite them into the HARM tables of the DTC?'))) return;
    plan.filter(q => q.at).forEach(q => deps.dtc.setHarm(q.at[0], q.at[1], q.z.sam.code));
    deps.toast(plan.filter(q => q.at).length + ' threats written into the HARM tables.');
    draw(false);
  }
  async function ppt() {
    const R = [...new Map(myShots().map(z => [z.id, z])).values()];
    if (!R.length) return deps.toast('No threat for your seat.', true);
    const m = await deps.ppt(R.map(z => ({ x: z.sam.x, y: z.sam.y, rng: z.sam.rng, name: z.sam.name })));
    if (m && m.msg) deps.toast(m.msg, !!m.bad);
    draw(false);
  }

  // ---- the Kneeboard cards: with the map or with the scheme
  // the package time is not the one of the plan: how much the times change when your flight moves and the package does not
  const lateTxt = () => mmss(st.dt) + (st.dt < 0 ? ' later' : ' earlier'),
    noteTxt = () => (st.dt ? 'If only your flight moves, all times are ' + lateTxt() : '');
  function cardData() {
    const Z = P.shots.filter(z => !st.skip[z.id]),
      md = mode();
    return {
      title: X.me.name + ' · ' + X.me.n + '× ' + X.me.ac,
      pkg: 'PACKAGE ' + X.me.pkgNo + (X.me.tot ? ' · TOT ' + X.me.tot : '') + (st.dt ? ' · ' + dtTxt() : ''),
      seat: X.seat,
      seatName: X.seat != null ? seatName(X.seat) : '',
      k: st.k,
      mode: md.toUpperCase() + (md == 'pos' ? ' ' + sub() : ''),
      prot: X.flights
        .filter(f => !f.sead && st.prot[f.key] !== false && P.rows.some(r => r.by.includes(f.name)))
        .map(f => f.name),
      shots: Z.map(z => ({
        seat: z.seat,
        mine: mine(z),
        seatNo: seatNo(z.seat),
        sam: z.sam.name + nth(z, 'SELF'),
        code: z.sam.code,
        tab: tabTxt(z.sam.code),
        telar: z.sam.telar >= 0,
        ref: md != 'pos' ? 'AT THE SAM' : noStpt(z) ? 'NO STPT' : refName(z.ref),
        tl: hms(z.launch.t),
        imp: hms(z.imp),
        at: z.launch.from.toFixed(1) + ' NM AFTER STPT ' + z.launch.leg,
        brg: h3(toMag(z.launch.brg)),
        d: z.launch.d,
        tof: z.launch.tof,
        ok: !noStpt(z),
        why: noStpt(z) ? 'ADD THE SAM AS A PPT' : '',
      })),
      t3: (t => ({ cov: mmss(t.cov / 1000), hit: mmss(t.hit / 1000), open: mmss(t.open / 1000), bad: t.open > 999 }))(
        three(P.rows.filter(r => !st.skip[r.id]))
      ),
      gaps: P.rows
        .filter(r => !st.skip[r.id] && r.gaps.length)
        .map(r => r.sam.name + ' ' + r.gaps.map(g => hms(g.t0).slice(0, 5) + '–' + hms(g.t1).slice(0, 5)).join(', ')),
      sm: schemeModel(),
      ev: events().map(e => ({ t: hms(e.t), c: e.c, s: e.s, h: e.h || '' })),
      note: noteTxt(),
      px: null,
    };
  }
  // the map for the card: the lent map fitted to the plan, a picture of it, the points in its pixels
  // the map for the card. With the scheme shown, the map is opened out of sight for the picture (with the view it was left in) and closed again
  async function snapPlan(AR = 1520 / 900) {
    if (!deps.snap) return null;
    const off = st.view != 'map',
      w = root.querySelector('#sdmapw');
    if (off && w) {
      w.hidden = false;
      w.classList.add('ddoff');
    }
    try {
      if (pend) await pend; // the map is being opened for the page
      let keep = !!M; // the map open: the card takes the view of the preview (its centre and zoom)
      if (!M) {
        failed = false;
        await ensureMap();
        if (!M) return null;
        keep = !fit; // opened again with the view it was left in
      }
      M.map.invalidateSize();
      paint(true);
      return await snapNow(AR, keep);
    } finally {
      if (off && w) {
        w.classList.remove('ddoff');
        w.hidden = true;
        detachMap(true);
        failed = false;
        pend = null;
      }
    }
  }
  async function snapNow(AR, keep) {
    const { L, map, WL } = M,
      ll = p => deps.toLL(p.x, p.y),
      prot = X.flights.filter(f => !f.sead && st.prot[f.key] !== false && P.rows.some(r => r.by.includes(f.name))),
      mw = timed(X.me.f.wps),
      R = P.rows.filter(r => !st.skip[r.id]),
      Z = P.shots.filter(z => !st.skip[z.id]),
      pts = [
        ...prot.flatMap(f => timed(f.f.wps)),
        ...mw,
        ...R.flatMap(r => [
          { x: r.sam.x - r.sam.rng, y: r.sam.y },
          { x: r.sam.x + r.sam.rng, y: r.sam.y },
        ]),
      ];
    if (!pts.length) return null;
    const el = map.getContainer(),
      cw = el.clientWidth,
      ch = el.clientHeight,
      bw = Math.min(cw, ch * AR),
      bh = bw / AR,
      ox = (cw - bw) / 2,
      oy = (ch - bh) / 2,
      c0 = map.getCenter(),
      z0 = map.getZoom();
    WL.remove();
    try {
      if (!keep)
        map.fitBounds(L.latLngBounds(pts.map(ll)), {
          paddingTopLeft: [ox + 20, oy + 20],
          paddingBottomRight: [ox + 20, oy + 20],
          animate: false,
        });
      await new Promise(r => setTimeout(r, keep ? 600 : 1200));
      const shotP = await deps.snap(2);
      if (!shotP) return null;
      const k = shotP.canvas.width / cw,
        px = p => {
          const q = map.latLngToContainerPoint(ll(p));
          return [(q.x - ox) * k, (q.y - oy) * k];
        },
        kmPx = Math.hypot(...[0, 1].map(i => px({ x: pts[0].x + 1, y: pts[0].y })[i] - px(pts[0])[i])),
        crop = document.createElement('canvas'),
        fw = Object.fromEntries(X.flights.map(f => [f.key, timed(f.f.wps)]));
      crop.width = Math.round(bw * k);
      crop.height = Math.round(bh * k);
      crop.getContext('2d').drawImage(shotP.canvas, -ox * k, -oy * k);
      return {
        img: crop,
        coast: shotP.coast,
        ...pictureNames(map, k, ox, oy), // the labels of the card keep off the ones in the picture
        pal: pal(),
        prot: prot.map(f => fw[f.key].map(px)),
        me: mw.map(px),
        tasks: prot.filter(f => P.task[f.key]).map(f => ({ p: px(P.task[f.key]), n: P.task[f.key].n, name: f.name })),
        sams: R.map(r => ({ c: px(r.sam), r: r.sam.rng * kmPx, name: r.sam.name })),
        segs: [
          ...R.flatMap(r => r.hit.map(v => [r, v[0], v[1], HIT])),
          ...R.flatMap(r => r.gaps.map(g => [r, g.t0, g.t1, GAP])),
        ].flatMap(([r, t0, t1, c]) =>
          prot.flatMap(f =>
            inside(fw[f.key], r.sam.x, r.sam.y, r.sam.rng)
              .map(([a, b]) => [Math.max(a, t0), Math.min(b, t1)])
              .filter(v => v[1] - v[0] > 1000)
              .map(([a, b]) => {
                const pts = [];
                for (let t = a; t < b; t += 5000) pts.push(posAt(fw[f.key], t));
                pts.push(posAt(fw[f.key], b));
                return { c, p: pts.filter(Boolean).map(px) };
              })
          )
        ),
        shots: Z.map(z => {
          const r = P.rows.find(w => w.id == z.id),
            ip = impAt(z, r, mw, fw);
          return {
            l: px(z.launch),
            a: px(z.aim),
            imp: ip ? px(ip) : null,
            mine: mine(z),
            ok: z.launch.ok,
            t: seatNo(z.seat) + ' L ' + hms(z.launch.t).slice(3),
          };
        }),
        nm: kmPx * KM_NM,
        k: st.k / 100,
      };
    } catch (e) {
      return null;
    } finally {
      WL.addTo(map);
      map.setView(c0, z0, { animate: false });
    }
  }
  const KINDS = [
    ['combo', 'Smart mission'],
    ['smart', 'Smart'],
    ['map', 'With the map'],
    ['sch', 'With the scheme'],
  ];
  // the Smart SEAD card (core/smartsead.js): the key numbers, the timeline of the SAMs, the plan, the launches
  function smartData() {
    const Z = P.shots.filter(z => !st.skip[z.id]),
      lt = z => z.launch.t,
      R = P.rows.filter(r => !st.skip[r.id]),
      T3 = three(R),
      ls = Z.map(lt).sort((a, b) => a - b),
      T = [...R.flatMap(r => r.on.flat()), ...ls, ...Z.map(z => z.imp)],
      prot = X.flights.filter(f => !f.sead && st.prot[f.key] !== false),
      pm = s => hms(s).slice(0, 5),
      nm = z => samShort(z.sam.name),
      samW = Math.max(6, ...Z.map(z => nm(z).length));
    return {
      title: 'SEAD · ' + mode().toUpperCase() + (st.dt ? ' · ' + dtTxt().toUpperCase() : ''),
      right: String(X.me.name).toUpperCase() + ' · PKG ' + X.me.pkgNo,
      key: [
        ['1ST L', ls.length ? pm(ls[0]) : '--'],
        ['LAST L', ls.length ? pm(ls[ls.length - 1]) : '--'],
        ['HARM', String(Z.length)],
        ['MODE', mode().toUpperCase()],
        ['1ST IMP', Z.length ? pm(Math.min(...Z.map(z => z.imp))) : '--'],
        ['COVERED', mmss(T3.cov / 1000)],
        ['PRES. HIT', mmss(T3.hit / 1000)],
        ['OPEN', mmss(T3.open / 1000), T3.open > 999],
      ],
      t0: Math.min(...T) - 30000,
      t1: Math.max(...T) + 30000,
      note: noteTxt(),
      samW,
      rows: R.map(r => ({
        name: samShort(r.sam.name),
        on: r.on,
        cover: r.shots.filter(z => !st.skip[z.id]).map(z => [z.from, z.cover]), // from the launch, the SAM on
        gaps: r.gaps.map(g => [g.t0, g.t1]),
        hit: r.hit,
        marks: r.shots
          .filter(z => !st.skip[z.id])
          .map(z => ({
            t: lt(z),
            label: '#' + (z.seat + 1) + ' ' + pm(lt(z)),
            mine: X.seat != null && z.seat == X.seat,
          })),
      })),
      plan: {
        sams: R.map(r => ({ x: r.sam.x, y: r.sam.y, r: r.sam.rng, name: samShort(r.sam.name) })),
        prot: prot.map(f => f.f.wps.map(w => ({ x: w.x, y: w.y }))),
        me: X.me.f.wps.map(w => ({ x: w.x, y: w.y })),
        shots: Z.map(z => ({
          x: z.launch.x,
          y: z.launch.y,
          sx: z.sam.x,
          sy: z.sam.y,
          label: '#' + (z.seat + 1) + ' ' + pm(z.launch.t),
        })),
        legend:
          'black: ' +
          String(X.me.name).toUpperCase() +
          ' · grey: ' +
          prot.map(f => String(f.name).toUpperCase()).join(', '),
      },
      table: Z.slice()
        .sort((a, b) => lt(a) - lt(b))
        .map(z => {
          const L = z.launch;
          return [
            '#' +
              (z.seat + 1) +
              '    ' +
              hms(lt(z)) +
              '  ' +
              nm(z).padEnd(samW) +
              ' ' +
              h3(toMag(L.brg)) +
              '°' +
              '  ' +
              String(Math.round(L.d)).padStart(2) +
              'NM' +
              ' ' +
              pm(z.imp) +
              (z.kind == 'own' ? '  SELF' : ''),
            false,
            X.seat != null && z.seat == X.seat,
          ];
        }),
      last: 'PROTECTS ' + prot.map(f => String(f.name).toUpperCase()).join(', '),
    };
  }
  // the combined Smart card: this page's numbers and drawing over the target SAM, the weather over it and the ROE / SOP (COMBO: the base, read before)
  let COMBO = null;
  async function comboLoad() {
    try {
      COMBO = deps.combo ? await deps.combo() : null;
    } catch (e) {
      COMBO = null;
    }
  }
  function comboData() {
    const D = smartData(),
      B = COMBO || {},
      cruise = Math.max(0, ...X.me.f.wps.map(w => Math.abs(w.z || 0) * 10)),
      fl = kft(Math.round(cruise / 1000) * 1000),
      W = B.wx ? wxAtTarget(B.wx, cruise || 20000) : null,
      check = !W
        ? null
        : W.base == null
          ? { label: 'NO CLOUD OVER THE TARGET \u2713' }
          : cruise > W.top
            ? { label: fl + ' ABOVE THE TOPS ' + Math.round(W.top / 100) * 100 + ' \u2713' }
            : cruise < W.base
              ? { label: fl + ' UNDER THE BASE ' + Math.round(W.base / 100) * 100 }
              : { label: fl + ' IN CLOUD', bad: true };
    return {
      title: 'MISSION · SEAD',
      right: D.right,
      key: D.key,
      mod: {
        kind: 'sead',
        sead: D,
        line:
          D.key[2][1] + ' HARM ' + mode().toUpperCase() + ' · ' + fl + ' · ' + D.last.replace(/^PROTECTS/, 'protects'),
      },
      sam: D.rows.length
        ? {
            name: D.rows[0].name + ' · ' + D.plan.sams.length + ' SAMS',
            text: D.plan.sams.map(z => z.name + ' ' + Math.round(z.r / 1.852) + ' NM').slice(0, 2),
          }
        : null,
      wx: W,
      windLabel: 'WIND ' + fl,
      check,
      roe: B.roe || null,
      last: [D.last || '', ''],
    };
  }
  function drawCard(D, kind) {
    const c = document.createElement('canvas');
    c.width = SDC_W;
    c.height = SDC_H;
    if (kind == 'combo') drawSmartCombined(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), comboData());
    else if (kind == 'smart') drawSmartSead(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), smartData());
    else drawSeadCard(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), D, kind);
    return c;
  }
  async function addCard(btn) {
    if (!deps.kbAdd || !P) return;
    btn.disabled = true;
    let D;
    try {
      D = cardData();
      if (!D.shots.length) throw new Error('no shot to put on the card');
      const B = cardBox(D);
      D.px = await busyRun('Preparing the SEAD cards…', () => snapPlan(B.w / B.h)); // the loading bar of the map while the picture is taken
    } catch (e) {
      btn.disabled = false;
      return deps.toast('SEAD card: ' + ((e && e.message) || e), true);
    }
    btn.disabled = false;
    await comboLoad();
    const C = Object.fromEntries(KINDS.map(([k]) => [k, drawCard(D, k)])),
      on = {};
    let pre = ['map'];
    try {
      const v = JSON.parse(localStorage.getItem('seadcardkinds') || 'null');
      if (Array.isArray(v) && v.length) pre = v.filter(k => C[k]);
    } catch (e) {
      /* none */
    }
    pre.forEach(k => (on[k] = true));
    const d = document.createElement('dialog');
    d.className = 'tgdlg';
    d.innerHTML = `<h3>Add SEAD cards to the Kneeboard</h3><p class="hint">Both have your shots and the table of the flight; one has the map, the other the scheme and the events. The cards go into the free slots of the Kneeboard; when there is no free slot, among the unused cards.</p><div class="tgcards"></div><div class="tgbar"><span class="hint tgn"></span><span class="tgsp"></span><button type="button" class="btn g" data-a="no">Cancel</button><button type="button" class="btn" data-a="ok">Add</button></div>`;
    document.body.append(d);
    const cnt = () => {
      const n = KINDS.filter(([k]) => on[k]).length,
        b = d.querySelector('[data-a=ok]');
      b.textContent = n ? `Add ${n} card${n > 1 ? 's' : ''}` : 'Add';
      b.classList.toggle('nil', !n);
    };
    KINDS.forEach(([k, l]) => {
      const it = document.createElement('button');
      it.type = 'button';
      it.className = 'tgcard' + (on[k] ? ' on' : '');
      it.dataset.kind = k;
      const th = document.createElement('canvas');
      th.width = 300;
      th.height = 450;
      th.getContext('2d').drawImage(C[k], 0, 0, 300, 450);
      it.append(th);
      const sp = document.createElement('span');
      sp.textContent = l;
      it.append(sp);
      it.onclick = () => {
        on[k] = !on[k];
        it.classList.toggle('on', on[k]);
        cnt();
      };
      d.querySelector('.tgcards').append(it);
    });
    cnt();
    const close = () => {
      d.close();
      setTimeout(() => d.remove(), 200);
    };
    pickAll(d); // Select all / none
    d.querySelector('[data-a=no]').onclick = close;
    d.addEventListener('cancel', e => {
      e.preventDefault();
      close();
    });
    d.querySelector('[data-a=ok]').onclick = async () => {
      const L = KINDS.filter(([k]) => on[k]);
      if (!L.length) return;
      try {
        localStorage.setItem('seadcardkinds', JSON.stringify(L.map(x => x[0])));
      } catch (e) {
        /* none */
      }
      close();
      const out = [];
      for (const [k] of L) {
        const blob = await new Promise(r => C[k].toBlob(r, 'image/png'));
        if (!blob) continue;
        // the card in the other look too (light / dark), so that the kneeboard can switch it later
        const alt = await new Promise(r => otherLook(() => drawCard(D, k)).toBlob(r, 'image/png'));
        const at = await deps.kbAdd(
          blob,
          (k == 'combo' ? 'Smart · Mission · ' : k == 'smart' ? 'Smart · SEAD · ' : 'SEAD · ') +
            X.me.name +
            (k == 'sch' ? ' · scheme' : ''),
          alt,
          cardDark()
        );
        out.push(at ? 'the ' + at.side + ' column, card ' + (at.row + 1) : 'among the unused cards');
      }
      deps.toast('SEAD card' + (out.length > 1 ? 's' : '') + ' added to the Kneeboard: ' + out.join('; ') + '.');
    };
    d.showModal();
  }

  // every card of this page, in both looks, for Add all cards of the Kneeboard: [{name, label, c, alt, dark}] (none when there is nothing to plan)
  async function allCards() {
    compute();
    if (!P) return [];
    const D = cardData();
    if (!D.shots.length) return [];
    const B = cardBox(D);
    D.px = await snapPlan(B.w / B.h);
    await comboLoad();
    return KINDS.map(([k, l]) => ({
      name:
        (k == 'combo' ? 'Smart · Mission · ' : k == 'smart' ? 'Smart · SEAD · ' : 'SEAD · ') +
        X.me.name +
        (k == 'sch' ? ' · scheme' : ''),
      label: 'SEAD · ' + l,
      c: drawCard(D, k),
      alt: otherLook(() => drawCard(D, k)),
      dark: cardDark(),
    }));
  }
  return {
    canCard: () => !!P,
    root,
    acts: () => acts,
    allCards,
    addCard: b => addCard(b), // Add card of the Weapons tabs
    // shown again (the A-G page draws its tab again at many changes): the page and its map stay, so the zoom chosen stays
    render: () => {
      shown = true;
      draw(false);
    },
    refresh: () => {
      if (shown) draw(false);
    },
    leave: () => {
      shown = false;
      detachMap();
    },
    // the SEAD flight chosen: the page is the one to show (else Single shot)
    usable: () => {
      const c = deps.ctx();
      return !!(c && c.ok);
    },
    // the drawing of the page on the Map page (its Display > SEAD/DEAD switch): the same layers, in the group given, without moving the view; false: nothing to draw
    overlay: async o => {
      if (!H && deps.harm) {
        try {
          H = await deps.harm();
        } catch (e) {
          H = null;
        }
      }
      compute();
      if (!X || !X.ok) return false;
      if (!o.map._sdR) {
        o.map.createPane('sdP').style.zIndex = 470;
        o.map._sdR = o.L.canvas({ pane: 'sdP' });
      }
      const m0 = M,
        f0 = fit;
      M = { ...o, ov: true };
      fit = false;
      try {
        paint(true);
      } finally {
        M = m0;
        fit = f0;
      }
      return true;
    },
    state: () => st,
    setState: o => {
      if (o && typeof o == 'object') {
        st = { ...st, ...o };
        norm();
        save();
        if (shown) draw(true);
      }
    },
    // for the tests
    plan: () => P,
    events: () => (P ? events() : []),
    card: () => (P ? cardData() : null),
    cardCanvas: async kind => {
      if (!P) return null;
      const D = cardData(),
        B = cardBox(D);
      if (kind != 'sch') D.px = await snapPlan(B.w / B.h);
      const c = drawCard(D, kind || 'map');
      c.dataset.px = D.px ? '1' : '';
      return c;
    },
    reloadHarm: () => {
      H = null;
    },
    // the tests give a made-up package and missile (no campaign, no BMS files)
    _test: o => {
      if (o.ctx) deps.ctx = o.ctx;
      if (o.harm) {
        deps.harm = o.harm;
        H = null;
      }
    },
  };
}
