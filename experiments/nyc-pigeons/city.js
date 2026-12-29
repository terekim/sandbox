/* NYC Pigeons: the city block. Everything is built from boxes and lofts at load, no image files.
   x runs east, z runs south, the camera sits to the south east, so only south and east faces get detail.
   Exposes CITY: { mesh, ground, update, sdf, height, blocked, colliders, walk, ... } */
const CITY = (() => {
const T = THREE;
let seed = 7;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + R() * (b - a);
const pick = a => a[R() * a.length | 0];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- mesh builder: position, normal, colour and two numbers per vertex ---------- */
const M4 = new T.Matrix4(), N3 = new T.Vector3(), V3 = new T.Vector3(), C = new T.Color();
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.x = []; this.i = []; }
  add(g, m, col, a = 0, b = 0, paint) {
    const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3;
    C.set(col);
    for (let k = 0; k < P.count; k++) {
      V3.fromBufferAttribute(P, k); N3.fromBufferAttribute(N, k);
      let r = C.r, gg = C.g, bb = C.b;
      if (paint) { const q = paint(V3); if (q) { const c2 = new T.Color(q); r = c2.r; gg = c2.g; bb = c2.b; } }
      if (m) { V3.applyMatrix4(m); N3.transformDirection(m); }
      this.p.push(V3.x, V3.y, V3.z); this.n.push(N3.x, N3.y, N3.z);
      this.c.push(r, gg, bb); this.x.push(a, b);
    }
    if (g.index) for (const k of g.index.array) this.i.push(base + k);
    else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  geo(G = new T.BufferGeometry()) {
    G.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3));
    G.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3));
    G.setAttribute('color', new T.BufferAttribute(new Float32Array(this.c), 3));
    G.setAttribute('aX', new T.BufferAttribute(new Float32Array(this.x), 2));
    G.setIndex(new T.BufferAttribute(new Uint32Array(this.i), 1));
    return G;
  }
}
const mat = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
const UNIT = new T.BoxGeometry(1, 1, 1);
/* a box with soft edges */
function soft(w, h, d, r) {
  const g = new T.BoxGeometry(2, 2, 2, 4, 4, 4), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2];
  const v = [0, 0, 0], q = [0, 0, 0];
  for (let k = 0; k < P.count; k++) {
    const s = [P.getX(k), P.getY(k), P.getZ(k)]; let L = 0;
    for (let a = 0; a < 3; a++) {
      const t = Math.round((s[a] + 1) * 2), inn = H[a] - r;
      v[a] = [-H[a], -inn, 0, inn, H[a]][t];
      const c = clamp(v[a], -inn, inn); q[a] = v[a] - c; v[a] = c; L += q[a] * q[a];
    }
    L = Math.sqrt(L) || 1;
    P.setXYZ(k, v[0] + q[0] / L * r, v[1] + q[1] / L * r, v[2] + q[2] / L * r);
    N.setXYZ(k, q[0] / L, q[1] / L, q[2] / L);
  }
  return g;
}

/* ---------- materials by number: 0 clay, 1 brick, 2 glass, 3 metal, 4 water, 5 wood, 6 lit, 9 cut cap ---------- */
const MAXID = 40;
const U = { uCut: { value: new Float32Array(MAXID).fill(99) }, uT: { value: 0 } };
function patch(m, sign) {
  m.onBeforeCompile = s => {
    s.uniforms.uCut = U.uCut; s.uniforms.uT = U.uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aX; uniform float uCut[${MAXID}]; varying vec3 vW; varying vec3 vNw; varying float vM; varying float vCut;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
      vM = aX.x; vCut = uCut[int(aX.y + .5)];
      if (vM > 8.5) transformed.y = min(position.y, vCut - .02) + (vM > 9.2 ? .012 : 0.);
      vW = transformed; vNw = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uT; varying vec3 vW; varying vec3 vNw; varying float vM; varying float vCut;
      float h2(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vM < 8.5 && vW.y > vCut) discard;
      vec2 q = abs(vNw.y) > .6 ? vW.xz : vec2(vW.x + vW.z, vW.y);
      float rough = .86;
      ${sign ? '' : `
      if (vM > .5 && vM < 1.5 && abs(vNw.y) < .5) {
        vec2 b = q / vec2(.44, .17); float row = floor(b.y); b.x += mod(row, 2.) * .5;
        vec2 f = fract(b), w = fwidth(b) * 1.1; vec2 id = vec2(floor(b.x), row);
        float line = max(smoothstep(.93 - w.x, .96, f.x), smoothstep(.84 - w.y, .9, f.y));
        float far = clamp(1.4 - max(w.x, w.y) * 2.2, 0., 1.);
        diffuseColor.rgb *= 1. + (h2(id) - .5) * .34 * far;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.28 + .05, line * .75 * far);
      }
      if (vM > 1.5 && vM < 2.5) { rough = .18;
        float sky = smoothstep(.35, .65, fract(vW.y * .21 + (vW.x - vW.z) * .16));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .72, .8), sky * .35); }
      if (vM > 2.5 && vM < 3.5) rough = .42;
      if (vM > 3.5 && vM < 4.5) { rough = .1; float r = length(vW.xz - vec2(6., 4.));
        diffuseColor.rgb += .16 * smoothstep(.55, 1., sin(r * 16. - uT * 5. + vn(vW.xz * 4.) * 4.)); }
      if (vM > 4.5 && vM < 5.5) diffuseColor.rgb *= .84 + .3 * vn(vec2(q.x * 3., q.y * 26.));
      `}
      if (vM > 9.2) diffuseColor.rgb *= 1. - .09 * mod(floor(vW.x / .8) + floor(vW.z / .8), 2.);
      if (vM < 8.5) {
        diffuseColor.rgb *= .93 + .14 * vn(q * 2.3) * vn(q * 9. + 7.) * 2.;
        diffuseColor.rgb *= mix(.66, 1., smoothstep(0., 1.1, vW.y + abs(vNw.y) * 1.2));
      }`)
      .replace('#include <opaque_fragment>', `if (vM > 8.5) outgoingLight = diffuseColor.rgb * .92;
      #include <opaque_fragment>`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vM > 5.5 && vM < 6.5) totalEmissiveRadiance += diffuseColor.rgb * .55;`);
  };
  m.customProgramCacheKey = () => sign ? 'sign' : 'city';
  return m;
}

const W = new Build();                       // the whole static city, one draw call
const box = (x0, x1, y0, y1, z0, z1, c, m = 0, id = 0, B = W) =>
  B.add(UNIT, M4.makeScale(x1 - x0, y1 - y0, z1 - z0).setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, m, id);
const rects = [], circles = [];              // what birds bump into
const solid = (x0, x1, z0, z1) => rects.push([x0, x1, z0, z1]);
const post = (x, z, r) => circles.push([x, z, r]);
const occ = [];                              // tall things that get cut open when they hide the flock

/* ---------- the plan ---------- */
const BOARD = { x0: -36, x1: 26, z0: -34, z1: 23 };
const WALK = { x0: -24.2, x1: 25.4, z0: -21.2, z1: 22.4 };
const KERB = .16;
const BLOCKS = [[-14, 14, -11, 11], [-14, 14, -34, -18], [-36, -21, -34, -18], [-36, -21, -11, 11], [-36, -21, 18, 23], [-14, 14, 18, 23], [21, 26, 18, 23], [21, 26, -11, 11], [21, 26, -34, -18]];
const PARK = [.2, 11, .2, 8];

