// Unit symbols after APP-6 / MIL-STD-2525 (1.5.0-beta.59: every sign checked against the standard; the ships after the pictures of the user), drawn as SVG: blue rectangle =
// friendly, red diamond = hostile, green square = neutral, yellow quatrefoil = unknown. The inner sign depends on the BMS unit category (UCD name). One source of drawings for the
// map, the briefing board, the TacRef, the Interdiction / CAS map and the picture of A-G > Target (unitSign gives the paths for a canvas).

// The frames in a box 28 wide: [height, middle, path]. A submarine has a frame open at the top.
const DIA = 'M14 2L26 14L14 26L2 14Z',
  FRAMES = {
    friend: [20, 10, 'M2 2H26V18H2Z'],
    hostile: [28, 14, DIA],
    neutral: [24, 12, 'M4 2H24V22H4Z'],
    unknown: [28, 14, 'M8 8A6 6 0 0 1 20 8A6 6 0 0 1 20 20A6 6 0 0 1 8 20A6 6 0 0 1 8 8Z'],
  },
  SUBFRAMES = {
    friend: [24, 12, 'M3 2V10Q4 22 14 22Q24 22 25 10V2'],
    hostile: [26, 12, 'M4 2V14L14 24L24 14V2'],
    neutral: [24, 12, 'M4 2V22H24V2'],
  };
const frameOf = (gk, side) => (gk == 'sub' && SUBFRAMES[side]) || FRAMES[side] || FRAMES.neutral;

// The parts of the signs that touch the frame: k = 'r' rectangle, 'd' diamond (also the quatrefoil), 'q' square
const X = { r: 'M-12-8L12 8M-12 8L12-8', d: 'M-7.2-4.8L7.2 4.8M-7.2 4.8L7.2-4.8', q: 'M-10-10L10 10M-10 10L10-10' },
  SLASH = { r: 'M-12 8L12-8', d: 'M-7.2 4.8L7.2-4.8', q: 'M-10 10L10-10' },
  DOME = { r: 'M-11 7Q0 .6 11 7', d: 'M-5.4 6Q0 1.6 5.4 6', q: 'M-10 8.5Q0 1 10 8.5' },
  LOW = { r: 'M-12 4H12', d: 'M-7.6 4.4H7.6', q: 'M-10 5H10' },
  TOP = { r: 'M-12-4H12', d: 'M-7.6-4.4H7.6', q: 'M-10-5H10' },
  WINGS = {
    r: 'M-4.4 7.2Q-4.4 4.4-2.2 4.4Q0 4.4 0 7.2Q0 4.4 2.2 4.4Q4.4 4.4 4.4 7.2',
    d: 'M-4.6 6Q-4.4 4-2.3 4Q-.2 4 0 6Q.2 4 2.3 4Q4.4 4 4.6 6',
    q: 'M-4.4 9Q-4.4 6.2-2.2 6.2Q0 6.2 0 9Q0 6.2 2.2 6.2Q4.4 6.2 4.4 9',
  },
  VEE = { r: 'M-2.6-7.4L0-4.4L2.6-7.4', d: 'M-2.6-9L0-6L2.6-9', q: 'M-2.6-9.4L0-6.4L2.6-9.4' },
  FORCE = {
    r: 'M-8.4 5V-2.6L-5.6-5.4M8.4 5V-2.6L5.6-5.4',
    d: 'M-6.6 3.8V-2.6L-4.4-4.8M6.6 3.8V-2.6L4.4-4.8',
    q: 'M-8.2 5V-2.6L-5.4-5.4M8.2 5V-2.6L5.4-5.4',
  };
const pill = (a, b) =>
    `M${b - a} ${-b}H${a - b}A${b} ${b} 0 0 1 ${a - b} ${b}H${b - a}A${b} ${b} 0 0 1 ${b - a} ${-b}Z`,
  dot = (y, r) => `M${-r} ${y}A${r} ${r} 0 1 1 ${r} ${y}A${r} ${r} 0 1 1 ${-r} ${y}Z`;
