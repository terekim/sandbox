/* NYC Pigeons: the round, the flocks, the camera.
   One rule decides every fight: a bird changes hats when more rivals than friends stand around it.
   Birds far from their leader count for less.
   So a big flock wins head on, and loses its tail when an alley strings it out.
   Test switches: ?auto plays itself, ?flock=200 starts you with that many, ?t=20 sets the seconds, ?go skips the title. */
(() => {
const T = THREE, C = CITY, $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const { clamp } = C, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), mix = (a, b, t) => a + (b - a) * t;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, AUTO = Q.has('auto');
const ROUND = +Q.get('t') || 90, MAX = 320, STRAYS = 46;

/* ---------- stage ---------- */
const cv = $('c'), G = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
G.shadowMap.enabled = true; G.shadowMap.type = T.PCFSoftShadowMap; G.toneMapping = T.NeutralToneMapping; G.toneMappingExposure = 1.02; G.localClippingEnabled = true;
let ratio = Math.min(devicePixelRatio || 1, 2);
const S = new T.Scene(); S.background = new T.Color('#e9b98c'); S.fog = new T.Fog('#e9b98c', 50, 200);
const cam = new T.PerspectiveCamera(24, 1, 5, 400);
S.add(new T.HemisphereLight('#c9d8f2', '#d9a47c', 2.1));
const sun = new T.DirectionalLight('#ffddb0', 3.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .035; sun.shadow.bias = -.0005; S.add(sun, sun.target);
const SUN = new T.Vector3(-.62, .86, .5).normalize();
function size() { G.setPixelRatio(ratio); G.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size);

/* ---------- flocks ---------- */
const FL = [['You', '#e2382c'], ['Brooklyn', '#2b6fd6'], ['Queens', '#ffc31f'], ['The Bronx', '#2fa35c']].map(([name, hex], i) => {
  const c = new T.Color(hex); return { i, name, hex, r: c.r, g: c.g, b: c.b, lead: -1, n: 0, vx: 0, vz: 0, ix: 0, iz: 0, home: null, goal: null, next: 0, back: 0, field: null, way: null, peak: 0, stuck: 0 };
});
const START = [[4, 9.4], [-17.5, -14.5], [23, -13], [-17, 14.5]];
const TINT = [[1, 1, 1], [1, 1, 1], [.74, .77, .84], [.56, .58, .66], [1.35, 1.32, 1.28], [1.12, .9, .74]];

/* ---------- birds ---------- */
const f32 = n => new Float32Array(n);
const on = new Uint8Array(MAX), fk = new Int8Array(MAX).fill(-1), X = f32(MAX), Z = f32(MAX), Y = f32(MAX), VX = f32(MAX), VZ = f32(MAX), YAW = f32(MAX), PH = f32(MAX), WK = f32(MAX), HOP = f32(MAX), HV = f32(MAX), HAT = f32(MAX), SQ = f32(MAX).fill(1), PRESS = f32(MAX), COOL = f32(MAX), PECK = f32(MAX), NP = f32(MAX), FT = f32(MAX), FX = f32(MAX), FZ = f32(MAX), TX = f32(MAX), TZ = f32(MAX), FD = f32(MAX), FLAP = f32(MAX), SC = f32(MAX), PW = f32(MAX).fill(1), FAR = f32(MAX), ARC = new Uint8Array(MAX), TN = new Uint8Array(MAX);
const BM = CROWD.birds(MAX, S), PM = CROWD.people(20, S);
const free = () => { for (let i = 0; i < MAX; i++) if (!on[i]) return i; return -1; };
function spawn(x, z, f = -1, fly = false, delay = 0) {
  const i = free(); if (i < 0) return -1;
  on[i] = 1; fk[i] = f; X[i] = x; Z[i] = z; VX[i] = VZ[i] = HOP[i] = HV[i] = PRESS[i] = PECK[i] = WK[i] = FLAP[i] = 0; YAW[i] = rnd(6.3); PH[i] = rnd(6.3); NP[i] = rnd(2); SC[i] = rnd(.92, 1.06); TN[i] = rnd(TINT.length); HAT[i] = f < 0 ? -1 : 9; COOL[i] = .6; SQ[i] = 1; FT[i] = FAR[i] = ARC[i] = 0;
  if (fly) { const a = rnd(6.3), d = rnd(9, 13); FX[i] = x + Math.cos(a) * d; FZ[i] = z + Math.sin(a) * d; TX[i] = x; TZ[i] = z; FD[i] = rnd(1.1, 1.5); FT[i] = FD[i] + delay; X[i] = FX[i]; Z[i] = FZ[i]; Y[i] = 9; YAW[i] = Math.atan2(TX[i] - FX[i], TZ[i] - FZ[i]); }
  return i;
}
function openSpot(far = 0) {
  for (let k = 0; k < 60; k++) {
    const x = rnd(C.WALK.x0, C.WALK.x1), z = rnd(C.WALK.z0, C.WALK.z1); if (C.dist(x, z) < .75) continue;
    if (Math.abs(x) > 14 && Math.abs(x) < 21 && rnd() < .5) continue; if (Math.abs(z) > 11 && Math.abs(z) < 18 && rnd() < .5) continue;
    if (far && FL.some(f => f.lead >= 0 && Math.hypot(X[f.lead] - x, Z[f.lead] - z) < far)) continue;
    return [x, z];
  } return [6, 9];
}
function cluster(x, z, n, fly, delay = 0) { for (let k = 0; k < n; k++) for (let q = 0; q < 8; q++) { const a = rnd(6.3), r = rnd(.35, .5 + n * .16), u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (C.dist(u, v) > .25 && u > C.WALK.x0 && u < C.WALK.x1 && v > C.WALK.z0 && v < C.WALK.z1) { spawn(u, v, -1, fly, delay + rnd(.5)); break; } } }

/* ---------- walking distance, so nobody is stuck behind a building ---------- */
const FC = .5, FW = Math.ceil(51 / FC), FH = Math.ceil(45 / FC), FXO = -25, FZO = -22, wall = new Uint8Array(FW * FH), queue = new Int32Array(FW * FH * 2), inq = new Uint8Array(FW * FH);
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
const cell = (x, z) => clamp(Math.round((z - FZO) / FC), 1, FH - 2) * FW + clamp(Math.round((x - FXO) / FC), 1, FW - 2);
function flood(F, x, z) {
  F.fill(1e6); let k = cell(x, z);
  if (wall[k]) { let b = 9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = k + j * FW + i, d = Math.hypot(i, j); if (q >= 0 && q < wall.length && !wall[q] && d < b) { b = d; k = q; } } if (b === 9) return; }
  let h = 0, t = 0; const L = queue.length; queue[t++] = k; F[k] = 0; inq.fill(0);
  while (h !== t) { const c = queue[h]; h = (h + 1) % L; inq[c] = 0; const d = F[c]; for (const [i, j, w] of NB) { const q = c + j * FW + i; if (wall[q] || (i && j && (wall[c + i] || wall[c + j * FW]))) continue; if (d + w < F[q] - .001) { F[q] = d + w; if (!inq[q]) { inq[q] = 1; queue[t] = q; t = (t + 1) % L; } } } }
}
const dirv = { x: 0, z: 0 };
function downhill(F, x, z) {
  let c = cell(x, z), b = wall[c] ? 1e7 : F[c];
  for (let s = 0; s < 3; s++) { let n = -1; for (const [i, j] of NB) { const q = c + j * FW + i; if (q < 0 || q >= F.length || wall[q] || (i && j && !wall[c] && (wall[c + i] || wall[c + j * FW]))) continue; if (F[q] < b) { b = F[q]; n = q; } } if (n < 0) break; c = n; }
  const dx = FXO + (c % FW) * FC - x, dz = FZO + (c / FW | 0) * FC - z, l = Math.hypot(dx, dz) || 1; dirv.x = dx / l; dirv.z = dz / l; return b;
}
function clear(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .35); for (let k = 1; k < n; k++) if (C.dist(mix(x0, x1, k / n), mix(z0, z1, k / n)) < .16) return false; return true; }