/* ---------- signs live in one atlas ---------- */
const SIGN = document.createElement('canvas'); SIGN.width = SIGN.height = 1024;
const sg = SIGN.getContext('2d'); let sy = 0, sx = 0, srow = 0;
const SP = { p: [], n: [], c: [], x: [], uv: [], i: [] };
/* face 's' or 'e'; x,y,z is the centre of the sign */
function sign(draw, pw, ph, face, x, y, z, w, h, id = 0) {
  if (sx + pw > 1024) { sx = 0; sy += srow + 4; srow = 0; }
  sg.save(); sg.beginPath(); sg.rect(sx, sy, pw, ph); sg.clip(); sg.translate(sx, sy); draw(sg, pw, ph); sg.restore();
  const u0 = sx / 1024, u1 = (sx + pw) / 1024, v1 = 1 - sy / 1024, v0 = 1 - (sy + ph) / 1024, b = SP.p.length / 3;
  sx += pw + 4; srow = Math.max(srow, ph);
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    face === 's' ? SP.p.push(x + a * w / 2, y + c * h / 2, z) : SP.p.push(x, y + c * h / 2, z - a * w / 2);
    face === 's' ? SP.n.push(0, 0, 1) : SP.n.push(1, 0, 0);
    SP.c.push(1, 1, 1); SP.x.push(0, id); SP.uv.push(a < 0 ? u0 : u1, c < 0 ? v0 : v1);
  }
  SP.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
