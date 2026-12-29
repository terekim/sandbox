/* Downhill: every sound is made here, nothing is loaded. */
const SOUND = (() => {
let A, out, noise, wind, tone0, on = true, tick = 0;
try { on = localStorage.getItem('downhill.sound') !== '0'; } catch (e) {}
function wake() {
  if (!A) {
    const X = window.AudioContext || window.webkitAudioContext; if (!X) return; A = new X();
    const c = A.createDynamicsCompressor(); c.threshold.value = -16; out = A.createGain(); out.gain.value = on ? .8 : 0; out.connect(c); c.connect(A.destination);
    noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = A.createBufferSource(); tone0 = A.createBiquadFilter(); wind = A.createGain(); s.buffer = noise; s.loop = true; tone0.type = 'bandpass'; tone0.Q.value = .7; tone0.frequency.value = 300; wind.gain.value = 0; s.connect(tone0); tone0.connect(wind); wind.connect(out); s.start();
  }
  if (A.state !== 'running') A.resume();
}
const ok = () => A && on && A.state === 'running';
function tone(f0, f1, t, v, type = 'sine', at = 0) { const o = A.createOscillator(), g = A.createGain(), s = A.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + t); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .006); g.gain.exponentialRampToValueAtTime(.0008, s + t); o.connect(g); g.connect(out); o.start(s); o.stop(s + t + .02); }
function hiss(f, q, t, v) { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), n = A.currentTime; s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + t); s.connect(b); b.connect(g); g.connect(out); s.start(n, Math.random()); s.stop(n + t); }
return {
  wake, get on() { return on; },
  toggle() { on = !on; wake(); if (out) out.gain.value = on ? .8 : 0; try { localStorage.setItem('downhill.sound', on ? '1' : '0'); } catch (e) {} return on; },
  /* wind rises with speed, tyres hum on the road, and the freewheel clicks when you let go */
  ride(v, air, hold, dt) { if (!ok()) return; const k = Math.min(1, v / 42), n = A.currentTime; wind.gain.setTargetAtTime(k * k * (air ? .75 : .5), n, .06); tone0.frequency.setTargetAtTime(240 + k * (air ? 1500 : 900), n, .08); if (!hold && v > 2) { tick += dt * (6 + v * .7); if (tick > 1) { tick %= 1; hiss(4200, 3, .018, .09); } } },
  land(clean, hit, run) { if (!ok()) return; tone(130, 48, .16, Math.min(.5, .12 + hit * .02)); hiss(500, .7, .12, Math.min(.35, .08 + hit * .015)); if (clean) { const f = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14][Math.min(run, 6)] / 12); tone(f, f, .22, .16, 'triangle'); tone(f * 1.5, f * 1.5, .3, .1, 'triangle', .07); } },
  boing(hit) { if (!ok()) return; const p = 1 + Math.random() * .2; tone(150 * p, 420 * p, .13, .3, 'triangle'); tone(420 * p, 170 * p, .28, .22, 'triangle', .12); hiss(300, .7, .15, .3); },
  flip(n) { if (!ok()) return; const f = 520 * 2 ** ([0, 3, 7, 10, 12][Math.min(n - 1, 4)] / 12); hiss(1200 + n * 300, 1.2, .16, .2); tone(f, f * 1.5, .16, .14, 'triangle'); },
  end(n) { if (ok()) [0, 4, 7, 12, 16].slice(0, n + 2).forEach((s, i) => tone(330 * 2 ** (s / 12), 330 * 2 ** (s / 12), .36, .2, 'triangle', i * .11)); }
};
})();
