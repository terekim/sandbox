'use strict';
/*
  Paper jobs. Same contract as the main game: make(g) returns { update(dt), draw(c), down, move, up }.
  Static scenery goes through g.bake (cut once per run), moving pieces are sprites.
*/
const Jobs = (() => {
  const P = Paper, C = P.PAL, J = {};
  const MONO = '"Typer", ui-monospace, monospace';

  // a plain wall above a floor or desk line, run past the view's edges
  function wall(c, v, col, y1) { P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, y1 - v.y + 30, 1, 0), col, 0, { tex: 0.65, edge: false }); }
  function clock(c, x, y, r, seed) {
    P.lay(c, P.ell(x, y, r, r, seed, 1.5), C.card, 1.6);
    P.lay(c, P.ell(x, y, r - 9, r - 9, seed + 1, 1), C.cream, 0.4);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; P.lay(c, P.ell(x + Math.cos(a) * (r - 18), y + Math.sin(a) * (r - 18), 3, 3, seed + 3 + i, 0.4), C.ink, 0.3, { tex: 0, edge: false }); }
    c.save(); c.translate(x, y); c.rotate(-0.9); P.lay(c, P.rect(-3, -r * 0.5, 6, r * 0.5, seed + 20, 0.6), C.ink, 1.2, { tex: 0 }); c.rotate(2.6); P.lay(c, P.rect(-2.5, -r * 0.72, 5, r * 0.72, seed + 21, 0.6), C.ink, 1.4, { tex: 0 }); c.restore();
    P.lay(c, P.ell(x, y, 5, 5, seed + 22, 0.4), C.tomato, 1.6, { tex: 0 });
  }
  function mug(c, x, y, seed, col) { // a coffee mug, base at y
    P.lay(c, P.band(x + 22, y - 32, 18, 9, -Math.PI / 2, Math.PI / 2, seed), C.card, 1.4);
    P.lay(c, P.poly([[x - 24, y - 64], [x + 24, y - 64], [x + 20, y], [x - 20, y]], seed + 2, 1.2), C.card, 1.6);
    P.lay(c, P.rect(x - 23, y - 46, 46, 12, seed + 3, 1), col || C.tomato, 1.8);
  }
  J.mug = mug; J.clock = clock; J.wall = wall;

  // ======================================================================
  // SWAT: flies circle a treat on the desk. Tap them.
  // ======================================================================
  J.swat = {
    id: 'swat', verb: 'Swat', hint: 'tap', dur: 4,
    make(g) {
      const v = g.view, n = [2, 3, 4][g.level - 1], max = 300 + 110 * g.level;
      const flies = [];
      for (let i = 0; i < n; i++) flies.push({ x: g.rand(140, 580), y: g.rand(330, 720), vx: g.rand(-200, 200), vy: g.rand(-200, 200), tx: 360, ty: 600, tt: 0, ph: g.rand(6), dead: false, dt: 0, rot: g.rand(6) });
      const food = g.pick(['cake', 'melon']);
      let swat = null;
      const top = 860;
      const scene = () => g.bake('swat:' + food, (c) => {
        wall(c, v, C.teal, top);
        // wallpaper stripes
        for (let x = Math.floor(v.x / 90) * 90; x < v.x + v.w + 90; x += 90) P.lay(c, P.rect(x, v.y - 30, 34, top - v.y + 30, 40 + x, 1), C.teal2, 0.25, { tex: 0.5, edge: false });
        clock(c, 560, 240, 74, 60);
        // the desk and a gingham napkin
        P.lay(c, P.rect(v.x - 30, top - 14, v.w + 60, 40, 70, 1.5), C.brown, 2);
        P.lay(c, P.rect(v.x - 30, top + 20, v.w + 60, v.y + v.h - top + 20, 71, 1.5), C.kraft, 1.2);
        c.save(); c.translate(360, 990); c.rotate(-0.04);
        P.lay(c, P.rect(-300, -90, 600, 220, 80, 2.2), C.card, 1.4);
        c.save(); P.path(c, P.rect(-300, -90, 600, 220, 80, 2.2)); c.clip();
        c.globalAlpha = 0.5;
        for (let x = -300; x < 300; x += 60) P.lay(c, P.rect(x, -100, 30, 240, 81 + x, 0.8), C.tomato, 0, { tex: 0.4, edge: false });
        for (let y = -90; y < 130; y += 60) P.lay(c, P.rect(-310, y, 620, 30, 90 + y, 0.8), C.tomato, 0, { tex: 0.4, edge: false });
        c.restore(); c.restore();
        // the plate and the treat
        const x = 360, y = 920;
        P.lay(c, P.ell(x, y + 30, 230, 44, 100, 2), C.card, 2);
        P.lay(c, P.ell(x, y + 26, 190, 32, 101, 1.5), C.cream, 0.4);
        if (food === 'cake') {
          P.lay(c, P.rect(x - 150, y - 110, 300, 136, 110, 2), C.mustard, 2.4);
          P.lay(c, P.rect(x - 150, y - 56, 300, 22, 111, 1.4), C.card, 2.6);
          const icing = [[x - 158, y - 122], [x + 158, y - 122], [x + 152, y - 86], [x + 112, y - 62], [x + 82, y - 88], [x + 34, y - 58], [x - 18, y - 90], [x - 66, y - 64], [x - 108, y - 90], [x - 152, y - 72]];
          P.lay(c, P.poly(icing, 112, 1.5, 10), C.pink, 2.8);
          P.lay(c, P.rect(x + 14, y - 182, 6, 50, 113, 0.6), C.forest, 2.9, { tex: 0 });
          P.lay(c, P.ell(x + 4, y - 142, 26, 26, 114, 1.2), C.tomato, 3.1);
        } else {
          P.lay(c, P.poly([[x - 200, y - 16], [x + 200, y - 16], [x + 166, y + 16], [x - 166, y + 16]], 120, 2), C.forest, 2.2);
          P.lay(c, P.poly([[x - 190, y - 22], [x + 190, y - 22], [x + 186, y - 8], [x - 186, y - 8]], 121, 1.4), C.card, 2.4);
          P.lay(c, P.poly([[x - 186, y - 26], [x + 186, y - 26], [x, y - 250]], 122, 2), C.tomato, 2.6);
          for (let i = 0; i < 7; i++) { const sx = x - 90 + (i % 4) * 60 + (i > 3 ? 30 : 0), sy = y - 74 - (i > 3 ? 70 : 0); P.lay(c, P.ell(sx, sy, 7, 12, 130 + i, 0.6), C.black, 2.8, { tex: 0 }); }
        }
      });
      const flyS = (w) => P.sprite('fly' + w, 110, 110, (c) => {
        const flap = w ? 1 : 0;
        for (const s of [-1, 1]) { const l = [[0, 10], [s * 26, 26], [s * 30, 40]]; P.lay(c, P.poly([[s * 4, 10], [s * 26, 24], [s * 32, 40], [s * 28, 41], [s * 22, 28], [s * 2, 16]], 5 + s, 0.4, 30), C.black, 1.6, { tex: 0 }); void l; }
        P.lay(c, P.ell(0, 0, 30, 24, 7, 1.4), C.black, 2.4, { tex: 0.35 });
        P.lay(c, P.ell(0, -24, 16, 13, 8, 1), C.black, 2.5, { tex: 0.35 });
        P.lay(c, P.ell(-8, -27, 6, 7, 9, 0.5), C.tomato, 2.6, { tex: 0 }); P.lay(c, P.ell(8, -27, 6, 7, 10, 0.5), C.tomato, 2.6, { tex: 0 });
        c.globalAlpha = 0.62; // tracing paper wings
        c.save(); c.translate(-18, -14); c.rotate(-0.6 - flap * 0.5); P.lay(c, P.ell(-10, -14, 26, 13 + flap * 6, 11, 1), C.card, 2.8, { tex: 0.2 }); c.restore();
        c.save(); c.translate(18, -14); c.rotate(0.6 + flap * 0.5); P.lay(c, P.ell(10, -14, 26, 13 + flap * 6, 12, 1), C.card, 2.8, { tex: 0.2 }); c.restore();
        c.globalAlpha = 1;
      });
      const splatS = () => P.sprite('splat', 150, 150, (c) => { P.lay(c, P.star(0, 0, 62, 34, 9, 14), C.mustard, 1.6); });
      const swatterS = () => P.sprite('swatter', 170, 340, (c) => {
        P.lay(c, P.rect(-11, 40, 22, 190, 20, 1), C.navy, 2.4);
        P.lay(c, P.rect(-76, -132, 152, 176, 21, 2), C.tomato, 3);
        c.globalCompositeOperation = 'destination-out';
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { c.beginPath(); c.arc(i * 26, -44 + j * 30, 6, 0, 7); c.fill(); }
        c.globalCompositeOperation = 'source-over';
      });
      return {
        update(dt) {
          for (const f of flies) {
            if (f.dead) { f.dt += dt; continue; }
            f.ph += dt; f.tt -= dt;
            if (g.done === 'lose') { f.tx = 360 + Math.cos(f.ph * 2) * 160; f.ty = 760 + Math.sin(f.ph * 3) * 60; }
            else if (f.tt <= 0) { f.tt = g.rand(0.25, 0.6); f.tx = g.rand(110, 610); f.ty = g.rand(300, 760); }
            const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy) || 1;
            f.vx += dx / d * 2600 * dt; f.vy += dy / d * 2600 * dt;
            const sp = Math.hypot(f.vx, f.vy); if (sp > max) { f.vx *= max / sp; f.vy *= max / sp; }
            f.x = g.clamp(f.x + f.vx * dt, 70, 650); f.y = g.clamp(f.y + f.vy * dt, 260, 800);
          }
          if (swat) swat.t += dt;
        },
        draw(c) {
          g.put(scene());
          for (const f of flies) if (f.dead) { P.put(c, splatS(), f.x, f.y, f.rot); P.put(c, flyS(0), f.x, f.y, f.rot, 1.25, 0.55); }
          for (const f of flies) if (!f.dead) {
            const flap = Math.floor(f.ph * 24) % 2;
            P.put(c, flyS(flap), f.x, f.y, g.clamp(f.vx / 900, -0.4, 0.4), 1.35, 1.35);
          }
          if (swat && swat.t < 0.22) { const k = Math.min(1, swat.t / 0.06); P.put(c, swatterS(), swat.x + 40, swat.y + 70, -0.3, P.lerp(1.4, 1, k), P.lerp(1.4, 1, k)); }
        },
        down(x, y) {
          swat = { x, y, t: 0 };
          let best = null, bd = 95;
          for (const f of flies) { if (f.dead) continue; const d = Math.hypot(x - f.x, y - f.y); if (d < bd) { bd = d; best = f; } }
          if (best) { best.dead = true; best.dt = 0; g.sfx('splat'); g.shake(8); if (flies.every(f => f.dead)) g.win(); }
          else g.sfx('whap');
        }
      };
    }
  };

  // ======================================================================
  // WATER IT: drag the can over the plant and keep pouring till it blooms.
  // ======================================================================
  J.water = {
    id: 'water', verb: 'Water it', hint: 'drag', dur: 4.5,
    make(g) {
      const v = g.view, need = [1.0, 1.35, 1.7][g.level - 1];
      const can = { x: 560, y: 520, tip: 0, held: false }, POT = { x: 330, y: 900 };
      let grow = 0, gx = 0, gy = 0, tx = can.x, ty = can.y, pouring = false, bloomT = -1;
      const pal = g.pick([[C.tomato, C.mustard], [C.pink, C.mustard], [C.mustard, C.tomato]]);
      const mate = g.pick(P.cast.filter(d => !d.boss));
      const scene = () => g.bake('water', (c) => {
        wall(c, v, C.cream, 880);
        P.lay(c, P.rect(70, 150, 580, 520, 11, 2), C.card, 1);
        P.lay(c, P.rect(96, 176, 528, 468, 12, 2), C.sky, 0.5);
        P.lay(c, P.ell(552, 256, 44, 44, 30, 2), C.mustard, 1);
        for (const [cx, cy, sc, sd] of [[210, 280, 1, 21], [470, 400, 0.8, 22], [300, 540, 0.65, 23]]) {
          P.lay(c, P.ell(cx, cy, 80 * sc, 30 * sc, sd, 3), C.card, 1); P.lay(c, P.ell(cx - 40 * sc, cy - 8 * sc, 46 * sc, 32 * sc, sd + 1, 3), C.card, 1); P.lay(c, P.ell(cx + 38 * sc, cy - 18 * sc, 52 * sc, 40 * sc, sd + 2, 3), C.card, 1);
        }
        P.lay(c, P.rect(354, 176, 14, 468, 13, 1.2), C.card, 1); P.lay(c, P.rect(96, 400, 528, 14, 14, 1.2), C.card, 1);
      });
      const front = () => g.bake('water:desk', (c) => {
        P.lay(c, P.rect(v.x - 30, 880, v.w + 60, 60, 41, 2), C.brown, 2);
        P.lay(c, P.rect(v.x - 30, 930, v.w + 60, v.y + v.h - 930 + 30, 42, 2), C.kraft, 1.5);
        P.lay(c, P.rect(60, 960, 260, 200, 43, 2), C.kraft2, 1); P.lay(c, P.ell(190, 1060, 10, 10, 44, 1), C.ink, 1);
        P.lay(c, P.rect(400, 960, 260, 200, 45, 2), C.kraft2, 1); P.lay(c, P.ell(530, 1060, 10, 10, 46, 1), C.ink, 1);
      }, true);
      const potS = () => P.sprite('pot', 300, 200, (c) => {
        P.lay(c, P.poly([[-120, -50], [120, -50], [92, 100], [-92, 100]], 50, 2), C.tomato, 2);
        P.lay(c, P.rect(-136, -72, 272, 46, 51, 2), C.tomato2, 2.4);
      });
      const stemS = () => P.sprite('stem', 12, 100, (c) => P.lay(c, P.rect(-5, -50, 10, 100, 60, 0.8), C.forest, 1.6));
      const leafS = (k) => P.sprite('leaf' + k, 60, 110, (c) => P.lay(c, P.ell(0, -44, 22, 46, 70 + k, 1.5), k === 2 ? C.leaf : C.forest, 1.8));
      const flowerS = () => P.sprite('flower' + pal[0], 120, 120, (c) => {
        for (let p = 0; p < 6; p++) { c.save(); c.rotate(p / 6 * 6.283); P.lay(c, P.ell(0, -34, 17, 34, 90 + p, 1.3), pal[0], 2.4); c.restore(); }
        P.lay(c, P.ell(0, 0, 17, 17, 99, 1), pal[1], 2.6);
      });
      const canS = () => P.sprite('can', 380, 260, (c) => {
        c.scale(1.2, 1.2);
        P.lay(c, P.band(-10, -66, 74, 52, Math.PI * 1.05, Math.PI * 1.95, 80), C.navy, 2.4);
        P.lay(c, P.poly([[50, -20], [160, -108], [174, -92], [62, 14]], 81, 1.5), C.teal, 2.6);
        P.lay(c, P.poly([[150, -112], [182, -128], [196, -94], [170, -80]], 82, 1.2), C.navy, 2.8);
        P.lay(c, P.poly([[-82, -66], [64, -66], [80, 64], [-98, 64]], 83, 2), C.teal, 3);
        P.lay(c, P.poly([[-88, -14], [70, -14], [73, 12], [-91, 12]], 84, 1.5), C.mustard, 3.2);
        P.lay(c, P.ell(-8, -66, 74, 10, 85, 1.2), C.teal2, 3.1);
      });
      const dropS = () => P.sprite('drop', 20, 30, (c) => P.lay(c, P.ell(0, 0, 7, 12, 200, 0.8), C.sky, 2.6));
      const spout = () => { const a = can.tip * 0.62, lx = 185 * 1.2, ly = -106 * 1.2; return [can.x + Math.cos(a) * lx - Math.sin(a) * ly, can.y + Math.sin(a) * lx + Math.cos(a) * ly]; };
      function plant(c, gr, t) {
        const sway = Math.sin(t * 3) * 0.03;
        [[-0.5, 250], [0, 330], [0.45, 280]].forEach(([a, len], i) => {
          const droop = P.lerp(1.25, 0, gr) * (i === 1 ? 0.7 : 1) * Math.sign(a || 0.4), L = len * P.lerp(0.75, 1, gr);
          c.save(); c.translate(POT.x, POT.y - 120); c.rotate(a * 0.6 + droop + sway);
          P.put(c, stemS(), 0, -L / 2, 0, 1, L / 100);
          for (let k = 0; k < 3; k++) { const sd = Math.sign(k % 2 - 0.5); P.put(c, leafS(k), 0, -L * (0.35 + k * 0.3), sd * P.lerp(1.6, 0.9, gr), 1, 1); }
          if (i === 1 && bloomT >= 0) { const k = P.back((g.t - bloomT) / 0.3); P.put(c, flowerS(), 0, -L, 0, k, k); }
          c.restore();
        });
        P.put(c, potS(), POT.x, POT.y - 100);
      }
      return {
        update(dt) {
          if (can.held) { can.x += (tx - can.x) * Math.min(1, dt * 18); can.y += (ty - can.y) * Math.min(1, dt * 18); can.x = g.clamp(can.x, 60, 660); can.y = g.clamp(can.y, 260, 780); }
          const [sx] = spout();
          pouring = !g.done && can.held && Math.abs(sx - POT.x) < 150 && can.y < POT.y - 250;
          can.tip += ((pouring ? 1 : 0) - can.tip) * Math.min(1, dt * 10);
          if (pouring && can.tip > 0.6) {
            grow = Math.min(1, grow + dt / need);
            if (Math.random() < dt * 8) g.sfx('splash');
          }
          if (grow >= 1 && !g.done) { bloomT = g.t; g.sfx('pop'); g.win(); }
        },
        draw(c) {
          g.put(scene());
          if (mate) P.stand(c, mate, 92, 878, 560, 1, 0.05 + Math.sin(g.t * 5) * 0.012);
          plant(c, P.ease(grow), g.t);
          g.put(front());
          P.put(c, canS(), can.x, can.y, can.tip * 0.62);
          if (can.tip > 0.5) {
            const [sx, sy] = spout(); const s = dropS();
            for (let i = 0; i < 9; i++) { const ph = (g.t * 1.6 + i / 9) % 1; P.put(c, s, sx + 4 + ph * 26 + Math.sin(i * 2.1) * 8, sy + 10 + ph * 300); }
          }
        },
        down(x, y) { if (Math.hypot(x - can.x, y - can.y) < 170) { can.held = true; gx = can.x - x; gy = can.y - y; tx = can.x; ty = can.y; g.sfx('tap'); } },
        move(x, y) { if (can.held) { tx = x + gx; ty = y + gy; } },
        up() { can.held = false; }
      };
    }
  };

  // ======================================================================
  // SERVE THE BOSS: carry the coffee through the busy office. Boss job.
  // ======================================================================
  J.serve = {
    id: 'serve', verb: 'Serve the boss', hint: 'drag', dur: 8, boss: true,
    make(g) {
      const v = g.view, goal = { x: 200, y: 330, w: 320, h: 92 };
      const laneYs = g.level === 1 ? [880, 640] : [900, 730, 560];
      const L = v.x - 90, R = v.x + v.w + 90, span = R - L;
      const boss = P.cast.find(d => d.boss) || P.cast[0];
      const staff = g.shuffle(P.cast.filter(d => d !== boss));
      const folks = [];
      laneYs.forEach((y, li) => {
        const dir = li % 2 ? -1 : 1, n = g.level === 3 ? 3 : 2, sp = [190, 250, 300][g.level - 1] * g.rand(0.85, 1.15), off = g.rand(0, span);
        for (let i = 0; i < n; i++) folks.push({ x: L + ((off + i * span / n) % span), y, dir, sp, ph: g.rand(0, 6), d: staff[folks.length % staff.length], h: Math.round(235 + (y - 500) * 0.32) });
      });
      const m = { x: 360, y: 1080, held: false, spilled: false, served: false, tip: 0 };
      let gx = 0, gy = 0, tx = m.x, ty = m.y, said = false;
      const scene = () => g.bake('serve:' + g.level, (c) => {
        wall(c, v, C.wall, goal.y + 60);
        for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w + 120; x += 120) P.lay(c, P.rect(x, v.y - 30, 3, goal.y + 90 - v.y, 300 + x, 0.3), 'rgba(120,100,70,.35)', 0, { tex: 0, edge: false });
        clock(c, 600, 150, 54, 310);
        P.lay(c, P.rect(70, 110, 150, 110, 320, 1.5), C.card, 1.4); P.lay(c, P.rect(82, 122, 126, 70, 321, 1), C.sky, 0.4);
        P.lay(c, P.poly([[82, 192], [130, 140], [160, 170], [180, 150], [208, 192]], 322, 1), C.forest, 0.6);
        // the carpet, and tape lanes
        P.lay(c, P.rect(v.x - 30, goal.y + 56, v.w + 60, v.y + v.h - goal.y, 330, 1.5), C.carpet, 1.4, { tex: 0.7 });
        for (const y of laneYs) {
          P.lay(c, P.rect(v.x - 30, y - 64, v.w + 60, 128, 340 + y, 1.5), C.carpet2, 0.3, { tex: 0.7, edge: false });
          for (let x = Math.floor(v.x / 64) * 64; x < v.x + v.w + 64; x += 64) { P.lay(c, P.rect(x, y - 66, 34, 8, 350 + x + y, 0.6), C.mustard, 0.6, { tex: 0.3 }); P.lay(c, P.rect(x, y + 58, 34, 8, 360 + x + y, 0.6), C.mustard, 0.6, { tex: 0.3 }); }
        }
      });
      const deskS = () => P.sprite('bossdesk', goal.w + 40, goal.h + 40, (c) => {
        const w = goal.w, h = goal.h;
        P.lay(c, P.rect(-w / 2, -h / 2 + 8, w, h, 400, 2), C.kraft2, 2.2);
        P.lay(c, P.rect(-w / 2 - 14, -h / 2 - 6, w + 28, 22, 401, 1.6), C.brown, 2.6);
        P.lay(c, P.rect(-92, -h / 2 + 30, 184, 46, 402, 1.2), C.card, 2.8);
        P.text(c, 'THE BOSS', 0, -h / 2 + 62, 24, MONO, C.ink);
      });
      const cupS = () => P.sprite('cup', 160, 150, (c) => {
        P.lay(c, P.ell(0, 52, 64, 15, 410, 1.2), C.card, 1.8);
        P.lay(c, P.band(40, -2, 20, 10, -Math.PI / 2, Math.PI / 2, 411), C.card, 2);
        P.lay(c, P.poly([[-42, -40], [42, -40], [32, 38], [-32, 38]], 412, 1.2), C.card, 2.2);
        P.lay(c, P.rect(-39, -20, 78, 14, 413, 1), C.tomato, 2.4);
        P.lay(c, P.ell(0, -40, 38, 8, 414, 0.8), C.coffee, 2.4, { tex: 0.3 });
      });
      const steamS = (k) => P.sprite('steam' + k, 30, 70, (c) => { c.globalAlpha = 0.75; const pts = []; for (let i = 0; i <= 8; i++) pts.push([Math.sin(i * 0.9 + k * 2) * 7, 30 - i * 7.5]); for (let i = 8; i >= 0; i--) pts.push([Math.sin(i * 0.9 + k * 2) * 7 + 5, 30 - i * 7.5]); P.lay(c, pts, C.card, 1.4, { tex: 0.2 }); });
      const puddleS = () => P.sprite('puddle', 220, 80, (c) => P.lay(c, P.ell(0, 0, 100, 30, 420, 8), C.coffee, 0.4, { tex: 0.4 }));
      const tapS = () => P.sprite('taptag', 90, 50, (c) => { P.lay(c, P.rect(-38, -20, 76, 40, 430, 1.5), C.mustard, 2); P.text(c, 'TAP', 0, 9, 22, '"Ultra"', C.ink); });
      function spill() {
        if (g.done) return;
        m.spilled = true; m.held = false; g.sfx('crash'); g.sfx('splash', 0.05); g.shake(14); g.lose();
      }
      function drawCup(c) {
        if (m.spilled) { P.put(c, puddleS(), m.x + 30, m.y + 34, 0, m.tip, m.tip); }
        const lift = m.held ? 22 : 0;
        if (m.held) { c.fillStyle = 'rgba(40,20,10,.22)'; c.beginPath(); c.ellipse(m.x, m.y + 50, 56, 12, 0, 0, 7); c.fill(); }
        P.put(c, cupS(), m.x, m.y - lift, m.spilled ? m.tip * 1.4 : Math.sin(g.t * 18) * (m.held ? 0.03 : 0));
        if (!m.spilled && !m.served) for (let i = 0; i < 2; i++) P.put(c, steamS(i), m.x - 12 + i * 24 + Math.sin(g.t * 3 + i) * 4, m.y - 86 - lift);
      }
      return {
        update(dt) {
          for (const f of folks) { f.ph += dt; f.x += f.dir * f.sp * dt; if (f.x > R) f.x -= span; if (f.x < L) f.x += span; }
          if (g.done && !said) { said = true; g.babble(g.done === 'win' ? { n: 2, pitch: 105 } : { n: 4, pitch: 85, rate: 1.3 }); }
          if (m.spilled) { m.tip = Math.min(1, m.tip + dt * 5); return; }
          if (m.served) return;
          if (m.held) {
            const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy), max = 1050 * dt, k = d > max ? max / d : 1;
            m.x = g.clamp(m.x + dx * k, 60, 660); m.y = g.clamp(m.y + dy * k, goal.y + goal.h + 20, 1150);
          }
          for (const f of folks) if (Math.abs(m.x - f.x) < 80 && Math.abs(m.y - (f.y - 4)) < 84) { spill(); return; }
          if (m.y < goal.y + goal.h + 70 && m.x > goal.x - 20 && m.x < goal.x + goal.w + 20) {
            m.served = true; m.held = false; m.x = goal.x + 250; m.y = goal.y - 40; g.sfx('coin'); g.sfx('gulp', 0.25); g.win();
          }
        },
        draw(c) {
          g.put(scene());
          // the boss behind the big desk
          c.save(); c.beginPath(); c.rect(v.x - 20, v.y - 20, v.w + 40, goal.y + 40 - v.y); c.clip();
          const bob = g.done === 'win' ? Math.abs(Math.sin(g.t * 10)) * 10 : 0;
          P.stand(c, boss, 360, goal.y + 430 - bob, 600, 1, g.done === 'lose' ? Math.sin(g.t * 30) * 0.03 : 0);
          c.restore();
          P.put(c, deskS(), goal.x + goal.w / 2, goal.y + goal.h / 2 - 8);
          if (!m.served && !g.done) {
            c.save(); c.setLineDash([12, 9]); c.lineWidth = 4; c.strokeStyle = 'rgba(42,38,34,.7)'; c.beginPath(); c.ellipse(goal.x + 250, goal.y - 4, 46, 11, 0, 0, 7); c.stroke(); c.restore();
            P.put(c, tapS(), goal.x + 250, goal.y - 44 - (Math.floor(g.t * 6) % 2) * 6);
          }
          const order = folks.map(f => ({ y: f.y, f })).concat([{ y: m.y - 4 + 0.5, cup: true }]).sort((a, b) => a.y - b.y);
          for (const o of order) {
            if (o.cup) { if (!m.served) drawCup(c); continue; }
            const f = o.f, k = Math.sin(f.ph * 9);
            c.fillStyle = 'rgba(40,20,10,.25)'; c.beginPath(); c.ellipse(f.x + 6, f.y + 46, 64, 12, 0, 0, 7); c.fill();
            P.stand(c, f.d, f.x, f.y + 44 - Math.abs(k) * 8, f.h, f.dir, k * 0.05);
          }
          if (m.served) drawCup(c);
        },
        down(x, y) { if (!m.spilled && !m.served && Math.hypot(x - m.x, y - m.y) < 130) { m.held = true; gx = m.x - x; gy = m.y - y; tx = m.x; ty = m.y; g.sfx('tap'); } },
        move(x, y) { if (m.held) { tx = x + gx; ty = y + gy; } },
        up() { m.held = false; }
      };
    }
  };
  return J;
})();