const word = (txt, bg, fg, size, extra) => (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${size}px Bowlby, Arial Black, sans-serif`;
  const m = g.measureText(txt).width, k = Math.min(1, (w - 24) / m);
  g.save(); g.translate(w / 2, h * (extra ? .42 : .56)); g.scale(k, 1); g.fillText(txt, 0, 0); g.restore();
  if (extra) { g.font = '800 17px Onest, Arial, sans-serif'; g.fillText(extra, w / 2, h * .85, w - 20); }
};

/* ---------- buildings ---------- */
let nextId = 1;
const GLASS = ['#2f3d48', '#36444d', '#28343f', '#3d4a50', '#e8b96a'];
function building(x0, x1, z0, z1, h, o) {
  const id = nextId++, { c, m = 1, trim = '#d9cbb4', base = '#8c7a68', floor = 1.75, win = [.72, 1.02], step = 1.35, shop, cap = '#ead8ba' } = o;
  occ.push({ id, x0, x1, z0, z1, h: h + (o.tower ? 3 : .6), cut: 1.05 });
  solid(x0, x1, z0, z1);
  box(x0, x1, 0, h, z0, z1, c, m, id);
  // what you see when it is cut open: dark walls, pale floor
  const cp = (a, b, y, d, e, col) => W.add(new T.PlaneGeometry(1, 1), mat((a + b) / 2, y, (d + e) / 2, -Math.PI / 2, 0, 0, b - a, e - d, 1), col, 9, id);
  cp(x0, x1, h - .06, z0, z1, new T.Color(c).multiplyScalar(.72).getHexString().replace(/^/, '#'));
  {
    const g = new T.PlaneGeometry(1, 1), P = g.attributes.position, t = .32;
    const m2 = mat((x0 + x1) / 2, h - .05, (z0 + z1) / 2, -Math.PI / 2, 0, 0, x1 - x0 - 2 * t, z1 - z0 - 2 * t, 1);
    W.add(g, m2, cap, 9.5, id);
  }
  const fb = (f, u0, u1, v0, v1, d0, d1, col, mm = 0) => f === 's'
    ? box(x0 + u0, x0 + u1, v0, v1, z1 + d0, z1 + d1, col, mm, id)
    : box(x1 + d0, x1 + d1, v0, v1, z1 - u1, z1 - u0, col, mm, id);
  const top = h - .5, g0 = shop ? 2.7 : o.stoop ? 1.5 : .9;
  for (const f of ['s', 'e']) {
    const L = f === 's' ? x1 - x0 : z1 - z0, n = Math.max(1, Math.floor((L - .5) / step)), pad = (L - n * step) / 2;
    fb(f, -.03, L + .03, 0, .5, 0, .06, base);
    for (let v = g0; v + win[1] < top; v += floor) for (let k = 0; k < n; k++) {
      const u = pad + k * step + (step - win[0]) / 2;
      if (o.door && f === 's' && v < 2.6 && o.door.some(d => Math.abs(d - (u + win[0] / 2)) < .75)) continue;
      const lit = R() < .14;
      fb(f, u - .07, u + win[0] + .07, v - .07, v + win[1] + .07, 0, .05, trim);
      fb(f, u, u + win[0], v, v + win[1], 0, .065, lit ? '#ffcf7d' : pick(GLASS), lit ? 6 : 2);
      fb(f, u, u + win[0], v + win[1] * .48, v + win[1] * .54, 0, .1, trim);
      fb(f, u - .12, u + win[0] + .12, v - .16, v - .06, 0, .17, trim);
      if (o.lintel !== false) fb(f, u - .12, u + win[0] + .12, v + win[1] + .05, v + win[1] + .2, 0, .12, trim);
      const e = shop && v === g0 ? 1 : R();   // nothing hangs over a shop sign
      if (e < .16) { fb(f, u + .08, u + win[0] - .08, v, v + .36, 0, .36, '#cfcac0', 3); fb(f, u + .13, u + win[0] - .13, v + .06, v + .3, .3, .37, '#8d8a84', 3); }
      else if (e < .24) { fb(f, u - .04, u + win[0] + .04, v - .08, v + .1, .05, .3, '#a3522f'); for (let q = 0; q < 4; q++) fb(f, u + q * .18, u + q * .18 + .14, v + .08, v + rr(.18, .3), .1, .26, pick(['#5d7c3b', '#d8573f', '#e9a23b'])); }
    }
    // cornice with little teeth
    fb(f, -.18, L + .18, h - .34, h - .06, 0, .3, trim); fb(f, -.26, L + .26, h - .08, h + .1, 0, .42, trim);
    if (o.teeth !== false) for (let u = .1; u < L - .1; u += .42) fb(f, u, u + .18, h - .52, h - .34, 0, .2, trim);
  }
  // roof: parapet, tar, and the things that live up there
  const roof = o.roof || '#a79c8e';
  box(x0 + .25, x1 - .25, h, h + .03, z0 + .25, z1 - .25, roof, 0, id);
  box(x0, x1, h, h + .36, z0, z0 + .25, trim, 0, id); box(x0, x1, h, h + .36, z1 - .25, z1, trim, 0, id);
  box(x0, x0 + .25, h, h + .36, z0, z1, trim, 0, id); box(x1 - .25, x1, h, h + .36, z0, z1, trim, 0, id);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (o.tower) {
    const tx = o.tower[0], tz = o.tower[1];
    for (const [a, b] of [[-.6, -.6], [.6, -.6], [.6, .6], [-.6, .6]]) box(tx + a - .06, tx + a + .06, h, h + 1.1, tz + b - .06, tz + b + .06, '#4b4038', 3, id);
    box(tx - .75, tx + .75, h + 1, h + 1.1, tz - .75, tz + .75, '#4b4038', 0, id);
    W.add(new T.CylinderGeometry(.82, .88, 1.5, 18), mat(tx, h + 1.85, tz), '#a5713f', 5, id);
    for (const y of [1.3, 1.85, 2.4]) W.add(new T.CylinderGeometry(.9, .9, .06, 18), mat(tx, h + y, tz), '#5b4632', 3, id);
    W.add(new T.ConeGeometry(.98, .62, 18), mat(tx, h + 2.9, tz), '#7c5836', 5, id);
  }
  if (x1 - x0 > 4) {
    box(x0 + .8, x0 + 2, h, h + 1, z0 + .6, z0 + 1.9, o.c, m, id); box(x0 + .7, x0 + 2.1, h + 1, h + 1.1, z0 + .5, z0 + 2, trim, 0, id);
    box(cx + .3, cx + 1.3, h + .1, h + .6, cz + .4, cz + 1.2, '#b9b7b0', 3, id);
    W.add(new T.CylinderGeometry(.32, .32, .08, 14), mat(cx + .8, h + .63, cz + .8), '#6d6b66', 3, id);
    W.add(new T.CylinderGeometry(.12, .12, .7, 8), mat(cx - .7, h + .35, cz + 1.1), '#8f8d86', 3, id);
  }
  if (o.escape) {
    const f = o.escape.f, u = o.escape.u, k = '#3a3531', w = 2.1, d = .85;
    for (let v = g0 + floor - .14, i = 0; v < top - 1; v += floor, i++) {
      fb(f, u, u + w, v, v + .07, .05, d, k, 3);
      fb(f, u, u + w, v + .62, v + .67, d - .05, d, k, 3);
      for (let q = 0; q <= 7; q++) fb(f, u + q * w / 7 - .018, u + q * w / 7 + .018, v, v + .64, d - .045, d - .005, k, 3);
      for (const e of [0, w]) fb(f, u + e - .02, u + e + .02, v + .6, v + .65, .05, d, k, 3);
      const a = Math.atan2(floor, w * .62) * (i % 2 ? 1 : -1), len = Math.hypot(floor, w * .62), mid = u + w * .5;
      for (const dd of [.22, .5]) {
        const M = f === 's' ? mat(x0 + mid, v - floor / 2 + .05, z1 + dd, 0, 0, a, len, .06, .05) : mat(x1 + dd, v - floor / 2 + .05, z1 - mid, a, 0, 0, .05, .06, len);
        if (v - floor > g0 - .6) W.add(UNIT, M, k, 3, id);
      }
    }
  }
  if (shop) for (const s of [].concat(shop)) {
    const f = s.f, L = f === 's' ? x1 - x0 : z1 - z0, a = s.u0 ?? .3, b = s.u1 ?? L - .3;
    fb(f, a - .12, b + .12, 0, 2.5, 0, .08, s.frame || '#2e2a27');
    const n = Math.max(2, Math.round((b - a) / 1.3)), w = (b - a) / n;
    for (let k = 0; k < n; k++) {
      const dr = k === (n >> 1);
      fb(f, a + k * w + .07, a + (k + 1) * w - .07, dr ? .2 : .7, 2.05, .02, .11, R() < .6 ? '#ffd48a' : '#3b4a52', R() < .6 ? 6 : 2);
      if (dr) fb(f, a + k * w + w * .68, a + k * w + w * .74, 1, 1.35, .1, .18, '#d9b25a', 3);
    }
    // striped awning
    const e = 14, aw = (b - a + .2) / e;
    for (let k = 0; k < e; k++) {
      const u = a - .1 + (k + .5) * aw, col = k % 2 ? s.awn[0] : s.awn[1];
      const M = f === 's' ? mat(x0 + u, 2.02, z1 + .5, .5, 0, 0, aw, .06, 1.05) : mat(x1 + .5, 2.02, z1 - u, 0, 0, -.5, 1.05, .06, aw);
      W.add(UNIT, M, col, 0, id);
      fb(f, u - aw / 2, u + aw / 2, 1.58, 1.8, .93, .97, col);
    }
    fb(f, a - .05, b + .05, 2.3, 3.02, .05, .2, s.bg);
    const mid = (a + b) / 2, sw = Math.min(b - a, 4.6);
    f === 's' ? sign(word(s.t, s.bg, s.fg, s.sub ? 48 : 60, s.sub), Math.round(sw * 104), 74, 's', x0 + mid, 2.66, z1 + .21, sw, .68, id)
      : sign(word(s.t, s.bg, s.fg, s.sub ? 48 : 60, s.sub), Math.round(sw * 104), 74, 'e', x1 + .21, 2.66, z1 - mid, sw, .68, id);
  }
  if (o.stoop) for (const u of o.door) {
    for (let k = 0; k < 5; k++) fb('s', u - .6, u + .6, 0, .16 + (5 - k) * .2, 0, .4 + k * .24, '#8f6a51');
    for (const e of [-.7, .7]) { fb('s', u + e - .09, u + e + .09, 0, 1.25, 0, .5, '#7d5a44'); fb('s', u + e - .09, u + e + .09, 0, .55, .5, 1.45, '#7d5a44'); }
    fb('s', u - .5, u + .5, 1.15, 3.1, 0, .1, '#6d4c39'); fb('s', u - .36, u + .36, 1.16, 2.7, .02, .14, pick(['#22463f', '#6c2130', '#1f2c46']));
    fb('s', u - .3, u + .3, 2.76, 2.98, .02, .13, '#ffcf7d', 6);
    solid(x0 + u - .8, x0 + u + .8, z1, z1 + 1.4);
  }
  return id;
}

/* ---------- things on the street ---------- */
function tree(x, z, s, cols) {
  W.add(new T.CylinderGeometry(.09 * s, .15 * s, 1.7 * s, 8), mat(x, .85 * s, z), '#5b4334', 5);
  const id = nextId++; occ.push({ id, x0: x - s, x1: x + s, z0: z - s, z1: z + s, h: 3.4 * s, cut: 1.3, tree: 1 });
  const g = new T.IcosahedronGeometry(1, 2), P = g.attributes.position, N = g.attributes.normal;
  for (let k = 0; k < P.count; k++) {
    V3.fromBufferAttribute(P, k); const q = 1 + .13 * Math.sin(V3.x * 4 + x) * Math.sin(V3.y * 4) * Math.sin(V3.z * 4 + z) * 1.4; P.setXYZ(k, V3.x * q, V3.y * q, V3.z * q);
  }
  for (const [a, b, c, r] of [[0, 2.1, 0, .82], [.55, 1.85, .2, .55], [-.5, 1.95, .25, .58], [.1, 1.9, -.55, .55], [.05, 2.7, .05, .55], [-.15, 1.75, .6, .45]])
    W.add(g, mat(x + a * s, b * s, z + c * s, R() * 6, R() * 6, 0, r * s), pick(cols), 0, id);
  post(x, z, .2 * s);
}
const FALL = ['#e08a2c', '#d9682a', '#e9a93a', '#c9512b'], GREEN = ['#8aa04a', '#a5a848', '#74914a', '#c0a83e'];
function lathe(x, y, z, pts, c, m = 0, id = 0, seg = 16) { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); W.add(g, mat(x, y, z), c, m, id); }
function hydrant(x, z) {
  lathe(x, 0, z, [[.2, 0], [.2, .1], [.14, .12], [.14, .52], [.19, .54], [.19, .6], [.13, .72], [.05, .78], [0, .78]], '#c8352b', 3, 0, 12);
  for (const s of [-1, 1]) W.add(new T.CylinderGeometry(.075, .075, .14, 10), mat(x + s * .17, .42, z, 0, 0, Math.PI / 2), '#b9b4a8', 3);
  post(x, z, .2);
}
function bin(x, z) { lathe(x, 0, z, [[.24, .02], [.31, .85], [.34, .85], [.34, .92], [.27, .92], [.25, .7], [0, .7]], '#3f6a52', 3); post(x, z, .33); }
function bags(x, z) {
  const g = new T.IcosahedronGeometry(1, 1);
  for (const [a, b, r] of [[0, 0, .4], [.55, .12, .36], [-.42, .2, .34], [.2, -.32, .3], [.12, .1, .33]])
    W.add(g, mat(x + a, r * .75 + (r === .33 ? .45 : 0), z + b, R() * 3, R() * 3, 0, r, r * .85, r), pick(['#26252b', '#2d2c33', '#201f25']), 3);
  post(x, z, .55); post(x + .5, z + .1, .4);
}
function bench(x, z, ry) {
  const p = (a, b, c, w, h, d, col, m) => W.add(UNIT, new T.Matrix4().multiplyMatrices(mat(x, 0, z, 0, ry), mat(a, b, c, 0, 0, 0, w, h, d)), col, m);
  for (let k = 0; k < 4; k++) p(0, .48, -.18 + k * .13, 1.7, .05, .1, '#7f9a58', 5);
  for (let k = 0; k < 3; k++) p(0, .62 + k * .14, -.27, 1.7, .1, .05, '#7f9a58', 5);
  for (const s of [-.75, 0, .75]) { p(s, .25, 0, .08, .5, .45, '#3a3531', 3); p(s, .7, -.24, .06, .5, .05, '#3a3531', 3); }
  const c = Math.abs(Math.cos(ry)) > .5; solid(x - (c ? .85 : .28), x + (c ? .85 : .28), z - (c ? .28 : .85), z + (c ? .28 : .85));
}
function lamp(x, z) {
  lathe(x, 0, z, [[.16, 0], [.16, .15], [.07, .25], [.05, 2.6], [.12, 2.7]], '#26352f', 3, 0, 10);
  W.add(new T.SphereGeometry(.2, 12, 10), mat(x, 2.88, z), '#ffe4ac', 6); post(x, z, .13);
}
function signal(x, z, sx, sz) {
  W.add(new T.CylinderGeometry(.07, .09, 3.7, 10), mat(x, 1.85, z), '#8c9089', 3); post(x, z, .14);
  box(x + (sx < 0 ? -1.7 : 0), x + (sx > 0 ? 1.7 : 0), 3.5, 3.58, z - .04, z + .04, '#8c9089', 3);
  const lx = x + sx * 1.6;
  box(lx - .14, lx + .14, 2.75, 3.55, z - .12, z + .12, '#e8b023');
  [['#e4412f', 3.38], ['#6b4d12', 3.14], ['#23412d', 2.9]].forEach(([c, y], i) => { W.add(new T.CylinderGeometry(.085, .085, .06, 12), mat(lx, y, z + .13, Math.PI / 2), c, i ? 0 : 6); });
  box(x - .02, x + .02, 2.2, 2.55, z - .5, z + .5, '#1c6b46', 0);
}
/* a toy car, facing +z, for parking and for driving */
function car(kind) {
  const B = new Build(), c = { cab: '#f5b81c', red: '#c14a35', blue: '#4b6f8c', cream: '#dccfb4', van: '#efe9dc', green: '#5e7d5a' }[kind], van = kind === 'van', L = van ? 4 : 3.5;
  B.add(soft(1.6, .62, L, .22), mat(0, .58, 0), c, 3);
  if (van) { B.add(soft(1.56, 1.35, 2.7, .16), mat(0, 1.35, -.55), c, 3); B.add(soft(1.5, .8, 1.1, .2), mat(0, 1.08, 1.05), c, 3); B.add(soft(1.36, .5, .9, .14), mat(0, 1.2, 1.2), '#2e3b45', 2); }
  else { B.add(soft(1.42, .62, 1.9, .24), mat(0, 1.05, -.18), c, 3); B.add(soft(1.46, .36, 1.6, .14), mat(0, 1.06, -.18), '#2e3b45', 2); B.add(soft(1.24, .38, 1.96, .14), mat(0, 1.05, -.18), '#2e3b45', 2); }
  for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    B.add(new T.CylinderGeometry(.33, .33, .24, 16), mat(a * .74, .33, b * L * .31, 0, 0, Math.PI / 2), '#25211f');
    B.add(new T.CylinderGeometry(.17, .17, .26, 12), mat(a * .75, .33, b * L * .31, 0, 0, Math.PI / 2), '#cfc9bd', 3);
  }
  for (const a of [-1, 1]) { B.add(soft(.32, .18, .1, .04), mat(a * .52, .66, L / 2 - .02), '#fff1c9', 6); B.add(soft(.32, .16, .1, .04), mat(a * .52, .68, -L / 2 + .02), '#d23a2a', 6); }
  B.add(soft(1.5, .14, .16, .05), mat(0, .36, L / 2), '#4a4642', 3); B.add(soft(1.5, .14, .16, .05), mat(0, .36, -L / 2), '#4a4642', 3);
  if (kind === 'cab') {
    B.add(soft(.62, .22, .26, .07), mat(0, 1.47, -.18), '#fff3cf', 6);
    for (const a of [-1, 1]) for (let k = 0; k < 10; k++) B.add(UNIT, mat(a * .805, .62 + (k % 2) * .09, -.85 + k * .18, 0, 0, 0, .02, .09, .18), '#26211d');
  }
  if (van) { for (const a of [-1, 1]) { B.add(UNIT, mat(a * .785, 1.45, -.6, 0, 0, 0, .02, .34, 2.1), '#d8573f'); B.add(UNIT, mat(a * .785, 1.18, -.6, 0, 0, 0, .02, .08, 2.1), '#e9a23b'); } }
  return B;
}
function park(kind, x, z, ry) {
  const b = car(kind), g = b.geo(); W.add(g, mat(x, 0, z, 0, ry), '#fff', 0, 0);
  // keep the car's own colours and materials
  const n = b.p.length / 3; for (let k = 0; k < n; k++) { const j = W.c.length / 3 - n + k; W.c[j * 3] = b.c[k * 3]; W.c[j * 3 + 1] = b.c[k * 3 + 1]; W.c[j * 3 + 2] = b.c[k * 3 + 2]; W.x[j * 2] = b.x[k * 2]; }
  const L = (kind === 'van' ? 4 : 3.5) / 2, side = Math.abs(Math.sin(ry)) > .5;
  side ? solid(x - L, x + L, z - .8, z + .8) : solid(x - .8, x + .8, z - L, z + L);
}

/* ---------- put it together ---------- */
const cars = [];
function construct() {
  // the block: four alleys between five buildings, and a pocket park on the open corner
  building(-11, -5, -8, -.9, 8.4, { c: '#b4573d', tower: [-9.2, -2.6], escape: { f: 'e', u: 2.2 }, trim: '#e3d3b8' });
  building(-3.6, 3.4, -8, -1.6, 10.2, { c: '#d3a873', trim: '#f0e2c6', base: '#7d6b5b', tower: [1.6, -3.2], escape: { f: 's', u: 3.6 }, floor: 1.8 });
  building(4.8, 11, -8, -2, 4.9, { c: '#7f8f86', m: 0, trim: '#e6dac0', shop: { f: 's', t: 'DELI GROCERY', sub: 'COLD DRINKS  HOT ROLLS  CRUMBS', bg: '#f3c22e', fg: '#b3261e', awn: ['#2f6b4f', '#f3ead6'] }, roof: '#cfc8ba' });
  building(-11, -5, .5, 8, 6.3, { c: '#8e5a44', m: 0, trim: '#a9745b', base: '#6d4c39', door: [1.5, 4.5], stoop: 1, step: 1.5, win: [.8, 1.15], floor: 1.8 });
  building(-3.6, -.2, .2, 8, 5.6, { c: '#c9563f', trim: '#f1e3c9', shop: [{ f: 's', t: 'PIZZA', bg: '#c3272b', fg: '#fff4dc', awn: ['#c3272b', '#fff4dc'], frame: '#2f5a44' }, { f: 'e', u0: .4, u1: 4.4, t: 'PIZZA', sub: 'ONE SLICE', bg: '#c3272b', fg: '#fff4dc', awn: ['#c3272b', '#fff4dc'], frame: '#2f5a44' }], step: 1.2, win: [.66, .95] });
  // across the street to the north
  building(-14, -5, -33, -21.5, 14, { c: '#a34e3b', shop: { f: 's', t: 'BAGELS', sub: 'SINCE THIS MORNING', bg: '#22463f', fg: '#ffe7b0', awn: ['#22463f', '#ffe7b0'] }, escape: { f: 's', u: 5.6 } });
  building(-5, 4, -33, -21.5, 18, { c: '#cbb796', m: 0, trim: '#efe3cb', step: 1.2, win: [.7, 1.1] });
  building(4, 14, -33, -21.5, 11, { c: '#8b4a3b', trim: '#d9cbb4', shop: { f: 's', t: 'LAUNDROMAT', sub: 'WASH  DRY  FOLD', bg: '#2d5f8a', fg: '#fff4dc', awn: ['#2d5f8a', '#fff4dc'] }, escape: { f: 's', u: 1.6 } });
  // to the west
  building(-35, -24.5, -10.6, 0, 13, { c: '#c08a5b', trim: '#f0e2c6', shop: { f: 'e', t: 'HARDWARE', sub: 'KEYS CUT  NO QUESTIONS', bg: '#d8612c', fg: '#fff4dc', awn: ['#d8612c', '#fff4dc'] } });
  building(-35, -24.5, 0, 10.6, 9.5, { c: '#9d4a3a', shop: { f: 'e', t: 'FLOWERS', bg: '#e9a0a4', fg: '#7a1f35', awn: ['#e9a0a4', '#fff4dc'] }, escape: { f: 'e', u: 6.6 } });
  building(-35, -24.5, -33, -21.5, 16, { c: '#8f6f5a', trim: '#e3d3b8' });
  building(-35, -24.5, 21.5, 22.9, 5, { c: '#b4573d', win: [.7, .9] });
  building(22.5, 25.9, -33, -21.5, 9, { c: '#b7705a' });
  // sidewalk shed along the north side: the green plywood tunnel every New Yorker walks under
  {
    const id = nextId++; occ.push({ id, x0: -5, x1: 4, z0: -21.4, z1: -18.8, h: 3.4, cut: 1.5 });
    for (let x = -4.8; x <= 3.9; x += 1.74) for (const z of [-21.1, -18.95]) { box(x - .05, x + .05, 0, 2.3, z - .05, z + .05, '#8f8b84', 3, id); post(x, z, .1); }
    for (let x = -4.8; x < 3.5; x += 1.74) { const M = mat(x + .87, 1.2, -18.95, 0, 0, .85, 2.3, .04, .04); W.add(UNIT, M, '#8f8b84', 3, id); }
    box(-5, 4, 2.3, 2.45, -21.4, -18.75, '#8a6a45', 5, id); box(-5, 4, 2.4, 3.25, -18.82, -18.72, '#2f6b4f', 5, id); box(3.95, 4.05, 2.4, 3.25, -21.4, -18.72, '#2f6b4f', 5, id);
    sign(word('POST NO BILLS', '#2f6b4f', '#f3ead6', 60), 460, 74, 's', -.5, 2.84, -18.71, 4, .6, id);
  }
  // the park
  for (const [x, z, s] of [[2, 1.6, 1.05], [9.6, 1.5, 1.15], [2, 6.8, .95], [10, 6.8, 1]]) tree(x, z, s, FALL);
  lathe(6, .1, 4, [[1.7, 0], [1.7, .5], [1.62, .56], [1.5, .56], [1.44, .5], [1.42, .2]], '#c9bba4', 0, 0, 28);
  lathe(6, .1, 4, [[1.45, .36], [0, .36]], '#5fa0ad', 4, 0, 28);
  lathe(6, .1, 4, [[.3, .1], [.2, .3], [.16, .9], [.3, 1], [.75, 1.15], [.8, 1.24], [.7, 1.2], [0, 1.18]], '#c9bba4', 0, 0, 22);
  lathe(6, .1, 4, [[.7, 1.21], [0, 1.21]], '#5fa0ad', 4, 0, 22); lathe(6, .1, 4, [[.1, 1.2], [.08, 1.6], [.18, 1.7], [0, 1.78]], '#c9bba4');
  circles.push([6, 4, 1.72]);
  bench(6, .85, 0); bench(6, 7.2, Math.PI); bench(1.1, 4.2, Math.PI / 2); lamp(3.6, 1.3); lamp(8.6, 6.9);
  // street trees and furniture
  tree(-9.5, 10.2, .85, GREEN); tree(12.9, -3.2, .85, GREEN); tree(-10, -18.9, .85, FALL); tree(9.5, -18.9, .9, GREEN); tree(-21.9, 5.6, .9, FALL); tree(-21.9, -5.5, .85, GREEN);
  tree(6, 21.6, .85, FALL); tree(24.6, -6, .85, FALL); tree(24.7, 5, .9, GREEN); tree(-8, 21.6, .8, GREEN);
  hydrant(1.4, 10.2); hydrant(-21.8, 9); hydrant(21.8, -9); hydrant(-3, -18.6);
  bin(12.9, 9.2); bin(-12.8, -9.6); bin(22, 9.5); bin(13, -18.8); bags(-8.1, 8.6); bags(-13.1, 3); bags(23.8, -1); bags(10.2, -1.2);
  signal(13.4, 10.5, 1, 0); signal(-13.4, 10.5, -1, 0); signal(13.4, -18.6, 1, 0); signal(-21.6, -10.4, 1, 0);
  // mail box
  W.add(soft(.62, .95, .55, .1), mat(10.6, .85, 10.2), '#28508a', 3); for (const a of [-.22, .22]) box(10.6 + a - .04, 10.6 + a + .04, 0, .42, 10, 10.4, '#1f3d69', 3); solid(10.25, 10.95, 9.9, 10.5);
  // hot dog cart with its umbrella
  {
    const x = 8, z = 9.9; W.add(soft(1.7, .8, .95, .08), mat(x, .82, z), '#cfd0cc', 3); W.add(soft(1.74, .26, .99, .06), mat(x, .74, z), '#d8412f', 3);
    for (const a of [-.6, .6]) W.add(new T.CylinderGeometry(.27, .27, .1, 14), mat(x + a, .4, z + .5, Math.PI / 2), '#26221f');
    W.add(new T.CylinderGeometry(.03, .03, 1.7, 6), mat(x, 1.9, z), '#8c8a84', 3);
    const id = nextId++; occ.push({ id, x0: x - 1.2, x1: x + 1.2, z0: z - 1.2, z1: z + 1.2, h: 2.9, cut: 1.9 });
    for (let k = 0; k < 8; k++) W.add(new T.ConeGeometry(1.35, .55, 2, 1, true, k * Math.PI / 4, Math.PI / 4), mat(x, 2.72, z), k % 2 ? '#f3c22e' : '#d8412f', 0, id);
    for (const a of [-.45, -.1, .25]) { W.add(new T.CylinderGeometry(.06, .06, .28, 8), mat(x + a, 1.28, z + .1, 0, 0, Math.PI / 2), '#e9b872'); }
    solid(x - .9, x + .9, z - .55, z + .55);
  }
  // subway stairs
  {
    const x0 = -3.6, x1 = -.2, z0 = 20.7, z1 = 21.6, g = '#1f4a3a';
    W.add(new T.PlaneGeometry(1, 1), mat((x0 + x1) / 2, KERB + .012, (z0 + z1) / 2, -Math.PI / 2, 0, 0, x1 - x0, z1 - z0, 1), '#1a1613');
    for (let k = 0; k < 7; k++) box(x1 - .1 - k * .42 - .12, x1 - .1 - k * .42, KERB, KERB + .02, z0 + .08, z1 - .08, ['#b7ab99', '#9b907f', '#7e7467', '#61594f', '#474139', '#322d28', '#231f1b'][k]);
    for (const z of [z0, z1]) { box(x0, x1, .95, 1.03, z - .04, z + .04, g, 3); box(x0, x1, .3, .36, z - .03, z + .03, g, 3); for (let x = x0; x <= x1 + .01; x += .34) box(x - .025, x + .025, KERB, 1, z - .025, z + .025, g, 3); }
    box(x0 - .04, x0 + .04, KERB, 1.03, z0, z1, g, 3);
    for (const z of [z0, z1]) { box(x1 - .05, x1 + .05, 0, 1.75, z - .05, z + .05, g, 3); W.add(new T.SphereGeometry(.18, 14, 10), mat(x1, 1.9, z), '#5fc27a', 6); }
    sign((c, w, h) => { word('  CRUMB ST', '#1d1b1a', '#fff', 50)(c, w, h); c.fillStyle = '#e8b023'; c.beginPath(); c.arc(40, h / 2, 25, 0, 7); c.fill(); c.fillStyle = '#1d1b1a'; c.font = '34px Bowlby, Arial Black'; c.fillText('P', 40, h / 2 + 3); }, 420, 74, 's', (x0 + x1) / 2, .72, z1 + .05, 2.5, .44);
    solid(x0 - .1, x1 + .1, z0 - .08, z1 + .08);
  }
  // steam pipe in the road
  for (let k = 0; k < 6; k++) W.add(new T.CylinderGeometry(.27 - k * .008, .28 - k * .008, .4, 16), mat(18.9, .2 + k * .4, 2), k % 2 ? '#f4eee2' : '#ec6a2c');
  post(18.9, 2, .34);
  // parked cars leave gaps you can slip through
  park('red', -7.5, 17, Math.PI / 2); park('van', -2.4, 17, Math.PI / 2); park('cream', 3.2, 17, -Math.PI / 2); park('green', 8.6, 17, Math.PI / 2);
  park('blue', 20, -7, 0); park('cream', 20, 8, 0); park('van', -20, 1.5, 0); park('green', -20, -4, Math.PI); park('cab', -20, 7, 0);
  park('blue', -8, -17, Math.PI / 2); park('red', 1, -17, -Math.PI / 2); park('cream', 7, -17, Math.PI / 2);
  // barriers where the streets leave the board
  const saw = (x, z, turn) => {
    for (const s of [-1.1, 1.1]) for (const a of [-.35, .35]) W.add(UNIT, turn ? mat(x + a * .5, .4, z + s, 0, 0, a, .07, .95, .07) : mat(x + s, .4, z + a * .5, -a, 0, 0, .07, .95, .07), '#d9d2c2', 5);
    for (let k = 0; k < 10; k++) { const q = -1.35 + k * .3; turn ? box(x - .04, x + .04, .62, .86, z + q - .15, z + q + .15, k % 2 ? '#ec6a2c' : '#f4eee2') : box(x + q - .15, x + q + .15, .62, .86, z - .04, z + .04, k % 2 ? '#ec6a2c' : '#f4eee2'); }
  };
  for (const x of [-19.2, -15.8, 15.8, 19.2]) saw(x, -21.8); for (const z of [-16.2, -12.8, 12.8, 16.2]) saw(-24.8, z, 1);
  // low railing along the two open edges of the board
  for (let x = -21; x < 26; x += 1) if (!(x > -21 && x < -14.5) && !(x > 13.5 && x < 21)) { box(x - .03, x + .03, KERB, .7, 22.75, 22.81, '#2b3a34', 3); box(x, x + 1, .64, .7, 22.75, 22.81, '#2b3a34', 3); }
  for (let z = -18; z < 23; z += 1) if (!(z > -18.5 && z < -11.5) && !(z > 10.5 && z < 18)) { box(25.75, 25.81, KERB, .7, z - .03, z + .03, '#2b3a34', 3); box(25.75, 25.81, .64, .7, z, Math.min(23, z + 1), '#2b3a34', 3); }
  // street signs
  const st = (c, w, h) => { c.fillStyle = '#1c6b46'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 44px Onest, Arial'; };
  sign((c, w, h) => { st(c, w, h); c.fillText('Crumb St', w / 2, h / 2 + 2); }, 230, 62, 's', 13.4, 2.4, 10.6, 1.25, .34);
  sign((c, w, h) => { st(c, w, h); c.fillText('Bread Av', w / 2, h / 2 + 2); }, 230, 62, 'e', 13.52, 2.02, 10.5, 1.25, .34);
}

/* ---------- the ground, painted once ---------- */
function paintGround() {
  const S = 52, w = BOARD.x1 - BOARD.x0, h = BOARD.z1 - BOARD.z0, cv = document.createElement('canvas'); cv.width = w * S; cv.height = h * S;
  const g = cv.getContext('2d'); g.scale(S, S); g.translate(-BOARD.x0, -BOARD.z0);
  const fr = (r, c) => { g.fillStyle = c; g.fillRect(r[0], r[2], r[1] - r[0], r[3] - r[2]); };
  const grain = (dark, light, n) => { const t = document.createElement('canvas'); t.width = t.height = 256; const q = t.getContext('2d'); for (let k = 0; k < n; k++) { q.fillStyle = R() < .5 ? dark : light; const s = rr(.5, 1.7); q.fillRect(R() * 256, R() * 256, s, s); } const p = g.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / S)); return p; };
  const all = [BOARD.x0, BOARD.x1, BOARD.z0, BOARD.z1];
  fr(all, '#837b77');
  for (let k = 0; k < 70; k++) { g.fillStyle = `rgba(${R() < .5 ? '40,34,32' : '140,128,118'},${rr(.05, .13)})`; g.beginPath(); g.ellipse(rr(-36, 26), rr(-34, 23), rr(.6, 3), rr(.4, 1.6), R() * 3, 0, 7); g.fill(); }
  // tyre tracks
  g.strokeStyle = 'rgba(35,28,26,.13)'; g.lineWidth = .5;
  for (const o of [1.2, 2.6]) { g.strokeRect(-14 - o, -11 - o, 28 + o * 2, 22 + o * 2); }
  // old repairs and cracks
  for (const [x, z, a, b] of [[-3, 12.3, 3.2, 1.2], [15.2, -6, 1.3, 3], [-17, 4, 1.2, 2.6], [7, -14, 2.6, 1], [16, 13, 2, 1.4]]) { fr([x, x + a, z, z + b], '#726b67'); g.strokeStyle = '#4a4543'; g.lineWidth = .06; g.strokeRect(x, z, a, b); }
  g.lineWidth = .035; g.strokeStyle = 'rgba(38,32,30,.6)';
  for (let k = 0; k < 34; k++) { let x = rr(-24, 25), z = rr(-21, 22), a = R() * 6; g.beginPath(); g.moveTo(x, z); for (let q = 0; q < 9; q++) { a += rr(-.7, .7); x += Math.cos(a) * .3; z += Math.sin(a) * .3; g.lineTo(x, z); } g.stroke(); }
  g.fillStyle = grain('rgba(40,34,32,.2)', 'rgba(226,214,200,.18)', 9000); g.fillRect(-36, -34, 62, 57);
  // markings, worn
  const paint = 'rgba(240,232,214,.9)';
  g.fillStyle = paint;
  for (let x = -12; x < 12; x += 2.4) for (const z of [-14.6, 14.4]) g.fillRect(x, z, 1.3, .13);
  for (let z = -9; z < 9; z += 2.4) for (const x of [-17.6, 17.4]) g.fillRect(x, z, .13, 1.3);
  for (let x = -34; x < -24; x += 2.4) for (const z of [-14.6, 14.4]) g.fillRect(x, z, 1.3, .13);
  for (let z = -33; z < -21; z += 2.4) for (const x of [-17.6, 17.4]) g.fillRect(x, z, .13, 1.3);
  const zebraV = (x, z0, z1) => { for (let z = z0 + .3; z < z1 - .3; z += .92) g.fillRect(x, z, 1.9, .5); };
  const zebraH = (z, x0, x1) => { for (let x = x0 + .3; x < x1 - .3; x += .92) g.fillRect(x, z, .5, 1.9); };
  for (const [a, b] of [[-18, -11], [11, 18]]) { zebraV(-13.6, a, b); zebraV(11.7, a, b); zebraV(-23.6, a, b); zebraV(21.6, a, b); }
  for (const [a, b] of [[-21, -14], [14, 21]]) { zebraH(-10.6, a, b); zebraH(8.7, a, b); zebraH(-20.4, a, b); zebraH(18.6, a, b); }
  // turn arrows
  const arrow = (x, z, r) => { g.save(); g.translate(x, z); g.rotate(r); g.fillRect(-.1, -.9, .2, 1.3); g.beginPath(); g.moveTo(-.42, -.7); g.lineTo(0, -1.5); g.lineTo(.42, -.7); g.fill(); g.restore(); };
  arrow(-15.9, -3, 0); arrow(5, -12.8, Math.PI / 2); arrow(15.9, 4, Math.PI); arrow(-5, 12.8, -Math.PI / 2);
  g.fillStyle = grain('rgba(92,86,82,.75)', 'rgba(110,102,96,.5)', 3800); g.fillRect(-36, -34, 62, 57);
  for (const [x, z] of [[-9, 14.2], [6, -14.4], [16.4, -2], [-16.6, 9.4], [17.6, 14.6], [1.5, 15]]) { g.fillStyle = '#453f3c'; g.beginPath(); g.arc(x, z, .42, 0, 7); g.fill(); g.strokeStyle = '#7a716b'; g.lineWidth = .05; for (const r of [.38, .26, .14]) { g.beginPath(); g.arc(x, z, r, 0, 7); g.stroke(); } }
  // sidewalks: slabs, joints, gum
  for (const b of BLOCKS) {
    fr(b, '#c2b5a4');
    g.save(); g.beginPath(); g.rect(b[0], b[2], b[1] - b[0], b[3] - b[2]); g.clip();
    for (let x = b[0]; x < b[1]; x += 1.5) for (let z = b[2]; z < b[3]; z += 1.5) { g.fillStyle = R() < .5 ? `rgba(255,240,215,${R() * .2})` : `rgba(96,76,62,${R() * .2})`; g.fillRect(x, z, 1.5, 1.5); }
    g.strokeStyle = 'rgba(92,74,62,.55)'; g.lineWidth = .05;
    for (let x = b[0]; x <= b[1]; x += 1.5) { g.beginPath(); g.moveTo(x, b[2]); g.lineTo(x, b[3]); g.stroke(); } for (let z = b[2]; z <= b[3]; z += 1.5) { g.beginPath(); g.moveTo(b[0], z); g.lineTo(b[1], z); g.stroke(); }
    for (let k = 0; k < 160; k++) { g.fillStyle = 'rgba(66,52,46,.42)'; g.beginPath(); g.arc(rr(b[0], b[1]), rr(b[2], b[3]), rr(.025, .06), 0, 7); g.fill(); }
    g.fillStyle = grain('rgba(80,62,50,.2)', 'rgba(255,246,230,.26)', 6500); g.fillRect(b[0], b[2], b[1] - b[0], b[3] - b[2]);
    g.strokeStyle = '#9d9184'; g.lineWidth = .44; g.strokeRect(b[0], b[2], b[1] - b[0], b[3] - b[2]); g.strokeStyle = 'rgba(70,56,48,.5)'; g.lineWidth = .04; g.strokeRect(b[0] + .23, b[2] + .23, b[1] - b[0] - .46, b[3] - b[2] - .46);
    g.restore();
  }
  // alleys
  fr([-5, -3.6, -8, 8], '#8f8274'); fr([-11, -5, -.9, .5], '#8f8274'); fr([-3.6, .2, -1.6, .2], '#8f8274'); fr([3.4, 4.8, -8, -2], '#8f8274'); fr([.2, 11, -2, .2], '#a69683');
  g.fillStyle = grain('rgba(50,40,34,.35)', 'rgba(220,206,190,.2)', 5000); g.fillRect(-11, -2, 22, 2.5); g.fillRect(-5, -8, 1.4, 16); g.fillRect(3.4, -8, 1.4, 6);
  // the park: grass, a round path, leaves
  g.save(); g.beginPath(); g.rect(PARK[0], PARK[2], PARK[1] - PARK[0], PARK[3] - PARK[2]); g.clip();
  fr(PARK, '#8c9c4c');
  for (let k = 0; k < 5200; k++) { const x = rr(...PARK.slice(0, 2)), z = rr(...PARK.slice(2)); g.strokeStyle = pick(['rgba(70,92,38,.5)', 'rgba(176,180,84,.5)', 'rgba(120,136,58,.6)']); g.lineWidth = .025; g.beginPath(); g.moveTo(x, z); g.lineTo(x + rr(-.06, .06), z - rr(.06, .17)); g.stroke(); }
  g.lineCap = 'butt';
  for (const [c, lw] of [['#9d8a6c', 1.75], ['#d5c09a', 1.6]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(0, 4); g.lineTo(11, 4); g.moveTo(6, 0); g.lineTo(6, 8); g.stroke(); g.beginPath(); g.arc(6, 4, 2.5, 0, 7); g.fillStyle = c; g.lineWidth = lw * .5; g.fill(); g.stroke(); }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${R() < .5 ? '130,104,70' : '240,224,186'},.35)`; const a = R() * 6.3, r = R() * 3; g.fillRect(6 + Math.cos(a) * r, 4 + Math.sin(a) * r, .06, .06); }
  g.restore();
  const leaf = (x, z, n, s, cols) => { for (let k = 0; k < n; k++) { const a = R() * 6.3, r = Math.sqrt(R()) * s; g.fillStyle = pick(cols); g.beginPath(); g.ellipse(x + Math.cos(a) * r, z + Math.sin(a) * r, .095, .05, R() * 3, 0, 7); g.fill(); } };
  for (const [x, z] of [[2, 1.6], [9.6, 1.5], [2, 6.8], [10, 6.8], [-10, -18.9], [-21.9, 5.6], [6, 21.6], [24.6, -6]]) { leaf(x, z, 90, 2.1, FALL); }
  for (const [x, z] of [[-9.5, 10.2], [12.9, -3.2], [9.5, -18.9], [-21.9, -5.5], [24.7, 5]]) leaf(x, z, 26, 1.6, GREEN);
  // contact shadows
  g.save(); g.shadowColor = 'rgba(46,28,20,.85)'; g.shadowBlur = 34; g.fillStyle = '#3c2f28';
  for (const [a, b, c, d] of rects) { g.beginPath(); g.rect(a, c, b - a, d - c); g.fill(); }
  g.shadowBlur = 16; for (const [x, z, r] of circles) { g.beginPath(); g.arc(x, z, r * .9, 0, 7); g.fill(); }
  g.restore();
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- where birds can walk ---------- */
const CS = .25, GX = Math.ceil((26 + 25) / CS), GZ = Math.ceil((23 + 22) / CS), OX = -25, OZ = -22;
const D = new Float32Array(GX * GZ), H = new Float32Array(GX * GZ);
function bake() {
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
    const x = OX + i * CS, z = OZ + j * CS; let d = 9;
    for (const [a, b, c, e] of rects) { const dx = Math.max(a - x, x - b), dz = Math.max(c - z, z - e); const q = dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); if (q < d) d = q; }
    for (const [a, b, r] of circles) { const q = Math.hypot(x - a, z - b) - r; if (q < d) d = q; }
    D[j * GX + i] = d;
    let y = 0; for (const [a, b, c, e] of BLOCKS) { const q = Math.min(x - a, b - x, z - c, e - z); y = Math.max(y, clamp(q / .3 + .5) * KERB); } H[j * GX + i] = y;
  }
}
const samp = (A, x, z) => {
  const u = clamp((x - OX) / CS, 0, GX - 1.01), v = clamp((z - OZ) / CS, 0, GZ - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GX + i;
  return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + GX] * (1 - a) + A[k + GX + 1] * a) * b;
};

