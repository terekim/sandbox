'use strict';
/*
  Paper: everything is cut from coloured paper and laid on the desk under one lamp (top left).
  - Shapes are hand cut: ideal outlines get small fixed wobbles (seeded, so a piece never "boils").
  - lay() puts one piece down: flat colour, fibre texture, a lit edge, and a soft shadow that
    grows with depth (how high the piece sits above the one under it).
  - Anything drawn every frame is cut once into a sprite (shadow included) and reused.
  - Photos are only Vanity Fair caricatures, all mounted on the same white card.
  Shadow sizes are in device pixels, so P.q (device pixels per stage unit) must be set.
*/
const Paper = (() => {
  const P = { q: 1 };
  const PAL = P.PAL = {
    kraft: '#c79a63', kraft2: '#b88a55', cream: '#efe6d2', card: '#f8f4ea', teal: '#2f7f86', teal2: '#26696f',
    sky: '#8fc3d6', tomato: '#e0553a', tomato2: '#c8452d', mustard: '#e3ad2e', forest: '#3f7d4a', leaf: '#6aa84f',
    navy: '#2b3a67', pink: '#ec9fb0', grey: '#9a978f', brown: '#7a4e2d', coffee: '#5a3620', ink: '#2a2622',
    wall: '#d9cfb8', carpet: '#8c5a4a', carpet2: '#7a4c3e', slip: '#f3b8c4', black: '#26231f'
  };
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  P.cl = cl; P.lerp = lerp;
  P.ease = t => 1 - Math.pow(1 - cl(t), 3);
  P.back = t => { t = cl(t); const s = 1.9; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
  function rng(s) { s = (s | 0) % 2147483646 || 1; if (s < 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  P.rng = rng;

  // fibre: grey noise plus short light and dark fibres, laid on in overlay
  const fib = document.createElement('canvas'); fib.width = fib.height = 384;
  {
    const g = fib.getContext('2d'), r = rng(3), d = g.createImageData(384, 384);
    for (let i = 0; i < d.data.length; i += 4) { const v = 118 + (r() - 0.5) * 44; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.16)'; g.lineWidth = 0.6 + r();
      const a = r() * 7, l = 4 + r() * 14, px = r() * 384, py = r() * 384;
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a + 1) * l * 0.5, py + Math.sin(a + 1) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke();
    }
  }
  const pats = new WeakMap();
  function fibre(c) { let p = pats.get(c); if (!p) { p = c.createPattern(fib, 'repeat'); pats.set(c, p); } return p; }

  // ---------- cutting ----------
  P.poly = (pts, seed, amt = 1.6, step = 14) => {
    const r = rng(seed), out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 0; k < n; k++) { const t = k / n; out.push([lerp(a[0], b[0], t) + (r() - 0.5) * amt, lerp(a[1], b[1], t) + (r() - 0.5) * amt]); }
    }
    return out;
  };
  P.ell = (cx, cy, rx, ry, seed, amt = 1.6, a0 = 0, a1 = Math.PI * 2) => {
    const r = rng(seed), n = Math.max(16, Math.round((rx + ry) * 0.32)), out = [], closed = a1 - a0 >= 6.28;
    for (let i = 0; i <= n - (closed ? 1 : 0); i++) {
      const a = a0 + (a1 - a0) * i / n, j = 1 + (r() - 0.5) * amt / Math.max(rx, ry) * 2;
      out.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]);
    }
    return out;
  };
  P.rect = (x0, y0, w, h, seed, amt = 1.6) => P.poly([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], seed, amt);
  P.band = (cx, cy, ro, ri, a0, a1, seed) => P.ell(cx, cy, ro, ro, seed, 1.2, a0, a1).concat(P.ell(cx, cy, ri, ri, seed + 1, 1.2, a0, a1).reverse());
  P.star = (cx, cy, ro, ri, n, seed) => { const r = rng(seed), o = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 - Math.PI / 2, rr = (i % 2 ? ri : ro) * (0.94 + r() * 0.12); o.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } return o; };
  function path(c, p) { c.beginPath(); for (let i = 0; i < p.length; i++) i ? c.lineTo(p[i][0], p[i][1]) : c.moveTo(p[i][0], p[i][1]); c.closePath(); }
  P.path = path;

  // ---------- laying paper ----------
  function shadow(c, depth, a) {
    const q = P.q;
    c.shadowColor = `rgba(45,28,12,${(a ?? 0.22 + depth * 0.05).toFixed(3)})`;
    c.shadowBlur = (3 + depth * 4.5) * q; c.shadowOffsetX = (1.2 + depth * 2) * q; c.shadowOffsetY = (1.6 + depth * 3) * q;
  }
  P.shadow = shadow;
  P.lay = (c, p, col, depth = 1, o = {}) => {
    c.save(); path(c, p);
    if (depth > 0) shadow(c, depth); c.fillStyle = col; c.fill(); c.shadowColor = 'transparent';
    if (o.tex !== 0) {
      c.clip(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = o.tex ?? 0.5;
      c.fillStyle = fibre(c); c.fillRect(-2000, -2000, 4000, 4000);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    if (o.edge !== false) { c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.6; c.translate(0.8, 0.8); path(c, p); c.stroke(); }
    c.restore();
  };
  // printed text on paper (typed or handwritten), with a hint of ink spread
  P.text = (c, s, x, y, size, font, col, align = 'center') => {
    c.font = size + 'px ' + font; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = col;
    // signs and labels are spaced Caslon caps, the way a jobbing printer set them
    const tr = font.indexOf('Label') >= 0 && s === s.toUpperCase() ? size * (window.LABEL_TRACK || 0.12) : 0;
    if (tr) { c.letterSpacing = tr + 'px'; if (align === 'center') x += tr / 2; }
    c.fillText(s, x, y); if (tr) c.letterSpacing = '0px';
  };

  // ---------- sprites: cut once, reuse ----------
  const cache = new Map();
  P.sprite = (key, w, h, fn) => {
    const q = Math.round(P.q * 100) / 100, k = key + '@' + q;
    let s = cache.get(k); if (s) return s;
    const pad = 34, cv = document.createElement('canvas');
    cv.width = Math.ceil((w + pad * 2) * q); cv.height = Math.ceil((h + pad * 2) * q);
    const c = cv.getContext('2d'); c.setTransform(q, 0, 0, q, (w / 2 + pad) * q, (h / 2 + pad) * q);
    fn(c);
    s = { cv, w: w + pad * 2, h: h + pad * 2 }; cache.set(k, s); return s;
  };
  // put a sprite with its centre at (x, y)
  P.put = (c, s, x, y, rot = 0, sx = 1, sy = 1) => {
    if (!rot && sx === 1 && sy === 1) { c.drawImage(s.cv, x - s.w / 2, y - s.h / 2, s.w, s.h); return; }
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); c.drawImage(s.cv, -s.w / 2, -s.h / 2, s.w, s.h); c.restore();
  };
  P.flush = () => cache.clear();

  // ---------- the cast: Vanity Fair figures on white card ----------
  const CAST = [];
  P.cast = CAST;
  P.loadCast = (list) => Promise.all(list.map(d => new Promise(res => {
    const im = new Image(); im.onload = () => { CAST.push(Object.assign({ img: im }, d)); res(); }; im.onerror = res; im.src = d.file;
  })));
  P.who = (id) => CAST.find(d => d.id === id);
  // a figure mounted on card, feet at the bottom centre of the sprite; dir +1 faces right
  P.card = (d, h, dir = 1) => {
    const flip = (d.face || 1) * dir < 0;
    const im = d.img, w = h * im.width / im.height, b = Math.max(6, h * 0.022);
    return P.sprite('card:' + d.id + ':' + h + ':' + flip, w + b * 2, h + b * 2, (c) => {
      const q = P.q, bc = document.createElement('canvas');
      bc.width = Math.ceil((w + b * 2) * q); bc.height = Math.ceil((h + b * 2) * q);
      const g = bc.getContext('2d');
      if (flip) { g.translate(bc.width, 0); g.scale(-1, 1); }
      // the card: the figure's silhouette grown by the border
      for (let a = 0; a < 20; a++) g.drawImage(im, (b + Math.cos(a / 20 * 6.283) * b) * q, (b + Math.sin(a / 20 * 6.283) * b) * q, w * q, h * q);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = PAL.card; g.fillRect(0, 0, bc.width, bc.height);
      const mask = document.createElement('canvas'); mask.width = bc.width; mask.height = bc.height; mask.getContext('2d').drawImage(bc, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.drawImage(im, b * q, b * q, w * q, h * q);
      // one grade for the whole set: the same warm paper under every print
      g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.1; g.fillStyle = '#c9a574'; g.fillRect(0, 0, bc.width, bc.height);
      g.globalAlpha = 0.35; g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(fib, 'repeat'); g.fillRect(0, 0, bc.width, bc.height);
      g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(mask, 0, 0);
      c.save(); shadow(c, 3); c.drawImage(bc, -(w + b * 2) / 2, -(h + b * 2) / 2, w + b * 2, h + b * 2); c.restore();
    });
  };
  // draw a mounted figure standing at (x, feetY)
  P.stand = (c, d, x, feetY, h, dir, rot = 0) => {
    const s = P.card(d, h, dir);
    // the sprite's centre sits half a figure above the feet
    c.save(); c.translate(x, feetY); c.rotate(rot); c.drawImage(s.cv, -s.w / 2, -h / 2 - s.h / 2, s.w, s.h); c.restore();
  };

  // ---------- puppets: a mounted figure that bobs, hops, leans and talks ----------
  // P.puppet(d) -> { d, say(sec), kick(v), hop(v), update(dt), draw(c, x, feetY, h, dir, o) }
  // Talking is a quick nodding bounce on the card (no mouths: these are prints, not drawings).
  P.puppet = (d) => {
    const p = {
      d, t: Math.random() * 10, talkLeft: 0, talk: false, nod: 0, nodV: 0, y: 0, vy: 0,
      say(sec) { p.talkLeft = Math.max(p.talkLeft, sec); },
      kick(v) { p.nodV += (v || 6) * 0.03; },
      hop(v) { if (p.y >= 0) p.vy = -(v || 420); },
      update(dt) {
        p.t += dt;
        if (p.talkLeft > 0) { p.talkLeft -= dt; p.talk = true; } else p.talk = false;
        const target = p.talk ? Math.sin(p.t * 16) * 0.035 : 0;
        p.nodV += ((target - p.nod) * 160 - p.nodV * 12) * dt; p.nod += p.nodV * dt;
        if (p.y < 0 || p.vy < 0) { p.vy += 2600 * dt; p.y += p.vy * dt; if (p.y > 0) { p.y = 0; p.vy = 0; } }
      },
      // o: { rot, squash, alpha }
      draw(c, x, feetY, h, dir, o = {}) {
        const sq = (o.squash || 0) + (p.talk ? Math.abs(Math.sin(p.t * 16)) * 0.025 : 0);
        c.save(); c.translate(x, feetY + p.y); c.rotate((o.rot || 0) + p.nod); c.scale(1 + sq * 0.5, 1 - sq);
        if (o.alpha != null) c.globalAlpha = o.alpha;
        P.stand(c, d, 0, 0, h, dir); c.restore();
      }
    };
    return p;
  };
  // a voice per figure, steady for the whole game
  P.voice = (d) => {
    const id = (d && d.id) || 'x', h = [...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 1000 / 1000;
    let pitch = d && d.woman ? 235 : 132; if (d && d.boss) pitch = 96;
    return { pitch: pitch * (1 + h * 0.25), gruff: !!(d && (d.boss || d.big)) };
  };

  // ---------- type: letters cut out one by one ----------
  // mode 'tile': each letter printed on its own cut slip (ransom note); mode 'cut': the glyph
  // itself is cut from coloured paper (o.paper) and laid down with its own shadow.
  const glyphFx = (g, ch, x, y, F, col, depth, w, hh) => {
    // the glyph is cut with its fibre in a scratch canvas, then laid with a shadow
    const q = P.q, pad = 8, tc = document.createElement('canvas');
    tc.width = Math.ceil((w + pad * 2) * q); tc.height = Math.ceil((hh + pad * 2) * q);
    const t = tc.getContext('2d'); t.setTransform(q, 0, 0, q, (w / 2 + pad) * q, (hh / 2 + pad) * q);
    t.font = F; t.textAlign = 'left'; t.textBaseline = 'alphabetic'; t.fillStyle = col; t.fillText(ch, x, y);
    // fibre in overlay, then cut back to the glyph (overlay paints the empty space too)
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'overlay'; t.globalAlpha = 0.5; t.fillStyle = fibre(t); t.fillRect(0, 0, tc.width, tc.height);
    t.setTransform(q, 0, 0, q, (w / 2 + pad) * q, (hh / 2 + pad) * q); t.globalAlpha = 1; t.globalCompositeOperation = 'destination-in'; t.fillText(ch, x, y);
    g.save(); shadow(g, depth); g.drawImage(tc, -w / 2 - pad, -hh / 2 - pad, w + pad * 2, hh + pad * 2); g.restore();
  };
  // how wide P.letters will set a line
  P.lettersWidth = (c, txt, size, o = {}) => {
    c.font = (o.weight ? o.weight + ' ' : '') + size + 'px ' + (o.font || '"Title"');
    const chars = [...txt], gap = size * (o.gap ?? 0.17);
    return chars.reduce((a, ch) => { const m = c.measureText(ch); return a + (ch === ' ' ? size * 0.3 : (m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width * 0.5)); }, 0) + (chars.length - 1) * gap;
  };
  P.letters = (c, txt, cx, cy, size, t, seed, o = {}) => {
    const F = (o.weight ? o.weight + ' ' : '') + size + 'px ' + (o.font || '"Title"'), mode = o.mode || 'tile';
    c.font = F; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const chars = [...txt], ms = chars.map(ch => c.measureText(ch));
    const gap = size * (o.gap ?? 0.17), ws = ms.map((m, i) => chars[i] === ' ' ? size * 0.3 : (m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width * 0.5));
    const tot = ws.reduce((a, b) => a + b, 0) + (chars.length - 1) * gap;
    let px = cx - tot / 2; const r = rng(seed);
    chars.forEach((ch, i) => {
      const w = ws[i], m = ms[i], k = P.back((t - i * 0.05) / 0.3), rr = r(), rc = r(), ry = r();
      if (ch === ' ') { px += w + gap; return; }
      const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent, hh = asc + desc;
      if (k > 0) {
        const pad = size * 0.07;
        const s = P.sprite('let:' + mode + ch + ':' + F + ':' + (seed + i) + ':' + (o.paper || '') + (o.ink || ''), w + pad * 2 + 24, hh + pad * 2 + 24, (g) => {
          const gx = -w / 2 + m.actualBoundingBoxLeft, gy = -hh / 2 + asc;
          if (mode === 'cut') { glyphFx(g, ch, gx, gy, F, o.paper || PAL.card, o.depth ?? 2.2, w, hh); return; }
          P.lay(g, P.rect(-w / 2 - pad, -hh / 2 - pad, w + pad * 2, hh + pad * 2, seed + i * 7, 2.4), o.paper || (i % 2 ? PAL.cream : PAL.card), o.depth ?? 2.2);
          g.fillStyle = o.ink || PAL.ink; g.font = F; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
          g.fillText(ch, gx, gy);
        });
        // letters sit on a common baseline: centre of each ink box placed relative to it
        const yc = cy + size * 0.38 - asc + hh / 2 + (o.jitter ?? 1) * (ry - 0.5) * size * 0.04;
        const rot = (o.jitter ?? 1) * (rr - 0.5) * 0.12 + (1 - k) * (rc - 0.5) * 1.2;
        P.put(c, s, px + w / 2, yc - (1 - k) * size * 0.7, rot);
      }
      px += w + gap;
    });
  };
  // a sunburst seal for results
  P.seal = (c, word, x, y, k, o = {}) => {
    if (k <= 0) return;
    const s = P.sprite('seal:' + word + (o.bad ? 'b' : ''), 400, 400, (g) => {
      P.lay(g, P.star(0, 0, 190, 150, 16, 9), o.bad ? PAL.grey : PAL.mustard, 3.6);
      P.lay(g, P.ell(0, 0, 130, 130, 500, 2), o.bad ? PAL.navy : PAL.tomato, 4);
      g.font = '72px Label'; g.letterSpacing = '6px'; const fw = g.measureText(word).width, fs = Math.min(64, 64 * 200 / fw); g.font = fs.toFixed(1) + 'px Label'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAL.card; g.fillText(word, 0, 4);
    });
    P.put(c, s, x, y, -0.12 + (1 - k) * 0.5, k, k);
  };
  return P;
})();
