/* Downhill: thumb, camera, clock.
   Test switches: ?auto rides itself, ?go skips the title, ?s=440 starts that far along, ?film waits for STEP(seconds). */
(() => {
const T = THREE, R = RIDE, W = WORLD, $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), { min, max, exp, atan, hypot, PI } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, AUTO = Q.has('auto'), cv = $('c');
const G = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); G.shadowMap.enabled = true; G.shadowMap.type = T.PCFSoftShadowMap; G.toneMapping = T.NeutralToneMapping;
const cam = new T.PerspectiveCamera(60, 1, .3, 3200); let ratio = min(devicePixelRatio || 1, 2);
function size() { G.setPixelRatio(ratio); G.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; } addEventListener('resize', size); size();
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('downhill.' + k); localStorage.setItem('downhill.' + k, v); } catch (e) {} };

let b, state = 'title', hold = false, lean = 0, pitch = 0, squash = 0, tuck = 0, spin = 0, run = 0, kick = 0, over = 0, acc = 0, last = 0, slow = 0, learnt = !!store('best');
const eye = new T.Vector3(), look = new T.Vector3(); let eyeY = 0, lookY = 0;
const bits = Array.from({ length: 40 }, () => ({ t: 1, p: new T.Vector3(), v: new T.Vector3() })); let bit = 0;
const fmt = t => t.toFixed(1);
function reset() { b = R.start(); if (Q.has('s')) { b.s = +Q.get('s'); b.y = R.road(b.s).y; b.v = +Q.get('v') || 24; } lean = squash = tuck = run = kick = over = acc = 0; pitch = atan(R.road(b.s).m); snap(); }
function snap() { aim(); eyeY = eye.y; lookY = look.y;  }
/* the camera rides the same road a few metres back, so it turns the corner after you do and never enters a wall */
function aim() {
  const back = 7.2 + min(b.v, 42) * .05, p = R.plan(b.s - back), q = R.plan(b.s + (innerWidth < innerHeight ? 2.5 : 6)); // a narrow screen has to stay closer to the bike
  /* it tips only part of the way with the hill. tip all the way and a cliff looks like a flat road */
  const ey = max(b.y - .4, R.road(b.s - back).y, R.road(b.s - back / 2).y) + 2.9, tilt = max(-.72, min(.2, atan(R.road(b.s + 9).m * .5 + R.road(b.s - 2).m * .5) * .66 - .15 - max(0, b.y - R.road(b.s).y) * .022));
  eye.set(p.x, ey, p.z); look.set(q.x, tilt, q.z);
}
function go() { reset(); state = 'ride'; $('title').classList.add('off'); $('end').classList.add('off'); $('hud').classList.remove('off'); hint(''); }
function puff(n, power) { for (let i = 0; i < n; i++) { const d = bits[bit = (bit + 1) % 40]; d.t = 0; d.p.copy(W.beside(b.s, (Math.random() - .5) * .8, .1)); d.v.set((Math.random() - .5) * power, Math.random() * power * .5, (Math.random() - .5) * power); } }
let said = ''; function hint(t) { if (t !== said) { said = t; $('hint').textContent = t; $('hint').classList.toggle('show', !!t); } }

