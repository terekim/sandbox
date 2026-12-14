'use strict';
// Paper jobs: odd, plug, stop, bonk, repeat. Ported from ../js/games-a.js. See STYLE.md.
Object.assign(Jobs, (() => {
  const P = Paper, C = P.PAL, J = {};
  const MONO = '"Typer", ui-monospace, monospace', ULTRA = '"Label"';

  // ---------- local helpers ----------
  // every sprite key in this file starts with j4: so it never meets another file's
  const S = (key, w, h, fn) => P.sprite('j4:' + key, w, h, fn);
  // full view layers and big flat sprites are copied 1:1 without smoothing (several times cheaper)
  const flat = (c, fn) => { const k = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; fn(); c.imageSmoothingEnabled = k; };
  const bake = (g, c, s) => flat(c, () => g.put(s));
  // a soft contact shadow (one ellipse, no blur)
  const shade = (c, x, y, rx, ry, a) => { c.fillStyle = 'rgba(45,28,12,' + a.toFixed(3) + ')'; c.beginPath(); c.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, 7); c.fill(); };
  // a flat fill with no fibre or shadow, for fine repeated patterns baked into scenery
  const fill = (c, pts, col) => { c.fillStyle = col; P.path(c, pts); c.fill(); };
  // a rounded rectangle outline from its top left corner
  function rr(x, y, w, h, r) {
    const pts = [], arc = (cx, cy, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + i / 4 * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, Math.PI / 2); arc(x + r, y + r, Math.PI);
    return pts;
  }
  // a stroked line with a hard offset shadow (cords, cables, strings): cheap enough for every frame
  function cord(c, pts, w, col, hi) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const line = () => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
    c.translate(2.5, 4); c.strokeStyle = 'rgba(40,22,10,.28)'; c.lineWidth = w; line();
    c.translate(-2.5, -4); c.strokeStyle = col; line();
    if (hi) { c.translate(-w * 0.15, -w * 0.2); c.strokeStyle = hi; c.lineWidth = Math.max(1.5, w * 0.25); line(); }
    c.restore();
  }
  // sprites a job will need later, cut one per frame while the command card covers the scene
  const warmer = (list) => () => { if (list.length) list.shift()(); };
  // where a figure's face sits on its print, as fractions of the image: the middle of the skin tones
  // in the top of the print (never by id: the set changes)
  const faces = new Map();
  function faceOf(d) {
    let f = faces.get(d.id); if (f) return f;
    f = { x: 0.5, y: 0.09 };
    try {
      const im = d.img, w = 64, hh = Math.max(8, Math.round(64 * im.height / im.width));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
      const x = cv.getContext('2d'); x.drawImage(im, 0, 0, w, hh);
      const a = x.getImageData(0, 0, w, hh).data;
      let top = 0; find: for (; top < hh; top++) for (let i = 0; i < w; i++) if (a[(top * w + i) * 4 + 3] > 128) break find;
      let sx = 0, sy = 0, n = 0;
      for (let j = top; j < top + hh * 0.22 && j < hh; j++) for (let i = 0; i < w; i++) {
        const k = (j * w + i) * 4, r = a[k], gg = a[k + 1], b = a[k + 2];
        if (a[k + 3] > 128 && r > 140 && r > gg + 12 && gg > b - 5 && r - b > 35 && gg > 70) { sx += i; sy += j; n++; }
      }
      if (n > 20) f = { x: sx / n / w, y: sy / n / hh };
    } catch (e) { /* keep the guess */ }
    faces.set(d.id, f); return f;
  }
  // the overall look of a figure (colour of the top half, and how wide it stands), to find someone unlike
  const tones = new Map();
  function toneOf(d) {
    let t = tones.get(d.id); if (t) return t;
    t = [0, 0, 0, 0];
    try {
      const cv = document.createElement('canvas'); cv.width = 12; cv.height = 24;
      const x = cv.getContext('2d'); x.drawImage(d.img, 0, 0, 12, 24);
      const a = x.getImageData(0, 0, 12, 12).data; let n = 0;
      for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 128) { t[0] += a[i]; t[1] += a[i + 1]; t[2] += a[i + 2]; n++; }
      if (n) { t[0] /= n; t[1] /= n; t[2] /= n; }
      t[3] = 400 * d.img.width / d.img.height;
    } catch (e) { /* all alike */ }
    tones.set(d.id, t); return t;
  }
  // a grease pencil mark, drawn on as k goes 0 to 1: a loop around (x, y), or a cross
  function loop(c, x, y, rx, ry, k, col, seed) {
    if (k <= 0) return;
    const r = P.rng(seed), N = 40, tot = Math.PI * 2 + 0.7, a0 = -2.3, m = Math.max(2, Math.round(N * Math.min(1, k)));
    const pts = [];
    for (let i = 0; i <= m; i++) { const a = a0 + tot * i / N, j = 1 + (r() - 0.5) * 0.05 + i / N * 0.1; pts.push([x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j]); }
    c.save(); c.globalAlpha = 0.94; cord(c, pts, 9, col); c.restore();
  }
  function cross(c, x, y, s, k, col) {
    if (k <= 0) return;
    const a = Math.min(1, k * 2), b = P.cl(k * 2 - 1);
    cord(c, [[x - s, y - s], [x - s + 2 * s * a, y - s + 2 * s * a]], 13, col);
    if (b > 0) cord(c, [[x + s, y - s], [x + s - 2 * s * b, y - s + 2 * s * b]], 13, col);
  }
  // a little burst with one word on it (BONK, CLANG, GO)
  const word = (key, txt, w, col, ink, size, seed) => S('word:' + key, w + 40, w * 0.7 + 40, (c) => {
    P.lay(c, P.star(0, 0, w / 2, w * 0.36, 14, seed).map(([x, y]) => [x, y * 0.66]), col, 3);
    c.font = size + 'px ' + ULTRA; const fs = Math.min(size, size * w * 0.62 / c.measureText(txt).width);
    P.text(c, txt, 0, fs * 0.36, fs, ULTRA, ink);
  });

  // ======================================================================
  // ODD ONE: prints drying on lines in the darkroom. One of them is not like the others.
  // Level 1: someone else. Then the same sitter mirrored or tilted; at level 3 also a closer crop
  // (the riso job's open mouth can't be done with a print).
  // ======================================================================
  J.odd = {
    id: 'odd', verb: 'Odd one', hint: 'tap', dur: 5, fired: 'Wrong pick',
    make(g) {
      const v = g.view, lv = g.level;
      const [cols, rows] = [[3, 3], [4, 4], [4, 5]][lv - 1], n = cols * rows;
      const crew = g.staff(99), base = crew[0] || null;
      const vr = g.pick([['person'], ['flip', 'tilt'], ['flip', 'tilt', 'zoom']][lv - 1]);
      let other = base;
      if (vr === 'person' && crew.length > 1) {
        // someone who looks unlike the sitter: furthest in colour and build, picked from the top third
        const t0 = toneOf(base), dd = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]);
        const ranked = crew.slice(1).map(d => [d, dd(toneOf(d), t0)]).sort((a, b) => b[1] - a[1]);
        other = g.pick(ranked.slice(0, Math.max(1, Math.ceil(ranked.length / 3))))[0];
      }
      const dir0 = g.chance(0.5) ? 1 : -1;
      const look = { d: base, dir: dir0, tilt: 0, zoom: 1 };
      const oddLook = Object.assign({}, look, vr === 'person' ? { d: other } : vr === 'flip' ? { dir: -dir0 } : vr === 'tilt' ? { tilt: g.pick([-1, 1]) * 0.34 } : { zoom: 1.3 });
      const odd = g.randi(0, n - 1);
      const AX = 50, AY = 250, AW = 620, AH = 880, cw = AW / cols, chh = AH / rows;
      const PW = Math.round(cw * 0.8), PH = Math.round(Math.min(chh * 0.8, PW * 1.3)), M = Math.max(9, Math.round(PW * 0.07));
      const bgi = g.randi(0, 3), BG = [C.sky, C.wall, C.pink, C.cream][bgi];
      // the lines sag a little across the whole room
      const lineY = (r, x) => AY + r * chh + (chh - PH) / 2 + 6 + 10 * Math.sin(Math.PI * P.cl((x - v.x) / v.w));
      const items = [];
      for (let i = 0; i < n; i++) {
        const x = AX + (i % cols + 0.5) * cw + g.rand(-6, 6), py = lineY(Math.floor(i / cols), x);
        items.push({ x, py, cy: py - 8 + PH / 2, ph: g.rand(0, 6), a: 0, av: 0 });
      }
      let picked = -1, pickT = 0, tt = 0, oddReady = false;

      const room = () => g.bake('j4:odd:' + lv, (c) => {
        // black boards under a red safelight
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, v.h + 60, 4000, 0), C.black, 0, { tex: 0.6, edge: false });
        for (let x = Math.floor((v.x - 80) / 80) * 80; x < v.x + v.w + 80; x += 80) {
          fill(c, P.rect(x, v.y - 30, 3, 1170 - v.y, 4001 + x, 0.4), 'rgba(0,0,0,.4)');
          fill(c, P.rect(x + 3, v.y - 30, 2, 1170 - v.y, 4002 + x, 0.4), 'rgba(255,220,200,.05)');
        }
        let gr = c.createRadialGradient(170, 130, 10, 170, 130, 820);
        gr.addColorStop(0, 'rgba(224,85,58,.5)'); gr.addColorStop(0.45, 'rgba(224,85,58,.16)'); gr.addColorStop(1, 'rgba(224,85,58,.03)');
        c.fillStyle = gr; c.fillRect(v.x - 30, v.y - 30, v.w + 60, v.h + 60);
        // the safelight on its cord
        cord(c, [[170, v.y - 30], [170, 74]], 3, C.ink);
        P.lay(c, P.poly([[118, 82], [222, 82], [232, 164], [108, 164]], 4005, 1), C.ink, 2.4);
        P.lay(c, P.rect(150, 70, 40, 16, 4006, 0.6), C.ink, 2.6);
        P.lay(c, P.rect(122, 96, 96, 56, 4007, 1), C.tomato, 2.6);
        gr = c.createRadialGradient(170, 124, 4, 170, 124, 60); gr.addColorStop(0, 'rgba(255,200,170,.8)'); gr.addColorStop(1, 'rgba(255,200,170,0)');
        c.fillStyle = gr; c.fillRect(122, 96, 96, 56);
        P.lay(c, P.rect(108, 160, 124, 8, 4008, 0.6), C.ink, 2.8);
        // the darkroom timer, its glowing hand
        P.lay(c, P.rect(528, 78, 130, 128, 4010, 1.4), C.ink, 2.4);
        P.lay(c, P.ell(593, 140, 52, 52, 4011, 1), C.black, 1);
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; P.lay(c, P.ell(593 + Math.cos(a) * 42, 140 + Math.sin(a) * 42, 3, 3, 4012 + i, 0.3), C.leaf, 0.3, { tex: 0, edge: false }); }
        c.save(); c.translate(593, 140); c.rotate(0.9); P.lay(c, P.rect(-3, -40, 6, 44, 4030, 0.4), C.leaf, 1.4, { tex: 0 }); c.restore();
        P.lay(c, P.ell(593, 140, 6, 6, 4031, 0.4), C.tomato, 1.6, { tex: 0 });
        P.text(c, 'MIN', 593, 196, 15, MONO, C.grey);
        // the wet bench and its three trays
        P.lay(c, P.rect(v.x - 30, 1140, v.w + 60, 24, 4040, 1), C.grey, 2.2);
        P.lay(c, P.rect(v.x - 30, 1162, v.w + 60, v.y + v.h - 1132, 4041, 1), C.coffee, 1.4, { tex: 0.7 });
        for (let x = Math.floor((v.x - 120) / 160) * 160; x < v.x + v.w + 160; x += 160) fill(c, P.rect(x, 1170, 3, v.y + v.h - 1160, 4042 + x, 0.5), 'rgba(0,0,0,.3)');
        [[150, C.teal2], [360, C.mustard], [570, C.grey]].forEach(([x, col], i) => {
          P.lay(c, P.poly([[x - 98, 1116], [x + 98, 1116], [x + 92, 1146], [x - 92, 1146]], 4050 + i, 1), C.card, 2);
          P.lay(c, P.rect(x - 90, 1118, 180, 6, 4054 + i, 0.6), col, 2.1, { tex: 0.3 });
        });
        // the lines; past the edges of the stage they carry strips of negatives
        for (let r = 0; r < rows; r++) {
          const pts = []; for (let x = v.x - 30; x <= v.x + v.w + 30; x += 24) pts.push([x, lineY(r, x)]);
          cord(c, pts, 2.6, 'rgba(239,230,210,.85)');
          for (let x = Math.floor((v.x + 30) / 70) * 70; x < v.x + v.w - 20; x += 70) {
            if (x > -10 && x < 730) continue;
            const y = lineY(r, x), hgt = chh * 0.8;
            P.lay(c, P.rect(x - 17, y - 4, 34, hgt, 4060 + x + r, 0.8), C.ink, 2.2, { tex: 0.4 });
            for (let k = 0; k < 3; k++) P.lay(c, P.rect(x - 11, y + 6 + k * hgt / 3, 22, hgt / 3 - 10, 4070 + x + k + r, 0.5), 'rgba(154,151,143,.55)', 0, { tex: 0, edge: false });
            for (let yy = y + 2; yy < y + hgt - 6; yy += 10) { fill(c, P.rect(x - 15, yy, 3, 4, 1, 0), 'rgba(239,230,210,.5)'); fill(c, P.rect(x + 12, yy, 3, 4, 1, 0), 'rgba(239,230,210,.5)'); }
            P.lay(c, P.rect(x - 4, y - 14, 8, 26, 4080 + x + r, 0.4), C.kraft, 2.6);
          }
        }
      });
      // one print: white border, a studio backdrop, the sitter cropped head and shoulders
      const printS = (L) => S('odd:' + (L.d ? L.d.id : 'x') + ':' + L.dir + ':' + L.tilt + ':' + L.zoom + ':' + PW + 'x' + PH + ':' + bgi, PW, PH, (c) => {
        P.lay(c, P.rect(-PW / 2, -PH / 2, PW, PH, 4100 + PW, 1), C.card, 2.4, { tex: 0.4 });
        const x0 = -PW / 2 + M, y0 = -PH / 2 + M, wi = PW - 2 * M, hi = PH - 2 * M;
        c.save(); c.beginPath(); c.rect(x0, y0, wi, hi); c.clip();
        c.fillStyle = BG; c.fillRect(x0, y0, wi, hi);
        const gr = c.createRadialGradient(x0 + wi * 0.42, y0 + hi * 0.34, 4, x0 + wi * 0.42, y0 + hi * 0.34, hi);
        gr.addColorStop(0, 'rgba(255,250,235,.4)'); gr.addColorStop(1, 'rgba(40,24,12,.3)'); c.fillStyle = gr; c.fillRect(x0, y0, wi, hi);
        if (L.d) {
          const d = L.d, f = faceOf(d), FH = hi * 2.5 * L.zoom, w = FH * d.img.width / d.img.height;
          const fx = (d.face || 1) * L.dir < 0 ? 1 - f.x : f.x;
          c.translate(0, y0 + hi * 0.4); c.rotate(L.tilt);
          P.stand(c, d, -(fx - 0.5) * w, FH * (1 - f.y), FH, L.dir);
        }
        c.restore();
        c.strokeStyle = 'rgba(42,38,34,.3)'; c.lineWidth = 1.2; c.strokeRect(x0, y0, wi, hi);
        fill(c, [[x0 + wi * 0.55, y0], [x0 + wi * 0.7, y0], [x0 + wi * 0.2, y0 + hi], [x0 + wi * 0.05, y0 + hi]], 'rgba(255,255,255,.08)');
        // two clothes pegs, cut with the print so a frame draws one image per print
        for (const sd of [-1, 1]) {
          const px = sd * (PW / 2 - 16), py = 12 - PH / 2;
          P.lay(c, P.rect(px - 8, py - 28, 7, 56, 4110, 0.5), C.kraft, 2.4);
          P.lay(c, P.rect(px + 1, py - 28, 7, 56, 4111, 0.5), C.kraft2, 2.5);
          P.lay(c, P.rect(px - 10, py - 6, 20, 6, 4112, 0.4), C.grey, 2.7);
        }
      });
      const warm = warmer([() => printS(look), () => { printS(oddLook); oddReady = true; }]);
      return {
        update(dt) {
          tt += dt;
          for (const it of items) { it.av += (-it.a * 70 - it.av * 3.2) * dt; it.a += it.av * dt; }
        },
        draw(c) {
          bake(g, c, room());
          warm();
          const k = P.cl((tt - pickT) / 0.28), k2 = P.cl((tt - pickT - 0.2) / 0.28);
          for (let i = 0; i < n; i++) {
            const it = items[i], rot = Math.sin(tt * 1.3 + it.ph) * 0.02 + it.a;
            c.save(); c.translate(it.x, it.py); c.rotate(rot);
            P.put(c, i === odd && oddReady ? printS(oddLook) : printS(look), 0, PH / 2 - 8);
            if (picked >= 0) {
              if (i === odd) loop(c, 0, PH / 2 - 8, PW * 0.6, PH * 0.58, picked === odd ? k : k2, picked === odd ? C.tomato : C.mustard, 4120 + i);
              if (i === picked && picked !== odd) cross(c, 0, PH / 2 - 8, PW * 0.3, k, C.tomato);
            }
            c.restore();
          }
        },
        down(x, y) {
          if (picked >= 0 || g.t < 0.4) return;
          let best = -1, bd = Math.max(cw, chh) * 0.62;
          items.forEach((it, i) => { const d = g.dist(x, y, it.x, it.cy); if (d < bd) { bd = d; best = i; } });
          if (best < 0) return;
          picked = best; pickT = tt;
          if (best === odd) {
            items[odd].av = 3.2; g.sfx('ding'); g.win();
            g.burst(items[odd].x, items[odd].cy, { n: 12, kind: 'star', colors: [C.mustard, C.card], speed: 460, size: 16, grav: 500 });
          } else { items[best].av = 1.6; g.sfx('buzz'); g.shake(8); g.lose(); }
        },
        peek: () => ({ odd, vr, items: items.map(it => [Math.round(it.x), Math.round(it.cy)]) })
      };
    }
  };

  // ======================================================================
  // PLUG IN: the garage workbench at night. Drag the plug to the socket.
  // Level 3: the socket hangs from a cord reel and bobs up and down.
  // ======================================================================
  J.plug = {
    id: 'plug', verb: 'Plug in', hint: 'drag', dur: 4,
    make(g) {
      const v = g.view, lv = g.level, app = g.pick(['lamp', 'tv', 'toaster']), FY = 1110;
      const sock = { x: lv === 1 ? 570 : 590, y: lv === 1 ? 800 : 560, s: lv === 1 ? 1 : 0.82, by: 0 };
      if (lv === 3) sock.by = sock.y = 680;
      const p = { x: g.rand(300, 420), y: FY - 46, held: false, vy: 0, in: false, inT: 0 };
      // where the cord leaves the appliance at floor level
      const A = app === 'lamp' ? { x: 186, y: FY - 8 } : { x: 300, y: FY - 8 };
      let dx = 0, dy = 0, tt = 0, said = false;
      const anchor = app === 'tv' ? g.staff(1)[0] : null, pup = anchor ? g.puppet(anchor) : null;
      const prongTip = () => ({ x: p.x + 90, y: p.y });
      // a slatted crate for the tv or toaster to stand on
      function crate(c, x, y, w, h, sd) {
        P.lay(c, P.rect(x, y, w, h, sd, 1.2), C.kraft, 2);
        for (let k = 1; k < 4; k++) fill(c, P.rect(x + 8, y + k * h / 4 - 2, w - 16, 3, sd + k, 0.4), 'rgba(90,54,32,.4)');
        P.lay(c, P.rect(x, y, 16, h, sd + 5, 0.8), C.kraft2, 2.2); P.lay(c, P.rect(x + w - 16, y, 16, h, sd + 6, 0.8), C.kraft2, 2.2);
        P.lay(c, P.rect(x, y, w, 14, sd + 7, 0.8), C.kraft2, 2.3);
        P.text(c, 'FRAGILE', x + w / 2, y + h * 0.62, 18, MONO, 'rgba(90,54,32,.6)');
      }
      const room = () => g.bake('j4:plug:' + app + ':' + lv, (c) => {
        // a breeze block wall, its mortar and a few odd blocks
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, FY - v.y + 30, 4200, 0), C.wall, 0, { tex: 0.7, edge: false });
        for (let y = FY, r = 0; y > v.y - 64; y -= 64, r++) for (let x = Math.floor((v.x - 160) / 128) * 128 + (r % 2) * 64; x < v.x + v.w + 128; x += 128) {
          const hsh = ((x * 7 + r * 13) % 5 + 5) % 5;
          if (hsh === 1) { c.fillStyle = 'rgba(255,250,235,.12)'; c.fillRect(x, y - 64, 128, 64); }
          if (hsh === 3) { c.fillStyle = 'rgba(90,70,50,.07)'; c.fillRect(x, y - 64, 128, 64); }
          c.fillStyle = 'rgba(90,70,50,.3)'; c.fillRect(x, y - 64, 128, 3); c.fillRect(x, y - 64, 3, 64);
        }
        // the rafter along the top
        P.lay(c, P.rect(v.x - 30, 44, v.w + 60, 46, 4201, 1), C.brown, 2.4);
        for (let x = Math.floor((v.x - 200) / 300) * 300; x < v.x + v.w + 300; x += 300) P.lay(c, P.rect(x, v.y - 30, 40, 76 - v.y, 4202 + x, 0.8), C.coffee, 2.6);
        // the pegboard and its tools, each over its painted outline
        P.lay(c, P.rect(244, 176, 470, 460, 4210, 1.4), C.brown, 2.2);
        P.lay(c, P.rect(256, 188, 446, 436, 4211, 1), C.kraft, 0.4, { tex: 0.8 });
        c.fillStyle = 'rgba(90,54,32,.5)';
        for (let y = 204; y < 620; y += 24) for (let x = 272; x < 694; x += 24) { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
        const ghost = (pts) => fill(c, pts.map(([x, y]) => [x + 5, y + 5]), 'rgba(42,38,34,.16)');
        // hammer
        ghost(P.rect(304, 236, 16, 150, 1, 0)); ghost(P.rect(284, 220, 56, 28, 1, 0));
        P.lay(c, P.rect(304, 236, 16, 150, 4220, 0.6), C.kraft2, 2); P.lay(c, P.rect(284, 220, 56, 28, 4221, 0.6), C.grey, 2.2);
        P.lay(c, P.poly([[340, 222], [360, 214], [352, 238], [340, 246]], 4222, 0.4), C.grey, 2.2);
        // saw
        const saw = [[372, 250], [470, 236], [470, 290], [372, 420]];
        ghost(saw); P.lay(c, P.poly(saw, 4223, 0.6), C.grey, 2.1);
        for (let k = 0; k < 9; k++) { const t = k / 9; fill(c, [[372 + t * 98, 420 - t * 130], [380 + t * 98, 410 - t * 130], [376 + t * 98, 426 - t * 130]], C.ink); }
        P.lay(c, P.poly([[446, 230], [500, 228], [502, 298], [446, 300]], 4224, 0.8), C.tomato, 2.3);
        P.lay(c, P.rect(462, 248, 24, 32, 4225, 0.4), C.kraft, 0.3, { edge: false });
        // a missing tool's outline
        c.save(); c.strokeStyle = 'rgba(224,85,58,.7)'; c.lineWidth = 4; c.setLineDash([8, 6]);
        P.path(c, [[530, 220], [560, 220], [552, 246], [552, 390], [538, 390], [538, 246]]); c.stroke(); c.restore();
        // three screwdrivers
        [[600, C.mustard], [630, C.teal], [660, C.tomato]].forEach(([x, col], k) => {
          ghost(P.rect(x - 4, 230, 8, 150, 1, 0));
          P.lay(c, P.rect(x - 3, 300, 6, 90, 4226 + k, 0.4), C.grey, 2); P.lay(c, P.rect(x - 9, 230, 18, 74, 4229 + k, 0.6), col, 2.2);
        });
        // a wrench across the bottom
        c.save(); c.translate(380, 520); c.rotate(-0.12);
        ghost(P.rect(-110, -10, 220, 20, 1, 0));
        P.lay(c, P.rect(-110, -10, 220, 20, 4232, 0.6), C.grey, 2.2);
        P.lay(c, P.poly([[-140, -24], [-100, -26], [-100, 26], [-140, 24], [-128, 10], [-128, -10]], 4233, 0.5), C.grey, 2.3);
        P.lay(c, P.ell(116, 0, 26, 26, 4234, 0.6), C.grey, 2.3); P.lay(c, P.ell(116, 0, 11, 11, 4235, 0.4), C.kraft, 0.2, { edge: false });
        c.restore();
        // the shelf of paint tins
        P.lay(c, P.rect(14, 214, 214, 16, 4240, 0.8), C.brown, 2.4);
        P.lay(c, P.poly([[30, 230], [50, 230], [50, 262]], 4241, 0.4), C.coffee, 2); P.lay(c, P.poly([[190, 230], [210, 230], [210, 262]], 4242, 0.4), C.coffee, 2);
        [[56, C.tomato, 60], [118, C.teal, 74], [178, C.mustard, 50]].forEach(([x, col, h], k) => {
          P.lay(c, P.rect(x - 26, 214 - h, 52, h, 4243 + k, 0.8), C.grey, 2.4);
          P.lay(c, P.rect(x - 26, 214 - h * 0.78, 52, h * 0.56, 4246 + k, 0.6), col, 2.5);
          fill(c, P.rect(x - 22, 214 - h * 0.64, 6, h * 0.3, 1, 0), 'rgba(255,255,255,.3)');
        });
        // a calendar from a tyre shop
        c.save(); c.translate(128, 382); c.rotate(-0.04);
        P.lay(c, P.rect(-64, -88, 128, 176, 4255, 1), C.card, 1.8);
        P.lay(c, P.rect(-64, -88, 128, 70, 4256, 0.8), C.navy, 0.4);
        P.lay(c, P.ell(0, -54, 24, 24, 4257, 0.8), C.ink, 0.8); P.lay(c, P.ell(0, -54, 10, 10, 4258, 0.4), C.grey, 1);
        for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) fill(c, P.rect(-54 + k * 18, -6 + r * 17, 12, 10, 1, 0), r === 2 && k === 3 ? C.tomato : 'rgba(42,38,34,.18)');
        P.lay(c, P.ell(0, -92, 4, 4, 4259, 0.3), C.ink, 2, { tex: 0 });
        c.restore();
        // the floor: a concrete slab, a stain, a joint
        P.lay(c, P.rect(v.x - 30, FY, v.w + 60, v.y + v.h - FY + 30, 4250, 0), C.grey, 1.2, { tex: 0.8, edge: false });
        P.lay(c, P.rect(v.x - 30, FY - 4, v.w + 60, 12, 4251, 0.8), '#8a877f', 1.4, { tex: 0.5 });
        fill(c, P.ell(540, 1196, 130, 22, 4252, 4), 'rgba(38,35,31,.18)');
        fill(c, P.rect(v.x - 30, 1176, v.w + 60, 2, 1, 0), 'rgba(38,35,31,.2)');
        // where the socket lives: a conduit to the rafter, or the reel that the socket hangs from
        if (lv < 3) {
          // down the far wall, along under the pegboard, into the top of the box
          const top = sock.y - 108 * sock.s, ry = lv === 1 ? 668 : top - 0, cx = 736;
          const run = (x, y, w, h, sd) => { P.lay(c, P.rect(x, y, w, h, sd, 0.6), C.grey, 1.8); fill(c, w > h ? P.rect(x, y + 3, w, 4, 1, 0) : P.rect(x + 3, y, 4, h, 1, 0), 'rgba(255,255,255,.25)'); };
          if (lv === 1) {
            run(cx - 9, 60, 18, ry - 60, 4260); run(sock.x - 9, ry - 9, cx - sock.x + 9, 18, 4261); run(sock.x - 9, ry, 18, top - ry, 4262);
            P.lay(c, P.poly(rr(cx - 16, ry - 16, 32, 32, 8), 4263, 0.6), '#8a877f', 2.2); P.lay(c, P.poly(rr(sock.x - 16, ry - 16, 32, 32, 8), 4264, 0.6), '#8a877f', 2.2);
            for (let y = 150; y < ry - 40; y += 150) P.lay(c, P.rect(cx - 14, y, 28, 10, 4265 + y, 0.4), '#8a877f', 2);
          } else {
            run(cx - 9, 60, 18, top - 60 + 30, 4260); run(sock.x + 40, top + 12, cx - sock.x - 40, 18, 4261);
            P.lay(c, P.poly(rr(cx - 16, top + 5, 32, 32, 8), 4263, 0.6), '#8a877f', 2.2);
          }
        } else {
          P.lay(c, P.rect(560, 84, 60, 26, 4265, 0.6), C.ink, 2.6);
          P.lay(c, P.ell(590, 150, 58, 58, 4266, 1.2), C.mustard, 2.8);
          P.lay(c, P.ell(590, 150, 40, 40, 4267, 1), C.tomato2, 0.4, { edge: false });
          P.lay(c, P.ell(590, 150, 14, 14, 4268, 0.6), C.ink, 3);
          P.lay(c, P.rect(578, 196, 24, 20, 4269, 0.4), C.ink, 3);
        }
        // the appliance, switched off
        if (app === 'lamp') {
          P.lay(c, P.ell(150, FY - 2, 76, 16, 4270, 1), C.ink, 1.6);
          P.lay(c, P.ell(150, FY - 10, 56, 12, 4271, 1), C.coffee, 1.8);
          P.lay(c, P.rect(143, 646, 14, FY - 656, 4272, 0.5), C.mustard, 2);
          fill(c, P.rect(146, 646, 3, FY - 656, 1, 0), 'rgba(255,255,255,.35)');
          P.lay(c, P.ell(150, 880, 13, 7, 4273, 0.4), C.mustard, 2.2);
          cord(c, [[160, FY - 12], [178, FY - 8], [186, FY - 8]], 9, C.tomato);
        } else if (app === 'tv') {
          crate(c, 52, 922, 236, 188, 4280);
          cord(c, [[290, 850], [312, 870], [310, 1000], [300, FY - 8]], 9, C.tomato);
          P.lay(c, P.ell(170, 692, 40, 14, 4290, 0.8), C.ink, 2);
          P.lay(c, P.rect(36, 692, 268, 232, 4291, 1), C.teal, 2.6, { tex: 0.6 });
          P.lay(c, P.poly(rr(54, 708, 232, 176, 24), 4292, 1, 16), C.cream, 2.6);
          P.lay(c, P.rect(36, 892, 268, 32, 4293, 0.8), C.teal2, 2.7);
          for (let k = 0; k < 5; k++) fill(c, P.rect(60 + k * 12, 900, 6, 18, 1, 0), 'rgba(0,0,0,.35)');
          P.lay(c, P.ell(232, 908, 10, 10, 4294, 0.5), C.mustard, 2.8); P.lay(c, P.ell(266, 908, 10, 10, 4295, 0.5), C.mustard, 2.8);
          P.lay(c, P.rect(40, 924, 26, 10, 4296, 0.4), C.ink, 2); P.lay(c, P.rect(274, 924, 26, 10, 4297, 0.4), C.ink, 2);
        } else {
          crate(c, 52, 952, 236, 158, 4280);
          cord(c, [[272, 920], [300, 930], [306, 1040], [300, FY - 8]], 9, C.tomato);
        }
      });
      // the parts that change when the power comes on
      const tvScreen = (on) => S('plug:scr' + (on ? 1 : 0), 220, 170, (c) => {
        P.lay(c, P.poly(rr(-102, -78, 204, 156, 18), 4300, 0.8, 14), on ? C.sky : C.ink, 0.4, { tex: 0.5 });
        if (!on) { c.globalAlpha = 0.3; P.lay(c, P.poly(rr(-102, -78, 204, 156, 18), 4300, 0.8, 14), C.teal2, 0, { tex: 0, edge: false }); c.globalAlpha = 1; fill(c, [[-80, -50], [-40, -62], [-36, -56], [-76, -44]], 'rgba(255,255,255,.3)'); }
      });
      const newsS = () => S('plug:news', 220, 170, (c) => { fill(c, P.rect(-110, 40, 220, 50, 1, 0), C.navy); P.lay(c, P.rect(-94, 47, 76, 22, 4301, 0.4), C.tomato, 1); P.text(c, 'NEWS', -56, 64, 16, ULTRA, C.card); });
      const tvGlass = () => S('plug:glass', 220, 170, (c) => {
        c.fillStyle = 'rgba(0,0,0,.08)'; for (let y = -76; y < 78; y += 6) c.fillRect(-100, y, 200, 2);
        fill(c, [[-90, -66], [-30, -72], [-90, -10]], 'rgba(255,255,255,.18)');
      });
      const antS = () => S('plug:ant', 200, 120, (c) => {
        cord(c, [[-12, 40], [-62, -40]], 5, C.ink); cord(c, [[12, 40], [70, -46]], 5, C.ink);
        P.lay(c, P.ell(-62, -40, 7, 7, 4302, 0.4), C.ink, 2.2); P.lay(c, P.ell(70, -46, 7, 7, 4303, 0.4), C.ink, 2.2);
      });
      const shadeS = (on) => S('plug:shade' + (on ? 1 : 0), 200, 160, (c) => {
        const pts = P.poly([[-86, 66], [86, 66], [48, -66], [-48, -66]], 4310, 1.4);
        P.lay(c, pts, on ? C.mustard : C.cream, 2.8);
        if (on) { const gr = c.createRadialGradient(0, 60, 4, 0, 40, 110); gr.addColorStop(0, 'rgba(255,250,230,.9)'); gr.addColorStop(1, 'rgba(255,250,230,0)'); c.save(); P.path(c, pts); c.clip(); c.fillStyle = gr; c.fillRect(-90, -70, 180, 140); c.restore(); }
        P.lay(c, P.rect(-88, 54, 176, 14, 4311, 0.6), C.teal, 3); P.lay(c, P.rect(-50, -68, 100, 10, 4312, 0.6), C.teal, 3);
        cord(c, [[56, 68], [56, 104]], 2, C.ink); P.lay(c, P.ell(56, 108, 5, 6, 4313, 0.3), C.mustard, 3.2);
      });
      const toasterS = (on) => S('plug:toaster' + (on ? 1 : 0), 230, 150, (c) => {
        P.lay(c, P.poly(rr(-100, -60, 200, 122, 36), 4320, 1.2, 16), C.grey, 2.6, { tex: 0.4 });
        fill(c, rr(-86, -46, 172, 16, 8), 'rgba(255,255,255,.4)');
        fill(c, rr(-90, 36, 180, 12, 6), 'rgba(38,35,31,.22)');
        P.lay(c, P.rect(-100, 52, 200, 12, 4321, 0.6), C.ink, 2.7);
        P.lay(c, P.ell(-60, 14, 15, 15, 4322, 0.6), C.card, 2.8); P.lay(c, P.rect(-62, 2, 4, 12, 4323, 0.2), C.ink, 3, { tex: 0 });
        P.lay(c, P.ell(64, 14, 8, 8, 4324, 0.4), on ? C.tomato : C.coffee, 2.8);
        P.lay(c, P.rect(98, -30, 10, 60, 4325, 0.4), C.ink, 2.4);
        P.lay(c, P.rect(98, on ? 16 : -26, 22, 14, 4326, 0.4), C.ink, 2.9);
      });
      const toastS = () => S('plug:toast', 80, 100, (c) => {
        const pts = [[-30, 40], [-30, -22], [-36, -34], [-24, -44], [0, -46], [24, -44], [36, -34], [30, -22], [30, 40]];
        P.lay(c, P.poly(pts, 4330, 1, 10), C.brown, 2);
        P.lay(c, P.poly(pts.map(([x, y]) => [x * 0.8, y * 0.84 + 4]), 4331, 1, 10), C.kraft, 0.4);
      });
      const toastSlot = () => S('plug:slot', 230, 40, (c) => { P.lay(c, P.poly(rr(-80, -7, 70, 14, 6), 4332, 0.4), C.ink, 0.4, { tex: 0 }); P.lay(c, P.poly(rr(10, -7, 70, 14, 6), 4333, 0.4), C.ink, 0.4, { tex: 0 }); });
      const sockS = () => S('plug:sock' + lv, 180, 290, (c) => {
        c.scale(sock.s, sock.s);
        if (lv === 3) {
          P.lay(c, P.poly([[-14, -138], [14, -138], [18, -108], [-18, -108]], 4340, 0.5), C.ink, 2.2);
          P.lay(c, P.poly(rr(-76, -114, 152, 228, 28), 4341, 1.2, 16), C.mustard, 2.6);
          for (let k = 0; k < 3; k++) fill(c, P.rect(-66, -100 + k * 8, 132, 3, 1, 0), 'rgba(90,54,32,.3)');
        } else {
          P.lay(c, P.poly(rr(-74, -108, 148, 216, 10), 4342, 1, 16), C.grey, 2.2);
          for (const [x, y] of [[-62, -96], [62, -96], [-62, 96], [62, 96]]) P.lay(c, P.ell(x, y, 4, 4, 4343 + x + y, 0.3), '#8a877f', 2.4, { tex: 0 });
        }
        P.lay(c, P.poly(rr(-60, -92, 120, 184, 22), 4344, 1, 16), C.card, 2.8);
        P.lay(c, P.poly(rr(-42, -62, 84, 124, 18), 4345, 0.8, 14), C.cream, 0.5);
        P.lay(c, P.poly(rr(-23, -40, 15, 36, 5), 4346, 0.3), C.ink, 0.3, { tex: 0 });
        P.lay(c, P.poly(rr(8, -40, 15, 36, 5), 4347, 0.3), C.ink, 0.3, { tex: 0 });
        P.lay(c, P.ell(0, 30, 10, 10, 4348, 0.4), C.ink, 0.3, { tex: 0 });
        for (const y of [-78, 78]) { P.lay(c, P.ell(0, y, 7, 7, 4349 + y, 0.4), C.grey, 3); fill(c, P.rect(-5, y - 1, 10, 2.4, 1, 0), C.ink); }
      });
      const plugS = () => S('plug:plug', 200, 120, (c) => {
        for (const y of [-16, 16]) { P.lay(c, P.rect(34, y - 6, 62, 12, 4360 + y, 0.4), C.mustard, 1.8); fill(c, P.ell(84, y, 2.5, 2.5, 1, 0), 'rgba(42,38,34,.6)'); }
        P.lay(c, P.poly([[-86, -14], [-56, -24], [-56, 24], [-86, 14]], 4361, 0.5), C.tomato2, 2.2);
        P.lay(c, P.poly(rr(-60, -48, 104, 96, 22), 4362, 1, 14), C.tomato, 2.6, { tex: 0.6 });
        P.lay(c, P.rect(30, -44, 14, 88, 4363, 0.5), C.tomato2, 2.7);
        for (let k = 0; k < 4; k++) fill(c, P.rect(-42 + k * 16, -34, 4, 68, 1, 0), 'rgba(90,20,10,.25)');
        fill(c, rr(-52, -40, 70, 10, 5), 'rgba(255,255,255,.25)');
      });
      const zapS = () => S('plug:zap', 200, 200, (c) => { P.lay(c, P.star(0, 0, 90, 40, 9, 4370), C.mustard, 3); P.lay(c, P.star(0, 0, 50, 24, 9, 4371), C.card, 3.2); });
      const warm = warmer([plugS, sockS, zapS, () => tvScreen(1), newsS, tvGlass, antS, () => shadeS(1), () => toasterS(1), toastS, toastSlot, () => anchor && P.card(anchor, 380, 1)]);
      return {
        update(dt) {
          tt += dt;
          if (lv === 3 && !p.in) sock.y = sock.by + Math.sin(g.t * 2.2) * 170;
          if (pup) pup.update(dt);
          if (p.in) { p.inT += dt; p.x = sock.x - 100; p.y = sock.y; return; }
          if (!p.held) {
            p.vy += 3000 * dt; p.y += p.vy * dt;
            if (p.y > FY - 46) { p.y = FY - 46; p.vy = p.vy > 300 ? -p.vy * 0.3 : 0; }
          }
          if (p.held) {
            const t = prongTip();
            if (g.dist(t.x, t.y, sock.x - 12, sock.y) < 78 * sock.s + 10) {
              p.in = true; p.held = false;
              g.sfx('click'); g.sfx('zap', 0.05); g.sfx('ding', 0.15); g.shake(6);
              if (pup && !said) { said = true; g.speak(pup, { n: 6, vol: 0.22 }); }
              g.burst(sock.x - 20, sock.y, { n: 12, kind: 'star', colors: [C.mustard, C.card], speed: 460, size: 16 });
              if (app === 'toaster') g.burst(170, 780, { n: 6, kind: 'puff', colors: [C.card, C.cream], speed: 120, angle: -Math.PI / 2, spread: 0.6, grav: -200, life: 0.9, size: 14, drag: 0.2 });
              g.win();
            }
          }
        },
        draw(c) {
          bake(g, c, room());
          warm();
          const on = p.in ? P.cl(p.inT / 0.12) : 0, flick = on > 0 && p.inT < 0.3 ? (Math.floor(p.inT * 30) % 2) : 1;
          const lit = on * flick;
          // the appliance
          if (app === 'lamp') {
            if (lit) {
              c.save(); c.globalAlpha = 0.5 + Math.sin(tt * 20) * 0.04;
              const gr = c.createLinearGradient(0, 650, 0, FY);
              gr.addColorStop(0, 'rgba(255,240,190,.7)'); gr.addColorStop(1, 'rgba(255,240,190,.1)');
              c.fillStyle = gr; c.beginPath(); c.moveTo(68, 652); c.lineTo(232, 652); c.lineTo(360, FY + 30); c.lineTo(-60, FY + 30); c.fill(); c.restore();
            }
            P.put(c, shadeS(lit > 0), 150, 586);
          } else if (app === 'tv') {
            P.put(c, antS(), 170, 660);
            P.put(c, tvScreen(lit > 0), 170, 796);
            if (lit && pup) {
              c.save(); P.path(c, rr(68, 718, 204, 156, 18)); c.clip();
              const f = faceOf(anchor), FH = 380, w = FH * anchor.img.width / anchor.img.height, fx = (anchor.face || 1) < 0 ? 1 - f.x : f.x;
              pup.draw(c, 170 - (fx - 0.5) * w, 772 + FH * (1 - f.y), FH, 1);
              P.put(c, newsS(), 170, 796);
              c.restore();
            }
            P.put(c, tvGlass(), 170, 796);
            if (lit) { c.globalAlpha = 0.25 * (1 - P.cl(p.inT / 0.5)); P.put(c, zapS(), 170, 796, 0, 1.4, 1); c.globalAlpha = 1; }
          } else {
            const up = lit ? P.back((p.inT - 0.05) / 0.3) : 0;
            c.save(); c.beginPath(); c.rect(40, 600, 260, 236); c.clip();
            P.put(c, toastS(), 128, 870 - up * 78, -0.03); P.put(c, toastS(), 210, 876 - up * 96, 0.04);
            c.restore();
            P.put(c, toastSlot(), 170, 834);
            P.put(c, toasterS(lit > 0), 170, 892);
          }
          // the socket, and the reel's cord at level 3
          if (lv === 3) cord(c, [[590, 210], [sock.x, sock.y - 112 * sock.s]], 7, C.ink, 'rgba(255,255,255,.2)');
          P.put(c, sockS(), sock.x, sock.y);
          // the cord: from the appliance, along the floor, up to the plug
          const tail = { x: p.x - 84, y: p.y };
          const mx = (A.x + tail.x) / 2, my = Math.max(A.y, tail.y) + 60 + Math.max(0, 260 - Math.abs(tail.x - A.x) * 0.3);
          const pts = [];
          for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([(1 - t) * (1 - t) * A.x + 2 * (1 - t) * t * mx + t * t * tail.x, Math.min(FY - 6, (1 - t) * (1 - t) * A.y + 2 * (1 - t) * t * my + t * t * tail.y)]); }
          cord(c, pts, 12, C.tomato, 'rgba(255,255,255,.22)');
          if (p.held) shade(c, p.x + 10, FY - 2, 66, 10, 0.2);
          P.put(c, plugS(), p.x, p.y, p.held ? Math.sin(tt * 7) * 0.03 : 0);
          if (p.in && p.inT < 0.35) { const k = 1 - p.inT / 0.35; P.put(c, zapS(), sock.x - 20, sock.y, p.inT * 3, k, k); }
        },
        down(x, y) {
          if (p.in) return;
          if (g.dist(x, y, p.x, p.y) < 130) { p.held = true; dx = p.x - x; dy = p.y - y; p.vy = 0; g.sfx('tap'); }
        },
        move(x, y) { if (p.held) { p.x = g.clamp(x + dx * 0.5, 60, 660); p.y = g.clamp(y + dy * 0.5, 200, FY - 46); } },
        up() { if (p.held) { p.held = false; p.vy = 0; } },
        peek: () => ({ p: { x: p.x, y: p.y, in: p.in }, sock: { x: sock.x, y: sock.y, s: sock.s }, app })
      };
    }
  };

  // ======================================================================
  // STOP: the pressure gauge in a ship's engine room. Stop the needle in the green.
  // ======================================================================
  J.stop = {
    id: 'stop', verb: 'Stop', hint: 'tap', dur: 4, fired: 'Blew a gasket',
    make(g) {
      const v = g.view, lv = g.level, CX = 360, CY = 760, R = 250;
      const A0 = Math.PI * 1.08, A1 = Math.PI * 1.92;
      const W = [0.44, 0.31, 0.22][lv - 1];
      const gc = g.rand(A0 + W / 2 + 0.12, A1 - W / 2 - 0.12);
      const pass = [1.1, 0.8, 0.6][lv - 1];
      // start the needle away from the green
      const gu = (gc - A0) / (A1 - A0), off = gu > 0.5 ? 0 : 1;
      let u = off, dirU = off ? -1 : 1, stopped = false, ang = A0 + (A1 - A0) * u, stopT = 0, tt = 0, puff = 0;
      const band = P.band(CX, CY, R - 44, 44, gc - W / 2, gc + W / 2, 4400);
      const band2 = P.band(CX, CY, R - 52, 52, gc - W / 2 + 0.035, gc + W / 2 - 0.035, 4401);
      const pipe = (c, x, y, w, h, sd, vert) => {
        P.lay(c, P.rect(x, y, w, h, sd, 0.8), C.kraft2, 2);
        if (vert) { fill(c, P.rect(x + w * 0.18, y, w * 0.16, h, 1, 0), 'rgba(255,240,210,.3)'); fill(c, P.rect(x + w * 0.72, y, w * 0.2, h, 1, 0), 'rgba(90,40,20,.25)'); }
        else { fill(c, P.rect(x, y + h * 0.18, w, h * 0.16, 1, 0), 'rgba(255,240,210,.3)'); fill(c, P.rect(x, y + h * 0.72, w, h * 0.2, 1, 0), 'rgba(90,40,20,.25)'); }
      };
      const wheel = (c, x, y, r, sd) => {
        P.lay(c, P.band(x, y, r, r - 11, 0, Math.PI * 2, sd), C.tomato, 2.8);
        for (let k = 0; k < 3; k++) { c.save(); c.translate(x, y); c.rotate(k * Math.PI / 3 + 0.3); P.lay(c, P.rect(-r + 6, -4, 2 * r - 12, 8, sd + 2 + k, 0.4), C.tomato2, 2.6); c.restore(); }
        P.lay(c, P.ell(x, y, 12, 12, sd + 6, 0.5), C.ink, 3);
      };
      const room = () => g.bake('j4:stop', (c) => {
        // riveted steel plates, painted teal above and navy below a red band
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, 930 - v.y, 4402, 0), C.teal2, 0, { tex: 0.7, edge: false });
        P.lay(c, P.rect(v.x - 30, 900, v.w + 60, 300, 4403, 0), C.navy, 0, { tex: 0.7, edge: false });
        const rivet = (x, y) => { c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(x + 1.5, y + 2, 4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill(); };
        for (let y = 740; y > v.y - 160; y -= 160) {
          c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(v.x - 30, y - 2, v.w + 60, 3); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(v.x - 30, y + 1, v.w + 60, 2);
          for (let x = Math.floor((v.x - 40) / 28) * 28; x < v.x + v.w + 28; x += 28) { rivet(x, y - 12); rivet(x, y + 12); }
        }
        for (let r = 0; r < 8; r++) {
          const y0 = 900 - (r + 1) * 160, of = (r % 2) * 120;
          for (let x = Math.floor((v.x - 240) / 240) * 240 + of; x < v.x + v.w + 240; x += 240) {
            c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y0, 3, 160); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(x + 3, y0, 2, 160);
            for (let y = y0 + 26; y < y0 + 150; y += 28) { rivet(x - 12, y); rivet(x + 14, y); }
          }
        }
        P.lay(c, P.rect(v.x - 30, 880, v.w + 60, 22, 4404, 0.8), C.tomato, 1.4);
        // the porthole: sea and a gull
        P.lay(c, P.ell(138, 214, 96, 96, 4410, 1.4), C.mustard, 2.6);
        P.lay(c, P.ell(138, 214, 78, 78, 4411, 1), C.kraft2, 1.2);
        c.save(); c.beginPath(); c.arc(138, 214, 70, 0, 7); c.clip();
        P.lay(c, P.rect(60, 136, 160, 160, 4412, 0), C.sky, 0, { tex: 0.5, edge: false });
        P.lay(c, P.ell(178, 178, 22, 22, 4413, 1), C.card, 0.6);
        const sea = (y, col, sd) => { const pts = [[50, 300]]; for (let x = 50; x <= 230; x += 15) pts.push([x, y + Math.sin(x * 0.12) * 5]); pts.push([230, 300]); P.lay(c, P.poly(pts, sd, 0.8, 20), col, 1); };
        sea(232, C.teal, 4414); sea(252, C.navy, 4415);
        fill(c, [[100, 190], [112, 182], [118, 188], [124, 182], [136, 190], [124, 186], [118, 192], [112, 186]], C.ink);
        fill(c, [[70, 160], [180, 136], [190, 150], [80, 176]], 'rgba(255,255,255,.18)');
        c.restore();
        for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + 0.2; P.lay(c, P.ell(138 + Math.cos(a) * 87, 214 + Math.sin(a) * 87, 5, 5, 4416 + k, 0.3), C.kraft2, 3, { tex: 0 }); }
        // the main pipe overhead, the gauge's stem, the pipe along the floor
        pipe(c, v.x - 30, 340, v.w + 60, 46, 4420);
        for (let x = Math.floor((v.x - 100) / 300) * 300 + 200; x < v.x + v.w + 100; x += 300) P.lay(c, P.rect(x, 330, 26, 66, 4421 + x, 0.6), C.mustard, 2.6);
        pipe(c, 342, 384, 36, 100, 4425, true);
        wheel(c, 640, 314, 44, 4430);
        P.lay(c, P.rect(636, 340, 8, 20, 4437, 0.3), C.ink, 2.6);
        pipe(c, 330, 1000, 60, 90, 4438, true);
        pipe(c, v.x - 30, 1080, v.w + 60, 70, 4440);
        for (let x = Math.floor((v.x - 100) / 300) * 300 + 140; x < v.x + v.w + 100; x += 300) if (Math.abs(x - 360) > 120) P.lay(c, P.rect(x, 1070, 28, 90, 4441 + x, 0.6), C.mustard, 2.4);
        P.lay(c, P.poly(rr(298, 1050, 124, 130, 14), 4445, 1), C.mustard, 2.6);
        for (const bx of [316, 404]) for (const by of [1068, 1162]) P.lay(c, P.ell(bx, by, 7, 7, 4446 + bx + by, 0.4), C.kraft2, 2.8, { tex: 0 });
        // the safety valve the steam escapes from
        P.lay(c, P.rect(474, 1030, 26, 52, 4450, 0.6), C.mustard, 2.6);
        P.lay(c, P.poly([[468, 1034], [506, 1034], [512, 1018], [462, 1018]], 4451, 0.6), C.kraft2, 2.8);
        wheel(c, 90, 1112, 34, 4455);
        // the floor plate
        P.lay(c, P.rect(v.x - 30, 1176, v.w + 60, v.y + v.h - 1150, 4460, 0), C.grey, 1.4, { tex: 0.7, edge: false });
        P.lay(c, P.rect(v.x - 30, 1172, v.w + 60, 10, 4461, 0.6), C.ink, 1.6);
        for (let y = 1200, r = 0; y < v.y + v.h + 20; y += 22, r++) for (let x = Math.floor(v.x / 36) * 36 + (r % 2) * 18; x < v.x + v.w + 36; x += 36) {
          c.save(); c.translate(x, y); c.rotate(r % 2 ? 0.6 : -0.6); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(-7, -1.5, 14, 3); c.restore();
        }
        // the gauge: brass ring and bolts, a cream face, ticks and the maker's plate
        P.lay(c, P.ell(CX, CY, R + 46, R + 46, 4470, 1.6), C.mustard, 3);
        fill(c, P.ell(CX + 6, CY + 8, R + 16, R + 16, 4471, 0.5), 'rgba(90,54,32,.35)');
        P.lay(c, P.ell(CX, CY, R + 16, R + 16, 4472, 1), C.kraft2, 0.6);
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3; P.lay(c, P.ell(CX + Math.cos(a) * (R + 31), CY + Math.sin(a) * (R + 31), 8, 8, 4473 + i, 0.4), C.kraft, 3.2); fill(c, P.rect(CX + Math.cos(a) * (R + 31) - 5, CY + Math.sin(a) * (R + 31) - 1.2, 10, 2.4, 1, 0), 'rgba(42,38,34,.6)'); }
        P.lay(c, P.ell(CX, CY, R + 8, R + 8, 4482, 1), C.card, 1.2, { tex: 0.4 });
        const gr = c.createRadialGradient(CX - 40, CY - 60, R * 0.4, CX, CY, R + 10);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.85, 'rgba(90,54,32,0)'); gr.addColorStop(1, 'rgba(90,54,32,.22)');
        c.fillStyle = gr; c.beginPath(); c.arc(CX, CY, R + 8, 0, 7); c.fill();
        c.save(); c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.arc(CX, CY, R - 8, A0, A1); c.stroke(); c.restore();
        for (let i = 0; i <= 16; i++) {
          const a = A0 + (A1 - A0) * i / 16, big = i % 4 === 0, r0 = R - (big ? 40 : 24), w = big ? 4.5 : 2.4;
          c.save(); c.translate(CX, CY); c.rotate(a); P.lay(c, P.rect(r0, -w, R - 8 - r0, w * 2, 4484 + i, 0.3), C.ink, 0.4, { tex: 0 }); c.restore();
        }
        P.lay(c, P.poly(rr(CX - 70, CY + 84, 140, 56, 8), 4500, 0.8), C.navy, 1.6);
        P.text(c, 'PSI', CX, CY + 124, 32, ULTRA, C.card);
        P.text(c, 'ODD & SONS', CX, CY + 176, 16, MONO, C.grey);
        // the glass
        c.save(); c.beginPath(); c.arc(CX, CY, R + 8, 0, 7); c.clip();
        fill(c, [[CX - R, CY - 40], [CX - 60, CY - R - 20], [CX - 10, CY - R], [CX - R + 30, CY + 10]], 'rgba(255,255,255,.14)');
        fill(c, [[CX - R + 50, CY + 30], [CX + 20, CY - R + 10], [CX + 34, CY - R + 20], [CX - R + 62, CY + 46]], 'rgba(255,255,255,.1)');
        c.restore();
      });
      const needleS = () => S('stop:needle', 2 * R, 80, (c) => {
        P.lay(c, P.poly([[-46, -10], [0, -13], [R - 70, -5], [R - 70, 5], [0, 13], [-46, 10]], 4510, 0.4), C.ink, 2.2, { tex: 0.3 });
        P.lay(c, P.poly([[R - 72, -5], [R - 30, 0], [R - 72, 5]], 4511, 0.3), C.tomato, 2.3, { tex: 0.3 });
        P.lay(c, P.ell(-40, 0, 16, 16, 4512, 0.6), C.ink, 2.3);
      });
      const hubS = () => S('stop:hub', 80, 80, (c) => { P.lay(c, P.ell(0, 0, 30, 30, 4513, 0.8), C.mustard, 2.6); P.lay(c, P.ell(0, 0, 11, 11, 4514, 0.4), C.card, 2.8); });
      const warm = warmer([needleS, hubS]);
      return {
        update(dt) {
          tt += dt;
          if (!stopped) {
            u += dirU * dt / pass;
            if (u > 1) { u = 2 - u; dirU = -1; g.sfx('tick'); }
            if (u < 0) { u = -u; dirU = 1; g.sfx('tick'); }
            ang = A0 + (A1 - A0) * u;
          } else stopT += dt;
          // a miss: steam out of the safety valve
          if (g.done === 'lose' && stopT < 1.2) {
            puff -= dt;
            if (puff <= 0) { puff = 0.05; g.burst(492, 1016, { n: 2, kind: 'puff', colors: [C.card, C.cream], speed: 420, angle: -1.35, spread: 0.3, grav: -260, life: 0.8, size: 18, drag: 0.25 }); }
          }
        },
        draw(c) {
          bake(g, c, room());
          warm();
          const flash = g.done === 'win' && Math.sin(tt * 22) > 0;
          P.lay(c, band, flash ? C.card : C.forest, 0.5);
          P.lay(c, band2, flash ? C.mustard : C.leaf, 0.3, { edge: false });
          const qa = ang + (g.done === 'lose' ? Math.sin(stopT * 60) * 0.04 * Math.max(0, 1 - stopT) : 0);
          P.put(c, needleS(), CX, CY, qa);
          P.put(c, hubS(), CX, CY);
        },
        down() {
          if (stopped || g.t < 0.5) return;
          stopped = true;
          const hit = Math.abs(ang - gc) <= W / 2 + 0.03;
          g.sfx('click');
          if (hit) { g.win(); g.sfx('ding', 0.04); g.burst(CX + Math.cos(gc) * R * 0.6, CY + Math.sin(gc) * R * 0.6, { n: 12, kind: 'star', colors: [C.mustard, C.card], speed: 460, size: 18, grav: 600 }); }
          else { g.lose(); g.hiss(0.6, { f: 3000, type: 'highpass', vol: 0.3 }); g.shake(10); }
        },
        peek: () => ({ ang, gc, W })
      };
    }
  };

  // ======================================================================
  // BONK: the staff pop up out of holes on the building site. Bonk them.
  // Not the ones in hard hats (level 3): they work here.
  // ======================================================================
  J.bonk = {
    id: 'bonk', verb: 'Bonk', hint: 'tap', dur: 4.5,
    make(g) {
      const v = g.view, lv = g.level;
      const need = [3, 4, 5][lv - 1], UP = [1.0, 0.85, 0.7][lv - 1], EVERY = [0.42, 0.36, 0.3][lv - 1];
      const holes = [];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) holes.push({ x: 170 + i * 190, y: 500 + j * 230 });
      const crew = g.staff(6), pups = new Map();
      crew.forEach(d => pups.set(d, g.puppet(d)));
      const moles = [];
      let t = 0.85, normals = 0;
      while (t < g.dur - 0.2) {
        const busy = moles.filter(m => m.t0 + UP + 0.1 > t).map(m => m.h);
        const free = holes.map((_, i) => i).filter(i => busy.indexOf(i) < 0);
        if (free.length) {
          const hat = lv === 3 && normals >= 2 && g.chance(0.3);
          if (!hat) normals++;
          moles.push({ h: g.pick(free), t0: t, hat, hit: false, hitT: 0, hy: 0, d: crew.length ? g.pick(crew) : null, dir: g.chance(0.5) ? 1 : -1 });
        }
        t += EVERY * g.rand(0.8, 1.15);
      }
      let count = 0, mallet = null, tt = 0, clang = null;
      const tally = [];
      const FH = 560, HS = FH / 500 * 1.12;
      function height(m) {
        if (m.hit) return Math.max(0, 1 - m.hitT * 3);
        const a = g.t - m.t0;
        if (a < 0 || a > UP) return 0;
        return Math.min(1, a / 0.12, (UP - a) / 0.14);
      }
      const scene = () => g.bake('j4:bonk', (c) => {
        // the sky, a crane and a frame going up
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, 360 - v.y, 4600, 0), C.sky, 0, { tex: 0.6, edge: false });
        for (const [x, y, s, sd] of [[120, 120, 1, 4601], [470, 70, 0.7, 4605], [-200, 170, 0.9, 4609], [900, 150, 0.8, 4613]]) {
          P.lay(c, P.ell(x, y, 80 * s, 22 * s, sd, 2), C.card, 1); P.lay(c, P.ell(x - 30 * s, y - 12 * s, 40 * s, 28 * s, sd + 1, 2), C.card, 1); P.lay(c, P.ell(x + 26 * s, y - 16 * s, 46 * s, 34 * s, sd + 2, 2), C.card, 1);
        }
        // the steel frame on the left
        for (const x of [-120, 0, 120, 240]) P.lay(c, P.rect(x - 9, 130, 18, 240, 4620 + x, 0.6), C.tomato2, 1.6);
        for (const y of [130, 210, 290]) P.lay(c, P.rect(-140, y - 8, 400, 16, 4630 + y, 0.6), C.tomato, 1.8);
        // the crane: mast, jib, counterweight, cable and a girder on the hook
        const lat = (x0, y0, x1, y1, w, sd) => {
          const len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
          c.save(); c.translate(x0, y0); c.rotate(a);
          P.lay(c, P.rect(0, -w / 2, len, 5, sd, 0.4), C.navy, 1.4, { tex: 0 }); P.lay(c, P.rect(0, w / 2 - 5, len, 5, sd + 1, 0.4), C.navy, 1.4, { tex: 0 });
          c.strokeStyle = C.navy; c.lineWidth = 3; c.beginPath();
          for (let s = 0; s < len; s += w) { c.moveTo(s, -w / 2); c.lineTo(s + w, w / 2); c.moveTo(s + w, -w / 2); c.lineTo(s + w, w / 2); }
          c.stroke(); c.restore();
        };
        lat(596, 370, 596, 60, 34, 4640);
        lat(300, 70, v.x + v.w + 40, 70, 26, 4642);
        lat(596, 70, 470, 70, 26, 4644);
        P.lay(c, P.rect(640, 76, 70, 44, 4646, 0.8), C.grey, 2);
        P.lay(c, P.poly([[574, 60], [618, 60], [596, 20]], 4647, 0.6), C.navy, 1.6);
        P.lay(c, P.rect(560, 88, 34, 30, 4648, 0.6), C.mustard, 1.8);
        cord(c, [[384, 84], [384, 214]], 2.5, C.ink);
        P.lay(c, P.rect(374, 210, 20, 14, 4649, 0.4), C.ink, 2);
        P.lay(c, P.rect(300, 228, 170, 22, 4650, 0.6), C.tomato, 2.2);
        cord(c, [[384, 222], [310, 232]], 2, C.ink); cord(c, [[384, 222], [460, 232]], 2, C.ink);
        // the hoarding: plywood panels, hazard stripes along the top
        P.lay(c, P.rect(v.x - 30, 300, v.w + 60, 150, 4660, 0.8), C.kraft, 1.8, { tex: 0.8 });
        for (let x = Math.floor((v.x - 160) / 160) * 160; x < v.x + v.w + 160; x += 160) fill(c, P.rect(x, 306, 3, 142, 4661 + x, 0.5), 'rgba(90,54,32,.45)');
        c.save(); c.beginPath(); c.rect(v.x - 30, 300, v.w + 60, 22); c.clip();
        c.fillStyle = C.mustard; c.fillRect(v.x - 30, 300, v.w + 60, 22); c.fillStyle = C.ink;
        for (let x = Math.floor((v.x - 60) / 40) * 40; x < v.x + v.w + 60; x += 40) { c.beginPath(); c.moveTo(x, 300); c.lineTo(x + 20, 300); c.lineTo(x, 322); c.lineTo(x - 20, 322); c.fill(); }
        c.restore();
        // a sign on the hoarding, on the left
        c.save(); c.translate(-120, 380); c.rotate(-0.03);
        P.lay(c, P.rect(-70, -44, 140, 88, 4670, 1), C.card, 2.2);
        P.lay(c, P.ell(0, -8, 26, 18, 4671, 0.6), C.mustard, 2.3, { tex: 0.4 }); P.lay(c, P.rect(-34, 6, 68, 8, 4672, 0.4), C.mustard, 2.4);
        P.text(c, 'HARD HATS', 0, 34, 15, MONO, C.ink);
        c.restore();
        // the ground: churned earth, tyre tracks, stones
        P.lay(c, P.rect(v.x - 30, 446, v.w + 60, v.y + v.h - 416, 4680, 0), C.kraft2, 1.4, { tex: 0.8, edge: false });
        let gr = c.createLinearGradient(0, 446, 0, v.y + v.h);
        gr.addColorStop(0, 'rgba(90,54,32,.0)'); gr.addColorStop(1, 'rgba(90,54,32,.35)');
        c.fillStyle = gr; c.fillRect(v.x - 30, 446, v.w + 60, v.y + v.h - 416);
        for (const sx of [-1, 1]) {
          c.save(); c.strokeStyle = 'rgba(90,54,32,.16)'; c.lineWidth = 30;
          c.beginPath(); c.moveTo(v.x - 40, 1100 + sx * 40); c.bezierCurveTo(200, 1000 + sx * 40, 500, 640 + sx * 30, v.x + v.w + 40, 600 + sx * 30); c.stroke(); c.restore();
        }
        const r = P.rng(4690);
        for (let i = 0; i < 160; i++) { const x = v.x + r() * v.w, y = 460 + r() * (v.y + v.h - 460), s = 2 + r() * 5; fill(c, P.ell(x, y, s * 1.3, s, 4691 + i, 1), r() < 0.5 ? 'rgba(248,244,234,.35)' : 'rgba(90,54,32,.35)'); }
        // the holes: a ring of thrown up earth, the dark pit
        for (const H of holes) {
          fill(c, P.ell(H.x + 6, H.y + 8, 104, 44, 4700 + H.x + H.y, 3), 'rgba(60,34,18,.3)');
          P.lay(c, P.ell(H.x, H.y, 100, 42, 4701 + H.x + H.y, 4), C.kraft, 1.6, { tex: 0.8 });
          const pit = P.ell(H.x, H.y, 84, 28, 4702 + H.x + H.y, 2);
          P.lay(c, pit, C.coffee, 0.3, { tex: 0.5, edge: false });
          c.save(); P.path(c, pit); c.clip(); fill(c, P.ell(H.x, H.y + 12, 92, 30, 4703, 1), C.black); c.restore();
        }
        // cones and a barrow at the edges
        for (const [x, y] of [[40, 1150], [692, 1120], [-180, 900], [920, 940]]) {
          P.lay(c, P.poly([[x - 26, y], [x + 26, y], [x + 8, y - 72], [x - 8, y - 72]], 4710 + x, 0.8), C.tomato, 2);
          P.lay(c, P.poly([[x - 18, y - 30], [x + 18, y - 30], [x + 13, y - 46], [x - 13, y - 46]], 4711 + x, 0.5), C.card, 2.2);
          P.lay(c, P.rect(x - 36, y - 10, 72, 12, 4712 + x, 0.6), C.tomato2, 2.3);
        }
      });
      // the near side of a hole, laid over whoever is in it
      const lipS = () => S('bonk:lip', 250, 70, (c) => {
        const outer = P.ell(0, 0, 100, 42, 4720, 3, 0, Math.PI), inner = P.ell(0, 0, 84, 28, 4721, 1.5, 0, Math.PI).reverse();
        P.lay(c, outer.concat(inner), C.kraft, 1.2, { tex: 0.8 });
        for (let k = 0; k < 5; k++) P.lay(c, P.ell(-64 + k * 32, 34 + (k % 2) * 4, 8, 5, 4722 + k, 1), k % 2 ? C.kraft2 : C.kraft, 1.6);
      });
      const hatS = () => S('bonk:hat', 160, 100, (c) => {
        P.lay(c, P.ell(0, -2, 52, 40, 4730, 1, Math.PI, Math.PI * 2), C.mustard, 2.6);
        P.lay(c, P.rect(-8, -42, 16, 40, 4731, 0.4), C.mustard, 2.7);
        fill(c, P.ell(-20, -22, 12, 7, 1, 0), 'rgba(255,255,255,.35)');
        P.lay(c, P.poly(rr(-64, -6, 128, 16, 7), 4732, 0.6), C.mustard, 2.8);
        fill(c, P.rect(-60, 4, 120, 4, 1, 0), 'rgba(122,78,45,.35)');
      });
      const malletS = () => S('bonk:mallet', 190, 260, (c) => {
        P.lay(c, P.rect(-8, -6, 16, 160, 4740, 0.6), C.kraft, 2.6);
        fill(c, P.rect(-5, -6, 4, 160, 1, 0), 'rgba(255,255,255,.3)');
        P.lay(c, P.poly(rr(-66, -62, 132, 70, 20), 4741, 1), C.tomato, 3);
        for (let k = -2; k <= 2; k++) fill(c, P.rect(k * 20 - 2, -58, 4, 62, 1, 0), 'rgba(90,20,10,.28)');
        P.lay(c, P.poly(rr(-84, -66, 22, 78, 8), 4742, 0.6), C.mustard, 3.2); P.lay(c, P.poly(rr(62, -66, 22, 78, 8), 4743, 0.6), C.mustard, 3.2);
      });
      const starS = () => S('bonk:star', 40, 40, (c) => P.lay(c, P.star(0, 0, 15, 7, 5, 4750), C.mustard, 2));
      const discS = (on) => S('bonk:disc' + (on ? 1 : 0), 60, 60, (c) => {
        P.lay(c, P.ell(0, 0, 22, 22, 4751, 1), C.card, 2);
        P.lay(c, P.ell(0, 0, 15, 15, 4752, 0.6), C.cream, 0.3, { edge: false });
        P.lay(c, P.ell(0, -17, 3, 3, 4754, 0.3), C.grey, 2.4, { tex: 0 });
        if (on) P.lay(c, P.star(0, 0, 20, 9, 5, 4753), C.tomato, 2.6);
      });
      const bonkS = () => word('bonk', 'BONK', 150, C.card, C.tomato, 46, 4760);
      const clangS = () => word('clang', 'CLANG', 160, C.grey, C.card, 40, 4761);
      const warm = warmer([lipS, malletS, hatS, starS, () => discS(0), () => discS(1), bonkS, clangS].concat(crew.flatMap(d => [() => P.card(d, FH, 1), () => P.card(d, FH, -1)])));
      // a figure coming out of hole H at height h (the face sits on the riso job's hit point)
      function figure(c, m, H, h) {
        const d = m.d, pup = pups.get(d), f = faceOf(d), w = FH * d.img.width / d.img.height;
        const fx = (d.face || 1) * m.dir < 0 ? 1 - f.x : f.x;
        const hy = H.y + 84 - h * 160, sq = m.hit ? 0.22 : 0;
        c.save();
        c.beginPath(); P.path(c, [[H.x - 86, H.y], [H.x - 86, H.y - 26], [H.x - 150, H.y - 150], [H.x - 150, H.y - 500], [H.x + 150, H.y - 500], [H.x + 150, H.y - 150], [H.x + 86, H.y - 26], [H.x + 86, H.y]]); c.ellipse(H.x, H.y, 84, 28, 0, 0, Math.PI); c.clip();
        c.translate(H.x, H.y); c.scale(1 + sq, 1 - sq); c.translate(-H.x, -H.y);
        const rot = m.hit ? 0 : Math.sin(tt * 9 + m.t0 * 7) * 0.03;
        if (m.hat) { c.save(); c.beginPath(); c.rect(H.x - 200, hy - 0.075 * FH, 400, 900); c.clip(); }
        pup.draw(c, H.x - (fx - 0.5) * w, hy + FH * (1 - f.y), FH, m.dir, { rot });
        if (m.hat) { c.restore(); P.put(c, hatS(), H.x - m.dir * 8, hy - 0.075 * FH + 6, m === clang && mallet ? Math.sin(tt * 50) * 0.08 : 0, HS, HS); }
        c.restore();
      }
      return {
        update(dt) {
          tt += dt;
          for (const m of moles) if (m.hit) m.hitT += dt;
          for (const pp of pups.values()) pp.update(dt);
          if (mallet) mallet.t += dt;
        },
        draw(c) {
          bake(g, c, scene());
          warm();
          for (let j = 0; j < 3; j++) {
            for (let i = 0; i < 3; i++) {
              const hi = j * 3 + i, H = holes[hi];
              const m = moles.filter(mm => mm.h === hi && (height(mm) > 0 || (mm.hit && mm.hitT < 0.5)))[0];
              if (m && m.d) { const h = height(m); if (h > 0) figure(c, m, H, h); }
            }
            for (let i = 0; i < 3; i++) P.put(c, lipS(), holes[j * 3 + i].x, holes[j * 3 + i].y);
          }
          // the tally, nailed high on the hoarding and drawn over the crew so a tall head never hides it
          for (let i = 0; i < need; i++) {
            const x = 360 + (i - (need - 1) / 2) * 64;
            P.put(c, discS(0), x, 340);
            if (i < count) { const k = P.back((tt - tally[i]) / 0.2); P.put(c, discS(1), x, 340, -0.2 + k * 0.2, k, k); }
          }
          for (const m of moles) if (m.hit && m.hitT < 0.5) {
            const H = holes[m.h];
            for (let k = 0; k < 3; k++) { const a = tt * 8 + k * 2.1; P.put(c, starS(), H.x + Math.cos(a) * 60, m.hy - 70 + Math.sin(a) * 16, a); }
            const bk = P.back(m.hitT / 0.12), fade = 1 - P.cl((m.hitT - 0.3) / 0.15);
            if (fade > 0) { c.globalAlpha = fade; P.put(c, bonkS(), H.x + 70, m.hy - 110, 0.12, bk * 0.85, bk * 0.85); c.globalAlpha = 1; }
          }
          if (mallet && mallet.clang && mallet.t < 0.4) {
            const bk = P.back(mallet.t / 0.12), fade = 1 - P.cl((mallet.t - 0.25) / 0.15);
            c.globalAlpha = fade; P.put(c, clangS(), mallet.x - 60, mallet.y - 90, -0.12, bk * 0.85, bk * 0.85); c.globalAlpha = 1;
          }
          if (mallet && mallet.t < 0.25) {
            const k = Math.min(1, mallet.t / 0.06);
            c.save(); c.translate(mallet.x + 40, mallet.y - 30); c.rotate(g.lerp(-1.0, 0.1, k) + (mallet.clang ? -Math.min(0.8, mallet.t * 6) : 0));
            P.put(c, malletS(), 0, 0);
            c.restore();
          }
        },
        down(x, y) {
          mallet = { x, y, t: 0, clang: false };
          let best = null, bd = 125;
          for (const m of moles) {
            if (m.hit) continue;
            const h = height(m); if (h < 0.3) continue;
            const H = holes[m.h];
            const d = g.dist(x, y, H.x, H.y + 84 - h * 160);
            if (d < bd) { bd = d; best = m; }
          }
          if (!best) { g.sfx('whap'); return; }
          if (best.hat) {
            mallet.clang = true; clang = best;
            g.beep(1800, 0.25, { type: 'square', vol: 0.1, lp: 6000 }); g.beep(2400, 0.2, { type: 'sine', vol: 0.1 });
            const H = holes[best.h];
            g.burst(H.x, H.y + 84 - height(best) * 160 - 60, { n: 6, kind: 'shard', colors: [C.mustard, C.card], speed: 380, size: 10 });
            return;
          }
          const H = holes[best.h];
          best.hy = H.y + 84 - height(best) * 160;
          best.hit = true; best.hitT = 0; tally[count] = tt; count++;
          g.sfx('thud'); g.sfx('boing', 0.03); g.shake(8); g.vibrate(10);
          const pp = best.d && pups.get(best.d);
          if (pp) { g.speak(pp, { n: 1, pitch: 1.5, rate: 1.6, vol: 0.32 }); pp.kick(8); }
          g.burst(H.x, best.hy - 40, { n: 6, kind: 'star', colors: [C.mustard, C.card], speed: 360, size: 14 });
          if (count >= need && !g.done) g.win();
        },
        peek: () => ({ count, need, moles: moles.map(m => ({ h: m.h, t0: m.t0, hat: m.hat, hit: m.hit, up: height(m) })), holes })
      };
    }
  };

  // ======================================================================
  // REPEAT: the radio studio's jingle pads. Watch them light up, then play it back.
  // The producer cues each one from behind the glass.
  // ======================================================================
  J.repeat = {
    id: 'repeat', verb: 'Repeat', hint: 'tap', dur: 5.6,
    make(g) {
      const v = g.view, lv = g.level;
      const steps = [2, 3, 4][lv - 1];
      const STEP = [0.5, 0.46, 0.42][lv - 1], ON = STEP * 0.72, T0 = 1.0;
      const pads = [
        { x: 205, y: 590, sym: 'circle', f: 523.25, col: C.tomato }, { x: 515, y: 590, sym: 'square', f: 659.25, col: C.teal },
        { x: 205, y: 900, sym: 'tri', f: 783.99, col: C.mustard }, { x: 515, y: 900, sym: 'star', f: 1046.5, col: C.pink }
      ];
      const seq = [];
      for (let i = 0; i < steps; i++) { let k; do { k = g.randi(0, 3); } while (seq.length && k === seq[seq.length - 1]); seq.push(k); }
      const tIn = T0 + steps * STEP;
      let played = -1, idx = 0, wrong = -1, tt = 0, goT = -1, said = false;
      const lit = [0, 0, 0, 0], dotT = [];
      const who = g.staff(1)[0], pup = who ? g.puppet(who) : null;
      const WX = 250, WY = 92, WW = 420, WH = 176;   // the control room window
      function sing(k, d) { g.beep(pads[k].f, d, { type: 'square', vol: 0.12, lp: 3200 }); g.beep(pads[k].f / 2, d, { type: 'triangle', vol: 0.12 }); }
      const symbol = (c, sym, col, depth, s = 1) => {
        const pts = sym === 'circle' ? P.ell(0, 0, 54 * s, 54 * s, 4800, 1.2)
          : sym === 'square' ? P.rect(-50 * s, -50 * s, 100 * s, 100 * s, 4801, 1.2)
            : sym === 'tri' ? P.poly([[0, -62 * s], [60 * s, 46 * s], [-60 * s, 46 * s]], 4802, 1.2)
              : P.star(0, 0, 66 * s, 29 * s, 5, 4803);
        P.lay(c, pts, col, depth, { tex: 0.4 });
      };
      const room = () => g.bake('j4:repeat', (c) => {
        // acoustic foam: navy egg crate, each cell lit from the top left
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, v.h + 60, 4810, 0), C.navy, 0, { tex: 0.6, edge: false });
        const T = 56;
        for (let y = Math.floor(v.y / T) * T - T; y < 460; y += T) for (let x = Math.floor(v.x / T) * T - T; x < v.x + v.w + T; x += T) {
          const cx = x + T / 2, cy = y + T / 2, rot = ((x / T + y / T) % 2 + 2) % 2;
          c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + T, y); c.lineTo(cx, cy); c.fill();
          c.fillStyle = rot ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.1)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + T); c.lineTo(cx, cy); c.fill();
          c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(x, y + T); c.lineTo(x + T, y + T); c.lineTo(cx, cy); c.fill();
          c.fillStyle = rot ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.04)'; c.beginPath(); c.moveTo(x + T, y); c.lineTo(x + T, y + T); c.lineTo(cx, cy); c.fill();
        }
        // the window into the control room: a teal wall, a rack of gear
        P.lay(c, P.rect(WX - 20, WY - 20, WW + 40, WH + 40, 4811, 1.2), C.grey, 2.6);
        P.lay(c, P.rect(WX, WY, WW, WH, 4812, 0.8), C.teal2, 0.4, { tex: 0.6 });
        P.lay(c, P.rect(WX + 16, WY + 20, 80, WH - 20, 4813, 0.8), C.ink, 0.8);
        for (let k = 0; k < 5; k++) { P.lay(c, P.rect(WX + 22, WY + 30 + k * 28, 68, 18, 4814 + k, 0.4), C.black, 0.4); fill(c, P.ell(WX + 32 + k * 9, WY + 39 + k * 28, 3, 3, 1, 0), k % 2 ? C.leaf : C.tomato); }
        P.lay(c, P.rect(WX + WW - 120, WY + 34, 90, 60, 4820, 0.8), C.card, 0.8);
        c.save(); c.strokeStyle = C.navy; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= 70; x += 5) c.lineTo(WX + WW - 110 + x, WY + 64 + Math.sin(x * 0.4) * 12 * Math.sin(x * 0.05)); c.stroke(); c.restore();
        // the ON AIR lamp
        P.lay(c, P.poly(rr(40, 124, 168, 74, 12), 4830, 1), C.ink, 2.6);
        P.lay(c, P.poly(rr(50, 134, 148, 54, 8), 4831, 0.8), C.tomato, 1);
        const gr = c.createRadialGradient(124, 161, 4, 124, 161, 140); gr.addColorStop(0, 'rgba(255,190,160,.45)'); gr.addColorStop(1, 'rgba(224,85,58,0)');
        c.fillStyle = gr; c.fillRect(-40, 40, 330, 240);
        P.text(c, 'ON AIR', 124, 172, 28, ULTRA, C.card);
        // the microphone on its boom
        P.lay(c, P.poly(rr(-96, 196, 44, 80, 8), 4838, 0.6), C.grey, 2.2);
        P.lay(c, P.ell(-74, 236, 9, 9, 4839, 0.4), C.ink, 2.6);
        cord(c, [[-74, 236], [92, 262], [96, 300]], 8, C.ink, 'rgba(255,255,255,.15)');
        c.save(); c.translate(96, 360); c.rotate(-0.06);
        P.lay(c, P.band(0, 0, 54, 44, 0, Math.PI, 4840), C.ink, 2.4);
        P.lay(c, P.poly(rr(-30, -64, 60, 108, 30), 4841, 1), C.grey, 2.8);
        for (let k = 0; k < 6; k++) fill(c, P.rect(-24, -48 + k * 12, 48, 3, 1, 0), 'rgba(38,35,31,.35)');
        P.lay(c, P.rect(-31, 14, 62, 12, 4842, 0.5), C.tomato, 3);
        c.restore();
        // the cue light strip
        P.lay(c, P.poly(rr(176, 278, 368, 46, 22), 4850, 1), C.ink, 2);
        // the console: wood frame, black face, a well for each pad
        P.lay(c, P.rect(v.x - 30, 420, v.w + 60, v.y + v.h - 390, 4860, 1), C.brown, 2.4, { tex: 0.8 });
        for (let y = 450; y < v.y + v.h; y += 38) fill(c, P.rect(v.x - 30, y, v.w + 60, 2, 1, 0), 'rgba(90,54,32,.35)');
        P.lay(c, P.rect(v.x - 30, 414, v.w + 60, 18, 4861, 0.8), C.coffee, 2.8);
        P.lay(c, P.poly(rr(34, 438, 652, 640, 20), 4862, 1.2), C.black, 1.4, { tex: 0.5 });
        for (const p of pads) {
          P.lay(c, P.poly(rr(p.x - 142, p.y - 142, 284, 284, 30), 4863 + p.x + p.y, 1), C.ink, 0.3);
          fill(c, rr(p.x - 136, p.y - 136, 272, 20, 10), 'rgba(0,0,0,.35)');
        }
        // faders and knobs along the bottom
        for (let k = 0; k < 6; k++) {
          const x = 90 + k * 108;
          P.lay(c, P.rect(x - 4, 1094, 8, 70, 4870 + k, 0.3), C.ink, 0.3, { tex: 0 });
          P.lay(c, P.rect(x - 16, 1106 + ((k * 37) % 40), 32, 18, 4880 + k, 0.4), C.card, 2.2);
          P.lay(c, P.ell(x + 36, 1110, 11, 11, 4890 + k, 0.5), k % 2 ? C.mustard : C.grey, 2.2);
        }
      });
      const padS = (k, on) => S('rep:pad' + k + (on ? 'L' : ''), 300, 300, (c) => {
        const p = pads[k], pts = P.poly(rr(-124, -124, 248, 248, 28), 4900 + k, 1.4);
        if (on) { c.save(); c.shadowColor = 'rgba(255,236,180,.95)'; c.shadowBlur = 34 * P.q; c.fillStyle = 'rgba(255,236,180,.6)'; P.path(c, pts); c.fill(); c.restore(); }
        P.lay(c, pts, p.col, on ? 3.4 : 1.2, { tex: 0.5 });
        if (!on) P.lay(c, pts, 'rgba(26,23,31,.45)', 0, { tex: 0, edge: false });
        else fill(c, rr(-108, -110, 216, 60, 24), 'rgba(255,255,255,.1)');
        symbol(c, p.sym, on ? C.card : 'rgba(26,23,31,.4)', on ? 2.2 : 0.3);
      });
      const dotS = (on) => S('rep:dot' + (on ? 1 : 0), 50, 50, (c) => {
        P.lay(c, P.ell(0, 0, 15, 15, 4910, 0.6), on ? C.mustard : C.grey, on ? 1.6 : 0.4);
        fill(c, P.ell(-4, -5, 5, 4, 1, 0), on ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.2)');
      });
      const goS = () => S('rep:go', 180, 100, (c) => { P.lay(c, P.poly(rr(-70, -34, 140, 68, 14), 4920, 1), C.tomato, 3); P.text(c, 'GO', 0, 17, 48, ULTRA, C.card); });
      const xS = () => S('rep:x', 200, 200, (c) => { for (const a of [0.785, -0.785]) { c.save(); c.rotate(a); P.lay(c, P.rect(-80, -13, 160, 26, 4930 + a, 1), C.card, 3); c.restore(); } });
      const glassS = () => S('rep:glass', WW, WH, (c) => {
        fill(c, [[-WW / 2 + 40, WH / 2], [-WW / 2 + 130, WH / 2], [-WW / 2 + 250, -WH / 2], [-WW / 2 + 160, -WH / 2]], 'rgba(255,255,255,.1)');
        fill(c, [[-WW / 2 + 150, WH / 2], [-WW / 2 + 170, WH / 2], [-WW / 2 + 290, -WH / 2], [-WW / 2 + 270, -WH / 2]], 'rgba(255,255,255,.08)');
      });
      const warm = warmer([0, 1, 2, 3].map(k => () => padS(k, true)).concat([() => dotS(0), () => dotS(1), goS, xS, glassS, () => who && P.card(who, 420, -1)]));
      return {
        update(dt) {
          tt += dt;
          if (pup) pup.update(dt);
          for (let i = 0; i < 4; i++) lit[i] = Math.max(0, lit[i] - dt);
          if (g.t >= T0 && g.t < tIn) {
            const k = Math.floor((g.t - T0) / STEP);
            if (k > played) { played = k; sing(seq[k], ON); lit[seq[k]] = ON; if (pup) pup.kick(6); }
          }
          if (g.t >= tIn && goT < 0) goT = tt;
          if (g.done === 'win') for (let i = 0; i < 4; i++) if (Math.sin(g.t * 14 + i * 1.6) > 0.6) lit[i] = 0.05;
          if (g.done && !said && pup) { said = true; if (g.done === 'win') { pup.hop(380); g.speak(pup, { n: 2, pitch: 1.2 }); } else { pup.kick(-8); g.speak(pup, { n: 3, pitch: 0.8 }); } }
        },
        draw(c) {
          bake(g, c, room());
          warm();
          // the producer behind the glass
          if (pup) {
            c.save(); c.beginPath(); c.rect(WX, WY, WW, WH); c.clip();
            const f = faceOf(who), FH = 420, w = FH * who.img.width / who.img.height, fx = (who.face || 1) < 0 ? f.x : 1 - f.x;
            const shake = g.done === 'lose' ? Math.sin(tt * 26) * 0.04 : 0;
            pup.draw(c, 520 - (fx - 0.5) * w, WY + 74 + FH * (1 - f.y), FH, -1, { rot: shake });
            c.restore();
          }
          P.put(c, glassS(), WX + WW / 2, WY + WH / 2);
          // the cue lights: one per step, lit as you play them back
          for (let i = 0; i < steps; i++) {
            const x = 360 + (i - (steps - 1) / 2) * 60;
            P.put(c, dotS(0), x, 301);
            if (i < idx) { const k = P.back((tt - dotT[i]) / 0.15); P.put(c, dotS(1), x, 301, 0, k, k); }
          }
          if (goT >= 0 && !g.done) { const k = P.back((tt - goT) / 0.18); P.put(c, goS(), 360, 380, Math.sin(tt * 6) * 0.03, k, k); }
          for (let i = 0; i < 4; i++) {
            const p = pads[i], on = lit[i] > 0;
            if (on) P.put(c, padS(i, true), p.x, p.y - 4, 0, 1.05, 1.05);
            else P.put(c, padS(i, false), p.x, p.y);
            if (wrong === i) P.put(c, xS(), p.x, p.y);
          }
        },
        down(x, y) {
          if (g.t < tIn || g.done) return;
          let k = -1;
          pads.forEach((p, i) => { if (Math.abs(x - p.x) < 150 && Math.abs(y - p.y) < 150) k = i; });
          if (k < 0) return;
          lit[k] = 0.22;
          if (k === seq[idx]) {
            sing(k, 0.2); dotT[idx] = tt; idx++;
            if (idx >= steps) { g.win(); g.burst(360, 745, { n: 14, kind: 'star', colors: [C.mustard, C.card], speed: 600, size: 16 }); }
          } else {
            wrong = k; g.sfx('buzz'); g.shake(10);
            lit[seq[idx]] = 0.8;
            g.lose();
          }
        },
        peek: () => ({ seq, tIn, pads: pads.map(p => [p.x, p.y]), idx })
      };
    }
  };

  return J;
})());
