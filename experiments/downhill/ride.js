/* Downhill: the route and the ride. No drawing in here, so it can be tested in node.
   Change the hills and turns below and everything else follows. All lengths in metres. */
const RIDE = (() => {
/* where the road peaks and bottoms out: [distance, height]. Repeat a height to make a flat. */
const HILLS = [
  [0, 150], [16, 150],
  [64, 118], [100, 135],              // 1 a friendly one
  [156, 98], [192, 118],              // 2
  [246, 84], [282, 103], [326, 103],  // 3 climbs to a flat, first turn is on it
  [384, 64], [420, 85],               // 4 second turn is just over the crest
  [482, 46], [518, 67],               // 5 a breather before the big one
  [602, 13], [638, 32],               // 6 the long drop, third turn halfway down
  [698, 3], [800, 3]
];
/* [where it starts, how long it takes, degrees. right is plus] */
const TURNS = [[298, 14, 90], [424, 14, -90], [552, 14, -90]];
const FINISH = 738, END = 800, STARS = [0, 31, 26];

/* the silly numbers. FLOAT is gravity with your thumb up, DIVE is gravity with it down */
const FLOAT = 22, DIVE = 56, DRAG = .0066, PEDAL = 10, SPIN = 9, RIGHT = 13, BOUNCE = .42, SPRING = 12, LAUNCH = 27, DT = 1 / 120;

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

const start = () => ({ s: 6, y: road(6).y, v: 5, vs: 5, vy: 0, air: false, up: 0, t: 0, done: false, land: null, rot: 0, flips: 0, hops: 0 });
/* one tick. thumb down makes you heavy: faster down a slope, slower up one, and it dives you out of the sky.
   let go before a crest and it springs off the top. thumb up in the air and the bike backflips. thumb down swings it back upright, so you have to hold before you land */
const TAU = PI * 2;
function tick(b, hold) {
  const g = hold ? DIVE : FLOAT; b.land = null; if (!b.done) b.t += DT;
  if (b.air) {
    b.up += DT; b.vy -= g * DT; b.vs -= DRAG * .7 * b.vs * b.vs * DT; b.s += b.vs * DT; b.y += b.vy * DT;
    if (!hold) { if (b.up > .12) b.rot += SPIN * DT; } else { const over = b.rot % TAU; if (over > .02) b.rot = over < 1.3 ? max(b.rot - over, b.rot - RIGHT * DT) : min(b.rot - over + TAU, b.rot + RIGHT * DT); }
    const r = road(b.s);
    if (b.y <= r.y) {
      const n = hypot(1, r.m), was = hypot(b.vs, b.vy), along = (b.vs + b.vy * r.m) / n, off = Math.abs(atan2(b.vy, b.vs) - atan2(r.m, 1));
      const over = b.rot % TAU, tilt = min(over, TAU - over), flips = (b.rot + 1.2) / TAU | 0, head = tilt > 1.2, clean = !head && off < .3 && r.m < -.12, hit = was * sin(off);
      b.y = r.y; b.land = { clean, head, off, up: b.up, hit, flips: head ? 0 : flips };
      if (clean) { b.v = was + (b.up > .35 ? 2 : 0) + min(flips, 4) * 5; b.air = false; }
      else {
        b.v = max(along, was * .62, 6) * (head ? .72 : 1);
        if ((hit > 15 || head) && b.hops < 2) { b.hops++; b.vs = b.v / n; b.vy = b.vs * r.m + max(9, hit * BOUNCE); b.y += .02; b.up = 0; b.rot = 0; return b; } // boing
        b.air = false;
      }
      if (!head) b.flips += flips; b.up = 0; b.rot = 0; b.hops = 0;
    }
  } else {
    const r = road(b.s), n = hypot(1, r.m);
    b.v += (-g * r.m / n - DRAG * b.v * b.v + max(0, PEDAL - b.v) * 2.6) * DT; b.v = max(b.v, 4);
    b.vs = b.v / n; b.vy = b.vs * r.m; b.s += b.vs * DT;
    if (r.c * b.vs * b.vs < -g) { b.air = true; b.up = 0; b.rot = 0; b.hops = 0; b.pop = !hold && b.v > 16; if (b.pop) b.vy += SPRING * min(1, b.v / 45); b.vy = min(b.vy, LAUNCH); b.y += b.vy * DT; } else b.y = road(b.s).y;
  }
  if (!b.done && b.s >= FINISH) { b.t -= (b.s - FINISH) / b.vs; b.done = true; }
  return b;
}
/* a decent rider, for ?auto, the first run's hints and setting the stars.
   in the air it tries floating a bit longer or diving now, and picks whichever lands best */
function pilot(b, show) {
  if (!b.air) return road(b.s).m < -.05;
  let best = -1e9, wait = 0;
  for (let w = 0; w < 2.6; w += .12) {
    const c = { ...b }; let t = 0; while (t < 5) { tick(c, t >= w); t += DT; if (c.land) break; }
    const l = c.land || {}, score = c.s + c.v * 1.6 - t * 46 - (l.clean ? 0 : 25) - (l.head ? 60 : 0) + (show ? (l.flips || 0) * 40 : 0); if (score > best) { best = score; wait = w; }
  }
  return wait < .06;
}
const stars = t => t <= STARS[2] ? 3 : t <= STARS[1] ? 2 : 1;
return { HILLS, TURNS, FINISH, END, STARS, DT, STEP, N, PX, PZ, PA, road, plan, start, tick, pilot, stars };
})();
if (typeof module !== 'undefined') module.exports = RIDE;
