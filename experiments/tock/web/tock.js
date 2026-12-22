/* Tock. One toy per minute. The arms are the clock hands, so the time decides the pose.
   The server (server/index.js) decides who owns a minute. Without one (a file, GitHub Pages) toys stay on the device,
   and two test switches work: ?now=10:10 (or 11:10:50) starts the clock there, ?free lifts the one a day limit. */
(() => {
const T = THREE, $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- time ---------- */
const LOCAL = location.protocol === 'file:' || /\.github\.io$/.test(location.hostname);
let shift = 0;
if (LOCAL && /^\d?\d:\d\d(:\d\d)?$/.test(Q.get('now') || '')) {
  const [h, m, s = 0] = Q.get('now').split(':').map(Number), d = new Date();
  d.setHours(h, m, s, 0); shift = d - Date.now();
}
const now = () => new Date(Date.now() + shift);
const p2 = n => String(n).padStart(2, '0');
const idOf = d => d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + p2(d.getHours()) + p2(d.getMinutes());
// a toy's key: the wall clock minute, then how far this clock is from UTC (e0900 ahead, w0800 behind)
const zone = d => { const o = -d.getTimezoneOffset(), a = Math.abs(o); return (o < 0 ? 'w' : 'e') + p2(a / 60 | 0) + p2(a % 60); };
const keyOf = d => idOf(d) + zone(d);
const startOf = k => Date.UTC(+k.slice(0, 4), k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10), +k.slice(10, 12)) - (+k.slice(13, 15) * 60 + +k.slice(15, 17)) * (k[12] === 'w' ? -6e4 : 6e4);
const parse = id => { const n = (a, b) => +id.slice(a, b); return { d: new Date(n(0, 4), n(4, 6) - 1, n(6, 8), n(8, 10), n(10, 12)), h: n(8, 10), m: n(10, 12) }; };
const clock = (h, m) => (h % 12 || 12) + ':' + p2(m);

/* ---------- what kind of toy a minute makes ---------- */
const SPECIAL = {
  midnight: 'Midnight', chrome: 'Chrome', count: 'Counting', glass: 'Glass', split: 'Half and half', pearl: 'Pearl'
};
function special(h, m) {
  const s = clock(h, m).replace(':', ''), gap = Math.abs(((h % 12) * 30 + m * .5 - m * 6 + 540) % 360 - 180);
  if (!h && !m) return 'midnight';
  if (/^(\d)\1+$/.test(s)) return 'chrome';
  if ('123456'.includes(s)) return 'count';
  if (gap < 2.8) return 'glass';
  if (gap > 177.2) return 'split';
  if (!m) return 'pearl';
}
const perDay = {};
for (let i = 0; i < 1440; i++) { const k = special(i / 60 | 0, i % 60); if (k) perDay[k] = (perDay[k] || 0) + 1; }

/* The day in twelve looks. bg, ink, then [body, dipped hands, dot] */
const DAY = [
  ['#241c5c', '#b9a8ff', ['#ff5b3a', '#ffd23e', '#241c5c'], ['#a992ff', '#ff5b3a', '#fff3d6'], ['#ffe9c7', '#7b5cff', '#ff5b3a']],
  ['#0f3b46', '#5fd6c5', ['#f7a8c4', '#e8402a', '#0f3b46'], ['#ffce3a', '#f7a8c4', '#e8402a'], ['#5fd6c5', '#ffe9c7', '#e8402a']],
  ['#5a2a6b', '#ffa2c0', ['#ffb01f', '#ff5e7e', '#fff3d6'], ['#ff6f91', '#ffd98a', '#5a2a6b'], ['#8fd0ff', '#ff6f91', '#fff3d6']],
  ['#ff9f87', '#7a1f2e', ['#2f6bff', '#ffe3c2', '#e02d3c'], ['#fff0dc', '#e02d3c', '#2f6bff'], ['#e02d3c', '#ffc21a', '#fff0dc']],
  ['#9bd3ff', '#123a8c', ['#ff4b2b', '#fff6e3', '#123a8c'], ['#ffc91f', '#ff4b2b', '#fff6e3'], ['#1f56e0', '#ffc91f', '#fff6e3']],
  ['#ffc21a', '#6b2206', ['#f0442e', '#fff3d6', '#1d4ed8'], ['#1d4ed8', '#f0442e', '#fff3d6'], ['#ff8ab3', '#1d4ed8', '#fff3d6']],
  ['#f6ead3', '#e8402a', ['#e8402a', '#1b7f5c', '#ffd23e'], ['#1b7f5c', '#ffb3c9', '#e8402a'], ['#ffb21f', '#2446c8', '#fff']],
  ['#a8dcb0', '#0d5138', ['#ff6a2b', '#ffe07a', '#0d5138'], ['#ff93bd', '#c3263b', '#fff6e3'], ['#0f8a5f', '#ff93bd', '#ffe07a']],
  ['#ff8f3c', '#6a1330', ['#ffd3e0', '#c81e4a', '#2b3fc4'], ['#2b3fc4', '#ffd23e', '#ffd3e0'], ['#c81e4a', '#ffd3e0', '#ffd23e']],
  ['#f0607e', '#5b0c33', ['#ffd13b', '#fff0dc', '#5b0c33'], ['#ffe5d3', '#3a37c9', '#ffd13b'], ['#5a35c9', '#ffd13b', '#ffe5d3']],
  ['#3b2f8f', '#ffb27a', ['#ff7a3d', '#ffd9ec', '#3b2f8f'], ['#64dcc0', '#ff7a3d', '#fff3d6'], ['#ff8fc0', '#ffe07a', '#3b2f8f']],
  ['#152a5e', '#8fb4ff', ['#ffcf4a', '#ff5c5c', '#152a5e'], ['#ff5c5c', '#a8e3ff', '#fff3d6'], ['#a8e3ff', '#ffcf4a', '#ff5c5c']]
];
function toyOf(id) {
  const { d, h, m } = parse(id);
  let s = 2166136261; for (const c of id < '20261222' ? id.slice(0, 12) : id) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 13, 3266489917); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
  rnd(); rnd();
  const day = DAY[h >> 1], k = special(h, m), [body, dip, dot] = day[2 + (rnd() * 3 | 0)], r = rnd();
  const finish = k || (r < .44 ? 'vinyl' : r < .66 ? 'rubber' : r < .84 ? 'swirl' : 'speckle');
  const name = k ? SPECIAL[k] : { vinyl: 'Vinyl', rubber: 'Rubber', swirl: 'Swirl', speckle: 'Speckle' }[finish];
  return { id, d, h, m, bg: day[0], ink: day[1], body, dip, dot, finish, seed: rnd() * 50, time: clock(h, m),
    label: k ? `${name}. ${perDay[k] === 1 ? 'One' : perDay[k]} a day` : name,
    date: `${d.toLocaleDateString('en-US', { weekday: 'long' })} ${h < 5 || h > 20 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` };
}

