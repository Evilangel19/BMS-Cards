// The medals of the logbook (the six counters of the game's logbook editor) and the officer ranks, drawn as small SVG pictures.
// The drawings are made for this program: they follow the real decorations and insignia of the US Air Force (colours, shapes, ribbons) but are not copies of them.
const GOLD = ['#f3d98a', '#c9992b', '#7a5a14'],
  SILVER = ['#f1f4f8', '#aab4c0', '#5d6773'],
  BRONZE = ['#e3b07c', '#a8713d', '#5c3a1b'];
const NAMES = [
  'Air Force Cross',
  'Silver Star',
  'Distinguished Flying Cross',
  'Air Medal',
  'Korea Campaign',
  'Longevity',
];
const PAL = [BRONZE, GOLD, BRONZE, BRONZE, BRONZE, SILVER];
const BLUE = '#26318f',
  RED = '#c5213a',
  WHITE = '#f1efe8',
  GOLDEN = '#e9a02c',
  SKY = '#86b4d8',
  BELL = '#5b8fc9',
  TURQ = '#4f86dc';

// ribbon stripes: [colour, width in parts] from the left edge to the centre stripe; the right half is the mirror of the left
const RIB = [
  [
    [RED, 2],
    [WHITE, 1],
    [SKY, 16],
  ], // Air Force Cross
  [
    [BLUE, 6],
    [WHITE, 3],
    [BLUE, 14],
    [WHITE, 14],
    [RED, 14],
  ], // Silver Star: 32 CFR 578.12
  [
    [BLUE, 7],
    [WHITE, 9],
    [BLUE, 22],
    [WHITE, 3],
    [RED, 6],
  ], // Distinguished Flying Cross: 32 CFR 578.14
  [
    [BLUE, 2],
    [GOLDEN, 4],
    [BLUE, 10],
  ], // Air Medal
  [
    [WHITE, 1],
    [BELL, 19],
    [WHITE, 4],
  ], // Korean Service
  [
    [BLUE, 10],
    [TURQ, 12],
    [BLUE, 10],
    [TURQ, 12],
    [BLUE, 28],
  ], // Longevity: blue with four turquoise stripes (AFPC fact sheet)
].map(h => h.concat(h.slice(0, -1).reverse()));

// the stripes from y0 to y1; cut = height of the pointed end (the ribbon narrows to a flat end 6 units wide). Thin lines across show the weave.
const stripes = (i, x0, w, y0, y1, cut) => {
  const tot = RIB[i].reduce((s, r) => s + r[1], 0),
    f = v => +v.toFixed(2),
    x2 = x0 + w,
    a = x0 + w / 2 - 3,
    b = x2 - w / 2 + 3;
  const yb = x => (x < a ? y1 - (cut * (a - x)) / (a - x0) : x > b ? y1 - (cut * (x - b)) / (x2 - b) : y1);
  let x = x0,
    h = '';
  for (const [c, k] of RIB[i]) {
    const e = x + (k / tot) * w;
    h += `<path d="M${f(x)} ${y0}H${f(e + 0.04)}V${f(yb(e))}${[b, a]
      .filter(v => v > x && v < e)
      .map(v => `L${f(v)} ${f(yb(v))}`)
      .join('')}L${f(x)} ${f(yb(x))}Z" fill="${c}"/>`;
    x = e;
  }
  let d = '';
  for (let y = y0 + 0.5; y < y1; y += 1) {
    const q = cut ? Math.max(0, (y - (y1 - cut)) / cut) * (a - x0) : 0;
    d += `M${f(x0 + q)} ${f(y)}H${f(x2 - q)}`;
  }
  return `${h}<path d="${d}" stroke="#000" stroke-width=".42" opacity=".2"/>`;
};
const ribbon = i => {
  const o = 'M17 0H47V25L35 38H29L17 25Z';
  return `<g>${stripes(i, 17, 30, 0, 38, 13)}<path d="M17 25L29 38H35L47 25L35 34H29Z" fill="#000" opacity=".22"/><path d="${o}" fill="none" stroke="#0008" stroke-width=".7" stroke-linejoin="round"/></g>`;
};
// number for the ids of gradients, filters and clips: each picture has its own
let EC = 0;
// ---- relief ----
// The medals are drawn as a low relief lit from the upper left. metal(m) gives the tools of one picture: `defs` (gradient and blur with their own ids), `shape` (a raised shape:
// cast shadow, body, soft light and shadow inside its edge) and `cut` (a groove: a dark line with a light side).
const METAL = {
  bronze: { hi: '#e9bd87', mid: '#cf965c', lo: '#ad7540', L: '#ffdba6', D: '#3d220d' },
  gold: { hi: '#f7e09a', mid: '#dcb24e', lo: '#ab7d22', L: '#fff1bd', D: '#4a3208' },
  silver: { hi: '#dfe5ec', mid: '#aab4c0', lo: '#76828f', L: '#f4f8fc', D: '#20262e' },
};
const n1 = v => +v.toFixed(1);
const metal = (m, blur, box) => {
  const id = 'me' + EC++,
    { hi, mid, lo, L, D } = METAL[m];
  let k = 0;
  const F = `filter="url(#${id}f)"`,
    fill = `url(#${id})`;
  const shape = (d, w, { f = fill, sw = blur * 0.6, cast = 1, inner = '' } = {}) => {
    const c = id + 'c' + k++;
    return `${cast ? `<path d="${d}" fill="${D}" opacity=".7" transform="translate(${n1(blur * 1.4 * cast)} ${n1(blur * 1.9 * cast)})" ${F}/>` : ''}<path d="${d}" fill="${f}" stroke="${D}" stroke-width="${n1(sw)}" stroke-linejoin="round"/><clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})"><g ${F} fill="none"><path d="${d}" stroke="${D}" stroke-width="${w}" opacity=".8" transform="translate(${n1(-w * 0.42)} ${n1(-w * 0.5)})"/><path d="${d}" stroke="${L}" stroke-width="${n1(w * 0.8)}" opacity=".75" transform="translate(${n1(w * 0.46)} ${n1(w * 0.54)})"/></g>${inner}</g>`;
  };
  const cut = (d, w = blur * 0.64) =>
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g ${F}><path d="${d}" stroke="${D}" stroke-width="${n1(w * 2.8)}" opacity=".6"/><path d="${d}" stroke="${L}" stroke-width="${n1(w * 2.2)}" opacity=".6" transform="translate(${n1(w * 2.2)} ${n1(w * 2.6)})"/></g><path d="${d}" stroke="${D}" stroke-width="${n1(w)}" opacity=".85"/></g>`;
  const [x1, y1, x2, y2] = box;
  const defs = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${hi}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient><filter id="${id}f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${blur}"/></filter></defs>`;
  return { defs, shape, cut, F, fill, L, D, hi, mid, lo };
};
// flat faces that meet on a ridge: [points, direction in degrees (0 = up, clockwise) to which the face looks]
const face = (pts, dir, k = 1, cool = 0) => {
  const l = Math.cos(((dir + 45) * Math.PI) / 180);
  return `<polygon points="${pts}" fill="${l > 0 ? (cool ? '#ffffff' : '#fff0d2') : cool ? '#0c1420' : '#1c0d02'}" opacity="${(Math.abs(l) * (l > 0 ? 0.36 : 0.44) * k).toFixed(2)}"/>`;
};
const pol = (cx, cy, a, r) => {
  const t = (a * Math.PI) / 180;
  return n1(cx + r * Math.sin(t)) + ',' + n1(cy - r * Math.cos(t));
};
// a star or compass rose of n points: each point has a ridge
const rose = (cx, cy, ro, ri, n, fill, D, sw, cool = 0) => {
  const h = 180 / n,
    pts = Array.from({ length: n * 2 }, (_, k) => pol(cx, cy, k * h, k % 2 ? ri : ro)).join(' ');
  const faces = Array.from({ length: n * 2 }, (_, k) => {
    const a = Math.floor(k / 2) * 2 * h,
      s = k % 2 ? 1 : -1;
    return face(`${cx},${cy} ${pol(cx, cy, a, ro)} ${pol(cx, cy, a + s * h, ri)}`, a + s * 90, cool ? 1.35 : 1, cool);
  }).join('');
  return `<polygon points="${pts}" fill="${fill}"/>${faces}<polygon points="${pts}" fill="none" stroke="${D}" stroke-width="${sw}" stroke-linejoin="round"/>`;
};
// one leaf of a wreath, its stem at (x, y), with a middle rib and a lit half
const wleaf = (x, y, rot, l, w, f, D, sw) =>
  `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(rot)})"><path d="M0 0Q${n1(l * 0.4)} ${-w} ${l} 0Q${n1(l * 0.4)} ${w} 0 0Z" fill="${f}" stroke="${D}" stroke-width="${sw}" stroke-linejoin="round"/><path d="M${n1(l * 0.08)} 0Q${n1(l * 0.4)} ${n1(-w * 0.85)} ${n1(l * 0.94)} 0Z" fill="#fff4d0" opacity=".3"/></g>`;
