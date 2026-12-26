// Aircraft performance: the txtpb reader, the BMS tables of the built-in aircraft and the maths of airperf.js (sanity of the results, not a copy of the simulator).
import fs from 'fs';
import path from 'path';
import { parseTxtpb, parseAcPerf } from '../app/js/bmsdata/acperf.js';
import { AC_FALLBACK } from '../app/js/data/local/acfallback.js';
import * as P from '../app/js/core/airperf.js';
let n = 0,
  f = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    f++;
    console.log('FAIL', m);
  } else console.log('ok  ', m);
};

const o = parseTxtpb('a: 1\nb { c: "x" # note\n d: [1, 2.5, -3]\n e: FOO }\nr { v: 1 }\nr { v: 2 }\nflag: true');
ok(
  o.a === 1 &&
    o.b.c === 'x' &&
    o.b.d.join() == '1,2.5,-3' &&
    o.b.e === 'FOO' &&
    o.r.length === 2 &&
    o.r[1].v === 2 &&
    o.flag === true,
  'txtpb reader: values, lists, enums, repeated blocks'
);

const ac = AC_FALLBACK['F-16CM-50'];
ok(
  ac &&
    ac.af.area === 300 &&
    ac.af.emptyLb === 19900 &&
    ac.cl.z.length === ac.cl.x.length &&
    ac.thrust.ab.z[0].length === ac.thrust.ab.y.length,
  'F-16CM-50 tables are complete'
);

// the whole Acdata folder, when it is there (BMS_ACDATA or tests/fixtures/acdata)
const dir = process.env.BMS_ACDATA || path.join(process.env.BMS_DATA || '', 'Acdata');
if (dir && fs.existsSync(dir)) {
  const fl = fs.readdirSync(dir).filter(x => x.endsWith('.txtpb'));
  let bad = fl.filter(x => !parseAcPerf(fs.readFileSync(path.join(dir, x), 'utf8'), x));
  ok(
    fl.length > 100 && !bad.length,
    'every Acdata file is read (' + fl.length + ' files)' + (bad.length ? ' bad: ' + bad.join(', ') : '')
  );
} else console.log('note: no Acdata folder found, the full-folder check is skipped');

const W = 28000,
  base = { W, alt: 15000 };
// atmosphere
const a0 = P.atmos(0);
ok(Math.abs(a0.rho - 0.0023769) < 2e-5 && Math.abs(a0.a - 661.5) < 1, 'ISA sea level: density and speed of sound');
ok(Math.abs(P.cas(0.9, P.atmos(0)) - 0.9 * 661.5) < 12, 'CAS at sea level is about TAS');
// turn
const tc = P.turnCurve(ac, base);
ok(
  tc.corner && Math.abs(tc.corner.cas - ac.af.cornerKt) < 50,
  'corner speed (' + (tc.corner && tc.corner.cas.toFixed(0)) + ' KCAS) is near the BMS value ' + ac.af.cornerKt
);
const r8 = tc.rows.find(r => Math.abs(r.M - 0.8) < 0.011);
ok(
  r8.gI > r8.gA && r8.gA > r8.gM && r8.gM > 1,
  'instantaneous > sustained AB > sustained MIL at Mach .8 (' +
    [r8.gI, r8.gA, r8.gM].map(v => v.toFixed(1)).join(' / ') +
    ' g)'
);
ok(
  tc.rows.every(r => r.gI <= ac.af.maxG + 1e-6),
  'never more than the structural g'
);
const heavy = P.turnCurve(ac, { ...base, W: 36000, di: 80 }).rows.find(r => Math.abs(r.M - 0.8) < 0.011);
ok(heavy.gA < r8.gA && heavy.gM < r8.gM, 'more weight and drag, less sustained g');
// energy
const p1 = P.point(ac, { ...base, M: 0.9 });
ok(
  p1.psAb > p1.psMil && p1.psMil > 0,
  'Ps: afterburner > military > 0 at Mach .9, 15 000 ft (' + p1.psMil.toFixed(0) + ' / ' + p1.psAb.toFixed(0) + ' ft/s)'
);
const hi = P.point(ac, { W, alt: 55000, M: 1.2 });
ok(hi.stall || hi.psAb < p1.psAb, 'Ps falls with altitude');
// cruise
const cc = P.cruiseCurve(ac, { W: 25000, alt: 30000 });
ok(
  cc.range && cc.range.M > 0.6 && cc.range.M < 0.95 && cc.range.ff > 1500 && cc.range.ff < 4500,
  'best range at 30 000 ft: Mach ' + cc.range.M.toFixed(2) + ', ' + cc.range.ff.toFixed(0) + ' lb/h'
);
ok(cc.endur.ff < cc.range.ff && cc.endur.M < cc.range.M, 'best endurance is slower and burns less than best range');
const leg = P.cruiseLeg(ac, { W: 25000, alt: 30000, M: 0.8, fuel: 4000 });
ok(
  leg.nm > 450 && leg.nm < 900 && Math.abs(leg.fuel - 4000) < 5,
  'cruise leg with 4 000 lb: ' + leg.nm.toFixed(0) + ' nm'
);
const lo = P.cruiseCurve(ac, { W: 25000, alt: 5000 }).range,
  hi2 = P.cruiseCurve(ac, { W: 25000, alt: 35000 }).range;
