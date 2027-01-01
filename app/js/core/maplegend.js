// The legend of the map (1.4.0-beta.59): the symbols of the layers that are on, in the part of the map on the screen. The map (core/mapview.js) gives
// the items it finds (a copy of the icon it draws, its words); this module sorts them into sections, removes the duplicates and writes the panel.
// Pure: no DOM, tested in tests/run-maplegend.mjs.

// the sections, in the order of the panel (left to right)
export const LEG_SECS = [
  'Selected flight',
  'Navigation',
  'Units in view',
  'SAM range',
  'DTC steerpoints',
  'In flight',
  'Display',
];
// the most items a section shows; the units are all there, the most frequent first (1.5.0-beta.59: the signs have no letters, so the legend has to say them all)
export const LEG_MAX = 8;
// the units: more items than this make a long section (class lg2), which goes on in the next columns of the panel; the others stay in one column
export const LEG_COL = 4;
// the words for the inner sign of a unit symbol (core/mapsymbols.js, keys of its glyphs)
export const GLYPH_WORD = {
  inf: 'infantry',
  armor: 'armor',
  mech: 'mechanized',
  cav: 'cavalry',
  armcav: 'armored cavalry',
  art: 'artillery',
  spart: 'self-propelled artillery',
  rocket: 'rocket artillery',
  missile: 'missile',
  ad: 'SAM',
  shorad: 'SHORAD',
  aaa: 'AAA',
  basedef: 'base defense',
  abn: 'airborne',
  aslt: 'air assault',
  ship: 'warship',
  carrier: 'carrier group',
  amph: 'amphibious group',
  mv: 'merchant ship',
  sub: 'submarine',
  hq: 'HQ',
  eng: 'engineer',
  sup: 'supply',
  sf: 'special forces',
  mar: 'marines',
  unk: 'unit not identified',
};
export const SIDE_WORD = { friend: 'Friendly', hostile: 'Enemy', neutral: 'Neutral', unknown: 'Unknown' };

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// items: [{sec, label, icon (html), n?}] (n: how many of it on the screen) -> [{sec, items: [{label, icon, n}]}], the sections in LEG_SECS order,
// one item per label (the first icon kept, the counts added), the most frequent first in a section with counts, at most LEG_MAX
export function legendSections(items) {
  const by = new Map();
  (items || []).forEach(it => {
    if (!it || !LEG_SECS.includes(it.sec) || !it.label) return;
    if (!by.has(it.sec)) by.set(it.sec, new Map());
    const m = by.get(it.sec),
      o = m.get(it.label);
    if (o) o.n += it.n || 1;
    else m.set(it.label, { label: it.label, icon: it.icon || '', n: it.n || 1, at: m.size });
  });
  return LEG_SECS.filter(s => by.has(s)).map(s => {
    const L = [...by.get(s).values()];
    if (s == 'Units in view') L.sort((a, b) => b.n - a.n || a.at - b.at);
    const max = s == 'Units in view' ? Infinity : LEG_MAX;
    return { sec: s, items: L.slice(0, max), more: Math.max(0, L.length - max) };
  });
}

// the panel: one column per section; nothing on the screen -> one line that says so
export function legendHtml(secs) {
  if (!secs || !secs.length) return '<div class="lgnone">No symbols in this part of the map.</div>';
  return secs
    .map(
      s =>
        `<div class="lgcol${s.sec == 'Units in view' && s.items.length > LEG_COL ? ' lg2' : ''}"><div class="lgh">${esc(s.sec)}</div><div class="lgrs">${s.items
          .map(i => `<div class="lgr"><span class="lgi">${i.icon}</span><span>${esc(i.label)}</span></div>`)
          .join('')}</div>${s.more ? `<div class="lgr lgm">+ ${s.more} more</div>` : ''}</div>`
    )
    .join('');
}
