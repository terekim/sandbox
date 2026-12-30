/* Downhill: every sound is made here, nothing is loaded. */
const SOUND = (() => {
let A, out, noise, on = true, next = 0;
try { on = localStorage.getItem('downhill.sound') !== '0'; } catch (e) {}
function wake() {
  if (!A) {
    const X = window.AudioContext || window.webkitAudioContext; if (!X) return; A = new X();
    const c = A.createDynamicsCompressor(); c.threshold.value = -16; out = A.createGain(); out.gain.value = on ? .8 : 0; out.connect(c); c.connect(A.destination);
    noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (A.state !== 'running') A.resume();
}
const ok = () => A && on && A.state === 'running';
function tone(f0, f1, t, v, type = 'sine', at = 0) { const o = A.createOscillator(), g = A.createGain(), s = A.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + t); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .006); g.gain.exponentialRampToValueAtTime(.0008, s + t); o.connect(g); g.connect(out); o.start(s); o.stop(s + t + .02); }
function hiss(f, q, t, v) { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), n = A.currentTime; s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + t); s.connect(b); b.connect(g); g.connect(out); s.start(n, Math.random()); s.stop(n + t); }
return {
  wake, get on() { return on; },
  toggle() { on = !on; wake(); if (out) out.gain.value = on ? .8 : 0; try { localStorage.setItem('downhill.sound', on ? '1' : '0'); } catch (e) {} return on; },
  /* no wind: a loop of noise sounds like the sea. a chain ticks along under your thumb, quicker and higher with speed.
     coasting is a light freewheel, and the air is silent, so a jump feels like one */
  ride(v, air, hold) {
    if (!ok()) return; const now = A.currentTime, k = Math.min(1, v / 60); if (air || v < 2) { next = now + .03; return; }
    if (next < now) next = now; const gap = 1 / (hold ? 5 + k * 11 : 7 + k * 14);
    for (; next < now + .05; next += gap) { const f = hold ? 170 + k * 210 : 1500 + k * 500; tone(f, f * (hold ? .7 : .9), hold ? .05 : .018, hold ? .1 : .022, hold ? 'triangle' : 'sine', next - now); }
  },
  land(clean, hit, run) { if (!ok()) return; tone(130, 48, .16, Math.min(.5, .12 + hit * .02)); hiss(500, .7, .12, Math.min(.35, .08 + hit * .015)); if (clean) { const f = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14][Math.min(run, 6)] / 12); tone(f, f, .22, .16, 'triangle'); tone(f * 1.5, f * 1.5, .3, .1, 'triangle', .07); } },
  boing(hit) { if (!ok()) return; const p = 1 + Math.random() * .2; tone(150 * p, 420 * p, .13, .3, 'triangle'); tone(420 * p, 170 * p, .28, .22, 'triangle', .12); hiss(300, .7, .15, .3); },
  flip(n) { if (!ok()) return; const f = 520 * 2 ** ([0, 3, 7, 10, 12][Math.min(n - 1, 4)] / 12); hiss(1200 + n * 300, 1.2, .16, .2); tone(f, f * 1.5, .16, .14, 'triangle'); },
  crash() { if (!ok()) return; [0, .12, .27, .4].forEach((a, i) => { tone(240 - i * 30, 90, .12, .26, 'square', a); }); hiss(900, .6, .5, .3); },
  wobble() { if (!ok()) return; for (let i = 0; i < 4; i++) tone(300 + (i % 2) * 90, 260 + (i % 2) * 90, .09, .13, 'triangle', i * .09); },
  boost(n) { if (!ok()) return; tone(180, 180 * 2 ** (1 + n * .3), .45, .16, 'sawtooth'); },
  end(n) { if (ok()) [0, 4, 7, 12, 16].slice(0, n + 2).forEach((s, i) => tone(330 * 2 ** (s / 12), 330 * 2 ** (s / 12), .36, .2, 'triangle', i * .11)); }
};
})();