ok(hi2.sr > lo.sr, 'range per pound is better at altitude');
// field
const t = P.takeoff(ac, { W, power: 'ab' });
ok(
  t.roll > 1000 && t.roll < 3500 && t.vlof > 140 && t.vlof < 200,
  'take-off, afterburner, 28 000 lb: ' + t.roll.toFixed(0) + ' ft, lift-off ' + t.vlof.toFixed(0) + ' kt'
);
{
  const t37 = P.takeoff(ac, { W: 37265, elev: 22, di: 129, power: 'ab' });
  ok(
    t37.vr > 155 && t37.vr < 168,
    'rotation at 37 265 lb is about 161 kt (WDP; seen in flight 160-170): ' + t37.vr.toFixed(0)
  );
  const t48 = P.takeoff(ac, { W: 48000, elev: 22, di: 129, power: 'ab' });
  ok(t48.vr > t37.vr + 12 && t48.vr < 195, 'heavier: faster rotation (' + t48.vr.toFixed(0) + ' kt at 48 000 lb)');
}
const th = P.takeoff(ac, { W: W + 4000, power: 'ab', elev: 5000, dIsa: 20 });
ok(th.roll > t.roll * 1.3, 'heavy, hot and high: a longer roll');
ok(P.takeoff(ac, { W, power: 'ab', hw: 20 }).roll < t.roll, 'headwind shortens the roll');
ok(P.takeoff(ac, { W, power: 'mil' }).roll > t.roll, 'military power: longer than afterburner');
const l = P.landing(ac, { W: 22000 });
ok(
  l.vapp > 125 && l.vapp < 175 && l.rollBrakes > 1500 && l.rollBrakes < 4000 && l.rollNoBrakes > l.rollBrakes,
  'landing: approach ' + l.vapp.toFixed(0) + ' kt, roll ' + l.rollBrakes.toFixed(0) + ' ft'
);

// engines: the tables are per engine, the thrust and the flow follow n_engines; the approach alpha follows the gear-down limit
{
  const e1 = P.engine(ac, 0, 0, 'mil'),
    twin = { ...ac, nEngines: (ac.nEngines || 1) * 2 },
    e2 = P.engine(twin, 0, 0, 'mil');
  ok(
    e1 && e2 && Math.abs(e2.T / e1.T - 2) < 1e-6 && Math.abs(e2.ff / e1.ff - 2) < 1e-6,
    'twice the engines: twice the thrust and fuel flow'
  );
  const la = P.landing({ ...ac, name: 'X', cat3Aoa: 16 }, { W: 22000 }),
    lb = P.landing({ ...ac, name: 'X', cat3Aoa: 0 }, { W: 22000 });
  ok(P.landing({ ...ac, name: 'F-16CM-50' }, { W: 22000 }).aApp === 13, 'the F-16 approaches at 13°');
  ok(
    la.aApp === 14.5 && lb.aApp === Math.round(ac.af.aoaMax * 0.5 * 2) / 2,
    'approach alpha: 90% of the gear-down limit, else half of the maximum'
  );
}

// ---- fuel along the flight plan, climb schedule, refusal speed
import { fuelPlan, climbAltitude } from '../app/js/core/fuelplan.js';
const H = 3600000,
  wp = (x, y, z, arr, dep, act) => ({ x, y, z, arr, dep: dep || arr, act }); // km, km, ft/10, ms
