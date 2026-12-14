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
  const ORDER = ['swat', 'water', 'serve'];
  const S = { phase: 'boot', t: 0, score: 0, lives: 4, round: 0, idx: 0, run: null, best: +(localStorage.getItem('oj-paper-best') || 0), shake: 0, lost: -1, crew: [] };
  const rand = (a, b) => a + Math.random() * (b - a);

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
  function diff() { return { level: Math.min(3, 1 + S.round), speed: 1 + S.round * 0.14 }; }
  function makeRun(spec) {
    const d = diff(), bakes = {};
    const run = { spec, done: null, doneT: 0 };
    const g = run.g = {
      W, H, view, level: d.level, speed: d.speed, t: 0, dur: spec.dur, done: null,
      rand, pick: a => a[(Math.random() * a.length) | 0], clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
      shuffle: a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; },
      win: () => finish(run, 'win'), lose: () => finish(run, 'lose'),
      sfx: (n, d) => Sfx.play(n, d), babble: (o) => Sfx.babble(o), shake: (px) => { S.shake = Math.max(S.shake, px); },
      // static scenery, cut once for the whole view
      bake: (key, fn) => bakes[key] || (bakes[key] = P.sprite('bake:' + key + ':' + view.w.toFixed(0) + 'x' + view.h.toFixed(0), view.w, view.h, (c) => { c.translate(-(view.x + view.w / 2), -(view.y + view.h / 2)); fn(c); })),
      put: (s) => P.put(cx, s, view.x + view.w / 2, view.y + view.h / 2)
    };
    run.inst = spec.make(g);
    return run;
  }
  function finish(run, res) {
    if (run.done || S.run !== run) return;
    run.done = res; run.g.done = res; run.doneT = S.t;
    if (S.music) { S.music.stop(0.04); S.music = null; }
    Sfx.play(res === 'win' ? 'good' : 'bad'); Sfx.play('stamp', 0.12);
  }

  // ---------- flow ----------
  // the card goes into the recorder, ka-chunk, then the first job
  function punchIn() {
    if (Home.punchT >= 0) return;
    Sfx.unlock(); Home.punchT = S.t; Sfx.play('whoosh', 0); setTimeout(() => { Sfx.play('stamp'); S.shake = 10; }, 160);
    setTimeout(() => { Home.punchT = -1; clockIn(); }, 620);
  }
  function clockIn() {
    Sfx.unlock();
    Object.assign(S, { score: 0, lives: 4, round: 0, idx: 0, lost: -1 });
    const pool = P.cast.filter(d => !d.boss); S.crew = [pool[(Math.random() * pool.length) | 0], pool[(Math.random() * pool.length) | 0]];
    if (S.crew[0] === S.crew[1] && pool.length > 1) S.crew[1] = pool.find(d => d !== S.crew[0]);
    between();
  }
  function between() { S.phase = 'between'; S.t = 0; S.next = Jobs[ORDER[S.idx % ORDER.length]]; S.bt = S.score === 0 ? 1.9 : 1.5; Sfx.play('whoosh', 0.1); }
  function play() {
    S.phase = 'play'; S.t = 0; S.run = makeRun(S.next);
    S.music = Sfx.groove(110 * S.run.g.speed, { groove: S.idx % 5 });
  }
  function endPlay() {
    const res = S.run.done;
    if (res === 'win') S.score++; else { S.lives--; S.lost = S.lives; }
    S.idx++; if (S.idx % ORDER.length === 0) S.round++;
    if (S.lives <= 0) { S.phase = 'over'; S.t = 0; if (S.score > S.best) { S.best = S.score; localStorage.setItem('oj-paper-best', S.best); S.newBest = true; } else S.newBest = false; return; }
    between();
  }

  // ---------- drawing ----------
  function bg(col, key) {
    const s = P.sprite('bg:' + key + ':' + view.w.toFixed(0) + 'x' + view.h.toFixed(0), view.w, view.h, (c) => P.lay(c, P.rect(-view.w / 2 - 30, -view.h / 2 - 30, view.w + 60, view.h + 60, 7, 0), col, 0, { tex: 0.7, edge: false }));
    P.put(cx, s, view.x + view.w / 2, view.y + view.h / 2);
  }
  function button(label, x, y, w, col) {
    const s = P.sprite('btn:' + label + w, w, 110, (c) => { P.lay(c, P.rect(-w / 2, -48, w, 96, 900 + label.length, 2.2), col, 2.6); P.text(c, label, 0, 20, 50, '"Ultra"', C.ink); });
    P.put(cx, s, x, y + Math.sin(S.t * 3) * 3, Math.sin(S.t * 2) * 0.015);
  }
  function drawTitle() { Home.draw(cx, view, S.t, S.best); }
  function timeCard(x, y, k) {
    const s = P.sprite('timecard', 520, 640, (c) => {
      P.lay(c, P.rect(-250, -310, 500, 620, 600, 2), C.card, 3);
      P.lay(c, P.rect(-250, -310, 18, 620, 601, 1.5), C.tomato, 3.2);
      P.text(c, 'TIME CARD', -200, -238, 50, '"Ultra"', C.navy, 'left');
      P.text(c, 'NAME', -200, -176, 22, MONO, C.navy, 'left'); P.text(c, 'Temp', -110, -174, 40, HAND, C.ink, 'left');
      P.text(c, 'JOBS DONE', 210, -176, 22, MONO, C.navy, 'right');
      for (let i = 0; i < 4; i++) P.lay(c, P.rect(-200, 130 + i * 44, 410, 2, 610 + i, 0.4), 'rgba(43,58,103,.45)', 0, { tex: 0, edge: false });
    });
    P.put(cx, s, x, y + (1 - k) * 900, -0.03 + (1 - k) * 0.4);
    if (k > 0.6) P.letters(cx, String(S.score).padStart(2, '0'), x, y + 30, 240, (S.t - 0.25) * 1.4, 700 + S.score, { paper: C.cream });
  }
  function drawBetween() {
    bg(C.kraft, 'between');
    const t = S.t, k = P.back(t / 0.4), bossy = S.next.boss;
    // before a boss job the card is swept aside and the boss rises instead
    const away = bossy ? P.ease((t - 0.45) / 0.35) : 0;
    cx.save(); cx.translate(-away * 760, 0); timeCard(360, view.y + 140 + 330, k); cx.restore();
    // the cubicle wall, the crew peeking over it, and the mugs on the rail
    const wallY = view.y + view.h - 330;
    const boss = P.cast.find(d => d.boss);
    if (bossy && boss) { const bk = P.back((t - 0.55) / 0.45); P.stand(cx, boss, 360, wallY + 760 - bk * 560, 820, 1, Math.sin(t * 3) * 0.015); }
    S.crew.forEach((d, i) => { if (!d) return; const pk = P.ease((t - 0.3 - i * 0.15) / 0.35); P.stand(cx, d, i ? 560 : 150, wallY + 360 - pk * 170, 380, i ? -1 : 1, Math.sin(t * 4 + i) * 0.03); });
    const ws = P.sprite('partition:' + view.w.toFixed(0), view.w + 60, 360, (c) => { P.lay(c, P.rect(-view.w / 2 - 30, -150, view.w + 60, 330, 640, 1.5), C.grey, 2.4, { tex: 0.8 }); P.lay(c, P.rect(-view.w / 2 - 30, -164, view.w + 60, 26, 641, 1.2), C.navy, 2.8); });
    P.put(cx, ws, view.x + view.w / 2, wallY + 150);
    for (let i = 0; i < 4; i++) {
      const alive = i < S.lives, justLost = i === S.lost && t < 0.8;
      if (!alive && !justLost) continue;
      const s = P.sprite('mug' + i, 80, 90, (c) => Jobs.mug(c, 0, 40, 650 + i * 5));
      const fall = justLost ? P.ease(t / 0.6) : 0;
      P.put(cx, s, 210 + i * 100 + fall * 60, wallY - 40 + fall * 300, fall * 2.2);
    }
    const n = S.next;
    if (n.boss && t > 0.8) P.seal(cx, 'BOSS JOB', 530, view.y + 250, 0.85 * P.back((t - 0.8) / 0.3));
    if (S.idx > 0 && S.idx % ORDER.length === 0 && t > 0.5 && !n.boss) P.seal(cx, 'FASTER', 430, view.y + 660, 0.85 * P.back((t - 0.5) / 0.3));
    if (S.lost >= 0 && t < 1 && S.lost === S.lives) bubble('Oops.', 360, wallY - 140, t);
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
  const CMDF = '"Fraunces"';
  function command(run, ct) {
    const spec = run.spec, off = ct > 0.85 ? P.ease((ct - 0.85) / 0.2) : 0;
    const words = spec.verb.split(' '), lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [spec.verb];
    cx.save(); cx.translate(0, -off * 1000);
    const LO = { font: CMDF, weight: 'italic 900', mode: 'cut', paper: C.card, gap: 0.035, jitter: 0.45, depth: 1.6 };
    let size = lines.length > 1 ? 150 : 180;
    const widest = Math.max(...lines.map(l => P.lettersWidth(cx, l, size, LO)));
    size = Math.min(size, size * 520 / widest);
    const lh = size * 1.12, y0 = 600 - (lines.length - 1) * lh / 2;
    lines.forEach((ln, i) => {
      const w = P.lettersWidth(cx, ln, size, LO) + size * 0.5, y = y0 + i * lh;
      const sk = P.back((ct - i * 0.08) / 0.22);
      if (sk > 0) {
        const strip = P.sprite('strip:' + spec.id + i + ':' + w.toFixed(0), w + 20, size * 1.08, (c) => {
          const r = P.rng(spec.id.length * 13 + i), hh = size * 0.5, pts = [];
          for (let x = -w / 2; x <= w / 2; x += 18) pts.push([x, -hh + (r() - 0.5) * 7]);
          for (let y = -hh; y <= hh; y += 14) pts.push([w / 2 + (r() - 0.5) * 9, y]);
          for (let x = w / 2; x >= -w / 2; x -= 18) pts.push([x, hh + (r() - 0.5) * 7]);
          for (let y = hh; y >= -hh; y -= 14) pts.push([-w / 2 + (r() - 0.5) * 9, y]);
          P.lay(c, pts, spec.boss ? C.tomato : C.navy, 3.2, { tex: 0.8 });
        });
        P.put(cx, strip, 360, y - size * 0.06, (i % 2 ? 0.03 : -0.035) * (2 - sk), sk, sk);
      }
      P.letters(cx, ln, 360, y, size, (ct - 0.1 - i * 0.08) * 1.7, 800 + i * 9 + spec.id.length, LO);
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
    run.inst.draw(cx);
    timer(run);
    // the command: a torn strip slaps down, cut letters drop onto it, then all of it flies off
    const ct = g.t;
    if (ct < 1.05 && !run.done) command(run, ct);
    if (run.done) P.seal(cx, run.done === 'win' ? 'DONE' : 'NOPE', 360, view.y + view.h * 0.3, P.back((S.t - run.doneT) / 0.3), { bad: run.done === 'lose' });
  }
  function drawOver() {
    bg(C.navy, 'over');
    const boss = P.cast.find(d => d.boss) || P.cast[0];
    const k = P.ease(S.t / 0.5);
    if (boss) { cx.save(); cx.beginPath(); cx.rect(view.x, view.y, view.w, view.y + 470 - view.y); cx.clip(); P.stand(cx, boss, 380, view.y + 470 + 420 - k * 140, 600, -1); cx.restore(); }
    const s = P.sprite('slip', 560, 620, (c) => {
      P.lay(c, P.rect(-270, -290, 540, 580, 900, 2.5), C.slip, 3);
      P.text(c, 'ODD JOBS INC.', -220, -250, 22, MONO, C.ink, 'left');
      P.text(c, 'NOTICE', -222, -132, 76, '"Ultra"', C.ink, 'left');
      const rows = ['NAME', 'JOBS DONE', 'BEST', 'REASON'];
      rows.forEach((r, i) => { P.text(c, r, -220, -70 + i * 62, 24, MONO, C.ink, 'left'); P.lay(c, P.rect(-220, -62 + i * 62, 440, 2, 910 + i, 0.4), 'rgba(42,38,34,.4)', 0, { tex: 0, edge: false }); });
      P.text(c, 'The Boss', 60, 230, 44, HAND, C.ink, 'left');
      P.text(c, 'SIGNED', 60, 256, 18, MONO, C.ink, 'left');
    });
    const sy = view.y + 470 + 300;
    P.put(cx, s, 360, sy + (1 - k) * 900, -0.03);
    if (k > 0.9) {
      const vals = ['Temp', String(S.score), String(S.best), 'Spilled it'];
      vals.forEach((v, i) => P.text(cx, v, 360 + 210, sy - 76 + i * 62, 40, HAND, C.navy, 'right'));
      P.seal(cx, 'FIRED', 170, sy + 275, 0.8 * P.back((S.t - 0.7) / 0.3), { bad: true });
      if (S.newBest) P.seal(cx, 'BEST', 560, sy - 260, P.back((S.t - 1.0) / 0.3));
      if (S.t > 1.4) P.text(cx, 'TAP TO CLOCK IN AGAIN', 360, view.y + view.h - 60, 26, MONO, C.card);
    }
  }
  function draw() {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    const q = sc * dpr, j = P.rng((performance.now() / 66) | 0), sh = S.shake;
    cx.setTransform(q, 0, 0, q, (-view.x + (j() - 0.5) * 1.2 + (Math.random() - 0.5) * sh) * q, (-view.y + (j() - 0.5) * 1.2 + (Math.random() - 0.5) * sh) * q);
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
      if (!run.done) { g.t += gdt; if (g.t >= g.dur) finish(run, 'lose'); }
      run.inst.update(gdt);
      if (run.done && S.t - run.doneT > 1.0) endPlay();
    }
    if (now - lastDraw > 30 || window.__all) { lastDraw = now; draw(); }
    requestAnimationFrame(frame);
  }
  // ---------- input ----------
  function toStage(e) { return [view.x + e.clientX / sc, view.y + e.clientY / sc]; }
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); Sfx.unlock();
    if (S.phase === 'title') { if (S.t > 0.6) punchIn(); return; }
    if (S.phase === 'over') { if (S.t > 1.4) { S.phase = 'title'; S.t = 0; } return; }
    if (S.phase === 'play' && !S.run.done && S.run.inst.down) { const [x, y] = toStage(e); S.run.inst.down(x, y); }
  });
  cv.addEventListener('pointermove', (e) => { if (S.phase === 'play' && S.run.inst.move) { const [x, y] = toStage(e); S.run.inst.move(x, y); } });
  addEventListener('pointerup', (e) => { if (S.phase === 'play' && S.run.inst.up) { const [x, y] = toStage(e); S.run.inst.up(x, y); } });

  async function boot() {
    resize();
    const list = await fetch('cast/cast.json').then(r => r.json()).catch(() => []);
    await Promise.all([P.loadCast(list.map(d => Object.assign({}, d, { file: 'cast/' + d.file }))), ...['40px Ultra', 'italic 900 40px Fraunces', '40px Typer', 'bold 40px Typer', '40px Hand', '40px Sign'].map(f => document.fonts.load(f))]);
    P.cast.sort((a, b) => list.findIndex(d => d.id === a.id) - list.findIndex(d => d.id === b.id));
    S.phase = 'title'; S.t = 0;
    requestAnimationFrame(frame);
  }
  boot();
  return { S, Jobs, start: (id, lvl) => { clockIn(); S.next = Jobs[id]; if (lvl) S.round = lvl - 1; S.bt = 0; }, view: () => view };
})();
