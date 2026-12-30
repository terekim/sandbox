/* Downhill: the gray city. Everything is a stand in, laid out along whatever route ride.js describes. */
const WORLD = (() => {
const T = THREE, R = RIDE, { PI, sin, cos, atan, hypot, max, min, floor } = Math;
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const S = new T.Scene(), V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h);
const HAZE = '#d3dbe2';
S.fog = new T.Fog(HAZE, 140, 620);
S.add(new T.HemisphereLight('#e4eefb', '#a3a19f', 2.5));
const sun = new T.DirectionalLight('#fff1dc', 2.9), SUN = V(-.5, .8, .42).normalize();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .09; sun.shadow.bias = -.0006;
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 420 }); S.add(sun, sun.target);
const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: .92, ...o });
const add = (g, m, cast, get = true) => { const x = new T.Mesh(g, m); x.castShadow = cast; x.receiveShadow = get; S.add(x); return x; };

/* a point beside the road: off is metres to the right, up is height above the road */
const beside = (s, off, up = 0) => { const p = R.plan(s); return V(p.x + cos(p.a) * off, R.road(s).y + up, p.z + sin(p.a) * off); };
const turn = new T.Euler(0, 0, 0, 'YXZ');
const face = (s, flat) => new T.Quaternion().setFromEuler(turn.set(flat ? 0 : atan(R.road(s).m), -R.plan(s).a, 0));

