// TacRef (1.5.0-beta.1): the reader of TacRefDB.xml, the sound table, the radar files, the RWR of each entry, the scope, the sound plan
// and the TGA pictures. BMS files in tests/fixtures/tacref (gitignored): TacRefDB.xml, Falcon4_VCD/RCD/UCD.xml, Radar\*.dat (Data\Sim\Radar),
// F4SndTbl.textproto (the RWR rows), TacRData\*.tga.
import fs from 'node:fs';
import {
  parseTacRef,
  parseSoundTable,
  parseRadarDat,
  buildRwr,
  factsOf,
  bmsFields,
  catOf,
  CATS,
  SUBS,
} from '../app/js/bmsdata/tacref.js';
import { decodeTga } from '../app/js/bmsdata/tga.js';
import { scopeSvg, soundPlan, glyph, RWR_TYPES } from '../app/js/core/rwrscope.js';
import { has, skip } from './fixture.mjs';

let n = 0,
  bad = 0;
const ck = (name, ok) => {
  n++;
  if (!ok) {
    bad++;
    console.log('FAIL', name);
  }
};
const done = () => {
  console.log(bad ? 'tacref: ' + bad + ' FAILED' : 'tacref: ' + n + '/' + n + ' checks passed');
  process.exit(bad ? 1 : 0);
};

