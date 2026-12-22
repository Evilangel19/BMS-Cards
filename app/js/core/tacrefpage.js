// Docs > TacRef: the encyclopedia of Falcon BMS (the TacRef of the game) with the RWR of each threat on four receivers and its sound.
// deps: esc, src() -> null (not the desktop app) | '' (no BMS folder) | {key, tacref: [paths of TacRefDB.xml], objects (folder of
//       Falcon4_*.xml), radar (Data\Sim\Radar), sounds (Data\Sounds), art (Data\Art\TacRData)}, listDir(path), readBytes(path), join(a, b)
// The files are read once when the tab opens (then kept while the BMS folder and the theater stay the same); a picture and a sound
// are read when they are needed. Rules and data: bmsdata/tacref.js, core/rwrscope.js.
import {
  parseTacRef,
  parseSoundTable,
  parseRadarDat,
  buildRwr,
  CATS,
  SUBS,
  catOf,
  factsOf,
  bmsValues,
  gameTables,
  campaignVehicles,
  battalion,
  searchText,
} from '../bmsdata/tacref.js';
import { decodeTga } from '../bmsdata/tga.js';
import { flagSvg } from './flags.js';
import { teamName } from './ato.js';
import { RWR_TYPES, scopeSvg, soundPlan, SHORT_S, GAP_MS, RECYCLE_MS } from './rwrscope.js';

// the receiver chosen, and the last one of the list (all but the ALR-56M, that has its own button): remembered
const RWR_KEY = 'bmstrrwr',
  RWR2_KEY = 'bmstrrwr2',
  MAIN = RWR_TYPES[0][0],
  OTHERS = RWR_TYPES.slice(1),
  rwrName = v => (RWR_TYPES.find(r => r[0] == v) || RWR_TYPES[0])[1];
