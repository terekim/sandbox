/* Downhill: the course and the ride. No drawing in here, so it can be tested in node.
   One seed makes one course, so everyone who rides on the same day gets the same hills and corners. Lengths in metres. */
const COURSE = (() => {
const { cos, sin, atan2, hypot, max, min, abs, exp, round, PI } = Math, TAU = PI * 2, DT = 1 / 120;

/* ---------- the silly numbers ----------
   FLOAT is gravity with your thumb up, DIVE is gravity with it down. SPRING is the kick off a crest, LAUNCH caps it */
const FLOAT = 22, DIVE = 46, DRAG = .0066, PEDAL = 10, SPRING = 12, LAUNCH = 27, BOUNCE = .42, LEVEL = 2.4;
/* clean flips fill a boost, in seconds each, that burns only while your wheels are on the road */
const PUSH = 34, FULL = 1.2, HALF = .55, TANK = 3;
/* how far off upright you can be at touchdown, in radians. the front wheel forgives less than the back */
const PERFECT = .2, GOOD = .55, FRONT = 1.05, BACK = 1.4;

function dice(seed) { let a = seed >>> 0; return (lo = 0, hi = 1) => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return lo + (hi - lo) * ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* six hills, three corners. each corner is a different kind: on a flat, just over a crest, or halfway down the longest drop */
function draft(seed) {
  const rnd = dice(seed), shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const spots = shuffle([1, 2, 3, 4]).slice(0, 3).sort(), kinds = shuffle(['flat', 'crest', 'drop']), ways = shuffle([90, -90, -90]);
  const pts = [[0, 0], [16, 0]], turns = []; let s = 16, y = 0;
  const to = (len, dy) => { s += round(len); y += dy; pts.push([s, y]); };
  for (let i = 0; i < 6; i++) {
    const k = spots.indexOf(i), kind = kinds[k], way = ways[k]; let fall = i ? rnd(29, 43) : rnd(29, 33); const steep = i ? rnd(.92, 1.12) : 1;
    if (kind === 'drop') fall = rnd(50, 57);
    if (kind === 'flat') { turns.push([s + 16, 14, way]); s += 44; pts.push([s, y]); }
    const len = PI / 2 * fall / steep * 1.35; if (kind === 'crest') turns.push([s + 4, 14, way]); if (kind === 'drop') turns.push([s + round(len * .4), 14, way]);
    to(len, -fall); const rise = rnd(16, 23); to(PI / 2 * rise / rnd(.78, .96), rise);
  }
  to(60, -29); const finish = s + 40; s += 102; pts.push([s, y]); return { hills: pts.map(([a, b]) => [a, b - y + 3]), turns, finish, end: s };
}

function build(seed) {
  const D = draft(seed), HILLS = D.hills, TURNS = D.turns, FINISH = D.finish, END = D.end;
  function piece(s) { let i = 0; while (i < HILLS.length - 2 && s >= HILLS[i + 1][0]) i++; return i; }
  /* height, slope and bend of the road at s */
  function road(s) {
    s = max(0, min(END, s)); const i = piece(s), [a, ya] = HILLS[i], [b, yb] = HILLS[i + 1], w = PI / (b - a), t = (s - a) * w, k = (ya - yb) / 2;
    return { y: (ya + yb) / 2 + k * cos(t), m: -k * w * sin(t), c: -k * w * w * cos(t) };
  }
  /* the same road seen from above. north is minus z */
  const STEP = .25, N = END / STEP + 1 | 0, PX = new Float64Array(N), PZ = new Float64Array(N), PA = new Float64Array(N);
  for (let i = 1; i < N; i++) {
    let a = 0; const s = i * STEP; for (const [at, len, deg] of TURNS) a += deg * PI / 180 * max(0, min(1, (s - at) / len));
    PA[i] = a; const m = (a + PA[i - 1]) / 2; PX[i] = PX[i - 1] + sin(m) * STEP; PZ[i] = PZ[i - 1] - cos(m) * STEP;
  }
  function plan(s) {
    if (s < 0) return { x: 0, z: -s, a: 0 };
    const f = min(N - 1.001, s / STEP), i = f | 0, t = f - i; return { x: PX[i] + (PX[i + 1] - PX[i]) * t, z: PZ[i] + (PZ[i + 1] - PZ[i]) * t, a: PA[i] + (PA[i + 1] - PA[i]) * t };
  }
  const corner = s => TURNS.some(([a, l]) => s > a && s < a + l);
  /* the street must not run into itself, and has to finish at the water on the west side */
  function fits() { const p = []; for (let s = -40; s <= END; s += 6) p.push({ s, ...plan(s) }); const e = plan(END); return p.every(q => (q.s > END - 40 || q.x > e.x + 30) && p.every(r => r.s - q.s < 75 || hypot(r.x - q.x, r.z - q.z) > 52)); }

  const start = () => ({ s: 6, y: road(6).y, v: 5, vs: 5, vy: 0, air: false, up: 0, t: 0, done: false, land: null, rot: 0, spin: 0, rel: 9, flips: 0, hops: 0, down: 0, skid: false, pop: 0, boost: 0 });
  /* one tick.
     thumb down makes you heavy: faster down a slope, slower up one, and it carves a corner instead of skidding.
     let go to leave the ground. how fast you spin is your speed times how late you let go: early keeps speed and turns slowly,
     right at the crest costs speed and whips round.
     thumb down in the air stops the spin where it is and dives, so press when the wheels point at the road */
  function tick(b, hold) {
    b.land = null; b.skid = false; if (!b.done) b.t += DT;
    if (b.down > 0) { b.down -= DT; b.v *= exp(-3.2 * DT); b.s += b.v / hypot(1, road(b.s).m) * DT; b.y = road(b.s).y; b.vs = b.v; b.vy = 0; if (b.down <= 0) b.v = max(b.v, 9); }
    else if (b.air) {
      const g = hold ? DIVE : FLOAT; b.up += DT; b.vy -= g * DT; b.vs -= DRAG * .7 * b.vs * b.vs * DT; b.s += b.vs * DT; b.y += b.vy * DT;
      if (!hold) { if (b.up > .1) b.rot += b.spin * DT; } else { const e = b.rot - round(b.rot / TAU) * TAU; if (abs(e) < 1) b.rot -= max(-LEVEL * DT, min(LEVEL * DT, e)); }
      const r = road(b.s); if (b.y <= r.y) touch(b, r);
    } else {
      const g = hold ? DIVE : FLOAT, r = road(b.s), n = hypot(1, r.m); b.rel = hold ? 0 : b.rel + DT;
      b.v += (-g * r.m / n - DRAG * b.v * b.v + max(0, PEDAL - b.v) * 2.6 + (b.boost > 0 ? PUSH : 0)) * DT; b.boost = max(0, b.boost - DT);
      if (corner(b.s) && b.v > 18) { if (hold) b.v += 9 * DT; else { b.v -= b.v * .55 * DT; b.skid = true; } }
      b.v = max(b.v, 4); b.vs = b.v / n; b.vy = b.vs * r.m; b.s += b.vs * DT;
      if (r.c * b.vs * b.vs < -g) {
        b.air = true; b.up = b.rot = b.hops = 0; const late = max(.3, min(1, 1 - (b.rel - .15) * .9)); b.spin = 3 + 11 * min(1, b.v / 60) * late;
        if (!hold && b.v > 16) { b.pop = late; b.vy += SPRING * min(1, b.v / 45); } b.vy = min(b.vy, LAUNCH); b.y += b.vy * DT;
      } else b.y = road(b.s).y;
    }
    if (!b.done && b.s >= FINISH) { b.t -= (b.s - FINISH) / max(b.vs, 1); b.done = true; }
    return b;
  }
  /* touchdown. two questions: are your wheels under you, and is the road falling away with you */
  function touch(b, r) {
    const n = hypot(1, r.m), was = hypot(b.vs, b.vy), along = (b.vs + b.vy * r.m) / n, off = abs(atan2(b.vy, b.vs) - atan2(r.m, 1)), hit = was * sin(off), smooth = off < .5 && r.m < -.08;
    const flips = round(b.rot / TAU), e = b.rot - flips * TAU, tilt = abs(e), l = { up: b.up, hit, flips, e, boost: 0 }; b.y = r.y; b.land = l;
    if (tilt > (e < 0 ? FRONT : BACK)) { l.how = 'crash'; b.down = 1.15; b.boost = 0; b.v = min(was * .55, 24); }
    else if (tilt > GOOD) { l.how = e < 0 ? 'front' : 'back'; b.v = max(along, was * .6, 6) * .7; }
    else if (!smooth) {
      l.how = 'flat'; b.v = max(along, was * .62, 6);
      if (hit > 15 && b.hops < 1) { b.hops++; b.vs = b.v / n; b.vy = b.vs * r.m + max(9, hit * BOUNCE); b.y += .02; b.up = b.rot = 0; b.spin *= .5; return; } // boing
    } else { l.how = tilt < PERFECT ? 'perfect' : 'good'; l.boost = flips * (l.how === 'perfect' ? FULL : HALF); b.boost = min(TANK, b.boost + l.boost); b.v = was; b.flips += flips; }
    b.air = false; b.up = b.rot = b.hops = 0; b.rel = 9;
  }
  /* a good rider, for ?auto, the first run's hints and setting the stars. at each jump it tries every moment to press and keeps the best */
  function rider(lag = 0) {
    let press = 0, look = 0, was = false;
    return b => {
      if (b.down > 0) return false; if (!b.air) { was = false; return road(b.s).m < -.05 || corner(b.s) && road(b.s).m < .1; }
      if (!was || b.t > look) {
        was = true; look = b.t + .25; let best = -1e9;
        for (let w = 0; w < 2.8; w += .05) { const c = { ...b }; let t = 0, first = true; for (; t < 4.6 && !c.done; t += DT) { tick(c, c.air ? !first || t >= w : road(c.s).m < -.05); if (c.land && !c.air) first = false; } const sc = c.s + c.vs * 1.1 + c.boost * 20 - (c.down > 0 ? 40 : 0) - t * 50; if (sc > best) { best = sc; press = b.t + w; } }
        press += lag * (sin(b.s * 91.7) * .5 + .5);
      }
      return b.t >= press;
    };
  }
  function race(pick) { const b = start(), log = []; while (!b.done && b.t < 90) { tick(b, pick(b)); if (b.land) log.push(b.land); } return { t: b.t, flips: b.flips, log }; }
  const upright = b => { const e = b.rot - round(b.rot / TAU) * TAU; return abs(e) < GOOD; };
  return { upright, HILLS, TURNS, FINISH, END, DT, STEP, N, PX, PZ, PA, road, plan, corner, fits, start, tick, rider, race };
}
/* walk on from the day's number until a course fits together and rides well */
function make(day) {
  for (let i = 0; i < 400; i++) {
    const R = build(day * 1009 + i); if (!R.fits()) continue; const best = R.race(R.rider()), nice = best.log.filter(l => l.how === 'perfect' || l.how === 'good').length; if (best.t > 34 || nice < 4) continue;
    R.par = best.t; R.STARS = [0, Math.ceil(best.t * 1.48), Math.ceil(best.t * 1.22)]; R.stars = t => t <= R.STARS[2] ? 3 : t <= R.STARS[1] ? 2 : 1; R.tries = i; return R;
  }
}
/* the day where you are, counted from the first course */
const today = (d = new Date()) => round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 29)) / 864e5) + 1;
return { make, today };
})();
if (typeof module !== 'undefined') module.exports = COURSE;
else { // ?day=12 is the twelfth daily course. numbers from 100000 up are practice
  const DAY = +new URLSearchParams(location.search).get('day') || COURSE.today(); window.RIDE = COURSE.make(DAY); RIDE.day = DAY; }