const plan = [
  wp(0, 0, 0, 0, 0, 1),
  wp(0, 80, 2200, 10 * 60000, 0, 0),
  wp(0, 160, 2200, 20 * 60000, 30 * 60000, 17),
  wp(0, 80, 2200, 40 * 60000, 0, 0),
  wp(0, 0, 0, 55 * 60000, 0, 7),
];
const fp = fuelPlan(ac, plan, { stores: 2500, di: 30, reserve: 1500, jokerMargin: 500 });
ok(
  fp.rows.length === 5 && fp.rows[4].min === 1500,
  'fuel plan: the landing steerpoint holds the reserve (' + fp.rows[4].min + ' lb)'
);
ok(
  fp.rows[0].min > fp.rows[1].min &&
    fp.rows[1].min > fp.rows[2].min &&
    fp.rows[2].min > fp.rows[3].min &&
    fp.rows[3].min > fp.rows[4].min,
  'Min.Fuel falls steerpoint after steerpoint: ' + fp.rows.map(r => r.min).join(' > ')
);
ok(
  fp.toFuel === fp.rows[0].min && fp.toFuel > 3000 && fp.toFuel < 12000,
  'TO Fuel is the first Min.Fuel (' + fp.toFuel + ' lb)'
);
{
  // Bingo (beta.54): from the steerpoint after the last activity, along the return route of the plan, at the best-range Mach of each leg (AFMAN 11-2F-16 V3 §3.33.2)
  const L = fp.bingoLegs;
  ok(
    fp.bingoIdx === 3 &&
      L.length === 1 &&
      L[0].i === 4 &&
      fp.bingo === Math.ceil((1500 + L[0].burn) / 100 - 1e-9) * 100 &&
      L[0].M >= 0.45 &&
      L[0].M < 0.95,
    'bingo: from the steerpoint after the last activity at best range (M' +
      (L[0] && L[0].M.toFixed(2)) +
      ', ' +
      fp.bingo +
      ' lb)'
  );
  // the same return flown fast in the plan (Mach .9+ from the times): the Min.Fuel grows, the Bingo does not
  const fast = plan.map((p, i) => (i === 4 ? { ...p, arr: 44 * 60000, dep: 44 * 60000 } : p)),
    ff = fuelPlan(ac, fast, { stores: 2500, di: 30, reserve: 1500, jokerMargin: 500 });
  ok(
    ff.rows[3].min > fp.rows[3].min + 300 && ff.bingo === fp.bingo,
    'bingo: a fast return in the plan does not raise it (Min.Fuel ' + ff.rows[3].min + ', bingo ' + ff.bingo + ')'
  );
  // a headwind on the way back raises it
  const hw = fuelPlan(ac, plan, {
    stores: 2500,
    di: 30,
    reserve: 1500,
    wind: (x, y, t, a) => ({ spd: 80, hdg: 180, alt: a }),
  });
  ok(hw.bingo > fp.bingo, 'bingo: an 80 kt headwind on the way back raises it (' + fp.bingo + ' -> ' + hw.bingo + ')');
}
ok(fp.joker === Math.ceil((fp.bingo + 500) / 100) * 100, 'joker = bingo + margin');
ok(
  fp.rows.every(r => r.min % 100 === 0),
  'values rounded up to 100 lb'
);
// the landing field in IMC: a holding (computed with the flight model) and a fixed amount for an alternate on top of the Bingo
const fpI = fuelPlan(ac, plan, {
  stores: 2500,
  di: 30,
  reserve: 1500,
  jokerMargin: 500,
  imc: { hold: 10, alt: 1000, code: 'GRN', field: 'RKJK' },
});
ok(fp.imc === null, 'VMC: no IMC fuel in the Bingo');
ok(
  fpI.imc &&
    fpI.imc.holdLb > 300 &&
    fpI.imc.holdLb < 2500 &&
    fpI.bingo % 100 === 0 &&
    fpI.bingo >= fp.bingo + 1000 + fpI.imc.holdLb - 100 &&
    fpI.bingo <= fp.bingo + 1000 + fpI.imc.holdLb + 100 &&
    fpI.joker === fpI.bingo + 500 &&
    fpI.toFuel === fp.toFuel,
  'IMC: Bingo + 10 min hold (' +
    (fpI.imc && fpI.imc.holdLb) +
    ' lb) + 1000 lb alternate: ' +
    fp.bingo +
    ' -> ' +
    fpI.bingo
);
const fp2 = fuelPlan(ac, plan, { stores: 2500, di: 30, reserve: 3000 });
ok(fp2.toFuel > fp.toFuel + 1200, 'a bigger reserve needs more fuel at take-off');
const fp3 = fuelPlan(ac, plan, { stores: 2500, di: 30, reserve: 1500, loaded: 5000 });
ok(fp3.short === Math.max(0, fp3.toFuel - 5000), 'short of fuel: the difference is reported');
const tk = plan.map(p => ({ ...p }));
tk[1] = { ...tk[1], act: 4 };
const fp4 = fuelPlan(ac, tk, { stores: 2500, di: 30, reserve: 1500 });
ok(
  fp4.rows[1].min === 1000 && fp4.toFuel < fp.toFuel,
  'tanker: 1000 lb on arrival, and the take-off fuel needed drops'
);
const two = [...plan, wp(0, 40, 1000, 70 * 60000, 0, 4), wp(0, 0, 0, 80 * 60000, 0, 7)];
const fp5 = fuelPlan(ac, two, { stores: 2500, di: 30, reserve: 1500 });
ok(fp5.rows[4].min === 1500 && fp5.rows[5].min === null, 'the plan ends at the first landing');
ok(
  climbAltitude(plan) === 22000 && climbAltitude([wp(0, 0, 0, 0, 0, 1), wp(0, 50, 50, 1e6, 0, 0)]) === 15000,
  'climb altitude: highest steerpoint before the activity, at least 15 000 ft'
);
const cs = P.climbSchedule(ac, { W: 33000, di: 20, to: 25000 });
ok(
  cs &&
    cs.cas >= 300 &&
    cs.cas <= 450 &&
    cs.mach >= 0.7 &&
    cs.mach <= 0.9 &&
    cs.minutes > 1 &&
    cs.minutes < 6 &&
    cs.fuel > 150 &&
    cs.fuel < 900,
  'climb schedule to 25 000 ft: ' +
    cs.cas +
    ' / .' +
    Math.round(cs.mach * 100) +
    ', ' +
    cs.minutes.toFixed(1) +
    ' min, ' +
    cs.fuel.toFixed(0) +
    ' lb'
);
ok(
  P.milRpm(AC_FALLBACK['F-16CM-52']) === 97 && P.milRpm(ac) === 108,
  'military power rpm from the engine charts (F100-229: 97 %, F110-129: 108 %)'
);
// 1.5.0-beta.38: the speeds of the take-off and of the landing as the HUD shows them (KCAS): the same weight leaves the ground at the same KCAS on
// every field, high or hot; the TAS grows
{
  const at = o => {
      const a = P.takeoff(ac, { W: 33000, power: 'ab', di: 20, ...o }),
        b = P.landing(ac, { W: 24000, di: 20, ...o });
      return { tas: a.vr, vr: P.hudKcas(a, a.vr), vtd: P.hudKcas(b, b.vtd) };
    },
    s = at({}),
    high = at({ elev: 5000 }),
    hot = at({ elev: 3000, dIsa: 20 });
  ok(Math.abs(s.vr - s.tas) < 0.2, 'sea level, standard day: KCAS = KTAS');
  ok(
    high.tas - s.tas > 10 && Math.abs(high.vr - s.vr) < 2 && Math.abs(hot.vr - s.vr) < 2,
    'the rotation in KCAS is the same on a high field: ' + [s, high, hot].map(z => z.vr.toFixed(1)).join(' ')
  );
  ok(Math.abs(high.vtd - s.vtd) < 2 && Math.abs(hot.vtd - s.vtd) < 2, 'the touchdown too');
}
// 1.5.0-beta.40: the refusal speed as the HUD shows it: the ground speed + the headwind, in KCAS
{
  const o = { W: 42000, rwy: 9000, di: 200, power: 'ab' },
    txt = z => P.refusalText(P.refusal(ac, { ...o, ...z }), { ...o, ...z }),
    gs = z => P.refusal(ac, { ...o, ...z });
  ok(
    gs({}) < 224 && +txt({}) == Math.round(gs({})),
    'refusal, sea level and no wind: KCAS = the ground speed (' + txt({}) + ')'
  );
  ok(
    Math.abs(+txt({ rwy: 7000, hw: 15 }) - gs({ rwy: 7000, hw: 15 }) - 15) < 1,
    '15 kt of headwind: the HUD shows 15 kt more'
  );
  ok(Math.abs(+txt({ hw: -10 }) - gs({ hw: -10 }) + 10) < 1, '10 kt of tailwind: 10 kt less');
  ok(
    +txt({ elev: 4000, rwy: 8000 }) < gs({ elev: 4000, rwy: 8000 }) - 5,
    'a high field: the KCAS is less than the ground speed'
  );
  ok(
    txt({ W: 28000, rwy: 14000 }) == '225+' && txt({ W: 28000, rwy: 14000, hw: 10 }) == '235+',
    'the limit of the tyres is a ground speed: 225+, 235+ with 10 kt'
  );
  ok(
    P.refusalText(0, { ...o, hw: 20 }) == '0' && P.refusalText(null, o) === null,
    'no abort possible: 0, also with wind; no runway length: nothing'
  );
}
const r9 = P.refusal(ac, { W: 33000, rwy: 9000, di: 20, power: 'ab' }),
  r5 = P.refusal(ac, { W: 33000, rwy: 5000, di: 20, power: 'ab' }),
  r1 = P.refusal(ac, { W: 33000, rwy: 2500, di: 20, power: 'ab' });
