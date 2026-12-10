'use strict';
/* Odd Jobs, pack A: pop, slice, stack, shell, count, odd, plug, stop, bonk, repeat. */
(() => {
  const C = Ink.C;
  const I = Ink;

  // a soft cloud made of overlapping circles with one outline
  function cloud(x, y, s, col) {
    const parts = [[-60, 10, 44], [-14, -14, 56], [40, 0, 48], [76, 16, 34], [10, 22, 46]];
    for (const [a, b, r] of parts) I.circle(x + a * s, y + b * s, r * s, col || C.white, { lw: 6 });
    for (const [a, b, r] of parts) I.circle(x + a * s, y + b * s, r * s - 3, col || C.white, { lw: 0, still: true });
  }

  // ======================================================================
  // POP: balloons float up. Pop them all before they get away.
  // ======================================================================
  OJ.def({
    id: 'pop', verb: 'Pop', hint: 'tap', bg: '#8fd6ff', dur: 4, thumbT: 1.2,
    make(g) {
      const n = [3, 4, 5][g.level - 1];
      const cols = g.shuffle([C.red, C.pink, C.yellow, C.green, C.grape, C.orange, C.blue]);
      const slots = [];
      for (let i = 0; i < n; i++) slots.push(130 + 460 * (n === 1 ? 0.5 : i / (n - 1)));
      g.shuffle(slots);
      const bs = [];
      for (let i = 0; i < n; i++) {
        const y0 = 1400 + i * g.rand(50, 120) - (g.thumb ? 560 : 0);
        const T = g.level === 3 ? g.rand(2.7, 3.1) : g.rand(3.0, 3.4);
        bs.push({ bx: slots[i] + g.rand(-25, 25), x: 0, y: y0, v: (y0 - 120 + (g.thumb ? 560 : 0)) / T, col: cols[i % cols.length], ph: g.rand(6), popped: false, pt: 0, sway: g.level === 3 ? 80 : g.level === 2 ? 40 : 20, away: false });
      }
      for (const b of bs) b.x = b.bx;
      const sun = { x: g.rand(140, 580) };
      return {
        update(dt) {
          for (const b of bs) {
            if (b.popped) { b.pt += dt; continue; }
            b.y -= b.v * dt * (b.away ? 1.6 : 1);
            b.x = b.bx + Math.sin(g.t * (g.level === 3 ? 2.6 : 1.6) + b.ph) * b.sway;
            if (b.y < 120 && !b.away) {
              b.away = true;
              if (!g.done) { g.sfx('whoosh'); g.lose(); }
            }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          I.circle(sun.x, 260, 70, C.yellow, { lw: 7 });
          cloud(140, 420, 1, C.white); cloud(560, 640, 0.8, C.white); cloud(260, 860, 0.7, C.white);
          for (const b of bs) {
            if (b.popped) {
              if (b.pt < 0.3) {
                const k = b.pt / 0.3;
                I.star(b.x, b.y, 90 + 60 * k, C.white, { lw: 7, points: 9, inner: 0.55, alpha: 1 - k });
              }
              // the string drops away
              const sy = b.y + 80 + b.pt * b.pt * 1500;
              I.path([b.x, sy, b.x + 10, sy + 60, b.x - 8, sy + 120, b.x + 4, sy + 170], { lw: 4, alpha: Math.max(0, 1 - b.pt * 2) });
              continue;
            }
            const x = b.x, y = b.y;
            const sw = Math.sin(g.t * 5 + b.ph) * 12;
            c.save(); c.translate(x, y); c.scale(1.2, 1.2); c.translate(-x, -y);
            I.path([x, y + 92, x + sw, y + 150, x - sw, y + 210, x + sw * 0.5, y + 260], { lw: 4 });
            I.poly([x - 12, y + 96, x + 12, y + 96, x, y + 78], Ink.shade(b.col, -0.2), { lw: 5 });
            I.ellipse(x, y, 70, 84, b.col, { lw: 7 });
            I.gloss(x - 4, y - 8, 74, 0.6);
            const lx = g.ptr.x - x, ly = g.ptr.y - y;
            I.eye(x - 22, y - 12, 15, lx, ly, { dir: true, lw: 4 });
            I.eye(x + 22, y - 12, 15, lx, ly, { dir: true, lw: 4 });
            if (b.away) I.circle(x, y + 26, 9, '#7a1f2b', { lw: 4 });
            else I.arc(x, y + 14, 16, 0.3, Math.PI - 0.3, { lw: 5 });
            c.restore();
          }
          // rooftops along the bottom, balloons rise from behind them
          const top = 1150;
          c.fillStyle = '#6fbf73'; c.fillRect(v.x - 10, top + 40, v.w + 20, v.y + v.h - top);
          for (let i = -2; i < 12; i++) {
            const hx = Math.floor(v.x / 160) * 160 + i * 160, hh = 60 + ((i * 37) % 5) * 14;
            I.rect(hx + 10, top - hh + 40, 130, hh + 60, i % 2 ? '#ffd6a0' : '#ffb8a0', { lw: 6 });
            I.poly([hx, top - hh + 44, hx + 75, top - hh - 20, hx + 150, top - hh + 44], i % 3 ? C.red : C.grape, { lw: 6 });
            I.rect(hx + 55, top - hh + 70, 36, 40, '#8fd6ff', { lw: 5 });
          }
          I.line(v.x - 10, top + 100, v.x + v.w + 10, top + 100, { lw: 7 });
        },
        down(x, y) {
          let best = null, bd = 105;
          for (const b of bs) { if (b.popped || b.away) continue; const d = g.dist(x, y, b.x, b.y); if (d < bd) { bd = d; best = b; } }
          if (!best) return;
          best.popped = true; best.pt = 0;
          g.sfx('pop'); g.shake(6); g.vibrate(8);
          g.burst(best.x, best.y, { n: 12, kind: 'confetti', colors: [best.col, C.white, C.yellow], speed: 620, size: 16, grav: 900 });
          g.burst(best.x, best.y, { n: 6, kind: 'shard', color: best.col, speed: 480, size: 14 });
          if (bs.every(b => b.popped)) { g.win(); g.sfx('sparkle', 0.08); }
        },
        _s: { bs }
      };
    }
  });

  // ======================================================================
  // SLICE: swipe through what gets tossed up.
  // ======================================================================
  function fruit(kind, r, cut) {
    const c = I.ctx();
    if (kind === 'melon') {
      if (cut) {
        I.circle(0, 0, r, '#3c9a4a', { lw: 7 });
        I.circle(0, 0, r * 0.88, '#eaf7d6', { lw: 0 });
        I.circle(0, 0, r * 0.8, '#ff4d5e', { lw: 0 });
        for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4; I.ellipse(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 6, 10, C.ink, { lw: 0, rot: a }); }
      } else {
        I.circle(0, 0, r, '#4cbb5a', { lw: 7 });
        for (let i = -2; i <= 2; i++) I.path([i * r * 0.36, -r * 0.92, i * r * 0.46 + 8, 0, i * r * 0.36, r * 0.92], { lw: 9, color: '#2b7a37', still: true });
        I.circle(0, 0, r, null, { lw: 7 });
        I.gloss(0, 0, r, 0.5);
      }
    } else if (kind === 'orange') {
      if (cut) {
        I.circle(0, 0, r, C.orange, { lw: 7 });
        I.circle(0, 0, r * 0.86, '#fff1cf', { lw: 0 });
        I.circle(0, 0, r * 0.78, '#ffb347', { lw: 0 });
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; I.line(0, 0, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, { lw: 4, color: '#fff1cf' }); }
      } else {
        I.circle(0, 0, r, C.orange, { lw: 7 });
        for (let i = 0; i < 9; i++) I.circle(Math.cos(i * 2.4) * r * 0.55, Math.sin(i * 2.4) * r * 0.55, 3, '#e07d12', { lw: 0, still: true });
        I.ellipse(10, -r - 6, 22, 10, C.green, { lw: 5, rot: -0.4 });
        I.gloss(0, 0, r, 0.5);
      }
    } else if (kind === 'apple') {
      if (cut) {
        I.circle(0, 0, r, C.red, { lw: 7 });
        I.circle(0, 0, r * 0.88, '#fff3d6', { lw: 0 });
        I.ellipse(-12, 0, 6, 11, '#5a3420', { lw: 0 }); I.ellipse(12, 0, 6, 11, '#5a3420', { lw: 0 });
      } else {
        I.poly([0, -r * 0.8, r * 0.7, -r * 0.95, r, -r * 0.2, r * 0.8, r * 0.7, 0, r, -r * 0.8, r * 0.7, -r, -r * 0.2, -r * 0.7, -r * 0.95], C.red, { lw: 7, smooth: true });
        I.line(0, -r * 0.8, 8, -r * 1.2, { lw: 7 });
        I.ellipse(30, -r * 1.08, 24, 11, C.green, { lw: 5, rot: -0.3 });
        I.gloss(-6, 0, r, 0.55);
      }
    } else if (kind === 'coconut') {
      if (cut) {
        I.circle(0, 0, r, '#7a4a2a', { lw: 7 });
        I.circle(0, 0, r * 0.84, C.white, { lw: 0 });
        I.circle(0, 0, r * 0.55, '#f2efe6', { lw: 4 });
      } else {
        I.circle(0, 0, r, '#8a5634', { lw: 7 });
        for (let i = 0; i < 12; i++) { const a = i * 0.52; I.line(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, Math.cos(a + 0.2) * r * 0.75, Math.sin(a + 0.2) * r * 0.75, { lw: 3, color: '#5a3420' }); }
        I.circle(-14, -18, 8, '#3a2214', { lw: 0 }); I.circle(14, -18, 8, '#3a2214', { lw: 0 }); I.circle(0, 4, 8, '#3a2214', { lw: 0 });
      }
    } else { // kiwi
      if (cut) {
        I.circle(0, 0, r, '#8a6a3c', { lw: 7 });
        I.circle(0, 0, r * 0.88, '#7ccf3a', { lw: 0 });
        I.circle(0, 0, r * 0.32, '#f4f7d8', { lw: 0 });
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; I.ellipse(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, 4, 7, C.ink, { lw: 0, rot: a }); }
      } else {
        I.ellipse(0, 0, r * 1.1, r * 0.9, '#a07a48', { lw: 7 });
        for (let i = 0; i < 14; i++) I.circle(Math.cos(i * 2.1) * r * 0.7, Math.sin(i * 2.1) * r * 0.6, 3, '#6e5230', { lw: 0, still: true });
      }
    }
    void c;
  }
  const FLESH = { melon: '#ff4d5e', orange: '#ffb347', apple: '#fff3d6', coconut: '#ffffff', kiwi: '#7ccf3a' };

  OJ.def({
    id: 'slice', verb: 'Slice', hint: 'swipe', bg: '#ffe2b8', dur: 4, thumbT: 1.3,
    make(g) {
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
        if (g.level === 3) toss('duck', 360 + g.rand(-60, 60), 1.0, g.chance(0.5) ? 1 : -1, true);
      }
      if (g.thumb) { for (const it of items) it.tl -= 0.5; }
      const trail = [];
      let last = null, swishT = 0;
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
          g.sfx('squeak'); g.sfx('boing'); g.shake(10);
          g.lose();
          return;
        }
        it.halves = [1, -1].map(s => ({ x: it.x + nx * s * 8, y: it.y + ny * s * 8, vx: it.vx + nx * s * 300, vy: it.vy * 0.4 + ny * s * 300 - 150, rot: ang, vr: s * g.rand(3, 6), s }));
        g.sfx('swish'); g.sfx('splat', 0.03); g.shake(7); g.vibrate(10);
        g.burst(it.x, it.y, { n: 14, kind: 'drop', color: FLESH[it.kind], speed: 560, size: 10, grav: 1400 });
        if (items.every(o => o.duck || o.cut)) g.win();
      }
      return {
        update(dt) {
          swishT -= dt;
          for (const it of items) {
            if (g.t < it.tl) continue;
            if (!it.live) { it.live = true; g.sfx('whoosh'); }
            if (it.halves) {
              for (const h of it.halves) { h.vy += GR * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; }
              continue;
            }
            it.vy += GR * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
            if (g.thumb && !it.cut && !it.duck && g.t > 1.0) cut(it, -0.5);
            if (!it.cut && !it.duck && it.vy > 0 && it.y > 1340 && !it.gone) {
              it.gone = true;
              if (!g.done) { g.sfx('thud'); g.lose(); }
            }
          }
          for (let i = trail.length - 1; i >= 0; i--) if (g.t - trail[i].t > 0.16) trail.splice(i, 1);
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // kitchen wall: tall stripes, a shelf, a counter
          c.fillStyle = 'rgba(255,255,255,.4)';
          for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w; x += 120) c.fillRect(x, v.y, 60, 1150 - v.y);
          I.rect(60, 330, 240, 24, '#b9774a', { r: 6, lw: 6 });
          I.rect(90, 260, 50, 70, C.white, { r: 10, lw: 5 }); I.rect(160, 280, 60, 50, C.sky, { r: 10, lw: 5 }); I.circle(256, 300, 28, C.yellow, { lw: 5 });
          c.fillStyle = '#c98d5a'; c.fillRect(v.x - 10, 1150, v.w + 20, v.y + v.h - 1150);
          I.line(v.x - 10, 1150, v.x + v.w + 10, 1150, { lw: 8 });
          I.rect(170, 1120, 380, 50, '#e8b77d', { r: 18, lw: 7 });
          for (const it of items) {
            if (g.t < it.tl) continue;
            if (it.halves) {
              for (const h of it.halves) {
                c.save(); c.translate(h.x, h.y); c.rotate(h.rot);
                c.save(); c.beginPath(); c.rect(-it.r - 20, h.s > 0 ? 0 : -it.r - 20, it.r * 2 + 40, it.r + 20); c.clip();
                fruit(it.kind, it.r, true);
                c.restore();
                I.line(-it.r + 4, 0, it.r - 4, 0, { lw: 7 });
                c.restore();
              }
              continue;
            }
            c.save(); c.translate(it.x, it.y); c.rotate(it.rot);
            if (it.duck) {
              I.ellipse(0, 18, 74, 50, C.yellow, { lw: 7 });
              I.circle(-24, -36, 44, C.yellow, { lw: 7 });
              I.poly([-66, -36, -96, -28, -66, -18], C.orange, { lw: 5 });
              I.ellipse(26, 18, 34, 20, '#ffc21a', { lw: 5, rot: -0.3 });
              if (it.cut) I.deadEye(-34, -46, 12); else I.eye(-34, -46, 13, -1, 0, { dir: true });
            } else fruit(it.kind, it.r, false);
            c.restore();
          }
          if (trail.length > 1) {
            const pts = [];
            for (const p of trail) pts.push(p.x, p.y);
            c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
            c.strokeStyle = C.ink; c.lineWidth = 26; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke();
            c.strokeStyle = C.white; c.lineWidth = 14; c.stroke();
            c.restore();
          }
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
        _s: { items }
      };
    }
  });

  // ======================================================================
  // STACK: drop the sliding block onto the tower.
  // ======================================================================
  OJ.def({
    id: 'stack', verb: 'Stack', hint: 'tap', bg: '#bfe3ff', dur: 4.5, thumbT: 1.2,
    make(g) {
      const drops = g.level === 1 ? 1 : 2;
      const BW = [270, 245, 205][g.level - 1], BH = 118, BASE = 1070;
      const rate = [2.0, 2.5, 3.2][g.level - 1];
      const cols = g.shuffle([C.red, C.yellow, C.green, C.sky, C.pink, C.orange]);
      const stack = [{ x: 360 + g.rand(-30, 30), col: cols[0], sq: 0, face: g.randi(0, 2) }];
      let dropped = 0;
      let cur = null, spawnAt = 0;
      function spawn() {
        cur = { x: 360, y: 350, ph: g.rand(Math.PI * 2), st: 'slide', vy: 0, vx: 0, rot: 0, col: cols[(stack.length) % cols.length], face: g.randi(0, 2) };
      }
      spawn();
      if (g.thumb) { cur.ph = 0.35; }
      const topY = () => BASE - stack.length * BH; // y of top surface
      function block(x, y, col, face, mood, rot, sq) {
        const c = I.ctx();
        c.save(); c.translate(x, y + BH / 2); c.rotate(rot || 0); c.scale(1 + (sq || 0), 1 - (sq || 0));
        I.rect(-BW / 2, -BH / 2, BW, BH, col, { r: 16, lw: 7 });
        I.rect(-BW / 2 + 12, -BH / 2 + 10, BW - 24, 16, 'rgba(255,255,255,.35)', { r: 8, lw: 0 });
        const ex = face === 1 ? 30 : 34;
        if (mood === 'scared') {
          I.eye(-ex, -6, 15, 0, 1, { dir: true, pupil: 0.32 }); I.eye(ex, -6, 15, 0, 1, { dir: true, pupil: 0.32 });
          I.circle(0, 28, 9, '#7a1f2b', { lw: 4 });
        } else if (mood === 'happy') {
          I.happyEye(-ex, -6, 15); I.happyEye(ex, -6, 15);
          I.arc(0, 16, 16, 0.2, Math.PI - 0.2, { lw: 5 });
        } else {
          I.eye(-ex, -6, 15, 0, mood === 'down' ? 1 : 0.2, { dir: true }); I.eye(ex, -6, 15, 0, mood === 'down' ? 1 : 0.2, { dir: true });
          if (face === 2) I.line(-12, 26, 12, 26, { lw: 5 }); else I.arc(0, 18, 14, 0.25, Math.PI - 0.25, { lw: 5 });
        }
        c.restore();
      }
      return {
        update(dt) {
          for (const b of stack) b.sq *= Math.pow(0.002, dt);
          if (!cur) { if (!g.done && g.t >= spawnAt && dropped < drops) spawn(); return; }
          if (cur.st === 'slide') {
            cur.ph += rate * dt;
            cur.x = 360 + Math.sin(cur.ph) * 225;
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
                g.burst(stack[stack.length - 1].x, ty, { n: 8, kind: 'puff', color: C.white, speed: 260, size: 22, grav: -100, life: 0.5 });
                if (dropped >= drops) { g.win(); g.burst(360, ty - 60, { n: 10, kind: 'star', color: C.yellow, speed: 420, size: 18 }); }
                else spawnAt = g.t + 0.25;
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
          } else {
            cur.vy += 3000 * dt; cur.y += cur.vy * dt; cur.x += (cur.vx || 0) * dt;
            if (cur.st === 'tip') cur.rot += Math.sign(cur.vx) * 5 * dt;
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // a playroom: wall dots, rug, table
          c.fillStyle = 'rgba(255,255,255,.5)';
          for (let y = Math.floor(v.y / 90) * 90; y < BASE; y += 90) for (let x = Math.floor(v.x / 90) * 90 + ((y / 90) % 2) * 45; x < v.x + v.w; x += 90) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
          c.fillStyle = '#e6a86a'; c.fillRect(v.x - 10, BASE + 10, v.w + 20, v.y + v.h - BASE);
          I.line(v.x - 10, BASE + 10, v.x + v.w + 10, BASE + 10, { lw: 8 });
          I.ellipse(stack[0].x, BASE + 14, 210, 26, C.white, { lw: 7 });
          // rail and trolley
          I.line(v.x - 10, 232, v.x + v.w + 10, 232, { lw: 12 });
          I.line(v.x - 10, 232, v.x + v.w + 10, 232, { lw: 4, color: '#8a8597', still: true });
          const tx = cur ? (cur.st === 'slide' ? cur.x : cur.tx || cur.x) : 360;
          if (cur && cur.st !== 'slide' && cur.tx == null) cur.tx = cur.x;
          I.rect(tx - 50, 210, 100, 46, C.dark, { r: 12, lw: 6 });
          if (cur && cur.st === 'slide') {
            I.line(tx, 256, tx, 350, { lw: 6 });
            I.poly([tx - 30, 350, tx + 30, 350, tx, 330], C.dark, { lw: 5 });
            // landing hint: a faint shadow on the tower top
            c.save(); c.globalAlpha = 0.18; c.fillStyle = C.ink;
            c.fillRect(cur.x - BW / 2, topY() - 10, BW, 10); c.restore();
          } else I.line(tx, 256, tx, 300, { lw: 6 });
          for (let i = 0; i < stack.length; i++) {
            const b = stack[i];
            const mood = g.done === 'win' ? 'happy' : (cur && (cur.st === 'tip' || cur.st === 'miss') && i === stack.length - 1) ? 'scared' : 'idle';
            block(b.x, BASE - (i + 1) * BH, b.col, b.face, mood, 0, b.sq);
          }
          if (cur) block(cur.x, cur.y, cur.col, cur.face, cur.st === 'slide' ? 'down' : cur.st === 'fall' ? 'down' : 'scared', cur.rot, 0);
        },
        down() {
          if (!cur || cur.st !== 'slide' || g.t < 0.5) return;
          cur.st = 'fall'; cur.vy = 0; cur.tx = cur.x;
          g.sfx('blip');
        },
        _s: { get cur() { return cur; }, stack }
      };
    }
  });

  // ======================================================================
  // WHICH ONE: follow the critter under the cups.
  // ======================================================================
  OJ.def({
    id: 'shell', verb: 'Which one', hint: 'tap', bg: '#2fa070', dur: 5, thumbT: 0.5,
    make(g) {
      const nc = g.level === 3 ? 4 : 3;
      const swaps = [3, 5, 6][g.level - 1], D = [0.42, 0.33, 0.28][g.level - 1];
      const Y = 820, gap = nc === 3 ? 215 : 160, CW = nc === 3 ? 82 : 66;
      const slotX = (i) => 360 + (i - (nc - 1) / 2) * gap;
      const cups = [];
      for (let i = 0; i < nc; i++) cups.push({ id: i, slot: i, x: slotX(i), dy: 0, from: 0, to: 0, dir: 0, lift: 1, liftTo: 1 });
      const hid = g.randi(0, nc - 1);
      const T0 = 1.6;
      const plan = [];
      for (let k = 0; k < swaps; k++) {
        const a = g.randi(0, nc - 1);
        let b = g.randi(0, nc - 2); if (b >= a) b++;
        plan.push([a, b]);
      }
      let curK = -1, picked = -1, pickT = 0;
      const col = g.pick([C.red, C.sky, C.grape, C.orange]);
      const bug = g.pick([C.yellow, C.pink, C.lime]);
      return {
        update(dt) {
          // show, then hide
          if (picked < 0) {
            const l = g.clamp((1.35 - g.t) / 0.25, 0, 1);
            for (const cp of cups) cp.lift = g.thumb ? (cp.id === hid ? 1 : 0) : l;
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
              cp.x = g.lerp(cp.from, cp.to, g.ease.inOut(e));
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
        draw() {
          const c = I.ctx(), v = g.view;
          const grd = c.createRadialGradient(360, 760, 60, 360, 760, 640);
          grd.addColorStop(0, 'rgba(255,255,220,.28)'); grd.addColorStop(1, 'rgba(0,0,0,.18)');
          c.fillStyle = grd; c.fillRect(v.x, v.y, v.w, v.h);
          // table edge
          c.fillStyle = '#9a5b34'; c.fillRect(v.x - 10, 1080, v.w + 20, v.y + v.h - 1080);
          I.line(v.x - 10, 1080, v.x + v.w + 10, 1080, { lw: 8 });
          c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(v.x, 1092, v.w, 10);
          // critter
          const hc = cups[hid];
          const won = g.done === 'win', hop = won ? Math.abs(Math.sin(g.t * 10)) * 30 : 0;
          if (hc.lift > 0.05) {
            const bx = hc.x, by = Y - 44 - hop;
            I.shadow(bx, Y + 2, 46);
            I.ellipse(bx, by, 50, 44, bug, { lw: 6 });
            I.line(bx - 14, by - 40, bx - 24, by - 70, { lw: 5 }); I.line(bx + 14, by - 40, bx + 24, by - 70, { lw: 5 });
            I.circle(bx - 24, by - 72, 8, bug, { lw: 4 }); I.circle(bx + 24, by - 72, 8, bug, { lw: 4 });
            if (won) { I.happyEye(bx - 16, by - 8, 13); I.happyEye(bx + 16, by - 8, 13); }
            else { I.eye(bx - 16, by - 8, 13, 0, -1, { dir: true }); I.eye(bx + 16, by - 8, 13, 0, -1, { dir: true }); }
            I.arc(bx, by + 10, 10, 0.3, Math.PI - 0.3, { lw: 4 });
          }
          const order = cups.slice().sort((a, b) => a.dy - b.dy);
          for (const cp of order) {
            const x = cp.x, base = Y + cp.dy * 0.5, up = cp.lift * 190;
            const s = 1 + cp.dy / 600;
            I.shadow(x, Y + 6 + cp.dy * 0.5, (CW + 20) * s, 0.25 * (1 - cp.lift * 0.6));
            c.save(); c.translate(x, base - up); c.scale(s, s);
            const sel = picked === cp.id;
            const cc = sel && g.done === 'lose' ? Ink.shade(col, -0.2) : col;
            I.poly([-CW - 8, 0, CW + 8, 0, CW - 18, -190, -(CW - 18), -190], cc, { lw: 8 });
            I.rect(-CW - 14, -26, (CW + 14) * 2, 28, Ink.shade(cc, -0.18), { r: 10, lw: 7 });
            I.rect(-(CW - 14), -198, (CW - 14) * 2, 22, Ink.shade(cc, 0.2), { r: 8, lw: 6 });
            I.line(-CW + 24, -160, -CW + 6, -40, { lw: 9, color: 'rgba(255,255,255,.45)' });
            c.restore();
          }
        },
        down(x, y) {
          if (picked >= 0 || g.t < T0 + swaps * D) return;
          let best = null, bd = 140;
          for (const cp of cups) { const d = Math.abs(cp.x - x); if (d < bd && y > Y - 330 && y < Y + 120) { bd = d; best = cp; } }
          if (!best) return;
          picked = best.id; best.liftTo = 1;
          g.sfx('tap');
          if (best.id === hid) { g.win(); g.sfx('sparkle'); g.burst(best.x, Y - 120, { n: 12, kind: 'star', color: C.yellow, speed: 480, size: 18 }); }
          else { g.lose(); g.shake(8); }
        },
        _s: { cups, hid, T0, swaps, D }
      };
    }
  });

  // ======================================================================
  // HOW MANY: count the sheep that hop the fence.
  // ======================================================================
  OJ.def({
    id: 'count', verb: 'How many', hint: 'tap', bg: '#9fdcff', dur: 5.5, thumbT: 1.65,
    make(g) {
      const rng = [[3, 4], [4, 6], [5, 7]][g.level - 1];
      const N = g.randi(rng[0], rng[1]);
      const gap = [0.36, 0.3, 0.25][g.level - 1];
      const V = 780, GY = 1000, FX = 360;
      const sheep = [];
      let t = 1.0;
      for (let i = 0; i < N; i++) {
        sheep.push({ ts: t, ph: g.rand(6), col: g.chance(0.15) && g.level > 1 ? '#e9e1d4' : C.white });
        t += g.level === 3 ? gap * g.rand(0.55, 1.5) : gap * g.rand(0.85, 1.15);
      }
      const tb = sheep[N - 1].ts + (FX + 260 + 120) / V;
      const off = g.randi(0, 2);
      let opts = [N - off, N - off + 1, N - off + 2];
      if (opts[0] < 1) opts = [1, 2, 3];
      const btn = opts.map((n, i) => ({ n, x: 180 + i * 180, y: 600, st: 0 }));
      let chosen = null;
      const posX = (s) => -140 + V * (g.t - s.ts);
      function drawSheep(x, y, col, ph, run) {
        const c = I.ctx();
        const leg = run ? Math.sin(ph * 22) * 14 : 0;
        I.line(x - 34, y - 30, x - 34 + leg, y, { lw: 9 }); I.line(x - 10, y - 30, x - 10 - leg, y, { lw: 9 });
        I.line(x + 18, y - 30, x + 18 + leg, y, { lw: 9 }); I.line(x + 40, y - 30, x + 40 - leg, y, { lw: 9 });
        const parts = [[-40, -66, 34], [-8, -84, 38], [28, -72, 34], [-24, -46, 32], [16, -46, 32]];
        for (const [a, b, r] of parts) I.circle(x + a, y + b, r, col, { lw: 6 });
        for (const [a, b, r] of parts) I.circle(x + a, y + b, r - 3, col, { lw: 0, still: true });
        I.ellipse(x + 62, y - 78, 26, 32, '#3a3442', { lw: 6, rot: 0.3 });
        I.ellipse(x + 48, y - 104, 14, 8, '#3a3442', { lw: 4, rot: -0.6 });
        I.eye(x + 58, y - 86, 10, 1, 0.2, { dir: true, lw: 3 });
        I.eye(x + 76, y - 82, 10, 1, 0.2, { dir: true, lw: 3 });
        void c;
      }
      return {
        update(dt) {
          for (const b of btn) b.st = Math.min(1, b.st + dt * 6 * (g.t > tb ? 1 : 0));
        },
        draw() {
          const c = I.ctx(), v = g.view;
          cloud(170, 330, 0.9); cloud(560, 470, 0.7);
          I.ellipse(180, GY + 20, 360, 220, '#8edb7a', { lw: 7 });
          I.ellipse(620, GY + 40, 320, 180, '#7cd06a', { lw: 7 });
          c.fillStyle = '#6cc35a'; c.fillRect(v.x - 10, GY, v.w + 20, v.y + v.h - GY);
          I.line(v.x - 10, GY, v.x + v.w + 10, GY, { lw: 7 });
          // fence
          for (const fx of [FX - 70, FX + 70]) I.rect(fx - 14, GY - 150, 28, 160, '#e7b77c', { r: 6, lw: 6 });
          I.rect(FX - 120, GY - 130, 240, 24, '#f0c48e', { r: 8, lw: 6 });
          I.rect(FX - 120, GY - 76, 240, 24, '#f0c48e', { r: 8, lw: 6 });
          for (const s of sheep) {
            if (g.t < s.ts) continue;
            const x = posX(s);
            if (x > v.x + v.w + 160) continue;
            let y = GY;
            if (x > FX - 190 && x < FX + 190) y -= Math.sin(Math.PI * (x - (FX - 190)) / 380) * 200;
            drawSheep(x, y, s.col, g.t + s.ph, y === GY);
          }
          if (g.t > tb || g.thumb) {
            for (const b of btn) {
              const k = g.thumb ? 1 : g.ease.back(b.st);
              if (k <= 0) continue;
              c.save(); c.translate(b.x, b.y); c.scale(k, k);
              let col = C.white;
              if (chosen) { if (b.n === N) col = C.green; else if (b === chosen) col = C.red; }
              const shake = chosen === b && b.n !== N ? Math.sin(g.t * 50) * 6 : 0;
              I.rect(-74 + shake, -74, 148, 148, col, { r: 30, lw: 8, shade: [0, 10] });
              I.text(String(b.n), shake, 6, 100, C.ink, { lw: 0, shade: false });
              c.restore();
            }
          }
        },
        down(x, y) {
          if (chosen || g.t < tb) return;
          for (const b of btn) {
            if (Math.abs(x - b.x) < 88 && Math.abs(y - b.y) < 100) {
              chosen = b;
              if (b.n === N) { g.sfx('tap'); g.win(); g.burst(b.x, b.y, { n: 10, kind: 'star', color: C.yellow, speed: 420, size: 16 }); }
              else { g.sfx('buzz'); g.shake(8); g.lose(); }
              return;
            }
          }
        },
        _s: { N, btn, get tb() { return tb; } }
      };
    }
  });

  // ======================================================================
  // ODD ONE: one of these is not like the others.
  // ======================================================================
  OJ.def({
    id: 'odd', verb: 'Odd one', hint: 'tap', bg: '#ffd6e8', dur: 5, thumbT: 1.2,
    make(g) {
      const [cols, rows] = [[3, 3], [4, 4], [4, 5]][g.level - 1];
      const kind = g.pick(['blob', 'fish']);
      const variants = [['color', 'hat', 'closed'], ['closed', 'flip', 'frown', 'hat'], ['frown', 'flip', 'shade', 'antenna', 'closed']][g.level - 1];
      let vr = g.pick(variants);
      if (kind === 'fish' && vr === 'antenna') vr = 'flip';
      const palette = [C.yellow, C.sky, C.green, C.orange, C.pink, C.grape];
      const base = g.pick(palette);
      let other = g.pick(palette.filter(p => p !== base));
      const odd = g.randi(0, cols * rows - 1);
      const AX = 50, AY = 250, AW = 620, AH = 880;
      const cw = AW / cols, chh = AH / rows, R = Math.min(cw, chh) * 0.36;
      const look = g.chance(0.5) ? 1 : -1;
      let picked = -1;
      const items = [];
      for (let i = 0; i < cols * rows; i++) items.push({ x: AX + (i % cols + 0.5) * cw + g.rand(-6, 6), y: AY + (Math.floor(i / cols) + 0.5) * chh + g.rand(-6, 6), ph: g.rand(6) });
      function one(it, v, hop) {
        const c = I.ctx(), x = it.x, y = it.y - hop;
        const col = v === 'color' ? other : v === 'shade' ? Ink.shade(base, 0.32) : base;
        const dir = v === 'flip' ? -look : look;
        c.save(); c.translate(x, y);
        if (kind === 'blob') {
          if (v === 'antenna') { I.line(0, -R, 0, -R * 1.45, { lw: 5 }); I.circle(0, -R * 1.5, R * 0.14, C.red, { lw: 4 }); }
          I.ellipse(0, 0, R, R * 1.02, col, { lw: 6 });
          if (v === 'closed') { I.happyEye(-R * 0.36, -R * 0.18, R * 0.24, { lw: 5 }); I.happyEye(R * 0.36, -R * 0.18, R * 0.24, { lw: 5 }); }
          else { I.eye(-R * 0.36, -R * 0.18, R * 0.25, dir, 0, { dir: true, lw: 4 }); I.eye(R * 0.36, -R * 0.18, R * 0.25, dir, 0, { dir: true, lw: 4 }); }
          if (v === 'frown') I.arc(0, R * 0.52, R * 0.26, Math.PI + 0.4, Math.PI * 2 - 0.4, { lw: 5 });
          else I.arc(0, R * 0.2, R * 0.26, 0.4, Math.PI - 0.4, { lw: 5 });
          if (v === 'hat') { I.rect(-R * 0.5, -R * 1.5, R, R * 0.55, C.ink, { r: 4, lw: 4 }); I.rect(-R * 0.8, -R * 1.0, R * 1.6, R * 0.16, C.ink, { r: 4, lw: 4 }); I.rect(-R * 0.5, -R * 1.12, R, R * 0.12, C.red, { lw: 0 }); }
        } else {
          c.scale(dir, 1);
          I.poly([R * 0.7, 0, R * 1.25, -R * 0.5, R * 1.1, 0, R * 1.25, R * 0.5], Ink.shade(col, -0.15), { lw: 5 });
          I.ellipse(0, 0, R * 0.9, R * 0.62, col, { lw: 6 });
          I.poly([-R * 0.1, -R * 0.55, R * 0.3, -R * 0.95, R * 0.4, -R * 0.5], Ink.shade(col, -0.15), { lw: 5 });
          if (v === 'closed') I.happyEye(-R * 0.45, -R * 0.12, R * 0.2, { lw: 5 });
          else I.eye(-R * 0.45, -R * 0.12, R * 0.21, -1, 0, { dir: true, lw: 4 });
          if (v === 'frown') I.arc(-R * 0.7, R * 0.3, R * 0.14, Math.PI + 0.5, Math.PI * 2 - 0.2, { lw: 4 });
          else I.arc(-R * 0.66, R * 0.08, R * 0.14, 0.3, Math.PI - 0.6, { lw: 4 });
          if (v === 'hat') { I.rect(-R * 0.55, -R * 1.12, R * 0.55, R * 0.42, C.ink, { r: 4, lw: 4 }); I.rect(-R * 0.75, -R * 0.74, R * 0.95, R * 0.14, C.ink, { r: 4, lw: 4 }); }
        }
        c.restore();
      }
      return {
        update() {},
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = 'rgba(255,255,255,.45)';
          for (let y = Math.floor(v.y / 100) * 100; y < v.y + v.h; y += 100) for (let x = Math.floor(v.x / 100) * 100 + ((y / 100) % 2) * 50; x < v.x + v.w; x += 100) { c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); }
          I.rect(AX - 10, AY - 14, AW + 20, AH + 28, 'rgba(255,255,255,.55)', { r: 36, lw: 7 });
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const hop = (picked >= 0 && i === odd) ? Math.abs(Math.sin(g.t * 12)) * 26 : Math.max(0, Math.sin(g.t * 6 + it.ph)) * 3;
            one(it, i === odd ? vr : null, hop);
          }
          if (picked >= 0) {
            const it = items[odd];
            I.circle(it.x, it.y, R * 1.35, null, { lw: 10, stroke: g.done === 'win' ? C.green : C.yellow });
            if (picked !== odd) {
              const p = items[picked];
              I.line(p.x - R * 0.7, p.y - R * 0.7, p.x + R * 0.7, p.y + R * 0.7, { lw: 14, color: C.red });
              I.line(p.x + R * 0.7, p.y - R * 0.7, p.x - R * 0.7, p.y + R * 0.7, { lw: 14, color: C.red });
            }
          }
        },
        down(x, y) {
          if (picked >= 0 || g.t < 0.4) return;
          let best = -1, bd = Math.max(cw, chh) * 0.62;
          items.forEach((it, i) => { const d = g.dist(x, y, it.x, it.y); if (d < bd) { bd = d; best = i; } });
          if (best < 0) return;
          picked = best;
          if (best === odd) { g.sfx('ding'); g.win(); g.burst(items[odd].x, items[odd].y, { n: 10, kind: 'star', color: C.yellow, speed: 420, size: 16 }); }
          else { g.sfx('buzz'); g.shake(8); g.lose(); }
        },
        _s: { odd, items }
      };
    }
  });

  // ======================================================================
  // PLUG IN: drag the plug to the socket.
  // ======================================================================
  OJ.def({
    id: 'plug', verb: 'Plug in', hint: 'drag', bg: '#ffe7bf', dur: 4, thumbT: 1.0,
    make(g) {
      const app = g.pick(['lamp', 'tv', 'toaster']);
      const FY = 1110;
      const sock = { x: g.level === 1 ? 570 : 590, y: g.level === 1 ? 800 : 560, s: g.level === 1 ? 1 : 0.82, by: 0 };
      if (g.level === 3) sock.by = sock.y = 680;
      const p = { x: g.rand(300, 420), y: FY - 46, held: false, vy: 0, in: false, inT: 0 };
      if (g.thumb) { p.x = 400; p.y = 780; p.held = true; }
      const A = { x: app === 'lamp' ? 150 : 170, y: FY - 12 };
      let dx = 0, dy = 0;
      const wall = g.pick(['#ffe7bf', '#d9f0ff', '#e8ffd9']);
      const prongTip = () => ({ x: p.x + 90, y: p.y });
      function socketY() { return sock.y; }
      function drawApp(on) {
        const c = I.ctx();
        if (app === 'lamp') {
          I.ellipse(150, FY - 6, 70, 16, C.dark, { lw: 6 });
          I.line(150, FY - 10, 150, 640, { lw: 12 }); I.line(150, FY - 10, 150, 640, { lw: 4, color: '#8a8597', still: true });
          if (on) {
            c.save(); c.globalAlpha = 0.35 + Math.sin(g.t * 20) * 0.05;
            I.poly([60, 660, 240, 660, 340, 1080, -40, 1080], C.yellow, { lw: 0 });
            c.restore();
            I.circle(150, 650, 34, C.yellow, { lw: 5 });
          }
          I.poly([70, 650, 230, 650, 196, 520, 104, 520], on ? '#fff2a8' : C.pink, { lw: 8 });
        } else if (app === 'tv') {
          I.rect(60, 920, 220, 190, '#a5653a', { r: 10, lw: 7 });
          I.rect(40, 690, 260, 210, C.dark, { r: 26, lw: 8 });
          I.rect(64, 712, 212, 166, on ? '#8fd6ff' : '#4a4458', { r: 16, lw: 6 });
          if (on) {
            I.circle(170, 795, 54, C.yellow, { lw: 6 });
            I.eye(150, 782, 12, 0, 0, { dir: true, lw: 3 }); I.eye(190, 782, 12, 0, 0, { dir: true, lw: 3 });
            I.arc(170, 808, 20, 0.3, Math.PI - 0.3, { lw: 5 });
          } else I.line(90, 740, 130, 730, { lw: 6, color: 'rgba(255,255,255,.3)' });
          I.line(120, 690, 90, 630, { lw: 6 }); I.line(220, 690, 250, 630, { lw: 6 });
        } else {
          I.rect(60, 940, 220, 170, '#a5653a', { r: 10, lw: 7 });
          const pop = on ? Math.min(1, g.t * 4 % 9) : 0;
          I.rect(105, 820 - (on ? 70 : 0), 60, 70, '#e8b77d', { r: 14, lw: 6 });
          I.rect(175, 820 - (on ? 90 : 0), 60, 70, '#e8b77d', { r: 14, lw: 6 });
          I.rect(70, 830, 200, 120, '#cfd4dc', { r: 30, lw: 8 });
          I.rect(96, 822, 76, 16, C.dark, { r: 6, lw: 0 }); I.rect(168, 822, 76, 16, C.dark, { r: 6, lw: 0 });
          I.circle(240, 890, 12, on ? C.red : C.dark, { lw: 5 });
          if (on) { I.eye(130, 880, 14, 0, -1, { dir: true }); I.eye(170, 880, 14, 0, -1, { dir: true }); I.arc(150, 900, 16, 0.3, Math.PI - 0.3, { lw: 5 }); }
          void pop;
        }
      }
      return {
        update(dt) {
          if (g.level === 3 && !p.in) sock.y = sock.by + Math.sin(g.t * 2.2) * 170;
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
              g.burst(sock.x - 20, sock.y, { n: 10, kind: 'star', colors: [C.yellow, C.white], speed: 460, size: 16 });
              g.win();
            }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = wall; c.fillRect(v.x, v.y, v.w, FY - v.y);
          c.fillStyle = 'rgba(30,26,36,.06)';
          for (let x = Math.floor(v.x / 80) * 80; x < v.x + v.w; x += 80) c.fillRect(x, v.y, 8, FY - v.y);
          c.fillStyle = '#c98d5a'; c.fillRect(v.x - 10, FY, v.w + 20, v.y + v.h - FY);
          I.rect(v.x - 10, FY - 24, v.w + 20, 28, C.white, { lw: 6 });
          I.line(v.x - 10, FY + 4, v.x + v.w + 10, FY + 4, { lw: 7 });
          drawApp(p.in);
          // socket plate
          const sx = sock.x, sy = socketY(), s = sock.s;
          c.save(); c.translate(sx, sy); c.scale(s, s);
          I.rect(-64, -96, 128, 192, C.white, { r: 22, lw: 7, shade: [6, 6] });
          I.rect(-40, -60, 80, 120, '#f1ece4', { r: 18, lw: 5 });
          I.rect(-22, -38, 14, 34, C.ink, { r: 5, lw: 0 }); I.rect(8, -38, 14, 34, C.ink, { r: 5, lw: 0 });
          I.circle(0, 30, 10, C.ink, { lw: 0 });
          c.restore();
          if (g.level === 3 && !p.in) { I.line(sx, sy - 96 * s, sx, sy - 300, { lw: 6, alpha: 0.4 }); }
          // cord
          const tail = { x: p.x - 58, y: p.y };
          const mx = (A.x + tail.x) / 2, my = Math.max(A.y, tail.y) + 60 + Math.max(0, 260 - Math.abs(tail.x - A.x) * 0.3);
          const cord = [A.x, A.y];
          for (let i = 1; i <= 12; i++) { const t = i / 12; cord.push((1 - t) * (1 - t) * A.x + 2 * (1 - t) * t * mx + t * t * tail.x, Math.min(FY - 6, (1 - t) * (1 - t) * A.y + 2 * (1 - t) * t * my + t * t * tail.y)); }
          I.path(cord, { lw: 16 }); I.path(cord, { lw: 7, color: '#5a5468', still: true });
          // plug
          if (p.held) I.shadow(p.x, FY - 6, 50, 0.12);
          c.save(); c.translate(p.x, p.y); c.scale(1.25, 1.25);
          I.rect(30, -18, 46, 12, '#d9d4c8', { r: 4, lw: 5 }); I.rect(30, 6, 46, 12, '#d9d4c8', { r: 4, lw: 5 });
          I.rect(-50, -40, 84, 80, C.white, { r: 18, lw: 7 });
          I.rect(-34, -26, 12, 52, 'rgba(30,26,36,.15)', { r: 5, lw: 0 });
          c.restore();
          if (p.in && p.inT < 0.35) I.star(sock.x - 20, sock.y, 70 * (1 - p.inT * 2), C.yellow, { lw: 5, points: 8 });
        },
        down(x, y) {
          if (p.in) return;
          if (g.dist(x, y, p.x, p.y) < 130) { p.held = true; dx = p.x - x; dy = p.y - y; p.vy = 0; g.sfx('tap'); }
        },
        move(x, y) { if (p.held) { p.x = g.clamp(x + dx * 0.5, 60, 660); p.y = g.clamp(y + dy * 0.5, 200, FY - 46); } },
        up() { if (p.held) { p.held = false; p.vy = 0; } },
        _s: { p, sock }
      };
    }
  });

  // ======================================================================
  // STOP: stop the needle in the green.
  // ======================================================================
  OJ.def({
    id: 'stop', verb: 'Stop', hint: 'tap', bg: '#a7d3e0', dur: 4, thumbT: 1.0,
    make(g) {
      const CX = 360, CY = 760, R = 250;
      const A0 = Math.PI * 1.08, A1 = Math.PI * 1.92;
      const W = [0.44, 0.31, 0.22][g.level - 1];
      const gc = g.rand(A0 + W / 2 + 0.12, A1 - W / 2 - 0.12);
      const pass = [1.1, 0.8, 0.6][g.level - 1];
      // start the needle away from the green
      const gu = (gc - A0) / (A1 - A0);
      const off = gu > 0.5 ? 0 : 1;
      let u = off, dirU = off ? -1 : 1;
      let stopped = false, ang = A0 + (A1 - A0) * u, stopT = 0;
      const shell = g.pick(['#e0a94a', '#c9cdd6', '#d96c4a']);
      return {
        update(dt) {
          if (!stopped) {
            u += dirU * dt / pass;
            if (u > 1) { u = 2 - u; dirU = -1; g.sfx('tick'); }
            if (u < 0) { u = -u; dirU = 1; g.sfx('tick'); }
            ang = A0 + (A1 - A0) * u;
          } else stopT += dt;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // pipes
          c.fillStyle = 'rgba(30,26,36,.06)';
          for (let y = Math.floor(v.y / 70) * 70; y < v.y + v.h; y += 70) c.fillRect(v.x, y, v.w, 4);
          I.rect(v.x - 20, 1080, v.w + 40, 70, '#b4b9c6', { lw: 8 });
          I.rect(CX - 40, CY + R - 20, 80, 340, '#b4b9c6', { lw: 8 });
          I.rect(CX - 62, 1050, 124, 130, '#9aa0ae', { r: 16, lw: 8 });
          for (const bx of [CX - 44, CX + 44]) I.circle(bx, 1115, 9, '#6e7382', { lw: 4 });
          I.rect(v.x - 20, 1180, v.w + 40, v.y + v.h - 1180 + 20, '#7d8697', { lw: 0 });
          I.line(v.x - 20, 1180, v.x + v.w + 20, 1180, { lw: 7 });
          // steam on a miss
          if (g.done === 'lose') {
            for (let i = 0; i < 4; i++) {
              const k = (stopT * 2 + i * 0.25) % 1;
              I.circle(CX + 80 + k * 140, 1060 - k * 220, 30 + k * 50, C.white, { lw: 5, alpha: 1 - k });
            }
          }
          // gauge
          I.circle(CX, CY, R + 46, shell, { lw: 9, shade: [0, 12] });
          I.circle(CX, CY, R + 10, C.white, { lw: 7 });
          // green slice
          const glow = g.done === 'win' ? 0.6 + Math.sin(g.t * 20) * 0.3 : 1;
          const pts = [CX, CY];
          for (let i = 0; i <= 10; i++) { const a = gc - W / 2 + W * i / 10; pts.push(CX + Math.cos(a) * (R - 16), CY + Math.sin(a) * (R - 16)); }
          c.save(); c.globalAlpha = glow;
          I.poly(pts, C.green, { lw: 6, smooth: false });
          c.restore();
          // ticks
          for (let i = 0; i <= 16; i++) {
            const a = A0 + (A1 - A0) * i / 16, big = i % 4 === 0;
            I.line(CX + Math.cos(a) * (R - (big ? 50 : 30)), CY + Math.sin(a) * (R - (big ? 50 : 30)), CX + Math.cos(a) * (R - 8), CY + Math.sin(a) * (R - 8), { lw: big ? 8 : 5 });
          }
          I.rect(CX - 70, CY + 80, 140, 60, '#f1ece4', { r: 12, lw: 5 });
          I.line(CX - 40, CY + 110, CX + 40, CY + 110, { lw: 6, color: 'rgba(30,26,36,.3)' });
          // needle
          const qa = ang + (g.done === 'lose' ? Math.sin(stopT * 60) * 0.04 * Math.max(0, 1 - stopT) : 0);
          const nx = CX + Math.cos(qa) * (R - 30), ny = CY + Math.sin(qa) * (R - 30);
          I.poly([CX + Math.cos(qa + 1.57) * 14, CY + Math.sin(qa + 1.57) * 14, nx, ny, CX + Math.cos(qa - 1.57) * 14, CY + Math.sin(qa - 1.57) * 14, CX - Math.cos(qa) * 40, CY - Math.sin(qa) * 40], C.red, { lw: 6 });
          I.circle(CX, CY, 30, C.dark, { lw: 6 });
          I.circle(CX, CY, 10, shell, { lw: 0 });
          for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3; I.circle(CX + Math.cos(a) * (R + 28), CY + Math.sin(a) * (R + 28), 8, Ink.shade(shell, -0.2), { lw: 4 }); }
        },
        down() {
          if (stopped || g.t < 0.5) return;
          stopped = true;
          const hit = Math.abs(ang - gc) <= W / 2 + 0.03;
          g.sfx('click');
          if (hit) { g.win(); g.sfx('ding', 0.04); g.burst(CX + Math.cos(gc) * R * 0.7, CY + Math.sin(gc) * R * 0.7, { n: 12, kind: 'star', color: C.yellow, speed: 460, size: 18 }); }
          else { g.lose(); g.hiss(0.6, { f: 3000, type: 'highpass', vol: 0.3 }); g.shake(10); }
        },
        _s: { get ang() { return ang; }, gc, W }
      };
    }
  });

  // ======================================================================
  // BONK: bonk the critters as they pop up.
  // ======================================================================
  OJ.def({
    id: 'bonk', verb: 'Bonk', hint: 'tap', bg: '#86d46b', dur: 4.5, thumbT: 1.35,
    make(g) {
      const need = [3, 4, 5][g.level - 1];
      const UP = [1.0, 0.85, 0.7][g.level - 1];
      const EVERY = [0.42, 0.36, 0.3][g.level - 1];
      const holes = [];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) holes.push({ x: 170 + i * 190, y: 500 + j * 230 });
      const moles = [];
      let t = 0.85, normals = 0;
      while (t < g.dur - 0.2) {
        const busy = moles.filter(m => m.t0 + UP + 0.1 > t).map(m => m.h);
        const free = holes.map((_, i) => i).filter(i => busy.indexOf(i) < 0);
        if (free.length) {
          const hat = g.level === 3 && normals >= 2 && g.chance(0.3);
          if (!hat) normals++;
          moles.push({ h: g.pick(free), t0: t, hat, hit: false, hitT: 0, col: g.pick(['#b07a4a', '#9a6a44', '#c48a56']) });
        }
        t += EVERY * g.rand(0.8, 1.15);
      }
      if (g.thumb) { moles[0].t0 = 0.6; moles[1].t0 = 0.9; }
      let count = 0, mallet = null;
      function height(m) {
        if (m.hit) return Math.max(0, 1 - m.hitT * 3);
        const a = g.t - m.t0;
        if (a < 0 || a > UP) return 0;
        return Math.min(1, a / 0.12, (UP - a) / 0.14);
      }
      return {
        update(dt) {
          for (const m of moles) if (m.hit) m.hitT += dt;
          if (mallet) mallet.t += dt;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = 'rgba(255,255,255,.12)';
          for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w; x += 120) c.fillRect(x, v.y, 60, v.h);
          // fence at the top
          I.rect(v.x - 10, 300, v.w + 20, 22, '#f0c48e', { lw: 6 });
          for (let x = Math.floor(v.x / 90) * 90; x < v.x + v.w; x += 90) I.rect(x + 20, 250, 30, 110, '#f0c48e', { r: 12, lw: 6 });
          // tally
          for (let i = 0; i < need; i++) {
            const x = 360 + (i - (need - 1) / 2) * 64;
            I.circle(x, 400, 22, i < count ? C.yellow : 'rgba(30,26,36,.18)', { lw: i < count ? 6 : 0 });
            if (i < count) I.star(x, 400, 13, C.white, { lw: 0 });
          }
          for (let hi = 0; hi < holes.length; hi++) {
            const H = holes[hi];
            I.ellipse(H.x, H.y, 86, 30, '#4a2f1e', { lw: 7 });
            const m = moles.filter(mm => mm.h === hi && (height(mm) > 0 || (mm.hit && mm.hitT < 0.5)))[0];
            if (m) {
              const h = height(m);
              c.save(); c.beginPath(); c.rect(H.x - 120, H.y - 260, 240, 260); c.clip();
              const my = H.y + 84 - h * 160;
              const sq = m.hit ? 0.25 : 0;
              c.save(); c.translate(H.x, my); c.scale(1 + sq, 1 - sq);
              I.ellipse(0, 0, 62, 78, m.col, { lw: 7 });
              I.ellipse(0, 30, 40, 40, '#e8c49a', { lw: 0 });
              if (m.hit) { I.deadEye(-22, -24, 13); I.deadEye(22, -24, 13); }
              else { I.eye(-22, -24, 15, g.ptr.x - H.x, g.ptr.y - my, { dir: true }); I.eye(22, -24, 15, g.ptr.x - H.x, g.ptr.y - my, { dir: true }); }
              I.ellipse(0, -2, 14, 10, C.pink, { lw: 4 });
              I.rect(-10, 8, 20, 18, C.white, { r: 3, lw: 4 });
              if (m.hat) {
                I.ellipse(0, -58, 66, 44, C.yellow, { lw: 7 });
                I.rect(-76, -44, 152, 18, C.yellow, { r: 8, lw: 6 });
                I.line(0, -98, 0, -48, { lw: 5, color: '#d9a400' });
              }
              c.restore();
              c.restore();
              if (m.hit && m.hitT < 0.5) {
                for (let k = 0; k < 3; k++) { const a = g.t * 8 + k * 2.1; I.star(H.x + Math.cos(a) * 60, H.y - 120 + Math.sin(a) * 16, 14, C.yellow, { lw: 4 }); }
              }
            }
            // front lip of the hole
            c.save(); c.beginPath(); c.rect(H.x - 110, H.y, 220, 60); c.clip();
            I.ellipse(H.x, H.y, 96, 38, '#8a5a3a', { lw: 7 });
            I.ellipse(H.x, H.y - 4, 84, 28, '#4a2f1e', { lw: 0 });
            c.restore();
          }
          if (mallet && mallet.t < 0.25) {
            const k = Math.min(1, mallet.t / 0.06);
            c.save(); c.translate(mallet.x + 40, mallet.y - 30); c.rotate(g.lerp(-1.0, 0.1, k) + (mallet.clang ? -Math.min(0.8, mallet.t * 6) : 0));
            c.globalAlpha = mallet.t > 0.17 ? 1 - (mallet.t - 0.17) / 0.08 : 1;
            I.rect(-8, -10, 16, 160, '#c98d5a', { r: 6, lw: 6 });
            I.rect(-70, -60, 140, 70, C.red, { r: 18, lw: 8 });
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
            mallet.clang = true;
            g.beep(1800, 0.25, { type: 'square', vol: 0.1, lp: 6000 }); g.beep(2400, 0.2, { type: 'sine', vol: 0.1 });
            return;
          }
          best.hit = true; best.hitT = 0; count++;
          g.sfx('thud'); g.sfx('boing', 0.03); g.shake(8); g.vibrate(10);
          const H = holes[best.h];
          g.burst(H.x, H.y - 120, { n: 6, kind: 'star', color: C.yellow, speed: 360, size: 14 });
          if (count >= need && !g.done) g.win();
        },
        _s: { moles, holes, height }
      };
    }
  });

  // ======================================================================
  // REPEAT: watch the pads sing, then sing it back.
  // ======================================================================
  OJ.def({
    id: 'repeat', verb: 'Repeat', hint: 'tap', bg: '#2f2a45', dur: 5.6, thumbT: 1.15,
    make(g) {
      const steps = [2, 3, 4][g.level - 1];
      const STEP = [0.5, 0.46, 0.42][g.level - 1], ON = STEP * 0.72, T0 = 1.0;
      const pads = [
        { x: 205, y: 590, col: C.red, f: 523.25 }, { x: 515, y: 590, col: C.sky, f: 659.25 },
        { x: 205, y: 900, col: C.yellow, f: 783.99 }, { x: 515, y: 900, col: C.green, f: 1046.5 }
      ];
      const seq = [];
      for (let i = 0; i < steps; i++) { let k; do { k = g.randi(0, 3); } while (seq.length && k === seq[seq.length - 1]); seq.push(k); }
      const tIn = T0 + steps * STEP;
      let played = -1, idx = 0, wrong = -1;
      const lit = [0, 0, 0, 0];
      function sing(k, d) { g.beep(pads[k].f, d, { type: 'square', vol: 0.12, lp: 3200 }); g.beep(pads[k].f / 2, d, { type: 'triangle', vol: 0.12 }); }
      return {
        update(dt) {
          for (let i = 0; i < 4; i++) lit[i] = Math.max(0, lit[i] - dt);
          if (g.t >= T0 && g.t < tIn) {
            const k = Math.floor((g.t - T0) / STEP);
            if (k > played) { played = k; sing(seq[k], ON); lit[seq[k]] = ON; }
          }
          if (g.done === 'win') for (let i = 0; i < 4; i++) if (Math.sin(g.t * 14 + i * 1.6) > 0.6) lit[i] = 0.05;
        },
        draw() {
          const c = I.ctx();
          const grd = c.createRadialGradient(360, 740, 40, 360, 740, 600);
          grd.addColorStop(0, 'rgba(139,92,246,.35)'); grd.addColorStop(1, 'rgba(139,92,246,0)');
          c.fillStyle = grd; c.fillRect(g.view.x, g.view.y, g.view.w, g.view.h);
          // progress dots
          for (let i = 0; i < steps; i++) {
            const x = 360 + (i - (steps - 1) / 2) * 56;
            I.circle(x, 300, 18, i < idx ? C.yellow : 'rgba(255,255,255,.2)', { lw: i < idx ? 5 : 0 });
          }
          if (g.t >= tIn && !g.done) {
            const k = Math.min(1, (g.t - tIn) * 6);
            c.save(); c.translate(360, 380); c.scale(g.ease.back(k), g.ease.back(k));
            I.rect(-70, -34, 140, 68, C.white, { r: 34, lw: 6 });
            I.text('GO', 0, 4, 46, C.ink, { lw: 0, shade: false });
            c.restore();
          }
          for (let i = 0; i < 4; i++) {
            const p = pads[i], on = lit[i] > 0;
            const s = on ? 1.06 : 1;
            c.save(); c.translate(p.x, p.y); c.scale(s, s);
            I.rect(-135, -135, 270, 270, on ? Ink.shade(p.col, 0.25) : Ink.shade(p.col, -0.45), { r: 44, lw: 9, shade: on ? false : [0, 10] });
            if (on) { c.save(); c.globalAlpha = 0.35; I.rect(-150, -150, 300, 300, null, { r: 54, lw: 14, stroke: p.col }); c.restore(); }
            const ec = on ? C.ink : 'rgba(30,26,36,.7)';
            if (wrong === i) { I.deadEye(-42, -24, 20); I.deadEye(42, -24, 20); I.arc(0, 64, 30, Math.PI + 0.4, Math.PI * 2 - 0.4, { lw: 8 }); }
            else if (on) {
              I.happyEye(-42, -24, 22); I.happyEye(42, -24, 22);
              I.ellipse(0, 40, 30, 34, '#7a1f2b', { lw: 6 });
            } else {
              I.circle(-42, -24, 9, ec, { lw: 0 }); I.circle(42, -24, 9, ec, { lw: 0 });
              I.line(-20, 40, 20, 40, { lw: 7, color: ec });
            }
            c.restore();
          }
        },
        down(x, y) {
          if (g.t < tIn || g.done) return;
          let k = -1;
          pads.forEach((p, i) => { if (Math.abs(x - p.x) < 150 && Math.abs(y - p.y) < 150) k = i; });
          if (k < 0) return;
          lit[k] = 0.22;
          if (k === seq[idx]) {
            sing(k, 0.2); idx++;
            if (idx >= steps) { g.win(); g.burst(360, 745, { n: 14, kind: 'star', colors: [C.yellow, C.white], speed: 600, size: 16 }); }
          } else {
            wrong = k; g.sfx('buzz'); g.shake(10);
            lit[seq[idx]] = 0.8;
            g.lose();
          }
        },
        _s: { seq, get tIn() { return tIn; }, pads }
      };
    }
  });
})();
