// TacRef of Falcon BMS: the entries of Data\TerrData\TacRefDB.xml (ISO-8859-1) and what the RWR shows for each of them.
// The RWR comes from the game data, not from the RwrData of the TacRef (it is old: 67 entries differ from the game, checked 2026-12-17):
// ClassTable of the entry -> Falcon4_VCD (CtIdx, RadarIdx) -> Falcon4_RCD (Name, RwrSymbol, RwrSound, RadarDatIdx) -> Sim\Radar\*.dat
// (Rwrsymbol / Rwrsound / Band of each mode, CustomSymbolType). A SAM launcher without its own radar takes the radars of its battalion
// (Falcon4_UCD VehicleCtIdx_n). Sound numbers -> files: Data\Sounds\F4SndTbl.textproto (BMS 4.36 and later) or F4SndTbl.txt.
// Pure: text in, data out (no file access, no DOM).

import { allyOf, hostileOf } from '../core/coalitions.js';

// Categories and sub-categories, with the names of the TacRef screen of BMS (Data\Art\TacRef\TacRef.scf). 8700 "Other" is hidden, as BMS does.
export const CATS = {
  8100: 'Aircraft',
  8200: 'Vehicles',
  8300: 'Vessels',
  8400: 'Missiles',
  8500: 'Bombs',
  8600: 'Stores',
};
export const SUBS = {
  8110: 'Fighters',
  8120: 'Multi-Role',
  8130: 'Attack',
  8140: 'Bombers',
  8150: 'Helicopters',
  8160: 'C3IRSEW',
  8170: 'Support',
  8210: 'Tanks',
  8220: 'IFV',
  8230: 'Artillery',
  8240: 'SAM',
  8250: 'AAA',
  8260: 'Radar',
  8270: 'Support',
  8310: 'Carriers',
  8320: 'Cruisers',
  8330: 'Frigates',
  8340: 'Destroyers',
  8350: 'Submarines',
  8360: 'Other',
  8370: 'Support',
  8410: 'A-A IR',
  8420: 'A-A radar',
  8430: 'ASM',
  8440: 'ARM',
  8450: 'AGM',
  8460: 'SAM',
  8470: 'SSM',
  8510: 'GP',
  8520: 'LGB',
  8530: 'GPS',
  8540: 'CBU',
  8550: 'Incendiary',
  8560: 'Anti-runway',
  8570: 'Other',
  8610: 'Fuel',
  8620: 'Recon',
  8630: 'ECM',
  8640: 'CM',
  8650: 'Targeting',
  8660: 'Launchers',
  8670: 'Other',
};
export const catOf = e => Math.floor(e.c / 100) * 100;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unxml = s =>
  String(s).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, k) =>
    k[0] == '#'
      ? String.fromCharCode(k[1] == 'x' || k[1] == 'X' ? parseInt(k.slice(2), 16) : +k.slice(1))
      : ENT[k.toLowerCase()]
  );
export const tag = (b, k) => {
  const m = String(b).match(new RegExp('<' + k + '>([\\s\\S]*?)</' + k + '>'));
  return m ? m[1].trim() : '';
};
// the records of an XML table of BMS: <TAG Num="n"> ... </TAG> -> Map(n -> body)
export function xmlRecs(text, name) {
  const R = new Map();
  for (const m of String(text).matchAll(new RegExp('<' + name + ' Num="(\\d+)">([\\s\\S]*?)</' + name + '>', 'g')))
    R.set(+m[1], m[2]);
  return R;
}