const OVAL = { r: pill(7, 3.6), d: pill(6, 3.1), q: pill(7, 3.6) },
  SHIP = {
    carrier: ['M-4.8-4.4H-2.6V-1.8H4.8L0 4.6L-4.8-1.8Z', 'M-3.9-3.6H-2.1V-1.5H3.9L0 3.8L-3.9-1.5Z'],
    amph: [
      'M-1.7-5V-2H-4.6L-.4 3.6H4.6V5H-.9V3.6H.2L4.6-2H1.7V-5Z',
      'M-1.4-4.1V-1.6H-3.8L-.3 3H3.8V4.1H-.7V3H.2L3.8-1.6H1.4V-4.1Z',
    ],
  },
  ANCHOR =
    'M-1.2-4.7A1.2 1.2 0 1 1 1.2-4.7A1.2 1.2 0 1 1-1.2-4.7M0-3.5V5M-2.8-1.9H2.8M-5 1.2Q-4.4 5 0 5Q4.4 5 5 1.2M-5.9 2.6L-5 .9L-3.4 2M5.9 2.6L5 .9L3.4 2';
// The inner signs, round the middle of the frame: l = lines, f = filled shape, t = letters [text, size, y of the baseline]
const G = {
  inf: k => ({ l: X[k] }),
  armor: k => ({ l: OVAL[k] }),
  mech: k => ({ l: X[k] + OVAL[k] }),
  cav: k => ({ l: SLASH[k] }),
  armcav: k => ({ l: SLASH[k] + OVAL[k] }),
  art: () => ({ f: dot(0, 2.2) }),
  spart: k => ({ l: OVAL[k], f: dot(0, 1.9) }),
  // a dot with two chevrons; a dot with an arrow is a mortar
  rocket: () => ({ l: 'M-2.8-1.2L0-3.6L2.8-1.2M-2.8-3.9L0-6.3L2.8-3.9', f: dot(2.6, 2) }),
  missile: () => ({ l: 'M-1.7 4.4V-3.4Q-1.7-5.4 0-5.4Q1.7-5.4 1.7-3.4V4.4M0 4.4V-3.4' }),
  ad: k => ({ l: DOME[k] + 'M-1.7 3.6V-3.4Q-1.7-5.4 0-5.4Q1.7-5.4 1.7-3.4V3.6' }),
  shorad: k => ({ l: DOME[k], t: ['SRD', 7, k == 'd' ? 1.6 : 1.8] }),
  aaa: k => ({ l: DOME[k] + 'M0 3.4V-5M-2.7 1.6V-3M2.7 1.6V-3' }),
  basedef: k => ({ l: DOME[k] }), // air defense, no kind
  abn: k => ({ l: X[k] + WINGS[k] }),
  aslt: k => ({ l: X[k] + VEE[k] }),
  mar: k => ({ l: X[k] + ANCHOR }),
  sf: () => ({ t: ['SF', 9, 3.2] }),
  eng: k => ({ l: k == 'd' ? 'M-5.6 2.8V-2.6H5.6V2.8M0-2.6V2' : 'M-6.5 3V-2.6H6.5V3M0-2.6V2' }),
  sup: k => ({ l: LOW[k] }),
  hq: k => ({ l: TOP[k] }), // and the staff under the frame (STAFF)
  carrier: k => ({ l: FORCE[k], f: SHIP.carrier[k == 'd' ? 1 : 0] }),
  amph: k => ({ l: FORCE[k], f: SHIP.amph[k == 'd' ? 1 : 0] }),
  ship: () => ({ f: 'M-.7-6.2H.7V-5H4V-3.6H.7V-2.4H1.7V-.6H5L0 5.4L-5-.6H-1.7V-2.4H-.7V-3.6H-4V-5H-.7Z' }),
  mv: () => ({ l: ANCHOR }),
  // the hull of the standard, with a sail and a periscope (user)
  sub: () => ({ f: 'M-5.2-.6H-1.9L-1.5-3.2H.5V-7.6H3.2V-6.2H1.8V-3.2L2.2-.6H5.2L7.6 2L5.2 4.6H-5.2L-7.6 2Z' }),
  unk: () => ({ t: ['?', 8.5, 3.2] }),
};
const KEY = { friend: 'r', neutral: 'q' };
export const unitSign = (gk, side) => (G[gk] || G.unk)(KEY[side] || 'd');
const inner = p =>
  (p.l ? `<path d="${p.l}"/>` : '') +
  (p.f ? `<path d="${p.f}" class="f"/>` : '') +
  (p.t ? `<text y="${p.t[2]}" text-anchor="middle" class="t" style="font-size:${p.t[1]}px">${p.t[0]}</text>` : '');
// the marks outside the frame, a line with a dark edge: the staff of a headquarters, the X of a brigade (a battalion has no mark, user)
const STAFF = { friend: 'M2 18V25', hostile: 'M2 14V31', neutral: 'M4 22V29', unknown: 'M2 14V31' },
  mark = (d, c = '') => `<g class="ec${c}"><path d="${d}" class="k"/><path d="${d}"/></g>`;
