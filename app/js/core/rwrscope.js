// The RWR scope of the TacRef page: the drawing of one mode of a threat on four receivers, and the plan of its sound. Pure (strings out).
// Scopes: Dash-34 BMS 2.7.3.2-2.7.3.5 (ALR-56M and ALR-69 share the same scope; ALR-93; Carapace). The rules of the symbols are the
// decisions of the user (2026-12-17/19, STATO.md): the distance from the centre shows the threat level, search on the outer ring without
// the diamond, tracking with the diamond, launch with a flashing circle; TVM (SA-10, SA-20, Patriot) has no launch warning.

export const RWR_TYPES = [
  ['56', 'ALR-56M'], // the main one: its own button; the others are in the list next to it (user, 2026-12-22)
  ['56C', 'ALR-56C'],
  ['67', 'ALR-67'],
  ['69', 'ALR-69'],
  ['93', 'ALR-93'],
  ['CA', 'Carapace'],
  ['S1', 'SPS-1000'],
  ['S3', 'SPS-3000'],
];
// the bands each receiver covers (Dash-34 BMS 2.7.3.2-2.7.3.8): ALR-56M, ALR-69, ALR-93, SPS-1000 (S1), SPS-3000 (S3) C to J;
// Carapace C to K; ALR-67 E to K; ALR-56C C to J (TO 1F-15C-34-1-1 BMS 14.2)
export const BANDS = {
  56: 'CDEFGHIJ',
  '56C': 'CDEFGHIJ',
  67: 'EFGHIJK',
  69: 'CDEFGHIJ',
  93: 'CDEFGHIJ',
  CA: 'CDEFGHIJK',
  S1: 'CDEFGHIJ',
  S3: 'CDEFGHIJ',
};

// the receiver does not see the band of the mode
const outBand = (cm, type) => !!cm.band && cm.band != '?' && !BANDS[type].includes(cm.band);

