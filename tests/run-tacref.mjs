// TacRef (1.5.0-beta.1/2): the reader of TacRefDB.xml, the sound table, the radar files, the RWR of each entry, the scope, the sound plan
// and the TGA pictures. BMS files in tests/fixtures/tacref (gitignored): TacRefDB.xml, Falcon4_VCD/RCD/UCD.xml, Radar\*.dat (Data\Sim\Radar),
// F4SndTbl.textproto (the RWR rows), TacRData\*.tga.
import fs from 'node:fs';
import {
  parseTacRef,
  parseSoundTable,
  parseRadarDat,
  buildRwr,
  factsOf,
  bmsValues,
  gameTables,
  campaignVehicles,
  battalion,
  catOf,
  CATS,
  SUBS,
  alr93Text,
  priCode,
} from '../app/js/bmsdata/tacref.js';
import { flagSvg } from '../app/js/core/flags.js';
import { decodeTga } from '../app/js/bmsdata/tga.js';
import { scopeSvg, soundPlan, sayName, glyph, RWR_TYPES } from '../app/js/core/rwrscope.js';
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
  {
    const sh = {
      k: 'ship',
      rad: 'Type 381',
      m: [
        { label: 'Search', st: 'srch', sym: 'SHIP', band: 'E', snd: 'a' },
        { label: 'Tracking', st: 'track', sym: 'SHIP', band: 'E', snd: 'b' },
      ],
    };
    const s0 = scopeSvg('Kirov', sh, 0, '56'),
      s1 = scopeSvg('Kirov', sh, 1, '56'),
      sa6 = {
        k: 'sam',
        rad: '',
        m: [
          { label: 'Search', st: 'srch', sym: 'S', band: 'H', snd: 'a' },
          { label: 'Tracking', st: 'track', sym: 11, band: 'H', snd: 'b' },
        ],
      };
    ck(
      'the ship: one outline (one M, one Z)',
      (s0.svg.match(/d="M[^"]*Z"/g) || []).some(d => d.split('M').length == 2)
    );
    const sa6L = { ...sa6, m: [...sa6.m, { label: 'Launch', st: 'L', sym: 11, band: 'H', snd: 'b' }] };
    const call = (n, W, i, t = '56') => scopeSvg(n, W, i, t).brevity;
    ck(
      'brevity: the complete call (word, threat, two o clock)',
      s0.brevity == "Dirt, Ship Two o'clock" &&
        s1.brevity == "Mud, Ship Two o'clock" &&
        call('SA-6 Gainful (2K12)', sa6, 0) == "Dirt, SA-6 Two o'clock" &&
        call('Straight Flush (1S91)', sa6, 1, '93') == "Mud, SA-6 Two o'clock" &&
        call('SA-6 Gainful (2K12)', sa6L, 2) == "Singer, SA-6 Two o'clock" &&
        call('F-4E Phantom', w, 0) == "Nails, F-4 Two o'clock" &&
        call('F-4E Phantom', w, 1) == "Spike, F-4 Two o'clock" &&
        call('F-4E Phantom', w, 2) == "Spike, F-4 Two o'clock"
    );
    ck(
      'the names of the calls: no variant, no second name',
      [
        ['Mirage 2000-5F', 'Mirage 2000'],
        ['F/A-18C Hornet', 'F/A-18'],
        ['F-CK-1C Ching-Kuo', 'F-CK-1'],
        ['Eurofighter Typhoon', 'Typhoon'],
        ['Mitsubishi F-1', 'F-1'],
        ['Tornado IDS (GR.1)', 'Tornado'],
      ].every(([n, x]) => sayName(n, { k: 'air', m: [] }) == x) &&
        sayName('Bar Lock B (P-35)', { k: 'ewr', m: [] }) == 'Bar Lock'
    );
    ck('Carapace: the ship shows its outline', /d="M[^"]*Z"/.test(scopeSvg('Kirov', sh, 0, 'CA').svg));
    ck(
      'no symbol on the scope (52): no call',
      call('x', { k: 'ewr', rad: '', m: [{ label: 'Search', st: 'ewr', sym: 52, band: 'E', snd: '' }] }, 0) === ''
    );
    ck(
      'Nails on the ALR-56M: the NewAA tone; on the ALR-69: the radar tone',
      soundPlan(w.m[0], '56').tone == 'Twi\\ALR56\\ALR56_NewAA.ogg' && soundPlan(w.m[0], '69').tone == 'Twi\\f4.ogg'
    );
  }
  const rings = t =>
    [...scopeSvg('F-4E Phantom', w, 0, t).svg.matchAll(/<circle cx="80" cy="80" r="([\d.]+)"/g)]
      .map(m => +m[1])
      .sort((x, y) => x - y);
  ck(
    'ALR-56M and ALR-69: the bands between the rings are all of the same width (' + rings('56').join(' / ') + ')',
    ['56', '69'].every(t => (([a, b, c]) => Math.abs(c - b - (b - a)) < 0.1 && Math.abs(b - a - 2 * a) < 0.1)(rings(t)))
  );
  ck('the eight receivers, the ALR-56M first', RWR_TYPES.map(r => r[0]).join() == '56,56C,67,69,93,CA,S1,S3');
  {
    // the receivers of beta.10 (pictures of the user and of the Dash-34, 2026-12-22)
    const sc = (t, i, W = w, n = 'F-4E Phantom') => scopeSvg(n, W, i, t).svg,
      sam = { k: 'sam', rad: '', m: [{ label: 'Tracking', st: 'track', sym: 7, band: 'G', snd: 'b' }] },
      boat = { k: 'ship', rad: '', m: [{ label: 'Tracking', st: 'track', sym: 'SHIP', band: 'E', snd: 'b' }] },
      plan = (st, k, t, label = '') => soundPlan({ st, label, band: 'I', snd: 'Twi\\sa6.ogg' }, t, k);
    ck(
      'ALR-56C: the ALR-56M text, no diamond, a circle at launch, a ship is an N',
      sc('56C', 0, sam, 'SA-2').includes('>2</text>') &&
        !/<polygon/.test(sc('56C', 1)) &&
        /r="13"[^>]*><animate/.test(sc('56C', 2)) &&
        sc('56C', 0, boat, 'Kirov').includes('>N</text>')
    );
    ck('ALR-67: a square in place of the diamond', /<rect/.test(sc('67', 1)) && !/<polygon/.test(sc('67', 1)));
    ck('SPS-1000: the symbols of the ALR-69', sc('S1', 1).includes('>4</text>') && /<polygon/.test(sc('S1', 1)));
    const tail = v => v.slice(v.lastIndexOf('<polygon'));
    ck(
      'SPS-3000: the symbols and the sounds of the ALR-93 on its own scope',
      tail(sc('S3', 1)) == tail(sc('93', 1)) &&
        sc('S3', 1) != sc('93', 1) &&
        JSON.stringify(plan('L', 'sam', 'S3')) == JSON.stringify(plan('L', 'sam', '93'))
    );
    ck(
      'ALR-56C and ALR-67: new guy, lock, launch, once; SPS-1000: the radar tone, its own new guy and launch',
      ['56C', '67'].every(
        t =>
          /newguy/i.test(plan('nails', 'air', t).tone) &&
          /lock/i.test(plan('track', 'sam', t).tone) &&
          /launch/i.test(plan('L', 'sam', t).tone) &&
          plan('L', 'sam', t).once
      ) &&
        plan('track', 'sam', 'S1').tone == 'Twi\\sa6.ogg' &&
        /SPS1000_NewGuy/.test(plan('nails', 'air', 'S1').tone) &&
        /SPS1000_Launch/.test(plan('L', 'sam', 'S1').launch)
    );
    ck(
      'ALR-67: bands E to K',
      /does not see it/.test(scopeSvg('x', { ...sam, m: [{ ...sam.m[0], band: 'C' }] }, 0, '67').note)
    );
  }
  const sp = soundPlan({ st: 'L', snd: 'Twi\\sa6.ogg' }, '56'),
    tv = soundPlan({ st: 'tvmL', snd: 'Twi\\flaplid.ogg' }, '56'),
    ac = soundPlan({ st: 'acq', snd: 'Twi\\sa6acq.ogg' }, '69');
  ck(
    'Launch: tracking tone, launch tone and recycle (ALR-56M)',
    sp.tone == 'Twi\\sa6.ogg' &&
      sp.launch.endsWith('ALR56_Launch.ogg') &&
      sp.recycle.endsWith('ALR56_LaunchRecycle.ogg') &&
      !sp.gap
  );
  ck('TVM launch: no launch tone; ALR-93: no recycle', !tv.launch && !soundPlan({ st: 'L', snd: 'a' }, '93').recycle);
  {
    // Carapace (user, 2026-12-21): only its own tones
    const ca = (st, k, x = {}) => soundPlan({ st, label: '', band: 'I', snd: 'Twi\\sa6.ogg', ...x }, 'CA', k),
      is = (p, hz, loop) =>
        !!p && p.tone.endsWith('_' + hz + 'Hz.ogg') && p.gap == loop && p.once == !loop && !p.launch && !p.over;
    ck(
      'Carapace: search 500 Hz (aircraft, SAM, bomber), tracking 1000 Hz, missile M 2000 Hz, each one once',
      is(ca('nails', 'air'), 500, false) &&
        is(ca('srch', 'sam', { label: 'Search · Fan Song F' }), 500, false) &&
        is(ca('air', 'air', { bomber: true }), 500, false) &&
        is(ca('air', 'air'), 1000, false) &&
        is(ca('track', 'sam'), 1000, false) &&
        is(ca('arhA', 'arh'), 2000, false)
    );
    ck(
      'Carapace launch: SAM 2000 Hz in a loop with a pause, fighter 2000 Hz once; TVM: the tracking tone only; ARH fighter: the missile 2000 Hz once',
      is(ca('L', 'sam'), 2000, true) &&
        is(ca('L', 'air'), 2000, false) &&
        is(ca('tvmL', 'sam'), 1000, false) &&
        is(ca('arhA', 'air', { ms: 'Twi\\amraam.ogg' }), 2000, false)
    );
    ck(
      'Carapace: no sound in acquisition and out of its bands; the Active missile 2000 Hz',
      !ca('acq', 'sam', { label: 'Acquisition' }) &&
        is(ca('arhL', 'arh', { snd: '' }), 2000, false) &&
        !ca('ewr', 'ewr', { label: 'Search', band: 'A' })
    );
    // ALR-93 (user, 2026-12-21): its own three tones, once; the active radar missile in a loop; the frames of the symbols
    const p93 = (st, k, x = {}) => soundPlan({ st, label: '', band: 'I', snd: 'Twi\\sa6.ogg', ...x }, '93', k),
      is93 = (p, n, loop) =>
        !!p && p.tone == 'Twi\\ALR93\\ALR93_' + n + '.ogg' && p.gap == loop && p.once == !loop && !p.launch && !p.over;
    ck(
      'ALR-93: NewGuy, Spike, Launch once; the launch of an F-22 (AM) in a loop; SA-10 launch: Spike',
      is93(p93('nails', 'air'), 'NewGuy', false) &&
        is93(p93('srch', 'sam', { label: 'Search' }), 'NewGuy', false) &&
        is93(p93('air', 'air'), 'Spike', false) &&
        is93(p93('L', 'air'), 'Launch', false) &&
        is93(p93('L', 'sam'), 'Launch', false) &&
        is93(p93('arhA', 'air'), 'Launch', true) &&
        is93(p93('tvmL', 'sam'), 'Spike', false) &&
        !p93('acq', 'sam', { label: 'Acquisition' })
    );
    const one = (k, st, label, sym = 45) =>
        scopeSvg('x', { k, rad: '', m: [{ label, st, sym, band: 'I', snd: 'a', t: k == 'sam' ? 2 : 1 }] }, 0, '93').svg,
      pts = v => [...v.matchAll(/points="([^"]*)"/g)].map(m => m[1].trim().split(/\s+/).length).join();
    ck(
      'ALR-93 frames: aircraft search diamond and square, SAM search diamond only, tracking an octagon in the diamond, launch flashing',
      pts(one('air', 'nails', 'Search')) == '4' &&
        /<rect [^>]*width="24" height="24"/.test(one('air', 'nails', 'Search')) &&
        pts(one('sam', 'srch', 'Search', 7)) == '4' &&
        !/<rect/.test(one('sam', 'srch', 'Search', 7)) &&
        pts(one('air', 'air', 'Tracking')) == '4,8' &&
        !/<animate/.test(one('air', 'air', 'Tracking')) &&
        pts(one('air', 'L', 'Launch')) == '4,8' &&
        /<animate/.test(one('air', 'L', 'Launch')) &&
        one('air', 'arhA', 'Launch').includes('>AM</text>') &&
        one('sam', 'L', 'Launch', 7).includes('>2T</text>')
    );
    ck('ALR-93: a ship is FT', one('ship', 'track', 'Tracking', 'SHIP').includes('>FT</text>'));
    ck(
      'Carapace: the launch of an active radar missile shows the M with the four dots, no octagon',
      (v => v.includes('>M</text>') && pts(v) == '4' && (v.match(/r="1.8" fill="#4ade80"/g) || []).length == 4)(
        scopeSvg(
          'F-22A Raptor',
          { k: 'air', rad: '', m: [{ label: 'Launch', st: 'arhA', sym: 42, band: 'I', snd: 'a' }] },
          0,
          'CA'
        ).svg
      )
    );
    const w5 = { k: 'air', rad: 'X', m: [{ label: 'Search', st: 'nails', sym: 32, band: 'I', snd: 'a' }] },
      cs = scopeSvg('F-4E Phantom', w5, 0, 'CA').svg,
      c6 = scopeSvg(
        'SA-6',
        { k: 'sam', rad: '', m: [{ label: 'Tracking', st: 'track', sym: 11, band: 'H', snd: 'b' }] },
        0,
        'CA'
      ).svg;
    ck(
      'Carapace: the radar number in place of the X (F-4E 4, SA-6 6); Search of an aircraft: diamond and four dots',
      cs.includes('>4</text>') &&
        c6.includes('>6</text>') &&
        !cs.includes('>X<') &&
        (cs.match(/r="1.8" fill="#4ade80"/g) || []).length == 4
    );
  }
  ck('acquisition repeats with a pause; no sound: no plan', ac.gap && soundPlan({ st: 'acq', snd: '' }, '56') === null);

  // ALR-93 (1.5.0-beta.2): the own symbol of the radar file, the Threat Guide, the code of the PRI and the band
  ck(
    'ALR-93 override: -1 none, -120 = 20, 69 = E, 84 = T, 156 = symbol 156, -17 not read',
    alr93Text(-1) === '' &&
      alr93Text(null) === '' &&
      alr93Text(-120) === '20' &&
      alr93Text(-150) === '50' &&
      alr93Text(69) === 'E' &&
      alr93Text(84) === 'T' &&
      alr93Text(156) === 156 &&
      alr93Text(-17) === ''
  );
  ck(
    'PRI code (Dash-34 2.7.3.4.3): Square Pair 92, Fire Dome 03, CW2, limits 200 / 201, no PRI: none',
    priCode(2666, 'H', 'P') == '92' &&
      priCode(40, 'I', 'D') == '03' &&
      priCode(0, 'H', 'C') == 'CW2' &&
      priCode(200, 'G', 'P') == '02' &&
      priCode(201, 'G', 'P') == '12' &&
      priCode(10001, 'J', 'P') == '94' &&
      priCode(300, 'D', 'P') == '11' &&
      priCode(0, 'H', 'P') === ''
  );
  const dat = parseRadarDat(
    'Indx 9 - X\r\nCustomSymbolType 4\r\nPRIsearch1 2666\r\nTypesearch1 P\r\nBandsearch1 H\r\nRwrsymbolALR93Override -1\r\nRwrsymbolALR93Override 68\r\n'
  );
  ck(
    'radar file: the last ALR-93 override, the PRI and the kind of signal',
    dat.ov == 68 && dat.ps == 2666 && dat.ys == 'P' && parseRadarDat('Indx 3\n').ov === null
  );
  const one = (m, k) => ({ k, rad: '', m: [m] }),
    txt93 = (n, w, i) => [...scopeSvg(n, w, i || 0, '93').svg.matchAll(/<text[^>]*>([^<]*)</g)].map(x => x[1]).join('');
  ck(
    'ALR-93: the override of the radar file before the Threat Guide (A-50: 50, not 41), the hat stays',
    txt93('A-50 Mainstay', one({ label: 'X', st: 'air', sym: 53, band: 'I', snd: '', t: 1, a93: '50' }, 'air')) ==
      '50' &&
      /<path d="M[\d.]+ [\d.]+ L/.test(
        scopeSvg(
          'A-50 Mainstay',
          one({ label: 'X', st: 'air', sym: 53, band: 'I', snd: '', t: 1, a93: '50' }, 'air'),
          0,
          '93'
        ).svg
      ) &&
      txt93('A-50 Mainstay', one({ label: 'X', st: 'air', sym: 53, band: 'I', snd: '' }, 'air')) == '41'
  );
  const fc = { label: 'X', st: 'track', sym: 16, band: 'E', snd: '', t: 3, a93: 'K' },
    fcs = scopeSvg('Fire Can', one(fc, 'aaa'), 0, '93').svg;
  ck(
    'ALR-93: Fire Can K in a box, with T in tracking',
    txt93('Fire Can', one(fc, 'aaa')) == 'KT' && /<rect /.test(fcs)
  );
  const unk = scopeSvg(
    'x',
    one({ label: 'S', st: 'ewr', sym: 99, band: 'H', snd: '', t: 4, a93: '', pri: '92' }, 'ewr'),
    0,
    '93'
  );
  ck(
    'ALR-93: not in the library and not in the guide: the PRI code and a note',
    unk.svg.includes('>92</text>') && unk.note.startsWith('Not in the RWR library: the first digit')
  );
  const cw = scopeSvg(
    'x',
    one({ label: 'S', st: 'ewr', sym: 99, band: 'H', snd: '', t: 4, a93: '', pri: 'CW2' }, 'ewr'),
    0,
    '93'
  );
  ck(
    'ALR-93: a CW code has no sign on its left',
    cw.svg.includes('>CW2</text>') &&
      cw.note.includes('CW signal') &&
      !/<path d="M[\d.]+ [\d.]+ L[\d.]+ [\d.]+ L[\d.]+ [\d.]+" stroke/.test(cw.svg)
  );
  ck(
    'ALR-93: the search of a fire-control radar shows the symbol of that radar, not the one of the search radar before it',
    txt93(
      'x',
      {
        k: 'sys',
        rad: '',
        m: [
          { label: 'Search · A', st: 'ewr', sym: 70, band: 'C', snd: '', t: 4, n: 70, a93: '' },
          { label: 'Search · B', st: 'srch', sym: 'S', band: 'G', snd: '', t: 2, n: 11, a93: '' },
        ],
      },
      1
    ) == '6'
  );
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
      'Search · Flat Face B:ewr:70:C:flatface.ogg | Search · Straight Flush:srch:S:G:sa6acq.ogg | Acquisition:acq:11:H:sa6acq.ogg | Tracking:track:11:I:sa6.ogg | Launch:L:11:I:sa6.ogg'
);
const sa2 = by('SA-2 Guideline (S-75)');
ck(
  'SA-2: the Spoon Rest is band A and sounds as Side Net',
  sa2 && sa2.m[0].band == 'A' && sa2.m[0].snd == 'Twi\\sidenet.ogg' && sa2.m[0].sym == 52
);
const sa10 = by('SA-10 Grumble (S-300P)');
ck(
  'the RWR buttons start with Search, then the radar (no "<radar> · Search")',
  [...W.values()].every(w => w.m.every(m => !/ · Search$/.test(m.label)))
);
const a93 = (n, i) => {
  const e = E.find(x => x.n == n),
    w = e && W.get(e.i);
  return w ? [...scopeSvg(n, w, i, '93').svg.matchAll(/<text[^>]*>([^<]*)</g)].map(x => x[1]).join('') : '';
};
ck(
  'ALR-93 from the radar files: J-20 20, A-50 50, E-3A S, Rafale C R, Fire Can K, KT in tracking, SA-6 search 6',
  a93('J-20 Mighty Dragon', 0) == '20' &&
    a93('A-50 Mainstay', 1) == '50' &&
    a93('E-3A Sentry', 0) == 'S' &&
    a93('Rafale C', 0) == 'R' &&
    a93('Fire Can (Son-9)', 0) == 'K' &&
    a93('Fire Can (Son-9)', 1) == 'KT' &&
    a93('SA-6 Gainful (2K12)', 1) == '6'
);
ck('SA-10: TVM stages, no launch tone', sa10 && sa10.m.some(m => m.st == 'tvmL') && !sa10.m.some(m => m.st == 'L'));
const f4 = by('F-4E Phantom');
ck(
  'F-4E: Search, Tracking, Launch: ' + labels(f4),
  f4 && f4.k == 'air' && f4.m.map(m => m.label + ':' + m.st).join() == 'Search:nails,Tracking:air,Launch:L'
);
// beta.5 (user, 2026-12-21)
const sts = n =>
  by(n)
    ? by(n)
        .m.map(m => m.st)
        .join()
    : 'none';
