'use strict';
/* Odd Jobs, pack A: pop, slice, stack, shell, count, odd, plug, stop, bonk, repeat. */
(() => {
  const C = Ink.C;
  const I = Ink;
  // inks: T(dark, light) densities, see DESIGN.md
  const T = Press.tone;
  const PAPER = T(0, 0), A = T(1, 0), B = T(0, 1), AB = T(1, 1);
  const inkA = (d) => T(d, 0), inkB = (d) => T(0, d);
  // some of the staff, n of them, repeats allowed when the cast is small
  function staff(g, n, f) {
    const ids = g.cast.ids(Object.assign({ noBoss: true }, f || {}));
    if (!ids.length) return [];
    const out = [], pool = g.shuffle(ids.slice());
    for (let i = 0; i < n; i++) out.push(pool[i % pool.length]);
    return out;
  }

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
    id: 'pop', verb: 'Pop', hint: 'tap', bg: T(0.22, 0), inks: ['blue', 'pink'], dur: 4, thumbT: 1.2,
    make(g) {
      const n = [3, 4, 5][g.level - 1];
      const cols = g.shuffle([B, AB, T(0.4, 1), B, AB]);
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
          I.circle(sun.x, 260, 70, inkB(0.55), { lw: 0 });
          cloud(140, 420, 1, PAPER); cloud(560, 640, 0.8, PAPER); cloud(260, 860, 0.7, PAPER);
          for (const b of bs) {
            if (b.popped) {
              if (b.pt < 0.16) {
                const k = b.pt / 0.16;
                I.star(b.x, b.y, 90 + 70 * k, null, { lw: 9 * (1 - k) + 2, points: 9, inner: 0.55, still: true });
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
            I.poly([x - 12, y + 96, x + 12, y + 96, x, y + 78], b.col, { lw: 5 });
            I.ellipse(x, y, 70, 84, b.col, { lw: 7 });
            I.ellipse(x - 30, y - 34, 13, 24, PAPER, { lw: 0, rot: 0.5, still: true });
            c.restore();
          }
          // rooftops along the bottom, balloons rise from behind them
          const top = 1150;
          c.fillStyle = inkA(0.55); c.fillRect(v.x - 10, top + 40, v.w + 20, v.y + v.h - top);
          for (let i = -2; i < 12; i++) {
            const hx = Math.floor(v.x / 160) * 160 + i * 160, hh = 60 + ((i * 37) % 5) * 14;
            I.rect(hx + 10, top - hh + 40, 130, hh + 60, i % 2 ? PAPER : inkB(0.3), { lw: 6 });
            I.poly([hx, top - hh + 44, hx + 75, top - hh - 20, hx + 150, top - hh + 44], i % 3 ? A : B, { lw: 6 });
            I.rect(hx + 55, top - hh + 70, 36, 40, inkA(0.35), { lw: 5 });
          }
          I.line(v.x - 10, top + 100, v.x + v.w + 10, top + 100, { lw: 7 });
        },
        down(x, y) {
          let best = null, bd = 105;
          for (const b of bs) { if (b.popped || b.away) continue; const d = g.dist(x, y, b.x, b.y); if (d < bd) { bd = d; best = b; } }
          if (!best) return;
          best.popped = true; best.pt = 0;
          g.sfx('pop'); g.shake(6); g.vibrate(8);
          g.burst(best.x, best.y, { n: 12, kind: 'confetti', colors: [best.col, PAPER, A], speed: 620, size: 16, grav: 900 });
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
    if (kind === 'melon') {
      if (cut) {
        I.circle(0, 0, r, A, { lw: 7 });
        I.circle(0, 0, r * 0.88, PAPER, { lw: 0 });
        I.circle(0, 0, r * 0.8, B, { lw: 0 });
        for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4; I.ellipse(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 6, 10, A, { lw: 0, rot: a }); }
      } else {
        I.circle(0, 0, r, A, { lw: 7 });
        for (let i = -2; i <= 2; i++) I.path([i * r * 0.36, -r * 0.92, i * r * 0.46 + 8, 0, i * r * 0.36, r * 0.92], { lw: 9, color: PAPER, still: true });
        I.circle(0, 0, r, null, { lw: 7 });
      }
    } else if (kind === 'orange') {
      if (cut) {
        I.circle(0, 0, r, B, { lw: 7 });
        I.circle(0, 0, r * 0.86, PAPER, { lw: 0 });
        I.circle(0, 0, r * 0.78, inkB(0.65), { lw: 0 });
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; I.line(0, 0, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, { lw: 4, color: PAPER }); }
      } else {
        I.circle(0, 0, r, B, { lw: 7 });
        for (let i = 0; i < 9; i++) I.circle(Math.cos(i * 2.4) * r * 0.55, Math.sin(i * 2.4) * r * 0.55, 3, inkA(0.6), { lw: 0, still: true });
        I.ellipse(10, -r - 6, 22, 10, A, { lw: 5, rot: -0.4 });
      }
    } else if (kind === 'apple') {
      if (cut) {
        I.circle(0, 0, r, T(0.35, 1), { lw: 7 });
        I.circle(0, 0, r * 0.88, PAPER, { lw: 0 });
        I.ellipse(-12, 0, 6, 11, A, { lw: 0 }); I.ellipse(12, 0, 6, 11, A, { lw: 0 });
      } else {
        I.poly([0, -r * 0.8, r * 0.7, -r * 0.95, r, -r * 0.2, r * 0.8, r * 0.7, 0, r, -r * 0.8, r * 0.7, -r, -r * 0.2, -r * 0.7, -r * 0.95], T(0.35, 1), { lw: 7, smooth: true });
        I.line(0, -r * 0.8, 8, -r * 1.2, { lw: 7 });
        I.ellipse(30, -r * 1.08, 24, 11, A, { lw: 5, rot: -0.3 });
        I.ellipse(-r * 0.4, -r * 0.35, r * 0.12, r * 0.22, PAPER, { lw: 0, rot: 0.5, still: true });
      }
    } else if (kind === 'coconut') {
      if (cut) {
        I.circle(0, 0, r, inkA(0.75), { lw: 7 });
        I.circle(0, 0, r * 0.84, PAPER, { lw: 0 });
        I.circle(0, 0, r * 0.55, inkB(0.2), { lw: 4 });
      } else {
        I.circle(0, 0, r, inkA(0.55), { lw: 7 });
        for (let i = 0; i < 12; i++) { const a = i * 0.52; I.line(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, Math.cos(a + 0.2) * r * 0.75, Math.sin(a + 0.2) * r * 0.75, { lw: 3, color: A }); }
        I.circle(-14, -18, 8, A, { lw: 0 }); I.circle(14, -18, 8, A, { lw: 0 }); I.circle(0, 4, 8, A, { lw: 0 });
      }
    } else { // kiwi
      if (cut) {
        I.circle(0, 0, r, T(0.5, 0.5), { lw: 7 });
        I.circle(0, 0, r * 0.88, inkA(0.45), { lw: 0 });
        I.circle(0, 0, r * 0.32, PAPER, { lw: 0 });
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; I.ellipse(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, 4, 7, A, { lw: 0, rot: a }); }
      } else {
        I.ellipse(0, 0, r * 1.1, r * 0.9, T(0.5, 0.5), { lw: 7 });
        for (let i = 0; i < 14; i++) I.circle(Math.cos(i * 2.1) * r * 0.7, Math.sin(i * 2.1) * r * 0.6, 3, A, { lw: 0, still: true });
      }
    }
  }
  const FLESH = { melon: B, orange: B, apple: PAPER, coconut: PAPER, kiwi: inkA(0.45) };

  OJ.def({
    id: 'slice', verb: 'Slice', hint: 'swipe', bg: T(0, 0.16), inks: ['green', 'orange'], dur: 4, thumbT: 1.3,
    make(g) {
      // at level 3 a coworker's head gets tossed up too: do not slice it
      const headId = staff(g, 1)[0];
      const pup = headId ? g.cast.puppet(headId) : null;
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
          g.sfx('boing'); g.shake(10);
          if (pup) { g.speak(pup, { n: 2, pitch: 1.5, rate: 1.4 }); pup.kick(6); }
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
          if (pup) pup.update(dt);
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
          c.fillStyle = inkB(0.3);
          for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w; x += 120) c.fillRect(x, v.y, 60, 1150 - v.y);
          I.rect(60, 330, 240, 24, A, { r: 6, lw: 6 });
          I.rect(90, 260, 50, 70, PAPER, { r: 10, lw: 5 }); I.rect(160, 280, 60, 50, inkA(0.4), { r: 10, lw: 5 }); I.circle(256, 300, 28, B, { lw: 5 });
          c.fillStyle = inkA(0.45); c.fillRect(v.x - 10, 1150, v.w + 20, v.y + v.h - 1150);
          I.line(v.x - 10, 1150, v.x + v.w + 10, 1150, { lw: 8 });
          I.rect(170, 1120, 380, 50, PAPER, { r: 18, lw: 7 });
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
              if (pup) g.cast.head(c, pup, 0, 0, it.r * 2.3, { open: it.cut ? Math.max(0.7, pup.open) : 0.45 });
              else I.circle(0, 0, it.r, PAPER, { lw: 7 });
            } else fruit(it.kind, it.r, false);
            c.restore();
          }
          if (trail.length > 1) {
            const pts = [];
            for (const p of trail) pts.push(p.x, p.y);
            c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
            c.strokeStyle = A; c.lineWidth = 26; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke();
            c.strokeStyle = PAPER; c.lineWidth = 14; c.stroke();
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
    id: 'stack', verb: 'Stack', hint: 'tap', bg: T(0.16, 0), inks: ['federal', 'yellow'], dur: 4.5, thumbT: 1.2,
    make(g) {
      const drops = g.level === 1 ? 1 : 2;
      const BW = [270, 245, 205][g.level - 1], BH = 118, BASE = 1070;
      const rate = [2.0, 2.5, 3.2][g.level - 1];
      const cols = g.shuffle([B, inkA(0.4), T(0.35, 1), PAPER, B]);
      const labels = g.shuffle(['FILES', 'TAX', 'MISC', '1987', 'Q3', 'OLD', 'MEMOS', 'KEEP']);
      const stack = [{ x: 360 + g.rand(-30, 30), col: cols[0], sq: 0, face: labels[0] }];
      let dropped = 0;
      let cur = null, spawnAt = 0;
      function spawn() {
        cur = { x: 360, y: 350, ph: g.rand(Math.PI * 2), st: 'slide', vy: 0, vx: 0, rot: 0, col: cols[(stack.length) % cols.length], face: labels[stack.length % labels.length] };
      }
      spawn();
      if (g.thumb) { cur.ph = 0.35; }
      const topY = () => BASE - stack.length * BH; // y of top surface
      // an archive box with a lid, a label and a hand hole
      function block(x, y, col, label, mood, rot, sq) {
        const c = I.ctx();
        c.save(); c.translate(x, y + BH / 2); c.rotate(rot || 0); c.scale(1 + (sq || 0), 1 - (sq || 0));
        I.rect(-BW / 2, -BH / 2 + 10, BW, BH - 10, col, { r: 6, lw: 7 });
        I.rect(-BW / 2 - 8, -BH / 2, BW + 16, 30, col === PAPER ? inkA(0.3) : col, { r: 5, lw: 7 });
        I.rect(-BW * 0.3, -BH / 2 + 46, BW * 0.6, 42, PAPER, { r: 3, lw: 5 });
        I.text(label, 0, -BH / 2 + 69, 28, A, { lw: 0, shade: false, font: 'ui', weight: '700' });
        I.rect(BW / 2 - 50, -BH / 2 + 56, 30, 16, A, { r: 8, lw: 0 });
        I.rect(-BW / 2 + 20, -BH / 2 + 56, 30, 16, A, { r: 8, lw: 0 });
        void mood;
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
                g.burst(stack[stack.length - 1].x, ty, { n: 8, kind: 'puff', color: PAPER, speed: 260, size: 22, grav: -100, life: 0.5 });
                if (dropped >= drops) { g.win(); g.burst(360, ty - 60, { n: 10, kind: 'star', color: B, speed: 420, size: 18 }); }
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
          c.fillStyle = PAPER;
          for (let y = Math.floor(v.y / 90) * 90; y < BASE; y += 90) for (let x = Math.floor(v.x / 90) * 90 + ((y / 90) % 2) * 45; x < v.x + v.w; x += 90) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
          c.fillStyle = T(0.55, 0.35); c.fillRect(v.x - 10, BASE + 10, v.w + 20, v.y + v.h - BASE);
          I.line(v.x - 10, BASE + 10, v.x + v.w + 10, BASE + 10, { lw: 8 });
          I.ellipse(stack[0].x, BASE + 14, 210, 26, PAPER, { lw: 7 });
          // rail and trolley
          I.line(v.x - 10, 232, v.x + v.w + 10, 232, { lw: 12 });
          I.line(v.x - 10, 232, v.x + v.w + 10, 232, { lw: 4, color: PAPER, still: true });
          const tx = cur ? (cur.st === 'slide' ? cur.x : cur.tx || cur.x) : 360;
          if (cur && cur.st !== 'slide' && cur.tx == null) cur.tx = cur.x;
          I.rect(tx - 50, 210, 100, 46, A, { r: 12, lw: 6 });
          if (cur && cur.st === 'slide') {
            I.line(tx, 256, tx, 350, { lw: 6 });
            I.poly([tx - 30, 350, tx + 30, 350, tx, 330], A, { lw: 5 });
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
    id: 'shell', verb: 'Which one', hint: 'tap', bg: T(0.5, 0), inks: ['teal', 'pink'], dur: 5, thumbT: 0.5,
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
      const col = B;
      // a coworker hides under one of the cups
      const who = staff(g, 1)[0];
      const pup = who ? g.cast.puppet(who) : null;
      return {
        update(dt) {
          if (pup) pup.update(dt);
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
          I.ellipse(360, Y - 10, 400, 150, inkA(0.22), { lw: 0, still: true });
          // table edge
          c.fillStyle = T(0.85, 0.4); c.fillRect(v.x - 10, 1080, v.w + 20, v.y + v.h - 1080);
          I.line(v.x - 10, 1080, v.x + v.w + 10, 1080, { lw: 8 });
          c.fillStyle = PAPER; c.fillRect(v.x, 1094, v.w, 8);
          // critter
          const hc = cups[hid];
          const won = g.done === 'win', hop = won ? Math.abs(Math.sin(g.t * 10)) * 30 : 0;
          if (hc.lift > 0.05) {
            const bx = hc.x, by = Y - 64 - hop;
            I.shadow(bx, Y + 2, 56);
            if (pup) g.cast.head(c, pup, bx, by, 128);
            else I.circle(bx, by, 50, B, { lw: 6 });
          }
          const order = cups.slice().sort((a, b) => a.dy - b.dy);
          for (const cp of order) {
            const x = cp.x, base = Y + cp.dy * 0.5, up = cp.lift * 190;
            const s = 1 + cp.dy / 600;
            I.shadow(x, Y + 6 + cp.dy * 0.5, (CW + 20) * s, 0.25 * (1 - cp.lift * 0.6));
            c.save(); c.translate(x, base - up); c.scale(s, s);
            const sel = picked === cp.id;
            const cc = sel && g.done === 'lose' ? AB : col;
            I.poly([-CW - 8, 0, CW + 8, 0, CW - 18, -190, -(CW - 18), -190], cc, { lw: 8 });
            I.rect(-CW - 14, -26, (CW + 14) * 2, 28, T(0.45, 1), { r: 10, lw: 7 });
            I.rect(-(CW - 14), -198, (CW - 14) * 2, 22, PAPER, { r: 8, lw: 6 });
            I.line(-CW + 24, -160, -CW + 6, -40, { lw: 9, color: PAPER });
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
          if (best.id === hid) { g.win(); g.sfx('sparkle'); g.burst(best.x, Y - 120, { n: 12, kind: 'star', color: B, speed: 480, size: 18 }); if (pup) { g.speak(pup, { n: 2, pitch: 1.2 }); pup.kick(5); } }
          else { g.lose(); g.shake(8); }
        },
        _s: { cups, hid, T0, swaps, D }
      };
    }
  });

  // ======================================================================
  // HOW MANY: count the staff who vault the barrier.
  // ======================================================================
  OJ.def({
    id: 'count', verb: 'How many', hint: 'tap', bg: T(0, 0.2), inks: ['federal', 'orange'], dur: 5.5, thumbT: 1.65,
    make(g) {
      const rng = [[3, 4], [4, 6], [5, 7]][g.level - 1];
      const N = g.randi(rng[0], rng[1]);
      const gap = [0.36, 0.3, 0.25][g.level - 1];
      const V = 780, GY = 1000, FX = 360;
      const sheep = [];
      const who = staff(g, N);
      let t = 1.0;
      for (let i = 0; i < N; i++) {
        sheep.push({ ts: t, ph: g.rand(6), id: who[i], h: g.rand(270, 320) });
        t += g.level === 3 ? gap * g.rand(0.55, 1.5) : gap * g.rand(0.85, 1.15);
      }
      const tb = sheep[N - 1].ts + (FX + 260 + 120) / V;
      const off = g.randi(0, 2);
      let opts = [N - off, N - off + 1, N - off + 2];
      if (opts[0] < 1) opts = [1, 2, 3];
      const btn = opts.map((n, i) => ({ n, x: 180 + i * 180, y: 600, st: 0 }));
      let chosen = null;
      const posX = (s) => -140 + V * (g.t - s.ts);
      function drawSheep(x, y, s, ph, run) {
        const c = I.ctx();
        if (!s.id) { I.circle(x, y - 60, 50, B, { lw: 6 }); return; }
        const d = g.cast.def(s.id);
        const bob = run ? Math.abs(Math.sin(ph * 11)) * 10 : 0;
        const tilt = run ? Math.sin(ph * 11) * 0.05 + 0.06 : -0.25;
        g.cast.draw(c, s.id, x, y - bob, s.h, { tilt, flip: (d.face || 1) < 0, shadow: false, nod: run ? 0 : 0.2 });
      }
      return {
        update(dt) {
          for (const b of btn) b.st = Math.min(1, b.st + dt * 6 * (g.t > tb ? 1 : 0));
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // a lobby: wall panels, a clock, the floor, a barrier to vault
          c.fillStyle = inkB(0.38);
          for (let x = Math.floor(v.x / 180) * 180; x < v.x + v.w; x += 180) c.fillRect(x, v.y, 8, GY - v.y);
          I.circle(560, 300, 58, PAPER, { lw: 7 });
          I.line(560, 300, 560, 262, { lw: 6 }); I.line(560, 300, 586, 312, { lw: 6 });
          c.fillStyle = inkA(0.35); c.fillRect(v.x - 10, GY, v.w + 20, v.y + v.h - GY);
          I.line(v.x - 10, GY, v.x + v.w + 10, GY, { lw: 7 });
          for (const fx of [FX - 70, FX + 70]) I.rect(fx - 14, GY - 150, 28, 160, A, { r: 6, lw: 6 });
          I.rect(FX - 120, GY - 130, 240, 24, B, { r: 8, lw: 6 });
          I.rect(FX - 120, GY - 76, 240, 24, B, { r: 8, lw: 6 });
          for (const s of sheep) {
            if (g.t < s.ts) continue;
            const x = posX(s);
            if (x > v.x + v.w + 160) continue;
            let y = GY;
            if (x > FX - 190 && x < FX + 190) y -= Math.sin(Math.PI * (x - (FX - 190)) / 380) * 200;
            drawSheep(x, y, s, g.t + s.ph, y === GY);
          }
          if (g.t > tb || g.thumb) {
            for (const b of btn) {
              const k = g.thumb ? 1 : g.ease.back(b.st);
              if (k <= 0) continue;
              c.save(); c.translate(b.x, b.y); c.scale(k, k);
              let col = PAPER, tc = A;
              if (chosen) { if (b.n === N) col = B; else if (b === chosen) { col = A; tc = PAPER; } }
              const shake = chosen === b && b.n !== N ? Math.sin(g.t * 50) * 6 : 0;
              I.rect(-66 + shake, -62, 148, 148, A, { r: 8, lw: 0, still: true });
              I.rect(-74 + shake, -74, 148, 148, col, { r: 8, lw: 7 });
              I.text(String(b.n), shake, 6, 104, tc, { lw: 0, shade: false });
              c.restore();
            }
          }
        },
        down(x, y) {
          if (chosen || g.t < tb) return;
          for (const b of btn) {
            if (Math.abs(x - b.x) < 88 && Math.abs(y - b.y) < 100) {
              chosen = b;
              if (b.n === N) { g.sfx('tap'); g.win(); g.burst(b.x, b.y, { n: 10, kind: 'star', color: B, speed: 420, size: 16 }); }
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
  // ODD ONE: a wall of staff photos. One of them is not like the others.
  // ======================================================================
  OJ.def({
    id: 'odd', verb: 'Odd one', hint: 'tap', bg: T(0, 0.14), inks: ['purple', 'orange'], dur: 5, thumbT: 1.2,
    make(g) {
      const [cols, rows] = [[3, 3], [4, 4], [4, 5]][g.level - 1];
      // tall hats and giant heads print at odd sizes in a grid, so leave them out when we can
      const every = g.cast.ids({ noBoss: true });
      const neat = every.filter(id => { const d = g.cast.def(id); return !d.h || (d.neck || 0) / d.h <= 0.22; });
      const all = neat.length >= 3 ? neat : every;
      const sided = all.filter(id => (g.cast.def(id).face || 0) !== 0);
      const base = g.pick(sided.length ? sided : all.length ? all : [null]);
      // level 1: someone else. Then the same person, mirrored, tilted or mid sentence.
      const vr = g.pick([['person'], ['flip', 'tilt'], ['flip', 'tilt', 'open']][g.level - 1]);
      let other = base;
      if (vr === 'person') {
        const bd = base ? g.cast.def(base) : null;
        const unlike = all.filter(id => id !== base && bd && (g.cast.def(id).kind !== bd.kind || g.cast.def(id).build !== bd.build));
        const pool = unlike.length ? unlike : all.filter(id => id !== base);
        other = pool.length ? g.pick(pool) : base;
      }
      const flip0 = g.chance(0.5);
      const odd = g.randi(0, cols * rows - 1);
      const AX = 50, AY = 250, AW = 620, AH = 880;
      const cw = AW / cols, chh = AH / rows, R = Math.min(cw, chh) * 0.36;
      const SZ = Math.min(cw * 0.62, chh * 0.66);
      const pup = (vr === 'person' ? other : base) ? g.cast.puppet(vr === 'person' ? other : base) : null;
      let picked = -1;
      const items = [];
      for (let i = 0; i < cols * rows; i++) items.push({ x: AX + (i % cols + 0.5) * cw + g.rand(-6, 6), y: AY + (Math.floor(i / cols) + 0.5) * chh + g.rand(-6, 6), ph: g.rand(6), rot: g.rand(-0.06, 0.06) });
      function one(it, v, hop, k) {
        const c = I.ctx(), x = it.x, y = it.y - hop;
        // a little photo card behind each head
        I.rect(x - cw * 0.42, y - chh * 0.44, cw * 0.84, chh * 0.88, PAPER, { r: 4, lw: 5, rot: it.rot, still: true });
        if (!base) { I.circle(x, y, R, v ? A : B, { lw: 6 }); return; }
        const id = v === 'person' ? other : base;
        const sway = Math.sin(g.t * 2.4 + it.ph) * 0.03;
        const o = { flip: v === 'flip' ? !flip0 : flip0, nod: sway + (v === 'tilt' ? 0.45 : 0), open: v === 'open' ? 0.9 : 0 };
        if (v && pup && k) { o.open = Math.max(o.open, pup.open); o.nod += pup.nod; }
        g.cast.head(c, v && pup ? pup : id, x, y, SZ, o);
      }
      return {
        update(dt) { if (pup) pup.update(dt); },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = inkB(0.3);
          for (let y = Math.floor(v.y / 100) * 100; y < v.y + v.h; y += 100) for (let x = Math.floor(v.x / 100) * 100 + ((y / 100) % 2) * 50; x < v.x + v.w; x += 100) { c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); }
          I.rect(AX - 10, AY - 14, AW + 20, AH + 28, inkB(0.45), { r: 10, lw: 7 });
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const hop = (picked >= 0 && i === odd) ? Math.abs(Math.sin(g.t * 12)) * 26 : 0;
            one(it, i === odd ? vr : null, hop, picked >= 0);
          }
          if (picked >= 0) {
            const it = items[odd];
            I.circle(it.x, it.y, Math.min(cw, chh) * 0.5, null, { lw: 12, stroke: g.done === 'win' ? B : A });
            if (picked !== odd) {
              const p = items[picked], q = R * 0.8;
              I.line(p.x - q, p.y - q, p.x + q, p.y + q, { lw: 16, color: A });
              I.line(p.x + q, p.y - q, p.x - q, p.y + q, { lw: 16, color: A });
            }
          }
        },
        down(x, y) {
          if (picked >= 0 || g.t < 0.4) return;
          let best = -1, bd = Math.max(cw, chh) * 0.62;
          items.forEach((it, i) => { const d = g.dist(x, y, it.x, it.y); if (d < bd) { bd = d; best = i; } });
          if (best < 0) return;
          picked = best;
          if (best === odd) { g.sfx('ding'); g.win(); g.burst(items[odd].x, items[odd].y, { n: 10, kind: 'star', color: B, speed: 420, size: 16 }); if (pup) { g.speak(pup, { n: 3 }); pup.kick(4); } }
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
    id: 'plug', verb: 'Plug in', hint: 'drag', bg: inkB(0.2), inks: ['black', 'yellow'], dur: 4, thumbT: 1.0,
    make(g) {
      const app = g.pick(['lamp', 'tv', 'toaster']);
      const FY = 1110;
      const sock = { x: g.level === 1 ? 570 : 590, y: g.level === 1 ? 800 : 560, s: g.level === 1 ? 1 : 0.82, by: 0 };
      if (g.level === 3) sock.by = sock.y = 680;
      const p = { x: g.rand(300, 420), y: FY - 46, held: false, vy: 0, in: false, inT: 0 };
      if (g.thumb) { p.x = 400; p.y = 780; p.held = true; }
      const A = { x: app === 'lamp' ? 150 : 170, y: FY - 12 };
      let dx = 0, dy = 0;
      const wall = g.pick([inkB(0.22), inkA(0.1), PAPER]);
      // the news is on when the TV gets power
      const anchor = staff(g, 1)[0];
      const pup = anchor ? g.cast.puppet(anchor) : null;
      const prongTip = () => ({ x: p.x + 90, y: p.y });
      function socketY() { return sock.y; }
      function drawApp(on) {
        const c = I.ctx();
        if (app === 'lamp') {
          I.ellipse(150, FY - 6, 70, 16, A, { lw: 6 });
          I.line(150, FY - 10, 150, 640, { lw: 12 }); I.line(150, FY - 10, 150, 640, { lw: 4, color: PAPER, still: true });
          if (on) {
            c.save(); c.globalAlpha = 0.4 + Math.sin(g.t * 20) * 0.05;
            I.poly([60, 660, 240, 660, 340, 1080, -40, 1080], B, { lw: 0 });
            c.restore();
            I.circle(150, 650, 34, B, { lw: 5 });
          }
          I.poly([70, 650, 230, 650, 196, 520, 104, 520], on ? B : inkA(0.3), { lw: 8 });
        } else if (app === 'tv') {
          I.rect(60, 920, 220, 190, inkA(0.55), { r: 10, lw: 7 });
          I.rect(40, 690, 260, 210, A, { r: 26, lw: 8 });
          I.rect(64, 712, 212, 166, on ? inkB(0.7) : inkA(0.8), { r: 16, lw: 6 });
          if (on && pup) {
            c.save(); c.beginPath(); c.rect(68, 716, 204, 158); c.clip();
            g.cast.bust(c, pup, 170, 878, 138, { shadow: false });
            c.restore();
            I.rect(64, 712, 212, 166, null, { r: 16, lw: 6 });
          } else if (!on) I.line(90, 740, 130, 730, { lw: 6, color: PAPER });
          I.line(120, 690, 90, 630, { lw: 6 }); I.line(220, 690, 250, 630, { lw: 6 });
        } else {
          I.rect(60, 940, 220, 170, inkA(0.55), { r: 10, lw: 7 });
          I.rect(105, 820 - (on ? 70 : 0), 60, 70, T(0.25, 0.8), { r: 14, lw: 6 });
          I.rect(175, 820 - (on ? 90 : 0), 60, 70, T(0.25, 0.8), { r: 14, lw: 6 });
          I.rect(70, 830, 200, 120, inkA(0.25), { r: 30, lw: 8 });
          I.rect(96, 822, 76, 16, A, { r: 6, lw: 0 }); I.rect(168, 822, 76, 16, A, { r: 6, lw: 0 });
          I.rect(92, 860, 120, 10, PAPER, { r: 5, lw: 0, still: true });
          I.circle(240, 890, 12, on ? B : A, { lw: 5 });
        }
      }
      return {
        update(dt) {
          if (g.level === 3 && !p.in) sock.y = sock.by + Math.sin(g.t * 2.2) * 170;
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
              if (app === 'tv' && pup) g.speak(pup, { n: 6, vol: 0.22 });
              g.burst(sock.x - 20, sock.y, { n: 10, kind: 'star', colors: [B, PAPER], speed: 460, size: 16 });
              g.win();
            }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = wall; c.fillRect(v.x, v.y, v.w, FY - v.y);
          c.fillStyle = 'rgba(30,26,36,.06)';
          for (let x = Math.floor(v.x / 80) * 80; x < v.x + v.w; x += 80) c.fillRect(x, v.y, 8, FY - v.y);
          c.fillStyle = T(0.5, 0.5); c.fillRect(v.x - 10, FY, v.w + 20, v.y + v.h - FY);
          I.rect(v.x - 10, FY - 24, v.w + 20, 28, PAPER, { lw: 6 });
          I.line(v.x - 10, FY + 4, v.x + v.w + 10, FY + 4, { lw: 7 });
          drawApp(p.in);
          // socket plate
          const sx = sock.x, sy = socketY(), s = sock.s;
          c.save(); c.translate(sx, sy); c.scale(s, s);
          I.rect(-64, -96, 128, 192, PAPER, { r: 22, lw: 7, shade: [6, 6] });
          I.rect(-40, -60, 80, 120, inkA(0.12), { r: 18, lw: 5 });
          I.rect(-22, -38, 14, 34, C.ink, { r: 5, lw: 0 }); I.rect(8, -38, 14, 34, C.ink, { r: 5, lw: 0 });
          I.circle(0, 30, 10, C.ink, { lw: 0 });
          c.restore();
          if (g.level === 3 && !p.in) { I.line(sx, sy - 96 * s, sx, sy - 300, { lw: 6, alpha: 0.4 }); }
          // cord
          const tail = { x: p.x - 58, y: p.y };
          const mx = (A.x + tail.x) / 2, my = Math.max(A.y, tail.y) + 60 + Math.max(0, 260 - Math.abs(tail.x - A.x) * 0.3);
          const cord = [A.x, A.y];
          for (let i = 1; i <= 12; i++) { const t = i / 12; cord.push((1 - t) * (1 - t) * A.x + 2 * (1 - t) * t * mx + t * t * tail.x, Math.min(FY - 6, (1 - t) * (1 - t) * A.y + 2 * (1 - t) * t * my + t * t * tail.y)); }
          I.path(cord, { lw: 16 }); I.path(cord, { lw: 7, color: B, still: true });
          // plug
          if (p.held) I.shadow(p.x, FY - 6, 50, 0.12);
          c.save(); c.translate(p.x, p.y); c.scale(1.25, 1.25);
          I.rect(30, -18, 46, 12, inkA(0.3), { r: 4, lw: 5 }); I.rect(30, 6, 46, 12, inkA(0.3), { r: 4, lw: 5 });
          I.rect(-50, -40, 84, 80, B, { r: 18, lw: 7 });
          I.rect(-34, -26, 12, 52, A, { r: 5, lw: 0 });
          c.restore();
          if (p.in && p.inT < 0.35) I.star(sock.x - 20, sock.y, 70 * (1 - p.inT * 2), B, { lw: 5, points: 8 });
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
    id: 'stop', verb: 'Stop', hint: 'tap', bg: T(0.18, 0), inks: ['federal', 'red'], dur: 4, thumbT: 1.0,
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
      const shell = g.pick([inkA(0.35), inkA(0.6), T(0.45, 0.3)]);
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
          I.rect(v.x - 20, 1080, v.w + 40, 70, inkA(0.3), { lw: 8 });
          I.rect(CX - 40, CY + R - 20, 80, 340, inkA(0.3), { lw: 8 });
          I.rect(CX - 62, 1050, 124, 130, inkA(0.5), { r: 16, lw: 8 });
          for (const bx of [CX - 44, CX + 44]) I.circle(bx, 1115, 9, A, { lw: 4 });
          I.rect(v.x - 20, 1180, v.w + 40, v.y + v.h - 1180 + 20, inkA(0.6), { lw: 0 });
          I.line(v.x - 20, 1180, v.x + v.w + 20, 1180, { lw: 7 });
          // steam on a miss
          if (g.done === 'lose') {
            for (let i = 0; i < 4; i++) {
              const k = (stopT * 2 + i * 0.25) % 1;
              if (k < 0.85) I.circle(CX + 80 + k * 140, 1060 - k * 220, 30 + k * 50, PAPER, { lw: 5 });
            }
          }
          // gauge
          I.circle(CX, CY, R + 46, shell, { lw: 9, shade: [0, 12] });
          I.circle(CX, CY, R + 10, PAPER, { lw: 7 });
          // green slice
          const flash = g.done === 'win' && Math.sin(g.t * 20) > 0;
          const pts = [CX, CY];
          for (let i = 0; i <= 10; i++) { const a = gc - W / 2 + W * i / 10; pts.push(CX + Math.cos(a) * (R - 16), CY + Math.sin(a) * (R - 16)); }
          I.poly(pts, flash ? AB : B, { lw: 6, smooth: false });
          // ticks
          for (let i = 0; i <= 16; i++) {
            const a = A0 + (A1 - A0) * i / 16, big = i % 4 === 0;
            I.line(CX + Math.cos(a) * (R - (big ? 50 : 30)), CY + Math.sin(a) * (R - (big ? 50 : 30)), CX + Math.cos(a) * (R - 8), CY + Math.sin(a) * (R - 8), { lw: big ? 8 : 5 });
          }
          I.rect(CX - 70, CY + 80, 140, 60, inkB(0.2), { r: 6, lw: 5 });
          I.text('PSI', CX, CY + 112, 30, A, { lw: 0, shade: false, font: 'ui', weight: '700' });
          // needle
          const qa = ang + (g.done === 'lose' ? Math.sin(stopT * 60) * 0.04 * Math.max(0, 1 - stopT) : 0);
          const nx = CX + Math.cos(qa) * (R - 30), ny = CY + Math.sin(qa) * (R - 30);
          I.poly([CX + Math.cos(qa + 1.57) * 14, CY + Math.sin(qa + 1.57) * 14, nx, ny, CX + Math.cos(qa - 1.57) * 14, CY + Math.sin(qa - 1.57) * 14, CX - Math.cos(qa) * 40, CY - Math.sin(qa) * 40], A, { lw: 6 });
          I.circle(CX, CY, 30, A, { lw: 6 });
          I.circle(CX, CY, 10, PAPER, { lw: 0 });
          for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3; I.circle(CX + Math.cos(a) * (R + 28), CY + Math.sin(a) * (R + 28), 8, PAPER, { lw: 4 }); }
        },
        down() {
          if (stopped || g.t < 0.5) return;
          stopped = true;
          const hit = Math.abs(ang - gc) <= W / 2 + 0.03;
          g.sfx('click');
          if (hit) { g.win(); g.sfx('ding', 0.04); g.burst(CX + Math.cos(gc) * R * 0.7, CY + Math.sin(gc) * R * 0.7, { n: 12, kind: 'star', color: B, speed: 460, size: 18 }); }
          else { g.lose(); g.hiss(0.6, { f: 3000, type: 'highpass', vol: 0.3 }); g.shake(10); }
        },
        _s: { get ang() { return ang; }, gc, W }
      };
    }
  });

  // ======================================================================
  // BONK: bonk the staff as they pop up through the floor. Not the ones in hard hats.
  // ======================================================================
  OJ.def({
    id: 'bonk', verb: 'Bonk', hint: 'tap', bg: T(0.2, 0), inks: ['green', 'pink'], dur: 4.5, thumbT: 1.35,
    make(g) {
      const need = [3, 4, 5][g.level - 1];
      const UP = [1.0, 0.85, 0.7][g.level - 1];
      const EVERY = [0.42, 0.36, 0.3][g.level - 1];
      const holes = [];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) holes.push({ x: 170 + i * 190, y: 500 + j * 230 });
      const moles = [];
      const crew = staff(g, 6);
      const pups = {};
      crew.forEach(id => { if (!pups[id]) pups[id] = g.cast.puppet(id); });
      let t = 0.85, normals = 0;
      while (t < g.dur - 0.2) {
        const busy = moles.filter(m => m.t0 + UP + 0.1 > t).map(m => m.h);
        const free = holes.map((_, i) => i).filter(i => busy.indexOf(i) < 0);
        if (free.length) {
          const hat = g.level === 3 && normals >= 2 && g.chance(0.3);
          if (!hat) normals++;
          moles.push({ h: g.pick(free), t0: t, hat, hit: false, hitT: 0, id: crew.length ? g.pick(crew) : null, flip: g.chance(0.5) });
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
          for (const id in pups) pups[id].update(dt);
          if (mallet) mallet.t += dt;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // carpet tiles, and a cubicle wall along the top
          c.fillStyle = inkA(0.3);
          for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w; x += 120) c.fillRect(x, 330, 4, v.y + v.h - 330);
          c.fillStyle = inkB(0.35); c.fillRect(v.x - 10, v.y - 10, v.w + 20, 330 - v.y);
          I.rect(v.x - 10, 312, v.w + 20, 20, A, { lw: 0 });
          // tally
          for (let i = 0; i < need; i++) {
            const x = 360 + (i - (need - 1) / 2) * 64;
            I.circle(x, 400, 22, i < count ? B : PAPER, { lw: 6 });
            if (i < count) I.star(x, 400, 13, A, { lw: 0 });
          }
          for (let hi = 0; hi < holes.length; hi++) {
            const H = holes[hi];
            I.ellipse(H.x, H.y, 86, 30, AB, { lw: 7 });
            const m = moles.filter(mm => mm.h === hi && (height(mm) > 0 || (mm.hit && mm.hitT < 0.5)))[0];
            if (m) {
              const h = height(m);
              c.save(); c.beginPath(); c.rect(H.x - 130, H.y - 330, 260, 330); c.clip();
              const my = H.y + 84 - h * 160;
              const sq = m.hit ? 0.25 : 0;
              c.save(); c.translate(H.x, my); c.scale(1 + sq, 1 - sq);
              let hd = { x: 0, y: -10, r: 70 };
              if (m.id) {
                const an = g.cast.bust(c, pups[m.id], 0, 92, 184, { flip: m.flip, shadow: false, open: m.hit ? 1 : null, nod: m.hit ? 0.25 : null });
                if (an) hd = an.head;
              } else I.ellipse(0, 0, 62, 78, B, { lw: 7 });
              if (m.hat) {
                const hy = hd.y - hd.r * 0.55;
                I.ellipse(hd.x, hy, 74, 52, B, { lw: 7 });
                I.rect(hd.x - 88, hy + 6, 176, 22, B, { r: 8, lw: 6 });
                I.rect(hd.x - 10, hy - 50, 20, 52, A, { r: 6, lw: 0 });
              }
              c.restore();
              c.restore();
              if (m.hit && m.hitT < 0.5) {
                for (let k = 0; k < 3; k++) { const a = g.t * 8 + k * 2.1; I.star(H.x + Math.cos(a) * 60, H.y - 150 + Math.sin(a) * 16, 14, B, { lw: 4 }); }
              }
            }
            // front lip of the hole
            c.save(); c.beginPath(); c.rect(H.x - 110, H.y, 220, 60); c.clip();
            I.ellipse(H.x, H.y, 96, 38, PAPER, { lw: 7, still: true });
            I.ellipse(H.x, H.y - 4, 84, 28, AB, { lw: 0, still: true });
            c.restore();
          }
          if (mallet && mallet.t < 0.25) {
            const k = Math.min(1, mallet.t / 0.06);
            c.save(); c.translate(mallet.x + 40, mallet.y - 30); c.rotate(g.lerp(-1.0, 0.1, k) + (mallet.clang ? -Math.min(0.8, mallet.t * 6) : 0));
            I.rect(-8, -10, 16, 160, inkA(0.45), { r: 6, lw: 6 });
            I.rect(-70, -60, 140, 70, B, { r: 18, lw: 8 });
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
          g.sfx('thud'); g.shake(8); g.vibrate(10);
          if (best.id) { g.speak(pups[best.id], { n: 1, pitch: 1.5, rate: 1.6, vol: 0.32 }); pups[best.id].kick(8); }
          else g.sfx('boing', 0.03);
          const H = holes[best.h];
          g.burst(H.x, H.y - 120, { n: 6, kind: 'star', color: B, speed: 360, size: 14 });
          if (count >= need && !g.done) g.win();
        },
        _s: { moles, holes, height }
      };
    }
  });

  // ======================================================================
  // REPEAT: watch the pads light up, then play it back. Each pad has its own ink and its own shape.
  // ======================================================================
  OJ.def({
    id: 'repeat', verb: 'Repeat', hint: 'tap', bg: T(0.12, 0), inks: ['blue', 'yellow'], dur: 5.6, thumbT: 1.15,
    make(g) {
      const steps = [2, 3, 4][g.level - 1];
      const STEP = [0.5, 0.46, 0.42][g.level - 1], ON = STEP * 0.72, T0 = 1.0;
      const pads = [
        { x: 205, y: 590, d: [1, 0], sym: 'circle', f: 523.25 }, { x: 515, y: 590, d: [0, 1], sym: 'square', f: 659.25 },
        { x: 205, y: 900, d: [1, 1], sym: 'tri', f: 783.99 }, { x: 515, y: 900, d: [0.45, 1], sym: 'star', f: 1046.5 }
      ];
      function symbol(p, fill, lw) {
        if (p.sym === 'circle') I.circle(0, 0, 54, fill, { lw });
        else if (p.sym === 'square') I.rect(-50, -50, 100, 100, fill, { r: 4, lw });
        else if (p.sym === 'tri') I.poly([0, -60, 58, 44, -58, 44], fill, { lw });
        else I.star(0, 0, 64, fill, { lw, points: 5, inner: 0.45 });
      }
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
          // progress dots
          for (let i = 0; i < steps; i++) {
            const x = 360 + (i - (steps - 1) / 2) * 56;
            I.circle(x, 300, 18, i < idx ? A : PAPER, { lw: 5 });
          }
          if (g.t >= tIn && !g.done) {
            const k = Math.min(1, (g.t - tIn) * 6);
            c.save(); c.translate(360, 380); c.scale(g.ease.back(k), g.ease.back(k));
            I.rect(-70, -34, 140, 68, A, { r: 6, lw: 0 });
            I.text('GO', 0, 4, 46, PAPER, { lw: 0, shade: false });
            c.restore();
          }
          for (let i = 0; i < 4; i++) {
            const p = pads[i], on = lit[i] > 0;
            const s = on ? 1.06 : 1;
            c.save(); c.translate(p.x, p.y); c.scale(s, s);
            if (!on) I.rect(-127, -123, 270, 270, inkA(0.5), { r: 10, lw: 0, still: true });
            I.rect(-135, -135, 270, 270, on ? T(p.d[0], p.d[1]) : T(p.d[0] * 0.28, p.d[1] * 0.38), { r: 10, lw: 9 });
            if (on) I.rect(-152, -152, 304, 304, null, { r: 18, lw: 8 });
            symbol(p, on ? PAPER : null, on ? 8 : 9);
            if (wrong === i) { I.line(-70, -70, 70, 70, { lw: 22 }); I.line(70, -70, -70, 70, { lw: 22 }); }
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
            if (idx >= steps) { g.win(); g.burst(360, 745, { n: 14, kind: 'star', colors: [B, PAPER], speed: 600, size: 16 }); }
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
