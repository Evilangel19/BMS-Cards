// The recorder of the audit: every text drawn on a card canvas, with its place, its colour, the colour of the ground just around its letters (before it is drawn)
// and, at the end, how much of its letters is still visible.
(() => {
  const P = CanvasRenderingContext2D.prototype,
    oF = P.fillText,
    oD = P.drawImage,
    oG = P.getImageData,
    oR = P.fillRect,
    oC = P.clearRect;
  const W = (window.__rec = { on: true, err: [] });
  const scr = document.createElement('canvas');
  scr.width = scr.height = 64;
  const sx = scr.getContext('2d', { willReadFrequently: true });
  const f1 = v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const lum = (r, g, b) => 0.2126 * f1(r) + 0.7152 * f1(g) + 0.0722 * f1(b);
  const cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const col = c => {
    if (typeof c != 'string') return null;
    let m = /^#([0-9a-f]{6})$/i.exec(c);
    if (m) {
      const n = parseInt(m[1], 16);
      return [n >> 16, (n >> 8) & 255, n & 255, 1];
    }
    m = /^rgba?\(([^)]+)\)$/.exec(c);
    if (m) {
      const p = m[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(parseFloat);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    }
    return null;
  };
  const size = f => {
    const m = /(\d+(?:\.\d+)?)px/.exec(f);
    return m ? +m[1] : 0;
  };
  const mask = (r, X, Y, w, h, ring) => {
    if (scr.width < w) scr.width = w + 200;
    if (scr.height < h) scr.height = h + 200;
    sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.globalCompositeOperation = 'source-over';
    oC.call(sx, 0, 0, w, h);
    const T = r.T;
    sx.setTransform(T.a, T.b, T.c, T.d, T.e - X, T.f - Y);
    sx.font = r.font;
    sx.textAlign = r.al;
    sx.textBaseline = r.ba;
    try {
      sx.letterSpacing = r.ls;
    } catch (e) {}
    sx.fillStyle = '#fff';
    const a = r.w === undefined ? [r.t, r.x, r.y] : [r.t, r.x, r.y, r.w];
    if (ring) {
      sx.strokeStyle = '#fff';
      sx.lineJoin = 'round';
      sx.lineWidth = 5 / r.k;
      P.strokeText.apply(sx, a);
      sx.globalCompositeOperation = 'destination-out';
    }
    oF.apply(sx, a);
    sx.globalCompositeOperation = 'source-over';
    return oG.call(sx, 0, 0, w, h).data;
  };
  const boxOf = (r, m) => {
    let l = -m.actualBoundingBoxLeft,
      q = m.actualBoundingBoxRight;
    if (r.w !== undefined && m.width > r.w) {
      l *= r.w / m.width;
      q *= r.w / m.width;
    }
    const a = -m.actualBoundingBoxAscent,
      d = m.actualBoundingBoxDescent,
      T = r.T;
    const X = [],
      Y = [];
    for (const [u, v] of [
      [l, a],
      [q, a],
      [l, d],
      [q, d],
    ]) {
      X.push(T.a * (r.x + u) + T.c * (r.y + v) + T.e);
      Y.push(T.b * (r.x + u) + T.d * (r.y + v) + T.f);
    }
    return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
  };
  P.fillText = function (t, x, y, w) {
    const c = this.canvas;
    t = String(t);
    if (W.on && c && c.width >= 600 && t.trim()) {
      try {
        const T = this.getTransform(),
          k = Math.sqrt(Math.abs(T.a * T.d - T.b * T.c)) || 1,
          r = {
            t,
            x,
            y,
            w,
            font: this.font,
            al: this.textAlign,
            ba: this.textBaseline,
            ls: this.letterSpacing,
            T,
            k,
            px: size(this.font) * k,
            cond: 1,
          };
        const m = this.measureText(t);
        if (w !== undefined && m.width > w) r.cond = w / m.width;
        r.b = boxOf(r, m);
        r.rot = Math.abs(T.b) > 1e-3 * k && Math.abs(T.a) > 1e-3 * k;
        r.vert = !r.rot && Math.abs(T.b) > 1e-3 * k;
        const X = Math.max(0, Math.floor(r.b[0]) - 4),
          Y = Math.max(0, Math.floor(r.b[1]) - 4),
          X2 = Math.min(c.width, Math.ceil(r.b[2]) + 4),
          Y2 = Math.min(c.height, Math.ceil(r.b[3]) + 4),
          cl = col(this.fillStyle);
        r.off = r.b[0] < -1 || r.b[1] < -1 || r.b[2] > c.width + 1 || r.b[3] > c.height + 1;
        if (cl && X2 - X > 1 && Y2 - Y > 1 && (X2 - X) * (Y2 - Y) < 4e6) {
          const bg = oG.call(this, X, Y, X2 - X, Y2 - Y).data,
            rg = mask(r, X, Y, X2 - X, Y2 - Y, true);
          let n = 0,
            R = 0,
            G = 0,
            B = 0;
          const L = [];
          for (let i = 3; i < rg.length; i += 4)
            if (rg[i] > 100) {
              const al = bg[i] / 255,
                a = bg[i - 3] * al + 255 * (1 - al),
                b = bg[i - 2] * al + 255 * (1 - al),
                d = bg[i - 1] * al + 255 * (1 - al);
              n++;
              R += a;
              G += b;
              B += d;
              L.push(lum(a, b, d));
            }
          if (n) {
            R /= n;
            G /= n;
            B /= n;
            const A = cl[3] * this.globalAlpha,
              q = [0, 1, 2].map(i => cl[i] * A + [R, G, B][i] * (1 - A)),
              lt = lum(...q);
            L.sort((a, b) => a - b);
            r.col = q.map(Math.round);
            r.A = A;
            r.bg = [R, G, B].map(Math.round);
            r.cr = cr(lt, lum(R, G, B));
            r.lo = cr(lt, L[Math.floor(L.length * 0.1)]);
            r.hi = cr(lt, L[Math.floor(L.length * 0.9)]);
            r.bad = L.filter(v => cr(lt, v) < 2.2).length / L.length;
          }
        }
        (c.__t = c.__t || []).push(r);
      } catch (e) {
        W.err.push(String(e));
      }
    }
    return w === undefined ? oF.call(this, t, x, y) : oF.call(this, t, x, y, w);
  };
  P.drawImage = function (im, ...a) {
    const c = this.canvas;
    if (W.on && im && im.__t && im !== c && c.width >= 600) {
      try {
        let s;
        const iw = im.width,
          ih = im.height;
        if (a.length == 2) s = [0, 0, iw, ih, a[0], a[1], iw, ih];
        else if (a.length == 4) s = [0, 0, iw, ih, ...a];
        else s = a;
        const M = this.getTransform()
          .translate(s[4], s[5])
          .scale(s[6] / s[2], s[7] / s[3])
          .translate(-s[0], -s[1]);
        for (const r of im.__t) {
          const b = r.b;
          if (b[2] < s[0] || b[0] > s[0] + s[2] || b[3] < s[1] || b[1] > s[1] + s[3]) continue;
          const q = { ...r, T: M.multiply(r.T), via: 1 },
            kk = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c));
          q.k = r.k * kk;
          q.px = r.px * kk;
          q.b = [M.a * b[0] + M.e, M.d * b[1] + M.f, M.a * b[2] + M.e, M.d * b[3] + M.f];
          (c.__t = c.__t || []).push(q);
        }
      } catch (e) {
        W.err.push('di ' + e);
      }
    }
    return oD.apply(this, [im, ...a]);
  };
  const full = (x, a) => {
    const T = x.getTransform(),
      c = x.canvas;
    return (
      T.a * a[0] + T.e <= 1 &&
      T.d * a[1] + T.f <= 1 &&
      T.a * (a[0] + a[2]) + T.e >= c.width - 1 &&
      T.d * (a[1] + a[3]) + T.f >= c.height - 1
    );
  };
  P.fillRect = function (...a) {
    if (W.on && this.canvas.__t && this.globalAlpha == 1 && full(this, a)) {
      const c = col(this.fillStyle);
      if (c && c[3] == 1) this.canvas.__t = [];
    }
    return oR.apply(this, a);
  };
  P.clearRect = function (...a) {
    if (W.on && this.canvas.__t && full(this, a)) this.canvas.__t = [];
    return oC.apply(this, a);
  };
  // the texts of a card at the end: what is wrong with each
  W.look = c => {
    const x = c.getContext('2d'),
      D = oG.call(x, 0, 0, c.width, c.height),
      T = (c.__t || []).filter(r => r.b[2] - r.b[0] > 0.5),
      out = [];
    for (const r of T) {
      const X = Math.max(0, Math.floor(r.b[0]) - 1),
        Y = Math.max(0, Math.floor(r.b[1]) - 1),
        X2 = Math.min(c.width, Math.ceil(r.b[2]) + 1),
        Y2 = Math.min(c.height, Math.ceil(r.b[3]) + 1);
      if (r.col && r.A > 0.85 && X2 - X > 1 && Y2 - Y > 1 && (X2 - X) * (Y2 - Y) < 4e6) {
        const m = mask(r, X, Y, X2 - X, Y2 - Y, false);
        let n = 0,
          s = 0;
        for (let j = 0, i = 3; j < Y2 - Y; j++)
          for (let q = 0; q < X2 - X; q++, i += 4)
            if (m[i] > 235) {
              const o = ((Y + j) * c.width + X + q) * 4;
              n++;
              if (
                Math.abs(D.data[o] - r.col[0]) +
                  Math.abs(D.data[o + 1] - r.col[1]) +
                  Math.abs(D.data[o + 2] - r.col[2]) <
                110
              )
                s++;
            }
        r.seen = n > 4 ? s / n : null;
      }
      out.push({
        t: r.t,
        b: r.b.map(v => Math.round(v)),
        px: +r.px.toFixed(1),
        col: r.col,
        bg: r.bg,
        cr: r.cr && +r.cr.toFixed(2),
        hi: r.hi && +r.hi.toFixed(2),
        lo: r.lo && +r.lo.toFixed(2),
        bad: r.bad && +r.bad.toFixed(2),
        seen: r.seen == null ? null : +r.seen.toFixed(2),
        cond: +r.cond.toFixed(2),
        off: r.off || r.b[0] < -1 || r.b[1] < -1 || r.b[2] > c.width + 1 || r.b[3] > c.height + 1,
        rot: r.rot,
        via: r.via,
      });
    }
    return { w: c.width, h: c.height, T: out };
  };
  W.pic = (c, w = 1000) => {
    const o = document.createElement('canvas');
    o.width = w;
    o.height = Math.round((c.height * w) / c.width);
    const x = o.getContext('2d');
    x.imageSmoothingQuality = 'high';
    oD.call(x, c, 0, 0, o.width, o.height);
    return o.toDataURL('image/jpeg', 0.88);
  };
})();