/* ---------- road ---------- */
function ribbon(edges, m, from = -40, to = R.END, step = 1) { // edges: [off, up] pairs across the road, left to right
  const pos = [], idx = [], w = edges.length; let n = 0;
  for (let s = from; s <= to + .01; s += step, n++) for (const [o, u] of edges) { const p = beside(s, o, u); pos.push(p.x, p.y, p.z); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return add(g, m, false);
}
ribbon([[-4.6, 0], [4.6, 0]], mat('#9aa0a8'));
for (const k of [-1, 1]) ribbon(k < 0 ? [[-22, .1], [-7.8, .18], [-4.6, .18], [-4.6, 0]] : [[4.6, .18], [7.8, .18]], mat('#d3d5d7', { side: T.DoubleSide }));
ribbon([[7.8, .18], [7.8, -9]], mat('#b4bac1', { side: T.DoubleSide })); ribbon([[4.6, 0], [4.6, .18]], mat('#b4bac1', { side: T.DoubleSide })); ribbon([[7.5, .5], [7.8, .5]], mat('#f4f5f5', { side: T.DoubleSide })); ribbon([[7.5, .18], [7.5, .5]], mat('#c3c8cd', { side: T.DoubleSide }));

function many(g, m, list, cast) { const x = new T.InstancedMesh(g, m, list.length); list.forEach((q, i) => { x.setMatrixAt(i, q.m); if (q.c) x.setColorAt(i, q.c); }); x.castShadow = cast; x.receiveShadow = true; x.frustumCulled = false; S.add(x); return x; }
const at = (s, off, up, sx, sy, sz, c, flat) => ({ s, off, up, z: [sx, sy, sz], flat, m: new T.Matrix4().compose(beside(s, off, up), face(s, flat), V(sx, sy, sz)), c: c && C(c) });
const box = new T.BoxGeometry(1, 1, 1), inTurn = (s, pad = 0) => R.TURNS.some(([a, l]) => s > a - pad && s < a + l + pad);
const paint = []; for (let s = -30; s < R.END - 4; s += 7) if (!inTurn(s, 5)) paint.push(at(s, 0, .012, .16, .02, 3));
for (const [a, l] of R.TURNS) for (const s of [a - 3.5, a + l + 3.5]) for (let o = -4; o <= 4; o += 1) paint.push(at(s, o, .014, .5, .02, 2.6));
many(box, mat('#dfe2e4'), paint);

/* ---------- parked cars, lamps, trees ---------- */
const cars = [], glass = [], poles = [], arms = [], trunks = [], crowns = [], CAR = ['#c9ccd0', '#8f959c', '#e6e7e8', '#6d737b', '#a9aeb4'];
for (const k of [-1, 1]) {
  for (let s = 26 + k * 3; s < R.FINISH - 12; s += rnd(6.4, 17)) { if (inTurn(s, 8)) continue; cars.push(at(s, k * 3.7, .62, 1.75, .72, 4.1, CAR[rnd(0, 5) | 0])); glass.push(at(s + .15, k * 3.7, 1.2, 1.5, .56, 2.1)); }
  for (let s = 12 + k * 7; s < R.END; s += 27) if (!inTurn(s, 3)) { poles.push(at(s, k * 5.2, 3.2, .13, 6.2, .13, 0, 1)); arms.push(at(s, k * 4.4, 6.3, 1.8, .1, .16, 0, 1)); }
  for (let s = 20 + k * 5; s < R.FINISH; s += rnd(9, 20)) if (!inTurn(s, 6)) { const h = rnd(.85, 1.25); trunks.push(at(s, k * 6.1, 1.2 * h, .2, 2.4 * h, .2, 0, 1)); crowns.push(at(s, k * 6.1, 3.3 * h, 1.35 * h, 1.7 * h, 1.35 * h, 0, 1)); }
}
const hopper = [many(box, mat('#ffffff'), cars, true), many(box, mat('#4b5058', { roughness: .4 }), glass, true)]; many(box, mat('#6b7076'), poles, true); many(box, mat('#6b7076'), arms, true);
many(box, mat('#85807c'), trunks, true); const leafy = many(new T.IcosahedronGeometry(1, 1), mat('#a9b8ad', { flatShading: true }), crowns, true);

const hole = { value: { x: 0, y: 0, z: 1, w: 0 } };
/* ---------- buildings, merged into one mesh with windows measured in metres ---------- */
const tile = document.createElement('canvas'); tile.width = 128; tile.height = 128; { const x = tile.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#a4adb8'; x.fillRect(22, 34, 34, 60); x.fillRect(72, 34, 34, 60); x.fillStyle = '#e9ebec'; x.fillRect(18, 94, 92, 5); }
const win = new T.CanvasTexture(tile); win.wrapS = win.wrapT = 1000; win.colorSpace = T.SRGBColorSpace; win.anisotropy = 8;
const BP = [], BN = [], BU = [], BC = [], BI = [];
function block(x, z, a, w, d, y0, y1, shade, plain) { // w along local x, d along local z
  const ca = cos(a), sa = sin(a), P = (u, v) => [x + u * ca - v * sa, z + u * sa + v * ca], c = C(shade), hw = w / 2, hd = d / 2;
  const put = (pts, nx, ny, nz, uv) => { const b = BP.length / 3; pts.forEach((p, i) => { BP.push(...p); BN.push(nx, ny, nz); BU.push(...uv[i]); BC.push(c.r, c.g, c.b); }); BI.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const [u0, v0, u1, v1, nu, nv, L] of [[-hw, hd, hw, hd, 0, 1, w], [hw, hd, hw, -hd, 1, 0, d], [hw, -hd, -hw, -hd, 0, -1, w], [-hw, -hd, -hw, hd, -1, 0, d]]) {
    const [ax, az] = P(u0, v0), [bx, bz] = P(u1, v1), n = max(1, Math.round(L / 4)), t = y1 / 3.3, q = (y1 - y0) / 3.3;
    put([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], nu * ca - nv * sa, 0, nu * sa + nv * ca, plain ? [[0, 0], [0, 0], [0, 0], [0, 0]] : [[0, -q], [n, -q], [n, 0], [0, 0]]);
  }
  const r = [P(-hw, hd), P(hw, hd), P(hw, -hd), P(-hw, -hd)]; put(r.map(([x, z]) => [x, y1, z]), 0, 1, 0, [[0, 0], [0, 0], [0, 0], [0, 0]]);
}
const pts = []; for (let s = -40; s <= R.END; s += 1.5) { const p = R.plan(s); pts.push([p.x, p.z, R.road(s).y, p.a]); }
const clear = (x, z, a, w, d, gap) => { const ca = cos(a), sa = sin(a); for (const [px, pz] of pts) { const dx = px - x, dz = pz - z, u = Math.abs(dx * ca + dz * sa) - w / 2, v = Math.abs(-dx * sa + dz * ca) - d / 2; if (max(u, 0) ** 2 + max(v, 0) ** 2 < gap * gap) return false; } return true; };
/* clutter, because from up here you mostly see roofs */
function roof(x, z, a, w, d, y) { for (let i = rnd(0, 3.4) | 0; i > 0; i--) { const u = rnd(-.3, .3) * w, v = rnd(-.3, .3) * d; block(x + u * cos(a) - v * sin(a), z + u * sin(a) + v * cos(a), a, rnd(1.4, 3.6), rnd(1.4, 3.6), y, y + rnd(.7, 2.4), '#c3c8cd', true); } }
const WALL = ['#d9dbdd', '#c8ccd0', '#e4e4e3', '#b9bec4', '#cfd0cf', '#dcd9d5'];
for (const k of [-1, 1]) for (let s = -36; s < R.END - 6;) {
  const len = rnd(8, 15), mid = R.plan(s + .5), bent = inTurn(s, 1), outer = bent && R.TURNS.some(([a, l, d]) => s > a - 1 && s < a + l + 1 && d * k < 0);
  const low = k > 0, w = bent ? 9 : len, dep = rnd(11, 15), ds = outer ? 3 : w, p = R.plan(s + ds / 2), off = k * (7.8 + dep / 2), x = p.x + cos(p.a) * off, z = p.z + sin(p.a) * off, y = low ? Math.min(R.road(s).y, R.road(s + ds).y) : max(R.road(s).y, R.road(s + ds).y);
  if (clear(x, z, p.a, dep, w, 7.6)) { const t = max(low ? rnd(1.5, 3.4) : 0, y + (low ? -rnd(1.5, 6) : rnd(7, 16) + (rnd() < .16 ? rnd(8, 18) : 0))); block(x, z, p.a, dep, w, -4, t, WALL[rnd(0, 6) | 0]); roof(x, z, p.a, dep, w, t); }
  s += ds + (!bent && rnd() < .12 ? 2.5 : 0);
}
/* the rest of the city, falling away to the water */
const end = R.plan(R.END), SHORE = end.x - 9, far = pts.reduce((b, [x, z]) => [max(b[0], x), Math.min(b[1], z), max(b[2], z)], [0, 0, 0]), EAST = far[0] + 180, NORTH = far[1] - 170, SOUTH = far[2] + 110;
for (let x = SHORE + 14; x < EAST; x += 24) for (let z = SOUTH; z > NORTH; z -= 24) {
  const w = rnd(13, 19), d = rnd(13, 19); if (!clear(x, z, 0, w, d, 24)) continue;
  let near = 1e9, y = 0, side = 0; for (const [px, pz, py, pa] of pts) { const q = (px - x) ** 2 + (pz - z) ** 2; if (q < near) { near = q; y = py; side = (x - px) * cos(pa) + (z - pz) * sin(pa); } }
  const t = max(5, y * max(.2, 1 - Math.sqrt(near) / 300) + (side > 0 ? rnd(-16, -5) : rnd(1, 13))); block(x, z, 0, w, d, -4, t, WALL[rnd(0, 6) | 0]); roof(x, z, 0, w, d, t);
}
{ const g = new T.BufferGeometry(); [['position', BP, 3], ['normal', BN, 3], ['uv', BU, 2], ['color', BC, 3]].forEach(([n, a, k]) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), k))); g.setIndex(BI);
  const m = mat('#ffffff', { map: win, vertexColors: true }); m.onBeforeCompile = h => { h.uniforms.uHole = hole; h.fragmentShader = h.fragmentShader.replace('void main() {', 'uniform vec4 uHole; void main() { if (vViewPosition.z < uHole.z - 5.) { vec2 q = vViewPosition.xy / vViewPosition.z - vec2(-uHole.x, -uHole.y) / uHole.z; if (length(q) < uHole.w) discard; }'); };
  add(g, m, true); }

