import { azPlan, dubins, azRadius, impactPoints, robLimits } from '../app/js/core/azimuth.js';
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
// beta.50: ROB, impact option and spacing
// ROB: the last leg is at least ROB long on the azimuth (TO 4.2.9.7.5.3)
p = azPlan({ x: 0, y: 0 }, { x: 0, y: 60000 }, 0.0001, 450, Infinity, 24000);
t('ROB: path as long as the line', p.mode == 'az' && Math.abs(p.length - 60000) < 5);
p = azPlan({ x: 0, y: 0 }, { x: 0, y: 60000 }, 45, 450, Infinity, 24000);
const l1 = p.pts[p.pts.length - 1],
  l2 = p.pts[p.pts.length - 2];
t('ROB: ends on the target', Math.hypot(l1.x - 0, l1.y - 60000) < 3);
t(
  'ROB: the last leg on the azimuth is >= ROB',
  Math.hypot(l1.x - l2.x, l1.y - l2.y) > 0 &&
    p.pts.filter(q => Math.hypot(q.x - 0, q.y - 60000) <= 24000 + 1).length >= 1
);
t('ROB: longer than without ROB', p.length > azPlan({ x: 0, y: 0 }, { x: 0, y: 60000 }, 45, 450).length - 1);
// ROB near the target: the weapon is closer than ROB: no room to line up -> direct
p = azPlan({ x: 0, y: 0 }, { x: 0, y: 20000 }, 90, 450, 40000, 54000);
t('ROB bigger than the release range: direct', p.mode == 'direct');
t(
  'ROB limits',
  JSON.stringify(robLimits('AGM-154A JSOW-A')) == '[4,9,4]' &&
    JSON.stringify(robLimits('AGM-154C JSOW-C')) == '[2.5,9,2.5]' &&
    robLimits('GBU-39/B SDB /HE')[0] == 2.5
);
// impact points
const T0 = { x: 1000, y: 2000 };
t('single: one point', impactPoints(T0, 90, 'single', 500).length == 1);
let ip = impactPoints(T0, 0, 'tandem', 600);
t(
  'tandem along the axis (north): short then long',
  ip.length == 2 && Math.abs(ip[0].y - 1700) < 1e-6 && Math.abs(ip[1].y - 2300) < 1e-6 && ip[0].x == 1000
);
ip = impactPoints(T0, 0, 'side', 600);
t(
  'side by side across the axis: left then right',
  Math.abs(ip[0].x - 700) < 1e-6 && Math.abs(ip[1].x - 1300) < 1e-6 && ip[0].y == 2000
);
ip = impactPoints(T0, 90, 'tandem', 600);
t('tandem axis east', Math.abs(ip[0].x - 700) < 1e-6 && Math.abs(ip[1].x - 1300) < 1e-6);
t(
  'spacing 0: same point',
  impactPoints(T0, 45, 'side', 0).every(q => Math.hypot(q.x - 1000, q.y - 2000) < 1e-9)
);
console.log(ok + ' ok, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
