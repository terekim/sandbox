/* NYC Pigeons: every sound is made here, nothing is loaded. */
const SOUND = (() => {
let A, out, noise, on = true, last = {};
try { on = localStorage.getItem('pigeons.sound') !== '0'; } catch (e) {}
const lim = (k, gap) => { const t = A.currentTime; if (t - (last[k] || 0) < gap) return true; last[k] = t; };
function wake() {
  if (!A) {
    const X = window.AudioContext || window.webkitAudioContext; if (!X) return; A = new X();
    const c = A.createDynamicsCompressor(); c.threshold.value = -16; out = A.createGain(); out.gain.value = on ? .8 : 0; out.connect(c); c.connect(A.destination);
    noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the city, far away
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 210; g.gain.value = .09; s.connect(f); f.connect(g); g.connect(out); s.start();
  }
  if (A.state !== 'running') A.resume();
}
function tone(f0, f1, t, v, type = 'sine', at = 0) { const o = A.createOscillator(), g = A.createGain(), s = A.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + t); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .006); g.gain.exponentialRampToValueAtTime(.0008, s + t); o.connect(g); g.connect(out); o.start(s); o.stop(s + t + .02); }
function hiss(f, q, t, v, at = 0) { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), n = A.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + t); s.connect(b); b.connect(g); g.connect(out); s.start(n, Math.random()); s.stop(n + t); }
const SCALE = [0, 2, 4, 7, 9];
const ok = () => A && on && A.state === 'running';
return {
  wake, get on() { return on; },
  toggle() { on = !on; wake(); if (out) out.gain.value = on ? .8 : 0; try { localStorage.setItem('pigeons.sound', on ? '1' : '0'); } catch (e) {} return on; },
  /* the hat landing. each one in a run climbs the scale */
  hat(n, v = 1) { if (!ok() || lim('hat', .028)) return; const k = Math.min(n, 19), f = 330 * 2 ** ((SCALE[k % 5] + 12 * (k / 5 | 0)) / 12); tone(f * 1.5, f, .13, .22 * v, 'triangle'); hiss(2600, .8, .05, .1 * v); },
  lost() { if (!ok() || lim('lost', .06)) return; tone(300, 170, .16, .12, 'triangle'); },
  coo(v = 1) { if (!ok() || lim('coo', .5)) return; const p = 1 + Math.random() * .25; tone(290 * p, 350 * p, .16, .09 * v); tone(360 * p, 270 * p, .4, .11 * v, 'sine', .18); },
  flap(v = 1) { if (!ok() || lim('flap', .12)) return; for (let k = 0; k < 4; k++) hiss(700 + Math.random() * 500, 1, .05, .11 * v, k * .045); },
  scream(v = 1) { if (!ok() || lim('scream', .22)) return; const f = 420 + Math.random() * 380; tone(f, f * 1.7, .12, .07 * v, 'sawtooth'); tone(f * 1.7, f * .9, .34, .07 * v, 'sawtooth', .11); },
  honk(v = 1) { if (!ok() || lim('honk', .5)) return; for (const a of [0, .19]) { tone(392, 390, .15, .07 * v, 'square', a); tone(494, 492, .15, .06 * v, 'square', a); } },
  tick() { if (ok()) tone(880, 860, .06, .12, 'square'); },
  go() { if (ok()) { tone(392, 392, .12, .16, 'triangle'); tone(587, 587, .3, .2, 'triangle', .12); } },
  end(win) { if (ok()) (win ? [0, 4, 7, 12, 16] : [7, 4, 0]).forEach((s, i) => tone(330 * 2 ** (s / 12), 330 * 2 ** (s / 12), .34, .2, 'triangle', i * .11)); }
};
})();
