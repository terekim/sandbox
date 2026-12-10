'use strict';
/*
  Boss jobs. Longer, flagged boss: true. The engine puts one right before each promotion
  (the 12th job, then every 14) and keeps them out of the normal shuffle.
  Both are printed in the boss's own inks, black and red, and star the boss from the cast.
*/
(() => {
  const C = Ink.C;
  const I = Ink;
  const T = Press.tone;
  const BOSS_INKS = ['black', 'red'];
  const MONO = '"Mono", ui-monospace, monospace';
  const DISP = '"Anton", Impact, sans-serif';
  function label(c, s, x, y, size, fill, font, align) {
    c.font = size + 'px ' + (font || MONO); c.textAlign = align || 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = fill; c.fillText(s, x, y);
  }
  // the boss's desk; (x, y) is the middle of its top edge
  function desk(c, x, y, w, h) {
    c.fillStyle = T(0.45, 0); c.fillRect(x - w / 2 + 10, y + 10, w, h);
    c.fillStyle = T(0, 0.75); c.fillRect(x - w / 2, y, w, h);
    c.fillStyle = T(1, 0); c.fillRect(x - w / 2 - 12, y - 12, w + 24, 18);
    c.fillStyle = T(1, 0, 0.9);
    for (let i = 1; i < 4; i++) c.fillRect(x - w / 2 + 18, y + h * i / 4, w - 36, 3);
    // name plate
    c.fillStyle = T(0, 0); c.fillRect(x - 92, y + 22, 184, 46);
    c.strokeStyle = T(1, 0); c.lineWidth = 4; c.strokeRect(x - 92, y + 22, 184, 46);
    label(c, 'THE BOSS', x, y + 55, 24, T(1, 0));
  }

  // ======================================================================
  // SERVE: carry the coffee across the busy office to the boss.
  // ======================================================================
  OJ.def({
    id: 'serve', verb: 'Serve the boss', hint: 'drag', boss: true, dur: 8, bg: 'p:0,0.14', inks: BOSS_INKS, thumbT: 1.6,
    make(g) {
      const v = g.view;
      const goal = { x: 200, y: 330, w: 320, h: 92 };
      const laneYs = g.level === 1 ? [880, 640] : [900, 730, 560];
      const L = v.x - 90, R = v.x + v.w + 90, span = R - L;
      const staff = g.shuffle(g.cast.ids({ noBoss: true }));
      const boss = g.cast.BOSS ? g.cast.puppet(g.cast.BOSS) : null;
      const folks = [];
      laneYs.forEach((y, li) => {
        const dir = li % 2 ? -1 : 1;
        const n = g.level === 3 ? 3 : 2;
        const sp = [190, 250, 300][g.level - 1] * g.rand(0.85, 1.15);
        const off = g.rand(span);
        for (let i = 0; i < n; i++) {
          const id = staff.length ? staff[folks.length % staff.length] : null;
          folks.push({ x: L + ((off + i * span / n) % span), y, dir, sp, ph: g.rand(6), id, p: id ? g.cast.puppet(id) : null });
        }
      });
      const mug = { x: 360, y: 1080, held: false, spilled: false, served: false, tip: 0, sl: 0 };
      if (g.thumb) { mug.x = 330; mug.y = 790; }
      let gx = 0, gy = 0, tx = mug.x, ty = mug.y, said = false;
      const MR = 40;
      function spill() {
        if (g.done) return;
        mug.spilled = true; mug.held = false;
        g.sfx('crash'); g.sfx('splash', 0.05); g.shake(14);
        g.burst(mug.x, mug.y, { n: 14, kind: 'drop', color: T(1, 0.6), speed: 520, size: 11, grav: 0, drag: 0.02, life: 0.5 });
        g.lose();
      }
      // a cup and saucer, side on; y is the saucer
      function cup(c, x, y, m) {
        c.save(); c.translate(x, y);
        if (m.spilled) c.rotate(m.tip * 1.5);
        c.fillStyle = T(0, 0); c.strokeStyle = T(1, 0); c.lineWidth = 6; c.lineJoin = 'round';
        c.beginPath(); c.ellipse(0, 0, 58, 14, 0, 0, 7); c.fill(); c.stroke();
        c.lineWidth = 9; c.beginPath(); c.arc(38, -38, 17, -1.4, 1.4); c.stroke();
        c.lineWidth = 6;
        c.beginPath(); c.moveTo(-40, -70); c.lineTo(40, -70); c.lineTo(30, -4); c.quadraticCurveTo(0, 6, -30, -4); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = T(0, 1); c.fillRect(-36, -50, 72, 14);
        if (!m.spilled) {
          const sl = Math.sin(g.t * 20) * m.sl * 5;
          c.fillStyle = T(1, 0.5); c.beginPath(); c.ellipse(sl, -70, 36, 8, sl * 0.02, 0, 7); c.fill();
        }
        c.restore();
      }
      function drawMug(c) {
        const m = mug;
        if (m.spilled) { c.fillStyle = T(1, 0.6); c.beginPath(); c.ellipse(m.x + 24, m.y + 14, 80 * m.tip + 10, 26 * m.tip + 6, 0, 0, 7); c.fill(); }
        if (m.held) { c.fillStyle = T(0.35, 0, 0.8); c.beginPath(); c.ellipse(m.x, m.y + 30, 50, 11, 0, 0, 7); c.fill(); }
        const lift = m.held ? 22 : 0;
        cup(c, m.x, m.y + 18 - lift, m);
        if (!m.spilled && !m.served) {
          c.strokeStyle = T(0.6, 0, 0.8); c.lineWidth = 5; c.lineCap = 'round';
          for (let i = 0; i < 2; i++) {
            const ph = g.t * 3 + i * 2, sx = m.x - 12 + i * 24, sy = m.y - 64 - lift;
            c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + Math.sin(ph) * 10, sy - 20, sx, sy - 40); c.stroke();
          }
        }
      }
      function person(c, f) {
        if (!f.id) return;
        const d = g.cast.def(f.id);
        const k = Math.sin(f.ph * 9);
        const h = 235 + (f.y - 500) * 0.32;
        c.fillStyle = T(0.4, 0, 0.8); c.beginPath(); c.ellipse(f.x, f.y + 44, 62, 13, 0, 0, 7); c.fill();
        g.cast.draw(c, f.p, f.x, f.y + 44 - Math.abs(k) * 8, h, { flip: (d.face || 1) !== f.dir, tilt: k * 0.05, shadow: false });
      }
      return {
        update(dt) {
          for (const f of folks) {
            f.ph += dt;
            f.x += f.dir * f.sp * dt;
            if (f.x > R) f.x -= span;
            if (f.x < L) f.x += span;
            if (f.p) f.p.update(dt);
          }
          if (boss) boss.update(dt);
          if (g.done && !said && boss) {
            said = true;
            if (g.done === 'win') { boss.kick(5); g.speak(boss, { n: 2, pitch: 1.1 }); }
            else { boss.kick(-7); g.speak(boss, { n: 4, pitch: 0.9, rate: 1.3 }); }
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
            mug.served = true; mug.held = false; mug.x = goal.x + 250; mug.y = goal.y - 26;
            g.sfx('coin'); g.sfx('gulp', 0.25);
            g.burst(360, 200, { n: 12, kind: 'star', colors: [T(0, 1), T(1, 0)], speed: 420, size: 18, grav: 300 });
            g.win();
          }
        },
        draw(c) {
          // the back wall and the floor's tiles
          c.fillStyle = T(0.12, 0.3); c.fillRect(v.x - 20, v.y - 20, v.w + 40, goal.y + 60 - v.y + 20);
          c.fillStyle = T(1, 0); c.fillRect(v.x - 20, goal.y + 56, v.w + 40, 6);
          c.fillStyle = T(0.3, 0);
          for (let x = Math.floor(v.x / 120) * 120; x < v.x + v.w; x += 120) c.fillRect(x, goal.y + 62, 3, v.y + v.h - goal.y);
          for (let y = goal.y + 160; y < v.y + v.h; y += 120) c.fillRect(v.x, y, v.w, 3);
          // walkways
          for (const y of laneYs) {
            c.fillStyle = T(0, 0.38); c.fillRect(v.x - 20, y - 60, v.w + 40, 120);
            c.fillStyle = T(1, 0);
            for (let x = Math.floor(v.x / 60) * 60; x < v.x + v.w; x += 60) { c.fillRect(x, y - 62, 30, 5); c.fillRect(x, y + 58, 30, 5); }
          }
          // the boss behind the big desk
          if (boss) {
            c.save(); c.beginPath(); c.rect(v.x - 20, v.y - 20, v.w + 40, goal.y + 40 - v.y); c.clip();
            g.cast.bust(c, boss, 360, goal.y + 18, 170, { flip: false });
            c.restore();
          }
          desk(c, goal.x + goal.w / 2, goal.y, goal.w, goal.h);
          if (!mug.served && !g.done) {
            // an empty spot on the desk, tapped impatiently
            const tap = Math.floor(g.t * 6) % 2;
            c.strokeStyle = T(1, 0); c.lineWidth = 4; c.setLineDash([10, 8]);
            c.beginPath(); c.ellipse(goal.x + 250, goal.y - 8, 46, 11, 0, 0, 7); c.stroke(); c.setLineDash([]);
            c.fillStyle = T(1, 0); c.font = '30px ' + DISP; c.textAlign = 'center';
            c.fillText('TAP', goal.x + 250, goal.y - 30 - tap * 6);
          }
          // everyone, back to front
          const order = folks.map(f => ({ y: f.y, f })).concat([{ y: mug.y - 4 + 0.5, m: true }]).sort((a, b) => a.y - b.y);
          for (const o of order) { if (o.m) drawMug(c); else person(c, o.f); }
          if (mug.served) drawMug(c);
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
  // Windows are set in real seconds (the shift speeds the clock up), and one
  // nervous tap per lull is forgiven; a second one, or a missed RIGHT?, is a strike.
  // ======================================================================
  OJ.def({
    id: 'nod', verb: 'Nod on RIGHT?', hint: 'tap', boss: true, dur: 8, bg: 'p:0,0.2', inks: BOSS_INKS, thumbT: 2.0,
    make(g) {
      const cues = [[4, 7, 10, 13], [3, 6, 8, 11, 13], [3, 5, 7, 9, 11, 13]][g.level - 1];
      // about 0.22 s early and 0.45 s late in real time, capped so windows never overlap
      const gap = Math.min(...cues.slice(1).map((b, i) => b - cues[i])) * 0.5;
      const EARLY = Math.min(0.3 * gap, 0.22 * g.speed), LATE = Math.min(0.6 * gap, 0.45 * g.speed);
      let warned = -1, stun = 0;
      const st = cues.map(b => ({ t: b * 0.5, hit: false, miss: false }));
      let misses = 0, huh = 0, lastBeat = -1, bounce = 0, okT = -9, lastWord = '', said = false;
      const lines = g.shuffle(['BLAH', 'SYNERGY', 'Q3', 'BANDWIDTH', 'PIVOT', 'METRICS', 'CIRCLE BACK', 'BLAH']);
      const boss = g.cast.BOSS ? g.cast.puppet(g.cast.BOSS) : null;
      const youId = g.pick(g.cast.ids({ noBoss: true }).filter(id => { const d = g.cast.def(id); return d && d.neck / d.h < 0.25; })) || g.pick(g.cast.ids({ noBoss: true }));
      const you = youId ? g.cast.puppet(youId) : null;
      function current() {
        // what the bubble says right now
        for (let i = 0; i < st.length; i++) {
          const c = st[i], d = c.t - g.t;
          if (d <= 0 && d > -LATE) return { word: 'RIGHT?', hot: true };
          if (d > 0 && d <= 1.0) return { word: lines[i % lines.length] + (d <= 0.5 ? ' BLAH' : ''), hot: false };
        }
        return null;
      }
      return {
        update(dt) {
          huh = Math.max(0, huh - dt);
          stun = Math.max(0, stun - dt);
          const beat = Math.floor(g.t / 0.5);
          if (beat !== lastBeat) { lastBeat = beat; bounce = 1; }
          bounce = Math.max(0, bounce - dt * 6);
          if (boss) boss.update(dt);
          if (you) you.update(dt);
          // the boss says every word out loud
          const cur = g.done ? null : current();
          const w = cur ? cur.word : '';
          if (w && w !== lastWord && boss) {
            if (cur.hot) { g.speak(boss, { n: 2, ask: true, vol: 0.34 }); boss.kick(4); }
            else g.speak(boss, { n: 3, rate: 1.2, vol: 0.26 });
          }
          lastWord = w;
          if (g.done) {
            if (!said && boss) { said = true; if (g.done === 'win') { boss.kick(4); g.speak(boss, { n: 2 }); } else { boss.kick(-8); g.speak(boss, { n: 5, pitch: 0.85, rate: 1.4 }); } }
            return;
          }
          for (const c of st) {
            if (!c.hit && !c.miss && g.t > c.t + LATE) {
              c.miss = true; misses++; huh = 0.6; g.sfx('buzz'); if (boss) boss.kick(-6);
              if (misses >= 2) { g.lose(); g.shake(10); return; }
            }
          }
          if (st.every(c => c.hit || c.miss)) { g.win(); g.burst(560, 300, { n: 12, kind: 'star', colors: [T(0, 1), T(1, 0)], speed: 420, size: 18, grav: 300 }); }
        },
        draw(c) {
          const v = g.view;
          // the office: blinds, a chart going the wrong way
          c.fillStyle = T(0, 0); c.fillRect(70, 470, 250, 250);
          c.fillStyle = T(1, 0);
          for (let y = 486; y < 712; y += 26) c.fillRect(78, y, 234, 9);
          c.strokeStyle = T(1, 0); c.lineWidth = 6; c.strokeRect(70, 470, 250, 250);
          c.save(); c.translate(545, 560); c.rotate(0.04);
          c.fillStyle = T(0.4, 0); c.fillRect(-112, -82, 230, 180);
          c.fillStyle = T(0, 0); c.fillRect(-120, -90, 230, 180);
          c.strokeStyle = T(0, 1); c.lineWidth = 8; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(-96, -50); c.lineTo(-50, -14); c.lineTo(-10, -34); c.lineTo(40, 40); c.lineTo(86, 56); c.stroke();
          label(c, 'Q3', -100, 76, 22, T(1, 0), MONO, 'left');
          c.restore();
          // the boss at the desk
          const cur = g.done ? null : current();
          if (boss) g.cast.bust(c, boss, 380, 640 - bounce * 8, 300, { flip: false });
          desk(c, 380, 860, v.w + 80, v.y + v.h - 860 + 20);
          // speech bubble
          if (cur) {
            const bx = 380, by = 270;
            const s = cur.hot ? 1 + Math.max(0, 0.25 - (g.t % 0.5)) : 1;
            c.save(); c.translate(bx, by); c.scale(s, s);
            c.fillStyle = cur.hot ? T(0, 1) : T(0, 0); c.strokeStyle = T(1, 0); c.lineWidth = 7; c.lineJoin = 'round';
            c.beginPath();
            c.moveTo(-250, -80); c.lineTo(250, -80); c.lineTo(250, 70); c.lineTo(20, 70); c.lineTo(-10, 130); c.lineTo(-40, 70); c.lineTo(-250, 70); c.closePath();
            c.fill(); c.stroke();
            c.font = '84px ' + DISP;
            const size = Math.min(92, 92 * 430 / c.measureText(cur.word).width);
            label(c, cur.word, 0, size * 0.36, size, cur.hot ? T(0, 0) : T(1, 0), DISP);
            c.restore();
          }
          // you, nodding along from the front row
          if (you) {
            const a = g.cast.bust(c, you, 590, 1030, 230, { flip: (g.cast.def(youId).face || 1) > 0 });
            if (a) g.cast.tag(c, a.chest.x, a.chest.y + 40, 'Temp', { rot: -0.1, s: 0.9 });
          }
          // two strikes and you're out
          for (let i = 0; i < 2; i++) {
            const x = 80 + i * 76, y = 1090;
            c.fillStyle = T(0, 0); c.fillRect(x - 28, y - 28, 56, 56);
            c.strokeStyle = T(1, 0); c.lineWidth = 5; c.strokeRect(x - 28, y - 28, 56, 56);
            if (i < misses) {
              c.strokeStyle = T(0, 1, 0.9); c.lineWidth = 10; c.lineCap = 'round';
              c.beginPath(); c.moveTo(x - 18, y - 18); c.lineTo(x + 18, y + 18); c.moveTo(x + 18, y - 18); c.lineTo(x - 18, y + 18); c.stroke();
            }
          }
          if (g.t - okT < 0.35) label(c, 'YES', 470, 930, 46, T(1, 0), DISP);
          if (stun > 0 && !g.done) label(c, 'HM?', 170, 420, 54, T(1, 0), DISP);
          void huh;
        },
        down() {
          if (g.done) return;
          if (you) you.kick(9);
          // a nod mid stare doesn't count, and keeps the stare going (no mashing)
          if (stun > 0) { stun = 0.3 * g.speed; return; }
          const c = st.find(q => !q.hit && !q.miss && g.t >= q.t - EARLY && g.t <= q.t + LATE);
          const next = st.findIndex(q => !q.hit && !q.miss);
          if (!c && warned !== next) {
            // first stray nod this lull: the boss just stares
            warned = next; stun = 0.3 * g.speed; huh = 0.6; g.sfx('tick'); if (boss) boss.kick(-4);
          } else if (c) {
            c.hit = true; okT = g.t; g.sfx('blip'); g.beep(880, 0.08, { type: 'sine', vol: 0.15 });
            g.burst(560, 900, { n: 6, kind: 'star', color: T(0, 1), speed: 300, size: 14, grav: 400 });
          } else {
            misses++; huh = 0.6; g.sfx('buzz'); g.shake(6); if (boss) boss.kick(-6);
            if (misses >= 2) g.lose();
          }
        }
      };
    }
  });
})();