/* ---------- bits that fly off ---------- */
const NF = 150, bits = [], BG = CROWD.loft([[0, 0, -.13, .01, .006], [0, .012, -.04, .04, .01], [0, .012, .05, .045, .01], [0, 0, .14, .012, .005]], 6);
const bm = new T.InstancedMesh(BG, new T.MeshStandardMaterial({ color: '#fff', roughness: .9 }), NF); bm.frustumCulled = false; S.add(bm);
const HG = new T.SphereGeometry(.17, 10, 6, 0, 7, 0, 1.7), hm = new T.InstancedMesh(HG, new T.MeshStandardMaterial({ color: '#fff', roughness: .8 }), 60); hm.frustumCulled = false; hm.castShadow = true; S.add(hm);
const caps = []; let bi = 0, ci = 0; const col = new T.Color();
for (let i = 0; i < NF; i++) bits.push({ t: 9 }); for (let i = 0; i < 60; i++) caps.push({ t: 9 });
function puff(x, y, z, n, c = '#dfe3ea') { for (let k = 0; k < n; k++) { const b = bits[bi]; bm.setColorAt(bi, col.set(rnd() < .3 ? '#8e97a8' : c)); bi = (bi + 1) % NF; const a = rnd(6.3), v = rnd(.7, 2.2); Object.assign(b, { t: 0, L: rnd(.6, 1.2), x, y, z, vx: Math.cos(a) * v, vy: rnd(1.6, 3.4), vz: Math.sin(a) * v, a: rnd(6), s: rnd(.7, 1.3) }); } if (bm.instanceColor) bm.instanceColor.needsUpdate = true; }
function knock(x, y, z, f) { const b = caps[ci]; hm.setColorAt(ci, col.setRGB(f.r, f.g, f.b)); hm.instanceColor.needsUpdate = true; ci = (ci + 1) % 60; const a = rnd(6.3); Object.assign(b, { t: 0, L: .8, x, y, z, vx: Math.cos(a) * 1.8, vy: rnd(3.4, 4.6), vz: Math.sin(a) * 1.8, a: 0, s: 1 }); }
function fly(dt) {
  for (const [A, M] of [[bits, bm], [caps, hm]]) {
    A.forEach((b, i) => { b.t += dt; if (b.t > (b.L || 0)) { M.setMatrixAt(i, C.mat(0, -50, 0, 0, 0, 0, .001)); return; } b.vy -= dt * (M === bm ? 5 : 13); if (M === bm) { b.vx *= 1 - dt * 2.4; b.vz *= 1 - dt * 2.4; b.vy = Math.max(b.vy, -.9); } b.x += b.vx * dt; b.y = Math.max(.08, b.y + b.vy * dt); b.z += b.vz * dt; b.a += dt * 7; M.setMatrixAt(i, C.mat(b.x, b.y, b.z, b.a, b.a * .7, 0, b.s * Math.min(1, (b.L - b.t) * 5))); });
    M.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- people ---------- */
const ND = [[-12.4, -9.4], [12.3, -9.4], [12.3, 9.6], [-12.4, 9.7], [-12.6, -19.7], [12.6, -19.7], [-22.5, -9.6], [-22.5, 9.6], [-22.5, -19.8], [-12.6, 19.6], [12.6, 19.6], [-22.5, 19.8], [22.9, -9.6], [22.9, 9.6], [22.9, 19.6], [22.9, -19.6], [12.3, 4], [8.6, 4], [6, 6.6], [6, 9.3]];
const EG = [[0, 1], [1, 16], [16, 2], [2, 19], [19, 3], [3, 0], [0, 4], [1, 5], [0, 6], [3, 7], [3, 9], [2, 10], [1, 12], [2, 13], [4, 5], [6, 7], [9, 10], [12, 13], [8, 4], [8, 6], [11, 7], [11, 9], [14, 10], [14, 13], [15, 5], [15, 12], [16, 17], [17, 18], [18, 19]];
const LINK = ND.map((_, i) => EG.filter(e => e.includes(i)).map(e => e[0] === i ? e[1] : e[0]));
const P = [], COAT = ['#c9482f', '#2f5a6b', '#e0a93b', '#6b4a63', '#d9cdb6', '#3e6b52', '#d77f6b', '#2f2f3a', '#8a9bb0', '#a86a3a'], PANT = ['#2c3447', '#4a3b34', '#6d6a63', '#23222a', '#8a7a5e'], SKIN = ['#f1c9a5', '#d9a377', '#a96f48', '#7a4b30', '#5b3826'], HAIR = ['#2a1d18', '#4b2f1f', '#7a4a25', '#c28a45', '#8f8c88', '#17130f'];
const foodG = [0, 1, 2].map(CROWD.food), foodM = new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), foods = [];
for (let i = 0; i < 10; i++) { const m = new T.Mesh(foodG[0], foodM); m.visible = false; m.castShadow = true; S.add(m); foods.push({ m, t: -1, x: 0, z: 0 }); }
for (let i = 0; i < 18; i++) {
  const a = i % ND.length, b = LINK[a][rnd(LINK[a].length) | 0], t = rnd(), hold = new T.Mesh(foodG[i % 3], foodM); hold.castShadow = true; S.add(hold);
  P.push({ x: mix(ND[a][0], ND[b][0], t), z: mix(ND[a][1], ND[b][1], t), a, b, v: rnd(1.1, 1.7), yaw: 0, ph: rnd(6), pan: 0, scare: 0, s: rnd(.92, 1.08), has: i % 4 !== 3, hold, kind: i % 3, re: 0, off: rnd(-.45, .45) });
  const put = (k, l) => { col.set(C.pick(l)); PM.A[k].setXYZ(i, col.r, col.g, col.b); }; put('iC', COAT); put('iD', PANT); put('iE', SKIN); put('iF', HAIR);
}
let ran = 0;
function drop(p) {
  const f = foods.reduce((a, b) => (b.t < a.t ? b : a)); f.t = 9; f.m.geometry = foodG[p.kind]; f.m.visible = true; f.x0 = p.x; f.z0 = p.z; f.fall = 0;
  let x = p.x, z = p.z; for (let k = 0; k < 10; k++) { const a = rnd(6.3), u = p.x + Math.cos(a) * 1.1, v = p.z + Math.sin(a) * 1.1; if (C.dist(u, v) > .4) { x = u; z = v; break; } } f.x = x; f.z = z; f.r = rnd(6);
  if (count() < MAX - 14) cluster(x, z, 4 + rnd(3) | 0, true, .35);
}
function folk(dt) {
  P.forEach((p, i) => {
    let near = 0, by = [0, 0, 0, 0], cx = 0, cz = 0;
    each(p.x, p.z, 2.3, b => { if (fk[b] >= 0 && FT[b] <= 0) { near++; by[fk[b]]++; cx += X[b]; cz += Z[b]; } });
    if (near >= 9 && p.scare <= 0) {
      p.scare = rnd(2.6, 3.6); const dx = p.x - cx / near, dz = p.z - cz / near; let best = -9;
      for (const q of [p.a, p.b]) { const ux = ND[q][0] - p.x, uz = ND[q][1] - p.z, l = Math.hypot(ux, uz) || 1, d = (ux * dx + uz * dz) / l + Math.min(l, 4) * .1; if (d > best) { best = d; p.to = q; } } if (p.to === p.a) { p.a = p.b; p.b = p.to; }
      const v = heard(p.x, p.z); SOUND.scream(v); if (by[0] >= near / 2 && live) ran++;
      if (p.has) { p.has = false; p.re = rnd(7, 12); drop(p); }
    } else if (near >= 6 && p.scare > 0) p.scare = Math.max(p.scare, 1);
    p.scare -= dt; p.pan += ((p.scare > 0 ? 1 : 0) - p.pan) * Math.min(1, dt * 9); if (!p.has && (p.re -= dt) < 0) { p.has = true; p.kind = rnd(3) | 0; p.hold.geometry = foodG[p.kind]; }
    let dx = ND[p.b][0] + p.off - p.x, dz = ND[p.b][1] + p.off * .6 - p.z, l = Math.hypot(dx, dz);
    if (l < .5) { const o = LINK[p.b].filter(q => q !== p.a), n = o.length ? o[rnd(o.length) | 0] : p.a; p.a = p.b; p.b = n; dx = ND[n][0] - p.x; dz = ND[n][1] - p.z; l = Math.hypot(dx, dz); }
    const v = mix(p.v, 5.4, p.pan); p.x += dx / l * v * dt; p.z += dz / l * v * dt; push(p, .34);
    const w = Math.atan2(dx, dz), d = Math.atan2(Math.sin(w - p.yaw), Math.cos(w - p.yaw)); p.yaw += d * Math.min(1, dt * 8); p.ph += dt * v * mix(4.4, 3.1, p.pan);
    const y = C.height(p.x, p.z); PM.A.iA.setXYZW(i, p.x, y, p.z, p.yaw); PM.A.iB.setXYZW(i, p.ph, 1, p.pan, p.s);
    p.hold.visible = p.has; if (p.has) { p.hold.position.set(p.x + Math.sin(p.yaw + .9) * .4, y + .95 * p.s, p.z + Math.cos(p.yaw + .9) * .4); p.hold.rotation.set(-.5, p.yaw, 0); p.hold.scale.setScalar(.62); }
  }); PM.set(P.length);
  for (const f of foods) if (f.t > 0) { f.t -= dt; f.fall = Math.min(1, f.fall + dt * 2.2); const k = f.fall; f.m.position.set(mix(f.x0, f.x, k), C.height(f.x, f.z) + (1 - k) * 1 + Math.sin(k * Math.PI) * .9, mix(f.z0, f.z, k)); f.m.rotation.set((1 - k) * 7, f.r, 0); f.m.scale.setScalar(clamp(f.t * 1.5, .001, 1) * 1.15); if (f.t <= 0) f.m.visible = false; }
}
const pt = { x: 0, z: 0 };
function push(o, r) { const d = C.dist(o.x, o.z); if (d < r) { const e = .12, gx = C.dist(o.x + e, o.z) - C.dist(o.x - e, o.z), gz = C.dist(o.x, o.z + e) - C.dist(o.x, o.z - e), l = Math.hypot(gx, gz) || 1; o.x += gx / l * (r - d); o.z += gz / l * (r - d); } o.x = clamp(o.x, C.WALK.x0, C.WALK.x1); o.z = clamp(o.z, C.WALK.z0, C.WALK.z1); }

/* ---------- who is near whom ---------- */
const HW = 54, HH = 48, head = new Int16Array(HW * HH), nxt = new Int16Array(MAX);
const hx = x => clamp(Math.floor(x + 26), 0, HW - 1), hz = z => clamp(Math.floor(z + 23), 0, HH - 1);
function hash() { head.fill(-1); for (let i = 0; i < MAX; i++) if (on[i]) { const k = hz(Z[i]) * HW + hx(X[i]); nxt[i] = head[k]; head[k] = i; } }
function each(x, z, r, fn) { const a = hx(x - r), b = hx(x + r), c = hz(z - r), d = hz(z + r); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (let k = head[j * HW + i]; k >= 0; k = nxt[k]) { const dx = X[k] - x, dz = Z[k] - z; if (dx * dx + dz * dz < r * r) fn(k, dx, dz); } }
const count = () => { let n = 0; for (let i = 0; i < MAX; i++) n += on[i]; return n; };

/* ---------- recruiting ---------- */
let hands = false, live = false, over = false, clock = ROUND, run = 0, runT = 0, time = 0, bump = 0, lost = 0;
const heard = (x, z) => clamp(1.25 - Math.hypot(x - look.x, z - look.z) / (wide * .9), 0, 1);
function hatOn(i, f) {
  const was = fk[i], a = FL[f]; if (was >= 0) { knock(X[i], Y[i] + .75, Z[i], FL[was]); FL[was].n--; if (!was) { lost++; SOUND.lost(); } }
  fk[i] = f; a.n++; HAT[i] = -.02 - rnd(.07); HV[i] = rnd(2.7, 3.4); PRESS[i] = 0; COOL[i] = .9; FLAP[i] = 1; puff(X[i], Y[i] + .4, Z[i], was >= 0 ? 4 : 3);
}
/* a bird loses its hat. it stays put, or bolts across town */
function shed(i, bolt) {
  const f = FL[fk[i]]; knock(X[i], Y[i] + .75, Z[i], f); f.n--; fk[i] = -1; HAT[i] = -1; PRESS[i] = FAR[i] = 0; COOL[i] = bolt ? .3 : 1.6; puff(X[i], Y[i] + .4, Z[i], 4); if (!f.i) { lost++; SOUND.lost(); }
  if (bolt) { const [x, z] = openSpot(7); FX[i] = X[i]; FZ[i] = Z[i]; TX[i] = x; TZ[i] = z; FD[i] = FT[i] = 1 + Math.hypot(x - X[i], z - Z[i]) / 16; ARC[i] = 1; YAW[i] = Math.atan2(x - X[i], z - Z[i]); SOUND.flap(heard(X[i], Z[i]) * .7); }
}
function landed(i) { const f = fk[i]; SQ[i] = .62; if (f === 0) { run = runT > 0 ? run + 1 : 0; runT = .85; bump = 1; SOUND.hat(run); if (navigator.vibrate && !calm) navigator.vibrate(6); } else SOUND.hat(3, heard(X[i], Z[i]) * .25); }
function wipe(f, by) {   // the leader itself was taken
  const i = f.lead; f.lead = -1; f.back = f.i ? 3 : 1.7; hatOn(i, by); FL[by].n += 0; f.n = Math.max(0, f.n);
  for (let k = 0; k < MAX; k++) if (on[k] && fk[k] === f.i) hatOn(k, by);
  if (!f.i) say(FL[by].name + ' got you'); else if (!by) say('You took ' + f.name);
}
function lead(f, x, z, n, fly) { const i = spawn(x, z, f.i, fly); if (i < 0) return; f.lead = i; SC[i] = 1.2; TN[i] = 0; f.n = 1; COOL[i] = 3; f.home = [x, z]; for (let k = 1; k < n; k++) { const a = rnd(6.3), r = .4 + Math.sqrt(k) * .3; let u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (C.dist(u, v) < .2) { u = x; v = z; } if (spawn(u, v, f.i, fly, rnd(.4)) >= 0) f.n++; } }

/* ---------- rivals ---------- */
function think(f) {
  const L = f.lead, x = X[L], z = Z[L]; let best = 0, gx = f.goal ? f.goal[0] : x, gz = f.goal ? f.goal[1] : z, fear = null;
  for (const o of FL) if (o !== f && o.lead >= 0 && o.n > f.n * 1.25 + 2) { const d = Math.hypot(X[o.lead] - x, Z[o.lead] - z); if (d < 5 + Math.sqrt(o.n) * .5 && (!fear || d < fear[2])) fear = [X[o.lead], Z[o.lead], d]; }
  const T0 = (u, v, w) => { const d = Math.hypot(u - x, v - z); let s = w / (d + 3.5); if (fear) s *= clamp((Math.hypot(u - fear[0], v - fear[1]) - 5) / 8, .02, 1); if (f.goal && Math.hypot(u - f.goal[0], v - f.goal[1]) < 1) s *= 1.3; if (s > best) { best = s; gx = u; gz = v; } };
  for (let k = 0; k < 26; k++) { const i = rnd(MAX) | 0; if (!on[i] || FT[i] > .6) continue; let n = 0; if (fk[i] < 0) { each(X[i], Z[i], 2, b => { if (fk[b] < 0) n++; }); T0(X[i], Z[i], n + 1); } else if (fk[i] !== f.i) { let n2 = 0; each(X[i], Z[i], 1.4, b => { if (fk[b] === fk[i]) n2++; }); const o = FL[fk[i]]; if (f.n > 7 && n2 * 1.6 < f.n && (o.n < f.n * .85 || n2 < 4)) T0(X[i], Z[i], (n2 + 2) * (o.i ? .7 : .55)); } }
  for (const o of foods) if (o.t > 1) T0(o.x, o.z, 6);
  if (!best) [gx, gz] = openSpot(); f.goal = [gx, gz]; f.next = rnd(.45, .8); flood(f.way || (f.way = f32(FW * FH)), gx, gz);
}
function steerBot(f, dt) { f.next -= dt; const L = f.lead; if (f.next <= 0 || !f.goal || Math.hypot(X[L] - f.goal[0], Z[L] - f.goal[1]) < .7) think(f); const d = Math.hypot(X[L] - f.goal[0], Z[L] - f.goal[1]); if (d < 1.2) { dirv.x = (f.goal[0] - X[L]) / (d + .1); dirv.z = (f.goal[1] - Z[L]) / (d + .1); } else downhill(f.way, X[L], Z[L]); const k = Math.min(1, dt * 7); f.ix += (dirv.x - f.ix) * k; f.iz += (dirv.z - f.iz) * k; }

/* ---------- one step of the whole street ---------- */
const by = f32(4); let fturn = 0, fwait = 0, refill = 0;
function step(dt) {
  hash(); runT -= dt;
  // each flock's own distance map, one flock per pass
  if ((fwait -= dt) <= 0) { fwait = .06; fturn = (fturn + 1) % 4; const f = FL[fturn]; if (f.lead >= 0) flood(f.field || (f.field = f32(FW * FH)), X[f.lead], Z[f.lead]); }
  for (const f of FL) {
    if (f.lead < 0) { if ((f.back -= dt) <= 0 && !over) { const [x, z] = openSpot(f.i ? 9 : 7); lead(f, x, z, 6 + Math.max(...FL.map(o => o.n)) * .14 | 0, true); if (f.i) f.goal = null; } continue; }
    if (hands) ; else if (f.i || AUTO) { if (live || f.i) steerBot(f, dt); if (over) { f.ix *= .9; f.iz *= .9; } } else if (over || !live) f.ix = f.iz = 0;
    f.top = (5.6 - 1.7 * Math.min(1, f.n / 200)) * (f.i ? .92 : 1) * (live ? 1 : .45); f.peak = Math.max(f.peak, f.n);
  }
  for (let i = 0; i < MAX; i++) if (on[i] && fk[i] >= 0) { const f = FL[fk[i]]; const d = f.lead < 0 ? 0 : Math.hypot(X[i] - X[f.lead], Z[i] - Z[f.lead]), R = .34 * Math.sqrt(f.n); PW[i] = 1 - .8 * clamp((d - R - .9) / 3); FAR[i] = live && d > R * 1.3 + 6 ? FAR[i] + dt : 0; }
  for (let i = 0; i < MAX; i++) {
    if (!on[i]) continue;
    COOL[i] -= dt; FLAP[i] = Math.max(0, FLAP[i] - dt * 2.6); SQ[i] += (1 - SQ[i]) * Math.min(1, dt * 13);
    if (HAT[i] > -1) { const h = HAT[i]; HAT[i] += dt; if (h < .17 && HAT[i] >= .17) landed(i); }
    if (FT[i] > 0) { // still in the air
      FT[i] -= dt; const k = clamp(1 - FT[i] / FD[i]), e = 1 - (1 - k) ** 1.7; X[i] = mix(FX[i], TX[i], e); Z[i] = mix(FZ[i], TZ[i], e); Y[i] = C.height(TX[i], TZ[i]) + (ARC[i] ? Math.sin(k * Math.PI) * 11 : (1 - k) ** 1.5 * 8); FLAP[i] = clamp(1.3 - k * .6, 0, 1); PH[i] += dt * 13; if (FT[i] <= 0) { ARC[i] = 0; SQ[i] = .75; SOUND.flap(heard(X[i], Z[i]) * .5); } continue;
    }
    const f = fk[i], F = f >= 0 ? FL[f] : null, isL = F && F.lead === i; let vx = 0, vz = 0, px = 0, pz = 0;
    by[0] = by[1] = by[2] = by[3] = 0; let touch = -1;
    each(X[i], Z[i], 1.15, (k, dx, dz) => {
      if (k === i || FT[k] > 0) return; const d = Math.hypot(dx, dz) || .001; if (fk[k] >= 0) { by[fk[k]] += PW[k]; if (d < 1.1) touch = fk[k]; }
      const r = .5 * (SC[i] + SC[k]) * .5 + (F && fk[k] >= 0 && fk[k] !== f ? .08 : 0); if (d < r) { const w = isL && fk[k] === f ? 0 : F && FL[f].lead === k ? 1 : .5, q = (r - d) / d * w; px -= dx * q; pz -= dz * q; }
    });
    if (f < 0) { if (touch >= 0 && COOL[i] < 0 && live) { let m = touch; for (let q = 0; q < 4; q++) if (by[q] > by[m]) m = q; hatOn(i, m); } }
    else if (live && COOL[i] < 0) { // the one rule
      let e = -1; for (let q = 0; q < 4; q++) if (q !== f && by[q] && (e < 0 || by[q] > by[e])) e = q;
      if (e >= 0 && !(isL && F.n > 4)) { const w = clamp((FL[e].n / F.n) ** .22, .8, 1.4), s = by[e] * w * (f ? 1 : .85) - by[f] - .4 - PW[i] * .6; PRESS[i] = clamp(PRESS[i] + (s > 0 ? Math.min(s, 3) : -2) * dt * (isL ? 1.5 : 2.4), 0, 2); if (PRESS[i] > 1) { if (isL) { wipe(F, e); continue; } if (rnd() < .5) hatOn(i, e); else { shed(i, 1); continue; } } } else PRESS[i] = 0;
    }
    if (F && !isL && FAR[i] > 2.6) { shed(i, 0); continue; }
    if (isL) { vx = F.ix * F.top; vz = F.iz * F.top; F.vx = VX[i]; F.vz = VZ[i]; }
    else if (F && F.lead >= 0) {
      const L = F.lead, dx = X[L] - X[i], dz = Z[L] - Z[i], d = Math.hypot(dx, dz) || .01, R = .34 * Math.sqrt(F.n) + .45;
      if (d < R) { const k = d / R; vx = F.vx + dx / d * k * .7; vz = F.vz + dz / d * k * .7; const s = Math.hypot(F.vx, F.vz); if (s < .4) { vx = dx / d * Math.max(0, k - .62) * 2; vz = dz / d * Math.max(0, k - .62) * 2; } }
      else { if (d < 5 && clear(X[i], Z[i], X[L], Z[L]) || !F.field) { dirv.x = dx / d; dirv.z = dz / d; } else downhill(F.field, X[i], Z[i]); const s = (F.top * 1.1 + .9) * clamp(.45 + (d - R) * .35, 0, 1), jam = 1 / (1 + 22 * Math.max(0, -(px * dirv.x + pz * dirv.z))); tight = 1 - .62 * clamp((.85 - C.dist(X[i], Z[i])) / .2) * clamp((by[f] - 2) / 4); vx = dirv.x * s * jam * tight; vz = dirv.z * s * jam * tight; }   // birds queue at a gap instead of pouring through
    } else if (!F) { // a stray: mostly pecks, sometimes wanders, always goes to food
      let g = null; for (const o of foods) if (o.t > .5 && Math.hypot(o.x - X[i], o.z - Z[i]) < 6) g = o;
      if (g) { const dx = g.x - X[i], dz = g.z - Z[i], d = Math.hypot(dx, dz); if (d > .55) { vx = dx / d * 2.2; vz = dz / d * 2.2; } else NP[i] = Math.min(NP[i], .1); }
      else if (Math.sin(time * .5 + i * 2.7) > .72) { const a = i * 1.7 + Math.floor(time * .16 + i) * 2.1; vx = Math.sin(a) * .9; vz = Math.cos(a) * .9; }
    }
    const ac = Math.min(1, dt * (isL ? 12 : 8)); VX[i] += (vx - VX[i]) * ac; VZ[i] += (vz - VZ[i]) * ac;
    const pl = Math.hypot(px, pz), pm = Math.min(pl, .09) / (pl || 1); pt.x = X[i] + VX[i] * dt + px * pm * .8; pt.z = Z[i] + VZ[i] * dt + pz * pm * .8;
    for (const c of C.cars) { const ux = pt.x - c.x, uz = pt.z - c.z; if (Math.abs(ux) + Math.abs(uz) > 4) continue; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), a = ux * s + uz * q, b = ux * q - uz * s, l = c.L + .25, w = 1.05; if (Math.abs(a) < l && Math.abs(b) < w) { const e = l - Math.abs(a), g = w - Math.abs(b), na = e < g ? Math.sign(a) * e : 0, nb = e < g ? 0 : Math.sign(b || 1) * g; pt.x += na * s + nb * q; pt.z += na * q - nb * s; if (c.v > .5 && HOP[i] <= 0) { HV[i] = 3; FLAP[i] = 1; } } }
    push(pt, .19); X[i] = pt.x; Z[i] = pt.z;
    // hops
    if (HV[i] || HOP[i] > 0) { HOP[i] += HV[i] * dt; HV[i] -= 15 * dt; if (HOP[i] <= 0) { HOP[i] = 0; HV[i] = 0; } }
    if (over && f === win && HOP[i] <= 0 && rnd() < dt * 2.4) { HV[i] = rnd(2.4, 4); FLAP[i] = 1; }
    Y[i] = C.height(X[i], Z[i]) + HOP[i];
    const sp = Math.hypot(VX[i], VZ[i]); if (sp > .25) { const w = Math.atan2(VX[i], VZ[i]); YAW[i] += Math.atan2(Math.sin(w - YAW[i]), Math.cos(w - YAW[i])) * Math.min(1, dt * 11); }
    WK[i] += (clamp(sp / 1.6) - WK[i]) * Math.min(1, dt * 12); PH[i] += dt * (sp * 5.2 + FLAP[i] * 16); if (sp > 5.8) FLAP[i] = Math.max(FLAP[i], .34);
    // pecking at nothing
    NP[i] -= dt; const still = sp < .35; if (NP[i] < -.5 || !still || (isL && !live)) NP[i] = rnd(.3, 2.6); const pk = NP[i] < 0 && still ? Math.sin(-NP[i] / .5 * Math.PI) : 0; PECK[i] += (pk - PECK[i]) * Math.min(1, dt * 24);
  }
  if (live || !over) { refill -= dt; if (refill <= 0) { refill = .95; let s = 0; for (let i = 0; i < MAX; i++) if (on[i] && fk[i] < 0) s++; if (s < STRAYS && count() < MAX - 24) { const [x, z] = openSpot(4 + Math.sqrt(Math.max(...FL.map(o => o.n))) * .5); cluster(x, z, 3 + rnd(5) | 0, true); } } }
  traffic(dt); folk(dt); fly(dt);
}
function traffic(dt) {
  C.cars.forEach((c, i) => {
    C.road(c.s, c); const s = Math.sin(c.yaw), q = Math.cos(c.yaw), ahead = (x, z, w) => { const ux = x - c.x, uz = z - c.z, a = ux * s + uz * q, b = ux * q - uz * s; return a > 0 && a < c.L + 1.5 && Math.abs(b) < w; };
    let stop = 0; each(c.x + s * 2, c.z + q * 2, 2.6, b => { if (FT[b] <= 0 && ahead(X[b], Z[b], .95)) stop++; }); for (const p of P) if (ahead(p.x, p.z, 1.1)) stop += 5;
    const o = C.cars[(i + 1) % 3], gap = ((o.s - c.s) % C.LOOP + C.LOOP) % C.LOOP; if (gap < 5.4) stop += 9;
    if (stop) { c.wait += dt; if (c.wait > .9 && rnd() < dt * .9) SOUND.honk(heard(c.x, c.z)); } else c.wait = Math.max(0, c.wait - dt * 2);
    const want = stop ? (c.wait > 4 && stop < 9 ? .8 : 0) : 4.6; c.v += (want - c.v) * Math.min(1, dt * (want ? 1.6 : 9)); c.s += c.v * dt; C.road(c.s, c);
    c.me.position.set(c.x, Math.abs(Math.sin(time * 17 + i)) * .012, c.z); c.me.rotation.set(0, c.yaw, 0);
  });
}

