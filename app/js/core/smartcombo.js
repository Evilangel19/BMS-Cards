// @ts-check
// The combined Smart card (core/smartcard.js look): one page for the mission of the flight. A fixed base (the target, the weather over it, the ROE / SOP)
// under a module that changes with the task: the attack (Pop-up, HADB, TOSS: its key numbers and its side profile), the SEAD (the timeline of the SAMs),
// the DEAD (the plan around the SAM and the events). The weather is checked against the module: the highest point of the attack, or the cruise level,
// against the clouds over the target.
// C: {title, right, key, mod: {kind: 'attack', side, line, plan (A-G > Strike: the plan in place of the side)} | {kind: 'sead', sead} | {kind: 'dead', dead} | {kind: 'aa', plan, lines}, tgt (the data of the Smart Target card) | null,
//     sam {name, text} (SEAD / DEAD: the SAM in place of the target), wx (wxAtTarget) | null, windAlt, check {alt, label}, roe (the data of the Smart ROE /
//     SOP card) | null, last [line, red line]}
import {
  aboveTgt,
  scFrame,
  scKey,
  scSec,
  scEnd,
  scText,
  scLine,
  scSide,
  scPlan,
  scTri,
  scArrow,
  scRing,
  scWidth,
  wrap,
} from './smartcard.js';
import { fitSize } from './cardink.js';
import { seadTimeline, deadPlanView, scHhmm } from './smartsead.js';
import { KSIZE } from './tgtdraw.js';
import { aaPlanView } from './smartaa.js';

const RED = '#cc0000';
/** the plan of the attack module (A-G > Strike) */
export const SC_COMBO_PLAN = [12, 166, 436, 132];