const dist = (x, z) => samp(D, x, z);

/* ---------- the model board's cut edge, with a train going by underneath ---------- */
function edge(scene) {
  const E = new Build(), { x0, x1, z0, z1 } = BOARD;
  const slab = (y0, y1, c, inset = 0) => { box(x0, x1 - inset, y0, y1, z0, z1 - inset, c, 0, 0, E); };
  slab(-.3, -.02, '#4a4341'); slab(-.75, -.3, '#a79a89'); slab(-1.5, -.75, '#7a5840'); slab(-3.7, -1.5, '#3a302b', 1.6); slab(-4.1, -3.7, '#a79a89'); slab(-6, -4.1, '#6b4a35'); slab(-6.4, -6, '#d9c7a8');
  const stone = new T.IcosahedronGeometry(1, 0);
  for (let k = 0; k < 150; k++) { const y = R() < .4 ? rr(-1.4, -.85) : rr(-5.8, -4.3), s = rr(.06, .24), c = pick(['#8d6b50', '#a58a6c', '#5a3f2e', '#c2ab8a']); R() < .55 ? E.add(stone, mat(rr(x0, x1), y, z1, R() * 3, R() * 3, 0, s), c) : E.add(stone, mat(x1, y, rr(z0, z1), R() * 3, R() * 3, 0, s), c); }
  for (let x = x0 + 1; x < x1; x += 2.4) box(x, x + .18, -3.7, -1.5, z1 - .3, z1 - .12, '#6f675f', 3, 0, E); for (let z = z0 + 1; z < z1; z += 2.4) box(x1 - .3, x1 - .12, -3.7, -1.5, z, z + .18, '#6f675f', 3, 0, E);
  const m = patch(new T.MeshStandardMaterial({ vertexColors: true })); const g = new T.Mesh(E.geo(), m); g.receiveShadow = true; scene.add(g);
  const TR = new Build();
  for (let k = 0; k < 4; k++) { const o = k * 7.4; TR.add(soft(7, 1.7, 1, .16), mat(o, 0, 0), '#c9ccca', 3); box(o - 3.4, o + 3.4, .5, .62, .45, .52, '#2d5f8a', 3, 0, TR); for (let q = 0; q < 8; q++) box(o - 3.1 + q * .8, o - 2.55 + q * .8, -.1, .42, .45, .525, '#ffdf9a', 6, 0, TR); }
  const tm = patch(new T.MeshStandardMaterial({ vertexColors: true })); tm.clippingPlanes = [new T.Plane(new T.Vector3(-1, 0, 0), x1 - .35)];
  const tr = new T.Mesh(TR.geo(), tm); tr.position.set(-70, -2.7, z1 - 1); scene.add(tr); return tr;
}

