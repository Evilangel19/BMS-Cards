// @ts-check
// The rules of the A-G pages that the manuals give, and the A-G block of the ROE of the flight. Pure functions, no DOM.
// TO 1F-16CM-34-1-1 BMS: the CCRP release angle 0-45° (a toss is at most 45°), the least release interval of the racks (MAU-12 / TER-9/A 60 ms, SUU-20
// 200 ms); the minimum acceptable release altitude is core/lethal.js. AFMAN 11-2F-16 Vol 3 (April 2026): 6.6 a pop-up is aborted under 350 KCAS (300
// KCAS above 10 000 ft AGL); 6.5 no climbing or diving delivery under a ceiling of 2 000 ft AGL (1 500 ft for a level one); 6.7 the target positively
// identified before the release, at night one more cue than the eyes.
import { kBlock } from './alt.js';
import { roeLines, kft } from './interdiction.js';
import { roeLines as casLines } from './cas.js';
import { TERR_MIN_FT } from './terrclear.js';
import { guidedBlank } from './bombs.js';
import { kcasOf } from './airspeed.js';
import { gunChecks } from './gun.js';
import { rocketChecks } from './rocket.js';
export const POPUP_KCAS = 350,
  POPUP_KCAS_HIGH = 300,
  HIGH_AGL = 10000,
  CEIL_AGL = 2000,
  CEIL_LEVEL_AGL = 1500, // AFMAN 11-2F-16 Vol 3 6.5: a level delivery (as core/rwyatk.js CEIL_LEVEL)
  RACK_MS = 60,
  TOSS_MAX = 45;

// THE CHECKS of an attack: o {mode: 'popup' | 'hadb' | 'toss', v (the inputs and values of the attack: releaseSpeed (TAS), releaseAltitude (ft AGL),
// stickSpacing (ft), ripplePulses), elev (ft MSL of the target) | null, base (the cloud base over the target, ft MSL) | null, ground {line, slider,
// label} | null (the path under the least clearance over the terrain: the line of core/terrclear.js, the slider that raises the path and its name)}
// -> {flags {slider: text} (the sliders turn red), list [text] (the red lines of the page)}
export function agChecks(o) {
  const flags = {},
    list = [],
    v = o.v || {},
    elev = o.elev || 0;
  if (o.mode == 'popup' && v.releaseSpeed) {
    const agl = +v.releaseAltitude || 0,
      lim = agl > HIGH_AGL ? POPUP_KCAS_HIGH : POPUP_KCAS,
      cas = kcasOf(+v.releaseSpeed, agl + elev);
    if (cas < lim) {
      const m = 'Pop-up at ' + Math.round(cas) + ' KCAS: under ' + lim + ' KCAS the attack is aborted.';
      flags.releaseSpeed = m;
      list.push(m);
    }
  }
  // the gun (core/gun.js): the limits of the strafe pass on the sliders of the dive, the open fire and the speed
  if (o.gun && (o.mode == 'popup' || o.mode == 'hadb')) {
    const g = o.rocket
      ? rocketChecks({ dive: v.diveAngle, alt: v.releaseAltitude, tas: v.releaseSpeed })
      : gunChecks({ dive: v.diveAngle, alt: v.releaseAltitude, tas: v.releaseSpeed, elev });
    for (const k of Object.keys(g.flags)) if (!flags[k]) flags[k] = g.flags[k];
    list.push(...g.list);
  }
  const n = +v.ripplePulses || 1,
    sp = +v.stickSpacing || 0;
  if (n > 1 && sp > 0 && v.releaseSpeed) {
    const ms = (sp / (+v.releaseSpeed * 1.68781)) * 1000;
    if (ms < RACK_MS) {
      const m =
        'Spacing ' +
        sp +
        ' ft at ' +
        Math.round(+v.releaseSpeed) +
        ' kt: ' +
        Math.round(ms) +
        ' ms between bombs, under the ' +
        RACK_MS +
        ' ms of the racks.';
      flags.stickSpacing = m;
      list.push(m);
    }
  }
  // Level (1.5.0-beta.91): AFMAN 11-2F-16 Vol 3 6.5, a level delivery needs 1 500 ft AGL of ceiling; a laser bomb needs the target seen by the pod
  // from the release to the impact: a cloud base under the release altitude hides it (the pod does not see through a cloud)
  if (o.mode == 'level' && o.base != null) {
    const b = o.base - elev,
      r = Math.max(0, Math.round(b / 100) * 100);
    if (b < CEIL_LEVEL_AGL)
      list.push('Cloud base ' + r + ' ft AGL over the target: no level delivery under ' + CEIL_LEVEL_AGL + ' ft.');
    else if (o.laser && b < (+v.releaseAltitude || 0)) {
      const m = 'Cloud base ' + r + ' ft AGL, under the release: the pod does not see the target. Lower Release alt.';
      flags.releaseAltitude = m;
      list.push(m);
    }
  } else if (o.base != null) {
    const b = o.base - elev;
    if (b < CEIL_AGL) {
      const m =
        'Cloud base ' +
        Math.max(0, Math.round(b / 100) * 100) +
        ' ft AGL over the target: no climbing or diving delivery under ' +
        CEIL_AGL +
        ' ft.';
      list.push(m);
    }
  }
  // a guided bomb (core/bombs.js): the reasons the JIZ of a JSOW or SDB, or the DLZ of a JDAM, is blanked in the conditions of the release
  if (o.guided) {
    const why = guidedBlank(o.guided.kind, o.guided.s, o.guided.loft);
    if (why.length)
      list.push(
        o.guided.kind == 'wcmd'
          ? 'The kit glide is an estimate and is not measured here: ' + why.join('; ') + '.'
          : (o.guided.kind == 'iam' ? 'JIZ' : 'DLZ') + ' blanked in the cockpit: ' + why.join('; ') + '.'
      );
  }
  // the path under the ground, or less than TERR_MIN_FT over it (1.5.0-beta.29): the line of the cards, then what to change
  if (o.ground && o.ground.line) {
    flags[o.ground.slider || 'ingressAltitude'] = o.ground.line;
    // the line of sight of a Maverick says itself what to change (1.5.0-beta.83)
    if (/hides the target/.test(o.ground.line)) list.push(o.ground.line + '.');
    else
      list.push(
        o.ground.line +
          '. Keep ' +
          TERR_MIN_FT +
          ' ft or more above the ground: raise ' +
          (o.ground.label || 'Ingress alt.') +
          ' or change the Heading.'
      );
  }
  return { flags, list };
}