// the symbols of the categories (24 x 24, the line of the tabs of the program); the sub-categories have none: too many
const ICON = {
  8100: '<path d="M12 2.5c.9 0 1.4 1.4 1.4 3.2v3.6l7.6 4.6v2.2l-7.6-2.3v4.4l2.4 1.8v1.7L12 20.6l-3.8 1.1V20l2.4-1.8v-4.4L3 16.1v-2.2l7.6-4.6V5.7c0-1.8.5-3.2 1.4-3.2z"/>',
  8200: '<g transform="translate(0 -2.5)"><rect x="2.5" y="13" width="19" height="6.5" rx="3.2"/><path d="M6 13l1.5-4.5h7L16 13M14.8 10h7"/><path d="M6.5 16.2h.01M12 16.2h.01M17.5 16.2h.01"/></g>',
  8300: '<g transform="translate(0 -1)"><path d="M2.5 14.5h19l-2.7 5H5.5zM6 14.5V11h11v3.5M9 11V7.5h4.5V11M11.2 7.5v-4"/></g>',
  8400: '<path d="M20.5 3.5c-3 0-5 1-6.8 2.8L6 14l4 4 7.7-7.7c1.8-1.8 2.8-3.8 2.8-6.8zM8 12l-4 1 1.5 2.5M12 16l-1 4-2.5-1.5M13.5 6.5L10 6l-1.5 2.5M17.5 10.5L18 14l-2.5 1.5"/>',
  8500: '<path d="M12 21.5c-2.6-2.2-3.8-4.8-3.8-7.7 0-2.6 1.3-4.6 2.3-6.3h3c1 1.7 2.3 3.7 2.3 6.3 0 2.9-1.2 5.5-3.8 7.7zM10.5 7.5L7.5 5V2.5h9V5l-3 2.5M12 2.5v5"/>',
  8600: '<path d="M2 14.5c2.5-3 5-4 8-4h5c3 0 5.2 1.5 7 4-1.8 2.5-4 4-7 4h-5c-3 0-5.5-1-8-4zM9 10.5V6h6v4.5M5 6h14"/>',
};
const icon = c => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[c] || ''}</svg>`;
const readKey = (k, list, def) => {
  try {
    const v = localStorage.getItem(k);
    return list.some(r => r[0] == v) ? v : def;
  } catch (e) {
    return def;
  }
};
const saveKey = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch (e) {
    /* no storage: not remembered */
  }
};
const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>',
  STOP =
    '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1" fill="currentColor"/></svg>';
const dec = (b, enc = 'latin1') => new TextDecoder(enc).decode(b);

export function createTacRefPage(deps) {
  const { esc } = deps;
  let root = null,
    D = null, // {key, E: entries, W: Map index -> rwr, pics: Map lower name -> path, twi: Map lower 'twi\x.ogg' -> path, err}
    loading = null,
    cur = null,
    cat = 8100,
    sub = 8110,
    Q = '',
    drawn = null, // the campaign of the labels on the screen
    RM = 0,
    RT = readKey(RWR_KEY, RWR_TYPES, MAIN),
    RT2 = RT != MAIN ? RT : readKey(RWR2_KEY, OTHERS, '69');
  const PICS = new Map(), // picture name -> data URL ('' = none)
    SNDS = new Map(); // sound path -> blob URL
  const $ = id => root && root.querySelector('#' + id);

  // ---- reading the files
  async function load(s) {
    const out = { key: s.key, E: [], W: new Map(), T: gameTables({}), pics: new Map(), twi: new Map(), err: '' };
    let txt = null;
    for (const p of s.tacref) {
      try {
        txt = dec(await deps.readBytes(p)); // ISO-8859-1
        break;
      } catch (e) {
        /* next place */
      }
    }
    if (txt == null) {
      out.err = 'TacRefDB.xml was not found in Data\\TerrData of the BMS folder.';
      return out;
    }
    out.E = parseTacRef(txt);
    const list = async p => {
      try {
        return (await deps.listDir(p)) || [];
      } catch (e) {
        return [];
      }
    };
    const read = async p => {
      try {
        return dec(await deps.readBytes(p));
      } catch (e) {
        return '';
      }
    };
    // the pictures and the sounds by their name in lower case (the sound table writes "Twi\sa6.ogg", the file is "Sa6.ogg")
    for (const f of await list(s.art)) if (!f.isDirectory) out.pics.set(f.name.toLowerCase(), deps.join(s.art, f.name));
    const twiDir = deps.join(s.sounds, 'Twi');
    for (const f of await list(twiDir)) {
      if (f.isDirectory) {
        const sd = deps.join(twiDir, f.name);
        for (const g of await list(sd))
          if (!g.isDirectory) out.twi.set(('twi\\' + f.name + '\\' + g.name).toLowerCase(), deps.join(sd, g.name));
      } else out.twi.set(('twi\\' + f.name).toLowerCase(), deps.join(twiDir, f.name));
    }
    const [vcd, rcd, ucd, wcd, tp] = await Promise.all([
      read(deps.join(s.objects, 'Falcon4_VCD.xml')),
      read(deps.join(s.objects, 'Falcon4_RCD.xml')),
      read(deps.join(s.objects, 'Falcon4_UCD.xml')),
      read(deps.join(s.objects, 'Falcon4_WCD.xml')),
      read(deps.join(s.sounds, 'F4SndTbl.textproto')),
    ]);
    const snd = parseSoundTable(tp || (await read(deps.join(s.sounds, 'F4SndTbl.txt'))));
    const files = (await list(s.radar)).filter(f => !f.isDirectory && /\.dat$/i.test(f.name)),
      dats = [];
    for (let i = 0; i < files.length; i += 24)
      dats.push(
        ...(await Promise.all(
          files.slice(i, i + 24).map(async f => parseRadarDat(await read(deps.join(s.radar, f.name))))
        ))
      );
    out.T = gameTables({ vcd, rcd, ucd, wcd });
    if (vcd && rcd) out.W = buildRwr(out.E, { vcd, rcd, ucd, dats, snd });
    return out;
  }
  function ensure() {
    const s = deps.src();
    if (!s || (D && D.key == s.key) || loading) return;
    loading = load(s)
      .catch(e => ({
        key: s.key,
        E: [],
        W: new Map(),
        T: gameTables({}),
        pics: new Map(),
        twi: new Map(),
        err: String((e && e.message) || e),
      }))
      .then(d => {
        D = d;
        loading = null;
        PICS.clear();
        stopSnd();
        for (const u of SNDS.values()) URL.revokeObjectURL(u);
        SNDS.clear();
        if (!cur || !D.E.includes(cur)) {
          cur = D.E.find(e => /^F-16CM Block 50/.test(e.n)) || D.E[0] || null;
          if (cur) {
            cat = catOf(cur);
            sub = cur.c;
          }
        }
        draw();
      });
  }

  // ---- the sound of the RWR: the tone of the mode; on Launch the launch tone once on top, then the recycle tone every 10 s
  let AU = null,
    ACX = null, // one AudioContext for the gapless loops
    timers = [];
  function stopSnd() {
    (AU || []).forEach(a => {
      a.onended = null;
      a.pause();
    });
    AU = null;
    timers.forEach(clearTimeout);
    timers = [];
    const b = $('trplay');
    if (b) {
      b.innerHTML = PLAY;
      b.classList.remove('on');
      b.title = 'Play the RWR sound of the mode';
    }
  }
  async function url(rel) {
    if (!rel || !D) return '';
    if (SNDS.has(rel)) return SNDS.get(rel);
    const p = D.twi.get(rel.toLowerCase());
    if (!p) return '';
    try {
      const u = URL.createObjectURL(new Blob([await deps.readBytes(p)], { type: 'audio/ogg' }));
      SNDS.set(rel, u);
      return u;
    } catch (e) {
      return '';
    }
  }
  async function play() {
    if (AU) return stopSnd();
    const w = cur && D.W.get(cur.i),
      cm = w && w.m[RM],
      plan = soundPlan(cm, RT, w && w.k);
    if (!plan) return;
    const mine = (AU = []); // a click on Stop while the files are read: this run ends
    const [tu, lu, ru, ou] = await Promise.all([url(plan.tone), url(plan.launch), url(plan.recycle), url(plan.over)]);
    if (AU !== mine) return;
    if (!tu) {
      AU = null;
      deps.toast && deps.toast('The sound file of this mode was not found in Data\\Sounds\\Twi.');
      return;
    }
    // tracking and launch: a loop with no gap (Web Audio). The loop of an <audio> element adds a short silence at each turn, and a short
    // tone (SA-19 2s6.ogg: 0.05 s; SA-8, SA-15) then sounds slow (user, 2026-12-21)
    const loop = async u => {
      try {
        const ac = (ACX = ACX || new AudioContext()),
          buf = await ac.decodeAudioData(await (await fetch(u)).arrayBuffer());
        if (AU !== mine) return;
        if (ac.state == 'suspended') await ac.resume();
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(ac.destination);
        src.start();
        AU.push({ pause: () => src.stop() });
      } catch (e) {
        if (AU !== mine) return;
        const t = new Audio(u);
        t.loop = true;
        AU.push(t);
        t.play().catch(() => {});
      }
    };
    if (plan.once) {
      const t = new Audio(tu);
      AU.push(t);
      t.onended = () => {
        if (AU === mine) stopSnd(); // the button goes back to play
      };
      t.play().catch(() => {});
    } else if (!plan.gap) {
      await loop(tu);
      // the missile tone on the radar tone (an aircraft with active radar missiles only, at launch)
      if (ou && AU === mine) await loop(ou);
      if (AU !== mine) return;
    } else {
      const t = new Audio(tu);
      AU.push(t);
      t.onended = () => {
        if (AU !== mine) return;
        if (t.duration >= SHORT_S) t.play().catch(() => {});
        else
          timers.push(
            setTimeout(() => {
              if (AU === mine) t.play().catch(() => {});
            }, GAP_MS)
          );
      };
      t.play().catch(() => {});
    }
    const one = u => {
      if (!u || AU !== mine) return;
      const a = new Audio(u);
      AU.push(a);
      a.play().catch(() => {});
    };
    one(lu);
    if (ru) {
      const again = () => {
        if (AU !== mine) return;
        one(ru);
        timers.push(setTimeout(again, RECYCLE_MS));
      };
      timers.push(setTimeout(again, RECYCLE_MS));
    }
    const b = $('trplay');
    if (b) {
      b.innerHTML = STOP;
      b.classList.add('on');
      b.title = 'Stop the sound';
    }
  }

  // ---- the campaign that is open: its vehicles have a label in the list
  let CP = { C: null, me: null, D: null, S: new Map() },
    BK = null; // the unit of the map that opened the entry: {n: its name, go: back to it}
  function camp() {
    const c = (deps.campaign && deps.campaign()) || { C: null, me: null };
    if (CP.C !== c.C || CP.me !== c.me || CP.D !== D)
      CP = { C: c.C, me: c.me, D, S: c.C && D ? campaignVehicles(c.C, c.me, D.T.units) : new Map() };
    return CP;
  }

  // ---- the page
  const hit = e => !Q || e._q.includes(Q);
  function navHtml() {
    const cats = Object.keys(CATS)
      .map(Number)
      .map(
        c =>
          `<button type="button" data-c="${c}" class="${c == cat && !Q ? 'on' : ''}">${icon(c)}${CATS[c]}<small>${D.E.filter(e => catOf(e) == c).length}</small></button>`
      )
      .join('');
    const subs = Q
      ? `<button type="button" class="on">Results for “${esc(Q)}” in all the categories</button>`
      : [...new Set(D.E.filter(e => catOf(e) == cat).map(e => e.c))]
          .sort()
          .map(
            s =>
              `<button type="button" data-s="${s}" class="${s == sub ? 'on' : ''}">${SUBS[s] || s}<small>${D.E.filter(e => e.c == s).length}</small></button>`
          )
          .join('');
    return [cats, subs];
  }
  function drawNav() {
    const [c, s] = navHtml();
    $('trcats').innerHTML = c;
    $('trsubs').innerHTML = s;
    const L = D.E.filter(e => (Q ? hit(e) : e.c == sub));
    const l = $('tritems'),
      S = (drawn = camp()).S,
      flags = ct =>
        S.get(ct)
          .map(t => flagSvg(teamName(CP.C.D, t)))
          .join('');
    l.innerHTML = L.length
      ? L.map(
          e =>
            `<button type="button" class="dcf${e == cur ? ' on' : ''}" data-i="${e.i}"><span>${esc(e.n)}</span>${S.has(e.ct) ? flags(e.ct) + '<small class="trcp">Campaign</small>' : ''}</button>`
        ).join('')
      : '<p class="hint">No entry matches.</p>';
  }
  // the ALR-56M, then the other receiver with the arrow that opens the list
  const typeHtml = () =>
    `<button type="button" class="trrb${RT == MAIN ? ' on' : ''}" data-r="${MAIN}">${rwrName(MAIN)}</button><div class="trrs${RT != MAIN ? ' on' : ''}"><button type="button" class="trrb" data-r="${RT2}">${rwrName(RT2)}</button><button type="button" class="trrb trra" id="trmore" aria-label="Other RWR" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button></div><div class="trmenu" id="trmenu" role="menu" hidden>${OTHERS.map(r => `<button type="button" role="menuitem" data-pick="${r[0]}" class="${r[0] == RT2 ? 'on' : ''}">${r[1]}</button>`).join('')}</div>`;
  function menu(open) {
    const m = $('trmenu');
    if (!m) return;
    m.hidden = !open;
    $('trmore').setAttribute('aria-expanded', open);
  }
  function pickRwr(v) {
    stopSnd();
    RT = v;
    saveKey(RWR_KEY, RT);
    if (RT != MAIN) saveKey(RWR2_KEY, (RT2 = RT));
    $('trtype').innerHTML = typeHtml();
    drawScope();
  }
  function rwrHtml(e) {
    const w = D.W.get(e.i);
    if (!w) return '';
    const msg = {
      ir: 'Infrared guidance: nothing on the RWR.',
      sarh: 'Semi-active radar: the RWR shows the aircraft that launches it.',
      fcr: 'The missile has no radar. It uses the FCR of the battery.',
      none: 'No radar: nothing on the RWR.',
      opt: 'Optical tracking: nothing on the RWR.',
    }[w.k];
    if (msg) return `<div class="wcard trrwr"><h3>RWR</h3><div class="hint">${msg}</div></div>`;
    // a radar with no tone in the game (A-4, Su-17): the name of the radar only (user, 2026-12-21)
    if (!w.m.length)
      return `<div class="wcard trrwr"><h3>RWR</h3><div class="hint">Radar: ${esc(w.rad)}. The RWR has no tone for this radar.</div></div>`;
    return `<div class="wcard trrwr"><h3>RWR</h3>
      <div class="trtype" id="trtype">${typeHtml()}</div>
      <div class="trscope"><svg viewBox="0 0 160 160" id="trscope" role="img" aria-label="RWR scope"></svg><div class="trmodes" id="trmodes">${w.m
        .map(
          (m, j) => `<button type="button" data-m="${j}" class="btn g${j == RM ? ' on' : ''}">${esc(m.label)}</button>`
        )
        .join('')}</div></div>
      <div class="trfoot"><div class="trnotes"><div class="hint trbrev" id="trbrev"></div><div class="hint" id="trnote"></div>${w.note ? '<div class="hint">' + esc(w.note) + '</div>' : ''}${w.irl ? '<div class="hint">IR missiles: no launch warning on the RWR.</div>' : ''}</div><button type="button" class="trsnd" id="trplay" title="Play the RWR sound of the mode">${PLAY}</button></div></div>`;
  }
  function drawScope() {
    const g = $('trscope'),
      w = cur && D.W.get(cur.i);
    if (!g || !w || !w.m.length) return;
    const s = scopeSvg(cur.n, w, RM, RT);
    g.innerHTML = s.svg;
    $('trnote').textContent = s.note;
    $('trbrev').textContent = s.brevity ? 'Brevity: ' + s.brevity : '';
    const b = $('trplay');
    if (b) b.disabled = !soundPlan(w.m[RM], RT, w.k);
  }
  async function picture(e) {
    const k = String(e.p || '').toLowerCase(),
      box = $('trpic');
    if (!box) return;
    let u = PICS.get(k);
    if (u === undefined) {
      u = '';
      const p = D.pics.get(k + '.tga');
      if (p)
        try {
          const im = decodeTga(await deps.readBytes(p));
          if (im) {
            const c = document.createElement('canvas');
            c.width = im.width;
            c.height = im.height;
            c.getContext('2d').putImageData(new ImageData(im.data, im.width, im.height), 0, 0);
            u = c.toDataURL('image/png');
          }
        } catch (er) {
          u = '';
        }
      PICS.set(k, u);
    }
    if (cur !== e || !box.isConnected) return;
    box.innerHTML = u ? `<img src="${u}" alt="${esc(e.n)}">` : '<span class="hint">No picture</span>';
  }
  function drawEntry() {
    stopSnd();
    const h = $('trhero'),
      e = cur;
    if (!e) {
      h.innerHTML = '<div class="dcemp">Pick an entry on the left.</div>';
      return;
    }
    const fx = factsOf(e),
      kv = [...fx, ...bmsValues(e, D.T, fx)],
      rw = rwrHtml(e);
    const spec = e.s
      .map(([t, L]) => {
        const rows = [],
          fr = [];
        for (const l of L) {
          const m = l.match(/^([^:]{2,40}):\s*(.*)$/);
          if (m) {
            if (m[2]) rows.push(m);
          } else if (l) fr.push(l);
        }
        if (!rows.length && !fr.length) return '';
        return `<div class="trsec"><h4>${esc(t)}</h4>${rows.length ? `<table>${rows.map(m => `<tr><td>${esc(m[1])}</td><td>${esc(m[2])}</td></tr>`).join('')}</table>` : ''}${fr.length ? `<p>${esc(fr.join('\n'))}</p>` : ''}</div>`;
      })
      .join('');
    h.innerHTML = `<div class="dctb"><b>${esc(e.n)}</b><span class="hint">${CATS[catOf(e)]} › ${SUBS[e.c] || ''}</span>${BK ? `<button type="button" class="btn g gn trbk" id="trback">‹ ${esc(BK.n)}</button>` : ''}</div>
      <div class="trbody">
        <div class="trpic" id="trpic"></div>
        <div class="trmid${rw ? '' : ' norwr'}"><div class="trkv">${kv.map(f => `<div><span>${esc(f[0])}</span><b title="${esc(f[1])}">${esc(f[1])}</b></div>`).join('')}</div>${rw}</div>
        ${spec ? `<div class="wcard"><h3>Specifications</h3><div class="trspec">${spec}</div></div>` : ''}
        ${e.d ? `<div class="wcard"><h3>History</h3><p class="trdesc">${esc(e.d)}</p></div>` : ''}
      </div>`;
    drawScope();
    picture(e);
  }
  function draw() {
    if (!root) return;
    const s = deps.src();
    if (s === null || s === '' || !D || D.err || !D.E.length) {
      root.innerHTML = `<div class="trw"><div class="dcvv trmsg"><p class="hint">${
        s === null
          ? 'The TacRef is read from your Falcon BMS installation: only in the desktop app.'
          : s === ''
            ? 'Set the Falcon BMS folder in Settings first.'
            : D && D.err
              ? esc(D.err)
              : 'Reading the TacRef…'
      }</p></div></div>`;
      return;
    }
    if (!$('trhero')) {
      root.innerHTML = `<div class="trw"><div class="trnav"><div class="dseg" id="trcats"></div><div class="dseg" id="trsubs"></div></div>
        <div class="trg"><aside class="dcl"><input id="trq" type="search" placeholder="Search all the TacRef…" autocomplete="off" value="${esc(Q)}"><div class="dcls" id="tritems"></div></aside><div class="dcvv" id="trhero"></div></div></div>`;
      wire();
    }
    for (const e of D.E) if (e._q == null) e._q = searchText(e);
    drawNav();
    drawEntry();
  }
  function wire() {
    $('trcats').onclick = ev => {
      const b = ev.target.closest('button[data-c]');
      if (!b) return;
      cat = +b.dataset.c;
      Q = '';
      $('trq').value = '';
      sub = Math.min(...D.E.filter(e => catOf(e) == cat).map(e => e.c));
      drawNav();
      $('tritems').scrollTop = 0;
    };
    $('trsubs').onclick = ev => {
      const b = ev.target.closest('button[data-s]');
      if (!b) return;
      sub = +b.dataset.s;
      drawNav();
      $('tritems').scrollTop = 0;
    };
    $('tritems').onclick = ev => {
      const b = ev.target.closest('[data-i]');
      if (!b) return;
      cur = D.E[+b.dataset.i];
      RM = 0;
      if (!Q) {
        cat = catOf(cur);
        sub = cur.c;
      }
      $('tritems')
        .querySelectorAll('.dcf')
        .forEach(x => x.classList.toggle('on', x == b));
      drawEntry();
    };
    $('trq').oninput = ev => {
      Q = ev.target.value.trim().toLowerCase();
      if (!Q && cur) {
        cat = catOf(cur);
        sub = cur.c;
      }
      drawNav();
    };
    // the list of the receivers closes with Esc and with a click on the rest of the tab
    root.onkeydown = ev => {
      const m = $('trmenu');
      if (ev.key == 'Escape' && m && !m.hidden) {
        menu(false);
        $('trmore').focus();
      }
    };
    root.onclick = ev => {
      if (!ev.target.closest('#trhero')) menu(false);
    };
    $('trhero').onclick = ev => {
      const m = ev.target.closest('#trmodes button[data-m]'),
        r = ev.target.closest('#trtype [data-r], #trtype [data-pick]');
      if (ev.target.closest('#trmore')) return menu($('trmenu').hidden);
      if (!ev.target.closest('#trmenu')) menu(false);
      if (ev.target.closest('#trplay')) return play();
      if (ev.target.closest('#trback')) return BK && BK.go();
      if (m) {
        stopSnd();
        RM = +m.dataset.m;
        $('trmodes')
          .querySelectorAll('button')
          .forEach(x => x.classList.toggle('on', x == m));
        drawScope();
      } else if (r) {
        pickRwr(r.dataset.r || r.dataset.pick);
      }
    };
  }
  return {
    // el: the container of the tab; drawn again only when the data changes
    render(el) {
      if (root !== el) {
        root = el;
        root.innerHTML = '';
      }
      const s = deps.src();
      if (!(D && s && D.key == s.key && $('trhero')))
        draw(); // the page shown again as it was: not drawn again
      else if (camp() !== drawn) drawNav(); // another campaign: its labels
      ensure();
    },
    hide() {
      stopSnd();
      BK = null;
      const b = $('trback');
      if (b) b.remove();
    },
    // a unit on the map: its vehicles; L: [[Falcon4_UCD number, roster of the save]], more than one for a brigade: [{n: name, i: entry or -1, left, all}]
    async vehicles(L) {
      ensure();
      await loading;
      if (!D || D.err) return [];
      const sum = new Map();
      for (const [cls, roster] of L)
        for (const r of battalion(D.T, cls, roster)) {
          const s = sum.get(r.ct);
          if (s) {
            s.left += r.left;
            s.all += r.all;
          } else sum.set(r.ct, r);
        }
      return [...sum.values()].map(({ ct, left, all }) => {
        const e = D.E.find(x => x.ct == ct),
          v = D.T.V.get(ct);
        return { n: e ? e.n : ((v && v.match(/<Name>([^<]*)</)) || [])[1] || '?', i: e ? e.i : -1, left, all };
      });
    },
    // back: {n, go}: the button next to the name that goes back to the unit on the map
    open(i, back) {
      const e = D && D.E.find(x => x.i == i);
      if (!e) return;
      cur = e;
      cat = catOf(e);
      sub = e.c;
      Q = '';
      BK = back || null;
      if (!$('trhero')) return; // drawn when the tab shows
      $('trq').value = '';
      drawNav();
      drawEntry();
    },
    refresh() {
      D = null;
      if (root) root.innerHTML = '';
    },
    state: () => ({ cur: cur && cur.n, cat, sub, RT, RM, playing: !!AU, n: D ? D.E.length : 0, rwr: D ? D.W.size : 0 }),
  };
}