// two branches of leaves from the bottom to the top: per step one leaf outside, one inside and one on the stem
const wreath = (cx, cy, r, n, l, w, a1, a2, f, D, sw) =>
  [1, -1]
    .map(m =>
      Array.from({ length: n }, (_, k) => {
        const a = a1 + ((a2 - a1) * k) / (n - 1),
          t = (a * Math.PI) / 180;
        const x = r * Math.sin(t),
          y = r * Math.cos(t);
        return [30, -30, 0].map(d => wleaf(x, y, -a + d, l, w, f, D, sw)).join('');
      }).join('')
    )
    .map((g, k) => `<g transform="translate(${cx} ${cy}) scale(${k ? -1 : 1} 1)">${g}</g>`)
    .join('');
// a body in units of a tenth of the picture
const tenth = s => `<g transform="scale(.1)">${s}</g>`;
// a small loop on the top of a medal
const loop = (M, y, h = 40) =>
  M.shape(`M303 ${y + h}Q306 ${y + 14} 304 ${y}Q320 ${y - 12} 336 ${y}Q334 ${y + 14} 337 ${y + h}Z`, 9, { cast: 0 });

// The eagle of the Air Medal: diving to the lower left, the near wing raised, the tail behind, a lightning bolt in each talon (AFPC fact sheet "Air Medal").
// Drawn in a box of 1096 units round (559, 548).
const AIR = {
  far: 'M392 822Q384 880 446 884Q610 872 770 742Q905 640 968 560Q982 540 962 528L1000 494Q1012 474 988 468L1014 436Q1018 412 990 412L1002 380Q1000 360 962 366L840 440L560 700Z',
  body: 'M165 632Q92 600 96 560Q104 420 182 318Q250 262 330 214Q400 172 432 122Q462 78 500 80Q514 88 503 118Q532 62 578 58Q594 66 582 100Q606 50 640 53Q658 64 645 104Q664 92 681 108Q690 132 668 172L618 244Q640 206 658 210Q668 228 645 268L590 340Q632 356 626 410L640 384Q704 312 722 222Q732 158 748 136Q800 126 850 150Q906 184 926 250Q944 330 932 430Q920 462 850 456L872 506Q850 560 780 566Q690 660 560 742Q500 800 436 792Q380 816 312 856Q294 872 284 904Q274 930 256 924Q264 896 258 866Q236 866 220 884Q207 900 211 916Q216 928 228 938Q210 942 196 928Q174 904 175 872Q178 838 198 814Q196 800 208 790Q238 768 266 750Q330 706 348 640Q354 588 300 580Q226 582 196 606Q184 628 165 632Z',
  cut: 'M503 118Q474 176 405 236Q386 288 342 322M582 100Q544 192 466 250Q424 318 352 362M645 104Q606 186 540 242Q484 330 388 396M668 172Q632 236 574 290Q524 350 444 410M645 268Q590 340 505 408M592 342Q566 388 512 418M622 376Q592 416 546 438M626 410Q606 446 572 464M150 560Q268 432 420 420Q556 424 568 486Q552 536 502 556M214 310Q330 268 346 344Q346 380 334 412M184 386Q258 336 274 442M800 140Q782 230 738 306M850 152Q832 236 778 314M894 182Q862 258 802 318M922 254Q884 296 830 338M934 312L846 362M936 356L850 390M930 398L852 418M348 652Q414 648 430 690Q424 706 434 722Q426 738 436 768M640 482Q730 396 778 382Q806 398 786 446',
  neck: 'M322 706q15 5 15 21M352 682q17 5 18 23M386 676q15 6 15 22M334 748q15 5 15 21M364 726q17 5 18 23M398 718q15 6 15 22M380 768q14 3 16 18',
  beak: 'M198 814Q220 828 246 820Q262 828 288 836Q268 846 258 866Q236 866 220 884Q207 900 211 916Q216 928 228 938Q210 942 196 928Q174 904 175 872Q178 838 198 814Z',
  bolts: [
    'M838 426L500 734L588 724L440 906L450 914L690 694L612 698L748 566Z',
    'M1004 430L818 602L892 594L606 880L692 866L570 1026L584 1032L808 826L738 832L974 578L904 576Z',
  ],
  // one foot, drawn across its bolt: a toe (turned three ways, and a short one behind) and its claw
  toe: 'M-13 -50Q-19 -14 -12 24Q-7 50 -34 76Q14 72 16 28Q20 -12 13 -50Z',
  claw: 'M-12 24Q-7 50 -34 76Q14 72 16 28Q2 38 -12 24Z',
  feet: [
    [664, 594],
    [784, 716],
  ],
};
// a toe with its claw, turned by a degrees round the ball of the foot at (0, -48)
const talon = ({ D, L, F }, a, k) =>
  `<g transform="translate(0 -48) rotate(${a}) scale(${k}) translate(0 48)"><path d="${AIR.toe}" fill="${D}" opacity=".6" transform="translate(7 8)" ${F}/><path d="${AIR.toe}" fill="#cb935a" stroke="${D}" stroke-width="6" stroke-linejoin="round"/><path d="M-6 -44Q-10 -12 -4 18" stroke="${L}" stroke-width="7" opacity=".75" fill="none" stroke-linecap="round"/><path d="M-15 -18Q0 -10 16 -18M-14 3Q0 11 17 3" stroke="${D}" stroke-width="4" fill="none" opacity=".7"/><path d="${AIR.claw}" fill="#5d3917" stroke="${D}" stroke-width="5" stroke-linejoin="round"/><path d="M4 40Q2 56 -12 67" stroke="${L}" stroke-width="4" opacity=".6" fill="none" stroke-linecap="round"/></g>`;
