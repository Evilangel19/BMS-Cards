// A-G page: pop-up calculator (map of the attack, side profile, sliders, results, NAV OFFSETS). The maths is in popup.js.
// deps: {root, esc, G, S, lines, route, points, changed, confirm, alert, ll(n, e) -> [lat, lon], attach(el) -> {L, map}, detach()}  (route() -> steerpoints [{n, x: north ft, y: east ft, alt, t}])
import { pptAct, pptCls, pptLook } from './pageppt.js';
import { otherLook, cardDark } from './cardink.js';
import D0 from '../data/index.js';
import { busyRun } from './busy.js';
import { mapKeep } from './mapkeep.js';
const PPTL = new Proxy([], { get: (_, k) => D0.ppt[k], has: (_, k) => k in D0.ppt }); // the threat list is read from the BMS installation (Ppt.ini)
import { cbuFootprint, cbuDatName } from '../bmsdata/bombdata.js';
import { azPlan, robLimits, impactPoints } from './azimuth.js';
import { analyse, envelope, inFrags, isGuided, maneuvers, bombClass, fragClass, PULL_G, PULL_DELAY } from './lethal.js';
import { kcas, spdHtml } from './airspeed.js';
import { pickLoadBomb, loadBombs, fallFnFor, machOf } from './bombs.js';
import { toLL as kmLL, fmtLL } from './mapdata.js';
import {
  isHighDrag,
  isRocket,
  directHits,
  runwaysOf,
  taxiwaysOf,
  aimList,
  attackHeading,
  stick,
  onAim,
  hitsOf,
  autoSettings,
  strikeChecks,
  dtcRows,
  SP_MAX,
  vipHeading,
  strikePath,
  pathPoints,
  threatsOn,
  pathChecks,
  memberTot,
  pathTimes,
  splitChecks,
  formMember,
  splitPoint,
  splitLeg,
  VIP_MIN,
  turnRadius,
} from './rwyatk.js';
import { planPicture, rotBox, toUV, geoWidth } from './tgtdraw.js';
import {
  computePopup,
  bombFall,
  dragModelOf,
  diveFall,
  popupSide,
  DEFAULTS,
  LIMITS,
  FT_NM,
  FT_KT,
  bearing,
  dist,
  project,
  offsetRow,
  norm,
} from './popup.js';
import { attackTrack, fragZone, deconflict, fromSplit } from './deconf.js';
import { fragOutline } from './frag.js';
import { drawAtkCard, ATC_W, ATC_H, ATC_PH_TALL } from './atkcard.js';
import { drawSmartAttack, SC_W, SC_H, planBox, mslKey, SC_PLAN_STRIKE, SC_PLAN_TALL, SC_RWY } from './smartcard.js';
import { drawSmartCombined, SC_COMBO_PLAN } from './smartcombo.js';
import { cloudCheck, windLevel, wxAtTarget } from './smartwx.js';
import { chooseCards } from './tgdlg.js';
import {
  computeHadb,
  computeToss,
  matCheck,
  HADB_DEFAULTS,
  TOSS_DEFAULTS,
  HADB_LIMITS,
  TOSS_LIMITS,
} from './strike.js';
import { toMag, toTrue } from './magvar.js';
import { agChecks, agAttack, TOSS_MAX, CEIL_LEVEL_AGL } from './agrules.js';
import { groundPoints, groundClear, groundLine, groundKey, STEP_FT } from './terrclear.js';
import { BASIC } from './fuelplan.js';
import {
  isMav,
  isLaserMav,
  mavKey,
  mavShot,
  diveFor,
  autoPwr,
  boresightAt,
  scaleNm,
  MAV_DEF,
  MAX_BANK,
  G_MIN,
  G_MAX,
  SPIN_MIN,
  PWR_MIN,
  VIDEO_MIN,
  AUTO_PWR_NM,
} from './maverick.js';
import {
  LASE_DEF,
  LASE_LIM,
  LASE_BASKET,
  LASE_CAP,
  LASE_PAD,
  podLimits,
  laseTimes,
  laseGeo,
  lasePath,
  laseChecks,
  laseClose,
} from './buddylase.js';
import { rocketChecks, rocketFall } from './rocket.js';
import { slantOf, minRecovery, gunChecks, FOUL_FT, IN_RANGE_M56, IN_RANGE_PGU28, KCAS_MAX_LOW } from './gun.js';
import { lightMap, coreOf, edgeOf } from './mapink.js';
import { unitSign } from './mapsymbols.js';
import {
  laserKind,
  laserStart,
  isTgp,
  codeOk,
  laseCheck as laserWho,
  LASER_CODE_DEF,
  CODE_MIN,
  CODE_MAX,
} from './laser.js';
import { rmax as misRmax } from '../bmsdata/missiledata.js';
import { computeLevel, levelPath, ownLaser, LEVEL_DEFAULTS, LEVEL_LIMITS, LEVEL_STRAIGHT } from './level.js';
import {
  deadTimes,
  eyeballPath,
  captureMask,
  deadClose,
  levelTrack,
  deadCalls,
  deadCallLines,
  DEAD_DEFAULTS,
  DEAD_LIMITS,
} from './deadeye.js';

const KEY = 'wppopup3';
const MODES = [
  ['popup', 'Pop-up'],
  ['hadb', 'HADB'],
  ['toss', 'TOSS'],
  ['level', 'Level'], // 1.5.0-beta.91: a level release, then a turn away (core/level.js)
  ['int', 'Interdiction'],
  ['cas', 'CAS'], // 1.5.0-beta.3
  ['harm', 'HARM'],
  ['tasmo', 'TASMO'],
  ['strike', 'Strike'], // 1.5.0-beta.63: runways and high drag bombs (core/rwyatk.js)
  ['tgt', 'Target'],
];
// the pages that need a campaign or a DTC, and their grey line with neither (1.5.0-beta.83, user: with a DTC they plan on its steerpoints);
// Interdiction, CAS, TASMO and Strike say it themselves
const NOCAMP = {
  popup: 'Pop-up plans the attack on a target steerpoint.',
  hadb: 'HADB plans the attack on a target steerpoint.',
  toss: 'TOSS plans the attack on a target steerpoint.',
  level: 'Level plans the attack on a target steerpoint.',
  harm: 'HARM plans the shot on a steerpoint or a PPT.',
  tgt: 'Target shows the target of a steerpoint.',
};
const ATK = ['popup', 'hadb', 'toss', 'level']; // the modes that plan an attack (HARM, TASMO and Target are pages of their own under the same tabs)
const SL = [
  // sliders: [field, label, unit, decimals]
  ['diveAngle', 'Dive angle', '°', 0],
  ['releaseAltitude', 'Release alt.', ' ft', 0],
  ['ingressAltitude', 'Ingress alt.', ' ft', 0],
  ['releaseSpeed', 'Release speed', ' kt', 0],
  ['timeOnFinal', 'Tracking time', ' s', 0],
  ['stickSpacing', 'Spacing', ' ft', 0],
  ['vrpToPup', 'VRP to PUP', ' NM', 1],
  ['ingressSpeed', 'Ingress speed', ' kt', 0],
  ['releaseAngle', 'Release angle', '°', 0],
  ['releaseExtra', 'Extra climb', ' ft', 0],
  ['zonePos', 'Release in zone', '', 0],
  ['angleOff', 'Angle off', '°', 0],
  ['oa1ToVip', 'Line-up to PUP', ' NM', 1],
  ['egressHeading', 'Egress heading', '°', 0],
  ['mAlt', 'Launch alt.', ' ft', 0],
  ['mRange', 'Launch range', ' NM', 1],
  ['mGap', 'Interval', ' s', 0],
];
const NF = {}; // one formatter for each number of decimals (making one is slow, and a drawing writes about a hundred numbers)
const fmt = (v, d = 0) =>
  (NF[d] || (NF[d] = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })))
    .format(Number(v))
    .replace(/,/g, ' ');
const b3 = b => {
  let g = Math.round(b * 10) / 10;
  if (g === 0) g = 360;
  return g.toFixed(1).padStart(5, '0');
}; // bearings and headings run 1-360
const nm2 = ft => (ft / FT_NM).toFixed(2) + ' NM';
const h3 = h => String(Math.round(h) % 360 || 360).padStart(3, '0');
// a heading the pilot flies: magnetic (BMS 4.38); the bearings of the NAV OFFSETS and of the VIP stay true, as the DED takes them
const hm = h => h3(toMag(h));
const hmN = h => Math.round(toMag(h)) || 360, // the heading sliders and boxes show magnetic, the plan keeps true
  hTrue = m => Math.round(toTrue(+m) * 10) / 10 || 360,
  isHd = f => f == 'heading' || f == 'egressHeading';
// a time of the campaign (ms) as hh:mm
const hmT = t => {
  const m = Math.floor((t || 0) / 60000);
  return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

// a NAV OFFSETS value: steerpoint first for the four VIP / VRP rows (as the game and WDP write it), the older order (bearing, range, elevation, steerpoint) is recognised by its first value
export function navRow(text, withStpt = true) {
  const a = String(text || '')
    .split(',')
    .map(t => t.trim());
  if (!withStpt) return { brg: a[0], rng: a[1], elev: a[2] };
  if (a.length >= 4 && !/^\d{1,2}$/.test(a[0])) return { stpt: +a[3] || 0, brg: a[0], rng: a[1], elev: a[2] };
  return { stpt: +a[0] || 0, brg: a[1], rng: a[2], elev: a[3] };
}
// a part of the state (a mission file from an older version has fewer fields, and a file may come from anybody): a field the page knows keeps the type it has by default
// (a number stays a finite number, text stays text), a missing one is the default, a field the page does not know is kept as it is
const part = (d, v) => {
  const o = { ...d };
  if (v && typeof v == 'object' && !Array.isArray(v))
    for (const k of Object.keys(v)) {
      const x = v[k];
      if (k === '__proto__') continue;
      if (!(k in d) || (typeof x == typeof d[k] && (typeof x != 'number' || isFinite(x)))) o[k] = x;
    }
  return o;
};
// the sliders of an attack saved before the egress turn (1.5.0-beta.98): their egressAngle (45) was a default no page used, the new default takes its
// place. The mark of such a set: egressTurn without egressSide
const oldEgress = p => {
  if (!p || typeof p != 'object' || !('egressTurn' in p) || 'egressSide' in p) return p;
  const o = { ...p };
  delete o.egressAngle;
  return o;
};
export function createWeaponsPage(deps) {
  const { esc } = deps;
  const blank = () => ({
    mode: 'popup',
    amode: 'popup', // the last attack mode used (the Target tab shows its attack)
    bomb: 'auto',
    oa1: 'top',
    ref: 'vrp',
    src: 'dtc',
    refPt: 'tgt',
    stpt: null,
    tgt: null,
    inp: { ...DEFAULTS, ...MAV_DEF.popup, mN: 1, mGap: 4 },
    hadb: { ...HADB_DEFAULTS, ...MAV_DEF.hadb, mN: 1, mGap: 4 },
    // the boresight point of the Maverick (Pop-up / HADB): off, OA1 on a route steerpoint, or a PPT named Boresight; from the steerpoint stpt, a bearing and a range
    bs: { mode: 'off', stpt: 0, brg: 0, nm: 0 },
    // the laser of the TGP (1.5.0-beta.87, user): the codes and the start time of the Laser section of the DTC; sig = the values of the DTC
    // they were read from (lzSync), startK = the kind of weapon the pilot chose the start time for (else it follows the weapon)
    lz: { tgp: null, lst: null, start: null, startK: null, sig: null },
    toss: { ...TOSS_DEFAULTS },
    level: { ...LEVEL_DEFAULTS }, // 1.5.0-beta.91
    dead: { ...DEAD_DEFAULTS }, // eyeball / deadeye on Level (1.5.0-beta.94): Spacing, Capture time, Orbit range of the pair
    // buddy lasing (1.5.0-beta.89): the orbit or the pass of the designator for each attack page ('popup', 'hadb', 'toss', and 'popupmav' / 'hadbmav' with
    // an AGM-65L), the slot of its PPT
    bl: {},
    // A-G > Strike: the Attack profile (aim = index in the aim list, angle to the axis, run from end B, release altitude AGL and speed KTAS) and the
    // stick of the Weapon settings card; akey = the profile the automatic weapon settings were made for (skCompute)
    strike: {
      aim: 1,
      angle: 0,
      fromB: false,
      releaseAltitude: 500,
      releaseSpeed: 520,
      ripplePulses: 1,
      stickSpacing: 0,
      releaseMode: 'single',
      stickMode: 'mid',
      akey: '',
      // beta.64: the run-in before the release (VRP, ft) and the egress of the Egress card (from the last release; auto = straight on until set)
      runIn: 5 * 6076.12,
      oa2Mode: 'egress',
      egressTurn: 'auto',
      egressHeading: 360,
      egressRange: 18000,
      egressAltitude: 500,
      turnG: 3, // beta.77: the turns of the run-in corners and of the egress
    },
    // beta.65: the split flight of Strike: on, members (2-4), the member shown, the formation, the gap between the TOTs (s), the profiles of #2-#4
    strikeM: {
      on: false,
      n: 2,
      who: 0,
      form: 'trail',
      gap: 30,
      split: 4,
      egSplit: false,
      xOff: null,
      xDist: null,
      m: [],
    },
    mat: { on: 0, ppt: '', samMax: 30000, samMin: 500 },
    map: { on: true, op: 80 },
    fz: {
      mode: 'c1',
      prof: 1,
      ftype: 'NSTL',
      sub: 'CCRP',
      c1ad1: 4,
      c1ad2: 6,
      c2ad: 1.5,
      c2ba: 500,
      cbu: 'auto', // the Bombdata file: auto = the one of the weapon of the loadout (cbuDatName)
      az: 0, // impact / attack azimuth of the guided weapon, magnetic as the SMS shows it (0 = none)
      rob: 0, // JSOW and SDB: range on bearing in NM (0 = the default of the weapon, core/azimuth.js robLimits)
      imp: 'single', // JSOW and WCMD: impact option single / side / tandem
      sp: 500, // impact spacing in ft (TO: 0-9999; the TO gives no default: ESTIMATED)
      egea: 700, // JSOW-A: burst altitude of the EGEA (TO 4.2.12.2.7: 500-2500 ft, default 700)
      loaded: false,
    },
  });
  let st = blank();
  // the state o (the page of a mission, or the session) over the state keep: the parts it holds are completed with the defaults, the others stay as they are
  const take = (o0, keep) => {
    const o = { ...o0, inp: oldEgress(o0.inp), hadb: oldEgress(o0.hadb), toss: oldEgress(o0.toss) },
      d = blank(),
      g = k => (o[k] && typeof o[k] == 'object' && !Array.isArray(o[k]) ? part(d[k], o[k]) : keep[k]),
      r = {
        ...keep,
        ...o,
        inp: g('inp'),
        hadb: g('hadb'),
        toss: g('toss'),
        level: g('level'),
        strike: g('strike'),
        strikeM: g('strikeM'),
        map: g('map'),
        mat: g('mat'),
        fz: g('fz'),
        bs: g('bs'),
        lz: g('lz'),
        dead: g('dead'),
      };
    // the sets of the lead and of the element belong to the state they came with (an older file has none: the flight only)
    r.grp = o.grp && typeof o.grp == 'object' ? o.grp : {};
    r.fls = o.fls && typeof o.fls == 'object' ? o.fls : null;
    // the attacks of the lead and of the element of a page saved before 1.5.0-beta.98: the egress turn of their page
    const up = (m, s) =>
      ATK.includes(m) && s && s.p ? { ...s, p: part(d[m == 'popup' ? 'inp' : m], oldEgress(s.p)) } : s;
    r.fls = up(o.inMode, r.fls);
    r.grp = Object.fromEntries(
      Object.entries(r.grp).map(([m, g]) => [
        m,
        g && typeof g == 'object' && g.elem ? { ...g, elem: up(m, g.elem) } : g,
      ])
    );
    r.bl = o.bl && typeof o.bl == 'object' ? o.bl : {};
    r.roeFill = o.roeFill && typeof o.roeFill == 'object' ? o.roeFill : {}; // Fill datacard: the A-G block of each flight (1.4.0)
    r.inMode = r.fls && ATK.includes(o.inMode) ? o.inMode : null;
    if (!r.inMode) r.fls = null;
    if (r.toss.releaseAngle > TOSS_MAX) r.toss.releaseAngle = TOSS_MAX; // the toss of BMS: 45° at most (an older page allowed 60°)
    if (!r.inp.heading) r.inp.heading = 360;
    if (!MODES.some(m => m[0] === r.mode)) r.mode = keep.mode;
    return r;
  };
  try {
    const o = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (o && typeof o == 'object') st = take(o, st);
  } catch (e) {
    /* none */
  }
  const save = () => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) {
      /* none */
    }
  };
  let lethN = 0,
    res = null,
    ctx = null,
    mapNote = '',
    el = null,
    elKey = '',
    elTok = 0,
    AGC = { flags: {}, list: [] }, // the checks of the manuals (core/agrules.js); amb: yellow lines (1.5.0-beta.87: the laser of the JTAC)
    GP = null, // the ground under the attack shown (core/terrclear.js): its points, their key
    gSeen = { g: '', l: false }, // the side view: the attack whose ground is drawn, the circle of the point too low drawn
    GRU = '', // the line of the ground the checks were made with
    WXB = null; // el: terrain elevations (ft MSL) of the points of the drawing, from HeightMap.raw when the BMS folder is known

  const cur = () =>
    st.mode == 'hadb'
      ? st.hadb
      : st.mode == 'toss'
        ? st.toss
        : st.mode == 'level'
          ? st.level
          : st.mode == 'strike'
            ? skP(skWho())
            : st.inp;
  const ENG0 = m =>
    m == 'hadb' ? computeHadb : m == 'toss' ? computeToss : m == 'level' ? computeLevel : computePopup;
  // a guided bomb with an azimuth in a dive (1.5.0-beta.103, user: the azimuth of a JDAM never worked): the page releases it at the edge of its zone, and
  // the turn makes the path longer than the bomb can fly. The release goes nearer until the path fits; no place fits: the bomb flies direct
  const ENG = m => {
    const f = ENG0(m);
    if (m != 'popup' && m != 'hadb') return f;
    return (T, ref, inp) => {
      const r0 = f(T, ref, inp);
      if (!inp.fallFn || !inp.fallFn.glide || inp.msl || !r0 || r0.error) return r0;
      let r = r0;
      for (let i = 0; i < 8; i++) {
        const a = azOf(r, m);
        if (!a) return r0;
        if (a.mode == 'az') return r;
        const rel = Math.hypot(r.release.n - r.target.n, r.release.e - r.target.e),
          far = rel * Math.min(0.98, (0.995 * a.reach) / a.need);
        if (!(a.need > 0) || !(far > 0.3 * a.reach) || (r.zone && far < r.zone.rMin)) return r0;
        r = f(T, ref, { ...inp, relMax: far });
        if (!r || r.error) return r0;
      }
      return r0;
    };
  };
  // a bomb of the loadout of any kind (general purpose, guided, cluster, practice), for Auto; the classes of lethal.js and the usual names
  const BOMB_RE =
    /\b(MK-?\d{2}|BLU|BDU|GBU|CBU|JDAM|JSOW|AGM-?154|KAB|FAB|OFAB|RBK|BETAB|ZAB|ODAB|M-?117|BL[ -]?755|BLG|BGL|SBU|AL TARIQ|GCS|BAP|SUU|Durandal|Rockeye|bomb)/i;
  // Auto with a Maverick in the loadout: the Maverick (the first of the load), also when there are bombs (user, 2026-12-24); else null. A bomb of the
  // loadout is chosen by its own "Auto" line of the list (st.bomb 'ld:NAME').
  const autoMav = () => {
    const L = (deps.loadout && deps.loadout(acOf())) || [];
    const w = L.find(w => isMav(w.name));
    return w ? w.name : null;
  };
  // the Maverick of the Weapon list (Pop-up and HADB only): the one chosen, or the one of Auto; its name, else null
  const mavOf = m => {
    if (m != 'popup' && m != 'hadb') return null;
    const b = String(st.bomb || 'auto');
    return b.startsWith('msl:') ? b.slice(4) : b == 'auto' ? autoMav() : null;
  };
  const mav = () => mavOf(st.mode);
  // the gun (user, 2026-12-27): a weapon of Pop-up and HADB. A strafe pass on the dive line with the sliders of the page; the limits are in core/gun.js
  // Auto with a loadout of no bomb and no missile (1.5.0-beta.77, user): the rockets of the loadout, else the gun of the flight -> 'rkt:NAME' | 'gun:NAME' | null
  const autoArm = () => ((st.bomb || 'auto') != 'auto' ? null : armOfLoad());
  const armOfLoad = () => {
    if (!(deps.loadKnown && deps.loadKnown())) return null;
    const L = (deps.loadout && deps.loadout(acOf())) || [];
    if (loadBombs(L, deps.bombTable && deps.bombTable()).length || mavsOf().length) return null;
    const RT = new Set(((deps.rocketTable && deps.rocketTable()) || []).map(r => r.name)),
      r = L.find(w => RT.has(w.name)),
      g = deps.flightGun ? deps.flightGun(acOf()) : '';
    return r ? 'rkt:' + r.name : g ? 'gun:' + g : null;
  };
  // the loadout has a weapon of the attack pages (a bomb, a Maverick, rockets): the Weapon list shows only the loadout, the three classes and Not
  // calculated only without one (only the gun, or no flight) (1.5.0-beta.83, user); a class chosen before goes back to Auto
  const armsInLoad = () => {
    if (!(deps.loadKnown && deps.loadKnown())) return false;
    const L = (deps.loadout && deps.loadout(acOf())) || [],
      RT = new Set(((deps.rocketTable && deps.rocketTable()) || []).map(r => r.name));
    return !!(
      loadBombs(L, deps.bombTable && deps.bombTable()).length ||
      mavsOf().length ||
      L.some(w => RT.has(w.name))
    );
  };
  const CLASSES = ['500', '1000', '2000', 'off'];
  // the fuze follows the bomb of the loadout (1.5.0-beta.83, user): C2 for a cluster bomb, C1 for the others; only when the bomb changes, so a choice
  // of the pilot stays until another bomb is chosen
  let LZDRAWN = '';
  let FZW = null,
    FZNEW = false; // the fuze changed by itself: the next draw builds the left column again
  const bombNorm = () => {
    if (CLASSES.includes(String(st.bomb)) && armsInLoad()) st.bomb = 'auto';
    const b = String(st.bomb || 'auto');
    if (!(b == 'auto' || b.startsWith('ld:')) || mav() || gun() || !(deps.loadKnown && deps.loadKnown())) return;
    const p = pickLoadBomb(
      deps.loadout(acOf()) || [],
      deps.bombTable && deps.bombTable(),
      b.startsWith('ld:') ? b.slice(3) : null
    );
    if (!p) {
      // no bomb in the loadout any more: back to C1 when the fuze was set by a CBU
      if (FZW != null && st.fz.mode == 'c2') ((st.fz.mode = 'c1'), (FZNEW = true));
      FZW = null;
      return;
    }
    if (p.name == FZW) return;
    const want = p.kind == 'cbu' || p.kind == 'wcmd' ? 'c2' : 'c1';
    if (st.fz.mode != want) ((st.fz.mode = want), (FZNEW = true));
    FZW = p.name;
  };
  const armOf = () => autoArm() || String(st.bomb);
  const gunOf = m => (m == 'popup' || m == 'hadb') && /^(gun|rkt)/.test(armOf());
  const gun = () => gunOf(st.mode);
  const rkt = () => gun() && /^rkt/.test(armOf()); // the unguided rockets: the same pass as the gun, the limits of core/rocket.js
  const gunName = () => (gun() && armOf().slice(4)) || '';
  const wpn = () => !!mav() || gun(); // not a bomb: no fall, no fuze, no stick
  // buddy lasing (1.5.0-beta.89): the lead has a laser weapon, the element (or the wingman) lases its target. While the element is shown, the fields hold a
  // copy of the lead's attack (grp.inLase), so the page works on the attack that is lased
  const laseSplit = () =>
    ATK.includes(st.inMode) &&
    st.mode === st.inMode &&
    grpOf(st.inMode).split &&
    grpOf(st.inMode).role == 'lase' &&
    (grpOf(st.inMode).who == 'lead' || !!grpOf(st.inMode).inLase) &&
    !!lzKind();
  // eyeball / deadeye (1.5.0-beta.94, user): Level, the flight split, laser bombs on the lead; the element attacks with LASER ARM OFF, the lead lases both
  const deadOn = () =>
    st.mode == 'level' &&
    st.inMode == 'level' &&
    grpOf('level').split &&
    grpOf('level').role == 'dead' &&
    !!leadLaser('level');
  const deadLead = () => deadOn() && grpOf('level').who == 'lead';
  const deadOf = () => (st.dead = { ...DEAD_DEFAULTS, ...(st.dead && typeof st.dead == 'object' ? st.dead : {}) });
  // the lead of a deadeye pair: the turn of 90° to the left (Training Manual 11.3), then the orbit; no OA2 on the egress
  const deadIn = () =>
    deadLead() ? { egressSide: 'left', egressAngle: 90, ...(cur().oa2Mode == 'egress' ? { oa2Mode: 'off' } : {}) } : {};
  const orbitLase = () => st.mode == 'hadb' || st.mode == 'level'; // the designator in an orbit (HADB, Level 1.5.0-beta.91), else in a run-in
  const lasing = () => laseSplit() && grpOf(st.inMode).who == 'elem'; // the element shown: the designator
  // the inputs of an engine: with a Maverick the launch altitude and slant range give the release altitude and the dive angle (core/maverick.js)
  const engIn = (m, b) =>
    mavOf(m)
      ? {
          ...b,
          msl: true,
          releaseAltitude: b.mAlt,
          diveAngle: Math.round(diveFor(b.mAlt, b.mRange) * 10) / 10,
        }
      : gunOf(m) && /^rkt/.test(armOf())
        ? // the rockets: the flight of the rocket (core/rocket.js) in the place of the fall of a bomb: the release is where the rocket reaches the target, the dive line goes on (AOD)
          { ...b, rocket: true, fallFn: rocketFall }
        : gunOf(m)
          ? // the gun: the dive line from the open fire to the target; mRange only gives the time of the line (1 s: the time of the bullets is not shown)
            {
              ...b,
              msl: true,
              gun: true,
              rocket: /^rkt/.test(armOf()),
              mRange: 850 / 3600,
              slant: slantOf(b.releaseAltitude, b.diveAngle),
            }
          : { ...b, ...fallIn() };
  // the fall of the bomb chosen (core/bombs.js): a glide for a JDAM, JSOW or SDB; the bomb of Auto is looked for once for each calculation (FFC)
  let FFC = null;
  const fallIn = () => {
    const k = String(st.bomb || 'auto') + '|' + st.fz.mode + '|' + st.mode;
    if (!FFC || FFC.k !== k) {
      const b = bombSel();
      FFC = { k, f: b.fallFn, d: b.drag || null };
    }
    return { ...(FFC.f ? { fallFn: FFC.f } : {}), ...(FFC.d ? { rangeModel: FFC.d } : {}) };
  };

  // ---------- the flight and its split: one attack for the whole flight (the lead's), or, after Split, a second one for the ELEMENT (3-4; 3 in a three-ship)
  // or the WINGMAN (2 in a two-ship). Each attack section (Pop-up, HADB, TOSS) has its own split. The element's attack starts as the mirror of the
  // lead's (Mirror on) and becomes its own when one of its controls is changed; Rejoin drops it.
  // The attack shown lives in the usual fields (st.inp / st.hadb / st.toss and SHARED): the lead's, or while the element's is shown, the element's, the
  // lead's then waiting in st.fls. st.grp[section] = {split, who ('lead' / 'elem': the one shown), elem (its set when not shown), mir}.
  // st.inMode: the section whose attack is in the fields (the last attack section shown).
  const SHARED = ['ref', 'oa1', 'refPt', 'tgt', 'bomb', 'fz'],
    WHO = ['lead', 'elem'],
    PK = m => (m == 'popup' ? 'inp' : m),
    PD = m => (m == 'hadb' ? HADB_DEFAULTS : m == 'toss' ? TOSS_DEFAULTS : m == 'level' ? LEVEL_DEFAULTS : DEFAULTS),
    clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const grpOf = m => {
    if (!st.grp || typeof st.grp != 'object') st.grp = {};
    const g = st.grp[m];
    if (!g || typeof g != 'object' || !WHO.includes(g.who) || typeof g.split != 'boolean')
      st.grp[m] = { split: false, who: 'lead', elem: null, mir: false, egr: 'own' };
    const G = st.grp[m];
    if (G.egr != 'shared') G.egr = 'own';
    // the element: its own attack, the laser for the weapons of the lead (buddy lasing), or on Level its own attack lased by the lead (deadeye, 1.5.0-beta.94)
    if (G.role != 'lase' && !(G.role == 'dead' && m == 'level')) G.role = 'atk';
    return G;
  };
  // the sets of 1.3.0-beta.15 / 16 (FLIGHT, LEAD and ELEMENT): the lead's becomes the attack, the element's stays as the split
  function migrate() {
    const G = st.grp;
    if (!G || typeof G != 'object' || !Object.values(G).some(g => g && (g.who == 'flight' || 'lead' in g))) return;
    const m0 = st.inMode,
      g0 = G[m0];
    if (ATK.includes(m0) && st.fls && g0 && g0.who != 'flight') {
      g0[g0.who] = snapOf(m0);
      putSnap(m0, st.fls);
    }
    st.fls = null;
    st.inMode = null;
    ATK.forEach(m => {
      const g = G[m];
      if (!g || typeof g != 'object' || typeof g.split == 'boolean') return;
      if (g.lead) putSnap(m, g.lead);
      G[m] = { split: !!(g.elem || g.mir), who: 'lead', elem: g.elem || null, mir: !!g.mir };
    });
  }
  // the seat chosen on the Datacard (0-3) and how many aircraft the flight has (4 when there is no flight: the groups stay possible)
  const seatInfo = () => {
    try {
      const s = deps.seat && deps.seat();
      return s && s.size > 0 ? s : { n: 0, size: 4 };
    } catch (e) {
      return { n: 0, size: 4 };
    }
  };
  const whoName = w => {
    const z = seatInfo().size;
    return w == 'lead'
      ? z <= 2
        ? 'LEAD 1'
        : 'LEAD 1-2'
      : w == 'elem'
        ? z <= 2
          ? 'WINGMAN 2'
          : z == 3
            ? 'ELEMENT 3'
            : 'ELEMENT 3-4'
        : '';
  };
  const secName = () => (seatInfo().size <= 2 ? 'wingman' : 'element');
  const snapOf = m => {
    const s = { p: clone(st[PK(m)]) };
    SHARED.forEach(k => (s[k] = clone(st[k])));
    return s;
  };
  const putSnap = (m, s) => {
    st[PK(m)] = part(PD(m), s.p);
    SHARED.forEach(k => {
      if (s[k] !== undefined) st[k] = clone(s[k]);
    });
  };
  // the attack and the ingress headings of a set, worked out in its own fields (for the mirror)
  function headingOf(m, s) {
    const keep = snapOf(m);
    try {
      putSnap(m, s);
      const c = gather();
      if (!c.t || !c.ref) return null;
      const r = ENG(m)(c.tPos, c.ref, engIn(m, { ...st[PK(m)], ...fuzeInputs() }));
      if (!r || r.error) return null;
      // the axis of the mirror: the line from the target through the split point (Type 1 PUP, Type 2 VRP, HADB line-up point, TOSS OA2): mirrored
      // about it the attack keeps the target and the split point, the two come there together and turn to opposite sides
      const sp = splitOf(r, c)[0],
        B = sp && dist(sp, r.target) > 1 ? bearing(r.target, sp) : r.v.ingressHeading;
      return { A: r.v.attackHeading, B };
    } catch (e) {
      return null;
    } finally {
      putSnap(m, keep);
    }
  }
  // the lead's attack mirrored about the line from the target through the split point: the same target, reference and split point, the turn on
  // the other side, the attack, climb and egress headings mirrored about that line
  function mirrorOf(m, s) {
    const o = clone(s),
      p = o.p,
      H = headingOf(m, s),
      flip = x => (x == 'left' ? 'right' : x == 'right' ? 'left' : x),
      mir = (h, B) => Math.round(norm(2 * B - h)) || 360;
    p.side = flip(p.side);
    p.egressTurn = flip(p.egressTurn);
    if (p.egressSide) p.egressSide = flip(p.egressSide); // Level (1.5.0-beta.92)
    if (H && isFinite(H.B)) {
      if (p.egressTurn == 'set' && isFinite(p.egressHeading)) p.egressHeading = mir(p.egressHeading, H.B);
      // the heading slider: the attack heading, or in the pop-up the climb heading
      if (m == 'popup' && p.headingMode == 'ingress') {
        if (isFinite(p.heading)) p.heading = mir(p.heading, H.B);
      } else if (isFinite(H.A)) p.heading = mir(H.A, H.B);
    }
    return o;
  }
  function leave() {
    const m = st.inMode;
    st.inMode = null;
    if (!ATK.includes(m)) return;
    const g = grpOf(m);
    if (g.who != 'elem' || !st.fls) return;
    if (!g.inLase) g.elem = snapOf(m); // LASE holds a copy of the lead's: the attack of the element stays as it was
    g.inLase = false;
    putSnap(m, st.fls);
    st.fls = null;
  }
  function enter(m) {
    st.inMode = m;
    const g = grpOf(m);
    if (seatInfo().size <= 1) g.split = false;
    if (!g.split) g.who = 'lead';
    g.inLase = false;
    if (g.who != 'elem') return;
    const lz = g.role == 'lase' && !!leadLaser(m);
    st.fls = snapOf(m);
    g.inLase = lz;
    if (!lz) putSnap(m, g.mir || !g.elem ? mirrorOf(m, st.fls) : g.elem);
  }
  const sync = () => {
    migrate();
    if (ATK.includes(st.mode) && st.inMode !== st.mode) {
      leave();
      enter(st.mode);
    } else if (ATK.includes(st.inMode) && st.mode === st.inMode) {
      // the role of the element, or the weapon of the lead, changed while the element is shown (another flight, another loadout)
      const g = grpOf(st.inMode);
      if (g.who == 'elem' && st.fls && !!g.inLase != (g.role == 'lase' && !!leadLaser(st.inMode))) {
        leave();
        enter(st.inMode || st.mode);
      }
    }
  };
  // the laser kind of the weapon of the lead, whoever is shown
  function leadLaser(m) {
    const g = grpOf(m),
      who = g.who,
      bomb = st.bomb,
      fz = st.fz;
    if (who == 'elem' && st.fls) ((st.bomb = st.fls.bomb), (st.fz = st.fls.fz || fz));
    g.who = 'lead';
    try {
      return lzKind();
    } finally {
      g.who = who;
      st.bomb = bomb;
      st.fz = fz;
    }
  }
  const switchWho = w => {
    const m = st.inMode;
    if (!ATK.includes(m)) return;
    leave();
    grpOf(m).who = w;
    enter(m);
  };
  // fn run with the set of another group in the fields (res and ctx worked out for it), then everything back as it was
  function withGroup(w, fn) {
    const m = st.inMode;
    if (!ATK.includes(m)) return null;
    const g = grpOf(m),
      was = g.who,
      R0 = res,
      C0 = ctx,
      // the checks of the role shown and the ground under its path come back with it (1.5.0-beta.29: else the Checks of the page are the other role's)
      K0 = [AGC, GP, GRU];
    leave();
    g.who = w;
    enter(m);
    try {
      compute(true);
      return fn();
    } catch (e) {
      return null;
    } finally {
      leave();
      g.who = was;
      enter(m);
      res = R0;
      ctx = C0;
      [AGC, GP, GRU] = K0;
    }
  }
  // the attack Apply writes: the element's for the seats of the element (3-4; 2 in a two-ship) when the flight is split, else the lead's
  const seatWho = () => {
    const s = seatInfo();
    return s.size > 1 && (s.size <= 2 ? s.n >= 1 : s.n >= 2) ? 'elem' : 'lead';
  };
  const applyWho = () => {
    const m = st.inMode;
    return ATK.includes(m) && grpOf(m).split && seatWho() == 'elem' ? 'elem' : 'lead';
  };
  // the aircraft whose loadout gives the bomb: 1 for the lead, 3 for the element (2 for the wingman)
  const acOf = () => {
    const m = st.inMode,
      w = ATK.includes(m) ? grpOf(m).who : 'lead';
    return w == 'elem' && !grpOf(m).inLase ? (seatInfo().size <= 2 ? 1 : 2) : 0;
  };
  // ---- THE LASER (core/laser.js, 1.5.0-beta.87, user) ----
  // the laser kind of the weapon of the attack: a laser bomb of the loadout (Paveway, KAB-L, BGL, GBU-49, GBU-54) or the AGM-65L
  const lzKind = () => {
    const mn = mav();
    if (mn) return laserKind(mn);
    if (gun()) return null;
    const s = bombSel();
    return s.manual || !s.bomb ? null : laserKind(s.bomb.name || s.label, s.bomb.guid);
  };
  // the aircraft that lases: the designator of a buddy lasing (the element), else the aircraft of the attack shown
  const lzAc = () => (laseSplit() ? (seatInfo().size <= 2 ? 1 : 2) : acOf());
  // a TGP in the loadout of aircraft k: true / false, null when the loadout is not known
  const tgpOf = k => {
    if (!(deps.loadKnown && deps.loadKnown())) return null;
    const L = (deps.loadout && deps.loadout(k)) || [];
    return L.some(w => isTgp(w.name));
  };
  // the Laser section of the DTC: read again when it changes there (another DTC, the Data Cartridge page), so that the codes of a DTC never go into another
  // one (1.5.0-beta.88: they were read once); a code typed here and not written yet stays. The default code is 1688 (Training Manual 11.1)
  const lzSig = () =>
    ['LaserTGP', 'LaserLST', 'LaserST'].map(k => String(deps.G('Laser', k, '') || '').trim()).join('|');
  function lzSync() {
    const s = lzSig();
    if (s === st.lz.sig) return;
    const [t, l] = s.split('|');
    st.lz.tgp = codeOk(t) ? +t : LASER_CODE_DEF;
    st.lz.lst = codeOk(l) ? +l : LASER_CODE_DEF;
    st.lz.start = st.lz.startK = null;
    st.lz.sig = s;
  }
  // the start time used: the pilot's for this kind of weapon, else the one of the weapon (Paveway II 12 s, III 20 s, the others 8 s), else the DTC's
  const lzStart = () => {
    const k = lzKind(),
      d = laserStart(k);
    if (k && st.lz.startK === k && st.lz.start != null && isFinite(+st.lz.start)) return +st.lz.start;
    if (d != null) return d;
    const a = String(deps.G('Laser', 'LaserST', '') || '').trim();
    return a !== '' && isFinite(+a) ? +a : 0;
  };
  // who lases, and the line of the checks (red with no TGP, yellow with a JTAC)
  // other = the number of another aircraft of the flight with a TGP
  const lzCheck = () => {
    const k = lzKind(),
      a = lzAc(),
      tgp = k ? tgpOf(a) : null;
    // deadeye: the lead lases for both, LASER ARM OFF on the element
    if (deadOn())
      return tgpOf(0) === false
        ? { level: 'red', text: 'No TGP on #1: the lead cannot lase the bombs of the deadeye' }
        : { level: null, text: '' };
    if (laseSplit())
      return tgp === false
        ? { level: 'red', text: 'No TGP on #' + (a + 1) + ': the ' + secName() + ' cannot lase' }
        : { level: null, text: '' };
    const o = tgp === false ? [0, 1, 2, 3].slice(0, seatInfo().size).find(i => i != a && tgpOf(i)) : undefined;
    return laserWho({ kind: k, tgp, jtac: !!(deps.jtac && deps.jtac()), other: o == null ? 0 : o + 1 });
  };
  // ---------- EYEBALL / DEADEYE (1.5.0-beta.94, user; core/deadeye.js): the lead lases its bombs, sets the code of the element, lases its bombs from an
  // orbit. DZ: the pair, worked out with each calculation of the page from the attacks of both roles (withGroup; DEADIN stops the loop) ----------
  let DZ = null,
    DEADIN = false;
  const elemAc = () => (seatInfo().size <= 2 ? 1 : 2);
  function deadNow(noAsk) {
    if (DEADIN || !deadOn() || !res || res.error || !res.release) return null;
    DEADIN = true;
    try {
      const g = grpOf('level'),
        pick = () =>
          res && !res.error && res.release
            ? { r: res, kind: lzKind(), start: lzStart(), elev: tgtElv() || 0, tgt: ctx.t, tot: totMs(), sp: ctx.sp }
            : null,
        A = g.who == 'lead' ? pick() : withGroup('lead', pick),
        B = g.who == 'elem' ? pick() : withGroup('elem', pick);
      if (!A || !B) return null;
      const q = deadOf(),
        va = A.r.v,
        vb = B.r.v,
        f1 = va.tofStick || va.timeOfFall || 0,
        f2 = vb.tofStick || vb.timeOfFall || 0,
        lz2 = !!B.kind && B.kind != 'mav',
        t = deadTimes({
          fall1: f1,
          fall2: f2,
          start1: A.start,
          start2: lz2 ? B.start : 0,
          spacing: q.spacing,
          capture: q.capture,
        }),
        E = eyeballPath(A.r.release, va.attackHeading, va, A.r.target, q.orbit),
        pod = ((deps.loadout && deps.loadout(0)) || []).find(w => isTgp(w.name)),
        P = podLimits(pod && pod.name),
        mask = maskOf(),
        alt2 = va.releaseAltitude + A.elev - B.elev, // the lead over the target of the element
        L1 = ownLaser({
          path: E.path,
          T: A.r.target,
          alt: va.releaseAltitude,
          on: t.on1,
          off: t.off1,
          mask,
          pod: P,
          elev: A.elev,
        }),
        L2 = ownLaser({ path: E.path, T: B.r.target, alt: alt2, on: t.on2, off: t.off2, mask, pod: P, elev: B.elev }),
        cap = E.ok ? captureMask({ path: E.path, T: B.r.target, alt: alt2, t, mask }) : null,
        gp1 = laseLos({ at: s => E.path(t.on1 + s) }, A.r.target, va.releaseAltitude, t.off1 - t.on1),
        gp2 = laseLos({ at: s => E.path(t.on2 + s) }, B.r.target, alt2, t.off2 - t.on2),
        how = 'raise Release alt. of #1 or change Orbit range.',
        g1 = laseGround(gp1, how, noAsk),
        g2 = laseGround(gp2, how, noAsk);
      // the lead and the element at the same time: the lead on its line-up, its turn and its orbit; the element on its line-up and its egress
      const la = levelTrack(A.r.release, va.attackHeading, va, (va.lineUpNm || 6) * FT_NM),
        lb = levelTrack(B.r.release, vb.attackHeading, vb, (vb.lineUpNm || 6) * FT_NM),
        close = deadClose(
          s => (s < 0 ? la(s) : E.path(s)),
          s => lb(s - q.spacing),
          0,
          t.off2,
          va.releaseAltitude + A.elev - (vb.releaseAltitude + B.elev)
        );
      const red = [],
        amb = [],
        flags = {},
        bad = (x, ...k) => {
          red.push(x);
          k.forEach(f => flags[f] || (flags[f] = x));
        },
        code1 = laseCode(0),
        code2 = laseCode(elemAc()),
        rel = s => Math.round(s) + ' s';
      if (!lz2)
        bad('The bombs of #' + (elemAc() + 1) + ' are not laser guided: the deadeye needs laser bombs.', 'weapon');
      if (t.short)
        bad(
          `#1 calls "captured" ${rel(t.cp)} after its release: the "10 seconds" call of #${elemAc() + 1} comes before it. Spacing ${t.min} s or more.`,
          'spacing'
        );
      if (!E.ok) bad('Orbit range is shorter than Release alt. of #1: increase Orbit range.', 'orbit');
      [
        [L1, 'LASER 1'],
        [L2, 'LASER 2'],
      ].forEach(([L, n]) => {
        if (E.ok && L.masked)
          bad(
            `The aircraft hides the target from the TGP during ${n}, ${rel(L.masked[0])} to ${rel(L.masked[1])} after the release of #1: increase Orbit range.`,
            'orbit'
          );
        if (L.far > P.nm + 0.05)
          bad(
            `The target is ${L.far.toFixed(1)} NM from the TGP during ${n}: the ${P.name} lases to ${P.nm} NM${P.est ? ' (an estimate)' : ''}. Decrease Orbit range.`,
            'orbit'
          );
      });
      if (L1.high)
        bad(
          `Release alt. of #1 is ${fmt(Math.round(va.releaseAltitude + Math.max(0, A.elev)))} ft MSL: the laser of the ${P.name} does not fire above ${fmt(P.msl)} ft MSL.`,
          ...(g.who == 'lead' ? ['releaseAltitude'] : [])
        );
      if (g1) bad('LASER 1: ' + g1, 'orbit');
      if (g2) bad('LASER 2: ' + g2, 'orbit');
      if (cap)
        amb.push(
          `The aircraft hides the target of #${elemAc() + 1} from the TGP during the capture, ${rel(cap[0])} to ${rel(cap[1])} after the release of #1. Change Orbit range or Release alt. of #1.`
        );
      if (close && close.nm < 0.5)
        amb.push(
          `#1 and #${elemAc() + 1} are ${close.nm.toFixed(1)} NM apart at the same altitude, ${rel(close.t)} after the release of #1. Change Heading or Release alt. of #${elemAc() + 1}.`
        );
      return {
        q,
        t,
        E,
        L1,
        L2,
        cap,
        P,
        A,
        B,
        f1,
        f2,
        code1,
        code2,
        close,
        gps: [gp1, gp2],
        lz2,
        ck: { red, amb, flags },
      };
    } finally {
      DEADIN = false;
    }
  }
  // the target of the deadeye: the next target steerpoint of the flight plan after the one of the lead (a second TGT STPT), else the same (user)
  function deadTarget() {
    const m = st.inMode,
      g = grpOf(m),
      leadT = g.who == 'lead' ? st.tgt : st.fls && st.fls.tgt;
    const c = gather(),
      L = c.T.find(x => x.v === leadT) || c.t,
      act = L && L.act,
      nx = act != null ? c.T.filter(x => x.act === act && x.stpt > L.stpt)[0] : null,
      v = nx ? nx.v : L ? L.v : leadT,
      // the element comes in 90° to the left of the lead: its arc with the target on the left ends there (the preview approved 2026-12-30)
      hL = g.who == 'lead' ? st.level.heading : st.fls && st.fls.p && st.fls.p.heading,
      hE = isFinite(+hL) ? Math.round(norm(+hL - 90)) || 360 : null;
    if (g.who == 'elem') {
      st.tgt = v;
      if (hE) st.level.heading = hE;
      g.mir = false;
    } else {
      if (!g.elem || g.mir) g.elem = mirrorOf(m, snapOf(m));
      g.mir = false;
      g.elem.tgt = v;
      if (hE && g.elem.p) g.elem.p.heading = hE;
    }
  }
  const ddEm = (f, v) => (f == 'orbit' ? (+v).toFixed(1) + ' NM' : Math.round(v) + ' s');
  function deadCard() {
    if (!deadOn()) return '';
    const q = deadOf(),
      lead = grpOf('level').who == 'lead',
      e = '#' + (elemAc() + 1),
      row = (f, l) =>
        `<div class="slr"><label>${l}</label><input type="range" min="${DEAD_LIMITS[f][0]}" max="${DEAD_LIMITS[f][1]}" step="${DEAD_LIMITS[f][2]}" value="${q[f]}" data-dd="${f}"><em data-ddem="${f}">${ddEm(f, q[f])}</em></div>`;
    return `<div class="wcard wdd${APPEAR.dd ? '' : ' wnew'}"><h3>Deadeye</h3>${lead ? row('orbit', 'Orbit range') : ''}${row('spacing', 'Spacing')}${row('capture', 'Capture time')}<p class="hint wnote">${
      lead
        ? 'After the release turn left 90°. Then orbit the target with the target on the right, at the release altitude. Orbit range is the distance to the target. '
        : `Set LASER ARM to OFF. Arc with the target at 9 o'clock. Turn in when #1 calls "captured". `
    }Spacing: from the release of #1 to the release of ${e}. Capture time: #1 sets the code of ${e} and finds its target.</p></div>`;
  }
  function deadWire(root, upd) {
    root.querySelectorAll('input[data-dd]').forEach(x => {
      x.oninput = () => {
        const q = deadOf();
        q[x.dataset.dd] = +x.value;
        const em = root.querySelector(`[data-ddem="${x.dataset.dd}"]`);
        if (em) em.innerHTML = ddEm(x.dataset.dd, q[x.dataset.dd]);
        upd();
      };
    });
  }
  // the clock of a time of the pair (s from the release of #1), from the time on target of the lead in the flight plan
  const deadClock = (Z, s) =>
    Z.A.tot != null ? hms(Z.A.tot + (s - Z.f1) * 1000) : (s >= 0 ? '+' : '') + Math.round(s) + ' s';
  // the drawing of the lead: its egress is the turn, the join and the orbit to LASER 2 off; the two lasers in red
  function deadDraw(r, Z) {
    const D = r.draw;
    if (!D) return;
    const pts = (a, b) => {
      const o = [];
      for (let s = a; s <= b + 1e-6; s += 1) o.push(Z.E.path(s));
      return o;
    };
    D.segs = [
      ...D.segs.filter(z => z[0] != 'egress'),
      ['egress', pts(0, Z.t.off2)],
      ['lase', pts(Z.t.on1, Z.t.off1)],
      ['lase', pts(Z.t.on2, Z.t.off2)],
    ];
    D.marks = [
      ...D.marks.filter(m => !/^OA2/.test(m[1])),
      [Z.E.path(Z.t.on1), 'LASER 1', '#f43f5e', ''],
      [Z.E.path(Z.t.on2), 'LASER 2', '#f43f5e', ''],
    ];
    D.arrows = [];
  }
  // LEVEL (1.5.0-beta.91, user): the own laser of a level attack, from LASER ON to LASER OFF (core/buddylase.js laseTimes), the aircraft on its turn
  // away (core/level.js ownLaser). null: no laser bomb, a buddy lasing, or no TGP (lzCheck says it)
  function levelLaser(noAsk) {
    const kind = lzKind();
    if (!kind || kind == 'mav' || laseSplit() || !res || res.error || !res.release) return null;
    const a = acOf();
    if (tgpOf(a) === false) return null;
    const v = res.v,
      t = laseTimes({ kind, start: lzStart(), fall: v.tofStick || v.timeOfFall || 0 }),
      path = levelPath(res.release, v.attackHeading, v),
      pod = ((deps.loadout && deps.loadout(a)) || []).find(w => isTgp(w.name)),
      P = podLimits(pod && pod.name),
      elev = tgtElv(),
      fall = v.tofStick || v.timeOfFall || 0;
    // the automatic laser of the own bombs stops 2 s after the expected impact (TO 2.6.1.4.5): not the margin of a laser fired by hand
    t.off = fall + 2;
    t.hold = t.off - t.on;
    const o = ownLaser({
      path,
      T: res.target,
      alt: v.releaseAltitude,
      on: t.on,
      off: t.off,
      mask: maskOf(),
      pod: P,
      elev,
    });
    // the ground between the aircraft and the target while it lases (1.5.0-beta.92)
    const gp = laseLos({ at: s => path(t.on + s) }, res.target, v.releaseAltitude, t.hold);
    return {
      ...o,
      t,
      pod: P,
      kind,
      elev,
      fall,
      gp,
      ground: laseGround(gp, 'raise Release alt. or change the egress turn.', noAsk),
    };
  }
  // the red and yellow lines of a level attack: the own laser (levelLaser), the WEZ of the SAM PPTs of the DTC on the path (with the miles inside)
  function levelChecks(ol) {
    const flags = {},
      red = [],
      amb = [],
      bad = (t, ...k) => {
        red.push(t);
        k.forEach(x => flags[x] || (flags[x] = t));
      },
      v = res.v,
      rel = s => (s < 0 ? Math.round(-s) + ' s before' : Math.round(s) + ' s after');
    if (ol) {
      if (ol.masked)
        bad(
          `The aircraft hides the target from the TGP from ${rel(ol.masked[0])} to ${rel(ol.masked[1])} the release: change Turn, Turn angle or Turn G.`,
          'egressAngle',
          'turnG'
        );
      if (ol.far > ol.pod.nm + 0.05)
        bad(
          `The target is ${ol.far.toFixed(1)} NM from the TGP while it lases: the ${ol.pod.name} lases to ${ol.pod.nm} NM${ol.pod.est ? ' (an estimate)' : ''}. Lower Release alt.`,
          'releaseAltitude'
        );
      if (ol.ground) bad(ol.ground, 'releaseAltitude');
      if (ol.high)
        bad(
          `Release alt. is ${fmt(Math.round(v.releaseAltitude + Math.max(0, ol.elev || 0)))} ft MSL: the laser of the ${ol.pod.name} does not fire above ${fmt(ol.pod.msl)} ft MSL.`,
          'releaseAltitude'
        );
    }
    // the SAM PPTs: the path from the VRP to the end of the egress, at the release altitude
    const D = res.draw,
      line = D ? D.segs.filter(z => z[0] == 'ingress' || z[0] == 'egress').flatMap(z => z[1]) : [],
      msl = v.releaseAltitude + (tgtElv() || 0);
    ctx.TA.filter(x => String(x.v).startsWith('ppt:') && x.ringFt > 0).forEach(x => {
      const a = samAlt(x);
      if (a && (msl < a.min || msl > a.max)) return;
      let inside = 0;
      for (let i = 1; i < line.length; i++) {
        const p = line[i - 1],
          q = line[i],
          L = dist(p, q),
          n = Math.max(1, Math.ceil(L / 600));
        for (let j = 0; j < n; j++) {
          const f = (j + 0.5) / n;
          if (dist({ n: p.n + (q.n - p.n) * f, e: p.e + (q.e - p.e) * f }, x) < x.ringFt) inside += L / n;
        }
      }
      if (inside > 0) amb.push(`The path is ${(inside / FT_NM).toFixed(1)} NM inside the WEZ of ${x.label}.`);
    });
    return { flags, red, amb: amb.slice(0, 3) };
  }
  // the Laser section written by Apply
  function lzWrite() {
    if (!lzKind() || !deps.lines().some(l => l.s == 'Laser')) return [];
    lzSync();
    const V = [lasing() ? laseCode(laseFor()) : st.lz.tgp, st.lz.lst, lzStart()]; // read before the first write
    ['LaserTGP', 'LaserLST', 'LaserST'].forEach((k, i) => wr('Laser', k, V[i]));
    return ['LaserTGP', 'LaserLST', 'LaserST'];
  }
  // buddy lasing: the code of the weapons of aircraft k of the lead's pair (the CONF-LSR of the datacard), else the TGP code of the page. #3 lases for #1 and
  // #4 for #2; in a two-ship #2 lases for #1 (user, 2026-12-30)
  const laseFor = () => {
    const s = seatInfo();
    return s.size > 2 && s.n == 3 ? 1 : 0;
  };
  const laseCode = k => {
    const c = deps.codeOf ? deps.codeOf(k) : null;
    return codeOk(c) ? +c : st.lz.tgp;
  };
  // the laser on the cards (1.5.0-beta.87): the TGP code, the LST code and the start time; the JTAC when nobody in the flight has a TGP
  const lzCard = () => {
    const lk = lzKind();
    if (!lk) return '';
    lzSync();
    if (laseSplit()) return 'by #' + (lzAc() + 1) + ' (buddy) · code ' + laseCode(0);
    if (DZ && st.mode == 'level')
      return deadLead()
        ? `TGP ${DZ.code1}, then ${DZ.code2} · ${lzStart()} s before impact`
        : 'by #1 (deadeye) · code ' + DZ.code2 + ' · LASER ARM OFF';
    if (lzCheck().level == 'yellow') return 'JTAC laser (radio menu 5), the code of the weapons';
    return (
      'TGP ' +
      st.lz.tgp +
      (lk == 'mav' ? '' : ' · LST ' + st.lz.lst) +
      (lk == 'ljdam' ? ' · receiver AFTER' : lk == 'mav' ? '' : ' · on ' + lzStart() + ' s before the impact')
    );
  };
  // the same, short, for the column of the weapon of the Smart cards (1.5.0-beta.88: at the start of the last line it cut the offsets and the egress)
  const lzShort = () => {
    const lk = lzKind();
    if (!lk) return '';
    lzSync();
    if (laseSplit()) return 'LASER BY #' + (lzAc() + 1) + ' · CODE ' + laseCode(0);
    if (DZ && st.mode == 'level')
      return deadLead() ? 'LASER ' + DZ.code1 + ' → ' + DZ.code2 : 'LASER BY #1 · ' + DZ.code2;
    if (lzCheck().level == 'yellow') return 'JTAC LASER (MENU 5)';
    return (
      'LASER ' +
      st.lz.tgp +
      (lk != 'mav' && st.lz.lst != st.lz.tgp ? ' LST ' + st.lz.lst : '') +
      (lk == 'ljdam' ? ' · RX AFTER' : lk == 'mav' ? '' : ' · ON ' + lzStart() + ' s')
    );
  };
  // the Maverick boresight is the handoff with the TGP (user, 2026-12-29): no TGP in the loadout, no boresight
  const bsNoTgp = () => !!mav() && tgpOf(acOf()) === false;
  // a change of the element's own values ends its mirror
  const own = () => {
    const m = st.inMode;
    if (!ATK.includes(m)) return;
    const g = grpOf(m);
    if (g.who == 'elem' && g.mir) {
      g.mir = false;
      const b = deps.root.querySelector('[data-mir]');
      if (b) b.classList.remove('on');
    }
  };
  const lim = f =>
    (st.mode == 'toss' && st.mat.on && f == 'ingressAltitude' ? [50, 50000, 250] : null) ||
    (st.mode == 'hadb'
      ? HADB_LIMITS[f]
      : st.mode == 'toss'
        ? TOSS_LIMITS[f]
        : st.mode == 'level'
          ? LEVEL_LIMITS[f]
          : st.mode == 'strike'
            ? SK_LIMITS[f]
            : null) ||
    LIMITS[f];
  const exists = (s, k) => deps.lines().some(l => l.s == s && l.k === k);

  // BMS Threat Guide: launch altitude floor and typical engagement ceiling (ft) of the SAMs, by the PPT name written in the DTC
  const SAMALT = {
    sa2: [300, 73000],
    sa3: [150, 45000],
    sa4: [300, 60000],
    sa5: [1000, 123000],
    sa6: [550, 36000],
    sa8: [80, 16000],
    sa9: [50, 14500],
    10: [60, 123000],
    11: [180, 54000],
    12: [100, 100000],
    13: [30, 12000],
    15: [35, 20000],
    17: [140, 81000],
    19: [50, 10200],
    20: [125, 150000],
    hwk: [200, 44000],
    mnp: [50, 10000],
    zsu: [0, 10000],
    aaa: [0, 10000],
    sky: [0, 10000],
  };
  const samAlt = p => {
    const q = p && SAMALT[String(p.pname || '').toLowerCase()];
    return q ? { min: q[0], max: q[1] } : null;
  };
  // everything the page needs from the DTC. On board the pull-up point and the OA rows hang on steerpoints 1-99 (not on the weapon targets),
  // so the target IS a steerpoint: the route (1-24), geo-line points (31-54), pre-planned threats (56-70) or precision targets (81-99).
  let FPL = []; // the flight plan of the campaign, as gather() last read it (the Maverick card reads its times at each frame)
  function gather() {
    const R = (deps.route() || []).filter(x => x.n >= 0 && x.n <= 23),
      P = deps.points && deps.points();
    const isSam = q => {
      const k = PPTL.findIndex(e => e[0].toLowerCase() == String(q.name || '').toLowerCase());
      return k >= 0 && k < 26;
    };
    const G = { prec: 'TGT STPT', sam: 'PPT SAM', route: 'Flight plan', oth: 'PPT others', line: 'Lines' },
      T0 = [];
    const FP = (FPL = deps.fplan ? deps.fplan() : []); // the flight picked in the Datacard, as on the Map page and in the Steerpoints page; without one the route points saved in the file (target_N = STPT N + 1)
    if (FP.length)
      FP.filter(w => w.n <= 24).forEach(w =>
        T0.push({
          v: 'r:' + w.n,
          label: 'STPT ' + w.n,
          group: G.route,
          n: w.y * FT_KM,
          e: w.x * FT_KM,
          name: 'STPT ' + w.n,
          stpt: w.n,
          act: w.act, // the action of the steerpoint in the campaign (the first task steerpoint is the target to start with)
        })
      );
    else
      R.filter(z => +z.x || +z.y).forEach(z =>
        T0.push({
          v: 'r:' + (z.n + 1),
          label: 'STPT ' + (z.n + 1),
          group: G.route,
          n: +z.x,
          e: +z.y,
          name: 'STPT ' + (z.n + 1),
          stpt: z.n + 1,
        })
      );
    if (P)
      for (const g of ['line', 'ppt', 'prec'])
        (P[g] || [])
          .filter(q => !q.empty)
          .forEach(q =>
            T0.push({
              v: g + ':' + q.slot,
              label: 'STPT ' + q.stpt + (q.name ? ' · ' + q.name : ''),
              group: g == 'prec' ? G.prec : g == 'line' ? G.line : isSam(q) ? G.sam : G.oth,
              n: q.y * FT_KM,
              e: q.x * FT_KM,
              name: q.name || 'STPT ' + q.stpt,
              pname: q.name,
              stpt: q.stpt,
              ringFt: g == 'ppt' ? (q.rngNm || 0) * FT_NM : 0,
            })
          );
    const order = [G.prec, G.sam, G.route, G.oth, G.line],
      TA = order.flatMap(g => T0.filter(x => x.group == g));
    // DTC entry: the game loads the pull-up point and the OA rows only on the route steerpoints 1-24 (25 is the bullseye); Manual entry: any steerpoint 1-99, typed in the DED
    const TR = TA.filter(x => x.group == G.route && x.stpt >= 1 && x.stpt <= 24),
      T = st.src == 'man' || !TR.length ? TA : TR; // no route steerpoint at all: every point stays choosable, with a red warning
    // the target: the one chosen, else the first steerpoint of an action of the flight plan (not a take-off, a landing or a plain waypoint), else the first
    const t = T.find(x => x.v === st.tgt) || T.find(x => x.act != null && !BASIC.includes(x.act)) || T[0] || null,
      tPos = t ? { n: t.n, e: t.e } : null;
    const RL = [{ v: 'tgt', label: 'Target itself', group: '' }, ...TA.map(x => ({ ...x, pos: { n: x.n, e: x.e } }))],
      pick = RL.find(x => x.v === st.refPt) || RL[0];
    const vipPos = pick && pick.pos ? pick.pos : tPos;
    return {
      T,
      TA,
      R,
      RL,
      t,
      sp: t ? { n: t.stpt } : null,
      tPos,
      stPos: tPos,
      vipPos,
      ref: st.ref == 'vip' ? vipPos : tPos,
    };
  }

  // fuze: C1 (free-fall / GBU: two arming delays) or C2 (CBU: arming delay and burst altitude); values start from the DTC profile
  const FZ = {
    c1ad1: [0, 10, 0.05, 'C1_AD1'],
    c1ad2: [0, 10, 0.05, 'C1_AD2'],
    c2ad: [0, 10, 0.05, 'C2_AD'],
    c2ba: [100, 3000, 100, 'C2_BA'], // 3 000 ft at most (1.5.0-beta.83, user)
  };
  const fuzeInputs = () => {
    const f = st.fz;
    return f.mode == 'c2'
      ? { fuzeMode: 'c2', ad1: f.c2ad, burstAltitude: f.c2ba }
      : { fuzeMode: 'c1', ad1: f.c1ad1, ad2: f.c1ad2 };
  };
  const fzKey = k => 'Profile' + st.fz.prof + '_' + FZ[k][3];
  function fzLoad() {
    // the DTC keeps the delays in 1/100 s
    Object.keys(FZ).forEach(k => {
      const v = deps.G('FCC_AGB', fzKey(k), '');
      if (v !== '' && !isNaN(+v))
        st.fz[k] = k == 'c2ba' ? Math.max(FZ.c2ba[0], Math.min(FZ.c2ba[1], +v)) : Math.round(+v) / 100;
    });
    // fuze type (0 NSTL, 1 NOSE, 2 TAIL) and sub mode (7 CCIP, 8 CCRP) of the profile
    const ft = { 0: 'NSTL', 1: 'NOSE', 2: 'TAIL' }[+deps.G('FCC_AGB', 'Profile' + st.fz.prof + '_Fuze', '')],
      sb = { 7: 'CCIP', 8: 'CCRP' }[+deps.G('FCC_AGB', 'Profile' + st.fz.prof + '_Submode', '')];
    if (ft) st.fz.ftype = ft;
    if (sb) st.fz.sub = sb;
    st.fz.loaded = true;
  }
  // writes a value in the style already there (1/100 s delays and decimals are kept)
  // every write to the DTC goes through wr(): in a dry run (dry is a list) it is only noted, to know whether Apply would change anything
  let dry = null;
  const wr = (sec, key, v) => {
    if (dry) dry.push([sec, key, String(v)]);
    else {
      deps.S(sec, key, String(v));
      deps.changed(sec, key);
    }
  };
  function putAgb(key, n) {
    const old = deps.G('FCC_AGB', key, '');
    wr('FCC_AGB', key, String(old).includes('.') ? (+n).toFixed(6) : String(Math.round(n)));
  }
  function fzWrite() {
    // fuze delays and burst altitude of the profile, then the stick: pulses (stored minus one), spacing, single / pair, release angle (toss)
    const i = cur(),
      tell = [];
    Object.keys(FZ).forEach(k => {
      putAgb(fzKey(k), k == 'c2ba' ? st.fz[k] : st.fz[k] * 100);
      tell.push(fzKey(k));
    });
    const pk = x => 'Profile' + st.fz.prof + '_' + x;
    wr('FCC_AGB', pk('Fuze'), { NSTL: '0', NOSE: '1', TAIL: '2' }[st.fz.ftype] || '0');
    wr('FCC_AGB', pk('Submode'), st.fz.sub == 'CCIP' ? '7' : '8');
    tell.push(pk('Fuze'), pk('Submode'));
    putAgb(pk('Release_Pulse'), i.ripplePulses - 1);
    putAgb(pk('Release_Spacing'), i.stickSpacing);
    tell.push(pk('Release_Pulse'), pk('Release_Spacing'));
    wr('FCC_AGB', pk('SGL/PAIR'), i.releaseMode == 'pair' ? '1' : '0');
    tell.push(pk('SGL/PAIR'));
    if (st.mode == 'toss') {
      putAgb(pk('Release_Angle'), i.releaseAngle);
      tell.push(pk('Release_Angle'));
    }
    return tell;
  }

  // ---- THE GROUND UNDER THE ATTACK (core/terrclear.js, 1.5.0-beta.29): the path drawn (the approach, the attack, the escape where it is drawn) against
  // the terrain. The heights are read when the sliders rest, with the other points of the page (loadElev); the cards read them for each role (groundFill)
  const GRH = new Map(), // the key of a path -> {H, tH, A}: the heights of its points, of the target, of the ground past the target (the last few paths)
    GRL = new Map(); // the attack (mode, role, target) -> its last answer: kept on the page while the heights of a new path are read
  /** the points of the path of an attack, in the order flown, and what the line of the checks needs */
  function groundOf(r) {
    if (!r || r.error || !ATK.includes(st.mode) || !r.target || !r.v || !isFinite(r.v.attackHeading)) return null;
    const kind = st.mode,
      g = grpOf(kind),
      an = r.an,
      env = an && an.env,
      I = r.impacts || [];
    const plan =
      kind == 'popup'
        ? [
            ['ingress', [r.vrp, r.pup]],
            ...(r.firstArc ? [['ingress', r.firstArc]] : []), // the turn of a Type 1, after the PUP, at the ingress altitude
            ['climb', [r.climbStart, r.pdp]],
            ['pull', r.arc],
            ['dive', [r.map, r.release]],
          ]
        : ((r.draw && r.draw.segs) || []).filter(
            z => !['fall', 'ref', ...(kind == 'level' ? [] : ['egress'])].includes(z[0]) // Level: the turn away at the altitude of the release too (1.5.0-beta.92)
          );
    // the escape after the release, as the side view draws it (a bomb of the data)
    const escape =
      env && an.path && I.length
        ? an.path.filter(q => q.t <= an.window.to && q.x <= I[I.length - 1].d + env.out + 600).map(q => [q.x, q.alt])
        : null;
    const P = groundPoints({
      kind,
      T: r.target,
      attack: r.v.attackHeading,
      plan,
      side: (r.vert || popupSide(r)).segs,
      escape,
    });
    if (!P.length) return null;
    const T = r.target;
    // a Maverick (1.5.0-beta.83, user): the line of sight from the launch point to the target must clear the ground (a hill in front of the target
    // asks for a steeper dive). Points every 330 ft, up to LOS_END before the target (the ground at the target is the target's own); least clearance
    // 0 ft (ESTIMATED: the manuals give no margin for the line of sight)
    const rel = mav() ? r.release : null;
    if (rel && isFinite(rel.n) && isFinite(rel.e)) {
      const d = Math.hypot(T.n - rel.n, T.e - rel.e),
        h = +(r.v && (r.v.mAlt || r.v.releaseAltitude)) || 0,
        A = (r.v.attackHeading * Math.PI) / 180;
      for (let s = STEP_FT; s < d - LOS_END; s += STEP_FT) {
        const f = s / d;
        P.push({
          n: rel.n + (T.n - rel.n) * f,
          e: rel.e + (T.e - rel.e) * f,
          x: -(d - s) * Math.cos(Math.atan2(T.e - rel.e, T.n - rel.n) - A),
          alt: h * (1 - f),
          k: 'los',
          min: 0,
        });
      }
    }
    return {
      P,
      key: groundKey(P) + '|' + Math.round(T.n / 10) + ',' + Math.round(T.e / 10),
      ctx: kind + '|' + (g.split ? g.who : 'flight') + '|' + Math.round(T.n) + ',' + Math.round(T.e),
      kind,
      T,
      pup: r.pup,
      attack: r.v.attackHeading,
    };
  }
  // the ground past the target, for the drawings: 6 points, 500 ft apart, on the attack line
  const groundAfter = g => {
    const A = (g.attack * Math.PI) / 180;
    return [1, 2, 3, 4, 5, 6].map(k => ({ n: g.T.n + Math.cos(A) * 500 * k, e: g.T.e + Math.sin(A) * 500 * k }));
  };
  function keepGround(key, h) {
    GRH.delete(key);
    GRH.set(key, h);
    if (GRH.size > 8) GRH.delete(GRH.keys().next().value);
    return h;
  }
  const groundRes = (g, h) => {
    // the path (100 ft), and apart the line of sight of a Maverick (0 ft): both lines can show (1.5.0-beta.83)
    const c = groundClear(g.P, h.H, h.tH, undefined, p => p.k != 'los'),
      ls = g.P.some(p => p.k == 'los') ? groundClear(g.P, h.H, h.tH, undefined, p => p.k == 'los') : null;
    return { c, line: groundLine(c, g), los: groundLine(ls, g), P: g.P, H: h.H, A: h.A };
  };
  /** the answer for a path: from its heights when read, else the last answer of the same attack (null: none yet, or the terrain not known) */
  function groundNow(g) {
    if (!g) return null;
    const h = GRH.get(g.key);
    if (!h) return GRL.get(g.ctx) || null;
    const r = groundRes(g, h);
    GRL.delete(g.ctx);
    GRL.set(g.ctx, r);
    if (GRL.size > 12) GRL.delete(GRL.keys().next().value);
    return r;
  }
  // the slider that lifts the part of the path that is too low: the ingress and the climb go up with Ingress alt. (all of a TOSS); the pull-down, the
  // dive and the escape of a pop-up, and all of a HADB, with the release (the launch of a Maverick)
  const LOS_END = 500; // ft before the target where the line of sight check stops (ESTIMATED)
  const groundSl = k =>
    k == 'los'
      ? ['mAlt', 'Launch alt.'] // with a Maverick the dive angle comes from the launch altitude and range: a higher launch dives steeper
      : st.mode == 'toss' || (st.mode == 'popup' && (k == 'ingress' || k == 'climb'))
        ? ['ingressAltitude', 'Ingress alt.']
        : mav()
          ? ['mAlt', 'Launch alt.']
          : ['releaseAltitude', 'Release alt.'];
  /** the ground for the cards of the roles (each D.gp from atkData): the line on the three cards, the ground of the Smart side views */
  async function groundFill(L) {
    for (const D of L) {
      const g = D && D.gp;
      if (!g) continue;
      let h = GRH.get(g.key) || null;
      if (!h && deps.elev)
        try {
          const A = groundAfter(g),
            H = await deps.elev([g.T, ...g.P, ...A]);
          if (H && H.length == 1 + g.P.length + A.length)
            h = keepGround(g.key, { tH: H[0], H: H.slice(1, 1 + g.P.length), A: H.slice(1 + g.P.length) });
        } catch (e) {
          h = null;
        }
      const r = h ? groundRes(g, h) : null;
      if (D.sm) D.sm.gr = r && r.c ? r : null;
      if (r && r.line) {
        D.safety.unshift([r.line, '#d03030']);
        if (D.sm) D.sm.warn = r.line;
      }
    }
    return L;
  }
  /** the ground of a side view in ft above the target, from the points of the check: [[x, h]...] in the order of x (null: not known) */
  function groundSide(r) {
    if (!r || !r.c) return null;
    const e = r.c.elev,
      // the egress of Level is off the attack line: not in the side view
      t = r.P.map((p, i) => [p.x, Math.max(0, /** @type {number} */ (r.H[i])) - e]).filter(
        (_, i) => r.P[i].k != 'egress'
      );
    (r.A || []).forEach((h, i) => {
      if (has(h)) t.push([500 * (i + 1), Math.max(0, h) - e]);
    });
    return t.sort((a, b) => a[0] - b[0]);
  }

  // the points of an attack that become rows of the NAV OFFSETS, and the ground at each place read (1.5.0-beta.30)
  const elPts = r => {
      // a level release has no PUP (1.5.0-beta.91): only the points that exist
      const o = { tgt: r.target, oa: r.oa, vrp: r.vrp, pup: r.pup };
      Object.keys(o).forEach(k => o[k] || delete o[k]);
      return o;
    },
    plc = p => Math.round(p.n) + ',' + Math.round(p.e),
    ELP = new Map();
  const elKeep = (P, h) => {
    if (ELP.size > 400) ELP.clear();
    P.forEach((p, i) => ELP.set(plc(p), h[i]));
  };
  /** the ground at the points of the attack shown is read (both: of the two roles of a split flight): Apply and the cards write it. An Apply or a card just after
   * a slider had the heights of the points before; the card of the role not shown, and an Apply that changed the role, those of the other one */
  async function elevReady(both) {
    if (!deps.elev || !res || res.error) return;
    const P = Object.values(elPts(res)),
      g = ATK.includes(st.mode) && st.inMode === st.mode ? grpOf(st.mode) : null;
    if (both && g && g.split)
      P.push(
        ...(withGroup(g.who == 'lead' ? 'elem' : 'lead', () => (res && !res.error ? Object.values(elPts(res)) : [])) ||
          [])
      );
    const q = P.filter(p => p && isFinite(p.n) && isFinite(p.e) && !ELP.has(plc(p)));
    if (!q.length) return;
    try {
      const h = await deps.elev(q);
      if (h) elKeep(q, h);
    } catch (e) {
      /* not known: as without the BMS folder */
    }
  }
  // terrain elevation of the target and of the points that become NAV OFFSETS rows; latest request wins, the results are redrawn when they arrive
  function loadElev() {
    if (!deps.elev || !res || res.error) {
      el = null;
      elKey = '';
      return;
    }
    const P = elPts(res),
      ks = Object.keys(P),
      g = GP,
      key = ks.map(k => Math.round(P[k].n) + ',' + Math.round(P[k].e)).join('|') + '|' + (g ? g.key : '');
    if (key === elKey) return;
    if (key.split('|')[0] !== elKey.split('|')[0]) el = null;
    elKey = key;
    const tok = ++elTok;
    // asked when the points stop moving (a slider drawn at each frame asked the terrain, and drew the results again, at each step)
    clearTimeout(elT);
    elT = setTimeout(() => {
      if (tok === elTok) askElev(tok, ks, P, g);
    }, ELEV_WAIT);
  }
  const ELEV_WAIT = 150;
  let updRaf = 0;
  let elUsed = null; // the elevation of the target the checks were made with
  let elT = 0;
  function askElev(tok, ks, P, g) {
    // the points of the path in the same request, when their heights are not kept yet
    const gq = g && !GRH.has(g.key) ? [...g.P, ...groundAfter(g)] : [];
    Promise.resolve(deps.elev([...ks.map(k => P[k]), ...gq]))
      .then(h => {
        if (h)
          elKeep(
            ks.map(k => P[k]),
            h
          );
        if (tok !== elTok) return;
        el = h ? Object.fromEntries(ks.map((k, i) => [k, h[i]])) : null;
        if (gq.length && h && h.length == ks.length + gq.length)
          keepGround(g.key, {
            tH: h[0],
            H: h.slice(ks.length, ks.length + g.P.length),
            A: h.slice(ks.length + g.P.length),
          });
        // the checks (the cloud base over the target, the airspeed) count this elevation: made again when it is new (1.5.0-beta.27: they stayed at 0 ft)
        if (el && has(el.tgt) && Math.max(0, el.tgt) !== elUsed && ATK.includes(st.mode)) return draw(true);
        // the ground under the path: made again when its line changes (the slider red or not, the line of the checks)
        const gn = g && GP && g.key === GP.key ? groundNow(g) : null;
        if (gn && gn.line !== GRU && ATK.includes(st.mode)) return draw(true);
        const rv = deps.root.querySelector('#wpr');
        if (rv && res && !res.error) {
          rv.innerHTML = dcCard() + results();
          rv.querySelectorAll('.wpvs').forEach(e => {
            e.scrollLeft = e.scrollWidth;
          });
        }
      })
      .catch(() => {
        el = null;
      });
  }
  // cluster bomb damage data (BMS Bombdata folder; nothing without it)
  let BD = { ...D0.bfb },
    bdAsk = false;
  // the Bombdata file of the CBU: from the weapon of the loadout (1.5.0-beta.83, user: no Weapon line in the C2 fuze), CBU-87 without one
  const cbuName = () => {
    const s = bombSel(),
      n = s.cbu || (s.bomb && s.bomb.name) || '',
      d = cbuDatName(n);
    return d && BD[d] ? d : 'CBU-87';
  };
  // the JSOW-A (BLU-97 bomblets like the CBU-87): its EGEA is the burst altitude, the footprint of the CBU-87 file (ESTIMATED: no Bombdata file for the JSOW)
  const jsowA = () => {
    if (mav()) return false;
    const s = bombSel();
    return s.kind == 'iam' && /154A|JSOW-A/i.test((s.bomb && s.bomb.name) || '');
  };
  const cbuInfo = r => {
    if (jsowA()) {
      const d = BD['CBU-87'],
        f = d && cbuFootprint(d, +st.fz.egea || 700);
      return f ? { ...f, shortBy: 0, d, name: 'CBU-87' } : null;
    }
    const b = r.fuze.burst,
      name = cbuName(),
      d = BD[name] || BD['CBU-87'];
    if (!b || !d) return null;
    const f = cbuFootprint(d, b.alt);
    return f ? { ...f, shortBy: b.shortBy, d, name: BD[name] ? name : 'CBU-87' } : null;
  };
  function bombData() {
    if (bdAsk || !deps.bombs) return;
    bdAsk = true;
    Promise.resolve(deps.bombs())
      .then(m => {
        if (m && Object.keys(m).length) {
          BD = { ...D0.bfb, ...m };
          if (res && !res.error) draw(true);
        }
      })
      .catch(() => {});
  }
  const has = v => v !== null && v !== undefined && !isNaN(v);
  // (the two halves stay whole: over 10 000 ft the MSL goes under the AGL, it went out of the card before 1.5.0-beta.85)
  const msl = (agl, t) =>
    has(t) ? `<i class="nwr">${fmt(agl)} AGL ·</i> <i class="nwr">${fmt(agl + t)} MSL</i>` : fmt(agl) + ' AGL';

  // the bomb of the lethality model: from the loadout of the selected flight (the heaviest general-purpose bomb), or chosen by hand (500 / 1000 / 2000 lb class, or off)
  const BOMBS = [
    ['500', '500 lb class (MK-82)'],
    ['1000', '1000 lb class (MK-83, approximate)'],
    ['2000', '2000 lb class (MK-84)'],
    ['off', 'Not calculated'],
  ];
  function bombSel() {
    bombNorm();
    const mn = mav();
    if (mn) return { env: null, label: mn, loadout: true, msl: true };
    if (gun())
      return { env: null, label: gunName() || (rkt() ? 'Rockets' : 'Gun'), loadout: true, msl: true, gun: true };
    if (st.fz.mode == 'c2') {
      // C2: the burst of a cluster bomb; the WCMD keeps its kit (zone, azimuth)
      const L2 = deps.loadout ? deps.loadout(acOf()) : [],
        T2 = deps.bombTable && deps.bombTable(),
        b2 = String(st.bomb || 'auto'),
        c2 = loadBombs(L2, T2).find(e => e.kind == 'cbu' || e.kind == 'wcmd'),
        p2 = pickLoadBomb(L2, T2, b2.startsWith('ld:') ? b2.slice(3) : c2 ? c2.name : null);
      return {
        env: null,
        cbu: p2 ? p2.name : '', // the Bombdata file of the footprint comes from it (cbuName)
        label: p2 ? p2.name : 'Cluster bomb', // only the name (1.5.0-beta.82, user: no notes in the Weapon list nor on the cards)
        ...(p2 && p2.kind == 'wcmd' ? { kind: 'wcmd', bomb: p2.bomb, fallFn: fallFnFor(p2.bomb), loadout: true } : {}),
      };
    }
    const b = /^(msl:|gun|rkt)/.test(String(st.bomb || 'auto')) ? 'auto' : st.bomb || 'auto'; // a Maverick or the gun chosen on Pop-up: TOSS takes a bomb
    if (b == 'off') return { env: null, label: 'not calculated' };
    if (b != 'auto' && !b.startsWith('ld:'))
      return { env: envelope(+b), label: BOMBS.find(x => x[0] == b)[1], manual: true };
    const L = deps.loadout ? deps.loadout(acOf()) : [],
      p = pickLoadBomb(L, deps.bombTable && deps.bombTable(), b.startsWith('ld:') ? b.slice(3) : null),
      names = [...new Set(L.map(w => w.name).filter(n => n && !/^(AIM|AA-|R-\d|ALQ|AN\/|TANK|.*tank)/i.test(n)))];
    return p
      ? {
          env:
            (p.kind == 'ff' || p.kind == 'jdam') && fragClass(p.name) ? envelope((fragClass(p.name) || {}).lb) : null, // the JDAM of the 500 / 1000 / 2000 lb classes has the fragments of its class
          // only the name and the weight (1.5.0-beta.82, user): no "lethality not calculated" nor "the release zone is an estimate" in the Weapon
          // list and on the cards
          label: p.name + (p.lb ? ' (' + p.lb + ' lb)' : ''),
          loadout: true,
          skipped: p.skipped,
          guided: p.kind == 'jdam' || p.kind == 'iam' || isGuided(p.name),
          kind: p.kind,
          bomb: p.bomb,
          fallFn: p.kind == 'jdam' || p.kind == 'iam' || p.kind == 'wcmd' ? fallFnFor(p.bomb) : null,
          // the range model of a bomb of the loadout follows its name (beta.73): Snakeye / ballute high drag, the Durandal its own law, the others low drag
          drag: p.kind == 'ff' ? (isHighDrag(p.name) ? dragModelOf(p.name) : 'low_drag') : null,
        }
      : {
          env: null,
          label: 'no covered bomb in the loadout' + (names.length ? ' (' + names.slice(0, 4).join(', ') + ')' : ''),
        };
  }
  // the loadout against the weapon of the page (1.4.0-beta.72): the page stays usable for practice, the Weapon settings card turns orange and says why.
  // null when the loadout is not known (no campaign, no flight) or when it is enough; else a short text. Mode m (the TOSS tab asks for 'toss').
  // the release conditions of a JDAM, JSOW or SDB for the limits of its cue (core/bombs.js guidedBlank): level wings, the target on the nose
  const guidedOf = (sel, v, elev) => {
    if (!sel || !sel.fallFn || mav()) return null;
    const alt = +v.releaseAltitude || 0,
      spd = +v.releaseSpeed || 0,
      toss = st.mode == 'toss',
      pitch = toss ? +v.releaseAngle || 0 : -(+v.diveAngle || 0),
      g = toss
        ? sel.fallFn(alt, spd, -pitch, v.rangeModel, true, +v.zonePos || 0)
        : diveFall({ fallFn: sel.fallFn, releaseAltitude: alt, releaseSpeed: spd, diveAngle: +v.diveAngle || 0 });
    return {
      kind: sel.kind,
      loft: toss,
      s: {
        mach: machOf(spd, alt + elev),
        alt: alt + elev,
        agl: alt,
        tas: spd,
        pitch,
        bank: 0,
        bearing: 0,
        impactDeg: g ? g.angle : 90,
        impactFps: g && g.impactFps ? g.impactFps : spd * 1.68781,
        dive: !toss,
        tooClose: !!(g && g.tooClose),
        rMin: g && g.zone ? g.zone.rMin : 0, // the loft of a JDAM gives its own; the rest keeps the speed of the release
      },
    };
  };
  const isBomb = n => !!bombClass(n) || BOMB_RE.test(n);
  // JSOW and SDB are not made for a dive or a loft (TO 1F-16CMAM-34-1-1 4.2.9.8.3; user, 2026-12-24): the tabs are orange, the page stays usable
  // the high drag bombs of the loadout on the dive and loft pages (1.5.0-beta.75, user): a retarded bomb is not tossed; the BLU-107, BAP-100
  // and BetAB are released level at low altitude (BLU-107: TO 1F-16CMAM-34-1-1 4.2.13.1, 200-1 000 ft AGL); the page goes on, orange
  const hdText = (m, name) =>
    m == 'toss' && isHighDrag(name)
      ? 'High drag bombs are not tossed: practice only. Use Strike for a level release'
      : (m == 'popup' || m == 'hadb') && isRocket(name)
        ? `The ${name} is released level at low altitude: practice only. Use Strike`
        : '';
  const iamText = m =>
    'JSOW and SDB are not made for ' + (m == 'toss' ? 'a loft' : 'a dive over 30°') + ': practice only';
  // JSOW and SDB in Pop-up and HADB: orange only above 30 deg of dive, where the JIZ is blanked (TO 4.2.9.8.2; 1.5.0-beta.83, user); always in TOSS
  const iamOff = m => m == 'toss' || (m != 'level' && +(m == 'hadb' ? st.hadb : st.inp).diveAngle > 30); // Level: a kit is released level, never orange (1.5.0-beta.91)
  function loadCheck(m = st.mode) {
    const L = (deps.loadout && deps.loadout(acOf())) || [];
    if (!(deps.loadKnown ? deps.loadKnown() : L.length)) return null;
    const cnt = f => L.filter(w => f(w.name)).reduce((a, w) => a + (w.n || 1), 0),
      i = m == 'hadb' ? st.hadb : m == 'toss' ? st.toss : m == 'level' ? st.level : st.inp,
      mn = mavOf(m);
    if (gunOf(m)) return null; // the gun is always there
    if (mn) {
      const n = cnt(x => x == mn),
        want = +(i.mN || 1);
      if (!n) return mn + ' not in the loadout: practice only';
      return n < want ? want + ' missiles set, ' + n + ' in the loadout' : null;
    }
    const b = String(st.bomb || 'auto'),
      ld = b == 'auto' || b.startsWith('ld:'),
      p = pickLoadBomb(L, deps.bombTable && deps.bombTable(), b.startsWith('ld:') ? b.slice(3) : null),
      cls = /^\d+$/.test(b) ? +b : 0,
      n = cls
        ? cnt(x => (bombClass(x) || {}).lb == cls)
        : ld && p && st.fz.mode != 'c2'
          ? cnt(x => x == p.name)
          : cnt(isBomb);
    if (!n) return (cls ? 'No ' + cls + ' lb class bomb' : 'No bomb') + ' in the loadout: practice only';
    if (ld && p && p.kind == 'iam' && st.fz.mode != 'c2' && iamOff(m)) return iamText(m);
    if (ld && p && hdText(m, p.name)) return hdText(m, p.name);
    const want = (+i.ripplePulses || 1) * (i.releaseMode == 'pair' ? 2 : 1);
    return want > n ? want + ' bombs set, ' + n + ' in the loadout' : null;
  }
  // the warning on the page: the Weapon settings card, and the tabs (tabWarn)
  function loadWarn() {
    const root = deps.root,
      w = loadCheck(),
      c = root.querySelector('[data-wload]');
    if (c) {
      c.hidden = !w;
      c.textContent = w || '';
      c.closest('.wcard').classList.toggle('wlow', !!w);
    }
    const at = root.querySelector('[data-atk]');
    if (at) at.classList.toggle('warn', atkWarn());
    root.querySelectorAll(TABSEL).forEach(b => {
      const w = tabWarn(b.dataset.mode);
      if (b.title === w && b.classList.contains('warn') === !!w) return;
      b.classList.toggle('warn', !!w);
      b.title = w;
    });
  }
  // the warnings of Interdiction and CAS come from the plans of those pages (the units of the campaign): made once each time the panel of this page is built,
  // not at each step of a slider
  const TW = new Map();
  // a tab orange (still usable): TOSS with no bomb in the loadout; HARM and TASMO when the flight flies another mission (1.4.0-beta.73)
  function tabWarn(k) {
    if (k == 'int' || k == 'cas') {
      if (!TW.has(k)) TW.set(k, tabWarnOf(k));
      return TW.get(k);
    }
    return tabWarnOf(k);
  }
  function tabWarnOf(k) {
    if (
      ATK.includes(k) &&
      /^(auto|ld:)/.test(String(st.bomb || 'auto')) &&
      !mavOf(k) &&
      st.fz.mode != 'c2' &&
      bombSel().kind == 'iam' &&
      iamOff(k)
    )
      return iamText(k) + '.';
    if (ATK.includes(k) && /^(auto|ld:)/.test(String(st.bomb || 'auto')) && !mavOf(k) && !gunOf(k)) {
      const L = (deps.loadout && deps.loadout(acOf())) || [],
        b = String(st.bomb || 'auto'),
        p = pickLoadBomb(L, deps.bombTable && deps.bombTable(), b.startsWith('ld:') ? b.slice(3) : null),
        t = p ? hdText(k, p.name) : '';
      if (t) return t + '.';
    }
    if (k == 'toss' || k == 'level') {
      const tw = loadCheck(k);
      return tw && /^No /.test(tw) ? 'No bomb in the loadout: practice only.' : '';
    }
    if (k == 'strike') {
      if (deps.misFit && !deps.misFit('strike')) return 'The flight is not a Strike flight.';
      // from another page (1.5.0-beta.103, user: the tab stayed orange until it was pressed): the target of now, and its airbase read here too
      const c0 = ctx;
      try {
        if (st.mode != 'strike') {
          ctx = gather();
          if (skWeapon(0)) skLoad();
        }
        const b = skBlock();
        return b && !b.busy ? b.tab : '';
      } finally {
        ctx = c0;
      }
    }
    if ((k == 'harm' || k == 'tasmo') && deps.misFit && !deps.misFit(k))
      return k == 'harm' ? 'The flight is not a SEAD or DEAD flight.' : 'The flight is not a TASMO flight.';
    // Interdiction: orange when the flight is not an AI, BAI or SCAR flight, or has no A-G weapon (1.4.0-beta.86)
    if (k == 'int') {
      if (deps.misFit && !deps.misFit('int')) return 'The flight is not an AI, BAI or SCAR flight.';
      const c = deps.int && deps.int.usable && deps.int.usable() ? deps.int.plan() : null;
      if (c && c.checks && c.checks.some(x => x[1] == 'y' && /^No A-G/.test(x[0])))
        return 'No A-G weapon in the loadout.';
    }
    // CAS: the page is for a Pre-Plan CAS flight without a JTAC (user, 1.5.0-beta.4); orange for the other flights, still usable
    if (k == 'cas') {
      if (deps.misFit && !deps.misFit('cas')) return 'The flight is not a CAS flight.';
      const w = deps.cas && deps.cas.warn ? deps.cas.warn() : '';
      if (w) return w;
    }
    return '';
  }
  const guided = () => st.fz.mode == 'c1' && !!bombSel().guided; // a guided bomb of the loadout: the C1 arming delays are not set here
  const guidedNote = () =>
    'Guided bomb (JDAM, JSOW, SDB): set its arming delay by hand on the SMS CNTL page, PROF 1-4. The fall here is ' +
    (jdamSel() ? 'an estimate.' : 'an estimated glide.');
  const fzKeys = () => (st.fz.mode == 'c2' ? ['c2ad'] : ['c1ad1', 'c1ad2']);
  // the Mavericks of the load of the aircraft (Pop-up and HADB): [{name, n}]
  const mavsOf = () =>
    st.mode == 'popup' || st.mode == 'hadb'
      ? ((deps.loadout && deps.loadout(acOf())) || []).filter(w => isMav(w.name))
      : [];
  // the Gun and Rockets lines (1.5.0-beta.77, user): the gun of the flight and the rockets of its loadout, not every gun and rocket of the WCD; a
  // choice made before stays in the list
  const gunRktOpts = () => {
    const L = (deps.loadout && deps.loadout(acOf())) || [],
      RT = new Set(((deps.rocketTable && deps.rocketTable()) || []).map(r => r.name)),
      g = deps.flightGun ? deps.flightGun(acOf()) : '',
      cur = String(st.bomb),
      G = [...(g ? [g] : []), ...(cur.startsWith('gun:') && cur.slice(4) != g ? [cur.slice(4)] : [])],
      R = [...L.filter(w => RT.has(w.name)).map(w => w.name)];
    if (cur.startsWith('rkt:') && !R.includes(cur.slice(4))) R.push(cur.slice(4));
    const o = (pre, nm) =>
      `<option value="${pre}:${esc(nm)}"${cur == pre + ':' + nm ? ' selected' : ''}>${esc(nm)}</option>`;
    return (
      (G.length ? `<optgroup label="Gun">${G.map(n => o('gun', n)).join('')}</optgroup>` : '') +
      (R.length ? `<optgroup label="Rockets">${R.map(n => o('rkt', n)).join('')}</optgroup>` : '')
    );
  };
  const bombOpts = () => {
    bombNorm();
    const M = mavsOf(),
      cur0 = mav();
    // Auto first, then the Mavericks of the load, then the bombs (1.4.0-beta.70: the Mavericks under Auto)
    const bombs = `<optgroup label="Bombs">${BOMBS.map(([v, l]) => `<option value="${v}"${st.bomb == v ? ' selected' : ''}>${l}</option>`).join('')}</optgroup>`;
    const auto = (st.bomb || 'auto') == 'auto';
    // more than one bomb in the loadout: one line for each (user, 2026-12-24); the first line (value auto) is the Maverick, else the heaviest. No "Auto ·"
    // in front of the names (1.5.0-beta.82, user)
    const LB = loadBombs((deps.loadout && deps.loadout(acOf())) || [], deps.bombTable && deps.bombTable()),
      ldOpts =
        // one line for each bomb: two bombs or more, or one bomb beside a Maverick or rockets (Auto is then the other weapon; 1.5.0-beta.83: with no bomb
        // class in the list, the bomb had no line)
        LB.length > 1 || (LB.length && (M.length || cur0 || autoArm()))
          ? `<optgroup label="Loadout">${LB.map(e => `<option value="ld:${esc(e.name)}"${st.bomb == 'ld:' + e.name ? ' selected' : ''}>${esc(e.name)}${e.lb ? ' (' + e.lb + ' lb)' : ''} × ${e.n}</option>`).join('')}</optgroup>`
          : '';
    // the name of the first line: the weapon that Auto takes, also while another one is chosen (1.5.0-beta.103, user: it had the name of the gun)
    const aa = armOfLoad(),
      hv = pickLoadBomb((deps.loadout && deps.loadout(acOf())) || [], deps.bombTable && deps.bombTable(), null),
      autoName = () =>
        auto
          ? bombSel().label
          : M.length
            ? M[0].name
            : hv
              ? hv.name + (hv.lb ? ' (' + hv.lb + ' lb)' : '')
              : 'From the loadout';
    return `<option value="auto"${auto || (String(st.bomb).startsWith('msl:') && !cur0) ? ' selected' : ''}>${esc(aa && (st.mode == 'popup' || st.mode == 'hadb') ? aa.slice(4) : auto && cur0 ? cur0 : autoName())}</option>${
      M.length || cur0
        ? `<optgroup label="Maverick">${[...M.map(w => w.name), ...(cur0 && !M.some(w => w.name == cur0) ? [cur0] : [])]
            .map(
              nm =>
                `<option value="msl:${esc(nm)}"${!auto && cur0 == nm ? ' selected' : ''}>${esc(nm)}${(M.find(w => w.name == nm) || {}).n ? ' × ' + M.find(w => w.name == nm).n : ''}</option>`
            )
            .join('')}</optgroup>`
        : ''
    }${st.mode == 'popup' || st.mode == 'hadb' ? gunRktOpts() : ''}${ldOpts}${armsInLoad() ? '' : bombs}`;
  };
  // the shared egress (visual): the element goes out to the egress point of the lead (its OA2 Egress: the egress heading and range from the lead's
  // release), on the heading from its own release; the lead's egress altitude, or 1 000 ft above it
  function shareEgress(m) {
    const L = st.fls;
    if (!L) return;
    const keep = snapOf(m),
      relOf = r => r.release || r.vrp;
    let P = null,
      lp = null,
      lh = null;
    try {
      putSnap(m, L);
      const c = gather();
      if (c.t && c.ref) {
        const r = ENG(m)(c.tPos, c.ref, engIn(m, { ...st[PK(m)], ...fuzeInputs() }));
        if (r && !r.error && relOf(r)) {
          lp = { ...st[PK(m)] };
          lh = r.v.egressHeading;
          // the egress point of the lead: its OA2 along its flown egress (1.5.0-beta.98), else on its egress heading
          P = r.egress ? r.egress.oa2 : project(relOf(r), r.v.egressHeading, lp.egressRange);
        }
      }
    } catch (e) {
      P = null;
    } finally {
      putSnap(m, keep);
    }
    if (!P || !isFinite(P.n) || !isFinite(P.e)) return;
    const c = gather();
    if (!c.t || !c.ref) return;
    const me = st[PK(m)],
      r = ENG(m)(c.tPos, c.ref, engIn(m, { ...me, ...fuzeInputs() }));
    if (!r || r.error || !relOf(r)) return;
    // the turn of the element goes onto the egress heading of the lead (Level 1.5.0-beta.92; Pop-up, HADB and TOSS turn as Level since 1.5.0-beta.98)
    const gf = m == 'level' ? 'turnG' : 'egressG',
      a = ((((norm(lh) - norm(r.v.attackHeading)) % 360) + 540) % 360) - 180;
    Object.assign(me, {
      egressSide: Math.abs(a) > 179 ? lp.egressSide : a < 0 ? 'left' : 'right',
      egressAngle: Math.round(Math.abs(a)),
      [gf]: lp[gf],
      egressRange: lp.egressRange,
      oa2Mode: lp.oa2Mode,
      egressTo: { n: P.n, e: P.e }, // OA2 of the element on the egress point of the lead: the visual rejoin
      ...(lp.egressAltitude !== undefined ? { egressAltitude: lp.egressAltitude } : {}),
    });
  }
  // a toss without a turn before the line-up (angle off 0) is flown in formation: the split is the egress only, the element's attack is the lead's
  const EGF = ['egressRange', 'egressSide', 'egressAngle', 'egressG', 'egressAltitude', 'oa2Mode'];
  const tossForm = () => {
    const g = grpOf('toss'),
      L = g.who == 'elem' ? st.fls : snapOf('toss');
    return !!L && !(+L.p.angleOff > 0);
  };
  function formElem() {
    const L = st.fls;
    if (!L) return;
    const me = st.toss;
    Object.keys(L.p).forEach(k => {
      if (!EGF.includes(k)) me[k] = clone(L.p[k]);
    });
    SHARED.forEach(k => {
      if (L[k] !== undefined) st[k] = clone(L[k]);
    });
  }
  // the Misdata of the missiles (deps.mis): loaded once, the page drawn again when it comes
  let MIS;
  const misTab = () => {
    if (MIS === undefined && deps.mis) {
      MIS = null;
      Promise.resolve(deps.mis())
        .then(t => {
          MIS = t || null;
          if (MIS && mav()) draw(true);
        })
        .catch(() => {});
    }
    return MIS;
  };
  function compute(noElev) {
    sync();
    if (ATK.includes(st.mode) && st.inMode === st.mode) {
      const g = grpOf(st.mode);
      if (g.split && g.who == 'elem' && !g.inLase && st.mode == 'toss' && tossForm()) formElem();
      if (g.split && g.who == 'elem' && !g.inLase && g.egr == 'shared') shareEgress(st.mode);
      else if (cur().egressTo) delete cur().egressTo; // its own egress again
    }
    if (!st.fz.loaded) fzLoad();
    if (st.mode == 'strike') {
      // A-G > Strike: no attack engine, its own calculation (core/rwyatk.js)
      FFC = null;
      ctx = gather();
      res = null;
      GP = null;
      GRU = '';
      AGC = { flags: {}, list: [] };
      skTarget();
      if (!noElev) skElev();
      return;
    }
    FFC = null;
    ctx = gather();
    res = null;
    GP = null;
    GRU = '';
    if (!ctx.t || !ctx.ref) return;
    const eng = ENG(st.mode);
    res = eng(ctx.tPos, ctx.ref, engIn(st.mode, { ...cur(), ...fuzeInputs(), ...deadIn() }));
    if (st.mode == 'toss' && st.mat.on && res && !res.error) {
      // MAT: the toss against the WEZ of a PPT
      const P = ctx.TA.filter(x => x.ringFt > 0 && x.pname !== undefined && x.v.startsWith('ppt:')),
        p = P.find(x => x.v === st.mat.ppt) || P[0];
      const d = samAlt(p);
      if (p && d && !st.mat.man && st.mat.auto !== p.v) {
        st.mat.auto = p.v;
        st.mat.samMax = d.max;
        st.mat.samMin = d.min;
        if (st.toss.ingressAltitude < d.max) st.toss.ingressAltitude = Math.min(50000, d.max + 1000);
        res = eng(ctx.tPos, ctx.ref, { ...cur(), ...fuzeInputs() });
      }
      res.mat = p
        ? {
            ...matCheck(
              res,
              { n: p.n, e: p.e, ringFt: p.ringFt },
              { max: st.mat.samMax, min: Math.min(st.mat.samMin, st.mat.samMax) }
            ),
            name: p.label,
            pos: { n: p.n, e: p.e },
          }
        : { missing: true };
    }
    if (res && !res.error) {
      const sel = bombSel(),
        keys = fzKeys();
      res.an = analyse(res, sel.env, (sel.guided && st.fz.mode == 'c1') || sel.msl ? [] : keys.map(k => st.fz[k]));
      res.an.sel = sel;
      // the ground under the path (1.5.0-beta.29): its heights when read, else the last answer of this attack while the new path is read
      GP = groundOf(res);
      const gr = groundNow(GP),
        gs = gr && gr.line && gr.c.low.k != 'los' ? groundSl(gr.c.low.k) : null;
      GRU = gs ? gr.line : '';
      // the rules of the manuals (pop-up speed, rack interval, ceiling, the ground): their sliders red with the others, their lines over the results
      AGC = ATK.includes(st.mode)
        ? agChecks({
            mode: st.mode,
            v: { ...(res.v || {}), ...cur(), ...(wpn() ? { ripplePulses: 1, stickSpacing: 0 } : {}) },
            gun: gun(),
            rocket: rkt(),
            elev: (elUsed = tgtElv()),
            base: WXB,
            ground: gs ? { line: gr.line, slider: gs[0], label: gs[1] } : null,
            guided: guidedOf(sel, { ...(res.v || {}), ...cur() }, tgtMsl()),
            laser: ['pw2', 'pw3', 'lgb'].includes(lzKind()), // Level: a bomb on the laser alone loses it in a cloud (a LJDAM keeps the GPS)
          })
        : { flags: {}, list: [] };
      res.an.flags = { ...(res.an.flags || {}), ...AGC.flags };
      // the laser (1.5.0-beta.87, user): a laser weapon and no TGP on the aircraft that lases: red (the Weapon row), yellow with a JTAC
      const lzc = lzCheck();
      if (lzc.level == 'red') {
        res.an.flags = { ...res.an.flags, weapon: lzc.text };
        AGC = { ...AGC, list: [...AGC.list, lzc.text + '.'] };
      } else if (lzc.level == 'yellow') AGC = { ...AGC, amb: [...(AGC.amb || []), lzc.text + '.'] };
      // Level (1.5.0-beta.91, user): the own laser along the turn away, and the WEZ of the SAM PPTs along the path
      if (st.mode == 'level') {
        // deadeye (1.5.0-beta.94): the pair is worked out together (DZ); the lead flies the orbit after its turn
        DZ = deadOn() ? deadNow(!!noElev) || DZ : null;
        if (DZ && grpOf('level').who == 'lead') deadDraw(res, DZ);
        const ol = DZ ? null : levelLaser(!!noElev),
          lc = levelChecks(ol);
        if (DZ) {
          lc.flags = { ...lc.flags, ...DZ.ck.flags };
          lc.red.push(...DZ.ck.red);
          lc.amb.push(...DZ.ck.amb);
        }
        res.olz = ol;
        res.an.flags = { ...res.an.flags, ...lc.flags };
        AGC = { ...AGC, list: [...AGC.list, ...lc.red], amb: [...(AGC.amb || []), ...lc.amb] };
      }
      // the line of sight of a Maverick (1.5.0-beta.83, user): Launch alt. red, its own line
      if (gr && gr.los && mav()) {
        res.an.flags = { ...res.an.flags, mAlt: gr.los };
        AGC = { ...AGC, list: [...AGC.list, gr.los + '.'] };
      }
      // the azimuth (1.5.0-beta.103, user): red with its line when the weapon cannot fly it, or over 60° (Training Manual 15.2)
      const azc = azOf(res);
      if (azc && (azc.mode == 'direct' || azc.over)) {
        const t =
          azc.mode == 'direct'
            ? 'Impact azimuth: ' + azc.why + '. The weapon flies direct.'
            : 'Impact azimuth is more than 60° from the bearing of the target: the weapon loses much range.';
        res.an.flags = { ...res.an.flags, az: t };
        AGC = { ...AGC, list: [...AGC.list, t] };
      }
      // C2 (1.5.0-beta.83, user): AD1, Burst alt. and Release alt. red when the CBU opens before it is armed, or at the release (Release alt. at or
      // under Burst alt.)
      const bu = !wpn() && st.fz.mode == 'c2' && res.fuze && res.fuze.burst;
      if (bu) {
        const ra = +cur().releaseAltitude,
          ms =
            ra <= st.fz.c2ba
              ? 'Release alt. is at or under Burst alt.: the CBU opens at the release. Raise Release alt. or lower Burst alt.'
              : !bu.armedFirst
                ? 'The CBU opens before AD1: it is not armed. Lower Burst alt., raise Release alt. or shorten AD1.'
                : '';
        if (ms) {
          res.an.flags = { ...res.an.flags, ad0: ms, c2ba: ms, releaseAltitude: ms };
          AGC = { ...AGC, list: [...AGC.list, ms] };
        }
      }
      // the Maverick: its launch, the limits of the Dash-34 and its range in the Misdata of BMS (core/maverick.js)
      if (mav()) {
        const i = cur(),
          mn = mav(),
          m = misTab() && misTab()[mavKey(mn)],
          tg = elv('tgt') || 0,
          rm = m && m.range ? misRmax(m, i.mAlt + tg, i.releaseSpeed * 1.68781, tg) / FT_NM : null;
        res.mav = {
          ...mavShot({
            name: mn,
            alt: i.mAlt,
            range: i.mRange,
            speed: i.releaseSpeed,
            rmax: rm,
            n: +i.mN,
            gap: +i.mGap,
            mra: res.an.mra && res.an.mra.value != null ? res.an.mra.value : null,
          }),
          rmax: rm,
          name: mn,
        };
        res.an.flags = { ...res.an.flags, ...res.mav.flags };
        AGC = { ...AGC, list: [...AGC.list, ...res.mav.list.filter(x => x[1]).map(x => x[0])] };
      }
      // the A-G block of the ROE of the flight: no longer written here (1.4.0, user): the page computes also when it is not shown, and a look at
      // TOSS changed the datacard; Fill datacard (roeFill) writes it
    } else AGC = { flags: {}, list: [] };
    if (!noElev) loadElev();
  }

  // ---------- horizontal view: the Map page's own Leaflet map (its chosen layer and flight plan) with the pop-up drawn over it ----------
  const FT_KM = 3280.84;
  // one colour and one dash style per phase of the attack, the same in every drawing
  const RUNIN_DEG = 15; // AUTO ATTACK: the run-in V, either side of the axis IP -> target
  const PH = {
    ingress: ['Ingress', '#34d399', ''],
    climb: ['Climb', '#fbbf24', ''],
    pull: ['Pull-down / pull-up', '#e879f9', ''],
    dive: ['Dive and tracking', '#38bdf8', ''],
    fall: ['Bomb fall', '#ff5d5d', '6 5'],
    egress: ['Egress / OA', '#a78bfa', '2 6'],
    ref: ['VIP to target', '#cbd5e1', '4 4'],
    leth: ['Lethal zone', '#ff5d5d', '2 3'],
    gleth: ['Lethal zone of the other', '#f0c040', '2 3'],
    escape: ['Safe escape (CLM)', '#34d399', '8 4'],
    lase: ['Laser on', '#f43f5e', ''],
    lasein: ['Capture', '#34d399', ''],
    laseout: ['Turn away', '#a78bfa', '2 6'],
    orbit: ['Orbit', '#cbd5e1', '6 5'],
  };
  const legendKeys = horiz =>
    lasing() ? [...(orbitLase() ? ['orbit', 'lase'] : ['lasein', 'lase', 'laseout']), 'leth'] : legendKeys0(horiz);
  const legendKeys0 = horiz => [
    ...legendBase(horiz),
    ...(res && res.an && res.an.env ? (horiz || st.mode == 'toss' ? ['leth'] : ['leth', 'escape']) : []),
    ...(!horiz && GHO && GHO.env ? ['gleth'] : []),
  ];
  const legendBase = horiz =>
    st.mode == 'level'
      ? [
          'ingress',
          'fall',
          'egress',
          ...(horiz && DZ && deadLead() ? ['lase'] : []),
          ...(horiz && st.ref == 'vip' ? ['ref'] : []),
        ]
      : st.mode == 'hadb'
        ? ['ingress', 'pull', 'dive', 'fall', 'egress', ...(horiz && st.ref == 'vip' ? ['ref'] : [])]
        : st.mode == 'toss'
          ? ['ingress', 'pull', 'climb', 'fall', ...(horiz && st.ref == 'vip' ? ['ref'] : [])]
          : ['ingress', 'climb', 'pull', 'dive', 'fall', 'egress', ...(horiz && st.ref == 'vip' ? ['ref'] : [])];
  const legend = keys =>
    `<div class="wleg">${keys.map(k => `<span><svg width="26" height="8" aria-hidden="true"><path d="M0 4H26" stroke="${PH[k][1]}" stroke-width="3"${PH[k][2] ? ` stroke-dasharray="${PH[k][2]}"` : ''}/></svg>${PH[k][0]}</span>`).join('')}</div>`;
  let M = null,
    pend = null,
    failed = false,
    fit = true;
  async function ensureMap() {
    const box = deps.root.querySelector('#wph');
    if (!box || !deps.attach) {
      failed = true;
      return;
    }
    const o = await deps.attach(box);
    if (!o) {
      failed = true;
      mapNote = 'The map could not be loaded.';
      return;
    }
    if (!o.map._wpR) {
      o.map.createPane('wpP').style.zIndex = 470;
      o.map._wpR = o.L.canvas({ pane: 'wpP' });
    }
    // the wheel zoom of the Map page, read once: at a new attach this page may have turned it off already (1.5.0-beta.81: after a redraw of the
    // page the wheel never came back)
    if (o.map._wpWheel0 == null) o.map._wpWheel0 = !!(o.map.scrollWheelZoom && o.map.scrollWheelZoom.enabled());
    M = {
      ...o,
      WL: o.L.layerGroup().addTo(o.map),
      box,
      wheel: o.map._wpWheel0,
    };
    // the wheel scrolls the page, not the map, until the map is clicked (1.5.0-beta.77, user: from the bottom of the page the wheel over the map
    // zoomed it and the top of the columns could not be reached); the pointer out of the map gives the wheel back to the page
    if (M.wheel) {
      const wz = o.map.scrollWheelZoom;
      wz.disable();
      box.addEventListener('click', () => M && M.box === box && wz.enable());
      box.addEventListener('mouseleave', () => M && M.box === box && wz.disable());
    }
    fit = !VK.restore(o.map, viewKey()); // back from another tab: the view as it was left
    const eb = deps.root.querySelector('[data-edit]');
    if (eb) {
      const on = deps.isEdit && deps.isEdit();
      eb.textContent = 'Edit points: ' + (on ? 'On' : 'Off');
      eb.classList.toggle('on', !!on);
    }
  }
  let seen = ''; // the view key of the plan drawn on the map
  const VK = mapKeep(),
    viewKey = () => st.mode + (lasing() ? ' lase' : '') + '|' + st.tgt + '|' + (deps.fkey ? deps.fkey() : ''); // the same STPT of another flight is another place
  function detachMap() {
    if (!M) return;
    VK.save(M.map, seen); // the view of the plan that was on it (the flight or the target may be another one by now)
    if (M.wheel && M.map.scrollWheelZoom) M.map.scrollWheelZoom.enable(); // the Map page gets its wheel zoom back
    try {
      M.WL.remove();
    } catch (e) {
      /* none */
    }
    M = null;
    try {
      deps.detach();
    } catch (e) {
      /* none */
    }
  }
  function applyOp() {
    if (!M) return;
    const o = st.map.on ? st.map.op / 100 : 0;
    ['tilePane', 'coastP'].forEach(k => {
      const p = M.map.getPane(k);
      if (p) p.style.opacity = o;
    });
  }
  // what the horizontal view draws: lines per phase, marks, arrows, labels. The pop-up builds it here, HADB and TOSS bring their own (strike.js)
  // OA1 (set by the OA1 button of the attack profile): the top of the manoeuvre (pop-up: the pull-down point, HADB / TOSS: the PUP)
  // or the other reference (pop-up: the aim-off point, HADB / TOSS: the line-up point before the VIP)
  const oa1Top = () => st.oa1 !== 'aim' && st.mode != 'level'; // Level: OA1 is always on the release point (1.5.0-beta.91)
  const oa1Pos = r => (st.mode == 'popup' ? (oa1Top() ? r.pdp : r.oa) : oa1Top() ? r.pup : r.oa);
  const oa1Names = () =>
    st.mode == 'popup'
      ? [
          ['top', 'Top of climb'],
          ['aim', 'Aim-off point'],
        ]
      : [
          ['top', 'PUP'],
          ['aim', 'Line-up point'],
        ];
  // the boresight point of the Maverick: {p {n, e}, n (its steerpoint), at {n, e} (the steerpoint)} or null
  const bsStpts = () =>
    (ctx ? ctx.TA : []).filter(
      x => x.group == 'Flight plan' && x.stpt >= 1 && x.stpt <= 24 && !(ctx.sp && x.stpt == ctx.sp.n)
    );
  const bsPoint = () => {
    if (!mav() || st.bs.mode == 'off' || bsNoTgp()) return null;
    const L = bsStpts(),
      s = L.find(x => x.stpt == st.bs.stpt) || L[0];
    if (!s) return null;
    const at = { n: s.n, e: s.e };
    return { p: boresightAt(at, +st.bs.brg || 0, +st.bs.nm || 0), n: s.stpt, at };
  };
  const bsPptName = () => {
    const e = PPTL.find(x => /boresight/i.test(x[0]) || /boresight/i.test(String(x[2] || '')));
    return e ? e[0] : '';
  };
  // the Boresight PPT the page wrote (st.bs.slot): the button writes it, moves it (the point moved after it was written) or removes it
  const bsXY = () => {
    const b = bsPoint();
    return b ? { x: b.p.e / FT_KM, y: b.p.n / FT_KM } : null;
  };
  const bsAct = () => pptAct(deps.ppts ? deps.ppts() : [], st.bs.slot, bsPptName(), bsXY());
  const BS_BTN = {
    write: ['Write', n => 'Adds the point to the DTC as a PPT named ' + n],
    move: ['Move', n => 'Moves PPT ' + n + ' of the DTC to the point shown'],
    remove: ['Remove', n => 'Removes PPT ' + n + ' from the DTC'],
  };
  const bsBtn = () => {
    const n = bsPptName();
    if (!n)
      return `<button class="btn" type="button" data-bsppt disabled title="No Boresight entry in the Ppt.ini of BMS">Write PPT Boresight</button>`;
    const a = bsAct().act;
    return `<button class="${pptCls(a)}" type="button" data-bsppt title="${esc(BS_BTN[a][1](n))}">${BS_BTN[a][0]} PPT ${esc(n)}</button>`;
  };
  const bsSync = root => {
    const b = root && root.querySelector('[data-bsppt]'),
      n = bsPptName();
    if (!b || !n) return;
    const a = bsAct().act;
    b.textContent = BS_BTN[a][0] + ' PPT ' + n;
    b.title = BS_BTN[a][1](n);
    pptLook(b, a);
  };
  // Point Off: the Boresight PPT the page wrote goes (OA1 keeps it)
  const bsDrop = () => {
    const a = pptAct(deps.ppts ? deps.ppts() : [], st.bs.slot, bsPptName(), null);
    if (a.p && deps.pagePpt && deps.pagePpt(st.bs.slot)) {
      if (deps.toast) deps.toast('PPT ' + a.p.stpt + ' (' + bsPptName() + ') removed from the DTC.');
    }
    st.bs.slot = null;
  };
  // the second Maverick of a pass (Missiles 2): on the dive line, the interval after the first launch (core/maverick.js mavShot);
  // {h: ft from the target on the ground, alt: ft AGL} or null. The envelopes show it as Launch 2 / L2 (1.4.0-beta.69)
  const mav2 = r => {
    const q = mav() && r && r.mav && r.mav.second;
    if (!q || !(q.range > 0)) return null;
    return { h: Math.sqrt(Math.max(0, q.range ** 2 - (q.alt / FT_NM) ** 2)) * FT_NM, alt: Math.max(0, q.alt) };
  };
  // the drawing of the plan: the diamond of OA1 goes where the button says
  function oa1Plan(D, r) {
    let marks = D.marks.filter(m => m[1] !== 'OA1'),
      segs = D.segs;
    if (oa1Top()) {
      const t = oa1Pos(r),
        i = marks.findIndex(m => m[0] === t);
      if (i >= 0)
        marks[i] = [t, (marks[i][1] ? marks[i][1] + ' · ' : '') + 'OA1', '#a78bfa', 'dia', ...marks[i].slice(4)];
      else marks.push([t, 'OA1', '#a78bfa', 'dia']);
      if (st.mode == 'popup') segs = segs.filter(z => !(z[0] == 'egress' && z[1][1] === r.oa));
    } else if (st.mode == 'level') {
      // Level: OA1 is the release point (1.5.0-beta.91): one mark, one label
      const i = marks.findIndex(m => m[0] === r.oa);
      if (i >= 0) marks[i] = [r.oa, marks[i][1] + ' · OA1', '#a78bfa', 'dia', ...marks[i].slice(4)];
      else marks.push([r.oa, 'OA1', '#a78bfa', 'dia']);
    } else marks.push([r.oa, 'OA1', '#a78bfa', 'dia']);
    if (mav()) {
      marks = marks.map(m => (m[1] == 'Release' ? [m[0], 'Launch', ...m.slice(2)] : m));
      const m2 = mav2(r),
        h1 = r.release && r.target ? dist(r.release, r.target) : 0;
      if (m2 && h1 > 1) {
        const f = Math.min(1, m2.h / h1);
        marks.push([
          { n: r.target.n + (r.release.n - r.target.n) * f, e: r.target.e + (r.release.e - r.target.e) * f },
          'Launch 2',
          '#4aa3ff',
          'small5',
          'right',
          [8, -18], // above the label of the first launch (the two points are close)
          'The second Maverick: ' + (r.mav.second.range || 0).toFixed(1) + ' NM, ' + fmt(m2.alt) + ' ft AGL',
        ]);
      }
      const b = bsPoint();
      if (b)
        marks.push([b.p, 'Boresight', '#f0b040', 'dia', 'right', [8, 0], 'Boresight of the Maverick · STPT ' + b.n]);
    }
    return { ...D, marks, segs };
  }
  function popupDraw(r, vip) {
    const v = r.v,
      mid = (a, b) => ({ n: (a.n + b.n) / 2, e: (a.e + b.e) / 2 });
    return {
      segs: [
        ...(r.firstArc ? [['ingress', r.firstArc]] : []),
        ['ingress', [r.vrp, r.pup]],
        ['climb', [r.climbStart, r.pdp]],
        ['pull', r.arc],
        ['dive', [r.map, r.release]],
        ['fall', [r.release, r.target]],
        ...(r.egress ? [['egress', r.egress.pts]] : []), // the flown egress (1.5.0-beta.98)
        ['egress', [r.target, r.oa]],
        ...(vip && dist(vip, r.target) > 50 ? [['ref', [vip, r.target]]] : []),
      ],
      marks: [
        [r.vrp, st.ref == 'vip' ? 'Line-up' : 'VRP', '#f0b040', 'big'],
        ...(vip ? [[vip, 'VIP', '#f0b040', 'big']] : []),
        ...(r.firstArc ? [[r.climbStart, '', '#ffe680', 'small']] : []),
        [
          r.pup,
          'PUP',
          '#ffe680',
          '',
          'right',
          [8, 0],
          'PUP · ' + b3(r.offsets.pup.brg) + '° · ' + nm2(r.offsets.pup.rng) + ' from the reference',
        ],
        [r.pdp, 'PDP', '#ffe680', '', 'left', [-8, 0], 'PDP · pull-down point'],
        [r.map, 'MAP', '#ffe680', '', 'left', [-8, 0], 'MAP · rolled out on the attack heading'],
        [r.release, 'Release', '#4aa3ff', 'small5'],
        [r.oa, 'OA1', '#a78bfa', 'dia'],
      ],
      arrows: [
        [r.vrp, r.pup, 'ingress'],
        [r.climbStart, r.pdp, 'climb'],
        [r.map, r.release, 'dive'],
      ],
      labels: [
        [mid(r.climbStart, r.pdp), 'Climb ' + hm(v.pullHeading) + '°', 'left', [-8, 0]],
        [mid(r.map, r.release), 'Attack ' + hm(v.attackHeading) + '°', 'right', [8, 0]],
      ],
    };
  }
  // ---------- the other group (lead <-> element / wingman): drawn white under the attack shown, and the deconfliction of the two ----------
  let APPEAR = {},
    GHO = null,
    DC = null,
    SWEEP = {},
    DCK = '',
    sweepT = 0;
  function ghost() {
    const m = st.inMode;
    if (!ATK.includes(m) || st.mode !== m || !res || res.error) return null;
    const g = grpOf(m);
    if (!g.split || laseSplit()) return null; // buddy lasing: no second attack (LZ is the designator)
    const o = g.who == 'lead' ? 'elem' : 'lead';
    return withGroup(o, () => {
      if (!res || res.error || !ctx.t) return null;
      const vip = st.ref == 'vip' ? ctx.vipPos : null,
        D = oa1Plan(res.draw || popupDraw(res, vip), res);
      return {
        who: o,
        r: res,
        // a point that could not be worked out is left out of the drawing (Leaflet stops at one)
        segs: D.segs.filter(z => z[0] != 'ref' && z[1].every(q => q && isFinite(q.n) && isFinite(q.e))),
        env: res.an && res.an.env,
        split: splitOf(res),
      };
    });
  }
  const trackOf = (r, segs) => attackTrack(segs, r.v, st.inMode);
  // where the two split (before it they fly together, so it is not checked, and the times count from it): Type 1 pop-up the PUP, Type 2 the VRP;
  // HADB the line-up point (OA1 when it is set there); TOSS the OA2 with an angle off, else the VRP; the PUP when the reference is a VIP
  function splitOf(r, c = ctx) {
    const m = st.inMode,
      vrp = st.ref != 'vip';
    if (m == 'popup') return r.v.profileType === 1 || !vrp || !r.vrp ? [r.pup, 'PUP'] : [r.vrp, 'VRP'];
    if (m == 'hadb') return r.oa ? [r.oa, 'line-up point'] : [r.pup, 'PUP'];
    if (r.v.angleOff > 0 && r.oa2) return [r.oa2, 'OA2'];
    if (r.release) return [r.release, 'release']; // in formation up to the release: the split is the egress
    return vrp && c && c.ref ? [c.ref, 'VRP'] : [r.pup, 'PUP'];
  }
  const sideOf = (r, segs, env, sp) => fromSplit(trackOf(r, segs), fragZone(r, env), sp[0]);
  const sidesOf = (r, env, other) => {
    const vip = st.ref == 'vip' ? ctx.vipPos : null,
      me = sideOf(r, oa1Plan(r.draw || popupDraw(r, vip), r).segs, env, splitOf(r)),
      lead = grpOf(st.inMode).who == 'lead';
    return lead ? [me, other] : [other, me];
  };
  // a shared egress is a visual rejoin: after the release the two are not checked against each other in the air
  const dcOpt = () => ({ shared: grpOf(st.inMode).egr == 'shared' });
  const otherSide = () => sideOf(GHO.r, GHO.segs, GHO.env, GHO.split);
  function deconfNow() {
    // deadeye: the element releases Spacing s after the lead, not with it; the pair has its own check of the two paths (deadNow)
    if (!GHO || !res || res.error || deadOn()) return null;
    const [A, B] = sidesOf(res, res.an && res.an.env, otherSide());
    return deconflict(A, B, dcOpt());
  }
  // the sliders that, moved over their range, clear the conflict: the side to move them to (worked out after the last change, not while dragging).
  // On one target the fragments are often met whatever the attack (only the timing keeps them out): then the sliders that keep the paths apart.
  let SWEEPK = 'all';
  function sweep() {
    SWEEP = {};
    const paths = {};
    if (!GHO || !DC || !DC.close || !res || res.error || !ctx.t) return;
    const m = st.inMode,
      eng = ENG(m),
      base = { ...cur(), ...fuzeInputs() },
      env = res.an && res.an.env,
      ot = otherSide();
    deps.root.querySelectorAll('.wpl input[data-sl]').forEach(inp => {
      const i = /** @type {HTMLInputElement} */ (inp),
        f = i.dataset.sl;
      if (!(f in base)) return;
      const a = +i.min,
        b = +i.max,
        now = +i.value;
      let best = null,
        bestP = null;
      for (let k = 0; k <= 12; k++) {
        const x = a + ((b - a) * k) / 12;
        if (Math.abs(x - now) < 1e-9) continue;
        try {
          const r = eng(
            ctx.tPos,
            ctx.ref,
            engIn(m, {
              ...base,
              [f]: NM[f] ? x * FT_NM : x,
              ...(f == 'egressHeading' ? { egressTurn: 'set' } : {}),
            })
          );
          if (!r || r.error) continue;
          const [A, B] = sidesOf(r, env, ot),
            d = deconflict(A, B, dcOpt()),
            nearer = q => q == null || Math.abs(x - now) < Math.abs(q - now);
          if (!d.conflict && nearer(best)) best = x;
          if (DC.close && !d.close && nearer(bestP)) bestP = x;
        } catch (e) {
          /* none */
        }
      }
      if (best != null) SWEEP[f] = best > now ? 1 : -1;
      if (bestP != null) paths[f] = bestP > now ? 1 : -1;
    });
    SWEEPK = 'all';
    if (!Object.keys(SWEEP).length && Object.keys(paths).length) {
      SWEEP = paths;
      SWEEPK = 'paths';
    }
  }
  // red: a conflict an attack parameter can clear (the paths close together, or fragments another attack keeps out of); amber: only the timing can
  // (fragments met whatever the attack on this target)
  // red: no spacing clears it (the two together in the air whatever the timing): the attack has to change; amber: the spacing clears it (the
  // fragments pass each point only for a while, so a spacing always keeps out of them)
  const dcLevel = () => (!DC || !DC.conflict ? 'ok' : DC.close ? 'bad' : 'warn');
  // the texts of the deconfliction, for the card on the page and the Attack card of the Kneeboard
  function dcTexts() {
    const m = st.inMode;
    if (!ATK.includes(m) || st.mode !== m || !grpOf(m).split || !GHO || !DC || !res || res.error) return null;
    const sec = secName(),
      Sec = sec[0].toUpperCase() + sec.slice(1),
      // the split point of the attack shown (the lead's has the same name unless the two differ in the kind of attack)
      sp = splitOf(res)[1],
      gp = GHO.split ? GHO.split[1] : sp,
      at = sp == gp ? 'the ' + sp : 'the split point',
      lv = dcLevel(),
      why = [DC.frag && 'ensure fragment clearance', (DC.close || DC.met) && 'prevent a mid-air collision']
        .filter(Boolean)
        .join(' and '),
      state =
        lv == 'bad'
          ? 'Change the attack: the two meet in the air whatever the timing (the red sliders).'
          : lv == 'warn'
            ? `Delay the ${sec} by the time above to ${why}.`
            : 'No conflict.',
      other = grpOf(m).who == 'lead' ? sec : 'lead',
      // A is the lead, B the element: inA, the element inside the lead's fragments; inB, the lead inside the element's
      meIn = grpOf(m).who == 'lead' ? DC.inB : DC.inA,
      heIn = grpOf(m).who == 'lead' ? DC.inA : DC.inB,
      // flown together (no spacing), who would be inside whose fragments
      inside = [
        meIn && `Your flight path is inside the ${other}'s fragments if flown together.`,
        heIn && `The ${other}'s flight path is inside your fragments if flown together.`,
      ].filter(Boolean),
      PHN = { ingress: 'ingress', climb: 'climb', pull: 'pull', dive: 'dive', egress: 'egress' },
      mineS = grpOf(m).who == 'lead' ? 'A' : 'B',
      by = DC.by,
      setBy = !by
        ? ''
        : by.air
          ? 'set by the two paths meeting in the air'
          : `set by ${by.me == mineS ? 'your' : `the ${other}'s`} ${PHN[by.p.k] || 'path'} at ${fmt(Math.round(by.p.alt / 50) * 50)} ft, ${(dist(by.p, by.c) / FT_NM).toFixed(1)} NM from ${by.me == mineS ? `the ${other}'s` : 'your'} impact`;
    return { sec, Sec, at, lv, state, other, inside, setBy, joined: grpOf(m).egr == 'shared' };
  }
  function dcCard() {
    const T = dcTexts();
    if (!T) return '';
    const { sec, Sec, at, lv, state, inside, setBy, joined } = T;
    return `<div class="wcard wdc${lv == 'bad' ? ' bad' : lv == 'warn' ? ' warn' : ''}"><h3>Lead and ${sec}</h3><div class="tiles"><div class="tile"><span>${Sec} at ${at}, after the lead</span><b>at least +${DC.spacing} s</b>${setBy ? `<span class="wsetby">${setBy}</span>` : ''}</div></div><p class="${lv == 'bad' ? 'wwarn' : lv == 'warn' ? 'wamb' : 'hint'}">${state}</p>${inside.map(x => `<p class="${lv == 'bad' ? 'wwarn' : 'wamb'}"><b>${x}</b></p>`).join('')}${
      joined
        ? `<p class="hint">Joined egress: visual rejoin after the release, checked there only against the fragments. 500 ft of altitude between the two until visual.</p>`
        : ''
    }${DC.zones ? '' : '<p class="hint">No bomb envelope: fragments not counted.</p>'}<p class="hint wnote">From ${at} on (before it: formation). An estimate. White: the other attack.</p></div>`;
  }

  // ---------- BUDDY LASING (core/buddylase.js, 1.5.0-beta.89, user): the designator of a split flight. An orbit in a HADB, one straight pass in a Pop-up
  // or a TOSS. LZ is worked out from the attack of the lead (res) with each drawing ----------
  let LZ = null;
  const blKey = () => st.inMode + (lzKind() == 'mav' ? 'mav' : ''),
    blOf = () => {
      const k = blKey();
      if (!st.bl || typeof st.bl != 'object') st.bl = {};
      return (st.bl[k] = { ...LASE_DEF[k], ...(st.bl[k] || {}) });
    };
  const relT = t => (Math.abs(t) < 0.5 ? 'at' : Math.round(Math.abs(t)) + ' s ' + (t < 0 ? 'before' : 'after'));
  // the mask of the TGP for the aircraft of the flight, asked once (null: no BMS folder, the mask is not checked)
  const MASK = new Map();
  const maskOf = () => {
    const n = (deps.acName && deps.acName()) || '';
    if (!MASK.has(n) && deps.tgpMask) {
      MASK.set(n, null);
      Promise.resolve(deps.tgpMask(n))
        .then(t => {
          MASK.set(n, t || null);
          if (t && (laseSplit() || st.mode == 'level')) draw(true);
        })
        .catch(() => {});
    }
    return MASK.get(n) || null;
  };
  // the time of the target on the flight plan (ms), and a clock of it
  const totMs = () => {
    const w = ctx && ctx.sp && FPL.find(x => x.n == ctx.sp.n);
    return w && w.arr != null ? w.arr : null;
  };
  const hms = ms => {
    const t = ((Math.round(ms / 1000) % 86400) + 86400) % 86400,
      p = x => String(x).padStart(2, '0');
    return p(Math.floor(t / 3600)) + ':' + p(Math.floor(t / 60) % 60) + ':' + p(t % 60);
  };
  function laseNow() {
    if (!ctx || !ctx.t || !res || res.error || !laseSplit()) return null;
    const q = blOf(),
      r = res,
      v = r.v,
      kind = lzKind(),
      mv = kind == 'mav',
      fall = mv ? (r.mav ? r.mav.tof : 0) + (r.mav && r.mav.second ? +cur().mGap : 0) : v.tofStick || v.timeOfFall || 0,
      t = laseTimes({ kind, start: lzStart(), fall }),
      T = { n: r.target.n, e: r.target.e },
      g = laseGeo({ orbit: orbitLase(), T, hdg: v.attackHeading, ...q, hold: t.hold, mask: maskOf() }),
      ac = lzAc(),
      pod = ((deps.loadout && deps.loadout(ac)) || []).find(w => isTgp(w.name)),
      elev = tgtElv(),
      p = g.ok ? lasePath(g, T, q.spd) : null,
      at = g.ok ? { on: g.at(0), off: g.at(t.hold) } : { on: null, off: null };
    // the highest point of the weapon: the release, the top of a toss, the launch of a missile
    const side = st.mode == 'toss' && r.vert && (r.vert.segs.find(z => z[0] == 'fall') || [0, []])[1],
      drop = mv ? +cur().mAlt : side && side.length ? Math.max(...side.map(a => a[1])) : +v.releaseAltitude || null;
    // the SAMs of the DTC whose ring holds the lasing (their altitudes when the page knows them)
    const run = p ? [...p.lase, ...(p.circle || [])] : [],
      msl = q.alt + (elev || 0),
      sams = ctx.TA.filter(x => String(x.v).startsWith('ppt:') && x.ringFt > 0)
        .filter(x => {
          const a = samAlt(x);
          return (!a || (msl >= a.min && msl <= a.max)) && run.some(z => dist(z, x) < x.ringFt);
        })
        .slice(0, 3)
        .map(x => ({ name: x.label }));
    // the lead and the designator at the same time: the path of the lead with its times and altitudes (core/deconf.js)
    const vip = st.ref == 'vip' ? ctx.vipPos : null,
      near = g.ok
        ? laseClose(g, attackTrack(oa1Plan(r.draw || popupDraw(r, vip), r).segs, v, st.inMode), t, q.alt, q.spd)
        : null;
    const gp = g.ok ? laseLos(g, T, q.alt, t.hold) : null;
    const ck = laseChecks({
      g,
      t,
      kind,
      fall,
      alt: q.alt,
      elev,
      pod: podLimits(pod && pod.name),
      base: WXB,
      drop,
      noTgp: lasing() && lzCheck().level == 'red' ? lzCheck().text + '.' : '',
      sams,
      ground: laseGround(gp),
      near,
      me: ac + 1,
    });
    return {
      q,
      g,
      t,
      kind,
      fall,
      ck,
      gp,
      near,
      pod: podLimits(pod && pod.name),
      on: at.on,
      off: at.off,
      segs: !p
        ? []
        : p.circle
          ? [
              ['orbit', p.circle],
              ['lase', p.lase],
            ]
          : [
              ['lasein', p.in],
              ['lase', p.lase],
              ['laseout', p.out],
            ],
      marks: !p
        ? []
        : [
            [at.on, 'LASER ON', '#f43f5e', 'big'],
            [at.off, 'LASER OFF', '#fda4af', ''],
          ],
    };
  }
  // the ground between the TGP and the target at LASER ON, in the middle and at LASER OFF: points every 330 ft, up to LOS_END before the target
  const LZH = new Map();
  let lzhT = 0,
    lzhK = '';
  function laseLos(g, T, alt, hold) {
    const P = [];
    [0, hold / 2, hold].forEach(t => {
      const a = g.at(t),
        d = Math.hypot(T.n - a.n, T.e - a.e);
      for (let s = 0; s < d - LOS_END; s += STEP_FT) {
        const f = s / d;
        P.push({
          n: a.n + (T.n - a.n) * f,
          e: a.e + (T.e - a.e) * f,
          alt: alt * (1 - f),
          k: 'los',
          min: 0,
          x: -(d - s),
        });
      }
    });
    return { P, T, key: groundKey(P.filter((_, i) => i % 40 == 0)) + '|' + alt };
  }
  const laseAsk = async gp => {
    const H = deps.elev ? await deps.elev([gp.T, ...gp.P]) : null;
    if (LZH.size > 12) LZH.clear();
    LZH.set(gp.key, H && H.length == gp.P.length + 1 ? { tH: H[0], H: H.slice(1) } : null);
  };
  /** the line of the checks when the ground hides the target ('' = clear, or not known yet: asked, then the page is drawn again) */
  function laseGround(gp, how = 'raise Laser alt. or change Laser angle.', noAsk = false) {
    if (!gp) return '';
    if (!LZH.has(gp.key)) {
      if (!noAsk && deps.elev && lzhK !== gp.key) {
        lzhK = gp.key;
        clearTimeout(lzhT);
        lzhT = setTimeout(
          () =>
            laseAsk(gp)
              .then(() => {
                const now = [LZ && LZ.gp, res && res.olz && res.olz.gp, ...(DZ ? DZ.gps : [])];
                if (now.some(x => x && x.key == gp.key) && laseGround(gp)) draw(true);
              })
              .catch(() => {})
              .finally(() => (lzhK = '')),
          ELEV_WAIT
        );
      }
      return '';
    }
    const h = LZH.get(gp.key),
      c = h ? groundClear(gp.P, h.H, h.tH) : null;
    return c && c.bad
      ? 'The ground hides the target from the TGP, ' +
          (dist(c.low, gp.T) / FT_NM).toFixed(1) +
          ' NM from the target: ' +
          how
      : '';
  }
  // the cards wait for the ground and the mask
  async function laseReady() {
    LZ = laseNow();
    try {
      const n = (deps.acName && deps.acName()) || '';
      if (deps.tgpMask && !MASK.get(n)) MASK.set(n, (await deps.tgpMask(n)) || null);
      if (LZ && LZ.gp && !LZH.has(LZ.gp.key)) await laseAsk(LZ.gp);
    } catch (e) {
      /* not checked */
    }
    LZ = laseNow();
  }
  // the red lines of the designator on the page and the cards of the lead: without the laser its weapons do not guide
  const lzLead = () => (LZ && !lasing() ? LZ.ck.red.map(t => 'LASE (#' + (lzAc() + 1) + '): ' + t) : []);

  // ---- the PPT of the laser point: HP1 (Holding Point 1), as the threat list of BMS has no name for a laser
  const lpName = () => {
    const e = PPTL.find(x => /laser/i.test(String(x[2] || ''))) || PPTL.find(x => /^HP1$/i.test(x[0]));
    return e ? e[0] : '';
  };
  const lpXY = () => (LZ && LZ.on ? { x: LZ.on.e / FT_KM, y: LZ.on.n / FT_KM } : null),
    lpAct = () => pptAct(deps.ppts ? deps.ppts() : [], st.bl.slot, lpName(), lpXY());
  const lpBtn = () => {
    const n = lpName();
    if (!n)
      return '<button class="btn" type="button" data-lpppt disabled title="No HP1 entry in the Ppt.ini of BMS">Write PPT</button>';
    const a = lpAct().act;
    return `<button class="${pptCls(a)}" type="button" data-lpppt title="${esc(BS_BTN[a][1](n))}">${BS_BTN[a][0]} PPT ${esc(n)}</button>`;
  };
  const lpSync = root => {
    const b = root && root.querySelector('[data-lpppt]'),
      n = lpName();
    if (!b || !n) return;
    const a = lpAct().act;
    b.disabled = !lpXY() && a == 'write';
    b.textContent = BS_BTN[a][0] + ' PPT ' + n;
    b.title = BS_BTN[a][1](n);
    pptLook(b, a);
  };

  // ---- the left column of the designator
  const blEm = (f, v) =>
    f == 'alt'
      ? altEm(v)
      : f == 'rng'
        ? (+v).toFixed(1) + ' NM'
        : f == 'off'
          ? Math.abs(v) + '°' + (+v ? (v > 0 ? ' R' : ' L') : '')
          : fmt(v) + ' KTAS<small>' + Math.round(kcasAt(+v, blOf().alt)) + ' KCAS</small>';
  function laseLeft(lk, lzIn) {
    const q = blOf(),
      orbit = orbitLase(),
      row = (f, l) =>
        `<div class="slr"><label>${l}</label><input type="range" min="${LASE_LIM[f][0]}" max="${LASE_LIM[f][1]}" step="${LASE_LIM[f][2]}" value="${q[f]}" data-bl="${f}"><em data-blem="${f}">${blEm(f, q[f])}</em></div>`,
      w = mav() || (bombSel().bomb || {}).name || bombSel().label;
    return `<div class="wcard wbl${APPEAR.bl ? '' : ' wnew'}"><h3>${orbit ? 'Laser orbit' : 'Laser pass'}</h3>${row('alt', 'Laser alt.')}${row('rng', 'Laser range')}${row('off', 'Laser angle')}${row('spd', orbit ? 'Orbit speed' : 'Speed')}<div class="wrow" data-blrow="dir"><label>Target side</label><span class="seg">${[
      ['R', 'Right'],
      ['L', 'Left'],
    ]
      .map(([v, l]) => `<button type="button" class="${q.dir == v ? 'on' : ''}" data-bldir="${v}">${l}</button>`)
      .join(
        ''
      )}</span></div><div class="wbtns">${lpBtn()}</div><p class="hint wnote">${orbit ? 'The element flies a circle around the target.' : 'The element flies one straight leg, wings level, and turns away. It is in the area only for the time of the laser.'} Laser range (slant) and Laser angle give the place at LASER ON. The angle is from the attack line of the lead. The TGP is on the right side of the aircraft: keep the target on the right. The PPT marks the place of LASER ON.</p></div>
      <div class="wcard"><h3>Weapon settings</h3><h4 class="wsub">Laser · TGP</h4><div class="wrow"><label>Weapon</label><span class="hint">${esc(w || '')}, of the lead</span></div><div class="wrow"><label>TGP code</label><b data-lasecode>${laseCode(laseFor())}</b><span class="hint">the weapons of #${laseFor() + 1}</span></div><div class="wrow"><label>LST code</label>${lzIn('lst', st.lz.lst, 'The code of the laser spot you want to see with the TGP. 1111-1788')}</div>${
        lk == 'mav' || lk == 'ljdam'
          ? ''
          : `<div class="wrow"><label>Laser start (s)</label><input data-lz="start" type="number" min="0" max="99" step="1" value="${lzStart()}" title="The laser starts this many seconds before the impact. Fire it by hand: the automatic laser follows only your own bombs"></div>`
      }<p class="hint wnote">The TGP code is the laser code of the lead on the datacard. Apply writes the codes and the start time into the DTC. It writes no offsets: the element does not attack.</p></div>`;
  }
  function laseWire(root, upd) {
    root.querySelectorAll('input[data-bl]').forEach(x => {
      x.oninput = () => {
        const q = blOf();
        q[x.dataset.bl] = +x.value;
        ['alt', 'spd', x.dataset.bl].forEach(f => {
          const em = root.querySelector(`[data-blem="${f}"]`);
          if (em) em.innerHTML = blEm(f, q[f]);
        });
        upd();
      };
    });
    root.querySelectorAll('[data-bldir]').forEach(b => {
      b.onclick = () => {
        blOf().dir = b.dataset.bldir;
        root.querySelectorAll('[data-bldir]').forEach(x => x.classList.toggle('on', x === b));
        upd();
      };
    });
    const lp = root.querySelector('[data-lpppt]');
    if (lp)
      lp.onclick = () => {
        const at = lpXY(),
          nm = lpName(),
          a = lpAct();
        if (!nm || (!at && a.act == 'write')) return;
        if (a.act == 'write') {
          if (!deps.addPpt) return;
          const r = deps.addPpt({ ...at, name: nm, label: 'Laser point' });
          if (r && r.slot != null && !r.bad) st.bl.slot = r.slot;
          if (r && deps.toast) deps.toast(r.msg, r.bad);
        } else if (deps.pagePpt && deps.pagePpt(st.bl.slot, a.act == 'move' ? at : null)) {
          if (deps.toast)
            deps.toast('PPT ' + a.p.stpt + ' (' + nm + ') ' + (a.act == 'move' ? 'moved.' : 'removed from the DTC.'));
          if (a.act == 'remove') st.bl.slot = null;
        }
        save();
        lpSync(root);
      };
  }
  // the sliders of the designator red with their line
  function laseFlags() {
    const root = deps.root;
    if (!lasing() || !LZ) return;
    Object.entries(LZ.ck.flags).forEach(([k, m]) => {
      const i = root.querySelector(k == 'dir' ? '[data-blrow=dir]' : `input[data-bl="${k}"]`),
        row = i && (k == 'dir' ? i : i.closest('.slr'));
      if (row) (row.classList.add('bad'), (row.title = m));
    });
  }

  // ---- the results and the timeline of the designator
  const laseCalls = () => {
    const L = LZ,
      tot = totMs(),
      at = t => (tot != null ? ' ' + hms(tot + (t - L.fall) * 1000) : ''),
      me = '#' + (lzAc() + 1),
      mv = L.kind == 'mav',
      C = [
        [Math.min(L.t.on, -10) - LASE_CAP, me + ' "CODE ' + laseCode(0) + ' SET, CAPTURED"'],
        [-10, '#1 "TEN SECONDS"'],
        [L.t.on, me + ' "LASER ON"' + at(L.t.on)],
        [0, '#1 ' + (mv ? '"RIFLE"' : '"BOMBS AWAY"') + at(0)],
        [L.t.off, me + ' "TERMINATE"' + at(L.t.off)],
      ];
    return C.map((c, i) => [...c, i])
      .sort((a, b) => a[0] - b[0] || a[2] - b[2])
      .map(c => c[1]);
  };
  function laseResults() {
    const L = LZ;
    if (!L) return '';
    const k = (a, b, bad) => `<span>${a}</span><b class="${bad ? 'wbad' : ''}">${b}</b>`,
      { g, t, q, ck } = L,
      tot = totMs(),
      clk = x => (tot != null ? hms(tot + (x - L.fall) * 1000) + '<br>' : ''),
      what = L.kind == 'mav' ? 'launch' : 'release',
      elev = tgtElv(),
      F = ck.flags,
      orbit = orbitLase();
    const chk =
      ck.red.length || ck.amb.length
        ? `<div class="wcard"><h3>Checks</h3>${ck.red.map(x => `<div class="wbad">${esc(x)}</div>`).join('')}${ck.amb.map(x => `<div class="wamb">${esc(x)}</div>`).join('')}</div>`
        : '';
    const times =
      k('LASER ON', `${clk(t.on)}${relT(t.on)} the ${what}`) +
      k('LASER OFF', `${clk(t.off)}${LASE_PAD} s after the impact · hold ${Math.round(t.hold)} s`);
    const geo = !g.ok
      ? ''
      : (orbit
          ? k(
              'ORBIT',
              `target on the ${q.dir == 'R' ? 'right' : 'left'} · bank ${Math.round(g.bank)}° · ${g.g.toFixed(2)} G<br>radius ${g.R.toFixed(1)} NM`
            )
          : k(
              'PASS',
              `${Math.round(t.hold + LASE_CAP)} s, ${((q.spd * (t.hold + LASE_CAP)) / 3600).toFixed(1)} NM · in ${LASE_CAP} s before LASER ON<br>then turn ${q.dir == 'R' ? 'left' : 'right'}, away from the target`
            )) +
        k('HEADING', hm(g.hdg0) + '° at LASER ON') +
        k(
          'TGP',
          (g.masked
            ? 'hidden by the aircraft'
            : MASK.get((deps.acName && deps.acName()) || '')
              ? 'clear'
              : 'mask not checked: no BMS folder') + `, target ${Math.round(g.dep)}° down`,
          g.masked
        ) +
        k('ANGLE', `${Math.round(g.a0)}° at LASER ON, ${Math.round(g.a1)}° at LASER OFF (within ${LASE_BASKET}°)`);
    const place = g.ok
      ? k(
          'PPT',
          `${lpName() || 'none'} · ${hm(g.brg0)}° / ${g.R.toFixed(1)} NM from ${esc((ctx.t && ctx.t.label) || 'the target')}`
        ) +
        k('ALTITUDE', `${fmt(q.alt)} ft AGL${elev != null ? ' · ' + fmt(q.alt + elev) + ' ft MSL' : ''}`) +
        k('OFFSETS', 'none: the element does not attack')
      : '';
    return `${chk}<div class="wcard"><h3>LASE (buddy) and results</h3><div class="kv wkv1">${times}${geo}${k('RANGE', `${g.ok ? g.far.toFixed(1) : q.rng.toFixed(1)} NM · ${L.pod.name} to ${L.pod.nm} NM${L.pod.est ? ' (an estimate)' : ''}`, !!F.rng)}${k('CODE', laseCode(laseFor()) + ' = the weapons of #' + (laseFor() + 1))}${L.kind == 'ljdam' ? k('NOTE', 'GBU-54: receiver on AFTER. On a target that does not move a short lasing is enough') : ''}</div></div>
      <div class="wcard"><h3>Calls</h3>${laseCalls()
        .map(c => `<div>${esc(c)}</div>`)
        .join('')}</div>
      <div class="wcard"><h3>Nav offsets and PPT</h3><div class="kv wkv1">${place}</div><p class="hint wnote">${doneText() || 'Apply to the DTC (top right) writes the codes of the laser.'}</p></div>`;
  }
  const laseLine = () => (LZ ? laserSvg(LZ, `laser ${laseCode(laseFor())} by #${lzAc() + 1}`, '#1 ') : '');
  // Level: the own laser under the impact pattern (1.5.0-beta.92)
  const ownLine = o =>
    o ? `<h4 class="wsub">Timeline · seconds from the release</h4>${laserSvg(o, 'own laser ' + st.lz.tgp, '')}` : '';
  function laserSvg(L, name, who) {
    const W = 700,
      H = 150,
      y = 78,
      mv = L.kind == 'mav',
      a = Math.min(0, L.t.on) - 0.08 * L.t.off - 1,
      b = L.t.off * 1.08 + 1,
      X = t => 40 + ((t - a) / (b - a)) * (W - 80),
      ev = (t, s, c, up) =>
        `<path d="M${X(t).toFixed(1)} ${up} V${y}" stroke="${c}"/><circle cx="${X(t).toFixed(1)}" cy="${y}" r="6" fill="${c}" stroke="#111"/><text x="${X(t).toFixed(1)}" y="${up - 5}" text-anchor="middle" fill="${c}">${s}</text>`,
      sg = t => (Math.abs(t) < 0.5 ? '0' : (t < 0 ? '−' : '+') + Math.round(Math.abs(t)) + ' s');
    return `<svg viewBox="0 0 ${W} ${H}" class="wpp" role="img" aria-label="Timeline of the release, the laser and the impact"><rect width="${W}" height="${H}" rx="6" fill="#0f1419"/><g font-family="system-ui,sans-serif" font-size="12"><path d="M24 ${y} H${W - 24}" stroke="#2a3441" stroke-width="3"/><rect x="${X(L.t.on).toFixed(1)}" y="${y - 8}" width="${(X(L.t.off) - X(L.t.on)).toFixed(1)}" height="16" rx="3" fill="#f43f5e"/><text x="${((X(L.t.on) + X(L.t.off)) / 2).toFixed(1)}" y="${y + 28}" text-anchor="middle" fill="#fda4af">${name} · ${Math.round(L.t.hold)} s</text><text x="${X(L.t.on).toFixed(1)}" y="${y + 52}" text-anchor="middle" fill="#8b98a8">on ${sg(L.t.on)}</text><text x="${X(L.t.off).toFixed(1)}" y="${y + 52}" text-anchor="middle" fill="#8b98a8">off ${sg(L.t.off)}</text>${ev(0, who + (mv ? 'launch' : 'release'), '#4aa3ff', 52)}${ev(L.fall, 'impact ' + sg(L.fall), '#34d399', 30)}</g></svg>`;
  }

  // ---- Apply for the seat of the designator: the codes of the laser only
  function laseDry() {
    const w = [];
    dry = w;
    try {
      lzWrite();
    } finally {
      dry = null;
    }
    return w;
  }
  const lasePending = () =>
    laseDry().some(([sec, k, v]) => !exists(sec, k) || String(deps.G(sec, k, '')).trim() !== String(v));
  async function laseApply() {
    if (!deps.lines().some(l => l.s == 'Laser')) {
      await deps.alert(deps.lines().length ? 'This DTC has no Laser section.' : 'No DTC: open one first.', 'bad');
      return;
    }
    const own = st.lz.tgp; // the code of the element's own weapons stays in the page: back to Attack, Apply writes it again
    lzWrite();
    st.lz.sig = lzSig();
    st.lz.tgp = own;
    st.applied = ['Laser'];
    st.cleared = null;
    st.card = null;
    save();
    draw(true);
    if (deps.applied) deps.applied();
  }

  // ---- the cards of the designator: the data of the classic card and of the Smart card
  function laseData() {
    const L = LZ;
    if (!L || !L.g.ok) return null;
    const r = res,
      v = r.v,
      { g, t, q, ck } = L,
      elA = tgtElv(),
      tot = totMs(),
      clk = x => (tot != null ? hms(tot + (x - L.fall) * 1000) : ''),
      rel = x => (Math.abs(x) < 0.5 ? 'AT REL' : 'REL ' + (x < 0 ? '−' : '+') + Math.round(Math.abs(x)) + ' s'),
      orbit = orbitLase(),
      kc = Math.round(kcasAt(q.spd, q.alt)),
      code = laseCode(0),
      me = '#' + (lzAc() + 1),
      sideT = q.dir == 'R' ? 'RIGHT' : 'LEFT',
      away = q.dir == 'R' ? 'LEFT' : 'RIGHT',
      red = '#d03030',
      vip = st.ref == 'vip' ? ctx.vipPos : null,
      good = pts => pts.every(p => p && isFinite(p.n) && isFinite(p.e)),
      lead = oa1Plan(r.draw || popupDraw(r, vip), r).segs.filter(z => z[0] != 'ref' && good(z[1])),
      tn = ctx.sp && ctx.sp.n ? 'STPT ' + ctx.sp.n : ctx.t.name || 'TGT',
      hdg = hm(g.hdg0) + '°',
      name = { popup: 'POP-UP', hadb: 'HADB', toss: 'TOSS', level: 'LEVEL' }[st.mode],
      title = (deps.title && deps.title()) || '',
      calls = laseCalls(),
      warn = ck.red[0] || '';
    const alt = (l, h, bad = false) => mslKey(l, h, elA, bad);
    const sm = {
      view: null,
      kind: 'lase',
      noSide: true,
      title: 'ATK · LASE (BUDDY) · B',
      right: (deps.tag && deps.tag()) || title.split(' · ')[0] || '',
      key: [
        ['TGT', tn],
        ['IMPACT', (deps.tot && ctx.sp && deps.tot(ctx.sp.n)) || '--'],
        ['CODE', String(code)],
        ['FOR', '#1'],
        alt('LASE', q.alt, !!ck.flags.alt),
        ['RANGE', g.far.toFixed(1) + ' NM', !!ck.flags.rng],
        ['TGT SIDE', sideT, g.masked],
        ['LASER ON', clk(t.on) || rel(t.on)],
      ],
      foot: [
        orbit
          ? ['ORBIT', 'HDG ' + hdg, kc + ' KCAS', 'BANK ' + Math.round(g.bank) + '°']
          : ['PASS', 'HDG ' + hdg, kc + ' KCAS', 'OUT: TURN ' + away],
        ['LASER', 'ON ' + rel(t.on), 'HOLD ' + Math.round(t.hold) + ' s', 'OFF ' + (clk(t.off) || rel(t.off))],
        ['WEAPON', wpnShort(), 'TOF ' + Math.round(L.fall) + ' s', L.kind == 'ljdam' ? 'RX AFTER' : 'LASE BY HAND'],
      ],
      last: 'CAPTURED · TEN SECONDS · LASER ON · TERMINATE',
      warn,
      T: r.target,
      ingress: q.alt,
      attack: v.attackHeading,
      segs: L.segs,
      marks: L.marks.map(m => [m[0], m[1] == 'LASER ON' ? 'ON ' + hdg : 'OFF', '']),
      under: lead.map(z => ({ pts: z[1], c: '#666666', w: 1.5, dash: z[0] == 'fall' ? [3, 3] : [] })),
      side: {
        segs: [
          [
            'ingress',
            [
              [-g.R * FT_NM, q.alt],
              [0, q.alt],
            ],
          ],
        ],
        marks: [],
        labels: [],
        line: null,
      },
      gr: null,
    };
    return {
      sm,
      agb: agAttack(st.mode, mraOf(r), deps.night ? !!deps.night() : false),
      gp: null,
      noSide: true,
      role: whoName('elem'),
      roleCol: '#b45309',
      title,
      kind: 'LASE (buddy) · ' + name,
      target: (ctx.t.name || 'Target') + (ctx.sp && !/STPT\s*\d/.test(ctx.t.name || '') ? ' · STPT ' + ctx.sp.n : ''),
      leth: null,
      bomb: 'for the ' + (mav() || bombSel().label) + ' of #1',
      segs: L.segs,
      marks: L.marks.map(m => [m[0], m[1]]),
      target0: r.target,
      other: lead.filter(z => z[0] != 'fall').map(z => z[1]),
      otherName: whoName('lead'),
      prof: null,
      rows: [
        ['Laser alt.', `${fmt(q.alt)} ft AGL${elA != null ? ' (' + fmt(q.alt + elA) + ' MSL)' : ''}`],
        ['Laser range', `${q.rng.toFixed(1)} NM · ${L.pod.name}`],
        ['Place at LASER ON', `${hm(g.brg0)}° / ${g.R.toFixed(1)} NM from the target`],
        ['Heading', `${hdg} · ${kc} KCAS`],
        ['Target side', q.dir == 'R' ? 'Right' : 'Left'],
        orbit
          ? ['Orbit', `bank ${Math.round(g.bank)}° · ${g.g.toFixed(2)} G`]
          : ['Pass', `in ${LASE_CAP} s before, then turn ${away.toLowerCase()}`],
        ['TGP code', `${code} (the weapons of #1)`],
        [
          'Laser on',
          `${clk(t.on) ? clk(t.on) + ' · ' : ''}${relT(t.on)} the ${L.kind == 'mav' ? 'launch' : 'release'}`,
        ],
        ['Laser off', `${clk(t.off) ? clk(t.off) + ' · ' : ''}hold ${Math.round(t.hold)} s`],
        ['Weapon', `falls ${Math.round(L.fall)} s`],
      ],
      spacing: null,
      safety: [
        ...ck.red.map(x => [x, red]),
        ...ck.amb.map(x => [x, '#c27c0e']),
        ...calls.map(x => [x, '#1c2530']),
      ].slice(0, 9),
      offsets: [],
      notes: [
        (seatInfo().size > 3 ? '#4 lases for #2 with the code ' + laseCode(1) + '. ' : '') +
          me +
          ' lases by hand. BMS Cards · an estimate from the plan; check it in the game.',
      ],
    };
  }

  // ---------- the Attack card of the Kneeboard: the data of the role shown (atkcard.js draws it) ----------
  function atkData() {
    if (!res || res.error || !ctx.t) return null;
    LZ = laseNow();
    if (lasing()) return laseData();
    const r = res,
      v = r.v,
      m = st.inMode,
      g = ATK.includes(m) ? grpOf(m) : null,
      split = !!(g && g.split),
      who = split ? g.who : 'flight',
      vip = st.ref == 'vip' ? ctx.vipPos : null,
      PD0 = vrpMark(oa1Plan(r.draw || popupDraw(r, vip), r), r), // the VRP as on the page (1.5.0-beta.85: HADB and TOSS did not have it)
      ok = pts => pts.every(q => q && isFinite(q.n) && isFinite(q.e)),
      c = cardInfo(),
      nm = d => (d / FT_NM).toFixed(1) + ' NM';
    // the side profile, as on the page
    const spec = r.vert ? { ...r.vert } : popupSide(r);
    if (r.kind == 'toss') {
      const ig = spec.segs.find(z => z[0] == 'ingress'),
        pupX = ig ? ig[1][ig[1].length - 1][0] : 0,
        endX = Math.max(...spec.segs.flatMap(z => z[1].map(p => p[0]))),
        stub = Math.max(3000, Math.min(12000, (endX - pupX) * 0.35));
      spec.segs = spec.segs.map(z =>
        z[0] == 'ingress' ? [z[0], z[1].map(p => [Math.max(p[0], pupX - stub), p[1]])] : z
      );
    }
    const an = r.an,
      env = an && an.env,
      I = r.impacts || [],
      dI = env && I.length ? [I[0].d, I[I.length - 1].d].filter((d, i, a) => a.indexOf(d) === i) : [],
      domes = env && env.model ? dI.map(d => fragOutline(env.model, 0).map(([px, z]) => [d + px, z])) : [];
    // the other role's fragments across this attack's line, and the part of this path inside them if flown together
    const odomes = [],
      hot = [];
    if (GHO && GHO.env && GHO.env.model && GHO.r && GHO.r.impacts && isFinite(v.attackHeading)) {
      const A = (v.attackHeading * Math.PI) / 180,
        ux = Math.sin(A),
        uy = Math.cos(A),
        T = r.target,
        along = p => (p.e - T.e) * ux + (p.n - T.n) * uy,
        side = p => Math.abs((p.e - T.e) * uy - (p.n - T.n) * ux),
        GI = GHO.r.impacts;
      [GI[0], GI[GI.length - 1]]
        .filter((q, i, a) => a.indexOf(q) === i)
        .forEach(q => {
          const o = fragOutline(GHO.env.model, side(q)).map(([px, z]) => [along(q) + px, z]);
          if (o.length) odomes.push(o);
        });
      const hp = DC ? (g.who == 'lead' ? DC.hotA : DC.hotB) : [];
      let cur = [];
      (hp || []).forEach((p, i) => {
        if (i && dist(p, hp[i - 1]) > 600) {
          hot.push(cur);
          cur = [];
        }
        cur.push([along(p), p.alt]);
      });
      if (cur.length > 1) hot.push(cur);
    }
    // the gun and the rockets: the lowest altitude of the recovery in place of the MRA of the bombs (1.5.0-beta.85: the card had both, two numbers)
    const rec = v.rocket ? rocketOf(v).minRec : v.gun ? minRecovery(v.diveAngle) : null,
      mra = rec != null ? null : an && an.mra && an.mra.value ? an.mra.value : null;
    // an altitude of the attack (ft above the target): AGL, the MSL beside it when the elevation of the target is known (1.5.0-beta.82, user: every
    // altitude says its reference)
    const elA = tgtElv(),
      aglT = t => {
        const h = +String(t).replace(/\D/g, '');
        return t + ' ft AGL' + (elA != null && isFinite(h) ? ' (' + fmt(h + elA) + ' MSL)' : '');
      };
    // the parameters of this attack
    const rows =
      st.mode == 'popup'
        ? [
            ['Ingress', `${aglT(c.ia)} · ${c.is} KCAS`],
            ['Climb heading', c.ph],
            ['Climb angle', c.cl],
            ['Turn', c.tn],
            ['Pull-down alt.', aglT(c.pd)],
            ['Attack heading', c.ah],
            ['Dive angle', v.diveAngle + '°'],
            ['Tracking', v.timeOnFinal + ' s'],
            ['Release', `${aglT(c.rh)} · ${c.rs} KCAS`],
            ['Egress turn', egTurnTxt(v, 'egressG')],
          ]
        : st.mode == 'level'
          ? [
              ['Attack heading', c.ah],
              ['Line-up', nm((v.lineUpNm || 0) * FT_NM)],
              ['Release', `${aglT(c.rh)} · ${c.rs} KCAS`],
              ['Egress turn', `${v.side == 'left' ? 'Left' : 'Right'} ${v.egressAngle}° at ${v.turnG} G`],
              ...(DZ && grpOf('level').who == 'lead'
                ? deadCardRows(DZ, true)
                : DZ
                  ? deadCardRows(DZ, false)
                  : [['Egress', `${hm(v.egressHeading)}° · ${nm(v.egressRange || 0)}`]]),
            ]
          : st.mode == 'hadb'
            ? [
                ['Ingress', `${aglT(c.ia)} · ${c.is} KCAS`],
                ['Ingress heading', c.ph],
                ['Turn', c.tn],
                ['Aim-off', nm(v.aod)],
                ['Attack heading', c.ah],
                ['Dive angle', v.diveAngle + '°'],
                ['Tracking', v.timeOnFinal + ' s'],
                ['Release', `${aglT(c.rh)} · ${c.rs} KCAS`],
                ['Egress turn', egTurnTxt(v, 'egressG')],
              ]
            : [
                ['Ingress', `${aglT(c.ia)} · ${c.is} KCAS`],
                ['Ingress heading', c.ph],
                ['Turn', c.tn],
                ['Attack heading', c.ah],
                ['Release angle', v.releaseAngle + '°'],
                ['Pull-up distance', nm(v.pullDistance)],
                ['Release', `${aglT(c.rh)} · ${c.rs} KCAS`],
                ['Egress turn', egTurnTxt(v, 'egressG')],
              ];
    const lzT = lzCard();
    if (lzT) rows.push(['Laser', lzT]);
    // the spacing (split) and the safety
    const T = dcTexts(),
      LV = { bad: '#d03030', warn: '#c27c0e', ok: '#1f8a4c' },
      spacing = T
        ? {
            head: `${T.Sec} at ${T.at}, after the lead`,
            value: `+${DC.spacing} s`,
            by: T.setBy,
            text: T.state,
            col: LV[T.lv],
          }
        : null,
      safety = [];
    if (mra)
      safety.push([
        `MRA ${fmt(Math.round(mra))} ft AGL (${an.mra.by}) · release ${fmt(Math.round(v.releaseAltitude))} ft AGL${an.below ? ': BELOW the MRA' : ''}`,
        an.below ? '#d03030' : '#1c2530',
      ]);
    if (rec != null) safety.push([`Recovery not below ${fmt(rec)} ft AGL`, '#1c2530']);
    // the red lines of the Checks of the page (1.5.0-beta.85: a gun pass out of range had no warning on its card); the line of the ground comes with
    // groundFill, the cloud base has its own line on the Smart mission
    const warns = [...AGC.list, ...lzLead()]
      .filter(t => !/the ground|hides the target|^Cloud base/.test(t))
      .map(t => t.split(/\. (?=[A-Z])/)[0].replace(/\.$/, ''));
    warns.slice(0, 3).forEach(t => safety.push([t, '#d03030']));
    if (an && an.viol && !an.viol.ground)
      safety.push([`Inside the fragments of your bomb ${an.viol.t.toFixed(1)} s after the release`, '#d03030']);
    if (T) T.inside.forEach(t => safety.push([t, LV[T.lv]]));
    if (T && T.joined)
      safety.push(['Joined egress: visual rejoin, 500 ft of altitude between the two until visual', '#4a5568']);
    let offs = [];
    try {
      offs = Object.values(offsets())
        .filter(o => o && o.row)
        .map(o => [
          o.label,
          h3(+o.row.brg) + '°',
          fmt(Math.round(+o.row.rng)),
          o.alt !== undefined ? fmt(Math.round(o.alt)) : '',
        ]);
    } catch (e) {
      offs = [];
    }
    const sm = smartBase(r, PD0, spec, mra, offs, c, who, rec);
    if (warns.length) sm.warn = warns[0];
    return {
      sm,
      agb: agAttack(st.mode, mraOf(r), deps.night ? !!deps.night() : false), // the ROE of its Smart mission card
      gp: GP, // the points of the ground under this path (the line is added by groundFill, once their heights are read)
      role: who == 'flight' ? 'FLIGHT' : whoName(who),
      roleCol: who == 'lead' ? '#1d4ed8' : who == 'elem' ? '#b45309' : '#1f8a4c',
      title: (deps.title && deps.title()) || '',
      kind: c.label,
      target: (ctx.t.name || 'Target') + (ctx.sp && !/STPT\s*\d/.test(ctx.t.name || '') ? ' · STPT ' + ctx.sp.n : ''),
      leth:
        env && I.length ? { r: env.out, pts: [I[0], I[I.length - 1]].filter((q, i, a) => a.indexOf(q) === i) } : null,
      bomb: bombSel().label,
      segs: PD0.segs.filter(z => z[0] != 'ref' && ok(z[1])),
      marks: PD0.marks.filter(mk => mk[0] && isFinite(mk[0].n)).map(mk => [mk[0], mk[1]]),
      target0: r.target,
      other: GHO ? GHO.segs.filter(z => z[0] != 'fall').map(z => z[1]) : [],
      otherName: GHO ? whoName(GHO.who) : '',
      prof: {
        segs: [
          ...spec.segs,
          ...(env && an.path
            ? [
                [
                  'escape',
                  an.path
                    .filter(q => q.t <= an.window.to && q.x <= I[I.length - 1].d + env.out + 600)
                    .map(q => [q.x, q.alt]),
                ],
              ]
            : []),
        ],
        marks: spec.marks.map(mk => [mk[0], mk[1]]),
        domes,
        odomes,
        hot,
        mra,
        mraT: mra ? fmt(Math.round(mra)) + ' ft' : '',
      },
      rows,
      spacing,
      safety,
      offsets: offs,
      notes: ['BMS Cards · an estimate from the TO graphs and the plan; check it in the game.'],
    };
  }
  // ---- the Smart card of an attack (core/smartcard.js): the numbers of the attack ready, the terrain and the references read when the card is made
  const SHORT = {
    Release: 'REL',
    'Roll out': 'ROLL OUT',
    'PUP · pull-up': 'PUP',
    'VRP · turn': 'VRP',
    'Line-up': 'LINE-UP',
    MAP: '',
  };
  const short = l => {
    const t = String(l || '').split(' · ')[0];
    return SHORT[t] !== undefined ? SHORT[t] : t.toUpperCase();
  };
  // the weapon of the key box: the bomb chosen, else the first bomb of the loadout (number × name); a long name gives its designation (AGM-88 HARM -> AGM-88)
  const wpnName = n => {
    const t = String(n || '')
      .replace(/\s*\(.*\)$/, '')
      .trim();
    if (t.length <= 9) return t.toUpperCase();
    if (/camera/i.test(t)) return 'CAMERA';
    const code = /^[A-Z]{1,4}-?\d+[A-Z]{0,2}(?:\/[A-Z])?/i.exec(t);
    return (code ? code[0] : t.split(/\s+/)[0]).toUpperCase().slice(0, 9);
  };
  function wpnShort() {
    const b = bombSel();
    if (b.msl) {
      const w = ((deps.loadout && deps.loadout(0)) || []).find(z => z.name == b.label);
      return (w && w.n > 1 ? w.n + '×' : '') + wpnName(b.label);
    }
    if (b.manual) return wpnName(b.label);
    const L = (deps.loadout && deps.loadout(0)) || [],
      w =
        (b.loadout && L.find(z => wpnName(z.name) == wpnName(b.label))) ||
        L.find(z => /MK|GBU|CBU|BDU|BLU|AGM|JDAM|SDB|BOMB|M117|KAB|FAB/i.test(z.name)) ||
        L[0];
    return w ? (w.n > 1 ? w.n + '×' : '') + wpnName(w.name) : b.loadout ? wpnName(b.label) : '--';
  }
  // the line of the Maverick on the cards: the slant range of the launch, the time of flight, the missiles of the pass
  const mslFoot = (v, who) =>
    v.rocket
      ? ['ROCKETS', 'RELEASE ' + fmt(rocketOf(v).slant) + ' ft', 'RECOVER ' + fmt(rocketOf(v).minRec) + ' ft AGL']
      : v.gun
        ? ['GUN', 'OPEN FIRE ' + fmt(v.slant || 0) + ' ft', 'RECOVER ' + fmt(minRecovery(v.diveAngle)) + ' ft AGL']
        : [
            'MSL',
            'LAUNCH ' + (+v.mRange).toFixed(1) + ' NM',
            ...lzTail('TOF ' + Math.round(v.timeOfFall || 0) + ' s', +v.mN == 2 ? '2 × ' + v.mGap + ' s' : 'single'),
          ];
  // the last two rows of the column; with a laser weapon they share one row and the laser has the other (the column has three rows)
  const lzTail = (a, b) => (lzShort() ? [[a, b].filter(Boolean).join(' · '), lzShort()] : [a, b]);
  const rocketOf = v => rocketChecks({ dive: v.diveAngle, alt: v.releaseAltitude, tas: v.releaseSpeed });
  function smartBase(r, PD0, spec, mra, offs, c, who, rec = null) {
    const v = r.v,
      T = r.target,
      nmT = p => (p ? (dist(p, T) / FT_NM).toFixed(1) + ' NM' : '--'),
      tgt = ctx.t ? (ctx.sp && ctx.sp.n ? 'STPT ' + ctx.sp.n : ctx.t.name || 'TGT') : 'TGT',
      tot = deps.tot && ctx.sp ? deps.tot(ctx.sp.n) : '',
      wpn = wpnShort(),
      fz =
        r.fuze && r.fuze.ad1
          ? 'AD1 ' + r.fuze.ad1.delay + ' s' + (r.fuze.ad1.armed ? ' ARM' : ' SAFE')
          : r.fuze && r.fuze.burst
            ? 'BA ' + fmt(v.burstAltitude)
            : '',
      stick = v.ripplePulses > 1 ? v.ripplePulses + ' × ' + fmt(v.stickSpacing) + ' ft' : 'single',
      eg = hm(v.egressHeading) + '°', // the heading after the turn (the turn is on the classic card)
      kind = st.mode,
      red = mra != null && v.releaseAltitude < mra;
    // the plan: the segments of the page, the line to OA1 left out, the egress from the release
    const segs = PD0.segs.filter(z => z[0] != 'ref' && z[0] != 'lase' && !(z[0] == 'egress' && z[1][0] === T)); // the lasers of the deadeye: on the page only
    if (!segs.some(z => z[0] == 'egress' && z[1].length > 2) && r.egress) segs.push(['egress', r.egress.pts]);
    else if (!segs.some(z => z[0] == 'egress') && isFinite(v.egressHeading))
      segs.push(['egress', [r.release, project(r.release, v.egressHeading, Math.min(8000, v.egressRange || 8000))]]);
    const marks = PD0.marks
      .filter(m => m[0] && isFinite(m[0].n) && m[1] !== 'VIP')
      .map(m => [
        m[0],
        short(m[1]) +
          (m[1] == 'PUP' || m[1] == 'PUP · pull-up'
            ? ' ' + hm(v.pullHeading || v.ingressHeading || v.attackHeading) + '°'
            : ''),
        m[3] == 'dia' ? 'dia' : '',
      ])
      .map(m => (m[1] == 'REL' ? [m[0], 'REL ' + hm(v.attackHeading) + '°', m[2]] : m));
    // the side: as on the page (the escape of the fragments left out); x from the target, negative before it
    const sSegs = spec.segs.filter(z => z[0] != 'escape'),
      sMarks = spec.marks.map(mk => mk[0]),
      sLabels = spec.marks.map(mk => [
        mk[0][0],
        mk[0][1],
        short(mk[1]) + (/\d/.test(mk[1]) && !/\d/.test(short(mk[1])) ? ' ' + String(mk[1]).replace(/^[^\d]*/, '') : ''),
      ]);
    const elT = tgtElv(),
      alt = (l, h, bad = false) => mslKey(l, h, elT, bad);
    const DL = DZ && kind == 'level' && who != 'elem' && grpOf('level').who == 'lead',
      DE = DZ && kind == 'level' && !DL,
      e3 = '#' + (elemAc() + 1);
    const key = DL
      ? [
          ['TGT', tgt],
          ['TOT', tot || '--'],
          ['ATK HDG', hm(v.attackHeading) + '°'],
          ['CODE 1', String(DZ.code1)],
          ['CODE 2', String(DZ.code2)],
          ['REL ' + e3, '+' + DZ.q.spacing + ' s', DZ.t.short],
          alt('REL', v.releaseAltitude, red),
          mra ? alt('MRA', mra, true) : ['MRA', '--', true],
        ]
      : DE
        ? [
            ['TGT', tgt],
            ['TOT', tot || '--'],
            ['ATK HDG', hm(v.attackHeading) + '°'],
            ['CODE', String(DZ.code2)],
            ['LASER', '#1'],
            ['REL', '#1 +' + DZ.q.spacing + ' s', DZ.t.short],
            alt('REL', v.releaseAltitude, red),
            mra ? alt('MRA', mra, true) : ['MRA', '--', true],
          ]
        : kind == 'level'
          ? [
              ['TGT', tgt],
              ['TOT', tot || '--'],
              ['ATK HDG', hm(v.attackHeading) + '°'],
              ['WPN', wpn],
              ['VRP', nmT(r.vrp)],
              ['REL RNG', ((v.releaseRange || dist(r.release, r.target)) / FT_NM).toFixed(1) + ' NM'],
              alt('REL', v.releaseAltitude, red),
              mra ? alt('MRA', mra, true) : ['MRA', '--', true],
            ]
          : kind == 'popup'
            ? [
                ['TGT', tgt],
                ['TOT', tot || '--'],
                ['ATK HDG', hm(v.attackHeading) + '°'],
                ['WPN', wpn],
                ['PUP', nmT(r.pup)],
                alt('APEX', v.apexAltitude),
                alt('REL', v.releaseAltitude, red),
                rec != null ? alt('RECOVER', rec, true) : mra ? alt('MRA', mra, true) : ['MRA', '--', true],
              ]
            : kind == 'hadb'
              ? [
                  ['TGT', tgt],
                  ['TOT', tot || '--'],
                  ['ATK HDG', hm(v.attackHeading) + '°'],
                  ['WPN', wpn],
                  alt('ROLL-IN', v.ingressAltitude),
                  ['DIVE', v.diveAngle + '°'],
                  alt('REL', v.releaseAltitude, red),
                  rec != null
                    ? alt('RECOVER', rec, true)
                    : mra
                      ? alt('MRA', mra, true)
                      : ['SLANT', ((v.wheelRange || 0) / FT_NM).toFixed(1) + ' NM'],
                ]
              : [
                  ['TGT', tgt],
                  ['TOT', tot || '--'],
                  ['ATK HDG', hm(v.attackHeading) + '°'],
                  ['WPN', wpn],
                  ['PUP', nmT(r.pup)],
                  ['ANGLE', v.releaseAngle + '°'],
                  ['REL', ((v.releaseRange || 0) / FT_NM).toFixed(1) + ' NM'],
                  alt('MIN REL', v.minReleaseAltitude || v.releaseAltitude, true),
                ];
    const foot =
      kind == 'popup'
        ? [
            ['INGRESS', 'PULL ' + c.ph, c.is + ' KCAS', c.ia + ' ft AGL'],
            [
              'ROLL-IN',
              'CLIMB ' + c.cl,
              v.msl ? 'DIVE ' + v.diveAngle + '°' : 'AOD ' + fmt(v.aod) + ' ft',
              (v.msl && !v.gun ? 'LOCK ' : 'TRACK ') + v.timeOnFinal + ' s',
            ],
            v.msl || v.rocket
              ? mslFoot(v, who)
              : ['BOMB', 'TOF ' + (v.timeOfFall || 0).toFixed(1) + ' s', ...lzTail(fz, stick)],
          ]
        : DL
          ? [
              ['RUN-IN', 'HDG ' + c.ah, c.rs + ' KCAS', c.rh + ' ft AGL'],
              [
                'EYEBALL',
                'LEFT 90° ' + v.turnG + ' G',
                'ORBIT R ' + DZ.q.orbit.toFixed(1) + ' NM',
                'LASER 2 ON +' + Math.round(DZ.t.on2) + ' s',
              ],
              ['BOMB', 'TOF ' + (v.timeOfFall || 0).toFixed(1) + ' s', ...lzTail(fz, stick)],
            ]
          : DE
            ? [
                ['RUN-IN', 'HDG ' + c.ah, c.rs + ' KCAS', c.rh + ' ft AGL'],
                ['DEADEYE', 'LASER ARM OFF', "ARC: TGT AT 9 O'CLOCK", 'IN AT "CAPTURED"'],
                [
                  'BOMB',
                  'TOF ' + (v.timeOfFall || 0).toFixed(1) + ' s',
                  [fz, stick].filter(Boolean).join(' · '),
                  'LASER BY #1 · ' + DZ.code2,
                ],
              ]
            : kind == 'level'
              ? [
                  ['RUN-IN', 'HDG ' + c.ah, c.rs + ' KCAS', c.rh + ' ft AGL'],
                  [
                    'EGRESS',
                    (v.side == 'left' ? 'LEFT ' : 'RIGHT ') + v.egressAngle + '° ' + v.turnG + ' G',
                    'HDG ' + hm(v.egressHeading) + '°',
                    'LINE-UP ' + (v.lineUpNm || 0).toFixed(1) + ' NM',
                  ],
                  ['BOMB', 'TOF ' + (v.timeOfFall || 0).toFixed(1) + ' s', ...lzTail(fz, stick)],
                ]
              : kind == 'hadb'
                ? [
                    ['INGRESS', 'HDG ' + c.ph, c.is + ' KCAS', c.ia + ' ft AGL'],
                    [
                      'ROLL-IN',
                      'TURN ' + Math.round(v.turnAngle || 0) + '° ' + v.turnG + ' G',
                      v.msl ? 'DIVE ' + v.diveAngle + '°' : 'AOD ' + (v.aod / FT_NM).toFixed(1) + ' NM',
                      (v.msl && !v.gun ? 'LOCK ' : 'TRACK ') + v.timeOnFinal + ' s',
                    ],
                    v.msl || v.rocket
                      ? mslFoot(v, who)
                      : ['BOMB', 'TOF ' + (v.timeOfFall || 0).toFixed(1) + ' s', ...lzTail(fz, stick)],
                  ]
                : [
                    ['INGRESS', 'HDG ' + c.ph, c.is + ' KCAS', c.ia + ' ft AGL'],
                    [
                      'PULL-UP',
                      v.turnG + ' G to ' + v.releaseAngle + '°',
                      'PULL ' + ((v.pullDistance || 0) / FT_NM).toFixed(2) + ' NM',
                      'REL ' + c.rs + ' KCAS',
                    ],
                    ['BOMB', 'TOF ' + (v.timeOfFall || 0).toFixed(1) + ' s', ...lzTail(fz, stick)],
                  ];
    const oa = (offs || [])
      .slice(0, 2)
      .map(
        o =>
          o[0]
            .replace(/ · map$/, '')
            .replace(/ · STPT \d+ · release$/, '')
            .replace(/^TGT → VRP$/, st.mode == 'level' ? 'VRP' : '$&') +
          ' ' +
          o[1] +
          ' ' +
          o[2] +
          ' ft'
      ) // no "map": it cut the egress (1.5.0-beta.88)
      .join(' · ');
    // the view of the map of this page when the card is made (the zoom the pilot chose): the plan of the card shows the same ground
    let view = null;
    try {
      if (M && M.map && deps.fromLL && M.map.getContainer().clientWidth) {
        const b = M.map.getBounds(),
          K = 3280.84,
          P = [b.getSouthWest(), b.getNorthEast(), b.getNorthWest(), b.getSouthEast()]
            .map(q => deps.fromLL(q.lat, q.lng))
            .map(([gx, gy]) => ({ n: gy * K, e: gx * K }));
        // the view of the page is that of the role shown: the card of the other role keeps it only when its target is in it (deadeye: two targets)
        const ns = P.map(q => q.n),
          es = P.map(q => q.e);
        view =
          T.n >= Math.min(...ns) && T.n <= Math.max(...ns) && T.e >= Math.min(...es) && T.e <= Math.max(...es)
            ? P
            : null;
      }
    } catch (e) {
      view = null;
    }
    return {
      view,
      kind,
      title: 'ATK · ' + (c.label || kind.toUpperCase()) + (who == 'lead' ? ' · A' : who == 'elem' ? ' · B' : ''),
      right: (deps.tag && deps.tag()) || ((deps.title && deps.title()) || '').split(' · ')[0] || '',
      key,
      foot,
      last:
        DZ && kind == 'level'
          ? deadCallLines(deadCalls(DZ.t, DZ.code2, DZ.q.spacing, DZ.f2, DZ.lz2 ? DZ.B.start : 0), s =>
              deadClock(DZ, s)
            ).map(l => l.replace(/#3/g, e3))
          : (oa ? oa + ' · ' : '') + 'EGR ' + eg + ' · GS ' + Math.round(v.groundSpeed || 0) + ' kt',
      T,
      ingress: v.ingressAltitude,
      attack: v.attackHeading,
      segs,
      marks,
      side: {
        segs: sSegs,
        marks: sMarks,
        labels: sLabels,
        line: mra
          ? { h: mra, label: 'MRA ' + fmt(mra) }
          : kind == 'toss' && v.minReleaseAltitude
            ? { h: v.minReleaseAltitude, label: 'MIN REL ' + fmt(v.minReleaseAltitude) }
            : null,
      },
    };
  }
  // the card itself: the grid of the terrain of the plan view and the ground under the path, the references near the attack, then the drawing
  const PLAN_AR = 436 / 246;
  async function smartCard(sm, ar = 0) {
    const AR = ar || (sm.noSide ? SC_PLAN_STRIKE[2] / SC_PLAN_STRIKE[3] : PLAN_AR),
      T = sm.T,
      pts = [...sm.segs.flatMap(z => z[1]), ...sm.marks.map(m => m[0]), T].filter(p => p && isFinite(p.n)),
      [e0, e1, n0, n1] = sm.view ? planBox(sm.view, AR, 0) : planBox(pts, AR), // the zoom of the page, else the attack
      nx = 120,
      ny = Math.round(nx / AR),
      G = { e0, e1, n0, n1, nx, ny, h: /** @type {number[]} */ ([]) },
      q = [];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        q.push({ e: e0 + ((i + 0.5) / nx) * (e1 - e0), n: n1 - ((j + 0.5) / ny) * (n1 - n0) });
    // the path flown (the plan segments in order, without the fall and the egress), for the ground of the profile and the references
    const path = sm.segs
        .filter(z => !['fall', 'egress', 'ref'].includes(z[0]))
        .flatMap(z => z[1])
        .filter(p => p && isFinite(p.n))
        .concat([T]),
      dense = [];
    for (let i = 0; i + 1 < path.length; i++)
      for (let k = 0; k < 8; k++) {
        const a = path[i],
          b = path[i + 1],
          f = k / 8;
        dense.push({ n: a.n + (b.n - a.n) * f, e: a.e + (b.e - a.e) * f });
      }
    dense.push(T);
    let H = null;
    try {
      H = deps.elev ? await deps.elev([...q, T]) : null;
    } catch (e) {
      H = null;
    }
    // the ground of the side view in ft above the target, as the attack: the points of the ground check (groundFill, 1.5.0-beta.29), so that the
    // drawing shows the ground that the line of the card counts; none when the elevation of the target or of a point of the path is not known
    const tH = H ? H[q.length] : null,
      elev = tH == null ? null : Math.max(0, tH),
      ter = elev != null ? groundSide(sm.gr) : null;
    if (elev != null && H.length == q.length + 1)
      G.h = H.slice(0, q.length).map(h => (h == null ? null : Math.max(0, h)));
    // the references near the path (1.5 NM), the most useful first, at most 7
    let refs = [];
    try {
      const all = deps.refs ? (await deps.refs({ e0, e1, n0, n1 })) || [] : [],
        near = p => Math.min(...dense.map(d => Math.hypot(d.n - p.n, d.e - p.e))),
        PR = { city: 0, town: 1, airfield: 2, bridge: 3, sam: 4, unit: 4, obst: 5, obj: 6, village: 7 };
      refs = all
        .map(r => ({ ...r, d: near(r) }))
        .filter(r => r.d < 1.5 * FT_NM && dist(r, T) > 600)
        .sort((a, b) => (PR[a.k] ?? 9) - (PR[b.k] ?? 9) || a.d - b.d)
        .slice(0, 7);
    } catch (e) {
      refs = [];
    }
    const xMin = Math.min(...sm.side.segs.flatMap(z => z[1].map(p => p[0])));
    return {
      title: sm.title,
      right: sm.right,
      key: sm.key,
      side: { ...sm.side, ter, elev, x0: xMin, x1: 2500 },
      plan: {
        segs: sm.segs,
        marks: sm.marks,
        target: T,
        grid: elev != null && G.h.length ? G : null,
        ingress: sm.ingress,
        elev,
        refs,
        under: sm.under, // A-G > Strike: the runway, its sections, the other members
        dots: sm.dots,
        axes: sm.axes,
      },
      // A-G > Strike: the runway close, its sections, the impacts of each member and their axes
      rwy:
        sm.rwyView && sm.rwyView.length
          ? (() => {
              const [r0, r1, , r3] = planBox(sm.rwyView, SC_RWY[2] / SC_RWY[3], 0.1);
              return {
                title: sm.rwyTitle || 'RUNWAY · SECTIONS AND IMPACTS',
                box: [r0, r1, r3],
                segs: [], // the own run thin under the impacts: the runway and the sections stay readable
                marks: sm.rwyMarks || [],
                target: null,
                under: [
                  ...sm.under,
                  ...sm.segs.filter(z => z[0] != 'fall').map(([, pts]) => ({ pts, c: '#000000', w: 1.5 })),
                ],
                dots: (sm.dots || []).map(d => ({ ...d, r: (d.r || 2.5) + 1.5 })),
                axes: sm.rwyAxes,
                arrows: sm.rwyArrows || [],
              };
            })()
          : null,
      foot: sm.foot,
      noSide: !!sm.noSide,
      // the path under the ground (groundFill): its line in red in place of the last line
      last: sm.warn || sm.last,
      lastRed: !!sm.warn,
    };
  }
  // the target of an attack of a CAS flight (1.5.0-beta.86, user): the battalion of A-G > CAS in place of the objective at the steerpoint, that could be a
  // friendly one. Only for an attack on the CAS area (within CAS_KM of a CAS steerpoint, as the page looks for its battalion); the position and the
  // elevation are those of the aim point, and the line UNIT says how far from it the battalion was seen
  const CAS_KM = 5;
  function casPanel(sm, B, elev, atk) {
    const C = B.cas,
      T = sm.T;
    if (!C || !T) return null;
    const t = { x: T.e / FT_KM, y: T.n / FT_KM };
    if (!C.pts.some(p => Math.hypot(p.x - t.x, p.y - t.y) <= CAS_KM)) return null;
    const k = v => ((B.tgt && B.tgt.key.find(z => z[0] == v)) || [])[1] || '--',
      stpt = (sm.key.find(z => z[0] == 'TGT' || z[0] == 'STPT') || ['', 'TGT'])[1],
      nmi = C.at ? (Math.hypot(C.at.x - t.x, C.at.y - t.y) * FT_KM) / FT_NM : 0;
    return {
      label: 'TARGET',
      name: C.name || stpt,
      text: [
        C.seen,
        ...(k('LAT') != '--' ? [k('LAT') + ' ' + k('LONG')] : []),
        stpt + ' · ELEV ' + (elev != null ? fmt(elev) : k('ELEV')) + ' · ATK ' + atk,
        ...(nmi >= 0.3
          ? [
              'UNIT ' +
                nmi.toFixed(1) +
                ' NM ' +
                h3(toMag((Math.atan2(C.at.x - t.x, C.at.y - t.y) * 180) / Math.PI)) +
                '° FROM ' +
                stpt,
            ]
          : []),
        ...C.lines,
      ],
      sketch: false,
    };
  }
  // the combined Smart card of a role: the attack (its key numbers, its side profile) over the target, the weather over it and the ROE / SOP
  function comboOf(sm, A, B, A2 = null) {
    const tops = sm.side.segs.filter(z => z[0] != 'fall').flatMap(z => z[1].map(p => p[1])),
      top = tops.length ? Math.max(...tops) : 0,
      elev = A.side.elev,
      wAlt = windLevel(sm.ingress || 0, elev),
      W = B.wx ? wxAtTarget(B.wx, wAlt) : null,
      what =
        sm.kind == 'toss'
          ? 'BOMB TOP'
          : sm.kind == 'level'
            ? 'RELEASE'
            : sm.kind == 'hadb'
              ? 'ROLL-IN'
              : sm.kind == 'lase'
                ? 'LASER'
                : 'APEX',
      ftop =
        sm.kind == 'toss'
          ? (sm.side.segs.find(z => z[0] == 'fall') || [0, [[0, 0]]])[1].reduce((m, p) => Math.max(m, p[1]), 0)
          : top,
      check = W ? cloudCheck(what, ftop, W, elev, fmt, sm.kind == 'level' ? CEIL_LEVEL_AGL : undefined) : null;
    return {
      title: 'MISSION · ' + sm.title.replace(/^ATK · /, ''),
      right: sm.right,
      key: sm.key,
      mod: {
        kind: 'attack',
        label: 'ATTACK · ' + sm.title.replace(/^ATK · /, ''),
        side: A.side,
        plan: A2 ? { ...A2.plan, marks: A2.plan.marks } : null, // A-G > Strike: the plan in place of the side view (user, 2026-12-28)
        // the card makes them fit; the deadeye (two lines of calls) without the altitude of the run-in: REL is in the box at the top (1.5.0-beta.95)
        rows: [sm.foot.slice(0, 2), sm.foot.slice(2)].map((L, k) =>
          L.map((c, i) => c.slice(1, Array.isArray(sm.last) && !k && !i ? 3 : undefined).join(' ')).join(' · ')
        ),
      },
      tgt: B.tgt,
      sam: casPanel(sm, B, elev, hm(sm.attack) + '°'),
      wx: W,
      windLabel: 'WIND ' + wAlt / 1000 + 'k',
      check,
      roe: B.roe,
      last: [sm.last, sm.warn || ''], // the second line, red: the path under the ground
    };
  }
  // the Smart cards of the roles, in both looks: [{name, c, alt, dark, kind}] (the attack card, and the combined card when the base can be read)
  async function smartCards(L) {
    const out = [];
    let B = null;
    try {
      B = deps.combo ? await deps.combo() : null;
    } catch (e) {
      B = null;
    }
    for (const D of L) {
      if (!D || !D.sm) continue;
      const A = await smartCard(D.sm, D.sm.kind == 'lase' ? SC_PLAN_TALL[2] / SC_PLAN_TALL[3] : 0),
        mk = (f, data) => () => {
          const c = document.createElement('canvas');
          c.width = SC_W;
          c.height = SC_H;
          f(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), data);
          return c;
        };
      const nm = 'Smart · Attack · ' + D.role + (D.target ? ' · ' + D.target : ''),
        m1 = mk(drawSmartAttack, A);
      out.push({ name: nm, label: nm, c: m1(), alt: otherLook(m1), dark: cardDark(), sk: 'smart' });
      if (B) {
        // the ROE of the card are those of its attack; the datacard keeps its own until Fill datacard (1.5.0-beta.85, user)
        const roe = D.agb && deps.comboRoe ? deps.comboRoe(D.agb) || B.roe : B.roe,
          C = comboOf(
            D.sm,
            A,
            { ...B, roe },
            D.sm.noSide ? await smartCard(D.sm, SC_COMBO_PLAN[2] / SC_COMBO_PLAN[3]) : null
          ),
          m2 = mk(drawSmartCombined, C),
          n2 = 'Smart · Mission · ' + D.role + (D.target ? ' · ' + D.target : '');
        out.push({ name: n2, label: n2, c: m2(), alt: otherLook(m2), dark: cardDark(), sk: 'combo' });
      }
    }
    return out;
  }
  // the plan of a card on the map of the Map page: the lent map fitted to the card's points (in the middle band of the card's proportions), its
  // picture taken without the drawing of this page, the points in its pixels; the map goes back as it was
  async function snapPlan(D) {
    if (!M || !deps.snap || !D) return null;
    const { L, map, WL } = M,
      ll = p => deps.ll(p.n, p.e),
      pts = [...D.segs.flatMap(z => z[1]), ...D.other.flat(), D.target0].filter(p => p && isFinite(p.n));
    if (D.leth) D.leth.pts.forEach(q => [0, 90, 180, 270].forEach(b => pts.push(project(q, b, D.leth.r))));
    if (!pts.length) return null;
    const el = map.getContainer(),
      cw = el.clientWidth,
      ch = el.clientHeight,
      AR = 1520 / (D.noSide ? ATC_PH_TALL : 820),
      bw = Math.min(cw, ch * AR),
      bh = bw / AR,
      ox = (cw - bw) / 2,
      oy = (ch - bh) / 2,
      c0 = map.getCenter(),
      z0 = map.getZoom();
    WL.remove();
    try {
      map.fitBounds(L.latLngBounds(pts.map(ll)), {
        paddingTopLeft: [ox + 30, oy + 30],
        paddingBottomRight: [ox + 30, oy + 30],
        animate: false,
      });
      // the tiles of the new view
      await new Promise(r => setTimeout(r, 1200));
      const shot = await deps.snap(2);
      if (!shot) return null;
      const k = shot.canvas.width / cw,
        px = p => {
          const q = map.latLngToContainerPoint(ll(p));
          return [(q.x - ox) * k, (q.y - oy) * k];
        },
        t = D.target0,
        nmPx = t ? Math.hypot(...[0, 1].map(i => px(project(t, 0, FT_NM))[i] - px(t)[i])) : 0;
      const crop = document.createElement('canvas');
      crop.width = Math.round(bw * k);
      crop.height = Math.round(bh * k);
      crop.getContext('2d').drawImage(shot.canvas, -ox * k, -oy * k);
      return {
        img: crop,
        coast: shot.coast,
        lt: lightMap(map),
        segs: D.segs.map(([ph, a]) => [ph, a.map(px)]),
        marks: D.marks.map(([p, l]) => [px(p), l]),
        other: D.other.map(a => a.map(px)),
        tgt: t ? px(t) : null,
        leth: D.leth ? D.leth.pts.map(q => ({ c: px(q), r: (D.leth.r / FT_NM) * nmPx })) : [],
        nm: nmPx,
      };
    } catch (e) {
      return null;
    } finally {
      WL.addTo(map);
      map.setView(c0, z0, { animate: false });
    }
  }
  // Add card: the cards of the roles drawn and put into the Kneeboard
  async function addAtkCards(btn) {
    if (!deps.kbAdd) return;
    btn.disabled = true;
    try {
      const L = await cardsReady();
      if (!L.length) throw new Error('no attack to draw');
      // the classic card and the Smart card of each role, chosen on their pictures (the choice kept for the next time)
      let keep = { std: true, smart: true, combo: true };
      try {
        keep = { ...keep, ...JSON.parse(localStorage.getItem('atkcardkinds') || '{}') };
      } catch (e) {
        /* the default */
      }
      const list = await busyRun('Preparing the Attack cards…', async () => {
        const o = [];
        for (const D of L) {
          D.px = await snapPlan(D); // the loading bar of the map
          const mk = () => {
            const c = document.createElement('canvas');
            c.width = ATC_W;
            c.height = ATC_H;
            drawAtkCard(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), D);
            return c;
          };
          const nm = 'Attack · ' + D.role + (D.target ? ' · ' + D.target : '');
          o.push({
            kind: 'std',
            role: D.role,
            name: nm,
            label: 'Attack · ' + D.role,
            c: mk(),
            alt: otherLook(mk),
            on: keep.std,
          });
        }
        for (const z of await smartCards(L))
          o.push({
            ...z,
            kind: z.sk,
            label: (z.sk == 'combo' ? 'Smart mission · ' : 'Smart · ') + z.name.split(' · ')[2],
            on: z.sk == 'combo' ? keep.combo : keep.smart,
          });
        const rank = { combo: 0, smart: 1 }; // the Smart mission first, then the Smart cards, then the others
        return o.sort((a, b) => (rank[a.kind] ?? 2) - (rank[b.kind] ?? 2));
      });
      btn.disabled = false;
      const pick = await chooseCards(list, 'Add Attack cards to the Kneeboard');
      if (!pick.length) return;
      try {
        localStorage.setItem(
          'atkcardkinds',
          JSON.stringify({
            std: pick.some(z => z.kind == 'std'),
            smart: pick.some(z => z.kind == 'smart'),
            combo: pick.some(z => z.kind == 'combo'),
          })
        );
      } catch (e) {
        /* not kept */
      }
      const out = [];
      for (const z of pick) {
        const blob = await new Promise(r => z.c.toBlob(r, 'image/png'));
        if (!blob) continue;
        const alt = await new Promise(r => z.alt.toBlob(r, 'image/png'));
        const at = await deps.kbAdd(blob, z.name, alt, cardDark());
        out.push(z.label + ': ' + (at ? 'the ' + at.side + ' column, card ' + (at.row + 1) : 'among the unused cards'));
      }
      if (deps.toast)
        deps.toast(
          out.length +
            ' attack card' +
            (out.length > 1 ? 's' : '') +
            ' added to the Kneeboard. ' +
            out.join(' · ') +
            '.'
        );
    } catch (e) {
      if (deps.toast) deps.toast('The attack card could not be made: ' + ((e && e.message) || e), true);
    }
    btn.disabled = false;
    draw(true);
  }
  // every attack card, in both looks, for Add all cards of the Kneeboard: [{name, label, c, alt, dark}] (none without an attack: no target chosen, or a
  // steerpoint that is no target)
  async function allCards() {
    const m0 = st.mode,
      t0 = TABS;
    if (!ATK.includes(st.mode)) st.mode = ATK.includes(st.amode) ? st.amode : 'popup';
    try {
      compute();
      // a target chosen, or the first action steerpoint the page starts on (1.4.0-beta.41); not the first steerpoint of the route
      if (!ctx || !ctx.t || !(ctx.T.some(x => x.v === st.tgt) || (ctx.t.act != null && !BASIC.includes(ctx.t.act))))
        return [];
      const out = [],
        L = await cardsReady();
      for (const D of L) {
        D.px = await snapPlan(D);
        const mk = () => {
          const c = document.createElement('canvas');
          c.width = ATC_W;
          c.height = ATC_H;
          drawAtkCard(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), D);
          return c;
        };
        const nm = 'Attack · ' + D.role + (D.target ? ' · ' + D.target : '');
        out.push({ name: nm, label: nm, c: mk(), alt: otherLook(mk), dark: cardDark() });
      }
      return out.concat(await smartCards(L));
    } catch (e) {
      return [];
    } finally {
      if (TABS == t0) st.mode = m0; // a tab clicked meanwhile: its page stays
    }
  }
  // the cards of the roles: the flight, or the lead and the element of a split flight
  // the data of the cards with the ground: at the points of each role, then under its path
  async function cardsReady() {
    compute();
    await elevReady(true);
    if (laseSplit()) await laseReady();
    else if (st.mode == 'level') {
      // the ground of the own laser for each role
      const g = grpOf('level'),
        gps = [res && res.olz && res.olz.gp];
      if (g.split) gps.push(withGroup(g.who == 'lead' ? 'elem' : 'lead', () => res && res.olz && res.olz.gp));
      for (const q of gps)
        if (q && !LZH.has(q.key))
          try {
            await laseAsk(q);
          } catch (e) {
            /* not checked */
          }
    }
    return groundFill(atkCards());
  }
  function atkCards() {
    const m = st.inMode;
    compute();
    GHO = ghost();
    DC = deconfNow();
    if (!ATK.includes(m) || st.mode !== m || !grpOf(m).split) return [atkData()].filter(Boolean);
    const g = grpOf(m),
      out = [];
    ['lead', 'elem'].forEach(w => {
      if (g.who == w) {
        compute();
        GHO = ghost();
        DC = deconfNow();
        out.push(atkData());
      } else
        out.push(
          withGroup(w, () => {
            GHO = ghost();
            DC = deconfNow();
            return atkData();
          })
        );
    });
    // back to the role shown
    compute();
    GHO = ghost();
    DC = deconfNow();
    return out.filter(Boolean);
  }
  // a label of the map whose size is known (the same text with other figures) is not measured again: Leaflet measures each label when it is added, and each
  // time the browser lays out the whole page again (a dozen times at each step of a slider)
  const LSZ = new Map();
  function labTip(L, t, o) {
    const tip = L.tooltip(o).setContent(esc(t)),
      k = String(t).replace(/\d/g, '0'),
      make = tip._initLayout;
    tip._initLayout = function () {
      make.call(this);
      const c = this._container,
        z = LSZ.get(k);
      if (z)
        Object.defineProperties(c, {
          offsetWidth: { value: z[0], configurable: true },
          offsetHeight: { value: z[1], configurable: true },
        });
    };
    tip.on('add', () => LSZ.has(k) || LSZ.set(k, [tip._container.offsetWidth, tip._container.offsetHeight]));
    return tip;
  }
  function drawMap(r) {
    const { L, map, WL } = M,
      RN = map._wpR,
      v = r.v,
      vip = st.ref == 'vip' ? ctx.vipPos : null,
      ll = p => deps.ll(p.n, p.e),
      D0 = vrpMark(oa1Plan(r.draw || popupDraw(r, vip), r), r),
      Dp =
        vip && dist(vip, r.target) > 50 && !D0.marks.some(m => m[0] === vip)
          ? {
              ...D0,
              segs: [...D0.segs, ['ref', [vip, r.target]]],
              marks: [...D0.marks, [vip, 'VIP · reference', '#f0b040', 'big']],
            }
          : D0,
      mid = (a, b) => ({ n: (a.n + b.n) / 2, e: (a.e + b.e) / 2 }),
      azP = azOf(r),
      DA =
        azP && azP.mode == 'az' // the fall of a weapon with an azimuth: the turn, then the last leg on the azimuth
          ? {
              ...Dp,
              segs: Dp.segs.map(z => (z[0] == 'fall' ? ['fall', azP.pts.map(q => ({ n: q.y, e: q.x }))] : z)),
            }
          : Dp,
      LS = lasing() && LZ && LZ.g.ok ? LZ : null, // the designator shown: its path in colour, the attack of the lead white
      D = LS ? { segs: LS.segs, marks: LS.marks, arrows: [], labels: [] } : lasing() ? { segs: [], marks: [] } : DA,
      OTH = GHO
        ? { segs: GHO.segs, name: whoName(GHO.who) }
        : lasing()
          ? { segs: DA.segs.filter(z => z[0] != 'ref'), name: whoName('lead') }
          : LZ && LZ.g.ok
            ? { segs: LZ.segs, name: whoName('elem') + ' · LASE', at: LZ.on }
            : null;
    WL.clearLayers();
    const geo = [
        r.target,
        ...D.segs.filter(z => z[0] != 'ref').flatMap(z => z[1]),
        ...D.marks.filter(m => !vip || m[0] !== vip).map(m => m[0]),
        ...(lasing() ? [r.release] : r.oa2 ? [r.oa2] : []),
        ...(OTH && OTH.at ? OTH.segs.filter(z => z[0] != 'orbit').flatMap(z => z[1]) : []),
      ].filter(p => p && isFinite(p.n)),
      ext = Math.max(...geo.map(p => dist(p, r.target)));
    const farVip = !!vip && dist(vip, r.target) > 3 * ext + 5 * FT_NM,
      all = [...geo, ...(vip && !farVip ? [vip] : [])]; // a VIP far from the attack stays out of the fit: the view stays on the attack
    if (farVip)
      D.marks = D.marks.map(m =>
        m[0] === vip
          ? [
              m[0],
              'VIP · ' +
                (dist(vip, r.target) / FT_NM).toFixed(0) +
                ' NM ' +
                h3(bearing(r.target, vip)) +
                '° (off the view)',
              ...m.slice(2),
            ]
          : m
      );
    // the attack in red when the timing cannot clear the conflict with the other attack: its parameters have to change
    const redAll = dcLevel() == 'bad';
    const lt = lightMap(map); // a light map: full dark edges (core/mapink.js); the look only
    const line = (pts, k, w = 4) => {
      const c = redAll && k != 'ref' ? '#ff4d4d' : PH[k][1],
        d = PH[k][2],
        q = pts.map(ll);
      L.polyline(q, {
        renderer: RN,
        color: '#000',
        weight: w + 2,
        opacity: lt ? 0.85 : 0.4,
        dashArray: (lt && d) || null,
        interactive: false,
      }).addTo(WL);
      L.polyline(q, { renderer: RN, color: c, weight: w, dashArray: d || null, opacity: 1, interactive: false }).addTo(
        WL
      );
    };
    const dot = (p, fill, rad = 6, tip = '') => {
      const m = L.circleMarker(ll(p), {
        renderer: RN,
        radius: rad,
        fillColor: fill,
        fillOpacity: 1,
        color: '#111',
        weight: 2,
      }).addTo(WL);
      if (tip) m.bindTooltip(esc(tip));
    };
    const dia = (p, fill, tip) => {
      const m = L.marker(ll(p), {
        icon: L.divIcon({
          className: 'wpdia',
          html: `<i style="background:${fill}"></i>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
        keyboard: false,
        zIndexOffset: 500,
      }).addTo(WL);
      if (tip) m.bindTooltip(esc(tip));
    };
    const lab = (p, t, dir = 'right', off = [8, 0]) =>
      L.circleMarker(ll(p), { radius: 0, opacity: 0, fillOpacity: 0, interactive: false, renderer: RN })
        .bindTooltip(labTip(L, t, { permanent: true, direction: dir, className: 'wplab', offset: off }))
        .addTo(WL);
    const arrow = (a, b, k) =>
      L.marker(ll(mid(a, b)), {
        icon: L.divIcon({
          className: 'wparr',
          html: `<i style="border-bottom-color:${PH[k][1]};transform:rotate(${bearing(a, b).toFixed(0)}deg)"></i>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
        interactive: false,
        keyboard: false,
      }).addTo(WL);
    // distance rings around the target
    const spread = Math.max(...all.map(p => dist(p, r.target))) / FT_NM,
      ringStep = [1, 2, 5, 10, 20, 50].find(k => spread / k <= 5) || 50;
    for (let k = 1; k * ringStep <= spread + ringStep; k++) {
      L.circle(ll(r.target), {
        renderer: RN,
        radius: k * ringStep * 1852,
        color: lt ? '#3b4554' : '#cbd5e1',
        weight: 1,
        opacity: 0.7,
        dashArray: '3 5',
        fill: false,
        interactive: false,
      }).addTo(WL);
      lab(project(r.target, 0, k * ringStep * FT_NM), k * ringStep + ' NM', 'top', [0, 0]);
    }
    // the other group first, so the attack shown stays on top
    if (OTH) {
      OTH.segs
        .filter(z => z[0] != 'fall' && z[1].every(q => q && isFinite(q.n) && isFinite(q.e)))
        .forEach(([, pts]) => {
          const q = pts.map(ll);
          L.polyline(q, {
            renderer: RN,
            color: '#000',
            weight: 5,
            opacity: lt ? 0.85 : 0.45,
            interactive: false,
          }).addTo(WL);
          L.polyline(q, { renderer: RN, color: '#fff', weight: 3, opacity: 0.95, interactive: false }).addTo(WL);
        });
      const zn = GHO && fragZone(GHO.r, GHO.env);
      if (zn)
        zn.pts.forEach(q => {
          const o = {
            renderer: RN,
            radius: zn.out * 0.3048,
            color: '#fff',
            weight: 1.5,
            opacity: 0.9,
            dashArray: '4 5',
            fill: false,
            interactive: false,
          };
          if (lt) L.circle(ll(q), edgeOf(o)).addTo(WL);
          L.circle(ll(q), lt ? coreOf(o) : o).addTo(WL);
        });
      const g0 = OTH.at || (OTH.segs[0] && OTH.segs[0][1][0]);
      if (g0) lab(g0, OTH.name, 'left', [-8, 0]);
    }
    // the line of sight of the laser at LASER ON
    if (LZ && LZ.g.ok)
      L.polyline([ll(LZ.on), ll(r.target)], {
        renderer: RN,
        color: '#f43f5e',
        weight: 2,
        opacity: 0.8,
        dashArray: '3 6',
        interactive: false,
      }).addTo(WL);
    D.segs.forEach(
      ([k, pts]) =>
        pts.every(q => q && isFinite(q.n) && isFinite(q.e)) &&
        line(pts, k, k == 'lase' ? 6 : k == 'egress' || k == 'ref' || k == 'orbit' || k == 'laseout' ? 3 : 4)
    );
    (D.arrows || []).forEach(a => arrow(...a));
    (D.labels || []).forEach(a => lab(...a));
    const RIP = rippleOf(r) || r.impacts; // a ripple of two (JSOW, WCMD): its two impact points
    RIP.forEach(q =>
      dot(q, '#ff5d5d', 3, 'Impact ' + q.i + ' · ' + (q.d >= 0 ? '+' : '−') + fmt(Math.abs(q.d)) + ' ft')
    );
    const an = r.an,
      LQ = an && an.env ? [r.impacts[0], r.impacts[r.impacts.length - 1]].filter((q, i, a) => a.indexOf(q) === i) : [];
    lethN = LQ.length; // lethal radius around the first and the last impact of the stick
    if (an && an.env)
      LQ.forEach(q =>
        L.circle(ll(q), {
          renderer: RN,
          radius: an.env.out * 0.3048,
          color: '#ff3b3b',
          weight: 2,
          opacity: 0.95,
          fillColor: '#ff3b3b',
          fillOpacity: 0.07,
          interactive: false,
        }).addTo(WL)
      );
    const cb = cbuInfo(r);
    if (cb)
      RIP.forEach(q => {
        const c = project(q, v.attackHeading + 180, cb.shortBy);
        L.circle(ll(c), {
          renderer: RN,
          radius: (cb.diameter / 2) * 0.3048,
          color: '#ff5d5d',
          weight: 2,
          opacity: 0.9,
          dashArray: '6 5',
          fillColor: '#ff5d5d',
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(WL);
      });
    // the boresight point of the Maverick: with Edit points on it is dragged on the map (its bearing and range from its steerpoint follow)
    const bp = mav() && !lasing() && bsPoint(),
      bed = !!bp && !!(deps.isEdit && deps.isEdit()) && !!deps.fromLL;
    if (bp) {
      const m = L.marker(ll(bp.p), {
        icon: L.divIcon({
          className: 'wpdia wpbsg',
          html: '<i style="background:#f0b040"></i>',
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
        keyboard: false,
        draggable: bed,
        zIndexOffset: 600,
      }).addTo(WL);
      m.bindTooltip(esc('Boresight · STPT ' + bp.n + (bed ? ' · drag it' : ' · Edit points: On to drag it')));
      if (bed)
        m.on('dragend', () => {
          const q = m.getLatLng(),
            [gx, gy] = deps.fromLL(q.lat, q.lng),
            dn = gy * FT_KM - bp.at.n,
            de = gx * FT_KM - bp.at.e;
          st.bs.brg = Math.round((((Math.atan2(de, dn) * 180) / Math.PI) % 360) + 360) % 360;
          st.bs.nm = Math.min(BS_NM, Math.round((Math.hypot(dn, de) / FT_NM) * 10) / 10);
          st.applied = st.cleared = null;
          save();
          draw(false);
        });
    }
    D.marks.forEach(([p, label, fill, kind, dir, off, tip]) => {
      if (label == 'Boresight' && bp) return; // drawn above
      if (kind == 'dia') dia(p, fill, label);
      else dot(p, fill, kind == 'big' ? 7 : kind == 'small' ? 4 : kind == 'small5' ? 5 : 6, tip || label);
      if (label) lab(p, label, dir || 'right', off || [8, 0]);
    });
    dia(r.target, '#fff', ctx.t.name || 'Target');
    lab(r.target, ctx.t.name || 'Target', 'right', [14, -10]);
    if (!lasing() && (r.kind != 'toss' || !r.hasTurn) && r.oa2) {
      dia(r.oa2, '#a78bfa', 'OA2');
      lab(r.oa2, 'OA2');
    }
    if (fit) {
      fit = false;
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(all.map(ll)), { padding: [60, 60], maxZoom: 12, animate: false });
    }
  }
  function paint() {
    // another page of A-G is shown, or another tab (a drawing that comes late): the map stays where it is
    if (!deps.root.querySelector('#wpp') || deps.root.closest('.hide')) return;
    loadWarn();
    const root = deps.root,
      ok = res && !res.error,
      hid = (id, h) => {
        const e = root.querySelector(id);
        if (e) e.hidden = h;
      };
    hid('#wpmc', !ok);
    hid('#wpic', !ok || (wpn() && !lasing())); // the Maverick and the gun: no impact pattern of a stick
    hid('#wpe', ok || !ctx.t || !ctx.ref);
    const eb = root.querySelector('#wpe');
    if (eb && !ok) eb.innerHTML = res && res.error ? `<div class="wperr">${esc(res.error)}</div>` : '';
    root.querySelector('#wpp').innerHTML = ok
      ? lasing()
        ? laseLine()
        : pattern(res) + (DZ ? deadLine(DZ) : ownLine(res.olz))
      : '';
    const pic = root.querySelector('#wpp .wppimg');
    if (pic && OBJNOW) pic.appendChild(OBJNOW);
    root.querySelector('#wpl1').innerHTML = ok ? legend(legendKeys(true)) : '';
    if (!ok) return;
    if (!M) {
      if (!failed && !pend)
        pend = ensureMap().then(() => {
          pend = null;
          if (M) paint();
          else if (failed) {
            const n = root.querySelector('#wpmn');
            if (n) n.textContent = mapNote;
          }
        });
      return;
    }
    M.map.invalidateSize();
    applyOp();
    if (seen && seen != viewKey()) fit = true; // another flight or another target: the map goes to its plan
    drawMap(res);
    seen = viewKey();
  }

  // ---------- the buildings of the target under the Impact pattern (1.5.0-beta.82, user: as the runway of the Strike page) ----------
  // The objective at the target (deps.objAt: the features of the Target page), read once for a place; its picture (planPicture of the Target page) turned
  // so that the attack heading points right, made once for an objective and a heading, then scaled in the pattern to its distances.
  let OBJ = { key: '', data: null, busy: false };
  const OBJ_NEAR = 0.5; // km: a feature of the objective this near the target (ESTIMATED, a choice: BMS puts the target steerpoint on the objective)
  // The canvas goes in the page as it is (1.5.0-beta.97): a PNG of it at each degree of the heading took more than half of the time of a step
  const OBJPIC = new Map(); // key -> {c (the canvas), wk (km across the picture), id (the objective and the place)}
  let OBJNOW = null; // the canvas of the pattern being drawn: paint() puts it in the page
  let OBJSEEN = ''; // the objective drawn last in the pattern: a new one fades in
  function objLoad() {
    if (!ctx || !ctx.t || !deps.objAt) return null;
    const key = Math.round(ctx.t.n) + ',' + Math.round(ctx.t.e) + '|' + (deps.rwySig ? deps.rwySig() : '');
    if (OBJ.key === key) return OBJ.data;
    OBJ = { key, data: null, busy: true };
    Promise.resolve(deps.objAt(ctx.t.e / FT_KM, ctx.t.n / FT_KM))
      .catch(() => null)
      .then(d => {
        if (OBJ.key !== key) return;
        // the target on the objective: a feature within OBJ_NEAR of it (an objective farther away, a village near a unit, is not the target)
        const tx = ctx && ctx.t ? [ctx.t.e / FT_KM, ctx.t.n / FT_KM] : null,
          on = d && d.feats && tx && d.feats.some(f => Math.hypot(f.x - tx[0], f.y - tx[1]) < OBJ_NEAR);
        OBJ = { key, data: on ? d : null, busy: false };
        if (OBJ.data && ATK.includes(st.mode)) paint();
      });
    return null;
  }
  function objPic(t, hdg, spanFt) {
    const d = objLoad();
    if (!d || typeof document == 'undefined') return null;
    const h = Math.round(((hdg % 360) + 360) % 360),
      c = [t.e / FT_KM, t.n / FT_KM],
      need = Math.ceil((spanFt * 1.2) / 3280.84 / 0.25) * 0.25, // km: the picture covers the pattern, in steps of 250 m (not made again at each slider step)
      key = d.id + '|' + c.map(v => v.toFixed(3)) + '|' + h + '|' + need;
    if (OBJPIC.has(key)) return OBJPIC.get(key);
    let ex = 0.3;
    for (const f of d.feats) ex = Math.max(ex, Math.hypot(f.x - c[0], f.y - c[1]));
    // the whole objective around the target, 0.6-4 km across (the picture of the Target page is 2160 x 1040)
    const wk = Math.max(need, 0.6, Math.min(4, ex * 2 * 1.2)),
      box = rotBox(c[0], c[1], wk, (wk * 1040) / 2160, h - 90),
      p = planPicture(d.feats, d.c, d.id || 1, [], null, box, d.air, d.around || [], d.wood || []),
      out = { c: p.c, wk, id: d.id + '|' + c.map(v => v.toFixed(3)) };
    if (OBJPIC.size > 3) OBJPIC.clear(); // 9 MB each
    OBJPIC.set(key, out);
    return out;
  }

  // ---------- impact pattern: the stick seen along the attack line, scaled to its own length ----------
  const PAT_MIN = 2400; // ft across the pattern at least (ESTIMATED: a choice of the drawing, the size of a target and its stick)
  function pattern(r) {
    const cb = cbuInfo(r),
      v = r.v,
      I = r.impacts,
      W = 700,
      H = 150,
      L = Math.max(v.stickLength, 100);
    let x0 = Math.min(0, I[0].d - (cb ? cb.shortBy + cb.diameter / 2 : 0)) - L * 0.25 - 60,
      x1 = Math.max(0, I[I.length - 1].d + (cb ? cb.diameter / 2 : 0)) + L * 0.25 + 60;
    // 2 400 ft at least (about 730 m): the buildings of the target around a short stick (1.5.0-beta.82; before, a single bomb showed about 400 ft)
    const grow = Math.max(0, PAT_MIN - (x1 - x0)) / 2;
    x0 -= grow;
    x1 += grow;
    const X = d => 30 + ((d - x0) / (x1 - x0)) * (W - 60),
      y = 70,
      pair = v.releaseMode == 'pair';
    const marks = I.map(
      q =>
        (pair ? [-7, 7] : [0])
          .map(
            o =>
              `<circle cx="${X(q.d).toFixed(1)}" cy="${y + o}" r="5" fill="#ff5d5d" stroke="#111" stroke-width="1.5"/>`
          )
          .join('') + `<text x="${X(q.d).toFixed(1)}" y="${y + 28}" text-anchor="middle">${q.i}</text>`
    ).join('');
    const ticks = I.map(
      q =>
        `<text x="${X(q.d).toFixed(1)}" y="${y - 16}" text-anchor="middle" fill="#8b98a8">${q.d >= 0 ? '+' : '−'}${fmt(Math.abs(q.d))}</text>`
    ).join('');
    // a CBU (1.5.0-beta.83, user): the area of the bomblets to scale, a circle around the point under the burst, over the buildings of the target
    const pxFt = (W - 60) / (x1 - x0),
      foot = cb
        ? `<g clip-path="url(#wppc)">${I.map(q => {
            const c = X(q.d - cb.shortBy).toFixed(1);
            return `<circle cx="${c}" cy="${y}" r="${((cb.diameter / 2) * pxFt).toFixed(1)}" fill="#ff5d5d" fill-opacity=".16" stroke="#ff5d5d" stroke-width="1.5" stroke-dasharray="6 4"/><path d="M${+c - 5} ${y - 5} l10 10 m0 -10 l-10 10" stroke="#ff5d5d" stroke-width="2"/>`;
          }).join('')}</g>`
        : '';
    const gap = I.length > 1 ? v.stickSpacing / v.groundSpeed / FT_KT : 0;
    // the buildings of the target at the scale of the pattern, the target at X(0), the attack heading to the right
    const op = ctx && ctx.t && isFinite(v.attackHeading) ? objPic(ctx.t, v.attackHeading, x1 - x0) : null,
      pw = op ? (op.wk * 1000 * 3.28084 * (W - 60)) / (x1 - x0) : 0,
      bg = op
        ? `<foreignObject class="wppimg${op.id != OBJSEEN ? ' wnew' : ''}" clip-path="url(#wppc)" x="${(X(0) - pw / 2).toFixed(1)}" y="${(y - (pw * 1040) / 2160 / 2).toFixed(1)}" width="${pw.toFixed(1)}" height="${((pw * 1040) / 2160).toFixed(1)}" opacity=".55"></foreignObject>`
        : '';
    OBJSEEN = op ? op.id : '';
    OBJNOW = op ? op.c : null;
    return `<svg viewBox="0 0 ${W} ${H}" class="wpp" role="img" aria-label="Where the bombs of the stick hit"><rect width="${W}" height="${H}" rx="6" fill="#0f1419"/><clipPath id="wppc"><rect width="${W}" height="${H}" rx="6"/></clipPath>${bg}
      <path d="M30 ${y} H${W - 30}" stroke="#2a3441" stroke-width="2"/><path d="M${W - 30} ${y} l-9 -5 v10z" fill="#2a3441"/>
      <g font-family="system-ui,sans-serif" font-size="11" fill="#cfd8e2"><path d="M${X(0)} ${y - 26} V${y + 20}" stroke="#fff" stroke-dasharray="3 3"/><path d="M${X(0)} ${H - 24} l6 6 l-6 6 l-6 -6z" fill="#fff" stroke="#111"/><text x="${X(0) + 10}" y="${H - 8}" fill="#fff">target</text><text x="${W - 34}" y="${y - 30}" text-anchor="end" fill="#8b98a8">attack heading →</text>${ticks}${marks}${foot}</g></svg>
      <div class="hint" style="margin-top:6px">${I.length} pulse${I.length > 1 ? 's' : ''} × ${pair ? 'pair' : 'single'} · stick ${fmt(v.stickLength)} ft${I.length > 1 ? ` · every ${gap.toFixed(2)} s` : ''} ${cb ? ` · CBU footprint ${fmt(cb.diameter)} ft (red circles, × under the burst)` : ''}${r.an && r.an.env ? ` · lethal radius ${fmt(r.an.env.out)} ft around each impact for ${Math.round(r.an.env.t)} s after the last (red circles on the map)` : ''} · ${v.stickMode == 'mid' ? 'target in the middle of the stick' : 'first bomb on the target'}${pair ? ' · the sideways gap of a pair is not shown' : ''}</div>`;
  }

  // ---------- side profile ----------
  // the side view of the page (Vertical envelope): the pop-up's from popupSide (popup.js), HADB and TOSS from their engines
  function profile(r) {
    const spec = r.vert ? { ...r.vert, tgt: 'TGT' } : popupSide(r);
    // the second Maverick: its launch point L2 on the dive line and its missile to the target
    const m2 = mav2(r);
    if (m2) {
      const p2 = [-m2.h, m2.alt];
      spec.segs = [...spec.segs, ['fall', [p2, [0, 0]]]];
      spec.marks = [...spec.marks, [p2, 'L2 ' + fmt(m2.alt), '#4aa3ff', 6, 14]];
    }
    if (r.kind == 'toss') {
      // the long level ingress is cut to a short stub (the pull-up and the fall are what matters)
      const ig = spec.segs.find(z => z[0] == 'ingress'),
        pupX = ig ? ig[1][ig[1].length - 1][0] : 0,
        endX = Math.max(...spec.segs.flatMap(z => z[1].map(p => p[0]))),
        stub = Math.max(3000, Math.min(12000, (endX - pupX) * 0.35));
      spec.segs = spec.segs.map(z =>
        z[0] == 'ingress' ? [z[0], z[1].map(p => [Math.max(p[0], pupX - stub), p[1]])] : z
      );
    }
    // the ground under the path (1.5.0-beta.29): the point too near the ground is in the drawing, the ingress drawn back to it when it is before it
    const gr = ATK.includes(st.mode) ? groundNow(GP) : null,
      low = gr && gr.c && gr.c.bad ? gr.c.low : null,
      gIn = spec.segs.findIndex(z => z[0] == 'ingress');
    if (low && low.k == 'ingress' && gIn >= 0 && low.x - 600 < spec.segs[gIn][1][0][0]) {
      const a = spec.segs[gIn][1];
      spec.segs = spec.segs.map((z, i) => (i == gIn ? [z[0], [[low.x - 600, a[0][1]], ...a]] : z));
    }
    // OA1 in the side view (small isosceles triangle): top of climb = the pull-down point; PUP; the aim-off point on the ground past the target; the line-up point on the ingress
    const ig0 = spec.segs.find(z => z[0] == 'ingress'),
      igEnd = ig0 && ig0[1][ig0[1].length - 1],
      igStart = ig0 && ig0[1][0];
    let oa1 = null;
    if (st.mode == 'level') oa1 = [-r.v.releaseRange, r.v.releaseAltitude];
    else if (oa1Top())
      oa1 =
        st.mode == 'popup'
          ? [spec.marks.find(m => /^PDWN/.test(m[1]))[0][0], r.v.pulldownAltitude]
          : igEnd
            ? [igEnd[0], igEnd[1]]
            : null;
    else oa1 = st.mode == 'popup' ? [r.v.aod, 0] : igStart ? [Math.min(igEnd[0], igStart[0] + 6000), igStart[1]] : null;
    const an = r.an,
      env = an && an.env,
      I = r.impacts,
      dI = env ? [I[0].d, I[I.length - 1].d].filter((d, i, a) => a.indexOf(d) === i) : [];
    const epath =
      env && an.path ? an.path.filter(q => q.t <= an.window.to && q.x <= I[I.length - 1].d + env.out + 600) : []; // the escape path, until it has left the zone to the side
    const pts = [
      ...spec.segs.flatMap(z => z[1]),
      ...(oa1 ? [oa1] : []),
      ...(env
        ? [
            [I[0].d - env.out, 0],
            [I[I.length - 1].d + env.out, 0],
            [I[0].d, env.up],
          ]
        : []),
      ...epath.map(q => [q.x, q.alt]),
    ];
    const x0 = Math.min(...pts.map(p => p[0])) - 300,
      x1 = Math.max(400, ...pts.map(p => p[0])),
      ter = (groundSide(gr) || []).filter(p => p[0] >= x0 && p[0] <= x1),
      top = Math.max(...pts.map(p => p[1]), ...ter.map(p => p[1])),
      ymax = Math.max(top, r.mat && !r.mat.missing ? Math.min(r.mat.samMax, top * 1.25) : 0) * 1.15;
    let W = 360,
      H,
      sx,
      sy;
    if (r.kind == 'toss') {
      const s = Math.min((620 - 56) / (x1 - x0), (520 - 44) / ymax);
      W = Math.max(360, Math.round((x1 - x0) * s + 56));
      H = Math.max(220, Math.round(ymax * s + 44));
      sx = sy = s;
    } // kept to scale: at most 620 x 520, readable at any length; the view scrolls sideways
    else {
      H = Math.round(Math.min(2000, Math.max(190, (ymax * (W - 56)) / (x1 - x0) + 44)));
      sx = (W - 56) / (x1 - x0);
      sy = (H - 44) / ymax;
    } // the others grow downwards with the page (44 px of free space on the right: the fall is not glued to the border)
    const px = q => 12 + (q - x0) * sx,
      py = q => H - 22 - q * sy;
    const path = a => 'M' + a.map(p => px(p[0]).toFixed(1) + ' ' + py(p[1]).toFixed(1)).join(' L');
    const dot = (p, c, rr = 4) =>
      `<circle cx="${px(p[0]).toFixed(1)}" cy="${py(p[1]).toFixed(1)}" r="${rr}" fill="${c}"/>`;
    const tx = (p, t, dx = 6, dy = -6) =>
      `<text x="${(px(p[0]) + dx).toFixed(1)}" y="${(py(p[1]) + dy).toFixed(1)}">${esc(t)}</text>`;
    let grid = '';
    const step = ymax > 24000 ? 8000 : ymax > 12000 ? 4000 : ymax > 6000 ? 2000 : ymax > 2500 ? 1000 : 500;
    for (let a = step; a < ymax; a += step)
      grid += `<path d="M0 ${py(a).toFixed(1)} H${W}"/><text x="3" y="${(py(a) - 2).toFixed(1)}" stroke="none">${fmt(a)}</text>`;
    let bubble = '';
    if (r.mat && !r.mat.missing && r.mat.chord) {
      const m = r.mat,
        a = Math.max(x0, m.chord[0]),
        b = Math.min(x1, m.chord[1]),
        sTop = Math.min(m.samMax, (ymax / 1.15) * 1.1);
      if (b > a)
        bubble = `<rect x="${px(a).toFixed(1)}" y="${py(sTop).toFixed(1)}" width="${(px(b) - px(a)).toFixed(1)}" height="${Math.max(2, py(m.samMin) - py(sTop)).toFixed(1)}" rx="10" fill="#ff5d5d" fill-opacity=".14" stroke="#ff5d5d" stroke-dasharray="5 4"/><text x="${(px(a) + 8).toFixed(1)}" y="${(py(sTop) + 13).toFixed(1)}" fill="#ff9d9d" font-size="10" font-family="system-ui,sans-serif">SAM WEZ ${fmt(m.samMin)}–${fmt(m.samMax)} ft</text>`;
    }
    // the maximum fragment envelope of the graph (frag.js) around an impact, in the attack's vertical plane
    const domePath = d => {
      const a = env.model ? fragOutline(env.model, 0).map(([x, z]) => [d + x, z]) : [];
      return a.length ? path(a) + ' Z' : '';
    };
    const dome = env
      ? dI
          .map(
            d =>
              `<path d="${domePath(d)}" fill="#ff5d5d" fill-opacity=".09" stroke="#ff5d5d" stroke-width="1.4" stroke-dasharray="2 3"/>`
          )
          .join('') +
        `<g fill="#ff8a8a" font-size="10" font-family="system-ui,sans-serif">${tx([dI[0], env.up], 'lethal ' + Math.round(env.t) + ' s', -14, -6)}</g>`
      : '';
    // the lethal zone of the other attack across this attack's line (x along the attack heading from the target), and where this attack enters it
    let gdome = '',
      gin = '';
    if (GHO && GHO.env && GHO.r && GHO.r.impacts && GHO.r.impacts.length && r.target && isFinite(r.v.attackHeading)) {
      const A = (r.v.attackHeading * Math.PI) / 180,
        ux = Math.sin(A),
        uy = Math.cos(A),
        T = r.target,
        ge = GHO.env,
        GI = GHO.r.impacts,
        along = p => (p.e - T.e) * ux + (p.n - T.n) * uy,
        side = p => Math.abs((p.e - T.e) * uy - (p.n - T.n) * ux);
      [GI[0], GI[GI.length - 1]]
        .filter((q, i, a) => a.indexOf(q) === i)
        .forEach(q => {
          const h = side(q),
            d = along(q),
            a = ge.model ? fragOutline(ge.model, h).map(([x, z]) => [d + x, z]) : [];
          if (a.length)
            gdome += `<path d="${path(a)} Z" fill="#f0c040" fill-opacity=".08" stroke="#f0c040" stroke-width="1.4" stroke-dasharray="2 3"/>`;
        });
      const lead = grpOf(st.inMode).who == 'lead',
        mine = lead ? 'A' : 'B',
        hotP = DC ? (lead ? DC.hotA : DC.hotB) : [];
      // the part of this path inside the other's fragments if the two flew together: what the spacing keeps it out of
      if (hotP && hotP.length) {
        const runs = [];
        let cur = [];
        hotP.forEach((p, i) => {
          if (i && dist(p, hotP[i - 1]) > 600) {
            runs.push(cur);
            cur = [];
          }
          cur.push([along(p), p.alt]);
        });
        runs.push(cur);
        gin += runs
          .filter(r => r.length > 1)
          .map(
            r =>
              `<path d="${path(r)}" fill="none" stroke="#ff9f1c" stroke-width="4" stroke-linecap="round" opacity=".85"><title>Inside the fragments of the ${lead ? secName() : 'lead'} if the two flew together: the spacing keeps you out</title></path>`
          )
          .join('');
      }
      // the point that sets the spacing, when it is on this path
      const by = DC && DC.by;
      if (by && !by.air && by.me == mine && by.p) {
        const x = along(by.p);
        if (x >= x0 && x <= x1 && by.p.alt <= ymax)
          gin += `<circle cx="${px(x).toFixed(1)}" cy="${py(by.p.alt).toFixed(1)}" r="7" fill="none" stroke="#ff9f1c" stroke-width="2.2"><title>This point sets the spacing: +${DC.spacing} s after the lead</title></circle><text x="${(px(x) + 10).toFixed(1)}" y="${(py(by.p.alt) - 8).toFixed(1)}" fill="#ffb55c" font-size="11" font-weight="700" font-family="system-ui,sans-serif">+${DC.spacing} s</text>`;
      }
    }
    const seg4 = (d, k) =>
      `<path d="${d}" fill="none" stroke="${PH[k][1]}" stroke-width="2.6"${PH[k][2] ? ` stroke-dasharray="${PH[k][2]}"` : ''}/>`;
    // the ground over the level of the target, under the path; the point of the path too near it circled in red. They fade in when they come, not at
    // each drawing of the page
    const gq = ter.map(p => [p[0], Math.max(0, p[1])]),
      gOn = gq.length > 1 && gq.some(p => p[1] > 0),
      gNew = gOn && gSeen.g !== GP.ctx,
      lNew = !!low && !gSeen.l,
      ground = gOn
        ? `<g class="wpgnd${gNew ? ' new' : ''}"><path d="${path([[gq[0][0], 0], ...gq, [gq[gq.length - 1][0], 0]])} Z" fill="#3a4350"/><path d="${path(gq)}" fill="none" stroke="#7a8696" stroke-width="1"/></g>`
        : '',
      lowC = low
        ? `<circle class="wpgl${lNew ? ' new' : ''}" cx="${px(low.x).toFixed(1)}" cy="${py(low.alt).toFixed(1)}" r="7" fill="none" stroke="#ff5d5d" stroke-width="2.2"><title>${esc(gr.line)}</title></circle>`
        : '';
    gSeen = { g: gOn ? GP.ctx : '', l: !!low };
    return `<div class="wpvs"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="wpv"${r.kind == 'toss' && W > 360 ? ' data-wide' : ''} role="img" aria-label="Side profile of the attack">
      <rect width="${W}" height="${H}" rx="6" fill="#0f1419"/>${ground}<path d="M0 ${py(0)} H${W}" stroke="#2a3441"/><g stroke="#2a3441" stroke-dasharray="2 4" fill="#8b98a8" font-size="9" font-family="system-ui,sans-serif">${grid}</g>
      ${bubble}${gdome}${dome}${spec.segs.map(([k, a]) => seg4(path(a), k)).join('')}${epath.length > 1 ? seg4(path(epath.map(q => [q.x, q.alt])), 'escape') : ''}${lowC}${an && an.viol && !an.viol.ground ? `<circle cx="${px(an.viol.x).toFixed(1)}" cy="${py(an.viol.alt).toFixed(1)}" r="7" fill="none" stroke="#ff5d5d" stroke-width="2.2"><title>Inside the lethal zone ${an.viol.t.toFixed(1)} s after the release</title></circle>` : ''}${gin}${spec.marks.map(m => dot(m[0], m[2])).join('')}${oa1 ? `<path d="M${px(oa1[0]).toFixed(1)} ${(py(oa1[1]) - 7).toFixed(1)} l5.5 12 h-11z" fill="#a78bfa" stroke="#111" stroke-width="1.5"><title>OA1</title></path>` : ''}<path d="M${px(0)} ${py(0) - 6} l6 6 l-6 6 l-6 -6z" fill="#fff" stroke="#111" stroke-width="1.5"/>
      <g fill="#9aa8b8" font-size="10" font-family="system-ui,sans-serif" stroke="#10151c" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${spec.marks.map(m => tx(m[0], m[1], m[3] === undefined ? 6 : m[3], m[4] === undefined ? -6 : m[4])).join('')}${oa1 ? tx(oa1, 'OA1', 8, 14) : ''}${tx([0, 0], spec.tgt, -70, -8)}</g></svg></div>${legend(legendKeys(false))}`;
  }

  // ---------- NAV OFFSETS ----------
  // the ground (ft MSL) at a point of the attack: by its place (the points of the other role of a split flight are others), else the height read last (on the
  // page while a slider moves)
  // A-G > Strike (1.5.0-beta.85): there is no attack result; its elevation is the one of the target of #1 (SKT), read by skElev
  const elv = k => {
    if (st.mode == 'strike') {
      const h = k == 'tgt' && SKT ? ELP.get(plc(SKT)) : undefined;
      return has(h) ? h : undefined;
    }
    const p = res && !res.error && elPts(res)[k],
      at = p ? plc(p) : '';
    if (ELP.has(at)) return has(ELP.get(at)) ? ELP.get(at) : undefined;
    return el && has(el[k]) ? el[k] : undefined;
  };
  // the game loads the pull-up point and the OA rows only on the route steerpoints 1-24 (25 is the bullseye): the DTC entry writes the NAV OFFSETS, the Manual entry never does
  const routeOk = () => !!(ctx && ctx.t && ctx.t.group == 'Flight plan' && ctx.t.stpt >= 1 && ctx.t.stpt <= 24);
  const writable = () => st.src == 'dtc' && routeOk();
  const OFFKEY = /^(VIP|VIPPUP|VRP|VRPPUP|OA[12]-\d+)$/,
    zeroRow = k => (/^OA/.test(k) ? '0,0,0' : '0,0,0,0');
  const held = k => {
    const o = navRow(deps.G('NAV OFFSETS', k, ''), !k.startsWith('OA'));
    return [o.brg, o.rng, o.elev].some(v => +v);
  };
  // every offset row of the DTC, but the ones kept, that still holds a value: a new attack replaces the earlier ones (and the game could not show them on another steerpoint)
  const toClear = keep =>
    [
      ...new Set(
        deps
          .lines()
          .filter(l => l.s == 'NAV OFFSETS' && OFFKEY.test(l.k) && !keep.includes(l.k))
          .map(l => l.k)
      ),
    ].filter(held);
  const plan = () => {
    const rows = writable() ? Object.values(offsets()) : [];
    return { rows, clr: toClear(rows.map(x => x.key)) };
  };
  function offsets() {
    const r = res,
      sp = ctx.stPos,
      o = {},
      vip = st.ref == 'vip',
      n = ctx.sp ? ctx.sp.n : 0;
    const mo = deps.offs && sp && n ? deps.offs.get(n, ctx.tPos) : {},
      mp = k => (mo[k] ? { n: mo[k].n, e: mo[k].e } : null),
      mal = (k, d) => (mo[k] && mo[k].alt !== undefined ? mo[k].alt : d); // points placed on the Map page replace the computed ones
    // a level release has no PUP (1.5.0-beta.91)
    if (r.pup)
      o.pup = {
        key: vip ? 'VIPPUP' : 'VRPPUP',
        label: vip ? 'VIP → PUP' : 'TGT → PUP',
        row: offsetRow(ctx.ref, r.pup),
        stpt: n,
        alt: elv('pup'),
      };
    // a loft without a turn also gets its VRP (the line-up point): a reference the pilot can use
    o.ref = vip
      ? { key: 'VIP', label: 'VIP → TGT', row: offsetRow(ctx.vipPos, ctx.tPos), stpt: n, alt: elv('tgt') }
      : { key: 'VRP', label: 'TGT → VRP', row: offsetRow(ctx.tPos, r.vrp), stpt: n, alt: elv('vrp') };
    const MP = ' · map';
    if (r.pup && mp(vip ? 'vipPup' : 'vrpPup'))
      o.pup = {
        ...o.pup,
        label: o.pup.label + MP,
        row: offsetRow(vip && mp('vip') ? mp('vip') : ctx.ref, mp(vip ? 'vipPup' : 'vrpPup')),
        alt: mal(vip ? 'vipPup' : 'vrpPup', o.pup.alt),
      };
    if (vip ? mp('vip') : mp('vrp'))
      o.ref = vip
        ? { key: 'VIP', label: 'VIP → TGT' + MP, row: offsetRow(mp('vip'), ctx.tPos), stpt: n, alt: elv('tgt') }
        : {
            key: 'VRP',
            label: 'TGT → VRP' + MP,
            row: offsetRow(ctx.tPos, mp('vrp')),
            stpt: n,
            alt: mal('vrp', elv('vrp')),
          };
    if (sp) {
      // OA1 follows the button of the attack profile: the top of the manoeuvre (pop-up: pull-down point at the pull-down altitude, HADB / TOSS: the PUP at the ingress altitude, MSL) or the other reference
      const tg = elv('tgt') || 0,
        igE = r.vert && r.vert.segs.find(z => z[0] == 'ingress'),
        pupAlt = igE ? igE[1][igE[1].length - 1][1] : r.v.ingressAltitude;
      o.oa1 =
        st.mode == 'level'
          ? {
              // Level (1.5.0-beta.91, user): OA1 on the release point, at the release altitude (MSL)
              key: 'OA1-' + n,
              label: 'OA1 · STPT ' + n + ' · release',
              row: offsetRow(sp, r.oa),
              alt: r.v.releaseAltitude + tg,
            }
          : oa1Top()
            ? {
                key: 'OA1-' + n,
                label: 'OA1 · STPT ' + n + (st.mode == 'popup' ? ' · top of climb' : ' · PUP'),
                row: offsetRow(sp, oa1Pos(r)),
                alt: (st.mode == 'popup' ? r.v.pulldownAltitude : pupAlt) + tg,
              }
            : {
                key: 'OA1-' + n,
                label: 'OA1 · STPT ' + n + (st.mode == 'popup' ? ' · aim-off' : ' · line-up'),
                row: offsetRow(sp, r.oa),
                alt: elv('oa'),
              };
      // OA2 out along the egress: Egress alt. is ft above the target, the DTC takes the elevation of the point MSL (TO 1F-16CMAM-34-1-1 BMS
      // 4.2.2.2.1.2: 0 is ground level, any other value the elevation; 1.5.0-beta.84, user: before, Pop-up, HADB and TOSS wrote Egress alt. without
      // the elevation of the target, Strike with it). On the target (0) it stays 0: ground level
      if (r.oa2)
        o.oa2 = {
          key: 'OA2-' + n,
          label: 'OA2 · STPT ' + n,
          row: offsetRow(sp, r.oa2),
          alt: r.oa2Alt > 0 ? r.oa2Alt + tg : r.oa2Alt,
        };
      if (mp('oa1'))
        o.oa1 = {
          key: 'OA1-' + n,
          label: 'OA1 · STPT ' + n + MP,
          row: offsetRow(sp, mp('oa1')),
          alt: mal('oa1', o.oa1 ? o.oa1.alt : elv('oa')),
        };
      if (mp('oa2'))
        o.oa2 = {
          key: 'OA2-' + n,
          label: 'OA2 · STPT ' + n + MP,
          row: offsetRow(sp, mp('oa2')),
          alt: mal('oa2', o.oa2 ? o.oa2.alt : r.oa2Alt),
        };
    }
    // elevations (the manual: enter 0 to put an offset at ground level): an OA that sits on another point of the attack gets 0 ft (not the OA1 at the top of the attack), and no row has a negative elevation
    const P = {
        oa1: mp('oa1') || (sp ? oa1Pos(r) : null),
        oa2: mp('oa2') || r.oa2,
        ref: vip ? mp('vip') || ctx.vipPos : mp('vrp') || r.vrp,
        pup: mp(vip ? 'vipPup' : 'vrpPup') || r.pup,
        tgt: ctx.tPos,
      },
      same = (a, b) => !!a && !!b && dist(a, b) < 100;
    ['oa1', 'oa2'].forEach(k => {
      // OA1 on the PUP of HADB and TOSS keeps the ingress altitude, as the top of climb of Pop-up (1.5.0-beta.85, user: the HUD triangle in the air)
      if (k == 'oa1' && !mp('oa1') && oa1Top()) return;
      if (o[k] && Object.keys(P).some(x => x != k && same(P[k], P[x]))) o[k].alt = 0;
    });
    Object.values(o).forEach(x => {
      if (x.alt !== undefined && x.alt < 0) x.alt = 0;
    });
    // the boresight point of the Maverick as OA1 of a route steerpoint before the attack (written with the attack, at ground level)
    const bs = st.bs.mode == 'oa' ? bsPoint() : null;
    if (bs)
      o.bsg = { key: 'OA1-' + bs.n, label: 'OA1 · STPT ' + bs.n + ' · boresight', row: offsetRow(bs.at, bs.p), alt: 0 };
    return o;
  }

  // HADB / TOSS drawing with the VRP selected: the VRP is shown (on the point that is already drawn there, or on its own)
  function vrpMark(d, r) {
    if (st.ref != 'vrp' || !r.draw || !r.vrp) return d;
    const i = d.marks.findIndex(m => dist(m[0], r.vrp) < 50);
    if (i < 0) return { ...d, marks: [...d.marks, [r.vrp, 'VRP', '#f0b040', 'big']] };
    if (/VRP/.test(d.marks[i][1])) return d;
    return { ...d, marks: d.marks.map((m, j) => (j === i ? [m[0], m[1] + ' · VRP', ...m.slice(2)] : m)) };
  }
  // the drawing for the Map page's DTC filter: phases with their colours, in the page's own north / east feet (the caller converts)
  // the attack of the last attack mode (Pop-up, HADB or TOSS), for the Target tab: the drawing (feet), its target, the headings, the speed, the fuze
  function attack() {
    const m0 = st.mode;
    if (!ATK.includes(st.mode)) st.mode = ATK.includes(st.amode) ? st.amode : 'popup';
    try {
      const s = spec();
      if (!s || !res || !ctx.t) return null;
      const v = res.v || {},
        sel = bombSel();
      return {
        segs: s.segs,
        t: { n: ctx.t.n, e: ctx.t.e, name: ctx.t.name, stpt: ctx.t.stpt },
        mode: (MODES.find(m => m[0] == st.mode) || ['', ''])[1],
        hdg: v.attackHeading,
        egr: v.egressHeading,
        spd: v.releaseSpeed || v.ingressSpeed,
        kcas: kcasAt(v.releaseSpeed || v.ingressSpeed, v.releaseAltitude),
        rel: v.releaseAltitude,
        fz: st.fz.mode == 'c2' ? 'C2 · ' + st.fz.c2ba + ' ft' : st.fz.ftype,
        wpn: sel && (sel.loadout || sel.manual) ? sel.label : '',
        // the impacts of the stick (feet), the lethal radius around the first and the last, the CBU footprints: as on the map of this page
        impacts: (res.impacts || []).map(q => ({ n: q.n, e: q.e })),
        leth:
          res.an && res.an.env && res.impacts && res.impacts.length
            ? {
                r: res.an.env.out,
                pts: [res.impacts[0], res.impacts[res.impacts.length - 1]].filter((q, i, a) => a.indexOf(q) === i),
              }
            : null,
        cbu: (() => {
          const cb = cbuInfo(res);
          return cb
            ? { r: cb.diameter / 2, pts: (res.impacts || []).map(q => project(q, v.attackHeading + 180, cb.shortBy)) }
            : null;
        })(),
      };
    } catch (e) {
      return null;
    } finally {
      st.mode = m0;
    }
  }
  function spec() {
    try {
      compute();
    } catch (e) {
      return null;
    }
    if (!res || res.error || !ctx.t) return null;
    const r = res,
      vip = st.ref == 'vip' ? ctx.vipPos : null,
      D = oa1Plan(r.draw || popupDraw(r, vip), r);
    const gh = ghost(),
      lz = laseNow();
    return {
      ghost: gh ? gh.segs.filter(z => z[0] != 'fall').map(z => z[1]) : lz && lz.g.ok ? lz.segs.map(z => z[1]) : [],
      segs: D.segs.map(([k, pts]) => ({ k, color: PH[k][1], dash: PH[k][2], pts })),
      marks: [
        ...D.marks.map(m => ({ p: m[0], label: m[1], color: m[2], r: m[3] == 'big' ? 6 : 4 })),
        { p: r.target, label: ctx.t.name || 'Target', color: '#fff', r: 6, perm: true },
      ],
    };
  }
  // the speeds of the cards: KCAS (user, 2026-12-25); the attack is worked out in TAS. agl: ft over the target (its elevation when it is known)
  // the elevation is read by place (elv), as the NAV OFFSETS: a card or an Apply just after a change of target, and the card of the role not shown, had the one
  // of another target (1.5.0-beta.34)
  const tgtElv = () => {
    const h = elv('tgt');
    return has(h) ? Math.max(0, h) : null;
  };
  const tgtMsl = () => tgtElv() || 0;
  const kcasAt = (tas, agl) => kcas(tas, (+agl || 0) + tgtMsl());
  // the value of a speed slider: TAS and, under it, the KCAS of the cards at the altitude of the ingress or of the release
  const isSpd = f => f == 'ingressSpeed' || f == 'releaseSpeed';
  const spdEm = f => {
    const v = (res && !res.error && res.v) || cur(),
      agl = f == 'ingressSpeed' ? v.ingressAltitude : v.releaseAltitude;
    // the HADB finds the altitude of its ingress: without a result there is none
    return has(agl) ? spdHtml(cur()[f], agl + tgtMsl()) : Math.round(cur()[f]) + ' KTAS<small>-- KCAS</small>';
  };
  const spdSync = () => {
    ['ingressSpeed', 'releaseSpeed'].forEach(f => {
      const e = deps.root.querySelector(`.slr em[data-em="${f}"]`);
      if (e) e.innerHTML = spdEm(f);
    });
    // the altitudes too: their MSL comes with the elevation of the target (1.5.0-beta.83)
    AGL_F.forEach(f => {
      const v = cur()[f];
      if (has(v) && st.mode != 'strike')
        deps.root.querySelectorAll(`.slr em[data-em="${f}"]`).forEach(e => (e.innerHTML = altEm(v)));
    });
  };
  // the slider of the zone of a JDAM (TOSS): under the value, the distance of the release from the target and the impact angle of the path
  const jdamSel = () => !mav() && !!fallIn().fallFn && !!fallIn().fallFn.zoned; // a JDAM chosen
  const zoned = () => (st.mode == 'toss' || st.mode == 'level') && jdamSel(); // the slider of the zone: the toss and the level release
  const zoneEm = () => {
    const z = res && !res.error && res.zone,
      p = Math.round(cur().zonePos || 0);
    if (!z || !res.impact) return p + '';
    return `${((res.release ? dist(res.release, res.target) : z.rFF) / FT_NM).toFixed(1)} NM<small>${Math.round(res.impact.deg)}° impact</small>`;
  };
  const zoneSync = () => {
    // the slider of the page before is still there while another page opens: a JDAM has a zone in the dive too, with no impact angle here (1.5.0-beta.104)
    const e = zoned() && deps.root.querySelector('.slr em[data-em="zonePos"]');
    if (e) e.innerHTML = zoneEm();
  };
  // what the datacard shows in its Delivery section (OA1 / OA2 values come from the NAV OFFSETS rows)
  function cardInfo() {
    const r = res,
      v = r.v,
      side = v.side == 'left' ? 'L' : 'R',
      c = {
        mode: st.mode,
        ref: st.ref,
        label:
          st.mode == 'toss' && st.mat.on
            ? 'MAT TOSS'
            : st.mode == 'level' && DZ
              ? deadLead()
                ? 'LEVEL · EYEBALL'
                : 'LEVEL · DEADEYE'
              : { popup: 'POP-UP T' + v.profileType, hadb: 'HADB', toss: 'TOSS', level: 'LEVEL' }[st.mode],
      };
    c.ia = fmt(v.ingressAltitude);
    c.is = kcasAt(v.ingressSpeed || v.releaseSpeed, v.ingressAltitude);
    c.rh = fmt(v.releaseAltitude);
    c.rs = kcasAt(v.releaseSpeed, v.releaseAltitude);
    c.ah = hm(v.attackHeading) + '°';
    if (st.mode == 'popup')
      Object.assign(c, {
        ph: hm(v.pullHeading) + '°',
        cl: Math.round(v.climbAngle) + '°',
        pd: fmt(v.pulldownAltitude),
        tn: side + ' ' + v.turnG + 'G',
        th: 'TGT visible',
      });
    else if (st.mode == 'hadb')
      Object.assign(c, {
        ph: hm(v.ingressHeading) + '°',
        cl: 'DA ' + v.diveAngle + '°',
        pd: 'AOD ' + (v.aod / FT_NM).toFixed(1),
        tn: side + ' ' + v.turnG + 'G',
        th: 'TGT not visible',
      });
    else if (st.mode == 'level')
      // Level (1.5.0-beta.91): the run-in on the attack heading from the VRP, the line-up, the turn away after the release
      Object.assign(c, {
        ph: hm(v.attackHeading) + '°',
        cl: 'LEVEL',
        pd: 'LU ' + (v.lineUpNm || 0).toFixed(1),
        tn: side + ' ' + v.egressAngle + '° ' + v.turnG + 'G',
        th: 'TGT visible',
      });
    else
      Object.assign(c, {
        ph: hm(r.hasTurn ? v.ingressHeading : v.attackHeading) + '°',
        cl: 'RA ' + v.releaseAngle + '°',
        pd: 'PUL ' + (v.pullDistance / FT_NM).toFixed(1),
        tn: r.hasTurn ? side + ' ' + v.angleOff + '°' : 'none',
        th: 'TGT not visible',
      });
    c.src = st.src;
    c.stpt = ctx.sp ? ctx.sp.n : 0; // the steerpoint of the attack: the OA1 / OA2 rows are read from the DTC with it
    if (st.src == 'man' && ctx.sp) {
      const O = offsets(),
        f = x =>
          x ? [String(x.row.brg), String(x.row.rng), String(Math.round(x.alt !== undefined ? x.alt : 0))] : null;
      c.man = { stpt: ctx.sp.n, dv: f(O.ref), dp: f(O.pup), oa: f(O.oa1), ob: f(O.oa2) };
    }
    return c;
  }
  // zero every offset row of the DTC (a mission that needs none)
  const mapHas = () => !!deps.offs && Object.keys(deps.offs.all()).length > 0;
  async function clearAll() {
    if (!deps.lines().some(l => l.s == 'NAV OFFSETS')) {
      if (mapHas()) deps.offs.clearAll();
      await deps.alert(deps.lines().length ? 'This DTC has no NAV OFFSETS section.' : 'No DTC: open one first.', 'bad');
      return;
    }
    const clr = toClear([]);
    clr.forEach(k => wr('NAV OFFSETS', k, zeroRow(k)));
    // the points placed on the Map page go too
    if (mapHas()) deps.offs.clearAll();
    st.applied = null;
    st.cleared = clr;
    st.card = null;
    save();
    draw(true);
    if (clr.length && deps.applied) deps.applied();
  }

  async function apply() {
    if (st.mode == 'strike') return skApply();
    // the DTC is the one of the seat chosen on the Datacard: its group's set is shown, then written
    const tw = applyWho(),
      am = st.inMode;
    if (ATK.includes(am) && st.mode === am && grpOf(am).who !== tw) {
      switchWho(tw);
      fit = true;
      save();
      draw(false);
    }
    if (!res || res.error || !ctx.sp) return;
    if (lasing()) return laseApply();
    await elevReady();
    // the Manual entry writes no offsets to the DTC, so it does not need the section: Apply then gives the datacard its values
    const nav = deps.lines().some(l => l.s == 'NAV OFFSETS');
    if (!nav && st.src == 'dtc') {
      await deps.alert(deps.lines().length ? 'This DTC has no NAV OFFSETS section.' : 'No DTC: open one first.', 'bad');
      return;
    }
    const agb = deps.lines().some(l => l.s == 'FCC_AGB') && !wpn(); // a Maverick or the gun: no bomb profile to write
    const { rows, clr } = plan(),
      tell = [];
    // VIP / VRP rows (and their PUP rows) are "steerpoint, bearing, range, elevation" as the game and WDP write them; OA rows are "bearing, range, elevation" and carry the steerpoint in their name.
    // (Older versions of this program wrote bearing, range, elevation, steerpoint: still read.)
    const old = x => navRow(deps.G('NAV OFFSETS', x.key, ''), !x.key.startsWith('OA'));
    const busy = rows.filter(
      x =>
        exists('NAV OFFSETS', x.key) &&
        (x.stpt ? old(x).stpt === x.stpt || !old(x).stpt : true) &&
        [old(x).brg, old(x).rng].some(v => +v)
    );
    const other = rows.filter(x => x.stpt && exists('NAV OFFSETS', x.key) && old(x).stpt && old(x).stpt !== x.stpt);
    const what = [...new Set([...busy, ...other])].map(x => x.key);
    if (
      (busy.length || other.length || agb) &&
      !(await deps.confirm(
        (what.length
          ? 'Replace the values now in ' +
            what.join(', ') +
            (other.length ? ' (' + other.map(x => x.key).join(', ') + ' belong to another steerpoint)' : '')
          : 'Write the NAV OFFSETS') +
          (agb
            ? (what.length ? ', and' : ' and') +
              ' the fuze, burst altitude and stick settings of bomb profile ' +
              st.fz.prof
            : '') +
          (lzKind() && deps.lines().some(l => l.s == 'Laser') ? ', and the laser codes and start time' : '') +
          '?'
      ))
    )
      return;
    rows.forEach(x => {
      const o = old(x),
        el = x.alt !== undefined ? String(Math.round(x.alt)) : o.elev === undefined || o.elev === '' ? '0' : o.elev,
        v = x.stpt
          ? [String(x.stpt), String(x.row.brg), String(x.row.rng), el]
          : [String(x.row.brg), String(x.row.rng), el];
      wr('NAV OFFSETS', x.key, v.join(','));
      tell.push(x.key);
    });
    clr.forEach(k => wr('NAV OFFSETS', k, zeroRow(k)));
    if (nav && deps.G('NAV OFFSETS', 'Modesel', '') !== st.ref) {
      wr('NAV OFFSETS', 'Modesel', st.ref);
      tell.push('Modesel');
    }
    if (agb) (tell.push('Profile ' + st.fz.prof + ' (fuze, stick)'), fzWrite());
    if (lzWrite().length) (tell.push('Laser'), (st.lz.sig = lzSig()));
    st.applied = tell;
    st.cleared = clr;
    st.card = cardInfo();
    save();
    draw(true);
    if (deps.applied) deps.applied();
  }
  // does Apply have anything to write? (the rows and settings it would write, compared with the DTC)
  function pending() {
    if (st.mode == 'strike') return skPending();
    if (!res || res.error || !ctx || !ctx.sp) return false;
    if (lasing()) return lasePending();
    const nav = deps.lines().some(l => l.s == 'NAV OFFSETS');
    if (!nav && st.src == 'dtc') return false;
    // the datacard is out of date (another attack, another setting, the offsets were cleared): Apply has something to write even when the DTC already holds the rows
    try {
      if (JSON.stringify(cardInfo()) !== JSON.stringify(st.card)) return true;
    } catch (e) {
      return true;
    }
    if (!nav) return false;
    const w = [];
    dry = w;
    try {
      const P = plan();
      P.clr.forEach(k => wr('NAV OFFSETS', k, zeroRow(k)));
      P.rows.forEach(x => {
        const o = navRow(deps.G('NAV OFFSETS', x.key, ''), !!x.stpt),
          el = x.alt !== undefined ? String(Math.round(x.alt)) : o.elev === undefined || o.elev === '' ? '0' : o.elev;
        wr(
          'NAV OFFSETS',
          x.key,
          (x.stpt
            ? [String(x.stpt), String(x.row.brg), String(x.row.rng), el]
            : [String(x.row.brg), String(x.row.rng), el]
          ).join(',')
        );
      });
      wr('NAV OFFSETS', 'Modesel', st.ref);
      // a Maverick, the gun or the rockets have no bomb profile: Apply writes none (1.5.0-beta.85: the button was never dimmed with them)
      if (deps.lines().some(l => l.s == 'FCC_AGB') && !wpn()) fzWrite();
      lzWrite();
    } catch (e) {
      return true;
    } finally {
      dry = null;
    }
    const nz = v => String(v).replace(/\s+/g, '');
    return w.some(([sec, k, v]) => !exists(sec, k) || nz(deps.G(sec, k, '')) !== nz(v));
  }
  const btn = () => {
    if (deps.applyBtn) {
      const m = st.inMode,
        tw = applyWho(),
        other = ATK.includes(m) && st.mode === m && grpOf(m).who !== tw;
      let p = false;
      try {
        p = other ? !!withGroup(tw, () => pending()) : pending();
      } catch (e) {
        p = true;
      }
      deps.applyBtn.classList.toggle('nil', !p);
      deps.applyBtn.textContent =
        'Apply to the DTC' +
        (st.mode == 'strike'
          ? st.strikeM.on
            ? ' (' + skName(skSeat()) + ')'
            : ''
          : ATK.includes(m) && grpOf(m).split
            ? tw == 'elem'
              ? ' (' + secName() + ')'
              : ' (lead)'
            : '');
    }
    if (deps.clearBtn) {
      let n = false;
      try {
        n = (!!deps.lines().some(l => l.s == 'NAV OFFSETS') && toClear([]).length > 0) || mapHas();
      } catch (e) {
        /* none */
      }
      deps.clearBtn.classList.toggle('nil', !n);
    }
  };

  // ---------- A-G > STRIKE (1.5.0-beta.63): a runway or a taxiway with a stick of high drag bombs (core/rwyatk.js) ----------
  // The target comes from the Target STPT list; the airbase at it from deps.rwyAt (app/pages.js: the objective features of the Target page, with the
  // hit points and the damage of the FCD). The Weapon settings card is the one of the attack pages: its Pulses, Spacing, Release and the arming delays
  // are set by the Attack profile (autoSettings) each time the profile changes, and the same values go to Pop-up, HADB and TOSS (user, 2026-12-27);
  // a change by hand stays until the next change of the profile. Apply to the DTC writes the bomb profile (fzWrite), no NAV OFFSETS.
  // Cards (beta.65), map, threats, ingress and egress (beta.64): not yet.
  const SK_LIMITS = {
    releaseAltitude: [100, 1500, 50], // the low level of a runway attack (TO 4.2.13.1: 200-1 000 ft AGL for the BLU-107)
    releaseSpeed: [350, 650, 10],
    stickSpacing: [0, SP_MAX, 10], // TO: the impact spacing of the SMS is 0-999 ft
    egressAltitude: [100, 5000, 100], // a low egress, ft above the target
  };
  const SK_RUNIN = [1, 15, 0.5]; // the run-in slider, NM (Estimated: the pilot's choice, Pop-up VRP to PUP is 0.5-10)
  const SK_PULSES = 24; // the Pulses box of the page takes 1-24
  // the Split point slider, NM from the aim of #1: min, max, step, default (1.5.0-beta.76; ESTIMATED: the pilot's choice; 2 NM is the shortest final
  // run, VIP_MIN, so the PUP starts past it)
  const SK_SPLIT = [2, 10, 0.5, 4];
  // the Turn G of the Strike turns (1.5.0-beta.77): the 3-5 G of the Pop-up Turn G, 3 G by default (the default of core/popup.js)
  const SK_G = 3;
  // the Cross off (deg, plus to the right of the run-in) and Cross leg (NM) sliders of the member that extends: min, max, step (ESTIMATED, the pilot's choice)
  const SK_XOFF = [-90, 90, 5],
    SK_XDIST = [0.5, 6, 0.5];
  let RWY = { key: '', data: null, busy: false }, // the airbase at the target
    SK = null, // the strike computed (skCompute)
    SKGR = { key: '', H: null }, // the ground under the path: its key and heights (skGround)
    SKC = false, // an action of the pilot on the page: the automatic settings of the next calculation are kept
    SKSIG = ''; // what the left column was built for: built again when it changes (another weapon, airbase, aim list, mission)
  const skSig = () =>
    [
      SK && SK.w ? SK.w.name + '×' + SK.w.n : '',
      (SK && SK.w && SK.w.all.map(x => x.name).join(',')) || '',
      RWY.busy ? 'busy' : RWY.data ? RWY.data.id : '',
      (SK && SK.L && SK.L.length) || 0,
      (skBlock() || {}).tab || '', // the orange page (no high drag bomb, no runway)
      st.ref + (st.strike.vipSet ? '+' : ''), // VIP: the angle and the end set by it, or by the pilot (beta.81: the Run-in row)
      st.strikeM.on ? [skN(), skWho(), st.strikeM.form].join(',') : '', // the split flight
      tabWarn('strike'),
    ].join('|');
  const SKPIC = new Map(); // the picture of an airbase (planPicture of the Target page): key -> {c, geo}
  // the members of the split flight (beta.65): how many (2-4, not more than the aircraft of the flight), the one shown, the profile of member k (#1 is
  // st.strike, #2-#4 in st.strikeM.m, each a whole profile completed with the defaults)
  const skN = () => (st.strikeM.on ? Math.max(2, Math.min(+st.strikeM.n || 2, Math.max(2, seatInfo().size))) : 1);
  const skWho = () => (st.strikeM.on ? Math.min(Math.max(0, +st.strikeM.who || 0), skN() - 1) : 0);
  function skP(k) {
    if (!k) return st.strike;
    const M = st.strikeM.m;
    if (!M[k] || typeof M[k] != 'object') M[k] = { ...clone(st.strike), akey: '' };
    else if (!M[k].__ok) {
      M[k] = { ...part(blank().strike, M[k]), __ok: 1 };
    }
    return M[k];
  }
  const skName = k => '#' + (k + 1);
  // the egress of a split flight (1.5.0-beta.77): one for the flight (the profile of #1) unless Split is on in the Egress card
  const EGK = ['oa2Mode', 'egressTurn', 'egressHeading', 'egressRange', 'egressAltitude', 'turnG'];
  const skEgCommon = () => skN() > 1 && !st.strikeM.egSplit;
  // the member shown is the one that extends in a cross: its Attack angle and Run from are set by the pilot (1.5.0-beta.77, user)
  const skExtShown = () => skN() > 1 && st.strikeM.form == 'cross' && skWho() == skN() - 1;
  const skEgP = k => (skEgCommon() ? skP(0) : skP(k));
  // the egress shown is the one set: with one egress for the flight the member shown gives it to the others (only the member shown is set on the page)
  function skEgSync() {
    if (!skEgCommon()) return;
    const a = skP(skWho());
    for (let k = 0; k < skN(); k++) if (k != skWho()) EGK.forEach(f => (skP(k)[f] = a[f]));
  }
  // the Split button of the Egress card (a split flight): off, one egress for the flight; on, each member its own
  const skEgRow = () =>
    skN() > 1
      ? `<div class="wrow wegsh"><label>Egress</label><button type="button" class="btn g wegb${st.strikeM.egSplit ? ' on' : ''}" data-skegsplit title="${st.strikeM.egSplit ? 'On: each member has its own egress. Press for one egress for the flight.' : 'Off: one egress for the flight, the egress of #1 from each release. Press to give each member its own.'}">Split</button></div>`
      : '';
  // the Turn G of the turns of the Strike path (the egress turn, the corners of the run-in)
  const skTurnRow = i =>
    `<div class="wrow"><label>Turn G</label>${seg(
      'turnG',
      [
        [3, '3 G'],
        [4, '4 G'],
        [5, '5 G'],
      ],
      +i.turnG || SK_G
    )}</div>`;
  // a point of the page (ft) as the coordinates of the game, "N 37° 05.000'  E 127° 01.000'"
  const skPos = p => fmtLL(...kmLL(p.e / FT_KM, p.n / FT_KM));
  // the member of the seat chosen on the Datacard (Apply writes its DTC): the seat, or #1 when the flight is not split
  const skSeat = () => (st.strikeM.on ? Math.min(seatInfo().n || 0, skN() - 1) : 0);
  // the high drag bomb of the loadout: the one chosen in the Weapon list (ld:NAME), else the one with the most bombs; with its Strength and DamageType
  function skWeapon(k = 0) {
    const L = (deps.loadout ? deps.loadout(k) : []).filter(w => isHighDrag(w.name)),
      want = String(st.bomb || '').startsWith('ld:') ? String(st.bomb).slice(3) : null,
      w = L.find(x => x.name == want) || [...L].sort((a, b) => (b.n || 1) - (a.n || 1))[0];
    if (!w) return null;
    const t = ((deps.bombTable && deps.bombTable()) || []).find(b => b.name == w.name);
    return { name: w.name, n: w.n || 1, str: t ? t.str || 0 : 0, dt: t ? t.dt || 0 : 0, all: L };
  }
  const SK_RETRY = 10000;
  function skLoad() {
    if (!ctx || !ctx.t || !deps.rwyAt) return;
    // the place, and the folder and the campaign (beta.71: an airbase read before, or not found, was kept after a change of folder)
    const key = Math.round(ctx.t.n) + ',' + Math.round(ctx.t.e) + '|' + (deps.rwySig ? deps.rwySig() : '');
    // nothing read (no airbase, or a read that failed): read again at the next calculation after SK_RETRY ms, not in a loop (beta.73)
    if (RWY.key === key && (RWY.busy || RWY.again || !(RWY.miss && Date.now() - RWY.at > SK_RETRY))) return;
    // a new place: "Reading the airbase…"; a read again of the same place: the page stays as it is until the answer
    RWY = RWY.key === key ? { ...RWY, again: true } : { key, data: null, busy: true };
    const done = d => {
      if (RWY.key !== key) return;
      RWY = { key, data: d || null, busy: false, miss: !d, at: Date.now() };
      if (st.mode == 'strike') draw(false);
      else if (deps.root) loadWarn(); // the colour of the tab
    };
    Promise.resolve(deps.rwyAt(ctx.t.e / FT_KM, ctx.t.n / FT_KM))
      .then(done)
      .catch(() => done(null));
  }
  // keep the automatic settings A: the stick of Strike, the arming delays, and the same stick on Pop-up, HADB and TOSS (user, 2026-12-27)
  function skStore(A, k = A.k || 0) {
    const s = skP(k);
    s.ripplePulses = A.pulses;
    s.stickSpacing = A.sp;
    if (k == skWho()) st.fz.c1ad1 = st.fz.c1ad2 = A.ad; // the arming delays of the card are the ones of the member shown
    if (!k)
      [st.inp, st.hadb, st.toss].forEach(o =>
        Object.assign(o, { ripplePulses: A.pulses, stickSpacing: A.sp, releaseMode: s.releaseMode })
      );
    s.akey = A.key;
    s.short = A.short;
    save();
  }
  // an action of the pilot: the settings shown become the ones kept, before the action changes them
  function skCommit() {
    SKC = true;
    if (SK && SK.auto) {
      skStore(SK.auto, SK.k || 0);
      SK.auto = null;
    }
  }
  // the elevation of the target of the Strike page (1.5.0-beta.85): it was not read here, so the page, the NAV OFFSETS and the cards had the one of
  // the attack page seen before (another flight), or 0 ft. The target of #1 is known after the calculation: made again when the place changes
  let SKT = null,
    SKTA = ''; // the place asked, the answer not here yet (or not known)
  function skTarget() {
    skCompute();
    const a = SK && SK.all && SK.all[0] && SK.all[0].aim,
      p = a ? a.o : null;
    if ((p ? plc(p) : '') === (SKT ? plc(SKT) : '')) return;
    SKT = p;
    if (p) skCompute();
  }
  /** the elevation is asked once for each place; the page is drawn again with the answer (nothing to wait for when it is known) */
  async function skElev() {
    if (!SKT || !deps.elev) return;
    const p = SKT,
      k = plc(p);
    if (ELP.has(k) || SKTA === k) return;
    SKTA = k;
    try {
      const h = await deps.elev([p]);
      if (h) elKeep([p], h);
      if (h && st.mode == 'strike' && SKT && plc(SKT) === k) draw(true);
    } catch (e) {
      /* not known: as without the BMS folder */
    }
  }
  /** the same before a card or an Apply: the heights are here when it goes on */
  async function skElevReady() {
    skTarget();
    if (!SKT || !deps.elev || ELP.has(plc(SKT))) return;
    try {
      const h = await deps.elev([SKT]);
      if (h) elKeep([SKT], h);
    } catch (e) {
      /* not known */
    }
    skCompute();
  }
  function skCompute() {
    skLoad();
    skEgSync();
    const w0 = skWeapon(0),
      d = RWY.data;
    SK = { w: skWeapon(skWho()) || w0, d, busy: RWY.busy };
    if (!SK.w || !d || !d.air) return;
    const rw = runwaysOf(d.air, d.feats || []),
      tx = taxiwaysOf(d.air, d.feats || [], rw),
      L = aimList(rw, tx);
    if (!L.length) return;
    const N = skN(),
      who = skWho(),
      all = [];
    for (let k = 0; k < N; k++) all.push(skCalc(k, k == who, rw, tx, L, d, all[0]));
    SKC = false;
    SK = { ...all[who], all };
    if (N > 1) {
      // the checks between the members: the fragments of the others, the same place at the same time
      const M = all.map((r, k) => {
        const s = skP(k),
          gs = s.releaseSpeed * FT_KT,
          tot = memberTot(st.strikeM.form, k, st.strikeM.gap),
          env = r.fc ? envelope(r.fc.lb) : null;
        r.tot = tot;
        return {
          name: skName(k),
          pts: pathTimes(r.path, gs, tot - r.fallT, q => (q == 'escape' ? s.egressAltitude : s.releaseAltitude)),
          imp: r.bombs.map(b => ({ n: b.n, e: b.e, t: tot + (b.i * r.E.stickSpacing) / gs })),
          frag: env ? (rr, z, t) => inFrags(env, rr, z, t) : null,
        };
      });
      // the leg flown together, VRP / VIP to the PUP (1.5.0-beta.76); a split point at the start is red
      const P0 = all[0].path;
      SK.flight = splitChecks(
        M,
        P0.via.length ? [P0.start, P0.via[0]] : [P0.start],
        st.strikeM.form == 'abreast',
        null,
        // what to change (1.5.0-beta.79): abreast near the runway axis puts the members one behind the other on the same line
        st.strikeM.form == 'abreast'
          ? 'Make the Attack angle of #1 larger to spread the runs, or use Trail.'
          : st.strikeM.form == 'cross'
            ? 'Make the Gap larger, or change Cross off.'
            : 'Make the Gap larger.'
      );
      // the final runs after the split, of every member (1.5.0-beta.81, user: the Split point was red with no line when #1 was shown)
      all.forEach(r => {
        if (r.k > 0 && r.path && r.path.final < VIP_MIN)
          SK.flight.push([
            `The final run of ${skName(r.k)} after the split is ${(r.path.final / FT_NM).toFixed(1)} NM. Move the split point away from the target.`,
            true,
          ]);
      });
      if (all[0].pupAtStart)
        SK.flight.unshift([
          st.ref == 'vip'
            ? 'The split point is at the VIP. Move it nearer the target.'
            : 'The split point is at the VRP. Move it nearer the target, or make the Run-in longer.',
          true,
        ]);
      SK.checks = [...SK.flight, ...SK.checks];
    }
  }
  // the calculation of member k (all the members are computed; `shown` keeps its automatic settings after an action of the pilot)
  function skCalc(k, shown, rw, tx, L, d, lead) {
    const s = skP(k),
      w = skWeapon(k) || skWeapon(0);
    const ai = Math.min(L.length - 1, Math.max(0, Math.round(+s.aim || 0))), // the aim in the list (not written back: looking changes nothing)
      aim = L[ai],
      // the direction of the run: the slider and Run from, or the line from the VIP to the aim
      vipP = st.ref == 'vip' && ctx.vipPos && dist(ctx.vipPos, aim.o) > 1000 ? ctx.vipPos : null,
      // 1.5.0-beta.76, a split flight (user, 2026-12-28): the members fly together from the VRP or VIP of #1 to the PUP (Split point, from the aim of
      // #1), then each one flies straight to its section; in a cross the last member extends and crosses the runs of the others (core/rwyatk.js splitLeg)
      split = k > 0 && skN() > 1 && lead && lead.path,
      start0 = split ? lead.path.start : null,
      pup0 = split ? lead.pup : null,
      // the member that extends in a cross (1.5.0-beta.77, user): its Attack angle and Run from once the pilot sets them (extAuto off), its leg after
      // the PUP from the Cross off and Cross leg sliders (null: straight to the start of its final)
      ext = split && st.strikeM.form == 'cross' && k == skN() - 1,
      leg = split
        ? splitLeg(
            start0,
            pup0,
            aim.o,
            ext,
            ext
              ? {
                  hdg: s.extAuto === false ? attackHeading(aim, s.angle, s.fromB) : null,
                  off: st.strikeM.xOff == null ? null : +st.strikeM.xOff,
                  dist: st.strikeM.xDist == null ? null : +st.strikeM.xDist * FT_NM,
                  R: turnRadius(s.releaseSpeed, +skEgP(k).turnG || SK_G),
                }
              : {}
          )
        : null,
      dir = leg
        ? {
            ...vipHeading(aim, {
              n: aim.o.n - Math.cos((leg.hdg * Math.PI) / 180) * FT_NM,
              e: aim.o.e - Math.sin((leg.hdg * Math.PI) / 180) * FT_NM,
            }),
            hdg: leg.hdg,
          }
        : vipP && !s.vipSet
          ? vipHeading(aim, vipP)
          : { hdg: attackHeading(aim, s.angle, s.fromB), angle: s.angle, fromB: s.fromB },
      // 1.5.0-beta.81 (user): with a VIP the pilot can set the Attack angle and Run from (vipSet); the run goes from the VIP to a turn point on the
      // attack line (Run-in before the release, or the PUP of a split flight), then straight to the release
      vipTurn = !!(vipP && s.vipSet && !leg),
      hdg = dir.hdg,
      dragM = dragModelOf(w.name),
      fall = bombFall(s.releaseAltitude, s.releaseSpeed, 0, dragM),
      fallT = fall ? fall.time : 0,
      pair = s.releaseMode == 'pair';
    // the automatic weapon settings: once for each profile (the aim, the run, the release, the weapon, single / pair)
    const akey = [d.id, ai, dir.angle, dir.fromB, s.releaseAltitude, s.releaseSpeed, w.name, w.n, s.releaseMode].join(
      '|'
    );
    // the automatic weapon settings of this profile: shown at once, kept (and given to Pop-up, HADB, TOSS) only after an action of the pilot on the page
    // (SKC, skCommit): looking at the page changes nothing (1.4.0 rule, tools/tour-test.py)
    let A = null;
    if (s.akey !== akey) {
      A = {
        k,
        ...autoSettings({
          aim,
          angle: dir.angle,
          bombs: Math.min(w.n, pair ? 2 * SK_PULSES : SK_PULSES),
          pair,
          speedKt: s.releaseSpeed,
          fallT,
        }),
        key: akey,
      };
      if (SKC && shown) {
        skStore(A, k);
        A = null;
      }
    }
    const E = A
      ? { ripplePulses: A.pulses, stickSpacing: A.sp, ad1: A.ad, ad2: A.ad, short: A.short }
      : {
          ripplePulses: s.ripplePulses,
          stickSpacing: s.stickSpacing,
          ad1: shown ? st.fz.c1ad1 : A ? A.ad : st.fz.c1ad1,
          ad2: shown ? st.fz.c1ad2 : A ? A.ad : st.fz.c1ad2,
          short: s.short,
        };
    const bombs = stick(aim, hdg, E.ripplePulses, E.stickSpacing, pair, s.stickMode == 'start'),
      H = hitsOf(L, bombs),
      hits = H.hit.map(h => ({
        k: h.k,
        label: L[h.k].label,
        n: h.n,
        need: directHits(L[h.k].hp, w.str, w.dt, L[h.k].dam),
        immune: !!L[h.k].immune,
      }));
    // the fragments: the classes of the general purpose bombs (lethal.js), not the drogue and rocket bombs (user, 2026-12-27)
    const fc = isRocket(w.name) ? null : fragClass(w.name);
    let fragMra = null;
    if (fc) {
      const an = analyse(
        {
          kind: 'popup',
          v: {
            releaseAltitude: s.releaseAltitude,
            releaseSpeed: s.releaseSpeed,
            diveAngle: 0,
            rangeModel: dragM,
            level: true, // the run goes on level after the release, as drawn (no pull-up)
            ripplePulses: E.ripplePulses,
            stickSpacing: E.stickSpacing,
            stickMode: s.stickMode,
            releaseMode: s.releaseMode,
            timeOfFall: fallT,
          },
        },
        envelope(fc.lb),
        []
      );
      fragMra = an && an.mra ? an.mra.frag : null;
    }
    const tE = tgtElv(),
      base = WXB != null ? WXB - (tE || 0) : null,
      ad = st.fz.ftype == 'NOSE' ? E.ad1 : E.ad2;
    // beta.64: the path, the threats of the DTC on it, the ground under it, the aim against the target steerpoint
    // the egress (1.5.0-beta.77, user): one for the flight unless Split is on in the Egress card: the egress of #1 (heading, range, altitude) from the
    // release of each member, so the members go out side by side and do not meet; a turn of the Turn G from the attack heading (the corners of the run-in
    // too)
    const eg = skEgP(k),
      egHdg = eg.egressTurn == 'set' ? eg.egressHeading : k > 0 && skEgCommon() && lead ? lead.hdg : hdg,
      turnR = turnRadius(s.releaseSpeed, +eg.turnG || SK_G),
      pin = {
        aim,
        bombs,
        hdg,
        fallRange: fall ? fall.range : 0,
        runIn: s.runIn,
        // the start: the VIP, or for a member of a split flight the VRP of #1
        vip: split ? start0 : vipP,
        via: leg ? leg.via : [],
        egHdg,
        egRange: eg.egressRange,
        oa2Mode: eg.oa2Mode,
        turnR,
      },
      p1 = strikePath(pin),
      // #1 of a split flight: the PUP on its own run-in, then the path again with it
      spFt = (+st.strikeM.split || SK_SPLIT[3]) * FT_NM,
      onLine = (q, ft) => ({
        n: q.n - Math.cos((hdg * Math.PI) / 180) * ft,
        e: q.e - Math.sin((hdg * Math.PI) / 180) * ft,
      }),
      // the PUP: on the line from the start to the aim of #1; with a VIP set by the pilot, on the attack line of #1 (not past the VIP)
      sp1 =
        !k && skN() > 1
          ? vipTurn
            ? { ...onLine(aim.o, Math.min(spFt, dist(vipP, aim.o))), atStart: spFt >= dist(vipP, aim.o) }
            : splitPoint(p1.start, aim.o, spFt)
          : null,
      path = sp1
        ? strikePath({ ...pin, via: [sp1] })
        : vipTurn
          ? strikePath({ ...pin, via: [onLine(p1.rel, s.runIn)] })
          : p1,
      altOf = k => (k == 'escape' ? eg.egressAltitude : s.releaseAltitude),
      thr = threatsOn(
        path,
        ctx.TA.filter(x => x.ringFt > 0 && String(x.v).startsWith('ppt:')).map(p => {
          const q = samAlt(p);
          return { name: p.label, n: p.n, e: p.e, ringFt: p.ringFt, min: q ? q.min : null };
        }),
        altOf
      ),
      P = pathPoints(path, altOf),
      gk = groundKey(P),
      gH = SKGR.key == gk ? SKGR.H : null,
      gc = gH ? groundClear(P, gH, tE) : null,
      gLine = gc ? groundLine(gc, { T: aim.o, kind: 'popup' }) : '',
      aimFt = ctx.stPos ? dist(ctx.stPos, aim.o) : 0;
    if (shown && !gH && deps.elev && SKGR.key != gk) skGround(gk, P);
    return {
      k,
      w,
      d,
      busy: RWY.busy,
      pup: sp1 ? { n: sp1.n, e: sp1.e } : pup0,
      leg,
      ext,
      pupAtStart: !!(sp1 && sp1.atStart),
      ai,
      dir,
      egHdg,
      path,
      thr,
      aimFt,
      E,
      auto: A,
      rw,
      tx,
      L,
      aim,
      hdg,
      fall,
      fallT,
      bombs,
      hits,
      off: H.off,
      fc,
      fragMra,
      checks: strikeChecks({
        weapon: w.name,
        alt: s.releaseAltitude,
        kt: s.releaseSpeed,
        ad,
        fallT,
        sp: E.stickSpacing,
        pulses: E.ripplePulses,
        offRwy: H.off,
        hits,
        short: !!E.short,
        base,
        fragMra,
        // #1 from the VIP; a member of a split flight: its final run after the PUP (or after its extension)
        vipRun: vipP && !split ? (vipTurn ? path.final : dist(vipP, path.rel)) : null,
        finalRun: null, // the line of the flight (skCompute) gives it for every member
      })
        .concat(gLine ? [[gLine + '.', true]] : [])
        .concat(
          path.oa2Out
            ? [
                [
                  'The egress turn is wide at this speed: OA2 is at ' +
                    (path.oa2Out / FT_NM).toFixed(1) +
                    ' NM, not at Egress range. Lower Release speed or use more G.',
                  false,
                ],
              ]
            : []
        )
        .concat(pathChecks({ threats: thr, aimFt, stpt: ctx.sp ? ctx.sp.n : 0 })),
    };
  }
  // the ground under the path (deps.elev, one request for each path; the page is drawn again with the answer)
  function skGround(key, P) {
    SKGR = { key, H: null };
    Promise.resolve(deps.elev(P))
      .then(H => {
        if (SKGR.key !== key) return;
        SKGR = { key, H: H || null };
        if (H && st.mode == 'strike') draw(true);
      })
      .catch(() => {});
  }
  // THE NAV OFFSETS of the attack (beta.64): the VRP (target to the start of the run-in) or the VIP (VIP to target), OA1 = the first release, OA2 = the
  // egress point; the elevations in ft MSL (the release and the egress altitudes over the target). The PUP rows of the steerpoint are set to zero (a
  // level attack has no pull-up point), except the PUP of a split flight (beta.76). -> [{key, label, row, stpt?, alt}]
  function skRows(R0 = SK) {
    if (!R0 || !R0.path || !ctx.sp || !ctx.stPos) return [];
    const n = ctx.sp.n,
      tg = Math.max(0, tgtElv() || 0),
      s = skP(R0.k || 0),
      P = R0.path,
      R = [];
    if (st.ref == 'vip' && ctx.vipPos)
      R.push({ key: 'VIP', label: 'VIP → TGT', row: offsetRow(ctx.vipPos, ctx.tPos), stpt: n, alt: tg });
    else
      R.push({
        key: 'VRP',
        label: 'TGT → VRP · run-in',
        row: offsetRow(ctx.tPos, P.start),
        stpt: n,
        alt: tg + s.releaseAltitude,
      });
    // the PUP of a split flight (1.5.0-beta.76): where the members split, from the reference as the Pop-up page writes it
    if (P.via && P.via.length)
      R.push({
        key: st.ref == 'vip' ? 'VIPPUP' : 'VRPPUP',
        label: (st.ref == 'vip' ? 'VIP → PUP' : 'TGT → PUP') + (skN() > 1 ? ' · split' : ' · turn'),
        row: offsetRow(st.ref == 'vip' && ctx.vipPos ? ctx.vipPos : ctx.tPos, P.via[0]),
        stpt: n,
        alt: tg + skP(0).releaseAltitude,
      });
    R.push({
      key: 'OA1-' + n,
      label: 'OA1 · STPT ' + n + ' · release',
      row: offsetRow(ctx.stPos, P.rel),
      alt: tg + s.releaseAltitude,
    });
    if (P.oa2)
      R.push({
        key: 'OA2-' + n,
        label: 'OA2 · STPT ' + n + (s.oa2Mode == 'target' ? ' · aim' : ' · egress'),
        row: offsetRow(ctx.stPos, P.oa2),
        alt: s.oa2Mode == 'target' ? 0 : tg + s.egressAltitude,
      });
    return R;
  }
  const skZero = () => [st.ref == 'vip' ? 'VIPPUP' : 'VRPPUP'].filter(k => exists('NAV OFFSETS', k));
  function skWriteRows(rows) {
    rows.forEach(x =>
      wr(
        'NAV OFFSETS',
        x.key,
        (x.stpt
          ? [String(x.stpt), String(x.row.brg), String(x.row.rng), String(Math.round(x.alt))]
          : [String(x.row.brg), String(x.row.rng), String(Math.round(x.alt))]
        ).join(',')
      )
    );
    skZero()
      .filter(k => !rows.some(x => x.key == k))
      .forEach(k => wr('NAV OFFSETS', k, '0,0,0,0'));
    wr('NAV OFFSETS', 'Modesel', st.ref);
  }
  // the Weapon list of the page: the high drag bombs of the loadout
  const skSelRow = () => {
    const w = SK && SK.w,
      L = (w && w.all) || [];
    return `<div class="wrow"><label>Weapon</label><select data-pick="bomb" title="The high drag bombs of the loadout">${
      L.length
        ? L.map(
            x =>
              `<option value="ld:${esc(x.name)}"${w && w.name == x.name ? ' selected' : ''}>${esc(x.name)} × ${x.n || 1}</option>`
          ).join('')
        : '<option value="auto">No high drag bomb</option>'
    }</select></div>`;
  };
  // the left column: the target, the Attack profile, the Weapon settings card
  function skLeft(weaponCard, tOpts, refOpts, egressCard) {
    SKSIG = skSig();
    const s = skP(skWho()),
      L = (SK && SK.L) || [],
      a = SK && SK.aim,
      r = a && a.kind == 'rwy' ? SK.rw[a.r] : SK && SK.rw && SK.rw[0],
      vip = st.ref == 'vip',
      // a member of a split flight after #1: its heading and end come from the split point, its run-in is the one of #1 (1.5.0-beta.76)
      sm = skN() > 1 && skWho() > 0 && !skExtShown(),
      lock = sm, // 1.5.0-beta.81 (user): with a VIP the Attack angle and Run from of #1 are free
      lockT = 'Set by the split point',
      ri = Math.round(((skN() > 1 ? skP(0) : s).runIn / FT_NM) * 2) / 2,
      tgt = `<div class="wcard"><h3>Reference</h3><div class="wrow"><label>Target STPT</label><select data-pick="tgt">${tOpts || '<option>none set</option>'}</select></div><p class="hint wnote" data-skbase>${esc(skBaseText())}</p>
      <div class="wrow"><label>Reference</label>${seg(
        'ref',
        [
          ['vip', 'VIP'],
          ['vrp', 'VRP'],
        ],
        st.ref
      )}</div>
      <div class="wrow wvip"${vip ? '' : ' hidden'}><label>VIP point</label><select data-pick="refpt">${refOpts}</select></div>
      ${skFlightRows()}
      <div class="wsri"${vip && !(st.strike.vipSet && skN() == 1) ? ' hidden' : ''}><div class="slr"><label>Run-in</label><input type="range" min="${SK_RUNIN[0]}" max="${SK_RUNIN[1]}" step="${SK_RUNIN[2]}" value="${ri}" data-sk="runIn"><em data-skem="runIn">${ri.toFixed(1)} NM</em></div></div>
      <p class="hint wnote">VRP: the run-in starts this far before the release, on the attack heading. VIP: the run-in starts at the VIP, and the line from the VIP to the target sets the attack heading. Move the Attack angle to turn onto your own attack line, the Run-in before the release. Apply writes the VRP or VIP, OA1 (the first release) and OA2 (the egress point).</p></div>`;
    if (!SK || !SK.w || !L.length)
      return tgt + `<div class="wcard"><h3>Strike</h3><p class="hint">${esc(skNone())}</p></div>`;
    const ends = r ? r.ends : ['A', 'B'];
    return `${tgt}<div class="wcard"><h3>Attack profile</h3>
      <div class="slr"><label>Target</label><input type="range" min="0" max="${L.length - 1}" step="1" value="${SK.ai}" data-sk="aim"><em data-skem="aim">${esc(a ? a.label : '')}</em></div>
      <div class="wrow"${lock ? ` title="${lockT}"` : ''}><label>Run from</label><span class="seg"><button type="button" class="${(SK.dir ? SK.dir.fromB : s.fromB) ? '' : 'on'}" data-skrun="0"${lock ? ' disabled' : ''}>${esc(a && a.kind == 'taxi' ? 'End A' : 'RWY ' + ends[0])}</button><button type="button" class="${(SK.dir ? SK.dir.fromB : s.fromB) ? 'on' : ''}" data-skrun="1"${lock ? ' disabled' : ''}>${esc(a && a.kind == 'taxi' ? 'End B' : 'RWY ' + ends[1])}</button></span></div>
      <div class="slr"${lock ? ` title="${lockT}"` : ''}><label>Attack angle</label><input type="range" min="-90" max="90" step="1" value="${SK.dir ? SK.dir.angle : s.angle}" data-sk="angle"${lock ? ' disabled' : ''}><em data-skem="angle">${SK.dir ? SK.dir.angle : s.angle}°</em></div>
      ${slider('releaseAltitude', 'Release alt.', ' ft', 0)}${slider('releaseSpeed', 'Release speed', ' kt', 0)}
      <p class="hint wnote">Target: the runway sections first, then the taxiways. Attack angle: 0° is along the runway, plus to the right, minus to the left. With a VIP, the VIP sets the angle and the end. In a split flight, the split point sets them for #2 to #4. The release altitude is AGL, as the radar altimeter shows it. The profile sets Pulses, Spacing and the arming delays of the Weapon settings, also for Pop-up, HADB and TOSS. You can change them after.</p></div>${egressCard}${weaponCard}`;
  }
  // the split flight (beta.65): Split, the members, the member shown, the formation and the gap between the TOTs
  const skSeg = (key, opts, cur) =>
    `<span class="seg">${opts.map(([v, l]) => `<button type="button" class="${String(cur) === String(v) ? 'on' : ''}" data-skm="${key}" data-v="${v}">${l}</button>`).join('')}</span>`;
  const SKAPP = new Set(); // the split rows already shown
  // the leg after the PUP of the member that extends in a cross (1.5.0-beta.77, user): its angle off the run-in and its length; the default
  // (null) flies straight to the start of its final and the sliders show it
  function skCrossRows(nw) {
    const M = st.strikeM,
      lg = SK && SK.all && SK.all[skN() - 1] && SK.all[skN() - 1].leg,
      off = M.xOff != null ? +M.xOff : lg && lg.off != null ? Math.round(lg.off / 5) * 5 : 0,
      d = M.xDist != null ? +M.xDist : lg && lg.dist != null ? Math.round((lg.dist / FT_NM) * 2) / 2 : 2,
      f = nw('xoff');
    return `<div class="slr${f}"><label>Cross off</label><input type="range" min="${SK_XOFF[0]}" max="${SK_XOFF[1]}" step="${SK_XOFF[2]}" value="${off}" data-skx="off"><em data-skxem="off">${off}°</em></div>
      <div class="slr${f}"><label>Cross leg</label><input type="range" min="${SK_XDIST[0]}" max="${SK_XDIST[1]}" step="${SK_XDIST[2]}" value="${d}" data-skx="dist"><em data-skxem="dist">${d.toFixed(1)} NM</em></div>`;
  }
  function skFlightRows() {
    const M = st.strikeM,
      size = Math.max(1, seatInfo().size),
      on = M.on && size > 1;
    let h = `<div class="wrow wgrp"><label>Flight</label><span class="wgrpb"><button type="button" class="btn g wsplit${on ? ' on' : ''}" data-sksplit${size < 2 ? ' disabled' : ''} title="${on ? 'Rejoin: one attack for the flight.' : 'Split: each member attacks its own section with its own profile.'}">${on ? 'Rejoin' : 'Split'}</button></span></div>`;
    if (!on) {
      SKAPP.clear();
      return h;
    }
    // the rows of the split fade in when they appear, not each time the panel is drawn again
    const nw = k => {
      const f = SKAPP.has(k) ? '' : ' sknew';
      SKAPP.add(k);
      return f;
    };
    const n = skN(),
      fm = nw('m');
    h += `<div class="wrow wgrp${fm}"><label>Members</label>${skSeg(
      'n',
      [2, 3, 4].filter(x => x <= size).map(x => [x, String(x)]),
      n
    )}</div>
      <div class="wrow wgrp${fm}"><label>Show</label>${skSeg(
        'who',
        Array.from({ length: n }, (_, k) => [k, skName(k)]),
        skWho()
      )}</div>
      <div class="wrow wgrp${fm}"><label>Formation</label>${skSeg(
        'form',
        [
          ['trail', 'Trail'],
          ['abreast', 'Abreast'],
          ['cross', 'Cross'],
        ],
        M.form
      )}</div>
      ${M.form == 'abreast' ? (SKAPP.delete('gap'), '') : `<div class="slr${nw('gap')}"><label>Gap</label><input type="range" min="0" max="90" step="1" value="${+M.gap || 0}" data-skgap><em data-skgapem>${+M.gap || 0} s</em></div>`}
      <div class="slr${nw('split')}" data-sksplitrow><label>Split point</label><input type="range" min="${SK_SPLIT[0]}" max="${SK_SPLIT[1]}" step="${SK_SPLIT[2]}" value="${+M.split || SK_SPLIT[3]}" data-sksplitd><em data-sksplitem>${(+M.split || SK_SPLIT[3]).toFixed(1)} NM</em></div>${M.form == 'cross' ? skCrossRows(nw) : (SKAPP.delete('xoff'), '')}
      <p class="hint wnote${fm}">Show: the member you set. The members fly together to the split point (PUP), then each one attacks its section. Trail: one after the other. Abreast: all together. Cross: the last member extends and crosses the others. Gap: the time between the TOTs. Apply writes the profile of your seat.</p>`;
    return h;
  }
  // the members #2-#4 made again from #1 for a formation (the sections of #1's runway, in order)
  function skForm(form, from = 1) {
    const L = (SK && SK.L) || [],
      lead = st.strike,
      a0 = L[lead.aim],
      sec = L.map((q, i) => [q, i])
        .filter(([q]) => a0 && q.kind == a0.kind && q.r == a0.r)
        .map(([, i]) => i);
    // abreast: side by side on parallel runs, so #1 takes the angle of the others too (30° at least, on its side): a run along the runway
    // would cross the sections and the paths of the others (beta.71)
    if (form == 'abreast' && Math.abs(lead.angle) < 30) lead.angle = lead.angle < 0 ? -30 : 30;
    for (let k = Math.max(1, from); k < 4; k++)
      st.strikeM.m[k] = {
        ...clone(lead),
        ...formMember(form, k, { aim: lead.aim, angle: lead.angle, fromB: lead.fromB }, sec),
        akey: '',
        extAuto: true, // the member that extends in a cross: the default final until the pilot sets it (beta.77)
        __ok: 1,
      };
    // a new formation: the leg of the member that extends goes back to its default (beta.77)
    if (from <= 1) st.strikeM.xOff = st.strikeM.xDist = null;
  }
  const skBaseText = () =>
    RWY.busy
      ? 'Reading the airbase…'
      : RWY.data
        ? RWY.data.name +
          ' · ' +
          ((SK && SK.rw && SK.rw.length) || 0) +
          ' runway' +
          (SK && SK.rw && SK.rw.length == 1 ? '' : 's')
        : deps.rwyAt
          ? 'No airbase with a runway within 2 km of this steerpoint.'
          : 'The airbase needs the BMS folder (Settings).';
  const skNone = () =>
    !(SK && SK.w)
      ? 'This page is for high drag bombs. The loadout has no high drag bomb. Use Pop-up, HADB or TOSS for this attack.'
      : RWY.busy
        ? 'Reading the airbase…'
        : 'Choose a Target STPT on an airbase with a runway.';
  // the page cannot be used (no high drag bomb, no runway at the target): the orange page of the other tabs, with the way to another attack
  // (user, 2026-12-28) -> {why, tab, pick (the Target STPT can fix it), busy} | null
  function skBlock() {
    const w = skWeapon(0);
    // no campaign or no flight (1.5.0-beta.77, user): the grey line of the other pages, not the orange page of the loadout
    if (!w && deps.loadKnown && !deps.loadKnown())
      return {
        why: 'Open a campaign: Strike plans the attack of a flight of its ATO on a runway.',
        tab: '',
        pick: false,
        none: true,
      };
    if (!w)
      return {
        why: 'The loadout has no high drag bomb. Strike is planned for high drag bombs on a runway. Use Pop-up, HADB or TOSS for this attack.',
        tab: 'No high drag bomb in the loadout.',
        pick: false,
      };
    if (!ctx || !ctx.t)
      return { why: 'Choose a Target STPT on an airbase with a runway.', tab: 'No Target STPT.', pick: true };
    if (!deps.rwyAt)
      return {
        why: 'The airbase needs the BMS folder (Settings).',
        tab: 'The airbase needs the BMS folder.',
        pick: false,
      };
    if (RWY.busy || !RWY.key) return { why: 'Reading the airbase…', tab: '', pick: false, busy: true };
    const d = RWY.data;
    if (!d || !d.air || !runwaysOf(d.air, d.feats || []).length)
      return {
        why:
          (d ? d.name + ' has no runway' : 'No airbase with a runway within 2 km of this steerpoint') +
          '. Strike is planned for an attack on a runway. Choose another Target STPT, or use Pop-up, HADB or TOSS for this attack.',
        tab: 'No runway at the Target STPT.',
        pick: true,
      };
    return null;
  }
  // the map card: the same head as the Horizontal envelope of Pop-up, HADB and TOSS (Edit points, Fit view, Map filters, Map layer, Objects)
  const mapHead = title =>
    `<div class="wh"><h3>${title}</h3><button class="btn g${deps.isEdit && deps.isEdit() ? ' on' : ''}" type="button" data-edit title="Edit points: the DTC points of the map (PPT, targets, lines) can be dragged only when this is on. Off by default, so a point is not moved by mistake.">Edit points: ${deps.isEdit && deps.isEdit() ? 'On' : 'Off'}</button><span style="flex:1"></span><button class="btn g" type="button" data-fit>Fit view</button><button class="btn g" type="button" style="min-width:104px" data-planonly title="Map filters: as chosen on the Map page, none, only the flight plan, or the flight plan with the PPT rings. Press to change.">All filters</button></div>
          <div class="wrow wmap"><label>Map layer</label>${seg(
            'mapon',
            [
              ['1', 'On'],
              ['0', 'Off'],
            ],
            st.map.on ? 1 : 0
          )}<div class="slr"${st.map.on ? '' : ' hidden'}><label>Opacity</label><input type="range" min="0" max="100" step="5" value="${st.map.op}" data-mop><em data-em="mop">${st.map.op}%</em></div><span class="hint" id="wpmn"></span><div class="wobj"><label>Objects</label>${seg(
            'objon',
            [
              ['1', 'On'],
              ['0', 'Off'],
            ],
            deps.objectsOn && deps.objectsOn() ? 1 : 0
          )}</div></div>`;
  // the panel: the left column, the map (beta.64) and the runway pattern (the centre column stays in view, as on Pop-up), the results
  const skPanel = (tabs, left, tOpts) => {
    const b = skBlock();
    if (b && !b.busy)
      return `${tabs}<div class="wcard sdnone fx${b.none ? '' : ' wlow'}"><h3>Strike</h3><p class="hint">${esc(b.why)}</p>${b.pick ? `<div class="wrow"><label>Target STPT</label><select data-pick="tgt">${tOpts || '<option>none set</option>'}</select></div>` : ''}</div>`;
    return `${tabs}<div class="wpg"><div class="wpl">${left}</div><div class="wpc wstick"><div class="wcard" id="wpmc">${mapHead('Horizontal envelope')}<div id="wph" class="wmapbox"></div><div class="wleg" data-skleg></div><p class="hint wnote">The layer and the flight plan are those of the Map page. Click the map, then scroll to zoom. Drag to move. With Edit points on, drag the VRP or OA2.</p></div><div class="wcard"><div class="wh"><h3>Runway pattern</h3><span class="hint" data-skhint></span></div><canvas class="skcv" width="2160" height="600" role="img" aria-label="The runway, its sections, the run-in, the impacts of the stick and the egress"></canvas><div class="wleg" data-skleg2></div></div></div><div class="wpr" id="wpr"></div></div>`;
  };
  // the picture of the airbase (the Target page's planPicture), the runway of the aim across it, end A on the left
  function skPic(R = SK) {
    const d = SK.d,
      r = R.aim.kind == 'rwy' ? SK.rw[R.aim.r] : SK.rw[0],
      key = d.id + '|' + d.c + '|' + SK.rw.indexOf(r); // the place too: an objective read again elsewhere is another picture
    if (SKPIC.has(key)) return SKPIC.get(key);
    const top = ((Math.atan2(r.u.e, r.u.n) * 180) / Math.PI + 270) % 360,
      w = (r.len * 1.3) / FT_KM,
      box = rotBox(r.o.e / FT_KM, r.o.n / FT_KM, w, (w * 1040) / 2160, top),
      p = planPicture(d.feats || [], d.c, d.id || 1, [], null, box, d.air, d.around || [], d.wood || []);
    SKPIC.set(key, p);
    return p;
  }
  // an arrow on the leg a-b of a canvas (the part of it inside the picture), pointing along it
  function skArrowOn(g, a, b, c, W, H, sz, nearEnd, y0 = 0) {
    // the part of the leg inside the picture (y0 to y0 + H: the band shown), then the arrow at 60 % of it (the run-in: near its end, where it
    // comes to the runway)
    const ins = p => p[0] >= 0 && p[1] >= y0 && p[0] <= W && p[1] <= y0 + H;
    let p0 = a,
      p1 = b;
    for (let i = 0; i < 2; i++) {
      const out = i ? p1 : p0,
        inn = i ? p0 : p1;
      if (ins(out) || !ins(inn)) continue;
      let lo = 0,
        hi = 1;
      for (let k = 0; k < 20; k++) {
        const m = (lo + hi) / 2,
          q = [inn[0] + (out[0] - inn[0]) * m, inn[1] + (out[1] - inn[1]) * m];
        if (ins(q)) lo = m;
        else hi = m;
      }
      const q = [inn[0] + (out[0] - inn[0]) * lo, inn[1] + (out[1] - inn[1]) * lo];
      if (i) p1 = q;
      else p0 = q;
    }
    if (!ins(p0) && !ins(p1)) return;
    const f = nearEnd ? 0.6 : 0.5,
      x = p0[0] + (p1[0] - p0[0]) * f,
      y = p0[1] + (p1[1] - p0[1]) * f,
      an = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    g.save();
    g.translate(x, y);
    g.rotate(an + Math.PI / 2);
    g.beginPath();
    g.moveTo(0, -sz);
    g.lineTo(sz * 0.75, sz * 0.75);
    g.lineTo(0, sz * 0.3);
    g.lineTo(-sz * 0.75, sz * 0.75);
    g.closePath();
    g.fillStyle = c;
    g.strokeStyle = 'rgba(0,0,0,.85)';
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.stroke();
    g.fill();
    g.restore();
  }
  // a hostile unit: the red diamond of the Map page and the Target page (APP-6 look) with its inner sign, its name under it
  function skUnit(g, px, py, glyph, name) {
    const p = unitSign(glyph, 'hostile'),
      sz = 24;
    g.save();
    g.translate(px, py);
    g.fillStyle = 'rgba(15,20,25,.85)';
    g.strokeStyle = '#ff5d5d';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -sz);
    g.lineTo(sz, 0);
    g.lineTo(0, sz);
    g.lineTo(-sz, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.scale(sz / 12, sz / 12);
    g.fillStyle = '#ff5d5d';
    g.strokeStyle = '#ff5d5d';
    g.lineWidth = 1.3;
    if (p.l) g.stroke(new Path2D(p.l));
    if (p.f) g.fill(new Path2D(p.f));
    if (p.t) {
      g.font = `700 ${p.t[1]}px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillText(p.t[0], 0, p.t[2]);
    }
    g.restore();
    if (name) {
      g.font = '600 24px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(11,16,21,.9)';
      g.strokeText(String(name), px, py + sz + 26);
      g.fillStyle = '#ff9a9a';
      g.fillText(String(name), px, py + sz + 26);
    }
  }
  // the picture is 2160 x 1040; a lower canvas (the page, 1.5.0-beta.79: 2160 x 600 so the centre column fits the window as on Pop-up) shows its
  // middle band, where the runway lies (the middle 40 % of the picture)
  function skDraw(cv, R = SK) {
    const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')),
      W = cv.width,
      Hc = cv.height,
      H = 1040,
      off = Math.max(0, (H - Hc) / 2);
    g.fillStyle = '#0b1015';
    g.fillRect(0, 0, W, Hc);
    if (!R || !R.aim) return;
    let p;
    try {
      p = skPic(R);
    } catch (e) {
      return;
    }
    g.save();
    g.translate(0, -off);
    skDrawIn(g, p, R, W, H, Hc, off);
    g.restore();
  }
  function skDrawIn(g, p, R, W, H, Hc, off) {
    g.drawImage(p.c, 0, 0, W, H);
    const P = q => {
        const [u, v] = toUV(p.geo, q.e / FT_KM, q.n / FT_KM);
        return [u * W, v * H];
      },
      mpx = W / (geoWidth(p.geo) * 1000) / 3.28084, // px per ft
      at = (q, s, t) => ({ n: q.o.n + q.u.n * s - q.u.e * t, e: q.o.e + q.u.e * s + q.u.n * t });
    // the sections: a line across the runway between two, the name over it
    g.lineWidth = 3;
    g.font = '600 26px system-ui, sans-serif';
    g.textAlign = 'center';
    SK.rw.forEach((r, ri) =>
      r.secs.forEach((q, si) => {
        if (si) {
          const [x1, y1] = P(at(r, q.a, -r.wid / 2)),
            [x2, y2] = P(at(r, q.a, r.wid / 2));
          g.strokeStyle = 'rgba(11,16,21,.85)';
          g.beginPath();
          g.moveTo(x1, y1);
          g.lineTo(x2, y2);
          g.stroke();
        }
        const L = SK.L.findIndex(x => x.kind == 'rwy' && x.r == ri && x.s == si),
          [x, y] = P(at(r, (q.a + q.b) / 2, -r.wid / 2 - 70));
        g.fillStyle = 'rgba(11,16,21,.72)';
        const t = SK.L[L] ? SK.L[L].label.replace(/^RWY [^·]*· /, '') : '';
        g.fillRect(x - g.measureText(t).width / 2 - 6, y - 22, g.measureText(t).width + 12, 30);
        g.fillStyle = '#e6edf3';
        g.fillText(t, x, y);
      })
    );
    // the aim: its outline
    const A = R.aim,
      c = [
        at(A, -A.len / 2, -A.wid / 2),
        at(A, A.len / 2, -A.wid / 2),
        at(A, A.len / 2, A.wid / 2),
        at(A, -A.len / 2, A.wid / 2),
      ].map(P);
    g.strokeStyle = '#38d6f2';
    g.lineWidth = 5;
    g.beginPath();
    c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.stroke();
    // 1.5.0-beta.76 (user, 2026-12-28): each path is one line, thick to the last release and thin on the egress, with an arrow on the last leg of the
    // run-in and on the egress; the member shown green, the others white; the release a dot (blue, white for the others)
    const poly = (q, c, w) => {
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(0,0,0,.7)';
      g.lineWidth = w + 4;
      g.beginPath();
      q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    };
    const legs = (r, own) => {
      if (!r.path) return;
      const seg = kk => (r.path.segs.find(z => z[0] == kk) || [])[1],
        c = own ? SKC1 : SKW,
        w = own ? 13 : 6,
        ing = (seg('ingress') || []).map(P),
        run = [...ing, ...(seg('attack') || []).slice(1).map(P)],
        eg = seg('escape');
      poly(run, c, w);
      if (ing.length > 1) skArrowOn(g, ing[ing.length - 2], ing[ing.length - 1], c, W, Hc, own ? 26 : 18, true, off);
      if (eg) {
        const q = eg.map(P);
        poly(q, c, own ? 4.5 : 2.5);
        skArrowOn(g, q[0], q[1], c, W, Hc, own ? 26 : 18, false, off);
      }
      const [x, y] = P(r.path.rel);
      g.fillStyle = '#000';
      g.beginPath();
      g.arc(x, y, own ? 13 : 11, 0, 7);
      g.fill();
      g.fillStyle = own ? '#38bdf8' : SKW;
      g.beginPath();
      g.arc(x, y, own ? 11 : 9, 0, 7);
      g.fill();
    };
    const other = r => r.k !== R.k;
    (SK.all || []).forEach(r => other(r) && legs(r, false));
    legs(R, true);
    // the enemy units our side spotted near the runway (the fog of war: the Target page's units)
    SKU = [];
    try {
      const th = deps.threats ? deps.threats() : null;
      (th ? th.units || [] : []).forEach(u => {
        const [x, y] = P({ e: u.x * FT_KM, n: u.y * FT_KM });
        if (x < 24 || y < off + 24 || x > W - 24 || y > off + Hc - 24) return;
        SKU.push(u);
        skUnit(g, x, y, u.glyph, u.name);
      });
    } catch (e) {
      SKU = [];
    }
    // the bombs: red on an aim, grey off it; the other members of a split flight white, with their number
    const rr = Math.max(6, 12 * mpx);
    (SK.all || []).forEach(r => {
      if (!other(r)) return;
      const c = SKW;
      for (const b of r.bombs) {
        const [x, y] = P(b);
        g.fillStyle = 'rgba(0,0,0,.6)';
        g.beginPath();
        g.arc(x, y, rr * 0.9 + 2, 0, 7);
        g.fill();
        g.fillStyle = c;
        g.beginPath();
        g.arc(x, y, rr * 0.9, 0, 7);
        g.fill();
      }
      if (r.bombs.length) {
        const [x, y] = P(r.bombs[0]);
        g.font = '700 26px system-ui, sans-serif';
        g.textAlign = 'center';
        g.lineWidth = 6;
        g.strokeStyle = 'rgba(11,16,21,.9)';
        g.strokeText(skName(r.k), x, y - rr - 12);
        g.fillStyle = c;
        g.fillText(skName(r.k), x, y - rr - 12);
      }
    });
    for (const b of R.bombs) {
      const [x, y] = P(b),
        on = SK.L.some(q => onAim(q, b));
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.beginPath();
      g.arc(x + 2, y + 2, rr, 0, 7);
      g.fill();
      g.fillStyle = on ? '#ff3b30' : '#9aa3ad';
      g.beginPath();
      g.arc(x, y, rr, 0, 7);
      g.fill();
    }
  }
  function skResults() {
    if (!SK || !SK.aim) return '';
    const s = skP(skWho()),
      T = tgtElv(),
      tiles = [
        ['Attack heading', hm(SK.hdg) + '°'],
        ['Release before the target', fmt(SK.fall ? SK.fall.range : 0) + ' ft'],
        ['Fall', SK.fallT.toFixed(1) + ' s' + (isRocket(SK.w.name) ? ' · Estimated' : '')],
        ['Stick', fmt((SK.E.ripplePulses - 1) * SK.E.stickSpacing) + ' ft'],
      ];
    if (SK.fc) tiles.push(['Fragments clear', SK.fragMra != null ? msl(SK.fragMra, T) : 'n/a']);
    const all = SK.all && SK.all.length > 1 ? SK.all : null;
    if (all) tiles.unshift(['TOT ' + skName(SK.k), (SK.tot >= 0 ? '+' : '') + Math.round(SK.tot || 0) + ' s']);
    // the split flight: the bombs of every member on each aim hit, against the direct hits it needs
    const fl = all
      ? (() => {
          const by = new Map();
          all.forEach(r =>
            r.hits.forEach(h => {
              const o = by.get(h.k) || { label: h.label, need: h.need, immune: h.immune, n: Array(all.length).fill(0) };
              o.n[r.k] += h.n;
              by.set(h.k, o);
            })
          );
          const R = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, o]) => o);
          return `<div class="wcard"><h3>Flight</h3><table class="dt"><tr><th></th>${all.map(r => `<th>${skName(r.k)}</th>`).join('')}</tr>
            <tr><td>Target</td>${all.map(r => `<td>${esc(r.aim.label)}</td>`).join('')}</tr>
            <tr><td>Attack heading</td>${all.map(r => `<td>${hm(r.hdg)}°</td>`).join('')}</tr>
            <tr><td>TOT</td>${all.map(r => `<td>${(r.tot >= 0 ? '+' : '') + Math.round(r.tot || 0)} s</td>`).join('')}</tr></table>
            <table class="dt" style="margin-top:8px"><tr><th>Target hit</th>${all.map(r => `<th>${skName(r.k)}</th>`).join('')}<th>Total</th></tr>${R.map(
              o => {
                const t = o.n.reduce((a, b) => a + b, 0);
                return `<tr><td>${esc(o.label)}</td>${o.n.map(v => `<td>${v || ''}</td>`).join('')}<td class="${o.immune || (o.need && t < o.need) ? 'wamb' : ''}">${o.immune ? 'no damage' : o.need ? t + ' (' + o.need + ' needed)' : t}</td></tr>`;
              }
            ).join('')}</table></div>`;
        })()
      : '';
    const rows = SK.hits.length
      ? SK.hits
          .map(
            h =>
              `<tr><td>${esc(h.label)}</td><td class="${h.immune || (h.need && h.n < h.need) ? 'wamb' : ''}">${h.immune ? h.n + ' · no damage in BMS' : h.need ? h.n + ' bomb' + (h.n > 1 ? 's' : '') + ' (' + h.need + ' needed)' : h.n + ' bomb' + (h.n > 1 ? 's' : '')}</td></tr>`
          )
          .join('')
      : '<tr><td>No aim hit</td><td class="wamb">0</td></tr>';
    const C = SK.checks || [];
    return `<div class="wpt">${tiles.map(([a, b]) => `<div class="tile"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
      ${fl}<div class="wcard"><h3>Results${all ? ' · ' + skName(SK.k) : ''}</h3><table class="dt"><tr><th>Target hit</th><th>Direct hits</th></tr>${rows}</table><p class="hint wnote">Direct hits needed: the hit points of the section against the damage of one bomb (BMS files). A bomb that falls near a section is not counted.</p></div>
      <div class="wcard"><h3>Checks</h3>${C.length ? C.map(([t, red]) => `<div class="${red ? 'wbad' : 'wamb'}">${esc(t)}</div>`).join('') : '<div class="hint">All checks are good.</div>'}</div>
      ${skOffsHtml()}
      <div class="wcard"><h3>DTC lines</h3><table class="dt">${dtcRows({
        prof: st.fz.prof,
        sub: st.fz.sub,
        ftype: st.fz.ftype,
        ad1: SK.E.ad1,
        ad2: SK.E.ad2,
        pulses: SK.E.ripplePulses,
        pair: s.releaseMode == 'pair',
        sp: SK.E.stickSpacing,
      })
        .map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`)
        .join(
          ''
        )}</table><p class="hint wnote">${doneText() || 'Apply to the DTC (top right) writes these values into bomb profile ' + st.fz.prof + '.'}</p></div>`;
  }
  const skOffsHtml = () => {
    const R = skRows();
    return R.length
      ? `<div class="wcard"><h3>NAV OFFSETS</h3><table class="dt"><tr><th></th><th>Bearing</th><th>Range ft</th><th>Elev. MSL</th></tr>${R.map(x => `<tr><td>${esc(x.label)}</td><td>${b3(x.row.brg)}°</td><td>${fmt(x.row.rng)}</td><td>${fmt(x.alt)} ft</td></tr>`).join('')}</table></div>`
      : '';
  };
  // the map: the path over the Map page's own map (the attack pages' ensureMap), the impacts, the threats entered in red
  // 1.5.0-beta.76 (user, 2026-12-28): the member shown in the colour of the run-in, the other members white
  const SKC1 = '#34d399',
    SKW = '#f8fafc';
  const brgFt = (a, b) => ((((Math.atan2(b.e - a.e, b.n - a.n) * 180) / Math.PI) % 360) + 360) % 360;
  // the VRP dragged to q: the attack heading from q to the aim (the angle and the end of Run from that give it, 0-90°), the run-in from q to the release
  function skDragVrp(q) {
    const s = skP(skWho()),
      A = SK.aim,
      h = brgFt(q, A.o),
      rb = ((Math.atan2(A.u.e, A.u.n) * 180) / Math.PI + 360) % 360,
      best = [false, true]
        .map(fromB => {
          const d = ((((h - rb - (fromB ? 180 : 0)) % 360) + 540) % 360) - 180, // -180..180
            angle = Math.max(-90, Math.min(90, Math.round(d)));
          return { fromB, angle, err: Math.abs(d - angle) };
        })
        .sort((a, b) => a.err - b.err)[0];
    s.fromB = best.fromB;
    s.angle = best.angle;
    const run = Math.hypot(q.n - A.o.n, q.e - A.o.e) - Math.hypot(SK.path.rel.n - A.o.n, SK.path.rel.e - A.o.e);
    s.runIn = Math.max(SK_RUNIN[0], Math.min(SK_RUNIN[1], Math.round((run / FT_NM) * 2) / 2)) * FT_NM;
  }
  // OA2 dragged to q: the egress heading set from the last release, its range
  function skDragOa2(q) {
    const s = skP(skWho()),
      a = SK.path.relLast,
      [lo, hi] = NM.egressRange;
    s.egressTurn = 'set';
    s.egressHeading = Math.round(brgFt(a, q));
    s.egressRange =
      Math.max(lo, Math.min(hi, Math.round((Math.hypot(q.n - a.n, q.e - a.e) / FT_NM) * 10) / 10)) * FT_NM;
  }
  // the key of the runway pattern: the marks, and the other members of a split flight in their colours
  // the key of the lines (1.5.0-beta.76): the path of the member shown (thick to the release, thin on the egress), the release, the other members
  // (white); `first`: the items of the picture before these, [kind 'ln' | 'dot', colour, text, width, dash]
  function skKey(first = [], last = []) {
    const d = (c, t) => `<span><i class="skdot" style="background:${c}"></i>${t}</span>`,
      ln = (c, t, w = 3, dash = '') =>
        `<span><svg width="26" height="8" aria-hidden="true"><path d="M0 4H26" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/></svg>${t}</span>`,
      it = ([k, c, t, w, dash]) => (k == 'dot' ? d(c, t) : ln(c, t, w, dash)),
      split = !!(SK && SK.all && SK.all.length > 1);
    return [
      ...first.map(it),
      ln(SKC1, (split ? skName(SK.k) + ' ' : '') + 'run-in and release', 5),
      ln(SKC1, 'egress', 2),
      d('#38bdf8', 'release (OA1)'),
      ...(split ? [d('#f0b040', 'PUP (split)'), ln(SKW, 'other members', 3)] : []),
      ...last.map(it),
    ].join('');
  }
  // the key of the runway pattern
  function skLegend2() {
    return skKey(
      [
        ['dot', '#ff3b30', 'bomb on the target'],
        ['dot', '#9aa3ad', 'bomb off the runway'],
        ['dot', '#38d6f2', 'target'],
      ],
      SKU.length ? [['dot', '#ff5d5d', 'enemy unit']] : []
    );
  }
  let SKU = []; // the enemy units drawn on the runway pattern (for its key)
  // the drawing of the attack on a map (1.5.0-beta.80: also the Strike layer of the Map page, page false: nothing to drag); SK computed
  function skLayersOn(L, map, WL, RN, page) {
    const ll = p => deps.ll(p.n, p.e),
      lt = lightMap(map);
    const line = (pts, c, d, w = 4) => {
      const q = pts.map(ll);
      L.polyline(q, { renderer: RN, color: '#000', weight: w + 2, opacity: lt ? 0.85 : 0.4, interactive: false }).addTo(
        WL
      );
      L.polyline(q, { renderer: RN, color: c, weight: w, dashArray: d || null, interactive: false }).addTo(WL);
    };
    const lab = (p, t, dir = 'right', off = [8, 0]) =>
      L.circleMarker(ll(p), { radius: 0, opacity: 0, fillOpacity: 0, interactive: false, renderer: RN })
        .bindTooltip(labTip(L, t, { permanent: true, direction: dir, className: 'wplab', offset: off }))
        .addTo(WL);
    const dot = (p, c, r = 5) =>
      L.circleMarker(ll(p), {
        renderer: RN,
        radius: r,
        color: '#000',
        weight: 1,
        fillColor: c,
        fillOpacity: 1,
        interactive: false,
      }).addTo(WL);
    // the threats the path enters: their ring in red over the ring of the Map page
    const T = ctx.TA.filter(x => x.ringFt > 0 && SK.thr.some(t => t.name == x.label));
    T.forEach(t =>
      L.circle(ll(t), {
        renderer: RN,
        radius: t.ringFt / 3.28084,
        color: '#ff4d4d',
        weight: 2,
        dashArray: '6 6',
        fill: false,
        interactive: false,
      }).addTo(WL)
    );
    // the direction of a leg: an arrow on it (run-in and egress, user 2026-12-28), turned on the screen
    const arrow = (a, b, c, f = 0.55, sz = 22) => {
      if (!a || !b) return;
      const p = { n: a.n + (b.n - a.n) * f, e: a.e + (b.e - a.e) * f },
        A = map.latLngToLayerPoint(ll(a)),
        B = map.latLngToLayerPoint(ll(b)),
        d = (Math.atan2(B.x - A.x, A.y - B.y) * 180) / Math.PI;
      L.marker(ll(p), {
        icon: L.divIcon({
          className: 'skarw',
          html: `<svg width="${sz}" height="${sz}" viewBox="-11 -11 22 22" style="transform:rotate(${d.toFixed(1)}deg)"><path d="M0 -9L7 7L0 3L-7 7Z" fill="${c}" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
          iconSize: [sz, sz],
          iconAnchor: [sz / 2, sz / 2],
        }),
        interactive: false,
        keyboard: false,
      }).addTo(WL);
    };
    // the arrows of a path: the member shown on its first leg and on each leg after it, the others only after the common leg (one colour, beta.76)
    const legArrows = (r, c) => {
      const seg = k => (r.path.segs.find(z => z[0] == k) || [])[1];
      // the legs between the points of the plan (the turns are arcs: an arrow at the middle of each leg, on its straight part; beta.77)
      const i = [r.path.start, ...(r.path.via || []), r.path.rel],
        e = seg('escape'),
        col = c || SKC1,
        sz = c ? 16 : 22;
      for (let j = c && i.length > 2 ? 1 : 0; j < i.length - 1; j++) arrow(i[j], i[j + 1], col, 0.5, sz);
      if (e) arrow(e[e.length - 2], e[e.length - 1], col, 0.6, sz);
    };
    // 1.5.0-beta.76 (user, 2026-12-28): the path of the member shown is one line, thick to the last release, thin on the egress; the other members of
    // a split flight are white; the release a dot as large as the VRP, blue (white for the others); the number of a member at its release
    const path1 = (r, c, w) => {
      const seg = kk => (r.path.segs.find(z => z[0] == kk) || [])[1];
      const run = [...(seg('ingress') || []), ...(seg('attack') || []).slice(1)],
        eg = seg('escape');
      line(run, c, '', w);
      if (eg) line(eg, c, '', Math.max(1.5, w / 2.2));
    };
    (SK.all || []).forEach(r => {
      if (r === SK.all[SK.k] || !r.path) return;
      path1(r, SKW, 3);
      legArrows(r, SKW);
      r.bombs.forEach(b => dot(b, SKW, 3));
      dot(r.path.rel, SKW, 6);
      lab(r.path.rel, skName(r.k), 'bottom', [0, 8]);
    });
    // the fragments of the bombs of the member shown (1.5.0-beta.77, user: as Pop-up): the lethal radius around the first and the last impact; the
    // drogue and rocket bombs have no fragment class (fc null)
    if (SK.fc) {
      const ev = envelope(SK.fc.lb);
      if (ev && ev.out > 0)
        [SK.bombs[0], SK.bombs[SK.bombs.length - 1]]
          .filter((q, i, a) => q && a.indexOf(q) === i)
          .forEach(q =>
            L.circle(ll(q), {
              renderer: RN,
              radius: ev.out * 0.3048,
              color: '#ff3b3b',
              weight: 2,
              opacity: 0.95,
              fillColor: '#ff3b3b',
              fillOpacity: 0.07,
              interactive: false,
            }).addTo(WL)
          );
    }
    const fl = (SK.path.segs.find(z => z[0] == 'fall') || [])[1];
    if (fl) line(fl, '#ff5d5d', '6 5', 2);
    path1(SK, SKC1, 5);
    legArrows(SK);
    // the impacts of the member shown (1.5.0-beta.78, user): red on a section, grey off the runway, as on the runway pattern
    SK.bombs.forEach(b => dot(b, SK.L && SK.L.some(q => onAim(q, b)) ? '#ff3b30' : '#9aa3ad', 3.5));
    // Edit points on: the VRP (run-in and heading) and OA2 (egress heading and range) are dragged on the map
    const ed = page && !!(deps.isEdit && deps.isEdit()) && !!deps.fromLL,
      grab = (p, c, name, f) => {
        const m = L.marker(ll(p), {
          icon: L.divIcon({
            className: 'wpdia',
            html: `<i style="background:${c}"></i>`,
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          }),
          keyboard: false,
          draggable: true,
          zIndexOffset: 600,
        }).addTo(WL);
        m.bindTooltip(esc(name + ' · drag it'));
        m.on('dragend', () => {
          const q = m.getLatLng(),
            [gx, gy] = deps.fromLL(q.lat, q.lng);
          skCommit();
          f({ n: gy * FT_KM, e: gx * FT_KM });
          st.applied = st.cleared = null;
          save();
          draw(false);
        });
      };
    // the VRP or VIP: the reference of the Pop-up page (orange, large); the PUP where a split flight splits
    if (ed && st.ref != 'vip' && skWho() == 0) grab(SK.path.start, '#f0b040', 'VRP', skDragVrp);
    else dot(SK.path.start, '#f0b040', 7);
    lab(SK.path.start, st.ref == 'vip' ? 'VIP · reference' : 'VRP · run-in');
    if (SK.path.via && SK.path.via.length) {
      dot(SK.path.via[0], '#f0b040', 5);
      lab(SK.path.via[0], skN() > 1 ? 'PUP · split' : 'PUP · turn', 'right', [8, 0]);
    }
    dot(SK.path.rel, '#38bdf8', 6);
    lab(SK.path.rel, (SK.all && SK.all.length > 1 ? skName(SK.k) + ' · ' : '') + 'OA1 · release', 'top', [0, -8]);
    if (SK.path.oa2) {
      if (ed && skP(skWho()).oa2Mode == 'egress') grab(SK.path.oa2, '#a78bfa', 'OA2', skDragOa2);
      else dot(SK.path.oa2, '#a78bfa', 5);
      lab(SK.path.oa2, 'OA2');
    }
    if (ctx.stPos) {
      dot(ctx.stPos, '#fff', 5);
      lab(ctx.stPos, ctx.t.name || 'Target', 'bottom', [0, 8]);
    }
  }
  function skMap(root) {
    const lg = root.querySelector('[data-skleg]');
    if (lg)
      lg.innerHTML = skKey([
        ['ln', '#ff5d5d', 'bomb fall', 2, '6 5'],
        ['dot', '#f0b040', st.ref == 'vip' ? 'VIP' : 'VRP'],
        ...(SK && SK.fc ? [['ln', '#ff3b3b', 'fragments (lethal radius)', 2, '']] : []),
      ]);
    if (!SK || !SK.path || !root.querySelector('#wph')) return;
    if (!M) {
      if (!failed && !pend)
        pend = ensureMap().then(() => {
          pend = null;
          if (M && st.mode == 'strike') skMap(deps.root);
          else if (failed) {
            const n = deps.root.querySelector('#wpmn');
            if (n) n.textContent = mapNote;
          }
        });
      return;
    }
    const { L, map, WL } = M,
      RN = map._wpR,
      ll = p => deps.ll(p.n, p.e);
    map.invalidateSize();
    applyOp();
    WL.clearLayers();
    skLayersOn(L, map, WL, RN, true);
    if (seen && seen != viewKey()) fit = true;
    if (fit) {
      fit = false;
      const all = (SK.all || [SK]).flatMap(r => [
        r.path.start,
        r.path.rel,
        ...(r.path.oa2 ? [r.path.oa2] : []),
        ...r.bombs,
      ]);
      map.fitBounds(L.latLngBounds(all.map(ll)), { padding: [50, 50], maxZoom: 13, animate: false });
    }
    seen = viewKey();
  }
  // after each calculation: the values the profile set into the Weapon settings card, the pictures and the results
  function skPaint(root) {
    if (skSig() !== SKSIG) return draw(false);
    skWire(root);
    const s = skP(skWho());
    const set = (q, v, t) => {
      const e = /** @type {HTMLInputElement|null} */ (root.querySelector(q));
      if (e && document.activeElement !== e) e.value = String(v);
      if (t != null) {
        const m = root.querySelector(
          q.replace(/input\[data-(\w+)=/, '[data-$1em=').replace('[data-slem=', '[data-em=')
        );
        if (m) m.textContent = t;
      }
    };
    // the Attack profile too: a state set from outside (a mission opened, the tests) keeps the left column
    set('input[data-sk=aim]', SK && SK.ai != null ? SK.ai : s.aim);
    set('input[data-sk=angle]', s.angle, s.angle + '°');
    root
      .querySelectorAll('[data-skrun]')
      .forEach(b => b.classList.toggle('on', /** @type {HTMLElement} */ (b).dataset.skrun == (s.fromB ? '1' : '0')));
    set('input[data-sl=releaseAltitude]', s.releaseAltitude);
    const rem = root.querySelector('[data-em=releaseAltitude]');
    if (rem) rem.innerHTML = altEm(s.releaseAltitude);
    set('input[data-sl=releaseSpeed]', s.releaseSpeed);
    const E = (SK && SK.E) || {
      ripplePulses: s.ripplePulses,
      stickSpacing: s.stickSpacing,
      ad1: st.fz.c1ad1,
      ad2: st.fz.c1ad2,
    };
    set('input[data-num=ripplePulses]', E.ripplePulses);
    set('input[data-sl=stickSpacing]', E.stickSpacing, fmt(E.stickSpacing) + ' ft');
    set('input[data-fz=c1ad1]', E.ad1, E.ad1.toFixed(2) + ' s');
    set('input[data-fz=c1ad2]', E.ad2, E.ad2.toFixed(2) + ' s');
    root
      .querySelectorAll('[data-set=releaseMode]')
      .forEach(b => b.classList.toggle('on', b.dataset.v == s.releaseMode));
    const bt = root.querySelector('[data-skbase]');
    if (bt) bt.textContent = skBaseText();
    const em = root.querySelector('[data-skem=aim]');
    if (em && SK && SK.aim) em.textContent = SK.aim.label;
    // the names of the two ends of Run from follow the aim (set here: a panel built again would stop the Aim slider under the pointer)
    if (SK && SK.aim) {
      const r = SK.aim.kind == 'rwy' ? SK.rw[SK.aim.r] : SK.rw[0],
        ends = r ? r.ends : ['A', 'B'],
        tx = SK.aim.kind == 'taxi';
      root.querySelectorAll('[data-skrun]').forEach((b, i) => {
        const t = tx ? (i ? 'End B' : 'End A') : 'RWY ' + ends[i];
        if (b.textContent != t) b.textContent = t;
      });
    }
    const lg2 = root.querySelector('[data-skleg2]');
    if (lg2) lg2.innerHTML = skLegend2();
    const cv = /** @type {HTMLCanvasElement|null} */ (root.querySelector('.skcv'));
    if (cv) skDraw(cv);
    const hi = root.querySelector('[data-skhint]');
    if (hi) hi.textContent = SK && SK.aim ? 'heading ' + hm(SK.hdg) + '° · ' + SK.aim.label : '';
    const rv = root.querySelector('#wpr');
    if (rv) rv.innerHTML = skResults();
    // the egress heading straight on (auto) follows the attack heading
    if (SK && SK.egHdg != null && s.egressTurn != 'set') {
      set('input[data-sl=egressHeading]', hmN(SK.egHdg));
      set('input[data-slnum=egressHeading]', hmN(SK.egHdg));
    }
    // the angle and the end that a VIP sets
    if (SK && SK.dir && (st.ref == 'vip' || (skN() > 1 && skWho() > 0))) {
      set('input[data-sk=angle]', SK.dir.angle, SK.dir.angle + '°');
      root
        .querySelectorAll('[data-skrun]')
        .forEach(b =>
          b.classList.toggle('on', /** @type {HTMLElement} */ (b).dataset.skrun == (SK.dir.fromB ? '1' : '0'))
        );
    }
    // the Split point red: the PUP at the VRP / VIP, or a final run under 2 NM (1.5.0-beta.76)
    const sr = root.querySelector('[data-sksplitrow]');
    if (sr && SK && SK.all) {
      const bad = SK.all[0].pupAtStart || SK.all.some(r => r.path && r.k > 0 && r.path.final < VIP_MIN);
      sr.classList.toggle('bad', !!bad);
      if (bad)
        sr.setAttribute('title', 'A member has a final run under 2 NM, or the split point is at the VRP or VIP.');
      else sr.removeAttribute('title');
    }
    // the sliders of a red line (1.5.0-beta.81, user): Release alt. for the altitude lines (the BLU-107 200-1 000 ft AGL, the fragments, the
    // terrain), Release speed for the speed line; the line itself in the title
    const red = (SK && SK.checks ? SK.checks : []).filter(c => c[1]);
    [
      ['releaseAltitude', /Release altitude|fragments reach|below the ground|terrain/i],
      ['releaseSpeed', /Speed is|KTAS/],
    ].forEach(([f, re]) => {
      const row = root.querySelector(`.wpl input[data-sl="${f}"]`)?.closest('.slr');
      if (!row) return;
      const hit = red.find(c => re.test(c[0]));
      row.classList.toggle('bad', !!hit);
      if (hit) row.setAttribute('title', hit[0]);
      else row.removeAttribute('title');
    });
    skMap(root);
    spdSync();
  }
  function skWire(root) {
    // every control of the left column: the settings shown are kept first (capture: before the control's own handler)
    const wpl = /** @type {HTMLElement|null} */ (root.querySelector('.wpl'));
    if (wpl && !wpl.dataset.skcap) {
      wpl.dataset.skcap = '1';
      ['input', 'change', 'click'].forEach(t =>
        wpl.addEventListener(
          t,
          ev => {
            const e = /** @type {HTMLElement} */ (ev.target);
            if (e && e.closest && e.closest('input, select, button')) skCommit();
          },
          true
        )
      );
    }
    const upd = () => {
      if (!updRaf)
        updRaf = requestAnimationFrame(() => {
          updRaf = 0;
          save();
          draw(true);
        });
    };
    root.querySelectorAll('input[data-sk]').forEach(inp => {
      /** @type {HTMLInputElement} */ (inp).oninput = () => {
        const f = /** @type {HTMLInputElement} */ (inp).dataset.sk,
          v = +(/** @type {HTMLInputElement} */ (inp).value);
        skP(f == 'runIn' && skN() > 1 ? 0 : skWho())[f] = f == 'runIn' ? v * FT_NM : v;
        // the member that extends in a cross: its angle set by the pilot, from the end it runs from now
        if (f == 'angle' && skP(skWho()).extAuto !== false) {
          if (skExtShown() && SK && SK.dir) skP(skWho()).fromB = SK.dir.fromB;
          skP(skWho()).extAuto = false;
        }
        // with a VIP (1.5.0-beta.81): the angle set by the pilot from the end the VIP gave; the Run-in row comes
        if (f == 'angle' && st.ref == 'vip' && skWho() == 0 && !st.strike.vipSet) {
          if (SK && SK.dir) st.strike.fromB = SK.dir.fromB;
          st.strike.vipSet = true;
        }
        const em = root.querySelector(`[data-skem="${f}"]`);
        if (em)
          em.textContent =
            f == 'aim' ? (SK && SK.L && SK.L[v] ? SK.L[v].label : '') : f == 'runIn' ? v.toFixed(1) + ' NM' : v + '°';
        st.applied = st.cleared = null;
        upd();
      };
    });
    const sp = /** @type {HTMLElement|null} */ (root.querySelector('[data-sksplit]'));
    if (sp)
      sp.onclick = () => {
        const M = st.strikeM;
        M.on = !M.on;
        if (M.on) {
          skForm(M.form);
          M.who = 0;
        }
        st.applied = st.cleared = null;
        fit = true;
        save();
        draw(false);
      };
    root.querySelectorAll('[data-skm]').forEach(b => {
      /** @type {HTMLElement} */ (b).onclick = () => {
        const M = st.strikeM,
          f = /** @type {HTMLElement} */ (b).dataset.skm,
          v = /** @type {HTMLElement} */ (b).dataset.v;
        if (f == 'n') {
          const old = skN();
          M.n = +v;
          if (+v > old) skForm(M.form, old);
        } else if (f == 'who') M.who = +v;
        else if (f == 'form') {
          M.form = v;
          skForm(v);
        }
        st.applied = st.cleared = null;
        save();
        draw(false);
      };
    });
    const gp = /** @type {HTMLInputElement|null} */ (root.querySelector('[data-skgap]'));
    if (gp)
      gp.oninput = () => {
        st.strikeM.gap = +gp.value;
        const em = root.querySelector('[data-skgapem]');
        if (em) em.textContent = gp.value + ' s';
        upd();
      };
    const eb = /** @type {HTMLElement|null} */ (root.querySelector('[data-skegsplit]'));
    if (eb)
      eb.onclick = () => {
        const M = st.strikeM;
        M.egSplit = !M.egSplit;
        // back to one egress: the one of #1 for all
        if (!M.egSplit) for (let k = 1; k < skN(); k++) EGK.forEach(f => (skP(k)[f] = skP(0)[f]));
        st.applied = st.cleared = null;
        save();
        draw(false);
      };
    root.querySelectorAll('input[data-skx]').forEach(inp => {
      /** @type {HTMLInputElement} */ (inp).oninput = () => {
        const f = /** @type {HTMLInputElement} */ (inp).dataset.skx,
          v = +(/** @type {HTMLInputElement} */ (inp).value);
        // the other slider keeps the value shown (the default of the leg) once one is set
        const lg = SK && SK.all && SK.all[skN() - 1] && SK.all[skN() - 1].leg;
        if (f == 'off') {
          st.strikeM.xOff = v;
          if (st.strikeM.xDist == null && lg) st.strikeM.xDist = Math.round((lg.dist / FT_NM) * 2) / 2;
        } else {
          st.strikeM.xDist = v;
          if (st.strikeM.xOff == null && lg) st.strikeM.xOff = Math.round(lg.off / 5) * 5;
        }
        const em = root.querySelector(`[data-skxem="${f}"]`);
        if (em) em.textContent = f == 'off' ? v + '°' : v.toFixed(1) + ' NM';
        st.applied = st.cleared = null;
        upd();
      };
    });
    const sd = /** @type {HTMLInputElement|null} */ (root.querySelector('[data-sksplitd]'));
    if (sd)
      sd.oninput = () => {
        st.strikeM.split = +sd.value;
        const em = root.querySelector('[data-sksplitem]');
        if (em) em.textContent = (+sd.value).toFixed(1) + ' NM';
        st.applied = st.cleared = null;
        upd();
      };
    root.querySelectorAll('[data-skrun]').forEach(b => {
      /** @type {HTMLElement} */ (b).onclick = () => {
        if (st.ref == 'vip' && skWho() == 0 && !st.strike.vipSet && SK && SK.dir) {
          st.strike.angle = SK.dir.angle; // with a VIP (beta.81): from the angle the VIP gave
          st.strike.vipSet = true;
        }
        skP(skWho()).fromB = /** @type {HTMLElement} */ (b).dataset.skrun == '1';
        if (skP(skWho()).extAuto !== false) {
          skP(skWho()).angle = SK && SK.dir ? SK.dir.angle : skP(skWho()).angle;
          skP(skWho()).extAuto = false;
        }
        b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        st.applied = st.cleared = null;
        upd();
      };
    });
  }
  // Apply to the DTC: the bomb profile (fuze, arming delays, stick); the datacard is not touched
  async function skApply() {
    if (!SK || !SK.aim) return;
    // a split flight: the profile of the seat chosen on the Datacard is shown, then written
    if (st.strikeM.on && skSeat() != skWho()) {
      st.strikeM.who = skSeat();
      save();
      compute();
      draw(false);
    }
    await skElevReady();
    const agb = deps.lines().some(l => l.s == 'FCC_AGB'),
      nav = deps.lines().some(l => l.s == 'NAV OFFSETS') && st.src == 'dtc',
      rows = nav ? skRows() : [];
    if (!agb && !nav) {
      await deps.alert(
        deps.lines().length
          ? 'This DTC has no A-G bomb section (FCC_AGB) and no NAV OFFSETS.'
          : 'No DTC: open one first.',
        'bad'
      );
      return;
    }
    const what = [
      ...(agb ? ['the fuze, arming delays and stick settings of bomb profile ' + st.fz.prof] : []),
      ...(rows.length ? [rows.map(x => x.key).join(', ')] : []),
    ];
    if (!(await deps.confirm('Write ' + what.join(', and ') + '?'))) return;
    skCommit(); // the settings shown are the ones written
    compute(); // the path of the settings kept
    const R = nav ? skRows() : [];
    st.applied = [...(agb ? ['Profile ' + st.fz.prof + ' (fuze, stick)', ...fzWrite()] : []), ...R.map(x => x.key)];
    if (R.length) skWriteRows(R);
    save();
    draw(true);
    if (deps.applied) deps.applied();
  }
  function skPending() {
    if (!SK || !SK.aim) return false;
    if (st.strikeM.on && skSeat() != skWho()) return true; // Apply shows the seat's member first
    const agb = deps.lines().some(l => l.s == 'FCC_AGB'),
      nav = deps.lines().some(l => l.s == 'NAV OFFSETS') && st.src == 'dtc';
    if (!agb && !nav) return false;
    if (SK.auto) return true; // the settings shown are not kept yet: Apply keeps and writes them
    const w = [];
    dry = w;
    try {
      if (agb) fzWrite();
      if (nav) skWriteRows(skRows());
    } catch (e) {
      return true;
    } finally {
      dry = null;
    }
    const nz = v => String(v).replace(/\s+/g, '');
    return w.some(([sec, k, v]) => !exists(sec, k) || nz(deps.G(sec, k, '')) !== nz(v));
  }

  // ---------- A-G > STRIKE, THE CARDS (1.5.0-beta.66, user): a classic Attack card and a Smart Strike card for each member (each seat), the member's own
  // path clear and the others faded, with the runway, its sections, the impacts, the terrain, the times, OA, headings and speeds
  const SK_COL = ['#1d4ed8', '#b45309', '#0f766e', '#7c3aed'];
  const SKPH_CARD = { ingress: 'ingress', attack: 'dive', fall: 'fall', escape: 'egress' };
  // the runway outline and the lines between its sections, as polylines {n, e}
  function skRunwayLines() {
    const out = [];
    (SK && SK.rw ? SK.rw : []).forEach(r => {
      const at = (a, t) => ({ n: r.o.n + r.u.n * a - r.u.e * t, e: r.o.e + r.u.e * a + r.u.n * t }),
        h = r.len / 2,
        w = r.wid / 2;
      out.push([at(-h, -w), at(h, -w), at(h, w), at(-h, w), at(-h, -w)]);
      r.secs.forEach((q, i) => i && out.push([at(q.a, -w), at(q.a, w)]));
    });
    return out;
  }
  // the side view of a member: x from the first impact (negative before it), ft above the target
  function skSide(R) {
    const s = skP(R.k),
      a = s.releaseAltitude,
      fr = R.fall ? R.fall.range : 0,
      run = dist(R.path.start, R.path.rel),
      stk = (R.E.ripplePulses - 1) * R.E.stickSpacing,
      fall =
        R.fall && R.fall.track
          ? R.fall.track.map(q => [q.x - fr, q.alt])
          : [
              [-fr, a],
              [0, 0],
            ],
      segs = [
        [
          'ingress',
          [
            [-fr - run, a],
            [-fr, a],
          ],
        ],
        [
          'dive',
          [
            [-fr, a],
            [-fr + stk, a],
          ],
        ],
        ['fall', fall],
      ];
    if (R.path.oa2 && s.oa2Mode == 'egress')
      segs.push([
        'egress',
        [
          [-fr + stk, a],
          [-fr + stk + Math.min(s.egressRange, 12000), s.egressAltitude],
        ],
      ]);
    const marks = [
      [[-fr - run, a], st.ref == 'vip' ? 'VIP' : 'VRP'],
      [[-fr, a], 'REL'],
    ];
    return { segs, marks };
  }
  // the runway pattern of a member (the picture of the page: the runway, the sections, its impacts clear, the others faded) in a corner
  // of the map of its classic card (the band of the runway): the map shows the whole attack, too wide for the sections
  function skInset(c, R) {
    try {
      const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')),
        pc = document.createElement('canvas');
      pc.width = 2160;
      pc.height = 1040;
      skDraw(pc, R);
      // the band of the runway (the middle 40 % of the picture, the runway lies across it), in the bottom left corner over the note of the map
      const sh = Math.round(1040 * 0.4),
        sy = Math.round((1040 - sh) / 2),
        w = 1488, // the width of the map (1.5.0-beta.78, user: the runway larger; it was 900)
        h = Math.round((w * sh) / 2160),
        x0 = 56,
        y0 = 164 + ATC_PH_TALL - 60 - h; // over the note line of the map (164: the top of the map)
      g.fillStyle = '#ffffff';
      g.fillRect(x0 - 4, y0 - 4, w + 8, h + 8);
      g.drawImage(pc, 0, sy, 2160, sh, x0, y0, w, h);
      g.strokeStyle = '#1c2530';
      g.lineWidth = 2;
      g.strokeRect(x0 - 4, y0 - 4, w + 8, h + 8);
    } catch (e) {
      /* no picture */
    }
  }
  // a polyline cut to the points within rad ft of c (sampled every 300 ft)
  function skClip(pts, c, rad) {
    const out = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i],
        n = Math.max(1, Math.ceil(dist(a, b) / 300));
      for (let j = i == 1 ? 0 : 1; j <= n; j++) {
        const p = { n: a.n + ((b.n - a.n) * j) / n, e: a.e + ((b.e - a.e) * j) / n };
        if (dist(p, c) <= rad) out.push(p);
      }
    }
    return out;
  }
  function skCardData(R) {
    const s = skP(R.k),
      split = !!(SK.all && SK.all.length > 1),
      name = split ? skName(R.k) : 'FLIGHT',
      tm = tgtMsl(),
      kc = Math.round(kcas(s.releaseSpeed, s.releaseAltitude + tm)),
      // AGL, the MSL beside it, as the cards of the other attacks (1.5.0-beta.85)
      eA = tgtElv(),
      aglT = h => fmt(h) + ' ft AGL' + (eA != null ? ' (' + fmt(h + eA) + ' MSL)' : ''),
      nm = d => (d / FT_NM).toFixed(1) + ' NM',
      env = R.fc ? envelope(R.fc.lb) : null,
      I = R.bombs,
      first = I[0],
      lastI = I[I.length - 1],
      h = { n: Math.cos((R.hdg * Math.PI) / 180), e: Math.sin((R.hdg * Math.PI) / 180) },
      along = p => (p.n - first.n) * h.n + (p.e - first.e) * h.e,
      side = skSide(R),
      domes =
        env && env.model
          ? [first, lastI]
              .filter((q, i, A) => A.indexOf(q) === i)
              .map(q => fragOutline(env.model, 0).map(([px, z]) => [along(q) + px, z]))
          : [],
      tot = split ? (R.tot >= 0 ? '+' : '') + Math.round(R.tot || 0) + ' s' : '',
      ad = st.fz.ftype == 'NOSE' ? R.E.ad1 : R.E.ad2,
      stick = R.E.ripplePulses > 1 ? R.E.ripplePulses + ' × ' + fmt(R.E.stickSpacing) + ' ft' : 'single',
      egH = R.egHdg,
      // the turn of the egress (1.5.0-beta.78, user): "L 3G" / "R 3G" from the last release to OA2, nothing when it is straight on
      egT = (() => {
        if (!R.path.oa2 || s.oa2Mode != 'egress') return '';
        const th = ((((brgFt(R.path.relLast, R.path.oa2) - R.hdg) % 360) + 540) % 360) - 180;
        return Math.abs(th) < 2 ? '' : (th < 0 ? 'L ' : 'R ') + (+skEgP(R.k).turnG || SK_G) + 'G';
      })(),
      offs = skRows(R).map(o => [o.label, h3(+o.row.brg) + '°', fmt(Math.round(+o.row.rng)), fmt(Math.round(o.alt))]);
    const others = (SK.all || []).filter(o => o !== R);
    const rows = [
      ['Target', R.aim.label],
      ['Target position', skPos(R.aim.o)], // the centre of the target section (1.5.0-beta.77, user)
      // a split flight (1.5.0-beta.76): together to the PUP, then the member's own legs to the release
      ...(R.path.via && R.path.via.length
        ? [
            [
              st.ref == 'vip' ? 'From the VIP' : 'From the VRP',
              `${hm(brgFt(R.path.start, R.path.via[0]))}° · ${nm(dist(R.path.start, R.path.via[0]))} to the PUP`,
            ],
            R.path.via.length > 1
              ? [
                  'PUP',
                  `${hm(brgFt(R.path.via[0], R.path.via[1]))}° · ${nm(dist(R.path.via[0], R.path.via[1]))}, turn to ${hm(R.hdg)}° · ${nm(R.path.final)} to the release`,
                ]
              : ['PUP', `${hm(R.hdg)}° · ${nm(R.path.final)} to the release`],
          ]
        : [[st.ref == 'vip' ? 'From the VIP' : 'Run-in', nm(dist(R.path.start, R.path.rel))]]),
      ['Attack heading', hm(R.hdg) + '°'],
      ['Release', `${aglT(s.releaseAltitude)} · ${kc} KCAS`],
      [
        'Release before the target',
        fmt(Math.round(R.fall ? R.fall.range : 0)) + ' ft · TOF ' + R.fallT.toFixed(1) + ' s',
      ],
      ['Stick', stick + ' · AD ' + ad.toFixed(2) + ' s'],
      ...(split ? [['TOT', tot + ' after #1']] : []),
      [
        'Egress',
        s.oa2Mode == 'egress'
          ? `${hm(egH)}°${egT ? ' · ' + egT : ''} · ${nm(s.egressRange)} · ${aglT(s.egressAltitude)}`
          : 'not planned',
      ],
      // the space of the side profile (not on this card): the bombs on each aim and the fragments
      ...R.hits.map(x => [
        'Hits · ' + x.label.replace(/^RWY [^·]*· /, ''),
        x.immune ? x.n + ' · no damage' : x.n + (x.need ? ' (' + x.need + ' needed)' : ''),
      ]),
      ...(R.off ? [['Off the runway', R.off + ' bomb' + (R.off > 1 ? 's' : '')]] : []),
      ['Fragments clear', R.fragMra != null ? fmt(Math.round(R.fragMra)) + ' ft AGL' : 'n/a'],
    ];
    const LV = { bad: '#d03030', warn: '#c27c0e' },
      safety = R.checks.map(([t, red]) => [t, red ? LV.bad : LV.warn]);
    if (split && SK.flight)
      SK.flight.filter(c => c[0].includes(skName(R.k))).forEach(([t]) => safety.unshift([t, LV.bad]));
    const segs = R.path.segs.map(([k, pts]) => [SKPH_CARD[k] || k, pts]),
      marks = [
        [R.path.start, st.ref == 'vip' ? 'VIP' : 'VRP'],
        ...(R.path.via && R.path.via.length ? [[R.path.via[0], 'PUP']] : []),
        [R.path.rel, 'OA1 · REL'],
        ...(R.path.oa2 ? [[R.path.oa2, 'OA2']] : []),
      ];
    const wpn = wpnName(R.w.name),
      elT = tgtElv(),
      alt = (l, v, bad = false) => mslKey(l, v, elT, bad),
      tgt = ctx.sp && ctx.sp.n ? 'STPT ' + ctx.sp.n : 'TGT',
      tot0 = deps.tot && ctx.sp ? deps.tot(ctx.sp.n) : '';
    const sm = {
      view: null,
      kind: 'strike',
      noSide: true, // a level attack: no side view, a larger plan (user, 2026-12-27)
      title: 'STRIKE · ' + R.aim.label.toUpperCase() + (split ? ' · ' + name : ''),
      right: (deps.tag && deps.tag()) || ((deps.title && deps.title()) || '').split(' · ')[0] || '',
      key: [
        ['STPT', tgt],
        ['TOT', split ? (tot0 ? tot0 + ' ' : '') + tot : tot0 || '--'],
        ['ATK HDG', hm(R.hdg) + '°'],
        ['WPN', (R.E.ripplePulses > 1 ? R.E.ripplePulses + '×' : '') + wpn],
        ['TARGET', R.aim.label.replace(/^RWY [^·]*· /, '').toUpperCase()],
        alt('REL', s.releaseAltitude, R.fragMra != null && s.releaseAltitude < R.fragMra),
        [st.ref == 'vip' ? 'VIP' : 'RUN-IN', (dist(R.path.start, R.path.rel) / FT_NM).toFixed(1) + ' NM'],
        R.fragMra != null ? alt('FRAG', R.fragMra, true) : ['KCAS', String(kc)],
      ],
      foot: [
        ['INGRESS', 'HDG ' + hm(R.hdg) + '°', kc + ' KCAS', fmt(s.releaseAltitude) + ' ft AGL'],
        ['RELEASE', 'TOF ' + R.fallT.toFixed(1) + ' s', 'AD ' + ad.toFixed(2) + ' s', stick],
        s.oa2Mode == 'egress'
          ? [
              'EGRESS',
              'HDG ' + hm(egH) + '°' + (egT ? ' ' + egT : ''),
              (s.egressRange / FT_NM).toFixed(1) + ' NM',
              fmt(s.egressAltitude) + ' ft AGL',
            ]
          : ['EGRESS', '--', '', ''],
      ],
      last:
        offs
          .slice(1, 3)
          .map(o => o[0].split(' · ')[0] + ' ' + o[1] + ' ' + o[2] + ' ft')
          .join(' · ') + (split ? ' · ' + st.strikeM.form.toUpperCase() : ''),
      T: R.aim.o,
      ingress: s.releaseAltitude,
      attack: R.hdg,
      segs,
      marks: marks.map(([p, l]) => [p, l.split(' · ').pop(), '']),
      side: {
        segs: side.segs,
        marks: side.marks.map(m => m[0]),
        labels: side.marks.map(m => [m[0][0], m[0][1], m[1]]),
        line: R.fragMra != null ? { h: R.fragMra, label: 'FRAG ' + fmt(R.fragMra) } : null,
      },
      under: [
        ...skRunwayLines().map((pts, i, A) =>
          pts.length > 2 ? { pts, c: '#444444', w: 1, close: true, fill: '#c4c4c4' } : { pts, c: '#ffffff', w: 2 }
        ),
        ...others.flatMap(
          o => o.path.segs.filter(z => z[0] != 'fall').map(([, pts]) => ({ pts, c: '#9a9a9a', w: 1 })) // thin, not dashed (user, 2026-12-28)
        ),
      ],
      dots: [
        ...others.flatMap(o => o.bombs.map(b => ({ ...b, r: 2, c: '#9a9a9a' }))),
        ...I.map(b => ({ ...b, r: 2.5 })),
      ],
      // the routes and speeds of each attack axis (user, 2026-12-28): the plan on the run-in and the egress, the runway on the impacts
      axes: [
        ...others.map(o => {
          const q = skP(o.k);
          return {
            a: o.path.via && o.path.via.length ? o.path.via[o.path.via.length - 1] : o.path.start,
            b: o.path.rel,
            f: 0.6,
            text:
              skName(o.k) + ' ' + hm(o.hdg) + '° ' + Math.round(kcas(q.releaseSpeed, q.releaseAltitude + tm)) + ' KCAS',
            c: '#666666',
          };
        }),
        {
          a: R.path.via && R.path.via.length ? R.path.via[R.path.via.length - 1] : R.path.start,
          b: R.path.rel,
          f: 0.5,
          text: hm(R.hdg) + '° ' + kc + ' KCAS',
          bold: true,
        },
        ...(R.path.oa2 && s.oa2Mode == 'egress'
          ? [
              {
                a: R.path.relLast,
                b: R.path.oa2,
                f: 0.6,
                text: hm(egH) + '° ' + (egT ? egT + ' ' : '') + nm(s.egressRange).toUpperCase(),
                bold: true,
              },
            ]
          : []),
      ],
      rwyAxes: [R, ...others].map(o => {
        const q = skP(o.k),
          own = o === R;
        return {
          a: o.bombs[0],
          b: o.bombs[o.bombs.length - 1],
          f: 0.5,
          text:
            (split ? skName(o.k) + ' ' : '') +
            hm(o.hdg) +
            '° ' +
            Math.round(kcas(q.releaseSpeed, q.releaseAltitude + tm)) +
            ' KCAS',
          bold: own,
          c: own ? undefined : '#666666',
        };
      }),
      // the names of the sections of the runway of the aim, beside it (the runway box)
      rwyMarks: (() => {
        const r = SK.rw[R.aim.kind == 'rwy' ? R.aim.r : 0];
        if (!r) return [];
        const ri = SK.rw.indexOf(r);
        return r.secs.map((q, si) => {
          const a = (q.a + q.b) / 2,
            t = -r.wid / 2 - 250,
            L = SK.L.find(x => x.kind == 'rwy' && x.r == ri && x.s == si);
          return [
            { n: r.o.n + r.u.n * a - r.u.e * t, e: r.o.e + r.u.e * a + r.u.n * t },
            L ? L.label.replace(/^RWY [^·]*· /, '').toUpperCase() : '',
            'txt',
          ];
        });
      })(),
      // the view of the runway box: the runway of the aim and the impacts of all the members
      // the position of the target section (1.5.0-beta.77, user): in the title of the runway box
      rwyTitle: 'RUNWAY · TARGET ' + skPos(R.aim.o),
      // the direction of each run over the runway (1.5.0-beta.78, user): an arrow just past the last impact, the member of the card black
      // the direction of each run over the runway (1.5.0-beta.78-79, user): an arrow where its line comes into the box and one where it goes out,
      // the member of the card black
      rwyArrows: (SK.all || [R]).map(o => ({
        pts: o.path.segs
          .filter(z => z[0] != 'fall')
          .flatMap(z => z[1])
          .filter((q, i, A) => !i || q !== A[i - 1]),
        c: o === R ? '#000000' : '#6b6b6b',
        hollow: o !== R,
      })),
      rwyView: [
        ...(skRunwayLines().find(
          l => l.length > 2 && l.some(p => dist(p, R.aim.o) < (SK.rw[R.aim.r] || SK.rw[0]).len)
        ) ||
          skRunwayLines()[0] ||
          []),
        ...(SK.all || [R]).flatMap(o => o.bombs),
      ],
    };
    return {
      sm,
      agb: skBlockOf(R),
      k: R.k,
      role: name,
      roleCol: split ? SK_COL[R.k] || SK_COL[0] : '#1f8a4c', // FLIGHT in green, as on the other attack cards
      title: (deps.title && deps.title()) || '',
      kind: 'STRIKE',
      target:
        (ctx.t.name || 'Target') +
        ' · ' +
        R.aim.label +
        (ctx.sp && !/STPT\s*\d/.test(ctx.t.name || '') ? ' · STPT ' + ctx.sp.n : ''),
      leth: env ? { r: env.out, pts: [first, lastI].filter((q, i, A) => A.indexOf(q) === i) } : null,
      bomb: R.w.name + ' × ' + R.w.n,
      segs,
      marks,
      target0: R.aim.o,
      // the other members only near this member's own path: the map of the card stays on its attack
      other: [
        ...skRunwayLines(),
        ...others.flatMap(o =>
          o.path.segs
            .filter(z => z[0] != 'fall')
            .map(z => skClip(z[1], R.aim.o, Math.max(...R.path.segs.flatMap(q => q[1]).map(p => dist(p, R.aim.o)))))
            .filter(a => a.length > 1)
        ),
      ],
      otherName: split ? 'the other members and the runway' : 'the runway',
      otherSolid: true, // thin solid lines, not dashed (user, 2026-12-28)
      noSide: true,
      prof: {
        segs: side.segs,
        marks: side.marks,
        domes,
        odomes: [],
        hot: [],
        mra: R.fragMra,
        mraT: R.fragMra != null ? fmt(Math.round(R.fragMra)) + ' ft' : '',
      },
      rows,
      spacing: split
        ? {
            head: `${name} · ${st.strikeM.form}, ${R.aim.label}`,
            value: tot,
            by: 'TOT after #1',
            text:
              SK.flight && SK.flight.some(c => c[0].includes(name))
                ? 'Conflict with another member'
                : 'No conflict with the other members',
            col: SK.flight && SK.flight.some(c => c[0].includes(name)) ? '#d03030' : '#1f8a4c',
          }
        : null,
      safety,
      offsets: offs,
      notes: [
        'BMS Cards · the runway sections and the direct hits from the BMS files; the fall and the times are estimates. Check them in the game.',
      ],
    };
  }
  // the ground under a member's path for the side view of its Smart card (the points of pathPoints, x from the first impact)
  async function skCardGround(D, R) {
    if (!deps.elev) return;
    try {
      const s = skP(R.k),
        first = R.bombs[0],
        h = { n: Math.cos((R.hdg * Math.PI) / 180), e: Math.sin((R.hdg * Math.PI) / 180) },
        P = pathPoints(R.path, q => (q == 'escape' ? s.egressAltitude : s.releaseAltitude)).map(p => ({
          ...p,
          x: (p.n - first.n) * h.n + (p.e - first.e) * h.e,
        })),
        H = await deps.elev([...P, R.aim.o]);
      if (!H || H[P.length] == null) return;
      D.sm.gr = { c: { elev: Math.max(0, H[P.length]) }, P, H: H.slice(0, P.length) };
    } catch (e) {
      /* no ground */
    }
  }
  // Add all cards of the Kneeboard (1.5.0-beta.81, user): the Strike cards of the member of the seat only (classic, Smart Strike, Smart mission); none
  // when the flight has no Strike plan. The page is on the Strike tab (the picture of the map is taken from it).
  const skUsable = () => {
    try {
      sync();
      return !skBlock();
    } catch (e) {
      return false;
    }
  };
  async function skAllCards() {
    try {
      if (!skUsable()) return [];
      await skElevReady();
      if (!SK || !SK.aim) return [];
      const seat = skSeat(),
        R0 = (SK.all || [SK]).find(r => r.k == seat) || SK,
        D = skCardData(R0),
        out = [];
      await skCardGround(D, R0);
      D.px = await snapPlan(D);
      const mk = () => {
        const c = document.createElement('canvas');
        c.width = ATC_W;
        c.height = ATC_H;
        drawAtkCard(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), D);
        skInset(c, R0);
        return c;
      };
      const nm = 'Strike · ' + D.role + ' · ' + D.target;
      out.push({ name: nm, label: nm, c: mk(), alt: otherLook(mk), dark: cardDark() });
      return out.concat(await smartCards([D]));
    } catch (e) {
      return [];
    }
  }
  async function skAddCards(btn) {
    if (!deps.kbAdd || !SK || !SK.aim) return;
    btn.disabled = true;
    try {
      await skElevReady();
      const L = (SK.all || [SK]).map(skCardData),
        seat = skSeat();
      const list = await busyRun('Preparing the Strike cards…', async () => {
        const o = [];
        for (const D of L) {
          await skCardGround(D, (SK.all || [SK])[D.k]);
          D.px = await snapPlan(D);
          const mk = () => {
            const c = document.createElement('canvas');
            c.width = ATC_W;
            c.height = ATC_H;
            drawAtkCard(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), D);
            skInset(c, (SK.all || [SK])[D.k]);
            return c;
          };
          const nm = 'Strike · ' + D.role + ' · ' + D.target;
          o.push({
            kind: 'std',
            role: D.role,
            name: nm,
            label: 'Strike · ' + D.role,
            c: mk(),
            alt: otherLook(mk),
            on: D.k == seat,
          });
        }
        for (const z of await smartCards(L)) {
          const k = L.findIndex(D => z.name.includes(' · ' + D.role + ' · '));
          o.push({
            ...z,
            kind: z.sk,
            label: (z.sk == 'combo' ? 'Smart mission · ' : 'Smart Strike · ') + (L[k] ? L[k].role : ''),
            on: z.sk == 'smart' && (k < 0 || L[k].k == seat),
          });
        }
        return o;
      });
      btn.disabled = false;
      const pick = await chooseCards(list, 'Add Strike cards to the Kneeboard');
      const out = [];
      for (const z of pick) {
        const blob = await new Promise(r => z.c.toBlob(r, 'image/png'));
        if (!blob) continue;
        const alt = await new Promise(r => z.alt.toBlob(r, 'image/png'));
        const at = await deps.kbAdd(blob, z.name, alt, cardDark());
        out.push(z.label + ': ' + (at ? 'the ' + at.side + ' column, card ' + (at.row + 1) : 'among the unused cards'));
      }
      if (deps.toast && out.length)
        deps.toast(
          out.length +
            ' Strike card' +
            (out.length > 1 ? 's' : '') +
            ' added to the Kneeboard. ' +
            out.join(' · ') +
            '.'
        );
    } catch (e) {
      if (deps.toast) deps.toast('The Strike card could not be made: ' + ((e && e.message) || e), true);
    }
    btn.disabled = false;
    draw(true);
  }
  // ---------- page ----------
  const seg = (f, opts, cur) =>
    `<span class="seg">${opts.map(([v, l]) => `<button type="button" class="${String(cur) === String(v) ? 'on' : ''}" data-set="${f}" data-v="${v}">${l}</button>`).join('')}</span>`;
  // distances are shown in nm (the engine keeps feet): these sliders move in nm, altitudes stay in ft
  const NM = { vrpToPup: [0.5, 10, 0.1], egressRange: [0.5, 15, 0.1], oa1ToVip: [0.5, 10, 0.1], lineUp: [1, 15, 0.5] };
  // the altitude sliders of the attack (ft above the target): "ft AGL", the MSL under it when the elevation of the target is known (1.5.0-beta.83, user)
  const AGL_F = ['releaseAltitude', 'ingressAltitude', 'mAlt', 'egressAltitude']; // Egress alt. too (1.5.0-beta.84)
  const altEm = v => {
    const e = tgtElv();
    // as the speeds (KTAS, KCAS under it): the feet are understood, the reference written
    return fmt(v) + ' AGL' + (e != null ? '<small>' + fmt(+v + e) + ' MSL</small>' : '');
  };
  const slider = (f, label, unit, dec) => {
    if (NM[f]) {
      const [a, b, q] = NM[f],
        v = Math.round((cur()[f] / FT_NM) * 10) / 10;
      return `<div class="slr"><label>${label}</label><input type="range" min="${a}" max="${b}" step="${q}" value="${v}" data-sl="${f}"><em data-em="${f}">${v.toFixed(1)} NM</em></div>`;
    }
    const [a, b, s] = lim(f),
      fine = isHd(f),
      v0 = fine ? hmN(cur()[f]) : cur()[f]; // headings: a number box beside the slider for exact values
    return `<div class="slr${fine ? ' fine' : ''}"><label>${label}</label><input type="range" min="${a}" max="${b}" step="${s}" value="${v0}" data-sl="${f}">${fine ? `<span class="wnumw"><input type="number" class="wnum" data-slnum="${f}" min="${a}" max="${b}" step="1" value="${v0}">°</span>` : `<em data-em="${f}">${isSpd(f) ? spdEm(f) : f == 'zonePos' ? zoneEm() : AGL_F.includes(f) ? altEm(cur()[f]) : fmt(cur()[f], dec) + unit}</em>`}</div>`;
  };
  // impact / attack azimuth (JDAM, JSOW, SDB, WCMD) and the EGEA of the JSOW-A: sliders of the weapon card (data-fz keys, not a DTC value)
  const AZS = { az: [0, 360, 1], egea: [500, 2500, 100], rob: [2.5, 9, 0.5], sp: [0, 9999, 100] };
  const iamKind = () => !mav() && bombSel().kind == 'iam';
  const rippleKind = () => !mav() && (bombSel().kind == 'wcmd' || (iamKind() && /154|JSOW/i.test(bombName()))); // the impact option: JSOW and WCMD (TO 4.2.9.7.5.1, 4.2.12.2.4)
  const bombName = () => (bombSel().bomb || {}).name || '';
  const robEff = () => {
    const [a, b, d] = robLimits(bombName()),
      v = +st.fz.rob > 0 ? +st.fz.rob : d;
    return Math.min(b, Math.max(a, v));
  };
  const azOn = () => {
    if (mav()) return false;
    const k = bombSel().kind;
    return k == 'jdam' || k == 'iam' || k == 'wcmd';
  };
  // the path of the weapon with its azimuth (core/azimuth.js): the reach is the longest release of the zone, or the glide range
  const azOf = (r, m = st.mode) => {
    if (!r || !r.release || !r.target || mavOf(m) || !azOn() || !(+st.fz.az > 0)) return null;
    const sel = bombSel(),
      v = r.v || {},
      spd = +v.releaseSpeed || 450;
    let reach = Infinity;
    if (r.zone) reach = r.zone.rMax;
    else if (sel.fallFn && +v.releaseAltitude > 0) {
      const g = sel.fallFn(+v.releaseAltitude, spd, 0, v.rangeModel);
      if (g && g.range) reach = g.range;
    }
    const P = azPlan(
      { x: r.release.e, y: r.release.n },
      { x: r.target.e, y: r.target.n },
      toTrue(+st.fz.az),
      spd,
      reach,
      iamKind() ? robEff() * FT_NM : 0
    );
    return { ...P, reach };
  };
  const azRows = r => {
    const a = azOf(r);
    if (!a) return '';
    const t = h3(st.fz.az) + '° magnetic';
    return a.mode == 'direct'
      ? `<span>AZIMUTH</span><b class="wbad">${t}<br>The weapon flies direct: ${a.why}</b>`
      : `<span>AZIMUTH</span><b class="${a.over ? 'wbad' : ''}">${t}<br>path ${nm2(a.length)} · direct ${nm2(a.direct)}${a.over ? '<br>more than 60° from the target bearing: much range lost' : ''}</b>`;
  };
  // the two impact points of a ripple (JSOW, WCMD): the target is in the middle; the axis is the azimuth when the weapon flies it, else the attack heading
  const rippleOf = r => {
    if (!r || !r.target || !rippleKind() || !st.fz.imp || st.fz.imp == 'single') return null;
    const a = azOf(r),
      axis = a && a.mode == 'az' ? toTrue(+st.fz.az) : (r.v || {}).attackHeading;
    if (!isFinite(axis)) return null;
    return impactPoints({ x: r.target.e, y: r.target.n }, axis, st.fz.imp, +st.fz.sp || 0).map((q, i) => ({
      n: q.y,
      e: q.x,
      i: i + 1,
      d: 0,
    }));
  };
  const rippleRows = r =>
    rippleOf(r)
      ? `<span>IMPACT</span><b>${st.fz.imp == 'side' ? 'side by side' : 'tandem'} · ${fmt(st.fz.sp)} ft between the centres<br>the target is the middle</b>`
      : '';
  const azEm = (k, v) =>
    k == 'egea' || k == 'sp' ? fmt(v) + ' ft' : k == 'rob' ? v.toFixed(1) + ' NM' : v > 0 ? h3(v) + '°' : 'Direct';
  const azSlider = (k, label, hide) => {
    const [a0, b0, q] = AZS[k],
      [a, b] = k == 'rob' ? robLimits(bombName()) : [a0, b0],
      v = k == 'rob' ? robEff() : st.fz[k];
    return `<div class="slr w${k}"${hide ? ' hidden' : ''}><label>${label}</label><input type="range" min="${a}" max="${b}" step="${q}" value="${v}" data-fz="${k}"><em data-fzem="${k}">${azEm(k, v)}</em></div>`;
  };
  const azBlock = () =>
    `<div class="wazb"${azOn() ? '' : ' hidden'}>${azSlider('az', 'Impact azimuth')}${azSlider('egea', 'EGEA burst alt.', !jsowA())}${azSlider('rob', 'Range on bearing', !iamKind())}<div class="wrow wimp"${rippleKind() ? '' : ' hidden'}><label>Impact option</label>${seg(
      'fzimp',
      [
        ['single', 'Single'],
        ['side', 'Side by side'],
        ['tandem', 'Tandem'],
      ],
      st.fz.imp
    )}</div>${azSlider('sp', 'Impact spacing', !(rippleKind() && st.fz.imp != 'single'))}<p class="hint wnote">Azimuth: the heading of the last part of the flight, as set on the SMS (IMP AZ or ATK AZ). Direct: no azimuth. A turn of more than 60° takes much range. Range on bearing: the weapon is on the azimuth at least this far from the target. Two weapons: the target is the middle of the two impact points.</p></div>`;
  const fzSlider = k => {
    const [a, b, q] = FZ[k],
      v = st.fz[k],
      ba = k == 'c2ba';
    return `<div class="slr"><label>${k == 'c2ba' ? 'Burst alt.' : 'AD' + (k.endsWith('2') ? '2' : '1')}</label><input type="range" min="${a}" max="${b}" step="${q}" value="${v}" data-fz="${k}"><em data-fzem="${k}">${ba ? fmt(v) + ' ft' : v.toFixed(2) + ' s'}</em></div>`;
  };
  // the range model given by the bomb of the loadout (Auto or a loadout line), or null when the pilot chooses it (a bomb class, no loadout)
  const dragSet = () => (wpn() ? null : fallIn().rangeModel || null);
  const moffT = () =>
    rkt()
      ? 'Not used with the rockets: no fall, no fuze, no stick'
      : gun()
        ? 'Not used with the gun: no fall, no fuze, no stick'
        : 'Not used with the Maverick: no fall, no fuze, no stick';
  const BS_NM = 20; // the boresight point: within 20 NM of its steerpoint
  // the dive angle of the Maverick: from the launch altitude and range, shown dark
  const diveDim = () => {
    const d = Math.round(diveFor(cur().mAlt, cur().mRange) * 10) / 10;
    return `<div class="slr woff" title="The dive angle of the line from the launch point to the target: from the launch altitude and range"><label>Dive angle</label><input type="range" min="0" max="60" step="0.1" value="${d}" disabled><em data-em="diveDim">${d.toFixed(1)}°</em></div>`;
  };
  const sliderOf = f =>
    SL.find(x => x[0] === f) ||
    (f == 'heading'
      ? [f, 'Heading', '°', 0]
      : f == 'egressAltitude'
        ? [f, 'Egress alt.', ' ft', 0]
        : f == 'lineUp'
          ? [f, 'Line-up', ' NM', 1]
          : f == 'egressAngle'
            ? [f, 'Turn angle', '°', 0]
            : [f, 'Egress range', ' NM', 1]);

  // lethality, minimum acceptable release altitude and the guided safe escape (TO 1F-16CMAM-34-1-1 BMS 4.2.15 and 4.2.16)
  function safetyRows(v) {
    const an = res && res.an;
    if (!an) return '';
    const k = (a, b, bad) => `<span>${a}</span><b class="${bad ? 'wbad' : ''}">${b}</b>`,
      env = an.env,
      sel = an.sel,
      m = an.mra;
    let h = k(
      'BOMB',
      esc(sel.label) +
        (sel.loadout ? '<br>from the loadout' : sel.manual ? '<br>chosen' : '') +
        (sel.skipped && sel.skipped.length ? '<br>not covered: ' + esc(sel.skipped.join(', ')) : '')
    );
    if (env)
      h += k(
        'LETHALITY',
        `radius ${fmt(env.out)} ft, up to ${fmt(env.up)} ft high<br>the fragments fall for ${Math.round(env.t)} s after the last impact${env.approx ? '<br>interpolated between the 500 and 2000 lb classes: approximate' : ''}`
      );
    if (m && m.value != null)
      h += k(
        'MRA',
        `${fmt(m.value)} ft AGL, the highest of:<br>fragmentation area ${m.frag == null ? 'not calculated' : fmt(m.frag) + ' ft AGL'}<br>dive recovery ${fmt(m.recovery)} ft AGL<br>arming delay ${fmt(m.arming)} ft AGL${an.below ? '<br>the release altitude is BELOW it' : ''}`,
        an.below
      );
    if (an.far)
      return (
        h +
        k(
          'ESCAPE',
          `Release ${nm2(an.far.range)} from the target: ${an.far.ok ? 'outside' : 'INSIDE'} the ${fmt(env.out)} ft radius<br>Turn away after the release; no dive recovery is needed`,
          !an.far.ok
        )
      );
    if (st.mode == 'toss') return h;
    if (st.mode == 'level') {
      // Level (1.5.0-beta.91): the planned escape is the egress turn of the page
      h += k(
        'ESCAPE',
        `Wings level for ${LEVEL_STRAIGHT} s after the release<br>then turn ${v.egressSide == 'right' ? 'right' : 'left'} ${v.egressAngle}° at ${v.turnG} G${deadLead() && DZ ? `<br>then orbit to the right, ${deadOf().orbit.toFixed(1)} NM from the target` : ''}`
      );
      if (env)
        h += an.viol
          ? k(
              'CHECK',
              `The path after the release is INSIDE the lethal zone ${an.viol.t.toFixed(1)} s after the release, ${fmt(an.viol.alt)} ft AGL<br>Release higher${m && m.value ? ' (at least ' + fmt(m.value) + ' ft AGL)' : ''}`,
              true
            )
          : k('CHECK', 'The path after the release is clear of the lethal zone.');
      return h;
    }
    const man = maneuvers(v.diveAngle);
    if (!man.length) return h + k('ESCAPE', `No planned safe escape above a 60° dive.`, true);
    h += k(
      'ESCAPE',
      `Straight on for ${PULL_DELAY} s after the last release<br>then pull ${PULL_G} G in 2 s toward the horizon, MIL power<br>CLM: keep ${PULL_G} G to a 20° climb, relax to 30°${man.includes('Turning') ? '<br>Turning (dives to 20°): roll to 60–85° bank, pull ' + PULL_G + ' G until 60° off the release heading' : ''}${man.includes('Level turning') ? '<br>Level turning (to 25°): wings-level pull, then a level pull until 60° off the release heading' : ''}`
    );
    if (env)
      h += an.viol
        ? k(
            'CHECK',
            an.viol.ground
              ? 'The climb-out path reaches the ground.'
              : `CLM path: INSIDE the lethal zone ${an.viol.t.toFixed(1)} s after the release<br>${fmt(Math.abs(an.viol.x))} ft ${an.viol.x < 0 ? 'before' : 'past'} the target, ${fmt(an.viol.alt)} ft AGL<br>Release higher${m && m.value ? ' (at least ' + fmt(m.value) + ' ft AGL)' : ''}`,
            true
          )
        : k('CHECK', 'CLM path: clear of the lethal zone.');
    return h;
  }
  // what the fuze delays mean for this drop: has the bomb fallen long enough to be armed, and where / how high is it then
  // the turn (or heading) data at the left and the Results at the right, side by side at the top of the card (1.4.0-beta.74: one card, no title for
  // the Results)
  const duo = (turn, out) =>
    out
      ? `<div class="wduo"><div class="kv wkv1">${turn}</div><div class="wres"><div class="kv">${out}</div></div></div>`
      : `<div class="kv wkv1">${turn}</div>`;
  const dataT = () => (st.mode == 'popup' ? 'Turn' : 'Heading');
  // Level: when the own laser is on, the longest range to the target, the TGP mask along the turn (levelLaser)
  // the egress turn on a card (1.5.0-beta.98): "Left 60° at 5 G · HDG 300°", or straight on
  const egTurnTxt = (v, gf) =>
    +v.egressAngle > 0
      ? `${v.egressSide == 'right' ? 'Right' : 'Left'} ${Math.round(v.egressAngle)}° at ${v[gf] || v.turnG} G · HDG ${hm(v.egressHeading)}°`
      : `Straight on · HDG ${hm(v.egressHeading)}°`;
  // the rows of the classic card of each role of the pair
  function deadCardRows(Z, lead) {
    const e = '#' + (elemAc() + 1),
      c = s => deadClock(Z, s);
    return lead
      ? [
          ['Orbit', `right · ${Z.q.orbit.toFixed(1)} NM · to ${c(Z.t.off2)}`],
          ['Code 2', `${Z.code2} · captured ${c(Z.t.cp)}`],
          ['Laser 2', `${c(Z.t.on2)} to ${c(Z.t.off2)}, by hand`],
          ['Release ' + e, `${c(Z.q.spacing)} · +${Z.q.spacing} s`],
        ]
      : [
          ['Deadeye', 'LASER ARM OFF'],
          ['Arc', "the target at 9 o'clock"],
          ['Turn in', `at "captured" ${c(Z.t.cp)}`],
          ['Release', `${c(Z.q.spacing)} · #1 +${Z.q.spacing} s`],
        ];
  }
  // the results of the pair (deadeye): the two lasers, the capture, the orbit and the TGP
  function deadRows(Z) {
    const k = (a, b, bad) => `<span>${a}</span><b class="${bad ? 'wbad' : ''}">${b}</b>`,
      c = s => deadClock(Z, s),
      e = '#' + (elemAc() + 1),
      E = Z.E,
      far = Math.max(Z.L1.far, Z.L2.far),
      hid = Z.L1.masked || Z.L2.masked;
    return (
      k('LASER 1', `${Z.code1} · ${c(Z.t.on1)} to ${c(Z.t.off1)}`) +
      k(
        'ORBIT',
        E.ok
          ? `right · bank ${Math.round(E.bank)}° · ${E.g.toFixed(2)} G · radius ${(E.r / FT_NM).toFixed(1)} NM`
          : 'not possible: Orbit range under Release alt.',
        !E.ok || !!hid
      ) +
      (E.ok && E.sweep >= 1
        ? k('TO THE ORBIT', `turn right ${Math.round(E.sweep)}° at ${Z.A.r.v.turnG} G · ${c(E.t0)} to ${c(E.tj)}`)
        : '') +
      k('CAPTURE', `code ${Z.code2} by ${c(Z.t.cp)} · Spacing ${Z.q.spacing} s, at least ${Z.t.min} s`, Z.t.short) +
      k('RELEASE ' + e, `${c(Z.q.spacing)} · +${Z.q.spacing} s · LASER ARM OFF`) +
      k('LASER 2', `${Z.code2} · ${c(Z.t.on2)} to ${c(Z.t.off2)}`) +
      k(
        'TGP',
        (hid ? 'hidden by the aircraft' : Z.cap ? 'hidden during the capture' : 'clear') +
          ` · ${far.toFixed(1)} NM · the ${Z.P.name} lases to ${Z.P.nm} NM`,
        !!hid || far > Z.P.nm + 0.05
      )
    );
  }
  // the timeline of the pair: the releases, the impacts, the capture, the two lasers
  function deadLine(Z) {
    const W = 700,
      H = 170,
      y = 92,
      e = '#' + (elemAc() + 1),
      t = Z.t,
      ev = [
        [0, '#1 release', '#4aa3ff'],
        [Z.f1, '#1 impact', '#34d399'],
        [t.cp, 'captured', '#f0b040'],
        [Z.q.spacing, e + ' release', '#4aa3ff'],
        [Z.q.spacing + Z.f2, e + ' impact', '#34d399'],
      ].sort((p, q) => p[0] - q[0]),
      bars = [
        [t.on1, t.off1, 'laser ' + Z.code1, false],
        [t.on2, t.off2, 'laser ' + Z.code2, t.short],
      ],
      a = -3,
      b = t.off2 + 3,
      X = v => 40 + ((v - a) / (b - a)) * (W - 80),
      f = v => X(v).toFixed(1);
    let g = `<path d="M24 ${y} H${W - 24}" stroke="#2a3441" stroke-width="3"/>`;
    bars.forEach(
      ([p, q, n, bad]) =>
        (g += `<rect x="${f(p)}" y="${y - 8}" width="${Math.max(2, X(q) - X(p)).toFixed(1)}" height="16" rx="3" fill="${bad ? '#ff6b6b' : '#f43f5e'}"/><text x="${((X(p) + X(q)) / 2).toFixed(1)}" y="${y + 28}" text-anchor="middle" fill="#fda4af">${n}</text><text x="${f(p)}" y="${y + 52}" text-anchor="middle" fill="#8b98a8">on +${Math.round(p)} s</text>`)
    );
    ev.forEach(([v, n, c], i) => {
      const up = i % 2 ? 30 : 56;
      g += `<path d="M${f(v)} ${up} V${y}" stroke="${c}"/><circle cx="${f(v)}" cy="${y}" r="6" fill="${c}" stroke="#111"/><text x="${f(v)}" y="${up - 5}" text-anchor="middle" fill="${c}">${n} ${v ? '+' + Math.round(v) + ' s' : '0'}</text>`;
    });
    return `<h4 class="wsub">Deadeye · seconds from the release of #1</h4><svg viewBox="0 0 ${W} ${H}" class="wpp" role="img" aria-label="Timeline of the releases, the two lasers, the capture and the impacts"><rect width="${W}" height="${H}" rx="6" fill="#0f1419"/><g font-family="system-ui,sans-serif" font-size="12">${g}</g></svg>`;
  }
  function olzRows(O) {
    if (!O) return '';
    const k = (a, b, bad) => `<span>${a}</span><b class="${bad ? 'wbad' : ''}">${b}</b>`,
      rs = x => (x < 0 ? Math.round(-x) + ' s before' : Math.round(x) + ' s after');
    return (
      k('LASER', 'on ' + rs(O.t.on) + ' · off ' + rs(O.t.off) + ' the release') +
      k(
        'TGP RANGE',
        O.far.toFixed(1) +
          ' NM · the ' +
          O.pod.name +
          ' lases to ' +
          O.pod.nm +
          ' NM' +
          (O.pod.est ? ' (an estimate)' : ''),
        O.far > O.pod.nm + 0.05
      ) +
      k(
        'TGP MASK',
        O.masked
          ? 'hidden ' + rs(O.masked[0]) + ' to ' + rs(O.masked[1])
          : O.least < 90
            ? 'clear, ' + Math.round(O.least) + '° of margin'
            : 'not known',
        !!O.masked
      )
    );
  }
  function fuzeCard(v, f, turn, out) {
    const row = (lab, a) =>
      `<span>${lab}</span><b class="${a.armed ? '' : 'wbad'}">${a.armed ? 'armed after ' + a.delay.toFixed(2) + ' s<br>' + fmt(a.alt) + ' ft AGL<br>' + nm2(a.x) + ' from release' : 'NOT ARMED: ' + a.delay.toFixed(2) + ' s is more than the ' + f.tof.toFixed(1) + ' s fall'}</b>`;
    const gd = f.mode != 'c2' && res && res.an && res.an.sel && res.an.sel.guided;
    let h =
      `<span>FUZE</span><b>${f.mode == 'c2' ? 'C2 (CBU)' : 'C1'}</b><span>FALL TIME</span><b>${f.tof.toFixed(1)} s</b>` +
      (gd ? `<span>GUIDED</span><b>${guidedNote()}</b>` : row('AD1', f.ad1) + (f.ad2 ? row('AD2', f.ad2) : ''));
    const cb = (f.burst || jsowA()) && ctx && res ? cbuInfo(res) : null;
    if (f.burst)
      h += `<span>BURST</span><b class="${f.burst.armedFirst ? '' : 'wbad'}">${fmt(f.burst.alt)} ft AGL<br>${f.burst.t.toFixed(1)} s after release<br>${fmt(f.burst.shortBy)} ft short of the impact point${f.burst.armedFirst ? '' : '<br>opens before it is armed'}</b>`;
    if (LZ && LZ.g.ok)
      h += `<span>LASER</span><b>by #${lzAc() + 1} (buddy) · code ${laseCode(0)}<br>on ${relT(LZ.t.on)} the release</b>`;
    if (st.mode == 'level') h += DZ ? deadRows(DZ) : olzRows(res && res.olz);
    if (jsowA()) h += `<span>EGEA</span><b>${fmt(st.fz.egea)} ft AGL</b>`;
    if (cb)
      h += `<span>FOOTPRINT</span><b>${fmt(cb.diameter)} ft across (${nm2(cb.diameter)})<br>${Math.round(cb.effect * 100)}% effect<br>${cb.name}: full effect up to ${fmt(cb.d.lethalHeight)} ft AGL, none above ${fmt(cb.d.ineffectiveHeight)} ft AGL</b>`;
    h += azRows(res) + rippleRows(res) + safetyRows(v);
    return `<div class="wcard"><h3>${dataT()} data, fuze and results</h3>${duo(turn, out)}<div class="kv wkv1 wsub">${h}</div></div>`;
  }

  // the Maverick: the launch(es), the limits of the Dash-34 (4.2.4.1), the power, the acquisition, the boresight, the escape
  // out: the Results of the attack (kv), put beside the turn data in the empty space of the card (1.4.0-beta.69; a card of its own before)
  function mavCard(v, MV, turn, out) {
    const i = cur(),
      k = (a, b, bad) => `<span>${a}</span><b class="${bad ? 'wbad' : ''}">${b}</b>`,
      L = isLaserMav(MV.name),
      fp = FPL || [],
      tTgt = ctx.sp && (fp.find(w => w.n == ctx.sp.n) || {}).arr,
      ap = tTgt
        ? autoPwr(
            fp.map(w => ({ n: w.n, x: w.x, y: w.y, t: w.arr })),
            tTgt - MV.tof * 1000
          )
        : null,
      bs = bsPoint(),
      notes = MV.list.filter(x => !x[1]).map(x => x[0]);
    let h =
      k(
        'MISSILE',
        esc(MV.name) +
          ' · ' +
          (MV.rmax != null ? 'range ' + MV.rmax.toFixed(1) + ' NM here (Misdata)' : 'range: no Misdata') +
          '<br>HUD scale ' +
          scaleNm(MV.name) +
          ' NM'
      ) +
      k(
        'LAUNCH',
        cur().mRange.toFixed(1) +
          ' NM slant · ' +
          MV.horiz.toFixed(1) +
          ' NM ground · ' +
          fmt(i.mAlt) +
          ' ft AGL<br>dive ' +
          v.diveAngle +
          '° · TOF ≈ ' +
          MV.tof.toFixed(0) +
          ' s',
        !!(res.an.flags.mRange || res.an.flags.mAlt)
      ) +
      (MV.second
        ? k(
            '2ND LAUNCH',
            '+' +
              i.mGap +
              ' s · ' +
              MV.second.range.toFixed(1) +
              ' NM · ' +
              fmt(MV.second.alt) +
              ' ft AGL<br>MSL STEP, TMS UP on the 2nd target before the 1st launch (two LOS: 1 and 2)',
            !!res.an.flags.mGap
          )
        : '') +
      k(
        'LIMITS',
        `Mach ${MV.mach.toFixed(2)} (carried: 600 KIAS / M 0.95; launch: M 1.2)<br>bank under ${MAX_BANK}° at the lock and the handoff<br>at the launch ${G_MIN} to ${G_MAX} g, roll under 30°/s, dive under 60°`,
        !!res.an.flags.releaseSpeed
      ) +
      k(
        'POWER',
        (ap
          ? `CNTL: AUTO PWR · STPT ${ap.n} · ${ap.side} (within ${AUTO_PWR_NM} NM, ${hmT(ap.t)})<br>`
          : `PWR ON ${SPIN_MIN} min before the launch at least<br>`) +
          `${SPIN_MIN} min for the gyros (NOT TIMED OUT) · ${PWR_MIN} min power, ${VIDEO_MIN} min video a mission`
      ) +
      k(
        'ACQUISITION',
        L
          ? 'Laser: the target lased for the whole flight of the missile, the code of the missile the same as the laser (no handoff)' +
              (laseSplit()
                ? '<br>the ' + secName() + ' lases (buddy), code ' + laseCode(0) + ': launch on its LASER ON call'
                : '')
          : 'TGP POINT track: HANDOFF IN PROGRESS, then C above the station · NFOV<br>or PRE / VIS / BORE on the WPN page · a steady pointing cross (keyhole)' +
              (/65G/i.test(MV.name) ? '<br>AGM-65G AREA (force correlate): no handoff' : '')
      ) +
      (bs
        ? k(
            'BORESIGHT',
            (st.bs.mode == 'oa' ? 'OA1 of STPT ' + bs.n : 'PPT ' + (bsPptName() || 'Boresight')) +
              ': TGP POINT track, slew the gates, TMS UP, BSGT (OSB 20), MSL STEP for the next launcher; then PWR OFF'
          )
        : '') +
      notes.map(t => k('NOTE', esc(t))).join('') +
      safetyRows(v).replace(/<span>BOMB<\/span><b[^>]*>.*?<\/b>/, '');
    return `<div class="wcard"><h3>${dataT()} data and results</h3>${duo(turn, out)}<div class="kv wkv1 wsub">${h}</div></div>`;
  }
  // the gun: the open fire, the seconds of fire, the recovery and the speed of the pass (core/gun.js, the training rules)
  function gunCard(v, GN, turn, out) {
    const k = (a, b, bad) => `<span>${a}</span><b class="${bad ? 'wbad' : ''}">${b}</b>`,
      fl = res.an.flags,
      cas = kcas(v.releaseSpeed, v.releaseAltitude + ((el && el.tgt) || 0));
    const h =
      k('GUN', esc(gunName() || 'Gun') + ' · strafe pass on the dive line') +
      k(
        'OPEN FIRE',
        fmt(GN.slant) + ' ft slant range · ' + fmt(v.releaseAltitude) + ' ft AGL · dive ' + v.diveAngle + '°',
        !!fl.releaseAltitude
      ) +
      k(
        'FIRE WINDOW',
        Math.max(0, GN.window).toFixed(1) +
          ' s, until ' +
          (GN.kind == 'low' ? 'the foul line at ' + fmt(FOUL_FT) + ' ft slant range' : 'the recovery'),
        !!fl.releaseAltitude
      ) +
      k(
        'RECOVERY',
        'Not below ' +
          fmt(GN.minRec) +
          ' ft AGL · the pull-out loses about ' +
          fmt(GN.loss) +
          ' ft (5 G)' +
          (GN.kind == 'low' ? '<br>Stop firing at the foul line: the ground avoidance can pull up there' : ''),
        !!fl.diveAngle
      ) +
      k(
        'SPEED',
        cas + ' KCAS' + (GN.kind == 'low' ? ' · low angle strafe: 420-' + KCAS_MAX_LOW + ' KCAS' : ''),
        !!fl.releaseSpeed
      ) +
      k(
        'IN-RANGE CUE',
        'SMS GUN page: ' +
          fmt(IN_RANGE_M56) +
          ' ft with the M-56, ' +
          fmt(IN_RANGE_PGU28) +
          ' ft with the PGU-28 (the defaults)'
      );
    return `<div class="wcard"><h3>${dataT()} data and results</h3>${duo(turn, out)}<div class="kv wkv1 wsub">${h}</div></div>`;
  }
  // the rockets: the release, the profile of the training (low or high), the recovery and the range (core/rocket.js)
  function rocketCard(v, GN, turn, out) {
    const k = (a, b, bad) => `<span>${a}</span><b class="${bad ? 'wbad' : ''}">${b}</b>`,
      fl = res.an.flags;
    const h =
      k('ROCKETS', esc(gunName() || 'Rockets') + ' · all the rockets of the launcher at one release') +
      k(
        'RELEASE',
        fmt(GN.range) + ' ft from the target · ' + fmt(v.releaseAltitude) + ' ft AGL · dive ' + v.diveAngle + '°',
        !!fl.releaseAltitude
      ) +
      k(
        'PROFILE',
        (GN.profile == 'high' ? 'High' : 'Low') +
          ' altitude · recovery not below ' +
          fmt(GN.minRec) +
          ' ft AGL · hit within ' +
          fmt(GN.hit) +
          ' ft (training)',
        !!fl.releaseAltitude
      ) +
      k(
        'RECOVERY',
        'The pull-out ends at about ' +
          fmt(Math.max(0, GN.bottom)) +
          ' ft AGL · it loses about ' +
          fmt(GN.loss) +
          ' ft (5 G)',
        !!fl.releaseAltitude
      ) +
      k('FLIGHT', 'About ' + GN.time.toFixed(1) + ' s · BMS destroys a rocket after 30 s', !!fl.releaseAltitude) +
      k('DIVE', '0 to 30°', !!fl.diveAngle);
    return `<div class="wcard"><h3>${dataT()} data and results</h3>${duo(turn, out)}<div class="kv wkv1 wsub">${h}</div></div>`;
  }
  // MAT: what the flight path does against the SAM's WEZ
  function matResult(r) {
    const m = r.mat;
    if (!m) return '';
    if (m.missing)
      return `<div class="wcard"><h3>MAT · SAM WEZ</h3><div class="wperr">MAT needs a PPT with a range ring: add a pre-planned threat to the DTC (Data Cartridge page, or the Map page) and give it its range.</div></div>`;
    const k = (a, b, bad) => `<span>${a}</span><b${bad ? ' class="wbad"' : ''}>${b}</b>`,
      nmf = f => (f / FT_NM).toFixed(1) + ' NM';
    let verdict;
    if (m.hit)
      verdict = k(
        'VERDICT',
        `The flight path crosses the WEZ at ${fmt(m.hit.alt)} ft, ${nmf(Math.abs(m.hit.x))} from the target` +
          (m.short > 0
            ? `; the release is ${nmf(m.short)} INSIDE the ring: the loft does not clear it. Go above ${fmt(m.safeAltitude)} ft or move the release out`
            : ''),
        true
      );
    else
      verdict = k(
        'VERDICT',
        m.aboveSam || m.ingressAbove
          ? 'Clear: the path stays above the SAM top'
          : m.releaseOutside
            ? `Clear: the release is ${nmf(m.releaseMargin)} outside the ring`
            : 'Clear: the path crosses the ring outside the SAM altitudes'
      );
    return `<div class="wcard"><h3>MAT · SAM WEZ</h3><div class="kv">${k('SAM', esc(m.name) + ' · ring ' + nmf(m.ringFt))}${k('SAM ALTITUDES', fmt(m.samMin) + '–' + fmt(m.samMax) + ' ft')}${k('RELEASE TO SAM', nmf(m.releaseToPpt) + (m.releaseOutside ? ' (outside)' : ' (inside)'), !m.releaseOutside)}${k('MIN ALT OVER THE SAM', fmt(m.safeAltitude) + ' ft · ingress ' + fmt(r.v.ingressAltitude) + ' ft', !m.ingressAbove && !!m.hit)}${verdict}</div></div>`;
  }
  function results() {
    const r = res;
    if (!ctx.t) return '<p class="hint">There is no target yet: set a steerpoint in the DTC first.</p>';
    if (!ctx.ref) return '<p class="hint">The route has no steerpoint to use as reference.</p>';
    if (r.error) return '';
    if (lasing()) return laseResults();
    const v = r.v,
      k = (a, b) => `<span>${a}</span><b>${b}</b>`,
      T = el && el.tgt,
      tgtElev = el && has(el.tgt) ? k('TGT ELEV', fmt(el.tgt) + ' ft MSL') : '';
    const O = offsets();
    const rowsH = Object.values(O)
      .map(
        x =>
          `<tr><td>${esc(x.label)}</td><td>${b3(x.row.brg)}°</td><td>${fmt(x.row.rng)}</td><td>${x.alt === undefined ? '' : fmt(x.alt) + ' ft'}</td></tr>`
      )
      .join('');
    const pupTile = `<div class="tile"><span>PUP to target</span><b>${hm(v.pupBearing)}° · ${(v.pupToTarget / FT_NM).toFixed(1)} NM</b></div>`;
    let tiles, kv, turn;
    if (st.mode == 'hadb') {
      tiles =
        pupTile + `<div class="tile"><span>Dive angle / angle off</span><b>${v.diveAngle}° / ${v.angleOff}°</b></div>`;
      kv =
        tgtElev +
        k('INGRESS ALT', msl(v.ingressAltitude, T)) +
        k('RALT', msl(v.releaseAltitude, T)) +
        `<span>MRA</span><b class="${r.an && r.an.below ? 'wbad' : ''}">${msl(r.an && r.an.mra.value != null ? r.an.mra.value : 0, T)}</b>` +
        k('AOD', nm2(v.aod)) +
        k('RELEASE RNG', nm2(v.releaseRange)) +
        k('WHEEL RNG', nm2(v.wheelRange)) +
        k('RADIUS', nm2(v.turnRadius)) +
        k('TURN ANGLE', Math.round(v.turnAngle) + '°') +
        k('TURN DROP', fmt(v.altitudeLoss) + ' ft') +
        k('TOF STICK', v.tofStick.toFixed(1) + ' s');
      turn =
        k('INGRESS HDG', hm(v.ingressHeading) + '°') +
        k('ATTACK HDG', hm(v.attackHeading) + '°') +
        k('ANGLE OFF', v.angleOff + '°') +
        k('TURN', v.side == 'left' ? 'Left' : 'Right') +
        k('TURN G', v.turnG + ' G') +
        k('LINE-UP TO PUP', nm2(v.oa1ToVip));
    } else if (st.mode == 'level') {
      // Level (1.5.0-beta.91): the line-up and the release
      tiles =
        `<div class="tile"><span>VRP to target</span><b>${hm(v.pupBearing)}° · ${(v.pupToTarget / FT_NM).toFixed(1)} NM</b></div>` +
        `<div class="tile"><span>Release range / fall</span><b>${nm2(v.releaseRange)} / ${v.timeOfFall.toFixed(0)} s</b></div>`;
      kv =
        tgtElev +
        k('RALT', msl(v.releaseAltitude, T)) +
        `<span>MRA</span><b class="${r.an && r.an.below ? 'wbad' : ''}">${r.an && r.an.mra && r.an.mra.value != null ? msl(r.an.mra.value, T) : 'none'}</b>` +
        k('RELEASE RNG', nm2(v.releaseRange)) +
        k('BOMB TOF', v.timeOfFall.toFixed(1) + ' s') +
        k('TOF STICK', v.tofStick.toFixed(1) + ' s');
      turn =
        k('ATTACK HDG', hm(v.attackHeading) + '°') +
        k('LINE-UP', nm2(v.lineUp)) +
        k('EGRESS', (v.egressSide == 'right' ? 'Right ' : 'Left ') + v.egressAngle + '° at ' + v.turnG + ' G') +
        k('EGRESS HDG', hm(v.egressHeading) + '°') +
        k(
          'TURN',
          'bank ' + Math.round(v.turnBank) + '° · radius ' + nm2(v.turnRadius) + ' · ' + Math.round(v.turnTime) + ' s'
        );
    } else if (st.mode == 'toss') {
      tiles =
        pupTile +
        `<div class="tile"><span>Release angle / pull-up</span><b>${v.releaseAngle}° / ${v.turnG} G</b></div>`;
      kv =
        tgtElev +
        k('RALT', msl(v.releaseAltitude, T)) +
        k('LOWEST RALT', msl(v.minReleaseAltitude, T)) +
        k('PULL-UP DIST', nm2(v.pullDistance)) +
        k('RELEASE RNG', nm2(v.releaseRange)) +
        k('BOMB TOF', v.timeOfFall.toFixed(1) + ' s') +
        k('TOF STICK', v.tofStick.toFixed(1) + ' s');
      turn =
        k('ATTACK HDG', hm(v.attackHeading) + '°') +
        (r.hasTurn
          ? k('INGRESS HDG', hm(v.ingressHeading) + '°') +
            k('ANGLE OFF', v.angleOff + '°') +
            k('TURN', v.side == 'left' ? 'Left' : 'Right')
          : k('TURN', 'none')) +
        k('LINE-UP TO PUP', nm2(v.oa1ToVip));
    } else {
      tiles =
        pupTile + `<div class="tile"><span>Dive / climb angle</span><b>${v.diveAngle}° / ${v.climbAngle}°</b></div>`;
      kv =
        tgtElev +
        k('PDWN', msl(v.pulldownAltitude, T)) +
        k('APEX', msl(v.apexAltitude, T)) +
        k('RALT', msl(v.releaseAltitude, T)) +
        `<span>MRA</span><b class="${r.an && r.an.below ? 'wbad' : ''}">${msl(r.an && r.an.mra.value != null ? r.an.mra.value : v.mra, T)}</b>` +
        k('AOD', nm2(v.aod)) +
        k('MAP', nm2(v.mapDistance)) +
        k('RADIUS', nm2(v.turnRadius)) +
        k('ALTLOSS', fmt(v.altitudeLoss) + ' ft') +
        k('GNDC', fmt(v.groundClearance) + ' ft AGL') +
        k('TOF STICK', v.tofStick.toFixed(1) + ' s');
      turn =
        (v.profileType == 1
          ? k('APPROACH', hm(v.approachHeading) + '°') + k('OFFSET ANG', Math.round(v.offsetAngle) + '°')
          : '') +
        k('CLIMB HDG', hm(v.pullHeading) + '°') +
        k('CLIMB ANG', v.climbAngle + '°') +
        k('ANGLE OFF', v.angleOff + '°') +
        k('ATTACK HDG', hm(v.attackHeading) + '°') +
        k('TURN', v.side == 'left' ? 'Left' : 'Right');
    }
    const MV = r.mav;
    if (MV) {
      tiles =
        pupTile +
        `<div class="tile"><span>Dive / launch range</span><b>${v.diveAngle}° / ${cur().mRange.toFixed(1)} NM</b></div>`;
      kv = kv
        .replace(/<span>AOD<\/span><b>[^<]*<\/b>/, '')
        .replace(/<span>TOF STICK<\/span><b>[^<]*<\/b>/, '')
        .replace('<span>RALT</span>', '<span>LAUNCH ALT</span>');
      kv += k('TOF', MV.tof.toFixed(0) + ' s');
    }
    // the gun: the pass on the dive line, its limits (core/gun.js); no AOD, stick, fuze or fragments
    const GN = rkt()
      ? rocketChecks({ dive: v.diveAngle, alt: v.releaseAltitude, tas: v.releaseSpeed })
      : gun()
        ? gunChecks({ dive: v.diveAngle, alt: v.releaseAltitude, tas: v.releaseSpeed, elev: (el && el.tgt) || 0 })
        : null;
    if (GN) {
      tiles =
        pupTile +
        `<div class="tile"><span>${rkt() ? 'Dive / release' : 'Dive / open fire'}</span><b>${v.diveAngle}° / ${fmt(GN.slant)} ft</b></div>`;
      kv = kv
        .replace(/<span>AOD<\/span><b>[^<]*<\/b>/, '')
        .replace(/<span>TOF STICK<\/span><b>[^<]*<\/b>/, '')
        .replace(/<span>MRA<\/span><b[^>]*>[^<]*<\/b>/, '')
        .replace('<span>RALT</span>', rkt() ? '<span>RELEASE ALT</span>' : '<span>OPEN FIRE ALT</span>');
    }
    const fzc = MV
      ? mavCard(v, MV, turn, kv)
      : GN
        ? rkt()
          ? rocketCard(v, GN, turn, kv)
          : gunCard(v, GN, turn, kv)
        : fuzeCard(v, r.fuze, turn, kv);
    const amb = [...(AGC.amb || []), ...(LZ && LZ.ck.close ? [LZ.ck.close] : [])],
      reds = [...AGC.list, ...lzLead()];
    return `${reds.length || amb.length ? `<div class="wcard"><h3>Checks</h3>${reds.map(t => `<div class="wbad">${esc(t)}</div>`).join('')}${amb.map(t => `<div class="wamb">${esc(t)}</div>`).join('')}</div>` : ''}<div class="wpt">${tiles}</div>${matResult(r)}
    <div class="wcard"><div class="wh"><h3>Vertical envelope</h3><span class="hint">${el && has(el.tgt) && el.tgt > 0 ? `altitudes above the target (${fmt(el.tgt)} ft MSL)` : 'altitudes AGL'} · distances to scale</span></div>${profile(r)}</div>
    <div class="wcard"><h3>NAV OFFSETS</h3><table class="dt"><tr><th></th><th>Bearing</th><th>Range ft</th><th>Elev. MSL</th></tr>${rowsH}</table>
    <p class="hint wnote">${doneText() || (st.src == 'man' ? 'Manual entry: Apply writes the weapon settings only and clears the offsets of the DTC. Type these rows in the DED.' : 'Apply to the DTC (top right) writes these rows and the weapon settings, and clears the other offsets. Missing rows are created.')}</p></div>
    ${st.src == 'man' ? dedCard(O) : ''}${fzc}
`;
  }

  // Manual entry: the offsets are typed in the DED in flight (the DTC cannot carry them on a steerpoint outside the route)
  function dedCard(O) {
    const n = ctx.sp ? ctx.sp.n : 0,
      e = x => (x.alt === undefined ? 0 : Math.round(x.alt));
    const li = [
      ...(O.oa1 ? [['OA1', O.oa1]] : []),
      ...(O.oa2 ? [['OA2', O.oa2]] : []),
      ...(O.ref ? [[O.ref.key + ' · TGT ' + n, O.ref]] : []),
      ...(O.pup ? [[O.pup.key.replace('PUP', ' PUP'), O.pup]] : []),
    ];
    return `<div class="wcard wded"><h3>Type this in the DED · STPT ${n}</h3><table class="dt"><tr><th></th><th>BRG</th><th>RNG ft</th><th>ELEV ft</th></tr>${li.map(([a, x]) => `<tr><td>${esc(a)}</td><td>${b3(x.row.brg)}°</td><td>${fmt(x.row.rng)}</td><td>${fmt(e(x))}</td></tr>`).join('')}</table></div>`;
  }

  // the explanations sit in a hover tip beside the card title instead of taking room in the card
  // the notes of a card become one ⓘ for each title: next to the nearest title before them (the h3 of the card or the h4 of a part of it), the texts of
  // the notes of the same title joined in one tooltip (one tooltip a menu at most, 1.4.0-beta.72)
  function tipNotes(h) {
    const by = new Map(),
      cut = [];
    for (const m of h.matchAll(/<p class="hint wnote">([\s\S]*?)<\/p>/g)) {
      const k = Math.max(h.lastIndexOf('</h3>', m.index), h.lastIndexOf('</h4>', m.index));
      cut.push([m.index, m.index + m[0].length]);
      if (k >= 0) by.set(k, [...(by.get(k) || []), m[1]]);
    }
    const ed = [
      ...cut.map(([a, b]) => [a, b, '']),
      ...[...by].map(([k, t]) => [
        k,
        k,
        `<span class="wtip" title="${t.join('\n\n').replace(/"/g, '&quot;')}">ⓘ</span>`,
      ]),
    ];
    ed.sort((x, y) => y[0] - x[0]);
    for (const [a, b, t] of ed) h = h.slice(0, a) + t + h.slice(b);
    return h;
  }

  // Add card at the right of the tabs: the cards of the page shown (an attack, the SEAD or DEAD page of the HARM tab, the pages of the target)
  // dimmed when the page shown has nothing to put on a card (HARM: no SEAD or DEAD flight; Target: no target)
  // the page of its own of a tab (HARM, TASMO, Target), or null for an attack tab
  const subOf = m =>
    (m == 'tgt'
      ? deps.tgt
      : m == 'harm'
        ? deps.harm
        : m == 'tasmo'
          ? deps.tasmo
          : m == 'int'
            ? deps.int
            : m == 'cas'
              ? deps.cas
              : null) || null;
  const subLeave = keep =>
    ['harm', 'tasmo', 'int', 'cas', 'tgt'].forEach(m => m != keep && subOf(m) && subOf(m).leave());
  // FILL DATACARD (1.4.0, user): the A-G block of the attack shown goes into the ROE of the datacard only with this button; kept for the flight in
  // st.roeFill, so the flight chosen again (or the mission opened again) gets it back (roeNow)
  const fillBlock = () => {
    if (st.mode == 'strike') return skBlockOf(SK);
    return agAttack(st.mode, mraOf(res), deps.night ? !!deps.night() : false);
  };
  // the minimum release altitude of an attack: the bombs and the Maverick; the gun and the rockets have the minimum of their recovery (1.5.0-beta.85)
  const mraOf = r => (r && !r.error && r.an && r.an.mra && !gun() ? r.an.mra.value : null);
  /** the A-G block of A-G > Strike: the altitude clear of the fragments of a member */
  const skBlockOf = R =>
    agAttack('strike', R && R.fragMra != null ? R.fragMra : null, deps.night ? !!deps.night() : false);
  function fillSync() {
    spdSync();
    zoneSync();
    const f = /** @type {HTMLButtonElement|null} */ (deps.root && deps.root.querySelector('[data-roefill]'));
    if (!f) return;
    let same = true;
    try {
      same =
        !(ATK.includes(st.mode) || (st.mode == 'strike' && SK && SK.aim)) ||
        !deps.roeAgSame ||
        deps.roeAgSame(fillBlock());
    } catch (e) {
      /* no flight */
    }
    f.classList.toggle('nil', same);
  }
  function roeFill() {
    if (!(ATK.includes(st.mode) || (st.mode == 'strike' && SK && SK.aim)) || !deps.roeAg) return;
    const b = fillBlock(),
      fk = deps.fkey ? deps.fkey() : null;
    if (deps.roeAg(b, 'fill') === false && !(deps.roeAgSame && deps.roeAgSame(b)))
      return deps.toast && deps.toast('Choose a flight first.', true);
    if (fk != null) st.roeFill = { ...(st.roeFill || {}), [fk]: b };
    save();
    fillSync();
  }
  // a click on a mode tab: false when that page is already drawn. TABS counts the clicks: allCards changes the mode for a moment (over awaits) and puts it
  // back only when no tab was clicked meanwhile (1.5.0-beta.82: the TOSS tab stayed lit, or the page stayed on the mode before, after a click while the
  // cards were made)
  let TABS = 0;
  function tabGo(m) {
    if (st.mode == m && DRAWN == m) return false;
    TABS++;
    if (ATK.includes(st.mode) && st.mode != m) st.amode = st.mode;
    st.mode = m;
    st.applied = st.cleared = null;
    save();
    return true;
  }
  // the lit tab is the mode of the page (1.5.0-beta.82)
  function tabsSync() {
    const r = deps.root;
    if (!r) return;
    r.querySelectorAll(TABSEL).forEach(b => b.classList.toggle('on', b.dataset.mode == st.mode));
    const a = r.querySelector('[data-atk]');
    if (a) a.classList.toggle('on', ATK.includes(st.mode));
  }
  // THE TABS (1.5.0-beta.90, user): Pop-up, HADB and TOSS are the three pages of the tab Attack, chosen in the bar under the tabs as SEAD and DEAD of
  // HARM. Their modes ('popup', 'hadb', 'toss') stay. The tab opens the attack used last (st.amode)
  const TABSEL = '.wtabs [data-mode], .atksub [data-mode]';
  const ATKHINT = {
    popup: 'Low ingress, climb, then a dive on the target.',
    hadb: 'A dive from a high altitude.',
    toss: 'A pull-up and a release away from the target.',
    level: 'A level release, then a turn away.',
  };
  const ADDCARD =
    '<button type="button" class="btn wtcard" data-tabcard title="Kneeboard cards of the page shown: the attack (Pop-up, HADB, TOSS, Level), the Interdiction, CAS, SEAD, DEAD or TASMO cards, or the pages of the target">Add card</button>';
  const tabBtn = ([k, l]) => {
    const w = tabWarn(k);
    return `<button type="button" role="tab" class="${st.mode == k ? 'on' : ''}${w ? ' warn' : ''}" data-mode="${k}"${w ? ` title="${w}"` : ''}>${l}</button>`;
  };
  // Attack is orange when its three pages are
  const atkWarn = () => ATK.every(k => tabWarn(k));
  const tabBar = (btns = '') =>
    `<div class="wtabs" role="tablist"><button type="button" role="tab" class="${ATK.includes(st.mode) ? 'on' : ''}${atkWarn() ? ' warn' : ''}" data-atk>Attack</button>${MODES.filter(
      m => !ATK.includes(m[0])
    )
      .map(tabBtn)
      .join('')}${btns}</div>${
      ATK.includes(st.mode)
        ? `<div class="hsub atksub"><span class="seg" role="tablist">${MODES.filter(m => ATK.includes(m[0]))
            .map(tabBtn)
            .join('')}</span><span class="hint">${ATKHINT[st.mode]}</span></div>`
        : ''
    }`;
  /** a page of A-G opened: the click on its tab, or another page of the program */
  function goMode(m) {
    if (tabGo(m)) draw(false);
  }
  function wireTabs(root) {
    root.querySelectorAll(TABSEL).forEach(b => (b.onclick = () => goMode(b.dataset.mode)));
    const a = root.querySelector('[data-atk]');
    if (a)
      a.onclick = () => {
        if (!ATK.includes(st.mode)) goMode(ATK.includes(st.amode) ? st.amode : 'popup');
      };
  }
  function cardSync() {
    tabsSync();
    const b = /** @type {HTMLButtonElement|null} */ (deps.root && deps.root.querySelector('[data-tabcard]'));
    if (!b) return;
    const p = subOf(st.mode);
    b.disabled =
      st.mode == 'strike'
        ? !(SK && SK.aim && deps.kbAdd)
        : ATK.includes(st.mode)
          ? !(res && !res.error && ctx && ctx.t)
          : !(p && (!p.canCard || p.canCard()));
    fillSync();
  }
  function wireTabCard(root) {
    const f = root.querySelector('[data-roefill]');
    if (f) /** @type {HTMLElement} */ (f).onclick = roeFill;
    const b = root.querySelector('[data-tabcard]');
    if (!b) return;
    cardSync();
    b.onclick = () => {
      if (st.mode == 'strike') return skAddCards(b);
      if (ATK.includes(st.mode)) return addAtkCards(b);
      const p = subOf(st.mode);
      if (p && p.addCard) return p.addCard(b);
    };
  }
  // the cloud base over the target: asked once for a flight and its weather maps (deps.wxSig), not at each step of a slider (it makes the whole weather of
  // the route, with the ground under it: 1.5.0-beta.30)
  let wxFor = null;
  function wxAsk() {
    if (!deps.wxBase) return;
    const k = deps.wxSig ? deps.wxSig() : '';
    if (k === wxFor) return;
    wxFor = k;
    WXB = null; // not the one of the flight before
    Promise.resolve(deps.wxBase())
      .then(v => {
        if (k !== wxFor) return; // another flight was chosen meanwhile
        const b = v == null ? null : v;
        if (b !== WXB) {
          WXB = b;
          draw(true);
        }
      })
      .catch(() => (wxFor = null));
  }
  function draw(keepLeft) {
    if (!keepLeft) {
      TW.clear();
      LSZ.clear();
    }
    // no campaign (1.5.0-beta.83, user): the tabs and the grey card of the other pages (TASMO, SEAD...), not a plan of nothing
    const nc = NOCAMP[st.mode];
    if (nc && deps.hasCamp && !deps.hasCamp()) {
      subLeave(null);
      detachMap();
      document.body.classList.add('onharm');
      if (deps.applyBtn) deps.applyBtn.classList.add('nil');
      const root = deps.root,
        lab = (MODES.find(m => m[0] == st.mode) || [0, ''])[1];
      root.innerHTML = `${tabBar()}<div class="wcard sdnone fx"><h3>${lab}</h3><p class="hint">Open a campaign or a DTC: ${esc(nc)}</p></div>`;
      DRAWN = st.mode;
      wireTabs(root);
      res = null;
      return;
    }
    // the fuze set by a CBU of the loadout (bombNorm): the left column built again when it changes (its C1 / C2 rows)
    if (ATK.includes(st.mode)) bombNorm();
    if (FZNEW) {
      FZNEW = false;
      keepLeft = false;
    }
    // the laser rows and the boresight follow the weapon and the TGP of the loadout (1.5.0-beta.87): built again when they change
    if (ATK.includes(st.mode)) {
      lzSync();
      const lk = lzKind() + '|' + bsNoTgp() + '|' + st.lz.sig;
      if (lk !== LZDRAWN) ((LZDRAWN = lk), (keepLeft = false));
    }
    if (ATK.includes(st.mode)) wxAsk();
    const sub = subOf(st.mode);
    if (sub) {
      // the HARM shot, the TASMO attack and the target picture live on their own page objects, shown under the same mode tabs
      subLeave(st.mode);
      detachMap();
      failed = false;
      pend = null;
      document.body.classList.add('onharm');
      if (deps.applyBtn) deps.applyBtn.classList.add('nil');
      const root = deps.root;
      if (!keepLeft || !root.contains(sub.root)) {
        root.innerHTML = tabBar(ADDCARD);
        root.appendChild(sub.root);
        DRAWN = st.mode;
        wireTabs(root);
        wireTabCard(root);
      }
      sub.render();
      cardSync();
      return;
    }
    document.body.classList.remove('onharm');
    subLeave(null);
    compute();
    GHO = ghost();
    LZ = laseNow();
    DC = deconfNow();
    cardSync();
    // the red sliders belong to the kind of conflict they were found for
    const dk = DC && DC.conflict ? DC.frag + '|' + !!DC.close : '';
    if (dk != DCK) SWEEP = {};
    DCK = dk;
    bombData();
    const root = deps.root,
      i = cur();
    btn();
    if (!keepLeft || !root.querySelector('.wpl')) {
      DRAWN = st.mode;
      detachMap();
      failed = false;
      pend = null;
      fit = true;
      const T = ctx.T;
      const groups = [...new Set(ctx.RL.map(x => x.group))],
        refOpts = groups
          .map(g => {
            const os = ctx.RL.filter(x => x.group === g)
              .map(
                x =>
                  `<option value="${x.v}"${st.refPt === x.v || (!ctx.RL.some(y => y.v === st.refPt) && x.v === 'tgt') ? ' selected' : ''}>${esc(x.label)}</option>`
              )
              .join('');
            return g ? `<optgroup label="${g}">${os}</optgroup>` : os;
          })
          .join('');
      const tOpts = [...new Set(T.map(x => x.group))]
        .map(
          g =>
            `<optgroup label="${g}">${T.filter(x => x.group === g)
              .map(t => `<option value="${t.v}"${ctx.t && ctx.t.v === t.v ? ' selected' : ''}>${esc(t.label)}</option>`)
              .join('')}</optgroup>`
        )
        .join('');
      const md = st.mode,
        tabs = tabBar(
          (deps.roeAg
            ? '<button type="button" class="btn wtcard" data-roefill title="Write the rules of this attack in the ROE of the datacard. The button is dim when the datacard has them.">Fill datacard</button>'
            : '') + ADDCARD
        );
      const gq = grpOf(st.inMode),
        one = seatInfo().size <= 1,
        // the rows and buttons of the split fade in when they appear, not each time the panel is drawn again (a click on them would be lost)
        nw = k => (APPEAR[k] ? '' : ' wnew'),
        grpRow = `<div class="wrow wgrp"><label>Flight</label><span class="wgrpb"><button type="button" class="btn g wsplit" data-split${one ? ' disabled' : ''} title="${gq.split ? `Rejoin: the ${secName()}'s attack is dropped, the lead's is the attack of the whole flight again.` : `Split: the ${secName()} gets an attack of its own, the mirror of the lead's to start with. Apply writes the attack of the seat chosen on the Datacard.`}">${gq.split ? 'Rejoin' : st.inMode == 'toss' && tossForm() ? 'Split egress' : 'Split'}</button>${gq.split && gq.who == 'elem' && !gq.inLase ? `<button type="button" class="btn g wmir${gq.mir ? ' on' : ''}${nw('mir')}" data-mir title="The attack of the lead, mirrored: the same target and reference, the turn on the other side, the attack and the egress mirrored about the heading flown together. Moving a control makes the attack the ${secName()}'s own.">Mirror</button>` : ''}</span></div>${
          gq.split
            ? `${
                leadLaser(st.inMode)
                  ? `<div class="wrow wgrp"><label>${secName() == 'wingman' ? 'Wingman' : 'Element'}</label><span class="seg">${[
                      ['atk', 'Attack'],
                      ['lase', 'LASE (buddy)'],
                      ...(st.inMode == 'level' && leadLaser('level') != 'mav' ? [['dead', 'Deadeye']] : []),
                    ]
                      .map(
                        ([v, l]) =>
                          `<button type="button" class="${gq.role == v ? 'on' : ''}" data-role="${v}" title="${v == 'lase' ? `The ${secName()} lases the target for the weapons of the lead with its TGP. It needs a human pilot: the AI does not lase` : v == 'dead' ? `Both attack. The lead lases its bombs, then the bombs of the ${secName()}. The ${secName()} sets LASER ARM to OFF. The lead needs a human pilot: the AI does not lase` : `The ${secName()} attacks with its own weapons`}">${l}</button>`
                      )
                      .join('')}</span></div>`
                  : ''
              }<div class="wrow wgrp wshow${nw('show')}"><label>Show</label><span class="seg">${WHO.map(w => `<button type="button" class="w-${w}${gq.who == w ? ' on' : ''}" data-who="${w}" title="${w == 'lead' ? 'The attack of the lead' : `The attack of the ${secName()}`}">${whoName(w)}</button>`).join('')}</span></div>`
            : ''
        }`;
      const refCard = `<div class="wcard"><h3>Reference</h3>${grpRow}
          <div class="wrow"><label>Reference</label>${seg(
            'ref',
            [
              ['vip', 'VIP'],
              ['vrp', 'VRP'],
            ],
            st.ref
          )}</div>
          <div class="wrow"><label>Entry</label>${seg(
            'src',
            [
              ['dtc', 'DTC'],
              ['man', 'Manual'],
            ],
            st.src
          )}<span class="hint">${st.src == 'man' ? 'typed in the DED' : 'written into the DTC'}</span></div>
          ${
            md == 'popup'
              ? `<div class="wrow"><label>Profile</label>${seg(
                  'profileType',
                  [
                    [1, 'Type 1'],
                    [2, 'Type 2'],
                  ],
                  i.profileType
                )}</div>`
              : ''
          }
          <div class="wrow"><label>Target STPT <small>${st.src == 'man' ? '1-99' : '1-24'}</small></label><select data-pick="tgt">${tOpts || '<option>none set</option>'}</select></div>
          ${st.src == 'dtc' && !routeOk() ? `<p class="wwarn">The game loads offsets only on the route steerpoints 1-24 (25 is the bullseye). This point is not one, so Apply writes no offsets: add a route steerpoint, or use Manual.</p>` : st.src == 'dtc' ? '' : `<p class="hint">Any steerpoint 1-99, offsets typed in the DED in flight.</p>`}
          <div class="wrow wvip"${st.ref == 'vip' ? '' : ' hidden'}><label>VIP point</label><select data-pick="refpt">${refOpts}</select></div>
          ${md == 'popup' ? `<div class="wvrp"${st.ref == 'vrp' ? '' : ' hidden'}>${slider('vrpToPup', 'VRP to PUP', ' NM', 1)}</div>` : ''}
          <div class="wrow${wpn() || dragSet() ? ' woff' : ''}"${wpn() ? ` title="${moffT()}"` : dragSet() ? ' title="Set by the bomb of the loadout."' : ''}><label>Range model</label>${seg(
            'rangeModel',
            [
              ['low_drag', 'Low drag'],
              ['high_drag', 'High drag'],
            ],
            dragSet() ? (dragSet() == 'low_drag' ? 'low_drag' : 'high_drag') : i.rangeModel
          )}</div></div>`;
      const sideRow = lab =>
          `<div class="wrow"><label>${lab}</label>${seg(
            'side',
            [
              ['left', 'Left'],
              ['right', 'Right'],
            ],
            i.side
          )}</div>`,
        gRow = lab =>
          `<div class="wrow"><label>${lab}</label>${seg(
            'turnG',
            [
              [3, '3 G'],
              [4, '4 G'],
              [5, '5 G'],
            ],
            i.turnG
          )}</div>`;
      const sl = list =>
        list
          .map(f => {
            const x = sliderOf(f);
            return slider(f, x[1], x[2], x[3]);
          })
          .join('');
      // Egress of Strike: OA2 (off / target / egress) and the egress heading (Pop-up, HADB, TOSS and Level: the turn, egTurn)
      const egrBody = `${slider('egressHeading', 'Egress heading', '°', 0)}${slider('egressRange', 'Egress range', ' NM', 1)}${i.egressAltitude !== undefined && md != 'toss' ? slider('egressAltitude', 'Egress alt.', ' ft', 0) : ''}${md == 'strike' ? skTurnRow(i) : ''}`;
      const oa2Seg = seg(
        'oa2Mode',
        [
          ['off', 'Off'],
          ['target', 'TGT'],
          ['egress', 'Egress'],
        ],
        i.oa2Mode
      );
      const ge = grpOf(st.inMode),
        egShare =
          md == 'strike'
            ? skEgRow()
            : ge.split
              ? `<div class="wrow wegsh"><label>Egress</label><button type="button" class="btn g wegb${ge.egr == 'shared' ? '' : ' on'}${APPEAR.eg ? '' : ' wnew'}" data-egsplit title="${ge.egr == 'shared' ? `Off: one egress for the flight, the ${secName()} goes out to the egress point of the lead and rejoins visually. Press to split it.` : `On: each its own egress (the mirror turns the ${secName()}'s to the other side). Press for one egress for the flight, a visual rejoin.`}">Split</button></div>`
              : '';
      // the egress turn, the rows of Level (1.5.0-beta.98): Turn left / right, Turn angle, Turn G (gf: turnG on Level, egressG on the others), the heading
      const egTurn = gf =>
        `<div class="wrow"><label>Turn</label>${seg(
          'egressSide',
          [
            ['left', 'Left'],
            ['right', 'Right'],
          ],
          i.egressSide
        )}</div>${slider('egressAngle', 'Turn angle', '°', 0)}<div class="wrow"><label>Turn G</label>${seg(
          gf,
          [
            [2, '2 G'],
            [3, '3 G'],
            [4, '4 G'],
            [5, '5 G'],
          ],
          i[gf]
        )}</div><div class="wrow"><label>Egress heading</label><b class="wegh" data-eghdg>${res && !res.error && res.v && isFinite(res.v.egressHeading) ? hm(res.v.egressHeading) + '°' : '--'}</b></div>`;
      const egressCard =
        md == 'popup' || md == 'hadb'
          ? `<div class="wcard" data-egcard><h3>Egress</h3>${egShare}<div class="wrow"><label>OA2</label>${oa2Seg}</div>${egTurn('egressG')}<div class="wegr"${i.oa2Mode == 'egress' ? '' : ' hidden'}>${slider('egressRange', 'Egress range', ' NM', 1)}${slider('egressAltitude', 'Egress alt.', ' ft', 0)}</div><p class="hint wnote">Pull out of the dive. When the nose is on the horizon, turn. OA2: the point at Egress range along the egress.</p></div>`
          : md == 'toss'
            ? `<div class="wcard" data-egcard><h3>Egress</h3>${egShare}<div class="woa2"${+i.angleOff > 0 ? ' hidden' : ''}><div class="wrow"><label>OA2</label>${oa2Seg}</div></div>${egTurn('egressG')}${slider('egressRange', 'Egress range', ' NM', 1)}<div class="wegalt"${i.oa2Mode == 'egress' && !(+i.angleOff > 0) ? '' : ' hidden'}>${slider('egressAltitude', 'Egress alt.', ' ft', 0)}</div><p class="hint wnote">The turn starts 2 s after the release. Without a turn before the line-up (angle off 0) OA2 can serve the egress, at Egress range along it.</p></div>`
            : `<div class="wcard" data-egcard><h3>Egress</h3>${egShare}<div class="wrow"><label>OA2</label>${seg(
                'oa2Mode',
                [
                  ['off', 'Off'],
                  ['target', 'TGT'],
                  ['egress', 'Egress'],
                ],
                i.oa2Mode
              )}</div><div class="wegr"${i.oa2Mode == 'egress' ? '' : ' hidden'}>${egrBody}</div></div>`;
      // Weapon settings: the bomb profile of the DTC (fuze, arming, burst altitude) and how the stick is released
      const selRow = `<div class="wrow"><label>Weapon</label><select data-pick="bomb" title="The bomb sets the lethal zone, the minimum release altitude and the escape check; a Maverick of the loadout (Pop-up, HADB) is launched on the dive line">${bombOpts()}</select></div>`,
        mavRows = mav()
          ? `<div class="wrow"><label>Missiles</label>${seg(
              'mN',
              [
                [1, '1'],
                [2, '2'],
              ],
              i.mN
            )}<span class="hint">a pass</span></div>${+i.mN == 2 ? slider('mGap', 'Interval', ' s', 0) : ''}<p class="hint wnote">Two launches: two LOS stabilised before the first launch (1 and 2 on the HUD, MSL STEP between them), the second launch after the interval on the dive line.</p>`
          : '';
      // the Maverick: the A-G missiles section of the DTC (the same controls as the Data Cartridge page, written at once) in place of the bomb rows,
      // which stay hidden (their values are kept)
      const agmOn = deps.lines().some(l => l.s == 'FCC_AGM'),
        agm = (k, l, o) =>
          `<div class="wrow"><label>${l}</label>${seg('agm:' + k, o, deps.G('FCC_AGM', 'Maverick_' + k, ''))}</div>`,
        agmRows = mav()
          ? `<h4 class="wsub${agmOn ? '' : ' wbad'}">A-G missiles · DTC</h4>${
              agmOn
                ? agm('AutoPwr', 'Auto power', [
                    [0, 'OFF'],
                    [1, 'ON'],
                  ]) +
                  agm('AutoPwrDir', 'Direction', [
                    // the values of BMS (tested in the game by the user, 1.4.0-beta.96): 1 North, 2 East, 3 South, 4 West; 0 gives ERR on the CNTL page
                    [1, 'North of'],
                    [2, 'East of'],
                    [3, 'South of'],
                    [4, 'West of'],
                  ]) +
                  `<div class="wrow"><label>Steerpoint</label><input data-agmn type="number" min="1" max="99" step="1" value="${esc(String(deps.G('FCC_AGM', 'Maverick_AutoPwrWpt', '')))}" title="A steerpoint 1-99, as the CNTL page takes it"></div>` +
                  '<p class="hint wnote">Written into the DTC at once, as on the Data Cartridge page. Auto power turns the Maverick on when the aircraft is less than 2 NM north, east, south or west of the steerpoint. The POWER line of the Maverick results shows the planned steerpoint and side.</p>'
                : `<p class="hint wnote">${deps.lines().length ? 'This DTC has no A-G missiles section (FCC_AGM).' : 'No DTC: open one first.'}</p>`
            }`
          : '';
      // the boresight of the Maverick to the TGP (Dash-34 4.2.4.1.9), a part of Weapon settings (1.4.0-beta.69; a card of its own before): in flight, once a launcher; on a point of the route
      const BL = mav() ? bsStpts() : [],
        bsRows = bsNoTgp()
          ? '<h4 class="wsub wdim">Boresight · TGP</h4><p class="hint wnote">No TGP in the loadout: the boresight aligns the launchers with the TGP, so it is not needed.</p>'
          : mav()
            ? `<h4 class="wsub">Boresight · TGP</h4><div class="wrow"><label>Point</label>${seg(
                'bsmode',
                [
                  ['off', 'Off'],
                  ['oa', 'OA1'],
                  ['ppt', 'PPT'],
                ],
                st.bs.mode
              )}</div>${
                st.bs.mode != 'off'
                  ? `<div class="wrow"><label>From STPT</label><select data-pick="bsstpt">${BL.map(x => `<option value="${x.stpt}"${(bsPoint() || {}).n == x.stpt ? ' selected' : ''}>STPT ${x.stpt}</option>`).join('') || '<option>no route steerpoint</option>'}</select></div><div class="slr"><label>Bearing</label><input type="range" min="0" max="359" step="1" value="${+st.bs.brg || 0}" data-bs="brg"><em data-bsem="brg">${String(+st.bs.brg || 0).padStart(3, '0')}° T</em></div><div class="slr"><label>Range</label><input type="range" min="0" max="${BS_NM}" step="0.1" value="${+st.bs.nm || 0}" data-bs="nm"><em data-bsem="nm">${(+st.bs.nm || 0).toFixed(1)} NM</em></div>${
                      st.bs.mode == 'ppt' ? `<div class="wbtns">${bsBtn()}</div>` : ''
                    }`
                  : ''
              }<p class="hint wnote">In flight (the dome covers): a point the TGP can track, before the push. With Edit points on, drag it on the map. OA1: written with the attack by Apply. Then PWR OFF, and on again by AUTO PWR.</p>`
            : '';
      // the laser of the TGP (1.5.0-beta.87, user): the codes and the start time of the Laser section of the DTC, written by Apply; the TGP code goes on
      // the datacard too (the CONF-LSR of the seat). Only with a laser weapon
      const lk = lzKind();
      const lzIn = (k, v, t) =>
          `<input data-lz="${k}" type="number" min="${CODE_MIN}" max="${CODE_MAX}" step="1" value="${esc(String(v))}" title="${t}">`,
        lzRows = lk
          ? `<div class="wlz${APPEAR.lz ? '' : ' wnew'}"><h4 class="wsub">Laser · TGP</h4><div class="wrow"><label>TGP code</label>${lzIn('tgp', st.lz.tgp, 'The code you lase with: the code of your weapons, or of the weapons of the aircraft you lase for. 1111-1788')}</div><div class="wrow"><label>LST code</label>${lzIn('lst', st.lz.lst, 'The code of the laser spot you want to see with the TGP. 1111-1788')}</div>${
              lk == 'mav' || lk == 'ljdam'
                ? ''
                : `<div class="wrow"><label>Laser start (s)</label><input data-lz="start" type="number" min="0" max="99" step="1" value="${lzStart()}" title="The laser of the TGP starts this many seconds before the impact"></div>`
            }${lk == 'ljdam' ? '<p class="hint wnote">GBU-54: set the laser receiver to AFTER (SMS CNTL page 2). On a target that does not move, a short lasing is enough.</p>' : ''}<p class="hint wnote">Apply writes the codes and the start time into the DTC. The TGP code goes on the datacard too.</p></div>`
          : '';
      const weaponCard = `<div class="wcard"><h3>Weapon settings</h3><p class="wload" data-wload hidden></p>${selRow}${rkt() ? '<p class="hint wnote">Rockets: the pass is on the dive line. Release alt. is the altitude of the release. BMS fires all the rockets of the launcher at one release.</p>' : gun() ? '<p class="hint wnote">Gun: the pass is on the dive line. Release alt. is the altitude of the open fire. In low angle strafe, stop firing at 2 000 ft slant range: the ground avoidance can pull up there.</p>' : ''}${mavRows}${agmRows}${bsRows}${lzRows}${wpn() ? `<div class="woff" hidden title="${moffT()}">` : ''}
          <div class="wrow"><label>Pulses</label><input data-num="ripplePulses" type="number" min="1" max="12" value="${i.ripplePulses}"></div>
          ${slider('stickSpacing', 'Spacing', ' ft', 0)}
          <div class="wrow"><label>Release</label>${seg(
            'releaseMode',
            [
              ['single', 'Single'],
              ['pair', 'Pair'],
            ],
            i.releaseMode
          )}</div>
          <div class="wrow"><label>Aiming point</label>${seg(
            'stickMode',
            [
              ['mid', 'Ripple centre'],
              ['start', 'First bomb'],
            ],
            i.stickMode
          )}</div>
          <div class="wrow"><label>Bomb profile</label>${seg(
            'fzprof',
            [
              [1, '1'],
              [2, '2'],
            ],
            st.fz.prof
          )}<span class="hint">Apply writes into it</span></div>
          <div class="wrow"><label>Fuze type</label>${seg(
            'fzftype',
            [
              ['NSTL', 'NSTL'],
              ['NOSE', 'Nose'],
              ['TAIL', 'Tail'],
            ],
            st.fz.ftype
          )}</div>
          <div class="wrow"><label>Sub mode</label>${seg(
            'fzsub',
            [
              ['CCRP', 'CCRP'],
              ['CCIP', 'CCIP'],
            ],
            st.fz.sub
          )}</div>
          <div class="wrow"><label>Fuze</label>${seg(
            'fzmode',
            [
              ['c1', 'C1 · GP / GBU'],
              ['c2', 'C2 · CBU'],
            ],
            st.fz.mode
          )}</div>
          <div class="wfz" data-m="c1"${st.fz.mode == 'c1' ? '' : ' hidden'}><p class="hint wguide"${guided() ? '' : ' hidden'}>${guidedNote()}</p><div class="wads"${guided() ? ' hidden' : ''}>${fzSlider('c1ad1', 'AD1')}${fzSlider('c1ad2', 'AD2')}</div></div>
          <div class="wfz" data-m="c2"${st.fz.mode == 'c2' ? '' : ' hidden'}>${fzSlider('c2ad', 'AD1')}${fzSlider('c2ba', 'Burst alt.')}</div>
          ${azBlock()}
          ${wpn() ? '' : '<p class="hint wnote">Arming delay: seconds after release. AD1 is used with the NOSE fuze, AD2 with TAIL or NSTL. Burst altitude: ft above the target.</p>'}${wpn() ? '</div>' : ''}</div>`;
      const PL = ctx.TA.filter(x => x.v.startsWith('ppt:')),
        pDef = PL.find(x => x.ringFt > 0);
      const matCard = `<div class="wcard"><h3>MAT · SAM standoff</h3><div class="wrow"><label>MAT</label><span class="seg">${[
        [0, 'Off'],
        [1, 'On'],
      ]
        .map(
          ([v, l]) =>
            `<button type="button" class="${st.mat.on == v ? 'on' : ''}" data-mat="on" data-v="${v}">${l}</button>`
        )
        .join('')}</span></div>
        ${
          st.mat.on
            ? `<div class="wrow"><label>SAM (PPT)</label><select data-mat="ppt">${PL.map(x => `<option value="${x.v}"${(st.mat.ppt ? st.mat.ppt === x.v : x === pDef) ? ' selected' : ''}>${esc(x.label)}${x.ringFt ? ' · ' + (x.ringFt / FT_NM).toFixed(0) + ' NM' : ' · no ring'}</option>`).join('') || '<option>no PPT in the DTC</option>'}</select></div>
        <div class="slr"><label>SAM max alt.</label><input type="range" min="2000" max="150000" step="500" value="${st.mat.samMax}" data-mat="samMax"><em data-em="samMax">${fmt(st.mat.samMax)} ft</em></div>
        <div class="slr"><label>SAM min alt.</label><input type="range" min="0" max="10000" step="100" value="${st.mat.samMin}" data-mat="samMin"><em data-em="samMin">${fmt(st.mat.samMin)} ft</em></div>`
            : ''
        }
        <p class="hint wnote">SAM altitudes start from the values of the chosen threat (SA-2, SA-3...). Move the sliders to set your own.</p><p class="hint wnote">Medium altitude toss: the release is planned outside the SAM's range ring, or above its top, so that the loft carries the bomb to the target. It needs a PPT of the DTC with a range ring (the steerpoint references stay as they are). SAM altitudes are above the target. While MAT is on the ingress altitude goes up to 50 000 ft.</p></div>`;
      const oa1Row = `<div class="wrow"><label>OA1</label><span class="seg">${oa1Names()
        .map(
          ([v, l]) =>
            `<button type="button" class="${(st.oa1 !== 'aim' ? 'top' : 'aim') === v ? 'on' : ''}" data-oa1="${v}">${l}</button>`
        )
        .join('')}</span></div>`;
      let mid;
      if (lasing()) mid = laseLeft(lk, lzIn);
      else if (md == 'strike')
        mid = skLeft(
          weaponCard.replace(selRow, skSelRow()),
          tOpts,
          refOpts,
          egressCard // with its Split row for a split flight (beta.77)
        );
      else if (md == 'hadb')
        mid = mav()
          ? `<div class="wcard"><h3>Launch</h3>${diveDim()}${sl(['mAlt', 'mRange', 'releaseSpeed'])}${slider('timeOnFinal', 'Lock time', ' s', 0)}<p class="hint wnote">The Maverick from a high altitude dive: roll in at the VIP, dive on the line to the target, lock, launch at the slant range. The dive angle comes from the launch altitude and range. Speeds are true airspeed.</p></div>
        <div class="wcard"><h3>Ingress and turn</h3>${sl(['ingressSpeed', 'heading'])}${sideRow('Turn to target')}${sl(['angleOff'])}${gRow('Turn G')}${sl(['oa1ToVip'])}${oa1Row}</div>${egressCard}${weaponCard}`
          : `<div class="wcard"><h3>Release</h3>${sl(['diveAngle', 'releaseAltitude', 'releaseSpeed', 'timeOnFinal'])}<p class="hint wnote">High altitude dive bombing: roll in at the VIP, turn and dive onto the target. The ingress altitude is not chosen: release altitude, dive angle and tracking time give it. Speeds are true airspeed.</p></div>
        <div class="wcard"><h3>Ingress and turn</h3>${sl(['ingressSpeed', 'heading'])}${sideRow('Turn to target')}${sl(['angleOff'])}${gRow('Turn G')}${sl(['oa1ToVip'])}${oa1Row}<p class="hint wnote">The ingress heading is the attack heading turned away by the angle off. Fly over OA1 and the VIP, at the VIP turn in with the chosen G.</p></div>${egressCard}${weaponCard}`;
      else if (md == 'toss')
        mid = `<div class="wcard"><h3>Release</h3>${sl(['releaseAngle', 'ingressAltitude', 'ingressSpeed', 'releaseSpeed', 'releaseExtra', ...(zoned() ? ['zonePos'] : [])])}<p class="hint wnote">Low altitude toss: level at the ingress altitude, at the VIP pull up to the release angle, release, turn away. The release altitude is the lowest the pull-up gives plus the extra climb. Speeds are true airspeed.${zoned() ? ' A JDAM has a zone of releases. Release in zone moves the release point: the left end is the shortest, the middle is the free fall point, the right end is the longest. The nearer the release, the steeper the impact. The zone is an estimate.' : ''}</p></div>${matCard}
        <div class="wcard"><h3>Line-up and turn</h3>${sl(['heading'])}${sideRow('Turn')}${sl(['angleOff'])}${gRow('Pull-up G')}${sl(['oa1ToVip'])}${oa1Row}<p class="hint wnote">Angle off 0 = no turn before the line-up (then there are no VRP and OA2). Otherwise the ingress comes in turned away by the angle off, VRP is where the turn starts and OA2 lines up with it. OA1 sits on the attack line before the VIP: it is the line-up point, fly toward it before the pull-up. OA2 exists only when the angle off is more than 0: it sits on the ingress leg before the turn. Both are cues to steer by, not mandatory.</p></div>${egressCard}${weaponCard}`;
      else if (md == 'level') {
        // LEVEL (1.5.0-beta.91, user): the release, the run-in (VRP at the start of the line-up), the egress turn
        const eg = `<div class="wcard" data-egcard><h3>Egress</h3>${egShare}<div class="wrow"><label>OA2</label>${oa2Seg}</div>${egTurn('turnG')}${slider('egressRange', 'Egress range', ' NM', 1)}<p class="hint wnote">The turn starts 2 s after the release. To the left the target stays on the right, the side of the pod. OA2: the point at Egress range along the egress, at the release altitude.</p></div>`;
        // the lead of a deadeye pair: no turn of its own (90° left, then the orbit), OA2 off or on the target
        const egDead = `<div class="wcard" data-egcard><h3>Egress</h3><div class="wrow"><label>OA2</label>${seg(
          'oa2Mode',
          [
            ['off', 'Off'],
            ['target', 'TGT'],
          ],
          i.oa2Mode == 'egress' ? 'off' : i.oa2Mode
        )}</div><div class="wrow"><label>Turn G</label>${seg(
          'turnG',
          [
            [2, '2 G'],
            [3, '3 G'],
            [4, '4 G'],
            [5, '5 G'],
          ],
          i.turnG
        )}</div><p class="hint wnote">The turn starts 2 s after the release: 90° to the left, then the orbit of Deadeye.</p></div>`;
        mid = `<div class="wcard"><h3>Release</h3>${sl(['releaseAltitude', 'releaseSpeed', ...(zoned() ? ['zonePos'] : [])])}<p class="hint wnote">A level release on the target. Speeds are true airspeed.${zoned() ? ' Release in zone moves the release point: the left end is the shortest, the middle is the free fall point, the right end is the longest.' : ''}</p></div>
        <div class="wcard"><h3>Run-in</h3>${sl(['heading', 'lineUp'])}<p class="hint wnote">Line-up: the straight run before the release. The VRP is at its start. OA1 is on the release point, at the release altitude.</p></div>${deadLead() ? deadCard() + egDead : eg + deadCard()}${weaponCard}`;
      } else
        mid = `<div class="wcard"><h3>Attack profile</h3>${
          mav()
            ? diveDim() +
              sl(['mAlt', 'mRange', 'ingressAltitude', 'releaseSpeed']) +
              slider('timeOnFinal', 'Lock time', ' s', 0)
            : SL.slice(0, 5)
                .map(x => slider(x[0], x[1], x[2], x[3]))
                .join('')
        }
          ${sideRow('Turn')}${gRow('Turn G')}
          <div class="wrow"><label>Heading of</label>${seg(
            'headingMode',
            [
              ['attack', 'Attack run'],
              ['ingress', 'Climb'],
            ],
            i.headingMode
          )}</div>${slider('heading', 'Heading', '°', 0)}
          ${oa1Row}
          <p class="hint wnote">${mav() ? 'Lock time: seconds after rolling out on the dive line to lock and launch (bank under 30°). The dive angle comes from the launch altitude and range.' : 'Tracking time: seconds to aim after rolling out of the turn, until release.'} Heading, attack run: the heading of the dive over the target; climb: the heading flown up from the PUP (the attack run is then that heading turned by the angle off).</p></div>${egressCard}${weaponCard}`;
      root.innerHTML =
        md == 'strike'
          ? skPanel(tabs, tipNotes(mid), tOpts)
          : `${tabs}<div class="wpg"><div class="wpl">${lasing() ? `<div class="wcard"><h3>Reference</h3>${grpRow}<div class="wrow"><label>Target STPT</label><span class="hint">${esc(ctx.t ? ctx.t.label : '')}</span></div></div>` : refCard}${tipNotes(mid)}</div>
        <div class="wpc wstick"><div class="wcard" id="wpmc">${mapHead('Horizontal envelope')}
          <div id="wph" class="wmapbox"></div><div id="wpl1"></div><p class="hint wnote">The layer and the flight plan are those of the Map page. Click the map, then scroll to zoom. Drag to move.</p></div>
          <div class="wcard" id="wpic"><div class="wh"><h3>${lasing() ? 'Timeline' : 'Impact pattern'}</h3><span class="hint">${lasing() ? `seconds from the ${lk == 'mav' ? 'launch' : 'release'} of the lead` : 'distance from the target along the attack line'}</span></div><div id="wpp"></div></div>
          <div class="wmid" id="wpe" hidden></div></div>
        <div class="wpr" id="wpr"></div></div>`;
      // what is on the panel now: what appears next time fades in, what stays does not
      APPEAR = {
        show: !!root.querySelector('.wshow'),
        mir: !!root.querySelector('.wmir'),
        eg: !!root.querySelector('.wegb'),
        lz: !!root.querySelector('.wlz'),
        bl: !!root.querySelector('.wbl'),
        dd: !!root.querySelector('.wdd'),
      };
      wire(root);
    }
    if (st.mode == 'strike') {
      skPaint(root);
      stickPlace();
      return;
    }
    stickPlace();
    const rv = root.querySelector('#wpr');
    // the Maverick: the line after the launch is the missile
    PH.escape[0] = st.mode == 'level' ? 'After the release' : 'Safe escape (CLM)'; // Level has no climb out (1.5.0-beta.92)
    PH.fall[0] = mav() ? 'Missile' : rkt() ? 'Rockets' : gun() ? 'Bullets' : 'Bomb fall';
    paint();
    rv.innerHTML = dcCard() + results();
    rv.querySelectorAll('.wpvs').forEach(e => {
      e.scrollLeft = e.scrollWidth;
    });
    const mn = root.querySelector('#wpmn');
    if (mn) mn.textContent = mapNote;
    flagSliders();
    laseFlags();
    note();
    // the sliders that clear a conflict: worked out once the sliders rest
    clearTimeout(sweepT);
    if (DC && DC.conflict)
      sweepT = setTimeout(() => {
        try {
          const lv0 = dcLevel();
          sweep();
          flagSliders();
          laseFlags();
          // the card says whether an attack parameter can clear it (red) or only the timing (amber)
          const c = deps.root.querySelector('#wpr .wdc');
          if (c) c.outerHTML = dcCard();
          if (dcLevel() != lv0 && res && !res.error && M) drawMap(res);
        } catch (e) {
          /* none */
        }
      }, 350);
  }
  // Pop-up, HADB, TOSS: the map and the impact pattern stay in view while the page scrolls (user request, 1.4.0-beta.78). The centre column is sticky
  // (CSS .wstick); taller than the window, it scrolls with the page until its bottom shows, then stops there. One column (narrow window): not sticky.
  let stickRO = null;
  function stickPlace() {
    const c = /** @type {HTMLElement|null} */ (deps.root.querySelector('.wpc.wstick'));
    if (!c) return;
    const h = c.offsetHeight,
      room = window.innerHeight - 16;
    // (1.5.0-beta.76 made the Strike map lower to fit the window; taken out in 1.5.0-beta.78, user: the map as large as on Pop-up)
    c.style.top = (h > room ? Math.round(room - h + 8) : 8) + 'px';
    if (!stickRO && window.ResizeObserver) {
      stickRO = new ResizeObserver(() => stickPlace());
      window.addEventListener('resize', stickPlace);
    }
    if (stickRO) {
      stickRO.disconnect();
      stickRO.observe(c);
    }
  }
  // sliders whose value breaks a limit turn red (lethal.js flags): a tip says why. The release altitude track shows the minimum acceptable altitude as a red stretch.
  function flagSliders() {
    const root = deps.root,
      an = res && !res.error && res.an;
    // the heading after the egress turn (1.5.0-beta.98), next to the Turn angle
    root.querySelectorAll('[data-eghdg]').forEach(e => {
      e.textContent =
        res && !res.error && res.v && isFinite(res.v.egressHeading) ? hm(res.v.egressHeading) + '°' : '--';
    });
    const keepD = dcLevel() == 'bad' ? SWEEP : {};
    root.querySelectorAll('.slr.bad, .wrow.bad').forEach(e => {
      e.classList.remove('bad', 'dcl');
      e.removeAttribute('title');
    });
    // the arrows that stay are kept (no fade at each drawing), the others go
    root.querySelectorAll('.slr .dcd').forEach(e => {
      const i = e.closest('.slr').querySelector('input[data-sl]'),
        d = i && keepD[i.dataset.sl];
      if (!d || e.textContent != (d > 0 ? '▶' : '◀')) e.remove();
    });
    // a conflict with the other group: the sliders that clear it, with the side to move them to
    if (dcLevel() == 'bad')
      Object.entries(SWEEP).forEach(([f, d]) => {
        const i = root.querySelector(`.wpl input[data-sl="${f}"]`),
          row = i && i.closest('.slr'),
          lb = row && row.querySelector('label');
        if (!row || !lb) return;
        row.classList.add('bad', 'dcl');
        row.title = `Conflict with the ${grpOf(st.inMode).who == 'lead' ? secName() : 'lead'}: moving this ${d > 0 ? 'up (▶)' : 'down (◀)'} ${SWEEPK == 'paths' ? 'keeps the two paths apart (the fragments still need the spacing)' : 'clears it'}.`;
        if (!lb.querySelector('.dcd')) lb.insertAdjacentHTML('beforeend', `<i class="dcd">${d > 0 ? '▶' : '◀'}</i>`);
      });
    root.querySelectorAll('input.zone').forEach(i => {
      i.classList.remove('zone');
      i.style.removeProperty('--z');
    });
    const bs = root.querySelector('select[data-pick=bomb]');
    if (bs) bs.innerHTML = bombOpts();
    const gd = guided();
    root.querySelectorAll('.wguide').forEach(e => {
      e.hidden = !gd;
    });
    root.querySelectorAll('.wads').forEach(e => {
      e.hidden = gd;
    });
    root.querySelectorAll('.wazb').forEach(e => {
      e.hidden = !azOn();
    });
    root.querySelectorAll('.wegea').forEach(e => {
      e.hidden = !jsowA();
    });
    root.querySelectorAll('.wrob').forEach(e => {
      e.hidden = !iamKind();
      const i = e.querySelector('input'),
        m = e.querySelector('em');
      if (iamKind() && i && m) {
        [i.min, i.max] = robLimits(bombName()); // the limits follow the weapon (JSOW-A 4-9 nm, the others 2.5-9)
        i.value = robEff();
        m.textContent = azEm('rob', robEff());
      }
    });
    root.querySelectorAll('.wimp').forEach(e => {
      e.hidden = !rippleKind();
    });
    root.querySelectorAll('.wsp').forEach(e => {
      e.hidden = !(rippleKind() && st.fz.imp != 'single');
    });
    if (!an) return;
    const mark = (sel, msg) => {
      const i = root.querySelector(sel),
        row = i && i.closest('.slr');
      if (row) {
        row.classList.add('bad');
        row.title = msg;
      }
    };
    Object.entries(an.flags || {}).forEach(([k, m]) => {
      if (/^ad\d$/.test(k)) mark(`input[data-fz="${fzKeys()[+k.slice(2)]}"]`, m);
      else if (k == 'c2ba' || k == 'az') mark(`input[data-fz="${k}"]`, m);
      else if (k == 'spacing' || k == 'orbit' || k == 'capture') mark(`input[data-dd="${k}"]`, m);
      else if (k == 'weapon') {
        // the Weapon row (1.5.0-beta.87: a laser weapon and no TGP)
        const w = root.querySelector('select[data-pick=bomb]'),
          row = w && w.closest('.wrow');
        if (row) ((row.title = m), row.classList.add('bad'));
      } else mark(`input[data-sl="${k}"]`, m);
    });
    const ri = root.querySelector('input[data-sl=releaseAltitude]');
    if (ri && an.mra && an.mra.value != null) {
      const [a, b] = lim('releaseAltitude');
      ri.classList.add('zone');
      ri.style.setProperty('--z', Math.max(0, Math.min(100, ((an.mra.value - a) / (b - a)) * 100)).toFixed(1) + '%');
      ri.title = 'Red: below the minimum acceptable release altitude (' + fmt(an.mra.value) + ' ft)';
    }
  }
  const doneText = () =>
    st.applied
      ? 'Written: ' +
        (st.applied.length ? st.applied.join(', ') : 'nothing') +
        (st.cleared && st.cleared.length ? ' · Cleared: ' + st.cleared.join(', ') : '')
      : st.cleared
        ? 'Cleared: ' + (st.cleared.length ? st.cleared.join(', ') : 'nothing to clear')
        : '';
  const note = () => {
    if (deps.applyNote) deps.applyNote.textContent = doneText();
  };

  function wire(root) {
    // a change drawn once a frame: a slider gives many input events between two frames
    const upd = () => {
      if (!updRaf)
        updRaf = requestAnimationFrame(() => {
          updRaf = 0;
          save();
          draw(true);
          bsSync(root);
          lpSync(root);
        });
    };
    const sb = root.querySelector('[data-split]');
    if (sb)
      sb.onclick = () => {
        const m = st.inMode,
          g = grpOf(m);
        if (!ATK.includes(m)) return;
        if (g.split) {
          // Rejoin: back to the lead's attack, the element's dropped
          if (g.who == 'elem') leave();
          Object.assign(g, { split: false, who: 'lead', elem: null, mir: false });
          st.inMode = m;
        } else Object.assign(g, { split: true, who: 'lead', elem: null, mir: true });
        st.applied = st.cleared = null;
        fit = true;
        save();
        draw(false);
      };
    const egb = root.querySelector('[data-egsplit]');
    if (egb)
      egb.onclick = () => {
        const g = grpOf(st.inMode);
        g.egr = g.egr == 'shared' ? 'own' : 'shared';
        st.applied = st.cleared = null;
        save();
        draw(false);
      };
    // the element's egress follows the lead's while it is shared: its controls are shown, locked
    {
      const g = ATK.includes(st.inMode) ? grpOf(st.inMode) : null;
      if (g && g.split && g.who == 'elem' && !g.inLase && g.egr == 'shared')
        root.querySelectorAll('[data-egcard] input, [data-egcard] button, [data-egcard] select').forEach(e => {
          if (e.closest('.wegsh')) return;
          e.disabled = true;
          e.title = "Joined egress: the lead's egress point";
        });
      // a toss in formation: the element flies the lead's attack, only its egress is its own
      if (g && g.split && g.who == 'elem' && !g.inLase && st.inMode == 'toss' && tossForm())
        root.querySelectorAll('.wpl input, .wpl button, .wpl select').forEach(e => {
          if (e.closest('[data-egcard]') || e.closest('.wgrp')) return;
          e.disabled = true;
          e.title = "Toss in formation (angle off 0): the lead's attack, the split is the egress only";
        });
    }
    root.querySelectorAll('[data-role]').forEach(
      b =>
        (b.onclick = () => {
          const r0 = b.dataset.role;
          grpOf(st.inMode).role = r0 == 'lase' || (r0 == 'dead' && st.inMode == 'level') ? r0 : 'atk';
          if (r0 == 'dead') deadTarget();
          st.applied = st.cleared = null;
          fit = true;
          save();
          draw(false);
        })
    );
    root.querySelectorAll('[data-who]').forEach(
      b =>
        (b.onclick = () => {
          const g = grpOf(st.inMode);
          if (g.who == b.dataset.who) return;
          switchWho(b.dataset.who);
          st.applied = st.cleared = null;
          fit = true;
          save();
          draw(false);
        })
    );
    const mb = root.querySelector('[data-mir]');
    if (mb)
      mb.onclick = () => {
        const m = st.inMode,
          g = grpOf(m);
        g.mir = !g.mir;
        if (g.mir) {
          // the element's own values make way for the mirror of the lead
          leave();
          enter(m);
        }
        st.applied = st.cleared = null;
        fit = true;
        save();
        draw(false);
      };
    root.querySelectorAll('[data-mat]').forEach(e => {
      const f = e.dataset.mat;
      if (e.tagName == 'BUTTON')
        e.onclick = () => {
          st.mat.on = +e.dataset.v;
          const t = st.toss;
          if (st.mat.on && t.ingressAltitude < st.mat.samMax) t.ingressAltitude = Math.min(50000, st.mat.samMax + 1000);
          if (!st.mat.on && t.ingressAltitude > 2000) t.ingressAltitude = 2000;
          st.applied = st.cleared = null;
          fit = true;
          save();
          draw(false);
        };
      else if (e.tagName == 'SELECT')
        e.onchange = () => {
          st.mat.ppt = e.value;
          st.mat.man = false;
          st.mat.auto = null;
          upd();
          ['samMax', 'samMin'].forEach(f => {
            const i = root.querySelector(`[data-mat="${f}"]`),
              em = root.querySelector(`[data-em="${f}"]`);
            if (i) i.value = st.mat[f];
            if (em) em.textContent = fmt(st.mat[f]) + ' ft';
          });
        };
      else
        e.oninput = () => {
          st.mat[f] = +e.value;
          st.mat.man = true;
          const em = root.querySelector(`[data-em="${f}"]`);
          if (em) em.textContent = fmt(e.value) + ' ft';
          upd();
        };
    });
    root.querySelectorAll('[data-set]').forEach(
      b =>
        (b.onclick = () => {
          const f = b.dataset.set,
            v = b.dataset.v;
          if (f.startsWith('agm:')) {
            wr('FCC_AGM', 'Maverick_' + f.slice(4), v);
            b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
            return;
          }
          if (f == 'src') {
            st.src = v;
            st.applied = st.cleared = null;
            fit = true;
            save();
            draw(false);
            return;
          }
          if (f == 'bsmode') {
            if (v == 'off') bsDrop();
            st.bs.mode = v;
            st.applied = st.cleared = null;
            save();
            draw(false);
            return;
          }
          if (f == 'mN') {
            own();
            cur().mN = +v;
            st.applied = st.cleared = null;
            save();
            draw(false);
            return;
          }
          if (f == 'objon') {
            if (deps.objectsAll) deps.objectsAll(v == '1');
            b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
            return;
          }
          if (f != 'mapon') own();
          if (f == 'mapon') {
            st.map.on = v == '1';
            root.querySelector('.wmap .slr').hidden = !st.map.on;
          } else if (f == 'ref') st.ref = v;
          else cur()[f] = f == 'turnG' || f == 'egressG' || f == 'profileType' ? +v : v;
          b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
          if (f == 'oa2Mode') {
            const eg = root.querySelector('.wegr'),
              ea = root.querySelector('.wegalt');
            if (eg) eg.hidden = v != 'egress';
            if (ea) ea.hidden = v != 'egress' || +cur().angleOff > 0;
          }
          if (f == 'ref' || f == 'profileType') fit = true;
          if (f == 'ref') {
            root.querySelector('.wvip').hidden = v != 'vip';
            const vr = root.querySelector('.wvrp');
            if (vr) vr.hidden = v != 'vrp';
          }
          st.applied = st.cleared = null;
          upd();
        })
    );
    root.querySelectorAll('[data-oa1]').forEach(
      b =>
        (b.onclick = () => {
          own();
          st.oa1 = b.dataset.oa1;
          root.querySelectorAll('[data-oa1]').forEach(x => x.classList.toggle('on', x.dataset.oa1 === st.oa1));
          st.applied = st.cleared = null;
          save();
          draw(true);
        })
    );
    // TOSS: with an angle off OA2 is the line-up before the turn, so the egress choice is hidden
    const oa2Vis = () => {
      const e = root.querySelector('.woa2');
      if (e) e.hidden = st.mode == 'toss' && +cur().angleOff > 0;
      const a = root.querySelector('.wegalt');
      if (a) a.hidden = cur().oa2Mode != 'egress' || +cur().angleOff > 0;
    };
    // the Maverick: the rows that do not apply are dark; the boresight point
    root.querySelectorAll('.woff input, .woff button, .woff select').forEach(e => {
      /** @type {HTMLInputElement} */ (e).disabled = true;
    });
    root.querySelectorAll('input[data-bs]').forEach(inp => {
      inp.oninput = () => {
        const k = inp.dataset.bs,
          v = +inp.value;
        st.bs[k] = v;
        const em = root.querySelector(`[data-bsem="${k}"]`);
        if (em) em.textContent = k == 'brg' ? String(v).padStart(3, '0') + '° T' : v.toFixed(1) + ' NM';
        st.applied = st.cleared = null;
        upd();
      };
    });
    // the laser rows (1.5.0-beta.87): a code 1111-1788 (each digit 1-8 after the first), a start time 0-99 s; kept in the page, written by Apply
    root.querySelectorAll('input[data-lz]').forEach(e => {
      const x = /** @type {HTMLInputElement} */ (e);
      x.onchange = () => {
        const k = x.dataset.lz;
        if (k == 'start') {
          const n = Math.round(+x.value);
          if (x.value !== '' && n >= 0 && n <= 99) ((st.lz.start = n), (st.lz.startK = lzKind()));
          x.value = String(lzStart());
        } else if (codeOk(x.value)) st.lz[k] = +x.value;
        else x.value = String(st.lz[k]);
        save();
        draw(true);
      };
    });
    laseWire(root, upd);
    deadWire(root, upd);
    const an = /** @type {HTMLInputElement|null} */ (root.querySelector('input[data-agmn]'));
    if (an)
      an.onchange = () => {
        const n = +an.value;
        if (Number.isInteger(n) && n >= 1 && n <= 99) wr('FCC_AGM', 'Maverick_AutoPwrWpt', n);
        else an.value = String(deps.G('FCC_AGM', 'Maverick_AutoPwrWpt', ''));
      };
    const bp = root.querySelector('[data-bsppt]');
    if (bp)
      bp.onclick = () => {
        const at = bsXY(),
          nm = bsPptName(),
          a = bsAct();
        if (!at || !nm) return;
        if (a.act == 'write') {
          if (!deps.addPpt) return;
          const r = deps.addPpt({ ...at, name: nm, label: 'Boresight' });
          if (r && r.slot != null && !r.bad) st.bs.slot = r.slot;
          if (r && deps.toast) deps.toast(r.msg, r.bad);
        } else if (deps.pagePpt && deps.pagePpt(st.bs.slot, a.act == 'move' ? at : null)) {
          if (deps.toast)
            deps.toast('PPT ' + a.p.stpt + ' (' + nm + ') ' + (a.act == 'move' ? 'moved.' : 'removed from the DTC.'));
          if (a.act == 'remove') st.bs.slot = null;
        }
        save();
        bsSync(root);
      };
    root.querySelectorAll('input[data-sl]').forEach(inp => {
      inp.oninput = () => {
        const f = inp.dataset.sl,
          x = sliderOf(f);
        own();
        cur()[f] = NM[f] ? Math.round(+inp.value * FT_NM) : isHd(f) ? hTrue(inp.value) : +inp.value;
        if (f == 'egressHeading') cur().egressTurn = 'set';
        oa2Vis();
        const em = root.querySelector(`[data-em="${f}"]`);
        if (em && isSpd(f)) em.innerHTML = spdEm(f);
        else if (em && f == 'zonePos') em.innerHTML = zoneEm();
        else if (em && AGL_F.includes(f))
          root.querySelectorAll(`[data-em="${f}"]`).forEach(e => (e.innerHTML = altEm(inp.value)));
        else if (em) em.textContent = fmt(inp.value, x[3]) + x[2];
        const dd = (f == 'mAlt' || f == 'mRange') && root.querySelector('[data-em="diveDim"]');
        if (dd) {
          const d = Math.round(diveFor(cur().mAlt, cur().mRange) * 10) / 10;
          dd.textContent = d.toFixed(1) + '°';
          dd.closest('.slr').querySelector('input').value = String(d);
        }
        const nb = root.querySelector(`[data-slnum="${f}"]`);
        if (nb) nb.value = inp.value;
        st.applied = st.cleared = null;
        upd();
      };
    });
    root.querySelectorAll('input[data-slnum]').forEach(
      nb =>
        (nb.onchange = () => {
          const f = nb.dataset.slnum,
            [a, b] = lim(f);
          let n = Math.round(+nb.value);
          own();
          if (isNaN(n)) n = hmN(cur()[f]);
          n = Math.min(b, Math.max(a, n));
          nb.value = n;
          cur()[f] = hTrue(n);
          oa2Vis();
          if (f == 'egressHeading') cur().egressTurn = 'set';
          const sl = root.querySelector(`input[data-sl="${f}"]`);
          if (sl) sl.value = n;
          st.applied = st.cleared = null;
          upd();
        })
    );
    root.querySelectorAll('input[data-fz]').forEach(
      inp =>
        (inp.oninput = () => {
          const k = inp.dataset.fz;
          own();
          st.fz[k] = +inp.value;
          root.querySelector(`[data-fzem="${k}"]`).textContent = AZS[k]
            ? azEm(k, st.fz[k])
            : k == 'c2ba'
              ? fmt(st.fz[k]) + ' ft'
              : st.fz[k].toFixed(2) + ' s';
          upd();
        })
    );
    root
      .querySelectorAll('[data-set=fzmode],[data-set=fzprof],[data-set=fzftype],[data-set=fzsub],[data-set=fzimp]')
      .forEach(
        b =>
          (b.onclick = () => {
            own();
            if (b.dataset.set == 'fzmode') st.fz.mode = b.dataset.v;
            else if (b.dataset.set == 'fzftype') st.fz.ftype = b.dataset.v;
            else if (b.dataset.set == 'fzsub') st.fz.sub = b.dataset.v;
            else if (b.dataset.set == 'fzimp') st.fz.imp = b.dataset.v;
            else {
              st.fz.prof = +b.dataset.v;
              fzLoad();
            }
            save();
            draw(false);
          })
      );
    root.querySelectorAll('input[data-mop]').forEach(
      inp =>
        (inp.oninput = () => {
          st.map.op = +inp.value;
          root.querySelector('[data-em=mop]').textContent = inp.value + '%';
          upd();
        })
    );
    wireTabs(root);
    const eb = root.querySelector('[data-edit]');
    if (eb) {
      const lab = () => {
        const o = deps.isEdit && deps.isEdit();
        eb.textContent = 'Edit points: ' + (o ? 'On' : 'Off');
        eb.classList.toggle('on', !!o);
      };
      eb.onclick = () => {
        if (deps.toggleEdit) deps.toggleEdit();
        lab();
        if (mav() && st.bs.mode != 'off' && res && !res.error) paint(); // the boresight point: draggable or not
        if (st.mode == 'strike') skMap(deps.root); // the VRP and OA2: draggable or not
      };
      lab();
    }
    const po = root.querySelector('[data-planonly]');
    if (po) {
      const LAB = ['Map filters', 'No filters', 'Plan', 'Plan + PPT'];
      po.onclick = () => {
        const m = deps.cyclePlan ? deps.cyclePlan() : 0;
        po.textContent = LAB[m];
      };
      po.textContent = LAB[deps.planMode ? deps.planMode() : 0];
    }
    wireTabCard(root);
    const fb = root.querySelector('[data-fit]');
    if (fb)
      fb.onclick = () => {
        fit = true;
        if (st.mode == 'strike') skMap(deps.root);
        else if (res && !res.error && M) drawMap(res);
      };
    root.querySelectorAll('input[data-num]').forEach(
      inp =>
        (inp.onchange = () => {
          const f = inp.dataset.num,
            n = Math.round(+inp.value);
          if (!(n >= 1 && n <= 24)) {
            inp.value = cur()[f];
            return;
          }
          own();
          cur()[f] = n;
          inp.value = n;
          st.applied = st.cleared = null;
          upd();
        })
    );
    root.querySelectorAll('select[data-pick]').forEach(
      s =>
        (s.onchange = () => {
          own();
          if (s.dataset.pick == 'bomb') {
            const was = wpn();
            st.bomb = s.value;
            st.applied = st.cleared = null;
            save();
            draw(was == wpn()); // a Maverick or the gun in or out: the panel changes
            return;
          }
          if (s.dataset.pick == 'bsstpt') {
            st.bs.stpt = +s.value;
            st.applied = st.cleared = null;
            save();
            draw(true);
            return;
          }
          if (s.dataset.pick == 'refpt') {
            st.refPt = s.value;
            st.strike.vipSet = false; // another VIP: the Strike run goes straight from it again (beta.81)
          } else st.tgt = s.value;
          fit = true;
          st.applied = st.cleared = null;
          upd();
        })
    );
  }

  // the DTC changed (a point moved, renumbered, retyped or removed from the map): keep the chosen target / reference on the same point, then redraw
  const sameAt = (o, l) => l.find(x => Math.abs(x.n - o.n) < 1 && Math.abs(x.e - o.e) < 1);
  const remap = (key, oldL, newL) => {
    if (!key || newL.some(x => x.v === key)) return key;
    const o = oldL.find(x => x.v === key),
      m = o && sameAt(o, newL);
    return m ? m.v : key;
  };
  let DRAWN = ''; // the mode of the panel on the page
  function refresh() {
    TW.clear();
    if (st.mode == 'harm' || st.mode == 'tasmo' || st.mode == 'int' || st.mode == 'cas') {
      const p = subOf(st.mode);
      if (p && p.refresh) p.refresh();
      return;
    }
    if (!ctx) return;
    const oldT = ctx.T,
      sig = c => JSON.stringify(c.T.map(x => [x.v, x.label]));
    try {
      const was = sig(ctx),
        t0 = st.tgt,
        same = seen == viewKey();
      ctx = gather();
      st.tgt = remap(st.tgt, oldT, ctx.T);
      if (same && st.tgt !== t0) seen = viewKey(); // the same target with another key (the DTC written): the view stays
      st.refPt = remap(st.refPt, oldT, ctx.T);
      compute();
      if (deps.root.closest('.hide')) return;
      // the panel is drawn again when the targets change, or a Maverick comes in or goes out
      // ... or the mode changed without a tab click (setState: the tests, a mission received; beta.73: the panel of the mode before stayed)
      draw(sig(ctx) === was && !!deps.root.querySelector('input[data-sl=mAlt]') == !!mav() && DRAWN == st.mode);
    } catch (e) {
      /* none */
    }
  }
  // for the tests: what the lethality analysis found and how many lethal circles the map holds
  // Points placed on the Map page go straight into the NAV OFFSETS of the DTC (route steerpoints 1-24, DTC entry): a removed point gives its row back as zeros. The rows are the ones Apply writes for the same points.
  const MROW = {
    oa1: n => 'OA1-' + n,
    oa2: n => 'OA2-' + n,
    vrp: () => 'VRP',
    vrpPup: () => 'VRPPUP',
    vip: () => 'VIP',
    vipPup: () => 'VIPPUP',
  };
  const mapKeys = () => {
    const out = new Set();
    Object.entries(deps.offs.all()).forEach(([n, o]) => Object.keys(o.p || {}).forEach(k => out.add(n + '|' + k)));
    return out;
  };
  let mapPrev = deps.offs ? mapKeys() : new Set();
  function mapWrite() {
    const now = mapKeys(),
      all = deps.offs.all();
    const prev = mapPrev;
    mapPrev = now;
    if (st.src != 'dtc' || !deps.lines().some(l => l.s == 'NAV OFFSETS')) return false;
    let n0 = 0;
    const put = (key, vals) => {
      const o = navRow(deps.G('NAV OFFSETS', key, ''), !key.startsWith('OA')),
        v = vals.join(',');
      if (String(deps.G('NAV OFFSETS', key, '')).replace(/\s+/g, '') === v && exists('NAV OFFSETS', key)) return;
      wr('NAV OFFSETS', key, v);
      n0++;
      return o;
    };
    Object.entries(all).forEach(([ns, o]) => {
      const n = +ns,
        at = o.at,
        p = o.p || {};
      if (!at || n < 1 || n > 24) return;
      const el = (k, key) => {
          const q = navRow(deps.G('NAV OFFSETS', key, ''), !key.startsWith('OA'));
          // 0 ft when the point sits on another one, never a negative elevation
          const hit =
              ['oa1', 'oa2'].includes(k) &&
              [
                at,
                ...Object.entries(p)
                  .filter(([x]) => x != k)
                  .map(([, v]) => v),
              ].some(v => dist(v, p[k]) < 100),
            e = hit ? 0 : p[k].alt !== undefined ? p[k].alt : +q.elev || 0;
          return String(Math.max(0, Math.round(e)));
        },
        rw = (a, b) => offsetRow(a, b);
      ['oa1', 'oa2'].forEach(k => {
        if (!p[k]) return;
        const r = rw(at, p[k]);
        put(MROW[k](n), [String(r.brg), String(r.rng), el(k, MROW[k](n))]);
      });
      [
        ['vrp', at, 'vrp', p.vrp, true],
        ['vrpPup', at, 'vrpPup', p.vrpPup, true],
        ['vip', null, 'vip', p.vip, false],
        ['vipPup', p.vip || at, 'vipPup', p.vipPup, true],
      ].forEach(([k, from, , pos, fromTo]) => {
        if (!pos) return;
        const key = MROW[k](n),
          r = fromTo ? rw(from, pos) : rw(pos, at);
        put(key, [String(n), String(r.brg), String(r.rng), el(k, key)]);
      });
      if (p.vip || p.vipPup) {
        if (deps.G('NAV OFFSETS', 'Modesel', '') !== 'vip') (wr('NAV OFFSETS', 'Modesel', 'vip'), n0++);
      } else if (p.vrp || p.vrpPup) {
        if (deps.G('NAV OFFSETS', 'Modesel', '') !== 'vrp') (wr('NAV OFFSETS', 'Modesel', 'vrp'), n0++);
      }
    });
    prev.forEach(pk => {
      if (now.has(pk)) return;
      const [ns, k] = pk.split('|'),
        key = MROW[k](ns);
      if (exists('NAV OFFSETS', key) && held(key)) (wr('NAV OFFSETS', key, zeroRow(key)), n0++);
    });
    return n0 > 0;
  }
  if (deps.offs)
    deps.offs.onChange(src => {
      let w = false;
      if (src === 'dtc')
        mapPrev = mapKeys(); // the rows of the DTC shown on the map: nothing to write back, the note of Apply stays
      else {
        try {
          w = mapWrite();
        } catch (e) {
          /* none */
        }
        if (w && deps.applied) deps.applied();
        st.applied = st.cleared = null;
      }
      if (!deps.root.closest('.hide') && ctx) {
        try {
          draw(true);
        } catch (e) {
          /* none */
        }
      }
    });
  const lethal = () =>
    res && res.an
      ? {
          env: res.an.env,
          mra: res.an.mra,
          below: res.an.below,
          viol: res.an.viol,
          flags: res.an.flags,
          circles: lethN,
        }
      : null;
  return {
    cardSync,
    go: goMode, // a page of A-G by its mode (1.5.0-beta.90: Pop-up, HADB and TOSS have no tab of their own)
    mode: () => st.mode, // Add all cards of the Kneeboard: the tab to give back
    amode: () => (ATK.includes(st.mode) ? st.mode : ATK.includes(st.amode) ? st.amode : 'popup'), // the attack page last shown
    lethal,
    allCards,
    strikeUsable: skUsable,
    strikeAllCards: skAllCards,
    refresh,
    render: () => {
      if (deps.root.closest('.hide')) return;
      draw(false);
    },
    leave: () => {
      detachMap();
      subLeave(null);
      document.body.classList.remove('onharm');
    },
    setElev: f => {
      deps.elev = f;
      elKey = '';
      // the heights kept were read from the other terrain
      GRH.clear();
      GRL.clear();
      ELP.clear();
      LZH.clear();
      lzhK = '';
      SKTA = '';
      draw(true);
    },
    state: () => st,
    // the A-G block of the ROE of the flight, without drawing the page (a flight chosen: pages.js ST.roeBlocks): the plan of the attack page last shown
    // when it has a target, else its rules with no minimum release yet
    roeNow: () => {
      if (!deps.roeAg) return;
      // the block that Fill datacard wrote for this flight (kept in the mission), else the attack page last shown
      const fk = deps.fkey ? deps.fkey() : null,
        fb = fk != null && st.roeFill && st.roeFill[fk];
      if (fb) return void deps.roeAg(fb, 'mission');
      const m = ATK.includes(st.mode) ? st.mode : ATK.includes(st.amode) ? st.amode : 'popup',
        keep = st.mode;
      try {
        st.mode = m;
        compute(true);
        const ok = res && !res.error && res.an;
        deps.roeAg(agAttack(m, ok ? mraOf(res) : null, deps.night ? !!deps.night() : false), 'mission');
      } catch (e) {
        /* nothing to plan */
      } finally {
        st.mode = keep;
      }
    },
    // AUTO ATTACK of the Map page: the attack of the page now (its mode, its target) as two lines of the DTC, km: {label, path: the IP (the start of
    // the ingress), the PUP, the apex, the release, the target, the end of the egress (6 points at most: the turns of the attack, the smallest go
    // first), vee: the run-in V (a line from the IP side to the target and back, RUNIN_DEG either side of the axis IP -> target)} | {error}
    // Display > Strike of the Map page (1.5.0-beta.80, user): the attack of A-G > Strike for the selected flight, as on the page; false when the
    // flight has no Strike plan (no high drag bomb, no runway) or the runway is still being read (the next drawing has it)
    strikeOverlay: o => {
      try {
        sync();
        if (skBlock()) return false; // null when the flight can have a Strike plan
        skCompute();
        if (!SK || !SK.path) return false;
        if (!o.map._skR) {
          o.map.createPane('skP').style.zIndex = 470;
          o.map._skR = o.L.canvas({ pane: 'skP' });
        }
        skLayersOn(o.L, o.map, o.WL, o.map._skR, false);
        return true;
      } catch (e) {
        return false;
      }
    },
    attackLines: () => {
      const m = ATK.includes(st.mode) ? st.mode : ATK.includes(st.amode) ? st.amode : 'popup',
        keep = st.mode,
        r0 = res,
        c0 = ctx;
      try {
        st.mode = m;
        compute(true);
        const r = res;
        if (!r || r.error)
          return { error: (r && r.error) || 'choose a target on the ' + m.toUpperCase() + ' page first' };
        const D = oa1Plan(r.draw || popupDraw(r, null), r),
          km = p => ({ x: p.e / FT_KM, y: p.n / FT_KM }),
          S = D.segs.filter(z => z[0] != 'ref' && z[1] && z[1].length),
          K = [];
        S.forEach(z => K.push(km(z[1][0])));
        const last = S[S.length - 1][1];
        K.push(km(last[last.length - 1]));
        const P = K.filter((p, i) => !i || Math.hypot(p.x - K[i - 1].x, p.y - K[i - 1].y) > 0.05),
          tri = (a, b, c) => Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
        while (P.length > 6) {
          let k = 1,
            b = Infinity;
          for (let i = 1; i < P.length - 1; i++) {
            const v = tri(P[i - 1], P[i], P[i + 1]);
            if (v < b) {
              b = v;
              k = i;
            }
          }
          P.splice(k, 1);
        }
        const t = km(r.target),
          ip = P[0],
          d = Math.hypot(ip.x - t.x, ip.y - t.y),
          a0 = Math.atan2(ip.x - t.x, ip.y - t.y),
          at = a => ({ x: t.x + Math.sin(a) * d, y: t.y + Math.cos(a) * d }),
          w = (RUNIN_DEG * Math.PI) / 180;
        return { label: m.toUpperCase(), path: P, vee: [at(a0 - w), t, at(a0 + w)] };
      } catch (e) {
        return { error: (e && e.message) || String(e) };
      } finally {
        st.mode = keep; // the page is left as it was
        sync();
        res = r0;
        ctx = c0;
      }
    },
    // the horizontal drawing of an attack page (popup, hadb, toss) on the target steerpoint nearest to a point (x, y km: A-G > HARM > DEAD, its SAM),
    // with the settings of that page, in km: {label, segs [{k, name, col, dash, pts}], marks [{x, y, l, col}]} | {error} | null (no steerpoint within
    // 10 nm). The page is left as it was (its mode, its target, its result)
    planLines: (mode, x, y) => {
      if (!ATK.includes(mode)) return null;
      const keep = { mode: st.mode, tgt: st.tgt },
        r0 = res,
        c0 = ctx;
      try {
        const T = gather().T,
          d = q => Math.hypot(q.e / FT_KM - x, q.n / FT_KM - y) / 1.852,
          b = T.slice().sort((a, c) => d(a) - d(c))[0];
        if (!b || d(b) > 10) return null;
        st.mode = mode;
        st.tgt = b.v;
        compute(true);
        const r = res;
        if (!r || r.error)
          return { label: b.label, error: (r && r.error) || 'no solution with the settings of the page' };
        const D = vrpMark(oa1Plan(r.draw || popupDraw(r, null), r), r),
          km = p => ({ x: p.e / FT_KM, y: p.n / FT_KM });
        return {
          label: b.label,
          segs: D.segs
            .filter(z => z[0] != 'ref' && PH[z[0]])
            .map(([k, pts]) => ({ k, name: PH[k][0], col: PH[k][1], dash: PH[k][2], pts: pts.map(km) })),
          marks: D.marks.map(m => ({ ...km(m[0]), l: m[1], col: m[2] || '#fff' })),
        };
      } catch (e) {
        return { error: (e && e.message) || String(e) };
      } finally {
        st.mode = keep.mode;
        st.tgt = keep.tgt;
        sync();
        res = r0;
        ctx = c0;
      }
    },
    // the point of the DTC nearest to a point (x, y km), within 10 NM: {label, nm} or null; no change (A-G > TASMO asks before it writes one)
    nearTarget: (x, y) => {
      const T = gather().TA,
        d = q => Math.hypot(q.e / FT_KM - x, q.n / FT_KM - y) / 1.852,
        b = T.slice().sort((a, c) => d(a) - d(c))[0];
      return b && d(b) <= 10 ? { label: b.label, nm: d(b) } : null;
    },
    // the point nearest to a point (x, y km; A-G > HARM > DEAD: its SAM, A-G > TASMO: its ship), chosen as the target of the attack pages; null when none
    // is within 10 nm. The points of the entry first; else a point that is not a route steerpoint 1-24 (STPT 90, 99) sets Manual entry (the game loads
    // the offsets only on those)
    aimAt: (x, y) => {
      const G = gather(),
        d = q => Math.hypot(q.e / FT_KM - x, q.n / FT_KM - y) / 1.852,
        near = L => L.slice().sort((a, c) => d(a) - d(c))[0],
        a = near(G.T),
        b = a && d(a) <= 10 ? a : near(G.TA);
      if (!b || d(b) > 10) return null;
      const man = st.src == 'dtc' && !G.T.includes(b);
      if (man) st.src = 'man';
      st.tgt = b.v;
      st.applied = st.cleared = null;
      save();
      return { label: b.label, nm: d(b), man };
    },
    btn,
    clearAll,
    setState: o => {
      if (o && typeof o == 'object') {
        st = take(o, st);
        save();
        refresh();
      }
    },
    // the tests (tools/agrules-test.py): the A-G block, the night and the weather made up
    _test: o => {
      [
        'roeAg',
        'night',
        'wxBase',
        'loadout',
        'gunTable',
        'flightGun',
        'rocketTable',
        'loadKnown',
        'misFit',
        'fplan',
        'mis',
        'addPpt',
        'bombTable',
        'rwyAt',
        'objAt',
        'jtac',
        'seat',
        'threats',
        'combo',
        'codeOf',
        'acName',
        'tgpMask',
        'elev',
      ].forEach(k => o[k] && (deps[k] = o[k]));
      if (o.mis) MIS = undefined;
      if (o.tgpMask) (MASK.clear(), LZH.clear());
      if (o.rwyAt) ((RWY = { key: '', data: null, busy: false }), SKPIC.clear());
      if (o.objAt) ((OBJ = { key: '', data: null, busy: false }), OBJPIC.clear());
      WXB = wxFor = null;
      refresh();
    },
    // A-G > Strike, the cards for the tests: each member's classic and Smart card as PNG data (no Kneeboard, no dialog)
    // the objective under the Impact pattern (tests): its name, the features and their distance from the target (m)
    // the ground under the attack (tests): the points of the line of sight of a Maverick, and the lines
    _gr: () => {
      const g = groundNow(GP);
      return {
        los: GP ? GP.P.filter(p => p.k == 'los').length : 0,
        line: g ? g.line : null,
        losLine: g ? g.los : null,
      };
    },
    _obj: () =>
      OBJ.data && ctx && ctx.t
        ? {
            name: OBJ.data.name,
            feats: OBJ.data.feats.map(f => [
              f.name || f.type || '',
              Math.round(Math.hypot(f.x - ctx.t.e / FT_KM, f.y - ctx.t.n / FT_KM) * 1000),
            ]),
          }
        : null,
    _skCards: async () => {
      if (!SK || !SK.aim) return [];
      const L = (SK.all || [SK]).map(skCardData),
        out = [];
      for (const D of L) {
        await skCardGround(D, (SK.all || [SK])[D.k]);
        D.px = await snapPlan(D);
        const c = document.createElement('canvas');
        c.width = ATC_W;
        c.height = ATC_H;
        drawAtkCard(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), D);
        skInset(c, (SK.all || [SK])[D.k]);
        out.push({ role: D.role, kind: 'std', png: c.toDataURL('image/png') });
      }
      for (const z of await smartCards(L)) out.push({ role: z.name, kind: z.sk, png: z.c.toDataURL('image/png') });
      return out;
    },
    // A-G > Strike for the tests (tools/strike-test.py): the calculation shown
    _sk: () =>
      SK && SK.aim
        ? {
            aims: SK.L.map(q => q.label),
            aim: SK.aim.label,
            hdg: SK.hdg,
            hits: SK.hits,
            off: SK.off,
            checks: SK.checks,
            fragMra: SK.fragMra,
            st: { ...skP(skWho()), ripplePulses: SK.E.ripplePulses, stickSpacing: SK.E.stickSpacing },
            who: skWho(),
            members: (SK.all || [SK]).map(r => ({
              aim: r.aim.label,
              hdg: r.hdg,
              tot: r.tot || 0,
              hits: r.hits,
              via: r.path.via.length,
              final: Math.round(r.path.final),
              oa2: r.path.oa2 ? [Math.round(r.path.oa2.n), Math.round(r.path.oa2.e)] : null,
              esc: ((r.path.segs.find(z => z[0] == 'escape') || [])[1] || []).length,
              egh: r.path.oa2 ? Math.round(brgFt(r.path.relLast, r.path.oa2)) : null,
            })),
            flight: SK.flight || [],
            kept: !SK.auto,
            fallT: SK.fallT,
            fz: { ad1: SK.E.ad1, ad2: SK.E.ad2 },
            pop: { p: st.inp.ripplePulses, sp: st.inp.stickSpacing, toss: st.toss.stickSpacing },
            units: SKU.map(u => u.name),
            runIn: skP(skWho()).runIn,
            eg: { turn: skP(skWho()).egressTurn, hdg: skP(skWho()).egressHeading, range: skP(skWho()).egressRange },
          }
        : { none: true, w: SK && SK.w ? SK.w.name : null },
    // the tests: the VRP or OA2 dropped at q {n, e} (ft) as a drag on the map does
    _skDrag: (k, q) => {
      skCommit();
      if (k == 'vrp') skDragVrp(q);
      else skDragOa2(q);
      save();
      draw(false);
    },
    spec,
    attack,
    apply,
    card: () => st.card,
    // the data of the Attack cards of the Kneeboard (one per role)
    atkCards: () => atkCards(),
    atkSnap: async () => {
      const L = await cardsReady();
      for (const D of L) D.px = await snapPlan(D);
      return L;
    },
    // for the tests: the other group (phases of its drawing) and the deconfliction
    _dead: () =>
      DZ
        ? {
            t: DZ.t,
            ck: DZ.ck,
            code1: DZ.code1,
            code2: DZ.code2,
            r: DZ.E.r / FT_NM,
            ok: DZ.E.ok,
            close: DZ.close,
            cap: DZ.cap,
            turn: [DZ.E.t0, DZ.E.tj, DZ.E.sweep],
            ghost: GHO && GHO.segs.map(z => [z[0], z[1].length]),
          }
        : null,
    _fill: () => fillBlock(),
    _smart: async i => smartCard((await cardsReady())[i || 0].sm), // the A-G block of the ROE that Fill datacard writes
    _lase: () => (LZ ? { ...LZ, g: { ...LZ.g, at: undefined }, code: laseCode(laseFor()), lasing: lasing() } : null),
    _dc: () => ({
      ghost: GHO ? GHO.segs.map(z => [z[0], z[1].map(q => [Math.round(q.n), Math.round(q.e)])]) : null,
      dc: DC,
      sweep: SWEEP,
      level: dcLevel(),
      oa2: res && !res.error && res.oa2 ? [Math.round(res.oa2.n), Math.round(res.oa2.e)] : null,
      sides: GHO && res && !res.error ? sidesOf(res, res.an && res.an.env, otherSide()).map(x => x.trk) : null,
    }),
  };
}