/* ---------- the sculpt: a soft union of a body and two clock hands ---------- */
const HOUR = { len: 1.5, a: .5, b: .52, z: -.1 }, MIN = { len: 2.2, a: .36, b: .4, z: .34 };
function hands(t) {
  const e = (deg, H) => { const a = deg * Math.PI / 180; return [Math.sin(a) * H.len, Math.cos(a) * H.len, H.z]; };
  return { hour: e((t.h % 12) * 30 + t.m * .5, HOUR), min: e(t.m * 6, MIN) };
}
function field(t) {
  const H = hands(t);
  const arm = (x, y, z, e, k) => {
    const u = clamp((x * e[0] + y * e[1] + z * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2));
    return Math.hypot(x - e[0] * u, y - e[1] * u, z - e[2] * u) - mix(k.a, k.b, u * u);
  };
  const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  return (x, y, z) => {
    const yy = y + .06, body = (Math.hypot(x / 1.08, yy, z / .9) - 1) * .92;
    return join(join(body, arm(x, y, z, H.hour, HOUR), .42), arm(x, y, z, H.min, MIN), .34);
  };
}
function sculpt(t) {                       // surface nets, then every vertex is slid onto the true surface
  const f = field(t), s = .066, X = 2.75, Z = 1.18, nx = Math.ceil(2 * X / s), nz = Math.ceil(2 * Z / s), W = nx + 1;
  const g = new Float32Array(W * W * (nz + 1)), at = (i, j, k) => i + W * (j + W * k);
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= nx; j++) for (let i = 0; i <= nx; i++) g[at(i, j, k)] = f(i * s - X, j * s - X, k * s - Z);
  const ids = new Int32Array(g.length).fill(-1), pos = [], idx = [], c = [0, 1, W, W + 1, W * W, W * W + 1, W * W + W, W * W + W + 1];
  for (let k = 0; k < nz; k++) for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) {
    const o = at(i, j, k); let mask = 0;
    for (let q = 0; q < 8; q++) if (g[o + c[q]] < 0) mask |= 1 << q;
    if (!mask || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) {
      const A = g[o + c[a]], B = g[o + c[a | b]]; if (A < 0 === B < 0) continue;
      const u = A / (A - B); x += (a & 1) + (b === 1 ? u : 0); y += (a >> 1 & 1) + (b === 2 ? u : 0); z += (a >> 2) + (b === 4 ? u : 0); n++;
    }
    ids[o] = pos.length / 3; pos.push((i + x / n) * s - X, (j + y / n) * s - X, (k + z / n) * s - Z);
  }
  const quad = (a, b, d, e, flip) => flip ? idx.push(a, d, b, b, d, e) : idx.push(a, b, d, b, e, d);
  const D = [1, W, W * W];
  for (let o = 0; o < g.length; o++) if (ids[o] >= 0) for (let a = 0; a < 3; a++) {
    const A = g[o] < 0, B = g[o + D[a]] < 0; if (A === B) continue;
    const u = D[(a + 1) % 3], v = D[(a + 2) % 3];
    if (o - u - v < 0) continue;
    quad(ids[o - u - v], ids[o - v], ids[o - u], ids[o], !A);
  }
  const P = new Float32Array(pos), N = new Float32Array(P.length), e = .004;
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2], a, b, d;
    for (let r = 0; r < 3; r++) {
      a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); d = f(x, y, z + e) - f(x, y, z - e);
      const l = Math.hypot(a, b, d) || 1, v = f(x, y, z) / (l / (2 * e)); a /= l; b /= l; d /= l;
      if (r < 2) { x -= a * v; y -= b * v; z -= d * v; }
    }
    P.set([x, y, z], i); N.set([a, b, d], i);
  }
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setIndex(idx);
  return G;
}

