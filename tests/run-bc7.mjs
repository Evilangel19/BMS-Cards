// The BC7 files of the kneeboard (core/bc7.js): the header that BMS reads (sRGB), the size of all the levels, and the colours read back by a decoder of
// its own; Paper white (core/tone.js): the white asked, no hue changed, never together with the Cockpit tone.
import { mipHalf, toBC7 } from '../app/js/core/bc7.js';
import { inkRGBA, PAPER, paperLUT } from '../app/js/core/tone.js';

let bad = 0,
  n = 0;
const ok = (name, cond) => {
  n++;
  if (!cond) {
    bad++;
    console.log('FAIL', name);
  }
};
const WT = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
// a block of mode 6 -> 16 pixels [r, g, b, a], bit by bit as the format says
function block(b, o) {
  let p = 0;
  const bits = k => {
    let v = 0;
    for (let i = 0; i < k; i++, p++) v |= ((b[o + (p >> 3)] >> (p & 7)) & 1) << i;
    return v;
  };
  if (bits(7) != 64) throw new Error('not mode 6');
  const e = [];
  for (let c = 0; c < 4; c++) e.push([bits(7), bits(7)]);
  const q = [bits(1), bits(1)];
  return Array.from({ length: 16 }, (_, k) => bits(k ? 4 : 3)).map(i =>
    e.map(([x, y]) => ((64 - WT[i]) * (x * 2 + q[0]) + WT[i] * (y * 2 + q[1]) + 32) >> 6)
  );
}
function read(b, W, o = 148) {
  const d = new Uint8Array(W * W * 4);
  for (let y = 0; y < W; y += 4)
    for (let x = 0; x < W; x += 4, o += 16)
      block(b, o).forEach((c, k) => d.set(c, ((y + (k >> 2)) * W + x + (k & 3)) * 4));
  return d;
}
const pic = (W, f) => {
  const d = new Uint8ClampedArray(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) d.set([...f(x, y), 255], (y * W + x) * 4);
  return d;
};
const W = 64;
// every grey and a colour of each, a block for each one
const flat = pic(W, (x, y) => {
  const v = (y >> 2) * 16 + (x >> 2);
  return [v, 255 - v, (v * 7) & 255];
});
const f = toBC7(W, flat),
  dv = new DataView(f.buffer);
ok('header: DX10, BC7_UNORM_SRGB, 7 levels', dv.getUint32(84, true) == 0x30315844 && dv.getUint32(128, true) == 99);
ok(
  'the size: header and all the levels',
  dv.getUint32(28, true) == 7 && f.length == 148 + 16 * (256 + 64 + 16 + 4 + 1 + 1 + 1)
);
const worst = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
ok('a block of one colour: within 1, opaque (' + worst(read(f, W), flat) + ')', worst(read(f, W), flat) <= 1);
// text: black strokes with soft edges on white, on a pale yellow and on red
const text = pic(W, (x, y) => {
    const t = [0, 0.5, 1, 1, 0.3][(x + y) % 5],
      g = [
        [255, 255, 255],
        [255, 246, 194],
        [204, 0, 0],
      ][Math.floor(x / 24)];
    return g.map(v => Math.round(v * (1 - t)));
  }),
  tx = read(toBC7(W, text), W);
ok('text on a colour: within 9 (' + worst(tx, text) + ')', worst(tx, text) <= 9);
const ramp = pic(W, (x, y) => [x * 4, 255 - y * 4, 128]),
  rm = read(toBC7(W, ramp), W);
let se = 0;
rm.forEach((v, i) => (se += (v - ramp[i]) ** 2));
ok('soft colours: over 38 dB', 10 * Math.log10((255 * 255) / (se / (W * W * 3))) > 38);
// the mipmaps: a plain mean on a light page, to the light side on a dark one, each page of the file on its own
const m = mipHalf(
  pic(8, x => (x & 1 ? [255, 255, 255] : [0, 0, 0])),
  8,
  [false, true]
);
ok('mipmap: light page 128, dark page lighter (' + m[0] + ' ' + m[12] + ')', m[0] == 128 && m[12] > 170);

const L = paperLUT(PAPER);
ok('Paper white: 255 becomes 215, 0 stays 0, 255 asked changes nothing', L[255] == 215 && L[0] == 0);
ok(
  '...at 255 nothing changes',
  paperLUT(255).every((v, i) => v == i)
);
const li = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  rat = [194, 65, 120].map(v => li(L[v] / 255) / li(v / 255));
ok('...one factor for the three channels in linear light', Math.max(...rat) / Math.min(...rat) < 1.03);
const one = () => new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255]);
ok('inkRGBA: Paper white on', inkRGBA(one(), 2, 1, { paper: 215 })[0] == 215);
ok('...off', inkRGBA(one(), 2, 1, { paper: 0 })[0] == 255);
console.log(bad ? `${bad} of ${n} BC7 checks failed` : `OK - ${n} BC7 checks`);
process.exit(bad ? 1 : 0);
