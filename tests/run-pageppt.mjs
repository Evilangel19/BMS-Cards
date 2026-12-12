// The PPT a page writes (1.4.0-beta.68: A-G Boresight, AAR RVP on the ARIP and TNK on the anchor): Write, Move or Remove by the slot the page kept
import { pptAct, PPT_AT_KM } from '../app/js/core/pageppt.js';

let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.error('FAIL', m);
  }
};
const P = [
  { slot: 3, stpt: 59, name: 'BST', x: 100, y: 200 },
  { slot: 5, stpt: 61, name: 'SA-2', x: 100, y: 200 },
];
ok(pptAct(P, null, 'BST', { x: 100, y: 200 }).act == 'write', 'no slot kept: Write');
ok(pptAct(P, 3, 'BST', { x: 100, y: 200 }).act == 'remove', 'the PPT is at the point: Remove');
ok(
  pptAct(P, 3, 'bst', { x: 100 + PPT_AT_KM / 2, y: 200 }).act == 'remove',
  'the name in any case, within 50 m: Remove'
);
const m = pptAct(P, 3, 'BST', { x: 101, y: 200 });
ok(m.act == 'move' && m.p.stpt == 59, 'the point moved 1 km: Move PPT 59');
ok(
  pptAct(P, 5, 'BST', { x: 100, y: 200 }).act == 'write',
  'the slot holds another type (placed by hand): Write, not touched'
);
ok(pptAct(P, 7, 'BST', { x: 100, y: 200 }).act == 'write', 'the slot is empty now (cleared on the Map): Write');
ok(pptAct(P, 3, 'BST', null).act == 'remove', 'no point (Point Off): Remove');

console.log(bad ? `run-pageppt.mjs: ${bad} of ${n} FAILED` : `run-pageppt.mjs: OK - ${n} checks`);
if (bad) process.exit(1);