const airEagle = (cx, cy, sc) => {
  const M = metal('bronze', 11, [180, 150, 800, 950]),
    { D, L, F } = M,
    r = M.fill.slice(5, -1) + 'r';
  const toe = (a, k) => talon(M, a, k),
    at = (k, g) => `<g transform="translate(${AIR.feet[k].join(' ')}) rotate(-42)">${g}</g>`,
    foot = k =>
      at(
        k,
        `${toe(128, 0.72)}${toe(34, 0.88)}${toe(-34, 0.88)}${toe(0, 1)}<ellipse cx="0" cy="-50" rx="23" ry="17" fill="#cb935a" stroke="${D}" stroke-width="6"/><ellipse cx="-5" cy="-54" rx="11" ry="6" fill="${L}" opacity=".6"/>`
      ),
    leg = k =>
      at(
        k,
        M.shape('M-18 -46Q-24 -78 -44 -96Q-30 -106 -18 -100Q-6 -116 8 -102Q24 -110 36 -92Q20 -74 18 -46Z', 14, {
          cast: 0,
        })
      );
  const bolt = d =>
    `<path d="${d}" fill="${D}" opacity=".7" transform="translate(12 15)" ${F}/><path d="${d}" fill="#e9ba80" stroke="${D}" stroke-width="7" stroke-linejoin="round"/>`;
  const shade = `<g ${F}><path d="M196 606Q226 582 300 580Q354 588 348 640Q420 610 480 560Q400 510 280 530Q200 560 165 632Z" fill="${D}" opacity=".35"/><path d="M312 856Q380 816 436 792Q500 800 560 742Q690 660 780 566Q640 620 540 700Q430 770 312 806Z" fill="${D}" opacity=".5"/></g>`;
  // the head: a lighter beak with its cere and nostril, the open mouth back to under the eye, a deep eye below a straight brow
  const head = `<g ${F}><path d="M246 822Q300 836 360 780" fill="none" stroke="${D}" stroke-width="14" opacity=".45"/></g><path d="${AIR.beak}" fill="#f0c98f" opacity=".45"/><path d="M193 846Q180 884 204 922" fill="none" stroke="#fff0d2" stroke-width="8" stroke-linecap="round" opacity=".6"/><path d="M198 814Q220 828 246 820" fill="none" stroke="${D}" stroke-width="6" stroke-linecap="round"/><path d="M206 839l13 -4" stroke="${D}" stroke-width="7" stroke-linecap="round"/><path d="M258 866Q268 846 304 838" fill="none" stroke="${D}" stroke-width="8" stroke-linecap="round"/><path d="${AIR.neck}" fill="none" stroke="${D}" stroke-width="6" stroke-linecap="round" opacity=".55"/><path d="M246 806Q256 790 290 792Q292 812 272 819Q254 820 246 806Z" fill="${D}"/><ellipse cx="270" cy="804" rx="11" ry="10" fill="#d9a263"/><circle cx="268" cy="804" r="5.5" fill="#1c0d02"/><path d="M204 803Q234 790 254 779Q280 768 312 782Q306 794 290 792Q266 786 246 802Q226 812 212 812Z" fill="#e6b57c" stroke="${D}" stroke-width="5" stroke-linejoin="round"/><path d="M214 803Q240 792 258 782Q276 776 296 781" fill="none" stroke="#fff0d2" stroke-width="4" opacity=".8" stroke-linecap="round"/>`;
  return `${M.defs}<defs><radialGradient id="${r}" cx=".42" cy=".36" r=".7"><stop offset="0" stop-color="#8d5c31"/><stop offset="1" stop-color="#5f3b1c"/></radialGradient></defs><g transform="translate(${cx} ${cy}) scale(${sc}) translate(-559 -548)"><path d="${AIR.body}" fill="none" stroke="${D}" stroke-width="46" opacity=".55" ${F}/><circle cx="566" cy="550" r="424" fill="url(#${r})" stroke="${D}" stroke-width="7"/><path d="M160 640A424 424 0 0 0 970 670" fill="none" stroke="#c58d55" stroke-width="9" opacity=".8"/>${M.shape(AIR.far, 34, { f: '#9c6a3b', cast: 0 })}${M.shape(AIR.body, 44, { inner: M.cut(AIR.cut, 7) + shade })}${head}${leg(1)}${leg(0)}${bolt(AIR.bolts[0])}${foot(0)}${bolt(AIR.bolts[1])}${foot(1)}</g>`;
};
// the fleur-de-lis that holds the ring, on the top point
const fleur = (cx, y, fill) =>
  `<g transform="translate(${cx} ${y})" fill="${fill}" stroke="#3d220d" stroke-width=".4" stroke-linejoin="round">${[1, -1].map(m => `<path transform="scale(${m} 1)" d="M.2 7.2Q.6 3.6 3 2.7Q5.2 2.3 5.4 4.2Q5.3 5.9 3.7 5.7Q2.4 5.8 2.5 9.4L.2 8.8Z"/>`).join('')}<path d="M0 -1.7Q1.7 -1.6 1.7 .6Q2 3.4 0 7.4Q-2 3.4 -1.7 .6Q-1.7 -1.6 0 -1.7Z"/><path d="M-.5 -.8Q-1.1 2 -.3 4.6" fill="none" stroke="#ffe9c6" stroke-width=".5" opacity=".7"/></g>`;