/** @param {CanvasRenderingContext2D} x */
export function drawSmartCombined(x, C) {
  scFrame(x, C.title, C.right);
  scKey(x, C.key);
  // ---- the module
  const M = C.mod;
  if (M.kind == 'attack') {
    // A-G > Strike (1.5.0-beta.70, user): a level attack, the plan in place of the side view
    if (M.plan) {
      scSec(x, 146, M.label || 'ATTACK');
      scPlan(x, M.plan, SC_COMBO_PLAN);
    } else {
      scSec(x, 146, (M.label || 'ATTACK') + aboveTgt(M.side.elev));
      scSide(x, M.side, [24, 166, 416, 128]);
    }
    // the ingress and the roll-in, under them the weapon (one row cut the end: the time of fall, the fuze and the stick)
    const R = (M.rows || [M.line]).filter(Boolean);
    R.forEach((t, i) => put(x, 12, R.length > 1 ? 313 + i * 14 : 324, 12, t, 440));
  } else if (M.kind == 'sead') {
    seadTimeline(x, M.sead, 146, 'HARM TIMELINE', 4, 100);
    if (M.line) put(x, 12, 326, 11, M.line, 440);
  } else if (M.kind == 'aa') {
    scSec(x, 146, M.label || 'A-A');
    aaPlanView(x, M.plan, [12, 160, 250, 160]);
    (M.lines || []).slice(0, 10).forEach((t, i) => {
      const [s, red] = Array.isArray(t) ? t : [t, false];
      // kept in the column (a long keypad line, beta.94)
      put(x, 272, 176 + i * 15, 11, String(s), 180, { c: red ? RED : undefined, w: i ? 400 : 700 });
    });
    if (M.line) put(x, 12, 328, 11, M.line, 440);
  } else {
    scSec(x, 146, 'TACTIC');
    deadPlanView(x, M.dead, [12, 166, 250, 150]);
    M.dead.events.slice(0, 5).forEach(([t, s], i) => {
      // the time, then the text beside it and on one more line
      scText(x, 272, 178 + i * 29, 12, scHhmm(t), { w: 700 });
      const l = wrap(x, s, 9.5, 132),
        rest = l
          .slice(1)
          .map(q => q.trim())
          .join(' ');
      scText(x, 316, 178 + i * 29, 9.5, l[0], { c: '#444444' });
      if (rest) put(x, 272, 190 + i * 29, 9.5, rest, 178, { c: '#444444' });
    });
    if (M.line) put(x, 12, 328, 11, M.line, 440);
  }
  // ---- the target (or the SAM), then the weather over it at its right; without a target (the Target page not opened yet) the weather takes the width
  scSec(x, 334);
  const T = C.tgt,
    wide = !C.sam && !T,
    WX = wide ? 12 : 242;
  if (!wide) {
    scLine(
      x,
      [
        [230, 334],
        [230, 500],
      ],
      { w: 1 }
    );
    scText(x, 12, 350, 12, C.sam ? C.sam.label || 'TARGET SAM' : 'TARGET', { w: 700 });
  }
  if (C.sam) {
    scText(x, 12, 368, 12, C.sam.name);
    // sam.lines: more lines of text in place of the sketch (the ship of TASMO, the datum of Interdiction, beta.94)
    const n = C.sam.sketch === false ? 6 : 2;
    (C.sam.text || []).slice(0, n).forEach((t, i) => put(x, 12, 384 + i * 16, 11, String(t), 212, { c: '#444444' }));
    if (C.sam.sketch !== false) {
      scRing(x, 120, 452, 38, { c: RED, w: 1, dash: [5, 3] });
      scTri(x, 120, 452, 7);
    }
  } else if (T) {
    const k = v => (T.key.find(z => z[0] == v) || [])[1] || '--';
    scText(x, 12, 368, 12, String(k('TARGET')) + ' · ELEV ' + k('ELEV'));
    scText(x, 12, 384, 12, String(k('LAT')) + ' ' + k('LONG'));
    scText(
      x,
      12,
      400,
      11,
      'DMPI ' + k('DMPI') + ' · ATK ' + k('ATK HDG') + (k('STATUS') != '--' ? ' · ' + k('STATUS') : ''),
      { c: '#444444' }
    );
    sketch(x, T, [12, 406, 212, 90]);
  }
  const W = C.wx;
  scText(x, WX, 350, 12, C.wxLabel || 'WEATHER AT TGT', { w: 700 });
  if (W) {
    const cells = [
      ['CLOUD MSL', W.cloud], // the forecast and the check under it count from the ground of the target
      [C.windLabel || 'WIND', W.wind],
      ['0 °C', W.z0],
      ['QNH', W.qnh],
    ];
    cells.forEach(([l, v], i) => {
      const a = wide ? 12 + i * 111 : 242 + (i % 2) * 100,
        b = wide ? 370 : 370 + Math.floor(i / 2) * 40;
      scText(x, a, b, 10, String(l), { c: '#666666', w: 700 });
      scText(x, a, b + 18, 15, String(v), { w: 700 });
    });
    const F = tafLines(x, W.taf || '', wide),
      K = C.check ? checkLines(x, C.check.label, wide ? 432 : 210) : null,
      up = K && K.lines.length > 1 && F.lines.length > 2 && !wide ? 4 : 0; // three lines over two: a little higher
    F.lines.forEach((l, i) => scText(x, WX, F.y - up + i * F.dy, F.s, l));
    if (K)
      K.lines.forEach((l, i) => scText(x, WX, K.y + i * K.dy, K.s, l, { c: C.check.bad ? RED : undefined, w: 700 }));
  } else scText(x, WX, 370, 12, 'no weather data', { c: '#888888' });
  // ---- the ROE / SOP
  scSec(x, 500, 'ROE / SOP');
  const R = C.roe;
  if (R) {
    const want = ['JOKER', 'BINGO', 'LASER', 'M3', 'PRESET'];
    want.forEach((l, i) => {
      const it = [...R.key, ...(R.more || [])].find(z => z[0] == l) || [l, '--'];
      scText(x, 12 + i * 89, 536, 10, l, { c: it[2] ? RED : '#666666', w: 700 });
      scText(
        x,
        12 + i * 89,
        554,
        14,
        l == 'PRESET' && /^flight /i.test(String(it[1])) ? 'FLIGHT' : String(it[1]).slice(0, 10),
        { c: it[2] ? RED : undefined, w: 700 }
      );
    });
    const rules = R.blocks
      .flatMap(b => b[1].map(r => (Array.isArray(r) ? r[0] : r)))
      .map(t => String(t).replace(/^(\S+)\| /, '$1: ')) // the tag of the phase of an SOP topic
      .slice(0, 3);
    rules.forEach((t, i) => put(x, 12, 578 + i * 15, 12, '• ' + t));
  } else scText(x, 12, 540, 12, 'no ROE / SOP chosen', { c: '#888888' });
  // ---- the last lines
  scSec(x, 626);
  const L = C.last || [];
  if (Array.isArray(L[0]))
    L[0].forEach((l, i) => put(x, 12, 641 + i * 14, 12, l)); // the calls of the deadeye: two lines
  else if (L[0]) put(x, 12, 646, 12, L[0]);
  if (L[1]) put(x, 12, Array.isArray(L[0]) ? 669 : 664, 12, L[1], 436, { c: RED });
  scText(x, 12, 684, 10, C.foot || '', { c: '#888888' });
  scEnd(x);
}
// a text in its room: smaller, down to 80 %, then cut
const put = (x, a, b, px, t, w = 436, o = {}) => {
  const [k, v] = fitSize(t, w, px, px * 0.8, (z, q) => scWidth(x, z, q, o.w || 400));
  scText(x, a, b, k, v, o);
};
/** the line of the clouds in its room: one line; else two, the clouds under the figure of the attack. Never cut: its end says good or bad
 * @param {CanvasRenderingContext2D} x @param {string} label @param {number} w */
