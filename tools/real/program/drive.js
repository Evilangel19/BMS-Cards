/* global __app */
// Drives the real program from inside (program/run.sh adds it to the page): opens a flight, moves the sliders of the Pop-up page, makes the cards, and writes the
// exchanges with the Rust side and the times.
const T = window.__TAURI__,
  OUT = '@OUT@',
  R = { ua: navigator.userAgent, log: [] };
const zz = ms => new Promise(r => setTimeout(r, ms)),
  put = () => T.fs.writeTextFile(OUT, JSON.stringify(R, null, 1));
let n = 0,
  last = 0;
const cnt =
  f =>
  async (...a) => {
    n++;
    try {
      return await f(...a);
    } finally {
      last = performance.now();
    }
  };
window.__rr = f => cnt(f)(); // a reading of the height map in one exchange (run.sh puts the call in platform/desktop.js)
// the file plugin: each open, seek, read and close is an exchange with the Rust side
try {
  const fs = T.fs,
    open = fs.open.bind(fs);
  Object.defineProperty(fs, 'open', {
    value: async (...a) => {
      const h = await cnt(open)(...a);
      return {
        seek: cnt(h.seek.bind(h)),
        read: cnt(h.read.bind(h)),
        close: cnt(h.close.bind(h)),
        stat: h.stat && h.stat.bind(h),
      };
    },
  });
} catch (e) {
  R.wrap = String(e);
}
const rest = async t0 => {
  let q = performance.now();
  for (;;) {
    await zz(50);
    const now = performance.now();
    if (last > q) q = last;
    if (now - q > 700) return Math.round(q - t0);
  }
};
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const slide = async (f, a, b, k) => {
  const c0 = n,
    t0 = performance.now(),
    S = [];
  for (let i = 0; i <= k; i++) {
    const e = document.querySelector('#wp input[data-sl=' + f + ']'),
      t = performance.now();
    e.value = a + ((b - a) * i) / k;
    e.dispatchEvent(new Event('input', { bubbles: true }));
    await frame();
    S.push(performance.now() - t);
  }
  const end = performance.now() - t0,
    ms = await rest(t0);
  S.sort((x, y) => x - y);
  return {
    slider: f,
    steps: k + 1,
    slide_ms: Math.round(end),
    step_med: +S[S.length >> 1].toFixed(1),
    step_max: +S[S.length - 1].toFixed(1),
    after_ms: Math.max(0, ms - Math.round(end)),
    exchanges: n - c0,
  };
};
const go = async () => {
  try {
    for (let i = 0; i < 120 && !(window.__app && __app.ST && __app.ST.CFG); i++) await zz(500);
    const m = await import('./app/gamedata.js');
    for (let i = 0; i < 120 && !(m.GAMEDATA.info && m.GAMEDATA.info.aircraft); i++) await zz(500);
    R.start = Math.round(performance.now());
    R.camps = [...document.querySelectorAll('#csel option')].map(o => o.value).slice(0, 12);
    await put();
    const s = document.querySelector('#csel');
    s.value = 'KoreaU2.cam';
    s.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 80 && !(__app.ST.C && __app.CL.length && __app.ST.CAMSEL == 'KoreaU2.cam'); i++) await zz(500);
    await zz(4000);
    const i = __app.CL.findIndex(x => x.label.startsWith('Cowboy 6 ·'));
    R.flight = i >= 0 ? __app.CL[i].label : __app.CL.length + ' flights';
    const g = document.querySelector('#fsel');
    g.value = i;
    g.dispatchEvent(new Event('change', { bubbles: true }));
    await zz(3000);
    let c0 = n,
      t0 = performance.now();
    document.querySelector('[data-t=wp]').click();
    R.open = [await rest(t0), n - c0];
    await zz(3000);
    await put();
    c0 = n;
    t0 = performance.now();
    document.querySelector('#wp [data-mode=popup]').click();
    R.popup = [await rest(t0), n - c0];
    await put();
    const hi = +document.querySelector('#wp input[data-sl=heading]').value;
    R.heading = hi;
    for (const [f, a, b] of [
      ['ingressAltitude', 500, 1500],
      ['heading', 0, 60],
      ['releaseAltitude', 2000, 4000],
    ]) {
      R.log.push(await slide(f, a, b, 30));
      await put();
      await zz(500);
    }
    // the warning after the slider rests: Ingress alt. from 3 500 ft (clear) down to 500 ft, on a heading not seen before
    const red = () => !!document.querySelector('#wp .slr.bad input[data-sl=ingressAltitude]'),
      setv = (f, v) => {
        const e = document.querySelector('#wp input[data-sl=' + f + ']');
        e.value = v;
        e.dispatchEvent(new Event('input', { bubbles: true }));
      };
    R.red = [];
    for (const dh of [0, 4, 8, -4, -8]) {
      setv('releaseAltitude', 2000);
      setv('heading', (hi + dh + 360) % 360);
      setv('ingressAltitude', 3500);
      await zz(9000);
      const was = red();
      for (let i = 0; i < 20; i++) {
        setv('ingressAltitude', 3500 - 150 * (i + 1));
        await frame();
      }
      t0 = performance.now();
      let ok = -1;
      while (performance.now() - t0 < 12000) {
        if (red()) {
          ok = Math.round(performance.now() - t0);
          break;
        }
        await zz(10);
      }
      R.red.push([dh, was, ok]);
      await put();
    }
    t0 = performance.now();
    c0 = n;
    const L = await __app.wpPage.allCards();
    R.cards = [L.length, Math.round(performance.now() - t0), n - c0];
    t0 = performance.now();
    c0 = n;
    await __app.wpPage.allCards();
    R.again = [Math.round(performance.now() - t0), n - c0];
    R.checks = [...document.querySelectorAll('#wpr .wbad')].map(e => e.textContent).slice(0, 4);
    R.done = 1;
  } catch (e) {
    R.err = String((e && e.stack) || e);
  }
  await put();
};
setTimeout(go, 1500);
