// The look of the features of an objective seen from above (the plan of Weapons > Target): what each one is, from its name in Falcon4_FCD.xml, its
// size and its drawing. The place and the heading come from the objective files (the door of a shelter faces its heading: checked on the 70 shelters of
// Osan against the taxi paths). The sizes are Estimated from the names: the true ones are only in the 3D models. The length of a bridge
// span is the spacing of the spans in the files (concrete 101 m, steel 110 and 219 m...).

/** [name, kind, length along the heading (m), width (m), height (m, for the shadow), variant] : the first line that fits counts */
const LOOKS = [
  // bridges and dams
  [/bridge.*\.25/i, 'span', 25, 9, 3],
  [/bridge.*\.5/i, 'span', 50, 9, 3],
  [/bridge.*rural/i, 'span', 100, 9, 3],
  [/bridge 1 span long/i, 'span', 183, 15, 6],
  [/bridge 1 /i, 'span', 91, 15, 6],
  [/bridge 2 ramp/i, 'span', 56, 15, 5],
  [/bridge 2 span (long|tower)/i, 'span', 73, 15, 7],
  [/bridge 2 /i, 'span', 98, 15, 6],
  [/bridge \d toll/i, 'span', 20, 40, 5],
  [/bridge \d span pilar/i, 'span', 61, 16, 6],
  [/bridge \d span long/i, 'span', 31, 16, 6],
  [/bridge steel 2/i, 'span', 219, 14, 9, 'truss'],
  [/bridge steel/i, 'span', 110, 13, 8, 'truss'],
  [/banghwa/i, 'span', 195, 24, 9],
  [/bridge.*metal/i, 'span', 100, 13, 7, 'truss'],
  [/bridge|\bspan\b/i, 'span', 101, 14, 5],
  [/^dam\b/i, 'dam', 16, 190, 14],
  // not a building: signs, lights, the parts of the runways (drawn from the point files)
  [/^street light|floodlight|flag|statu|umbrella|billboard|beacon$|leading line|vertical tgt/i, 'pole', 2, 2, 8],
  [/^rk\w\w (ts|rs|ds|s\d) /i, 'skip', 0, 0, 0],
  [/sign\b|arrestor|papi|vasi|\blights?\b|light stands|windsock|sensor|toilet|tow bar|cables/i, 'skip', 0, 0, 0],
  [/runway|\brwy\b|taxiway|highway|run-up/i, 'rwy', 60, 40, 0],
  [/^rng.*crater/i, 'crater', 10, 10, 0],
  [/^rng circular/i, 'ring', 60, 60, 0],
  // flat ground
  [/helipad/i, 'heli', 20, 20, 0],
  [/(pk|parking) area large/i, 'pad', 46, 46, 0],
  [/(pk|parking) area|has floor|loading dock/i, 'pad', 28, 28, 0],
  [/parking lot/i, 'lot', 40, 62, 0],
  [/soccer/i, 'field', 100, 64, 0],
  [/handball/i, 'field', 40, 22, 0],
  [/basketball|tennis/i, 'field', 26, 14, 0],
  [/baseball|ballpark/i, 'ball', 90, 90, 0],
  [/stadium|sport complex/i, 'stad', 200, 150, 14],
  [/tree|^park$/i, 'tree', 14, 60, 6],
  // aircraft shelters and hangars
  [/^has.*\bdd\b/i, 'has', 37, 40, 7, 2],
  [/^has.*small/i, 'has', 24, 15, 5, 1],
  [/^has\b/i, 'has', 37, 21, 7, 1],
  [/ft shelter large|textile/i, 'tent', 25, 19, 6],
  [/ft shelter/i, 'tent', 18, 13, 5],
  [/army tent|tank soft/i, 'tent', 11, 7, 3, 'green'],
  [/hangar large/i, 'hangar', 62, 80, 16],
  [/^(?!undergr).*hangar|hush house|^maint (c-|f-)/i, 'hangar', 40, 48, 11],
  // aircraft, ships
  [/airliner/i, 'acft', 46, 42, 6],
  [/^mig-|^rng (mig|f-|uh)/i, 'acft', 16, 11, 3],
  [/docked sub/i, 'sub', 72, 10, 3],
  [/docked cargo/i, 'ship', 130, 20, 12],
  [/boat|dinghy/i, 'ship', 14, 4, 2],
  // towers, antennas, radars
  [/control tower|old atc/i, 'twr', 12, 12, 26],
  [/watchtower|guard/i, 'hut', 6, 6, 5],
  [/water tower/i, 'wtr', 13, 13, 24],
  [/(coex|doosan|trade tower)/i, 'apt', 40, 46, 60],
  [/(radio|telecom|power|seoul) tower|tower tall|transmitter/i, 'mast', 7, 7, 46],
  [/radar.*dome/i, 'dome', 18, 18, 12],
  [/radar|satcom|antenna|scaffold/i, 'dish', 13, 13, 8],
  [/vortac|vordme/i, 'vor', 30, 30, 4],
  // tanks, silos, columns
  [/spherical/i, 'sphere', 17, 17, 14],
  [/tank huge/i, 'tank', 56, 56, 14],
  [/tank (big|large)/i, 'tank', 38, 38, 13],
  [/tank small/i, 'tank', 12, 12, 8],
  [/fuel tank/i, 'tank', 14, 14, 8],
  [/tank/i, 'tank', 24, 24, 11],
  [/smokestack.*r&w/i, 'stack', 9, 9, 70, 'red'],
  [/smokestack/i, 'stack', 9, 9, 60],
  [/cooling tower large/i, 'cool', 70, 70, 60],
  [/cooling tower/i, 'cool', 36, 36, 30],
  [/silo/i, 'silo', 12, 26, 22],
  [/(cement|chemical|cracking|cap) tower|^towers?$/i, 'col', 12, 14, 30],
  [/gas barrel/i, 'htank', 5, 14, 4],
  // plants
  [/reactor/i, 'react', 46, 46, 34],
  [/transformer|converter|cooling grate/i, 'trafo', 14, 18, 5],
  [/generator|valve|meter|gauge/i, 'equip', 7, 9, 3],
  [/piping/i, 'pipe', 8, 34, 3],
  [/wind turbine large/i, 'turb', 90, 90, 80],
  [/wind turbine/i, 'turb', 40, 40, 40],
  [/crane arch|straddle/i, 'gantry', 26, 60, 26],
  [/truck crane|excavator/i, 'veh', 10, 3, 3],
  [/crane/i, 'crane', 62, 18, 34],
  [/furnace|refining|main plant|power plant|chemical complex/i, 'plant', 48, 70, 22],
  [/turbine building/i, 'saw', 34, 80, 18],
  [/factory|manufacturer|assembly|forge|coal|processor|mixing|grinder|receiving|shipping building/i, 'saw', 36, 58, 13],
  // stores under earth
  [/ammo/i, 'igloo', 22, 26, 4],
  [/bunker/i, 'bunk', 14, 18, 3],
  [/undergr.*(factory|hangar|facil)/i, 'igloo', 34, 44, 5],
  [/undergr/i, 'bunk', 8, 8, 2],
  // port
  [/dock|pier/i, 'dock', 24, 120, 2],
  [/containers line/i, 'cont', 13, 66, 5, 20],
  [/containers (\d)/i, 'cont', 12.5, 12, 4, 0],
  [/containers/i, 'cont', 13, 40, 5, 12],
  [/container \d+/i, 'cont', 12.2, 2.6, 3, 1],
  // walls: a U round a parking place, or a straight one
  [/(wall|barrier) .*\bu/i, 'uwall', 20, 24, 4],
  [/fence x8/i, 'wall', 0.6, 64, 2],
  [/fence x4/i, 'wall', 0.6, 32, 2],
  [/fence/i, 'wall', 0.6, 14, 2],
  [/wall|barrier/i, 'wall', 1.6, 26, 4],
  // vehicles and small gear
  [/^(cars|trucks) (\d)/i, 'cars', 5, 12, 1.6],
  [/bus\b/i, 'veh', 11, 3, 3],
  [/truck|kraz|trailer|loader|ambulance/i, 'veh', 9, 3, 3],
  [
    /uaz|tractor|towing|forklift|gse|cart|lifter|boarding|fire ext|baggage|pallet|crate|dummy|tire|barrels|engine|ladder|weapon/i,
    'veh',
    4.5,
    2.2,
    1.5,
  ],
  // buildings
  [/church/i, 'church', 28, 14, 14],
  [/temple|shrine|pagoda/i, 'hip', 16, 20, 9],
  [/construction/i, 'site', 34, 44, 16],
  [/^house$|^entry|^guardhouse/i, 'house', 9, 12, 5],
  [/barn/i, 'gable', 13, 22, 7],
  [/barracks/i, 'gable', 13, 42, 7],
  [/dormitory/i, 'flat', 15, 52, 12],
  [/apartment.*\bl\d/i, 'apt', 13, 56, 42],
  [/apartment.*\bm\d/i, 'apt', 13, 38, 34],
  [/apartment.*\bs\d/i, 'apt', 13, 24, 26],
  [/apartment/i, 'apt', 13, 32, 28],
  [/hotel/i, 'apt', 18, 30, 34],
  [/hospital|telecom rok|city hall|station$/i, 'flat', 26, 54, 18],
  [/shopping|trade|gymnasium|training/i, 'flat', 44, 66, 14],
  [/terminal/i, 'flat', 44, 120, 14],
  [/office|building s|building rok/i, 'flat', 17, 34, 18],
  [/warehouse/i, 'gable', 26, 60, 9, 'rib'],
  [/depot dual/i, 'gable', 40, 44, 9, 'two'],
  [/depot (complex|hangar|medium)|fuel depot/i, 'gable', 30, 44, 9, 'rib'],
  [/depot|shed|garr?age|workshop|store|storage|maintenance|abandoned/i, 'gable', 16, 26, 6, 'rib'],
  [/laborator|technical|wing\/squad|admin|conference|control center/i, 'flat', 16, 40, 10],
  [/shop|gaz station/i, 'flat', 13, 18, 6],
];
const CACHE = new Map();
/** the look of a feature from its name: {k, l, w, h, v} */
export function featLook(name) {
  const n = String(name || '');
  let r = CACHE.get(n);
  if (!r) {
    const q = LOOKS.find(x => x[0].test(n));
    r = q ? { k: q[1], l: q[2], w: q[3], h: q[4], v: q[5] } : { k: 'flat', l: 16, w: 28, h: 9, v: undefined };
    const c = n.match(/^(?:cars|trucks|containers) (\d)/i); // the number of them in a group
    if (c) {
      r.v = +c[1];
      r.w = +c[1] * (r.k == 'cont' ? 3 : 3.1);
    }
    CACHE.set(n, r);
  }
  return r;
}
/** drawn under the others: the flat ones first */
const LOW = new Set(['pad', 'lot', 'heli', 'field', 'ball', 'ring', 'crater', 'dock', 'tree']);
export const lookOrder = f => {
  const k = featLook(f.name);
  return LOW.has(k.k) ? 0 : 1 + Math.min(0.9, k.h / 100);
};

