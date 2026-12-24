import { mergeConfig } from '../config/config.js';
import { CAM } from '../core/cam-core.js';
import { initWidgets } from '../core/widgets.js';
import {
  fileExists,
  writeBytes,
  makeDir,
  appDir,
  removeFile,
  removeDir,
  readRange,
  join as joinPath,
} from '../platform/desktop.js';
import { ST } from './state.js';
import { atoHints, scrollKeep } from './ato.js';
import { wxPage } from './campaign.js';
import { view } from './dtcfile.js';
import { mapV, pfPage, sqPage } from './pages.js';
import { draw } from './cardview.js';
import { dcPage, kbRender } from './kneeboard.js';

export const $ = id => document.getElementById(id);
import { saveConfig, saveFailed } from '../platform/desktop.js';
// the program keeps the last DTC and campaign (for the "load the last ones at start" option); written to the settings only when it changes
export function rememberLast(k, v) {
  try {
    const u = (ST.CFG.ui = ST.CFG.ui || {});
    if (!v || u[k] === v) return;
    u[k] = v;
    saveConfig(ST.CFG).catch(e => saveFailed('config.json', e));
  } catch (e) {
    /* none */
  }
}
// Windows asks for reduced motion (its animations turned off)
export const osNoMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
// the animations (and the dragging of the Kneeboard cards): the switch of Settings > General; Windows without animations turns them off unless the pilot
// said yes at start (ui.osMotion 'on'; 'off' = said no)
export const animOn = () =>
  (!ST.CFG.ui || ST.CFG.ui.animations !== false) && (!osNoMotion() || (ST.CFG.ui && ST.CFG.ui.osMotion === 'on'));
export const applyAnim = () => document.documentElement.classList.toggle('noanim', !animOn());
// Expand / collapse: grow (shrink) and fade the given elements. 150 ms (the rows of the ATO). opt.tall (beta.64): the time grows with the height,
// 150 ms + 0.4 ms a pixel up to 300 ms, with a softer curve (the SOP sections: 150-400 px). The heights are read first, all together, then
// the animations start: one layout of the page, not one an element
const animTime = (h, tall) => (tall ? Math.min(300, Math.round(150 + 0.4 * h)) : 150);
const SOFT = 'cubic-bezier(0.25, 0.8, 0.25, 1)';
export function expand(els, opt = {}) {
  if (!animOn()) return;
  const LW = els[0] && els[0].closest && els[0].closest('#atolist');
  if (LW) {
    LW.style.minHeight = LW.offsetHeight + 'px';
    setTimeout(() => {
      LW.style.minHeight = '';
    }, 200);
  }
  const L = [...els].slice(0, 80),
    H = L.map(e => e.offsetHeight);
  L.forEach((e, i) => {
    const h = H[i];
    e.style.overflow = 'hidden';
    const a = e.animate(
      [
        {
          opacity: 0,
          maxHeight: '0px',
          paddingTop: '0px',
          paddingBottom: '0px',
          marginTop: '0px',
          marginBottom: '0px',
        },
        { opacity: 1, maxHeight: h + 'px' },
      ],
      { duration: animTime(h, opt.tall), easing: opt.tall ? SOFT : 'ease-out' }
    );
    a.onfinish = a.oncancel = () => {
      e.style.overflow = '';
    };
  });
}
export let ddOpen, ddJustClosed;
// Collapse animation: shrink and fade the given elements, then run cb.
export function collapse(els, cb, opt = {}) {
  els = [...els];
  if (!animOn() || !els.length) {
    cb();
    return;
  }
  let n = els.length;
  // in the ATO list the height is held while the rows fold, so the view does not slide up; the position is put back after the list is drawn again
  const LW = els[0].closest && els[0].closest('#atolist'),
    keep = LW ? scrollKeep() : null;
  if (LW) LW.style.minHeight = LW.offsetHeight + 'px';
  const cb0 = cb;
  cb = () => {
    cb0();
    if (LW) {
      if (keep) keep();
      LW.style.minHeight = '';
    }
  };
  const H = els.map(e => e.offsetHeight),
    A = [];
  // each element stays rolled up until cb (fill forwards; beta.65): with times that change with the height, the shorter ones ended first and
  // showed open again until the last one ended and the page was drawn again (Fold all of the SOP). Their animations go away after cb
  const done = () => {
    cb();
    A.forEach(a => {
      a.onfinish = a.oncancel = null;
      a.cancel();
    });
  };
  els.forEach((e, i) => {
    const h = H[i];
    e.style.overflow = 'hidden';
    const a = e.animate(
      [
        { opacity: 1, maxHeight: h + 'px' },
        {
          opacity: 0,
          maxHeight: '0px',
          paddingTop: '0px',
          paddingBottom: '0px',
          marginTop: '0px',
          marginBottom: '0px',
        },
      ],
      { duration: animTime(h, opt.tall), easing: opt.tall ? SOFT : 'ease-in', fill: 'forwards' }
    );
    A.push(a);
    a.onfinish = a.oncancel = () => {
      if (--n == 0) done();
    };
  });
}
export const IO = { fileExists, writeBytes, makeDir, appDir, removeFile, removeDir, readRange }; // (replaceable by the tests)
export const enc8 = t => new TextEncoder().encode(t);
export const jclone = o => {
  try {
    return JSON.parse(JSON.stringify(o));
  } catch (e) {
    return null;
  }
};
// act = {label, fn}: a button in the message (Undo); ms = how long it stays
// act: a button of the toast {label, fn}; true: a warning (red)
export function appToast(m, act, ms = 5000) {
  const bad = act === true;
  if (bad) act = null;
  let t = document.getElementById('apptoast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'apptoast';
    t.style.cssText =
      'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:1000;background:#1a212bf8;border:1px solid #3ddc84;color:#e6edf3;border-radius:10px;padding:10px 20px;font-size:13px;box-shadow:0 10px 30px #000a;max-width:min(80%,640px);text-align:center;transition:opacity .25s';
    document.body.append(t);
  }
  t.textContent = m;
  t.style.borderColor = bad ? '#e5534b' : '#3ddc84';
  t.style.color = bad ? '#ffb4ae' : '#e6edf3';
  if (act) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toastact';
    b.textContent = act.label;
    b.style.cssText =
      'margin-left:14px;background:none;border:0;color:#5aa9ff;font-weight:700;cursor:pointer;font-size:13px;padding:0';
    b.onclick = () => {
      t.style.display = 'none';
      act.fn();
    };
    t.append(b);
  }
  t.style.opacity = '1';
  t.style.display = '';
  clearTimeout(t._t);
  t._t = setTimeout(() => {
    t.style.opacity = '0';
    t._t = setTimeout(() => {
      t.style.display = 'none';
    }, 300);
  }, ms);
}
export const esc = t =>
  String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const jp = (d, ...p) =>
  p
    .flatMap(x => (Array.isArray(x) ? x : String(x).split(/[\\/]+/)))
    .filter(Boolean)
    .reduce(joinPath, d);