let train, steam = [], steamMesh;
function init(scene) {
  construct(); bake();
  const m = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .86 }));
  const city = new T.Mesh(W.geo(), m); city.castShadow = city.receiveShadow = true; city.frustumCulled = false; scene.add(city);
  // signs
  const sgeo = new T.BufferGeometry(); for (const [k, a, n] of [['position', SP.p, 3], ['normal', SP.n, 3], ['color', SP.c, 3], ['aX', SP.x, 2], ['uv', SP.uv, 2]]) sgeo.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n)); sgeo.setIndex(SP.i);
  const st = new T.CanvasTexture(SIGN); st.colorSpace = T.SRGBColorSpace; st.anisotropy = 8;
  const sm = new T.Mesh(sgeo, patch(new T.MeshStandardMaterial({ map: st, vertexColors: true }), 1)); sm.receiveShadow = true; sm.frustumCulled = false; scene.add(sm);
  // ground: road plus raised sidewalks, all one painting
  const gp = [], gn = [], gu = [], gi = [], w = BOARD.x1 - BOARD.x0, h = BOARD.z1 - BOARD.z0;
  const quad = (a, b, c, d, y) => { const k = gp.length / 3; for (const [x, z] of [[a, d], [b, d], [b, c], [a, c]]) { gp.push(x, y, z); gn.push(0, 1, 0); gu.push((x - BOARD.x0) / w, 1 - (z - BOARD.z0) / h); } gi.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  quad(BOARD.x0, BOARD.x1, BOARD.z0, BOARD.z1, 0); for (const b of BLOCKS) quad(b[0], b[1], b[2], b[3], KERB);
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(new Float32Array(gp), 3)); gg.setAttribute('normal', new T.BufferAttribute(new Float32Array(gn), 3)); gg.setAttribute('uv', new T.BufferAttribute(new Float32Array(gu), 2)); gg.setIndex(gi);
  const ground = new T.Mesh(gg, new T.MeshStandardMaterial({ map: paintGround(), roughness: .95 })); ground.receiveShadow = true; scene.add(ground);
  const K = new Build(); for (const b of BLOCKS) box(b[0], b[1], 0, KERB - .004, b[2], b[3], '#a99c8d', 0, 0, K); const km = new T.Mesh(K.geo(), m); km.receiveShadow = true; scene.add(km);
  train = edge(scene);
  // moving cars
  for (const [k, s] of [['cab', 0], ['cab', 38], ['van', 72]]) { const me = new T.Mesh(car(k).geo(), m); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; scene.add(me); cars.push({ me, s, v: 0, x: 0, z: 0, yaw: 0, wait: 0, L: k === 'van' ? 2 : 1.75 }); }
  // steam
  steamMesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ color: '#fff6e8', transparent: true, opacity: .2, depthWrite: false }), 12); steamMesh.frustumCulled = false; scene.add(steamMesh);
  for (let k = 0; k < 12; k++) steam.push(k / 12);
}

