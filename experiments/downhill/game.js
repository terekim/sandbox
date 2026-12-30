/* Downhill: thumb, camera, clock.
   Test switches: ?auto rides itself, ?go skips the title, ?s=440 starts that far along, ?day=12 rides that day's course, ?film waits for STEP(seconds), ?view=0 to 2 picks a camera. */
/* cameras: degrees above the street, degrees round to its right, and how many metres fit across a phone */
const CORNER = { up: 43, round: 34, wide: 21, lead: 10 }, SIDE = { up: 26, round: 64, wide: 25, lead: 13 }, HILL = { up: 36, round: 30, wide: 26, lead: 28 }, BEND = { up: 42, round: 26, wide: 25, lead: 20 };
/* Mix rides the hills from the side, where you can read the crest, and drops in behind you for the corners.
   a phone held upright gets its own pair, HILL and BEND: further behind and looking further on, so the road runs up the tall screen and you see about as far ahead as someone playing sideways */
const VIEWS = [{ name: 'Mix' }, { name: 'Side', ...SIDE }, { name: '45°', ...CORNER }], MIX = 0;
(() => {
const T = THREE, R = RIDE, W = WORLD, $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), { min, max, exp, atan, hypot, PI } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, AUTO = Q.has('auto'), cv = $('c');
const G = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); G.shadowMap.enabled = true; G.shadowMap.type = T.PCFSoftShadowMap; G.toneMapping = T.NeutralToneMapping;
const cam = new T.PerspectiveCamera(24, 1, 8, 4200); let ratio = min(devicePixelRatio || 1, 2);
let wide = 0; function size() { wide = $('tune').hidden || innerWidth < 700 ? innerWidth : innerWidth - 320; cv.style.width = wide + 'px'; G.setPixelRatio(ratio); G.setSize(wide, innerHeight, false); cam.aspect = wide / innerHeight; } addEventListener('resize', size); size();
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('downhill2.' + k); localStorage.setItem('downhill2.' + k, v); } catch (e) {} };

let b, state = 'title', hold = false, lean = 0, pitch = 0, squash = 0, tuck = 0, spin = 0, run = 0, kick = 0, over = 0, acc = 0, last = 0, learnt = !!store('learnt'), wob = 0, perfect = 0, coach = R.rider();
const daily = R.day < 1e5,  ORANGE = new T.Color('#ff7a2f'), WHITE = new T.Color('#ffffff');
let near = 1, view = +(Q.get('view') || store('lens') || 0) % 3, turn = 0, tip = 0, zoom = 1, flipped = 0, float = 0; const eye = new T.Vector3(), look = new T.Vector3(), goal = new T.Vector3();
const SIZE = 4;
const bits = Array.from({ length: 90 }, () => ({ t: 1, hot: false, p: new T.Vector3(), v: new T.Vector3() })); let bit = 0;
const fmt = t => t.toFixed(1);
/* ---------- the run recorder ----------
   every thumb press by physics step, so a run can be ridden again exactly by runs.js, and how each landing went. it stays on this device until Copy my runs */
const KEEP = 60; let rec = null;
const runs = () => { try { return JSON.parse(store('runs6')) || []; } catch (e) { return []; } };
function record() { rec = AUTO || Q.has('s') ? null : { n: 0, was: false, at: 0, press: [], lands: [], dials: '', tuned: [] }; }
function jot() {
  if (!rec) return; const d = dials('-'); if (d !== rec.dials) { rec.dials = d; rec.tuned.push(rec.n + '@' + d); }
  if (hold !== rec.was) { rec.press.push((rec.n - rec.at).toString(36)); rec.at = rec.n; rec.was = hold; } rec.n++;
}
function note(l) { if (rec && l && l.up > .2) rec.lands.push(l.how + ' ' + l.flips + ' ' + Math.round(l.e * 57.3) + ' ' + b.t.toFixed(1)); }
function file(end) {
  if (rec && rec.n > 120) store('runs6', JSON.stringify([...runs(), ['v' + COURSE.VERSION, 'day ' + R.day, rec.tuned.join(' '), VIEWS[view].name, innerWidth + 'x' + innerHeight + (matchMedia('(pointer: coarse)').matches ? ' touch' : ' keys') + (frames ? ' ' + Math.round(pace()) + 'fps worst ' + Math.round(worst * 1000) + 'ms' : ''), end, b.t.toFixed(2), Math.round(b.s), rec.lands.join(','), rec.press.join('.')].join('|')].slice(-KEEP)));
  rec = null; count();
}
function count() { const n = runs().length; $('runs').textContent = n ? `Copy my runs (${n})` : 'No runs yet'; $('runs').disabled = !n; }
addEventListener('pagehide', () => { if (state === 'ride') file('left'); });
/* ---------- ghosts ----------
   your own finished runs on this course with these knobs, ridden again from their presses: the best one and the three latest others */
