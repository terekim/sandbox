/* reads what Copy my runs gives you, rides each one again and says how people really play.
   node runs.js < pasted.txt */
const COURSE = require('./ride.js'), ids = Object.keys(COURSE.KNOBS), text = require('fs').readFileSync(0, 'utf8');
const all = {}, ends = {}; let flips = 0, paid = 0, off = [];
for (const line of text.split('\n').filter(l => /^v\d+\|/.test(l.trim()))) {
  const [v, day, tuned, view, device, end, t, s, lands, press] = line.trim().split('|'); ends[end] = (ends[end] || 0) + 1;
  const L = lands ? lands.split(',').map(x => x.split(' ')) : [];
  for (const [how, n, e] of L) { all[how] = (all[how] || 0) + 1; if (+n) { flips++; if (/perfect|good|flat/.test(how)) paid++; } if (/crash|front|back/.test(how)) off.push(+e); }
  let same = 'other rules, not replayed';
  if (v === 'v' + COURSE.VERSION) {
    const dials = tuned.split(' ').map(x => { const [n, d] = x.split('@'); return [+n, Object.fromEntries(d.split('-').map((k, i) => [ids[i], +k]))]; }), flip = new Set(); let at = 0; for (const p of press ? press.split('.') : []) flip.add(at += parseInt(p, 36));
    COURSE.tune(dials[0][1]); const R = COURSE.make(+day.slice(4)), b = R.start(); let hold = false, n = 0;
    while (!b.done && b.t < +t - 1e-4 + (end === 'finished' ? 9 : 0)) { const d = dials.find(x => x[0] === n); if (d) COURSE.tune(d[1]); if (flip.has(n)) hold = !hold; R.tick(b, hold); n++; }
    COURSE.tune(dials[dials.length - 1][1]); R.rate(); same = `replay ${b.t.toFixed(2)}s at ${Math.round(b.s)}m, a great run is ${R.par.toFixed(1)}s`;
  }
  console.log(`${day}  ${view}  ${device}  ${end} ${t}s at ${s}m  (${same})\n    ${L.map(([h, n, e]) => h + (+n ? ' x' + n : '') + ' ' + e + '°').join(', ')}`);
}
console.log('\nruns', ends, '\nlandings', all, `\nlandings with a flip ${flips}, paid ${paid}`, '\ndegrees off when it went wrong (minus is nose first)', off.join(' '));
