/* Downhill: the course and the ride. No drawing in here, so it can be tested in node.
   One seed makes one course, so everyone who rides on the same day gets the same hills and corners. Lengths in metres. */
const COURSE = (() => {
const { cos, sin, atan2, hypot, max, min, abs, exp, round, PI } = Math, TAU = PI * 2, DT = 1 / 120;

/* ---------- the knobs ----------
   every knob is a percentage, and 100 is Balanced. K holds what they work out to */
const KNOBS = {
  top: ['Top speed', 60, 170], pull: ['Acceleration', 50, 170], jump: ['Jump height', 0, 220], hang: ['Hang time', 50, 220],
  spin: ['Spin speed', 30, 200], boost: ['Boost strength', 0, 250], help: ['Landing forgiveness', 50, 220], crash: ['Crash penalty', 0, 200]
};
const PRESETS = {
  Default: { top: 145, pull: 120, jump: 125, hang: 100, spin: 80, boost: 100, help: 90, crash: 70 }, // Terence's, December 30, with the boost his own runs asked for
  Balanced: { top: 100, pull: 100, jump: 100, hang: 100, spin: 100, boost: 100, help: 100, crash: 100 },
  Easy: { top: 85, pull: 90, jump: 90, hang: 125, spin: 85, boost: 110, help: 170, crash: 45 },
  Rocket: { top: 145, pull: 110, jump: 125, hang: 100, spin: 140, boost: 150, help: 140, crash: 70 },
  Moon: { top: 100, pull: 85, jump: 170, hang: 180, spin: 120, boost: 110, help: 170, crash: 80 },
  Pro: { top: 125, pull: 105, jump: 120, hang: 110, spin: 130, boost: 170, help: 65, crash: 140 }
};
const PEDAL = 16, BOUNCE = .42, MUD = .2; /* holding uphill is slow going, so holding all the way never wins */ let K, knobs;
const REACH = 1.8, FULL = 1.8, HALF = 1.3, WHEEL = .9, TANK = 4; // seconds of boost per flip, perfect or not. it burns only while your wheels are on the road
function tune(v) {
  knobs = { ...PRESETS.Balanced, ...v }; const p = {}; for (const k in KNOBS) p[k] = knobs[k] / 100;
  K = {
    FLOAT: 22 / p.hang, DIVE: 46 * p.pull, DRAG: .0066 / p.top ** 2, SPRING: 12 * p.jump, LAUNCH: 27 * (.4 + .6 * p.jump), SPIN: p.spin, // gravity thumb up, thumb down. air drag. the kick off a crest and its cap
    PUSH: 26 * p.boost, CAP: 45.5 * p.top, // how hard boost pushes, and the speed where it runs out of breath
    PERFECT: .2 * p.help, GOOD: .55 * p.help, FRONT: min(2.4, 1.3 * p.help), BACK: min(2.8, 1.7 * p.help), LEVEL: 5 * p.help, DOWN: 1.15 * p.crash // how far off upright you can land, in radians. the front wheel forgives less
  };
}
tune(PRESETS.Default);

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

  const start = () => ({ s: 6, y: road(6).y, v: 5, vs: 5, vy: 0, air: false, up: 0, t: 0, done: false, land: null, rot: 0, spin: 0, rel: 9, flips: 0, hops: 0, down: 0, fall: 1, skid: false, pop: 0, boost: 0 });
  /* one tick.
     thumb down makes you heavy: faster down a slope, slower up one, and it carves a corner instead of skidding.
     let go to leave the ground. how fast you spin is your speed times how late you let go: early keeps speed and turns slowly,
     right at the crest costs speed and whips round.
     thumb down in the air stops the spin where it is and dives, so press when the wheels point at the road */
  function tick(b, hold) {
    b.land = null; b.skid = false; if (!b.done) b.t += DT;
    if (b.down > 0) { b.down -= DT; b.v *= exp(-3.2 * DT); b.s += b.v / hypot(1, road(b.s).m) * DT; b.y = road(b.s).y; b.vs = b.v; b.vy = 0; if (b.down <= 0) b.v = max(b.v, 9); }
    else if (b.air) {
      const g = hold ? K.DIVE : K.FLOAT; b.up += DT; b.vy -= g * DT; b.vs -= K.DRAG * .7 * b.vs * b.vs * DT; b.s += b.vs * DT; b.y += b.vy * DT;
      if (!hold) { if (b.up > .1) b.rot += b.spin * DT; } else { const e = b.rot - round(b.rot / TAU) * TAU; if (abs(e) < REACH) b.rot -= max(-K.LEVEL * DT, min(K.LEVEL * DT, e)); }
      const r = road(b.s); if (b.y <= r.y) touch(b, r);
    } else {
      const g = hold ? K.DIVE : K.FLOAT, r = road(b.s), n = hypot(1, r.m); b.rel = hold ? 0 : b.rel + DT;
      b.v += (-g * r.m / n - K.DRAG * b.v * b.v + max(0, PEDAL - b.v) * 2.6 - (hold && r.m > .05 ? MUD * b.v : 0) + (b.boost > 0 ? K.PUSH * max(0, min(1, (K.CAP - b.v) / 15)) : 0)) * DT; b.boost = max(0, b.boost - DT);
      if (corner(b.s) && b.v > 18) { if (hold) b.v += 9 * DT; else { b.v -= b.v * .55 * DT; b.skid = true; } }
      b.v = max(b.v, 4); b.vs = b.v / n; b.vy = b.vs * r.m; b.s += b.vs * DT;
      if (r.c * b.vs * b.vs < -g) {
        b.air = true; b.up = b.rot = b.hops = 0; const late = max(.3, min(1, 1 - (b.rel - .15) * .9)); b.spin = (3 + 11 * min(1, b.v / 60) * late) * K.SPIN;
        if (!hold && b.v > 16) { b.pop = late; b.vy += K.SPRING * min(1, b.v / 45); } b.vy = min(b.vy, K.LAUNCH); b.y += b.vy * DT;
      } else b.y = road(b.s).y;
    }
    if (!b.done && b.s >= FINISH) { b.t -= (b.s - FINISH) / max(b.vs, 1); b.done = true; }
    return b;
  }
  /* touchdown. two questions: are your wheels under you, and is the road falling away with you */
  function touch(b, r) {
    const n = hypot(1, r.m), was = hypot(b.vs, b.vy), along = (b.vs + b.vy * r.m) / n, off = abs(atan2(b.vy, b.vs) - atan2(r.m, 1)), hit = was * sin(off), smooth = off < .5 && r.m < -.08;
    const flips = round(b.rot / TAU), e = b.rot - flips * TAU, tilt = abs(e), l = { up: b.up, hit, flips, e, boost: 0 }; b.y = r.y; b.land = l;
    if (tilt > (e < 0 ? K.FRONT : K.BACK)) { l.how = 'crash'; b.down = b.fall = K.DOWN; b.boost = 0; b.v = min(was * .55, 24); }
    else if (tilt > K.GOOD) { l.how = e < 0 ? 'front' : 'back'; b.v = max(along, was * .6, 6) * .9; // one wheel: a wobble. with a flip you keep nearly all your speed and still get some boost
      if (flips) { b.v = max(b.v, was * .9); l.boost = flips * WHEEL; b.boost = min(TANK, b.boost + l.boost); b.flips += flips; } }
    else if (!smooth) {
      l.how = 'flat'; l.boost = flips * HALF; b.boost = min(TANK, b.boost + l.boost); b.flips += flips; b.v = flips ? was : max(along, was * .62, 6); // a clean flip sticks and keeps its speed. without one, flat ground costs you and bounces
      if (!flips && hit > 15 && b.hops < 1) { b.hops++; b.vs = b.v / n; b.vy = b.vs * r.m + max(9, hit * BOUNCE); b.y += .02; b.up = b.rot = 0; b.spin *= .5; return; } // boing
    } else { l.how = tilt < K.PERFECT ? 'perfect' : 'good'; l.boost = flips * (l.how === 'perfect' ? FULL : HALF); b.boost = min(TANK, b.boost + l.boost); b.v = was; b.flips += flips; }
    b.air = false; b.up = b.rot = b.hops = 0; b.rel = 9;
  }
  /* a good rider, for ?auto, the first run's hints and setting the stars. at each jump it tries every moment to press and keeps the best */
  function rider(lag = 0) {
    let press = 0, look = 0, was = false;
    return b => {
      if (b.down > 0) return false; if (!b.air) { was = false; return road(b.s).m < -.05 || corner(b.s) && road(b.s).m < .1; }
      if (!was || b.t > look) {
        was = true; look = b.t + .25; let best = -1e9;
        for (let w = 0; w < 2.8; w += .05) { const c = { ...b }; let t = 0, first = true, late = false; for (; t < 4.6 && !c.done; t += DT) { tick(c, c.air ? !first || t >= w : road(c.s).m < -.05); if (c.land && !c.air) { if (first && t < w) late = true; first = false; } } const sc = c.s + c.vs * 1.1 + c.boost * 15 - (c.down > 0 ? 40 : 0) - t * 40; if (sc > best) { best = sc; press = b.t + w; } if (late) break; /* already down by then, so waiting longer changes nothing */ }
        press += lag * (sin(b.s * 91.7) * .5 + .5);
      }
      return b.t >= press;
    };
  }
  /* the best whole run anyone could ride here, by trying every moment to press on every jump and keeping the most promising few. plain = no flips allowed */
  function solve(plain) {
    const roll = b => { while (!b.done && b.t < 60 && !b.air) tick(b, b.down <= 0 && (road(b.s).m < -.05 || corner(b.s) && road(b.s).m < .1)); return b; };
    let few = [{ ...roll(start()), n: 0 }], best = null;
    for (let k = 0; k < 120 && few.length; k++) {
      const next = [];
      for (const from of few) for (let w = 0; w < 3.2; w += .12) {
        const c = { ...from }; let t = 0, l = null; while (c.air && !c.done && t < 7) { tick(c, t >= w); t += DT; if (c.land) l = c.land; } const early = t < w;
        if (!(l && (l.how === 'crash' || plain && l.flips))) { roll(c); if (c.done) { if (!best || c.t < best.t) best = c; } else if (c.air) { c.rank = c.t - c.s / 36 - hypot(c.vs, c.vy) * .022 - c.boost * .35; next.push(c); } }
        if (early) break;
      }
      next.sort((a, b) => a.rank - b.rank); const seen = new Set(); few = [];
      for (const c of next) { const key = [c.s / 6 | 0, c.vs / 4 | 0, c.boost * 2 | 0].join(); if (!seen.has(key)) { seen.add(key); few.push(c); if (few.length > 6) break; } }
    }
    return best || { t: 60, flips: 0 };
  }
  function race(pick) { const b = start(), log = []; while (!b.done && b.t < 90) { tick(b, pick(b)); if (b.land) log.push(b.land); } return { t: b.t, flips: b.flips, log }; }
  /* would holding from this very moment put both wheels down? the ring under the bike shows it */
  const safe = b => { const c = { ...b }; for (let i = 0; i < 900 && !c.done; i++) { tick(c, true); if (c.land) return !['crash', 'front', 'back'].includes(c.land.how); } return true; };
  return { safe, HILLS, TURNS, FINISH, END, DT, STEP, N, PX, PZ, PA, road, plan, corner, fits, start, tick, rider, race, solve };
}
/* walk on from the day's number until a course fits together and flipping is worth it there. always judged on Default, so the knobs never change the course */
function make(day) {
  const mine = knobs; tune(PRESETS.Default); let R;
  for (let i = 0; i < 400 && !R; i++) { const c = build(day * 1009 + i); if (!c.fits()) continue; const best = c.solve(); if (best.t > 30 || best.flips < 4 || c.solve(true).t - best.t < .8) continue; R = c; R.tries = i; }
  tune(mine); R.rate = () => rate(R); rate(R); return R;
}
/* what a great run is here with these knobs, with and without flips. sets the stars */
function rate(R) {
  const best = R.solve(), plain = R.solve(true); R.par = min(best.t, plain.t); R.flips = best.flips; R.plain = plain.t; R.good = best.t;
  R.STARS = [0, Math.ceil(R.par * 1.48), Math.ceil(R.par * 1.28)]; R.stars = t => t <= R.STARS[2] ? 3 : t <= R.STARS[1] ? 2 : 1;
}
/* the day where you are, counted from the first course */
const today = (d = new Date()) => round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 29)) / 864e5) + 1;
return { VERSION: 6, /* bump when the physics change, so old recorded runs are read with the right rules */ make, today, tune, KNOBS, PRESETS, get knobs() { return knobs; }, TANK };
})();
if (typeof module !== 'undefined') module.exports = COURSE;
else { // ?day=12 is the twelfth daily course. numbers from 100000 up are practice
  const DAY = +new URLSearchParams(location.search).get('day') || COURSE.today(); window.RIDE = COURSE.make(DAY); RIDE.day = DAY; }
