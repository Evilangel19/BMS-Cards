// @ts-check
// DDS encoder of the kneeboard pages in BC7 with mipmaps (toBC7): the best quality, the size of DXT5. W = side in pixels, d = RGBA bytes of a W x W picture.
// The file says that its colours are sRGB (BC7_UNORM_SRGB in the DX10 header), which the header of DXT1 and DXT5 cannot say: BMS reads those as linear
// values and shows the midtones too light (tried in the game by the user, 2026-12-25: F-16, in the sun, in the shade and at night). So a BC7 page needs
// no Cockpit tone; with one it would be corrected twice.
// Only mode 6 of BC7 is used: two colours of 7 bits + 1 and 16 steps between them (DXT: 5-6-5 bits and 4 steps). On the cards it gives about 10 dB more
// than DXT5. The last bit of each colour is always 1, so the page stays opaque (alpha 255) and black is 1.
const WT = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64]; // the weights of the 16 steps (BC7 format)
const HEAD = 148; // the DDS header (128) and its DX10 part (20)

// work space of one block: the pixels, the two colours tried, the indices tried and the best ones
const px = new Float64Array(48),
  P = new Float64Array(48),
  idx = new Uint8Array(16),
  best = new Uint8Array(16),
  ea = [0, 0, 0],
  eb = [0, 0, 0],
  ba = [0, 0, 0],
  bb = [0, 0, 0];
const q7 = v => Math.max(0, Math.min(127, Math.round((v - 1) / 2)));

// the indices of the pixels between ea and eb (7 bits each): the error
function fit() {
  for (let j = 0; j < 16; j++)
    for (let c = 0; c < 3; c++) P[j * 3 + c] = ((64 - WT[j]) * (ea[c] * 2 + 1) + WT[j] * (eb[c] * 2 + 1) + 32) >> 6;
  const dr = P[45] - P[0],
    dg = P[46] - P[1],
    db = P[47] - P[2],
    n2 = dr * dr + dg * dg + db * db;
  let err = 0;
  for (let k = 0; k < 16; k++) {
    const r = px[k * 3],
      g = px[k * 3 + 1],
      b = px[k * 3 + 2],
      // the place of the pixel along the two colours, then the steps around it
      t = n2 ? Math.round((((r - P[0]) * dr + (g - P[1]) * dg + (b - P[2]) * db) / n2) * 15) : 0,
      lo = Math.max(0, Math.min(14, t - 1)),
      hi = n2 ? Math.min(15, Math.max(1, t + 1)) : 0;
    let bd = 1e12,
      bi = 0;
    for (let j = n2 ? lo : 0; j <= hi; j++) {
      const x = r - P[j * 3],
        y = g - P[j * 3 + 1],
        z = b - P[j * 3 + 2],
        e = x * x + y * y + z * z;
      if (e < bd) {
        bd = e;
        bi = j;
      }
    }
    idx[k] = bi;
    err += bd;
  }
  return err;
}
function keep() {
  for (let c = 0; c < 3; c++) {
    ba[c] = ea[c];
    bb[c] = eb[c];
  }
  best.set(idx);
}