/* ---------- land, water, mountains, sky ---------- */
{ const g = add(new T.BoxGeometry(EAST - SHORE + 20, 4, SOUTH - NORTH + 60), mat('#a9adb1'), false); g.position.set((EAST + SHORE + 20) / 2, -1.2, (SOUTH + NORTH) / 2); }
const sea = add(new T.CircleGeometry(2600, 48), new T.MeshStandardMaterial({ color: '#2c7f9e', roughness: .34, metalness: .1, fog: false }), false, false); sea.rotation.x = -PI / 2;
{ const rail = []; for (let z = -26; z <= 26; z += 2) rail.push({ m: new T.Matrix4().compose(V(end.x - 1, 3.6, end.z + z), new T.Quaternion(), V(.12, 1.1, .12)) }); rail.push({ m: new T.Matrix4().compose(V(end.x - 1, 4.1, end.z), new T.Quaternion(), V(.14, .12, 52)) }); many(box, mat('#e9ebec'), rail, true); }
{ const peaks = [], g = new T.ConeGeometry(1, 1, 7, 6), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + .22 * sin(p.getX(i) * 31 + y * 17) * (y < .45 ? 1 : 0); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); const c = C(y > .2 ? '#f1f5f9' : '#9fb2c4'); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals();
  for (let i = 0; i < 26; i++) { const a = -1.15 + i / 25 * 2.1 + rnd(-.03, .03), d = rnd(1250, 1600), h = rnd(210, 400); peaks.push({ m: new T.Matrix4().compose(V(sin(a) * d, h / 2 - 12, -cos(a) * d), new T.Quaternion().setFromEuler(new T.Euler(0, rnd(0, 6), 0)), V(h * rnd(.95, 1.35), h, h * .9)) }); }
  const m = many(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, fog: false }), peaks); m.receiveShadow = false; }
