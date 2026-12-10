'use strict';
/*
  Microgame contract
  ------------------
  OJ.def({
    id: 'swat',          unique lowercase id
    verb: 'Swat',        the command, one or two short words, shown in caps. No punctuation.
    hint: 'tap',         tap | drag | hold | mash | swipe | spin | wait | flick
    mode: 'do',          'do': time running out is a loss. 'survive': time running out is a win.
    dur: 4,              length in game seconds (game time runs faster as the shift speeds up)
    bg: '#hex',          fills the whole screen before draw()
    weight: 1,           below 1 makes it turn up less often
    thumbT: 1.1,         game time at which the library thumbnail is taken
    make(g) { ...; return { update(dt), draw(c), down(x, y), move(x, y), up(x, y) } }
  })

  g (the game context): W=720, H=1280 stage, g.view (visible rect in stage units, can be wider
  or taller than the stage: extend floors and skies to it), g.level 1..3, g.speed, g.t (game
  seconds since start), g.dur, g.left, g.done, g.thumb (true when rendering the library still),
  g.ptr {x, y, down}, g.win(), g.lose(), g.sfx(name), g.beep(hz, dur, opts), g.hiss(dur, opts),
  g.hold(kind) for a looping sound, g.shake(px), g.burst(x, y, {n, color, colors, speed, size,
  kind: dot|puff|star|confetti|drop|shard, grav, angle, spread, life, up}), g.vibrate(ms),
  helpers rand randi pick chance shuffle clamp lerp dist ease, and Ink (as g.ink) with C colours.

  Rules: touchable things live inside x 40..680, y 200..1150. The command word covers the middle
  for the first 0.9 s, so nothing should demand input before about g.t = 1. After a result the
  game keeps updating for about 0.8 s: keep animating the outcome so it reads clearly.
*/
(() => {
  const C = Ink.C;
  const I = Ink;

  // ======================================================================
  // SWAT: flies circle a treat. Tap them.
  // ======================================================================
  OJ.def({
    id: 'swat', verb: 'Swat', hint: 'tap', bg: '#ffc2d6', dur: 4, thumbT: 1.3,
    make(g) {
      const n = [2, 3, 4][g.level - 1];
      const flies = [];
      for (let i = 0; i < n; i++) {
        flies.push({ x: g.rand(140, 580), y: g.rand(330, 720), vx: g.rand(-200, 200), vy: g.rand(-200, 200), tx: 360, ty: 600, tt: 0, ph: g.rand(6), dead: false, dt: 0 });
      }
      const food = g.pick(['cake', 'melon', 'burger']);
      const max = 300 + 110 * g.level;
      let swat = null;
      const splats = [];
      function treat() {
        const x = 360, y = 900;
        I.ellipse(x, y + 46, 230, 40, C.white, { lw: 7 });
        I.ellipse(x, y + 40, 180, 26, '#f1ece4', { lw: 0 });
        if (food === 'cake') {
          I.rect(x - 150, y - 110, 300, 150, '#ffe3b3', { r: 20, lw: 7 });
          I.rect(x - 150, y - 50, 300, 26, C.pink, { r: 6, lw: 5 });
          I.poly([x - 156, y - 118, x + 156, y - 118, x + 150, y - 84, x + 110, y - 62, x + 80, y - 86, x + 30, y - 58, x - 20, y - 88, x - 70, y - 64, x - 110, y - 88, x - 150, y - 70], C.white, { lw: 7, smooth: false });
          I.line(x + 6, y - 134, x + 26, y - 180, { lw: 6 });
          I.circle(x, y - 142, 26, C.red, { lw: 6 });
          I.gloss(x, y - 142, 26, 0.7);
        } else if (food === 'melon') {
          I.poly([x - 190, y - 20, x + 190, y - 20, x, y - 250], C.red, { lw: 8 });
          I.poly([x - 190, y - 20, x + 190, y - 20, x + 160, y + 10, x - 160, y + 10], C.green, { lw: 8 });
          for (let i = 0; i < 7; i++) {
            const sx = x - 90 + (i % 4) * 60 + (i > 3 ? 30 : 0), sy = y - 70 - (i > 3 ? 70 : 0);
            I.ellipse(sx, sy, 7, 12, C.ink, { lw: 0 });
          }
        } else {
          I.ellipse(x, y - 130, 170, 90, '#f2a04e', { lw: 7 });
          I.rect(x - 175, y - 120, 350, 40, C.green, { r: 18, lw: 6 });
          I.rect(x - 168, y - 92, 336, 56, '#7a3e22', { r: 22, lw: 7 });
          I.rect(x - 175, y - 54, 350, 26, C.yellow, { r: 8, lw: 6 });
          I.rect(x - 165, y - 34, 330, 62, '#f2a04e', { r: 26, lw: 7 });
          for (let i = 0; i < 6; i++) I.ellipse(x - 90 + i * 36, y - 170 + (i % 2) * 14, 7, 4, C.cream, { lw: 0 });
        }
      }
      function fly(f) {
        if (f.dead) {
          const k = Math.min(1, f.dt * 8) * 1.3;
          I.poly([f.x - 46 * k, f.y, f.x - 20, f.y - 30 * k, f.x + 10, f.y - 40 * k, f.x + 44 * k, f.y - 8, f.x + 30, f.y + 30 * k, f.x - 18, f.y + 34 * k], '#4a3d3a', { lw: 5, smooth: true });
          I.deadEye(f.x - 12, f.y - 4, 10); I.deadEye(f.x + 14, f.y - 2, 10);
          return;
        }
        const flap = Math.sin(f.ph * 40) * 0.5 + 0.5;
        const lean = g.clamp(f.vx / 900, -0.4, 0.4);
        const c = I.ctx();
        c.save(); c.translate(f.x, f.y); c.rotate(lean); c.scale(1.4, 1.4);
        I.ellipse(-18, -26, 24, 12 + flap * 12, 'rgba(255,255,255,.85)', { lw: 4, rot: -0.6 });
        I.ellipse(18, -26, 24, 12 + flap * 12, 'rgba(255,255,255,.85)', { lw: 4, rot: 0.6 });
        I.ellipse(0, 0, 30, 24, '#3b3446', { lw: 6 });
        I.line(-8, 22, -14, 36, { lw: 4 }); I.line(8, 22, 14, 36, { lw: 4 });
        I.eye(-11, -4, 11, 360 - f.x, 900 - f.y, { dir: true, lw: 3 });
        I.eye(12, -4, 11, 360 - f.x, 900 - f.y, { dir: true, lw: 3 });
        c.restore();
      }
      return {
        update(dt) {
          for (const f of flies) {
            if (f.dead) { f.dt += dt; continue; }
            f.ph += dt; f.tt -= dt;
            if (g.done === 'lose') { f.tx = 360 + Math.cos(f.ph * 2) * 160; f.ty = 760 + Math.sin(f.ph * 3) * 60; }
            else if (f.tt <= 0) { f.tt = g.rand(0.25, 0.6); f.tx = g.rand(110, 610); f.ty = g.rand(300, 760); }
            const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy) || 1;
            f.vx += dx / d * 2600 * dt; f.vy += dy / d * 2600 * dt;
            const sp = Math.hypot(f.vx, f.vy);
            if (sp > max) { f.vx *= max / sp; f.vy *= max / sp; }
            f.x += f.vx * dt + Math.sin(f.ph * 13) * 0.8; f.y += f.vy * dt + Math.cos(f.ph * 11) * 0.8;
            f.x = g.clamp(f.x, 70, 650); f.y = g.clamp(f.y, 260, 800);
          }
          if (swat) swat.t += dt;
        },
        draw() {
          // gingham tablecloth
          const c = I.ctx(), v = g.view, top = 860;
          c.fillStyle = '#fff'; c.fillRect(v.x, top, v.w, v.y + v.h - top);
          c.fillStyle = 'rgba(255,90,60,.55)';
          for (let x = Math.floor(v.x / 70) * 70; x < v.x + v.w; x += 70) c.fillRect(x, top, 35, v.y + v.h - top);
          for (let y = top; y < v.y + v.h; y += 70) c.fillRect(v.x, y, v.w, 35);
          I.line(v.x - 10, top, v.x + v.w + 10, top, { lw: 7 });
          for (const s of splats) I.circle(s.x, s.y, 4, C.ink, { lw: 0 });
          treat();
          for (const f of flies) if (f.dead) fly(f);
          for (const f of flies) if (!f.dead) fly(f);
          if (swat && swat.t < 0.22) {
            const k = Math.min(1, swat.t / 0.06), s = g.lerp(1.5, 1, k);
            c.save(); c.translate(swat.x, swat.y); c.rotate(-0.3); c.scale(s, s); c.globalAlpha = swat.t > 0.14 ? 1 - (swat.t - 0.14) / 0.08 : 1;
            I.rect(-12, 50, 24, 180, C.yellow, { r: 10, lw: 6 });
            I.rect(-70, -70, 140, 130, C.green, { r: 22, lw: 8 });
            for (let i = -1; i <= 1; i++) { I.line(i * 35, -60, i * 35, 50, { lw: 3, color: 'rgba(30,26,36,.5)' }); I.line(-60, i * 32 - 6, 60, i * 32 - 6, { lw: 3, color: 'rgba(30,26,36,.5)' }); }
            c.restore();
          }
        },
        down(x, y) {
          swat = { x, y, t: 0 };
          let best = null, bd = 95;
          for (const f of flies) { if (f.dead) continue; const d = g.dist(x, y, f.x, f.y); if (d < bd) { bd = d; best = f; } }
          if (best) {
            best.dead = true; best.dt = 0; best.vx = best.vy = 0;
            g.sfx('splat'); g.shake(8); g.vibrate(10);
            g.burst(best.x, best.y, { n: 8, color: '#4a3d3a', speed: 360, size: 8, grav: 600 });
            if (flies.every(f => f.dead)) g.win();
          } else { g.sfx('whap'); }
        }
      };
    }
  });

  // ======================================================================
  // JUMP: hop over what rolls at you.
  // ======================================================================
  OJ.def({
    id: 'jump', verb: 'Jump', hint: 'tap', mode: 'survive', bg: '#9fdcff', dur: 4, thumbT: 1.2,
    make(g) {
      const GY = 900, RX = 190, V = 640;
      const kinds = ['cone', 'crate', 'hydrant', 'cactus'];
      const n = g.level;
      const obs = [];
      let at = g.rand(1.45, 1.8);
      for (let i = 0; i < n; i++) {
        const k = g.pick(kinds);
        obs.push({ k, x: RX + V * at, w: k === 'crate' ? 84 : 64, h: k === 'cone' ? 86 : k === 'crate' ? 84 : k === 'cactus' ? 118 : 100, hit: false });
        at += g.rand(0.78, 1.0) - (g.level === 3 ? 0.08 : 0);
      }
      const col = g.pick([C.pink, C.orange, C.grape, C.green]);
      const p = { y: 0, vy: 0, air: false, buf: -1, run: 0, dead: false, rot: 0, dx: 0 };
      let scroll = 0;
      function obstacle(o) {
        const x = o.x, y = GY;
        if (o.k === 'cone') {
          I.poly([x - 34, y, x + 34, y, x + 8, y - 86, x - 8, y - 86], C.orange, { lw: 6 });
          I.poly([x - 22, y - 34, x + 22, y - 34, x + 17, y - 52, x - 17, y - 52], C.white, { lw: 4 });
          I.rect(x - 42, y - 12, 84, 14, C.orange, { r: 4, lw: 6 });
        } else if (o.k === 'crate') {
          I.rect(x - 42, y - 84, 84, 84, '#d79a5b', { r: 4, lw: 7 });
          I.line(x - 38, y - 80, x + 38, y - 4, { lw: 5 }); I.line(x + 38, y - 80, x - 38, y - 4, { lw: 5 });
        } else if (o.k === 'hydrant') {
          I.rect(x - 26, y - 80, 52, 80, C.red, { r: 10, lw: 6 });
          I.ellipse(x, y - 82, 30, 20, C.red, { lw: 6 });
          I.rect(x - 40, y - 60, 80, 22, C.red, { r: 10, lw: 6 });
          I.circle(x, y - 100, 9, C.red, { lw: 5 });
        } else {
          I.rect(x - 18, y - 118, 36, 118, C.green, { r: 18, lw: 6 });
          I.path([x - 18, y - 60, x - 40, y - 62, x - 40, y - 86], { lw: 16 });
          I.path([x - 18, y - 60, x - 40, y - 62, x - 40, y - 86], { lw: 6, color: C.green, still: true });
          I.path([x + 18, y - 44, x + 40, y - 46, x + 40, y - 76], { lw: 16 });
          I.path([x + 18, y - 44, x + 40, y - 46, x + 40, y - 76], { lw: 6, color: C.green, still: true });
        }
      }
      function runner() {
        const c = I.ctx(), x = RX + p.dx, y = GY - p.y;
        I.shadow(RX + p.dx, GY + 4, 46 * (1 - Math.min(0.6, p.y / 400)));
        c.save(); c.translate(x, y); c.rotate(p.rot);
        const step = Math.sin(p.run * 22);
        const legA = p.air ? -0.6 : step * 0.7, legB = p.air ? 0.5 : -step * 0.7;
        I.line(-12, -30, -12 + Math.sin(legA) * 30, -30 + Math.cos(legA) * 30, { lw: 9 });
        I.line(12, -30, 12 + Math.sin(legB) * 30, -30 + Math.cos(legB) * 30, { lw: 9 });
        I.ellipse(-12 + Math.sin(legA) * 30 + 6, -30 + Math.cos(legA) * 30, 14, 8, C.white, { lw: 5 });
        I.ellipse(12 + Math.sin(legB) * 30 + 6, -30 + Math.cos(legB) * 30, 14, 8, C.white, { lw: 5 });
        const bob = p.air ? 0 : Math.abs(step) * 6;
        I.ellipse(0, -80 - bob, 50, 54, col, { lw: 7 });
        I.gloss(0, -80 - bob, 50);
        if (p.dead) { I.deadEye(-4, -92 - bob, 12); I.deadEye(24, -92 - bob, 12); }
        else { I.eye(-2, -92 - bob, 13, 1, 0, { dir: true }); I.eye(24, -92 - bob, 13, 1, 0, { dir: true }); }
        if (g.done === 'win') I.arc(14, -72 - bob, 14, 0.1, Math.PI - 0.1, { lw: 5 });
        I.line(-40, -76 - bob, -58, -60 - bob + step * 8, { lw: 7 });
        c.restore();
      }
      return {
        update(dt) {
          if (!p.dead) {
            scroll += V * dt;
            for (const o of obs) o.x -= V * dt;
            p.run += dt;
          } else { p.rot -= 9 * dt; p.dx -= 180 * dt; }
          if (p.air || p.dead) {
            p.vy -= 3600 * dt; p.y += p.vy * dt;
            if (p.y <= 0) {
              p.y = 0; p.vy = 0; p.air = false;
              if (p.dead) p.rot = -Math.PI / 2;
              else if (p.buf >= 0 && g.t - p.buf < 0.14) { p.air = true; p.vy = 1150; g.sfx('jump'); }
            }
          }
          if (p.dead) return;
          for (const o of obs) {
            if (o.hit) continue;
            const hw = o.w / 2 - 12;
            if (Math.abs(o.x - RX) < hw + 24 && p.y < o.h - 14) {
              o.hit = true; p.dead = true; p.air = true; p.vy = 700;
              g.sfx('thud'); g.shake(14);
              g.burst(RX + 30, GY - 80, { n: 8, kind: 'star', color: C.yellow, speed: 400, size: 18, grav: 900 });
              g.lose();
            }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // hills
          for (let i = -2; i < 8; i++) {
            const hx = ((i * 260 - scroll * 0.25) % 2080 + 2080) % 2080 + v.x - 300;
            I.ellipse(hx, GY - 20, 190, 150, '#7fd08a', { lw: 6 });
          }
          for (let i = -1; i < 6; i++) {
            const cx = ((i * 330 - scroll * 0.08) % 1980 + 1980) % 1980 + v.x - 200;
            const cy = 300 + (i % 3) * 90;
            I.ellipse(cx, cy, 80, 34, C.white, { lw: 5 }); I.ellipse(cx + 50, cy - 20, 54, 34, C.white, { lw: 5 });
            c.fillStyle = C.white; c.fillRect(cx - 20, cy - 10, 80, 30);
          }
          c.fillStyle = '#e8c27a'; c.fillRect(v.x - 10, GY, v.w + 20, v.y + v.h - GY + 10);
          I.line(v.x - 10, GY, v.x + v.w + 10, GY, { lw: 8 });
          for (let i = -1; i < v.w / 90 + 2; i++) {
            const dx = v.x + ((i * 90 - scroll) % 90 + 90) % 90 + Math.floor(i) * 0;
            I.line(v.x + i * 90 - (scroll % 90), GY + 40, v.x + i * 90 - (scroll % 90) + 34, GY + 40, { lw: 6, color: 'rgba(30,26,36,.35)' });
            void dx;
          }
          for (const o of obs) obstacle(o);
          runner();
        },
        down() {
          if (p.dead) return;
          if (!p.air) { p.air = true; p.vy = 1150; g.sfx('jump'); }
          else p.buf = g.t;
        }
      };
    }
  });

  // ======================================================================
  // POUR: hold to pour, let go on the line.
  // ======================================================================
  OJ.def({
    id: 'pour', verb: 'Fill it', hint: 'hold', bg: '#a8e6cf', dur: 4.5, thumbT: 2.0,
    make(g) {
      const drinks = [
        { c: '#ffa62b', foam: null }, { c: '#ffffff', foam: null }, { c: '#9b4dca', foam: null },
        { c: '#6b3a1f', foam: '#f3e2c6' }, { c: '#ff7eb3', foam: null }
      ];
      const dr = g.pick(drinks);
      const GX = 400, GB = 960, GT = 600, GW = 230; // glass centre x, bottom, top, top width
      const band = [[0.6, 0.82], [0.66, 0.82], [0.7, 0.82]][g.level - 1];
      const rate = [0.42, 0.5, 0.6][g.level - 1];
      let fill = 0, tilt = 0, holding = false, flow = 0, spill = 0, judged = false, settle = 0;
      let snd = null;
      const bubbles = [];
      for (let i = 0; i < 9; i++) bubbles.push({ x: g.rand(-0.8, 0.8), y: g.rand(0, 1), s: g.rand(4, 9), v: g.rand(0.15, 0.4) });
      if (g.thumb) { fill = 0.45; tilt = 0.9; flow = 1; }
      const surfY = () => GB - (GB - GT) * Math.min(fill, 1.04);
      function glassPts(inset) {
        const bw = GW * 0.8;
        return [GX - GW / 2 + inset, GT, GX + GW / 2 - inset, GT, GX + bw / 2 - inset, GB - inset, GX - bw / 2 + inset, GB - inset];
      }
      return {
        update(dt) {
          tilt += ((holding && !judged ? 1 : 0) - tilt) * Math.min(1, dt * 14);
          const want = tilt > 0.55 ? 1 : 0;
          flow += (want - flow) * Math.min(1, dt * (want ? 18 : 22));
          if (flow < 0.02) flow = 0;
          fill += flow * rate * dt;
          if (snd) snd.set(flow);
          for (const b of bubbles) { b.y += b.v * dt; if (b.y > 1) { b.y = 0; b.x = g.rand(-0.8, 0.8); } }
          if (fill > 1 && !g.done) { spill = 1; g.lose(); g.sfx('splash'); g.burst(GX, GT, { n: 14, kind: 'drop', color: dr.c, speed: 420, size: 10, up: 200 }); }
          if (fill > 1) { spill += dt; }
          if (!holding && flow === 0 && fill > 0 && !g.done) {
            settle += dt;
            if (settle > 0.08) {
              if (fill >= band[0] && fill <= band[1]) { judged = true; g.win(); g.burst(GX, surfY(), { n: 10, kind: 'star', color: C.yellow, size: 16, speed: 380 }); }
              else if (fill > band[1]) { judged = true; g.lose(); }
            }
          } else settle = 0;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // counter
          c.fillStyle = '#f7e3c3'; c.fillRect(v.x - 10, GB + 10, v.w + 20, v.y + v.h - GB);
          I.line(v.x - 10, GB + 10, v.x + v.w + 10, GB + 10, { lw: 8 });
          // tiles on the wall
          c.strokeStyle = 'rgba(30,26,36,.10)'; c.lineWidth = 4;
          for (let y = GB + 10 - 120; y > v.y - 120; y -= 120) { c.beginPath(); c.moveTo(v.x, y); c.lineTo(v.x + v.w, y); c.stroke(); }
          for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w; x += 120) { c.beginPath(); c.moveTo(x, v.y); c.lineTo(x, GB + 10); c.stroke(); }
          I.shadow(GX, GB + 14, 110, 0.2);
          // liquid
          const sy = surfY();
          c.save();
          c.beginPath(); const gp = glassPts(10); c.moveTo(gp[0], gp[1]); for (let i = 2; i < 8; i += 2) c.lineTo(gp[i], gp[i + 1]); c.closePath(); c.clip();
          if (fill > 0.001) {
            const wob = Math.sin(g.t * 18) * 6 * flow;
            I.poly([GX - 200, sy + wob, GX + 200, sy - wob, GX + 200, GB + 20, GX - 200, GB + 20], dr.c, { lw: 6 });
            if (dr.foam) I.rect(GX - 200, sy - 14 - wob, 400, 26, dr.foam, { r: 12, lw: 5 });
            c.globalAlpha = 0.5;
            for (const b of bubbles) { const by = GB - (GB - sy) * b.y; if (by > sy + 10) I.circle(GX + b.x * 80, by, b.s, 'rgba(255,255,255,.6)', { lw: 0, still: true }); }
            c.globalAlpha = 1;
          }
          c.restore();
          // glass
          I.poly(glassPts(0), 'rgba(255,255,255,.28)', { lw: 8 });
          I.line(GX - GW / 2 + 26, GT + 30, GX - GW * 0.4 + 18, GB - 40, { lw: 10, color: 'rgba(255,255,255,.7)' });
          // the target zone: a green band across the glass, with an arrow
          const y1 = GB - (GB - GT) * band[1], y0 = GB - (GB - GT) * band[0];
          const wAt = (y) => GW * 0.8 + (GW * 0.2) * (GB - y) / (GB - GT);
          c.save(); c.fillStyle = 'rgba(60,207,142,.42)';
          c.beginPath(); c.moveTo(GX - wAt(y1) / 2 + 4, y1); c.lineTo(GX + wAt(y1) / 2 - 4, y1); c.lineTo(GX + wAt(y0) / 2 - 4, y0); c.lineTo(GX - wAt(y0) / 2 + 4, y0); c.fill();
          c.setLineDash([18, 14]); c.lineWidth = 6; c.strokeStyle = C.ink;
          c.beginPath(); c.moveTo(GX - wAt(y1) / 2, y1); c.lineTo(GX + wAt(y1) / 2, y1); c.moveTo(GX - wAt(y0) / 2, y0); c.lineTo(GX + wAt(y0) / 2, y0); c.stroke();
          c.restore();
          const my = (y0 + y1) / 2, mx = GX + wAt(my) / 2 + 20, pul = Math.sin(g.t * 10) * 6;
          I.poly([mx + pul, my, mx + 46 + pul, my - 30, mx + 46 + pul, my + 30], C.yellow, { lw: 6 });
          // spill over the rim
          if (spill > 0) {
            const k = Math.min(1, spill * 3);
            I.poly([GX - GW / 2 - 4, GT, GX - GW / 2 - 14, GT + 160 * k, GX - GW / 2 - 30, GT + 200 * k, GX - GW / 2 - 4, GT + 40], dr.c, { lw: 5, smooth: true });
            I.poly([GX + GW / 2 + 4, GT, GX + GW / 2 + 16, GT + 220 * k, GX + GW / 2 + 32, GT + 260 * k, GX + GW / 2 + 4, GT + 40], dr.c, { lw: 5, smooth: true });
            I.ellipse(GX, GB + 30, 140 + 120 * k, 18 + 8 * k, dr.c, { lw: 5 });
          }
          // jug
          const jx = 210, jy = 420, a = tilt * 1.15;
          const spoutX = jx + Math.cos(-a) * 120 + Math.sin(a) * 40, spoutY = jy + Math.sin(a) * 120 - 70 * Math.cos(a) + 0;
          if (flow > 0.01) {
            const sx = spoutX + 6, w = 10 + 16 * flow;
            const bottomY = Math.min(surfY(), GB - 4);
            I.poly([sx - w / 2, spoutY, sx + w / 2, spoutY + 4, GX + 10 + w / 2, bottomY, GX + 10 - w / 2, bottomY], dr.c, { lw: 5 });
            g.ink.circle(GX + 10, bottomY, 14 * flow + 4, dr.c, { lw: 4 });
          }
          c.save(); c.translate(jx, jy); c.rotate(a);
          I.path([-90, -40, -140, -20, -130, 60, -90, 70], { lw: 18 });
          I.path([-90, -40, -140, -20, -130, 60, -90, 70], { lw: 8, color: C.white, still: true });
          I.poly([-90, -110, 90, -110, 130, -96, 100, -70, 96, 110, -96, 110], C.white, { lw: 8 });
          c.save(); c.beginPath(); c.rect(-92, -20, 186, 126); c.clip();
          I.rect(-100, -10 + tilt * 30, 200, 140, dr.c, { lw: 0 });
          c.restore();
          I.poly([-90, -110, 90, -110, 130, -96, 100, -70, 96, 110, -96, 110], null, { lw: 8 });
          c.restore();
        },
        down() { if (judged || fill > 1) return; holding = true; if (!snd) snd = g.hold('pour'); },
        up() { holding = false; }
      };
    }
  });

  // ======================================================================
  // WIPE: clear the fog off the window.
  // ======================================================================
  OJ.def({
    id: 'wipe', verb: 'Wipe', hint: 'drag', bg: '#f3c48d', dur: 4.5, thumbT: 0.5,
    make(g) {
      const X = 130, Y = 280, WW = 460, WH = 640, S4 = 4;
      const fog = document.createElement('canvas');
      fog.width = WW / S4; fog.height = WH / S4;
      const fc = fog.getContext('2d');
      fc.fillStyle = '#e9eef2'; fc.fillRect(0, 0, fog.width, fog.height);
      for (let i = 0; i < 60; i++) { fc.fillStyle = 'rgba(255,255,255,' + g.rand(0.2, 0.5) + ')'; fc.beginPath(); fc.arc(g.rand(fog.width), g.rand(fog.height), g.rand(3, 10), 0, 7); fc.fill(); }
      const GX = 12, GY = 16;
      const grid = new Uint8Array(GX * GY);
      const need = [0.72, 0.8, 0.86][g.level - 1];
      const face = { col: g.pick([C.pink, C.green, C.orange, C.grape, C.yellow]), wave: 0 };
      let last = null, rub = null, cleared = 0, moved = 0, sq = 0;
      function wipe(x0, y0, x1, y1) {
        fc.save(); fc.globalCompositeOperation = 'destination-out';
        fc.lineCap = 'round'; fc.lineJoin = 'round'; fc.lineWidth = 120 / S4; fc.strokeStyle = '#000';
        fc.beginPath(); fc.moveTo((x0 - X) / S4, (y0 - Y) / S4); fc.lineTo((x1 - X) / S4, (y1 - Y) / S4); fc.stroke();
        fc.restore();
        const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(len / 20));
        for (let s = 0; s <= steps; s++) {
          const px = x0 + (x1 - x0) * s / steps, py = y0 + (y1 - y0) * s / steps;
          for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
            const cx2 = X + (i + 0.5) * WW / GX, cy2 = Y + (j + 0.5) * WH / GY;
            if ((cx2 - px) * (cx2 - px) + (cy2 - py) * (cy2 - py) < 62 * 62) grid[j * GX + i] = 1;
          }
        }
        let k = 0; for (let i = 0; i < grid.length; i++) k += grid[i];
        cleared = k / grid.length;
      }
      if (g.thumb) { wipe(X + 40, Y + 200, X + 380, Y + 120); wipe(X + 60, Y + 330, X + 420, Y + 260); }
      return {
        update(dt) {
          face.wave += dt;
          if (rub) rub.set(Math.min(1, moved / 30));
          moved *= Math.pow(0.001, dt);
          sq -= dt;
          if (!g.done && cleared >= need) {
            g.win();
            fc.clearRect(0, 0, fog.width, fog.height);
            g.burst(X + WW / 2, Y + WH / 2, { n: 14, kind: 'star', colors: [C.yellow, C.white], speed: 600, size: 18, grav: 400 });
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // wall pattern
          c.fillStyle = 'rgba(30,26,36,.06)';
          for (let y = Math.floor(v.y / 80) * 80; y < v.y + v.h; y += 80) for (let x = Math.floor(v.x / 80) * 80 + ((y / 80) % 2) * 40; x < v.x + v.w; x += 80) { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
          // outside
          c.save(); c.beginPath(); c.rect(X, Y, WW, WH); c.clip();
          c.fillStyle = '#8fd6ff'; c.fillRect(X, Y, WW, WH);
          I.circle(X + WW - 90, Y + 110, 56, C.yellow, { lw: 6 });
          I.ellipse(X + 120, Y + WH - 10, 260, 120, '#7fd08a', { lw: 6 });
          // the face waving
          const fx = X + WW / 2, fy = Y + WH * 0.6, happy = g.done === 'win' || cleared > 0.5;
          I.ellipse(fx, fy + 40, 150, 170, face.col, { lw: 8 });
          I.gloss(fx, fy + 20, 150);
          if (g.done === 'win') { I.happyEye(fx - 50, fy - 40, 30); I.happyEye(fx + 50, fy - 40, 30); }
          else { I.eye(fx - 50, fy - 40, 30, 0, -1, { dir: true }); I.eye(fx + 50, fy - 40, 30, 0, -1, { dir: true }); }
          if (happy) I.poly([fx - 50, fy + 30, fx + 50, fy + 30, fx + 36, fy + 70, fx, fy + 82, fx - 36, fy + 70], '#7a1f2b', { lw: 6, smooth: true });
          else I.circle(fx, fy + 44, 18, '#7a1f2b', { lw: 6 });
          const wv = Math.sin(face.wave * 12) * 0.4;
          c.save(); c.translate(fx + 140, fy - 10); c.rotate(-0.5 + wv);
          I.line(0, 0, 0, -110, { lw: 22 }); I.line(0, 0, 0, -110, { lw: 12, color: face.col, still: true });
          I.circle(0, -120, 30, face.col, { lw: 7 });
          c.restore();
          // fog
          c.imageSmoothingEnabled = true;
          c.globalAlpha = 0.94; c.drawImage(fog, X, Y, WW, WH); c.globalAlpha = 1;
          c.restore();
          // frame
          I.rect(X - 26, Y - 26, WW + 52, WH + 52, null, { lw: 30, stroke: C.ink, r: 8 });
          I.rect(X - 22, Y - 22, WW + 44, WH + 44, null, { lw: 20, stroke: C.white, r: 6 });
          I.line(X + WW / 2, Y, X + WW / 2, Y + WH, { lw: 18 }); I.line(X + WW / 2, Y + 4, X + WW / 2, Y + WH - 4, { lw: 9, color: C.white, still: true });
          I.line(X, Y + WH / 2, X + WW, Y + WH / 2, { lw: 18 }); I.line(X + 4, Y + WH / 2, X + WW - 4, Y + WH / 2, { lw: 9, color: C.white, still: true });
          I.rect(X - 50, Y + WH + 20, WW + 100, 34, C.white, { r: 8, lw: 7 });
          // sponge
          if (last) {
            const c2 = I.ctx(); c2.save(); c2.translate(g.ptr.x, g.ptr.y); c2.rotate(Math.sin(g.t * 30) * 0.08);
            I.rect(-60, -40, 120, 80, C.yellow, { r: 18, lw: 7 });
            I.rect(-60, 14, 120, 26, C.green, { r: 10, lw: 6 });
            c2.restore();
          }
        },
        down(x, y) { last = { x, y }; if (!rub) rub = g.hold('rub'); wipe(x, y, x + 1, y + 1); },
        move(x, y) {
          if (!last) return;
          const d = g.dist(last.x, last.y, x, y);
          moved += d;
          wipe(last.x, last.y, x, y);
          if (d > 25 && sq <= 0) { g.sfx('squeak'); sq = 0.18; }
          last = { x, y };
        },
        up() { last = null; if (rub) rub.set(0); }
      };
    }
  });

  // ======================================================================
  // FEED: drag the snack into the mouth.
  // ======================================================================
  OJ.def({
    id: 'feed', verb: 'Feed', hint: 'drag', bg: '#c9b6ff', dur: 4, thumbT: 1.0,
    make(g) {
      const col = g.pick([C.green, C.orange, C.pink, C.teal]);
      const snack = g.pick(['cookie', 'donut', 'drumstick', 'fish']);
      const home = { x: g.rand(220, 500), y: 1030 };
      const f = { x: home.x, y: home.y, held: false, eaten: false, vx: 0, vy: 0 };
      const m = { x: 360, y: 470, open: 0.5, chew: 0, ph: g.rand(6) };
      let grabDx = 0, grabDy = 0;
      if (g.thumb) { f.x = 470; f.y = 760; }
      function mouthOpen() {
        if (g.level < 3) return true;
        return Math.sin(g.t * 3.4 + m.ph) > -0.45;
      }
      function drawSnack(x, y, s) {
        const c = I.ctx(); c.save(); c.translate(x, y); c.scale(s, s);
        if (snack === 'cookie') {
          I.circle(0, 0, 64, '#d79a5b', { lw: 7 });
          [[-24, -18], [20, -26], [6, 16], [-28, 22], [30, 18]].forEach(([a, b]) => I.circle(a, b, 9, '#5a3420', { lw: 0 }));
        } else if (snack === 'donut') {
          I.circle(0, 0, 66, '#e7a35c', { lw: 7 });
          I.poly([-58, -10, -40, -46, 0, -60, 44, -44, 60, -6, 50, 22, 24, 10, -6, 26, -34, 12, -52, 20], C.pink, { lw: 6, smooth: true });
          I.circle(0, -4, 20, '#c9b6ff', { lw: 6 });
          [[-30, -30, 0.5], [26, -36, -0.4], [38, 0, 1.2], [-40, 2, 0.2]].forEach(([a, b, r]) => I.rect(a - 8, b - 3, 16, 6, g.pick ? C.yellow : C.yellow, { lw: 0, rot: r }));
        } else if (snack === 'drumstick') {
          I.rect(18, -10, 70, 20, C.white, { r: 10, lw: 6, rot: 0.5 });
          I.circle(84, 32, 14, C.white, { lw: 6 }); I.circle(96, 18, 14, C.white, { lw: 6 });
          I.ellipse(-10, -10, 70, 54, '#c8763c', { lw: 7, rot: 0.5 });
        } else {
          I.poly([-70, 0, -20, -40, 40, -26, 60, 0, 40, 26, -20, 40], C.sky, { lw: 7, smooth: true });
          I.poly([50, 0, 92, -34, 84, 0, 92, 34], C.sky, { lw: 6 });
          I.eye(-34, -8, 11, -1, 0, { dir: true, lw: 3 });
        }
        c.restore();
      }
      return {
        update(dt) {
          m.ph += dt;
          if (g.level >= 2 && !f.eaten) m.x = 360 + Math.sin(g.t * 2.1) * 150;
          if (g.level >= 2) m.y = 470 + Math.sin(g.t * 4.2) * 20;
          const near = g.dist(f.x, f.y, m.x, m.y + 60) < 320 && !f.eaten;
          const tgt = f.eaten ? 0 : !mouthOpen() ? 0.05 : near ? 1 : 0.45 + Math.sin(g.t * 5) * 0.05;
          m.open += (tgt - m.open) * Math.min(1, dt * 12);
          if (f.eaten) m.chew += dt;
          if (!f.held && !f.eaten) {
            f.vx += (home.x - f.x) * 60 * dt; f.vy += (home.y - f.y) * 60 * dt;
            f.vx *= Math.pow(0.002, dt); f.vy *= Math.pow(0.002, dt);
            f.x += f.vx * dt; f.y += f.vy * dt;
          }
          if (f.held && !f.eaten && mouthOpen() && Math.abs(f.x - m.x) < 120 && Math.abs(f.y - (m.y + 70)) < 95) {
            f.eaten = true; f.held = false;
            g.sfx('chomp'); g.shake(10);
            g.burst(m.x, m.y + 80, { n: 12, color: '#d79a5b', speed: 420, size: 9 });
            g.win();
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = '#b39cf5'; c.fillRect(v.x, 1100, v.w, v.y + v.h - 1100);
          I.line(v.x - 10, 1100, v.x + v.w + 10, 1100, { lw: 7 });
          // plate
          I.ellipse(home.x, 1090, 120, 26, C.white, { lw: 7 });
          // monster
          const x = m.x, y = m.y, chew = f.eaten ? Math.abs(Math.sin(m.chew * 16)) : 0;
          I.shadow(x, 760, 170, 0.15);
          I.ellipse(x - 120, 690, 50, 34, col, { lw: 8 }); I.ellipse(x + 120, 690, 50, 34, col, { lw: 8 });
          I.ellipse(x, y + 40, 220 + chew * 10, 230 - chew * 10, col, { lw: 10 });
          I.gloss(x, y + 20, 220);
          I.poly([x - 150, y - 160, x - 120, y - 250, x - 80, y - 180], col, { lw: 8 });
          I.poly([x + 150, y - 160, x + 120, y - 250, x + 80, y - 180], col, { lw: 8 });
          const lookX = f.x - x, lookY = f.y - (y - 80);
          I.eye(x - 70, y - 80, 44, lookX, lookY, { dir: true });
          I.eye(x + 70, y - 80, 44, lookX, lookY, { dir: true });
          const mo = m.open;
          if (mo > 0.08) {
            const mh = 20 + 110 * mo, mw = 120 + 30 * mo;
            I.ellipse(x, y + 70, mw, mh, '#5c1730', { lw: 8 });
            I.ellipse(x, y + 70 + mh * 0.55, mw * 0.55, mh * 0.35, '#ff7a93', { lw: 0 });
            for (let i = -2; i <= 2; i++) I.poly([x + i * 40 - 16, y + 70 - mh + 10, x + i * 40 + 16, y + 70 - mh + 10, x + i * 40, y + 70 - mh + 40], C.white, { lw: 4 });
          } else {
            I.path([x - 110, y + 70, x - 50, y + 84 - chew * 10, x, y + 72, x + 50, y + 84 - chew * 10, x + 110, y + 70], { lw: 9 });
            if (f.eaten) { I.circle(x - 150, y + 60, 26, Ink.shade(col, 0.2), { lw: 6 }); I.circle(x + 150, y + 60, 26, Ink.shade(col, 0.2), { lw: 6 }); }
          }
          if (!f.eaten) {
            if (f.held) I.shadow(f.x, f.y + 90, 50, 0.15);
            drawSnack(f.x, f.y, f.held ? 1.45 : 1.3);
          }
        },
        down(x, y) {
          if (f.eaten) return;
          if (g.dist(x, y, f.x, f.y) < 130) { f.held = true; grabDx = f.x - x; grabDy = f.y - y; g.sfx('tap'); }
        },
        move(x, y) { if (f.held) { f.x = x + grabDx * 0.6; f.y = y + grabDy * 0.6; } },
        up() { if (f.held) { f.held = false; f.vx = 0; f.vy = 0; g.sfx('boing'); } }
      };
    }
  });

  // ======================================================================
  // SNEAK: hold to tiptoe, stop when he looks.
  // ======================================================================
  OJ.def({
    id: 'sneak', verb: 'Sneak', hint: 'hold', bg: '#f6d6a8', dur: 5, thumbT: 1.6,
    make(g) {
      const FY = 960, X0 = 120, X1 = 560, SPD = 210;
      const p = { x: X0, moving: false, walk: 0, caught: false, got: false, stepT: 0 };
      let holding = false;
      // watcher schedule: read, tell, look
      const readFirst = g.rand(1.3, 1.7);
      const tellLen = [0.45, 0.36, 0.28][g.level - 1];
      const lookLen = [0.75, 0.85, 0.95][g.level - 1];
      const w = { st: 'read', t: 0, next: readFirst, rustle: 0 };
      const jarCol = g.pick([C.red, C.sky, C.green]);
      return {
        update(dt) {
          w.t += dt;
          if (!p.caught && w.t >= w.next) {
            w.t = 0;
            if (w.st === 'read') { w.st = 'tell'; w.next = tellLen; g.sfx('blip'); }
            else if (w.st === 'tell') { w.st = 'look'; w.next = lookLen; }
            else { w.st = 'read'; w.next = g.rand(0.7, 1.2) - (g.level - 1) * 0.12; }
          }
          p.moving = holding && !p.caught && !p.got && !g.done;
          if (p.moving) {
            p.x += SPD * dt; p.walk += dt;
            p.stepT -= dt; if (p.stepT <= 0) { p.stepT = 0.18; g.sfx('step'); }
          }
          if (w.st === 'look' && p.moving && w.t > 0.06 && !g.done) {
            p.caught = true; g.sfx('hey'); g.sfx('alarm', 0.1); g.shake(10); g.lose();
          }
          if (p.x >= X1 && !p.got && !g.done) {
            p.got = true; p.x = X1; g.sfx('coin'); g.win();
            g.burst(640, 760, { n: 10, kind: 'star', color: C.yellow, speed: 420, size: 16 });
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // wall stripes and floor
          c.fillStyle = 'rgba(255,255,255,.35)';
          for (let x = Math.floor(v.x / 90) * 90; x < v.x + v.w; x += 90) c.fillRect(x, v.y, 45, FY - v.y);
          c.fillStyle = '#c98d5a'; c.fillRect(v.x - 10, FY, v.w + 20, v.y + v.h - FY);
          c.strokeStyle = 'rgba(30,26,36,.25)'; c.lineWidth = 4;
          for (let y = FY + 50; y < v.y + v.h; y += 60) { c.beginPath(); c.moveTo(v.x, y); c.lineTo(v.x + v.w, y); c.stroke(); }
          I.line(v.x - 10, FY, v.x + v.w + 10, FY, { lw: 8 });
          // picture on the wall
          I.rect(90, 300, 150, 120, C.white, { lw: 7, rot: -0.04 });
          I.circle(140, 350, 18, C.yellow, { lw: 5 }); I.poly([100, 410, 160, 360, 230, 410], C.green, { lw: 5 });
          // armchair + watcher
          const ax = 380, ay = 900;
          I.rect(ax - 170, ay - 330, 340, 300, '#d9534f', { r: 60, lw: 9 });
          I.rect(ax - 200, ay - 180, 80, 200, '#c8443f', { r: 34, lw: 8 });
          I.rect(ax + 120, ay - 180, 80, 200, '#c8443f', { r: 34, lw: 8 });
          I.rect(ax - 130, ay - 90, 260, 110, '#e0645f', { r: 20, lw: 8 });
          // person
          const rustle = w.st === 'tell' ? Math.sin(w.t * 60) * 6 : 0;
          const down = w.st === 'look' || p.caught ? 1 : w.st === 'tell' ? 0.18 : 0;
          I.ellipse(ax, ay - 250, 92, 100, C.skin, { lw: 8 });
          I.poly([ax - 90, ay - 290, ax - 60, ay - 350, ax, ay - 362, ax + 60, ay - 350, ax + 90, ay - 290, ax + 40, ay - 316, ax - 40, ay - 316], '#9a9aa6', { lw: 7, smooth: true });
          if (down > 0.1) {
            const lx = p.x - ax, ly = FY - 100 - (ay - 260);
            const ey = ay - 260;
            I.line(ax - 70, ey - 44, ax - 20, ey - 34 - (p.caught ? 10 : 0), { lw: 8 });
            I.line(ax + 70, ey - 44, ax + 20, ey - 34 - (p.caught ? 10 : 0), { lw: 8 });
            I.eye(ax - 40, ey, 24, lx, ly, { dir: true, pupil: p.caught ? 0.3 : 0.5 });
            I.eye(ax + 40, ey, 24, lx, ly, { dir: true, pupil: p.caught ? 0.3 : 0.5 });
            if (p.caught) I.ellipse(ax, ay - 200, 24, 30, '#7a1f2b', { lw: 6 });
            else I.line(ax - 24, ay - 200, ax + 24, ay - 204, { lw: 6 });
          }
          // newspaper
          const py = ay - 250 + down * 170 + rustle * 0.3;
          c.save(); c.translate(ax + rustle, py);
          I.poly([-150, -110, 0, -120, 150, -110, 150, 110, 0, 120, -150, 110], '#f4f1ea', { lw: 8 });
          I.line(0, -116, 0, 116, { lw: 4 });
          I.rect(-130, -90, 110, 34, '#5a5866', { lw: 0 }); I.rect(20, -90, 110, 34, '#5a5866', { lw: 0 });
          for (let i = 0; i < 4; i++) { I.line(-130, -30 + i * 30, -20, -30 + i * 30, { lw: 5, color: '#a9a6b3' }); I.line(20, -30 + i * 30, 130, -30 + i * 30, { lw: 5, color: '#a9a6b3' }); }
          I.circle(-160, 40, 22, C.skin, { lw: 6 }); I.circle(160, 40, 22, C.skin, { lw: 6 });
          c.restore();
          if (w.st === 'tell' && !p.caught) I.text('?', ax + 140, ay - 400, 90, C.white, { lw: 14 });
          if (p.caught) {
            I.rect(ax + 60, ay - 520, 220, 120, C.white, { r: 30, lw: 8 });
            I.poly([ax + 100, ay - 410, ax + 140, ay - 410, ax + 80, ay - 360], C.white, { lw: 7 });
            I.text('HEY', ax + 170, ay - 458, 70, C.red, { lw: 12 });
          }
          // stool + cookie jar
          I.rect(590, 800, 120, 24, '#8a5634', { r: 8, lw: 7 });
          I.line(610, 824, 600, FY, { lw: 10 }); I.line(690, 824, 700, FY, { lw: 10 });
          if (!p.got) {
            I.rect(600, 680, 100, 120, 'rgba(255,255,255,.55)', { r: 24, lw: 7 });
            I.rect(612, 660, 76, 30, jarCol, { r: 10, lw: 6 });
            [[628, 740], [668, 730], [648, 770], [676, 772]].forEach(([a, b]) => I.circle(a, b, 16, '#d79a5b', { lw: 4 }));
          }
          // the sneaker
          const bob = p.moving ? Math.abs(Math.sin(p.walk * 14)) * 12 : 0;
          const x = p.x, y = FY;
          I.shadow(x, y + 4, 50);
          const st = Math.sin(p.walk * 14);
          I.line(x - 14, y - 40, x - 14 + (p.moving ? st * 16 : -6), y - 4, { lw: 9 });
          I.line(x + 14, y - 40, x + 14 - (p.moving ? st * 16 : -6), y - 4, { lw: 9 });
          I.ellipse(x - 10 + (p.moving ? st * 16 : -6), y - 4, 16, 9, C.ink, { lw: 0 });
          I.ellipse(x + 18 - (p.moving ? st * 16 : -6), y - 4, 16, 9, C.ink, { lw: 0 });
          const by = y - 100 - bob;
          I.ellipse(x, by, 56, 64, '#3a3442', { lw: 7 });
          c.save(); c.beginPath(); c.ellipse(x, by, 54, 62, 0, 0, 7); c.clip();
          for (let i = 0; i < 4; i++) I.rect(x - 60, by - 10 + i * 28, 120, 12, C.white, { lw: 0 });
          c.restore();
          I.ellipse(x, by, 56, 64, null, { lw: 7 });
          I.rect(x - 40, by - 54, 80, 28, C.ink, { r: 12, lw: 0 });
          if (p.caught) { I.eye(x - 14, by - 40, 13, ax, ay - 260, { pupil: 0.3 }); I.eye(x + 16, by - 40, 13, ax, ay - 260, { pupil: 0.3 }); }
          else { I.eye(x - 14, by - 40, 13, p.moving ? 1 : -0.3, p.moving ? 0.2 : -1, { dir: true }); I.eye(x + 16, by - 40, 13, p.moving ? 1 : -0.3, p.moving ? 0.2 : -1, { dir: true }); }
          // arms: tiptoe pose or frozen
          if (p.got) {
            I.line(x + 40, by - 10, x + 80, by - 70, { lw: 9 });
            I.rect(x + 50, by - 160, 80, 96, 'rgba(255,255,255,.7)', { r: 20, lw: 6 });
            I.rect(x + 60, by - 176, 60, 24, jarCol, { r: 8, lw: 5 });
          } else if (p.moving) {
            I.line(x - 44, by, x - 70, by - 30 + st * 6, { lw: 9 }); I.line(x + 44, by, x + 70, by - 30 - st * 6, { lw: 9 });
          } else {
            I.line(x - 44, by - 6, x - 74, by - 60, { lw: 9 }); I.line(x + 44, by - 6, x + 74, by - 60, { lw: 9 });
          }
          if (p.caught) I.poly([x + 50, by - 90, x + 62, by - 64, x + 54, by - 56, x + 44, by - 62], C.sky, { lw: 4, smooth: true });
        },
        down() { holding = true; },
        up() { holding = false; }
      };
    }
  });

  // ======================================================================
  // DON'T TOUCH: a button that wants to be pressed. Don't.
  // ======================================================================
  OJ.def({
    id: 'dont', verb: "Don't touch", hint: 'wait', mode: 'survive', bg: '#2f2a45', dur: 3.5, weight: 0.5, thumbT: 1.0,
    make(g) {
      let pressed = false, pT = 0, beg = 0;
      const col = g.pick([C.red, C.green, C.sky, C.pink]);
      return {
        update(dt) {
          beg += dt;
          if (pressed) pT += dt;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // spotlight
          const grd = c.createRadialGradient(360, 760, 40, 360, 760, 520);
          grd.addColorStop(0, pressed && Math.floor(pT * 8) % 2 ? 'rgba(255,60,60,.55)' : 'rgba(255,240,200,.35)');
          grd.addColorStop(1, 'rgba(255,240,200,0)');
          c.fillStyle = grd; c.fillRect(v.x, v.y, v.w, v.h);
          // pedestal
          I.rect(220, 860, 280, 300, '#d7d2e2', { r: 14, lw: 9 });
          I.rect(190, 830, 340, 60, '#ece8f3', { r: 16, lw: 9 });
          // button
          const squish = pressed ? 0.45 : 1 + Math.sin(beg * 10) * 0.03;
          const wig = pressed ? 0 : Math.sin(beg * 23) * Math.max(0, Math.sin(beg * 3)) * 0.06;
          c.save(); c.translate(360, 830); c.rotate(wig);
          I.ellipse(0, 0, 200, 50, Ink.shade(col, -0.35), { lw: 9 });
          I.poly([-180, 0, -180, -150 * squish * 0.55, -120, -160 * squish, 0, -190 * squish, 120, -160 * squish, 180, -150 * squish * 0.55, 180, 0], col, { lw: 9, smooth: false });
          I.ellipse(0, -150 * squish * 0.9, 150, 50 * squish, Ink.shade(col, 0.15), { lw: 0 });
          I.gloss(-40, -120 * squish, 120, 0.7);
          if (!pressed) {
            I.eye(-50, -110 * squish, 26, g.ptr.x - 310, g.ptr.y - 720, { dir: true });
            I.eye(50, -110 * squish, 26, g.ptr.x - 410, g.ptr.y - 720, { dir: true });
            I.arc(0, -64, 26, 0.2, Math.PI - 0.2, { lw: 7 });
          } else {
            I.happyEye(-50, -60, 22); I.happyEye(50, -60, 22);
          }
          c.restore();
          if (!pressed) {
            // tempting sign
            const s = 1 + Math.max(0, Math.sin(beg * 9)) * 0.08;
            c.save(); c.translate(360, 470); c.scale(s, s); c.rotate(-0.06);
            I.rect(-170, -70, 340, 140, C.yellow, { r: 24, lw: 9, shade: true });
            I.text('PUSH', 0, 6, 96, C.white, { lw: 16 });
            c.restore();
            const by = Math.sin(beg * 12) * 14;
            I.poly([360, 640 + by, 320, 570 + by, 345, 570 + by, 345, 545 + by, 375, 545 + by, 375, 570 + by, 400, 570 + by], C.white, { lw: 7 });
          } else {
            I.text('OOPS', 360, 470, 120, C.red, { lw: 18, rot: -0.08 });
          }
        },
        down() {
          if (pressed) return;
          pressed = true; g.sfx('click'); g.sfx('alarm', 0.06); g.shake(16);
          g.burst(360, 700, { n: 16, kind: 'star', colors: [C.red, C.yellow], speed: 600, size: 16 });
          g.lose();
        }
      };
    }
  });

  // ======================================================================
  // PUMP: mash until the balloon pops.
  // ======================================================================
  OJ.def({
    id: 'pump', verb: 'Pump', hint: 'mash', bg: '#ffe08a', dur: 4, thumbT: 1.0,
    make(g) {
      const base = [9, 12, 15][g.level - 1];
      const need = Math.max(6, Math.round(base / (0.55 + 0.45 * g.speed)));
      const col = g.pick([C.red, C.sky, C.pink, C.green, C.grape]);
      let pumps = 0, r = 64, rv = 0, handle = 0, popped = false, popT = 0, idle = 0;
      if (g.thumb) { pumps = need * 0.6; }
      const target = () => 64 + 180 * Math.min(1, pumps / need);
      return {
        update(dt) {
          handle = Math.max(0, handle - dt * 7);
          idle += dt;
          if (!popped) {
            if (idle > 0.5 && pumps > 0) pumps = Math.max(0, pumps - dt * 0.8);
            const tg = target();
            rv += (tg - r) * 180 * dt; rv *= Math.pow(0.02, dt);
            r += rv * dt;
          } else popT += dt;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = '#f2c95e'; c.fillRect(v.x - 10, 1100, v.w + 20, v.y + v.h - 1100);
          I.line(v.x - 10, 1100, v.x + v.w + 10, 1100, { lw: 7 });
          const bx = 360, nozzleY = 760;
          // hose
          I.path([520, 1040, 600, 980, 560, 880, 420, 860, bx, nozzleY + 30], { lw: 20 });
          I.path([520, 1040, 600, 980, 560, 880, 420, 860, bx, nozzleY + 30], { lw: 9, color: '#4a4458', still: true });
          // pump
          const hy = 820 + handle * 120;
          I.line(520, hy, 520, 900, { lw: 12 });
          I.rect(430, hy - 22, 180, 36, C.dark, { r: 16, lw: 7 });
          I.rect(480, 900, 80, 190, C.red, { r: 14, lw: 8 });
          I.rect(440, 1080, 160, 26, C.dark, { r: 10, lw: 7 });
          // balloon
          if (!popped) {
            const k = Math.min(1, pumps / need);
            const tremble = k > 0.75 ? Math.sin(g.t * 70) * 5 * (k - 0.75) * 4 : 0;
            const cy = nozzleY - r * 1.05;
            I.poly([bx - 18, nozzleY + 30, bx + 18, nozzleY + 30, bx + 8, nozzleY, bx - 8, nozzleY], Ink.shade(col, -0.2), { lw: 6 });
            I.ellipse(bx + tremble, cy, r * 0.94, r * 1.06, col, { lw: 8 });
            I.gloss(bx + tremble, cy - r * 0.1, r);
            if (r > 110) {
              const fx = bx + tremble, fy = cy;
              I.eye(fx - r * 0.25, fy - r * 0.12, r * 0.12 + 6, 0, 1, { dir: true });
              I.eye(fx + r * 0.25, fy - r * 0.12, r * 0.12 + 6, 0, 1, { dir: true });
              I.circle(fx, fy + r * 0.22, r * 0.08 + 4, '#7a1f2b', { lw: 5 });
            }
          } else {
            const k = Math.min(1, popT * 6);
            I.star(bx, nozzleY - 220, 200 * (0.6 + k * 0.6), C.white, { lw: 9, points: 12, inner: 0.6, alpha: 1 - Math.max(0, popT - 0.25) * 3 });
            I.text('POP', bx, nozzleY - 220, 110 * (0.8 + k * 0.3), col, { lw: 16, alpha: Math.max(0, 1 - Math.max(0, popT - 0.4) * 3) });
            I.poly([bx - 18, nozzleY + 30, bx + 18, nozzleY + 30, bx + 10, nozzleY - 20, bx - 20, nozzleY - 4], Ink.shade(col, -0.2), { lw: 6 });
          }
        },
        down() {
          if (popped) return;
          handle = 1; idle = 0; pumps += 1;
          g.sfx('pump');
          g.beep(220 + 500 * Math.min(1, pumps / need), 0.08, { type: 'sine', vol: 0.12 });
          rv += 120;
          if (pumps >= need) {
            popped = true; g.sfx('bang'); g.shake(22); g.vibrate(30);
            g.burst(360, 760 - r, { n: 30, kind: 'confetti', colors: [col, C.yellow, C.white, C.sky], speed: 900, size: 18, grav: 900, life: 1.2 });
            g.burst(360, 760 - r, { n: 10, kind: 'shard', color: col, speed: 700, size: 16, life: 0.8 });
            g.win();
          }
        }
      };
    }
  });
})();