// run 1: statements that run when the program starts (in the order of the original file)
export async function init1() {
  ST.CFG = mergeConfig(undefined).config;
  window.CAM = CAM;
  ({ ddOpen, justClosed: ddJustClosed } = initWidgets(animOn));
  document.querySelectorAll('.tab').forEach(
    b =>
      (b.onclick = () => {
        document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x == b));
        // the page shown until now gives the map back (its view kept) while it is still shown, and before another page takes the map
        if (b.dataset.t != 'sq' && sqPage) sqPage.leave();
        if (b.dataset.t != 'pf' && pfPage) pfPage.leave();
        if (b.dataset.t != 'ms' && ST.bvrPage) ST.bvrPage.leave();
        if (b.dataset.t != 'wx' && typeof wxPage != 'undefined' && wxPage) wxPage.leave();
        if (b.dataset.t != 'wp' && ST.wpPage) ST.wpPage.leave();
        ['dtc', 'kb', 'kn', 'mp', 'wp', 'ms', 'pf', 'wx', 'sq', 'dc'].forEach(i =>
          $(i).classList.toggle('hide', i != b.dataset.t)
        );
        document.body.classList.toggle('onms', b.dataset.t == 'ms');
        if (b.dataset.t == 'ms') ST.bvrPage.render();
        if (b.dataset.t == 'dtc') view();
        if (b.dataset.t == 'sq') {
          sqPage.enter();
          sqPage.refresh();
        }
        document.body.classList.toggle('onwp', b.dataset.t == 'wp');
        if (b.dataset.t == 'wp') ST.wpPage.render();
        $('kbtop').style.display = b.dataset.t == 'kb' ? 'flex' : 'none';
        if (b.dataset.t == 'kb') draw();
        $('mainbar').style.display =
          b.dataset.t == 'kn' || b.dataset.t == 'mp' || b.dataset.t == 'sq' || b.dataset.t == 'dc' ? 'none' : '';
        document
          .querySelector('main')
          .classList.toggle(
            'wide',
            b.dataset.t == 'kn' ||
              b.dataset.t == 'mp' ||
              b.dataset.t == 'wp' ||
              b.dataset.t == 'ms' ||
              b.dataset.t == 'pf' ||
              b.dataset.t == 'wx' ||
              b.dataset.t == 'dc' ||
              (b.dataset.t == 'sq' && sqPage.wide())
          );
        if (b.dataset.t == 'pf') pfPage.render();
        if (b.dataset.t == 'dc') dcPage.render();
        if (b.dataset.t == 'wx') wxPage.render();
        if (b.dataset.t == 'kn') kbRender();
        if (b.dataset.t == 'mp') {
          let m = $('mpcam');
          if (!m) {
            m = document.createElement('div');
            m.id = 'mpcam';
            m.className = 'bar';
            $('mpside').prepend(m);
          }
          m.append($('csel'), $('tesel'), $('cam'));
          $('mpside').append($('ato'));
          atoHints();
          mapV.show();
          try {
            mapV.refreshDtc();
          } catch (e) {}
        } else {
          if ($('csel').parentElement.id == 'mpcam') {
            $('kbtop').prepend($('cam'));
            $('kbtop').prepend($('tesel'));
            $('kbtop').prepend($('csel'));
          }
          if ($('ato').parentElement.id == 'mpside') document.querySelector('#kb .k').prepend($('ato'));
          atoHints();
        }
      })
  );
}