// Air Force Cross: a bronze cross with bevelled bars, a green enamel wreath with gold edges, an eagle with spread wings on a cloud. Units of a tenth, centre (320, 682).
const AFC = {
  cloud:
    'M-60 -128Q-30 -168 6 -160Q40 -158 60 -128Q104 -126 122 -96Q150 -60 136 -16Q152 20 124 44Q130 82 92 92Q70 128 34 122Q0 146 -36 124Q-76 128 -92 92Q-132 82 -124 42Q-150 18 -136 -18Q-150 -64 -120 -96Q-100 -126 -60 -128Z',
  // the eagle, in its own units round the middle of the cross
  wing: 'M20 -52Q52 -58 92 -60Q134 -68 170 -110Q194 -134 238 -142Q330 -156 404 -174Q412 -164 384 -150Q424 -164 440 -156Q440 -140 396 -116Q374 -104 350 -98Q372 -98 366 -84Q344 -58 300 -56Q318 -50 308 -38Q284 -20 244 -22Q256 -12 246 -2Q226 14 204 10Q214 22 202 30Q184 44 162 38Q170 50 158 58Q144 70 124 62Q130 76 118 82Q104 90 84 80Q66 74 54 40Z',
  wcut: 'M60 -30Q136 -36 186 -84Q222 -116 290 -126Q340 -134 384 -150M196 -88Q270 -96 350 -98M176 -62Q240 -54 300 -56M158 -40Q206 -22 244 -22M140 -24Q170 6 204 10M118 -16Q136 30 162 38M96 -12Q106 50 124 62M74 -10Q74 60 84 80M56 -12Q100 -4 140 -22Q178 -44 206 -78',
  tail: 'M-60 60L-152 128Q-156 150 -128 154Q-130 184 -98 188Q-88 214 -58 208Q-40 228 -18 220Q0 232 18 220Q40 228 58 208Q88 214 98 188Q130 184 128 154Q156 150 152 128L60 60Z',
  tcut: 'M-50 84L-128 154M-38 96L-98 188M-24 104L-58 208M-10 106L-18 220M10 106L18 220M24 104L58 208M38 96L98 188M50 84L128 154',
  thigh: 'M6 52Q62 34 88 80Q112 132 100 176Q92 170 88 182Q80 172 74 184Q66 174 58 180Q40 130 6 116Z',
  hcut: 'M34 66q12 10 28 4M44 90q14 10 32 2M54 114q14 9 32 1M62 138q12 8 28 0M66 160q10 7 24 0',
  body: 'M-92 -26Q-48 -44 -40 -88Q-36 -112 -44 -128Q-58 -136 -66 -130Q-76 -128 -78 -108Q-94 -122 -92 -146Q-88 -168 -60 -174Q-34 -200 0 -194Q34 -186 38 -148Q38 -96 48 -66Q60 -38 92 -26Q98 8 72 40Q44 72 0 78Q-44 72 -72 40Q-98 8 -92 -26Z',
  bcut: 'M-20 -92q8 12 18 0q9 12 18 0M-34 -66q9 13 19 0q9 13 19 0q9 13 19 0M-48 -38q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0q10 14 20 0M-56 -8q11 15 22 0q11 15 22 0q11 15 22 0q11 15 22 0q11 15 22 0M-46 22q11 15 23 0q11 15 23 0q11 15 23 0q11 15 23 0M-24 48q12 14 24 0q12 14 24 0',
  beak: 'M-54 -172Q-86 -168 -92 -146Q-94 -122 -78 -108Q-76 -128 -66 -130Q-58 -136 -40 -128Q-52 -148 -54 -172Z',
};
const afCross = fill => {
  const M = metal('bronze', 4, [120, 500, 520, 880]),
    { D, F } = M,
    E = '#d9b45a',
    G = '#17713a';
  const X = 320,
    Y = 682,
    V = 282,
    H = 272,
    B = 46;
  // one bar along the y axis: two long faces and two end faces
  const bar = (r, l) => {
    const f = (p, d) => face(p, d + r, 1.15);
    return `<g transform="translate(${X} ${Y}) rotate(${r})"><rect x="${-B}" y="${-l}" width="${2 * B}" height="${2 * l}" rx="6" fill="${fill}"/>${f(`${-B},${-l} 0,${B - l} 0,${l - B} ${-B},${l}`, -90)}${f(`${B},${-l} 0,${B - l} 0,${l - B} ${B},${l}`, 90)}${f(`${-B},${-l} ${B},${-l} 0,${B - l}`, 0)}${f(`${-B},${l} ${B},${l} 0,${l - B}`, 180)}<path d="M${-B} ${-l}L0 ${B - l}L${B} ${-l}M0 ${B - l}V${l - B}M${-B} ${l}L0 ${l - B}L${B} ${l}" fill="none" stroke="${E}" stroke-width="4"/><rect x="${-B}" y="${-l}" width="${2 * B}" height="${2 * l}" rx="6" fill="none" stroke="${D}" stroke-width="5"/></g>`;
  };
  const g = (sw, f, c) => wreath(X, Y + 4, 162, 9, 62, 23, 12, 150, f, c, sw);
  const N = metal('bronze', 8, [-200, -120, 420, 420]);
  const at = (s, k) => `<g transform="translate(${X} ${Y - 2}) scale(${k})">${s}</g>`;
  // drawn two times, not copied: each half has its own ids
  const two = f => [1, -1].map(m => `<g transform="scale(${m} 1)">${f()}</g>`).join(''),
    wing = two(() => N.shape(AFC.wing, 30, { inner: N.cut(AFC.wcut, 5) })),
    leg = two(
      () =>
        `${N.shape(AFC.thigh, 24, { inner: N.cut(AFC.hcut, 4) })}<g transform="translate(80 214) rotate(-8) scale(.8)">${talon(N, 30, 0.8)}${talon(N, -30, 0.8)}${talon(N, 0, 0.9)}</g>`
    );
  const head = `<path d="${AFC.beak}" fill="#f6d7a4" opacity=".6"/><path d="M-54 -172Q-52 -148 -40 -128" fill="none" stroke="${D}" stroke-width="4"/><path d="M-80 -138Q-64 -146 -30 -134" fill="none" stroke="${D}" stroke-width="5" stroke-linecap="round"/><path d="M-70 -154l8 -2" stroke="${D}" stroke-width="5" stroke-linecap="round"/><path d="M-42 -164Q-24 -172 -6 -158Q-14 -144 -30 -148Q-40 -152 -42 -164Z" fill="${D}"/><circle cx="-24" cy="-157" r="6.5" fill="#e0ab6c"/><circle cx="-25" cy="-157" r="3.4" fill="#1c0d02"/><path d="M-54 -174Q-24 -182 4 -162Q-14 -164 -26 -167Q-40 -170 -52 -164Z" fill="#f3cf97" stroke="${D}" stroke-width="4" stroke-linejoin="round"/>`;
  return tenth(
    `${M.defs}${loop(M, 386, 20)}${bar(90, H)}${bar(0, V)}<g opacity=".6" transform="translate(6 8)" ${F}>${g(14, D, D)}</g>${g(17, D, D)}${g(11, E, E)}${g(2, G, E)}${at(M.shape(AFC.cloud, 12, { f: '#75491f' }), 0.88)}${N.defs}${at(`${N.shape(AFC.tail, 24, { f: '#b07a45', inner: N.cut(AFC.tcut, 5) })}${wing}${leg}${N.shape(AFC.body, 34, { inner: N.cut(AFC.bcut, 4) })}${head}`, 0.41)}`
  );
};