export const BRIGADE = 'M11.8-5.6L16.2-1.2M16.2-5.6L11.8-1.2';
export const CAT_GLYPH = {
  Armored: 'armor',
  Tank: 'armor',
  Mech: 'mech',
  'Motor Rifle': 'mech',
  'Armored Cavalry': 'armcav',
  Cavalry: 'armcav', // M3 and M1 in BMS
  Infantry: 'inf',
  Airborne: 'abn',
  'Air Assault': 'aslt',
  Airmobile: 'aslt',
  Marine: 'mar',
  'Amphibian Assault': 'mar',
  'Spec Ops': 'sf',
  Engineer: 'eng',
  HQ: 'hq',
  Supply: 'sup',
  Rocket: 'rocket',
  'Rocket Artillery': 'rocket',
  Missile: 'missile',
  'SS Missile': 'missile',
  'SP Artillery': 'spart',
  'Towed Artillery': 'art',
  'SP Guns': 'spart',
  'Towed Gun': 'art',
  'Air Defense': 'ad',
  SHORAD: 'shorad',
  AAA: 'aaa',
  'Base Defense': 'basedef',
  SAG: 'ship',
  CSG: 'carrier',
  ARG: 'amph',
  'ASW/SUW': 'ship',
  Sub: 'sub',
  MV: 'mv',
};
// sea: a naval unit; one of an unknown category is a ship of no kind (the anchor)
export const glyphOf = (cat, sea = false) => CAT_GLYPH[cat] || (sea ? 'mv' : 'unk');

// side: 'friend' | 'hostile' | 'neutral'. Returns {html, w, h, gk} with the symbol as an inline SVG string. The marks (brigade, staff) go out of the box: the frame keeps its place.
export function unitSymbol(cat, side, { sea = false, brigade = false } = {}) {
  const gk = glyphOf(cat, sea),
    [h, cy, frame] = frameOf(gk, side),
    marks = (gk == 'hq' ? mark(STAFF[side] || STAFF.neutral) : '') + (brigade ? mark(BRIGADE, ' bde') : '');
  return {
    w: 28,
    h,
    gk,
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="${h}" viewBox="0 0 28 ${h}" class="u-${side}" style="--c:${SIDE_COL[side] || SIDE_COL.neutral}">${marks}<path d="${frame}" class="fr"/><g transform="translate(14 ${cy})" class="gl">${inner(unitSign(gk, side))}</g></svg>`,
  };
}

// Airbase and navaid icons (SVG strings, 18 x 18). Airbase: two parallel runways cut across by a third (no circle); VOR: hexagon with a dot; VOR/DME: box with the hexagon points; DME: box; VORTAC: hexagon with three
// blocks; TACAN: three-lobed shape; NDB: dotted circles (symbols as in the standard chart legend).
export function placeIcon(kind, sub, color) {
  let g;
  if (kind == 'ab')
    g =
      '<g transform="rotate(45 9 9)"><path d="M7.4 1.5V16.5M10.6 1.5V16.5" class="th"/><path d="M3.5 11.4L14.5 6.6" class="th"/></g>'; // two parallel runways cut across by a third
  else if (sub == 'vortac')
    g =
      '<path d="M5.5 4.5H12.5L15.5 9.5L12.5 14.5H5.5L2.5 9.5Z" class="fr"/><path d="M2.5 9.5L5.5 4.5L3 2.8L0.3 7.3Z M15.5 9.5L12.5 4.5L15 2.8L17.7 7.3Z M6.3 14.5H11.7V17.5H6.3Z" class="f"/><circle cx="9" cy="9.5" r="1.3" class="f"/>';
  else if (sub == 'vordme')
    g =
      '<rect x="1.5" y="3" width="15" height="12" class="fr"/><path d="M1.5 9L5 3M1.5 9L5 15M16.5 9L13 3M16.5 9L13 15" class="th2"/><circle cx="9" cy="9" r="1.3" class="f"/>';
  else if (sub == 'dme')
    g = '<rect x="1.5" y="3" width="15" height="12" class="fr"/><circle cx="9" cy="9" r="1.3" class="f"/>';
  else if (sub == 'vor')
    g = '<path d="M5 3.5H13L16.5 9L13 14.5H5L1.5 9Z" class="fr"/><circle cx="9" cy="9" r="1.4" class="f"/>';
  else if (sub == 'ndb')
    g =
      '<circle cx="9" cy="9" r="8" class="dr" stroke-dasharray="0.01 1.5"/><circle cx="9" cy="9" r="6.2" class="dr" stroke-dasharray="0.01 1.35"/><circle cx="9" cy="9" r="4.4" class="dr" stroke-dasharray="0.01 1.2"/><circle cx="9" cy="9" r="2.4" class="fr" style="fill:#0d1b2a"/><circle cx="9" cy="9" r=".8" class="f"/>';
  else if (sub == 'tacan')
    g =
      '<path d="M1.5 8.6L4.4 3.2L7.3 5.1H10.7L13.6 3.2L16.5 8.6L12.9 12.2V16.3H5.1V12.2Z" class="fr"/><circle cx="9" cy="9.4" r="1.4" class="f"/>';
  else g = '<path d="M5 3.5H13L16.5 9L13 14.5H5L1.5 9Z" class="fr"/><circle cx="9" cy="9" r="1.4" class="f"/>';
  return {
    w: 18,
    h: 18,
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18"${kind == 'ab' ? ' class="ab"' : ''} style="--c:${color || (kind == 'ab' ? '#e6edf3' : '#6cb6ff')}"><g class="ol">${g}</g>${g}</svg>`,
  };
}