ck(
  'Attack: no launch (A-6E, Tornado IDS GR.1)',
  sts('A-6E Intruder') == 'nails,air' && sts('Tornado IDS (GR.1)') == 'nails,air'
);
ck(
  'Attack with active radar missiles: AV-8B+ and Su-39 launch as an M',
  sts('AV-8B+ Harrier II') == 'nails,air,arhA' && sts('Su-39 Frogfoot') == 'nails,air,arhA'
);
ck(
  'A-4E and Su-17: radar with no tone in the game, no modes',
  by('A-4E Skyhawk').rad == 'AN/APQ-145' && !by('A-4E Skyhawk').m.length && !by('Su-17 Fitter').m.length
);
// 1.5.0-beta.118 (check of all the entries, decisions of the user)
{
  const say = (n, i, t) => {
      const w = by(n);
      return { ...scopeSvg(n, w, i, t), plan: soundPlan(w.m[i], t, w.k, n) };
    },
    all = [...W].map(([i, w]) => [E.find(e => e.i == i), w]),
    types = RWR_TYPES.map(t => t[0]);
  ck(
    'no sound with no symbol, on every receiver and for every entry',
    all.every(([e, w]) =>
      w.m.every((m, i) =>
        types.every(t => !/does not see|No symbol/.test(scopeSvg(e.n, w, i, t).note) || !soundPlan(m, t, w.k, e.n))
      )
    )
  );
  ck('the Spoon Rest is silent on the ALR-56M', !say('SA-2 Guideline (S-75)', 0, '56').plan);
  ck(
    'the Tu-95 sounds on the ALR-93, the only one with its symbol',
    !!say('Tu-95MS Bear', 0, '93').plan && !say('Tu-95MS Bear', 0, '56').plan
  );
  ck(
    'AWACS and JSTARS: one button, a search contact, Nails, the tone of the radar',
    ['A-50 Mainstay', 'E-2C Hawkeye', 'E-3A Sentry', 'E-8C Joint STARS'].every(n => {
      const w = by(n),
        s = say(n, 0, '56');
      return (
        w.m.length == 1 &&
        w.m[0].st == 'nails' &&
        /^Nails/.test(s.brevity) &&
        !/<polygon/.test(s.svg) &&
        s.plan.tone == w.m[0].snd
      );
    })
  );
  ck(
    'no launch for the aircraft with no air-to-air missile; the EA-18G keeps it (AMRAAM)',
    ['EA-6B Prowler', 'EF-111A Raven', 'RF-4C Phantom', 'Tornado ECR', 'MQ-9 Reaper'].every(
      n =>
        by(n)
          .m.map(m => m.label)
          .join() == 'Search,Tracking'
    ) && by('EA-18G Growler').m.length == 3
  );
  ck(
    'Tu-16: no symbol in the game file',
    types.every(t => /No symbol/.test(say('Tu-16 Badger', 0, t).note))
  );
}
ck(
  'Bombers: the radar name only, no search, no launch (B-52H, Tu-95MS)',
  sts('B-52H Stratofortress') == 'air' &&
    by('B-52H Stratofortress').m[0].label == 'AN/APQ-164' &&
    sts('Tu-95MS Bear') == 'air'
);
ck(
  'F-22 and AV-8B+ launch: the AMRAAM tone on the radar tone; F-4E launch: none',
  by('F-22A Raptor').m[2].ms == 'Twi\\amraam.ogg' &&
    soundPlan(by('AV-8B+ Harrier II').m[2], '56').over == 'Twi\\amraam.ogg' &&
    !by('F-4E Phantom').m[2].ms
);
ck(
  'AIM-120C: Active, then Tracking',
  by('AIM-120C AMRAAM')
    .m.map(m => m.label)
    .join() == 'Active,Tracking'
);
ck('Gepard: guns only, no launch', sts('Gepard') == 'srch,track');
ck('SA-19: search, tracking and launch', sts('SA-19 Grison (2K6)') == 'srch,track,L');
ck('SA-13: Snap Shot search only, no launch', sts('SA-13 Gopher (9K35)') == 'srch');
ck('SA-9: the Dog Ear note', /Dog Ear radar is not on the TELAR/.test(by('SA-9 Gaskin (9K31)').note));
const kir = by('TARKR Kirov class');
ck(
  'Kirov: search longtrack, acquisition sidenet, tracking sa2 (the naval radar file)',
  kir &&
    kir.m.map(m => m.label + ':' + m.snd).join() ==
      'Search:Twi\\longtrack.ogg,Acquisition:Twi\\sidenet.ogg,Tracking:Twi\\sa2.ogg'
);
ck(
  'SAM missiles: SA-2 (V-750) uses the FCR, SA-7 is IR',
  by('SA-2 (V-750)').k == 'fcr' && by('SA-7 Grail (9K32)').k == 'ir'
);
ck('Fan Song F keeps its search mode', sts('Fan Song F (SNR-75)') == 'srch,acq,track,L');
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
const txt = f => rd(f).toString('latin1');
const T = gameTables({
    vcd: txt('Falcon4_VCD.xml'),
    rcd: txt('Falcon4_RCD.xml'),
    ucd: txt('Falcon4_UCD.xml'),
    wcd: txt('Falcon4_WCD.xml'),
  }),
  val = (n, k) => {
    const e = E.find(x => x.n == n || x.n.startsWith(n + ' (')),
      v = bmsValues(e, T, factsOf(e)).find(x => x[0] == k);
    return v ? v[1] : '';
  };
