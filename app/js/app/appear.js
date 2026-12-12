// A short fade for everything that appears: menus, panels and pages that are shown again (style display, "hidden" attribute or the "hide" class change),
// and the pop-ups and overlays added straight to the page. Opacity only, so it never fights the position of the element. Off with the Animations setting.
import { animOn } from './base.js';

const SKIP =
  '.leaflet-container,.leaflet-pane,.leaflet-control,.leaflet-tooltip,.leaflet-popup,canvas,dialog,option,[data-noanim]';
const fade = el => {
  if (
    !animOn() ||
    !el.animate ||
    !el.isConnected ||
    el.matches(SKIP) ||
    el.closest('.leaflet-container') ||
    (el.querySelector && el.querySelector('.leaflet-container'))
  )
    return;
  if (el.getAnimations && el.getAnimations().length) return; // it brings its own animation
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
};

export function initAppear() {
  // page tabs (.wtabs): the pages draw the chosen tab from scratch, so what stands under the bar fades in (the bar stays). The click is seen before the page reacts
  // (capture), the bar is found again after it, even when the page drew it anew. Content that brings its own animation, or holds a map, is left alone by fade().
  // 1.4.0-beta.93: the fade starts as soon as the handlers of the click have drawn the page (the click bubbles up to the document), before the page is
  // painted. Before, it waited for a timer: a page that takes long to draw (A-G > Target) was painted whole, then faded in from nothing (a flicker).
  // The timer stays for a click whose bubbling was stopped.
  let pend = null;
  const run = () => {
    if (!pend) return;
    const { id, k } = pend;
    pend = null;
    const now = (id && document.getElementById(id)) || document.querySelectorAll('.wtabs')[k];
    for (let x = now && now.nextElementSibling; x; x = x.nextElementSibling) fade(x);
  };
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest && e.target.closest('.wtabs button:not(.btn)');
      if (!b || b.disabled || b.classList.contains('on')) return;
      const bar = b.closest('.wtabs');
      pend = { id: bar.id, k: [...document.querySelectorAll('.wtabs')].indexOf(bar) };
      setTimeout(run, 0);
    },
    true
  );
  document.addEventListener('click', run);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type == 'childList') {
        if (m.target === document.body)
          m.addedNodes.forEach(n => {
            if (n.nodeType == 1 && n.id != 'apptoast') fade(n);
          });
        continue;
      }
      const el = m.target,
        old = m.oldValue || '';
      if (m.attributeName == 'style') {
        if (/display:\s*none/.test(old) && el.style.display != 'none') fade(el);
      } else if (m.attributeName == 'hidden') {
        if (m.oldValue !== null && !el.hidden) fade(el);
      } else if (m.attributeName == 'class') {
        if (/(^|\s)hide(\s|$)/.test(old) && !el.classList.contains('hide')) fade(el);
      }
    }
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ['style', 'hidden', 'class'],
  });
}