let ghosts = [], haunt = store('ghosts') !== '0', rival = null, split = 0, shown = 0;
const past = () => runs().map(l => l.split('|')).filter(q => q[0] === 'v' + COURSE.VERSION && q[1] === 'day ' + R.day && q[2] === '0@' + dials('-') && q[5] === 'finished').map(q => ({ t: +q[6], press: q[9] }));
function summon() {
  for (const g of ghosts) g.look.free(); ghosts = []; rival = null; split = 0; shown = 0; $('gap').className = ''; if (!haunt || Q.has('s')) return;
  const all = past(), best = all.reduce((a, q) => !a || q.t < a.t ? q : a, null); if (!best) return; const pick = [best, ...all.filter(q => q !== best).slice(-3)];
  ghosts = pick.map((q, i) => { let at = 0; return { flip: new Set((q.press || '').split('.').map(p => at += parseInt(p, 36))), n: 0, hold: false, b: R.start(), acc: 0, float: 0, pitch: 0, side: [2.1, -2.1, 3.6, -3.6][i], look: W.ghost(i ? '#5f8fb4' : '#0b6fc2', i ? .42 : .7, (i ? '' : 'Best ') + fmt(q.t)) }; });
  /* when the best run passed each metre, for the gap you see at the bottom of every hill */
  const g = { ...ghosts[0], b: R.start() }; rival = []; while (!g.b.done && g.b.t < 90) { pedal(g); const m = Math.floor(g.b.s); while (rival.length <= m) rival.push(g.b.t); }
}
function pedal(g) { if (g.flip.has(g.n)) g.hold = !g.hold; g.n++; R.tick(g.b, g.hold); }
function chase(dt) {
  for (const g of ghosts) { const q = g.b; if (q.done) { q.v = min(q.v, max(0, (R.END - 9 - q.s) * 1.5)); q.s += q.v * dt; q.air = false; q.y = R.road(q.s).y; q.acc = 0; continue; } g.acc += dt; while (g.acc >= R.DT && !q.done) { g.acc -= R.DT; pedal(g); } }
  const next = R.HILLS.filter((h, i) => i > 2 && i % 2 === 0)[split]; if (rival && next && state === 'ride' && b.s >= next[0] && rival[Math.floor(next[0])]) { const d = b.t - rival[Math.floor(next[0])]; split++; shown = 1.5; $('gap').textContent = (d < 0 ? '−' : '+') + fmt(Math.abs(d)); $('gap').className = d < 0 ? 'on up' : 'on'; }
  if (shown > 0 && (shown -= dt) <= 0) $('gap').classList.remove('on');
}
function float3(dt) {
  for (const g of ghosts) {
    const q = g.b, t = q.done || q.down > 0 ? 0 : min(g.acc, R.DT), s = q.s + q.vs * t, p = R.plan(s), r = R.road(s), y = q.air ? max(r.y, q.y + q.vy * t) : r.y, L = g.look, fall = q.down > 0 ? 1 - q.down / q.fall : 0;
    g.pitch += ((q.air ? max(-.8, min(.7, atan(q.vy / q.vs) * .8)) : atan(r.m)) - g.pitch) * (1 - exp(-(q.air ? 6 : 24) * dt)); g.float += ((q.air && !g.hold && q.up > .35 ? 1 : 0) - g.float) * (1 - exp(-9 * dt));
    const x = p.x + Math.cos(p.a) * g.side, z = p.z + Math.sin(p.a) * g.side; L.all.position.set(x, y + Math.sin(fall * PI) * 3, z); L.all.rotation.set(g.pitch, -p.a, 0); L.all.scale.setScalar(SIZE * .92); L.turn.rotation.x = q.rot + (q.air && !g.hold && q.up > .1 ? q.spin * t : 0) - (q.down > 0 ? 1 - (1 - fall) ** 2 : 0) * PI * 4;
    L.poses[0].visible = g.float <= .5; L.poses[1].visible = g.float > .5; L.tag.position.set(x, y + 9.2, z); L.tag.quaternion.copy(cam.quaternion); 
    /* close by they thin out so they never hide you, and only the best run wears its time, once it has pulled clear */
    const far = hypot(x - W.bike.position.x, y - W.bike.position.y, z - W.bike.position.z), clear = max(0, min(1, (far - 5) / 14)); L.paint.opacity = L.opacity * (.3 + .7 * clear); L.all.visible = state !== 'title'; L.tag.visible = L.all.visible && g === ghosts[0] && clear > .05; L.tag.material.opacity = clear;
  }
}
function reset() { b = R.start(); if (Q.has('s')) { b.s = +Q.get('s'); b.y = R.road(b.s).y; b.v = +Q.get('v') || 24; } lean = squash = tuck = run = kick = over = acc = flipped = float = wob = perfect = 0; coach = R.rider(); pitch = atan(R.road(b.s).m); aim(1); }
/* a long lens, high up and off to the right, that swings round the corner behind you.
   it looks down harder on a drop, or the hill would hide itself */