// Silver Star: a gilt star with a ridge on each point; in the middle a laurel wreath round rays and a small silver star (32 CFR 578.12)
const silverStar = fill => {
  const M = metal('gold', 4, [200, 540, 440, 800]),
    { D, F } = M,
    X = 320,
    Y = 672;
  const rays = Array.from({ length: 32 }, (_, k) =>
    k % 2
      ? ''
      : `<polygon points="${X},${Y} ${pol(X, Y, k * 11.25 - 3.4, 92)} ${pol(X, Y, k * 11.25 + 3.4, 92)}" fill="${M.L}" opacity=".75"/>`
  ).join('');
  const w = wreath(X, Y, 100, 8, 40, 14, 12, 152, M.fill, D, 2.6);
  const bow = 'M320 772Q290 756 268 780Q292 796 320 778Q348 796 372 780Q350 756 320 772Z';
  return tenth(
    `${M.defs}${rose(X, Y, 290, 116, 5, fill, D, 5)}<circle cx="${X}" cy="${Y}" r="124" fill="${D}" opacity=".45" ${F}/><circle cx="${X}" cy="${Y}" r="98" fill="#b98c30" stroke="${D}" stroke-width="3"/>${rays}<g opacity=".6" transform="translate(4 6)" ${F}>${wreath(X, Y, 100, 8, 40, 14, 12, 152, D, D, 5)}</g>${w}${M.shape(bow, 8)}<g opacity=".7" transform="translate(4 6)" ${F}>${`<circle cx="${X}" cy="${Y}" r="32" fill="${D}"/>`}</g>${rose(X, Y, 46, 18.5, 5, '#d3dbe4', '#20262e', 3.5, 1)}`
  );
};

