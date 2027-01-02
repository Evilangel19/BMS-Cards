// Performance page: turn and energy (Ps), cruise and range, take-off and landing, from the BMS aircraft tables (bmsdata/acperf.js, maths in airperf.js).
// deps: {root, esc, aircraft: {list() -> [names], get(name) -> Promise<perf data | null>}, loadout() -> {ac, gw, fuel, drag, label} | null, runway?(),
//   aar?: the AAR page (core/aarpage.js), drawn under the AAR tab }
import * as P from './airperf.js';
import { resolveAcName } from '../bmsdata/bmsdata.js';
import { fuelPlan, climbAltitude, climbScheduleOf } from './fuelplan.js';
import { isStovl } from './flight.js';
import { rollTrim } from './trim.js';
import { mslHtml } from './airspeed.js';

const MODES = [
  ['field', 'Take-off & landing'],
  ['cruise', 'Cruise & range'],
  ['turn', 'Turn & energy'],
  ['plan', 'Fuel plan'],
  ['aar', 'AAR'],
];
const fmt = (v, d = 0) =>
  Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/,/g, ' ');
const SL = {
  fuel: ['Fuel', ' lb', 0, 40000, 100],
  stores: ['Stores', ' lb', 0, 20000, 100],
  di: ['Drag index', '', 0, 300, 1],
  isa: ['Temperature', ' °C ISA', -40, 40, 1],
  alt: ['Altitude', ' ft', 0, 55000, 500],
  g: ['Ps at', ' g', 1, 9, 0.5],
  reserve: ['Reserve', ' lb', 0, 8000, 100],
  mach: ['Mach', '', 0.3, 2, 0.01],
  lres: ['Landing reserve', ' lb', 500, 4000, 100],
  jok: ['Joker above bingo', ' lb', 0, 2000, 100],
  imch: ['IMC holding', ' min', 0, 30, 1],
  imca: ['IMC alternate', ' lb', 0, 4000, 100],
  ohalt: ['Overhead altitude', ' ft', 500, 5000, 100],
  ohspd: ['Overhead speed', ' KCAS', 200, 450, 10],
  elev: ['Field elevation', ' ft', -500, 9000, 100],
  hw: ['Headwind', ' kt', -20, 40, 1],
  slope: ['Slope', ' %', -3, 3, 0.1],
  lfuel: ['Landing fuel', ' lb', 0, 20000, 100],
};
const DEF = {
  mode: 'field',
  ac: 'F-16CM-50',
  fuel: 7162,
  stores: 0,
  di: 0,
  isa: 0,
  alt: 15000,
  g: 1,
  ps: 'ab',
  reserve: 1500,
  mach: 0,
  elev: 0,
  hw: 0,
  slope: 0,
  power: 'ab',
  lfuel: 2500,
  rwy: 0,
  lres: 1500,
  jok: 1000,
  imch: 10,
  imca: 1000,
  ohalt: 1500,
  ohspd: 300,
  lmode: 'ovhd',
  lstores: 'on',
};

