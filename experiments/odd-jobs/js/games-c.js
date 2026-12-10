'use strict';
/* Odd Jobs, games set C: escape, drop, reel in, sort, score, shoot, match, water, clap, lasso. */
(() => {
  const C = Ink.C;
  const I = Ink;
  const TAU = Math.PI * 2;
  // exact ink densities: tn(dark, light), 0..1 (see DESIGN.md)
  const tn = Press.tone;
  // a cast member for a job; prefers someone seen in profile
  function castId(g, profile) {
    const ids = g.cast.ids({ noBoss: true });
    const pro = profile ? ids.filter(id => (g.cast.def(id) || {}).face) : ids;
    return (pro.length ? g.pick(pro) : ids.length ? g.pick(ids) : null);
  }
  // flip a figure so it faces dir (1 right, -1 left)
  function facing(g, id, dir) { const d = g.cast.def(id); return !!d && (d.face || 1) !== dir; }

  // geometry helpers
  function segDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  }
  function segHit(ax, ay, bx, by, cx, cy, dx, dy) {
    const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (Math.abs(d) < 1e-9) return null;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
    const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
    if (t > 0 && t < 1 && u > 0 && u < 1) return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
    return null;
  }
  function inPoly(x, y, pts) {
    let ins = false;
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      const xi = pts[i], yi = pts[i + 1], xj = pts[j], yj = pts[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  function polyArea(pts) {
    let a = 0;
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) a += (pts[j] + pts[i]) * (pts[j + 1] - pts[i + 1]);
    return Math.abs(a / 2);
  }
  function grass(g, top, col) {
    const c = I.ctx(), v = g.view;
    c.fillStyle = col; c.fillRect(v.x - 10, top, v.w + 20, v.y + v.h - top + 10);
    I.line(v.x - 10, top, v.x + v.w + 10, top, { lw: 8 });
  }
  function cloud(x, y, s) {
    I.ellipse(x, y, 80 * s, 34 * s, C.white, { lw: 5 });
    I.ellipse(x + 46 * s, y - 20 * s, 52 * s, 34 * s, C.white, { lw: 5 });
    const c = I.ctx(); c.fillStyle = C.white; c.fillRect(x - 30 * s, y - 12 * s, 90 * s, 34 * s);
  }

  // ======================================================================
  // ESCAPE: drag the mouse through the maze to the cheese.
  // ======================================================================
  OJ.def({
    id: 'maze', verb: 'Escape', hint: 'drag', inks: ['federal', 'orange'], bg: tn(0, 0.3), dur: 5, thumbT: 0.6,
    make(g) {
      const dims = [[3, 4], [4, 4], [4, 5]][g.level - 1];
      const cols = dims[0], rows = dims[1];
      const cell = Math.min(600 / cols, 780 / rows);
      const MW = cols * cell, MH = rows * cell;
      const x0 = 360 - MW / 2, y0 = 680 - MH / 2;
      const hW = [], vW = [];
      for (let r = 0; r <= rows; r++) hW.push(new Array(cols).fill(1));
      for (let r = 0; r < rows; r++) vW.push(new Array(cols + 1).fill(1));
      const flip = g.chance(0.5);
      const sr = rows - 1, sc = flip ? cols - 1 : 0, gr = 0, gc = flip ? 0 : cols - 1;
      // carve with a randomised depth first search
      const seen = []; for (let r = 0; r < rows; r++) seen.push(new Array(cols).fill(false));
      const stack = [[sr, sc]]; seen[sr][sc] = true;
      while (stack.length) {
        const [r, c] = stack[stack.length - 1];
        const nb = g.shuffle([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]).filter(([a, b]) => a >= 0 && a < rows && b >= 0 && b < cols && !seen[a][b]);
        if (!nb.length) { stack.pop(); continue; }
        const [a, b] = nb[0];
        if (a < r) hW[r][c] = 0; else if (a > r) hW[r + 1][c] = 0; else if (b < c) vW[r][c] = 0; else vW[r][c + 1] = 0;
        seen[a][b] = true; stack.push([a, b]);
      }
      const segs = [];
      for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) if (hW[r][c]) segs.push([x0 + c * cell, y0 + r * cell, x0 + (c + 1) * cell, y0 + r * cell]);
      for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) if (vW[r][c]) segs.push([x0 + c * cell, y0 + r * cell, x0 + c * cell, y0 + (r + 1) * cell]);
      const cen = (r, c) => ({ x: x0 + (c + 0.5) * cell, y: y0 + (r + 0.5) * cell });
      const home = cen(sr, sc), goal = cen(gr, gc);
      const R = 27, WH = 9;
      const m = { x: home.x, y: home.y, ang: -Math.PI / 2, zapT: -1, dead: false, ate: false, run: 0, face: home.x < goal.x ? 1 : -1 };
      let last = null, zapFlash = 0;
      // a coworker escaping a meeting
      const who = castId(g, true), pup = who ? g.cast.puppet(who) : null;
            function hits(x, y) { for (const s of segs) if (segDist(x, y, s[0], s[1], s[2], s[3]) < R + WH) return true; return false; }
      function zap() {
        zapFlash = 1; g.sfx('zap'); g.shake(12); g.vibrate(30);
        if (pup) { pup.kick(10); g.speak(pup, { n: 2, pitch: 1.4 }); }
        g.burst(m.x, m.y, { n: 10, kind: 'star', colors: [C.yellow, C.white], speed: 420, size: 14, grav: 300 });
        last = null;
        if (g.level === 1) { m.zapT = 0; m.x = home.x; m.y = home.y; }
        else { m.dead = true; g.lose(); }
      }
      return {
        update(dt) {
          zapFlash = Math.max(0, zapFlash - dt * 3);
          if (m.zapT >= 0) { m.zapT += dt; if (m.zapT > 0.4) m.zapT = -1; }
          if (pup) pup.update(dt);
        },
        draw() {
          const c = I.ctx();
          // board: a printed floor plan
          c.fillStyle = tn(0.4, 0); c.fillRect(x0 - 22, y0 - 22, MW + 68, MH + 68);
          c.fillStyle = tn(0, 0); c.fillRect(x0 - 34, y0 - 34, MW + 68, MH + 68);
          c.fillStyle = tn(0, 0.16);
          for (let r = 0; r < rows; r++) for (let cc = 0; cc < cols; cc++) if ((r + cc) % 2) c.fillRect(x0 + cc * cell, y0 + r * cell, cell, cell);
          // the way out: a door with a sign
          const dw = Math.min(70, cell * 0.5), dh = Math.min(96, cell * 0.66), dy = goal.y + cell * 0.46 - dh;
          c.fillStyle = tn(1, 0); c.fillRect(goal.x - dw / 2 - 6, dy - 6, dw + 12, dh + 6);
          if (m.ate) { c.fillStyle = tn(0.5, 0); c.fillRect(goal.x - dw / 2, dy, dw, dh); c.fillStyle = tn(0, 1); c.fillRect(goal.x - dw / 2, dy, dw * 0.3, dh); }
          else { c.fillStyle = tn(0, 1); c.fillRect(goal.x - dw / 2, dy, dw, dh); c.fillStyle = tn(1, 0); c.fillRect(goal.x + dw * 0.22, dy + dh * 0.5, 8, 8); }
          const sy = dy - 18 - Math.sin(g.t * 6) * 3;
          c.fillStyle = tn(1, 0); c.fillRect(goal.x - 44, sy - 30, 88, 34);
          c.font = '28px Anton'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = tn(0, 1); c.fillText('EXIT', goal.x, sy);
          // walls: electric fence, the light ink live inside the dark
          const core = zapFlash > 0 && Math.floor(zapFlash * 20) % 2 ? tn(0, 0) : tn(0, 1);
          for (const s of segs) I.line(s[0], s[1], s[2], s[3], { lw: 26 });
          for (const s of segs) I.line(s[0], s[1], s[2], s[3], { lw: 10, color: core, still: true });
          for (let r = 0; r <= rows; r++) for (let cc = 0; cc <= cols; cc++) I.circle(x0 + cc * cell, y0 + r * cell, 13, tn(0, 0), { lw: 5, still: true });
          // the runaway
          const blink = m.zapT >= 0 && Math.floor(m.zapT * 16) % 2;
          if (!blink && !m.ate) {
            if (pup) {
              g.cast.head(c, pup, m.x, m.y, 66, { flip: facing(g, who, m.face), open: m.dead ? 0.7 : undefined });
            } else I.circle(m.x, m.y, R, tn(0, 1), { lw: 6 });
          }
          if (m.dead) for (let i = 0; i < 3; i++) I.path([m.x - 20 + i * 20, m.y - 40, m.x - 26 + i * 20, m.y - 60 - Math.sin(g.t * 9 + i) * 6, m.x - 18 + i * 20, m.y - 80], { lw: 5, color: tn(1, 0, 0.6) });
        },
        down(x, y) { if (!m.dead && !m.ate) last = { x, y }; },
        move(x, y) {
          if (!last || m.dead || m.ate || m.zapT >= 0) return;
          const dx = x - last.x, dy = y - last.y;
          last = { x, y };
          const d = Math.hypot(dx, dy);
          if (d < 0.5) return;
          const steps = Math.ceil(d / 6);
          for (let i = 0; i < steps; i++) {
            const nx = m.x + dx / steps, ny = m.y + dy / steps;
            if (hits(nx, ny)) { zap(); return; }
            m.x = nx; m.y = ny;
          }
          m.ang = Math.atan2(dy, dx); m.run += d / 400;
          if (Math.abs(dx) > 2) m.face = dx > 0 ? 1 : -1;
          if (g.dist(m.x, m.y, goal.x, goal.y) < 52) {
            m.ate = true; last = null; g.sfx('coin'); g.win();
            if (pup) g.speak(pup, { n: 3, pitch: 1.2 });
            g.burst(goal.x, goal.y, { n: 12, kind: 'star', colors: [C.yellow, C.white], speed: 420, size: 16, grav: 300 });
          }
        },
        up() { last = null; },
        _s: () => ({ m, home, goal, cell, x0, y0, hW, vW, rows, cols })
      };
    }
  });

  // ======================================================================
  // DROP: release the parcel so it lands on the target.
  // ======================================================================
  OJ.def({
    id: 'drop', verb: 'Drop', hint: 'tap', inks: ['blue', 'orange'], bg: tn(0, 0.22), dur: 4.5, thumbT: 0,
    make(g) {
      const PY = 300, GRAV = 1500, GROUND = 1080;
      const kind = g.pick(['house', 'boat', 'mat']);
      const carrier = g.pick(['plane', 'bird']);
      const v = [300, 350, 400][g.level - 1];
      const landY = kind === 'house' ? 800 : kind === 'boat' ? 985 : 1052;
      const halfW = (kind === 'house' ? 58 : kind === 'boat' ? 100 : 86) * [1, 0.92, 0.85][g.level - 1];
      const tf = Math.sqrt(2 * (landY - (PY + 78)) / GRAV);
      const hi = kind === 'mat' ? 560 : 600, lo = Math.min(hi - 20, Math.max(260, 170 + v * tf));
      const base = g.rand(lo, hi);
      const tr = g.rand(1.3, 1.85);
      const x0 = base - v * tf - v * tr;
      const moving = g.level === 3;
      const tx = () => moving ? base + Math.sin(g.t * 1.6) * 55 : base;
      const p = { held: true, x: 0, y: PY + 78, vx: 0, vy: 0, state: 'held', t: 0, rx: 0, ry: 0, rot: 0 };
      let px = x0;
      const pilot = castId(g, true);
      if (g.thumb) { px = base - 60; p.held = false; p.state = 'fall'; p.x = base - 30; p.y = 600; p.rot = 0.3; }
      return {
        update(dt) {
          px += v * dt;
          if (p.state === 'held') { p.x = px; p.y = PY + 78; return; }
          p.t += dt;
          if (p.state === 'fall') {
            const py = p.y;
            p.vy += GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 2;
            const t = tx();
            if (py < landY && p.y >= landY && !g.done) {
              if (Math.abs(p.x - t) < halfW) {
                p.state = 'land'; p.y = landY; p.rx = p.x - t; p.rot = 0; p.t = 0;
                g.sfx(kind === 'house' ? 'pop' : 'thud'); g.win();
                g.burst(t, landY - 20, { n: 12, kind: 'star', colors: [C.yellow, C.white], speed: 420, size: 16, grav: 400 });
                if (kind === 'house') g.burst(t, landY - 30, { n: 8, kind: 'puff', color: C.white, speed: 160, size: 22, grav: -200, life: 0.9 });
              }
            }
            const floor = kind === 'boat' ? 1015 : GROUND;
            if (p.state === 'fall' && p.y >= floor - 20) {
              p.state = 'miss'; p.y = floor - 20; p.t = 0;
              if (kind === 'boat') { g.sfx('splash'); g.burst(p.x, floor, { n: 14, kind: 'drop', color: C.sky, speed: 520, size: 10, angle: -Math.PI / 2, spread: 0.9 }); }
              else { g.sfx('crash'); g.burst(p.x, floor - 20, { n: 10, kind: 'shard', color: '#d79a5b', speed: 500, size: 14 }); }
              g.shake(10); g.lose();
            }
          }
        },
        draw() {
          const c = I.ctx(), v2 = g.view;
          cloud(140 + Math.sin(g.t * 0.3) * 10, 520, 1); cloud(560, 640, 0.8);
          I.circle(610, 190, 60, tn(0, 1), { lw: 6 });
          const t = tx();
          if (kind === 'boat') {
            c.fillStyle = tn(0.38, 0); c.fillRect(v2.x - 10, 1010, v2.w + 20, v2.y + v2.h - 1010);
            I.line(v2.x - 10, 1010, v2.x + v2.w + 10, 1010, { lw: 7 });
            for (let i = 0; i < 12; i++) { const wx = v2.x + ((i * 120 + g.t * 40) % (v2.w + 120)); I.arc(wx, 1060 + (i % 3) * 40, 22, Math.PI * 1.1, Math.PI * 1.9, { lw: 5, color: tn(0, 0) }); }
            const bob = Math.sin(g.t * 4) * 5;
            c.save(); c.translate(t, bob);
            I.line(-10, 985, -10, 840, { lw: 8 });
            I.poly([-4, 850, 70, 950, -4, 950], tn(0, 0), { lw: 6 });
            I.poly([-130, 985, 130, 985, 100, 1040, -100, 1040], tn(0, 1), { lw: 8 });
            I.rect(-130, 978, 260, 14, tn(1, 0), { r: 6, lw: 6 });
            I.circle(-60, 1012, 10, tn(0, 0), { lw: 4 }); I.circle(40, 1012, 10, tn(0, 0), { lw: 4 });
            if (p.state === 'land') { parcel(p.rx, landY - 32, 0); }
            c.restore();
          } else {
            grass(g, GROUND, tn(0, 0.55));
            if (kind === 'house') {
              I.rect(t - 230, 900, 320, 180, tn(0, 0.35), { lw: 8 });
              I.rect(t - 170, 960, 80, 120, tn(1, 0), { r: 8, lw: 7 });
              I.rect(t - 50, 950, 90, 70, tn(0, 0), { lw: 7 });
              I.line(t - 5, 950, t - 5, 1020, { lw: 5 });
              I.rect(t - 50, 790, 100, 140, tn(0.55, 0), { lw: 7 });
              I.poly([t - 270, 910, t - 70, 740, t + 130, 910], tn(0, 1), { lw: 8 });
              I.rect(t - 62, 784, 124, 28, tn(1, 0), { r: 6, lw: 7 });
              I.ellipse(t, 790, 44, 8, tn(0, 0), { lw: 4 });
            } else {
              I.rect(t - 140, 760, 280, 300, tn(0, 0), { lw: 8 });
              for (let yy = 790; yy < 1050; yy += 36) I.line(t - 136, yy, t + 136, yy, { lw: 3, color: tn(0, 0.45), still: true });
              I.rect(t - 70, 830, 140, 222, tn(1, 0), { r: 10, lw: 8 });
              I.circle(t + 44, 950, 9, tn(0, 1), { lw: 4 });
              I.poly([t - halfW, 1046, t + halfW, 1046, t + halfW + 14, 1074, t - halfW - 14, 1074], tn(0, 1), { lw: 6 });
              I.poly([t - halfW + 18, 1052, t + halfW - 18, 1052, t + halfW - 8, 1068, t - halfW + 8, 1068], tn(0, 0), { lw: 0 });
              if (p.state === 'land') { I.rect(t - 70, 830, 60, 222, tn(0.45, 0), { lw: 0 }); }
            }
            if (p.state === 'land' && kind === 'mat') parcel(t + p.rx, landY - 30, 0);
          }
          // target arrow bobbing
          if (p.state !== 'land') {
            const ay = (kind === 'house' ? 700 : kind === 'boat' ? 800 : 720) + Math.sin(g.t * 8) * 10;
            I.poly([t, ay + 40, t - 26, ay, t - 10, ay, t - 10, ay - 30, t + 10, ay - 30, t + 10, ay, t + 26, ay], tn(1, 0), { lw: 6 });
          }
          // carrier
          if (px > -220 && px < 980) {
            c.save(); c.translate(px, PY);
            if (carrier === 'plane') {
              I.poly([-150, -40, -120, -90, -100, -90, -90, -20], tn(0, 1), { lw: 6 });
              if (pilot) g.cast.head(c, pilot, 40, -70, 64, { flip: facing(g, pilot, 1) });
              I.ellipse(0, 0, 130, 44, tn(0, 0), { lw: 8 });
              I.ellipse(-10, 14, 70, 16, tn(0, 1), { lw: 6 });
              I.rect(126, -12, 16, 24, tn(1, 0), { r: 6, lw: 5 });
              const sp = Math.abs(Math.sin(g.t * 50));
              I.ellipse(146, 0, 8, 56 * sp + 8, tn(0.5, 0, 0.6), { lw: 4 });
            } else {
              const fl = Math.sin(g.t * 16);
              I.ellipse(-20, -30 - fl * 30, 70, 22, tn(1, 0), { lw: 6, rot: -0.3 - fl * 0.4 });
              I.ellipse(0, 0, 80, 46, tn(0, 1), { lw: 8 });
              I.poly([-70, -10, -130, -30, -120, 10], tn(1, 0), { lw: 6 });
              I.circle(80, -28, 34, tn(0, 1), { lw: 7 });
              I.poly([104, -30, 160, -16, 104, -10], tn(1, 0), { lw: 6 });
            }
            c.restore();
            if (p.state === 'held') { I.line(px, PY + 20, px, PY + 52, { lw: 5 }); parcel(px, PY + 78, 0); }
          }
          if (p.state === 'fall' || p.state === 'miss') {
            if (p.state === 'miss' && kind === 'boat') { if (p.t < 0.2) parcel(p.x, p.y + p.t * 200, p.rot); }
            else parcel(p.x, p.y, p.state === 'miss' ? 0.3 : p.rot);
          }
          function parcel(x, y, rot) {
            c.save(); c.translate(x, y); c.rotate(rot);
            I.rect(-34, -30, 68, 60, tn(0, 0), { r: 4, lw: 7 });
            I.line(0, -30, 0, 30, { lw: 7, color: tn(1, 0) }); I.line(-34, 0, 34, 0, { lw: 7, color: tn(1, 0) });
            I.circle(0, -34, 9, tn(0, 1), { lw: 4 });
            c.restore();
          }
        },
        down() {
          if (p.state !== 'held' || g.done) return;
          p.state = 'fall'; p.vx = v; p.vy = 0; p.x = px; p.y = PY + 78;
          g.sfx('whoosh');
        },
        _s: () => ({ p, px, base, kind, landY, tf, v })
      };
    }
  });

  // ======================================================================
  // REEL IN: wait for the real bite, then tap.
  // ======================================================================
  OJ.def({
    id: 'hook', verb: 'Reel in', hint: 'tap', inks: ['teal', 'orange'], bg: tn(0, 0.28), dur: 5, thumbT: 2.0,
    make(g) {
      const WY = 760;
      const BX = g.rand(450, 560);
      const win = [0.62, 0.5, 0.4][g.level - 1];
      const nibs = [];
      let tt = g.rand(1.05, 1.35);
      for (let i = 0; i < g.level; i++) { nibs.push(tt); tt += g.rand(0.55, 0.85); }
      const bite = Math.min(tt + g.rand(0.05, 0.35), g.dur - win - 0.25);
      let st = 'wait', at = 0;
      // the angler: a coworker on the pier
      const who = castId(g, true), pup = who ? g.cast.puppet(who) : null;
      const fish = { x: BX, y: WY, vx: 0, vy: 0, rot: 0 };
      if (g.thumb) { st = 'bitethumb'; }
      function dipNow() {
        if (st === 'caught' || st === 'early') return 0;
        if (st === 'bite' || st === 'bitethumb') return 46 + Math.sin(g.t * 40) * 4;
        for (const n of nibs) { const k = g.t - n; if (k >= 0 && k < 0.32) return Math.sin(k / 0.32 * Math.PI * 2) * 12 + 6 * Math.sin(k * 60); }
        return Math.sin(g.t * 3) * 3;
      }
      const nibPlayed = nibs.map(() => false);
      return {
        update(dt) {
          nibs.forEach((n, i) => { if (!nibPlayed[i] && g.t >= n && st === 'wait') { nibPlayed[i] = true; g.sfx('blop'); } });
          if (pup) pup.update(dt);
          if (st === 'wait' && g.t >= bite) { st = 'bite'; at = g.t; g.sfx('splash'); g.shake(6); if (pup) pup.kick(6); g.burst(BX, WY, { n: 14, kind: 'drop', color: C.white, speed: 520, size: 9, angle: -Math.PI / 2, spread: 0.9 }); }
          if (st === 'bite' && g.t - at > win && !g.done) { st = 'escaped'; at = g.t; g.sfx('blop'); g.lose(); if (pup) g.speak(pup, { n: 2, pitch: 0.8 }); }
          if (st === 'caught') {
            fish.vy += 2400 * dt; fish.x += fish.vx * dt; fish.y += fish.vy * dt; fish.rot += dt * 8;
            if (fish.y > 640 && fish.vy > 0 && fish.x < 300) { fish.y = 640; fish.vy = -fish.vy * 0.4; fish.vx *= 0.5; }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          I.circle(560, 330, 90, tn(0, 1), { lw: 6 });
          I.ellipse(620, WY, 160, 50, tn(0.4, 0), { lw: 6 });
          c.fillStyle = tn(0.4, 0); c.fillRect(v.x - 10, WY, v.w + 20, v.y + v.h - WY + 10);
          I.line(v.x - 10, WY, v.x + v.w + 10, WY, { lw: 7 });
          for (let i = 0; i < 16; i++) {
            const wx = v.x + ((i * 97 + g.t * 30 * (i % 2 ? 1 : -1)) % (v.w + 100) + v.w + 100) % (v.w + 100) - 50, wy = WY + 70 + (i % 5) * 80;
            I.arc(wx, wy, 24, Math.PI * 1.15, Math.PI * 1.85, { lw: 5, color: tn(0, 0) });
          }
          // fish shadow under the bobber during bites
          const dip = dipNow();
          if (st === 'bite' || st === 'escaped' || st === 'bitethumb' || (dip > 8 && st === 'wait')) {
            const ex = st === 'escaped' ? (g.t - at) * 500 : 0;
            I.ellipse(BX + 20 + ex, WY + 90, 70, 24, tn(1, 0, 0.6), { lw: 0 });
          }
          // pier
          for (let x = 40; x < 280; x += 90) I.rect(x, 720, 26, 200, tn(1, 0), { lw: 6 });
          I.rect(v.x - 20, 680, 300 - v.x, 40, tn(0, 1), { lw: 7 });
          // the angler
          const gx = 150, gy = 684;
          let hand = { x: gx + 40, y: gy - 150 };
          if (pup) {
            const a = g.cast.draw(c, pup, gx, gy, 330, { flip: facing(g, who, 1), shadow: false, tilt: st === 'caught' || st === 'early' ? -0.08 : 0 });
            if (a) hand = { x: a.chest.x + 34, y: a.chest.y + 20 };
          } else I.ellipse(gx, gy - 70, 62, 70, tn(0, 1), { lw: 7 });
          // rod and line
          const yank = st === 'caught' || st === 'early' ? 1 : 0;
          const tipX = yank ? 330 : 420, tipY = yank ? 300 : 430;
          const by = WY - 8 + dip;
          I.path([hand.x, hand.y, (hand.x + tipX) / 2 + 10, (hand.y + tipY) / 2 - 20 - (st === 'bite' ? -30 : 0), tipX, tipY], { lw: 9, color: tn(1, 0) });
          I.circle(hand.x, hand.y, 14, tn(0, 0), { lw: 5 });
          if (st === 'caught') {
            I.line(tipX, tipY, fish.x, fish.y - 30, { lw: 3 });
            c.save(); c.translate(fish.x, fish.y); c.rotate(Math.sin(fish.rot) * 0.5);
            I.poly([-50, 0, -14, -30, 34, -18, 52, 0, 34, 18, -14, 30], tn(0, 1), { lw: 6, smooth: true });
            I.poly([46, 0, 84, -28, 76, 0, 84, 28], tn(0, 1), { lw: 6 });
            I.arc(-8, 0, 26, -1, 1, { lw: 5 });
            c.restore();
          } else if (st === 'early') {
            const k = Math.min(1, (g.t - at) * 4);
            const hx = g.lerp(BX, 360, k), hy = g.lerp(WY, 360, k);
            I.line(tipX, tipY, hx, hy, { lw: 3 });
            I.arc(hx, hy + 12, 12, 0, Math.PI, { lw: 6, color: tn(1, 0) });
            I.ellipse(BX + 60 + (g.t - at) * 300, WY + 90, 60, 20, tn(1, 0, 0.5), { lw: 0 });
          } else {
            I.path([tipX, tipY, (tipX + BX) / 2, (tipY + by) / 2 + 40, BX, by - 22], { lw: 3, color: C.ink });
            c.save(); c.beginPath(); c.rect(BX - 60, by - 80, 120, WY - by + 80 + (st === 'bite' ? 0 : 6)); c.clip();
            I.circle(BX, by, 20, tn(0, 0), { lw: 6 });
            c.save(); c.beginPath(); c.rect(BX - 30, by - 30, 60, 30); c.clip(); I.circle(BX, by, 20, tn(0, 1), { lw: 6 }); c.restore();
            I.line(BX, by - 20, BX, by - 34, { lw: 5 });
            c.restore();
            if (dip > 6) I.ellipse(BX, WY, 30 + dip, 8, null, { lw: 4, stroke: tn(0, 0) });
          }
          if (st === 'bite' || st === 'bitethumb') {
            const s = 1 + Math.max(0, 0.3 - (g.t - at) * 2);
            I.text('!', 330, 250, 130 * s, tn(0, 1), { lw: 16, shade: false });
          }
          if (st === 'escaped') I.text('?', 330, 260, 100, tn(0, 0), { lw: 14, shade: false });
        },
        down() {
          if (g.done || g.t < 0.85) return;
          if (st === 'bite') {
            st = 'caught'; at = g.t;
            fish.x = BX; fish.y = WY; fish.vx = (200 - BX) / 0.9; fish.vy = -1250;
            g.sfx('splash'); g.sfx('coin', 0.15); g.win();
            if (pup) { pup.kick(6); g.speak(pup, { n: 3, pitch: 1.2 }); }
            g.burst(BX, WY, { n: 16, kind: 'drop', color: C.white, speed: 600, size: 10, angle: -Math.PI / 2, spread: 0.8 });
          } else if (st === 'wait') {
            st = 'early'; at = g.t; g.sfx('swish'); g.lose();
            if (pup) g.speak(pup, { n: 2, pitch: 0.85 });
          }
        },
        _s: () => ({ st, nibs, bite, win })
      };
    }
  });

  // ======================================================================
  // SORT: drag each thing into the bin that shows it.
  // ======================================================================
  OJ.def({
    id: 'sort', verb: 'Sort', hint: 'drag', inks: ['blue', 'pink'], bg: tn(0, 0.2), dur: 5, thumbT: 1.0,
    make(g) {
      const theme = g.pick(['sea', 'socks', 'fruit']);
      // the two kinds differ by ink (dark, light) and by shape or pattern, never by hue
      const pair = g.chance(0.5) ? [tn(1, 0), tn(0, 1)] : [tn(0, 1), tn(1, 0)];
      const n = [3, 4, 5][g.level - 1];
      const seq = [];
      for (let i = 0; i < n; i++) seq.push(g.chance(0.5) ? 0 : 1);
      if (seq.every(s => s === seq[0])) seq[g.randi(0, n - 1)] = 1 - seq[0];
      const swap = g.chance(0.5);
      const binX = swap ? [530, 190] : [190, 530]; // binX[type]
      const BY = 1000, HOME = { x: 360, y: 560 };
      let idx = 0, done = 0, grab = null, wrongBin = -1, wrongT = 0;
      const bounce = [0, 0];
      const it = { x: HOME.x, y: 120, vx: 0, vy: 0, held: false, state: 'in', t: 0, junk: g.randi(0, 2) };
      const flying = [];
      function drawItem(type, x, y, s, junk) {
        const c = I.ctx(); c.save(); c.translate(x, y); c.scale(s, s);
        if (theme === 'sea') {
          if (type === 0) {
            I.poly([-62, 0, -18, -36, 36, -24, 56, 0, 36, 24, -18, 36], tn(0, 1), { lw: 7, smooth: true });
            I.poly([50, 0, 90, -32, 80, 0, 90, 32], tn(0, 1), { lw: 6 });
            I.arc(-26, 0, 22, -1, 1, { lw: 5 });
          } else if (junk === 0) {
            I.rect(-20, -60, 46, 80, tn(1, 0), { r: 8, lw: 7 });
            I.rect(-56, 0, 100, 40, tn(1, 0), { r: 16, lw: 7 });
            I.rect(-60, 30, 108, 14, tn(0, 0), { r: 6, lw: 5 });
          } else if (junk === 1) {
            I.rect(-36, -50, 72, 100, tn(0.45, 0), { r: 8, lw: 7 });
            I.rect(-36, -20, 72, 40, tn(1, 0), { lw: 5 });
            I.ellipse(0, -50, 36, 9, tn(0, 0), { lw: 5 });
          } else {
            I.circle(0, 0, 54, tn(1, 0), { lw: 7 }); I.circle(0, 0, 24, tn(0, 0), { lw: 6 });
          }
        } else if (theme === 'socks') {
          const col = pair[type];
          I.poly([-26, -64, 22, -64, 22, 20, 52, 34, 54, 62, -6, 62, -26, 30], col, { lw: 7, smooth: false });
          I.rect(-30, -70, 56, 22, tn(0, 0), { r: 6, lw: 6 });
          // the light ones are striped, the dark ones plain
          if (col === tn(0, 1)) for (const yy of [-30, -6, 18]) I.line(-24, yy, 20, yy, { lw: 9, color: tn(1, 0), still: true });
          else I.line(-24, -10, 20, -10, { lw: 8, color: tn(0, 0) });
        } else {
          if (type === 0) {
            I.circle(0, 6, 54, pair[0], { lw: 7 });
            I.line(0, -40, 6, -64, { lw: 7 });
            I.ellipse(22, -56, 20, 10, pair[1], { lw: 5, rot: -0.4 });
            I.ellipse(-18, -12, 12, 18, tn(0, 0), { lw: 0, rot: 0.4 });
          } else {
            I.path([-60, -20, -30, 36, 20, 44, 60, 0], { lw: 44, color: C.ink });
            I.path([-60, -20, -30, 36, 20, 44, 60, 0], { lw: 30, color: pair[1], still: true });
            I.line(-62, -24, -56, -38, { lw: 10 });
          }
        }
        c.restore();
      }
      function drawBin(type, x) {
        const c = I.ctx(), b = bounce[type], sh = wrongBin === type ? Math.sin(wrongT * 60) * 8 * Math.max(0, 1 - wrongT * 2) : 0;
        c.save(); c.translate(x + sh, BY); c.scale(1 + b * 0.08, 1 - b * 0.08);
        if (theme === 'sea') {
          if (type === 0) {
            I.arc(0, -90, 130, Math.PI * 1.08, Math.PI * 1.92, { lw: 8 });
            I.poly([-140, -90, 140, -90, 110, 120, -110, 120], tn(0, 0), { lw: 8 });
            for (let i = 0; i < 3; i++) I.line(-128 + i * 4, -40 + i * 50, 128 - i * 4, -40 + i * 50, { lw: 4, color: tn(0, 0.6), still: true });
            I.ellipse(0, -90, 140, 22, tn(1, 0), { lw: 7 });
            drawItem(0, 0, 20, 0.7, 0);
          } else {
            I.poly([-130, -80, 130, -80, 110, 120, -110, 120], tn(0.3, 0), { lw: 8 });
            for (let i = -2; i <= 2; i++) I.line(i * 44, -50, i * 38, 100, { lw: 5, color: tn(1, 0), still: true });
            I.rect(-150, -110, 300, 34, tn(1, 0), { r: 10, lw: 8, rot: wrongBin === type ? -0.1 : 0 });
            I.rect(-30, -130, 60, 22, tn(1, 0), { r: 8, lw: 6 });
          }
        } else {
          const crate = theme === 'fruit';
          I.rect(-140, -80, 280, 200, tn(0.22, 0), { r: crate ? 6 : 26, lw: 8 });
          if (crate) { I.line(-140, -10, 140, -10, { lw: 5 }); I.line(-140, 50, 140, 50, { lw: 5 }); }
          else for (let i = -3; i <= 3; i++) I.line(i * 40, -76, i * 40, 116, { lw: 4, color: tn(0.5, 0), still: true });
          I.ellipse(0, -80, 140, 20, tn(1, 0), { lw: 7 });
          I.circle(0, 30, 62, tn(0, 0), { lw: 6 });
          drawItem(type, 0, 30, 0.6, 0);
        }
        c.restore();
      }
      function spawn() {
        it.x = HOME.x; it.y = 120; it.vx = 0; it.vy = 0; it.state = 'in'; it.held = false; it.junk = g.randi(0, 2);
      }
      return {
        update(dt) {
          for (let k = 0; k < 2; k++) bounce[k] = Math.max(0, bounce[k] - dt * 4);
          if (wrongBin >= 0) wrongT += dt;
          for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.t += dt; if (f.t > 0.25) flying.splice(i, 1); }
          if (it.state === 'in' || (it.state === 'idle' && !it.held)) {
            it.vy += (HOME.y - it.y) * 90 * dt; it.vx += (HOME.x - it.x) * 90 * dt;
            it.vx *= Math.pow(0.004, dt); it.vy *= Math.pow(0.004, dt);
            it.x += it.vx * dt; it.y += it.vy * dt;
            if (it.state === 'in' && Math.abs(it.y - HOME.y) < 20) it.state = 'idle';
          }
          if (it.state === 'bad') { it.vy += 1800 * dt; it.x += it.vx * dt; it.y += it.vy * dt; if (it.y > 1120) { it.y = 1120; it.vy *= -0.4; it.vx *= 0.6; } }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = tn(0.3, 0); c.fillRect(v.x - 10, 1120, v.w + 20, v.y + v.h - 1120);
          I.line(v.x - 10, 1120, v.x + v.w + 10, 1120, { lw: 8 });
          // chute
          I.rect(290, v.y - 40, 140, 240 - v.y, tn(0, 0), { lw: 8 });
          I.rect(270, 170, 180, 40, tn(1, 0), { r: 4, lw: 8 });
          // count lights
          for (let i = 0; i < n; i++) I.circle(360 + (i - (n - 1) / 2) * 50, 290, 15, i < done ? tn(1, 0) : tn(0, 0), { lw: 5 });
          drawBin(0, binX[0]); drawBin(1, binX[1]);
          for (const f of flying) { const k = f.t / 0.25; drawItem(f.type, g.lerp(f.x, binX[f.type], k), g.lerp(f.y, BY - 70, k), 1 - k * 0.6, f.junk); }
          if (idx < n && it.state !== 'gone') {
            if (it.held) I.shadow(it.x, it.y + 100, 50, 0.15);
            drawItem(seq[idx], it.x, it.y, it.held ? 1.45 : 1.3, it.junk);
            if (it.state === 'bad') for (const [lw, col] of [[24, tn(0, 0)], [12, tn(1, 0)]]) { I.line(it.x - 30, it.y - 30, it.x + 30, it.y + 30, { lw, color: col, still: true }); I.line(it.x + 30, it.y - 30, it.x - 30, it.y + 30, { lw, color: col, still: true }); }
          }
        },
        down(x, y) {
          if (idx >= n || it.state === 'bad' || g.done) return;
          if (g.dist(x, y, it.x, it.y) < 150) { it.held = true; it.state = 'idle'; grab = { dx: it.x - x, dy: it.y - y }; g.sfx('tap'); }
        },
        move(x, y) { if (it.held && grab) { it.x = x + grab.dx * 0.5; it.y = y + grab.dy * 0.5; } },
        up() {
          if (!it.held) return;
          it.held = false; grab = null;
          const ty = seq[idx];
          let bin = -1;
          for (let k = 0; k < 2; k++) if (Math.abs(it.x - binX[k]) < 165 && it.y > 760) bin = k;
          if (bin < 0) { it.vx = 0; it.vy = 0; g.sfx('boing'); return; }
          if (bin === ty) {
            flying.push({ type: ty, x: it.x, y: it.y, t: 0, junk: it.junk });
            bounce[bin] = 1; done++; idx++;
            g.sfx('coin');
            if (idx >= n) { it.state = 'gone'; g.win(); g.burst(360, 700, { n: 18, kind: 'confetti', colors: [C.yellow, C.pink, C.sky, C.green], speed: 700, size: 16, life: 1 }); }
            else spawn();
          } else {
            wrongBin = bin; wrongT = 0; it.state = 'bad'; it.vx = (360 - it.x) * 1.5; it.vy = -900;
            g.sfx('buzz'); g.shake(10); g.lose();
          }
        },
        _s: () => ({ it, seq, binX, idx })
      };
    }
  });

  // ======================================================================
  // SCORE: tap where to shoot, away from the keeper.
  // ======================================================================
  OJ.def({
    id: 'kick', verb: 'Score', hint: 'tap', inks: ['green', 'pink'], bg: tn(0, 0.3), dur: 4, thumbT: 1.0,
    make(g) {
      const GL = 110, GR = 610, GT = 380, GB = 740;
      const ws = [2.1, 2.7, 3.3][g.level - 1], ph = g.rand(TAU);
      const delay = [0.2, 0.15, 0.12][g.level - 1], sp = [500, 560, 620][g.level - 1];
      const k = { x: 360, lean: 0, happy: 0 };
      let shot = null, res = null, resT = 0;
      // the keeper and the crowd are all staff
      const keeper = castId(g, false), kp = keeper ? g.cast.puppet(keeper) : null;
      const fans = g.shuffle(g.cast.ids({}));
      const crowd = [];
      for (let row = 0; row < 2; row++) for (let i = 0; i < 16; i++) {
        crowd.push({ id: fans.length ? fans[(i * 2 + row * 5) % fans.length] : null, x: -280 + i * 88 + row * 44 + g.rand(-10, 10), y: row ? 318 : 248, p: g.rand(TAU), flip: g.chance(0.5) });
      }
      const FT = 0.42;
      return {
        update(dt) {
          if (kp) kp.update(dt);
          if (!shot) { k.x = 360 + Math.sin(g.t * ws + ph) * 175; return; }
          shot.t += dt;
          if (shot.t > delay && !res) {
            const d = shot.tx - k.x, mv = Math.min(Math.abs(d), sp * dt);
            k.x += Math.sign(d) * mv; k.lean = g.lerp(k.lean, Math.sign(d) * 1.1, Math.min(1, dt * 12));
          }
          if (shot.t >= FT && !res && !g.done) {
            resT = g.t;
            if (shot.wide) { res = 'wide'; g.sfx('whap'); g.lose(); if (kp) kp.kick(-4); }
            else if (Math.abs(k.x - shot.tx) < 86) { res = 'saved'; g.sfx('thud'); g.shake(8); g.lose(); if (kp) g.speak(kp, { n: 3, pitch: 1.2 }); }
            else {
              res = 'goal'; g.sfx('swish'); g.sfx('ding', 0.05); g.shake(6); g.win();
              if (kp) kp.kick(-8);
              g.burst(shot.tx, shot.ty, { n: 22, kind: 'confetti', colors: [C.yellow, C.white, C.red, C.sky], speed: 700, size: 16, life: 1.1 });
            }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // stands and crowd
          c.fillStyle = tn(0, 0); c.fillRect(v.x - 10, v.y - 10, v.w + 20, 130 - v.y);
          c.fillStyle = tn(0.3, 0); c.fillRect(v.x - 10, 120, v.w + 20, 230);
          for (const p of crowd) {
            if (p.x < v.x - 60 || p.x > v.x + v.w + 60) continue;
            const j = res === 'goal' ? Math.abs(Math.sin(g.t * 14 + p.p)) * 22 : Math.sin(g.t * 3 + p.p) * 2;
            if (p.id) g.cast.head(c, p.id, p.x, p.y - j, 76, { flip: p.flip, nod: res === 'goal' ? Math.sin(g.t * 12 + p.p) * 0.2 : 0, open: res === 'goal' ? 0.6 : 0 });
            else I.circle(p.x, p.y - j, 16, tn(0, 1), { lw: 4, still: true });
          }
          I.line(v.x - 10, 120, v.x + v.w + 10, 120, { lw: 7 });
          I.rect(v.x - 10, 330, v.w + 20, 40, tn(0, 1), { lw: 7 });
          // pitch stripes
          c.fillStyle = tn(0, 0.3); c.fillRect(v.x - 10, 370, v.w + 20, v.y + v.h - 370);
          c.fillStyle = tn(0, 0.48);
          for (let y = 420; y < v.y + v.h; y += 160) c.fillRect(v.x - 10, y, v.w + 20, 80);
          I.line(v.x - 10, 370, v.x + v.w + 10, 370, { lw: 7 });
          // net
          c.fillStyle = tn(0, 0); c.fillRect(GL, GT, GR - GL, GB - GT);
          c.strokeStyle = tn(0.4, 0); c.lineWidth = 3;
          for (let x = GL + 25; x < GR; x += 25) { c.beginPath(); c.moveTo(x, GT); c.lineTo(x, GB); c.stroke(); }
          for (let y = GT + 25; y < GB; y += 25) { c.beginPath(); c.moveTo(GL, y); c.lineTo(GR, y); c.stroke(); }
          I.line(GL - 40, GB, GR + 40, GB, { lw: 6, color: C.white });
          // keeper: dives by tipping over from the feet
          const kx = k.x, ky = GB;
          const tilt = shot ? k.lean * (res === 'saved' ? 0.6 : 0.95) : Math.sin(g.t * 8) * 0.05;
          if (kp) g.cast.draw(c, kp, kx, ky + 4, 300, { tilt, squash: shot ? 0.04 : Math.max(0, Math.sin(g.t * 8)) * 0.03, flip: facing(g, keeper, shot && shot.tx < kx ? -1 : 1), shadow: true });
          else I.rect(kx - 60, ky - 170, 120, 150, tn(0, 1), { r: 46, lw: 8 });
          // posts
          I.line(GL, GB + 6, GL, GT, { lw: 24 }); I.line(GR, GB + 6, GR, GT, { lw: 24 }); I.line(GL - 10, GT, GR + 10, GT, { lw: 24 });
          I.line(GL, GB, GL, GT, { lw: 12, color: C.white, still: true }); I.line(GR, GB, GR, GT, { lw: 12, color: C.white, still: true }); I.line(GL - 4, GT, GR + 4, GT, { lw: 12, color: C.white, still: true });
          // penalty spot
          I.ellipse(360, 1080, 40, 10, C.white, { lw: 0 });
          // ball
          let bx = 360, by = 1040, bs = 1;
          if (shot) {
            const kk = Math.min(1, shot.t / FT), e = 1 - Math.pow(1 - kk, 2);
            bx = g.lerp(360, shot.tx, e); by = g.lerp(1040, shot.ty, e) - Math.sin(kk * Math.PI) * 60; bs = g.lerp(1, 0.5, e);
            if (res === 'saved') { const q = g.t - resT; bx = shot.tx + q * 300 * Math.sign(360 - shot.tx || 1); by = shot.ty + q * 900 - 200 * Math.sin(Math.min(1, q * 3) * Math.PI); bs = 0.5 + q * 0.3; }
            if (res === 'goal') { by = shot.ty + Math.min(1, (g.t - resT) * 3) * (GB - 30 - shot.ty); }
            if (res === 'wide') { const q = g.t - resT; bx = shot.tx + (shot.tx - 360) * q; by = shot.ty - q * 200; }
          }
          c.save(); c.translate(bx, by); c.scale(bs, bs); c.rotate(shot ? shot.t * 14 : 0);
          I.shadow(0, 60, 50, 0.15);
          I.circle(0, 0, 54, C.white, { lw: 7 });
          I.poly([-14, -18, 14, -18, 22, 6, 0, 22, -22, 6], C.ink, { lw: 0 });
          I.circle(-38, 22, 10, C.ink, { lw: 0 }); I.circle(38, 22, 10, C.ink, { lw: 0 }); I.circle(0, -46, 9, C.ink, { lw: 0 });
          c.restore();
        },
        down(x, y) {
          if (shot || g.done) return;
          let tx = x, ty = y, wide = false;
          const M = 70;
          if (x < GL - M || x > GR + M || y < GT - M || y > GB + 60) wide = true;
          else { tx = g.clamp(x, GL + 42, GR - 42); ty = g.clamp(y, GT + 50, GB - 50); }
          shot = { tx, ty, t: 0, wide };
          g.sfx('thud');
        },
        _s: () => ({ k, shot, res })
      };
    }
  });

  // ======================================================================
  // SHOOT: launch the ball so it drops through the moving hoop.
  // ======================================================================
  OJ.def({
    id: 'hoop', verb: 'Shoot', hint: 'tap', inks: ['purple', 'orange'], bg: tn(0, 0.34), dur: 4.5, thumbT: 0,
    make(g) {
      const RY = 430, rimHalf = [100, 86, 72][g.level - 1], ws = [1.6, 2.0, 2.5][g.level - 1], ph = g.rand(TAU), amp = 200;
      const GR = 3600, V0 = Math.sqrt(2 * GR * 740), BR = 42;
      const b = { x: 360, y: 1040, vx: 0, vy: 0, st: 'ready', rot: 0, sw: 0 };
      const hx = () => 360 + Math.sin(g.t * ws + ph) * amp;
      const ballCol = tn(0, 1);
      let hoopX = hx();
      if (g.thumb) { b.st = 'fly'; b.x = hoopX + 10; b.y = 330; }
      return {
        update(dt) {
          hoopX = hx();
          b.sw = Math.max(0, b.sw - dt * 3);
          if (b.st === 'ready') return;
          const py = b.y;
          b.vy += GR * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += dt * 6;
          if (b.st === 'fly' && b.vy > 0 && py < RY && b.y >= RY && !g.done) {
            const dx = b.x - hoopX;
            if (Math.abs(dx) < rimHalf - 8) { b.st = 'in'; b.sw = 1; b.vx = (hoopX - b.x) * 2; g.sfx('swish'); g.win(); g.burst(hoopX, RY + 60, { n: 14, kind: 'star', colors: [C.yellow, C.white], speed: 420, size: 16, grav: 400 }); }
            else if (Math.abs(dx) < rimHalf + BR) { b.st = 'clank'; b.vy = -900; b.vx = Math.sign(dx || 1) * 420; g.sfx('click'); g.sfx('thud'); g.shake(6); g.lose(); }
            else { b.st = 'miss'; g.lose(); g.sfx('whap'); }
          }
          if (b.y > 1080 && b.vy > 0) { b.y = 1080; b.vy = -b.vy * 0.45; b.vx *= 0.7; if (Math.abs(b.vy) > 200) g.sfx('thud'); }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // gym wall and floor
          c.fillStyle = tn(0, 0.2);
          for (let y = Math.floor(v.y / 70) * 70; y < 1120; y += 70) for (let x = Math.floor(v.x / 140) * 140 + ((((y / 70) % 2) + 2) % 2) * 70; x < v.x + v.w; x += 140) c.fillRect(x + 4, y + 4, 132, 62);
          c.fillStyle = tn(0.25, 0); c.fillRect(v.x - 10, 1120, v.w + 20, v.y + v.h - 1120);
          c.strokeStyle = tn(0.55, 0); c.lineWidth = 4;
          for (let x = Math.floor(v.x / 60) * 60; x < v.x + v.w; x += 60) { c.beginPath(); c.moveTo(x, 1120); c.lineTo(x, v.y + v.h); c.stroke(); }
          I.line(v.x - 10, 1120, v.x + v.w + 10, 1120, { lw: 8 });
          I.ellipse(360, 1180, 260, 40, null, { lw: 6, stroke: C.white });
          // track the hoop rides on
          I.line(120, 250, 600, 250, { lw: 10, color: 'rgba(30,26,36,.35)' });
          const x = hoopX;
          // backboard
          I.rect(x - 150, 240, 300, 200, C.white, { r: 12, lw: 8 });
          I.rect(x - 70, 320, 140, 100, null, { lw: 7, stroke: tn(0, 1) });
          // back rim
          I.ellipse(x, RY, rimHalf + 8, 16, null, { lw: 8, stroke: C.ink });
          // ball behind net when falling through
          const drawBall = () => {
            c.save(); c.translate(b.x, b.y); c.rotate(b.rot);
            I.circle(0, 0, BR, ballCol, { lw: 7 });
            I.line(-BR, 0, BR, 0, { lw: 5 }); I.arc(-BR * 1.3, 0, BR * 0.95, -0.75, 0.75, { lw: 5 }); I.arc(BR * 1.3, 0, BR * 0.95, Math.PI - 0.75, Math.PI + 0.75, { lw: 5 });
            c.restore();
          };
          const behind = b.st === 'in';
          if (behind) drawBall();
          // net
          const sw = b.sw;
          for (let i = 0; i <= 4; i++) {
            const t = i / 4, top = x - rimHalf + t * rimHalf * 2, bot = x - rimHalf * 0.55 + t * rimHalf * 1.1;
            I.line(top, RY + 6, bot + Math.sin(g.t * 20) * 8 * sw, RY + 110 + sw * 30, { lw: 5, color: C.white });
          }
          I.line(x - rimHalf * 0.8, RY + 50, x + rimHalf * 0.8, RY + 50, { lw: 4, color: C.white });
          I.line(x - rimHalf * 0.6, RY + 100 + sw * 30, x + rimHalf * 0.6, RY + 100 + sw * 30, { lw: 4, color: C.white });
          // front rim
          I.arc(x, RY, rimHalf + 8, 0.05, Math.PI - 0.05, { lw: 14, color: C.ink });
          I.arc(x, RY, rimHalf + 8, 0.08, Math.PI - 0.08, { lw: 7, color: tn(0, 1), still: true });
          if (!behind) {
            if (b.st === 'ready') I.shadow(360, 1112, 50);
            drawBall();
          }
          if (b.st === 'ready') {
            const k = Math.sin(g.t * 9) * 8;
            I.poly([360, 960 - k, 336, 990 - k, 384, 990 - k], tn(1, 0), { lw: 5 });
          }
        },
        down() {
          if (b.st !== 'ready' || g.done) return;
          b.st = 'fly'; b.vy = -V0; g.sfx('jump');
        },
        _s: () => ({ b, hoopX, ws, ph, rimHalf })
      };
    }
  });

  // ======================================================================
  // MATCH: tap the thing that casts this shadow.
  // ======================================================================
  const SIL = tn(1, 0);
  const SHAPES = {
    mug(v, col, sil) {
      const tall = v === 2, m = v === 1 ? -1 : 1;
      const c = I.ctx(); c.save(); c.scale(m, 1);
      const bw = tall ? 92 : 124, bh = tall ? 190 : 140;
      I.arc(bw / 2 + 4, 0, 36, -1.4, 1.4, { lw: 34, color: C.ink });
      I.arc(bw / 2 + 4, 0, 36, -1.35, 1.35, { lw: 18, color: sil ? SIL : col, still: true });
      I.rect(-bw / 2, -bh / 2, bw, bh, sil ? SIL : col, { r: 16, lw: 8 });
      if (!sil) { I.rect(-bw / 2 + 4, -bh / 2 + 30, bw - 8, 18, tn(0, 0), { lw: 0 }); I.ellipse(0, -bh / 2, bw / 2 - 6, 9, tn(1, 0), { lw: 4 }); }
      c.restore();
    },
    key(v, col, sil, bg) {
      const f = sil ? SIL : col;
      if (v === 2) I.rect(-130, -46, 92, 92, f, { r: 18, lw: 8 }); else I.circle(-84, 0, 50, f, { lw: 8 });
      I.rect(-44, -14, 170, 28, f, { r: 8, lw: 8 });
      const teeth = v === 1 ? [34, 72, 110] : [60, 104];
      for (const t of teeth) I.rect(t - 15, 6, 30, v === 1 ? 46 : 56, f, { r: 4, lw: 7 });
      I.rect(-44, -10, 168, 20, f, { lw: 0 });
      I.circle(v === 2 ? -84 : -84, 0, 20, bg, { lw: 7 });
    },
    fish(v, col, sil) {
      const c = I.ctx(); c.save(); if (v === 1) c.scale(-1, 1);
      const f = sil ? SIL : col;
      if (v === 2) I.poly([-30, -40, 10, -100, 40, -36], f, { lw: 7 });
      I.poly([80, 0, 140, -56, 124, 0, 140, 56], f, { lw: 7 });
      I.ellipse(0, 0, 100, 58, f, { lw: 8 });
      if (!sil) I.arc(20, 0, 30, -1, 1, { lw: 5 });
      c.restore();
    },
    teapot(v, col, sil) {
      const c = I.ctx(); c.save(); if (v === 1) c.scale(-1, 1);
      const f = sil ? SIL : col;
      I.poly([60, 10, 140, -60, 150, -50, 90, 50], f, { lw: 7 });
      I.arc(-90, 10, 40, Math.PI * 0.55, Math.PI * 1.45, { lw: 30, color: C.ink });
      I.arc(-90, 10, 40, Math.PI * 0.58, Math.PI * 1.42, { lw: 14, color: f, still: true });
      I.ellipse(0, 20, 100, 74, f, { lw: 8 });
      if (v === 2) { I.ellipse(0, -60, 52, 44, f, { lw: 7 }); I.circle(0, -108, 16, f, { lw: 6 }); }
      else { I.ellipse(0, -52, 50, 16, f, { lw: 7 }); I.circle(0, -72, 14, f, { lw: 6 }); }
      if (!sil) I.ellipse(0, 26, 60, 12, tn(0, 0), { lw: 0 });
      c.restore();
    },
    umbrella(v, col, sil) {
      const f = sil ? SIL : col, hm = v === 1 ? 1 : -1;
      I.line(0, -10, 0, 110, { lw: 12 });
      I.arc(hm * 26, 110, 26, 0, Math.PI, { lw: 12 });
      const pts = [];
      for (let i = 0; i <= 16; i++) { const a = Math.PI + Math.PI * i / 16; pts.push(Math.cos(a) * 130, -10 + Math.sin(a) * 100); }
      if (v === 2) { for (let i = 4; i >= 0; i--) { const x = -130 + i * 65; pts.push(x + 32, 10, x, -10); } }
      else pts.push(-130, -10);
      I.poly(pts, f, { lw: 8 });
      if (!sil) { I.line(0, -110, 0, -10, { lw: 5 }); I.line(-60, -96, -70, -10, { lw: 5 }); I.line(60, -96, 70, -10, { lw: 5 }); }
    },
    cat(v, col, sil) {
      const c = I.ctx(); c.save(); if (v === 1) c.scale(-1, 1);
      const f = sil ? SIL : col;
      I.path([50, 70, 110, 60, 120, 0, 100, -30], { lw: 26 });
      I.path([50, 70, 110, 60, 120, 0, 100, -30], { lw: 12, color: f, still: true });
      I.ellipse(0, 40, 70, 74, f, { lw: 8 });
      I.poly([-44, -74, -40, -130, -10, -86], f, { lw: 7 });
      if (v === 2) I.poly([44, -74, 70, -100, 14, -88], f, { lw: 7 });
      else I.poly([44, -74, 40, -130, 10, -86], f, { lw: 7 });
      I.circle(0, -50, 52, f, { lw: 8 });
      if (!sil) I.ellipse(0, 46, 34, 40, tn(0, 0), { lw: 0 });
      c.restore();
    }
  };
  OJ.def({
    id: 'match', verb: 'Match', hint: 'tap', inks: ['federal', 'red'], bg: tn(0, 0.26), dur: 4.5, thumbT: 1.0,
    make(g) {
      const types = Object.keys(SHAPES);
      const T = g.pick(types), V = g.randi(0, 2);
      const vs = g.shuffle([0, 1, 2].filter(x => x !== V));
      const others = g.shuffle(types.filter(x => x !== T));
      let cands;
      if (g.level === 1) cands = [[T, V], [others[0], g.randi(0, 2)], [others[1], g.randi(0, 2)]];
      else if (g.level === 2) cands = [[T, V], [T, vs[0]], [others[0], g.randi(0, 2)]];
      else cands = [[T, V], [T, vs[0]], [T, vs[1]]];
      cands = cands.map((cd, i) => ({ t: cd[0], v: cd[1], ok: i === 0 }));
      g.shuffle(cands);
      const col = tn(0, 1);
      const XS = [140, 360, 580], CY = 960, CARD = tn(0, 0);
      let pick = -1, pT = 0;
      const ok = () => pick >= 0 && cands[pick].ok;
      return {
        update(dt) { if (pick >= 0) pT += dt; },
        draw() {
          const c = I.ctx(), v = g.view;
          // shelf
          c.fillStyle = tn(0.35, 0); c.fillRect(v.x - 10, 1080, v.w + 20, v.y + v.h - 1080);
          I.line(v.x - 10, 1080, v.x + v.w + 10, 1080, { lw: 8 });
          // the shadow card with a lamp
          c.fillStyle = tn(0.4, 0); c.fillRect(162, 234, 420, 420);
          I.rect(150, 220, 420, 420, CARD, { r: 4, lw: 9 });
          c.save(); c.beginPath(); c.rect(150, 220, 420, 420); c.clip();
          c.fillStyle = tn(0, 0.2); c.beginPath(); c.arc(360, 430, 190, 0, TAU); c.fill();
          c.restore();
          c.font = '22px Mono'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = tn(1, 0); c.fillText('EXHIBIT A', 172, 262);
          c.save(); c.translate(360, 440); c.scale(1.15, 1.15);
          const reveal = ok() && pT > 0.1;
          SHAPES[T](V, col, !reveal, CARD);
          c.restore();
          // candidates
          cands.forEach((cd, i) => {
            const x = XS[i];
            let y = CY, s = 0.66, rot = 0;
            if (pick === i) {
              if (cd.ok) { y -= Math.abs(Math.sin(pT * 10)) * 40 * Math.max(0, 1 - pT); s = 0.74; }
              else rot = Math.sin(pT * 40) * 0.15 * Math.max(0, 1 - pT * 2);
            }
            if (pick >= 0 && !ok() && cd.ok) { y -= Math.abs(Math.sin(pT * 8)) * 20; }
            I.ellipse(x, 1070, 90, 16, tn(1, 0, 0.3), { lw: 0 });
            c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
            SHAPES[cd.t](cd.v, col, false, tn(0, 0.26));
            c.restore();
            if (pick === i && !cd.ok) for (const [lw, cl] of [[30, tn(0, 0)], [16, tn(1, 0)]]) { I.line(x - 50, y - 50, x + 50, y + 50, { lw, color: cl, still: true }); I.line(x + 50, y - 50, x - 50, y + 50, { lw, color: cl, still: true }); }
          });
        },
        down(x, y) {
          if (pick >= 0 || g.done) return;
          if (y < 760) return;
          let best = -1, bd = 1e9;
          XS.forEach((cx, i) => { const d = Math.abs(x - cx); if (d < bd) { bd = d; best = i; } });
          if (bd > 140) return;
          pick = best; pT = 0;
          if (cands[best].ok) { g.sfx('coin'); g.win(); g.burst(XS[best], CY - 40, { n: 12, kind: 'star', colors: [C.yellow, C.white], speed: 420, size: 16, grav: 400 }); }
          else { g.sfx('buzz'); g.shake(8); g.lose(); }
        },
        _s: () => ({ cands, XS, CY })
      };
    }
  });

  // ======================================================================
  // WATER: pour over each wilted flower until it blooms.
  // ======================================================================
  OJ.def({
    id: 'water', verb: 'Water', hint: 'drag', inks: ['teal', 'pink'], bg: tn(0, 0), dur: 5, thumbT: 1.0,
    make(g) {
      const n = [3, 4, 5][g.level - 1];
      const need = [0.42, 0.36, 0.3][g.level - 1];
      const PY = 980;
      const plants = [];
      for (let i = 0; i < n; i++) {
        const x = n === 3 ? 150 + i * 210 : 120 + i * 480 / (n - 1);
        plants.push({ x, w: 0, k: 0, kv: 0, done: false });
      }
      const pw = n >= 5 ? 44 : n === 4 ? 54 : 64;
      const can = { x: 120, y: 300, tilt: 0 };
      let pouring = false, snd = null, dropT = 0, wasPouring = false;
      const tip = () => { const a = can.tilt * 0.55; return { x: can.x + 100 * Math.cos(a) + 66 * Math.sin(a), y: can.y + 100 * Math.sin(a) - 66 * Math.cos(a) }; };
      if (g.thumb) { plants[0].k = 1; plants[0].done = true; can.x = plants[1].x - 100; can.y = 650; pouring = true; can.tilt = 1; }
      return {
        update(dt) {
          const want = pouring ? 1 : 0;
          can.tilt += (want - can.tilt) * Math.min(1, dt * 14);
          const tp = tip();
          const flowing = can.tilt > 0.6;
          if (snd) snd.set(flowing ? 1 : 0);
          if (flowing) {
            dropT -= dt;
            if (dropT <= 0) { dropT = 0.04; g.burst(tp.x, tp.y + 10, { n: 2, kind: 'drop', color: C.sky, speed: 120, size: 7, angle: Math.PI / 2, spread: 0.3, grav: 2200, life: 0.5 }); }
            for (const p of plants) {
              if (!p.done && Math.abs(tp.x - p.x) < 62 && tp.y < 900) {
                p.w += dt;
                if (p.w >= need) {
                  p.done = true; p.kv = 6;
                  g.sfx('sparkle'); g.burst(p.x, 780, { n: 10, kind: 'star', colors: [tn(0, 1), C.white], speed: 380, size: 14, grav: 300 });
                  if (plants.every(q => q.done) && !g.done) { g.win(); }
                }
              }
            }
          }
          for (const p of plants) {
            const target = p.done ? 1 : Math.min(0.3, p.w / need * 0.3);
            p.kv += (target - p.k) * 160 * dt; p.kv *= Math.pow(0.02, dt); p.k += p.kv * dt;
          }
          wasPouring = flowing;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          I.circle(600, 200, 70, tn(0, 1), { lw: 6 });
          cloud(420, 170, 0.7);
          grass(g, 1060, tn(0.3, 0));
          // shelf where the can rests
          if (!g.ptr.down) I.rect(30, 330, 200, 22, tn(1, 0), { r: 3, lw: 6 });
          // plants: grey and limp until watered, then solid ink
          for (const p of plants) {
            const k = g.clamp(p.k, -0.2, 1.3);
            const droop = 1 - k;
            const sx = p.x, sy = PY - 60;
            const hx = sx + droop * 70, hy = sy - 200 + droop * 120;
            const mx = sx + droop * 10, my = sy - 130 + droop * 10;
            const green = p.done ? tn(1, 0) : tn(0.3, 0);
            I.path([sx, sy, mx, my, hx, hy], { lw: 16 });
            I.path([sx, sy, mx, my, hx, hy], { lw: 8, color: green, still: true });
            I.ellipse(sx - 34, sy - 60 + droop * 30, 32, 14, green, { lw: 5, rot: 0.5 + droop * 0.8 });
            I.ellipse(sx + 34, sy - 80 + droop * 30, 32, 14, green, { lw: 5, rot: -0.5 - droop * 0.8 });
            const bloom = p.done ? Math.min(1.15, k) : 0.35;
            const pc = p.done ? tn(0, 1) : tn(0.2, 0);
            c.save(); c.translate(hx, hy); c.rotate(droop * 1.4);
            for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; I.ellipse(Math.cos(a) * 30 * bloom, Math.sin(a) * 30 * bloom, 26 * bloom + 4, 16 * bloom + 4, pc, { lw: 5, rot: a }); }
            I.circle(0, 0, 20, p.done ? tn(1, 0) : tn(0.5, 0), { lw: 6 });
            c.restore();
            // pot
            I.poly([sx - pw, PY - 70, sx + pw, PY - 70, sx + pw * 0.78, PY + 50, sx - pw * 0.78, PY + 50], tn(0, 0.4), { lw: 8 });
            I.rect(sx - pw - 10, PY - 84, pw * 2 + 20, 30, tn(0, 0.65), { r: 4, lw: 8 });
            if (!p.done && p.w > 0) {
              I.rect(sx - 40, PY + 70, 80, 12, tn(0, 0), { r: 2, lw: 3 });
              I.rect(sx - 40, PY + 70, 80 * p.w / need, 12, tn(1, 0), { r: 2, lw: 3 });
            }
          }
          // stream
          const tp = tip();
          if (can.tilt > 0.6) {
            I.poly([tp.x - 5, tp.y, tp.x + 5, tp.y, tp.x + 14, Math.min(900, tp.y + 260), tp.x - 2, Math.min(900, tp.y + 260)], tn(0, 1), { lw: 3 });
          }
          // can
          c.save(); c.translate(can.x, can.y); c.rotate(can.tilt * 0.55);
          I.path([22, -30, 92, -60, 100, -66], { lw: 22 });
          I.path([22, -30, 92, -60, 100, -66], { lw: 10, color: tn(1, 0), still: true });
          I.ellipse(100, -66, 14, 8, tn(1, 0), { lw: 5, rot: -0.6 });
          I.arc(-40, -40, 40, Math.PI * 1.1, Math.PI * 1.9, { lw: 22 });
          I.arc(-40, -40, 40, Math.PI * 1.1, Math.PI * 1.9, { lw: 10, color: tn(1, 0), still: true });
          I.rect(-80, -50, 110, 100, tn(1, 0), { r: 10, lw: 8 });
          I.rect(-80, -14, 110, 22, tn(0, 1), { lw: 0 });
          c.restore();
        },
        down(x, y) { if (g.done) return; pouring = true; can.x = x - 85; can.y = y + 10; if (!snd) snd = g.hold('pour'); },
        move(x, y) { if (pouring) { can.x = x - 85; can.y = y + 10; } },
        up() { pouring = false; if (!g.done) { can.x = 120; can.y = 300; } },
        _s: () => ({ plants, can, tip: tip() })
      };
    }
  });

  // ======================================================================
  // CLAP: smack the mosquito while it is between your hands.
  // ======================================================================
  OJ.def({
    id: 'clap', verb: 'Clap', hint: 'tap', inks: ['federal', 'pink'], bg: tn(0, 0.28), dur: 4.5, thumbT: 1.3,
    make(g) {
      const HY = 640, GAP = 150;
      const skin = tn(0, 0), sleeve = tn(1, 0);
      const inHold = [0.85, 0.62, 0.48][g.level - 1], outHold = [0.6, 0.48, 0.42][g.level - 1], mv = [0.26, 0.22, 0.18][g.level - 1];
      const inPos = () => ({ x: 360 + g.rand(-40, 40), y: HY + g.rand(-70, 70) });
      const outPos = () => g.chance(0.5) ? { x: g.rand(160, 560), y: g.rand(250, 330) } : { x: g.rand(160, 560), y: g.rand(950, 1030) };
      // waypoint plan
      const way = [];
      let t = 0, p = outPos();
      way.push({ t, x: p.x, y: p.y });
      t = 0.75;
      while (t < 6) {
        if (g.level === 3 && g.chance(0.45)) {
          // feint: hover just outside the zone
          const f = { x: 360 + g.rand(-60, 60), y: g.chance(0.5) ? HY - 205 : HY + 205 };
          t += mv; way.push({ t, x: f.x, y: f.y }); t += 0.3; way.push({ t, x: f.x, y: f.y });
        }
        const a = inPos(); t += mv; way.push({ t, x: a.x, y: a.y }); t += inHold; way.push({ t, x: a.x + g.rand(-20, 20), y: a.y + g.rand(-20, 20) });
        const b = outPos(); t += mv; way.push({ t, x: b.x, y: b.y }); t += outHold; way.push({ t, x: b.x, y: b.y });
      }
      const m = { x: way[0].x, y: way[0].y, dead: false };
      let shut = 0, clapT = -1, hit = false;
      function posAt(tt) {
        for (let i = 0; i < way.length - 1; i++) {
          const a = way[i], b = way[i + 1];
          if (tt >= a.t && tt <= b.t) { const k = (tt - a.t) / (b.t - a.t || 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; return { x: g.lerp(a.x, b.x, e), y: g.lerp(a.y, b.y, e) }; }
        }
        const l = way[way.length - 1]; return { x: l.x, y: l.y };
      }
      const inZone = () => Math.abs(m.x - 360) < 118 && Math.abs(m.y - HY) < 150;
      if (g.thumb) { m.x = 370; m.y = HY - 20; }
      function hand(side, gap) {
        const c = I.ctx(); c.save(); c.translate(360 + side * gap, HY); c.scale(side, 1);
        // sleeve off the side of the screen
        I.rect(150, -90, 400, 180, sleeve, { lw: 8 });
        I.rect(130, -100, 40, 200, tn(0, 1), { r: 6, lw: 7 });
        // fingers pointing up, thumb pointing inward
        for (let i = 0; i < 4; i++) I.rect(i * 32 + 8, -230 + Math.abs(i - 1.3) * 18, 30, 130, skin, { r: 15, lw: 7 });
        I.rect(0, -130, 140, 220, skin, { r: 40, lw: 8 });
        I.rect(-40, -10, 90, 36, skin, { r: 18, lw: 7, rot: -0.5 });
        I.rect(10, -100, 120, 180, skin, { r: 34, lw: 0 });
        c.restore();
      }
      function mosquito() {
        const c = I.ctx(); c.save(); c.translate(m.x, m.y); c.scale(1.5, 1.5);
        if (m.dead) { I.poly([-40, 0, -14, -28, 20, -30, 44, 4, 20, 30, -16, 26], tn(1, 0), { lw: 5, smooth: true }); I.circle(26, 18, 9, tn(0, 1), { lw: 0 }); c.restore(); return; }
        const fl = Math.sin(g.t * 70);
        I.ellipse(-16, -26, 22, 10 + fl * 7, tn(0, 0), { lw: 4, rot: -0.7 });
        I.ellipse(16, -26, 22, 10 + fl * 7, tn(0, 0), { lw: 4, rot: 0.7 });
        for (let i = -1; i <= 1; i++) { I.line(i * 10, 8, i * 26, 44, { lw: 3 }); }
        I.ellipse(0, 4, 16, 26, tn(1, 0), { lw: 5 });
        I.circle(0, -22, 14, tn(1, 0), { lw: 5 });
        I.line(0, -30, 0, -66, { lw: 4 });
        c.restore();
      }
      return {
        update(dt) {
          if (clapT >= 0) clapT += dt;
          shut = clapT < 0 ? 0 : Math.min(1, clapT / 0.07);
          if (!m.dead) {
            if (clapT >= 0 && !hit) { m.y -= 300 * dt; m.x += Math.sin(g.t * 20) * 6; }
            else { const pp = posAt(g.t); m.x = pp.x + Math.sin(g.t * 31) * 7; m.y = pp.y + Math.cos(g.t * 27) * 7; }
          }
        },
        draw() {
          const c = I.ctx();
          // zone hint: two soft palm shadows
          const open = hit && clapT > 0.25 ? Math.min(1, (clapT - 0.25) * 4) * 0.35 : 0;
          const gap = g.lerp(GAP, 0, shut) + open * GAP;
          if (!hit || clapT < 0.25) { if (!hit || shut < 1) mosquito(); }
          hand(-1, gap); hand(1, gap);
          if (hit && clapT > 0.25) { mosquito(); }
          if (clapT >= 0 && clapT < 0.25) {
            for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; I.line(360 + Math.cos(a) * 160, HY + Math.sin(a) * 200, 360 + Math.cos(a) * 210, HY + Math.sin(a) * 260, { lw: 8, color: C.white }); }
          }
          if (clapT >= 0 && !hit) I.text('?', 520, 260, 80, C.white, { lw: 12, alpha: Math.min(1, clapT * 4) });
          void c;
        },
        down() {
          if (clapT >= 0 || g.done) return;
          clapT = 0;
          g.sfx('whap'); g.shake(10);
          if (inZone()) { hit = true; m.dead = true; m.x = 360; m.y = HY; g.sfx('splat', 0.05); g.win(); g.burst(360, HY, { n: 12, kind: 'star', colors: [C.yellow, C.white], speed: 500, size: 16, grav: 300 }); }
          else { g.sfx('buzz', 0.1); g.lose(); }
        },
        _s: () => ({ m, inZone: inZone(), way })
      };
    }
  });

  // ======================================================================
  // LASSO: draw a loop around the runaway animal.
  // ======================================================================
  OJ.def({
    id: 'lasso', verb: 'Lasso', hint: 'drag', inks: ['green', 'orange'], bg: tn(0.26, 0), dur: 5, thumbT: 1.0,
    make(g) {
      const kind = g.pick(['sheep', 'pig', 'hen']);
      const spd = [190, 250, 310][g.level - 1];
      const a = { x: g.rand(220, 500), y: g.rand(520, 820), vx: 0, vy: 0, turn: 0, run: 0, caught: false, face: 1 };
      const X0 = 130, X1 = 590, Y0 = 430, Y1 = 960;
      let pts = null, loop = null, cinch = 0, fade = null, fadeT = 0;
      function heading() { const ang = g.rand(TAU); a.vx = Math.cos(ang) * spd; a.vy = Math.sin(ang) * spd * 0.8; a.turn = g.rand(0.45, 0.85); }
      heading();
      const tufts = [];
      for (let i = 0; i < 26; i++) tufts.push([g.rand(-300, 1020), g.rand(200, 1200)]);
      if (g.thumb) { pts = []; for (let i = 0; i <= 20; i++) { const t = i / 22 * TAU; pts.push(a.x + Math.cos(t) * 150, a.y + Math.sin(t) * 120); } }
      function evaluate(poly) {
        if (poly.length >= 12 && polyArea(poly) > 9000 && inPoly(a.x, a.y, poly)) {
          a.caught = true; loop = poly; cinch = 0; pts = null;
          g.sfx('snip'); g.sfx('coin', 0.08); g.win();
          g.burst(a.x, a.y - 40, { n: 14, kind: 'star', colors: [C.yellow, C.white], speed: 420, size: 16, grav: 300 });
          return true;
        }
        return false;
      }
      function drawRope(p, closed, alpha) {
        if (!p || p.length < 4) return;
        const q = closed ? p.concat([p[0], p[1]]) : p;
        I.path(q, { lw: 20, alpha });
        I.path(q, { lw: 10, color: tn(0, 1), still: true, alpha });
      }
      function animal() {
        const c = I.ctx(), run = a.caught ? 0 : a.run;
        const hop = Math.abs(Math.sin(run * 14)) * 10;
        I.shadow(a.x, a.y + 62, 86);
        c.save(); c.translate(a.x, a.y - hop); c.scale(a.face * 1.3, 1.3);
        const lg = Math.sin(run * 14) * 14;
        if (kind === 'sheep') {
          for (const [lx, d] of [[-30, lg], [30, -lg]]) I.line(lx, 20, lx + d, 50, { lw: 10 });
          const puffs = [[-40, -10], [-14, -30], [16, -30], [40, -8], [30, 18], [0, 24], [-30, 18]];
          for (const [px, py] of puffs) I.circle(px, py, 28, C.white, { lw: 6 });
          I.ellipse(0, -2, 46, 32, C.white, { lw: 0 });
          I.ellipse(56, -16, 24, 30, tn(1, 0), { lw: 6 });
          I.ellipse(44, -40, 14, 7, tn(1, 0), { lw: 4, rot: -0.5 });
        } else if (kind === 'pig') {
          for (const [lx, d] of [[-30, lg], [30, -lg]]) I.line(lx, 20, lx + d, 50, { lw: 12, color: C.ink });
          I.path([-56, -10, -74, -20, -66, -34, -80, -36], { lw: 6 });
          I.ellipse(0, 0, 62, 42, tn(0, 1), { lw: 7 });
          I.poly([30, -34, 44, -58, 52, -30], tn(0, 1), { lw: 5 });
          I.ellipse(62, 6, 16, 14, tn(0, 0), { lw: 5 });
          I.circle(58, 4, 3, C.ink, { lw: 0 }); I.circle(66, 4, 3, C.ink, { lw: 0 });
        } else {
          for (const [lx, d] of [[-14, lg], [14, -lg]]) I.line(lx, 26, lx + d, 52, { lw: 6 });
          I.poly([-50, -10, -72, -40, -60, 8], tn(1, 0), { lw: 6 });
          I.ellipse(0, 0, 48, 36, tn(0, 0), { lw: 7 });
          I.circle(36, -34, 24, tn(0, 0), { lw: 6 });
          I.poly([26, -56, 32, -70, 40, -58, 48, -68, 50, -52], tn(0, 1), { lw: 4 });
          I.poly([56, -36, 76, -30, 56, -24], tn(0, 1), { lw: 4 });
          I.ellipse(-8, 4, 24, 14, tn(0, 1), { lw: 4, rot: -0.3 });
        }
        c.restore();
        if (a.caught) I.text('!', a.x + 40, a.y - 110, 90, tn(0, 1), { lw: 12, shade: false });
      }
      return {
        update(dt) {
          if (fade) { fadeT += dt; if (fadeT > 0.4) fade = null; }
          if (a.caught) { cinch = Math.min(1, cinch + dt * 4); return; }
          a.turn -= dt; a.run += dt;
          if (a.turn <= 0) heading();
          a.x += a.vx * dt; a.y += a.vy * dt;
          if (a.x < X0) { a.x = X0; a.vx = Math.abs(a.vx); } if (a.x > X1) { a.x = X1; a.vx = -Math.abs(a.vx); }
          if (a.y < Y0) { a.y = Y0; a.vy = Math.abs(a.vy); } if (a.y > Y1) { a.y = Y1; a.vy = -Math.abs(a.vy); }
          if (Math.abs(a.vx) > 20) a.face = a.vx > 0 ? 1 : -1;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          for (const [tx, ty] of tufts) I.path([tx - 14, ty, tx - 6, ty - 22, tx, ty, tx + 8, ty - 26, tx + 14, ty], { lw: 5, color: tn(0.75, 0) });
          // fence along the top
          c.fillStyle = tn(0, 0.22); c.fillRect(v.x - 10, v.y - 10, v.w + 20, 300 - v.y);
          I.line(v.x - 10, 300, v.x + v.w + 10, 300, { lw: 7 });
          for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w + 120; x += 120) I.rect(x - 12, 230, 24, 110, tn(0, 0), { r: 2, lw: 6 });
          I.rect(v.x - 10, 250, v.w + 20, 22, tn(0, 0), { lw: 6 }); I.rect(v.x - 10, 296, v.w + 20, 22, tn(0, 0), { lw: 6 });
          if (fade) drawRope(fade, false, 1 - fadeT / 0.4);
          if (loop && a.caught) {
            const k = cinch * 0.65;
            const q = [];
            for (let i = 0; i < loop.length; i += 2) q.push(g.lerp(loop[i], a.x, k), g.lerp(loop[i + 1], a.y, k));
            animal(); drawRope(q, true, 1);
          } else {
            animal();
            drawRope(pts, false, 1);
          }
        },
        down(x, y) { if (a.caught || g.done) return; pts = [x, y]; },
        move(x, y) {
          if (!pts || a.caught) return;
          const lx = pts[pts.length - 2], ly = pts[pts.length - 1];
          if (Math.hypot(x - lx, y - ly) < 12) return;
          // does the new segment cross the rope drawn so far?
          for (let i = 0; i + 3 < pts.length - 4; i += 2) {
            const hit = segHit(lx, ly, x, y, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
            if (hit) {
              const poly = pts.slice(i + 2).concat([hit.x, hit.y]);
              if (evaluate(poly)) return;
              fade = pts; fadeT = 0; pts = [x, y]; g.sfx('whap');
              return;
            }
          }
          pts.push(x, y);
          if (pts.length > 400) pts.splice(0, 2);
        },
        up() {
          if (!pts || a.caught) return;
          const n = pts.length;
          if (n >= 16 && Math.hypot(pts[0] - pts[n - 2], pts[1] - pts[n - 1]) < 150 && evaluate(pts)) return;
          fade = pts; fadeT = 0; pts = null; g.sfx('whap');
        },
        _s: () => ({ a, pts })
      };
    }
  });
})();