const sky = new T.Mesh(new T.SphereGeometry(2500, 24, 16), new T.MeshBasicMaterial({ vertexColors: true, side: 1, fog: false, toneMapped: false })); { const p = sky.geometry.attributes.position, c = [], lo = C('#e3e8ea'), hi = C('#8fb4d4'), q = C(0); for (let i = 0; i < p.count; i++) { q.copy(lo).lerp(hi, min(1, max(0, p.getY(i) / 1300))); c.push(q.r, q.g, q.b); } sky.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(c), 3)); S.add(sky); }

/* ---------- finish ---------- */
{ const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#1d2126' : '#fff'; x.fillRect(i * 16, j * 16, 16, 16); }
  const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; const g = add(box, new T.MeshStandardMaterial({ map: m }), true); g.scale.set(9.6, 1.2, .2); g.position.copy(beside(R.FINISH, 0, 6.4)); g.quaternion.copy(face(R.FINISH, 1));
  many(box, mat('#e9ebec'), [at(R.FINISH, -4.8, 3.5, .22, 7, .22, 0, 1), at(R.FINISH, 4.8, 3.5, .22, 7, .22, 0, 1)], true); }

/* ---------- the bike. a stand in ---------- */
const bike = new T.Group(), body = new T.Group(), RED = mat('#e8452c', { roughness: .5 }), DARK = mat('#23272d'), SKIN = mat('#5b6169'); const flip = new T.Group(); flip.position.y = .8; body.position.y = -.8; flip.add(body); bike.add(flip); S.add(bike);
const part = (g, m, x, y, z, to = body) => { const p = new T.Mesh(g, m); p.position.set(x, y, z); p.castShadow = true; to.add(p); return p; };
const rod = (a, b, r, m, to = body) => { const d = V(...b).sub(V(...a)), p = part(new T.CylinderGeometry(r, r, d.length(), 8), m, 0, 0, 0, to); p.position.copy(V(...a)).addScaledVector(d, .5); p.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return p; };
const wheels = [-.56, .56].map(z => { const w = new T.Group(); w.position.set(0, .36, z); body.add(w); const t = part(new T.TorusGeometry(.32, .05, 8, 24), DARK, 0, 0, 0, w); t.rotation.y = PI / 2; for (let i = 0; i < 3; i++) { const q = part(new T.BoxGeometry(.02, .62, .03), mat('#cfd3d6'), 0, 0, 0, w); q.rotation.x = i * PI / 3; } return w; });
for (const [a, b] of [[[0, .36, .56], [0, .84, .24]], [[0, .36, .56], [0, .34, .06]], [[0, .34, .06], [0, .9, .26]], [[0, .34, .06], [0, .86, -.36]], [[0, .82, .22], [0, .88, -.36]], [[0, .36, -.56], [0, 1.02, -.4]]]) rod(a, b, .035, RED);
rod([-.27, 1.03, -.42], [.27, 1.03, -.42], .025, DARK); part(new T.BoxGeometry(.15, .06, .28), DARK, 0, .95, .28);
const legs = new T.Group(), kick = new T.Group(), rider = new T.Group(); body.add(legs); rider.add(kick); rider.position.set(0, .98, .24); body.add(rider);
rod([0, 0, 0], [0, .48, -.24], .17, RED, rider); part(new T.SphereGeometry(.17, 16, 12), RED, 0, .5, -.25, rider); part(new T.SphereGeometry(.17, 16, 12), SKIN, 0, .74, -.36, rider); const hat = part(new T.SphereGeometry(.2, 16, 10, 0, PI * 2, 0, PI / 2), mat('#ffffff', { roughness: .4 }), 0, .77, -.35, rider); hat.scale.z = 1.25;
for (const k of [-1, 1]) { rod([k * .17, .46, -.24], [k * .24, .07, -.64], .05, SKIN, rider); rod([k * .1, .98, .2], [k * .13, .72, -.2], .075, DARK, legs); rod([k * .13, .72, -.2], [k * .1, .3, .02 - k * .1], .055, DARK, legs); rod([k * .1, 0, 0], [k * .2, -.72, .46], .07, DARK, kick); }

