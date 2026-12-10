'use strict';
/*
  Press: every frame is printed like a two colour risograph.

  The scene is drawn twice, once per drum, into two layer canvases whose 2D contexts are patched:
  any colour set as fillStyle or strokeStyle is separated into two ink densities, one per drum.
  A density of 1 prints solid ink, less prints halftone dots (screen aligned, a different angle per
  drum), 0 prints nothing. An opaque fill also knocks out what is under it on both drums, so the
  painter's order still works: a white shape on top shows bare paper.
  The layers get grain, then both are multiplied onto paper with a small misregistration.

  Game code keeps using colours. To ask for exact inks use Press.tone(a, b) (a for the dark drum,
  b for the light one, 0..1), e.g. ctx.fillStyle = Press.tone(1, 0.3).
  Draw passes must be pure: no state changes, no Math.random outside the seeded one Press provides.
*/
const Press = (() => {
  const INKS = {
    federal: '#3d5588', blue: '#0078bf', teal: '#00838a', green: '#00a95c', purple: '#765ba7',
    black: '#3b3838', red: '#f15060', pink: '#ff48b0', orange: '#ff6c2f', yellow: '#ffe800',
    aqua: '#5ec8e5', sunflower: '#ffb511', brick: '#a75154'
  };
  const PAPER = '#f4efe5';
  // dark ink first
  const PAIRS = [
    ['blue', 'pink'], ['teal', 'orange'], ['federal', 'yellow'], ['purple', 'yellow'], ['green', 'pink'],
    ['blue', 'orange'], ['black', 'red'], ['federal', 'pink'], ['teal', 'pink'], ['purple', 'orange'],
    ['green', 'orange'], ['black', 'yellow'], ['blue', 'sunflower'], ['federal', 'red'], ['teal', 'yellow'],
    ['brick', 'aqua']
  ];
  const ANG = [22, 67];

  let pair = PAIRS[0], dpr = 1, cellPx = 7;
  let misreg = [0, 0];
  const layers = [null, null];
  let grainPat = null, grainTile = null, blotch = null, paperPat = null;
  let width = 0, height = 0;

  // ---------- colour ----------
  const parseCv = document.createElement('canvas').getContext('2d');
  function rgba(s) {
    if (s[0] === '#') {
      if (s.length === 4 || s.length === 5) {
        const r = parseInt(s[1] + s[1], 16), g = parseInt(s[2] + s[2], 16), b = parseInt(s[3] + s[3], 16);
        const a = s.length === 5 ? parseInt(s[4] + s[4], 16) / 255 : 1;
        return [r, g, b, a];
      }
      const v = parseInt(s.slice(1, 7), 16);
      const a = s.length === 9 ? parseInt(s.slice(7, 9), 16) / 255 : 1;
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255, a];
    }
    const m = /^rgba?\(([^)]+)\)/.exec(s);
    if (m) {
      const p = m[1].split(',').map(x => parseFloat(x));
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    }
    parseCv.fillStyle = '#000'; parseCv.fillStyle = s;
    const n = parseCv.fillStyle;
    if (n === s) return [0, 0, 0, 1];
    return rgba(n);
  }
  const lin = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
  function oklab(r, g, b) {
    const R = lin(r), G = lin(g), B = lin(b);
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }

  const LEVELS = [0, 0.14, 0.28, 0.45, 0.65, 0.85, 1];
  let swatches = [], sepCache = new Map();
  function buildSwatches() {
    const p = rgba(PAPER), a = rgba(INKS[pair[0]]), b = rgba(INKS[pair[1]]);
    swatches = [];
    for (const da of LEVELS) for (const db of LEVELS) {
      const col = [0, 1, 2].map(i => p[i] * (1 - da * (1 - a[i] / 255)) * (1 - db * (1 - b[i] / 255)));
      const L = oklab(col[0], col[1], col[2]);
      // prefer plain shapes: a small cost for every tint that is not solid or empty
      const cost = (da > 0 && da < 1 ? 0.012 : 0) + (db > 0 && db < 1 ? 0.012 : 0) + (da > 0 && db > 0 ? 0.01 : 0);
      swatches.push({ da, db, L, cost });
    }
    sepCache = new Map();
  }
  // separate a colour into [dark, light, alpha]
  function sep(s) {
    if (typeof s !== 'string') return [0.25, 0, 1, true];
    let v = sepCache.get(s);
    if (v) return v;
    if (s.startsWith('p:')) {
      const q = s.slice(2).split(',').map(Number);
      v = [q[0] || 0, q[1] || 0, q[2] == null ? 1 : q[2]];
    } else {
      const c = rgba(s);
      if (c[0] === 30 && c[1] === 26 && c[2] === 36) v = [1, 0, c[3]];       // Ink's ink colour: the dark drum only
      else {
        const L = oklab(c[0], c[1], c[2]);
        let best = null, bd = 1e9;
        for (const w of swatches) {
          const d = (L[0] - w.L[0]) * (L[0] - w.L[0]) * 2.2 + (L[1] - w.L[1]) * (L[1] - w.L[1]) + (L[2] - w.L[2]) * (L[2] - w.L[2]) + w.cost;
          if (d < bd) { bd = d; best = w; }
        }
        v = [best.da, best.db, c[3]];
      }
    }
    sepCache.set(s, v);
    return v;
  }
  function tone(a, b, al) { return 'p:' + (+a).toFixed(3) + ',' + (+b).toFixed(3) + (al != null ? ',' + al : ''); }

  // ---------- halftone patterns ----------
  const patCache = new Map();
  function pattern(ctx, k, d) {
    const q = Math.max(1, Math.min(19, Math.round(d * 20)));
    const key = k + ':' + pair[k] + ':' + q + ':' + cellPx;
    let pat = patCache.get(key);
    if (!pat) {
      const n = cellPx, cv = document.createElement('canvas'); cv.width = cv.height = n;
      const c = cv.getContext('2d'), t = q / 20;
      c.fillStyle = INKS[pair[k]];
      // dot area grows with density; past half, dots merge, so draw holes instead
      if (t <= 0.5) { const r = n * Math.sqrt(t / Math.PI); c.beginPath(); c.arc(n / 2, n / 2, r, 0, 7); c.fill(); }
      else {
        c.fillRect(0, 0, n, n);
        const r = n * Math.sqrt((1 - t) / Math.PI);
        c.globalCompositeOperation = 'destination-out';
        for (const [x, y] of [[0, 0], [n, 0], [0, n], [n, n]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      }
      pat = ctx.createPattern(cv, 'repeat');
      patCache.set(key, pat);
    }
    const m = ctx.getTransform().invertSelf();
    m.rotateSelf(ANG[k]);
    pat.setTransform(m);
    return pat;
  }

  // ---------- patched contexts ----------
  const P = CanvasRenderingContext2D.prototype;
  const FS = Object.getOwnPropertyDescriptor(P, 'fillStyle'), SS = Object.getOwnPropertyDescriptor(P, 'strokeStyle');
  const N = { fill: P.fill, stroke: P.stroke, fillRect: P.fillRect, strokeRect: P.strokeRect, fillText: P.fillText, strokeText: P.strokeText, save: P.save, restore: P.restore, drawImage: P.drawImage };

  function patch(ctx, k) {
    let fs = '#000', ss = '#000', fm = sep('#000'), sm = fm;
    const stack = [];
    Object.defineProperty(ctx, 'fillStyle', { configurable: true, get() { return fs; }, set(v) { fs = v; fm = sep(v); } });
    Object.defineProperty(ctx, 'strokeStyle', { configurable: true, get() { return ss; }, set(v) { ss = v; sm = sep(v); } });
    ctx.save = function () { stack.push(fs, ss, fm, sm); N.save.call(ctx); };
    ctx.restore = function () { if (stack.length) { sm = stack.pop(); fm = stack.pop(); ss = stack.pop(); fs = stack.pop(); } N.restore.call(ctx); };
    function paint(op, m, args, stroke) {
      const D = stroke ? SS : FS;
      const ga = ctx.globalAlpha, al = m[2] * ga;
      if (al <= 0.01) return;
      const d = m[k];
      if (al > 0.92 && !m[3]) {
        // opaque: knock out what is under it
        const g0 = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'destination-out';
        D.set.call(ctx, '#000');
        op.apply(ctx, args);
        ctx.globalCompositeOperation = g0;
        if (d > 0.02) { D.set.call(ctx, d > 0.97 ? INKS[pair[k]] : pattern(ctx, k, d)); op.apply(ctx, args); }
      } else {
        // see through: a lighter tint, nothing knocked out
        const dd = d * Math.min(1, al * 1.15);
        if (dd <= 0.03) return;
        const a0 = ctx.globalAlpha; ctx.globalAlpha = 1;
        D.set.call(ctx, dd > 0.97 ? INKS[pair[k]] : pattern(ctx, k, dd));
        op.apply(ctx, args);
        ctx.globalAlpha = a0;
      }
    }
    ctx.fill = function () { paint(N.fill, fm, arguments, false); };
    ctx.fillRect = function () { paint(N.fillRect, fm, arguments, false); };
    ctx.fillText = function () { paint(N.fillText, fm, arguments, false); };
    ctx.stroke = function () { paint(N.stroke, sm, arguments, true); };
    ctx.strokeRect = function () { paint(N.strokeRect, sm, arguments, true); };
    ctx.strokeText = function () { paint(N.strokeText, sm, arguments, true); };
    // images: printed on the dark drum, knocked out of the light one (cast puppets print themselves)
    ctx.drawImage = function (img) {
      if (k === 0) return N.drawImage.apply(ctx, arguments);
      const a = arguments;
      let dx, dy, dw, dh;
      if (a.length === 3) { dx = a[1]; dy = a[2]; dw = img.width; dh = img.height; }
      else if (a.length === 5) { dx = a[1]; dy = a[2]; dw = a[3]; dh = a[4]; }
      else { dx = a[5]; dy = a[6]; dw = a[7]; dh = a[8]; }
      const g0 = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'destination-out';
      FS.set.call(ctx, '#000'); N.fillRect.call(ctx, dx, dy, dw, dh); ctx.globalCompositeOperation = g0;
    };
    ctx.__drum = k;
    ctx.__draw = function () { return N.drawImage.apply(ctx, arguments); };
    ctx.__fill = function (style) { FS.set.call(ctx, style); };
    return ctx;
  }

  function makeLayer(k, w, h) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    patch(ctx, k);
    return { cv, ctx };
  }

  // ---------- paper and grain ----------
  function seeded(seed) {
    let s = seed >>> 0 || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function buildTextures() {
    const r = seeded(7);
    // speckle: small voids where the drum missed
    const n = 256; grainTile = document.createElement('canvas'); grainTile.width = grainTile.height = n;
    const gc = grainTile.getContext('2d'), id = gc.createImageData(n, n);
    for (let i = 0; i < id.data.length; i += 4) { const v = r(); id.data[i + 3] = v < 0.04 ? 255 : v < 0.1 ? 120 : 0; }
    gc.putImageData(id, 0, 0);
    // paper fibre
    const pc = document.createElement('canvas'); pc.width = pc.height = n;
    const px = pc.getContext('2d'); px.fillStyle = PAPER; px.fillRect(0, 0, n, n);
    const pd = px.getImageData(0, 0, n, n);
    for (let i = 0; i < pd.data.length; i += 4) { const v = r(); if (v < 0.03) { pd.data[i] -= 22; pd.data[i + 1] -= 24; pd.data[i + 2] -= 26; } else if (v < 0.5) { const q = (v - 0.25) * 8; pd.data[i] += q; pd.data[i + 1] += q; pd.data[i + 2] += q; } }
    px.putImageData(pd, 0, 0);
    paperTile = pc;
  }
  let paperTile = null;
  function buildBlotch(w, h) {
    // soft clouds of thinner ink, upscaled from a tiny random image
    const r = seeded(31), gw = 24, gh = Math.max(8, Math.round(24 * h / w));
    const s = document.createElement('canvas'); s.width = gw; s.height = gh;
    const sc = s.getContext('2d'), id = sc.createImageData(gw, gh);
    for (let i = 0; i < id.data.length; i += 4) id.data[i + 3] = Math.pow(r(), 2.4) * 255;
    sc.putImageData(id, 0, 0);
    blotch = document.createElement('canvas'); blotch.width = Math.ceil(w / 2); blotch.height = Math.ceil(h / 2);
    const bc = blotch.getContext('2d'); bc.imageSmoothingQuality = 'high'; bc.drawImage(s, 0, 0, blotch.width, blotch.height);
  }

  // ---------- setup ----------
  function resize(w, h, ratio) {
    width = w; height = h; dpr = ratio;
    cellPx = Math.max(4, Math.round(3.3 * dpr));
    patCache.clear();
    for (let k = 0; k < 2; k++) {
      if (!layers[k]) layers[k] = makeLayer(k, w, h);
      else { layers[k].cv.width = w; layers[k].cv.height = h; }
    }
    if (!grainTile) buildTextures();
    buildBlotch(w, h);
  }
  function setInks(p, seed) {
    const np = typeof p === 'number' ? PAIRS[((p % PAIRS.length) + PAIRS.length) % PAIRS.length] : p;
    if (!np || (np[0] === pair[0] && np[1] === pair[1])) { if (seed != null) setMis(seed); return; }
    pair = np; buildSwatches();
    if (seed != null) setMis(seed);
  }
  function setMis(seed) {
    const r = seeded(seed * 977 + 3);
    const a = r() * 6.283, m = (0.8 + r() * 0.9) * dpr;
    misreg = [Math.cos(a) * m, Math.sin(a) * m];
  }
  function pairFor(id) {
    let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return PAIRS[h % PAIRS.length];
  }

  // ---------- printing ----------
  let frameNo = 0;
  // draw(ctx, k) is called once per drum, with the context already cleared and untransformed
  function print(target, draw, o) {
    o = o || {};
    const w = target.canvas.width, h = target.canvas.height;
    const L = (w === width && h === height) ? layers : [makeLayer(0, w, h), makeLayer(1, w, h)];
    const seed = o.seed != null ? o.seed : (frameNo++ & 0xffff) * 7 + 1;
    const realRandom = Math.random;
    try {
      for (let k = 0; k < 2; k++) {
        const c = L[k].ctx;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        c.clearRect(0, 0, w, h);
        Math.random = seeded(seed);
        c.save();
        draw(c, k);
        c.restore();
        Math.random = realRandom;
        // grain
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1;
        if (!grainPat) grainPat = c.createPattern(grainTile, 'repeat');
        const boil = o.still ? 0 : Math.floor((o.time || 0) * 4) % 4;
        grainPat.setTransform(new DOMMatrix([1, 0, 0, 1, (k * 97 + boil * 61) % 256, (k * 53 + boil * 37) % 256]));
        FS.set.call(c, grainPat); N.fillRect.call(c, 0, 0, w, h);
        c.globalAlpha = 0.12; N.drawImage.call(c, blotch, k ? -w * 0.1 : 0, 0, w * 1.1, h); c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
    } finally { Math.random = realRandom; }
    // onto paper
    const t = target;
    t.save();
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'source-over'; t.globalAlpha = 1;
    if (!paperPat || paperPat.__ctx !== t) { paperPat = t.createPattern(paperTile, 'repeat'); paperPat.__ctx = t; }
    t.fillStyle = paperPat; t.fillRect(0, 0, w, h);
    t.globalCompositeOperation = 'multiply';
    t.drawImage(L[0].cv, 0, 0);
    t.drawImage(L[1].cv, o.mis ? o.mis[0] : misreg[0], o.mis ? o.mis[1] : misreg[1]);
    t.restore();
  }

  buildSwatches();
  return {
    INKS, PAIRS, PAPER, print, resize, setInks, setMis, pairFor, tone, sep,
    get pair() { return pair; }, ink: (k) => INKS[pair[k]], inkName: (k) => pair[k],
    patch, makeLayer
  };
})();