// TacRefDB.xml -> [{i, n, c (sub-category), ct (ClassTable), p (picture), s: [[title, [lines]]], d (text), r: [[image, search tone, lock tone, name]]}]
export function parseTacRef(text) {
  const out = [];
  for (const m of String(text).matchAll(/<TacRefData Num="\d+">([\s\S]*?)<\/TacRefData>/g)) {
    const b = m[1],
      md = tag(b, 'MainData'),
      c = +tag(md, 'SubCategoryId');
    if (!c || c >= 8700) continue;
    const s = [...b.matchAll(/<CategoryData Num="\d+">([\s\S]*?)<\/CategoryData>/g)].map(x => [
      unxml(tag(x[1], 'CategoryTitle')),
      unxml(tag(x[1], 'CategoryDescription'))
        .split(/\r?\n/)
        .map(l => l.trim()),
    ]);
    // blank lines inside a section separate two items (two guns, two projectiles): one blank line is kept, not more
    for (const x of s) x[1] = x[1].filter((l, j, a) => l || (j > 0 && a[j - 1] && j < a.length - 1));
    const r = [...b.matchAll(/<RwrData>([\s\S]*?)<\/RwrData>/g)]
      .map(x => [+tag(x[1], 'Image'), +tag(x[1], 'SearchTone'), +tag(x[1], 'LockTone'), unxml(tag(x[1], 'Name'))])
      .filter(x => x[3] && !/^no radar$/i.test(x[3]));
    out.push({
      i: out.length,
      n: unxml(tag(md, 'Name')).replace(/\s+/g, ' ').trim(),
      c,
      ct: +tag(md, 'ClassTable'),
      p: tag(md, 'PicName'),
      s,
      d: unxml(tag(b, 'DescriptionData'))
        .replace(/[ \t]+\r?\n/g, '\n')
        .trim(),
      r,
    });
  }
  return out;
}