// Distinguished Flying Cross: a bronze cross pattee on a square of rays, a four-bladed propeller over it (32 CFR 578.14)
const flyingCross = fill => {
  const M = metal('bronze', 4, [90, 460, 550, 920]),
    { D, F } = M,
    X = 320,
    Y = 688;
  const arms = [0, 90, 180, 270];
  const cross = `M${X - 112} ${Y - 248}H${X + 112}Q${X + 54} ${Y - 164} ${X + 44} ${Y - 44}Q${X + 164} ${Y - 54} ${X + 248} ${Y - 112}V${Y + 112}Q${X + 164} ${Y + 54} ${X + 44} ${Y + 44}Q${X + 54} ${Y + 164} ${X + 112} ${Y + 248}H${X - 112}Q${X - 54} ${Y + 164} ${X - 44} ${Y + 44}Q${X - 164} ${Y + 54} ${X - 248} ${Y + 112}V${Y - 112}Q${X - 164} ${Y - 54} ${X - 44} ${Y - 44}Q${X - 54} ${Y - 164} ${X - 112} ${Y - 248}Z`;
  const rays = [45, 135, 225, 315]
    .map(q => {
      const R = [
          [-27, 186],
          [-14, 214],
          [0, 232],
          [14, 214],
          [27, 186],
        ],
        h = 6.8;
      const out = [
        `${X},${Y}`,
        ...R.flatMap(([d, r]) => [pol(X, Y, q + d - h, r - 22), pol(X, Y, q + d, r), pol(X, Y, q + d + h, r - 22)]),
      ];
      return `<polygon points="${out.join(' ')}" fill="${fill}"/>${R.map(([d, r]) => [-1, 1].map(s => face(`${X},${Y} ${pol(X, Y, q + d, r)} ${pol(X, Y, q + d + s * h, r - 22)}`, Math.sin(((q + 45) * Math.PI) / 180) * s > 0.5 || (q % 180 == 135 && s < 0) ? -45 : 135, 1.2)).join('')).join('')}<polygon points="${out.join(' ')}" fill="none" stroke="${D}" stroke-width="5" stroke-linejoin="round"/>`;
    })
    .join('');
  const blade = a => {
    const f = (p, d) =>
      p.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => {
        const t = (a * Math.PI) / 180,
          c = Math.cos(t),
          s = Math.sin(t);
        return n1(X + x * c - y * s) + ' ' + n1(Y + x * s + y * c);
      });
    const B = f('M0 -292C46 -292 50 -220 41 -166Q32 -90 15 -14L-15 -14Q-32 -90 -41 -166C-50 -220 -46 -292 0 -292Z'),
      hollow = f('M4 -276C34 -272 36 -214 28 -166Q18 -96 4 -44Q-14 -110 -14 -170C-16 -226 -14 -270 4 -276Z');
    return M.shape(B, 16, { inner: `<path d="${hollow}" fill="${D}" opacity=".28" ${F}/>` });
  };
  return tenth(
    `${M.defs}${rays}${M.shape(cross, 14)}${arms.map(blade).join('')}${M.shape(`M${X - 27} ${Y}a27 27 0 1 0 54 0a27 27 0 1 0 -54 0Z`, 12)}`
  );
};

// Korean Service Medal: a bronze disc with a Korean gateway inside the words KOREAN SERVICE (32 CFR 578.44)
const korea = fill => {
  const M = metal('bronze', 3.4, [180, 520, 480, 880]),
    { D } = M,
    X = 320,
    Y = 684,
    t = 'kp' + M.fill.slice(5, -1);
  const c = r => `M${X - r} ${Y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const wall = 'M112 838H226V856H126ZM414 838H528L514 856H414Z',
    step = 'M250 844H390V862H250Z',
    posts = 'M234 594H262V840H234ZM378 594H406V840H378Z',
    side = 'M212 712Q224 696 236 712V842H212ZM404 712Q416 696 428 712V842H404Z',
    lintel = 'M232 588H408V612H232Z',
    eave =
      'M202 566Q216 578 232 570H408Q424 578 438 566Q440 582 420 600Q412 604 408 596H232Q228 604 220 600Q200 582 202 566Z',
    roof = 'M226 530Q222 520 232 518Q320 530 408 518Q418 520 414 530L418 572H222Z',
    rail = 'M170 742H214M426 742H470';
  const words = (f, dx, dy, o) =>
    `<text transform="translate(${dx} ${dy})" font-size="50" font-weight="700" fill="${f}" opacity="${o}" letter-spacing="13" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif"><textPath href="#${t}" startOffset="50%">KOREAN · SERVICE</textPath></text>`;
  return tenth(
    `${M.defs}${loop(M, 392, 46)}${M.shape(c(258), 16, { f: fill, sw: 5, cast: 0 })}<path d="${c(240)}" fill="none" stroke="${D}" stroke-width="3" opacity=".6"/><path d="${c(236)}" fill="none" stroke="${M.L}" stroke-width="3" opacity=".5"/><path id="${t}" d="M${n1(X - 190 * Math.sin(2.2))} ${n1(Y - 190 * Math.cos(2.2))}A190 190 0 1 1 ${n1(X + 190 * Math.sin(2.2))} ${n1(Y - 190 * Math.cos(2.2))}" fill="none"/>${words(M.L, 3, 4, 0.7)}${words('#4a2a10', 0, 0, 1)}<path d="M262 612H378V840H262Z" fill="#8a5a30"/><path d="M262 612H378V626H276V840H262Z" fill="${D}" opacity=".55"/>${M.cut(rail, 4)}${M.shape(wall, 6)}${M.shape(side, 7)}${M.shape(posts, 8)}${M.shape(step, 6)}${M.shape(lintel, 7)}${M.shape(eave, 8, { inner: M.cut('M236 574q10 14 21 0q10 14 21 0q10 14 21 0q10 14 21 0q10 14 21 0q10 14 21 0q10 14 21 0q10 14 21 0', 2.4) })}${M.shape(roof, 9, { inner: M.cut('M228 540Q320 548 412 540M226 556Q320 562 414 556', 2.4) })}`
  );
};

