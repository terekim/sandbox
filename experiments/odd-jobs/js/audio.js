'use strict';
/* Sfx: every sound in the game is synthesized here. No audio files. */
const Sfx = (() => {
  let ac = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
  let muted = false;
  const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { ac = new AC(); }
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.9;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.15;
    master.connect(comp); comp.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.85; sfxBus.connect(master);
    musBus = ac.createGain(); musBus.gain.value = 0.42; musBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function unlock() {
    if (!init()) return;
    if (ac.state === 'suspended') ac.resume();
    // iOS needs a sound started inside the gesture
    const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0);
  }
  function suspend() { if (ac && ac.state === 'running') ac.suspend(); }
  function resume() { if (ac && ac.state === 'suspended') ac.resume(); }
  function setMuted(m) {
    muted = m;
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.02);
  }
  function now() { return ac ? ac.currentTime : 0; }
  function ok() { return !!ac && ac.state === 'running' && !muted; }

  // building blocks
  function tone(t, f, d, o) {
    o = o || {};
    const osc = ac.createOscillator();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.glide || d));
    if (o.vib) {
      const l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = o.vib; lg.gain.value = o.vibAmt || f * 0.04;
      l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + d + 0.05);
    }
    const g = ac.createGain();
    const v = o.vol == null ? 0.2 : o.vol, at = o.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + at);
    if (o.sustain) { g.gain.setValueAtTime(v, t + d * o.sustain); }
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let node = osc;
    if (o.lp) {
      const f1 = ac.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.setValueAtTime(o.lp, t); f1.Q.value = o.q || 1;
      if (o.lp2) f1.frequency.exponentialRampToValueAtTime(o.lp2, t + d);
      node.connect(f1); node = f1;
    }
    node.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t); osc.stop(t + d + 0.03);
    return osc;
  }
  function noise(t, d, o) {
    o = o || {};
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f || 2000, t); f.Q.value = o.q || 0.8;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    const g = ac.createGain(), v = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + d + 0.03);
  }

  // one-shot sound effects
  const R = () => 0.94 + Math.random() * 0.12; // slight pitch variety
  const FX = {
    tap(t) { tone(t, 900 * R(), 0.06, { type: 'triangle', f2: 620, vol: 0.22 }); },
    click(t) { tone(t, 1500, 0.025, { type: 'square', vol: 0.08 }); },
    pop(t) { const r = R(); noise(t, 0.07, { f: 2200 * r, q: 1.5, vol: 0.4 }); tone(t, 520 * r, 0.09, { type: 'sine', f2: 1300 * r, vol: 0.3 }); },
    splat(t) { noise(t, 0.16, { type: 'lowpass', f: 1400, f2: 200, vol: 0.55 }); tone(t, 220 * R(), 0.12, { type: 'square', f2: 60, vol: 0.14 }); },
    whap(t) { noise(t, 0.09, { type: 'lowpass', f: 3000, f2: 500, vol: 0.4 }); },
    swish(t) { noise(t, 0.2, { f: 700, f2: 4200, q: 1.2, vol: 0.32 }); },
    whoosh(t) { noise(t, 0.32, { f: 400, f2: 2400, q: 0.9, vol: 0.3 }); },
    boing(t) { const r = R(); tone(t, 180 * r, 0.32, { type: 'sine', f2: 520 * r, glide: 0.12, vib: 22, vibAmt: 40, vol: 0.32 }); },
    jump(t) { tone(t, 330 * R(), 0.16, { type: 'square', f2: 760, vol: 0.13, lp: 2500 }); },
    thud(t) { tone(t, 150, 0.18, { type: 'sine', f2: 45, vol: 0.6 }); noise(t, 0.06, { type: 'lowpass', f: 800, vol: 0.3 }); },
    crash(t) { noise(t, 0.5, { type: 'lowpass', f: 3500, f2: 300, vol: 0.5 }); tone(t, 120, 0.3, { type: 'square', f2: 40, vol: 0.2, lp: 600 }); },
    chomp(t) { noise(t, 0.05, { type: 'lowpass', f: 1600, vol: 0.5 }); noise(t + 0.09, 0.06, { type: 'lowpass', f: 1300, vol: 0.45 }); tone(t, 200, 0.14, { type: 'square', f2: 110, vol: 0.12, lp: 900 }); },
    squeak(t) { const r = R(); tone(t, 1300 * r, 0.09, { type: 'sine', f2: 1900 * r, vol: 0.14 }); },
    step(t) { tone(t, 520 * R(), 0.04, { type: 'triangle', vol: 0.12 }); },
    pump(t) { noise(t, 0.12, { f: 900, f2: 300, q: 0.7, vol: 0.35 }); tone(t, 160, 0.1, { type: 'triangle', f2: 260, vol: 0.2 }); },
    bang(t) { noise(t, 0.6, { type: 'lowpass', f: 5000, f2: 120, vol: 0.9 }); tone(t, 90, 0.35, { type: 'sine', f2: 35, vol: 0.8 }); },
    zap(t) { tone(t, 1600, 0.18, { type: 'sawtooth', f2: 120, vol: 0.12, lp: 4000 }); },
    ding(t) { tone(t, 1318, 0.5, { type: 'sine', vol: 0.25 }); tone(t, 2637, 0.3, { type: 'sine', vol: 0.06 }); },
    coin(t) { tone(t, 988, 0.07, { type: 'square', vol: 0.1, lp: 5000 }); tone(t + 0.07, 1319, 0.22, { type: 'square', vol: 0.1, lp: 5000 }); },
    buzz(t) { tone(t, 110, 0.32, { type: 'sawtooth', vol: 0.22, lp: 900, vib: 30, vibAmt: 8 }); },
    alarm(t) { for (let i = 0; i < 4; i++) tone(t + i * 0.12, i % 2 ? 660 : 880, 0.11, { type: 'square', vol: 0.12, lp: 3000 }); },
    tick(t) { tone(t, 2100, 0.02, { type: 'square', vol: 0.05 }); },
    tock(t) { tone(t, 1250, 0.05, { type: 'square', vol: 0.1, lp: 3000 }); },
    // result stings
    good(t) { [72, 76, 79, 84].forEach((m, i) => tone(t + i * 0.055, NOTE(m), 0.14, { type: 'square', vol: 0.12, lp: 4500 })); tone(t, NOTE(60), 0.25, { type: 'triangle', vol: 0.2 }); },
    bad(t) { tone(t, 330, 0.16, { type: 'sawtooth', f2: 300, vol: 0.16, lp: 1800 }); tone(t + 0.15, 250, 0.36, { type: 'sawtooth', f2: 150, vol: 0.18, lp: 1500, vib: 9, vibAmt: 10 }); },
    slam(t) { tone(t, 110, 0.25, { type: 'sine', f2: 40, vol: 0.8 }); noise(t, 0.2, { type: 'lowpass', f: 2500, f2: 300, vol: 0.5 }); },
    stamp(t) { noise(t, 0.08, { type: 'lowpass', f: 1800, vol: 0.6 }); tone(t, 140, 0.12, { type: 'sine', f2: 60, vol: 0.5 }); },
    crack(t) { noise(t, 0.05, { f: 3000, q: 2, vol: 0.5 }); noise(t + 0.05, 0.12, { f: 1800, q: 1, vol: 0.4 }); noise(t + 0.13, 0.2, { type: 'lowpass', f: 900, vol: 0.3 }); },
    sparkle(t) { [88, 91, 95, 100].forEach((m, i) => tone(t + i * 0.04, NOTE(m), 0.12, { type: 'sine', vol: 0.08 })); },
    blip(t) { tone(t, 660, 0.06, { type: 'square', vol: 0.08, lp: 3000 }); },
    blop(t) { tone(t, 440, 0.07, { type: 'square', vol: 0.08, lp: 2000 }); },
    gulp(t) { tone(t, 300, 0.12, { type: 'sine', f2: 120, vol: 0.4 }); tone(t + 0.1, 250, 0.1, { type: 'sine', f2: 90, vol: 0.3 }); },
    snip(t) { noise(t, 0.04, { f: 5000, q: 3, vol: 0.4 }); tone(t, 2400, 0.03, { type: 'square', vol: 0.06 }); },
    splash(t) { noise(t, 0.4, { f: 1200, f2: 400, q: 0.6, vol: 0.5 }); noise(t + 0.05, 0.25, { f: 3500, q: 1, vol: 0.2 }); },
    hey(t) { tone(t, 300, 0.25, { type: 'sawtooth', f2: 420, glide: 0.08, vol: 0.18, lp: 1400, q: 6 }); }
  };
  function play(name, delay) {
    if (!ok()) return;
    const f = FX[name];
    if (f) f(ac.currentTime + 0.005 + (delay || 0));
  }
  // raw tone for game specific sounds: note in Hz
  function beep(f, d, o) { if (!ok()) return; tone(ac.currentTime + 0.005, f, d || 0.1, o); }
  function hiss(d, o) { if (!ok()) return; noise(ac.currentTime + 0.005, d || 0.1, o); }

  // a held sound (pouring, rubbing); returns { set(v), stop() }
  function hold(kind) {
    if (!ok()) return { set() {}, stop() {} };
    const t = ac.currentTime;
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter();
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t);
    let v = 0.25;
    if (kind === 'pour') { f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7; v = 0.28; }
    else if (kind === 'rub') { f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 1.2; v = 0.18; }
    else if (kind === 'wind') { f.type = 'lowpass'; f.frequency.value = 600; v = 0.3; }
    else { f.type = 'bandpass'; f.frequency.value = 1500; v = 0.2; }
    g.gain.exponentialRampToValueAtTime(v, t + 0.04);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
    let dead = false;
    return {
      set(x) { if (!dead) { g.gain.setTargetAtTime(Math.max(0.0001, v * x), ac.currentTime, 0.03); } },
      freq(x) { if (!dead) f.frequency.setTargetAtTime(x, ac.currentTime, 0.03); },
      stop() { if (dead) return; dead = true; const n = ac.currentTime; g.gain.setTargetAtTime(0.0001, n, 0.03); s.stop(n + 0.2); }
    };
  }

  /* Music. Patterns are scheduled a little ahead of time on the audio clock. */
  function drum(kind, t, bus, v) {
    v = v == null ? 1 : v;
    if (kind === 'k') { tone(t, 160, 0.16, { type: 'sine', f2: 42, glide: 0.1, vol: 0.9 * v, bus }); }
    else if (kind === 's') { noise(t, 0.13, { type: 'highpass', f: 1400, vol: 0.38 * v, bus }); tone(t, 210, 0.08, { type: 'triangle', f2: 150, vol: 0.25 * v, bus }); }
    else if (kind === 'h') { noise(t, 0.035, { type: 'highpass', f: 7500, vol: 0.18 * v, bus }); }
    else if (kind === 'c') { noise(t, 0.04, { f: 1800, q: 4, vol: 0.4 * v, bus }); noise(t + 0.012, 0.06, { f: 1600, q: 3, vol: 0.35 * v, bus }); } // clap
  }

  // grooves for microgames: [bass riff in semitones per eighth (null = rest)], lead accents
  const GROOVES = [
    { bass: [0, null, 0, 12, null, 0, 10, 12, 0, null, 0, 12, 7, null, 10, 3], drums: 'k.h.s.h.k.k.s.h.' },
    { bass: [0, 0, 7, 0, 10, 0, 7, 5, 0, 0, 7, 0, 3, 5, 7, 10], drums: 'k.h.s.hkk.h.s.hh' },
    { bass: [0, null, 12, null, 0, null, 12, 11, 0, null, 12, null, 5, 6, 7, null], drums: 'k.hhs.h.k.hhs.hs' },
    { bass: [0, 3, 5, 3, 0, 3, 7, 5, 0, 3, 5, 3, 10, 7, 5, 3], drums: 'k.h.c.h.k.h.c.hh' },
    { bass: [0, null, 0, null, 5, null, 5, 7, 0, null, 0, null, 10, null, 7, 5], drums: 'k.s.k.s.k.s.k.ss' }
  ];
  const ROOTS = [38, 40, 41, 43, 45]; // D2 E2 F2 G2 A2

  let loopTimer = null;
  // start a looping groove; returns a handle with stop()
  function groove(bpm, opts) {
    if (!ok()) return { stop() {} };
    opts = opts || {};
    const G = opts.groove != null ? GROOVES[opts.groove % GROOVES.length] : GROOVES[(Math.random() * GROOVES.length) | 0];
    const root = opts.root || ROOTS[(Math.random() * ROOTS.length) | 0];
    const bus = ac.createGain(); bus.gain.value = opts.vol || 1; bus.connect(musBus);
    const step = 60 / bpm / 2; // eighth notes
    let next = ac.currentTime + 0.03, i = 0, alive = true;
    const lead = opts.lead;
    const tick = () => {
      if (!alive) return;
      while (next < ac.currentTime + 0.25) {
        const k = i % 16;
        const b = G.bass[k];
        if (b != null) tone(next, NOTE(root + b), step * 0.9, { type: opts.bassType || 'square', vol: 0.16, lp: 900, lp2: 300, bus });
        const dch = G.drums[k];
        if (dch && dch !== '.') drum(dch, next, bus, 0.9);
        if (k % 2 === 1) drum('h', next, bus, 0.6);
        if (lead && k % 4 === 0 && i >= 16) {
          const m = lead[(i / 4 | 0) % lead.length];
          if (m != null) tone(next, NOTE(root + 24 + m), step * 1.6, { type: 'square', vol: 0.05, lp: 3000, bus });
        }
        next += step; i++;
      }
    };
    tick();
    const id = setInterval(tick, 50);
    return {
      stop(fade) {
        if (!alive) return; alive = false; clearInterval(id);
        const n = ac.currentTime;
        bus.gain.setTargetAtTime(0.0001, n, fade || 0.02);
        setTimeout(() => bus.disconnect(), 800);
      }
    };
  }

  // short scored jingles, each fits a number of beats at the given bpm
  function jingle(kind, bpm, delay) {
    if (!ok()) return { stop() {} };
    const bus = ac.createGain(); bus.gain.value = 1; bus.connect(musBus);
    const b = 60 / bpm, t0 = ac.currentTime + 0.02 + (delay || 0), e = b / 2;
    const L = (m, at, len, v) => tone(t0 + at, NOTE(m), len, { type: 'square', vol: v || 0.11, lp: 3800, bus, sustain: 0.6 });
    const T = (m, at, len, v) => tone(t0 + at, NOTE(m), len, { type: 'triangle', vol: v || 0.26, bus, sustain: 0.6 });
    const D = (k, at, v) => drum(k, t0 + at, bus, v);
    if (kind === 'win') {
      // 4 beats, bright and bouncy
      [[72, 0], [76, 1], [79, 2], [84, 3], [83, 4], [84, 5], [88, 6]].forEach(([m, i]) => L(m, i * e, e * (i === 6 ? 2.4 : 0.9)));
      [[48, 0], [55, 2], [52, 4], [55, 6]].forEach(([m, i]) => T(m, i * e, e * 1.8));
      D('k', 0); D('h', e); D('s', b); D('h', 3 * e); D('k', 2 * b); D('k', 2.5 * b); D('s', 3 * b); D('h', 3.5 * b);
    } else if (kind === 'lose') {
      [[67, 0], [66, 1], [65, 2], [64, 3]].forEach(([m, i]) => tone(t0 + i * b * 0.75, NOTE(m), b * (i === 3 ? 1.4 : 0.66), { type: 'sawtooth', vol: 0.1, lp: 1600, bus, vib: i === 3 ? 7 : 0, vibAmt: 9, sustain: 0.7 }));
      [[43, 0], [42, 1.5], [41, 3]].forEach(([m, i]) => T(m, i * b * 0.75 * 2 / 2, b * 1.1));
      D('k', 0); D('s', b * 1.5); D('k', b * 3);
    } else if (kind === 'ready') {
      // 2 beats lead in: da da DA
      L(79, 0, e * 0.8, 0.09); L(79, e, e * 0.8, 0.09); L(84, b, b * 0.9, 0.12);
      D('s', 0, 0.6); D('s', e, 0.7); D('s', e * 1.5, 0.8); D('k', b); D('c', b);
    } else if (kind === 'faster') {
      [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => L(m, i * e * 0.5, e * 0.5, 0.1));
      L(84, 4 * e, b * 1.6, 0.12); L(88, 4 * e, b * 1.6, 0.08);
      D('k', 0); D('s', e); D('k', 2 * e); D('s', 3 * e); D('k', 4 * e); D('c', 4 * e);
    } else if (kind === 'harder') {
      [[48, 0], [48, 1], [51, 2], [53, 3]].forEach(([m, i]) => tone(t0 + i * e, NOTE(m), e * 0.9, { type: 'sawtooth', vol: 0.14, lp: 1200, bus }));
      L(72, 4 * e, b * 1.5, 0.12); L(75, 4 * e, b * 1.5, 0.08); L(79, 4 * e, b * 1.5, 0.06);
      D('k', 0); D('k', e); D('k', 2 * e); D('s', 3 * e); D('k', 4 * e); D('c', 4 * e);
    } else if (kind === 'over') {
      [[62, 0], [61, 1], [60, 2], [59, 3]].forEach(([m, i]) => tone(t0 + i * 0.42, NOTE(m), i === 3 ? 1.3 : 0.4, { type: 'sawtooth', vol: 0.13, lp: 1300, q: 4, bus, vib: i === 3 ? 6 : 0, vibAmt: 10, sustain: 0.7 }));
      T(38, 0, 2.6, 0.2);
    } else if (kind === 'start') {
      [[67, 0], [72, 1], [76, 2], [79, 3], [84, 4]].forEach(([m, i]) => L(m, i * e * 0.6, e * 0.6));
      L(84, 3 * e, b * 1.2); T(48, 3 * e, b * 1.2);
      D('k', 0); D('s', 3 * e); D('c', 3 * e);
    }
    return { stop() { bus.gain.setTargetAtTime(0.0001, ac.currentTime, 0.02); setTimeout(() => bus.disconnect(), 600); } };
  }

  // gibberish speech: a few vowel shaped syllables. o: { n, pitch, rate, vol, gruff }
  const VOWELS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870], [660, 1700]];
  function babble(o) {
    if (!ok()) return 0;
    o = o || {};
    const n = o.n || 3 + ((Math.random() * 4) | 0), base = o.pitch || 140, rate = o.rate || 1;
    let t = ac.currentTime + 0.01 + (o.delay || 0);
    const out = ac.createGain(); out.gain.value = o.vol || 0.3; out.connect(sfxBus);
    for (let i = 0; i < n; i++) {
      const d = (0.07 + Math.random() * 0.07) / rate;
      const f = base * (1 + (Math.random() - 0.5) * 0.35) * (i === n - 1 && o.ask ? 1.35 : 1);
      const osc = ac.createOscillator(); osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * (0.82 + Math.random() * 0.3), t + d);
      const v = VOWELS[(Math.random() * VOWELS.length) | 0];
      const env = ac.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(1, t + 0.012);
      env.gain.setValueAtTime(1, t + d * 0.6);
      env.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(env);
      for (let j = 0; j < 2; j++) {
        const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = v[j] * (o.gruff ? 0.85 : 1); bp.Q.value = j ? 9 : 6;
        const g = ac.createGain(); g.gain.value = j ? 0.5 : 1;
        env.connect(bp); bp.connect(g); g.connect(out);
      }
      osc.start(t); osc.stop(t + d + 0.02);
      t += d + (Math.random() < 0.25 ? 0.05 : 0.012) / rate;
    }
    setTimeout(() => out.disconnect(), (t - ac.currentTime + 0.5) * 1000);
    return t - ac.currentTime;
  }

  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } }

  return { get ctx() { return ac; }, get musicBus() { return musBus; }, init, unlock, suspend, resume, setMuted, play, beep, hiss, hold, groove, jingle, babble, now, ok, vibrate, NOTE, get muted() { return muted; } };
})();