// Symbol number of the game (RwrSymbol of Falcon4_RCD, Rwrsymbol... of the radar files) -> text: BMS 4.38 "The Vault - Threat Guide"
// (tables of ALR-56M / ALR-69 and ALR-93), the radar names of the guide put on the numbers of the game. '' = no symbol on the RWR
// (52: Spoon Rest, B-52, Tu-95, A-4 ..., user 2026-12-19).
// prettier-ignore
const G56 = {
  4: 'M', 5: 'H', 6: 'P', 7: '2', 8: '3', 9: '4', 10: '5', 11: '6', 12: '8', 14: '10', 16: 'A/S', 20: '15', 21: 'N', 22: 'A.', 23: 'A:', 25: 'P.',
  26: 'N', 30: 'C', 52: '', 68: 'D', 70: 'F', 76: 'L', 88: 'BB', 98: 'B', 100: 'O', 111: '11', 115: '15', 117: '17', 150: '50', 155: '55',
  156: '20', 157: 'BB', 158: 'CS', 32: '4', 33: '5', 35: '14', 36: '15', 37: '16', 38: '18', 41: '21', 42: '22', 43: '23', 44: '25', 45: '27',
  46: '29', 47: '30', 48: '31', 49: 'P', 51: 'A', 53: 'S', 65: '22', 69: 'E', 74: 'J', 84: 'T', 120: '20',
};
// prettier-ignore
const G93 = {
  4: 'AM', 5: 'MQ', 6: 'P', 7: '2', 8: '3', 9: '4', 10: '5', 11: '6', 12: '8', 14: '10', 16: 'K', 20: '15', 21: 'N', 22: '23', 23: '19', 25: 'R',
  1: '63', 30: 'C', 52: '', 68: 'D', 70: 'F', 76: 'L', 88: 'BB', 98: '5', 100: '13', 111: '11', 115: '15', 117: '17', 150: 'H', 155: 'H',
  156: '20', 157: 'BB', 158: 'CS', 32: '4', 33: '5', 35: '14', 36: '15', 37: '6', 38: '18', 41: '21', 42: '22', 43: '23', 44: '25', 45: '27',
  46: '29', 47: '30', 48: '31', 53: '41', 65: '22', 69: 'E', 74: '20', 84: 'T', 120: '2',
};
// the ALR-93 symbol of the aircraft the Threat Guide names (ALR-93 table), by the name of the TacRef entry
// prettier-ignore
const A93 = {
  'A-6E Intruder': 'T', 'A-7E Corsair II': '44', 'A-50 Mainstay': '41', 'AJ-37 Viggen': '37', 'AV-8B+ Harrier II': '18', 'CF-188A Hornet': '18',
  'E-2C Hawkeye': '41', 'E-3A Sentry': '41', 'EA-6B Prowler': '41', 'EA-18G Growler': '18', 'EF-111A Raven': 'T', 'EF-18M': '18',
  'Eurofighter Typhoon': 'E', 'F-4D Phantom': '4', 'F-4E Phantom': '4', 'F-4EJ Phantom': '4', 'F-4F Phantom': '4', 'F-5E Tiger II': '5',
  'F-14A Tomcat': '14', 'F-14B Tomcat': '14', 'F-14D Super Tomcat': '14', 'F-15A Eagle': '15', 'F-15C Eagle MSIP II': '27', 'F-15C IAF': '15',
  'F-15D Eagle': '15', 'F-15DJ Peace Eagle': '15', 'F-15E-220 Strike Eagle': '15', 'F-15E-229 Strike Eagle': '15', "F-15I Ra'am": '15',
  'F-15J Peace Eagle': '15', 'F-15K Slam Eagle': '15', 'F-16A Block 15': '6', 'F-16AM MLU (BAC)': '6', 'F-16AM MLU (RDAF)': '6',
  'F-16AM MLU (RNlAF)': '6', 'F-16AM MLU (RDoAF)': '6', 'F-16B Block 15': '6', 'F-16C 64th AGRS/414th CTS': '6', 'F-16C Block 25': '9',
  'F-16C Block 30': '9', 'F-16C Block 32 ROK': '9', 'F-16C Block 32': '9', 'F-16C Block 40': '6', 'F-16C Block 52+ HAF CFT': '6',
  'F-16C Block 52+ HAF w/o CFT': '6', 'F-16CM Block 42': '6', 'F-16CM Block 50': '6', 'F-16CM Block 52': '6', 'F-16D Block 40': '6',
  'F-16DM Block 52': '6', 'F-22A Raptor': '22', 'F-104S Starfighter': 'T', 'F-111E Aardvark': 'T', 'F-111F Aardvark': 'T',
  'F/A-18A Hornet': '18', 'F/A-18B Hornet': '18', 'F/A-18C Hornet': '18', 'F/A-18D Hornet': '18', 'F/A-18E Super Hornet': '18',
  'F/A-18F Super Hornet': '18', 'J-7G Fishcan (Chengdu)': '21', 'J-8I Finback (Shenyang)': '21', 'J-11B (Shenyang)': '27',
  'J-15 Flanker-X2 (Shenyang)': '30', 'J-20 Mighty Dragon': '22', 'JA-37 Viggen': '37', 'KF-16C Block 52': '6', 'MiG-17F Fresco': 'T',
  'MiG-19PM Farmer-E': 'T', 'MiG-21Bis Fishbed-N': '21', 'MiG-21F-13 Fishbed-C': '21', 'MiG-21MF Fishbed-J': '21', 'MiG-23MLA Flogger-G': '23',
  'MiG-25 Foxbat': '25', 'MiG-29A Fulcrum-A': '29', 'MiG-29G Fulcrum-G': '29', 'MiG-29M Fulcrum-E': '29', 'MiG-29S Fulcrum-S': '29',
  'MiG-31 Foxhound': '31', 'Mirage 2000-5F': '2', 'Mirage 2000-9': '2', 'Mirage 2000C': '2', 'Mirage 2000D': '2', 'Mirage 2000EGM': '2',
  'Mirage 2000N': '2', 'Mirage F1CT': '44', 'Mirage IIIE': '44', 'RF-4C Phantom': '4', 'Su-7 BMK Fitter-A': 'T', 'Su-15 Flagon-F': '44',
  'Su-24M Fencer': 'T', 'Su-27 Flanker-B': '27', 'Su-27UB Flanker-C': '27', 'Su-30SM2 Flanker-H': '30', 'Su-30MKK Flanker-G': '30',
  'Su-33 Flanker-D': '27', 'Su-34 Fullback': '30', 'Su-35 Flanker-E': '30', 'Su-39 Frogfoot': '25', 'Tornado ECR': 'T', 'Tornado ADV (F3)': 'T',
  'Tornado IDS (GR.1)': 'T', 'Tornado IDS (GR.4)': 'T', 'Su-30MKM Flanker-H': '30', 'J-16 Qianlong': '20', 'F-35A Lightning II': '22',
  'J-11BSH': '27', 'Su-30SM Flanker-H': '30',
};
// ALR-93: the kind of an emitter by its symbol (the small sign left of the text)
const K93 = s =>
  [7, 8, 9, 10, 11, 12, 14, 111, 20, 115, 117, 156, 88, 158, 5, 21, 6, 25, 30].includes(s)
    ? 'sam'
    : [98, 100, 68, 70, 150, 155, 76, 52].includes(s)
      ? 'srch'
      : [16, 22, 23, 1].includes(s)
        ? 'aaa'
        : '';

