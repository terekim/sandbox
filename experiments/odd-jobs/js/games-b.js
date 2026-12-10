'use strict';
/* Odd Jobs, games B: dodge, catch, unscrew, brush, peel, pluck, balance, toss, zip, crank */
(() => {
  const C = Ink.C;
  const I = Ink;
  const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // tracks circular drags around a centre; returns signed angle deltas
  function spinner(cx, cy, minR) {
    let last = null;
    return {
      down(x, y) { last = Math.atan2(y - cy, x - cx); },
      move(x, y) {
        if (last == null) return 0;
        const a = Math.atan2(y - cy, x - cx);
        let d = a - last;
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        last = a;
        if (Math.hypot(x - cx, y - cy) < minR) return 0;
        return d;
      },
      up() { last = null; }
    };
  }
  // a circular arrow showing which way to spin
  function spinHint(x, y, r, t, alpha) {
    const c = I.ctx();
    c.save(); c.globalAlpha *= alpha;
    const a0 = t * 2.2;
    I.arc(x, y, r, a0, a0 + 4.4, { lw: 16, color: C.ink });
    I.arc(x, y, r, a0, a0 + 4.4, { lw: 7, color: C.white, still: true });
    const ae = a0 + 4.4, hx = x + Math.cos(ae) * r, hy = y + Math.sin(ae) * r;
    const tx = -Math.sin(ae), ty = Math.cos(ae), nx = Math.cos(ae), ny = Math.sin(ae);
    I.poly([hx + tx * 34, hy + ty * 34, hx + nx * 26, hy + ny * 26, hx - nx * 26, hy - ny * 26], C.white, { lw: 6 });
    c.restore();
  }

  // a chunky white arrow pointing along ang (radians), centred at x, y
  function arrow(x, y, ang, len, alpha) {
    const c = I.ctx();
    c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(ang);
    const h = len / 2, w = 16, hw = 38, hl = 44;
    I.poly([-h, -w, h - hl, -w, h - hl, -hw, h, 0, h - hl, hw, h - hl, w, -h, w], C.white, { lw: 7 });
    c.restore();
  }

  // ======================================================================
  // DODGE: heavy things fall. Shadows warn you. Drag out of the way.
  // ======================================================================
  OJ.def({
    id: 'dodge', verb: 'Dodge', hint: 'drag', mode: 'survive', bg: '#f3b98a', dur: 4, thumbT: 1.55,
    make(g) {
      const FY = 1010;
      const col = g.pick([C.green, C.sky, C.pink, C.yellow, C.grape]);
      const p = { x: 360, tx: 360, flat: false, hop: 0 };
      const kinds = { anvil: 190, piano: 240, pot: 150, fish: 200 };
      const n = [2, 3, 4][g.level - 1];
      const warn = [0.78, 0.62, 0.52][g.level - 1];
      const FALL = 0.28;
      const drops = [];
      let at = 1.0;
      for (let i = 0; i < n; i++) {
        const k = g.pick(Object.keys(kinds));
        drops.push({ k, w: kinds[k], start: at, x: 0, st: 'wait', t: 0, y: -999 });
        at += g.rand(0.55, 0.72) - (g.level - 1) * 0.05;
      }
      if (g.thumb) {
        p.x = 220; p.tx = 220;
        Object.assign(drops[0], { k: 'piano', w: kinds.piano, st: 'still', x: 450, y: 640 });
      }
      function thing(d, x, y) {
        const c = I.ctx();
        c.save(); c.translate(x, y);
        if (d.k === 'anvil') {
          I.poly([-70, 0, 70, 0, 52, -26, 34, -32, 34, -62, 96, -74, 72, -106, -86, -106, -112, -84, -40, -62, -34, -32, -52, -26], '#5d5a6b', { lw: 7 });
          I.line(-70, -94, 50, -94, { lw: 4, color: 'rgba(255,255,255,.35)' });
        } else if (d.k === 'piano') {
          I.rect(-104, -26, 12, 26, C.ink, { lw: 0 }); I.rect(92, -26, 12, 26, C.ink, { lw: 0 });
          I.rect(-112, -214, 224, 192, '#2b2633', { r: 12, lw: 7 });
          I.rect(-122, -112, 244, 34, C.white, { r: 6, lw: 6 });
          for (let i = 0; i < 8; i++) if (i % 3 !== 2) I.rect(-104 + i * 28, -112, 13, 18, C.ink, { lw: 0, still: true });
          I.rect(-80, -190, 160, 56, '#4a4256', { r: 8, lw: 4 });
        } else if (d.k === 'pot') {
          I.line(0, -96, 4, -190, { lw: 8 });
          I.ellipse(-24, -150, 24, 12, C.green, { lw: 5, rot: -0.5 });
          for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; I.circle(Math.cos(a) * 30, -206 + Math.sin(a) * 30, 20, d.pc || C.pink, { lw: 5 }); }
          I.circle(0, -206, 18, C.yellow, { lw: 5 });
          I.poly([-56, 0, 56, 0, 70, -96, -70, -96], '#d9774a', { lw: 7 });
          I.rect(-80, -112, 160, 30, '#e88a5e', { r: 8, lw: 7 });
        } else {
          I.poly([86, -46, 130, -90, 118, -46, 130, -4], C.sky, { lw: 6 });
          I.ellipse(0, -46, 100, 46, C.sky, { lw: 7 });
          I.poly([-10, -86, 30, -110, 40, -84], C.sky, { lw: 5 });
          I.arc(-30, -46, 30, -1.2, 1.2, { lw: 5 });
          if (d.st === 'landed') I.deadEye(-62, -56, 14);
          else I.eye(-62, -56, 15, 0, -1, { dir: true });
        }
        c.restore();
      }
      return {
        update(dt) {
          if (!p.flat) p.x += (p.tx - p.x) * Math.min(1, dt * 16);
          if (g.done === 'win') p.hop += dt;
          for (const d of drops) {
            if (d.st === 'wait' && g.t >= d.start && !g.done) {
              d.st = 'warn'; d.t = 0;
              d.x = g.clamp(p.x + g.rand(-60, 60), 100, 620);
              if (d.k === 'pot') d.pc = g.pick([C.pink, C.red, C.sky, C.white]);
              g.sfx('blip');
            } else if (d.st === 'warn') {
              d.t += dt;
              if (d.t >= warn) { d.st = 'fall'; d.t = 0; g.sfx('whoosh'); }
            } else if (d.st === 'fall') {
              d.t += dt;
              const k = Math.min(1, d.t / FALL);
              d.y = g.lerp(g.view.y + 130, FY, k * k);
              if (k >= 1) {
                d.st = 'landed'; d.y = FY;
                g.sfx(d.k === 'piano' ? 'crash' : 'thud'); g.shake(14); g.vibrate(15);
                g.burst(d.x - d.w / 2, FY - 10, { n: 5, kind: 'puff', color: '#efe6da', speed: 260, size: 22, grav: -100, angle: Math.PI, spread: 0.5 });
                g.burst(d.x + d.w / 2, FY - 10, { n: 5, kind: 'puff', color: '#efe6da', speed: 260, size: 22, grav: -100, angle: 0, spread: 0.5 });
                if (!p.flat && Math.abs(d.x - p.x) < d.w * 0.4 + 30 && !g.done) {
                  p.flat = true; d.onTop = true; g.sfx('splat'); g.lose();
                }
              }
            }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // brick wall
          c.fillStyle = 'rgba(30,26,36,.09)';
          for (let y = Math.floor(v.y / 60) * 60; y < FY; y += 60) {
            const off = (Math.round(y / 60) % 2) * 60;
            for (let x = Math.floor(v.x / 120) * 120 - off; x < v.x + v.w; x += 120) c.fillRect(x + 4, y + 4, 112, 52);
          }
          c.fillStyle = '#8d8497'; c.fillRect(v.x - 10, FY, v.w + 20, v.y + v.h - FY + 10);
          I.line(v.x - 10, FY, v.x + v.w + 10, FY, { lw: 8 });
          for (const d of drops) if (d.st === 'landed' && !d.onTop) thing(d, d.x, d.y);
          // the dodger
          const x = p.x, hop = g.done === 'win' ? Math.abs(Math.sin(p.hop * 9)) * 50 : 0;
          if (p.flat) {
            I.ellipse(x, FY - 12, 90, 16, col, { lw: 7 });
            I.deadEye(x - 26, FY - 14, 10); I.deadEye(x + 26, FY - 14, 10);
          } else {
            I.shadow(x, FY + 4, 54);
            const moving = Math.abs(p.tx - p.x) > 8, st = moving ? Math.sin(g.t * 26) : 0;
            I.line(x - 16, FY - 40 - hop, x - 18 + st * 14, FY - hop, { lw: 9 }); I.line(x + 16, FY - 40 - hop, x + 18 - st * 14, FY - hop, { lw: 9 });
            const by = FY - 100 - hop;
            I.ellipse(x, by, 58, 62, col, { lw: 7 }); I.gloss(x, by, 58);
            let tgt = null;
            for (const d of drops) if (d.st === 'warn' || d.st === 'fall') { tgt = d; break; }
            const lx = tgt ? tgt.x - x : 0, ly = tgt ? -200 : 40;
            I.eye(x - 20, by - 18, 17, lx, ly, { dir: true }); I.eye(x + 20, by - 18, 17, lx, ly, { dir: true });
            if (g.done === 'win') I.arc(x, by + 14, 18, 0.2, Math.PI - 0.2, { lw: 6 });
            else if (tgt) I.circle(x, by + 22, 10, '#7a1f2b', { lw: 5 });
            else I.line(x - 12, by + 22, x + 12, by + 22, { lw: 5 });
            I.line(x - 54, by + 4, x - 80, by - 30 + st * 6, { lw: 9 }); I.line(x + 54, by + 4, x + 80, by - 30 - st * 6, { lw: 9 });
          }
          // warnings: the shadow and a blinking mark, drawn in front of everything on the floor
          for (const d of drops) {
            if (d.st === 'warn' || d.st === 'fall' || d.st === 'still') {
              const k = d.st === 'warn' ? d.t / warn : 1;
              c.save(); c.fillStyle = 'rgba(30,26,36,' + (0.18 + 0.3 * k) + ')';
              c.beginPath(); c.ellipse(d.x, FY + 6, d.w / 2 * (0.35 + 0.65 * k), 20 * (0.35 + 0.65 * k), 0, 0, 7); c.fill(); c.restore();
              if (d.st === 'warn' && Math.floor(g.t * 10) % 2 === 0) I.text('!', d.x, FY - 250, 90, C.red, { lw: 14 });
            }
          }
          for (const d of drops) if (d.st === 'warn' || d.st === 'fall' || d.st === 'still') thing(d, d.x + (d.st === 'warn' ? Math.sin(g.t * 50) * 4 : 0), d.st === 'warn' ? g.lerp(v.y - 20, v.y + 130, g.ease.out(d.t / warn)) : d.y);
          for (const d of drops) if (d.st === 'landed' && d.onTop) thing(d, d.x, d.y - 26);
        },
        down(x) { p.tx = g.clamp(x, 70, 650); },
        move(x) { if (g.ptr.down) p.tx = g.clamp(x, 70, 650); }
      };
    }
  });

  // ======================================================================
  // CATCH: a hen lays eggs off a wire. Don't let one hit the ground.
  // ======================================================================
  OJ.def({
    id: 'catch', verb: 'Catch', hint: 'drag', bg: '#9fdcff', dur: 4.6, thumbT: 1.7,
    make(g) {
      const need = [2, 3, 4][g.level - 1];
      const gap = [0.8, 0.62, 0.5][g.level - 1];
      const HY = 300, BY = 1030, GY = 1140;
      const hen = { x: g.rand(200, 520), tx: 360, flap: 0, col: g.pick([C.white, '#e8b07a']) };
      const eggCol = g.pick([C.white, '#f1d2a9', '#cdeefa']);
      const b = { x: 360, tx: 360 };
      const eggs = [];
      const plan = [];
      let tt = 1.0;
      for (let i = 0; i < need; i++) { plan.push({ at: tt, x: g.rand(110, 610) }); tt += gap; }
      let caught = 0;
      if (g.thumb) { hen.x = 470; }
      return {
        update(dt) {
          b.x += (b.tx - b.x) * Math.min(1, dt * 18);
          const nxt = plan.find(q => !q.done);
          if (nxt) {
            hen.tx = nxt.x;
            if (g.t >= nxt.at && !g.done) {
              nxt.done = true;
              eggs.push({ x: hen.x, y: HY + 10, vy: 0, st: 'fall', ox: 0, r: g.rand(-0.3, 0.3) });
              hen.flap = 0.35; g.beep(700, 0.06, { type: 'square', vol: 0.06 }); g.beep(560, 0.08, { type: 'square', vol: 0.06 });
            }
          }
          hen.x += g.clamp(hen.tx - hen.x, -1100 * dt, 1100 * dt);
          hen.flap = Math.max(0, hen.flap - dt);
          for (const e of eggs) {
            if (e.st === 'fall') {
              const py = e.y;
              e.vy += 1500 * dt; e.y += e.vy * dt; e.r += dt * 3;
              if (py < BY - 40 && e.y >= BY - 40 && Math.abs(e.x - b.x) < 105 && !g.done) {
                e.st = 'in'; e.ox = g.clamp(e.x - b.x, -60, 60); caught++;
                g.sfx('pop'); g.burst(e.x, BY - 40, { n: 6, kind: 'star', color: C.yellow, size: 12, speed: 300 });
                if (caught >= need) g.win();
              } else if (e.y >= GY) {
                e.st = 'splat'; e.y = GY;
                g.sfx('splat'); g.shake(8);
                g.burst(e.x, GY, { n: 8, kind: 'shard', color: eggCol, speed: 360, size: 12 });
                if (!g.done) g.lose();
              }
            }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // clouds and hills
          I.ellipse(140, 520, 90, 36, C.white, { lw: 5 }); I.ellipse(590, 620, 70, 30, C.white, { lw: 5 });
          I.ellipse(v.x + 120, GY, 360, 150, '#8fd48d', { lw: 6 });
          I.ellipse(v.x + v.w - 100, GY, 320, 120, '#8fd48d', { lw: 6 });
          c.fillStyle = '#6cc46e'; c.fillRect(v.x - 10, GY, v.w + 20, v.y + v.h - GY + 10);
          I.line(v.x - 10, GY, v.x + v.w + 10, GY, { lw: 8 });
          // splats
          for (const e of eggs) if (e.st === 'splat') {
            I.poly([e.x - 70, GY - 4, e.x - 40, GY - 22, e.x + 10, GY - 26, e.x + 60, GY - 14, e.x + 74, GY - 2], C.white, { lw: 5, smooth: true });
            I.ellipse(e.x, GY - 12, 22, 12, C.yellow, { lw: 5 });
          }
          // wire and posts
          I.line(v.x - 10, HY + 12, v.x + v.w + 10, HY + 12, { lw: 6 });
          // hen
          const hx = hen.x, hy = HY - 40, fl = hen.flap > 0 ? Math.sin(hen.flap * 50) : 0;
          I.line(hx - 14, hy + 30, hx - 14, HY + 10, { lw: 6, color: C.orange }); I.line(hx + 14, hy + 30, hx + 14, HY + 10, { lw: 6, color: C.orange });
          I.poly([hx - 70, hy - 4, hx - 104, hy - 40, hx - 96, hy + 4], hen.col, { lw: 6 });
          I.ellipse(hx, hy, 74, 54, hen.col, { lw: 7 });
          I.ellipse(hx - 10, hy + 4, 34, 18 + fl * 14, Ink.shade(hen.col, -0.08), { lw: 5, rot: -0.3 - fl * 0.5 });
          I.circle(hx + 50, hy - 40, 34, hen.col, { lw: 7 });
          I.poly([hx + 38, hy - 70, hx + 46, hy - 92, hx + 58, hy - 74, hx + 70, hy - 90, hx + 72, hy - 66], C.red, { lw: 5, smooth: true });
          I.poly([hx + 80, hy - 44, hx + 104, hy - 34, hx + 80, hy - 26], C.orange, { lw: 5 });
          I.ellipse(hx + 74, hy - 14, 8, 12, C.red, { lw: 4 });
          I.eye(hx + 58, hy - 48, 12, 0, 1, { dir: true, lw: 3 });
          // eggs
          const egg = (x, y, r) => { const c2 = I.ctx(); c2.save(); c2.translate(x, y); c2.rotate(r); I.ellipse(0, 0, 30, 38, eggCol, { lw: 6 }); I.gloss(0, -4, 30, 0.6); c2.restore(); };
          for (const e of eggs) if (e.st === 'fall') egg(e.x, e.y, e.r);
          // basket
          const bx = b.x;
          I.arc(bx, BY - 30, 100, Math.PI * 1.05, Math.PI * 1.95, { lw: 14 });
          I.arc(bx, BY - 30, 100, Math.PI * 1.05, Math.PI * 1.95, { lw: 6, color: '#d99a52', still: true });
          let i = 0;
          for (const e of eggs) if (e.st === 'in') { egg(bx + e.ox * 0.8, BY - 40 - (i % 2) * 8, 0.3 * (i % 2 ? 1 : -1)); i++; }
          I.poly([bx - 115, BY - 40, bx + 115, BY - 40, bx + 90, BY + 50, bx - 90, BY + 50], '#c98b45', { lw: 7 });
          for (let k = 0; k < 3; k++) I.line(bx - 108 + k * 4, BY - 14 + k * 24, bx + 108 - k * 4, BY - 14 + k * 24, { lw: 4, color: 'rgba(30,26,36,.45)' });
          // counter: little egg slots
          for (let k = 0; k < need; k++) {
            const sx = 360 + (k - (need - 1) / 2) * 60, sy = Math.max(170, g.view.y + 150);
            I.ellipse(sx, sy, 20, 26, k < caught ? eggCol : 'rgba(30,26,36,.18)', { lw: k < caught ? 5 : 0 });
          }
        },
        down(x) { b.tx = g.clamp(x, 110, 610); },
        move(x) { if (g.ptr.down) b.tx = g.clamp(x, 110, 610); }
      };
    }
  });

  // ======================================================================
  // OPEN: twist the stuck lid off a jar.
  // ======================================================================
  OJ.def({
    id: 'unscrew', verb: 'Open', hint: 'spin', bg: '#ffcfe0', dur: 4.5, thumbT: 1.2,
    make(g) {
      const JX = 360, LID = 560;
      const base = [1.6, 2.1, 2.6][g.level - 1];
      const need = Math.max(1.1, base / (0.55 + 0.45 * g.speed)) * Math.PI * 2;
      const kind = g.pick(['pickle', 'jam', 'honey']);
      const fillCol = { pickle: '#cfe39a', jam: '#e0405a', honey: '#ffb92e' }[kind];
      const lidCol = g.pick([C.red, C.yellow, C.green, C.sky]);
      const sp = spinner(JX, LID + 40, 40);
      let prog = 0, ang = 0, creak = 0, open = false, openT = 0, wob = 0;
      const lid = { x: JX, y: LID, vx: 0, vy: 0, r: 0 };
      if (g.thumb) { prog = need * 0.4; ang = 2; }
      function critter(x, y, t) {
        const c = I.ctx(); c.save(); c.translate(x, y);
        if (kind === 'pickle') {
          I.rect(-46, -90, 92, 200, '#7fbf3f', { r: 46, lw: 7 });
          [[-40, -40], [40, 0], [-40, 40], [38, -64]].forEach(([a, b]) => I.circle(a, b, 7, '#5e9e2a', { lw: 0 }));
          I.eye(-18, -40, 17, 0, -1, { dir: true }); I.eye(20, -40, 17, 0, -1, { dir: true });
          I.arc(0, -10, 16, 0.2, Math.PI - 0.2, { lw: 5 });
        } else if (kind === 'jam') {
          I.poly([0, 100, -80, -10, -60, -70, 0, -60, 60, -70, 80, -10], C.red, { lw: 7, smooth: true });
          I.poly([-40, -64, 0, -96, 40, -64, 0, -50], C.green, { lw: 5 });
          [[-30, 10], [24, 30], [0, 60], [34, -14]].forEach(([a, b]) => I.ellipse(a, b, 4, 7, C.yellow, { lw: 0 }));
          I.eye(-22, -24, 15, 0, -1, { dir: true }); I.eye(22, -24, 15, 0, -1, { dir: true });
          I.arc(0, 0, 14, 0.2, Math.PI - 0.2, { lw: 5 });
        } else {
          const fl = Math.sin(t * 60) * 0.5 + 0.5;
          I.ellipse(-30, -60, 34, 16 + fl * 16, 'rgba(255,255,255,.85)', { lw: 4, rot: -0.5 });
          I.ellipse(30, -60, 34, 16 + fl * 16, 'rgba(255,255,255,.85)', { lw: 4, rot: 0.5 });
          I.ellipse(0, 0, 70, 54, C.yellow, { lw: 7 });
          c.save(); c.beginPath(); c.ellipse(0, 0, 68, 52, 0, 0, 7); c.clip();
          I.rect(-14, -60, 22, 120, C.ink, { lw: 0 }); I.rect(26, -60, 22, 120, C.ink, { lw: 0 });
          c.restore();
          I.eye(-40, -10, 15, 0, -1, { dir: true }); I.eye(-6, -12, 15, 0, -1, { dir: true });
        }
        c.restore();
      }
      return {
        update(dt) {
          wob *= Math.pow(0.01, dt);
          if (open) {
            openT += dt;
            lid.vy += 2600 * dt; lid.x += lid.vx * dt; lid.y += lid.vy * dt; lid.r += lid.vx * 0.01 * dt;
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // shelf / table
          c.fillStyle = '#c98d5a'; c.fillRect(v.x - 10, 1080, v.w + 20, v.y + v.h - 1080);
          I.line(v.x - 10, 1080, v.x + v.w + 10, 1080, { lw: 8 });
          c.fillStyle = 'rgba(255,255,255,.3)';
          for (let y = Math.floor(v.y / 140) * 140; y < 1080; y += 140) for (let x = Math.floor(v.x / 140) * 140 + ((y / 140) % 2) * 70; x < v.x + v.w; x += 140) { c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); }
          I.shadow(JX, 1084, 190, 0.2);
          c.save(); c.translate(JX, 1080); c.rotate(Math.sin(g.t * 40) * wob * 0.03); c.translate(-JX, -1080);
          // critter rises
          if (open) {
            const k = g.ease.back(Math.min(1, openT / 0.4));
            c.save(); c.beginPath(); c.rect(JX - 300, -600, 600, LID + 690); c.clip();
            const bob = kind === 'honey' ? Math.sin(openT * 6) * 20 : 0;
            critter(JX + (kind === 'honey' ? Math.sin(openT * 3) * 80 * k : 0), g.lerp(LID + 120, LID - 70 - (kind === 'honey' ? 120 * k : 0), k) + bob, openT);
            c.restore();
          }
          // jar body
          I.rect(JX - 170, 620, 340, 450, fillCol, { r: 50, lw: 0 });
          c.save(); c.globalAlpha = 0.35; I.rect(JX - 170, 590, 340, 90, C.white, { r: 30, lw: 0 }); c.restore();
          if (kind === 'pickle') for (let i = 0; i < 4; i++) I.rect(JX - 130 + i * 66, 700 + (i % 2) * 70, 50, 220, '#8cc84b', { r: 25, lw: 5, rot: (i - 1.5) * 0.12 });
          if (kind === 'jam') for (let i = 0; i < 6; i++) I.circle(JX - 120 + i * 48, 760 + (i % 3) * 90, 18, '#b72d45', { lw: 0 });
          if (kind === 'honey') for (let i = 0; i < 5; i++) I.circle(JX - 100 + i * 50, 720 + (i % 2) * 140, 12, 'rgba(255,255,255,.5)', { lw: 0 });
          I.rect(JX - 180, 570, 360, 510, 'rgba(255,255,255,.22)', { r: 56, lw: 9 });
          I.line(JX - 130, 650, JX - 130, 1000, { lw: 14, color: 'rgba(255,255,255,.6)' });
          // label
          I.rect(JX - 110, 790, 220, 150, C.cream, { r: 16, lw: 6 });
          if (kind === 'pickle') I.rect(JX - 22, 820, 44, 90, '#7fbf3f', { r: 22, lw: 5 });
          else if (kind === 'jam') I.circle(JX, 865, 34, C.red, { lw: 5 });
          else I.poly([JX, 820, JX + 38, 842, JX + 38, 888, JX, 910, JX - 38, 888, JX - 38, 842], C.yellow, { lw: 5 });
          I.rect(JX - 150, 590, 300, 30, '#e8e1d6', { r: 10, lw: 6 });
          // lid
          const lx = open ? lid.x : JX, ly = open ? lid.y : LID - Math.min(1, prog / need) * 26;
          c.save(); c.translate(lx, ly); c.rotate(open ? lid.r : 0);
          I.rect(-180, -10, 360, 90, lidCol, { r: 18, lw: 8 });
          c.save(); c.beginPath(); c.rect(-176, -6, 352, 82); c.clip();
          for (let i = 0; i < 12; i++) {
            const xx = ((i * 40 + ang * 70) % 480 + 480) % 480 - 240;
            const sh = Math.cos(xx / 240 * Math.PI / 2);
            I.line(xx, 4, xx, 66, { lw: 6, color: 'rgba(30,26,36,' + (0.15 + 0.2 * sh) + ')' });
          }
          c.restore();
          I.rect(-176, -6, 352, 20, Ink.shade(lidCol, 0.25), { r: 10, lw: 0 });
          c.restore();
          c.restore();
          if (!open && !g.done) spinHint(JX, LID + 34, 250, g.t, g.t < 2.6 ? 0.85 : 0.35);
          if (open && openT < 0.5) I.text('POP', JX + 170, LID - 160, 90, C.white, { lw: 14, rot: 0.2, scale: 0.8 + openT });
        },
        down(x, y) { sp.down(x, y); },
        move(x, y) {
          if (open || !g.ptr.down) return;
          const d = sp.move(x, y);
          if (!d) return;
          ang += d; prog += Math.abs(d); wob = Math.min(1, wob + Math.abs(d));
          creak += Math.abs(d);
          if (creak > 0.6) { creak = 0; g.beep(g.rand(110, 170), 0.06, { type: 'sawtooth', vol: 0.08, lp: 900 }); }
          if (prog >= need && !g.done) {
            open = true; lid.vx = g.rand(-420, 420); lid.vy = -1500;
            g.sfx('pop'); g.hiss(0.5, { f: 5000, f2: 1500, q: 0.7, vol: 0.35 }); g.shake(10);
            g.burst(JX, LID, { n: 16, kind: 'dot', colors: [C.white, fillCol], speed: 600, size: 10, up: 300 });
            g.win();
          }
        },
        up() { sp.up(); }
      };
    }
  });

  // ======================================================================
  // BRUSH: scrub the dirty teeth clean.
  // ======================================================================
  OJ.def({
    id: 'brush', verb: 'Brush', hint: 'drag', bg: '#bfe9ff', dur: 4.5, thumbT: 1.0,
    make(g) {
      const MX = 360, MY = 680;
      const face = g.pick([C.orange, C.pink, C.green, C.yellow, C.grape]);
      const nDirty = [3, 4, 5][g.level - 1];
      const per = [240, 280, 320][g.level - 1];
      const teeth = [];
      for (let i = 0; i < 5; i++) teeth.push({ x: 178 + i * 91, y: 530, w: 84, h: 126, top: true, dirt: 0 });
      for (let i = 0; i < 5; i++) teeth.push({ x: 178 + i * 91, y: 720, w: 84, h: 116, top: false, dirt: 0 });
      g.shuffle(teeth.slice()).slice(0, nDirty).forEach(t => {
        t.dirt = 1;
        t.spots = [];
        for (let k = 0; k < 3; k++) t.spots.push({ x: g.rand(-24, 24), y: g.rand(-34, 34), r: g.rand(12, 22) });
      });
      let last = null, rub = null, moved = 0, foamT = 0, grin = 0;
      if (g.thumb) last = { x: 300, y: 590 };
      const dirtyLeft = () => teeth.filter(t => t.dirt > 0).length;
      return {
        update(dt) {
          moved *= Math.pow(0.001, dt);
          if (rub) rub.set(Math.min(1, moved / 25));
          if (g.done === 'win') grin += dt;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // bathroom tiles
          c.strokeStyle = 'rgba(30,26,36,.08)'; c.lineWidth = 4;
          for (let y = Math.floor(v.y / 100) * 100; y < v.y + v.h; y += 100) { c.beginPath(); c.moveTo(v.x, y); c.lineTo(v.x + v.w, y); c.stroke(); }
          for (let x = Math.floor(v.x / 100) * 100; x < v.x + v.w; x += 100) { c.beginPath(); c.moveTo(x, v.y); c.lineTo(x, v.y + v.h); c.stroke(); }
          // face
          I.ellipse(MX, 600, 400, 560, face, { lw: 10 });
          I.gloss(MX - 40, 400, 360, 0.3);
          const happy = g.done === 'win';
          const bx = g.ptr.down ? g.ptr.x : 360, by = g.ptr.down ? g.ptr.y : 700;
          if (happy) { I.happyEye(250, 250, 50); I.happyEye(470, 250, 50); }
          else { I.eye(250, 250, 52, bx - 250, by - 250, { dir: true }); I.eye(470, 250, 52, bx - 470, by - 250, { dir: true }); }
          I.ellipse(MX, 360, 36, 26, Ink.shade(face, -0.15), { lw: 6 });
          // mouth
          I.ellipse(MX, MY, 310, 230, '#e8505b', { lw: 9 });
          I.ellipse(MX, MY, 262, 186, '#5c1730', { lw: 6 });
          c.save(); c.beginPath(); c.ellipse(MX, MY, 258, 182, 0, 0, 7); c.clip();
          I.ellipse(MX, MY + 150, 170, 90, '#ff7a93', { lw: 6 });
          for (const t of teeth) {
            const ty = t.top ? t.y - t.h / 2 - 30 : t.y - t.h / 2 + 30;
            I.rect(t.x - t.w / 2, ty, t.w, t.h + 30, C.white, { r: 22, lw: 6 });
            if (t.dirt > 0) {
              c.save(); c.globalAlpha = Math.min(1, t.dirt * 1.3);
              for (const s of t.spots) I.circle(t.x + s.x, t.y + s.y, s.r, '#9c8a3a', { lw: 0 });
              c.restore();
            }
          }
          c.restore();
          I.ellipse(MX, MY, 262, 186, null, { lw: 6 });
          // sparkles on clean teeth
          for (const t of teeth) if (t.cleanT != null && g.t - t.cleanT < 0.6) {
            const k = (g.t - t.cleanT) / 0.6;
            I.star(t.x + 30, t.y - 30, 30 * (1 - k) + 8, C.yellow, { lw: 4, rot: k * 3 });
          }
          if (happy) for (let i = 0; i < 3; i++) I.star(170 + i * 190, MY - 220 - Math.sin(grin * 8 + i) * 10, 26, C.yellow, { lw: 4, rot: grin * 2 + i });
          // stink lines when still dirty
          if (!happy && dirtyLeft() > 0) for (let i = 0; i < 3; i++) {
            const sx = 250 + i * 110, ph = g.t * 3 + i;
            I.path([sx, 940, sx + Math.sin(ph) * 12, 980, sx - Math.sin(ph) * 12, 1020, sx, 1060], { lw: 6, color: 'rgba(120,140,60,.6)' });
          }
          // toothbrush
          if (g.ptr.down || g.thumb) {
            const x = g.thumb ? 300 : g.ptr.x, y = g.thumb ? 590 : g.ptr.y;
            c.save(); c.translate(x, y); c.rotate(-0.25 + Math.sin(g.t * 40) * 0.05);
            I.rect(50, -16, 300, 32, C.sky, { r: 16, lw: 7 });
            I.rect(-70, -26, 130, 52, C.white, { r: 14, lw: 7 });
            for (let i = 0; i < 6; i++) I.line(-60 + i * 22, -26, -60 + i * 22, -58, { lw: 8, color: i % 2 ? C.white : '#9fe0ff' });
            I.rect(-70, -66, 130, 40, null, { r: 10, lw: 6 });
            c.restore();
          }
        },
        down(x, y) { last = { x, y }; if (!rub) rub = g.hold('rub'); },
        move(x, y) {
          if (!last || !g.ptr.down || g.done) { last = { x, y }; return; }
          const d = g.dist(last.x, last.y, x, y);
          moved += d; last = { x, y };
          for (const t of teeth) {
            if (t.dirt <= 0) continue;
            if (Math.abs(x - t.x) < t.w / 2 + 34 && Math.abs(y - t.y) < t.h / 2 + 40) {
              t.dirt -= d / per;
              foamT -= d;
              if (foamT < 0) { foamT = 60; g.burst(x + g.rand(-30, 30), y + g.rand(-20, 20), { n: 2, kind: 'dot', color: C.white, speed: 120, size: 14, grav: -200, life: 0.6 }); }
              if (t.dirt <= 0) {
                t.dirt = 0; t.cleanT = g.t; g.sfx('sparkle');
                g.burst(t.x, t.y, { n: 6, kind: 'star', color: C.yellow, size: 12, speed: 300, grav: 200 });
                if (dirtyLeft() === 0) { g.win(); g.shake(6); }
              }
            }
          }
        },
        up() { last = null; if (rub) rub.set(0); }
      };
    }
  });

  // ======================================================================
  // PEEL: pull each strip of the banana down.
  // ======================================================================
  OJ.def({
    id: 'peel', verb: 'Peel', hint: 'drag', bg: '#8fe3c0', dur: 4.5, thumbT: 1.0,
    make(g) {
      const BX = 360, TOP = 330, BOT = 930, RX = 92, T0 = TOP + 50;
      const RY = (BOT - TOP) / 2, CY = (TOP + BOT) / 2;
      const REACH = 640;
      const strips = [
        { dir: -1, x0: BX - RX, x1: BX - RX / 3, p: 0, done: false, back: 0 },
        { dir: 0, x0: BX - RX / 3, x1: BX + RX / 3, p: 0, done: false, back: 0 },
        { dir: 1, x0: BX + RX / 3, x1: BX + RX, p: 0, done: false, back: 0 }
      ];
      const spots = [];
      for (let i = 0; i < 7; i++) spots.push({ x: g.rand(-70, 70), y: g.rand(T0 + 60, BOT - 60), r: g.rand(5, 11) });
      let held = null, rub = null, happy = 0, lastY = 0;
      if (g.thumb) { strips[0].p = 0.55; strips[2].p = 0.25; }
      function tip(s) {
        const hy = T0 + s.p * (REACH * 0.45);
        const len = s.p * REACH * 0.55;
        const mid = (s.x0 + s.x1) / 2;
        return { hx: mid, hy, tx: mid + s.dir * len * 0.62, ty: hy + len * (s.dir ? 0.8 : 1), len };
      }
      return {
        update(dt) {
          for (const s of strips) if (s.back > 0) { s.back -= dt; s.p = Math.max(0, s.p - dt * 3); }
          if (g.done === 'win') happy += dt;
          if (rub && held == null) rub.set(0);
        },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = 'rgba(255,255,255,.18)';
          for (let x = Math.floor(v.x / 160) * 160; x < v.x + v.w; x += 160) c.fillRect(x, v.y, 80, v.h);
          c.fillStyle = '#f7e3c3'; c.fillRect(v.x - 10, 1040, v.w + 20, v.y + v.h - 1040);
          I.line(v.x - 10, 1040, v.x + v.w + 10, 1040, { lw: 8 });
          I.ellipse(BX, 1040, 180, 30, C.white, { lw: 7 });
          I.shadow(BX, 1030, 100, 0.2);
          const hop = happy > 0 ? Math.abs(Math.sin(happy * 10)) * 30 : 0;
          c.save(); c.translate(0, -hop);
          // flesh
          I.ellipse(BX, CY, RX - 4, RY, '#fff3c4', { lw: 7 });
          // covered peel
          c.save(); c.beginPath(); c.ellipse(BX, CY, RX, RY + 4, 0, 0, 7); c.clip();
          for (const s of strips) {
            const t = tip(s);
            I.rect(s.x0 - 2, t.hy, s.x1 - s.x0 + 4, BOT - t.hy + 20, C.yellow, { lw: 0 });
            I.line(s.x0, t.hy, s.x0, BOT, { lw: 4, color: 'rgba(30,26,36,.35)' });
            for (const sp of spots) if (BX + sp.x > s.x0 && BX + sp.x < s.x1 && sp.y > t.hy + 10) I.circle(BX + sp.x, sp.y, sp.r, '#8a5a2b', { lw: 0, still: true });
          }
          c.restore();
          I.ellipse(BX, CY, RX, RY, null, { lw: 7 });
          I.ellipse(BX, BOT - 4, 18, 12, '#5a3a22', { lw: 5 });
          // face on the flesh once peeled
          const peeled = strips.filter(s => s.done).length;
          if (peeled > 0 || g.done) {
            const fy = TOP + 150;
            if (g.done === 'win') { I.happyEye(BX - 28, fy, 18); I.happyEye(BX + 28, fy, 18); I.poly([BX - 22, fy + 40, BX + 22, fy + 40, BX, fy + 64], '#7a1f2b', { lw: 5, smooth: true }); }
            else if (strips[1].done) { I.eye(BX - 28, fy, 18, 0, 1, { dir: true }); I.eye(BX + 28, fy, 18, 0, 1, { dir: true }); }
          }
          // flaps
          for (const s of strips) {
            const t = tip(s), w = (s.x1 - s.x0) + 6;
            if (t.len < 10) {
              // little tab sticking up at the top
              const tx = (s.x0 + s.x1) / 2 + s.dir * 18;
              I.poly([tx - w / 2 + 6, T0 + 10, tx + w / 2 - 6, T0 + 10, tx + s.dir * 22 + 8, T0 - 56, tx + s.dir * 22 - 8, T0 - 56], C.yellow, { lw: 6 });
              continue;
            }
            const pts = [t.hx - w / 2, t.hy, t.hx + w / 2, t.hy,
              t.tx + w * 0.38 + s.dir * 6, t.ty, t.tx, t.ty + 16, t.tx - w * 0.38 + s.dir * 6, t.ty];
            I.poly(pts, '#fff1b8', { lw: 6, smooth: false });
            I.line(t.hx - w / 2 + 4, t.hy + 4, t.tx - w * 0.3, t.ty - 4, { lw: 6, color: C.yellow });
            I.line(t.hx + w / 2 - 4, t.hy + 4, t.tx + w * 0.3, t.ty - 4, { lw: 6, color: C.yellow });
          }
          c.restore();
          if (!held && !g.done && strips.every(s => s.p < 0.3)) {
            const k = (g.t * 1.3) % 1;
            arrow(BX + 200, 430 + k * 120, Math.PI / 2, 130, Math.min(1, (1 - k) * 2));
          }
        },
        down(x, y) {
          let best = null, bd = 130;
          for (const s of strips) {
            if (s.done) continue;
            const t = tip(s);
            const tx = t.len < 10 ? (s.x0 + s.x1) / 2 + s.dir * 30 : t.tx, ty = t.len < 10 ? T0 - 30 : t.ty;
            const d = g.dist(x, y, tx, ty);
            if (d < bd) { bd = d; best = s; }
          }
          if (best) { held = best; best.back = 0; lastY = y; if (!rub) rub = g.hold('rub'); g.sfx('tap'); }
        },
        move(x, y) {
          if (!held || g.done) return;
          const np = g.clamp((y - T0 + 30) / REACH, 0, 1);
          if (np > held.p) { if (rub) rub.set(Math.min(1, (y - lastY) / 12)); held.p = np; }
          lastY = y;
          if (held.p >= 0.92) {
            held.p = 1; held.done = true; held = null;
            g.sfx('swish'); g.burst(BX, 600, { n: 5, kind: 'star', color: C.yellow, speed: 300, size: 12 });
            if (rub) rub.set(0);
            if (strips.every(s => s.done)) { g.win(); g.sfx('boing'); }
          }
        },
        up() {
          if (held && g.level >= 2 && held.p < 0.5) { held.back = 0.4; g.sfx('boing'); }
          held = null;
        }
      };
    }
  });

  // ======================================================================
  // PLUCK: tap each long hair to pluck it.
  // ======================================================================
  OJ.def({
    id: 'pluck', verb: 'Pluck', hint: 'tap', bg: '#ffe08a', dur: 4, thumbT: 1.0,
    make(g) {
      const skin = g.pick([C.skin, '#f2b48a', '#d9925e', '#9be29b', '#c5b3ff']);
      const n = [3, 4, 5][g.level - 1];
      const lenR = [[140, 180], [110, 150], [75, 105]][g.level - 1];
      const roots = g.shuffle([
        { x: 296, y: 720, a: 1.95 }, { x: 312, y: 724, a: 1.55 },
        { x: 424, y: 720, a: 1.2 }, { x: 408, y: 724, a: 1.6 },
        { x: 520, y: 990, a: 0.5 }, { x: 196, y: 600, a: 3.6 }, { x: 540, y: 560, a: -0.4 }
      ]).slice(0, n);
      const hairs = roots.map(r => ({ x: r.x, y: r.y, a: r.a + g.rand(-0.2, 0.2), len: g.rand(lenR[0], lenR[1]), ph: g.rand(6), gone: false, fly: null }));
      let wince = 0, relief = 0;
      function hairPts(h) {
        const pts = [];
        const sway = Math.sin(g.t * 5 + h.ph) * 0.15;
        for (let i = 0; i <= 6; i++) {
          const k = i / 6, a = h.a + sway * k;
          const curl = Math.sin(k * 7 + h.ph) * 10 * k;
          pts.push(h.x + Math.cos(a) * h.len * k - Math.sin(a) * curl, h.y + Math.sin(a) * h.len * k + Math.cos(a) * curl);
        }
        return pts;
      }
      return {
        update(dt) {
          wince = Math.max(0, wince - dt);
          if (g.done === 'win') relief += dt;
          for (const h of hairs) if (h.fly) { const f = h.fly; f.vy += 1800 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vr * dt; }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // face fills the screen
          I.ellipse(360, 640, 470, 720, skin, { lw: 12 });
          I.gloss(300, 400, 400, 0.25);
          // eyebrows and eyes
          const sq = wince > 0;
          const ey = 330;
          I.line(170, ey - 90 + (sq ? 20 : 0), 300, ey - 110 + (sq ? 30 : 0), { lw: 16 });
          I.line(420, ey - 110 + (sq ? 30 : 0), 550, ey - 90 + (sq ? 20 : 0), { lw: 16 });
          if (sq) {
            I.path([200, ey - 20, 250, ey, 200, ey + 20], { lw: 10 }); I.path([520, ey - 20, 470, ey, 520, ey + 20], { lw: 10 });
            I.poly([190, ey + 40, 200, ey + 70, 190, ey + 82, 180, ey + 70], C.sky, { lw: 4, smooth: true });
          } else if (g.done === 'win') { I.happyEye(235, ey, 44); I.happyEye(485, ey, 44); }
          else { I.eye(235, ey, 46, 0, 1, { dir: true }); I.eye(485, ey, 46, 0, 1, { dir: true }); }
          // nose
          I.ellipse(360, 610, 150, 150, Ink.shade(skin, -0.06), { lw: 10 });
          I.ellipse(296, 712, 34, 22, Ink.shade(skin, -0.55), { lw: 6 });
          I.ellipse(424, 712, 34, 22, Ink.shade(skin, -0.55), { lw: 6 });
          I.gloss(330, 570, 130, 0.5);
          // moles
          I.circle(520, 990, 14, '#6b4a3a', { lw: 0 });
          I.circle(196, 600, 10, '#6b4a3a', { lw: 0 });
          // mouth
          if (g.done === 'win') I.poly([270, 880, 450, 880, 420, 940, 360, 960, 300, 940], '#7a1f2b', { lw: 7, smooth: true });
          else if (sq) I.path([270, 910, 310, 890, 350, 910, 390, 890, 430, 910, 450, 900], { lw: 8 });
          else I.arc(360, 840, 80, 0.35 * Math.PI, 0.65 * Math.PI, { lw: 8 });
          // hairs
          for (const h of hairs) {
            if (h.gone) {
              if (h.fly && h.fly.y < v.y + v.h + 200) {
                c.save(); c.translate(h.fly.x, h.fly.y); c.rotate(h.fly.r);
                I.path([0, 0, 10, h.len * 0.3, -8, h.len * 0.6, 4, h.len * 0.9], { lw: 6 });
                c.restore();
              }
              continue;
            }
            I.path(hairPts(h), { lw: 7 });
          }
          if (g.done === 'win') I.star(360, 520, 30 + Math.sin(relief * 10) * 6, C.white, { lw: 5, rot: relief });
        },
        down(x, y) {
          let best = null, bd = 64;
          for (const h of hairs) {
            if (h.gone) continue;
            const pts = hairPts(h);
            for (let i = 2; i < pts.length; i += 2) { const d = g.dist(x, y, pts[i], pts[i + 1]); if (d < bd) { bd = d; best = h; } }
          }
          if (!best) { g.sfx('tap'); return; }
          best.gone = true;
          best.fly = { x: best.x, y: best.y, vx: g.rand(-300, 300), vy: -900, r: 0, vr: g.rand(-12, 12) };
          wince = 0.35;
          g.sfx('snip'); g.beep(g.rand(900, 1200), 0.08, { type: 'sine', f2: 1600, vol: 0.12 }); g.shake(6); g.vibrate(8);
          if (hairs.every(h => h.gone)) { g.win(); g.sfx('sparkle'); }
        }
      };
    }
  });

  // ======================================================================
  // BALANCE: keep the tall thing upright by moving underneath it.
  // ======================================================================
  OJ.def({
    id: 'balance', verb: 'Balance', hint: 'drag', mode: 'survive', bg: '#ffd27a', dur: 4.5, thumbT: 1.0,
    make(g) {
      const BY = 900, LE = 300;
      const K = [3, 4, 5][g.level - 1];
      const kind = g.pick(['broom', 'cups', 'lamp']);
      const col = g.pick([C.pink, C.sky, C.green, C.orange]);
      const st = { th: (g.chance(0.5) ? 1 : -1) * g.rand(0.03, 0.05), w: 0, bx: 360, tx: 360, fallen: false, broke: false };
      const gusts = [];
      if (g.level >= 2) { gusts.push({ at: g.rand(1.8, 2.6), dir: g.pick([-1, 1]), t: -1 }); }
      if (g.level >= 3) { gusts.push({ at: g.rand(3.0, 3.6), dir: g.pick([-1, 1]), t: -1 }); }
      let grab = null;
      if (g.thumb) st.th = 0.22;
      function object() {
        if (kind === 'broom') {
          I.line(0, 0, 0, -400, { lw: 18 }); I.line(0, 0, 0, -400, { lw: 9, color: '#c98d5a', still: true });
          I.rect(-14, -420, 28, 24, C.red, { r: 6, lw: 5 });
          I.poly([-20, -416, 20, -416, 70, -520, -70, -520], C.yellow, { lw: 7 });
          for (let i = -2; i <= 2; i++) I.line(i * 10, -420, i * 26, -514, { lw: 3, color: 'rgba(30,26,36,.4)' });
        } else if (kind === 'cups') {
          I.line(0, 0, 0, -40, { lw: 10 });
          for (let i = 0; i < 5; i++) {
            const y = -40 - i * 92;
            I.ellipse(0, y, 70, 14, C.white, { lw: 6 });
            I.arc(52, y - 44, 22, -1.3, 1.3, { lw: 9 });
            I.poly([-52, y - 10, 52, y - 10, 58, y - 80, -58, y - 80], i % 2 ? col : C.white, { lw: 6 });
          }
        } else {
          I.line(0, 0, 0, -380, { lw: 14 }); I.line(0, 0, 0, -380, { lw: 6, color: '#9a9aa6', still: true });
          I.circle(0, -392, 26, '#fff7b0', { lw: 5 });
          I.poly([-60, -380, 60, -380, 96, -470, -96, -470], col, { lw: 7 });
        }
      }
      return {
        update(dt) {
          // moving the base slides it under the top: the tilt changes directly
          if (!st.fallen) {
            const nb = st.bx + (st.tx - st.bx) * Math.min(1, dt * 22);
            st.th -= (nb - st.bx) * Math.cos(st.th) / LE;
            st.bx = nb;
          }
          const k = g.done === 'win' ? 0 : K;
          st.w += k * Math.sin(st.th) * dt;
          st.w *= Math.pow(g.done === 'win' ? 0.02 : 0.15, dt);
          for (const gu of gusts) {
            if (gu.t < 0 && g.t >= gu.at && !g.done) { gu.t = 0; st.w += gu.dir * 0.55; g.sfx('whoosh'); }
            if (gu.t >= 0) gu.t += dt;
          }
          st.th += st.w * dt;
          if (!st.fallen && Math.abs(st.th) > 1.05 && !g.done) { st.fallen = true; g.sfx('buzz'); g.lose(); }
          if (st.fallen) {
            st.w += Math.sign(st.th) * 6 * dt;
            if (Math.abs(st.th) > 1.62) {
              st.th = Math.sign(st.th) * 1.62; st.w = 0;
              if (!st.broke) {
                st.broke = true; g.sfx('crash'); g.shake(14);
                const tx = st.bx + Math.sin(st.th) * 420, ty = BY + 140;
                g.burst(tx, ty, { n: 12, kind: kind === 'cups' ? 'shard' : 'puff', colors: [C.white, col], speed: 500, size: 16 });
              }
            }
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // circus curtain stripes and stage
          for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w; x += 120) { c.fillStyle = 'rgba(255,90,60,.35)'; c.fillRect(x, v.y, 60, 1100 - v.y); }
          c.fillStyle = '#b8423b'; c.fillRect(v.x - 10, 1100, v.w + 20, v.y + v.h - 1100);
          I.line(v.x - 10, 1100, v.x + v.w + 10, 1100, { lw: 8 });
          // gust lines
          for (const gu of gusts) if (gu.t >= 0 && gu.t < 0.6) {
            for (let i = 0; i < 4; i++) {
              const x0 = gu.dir > 0 ? v.x + gu.t * 1600 - 200 : v.x + v.w - gu.t * 1600 + 200;
              const y = 360 + i * 90;
              I.line(x0, y, x0 + gu.dir * 160, y, { lw: 6, color: 'rgba(255,255,255,.85)' });
            }
          }
          // performer
          const x = st.bx;
          I.shadow(x, 1104, 80);
          I.line(x - 22, 1060, x - 26, 1100, { lw: 10 }); I.line(x + 22, 1060, x + 26, 1100, { lw: 10 });
          I.ellipse(x, 1010, 70, 72, col, { lw: 8 }); I.gloss(x, 1000, 70);
          // arm up to the palm
          I.path([x + 50, 990, x + 30, 950, x, BY + 18], { lw: 12 });
          I.ellipse(x, BY + 10, 34, 14, C.white, { lw: 6 });
          const topX = x + Math.sin(st.th) * 420, topY = BY - Math.cos(st.th) * 420;
          const worried = Math.abs(st.th) > 0.45 || st.fallen;
          I.eye(x - 24, 990, 18, topX - x, topY - 990, { dir: true, pupil: worried ? 0.35 : 0.5 });
          I.eye(x + 22, 990, 18, topX - x, topY - 990, { dir: true, pupil: worried ? 0.35 : 0.5 });
          if (g.done === 'win') I.arc(x, 1024, 16, 0.2, Math.PI - 0.2, { lw: 6 });
          else if (worried) I.circle(x, 1030, 10, '#7a1f2b', { lw: 5 });
          else I.line(x - 12, 1030, x + 12, 1030, { lw: 5 });
          if (worried && !st.fallen) I.poly([x + 56, 950, x + 66, 976, x + 58, 986, x + 48, 976], C.sky, { lw: 4, smooth: true });
          // the object pivoting on the palm
          c.save(); c.translate(x, BY); c.rotate(st.th);
          object();
          c.restore();
        },
        down(x) { grab = { px: x, bx: st.tx }; },
        move(x) { if (grab && g.ptr.down && !st.fallen) st.tx = g.clamp(grab.bx + (x - grab.px) * 1.15, 90, 630); },
        up() { grab = null; }
      };
    }
  });

  // ======================================================================
  // TOSS: flick the paper ball into the bin.
  // ======================================================================
  OJ.def({
    id: 'toss', verb: 'Toss', hint: 'flick', bg: '#d6e4ff', dur: 5, thumbT: 1.0,
    make(g) {
      const FY = 1080, SX = 170, SY = FY - 36, R = 34, GR = 2600;
      const wind = [0, 380, 520][g.level - 1] * g.pick([-1, 1]);
      const binX0 = g.rand(470, 580);
      const bin = { x: binX0, top: FY - 180 };
      const ball = { x: SX, y: SY, vx: 0, vy: 0, st: 'rest', restT: 0, trail: [] };
      const shape = [];
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const r = R * g.rand(0.82, 1.12); shape.push(Math.cos(a) * r, Math.sin(a) * r); }
      let samples = [], held = false, thrown = 0, inT = 0;
      if (g.thumb) { ball.st = 'fly'; ball.x = 380; ball.y = 600; ball.vx = 300; }
      const now = () => performance.now() / 1000;
      function reset() { ball.st = 'rest'; ball.x = SX; ball.y = SY; ball.vx = ball.vy = 0; ball.trail = []; g.burst(SX, SY, { n: 5, kind: 'puff', color: C.white, speed: 160, size: 18, grav: -50 }); }
      return {
        update(dt) {
          if (g.level >= 3) bin.x = binX0 - 40 + Math.sin(g.t * 1.7) * 90;
          if (ball.st === 'fly') {
            const py = ball.y;
            ball.vx += wind * dt; ball.vy += GR * dt;
            ball.x += ball.vx * dt; ball.y += ball.vy * dt;
            ball.trail.push(ball.x, ball.y); if (ball.trail.length > 16) ball.trail.splice(0, 2);
            const dx = ball.x - bin.x;
            if (ball.vy > 0 && py < bin.top && ball.y >= bin.top) {
              if (Math.abs(dx) < 66) {
                ball.st = 'in'; ball.vx *= 0.2; inT = 0;
                if (!g.done) { g.win(); g.sfx('swish'); g.burst(bin.x, bin.top, { n: 10, kind: 'star', color: C.yellow, size: 16, speed: 420, up: 200 }); }
              } else if (Math.abs(dx) < 66 + R + 10) {
                ball.vy = -Math.abs(ball.vy) * 0.45; ball.vx = (dx > 0 ? 1 : -1) * Math.max(160, Math.abs(ball.vx) * 0.5);
                ball.y = bin.top - 1; g.sfx('whap');
              }
            }
            if (ball.y > bin.top + 10 && ball.st === 'fly' && Math.abs(dx) < 80 + R) {
              ball.vx = (dx > 0 ? 1 : -1) * Math.abs(ball.vx) * 0.5;
              ball.x = bin.x + (dx > 0 ? 1 : -1) * (80 + R);
            }
            if (ball.y >= FY - R) {
              ball.y = FY - R;
              if (Math.abs(ball.vy) > 260) { ball.vy *= -0.38; ball.vx *= 0.6; g.sfx('blop'); }
              else { ball.vy = 0; ball.vx *= Math.pow(0.02, dt); ball.restT += dt; if (ball.restT > 0.35 && !g.done) reset(); }
            }
            if (ball.x < g.view.x - 120 || ball.x > g.view.x + g.view.w + 120) { if (!g.done) reset(); else ball.st = 'gone'; }
          } else if (ball.st === 'in') {
            inT += dt; ball.y = Math.min(bin.top + 90, ball.y + 700 * dt); ball.x += (bin.x - ball.x) * Math.min(1, dt * 10);
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // office wall and floor
          c.fillStyle = 'rgba(30,26,36,.05)';
          for (let x = Math.floor(v.x / 90) * 90; x < v.x + v.w; x += 90) c.fillRect(x, v.y, 6, FY - v.y);
          I.rect(80, 260, 260, 170, C.white, { lw: 7, rot: -0.03 });
          I.path([110, 400, 170, 340, 220, 370, 300, 290], { lw: 7, color: C.green });
          c.fillStyle = '#7d8bb0'; c.fillRect(v.x - 10, FY, v.w + 20, v.y + v.h - FY + 10);
          I.line(v.x - 10, FY, v.x + v.w + 10, FY, { lw: 8 });
          // fan and wind
          if (wind) {
            const fx = wind > 0 ? v.x + 30 : v.x + v.w - 30, fd = wind > 0 ? 1 : -1;
            I.rect(fx - 20, 640, 40, 440, '#c3c7d6', { r: 10, lw: 6 });
            I.circle(fx + fd * 20, 600, 90, '#e8ebf3', { lw: 8 });
            for (let i = 0; i < 3; i++) { const a = g.t * 30 + i * 2.09; I.ellipse(fx + fd * 20 + Math.cos(a) * 40, 600 + Math.sin(a) * 40, 34, 16, C.sky, { lw: 4, rot: a }); }
            I.circle(fx + fd * 20, 600, 14, C.ink, { lw: 0 });
            for (let i = 0; i < 4; i++) {
              const ph = ((g.t * 0.9 + i * 0.25) % 1);
              const lx = fx + fd * (120 + ph * (v.w - 240)), ly = 470 + i * 110 + Math.sin(ph * 6 + i) * 20;
              I.line(lx, ly, lx + fd * 90, ly, { lw: 6, color: 'rgba(255,255,255,' + (0.9 * (1 - ph)) + ')' });
            }
          }
          // aiming hint before the first throw
          if (!thrown && ball.st === 'rest' && !g.thumb) {
            const pts = [];
            for (let i = 1; i <= 7; i++) { const k = i / 8; pts.push(SX + (bin.x - SX) * k, SY - Math.sin(k * Math.PI) * 420 - (bin.top - SY) * k); }
            for (let i = 0; i < pts.length; i += 2) I.circle(pts[i], pts[i + 1], 9, 'rgba(255,255,255,.75)', { lw: 0, still: true });
          }
          // bin back rim
          I.ellipse(bin.x, bin.top, 84, 22, '#4b5368', { lw: 7 });
          // ball behind the bin front when inside
          const drawBall = () => {
            c.save(); c.translate(ball.x, ball.y); c.rotate(ball.x * 0.02);
            I.poly(shape, C.white, { lw: 6 });
            I.path([-16, -10, 0, 4, 14, -6], { lw: 3, color: 'rgba(30,26,36,.5)' });
            I.path([-10, 14, 8, 10], { lw: 3, color: 'rgba(30,26,36,.5)' });
            c.restore();
          };
          if (ball.st === 'in') { c.save(); c.beginPath(); c.rect(bin.x - 90, bin.top - 400, 180, 400); c.clip(); drawBall(); c.restore(); }
          // bin
          I.poly([bin.x - 84, bin.top, bin.x + 84, bin.top, bin.x + 66, FY, bin.x - 66, FY], '#9aa3b8', { lw: 8 });
          for (let i = -1; i <= 1; i++) I.line(bin.x + i * 40, bin.top + 24, bin.x + i * 32, FY - 20, { lw: 5, color: 'rgba(30,26,36,.3)' });
          I.ellipse(bin.x, bin.top, 84, 22, null, { lw: 8 });
          // trail and ball
          if (ball.st === 'fly') for (let i = 0; i < ball.trail.length; i += 4) I.circle(ball.trail[i], ball.trail[i + 1], 4 + i * 0.4, 'rgba(255,255,255,.6)', { lw: 0, still: true });
          if (ball.st === 'rest' || ball.st === 'fly' || ball.st === 'held') drawBall();
          if (ball.st === 'rest' && !held) I.shadow(SX, FY + 2, 40);
        },
        down(x, y) {
          if (ball.st !== 'rest' || g.done) return;
          held = true; ball.st = 'held'; samples = [{ x, y, t: now() }];
        },
        move(x, y) {
          if (!held) return;
          samples.push({ x, y, t: now() });
          if (samples.length > 12) samples.shift();
          // the ball follows the finger on a short leash
          const dx = x - SX, dy = y - SY, d = Math.hypot(dx, dy), m = Math.min(1, 110 / (d || 1));
          ball.x = SX + dx * m; ball.y = Math.min(SY, SY + dy * m);
        },
        up(x, y) {
          if (!held) return;
          held = false;
          samples.push({ x, y, t: now() });
          const last = samples[samples.length - 1];
          let first = samples[0];
          for (const s of samples) if (last.t - s.t <= 0.1) { first = s; break; }
          const dt = Math.max(0.016, last.t - first.t);
          let vx = (last.x - first.x) / dt * 0.65, vy = (last.y - first.y) / dt * 0.65;
          const sp = Math.hypot(vx, vy);
          if (sp > 2300) { vx *= 2300 / sp; vy *= 2300 / sp; }
          if (vy > -250 || sp < 300) { ball.st = 'rest'; ball.x = SX; ball.y = SY; return; }
          ball.st = 'fly'; ball.vx = vx; ball.vy = vy; ball.restT = 0; ball.trail = [];
          thrown++; g.sfx('swish');
        }
      };
    }
  });

  // ======================================================================
  // ZIP: pull the zipper all the way up before they freeze.
  // ======================================================================
  OJ.def({
    id: 'zip', verb: 'Zip', hint: 'drag', bg: '#cfe8ff', dur: 4.5, thumbT: 1.0,
    make(g) {
      const jacket = g.pick([C.red, C.green, C.orange, C.grape, C.sky]);
      const head = g.pick([C.yellow, C.pink, C.skin, C.lime]);
      const bend = [0, 60, 100][g.level - 1] * g.pick([-1, 1]);
      const tol = [150, 120, 100][g.level - 1];
      const N = 60, path = [];
      const P0 = [360, 1110], P1 = [360 + bend, 900], P2 = [360 - bend, 640], P3 = [360, 440];
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), u = 1 - t;
        path.push(u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0],
          u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1]);
      }
      let s = 0, held = false, slide = 0, rasp = 0, warm = 0;
      const flakes = [];
      for (let i = 0; i < 18; i++) flakes.push({ x: g.rand(-200, 920), y: g.rand(-200, 1300), s: g.rand(6, 13), v: g.rand(80, 160) });
      if (g.thumb) s = 0.45;
      const at = (q) => { const i = Math.round(g.clamp(q, 0, 1) * (N - 1)); return [path[i * 2], path[i * 2 + 1], i]; };
      return {
        update(dt) {
          for (const f of flakes) { f.y += f.v * dt; f.x += Math.sin(g.t * 2 + f.s) * 20 * dt; if (f.y > g.view.y + g.view.h + 20) { f.y = g.view.y - 20; } }
          if (slide > 0) { const d = Math.min(slide, dt * 0.6); s = Math.max(0, s - d); slide -= d; }
          if (g.done === 'win') warm += dt;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          c.fillStyle = '#f4f8ff'; c.fillRect(v.x - 10, 1180, v.w + 20, v.y + v.h - 1180);
          I.line(v.x - 10, 1180, v.x + v.w + 10, 1180, { lw: 7 });
          const shiver = g.done === 'win' ? 0 : Math.sin(g.t * 70) * 4 * (1 - s);
          c.save(); c.translate(shiver, 0);
          // head
          const hy = 270;
          I.ellipse(360, hy, 140, 130, head, { lw: 9 });
          I.gloss(360, hy - 10, 130);
          if (g.done === 'win') { I.happyEye(310, hy - 20, 26); I.happyEye(410, hy - 20, 26); I.arc(360, hy + 30, 34, 0.2, Math.PI - 0.2, { lw: 7 }); c.save(); c.globalAlpha = 0.5; I.ellipse(280, hy + 30, 24, 14, C.pink, { lw: 0 }); I.ellipse(440, hy + 30, 24, 14, C.pink, { lw: 0 }); c.restore(); }
          else {
            I.eye(310, hy - 20, 27, 0, 1, { dir: true }); I.eye(410, hy - 20, 27, 0, 1, { dir: true });
            I.rect(320, hy + 34, 80, 30, C.white, { r: 8, lw: 5 });
            for (let i = 1; i < 4; i++) I.line(320 + i * 20, hy + 34, 320 + i * 20, hy + 64, { lw: 3 });
            I.ellipse(360, hy - 140, 50, 16, Ink.shade(head, -0.2), { lw: 0, alpha: 0.4 });
          }
          // jacket
          const [px, py] = at(s);
          const gapAt = (y) => y < py ? Math.min(110, (py - y) * 0.32) : 0;
          // shirt in the gap
          I.rect(150, 400, 420, 760, C.white, { r: 40, lw: 7 });
          for (let y = 440; y < 1150; y += 60) I.line(170, y, 550, y, { lw: 14, color: 'rgba(91,140,255,.35)' });
          // build polys in a consistent order: outer edge then zip edge bottom to top
          const lp = [130, 1160, 90, 560, 170, 410];
          for (let i = N - 1; i >= 0; i--) { const y = path[i * 2 + 1]; lp.push(path[i * 2] - gapAt(y) - 2, y); }
          const rp = [590, 1160, 630, 560, 550, 410];
          for (let i = N - 1; i >= 0; i--) { const y = path[i * 2 + 1]; rp.push(path[i * 2] + gapAt(y) + 2, y); }
          I.poly(lp, jacket, { lw: 8 });
          I.poly(rp, jacket, { lw: 8 });
          // collar
          I.poly([170, 410, 250, 380, 300, 470], Ink.shade(jacket, -0.15), { lw: 6 });
          I.poly([550, 410, 470, 380, 420, 470], Ink.shade(jacket, -0.15), { lw: 6 });
          // pockets
          I.rect(150, 900, 110, 24, Ink.shade(jacket, -0.2), { r: 8, lw: 5 });
          I.rect(460, 900, 110, 24, Ink.shade(jacket, -0.2), { r: 8, lw: 5 });
          // teeth
          for (let i = 0; i < N; i += 1) {
            const x = path[i * 2], y = path[i * 2 + 1], gp = gapAt(y);
            if (gp < 2) I.rect(x - 9 + (i % 2 ? 4 : -4), y - 3, 18, 6, '#d9d6de', { lw: 0, still: true });
            else { I.rect(x - gp - 12, y - 3, 10, 6, '#d9d6de', { lw: 0, still: true }); I.rect(x + gp + 2, y - 3, 10, 6, '#d9d6de', { lw: 0, still: true }); }
          }
          c.restore();
          // the pull
          const [, , idx] = at(s);
          const nx = path[Math.min(N - 1, idx + 1) * 2] - path[Math.max(0, idx - 1) * 2];
          c.save(); c.translate(px + shiver, py); c.rotate(-Math.atan2(nx, 40) * 0.6);
          I.rect(-26, -20, 52, 40, '#c7c3cf', { r: 10, lw: 6 });
          I.rect(-20, 14, 40, 76, '#e0dde6', { r: 12, lw: 6, shade: [0, 6] });
          I.rect(-8, 50, 16, 26, C.ink, { r: 6, lw: 0 });
          c.restore();
          if (!held && s < 0.3 && !g.done) {
            const k = (g.t * 1.3) % 1;
            arrow(px + 150, py - 60 - k * 140, -Math.PI / 2, 130, Math.min(1, (1 - k) * 2));
          }
          for (const f of flakes) I.star(f.x, f.y, f.s, C.white, { lw: 3, points: 6, inner: 0.45, rot: f.y * 0.01 });
          if (g.done === 'win') for (let i = 0; i < 3; i++) I.star(200 + i * 160, 140 - Math.abs(Math.sin(warm * 6 + i)) * 20, 22, C.yellow, { lw: 4 });
        },
        down(x, y) {
          if (g.done) return;
          const [px, py] = at(s);
          if (g.dist(x, y, px, py + 40) < 140) { held = true; slide = 0; g.sfx('tap'); }
        },
        move(x, y) {
          if (!held || g.done) return;
          const [, , cur] = at(s);
          let best = cur, bd = 1e9;
          for (let i = Math.max(0, cur - 8); i <= Math.min(N - 1, cur + 14); i++) {
            const d = g.dist(x, y - 40, path[i * 2], path[i * 2 + 1]);
            if (d < bd) { bd = d; best = i; }
          }
          if (bd > tol) {
            held = false; slide = 0.14; g.sfx('boing'); g.shake(4);
            return;
          }
          const ns = best / (N - 1);
          if (ns > s + 0.015) { rasp -= ns - s; if (rasp < 0) { rasp = 0.035; g.hiss(0.05, { f: 2500 + ns * 2500, q: 3, vol: 0.22 }); } }
          s = ns;
          if (s >= 0.97) {
            s = 1; held = false; g.win(); g.sfx('coin');
            g.burst(360, 440, { n: 10, kind: 'star', color: C.yellow, size: 16, speed: 420 });
          }
        },
        up() { held = false; }
      };
    }
  });

  // ======================================================================
  // CRANK: wind the box until something springs out.
  // ======================================================================
  OJ.def({
    id: 'crank', verb: 'Crank', hint: 'spin', bg: '#ffc2a8', dur: 4.5, thumbT: 1.0,
    make(g) {
      const BXc = 320, BYc = 840, AX = 520, AY = 830, AR = 96;
      const base = [2.0, 2.6, 3.2][g.level - 1];
      const need = Math.max(1.3, base / (0.55 + 0.45 * g.speed)) * Math.PI * 2;
      const boxCol = g.pick([C.red, C.sky, C.green, C.grape]);
      const jackCol = g.pick([C.yellow, C.pink, C.lime, C.orange]);
      const tune = [72, 76, 79, 76, 77, 74, 71, 74, 72, 76, 79, 84, 83, 79, 77, 74];
      const sp = spinner(AX, AY, 30);
      let prog = 0, ang = 0, noteAcc = 0, ni = 0, popped = false, popT = 0, tremble = 0;
      if (g.thumb) { prog = need * 0.5; ang = 2.4; }
      return {
        update(dt) {
          tremble *= Math.pow(0.02, dt);
          if (popped) popT += dt;
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // playroom
          c.fillStyle = 'rgba(255,255,255,.35)';
          for (let y = Math.floor(v.y / 120) * 120; y < 1040; y += 120) for (let x = Math.floor(v.x / 120) * 120 + ((y / 120) % 2) * 60; x < v.x + v.w; x += 120) I.star(x, y, 18, 'rgba(255,255,255,.35)', { lw: 0, still: true });
          c.fillStyle = '#8fd0c4'; c.fillRect(v.x - 10, 1040, v.w + 20, v.y + v.h - 1040);
          I.line(v.x - 10, 1040, v.x + v.w + 10, 1040, { lw: 8 });
          I.shadow(BXc, 1044, 200, 0.22);
          const k = Math.min(1, prog / need);
          const tr = popped ? 0 : Math.sin(g.t * 60) * (tremble * 0.02 + (k > 0.7 ? (k - 0.7) * 0.05 : 0));
          c.save(); c.translate(BXc, 1040); c.rotate(tr); c.translate(-BXc, -1040);
          // jack springs out
          if (popped) {
            const e = Math.min(1, popT / 0.25);
            const bounce = Math.sin(popT * 14) * Math.exp(-popT * 3) * 60;
            const topY = 690 - (270 * e) + bounce;
            const pts = [];
            for (let i = 0; i <= 10; i++) pts.push(BXc + (i % 2 ? 40 : -40) * (i > 0 && i < 10 ? 1 : 0), 690 + (topY - 690) * i / 10);
            I.path(pts, { lw: 10, still: true });
            const hx = BXc + Math.sin(popT * 8) * 20 * Math.exp(-popT * 2);
            I.poly([hx - 90, topY + 40, hx - 50, topY + 10, hx, topY + 40, hx + 50, topY + 10, hx + 90, topY + 40, hx + 50, topY + 70, hx, topY + 50, hx - 50, topY + 70], C.white, { lw: 6 });
            I.circle(hx, topY - 60, 90, jackCol, { lw: 8 });
            I.gloss(hx, topY - 70, 90);
            I.poly([hx - 50, topY - 130, hx + 50, topY - 130, hx + 6, topY - 240], C.red, { lw: 6 });
            I.circle(hx + 6, topY - 246, 16, C.yellow, { lw: 5 });
            I.happyEye(hx - 32, topY - 74, 22); I.happyEye(hx + 32, topY - 74, 22);
            I.poly([hx - 40, topY - 36, hx + 40, topY - 36, hx, topY], '#7a1f2b', { lw: 5, smooth: true });
          }
          // box
          I.rect(BXc - 170, 690, 340, 350, boxCol, { r: 14, lw: 9 });
          I.rect(BXc - 130, 740, 260, 250, Ink.shade(boxCol, 0.3), { r: 12, lw: 6 });
          I.star(BXc, 865, 70, C.yellow, { lw: 6 });
          // lid
          c.save(); c.translate(BXc - 180, 690);
          c.rotate(popped ? -Math.min(1, popT / 0.15) * 2.2 : -Math.max(0, Math.sin(g.t * 30)) * k * 0.05);
          I.rect(0, -36, 360, 40, Ink.shade(boxCol, -0.15), { r: 10, lw: 8 });
          c.restore();
          c.restore();
          // crank
          I.circle(AX, AY, 26, '#9a9aa6', { lw: 6 });
          const hx = AX + Math.cos(ang) * AR, hy = AY + Math.sin(ang) * AR;
          I.line(AX, AY, hx, hy, { lw: 22 }); I.line(AX, AY, hx, hy, { lw: 10, color: '#c3c7d6', still: true });
          I.circle(AX, AY, 14, C.ink, { lw: 0 });
          I.circle(hx, hy, 30, C.red, { lw: 7 });
          I.gloss(hx, hy, 30, 0.6);
          if (!popped && !g.done) spinHint(AX, AY, 175, g.t, g.t < 2.6 ? 0.85 : 0.3);
          // notes float up as you crank
          if (!popped) for (let i = 0; i < 3; i++) {
            const ph = (g.t * 0.8 + i / 3) % 1;
            if (k > 0.05) I.text('♪', 140 + i * 50 + Math.sin(ph * 6) * 20, 640 - ph * 260, 60, C.white, { lw: 8, alpha: (1 - ph) * Math.min(1, k * 3) });
          }
          if (popped && popT < 0.6) I.text('BOING', 560, 560, 90, C.white, { lw: 16, rot: -0.1, scale: 0.7 + popT });
        },
        down(x, y) { sp.down(x, y); },
        move(x, y) {
          if (popped || !g.ptr.down) return;
          const d = sp.move(x, y);
          if (!d) return;
          ang += d; prog += Math.abs(d); tremble = Math.min(1, tremble + Math.abs(d));
          noteAcc += Math.abs(d);
          if (noteAcc > Math.PI / 3) {
            noteAcc = 0;
            g.beep(NOTE(tune[ni % tune.length]), 0.22, { type: 'triangle', vol: 0.16 });
            g.beep(NOTE(tune[ni % tune.length] + 12), 0.12, { type: 'sine', vol: 0.05 });
            ni++;
          }
          if (prog >= need && !g.done) {
            popped = true; g.sfx('boing'); g.sfx('pop'); g.shake(16); g.vibrate(25);
            g.burst(BXc, 640, { n: 26, kind: 'confetti', colors: [C.yellow, C.pink, C.sky, C.white], speed: 900, size: 18, grav: 900, life: 1.2 });
            g.win();
          }
        },
        up() { sp.up(); }
      };
    }
  });
})();