// the two colours and the indices of the block in px -> ba, bb, best
function solve(flat) {
  if (flat) {
    // one colour: the two neighbours with the last bit 1; halfway between them is an even value
    for (let c = 0; c < 3; c++) {
      const v = px[c];
      ea[c] = Math.max(0, Math.ceil(v / 2) - 1);
      eb[c] = v & 1 ? ea[c] : Math.min(127, v >> 1);
      if (v & 1) ea[c] = eb[c] = v >> 1;
    }
    fit();
    keep();
    return;
  }
  let mr = 0,
    mg = 0,
    mb = 0;
  for (let k = 0; k < 48; k += 3) {
    mr += px[k];
    mg += px[k + 1];
    mb += px[k + 2];
  }
  mr /= 16;
  mg /= 16;
  mb /= 16;
  let rr = 0,
    rg = 0,
    rb = 0,
    gg = 0,
    gb = 0,
    b2 = 0;
  for (let k = 0; k < 48; k += 3) {
    const r = px[k] - mr,
      g = px[k + 1] - mg,
      b = px[k + 2] - mb;
    rr += r * r;
    rg += r * g;
    rb += r * b;
    gg += g * g;
    gb += g * b;
    b2 += b * b;
  }
  // the main axis of the colours: it starts from the channel that changes most (a start across the axis would never find it)
  let vr = rr >= gg && rr >= b2 ? rr : gg >= b2 ? rg : rb,
    vg = rr >= gg && rr >= b2 ? rg : gg >= b2 ? gg : gb,
    vb = rr >= gg && rr >= b2 ? rb : gg >= b2 ? gb : b2;
  for (let it = 0; it < 6; it++) {
    const r = rr * vr + rg * vg + rb * vb,
      g = rg * vr + gg * vg + gb * vb,
      b = rb * vr + gb * vg + b2 * vb,
      m = Math.max(Math.abs(r), Math.abs(g), Math.abs(b)) || 1;
    vr = r / m;
    vg = g / m;
    vb = b / m;
  }
  const n2 = vr * vr + vg * vg + vb * vb || 1;
  let lo = 1e9,
    hi = -1e9;
  for (let k = 0; k < 48; k += 3) {
    const t = ((px[k] - mr) * vr + (px[k + 1] - mg) * vg + (px[k + 2] - mb) * vb) / n2;
    if (t < lo) lo = t;
    if (t > hi) hi = t;
  }
  let A = [mr + vr * lo, mg + vg * lo, mb + vb * lo],
    B = [mr + vr * hi, mg + vg * hi, mb + vb * hi],
    be = 1e12;
  // then least squares: the two colours that best explain the pixels with their present steps, while it gets better
  for (let it = 0; it < 4; it++) {
    for (let c = 0; c < 3; c++) {
      ea[c] = q7(A[c]);
      eb[c] = q7(B[c]);
    }
    const e = fit();
    if (e >= be) break;
    be = e;
    keep();
    if (!e) break;
    let aa = 0,
      ab = 0,
      bq = 0;
    const xa = [0, 0, 0],
      xb = [0, 0, 0];
    for (let k = 0; k < 16; k++) {
      const w = WT[idx[k]] / 64,
        u = 1 - w;
      aa += u * u;
      ab += u * w;
      bq += w * w;
      for (let c = 0; c < 3; c++) {
        xa[c] += u * px[k * 3 + c];
        xb[c] += w * px[k * 3 + c];
      }
    }
    const det = aa * bq - ab * ab;
    if (Math.abs(det) < 1e-6) break;
    A = [0, 1, 2].map(c => (bq * xa[c] - ab * xb[c]) / det);
    B = [0, 1, 2].map(c => (aa * xb[c] - ab * xa[c]) / det);
  }
}

// the 16 bytes of the block at o. Bits from the lowest: mode 6 (7), R0 R1 G0 G1 B0 B1 A0 A1 (7 each), the two last bits, the indices (3 for the first, 4)
function write(dv, o) {
  let a = ba,
    b = bb;
  // the first index has no high bit: the two colours change places when it would need it
  const sw = best[0] > 7;
  if (sw) [a, b] = [bb, ba];
  const ix = k => (sw ? 15 - best[k] : best[k]);
  // 32 bits at a time
  dv.setUint32(o, (0x40 | (a[0] << 7) | (b[0] << 14) | (a[1] << 21) | (b[1] << 28)) >>> 0, true);
  dv.setUint32(o + 4, ((b[1] >> 4) | (a[2] << 3) | (b[2] << 10) | (127 << 17) | (127 << 24) | (1 << 31)) >>> 0, true);
  let w = 1 | (ix(0) << 1);
  for (let k = 1; k < 8; k++) w |= ix(k) << (k * 4);
  dv.setUint32(o + 8, w >>> 0, true);
  w = 0;
  for (let k = 8; k < 16; k++) w |= ix(k) << ((k - 8) * 4);
  dv.setUint32(o + 12, w >>> 0, true);
}

// the blocks of a Z x Z picture from o
function blocks(cur, Z, dv, o) {
  for (let by = 0; by < Z; by += 4)
    for (let bx = 0; bx < Z; bx += 4) {
      let flat = true;
      for (let k = 0; k < 16; k++) {
        const i = (Math.min(by + (k >> 2), Z - 1) * Z + Math.min(bx + (k & 3), Z - 1)) * 4;
        px[k * 3] = cur[i];
        px[k * 3 + 1] = cur[i + 1];
        px[k * 3 + 2] = cur[i + 2];
        if (flat && k && (px[k * 3] != px[0] || px[k * 3 + 1] != px[1] || px[k * 3 + 2] != px[2])) flat = false;
      }
      solve(flat);
      write(dv, o);
      o += 16;
    }
  return o;
}

