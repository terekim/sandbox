// Every sound is synthesized: plastic clicks, a detent, the tape mechanism,
// the record beep and a quiet capstan motor.

let ac = null, out = null, noise = null;
let motorNodes = null, zoomNodes = null;

export function unlock() {
  try {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      out = ac.createGain();
      out.gain.value = 0.9;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -10;
      out.connect(comp).connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume();
  } catch (e) { /* no audio */ }
}

const ready = () => ac && ac.state === 'running';

function burst(t, dur, freq, q, gain, type = 'bandpass') {
  const s = ac.createBufferSource();
  s.buffer = noise;
  const f = ac.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.8);
  s.stop(t + dur + 0.03);
}

function tone(t, dur, freq, gain, type = 'sine', end = null, attack = 0.002) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (end) o.frequency.exponentialRampToValueAtTime(end, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.03);
}

export function press() {
  if (!ready()) return;
  const t = ac.currentTime;
  burst(t, 0.016, 3400, 1.3, 0.32);
  burst(t + 0.004, 0.03, 900, 0.9, 0.12);
  tone(t, 0.035, 160, 0.22, 'sine', 80);
}

export function release() {
  if (!ready()) return;
  const t = ac.currentTime;
  burst(t, 0.012, 4800, 1.6, 0.14);
}

export function detent() {
  if (!ready()) return;
  const t = ac.currentTime;
  burst(t, 0.022, 2300, 2.2, 0.42);
  burst(t + 0.024, 0.016, 3100, 2, 0.22);
  tone(t, 0.05, 120, 0.3, 'sine', 60);
}

export function beep(n = 1) {
  if (!ready()) return;
  const t = ac.currentTime + 0.02;
  for (let i = 0; i < n; i++) {
    tone(t + i * 0.12, 0.075, 2350, 0.07, 'square', null, 0.004);
    tone(t + i * 0.12, 0.075, 2350, 0.08, 'sine', null, 0.004);
  }
}

// Tape threading: a solenoid clunk, then gears.
export function chunk() {
  if (!ready()) return;
  const t = ac.currentTime;
  tone(t, 0.09, 90, 0.45, 'sine', 45);
  burst(t, 0.05, 1100, 0.8, 0.32);
  burst(t + 0.07, 0.03, 2600, 2.5, 0.2);
  burst(t + 0.12, 0.05, 1600, 1.2, 0.18);
  burst(t + 0.19, 0.025, 3400, 3, 0.14);
}

export function power() {
  if (!ready()) return;
  const t = ac.currentTime;
  burst(t, 0.01, 6000, 2, 0.12);
  tone(t + 0.01, 0.35, 9000, 0.008, 'sine', 12000, 0.05);
}

export function eject() {
  if (!ready()) return;
  const t = ac.currentTime;
  burst(t, 0.03, 1800, 1.4, 0.35);
  tone(t, 0.08, 140, 0.3, 'sine', 70);
  tone(t + 0.03, 0.3, 380, 0.05, 'triangle', 210);
  burst(t + 0.12, 0.05, 1200, 1, 0.16);
  burst(t + 0.2, 0.03, 2400, 2, 0.1);
}

export function shut() {
  if (!ready()) return;
  const t = ac.currentTime;
  burst(t, 0.04, 1400, 1, 0.4);
  tone(t, 0.07, 110, 0.35, 'sine', 55);
  burst(t + 0.05, 0.02, 3200, 2.5, 0.18);
}

export function glitch() {
  if (!ready()) return;
  const t = ac.currentTime;
  burst(t, 0.12, 2500, 0.3, 0.05, 'highpass');
}

// Continuous capstan hum. level 0..1
export function motor(on, level = 1) {
  if (!ready()) return;
  const t = ac.currentTime;
  if (on) {
    if (!motorNodes) {
      const g = ac.createGain();
      g.gain.value = 0.0001;
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 118;
      const lfo = ac.createOscillator(); lfo.frequency.value = 6.3;
      const lg = ac.createGain(); lg.gain.value = 2.5;
      lfo.connect(lg).connect(o.frequency);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      const n = ac.createBufferSource(); n.buffer = noise; n.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
      const ng = ac.createGain(); ng.gain.value = 0.35;
      o.connect(lp).connect(g);
      n.connect(bp).connect(ng).connect(g);
      g.connect(out);
      o.start(); lfo.start(); n.start();
      motorNodes = { g, stop: () => { try { o.stop(); lfo.stop(); n.stop(); } catch (e) {} } };
    }
    motorNodes.g.gain.cancelScheduledValues(t);
    motorNodes.g.gain.setTargetAtTime(0.028 * level, t, 0.08);
  } else if (motorNodes) {
    const m = motorNodes; motorNodes = null;
    m.g.gain.cancelScheduledValues(t);
    m.g.gain.setTargetAtTime(0.0001, t, 0.07);
    setTimeout(m.stop, 500);
  }
}

// Zoom motor whine while the rocker is held.
export function zoom(on, dir = 1) {
  if (!ready()) return;
  const t = ac.currentTime;
  if (on && !zoomNodes) {
    const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = dir > 0 ? 420 : 380;
    const lp = ac.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 1300; lp.Q.value = 3;
    const g = ac.createGain(); g.gain.value = 0.0001;
    o.connect(lp).connect(g).connect(out);
    o.start();
    g.gain.setTargetAtTime(0.03, t, 0.03);
    zoomNodes = { o, g };
  } else if (!on && zoomNodes) {
    const z = zoomNodes; zoomNodes = null;
    z.g.gain.setTargetAtTime(0.0001, t, 0.03);
    setTimeout(() => { try { z.o.stop(); } catch (e) {} }, 300);
  }
}

// Haptics: Android vibrates; iOS 18 Safari ticks when a switch toggles.
let hapLabel = null;
export function haptic(ms = 8) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  try {
    if (!hapLabel) {
      hapLabel = document.createElement('label');
      hapLabel.setAttribute('aria-hidden', 'true');
      hapLabel.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';
      const i = document.createElement('input');
      i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1;
      hapLabel.appendChild(i);
      document.body.appendChild(hapLabel);
    }
    hapLabel.click();
  } catch (e) {}
}