// The same symbols as a picture (an SVG with its colours written in it, for a canvas): the frames of unitSymbol plus the unknown one (a quatrefoil, yellow).
// gk: the key of the inner sign (GLYPH_KEYS), side: 'friend' | 'hostile' | 'neutral' | 'unknown', px: the width. Used by the briefing board.
export const SIDE_COL = { friend: '#4f8cff', hostile: '#ff5d5d', neutral: '#4cc38a', unknown: '#f5d742' };
export const GLYPH_KEYS = Object.keys(G);
export function symbolSvg(gk, side, px = 28) {
  const col = SIDE_COL[side] || SIDE_COL.neutral,
    [h0, cy, frame] = frameOf(gk, side),
    pad = gk == 'hq' ? 6 : 0, // room for the staff, the same above: the frame stays in the middle
    h = h0 + 2 * pad,
    k = px / 28;
  // the colours in the attributes, not in a <style>: a style of one picture would colour the others of the page
  const fr = `class="fr" fill="#0d1b2ad9" stroke="${col}" stroke-width="1.6"`,
    sign = inner(unitSign(gk, side))
      .replace('class="f"', `class="f" fill="${col}" stroke="none"`)
      .replace(
        'class="t"',
        `class="t" fill="${col}" stroke="none" font-family="system-ui,sans-serif" font-weight="700"`
      );
  return {
    w: 28 * k,
    h: h * k,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${28 * k}" height="${h * k}" viewBox="0 ${-pad} 28 ${h}">${pad ? `<path d="${STAFF[side] || STAFF.neutral}" ${fr}/>` : ''}<path d="${frame}" ${fr}/><g transform="translate(14 ${cy})" class="gl" fill="none" stroke="${col}" stroke-width="1.4" stroke-linejoin="round">${sign}</g></svg>`,
  };
}
// the airbase icon of the map as a picture (colour written in it)
export function airbaseSvg(side, px = 20) {
  const col = side == 'hostile' ? '#ff5d5d' : side == 'friend' ? '#ffffff' : side == 'unknown' ? '#f5d742' : '#9aa4b2';
  const s = placeIcon('ab', null, col)
    .html.replace('<svg ', `<svg width="${px}" height="${px}" `)
    .replace(/width="18" height="18" /, '');
  const st = `<style>.ol{display:none}.th{stroke:${col};stroke-width:2.4;fill:none}</style>`;
  return { w: px, h: px, svg: s.replace('>', '>' + st) };
}
// A unit sign in the friendly frame, in the colour of the text around it (class nts): the lists of the TacRef. The radar is not a unit of
// the map, so it is not in G (the briefing board offers all of G).
const RADAR = { l: 'M-6-3.25Q-6.4 3.75 5.2 3.5M-1.6 .5L2-1.75L2.4 .5L6.4-3' };
export const plainSymbol = gk =>
  `<svg class="nts" viewBox="0 0 28 20" aria-hidden="true"><path d="${FRAMES.friend[2]}"/><g transform="translate(14 10)">${inner(gk == 'radar' ? RADAR : unitSign(gk, 'friend'))}</g></svg>`;
