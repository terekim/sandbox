// Screens of one paper job on an iPhone 13 viewport.
//   node shot.cjs <jobId> [level=1] [outDir=.] [times=0.5,1.4,2.6]
// Needs a static server on :8765 at the repo root (python3 -m http.server 8765).
// Freezes the game at each job time (seconds of job time) and saves <outDir>/<id>-L<level>-<t>.png,
// then lets the job run out and saves the result. Prints page errors (there should be none).
const { chromium, devices } = require('playwright');
(async () => {
  const [id, lvl = '1', out = '.', times = '0.5,1.4,2.6'] = process.argv.slice(2);
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['iPhone 13'] }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8765/experiments/odd-jobs/paper/');
  await p.waitForFunction(() => typeof PT !== 'undefined' && PT.S.phase === 'title', null, { timeout: 20000 });
  await p.evaluate(([id, l]) => PT.start(id, +l), [id, lvl]);
  for (const t of times.split(',').map(Number)) {
    await p.waitForFunction(t => PT.S.phase === 'play' && (PT.S.run.g.t >= t || PT.S.run.done), t, { timeout: 20000 });
    await p.evaluate(() => window.__freeze = true); await p.waitForTimeout(120);
    await p.screenshot({ path: `${out}/${id}-L${lvl}-${t}.png` });
    await p.evaluate(() => window.__freeze = false);
  }
  await p.waitForFunction(() => PT.S.phase === 'play' && PT.S.run.done, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${id}-L${lvl}-result.png` });
  console.log(id, 'L' + lvl, 'result', await p.evaluate(() => PT.S.run && PT.S.run.done), 'errors', errs);
  await b.close();
})();