/* ---------- drawing ---------- */
function show() {
  const { iA, iB, iC, iD, iE } = BM.A; let n = 0;
  for (let i = 0; i < MAX; i++) if (on[i]) {
    const F = fk[i] >= 0 ? FL[fk[i]] : FL[0], h = HAT[i]; let s = 0, d = 0;
    if (fk[i] >= 0 && h > 0) { if (h < .17) { const k = 1 - h / .17; s = 1.25; d = k * 1.5; } else { const u = h - .17; s = 1 + .42 * Math.exp(-u * 8) * Math.cos(u * 25); } }
    const w = PRESS[i] > .2 ? Math.sin(time * 40 + i) * .1 * PRESS[i] : 0;
    iA.setXYZW(n, X[i], Y[i], Z[i], YAW[i] + w); iB.setXYZW(n, PH[i], WK[i], FLAP[i], s); iC.setXYZW(n, F.r, F.g, F.b, d); const t = TINT[TN[i]]; iD.setXYZW(n, t[0], t[1], t[2], SC[i]); iE.setXY(n, PECK[i], SQ[i]); n++;
  } BM.set(n);
}

/* ---------- camera ---------- */
const look = new T.Vector3(4, 0, 8), dir = new T.Vector3(); let wide = 9, pitch = .5, turn = .62, back = 0;
function camera(dt, snap) {
  const f = FL[0], n = f.n, L = f.lead, k = snap ? 1 : Math.min(1, dt * 3.2);
  let w = 8.4 + Math.sqrt(n) * .98, p = .8, tn = .62; if (!live && !over) { w = innerWidth < innerHeight ? 6.4 : 8.6; p = .5; } if (over) { w = 10 + Math.sqrt(FL[win].n) * .86; p = .62; back += dt; tn = .62 + (calm ? 0 : Math.sin(back * .22) * .3); }
  const T0 = over ? FL[win].lead : L; if (T0 >= 0 && FT[T0] < .8) { const a = over ? 0 : .42; look.x += (X[T0] + VX[T0] * a - look.x) * k; look.z += (Z[T0] + VZ[T0] * a - look.z) * k; }
  look.x = clamp(look.x, -21, 21.5); look.z = clamp(look.z, -19, 18.5);
  const z = snap ? 1 : Math.min(1, dt * 1.7); wide += (w - wide) * z; pitch += (p - pitch) * z; turn += (tn - turn) * z;
  const th = Math.tan(cam.fov * Math.PI / 360), d = Math.max(wide / 2 / (th * cam.aspect), wide * (cam.aspect > 1 ? .6 : .44) / th);
  dir.set(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch));
  // on the title and at the end the words need room, so the birds sit a little off centre
  const lift = over ? -.05 : live ? 0 : .02, vh = d * th * 2; cam.position.copy(look).addScaledVector(dir, d); cam.position.y += .4 + lift * vh; cam.lookAt(look.x, .4 + lift * vh, look.z);
  cam.near = Math.max(1, d * .25); cam.far = d + 150; cam.updateProjectionMatrix(); S.fog.near = d + wide * 1.2; S.fog.far = d + wide * 1.2 + 75;
  const half = Math.min(36, Math.max(wide * cam.aspect * .62, vh / Math.sin(pitch) * .56, wide * .75)), sc = sun.shadow.camera, q = Math.ceil(half);
  if (sc.right !== q) { sc.left = sc.bottom = -q; sc.right = sc.top = q; sc.near = 1; sc.far = 130; sc.updateProjectionMatrix(); }
  const g = q / 128; sun.target.position.set(Math.round(look.x / g) * g, 0, Math.round(look.z / g) * g); sun.position.copy(sun.target.position).addScaledVector(SUN, 60);
}

