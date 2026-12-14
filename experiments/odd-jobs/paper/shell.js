'use strict';
/*
  The paper test's shell: title, time card between jobs, play, result seal, pink slip.
  Stage is 720 x 1280; the view grows past it to fill any screen. Frames are drawn at most
  30 times a second (paper moves in poses), and the game updates every frame.
*/
const PT = (() => {
  const P = Paper, C = P.PAL, W = 720, H = 1280;
  const cv = document.getElementById('c'), cx = cv.getContext('2d');
  const MONO = '"Typer", ui-monospace, monospace', HAND = '"Hand", cursive', SIGN = '"Sign", cursive';
  let dpr = 1, sc = 1, view = { x: 0, y: 0, w: W, h: H };
  const S = { phase: 'boot', t: 0, score: 0, lives: 4, round: 0, idx: 0, bag: [], last: null, bossSeed: 0, run: null, best: +(localStorage.getItem('oj-paper-best') || 0), shake: 0, lost: -1, crew: [] };
  // rand(n) is 0..n, rand(a, b) is a..b, as in the riso engine
  const rand = (a, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = innerWidth, h = innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    sc = Math.min(w / W, h / H);
    view = { x: (W - w / sc) / 2, y: (H - h / sc) / 2, w: w / sc, h: h / sc };
    P.q = sc * dpr; P.flush();
  }
  addEventListener('resize', resize);

  // ---------- runs ----------
  // a promotion at 12 jobs, then every 14 after that; each one starts a little faster (as the riso game)
  function tierFor(score) { return score < 12 ? 0 : 1 + Math.floor((score - 12) / 14); }
  function diff() {
    if (S.force) return { level: S.force, speed: 1 + (S.force - 1) * 0.12 };
    const score = S.score, tier = tierFor(score), base = tier === 0 ? 0 : 12 + (tier - 1) * 14;
    return { level: Math.min(3, 1 + tier), speed: Math.min(2.3, 1 + tier * 0.12 + Math.floor((score - base) / 4) * 0.1) };
  }
  const LIST = () => Object.values(Jobs).filter(j => j && j.make);
  function bossDue() { const n = LIST().filter(j => !j.boss).length; return n >= 12 ? (S.score === 11 || (S.score >= 25 && (S.score - 25) % 14 === 0)) : (S.score > 0 && S.score % Math.max(2, n) === n - 1); }
  function nextJob() {
    const bosses = LIST().filter(j => j.boss);
    if (bosses.length && bossDue() && S.bossAt !== S.score) { S.bossAt = S.score; return bosses[(tierFor(S.score) + S.bossSeed) % bosses.length]; }
    if (!S.bag.length) {
      const ids = LIST().filter(j => !j.boss && (j.weight == null || j.weight >= 1 || Math.random() < j.weight)).map(j => j.id);
      for (let i = ids.length - 1; i > 0; i--) { const k = (Math.random() * (i + 1)) | 0; [ids[i], ids[k]] = [ids[k], ids[i]]; }
      if (ids[0] === S.last && ids.length > 1) [ids[0], ids[1]] = [ids[1], ids[0]];
      S.bag = ids;
    }
    const j = Jobs[S.bag.shift()]; S.last = j.id; return j;
  }
  function makeRun(spec) {
    const d = diff(), bakes = {};
    const run = { spec, done: null, doneT: 0, fx: [], holds: [] };
    const ptr = { x: W / 2, y: H * 0.6, down: false };
    const g = run.g = {
      W, H, view, level: d.level, speed: d.speed, t: 0, dur: spec.dur, done: null, thumb: false, ptr, P, C,
      rand, randi: (a, b) => Math.floor(rand(a, b + 1)), chance: (p) => Math.random() < p,
      pick: a => a[(Math.random() * a.length) | 0], clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
      lerp: (a, b, t) => a + (b - a) * t, dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay), ease: P.ease,
      shuffle: a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; },
      win: () => finish(run, 'win'), lose: () => finish(run, 'lose'),
      sfx: (n, dl) => Sfx.play(n, dl), beep: (f, du, o) => Sfx.beep(f, du, o), hiss: (du, o) => Sfx.hiss(du, o),
      hold: (kind) => { const h = Sfx.hold(kind); run.holds.push(h); return h; },
      vibrate: (ms) => Sfx.vibrate(ms), babble: (o) => Sfx.babble(o),
      shake: (px) => { S.shake = Math.max(S.shake, px == null ? 12 : px); },
      // paper scraps flying off: see burst() below for the options
      burst: (x, y, o) => burst(run, x, y, o),
      // the staff: cast members as puppets, and a voice for each
      staff: (n, o = {}) => g.shuffle(P.cast.filter(c => o.boss ? true : !c.boss)).slice(0, n),
      boss: () => P.cast.find(c => c.boss) || P.cast[0],
      puppet: (d) => P.puppet(d),
      speak: (p, o = {}) => { const v = P.voice(p.d), n = o.n || 3; const du = Sfx.babble({ n, pitch: v.pitch * (o.pitch || 1), gruff: v.gruff, ask: o.ask, vol: o.vol || 0.3, rate: o.rate || 1 }) || n * 0.11; p.say(du); return du; },
      // static scenery, cut once for the whole view
      bake: (key, fn) => bakes[key] || (bakes[key] = P.sprite('bake:' + key + ':' + view.w.toFixed(0) + 'x' + view.h.toFixed(0), view.w, view.h, (c) => { c.translate(-(view.x + view.w / 2), -(view.y + view.h / 2)); fn(c); })),
      // full view layers are a 1:1 copy: no smoothing (resampling a whole screen is the costliest thing we draw)
      put: (s) => { cx.imageSmoothingEnabled = false; P.put(cx, s, view.x + view.w / 2, view.y + view.h / 2); cx.imageSmoothingEnabled = true; },
      get left() { return g.dur - g.t; }
    };
    run.inst = spec.make(g) || {};
    return run;
  }
  // ---------- paper scraps ----------
  // o: { n, color, colors, kind: 'scrap'|'dot'|'puff'|'drop'|'star'|'shard', speed, angle, spread, up, life, size, grav, drag }
  function burst(run, x, y, o = {}) {
    const n = o.n || 12, cols = o.colors || [o.color || C.card];
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + rand(-(o.spread || 0.6), o.spread || 0.6) : rand(0, Math.PI * 2), sp = (o.speed || 520) * rand(0.35, 1);
      run.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), life: 0, max: (o.life || 0.6) * rand(0.7, 1.2),
        size: (o.size || 12) * rand(0.6, 1.25), color: cols[(Math.random() * cols.length) | 0], kind: o.kind || 'scrap',
        grav: o.grav == null ? 1300 : o.grav, rot: rand(0, 6.28), vr: rand(-12, 12), drag: o.drag == null ? 0.5 : o.drag, seed: (Math.random() * 6) | 0 });
    }
  }
  function stepFx(fx, dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i]; p.life += dt;
      if (p.life >= p.max) { fx.splice(i, 1); continue; }
      const dr = Math.pow(p.drag, dt); p.vx *= dr; p.vy = p.vy * dr + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function fxSprite(kind, col, seed) {
    return P.sprite('fx:' + kind + col + seed, 40, 40, (c) => {
      const sd = 9000 + seed * 7;
      if (kind === 'scrap' || kind === 'confetti') P.lay(c, P.poly([[-12, -8], [12, -10], [10, 8], [-11, 9]], sd, 3, 6), col, 1.4);
      else if (kind === 'star') P.lay(c, P.star(0, 0, 16, 7, 5, sd), col, 1.4);
      else if (kind === 'shard') P.lay(c, P.poly([[-14, -6], [14, -2], [0, 12]], sd, 2, 6), col, 1.4);
      else if (kind === 'drop') P.lay(c, P.ell(0, 0, 14, 8, sd, 1.5), col, 0.8, { tex: 0.3 });
      else P.lay(c, P.ell(0, 0, 14, 14, sd, 2), col, kind === 'puff' ? 0.4 : 1.2, { tex: kind === 'puff' ? 0.3 : 0.5 });
    });
  }
  function drawFx(fx) {
    for (const p of fx) {
      const k = 1 - p.life / p.max, s = fxSprite(p.kind, p.color, p.seed), u = p.size / 14;
      if (p.kind === 'puff') { cx.globalAlpha = Math.min(1, k * 1.5); P.put(cx, s, p.x, p.y, p.rot, u * (1.7 - k * 0.7), u * (1.7 - k * 0.7)); cx.globalAlpha = 1; }
      else if (p.kind === 'drop') P.put(cx, s, p.x, p.y, Math.atan2(p.vy, p.vx), u, u);
      else if (p.kind === 'scrap' || p.kind === 'confetti') P.put(cx, s, p.x, p.y, p.rot, u, u * Math.cos(p.rot * 1.7));
      else P.put(cx, s, p.x, p.y, p.rot, u * (0.4 + 0.6 * k), u * (0.4 + 0.6 * k));
    }
  }
  function finish(run, res) {
    if (run.done || S.run !== run) return;
    run.done = res; run.g.done = res; run.doneT = S.t;
    run.holds.forEach(h => h.stop());
    Sfx.vibrate(res === 'win' ? 12 : [25, 40, 25]);
    Sfx.play(res === 'win' ? 'good' : 'bad'); Sfx.play('stamp', 0.12);
    if (res !== 'win') Records.wobble();
  }

  // ---------- flow ----------
  // the card goes into the recorder, ka-chunk, then the first job
  function punchIn() {
    if (Home.punchT >= 0) return;
    Sfx.unlock(); S.rec = Records.shift(); Records.load(S.rec); Home.punchT = S.t; Sfx.play('whoosh', 0); setTimeout(() => { Sfx.play('stamp'); S.shake = 10; }, 160);
    setTimeout(() => { Home.punchT = -1; clockIn(); }, 620);
  }
  function clockIn() {
    Sfx.unlock();
    Object.assign(S, { won: false, thumped: false, score: 0, lives: 4, round: 0, idx: 0, lost: -1, bag: [], last: null, bossAt: -1, bossSeed: (Math.random() * 9) | 0, speedWas: 1 });
    const pool = P.cast.filter(d => !d.boss); S.crew = [pool[(Math.random() * pool.length) | 0], pool[(Math.random() * pool.length) | 0]];
    if (S.crew[0] === S.crew[1] && pool.length > 1) S.crew[1] = pool.find(d => d !== S.crew[0]);
    between();
    Records.play(S.rec || Records.shift(), { next: Records.shift }); S.rec = null;
  }
  function between() {
    S.phase = 'between'; S.t = 0; S.next = S.forceJob ? Jobs[S.forceJob] : nextJob(); S.bt = S.score === 0 && S.lives === 4 ? 1.9 : 1.5; Sfx.play('whoosh', 0.1);
    const sp = diff().speed; S.faster = sp > S.speedWas + 0.001; S.speedWas = sp;
  }
  function play() {
    S.phase = 'play'; S.t = 0; S.run = makeRun(S.next);
    // the record plays on through the shift; a boss job gets the minor key rag
    Records.speed(S.run.g.speed);
    if (S.run.spec.boss) Records.play('boss', { next: () => 'boss' });
    else if (!Records.name || Records.name === 'boss') { Records.play(S.rec || Records.shift(), { next: Records.shift }); S.rec = null; }
  }
  function endPlay() {
    const res = S.run.done;
    S.won = res === 'win'; S.thumped = false;
    if (res === 'win') S.score++; else { S.lives--; S.lost = S.lives; S.lostOn = S.run.spec; }
    S.idx++;
    if (S.lives <= 0) { Records.windDown(); S.phase = 'over'; S.t = 0; S.firedThump = false; if (S.score > S.best) { S.best = S.score; localStorage.setItem('oj-paper-best', S.best); S.newBest = true; } else S.newBest = false; return; }
    between();
  }

  // ---------- drawing ----------
  function bg(col, key) {
    const s = P.sprite('bg:' + key + ':' + view.w.toFixed(0) + 'x' + view.h.toFixed(0), view.w, view.h, (c) => P.lay(c, P.rect(-view.w / 2 - 30, -view.h / 2 - 30, view.w + 60, view.h + 60, 7, 0), col, 0, { tex: 0.7, edge: false }));
    P.put(cx, s, view.x + view.w / 2, view.y + view.h / 2);
  }
  function button(label, x, y, w, col) {
    const s = P.sprite('btn:' + label + w, w, 110, (c) => { P.lay(c, P.rect(-w / 2, -48, w, 96, 900 + label.length, 2.2), col, 2.6); P.text(c, label, 0, 20, 50, '"Label"', C.ink); });
    P.put(cx, s, x, y + Math.sin(S.t * 3) * 3, Math.sin(S.t * 2) * 0.015);
  }
  function drawTitle() { Home.draw(cx, view, S.t, S.best); }
  // ---------- between jobs: the break room corkboard ----------
  function stampInk(txt, size, col) {
    // rubber stamp ink: solid where pressed, starved at the edges and in specks
    return P.sprite('stamp:' + txt + size + col, size * txt.length * 0.9 + 40, size * 1.1, (c) => {
      c.font = size + 'px Label'; c.letterSpacing = (size * 0.1) + 'px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.globalAlpha = 0.92; c.fillText(txt, 0, size * 0.04);
      c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out';
      const r = P.rng(txt.length * 97 + size), w = size * txt.length * 0.9;
      for (let i = 0; i < 260; i++) { c.globalAlpha = 0.25 + r() * 0.6; c.beginPath(); c.arc((r() - 0.5) * w, (r() - 0.5) * size, 0.8 + r() * 2.6, 0, 6.283); c.fill(); }
      for (let i = 0; i < 4; i++) { c.globalAlpha = 0.18; c.fillRect(-w / 2, (r() - 0.5) * size, w, 2 + r() * 4); }
    });
  }
  function board() {
    return P.sprite('cork', 640, 780, (c) => {
      P.lay(c, P.rect(-310, -380, 620, 760, 600, 2), C.brown, 3);
      P.lay(c, P.rect(-288, -358, 576, 716, 601, 1.6), '#b98a56', 0.6, { tex: 0.95 });
      const r = P.rng(602);
      for (let i = 0; i < 520; i++) { c.fillStyle = r() < 0.5 ? 'rgba(90,54,32,.28)' : 'rgba(255,240,210,.18)'; c.fillRect(-286 + r() * 572, -356 + r() * 712, 1.5 + r() * 2.5, 1.5 + r() * 2); }
      // old pin holes and a scrap of an old notice
      P.lay(c, P.poly([[150, 230], [262, 214], [270, 320], [158, 332]], 603, 3), C.cream, 1.2);
      for (let i = 0; i < 3; i++) P.lay(c, P.rect(170, 250 + i * 18, 80, 3, 604 + i, 0.5), 'rgba(42,38,34,.35)', 0, { tex: 0, edge: false });
    });
  }
  function timeCard() {
    return P.sprite('timecard2', 460, 580, (c) => {
      P.lay(c, P.rect(-220, -280, 440, 560, 610, 1.6), C.card, 2.4);
      P.lay(c, P.rect(-220, -280, 440, 70, 611, 1.2), C.navy, 0.4, { tex: 0.6 });
      P.text(c, 'TIME CARD', 0, -230, 44, '"Label"', C.card);
      P.text(c, 'NAME', -184, -168, 20, MONO, C.navy, 'left'); P.text(c, 'Temp', -112, -166, 40, HAND, C.ink, 'left');
      P.lay(c, P.rect(-120, -160, 300, 1.5, 612, 0.3), 'rgba(43,58,103,.5)', 0, { tex: 0, edge: false });
      P.text(c, 'JOBS DONE', -184, -118, 20, MONO, C.navy, 'left');
      // the stamp box
      c.save(); c.strokeStyle = 'rgba(43,58,103,.55)'; c.lineWidth = 2; c.setLineDash([7, 6]); c.strokeRect(-184, -100, 368, 210); c.restore();
      for (let i = 0; i < 4; i++) { P.text(c, ['MON', 'TUE', 'WED', 'THU'][i], -184, 160 + i * 30, 16, MONO, C.navy, 'left'); P.lay(c, P.rect(-120, 156 + i * 30, 304, 1.5, 613 + i, 0.3), 'rgba(43,58,103,.35)', 0, { tex: 0, edge: false }); }
    });
  }
  function pin(col) { return P.sprite('pin' + col, 40, 40, (c) => { P.lay(c, P.ell(0, 0, 13, 13, 620, 1), col, 2.6); P.lay(c, P.ell(-3, -3, 5, 4, 621, 0.5), 'rgba(255,255,255,.45)', 0, { tex: 0, edge: false }); }); }
  function room2() {
    const v = view;
    return P.sprite('break:' + v.w.toFixed(0) + 'x' + v.h.toFixed(0), v.w, v.h, (c) => {
      c.translate(-(v.x + v.w / 2), -(v.y + v.h / 2));
      P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, 1030 - v.y, 630, 0), C.wall, 0, { tex: 0.7, edge: false });
      for (let x = Math.floor((v.x - 60) / 180) * 180; x < v.x + v.w + 180; x += 180) P.lay(c, P.rect(x, v.y - 30, 2, 1060 - v.y, 631 + x, 0.6), 'rgba(90,70,50,.18)', 0, { tex: 0, edge: false });
      P.lay(c, P.rect(v.x - 30, 1000, v.w + 60, v.y + v.h - 1000 + 30, 632, 0), C.brown, 0.4, { tex: 0.7, edge: false });
      for (let x = Math.floor((v.x - 60) / 150) * 150; x < v.x + v.w + 150; x += 150) P.lay(c, P.rect(x + 18, 1100, 114, v.y + v.h - 1130, 640 + x, 1.2), '#6c4426', 0.8, { tex: 0.6 });
      // the shelf the mugs stand on
      P.lay(c, P.rect(v.x - 30, 1046, v.w + 60, 26, 633, 1), C.kraft2, 2.6);
      [150, 570].forEach((x, i) => P.lay(c, P.poly([[x - 10, 1070], [x + 10, 1070], [x + 10, 1120], [x - 10, 1080]], 634 + i, 1), C.coffee, 2));
    });
  }
  function drawBetween() {
    const t = S.t, v = view, bossy = S.next.boss;
    P.put(cx, room2(), v.x + v.w / 2, v.y + v.h / 2);
    // the board and the card; before a boss job they are shoved aside
    const away = bossy ? P.ease((t - 0.45) / 0.35) : 0, k = P.back(t / 0.4);
    cx.save(); cx.translate(-away * 820, 0);
    P.put(cx, board(), 360, 520, -0.008);
    P.put(cx, timeCard(), 360, 512 + (1 - k) * 1100, -0.025 + (1 - k) * 0.3);
    P.put(cx, pin(C.tomato), 168, 252 + (1 - k) * 1100); P.put(cx, pin(C.mustard), 548, 244 + (1 - k) * 1100);
    // the count, stamped: the old number fades as the new one thumps down
    const prev = String(Math.max(0, S.score - (S.won ? 1 : 0))).padStart(2, '0'), now = String(S.score).padStart(2, '0');
    const st = (t - 0.45) / 0.12, sk = P.cl(st);
    if (k > 0.8) {
      const ink = stampInk(sk >= 1 || prev === now ? now : prev, 190, C.tomato);
      const sc = sk < 1 && prev !== now ? 1 : 1;
      P.put(cx, ink, 360, 518 + (1 - k) * 1100, -0.05, sc, sc);
      if (prev !== now && t > 0.3 && t < 0.75) {
        // the stamp itself coming down and lifting off
        const down = t < 0.45 ? P.ease((t - 0.3) / 0.15) : 1 - P.ease((t - 0.5) / 0.25);
        const ss = P.sprite('stamper', 300, 300, (c) => {
          P.lay(c, P.rect(-130, 40, 260, 60, 650, 1.4), C.coffee, 2.6);
          P.lay(c, P.rect(-110, 30, 220, 20, 651, 1), C.ink, 2.4);
          P.lay(c, P.poly([[-40, 40], [40, 40], [28, -40], [-28, -40]], 652, 1.4), C.brown, 2.8);
          P.lay(c, P.ell(0, -80, 56, 52, 653, 1.6), C.tomato, 3);
        });
        P.put(cx, ss, 360, 440 - (1 - down) * 900, 0.04, 1, 1);
      }
    }
    cx.restore();
    if (S.won && st >= 1 && !S.thumped) { S.thumped = true; Sfx.play('stamp'); S.shake = 9; }
    // the crew lean in from the edges
    S.crew.forEach((d, i) => {
      if (!d) return;
      const pk = P.ease((t - 0.2 - i * 0.12) / 0.4), side = i ? 1 : -1;
      const x = 360 + side * (v.w / 2 + 150 - pk * 200), lean = side * (0.17 - pk * 0.05) + Math.sin(t * 3 + i) * 0.012;
      P.stand(cx, d, x, 1560, 1000, -side, lean);
    });
    // lives: mugs on the shelf; a lost one topples off
    for (let i = 0; i < 4; i++) {
      const alive = i < S.lives, justLost = i === S.lost && t < 0.9;
      if (!alive && !justLost) continue;
      const s = P.sprite('mug' + i, 80, 90, (c) => Jobs.mug(c, 0, 40, 650 + i * 5));
      const fall = justLost ? P.ease((t - 0.15) / 0.6) : 0;
      P.put(cx, s, 210 + i * 100 + fall * 70, 1006 + fall * fall * 600, fall * 2.4);
    }
    const boss = P.cast.find(d => d.boss);
    if (bossy && boss) { const bk = P.back((t - 0.55) / 0.45); P.stand(cx, boss, 360, 1560 + (1 - bk) * 1300, 1150, 1, Math.sin(t * 3) * 0.012); }
    const n = S.next;
    if (n.boss && t > 0.8) P.seal(cx, 'BOSS JOB', 540, 230, 0.85 * P.back((t - 0.8) / 0.3));
    if (S.faster && t > 0.5 && !n.boss) P.seal(cx, 'FASTER', 560, 880, 0.75 * P.back((t - 0.5) / 0.3));
    if (S.lost >= 0 && t < 1.1 && S.lost === S.lives) bubble('Oops.', 210, 150, t);
  }
  function bubble(s, x, y, t) {
    const k = P.back((t - 0.25) / 0.25); if (k <= 0) return;
    const sp = P.sprite('bubble:' + s, 260, 130, (c) => { P.lay(c, P.poly([[-110, -46], [110, -46], [110, 30], [10, 30], [-20, 60], [-30, 30], [-110, 30]], 660, 1.5), C.card, 2.6); P.text(c, s, 0, 6, 42, HAND, C.ink); });
    P.put(cx, sp, x, y, 0, k, k);
  }
  function timer(run) {
    const left = run.done ? 0 : 1 - run.g.t / run.g.dur, y = view.y + view.h - 92;
    const s = P.sprite('timerbase', 580, 60, (c) => P.lay(c, P.rect(-284, -25, 568, 50, 680, 1.5), C.cream, 0.8));
    P.put(cx, s, 360, y);
    const w = 560 * Math.max(0, left); if (w < 4) return;
    // the strip is torn back a little more each beat
    const r = P.rng(Math.floor(run.g.t * 4) + 5), pts = [[80, y - 21], [80 + w, y - 21]];
    for (let k = 1; k < 6; k++) pts.push([80 + w + (r() - 0.5) * 12, y - 21 + k * 7]);
    pts.push([80, y + 21]);
    // a hard shadow instead of a blurred one: this strip changes every beat
    cx.save(); cx.translate(3, 4); cx.fillStyle = 'rgba(45,28,12,.28)'; P.path(cx, pts); cx.fill(); cx.restore();
    P.lay(cx, pts, run.g.t / run.g.dur > 0.7 ? C.tomato : C.navy, 0);
  }
  // the command: printed in a fat face straight onto a torn strip, the strip slaps down
  const CMDF = '"Title"';
  function command(run, ct) {
    const spec = run.spec, off = ct > 0.85 ? P.ease((ct - 0.85) / 0.2) : 0;
    const words = spec.verb.split(' '), lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [spec.verb];
    cx.save(); cx.translate(0, -off * 1000);
    let size = lines.length > 1 ? 130 : 160;
    cx.font = size + 'px ' + CMDF;
    const widest = Math.max(...lines.map(l => cx.measureText(l).width));
    size = Math.min(size, size * 540 / widest);
    const lh = size * 1.18, y0 = 600 - (lines.length - 1) * lh / 2;
    lines.forEach((ln, i) => {
      cx.font = size + 'px ' + CMDF;
      const w = cx.measureText(ln).width + size * 0.75, y = y0 + i * lh, hh = size * 0.56;
      const sk = P.back((ct - i * 0.08) / 0.22);
      if (sk <= 0) return;
      const strip = P.sprite('strip:' + spec.id + i + ':' + w.toFixed(0), w + 24, hh * 2 + 24, (c) => {
        const r = P.rng(spec.id.length * 13 + i), pts = [];
        for (let x = -w / 2; x <= w / 2; x += 18) pts.push([x, -hh + (r() - 0.5) * 7]);
        for (let y = -hh; y <= hh; y += 14) pts.push([w / 2 + (r() - 0.5) * 9, y]);
        for (let x = w / 2; x >= -w / 2; x -= 18) pts.push([x, hh + (r() - 0.5) * 7]);
        for (let y = hh; y >= -hh; y -= 14) pts.push([-w / 2 + (r() - 0.5) * 9, y]);
        P.lay(c, pts, spec.boss ? C.navy : C.tomato, 3.2, { tex: 0.8 });
        c.font = size + 'px ' + CMDF; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.fillStyle = C.card; c.fillText(ln, 0, size * 0.34);
      });
      P.put(cx, strip, 360, y - size * 0.06, (i % 2 ? 0.025 : -0.03) * (2 - sk), sk, sk);
    });
    const hk = P.back((ct - 0.35) / 0.25);
    if (hk > 0) {
      const s = P.sprite('hint:' + spec.hint, 170, 70, (c) => { P.lay(c, P.rect(-66, -26, 132, 52, 820, 2), C.mustard, 2.4); P.text(c, spec.hint.toUpperCase(), 0, 10, 28, MONO, C.ink); });
      P.put(cx, s, 360 + 150, y0 + (lines.length - 1) * lh + size * 0.62, 0.08, hk, hk);
    }
    cx.restore();
  }
  function drawPlay() {
    const run = S.run, g = run.g;
    run.inst.draw(cx); drawFx(run.fx);
    timer(run);
    // the command: a torn strip slaps down, cut letters drop onto it, then all of it flies off
    const ct = g.t;
    if (ct < 1.05 && !run.done) command(run, ct);
    if (run.done) P.seal(cx, run.done === 'win' ? 'DONE' : 'NOPE', 540, Math.max(view.y + 190, 120), 0.72 * P.back((S.t - run.doneT) / 0.3), { bad: run.done === 'lose' });
  }
  function drawOver() {
    const v = view, DESK = 560;
    P.put(cx, P.sprite('office:' + v.w.toFixed(0) + 'x' + v.h.toFixed(0), v.w, v.h, (c) => {
      c.translate(-(v.x + v.w / 2), -(v.y + v.h / 2));
      P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, DESK - v.y + 30, 700, 0), C.navy, 0, { tex: 0.7, edge: false });
      for (let x = Math.floor((v.x - 80) / 96) * 96; x < v.x + v.w + 96; x += 96) P.lay(c, P.rect(x, v.y - 30, 30, DESK - v.y + 30, 701 + x, 0.8), '#26345c', 0.2, { tex: 0.5, edge: false });
      // a framed certificate and the desk
      P.lay(c, P.rect(500, 120, 170, 130, 702, 1.4), C.mustard, 2.4); P.lay(c, P.rect(514, 134, 142, 102, 703, 1), C.card, 0.6);
      for (let i = 0; i < 4; i++) P.lay(c, P.rect(534, 160 + i * 18, 102 - (i % 2) * 30, 3, 704 + i, 0.5), 'rgba(42,38,34,.35)', 0, { tex: 0, edge: false });
      P.lay(c, P.ell(585, 224, 14, 14, 708, 0.8), C.tomato, 1);
      P.lay(c, P.rect(v.x - 30, DESK, v.w + 60, v.y + v.h - DESK + 30, 710, 0), C.brown, 2.4, { tex: 0.8, edge: false });
      for (let i = 0; i < 9; i++) P.lay(c, P.rect(v.x - 30, DESK + 40 + i * 92, v.w + 60, 3, 711 + i, 2), 'rgba(60,34,18,.3)', 0, { tex: 0, edge: false });
      P.lay(c, P.rect(v.x - 30, DESK - 6, v.w + 60, 18, 720, 1), '#8a5a35', 1.6);
      // a fountain pen
      c.save(); c.translate(110, 1180); c.rotate(-0.5);
      P.lay(c, P.rect(-110, -11, 190, 22, 721, 1), C.ink, 2.2); P.lay(c, P.rect(60, -12, 26, 24, 722, 0.6), C.mustard, 2.3); P.lay(c, P.poly([[80, -9], [126, 0], [80, 9]], 723, 0.6), C.grey, 2.3);
      c.restore();
    }), v.x + v.w / 2, v.y + v.h / 2);
    const boss = P.cast.find(d => d.boss) || P.cast[0];
    const k = P.ease(S.t / 0.5);
    if (boss) { cx.save(); cx.beginPath(); cx.rect(v.x, v.y, v.w, DESK - v.y); cx.clip(); P.stand(cx, boss, 330, DESK + 470 - k * 150, 640, 1); cx.restore(); }
    const s = P.sprite('slip', 560, 620, (c) => {
      P.lay(c, P.rect(-270, -290, 540, 580, 900, 2.5), C.slip, 3);
      P.text(c, 'ODD JOBS INC.', -220, -250, 22, MONO, C.ink, 'left');
      P.text(c, 'NOTICE', -222, -132, 76, '"Label"', C.ink, 'left');
      const rows = ['NAME', 'JOBS DONE', 'BEST', 'REASON'];
      rows.forEach((r, i) => { P.text(c, r, -220, -70 + i * 62, 24, MONO, C.ink, 'left'); P.lay(c, P.rect(-220, -62 + i * 62, 440, 2, 910 + i, 0.4), 'rgba(42,38,34,.4)', 0, { tex: 0, edge: false }); });
      P.text(c, 'The Boss', 40, 236, 54, SIGN, C.navy, 'left');
      P.text(c, 'SIGNED', 60, 256, 18, MONO, C.ink, 'left');
    });
    const sy = DESK + 330;
    P.put(cx, s, 360, sy + (1 - k) * 900, -0.03);
    if (k > 0.9) {
      const lo = S.lostOn || {}, vals = ['Temp', String(S.score), String(S.best), lo.fired || ("Couldn't " + (lo.verb || 'cope').toLowerCase())];
      vals.forEach((v, i) => P.text(cx, v, 360 + 210, sy - 76 + i * 62, 40, HAND, C.navy, 'right'));
      // stamped across the slip
      const fk = P.cl((S.t - 0.75) / 0.1);
      if (fk > 0) { const sc = 1 + (1 - fk) * 0.5; cx.globalAlpha = fk; P.put(cx, stampInk('FIRED', 84, C.tomato), 245, sy + 214, -0.12, sc, sc); cx.globalAlpha = 1; }
      if (fk >= 1 && !S.firedThump) { S.firedThump = true; Sfx.play('stamp'); S.shake = 12; }
      if (S.newBest) P.seal(cx, 'BEST', 560, sy - 260, P.back((S.t - 1.0) / 0.3));
      if (S.t > 1.4) P.text(cx, 'TAP TO CLOCK IN AGAIN', 360, view.y + view.h - 60, 26, MONO, C.card);
    }
  }
  function draw() {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    const q = sc * dpr, j = P.rng((performance.now() / 66) | 0), sh = S.shake;
    // snapped to whole device pixels: full screen layers then copy 1:1 (several times cheaper than resampling)
    cx.setTransform(q, 0, 0, q, Math.round((-view.x + (j() - 0.5) * 1.2 + (Math.random() - 0.5) * sh) * q), Math.round((-view.y + (j() - 0.5) * 1.2 + (Math.random() - 0.5) * sh) * q));
    if (S.phase === 'title' || S.phase === 'boot') drawTitle();
    else if (S.phase === 'between') drawBetween();
    else if (S.phase === 'play') drawPlay();
    else if (S.phase === 'over') drawOver();
  }

  // ---------- loop ----------
  let last = performance.now(), lastDraw = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (window.__freeze) { draw(); requestAnimationFrame(frame); return; }
    S.t += dt; S.shake *= Math.pow(0.002, dt);
    if (S.phase === 'between' && S.t > S.bt) play();
    else if (S.phase === 'play') {
      const run = S.run, g = run.g, gdt = dt * g.speed;
      if (!run.done) { g.t += gdt; if (g.t >= g.dur) { g.t = g.dur; finish(run, run.spec.mode === 'survive' ? 'win' : 'lose'); } }
      if (run.inst.update) run.inst.update(gdt); stepFx(run.fx, gdt);
      if (run.done && S.t - run.doneT > 1.0) endPlay();
    }
    if (now - lastDraw > 30 || window.__all) { lastDraw = now; draw(); }
    requestAnimationFrame(frame);
  }
  // ---------- input ----------
  function toStage(e) { return [view.x + e.clientX / sc, view.y + e.clientY / sc]; }
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); Sfx.unlock();
    if (S.phase === 'title') {
      if (S.t < 0.6) return;
      // the card clocks you in; the gramophone starts and stops the record; any other tap starts the record
      const [x, y] = toStage(e), hit = Home.hit(x, y), home = () => Records.play('home', { next: () => 'home' });
      if (hit === 'card') punchIn();
      else if (hit === 'gram') { if (Records.name === 'home') Records.stop(0.4); else home(); }
      else if (Records.name !== 'home') home();
      else Home.nudgeT = S.t;
      return;
    }
    if (S.phase === 'over') { if (S.t > 1.4) { S.phase = 'title'; S.t = 0; Records.play('home', { next: () => 'home' }); } return; }
    if (S.phase === 'play') { const [x, y] = toStage(e), pt = S.run.g.ptr; pt.x = x; pt.y = y; pt.down = true; if (!S.run.done && S.run.inst.down) S.run.inst.down(x, y); }
  });
  cv.addEventListener('pointermove', (e) => { if (S.phase === 'play') { const [x, y] = toStage(e), pt = S.run.g.ptr; pt.x = x; pt.y = y; if (S.run.inst.move) S.run.inst.move(x, y); } });
  addEventListener('pointerup', (e) => { if (S.phase === 'play') { const [x, y] = toStage(e); S.run.g.ptr.down = false; if (S.run.inst.up) S.run.inst.up(x, y); } });

  // the gramophone stops when the phone does
  document.addEventListener('visibilitychange', () => document.hidden ? Sfx.suspend() : Sfx.resume());
  // play like a music app, so an iPhone on silent still plays the records
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older Safari */ }
  async function boot() {
    resize();
    const list = await fetch('cast/cast.json').then(r => r.json()).catch(() => []);
    await Promise.all([P.loadCast(list.map(d => Object.assign({}, d, { file: 'cast/' + d.file }))), ...['40px Label', '40px Title', '40px Typer', 'bold 40px Typer', '40px Hand', '40px Sign'].map(f => document.fonts.load(f))]);
    P.cast.sort((a, b) => list.findIndex(d => d.id === a.id) - list.findIndex(d => d.id === b.id));
    S.phase = 'title'; S.t = 0;
    requestAnimationFrame(frame);
  }
  boot();
  return { S, Jobs, start: (id, lvl) => { S.forceJob = id; S.force = lvl || 1; clockIn(); S.bt = 0; }, view: () => view };
})();
