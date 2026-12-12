// The MDC format of the card, drawn entirely in code from the measures of the blank MDC (js/data/mdcgeom.js: the cells of the original blank, used with the
// permission of its author, see CREDITS.md). Space 2048 x 2048 = the kneeboard picture of the game; the two pages sit side by side like in the original.
// Every empty cell of the blank is a field that can be written by hand; the cells named below are also filled by the program (see core/mdcfill.js and the
// autofill of the datacard). Nothing of the original is stored as an image.
import GEO from '../data/mdcgeom.js';

const W = 2048;
const FS = 1.48; // point size of the sheet -> pixels of the picture
const HX = 0.93; // the picture of the game is squeezed in width (same as the original): the texts are too
const BW = [0, 2, 3, 5]; // thin, medium, thick border -> line width in pixels

const colOf = a => {
  let n = 0;
  for (const ch of a.match(/^[A-Z]+/)[0]) n = n * 26 + ch.charCodeAt(0) - 64;
  return n;
};
const rowOf = a => +a.match(/\d+$/)[0];
const dark = f => !!f && parseInt(f.slice(1, 3), 16) + parseInt(f.slice(3, 5), 16) + parseInt(f.slice(5, 7), 16) < 330;

export function buildLayout() {
  const shapes = GEO.map(g => ({
    a: g[0],
    r: [g[1], g[2], g[3], g[4]],
    fill: g[5],
    b: [g[6], g[7], g[8], g[9]],
    t: g[10],
    sz: g[11],
    bold: !!g[12],
    it: !!g[13],
    ha: g[14],
    va: g[15],
    wrap: !!g[16],
    rot: g[17],
    col: g[18],
  }));
  // changes of the measures of the blank, to gain room where the game's kneeboard needs it
  const near = (p, q) => Math.abs(p - q) < 1.5;
  const at = a => shapes.find(s => s.a == a);
  const page2 = sh => (sh.r[0] + sh.r[2]) / 2 >= 994;
  // x of a cell: the cells of some rows are moved by a piecewise map [[from, to], ...] (the cells keep their order); page 1 unless p2
  const xmap = (rows, pts, p2 = false) => {
    const f = x => {
      for (let i = 1; i < pts.length; i++)
        if (x <= pts[i][0] + 0.01)
          return pts[i - 1][1] + ((x - pts[i - 1][0]) * (pts[i][1] - pts[i - 1][1])) / (pts[i][0] - pts[i - 1][0]);
      return x;
    };
    shapes.forEach(sh => {
      const row = rowOf(sh.a);
      if (page2(sh) === p2 && row >= rows[0] && row <= rows[1]) sh.r = [f(sh.r[0]), sh.r[1], f(sh.r[2]), sh.r[3]];
    });
  };
  // the empty square at the bottom right goes to the loadout; the roll call has 8 flights (rows 19-22 of page 2 go to the EOB tables)
  for (let i = shapes.length; i--;) {
    const sh = shapes[i],
      row = rowOf(sh.a);
    if (sh.a == 'Z60' || (page2(sh) && colOf(sh.a) >= 30 && row >= 19 && row <= 22)) shapes.splice(i, 1);
  }
  shapes.forEach(sh => {
    const r = sh.r,
      row = rowOf(sh.a);
    if ((row == 61 || row == 60) && r[2] < 1000) {
      // the loadout grows in width (and over the row below), the cells of its row move to the right
      if (sh.a == 'A61') sh.r = [11, r[1], 459, 2044];
      else if (sh.a == 'A60') sh.r = [11, r[1], 459, r[3]];
      else if (r[0] >= 254) {
        const m = x => 340 + ((x - 255) * (994 - 340)) / (908 - 255);
        sh.r = [m(r[0]), r[1], m(r[2]), r[3]];
      }
    }
    if (sh.a == 'A62') sh.r = [459, r[1], r[2], r[3]];
    // audio presets: narrower PRI column, wider FREQ
    if (row >= 6 && row <= 16 && !page2(sh)) {
      if (near(r[0], 792) && near(r[2], 850)) sh.r = [r[0], r[1], 830, r[3]];
      else if (near(r[0], 850) && near(r[2], 908)) sh.r = [830, r[1], r[2], r[3]];
    }
    // ATIS: twice as wide, taken from Airspace / TGT
    if ((row == 6 || row == 7) && !page2(sh)) {
      if (near(r[2], 562) && near(r[0], 11)) sh.r = [r[0], r[1], 332, r[3]];
      else if (near(r[0], 562) && near(r[2], 792)) sh.r = [332, r[1], r[2], r[3]];
    }
    // mission timing: narrower callsign column, wider aircraft column
    if (row <= 22 && page2(sh)) {
      if (near(r[2], 1217) && r[0] > 1040) sh.r = [r[0], r[1], 1180, r[3]];
      else if (near(r[0], 1217)) sh.r = [1180, r[1], r[2], r[3]];
    }
  });
  // roll call: the columns follow their text. Callsign (with the round button of the flight at its left), Target and Time on target get the room that ALT, FREQ, PUSH and the
  // others did not need: a long name of a target is written at its natural width (it was squeezed to three quarters)
  xmap(
    [1, 22],
    [
      [994, 994],
      [1049, 1049],
      [1180, 1221], // CALLSIGN
      [1273.5, 1301], // ACFT
      [1385.7, 1415], // HOLD
      [1498, 1495], // ALT
      [1610.2, 1585], // FREQ
      [1722.5, 1665], // PUSH
      [1890.8, 1911], // TGT
      [2035, 2035], // TOT
    ],
    true
  );
  // Known EOB: a narrower B/E gives its room to TYPE, LAT and LONG
  xmap(
    [24, 33],
    [
      [994, 994],
      [1049, 1049],
      [1105.1, 1105.1],
      [1161.2, 1177.2], // TYPE
      [1273.5, 1299], // LAT
      [1385.7, 1422], // LONG
      [1498, 1498], // B/E
    ],
    true
  );
  // flight plan: shorter Description, wider TOS
  xmap(
    [19, 34],
    [
      [11, 11],
      [255, 215],
      [562, 522],
      [994, 994],
    ]
  );
  // flight plan: the last column (Cont, now MSA) goes next to the elevation, the columns between move one place to the right
  {
    const cw = at('AA19').r[2] - at('AA19').r[0],
      x0 = at('K19').r[2];
    shapes.forEach(sh => {
      const row = rowOf(sh.a);
      if (page2(sh) || row < 19 || row > 34) return;
      if (colOf(sh.a) == colOf('AA')) sh.r = [x0, sh.r[1], x0 + cw, sh.r[3]];
      else if (sh.r[0] >= x0 - 0.01 && sh.r[2] <= 940) sh.r = [sh.r[0] + cw, sh.r[1], sh.r[2] + cw, sh.r[3]];
    });
    at('AA19').t = 'MSA';
  }
  // top band: narrower Start, Check in, Taxi, Take-off and Land, a wider Callsign, and ERAA instead of Aux
  xmap(
    [2, 3],
    [
      [11, 11],
      [203.1, 288],
      [307.8, 393],
      [417.7, 478],
      [533, 563],
      [648.2, 648],
      [792.3, 763],
      [936.4, 878],
      [994, 994],
    ]
  );
  at('AA2').t = 'ERAA';
  at('V42').t = 'ROE';
  {
    // a heading SOP in the middle of the box, like the ROE one above
    const h = at('V48'),
      t = at('V42');
    Object.assign(h, { fill: t.fill, t: 'SOP', sz: t.sz, bold: t.bold, ha: t.ha, va: t.va, b: [...t.b] });
  }
  // link: shorter NDL, wider Donor
  xmap(
    [39, 41],
    [
      [11, 11],
      [98, 98],
      [203, 153],
      [792, 742],
      [994, 994],
    ]
  );
  // targets: only three rows, the right half goes away and the left one takes the whole width (ST, Lat, Long, Elev, Description)
  {
    const TX = [11, 71, 271, 481, 581, 994],
      TC = ['A', 'B', 'D', 'F', 'H'].map(c => colOf(c + '1'));
    for (let i = shapes.length; i--;) {
      const sh = shapes[i],
        row = rowOf(sh.a);
      if (row < 35 || row > 38 || page2(sh)) continue;
      const j = TC.indexOf(colOf(sh.a));
      if (j < 0) shapes.splice(i, 1);
      else sh.r = [TX[j], sh.r[1], TX[j + 1], sh.r[3]];
    }
  }
  // loadout row: no DIST D/W and no NRM / IMM columns (the header and the empty cell below it). The room goes to the loadout (CFG / LMT, wider by a third) and to GW; DI, ROT, TO,
  // DIST and REF keep their width and move to the right
  {
    for (let i = shapes.length; i--;) if (/^[PT]6[01]$/.test(shapes[i].a)) shapes.splice(i, 1);
    const X = {
      E: [459, 569], // GW
      F: [569, 640.3], // DI
      G: [640.3, 718.8], // ROT
      I: [718.8, 797.3], // TO
      K: [797.3, 875.9], // DIST
      M: [875.9, 993.6], // REF (D/W), the last cell: a medium border at its right
    };
    shapes.forEach(sh => {
      const row = rowOf(sh.a),
        c = X[sh.a.replace(/\d+$/, '')];
      if ((row == 60 || row == 61) && !page2(sh) && c) {
        sh.r = [c[0], sh.r[1], c[1], sh.r[3]];
        if (c === X.M) sh.b = [sh.b[0], sh.b[1], 2, sh.b[3]];
      }
    });
  }
  // widths asked by the pilots (beta 1.2): a wider Tanker (from Track / ARCT); narrow M1-M4 (two to four digits) and a wider TOT / VUL; flight plan: narrower ST and
  // Description, the room shared by the other columns; roll call: a narrower Callsign for Aircraft and Target; Known EOB: narrower PPT for Type, Lat and Long
  xmap(
    [4, 5],
    [
      [11, 11],
      [150.7, 150.7],
      [307.8, 335],
      [475.3, 475.3],
      [994, 994],
    ]
  );
  xmap(
    [8, 9],
    [
      [11, 11],
      [98.4, 66],
      [203.1, 141],
      [307.8, 216],
      [360.1, 256],
      [619.4, 619.4],
      [994, 994],
    ]
  );
  {
    const E = [11, 84.1, 215.4, 320.1, 435.3, 521.8, 584.7, 710.6, 805.1, 868, 931, 994],
      N = [11, 57, 162],
      g = (E[2] - E[0] - (N[2] - N[0])) / (E.length - 3);
    for (let i = 3; i < E.length; i++) N.push(N[i - 1] + (E[i] - E[i - 1]) + g);
    xmap(
      [19, 34],
      E.map((x, i) => [x, N[i]])
    );
  }
  xmap(
    [1, 22],
    [
      [994, 994],
      [1049, 1049],
      [1221, 1195], // CALLSIGN (the round button of the flight is at its left: a long callsign like "Overlord 11" is squeezed a little)
      [1301, 1288], // ACFT
      [1415, 1402],
      [1495, 1482],
      [1585, 1572],
      [1665, 1652], // TGT from here
      [1911, 1911],
      [2035, 2035],
    ],
    true
  );
  xmap(
    [24, 33],
    [
      [994, 994],
      [1049, 1049],
      [1105.1, 1087], // PPT
      [1177.2, 1167], // TYPE
      [1299, 1292], // LAT
      [1422, 1422], // LONG
      [2035, 2035],
    ],
    true
  );
  // pilots: no FCR, ID and OWN columns (not used), their room goes to the others; six rows instead of eight (the flight has four aircraft, two are left to write by hand),
  // as tall as the eight were together
  {
    const inP = sh => !page2(sh) && rowOf(sh.a) >= 10 && rowOf(sh.a) <= 18 && sh.r[2] <= 792.5,
      gone = ['G', 'J', 'M'].map(c => colOf(c + '1')),
      X = { A: [11, 250], D: [250, 380], F: [380, 450], K: [450, 540], O: [540, 670], S: [670, 792.3] };
    const P = shapes.filter(sh => inP(sh) && rowOf(sh.a) >= 11),
      top = Math.min(...P.map(sh => sh.r[1])),
      bot = Math.max(...P.map(sh => sh.r[3])),
      h = (bot - top) / 6,
      lastB = new Map(P.filter(sh => rowOf(sh.a) == 18).map(sh => [sh.a.replace(/\d+$/, ''), sh.b[3]]));
    for (let i = shapes.length; i--;) {
      const sh = shapes[i];
      if (inP(sh) && (gone.includes(colOf(sh.a)) || rowOf(sh.a) >= 17)) shapes.splice(i, 1);
    }
    shapes.forEach(sh => {
      if (!inP(sh)) return;
      const c = sh.a.replace(/\d+$/, ''),
        row = rowOf(sh.a);
      if (X[c]) sh.r = [X[c][0], sh.r[1], X[c][1], sh.r[3]];
      if (row >= 11) sh.r = [sh.r[0], top + (row - 11) * h, sh.r[2], top + (row - 10) * h];
      if (row == 16 && lastB.has(c)) sh.b = [sh.b[0], sh.b[1], sh.b[2], lastB.get(c)];
    });
  }
  // heights. Page 2: the Known EOB / AO update tables take the room of the two roll call rows removed; then the whole page is scaled to the new top.
  // Page 1: the white band above is smaller and the room goes to the rows of the flight plan.
  {
    const top = n => Math.min(...shapes.filter(s => rowOf(s.a) == n && page2(s) && colOf(s.a) >= 30).map(s => s.r[1])),
      y23 = top(23),
      y25 = top(25),
      y34 = top(34);
    const R8 = Math.max(...shapes.filter(s => page2(s) && colOf(s.a) >= 30 && rowOf(s.a) == 17).map(s => s.r[3])),
      h = y25 - y23;
    const e = y =>
      y < y23 - 0.5 ? y : y < y25 - 0.5 ? R8 + (y - y23) : R8 + h + ((y - y25) * (y34 - (R8 + h))) / (y34 - y25);
    shapes.forEach(sh => {
      if (page2(sh) && rowOf(sh.a) >= 23 && rowOf(sh.a) <= 33 && colOf(sh.a) >= 30)
        sh.r = [sh.r[0], e(sh.r[1]), sh.r[2], e(sh.r[3])];
    });
    const T = 165,
      T2 = 120,
      k = (2044 - T) / (2044 - 209),
      k2 = (2044 - T2) / (2044 - 209),
      f0 = at('A20').r[1],
      f1 = at('A34').r[3],
      gain = T - T2;
    const y1 = y => {
      const b = T + (y - 209) * k;
      return y <= f0 ? b - gain : y >= f1 ? b : b - gain + (gain * (y - f0)) / (f1 - f0);
    };
    shapes.forEach(sh => {
      const fy = page2(sh) ? y => T2 + (y - 209) * k2 : y1;
      sh.r = [sh.r[0], fy(sh.r[1]), sh.r[2], fy(sh.r[3])];
    });
  }
  const BY = new Map(shapes.map(s => [s.a, s]));
  const F = [],
    used = new Set();
  const cell = a => {
    const s = BY.get(a);
    if (!s) throw new Error('MDC layout: no cell ' + a);
    return s;
  };
  const rect = (a, b) => {
    const p = cell(a).r,
      q = cell(b || a).r;
    return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])];
  };
  const field = (a, k, lab, grp, o = {}) => {
    const r = o.r || rect(a, o.to);
    if (o.use !== false) (o.all || [a]).forEach(x => used.add(x));
    F.push({ k, lab, grp, r, multi: o.multi, lt: o.lt, red: o.red, img: o.img, alt: o.alt });
  };
  const L = (c, r) => {
    // column letters of an index
    let s = '';
    for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return s + r;
  };

  // ============================================================== PAGE 1
  const top = [
    ['A3', 'cs', 'Callsign'],
    ['D3', 'step', 'Step'],
    ['F3', 'start', 'Start'],
    ['I3', 'chkin', 'Check in'],
    ['M3', 'taxi', 'Taxi'],
    ['Q3', 'to_time', 'Takeoff'],
    ['V3', 'ld_time', 'Land'],
    ['AA3', 'aux', 'ERAA (whole route, set by the program)'],
    ['A5', 'pkg', 'MSN #'],
    ['C5', 'su0_0', 'Tanker'],
    ['F5', 'su0_3', 'Track / ARCT'],
    ['K5', 'su0_1', 'Tanker TCN / M3'],
    ['N5', 'tk_alt', 'Tanker ALT'],
    ['P5', 'tk_off', 'Tanker OFF'],
    ['R5', 'tk_jb', 'Tanker J/B'],
    ['W5', 'su0_2', 'Boom freq'],
    ['A7', 'airsp', 'Airspace / TGT'],
    ['A9', 'm1', 'M1 (IFF mode 1)'],
    ['B9', 'm2', 'M2 (IFF mode 2)'],
    ['D9', 'm3', 'M3 (IFF mode 3)'],
    ['F9', 'm4', 'M4 (IFF mode 4)'],
    ['G9', 'd1', 'TOT / VUL'],
  ];
  top.forEach(([a, k, lab]) => field(a, k, lab, 'Mission'));
  // alt: when the METAR cannot be read at the smallest size, the cell shows the colour code only (hidden key matis_c)
  field('N7', 'matis', 'ATIS of the departure airbase (as BMS says it)', 'Mission', {
    multi: 1,
    lt: 1,
    r: rect('N6', 'N7'),
    alt: 'matis_c',
  });
  {
    const r = cell('P9').r,
      m = (r[0] + r[2]) / 2;
    field('P9', 'joker', 'Joker', 'Mission', { r: [r[0], r[1], m, r[3]] });
    field('P9', 'bingo', 'Bingo', 'Mission', { r: [m, r[1], r[2], r[3]], red: 1, use: false });
  }
  // audio presets: PRI / FREQ / AGENCY
  ['1 OPS', '2 GND', '3 TWR', '4 DEP/APR', '5 CHKN', '6 C2/TAC', '13 TNKR', '10 ALT A', '11 ALT T', '12 ALT G'].forEach(
    (p, i) => field('X' + (7 + i), `ps${i}`, 'Preset ' + p, 'Audio presets')
  );
  ['W18', 'Y18', 'AA18'].forEach((a, j) => field(a, `nav0_${j}`, 'NAV ' + (j + 1), 'NAV'));
  // pilots (6 rows: the first four are the flight)
  const PC = [
    ['A', 'fl%_0', 'Pilot'],
    ['D', 'fl%_c', 'Callsign'],
    ['F', 'fl%_2', 'TCN'],
    ['K', 'fl%_1', 'IDM'],
    ['O', 'fl%_s', 'STN'],
    ['S', 'fl%_5', 'Laser (conf-lsr code)'],
  ];
  for (let r = 0; r < 6; r++)
    PC.forEach(([c, k, lab]) => field(c + (11 + r), k.replace('%', r), `${lab} ${r + 1}`, 'Pilots'));
  // steerpoints (15 rows)
  const SC = [
    ['A', 'fp%_st', 'ST'],
    ['B', 'fp%_0', 'Description'],
    ['E', 'fp%_8', 'Lat'],
    ['G', 'fp%_9', 'Long'],
    ['K', 'fp%_5', 'Elev'],
    ['N', 'fp%_1', 'TOS'],
    ['R', 'fp%_10', 'Time'],
    ['U', 'fp%_3', 'Dist'],
    ['W', 'fp%_2', 'Hdg'],
    ['Y', 'fp%_6', 'Fuel'],
    ['AA', 'fp%_11', 'MSA'],
  ];
  for (let r = 0; r < 15; r++)
    SC.forEach(([c, k, lab]) => field(c + (20 + r), k.replace('%', r), `${lab} ${r + 1}`, 'Steerpoints'));
  // second table: targets / points (3 rows)
  const HA = [
    ['A', 'ST'],
    ['B', 'Lat'],
    ['D', 'Long'],
    ['F', 'Elev'],
    ['H', 'Description'],
  ];
  for (let r = 0; r < 3; r++) {
    HA.forEach(([c, lab], j) => field(c + (36 + r), `t${r}_${j}`, `${lab} ${r + 1}`, 'Targets and points'));
  }
  // link
  for (let i = 0; i < 2; i++) {
    const y = 40 + i,
      n = 'AB'[i];
    [
      ['B', 'ndl', 'NDL'],
      ['D', 'fc', 'FC'],
      ['E', 'mc', 'MC'],
      ['F', 'sc', 'SC'],
      ['O', 'fl', 'Flight'],
      ['S', 'tm', 'Team'],
      ['W', 'dn', 'Donor'],
      ['Z', 'dn2', 'Donor 2'],
    ].forEach(([c, k, lab]) => field(c + y, `dl${i}_${k}`, `${lab} (${n})`, 'Link'));
  }
  // the Overview box of the blank holds the ROE (top) and the SOP (bottom) of the card: the same fields as on the Datacard, filled by the menu of ROE / SOP
  field('V43', 'roe', 'ROE', 'ROE / SOP', { to: 'V47', multi: 1, all: ['V43', 'V44', 'V45', 'V46', 'V47'] });
  field('V49', 'sop', 'SOP', 'ROE / SOP', { to: 'V53', multi: 1, all: ['V48', 'V49', 'V50', 'V51', 'V52', 'V53'] });
  {
    const all = [];
    for (let r = 42; r <= 59; r++) for (let c = 1; c <= 21; c++) all.push(L(c, r));
    const a = cell('A42').r,
      z = cell('A59').r,
      e = cell('U42').r;
    field('A42', 'shot', 'Screenshot', 'Screenshot', { r: [a[0] + 3, a[1] + 3, e[2] - 2, z[3] - 3], img: 1, all });
  }
  field('A61', 'cfg', 'CFG / LMT (loadout)', 'Configuration', { multi: 1 });
  [
    ['E61', 'gw', 'GW'],
    ['F61', 'drag', 'DI (drag index)'],
    ['G61', 'rot', 'ROT'],
    ['I61', 'tospec', 'TO'],
    ['K61', 'cfg_dist', 'DIST'],
    ['M61', 'ref', 'REF (D/W)'],
  ].forEach(([a, k, lab]) => field(a, k, lab, 'Configuration'));
  field('R62', 'srv', 'Server IP', 'Server', { to: 'Y62', all: 'RSTUVWXY'.split('').map(c => c + 62) });

  // ============================================================== PAGE 2
  const RC = [
    ['AD', 'Callsign'],
    ['AG', 'Aircraft'],
    ['AH', 'Hold'],
    ['AJ', 'Alt'],
    ['AL', 'Freq'],
    ['AN', 'Push'],
    ['AP', 'Target'],
    ['AS', 'TOT'],
  ];
  for (let r = 0; r < 8; r++)
    RC.forEach(([c, lab], j) => field(c + (3 + 2 * r), `rc${r}_${j}`, `Roll call ${r + 1} ${lab}`, 'Mission timing'));
  // every other empty cell of the page: a field named after its address, labelled with the nearest heading above it
  const heads = shapes.filter(s => s.t && colOf(s.a) >= 30);
  const grpOf = s => {
    const c = colOf(s.a),
      r = rowOf(s.a);
    if (r < 23) return 'Mission timing';
    if (r < 34) return c < 38 ? 'Known EOB' : 'AO update';
    if (r < 50) return c < 35 ? 'Mission timeline' : c < 39 ? 'Airspace' : 'Mission codewords';
    if (r < 56) return c < 39 ? 'Spins' : 'CSAR data';
    return c < 38 ? 'In-flight report' : 'Contracts';
  };
  // the empty cells of the page: neighbours with no line between them are one cell to write in (the blank has some cut in pieces by its merged cells)
  const cand = shapes
    .filter(s => colOf(s.a) >= 30 && !s.t && !used.has(s.a) && !dark(s.fill) && s.r[2] - s.r[0] >= 8)
    .map(s => ({ a: s.a, r: s.r.slice(), fill: s.fill, b: s.b.slice() }));
  const same = (p, q) => Math.abs(p - q) < 1.5;
  for (let again = true; again;) {
    again = false;
    for (let x = 0; x < cand.length && !again; x++)
      for (let y = 0; y < cand.length && !again; y++) {
        const p = cand[x],
          q = cand[y];
        if (x == y || p.fill != q.fill) continue;
        const hz = same(p.r[1], q.r[1]) && same(p.r[3], q.r[3]) && same(p.r[2], q.r[0]) && !p.b[2] && !q.b[0],
          vt = same(p.r[0], q.r[0]) && same(p.r[2], q.r[2]) && same(p.r[3], q.r[1]) && !p.b[3] && !q.b[1];
        if (!hz && !vt) continue;
        p.r = [Math.min(p.r[0], q.r[0]), Math.min(p.r[1], q.r[1]), Math.max(p.r[2], q.r[2]), Math.max(p.r[3], q.r[3])];
        p.b = hz ? [p.b[0], p.b[1], q.b[2], p.b[3]] : [p.b[0], p.b[1], p.b[2], q.b[3]];
        cand.splice(y, 1);
        again = true;
      }
  }
  cand.forEach(s => {
    const h = heads
      .filter(q => q.r[3] <= s.r[1] + 3 && Math.min(q.r[2], s.r[2]) - Math.max(q.r[0], s.r[0]) > 6)
      .sort((p, q) => q.r[3] - p.r[3])[0];
    const hd = h ? h.t.replace(/\s+/g, ' ').trim() : '';
    field(s.a, 'x' + s.a, `${hd || 'Cell'} ${s.a}`, grpOf(s), { r: s.r, multi: s.r[3] - s.r[1] > 80 ? 1 : 0 });
  });
  return { w: W, h: W, shapes, fields: F };
}