/* ---------- words on top ---------- */
const cap = (c, p = '#fff3dd') => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 20a11 11 0 0 1 22 0z" fill="${c}"/><rect x="3" y="18.500" width="26" height="7.500" rx="3.700" fill="${c}" style="filter:brightness(.78)"/><circle cx="16" cy="7.500" r="4" fill="${p}"/></svg>`;
const tags = FL.map(f => { const e = document.createElement('div'); e.className = 'tag big' + (f.i ? '' : ' me'); $('tags').append(e); return e; }), v3 = new T.Vector3();
let said; function say(t) { const e = $('note'); e.textContent = t; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); clearTimeout(said); said = setTimeout(() => e.classList.remove('show'), 2000); }
const order = () => FL.slice().sort((a, b) => b.n - a.n || a.i - b.i);
const table = () => order().map(f => `<li class="${f.i ? '' : 'me'}">${cap(f.hex, f.i ? '#fff3dd' : '#dcb98c')}<span>${f.name}</span><b>${f.n}</b></li>`).join('');
let hudT = 0, hudS = '';
function hud(dt) {
  bump = Math.max(0, bump - dt * 5);
  FL.forEach((f, i) => { const e = tags[i]; if (f.lead < 0 || !live) { e.style.opacity = 0; return; } v3.set(X[f.lead], Y[f.lead] + 1.25, Z[f.lead]).project(cam); const x = (v3.x + 1) / 2 * innerWidth, y = (1 - v3.y) / 2 * innerHeight, off = x < -40 || x > innerWidth + 40 || y < 60 || y > innerHeight + 40; e.style.opacity = off ? 0 : 1; const h = f.n + (i ? `<small>${f.name}</small>` : ''); if (e._h !== h) e.innerHTML = e._h = h; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${i ? 1 : (1 + bump * .3).toFixed(3)})`; });
  if ((hudT -= dt) < 0) { hudT = .2; const h = table(); if (h !== hudS) $('ranks').innerHTML = hudS = h; const s = Math.max(0, Math.ceil(clock)), t = (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); if ($('time').textContent !== t) { $('time').textContent = t; if (s <= 10 && live) { $('time').className = 'big low'; SOUND.tick(); } } }
}

/* ---------- the round ---------- */
let win = 0;
function setup() {
  on.fill(0); fk.fill(-1); clock = ROUND; over = false; ran = run = lost = 0; for (const f of foods) { f.t = -1; f.m.visible = false; }
  for (const f of FL) { f.n = f.peak = f.ix = f.iz = f.vx = f.vz = 0; f.goal = null; f.next = 0; lead(f, ...START[f.i], f.i ? 5 : (+Q.get('flock') || 1)); }
  YAW[FL[0].lead] = .75; for (const [x, z, n] of [[5.4, 9.2, 3], [2, 9.3, 3], [9.2, 5.6, 6], [3.2, 4, 6], [12.4, 6, 4], [6, .1, 5], [-1.6, 10, 4]]) cluster(x, z, n);
  for (let k = 0; k < 6; k++) { const [x, z] = openSpot(5); cluster(x, z, 3 + rnd(3) | 0); }
  $('time').className = 'big'; hudT = 0;
}
function go() { if (live) return; live = true; $('title').classList.add('off'); $('end').classList.add('off'); $('hud').classList.remove('off'); $('tags').classList.remove('off'); SOUND.go(); }
function finish() {
  live = false; over = true; back = 0; const o = order(), place = o.indexOf(FL[0]); win = o[0].i; const n = FL[0].n; let best = 0; try { best = +localStorage.getItem('pigeons.best') || 0; if (n > best) localStorage.setItem('pigeons.best', n); } catch (e) {}
  $('count').textContent = n; $('line').textContent = !n ? 'Flockless in New York' : ['Biggest flock in New York', 'Second biggest flock in New York', 'Third biggest flock in New York', 'Smallest flock in New York'][place];
  $('best').textContent = [ran && `${ran} ${ran === 1 ? 'person' : 'people'} ran away`, n > best ? 'Your best yet' : best && `Best ${best}`].filter(Boolean).join('. ');
  $('final').innerHTML = table(); $('end').classList.remove('off'); $('hud').classList.add('off'); $('tags').classList.add('off'); $('note').classList.remove('show'); SOUND.end(!place); ready = performance.now() + 500;
}
let ready = 0;
$('again').onclick = () => { if (performance.now() < ready) return; setup(); go(); camera(0, true); };

/* ---------- steering: put a finger down anywhere and drag ---------- */
let pid = null, ox = 0, oy = 0; const keys = {};
const aim = (dx, dy) => { const l = Math.hypot(dx, dy); if (l < 5) { FL[0].ix = FL[0].iz = 0; return; } const m = Math.min(1, l / 42) / l, a = dx * m, b = -dy * m, c = Math.cos(turn), s = Math.sin(turn); FL[0].ix = a * c - b * s; FL[0].iz = -a * s - b * c; };
cv.addEventListener('pointerdown', e => { SOUND.wake(); if (pid !== null) return; pid = e.pointerId; ox = e.clientX; oy = e.clientY; try { cv.setPointerCapture(pid); } catch (x) {} });
cv.addEventListener('pointermove', e => { if (e.pointerId !== pid || AUTO) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (!live && !over && l > 8) go(); if (l > 62) { ox += dx * (1 - 62 / l); oy += dy * (1 - 62 / l); dx = e.clientX - ox; dy = e.clientY - oy; } if (live) aim(dx, dy); });
const up = e => { SOUND.wake(); if (e.pointerId === pid) { pid = null; if (!AUTO) FL[0].ix = FL[0].iz = 0; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
const KEY = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const typed = () => { let x = 0, y = 0; for (const k in keys) if (keys[k]) { x += KEY[k][0]; y += KEY[k][1]; } if (x || y) { if (!live && !over) go(); if (live) aim(x * 60, y * 60); } else if (pid === null) FL[0].ix = FL[0].iz = 0; };
addEventListener('keydown', e => { if (KEY[e.code] && !AUTO) { SOUND.wake(); keys[e.code] = 1; typed(); e.preventDefault(); } }); addEventListener('keyup', e => { if (KEY[e.code]) { keys[e.code] = 0; typed(); } }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
const mute = $('mute'); mute.className = SOUND.on ? '' : 'no'; mute.onclick = () => { mute.className = SOUND.toggle() ? '' : 'no'; };

/* ---------- run ---------- */
let prev = 0, slow = 0, frames = 0, coo = 2;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.1, (now - prev) / 1000 || .016); prev = now; tick(raw);
  // a slower phone gets fewer pixels rather than fewer birds
  if (++frames > 60) { slow = slow * .97 + raw * .03; if (frames % 90 === 0 && slow > .024 && ratio > 1) { ratio = Math.max(1, ratio - .35); if (ratio < 1.4) for (const e of document.querySelectorAll('.lens')) e.remove(); size(); } }
}
function tick(raw) {
  const n = Math.max(1, Math.ceil(raw / .034)), dt = raw / n;
  for (let k = 0; k < n; k++) { time += dt; if (live) { clock -= dt; if (clock <= 0) finish(); } step(dt); }
  if ((coo -= raw) < 0) { coo = rnd(1.5, 4); SOUND.coo(live ? .6 : 1); }
  camera(raw); const L = FL[over ? win : 0].lead, f = []; if (L >= 0) { const r = .3 * Math.sqrt(FL[0].n) + .3; f.push([X[L], Z[L]]); for (let k = 0; k < 4; k++) f.push([X[L] + [r, -r, 0, 0][k], Z[L] + [0, 0, r, -r][k]]); }
  C.update(raw, time, f, dir); show(); hud(raw); G.render(S, cam);
}
Promise.all([document.fonts.load('20px Bowlby'), document.fonts.load('800 20px Onest')]).catch(() => {}).then(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))])).then(() => {
  C.init(S); for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const x = FXO + i * FC, z = FZO + j * FC; wall[j * FW + i] = !i || !j || i === FW - 1 || j === FH - 1 || C.dist(x, z) < .2 || x < C.WALK.x0 - .2 || x > C.WALK.x1 + .2 || z < C.WALK.z0 - .2 || z > C.WALK.z1 + .2 ? 1 : 0; }
  size(); setup(); camera(0, true); if (Q.has('go') || AUTO) go();
  window.PIGEONS = { FL, on, fk, lead, set hands(v) { hands = v; }, tick, G, step, get clock() { return clock; }, get over() { return over; }, get ran() { return ran; }, get lost() { return lost; }, count, X, Z, look, set(x, z) { X[FL[0].lead] = x; Z[FL[0].lead] = z; look.set(x, 0, z); } };
  if (!Q.has('hold')) requestAnimationFrame(frame); document.body.dataset.ready = 1;
});
})();