// THE A-G BLOCK of the ROE (core/roesop.js sel.ag): kind POP-UP | HADB | TOSS | SEAD | DEAD; mra (ft AGL), abort (KCAS), night, ceil (ft AGL).
// No weapon and no tactic: they are on the datacard already (the HARM page, the attack, the stores)
// INT (A-G > Interdiction, 1.4.0-beta.86): the kill box (box: its GARS name, open, floor, ceil ft) and bai (no release on the friendly side of the FLOT)
// CAS (A-G > CAS, 1.5.0-beta.3): the restrictions of the keyhole: the cone of the final attack heading (lo, hi: magnetic, clockwise) and the floor (ft)
const KINDS = ['POP-UP', 'HADB', 'TOSS', 'STRIKE', 'LEVEL', 'SEAD', 'DEAD', 'INT', 'CAS'];
export function cleanAg(b) {
  if (!b || typeof b != 'object' || !KINDS.includes(b.kind)) return null;
  const n = (x, a, c) => Math.max(a, Math.min(c, Math.round(+x || 0)));
  if (b.kind == 'INT')
    return {
      kind: 'INT',
      box: String(b.box || '')
        .replace(/[^0-9A-Z/-]/gi, '')
        .slice(0, 40), // the longest GARS name: four quadrants of four cells ('617LT4/618LT3/617LS2/618LS1')
      open: !!b.open,
      floor: n(b.floor, 0, 60000),
      ceil: n(b.ceil, 0, 60000),
      bai: !!b.bai,
    };
  if (b.kind == 'CAS')
    return {
      kind: 'CAS',
      lo: ((n(b.lo, -720, 720) % 360) + 360) % 360,
      hi: ((n(b.hi, -720, 720) % 360) + 360) % 360,
      floor: n(b.floor, 0, 60000),
    };
  return {
    kind: b.kind,
    mra: b.mra == null ? null : n(b.mra, 0, 60000),
    abort: b.abort == null ? null : n(b.abort, 0, 1000),
    night: !!b.night,
    ceil: b.ceil == null ? null : n(b.ceil, 0, 10000),
    ...(b.kind == 'DEAD' && b.noArm ? { noArm: true } : {}), // bombs and Mavericks only: no rule of the HARM
  };
}
const ft = v => Math.round(v).toLocaleString('en-US').replace(/,/g, ' ');
// THE HARM RULES of a SEAD / DEAD block (1.4.0-beta.58):
// - the emitter identified before a launch: friendly, enemy and neutral radars look alike to an ARM (Multiservice Procedures for Antiradiation Missile
//   Employment in a Joint Environment, July 2002), and the ALIC table of BMS has friendly types too (HAWK 130 / 230 / 430, PATRIOT 693: BMS Training
//   Manual 4.38.2, 12.1); the SEAD form of "PID before the release" (AFMAN 11-2F-16V3 6.7)
// - HAD with PGM 1-2: the HTS options of every SAM of the BMS Training Manual (SEAD / DEAD options, "HTS (PGM 1-2)"); a PGM 5 can miss by several miles
//   (TO 1F-16CMAM-34-1-1 BMS 4.2.5.1.8.2)
// - the calls, Multi-Service Brevity Codes (ATP 1-02.1, 25 April 2025): MAGNUM [system, location] = launch of a friendly ARM; SLAPSHOT [type, bearing] /
//   SNIPER [type, location] = employ an ARM at once against the threat called; ARIZONA = no ARM ordnance left (WINCHESTER = no ordnance at all)
const SEAD_LONG = [
    'Emitter identified before every HARM launch: no shot at a friendly radar type',
    'HAD: PGM 1-2 before a launch',
    'MAGNUM + system + location at every HARM launch',
    'SLAPSHOT / SNIPER calls answered at once',
    'ARIZONA when no HARM is left',
  ],
  SEAD_SHORT = ['EMITTER ID BEF LAUNCH', 'HAD: PGM 1-2', 'MAGNUM CALLS', 'SLAPSHOT ON CALL', 'ARIZONA CALL'];