/* ---------- ghosts of earlier runs ----------
   the whole bike baked into one piece, riding or flying, so a ghost costs two draws: one to fill the depth, one to colour it see through without showing its insides */
function bake(fly) {
  legs.visible = !fly; kick.visible = fly; rider.rotation.x = fly ? -1.05 : -.5; rider.position.set(0, fly ? 1.48 : .98, fly ? .36 : .24); bike.updateMatrixWorld(true);
  const back = body.matrixWorld.clone().invert(), out = []; body.traverse(o => { if (!o.isMesh) return; for (let q = o; q !== body; q = q.parent) if (!q.visible) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), p = g.applyMatrix4(back.clone().multiply(o.matrixWorld)).attributes.position; for (const v of p.array) out.push(v); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(out), 3)); return g;
}
const shapes = [bake(false), bake(true)], fill = new T.MeshBasicMaterial({ colorWrite: false });
function ghost(color, opacity, text) {
  const all = new T.Group(), turn = new T.Group(), inner = new T.Group(); turn.position.y = .8; inner.position.y = -.8; turn.add(inner); all.add(turn); all.rotation.order = 'YXZ';
  const paint = new T.MeshBasicMaterial({ color, transparent: true, opacity }), poses = shapes.map(g => { const q = new T.Group(), a = new T.Mesh(g, fill), b = new T.Mesh(g, paint); a.renderOrder = 3; b.renderOrder = 4; a.frustumCulled = b.frustumCulled = false; q.add(a, b); inner.add(q); return q; });
  fill.transparent = true; const c = document.createElement('canvas'); c.width = 256; c.height = 80; const x = c.getContext('2d'); x.font = '900 60px Onest, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 14; x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.strokeText(text, 128, 42); x.fillStyle = color; x.fillText(text, 128, 42);
  const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; const tag = new T.Mesh(new T.PlaneGeometry(6.4, 2), new T.MeshBasicMaterial({ map: m, transparent: true, depthTest: false, toneMapped: false, fog: false })); tag.renderOrder = 6; S.add(all, tag);
  return { all, turn, poses, tag, paint, opacity, free() { S.remove(all, tag); m.dispose(); tag.geometry.dispose(); tag.material.dispose(); paint.dispose(); } };
}

const dust = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: '#ffffff' }), 90); dust.frustumCulled = false; S.add(dust);
const blob = new T.Mesh(new T.RingGeometry(.55, .75, 28), new T.MeshBasicMaterial({ color: '#e8452c', transparent: true, depthWrite: false })); blob.renderOrder = 2; S.add(blob);

/* land hard and the street jumps. cars and trees nearby hop, the near ones first */
const loose = [[hopper[0], cars], [hopper[1], glass], [leafy, crowns]].flatMap(([mesh, list], kind) => list.map((q, i) => ({ mesh, i, q, kind, h: 0, v: 0, wait: -1, r: 0, w: 0 })));
const M = new T.Matrix4(), QQ = new T.Quaternion(), E = new T.Euler(), Z = V(0, 0, 0);
function thump(s, power) { for (const o of loose) { const d = Math.abs(o.q.s - s); if (d > 34) continue; const seed = Math.round(o.q.s * 3 + o.q.off * 7) % 10 / 10; o.wait = d / 90; o.kick = power * (1 - d / 40) * (o.kind === 2 ? .5 : .75 + seed * .4); o.tw = (seed - .45) * 5; } }
function shake(dt) { for (const o of loose) {
  if (o.wait < 0 && !o.h && !o.v) continue; if (o.wait >= 0) { o.wait -= dt; if (o.wait < 0) { o.v = o.kick; o.w = o.tw; } else if (!o.h) continue; }
  o.v -= 38 * dt; o.h += o.v * dt; o.r += o.w * dt; if (o.h <= 0) { o.h = 0; o.v = o.v < -5 ? -o.v * .38 : 0; o.w *= -.5; if (!o.v) o.r = 0; }
  const q = o.q; M.compose(beside(q.s, q.off, q.up + o.h), face(q.s, q.flat).multiply(QQ.setFromEuler(E.set(o.r * .35, 0, o.r))), Z.set(...q.z)); o.mesh.setMatrixAt(o.i, M); o.mesh.instanceMatrix.needsUpdate = true; } }
return { S, sun, SUN, sky, bike, flip, body, rider, legs, kick, wheels, dust, blob, ghost, beside, face, hole, thump, shake };
})();
