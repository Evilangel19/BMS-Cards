// Part of the datacard core (prototype logic, moved as-is from cam-core.js).
import { isShipBase, SHIP_DECK_FT } from './carriers.js';
import {
  FORMS,
  isHiFi,
  hasAcData,
  acOf,
  actName,
  clean,
  csOf,
  els0,
  hms,
  legKt,
  legKtOf,
  locBE,
  mach,
  nAcf,
  loadGroups,
  nearAb,
  opWin,
  rmf,
  tcnStr,
} from './flight.js';
import { tcnFor } from '../rules/airbase.js';
import { geoLL } from '../rules/geo.js';
import { pickTankers, survRows, svc, onStation } from '../rules/support.js';
import { ephem } from '../rules/ephemerides.js';
import { mapUnits } from './mapdata.js';
import { wezOf, wezText, wezSams } from './wez.js';
import { escShort, csShort } from './mdcfill.js';
import { rackLoad, weaponClass } from '../bmsdata/bmsdata.js';
import { vhfPreset } from './radioplan.js';
import { toMag } from './magvar.js';
// ld: which group of aircraft with the same loadout the loadout rows, weights and drag describe (see loadGroups); the label goes into F.ldsel when there is more than one
// a target in the notes: the long words of the unit names shortened, so that the line holds at a size that reads
const tgtShort = t =>
  String(t || '')
    .replace(/\bBattalion\b/g, 'Bn')
    .replace(/\bBrigade\b/g, 'Bde')
    .replace(/\bRegiment\b/g, 'Rgt')
    .replace(/\bDivision\b/g, 'Div')
    .replace(/\bCompany\b/g, 'Co')
    .replace(/\bSquadron\b/g, 'Sqn')
    .replace(/\bHeadquarters\b/g, 'HQ')
    .replace(/\bBase Defense\b/g, 'Base Def')
    .replace(/\bAir Defense\b/g, 'AD');
