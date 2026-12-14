'use strict';
// Records: real 78s from the 1910s play through the shift, on a gramophone that runs faster as the jobs do.
// Files are in records/, credits in records/CREDITS.md. Needs Sfx (../js/audio.js).
const Records = (() => {
  const SHIFT = ['porcupine', 'cabaret', 'cherries', 'russian', 'twelfth'];
  const bufs = {}, loading = {};
  let cur = null, want = null, rate = 1, last = null;
  const ac = () => Sfx.ctx;
  function load(name) {
    if (bufs[name]) return Promise.resolve(bufs[name]);
    if (!loading[name]) loading[name] = fetch('records/' + name + '.mp3').then(r => r.arrayBuffer())
      .then(b => new Promise((res, rej) => ac().decodeAudioData(b, res, rej)))
      .then(buf => (bufs[name] = buf)).catch(() => { delete loading[name]; return null; });
    return loading[name];
  }
  function shift() { const pool = SHIFT.filter(n => n !== last); return (last = pool[(Math.random() * pool.length) | 0]); }
  // put a record on; o.next names the record that follows when this one ends
  async function play(name, o = {}) {
    want = name;
    if (!ac()) return;
    if (cur && cur.name === name) return;
    const buf = await load(name);
    if (!buf || want !== name || (cur && cur.name === name)) return;
    stop(0.3);
    const a = ac(), src = a.createBufferSource(), g = a.createGain();
    src.buffer = buf; src.playbackRate.value = rate;
    g.gain.value = 0.0001; g.gain.setTargetAtTime(1, a.currentTime, 0.06);
    src.connect(g); g.connect(Sfx.musicBus);
    src.start(a.currentTime + 0.02, o.from === 'any' ? Math.random() * buf.duration * 0.5 : 0);
    const me = { src, g, name }; cur = me;
    src.onended = () => { if (cur === me) { cur = null; want = null; if (o.next) play(o.next(), o); } };
  }
  function stop(fade = 0.2) {
    if (!cur) return;
    const { src, g } = cur, t = ac().currentTime; cur = null;
    g.gain.setTargetAtTime(0.0001, t, fade / 3); try { src.stop(t + fade + 0.1); } catch (e) { /* already stopped */ }
  }
  // jobs speed up, the turntable spins faster
  function speed(s) {
    rate = Math.min(1.55, 1 + (s - 1) * 0.45);
    if (cur) cur.src.playbackRate.setTargetAtTime(rate, ac().currentTime, 0.3);
  }
  // a bump on the table: the pitch sags and comes back
  function wobble() {
    if (!cur) return;
    const p = cur.src.playbackRate, t = ac().currentTime;
    p.cancelScheduledValues(t); p.setValueAtTime(p.value, t);
    p.setTargetAtTime(rate * 0.86, t, 0.04); p.setTargetAtTime(rate, t + 0.2, 0.09);
  }
  // fired: the motor dies and the record winds down
  function windDown() {
    if (!cur) return;
    const { src, g } = cur, p = src.playbackRate, t = ac().currentTime; cur = null; want = null;
    p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.exponentialRampToValueAtTime(0.04, t + 1.7);
    g.gain.setTargetAtTime(0.0001, t + 1.2, 0.15); try { src.stop(t + 2.2); } catch (e) { /* already stopped */ }
    rate = 1;
  }
  return { load, play, stop, speed, wobble, windDown, shift, get name() { return cur && cur.name; } };
})();
