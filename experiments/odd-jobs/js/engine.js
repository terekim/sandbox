'use strict';
/*
  Odd Jobs engine: the shift (a run of random microgames), interstitials,
  transitions, timer, mascot, menus, saving, and the microgame registry.

  A microgame registers itself with OJ.def({...}). See games-core.js for the contract.
*/
const OJ = (() => {
  const W = 720, H = 1280, BPM = 120;
  const C = Ink.C;
  const LIST = [], BY = {};

  function def(spec) {
    const s = Object.assign({ dur: 4, mode: 'do', hint: 'tap', weight: 1, bg: C.sky }, spec);
    if (BY[s.id]) console.warn('duplicate job id', s.id);
    LIST.push(s); BY[s.id] = s;
  }

  // ---------- save data ----------
  const KEY = 'oddjobs.v1';
  const blank = () => ({ best: 0, seen: {}, stats: {}, muted: false, shifts: 0 });
  const save = (() => {
    try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return blank(); }
  })();
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }

  // ---------- helpers ----------
  const rand = (a, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const chance = (p) => Math.random() < p;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const ease = {
    out: (t) => 1 - Math.pow(1 - t, 3),
    in: (t) => t * t * t,
    inOut: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    elastic: (t) => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1
  };
  const $ = (id) => document.getElementById(id);

  // ---------- canvas ----------
  let cv, cx, dpr = 1, cw = 0, ch = 0, sc = 1, ox = 0, oy = 0, safeT = 0, safeB = 0;
  const view = { x: 0, y: 0, w: W, h: H };
  function resize() {
    cw = window.innerWidth; ch = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    sc = Math.min(cw / W, ch / H);
    ox = (cw - W * sc) / 2; oy = (ch - H * sc) / 2;
    view.x = -ox / sc; view.y = -oy / sc; view.w = cw / sc; view.h = ch / sc;
    const probe = getComputedStyle($('safe'));
    safeT = (parseFloat(probe.paddingTop) || 0) / sc;
    safeB = (parseFloat(probe.paddingBottom) || 0) / sc;
  }

  // ---------- state ----------
  const S = {
    phase: 'boot', t: 0, mode: 'shift', score: 0, lives: 4, maxLives: 4, speed: 1, level: 1,
    bag: [], last: null, run: null, prev: null, between: null, music: null, paused: false,
    practiceId: null, newFound: 0, tier: 0, bossSeed: 0, lastStraw: null, force: {}, shown: { score: 0, lives: 4 }
  };
  let rt = 0; // real clock (seconds)

  function diffFor(score) {
    if (S.force.lvl || S.force.spd) return { level: S.force.lvl || 1, speed: S.force.spd || 1 };
    if (S.mode === 'practice') {
      const level = Math.min(3, 1 + Math.floor(score / 5));
      return { level, tier: level - 1, speed: Math.min(2, 1 + 0.09 * (score % 5) + (level - 1) * 0.1) };
    }
    // a promotion at 12 jobs, then every 14 after that; each one starts a little faster
    const tier = score < 12 ? 0 : 1 + Math.floor((score - 12) / 14);
    const level = Math.min(3, 1 + tier);
    const base = tier === 0 ? 0 : 12 + (tier - 1) * 14;
    const steps = Math.floor((score - base) / 4);
    return { level, tier, speed: Math.min(2.3, 1 + tier * 0.12 + steps * 0.1) };
  }
  // the job before each promotion is a boss job
  function bossDue(score) { return S.mode === 'shift' && !S.force.lvl && (score === 11 || (score >= 25 && (score - 25) % 14 === 0)); }

  function nextSpec() {
    if (S.mode === 'practice') return BY[S.practiceId];
    if (bossDue(S.score)) {
      const bosses = LIST.filter(s => s.boss);
      if (bosses.length) {
        const tier = S.score < 12 ? 0 : 1 + Math.floor((S.score - 12) / 14);
        return bosses[(tier + S.bossSeed) % bosses.length];
      }
    }
    if (!S.bag.length) {
      const ids = shuffle(LIST.filter(s => !s.boss && (s.weight >= 1 || Math.random() < s.weight)).map(s => s.id));
      if (ids[0] === S.last && ids.length > 1) { const t = ids[0]; ids[0] = ids[1]; ids[1] = t; }
      S.bag = ids;
    }
    return BY[S.bag.shift()];
  }

  // ---------- a running microgame ----------
  function makeRun(spec, level, speed, opts) {
    opts = opts || {};
    const run = { spec, fx: [], shake: 0, done: null, doneT: 0, started: false, isNew: false, holds: [], silent: !!opts.silent, lastBeat: -1, err: null };
    const v = opts.view || view;
    const g = run.g = {
      W, H, view: v, level, speed, t: 0, dur: spec.dur, done: null, thumb: !!opts.silent,
      ptr: { x: W / 2, y: H * 0.6, down: false },
      rand, randi, pick, chance, shuffle, clamp, lerp, dist, ease, ink: Ink, C,
      win: () => finish(run, 'win'),
      lose: () => finish(run, 'lose'),
      sfx: (name, delay) => { if (!run.silent) Sfx.play(name, delay); },
      beep: (f, d, o) => { if (!run.silent) Sfx.beep(f, d, o); },
      hiss: (d, o) => { if (!run.silent) Sfx.hiss(d, o); },
      hold: (kind) => {
        const hnd = run.silent ? { set() {}, freq() {}, stop() {} } : Sfx.hold(kind);
        run.holds.push(hnd); return hnd;
      },
      shake: (a) => { run.shake = Math.max(run.shake, a == null ? 12 : a); },
      burst: (x, y, o) => burst(run, x, y, o),
      vibrate: (ms) => { if (!run.silent) Sfx.vibrate(ms); },
      get left() { return g.dur - g.t; }
    };
    try { run.inst = spec.make(g) || {}; } catch (e) { console.error(spec.id, e); run.inst = {}; run.err = e; }
    return run;
  }

  function finish(run, res) {
    if (run.done || run.silent || run !== S.run || S.phase !== 'play') return;
    run.done = res; run.g.done = res; run.doneT = S.t;
    if (S.music) { S.music.stop(0.04); S.music = null; }
    run.holds.forEach(h => h.stop());
    Sfx.play(res === 'win' ? 'good' : 'bad');
    Sfx.vibrate(res === 'win' ? 12 : [25, 40, 25]);
  }

  // ---------- particles ----------
  function burst(run, x, y, o) {
    o = o || {};
    const n = o.n || 12, cols = o.colors || [o.color || C.white];
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + rand(-(o.spread || 0.6), o.spread || 0.6) : rand(Math.PI * 2);
      const sp = (o.speed || 520) * rand(0.35, 1);
      run.fx.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), life: 0, max: (o.life || 0.6) * rand(0.7, 1.2),
        size: (o.size || 12) * rand(0.6, 1.25), color: pick(cols), kind: o.kind || 'dot',
        grav: o.grav == null ? 1300 : o.grav, rot: rand(6.28), vr: rand(-12, 12), drag: o.drag == null ? 0.5 : o.drag
      });
    }
  }
  function stepFx(fx, dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.life += dt;
      if (p.life >= p.max) { fx.splice(i, 1); continue; }
      const dr = Math.pow(p.drag, dt);
      p.vx *= dr; p.vy = p.vy * dr + p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function drawFx(fx) {
    for (const p of fx) {
      const k = 1 - p.life / p.max;
      if (p.kind === 'dot') Ink.circle(p.x, p.y, p.size * (0.4 + 0.6 * k), p.color, { lw: 3, still: true });
      else if (p.kind === 'puff') Ink.circle(p.x, p.y, p.size * (1.7 - k * 0.7), p.color, { lw: 4, alpha: Math.min(1, k * 1.5) });
      else if (p.kind === 'star') Ink.star(p.x, p.y, p.size * (0.4 + 0.6 * k), p.color, { lw: 3, rot: p.rot, still: true });
      else if (p.kind === 'confetti') {
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, Math.cos(p.rot * 1.7));
        cx.fillStyle = p.color; cx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        cx.restore();
      } else if (p.kind === 'drop') {
        const a = Math.atan2(p.vy, p.vx);
        Ink.ellipse(p.x, p.y, p.size * 1.4, p.size * 0.7, p.color, { lw: 3, rot: a, still: true });
      } else if (p.kind === 'shard') {
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot);
        Ink.poly([-p.size, -p.size * 0.5, p.size, -p.size * 0.2, 0, p.size * 0.8], p.color, { lw: 3, still: true });
        cx.restore();
      }
    }
  }

  // ---------- flow ----------
  const ZOOM = 0.34, OUT = 0.32;

  function startShift(mode, practiceId) {
    Sfx.unlock();
    S.mode = mode || 'shift';
    S.practiceId = practiceId || null;
    S.maxLives = S.mode === 'practice' ? 3 : 4;
    S.score = 0; S.lives = S.maxLives; S.bag = []; S.last = null; S.newFound = 0; S.lastStraw = null; S.prev = null;
    const d = diffFor(0); S.level = d.level; S.speed = d.speed; S.tier = 0; S.bossSeed = randi(0, 9);
    S.shown.score = 0; S.shown.lives = S.maxLives;
    // a very first shift opens with an easy, obvious job
    if (S.mode === 'shift' && !save.shifts) {
      const easy = ['swat', 'pump', 'feed', 'pop'].filter(id => BY[id]);
      if (easy.length) S.bag = [pick(easy)];
    }
    showScreen(null);
    startBetween(true);
  }

  function startBetween(first, result) {
    const d = diffFor(S.score);
    const final = S.lives <= 0;
    let banner = null;
    if (!first && !final) {
      if (bossDue(S.score)) banner = 'boss';
      else if (d.tier > S.tier) banner = 'promoted';
      else if (d.speed > S.speed + 0.001) banner = 'faster';
    }
    S.level = d.level; S.speed = d.speed; S.tier = d.tier || 0;
    const bpm = BPM * S.speed, beat = 60 / bpm;
    const beats = first ? 4 : final ? 6 : banner ? 10 : 6;
    S.between = { beat, beats, first, final, banner, result, fired: {} };
    S.phase = 'between'; S.t = 0;
    if (first) { Sfx.jingle('start', bpm); Sfx.jingle('ready', bpm, 2 * beat); }
    else if (final) { Sfx.jingle('lose', bpm); Sfx.jingle('over', bpm, 2.6 * beat); }
    else {
      Sfx.jingle(result === 'win' ? 'win' : 'lose', bpm);
      if (banner) Sfx.jingle(banner === 'boss' ? 'harder' : 'faster', bpm, 4 * beat);
      Sfx.jingle('ready', bpm, (beats - 2) * beat);
    }
    setPauseBtn(true);
  }

  function updateBetween() {
    const B = S.between, bt = S.t / B.beat;
    if (!B.first && !B.fired.apply && bt >= 0.5) {
      B.fired.apply = true;
      if (B.result === 'win') { S.shown.score = S.score; B.popT = S.t; Sfx.play('coin'); }
      else { S.shown.lives = S.lives; B.breakT = S.t; Sfx.play('crack'); }
    }
    if (B.banner && !B.fired.banner && bt >= 4) { B.fired.banner = true; B.bannerT = S.t; }
    if (B.final && !B.fired.stamp && bt >= 2.6) { B.fired.stamp = true; B.stampT = S.t; Sfx.play('stamp'); Sfx.vibrate(40); }
    if (bt >= B.beats) {
      if (B.final) return gameOver();
      startPlay(nextSpec());
    }
  }

  function startPlay(spec) {
    const run = makeRun(spec, S.level, S.speed);
    run.isNew = !save.seen[spec.id];
    if (run.isNew) { save.seen[spec.id] = 1; S.newFound++; store(); }
    S.run = run; S.prev = null; S.phase = 'play'; S.t = 0; S.last = spec.id;
    Sfx.play('whoosh');
  }

  function updatePlay(dt) {
    const run = S.run, g = run.g;
    if (S.t < ZOOM) return;
    if (!run.started) {
      run.started = true;
      S.music = Sfx.groove(BPM * g.speed, { groove: spec_groove(run.spec) });
    }
    const gdt = dt * g.speed;
    if (!run.done) {
      g.t += gdt;
      const beat = Math.floor(g.t / 0.5), left = Math.ceil((g.dur - g.t) / 0.5);
      if (beat !== run.lastBeat) { run.lastBeat = beat; if (left <= 3 && left > 0) Sfx.play('tock'); }
      if (g.t >= g.dur) { g.t = g.dur; finish(run, run.spec.mode === 'survive' ? 'win' : 'lose'); }
    }
    try { if (run.inst.update) run.inst.update(gdt); } catch (e) { console.error(run.spec.id, e); if (!run.done) finish(run, 'win'); }
    stepFx(run.fx, gdt);
    run.shake *= Math.pow(0.0005, dt);
    if (run.done && S.t - run.doneT > 0.8) endPlay();
  }
  function spec_groove(spec) { return spec.groove != null ? spec.groove : (spec.id.charCodeAt(0) + spec.id.length) % 5; }

  function endPlay() {
    const run = S.run, res = run.done, id = run.spec.id;
    run.holds.forEach(h => h.stop());
    const st = save.stats[id] || (save.stats[id] = { p: 0, w: 0, b: 0 });
    st.p++; if (res === 'win') st.w++;
    if (res === 'win') S.score++; else { S.lives--; S.lastStraw = run.spec; }
    store();
    S.prev = run; S.run = null;
    startBetween(false, res);
  }

  function gameOver() {
    S.phase = 'over'; S.t = 0;
    setPauseBtn(false);
    let isBest = false;
    if (S.mode === 'shift') {
      save.shifts++;
      if (S.score > save.best) { save.best = S.score; isBest = S.score > 0; }
    } else {
      const st = save.stats[S.practiceId] || (save.stats[S.practiceId] = { p: 0, w: 0, b: 0 });
      if (S.score > (st.b || 0)) { st.b = S.score; isBest = S.score > 0; }
    }
    store();
    const p = S.mode === 'practice';
    $('overNum').textContent = S.score;
    $('overLabel').textContent = p ? (S.score === 1 ? 'in a row' : 'in a row') : (S.score === 1 ? 'job done' : 'jobs done');
    const best = p ? (save.stats[S.practiceId].b || 0) : save.best;
    $('overBest').textContent = isBest ? 'New best' : 'Best ' + best;
    $('overBest').classList.toggle('new', isBest);
    $('overStraw').textContent = S.lastStraw ? cap(S.lastStraw.verb) : '';
    $('overStrawRow').style.display = S.lastStraw && !p ? '' : 'none';
    $('overNew').textContent = S.newFound ? (S.newFound === 1 ? '1 new job found' : S.newFound + ' new jobs found') : '';
    $('overNew').style.display = S.newFound && !p ? '' : 'none';
    $('overMenu').textContent = p ? 'JOBS' : 'MENU';
    S.overBest = isBest; S.confetti = [];
    if (isBest) { Sfx.play('sparkle', 0.3); }
    showScreen('over');
  }

  function quit() {
    if (S.music) { S.music.stop(); S.music = null; }
    if (S.run) S.run.holds.forEach(h => h.stop());
    S.run = null; S.prev = null;
    setPaused(false);
    const back = S.mode === 'practice' ? 'jobs' : 'menu';
    toMenu(back);
  }

  // ---------- input ----------
  let activeId = null;
  function toStage(e) { return { x: (e.clientX - ox) / sc, y: (e.clientY - oy) / sc }; }
  function canPlay() { const r = S.run; return S.phase === 'play' && r && !S.paused && S.t >= ZOOM && !r.done; }
  function onDown(e) {
    Sfx.unlock();
    if (S.paused) return;
    const p = toStage(e);
    if (S.phase === 'menu' && mascotHit && dist(p.x, p.y, mascotHit.x, mascotHit.y) < mascotHit.r + 30 && rt - pokeT > 0.5) {
      pokeT = rt; Sfx.play('boing'); Sfx.vibrate(10);
    }
    if (activeId == null) activeId = e.pointerId;
    const r = S.run;
    if (r) { r.g.ptr.x = p.x; r.g.ptr.y = p.y; r.g.ptr.down = true; }
    if (canPlay() && r.inst.down) { try { r.inst.down(p.x, p.y, e.pointerId); } catch (err) { console.error(err); } }
    e.preventDefault();
  }
  function onMove(e) {
    if (e.pointerId !== activeId && activeId != null) return;
    const p = toStage(e), r = S.run;
    if (r) { r.g.ptr.x = p.x; r.g.ptr.y = p.y; }
    if (canPlay() && r.inst.move) { try { r.inst.move(p.x, p.y); } catch (err) { console.error(err); } }
  }
  function onUp(e) {
    const p = toStage(e), r = S.run;
    if (e.pointerId === activeId) activeId = null;
    if (r) { r.g.ptr.down = false; }
    if (canPlay() && r.inst.up) { try { r.inst.up(p.x, p.y, e.pointerId); } catch (err) { console.error(err); } }
  }
  const keysDown = {};
  function onKey(e, down) {
    if (e.code === 'Escape' && down) { if (S.phase === 'play' || S.phase === 'between') setPaused(!S.paused); return; }
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    if (S.phase !== 'play' && S.phase !== 'between') return;
    e.preventDefault();
    if (down && keysDown[e.code]) return; // ignore auto repeat
    keysDown[e.code] = down;
    const r = S.run;
    if (!r) return;
    const x = r.g.ptr.x, y = r.g.ptr.y;
    r.g.ptr.down = down;
    if (!canPlay()) return;
    try {
      if (down && r.inst.down) r.inst.down(x, y, 'key');
      if (!down && r.inst.up) r.inst.up(x, y, 'key');
    } catch (err) { console.error(err); }
  }

  // ---------- drawing: shared pieces ----------
  function stripes(col, t, ang) {
    const c = cx;
    c.fillStyle = col; c.fillRect(view.x - 10, view.y - 10, view.w + 20, view.h + 20);
    c.save();
    c.beginPath(); c.rect(view.x, view.y, view.w, view.h); c.clip();
    c.translate(W / 2, H / 2); c.rotate(ang == null ? -0.5 : ang);
    c.fillStyle = 'rgba(30,26,36,.07)';
    const R = Math.hypot(view.w, view.h) * 0.6 + 200, off = (t * 40) % 120;
    for (let x = -R - 120 + off; x < R; x += 120) c.fillRect(x, -R, 56, R * 2);
    c.restore();
  }

  // The mascot: a yellow temp in a tie. y is the feet line.
  function drawTemp(x, y, s, mood, bt, o) {
    o = o || {};
    const c = cx;
    const ph = ((bt % 1) + 1) % 1;
    let hop = 0, sq = 0;
    if (mood === 'happy') { hop = Math.sin(ph * Math.PI) * 46; sq = ph < 0.12 ? (0.12 - ph) * 1.1 : -Math.sin(ph * Math.PI) * 0.05; }
    else if (mood === 'sad') { sq = Math.max(0, 1 - ph * 3) * 0.05; }
    else { sq = Math.max(0, 1 - ph * 4) * 0.09; hop = Math.max(0, Math.sin((ph - 0.15) * Math.PI / 0.85)) * 10; }
    Ink.shadow(x, y - 2, 100 * s * (1 - hop / 200), 0.2);
    c.save();
    c.translate(x, y - hop * s);
    c.scale(s * (1 + sq), s * (1 - sq));
    const col = o.color || C.yellow;
    // feet
    Ink.ellipse(-36, -10, 30, 15, C.ink, { lw: 0 });
    Ink.ellipse(36, -10, 30, 15, C.ink, { lw: 0 });
    // arms (behind for sad, up for happy)
    const armY = -118;
    let hl, hr;
    if (mood === 'happy') { hl = [-150, -230 + Math.sin(ph * 6.28) * 10]; hr = [150, -230 - Math.sin(ph * 6.28) * 10]; }
    else if (mood === 'sad') { hl = [-118, -40]; hr = [118, -40]; }
    else if (mood === 'ready') { hl = [-140, -150]; hr = [140, -150]; }
    else { hl = [-138, -70 + Math.sin(bt * 3.14) * 8]; hr = [138, -70 - Math.sin(bt * 3.14) * 8]; }
    Ink.path([-82, armY, (hl[0] - 82) / 2 - 10, (hl[1] + armY) / 2 + 6, hl[0], hl[1]], { lw: 12 });
    Ink.path([82, armY, (hr[0] + 82) / 2 + 10, (hr[1] + armY) / 2 + 6, hr[0], hr[1]], { lw: 12 });
    Ink.circle(hl[0], hl[1], 15, C.white, { lw: 6 });
    Ink.circle(hr[0], hr[1], 15, C.white, { lw: 6 });
    // body
    Ink.ellipse(0, -128, 96, 116, col, { lw: 9 });
    Ink.gloss(0, -128, 100, 0.45);
    // hair tuft
    Ink.path([-4, -240, 6, -268, -14, -282], { lw: 8 });
    // collar and tie
    Ink.poly([-44, -74, -4, -66, -24, -46], C.white, { lw: 5 });
    Ink.poly([44, -74, 4, -66, 24, -46], C.white, { lw: 5 });
    Ink.poly([-11, -68, 11, -68, 18, -22, 0, -4, -18, -22], C.red, { lw: 5 });
    // face
    const lx = o.lookX != null ? o.lookX : Math.sin(bt * 0.7) * 8, ly = o.lookY != null ? o.lookY : 4;
    if (mood === 'dead') { Ink.deadEye(-34, -162, 24); Ink.deadEye(34, -162, 24); }
    else if (mood === 'happy' && o.squint) { Ink.happyEye(-34, -162, 24); Ink.happyEye(34, -162, 24); }
    else { Ink.eye(-34, -162, 25, lx, ly, { dir: true }); Ink.eye(34, -162, 25, lx, ly, { dir: true }); }
    c.save(); c.globalAlpha = 0.45;
    Ink.ellipse(-64, -118, 16, 10, C.pink, { lw: 0 }); Ink.ellipse(64, -118, 16, 10, C.pink, { lw: 0 });
    c.restore();
    if (mood === 'happy') {
      Ink.poly([-26, -122, 26, -122, 20, -100, 0, -92, -20, -100], '#7a1f2b', { lw: 5, smooth: true });
    } else if (mood === 'sad' || mood === 'dead') {
      Ink.path([-24, -104, -12, -114, 0, -106, 12, -114, 24, -104], { lw: 6 });
      if (mood === 'sad') Ink.poly([86, -230, 100, -200, 92, -188, 78, -196], C.sky, { lw: 4, smooth: true });
    } else if (mood === 'ready') {
      Ink.circle(0, -108, 11, '#7a1f2b', { lw: 5 });
    } else {
      Ink.arc(0, -126, 22, 0.25 * Math.PI, 0.75 * Math.PI, { lw: 6 });
    }
    c.restore();
  }

  function drawMug(x, y, idx, state, k, t) {
    const c = cx;
    const cols = [C.red, C.sky, C.green, C.pink, C.orange];
    const col = cols[idx % cols.length];
    if (state === 'full') {
      // steam
      for (let i = 0; i < 2; i++) {
        const sx = x - 12 + i * 24, ph = t * 2 + i * 1.7;
        const pts = [];
        for (let j = 0; j <= 4; j++) pts.push(sx + Math.sin(ph + j * 1.3) * 7, y - 54 - j * 11);
        Ink.path(pts, { lw: 5, color: 'rgba(255,255,255,.75)', still: true });
      }
      Ink.arc(x + 36, y + 2, 20, -1.35, 1.35, { lw: 11 });
      Ink.rect(x - 38, y - 42, 76, 86, C.white, { r: 14, lw: 7 });
      cx.save(); cx.beginPath(); cx.rect(x - 34, y - 2, 68, 18); cx.fillStyle = col; cx.fill(); cx.restore();
      Ink.ellipse(x, y - 40, 32, 7, C.brown, { lw: 4 });
    } else {
      // broken: two halves drift apart
      const e = state === 'breaking' ? ease.out(clamp(k, 0, 1)) : 1;
      const a = 0.5 + 0.5 * (1 - e);
      c.save(); c.globalAlpha *= state === 'breaking' ? 1 - e * 0.45 : 0.55;
      c.save(); c.translate(x - 8 - e * 16, y + e * 18); c.rotate(-e * 0.35);
      Ink.poly([-30, -42, 6, -42, -4, -16, 8, 6, -2, 44, -30, 44], C.white, { lw: 6 });
      c.restore();
      c.save(); c.translate(x + 10 + e * 18, y + e * 24); c.rotate(e * 0.4);
      Ink.poly([-6, -42, 30, -42, 30, 44, -10, 44, 0, 6, -12, -16], C.white, { lw: 6 });
      c.restore();
      c.restore();
      void a;
    }
  }

  function drawBanner(text, col, k) {
    const c = cx, e = ease.back(clamp(k, 0, 1));
    const s = lerp(2.6, 1, e) * 0.86;
    c.save();
    c.translate(W / 2, H * 0.44); c.rotate(-0.07); c.scale(s, s);
    c.globalAlpha = clamp(k * 3, 0, 1);
    Ink.poly([-330, -40, -390, -60, -360, 0, -390, 60, -300, 50], Ink.shade(col, -0.25), { lw: 8 });
    Ink.poly([330, -40, 390, -60, 360, 0, 390, 60, 300, 50], Ink.shade(col, -0.25), { lw: 8 });
    Ink.rect(-320, -82, 640, 164, col, { r: 16, lw: 10, shade: [0, 12] });
    const ts = Math.min(118, 118 * 560 / Ink.measure(text, 118));
    Ink.text(text, 0, 6, ts, C.white, { lw: ts * 0.15 });
    c.restore();
  }

  function drawStamp(text, k, y) {
    const c = cx, e = clamp(k, 0, 1);
    const s = lerp(3, 1, ease.out(e));
    c.save();
    c.translate(W / 2, y); c.rotate(-0.12); c.scale(s, s);
    c.globalAlpha = clamp(e * 4, 0, 1) * 0.95;
    const red = '#e0262b';
    Ink.rect(-280, -100, 560, 200, null, { r: 20, lw: 16, stroke: red });
    Ink.rect(-258, -78, 516, 156, null, { r: 12, lw: 6, stroke: red });
    Ink.text(text, 0, 8, 150, red, { lw: 0, shade: false });
    c.restore();
  }

  // ---------- drawing: interstitial ----------
  const LEVEL_BG = [C.sky, C.grape, C.red];
  function drawBetween(tOverride) {
    const B = S.between;
    const t = tOverride != null ? tOverride : S.t;
    const bt = t / B.beat;
    const bg = S.mode === 'practice' ? C.green : LEVEL_BG[S.level - 1];
    stripes(bg, rt * S.speed, -0.5);
    // lives
    const n = S.maxLives, gap = 128, y0 = view.y + safeT + 150 > 170 ? Math.max(170, view.y + safeT + 120) : 170;
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * gap;
      const lost = i >= S.shown.lives;
      const breaking = lost && i === S.shown.lives && B.breakT != null && S.t - B.breakT < 0.6;
      const k = breaking ? (S.t - B.breakT) / 0.4 : 1;
      const bob = Math.max(0, 1 - ((bt + i * 0.25) % 1) * 4) * 8;
      drawMug(x, y0 - bob, i, lost ? (breaking ? 'breaking' : 'broken') : 'full', k, rt + i);
    }
    // score
    const pulse = Math.max(0, 1 - (bt % 1) * 3.5);
    let s = 1 + pulse * 0.06;
    if (B.popT != null) { const k = (S.t - B.popT) / 0.35; if (k < 1) s += (1 - ease.out(k)) * 0.5; }
    const ny = H * 0.44;
    if (S.mode === 'practice') {
      Ink.text(cap(BY[S.practiceId].verb), W / 2, ny - 220, 64, C.white, { lw: 12 });
    }
    const dim = B.final && B.stampT != null ? 1 - 0.7 * clamp((S.t - B.stampT) / 0.2, 0, 1) : 1;
    Ink.text(String(S.shown.score), W / 2, ny, 300, C.white, { lw: 30, scale: s, shadeY: 22, alpha: dim });
    // banner
    if (B.banner && B.bannerT != null) {
      const k = (S.t - B.bannerT) / 0.3, endK = (bt - 8.2) / 0.6;
      if (endK < 1) {
        cx.save(); if (endK > 0) cx.globalAlpha = 1 - endK;
        const BN = { boss: ['BOSS JOB', C.red], promoted: ['PROMOTED', C.green], faster: ['FASTER', C.orange] }[B.banner];
        drawBanner(BN[0], BN[1], k);
        cx.restore();
        if (!B.fired.bslam && k >= 0.7) { B.fired.bslam = true; Sfx.play('slam'); }
      }
    }
    // mascot
    let mood = 'neutral';
    if (B.first) mood = bt > B.beats - 2 ? 'ready' : 'happy';
    else if (B.final) mood = bt > 2.6 ? 'dead' : 'sad';
    else if (bt > B.beats - 2) mood = 'ready';
    else if (B.banner === 'boss' && bt >= 4) mood = 'sad';
    else mood = B.result === 'win' ? 'happy' : 'sad';
    const my = Math.min(view.y + view.h - safeB - 70, H * 0.86);
    drawTemp(W / 2, my, 1.05, mood, bt, { squint: B.result === 'win' && bt < 2 });
    if (B.final && B.stampT != null) drawStamp('FIRED', (S.t - B.stampT) / 0.22, H * 0.44);
  }

  // ---------- drawing: game window, command, timer ----------
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function drawGame(run) {
    const c = cx;
    c.save();
    if (run.shake > 0.6) c.translate(rand(-1, 1) * run.shake, rand(-1, 1) * run.shake);
    c.fillStyle = run.spec.bg; c.fillRect(view.x - 60, view.y - 60, view.w + 120, view.h + 120);
    try { if (run.inst.draw) run.inst.draw(c); } catch (e) { if (!run.err) { console.error(run.spec.id, e); run.err = e; } }
    drawFx(run.fx);
    c.restore();
  }
  function drawWindow(run, k, out) {
    const c = cx;
    const e = out ? ease.inOut(clamp(k, 0, 1)) : ease.out(clamp(k, 0, 1));
    const cw0 = 330, ch0 = cw0 * H / W;
    const cxx = W / 2, cyy = H * 0.5;
    const x = lerp(cxx - cw0 / 2, view.x, e), y = lerp(cyy - ch0 / 2, view.y, e);
    const w = lerp(cw0, view.w, e), h = lerp(ch0, view.h, e);
    const s = lerp(cw0 / W, 1, e), r = lerp(36, 0, e);
    const rot = out ? (1 - e) * 0.12 : (1 - e) * -0.08;
    c.save();
    c.translate(W / 2, H / 2); c.rotate(rot); c.translate(-W / 2, -H / 2);
    if (out) c.globalAlpha = clamp(e * 3, 0, 1);
    c.save();
    roundRect(c, x, y, w, h, r); c.clip();
    c.translate(W / 2, H / 2 + (cyy - H / 2) * (1 - e)); c.scale(s, s); c.translate(-W / 2, -H / 2);
    drawGame(run);
    c.restore();
    if (e < 0.995) Ink.rect(x, y, w, h, null, { r, lw: 12 * (1 - e) + 2 });
    c.restore();
  }

  const HINTS = { tap: 'TAP', drag: 'DRAG', hold: 'HOLD', mash: 'MASH', swipe: 'SWIPE', spin: 'SPIN', wait: 'WAIT', flick: 'FLICK' };
  function drawCommand(run) {
    const g = run.g;
    const tt = S.t < ZOOM ? 0 : g.t;
    const SHOW = 0.95;
    if (tt > SHOW + 0.25) return;
    const c = cx;
    const a = clamp(S.t / 0.2, 0, 1);
    let s = lerp(2.4, 1, ease.back(a)), al = clamp(a * 3, 0, 1);
    if (tt > SHOW) { const k = (tt - SHOW) / 0.25; s *= 1 + ease.in(k) * 0.5; al *= 1 - k; }
    const verb = run.spec.verb.toUpperCase();
    const base = 150, wv = Ink.measure(verb, base);
    const size = Math.min(170, base * 620 / wv);
    const y = H * 0.4;
    c.save(); c.globalAlpha = al;
    Ink.text(verb, W / 2, y, size, C.white, { lw: size * 0.2, scale: s, rot: -0.04, shadeY: size * 0.1 });
    // hint pill
    const hint = HINTS[run.spec.hint] || run.spec.hint.toUpperCase();
    const hs = 34, hw = Ink.measure(hint, hs, 'ui') + 56;
    const hy = y + size * 0.62 + 30;
    c.translate(W / 2, hy); c.scale(clamp(s, 0.6, 1.4), clamp(s, 0.6, 1.4));
    Ink.rect(-hw / 2, -32, hw, 64, C.ink, { r: 32, lw: 5, stroke: C.white });
    cx.font = '800 ' + hs + 'px ' + Ink.UI; cx.fillStyle = C.white; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(hint, 0, 2);
    c.restore();
    if (run.isNew) {
      c.save(); c.globalAlpha = al;
      const bx = W / 2 + Math.min(wv * size / base, 620) / 2 - 10, by = y - size * 0.62;
      c.translate(bx, by); c.rotate(0.2 + Math.sin(rt * 6) * 0.08); c.scale(s, s);
      Ink.star(0, 0, 62, C.yellow, { lw: 6, points: 10, inner: 0.72 });
      Ink.text('NEW', 0, 3, 30, C.ink, { lw: 0, shade: false, font: 'ui', weight: '800' });
      c.restore();
    }
  }

  function timerY() { return Math.min(view.y + view.h - safeB - 46, H + 200); }
  function drawTimer(run) {
    const g = run.g;
    const frac = clamp(1 - g.t / g.dur, 0, 1);
    const y = timerY(), w = 470, x = W / 2 - w / 2, h = 30;
    const late = !run.done && g.dur - g.t < 1.5;
    Ink.rect(x, y - h / 2, w, h, 'rgba(30,26,36,.32)', { r: 15, lw: 0, still: true });
    const fw = Math.max(h, w * frac);
    const col = run.done ? C.white : late && Math.floor(rt * 10) % 2 ? C.red : C.white;
    Ink.rect(x, y - h / 2, fw, h, col, { r: 15, lw: 5 });
    if (!run.done) {
      const sx = x + fw - 6;
      Ink.star(sx, y, 26 + Math.sin(rt * 40) * 4, rt * 20 % 2 < 1 ? C.yellow : C.orange, { lw: 4, rot: rt * 9, points: 6, inner: 0.5 });
    }
  }
  function drawResult(run) {
    const k = clamp((S.t - run.doneT) / 0.2, 0, 1);
    const s = lerp(2, 1, ease.back(k));
    const c = cx;
    c.save();
    c.translate(W / 2, Math.max(190, view.y + safeT + 150)); c.scale(s, s); c.rotate(-0.1);
    c.globalAlpha = clamp(k * 3, 0, 1);
    const win = run.done === 'win';
    Ink.circle(0, 0, 82, win ? C.green : C.red, { lw: 9, shade: [0, 10] });
    if (win) {
      Ink.path([-38, 2, -10, 30, 40, -28], { lw: 30, color: C.ink });
      Ink.path([-38, 2, -10, 30, 40, -28], { lw: 15, color: C.white, still: true });
    } else {
      Ink.line(-30, -30, 30, 30, { lw: 30 }); Ink.line(30, -30, -30, 30, { lw: 30 });
      Ink.line(-30, -30, 30, 30, { lw: 15, color: C.white }); Ink.line(30, -30, -30, 30, { lw: 15, color: C.white });
    }
    c.restore();
  }

  // ---------- drawing: title ----------
  let thumbs = {};
  function drawTitle() {
    const c = cx;
    const bt = rt * 110 / 60;
    stripes(C.sky, rt, -0.5);
    // conveyor of jobs
    const cardW = 150, cardH = 200, gap = 26, step = cardW + gap;
    const ids = LIST.map(s => s.id);
    const r0 = view.y + safeT + 150;
    const rows = [{ y: r0, dir: -1, ang: -0.1, off: 0 }, { y: r0 + 230, dir: 1, ang: -0.1, off: 7 }];
    if (view.h < 1700) rows.pop();
    for (const row of rows) {
      c.save();
      c.translate(W / 2, row.y); c.rotate(row.ang);
      const span = Math.ceil((view.w + 600) / step) + 1;
      const shift = ((rt * 38 * row.dir) % step + step) % step;
      for (let i = -Math.ceil(span / 2); i <= Math.ceil(span / 2); i++) {
        const idx = ((i + row.off + Math.floor(rt * 38 * row.dir / step) * -1) % ids.length + ids.length) % ids.length;
        const x = i * step + shift - step;
        const id = ids[idx];
        c.save(); c.translate(x, 0); c.rotate(Math.sin(i * 1.7) * 0.05);
        const seen = save.seen[id];
        Ink.rect(-cardW / 2, -cardH / 2, cardW, cardH, seen ? C.white : C.dark, { r: 16, lw: 7, shade: [0, 8] });
        if (seen && thumbs[id]) {
          c.save(); roundRect(c, -cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 10); c.clip();
          c.drawImage(thumbs[id], -cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16);
          c.restore();
        } else {
          Ink.text('?', 0, 6, 90, C.grey, { lw: 0, shade: false });
        }
        c.restore();
      }
      c.restore();
    }
    // title and mascot share the room between the cards and the buttons
    const menuTop = menuTopY();
    const top = rows[rows.length - 1].y + 150;
    const room = menuTop - top;
    const ms = clamp(room / 900, 0.5, 0.92);
    const mascotH = 300 * ms;
    const titleH = 360;
    const ts = clamp((room - mascotH - 60) / titleH, 0.6, 1.1);
    const ty = top + (room - mascotH - titleH * ts) * 0.42 + 90 * ts;
    const words = ['ODD', 'JOBS'];
    const cols = [C.yellow, C.white];
    words.forEach((wd, wi) => {
      const size = 196 * ts, y = ty + wi * 178 * ts;
      let total = 0; const ws = [];
      for (const ch of wd) { const w = Ink.measure(ch, size); ws.push(w); total += w - 6 * ts; }
      let x = W / 2 - total / 2;
      for (let i = 0; i < wd.length; i++) {
        const ph = (bt + i * 0.18 + wi * 0.5) % 1;
        const hop = Math.max(0, Math.sin(ph * Math.PI)) * 16 * ts;
        Ink.text(wd[i], x + ws[i] / 2, y - hop, size, cols[wi], { lw: 26 * ts, rot: (i % 2 ? 0.05 : -0.05) + wi * 0.02 - 0.04, shadeY: 18 * ts });
        x += ws[i] - 6 * ts;
      }
    });
    const poked = rt - pokeT < 0.7;
    mascotHit = { x: W / 2, y: menuTop - 24 - 130 * ms, r: 130 * ms };
    drawTemp(W / 2, menuTop - 24, ms, poked ? 'happy' : 'neutral', poked ? (rt - pokeT) * 2.2 : bt, { squint: poked, lookX: Math.sin(rt * 0.9) * 10, lookY: Math.cos(rt * 1.3) * 6 });
  }
  let menuH = 0, pokeT = -9, mascotHit = null;
  function menuTopY() {
    const el = document.querySelector('.menu-bottom');
    const h = el && el.offsetHeight ? el.offsetHeight : menuH;
    if (h) menuH = h;
    return view.y + view.h - (menuH || 260) / sc;
  }

  // ---------- thumbnails ----------
  const THUMB_VIEW = { x: 0, y: 0, w: W, h: H };
  function makeThumb(spec, pw, ph) {
    const cnv = document.createElement('canvas');
    cnv.width = pw; cnv.height = ph;
    const c2 = cnv.getContext('2d');
    const prevC = cx;
    try {
      const run = makeRun(spec, 1, 1, { silent: true, view: THUMB_VIEW });
      const steps = Math.round((spec.thumbT != null ? spec.thumbT : 1.1) * 30);
      for (let i = 0; i < steps; i++) { run.g.t += 1 / 30; if (run.inst.update) run.inst.update(1 / 30); }
      run.fx.length = 0;
      cx = c2;
      Ink.freeze(true); Ink.begin(c2, 0);
      // crop the middle 720 x 960 of the stage
      const s = pw / W;
      c2.setTransform(s, 0, 0, s, 0, -160 * s);
      c2.fillStyle = spec.bg; c2.fillRect(0, 0, W, H);
      if (run.inst.draw) run.inst.draw(c2);
    } catch (e) { console.error('thumb', spec.id, e); }
    Ink.freeze(false);
    cx = prevC;
    return cnv;
  }
  function buildThumbs() {
    thumbs = {};
    for (const s of LIST) thumbs[s.id] = makeThumb(s, 270, 360);
  }

  // ---------- main loop ----------
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!S.paused) {
      rt += dt; S.t += dt;
      if (S.phase === 'between') updateBetween(dt);
      else if (S.phase === 'play') updatePlay(dt);
      if (S.prev && S.phase === 'between') { stepFx(S.prev.fx, dt * S.prev.g.speed); }
    }
    draw();
  }
  function draw() {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    Ink.begin(cx, rt);
    cx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);
    if (S.phase === 'boot') { cx.fillStyle = C.sky; cx.fillRect(view.x, view.y, view.w, view.h); return; }
    if (S.phase === 'menu' || S.phase === 'jobs') { drawTitle(); return; }
    if (S.phase === 'between') {
      drawBetween();
      if (S.prev && S.t < OUT) drawWindow(S.prev, 1 - S.t / OUT, true);
      return;
    }
    if (S.phase === 'play') {
      const run = S.run;
      if (S.t < ZOOM) {
        drawBetween(S.between.beats * S.between.beat);
        drawWindow(run, S.t / ZOOM, false);
      } else {
        drawGame(run);
        drawTimer(run);
        if (run.done) drawResult(run);
      }
      drawCommand(run);
      return;
    }
    if (S.phase === 'over') drawOver();
  }
  function drawOver() {
    const bg = S.mode === 'practice' ? C.green : LEVEL_BG[S.level - 1];
    stripes(bg, rt * 0.5, -0.5);
    const el = document.querySelector('.over-card');
    const r = el ? el.getBoundingClientRect() : null;
    const cardTop = r && r.height ? (r.top - oy) / sc : H * 0.6;
    const top = view.y + safeT + 40;
    const mid = (top + cardTop) / 2 - 60;
    const k = clamp(S.t / 0.25, 0, 1);
    drawTemp(W / 2, cardTop + 70, 0.95, S.mode === 'practice' ? 'sad' : 'dead', rt * 0.6, { lookX: 0, lookY: -4 });
    const sy = Math.max(top + 140, Math.min(mid, cardTop - 360));
    if (S.mode === 'practice') Ink.text(BY[S.practiceId].verb.toUpperCase(), W / 2, sy, 130, C.white, { lw: 22, rot: -0.05 });
    else drawStamp('FIRED', 1, sy);
    if (S.overBest) {
      const cf = S.confetti;
      if (S.t < 2.5 && cf.length < 90) for (let i = 0; i < 2; i++) cf.push({ x: rand(view.x, view.x + view.w), y: view.y - 20, vx: rand(-60, 60), vy: rand(200, 420), r: rand(6.28), vr: rand(-8, 8), s: rand(14, 24), c: pick([C.yellow, C.red, C.white, C.green, C.pink]) });
      for (const p of cf) {
        p.x += p.vx / 60; p.y += p.vy / 60; p.r += p.vr / 60;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(1, Math.cos(p.r * 1.7));
        cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); cx.restore();
      }
    }

  }

  // ---------- screens (HTML) ----------
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function showScreen(id) {
    ['menu', 'jobs', 'over', 'pause'].forEach(k => $(k).classList.toggle('show', k === id));
  }
  function setPauseBtn(on) { $('pauseBtn').classList.toggle('show', on); }
  function setPaused(p) {
    if (p === S.paused) return;
    S.paused = p;
    if (p) { Sfx.suspend(); $('pause').classList.add('show'); }
    else { Sfx.resume(); $('pause').classList.remove('show'); }
  }
  function toMenu(which) {
    S.phase = 'menu'; S.t = 0;
    setPauseBtn(false);
    refreshMenu();
    if (which === 'jobs') { renderJobs(); showScreen('jobs'); } else showScreen('menu');
  }
  function seenCount() { return LIST.filter(s => save.seen[s.id]).length; }
  function refreshMenu() {
    $('jobsCount').textContent = seenCount() + '/' + LIST.length;
    $('bestLine').textContent = save.best ? 'Best shift ' + save.best + (save.best === 1 ? ' job' : ' jobs') : 'Every job takes about four seconds';
    $('sound').classList.toggle('off', save.muted);
  }
  function renderJobs() {
    const grid = $('jobGrid');
    grid.innerHTML = '';
    $('jobsHead').textContent = seenCount() + ' of ' + LIST.length + ' found';
    LIST.forEach((s, i) => {
      const seen = !!save.seen[s.id];
      const b = document.createElement('button');
      b.className = 'job' + (seen ? '' : ' locked') + (s.boss ? ' boss' : '');
      b.style.setProperty('--tilt', ((Ink.hash(i * 31 + 7)) * 4).toFixed(2) + 'deg');
      if (seen) {
        const t = thumbs[s.id];
        const cv2 = document.createElement('canvas');
        cv2.width = t.width; cv2.height = t.height;
        cv2.getContext('2d').drawImage(t, 0, 0);
        b.appendChild(cv2);
        const st = save.stats[s.id] || { p: 0, w: 0, b: 0 };
        const lab = document.createElement('div'); lab.className = 'jl'; lab.textContent = s.verb.toUpperCase(); b.appendChild(lab);
        const meta = document.createElement('div'); meta.className = 'jm';
        meta.textContent = st.b ? 'Best ' + st.b + ' in a row' : st.p ? st.w + ' of ' + st.p + ' done' : 'Not tried';
        b.appendChild(meta);
        b.addEventListener('click', () => { Sfx.unlock(); Sfx.play('tap'); startShift('practice', s.id); });
      } else {
        const q = document.createElement('div'); q.className = 'q'; q.textContent = s.boss ? '!' : '?'; b.appendChild(q);
        const lab = document.createElement('div'); lab.className = 'jl'; lab.textContent = '???'; b.appendChild(lab);
        const meta = document.createElement('div'); meta.className = 'jm'; meta.textContent = s.boss ? 'A boss job' : 'Find it on a shift'; b.appendChild(meta);
        b.disabled = true;
      }
      grid.appendChild(b);
    });
  }

  // ---------- boot ----------
  function boot() {
    cv = $('cv'); cx = cv.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 200));
    cv.addEventListener('pointerdown', onDown, { passive: false });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && (S.phase === 'play' || S.phase === 'between')) setPaused(true);
    });
    document.addEventListener('gesturestart', (e) => e.preventDefault());

    Sfx.setMuted(!!save.muted);
    $('play').addEventListener('click', () => { Sfx.unlock(); startShift('shift'); });
    $('jobsBtn').addEventListener('click', () => { Sfx.unlock(); Sfx.play('tap'); renderJobs(); showScreen('jobs'); });
    $('jobsBack').addEventListener('click', () => { Sfx.play('tap'); showScreen('menu'); refreshMenu(); });
    $('sound').addEventListener('click', () => {
      Sfx.unlock(); save.muted = !save.muted; Sfx.setMuted(save.muted); store(); refreshMenu(); if (!save.muted) Sfx.play('tap');
    });
    $('overAgain').addEventListener('click', () => { Sfx.unlock(); startShift(S.mode, S.practiceId); });
    $('overMenu').addEventListener('click', () => { Sfx.play('tap'); toMenu(S.mode === 'practice' ? 'jobs' : 'menu'); });
    $('pauseBtn').addEventListener('click', () => setPaused(true));
    $('resume').addEventListener('click', () => { Sfx.unlock(); setPaused(false); });
    $('quit').addEventListener('click', () => quit());

    const fontsReady = document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load('100px Bagel'), document.fonts.load('800 30px Rubik')]).catch(() => {})
      : Promise.resolve();
    Promise.race([fontsReady, new Promise(r => setTimeout(r, 2500))]).then(() => {
      buildThumbs();
      const q = new URLSearchParams(location.search);
      if (q.get('lvl')) S.force.lvl = +q.get('lvl');
      if (q.get('spd')) S.force.spd = +q.get('spd');
      if (q.get('g') && BY[q.get('g')]) { startShift('practice', q.get('g')); }
      else toMenu('menu');
    });
    requestAnimationFrame(frame);

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  return {
    def, boot, W, H, LIST, BY, S, save,
    // test hooks
    debug: {
      start(id, lvl, spd) { S.force = { lvl: lvl || 0, spd: spd || 0 }; startShift('practice', id); },
      skipTo(phase) { if (phase === 'play' && S.phase === 'between') { startPlay(nextSpec()); } },
      run: () => S.run,
      thumbs: () => thumbs,
      makeThumb,
      icon(c2, size) {
        const prevC = cx; cx = c2;
        Ink.freeze(true); Ink.begin(c2, 0);
        c2.setTransform(size / 512, 0, 0, size / 512, 0, 0);
        c2.fillStyle = C.sky; c2.fillRect(0, 0, 512, 512);
        c2.save(); c2.translate(256, 256); c2.rotate(-0.5); c2.fillStyle = 'rgba(30,26,36,.07)';
        for (let x = -600; x < 600; x += 120) c2.fillRect(x, -600, 56, 1200);
        c2.restore();
        drawTemp(256, 640, 2.05, 'neutral', 0.5, { lookX: 0, lookY: 2 });
        Ink.freeze(false); cx = prevC;
      }
    }
  };
})();
