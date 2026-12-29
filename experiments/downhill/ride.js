/* Downhill: the route and the ride. No drawing in here, so it can be tested in node.
   Change the hills and turns below and everything else follows. All lengths in metres. */
const RIDE = (() => {
/* where the road peaks and bottoms out: [distance, height]. Repeat a height to make a flat. */
const HILLS = [
  [0, 104], [14, 104],
  [58, 84], [92, 93],              // 1 a friendly one
  [140, 70], [174, 83],            // 2
  [220, 60], [252, 71], [292, 71], // 3 climbs to a flat, first turn is on it
  [342, 45], [376, 58],            // 4 second turn is just over the crest
  [428, 32], [462, 47],            // 5 a breather before the big one
  [534, 11], [564, 20],            // 6 the long drop, third turn halfway down
  [610, 3], [680, 3]
];
/* [where it starts, how long it takes, degrees. right is plus] */
const TURNS = [[266, 14, 90], [380, 14, -90], [487, 14, -90]];
const FINISH = 634, END = 680, STARS = [0, 31, 25];

const G = 13, HOLD = 31, DRAG = .0062, PEDAL = 9, DT = 1 / 120;

const { cos, sin, atan2, hypot, max, min, PI } = Math;
function piece(s) { let i = 0; while (i < HILLS.length - 2 && s >= HILLS[i + 1][0]) i++; return i; }
/* height, slope and bend of the road at s */
function road(s) {
  s = max(0, min(END, s)); const i = piece(s), [a, ya] = HILLS[i], [b, yb] = HILLS[i + 1], w = PI / (b - a), t = (s - a) * w, k = (ya - yb) / 2;
  return { y: (ya + yb) / 2 + k * cos(t), m: -k * w * sin(t), c: -k * w * w * cos(t) };
}
/* the same road seen from above. north is minus z */
const STEP = .25, N = END / STEP + 1 | 0, PX = new Float64Array(N), PZ = new Float64Array(N), PA = new Float64Array(N);
for (let i = 1; i < N; i++) {
  let a = 0; const s = i * STEP;
  for (const [at, len, deg] of TURNS) { const t = max(0, min(1, (s - at) / len)); a += deg * PI / 180 * t; }
  PA[i] = a; const m = (a + PA[i - 1]) / 2; PX[i] = PX[i - 1] + sin(m) * STEP; PZ[i] = PZ[i - 1] - cos(m) * STEP;
}
function plan(s) {
  if (s < 0) return { x: 0, z: -s, a: 0 };
  const f = min(N - 1.001, s / STEP), i = f | 0, t = f - i;
  return { x: PX[i] + (PX[i + 1] - PX[i]) * t, z: PZ[i] + (PZ[i + 1] - PZ[i]) * t, a: PA[i] + (PA[i + 1] - PA[i]) * t };
}

const start = () => ({ s: 6, y: road(6).y, v: 5, vs: 5, vy: 0, air: false, up: 0, t: 0, done: false, land: null, peak: 0 });
/* one tick. holding makes you heavy: faster down a slope, slower up one, and quicker to come down from a jump */
function tick(b, hold) {
  const g = hold ? HOLD : G; b.land = null; if (!b.done) b.t += DT;
  if (b.air) {
    b.up += DT; b.vy -= g * DT; b.vs -= DRAG * .5 * b.vs * b.vs * DT; b.s += b.vs * DT; b.y += b.vy * DT;
    const r = road(b.s);
    if (b.y <= r.y) {
      const n = hypot(1, r.m), was = hypot(b.vs, b.vy), along = (b.vs + b.vy * r.m) / n, off = Math.abs(atan2(b.vy, b.vs) - atan2(r.m, 1));
      const clean = off < .22 && r.m < -.12;
      b.v = max(clean ? was : along, was * .55, 5); if (clean && b.up > .35) b.v += 1.5;
      b.land = { clean, off, up: b.up, hit: was * sin(off) }; b.air = false; b.y = r.y; b.up = 0;
    }
  } else {
    const r = road(b.s), n = hypot(1, r.m);
    b.v += (-g * r.m / n - DRAG * b.v * b.v + max(0, PEDAL - b.v) * 2.4) * DT; b.v = max(b.v, 3);
    b.vs = b.v / n; b.vy = b.vs * r.m; b.s += b.vs * DT;
    if (r.c * b.vs * b.vs < -g) { b.air = true; b.up = 0; b.y += b.vy * DT; } else b.y = road(b.s).y;
  }
  if (!b.done && b.s >= FINISH) { b.t -= (b.s - FINISH) / b.vs; b.done = true; }
  return b;
}
const stars = t => t <= STARS[2] ? 3 : t <= STARS[1] ? 2 : 1;
return { HILLS, TURNS, FINISH, END, STARS, DT, STEP, N, PX, PZ, PA, road, plan, start, tick, stars };
})();
if (typeof module !== 'undefined') module.exports = RIDE;