function aim(k) {
  const tall = wide < innerHeight, soft = f => k === 1 ? 1 : 1 - exp(-f * k);
  const corner = b.s < 20 || b.s > R.FINISH - 15 || R.TURNS.some(([a, l]) => b.s > a - 12 - b.vs * .55 && b.s < a + l + 4); near += ((corner ? 1 : 0) - near) * soft(corner ? 2.6 : 2);
  const V = view !== MIX ? VIEWS[view] : {}, H = tall ? HILL : SIDE; if (view === MIX) for (const n in H) V[n] = H[n] + ((tall ? BEND : CORNER)[n] - H[n]) * near;
  const r = R.road(b.s), high = max(0, b.y - r.y), v = min(60, hypot(b.vs, b.vy)), lead = V.lead, p = R.plan(b.s), q = R.plan(b.s + lead);
  turn += (R.plan(b.s + 5).a - turn) * soft(3.4); tip += (max(0, atan(R.road(b.s + 14).y / 28 - R.road(b.s - 14).y / 28) * -1) - tip) * soft(2.6); zoom += (1 + v / 60 * .28 + high * .02 - zoom) * soft(2.4);
  goal.set(p.x * .35 + q.x * .65, b.y * .6 + r.y * .15 + R.road(b.s + lead).y * .25 + 1, p.z * .35 + q.z * .65);
  look.x += (goal.x - look.x) * soft(14); look.z += (goal.z - look.z) * soft(14); look.y += (goal.y - look.y) * soft(9);
  const D = PI / 180, a = V.up * D + tip * .5, y = V.round * D, across = (tall ? V.wide : V.wide * 1.15 * cam.aspect) * zoom, d = across / 2 / (Math.tan(12 * D) * cam.aspect), room = Math.tan(12 * D) * d * .52 / Math.cos(a), h = Math.cos(a) * d, back = Math.cos(y) * h, right = Math.sin(y) * h, sn = Math.sin(turn), cs = Math.cos(turn);
  look.y = min(max(look.y, b.y + 1 - room), b.y + 1 + room); // however big the jump, the bike stays in the picture
  eye.set(look.x - sn * back + cs * right, look.y + Math.sin(a) * d, look.z + cs * back + sn * right);
}
function go() { if (state === 'ride') file('restarted'); settle(); reset(); summon(); record(); state = 'ride'; $('title').classList.add('off'); $('end').classList.add('off'); $('hud').classList.remove('off'); hint(''); }
function puff(n, power, hot) { for (let i = 0; i < n; i++) { const d = bits[bit = (bit + 1) % 90]; d.t = 0; d.hot = !!hot; d.p.copy(W.beside(b.s, (Math.random() - .5) * .8, .1)); d.v.set((Math.random() - .5) * power, Math.random() * power * .5, (Math.random() - .5) * power); } }
let clock = 0, grind = 0, said = ''; function hint(t) { if (t !== said) { said = t; $('hint').textContent = t; $('hint').classList.toggle('show', !!t); } }