ck(
  'F-4E: the text gives the ceiling, the game the radar',
  fx.some(f => f[0] == 'Ceiling') && val('F-4E Phantom', 'Radar') == 'AN/APQ-120'
);
ck('F-16CM Block 50: internal fuel 7,162 lb', val('F-16CM Block 50', 'Internal fuel').startsWith('7,162 lb'));
ck('T-72: its weapons, each one once', val('T-72', 'Weapons') == '125mm AP, 125mm HE, 12.7mm, 7.62mm MG, 125mm HEAT');
ck(
  'SA-6: radar guidance; Bar Lock B: detection range in NM and km',
  val('SA-6 Gainful', 'Guidance') == 'Radar' && val('Bar Lock B', 'Detection range') == '135 nm (250 km)'
);
ck(
  'no missile warner or dispenser as a radar, no "from the BMS tables", no empty value',
  E.every(e => bmsValues(e, T, factsOf(e)).every(([k, v]) => k && v && !/MAWS|^UV-|BMS tables|^-/.test(v)))
);
{
  // the vehicles of a campaign: 2 is our side, 1 our friend, 6 at war with us, 5 (China) only unfriendly, 7 neutral
  const st = Array.from({ length: 8 }, () => Array(8).fill(3));
  st[2][1] = st[1][2] = 1;
  st[2][6] = st[6][2] = 5;
  st[2][5] = st[5][2] = 4;
  const U = new Map([
      [10, [100]],
      [11, [101, 102]],
      [12, [103]],
      [13, [104]],
      [14, [105]],
    ]),
    C = {
      stance: st,
      units: [
        [1, 10],
        [6, 11],
        [5, 12],
        [7, 13],
        [2, 14],
      ].map(([owner, i]) => ({ owner, c: { i }, spot: 0 })),
    },
    set = () => [...campaignVehicles(C, 2, U).keys()].sort().join();
  ck(
    'campaign: our side, friends and the side at war, not spotted too; China (unfriendly) and a neutral side not',
    set() == '100,101,102,105'
  );
  st[5][6] = 1;
  ck('China allied with the side at war (PSIKorea, EvilKorea): its vehicles too', set() == '100,101,102,103,105');
  st[5][6] = 2;
  ck('China only a friend of it (EvilIron): not', set() == '100,101,102,105');
  st[5][1] = 5;
  ck(
    'China at war with a friend of ours only (the trigger PRC - ROK): its vehicles too',
    set() == '100,101,102,103,105'
  );
  st[5][1] = 4;
  st[5][2] = 5;
  ck('China at war with us: its vehicles too', set() == '100,101,102,103,105');
  for (const r of st) r.forEach((v, j) => v >= 4 && (r[j] = 0));
  ck('no side at war in the file (a TE): the hostile sides', set() == '100,101,102,103,105');
  C.units.push({ owner: 1, c: { i: 14 }, spot: 0 });
  ck('the sides that have a vehicle, in order', campaignVehicles(C, 2, U).get(105).join() == '1,2');
  // the SA-2 battalion 313 of EvilIron: 4 of 6 launchers, no Fan Song (slot 3), 1 of 2 ZSU
  const B = battalion(T, 313, 0),
    A = battalion(T, 313, null);
  ck(
    'battalion: one row for each type, in order; roster 0 = none left, no roster = all',
    B[0].ct == 710 &&
      B[0].all == 6 &&
      B.every(r => r.left == 0) &&
      A.every(r => r.left == r.all && r.all > 0) &&
      new Set(B.map(r => r.ct)).size == B.length
  );
  const R1 = battalion(T, 313, (2 << 0) | (1 << 2) | (1 << 4) | (1 << 6));
  ck(
    'battalion: the slots of the same vehicle add up (2 + 1 + 1 of 6)',
    R1[0].left == 4 && R1[1].left == 1 && R1[1].all == 1
  );
  ck(
    'battalion: slot 15 of the roster (sign bit) and an unknown class',
    battalion({ slots: new Map([[1, [{ slot: 15, ct: 9, n: 3 }]]]) }, 1, -1 << 30)[0].left == 3 &&
      battalion(T, 99999, 0).length == 0
  );
  ck(
    'flags: a drawing for the sides of Korea, three letters for another',
    ['U.S.', 'ROK', 'Japan', 'CIS', 'PRC', 'DPRK', 'NATO'].every(n => flagSvg(n).startsWith('<svg')) &&
      flagSvg('Syria <x').includes('>SYR<')
  );
  ck('no campaign: nothing', campaignVehicles(null, 2, U).size == 0);
}
for (const p of ['F4E', 'SA6', 'AIM120C']) {
  const im = decodeTga(rd('TacRData/' + p + '.tga'));
  ck(
    'picture ' + p + ': 320 x 151 or so, not empty',
    im && im.width > 100 && im.height > 100 && im.data.some((v, j) => j % 4 != 3 && v > 20)
  );
}
done();