// the text of a cell, in the picture
function paintText(x, s) {
  if (!s.t || s.rot == 255) return;
  const [a, b, c, d] = s.r,
    fs = (s.sz || 10) * FS,
    bg = s.fill && dark(s.fill);
  x.fillStyle = s.col || (bg ? '#fff' : '#000');
  const rot = s.rot == 90,
    w = (rot ? d - b : c - a) - 6,
    h = rot ? c - a : d - b;
  x.save();
  const mid = (a + c) / 2,
    cy = (b + d) / 2;
  if (rot) {
    x.translate(mid, cy);
    x.rotate(-Math.PI / 2);
    x.scale(HX, 1);
  } else x.translate(a + 3, b);
  const font = k => `${s.bold ? 'bold ' : ''}${s.it ? 'italic ' : ''}${k}px Arial`;
  let f = fs;
  const lines = s.t.split('\n');
  const fit = () => {
    x.font = font(f);
    return Math.max(...lines.map(t => x.measureText(t).width));
  };
  const avail = rot ? w : w / HX;
  if (!s.wrap) while (f > 7 && fit() > avail) f -= 0.5;
  x.font = font(f);
  let out = lines;
  if (s.wrap) {
    out = [];
    lines.forEach(t => {
      let cur = '';
      t.split(' ').forEach(wd => {
        const q = cur ? cur + ' ' + wd : wd;
        if (cur && x.measureText(q).width > avail) {
          out.push(cur);
          cur = wd;
        } else cur = q;
      });
      out.push(cur);
    });
  }
  const lh = f * 1.15,
    th = out.length * lh;
  const ha = s.ha || 'left',
    va = s.va || 'bottom';
  x.textBaseline = 'middle';
  out.forEach((t, i) => {
    const y0 = rot ? 0 : va == 'top' ? 2 : va == 'center' ? (h - th) / 2 : h - th - 2;
    const yy = rot ? (i - (out.length - 1) / 2) * lh : y0 + lh * (i + 0.5);
    const tw = x.measureText(t).width;
    let xx;
    if (rot) {
      x.textAlign = 'center';
      xx = 0;
    } else if (ha == 'center' || ha == 'centerContinuous') {
      x.textAlign = 'center';
      xx = (c - a - 6) / (2 * HX);
    } else if (ha == 'right') {
      x.textAlign = 'right';
      xx = (c - a - 6) / HX;
    } else {
      x.textAlign = 'left';
      xx = 0;
    }
    if (!rot) {
      x.save();
      x.scale(HX, 1);
      x.fillText(t, xx, yy);
      x.restore();
    } else x.fillText(t, xx, yy);
    void tw;
  });
  x.restore();
}