function press(e) { if (e && e.target.closest && e.target.closest('button, #tune')) return; if (paused()) return; SOUND.wake(); if (state === 'title') go(); else if (state === 'end' && over > .7) { go(); } hold = true; }
const lift = () => { hold = false; };
addEventListener('pointerdown', press); addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('blur', lift);
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('touchmove', e => { if (!e.target.closest('#tune')) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { if (e.code === 'KeyR' && state !== 'title') return go(); if (!['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'Enter'].includes(e.code)) return; if (e.target.closest('button, a, input') || paused()) return; e.preventDefault(); if (!e.repeat) press(); }); addEventListener('keyup', lift);
$('again').onclick = $('retry').onclick = e => { SOUND.wake(); e.currentTarget.blur(); go(); };
const mute = () => { $('mute').classList.toggle('no', !SOUND.on); $('mute').setAttribute('aria-pressed', !SOUND.on); }; $('mute').onclick = e => { SOUND.toggle(); mute(); e.currentTarget.blur(); }; mute();

function finish() {
  state = 'end'; over = 0; file('finished'); $('shout').classList.remove('go'); const n = R.stars(b.t), BEST = bestKey(), best = +store(BEST) || 1e9, fresh = b.t < best - .04; if (fresh) store(BEST, b.t); learnt = true; store('learnt', 1); hint('');
  $('final').textContent = fmt(b.t); [...$('stars').children].forEach((s, i) => { s.classList.toggle('on', i < n); }); $('stars').setAttribute('aria-label', n + ' of 3 stars');
  $('tricks').textContent = b.flips ? `${b.flips} flip${b.flips > 1 ? 's' : ''}, ${perfect} perfect` : ''; { const all = past(), place = 1 + all.filter(q => q.t < b.t - .005).length, th = ['th', 'st', 'nd', 'rd'][place % 100 > 10 && place % 100 < 14 ? 0 : place % 10 < 4 ? place % 10 : 0]; $('note').textContent = (fresh ? (best < 1e9 ? 'Your best yet' : '') : 'Best ' + fmt(best)) + (!fresh && all.length > 1 ? `, ${place}${th} of your ${all.length} runs` : ''); } $('next').textContent = n < 3 ? `${n + 1} stars at ${fmt(R.STARS[n])}` : ''; $('end').classList.remove('off'); $('hud').classList.add('off'); SOUND.end(n);
}
function shout(t) { $('shout').textContent = t; $('shout').classList.remove('go'); void $('shout').offsetWidth; $('shout').classList.add('go'); }

function step(dt) {
  if (paused()) return;
  if (AUTO && state === 'ride') hold = coach(b);
  if (state === 'ride') {
    acc += dt;
    while (acc >= R.DT) {
      acc -= R.DT; jot(); R.tick(b, hold);
      const l = b.land; note(l); if (l && l.up > .2) {
        squash = min(1, .35 + l.hit * .025); W.thump(b.s, min(17, 5 + l.hit * .28 + l.up * 2.5)); const ok = l.how === 'perfect' || l.how === 'good'; run = ok ? run + 1 : 0; puff(ok ? 22 : 14, ok ? 11 : 9);
        if (l.how === 'crash') { SOUND.crash(); shout('Ouch'); W.thump(b.s, 15); }
        else if (l.how === 'front' || l.how === 'back') { wob = 1; SOUND.wobble(); if (!l.boost) shout(l.how === 'front' ? 'Front wheel' : 'Back wheel'); }
        else if (b.air) SOUND.boing(l.hit); else SOUND.land(ok, l.hit, run - 1);
        if (l.boost) { if (l.how === 'perfect') perfect += l.flips; SOUND.boost(l.flips); shout((l.how === 'perfect' ? 'Perfect ' : l.how === 'front' || l.how === 'back' ? 'Wobbly ' : '') + (l.how === 'perfect' ? '' : 'Flip ') + (l.flips > 1 ? 'x' + l.flips : '')); }
      }
      if (b.pop) { SOUND.boing(4); puff(6 + b.pop * 10, 6 + b.pop * 5); W.thump(b.s, 6); b.pop = 0; }
      const f = b.air ? (b.rot + .4) / (PI * 2) | 0 : 0; if (f > flipped) SOUND.flip(f); flipped = f;
      if (b.done) { finish(); break; }
    }
    if (b.skid) puff(2, 5); if (b.boost > 0 && !b.air) puff(2, 4, 1); $('bar').classList.toggle('on', b.boost > .02); $('tank').style.transform = `scaleX(${b.boost / COURSE.TANK})`;
    /* holding on a climb is slow, so say so, however many runs you have done */
    const uphill = hold && !b.air && b.down <= 0 && !R.corner(b.s) && R.road(b.s).m > .05; grind = uphill ? grind + dt : 0; if (grind > .15) puff(1, 4);
    const m = R.road(b.s).m, far = b.s < 260; hint(grind > .25 ? 'Let go' : learnt || !far ? '' : b.air ? (coach(b) ? 'Hold to land' : '') : m < -.12 ? 'Hold' : m > .1 || R.road(b.s + 6).m > .1 ? 'Let go' : '');
  } else if (state === 'end') { // roll out to the railing
    over += dt; const room = max(0, R.END - 9 - b.s); b.v = min(b.v, max(0, room * 1.5)); b.vs = b.v; b.s += b.v * dt; b.air = false; b.y += (R.road(b.s).y - b.y) * min(1, dt * 12);
  }
  if (state !== 'title') chase(dt);
  if (state !== 'title') SOUND.ride(b.air ? hypot(b.vs, b.vy) : b.v, b.air, hold, dt);
}

const m4 = new T.Matrix4(), q4 = new T.Quaternion(), s3 = new T.Vector3();
/* physics runs in fixed steps and the screen does not, so draw the bike where it is right now, a sliver past the last step */
function draw(dt, show) {
  const { s, y, rot } = b; if (state === 'ride' && !b.done && b.down <= 0 && !paused()) { const t = min(acc, R.DT); b.s += b.vs * t; if (b.air) { b.y = max(R.road(b.s).y, y + b.vy * t); if (!hold && b.up > .1) b.rot += b.spin * t; } else b.y = R.road(b.s).y; }
  paintWorld(dt, show); b.s = s; b.y = y; b.rot = rot;
}
function paintWorld(dt, show = true) {
  const p = R.plan(b.s), r = R.road(b.s), ease = k => 1 - exp(-k * dt), bend = (R.plan(b.s + 2).a - R.plan(b.s - 1).a) / 3, v = b.air ? b.vs : b.v;
  lean += (max(-.7, min(.7, bend * v * .16)) - lean) * ease(9); pitch += ((b.air ? max(-.8, min(.7, atan(b.vy / b.vs) * .8)) : atan(r.m)) - pitch) * ease(b.air ? 6 : 24); tuck += ((hold && state === 'ride' ? 1 : 0) - tuck) * ease(14); squash *= exp(-7 * dt); kick *= exp(-4 * dt); float += ((b.air && !hold && b.up > .35 ? 1 : 0) - float) * ease(9);
  const rubber = squash * Math.cos((1 - squash) * 7), long = b.air ? min(.22, Math.abs(b.vy) * .006) : 0;
  W.bike.position.set(p.x, b.y, p.z); W.bike.rotation.set(pitch, -p.a, 0, 'YXZ'); W.bike.scale.set(SIZE * (1 + rubber * .28 - long * .4), SIZE * (1 - rubber * .5), SIZE * (1 + rubber * .22 + long)); wob *= exp(-2.6 * dt); clock += dt;
  /* over the bars: one long cartwheel, then back on */
  const fall = b.down > 0 ? 1 - b.down / b.fall : 0, tumble = b.down > 0 ? (1 - (1 - fall) ** 2) : 0; if (b.down > 0) W.bike.position.y += Math.sin(fall * PI) * 3;
  W.flip.rotation.set(b.rot - tumble * PI * 4, b.down > 0 ? Math.sin(fall * PI) * 1.6 : 0, -lean + Math.sin(clock * 24) * wob * .4);
  /* thumb up in the air and the rider lets go of everything but the handlebars */
  const fly = float > .5; W.legs.visible = !fly; W.kick.visible = fly; W.rider.rotation.x = -.62 * tuck - 1.05 * float; W.rider.position.set(0, .98 + float * .5, .24 + float * .12); spin -= v * dt / 1.4; for (const w of W.wheels) w.rotation.x = spin;
  /* a ring on the road under a jump, so you can read where you will land */
  const high = b.y - r.y; W.blob.visible = b.air && high > .5; W.blob.position.set(p.x, r.y + .4, p.z); W.blob.quaternion.copy(W.face(b.s)).multiply(q4.setFromAxisAngle(s3.set(1, 0, 0), -PI / 2)); W.blob.scale.setScalar(3.6 + high * .06); W.blob.material.color.set(!b.air || R.safe(b) ? '#12a566' : '#e8452c'); W.blob.material.opacity = min(.9, high * .4);
  bits.forEach((d, i) => { d.t += dt * 1.9; d.v.y -= 16 * dt; d.p.addScaledVector(d.v, dt); const k = d.t < 1 ? .5 * (1 - d.t) : 0; W.dust.setMatrixAt(i, m4.makeScale(k, k, k).setPosition(d.p)); W.dust.setColorAt(i, d.hot ? ORANGE : WHITE); }); W.dust.instanceColor.needsUpdate = true; W.dust.instanceMatrix.needsUpdate = true;
  W.shake(dt); aim(dt); cam.position.copy(eye); if (!calm) cam.position.y -= rubber * .5; cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); float3(dt);
  s3.set(p.x, b.y + 3, p.z).applyMatrix4(m4.copy(cam.matrixWorld).invert()); Object.assign(W.hole.value, { x: s3.x, y: s3.y, z: -s3.z, w: state === 'end' ? 0 : Math.tan(PI / 15) * .52 });
  W.sky.position.copy(eye); W.sun.target.position.copy(look).setY(r.y); W.sun.position.copy(W.sun.target.position).addScaledVector(W.SUN, 210);
  if (state === 'ride') { const t = fmt(b.t); if ($('time').textContent !== t) $('time').textContent = t; }
  if (show) G.render(W.S, cam);
}
function frame(now) { const raw = (now - last) / 1000 || .016, dt = min(.05, raw); last = now; if (state === 'ride' && raw < 1) { frames++; spent += raw; worst = max(worst, raw); } step(dt); draw(dt); requestAnimationFrame(frame); }
/* a phone that cannot keep up gets less detail, but only between runs, and only if it helps. in power saver a phone holds every page to about 30 frames a second, and less detail buys nothing */
let frames = 0, spent = 0, worst = 0, trial = 0, before = 0;
const pace = () => spent ? frames / spent : 0;
function detail(low) { ratio = min(devicePixelRatio || 1, low ? 1.25 : 2); W.sun.shadow.mapSize.setScalar(low ? 1024 : 2048); if (W.sun.shadow.map) { W.sun.shadow.map.dispose(); W.sun.shadow.map = null; } size(); }
function settle() {
  if (spent > 5) { if (!trial && pace() < 42) { trial = 1; before = pace(); detail(true); } else if (trial === 1) { trial = 2; if (pace() < before * 1.15) detail(false); } }
  frames = spent = worst = 0;
}
function angle() { $('view').textContent = VIEWS[view].name; } angle(); $('view').onclick = e => { view = (view + 1) % 3; store('lens', view); angle(); e.currentTarget.blur(); };
/* ---------- the tuning panel ----------
   beside the game on a wide screen, where you can ride while you tweak. over it on a phone held upright, so the ride waits */
const { KNOBS, PRESETS } = COURSE, same = (a, b) => Object.keys(KNOBS).every(k => a[k] === b[k]);
const dials = by => Object.values(COURSE.knobs).join(by);
function paused() { return !$('tune').hidden && innerWidth < 700; }
function bestKey() { return 'best6.' + R.day + '.' + dials('.'); }
let from = 'Default', rating = 0;
function paint() {
  const k = COURSE.knobs, exact = Object.keys(PRESETS).find(n => same(PRESETS[n], k)); if (exact) from = exact;
  for (const el of $('presets').children) { el.setAttribute('aria-pressed', el.dataset.n === from); el.textContent = el.dataset.n + (el.dataset.n === from && !exact ? ' *' : ''); }
  for (const id in KNOBS) { const el = $('k-' + id), [, lo, hi] = KNOBS[id]; el.value = k[id]; el.style.setProperty('--at', (k[id] - lo) / (hi - lo)); $('v-' + id).textContent = k[id]; }
}
function apply(v, slow) {
  COURSE.tune(v); store('tune5', JSON.stringify({ from, v: COURSE.knobs })); paint(); clearTimeout(rating); $('verdict').classList.add('wait');
  rating = setTimeout(() => { R.rate(); coach = R.rider(); tell(); }, slow ? 350 : 30);
}
function tell() {
  const gain = R.plain - R.good, n = R.flips; $('verdict').classList.remove('wait');
  $('verdict').innerHTML = `<b>${fmt(R.par)}s</b> is a great run on this course` + `<br>${gain > 1 && n ? `Flips save about ${fmt(gain)}s` : gain < -1 ? 'Flipping is slower than riding flat' : 'Flips barely matter here'}`;
}
$('presets').innerHTML = Object.keys(PRESETS).map(n => `<button data-n="${n}">${n}</button>`).join('');
$('presets').onclick = e => { const n = e.target.dataset.n; if (n) { from = n; apply(PRESETS[n]); e.target.blur(); } };
$('knobs').innerHTML = Object.entries(KNOBS).map(([id, [name, lo, hi]]) => `<label for="k-${id}">${name}<output id="v-${id}"></output><input id="k-${id}" type="range" min="${lo}" max="${hi}" step="5"></label>`).join('');
$('knobs').oninput = e => apply({ ...COURSE.knobs, [e.target.id.slice(2)]: +e.target.value }, true);
$('knobs').onchange = e => { if (matchMedia('(pointer: fine)').matches) e.target.blur(); }; // so the space bar goes back to riding
const panel = open => { $('tune').hidden = !open; $('open').setAttribute('aria-expanded', open); document.body.classList.toggle('tuning', open); hold = false; size(); if (open) tell(); };
$('open').onclick = e => { panel($('tune').hidden); e.currentTarget.blur(); }; $('done').onclick = e => { e.currentTarget.blur(); panel(false); };
async function copy(el, text, back) { let ok = true; try { await navigator.clipboard.writeText(text); } catch (x) { ok = false; prompt('Copy this', text); } if (ok) { el.textContent = 'Copied'; setTimeout(back, 1400); } }
$('runs').onclick = () => copy($('runs'), 'Downhill runs\n' + runs().join('\n'), count);
const spook = () => { $('haunt').textContent = haunt ? 'Ghosts on' : 'Ghosts off'; $('haunt').setAttribute('aria-pressed', haunt); }; spook();
$('haunt').onclick = () => { haunt = !haunt; store('ghosts', haunt ? '1' : '0'); spook(); if (!haunt) summon(); };
$('copy').onclick = () => { const u = new URL(location.href.split('?')[0]); if (Q.get('day')) u.searchParams.set('day', Q.get('day')); u.searchParams.set('tune', Object.values(COURSE.knobs).join('-')); copy($('copy'), u.href, () => { $('copy').textContent = 'Copy settings link'; }); };
{ /* a shared link wins, then whatever you left it on */
  let v = null; const link = (Q.get('tune') || '').split('-').map(Number), ids = Object.keys(KNOBS); if (link.length === ids.length && link.every(isFinite)) v = Object.fromEntries(ids.map((k, i) => [k, max(KNOBS[k][1], min(KNOBS[k][2], link[i]))]));
  else try { const o = JSON.parse(store('tune5')); if (o && ids.every(k => isFinite(o.v[k]))) { v = o.v; if (PRESETS[o.from]) from = o.from; } } catch (x) {}
  if (v && !same(v, COURSE.knobs)) { COURSE.tune(v); R.rate(); } paint(); }
{ const d = new Date(2026, 11, 28 + R.day); $('day').textContent = daily ? d.toLocaleDateString('en', { month: 'long', day: 'numeric' }) : 'Practice'; }
$('back').hidden = daily; $('back').onclick = () => { location.search = ''; };
$('other').onclick = () => { location.search = (Q.has('tune') ? '?tune=' + Q.get('tune') + '&' : '?') + 'day=' + (1e5 + (Math.random() * 9e5 | 0)); };
count(); size(); reset(); if (Q.has('go')) go(); if (Q.has('film')) window.STEP = (dt, show, h) => { if (h !== undefined) hold = h; step(dt); draw(dt, show); }; else requestAnimationFrame(frame);
if (Q.has('auto') || Q.has('s') || Q.has('film')) window.SPOT = () => { const p = W.bike.getWorldPosition(new T.Vector3()); p.y += 2; p.project(cam); const g = new T.Vector3(); W.blob.getWorldPosition(g); return [p.x, p.y, g.project(cam).y]; }, window.BIKE = () => b, window.PEEK = () => ({ state, s: b.s, t: b.t, v: b.v, air: b.air, calls: G.info.render.calls, tris: G.info.render.triangles });
})();