/* ---------- paint ---------- */
const lag = { value: new T.Vector3() };
const MODE = { vinyl: 0, rubber: 0, swirl: 1, speckle: 2, split: 3, count: 4, midnight: 5, chrome: 9, glass: 9, pearl: 0 };
function paint(t) {
  const o = { color: t.body, roughness: .3, clearcoat: 1, clearcoatRoughness: .06 };
  if (t.finish === 'rubber') Object.assign(o, { roughness: .62, clearcoat: 0, sheen: .6, sheenRoughness: .5, sheenColor: new T.Color(t.body).lerp(new T.Color('#fff'), .5) });
  if (t.finish === 'chrome') Object.assign(o, { color: '#fff', metalness: 1, roughness: .03, clearcoat: 0 });
  if (t.finish === 'glass') Object.assign(o, { color: '#fff', roughness: .02, transmission: 1, thickness: 1.5, ior: 1.32, attenuationColor: new T.Color(t.body), attenuationDistance: 2.6, dispersion: 2 });
  if (t.finish === 'pearl') Object.assign(o, { roughness: .28, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [260, 260], color: '#f6eee8', metalness: .25 });
  if (t.finish === 'midnight') Object.assign(o, { color: '#0a0920', roughness: .2 });
  const M = new T.MeshPhysicalMaterial(o), H = hands(t), C = c => ({ value: new T.Color(c) });
  M.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uLag: lag, uH: { value: new T.Vector3(...H.hour) }, uM: { value: new T.Vector3(...H.min) }, uDip: C(t.finish === 'pearl' ? '#ffd9e6' : t.dip), uDot: C(t.dot), uMode: { value: MODE[t.finish] }, uSeed: { value: t.seed } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform vec3 uLag;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; transformed+=uLag*pow(max(length(position)-.75,0.),1.4);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; uniform vec3 uH,uM,uDip,uDot; uniform float uMode,uSeed;
      vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
      float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        #define V(a) h3(i+a+50.).x
        return mix(mix(mix(V(vec3(0,0,0)),V(vec3(1,0,0)),f.x),mix(V(vec3(0,1,0)),V(vec3(1,1,0)),f.x),f.y),mix(mix(V(vec3(0,0,1)),V(vec3(1,0,1)),f.x),mix(V(vec3(0,1,1)),V(vec3(1,1,1)),f.x),f.y),f.z);}
      float edge(float e,float x){float w=fwidth(x);return smoothstep(e-w,e+w,x);}
      vec3 pal(float k){k=mod(k,5.);return k<.5?vec3(.86,.05,.02):k<1.5?vec3(1.,.55,.02):k<2.5?vec3(1.,.36,.5):k<3.5?vec3(.02,.1,.68):vec3(.96,.86,.68);}`)
    .replace('#include <color_fragment>', `
      vec3 col=diffuseColor.rgb;
      if(uMode<8.5){
        if(uMode>.5&&uMode<1.5){vec3 q=vP*.9+uSeed;q+=1.7*vec3(ns(q),ns(q+9.),ns(q+17.));float w=sin((ns(q*1.1)*2.+vP.y*.35)*9.);col=mix(col,uDip,edge(.25,w));}
        else if(uMode>1.5&&uMode<2.5){float d=9.;vec3 id;vec3 q=vP*3.6+uSeed;vec3 i=floor(q);
          for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 o=i+vec3(a,b,c),h=h3(o+50.);float l=length(q-o-.2-.6*h)-.14-.2*h.y;if(l<d){d=l;id=h;}}
          float w=length(fwidth(vP))*2.;col=mix(id.x>.5?uDip:uDot,col,smoothstep(-w,w,d));}
        else if(uMode>2.5&&uMode<3.5){vec3 a=normalize(uM-uH);col=mix(col,uDip,edge(0.,dot(vP.xy,vec2(a.x,a.y))));}
        else if(uMode>3.5&&uMode<4.5){float r=length(vP.xy)*2.9+.2,k=floor(r),w=fwidth(r);col=mix(pal(k-1.),pal(k),smoothstep(0.,1.5*w,r-k));}
        if(uMode<.5)col=mix(col,uDip,edge(1.42,length(vP)));
      }
      float star=0.;
      if(uMode>4.5&&uMode<5.5){vec3 q=vP*4.2+uSeed,i=floor(q);for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 o=i+vec3(a,b,c),h=h3(o+50.);if(h.z>.3){float w=length(fwidth(vP))*3.,e=.07+.24*h.y*h.y;star=max(star,1.-smoothstep(e-w,e+w,length(q-o-.2-.6*h)));}}}
      diffuseColor.rgb=col;`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=star*vec3(1.,.9,.62);');
  };
  M.customProgramCacheKey = () => 'tock';
  return M;
}

/* ---------- stage ---------- */
const canvas = $('c'), R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 80);
scene.background = new T.Color('#ffc21a');
const room = new T.Scene(), pm = new T.PMREMGenerator(R), wall = new T.MeshBasicMaterial({ side: T.BackSide }); let env = null;
const ground = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshBasicMaterial({ side: T.DoubleSide })); ground.rotation.x = Math.PI / 2; ground.position.y = -3.2; room.add(ground);
function light(t) { const chrome = t.finish === 'chrome'; ground.visible = chrome; ground.material.color.set('#14161f').lerp(new T.Color(t.bg), .12); wall.color.set(t.bg).lerp(new T.Color(chrome ? '#aebdd6' : '#b9b4b8'), chrome ? .93 : .45).multiplyScalar(.95); const n = pm.fromScene(room, .02); scene.environment = n.texture; if (env) env.dispose(); env = n; }
{ // a photo studio: big soft boxes, because reflections are what make it look like a real object
  const e = room, box = (x, y, z, w, h, i, c = '#fff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), wall));
  box(-7, 7, 6, 6, 7, 9); box(8, 3, 5, 2, 9, 5, '#fff1e0'); box(0, 10, -3, 12, 4, 5); box(-9, -1, -4, 3, 9, 3, '#dfe8ff'); 
  box(9, 0, -7, 5, 10, .02); box(-3, -2, 12, 9, 3, .03);
  scene.environmentIntensity = .8;
}
const sun = new T.DirectionalLight('#fff6ea', 1.7); sun.position.set(-3.4, 11, 5); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 7; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 }); scene.add(sun);
const FLOOR = -3.12;
const floor = new T.Mesh(new T.PlaneGeometry(60, 40), new T.ShadowMaterial({ opacity: .26 })); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.receiveShadow = true; scene.add(floor);

const nc = document.createElement('canvas'); nc.width = 2048; nc.height = 900;
const ntex = new T.CanvasTexture(nc); ntex.colorSpace = T.SRGBColorSpace; ntex.anisotropy = 8;
const digits = new T.Mesh(new T.PlaneGeometry(1, 900 / 2048), new T.MeshBasicMaterial({ map: ntex, toneMapped: false }));
digits.position.z = -2.2; scene.add(digits);
function drawDigits(t) {
  const c = nc.getContext('2d'); c.fillStyle = t.bg; c.fillRect(0, 0, 2048, 900); c.fillStyle = t.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = '800px Bagel'; const w = c.measureText(t.time).width, s = Math.min(800, 800 * 1990 / w);
  c.font = s + 'px Bagel'; const b = c.measureText(t.time);
  c.fillText(t.time, 1024, 450 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2); ntex.needsUpdate = true;
}

const rig = new T.Group(), toy = new T.Group(); scene.add(rig); rig.add(toy);
const steel = new T.MeshPhysicalMaterial({ color: '#e9e9ee', metalness: 1, roughness: .16 });
const SY = FLOOR + .3, SH = -.75 - SY;
class Coil extends T.Curve { getPoint(u, v = new T.Vector3()) { const a = u * Math.PI * 2 * 6.5, r = .3 - .05 * u; return v.set(Math.cos(a) * r, SY - .06 + u * (SH + .12), Math.sin(a) * r - .22); } }
const coil = new T.Mesh(new T.TubeGeometry(new Coil(), 260, .055, 8), steel); coil.castShadow = true; coil.frustumCulled = false; rig.add(coil);
const coil0 = coil.geometry.attributes.position.array.slice();
const baseMat = new T.MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .08 });
const base = new T.Mesh(new T.LatheGeometry([[0, .3], [.3, .3], [.6, .3], [.8, .3], [.86, .3], [.94, .27], [.98, .2], [1, .1], [1, .04], [.97, 0], [0, 0]].reverse().map(p => new T.Vector2(...p)), 72), baseMat);
base.position.set(0, FLOOR, -.22); base.castShadow = base.receiveShadow = true; rig.add(base);
const dotMat = new T.MeshPhysicalMaterial({ roughness: .18, clearcoat: 1 }), dot = new T.Mesh(new T.SphereGeometry(.2, 40, 24), dotMat); dot.scale.z = .5; dot.castShadow = true; toy.add(dot);
let skin = null;

const cache = new Map();
function geo(id) {
  if (!cache.has(id)) { cache.set(id, sculpt(parse(id))); if (cache.size > 6) { const [k, g] = cache.entries().next().value; if (!skin || skin.geometry !== g) { g.dispose(); cache.delete(k); } } }
  return cache.get(id);
}
let cur = null;
function dress(t) {
  const g = geo(t.id), m = paint(t);
  if (!skin) { skin = new T.Mesh(g, m); skin.castShadow = skin.receiveShadow = true; skin.frustumCulled = false; toy.add(skin); }
  else { skin.material.dispose(); skin.geometry = g; skin.material = m; }
  skin.receiveShadow = t.finish !== 'glass';
  const f = field(t); let z = 2; while (f(0, 0, z) > 0 && z > .5) z -= .01; dot.position.set(0, 0, z + .01);
  dotMat.color.set(t.finish === 'chrome' || t.finish === 'pearl' ? t.body : t.finish === 'midnight' ? '#ffe39a' : t.finish === 'split' || t.finish === 'count' ? '#fffaf0' : t.dot);
  baseMat.color.set(t.finish === 'midnight' ? '#0a0920' : t.ink); scene.background.set(t.bg); light(t); drawDigits(t); cur = t;
}
function frameFor(w, h, still) {     // the base sits at a set height on screen, clear of the words under it
  const a = w / h, tall = a < .9, half = Math.tan(cam.fov * Math.PI / 360); cam.aspect = a; cam.updateProjectionMatrix();
  const need = still ? (tall ? Math.max(3.7, 3.1 / a) : 3.75) : tall ? Math.max(5.5, 3 / a) : 4.9, foot = still ? .9 : tall ? 1 - 226 / h : 1 - 200 / h;
  const dist = need / half, y = FLOOR - .25 + (foot - .5) * 2 * need;
  cam.position.set(0, y + dist * .1, dist); cam.lookAt(0, y, 0);
  const vis = 2 * half * (dist + 2.2), wide = tall ? vis * a * .92 : Math.min(vis * a * .86, vis * 1.5);
  digits.scale.setScalar(wide); digits.quaternion.copy(cam.quaternion);
  digits.position.y = tall ? y - .2 + vis * (still ? .5 - .05 : .5 - 64 / h) - wide * .21 : y - .2 + vis * (still ? .04 : .1);
}
let vw = 0, vh = 0;
function resize() { vw = innerWidth; vh = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(vw, vh, false); frameFor(vw, vh); }
addEventListener('resize', resize);

/* ---------- feel ---------- */
const pos = new T.Vector3(), vel = new T.Vector3(), aim = new T.Vector3(), lv = new T.Vector3();
let grab = null, yaw = 0, yawV = 0, size = 0, sizeV = 0, sizeTo = 1, squash = 0, squashV = 0;
const bits = new T.InstancedMesh(new T.SphereGeometry(.13, 14, 10), new T.MeshPhysicalMaterial({ roughness: .25, clearcoat: 1 }), 54), bitS = [], tmp = new T.Object3D();
bits.count = 0; bits.castShadow = true; bits.frustumCulled = false; scene.add(bits);
function burst(t) {
  if (calm) return; const c = [t.body, t.dip, t.dot].map(x => new T.Color(x)), H = hands(t); bitS.length = 0;
  for (let i = 0; i < 54; i++) {
    const e = i % 3 ? (i % 3 === 1 ? H.hour : H.min) : [0, 0, 0], u = Math.random(), a = Math.random() * 6.28;
    bitS.push({ p: [e[0] * u + Math.cos(a) * .5, e[1] * u + Math.sin(a) * .5, Math.random() * .8], v: [Math.cos(a) * 4 * Math.random() + e[0], 2 + Math.random() * 6 + e[1], (Math.random() - .3) * 5], s: .5 + Math.random() * 1.2 });
    bits.setColorAt(i, c[i % 5 === 0 ? 2 : i % 2]);
  }
  bits.instanceColor.needsUpdate = true; bits.count = 54;
}
let ac;
function sound(type) {
  if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.connect(g).connect(ac.destination);
  const [f, f2, d, v] = { boing: [150, 330, .22, .16], squeak: [520, 900, .09, .05], pop: [420, 60, .16, .3], keep: [392, 784, .3, .16] }[type];
  o.type = type === 'squeak' ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d + .05); o.start(t); o.stop(t + d + .08);
}
const ray = new T.Raycaster(), ptr = e => new T.Vector2(e.clientX / vw * 2 - 1, 1 - e.clientY / vh * 2);
canvas.addEventListener('pointerdown', e => {
  ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
  ray.setFromCamera(ptr(e), cam); const hit = skin && ray.intersectObject(skin)[0];
  grab = { x: e.clientX, y: e.clientY, toy: !!hit, yaw }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held');
  if (hit) { squashV -= 5; vel.x -= hit.point.x * 3; vel.z -= 5; sound('squeak'); }
});
canvas.addEventListener('pointermove', e => {
  if (!grab) return; const u = 7 / Math.min(vw, vh), dx = (e.clientX - grab.x) * u, dy = -(e.clientY - grab.y) * u;
  if (grab.toy) { const l = Math.hypot(dx, dy) || 1, k = 1.35 * Math.tanh(l / 2) / l; aim.set(dx * k, dy * k, 0); } else { const n = grab.yaw + dx * .45; yawV = (n - yaw) * 12; yaw = n; }
});
const drop = () => { if (!grab) return; if (grab.toy && aim.length() > .3) sound('boing'); grab = null; aim.set(0, 0, 0); canvas.classList.remove('held'); };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

function physics(dt) {
  const k = grab && grab.toy ? 260 : 150, d = grab && grab.toy ? 20 : 4.2;
  vel.addScaledVector(pos, -k * dt).addScaledVector(aim, k * dt).multiplyScalar(Math.exp(-d * dt)); pos.addScaledVector(vel, dt); pos.y = Math.max(pos.y, -.9);
  lv.addScaledVector(lag.value, -190 * dt).addScaledVector(vel, -3.4 * dt).multiplyScalar(Math.exp(-7 * dt)); lag.value.addScaledVector(lv, dt); lag.value.clampLength(0, .32);
  squashV += (-190 * squash) * dt; squashV *= Math.exp(-7 * dt); squash += squashV * dt;
  sizeV += (sizeTo - size) * 130 * dt; sizeV *= Math.exp(-9 * dt); size = Math.max(.001, size + sizeV * dt);
  if (!grab || grab.toy) { yawV += -yaw * 9 * dt; yawV *= Math.exp(-2.4 * dt); yaw += yawV * dt; }
  for (const b of bitS) { b.v[1] -= 17 * dt; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; if (b.p[1] < FLOOR + .1) { b.p[1] = FLOOR + .1; b.v[1] *= -.45; b.v[0] *= .7; b.v[2] *= .7; } b.s -= dt * .7; }
}
function pose(time) {
  rig.rotation.y = yaw + (calm ? 0 : Math.sin(time * .55) * .3);
  toy.position.copy(pos); toy.rotation.set(pos.z * .25 , 0, -pos.x * .34);
  const s = clamp(squash, -.3, .3); toy.scale.set(size * (1 - s * .5), size * (1 + s), size * (1 - s * .5));
  const a = coil.geometry.attributes.position, v = a.array;
  for (let i = 0; i < v.length; i += 3) { const t = clamp((coil0[i + 1] - SY) / SH, 0, 1.05), w = t * t * (1.6 - .6 * t); v[i] = coil0[i] + pos.x * w; v[i + 1] = coil0[i + 1] + pos.y * t; v[i + 2] = coil0[i + 2] + pos.z * w; }
  a.needsUpdate = true;
  if (bitS.length) { bitS.forEach((b, i) => { tmp.position.set(...b.p); tmp.scale.setScalar(Math.max(b.s, .0001)); tmp.updateMatrix(); bits.setMatrixAt(i, tmp.matrix); }); bits.instanceMatrix.needsUpdate = true; if (bitS.every(b => b.s <= 0)) { bitS.length = 0; bits.count = 0; } }
}

/* ---------- the shelf ---------- */
const KEY = /^\d{12}[ew]\d{4}$/;
const load = () => { try { const v = JSON.parse(localStorage.tock || '[]'); return v.filter(x => x && KEY.test(x.key)); } catch { return []; } };
const save = v => { try { localStorage.tock = JSON.stringify(v); return true; } catch { return false; } };
let kept = load(), viewing = null, swapping = false, live = '', busy = false, oops = '', known = {};   // known: key to its number, 0 when nobody has it
const mineOf = k => kept.find(x => x.key === k);
const today = () => idOf(now()).slice(0, 8);
const spent = () => !(LOCAL && Q.has('free')) && kept.some(x => x.key.slice(0, 8) >= today());
const say = (t, ms = 3500) => { oops = t; clearTimeout(say.t); say.t = setTimeout(() => { oops = ''; tickUI(); }, ms); tickUI(); };
async function api(path, body) {
  const r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) } : { signal: AbortSignal.timeout(8000) });
  return { status: r.status, ...await r.json() };
}
async function look(k) {               // has someone kept this one?
  if (LOCAL || !k || mineOf(k) || known[k]) return;
  try { const r = await api('toy/' + k); if (r.status === 200) known[k] = r.n || 0; else if (r.status === 404) known[k] = 0; tickUI(); } catch {}
}
async function sync() {                // the server's clock and the server's shelf are the real ones
  if (LOCAL) return;
  try { const a = Date.now(), r = await api('now'), b = Date.now(); if (r.t) shift = Math.abs(r.t - (a + b) / 2) > 250 ? r.t - (a + b) / 2 : 0; } catch {}
  try { const r = await api('shelf'); if (r.status === 200) { kept = r.toys; save(kept); ui(); } } catch {}
}
const place = k => { if (k.slice(12) === zone(parse(k).d)) return ''; const h = +k.slice(13, 15) + k.slice(15) / 60; return h ? ` ${h} ${h === 1 ? 'hour' : 'hours'} ${k[12] === 'w' ? 'behind' : 'ahead of'} UTC.` : ' UTC.'; };
function ui() {
  const t = cur; if (!t) return;
  document.body.style.setProperty('--bg', t.bg); document.body.style.setProperty('--ink', t.ink);
  document.querySelector('meta[name=theme-color]').content = t.bg;
  $('kind').textContent = t.label; $('n').textContent = kept.length; tickUI();
}
const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function tickUI() {
  if (!cur) return; const d = now(), left = 60 - d.getSeconds(), b = $('keep'), mine = mineOf(cur.id), n = mine ? mine.n : known[cur.id]; let txt, off = false, f = 1, date = cur.date;
  if (n) date += `. No. ${n.toLocaleString('en-US')}`;
  if (viewing) { txt = 'Back to now'; date += mine ? '. Yours.' : n ? '. Someone has it.' : n === 0 || LOCAL ? '. Gone.' : '.'; date += place(cur.id); }
  else if (oops) { txt = oops; off = true; }
  else if (busy) { txt = 'Keeping'; off = true; }
  else if (mine) { txt = 'Yours'; off = true; }
  else if (n) { txt = `Taken. Next in ${left}`; off = true; f = 0; }
  else if (spent()) { txt = 'One a day. See you tomorrow'; off = true; }
  else { txt = 'Keep it'; f = (60 - d.getSeconds() - d.getMilliseconds() / 1000) / 60; }
  put($('date'), date); put($('kt'), txt); b.disabled = off; b.style.fontSize = txt.length > 14 ? '18px' : ''; $('fill').style.transform = `scaleX(${f})`;
  b.setAttribute('aria-label', txt === 'Keep it' ? `Keep it, ${left} seconds left` : txt);
}
function swap(id, pop) {
  if (swapping) return; swapping = true;
  const next = toyOf(id); geo(id); look(id);
  if (pop && cur) { burst(cur); sound('pop'); size = .001; sizeV = 0; sizeTo = 0; } else sizeTo = 0;
  setTimeout(() => { dress(next); ui(); size = .02; sizeV = 0; sizeTo = 1; vel.y += 5; swapping = false; }, pop ? 420 : 160);
}
$('keep').onclick = async () => {
  if (viewing) { viewing = null; history.replaceState(0, '', location.pathname + location.search); live = keyOf(now()); return swap(live); }
  const k = cur.id; if (busy || spent() || mineOf(k) || swapping || k !== keyOf(now())) return;
  ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const ready = ac.resume();
  let n = 0;
  if (!LOCAL) {
    busy = true; tickUI(); let r; try { r = await api('keep', { key: k }); } catch { r = {}; } busy = false;
    if (r.status === 409) { known[k] = known[k] || 0; say('Someone was faster'); look(k); return; }
    if (r.status === 410) return say('Too late. It is gone');
    if (r.status === 429) { if (r.error === 'one a day') await sync(); return r.error === 'one a day' ? tickUI() : say('Too many from this wifi today'); }
    if (!r.n) { say('No connection. Try again'); return sync(); }     // it may have gone through: the shelf knows
    n = r.n;
  }
  const v = [{ key: k, n }, ...kept.filter(x => x.key !== k)]; if (!save(v) && LOCAL) return say('No room on this device');
  kept = v; ready.then(() => sound('keep')); if (cur.id === k) { squashV += 9; vel.y += 9; yawV += 16; } ui();
};
function show(id) { viewing = id; history.replaceState(0, '', location.pathname + location.search + '#' + id); swap(id); }

function photo(w, h, t, caption) {       // draws a still of any toy, then puts the stage back
  const was = cur, st = [size, pos.clone(), lag.value.clone(), squash, bits.count, rig.rotation.y];
  if (was !== t) dress(t); size = 1; pos.set(0, 0, 0); lag.value.set(0, 0, 0); squash = 0; bits.count = 0; pose(0); rig.rotation.y = -.16;
  R.setPixelRatio(1); R.setSize(w, h, false); frameFor(w, h, true); R.render(scene, cam);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0);
  if (caption) { x.fillStyle = t.ink; x.font = '40px Bagel'; x.textBaseline = 'alphabetic'; const own = mineOf(t.id); x.fillText(own && own.n ? `Tock No. ${own.n.toLocaleString('en-US')}` : 'Tock', 60, h - 60); x.font = '600 32px Onest'; x.textAlign = 'right'; x.fillText(t.date, w - 60, h - 60); }
  [size, , , squash] = st; pos.copy(st[1]); lag.value.copy(st[2]); bits.count = st[4]; if (was !== t) dress(was); resize(); pose(0); R.render(scene, cam);
  return c;
}
const thumbs = {};
$('open').onclick = async () => {
  $('shelf').showModal(); $('grid').textContent = '';
  $('move').hidden = LOCAL || !kept.length; $('move').textContent = 'Open this shelf on another phone';
  $('snote').textContent = kept.length ? LOCAL ? 'Early version. Your shelf lives on this device, and someone else can still keep the same minute.' : 'Each one is the only one.' : 'Empty. A new toy shows up every minute, and you can keep one a day.';
  for (const { key: id } of kept) {
    const t = toyOf(id), b = document.createElement('button'), im = new Image(); b.append(im); b.style.background = t.bg; im.alt = `${t.time}, ${t.date}`; b.onclick = () => { $('shelf').close(); show(id); }; $('grid').append(b);
    if (!thumbs[id]) { await new Promise(r => setTimeout(r, 20)); while (swapping) await new Promise(r => setTimeout(r, 60)); if (!$('shelf').open) return; thumbs[id] = photo(400, 500, t).toDataURL('image/jpeg', .88); }
    im.src = thumbs[id];
  }
};
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('seek').onclick = () => { $('fd').max = idOf(now()).replace(/^(....)(..)(..).*/, '$1-$2-$3'); $('find').showModal(); };
$('ff').onsubmit = e => {
  e.preventDefault(); const id = ($('fd').value + $('ft').value).replace(/\D/g, ''); $('ft').setCustomValidity('');
  if (id.length !== 12) return; if (id > idOf(now())) { $('ft').setCustomValidity('That minute has not happened yet.'); $('ft').reportValidity(); return; }
  $('find').close(); show(id + zone(parse(id).d));
};
$('ft').oninput = $('fd').oninput = () => $('ft').setCustomValidity('');
$('share').onclick = () => {
  if (swapping || !cur) return; const t = cur, url = location.origin + location.pathname + '#' + t.id;
  photo(1080, 1350, t, true).toBlob(async b => {
    const file = new File([b], `tock ${t.time.replace(':', ' ')}.png`, { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file], text: url }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
};

/* ---------- run ---------- */
let last = 0, sec = -1;
function loop(ms) {
  requestAnimationFrame(loop); const time = ms / 1000, dt = Math.min(time - last, .05); last = time;
  if (document.querySelector('dialog[open]')) return;
  const d = now(), id = keyOf(d), s = d.getSeconds();
  if (!viewing && id !== live && !swapping) { live = id; swap(id, true); }
  if (s !== sec) { sec = s; if (s % 5 === 2 && !viewing && !document.hidden) look(live); if (!calm && !grab) { squashV += .55; if (!viewing && s >= 57) squashV += 2.5; } if (s === 54) setTimeout(() => geo(keyOf(new Date(+now() + 60000))), 50); }
  tickUI(); for (let i = 0; i < 4; i++) physics(dt / 4); pose(time); R.render(scene, cam);
}
const fromHash = () => { const h = location.hash.slice(1); return KEY.test(h) && startOf(h) <= +now() && idOf(parse(h).d) === h.slice(0, 12) ? h : null; };
addEventListener('hashchange', () => { const h = fromHash(); if (h && h !== (cur && cur.id)) show(h); });
Promise.all([document.fonts.load('80px Bagel', '0:1'), document.fonts.load('600 20px Onest', 'a')]).catch(() => {}).then(() => {
  viewing = fromHash(); live = keyOf(now()); resize(); look(viewing || live); dress(toyOf(viewing || live)); ui(); size = calm ? 1 : .05; requestAnimationFrame(t => { last = t / 1000; loop(t); });
});

/* ---------- the same shelf on another phone ---------- */
$('move').onclick = async () => {
  try {
    const r = await api('link'); if (!r.secret) throw 0; const url = location.origin + location.pathname + '#shelf=' + r.secret;
    if (navigator.share) await navigator.share({ url }); else { await navigator.clipboard.writeText(url); $('move').textContent = 'Link copied'; }
    $('snote').textContent = 'Keep that link to yourself. Whoever has it has your shelf.';
  } catch (e) { if (!e || e.name !== 'AbortError') $('snote').textContent = 'That did not work. Try again.'; }
};
const joining = () => {
  const m = /^#shelf=([0-9a-f]{32})$/.exec(location.hash); if (!m || LOCAL) return;
  history.replaceState(0, '', location.pathname);      // the secret leaves the address bar right away
  $('jnote').textContent = 'Its toys will show up on this phone.'; $('jgo').hidden = false; $('join').showModal();
  $('jgo').onclick = async () => {
    let r; try { r = await api('join', { secret: m[1] }); } catch { r = {}; }
    if (r.status === 200) { kept = r.toys; save(kept); ui(); $('join').close(); $('open').click(); return; }
    $('jgo').hidden = r.status === 409 || r.status === 404 || r.status === 400;
    $('jnote').textContent = r.status === 409 ? 'This phone already has a shelf of its own.' : r.status ? 'That link does not open a shelf.' : 'No connection. Try again.';
  };
};
addEventListener('hashchange', joining); joining();
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); }); sync();
window.tock = { photo, toyOf, show };
})();
