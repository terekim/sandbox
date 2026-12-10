'use strict';
/*
  Boss jobs. Longer, flagged boss: true. The engine puts one right before each promotion
  (the 12th job, then every 14) and keeps them out of the normal shuffle.
*/
(() => {
  const C = Ink.C;
  const I = Ink;
  const SUIT = '#2f3a5c', SKIN = '#b9a6d6';

  // The boss: one character for every boss job. y is the bottom of the body.
  function drawBoss(x, y, s, mood, talk, t) {
    const c = I.ctx();
    c.save(); c.translate(x, y); c.scale(s, s);
    const bob = Math.sin(t * 2) * 3;
    // body in a suit
    I.rect(-150, -170 + bob, 300, 190, SUIT, { r: 70, lw: 9 });
    I.poly([-40, -170 + bob, 40, -170 + bob, 0, -80 + bob], C.white, { lw: 6 });
    I.poly([-12, -160 + bob, 12, -160 + bob, 18, -100 + bob, 0, -84 + bob, -18, -100 + bob], C.red, { lw: 5 });
    // head
    const hy = -270 + bob;
    I.ellipse(0, hy, 130, 120, SKIN, { lw: 9 });
    I.gloss(0, hy - 10, 125, 0.4);
    I.path([-30, hy - 118, -36, hy - 146, -20, hy - 160], { lw: 6 });
    I.path([0, hy - 120, 4, hy - 156], { lw: 6 });
    I.path([30, hy - 118, 40, hy - 150, 56, hy - 156], { lw: 6 });
    // eyes and brows
    const ang = mood === 'happy' ? -0.15 : mood === 'mad' ? 0.35 : 0.18;
    if (mood === 'happy') { I.happyEye(-46, hy - 24, 22); I.happyEye(46, hy - 24, 22); }
    else { I.eye(-46, hy - 24, 22, 0, 1, { dir: true }); I.eye(46, hy - 24, 22, 0, 1, { dir: true }); }
    c.save(); c.translate(-46, hy - 62); c.rotate(ang); I.rect(-36, -10, 72, 20, '#e8e4ef', { r: 10, lw: 6 }); c.restore();
    c.save(); c.translate(46, hy - 62); c.rotate(-ang); I.rect(-36, -10, 72, 20, '#e8e4ef', { r: 10, lw: 6 }); c.restore();
    // mustache and mouth
    const mo = talk ? 10 + Math.abs(Math.sin(t * 22)) * 18 : 0;
    if (mood === 'happy') I.arc(0, hy + 40, 30, 0.2, Math.PI - 0.2, { lw: 7 });
    else if (mo > 2) I.ellipse(0, hy + 56, 26, mo, '#5c1730', { lw: 6 });
    else I.line(-24, hy + 60, 24, hy + (mood === 'mad' ? 66 : 60), { lw: 7 });
    I.poly([-78, hy + 30, -40, hy + 14, 0, hy + 26, 40, hy + 14, 78, hy + 30, 50, hy + 46, 0, hy + 38, -50, hy + 46], '#e8e4ef', { lw: 6, smooth: true });
    if (mood === 'mad') {
      I.line(90, hy - 90, 112, hy - 110, { lw: 6, color: C.red }); I.line(100, hy - 70, 128, hy - 80, { lw: 6, color: C.red });
    }
    c.restore();
  }

  // ======================================================================
  // SERVE: carry the coffee across the busy office to the boss.
  // ======================================================================
  OJ.def({
    id: 'serve', verb: 'Serve the boss', hint: 'drag', boss: true, dur: 8, bg: '#c4d2e8', thumbT: 1.6,
    make(g) {
      const v = g.view;
      const goal = { x: 200, y: 330, w: 320, h: 92 };
      const laneYs = g.level === 1 ? [880, 640] : [900, 730, 560];
      const L = v.x - 90, R = v.x + v.w + 90, span = R - L;
      const folks = [];
      laneYs.forEach((y, li) => {
        const dir = li % 2 ? -1 : 1;
        const n = g.level === 3 ? 3 : 2;
        const sp = [190, 250, 300][g.level - 1] * g.rand(0.85, 1.15);
        const off = g.rand(span);
        for (let i = 0; i < n; i++) {
          folks.push({ x: L + ((off + i * span / n) % span), y, dir, sp, col: g.pick([C.pink, C.green, C.orange, C.teal, C.sky, C.grape]), ph: g.rand(6), carry: g.pick(['paper', 'phone', 'plant']) });
        }
      });
      const mug = { x: 360, y: 1080, held: false, spilled: false, served: false, tip: 0, sl: 0 };
      if (g.thumb) { mug.x = 330; mug.y = 780; }
      let gx = 0, gy = 0, tx = mug.x, ty = mug.y;
      const MR = 40;
      function spill() {
        if (g.done) return;
        mug.spilled = true; mug.held = false;
        g.sfx('crash'); g.sfx('splash', 0.05); g.shake(14);
        g.burst(mug.x, mug.y, { n: 14, kind: 'drop', color: '#6b3a1f', speed: 520, size: 11, grav: 0, drag: 0.02, life: 0.5 });
        g.lose();
      }
      function person(f) {
        const c = I.ctx(), x = f.x, y = f.y;
        const step = Math.sin(f.ph * 12);
        I.shadow(x, y + 46, 46);
        c.save(); c.translate(x, y);
        I.ellipse(-16, 40 + Math.max(0, step) * -6, 16, 9, C.ink, { lw: 0 });
        I.ellipse(16, 40 + Math.max(0, -step) * -6, 16, 9, C.ink, { lw: 0 });
        I.ellipse(0, -10, 50, 54, f.col, { lw: 7 });
        I.eye(-14 + f.dir * 10, -24, 12, f.dir, 0.2, { dir: true });
        I.eye(16 + f.dir * 10, -24, 12, f.dir, 0.2, { dir: true });
        if (f.carry === 'paper') { I.rect(f.dir * 30 - 26, -2, 52, 40, C.white, { lw: 5, rot: 0.1 * f.dir }); }
        else if (f.carry === 'phone') { I.rect(f.dir * 22 - 12, -30, 24, 40, C.ink, { r: 5, lw: 0 }); }
        else { I.rect(f.dir * 34 - 16, 4, 32, 30, C.orange, { r: 4, lw: 5 }); I.ellipse(f.dir * 34, -10, 24, 20, C.green, { lw: 5 }); }
        c.restore();
      }
      return {
        update(dt) {
          for (const f of folks) {
            f.ph += dt;
            f.x += f.dir * f.sp * dt;
            if (f.x > R) f.x -= span;
            if (f.x < L) f.x += span;
          }
          if (mug.spilled) { mug.tip = Math.min(1, mug.tip + dt * 5); return; }
          if (mug.served) return;
          if (mug.held) {
            const dx = tx - mug.x, dy = ty - mug.y, d = Math.hypot(dx, dy);
            const max = 1050 * dt, k = d > max ? max / d : 1;
            mug.x = g.clamp(mug.x + dx * k, 60, 660); mug.y = g.clamp(mug.y + dy * k, goal.y + goal.h + 20, 1150);
            mug.sl = Math.min(1, d / 200);
          } else mug.sl *= 0.9;
          for (const f of folks) {
            if (Math.abs(mug.x - f.x) < MR + 40 && Math.abs(mug.y - (f.y - 4)) < MR + 44) { spill(); return; }
          }
          if (mug.y < goal.y + goal.h + 70 && mug.x > goal.x - 20 && mug.x < goal.x + goal.w + 20) {
            mug.served = true; mug.held = false; mug.x = goal.x + 240; mug.y = goal.y + 46;
            g.sfx('coin'); g.sfx('gulp', 0.25);
            g.burst(360, 200, { n: 12, kind: 'star', colors: [C.yellow, C.white], speed: 420, size: 18, grav: 300 });
            g.win();
          }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // carpet tiles and walkways
          c.strokeStyle = 'rgba(30,26,36,.07)'; c.lineWidth = 4;
          for (let x = Math.floor(v.x / 100) * 100; x < v.x + v.w; x += 100) { c.beginPath(); c.moveTo(x, v.y); c.lineTo(x, v.y + v.h); c.stroke(); }
          for (let y = Math.floor(v.y / 100) * 100; y < v.y + v.h; y += 100) { c.beginPath(); c.moveTo(v.x, y); c.lineTo(v.x + v.w, y); c.stroke(); }
          for (const y of laneYs) {
            c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(v.x, y - 60, v.w, 120);
            c.save(); c.setLineDash([30, 24]); c.strokeStyle = 'rgba(30,26,36,.18)'; c.lineWidth = 5;
            c.beginPath(); c.moveTo(v.x, y - 60); c.lineTo(v.x + v.w, y - 60); c.moveTo(v.x, y + 60); c.lineTo(v.x + v.w, y + 60); c.stroke(); c.restore();
          }
          // start mat
          I.rect(270, 1040, 180, 90, '#9fb3d4', { r: 16, lw: 6 });
          // the boss behind the big desk
          const mood = g.done === 'win' ? 'happy' : g.done === 'lose' ? 'mad' : 'wait';
          drawBoss(360, goal.y + 24, 0.5, mood, false, g.t);
          I.rect(goal.x, goal.y, goal.w, goal.h, '#8a5634', { r: 12, lw: 8, shade: [0, 10] });
          I.rect(goal.x + 24, goal.y + 24, 120, 44, '#f4e2b8', { r: 6, lw: 5 });
          I.text('BOSS', goal.x + 84, goal.y + 48, 30, C.ink, { lw: 0, shade: false, font: 'ui', weight: '800' });
          if (!mug.served && !g.done) {
            const tap = Math.floor(g.t * 6) % 2;
            I.ellipse(goal.x + 200, goal.y + 8 - tap * 6, 20, 12, SKIN, { lw: 5 });
          }
          for (const f of folks) person(f);
          // the mug, from above
          const m = mug;
          if (m.spilled) I.ellipse(m.x + 20, m.y + 10, 70 * m.tip + 10, 46 * m.tip + 6, '#6b3a1f', { lw: 6 });
          c.save(); c.translate(m.x, m.y); c.rotate(m.spilled ? m.tip * 1.4 : 0);
          if (m.held) I.shadow(0, 34, 48, 0.2);
          I.rect(30, -13, 32, 26, C.white, { r: 10, lw: 7 });
          I.circle(0, 0, MR, C.white, { lw: 8 });
          if (!m.spilled) {
            const sl = Math.sin(g.t * 20) * m.sl * 6;
            I.circle(sl, -sl * 0.5, MR - 12, '#6b3a1f', { lw: 4 });
            I.ellipse(sl - 7, -sl * 0.5 - 7, 9, 5, 'rgba(255,255,255,.5)', { lw: 0 });
          }
          c.restore();
          if (!m.spilled && !m.served) {
            for (let i = 0; i < 2; i++) {
              const ph = g.t * 3 + i * 2;
              I.path([m.x - 10 + i * 20, m.y - 48, m.x - 4 + i * 20 + Math.sin(ph) * 6, m.y - 68, m.x - 10 + i * 20, m.y - 88], { lw: 5, color: 'rgba(255,255,255,.8)' });
            }
          }
        },
        down(x, y) {
          if (mug.spilled || mug.served) return;
          if (g.dist(x, y, mug.x, mug.y) < 130) { mug.held = true; gx = mug.x - x; gy = mug.y - y; tx = mug.x; ty = mug.y; g.sfx('tap'); }
        },
        move(x, y) { if (mug.held) { tx = x + gx; ty = y + gy; } },
        up() { mug.held = false; }
      };
    }
  });

  // ======================================================================
  // NOD: the boss talks. Nod on every "right?".
  // ======================================================================
  OJ.def({
    id: 'nod', verb: 'Nod along', hint: 'tap', boss: true, dur: 8, bg: '#ffd59a', thumbT: 2.0,
    make(g) {
      const cues = [[4, 7, 10, 13], [3, 6, 8, 11, 13], [3, 5, 7, 9, 11, 13]][g.level - 1];
      const EARLY = 0.14, LATE = 0.3;
      const st = cues.map(b => ({ t: b * 0.5, hit: false, miss: false }));
      let misses = 0, nod = 0, huh = 0, lastBeat = -1, bounce = 0, okT = -9;
      const lines = g.shuffle(['BLAH', 'SYNERGY', 'Q3', 'BANDWIDTH', 'PIVOT', 'METRICS', 'CIRCLE BACK', 'BLAH']);
      const tie = g.pick([C.red, C.sky, C.green]);
      function current() {
        // what the bubble says right now
        for (let i = 0; i < st.length; i++) {
          const c = st[i], d = c.t - g.t;
          if (d <= 0 && d > -0.45) return { word: 'RIGHT?', hot: true };
          if (d > 0 && d <= 1.0) return { word: lines[i % lines.length] + (d <= 0.5 ? ' BLAH' : ''), hot: false };
        }
        return null;
      }
      return {
        update(dt) {
          nod = Math.max(0, nod - dt * 5);
          huh = Math.max(0, huh - dt);
          const beat = Math.floor(g.t / 0.5);
          if (beat !== lastBeat) { lastBeat = beat; bounce = 1; }
          bounce = Math.max(0, bounce - dt * 6);
          if (g.done) return;
          for (const c of st) {
            if (!c.hit && !c.miss && g.t > c.t + LATE) {
              c.miss = true; misses++; huh = 0.6; g.sfx('buzz');
              if (misses >= 2) { g.lose(); g.shake(10); return; }
            }
          }
          if (st.every(c => c.hit || c.miss)) { g.win(); g.burst(560, 300, { n: 12, kind: 'star', colors: [C.yellow, C.white], speed: 420, size: 18, grav: 300 }); }
        },
        draw() {
          const c = I.ctx(), v = g.view;
          // office wall, window blinds, a falling chart
          c.fillStyle = '#f1c27c'; c.fillRect(v.x, 900, v.w, v.y + v.h - 900);
          I.rect(70, 200, 250, 260, '#bfe6ff', { lw: 8 });
          for (let y = 220; y < 450; y += 34) I.line(80, y, 310, y, { lw: 6, color: '#e9f6ff' });
          I.rect(430, 190, 230, 180, C.white, { lw: 7, rot: 0.03 });
          I.path([460, 230, 510, 270, 550, 250, 600, 330, 630, 340], { lw: 8, color: C.red });
          // boss at the desk
          const mood = g.done === 'win' ? 'happy' : (huh > 0 || g.done === 'lose') ? 'mad' : 'wait';
          const cur = g.done ? null : current();
          c.save(); c.translate(0, -bounce * 8);
          drawBoss(380, 860, 1.25, mood, !!cur && !g.done, g.t);
          c.restore();
          I.rect(v.x - 20, 860, v.w + 40, 60, '#8a5634', { lw: 8 });
          I.rect(v.x - 20, 920, v.w + 40, 300, '#a86b43', { lw: 0 });
          I.line(v.x - 20, 920, v.x + v.w + 20, 920, { lw: 6, color: 'rgba(30,26,36,.4)' });
          // speech bubble
          if (cur) {
            const bx = 380, by = 320;
            const s = cur.hot ? 1 + Math.max(0, 0.25 - (g.t % 0.5)) : 1;
            c.save(); c.translate(bx, by); c.scale(s, s);
            I.rect(-250, -80, 500, 150, cur.hot ? C.yellow : C.white, { r: 40, lw: 8, shade: true });
            I.poly([-30, 66, 30, 66, -10, 130], cur.hot ? C.yellow : C.white, { lw: 7 });
            c.fillStyle = cur.hot ? C.yellow : C.white; c.fillRect(-36, 54, 72, 14);
            const size = Math.min(84, 84 * 430 / I.measure(cur.word, 84));
            I.text(cur.word, 0, 0, size, cur.hot ? C.red : C.ink, { lw: cur.hot ? 12 : 0, shade: false, stroke: C.ink });
            c.restore();
          }
          // you, nodding from the front row
          const nx = 600, ny = 1160;
          c.save(); c.translate(nx, ny); c.rotate(-nod * 0.25); c.scale(1, 1 - nod * 0.12);
          I.ellipse(0, -110, 92, 104, C.yellow, { lw: 9 });
          I.gloss(0, -110, 92);
          I.path([-4, -214, 6, -240, -12, -252], { lw: 8 });
          I.eye(-40, -140 + nod * 18, 22, -1, -0.6, { dir: true });
          I.eye(16, -140 + nod * 18, 22, -1, -0.6, { dir: true });
          I.poly([-50, -40, -12, -32, -30, -14], C.white, { lw: 5 }); I.poly([28, -40, -8, -32, 10, -14], C.white, { lw: 5 });
          I.poly([-20, -36, 2, -36, 8, 0, -10, 14, -28, 0], tie, { lw: 5 });
          if (g.t - okT < 0.4) I.arc(-12, -96, 18, 0.2, Math.PI - 0.2, { lw: 6 }); else I.line(-28, -92, 2, -92, { lw: 6 });
          c.restore();
          // misses as little red marks
          for (let i = 0; i < 2; i++) {
            const x = 90 + i * 70, y = 1080;
            I.circle(x, y, 26, i < misses ? C.red : 'rgba(255,255,255,.6)', { lw: 6 });
            if (i < misses) { I.line(x - 10, y - 10, x + 10, y + 10, { lw: 6, color: C.white }); I.line(x + 10, y - 10, x - 10, y + 10, { lw: 6, color: C.white }); }
          }
        },
        down() {
          if (g.done) return;
          nod = 1;
          const c = st.find(q => !q.hit && !q.miss && g.t >= q.t - EARLY && g.t <= q.t + LATE);
          if (c) {
            c.hit = true; okT = g.t; g.sfx('blip'); g.beep(880, 0.08, { type: 'sine', vol: 0.15 });
            g.burst(560, 1000, { n: 6, kind: 'star', color: C.yellow, speed: 300, size: 14, grav: 400 });
          } else {
            misses++; huh = 0.6; g.sfx('buzz'); g.shake(6);
            if (misses >= 2) g.lose();
          }
        }
      };
    }
  });
})();