// The oak leaf of the major and the lieutenant colonel, also the oak leaf cluster of the ribbon: seven pointed lobes, each with a ridge and a lit and a dark face, and a short stem.
// Units of a thousandth of its height, round the point where the ridges meet.
const LOBES = [
  [-138.7, 420],
  [-94.8, 458],
  [-48.5, 494],
  [0, 530],
  [48.5, 494],
  [94.8, 458],
  [138.7, 420],
];
const NOTCH = [
  [-169, 262],
  [-116.6, 315],
  [-67.6, 372],
  [-21, 384],
  [21, 384],
  [67.6, 372],
  [116.6, 315],
  [169, 262],
];
const oak = (M, cool, sw = 26) => {
  const { D, L, fill } = M,
    xy = (a, r) => pol(0, 0, a, r),
    // the edge between a notch and a tip swells a little
    mid = ([a, r], [b, q]) => xy(a * 0.45 + b * 0.55, ((r + q) / 2) * 1.06);
  let out = '',
    faces = '';
  LOBES.forEach((t, k) => {
    const n1 = NOTCH[k],
      n2 = NOTCH[k + 1],
      T = xy(...t),
      ridge = xy(t[0] + 5, t[1] * 0.55);
    out += `${k ? '' : 'M' + xy(...n1)}Q${mid(n1, t)} ${T}Q${mid(n2, t)} ${xy(...n2)}`;
    // the face that looks more to the upper left is the lit one
    const lit = Math.cos(((t[0] - 90 + 45) * Math.PI) / 180) > 0;
    const half = (n, on) =>
      `<path d="M0 0L${xy(...n)}Q${mid(n, t)} ${T}Q${ridge} 0 0Z" fill="${on ? (cool ? '#ffffff' : '#fff3c0') : cool ? '#1b2632' : '#5a3300'}" opacity="${on ? 0.5 : 0.62}"/>`;
    faces += half(n1, lit) + half(n2, !lit);
  });
  const stem = 'M-46 250Q-40 360 -84 446Q-30 486 46 462Q40 340 48 250L10 20H-10Z';
  const all = `${out}L48 250Q40 340 46 462Q-30 486 -84 446Q-40 360 -46 250Z`;
  return `<path d="${all}" fill="${D}" opacity=".6" transform="translate(22 30)" ${M.F}/><path d="${all}" fill="${fill}"/>${faces}<path d="${stem}" fill="${fill}"/><path d="M10 40L48 250Q40 340 46 462L0 474Q8 300 4 40Z" fill="${D}" opacity=".45"/><path d="${out}" fill="none" stroke="${L}" stroke-width="${sw}" stroke-linejoin="round" opacity=".55" transform="scale(.965)"/><path d="${all}" fill="none" stroke="${D}" stroke-width="${sw}" stroke-linejoin="round"/>`;
};
// Longevity: a ribbon bar (the real award is a ribbon only) with an oak leaf cluster of three silver leaves
const longevity = i => {
  const M = metal('silver', 14, [-300, -400, 300, 450]);
  const leaf = (x, r) => `<g transform="translate(${x} 63.1) rotate(${r}) scale(.0142)">${oak(M, 1, 34)}</g>`;
  return `<g transform="translate(0 -4)"><rect x="6.6" y="51.6" width="52" height="25.4" rx="1" fill="#0007"/>${stripes(i, 6, 52, 51, 51 + 24, 0)}<rect x="6" y="51" width="52" height="24" fill="none" stroke="#0009" stroke-width=".7"/><path d="M6.6 51.7H57.4" stroke="#fff5" stroke-width=".6"/>${M.defs}${leaf(19.4, -14)}${leaf(44.6, 14)}${leaf(32, 0)}</g>`;
};

const BODY = [
  afCross,
  silverStar,
  flyingCross,
  // Air Medal: a bronze compass rose of sixteen points, a fleur-de-lis on the top point, and the diving eagle
  f => `${rose(32, 70.5, 28, 21.1, 16, f, '#3d220d', 0.5)}${fleur(32, 36.6, f)}${airEagle(32, 70.5, 0.0393)}`,
  korea,
  (f, i) => longevity(i),
];

const grad = (i, p) =>
  `<linearGradient id="mg${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset=".55" stop-color="${p[1]}"/><stop offset="1" stop-color="${p[2]}"/></linearGradient>`;
// ids are made unique with `uid` so that several pictures can live in one page
export function medalSvg(i, uid = '') {
  if (!(i >= 0 && i < NAMES.length)) return '';
  const g = grad(i, PAL[i]).replace(/id="mg(\d)"/, `id="mg${i}${uid}"`),
    body = BODY[i](`url(#mg${i}${uid})`, i);
  return `<svg viewBox="0 0 64 100" width="64" height="100" role="img" aria-label="${NAMES[i]}" xmlns="http://www.w3.org/2000/svg"><defs>${g}</defs>${i == 5 ? '' : ribbon(i) + '<circle cx="32" cy="38.2" r="3.4" fill="none" stroke="#2a1808" stroke-width="1.7"/><circle cx="32" cy="38.2" r="3.4" fill="none" stroke="#b98a54" stroke-width=".9"/>'}${body}</svg>`;
}
export const medalNames = () => NAMES.slice();