/* cars go clockwise round the block, right turns only */
const RX = 16, RZ = 13, RC = 2.2, SX = 2 * (RX - RC), SZ = 2 * (RZ - RC), QC = Math.PI / 2 * RC, LOOP = 2 * SX + 2 * SZ + 4 * QC;
function road(s, o) {
  s = ((s % LOOP) + LOOP) % LOOP;
  const seg = [[SX, 1, 0, -RX + RC, -RZ], [QC, RX - RC, -RZ + RC, -Math.PI / 2], [SZ, 0, 1, RX, -RZ + RC], [QC, RX - RC, RZ - RC, 0], [SX, -1, 0, RX - RC, RZ], [QC, -RX + RC, RZ - RC, Math.PI / 2], [SZ, 0, -1, -RX, RZ - RC], [QC, -RX + RC, -RZ + RC, Math.PI]];
  for (const g of seg) {
    if (s < g[0]) {
      if (g.length === 5) { o.x = g[3] + g[1] * s; o.z = g[4] + g[2] * s; o.yaw = Math.atan2(g[1], g[2]); }
      else { const a = g[3] + s / RC; o.x = g[1] + Math.cos(a) * RC; o.z = g[2] + Math.sin(a) * RC; o.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); }
      return;
    } s -= g[0];
  }
}