const ROOFS = ['#cdc8ba', '#c2bbab', '#d6d2c6', '#b8b3a6', '#c9bfae'],
  TILES = ['#a5816b', '#9a7463', '#8d8478', '#b08f78', '#84888c'],
  BOXES = ['#a4553f', '#4f6f8c', '#c9c4b6', '#6f7f58', '#b98a3c'];
/**
 * One feature from above, at the origin of g turned to its heading (up = its heading). m: px a metre; ang: its angle on the picture (for the shadow, that
 * always goes the same way); seed: a number that changes its tones; o.edge: an outline (on a map or a photograph)
 * @param {CanvasRenderingContext2D} g @param {{name:string, st?:number}} f
 */
export function drawLook(g, f, m, ang, seed = 0, o = {}) {
  const K = featLook(f.name),
    k = K.k;
  if (k == 'skip' || k == 'rwy') return;
  const mn = o.min || 1,
    small = K.l < 7 && K.w < 13,
    lim = small ? 1.6 : k == 'wall' || k == 'uwall' ? 1 : 5 * mn,
    L = Math.max(lim, (o.len || K.l) * m),
    W = Math.max(k == 'wall' ? 4 : lim, K.w * m),
    M = Math.max(m, L / (o.len || K.l) / 1.6), // the scale of the details, on a symbol made bigger to be seen
    dead = f.st == 2,
    ca = Math.cos(-ang),
    sa = Math.sin(-ang),
    // the shadow goes to the lower right of the picture
    sh = h => [(0.38 * h * ca - 0.31 * h * sa) * M, (0.38 * h * sa + 0.31 * h * ca) * M],
    lw = q => Math.max(0.6, q * M),
    R = (x, y, w, h, c) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    },
    ln = (c, w, ...p) => {
      g.strokeStyle = c;
      g.lineWidth = lw(w);
      g.beginPath();
      for (let i = 0; i < p.length; i += 4) {
        g.moveTo(p[i], p[i + 1]);
        g.lineTo(p[i + 2], p[i + 3]);
      }
      g.stroke();
    },
    disc = (x, y, r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    },
    // the shadow of a shape of height h: the shape moved along it, one fill
    cast = (p, h) => {
      const s = new Path2D(),
        [dx, dy] = sh(dead ? h * 0.25 : h),
        n = Math.max(2, Math.min(14, Math.ceil(Math.hypot(dx, dy) / 4)));
      for (let i = 0; i <= n; i++) s.addPath(p, new DOMMatrix([1, 0, 0, 1, (dx * i) / n, (dy * i) / n]));
      g.fillStyle = 'rgba(12,14,10,.55)';
      g.fill(s);
      if (o.edge) {
        g.strokeStyle = o.edge;
        g.lineWidth = 2.4;
        g.stroke(p);
      }
    },
    rect = (x, y, w, h) => {
      const p = new Path2D();
      p.rect(x, y, w, h);
      return p;
    },
    round = r => {
      const p = new Path2D();
      p.arc(0, 0, r, 0, 7);
      return p;
    },
    box = (h = K.h) => cast(rect(-W / 2, -L / 2, W, L), h),
    roof = ROOFS[seed % ROOFS.length];
  // a gable roof with its ridge along the long side
  const gable = (x, y, w, h, a, b, rib) => {
    if (w >= h) {
      R(x, y, w, h / 2, a);
      R(x, y + h / 2, w, h / 2, b);
      ln('rgba(255,255,255,.5)', 0.5, x, y + h / 2, x + w, y + h / 2);
    } else {
      R(x, y, w / 2, h, a);
      R(x + w / 2, y, w / 2, h, b);
      ln('rgba(255,255,255,.5)', 0.5, x + w / 2, y, x + w / 2, y + h);
    }
    if (rib && M > 0.35) {
      const p = [];
      if (w >= h) for (let q = x + 5 * M; q < x + w; q += 5 * M) p.push(q, y, q, y + h);
      else for (let q = y + 5 * M; q < y + h; q += 5 * M) p.push(x, q, x + w, q);
      ln('rgba(60,56,48,.25)', 0.4, ...p);
    }
  };
  switch (k) {
    case 'span': {
      box(K.h);
      R(-W / 2, -L / 2, W, L, '#8f8c84');
      ln('#c8c4b8', 0.9, -W / 2, -L / 2, -W / 2, L / 2, W / 2, -L / 2, W / 2, L / 2);
      if (K.v == 'truss') {
        const p = [];
        for (let y = -L / 2; y < L / 2 - 1; y += Math.max(4, 10 * M)) {
          const e = Math.min(L / 2, y + Math.max(4, 10 * M));
          p.push(-W / 2, y, W / 2, e, W / 2, y, -W / 2, e);
        }
        ln(/red/i.test(f.name) ? '#a8604e' : '#d5d2c8', 0.7, ...p);
      } else {
        g.setLineDash([4 * M + 2, 4 * M + 2]);
        ln('rgba(240,238,228,.8)', 0.35, 0, -L / 2, 0, L / 2);
        g.setLineDash([]);
      }
      break;
    }
    case 'dam':
      box();
      R(-W / 2, -L / 2, W, L, '#b9b6ac');
      R(-W / 2, -L / 2, W, L * 0.3, '#8f8c84');
      break;
    case 'pole':
      cast(round(Math.max(0.8, 0.5 * m)), K.h);
      disc(0, 0, Math.max(1.3, 0.9 * m), '#e8e5da');
      break;
    case 'crater':
      disc(0, 0, W / 2, '#4a4337');
      disc(-W * 0.06, -W * 0.06, W * 0.3, '#2e2a22');
      break;
    case 'ring':
      g.strokeStyle = '#e8e5da';
      for (const q of [0.5, 0.33, 0.16]) {
        g.lineWidth = lw(1.6);
        g.beginPath();
        g.arc(0, 0, W * q, 0, 7);
        g.stroke();
      }
      break;
    case 'heli':
      R(-W / 2, -L / 2, W, L, '#8a877e');
      g.strokeStyle = '#f0eee2';
      g.lineWidth = lw(0.7);
      g.beginPath();
      g.arc(0, 0, W * 0.4, 0, 7);
      g.stroke();
      ln(
        '#f0eee2',
        0.9,
        -W * 0.13,
        -L * 0.2,
        -W * 0.13,
        L * 0.2,
        W * 0.13,
        -L * 0.2,
        W * 0.13,
        L * 0.2,
        -W * 0.13,
        0,
        W * 0.13,
        0
      );
      break;
    case 'pad': {
      R(-W / 2, -L / 2, W, L, '#98958b');
      const p = [];
      if (M > 0.3)
        for (let q = -0.25; q <= 0.26; q += 0.25) p.push(-W / 2, q * L, W / 2, q * L, q * W, -L / 2, q * W, L / 2);
      if (p.length) ln('rgba(60,58,50,.3)', 0.3, ...p);
      break;
    }
    case 'lot': {
      R(-W / 2, -L / 2, W, L, '#6c6b66');
      const p = [];
      for (const y of [-0.46, 0.04])
        for (let x = -W / 2 + 3 * M; x < W / 2 - 2 * M; x += 3 * M) p.push(x, y * L, x, y * L + 5 * M);
      if (M > 0.5) ln('rgba(235,233,222,.6)', 0.2, ...p);
      if (M > 0.4)
        for (let i = 0; i < 14; i++) {
          const s = (seed * 7 + i * 13) % 97;
          R(-W / 2 + 3.6 * M + (s % 18) * 3 * M, (i % 2 ? 0.05 : -0.45) * L, 1.9 * M, 4.3 * M, BOXES[s % 5]);
        }
      break;
    }
    case 'field':
      R(-W / 2, -L / 2, W, L, K.l > 30 ? '#5f8a4a' : '#7b6a55');
      g.strokeStyle = 'rgba(245,245,235,.8)';
      g.lineWidth = lw(0.4);
      g.strokeRect(-W * 0.46, -L * 0.46, W * 0.92, L * 0.92);
      ln('rgba(245,245,235,.8)', 0.4, -W * 0.46, 0, W * 0.46, 0);
      g.beginPath();
      g.arc(0, 0, W * 0.13, 0, 7);
      g.stroke();
      break;
    case 'ball':
      g.fillStyle = '#5f8a4a';
      g.beginPath();
      g.moveTo(0, L / 2);
      g.arc(0, L / 2, L, -Math.PI * 0.75, -Math.PI * 0.25);
      g.fill();
      g.fillStyle = '#a58a63';
      g.beginPath();
      g.moveTo(0, L / 2);
      g.arc(0, L / 2, L * 0.36, -Math.PI * 0.75, -Math.PI * 0.25);
      g.fill();
      break;
    case 'stad': {
      const p = new Path2D();
      p.ellipse(0, 0, W / 2, L / 2, 0, 0, 7);
      cast(p, K.h);
      g.fillStyle = '#cfcbbf';
      g.fill(p);
      g.fillStyle = '#9c5b45';
      g.beginPath();
      g.ellipse(0, 0, W * 0.34, L * 0.36, 0, 0, 7);
      g.fill();
      g.fillStyle = '#5f8a4a';
      g.beginPath();
      g.ellipse(0, 0, W * 0.27, L * 0.29, 0, 0, 7);
      g.fill();
      break;
    }
    case 'tree':
      for (let i = 0; i < 9; i++) {
        const x = -W / 2 + ((i + 0.5) * W) / 9,
          y = (((seed + i * 5) % 7) / 7 - 0.5) * L * 0.6,
          r = Math.max(2, 3.4 * m);
        disc(x + r * 0.5, y + r * 0.5, r, 'rgba(20,30,16,.35)');
        disc(x, y, r, i % 2 ? '#3d5a2c' : '#47663a');
      }
      break;
    case 'has': {
      const n = K.v,
        w = W / n;
      R(-W / 2 - 1.5 * M, -L / 2 - 10 * M, W + 3 * M, 11 * M, '#8e8a80');
      box();
      for (let i = 0; i < n; i++) {
        const x = -W / 2 + i * w,
          q = g.createLinearGradient(x, 0, x + w, 0);
        q.addColorStop(0, '#8b887c');
        q.addColorStop(0.42, '#e2ded0');
        q.addColorStop(1, '#736f65');
        g.fillStyle = q;
        g.fillRect(x, -L / 2, w, L);
        const p = [];
        for (let j = 1; j < 5; j++) p.push(x, -L / 2 + (j * L) / 5, x + w, -L / 2 + (j * L) / 5);
        ln('rgba(60,58,50,.45)', 0.4, ...p);
        R(x + w * 0.1, -L / 2 - 0.8 * M, w * 0.8, 2.6 * M, /clos/i.test(f.name) ? '#7d7a70' : '#24221d');
      }
      break;
    }
    case 'tent':
      box();
      if (K.v == 'green') gable(-W / 2, -L / 2, W, L, '#7c8560', '#5e6748');
      else gable(-W / 2, -L / 2, W, L, '#b3ae97', '#918c77', true);
      break;
    case 'hangar':
      box();
      R(-W * 0.42, -L / 2 - 1.2 * M, W * 0.84, 3 * M, /open/i.test(f.name) ? '#24221d' : '#5d5a52');
      gable(
        -W / 2,
        -L / 2,
        W,
        L,
        /blue/i.test(f.name)
          ? '#8ba0b0'
          : /green/i.test(f.name)
            ? '#8c9a7c'
            : /red/i.test(f.name)
              ? '#b0887a'
              : '#dad6c9',
        /blue/i.test(f.name)
          ? '#6c8191'
          : /green/i.test(f.name)
            ? '#6d7b5e'
            : /red/i.test(f.name)
              ? '#8e6a5e'
              : '#a6a296',
        true
      );
      break;
    case 'gable':
    case 'house': {
      const t = k == 'house' || K.l < 14 ? TILES[seed % TILES.length] : roof;
      box();
      const dark = '#0002';
      if (K.v == 'two') {
        gable(-W / 2, -L / 2, W, L / 2, t, t, true);
        gable(-W / 2, 0, W, L / 2, t, t, true);
        R(-W / 2, -L / 4, W, L / 4, dark);
        R(-W / 2, L / 4, W, L / 4, dark);
      } else {
        gable(-W / 2, -L / 2, W, L, t, t, K.v == 'rib');
        R(-W / 2, 0, W, L / 2, 'rgba(0,0,0,.2)');
      }
      break;
    }
    case 'hip': {
      box();
      const c = ['#8a8d8c', '#757877', '#646766', '#7e8180'],
        p = [
          [-W / 2, -L / 2],
          [W / 2, -L / 2],
          [W / 2, L / 2],
          [-W / 2, L / 2],
        ];
      p.forEach((a, i) => {
        const b = p[(i + 1) % 4];
        g.fillStyle = c[i];
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
        g.fill();
      });
      break;
    }
    case 'church':
      box();
      gable(-W / 2, -L / 2, W, L, '#9a7463', '#7f5d4e');
      gable(-W * 0.9, -L * 0.18, W * 1.8, L * 0.26, '#a5816b', '#86654f');
      R(-W * 0.2, L * 0.36, W * 0.4, W * 0.4, '#e4e0d4');
      break;
    case 'apt':
    case 'flat': {
      box();
      R(-W / 2, -L / 2, W, L, roof);
      g.strokeStyle = 'rgba(245,243,234,.8)';
      g.lineWidth = lw(0.8);
      g.strokeRect(-W / 2, -L / 2, W, L);
      if (M > 0.35) {
        // the plant on the roof: lift houses on a block of flats, boxes on the others
        const n = k == 'apt' ? Math.max(1, Math.round(K.w / 20)) : 3;
        for (let i = 0; i < n; i++) {
          const x = -W / 2 + ((i + 0.5) * W) / n - 2.5 * M,
            y = k == 'apt' ? -2 * M : ((((seed + i * 3) % 5) - 2) / 9) * L - 1.5 * M;
          R(x + M, y + M, 5 * M, 4 * M, 'rgba(30,28,22,.45)');
          R(x, y, 5 * M, 4 * M, '#a5a195');
        }
      }
      break;
    }
    case 'saw': {
      box();
      const n = Math.max(3, Math.round(K.w / 10));
      for (let i = 0; i < n; i++) {
        const x = -W / 2 + (i * W) / n,
          w = W / n;
        R(x, -L / 2, w * 0.68, L, '#bdb8ab');
        R(x + w * 0.68, -L / 2, w * 0.32, L, '#77807f');
      }
      break;
    }
    case 'plant': {
      box(K.h * 0.6);
      R(-W / 2, -L / 2, W, L, '#aaa69a');
      const p = rect(-W * 0.46, -L * 0.42, W * 0.44, L * 0.6);
      cast(p, K.h);
      g.fillStyle = '#d2cec1';
      g.fill(p);
      gable(W * 0.06, -L * 0.42, W * 0.38, L * 0.84, '#c0bbae', '#9b9789', true);
      for (let i = 0; i < 3; i++) disc(-W * 0.38 + i * W * 0.14, L * 0.34, Math.max(1.4, 3 * M), '#dedbd0');
      break;
    }
    case 'react': {
      R(-W / 2, -L / 2, W, L, '#aaa69a');
      const r = W * 0.36;
      cast(round(r), K.h);
      const q = g.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.05, 0, 0, r);
      q.addColorStop(0, '#fbfaf4');
      q.addColorStop(1, '#8d8a80');
      disc(0, 0, r, /** @type {any} */ (q));
      break;
    }
    case 'sphere':
    case 'dome': {
      const r = W / 2;
      cast(round(r), K.h);
      const q = g.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.05, 0, 0, r);
      q.addColorStop(0, '#ffffff');
      q.addColorStop(0.6, '#d6d3c8');
      q.addColorStop(1, '#8b887e');
      disc(0, 0, r, /** @type {any} */ (q));
      break;
    }
    case 'tank': {
      const r = W / 2;
      if (K.l > 20) {
        // the bund round a big tank
        g.strokeStyle = 'rgba(150,144,126,.7)';
        g.lineWidth = lw(1);
        g.strokeRect(-r * 1.35, -r * 1.35, r * 2.7, r * 2.7);
      }
      cast(round(r), K.h);
      disc(0, 0, r, '#dedbd0');
      g.strokeStyle = '#8f8c82';
      g.lineWidth = lw(0.6);
      g.beginPath();
      g.arc(0, 0, r * 0.97, 0, 7);
      g.stroke();
      if (M > 0.3) {
        g.beginPath();
        g.arc(0, 0, r * 0.55, 0, 7);
        g.stroke();
        disc(0, 0, r * 0.12, '#9c998e');
      }
      break;
    }
    case 'htank':
      box();
      R(-W / 2, -L / 2, W, L * 0.35, '#c9c5b9');
      R(-W / 2, -L / 2 + L * 0.35, W, L * 0.3, '#efece2');
      R(-W / 2, -L / 2 + L * 0.65, W, L * 0.35, '#96938a');
      break;
    case 'silo':
    case 'col': {
      const n = k == 'silo' ? 3 : 2,
        r = Math.max(1.6, W / n / 2.1);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * r * 2.1,
          y = k == 'col' ? (i % 2 ? 1 : -1) * r * 0.6 : 0,
          p = new Path2D();
        p.arc(x, y, r, 0, 7);
        cast(p, K.h);
        disc(x, y, r, '#d9d5c9');
        disc(x - r * 0.15, y - r * 0.15, r * 0.45, '#f2f0e6');
      }
      break;
    }
    case 'stack': {
      const r = Math.max(2, W / 2);
      cast(round(r * 0.8), K.h);
      disc(0, 0, r, K.v == 'red' ? '#b5553f' : '#d0ccc0');
      disc(0, 0, r * 0.6, K.v == 'red' ? '#e9e6db' : '#a19d92');
      disc(0, 0, r * 0.42, '#1f1d18');
      break;
    }
    case 'cool': {
      const r = W / 2;
      cast(round(r * 0.9), K.h * 0.8);
      const q = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.4, 0, 0, r);
      q.addColorStop(0, '#e6e3d8');
      q.addColorStop(1, '#a19e93');
      disc(0, 0, r, /** @type {any} */ (q));
      disc(0, 0, r * 0.66, '#3b3932');
      disc(r * 0.1, r * 0.1, r * 0.5, '#57544b');
      break;
    }
    case 'trafo': {
      R(-W * 0.62, -L * 0.62, W * 1.24, L * 1.24, '#8e8a7c');
      for (let i = 0; i < 3; i++) {
        const p = rect(-W * 0.46 + i * W * 0.33, -L * 0.36, W * 0.24, L * 0.6);
        cast(p, K.h);
        g.fillStyle = '#6f746f';
        g.fill(p);
      }
      ln('#cfccc0', 0.4, -W * 0.5, -L * 0.45, W * 0.5, -L * 0.45);
      break;
    }
    case 'equip':
      box();
      R(-W / 2, -L / 2, W, L, '#9b988d');
      R(-W * 0.3, -L * 0.3, W * 0.36, L * 0.6, '#6f6c63');
      break;
    case 'pipe':
      for (let i = 0; i < 4; i++) {
        const y = -L / 2 + ((i + 0.5) * L) / 4;
        ln('rgba(12,14,10,.45)', 1, -W / 2 + M, y + M, W / 2 + M, y + M);
        ln('#cfcbbf', 0.9, -W / 2, y, W / 2, y);
      }
      break;
    case 'turb': {
      const r = W / 2,
        b = [0, 1, 2].map(i => (seed % 7) * 0.3 + (i * Math.PI * 2) / 3),
        p = new Path2D();
      p.arc(0, 0, Math.max(1, 1.6 * M), 0, 7);
      cast(p, K.h);
      ln('#f2f0e6', 1.5, ...b.flatMap(a => [0, 0, r * Math.cos(a), r * Math.sin(a)]));
      disc(0, 0, Math.max(1.5, 2.4 * M), '#f7f5ec');
      break;
    }
    case 'crane':
    case 'gantry': {
      const c = /red/i.test(f.name)
        ? '#b5553f'
        : /yellow/i.test(f.name)
          ? '#c9a23a'
          : /blue/i.test(f.name)
            ? '#5f7f9c'
            : '#c9c5b9';
      const p = k == 'crane' ? rect(-W * 0.12, -L / 2, W * 0.24, L) : rect(-W / 2, -L * 0.12, W, L * 0.24);
      cast(p, K.h * 0.6);
      if (k == 'crane') {
        ln(
          c,
          1.6,
          -W / 2,
          L * 0.02,
          W / 2,
          L * 0.02,
          -W / 2,
          L * 0.36,
          W / 2,
          L * 0.36,
          -W / 2,
          L * 0.02,
          -W / 2,
          L * 0.36,
          W / 2,
          L * 0.02,
          W / 2,
          L * 0.36
        );
        ln(c, 1.2, -W * 0.12, -L / 2, -W * 0.12, L / 2, W * 0.12, -L / 2, W * 0.12, L / 2);
        R(-W * 0.2, L * 0.1, W * 0.4, L * 0.1, '#e4e0d4');
      } else {
        ln(c, 1.6, -W / 2, -L * 0.12, W / 2, -L * 0.12, -W / 2, L * 0.12, W / 2, L * 0.12);
        ln(c, 2, -W * 0.4, -L / 2, -W * 0.4, L / 2, W * 0.4, -L / 2, W * 0.4, L / 2);
      }
      break;
    }
    case 'igloo':
    case 'bunk': {
      const p = new Path2D();
      p.ellipse(0, 0, W * 0.62, L * 0.62, 0, 0, 7);
      cast(p, K.h);
      g.fillStyle = k == 'igloo' ? '#66724f' : '#7d7a69';
      g.fill(p);
      g.fillStyle = k == 'igloo' ? '#83906a' : '#a29f8e';
      g.beginPath();
      g.ellipse(-W * 0.08, -L * 0.06, W * 0.36, L * 0.38, 0, 0, 7);
      g.fill();
      R(-W * 0.2, -L * 0.64, W * 0.4, L * 0.16, '#d2cec1');
      R(-W * 0.09, -L * 0.64, W * 0.18, L * 0.08, '#2b2923');
      break;
    }
    case 'dock':
      box();
      R(-W / 2, -L / 2, W, L, '#a19e94');
      ln('#d8d5ca', 1, -W / 2, -L / 2, W / 2, -L / 2);
      if (M > 0.3) {
        const p = [];
        for (let x = -W / 2 + 10 * M; x < W / 2; x += 10 * M) p.push(x, -L / 2, x, L / 2);
        ln('rgba(60,58,50,.25)', 0.3, ...p);
      }
      break;
    case 'cont': {
      const n = K.v || 1,
        w = W / n;
      box();
      for (let i = 0; i < n; i++)
        R(
          -W / 2 + i * w + 0.15 * M,
          -L / 2,
          Math.max(1, w - 0.3 * M),
          L,
          n > 1
            ? BOXES[(seed + i * 3) % 5]
            : /blue/i.test(f.name)
              ? BOXES[1]
              : /green/i.test(f.name)
                ? BOXES[3]
                : /red/i.test(f.name)
                  ? BOXES[0]
                  : BOXES[2]
        );
      break;
    }
    case 'wall':
      box();
      R(-W / 2, -L / 2, W, L, '#c6c1b2');
      break;
    case 'uwall': {
      const t = Math.max(1, 1.6 * M),
        p = new Path2D();
      p.rect(-W / 2, L / 2 - t, W, t);
      p.rect(-W / 2, -L / 2, t, L);
      p.rect(W / 2 - t, -L / 2, t, L);
      cast(p, K.h);
      g.fillStyle = '#c6c1b2';
      g.fill(p);
      break;
    }
    case 'cars': {
      const n = K.v || 4;
      for (let i = 0; i < n; i++) {
        const x = -W / 2 + ((i + 0.2) * W) / n,
          w = Math.max(1, (W / n) * 0.62);
        R(x + 0.6 * M, -L / 2 + 0.6 * M, w, L, 'rgba(12,14,10,.5)');
        R(x, -L / 2, w, L, BOXES[(seed + i * 2) % 5]);
      }
      break;
    }
    case 'veh':
      box();
      R(-W / 2, -L / 2, W, L, /red|fire/i.test(f.name) ? '#a4553f' : /yellow/i.test(f.name) ? '#c9a23a' : '#8d8f78');
      if (L > 8) R(-W / 2, -L / 2, W, L * 0.28, '#c9c5b9');
      break;
    case 'acft': {
      const p = new Path2D(
        'M0-.5L.05-.3L.07-.1L.5.16V.24L.08.2L.06.36L.2.46V.5H-.2V.46L-.06.36L-.08.2L-.5.24V.16L-.07-.1L-.05-.3Z'
      );
      const q = new Path2D();
      q.addPath(p, new DOMMatrix([W, 0, 0, L, 0, 0]));
      cast(q, K.h);
      g.fillStyle = '#c9ccc9';
      g.fill(q);
      break;
    }
    case 'ship':
    case 'sub': {
      const p = new Path2D();
      p.moveTo(0, -L / 2);
      p.quadraticCurveTo(W * 0.5, -L * 0.38, W / 2, -L * 0.22);
      p.lineTo(W * 0.44, L / 2);
      p.lineTo(-W * 0.44, L / 2);
      p.lineTo(-W / 2, -L * 0.22);
      p.quadraticCurveTo(-W * 0.5, -L * 0.38, 0, -L / 2);
      cast(p, K.h);
      g.fillStyle = k == 'sub' ? '#3d4143' : /red/i.test(f.name) ? '#96523f' : '#5a5f61';
      g.fill(p);
      if (k == 'sub') R(-W * 0.18, -L * 0.12, W * 0.36, L * 0.14, '#5b6062');
      else if (K.l > 30) {
        for (let i = 0; i < 4; i++) R(-W * 0.34, -L * 0.3 + i * L * 0.15, W * 0.68, L * 0.12, '#8f8c80');
        R(-W * 0.4, L * 0.33, W * 0.8, L * 0.12, '#e4e1d6');
      }
      break;
    }
    case 'twr': {
      const p = new Path2D(),
        r = W / 2;
      for (let i = 0; i < 8; i++) p.lineTo(r * Math.cos(i * 0.7854 + 0.39), r * Math.sin(i * 0.7854 + 0.39));
      p.closePath();
      cast(p, K.h);
      g.fillStyle = '#e9e6db';
      g.fill(p);
      disc(0, 0, r * 0.7, '#3d5560');
      disc(0, 0, r * 0.42, '#dcd8cc');
      break;
    }
    case 'hut':
      box();
      R(-W / 2, -L / 2, W, L, '#cbc7ba');
      break;
    case 'wtr': {
      const r = W / 2;
      cast(round(r * 0.8), K.h);
      disc(0, 0, r, '#c2cbd0');
      disc(-r * 0.2, -r * 0.2, r * 0.5, '#e6ecef');
      break;
    }
    case 'mast': {
      const r = Math.max(2, W / 2);
      cast(round(Math.max(0.7, 0.8 * m)), K.h);
      g.strokeStyle = /r&w|red/i.test(f.name) ? '#c8604a' : '#e4e1d6';
      g.lineWidth = lw(0.7);
      g.strokeRect(-r * 0.6, -r * 0.6, r * 1.2, r * 1.2);
      ln(
        /** @type {string} */ (g.strokeStyle),
        0.7,
        -r * 0.6,
        -r * 0.6,
        r * 0.6,
        r * 0.6,
        r * 0.6,
        -r * 0.6,
        -r * 0.6,
        r * 0.6
      );
      break;
    }
    case 'dish':
      box(K.h * 0.5);
      R(-W * 0.3, -L * 0.3, W * 0.6, L * 0.6, '#aeaa9d');
      g.fillStyle = '#f0eee4';
      g.beginPath();
      g.ellipse(0, -L * 0.12, W * 0.5, L * 0.22, 0, 0, 7);
      g.fill();
      ln('#77746a', 0.5, 0, -L * 0.12, 0, -L * 0.44);
      break;
    case 'vor':
      disc(0, 0, W / 2, '#b7b3a6');
      g.strokeStyle = '#f0eee4';
      g.lineWidth = lw(0.8);
      g.beginPath();
      g.arc(0, 0, W * 0.38, 0, 7);
      g.stroke();
      disc(0, 0, W * 0.12, '#f7f5ec');
      break;
    case 'site': {
      R(-W / 2, -L / 2, W, L, '#8d7f66');
      const p = rect(-W * 0.36, -L * 0.36, W * 0.6, L * 0.66);
      cast(p, 8);
      g.fillStyle = '#b3afa3';
      g.fill(p);
      const q = [];
      for (let i = 1; i < 5; i++)
        q.push(
          -W * 0.36 + (i * W * 0.6) / 5,
          -L * 0.36,
          -W * 0.36 + (i * W * 0.6) / 5,
          L * 0.3,
          -W * 0.36,
          -L * 0.36 + (i * L * 0.66) / 5,
          W * 0.24,
          -L * 0.36 + (i * L * 0.66) / 5
        );
      ln('#6d6a60', 0.4, ...q);
      ln('#c9a23a', 1.2, W * 0.34, -L * 0.42, W * 0.34, L * 0.42);
      break;
    }
  }
  if (!f.st) return;
  if (k == 'wall' || k == 'uwall' || k == 'pole') {
    // a wall: broken in the middle
    if (dead) R(-W * 0.22, -L * 0.8, W * 0.44, L * 1.6, 'rgba(26,21,16,.8)');
    return;
  }
  // damaged: scorched on one side; destroyed: burnt out, with its rubble
  const A = Math.max(W, 6),
    B = Math.max(L, 6),
    r = (
      n => () =>
        (n = (n * 16807) % 2147483647) / 2147483647
    )(seed * 131 + 7);
  if (dead) {
    g.fillStyle = 'rgba(26,21,16,.72)';
    g.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7,
        q = 0.52 + r() * 0.26;
      g.lineTo(A * q * Math.cos(a), B * q * Math.sin(a));
    }
    g.fill();
    for (let i = 0; i < 16; i++)
      R(
        (r() - 0.5) * A,
        (r() - 0.5) * B,
        Math.max(1, r() * 0.12 * A),
        Math.max(1, r() * 0.12 * B),
        i % 3 ? '#6d665a' : '#a59e8e'
      );
  } else {
    const x = A * 0.18,
      q = g.createRadialGradient(x, 0, 0, x, 0, Math.max(A, B) * 0.36);
    q.addColorStop(0, 'rgba(22,18,13,.85)');
    q.addColorStop(1, 'rgba(22,18,13,0)');
    g.fillStyle = q;
    g.fillRect(-A * 0.6, -B * 0.6, A * 1.2, B * 1.2);
  }
}