// The sound table of BMS: index -> file, relative to Data\Sounds (backslashes). The .textproto has "filename" and "index" in each sfx_defs
// block; the old .txt has one row per sound, in the order of the index (the "# n" comments are not reliable: two say 186).
export function parseSoundTable(text) {
  const T = new Map(),
    s = String(text);
  if (/sfx_defs\s*\{/.test(s)) {
    for (const m of s.matchAll(/sfx_defs\s*\{([\s\S]*?)\}/g)) {
      const f = m[1].match(/filename:\s*"([^"]*)"/),
        i = m[1].match(/(?:^|\n)\s*index:\s*(\d+)/);
      if (f && i) T.set(+i[1], f[1].replace(/\\\\/g, '\\'));
    }
    return T;
  }
  let i = 0;
  for (const l of s.split(/\r?\n/)) {
    if (!l.trim() || /^\s*#/.test(l)) continue;
    const f = l.split('\t')[0].trim();
    if (/\.ogg$|\.wav$/i.test(f)) T.set(i++, f);
  }
  return T;
}

// Data\Sim\Radar\<name>.dat -> {idx, t (CustomSymbolType: 1 aircraft, 2 SAM fire control, 3 AAA, 4 search, 5 naval), s/a/g (symbol of
// search, acquisition, guidance), ss/sa/sg (sound numbers), bs/ba/bg (bands), ps/pa/pg (PRI, 0 when the file has none), ys/ya/yg (kind of
// signal: P pulse, D pulse-Doppler, C continuous wave), ov (RwrsymbolALR93Override, the last one of the file; null when there is none)};
// null when it is not a radar file
export function parseRadarDat(text) {
  const s = String(text),
    m = s.match(/^\s*Indx\s+(\d+)/);
  if (!m) return null;
  const v = k => {
    const x = s.match(new RegExp('^\\s*' + k + '\\s+(\\S+)', 'm'));
    return x ? x[1] : '';
  };
  return {
    idx: +m[1],
    t: +v('CustomSymbolType') || 0,
    s: +v('Rwrsymbolsearch1') || 0,
    a: +v('Rwrsymbolacuire') || 0,
    g: +v('Rwrsymbolguide') || 0,
    ss: +v('Rwrsoundsearch1') || 0,
    sa: +v('Rwrsoundacuire') || 0,
    sg: +v('Rwrsoundguide') || 0,
    bs: v('Bandsearch1') || '?',
    ba: v('Bandacuire') || '?',
    bg: v('Bandguide') || '?',
    ps: +v('PRIsearch1') || 0,
    pa: +v('PRIacuire') || 0,
    pg: +v('PRIguide') || 0,
    ys: v('Typesearch1'),
    ya: v('Typeacuire'),
    yg: v('Typeguide'),
    // Snow_Drift.dat of BMS 4.38.2 has it twice (-1, then 68): the last one is kept
    ov: (o => (o.length ? +o[o.length - 1][1] : null))([...s.matchAll(/^\s*RwrsymbolALR93Override\s+(-?\d+)/gm)]),
  };
}

// The own symbol of the ALR-93 for a radar (RwrsymbolALR93Override of its file). The radar files of BMS 4.38.2 have the same field for the
// ALR-56, ALR-67, ALR-69, Carapace and SPS-1000, but only in Snow_Drift.dat and at -1: only the ALR-93 has symbols of its own.
// -1 or none: no own symbol; -1NN: the number NN; 65 to 90: the letter of that character code (69 E, 72 H, 80 P, 84 T); another positive
// value: the symbol of that number (156 = 20, as on the other receivers). Read from the data, not documented: checked against the ALR-93 table
// of the Threat Guide of BMS 4.38 (2026-12-21), 97 of 124 entries the same, the others where the guide is older (J-20 20, F-35 35,
// Rafale R, A-50 50 ...). Other negative values (-17 in SRD-5M_Kvantum.dat, probably -117) are not read.
// Returns '' (none), a text, or a symbol number (positive, not a letter).
export function alr93Text(ov) {
  if (ov == null || ov == -1) return '';
  if (ov <= -100) return String(-ov - 100);
  if (ov >= 65 && ov <= 90) return String.fromCharCode(ov);
  return ov > 0 ? ov : '';
}

// The ALR-93 code of an emitter that is not in its library (AAA, search, unknown, continuous wave): Dash-34 BMS 2.7.3.4.3, the first
// character from the PRI, the second from the band. A continuous-wave emitter shows CW and the band: "CW2" for the SA-5 and "CW3" for the
// LAV-AD in a BMS forum thread (2017, BMS 4.33), the same values as the radar files give.
const PRI_DIGIT = [
  [200, '0'],
  [300, '1'],
  [400, '2'],
  [500, '3'],
  [700, '4'],
  [900, '5'],
  [1200, '6'],
  [1500, '7'],
  [2000, '8'],
];
const BAND_DIGIT = { E: '1', F: '1', G: '2', H: '2', I: '3', J: '4' };
export function priCode(pri, band, kind) {
  const b = BAND_DIGIT[band] || '1';
  if (/^C/i.test(kind || '')) return 'CW' + b;
  if (!(pri > 0)) return '';
  return (PRI_DIGIT.find(x => pri <= x[0]) || [0, '9'])[1] + b;
}

// ---- the RWR of each entry
// SA-10 / SA-20 / Patriot (track-via-missile): no launch warning; the diamond from acquisition on (user, 2026-12-17/19)
const TVM = /^(SA-10|SA-20)|Flap Lid|Tombstone|Patriot|MIM-104|MPQ-53/;
// IR missiles the TacRef files under A-A radar or SAM, or gives an "Active" mode by mistake (AIM-92 Stinger, Tien Chien I)
const IRN = /Stinger|Tien Chien I$|FIM-92|HN-5|Mistral/;
// aircraft that carry only active radar missiles: their launch shows as an M in tracking (user, 2026-12-17; list to check in the game)
const ARHONLY = /^F-22|^F-35|^J-20|Eurofighter|Typhoon|Rafale|JAS-?39|Gripen/;
// attack aircraft with active radar missiles (AIM-120 on the AV-8B+, R-77 on the Su-39): the only attackers with a launch (user, 2026-12-21)
const ARHATK = /^AV-8B\+|^Su-39/;
// early warning and ground surveillance aircraft: a search contact only, one button as the bombers; the other support aircraft have no air-to-air
// missile, so no launch (the EA-18G has the AMRAAM) (user, 1.5.0-beta.118)
const AWACS = /^(A-50|E-2C|E-3A|E-8C)\b/;
const NOSHOT = e => e.c == 8170 || (e.c == 8160 && !/^EA-18G/.test(e.n));
// the RWR tone of an active radar missile (the TacRef gives it to the AIM-120 and the R-77)
const ARH_TONE = 'Twi\\amraam.ogg';
// an active radar missile by its TacRef text (not "semi-active", not "Fuse: Active radar")
const ARHX = /(?:type|guidance):[^|]*?(?<!semi[- ])(?<!semi)active radar|pulse doppler radar seeker/i;
// SAMs with IR missiles: their radars show, the launch does not (user, 2026-12-19)
const IRSAM = /SA-9 |SA-13 G|Avenger|Chaparral/;
// AAA entries with guns and missiles: they have a launch phase (user, 2026-12-21). By the name of the entry: the Gepard has the same
// radar in the game (Hot Shot) but guns only
const AAAL = /^SA-19 /;
// radars with no search and no acquisition phase (Snap Shot: range only; its radar file has a tone and a symbol for the guide phase
// only). The RWR shows the guide phase as search (user, 2026-12-21)
const RANGEONLY = /Snap Shot/;
// support vehicles the TacRef lists under SAM (M977 HEMTT, OE-349, AN/MSQ-104, 54K6E): no RWR (user, 2026-12-19)
const SUPPORT = /^(Command Post|Transport|AVLB)$/i;

// a value of the specifications: the first "Key: value" line whose key is one of keys (lower case)
export function specVal(e, keys) {
  for (const [, L] of e.s)
    for (const l of L) {
      const m = l.match(/^([^:]+):\s*(.+)$/);
      if (m && keys.includes(m[1].trim().toLowerCase())) return m[2].trim();
    }
  return '';
}
const specLines = (e, title) => (e.s.find(x => x[0] == title) || [0, []])[1];

// mode: {label, st (stage), sym (number | 'S' | 'SHIP'), band, snd (file in Data\Sounds), t (CustomSymbolType of the radar), n (the
// symbol number of the radar in this phase, also when sym is 'S'), a93 (own
// symbol of the ALR-93, alr93Text), pri (ALR-93 code from the PRI and the band, priCode)}
// stages: nails (aircraft, outer ring, no diamond), air (aircraft painting), srch / ewr / alt (search), acq, tvms / tvma (TVM search and
// acquisition), track, L (launch), tvmL (TVM launch), arhL (active missile in the air), arhA (active missile tracking)
// r: the radar of the mode, w: which phase of the radar file ('s' search, 'a' acquisition, 'g' guidance)
const mode = (label, st, sym, band, snd, r, w) => {
  const d = (r && r.d) || null;
  return {
    label,
    st,
    sym,
    band: band || '?',
    snd: snd || '',
    t: d ? d.t : 0,
    n: r ? (d && w && d[w]) || r.sym || 0 : 0,
    a93: d ? alr93Text(d.ov) : '',
    pri: d && w ? priCode(d['p' + w], d['b' + w], d['y' + w]) : '',
  };
};

/**
 * The RWR of every entry. g: {vcd, rcd, ucd: XML texts, dats: [parseRadarDat results], snd: Map index -> file}.
 * Returns Map(entry index -> {k, m: [mode], rad, irl, note}); k: air, arh, ir, sarh, fcr (SAM guided by the radar of its battery), none,
 * opt (optical gun), sam, sys (battalion), ship, aaa, ewr.
 * An entry with no RWR at all (a tank, a bomb, a truck) has no key.
 */
export function buildRwr(entries, g) {
  const V = xmlRecs(g.vcd, 'VCD'),
    R = xmlRecs(g.rcd, 'RCD'),
    U = xmlRecs(g.ucd, 'UCD'),
    DAT = new Map((g.dats || []).filter(Boolean).map(d => [d.idx, d])),
    SND = g.snd || new Map();
  const twi = n => {
    const f = SND.get(+n) || '';
    return /^twi\\/i.test(f) ? f : '';
  };
  const ct2v = new Map();
  for (const b of V.values()) ct2v.set(+tag(b, 'CtIdx'), b);
  const radOf = ct => {
    const v = ct2v.get(ct);
    if (!v) return null;
    const r = R.get(+tag(v, 'RadarIdx') || 0);
    if (!r) return null;
    const sym = +tag(r, 'RwrSymbol') || 0,
      n = tag(r, 'Name');
    if (!sym && n.startsWith('-')) return null;
    return { n, sym, d: DAT.get(+tag(r, 'RadarDatIdx')) || null, snd: twi(tag(r, 'RwrSound')) };
  };
  // the tone of a mode (Rwrsound... of the radar file), else the tone of the radar (RwrSound of Falcon4_RCD)
  const S = (r, w) => (r ? (r.d && twi(r.d[w])) || r.snd || '' : '');
  // the radars of the other vehicles of each battalion
  const bat = new Map();
  for (const b of U.values()) {
    const cts = [...b.matchAll(/<VehicleCtIdx_\d+>(\d+)</g)].map(x => +x[1]).filter(Boolean),
      rs = new Map([...new Set(cts)].map(c => [c, radOf(c)]));
    for (const c of cts) {
      if (!bat.has(c)) bat.set(c, new Map());
      for (const [c2, r] of rs) if (r && c2 != c) bat.get(c).set(r.n, r);
    }
  }
  const samModes = (r, tv, label) => {
    const d = r.d || { s: r.sym, a: r.sym, g: r.sym, bs: '?', ba: '?', bg: '?' },
      s1 = d.s || r.sym,
      a1 = d.a || r.sym,
      g1 = d.g || r.sym,
      srch = label ? 'Search · ' + label : 'Search',
      sn = S(r, 'ss'),
      sa = S(r, 'sa'),
      sg = S(r, 'sg');
    if (RANGEONLY.test(r.n)) return [mode(label ? 'Search · ' + label : 'Search', 'srch', 'S', d.bg, sg, r, 'g')];
    // SA-15 (Scrum Half): search and acquisition alternate 15 and M, no diamond (user, 2026-12-17)
    if (/Scrum/.test(r.n))
      return [
        mode(srch, 'alt', 20, d.bs, sn, r, 's'),
        mode('Acquisition', 'alt', 20, d.ba, sa, r, 'a'),
        mode('Tracking', 'track', g1, d.bg, sg, r, 'g'),
        mode('Launch', 'L', g1, d.bg, sg, r, 'g'),
      ];
    return [
      mode(srch, tv ? 'tvms' : 'srch', tv ? s1 : 'S', d.bs, sn, r, 's'),
      mode('Acquisition', tv ? 'tvma' : 'acq', a1, d.ba, sa, r, 'a'),
      mode('Tracking', 'track', g1, d.bg, sg, r, 'g'),
      mode('Launch', tv ? 'tvmL' : 'L', g1, d.bg, sg, r, 'g'),
    ];
  };
  const out = new Map();
  for (const e of entries) {
    const c = e.c,
      txt = e.s.map(s => s[1].join(' | ')).join(' | ');
    let r = radOf(e.ct),
      k = '',
      m = [];
    if (c == 8410 || IRN.test(e.n)) k = 'ir';
    else if (c == 8460 && !e.r.length)
      // a SAM: IR by its guidance line, else guided by the radar of its battery (user, 2026-12-21)
      k = e.s.some(([, L]) => L.some(l => /^Type:.*\b(I?IR|infrared)\b/i.test(l) && !/radar|command/i.test(l)))
        ? 'ir'
        : 'fcr';
    else if (c == 8420) {
      if ((e.r[0] && e.r[0][0] == 4) || ARHX.test(txt)) {
        k = 'arh';
        const s = (e.r[0] && twi(e.r[0][2])) || ARH_TONE;
        // "Active" (was "In the air"): M on the outer ring, no diamond; "Tracking": M with the diamond near the centre (user,
        // 2026-12-17; names 2026-12-21)
        m = [mode('Active', 'arhL', 4, 'I', ''), mode('Tracking', 'arhA', 4, 'I', s)];
      } else k = 'sarh';
    } else if (catOf(e) == 8100) {
      if (!r) k = 'none';
      else {
        const b = r.d ? r.d.bs : '?',
          sn = S(r, 'ss');
        k = 'air';
        // Search (Nails), Tracking (Spike), Launch: the brevity words are on the line under the scope, not on the buttons (user,
        // 2026-12-21). Search: the contact on the outer ring, no diamond. A radar with no tone in the game (Common\none.ogg: A-4,
        // Su-17/20/22) shows its name only. Bombers: no real tracking, one button with the radar name (user, 2026-12-21). Attack aircraft: no launch, except the ones with active radar
        // missiles (AV-8B+, Su-39). Aircraft with active radar missiles only: at launch the missile tone plays on the radar tone (user,
        // 2026-12-21; the ARH tone of the TacRef missiles AIM-120 and R-77 is Twi\amraam.ogg)
        if (!sn) m = [];
        else if (e.c == 8140) m = [{ ...mode(r.n, 'air', r.sym, b, sn, r, 's'), bomber: true }];
        else if (AWACS.test(e.n)) m = [{ ...mode(r.n, 'nails', r.sym, b, sn, r, 's'), bomber: true }];
        else {
          m = [mode('Search', 'nails', r.sym, b, sn, r, 's'), mode('Tracking', 'air', r.sym, b, sn, r, 's')];
          const arh = ARHONLY.test(e.n) || ARHATK.test(e.n);
          if ((e.c != 8130 || ARHATK.test(e.n)) && !NOSHOT(e)) {
            const L = mode('Launch', arh ? 'arhA' : 'L', r.sym, b, sn, r, 'g');
            if (arh) L.ms = ARH_TONE;
            m.push(L);
          }
        }
      }
    } else if (r && r.d && r.d.t == 5) {
      k = 'ship';
      // the three phases of the naval radar file (Rwrsound...: longtrack, sidenet, sa2 for most ships); the game values, not the TacRef
      // ones (user, 2026-12-21)
      m = [
        mode('Search', 'srch', 'SHIP', r.d.bs, S(r, 'ss'), r, 's'),
        mode('Acquisition', 'acq', 'SHIP', r.d.ba, S(r, 'sa'), r, 'a'),
        mode('Tracking', 'track', 'SHIP', r.d.bg, S(r, 'sg'), r, 'g'),
      ];
    } else if (r && r.d && r.d.t == 3) {
      k = 'aaa';
      m = [
        mode('Search', 'srch', 'S', r.d.bs, S(r, 'ss'), r, 's'),
        mode('Tracking', 'track', r.d.g || r.sym, r.d.bg, S(r, 'sg'), r, 'g'),
      ];
      // SA-19 (Hot Shot): guns and radar-guided missiles, so the RWR shows a launch too (user, 2026-12-21)
      if (AAAL.test(e.n)) m.push(mode('Launch', 'L', r.d.g || r.sym, r.d.bg, S(r, 'sg'), r, 'g'));
    } else if (r && r.d && r.d.t == 4) {
      k = 'ewr';
      m = [mode('Search', 'ewr', r.d.s || r.sym, r.d.bs, S(r, 'ss'), r, 's')];
    } else if (r && r.d && r.d.t == 2) {
      k = 'sam';
      m = samModes(r, TVM.test(r.n) || TVM.test(e.n), '');
    } else if (c == 8250) {
      // an AAA gun without its own radar: the fire-control radar of its battalion when the TacRef says "Off Carriage", else optical
      const opt = specLines(e, 'Performance').some(l => /^Tracking:.*Optical/i.test(l)),
        sl = specLines(e, 'Radar').find(l => /^System:/i.test(l)) || '',
        sysn = sl
          .replace(/^System:\s*/i, '')
          .split('/')[0]
          .replace(/\s*Radar.*$/i, '')
          .trim()
          .toLowerCase(),
        fa = [...(bat.get(e.ct) || new Map()).values()].filter(x => x.d && (x.d.t == 2 || x.d.t == 3));
      fa.sort(
        (a, b) =>
          (sysn ? +!a.n.toLowerCase().includes(sysn) - +!b.n.toLowerCase().includes(sysn) : 0) ||
          +(a.d.t != 3) - +(b.d.t != 3)
      );
      if (opt || !fa.length) k = 'opt';
      else {
        r = fa[0];
        k = 'aaa';
        m = [
          mode('Search', 'srch', 'S', r.d.bs, S(r, 'ss'), r, 's'),
          mode('Tracking', 'track', r.d.g || r.sym, r.d.bg, S(r, 'sg'), r, 'g'),
        ];
      }
    } else if (c == 8240 && SUPPORT.test(specVal(e, ['type']))) k = '';
    else if (c == 8240 && bat.has(e.ct) && bat.get(e.ct).size) {
      // a SAM launcher without its own radar: the search radars and the first fire-control radar of its battalion
      k = 'sys';
      const tv = TVM.test(e.n),
        rs = [...bat.get(e.ct).values()];
      for (const x of rs.filter(x => x.d && x.d.t == 4).sort((a, b) => a.n.localeCompare(b.n)))
        m.push(mode('Search · ' + x.n.split(' (')[0], 'ewr', x.d.s || x.sym, x.d.bs, S(x, 'ss'), x, 's'));
      for (const x of rs.filter(x => x.d && x.d.t == 2).slice(0, 1))
        m.push(...samModes(x, tv || TVM.test(x.n), x.n.split(' (')[0]));
      if (!m.length) k = 'none';
    } else if (e.r.length) k = 'none';
    const irl = IRSAM.test(e.n) && (k == 'sam' || k == 'sys');
    if (irl) m = m.filter(x => x.st != 'L' && x.st != 'tvmL');
    // SA-9: the Dog Ear of the battery is a separate vehicle (user, 2026-12-21)
    const note = /^SA-9 /.test(e.n) ? 'The Dog Ear radar is not on the TELAR.' : '';
    if (k) out.set(e.i, { k, m, rad: r ? r.n : '', irl, note });
  }
  return out;
}

// ---- what the page shows next to the RWR
// the main values of the specifications, by category
export function factsOf(e) {
  const k = catOf(e),
    F = [
      ['Origin', ['origin']],
      ['Type', ['type']],
      ['In service', ['initial operation capability(ioc)']],
    ];
  if (k == 8100)
    F.push(
      ['Top speed', ['top speed', 'max speed']],
      ['Combat radius', ['combat radius']],
      ['Ceiling', ['ceiling']],
      ['Crew', ['crew']],
      ['Max G', ['max g']]
    );
  else if (k == 8400)
    F.push(
      ['Range', ['range', 'max range']],
      ['Speed', ['speed', 'max speed']],
      ['Warhead', ['warhead weight']],
      ['Guidance', ['guidance', 'seeker']]
    );
  else if (k == 8200 || k == 8300)
    F.push(
      ['Speed', ['speed', 'max speed']],
      ['Range', ['range']],
      ['Crew', ['crew']],
      ['Weight', ['weight', 'displacement']]
    );
  else F.push(['Weight', ['weight']], ['Length', ['length']]);
  return F.map(([t, keys]) => [t, specVal(e, keys)])
    .filter(x => x[1])
    .slice(0, 8);
}
// ---- the values of the game tables
// Falcon4_WCD Guidance: 1 anti-radiation, 2 infrared (+32 rear aspect), 4 radar (+64 from the surface or against ships), 8 laser, 16 TV
const guidance = n =>
  n & 1
    ? 'Anti-radiation'
    : n & 2
      ? 'Infrared' + (n & 32 ? ', rear aspect' : '')
      : n & 4
        ? 'Radar'
        : n & 8
          ? 'Laser'
          : n & 16
            ? 'TV'
            : '';
// the names of the tables as they are, but the "AN/AGP-68" of Falcon4_RCD is the AN/APG-68
const radName = n => (n || '').replace(/^AN\/AGP-/, 'AN/APG-');
/**
 * The records an entry takes its values from. g: {vcd, rcd, ucd, wcd: XML texts}.
 * Returns {V: Map ClassTable -> VCD block, W: Map ClassTable -> WCD block, WN: Map WCD number -> block, R: Map RCD number -> block,
 * units: Map UCD number -> [ClassTable of each vehicle type, in the order of the battalion]}.
 */
export function gameTables(g) {
  const byCt = m => new Map([...m.values()].map(b => [+tag(b, 'CtIdx'), b])),
    WN = xmlRecs(g.wcd || '', 'WCD'),
    units = new Map(),
    slots = new Map();
  for (const [n, b] of xmlRecs(g.ucd || '', 'UCD')) {
    const cnt = new Map([...b.matchAll(/<ElementCount_(\d+)>(\d+)</g)].map(m => [+m[1], +m[2]])),
      L = [...b.matchAll(/<VehicleCtIdx_(\d+)>(\d+)</g)]
        .map(m => ({ slot: +m[1], ct: +m[2], n: cnt.get(+m[1]) || 0 }))
        .filter(s => s.ct > 0);
    slots.set(n, L);
    units.set(n, [...new Set(L.map(s => s.ct))]);
  }
  return { V: byCt(xmlRecs(g.vcd || '', 'VCD')), W: byCt(WN), WN, R: xmlRecs(g.rcd || '', 'RCD'), units, slots };
}
/**
 * The vehicles of a unit now: [{ct, left, all}] in the order of the battalion, one row for each type. The class (UCD) has up to 16 slots
 * (vehicle, count), the roster of the unit in the save 2 bits for each slot: the vehicles left (checked on five campaigns: never more
 * than the class has). No roster: all of them.
 */
export function battalion(T, cls, roster) {
  const out = new Map();
  for (const s of T.slots.get(cls) || []) {
    const r = out.get(s.ct) || { ct: s.ct, left: 0, all: 0 };
    r.all += s.n;
    r.left += roster == null ? s.n : s.slot < 16 ? Math.min(s.n, (roster >>> (s.slot * 2)) & 3) : 0;
    out.set(s.ct, r);
  }
  return [...out.values()].filter(r => r.all > 0);
}
/**
 * The values of the game for an entry, after the ones of its text: [[name, value]]. facts: factsOf(e). Only values that the game really
 * uses: MaxAlt is the same number for every fighter (500) and every vehicle (800); Range of the WCD is for the fights the campaign
 * computes (AGM-88 27 NM, AIM-120 19 NM), not the reach of the missile: both left out (2026-12-22).
 */
export function bmsValues(e, T, facts) {
  const v = T.V.get(e.ct),
    out = [],
    add = (k, x) => {
      if (x && !facts.some(f => f[0].toLowerCase() == k.toLowerCase())) out.push([k, x]);
    },
    rec = v && T.R.get(+tag(v, 'RadarIdx')),
    // the table also files missile warners and dispensers as radars (EM MAWS, UV-26)
    radar = rec && !/^-|MAWS|^UV-\d/.test(tag(rec, 'Name')) ? radName(tag(rec, 'Name')) : '';
  if (catOf(e) == 8400) {
    const w = T.W.get(e.ct);
    // the table files the anti-tank and anti-ship missiles of 8470 as TV: not their real guidance
    if (w && e.c != 8470) add('Guidance', guidance(+tag(w, 'Guidance')));
    return out;
  }
  if (!v) return out;
  if (catOf(e) == 8100) {
    const f = +tag(v, 'FuelWeight');
    if (f > 0)
      add(
        'Internal fuel',
        f.toLocaleString('en-US') + ' lb (' + Math.round(f * 0.45359237).toLocaleString('en-US') + ' kg)'
      );
    add('Radar', radar);
    return out;
  }
  if (radar && e.c != 8260) add('Radar', radar);
  if (rec && e.c == 8260) {
    const km = +tag(rec, 'DetectionRange'); // km
    if (km > 0) add('Detection range', Math.round(km / 1.852) + ' nm (' + Math.round(km) + ' km)');
  }
  const ws = [...v.matchAll(/<WpnOrHpIdx_\d+>(\d+)</g)].map(m => T.WN.get(+m[1])).filter(Boolean);
  if (e.c == 8240 || e.c == 8250) {
    const g = [...new Set(ws.map(w => guidance(+tag(w, 'Guidance'))).filter(Boolean))];
    add('Guidance', g.join(', '));
  }
  add(
    'Weapons',
    [
      ...new Set(
        ws
          .map(w =>
            tag(w, 'Name')
              .replace(/ \(RG\)|\*| x\d$/g, '')
              .trim()
          )
          .filter(n => n && !/^-/.test(n))
      ),
    ].join(', ')
  );
  return out;
}

// ---- the campaign that is open
/**
 * The vehicles of a campaign: Map ClassTable number -> the sides that have it (team numbers, in order). All the units of the sides that
 * fight, spotted or not (user, 2026-12-22: the pilot knows what a campaign has), also when all of them are destroyed (the pilot cannot
 * know that); no number and no place. A side fights when it is a friend of ours, at war (relation 5 of the .tea) with us or with a
 * friend of ours (the trigger "China joins the war" writes only PRC - ROK), or allied (1) with a side at war: in PSIKorea China flies
 * CAS on our troops with the relation still at 4, but it is allied with the DPRK; at the start (EvilIron, KoreaU2) it is only its friend
 * (2) and does not count. A file with no war (a TE): every hostile side.
 */
export function campaignVehicles(C, me, units) {
  const out = new Map();
  if (!C || !C.units) return out;
  const s = C.stance,
    T = [1, 2, 3, 4, 5, 6, 7],
    rel = (a, b, v) => !!(s && s[a] && s[b] && (s[a][b] == v || s[b][a] == v)),
    ours = T.filter(t => allyOf(C, t, me)),
    foes = T.filter(t => !ours.includes(t) && ours.some(m => rel(t, m, 5))),
    war = t => foes.includes(t) || foes.some(e => rel(t, e, 1)),
    side = [0, ...T].map(t => ours.includes(t) || (foes.length ? war(t) : hostileOf(C, t, me)));
  for (const u of C.units)
    if (u.c && side[u.owner])
      for (const ct of units.get(u.c.i) || []) {
        const L = out.get(ct);
        if (!L) out.set(ct, [u.owner]);
        else if (!L.includes(u.owner)) L.push(u.owner);
      }
  for (const L of out.values()) L.sort((a, b) => a - b);
  return out;
}
// the text that the search looks in (lower case): the name and the specifications
export const searchText = e => (e.n + ' ' + e.s.map(s => s[1].join(' ')).join(' ')).toLowerCase();