ok(
  r9 > r5 && r5 > r1 && r9 <= 225 && P.refusal(ac, { W: 33000, di: 20 }) === null,
  'refusal speed grows with the runway (' +
    [r1, r5, r9].map(v => v.toFixed(0)).join(' / ') +
    ' kt) and needs its length'
);
const slow = [
  wp(0, 0, 0, 0, 0, 1),
  wp(0, 28, 2100, 10 * 60000, 0, 0),
  wp(0, 56, 2100, 3.5 * H, 3.5 * H + 20 * 60000, 17),
  wp(0, 0, 0, 3.5 * H + 50 * 60000, 0, 7),
];
const fp6 = fuelPlan(ac, slow, { stores: 2500, di: 30, reserve: 1500 });
ok(
  fp6.toFuel < 14000 && fp6.rows[1].min <= fp6.toFuel,
  'a leg with hours of slack in the plan is not flown at 5 kt (to-fuel ' + fp6.toFuel + ' lb)'
);
// wind aloft: the headwind of each leg turns the planned ground speed into an airspeed
{
  let asked = [];
  const wnd = (x, y, t, a) => {
    asked.push(a);
    return { spd: 60, hdg: 0, alt: Math.round(a / 1000) * 1000 };
  }; // 60 kt from the north
  const fw = fuelPlan(ac, plan, { stores: 2500, di: 30, reserve: 1500, jokerMargin: 500, wind: wnd });
  ok(
    Math.abs(fw.rows[1].hw - 60) < 1e-6 && Math.abs(fw.rows[3].hw + 60) < 1e-6 && fw.rows[0].hw === 0,
    'wind: headwind going north (+60), tailwind coming back (-60), nothing on the first point'
  );
  ok(fw.rows[1].wind && fw.rows[1].wind.spd === 60, 'wind: the wind used by the leg is reported');
  ok(asked[0] === (0 + 22000) / 2, 'wind: the leg asks for the wind at its mean altitude (' + asked[0] + ' ft)');
  ok(
    fw.rows[1].mach > fp.rows[1].mach && fw.rows[3].mach < fp.rows[3].mach,
    'wind: the same ground speed is a higher Mach into the wind and a lower one with the tail wind'
  );
  const nw = fuelPlan(ac, plan, { stores: 2500, di: 30, reserve: 1500, jokerMargin: 500, wind: () => null });
  ok(nw.toFuel === fp.toFuel, 'wind: no wind data leaves the plan as it was');
}
// 1.5.0-beta.34: a slow leg of the plan with a strong tailwind (Cobra 7 of EvilIron: 284 kt over the ground, Mach .35 in the air) burns the fuel of the
// best endurance, never 0 (a stall) nor the full afterburner, and the two columns (Min.Fuel and On board) agree
{
  const tail = [
      wp(0, 0, 0, 0, 0, 1),
      wp(0, 60, 3000, 12 * 60000, 0, 0),
      wp(0, 60 + 62.7 * 1.852, 3000, 12 * 60000 + 796000, 0, 0),
      wp(0, 300, 3000, 40 * 60000, 0, 7),
    ],
    q = { stores: 6000, di: 90, reserve: 1500, loaded: 9500, wind: () => ({ spd: 120, hdg: 180, alt: 30000 }) },
    F = fuelPlan(ac, tail, q),
    r = F.rows[2],
    on = F.rows[1].boardExact - r.boardExact;
  ok(
    r.burn > 600 && r.burn < 1500,
    'slow leg with a tailwind: about 1 000 lb in Min.Fuel (' + Math.round(r.burn) + ')'
  );
  ok(Math.abs(on - r.burn) < 150, 'slow leg with a tailwind: the same burn on board (' + Math.round(on) + ')');
  ok(r.mach > 0.5 && r.mach < 0.9, 'slow leg: the Mach shown is the one of the burn (' + r.mach.toFixed(2) + ')');
  ok(!F.flags.includes(2), 'slow leg: no afterburner line');
}
// ---- 1.4.0-beta.83: long-range cruise, wind and temperature every 2 NM, take-off AB / MIL, fuel on board
{
  const c5 = P.cruiseCurve(ac, { W: 25000, alt: 5000 });
  ok(
    c5.range.sr >= 0.99 * c5.mrc.sr - 1e-9 && c5.range.M >= c5.mrc.M && c5.range.M >= 0.45,
    'best range is the long-range cruise: 99% of the maximum, the fastest such Mach (5 000 ft: Mach ' +
      c5.range.M.toFixed(2) +
      ', maximum at ' +
      c5.mrc.M.toFixed(2) +
      ')'
  );
  let asks = 0;
  const wx0 = () => (asks++, { spd: 0, hdg: 0, alt: 0, isa: 0 }),
    wxHot = () => ({ spd: 0, hdg: 0, alt: 0, isa: 25 }),
    wxN = () => ({ spd: 60, hdg: 0, alt: 0, isa: 0 }),
    base = { stores: 2500, di: 30, reserve: 1500, jokerMargin: 500 },
    p0 = fuelPlan(ac, plan, { ...base, wx: wx0 }),
    nmAll = p0.rows.reduce((s2, r) => s2 + r.nm, 0);
  ok(
    asks >= nmAll / 2 - 4 && asks <= nmAll / 2 + 8,
    'wx: one weather sample every 2 NM (' + asks + ' samples for ' + nmAll.toFixed(0) + ' NM)'
  );
  ok(
    Math.abs(p0.toFuel - fp.toFuel) <= 300,
    'wx: calm and standard temperature give about the plan without weather (' + p0.toFuel + ' / ' + fp.toFuel + ' lb)'
  );
  const pH = fuelPlan(ac, plan, { ...base, wx: wxHot }),
    pN = fuelPlan(ac, plan, { ...base, wx: wxN });
  ok(
    Math.abs(pH.rows[0].minExact - p0.rows[0].minExact) > 5,
    'wx: the temperature of the cells changes the burn (ISA +25: ' +
      pH.rows[0].minExact.toFixed(0) +
      ' / ' +
      p0.rows[0].minExact.toFixed(0) +
      ' lb)'
  );
  ok(
    Math.abs(pN.rows[1].hw - 60) < 1e-6 && Math.abs(pN.rows[3].hw + 60) < 1e-6,
    'wx: the headwind of the parts (+60 going north, -60 coming back)'
  );
  const tAB = fuelPlan(ac, plan, { ...base, to: { power: 'ab', cas: 350, mach: 0.85 } }),
    tMIL = fuelPlan(ac, plan, { ...base, to: { power: 'mil', cas: 350, mach: 0.85 } });
  ok(
    tAB.takeoff &&
      tMIL.takeoff &&
      tAB.takeoff.accel.fuel > tMIL.takeoff.accel.fuel &&
      tAB.takeoff.accel.sec < tMIL.takeoff.accel.sec &&
      tAB.takeoff.climb,
    'take-off: AB accelerates faster and burns more than MIL to 350 KCAS (AB ' +
      tAB.takeoff.accel.fuel.toFixed(0) +
      ' lb in ' +
      tAB.takeoff.accel.sec +
      ' s, MIL ' +
      tMIL.takeoff.accel.fuel.toFixed(0) +
      ' lb in ' +
      tMIL.takeoff.accel.sec +
      ' s; climb ' +
      tAB.takeoff.climb.fuel.toFixed(0) +
      ' lb)'
  );
  ok(
    tAB.toFuel > tMIL.toFuel && tAB.rows[1].min == tMIL.rows[1].min,
    'take-off: only the first leg changes (' + tAB.toFuel + ' / ' + tMIL.toFuel + ' lb)'
  );
  const b = fuelPlan(ac, plan, { ...base, loaded: 12000, taxi: 300 });
  ok(
    b.rows[0].board == 11700 &&
      b.rows.every((r, i) => i == 0 || r.board <= b.rows[i - 1].board) &&
      b.rows[4].board > 1500,
    'fuel on board: the take-off fuel (parking - taxi), going down at each steerpoint (' +
      b.rows.map(r => r.board).join(' ') +
      ')'
  );
  ok(
    b.rows.every(
      (r, i) => i == 0 || r.boardExact - r.minExact <= b.rows[i - 1].boardExact - b.rows[i - 1].minExact + 1
    ) && b.rows[4].boardExact - b.rows[4].minExact > 0.9 * (b.rows[0].boardExact - b.rows[0].minExact),
    'fuel on board - Min.Fuel: the extra fuel goes down a little (the heavier aircraft burns more): ' +
      b.rows.map(r => Math.round(r.boardExact - r.minExact)).join(' ')
  );
  const t2 = fuelPlan(ac, tk, { ...base, loaded: 9000, onload: 4000 });
  const ti = tk.findIndex((p2, i) => i > 0 && p2.act == 4);
  ok(
    t2.rows[ti + 1].boardExact > t2.rows[ti].boardExact,
    'fuel on board: the onload is added after the tanker (' + t2.rows.map(r => r.board).join(' ') + ')'
  );
  const R = P.turnCurve(ac, { W: 25000, alt: 0 }).rows;
  ok(
    R.filter(r => r.M < 0.5).every((r, i, A) => i == 0 || r.M - A[i - 1].M < 0.0101),
    'turn: steps of Mach .01 under Mach .5'
  );
}
// ---- 1.4.0-beta.96: the military climb of a loaded aircraft is slower (the level acceleration at military power to the climb speed counted;
// user, in the game: a loaded F-16 cannot reach 450 KCAS without afterburner). HAF Dash-1 T.O. GR1F16CJ1-1: 356 KIAS / M .80 at 33 000 lb, DI 230
{
  const hv = P.climbSchedule(ac, { W: 39206, di: 249, to: 22000 }),
    md = P.climbSchedule(ac, { W: 33000, di: 230, to: 22000 }),
    lt = P.climbSchedule(ac, { W: 24000, di: 0, to: 22000 });
  ok(
    hv && md && lt && hv.cas <= 400 && md.cas >= 325 && md.cas <= 400 && lt.cas > hv.cas,
    'MIL climb: loaded ' +
      (hv && hv.cas) +
      ' KCAS, 33 000 lb DI 230 ' +
      (md && md.cas) +
      ' KCAS (Dash-1 356), light ' +
      (lt && lt.cas) +
      ' KCAS'
  );
  ok(
    P.accelMil(ac, { W: 39206, di: 249, from: 1500 }, 250, 700) === null,
    'MIL: a CAS the engine cannot reach is refused'
  );
}
// ---- 1.4.0-beta.85: slow aircraft (maximum speed under 600 kt): their own climb speeds and no 300 kt floor
{
  const a10 = AC_FALLBACK['A-10C'];
  if (a10) {
    const cs = P.climbSchedule(a10, { W: 38000, to: 15000 }),
      j = P.climbSchedule(ac, { W: 25000, to: 15000 });
    ok(
      cs && cs.cas < 300 && j && j.cas >= 300,
      'climb: the A-10C climbs at ' +
        (cs && cs.cas) +
        ' KCAS / ' +
        (cs && cs.mach) +
        ', the F-16 still at ' +
        (j && j.cas) +
        ' KCAS'
    );
    const slowPlan = [wp(0, 0, 0, 0, 0, 1), wp(0, 100, 1000, 2 * H, 0, 0), wp(0, 0, 0, 4 * H, 0, 7)],
      pa = fuelPlan(a10, slowPlan, { stores: 2000, reserve: 1500 }),
      pf = fuelPlan(ac, slowPlan, { stores: 2000, reserve: 1500 });
    ok(
      pa.rows[2].mach < 0.42 && pf.rows[2].mach > 0.44,
      'a slow leg: the A-10C flies its long-range cruise (Mach ' +
        pa.rows[2].mach.toFixed(2) +
        '), the F-16 300 kt (Mach ' +
        pf.rows[2].mach.toFixed(2) +
        ')'
    );
  } else ok(true, 'A-10C tables not here: slow aircraft check skipped');
}
console.log(`airperf: ${n - f}/${n} checks passed`);
process.exit(f ? 1 : 0);
