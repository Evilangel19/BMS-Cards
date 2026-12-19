// A small TGA reader for the pictures of the TacRef (Data\Art\TacRData\*.tga: true colour, 16 bits, not compressed, bottom-up, checked on
// the 701 files of BMS 4.38.2). Also reads 24 / 32 bits and the RLE variant (type 10). Pure: bytes in, {width, height, data (RGBA)} out.
export function decodeTga(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.length < 18) return null;
  const idLen = b[0],
    cmap = b[1],
    type = b[2],
    cmLen = b[5] | (b[6] << 8),
    cmBits = b[7],
    w = b[12] | (b[13] << 8),
    h = b[14] | (b[15] << 8),
    bpp = b[16],
    top = (b[17] & 0x20) != 0;
  if (cmap || (type != 2 && type != 10) || ![15, 16, 24, 32].includes(bpp) || !w || !h) return null;
  const px = bpp == 15 ? 2 : bpp >> 3,
    out = new Uint8ClampedArray(w * h * 4);
  let p = 18 + idLen + cmLen * Math.ceil(cmBits / 8);
  const put = (i, o) => {
    const y = Math.floor(i / w),
      row = top ? y : h - 1 - y,
      d = (row * w + (i % w)) * 4;
    if (px == 2) {
      const v = b[o] | (b[o + 1] << 8);
      out[d] = (((v >> 10) & 31) * 255) / 31;
      out[d + 1] = (((v >> 5) & 31) * 255) / 31;
      out[d + 2] = ((v & 31) * 255) / 31;
      out[d + 3] = 255;
    } else {
      out[d] = b[o + 2];
      out[d + 1] = b[o + 1];
      out[d + 2] = b[o];
      out[d + 3] = px == 4 ? b[o + 3] : 255;
    }
  };
  const n = w * h;
  if (type == 2) {
    if (p + n * px > b.length) return null;
    for (let i = 0; i < n; i++, p += px) put(i, p);
  } else {
    let i = 0;
    while (i < n && p < b.length) {
      const c = b[p++],
        cnt = (c & 127) + 1;
      if (c & 128) {
        for (let j = 0; j < cnt && i < n; j++) put(i++, p);
        p += px;
      } else for (let j = 0; j < cnt && i < n; j++, p += px) put(i++, p);
    }
    if (i < n) return null;
  }
  return { width: w, height: h, data: out };
}
