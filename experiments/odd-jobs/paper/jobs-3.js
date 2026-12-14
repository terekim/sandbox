'use strict';
// Paper jobs: pop, slice, stack, shell, count. Ported from ../js/games-a.js. See STYLE.md.
Object.assign(Jobs, (() => {
  const P = Paper, C = P.PAL, J = {};
  const MONO = '"Typer", ui-monospace, monospace', ULTRA = '"Label"';

  // ---------- local helpers ----------
  // every sprite key in this file starts with j3: so it never meets another file's
  const S = (key, w, h, fn) => P.sprite('j3:' + key, w, h, fn);
  // a soft contact shadow (one ellipse, no blur)
  const shade = (c, x, y, rx, ry, a = 0.24) => { c.fillStyle = 'rgba(45,28,12,' + a.toFixed(3) + ')'; c.beginPath(); c.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, 7); c.fill(); };
  // a flat fill: no shadow, no fibre (fine repeated patterns inside baked scenery)
  const flat = (c, pts, col) => { c.fillStyle = col; P.path(c, pts); c.fill(); };
  // several shapes filled as one path: a translucent shadow or haze with no darker overlaps
  const flatAll = (c, polys, col) => { c.beginPath(); for (const pts of polys) { pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); } c.fillStyle = col; c.fill('nonzero'); };
  // sprites a job needs later, cut one per frame while the command card covers the scene
  const warmer = (list) => () => { if (list.length) list.shift()(); };
  const inOut = (t) => { t = P.cl(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  // full view layers are copied 1:1 without smoothing (see STYLE.md)
  const putFlat = (c, s, x, y) => { const k = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; P.put(c, s, x, y); c.imageSmoothingEnabled = k; };
  // a layer of scenery the full width of the view, from y0 to y1, cut once per view size: returns a draw function
  const band = (key, v, y0, y1, fn) => {
    const s = S(key + ':' + v.w.toFixed(0) + 'x' + v.h.toFixed(0), v.w + 60, y1 - y0, (c) => { c.translate(-(v.x + v.w / 2), -(y0 + y1) / 2); fn(c); });
    return (c) => putFlat(c, s, v.x + v.w / 2, (y0 + y1) / 2);
  };
  // a wavy torn edge from x0 to x1 around y (for skies, hills, fabric hems)
  const wave = (x0, x1, y, amp, len, seed, step = 24) => {
    const r = P.rng(seed), pts = [], ph = r() * 6;
    for (let x = x0; x <= x1 + step; x += step) pts.push([x, y + Math.sin(x / len + ph) * amp + Math.sin(x / (len * 0.43) + ph * 2) * amp * 0.35 + (r() - 0.5) * 2.5]);
    return pts;
  };
  // the cast: a mounted figure's card, cut now (cost) so it is ready when it appears
  const cardOf = (d, h, dir) => d && P.card(d, h, dir);

  // ======================================================================
  // POP: balloons got loose at sunset. Pop them all before they clear the phone wire.
  // ======================================================================
  J.pop = {
    id: 'pop', verb: 'Pop', hint: 'tap', dur: 4, fired: 'One got away',
    make(g) {
      const v = g.view, n = [3, 4, 5][g.level - 1], R = 86;
      const cols = g.shuffle([C.teal, C.navy, C.tomato, C.leaf, C.mustard]);
      const slots = [];
      for (let i = 0; i < n; i++) slots.push(130 + 460 * (n === 1 ? 0.5 : i / (n - 1)));
      const order = g.shuffle(slots);
      const bs = [];
      for (let i = 0; i < n; i++) {
        const y0 = 1400 + i * g.rand(50, 120);
        const T = g.level === 3 ? g.rand(2.7, 3.1) : g.rand(3.0, 3.4);
        bs.push({ bx: order[i] + g.rand(-25, 25), x: 0, y: y0, v: (y0 - 120) / T, col: cols[i % cols.length], ph: g.rand(6), popped: false, pt: 0, sway: g.level === 3 ? 80 : g.level === 2 ? 40 : 20, away: false, sd: i });
      }
      for (const b of bs) b.x = b.bx;
      const sunX = g.rand(170, 550) | 0, WIRE = 205, POLES = 640;
      // birds on the wire: they scatter when a balloon gets past
      const birds = [[250, 0], [318, 1], [532, 0]].map(([x, k], i) => ({ x, y: 0, k, flip: i === 1 ? -1 : 1, fly: -1, hop: g.rand(0.6, 2.2), ht: 1 }));
      const wireY = (x) => { const u = ((x - 40) % POLES + POLES) % POLES / POLES; return WIRE - 70 + 4 * u * (1 - u) * 38; };
      for (const b of birds) b.y = wireY(b.x);

      const sky = () => g.bake('j3:pop:sky:' + sunX, (c) => {
        // dusk in torn bands: mauve up top, pink, slip, then a cream glow at the rooftops
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, v.h + 60, 3000, 0), C.pink, 0, { tex: 0.6, edge: false });
        const L = v.x - 40, Rr = v.x + v.w + 40, B = v.y + v.h + 40, T = v.y - 40;
        P.lay(c, [[L, T], [Rr, T]].concat(wave(L, Rr, 150, 12, 80, 3006).reverse()), 'rgba(43,58,103,.16)', 0, { tex: 0.3, edge: false });
        P.lay(c, wave(L, Rr, 440, 14, 90, 3001).concat([[Rr, B], [L, B]]), C.slip, 0.8, { tex: 0.55, edge: false });
        P.lay(c, wave(L, Rr, 760, 12, 70, 3002).concat([[Rr, B], [L, B]]), C.cream, 0.8, { tex: 0.5, edge: false });
        // the sun going down behind the roofs, with a cut halo
        P.lay(c, P.star(sunX, 1050, 226, 186, 22, 3003), 'rgba(227,173,46,.3)', 0, { tex: 0.3, edge: false });
        P.lay(c, P.ell(sunX, 1050, 158, 158, 3004, 2), C.mustard, 1.2);
        P.lay(c, P.ell(sunX - 40, 1000, 66, 66, 3005, 1.2), 'rgba(248,244,234,.22)', 0, { tex: 0, edge: false });
        // long thin clouds, lit from below
        const cloud = (x, y, w, sd, lit) => {
          const lens = (cx, cy, hw, hh, k) => { const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16, a = u * Math.PI; pts.push([cx - hw + u * hw * 2, cy - Math.sin(a) * hh * (0.6 + 0.4 * Math.sin(a * 0.5 + k))]); } pts.push([cx + hw * 0.9, cy + hh * 0.25], [cx - hw * 0.9, cy + hh * 0.25]); return P.poly(pts, sd + k, 1.2, 18); };
          P.lay(c, lens(x, y + 4, w, 20, 1), lit, 0.6, { tex: 0.3, edge: false });
          P.lay(c, lens(x - w * 0.12, y, w * 0.8, 26, 2), 'rgba(248,244,234,.85)', 0.8, { tex: 0.3 });
          P.lay(c, lens(x + w * 0.2, y - 12, w * 0.4, 22, 3), C.card, 1, { tex: 0.3 });
        };
        cloud(170, 330, 200, 3010, 'rgba(224,85,58,.35)');
        cloud(560, 560, 230, 3011, 'rgba(224,85,58,.35)');
        cloud(250, 700, 130, 3013, 'rgba(224,85,58,.3)');
        P.lay(c, P.ell(sunX + 20, 900, 260, 9, 3012, 2), 'rgba(224,85,58,.4)', 0, { tex: 0.3, edge: false });
        P.lay(c, P.ell(sunX - 60, 935, 180, 7, 3014, 2), 'rgba(248,244,234,.55)', 0, { tex: 0.3, edge: false });
        // a far row of roofs and domes, flat in the haze
        const r = P.rng(3020), haze = [];
        for (let x = Math.floor((v.x - 80) / 90) * 90; x < v.x + v.w + 90; x += 90) {
          const h = 20 + r() * 50, w = 70 + r() * 40;
          haze.push(P.rect(x, 1030 - h, w, h + 80, 3021 + x | 0, 1));
          if (r() < 0.25) haze.push(P.ell(x + w / 2, 1030 - h + 2, w * 0.33, w * 0.33, 3022 + x | 0, 1, Math.PI, Math.PI * 2));
          if (r() < 0.3) haze.push(P.rect(x + w * 0.5, 1030 - h - 70, 10, 74, 3023 + x | 0, 0.5));
        }
        flatAll(c, haze, 'rgba(224,85,58,.3)');
        // telephone poles and the wire the balloons must not get past
        for (let px = 40 + Math.floor((v.x - 40) / POLES) * POLES; px < v.x + v.w + POLES; px += POLES) {
          P.lay(c, P.rect(px - 10, WIRE - 60, 20, 1100 - WIRE, 3030 + px, 1), C.coffee, 1.6, { tex: 0.6 });
          P.lay(c, P.rect(px - 56, WIRE - 26, 112, 14, 3031 + px, 1), C.coffee, 1.9);
          for (const dx of [-44, 44]) P.lay(c, P.rect(px + dx - 5, WIRE - 40, 10, 16, 3032 + px + dx, 0.4), C.card, 2.1, { tex: 0 });
          P.lay(c, P.rect(px - 5, WIRE - 74, 10, 16, 3036 + px, 0.4), C.card, 1.9, { tex: 0 });
        }
        // one wire on the pole tops (the birds sit on it), two on the cross arm
        c.save(); P.shadow(c, 0.8); c.strokeStyle = C.ink; c.lineCap = 'round';
        for (let px = 40 + Math.floor((v.x - 40) / POLES - 1) * POLES; px < v.x + v.w + POLES; px += POLES) {
          c.lineWidth = 3.4; c.beginPath(); c.moveTo(px, WIRE - 70); c.quadraticCurveTo(px + POLES / 2, WIRE - 70 + 76, px + POLES, WIRE - 70); c.stroke();
          c.lineWidth = 2.4; c.beginPath(); c.moveTo(px + 44, WIRE - 36); c.quadraticCurveTo(px + POLES / 2, WIRE - 36 + 64, px + POLES - 44, WIRE - 36); c.stroke();
          c.beginPath(); c.moveTo(px + 44, WIRE - 36); c.lineTo(px + 50, WIRE - 34); c.moveTo(px - 44, WIRE - 36); c.quadraticCurveTo(px - POLES / 2, WIRE - 36 + 64, px - POLES + 44, WIRE - 36); c.stroke();
        }
        c.restore();
      });
      // the rooftops in front: balloons come up from behind them
      const roofs = band('pop:roofs:' + sunX, v, 860, v.y + v.h + 30, (c) => {
        const r = P.rng(3100), B = v.y + v.h + 30;
        const tones = [C.brown, C.carpet, C.coffee, C.carpet2, C.kraft2];
        let x = Math.floor((v.x - 120) / 130) * 130 - 40;
        while (x < v.x + v.w + 120) {
          const w = 120 + r() * 90, top = 1010 + r() * 60, col = tones[(r() * tones.length) | 0], sd = 3101 + (x | 0);
          const pitched = r() < 0.55;
          // chimney stack first so the roof overlaps its foot
          if (r() < 0.7) {
            const cx = x + w * (0.2 + r() * 0.5), ch = 70 + r() * 40;
            P.lay(c, P.rect(cx - 22, top - ch, 44, ch + 40, sd + 1, 1), C.carpet, 1.6);
            P.lay(c, P.rect(cx - 27, top - ch - 10, 54, 14, sd + 2, 0.8), C.carpet2, 1.8);
            for (let k = 0; k < 2; k++) P.lay(c, P.poly([[cx - 16 + k * 20, top - ch - 10], [cx - 4 + k * 20, top - ch - 10], [cx - 3 + k * 20, top - ch - 34], [cx - 17 + k * 20, top - ch - 34]], sd + 3 + k, 0.5), C.tomato, 2);
          }
          if (r() < 0.35) { // a TV aerial
            const ax = x + w * (0.3 + r() * 0.4);
            c.save(); P.shadow(c, 0.6); c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(ax, top - (pitched ? 40 : 0)); c.lineTo(ax, top - 120);
            for (let k = 0; k < 3; k++) { c.moveTo(ax - 30 + k * 6, top - 110 + k * 18); c.lineTo(ax + 30 - k * 6, top - 110 + k * 18); }
            c.stroke(); c.restore();
          }
          if (pitched) {
            P.lay(c, P.poly([[x - 8, top + 10], [x + w / 2, top - 60], [x + w + 8, top + 10]], sd + 5, 1.2), C.navy, 2);
            P.lay(c, P.poly([[x - 8, top + 10], [x + w / 2, top - 60], [x + w / 2 + 6, top - 52], [x + 2, top + 14]], sd + 6, 0.8), 'rgba(248,244,234,.16)', 0, { tex: 0, edge: false });
          } else P.lay(c, P.rect(x - 6, top - 12, w + 12, 18, sd + 7, 0.8), C.kraft2, 2.2);
          P.lay(c, P.rect(x, top, w, B - top, sd + 8, 1.2), col, 1.8, { tex: 0.65 });
          // windows: some lit for the evening
          for (let wy = top + 34; wy < 1170; wy += 74) for (let wx = x + 22; wx < x + w - 40; wx += 52) {
            const lit = r() < 0.35;
            P.lay(c, P.rect(wx, wy, 30, 40, sd + wx + wy | 0, 0.6), lit ? C.mustard : 'rgba(42,38,34,.35)', lit ? 0.6 : 0, { tex: 0.3, edge: lit });
            if (lit) P.lay(c, P.rect(wx + 13, wy, 4, 40, sd + wx + wy + 1 | 0, 0.3), 'rgba(90,54,32,.6)', 0, { tex: 0, edge: false });
          }
          x += w + 6 + r() * 16;
        }
      });
      const balloonS = (col) => S('pop:b' + col, R * 2 + 20, R * 2.3 + 40, (c) => {
        const body = P.ell(0, 0, R * 0.94, R * 1.06, 3200, 2);
        P.lay(c, body, col, 2.6);
        c.save(); P.path(c, body); c.clip();
        P.lay(c, P.ell(R * 0.62, R * 0.5, R * 0.9, R * 1.0, 3201, 2), 'rgba(42,38,34,.13)', 0, { tex: 0.3, edge: false });
        c.restore();
        c.globalAlpha = 0.6; P.lay(c, P.ell(-R * 0.4, -R * 0.46, R * 0.15, R * 0.27, 3202, 1), C.card, 0, { tex: 0.2, edge: false });
        c.globalAlpha = 0.4; P.lay(c, P.ell(-R * 0.62, -R * 0.06, R * 0.05, R * 0.11, 3203, 0.6), C.card, 0, { tex: 0, edge: false }); c.globalAlpha = 1;
        P.lay(c, P.poly([[-R * 0.1, R * 1.03], [R * 0.1, R * 1.03], [R * 0.16, R * 1.03 + 16], [-R * 0.16, R * 1.03 + 16]], 3204, 0.6), col, 2.8);
      });
      const flashS = (col) => S('pop:flash' + col, 300, 300, (c) => {
        P.lay(c, P.star(0, 0, 130, 70, 10, 3210), C.card, 3);
        P.lay(c, P.star(0, 0, 80, 44, 10, 3211), col, 3.2);
      });
      const birdS = (k) => S('pop:bird' + k, 70, 60, (c) => {
        P.lay(c, P.poly([[-26, 4], [-4, -14], [18, -12], [24, -4], [14, 10], [-12, 12]], 3220, 0.6), C.ink, 1.6, { tex: 0.3 });
        P.lay(c, P.ell(16, -14, 11, 10, 3221, 0.5), C.ink, 1.8, { tex: 0.3 });
        P.lay(c, P.poly([[26, -16], [34, -13], [26, -11]], 3222, 0.2), C.mustard, 1.9, { tex: 0 });
        P.lay(c, P.ell(19, -16, 2.2, 2.2, 3223, 0.1), C.card, 0, { tex: 0, edge: false });
        // the wing: folded on the wire, up when flying
        if (k) P.lay(c, P.poly([[-6, -6], [10, -8], [-10, -34], [-20, -30]], 3224, 0.4), C.navy, 2, { tex: 0.3 });
        else P.lay(c, P.poly([[-18, 0], [10, -8], [6, 4], [-14, 8]], 3225, 0.4), C.navy, 1.9, { tex: 0.3 });
      });
      const warm = warmer([sky, () => roofs, ...cols.slice(0, n).map(col => () => balloonS(col)), ...cols.slice(0, n).map(col => () => flashS(col)), () => birdS(0), () => birdS(1)]);
      function string(c, x, y, sw, len) {
        c.beginPath(); c.moveTo(x, y);
        c.bezierCurveTo(x + sw, y + len * 0.33, x - sw, y + len * 0.66, x + sw * 0.5, y + len); c.stroke();
      }
      return {
        update(dt) {
          for (const b of bs) {
            if (b.popped) { b.pt += dt; continue; }
            b.y -= b.v * dt * (b.away ? 1.6 : 1);
            b.x = b.bx + Math.sin(g.t * (g.level === 3 ? 2.6 : 1.6) + b.ph) * b.sway;
            if (b.y < 120 && !b.away) {
              b.away = true;
              for (const bd of birds) if (bd.fly < 0) bd.fly = 0;
              if (!g.done) { g.sfx('whoosh'); g.lose(); }
            }
          }
          for (const bd of birds) {
            if (bd.fly >= 0) { bd.fly += dt; bd.x += bd.flip * 380 * dt; bd.y -= 260 * dt; continue; }
            bd.ht += dt; bd.hop -= dt; if (bd.hop < 0) { bd.hop = g.rand(0.8, 2); bd.flip = -bd.flip; bd.ht = 0; }
          }
        },
        draw(c) {
          g.put(sky());
          const sk = 'rgba(42,38,34,.55)';
          // birds on the wire
          for (const bd of birds) {
            const k = bd.fly >= 0 ? Math.floor(bd.fly * 14) % 2 : 0, hop = bd.fly < 0 ? Math.max(0, Math.sin(bd.ht * 20)) * 12 * (bd.ht < 0.16 ? 1 : 0) : 0;
            P.put(c, birdS(bd.fly >= 0 ? k : 0), bd.x, bd.y - 11 - hop, 0, bd.flip, 1);
          }
          c.save(); c.strokeStyle = sk; c.lineWidth = 2.5; c.lineCap = 'round';
          for (const b of bs) {
            if (!b.popped) continue;
            const sy = b.y + R * 1.05 + 16 + b.pt * b.pt * 1500;
            if (sy < v.y + v.h + 40) string(c, b.x, sy, 10, 220);
          }
          for (const b of bs) if (!b.popped) string(c, b.x, b.y + R * 1.05 + 14, Math.sin(g.t * 5 + b.ph) * 14, 230);
          c.restore();
          for (const b of bs) {
            if (b.popped) { if (b.pt < 0.16) { const k = 0.6 + b.pt / 0.16 * 0.7; P.put(c, flashS(b.col), b.x, b.y, b.ph, k, k); } continue; }
            P.put(c, balloonS(b.col), b.x, b.y, Math.sin(g.t * 2 + b.ph) * 0.06 + (b.x - b.bx) * -0.0012);
          }
          roofs(c);
          warm();
        },
        down(x, y) {
          let best = null, bd = 105;
          for (const b of bs) { if (b.popped || b.away) continue; const d = g.dist(x, y, b.x, b.y); if (d < bd) { bd = d; best = b; } }
          if (!best) return;
          best.popped = true; best.pt = 0;
          g.sfx('pop'); g.shake(6); g.vibrate(8);
          g.burst(best.x, best.y, { n: 12, kind: 'scrap', colors: [best.col, C.card, best.col], speed: 620, size: 16, grav: 900 });
          g.burst(best.x, best.y, { n: 6, kind: 'shard', color: best.col, speed: 480, size: 14 });
          if (bs.every(b => b.popped)) { g.win(); g.sfx('sparkle', 0.08); }
        },
        peek: () => ({ bs: bs.map(b => ({ x: b.x, y: b.y, popped: b.popped, away: b.away })) })
      };
    }
  };

  // ======================================================================
  // SLICE: a sushi bar's kitchen, behind shoji screens. Fruit gets tossed up: swipe through it.
  // At level 3 a colleague's card is tossed up too: leave it alone.
  // ======================================================================
  // the cut face of a fruit, or half of it (half 1: the lower half, -1: the upper half)
  const ORANGE = 'rgba(224,85,58,.42)';
  function fruitFace(c, kind, r, half, sd) {
    const disc = (rx, ry, col, depth, k, o) => P.lay(c, half ? P.ell(0, 0, rx, ry, sd + k, 1.2, half > 0 ? 0 : Math.PI, half > 0 ? Math.PI : Math.PI * 2) : P.ell(0, 0, rx, ry, sd + k, 1.2), col, depth, o);
    const on = (y) => !half || y * half > 4;
    if (kind === 'melon') {
      disc(r, r, C.forest, 2.4, 1); disc(r * 0.9, r * 0.9, C.leaf, 0.3, 2); disc(r * 0.84, r * 0.84, C.card, 0.3, 3); disc(r * 0.77, r * 0.77, C.tomato, 0.4, 4);
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, x = Math.cos(a) * r * 0.48, y = Math.sin(a) * r * 0.48; if (on(y)) { c.save(); c.translate(x, y); c.rotate(a); P.lay(c, P.ell(0, 0, 8, 4.5, sd + 10 + i, 0.4), C.ink, 0.8, { tex: 0 }); c.restore(); } }
    } else if (kind === 'orange') {
      disc(r, r, C.mustard, 2.4, 1); disc(r, r, ORANGE, 0, 2, { tex: 0, edge: false }); disc(r * 0.86, r * 0.86, C.card, 0.3, 3);
      for (let i = 0; i < 8; i++) {
        const a0 = i / 8 * Math.PI * 2 + 0.05, a1 = (i + 1) / 8 * Math.PI * 2 - 0.05, mid = (a0 + a1) / 2;
        if (half && Math.sin(mid) * half < 0.05) continue;
        let b0 = a0, b1 = a1; if (half > 0) { b0 = Math.max(a0, 0.04); b1 = Math.min(a1, Math.PI - 0.04); } else if (half < 0) { b0 = Math.max(a0, Math.PI + 0.04); b1 = Math.min(a1, Math.PI * 2 - 0.04); }
        const pts = [[Math.cos(mid) * 5, Math.sin(mid) * 5]]; for (let k = 0; k <= 5; k++) { const a = b0 + (b1 - b0) * k / 5; pts.push([Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78]); }
        P.lay(c, pts, C.mustard, 0.3, { tex: 0.4 }); P.lay(c, pts, ORANGE, 0, { tex: 0, edge: false });
      }
    } else if (kind === 'apple') {
      disc(r, r, C.tomato, 2.4, 1); disc(r * 0.9, r * 0.9, C.cream, 0.3, 2); disc(r * 0.82, r * 0.82, C.card, 0.2, 3, { edge: false });
      disc(r * 0.34, r * 0.34, C.cream, 0.2, 4);
      for (const [x, y] of [[-14, -4], [14, -4], [-14, 6], [14, 6]]) if (on(y * 2)) P.lay(c, P.ell(x, y * 2, 6, 11, sd + 20 + x + y, 0.4), C.brown, 0.8, { tex: 0 });
    } else if (kind === 'coconut') {
      disc(r, r, C.brown, 2.4, 1); disc(r * 0.84, r * 0.84, C.card, 0.4, 2); disc(r * 0.6, r * 0.6, C.cream, 0.2, 3);
      disc(r * 0.5, r * 0.5, 'rgba(143,195,214,.25)', 0, 4, { tex: 0, edge: false });
    } else { // kiwi
      disc(r * 1.1, r * 0.9, C.kraft2, 2.4, 1); disc(r, r * 0.8, C.leaf, 0.3, 2); disc(r * 0.38, r * 0.3, C.card, 0.3, 3);
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = Math.cos(a) * r * 0.5, y = Math.sin(a) * r * 0.42; if (on(y)) { c.save(); c.translate(x, y); c.rotate(a); P.lay(c, P.ell(0, 0, 6, 3, sd + 30 + i, 0.3), C.ink, 0.6, { tex: 0 }); c.restore(); } }
    }
    // the cut edge: a light line along the blade's path
    if (half) P.lay(c, P.rect(-r * (kind === 'kiwi' ? 1.08 : 0.98), half > 0 ? 0 : -4, r * (kind === 'kiwi' ? 2.16 : 1.96), 4, sd + 40, 0.4), 'rgba(248,244,234,.6)', 0, { tex: 0, edge: false });
  }
  function fruitWhole(c, kind, r, sd) {
    if (kind === 'melon') {
      const body = P.ell(0, 0, r * 1.04, r * 0.96, sd, 2);
      P.lay(c, body, C.forest, 2.6);
      c.save(); P.path(c, body); c.clip();
      for (let i = -2; i <= 2; i++) { const pts = []; for (let k = 0; k <= 10; k++) { const y = -r + k * r / 5; pts.push([i * r * 0.4 + Math.sin(k * 1.3 + i) * 6 - 9 + Math.cos(y / r * 1.4) * i * 10, y]); } for (let k = 10; k >= 0; k--) { const y = -r + k * r / 5; pts.push([i * r * 0.4 + Math.sin(k * 1.3 + i) * 6 + 9 + Math.cos(y / r * 1.4) * i * 10, y]); } P.lay(c, pts, C.leaf, 0, { tex: 0.4, edge: false }); }
      P.lay(c, P.ell(r * 0.4, r * 0.4, r, r, sd + 1, 2), 'rgba(42,38,34,.14)', 0, { tex: 0, edge: false });
      c.restore();
      P.lay(c, P.ell(-r * 0.42, -r * 0.42, r * 0.16, r * 0.24, sd + 2, 1), 'rgba(248,244,234,.45)', 0, { tex: 0, edge: false });
      P.lay(c, P.ell(0, -r * 0.94, 8, 6, sd + 3, 0.5), C.brown, 2.8);
    } else if (kind === 'orange') {
      const body = P.ell(0, 0, r, r, sd, 2);
      P.lay(c, body, C.mustard, 2.6); P.lay(c, body, ORANGE, 0, { tex: 0, edge: false });
      for (let i = 0; i < 14; i++) P.lay(c, P.ell(Math.cos(i * 2.4) * r * (0.2 + (i % 4) * 0.18), Math.sin(i * 2.4) * r * (0.2 + (i % 4) * 0.18), 2.4, 2.4, sd + 4 + i, 0.2), 'rgba(200,69,45,.45)', 0, { tex: 0, edge: false });
      c.save(); P.path(c, body); c.clip(); P.lay(c, P.ell(r * 0.6, r * 0.6, r * 0.95, r * 0.95, sd + 1, 2), 'rgba(42,38,34,.1)', 0, { tex: 0, edge: false }); c.restore();
      P.lay(c, P.ell(-r * 0.4, -r * 0.42, r * 0.16, r * 0.24, sd + 2, 1), 'rgba(248,244,234,.5)', 0, { tex: 0, edge: false });
      c.save(); c.translate(14, -r - 4); c.rotate(-0.5); P.lay(c, P.ell(10, 0, 22, 9, sd + 3, 0.6), C.forest, 2.8); c.restore();
      P.lay(c, P.rect(-3, -r - 10, 6, 14, sd + 20, 0.3), C.brown, 2.9, { tex: 0 });
    } else if (kind === 'apple') {
      const body = P.poly([[0, -r * 0.78], [r * 0.6, -r * 0.98], [r * 0.98, -r * 0.5], [r * 0.98, r * 0.2], [r * 0.7, r * 0.82], [r * 0.25, r], [0, r * 0.92], [-r * 0.25, r], [-r * 0.7, r * 0.82], [-r * 0.98, r * 0.2], [-r * 0.98, -r * 0.5], [-r * 0.6, -r * 0.98]], sd, 1.6, 10);
      P.lay(c, body, C.tomato, 2.6);
      c.save(); P.path(c, body); c.clip(); P.lay(c, P.ell(r * 0.62, r * 0.55, r * 0.95, r * 1.05, sd + 1, 2), 'rgba(42,38,34,.1)', 0, { tex: 0, edge: false }); c.restore();
      P.lay(c, P.ell(-r * 0.45, -r * 0.4, r * 0.13, r * 0.26, sd + 2, 1), 'rgba(248,244,234,.5)', 0, { tex: 0, edge: false });
      c.save(); c.translate(2, -r * 0.8); c.rotate(0.25); P.lay(c, P.rect(-4, -34, 8, 36, sd + 3, 0.4), C.brown, 2.8, { tex: 0 }); c.restore();
      c.save(); c.translate(14, -r * 1.02); c.rotate(-0.4); P.lay(c, P.ell(16, 0, 24, 10, sd + 4, 0.6), C.forest, 2.9); c.restore();
    } else if (kind === 'coconut') {
      const body = P.ell(0, 0, r, r * 0.96, sd, 3.4);
      P.lay(c, body, C.brown, 2.6);
      c.save(); P.path(c, body); c.clip();
      const rr = P.rng(sd + 5); c.strokeStyle = 'rgba(42,38,34,.4)'; c.lineWidth = 2.2; c.beginPath();
      for (let i = 0; i < 40; i++) { const a = rr() * 6.28, d = rr() * r; c.moveTo(Math.cos(a) * d, Math.sin(a) * d); c.lineTo(Math.cos(a) * d + Math.cos(a + 1.2) * 12, Math.sin(a) * d + Math.sin(a + 1.2) * 12); }
      c.stroke(); P.lay(c, P.ell(r * 0.4, r * 0.4, r, r, sd + 1, 2), 'rgba(42,38,34,.15)', 0, { tex: 0, edge: false }); c.restore();
      for (const [x, y] of [[-16, -22], [16, -22], [0, 4]]) P.lay(c, P.ell(x, y, 9, 10, sd + 10 + x + y, 0.6), C.coffee, 2.8, { tex: 0.3 });
    } else {
      const body = P.ell(0, 0, r * 1.1, r * 0.9, sd, 2);
      P.lay(c, body, C.kraft2, 2.6);
      c.save(); P.path(c, body); c.clip();
      for (let i = 0; i < 26; i++) P.lay(c, P.ell(Math.cos(i * 2.1) * r * (0.15 + (i % 5) * 0.18), Math.sin(i * 2.1) * r * 0.8 * (0.15 + (i % 5) * 0.18), 3, 3, sd + 10 + i, 0.3), 'rgba(90,54,32,.5)', 0, { tex: 0, edge: false });
      P.lay(c, P.ell(r * 0.45, r * 0.35, r * 1.1, r * 0.9, sd + 1, 2), 'rgba(42,38,34,.15)', 0, { tex: 0, edge: false }); c.restore();
      P.lay(c, P.ell(-r * 1.06, 0, 6, 9, sd + 2, 0.4), C.brown, 2.8);
    }
  }
  const FLESH = { melon: [C.tomato, C.pink], orange: [C.mustard, C.tomato], apple: [C.card, C.cream], coconut: [C.card, C.card], kiwi: [C.leaf, C.forest] };
  // what the juice leaves on rice paper (white fruit leaves a damp brown mark)
  const STAIN = { melon: C.tomato, orange: C.mustard, apple: C.kraft, coconut: C.kraft, kiwi: C.leaf };

  J.slice = {
    id: 'slice', verb: 'Slice', hint: 'swipe', dur: 4, fired: 'Missed one',
    make(g) {
      J.slice.fired = 'Missed one';
      const v = g.view, TOP = 1108;
      const who = g.staff(1)[0], pup = who ? g.puppet(who) : null, CARD = 210;
      const GR = 1500;
      const items = [];
      const kinds = g.shuffle(['melon', 'orange', 'apple', 'coconut', 'kiwi']);
      function toss(kind, x0, tl, dir, duck) {
        const apex = g.rand(380, 520), vy = -Math.sqrt(2 * GR * (1360 - apex)), flight = -2 * vy / GR;
        const land = g.clamp(x0 + dir * g.rand(120, 260), 120, 600);
        items.push({
          kind, duck: !!duck, x: x0, y: 1360, vx: (land - x0) / flight, vy,
          tl, live: false, cut: false, r: duck ? 70 : kind === 'melon' ? 92 : kind === 'coconut' ? 78 : 72,
          rot: 0, vr: g.rand(-2.5, 2.5), halves: null, gone: false
        });
      }
      const side = g.chance(0.5) ? 1 : -1;
      if (g.level === 1) toss(kinds[0], g.rand(240, 480), 0.55, g.chance(0.5) ? 1 : -1);
      else {
        toss(kinds[0], 200 + (side > 0 ? 0 : 320), 0.5, side);
        toss(kinds[1], 520 - (side > 0 ? 0 : 320), g.level === 3 ? 0.75 : 0.85, -side);
        if (g.level === 3 && who) toss('duck', 360 + g.rand(-60, 60), 1.0, g.chance(0.5) ? 1 : -1, true);
      }
      const trail = [], stains = [];
      let last = null, swishT = 0;
      const dir = who && (who.face || 1) < 0 ? -1 : 1;
      const scene = () => g.bake('j3:slice', (c) => {
        // shoji: rice paper panes in a wooden lattice, lit warm from the room behind
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, TOP - v.y + 60, 3300, 0), C.card, 0, { tex: 0.5, edge: false });
        // the shadow of a bamboo outside, thrown on the rice paper
        const bam = [], br = P.rng(3390);
        for (const [bx, lean] of [[560, 0.05], [628, -0.03], [700, 0.02], [-10, 0.04]]) {
          for (let y = 300; y < TOP; y += 92) { const x = bx + (y - 300) * lean; bam.push(P.poly([[x - 9, y + 4], [x + 9, y + 4], [x + 9 + 92 * lean, y + 88], [x - 9 + 92 * lean, y + 88]], 3391 + bx + y, 0.8)); }
          for (let k = 0; k < 4; k++) {
            const y = 360 + br() * (TOP - 460), x = bx + (y - 300) * lean, sd = br() < 0.5 ? -1 : 1;
            for (let l = 0; l < 3; l++) { const a = sd * (0.5 + l * 0.35) + (sd < 0 ? Math.PI : 0), len = 60 + br() * 30, cxx = x + Math.cos(a) * len * 0.55, cyy = y + 30 + l * 10 + Math.sin(a) * len * 0.35; const pts = []; for (let i = 0; i < 12; i++) { const u = i / 11 * Math.PI * 2; pts.push([cxx + Math.cos(u) * len * 0.5 * Math.cos(a) - Math.sin(u) * 8 * Math.sin(a), cyy + Math.cos(u) * len * 0.5 * Math.sin(a) * 0.7 + Math.sin(u) * 8 * Math.cos(a)]); } bam.push(pts); }
          }
        }
        flatAll(c, bam, 'rgba(63,125,74,.1)');
        const PW = 240, x0 = Math.floor((v.x - 20) / PW) * PW;
        for (let x = x0; x < v.x + v.w + PW; x += PW) {
          for (let k = 1; k < 3; k++) P.lay(c, P.rect(x + k * PW / 3 - 4, 300, 8, TOP - 300, 3310 + x + k, 0.6), C.kraft2, 0.6, { tex: 0.5 });
          for (let y = 300 + 96; y < TOP - 40; y += 96) P.lay(c, P.rect(x, y - 4, PW, 8, 3320 + x + y, 0.6), C.kraft2, 0.7, { tex: 0.5 });
          P.lay(c, P.rect(x - 11, 290, 22, TOP - 290, 3330 + x, 0.8), C.brown, 1.4, { tex: 0.6 });
        }
        // the lintel and the noren that hangs from it: indigo cloth, split in four, a white sun across it
        P.lay(c, P.rect(v.x - 30, 286, v.w + 60, 34, 3340, 1), C.brown, 2.2, { tex: 0.6 });
        P.lay(c, P.rect(v.x - 30, 286, v.w + 60, 8, 3341, 0.6), 'rgba(248,244,234,.2)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, 60 - v.y, 3342, 0.8), C.brown, 1.8, { tex: 0.6 });
        const NW = 180, nx0 = 360 - NW * 2 - Math.ceil((360 - NW * 2 - v.x) / NW) * NW;
        for (let x = nx0; x < v.x + v.w + NW; x += NW) {
          const hem = wave(x + 5, x + NW - 5, 360, 4, 30, 3350 + x, 20);
          hem[hem.length - 1][0] = x + NW - 5;
          const pts = [[x + 5, 40]].concat(hem.filter(p => p[0] <= x + NW - 5)).concat([[x + NW - 5, 40]]);
          P.lay(c, pts, C.navy, 2.4, { tex: 0.7 });
          c.save(); P.path(c, pts); c.clip();
          P.lay(c, P.ell(360, 200, 86, 86, 3360, 1.5), C.card, 0.2, { tex: 0.5 });
          P.lay(c, P.rect(x, 330, NW, 6, 3361 + x, 0.4), 'rgba(248,244,234,.25)', 0, { tex: 0, edge: false });
          c.restore();
        }
        P.lay(c, P.rect(v.x - 30, 30, v.w + 60, 16, 3362, 0.6), C.kraft2, 2.6);
        // a red paper lantern on its cord
        const LX = 92, LY = 520;
        c.save(); P.shadow(c, 0.6); c.strokeStyle = C.ink; c.lineWidth = 2.5; c.beginPath(); c.moveTo(LX, 360); c.lineTo(LX, LY - 90); c.stroke(); c.restore();
        P.lay(c, P.rect(LX - 26, LY - 96, 52, 18, 3370, 0.6), C.ink, 2.2);
        const lan = P.ell(LX, LY, 62, 84, 3371, 1.6);
        P.lay(c, lan, C.tomato, 2.4);
        c.save(); P.path(c, lan); c.clip();
        for (let y = LY - 76; y < LY + 80; y += 15) { const w = 62 * Math.sqrt(Math.max(0, 1 - Math.pow((y - LY) / 84, 2))); P.lay(c, P.rect(LX - w, y, w * 2, 2.5, 3372 + y, 0.3), 'rgba(140,40,25,.45)', 0, { tex: 0, edge: false }); }
        P.lay(c, P.ell(LX - 22, LY - 20, 18, 46, 3373, 1), 'rgba(248,244,234,.25)', 0, { tex: 0, edge: false });
        c.restore();
        P.lay(c, P.rect(LX - 26, LY + 78, 52, 18, 3374, 0.6), C.ink, 2.6);
        for (let k = -1; k <= 1; k++) P.lay(c, P.rect(LX + k * 8 - 2, LY + 96, 4, 30, 3375 + k, 0.3), C.mustard, 2.4, { tex: 0 });
      });
      // the counter in front: pale cypress, a dark front, a teapot and a cup
      const counter = band('slice:counter', v, TOP - 160, v.y + v.h + 30, (c) => {
        P.lay(c, P.rect(v.x - 30, TOP + 40, v.w + 60, v.y + v.h - TOP, 3380, 1), C.coffee, 1.4, { tex: 0.7 });
        for (let x = Math.floor((v.x - 60) / 60) * 60; x < v.x + v.w + 60; x += 60) P.lay(c, P.rect(x, TOP + 52, 3, v.y + v.h - TOP, 3381 + x, 0.4), 'rgba(42,38,34,.35)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(v.x - 30, TOP, v.w + 60, 46, 3382, 1), C.kraft, 2.6, { tex: 0.6 });
        P.lay(c, P.rect(v.x - 30, TOP + 2, v.w + 60, 6, 3383, 0.6), 'rgba(248,244,234,.35)', 0, { tex: 0, edge: false });
        // the teapot (cast iron) and a cup
        const tx = 610, ty = TOP + 6;
        shade(c, tx + 8, ty + 2, 70, 9, 0.25);
        P.lay(c, P.poly([[tx + 50, ty - 50], [tx + 92, ty - 86], [tx + 98, ty - 80], [tx + 62, ty - 36]], 3390, 0.6), C.ink, 2);
        P.lay(c, P.ell(tx, ty - 46, 64, 48, 3391, 1.4), C.ink, 2.2, { tex: 0.5 });
        c.save(); P.path(c, P.ell(tx, ty - 46, 64, 48, 3391, 1.4)); c.clip();
        for (let i = 0; i < 18; i++) P.lay(c, P.ell(tx - 50 + (i % 6) * 20, ty - 80 + Math.floor(i / 6) * 18, 3, 3, 3392 + i, 0.2), 'rgba(248,244,234,.18)', 0, { tex: 0, edge: false });
        c.restore();
        P.lay(c, P.ell(tx, ty - 92, 30, 9, 3393, 0.6), C.ink, 2.4);
        P.lay(c, P.ell(tx, ty - 100, 9, 7, 3394, 0.4), C.ink, 2.6);
        c.save(); P.shadow(c, 1.4); c.strokeStyle = C.ink; c.lineWidth = 6; c.beginPath(); c.ellipse(tx, ty - 92, 48, 44, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); c.restore();
        shade(c, 112, ty + 2, 36, 6, 0.25);
        P.lay(c, P.poly([[84, ty - 50], [140, ty - 50], [132, ty], [92, ty]], 3395, 0.8), C.cream, 2.2);
        P.lay(c, P.rect(86, ty - 42, 52, 10, 3396, 0.6), C.navy, 2.3);
        P.lay(c, P.ell(112, ty - 50, 28, 6, 3397, 0.4), C.leaf, 2.3, { tex: 0.3 });
      });
      const wholeS = (kind, r) => S('slice:w:' + kind, r * 2.4 + 20, r * 2.4 + 40, (c) => fruitWhole(c, kind, r, 3400 + kind.length * 31));
      const halfS = (kind, r, h) => S('slice:h:' + kind + h, r * 2.4 + 20, r * 2.4 + 20, (c) => fruitFace(c, kind, r, h, 3500 + kind.length * 31));
      const stainS = (kind) => S('slice:stain:' + kind, 220, 220, (c) => {
        // juice soaked into the rice paper: a blot with a few flecks
        const r = P.rng(3600 + kind.length), pts = [];
        for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, d = 34 + r() * 22 + (i % 3 === 0 ? 14 : 0); pts.push([Math.cos(a) * d, Math.sin(a) * d * 0.85]); }
        c.globalAlpha = 0.22; P.lay(c, P.poly(pts, 3601, 3, 10), STAIN[kind], 0, { tex: 0, edge: false });
        for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = 66 + r() * 30, s = 4 + r() * 6; P.lay(c, P.ell(Math.cos(a) * d, Math.sin(a) * d, s, s, 3610 + i, 0.6), STAIN[kind], 0, { tex: 0, edge: false }); }
      });
      const warm = warmer([() => counter, ...items.filter(i => !i.duck).flatMap(i => [() => wholeS(i.kind, i.r), () => halfS(i.kind, i.r, 1), () => halfS(i.kind, i.r, -1), () => stainS(i.kind)]), () => who && cardOf(who, CARD, dir)]);
      function segHit(x1, y1, x2, y2, cx, cy, r) {
        const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
        const t = g.clamp(((cx - x1) * dx + (cy - y1) * dy) / l2, 0, 1);
        return g.dist(x1 + dx * t, y1 + dy * t, cx, cy) < r;
      }
      function cut(it, ang) {
        it.cut = true;
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        if (it.duck) {
          it.vx = Math.cos(ang) * 600; it.vy = -500; it.vr = 14;
          g.sfx('boing'); g.shake(10);
          if (pup) { g.speak(pup, { n: 2, pitch: 1.5, rate: 1.4 }); pup.kick(6); }
          J.slice.fired = 'Sliced a colleague';
          g.lose();
          return;
        }
        it.halves = [1, -1].map(s => ({ x: it.x + nx * s * 8, y: it.y + ny * s * 8, vx: it.vx + nx * s * 300, vy: it.vy * 0.4 + ny * s * 300 - 150, rot: ang, vr: s * g.rand(3, 6), s }));
        g.sfx('swish'); g.sfx('splat', 0.03); g.shake(7); g.vibrate(10);
        g.burst(it.x, it.y, { n: 14, kind: 'drop', colors: FLESH[it.kind], speed: 560, size: 10, grav: 1400 });
        stains.push({ x: it.x + g.rand(-20, 20), y: it.y + g.rand(-20, 20), kind: it.kind, rot: g.rand(6) });
        if (items.every(o => o.duck || o.cut)) g.win();
      }
      return {
        update(dt) {
          swishT -= dt;
          if (pup) pup.update(dt);
          for (const it of items) {
            if (g.t < it.tl) continue;
            if (!it.live) { it.live = true; g.sfx('whoosh'); }
            if (it.halves) {
              for (const h of it.halves) { h.vy += GR * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; }
              continue;
            }
            it.vy += GR * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
            if (!it.cut && !it.duck && it.vy > 0 && it.y > 1340 && !it.gone) {
              it.gone = true;
              if (!g.done) { g.sfx('thud'); g.lose(); }
            }
          }
          for (let i = trail.length - 1; i >= 0; i--) if (g.t - trail[i].t > 0.16) trail.splice(i, 1);
        },
        draw(c) {
          g.put(scene());
          for (const st of stains) P.put(c, stainS(st.kind), st.x, st.y, st.rot);
          for (const it of items) {
            if (g.t < it.tl || it.y > 1500) continue;
            if (it.halves) { for (const h of it.halves) if (h.y < 1500) P.put(c, halfS(it.kind, it.r, h.s), h.x, h.y, h.rot); continue; }
            if (it.duck) { if (who) P.put(c, cardOf(who, CARD, dir), it.x, it.y, it.rot * 0.5); }
            else P.put(c, wholeS(it.kind, it.r), it.x, it.y, it.rot);
          }
          counter(c);
          // the blade's path: a strip of white card, thin at the tail, wide at the head
          if (trail.length > 1) {
            const n = trail.length, L = [], Rr = [];
            for (let i = 0; i < n; i++) {
              const a = trail[Math.max(0, i - 1)], b = trail[Math.min(n - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
              const nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d, w = 2 + 15 * i / (n - 1);
              L.push([trail[i].x + nx * w, trail[i].y + ny * w]); Rr.push([trail[i].x - nx * w, trail[i].y - ny * w]);
            }
            const h = trail[n - 1], p = trail[n - 2], d = Math.hypot(h.x - p.x, h.y - p.y) || 1;
            const tip = [h.x + (h.x - p.x) / d * 22, h.y + (h.y - p.y) / d * 22];
            const pts = L.concat([tip]).concat(Rr.reverse());
            c.save(); c.translate(3, 5); c.fillStyle = 'rgba(45,28,12,.22)'; P.path(c, pts); c.fill(); c.restore();
            P.lay(c, pts, C.card, 0, { tex: 0.25 });
            c.save(); c.globalAlpha = 0.5; c.strokeStyle = C.grey; c.lineWidth = 2; P.path(c, pts); c.stroke(); c.restore();
          }
          warm();
        },
        down(x, y) { last = { x, y }; trail.push({ x, y, t: g.t }); },
        move(x, y) {
          if (!last) return;
          trail.push({ x, y, t: g.t });
          const d = g.dist(last.x, last.y, x, y);
          if (d > 40 && swishT <= 0) { g.sfx('swish'); swishT = 0.25; }
          const ang = Math.atan2(y - last.y, x - last.x);
          if (d > 3) for (const it of items) {
            if (!it.live || it.cut || g.done) continue;
            if (segHit(last.x, last.y, x, y, it.x, it.y, it.r + 18)) cut(it, ang);
          }
          last = { x, y };
        },
        up() { last = null; },
        peek: () => ({ items: items.map(i => ({ kind: i.kind, duck: i.duck, x: i.x, y: i.y, r: i.r, live: i.live, cut: i.cut, tl: i.tl })) })
      };
    }
  };

  // ======================================================================
  // STACK: the records warehouse. The gantry crane slides an archive box along; tap to drop it on the stack.
  // ======================================================================
  J.stack = {
    id: 'stack', verb: 'Stack', hint: 'tap', dur: 4.5, fired: 'Dropped the files',
    make(g) {
      const v = g.view, drops = g.level === 1 ? 1 : 2;
      const BW = [270, 245, 205][g.level - 1], BH = 118, BASE = 1070, FLOOR = 1104, RAIL = 232, WALL = 1030;
      const rate = [2.0, 2.5, 3.2][g.level - 1];
      const cols = g.shuffle([[C.kraft, C.kraft2], [C.card, C.cream], [C.teal, C.teal2], [C.tomato, C.tomato2], [C.navy, C.ink]]);
      const labels = g.shuffle(['FILES', 'TAX', 'MISC', '1987', 'Q3', 'OLD', 'MEMOS', 'KEEP']);
      const stack = [{ x: 360 + g.rand(-30, 30), col: 0, sq: 0, face: labels[0] }];
      let dropped = 0, cur = null, spawnAt = 0, trolley = 360, cheer = 0, nextPh = 0, glideFrom = 360, glideAt = -9;
      // each box starts anywhere on its swing, as in the riso job: the next one is picked when the last lands,
      // so the empty trolley can run over to it while the next box is hooked on
      function spawn(first) {
        const ph = first ? g.rand(Math.PI * 2) : nextPh;
        cur = { x: 360 + Math.sin(ph) * 225, y: 350, ph, st: 'slide', vy: 0, vx: 0, rot: 0, col: stack.length % cols.length, face: labels[stack.length % labels.length], born: first ? -9 : g.t, rest: 0 };
      }
      spawn(true);
      const topY = () => BASE - stack.length * BH;
      const scene = () => g.bake('j3:stack', (c) => {
        // corrugated steel, a navy painted dado, a hazard kick strip, the concrete floor
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, WALL - v.y + 40, 3700, 0), C.grey, 0, { tex: 0.6, edge: false });
        for (let x = Math.floor((v.x - 40) / 40) * 40; x < v.x + v.w + 40; x += 40) {
          flat(c, P.rect(x, v.y - 30, 14, WALL - v.y + 30, 3701 + x, 0.4), 'rgba(248,244,234,.16)');
          flat(c, P.rect(x + 16, v.y - 30, 5, WALL - v.y + 30, 3702 + x, 0.3), 'rgba(42,38,34,.1)');
        }
        for (const y of [520, 860]) P.lay(c, P.rect(v.x - 30, y, v.w + 60, 6, 3703 + y, 0.6), 'rgba(42,38,34,.18)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(v.x - 30, 870, v.w + 60, WALL - 870, 3704, 1), C.navy, 0.8, { tex: 0.6 });
        // the bay number, stencilled big on the steel
        c.save(); c.globalAlpha = 0.38; P.text(c, 'BAY 4', 360, 640, 96, ULTRA, C.card); c.restore();
        c.save(); c.globalAlpha = 0.6; c.fillStyle = C.grey; for (const x of [222, 300, 386, 452, 520]) c.fillRect(x, 550, 5, 100); c.restore();
        // light from the lamps
        for (const lx of [170, 560]) flat(c, [[lx - 40, 160], [lx + 40, 160], [lx + 190, 1030], [lx - 190, 1030]], 'rgba(248,244,234,.07)');
        P.lay(c, P.rect(v.x - 30, WALL - 26, v.w + 60, 30, 3705, 0.8), C.mustard, 1.2);
        c.save(); P.path(c, P.rect(v.x - 30, WALL - 26, v.w + 60, 30, 3705, 0.8)); c.clip();
        for (let x = Math.floor((v.x - 60) / 50) * 50; x < v.x + v.w + 60; x += 50) flat(c, [[x, WALL + 6], [x + 22, WALL + 6], [x + 52, WALL - 30], [x + 30, WALL - 30]], C.ink);
        c.restore();
        P.lay(c, P.rect(v.x - 30, WALL + 2, v.w + 60, v.y + v.h - WALL + 30, 3706, 0), C.grey, 0.6, { tex: 0.8, edge: false });
        flat(c, P.rect(v.x - 30, WALL + 2, v.w + 60, v.y + v.h - WALL + 30, 3707, 0), 'rgba(42,38,34,.22)');
        for (let x = Math.floor((v.x - 200) / 300) * 300; x < v.x + v.w + 300; x += 300) P.lay(c, P.poly([[x, WALL + 4], [x + 4, WALL + 4], [x - 120, v.y + v.h + 30], [x - 124, v.y + v.h + 30]], 3708 + x, 0.4), 'rgba(42,38,34,.18)', 0, { tex: 0, edge: false });
        P.lay(c, P.poly([[v.x - 30, 1150], [v.x + v.w + 30, 1150], [v.x + v.w + 30, 1166], [v.x - 30, 1166]], 3709, 1), C.mustard, 0.3, { tex: 0.6 });
        // pallet racking at both sides, full of old boxes
        for (const side of [-1, 1]) {
          const inner = side < 0 ? 96 : 624, outer = side < 0 ? v.x - 40 : v.x + v.w + 40, x0 = Math.min(inner, outer), x1 = Math.max(inner, outer);
          for (const sy of [470, 750]) {
            const r = P.rng(3720 + sy + side);
            for (let bx = side < 0 ? inner - 4 : inner + 4; side < 0 ? bx > outer : bx < outer;) {
              const w = 70 + r() * 40, h = 70 + r() * 60, cx = side < 0 ? bx - w : bx;
              const cc = [C.kraft, C.card, C.kraft2, C.cream][(r() * 4) | 0];
              P.lay(c, P.rect(cx, sy - h, w, h, 3730 + sy + cx | 0, 1.2), cc, 1.6);
              P.lay(c, P.rect(cx + w * 0.25, sy - h + 16, w * 0.5, 18, 3731 + sy + cx | 0, 0.6), C.card, 1.8);
              bx += side * (w + 6 + r() * 8);
            }
            P.lay(c, P.rect(x0, sy, x1 - x0, 18, 3740 + sy + side, 1), C.tomato, 2);
          }
          for (let ux = side < 0 ? inner : inner; side < 0 ? ux > outer - 300 : ux < outer + 300; ux += side * 300) P.lay(c, P.rect(ux - 9, 330, 18, WALL - 330 + 6, 3750 + ux, 0.8), C.navy, 2.2);
        }
        // the gantry: a yellow I beam on columns, with rivets
        P.lay(c, P.rect(v.x - 30, RAIL - 30, v.w + 60, 12, 3761, 0.8), C.mustard, 2.4);
        P.lay(c, P.rect(v.x - 30, RAIL - 20, v.w + 60, 30, 3762, 0.8), C.mustard, 2.2, { tex: 0.5 });
        flat(c, P.rect(v.x - 30, RAIL - 20, v.w + 60, 30, 3762, 0.8), 'rgba(90,54,32,.2)');
        P.lay(c, P.rect(v.x - 30, RAIL + 8, v.w + 60, 12, 3763, 0.8), C.mustard, 2.6);
        for (let x = Math.floor(v.x / 60) * 60; x < v.x + v.w + 60; x += 60) P.lay(c, P.ell(x, RAIL - 5, 3, 3, 3764 + x, 0.2), C.kraft2, 2.4, { tex: 0, edge: false });
        // two pendant lamps from the roof
        for (const lx of [170, 560]) {
          c.save(); P.shadow(c, 0.6); c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(lx, v.y - 30); c.lineTo(lx, 96); c.stroke(); c.restore();
          P.lay(c, P.ell(lx, 150, 70, 54, 3770 + lx, 1, Math.PI, Math.PI * 2), C.teal2, 2.6);
          P.lay(c, P.rect(lx - 12, 86, 24, 14, 3771 + lx, 0.4), C.ink, 2.6);
          P.lay(c, P.ell(lx, 150, 26, 14, 3772 + lx, 0.6), C.card, 2.4, { tex: 0.2 });
        }
        // the pallet the stack stands on
        const px = stack[0].x;
        shade(c, px + 10, FLOOR + 2, BW * 0.66, 12, 0.3);
        for (const dx of [-0.42, 0, 0.42]) P.lay(c, P.rect(px + dx * BW - 18, BASE + 12, 36, FLOOR - BASE - 12, 3780 + dx * 10 | 0, 0.6), C.kraft2, 1.8);
        P.lay(c, P.rect(px - BW / 2 - 14, BASE, BW + 28, 14, 3781, 0.8), C.kraft, 2.2);
        P.lay(c, P.rect(px - BW / 2 - 14, FLOOR - 10, BW + 28, 10, 3782, 0.6), C.kraft, 2);
      });
      const boxS = (ci, face) => S('stack:box:' + BW + ':' + ci + face + cols[ci][0], BW + 40, BH + 20, (c) => {
        const [col, lid] = cols[ci], dark = ci === 4 || ci === 2;
        P.lay(c, P.rect(-BW / 2, -BH / 2 + 10, BW, BH - 10, 3800 + ci, 1.4), col, 2);
        P.lay(c, P.rect(-BW / 2 + 6, BH / 2 - 12, BW - 12, 4, 3801 + ci, 0.4), 'rgba(42,38,34,.15)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(-BW / 2 - 8, -BH / 2, BW + 16, 30, 3802 + ci, 1.2), lid, 2.4);
        P.lay(c, P.rect(-BW / 2 - 8, -BH / 2, BW + 16, 6, 3803 + ci, 0.4), 'rgba(248,244,234,.25)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(-BW * 0.3, -BH / 2 + 44, BW * 0.6, 44, 3804 + ci, 1), C.card, 2.6);
        c.font = 'bold 28px ' + MONO; const fw = c.measureText(face).width, fs = Math.min(28, 28 * BW * 0.52 / fw);
        c.font = 'bold ' + fs.toFixed(1) + 'px ' + MONO; c.textAlign = 'center'; c.fillStyle = C.ink; c.fillText(face, 0, -BH / 2 + 76);
        for (const sx of [-1, 1]) P.lay(c, P.rect(sx * (BW / 2 - 34) - 15, -BH / 2 + 58, 30, 15, 3805 + sx + ci, 0.6), dark ? C.ink : 'rgba(42,38,34,.75)', 0.2, { tex: 0, edge: false });
      });
      const trolleyS = () => S('stack:trolley', 140, 100, (c) => {
        for (const sx of [-1, 1]) P.lay(c, P.ell(sx * 32, -17, 9, 9, 3810 + sx, 0.4), C.ink, 2.6);
        P.lay(c, P.rect(-56, -20, 112, 40, 3812, 1), C.tomato, 2.8);
        P.lay(c, P.rect(-56, -20, 112, 8, 3813, 0.4), 'rgba(248,244,234,.25)', 0, { tex: 0, edge: false });
        P.lay(c, P.ell(0, 2, 22, 22, 3814, 0.8), C.tomato2, 3);
        P.lay(c, P.ell(0, 2, 8, 8, 3815, 0.4), C.ink, 3.1);
        for (let i = -3; i <= 3; i++) if (i) P.lay(c, P.rect(i * 14 - 3, 12, 6, 6, 3816 + i, 0.2), C.ink, 2.9, { tex: 0, edge: false });
      });
      const hookS = (open) => S('stack:hook' + open, 70, 60, (c) => {
        P.lay(c, P.rect(-20, -20, 40, 22, 3820, 0.6), C.mustard, 2.8);
        for (const sx of [-1, 1]) { c.save(); c.translate(sx * 10, 2); c.rotate(sx * (open ? 0.7 : 0.15)); P.lay(c, P.rect(-3, 0, 6, 22, 3821 + sx, 0.3), C.ink, 3, { tex: 0 }); c.restore(); }
      });
      const warm = warmer([() => trolleyS(), () => hookS(0), () => hookS(1), ...[0, 1, 2].map(i => () => boxS(i % cols.length, labels[i]))]);
      function rope(c, x0, y0, x1, y1, w = 3) { c.strokeStyle = C.ink; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
      function box(c, b, x, yTop, rot, sq, scale = 1) {
        // turns about its middle, squashes down onto its base
        c.save(); c.translate(x, yTop + BH / 2); c.rotate(rot || 0); c.translate(0, BH / 2); c.scale((1 + (sq || 0)) * scale, (1 - (sq || 0)) * scale);
        P.put(c, boxS(b.col, b.face), 0, -BH / 2); c.restore();
      }
      return {
        update(dt) {
          for (const b of stack) b.sq *= Math.pow(0.002, dt);
          if (g.done === 'win') cheer += dt;
          if (cur && cur.st === 'slide') trolley = cur.x;
          if (!cur) {
            if (glideAt > 0 && !g.done) trolley = P.lerp(glideFrom, 360 + Math.sin(nextPh) * 225, inOut((g.t - glideAt) / 0.25));
            if (!g.done && g.t >= spawnAt && dropped < drops) spawn(false);
            return;
          }
          if (cur.st === 'slide') {
            cur.ph += rate * dt;
            cur.x = 360 + Math.sin(cur.ph) * 225;
            trolley = cur.x;
          } else if (cur.st === 'fall') {
            cur.vy += 3400 * dt; cur.y += cur.vy * dt;
            const ty = topY();
            if (cur.y + BH >= ty) {
              const top = stack[stack.length - 1];
              const ov = (Math.min(cur.x, top.x) + BW / 2 - (Math.max(cur.x, top.x) - BW / 2)) / BW;
              if (ov >= 0.55) {
                cur.y = ty - BH;
                stack.push({ x: cur.x, col: cur.col, sq: 0.18, face: cur.face });
                stack.forEach(b => { b.sq = Math.max(b.sq, 0.08); });
                stack[stack.length - 1].sq = 0.2;
                dropped++; cur = null;
                g.sfx('thud'); g.sfx('pop', 0.02); g.shake(6);
                g.burst(stack[stack.length - 1].x, ty, { n: 8, kind: 'puff', colors: [C.card, C.cream], speed: 260, size: 22, grav: -100, life: 0.5 });
                if (dropped >= drops) { g.win(); g.burst(360, ty - 60, { n: 10, kind: 'star', colors: [C.mustard, C.card], speed: 420, size: 18 }); }
                else { spawnAt = g.t + 0.25; nextPh = g.rand(Math.PI * 2); glideFrom = trolley; glideAt = g.t; }
              } else if (ov > 0) {
                // catches the edge and tips off
                cur.st = 'tip'; cur.y = ty - BH; cur.vy = -200;
                cur.vx = (cur.x > top.x ? 1 : -1) * 320;
                g.sfx('thud'); g.sfx('crash', 0.25); g.shake(10); g.lose();
              } else {
                cur.st = 'miss';
                g.sfx('whoosh'); g.sfx('crash', 0.3); g.lose();
              }
            }
          } else if (cur.st === 'tip' || cur.st === 'miss') {
            cur.vy += 3000 * dt; cur.y += cur.vy * dt; cur.x += (cur.vx || 0) * dt;
            if (cur.st === 'tip') cur.rot += Math.sign(cur.vx) * 5 * dt;
            // it hits the floor beside the pallet and settles on its nearest side
            const half = (Math.abs(Math.cos(cur.rot)) * BH + Math.abs(Math.sin(cur.rot)) * BW) / 2;
            if (cur.y + BH / 2 + half >= FLOOR + 4 && cur.vy > 0) {
              cur.st = 'down'; cur.rest = 0; cur.rot0 = cur.rot; cur.rot1 = Math.round(cur.rot / (Math.PI / 2)) * Math.PI / 2;
              const cy = cur.y + BH / 2;
              g.burst(cur.x, FLOOR - 10, { n: 16, kind: 'scrap', colors: [C.card, C.cream, C.card], speed: 640, angle: -Math.PI / 2, spread: 1.1, size: 16, grav: 1100, life: 0.9 });
              g.burst(cur.x, FLOOR, { n: 6, kind: 'puff', colors: [C.card, C.grey], speed: 300, size: 20, grav: -80, life: 0.5 });
              g.shake(12); void cy;
            }
          } else if (cur.st === 'down') {
            cur.rest = Math.min(1, cur.rest + dt * 8);
            cur.rot = P.lerp(cur.rot0, cur.rot1, P.ease(cur.rest));
            const half = (Math.abs(Math.cos(cur.rot1)) * BH + Math.abs(Math.sin(cur.rot1)) * BW) / 2;
            cur.y = P.lerp(cur.y, FLOOR - half - BH / 2, P.ease(cur.rest));
          }
        },
        draw(c) {
          g.put(scene());
          // the stack, with a hint of where the box will land
          for (let i = 0; i < stack.length; i++) {
            const b = stack[i], bob = cheer > 0 ? Math.max(0, Math.sin(cheer * 14 - i * 0.9)) * 8 * Math.max(0, 1 - cheer * 1.2) : 0;
            box(c, b, b.x, BASE - (i + 1) * BH - bob, 0, b.sq);
          }
          if (cur && cur.st === 'slide' && !g.done) { c.fillStyle = 'rgba(42,38,34,.2)'; c.fillRect(cur.x - BW / 2, topY() - 4, BW, 8); }
          // the crane: trolley on the beam, cable, hook block, two slings to the lid
          const hx = trolley, hy = 306;
          c.save(); c.lineCap = 'round';
          rope(c, hx, RAIL + 30, hx, hy - 18, 4);
          if (cur && cur.st === 'slide') {
            const k = P.back((g.t - cur.born) / 0.22), drop = (1 - k) * -40;
            rope(c, hx - 4, hy, cur.x - BW / 2 + 22, 352 + drop, 2.5); rope(c, hx + 4, hy, cur.x + BW / 2 - 22, 352 + drop, 2.5);
            c.restore();
            P.put(c, hookS(0), hx, hy - 6);
            box(c, cur, cur.x, cur.y + drop, Math.sin(g.t * 6) * 0.012 - Math.cos(cur.ph) * rate * 0.006, 0, 0.9 + 0.1 * k);
          } else {
            const sw = Math.sin(g.t * 9) * 10;
            rope(c, hx - 4, hy, hx - 30 + sw, hy + 52, 2.5); rope(c, hx + 4, hy, hx + 30 + sw, hy + 52, 2.5);
            c.restore();
            P.put(c, hookS(1), hx, hy - 6);
            if (cur) box(c, cur, cur.x, cur.y, cur.rot, 0);
          }
          P.put(c, trolleyS(), hx, RAIL + 30);
          warm();
        },
        down() {
          if (!cur || cur.st !== 'slide' || g.t < 0.5) return;
          cur.st = 'fall'; cur.vy = 0;
          g.sfx('blip'); g.sfx('click');
        },
        peek: () => ({ cur: cur && { x: cur.x, st: cur.st }, topX: stack[stack.length - 1].x, BW, n: stack.length })
      };
    }
  };

  // ======================================================================
  // WHICH ONE: a fairground cup game. A colleague hides under one of the brass cups; follow it.
  // ======================================================================
  J.shell = {
    id: 'shell', verb: 'Which one', hint: 'tap', dur: 5, fired: 'Lost track',
    make(g) {
      const v = g.view, nc = g.level === 3 ? 4 : 3;
      const swaps = [3, 5, 6][g.level - 1], D = [0.42, 0.33, 0.28][g.level - 1];
      const Y = 820, gap = nc === 3 ? 215 : 160, CW = nc === 3 ? 82 : 66, CH = 190, FIG = nc === 3 ? 170 : 150;
      const slotX = (i) => 360 + (i - (nc - 1) / 2) * gap;
      const cups = [];
      for (let i = 0; i < nc; i++) cups.push({ id: i, slot: i, x: slotX(i), dy: 0, from: 0, to: 0, dir: 0, lift: 1, liftTo: 1, k: null });
      const hid = g.randi(0, nc - 1);
      const T0 = 1.6;
      const plan = [];
      for (let k = 0; k < swaps; k++) {
        const a = g.randi(0, nc - 1);
        let b = g.randi(0, nc - 2); if (b >= a) b++;
        plan.push([a, b]);
      }
      let curK = -1, picked = -1, pickT = 0;
      const who = g.staff(1)[0], pup = who ? g.puppet(who) : null, dir = who && (who.face || 1) < 0 ? -1 : 1;
      const FELT = 600, EDGE = 968;
      const scene = () => g.bake('j3:shell', (c) => {
        // the booth: a striped canvas back, a scalloped pelmet, a string of bulbs
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, FELT - v.y + 60, 3900, 0), C.card, 0, { tex: 0.6, edge: false });
        for (let x = Math.floor((v.x - 60) / 120) * 120; x < v.x + v.w + 120; x += 120) P.lay(c, P.poly([[x, v.y - 30], [x + 60, v.y - 30], [x + 62, FELT + 10], [x - 2, FELT + 10]], 3901 + x, 1.4, 30), C.tomato, 0.5, { tex: 0.6, edge: false });
        // prizes on hooks: goldfish in bags, and rosettes
        for (const [x, y, sd] of [[50, 420, 3910], [670, 404, 3920]]) {
          c.save(); P.shadow(c, 0.6); c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 266); c.lineTo(x, y - 78); c.stroke(); c.restore();
          P.lay(c, P.ell(x, y - 80, 6, 6, sd, 0.3), C.grey, 1.6);
          const bag = P.poly([[x - 10, y - 78], [x + 10, y - 78], [x + 18, y - 56], [x + 62, y + 10], [x + 52, y + 70], [x, y + 84], [x - 52, y + 70], [x - 62, y + 10], [x - 18, y - 56]], sd + 1, 1.4, 12);
          P.lay(c, bag, 'rgba(248,244,234,.55)', 1.8, { tex: 0.2 });
          c.save(); P.path(c, bag); c.clip(); P.lay(c, P.rect(x - 70, y - 8, 140, 100, sd + 2, 2), 'rgba(143,195,214,.55)', 0, { tex: 0.3, edge: false }); c.restore();
          // the goldfish: an orange body, a fan tail, one dot eye
          P.lay(c, P.poly([[x + 14, y + 28], [x + 44, y + 8], [x + 40, y + 30], [x + 46, y + 50]], sd + 3, 0.8), C.tomato2, 2.2);
          P.lay(c, P.ell(x - 4, y + 30, 26, 17, sd + 4, 0.8), C.tomato, 2.4); P.lay(c, P.ell(x - 4, y + 30, 26, 17, sd + 4, 0.8), 'rgba(227,173,46,.35)', 0, { tex: 0, edge: false });
          P.lay(c, P.ell(x - 18, y + 26, 3.5, 3.5, sd + 5, 0.2), C.ink, 0, { tex: 0, edge: false });
          P.lay(c, P.rect(x - 12, y - 82, 24, 8, sd + 6, 0.4), C.mustard, 2.2);
        }
        // the pelmet
        const PB = 210, sc = [];
        for (let x = Math.floor((v.x - 60) / 60) * 60; x < v.x + v.w + 60; x += 4) { const u = ((x % 60) + 60) % 60 / 60; sc.push([x, PB + Math.sin(u * Math.PI) * 30]); }
        P.lay(c, [[v.x - 40, v.y - 40], [v.x + v.w + 40, v.y - 40]].concat(sc.reverse()), C.mustard, 2.6, { tex: 0.6 });
        for (let x = Math.floor((v.x - 60) / 30) * 30; x < v.x + v.w + 60; x += 30) flat(c, P.rect(x, v.y - 40, 3, PB - v.y - 10, 3929 + x, 0.4), 'rgba(90,54,32,.1)');
        P.lay(c, P.rect(v.x - 40, PB - 46, v.w + 80, 14, 3930, 1), C.tomato, 2.7);
        // the sign: ROLL UP in cut letters on a navy board
        c.save(); c.translate(360, 100); c.rotate(-0.02);
        P.lay(c, P.rect(-200, -52, 400, 104, 3932, 2), C.navy, 3);
        P.lay(c, P.rect(-188, -40, 376, 80, 3933, 1.5), 'rgba(248,244,234,.08)', 0, { tex: 0, edge: false });
        for (const sx of [-1, 1]) P.lay(c, P.ell(sx * 178, -38, 6, 6, 3934 + sx, 0.3), C.mustard, 3.2);
        c.restore();
        P.letters(c, 'ROLL UP', 360, 102, 62, 9, 3935, { mode: 'cut', paper: C.mustard, depth: 1.4, jitter: 0.5 });
        for (let x = Math.floor((v.x - 60) / 60) * 60 + 30; x < v.x + v.w + 60; x += 60) P.lay(c, P.ell(x, PB + 12, 8, 8, 3931 + x, 0.4), C.card, 2.8);
        // bulbs on a wire
        c.save(); P.shadow(c, 0.6); c.strokeStyle = C.ink; c.lineWidth = 2.5; c.beginPath();
        for (let x = Math.floor((v.x - 200) / 240) * 240; x < v.x + v.w + 240; x += 240) { c.moveTo(x, 262); c.quadraticCurveTo(x + 120, 318, x + 240, 262); }
        c.stroke(); c.restore();
        for (let x = Math.floor((v.x - 200) / 240) * 240; x < v.x + v.w + 240; x += 48) {
          const u = ((x % 240) + 240) % 240 / 240, y = 262 + 4 * u * (1 - u) * 28 + 8;
          flat(c, P.ell(x, y + 13, 17, 19, 3940 + x, 1), 'rgba(227,173,46,.3)');
          P.lay(c, P.rect(x - 5, y - 4, 10, 8, 3941 + x, 0.3), C.ink, 2);
          P.lay(c, P.ell(x, y + 12, 9, 11, 3942 + x, 0.5), C.cream, 2.2, { tex: 0.2 });
        }
        // the counter: green baize in a polished rail, a painted front
        P.lay(c, P.rect(v.x - 30, FELT - 18, v.w + 60, 22, 3950, 1), C.brown, 2.2);
        P.lay(c, P.rect(v.x - 30, FELT, v.w + 60, EDGE - FELT, 3951, 0.6), C.forest, 1.4, { tex: 0.8 });
        P.lay(c, P.ell(360, Y - 10, 330, 110, 3952, 3), 'rgba(106,168,79,.22)', 0, { tex: 0, edge: false });
        c.save(); c.strokeStyle = 'rgba(227,173,46,.5)'; c.lineWidth = 3; c.setLineDash([12, 9]); c.beginPath(); c.ellipse(360, Y - 10, 345, 124, 0, 0, 7); c.stroke(); c.restore();
        P.lay(c, P.rect(v.x - 30, EDGE, v.w + 60, 34, 3954, 1), C.brown, 2.4);
        P.lay(c, P.rect(v.x - 30, EDGE + 4, v.w + 60, 6, 3955, 0.4), 'rgba(248,244,234,.25)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(v.x - 30, EDGE + 34, v.w + 60, v.y + v.h - EDGE, 3956, 1), C.navy, 1.4, { tex: 0.7 });
        P.lay(c, P.rect(v.x - 30, EDGE + 52, v.w + 60, 8, 3958, 0.6), C.mustard, 1.2);
        for (let x = Math.floor((v.x - 60) / 120) * 120; x < v.x + v.w + 120; x += 120) P.lay(c, P.star(x + 60, EDGE + 112, 26, 11, 5, 3957 + x), C.mustard, 1.4);
        P.lay(c, P.rect(v.x - 30, EDGE + 166, v.w + 60, 8, 3959, 0.6), C.mustard, 1.2);
      });
      // a brass cup, base at local y 0; 'bad' is the empty one picked
      const cupS = (bad) => S('shell:cup' + CW + (bad ? 'x' : ''), CW * 2 + 60, CH + 50, (c) => {
        c.translate(0, CH / 2 + 6);
        const body = C.mustard, ring = bad ? C.tomato : C.mustard;
        P.lay(c, P.poly([[-CW - 6, -2], [CW + 6, -2], [CW - 18, -CH + 8], [-(CW - 18), -CH + 8]], 4000, 1.4), body, 2.6);
        c.save(); P.path(c, P.poly([[-CW - 6, -2], [CW + 6, -2], [CW - 18, -CH + 8], [-(CW - 18), -CH + 8]], 4000, 1.4)); c.clip();
        P.lay(c, P.poly([[CW * 0.2, 0], [CW + 10, 0], [CW - 14, -CH], [CW * 0.05, -CH]], 4001, 1), 'rgba(90,54,32,.16)', 0, { tex: 0, edge: false });
        P.lay(c, P.poly([[-CW + 16, -24], [-CW + 30, -24], [-CW + 30, -CH + 24], [-CW + 22, -CH + 24]], 4002, 0.6), 'rgba(248,244,234,.5)', 0, { tex: 0, edge: false });
        for (const y of [-CH * 0.42, -CH * 0.52]) P.lay(c, P.rect(-CW, y, CW * 2, 5, 4003 + y | 0, 0.4), 'rgba(90,54,32,.3)', 0, { tex: 0, edge: false });
        c.restore();
        P.lay(c, P.rect(-CW - 14, -28, (CW + 14) * 2, 30, 4004, 1), ring, 2.8);
        P.lay(c, P.rect(-CW - 14, -28, (CW + 14) * 2, 6, 4005, 0.4), 'rgba(248,244,234,.3)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(-CW - 14, 0, (CW + 14) * 2, 3, 4008, 0.3), 'rgba(90,54,32,.35)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(-(CW - 12), -CH - 4, (CW - 12) * 2, 20, 4006, 0.8), C.mustard, 2.8);
        P.lay(c, P.rect(-(CW - 12), -CH + 10, (CW - 12) * 2, 6, 4009, 0.4), 'rgba(90,54,32,.25)', 0, { tex: 0, edge: false });
        P.lay(c, P.ell(0, -CH - 12, 13, 11, 4007, 0.6), C.mustard, 3);
        P.lay(c, P.ell(-4, -CH - 16, 4, 3, 4010, 0.3), 'rgba(248,244,234,.6)', 0, { tex: 0, edge: false });
      });
      const crossS = () => S('shell:x', 80, 80, (c) => { P.lay(c, P.rect(-30, -8, 60, 16, 4010, 0.8), C.tomato, 2); P.lay(c, P.rect(-8, -30, 16, 60, 4011, 0.8), C.tomato, 2.2); });
      const warm = warmer([() => cupS(0), () => cupS(1), crossS, () => who && cardOf(who, FIG, dir)]);
      // the colleague: cut now, while the command is up
      if (who) cardOf(who, FIG, dir);
      return {
        update(dt) {
          if (pup) pup.update(dt);
          if (picked < 0) {
            const l = g.clamp((1.35 - g.t) / 0.25, 0, 1);
            for (const cp of cups) cp.lift = l;
          }
          const kNow = Math.min(swaps - 1, Math.floor((g.t - T0) / D));
          while (curK < kNow && g.t >= T0) {
            curK++;
            const [a, b] = plan[curK];
            const ca = cups.find(c => c.slot === a), cb = cups.find(c => c.slot === b);
            ca.from = slotX(a); ca.to = slotX(b); ca.dir = -1; ca.slot = b;
            cb.from = slotX(b); cb.to = slotX(a); cb.dir = 1; cb.slot = a;
            ca.k = cb.k = curK;
            g.sfx('swish');
          }
          for (const cp of cups) {
            if (cp.k != null && curK >= 0 && cp.k === curK) {
              const e = g.clamp((g.t - (T0 + curK * D)) / D, 0, 1);
              cp.x = g.lerp(cp.from, cp.to, inOut(e));
              cp.dy = cp.dir * Math.sin(e * Math.PI) * 46;
            } else { cp.x = slotX(cp.slot); cp.dy = 0; }
            if (picked >= 0) cp.lift += (cp.liftTo - cp.lift) * Math.min(1, dt * 14);
          }
          if (picked >= 0) {
            pickT += dt;
            if (pickT > 0.3 && g.done === 'lose') cups[hid].liftTo = 1;
          }
          if (!g.done && g.t > g.dur - 0.05 && picked < 0) { cups[hid].liftTo = 1; picked = 99; }
        },
        draw(c) {
          g.put(scene());
          const hc = cups[hid], won = g.done === 'win', hop = won ? Math.abs(Math.sin(g.t * 10)) * 30 : 0;
          if (hc.lift > 0.05 && who) {
            shade(c, hc.x + 6, Y + 4, 52, 10, 0.3);
            const s = cardOf(who, FIG, dir);
            c.save(); c.translate(hc.x, Y - hop); c.rotate(won ? Math.sin(g.t * 12) * 0.06 : 0); c.drawImage(s.cv, -s.w / 2, -FIG / 2 - s.h / 2, s.w, s.h); c.restore();
          }
          const order = cups.slice().sort((a, b) => a.dy - b.dy);
          for (const cp of order) {
            const x = cp.x, base = Y + cp.dy * 0.5, up = cp.lift * 190, sc = 1 + cp.dy / 600;
            shade(c, x + 8, Y + 6 + cp.dy * 0.5, (CW + 22) * sc * (1 - cp.lift * 0.25), 16 * sc * (1 - cp.lift * 0.4), 0.3 * (1 - cp.lift * 0.6));
            const bad = picked === cp.id && g.done === 'lose';
            const tilt = picked === cp.id ? (bad ? Math.sin(pickT * 40) * 0.05 * Math.max(0, 1 - pickT * 2) : 0) : 0;
            c.save(); c.translate(x, base - up); c.rotate(tilt + cp.lift * 0.1 * (cp.x < 360 ? -1 : cp.x > 360 ? 1 : 0.6) + (cp.k === curK && curK >= 0 ? cp.dir * Math.sin(P.cl((g.t - (T0 + curK * D)) / D) * Math.PI) * 0.06 : 0)); c.scale(sc, sc);
            P.put(c, cupS(bad), 0, -CH / 2 - 6);
            c.restore();
            if (bad && pickT > 0.05) { const k = P.back(pickT / 0.2); P.put(c, crossS(), x, Y - 50, 0.785, k, k); }
          }
          warm();
        },
        down(x, y) {
          if (picked >= 0 || g.t < T0 + swaps * D) return;
          let best = null, bd = 140;
          for (const cp of cups) { const d = Math.abs(cp.x - x); if (d < bd && y > Y - 330 && y < Y + 120) { bd = d; best = cp; } }
          if (!best) return;
          picked = best.id; best.liftTo = 1;
          g.sfx('tap');
          if (best.id === hid) { g.win(); g.sfx('sparkle'); g.burst(best.x, Y - 120, { n: 12, kind: 'star', colors: [C.mustard, C.card], speed: 480, size: 18 }); if (pup) { g.speak(pup, { n: 2, pitch: 1.2 }); pup.kick(5); } }
          else { g.lose(); g.shake(8); g.sfx('buzz', 0.05); }
        },
        peek: () => ({ ready: T0 + swaps * D, hidX: cups[hid].x, wrongX: cups.find(c => c.id !== hid).x, cups: cups.map(c => c.x) })
      };
    }
  };

  // ======================================================================
  // HOW MANY: counting sheep, except it's the staff, vaulting a fence on a moonlit hill. Count them.
  // ======================================================================
  J.count = {
    id: 'count', verb: 'How many', hint: 'tap', dur: 5.5, fired: 'Lost count',
    make(g) {
      const v = g.view, rng = [[3, 4], [4, 6], [5, 7]][g.level - 1];
      const N = g.randi(rng[0], rng[1]);
      const gap = [0.36, 0.3, 0.25][g.level - 1];
      const V = 780, GY = 1000, FX = 360;
      const who = g.staff(N), sheep = [];
      let t = 1.0;
      for (let i = 0; i < N; i++) {
        sheep.push({ ts: t, ph: g.rand(6), d: who.length ? who[i % who.length] : null, h: Math.round(g.rand(27, 32)) * 10 });
        t += g.level === 3 ? gap * g.rand(0.55, 1.5) : gap * g.rand(0.85, 1.15);
      }
      const tb = sheep[N - 1].ts + (FX + 260 + 120) / V;
      const off = g.randi(0, 2);
      let opts = [N - off, N - off + 1, N - off + 2];
      if (opts[0] < 1) opts = [1, 2, 3];
      const btn = opts.map((n, i) => ({ n, x: 180 + i * 180, y: 600, st: 0 }));
      let chosen = null, chT = 0;
      const posX = (s) => -140 + V * (g.t - s.ts);
      const scene = () => g.bake('j3:count', (c) => {
        // night: a navy sky with a paler band at the hills, stars, the moon
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, v.h + 60, 4100, 0), C.navy, 0, { tex: 0.6, edge: false });
        const L = v.x - 40, Rr = v.x + v.w + 40, B = v.y + v.h + 40;
        P.lay(c, wave(L, Rr, 560, 16, 110, 4101).concat([[Rr, B], [L, B]]), 'rgba(143,195,214,.12)', 0, { tex: 0.3, edge: false });
        const r = P.rng(4102);
        for (let i = 0; i < 70 * v.w / 720; i++) {
          const x = v.x + r() * v.w, y = v.y + r() * (760 - v.y), big = r() < 0.18;
          if (Math.hypot(x - 170, y - 250) < 120) continue;
          if (big) P.lay(c, P.star(x, y, 9, 3, 4, 4103 + i), C.cream, 0.6, { tex: 0 });
          else P.lay(c, P.ell(x, y, 2.4, 2.4, 4103 + i, 0.3), 'rgba(248,244,234,.75)', 0, { tex: 0, edge: false });
        }
        P.lay(c, P.ell(170, 250, 104, 104, 4200, 2), 'rgba(248,244,234,.07)', 0, { tex: 0, edge: false });
        P.lay(c, P.ell(170, 250, 74, 74, 4201, 1.6), C.cream, 1.6);
        for (const [x, y, rr] of [[146, 226, 14], [196, 270, 10], [188, 218, 7], [150, 280, 6]]) P.lay(c, P.ell(x, y, rr, rr, 4202 + x, 0.6), 'rgba(122,78,45,.14)', 0, { tex: 0, edge: false });
        P.lay(c, P.ell(220, 300, 150, 10, 4210, 2), 'rgba(154,151,143,.5)', 0.4, { tex: 0.3, edge: false });
        P.lay(c, P.ell(560, 420, 120, 8, 4211, 2), 'rgba(154,151,143,.35)', 0.4, { tex: 0.3, edge: false });
        // far hills with a cottage, nearer hills with trees, the field
        P.lay(c, wave(L, Rr, 800, 34, 160, 4220).concat([[Rr, B], [L, B]]), C.teal2, 1, { tex: 0.6 });
        const hx = 572, hy = 770;
        P.lay(c, P.rect(hx - 34, hy - 30, 68, 46, 4230, 0.8), C.wall, 1.4);
        P.lay(c, P.poly([[hx - 44, hy - 28], [hx + 44, hy - 28], [hx, hy - 66]], 4231, 0.8), C.carpet, 1.6);
        P.lay(c, P.rect(hx + 14, hy - 76, 12, 28, 4232, 0.4), C.carpet2, 1.4);
        P.lay(c, P.rect(hx - 22, hy - 18, 16, 16, 4233, 0.3), C.mustard, 1.6, { tex: 0 });
        P.lay(c, P.rect(hx + 6, hy - 18, 16, 16, 4234, 0.3), 'rgba(42,38,34,.4)', 0, { tex: 0, edge: false });
        P.lay(c, wave(L, Rr, 890, 22, 120, 4240).concat([[Rr, B], [L, B]]), C.forest, 1.4, { tex: 0.6 });
        flat(c, wave(L, Rr, 890, 22, 120, 4240).concat([[Rr, B], [L, B]]), 'rgba(43,58,103,.3)');
        for (const [x, y, k] of [[60, 872, 1], [118, 884, 0.7], [654, 870, 0.9], [430, 892, 0.6]]) {
          P.lay(c, P.rect(x - 4 * k, y - 10, 8 * k, 46 * k, 4250 + x, 0.4), C.ink, 1.4, { tex: 0 });
          P.lay(c, P.ell(x, y - 40 * k, 34 * k, 42 * k, 4251 + x, 1.6), C.forest, 1.8, { tex: 0.5 });
          flat(c, P.ell(x, y - 40 * k, 34 * k, 42 * k, 4251 + x, 1.6), 'rgba(42,38,34,.32)');
        }
        P.lay(c, wave(L, Rr, 950, 6, 90, 4260).concat([[Rr, B], [L, B]]), C.forest, 2, { tex: 0.7 });
        flat(c, wave(L, Rr, 950, 6, 90, 4260).concat([[Rr, B], [L, B]]), 'rgba(42,38,34,.14)');
        // tufts along the field, and a darker strip of grass in front
        for (let x = Math.floor((v.x - 40) / 46) * 46; x < v.x + v.w + 46; x += 46) {
          const y = 1040 + ((x * 37) % 60);
          P.lay(c, P.poly([[x - 8, y], [x - 4, y - 18], [x, y - 4], [x + 5, y - 22], [x + 8, y]], 4270 + x, 0.4), C.leaf, 0.8, { tex: 0.3 });
        }
        P.lay(c, wave(L, Rr, 1110, 5, 60, 4280).concat([[Rr, B], [L, B]]), C.forest, 1.6, { tex: 0.7 });
        flat(c, wave(L, Rr, 1110, 5, 60, 4280).concat([[Rr, B], [L, B]]), 'rgba(42,38,34,.3)');
        for (let i = 0; i < 9; i++) { const x = v.x + 40 + ((i * 157) % (v.w - 80)), y = 1130 + ((i * 53) % 40); P.lay(c, P.star(x, y, 7, 3, 5, 4290 + i), i % 3 ? C.card : C.mustard, 0.8, { tex: 0 }); }
        // the fence they vault: low enough that a jumper clears it by a hand
        shade(c, FX + 10, GY + 6, 120, 12, 0.3);
        for (const dx of [-72, 72]) {
          P.lay(c, P.rect(FX + dx - 11, GY - 132, 22, 142, 4300 + dx, 1), C.kraft2, 2.2);
          P.lay(c, P.poly([[FX + dx - 13, GY - 132], [FX + dx + 13, GY - 132], [FX + dx, GY - 146]], 4301 + dx, 0.6), C.kraft2, 2.3);
        }
        for (const [y, sd] of [[GY - 116, 4310], [GY - 78, 4311], [GY - 40, 4312]]) P.lay(c, P.poly([[FX - 96, y], [FX + 96, y - 2], [FX + 92, y + 16], [FX - 92, y + 16]], sd, 1), C.kraft, 2.6);
        flat(c, P.rect(FX - 96, GY - 116, 192, 5, 4313, 0.6), 'rgba(248,244,234,.35)');
        P.lay(c, P.poly([[FX - 70, GY - 38], [FX - 56, GY - 44], [FX + 70, GY - 104], [FX + 56, GY - 98]], 4314, 0.6), C.kraft2, 2.7);
      });
      const tileS = (n, kind) => S('count:tile' + n + kind, 170, 180, (c) => {
        const col = kind === 'good' ? C.leaf : kind === 'bad' ? C.tomato : C.card, ink = kind ? C.card : C.ink;
        P.lay(c, P.rect(-74, -74, 148, 148, 4400 + n, 2), col, 3);
        if (!kind) P.lay(c, P.rect(-64, -64, 128, 128, 4401 + n, 1.5), 'rgba(227,173,46,.12)', 0, { tex: 0, edge: false });
        P.text(c, String(n), 0, 38, 104, ULTRA, ink);
        P.lay(c, P.ell(0, -60, 9, 9, 4402, 0.4), C.tomato2, 3.4);
        P.lay(c, P.ell(-3, -63, 3, 2.4, 4403, 0.2), 'rgba(248,244,234,.6)', 0, { tex: 0, edge: false });
      });
      const warm = warmer([...sheep.map(s => () => s.d && cardOf(s.d, s.h, 1)), ...btn.flatMap(b => [() => tileS(b.n, ''), () => tileS(b.n, b.n === N ? 'good' : 'bad')])]);
      return {
        update(dt) {
          for (const b of btn) b.st = Math.min(1, b.st + dt * 6 * (g.t > tb ? 1 : 0));
          if (chosen) chT += dt;
        },
        draw(c) {
          g.put(scene());
          // the runners: in from the left, over the fence, off to the right
          for (const s of sheep) {
            const x = posX(s);
            if (x < v.x - 160 || x > v.x + v.w + 160) continue;
            let y = GY, u = -1;
            if (x > FX - 190 && x < FX + 190) { u = (x - (FX - 190)) / 380; y -= Math.sin(Math.PI * u) * 200; }
            const ph = g.t + s.ph, run = u < 0;
            const bob = run ? Math.abs(Math.sin(ph * 11)) * 10 : 0;
            const rot = run ? Math.sin(ph * 11) * 0.05 + 0.06 : 0.24 * Math.cos(Math.PI * u);
            const k = run ? 1 : 1 - Math.sin(Math.PI * u) * 0.5;
            shade(c, x + 6, GY + 6, 50 * k, 10 * k, 0.3 * k);
            if (s.d) P.stand(c, s.d, x, y - bob, s.h, 1, rot);
          }
          // the answers, pinned up once the last one is over
          if (g.t > tb) {
            for (let i = 0; i < btn.length; i++) {
              const b = btn[i], k = P.back(P.cl(b.st * 1.15 - i * 0.12));
              if (k <= 0) continue;
              let kind = '';
              if (chosen) { if (b.n === N) kind = 'good'; else if (b === chosen) kind = 'bad'; }
              const shake = chosen === b && b.n !== N ? Math.sin(chT * 50) * 6 * Math.max(0, 1 - chT * 2) : 0;
              const pop = chosen && b.n === N ? 1 + 0.12 * Math.max(0, Math.sin(Math.min(1, chT * 4) * Math.PI)) : 1;
              P.put(c, tileS(b.n, kind), b.x + shake, b.y, (i - 1) * 0.05 + shake * 0.01, k * pop, k * pop);
            }
          }
          warm();
        },
        down(x, y) {
          if (chosen || g.t < tb) return;
          for (const b of btn) {
            if (Math.abs(x - b.x) < 88 && Math.abs(y - b.y) < 100) {
              chosen = b; chT = 0;
              if (b.n === N) { g.sfx('tap'); g.win(); g.burst(b.x, b.y, { n: 10, kind: 'star', colors: [C.mustard, C.card], speed: 420, size: 16 }); }
              else { g.sfx('buzz'); g.shake(8); g.lose(); }
              return;
            }
          }
        },
        peek: () => ({ N, tb, btn: btn.map(b => ({ n: b.n, x: b.x, y: b.y })) })
      };
    }
  };

  return J;
})());