// the text of a symbol on a receiver: '' = no symbol (also a radar with no symbol number in the game: Tu-16), '?' = not in the Threat Guide
export function glyph(name, sym, kind, type) {
  if (!sym) return '';
  if (sym == 'S' || sym == 'SHIP') return sym;
  if (type == '93') {
    if (kind == 'air' && A93[name]) return A93[name];
    return G93[sym] != null ? G93[sym] : '?';
  }
  return G56[sym] != null ? G56[sym] : '?';
}

// distance from the centre: search, acquisition, nails and a missile in the air on the outer ring; tracking in the middle;
// a TVM launch or a missile tracking inside the middle circle
const RING = {
  nails: 62,
  srch: 62,
  ewr: 62,
  alt: 62,
  acq: 62,
  tvms: 62,
  tvma: 62,
  arhL: 66,
  air: 40,
  track: 40,
  L: 40,
  arhA: 26,
  tvmL: 26,
};
// the first contact of a threat: the search of an aircraft or of a surface radar, a bomber
const isNew = cm => cm.st == 'nails' || !!cm.bomber || /^Search/.test(cm.label);
// the diamond: tracking, an aircraft painting, a launch, a missile tracking, SA-10 / SA-20 from acquisition on
const DIAMOND = ['air', 'track', 'L', 'arhA', 'tvma', 'tvmL'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * The scope of one mode: {svg (the inner SVG, viewBox 0 0 160 160), note (one line under the scope)}.
 * name: the TacRef name; w: the RWR of the entry ({k, m, rad}); mi: index of the mode; type: '56' | '69' | '93' | 'CA'.
 */
export function scopeSvg(name, w, mi, rwr) {
  // SPS-3000: the symbols of the ALR-93 on its own scope (Dash-34 2.7.3.8)
  const type = rwr == 'S3' ? '93' : rwr;
  const MS = w.m,
    cm = MS[mi] || MS[0],
    st = cm.st,
    k = w.k,
    G = '#4ade80',
    D = '#2fbf5f',
    A = Math.PI / 3, // two o'clock, as the brevity line says
    // the Carapace shows the launch of an active radar missile as the missile that goes active (user, 2026-12-21)
    arhM = type == 'CA' && k == 'air' && st == 'arhA',
    R0 = RING[arhM ? 'arhL' : st] || 40,
    R = type == '93' ? Math.min(R0, 54) : R0, // ALR-93: the large diamond stays inside the hour marks
    x = +(80 + R * Math.sin(A)).toFixed(1),
    y = +(80 - R * Math.cos(A)).toFixed(1);
  const T = (t, fs, xx = x, yy = y + 5) =>
    `<text x="${xx}" y="${yy}" text-anchor="middle" fill="${G}" font-size="${fs}" font-family="Consolas,monospace" font-weight="700">${esc(t)}</text>`;
  // the hat of an aircraft: an inverted V just above the text, always the width of the F-4E one (user, 2026-12-19)
  const hat = `<path d="M${x - 6} ${y - 5.5} L${x} ${y - 10.5} L${x + 6} ${y - 5.5}" fill="none" stroke="${G}" stroke-width="1.3"/>`;
  // the ship: one outline, a deck house with no funnel, the bow raked on the left, the stern straight on the right (user picture,
  // 2026-12-21)
  const ship = `<path d="M${x - 10} ${y + 1} H${x - 3} V${y - 4.5} H${x + 6} V${y + 1} H${x + 10} V${y + 7} H${x - 7.5} Z" fill="none" stroke="${G}" stroke-width="1.3" stroke-linejoin="round"/>`;
  const blink = '<animate attributeName="opacity" values="1;0;1" dur=".5s" repeatCount="indefinite"/>';
  const oct = (r, fl) => {
    const p = [];
    for (let q = 0; q < 8; q++) {
      const a = Math.PI / 8 + (q * Math.PI) / 4;
      p.push((x + r * Math.cos(a)).toFixed(1) + ',' + (y + r * Math.sin(a)).toFixed(1));
    }
    return `<polygon points="${p.join(' ')}" fill="none" stroke="${G}" stroke-width="1.4">${fl ? blink : ''}</polygon>`;
  };
  const dia = (r, fill = 'none') =>
    `<polygon points="${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}" fill="${fill}" stroke="${G}" stroke-width="1.4"/>`;
  const flash = `<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="${G}" stroke-width="1.4">${blink}</circle>`;
  const showDia = DIAMOND.includes(st),
    L = st == 'L',
    s = cm.sym,
    firstNum = (MS.find(m => typeof m.sym == 'number') || { sym: 0 }).sym;
  let bg = '',
    sym = '',
    txt = null, // the text on the ALR-93 (null: the Threat Guide text of the symbol)
    viaPri = false;
  if (['56', '56C', '67', '69', 'S1'].includes(type)) {
    // the rings of the game (picture of the user, 2026-12-22): 1/5, 3/5 and 5/5 of the radius, so the bands are all as wide as the
    // centre circle; a mark every 15 degrees, longer at 45; the four noise bars from the centre circle inwards
    const ol = '#6b6a2a',
      F = v => v.toFixed(1),
      ray = (deg, r1, r2, c, w) => {
        const a = (deg * Math.PI) / 180;
        return `<line x1="${F(80 + r1 * Math.sin(a))}" y1="${F(80 - r1 * Math.cos(a))}" x2="${F(80 + r2 * Math.sin(a))}" y2="${F(80 - r2 * Math.cos(a))}" stroke="${c}" stroke-width="${w}"/>`;
      },
      ring = r => `<circle cx="80" cy="80" r="${r}" fill="none" stroke="${ol}" stroke-width=".9"/>`;
    const face = `<circle cx="80" cy="80" r="76" fill="#0b130e" stroke="#2a3a2e" stroke-width="2"/>`,
      W = '#cfd3d6',
      dial = Array.from({ length: 12 }, (_, q) => q * 30),
      seen = glyph(name, s, k, type) !== '' && (!cm.band || cm.band == '?' || BANDS[type].includes(cm.band)),
      clear = dial.filter(d => d != 60 || R < 50 || !seen); // no mark under a symbol on the outer ring
    const dot = (d, r) =>
      `<circle cx="${F(80 + r * Math.sin((d * Math.PI) / 180))}" cy="${F(80 - r * Math.cos((d * Math.PI) / 180))}" r="2" fill="${D}"/>`;
    // the ALR-56C (pictures of the user): a wide hat, its ends turned in at the height of the text; a ship is an N on a hull
    const C = type == '56C',
      hatC = `<path d="M${x - 9} ${y + 1} L${x - 14} ${y + 1} L${x} ${y - 11} L${x + 14} ${y + 1} L${x + 9} ${y + 1}" fill="none" stroke="${G}" stroke-width="1.3"/>`,
      shipC = `${T('N', 12, x, y + 2)}<path d="M${x - 11} ${y + 4} l3 3 h16 l3 -3" fill="none" stroke="${G}" stroke-width="1.3"/>`;
    if (type == '67')
      // Dash-34 2.7.3.6: three rings and the hour marks in the outer band
      bg =
        face +
        [10, 37.7, 50.7]
          .map(r => `<circle cx="80" cy="80" r="${r}" fill="none" stroke="${W}" stroke-width="1"/>`)
          .join('') +
        clear.map(d => ray(d, d % 90 ? 54.5 : 50.7, 76, W, 1)).join('');
    else if (type == 'S1')
      // Dash-34 2.7.3.7: twelve dots and a small circle at the centre
      bg =
        face +
        dial.map(d => dot(d, 45.6)).join('') +
        `<circle cx="80" cy="80" r="4" fill="none" stroke="${D}" stroke-width="1.3"/>`;
    else if (type == '56C')
      // TO 1F-15C-34-1-1 14.2 and the pictures of the user (2026-12-22): twelve dots at the edge and an open cross at the centre
      bg = face + clear.map(d => dot(d, 68)).join('') + [0, 90, 180, 270].map(d => ray(d, 5, 10, D, 1.4)).join('');
    else
      bg =
        `<circle cx="80" cy="80" r="76" fill="#0b130e" stroke="#2a3a2e" stroke-width="2"/>${ring(45.6)}${ring(15.2)}` +
        Array.from({ length: 24 }, (_, q) => ray(q * 15, q % 6 ? (q % 3 ? 66 : 57) : 0, 76, ol, 0.8)).join('') +
        [0, 90, 180, 270].map(d => ray(d, 7.6, 15.2, D, 1.6)).join('');
    const t = glyph(name, s, k, type);
    if (t == 'SHIP') sym = C ? shipC : ship;
    else if (st == 'alt')
      // SA-15 search / acquisition: 15 and M in turn
      sym =
        `<g>${T('15', 13)}<animate attributeName="opacity" values="1;1;0;0" keyTimes="0;.5;.5;1" dur="1.2s" repeatCount="indefinite"/></g>` +
        `<g opacity="0">${T('M', 13)}<animate attributeName="opacity" values="0;0;1;1" keyTimes="0;.5;.5;1" dur="1.2s" repeatCount="indefinite"/></g>`;
    else if (st == 'arhA' && k == 'air') sym = T('M', 13);
    else
      sym =
        T(t.replace(/[.:]$/, ''), t.length > 2 ? 10 : 13) +
        (k == 'air' && t != 'M' && st != 'arhA' ? (C ? hatC : hat) : '') +
        (/\.$/.test(t) ? `<circle cx="${x}" cy="${y + 10}" r="1.4" fill="${G}"/>` : '') +
        (/:$/.test(t)
          ? `<circle cx="${x - 3}" cy="${y + 10}" r="1.4" fill="${G}"/><circle cx="${x + 3}" cy="${y + 10}" r="1.4" fill="${G}"/>`
          : '');
    // the ALR-67 marks the priority threat with a square; on the ALR-67 and the SPS-1000 the frame hides the scale under the symbol
    const bk = '#0b130e',
      pr =
        type == '67'
          ? `<rect x="${x - 13}" y="${y - 13}" width="26" height="26" fill="${bk}" stroke="${G}" stroke-width="1.4"/>`
          : dia(19, type == 'S1' ? bk : 'none');
    // no diamond on the ALR-56C: tracking brings the symbol nearer to the centre, a launch adds the circle
    if (showDia && !C) sym = type == '67' || type == 'S1' ? pr + sym : sym + pr;
    if (L) sym += flash;
  } else if (type == '93') {
    // the scope of the game (pictures of the user, 2026-12-21): the hour marks, longer at 12, 3, 6 and 9; a dashed ring at half range
    const W = '#e5e7eb',
      F = v => v.toFixed(1),
      marks = Array.from({ length: 12 }, (_, q) => {
        const a = (q * Math.PI) / 6,
          r1 = q % 3 ? 67 : 58;
        return `<line x1="${F(80 + r1 * Math.sin(a))}" y1="${F(80 - r1 * Math.cos(a))}" x2="${F(80 + 76 * Math.sin(a))}" y2="${F(80 - 76 * Math.cos(a))}" stroke="${W}" stroke-width="1.2"/>`;
      }).join(''),
      ring = Array.from({ length: 12 }, (_, q) => {
        const a = ((q + 0.25) * Math.PI) / 6,
          b = a + Math.PI / 12;
        return `<line x1="${F(80 + 38 * Math.sin(a))}" y1="${F(80 - 38 * Math.cos(a))}" x2="${F(80 + 38 * Math.sin(b))}" y2="${F(80 - 38 * Math.cos(b))}" stroke="${W}" stroke-width="1.1"/>`;
      }).join('');
    bg = `<circle cx="80" cy="80" r="76" fill="#0b130e"/>${marks}${ring}<circle cx="80" cy="80" r="4" fill="none" stroke="${W}" stroke-width="1"/>`;
    if (rwr == 'S3') {
      const B = '#2b6ea3';
      bg =
        `<circle cx="80" cy="80" r="76" fill="#0a0d10" stroke="${B}" stroke-width="2.5"/><circle cx="80" cy="80" r="46" fill="none" stroke="${B}" stroke-width="2.5"/><circle cx="80" cy="80" r="4.5" fill="${B}"/>` +
        `<path d="M76 10 a4 4 0 0 1 8 0 z M76 150 a4 4 0 0 0 8 0 z" fill="${B}"/>`;
    }
    // the text: the own symbol of the radar file (RwrsymbolALR93Override), else the Threat Guide, else the code of the PRI and the band
    // (Dash-34 2.7.3.4.3: emitters that are not in the library); the order was approved by the user (2026-12-21)
    let t;
    if (s == 'SHIP')
      t = 'FT'; // the letters of a ship (user, picture of the game, 2026-12-21)
    else if (st == 'arhA' && k == 'air') t = 'AM';
    else if (cm.a93 !== '' && cm.a93 != null && k != 'arh')
      t = typeof cm.a93 == 'number' ? glyph(name, cm.a93, '', type) : cm.a93;
    else {
      t = glyph(name, s, k, type);
      // search of a fire-control radar: the symbol of that radar (the 'S' is for the ALR-56M and the ALR-69)
      if (t == 'S') t = glyph(name, cm.n || firstNum, k, type);
      if (t == '?' && cm.pri) {
        t = cm.pri;
        viaPri = true;
      }
    }
    txt = t;
    // the sign left of the text: by the kind of the radar file (CustomSymbolType), else by the symbol; none for a CW code
    const kk =
        k == 'air'
          ? 'air'
          : k == 'arh' || /^CW/.test(t)
            ? ''
            : cm.t == 2 || k == 'ship'
              ? 'sam'
              : cm.t == 4
                ? 'srch'
                : cm.t == 3
                  ? 'aaa'
                  : K93(typeof s == 'number' ? s : firstNum),
      tr = ['track', 'L', 'tvmL'].includes(st) && k != 'air' && t.length == 1 ? 'T' : '',
      pre =
        kk == 'sam'
          ? `<path d="M${x - 14} ${y + 6} L${x - 9} ${y - 6} M${x - 9} ${y - 6} l-3 1 M${x - 9} ${y - 6} l1 3" stroke="${G}" stroke-width="1.3" fill="none"/>`
          : kk == 'srch'
            ? // the antenna: a mast on its base, the dish across the top
              `<path d="M${x - 10} ${y - 2} V${y + 6} M${x - 13} ${y + 6} h6 M${x - 15} ${y + 1.5} L${x - 10} ${y - 2} L${x - 7.5} ${y - 7}" stroke="${G}" stroke-width="1.3" fill="none"/>`
            : '';
    const box = kk == 'aaa',
      body =
        pre +
        T(t + tr, (t + tr).length > 2 ? 10 : 13, x + (pre ? 3 : 0)) +
        (kk == 'air' && t != 'AM' ? hat : '') +
        (box
          ? `<rect x="${x - 12}" y="${y - 9}" width="24" height="18" fill="none" stroke="${G}" stroke-width="1.2"/><line x1="${x - 12}" y1="${y - 9}" x2="${x + 2}" y2="${y - 17}" stroke="${G}" stroke-width="1.2"/>`
          : '');
    // the frame (user, 2026-12-21): always the diamond; the search of an aircraft adds a square in it, tracking an octagon, a launch and
    // an active radar missile in tracking the same octagon, flashing
    const fl = L || st == 'arhA',
      sq = `<rect x="${x - 12}" y="${y - 12}" width="24" height="24" fill="none" stroke="${G}" stroke-width="1.4"/>`;
    sym =
      dia(24, '#0b130e') +
      (pre || box
        ? `<g transform="translate(${x} ${y}) scale(.85) translate(${pre ? 2 - x : -x} ${-y})">${body}</g>`
        : body) +
      (k == 'air' && isNew(cm) ? sq : fl || ['track', 'air', 'tvmL'].includes(st) ? oct(15, fl) : '');
  } else {
    // Carapace (Dash-34 2.7.3.5.2): diamond in search, octagon in track, flashing octagon at launch
    bg =
      `<circle cx="80" cy="80" r="76" fill="#06140a"/>` +
      Array.from({ length: 12 }, (_, q) => {
        const a = (q * Math.PI) / 6;
        if (q == 2 && R > 50) return ''; // the scale dot under a symbol on the outer ring
        return `<circle cx="${(80 + 64 * Math.sin(a)).toFixed(1)}" cy="${(80 - 64 * Math.cos(a)).toFixed(1)}" r="1.8" fill="${D}"/>`;
      }).join('') +
      Array.from({ length: 10 }, (_, q) => {
        const a = (q * Math.PI) / 5 + 0.3;
        return `<line x1="${(80 + 44 * Math.sin(a)).toFixed(1)}" y1="${(80 - 44 * Math.cos(a)).toFixed(1)}" x2="${(80 + 44 * Math.sin(a + 0.22)).toFixed(1)}" y2="${(80 - 44 * Math.cos(a + 0.22)).toFixed(1)}" stroke="${D}" stroke-width="1.2"/>`;
      }).join('') +
      `<circle cx="80" cy="80" r="24" fill="none" stroke="${D}" stroke-width="1" stroke-dasharray="5 6"/><path d="M76 80h8M80 76v8" stroke="${D}" stroke-width="1.2"/>`;
    // the number of the radar in place of the X of the Carapace guide (user, 2026-12-21): the ALR-56M text when it is a plain number or
    // letter, else the ALR-93 one (A/S -> K, A. -> 23, A: -> 19); a ship keeps its outline
    const n = typeof s == 'number' ? s : cm.n || firstNum,
      t56 = G56[n],
      ct =
        k == 'ship'
          ? 'SHIP'
          : arhM
            ? 'M'
            : !n
              ? ''
              : t56 != null && /^[0-9A-Z]+$/.test(t56)
                ? t56
                : G93[n] != null
                  ? G93[n]
                  : t56 != null
                    ? t56
                    : 'X';
    txt = ct;
    // new threat (Search of an aircraft or of a surface radar, a bomber, an active radar missile in the air): the diamond with four dots
    // (user, 2026-12-21)
    const dots = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]
      .map(([a, b]) => `<circle cx="${x + a * 11}" cy="${y + b * 11}" r="1.8" fill="${G}"/>`)
      .join('');
    sym =
      (k == 'ship' ? ship : T(ct, ct.length > 2 ? 9 : 12, x, y + 6)) +
      (k == 'air' && !arhM
        ? `<path d="M${x - 6} ${y - 3} L${x} ${y - 7} L${x + 6} ${y - 3} Z" fill="none" stroke="${G}" stroke-width="1.1"/>`
        : '') +
      (!cm.bomber && !arhM && (['track', 'air', 'tvma', 'tvmL', 'arhA'].includes(st) || L)
        ? oct(15, L)
        : dia(16) + (isNew(cm) || arhM || st == 'arhL' ? dots : ''));
  }
  const g = txt != null ? txt : glyph(name, s, k, type),
    out = outBand(cm, type);
  if (out || g === '') sym = '';
  const note = out
    ? 'Band ' + cm.band + ': this RWR does not see it.'
    : g === ''
      ? 'No symbol on the RWR.'
      : g == '?'
        ? 'Symbol not in the Threat Guide: to check in the game.'
        : viaPri
          ? /^CW/.test(g)
            ? 'Not in the RWR library: CW signal, then the band.'
            : 'Not in the RWR library: the first digit shows the PRI, the second the band.'
          : w.rad && !/No Radar/i.test(w.rad)
            ? 'Radar: ' + w.rad
            : '';
  // no symbol on the scope: no call
  return { svg: bg + sym, note, brevity: sym ? brevity(name, w, cm) : '' };
}

