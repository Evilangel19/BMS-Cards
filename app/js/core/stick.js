// The middle column of an A-G page (the map) stays in view while the page scrolls: .wpc.wstick of style-01.css (user; Attack pages 1.4.0-beta.78, SEAD
// 1.5.0-beta.116, the others 1.5.0-beta.117). Lower than the window: it stops at the top. Taller: it scrolls until its bottom shows, then stops there.
// One column (narrow window): the CSS makes it static.
const COLS = new Set();
let RO = null;
const place = c => {
  const h = c.offsetHeight,
    room = window.innerHeight - 16;
  if (h) c.style.top = (h > room ? Math.round(room - h + 8) : 8) + 'px';
};
/** to call after the page is built; a column that changes its height, or the window, sets it again */
export function stickCols(root) {
  if (!RO && window.ResizeObserver) {
    RO = new ResizeObserver(L => L.forEach(e => place(e.target)));
    window.addEventListener('resize', () => COLS.forEach(place));
  }
  COLS.forEach(c => {
    if (c.isConnected) return;
    COLS.delete(c);
    if (RO) RO.unobserve(c);
  });
  root.querySelectorAll('.wpc.wstick').forEach(c => {
    place(c);
    if (COLS.has(c)) return;
    COLS.add(c);
    if (RO) RO.observe(c);
  });
}