function press(e) { if (e && e.target.closest && e.target.closest('button')) return; SOUND.wake(); if (state === 'title') go(); else if (state === 'end' && over > .7) { go(); } hold = true; }
const lift = () => { hold = false; };
addEventListener('pointerdown', press); addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('blur', lift);
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => { if (e.code === 'KeyR' && state !== 'title') return go(); if (!['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'Enter'].includes(e.code)) return; if (e.target.closest('button') && e.code !== 'ArrowUp') return; e.preventDefault(); if (!e.repeat) press(); }); addEventListener('keyup', lift);
$('again').onclick = $('retry').onclick = e => { SOUND.wake(); e.currentTarget.blur(); go(); };
const mute = () => { $('mute').classList.toggle('no', !SOUND.on); $('mute').setAttribute('aria-pressed', !SOUND.on); }; $('mute').onclick = e => { SOUND.toggle(); mute(); e.currentTarget.blur(); }; mute();

function finish() {
  state = 'end'; over = 0; const n = R.stars(b.t), best = +store('best') || 1e9, fresh = b.t < best - .04; if (fresh) store('best', b.t); learnt = true; hint('');
  $('final').textContent = fmt(b.t); [...$('stars').children].forEach((s, i) => { s.classList.toggle('on', i < n); }); $('stars').setAttribute('aria-label', n + ' of 3 stars');
  $('note').textContent = (fresh ? (best < 1e9 ? 'Your best yet' : '') : 'Best ' + fmt(best)); $('next').textContent = n < 3 ? `${n + 1} stars at ${fmt(R.STARS[n])}` : ''; $('end').classList.remove('off'); $('hud').classList.add('off'); SOUND.end(n);
}
const pilot = () => { const r = R.road(b.s); return b.air ? R.road(b.s + b.vs * .25).m < -.1 || b.y - r.y > 6 : r.m < -.05; };

function step(dt) {
  if (AUTO && state === 'ride') hold = pilot();
  if (state === 'ride') {
    acc += dt;
    while (acc >= R.DT) {
      acc -= R.DT; R.tick(b, hold);
      if (b.land && b.land.up > .2) { const l = b.land; squash = min(1, .25 + l.hit * .05); run = l.clean ? run + 1 : 0; if (l.clean) kick = 1; puff(l.clean ? 14 : 7, l.clean ? 5 : 3); SOUND.land(l.clean, l.hit, run - 1); }
      if (b.done) { finish(); break; }
    }
    if (!learnt) { const m = R.road(b.s).m, far = b.s < 230; hint(!far ? '' : b.air ? (R.road(b.s + b.vs * .3).m < -.12 ? 'Hold to land' : '') : m < -.12 ? 'Hold' : m > .1 || R.road(b.s + 6).m > .1 ? 'Let go' : ''); }
  } else if (state === 'end') { // roll out to the railing
    over += dt; const room = max(0, R.END - 9 - b.s); b.v = min(b.v, max(0, room * 1.5)); b.vs = b.v; b.s += b.v * dt; b.air = false; b.y += (R.road(b.s).y - b.y) * min(1, dt * 12);
  }
  if (state !== 'title') SOUND.ride(b.air ? hypot(b.vs, b.vy) : b.v, b.air, hold, dt);
}

const m4 = new T.Matrix4(), q4 = new T.Quaternion(), s3 = new T.Vector3();
function draw(dt, show = true) {
  const p = R.plan(b.s), r = R.road(b.s), ease = k => 1 - exp(-k * dt), bend = (R.plan(b.s + 2).a - R.plan(b.s - 1).a) / 3, v = b.air ? b.vs : b.v;
  lean += (max(-.58, min(.58, bend * v * .22)) - lean) * ease(9); pitch += ((b.air ? max(-.7, min(.6, atan(b.vy / b.vs) * .8 + .08)) : atan(r.m)) - pitch) * ease(b.air ? 5 : 22); tuck += ((hold && state === 'ride' ? 1 : 0) - tuck) * ease(12); squash *= exp(-9 * dt); kick *= exp(-4 * dt);
  W.bike.position.set(p.x, b.y, p.z); W.bike.rotation.set(pitch, -p.a, 0, 'YXZ'); W.body.rotation.z = -lean; W.body.scale.setScalar(1.25); W.rider.rotation.x = -.62 * tuck; W.rider.position.y = .98 - squash * .28 + (b.air ? .1 : 0); W.rider.scale.y = 1 - squash * .25; spin -= v * dt / .45; for (const w of W.wheels) w.rotation.x = spin;
  /* a ring on the road under a jump, so you can read where you will land */
  const high = b.y - r.y; W.blob.visible = b.air && high > .5; W.blob.position.set(p.x, r.y + .06, p.z); W.blob.quaternion.copy(W.face(b.s)).multiply(q4.setFromAxisAngle(s3.set(1, 0, 0), -PI / 2)); W.blob.scale.setScalar(1 + high * .12); W.blob.material.opacity = min(.9, high * .4);
  bits.forEach((d, i) => { d.t += dt * 1.9; d.v.y -= 6 * dt; d.p.addScaledVector(d.v, dt); const k = d.t < 1 ? .16 * (1 - d.t) : 0; W.dust.setMatrixAt(i, m4.makeScale(k, k, k).setPosition(d.p)); }); W.dust.instanceMatrix.needsUpdate = true;
  aim(); eyeY += (eye.y - eyeY) * ease(9); lookY += (look.y - lookY) * ease(6); eyeY = max(eyeY, R.road(b.s - 7).y + 1.6); eye.y = eyeY - (calm ? 0 : squash * .35); look.y = eye.y + hypot(look.x - eye.x, look.z - eye.z) * Math.tan(lookY);
  cam.position.copy(eye); cam.lookAt(look); if (!calm) cam.rotateZ(-lean * .1); cam.fov = (cam.aspect < 1 ? 66 : 50) + (calm ? 0 : min(v, 42) * .26 + kick * 5); cam.updateProjectionMatrix();
  W.sky.position.copy(eye); W.sun.target.position.set(p.x, r.y, p.z).addScaledVector(s3.set(Math.sin(p.a), 0, -Math.cos(p.a)), 26); W.sun.position.copy(W.sun.target.position).addScaledVector(W.SUN, 130);
  if (state === 'ride') { const t = fmt(b.t); if ($('time').textContent !== t) $('time').textContent = t; }
  if (show) G.render(W.S, cam);
}
function frame(now) { const dt = min(.05, (now - last) / 1000 || .016); last = now; /* drop detail on a phone that cannot keep up */ slow = slow * .97 + dt * .03; if (state === 'ride' && b.t > 3 && slow > .024 && ratio > 1.25) { ratio = max(1.25, ratio - .35); slow = .016; size(); } step(dt); draw(dt); requestAnimationFrame(frame); }
reset(); if (Q.has('go')) go(); if (Q.has('film')) window.STEP = (dt, show, h) => { if (h !== undefined) hold = h; step(dt); draw(dt, show); }; else requestAnimationFrame(frame);
if (Q.has('auto') || Q.has('s') || Q.has('film')) window.PEEK = () => ({ state, s: b.s, t: b.t, v: b.v, air: b.air, calls: G.info.render.calls, tris: G.info.render.triangles });
})();
