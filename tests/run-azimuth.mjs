import { azPlan, dubins, azRadius } from '../app/js/core/azimuth.js';
let ok = 0,
  bad = 0;
const t = (n, c) => {
  if (c) ok++;
  else {
    bad++;
    console.log('FAIL', n);
  }
};
const R = azRadius(450);
t('radius 0.5-3 nm', R > 3000 && R < 18000);
const rel = { x: 0, y: 0 },
  tgt = { x: 0, y: 60000 };
// no azimuth: direct line
let p = azPlan(rel, tgt, 0, 450);
t('none', p.mode == 'none' && Math.abs(p.length - 60000) < 1);
// azimuth equal to the bearing: path is the straight line
p = azPlan(rel, tgt, 360 - 1e-9 > 0 ? 0.0001 : 0, 450);
t('same heading ~ straight', p.mode == 'az' && Math.abs(p.length - 60000) < 5);
// 45 deg offset: longer than direct, shorter than 1.2x, ends on the target with the heading
p = azPlan(rel, tgt, 45, 450);
t('45 deg az', p.mode == 'az' && p.length > 60000 && p.length < 72000 && !p.over);
const e = p.pts[p.pts.length - 1];
t('ends at target', Math.hypot(e.x - tgt.x, e.y - tgt.y) < 3);
const e2 = p.pts[p.pts.length - 2];
t('final heading 45', Math.abs((((Math.atan2(e.x - e2.x, e.y - e2.y) * 180) / Math.PI + 360) % 360) - 45) < 6);
// both sides are mirror images
const q = azPlan(rel, tgt, 315, 450);
t('mirror', Math.abs(q.length - p.length) < 2 && q.offset < 0 && p.offset > 0);
// offset over 60 deg is flagged
t('over 60', azPlan(rel, tgt, 90, 450).over && !azPlan(rel, tgt, 60, 450).over);
// a reach shorter than the path: direct
p = azPlan(rel, tgt, 45, 450, 60400);
t('reach: direct', p.mode == 'direct' && p.pts.length == 2 && /longer/.test(p.why));
// target too close for 180 deg: direct (the turn does not fit or is too long)
p = azPlan(rel, { x: 0, y: 3000 }, 180, 450, 40000);
t('close 180: direct', p.mode == 'direct');
// a longer offset costs more path
t('monotone', azPlan(rel, tgt, 30, 450).length < azPlan(rel, tgt, 60, 450).length);
// dubins sanity: the length is at least the straight line
const d = dubins(rel, 0, { x: 20000, y: 30000 }, 120, R);
t('dubins >= line', d && d.length >= Math.hypot(20000, 30000));
console.log(ok + ' ok, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