// the weight (lb) on each station of a loadout, index = station (0 the gun, 1-9 the wing and centre stations, then the pods): the stores, the fuel of
// the tanks and the pylon and rack of the station (as the Gross Wgt below). For the roll trim of an asymmetric take-off (core/trim.js)
export function stationLoads(D, L0, ty) {
  const w = (L0 && L0.ids ? L0.ids : []).map(() => 0),
    hp = D.hp && D.hp[ty];
  (L0 && L0.ids ? L0.ids : []).forEach((id, k) => {
    const c = L0.cn[k],
      q = D.wt[id];
    if (!id || !c || id == 492) return;
    if (q) w[k] += q[0] * c;
    if (D.tf[id]) w[k] += D.tf[id] * c;
    if (D.rk && hp && hp[k] && hp[k] != '0') {
      const r = rackLoad(D.rk, hp[k], id, weaponClass(D.wn[id], !!D.tf[id]));
      if (r) w[k] += r.w;
    }
  });
  return w;
}
function fillCard(C, f, ld = 0) {
  const D = C.D,
    F = {},
    w = f.wps,
    S = D.S,
    LG0 = loadGroups(f),
    LG = LG0[Math.max(0, Math.min(ld | 0, LG0.length - 1))];
  if (LG0.length > 1) F.ldsel = LG.label;
  const abRow = (i, o) => {
    const a = D.ab[o[0]];
    const f3 = v => (v ? (v / 1000).toFixed(3) : '');
    [
      clean(o[1]),
      tcnFor(C, o, a),
      f3(a[12]),
      f3(a[13]),
      isShipBase(o) ? String(SHIP_DECK_FT) : C.D.el[o[0]] || '', // a ship: the deck about 60 ft above the sea (assumed; the elevation of its objective in the files is negative)
      '',
      a[7] ? (a[7] / 100).toFixed(2) : '',
      f3(a[5]), // 7: tower (only the MDC format uses it, for its audio presets)
    ].forEach((v, j) => (F[`ab${i}_${j}`] = v));
  };
  const tk = w.find(p => p.act == 1),
    lands = w.filter(p => p.act == 7),
    dep = tk && nearAb(C, tk.x, tk.y),
    arr = lands[0] && nearAb(C, lands[0].x, lands[0].y),
    alt = lands.length > 1 && nearAb(C, lands[lands.length - 1].x, lands[lands.length - 1].y);
  if (dep) {
    abRow(0, dep);
    F.__dep = [(dep[1].match(/\((\w+)\)/) || [])[1] || clean(dep[1]), dep[2], dep[3], tk.arr];
  }
  if (arr) abRow(1, arr);
  if (alt && alt != arr) abRow(2, alt);
  F.__ab = [dep, arr, alt && alt != arr ? alt : null];

  // the notes: one section a label, the label and the cells of a line divided by tabs (the card draws the label in a narrow column on the left and the
  // cells in columns): "TWR\tGunsan 292.300/128.500 · ATIS 120.225", "UHF2\tDL3 229.200\tPR4 288.775\tJR2 274.350", "TGT\tBT7 Munchon City 04:01"
  F.free = [dep, arr, alt]
    .filter((o, i, a) => o && a.indexOf(o) == i)
    .map((o, i) => {
      const a = D.ab[o[0]],
        q = v => (v / 1000).toFixed(3);
      return `${i ? '' : 'TWR'}\t${
        clean(o[1])
          .replace(/VOR\/DME/i, 'VOR')
          .replace(
            /\s*\b(Highway\s*Strip|Air\s*Strip|Airstrip|Airfield|Airport|Airbase|Air Base|Intl|International|AAF|AFB|AB)\b/gi,
            ''
          )
          .replace(/\s+/g, ' ')
          .trim() || clean(o[1])
      } ${q(a[5])}/${q(a[6])} · ATIS ${q(a[15])}`;
    })
    .join('\n');
  // a big package (more than three flights): the callsigns of the notes in the short form of Link 16 ("Devil 3" -> "DL3"), three backups a line
  const many = els0(C, f).length > 3,
    csN = e => (many ? csShort(csOf(C, e)) : csOf(C, e));
  {
    const bk = els0(C, f)
      .map(e => {
        const r = rmf(C, csOf(C, e))[2];
        return r ? csN(e) + ' ' + r : '';
      })
      .filter(Boolean);
    const rows = [],
      per = many ? 3 : 2;
    for (let i = 0; i < bk.length; i += per) rows.push((i ? '' : 'UHF2') + '\t' + bk.slice(i, i + per).join('\t'));
    if (bk.length) F.free += (F.free ? '\n' : '') + rows.join('\n');
  }
  const nAc = nAcf(f);
  for (let i = 0; i < 4; i++)
    if (i < nAc) {
      const fi = Math.max(
        0,
        els0(C, f).findIndex(e => e.id.n == f.id.n && e.id.c == f.id.c)
      );
      const sq = C.byId[f.sqd.n + ':' + f.sqd.c],
        pid = f.pilots[i],
        rec = pid != 255 && sq && sq.pil && sq.pil[pid];
      if (rec && rec.id > 0 && C.D.pn[rec.id - 1]) F[`fl${i}_0`] = C.D.pn[rec.id - 1];
      F[`fl${i}_2`] = [12, 22, 75, 85][i] + fi + 'Y';
      F[`fl${i}_1`] = fi + 1 + '-' + (i + 1);
      F[`fl${i}_5`] = '1688';
    }
  const P = C.byId[f.pkg.n + ':' + f.pkg.c],
    els = ((P && P.els) || []).map(e => C.byId[e.n + ':' + e.c]).filter(Boolean);
  els.slice(0, 5).forEach((e, i) => {
    const n = nAcf(e);
    [
      csOf(C, e),
      `${n} ${acOf(C, e)}`,
      rmf(C, csOf(C, e))[0],
      rmf(C, csOf(C, e))[1],
      '',
      12 + i + 'Y',
      S[300 + e.omis] || '',
    ].forEach((v, j) => (F[`pk${i}_${j}`] = v));
  });

  // the intra-flight UHF (UHF2, backup) of the first flight of the package: UHF preset 15 of the DTC (core/radioplan.js)
  F.rd_u15 = els.length ? rmf(C, csOf(C, els[0]))[2] || '' : '';
  // MDC format, mission timing: the flights of the package (callsign, aircraft, hold, altitude, frequency, push, target, time on target); the times and the altitude
  // come from the steerpoints of the flight (Holding, Push, the action steerpoints)
  els.slice(0, 8).forEach((e, i) => {
    const hm = ms => {
        const t = Math.floor(ms / 1000) % 86400;
        return String((t / 3600) | 0).padStart(2, '0') + ':' + String(((t % 3600) / 60) | 0).padStart(2, '0');
      },
      wp = e.wps || [],
      at = a => (wp.find(p => p.act == a && p.arr) || {}).arr,
      hold = wp.find(p => p.act == 8 && p.arr),
      act = wp.find(p => ![0, 1, 2, 3, 4, 7, 8].includes(p.act)),
      sv0 = svc(C, e),
      ty = acOf(C, e)
        .replace(/\s*ROK\w*$/, '')
        .replace(/-\d+$/, '');
    [
      csOf(C, e),
      `${nAcf(e)}x\n${ty}`,
      hold ? hm(hold.arr) + (hold.dep && hold.dep > hold.arr ? '-' + hm(hold.dep) : '') : '',
      act && act.z ? String(act.z * 10) : '',
      rmf(C, csOf(C, e))[0],
      at(2) ? hm(at(2)) : '',
      escShort((sv0 && sv0.tgt) || ''),
      String((sv0 && sv0.tm) || (e.wps ? opWin(e) : '')).replace(/\s+-\s+/g, '-'),
    ].forEach((v, j) => (F[`rc${i}_${j}`] = v));
  });
  w.forEach((p, i) => {
    if (i > 23) return;
    F[`fp${i}_0`] = actName(w, i, S[300 + f.omis] || '');
    if (i < 15) {
      // the MDC format: steerpoint number, position and leg time
      F[`fp${i}_st`] = String(i + 1);
      const m = /^([NS].*?')\s+([EW].*)$/.exec(geoLL(C, p.x, p.y));
      if (m) {
        F[`fp${i}_8`] = m[1];
        F[`fp${i}_9`] = m[2];
      }
    }
    if (nAc > 1 && p.act != 4) {
      F[`fp${i}_7`] =
        p.act == 7
          ? 'Echelon'
          : p.z * 10 < 5000
            ? 'Trail'
            : FORMS[p.form & 7] || ((p.form & 7) == 0 && p.form & 128 ? 'Spread' : '');
    }
    F[`fp${i}_1`] =
      hms(p.arr) +
      (p.dep && p.dep - p.arr >= 60000 && p.act != 7 && p.act != 1
        ? '-' + (Math.floor(p.dep / 3600000) == Math.floor(p.arr / 3600000) ? hms(p.dep).slice(3) : hms(p.dep))
        : '');
    const az = p.z * 10;
    F[`fp${i}_5`] = az ? String(az) : '0';
    const lf = w.findIndex(z => z.act == 7),
      sp = lf >= 0 && i > lf && (p.act == 4 || p.act == 7);
    if (i && (p.arr || sp)) {
      const q = sp ? w[lf] : w[i - 1],
        dx = p.x - q.x,
        dy = p.y - q.y,
        nm = Math.hypot(dx, dy) * 0.539957;
      F[`fp${i}_2`] = String(
        Math.round(toMag((Math.atan2(dx, dy) * 180) / Math.PI, (p.x + q.x) / 2, (p.y + q.y) / 2)) % 360
      ).padStart(3, '0'); // magnetic, as the HSI
      F[`fp${i}_3`] = nm.toFixed(1);
      const dt = (p.arr - (q.dep || q.arr)) / 1000;
      if (dt > 0 && q.arr) {
        if (i < 15) {
          const q2 = Math.round(dt);
          F[`fp${i}_10`] = String(Math.floor(q2 / 60)).padStart(2, '0') + ':' + String(q2 % 60).padStart(2, '0');
        }
      }
      const gs = sp ? legKt(q, p) : legKtOf(C, f, i);
      if (gs || (dt > 0 && q.arr))
        F[`fp${i}_4`] = `${Number(mach(gs, az).toFixed(2)).toString().replace(/^0\./, '.')} / ${gs}`;
    }
  });
  {
    const ty0 = acOf(C, f);
    if (isHiFi(ty0) || hasAcData(D, ty0))
      w.forEach((p, i) => {
        if (i < 24 && p.act == 7) {
          F[`fp${i}_4`] = '- / 300';
          F[`fp${i}_5`] = '1500';
        }
      });
  }
  w.forEach((p, i) => {
    if (i < 24) for (let c = 1; c <= 7; c++) if (!F[`fp${i}_${c}`]) F[`fp${i}_${c}`] = '---';
  });
  {
    const ti = w.findIndex(p => p.act == 1),
      li = w.findIndex(p => p.act == 7),
      hm5 = i => (i >= 0 && i < 24 ? String(F[`fp${i}_1`] || '').slice(0, 5) : '');
    F.to_time = hm5(ti);
    F.ld_time = hm5(li);
  } // take-off and landing time for the top block of the MDC format
  const ws = {};
  LG.ids.forEach((id, k) => {
    const c = LG.cn[k];
    if (id && c && id != 492) {
      // a fuel tank keeps its size, not the aircraft it is made for: "Tank F-15C 600gal" -> "Tank 600gal"
      const n = String(D.wn[id] || '#' + id).replace(
        /^((?:Fuel\s+)?Tank)\s+(?:[A-Z]{1,3}(?:\/[A-Z]{1,2})?-?\d+[A-Z]*\s+)+(?=\d)/i,
        '$1 '
      );
      ws[n] = (ws[n] || 0) + c;
    }
  });
  const g = { aa: [], ag: [], ecm: [], tanks: [] };
  Object.entries(ws).forEach(([n, c]) => {
    const s = c + 'x ' + n;
    g[
      /^AIM|^AA-/i.test(n)
        ? 'aa'
        : /tank|fuel|370|300 ?gal|TK/i.test(n)
          ? 'tanks'
          : /ALQ|HTS|AAQ|sniper|lantirn|litening|pod|AN\//i.test(n)
            ? 'ecm'
            : 'ag'
    ].push(s);
  });
  for (const k in g) F[k] = g[k].join(', ');
  {
    const L0 = LG,
      ty = acOf(C, f).replace(/\s*ROK\w*$/, ''),
      ew = D.ew[ty];
    let wl = 0,
      dg = 0,
      fu = (D.fi && D.fi[ty]) || 7162;
    L0.ids.forEach((id, k) => {
      const c = L0.cn[k],
        q = D.wt[id];
      if (id && c && id != 492 && q) {
        wl += q[0] * c;
        dg += q[1] * c;
        if (D.tf[id]) fu += D.tf[id] * c;
      }
    });
    // the pylons and racks of each station (BmsRack.dat + the hardpoint groups of the aircraft file) weigh and drag too: BMS counts them in Munitions and Drag Factor
    {
      const hp = D.hp && D.hp[ty];
      if (D.rk && hp)
        L0.ids.forEach((id, k) => {
          const c = L0.cn[k];
          if (!id || !c || id == 492 || !hp[k] || hp[k] == '0') return;
          const r = rackLoad(D.rk, hp[k], id, weaponClass(D.wn[id], !!D.tf[id]));
          if (r) {
            wl += r.w;
            dg += r.d;
          }
        });
    }
    if (ew && (isHiFi(ty) || hasAcData(D, ty))) {
      F.drag = String(dg + 1);
      F.fuel = String(fu);
      F.gw = String(ew + fu + wl);
    }
  }
  F.cs = csOf(C, f);
  F.vhfp = vhfPreset(F); // the VHF preset of the flight, by its place in the package table (VHF 15 the first): the cell left of Callsign
  F.pkg = P ? String(P.campId) : '';
  F.mis = C.name;
  const hm = ms => {
    const s = Math.floor(ms / 1000) % 86400,
      q = n => String(n).padStart(2, '0');
    return q((s / 3600) | 0) + ':' + q(((s % 3600) / 60) | 0);
  };
  const win = (u, codes) => {
    let ws = u.wps.filter(p => codes.includes(p.act));
    if (!ws.length) {
      let b = null,
        bd = 0;
      u.wps.forEach(p => {
        if (p.act == 7 || p.act == 8 || p.act == 1) return;
        const d = (p.dep || p.arr) - p.arr;
        if (d > bd) {
          bd = d;
          b = p;
        }
      });
      ws = b ? [b] : [];
    }
    if (!ws.length) return '';
    const a = ws[0].arr,
      e = ws[ws.length - 1].dep || ws[ws.length - 1].arr;
    return a && e ? hm(a) + ' - ' + hm(e) : '';
  };
  const sup = (id, i) => {
    const u = id && (id.kind ? id : C.byId[id.n + ':' + id.c]);
    if (u && u.kind == 'flight') {
      F['sn' + i] = win(u, i < 2 ? [24, 4] : [20]);
      F[`su${i}_0`] = `${csOf(C, u).replace(' ', '')} - ${acOf(C, u)}`;
      F[`su${i}_1`] = tcnStr(u.tcn && u.tcn[0], u.band && u.band[0]);
      F[`su${i}_2`] = rmf(C, csOf(C, u))[0];
      F[`su${i}_v`] = rmf(C, csOf(C, u))[1]; // the VHF of the support aircraft (the DTC presets 5 and 13 have it; not shown on the card)
      F[`su${i}_3`] = locBE(C, u, null);
      if (i == 0) {
        // altitude of the tanker at its action steerpoints (the track), in feet
        const az =
          u.wps.find(p => [24, 4].includes(p.act) && p.z) ||
          u.wps.find(p => ![0, 1, 2, 3, 7, 8].includes(p.act) && p.z);
        F.tk_alt = az ? String(az.z * 10) : '';
        F.__tkxy = az ? [az.x, az.y] : null; // the track of the tanker: TANK J/B (Performance, app/perf.js)
      }
      F[`sn${i}`] = opWin(u);
      // a tanker that is not on station during the package of the flight (the tanker of the package, later): the pilot must stay longer to refuel
      if (i < 2 && F[`sn${i}`] && !onStation(C, f, u)) F[`sn${i}`] += ' NOT ON STA';
    }
  };
  F.__tkxy = null;
  if (P) {
    const mem = u => u === f || els.some(e => e.id.n == u.id.n && e.id.c == u.id.c),
      used = [],
      U = id => id && (id.kind ? id : C.byId[id.n + ':' + id.c]),
      put = (id, i, est = false) => {
        const u = U(id);
        if (!u || u.kind != 'flight' || mem(u) || used.includes(u)) return false;
        used.push(u);
        sup(u, i);
        // not assigned by the campaign: an allied flight on station, chosen by the program; the asterisk goes after the callsign ("Dragnet3* - RC-135W")
        if (est) F[`su${i}_0`] = String(F[`su${i}_0`]).replace(/^(\S+)( - |$)/, '$1*$2');
        return true;
      };
    let r = 0;
    pickTankers(C, f, P).forEach(u => {
      if (r < 2 && put(u, r)) r++;
    });
    // AWACS and JSTARS: the ones of the package, else an allied flight on station (an estimate, marked with an asterisk: survRows)
    const pk = C.units.filter(u => u.kind == 'flight' && mem(u));
    survRows(C, f, P, [...used, ...pk]).forEach(([u, i, est]) => put(u, i, est));
  }
  // WEZ exposure time, after the TOT: from the entry into the first ring of an enemy SAM (spotted, radar alive: the rings of the map) to the exit from the last,
  // the minutes really spent inside and the SAM with the largest ring crossed. For this flight (primary) and for the flight of the secondary.
  let SAMS = null;
  const wez = (e, name) => {
    try {
      if (!SAMS) SAMS = wezSams(mapUnits(C, f.owner, f));
      return wezText(wezOf(e.wps, SAMS), name);
    } catch (x) {
      return '';
    }
  };
  // the whole line: each card format drops the name of the SAM when its cell is too short (cardview wezFit)
  const withWez = (tm, e) => [tm, wez(e, true)].filter(Boolean).join(' · ');
  const sv = svc(C, f);
  if (sv) {
    F.pri = sv.tgt;
    F.d1 = withWez(sv.tm, f);
    F.ll1 = sv.ll;
  } else {
    const z = wez(f, true);
    if (z) F.d1 = z;
  }
  const oth = els
    .filter(e => !(e.id.n == f.id.n && e.id.c == f.id.c) && !(sv && sv.fl && sv.fl === e))
    .map(e => ({ e, s: svc(C, e) }))
    .filter(x => x.s)
    // another HAVCAP of the same asset: its CAP, not the asset again
    .map(x => (sv && sv.fl && x.s.fl === sv.fl ? { ...x, s: { ...x.s, tgt: x.s.nm } } : x));
  if (oth.length) {
    F.sec = oth[0].s.tgt;
    F.d2 = withWez(oth[0].s.tm, oth[0].e);
    F.ll2 = oth[0].s.ll;
    if (oth.length > 1)
      F.free =
        (F.free ? F.free + '\n' : '') +
        oth
          .slice(1)
          .map(
            (x, i) =>
              (i ? '' : 'TGT') +
              '\t' +
              csN(x.e) +
              ' ' +
              tgtShort(many ? escShort(x.s.tgt) : x.s.tgt) +
              ' ' +
              String(x.s.tm || '')
                .replace(/(\d\d:\d\d):00\b/g, '$1')
                .replace(/\s+-\s+/g, '-')
          )
          .join('\n');
  }
  {
    const ep = ephem(C, f);
    if (ep) F.eph = ep;
  }
  return F;
}
export { fillCard };