// ---- without BMS files
{
  const T = parseSoundTable(
    '# x\r\nCommon\\none.ogg\t0\t0\r\n# 1\r\n\r\nTwi\\mig21.ogg\t0\r\n# 186\r\nTwi\\sa2.ogg\t0\r\n'
  );
  ck(
    'sound table, old .txt: one row per index, the comments are not counted',
    T.get(0) == 'Common\\none.ogg' && T.get(2) == 'Twi\\sa2.ogg'
  );
  const P = parseSoundTable(
    'sfx_defs {\r\n  filename: "Twi\\\\ALR56\\\\ALR56_Launch.ogg"\r\n  cone_outside_angle_deg: 180 # x\r\n  index: 405 \r\n}\r\n'
  );
  ck(
    'sound table, .textproto: the index of the block, one backslash',
    P.get(405) == 'Twi\\ALR56\\ALR56_Launch.ogg' && P.size == 1
  );
  ck('a file that is not a radar file gives null', parseRadarDat('hello') === null);
  const d = parseRadarDat(
    'Indx 12 - Fan Song F - FCR (SA-2)\nCustomSymbolType 2\nRwrsoundsearch1 296\nRwrsoundguide 93\nRwrsymbolsearch1 7\nBandguide G\n'
  );
  ck(
    'radar file: index, kind, symbol, sounds, band',
    d.idx == 12 && d.t == 2 && d.s == 7 && d.ss == 296 && d.sg == 93 && d.bg == 'G' && d.bs == '?'
  );
  const x = parseTacRef(
    '<TacRefData Num="0"><MainData><SubCategoryId>8240</SubCategoryId><ClassTable>16</ClassTable><Name>SA-6   Gainful</Name><PicName>SA6</PicName></MainData>' +
      '<CategoryData Num="0"><CategoryTitle>General</CategoryTitle><CategoryDescription>\nOrigin: Russia\nType: Mobile Launcher\n\n\n</CategoryDescription></CategoryData>' +
      '<DescriptionData>\nThe SA-6&apos;s radar.\n</DescriptionData><RwrData><Image>17</Image><SearchTone>0</SearchTone><LockTone>163</LockTone><Name>Search</Name></RwrData>' +
      '<RwrData><Image>0</Image><Name>No Radar</Name></RwrData></TacRefData><TacRefData Num="1"><MainData><SubCategoryId>8710</SubCategoryId><Name>Other</Name></MainData></TacRefData>'
  );
  ck(
    'TacRef: name with one space, sub-category, picture, the "Other" category hidden',
    x.length == 1 && x[0].n == 'SA-6 Gainful' && x[0].c == 8240 && x[0].p == 'SA6'
  );
  ck(
    'TacRef: the entities of the text, the empty lines at the end of a section dropped',
    x[0].d == "The SA-6's radar." && x[0].s[0][1].join('|') == 'Origin: Russia|Type: Mobile Launcher'
  );
  ck('TacRef: "No Radar" is not an RWR mode', x[0].r.length == 1 && x[0].r[0][2] == 163);
  ck(
    'facts: origin and type of a vehicle',
    factsOf(x[0])
      .map(f => f[0])
      .join() == 'Origin,Type'
  );
  ck(
    'every sub-category has a category',
    Object.keys(SUBS).every(s => CATS[Math.floor(s / 100) * 100])
  );
  // TGA: 2 x 1, 16 bits, bottom-up: red then blue
  const t = new Uint8Array(18 + 4);
  t[2] = 2;
  t[12] = 2;
  t[14] = 1;
  t[16] = 16;
  t.set([0x00, 0x7c, 0x1f, 0x00], 18);
  const im = decodeTga(t);
  ck(
    'TGA 16 bits: size and colours (5-5-5)',
    im && im.width == 2 && im.data[0] == 255 && im.data[2] == 0 && im.data[4] == 0 && im.data[6] == 255
  );
  ck(
    'TGA: a colour-mapped or broken file gives null',
    decodeTga(new Uint8Array(10)) === null && decodeTga(Object.assign(new Uint8Array(30), { 1: 1, 2: 1 })) === null
  );
  const w = {
    k: 'air',
    rad: 'APG-120',
    m: [
      { label: 'Nails', st: 'nails', sym: 32, band: 'I', snd: 'Twi\\f4.ogg' },
      { label: 'APG', st: 'air', sym: 32, band: 'I', snd: 'Twi\\f4.ogg' },
      { label: 'Launch', st: 'L', sym: 32, band: 'I', snd: 'Twi\\f4.ogg' },
    ],
  };
  const nails = scopeSvg('F-4E Phantom', w, 0, '56').svg,
    paint = scopeSvg('F-4E Phantom', w, 1, '56').svg,
    launch = scopeSvg('F-4E Phantom', w, 2, '56').svg;
  ck('Nails: the symbol on the outer ring, no diamond', nails.includes('>4</text>') && !/<polygon/.test(nails));
  ck(
    'an aircraft painting: diamond; launch: diamond and the flashing circle',
    /<polygon/.test(paint) && /<circle cx="[\d.]+" cy="[\d.]+" r="13"[^>]*><animate/.test(launch)
  );
  const w2 = { k: 'air', rad: 'X', m: [{ label: 'X', st: 'nails', sym: 36, band: 'I', snd: '' }] },
    hat = s => (s.match(/<path d="M([\d.]+) [\d.]+ L[\d.]+ [\d.]+ L([\d.]+)/) || []).slice(1).map(Number);
  const h1 = hat(nails),
    h2 = hat(scopeSvg('F-15A Eagle', w2, 0, '56').svg);
  ck(
    'the hat of an aircraft is as wide with two digits as with one (F-4E)',
    h1.length == 2 && h2.length == 2 && h1[1] - h1[0] == h2[1] - h2[0] && h1[1] - h1[0] == 12
  );
  ck(
    'band A (Spoon Rest): no symbol and the note says why',
    scopeSvg(
      'x',
      { k: 'ewr', rad: '', m: [{ label: 'S', st: 'ewr', sym: 52, band: 'A', snd: '' }] },
      0,
      '56'
    ).note.startsWith('Band A')
  );
  ck('symbol 52: no symbol on the RWR', glyph('x', 52, 'ewr', '56') === '' && glyph('x', 52, 'ewr', '93') === '');
  ck('the four receivers', RWR_TYPES.map(r => r[0]).join() == '56,69,93,CA');
  const sp = soundPlan({ st: 'L', snd: 'Twi\\sa6.ogg' }, '56'),
    tv = soundPlan({ st: 'tvmL', snd: 'Twi\\flaplid.ogg' }, '56'),
    ac = soundPlan({ st: 'acq', snd: 'Twi\\sa6acq.ogg' }, '93');
  ck(
    'Launch: tracking tone, launch tone and recycle (ALR-56M)',
    sp.tone == 'Twi\\sa6.ogg' &&
      sp.launch.endsWith('ALR56_Launch.ogg') &&
      sp.recycle.endsWith('ALR56_LaunchRecycle.ogg') &&
      !sp.gap
  );
  ck(
    'TVM launch: no launch tone; ALR-93: no recycle; Carapace: no launch tone',
    !tv.launch && !soundPlan({ st: 'L', snd: 'a' }, '93').recycle && !soundPlan({ st: 'L', snd: 'a' }, 'CA').launch
  );
  ck('acquisition repeats with a pause; no sound: no plan', ac.gap && soundPlan({ st: 'acq', snd: '' }, '56') === null);
}

// ---- the BMS files
const F = 'tacref/';
if (!has(F + 'TacRefDB.xml') || !has(F + 'Falcon4_RCD.xml')) {
  skip(F + 'TacRefDB.xml', 'TacRef of BMS 4.38');
  done();
}
const rd = f => fs.readFileSync(new URL('./fixtures/' + F + f, import.meta.url));
const E = parseTacRef(new TextDecoder('latin1').decode(rd('TacRefDB.xml')));
ck('745 entries without "Other" (752 in BMS 4.38.2)', E.length == 745);
ck(
  'every category has entries',
  Object.keys(CATS).every(c => E.some(e => catOf(e) == +c))
);
ck(
  'the degree sign of the ISO-8859-1 file is read',
  E.some(e => e.d.includes('°') || e.s.some(s => s[1].some(l => l.includes('°'))))
);
const dir = new URL('./fixtures/' + F + 'Radar/', import.meta.url);
const dats = fs.readdirSync(dir).map(f => parseRadarDat(fs.readFileSync(new URL(f, dir), 'latin1')));
const snd = parseSoundTable(rd('F4SndTbl.textproto').toString('latin1'));
const t0 = Date.now();
const W = buildRwr(E, {
  vcd: rd('Falcon4_VCD.xml').toString('latin1'),
  rcd: rd('Falcon4_RCD.xml').toString('latin1'),
  ucd: rd('Falcon4_UCD.xml').toString('latin1'),
  dats,
  snd,
});
const ms = Date.now() - t0;
const by = n => W.get((E.find(e => e.n == n) || {}).i) || null,
  labels = w =>
    w
      ? w.m.map(m => m.label + ':' + m.st + ':' + m.sym + ':' + m.band + ':' + m.snd.replace(/^Twi\\/, '')).join(' | ')
      : '';
ck('the RWR of all the entries in less than 1.5 s (' + ms + ' ms)', ms < 1500);
const sa6 = by('SA-6 Gainful (2K12)');
ck(
  'SA-6: Flat Face search, Straight Flush search, acquisition, tracking, launch, with their sounds: ' + labels(sa6),
  sa6 &&
    sa6.k == 'sys' &&
    labels(sa6) ==
      'Search · Flat Face B:ewr:70:C:flatface.ogg | Straight Flush · Search:srch:S:G:sa6acq.ogg | Acquisition:acq:11:H:sa6acq.ogg | Tracking:track:11:I:sa6.ogg | Launch:L:11:I:sa6.ogg'
);
const sa2 = by('SA-2 Guideline (S-75)');
ck(
  'SA-2: the Spoon Rest is band A and sounds as Side Net',
  sa2 && sa2.m[0].band == 'A' && sa2.m[0].snd == 'Twi\\sidenet.ogg' && sa2.m[0].sym == 52
);
const sa10 = by('SA-10 Grumble (S-300P)');
ck('SA-10: TVM stages, no launch tone', sa10 && sa10.m.some(m => m.st == 'tvmL') && !sa10.m.some(m => m.st == 'L'));
const f4 = by('F-4E Phantom');
ck(
  'F-4E: Nails first, then the radar, then Launch: ' + labels(f4),
  f4 && f4.k == 'air' && f4.m.map(m => m.st).join() == 'nails,air,L' && f4.m[1].label == 'AN/APQ-120'
);
ck('F-22: launch as an M in tracking', by('F-22A Raptor') && by('F-22A Raptor').m[2].st == 'arhA');
const j20 = by('J-20 Mighty Dragon');
ck(
  'J-20: symbol 74 = J on the ALR-56M',
  j20 && j20.m[0].sym == 74 && glyph('J-20 Mighty Dragon', 74, 'air', '56') == 'J'
);
const amr = by('AIM-120C AMRAAM');
ck(
  'AIM-120C: active radar, in the air and tracking with the AMRAAM tone',
  amr && amr.k == 'arh' && amr.m[1].snd == 'Twi\\amraam.ogg'
);
ck(
  'AIM-7M: semi-active, AA-9 (R-33): semi-active',
  (by('AIM-7M Sparrow') || {}).k == 'sarh' &&
    E.filter(e => /R-33/.test(e.n))
      .map(e => W.get(e.i))
      .every(w => w && w.k == 'sarh')
);
ck(
  'AIM-9M: IR, AIM-92 Stinger: IR (the TacRef says Active)',
  (by('AIM-9M Sidewinder') || {}).k == 'ir' && (by('AIM-92 Stinger') || {}).k == 'ir'
);
ck('ZU-23: optical; ZSU-57-2: optical', (by('ZU-23') || {}).k == 'opt' && (by('ZSU-57-2') || {}).k == 'opt');
ck(
  'S-60: the Fire Can of its battalion; GDF-005: the Skyguard',
  (by('S-60 / Type 59') || {}).rad == 'Fire Can (SON-9)' && (by('GDF-005 Oerlikon 35mm') || {}).rad == 'Skyguard'
);
ck('ZSU-23-4: its own Gun Dish', (by('ZSU-23-4 Shilka') || {}).k == 'aaa');
ck(
  'M977 HEMTT, OE-349 AMG, AN/MSQ-104, 54K6E: no RWR',
  ['M977 HEMTT', 'OE-349 AMG', 'AN/MSQ-104', '54K6E Baikal'].every(x => E.find(e => e.n == x) && !by(x))
);
const sa13 = by('SA-13 Gopher (9K35)');
ck(
  'SA-13: the Snap Shot in band K, no launch (IR missiles)',
  sa13 && sa13.irl && sa13.m.every(m => m.st != 'L') && sa13.m[0].band == 'K'
);
ck('T-72: no RWR', E.find(e => e.n == 'T-72') && !by('T-72'));
const withSnd = [...W.values()].flatMap(w => w.m).filter(m => m.snd).length,
  all = [...W.values()].flatMap(w => w.m).length;
ck('most modes have a sound (' + withSnd + ' of ' + all + ')', withSnd / all > 0.85);
ck(
  'a TacRef entry with no ClassTable radar and no RWR data has no RWR (bombs)',
  E.filter(e => catOf(e) == 8500).every(e => !W.get(e.i))
);
const fx = factsOf(f4 && E.find(e => e.n == 'F-4E Phantom'));
ck(
  'F-4E facts and the BMS fields without double names',
  fx.some(f => f[0] == 'Ceiling') &&
    !bmsFields(
      E.find(e => e.n == 'F-4E Phantom'),
      fx
    ).includes('Ceiling')
);
for (const p of ['F4E', 'SA6', 'AIM120C']) {
  const im = decodeTga(rd('TacRData/' + p + '.tga'));
  ck(
    'picture ' + p + ': 320 x 151 or so, not empty',
    im && im.width > 100 && im.height > 100 && im.data.some((v, j) => j % 4 != 3 && v > 20)
  );
}
done();