// Officer rank insignia of the US Air Force (second lieutenant ... general): gold bar, silver bar, two silver bars, gold oak leaf, silver oak leaf, silver eagle, one to four silver stars.
// Drawn after the insignia table of the DoD pay grades, in the same relief as the medals. Box of 40 x 40.
// The colonel's eagle: wings of feathers, a shield on the chest, an olive branch and arrows. Units: 1200 wide, its middle at x = 585.
const COL = {
  wing: 'M468 424Q418 388 416 320Q428 222 368 222L262 230Q60 214 6 230Q8 264 42 280Q30 284 38 298Q50 326 82 338Q66 344 74 358Q92 386 152 398Q146 410 156 418Q190 430 224 422Q224 446 264 450Q262 474 296 478Q298 506 330 508Q336 536 364 536Q378 562 404 554Q424 580 470 574Z',
  cut: 'M42 282L204 290Q256 286 294 266M82 338L222 340Q270 334 306 304M152 398Q222 396 252 362L322 332M224 422Q280 412 292 378L334 356M264 450Q340 430 356 404M296 478Q360 456 380 428M330 508Q392 480 410 452M364 536Q420 506 436 474M404 554Q440 530 466 498M262 232Q290 266 306 304Q326 356 366 404Q412 446 468 484M368 224Q392 244 386 290Q390 382 468 442',
  head: 'M500 402Q548 350 556 264Q540 252 512 252Q490 248 486 262Q464 248 468 224Q476 206 504 208Q540 192 580 204Q624 218 634 262Q646 330 672 402Z',
  hcut: 'M566 290q10 16 20 0M596 286q10 16 20 0M552 326q11 17 22 0q11 17 22 0q11 17 22 0q8 14 16 4M534 362q12 17 24 0q12 17 24 0q12 17 24 0q12 17 24 0q10 14 18 4',
  legs: 'M480 610Q454 672 446 722L500 740H670L736 726Q726 660 706 600Z',
  lcut: 'M500 640L476 724M540 640L530 730M566 650V734M604 650V734M634 640L640 730M676 640L700 722',
  shield: 'M470 398H704L698 596Q696 622 662 630Q610 634 585 648Q556 632 508 626Q474 618 472 590Z',
};
const colonel = () => {
  const M = metal('silver', 9, [300, 200, 1000, 1100]),
    { D, L } = M;
  const wing = m =>
    `<g transform="translate(${m < 0 ? 1170 : 0} 0) scale(${m} 1)">${M.shape(COL.wing, 30, { sw: 9, inner: M.cut(COL.cut, 6) })}</g>`;
  const olive = [
    [440, 752, 180],
    [372, 748, 180],
    [300, 740, 183],
    [232, 730, 186],
  ]
    .map(([x, y, a]) => [32, -32, 0].map(d => wleaf(x, y, a + d, 92, 25, M.mid, D, 6)).join(''))
    .join('');
  const arrows = [-9, 0, 9]
    .map(d => {
      const y = 756 + d * 2.4;
      return `<path d="M730 ${756 + d * 0.8}L980 ${y}" stroke="${D}" stroke-width="17"/><path d="M730 ${756 + d * 0.8}L980 ${y}" stroke="${L}" stroke-width="8"/><path d="M${970 + (d ? 0 : 40)} ${y - 17}L${1040 + (d ? 0 : 40)} ${y}L${970 + (d ? 0 : 40)} ${y + 17}Z" fill="${M.hi}" stroke="${D}" stroke-width="6" stroke-linejoin="round"/>`;
    })
    .join('');
  const claws = x =>
    [0, 27, 54]
      .map(d => `<ellipse cx="${x + d}" cy="754" rx="14" ry="24" fill="${M.hi}" stroke="${D}" stroke-width="7"/>`)
      .join('');
  const bars = Array.from(
    { length: 6 },
    (_, k) => `<rect x="${496 + k * 32}" y="486" width="16" height="170" fill="${D}" opacity=".62"/>`
  ).join('');
  return `${M.defs}<g transform="translate(20 20.4) scale(.0325) translate(-585 -496)">${olive}${arrows}${M.shape(COL.legs, 22, { sw: 8, inner: M.cut(COL.lcut, 6) })}${wing(1)}${wing(-1)}${claws(450)}${claws(664)}${M.shape(COL.head, 24, { sw: 9, inner: M.cut(COL.hcut, 4) })}<path d="M530 236Q548 224 566 238Q552 248 536 244Z" fill="${D}"/><path d="M512 214Q520 236 508 250" fill="none" stroke="${D}" stroke-width="6"/><path d="M530 222Q566 214 606 236" fill="none" stroke="${D}" stroke-width="8" stroke-linecap="round"/>${M.shape(COL.shield, 26, { sw: 9, inner: `${bars}<rect x="470" y="398" width="236" height="86" fill="${D}" opacity=".55"/>` })}<path d="M486 414H690L684 590Q682 608 656 614Q610 620 585 630Q560 618 512 612Q488 606 487 586Z" fill="none" stroke="${L}" stroke-width="9" opacity=".85"/></g>`;
};
const rankSvg = r => {
  if (!(r >= 0 && r < 10)) return '';
  const id = 'rk' + EC++;
  // a bar: four slanting edges round a polished face with the sky and the ground in it
  const bar = (x, m) => {
    const { hi, mid, lo, L, D } = METAL[m],
      cool = m == 'silver',
      w = 10.4,
      h = 29,
      y = 5.5,
      b = 1.3,
      g = `${id}${x}`.replace('.', '_');
    const X = x + w,
      Y = y + h;
    return `<defs><linearGradient id="${g}" x1="0" y1="0" x2=".32" y2="1"><stop offset="0" stop-color="${mid}"/><stop offset=".14" stop-color="${L}"/><stop offset=".45" stop-color="${lo}"/><stop offset=".56" stop-color="${mid}"/><stop offset=".86" stop-color="${L}"/><stop offset="1" stop-color="${mid}"/></linearGradient></defs><rect x="${x + 0.7}" y="${y + 1}" width="${w}" height="${h}" fill="#0006"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${mid}"/>${face(`${x},${y} ${x + b},${y + b} ${x + b},${Y - b} ${x},${Y}`, -90, 2, cool)}${face(`${x},${y} ${X},${y} ${X - b},${y + b} ${x + b},${y + b}`, 0, 2, cool)}${face(`${X},${y} ${X},${Y} ${X - b},${Y - b} ${X - b},${y + b}`, 90, 1.7, cool)}${face(`${x},${Y} ${x + b},${Y - b} ${X - b},${Y - b} ${X},${Y}`, 180, 1.7, cool)}<rect x="${x + b}" y="${y + b}" width="${w - 2 * b}" height="${h - 2 * b}" fill="url(#${g})" stroke="${hi}" stroke-width=".35"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${D}" stroke-width=".6"/>`;
  };
  const rod = y =>
    `<rect x="15" y="${y}" width="10" height="2" fill="${METAL.silver.lo}" stroke="${METAL.silver.D}" stroke-width=".5"/><path d="M15 ${y + 0.5}H25" stroke="${METAL.silver.L}" stroke-width=".5"/>`;
  const leaf = m => {
    const M = metal(m, 16, [-300, -400, 300, 450]);
    return `${M.defs}<g transform="translate(20 21) scale(.0365)">${oak(M, m == 'silver')}</g>`;
  };
  const stars = n => {
    const M = metal('silver', 0.45, [4, 8, 36, 32]),
      sz = [0, 14, 9.6, 6.7, 5.1][n];
    return (
      M.defs +
      Array.from({ length: n }, (_, k) => {
        const x = 20 + (k - (n - 1) / 2) * sz * 1.93,
          y = n == 1 ? 21.4 : 20.6;
        return `<g opacity=".55" transform="translate(.5 .7)" ${M.F}><circle cx="${n1(x)}" cy="${y}" r="${n1(sz * 0.5)}" fill="#000"/></g>${rose(n1(x), y, sz, sz * 0.4, 5, '#d5dce4', M.D, 0.55, 1)}`;
      }).join('')
    );
  };
  const art = [
    () => bar(14.8, 'gold'),
    () => bar(14.8, 'silver'),
    () => rod(12) + rod(26) + bar(5, 'silver') + bar(24.6, 'silver'),
    () => leaf('gold'),
    () => leaf('silver'),
    colonel,
    () => stars(1),
    () => stars(2),
    () => stars(3),
    () => stars(4),
  ][r]();
  return `<svg viewBox="0 0 40 40" width="48" height="48" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${art}</svg>`;
};
export { rankSvg };
