// @ts-check
// The flags of the sides of a campaign, drawn here in a few shapes (18 x 12): Windows has no flag emoji. The sides are known by the name
// that the theater gives them; a side with no drawing gets its first three letters.
const star = (x, y, r, col) => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      q = i % 2 ? r * 0.38 : r;
    d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2);
  }
  return `<path d="${d}z" fill="${col}"/>`;
};
const band = (y, h, col) => `<rect y="${y}" width="18" height="${h}" fill="${col}"/>`;
/** @type {[RegExp, string][]} */
const FLAGS = [
  [
    /^(u\.?s\.?(a\.?)?|united states.*)$/i,
    band(0, 12, '#fff') +
      [0, 1, 2, 3, 4, 5, 6].map(i => band(+((i * 24) / 13).toFixed(2), 0.92, '#b22234')).join('') +
      '<rect width="8" height="6.46" fill="#3c3b6e"/>' +
      [0, 1, 2]
        .map(r =>
          [0, 1, 2, 3].map(c => `<circle cx="${1.3 + c * 1.8}" cy="${1.4 + r * 1.8}" r=".42" fill="#fff"/>`).join('')
        )
        .join(''),
  ],
  [
    /^(rok|south korea|republic of korea)$/i,
    band(0, 12, '#fff') +
      '<g transform="rotate(33 9 6)"><path d="M6.2 6a2.8 2.8 0 0 1 5.6 0z" fill="#cd2e3a"/><path d="M6.2 6a2.8 2.8 0 0 0 5.6 0z" fill="#0047a0"/><circle cx="7.6" cy="6" r="1.4" fill="#cd2e3a"/><circle cx="10.4" cy="6" r="1.4" fill="#0047a0"/></g><path d="M2.6 3.6l1.5-2M13.9 10.4l1.5-2M13.9 1.6l1.5 2M2.6 8.4l1.5 2" stroke="#111" stroke-width="1.5"/>',
  ],
  [/^japan$/i, band(0, 12, '#fff') + '<circle cx="9" cy="6" r="3.5" fill="#bc002d"/>'],
  [/^(cis|russia.*)$/i, band(0, 4, '#fff') + band(4, 4, '#0039a6') + band(8, 4, '#d52b1e')],
  [
    /^(prc|china)$/i,
    band(0, 12, '#de2910') +
      star(4, 4.2, 2.4, '#ffde00') +
      star(8, 1.7, 0.8, '#ffde00') +
      star(9.5, 3.3, 0.8, '#ffde00') +
      star(9.5, 5.4, 0.8, '#ffde00') +
      star(8, 7, 0.8, '#ffde00'),
  ],
  [
    /^(dprk|north korea)$/i,
    band(0, 12, '#024fa2') +
      band(2, 8, '#fff') +
      band(2.6, 6.8, '#ed1c27') +
      '<circle cx="6" cy="6" r="2.6" fill="#fff"/>' +
      star(6, 6, 2.4, '#ed1c27'),
  ],
  [
    /^nato$/i,
    band(0, 12, '#004990') +
      '<path d="M9 1.6l1 3.4 3.4 1-3.4 1-1 3.4-1-3.4-3.4-1 3.4-1z" fill="#fff"/><path d="M9 .8v1.4M9 9.8v1.4M3.2 6h1.6M13.2 6h1.6" stroke="#fff" stroke-width=".6"/>',
  ],
];
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
/** The flag of a side (html), from its name. @param {string} name */
export function flagSvg(name) {
  const n = String(name || '').trim(),
    f = FLAGS.find(x => x[0].test(n));
  return f
    ? `<svg class="flg" viewBox="0 0 18 12" role="img" aria-label="${esc(n)}">${f[1]}</svg>`
    : `<i class="flg flt" aria-label="${esc(n)}">${esc(n.slice(0, 3).toUpperCase())}</i>`;
}