const v0 = new T.Vector3();
/* focus: points that must stay visible. dir: unit vector from the ground towards the camera */
function update(dt, t, focus, dir) {
  U.uT.value = t;
  for (const o of occ) {
    let hide = false;
    for (const f of focus) {
      let a = 0, b = 60; const pad = .08; if (dist(f[0], f[1]) < .12) continue;
      for (const [p, d, lo, hi] of [[f[0], dir.x, o.x0 - pad, o.x1 + pad], [.3, dir.y, 0, o.h], [f[1], dir.z, o.z0 - pad, o.z1 + pad]]) { const i = (lo - p) / d, j = (hi - p) / d; a = Math.max(a, Math.min(i, j)); b = Math.min(b, Math.max(i, j)); }
      if (a < b) { hide = true; break; }
    }
    o.k = (o.k ?? 0) + ((hide ? 1 : 0) - (o.k ?? 0)) * Math.min(1, dt * (hide ? 9 : 5));
    const k = o.k * o.k * (3 - 2 * o.k); U.uCut.value[o.id] = k < .004 ? 99 : o.h + .5 + (o.cut - o.h - .5) * k;
  }
  train.position.x += dt * 11; if (train.position.x > 60) train.position.x = -140;
  for (let k = 0; k < 12; k++) { const q = steam[k] = (steam[k] + dt * .16) % 1; steamMesh.setMatrixAt(k, mat(18.9 + q * q * 1.9 + Math.sin(k * 5 + q * 4) * .15, 2.4 + q * 2.6, 2 - q * q * .8, 0, 0, 0, (.2 + q * .75) * Math.sin(Math.min(1, q * 1.08) * Math.PI) ** .6)); } steamMesh.instanceMatrix.needsUpdate = true;
}

return { SIGN, init, update, Build, mat, soft, box, cars, road, LOOP, WALK, KERB, R, rr, pick, clamp, dist, height: (x, z) => samp(H, x, z) };
})();