export function checkLines(x, label, w) {
  const fits = (s, L) => L.every(l => scWidth(x, s, l, 700) <= w),
    one = [12, 11.5, 11].find(s => fits(s, [label]));
  if (one) return { s: one, y: 492, dy: 0, lines: [label] };
  const at = label.search(/ (?:< BASE|IN CLOUD|\u00b7) /),
    lines = at > 0 ? [label.slice(0, at), label.slice(at).replace(/^ (?:\u00b7 )?/, '')] : [label];
  return { s: [11, 10.5, 10, 9.5].find(s => fits(s, lines)) || 9, y: 484.5, dy: 11.5, lines };
}
/** the forecast of the target in its room: two lines (four on a wide card), else three smaller ones; a FM group that does not fit whole is left out, with "…"
 * (its time alone does not say what changes) */
export function tafLines(x, taf, wide) {
  const T = wide
      ? [{ s: 13, w: 432, n: 4, y: 414, dy: 16 }]
      : [
          { s: 11, w: 204, n: 2, y: 452, dy: 14 },
          { s: 10, w: 206, n: 3, y: 450, dy: 12 },
        ],
    cut = (t, f) =>
      wrap(x, t, f.s, f.w)
        .map(l => l.trim())
        .filter(Boolean);
  for (const f of T) {
    const l = cut(taf, f);
    if (l.length <= f.n) return { ...f, lines: l };
  }
  const f = T[T.length - 1],
    G = String(taf).split(/ (?=FM\d|TEMPO |BECMG )/);
  while (G.length > 1 && cut(G.join(' ') + ' …', f).length > f.n) G.pop();
  return { ...f, lines: cut(G.join(' ') + ' …', f).slice(0, f.n) };
}
// a small sketch of the target: the buildings and the DMPIs, the attack arrow
function sketch(x, T, box) {
  const [bx, by, bw, bh] = box,
    pts = [...T.feats, ...T.dmpis, { x: T.cx, y: T.cy }];
  if (!pts.length) return;
  const xs = pts.map(p => p.x),
    ys = pts.map(p => p.y),
    span = Math.max(
      0.5,
      (Math.max(...xs) - Math.min(...xs)) * 1.3,
      ((Math.max(...ys) - Math.min(...ys)) * 1.3 * bw) / bh
    ),
    sc = bw / span,
    cx = (Math.max(...xs) + Math.min(...xs)) / 2,
    cy = (Math.max(...ys) + Math.min(...ys)) / 2,
    PX = g => bx + bw / 2 + (g - cx) * sc,
    PY = g => by + bh / 2 - (g - cy) * sc;
  x.save();
  x.beginPath();
  x.rect(bx, by, bw, bh);
  x.clip();
  T.feats.forEach(f => {
    const [w, h] = KSIZE[f.kind] || KSIZE.adm,
      a = PX(f.x),
      b = PY(f.y),
      pw = Math.max(3, (w / 1000) * sc),
      ph = Math.max(2, (h / 1000) * sc);
    scLine(
      x,
      [
        [a - pw / 2, b - ph / 2],
        [a + pw / 2, b - ph / 2],
        [a + pw / 2, b + ph / 2],
        [a - pw / 2, b + ph / 2],
      ],
      { close: true, fill: '#ffffff', w: 1 }
    );
  });
  T.dmpis.forEach(d => {
    scTri(x, PX(d.x), PY(d.y), 6);
    scText(x, PX(d.x) + 8, PY(d.y) + 5, 12, String(d.n), { c: RED, w: 700, halo: true });
  });
  if (T.hdgTrue != null && T.dmpis.length) {
    const d = T.dmpis[0],
      A = (T.hdgTrue * Math.PI) / 180,
      a = PX(d.x) - Math.sin(A) * 14,
      b = PY(d.y) + Math.cos(A) * 14,
      a0 = a - Math.sin(A) * 40,
      b0 = b + Math.cos(A) * 40;
    scLine(
      x,
      [
        [a0, b0],
        [a, b],
      ],
      { w: 2 }
    );
    scArrow(x, a, b, Math.atan2(b - b0, a - a0), 7);
  }
  x.restore();
}