export function paintBlank(x, lay) {
  x.fillStyle = '#fff';
  x.fillRect(0, 0, lay.w, lay.h);
  x.textBaseline = 'middle';
  lay.shapes.forEach(s => {
    if (s.fill) {
      x.fillStyle = s.fill;
      x.fillRect(s.r[0], s.r[1], s.r[2] - s.r[0], s.r[3] - s.r[1]);
    }
  });
  lay.shapes.forEach(s => paintText(x, s));
  x.strokeStyle = '#000';
  x.lineCap = 'butt';
  lay.shapes.forEach(s => {
    const [a, b, c, d] = s.r;
    const seg = (i, x1, y1, x2, y2) => {
      if (!s.b[i]) return;
      x.lineWidth = BW[s.b[i]];
      x.beginPath();
      x.moveTo(x1, y1);
      x.lineTo(x2, y2);
      x.stroke();
    };
    seg(0, a, b, a, d);
    seg(1, a, b, c, b);
    seg(2, c, b, c, d);
    seg(3, a, d, c, d);
  });
  // the "/" between Joker and Bingo (one cell of the blank)
  const jb = lay.shapes.find(s => s.a == 'P9');
  if (jb) {
    x.fillStyle = '#000';
    x.font = 'bold 22px Arial';
    x.textAlign = 'center';
    x.fillText('/', (jb.r[0] + jb.r[2]) / 2, (jb.r[1] + jb.r[3]) / 2 + 1);
  }
}

export const LAYOUT = buildLayout();
// the cell rectangle of the screenshot box (the map screenshot goes here)
export const SHOT = LAYOUT.fields.find(f => f.img).r;
