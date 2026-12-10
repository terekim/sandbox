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
  // printing every frame is heavy: on a slow device, print at a lower resolution
  let quality = 1, slowAvg = 16, slowN = 0;
  function governor(dtMs) {
    if (S.phase !== 'play' && S.phase !== 'between' && S.phase !== 'menu') return;
    slowAvg += (Math.min(dtMs, 80) - slowAvg) * 0.05;
    if (slowAvg > 26) slowN++; else slowN = Math.max(0, slowN - 1);
    if (slowN > 45 && quality > 0.5 && Math.min(window.devicePixelRatio || 1, 2) * quality > 1.01) {
      quality *= 0.8; slowN = 0; slowAvg = 16; resize();
    }
  }
  function resize() {
    cw = window.innerWidth; ch = window.innerHeight;
    dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * quality);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    Press.resize(cv.width, cv.height, dpr);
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
    practiceId: null, log: [], crew: [], newFound: 0, tier: 0, bossSeed: 0, lastStraw: null, force: {}, shown: { score: 0, lives: 4 }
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
      // the staff: Cast puppets a job can put on stage (update them in update(dt), draw them in draw)
      cast: Cast,
      speak: (p, o) => {
        o = o || {};
        const v = voice(p.id), n = o.n || 3;
        let d = run.silent ? 0 : Sfx.babble({ n, pitch: v.pitch * (o.pitch || 1), gruff: v.gruff, ask: o.ask, vol: o.vol || 0.3, rate: o.rate || 1 });
        if (!d) d = n * 0.11;
        p.say(d); return d;
      },
      tone: Press.tone,
      shake: (a) => { run.shake = Math.max(run.shake, a == null ? 12 : a); },
      burst: (x, y, o) => burst(run, x, y, o),
      vibrate: (ms) => { if (!run.silent) Sfx.vibrate(ms); },
      get left() { return g.dur - g.t; }
    };
    run.inks = spec.inks || Press.pairFor(spec.id);
    run.seed = randi(1, 9999);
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
    S.shown.score = 0; S.shown.lives = S.maxLives; S.log = []; S.next = null; S.over = null;
    S.crew = shuffle(Cast.ids({ noBoss: true })).slice(0, 2);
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
    S.between = { beat, beats, first, final, banner, result, fired: {}, seed: randi(1, 9999) };
    if (final) S.between.inks = OVER_INKS;
    else { S.next = nextSpec(); S.between.inks = S.next.inks || Press.pairFor(S.next.id); }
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
    const crewSay = (lines) => { const id = pick(S.crew); if (id) B.say = speak(id, typeof lines === 'string' ? lines : pick(lines)); };
    if (B.first && !B.fired.hello && bt >= 0.7) { B.fired.hello = true; crewSay(S.mode === 'practice' ? LINES.practice : LINES.first); }
    if (!B.first && !B.fired.apply && bt >= 0.5) {
      B.fired.apply = true;
      if (B.result === 'win') { B.fromScore = S.shown.score; S.shown.score = S.score; B.popT = S.t; Sfx.play('stamp'); Sfx.play('coin', 0.05); S.crew.forEach(id => pup(id).kick(4)); }
      else { S.shown.lives = S.lives; B.breakT = S.t; Sfx.play('crack', 0.25); }
      if (!B.final) crewSay(B.result === 'win' ? LINES.win : LINES.lose);
    }
    if (B.banner && !B.fired.boss && bt >= 3.3 && B.banner !== 'faster') { B.fired.boss = true; B.bossT = S.t; Sfx.play('whoosh'); }
    if (B.banner && !B.fired.banner && bt >= 4) {
      B.fired.banner = true; B.bannerT = S.t; Sfx.play('stamp'); Sfx.vibrate(30);
      if (B.banner === 'faster') crewSay(LINES.faster); else B.say = speak(Cast.BOSS, LINES[B.banner], { kick: 5 });
    }
    if (B.final && !B.fired.boss && bt >= 0.9) { B.fired.boss = true; B.bossT = S.t; Sfx.play('whoosh'); }
    if (B.final && !B.fired.fire && bt >= 1.4) { B.fired.fire = true; B.say = speak(Cast.BOSS, LINES.final, { kick: 5 }); }
    if (B.final && !B.fired.stamp && bt >= 2.6) { B.fired.stamp = true; B.stampT = S.t; Sfx.play('stamp'); Sfx.vibrate(40); }
    if (bt >= B.beats) {
      if (B.final) return gameOver();
      startPlay(S.next || nextSpec());
    }
  }

  function startPlay(spec) {
    const run = makeRun(spec, S.level, S.speed);
    if (S.between && S.between.seed) run.seed = S.between.seed;
    S.next = null;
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
    S.log.push({ n: S.log.length + 1, verb: run.spec.verb, res });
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
    S.over = { isBest, best: p ? (save.stats[S.practiceId].b || 0) : save.best };
    if (isBest && !p) S.over.say = speak(Cast.BOSS, 'Shame. You were good.');
    if (isBest) { Sfx.play('stamp', 0.8); Sfx.play('sparkle', 0.85); }
    Sfx.play('stamp', 0.35);
    $('overMenu').textContent = p ? 'JOB BOOK' : 'MENU';
    $('overAgain').textContent = p ? 'AGAIN' : 'CLOCK IN';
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
    if (S.phase === 'menu') lineTap(p);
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

  // ---------- drawing: the printed office ----------
  // Everything here is printed in two inks: T(a, b) asks for exact densities (a dark drum, b light drum).
  // OVER(a, b) overprints without knocking out what is under it, so the two inks mix where they cross.
  const T = Press.tone;
  const OVER = (a, b) => Press.tone(a, b, 0.9);
  const F = { disp: '"Anton", Impact, sans-serif', mono: '"Mono", ui-monospace, monospace', hand: '"Marker", cursive' };
  function txt(c, s, x, y, size, fam, fill, o) {
    o = o || {};
    c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot);
    c.font = size + 'px ' + F[fam];
    c.textAlign = o.align || 'center'; c.textBaseline = o.base || 'alphabetic';
    c.fillStyle = fill; c.fillText(s, 0, 0);
    c.restore();
  }
  function tw(c, s, size, fam) { c.save(); c.font = size + 'px ' + F[fam]; const w = c.measureText(s).width; c.restore(); return w; }
  // display type hit twice: the light ink slab, then the dark ink off register on top
  function bold(c, s, x, y, size, o) {
    o = o || {};
    const d = o.off == null ? size * 0.04 : o.off;
    txt(c, s, x + d, y + d, size, 'disp', o.under || OVER(0, 1), o);
    txt(c, s, x, y, size, 'disp', o.over || OVER(1, 0), o);
  }

  // a rubber stamp; k runs 0..1 as it comes down
  function stamp(c, text, x, y, size, k, o) {
    o = o || {};
    const e = clamp(k, 0, 1);
    if (e <= 0) return;
    const s = lerp(o.from || 2.2, 1, ease.out(e));
    c.save(); c.translate(x, y); c.rotate(o.rot == null ? -0.13 : o.rot); c.scale(s, s);
    c.globalAlpha = clamp(e * 5, 0, 1);
    const ink = o.ink || OVER(1, 0);
    const w = tw(c, text, size, 'disp') + size * 0.55, h = size * 1.25;
    c.strokeStyle = ink; c.lineJoin = 'round';
    c.lineWidth = size * 0.09; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, size * 0.14); c.stroke();
    c.lineWidth = size * 0.035; c.beginPath(); c.roundRect(-w / 2 + size * 0.13, -h / 2 + size * 0.13, w - size * 0.26, h - size * 0.26, size * 0.06); c.stroke();
    txt(c, text, 0, size * 0.36, size, 'disp', ink);
    c.restore();
  }

  // a strip of paper tape with torn ends; (x, y) is its top left
  function tape(c, x, y, w, h, seed, fill) {
    const pts = [];
    const n = Math.max(3, Math.round(h / 14));
    for (let i = 0; i <= n; i++) pts.push(x + Ink.hash(seed + i) * 14, y + h * i / n);
    for (let i = n; i >= 0; i--) pts.push(x + w + Ink.hash(seed + 40 + i) * 14, y + h * i / n);
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.fillStyle = fill || T(0, 0); c.fill();
  }

  // a coffee mug on the cubicle rail; y is where it sits
  function mug(c, x, y, i, state, k) {
    if (state === 'gone') return;
    c.save(); c.translate(x, y);
    if (state === 'falling') {
      const e = clamp(k, 0, 1), dir = i % 2 ? 1 : -1;
      c.translate(dir * e * 60, -Math.sin(Math.min(1, e * 2.2) * Math.PI) * 50 + e * e * 520);
      c.rotate(dir * e * 2.2);
    } else {
      // steam
      c.strokeStyle = T(0.5, 0, 0.8); c.lineWidth = 4; c.lineCap = 'round';
      for (let j = 0; j < 2; j++) {
        c.beginPath();
        for (let q = 0; q <= 6; q++) {
          const yy = -80 - q * 9, xx = -9 + j * 18 + Math.sin(rt * 3 + q * 0.9 + j * 2 + i) * 5;
          if (q) c.lineTo(xx, yy); else c.moveTo(xx, yy);
        }
        c.stroke();
      }
    }
    c.strokeStyle = T(1, 0); c.lineWidth = 9;
    c.beginPath(); c.arc(28, -36, 15, -1.3, 1.3); c.stroke();
    c.fillStyle = T(0, 0); c.lineWidth = 5;
    c.beginPath(); c.roundRect(-28, -70, 56, 70, [4, 4, 12, 12]); c.fill(); c.stroke();
    c.fillStyle = T(0, 1); c.fillRect(-25, -50, 50, 16);
    c.fillStyle = T(1, 0); c.font = '15px ' + F.mono; c.textAlign = 'center';
    c.restore();
  }

  // the cubicle wall everyone hides behind
  function partition(c, y) {
    const x0 = view.x - 20, x1 = view.x + view.w + 20, b = view.y + view.h + 20;
    c.fillStyle = T(0.32, 0.12); c.fillRect(x0, y, x1 - x0, b - y);
    c.fillStyle = T(0.6, 0.12);
    for (let x = W / 2 - 3 - 720; x < x1; x += 360) if (x > x0) c.fillRect(x, y, 6, b - y);
    c.fillStyle = T(1, 0); c.fillRect(x0, y - 16, x1 - x0, 20);
  }

  // a speech bubble pointing down at (x, y)
  function bubble(c, x, y, text, k, o) {
    o = o || {};
    if (k <= 0) return;
    const e = ease.back(clamp(k, 0, 1));
    const size = o.size || 40;
    const w = tw(c, text, size, 'hand') + size * 1.1, h = size * 1.7;
    const lo = view.x + 16, hi = view.x + view.w - 16 - w;
    const bx = clamp(x - w / 2 + (o.lean || 0), lo, hi), by = y - h - size * 0.7;
    c.save();
    c.translate(x, y); c.scale(e, e); c.translate(-x, -y);
    c.fillStyle = T(0, 0); c.strokeStyle = T(1, 0); c.lineWidth = 5; c.lineJoin = 'round';
    const tx = clamp(x, bx + 30, bx + w - 30);
    c.beginPath();
    c.moveTo(bx + 14, by); c.lineTo(bx + w - 14, by); c.quadraticCurveTo(bx + w, by, bx + w, by + 14);
    c.lineTo(bx + w, by + h - 14); c.quadraticCurveTo(bx + w, by + h, bx + w - 14, by + h);
    c.lineTo(tx + 16, by + h); c.lineTo(x, y); c.lineTo(tx - 10, by + h);
    c.lineTo(bx + 14, by + h); c.quadraticCurveTo(bx, by + h, bx, by + h - 14);
    c.lineTo(bx, by + 14); c.quadraticCurveTo(bx, by, bx + 14, by);
    c.closePath(); c.fill(); c.stroke();
    txt(c, text, bx + w / 2, by + h * 0.66, size, 'hand', T(1, 0));
    c.restore();
  }

  // a cast member peeking over the cubicle wall: neck at (x, y), head height size
  function bust(c, id, x, y, size, o) {
    const d = Cast.def(id);
    if (!d) return null;
    return Cast.bust(c, pup(id), x, y, size, Object.assign({ flip: (o && o.flipTo != null) ? (o.flipTo > 0) === (d.face < 0) : false, shadow: false }, o));
  }

  // ---------- the cast on stage ----------
  const PUPS = {};
  function pup(id) { return PUPS[id] || (PUPS[id] = Cast.puppet(id)); }
  function voice(id) {
    const d = Cast.def(id) || {};
    const h = Ink.hash((id || 'x').charCodeAt(1) * 13 + (id || 'xx').charCodeAt(2) * 7);
    let pitch = d.kind === 'woman' ? 235 : 132;
    if (d.build === 'thin') pitch *= 1.12;
    if (id === Cast.BOSS) pitch = 96;
    return { pitch: pitch * (1 + h * 0.2), gruff: id === Cast.BOSS || d.build === 'big' };
  }
  // someone says something: their mouth moves for as long as the babble lasts
  function speak(id, text, o) {
    o = o || {};
    const v = voice(id);
    const n = Math.max(2, Math.min(7, Math.round(text.length / 3)));
    let dur = Sfx.babble({ n, pitch: v.pitch, gruff: v.gruff, ask: /\?$/.test(text), vol: o.vol || 0.28, rate: o.rate || 1 });
    if (!dur) dur = n * 0.11;
    const p = pup(id);
    p.say(dur); p.kick(o.kick == null ? 2.5 : o.kick);
    return { id, text, t: rt, until: rt + Math.max(1.1, dur + 0.7) };
  }
  function updatePups(dt) {
    for (const id in PUPS) PUPS[id].update(dt);
  }

  // ---------- drawing: time card (between jobs) ----------
  const LINES = {
    win: ['Good.', 'Fine.', 'Noted.', 'Next.', 'Okay.', 'Sure.', 'Keep going.', 'Not bad.', 'Huh.'],
    lose: ['Hm.', 'Really?', "We'll talk.", 'In your file.', 'Oh dear.', 'Wow.', 'Yikes.', 'Again?'],
    first: ['Morning.', "You're late.", 'Clock in.', 'The new temp.', 'Oh. You.'],
    practice: ['Again.', 'Practice.', 'Once more.'],
    boss: 'My office.', promoted: 'Promoted.', faster: 'Chop chop.', final: 'Clear your desk.'
  };
  function railY() { return Math.min(view.y + view.h - safeB - 190, H * 0.86); }
  function cardBox() {
    const top = view.y + safeT + 96;
    const h = clamp(railY() - 250 - top, 470, 640);
    return { x: W / 2 - 285, y: top, w: 570, h };
  }

  function timeCard(c, B, bt) {
    const b = cardBox();
    const practice = S.mode === 'practice';
    const punch = B.popT != null ? clamp((S.t - B.popT) / 0.3, 0, 1) : 1;
    const jolt = B.popT != null ? Math.sin(punch * Math.PI) * 0.02 : 0;
    c.save();
    c.translate(b.x + b.w / 2, b.y + b.h / 2); c.rotate(-0.025 + jolt); c.translate(-b.w / 2, -b.h / 2 + (B.popT != null ? Math.sin(punch * Math.PI) * 10 : 0));
    // shadow, paper, the coloured edge
    c.fillStyle = T(0.4, 0); c.fillRect(10, 12, b.w, b.h);
    c.fillStyle = T(0, 0); c.fillRect(0, 0, b.w, b.h);
    c.fillStyle = T(0, 1); c.fillRect(0, 0, 22, b.h);
    const L = 48, R = b.w - 28;
    // header
    if (practice) {
      const v = BY[S.practiceId].verb.toUpperCase();
      const fs = Math.min(70, 70 * 330 / tw(c, v, 70, 'disp'));
      txt(c, v, L, 82, fs, 'disp', T(1, 0), { align: 'left' });
      txt(c, 'PRACTICE', R, 78, 22, 'mono', T(1, 0), { align: 'right' });
    } else {
      txt(c, 'TIME CARD', L, 82, 70, 'disp', T(1, 0), { align: 'left' });
      txt(c, 'No. ' + String(save.shifts + 1).padStart(3, '0'), R, 78, 24, 'mono', T(1, 0), { align: 'right' });
    }
    c.fillStyle = T(1, 0); c.fillRect(L, 102, R - L, 4);
    txt(c, 'NAME', L, 146, 20, 'mono', T(1, 0), { align: 'left' });
    txt(c, 'Temp', L + 74, 150, 40, 'hand', T(1, 0.3), { align: 'left', rot: -0.04 });
    txt(c, practice ? 'IN A ROW' : 'JOBS DONE', R, 146, 20, 'mono', T(1, 0), { align: 'right' });
    // the counter rolls over when a job gets done
    const nTop = 168, nH = b.h - 168 - 190;
    const ns = Math.min(310, nH * 1.18);
    const from = B.fromScore != null ? B.fromScore : S.shown.score;
    const roll = B.popT != null ? ease.out(clamp((S.t - B.popT) / 0.32, 0, 1)) : 1;
    c.save();
    c.beginPath(); c.rect(L - 10, nTop, R - L + 20, nH + 10); c.clip();
    const base = nTop + nH * 0.5 + ns * 0.42;
    const dim = B.final && B.stampT != null ? 0.45 : 1;
    const drawN = (v, dy) => {
      const s = String(v).padStart(2, '0');
      c.globalAlpha = dim; bold(c, s, b.w / 2 + 20, base + dy, ns, { off: ns * 0.035 }); c.globalAlpha = 1;
    };
    if (roll < 1 && from !== S.shown.score) { drawN(from, -roll * (nH + 40)); drawN(S.shown.score, (1 - roll) * (nH + 40)); }
    else drawN(S.shown.score, 0);
    c.restore();
    // the last few jobs, punched in
    const rows = 3, rowH = 46, ry0 = b.h - 34 - rows * rowH;
    c.fillStyle = T(1, 0); c.fillRect(L, ry0 - 16, R - L, 3);
    const log = S.log.slice(-rows);
    for (let i = 0; i < rows; i++) {
      const y = ry0 + i * rowH + 32;
      c.fillStyle = T(0.35, 0); c.fillRect(L, y + 12, R - L, 2);
      const e = log[i];
      if (!e) continue;
      if (e === S.log[S.log.length - 1] && !B.first && !B.fired.apply) continue;
      txt(c, String(e.n).padStart(2, '0'), L, y, 24, 'mono', T(1, 0), { align: 'left' });
      txt(c, e.verb.toUpperCase(), L + 62, y, 24, 'mono', T(1, 0), { align: 'left' });
      if (e.res === 'win') txt(c, 'done', R - 8, y + 4, 34, 'hand', T(0, 1), { align: 'right', rot: -0.08 });
      else txt(c, 'nope', R - 8, y + 4, 34, 'hand', T(1, 0.6), { align: 'right', rot: 0.06 });
    }
    c.restore();
    return b;
  }

  function drawBetween(tOverride) {
    const B = S.between;
    const t = tOverride != null ? tOverride : S.t;
    const bt = t / B.beat;
    const c = cx;
    // the wall
    c.fillStyle = T(0, 0.24); c.fillRect(view.x - 20, view.y - 20, view.w + 40, view.h + 40);
    const b = timeCard(c, B, bt);
    // the boss rises behind the wall for big news
    const ry = railY();
    if (B.bossT != null && Cast.BOSS) {
      const k = clamp((S.t - B.bossT) / 0.45, 0, 1);
      bust(c, Cast.BOSS, W / 2 + 10, ry + 30 + (1 - ease.back(k)) * 420, 330, { flipTo: -1 });
    }
    // two coworkers peek over the wall
    const crew = S.crew || [];
    const cxs = [W / 2 - 250, W / 2 + 250];
    crew.forEach((id, i) => {
      const rise = clamp((S.t + (B.first ? 0 : 1) - 0.1 * i) / 0.4, 0, 1);
      bust(c, id, cxs[i], ry + 24 + (1 - ease.out(rise)) * 260, 250, { flipTo: i ? -1 : 1 });
    });
    partition(c, ry);
    // lives: mugs on the rail
    const n = S.maxLives, gap = 92;
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * gap;
      const lost = i >= S.shown.lives;
      const falling = lost && i === S.shown.lives && B.breakT != null && S.t - B.breakT < 0.9;
      mug(c, x, ry - 16, i, falling ? 'falling' : lost ? 'gone' : 'full', falling ? (S.t - B.breakT) / 0.9 : 0);
    }
    // big news, stamped on the card
    const mid = b.y + b.h * 0.47;
    if (B.banner && B.bannerT != null) {
      const k = (S.t - B.bannerT) / 0.2, endK = (bt - 8.4) / 0.5;
      if (endK < 1) {
        c.save(); if (endK > 0) c.globalAlpha = 1 - endK;
        const word = { boss: 'BOSS JOB', promoted: 'PROMOTED', faster: 'FASTER' }[B.banner];
        stamp(c, word, W / 2, mid, word.length > 6 ? 104 : 124, k, { rot: -0.16, ink: OVER(1, 0.0) });
        c.restore();
      }
    }
    if (B.final && B.stampT != null) stamp(c, 'FIRED', W / 2, mid, 170, (S.t - B.stampT) / 0.18, { rot: -0.18 });
    // whoever is talking
    const say = B.say;
    if (say && rt < say.until) {
      const i = crew.indexOf(say.id);
      const k = (rt - say.t) / 0.18;
      if (say.id === Cast.BOSS && i < 0) bubble(c, W / 2 + 120, ry - 300, say.text, k, { lean: 60, size: 44 });
      else if (i >= 0) bubble(c, cxs[i] + (i ? -40 : 40), ry - 230, say.text, k, { lean: i ? -70 : 70 });
    }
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
  // the next job arrives as a print, slapped down from the middle
  function drawWindow(run, k, out) {
    const c = cx;
    const e = out ? ease.inOut(clamp(k, 0, 1)) : ease.out(clamp(k, 0, 1));
    const cw0 = 330, ch0 = cw0 * H / W;
    const cxx = W / 2, cyy = H * 0.5;
    const x = lerp(cxx - cw0 / 2, view.x, e), y = lerp(cyy - ch0 / 2, view.y, e);
    const w = lerp(cw0, view.w, e), h = lerp(ch0, view.h, e);
    const s = lerp(cw0 / W, 1, e);
    const rot = out ? (1 - e) * 0.12 : (1 - e) * -0.08;
    c.save();
    c.translate(W / 2, H / 2); c.rotate(rot); c.translate(-W / 2, -H / 2);
    if (e < 0.995) { c.fillStyle = T(0.45, 0); c.fillRect(x + 12 * (1 - e), y + 14 * (1 - e), w, h); }
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.translate(W / 2, H / 2 + (cyy - H / 2) * (1 - e)); c.scale(s, s); c.translate(-W / 2, -H / 2);
    drawGame(run);
    c.restore();
    if (e < 0.995) { c.strokeStyle = T(0, 0); c.lineWidth = 14 * (1 - e) + 1; c.strokeRect(x, y, w, h); }
    c.restore();
  }

  const HINTS = { tap: 'TAP', drag: 'DRAG', hold: 'HOLD', mash: 'MASH', swipe: 'SWIPE', spin: 'SPIN', wait: 'WAIT', flick: 'FLICK' };
  function drawCommand(run) {
    const g = run.g;
    const tt = S.t < ZOOM ? 0 : g.t;
    const SHOW = 0.95;
    if (tt > SHOW + 0.25) return;
    const c = cx;
    // printed things never fade (a fade would turn the paper see-through): they land and fly off
    const a = clamp(S.t / 0.16, 0, 1);
    const s = lerp(1.9, 1, ease.out(a)), al = 1;
    let lift = 0;
    if (tt > SHOW) { const k = (tt - SHOW) / 0.25; lift = ease.in(k) * -(H * 0.38 + 400); }
    const verb = run.spec.verb.toUpperCase();
    const fs = Math.min(200, 160 * 540 / tw(c, verb, 160, 'disp'));
    const vw = tw(c, verb, fs, 'disp');
    const y = H * 0.38 + lift;
    const seed = run.spec.id.length * 7 + run.spec.id.charCodeAt(0);
    c.save(); c.globalAlpha = al;
    c.translate(W / 2, y); c.rotate(-0.045); c.scale(s, s);
    const tW = vw + 90, tH = fs * 1.02;
    tape(c, -tW / 2 + 14, -tH / 2 + 16, tW, tH, seed, T(0, 1));
    tape(c, -tW / 2, -tH / 2, tW, tH, seed);
    txt(c, verb, 0, fs * 0.37, fs, 'disp', T(1, 0));
    // how: a little label underneath
    const hint = HINTS[run.spec.hint] || run.spec.hint.toUpperCase();
    const hw = tw(c, hint, 32, 'mono') + 40;
    c.save(); c.translate(tW * 0.12, tH / 2 + 36); c.rotate(0.06);
    tape(c, -hw / 2, -26, hw, 52, seed + 5, T(1, 0));
    txt(c, hint, 0, 11, 32, 'mono', T(0, 0));
    c.restore();
    if (run.isNew) stamp(c, 'NEW', tW / 2 - 20, -tH / 2 - 14, 46, 1, { rot: 0.22, ink: OVER(0, 1) });
    c.restore();
  }

  function timerY() { return Math.min(view.y + view.h - safeB - 50, H + 200); }
  function drawTimer(run) {
    const g = run.g, c = cx;
    const frac = clamp(1 - g.t / g.dur, 0, 1);
    const y = timerY(), w = 500, x = W / 2 - w / 2, h = 26;
    const late = !run.done && g.dur - g.t < 1.5;
    c.fillStyle = T(0, 0); c.fillRect(x - 10, y - h / 2 - 10, w + 20, h + 20);
    c.fillStyle = late && Math.floor(rt * 8) % 2 ? T(1, 0) : T(0, 1);
    c.fillRect(x, y - h / 2, w * frac, h);
    c.fillStyle = T(1, 0);
    const beats = Math.round(g.dur / 0.5);
    for (let i = 0; i <= beats; i++) c.fillRect(x + w * i / beats - 1.5, y - h / 2 - 10, 3, i % 2 ? 12 : 20);
    c.strokeStyle = T(1, 0); c.lineWidth = 4; c.strokeRect(x - 10, y - h / 2 - 10, w + 20, h + 20);
  }
  function drawResult(run) {
    const k = (S.t - run.doneT) / 0.16;
    const win = run.done === 'win';
    stamp(cx, win ? 'DONE' : 'NOPE', W / 2, Math.max(200, view.y + safeT + 170), 120, k, { rot: win ? -0.12 : 0.1, ink: win ? OVER(1, 0) : OVER(1, 0.0) });
  }

  // ---------- drawing: title ----------
  let thumbs = {};
  const LINE = { slots: [], swapT: 0, say: null, idleT: 0, hit: [] };
  const IDLE = ['Hello.', 'Busy.', 'Not now.', "I'm on break.", 'Who are you?', "Coffee's out.", 'Ask %.', 'Is it Friday?', 'Meetings.', 'Hm?', 'New temp?'];
  function buildLine() {
    LINE.slots = [];
    if (!Cast.count) return;
    const rest = shuffle(Cast.ids({ noBoss: true }));
    const order = [Cast.BOSS];
    for (let i = 0; i < 8 && rest.length; i++) order.push(rest.shift());
    // slot j sits at offset (j odd: left, even: right) from the middle
    order.forEach((id, j) => {
      const off = j === 0 ? 0 : (j % 2 ? -1 : 1) * Math.ceil(j / 2);
      LINE.slots.push({ id, off, enter: -9, leave: null });
    });
    LINE.swapT = rt + 4;
  }
  function lineVisible() {
    const m = clamp(Math.floor((view.w - 40) / 150), 3, 9);
    return LINE.slots.filter(s => Math.abs(s.off) <= Math.floor(m / 2));
  }
  function updateLine(dt) {
    if (!LINE.slots.length) return;
    const vis = lineVisible();
    for (const s of LINE.slots) {
      if (s.leave != null && rt - s.leave > 0.4) {
        const used = new Set(LINE.slots.map(q => q.id));
        const pool = Cast.ids({ noBoss: true }).filter(id => !used.has(id));
        if (pool.length) s.id = pick(pool);
        s.leave = null; s.enter = rt;
      }
    }
    if (rt > LINE.swapT) {
      LINE.swapT = rt + rand(3.5, 6);
      const cand = vis.filter(s => s.off !== 0 && s.leave == null);
      if (cand.length && Cast.count > vis.length) pick(cand).leave = rt;
    }
    if (rt > LINE.idleT) {
      LINE.idleT = rt + rand(5, 9);
      const cand = vis.filter(s => s.leave == null && rt - s.enter > 1);
      if (cand.length && (!LINE.say || rt > LINE.say.until)) {
        const s = pick(cand);
        LINE.say = sayLine(s);
      }
    }
  }
  function sayLine(s, tapped) {
    let text = s.id === Cast.BOSS ? pick(['Get to work.', 'Clock in.', 'You. Temp.', 'Chop chop.']) : pick(IDLE);
    if (text.includes('%')) { const o = LINE.slots.find(q => q.id !== s.id && q.id !== Cast.BOSS); text = text.replace('%', o ? Cast.name(o.id) : 'Doris'); }
    const r = speak(s.id, text, { vol: tapped ? 0.3 : 0.12 });
    r.slot = s;
    return r;
  }
  function lineTap(p) {
    let best = null;
    for (const h of LINE.hit) if (p.x > h.x0 && p.x < h.x1 && p.y > h.y0 && p.y < h.y1 && (!best || Math.abs(h.s.off) < Math.abs(best.s.off))) best = h;
    if (!best) return false;
    LINE.say = sayLine(best.s, true);
    Sfx.vibrate(8);
    return true;
  }

  function drawTitle() {
    const c = cx;
    const top = view.y + safeT;
    const menuTop = menuTopY();
    const feet = menuTop + 70;
    // paper, and a floor
    c.fillStyle = T(0, 0); c.fillRect(view.x - 20, view.y - 20, view.w + 40, view.h + 40);
    // masthead
    const mw = Math.min(view.w - 60, 700);
    const s1 = 300 * mw / tw(c, 'JOBS', 300, 'disp');
    const s0 = Math.min(s1 * 1.05, 300 * mw / tw(c, 'ODD', 300, 'disp'));
    const y0 = top + 40 + s0 * 0.86;
    const y1 = y0 + s1 * 0.84;
    txt(c, 'ODD', W / 2, y0, s0, 'disp', T(0, 1));
    // the staff, posing for the photo, heads over the masthead; JOBS is printed over them
    const y1b = menuTop - 18;
    const fh = clamp((feet - (y0 - s0 * 0.3)) / 1.08, 300, 760);
    void y1;
    const vis = lineVisible().slice().sort((a, b) => Math.abs(b.off) - Math.abs(a.off) || b.off - a.off);
    const gap = Math.min(150, (view.w - 60) / (Math.max(...vis.map(s => Math.abs(s.off))) * 2 + 1.2));
    LINE.hit = [];
    for (const s of vis) {
      const d = Cast.def(s.id);
      if (!d) continue;
      const j = Ink.hash(s.off * 17 + 3);
      const h = s.id === Cast.BOSS ? fh * 1.06 : fh * (0.86 + j * 0.16);
      const x = W / 2 + s.off * gap + (s.off ? j * 18 : 0);
      let y = feet;
      if (s.leave != null) y += ease.in(clamp((rt - s.leave) / 0.4, 0, 1)) * (h + 80);
      else if (rt - s.enter < 0.5) y += (1 - ease.back(clamp((rt - s.enter) / 0.5, 0, 1))) * (h + 80);
      const faceIn = s.off === 0 ? (d.face || 1) : -Math.sign(s.off);
      const breathe = Math.sin(rt * 2.1 + s.off * 1.3) * 0.012;
      const a = Cast.draw(c, pup(s.id), x, y, h, { flip: (d.face || 1) !== faceIn, squash: breathe, shadow: false });
      if (!a) continue;
      Cast.tag(c, a.chest.x + (s.off ? 0 : 10), a.chest.y + 34, Cast.name(s.id), { rot: (j - 0.5) * 0.2, s: 0.82 });
      LINE.hit.push({ s, x0: x - gap * 0.55, x1: x + gap * 0.55, y0: y - h, y1: y, hx: a.head.x, hy: a.head.y - a.head.r });
    }
    // floor
    c.fillStyle = T(1, 0); c.fillRect(view.x - 20, feet - 4, view.w + 40, 8);
    c.fillStyle = T(0.2, 0); c.fillRect(view.x - 20, feet + 4, view.w + 40, view.h);
    txt(c, 'JOBS', W / 2, y1b, s1, 'disp', OVER(0, 1));
    stamp(c, 'NOW HIRING', W / 2 + Math.min(view.w / 2 - 150, 230), top + 64, 34, 1, { rot: 0.12, from: 1 });
    // chatter
    const say = LINE.say;
    if (say && rt < say.until && say.slot) {
      const h = LINE.hit.find(q => q.s === say.slot);
      if (h) bubble(c, h.hx, h.hy, say.text, (rt - say.t) / 0.18, { lean: h.s.off > 0 ? -60 : 60, size: 36 });
    }
  }
  let menuH = 0;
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
      Ink.freeze(true);
      Press.setInks(run.inks, run.seed);
      Press.print(c2, (c) => {
        cx = c; Ink.begin(c, 0);
        // crop the middle 720 x 960 of the stage
        const s = pw / W;
        c.setTransform(s, 0, 0, s, 0, -160 * s);
        c.fillStyle = spec.bg; c.fillRect(0, 0, W, H);
        if (run.inst.draw) run.inst.draw(c);
      }, { still: true, seed: 11 });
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
    const raw = now - last;
    const dt = Math.min(0.05, Math.max(0, raw / 1000)); last = now;
    if (raw > 0 && raw < 1000 && !document.hidden) governor(raw);
    if (!S.paused) {
      rt += dt; S.t += dt;
      if (S.phase === 'between') updateBetween(dt);
      else if (S.phase === 'play') updatePlay(dt);
      if (S.prev && S.phase === 'between') { stepFx(S.prev.fx, dt * S.prev.g.speed); }
      if (S.phase === 'menu') updateLine(dt);
      updatePups(dt);
    }
    draw();
  }
  let mainCx = null;
  function inksNow() {
    if (S.phase === 'play' && S.run) return [S.run.inks, S.run.seed];
    if (S.phase === 'between' && S.between && S.between.inks) return [S.between.inks, S.between.seed];
    if (S.phase === 'over') return [OVER_INKS, 9];
    return [S.shellInks || Press.PAIRS[0], 5];
  }
  const OVER_INKS = ['black', 'pink'];
  // the title wants a light ink strong enough to carry the masthead
  const TITLE_INKS = [['blue', 'pink'], ['federal', 'red'], ['teal', 'orange'], ['green', 'pink'], ['purple', 'orange'], ['black', 'red'], ['federal', 'pink'], ['blue', 'orange']];
  let domPair = '';
  function draw() {
    const [inks, seed] = inksNow();
    Press.setInks(inks, seed);
    // the HTML buttons wear the same two inks
    const pk = Press.pair.join();
    if (pk !== domPair) {
      domPair = pk;
      const st = document.documentElement.style;
      st.setProperty('--a', Press.ink(0)); st.setProperty('--b', Press.ink(1));
    }
    Press.print(mainCx, (c) => {
      cx = c;
      Ink.begin(cx, rt);
      cx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);
      drawScene();
    }, { time: rt });
    cx = mainCx;
  }
  function drawScene() {
    if (S.phase === 'boot') { cx.fillStyle = T(0, 0); cx.fillRect(view.x, view.y, view.w, view.h); return; }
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
  // the pink slip
  function drawOver() {
    const c = cx, p = S.mode === 'practice', O = S.over || {};
    c.fillStyle = T(0.16, 0); c.fillRect(view.x - 20, view.y - 20, view.w + 40, view.h + 40);
    const el = document.querySelector('.over-btns');
    const r = el ? el.getBoundingClientRect() : null;
    const btnTop = r && r.height ? (r.top - oy) / sc : view.y + view.h - 200;
    const top = view.y + safeT + 24;
    const head = p ? 0 : 220;
    const sw = 600, sh = 660;
    const avail = btnTop - 30 - (top + head * 1.05);
    const k = Math.min(1, avail / sh, (view.w - 40) / sw);
    const sx = W / 2, sy = top + head * 1.05 + sh * k / 2;
    const rise = ease.out(clamp(S.t / 0.45, 0, 1));
    // the boss holds it up
    if (!p && Cast.BOSS) {
      c.save(); c.beginPath(); c.rect(view.x - 20, view.y - 20, view.w + 40, sy - view.y + 20); c.clip();
      bust(c, Cast.BOSS, sx - 10, sy - sh * k / 2 + head * 0.15 + (1 - rise) * 300, head, { flipTo: 1 });
      c.restore();
    }
    c.save();
    c.translate(sx, sy + (1 - rise) * 120); c.rotate(0.02 - (1 - rise) * 0.05); c.scale(k, k); c.translate(-sw / 2, -sh / 2);
    c.fillStyle = T(0.4, 0); c.fillRect(10, 12, sw, sh);
    c.fillStyle = T(0, 0.5); c.fillRect(0, 0, sw, sh);
    const L = 40, R = sw - 40;
    txt(c, 'ODD JOBS INC.', L, 52, 22, 'mono', T(1, 0), { align: 'left' });
    txt(c, p ? 'PRACTICE' : 'No. ' + String(save.shifts).padStart(3, '0'), R, 52, 22, 'mono', T(1, 0), { align: 'right' });
    const head1 = p ? BY[S.practiceId].verb.toUpperCase() : 'NOTICE';
    txt(c, head1, L, 150, Math.min(104, 104 * (R - L) / tw(c, head1, 104, 'disp')), 'disp', T(1, 0), { align: 'left' });
    c.fillStyle = T(1, 0); c.fillRect(L, 172, R - L, 5);
    const rows = p
      ? [['IN A ROW', String(S.score)], ['BEST', String(O.best || 0)]]
      : [['NAME', 'Temp'], ['JOBS DONE', String(S.score)], ['BEST', String(O.best || 0)], ['LAST STRAW', S.lastStraw ? cap(S.lastStraw.verb) : '']];
    if (!p && S.newFound) rows.push(['NEW JOBS', String(S.newFound)]);
    const rh = p ? 92 : 62;
    rows.forEach((row, i) => {
      const y = 236 + i * rh;
      txt(c, row[0], L, y, 24, 'mono', T(1, 0), { align: 'left' });
      c.fillStyle = T(1, 0);
      for (let x = L + tw(c, row[0], 24, 'mono') + 14; x < R - 10; x += 12) c.fillRect(x, y - 2, 3, 3);
      const vw = tw(c, row[1], 44, 'hand') + 24;
      c.fillStyle = T(0, 0.5); c.fillRect(R - vw, y - 40, vw, 52);
      txt(c, row[1], R, y + 4, 44, 'hand', T(1, 0), { align: 'right', rot: -0.03 + Ink.hash(i * 7) * 0.04 });
    });
    // signed
    const gy = sh - 70;
    c.fillStyle = T(1, 0); c.fillRect(R - 260, gy, 260, 3);
    txt(c, 'SIGNED', R - 260, gy + 30, 18, 'mono', T(1, 0), { align: 'left' });
    if (!p) txt(c, 'The Boss', R - 130, gy - 12, 46, 'hand', T(1, 0), { rot: -0.1 });
    c.restore();
    // stamps
    const st = clamp((S.t - 0.35) / 0.16, 0, 1);
    if (!p) stamp(c, 'FIRED', sx - 130 * k, sy + sh * k * 0.37, 104 * k, st, { rot: -0.16 });
    if (O.isBest) stamp(c, 'NEW BEST', sx + 140 * k, sy - sh * k * 0.36, 60 * k, (S.t - 0.8) / 0.16, { rot: 0.12, ink: OVER(0, 1) });
    if (O.say && rt < O.say.until && !p) bubble(c, sx + head * 0.45, sy - sh * k / 2 - head * 0.3, O.say.text, (rt - O.say.t) / 0.18, { lean: 80, size: 40 });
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
    if (S.phase !== 'menu' && S.phase !== 'jobs') S.shellInks = pick(TITLE_INKS.filter(p => p !== S.shellInks));
    if (!LINE.slots.length) buildLine();
    S.phase = 'menu'; S.t = 0;
    setPauseBtn(false);
    refreshMenu();
    if (which === 'jobs') { renderJobs(); showScreen('jobs'); } else showScreen('menu');
  }
  function seenCount() { return LIST.filter(s => save.seen[s.id]).length; }
  function refreshMenu() {
    $('jobsCount').textContent = seenCount() + '/' + LIST.length;
    $('bestLine').textContent = save.best ? 'Best shift: ' + save.best + (save.best === 1 ? ' job' : ' jobs') : 'Every job takes about four seconds';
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
    cv = $('cv'); cx = mainCx = cv.getContext('2d');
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
      ? Promise.all(['100px Anton', '30px Mono', '30px Marker'].map(f => document.fonts.load(f))).catch(() => {})
      : Promise.resolve();
    const castReady = Cast.load('cast/cast.json').then(() => new Promise(r => Cast.preprint(r)));
    Promise.race([Promise.all([fontsReady, castReady]), new Promise(r => setTimeout(r, 6000))]).then(() => {
      buildThumbs();
      S.shellInks = pick(TITLE_INKS);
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
      makeThumb, makeRun,
      // the app icon: the boss, printed in black and red
      icon(c2, size) {
        const prev = Press.pair.slice();
        Press.setInks(['black', 'red'], 3);
        Press.print(c2, (c) => {
          c.setTransform(size / 512, 0, 0, size / 512, 0, 0);
          c.fillStyle = T(0, 1); c.fillRect(0, 0, 512, 512);
          c.fillStyle = T(0, 0.55); c.beginPath(); c.arc(256, 270, 196, 0, 7); c.fill();
          if (Cast.BOSS) Cast.bust(c, Cast.BOSS, 262, 400, 280, { shadow: false });
        }, { still: true, seed: 3, mis: [2 * size / 512, 1.5 * size / 512] });
        Press.setInks(prev);
      }
    }
  };
})();