// the name of a threat in a call: the type without its variant (user, 2026-12-21: "SA-2")
// prettier-ignore
const SAY = {
  5: 'Hawk', 6: 'Patriot', 7: 'SA-2', 8: 'SA-3', 9: 'SA-4', 10: 'SA-5', 11: 'SA-6', 12: 'SA-8', 14: 'SA-10', 20: 'SA-15', 21: 'Nike',
  25: 'Skyguard', 111: 'SA-11', 117: 'SA-17', 156: 'SA-20',
};
export function sayName(name, w) {
  if (w.k == 'ship') return 'Ship';
  if (w.k == 'air') {
    const m =
      name.match(/^(Mirage (?:2000|F1|III)|F-CK-1|F\/A-18|[A-Z][A-Za-z]*-\d+)/) ||
      name.match(/^(?:Eurofighter |Mitsubishi )?([A-Z]-\d+|[A-Z][a-z]+)/);
    return m ? m[1] : name;
  }
  const sa = name.match(/^SA-\d+/);
  if (sa) return sa[0];
  const tr = w.m.find(m => m.st == 'track');
  if ((w.k == 'sam' || w.k == 'sys') && tr && SAY[tr.sym]) return SAY[tr.sym];
  // a gun or a search radar: the name with no second name, no parentheses, no AN/ and no variant letter
  return name
    .split(/ \(| \/ /)[0]
    .replace(/^AN\//, '')
    .replace(/^(K-SAM|K263|GDF-005|ZSU-23-4) .*/, '$1')
    .replace(/ [A-Z]$/, '');
}

// the brevity call (ATP 1-02.1 / AFTTP 3-2.5), complete: word, threat, clock position (user, 2026-12-21; the symbol is always at two
// o'clock). Aircraft: NAILS in search, SPIKE in tracking and launch. Surface threats: DIRT in search and acquisition, MUD in tracking,
// SINGER at a SAM launch; a TVM launch gives no warning on the RWR, so MUD. No brevity word for an air-to-air missile on the RWR.
const BREV = { nails: 'Nails', air: 'Spike', arhA: 'Spike', track: 'Mud', L: 'Singer', tvmL: 'Mud' };
export function brevity(name, w, cm) {
  if (!cm) return '';
  let word = '';
  // a bomber: no real tracking, so NAILS
  if (w.k == 'air') word = cm.bomber ? 'Nails' : cm.st == 'L' ? 'Spike' : BREV[cm.st];
  else if (['sam', 'sys', 'aaa', 'ewr', 'ship'].includes(w.k)) word = BREV[cm.st] || 'Dirt';
  return word ? `${word}, ${sayName(name, w)} Two o'clock` : '';
}

// the launch tone of each receiver (F4SndTbl 405, 345, 355) and the recycle tone every RECYCLE_MS after it: the same missile, no new
// launch (user, 2026-12-19). No recycle file for the ALR-93.
export const LAUNCH = {
  56: 'Twi\\ALR56\\ALR56_Launch.ogg',
  69: 'Twi\\ALR69\\ALR69_Launch.ogg',
  93: 'Twi\\ALR93\\ALR93_Launch.ogg',
  S1: 'Twi\\SPS1000\\SPS1000_Launch.ogg',
};
export const RECYCLE = { 56: 'Twi\\ALR56\\ALR56_LaunchRecycle.ogg', 69: 'Twi\\ALR69\\ALR69_LaunchRecycle.ogg' };
export const RECYCLE_MS = 10000;
// Nails: the new-guy tone of the receiver in place of the tone of the radar (user, 2026-12-21: ALR56_NewAA). The ALR-69
// keeps the tone of the radar: to check in the game.
export const NAILS = { 56: 'Twi\\ALR56\\ALR56_NewAA.ogg', S1: 'Twi\\SPS1000\\SPS1000_NewGuy.ogg' };
// search and acquisition: a tone shorter than SHORT_S repeats after GAP_MS of silence, as on the RWR; tracking and launch: continuous (user)
export const SHORT_S = 2;
export const GAP_MS = 1000;
const GAPPED = ['nails', 'srch', 'ewr', 'alt', 'acq', 'tvms', 'tvma', 'air'];
// The receivers with their own tones only (user, 2026-12-21, heard in the game; the sound table gives them no LOOP flag): never the tone
// of the radar, one tone at a time, each one once. No tone known for the acquisition: silent, to check in the game.
const CA_T = 'Twi\\Carapace\\CARAPACE_',
  A93_T = 'Twi\\ALR93\\ALR93_',
  C56_T = 'Twi\\ALR56C\\ALR56C_',
  A67_T = 'Twi\\ALR67V3\\ALR67V3_';
export const OWN = {
  CA: { search: CA_T + '500Hz.ogg', track: CA_T + '1000Hz.ogg', launch: CA_T + '2000Hz.ogg' },
  93: { search: A93_T + 'NewGuy.ogg', track: A93_T + 'Spike.ogg', launch: LAUNCH[93] },
  // the same three files, used in the same way (user, 2026-12-22): to check in the game
  '56C': { search: C56_T + 'newguy.ogg', track: C56_T + 'lock.ogg', launch: C56_T + 'launch.ogg' },
  67: { search: A67_T + 'NewGuy.ogg', track: A67_T + 'Lock.ogg', launch: A67_T + 'Launch.ogg' },
};
// {tone, loop} of a mode on such a receiver
function ownTone(cm, type, kind) {
  const O = OWN[type],
    st = cm.st;
  if (isNew(cm)) return { tone: O.search };
  // a launch: the Carapace repeats it for a SAM, the others do not
  if (st == 'L') return { tone: O.launch, loop: type == 'CA' && kind != 'air' };
  // an active radar missile, from its entry or at the launch of its aircraft: once on the Carapace, in a loop on the others
  if (st == 'arhA') return { tone: O.launch, loop: type != 'CA' };
  if (st == 'arhL') return type == 'CA' ? { tone: O.launch } : null;
  // tracking, also the launch of a SAM with track-via-missile (no launch warning)
  return ['track', 'air', 'tvmL'].includes(st) ? { tone: O.track } : null;
}
/**
 * The sound of a mode on a receiver, null when there is none: {tone, over (a second loop), gap (repeat with a pause when short), once
 * (play the tone once), launch (once on top), recycle (every RECYCLE_MS)}. kind: the k of the entry (air, sam, arh...).
 * No sound when the receiver does not see the band, and for a radar with no symbol on it (name: the entry; user, 1.5.0-beta.118).
 */
export function soundPlan(cm, rwr, kind, name = '') {
  if (!cm || outBand(cm, rwr)) return null;
  const type = rwr == 'S3' ? '93' : rwr; // SPS-3000: as the ALR-93 (Dash-34 2.7.3.8.1); SPS-1000: as the ALR-69 (2.7.3.7.1)
  const L = cm.st == 'L',
    own = type == '93' && cm.a93 !== '' && cm.a93 != null;
  if (name && kind != 'arh' && !own && glyph(name, cm.sym, kind, type) === '') return null;
  if (OWN[type]) {
    const o = ownTone(cm, type, kind);
    return o ? { tone: o.tone, over: '', gap: !!o.loop, once: !o.loop, launch: '', recycle: '' } : null;
  }
  if (!cm.snd) return null;
  // SA-10 / SA-20 / Patriot (tvmL): no launch tone on the RWR, the tracking tone only
  return {
    tone: (cm.st == 'nails' && !cm.bomber && NAILS[type]) || cm.snd,
    over: cm.ms || '', // a second tone in a loop on top (the missile of an aircraft with active radar missiles only)
    gap: GAPPED.includes(cm.st),
    once: false,
    launch: (L && LAUNCH[type]) || '',
    recycle: (L && RECYCLE[type]) || '',
  };
}