/** its lines: short (the ROE page, the Smart ROE card) or long (the ROE card) */
export function agLines(b, long) {
  if (!b) return [];
  if (b.kind == 'INT')
    return roeLines({ name: b.box, open: b.open, floor: b.floor, ceil: b.ceil, kind: b.bai ? 'BAI' : 'AI' }, long);
  if (b.kind == 'CAS') return casLines(b, long);
  if (b.kind == 'SEAD') return (long ? SEAD_LONG : SEAD_SHORT).slice();
  if (b.kind == 'DEAD' && b.noArm)
    return long
      ? ['Positive ID of the SAM before the release', 'RIFLE call at every Maverick launch']
      : ['PID BEF RLS', 'RIFLE CALL (MAVERICK)'];
  if (b.kind == 'DEAD')
    return long
      ? [
          'Positive ID of the SAM before the release',
          'HAD: PGM 1-2 before a HARM launch',
          'MAGNUM (HARM) / RIFLE (Maverick) call at every launch',
          'ARIZONA when no HARM is left',
        ]
      : ['PID BEF RLS', 'HAD: PGM 1-2', 'MAGNUM / RIFLE CALLS', 'ARIZONA CALL'];
  return long
    ? [
        ...(b.mra != null ? ['Minimum release altitude ' + ft(b.mra) + ' ft AGL'] : []),
        ...(b.abort ? ['Pop-up aborted under ' + b.abort + ' KCAS'] : []),
        'Positive ID of the target before the release',
        ...(b.night ? ['Night: one more cue than the eyes (radar, TGP, GPS, marks)'] : []),
        ...(b.ceil
          ? [
              (b.kind == 'LEVEL' ? 'No level delivery' : 'No diving or climbing delivery') +
                ' under a ceiling of ' +
                ft(b.ceil) +
                ' ft AGL',
            ]
          : []),
      ]
    : [
        ...(b.mra != null ? ['MIN RLS ' + ft(b.mra) + ' AGL'] : []),
        ...(b.abort ? ['ABORT <' + b.abort + ' KCAS'] : []),
        'PID BEF RLS',
        ...(b.night ? ['NIGHT: +1 CUE'] : []),
        ...(b.ceil ? ['CEILING ' + ft(b.ceil) + ' AGL'] : []),
      ];
}
/** the lines of the datacard box (core/roesop.js roeText): short, joined two by two */
export function agBox(b) {
  if (!b) return [];
  if (b.kind == 'INT')
    return [
      'KB ' + b.box + ' ' + (b.open ? 'OPEN' : 'CLSD') + ' ' + kBlock([b.floor, b.ceil]),
      'PID BEF RLS' + (b.bai ? ' · NO RLS OWN SIDE FLOT' : ''),
    ];
  if (b.kind == 'CAS') {
    const h = d => String(Math.round(d) || 360).padStart(3, '0');
    return ['CLEARED HOT BEF RLS', 'FAH ' + h(b.lo) + '-' + h(b.hi) + ' · ABV ' + kft(b.floor)];
  }
  if (b.kind == 'SEAD') return ['EMITTER ID · HAD PGM 1-2', 'MAGNUM · SLAPSHOT · ARIZONA'];
  if (b.kind == 'DEAD')
    return b.noArm ? ['PID BEF RLS', 'RIFLE (MAVERICK)'] : ['PID BEF RLS · HAD PGM 1-2', 'MAGNUM/RIFLE · ARIZONA'];
  return [
    [b.mra != null ? 'MIN RLS ' + ft(b.mra) + ' AGL' : '', b.abort ? 'ABORT <' + b.abort + 'KCAS' : '']
      .filter(Boolean)
      .join(' · '),
    'PID BEF RLS' + (b.night ? ' · NIGHT +1 CUE' : ''),
  ].filter(Boolean);
}
/** the block of an attack page */
export function agAttack(mode, mra, night) {
  return cleanAg({
    kind:
      mode == 'popup'
        ? 'POP-UP'
        : mode == 'hadb'
          ? 'HADB'
          : mode == 'strike'
            ? 'STRIKE'
            : mode == 'level'
              ? 'LEVEL'
              : 'TOSS',
    mra,
    abort: mode == 'popup' ? POPUP_KCAS : null,
    night,
    // Strike: a level attack, not a diving or climbing delivery (1.5.0-beta.85); Level: the 1 500 ft of a level delivery (AFMAN 6.5, 1.5.0-beta.91)
    ceil: mode == 'strike' ? null : mode == 'level' ? CEIL_LEVEL_AGL : CEIL_AGL,
  });
}