// The mipmaps: BMS shows a page at a half or a quarter of its size, so they decide how the text looks. Averaged as they are written (sRGB), dark text has
// the weight that the mipmaps of DXT5 give it in the cockpit; those lean more to the dark side because the game shows them lighter (core/dds.js).
// On a dark page the mean leans to the light side (the power LIGHT), so that light text keeps its weight. Then a light unsharp mask, as for DXT5.
const LIGHT = 2.2,
  SH = 0.35;
const PW = new Float64Array(256).map((_, i) => (i / 255) ** LIGHT);
/** the next mipmap of a P x P picture (half the side); dark: [left, right], the pages of the file that are dark */
export function mipHalf(cur, P, dark = [false, false]) {
  const Z = P >> 1,
    s = new Float64Array(Z * Z * 3),
    n = new Uint8ClampedArray(Z * Z * 4);
  for (let y = 0; y < Z; y++)
    for (let x = 0; x < Z; x++) {
      const i = (y * 2 * P + x * 2) * 4,
        j = i + P * 4,
        dk = dark[x * 2 < Z ? 0 : 1];
      for (let c = 0; c < 3; c++)
        s[(y * Z + x) * 3 + c] = dk
          ? 255 * ((PW[cur[i + c]] + PW[cur[i + 4 + c]] + PW[cur[j + c]] + PW[cur[j + 4 + c]]) / 4) ** (1 / LIGHT)
          : (cur[i + c] + cur[i + 4 + c] + cur[j + c] + cur[j + 4 + c]) / 4;
    }
  const R = Z * 3;
  for (let y = 0; y < Z; y++)
    for (let x = 0; x < Z; x++) {
      const i = y * Z + x,
        up = y ? -R : 0,
        dn = y < Z - 1 ? R : 0,
        lf = x ? -3 : 0,
        rt = x < Z - 1 ? 3 : 0;
      for (let c = 0; c < 3; c++) {
        const k = i * 3 + c,
          v = s[k];
        n[i * 4 + c] =
          Z < 8
            ? v
            : v +
              SH *
                (v -
                  (4 * v +
                    2 * (s[k + up] + s[k + dn] + s[k + lf] + s[k + rt]) +
                    s[k + up + lf] +
                    s[k + up + rt] +
                    s[k + dn + lf] +
                    s[k + dn + rt]) /
                    16);
      }
      n[i * 4 + 3] = 255;
    }
  return n;
}
// a dark page: the mean light of each half of the file (a sample of its pixels), the same limit as core/tone.js
function darkHalves(d, W) {
  return [0, W >> 1].map(x0 => {
    let lum = 0,
      n = 0;
    for (let y = 0; y < W; y += 7)
      for (let x = x0; x < x0 + (W >> 1); x += 7) {
        const i = (y * W + x) * 4;
        lum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        n++;
      }
    return n > 0 && lum / n < 110;
  });
}
/** the DDS file of a W x W picture (W a power of 2) */
export function toBC7(W, d) {
  const sizes = [];
  for (let w = W; w; w >>= 1) sizes.push(w);
  const len = z => Math.max(1, z >> 2) ** 2 * 16,
    out = new Uint8Array(HEAD + sizes.reduce((s, z) => s + len(z), 0)),
    dv = new DataView(out.buffer);
  [0x20534444, 124, 0xa1007, W, W, len(W), 1, sizes.length].forEach((v, i) => dv.setUint32(i * 4, v, true));
  dv.setUint32(76, 32, true);
  dv.setUint32(80, 4, true);
  dv.setUint32(84, 0x30315844, true); // DX10
  dv.setUint32(108, 0x401008, true);
  [99, 3, 0, 1, 0].forEach((v, i) => dv.setUint32(128 + i * 4, v, true)); // BC7_UNORM_SRGB, a 2D texture, one picture
  const dark = darkHalves(d, W);
  let o = HEAD,
    cur = d;
  sizes.forEach((Z, i) => {
    if (i) cur = mipHalf(cur, sizes[i - 1], dark);
    o = blocks(cur, Z, dv, o);
  });
  return out;
}