export function createPerfPage(deps) {
  const esc = deps.esc,
    KEY = 'pfstate1';
  let st = { ...DEF };
  try {
    const o = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (o) st = { ...st, ...o };
  } catch (e) {
    /* none */
  }
  const save = () => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) {
      /* none */
    }
  };
  let note = '',
    ac = null,
    loading = '',
    names = [],
    tried = false,
    ready = false,
    lastSig = '',
    noData = ''; // noData: the aircraft that has no file (do not ask again)

  // Values of the flight chosen in the Datacard (field elevation, headwind on its runway, temperature against ISA): they drive the page until a slider is moved by hand
  const ov = new Set(),
    AUTO = ['elev', 'hw', 'isa'];
  const env = () => (deps.env && deps.env.get()) || null;
  const isAuto = f => {
    const e = AUTO.includes(f) && env();
    return !!(e && e[f] != null && !ov.has(f));
  };
  const V = f => {
    if (!isAuto(f)) return st[f];
    const r = SL[f] || [0, 0, -1e9, 1e9];
    return Math.min(r[3], Math.max(r[2], Math.round(env()[f])));
  };
  // the most fuel the aircraft takes: its internal fuel (its FM file) and the drop tanks of the load of the datacard (st.tank); the Fuel and Landing fuel
  // sliders are red above it
  const fuelMax = () => (ac ? ac.af.fuelLb + (st.tank || 0) : Infinity);
  const overMax = (f, v) => ((f == 'fuel' || f == 'lfuel') && +v > fuelMax()) || (f == 'lres' && lowRes(v));
  const maxLab = (f, v) =>
    f == 'lres'
      ? lowRes(v)
        ? ' · min ' + fmt(fuelRefs().min)
        : ''
      : overMax(f, v)
        ? ' · max ' + fmt(fuelMax()) + (st.tank ? '' : ' (internal: no tanks known)')
        : '';
  // the fuel levels at the landing field: normal recovery fuel, Minimum Fuel (declared at this or less), Emergency Fuel (this or less). Other aircraft: none known.
  // F-16 (1.4.0-beta.84): AFMAN 11-2F-16 V3 (16 April 2026) §3.33.3, §3.33.4.1-2: Blocks 10-32 1 000 / 800 / 600 lb, Blocks 40 and higher 1 200 / 1 000 / 800 lb.
  // F-15 (1.4.0-beta.85): A-D, AFMAN 11-2F-15 V3 (25 November 2020) §3.21.3, §3.21.4.1-2: 2 000 / 1 200 / 800 lb; F-15E and its family (F-15I, F-15K),
  // AFMAN 11-2F-15E V3 §3.19.2, §3.19.3.1-2: 2 500 / 1 900 / 800 lb.
  const fuelRefs = () => {
    const n = (ac && ac.name) || st.ac || '',
      m = /^F-16\D*-(\d+)/.exec(n);
    if (m) {
      const hi = +m[1] >= 40;
      return { recovery: hi ? 1200 : 1000, min: hi ? 1000 : 800, emergency: hi ? 800 : 600 };
    }
    if (/^F-15[EIK]/.test(n)) return { recovery: 2500, min: 1900, emergency: 800 };
    if (/^F-15/.test(n)) return { recovery: 2000, min: 1200, emergency: 800 };
    return null;
  };
  // the Landing reserve slider is red under the Minimum Fuel: the plan would land with less than the fuel that makes the pilot declare it
  const lowRes = v => {
    const r = fuelRefs();
    return !!r && +v < r.min;
  };
  const slider = f => {
    const [l, , a, b, s] = SL[f],
      v = f == 'mach' && !st.mach ? '' : V(f);
    return `<div class="slr${overMax(f, v) ? ' bad' : ''}"><label>${l}<span data-max="${f}">${maxLab(f, v)}</span>${isAuto(f) ? ' <small class="hint" title="From the flight chosen in the Datacard: move the slider to set your own value">auto</small>' : ''}</label><input type="range" min="${a}" max="${b}" step="${s}" value="${v === '' ? 0.8 : v}" data-sl="${f}"><em data-em="${f}">${emHtml(f, v === '' ? bestMach() : v)}</em></div>`;
  };
  const fmtV = (f, v) =>
    f == 'mach' ? (+v).toFixed(2) : f == 'g' ? (+v).toFixed(1) : f == 'slope' ? (+v).toFixed(1) : fmt(v);
  // the value beside a slider; the altitudes over the sea say it
  const emHtml = (f, v) =>
    f == 'alt' || f == 'elev'
      ? mslHtml(fmtV(f, v) + SL[f][1])
      : fmtV(f, v) + SL[f][1] + (f == 'ohalt' ? '<small>AGL</small>' : ''); // over the field: the datacard adds its elevation
  const seg = (f, opts, c) =>
    `<span class="seg">${opts.map(([v, l]) => `<button type="button" class="${String(c) === String(v) ? 'on' : ''}" data-set="${f}" data-v="${v}">${l}</button>`).join('')}</span>`;
  const tile = (a, b, s) =>
    `<div class="tile"><span>${a}</span><b>${b}</b>${s ? `<small class="hint">${s}</small>` : ''}</div>`;
  const rwMan = () => {
      const r = deps.runway && deps.runway.get();
      return r ? r.man || 0 : st.rwy || 0;
    },
    rwAuto = () => {
      const r = deps.runway && deps.runway.get();
      return (r && r.auto) || 0;
    };
  const rwHint = () => {
    const r = deps.runway && deps.runway.get();
    if (!r) return 'to compare';
    return (
      esc(r.name) +
      (r.man
        ? ' · typed by you (empty = the game files)'
        : r.auto
          ? ' · from the game files (' + fmt(r.auto) + ' × ' + fmt(r.wid) + ' ft), type a length to override'
          : ' · no size from the game files (' + (r.info || '?') + ')') +
      ' · for the refusal speed'
    );
  };
  // the base of the flight is a ship: catapult and arresting wire, no runway to compare the distances with
  const isShip = () => {
    const r = deps.runway && deps.runway.get();
    return !!(r && r.ship);
  };
  const shipKindNow = () => {
    const r = deps.runway && deps.runway.get();
    return r && r.ship ? r.kind || 'deck' : '';
  };
  // a STOVL aircraft takes off with a short roll: on a ship the deck length is its runway
  const stovl = () => isStovl(st.ac);
  const runwayFt = () => {
    const r = deps.runway && deps.runway.get();
    return r ? (r.ship && !stovl() ? 0 : r.ft || 0) : st.rwy || 0;
  };
  // an aircraft without afterburner has only the military power: no choice to offer
  const noAb = () => !!(ac && ac.hasAb === false);
  // the take-off power is the one of the Datacard (TO Spec) when the program gives it (deps.toPower, 1.4.0-beta.83)
  const pwr = () => (noAb() ? 'mil' : deps.toPower ? deps.toPower.get() : st.power);
  const fuelCol = () => (deps.fuelCol ? deps.fuelCol.get() : st.fuelcol || 'min');
  const psm = () => (noAb() ? 'mil' : st.ps);
  const shipNote = () => {
    const k = shipKindNow();
    if (!k) return '';
    if (stovl())
      return '<p class="hint wnote"><b>Ship</b>: a STOVL aircraft takes off with a short roll on the deck, compared here with the length of the deck; the landing is a vertical one, which is not modelled: the roll above is only an estimate of a rolling landing. The touchdown speed is an estimate too.</p>';
    return `<p class="hint wnote"><b>Ship</b>: ${k == 'catobar' ? 'the take-off is a catapult launch' : k == 'stobar' ? 'the take-off is a roll on the deck and the ski-jump ramp' : 'the take-off is made from the deck'}${k == 'deck' ? '' : ' and the landing is arrested by the wire'}, so the distances are not compared with a runway. The approach speed is the figure that counts (an estimate).</p>`;
  };
  const envNote = () => {
    const e = env();
    if (!e) return '';
    const w = e.wind
      ? ' · wind ' +
        String(Math.round(e.wind.hdg) % 360 || 360).padStart(3, '0') +
        '/' +
        Math.round(e.wind.spd) +
        ' kt on runway ' +
        esc(e.rwy || '?')
      : ' · no weather for this flight';
    return `<p class="hint wnote" data-envnote>Auto: ${esc(e.name)}${e.ship ? ' · ship deck, about 60 ft above the sea (assumed)' : ''}${w}${ov.size ? ' · <a href="#" data-envreset style="color:#ff5d5d">use the flight values again</a>' : ''}</p>`;
  };
  const aarOn = () => st.mode == 'aar' && !!deps.aar;
  const empty = () => (ac ? ac.af.emptyLb : 0);
  const gw = () => empty() + st.fuel + st.stores;
  const base = () => ({ W: gw(), dIsa: V('isa'), di: st.di });
  let bestM = 0.8;
  const bestMach = () => bestM;

  async function pick(name, reset) {
    loading = name;
    draw(false);
    let d = null;
    try {
      d = await deps.aircraft.get(name);
    } catch (e) {
      d = null;
    }
    if (loading != name) return;
    loading = '';
    if (d) {
      ac = d;
      st.ac = name;
      noData = '';
      if (reset) {
        st.fuel = d.af.fuelLb;
        st.stores = 0;
        st.di = 0;
      }
    } else {
      ac = null;
      noData = name;
    }
    save();
    draw(false);
  }
  function fromDatacard() {
    const l = deps.loadout && deps.loadout();
    if (!l) return false;
    ov.clear();
    note = '';
    const cand = resolveAcName(l.ac || '', k => names.includes(k), names) || '';
    if (cand) {
      st.ac = cand;
      if (cand != l.ac) note = 'No file for ' + l.ac + ': using ' + cand + '.';
    } else if (l.ac) note = 'No performance data for ' + l.ac + ': showing ' + st.ac + '.';
    const run = () => {
      const e = ac ? ac.af.emptyLb : 0;
      st.fuel = l.fuel ? Math.round(l.fuel) : ac ? ac.af.fuelLb : st.fuel;
      st.stores = l.gw && e ? Math.max(0, Math.round(l.gw - e - st.fuel)) : 0;
      st.di = Math.max(0, Math.round(l.drag || 0));
      st.tank = Math.max(0, Math.round(l.tank || 0));
      save();
      draw(false);
    };
    if (!ac || ac.name != st.ac) {
      loading = st.ac;
      deps.aircraft.get(st.ac).then(d => {
        loading = '';
        if (d) ac = d;
        run();
      });
    } else run();
    return true;
  }

  // ---- svg helpers
  const nice = (a, b, n = 6) => {
    const r = (b - a) / n,
      p = 10 ** Math.floor(Math.log10(r || 1)),
      m = r / p,
      s = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p,
      o = [];
    for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) o.push(+v.toFixed(6));
    return o;
  };
  function chart({ series, x0, x1, y0, y1, xl, yl, marks = [], w = 560, h = 260, vl = [] }) {
    const L = 48,
      R = 12,
      T = 12,
      B = 34,
      px = x => L + ((x - x0) / (x1 - x0)) * (w - L - R),
      py = y => h - B - ((y - y0) / (y1 - y0)) * (h - T - B);
    let g = '';
    nice(x0, x1).forEach(v => {
      g += `<path d="M${px(v).toFixed(1)} ${T}V${h - B}" stroke="#1d2631"/><text x="${px(v).toFixed(1)}" y="${h - B + 14}" text-anchor="middle">${fmt(v, x1 - x0 < 5 ? 1 : 0)}</text>`;
    });
    nice(y0, y1, 5).forEach(v => {
      g += `<path d="M${L} ${py(v).toFixed(1)}H${w - R}" stroke="#1d2631"/><text x="${L - 6}" y="${(py(v) + 3).toFixed(1)}" text-anchor="end">${fmt(v, y1 - y0 < 5 ? 1 : 0)}</text>`;
    });
    vl.forEach(([x, c, t]) => {
      g += `<path d="M${px(x).toFixed(1)} ${T}V${h - B}" stroke="${c}" stroke-dasharray="4 4"/><text x="${(px(x) + 4).toFixed(1)}" y="${T + 10}" fill="${c}">${t}</text>`;
    });
    const lines = series
      .map(s => {
        const pts = s.pts.filter(p => p[1] != null && p[0] >= x0 - 1e-9 && p[0] <= x1 + 1e-9);
        return pts.length
          ? `<path d="M${pts.map(p => px(p[0]).toFixed(1) + ' ' + py(Math.min(y1, Math.max(y0, p[1]))).toFixed(1)).join('L')}" fill="none" stroke="${s.c}" stroke-width="${s.w || 2.2}"${s.d ? ` stroke-dasharray="${s.d}"` : ''}/>`
          : '';
      })
      .join('');
    const mk = marks
      .map(
        m =>
          `<circle cx="${px(m.x).toFixed(1)}" cy="${py(m.y).toFixed(1)}" r="4.5" fill="${m.c}" stroke="#0f1419" stroke-width="1.5"/>${m.t ? `<text x="${(px(m.x) + 7).toFixed(1)}" y="${(py(m.y) - 7).toFixed(1)}" fill="${m.c}">${m.t}</text>` : ''}`
      )
      .join('');
    return `<svg viewBox="0 0 ${w} ${h}" class="wpv" style="width:100%;height:auto" role="img" aria-label="${esc(yl)} against ${esc(xl)}"><rect width="${w}" height="${h}" rx="6" fill="#0f1419"/><g fill="#9aa8b8" font-size="10" font-family="system-ui,sans-serif">${g}<text x="${(L + w - R) / 2}" y="${h - 4}" text-anchor="middle">${esc(xl)}</text><text transform="translate(11 ${(T + h - B) / 2}) rotate(-90)" text-anchor="middle">${esc(yl)}</text>${lines}${mk}</g></svg>`;
  }
  const leg = a =>
    `<div class="wleg">${a.map(([c, t, d]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`;

  // ---- tabs
  function turnTab() {
    const o = { ...base(), alt: st.alt },
      tc = P.turnCurve(ac, o),
      rows = tc.rows;
    if (!rows.length) return { tiles: '', body: '<p class="hint">No flight envelope at this altitude and weight.</p>' };
    // the speed axis stops a little after the last speed with a sustained turn (the instantaneous line goes flat far beyond it and would squeeze the curves)
    const sus = rows.filter(r => r.wM != null || r.wA != null).map(r => r.cas),
      top = sus.length ? Math.max(...sus) + 100 : Infinity,
      xs = [Math.min(...rows.map(r => r.cas)), Math.min(Math.max(...rows.map(r => r.cas)), top)],
      xr = [Math.floor(xs[0] / 50) * 50, Math.ceil(xs[1] / 50) * 50];
    const ymax = a =>
      Math.max(1, ...rows.filter(r => r.cas <= xr[1]).map(r => Math.max(r[a[0]] || 0, r[a[1]] || 0, r[a[2]] || 0)));
    const S = k => rows.filter(r => r.cas <= xr[1]).map(r => [r.cas, r[k]]),
      c = tc.corner,
      cv = [[ac.af.cornerKt, '#6b7a8c', 'BMS corner ' + ac.af.cornerKt]];
    const wmax = Math.ceil(ymax(['wI', 'wM', 'wA']) / 5) * 5,
      gmax = Math.ceil(ymax(['gI', 'gM', 'gA']));
    const best = k => rows.reduce((b, r) => ((r[k] || 0) > (b[k] || 0) ? r : b), rows[0]),
      sa = best('wA'),
      sm = best('wM');
    const tiles = `<div class="wpt">${tile('Corner speed', fmt(c.cas) + ' KCAS', fmt(c.gI, 1) + ' g · ' + fmt(c.wI, 1) + '°/s')}${tile(noAb() ? 'Best sustained' : 'Best sustained, MIL', sm.wM == null ? 'none' : fmt(sm.wM, 1) + '°/s', sm.wM == null ? 'no level turn' : fmt(sm.cas) + ' KCAS · ' + fmt(sm.gM, 1) + ' g')}${noAb() ? '' : tile('Best sustained, AB', sa.wA == null ? 'none' : fmt(sa.wA, 1) + '°/s', sa.wA == null ? 'no level turn' : fmt(sa.cas) + ' KCAS · ' + fmt(sa.gA, 1) + ' g')}</div>`;
    const ser = k => [
      { c: '#fbbf24', pts: S('w' + k[0]) },
      { c: '#38bdf8', pts: S('w' + k[1]) },
      ...(noAb() ? [] : [{ c: '#f472b6', pts: S('w' + k[2]) }]),
    ];
    const g1 = chart({
      series: ser(['I', 'M', 'A']),
      x0: xr[0],
      x1: xr[1],
      y0: 0,
      y1: wmax,
      xl: 'KCAS (kt)',
      yl: 'Turn rate (°/s)',
      vl: cv,
      marks: [{ x: c.cas, y: c.wI, c: '#fbbf24', t: 'corner' }],
    });
    const g2 = chart({
      series: [
        { c: '#fbbf24', pts: S('gI') },
        { c: '#38bdf8', pts: S('gM') },
        ...(noAb() ? [] : [{ c: '#f472b6', pts: S('gA') }]),
      ],
      x0: xr[0],
      x1: xr[1],
      y0: 0,
      y1: gmax,
      xl: 'KCAS (kt)',
      yl: 'Load factor (g)',
      vl: cv,
    });
    const lg = leg([
      ['#fbbf24', 'Instantaneous (lift, alpha and g limit)'],
      ['#38bdf8', noAb() ? 'Sustained' : 'Sustained, MIL'],
      ...(noAb() ? [] : [['#f472b6', 'Sustained, AFTERBURNER']]),
    ]);
    const grid = P.psGrid(ac, { ...base(), n: st.g }, psm()),
      z = grid.ps.flat().filter(v => v != null),
      vmax = Math.max(100, Math.min(900, Math.max(...z))),
      vmin = Math.min(-300, Math.min(...z));
    const W = 560,
      H = 300,
      L = 48,
      Rm = 12,
      T = 8,
      B = 34,
      cw = (W - L - Rm) / grid.machs.length,
      ch = (H - T - B) / grid.alts.length,
      col = v =>
        v == null
          ? '#171d26'
          : v < 0
            ? `rgb(${Math.round(70 + 150 * Math.min(1, -v / -vmin))},45,55)`
            : `rgb(${Math.round(30 + 20 * Math.min(1, v / vmax))},${Math.round(70 + 120 * Math.min(1, v / vmax))},${Math.round(110 + 100 * Math.min(1, v / vmax))})`;
    let cells = '';
    grid.alts.forEach((h, j) =>
      grid.machs.forEach((m, i) => {
        const v = grid.ps[j][i];
        cells += `<rect x="${(L + i * cw).toFixed(1)}" y="${(H - B - (j + 1) * ch).toFixed(1)}" width="${(cw + 0.4).toFixed(1)}" height="${(ch + 0.4).toFixed(1)}" fill="${col(v)}"><title>Mach ${m.toFixed(2)} · ${fmt(h)} ft · ${v == null ? 'no level flight' : 'Ps ' + fmt(v) + ' ft/s'}</title></rect>`;
      })
    );
    let ax = '';
    for (let m = 0.4; m <= 2.3; m += 0.2)
      ax += `<text x="${(L + ((m - 0.2) / 0.05) * cw).toFixed(1)}" y="${H - B + 14}" text-anchor="middle">${m.toFixed(1)}</text>`;
    for (let h = 0; h <= 60000; h += 10000)
      ax += `<text x="${L - 6}" y="${(H - B - (h / 2500) * ch + 3).toFixed(1)}" text-anchor="end">${h / 1000}k</text>`;
    const ay = H - B - (st.alt / 2500) * ch,
      hline = `<path d="M${L} ${ay.toFixed(1)}H${W - Rm}" stroke="#fbbf24" stroke-dasharray="4 4"/>`;
    const ps = `<svg viewBox="0 0 ${W} ${H}" class="wpv" style="width:100%;height:auto" role="img" aria-label="Specific excess power by Mach and altitude"><rect width="${W}" height="${H}" rx="6" fill="#0f1419"/>${cells}${hline}<g fill="#9aa8b8" font-size="10" font-family="system-ui,sans-serif">${ax}<text x="${(L + W - Rm) / 2}" y="${H - 4}" text-anchor="middle">Mach</text><text transform="translate(11 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">Altitude (ft)</text></g></svg>`;
    const body = `<div class="wcard"><h3>Turn at ${fmt(st.alt)} ft<span class="wtip" title="Instantaneous: the best g the lift (CL at the alpha limit), the structural g and the flight control limit allow. Sustained: the most g for which the thrust equals the drag, so the speed does not fall. The grey line is the corner speed written in the BMS file.">ⓘ</span></h3>${g1}${lg}${g2}</div>
      <div class="wcard"><h3>Specific excess power · ${psm() == 'ab' ? 'afterburner' : 'military'} · ${fmtV('g', st.g)} g<span class="wtip" title="Ps = (thrust − drag) × speed / weight, in ft/s, at the load factor chosen. Blue: the aircraft can accelerate or climb; red: it loses energy; the dark area has no level flight at that load factor. The dotted line is the altitude chosen above.">ⓘ</span></h3>${ps}
      <div class="wleg"><span><i style="background:rgb(50,190,210)"></i>Ps &gt; 0 (up to ${fmt(vmax)} ft/s)</span><span><i style="background:rgb(150,45,55)"></i>Ps &lt; 0</span><span><i style="background:#171d26"></i>no level flight</span></div></div>`;
    return { tiles, body };
  }
  function cruiseTab() {
    const o = { ...base(), alt: st.alt },
      cc = P.cruiseCurve(ac, o),
      rows = cc.rows;
    if (!rows.length)
      return {
        tiles: '',
        body: '<p class="hint">Level flight at this altitude and weight is not possible in military power.</p>',
      };
    bestM = cc.range ? cc.range.M : rows[0].M;
    const M = st.mach || +bestM.toFixed(2),
      usable = Math.max(0, st.fuel - st.reserve),
      here = rows.reduce((b, r) => (Math.abs(r.M - M) < Math.abs(b.M - M) ? r : b), rows[0]);
    const leg1 = P.cruiseLeg(ac, { ...o, M, fuel: usable }),
      en = cc.endur ? P.cruiseLeg(ac, { ...o, M: cc.endur.M, fuel: usable }) : null;
    const tiles = `<div class="wpt">${tile('Best range', cc.range ? 'Mach ' + cc.range.M.toFixed(2) : '—', cc.range ? fmt(cc.range.kt) + ' KTAS · ' + fmt(cc.range.ff) + ' lb/h · ' + (cc.range.sr * 1000).toFixed(0) + ' nm per 1000 lb' : '')}${tile('Range at Mach ' + M.toFixed(2), fmt(leg1.nm) + ' nm', fmt(usable) + ' lb usable · ' + leg1.hours.toFixed(1) + ' h · ' + fmt(here.ff) + ' lb/h')}${tile('Best endurance', en ? en.hours.toFixed(1) + ' h' : '—', cc.endur ? 'Mach ' + cc.endur.M.toFixed(2) + ' · ' + fmt(cc.endur.ff) + ' lb/h' : '')}</div>`;
    const alts = [...new Set([10000, 20000, 30000, 40000, st.alt])].sort((a, b) => a - b),
      col = { 10000: '#6b7a8c', 20000: '#8aa0b8', 30000: '#7dd3a8', 40000: '#a78bfa' };
    const ser = alts.map(h => ({
      c: h == st.alt ? '#fbbf24' : col[h] || '#9aa8b8',
      w: h == st.alt ? 3 : 1.6,
      pts: P.cruiseCurve(ac, { ...base(), alt: h })
        .rows.filter(r => r.mode != 'ab')
        .map(r => [r.M, r.sr * 1000]),
    }));
    const xmx = Math.min(
        2.2,
        Math.max(1, Math.ceil(Math.max(...ser.flatMap(s => s.pts.map(p => p[0]))) * 10) / 10 + 0.1)
      ),
      ymax = Math.max(10, ...ser.flatMap(s => s.pts.map(p => p[1]))),
      g1 = chart({
        series: ser,
        x0: 0.3,
        x1: xmx,
        y0: 0,
        y1: Math.ceil(ymax / 10) * 10,
        xl: 'Mach',
        yl: 'Range (nm per 1000 lb)',
        marks: cc.range ? [{ x: cc.range.M, y: cc.range.sr * 1000, c: '#fbbf24', t: 'best' }] : [],
        vl: [[M, '#6b7a8c', 'now']],
      });
    const fm = Math.max(...rows.filter(r => r.mode != 'ab').map(r => r.ff));
    const g2 = chart({
      series: [{ c: '#38bdf8', pts: rows.filter(r => r.mode != 'ab').map(r => [r.M, r.ff]) }],
      x0: 0.3,
      x1: xmx,
      y0: 0,
      y1: Math.ceil(fm / 1000) * 1000,
      xl: 'Mach',
      yl: 'Fuel flow (lb/h)',
      marks: cc.endur ? [{ x: cc.endur.M, y: cc.endur.ff, c: '#fbbf24', t: 'endurance' }] : [],
    });
    const tb = [5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000, 45000]
      .map(h => {
        const c2 = P.cruiseCurve(ac, { ...base(), alt: h }),
          r = c2.range;
        return r
          ? `<tr><td>${fmt(h)}</td><td>${r.M.toFixed(2)}</td><td>${fmt(r.cas)}</td><td>${fmt(r.kt)}</td><td>${fmt(r.ff)}</td><td>${(r.sr * 1000).toFixed(0)}</td><td>${c2.endur ? c2.endur.M.toFixed(2) + ' · ' + fmt(c2.endur.ff) : ''}</td></tr>`
          : `<tr><td>${fmt(h)}</td><td colspan="6" class="hint">no level flight in military power</td></tr>`;
      })
      .join('');
    const body = `<div class="wcard"><h3>Specific range<span class="wtip" title="Distance flown per pound of fuel in level flight at 1 g: the thrust needed equals the drag, the fuel flow comes from the BMS tables between idle, military and afterburner. Only the part without afterburner is drawn. The curve of the altitude chosen is yellow.">ⓘ</span></h3>${g1}${leg(alts.map(h => [h == st.alt ? '#fbbf24' : col[h] || '#9aa8b8', fmt(h) + ' ft']))}</div>
      <div class="wcard"><h3>Fuel flow at ${fmt(st.alt)} ft</h3>${g2}</div>
      <div class="wcard"><h3>Best range by altitude · ${fmt(gw())} lb</h3><div class="wtbl"><table><tr><th>Alt (ft)</th><th>Mach</th><th>KCAS</th><th>KTAS</th><th>lb/h</th><th>nm/1000 lb</th><th>Best endurance</th></tr>${tb}</table></div></div>`;
    return { tiles, body };
  }
  // the distances of the take-off and of the landing drawn on a runway, to one scale (the runway length is the one of the page: red where a distance goes beyond it)
  const TD_FT = 1000; // landing: touchdown at the usual aiming point, 1 000 ft from the threshold
  // schematic drawing of a ship deck (not to scale): catapults and wires (CATOBAR), ski-jump and wires (STOBAR), flat deck with spots (amphibious ships, STOVL)
  function deckArt(kind, x0, x1, y) {
    const w = x1 - x0,
      h = 24;
    let g = `<rect x="${x0}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="3" fill="#3a424d"/>`;
    const wires = (a, b) =>
      [0, 1, 2, 3]
        .map(i => `<path d="M${(a + i * 9).toFixed(1)} ${y + 3}v${h - 6}" stroke="#fbbf24" stroke-width="1.6"/>`)
        .join('');
    if (kind == 'catobar') {
      g += wires(x0 + w * 0.08);
      [0, 1].forEach(i => {
        const yy = y + 7 + i * 10;
        g += `<path d="M${(x0 + w * 0.45).toFixed(1)} ${yy}H${(x0 + w * 0.95).toFixed(1)}" stroke="#e5e7eb" stroke-width="1.5" stroke-dasharray="8 4"/><path d="M${(x0 + w * 0.95).toFixed(1)} ${yy - 3}l6 3l-6 3z" fill="#34d399"/>`;
      });
    } else if (kind == 'stobar') {
      g += wires(x0 + w * 0.08);
      g += `<path d="M${(x0 + w * 0.45).toFixed(1)} ${y + 12}H${(x0 + w * 0.78).toFixed(1)}" stroke="#e5e7eb" stroke-width="1.5" stroke-dasharray="8 4"/><path d="M${(x0 + w * 0.78).toFixed(1)} ${y}L${(x0 + w).toFixed(1)} ${y - 6}V${y + h}H${(x0 + w * 0.78).toFixed(1)}z" fill="#4b5563"/>`;
    } else {
      g += `<path d="M${(x0 + 10).toFixed(1)} ${y + 12}H${(x1 - 10).toFixed(1)}" stroke="#e5e7eb" stroke-width="1.2" stroke-dasharray="10 8" opacity=".6"/>`;
      g += [0.12, 0.3, 0.48, 0.66, 0.84]
        .map(
          f =>
            `<circle cx="${(x0 + w * f).toFixed(1)}" cy="${y + 12}" r="6" fill="none" stroke="#38bdf8" stroke-width="1.5"/>`
        )
        .join('');
    }
    return g;
  }
  const SHIPTXT = {
    catobar: [
      'Catapults and arresting wires',
      'Take-off: catapult launch. Landing: the hook catches one of the wires.',
    ],
    stobar: [
      'Ski-jump and arresting wires',
      'Take-off: roll on the deck and launch from the ramp. Landing: the hook catches one of the wires.',
    ],
    deck: ['Flat deck', 'Take-off and landing on the deck spots.'],
  };
  function shipChart(kind) {
    const W = 700,
      X0 = 12,
      X1 = W - 12,
      [t1, t2] = SHIPTXT[kind] || SHIPTXT.deck;
    return `<svg viewBox="0 0 ${W} 74" style="width:100%;height:auto;display:block" role="img" aria-label="${t1}, schematic" font-family="system-ui,sans-serif"><text x="${X0}" y="12" fill="#cbd5e1" font-size="12" font-weight="600">${t1} (schematic, not to scale)</text>${deckArt(kind, X0, X1, 24)}<text x="${X0}" y="68" fill="#8b98a8" font-size="10">${t2}</text></svg>`;
  }
  function runwayChart(t, l, rw) {
    const TO = t.stuck
      ? []
      : [
          ['Ground roll', 0, t.roll, '#34d399'],
          ['To 50 ft', 0, t.to50, '#86efac'],
          ['Abort at rotation, full stop', 0, t.abort, '#fbbf24'],
        ];
    const LD = [
      ['Brakes', l.rollBrakes, '#38bdf8'],
      ['Aerobrake + brakes', l.rollAero, '#a78bfa'],
      ['No brakes', l.rollNoBrakes, '#f472b6'],
    ].map(([a, d, c]) => [a, TD_FT, TD_FT + d, c]);
    const ends = [...TO, ...LD].map(x => x[2]).filter(v => isFinite(v) && v > 0),
      L = Math.max(rw || 0, ...ends) * 1.04;
    if (!(L > 0)) return '';
    const W = 700,
      X0 = 12,
      X1 = W - 12,
      sx = d => X0 + (Math.min(d, L) / L) * (X1 - X0),
      step = L > 9000 ? 2000 : 1000,
      f = v => fmt(v);
    const sec = (title, y0, lanes, td) => {
      const ry = y0 + 18,
        rEnd = rw ? sx(rw) : X1,
        mid = ry + 12;
      let g = `<text x="${X0}" y="${y0 + 11}" fill="#cbd5e1" font-size="12" font-weight="600">${title}</text>`;
      const sk = shipKindNow();
      g += sk
        ? deckArt(sk, X0, rEnd, ry)
        : `<rect x="${X0}" y="${ry}" width="${(rEnd - X0).toFixed(1)}" height="24" rx="2" fill="#3a424d"/>`;
      if (rw && L > rw)
        g += `<rect x="${rEnd.toFixed(1)}" y="${ry}" width="${(X1 - rEnd).toFixed(1)}" height="24" fill="#ff5d5d" opacity=".14"/><path d="M${rEnd.toFixed(1)} ${ry}V${ry + 24}" stroke="#ff5d5d" stroke-width="2"/><text x="${(rEnd > X1 - 120 ? rEnd - 4 : rEnd + 4).toFixed(1)}" y="${ry + 16}" fill="#ff8a8a" font-size="10" text-anchor="${rEnd > X1 - 120 ? 'end' : 'start'}">runway end ${f(rw)} ft</text>`;
      if (!rw)
        g += `<text x="${X1 - 4}" y="${ry + 16}" fill="#8b98a8" font-size="10" text-anchor="end">runway length not set</text>`;
      if (!sk) {
        g += `<path d="M${(X0 + 26).toFixed(1)} ${mid}H${(rEnd - 8).toFixed(1)}" stroke="#e5e7eb" stroke-width="1.5" stroke-dasharray="10 8" opacity=".7"/>`;
        g += [0, 1, 2, 3, 4]
          .map(i => `<rect x="${X0 + 3}" y="${ry + 3 + i * 4.2}" width="12" height="2.4" fill="#e5e7eb" opacity=".8"/>`)
          .join('');
      }
      if (td)
        g += `<path d="M${sx(TD_FT).toFixed(1)} ${ry}v24" stroke="#fff" stroke-width="2"/><text x="${(sx(TD_FT) + 5).toFixed(1)}" y="${ry + 9}" fill="#fff" font-size="9">touchdown</text>`;
      for (let d = 0; d <= L; d += step)
        g += `<path d="M${sx(d).toFixed(1)} ${ry + 24}v4" stroke="#6b7785"/><text x="${sx(d).toFixed(1)}" y="${ry + 38}" fill="#8b98a8" font-size="9" text-anchor="${d == 0 ? 'start' : 'middle'}">${d / 1000}k ft</text>`;
      let y = ry + 46;
      lanes.forEach(([name, a, b, c]) => {
        const bad = rw && b > rw,
          val = b - a,
          x = sx(a),
          w = Math.max(2, sx(b) - x);
        g += `<text x="${x.toFixed(1)}" y="${y + 9}" fill="${bad ? '#ff8a8a' : '#cbd5e1'}" font-size="10">${name} · ${f(val)} ft${a ? ' after touchdown' : ''}${bad ? ' · beyond the runway' : ''}</text><rect x="${x.toFixed(1)}" y="${y + 13}" width="${w.toFixed(1)}" height="6" rx="3" fill="${bad ? '#ff5d5d' : c}"/>`;
        y += 24;
      });
      return { g, h: y - y0 + 6 };
    };
    const a = sec('Take-off, from the start of the roll', 0, TO, false),
      b = sec('Landing, from touchdown (aiming point ' + f(TD_FT) + ' ft from the threshold)', a.h + 8, LD, true),
      H = a.h + 8 + b.h;
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Take-off and landing distances on the runway, to scale" font-family="system-ui,sans-serif">${a.g}${b.g}</svg>`;
  }
  // the roll trim of an asymmetric take-off (F-16, core/trim.js): the stores of the flight, at the lift-off speed of the Take-off card
  function trimCard(t) {
    const S = deps.stations && deps.stations();
    if (!S || !/^F-16/.test(ac.name) || t.stuck) return '';
    const r = rollTrim(S.w, P.hudKcas(t, t.vlof));
    if (!r) return ''; // symmetric stores: no card (1.4.0-beta.74)
    // compact (1.4.0-beta.74): two tiles and the pairs that are not balanced; it goes to the right column (splitSide)
    const body = `<div class="wpt">${tile('Roll trim', r.full ? '> FULL ' + r.side : r.dots.toFixed(1) + ' ' + r.side, 'dots, away from the heavy wing')}${tile('Take-off speed', '+' + r.kt + ' KCAS', 'lift-off ' + fmt(P.hudKcas(t, t.vlof) + r.kt) + ' KCAS')}</div><div class="kv">${r.pairs
      .filter(p => p.diff)
      .map(p => `<span>STA ${p.l} / ${p.r}</span><b>${p.diff > 0 ? 'left' : 'right'} +${fmt(Math.abs(p.diff))} lb</b>`)
      .join(
        ''
      )}</div>${r.full ? '<p class="wperr">The roll trim cannot hold this load. Change the load before the take-off.</p>' : ''}`;
    return `<div class="wcard trimc"><h3>Roll trim</h3>${body}</div>`;
  }
  function fieldTab() {
    const hw = V('hw'),
      o = { W: gw(), elev: V('elev'), dIsa: V('isa'), hw, slope: st.slope / 100, power: pwr(), di: st.di },
      t = P.takeoff(ac, o);
    const wl = empty() + st.stores + st.lfuel,
      l = P.landing(ac, { W: wl, elev: V('elev'), dIsa: V('isa'), hw, slope: st.slope / 100, di: st.di }),
      rw = runwayFt();
    const ok = (len, need) =>
      rw ? (need <= rw ? ' <span class="rwok">✓</span>' : ' <span class="rwno">✗</span>') : '';
    const rf = P.refusalText(P.refusal(ac, { ...o, rwy: rw }), o),
      rpm = P.milRpm(ac);
    const tTiles = t.stuck
      ? '<p class="wperr">The thrust is not enough to reach lift-off speed with this weight, drag and power.</p>'
      : `<div class="wpt">${tile('Rotate / lift-off', fmt(P.hudKcas(t, t.vr)) + ' / ' + fmt(P.hudKcas(t, t.vlof)) + ' KCAS', 'at ' + fmt(t.aLO) + '° of pitch')}${tile('Ground roll', fmt(t.roll) + ' ft' + ok(rw, t.roll), fmt(t.time) + ' s')}${tile('To 50 ft', fmt(t.to50) + ' ft' + ok(rw, t.to50), 'climb ' + fmt(t.gamma) + '°')}${tile('Abort at rotation', fmt(t.abort) + ' ft' + ok(rw, t.abort), 'full brakes, idle')}${isShip() ? tile('Refusal speed', '---', 'a ship: no abort on the deck (as the Datacard)') : tile('Refusal speed', rf == null ? '—' : rf + ' KCAS', rf == null ? 'set the runway length' : 'stop on ' + fmt(rw) + ' ft')}${tile('Military power', rpm == null ? '—' : rpm + ' %', 'max rpm: the lead sets 2% less')}</div>`;
    const lTiles = `<div class="wpt">${tile('Approach / touchdown', fmt(P.hudKcas(l, l.vapp)) + ' / ' + fmt(P.hudKcas(l, l.vtd)) + ' KCAS', 'at ' + fmt(l.aApp, 1) + '° · ' + fmt(wl) + ' lb')}${tile('Roll, brakes', fmt(l.rollBrakes) + ' ft' + ok(rw, l.rollBrakes), 'from touchdown')}${tile('Roll, aerobrake + brakes', fmt(l.rollAero) + ' ft' + ok(rw, l.rollAero), 'nose up to 100 kt GS, speed brake')}${tile('Roll, no brakes', fmt(l.rollNoBrakes) + ' ft' + ok(rw, l.rollNoBrakes), 'rolling friction only')}</div>`;
    return {
      tiles: '',
      body: `<div class="wcard"><h3>Take-off · ${fmt(gw())} lb · ${pwr() == 'ab' ? 'afterburner' : 'military'}</h3>${tTiles}<p class="hint wnote">Model: thrust and drag from the BMS tables with the gear down, wheel friction ${ac.ground.roll}, rotation at the optimum pitch of the file; the distance to 50 ft assumes a constant climb. A guide, not a figure of the simulator.</p></div>
      <div class="wcard"><h3>Landing · ${fmt(wl)} lb</h3>${lTiles}<p class="hint wnote">Approach at ${/^F-16/.test(ac.name) ? '13°, the alpha flown by the F-16' : ac.cat3Aoa ? '90% of the gear-down alpha limit of the file (' + fmt(ac.cat3Aoa) + '°)' : 'half of the maximum alpha'}, touchdown at 97% of the approach speed, two seconds of free roll, then brakes (friction ${ac.ground.brake}). Landing weight = empty + stores + landing fuel.</p>${shipNote()}</div>
      ${trimCard(t)}
      <div class="wcard"><h3>${isShip() ? 'Ship deck' : 'Runway'}<span class="wtip" title="The distances of the two cards drawn to scale on the runway length of the page (the Runway box); without a length they are drawn to scale only against each other. Red: beyond the runway. A guide, like the figures above.">ⓘ</span></h3>${isShip() && !stovl() ? shipChart(shipKindNow()) : runwayChart(t, l, rw)}</div>`,
    };
  }

  function planTab() {
    const fp = deps.flightPlan && deps.flightPlan();
    if (!fp || !fp.wps || fp.wps.length < 2)
      return {
        tiles: '',
        body: '<p class="hint">Pick a flight in the Datacard: the fuel plan is calculated on its steerpoints.</p>',
      };
    const alt = climbAltitude(fp.wps),
      cl = climbScheduleOf(ac, { W: gw(), dIsa: V('isa'), di: st.di, to: alt }),
      onl = deps.onload ? deps.onload() : null;
    const o = {
        ...base(),
        empty: empty(),
        stores: st.stores,
        reserve: st.lres,
        jokerMargin: st.jok,
        loaded: st.fuel,
        taxi: deps.taxi ? deps.taxi(ac) : 0,
        onload: onl > 0 ? onl : null,
        wind: deps.wind,
        wx: deps.wx,
        to: { power: pwr(), cas: cl && cl.cas, mach: cl && cl.mach },
        imc: fp.imc ? { ...fp.imc, hold: st.imch, alt: st.imca } : null,
      },
      pl = fuelPlan(ac, fp.wps, o),
      col = fuelCol();
    const bad = pl.short > 0,
      hm = s => {
        s = Math.round(s);
        return s <= 0
          ? ''
          : s >= 3600
            ? Math.floor(s / 3600) + ':' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + ' h'
            : Math.round(s / 60) + ' min';
      };
    const tiles = `<div class="wpt">${tile('Fuel at take-off', fmt(pl.toFuel) + ' lb', bad ? 'short by ' + fmt(pl.short) + ' lb: only ' + fmt(st.fuel) + ' loaded' : 'loaded: ' + fmt(st.fuel) + ' lb')}${tile('Bingo', fmt(pl.bingo) + ' lb' + (pl.imc ? ' IMC' : ''), 'From STPT ' + (pl.bingoIdx + 1) + (pl.imc ? ' · IMC at ' + pl.imc.field + ': ' + pl.imc.hold + ' min hold ' + fmt(pl.imc.holdLb) + ' lb, alternate ' + fmt(pl.imc.alt) + ' lb' : ''))}${tile('Joker', fmt(pl.joker) + ' lb', '+' + fmt(st.jok) + ' lb over the bingo')}${tile('Mil climb', cl ? fmt(cl.cas) + ' / .' + String(Math.round(cl.mach * 100)).padStart(2, '0') : '—', cl ? 'to ' + fmt(alt) + ' ft: ' + cl.minutes.toFixed(1) + ' min, ' + fmt(cl.fuel) + ' lb' : 'no climb')}</div>`;
    const windTxt = w =>
      String(Math.round(w.hdg) % 360 || 360).padStart(3, '0') +
      '/' +
      Math.round(w.spd) +
      ' <span class="hint">' +
      fmt(w.alt / 1000) +
      'k</span>';
    const lab = i => esc((fp.labels && fp.labels[i]) || '');
    const hasB = pl.rows.some(r => r.board != null),
      hasW = pl.rows.some(r => r.wind),
      cm = col == 'board' && hasB ? 'board' : 'min',
      cell = (r, k) => {
        const v = r[k];
        if (v == null) return '';
        const t =
          fmt(v) +
          (k == 'min' && r.i == pl.bingoIdx ? ' <span class="fpbg" title="Bingo point">◄</span>' : '') +
          (k == 'min' && r.tanker ? ' <span class="hint">AAR</span>' : '');
        return k == cm ? `<b>${t}</b>` : t;
      };
    const rows = pl.rows
      .map(
        r =>
          `<tr${r.min == null ? ' class="hint"' : ''}${r.board != null && r.board < r.min ? ' style="color:var(--bad,#ef6b6b)"' : ''}><td>${r.i + 1}</td><td style="text-align:left">${lab(r.i)}</td><td>${fmt(r.alt)}</td><td>${r.nm ? r.nm.toFixed(0) : ''}</td><td>${hm(r.t)}</td><td>${r.mach ? r.mach.toFixed(2) : ''}</td>${hasW ? `<td>${r.wind ? windTxt(r.wind) : ''}</td>` : ''}<td>${r.burn || r.dwell ? fmt(r.burn) : ''}${r.dwell ? '<br><span class="hint">+ ' + hm(r.dwell) + ' hold</span>' : ''}</td><td>${cell(r, 'min')}</td>${hasB ? `<td>${cell(r, 'board')}</td>` : ''}</tr>`
      )
      .join('');
    return {
      tiles,
      body: `<div class="wcard"><h3>Fuel along the flight plan · ${fmt(gw())} lb<span class="wtip" title="Min.Fuel: the fuel each steerpoint needs to fly the rest of the plan and land with the reserve. On board: the take-off fuel minus the burn. The burn uses the BMS tables, the planned speeds, and the wind and temperature of the weather maps every 2 NM. The first leg starts with the take-off and the Mil climb. Bold: the column on the Datacard. Altitudes in ft, fuel in lb. Red row: the fuel on board is less than Min.Fuel.">ⓘ</span></h3><div class="wtbl fptbl"><table><tr><th>STPT</th><th style="text-align:left">Action</th><th>Alt MSL</th><th>nm</th><th>Time</th><th>Mach</th>${hasW ? '<th>Wind</th>' : ''}<th>Burn</th><th>Min.Fuel</th>${hasB ? '<th>On board</th>' : ''}</tr>${rows}</table></div></div>${fuelChecks(pl)}${fuelSide(pl, hasB, cm)}`,
    };
  }
  // the Checks of the fuel plan (1.4.0-beta.84), as the Checks of the AAR page: red = the plan does not work as it is, grey = to know
  function fuelChecks(pl) {
    const W = [],
      R = pl.rows.filter(r => r.min != null),
      last = R[R.length - 1],
      refs = fuelRefs(),
      lb = v => fmt(Math.round(v / 10) * 10) + ' lb';
    if (pl.short > 0)
      W.push(['The fuel loaded is ' + lb(st.fuel) + '. The plan needs ' + lb(pl.toFuel) + ' at take-off.', true]);
    const k = R.findIndex(r => r.boardExact != null && r.boardExact < r.minExact - 1);
    const dry = R.find(r => r.boardExact != null && r.boardExact <= 0);
    if (dry) W.push(['The fuel runs out before STPT ' + (dry.i + 1) + '.', true]);
    else if (k >= 0 && last && last.boardExact != null)
      W.push([
        'From STPT ' +
          (R[k].i + 1) +
          ', the fuel on board is less than Min.Fuel. You land with ' +
          lb(last.boardExact) +
          ', ' +
          lb(pl.reserve - last.boardExact) +
          ' less than the Landing reserve.',
        true,
      ]);
    if (refs && last && last.boardExact != null && !dry) {
      const f = last.boardExact;
      if (f <= refs.emergency)
        W.push([
          'You land with ' + lb(Math.max(0, f)) + ': Emergency Fuel (' + fmt(refs.emergency) + ' lb or less).',
          true,
        ]);
      else if (f <= refs.min)
        W.push(['You land with ' + lb(f) + ': Minimum Fuel (' + fmt(refs.min) + ' lb or less).', true]);
    }
    if (refs && pl.reserve < refs.min)
      W.push([
        'The Landing reserve is less than the Minimum Fuel (' +
          fmt(refs.min) +
          ' lb). Set ' +
          fmt(refs.recovery) +
          ' lb or more (normal recovery fuel).',
        true,
      ]);
    else if (refs && pl.reserve < refs.recovery)
      W.push(['The Landing reserve is less than the normal recovery fuel (' + fmt(refs.recovery) + ' lb).', false]);
    if (pl.flags && pl.flags.length)
      W.push([
        'At the planned speed, the leg to STPT ' + pl.flags.map(i => i + 1).join(', ') + ' needs afterburner.',
        false,
      ]);
    if (!W.length) return '';
    return `<div class="wcard fchk"><h3>Checks</h3>${W.map(([t, red]) => `<div class="${red ? 'wbad' : 'hint'}">${esc(t)}</div>`).join('')}</div>`;
  }
  // the right column of the fuel plan (1.4.0-beta.83): the fuel along the route (Min.Fuel, on board, Bingo, Joker), a short summary and the Datacard column
  function fuelSide(pl, hasB, cm) {
    const R = pl.rows.filter(r => r.min != null);
    let d = 0;
    const X = R.map(r => (d += r.nm || 0));
    const minPts = R.map((r, k) => [X[k], r.minExact]),
      bPts = [];
    R.forEach((r, k) => {
      if (r.boardExact == null) return;
      bPts.push([X[k], r.boardExact]);
      // the onload at the tanker: the line goes up at the same place
      if (r.tanker && k + 1 < R.length && R[k + 1].boardExact != null)
        bPts.push([X[k], R[k + 1].boardExact + (R[k + 1].burn || 0) + (r.dwLb || 0)]);
    });
    const ymax = Math.max(pl.joker, ...minPts.map(p => p[1]), ...bPts.map(p => p[1])) * 1.08,
      x1 = Math.max(1, d),
      flat = v => [
        [0, v],
        [x1, v],
      ];
    const g = chart({
      series: [
        { c: '#ef6b6b', w: 1.4, d: '5 4', pts: flat(pl.bingo) },
        { c: '#fbbf24', w: 1.4, d: '5 4', pts: flat(pl.joker) },
        { c: '#9aa8b8', w: 2.2, pts: minPts },
        ...(bPts.length ? [{ c: '#38bdf8', w: 2.6, pts: bPts }] : []),
      ],
      x0: 0,
      x1,
      y0: 0,
      y1: Math.ceil(ymax / 1000) * 1000,
      xl: 'Distance (nm)',
      yl: 'Fuel (lb)',
      w: 420,
      h: 260,
      marks: [{ x: X[pl.bingoIdx] != null ? X[pl.bingoIdx] : 0, y: pl.bingo, c: '#ef6b6b', t: 'bingo' }],
    });
    const lg = leg([
      ['#9aa8b8', 'Min.Fuel'],
      ...(bPts.length ? [['#38bdf8', 'On board']] : []),
      ['#ef6b6b', 'Bingo'],
      ['#fbbf24', 'Joker'],
    ]);
    const burn = R.reduce((s2, r) => s2 + (r.burn || 0) + (r.dwLb || 0), 0),
      last = R[R.length - 1],
      extra = last && last.boardExact != null ? last.boardExact - pl.reserve : null,
      T = pl.takeoff;
    const tl = `<div class="wpt">${tile('Burn', fmt(Math.round(burn / 10) * 10) + ' lb', 'take-off to landing')}${tile('Extra at landing', extra == null ? '—' : fmt(Math.round(extra / 100) * 100) + ' lb', extra == null ? 'no fuel loaded' : 'over the reserve of ' + fmt(pl.reserve) + ' lb')}${T ? tile('Take-off', fmt(Math.round(T.fuel / 10) * 10) + ' lb', (T.mode == 'ab' ? 'AB' : 'MIL') + ' to ' + fmt(T.cas) + ' KCAS: ' + fmt(Math.round(T.accel.fuel)) + ' lb · climb ' + fmt(Math.round(T.climb ? T.climb.fuel : 0)) + ' lb') : ''}</div>`;
    const sw = hasB
      ? `<div class="wrow"><label>Datacard column</label>${seg(
          'fuelcol',
          [
            ['min', 'Min.Fuel'],
            ['board', 'On board'],
          ],
          cm
        )}</div>`
      : '';
    return `<div class="wcard fside"><h3>Fuel along the route</h3>${g}${lg}${tl}${sw}</div>`;
  }
  function inputs() {
    const names2 = names.length ? names : [st.ac],
      acsel = `<div class="wrow"><label>Aircraft</label><select data-pick="ac">${names2.map(n => `<option${n == st.ac ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
    const w = ac
      ? `<div class="kv"><span>EMPTY</span><b>${fmt(empty())} lb</b><span>GROSS</span><b data-gw>${fmt(gw())} lb</b><span>INTERNAL FUEL</span><b>${fmt(ac.af.fuelLb)} lb</b><span>WING AREA</span><b>${fmt(ac.af.area)} ft²</b><span>LIMITS</span><b>${fmt(ac.af.maxG, 1)} g · ${fmt(ac.af.aoaMax)}° alpha</b></div>`
      : '';
    const loadBtn = deps.loadout
      ? `<div class="wrow"><button class="btn g" type="button" data-dc title="Take the aircraft, fuel, weight of the stores and drag index of the flight chosen in the Datacard">Load the datacard flight</button></div>`
      : '';
    const s = m => m.map(slider).join('');
    const per =
      st.mode == 'turn'
        ? `${
            noAb()
              ? ''
              : `<div class="wrow"><label>Ps map</label>${seg(
                  'ps',
                  [
                    ['mil', 'MIL'],
                    ['ab', 'AB'],
                  ],
                  st.ps
                )}</div>`
          }${s(['alt', 'g'])}`
        : st.mode == 'cruise'
          ? s(['alt', 'reserve', 'mach']) +
            `<div class="wrow"><button class="btn g" type="button" data-bestm>Best range Mach</button></div>`
          : st.mode == 'plan'
            ? (noAb()
                ? ''
                : `<div class="wrow"><label>Take-off</label>${seg(
                    'power',
                    [
                      ['mil', 'MIL'],
                      ['ab', 'AB'],
                    ],
                    pwr()
                  )}</div>`) +
              s(['lres', 'jok', 'imch', 'imca', 'ohalt', 'ohspd']) +
              `<div class="wrow"><label>Landing</label>${seg(
                'lmode',
                [
                  ['ovhd', 'Overhead'],
                  ['direct', 'Direct'],
                ],
                st.lmode
              )}</div>` +
              (st.lmode == 'direct'
                ? `<div class="wrow"><label>Stores at landing</label>${seg(
                    'lstores',
                    [
                      ['on', 'On board'],
                      ['off', 'Dropped'],
                    ],
                    st.lstores
                  )}</div>`
                : '') +
              `<p class="hint wnote">These values go to the Datacard. Take-off: the same choice as TO Spec. IMC at the landing field: the Bingo adds the holding and the alternate fuel. Landing: Overhead uses the altitude and speed above. Direct uses the field and the touchdown speed.</p>`
            : `${
                noAb()
                  ? ''
                  : `<div class="wrow"><label>Power</label>${seg(
                      'power',
                      [
                        ['mil', 'MIL'],
                        ['ab', 'AB'],
                      ],
                      pwr()
                    )}</div>`
              }${s(['elev', 'hw', 'slope', 'lfuel'])}${envNote()}<div class="wrow"><label>Runway</label><input type="number" data-rwy min="0" max="20000" step="100" value="${rwMan() || ''}" placeholder="${rwAuto() || 'length, ft'}" style="width:110px"> <span class="hint">${rwHint()}</span></div>`;
    return `<div class="wcard"><h3>Aircraft and load</h3>${acsel}${loadBtn}${note ? `<p class="hint wnote">${esc(note)}</p>` : ''}${ac ? s(['fuel', 'stores', 'di', 'isa']) : ''}${w}</div>${aarOn() ? deps.aar.left() : `<div class="wcard"><h3>${MODES.find(m => m[0] == st.mode)[1]}</h3>${ac ? per : ''}</div>`}`;
  }

  function draw(keepLeft) {
    const root = deps.root;
    if (!root) return;
    if (!tried) {
      tried = true;
      Promise.resolve(deps.aircraft.list())
        .then(n => {
          names = n || [];
          if (!names.includes(st.ac) && names.length) st.ac = names.includes('F-16CM-50') ? 'F-16CM-50' : names[0];
          ac = null;
          ready = true;
          draw(false);
        })
        .catch(() => {
          names = [];
          ready = true;
          draw(false);
        });
      return;
    }
    if (ready) {
      const l = deps.loadout && deps.loadout(),
        sig = l ? [l.ac, l.gw, l.fuel, l.drag].join('|') : '';
      if (sig && sig != lastSig) {
        lastSig = sig;
        if (fromDatacard()) return;
      }
    }
    if (!ac && !loading && noData != st.ac) {
      pick(st.ac);
      return;
    }
    const tabs = `<div class="wtabs" role="tablist">${MODES.filter(([k]) => k != 'aar' || deps.aar)
      .map(
        ([k, l]) =>
          `<button type="button" role="tab" class="${st.mode == k ? 'on' : ''}" data-mode="${k}">${l}</button>`
      )
      .join(
        ''
      )}${aarOn() ? '<button type="button" class="btn wtcard" data-aarfill title="Write the onload of the lead in AAR fuel on the datacard. The button is dim when the datacard has it.">Fill datacard</button><button type="button" class="btn wtcard" data-aarcard title="Kneeboard cards of the refuelling: Smart AAR and the classic card with the map">Add card</button>' : ''}</div>`;
    // AAR: its own page in the middle and right columns (core/aarpage.js); a slider of the left column only computes it again
    if (aarOn()) {
      if (keepLeft && root.querySelector('#aarl')) return deps.aar.update();
      root.innerHTML = `${tabs}<div class="wpg w3 ar"><div class="wpl">${inputs()}</div><div class="wpc" id="pfr" style="grid-column:2;grid-row:1;display:flex;flex-direction:column;gap:12px"></div><div class="wpr" id="pfr2"></div></div>`;
      wire(root, false);
      deps.aar.mount(root);
      return;
    }
    let r = { tiles: '', body: '' };
    if (ac) {
      try {
        r =
          st.mode == 'turn'
            ? turnTab()
            : st.mode == 'cruise'
              ? cruiseTab()
              : st.mode == 'plan'
                ? planTab()
                : fieldTab();
      } catch (e) {
        r = { tiles: '', body: `<p class="wperr">Could not compute: ${esc(e.message)}</p>` };
      }
    } else
      r.body = loading
        ? '<p class="hint">Reading the aircraft data…</p>'
        : '<p class="wperr">No performance data for this aircraft.</p>';
    if (keepLeft && root.querySelector('.wpl')) {
      const c = root.querySelector('#pfr');
      if (c) {
        c.innerHTML = r.tiles + r.body;
        splitSide();
        wire(root, true);
        return;
      }
    }
    root.innerHTML = `${tabs}<div class="wpg w2"><div class="wpl">${inputs()}</div><div class="wpc" id="pfr" style="grid-column:2;grid-row:1;display:flex;flex-direction:column;gap:12px">${r.tiles}${r.body}</div></div>`;
    splitSide();
    wire(root, false);
  }
  // Cruise and Turn: the last card (best range by altitude / specific excess power) goes to a third column, top right
  function splitSide() {
    const root = deps.root,
      grid = root.querySelector('.wpg');
    if (!grid) return;
    const old = grid.querySelector('#pfr2');
    if (old) old.remove();
    const two = st.mode == 'turn' || st.mode == 'cruise',
      cards = root.querySelectorAll('#pfr > .wcard'),
      trim = st.mode == 'field' && root.querySelector('#pfr > .wcard.trimc'), // Take-off & landing: the Roll trim card at the right (1.4.0-beta.74)
      side = st.mode == 'plan' && root.querySelector('#pfr > .wcard.fside'), // Fuel plan: the fuel along the route (1.4.0-beta.83)
      to = trim || side || (two && cards.length > 1 && cards[cards.length - 1]);
    grid.classList.toggle('w3', !!to);
    grid.classList.toggle('w2', !to);
    if (!to) return;
    const sd = document.createElement('div');
    sd.id = 'pfr2';
    sd.className = 'wpr';
    sd.append(to);
    grid.append(sd);
  }
  const prefs = () => ({
    reserve: st.lres,
    joker: st.jok,
    imcHold: st.imch,
    imcAlt: st.imca,
    ohalt: st.ohalt,
    ohspd: st.ohspd,
    lmode: st.lmode,
    lstores: st.lstores,
  });
  function wire(root, partial) {
    const upd = f => {
      save();
      if (deps.prefs && ['lres', 'jok', 'imch', 'imca', 'ohalt', 'ohspd'].includes(f)) deps.prefs.set(prefs());
      const g = root.querySelector('[data-gw]');
      if (g) g.textContent = fmt(gw()) + ' lb';
      draw(true);
    };
    if (!partial) {
      root.querySelectorAll('[data-mode]').forEach(
        b =>
          (b.onclick = () => {
            if (aarOn() && b.dataset.mode != 'aar') deps.aar.leave();
            st.mode = b.dataset.mode;
            save();
            draw(false);
          })
      );
      root.querySelectorAll('[data-set]').forEach(
        b =>
          (b.onclick = () => {
            st[b.dataset.set] = b.dataset.v;
            b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
            save();
            // the same choice as the Datacard (TO Spec, the head of the fuel column): the program draws the page again
            if (b.dataset.set == 'power' && deps.toPower) return deps.toPower.set(b.dataset.v);
            if (b.dataset.set == 'fuelcol' && deps.fuelCol) return deps.fuelCol.set(b.dataset.v);
            if (deps.prefs && (b.dataset.set == 'lmode' || b.dataset.set == 'lstores')) deps.prefs.set(prefs());
            draw(false);
          })
      );
      root.querySelectorAll('input[data-sl]').forEach(i => {
        i.oninput = () => {
          const f = i.dataset.sl;
          st[f] = +i.value;
          if (AUTO.includes(f)) {
            ov.add(f);
            const lb = i.closest('.slr').querySelector('label small');
            if (lb) lb.remove();
            const en = root.querySelector('[data-envnote]');
            if (en) {
              en.outerHTML = envNote();
              const er = root.querySelector('[data-envreset]');
              if (er)
                er.onclick = ev => {
                  ev.preventDefault();
                  ov.clear();
                  draw(false);
                };
            }
          }
          const em = root.querySelector(`[data-em="${f}"]`);
          if (em) em.innerHTML = emHtml(f, i.value);
          if (f == 'fuel' || f == 'lfuel' || f == 'lres') {
            i.closest('.slr').classList.toggle('bad', overMax(f, i.value));
            const mx = root.querySelector(`[data-max="${f}"]`);
            if (mx) mx.textContent = maxLab(f, i.value);
          }
          upd(f);
        };
      });
      root.querySelectorAll('select[data-pick]').forEach(
        s =>
          (s.onchange = () => {
            st.ac = s.value;
            st.tank = 0; // an aircraft chosen by hand: its tanks are not known
            ac = null;
            save();
            pick(s.value, true);
          })
      );
      const er = root.querySelector('[data-envreset]');
      if (er)
        er.onclick = e => {
          e.preventDefault();
          ov.clear();
          draw(false);
        };
      const ab = /** @type {HTMLButtonElement|null} */ (root.querySelector('[data-aarcard]'));
      if (ab) ab.onclick = () => deps.aar.addCard(ab);
      const af = root.querySelector('[data-aarfill]');
      if (af) /** @type {HTMLElement} */ (af).onclick = () => deps.aar.fill();
      const dc = root.querySelector('[data-dc]');
      if (dc) dc.onclick = fromDatacard;
      const bm = root.querySelector('[data-bestm]');
      if (bm)
        bm.onclick = () => {
          st.mach = 0;
          save();
          draw(false);
        };
      const rw = root.querySelector('[data-rwy]');
      if (rw)
        rw.onchange = () => {
          const v = Math.max(0, +rw.value || 0);
          if (deps.runway) deps.runway.set(v);
          else st.rwy = v;
          save();
          draw(false);
        };
    }
  }
  return {
    refresh: () => {
      tried = false;
      ready = false;
      ac = null;
      names = [];
      lastSig = '';
      noData = '';
    },
    render: () => {
      if (!deps.root.isConnected || deps.root.closest('.hide')) return;
      if (deps.prefs) {
        const p = deps.prefs.get();
        if (p) {
          if (p.reserve != null) st.lres = p.reserve;
          if (p.joker != null) st.jok = p.joker;
          if (p.imcHold != null) st.imch = p.imcHold;
          if (p.imcAlt != null) st.imca = p.imcAlt;
          if (p.ohalt != null) st.ohalt = p.ohalt;
          if (p.ohspd != null) st.ohspd = p.ohspd;
          if (p.lmode != null) st.lmode = p.lmode;
          if (p.lstores != null) st.lstores = p.lstores;
        }
      }
      draw(false);
    },
    root: deps.root,
    state: () => st,
    setState: o => {
      st = { ...st, ...o };
      save();
    },
    calc: () => ac,
    fromDatacard,
    leave: () => {
      if (aarOn()) deps.aar.leave();
    },
    // AAR: the fastest level flight (KTAS) at military power at an altitude, with the aircraft and load of the page; null without the aircraft data
    topMil: alt => (ac ? P.topMil(ac, { ...base(), alt }) : null),
    // AAR (core/aarpage.js): the fuel plan of a flight with the aircraft and load of the page; need(k): the fuel to fly on from the steerpoint k and land
    fuelFor: wps => {
      if (!ac || !wps || wps.length < 2) return null;
      const o = {
        ...base(),
        empty: empty(),
        stores: st.stores,
        reserve: st.lres,
        jokerMargin: st.jok,
        loaded: st.fuel,
        wind: deps.wind,
        wx: deps.wx, // the same weather every 2 NM and the same take-off as the Fuel plan (1.4.0-beta.83)
        to: { power: pwr() },
      };
      // need(k) is asked many times while the AAR page looks for the join: each k is worked out once (1.4.0-beta.83)
      const needs = new Map();
      return {
        plan: fuelPlan(ac, wps, o),
        need: k => {
          if (!needs.has(k)) needs.set(k, fuelPlan(ac, wps.slice(k), { ...o, loaded: null }).rows[0].minExact);
          return needs.get(k);
        },
        loaded: st.fuel,
        joker: st.jok,
        cap: Number.isFinite(fuelMax()) ? fuelMax() : st.fuel, // the tanks full: internal and drop tanks
      };
    },
  };
}
