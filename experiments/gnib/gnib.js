/* Gnib. A furry toy that is alive: it breathes, looks at you, likes being petted, and bites.
   Sculpted from soft shapes in code, fur is stacked shells. ?who=2 opens on a certain one, ?still freezes it for tests. */
(() => {
const T = THREE, $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const V = (x, y, z) => new T.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- the litter ---------- */
const LITTER = [
  { name: 'Gnib', line: 'Do not put your finger in its mouth.', fur: '#e8622c', tip: '#ffa45c', belly: '#ffd9a8', skin: '#ffd2b5', iris: '#3f8f6b', horn: '#fff0d8', bg: '#f6c9b4', ink: '#5a1f1a', len: 1, ear: 0, lazy: .25, mean: 0 },
  { name: 'Mold', line: 'Found behind the fridge. Very sweet.', fur: '#5f8f4e', tip: '#b5d17c', belly: '#e6ecb0', skin: '#f3dcc0', iris: '#c9762b', horn: '#5b3b2e', bg: '#d7e3b9', ink: '#23401f', len: 1.25, ear: -.25, lazy: .5, mean: 0 },
  { name: 'Dusk', line: 'Awake all night. Regrets it.', fur: '#4b3f8f', tip: '#9c8be6', belly: '#cfc2ff', skin: '#e6c9de', iris: '#e2a72e', horn: '#ffd66b', bg: '#c4b8ee', ink: '#2a1f5c', len: 1.1, ear: .1, lazy: .85, mean: 0 },
  { name: 'Lint', line: 'Came out of a pocket.', fur: '#d9cfc4', tip: '#fffaf2', belly: '#ffffff', skin: '#ffd5cb', iris: '#4a86c8', horn: '#ef8f86', bg: '#bcd6e4', ink: '#27465c', len: 1.45, ear: .3, lazy: .4, mean: 0 },
  { name: 'Soot', line: 'Did it. Whatever it was.', fur: '#231f2b', tip: '#5d5568', belly: '#4d4658', skin: '#d9a184', iris: '#e4c22f', horn: '#e8442e', bg: '#f0c64a', ink: '#33230a', len: .9, ear: .45, lazy: .1, mean: .6 }
];

/* ---------- sculpting: soft shapes joined, then turned into a mesh ---------- */
const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const cut = (a, b, k) => -join(-a, b, k);
const ball = (x, y, z, r) => Math.hypot(x, y, z) - r;
const egg = (x, y, z, a, b, c) => { const k = Math.hypot(x / a, y / b, z / c), g = Math.hypot(x / a / a, y / b / b, z / c / c); return g < 1e-6 ? -Math.min(a, b, c) : k * (k - 1) / g; };
const pill = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => { bx -= ax; by -= ay; bz -= az; x -= ax; y -= ay; z -= az; const u = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(x - bx * u, y - by * u, z - bz * u) - mix(r1, r2, u); };
function sculpt(f, [x0, y0, z0], [x1, y1, z1], s) {
  const nx = Math.ceil((x1 - x0) / s), ny = Math.ceil((y1 - y0) / s), nz = Math.ceil((z1 - z0) / s), W = nx + 1, H = ny + 1, S = W * H;
  const g = new Float32Array(S * (nz + 1)); let o = 0;
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) g[o++] = f(x0 + i * s, y0 + j * s, z0 + k * s);
  const ids = new Int32Array(g.length).fill(-1), pos = [], idx = [], c = [0, 1, W, W + 1, S, S + 1, S + W, S + W + 1];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    o = i + W * j + S * k; let mask = 0; for (let q = 0; q < 8; q++) if (g[o + c[q]] < 0) mask |= 1 << q;
    if (!mask || mask === 255) continue; let x = 0, y = 0, z = 0, n = 0;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const A = g[o + c[a]], B = g[o + c[a | b]]; if (A < 0 === B < 0) continue; const u = A / (A - B); x += (a & 1) + (b === 1 ? u : 0); y += (a >> 1 & 1) + (b === 2 ? u : 0); z += (a >> 2) + (b === 4 ? u : 0); n++; }
    ids[o] = pos.length / 3; pos.push(x0 + (i + x / n) * s, y0 + (j + y / n) * s, z0 + (k + z / n) * s);
  }
  const D = [1, W, S];
  for (o = 0; o < g.length; o++) if (ids[o] >= 0) for (let a = 0; a < 3; a++) {
    const A = g[o] < 0, B = g[o + D[a]] < 0; if (A === B) continue; const u = D[(a + 1) % 3], v = D[(a + 2) % 3]; if (o - u - v < 0) continue;
    const p = ids[o - u - v], q = ids[o - v], r = ids[o - u], w = ids[o]; A ? idx.push(p, q, r, q, w, r) : idx.push(p, r, q, q, r, w);
  }
  const P = new Float32Array(pos), N = new Float32Array(P.length), e = .004;
  for (let i = 0; i < P.length; i += 3) { let x = P[i], y = P[i + 1], z = P[i + 2], a, b, d;
    for (let r = 0; r < 3; r++) { a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); d = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, d) || 1, v = f(x, y, z) / (l / (2 * e)); a /= l; b /= l; d /= l; if (r < 2) { x -= a * v; y -= b * v; z -= d * v; } }
    P.set([x, y, z], i); N.set([a, b, d], i); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setIndex(idx); return G;
}

const EYE = { x: .47, y: .1, r: .315 }, M = { y: -.4, w: .5 };       // where the eyes and mouth sit on the head
const fHead = (x, y, z) => { const ax = Math.abs(x);
  let d = egg(x, y - .06, z, 1.2, .98, .98);
  d = join(d, egg(ax - .56, y + .38, z - .3, .56, .47, .56), .3);                     // cheeks
  d = join(d, egg(x, y + .34, z - .66, .5, .36, .42), .28);                            // muzzle
  d = join(d, egg(x, y + .66, z - .5, .42, .24, .42), .2);                             // the chin that makes the underbite
  d = cut(d, ball(ax - EYE.x, y - EYE.y, z - 1.12, .27), .22);                         // eye sockets
  return d; };
const fBody = (x, y, z) => join(egg(x, y, z, .74, .82, .66), egg(x, y + .28, z - .06, .84, .62, .74), .3);
const fArm = (x, y, z) => pill(x, y, z, 0, 0, 0, .1, -.62, .06, .2, .235);
const fHand = (x, y, z) => { let d = egg(x - .11, y + .76, z - .07, .19, .19, .17); for (const [a, b, c] of [[-.05, -.92, .12], [.1, -.98, .13], [.25, -.93, .11]]) d = join(d, pill(x, y, z, .11, -.78, .08, a, b, c, .09, .075), .05); return join(d, pill(x, y, z, .05, -.76, .14, -.07, -.74, .24, .08, .07), .05); };
const fLeg = (x, y, z) => pill(x, y, z, 0, .1, 0, .02, -.22, .02, .33, .3);
const fFoot = (x, y, z) => { let d = egg(x - .02, y + .36, z - .16, .31, .2, .42); for (const i of [-1, 0, 1]) d = join(d, ball(x - .02 - i * .19, y + .37, z - .52 + Math.abs(i) * .05, .135), .06); return Math.max(d, -(y + .53)); };
const fEar = (x, y, z) => { const t = clamp(x / 1.05), w = .3 * Math.sin(Math.PI * Math.pow(clamp(t * .92 + .07), .8)) + .03; let d = Math.hypot(Math.max(-x, x - 1.05, 0), Math.max(Math.abs(y) - w, 0), z) - .085; return cut(d, egg(x - .5, y, z - .17, .52, .24 , .14), .06); };

/* fur: how long, which way it lies, what colour, for every point */
const HEADFUR = (x, y, z) => { // 0 on the face, 1 in the coat
  const e = Math.hypot(x / .93, (y + .1 - .1 * Math.abs(x)) / .74); return z < .1 ? 1 : step(.88, 1.12, e + (y > .35 ? .1 : 0) - .1 * step(0, .35, .35 - Math.abs(x)) * step(.3, .6, y) * -1); };
function coat(G, len, col, comb) {
  const P = G.attributes.position.array, N = G.attributes.normal.array, n = P.length / 3, L = new Float32Array(n), C = new Float32Array(n * 3), K = new Float32Array(n * 3), v = V(), m = V();
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; m.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); L[i] = len(x, y, z, m); v.set(...comb(x, y, z)); v.addScaledVector(m, -v.dot(m)); K.set(v.toArray(), i * 3); C.set(col(x, y, z, m), i * 3); }
  G.setAttribute('len', new T.BufferAttribute(L, 1)); G.setAttribute('comb', new T.BufferAttribute(K, 3)); G.setAttribute('mask', new T.BufferAttribute(C, 3)); return G;
}
// mask: x bare skin, y pale belly fur, z darker fur
const G = {};
const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches, s0 = small ? .072 : .05, s1 = small ? 1.35 : 1;
G.head = coat(sculpt(fHead, [-1.4, -1.15, -1.2], [1.4, 1.2, 1.45], s0),
  (x, y, z) => { const f = HEADFUR(x, y, z); return f * (.2 + .12 * step(.5, 1.05, Math.abs(x)) * step(.4, -.4, y) + .2 * step(.75, 1.05, y) * step(.5, .1, Math.abs(x))); },
  (x, y, z) => [1 - HEADFUR(x, y, z), step(.75, .95, Math.abs(x)) * step(.2, -.3, y) * step(-.3, .3, z) * .8, step(.55, 1, y) * .5],
  (x, y, z) => { const r = Math.hypot(x, y) + .01; return z > 0 ? [x / r * .9, y / r * .5 - .55 + (y > .6 ? .9 : 0), -.7] : [x * .3, -1, -.2]; });
G.body = coat(sculpt(fBody, [-1, -1.05, -.9], [1, 1, .95], s0), (x, y) => .17 - .13 * step(.3, .55, y), (x, y, z) => [0, step(.62, .42, Math.hypot(x / 1.05, (y + .2) / 1.2)) * step(0, .3, z), step(.2, .8, y) * .5], (x, y, z) => [x * .4, -1, 0]);
G.arm = coat(sculpt(fArm, [-.35, -.95, -.35], [.45, .3, .4], .04 * s1), (x, y) => .15 * step(-.86, -.68, y), (x, y) => [0, 0, step(-.45, -.75, y) * .3], () => [0, -1, 0]);
G.leg = coat(sculpt(fLeg, [-.42, -.6, -.42], [.42, .5, .42], .045 * s1), (x, y) => .13 * step(-.5, -.3, y), () => [0, 0, .25], () => [0, -1, 0]);
G.ear = coat(sculpt(fEar, [-.15, -.48, -.2], [1.25, .48, .2], .036 * s1), (x, y, z, n) => { const inner = step(.35, .7, n.z) * step(1, .8, Math.hypot((x - .5) / .5, y / .23)); return (1 - inner) * (.12 + .12 * step(.7, 1.1, x)); }, (x, y, z, n) => [step(.35, .7, n.z) * step(1, .8, Math.hypot((x - .5) / .5, y / .23)), 0, step(.55, 1.05, x)], () => [1, -.25, 0]);
G.hand = sculpt(fHand, [-.25, -1.15, -.2], [.45, -.5, .4], .032); G.foot = sculpt(fFoot, [-.45, -.62, -.35], [.5, -.05, .78], .036);

/* a block of strands to look up, instead of working them out for every pixel */
const strands = (() => {
  const n = 80, c = 20, q = n / c, a = new Uint8Array(n * n * n * 2), pts = new Float32Array(c * c * c * 4); let s = 7; const r = () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let i = 0; i < pts.length; i++) pts[i] = r();
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) {
    const X = (x + .5) / q, Y = (y + .5) / q, Z = (z + .5) / q; let d = 9, id = 0;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = Math.floor(X) + i, cy = Math.floor(Y) + j, cz = Math.floor(Z) + k, p = 4 * ((cx + c) % c + c * ((cy + c) % c + c * ((cz + c) % c))), e = (cx + pts[p] - X) ** 2 + (cy + pts[p + 1] - Y) ** 2 + (cz + pts[p + 2] - Z) ** 2; if (e < d) { d = e; id = pts[p + 3]; } }
    a[o] = clamp(Math.sqrt(d)) * 255; a[o + 1] = id * 255;
  }
  const t = new T.Data3DTexture(a, n, n, n); t.format = T.RGFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
})();

/* ---------- stage ---------- */
const canvas = $('c'), R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(22, 1, 1, 60), SUN = V(-3.6, 7.5, 6);
scene.background = new T.Color();
{ const e = new T.Scene(), box = (x, y, z, w, h, i, c = '#fff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({ color: '#a39a98', side: T.BackSide })));
  box(-6, 7, 8, 5, 5, 11, '#fff8ee'); box(8, 2, 5, 1.6, 7, 4, '#ffe9dc'); box(0, 10, -2, 10, 4, 4); box(0, -8, 3, 14, 10, .7, '#ffd9c4');
  scene.environment = new T.PMREMGenerator(R).fromScene(e, .03).texture; scene.environmentIntensity = .62; }
const sun = new T.DirectionalLight('#fff3e4', 1.7); sun.position.copy(SUN).add(V(0, 1.5, 0)); sun.target.position.set(0, 1.5, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 9; sun.shadow.bias = -.0008; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 5, bottom: -4, near: 1, far: 22 }); scene.add(sun, sun.target);
const floor = new T.Mesh(new T.PlaneGeometry(50, 30), new T.ShadowMaterial({ opacity: .2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const puddle = new T.Mesh(new T.PlaneGeometry(3.6, 2.6), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: .5 }, c: { value: new T.Color() } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float a;uniform vec3 c;void main(){gl_FragColor=vec4(c,a*pow(max(1.-length(u),0.),1.6));\n#include <colorspace_fragment>\n}' }));
puddle.rotation.x = -Math.PI / 2; puddle.position.set(0, .006, .1); scene.add(puddle);

/* ---------- fur and skin ---------- */
const U = { fur: { value: new T.Color() }, tip: { value: new T.Color() }, belly: { value: new T.Color() }, skin: { value: new T.Color() }, longer: { value: 1 }, shells: { value: small ? 26 : 38 }, noise: { value: strands }, sun: { value: SUN.clone().normalize() }, bounce: { value: new T.Color() },
  mouth: { value: new T.Vector3(.04, .6, M.w) } };   // open, smile, width
const HOLE = `uniform vec3 mouth;
  bool inMouth(vec3 p){ if(p.z<.3) return false; float u=p.x/mouth.z; if(abs(u)>=1.) return false; float c=sqrt(1.-u*u), m=${M.y.toFixed(3)}+mouth.y*.15*u*u;
    return p.y<m+mouth.x*.12*c && p.y>m-mouth.x*.4*c; }`;
const EARBEND = `uniform vec2 bend; vec3 earBend(vec3 p){ float a=bend.x*p.x+bend.y*p.x*p.x; float c=cos(a),s=sin(a); float r=p.x; vec3 q=vec3(0.,0.,p.z);
    float b=a*.5; q.x=r*cos(b)-p.y*s; q.y=r*sin(b)+p.y*c; q.z+=.16*r*r; return q; }`;
const furs = [];
function fur(g, kind) {
  const I = new T.InstancedBufferGeometry(); for (const k in g.attributes) I.setAttribute(k, g.attributes[k]); I.setIndex(g.index); I.instanceCount = U.shells.value;
  const own = { force: { value: V() }, touch: { value: new T.Vector4(0, 0, 0, 0) }, stroke: { value: V() }, bend: { value: new T.Vector2() } };
  const m = new T.ShaderMaterial({ uniforms: { ...U, ...own }, defines: { ['K_' + kind]: 1 }, vertexShader: `
    attribute float len; attribute vec3 comb, mask; uniform float longer, shells; uniform vec3 force, stroke; uniform vec4 touch;
    varying vec3 vB, vN, vM, vW; varying float vH, vL;
    #ifdef K_ear
    ${EARBEND}
    #endif
    void main(){ float h=(float(gl_InstanceID)+.5)/shells; vH=h; vB=position; vM=mask;
      float wav=sin(position.x*9.+position.y*5.)*sin(position.y*8.-position.z*7.+1.);
      float L=len*longer*(.9+.22*wav); vL=len;
      float k=touch.w*exp(-pow(distance(position,touch.xyz)/.4,2.));
      vec3 lie=comb*.62+force+stroke*k*1.5; 
      vec3 p=position+normal*L*h*(1.-.62*k)+lie*L*h*h;
      vec3 n=normalize(normal+lie*h*.45);
      #ifdef K_ear
      vec3 q=earBend(p); n=normalize(earBend(p+n*.01)-q); p=q;
      #endif
      vN=normalize(mat3(modelMatrix)*n); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D noise; uniform vec3 fur, tip, belly, sun, bounce; varying vec3 vB, vN, vM, vW; varying float vH, vL;
    ${HOLE}
    void main(){ if(vL<.012) discard;
      #ifdef K_head
      if(inMouth(vB)) discard;
      #endif
      vec2 s=texture(noise,vB*2.75).rg; float clump=texture(noise,vB*.62+.3).r;
      float reach=.45+.55*s.g; reach*=.66+.62*clump; float t=vH/reach; if(t>1.||s.r>.62*(1.-t*t*.86)) discard;
      vec3 col=mix(fur,tip,smoothstep(.15,1.05,t*.8+s.g*.3-vM.z*.55)); col=mix(col,belly,vM.y*(.75+.25*t)); col*=mix(1.,.82,vM.z);
      vec3 n=normalize(vN), v=normalize(cameraPosition-vW);
      float d=dot(n,sun), wrap=clamp((d+.55)/1.55,0.,1.); wrap*=wrap*1.05; float up=n.y*.5+.5, rim=pow(1.-clamp(dot(n,v),0.,1.),2.6);
      float root=mix(.34,1.,smoothstep(0.,.75,vH)); 
      #ifdef K_body
      root*=mix(1.,.45,smoothstep(.25,.85,vB.y)); root*=mix(.72,1.,smoothstep(-.85,-.35,vB.y));
      #endif
      #ifdef K_leg
      root*=.8;
      #endif
      vec3 L=vec3(1.,.95,.87)*wrap*1.32+mix(bounce*.55,vec3(.5,.52,.58),up);
      vec3 o=col*L*root+rim*vH*(.18+.5*max(up-.2,0.))*mix(col,vec3(1.),.45)*.75; o*=.93+.14*s.g;
      gl_FragColor=vec4(o,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const mesh = new T.Mesh(I, m); mesh.frustumCulled = false; mesh.own = own; mesh.kind = kind; furs.push(mesh); return mesh;
}
function vinyl(kind, bend) {          // skin where it is bare, dark roots where there is fur
  const m = new T.MeshPhysicalMaterial({ roughness: .5, clearcoat: .25, clearcoatRoughness: .45, sheen: .5, sheenRoughness: .4, sheenColor: new T.Color('#ffb59c') });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, bend ? { bend } : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${kind === 'part' ? '' : 'attribute vec3 mask; varying vec3 vM;'} varying vec3 vB;\n${bend ? EARBEND : ''}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + (bend ? '\nobjectNormal=normalize(earBend(position+normal*.01)-earBend(position));' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvB=position; ${kind === 'part' ? '' : 'vM=mask;'} ${bend ? 'transformed=earBend(position);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB; ${kind === 'part' ? '' : 'varying vec3 vM;'} uniform vec3 skin, fur;\n${HOLE}`)
      .replace('#include <color_fragment>', `vec3 sk=skin; ${kind === 'head' ? `if(inMouth(vB)) discard; float ax=abs(vB.x);
        sk=mix(sk,vec3(.96,.3,.24),.8*exp(-pow(length(vec2(ax-.66,(vB.y+.24)*1.25))/.2,2.)));
        sk=mix(sk,vec3(.9,.36,.28),.25*exp(-pow(length(vec2(vB.x*.6,vB.y+.2))/.16,2.)));
        vec2 f1=vec2(ax-.6,vB.y+.2),f2=vec2(ax-.7,vB.y+.27),f3=vec2(ax-.72,vB.y+.15); float fr=min(length(f1),min(length(f2),length(f3))); sk*=1.-.32*(1.-smoothstep(.014,.024,fr));` : kind === 'ear' ? 'sk=mix(sk,vec3(.93,.34,.3),.5);' : `sk=mix(sk,vec3(.95,.38,.3),.3*smoothstep(.2,.7,vB.z)+.12);`}
        diffuseColor.rgb=${kind === 'part' ? 'sk' : 'mix(fur*.42,sk,smoothstep(.7,.98,vM.x))'};`); };
  m.emissive = new T.Color('#ff7a55'); m.emissiveIntensity = .075; m.customProgramCacheKey = () => 'v' + kind; return m;
}
const plastic = (c, o) => new T.MeshPhysicalMaterial({ color: c, roughness: .22, clearcoat: 1, clearcoatRoughness: .08, ...o });
const add = (parent, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; parent.add(o); return o; };

/* ---------- put together ---------- */
const root = new T.Group(), hips = new T.Group(), head = new T.Group(), body = new T.Group(); scene.add(root); root.add(hips); hips.add(body, head);
const HEAD_Y = 2.3, BODY_Y = 1.02, skinHit = [];
body.position.y = BODY_Y; head.position.y = HEAD_Y;
const bodyM = add(body, G.body, vinyl('body')); body.add(fur(G.body, 'body')); skinHit.push(bodyM); bodyM.what = 'body';
const headM = add(head, G.head, vinyl('head')); const headFur = fur(G.head, 'head'); head.add(headFur); skinHit.push(headM); headM.what = 'head';
const zAt = (x, y) => { let a = .3, b = 1.6; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; fHead(x, y, m) < 0 ? a = m : b = m; } return a; };
const zt = [], zn = 40; for (let j = 0; j <= zn; j++) for (let i = 0; i <= zn; i++) zt.push(zAt(-.7 + 1.4 * i / zn, -.95 + 1 * j / zn));
const zf = (x, y) => { const u = clamp((x + .7) / 1.4) * zn, v = clamp(y + .95) * zn, i = Math.min(u | 0, zn - 1), j = Math.min(v | 0, zn - 1), a = u - i, b = v - j, w = zn + 1; return mix(mix(zt[i + j * w], zt[i + 1 + j * w], a), mix(zt[i + j * w + w], zt[i + 1 + j * w + w], a), b); };

const limbs = [], ears = [], eyes = [], lashG = new T.TorusGeometry(EYE.r * 1.07, .013, 8, 64).rotateX(Math.PI / 2), lashM = new T.MeshPhysicalMaterial({ color: '#3a1518', roughness: .6 });
for (const s of [-1, 1]) {
  const arm = new T.Group(); arm.position.set(s * .62, .42, .12); arm.scale.x = s; body.add(arm);
  const flip = s < 0 ? { side: T.BackSide } : {};   // a mirrored part turns its faces inside out; three flips them back for us
  const a = add(arm, G.arm, vinyl('arm')); a.what = 'arm'; arm.add(fur(G.arm, 'arm')); const h = add(arm, G.hand, vinyl('part')); skinHit.push(a, h); h.what = 'arm';
  const leg = new T.Group(); leg.position.set(s * .37, .53, .06); leg.scale.x = s; leg.rotation.y = s * .22; hips.add(leg);
  const l = add(leg, G.leg, vinyl('leg')); leg.add(fur(G.leg, 'leg')); const f = add(leg, G.foot, vinyl('part')); skinHit.push(l, f); l.what = f.what = 'foot'; limbs.push({ s, arm, leg });
  const ear = new T.Group(); ear.position.set(s * .98, .42, -.05); ear.scale.x = s; head.add(ear);
  const ef = fur(G.ear, 'ear'); ear.add(ef); const em = add(ear, G.ear, vinyl('ear', ef.own.bend)); em.castShadow = false; ears.push({ s, g: ear, bend: ef.own.bend, a: 0, v: 0, tw: 0 });
  const horn = add(head, new T.LatheGeometry([[0, .34], [.045, .325], [.085, .28], [.115, .2], [.135, .1], [.145, -.1]].map(p => new T.Vector2(...p)).reverse(), 28), null, s * .4, .93, .3); horn.rotation.set(.25, 0, -s * .32); horn.name = 'horn';
  // an eye: a wet ball with the iris painted on by where it looks, and two lids
  const eye = new T.Group(); eye.position.set(s * EYE.x, EYE.y, zAt(EYE.x, EYE.y) - .1); head.add(eye);
  const gaze = { value: V(0, 0, 1) }, pupil = { value: .5 }, iris = { value: new T.Color() };
  const ball_ = add(eye, new T.SphereGeometry(EYE.r, 48, 32), plastic('#fff', { roughness: .08 })); ball_.castShadow = false;
  ball_.material.onBeforeCompile = q => { Object.assign(q.uniforms, { gaze, pupil, iris }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=normalize(position);');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform vec3 gaze, iris; uniform float pupil;').replace('#include <color_fragment>', `
      float a=acos(clamp(dot(normalize(vO),normalize(gaze)),-1.,1.)), R=.86, P=R*pupil; vec3 g=normalize(gaze), rx=normalize(cross(vec3(0.,1.,0.),g)), ry=cross(g,rx); vec2 e=vec2(dot(vO,rx),dot(vO,ry)); float th=atan(e.y,e.x);
      float fib=.5+.5*sin(th*38.+sin(th*13.)*2.5), low=smoothstep(.45,-.6,e.y/max(sin(R),.1));
      vec3 ir=iris*(.42+1.25*low)*(.82+.3*fib); ir=mix(ir,iris*1.7+.08,smoothstep(.12,0.,abs(a-P-.09))*.5*low); ir*=mix(1.,.16,smoothstep(R*.8,R,a));
      vec3 c=mix(vec3(.012,.008,.012),ir,smoothstep(P-.025,P+.025,a)); c=mix(c,vec3(.93,.88,.84),smoothstep(R-.02,R+.025,a)); c*=mix(1.,.7,smoothstep(.45,1.,vO.y)); diffuseColor.rgb=c;`)
      .replace('#include <opaque_fragment>', `vec3 k=normalize(vec3(-.3,.36,.88)), k2=normalize(vec3(.3,-.3,.9)); float sp=1.-smoothstep(.19,.225,acos(clamp(dot(normalize(vO),k),-1.,1.))), sq=1.-smoothstep(.07,.1,acos(clamp(dot(normalize(vO),k2),-1.,1.)));
      outgoingLight=mix(outgoingLight,vec3(1.),max(sp*.96,sq*.7));\n#include <opaque_fragment>`); };
  ball_.material.customProgramCacheKey = () => 'eye';
  const lidM = new T.MeshPhysicalMaterial({ roughness: .5, clearcoat: .2, side: T.DoubleSide, emissive: '#ff7a55', emissiveIntensity: .1 }), lidG = new T.SphereGeometry(EYE.r * 1.075, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const up = add(eye, lidG, lidM), lo = add(eye, lidG, lidM); lo.castShadow = false; up.castShadow = false;
  const lash = add(up, lashG, lashM); lash.castShadow = false;
  eyes.push({ s, g: eye, gaze, pupil, iris, up, lo, lidM });
}
const nose = add(head, new T.SphereGeometry(.1, 32, 20), plastic('#7a2b2b', { roughness: .15 }), 0, -.13, zAt(0, -.13) + .02); nose.scale.set(1.25, .82, .75);
const cave = add(head, new T.SphereGeometry(1, 32, 20), new T.MeshPhysicalMaterial({ color: '#5a0f1c', roughness: .6, side: T.BackSide }), 0, M.y - .12, .95); cave.scale.set(.56, .44, .24); cave.castShadow = false;
const tongue = add(head, new T.SphereGeometry(1, 32, 20), plastic('#f0686f', { roughness: .3 }), 0, M.y - .34, .86); tongue.scale.set(.26, .11, .2);
const toothG = new T.LatheGeometry([[0, .19], [.022, .184], [.045, .16], [.062, .11], [.07, .04], [.062, -.02], [.04, -.045], [0, -.05]].map(p => new T.Vector2(...p)).reverse(), 24), ivory = plastic('#fffaf0');
const fangs = [-1, 1].map(s => { const f = add(head, toothG, ivory); f.s = s; return f; });
const uppers = [-1.5, -.5, .5, 1.5].map(i => { const f = add(head, new T.SphereGeometry(.05, 20, 14), ivory); f.scale.set(1.1, 1.05, .8); f.i = i; return f; });
const lipM = new T.MeshPhysicalMaterial({ roughness: .4, clearcoat: .5, clearcoatRoughness: .3 }), LN = 72, LR = 8, lipG = new T.BufferGeometry(), lipP = new Float32Array(LN * LR * 3), lipN = new Float32Array(LN * LR * 3), lipI = [];
for (let i = 0; i < LN; i++) for (let j = 0; j < LR; j++) { const a = i * LR + j, b = i * LR + (j + 1) % LR, c = (i + 1) % LN * LR + j, d = (i + 1) % LN * LR + (j + 1) % LR; lipI.push(a, c, b, b, c, d); }
lipG.setAttribute('position', new T.BufferAttribute(lipP, 3)); lipG.setAttribute('normal', new T.BufferAttribute(lipN, 3)); lipG.setIndex(lipI); const lips = add(head, lipG, lipM); lips.castShadow = false;
function mouth(open, smile, w) {
  U.mouth.value.set(open, smile, w); const mid = u => M.y + smile * .15 * u * u, hi = u => mid(u) + open * .12 * Math.sqrt(1 - u * u), lo = u => mid(u) - open * .4 * Math.sqrt(1 - u * u);
  const pt = i => { const a = i / LN * Math.PI * 2, u = Math.cos(a), y = Math.sin(a) > 0 ? hi(u) : lo(u); return V(u * w, y, zf(u * w, y)); }, n = V(), t = V(), b = V();
  for (let i = 0; i < LN; i++) { const p = pt(i), q = pt((i + 1) % LN), o = pt((i + LN - 1) % LN), e = .02; n.set((zf(p.x - e, p.y) - zf(p.x + e, p.y)) / (2 * e), (zf(p.x, p.y - e) - zf(p.x, p.y + e)) / (2 * e), 1).normalize();
    b.subVectors(p, V(0, M.y - open * .14, p.z)); b.x *= .5; b.y += Math.sin(i / LN * Math.PI * 2) * .3; b.addScaledVector(n, -b.dot(n)).normalize(); const r = .03 + .012 * open;
    for (let j = 0; j < LR; j++) { const a = j / LR * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (i * LR + j) * 3; t.copy(n).multiplyScalar(c).addScaledVector(b, s); lipN.set(t.toArray(), k); lipP.set([p.x + b.x * r * .55 + t.x * r, p.y + b.y * r * .55 + t.y * r, p.z - r * .35 + t.z * r], k); } }
  lipG.attributes.position.needsUpdate = lipG.attributes.normal.needsUpdate = true;
  for (const f of fangs) { const u = f.s * .5, y = lo(u); f.position.set(u * w, y + .028, zf(u * w, y) + .004); f.rotation.set(-.12, 0, f.s * -.1); }
  for (const f of uppers) { const u = f.i * .19, y = hi(u); f.position.set(u * w, y - .012, zf(u * w, y) - .055); f.visible = open > .3; }
  cave.position.set(0, M.y - open * .14, .8); cave.scale.set(w * 1.02, .03 + .285 * open, .18);
  tongue.position.y = M.y - .06 - open * .3; tongue.visible = open > .2;
}

let who = null;
function become(i) {
  who = LITTER[i]; const c = (u, x) => u.value.set(x); c(U.fur, who.fur); c(U.tip, who.tip); c(U.belly, who.belly); c(U.skin, who.skin); U.longer.value = who.len; U.bounce.value.set(who.bg);
  scene.background.set(who.bg); puddle.material.uniforms.c.value.set(who.ink); const sk = new T.Color(who.skin);
  lipM.color.copy(sk).lerp(new T.Color('#d9483f'), .38); for (const e of eyes) { e.iris.value.set(who.iris); e.lidM.color.copy(sk).lerp(new T.Color('#e07a62'), .22); }
  head.traverse(o => { if (o.name === 'horn') { o.material = plastic(who.horn, { roughness: .35 }); } });
  document.body.style.setProperty('--bg', who.bg); document.body.style.setProperty('--ink', who.ink); document.querySelector('meta[name=theme-color]').content = who.bg;
  $('name').textContent = who.name; $('line').textContent = who.line; [...$('pick').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
}

/* ---------- sound: small throat, made from nothing ---------- */
let ac, purrG;
function wake() { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .96 + (Math.random() * 2 - 1) * .2; d[i] = l; } n.buffer = b; n.loop = true;
    const am = ac.createGain(), o = ac.createOscillator(), og = ac.createGain(); am.gain.value = .5; o.frequency.value = 24; o.type = 'sawtooth'; og.gain.value = .5; o.connect(og).connect(am.gain); purrG = ac.createGain(); purrG.gain.value = 0; n.connect(am).connect(purrG).connect(ac.destination); n.start(); o.start(); } ac.resume(); }
function voice(f, f2, d, vol = .12, at = 0) { if (!ac || ac.state !== 'running') return; const t = ac.currentTime + at, o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; b.type = 'bandpass'; b.Q.value = 3; b.frequency.setValueAtTime(900, t); b.frequency.linearRampToValueAtTime(1900, t + d * .5); b.frequency.linearRampToValueAtTime(1000, t + d); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(b).connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); }
const giggle = () => { for (let i = 0; i < 4; i++) voice(620 + i * 50, 820 + i * 40, .07, .1, i * .1); }, chomp = () => { voice(240, 90, .08, .3); voice(500, 330, .22, .14, .06); };

/* ---------- alive ---------- */
class Spring { constructor(x = 0, k = 90, d = 12) { this.x = x; this.v = 0; this.k = k; this.d = d; this.to = x; } step(dt) { this.v += (this.to - this.x) * this.k * dt; this.v *= Math.exp(-this.d * dt); this.x += this.v * dt; return this.x; } }
const S = { lid: new Spring(0, 420, 30), happy: new Spring(0, 80, 14), open: new Spring(.05, 300, 22), smile: new Spring(.7, 80, 14), hx: new Spring(0, 60, 11), hy: new Spring(0, 60, 11), hz: new Spring(0, 50, 9), squash: new Spring(0, 230, 9), ear: new Spring(0, 90, 8), pup: new Spring(.62, 60, 12), arms: new Spring(0, 90, 9), yaw: new Spring(0, 30, 5), wide: new Spring(M.w, 120, 16), crouch: new Spring(0, 70, 11), arch: new Spring(0, 120, 16) };
const look = V(0, 0, 1), lookTo = V(0, 0, 1), pos = V(), vel = V(), old = V(), acc = V(); let swing = 0, swingV = 0, kick = 0;
const life = { state: 'idle', t: 0, next: 1.5, blink: 1.2, pet: 0, bored: 0, gazeT: 0, finger: null, fw: V(0, 2, 1.2), petAt: V(), stroke: V(), dizzy: 0, sleep: 0, yawn: 0, hop: 0 };
let vw = 1, vh = 1, dpr = Math.min(devicePixelRatio || 1, 2);
function resize() { vw = innerWidth; vh = innerHeight; R.setPixelRatio(dpr); R.setSize(vw, vh, false); frame(vw, vh); }
function frame(w, h, still) { const a = w / h; cam.aspect = a; const need = Math.max(still ? 2.25 : 2.75, 2.12 / a), d = need / Math.tan(cam.fov * Math.PI / 360), y = still ? 1.72 : 1.62 + (need - 2.75) * .2; cam.position.set(0, y + d * .075, d); cam.lookAt(0, y, 0); cam.updateProjectionMatrix(); }
addEventListener('resize', resize);

const ray = new T.Raycaster(), plane = new T.Plane(V(0, 0, 1), -1.15), MOUTH = V(0, M.y - .06, 1.12);
const at = e => { ray.setFromCamera(new T.Vector2(e.clientX / vw * 2 - 1, 1 - e.clientY / vh * 2), cam); const p = V(); ray.ray.intersectPlane(plane, p); return p; };
const hits = () => { const h = ray.intersectObjects(skinHit, false)[0]; return h && { what: h.object.what, p: h.point, o: h.object }; };
let hover = 0;
function touched(h, move) { const p = head.worldToLocal(h.p.clone()); life.petAt.copy(p); life.petOn = h.what; life.touchW = h.p.clone(); if (move) life.stroke.copy(move).applyQuaternion(root.quaternion.clone().invert()); }
canvas.addEventListener('pointerdown', e => { wake(); canvas.setPointerCapture(e.pointerId); life.fw.copy(at(e)); life.bored = 0; const h = hits(); life.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, on: h && h.what, yaw: S.yaw.x, moved: 0 };
  if (life.state === 'sleep') { life.state = 'idle'; S.squash.v += 4; voice(500, 760, .16); life.next = 1; S.ear.v += 9; }
  if (!h) return; touched(h, V());
  const m = head.worldToLocal(h.p.clone()); if (h.what === 'head' && m.z > .5 && Math.hypot(m.x / .52, (m.y - MOUTH.y) / .3) < 1) return bite();
  if (h.what === 'body' || h.what === 'arm') { S.squash.v -= 3.2; S.arms.v += 9; life.giggle = .8; giggle(); } else if (h.what === 'foot') { S.squash.v += 3; vel.y = 2.4; life.state = 'air'; voice(700, 1100, .12); } else S.squash.v -= 1; });
canvas.addEventListener('pointermove', e => { const p = at(e), d = p.clone().sub(life.fw); life.fw.copy(p); hover = 3; const f = life.finger; if (!f) return; f.moved += d.length();
  if (life.state === 'bite') return; const h = hits(); if (f.on && h) { touched(h, d.multiplyScalar(9).clampLength(0, 1.4)); if (h.what === 'head') life.pet = Math.min(life.pet + d.length() * .05 + .012, 1); } else if (!f.on) S.yaw.to = f.yaw + (e.clientX - f.x) * .009; });
const lift = () => { if (!life.finger) return; life.finger = null; S.yaw.to = Math.abs(S.yaw.x) > 4 ? Math.round(S.yaw.x / 6.283) * 6.283 : 0; if (life.state === 'bite') { document.body.classList.remove('bit'); life.state = 'air'; voice(800, 420, .2, .1); } };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
function bite() { life.state = 'bite'; document.body.classList.add('bit'); life.t = 0; S.open.x = 1; S.open.v = 0; chomp(); swing = 0; swingV = 0; S.squash.v += 2; if (navigator.vibrate) navigator.vibrate(18); }

let clock = 0;
function live(dt) {
  clock += dt; life.t += dt; life.bored += dt; hover -= dt; const st = life.state, f = life.finger;
  life.pet = Math.max(0, life.pet - dt * (f && f.on ? .12 : .4)); life.giggle = Math.max(0, (life.giggle || 0) - dt); const happy = Math.max(step(.12, .5, life.pet), step(0, .5, life.giggle)), asleep = st === 'sleep', biting = st === 'bite';
  // where it is: on the floor, in the air, or hanging off a finger
  if (biting) { const c = Math.cos(swing), s = Math.sin(swing), my = HEAD_Y + MOUTH.y - .02, mx = 0; const want = V(life.fw.x + my * s, life.fw.y - my * c, life.fw.z - MOUTH.z); want.y = clamp(want.y, 0, 1.35); want.x = clamp(want.x, -1.3, 1.3); 
    const px = pos.x; vel.addScaledVector(want.sub(pos), 260 * dt).multiplyScalar(Math.exp(-22 * dt)); pos.addScaledVector(vel, dt); const up = step(0, .35, pos.y);
    swingV += (-9 * Math.sin(swing) * 1.6 - (vel.x - (life.vx || 0)) / Math.max(dt, .004) * .035) * dt; life.vx = vel.x; swingV *= Math.exp(-1.1 * dt); swing = clamp(swing + swingV * dt, -1.1, 1.1) * (up < .1 ? .9 : 1); kick = mix(kick, up, dt * 6); }
  else { kick = mix(kick, 0, dt * 8); if (st === 'air' || pos.y > 0) { vel.y -= 26 * dt; vel.x *= Math.exp(-1.5 * dt); pos.addScaledVector(vel, dt); if (pos.y <= 0) { const v = -vel.y; pos.y = 0; vel.set(0, 0, 0); S.squash.v -= clamp(v * 1.5, 1, 11); if (v > 6) { life.dizzy = 1.6; voice(300, 200, .12, .14); } life.state = 'idle'; life.next = 1.2; } }
    pos.x += (0 - pos.x) * Math.min(1, dt * (pos.y > 0 ? .8 : 3.2)); pos.z += -pos.z * Math.min(1, dt * 4); swing *= Math.exp(-7 * dt); swingV = 0;
    if (pos.y <= 0 && Math.abs(pos.x) > .12 && !life.hop) { vel.y = 2.6; vel.x = -Math.sign(pos.x) * 1.2; life.state = 'air'; } }
  life.dizzy = Math.max(0, life.dizzy - dt);
  // where it looks: your finger if there is one, else at you, else around
  life.gazeT -= dt; if (f || hover > 0) { lookTo.copy(life.fw).sub(V(pos.x, pos.y + HEAD_Y, 0)); lookTo.z = 2.1; lookTo.normalize(); life.gazeT = .5; }
  else if (life.gazeT <= 0) { if (Math.random() < .55) { lookTo.set((Math.random() - .5) * .12, .06, 1); life.gazeT = 1.2 + Math.random() * 2.2; } else { lookTo.set((Math.random() - .5) * 1.5, (Math.random() - .45) * .6, 1); life.gazeT = .5 + Math.random() * 1.3; if (Math.random() < .5) ears[Math.random() * 2 | 0].v += 7; } lookTo.normalize(); }
  look.lerp(lookTo, 1 - Math.exp(-26 * dt)).normalize();
  S.hy.to = asleep ? .12 : biting ? 0 : lookTo.x * .55 * (happy ? .4 : 1); S.hx.to = asleep ? .34 : biting ? -.32 * kick : -lookTo.y * .42 - happy * .12; S.hz.to = asleep ? .2 : happy * (life.petAt.x > 0 ? -.2 : .2) * step(0, .3, life.pet) + (life.tilt || 0);
  // little ideas of its own
  life.next -= dt; if (life.next <= 0 && st === 'idle' && !f) { const r = Math.random(); life.next = 1.6 + Math.random() * 3; life.tilt = 0;
    if (r < .22) life.tilt = (Math.random() < .5 ? -1 : 1) * .24; else if (r < .4) { S.ear.v += 12; voice(520, 700, .09, .05); } else if (r < .52) { vel.y = 2.7; life.state = 'air'; } else if (r < .62) { life.yawn = 1.5; voice(520, 260, .7, .06, .2); } else if (r < .75) S.arms.v += 7;
    if (life.bored > 9 + 22 * (1 - who.lazy)) { life.state = 'sleep'; life.yawn = 0; } }
  life.yawn = Math.max(0, life.yawn - dt); const yawn = Math.sin(clamp(life.yawn / 1.5) * Math.PI);
  life.blink -= dt; if (life.blink < -.13) life.blink = Math.random() < .2 ? .12 : 1.4 + Math.random() * 3.2;
  const near = !f && hover > 0 && Math.hypot(life.fw.x - pos.x, life.fw.y - HEAD_Y - M.y) < .45;
  S.lid.to = asleep ? 1 : life.blink < 0 ? 1 : Math.max(yawn * .8, happy, biting ? .34 : 0, life.dizzy > .9 ? .8 : 0, who.lazy * .22); S.happy.to = asleep ? .2 : Math.max(happy, yawn * .2);
  S.open.to = biting ? .5 + .06 * Math.sin(clock * 13) : near ? .75 : Math.max(.05, yawn * 1.05, happy * .4 * step(.35, .7, life.giggle || 0), asleep ? .1 + .05 * Math.sin(clock * 1.7) : 0); S.wide.to = M.w * (biting ? .84 : 1 - yawn * .3 + happy * .08); S.smile.to = asleep ? .3 : biting ? -.2 : yawn > .1 ? -.2 : .7 + happy * .5;
  S.ear.to = (asleep ? -.35 : 0) - happy * .45 + (biting ? .5 : 0) + (near ? .3 : 0) + who.ear * .6; S.pup.to = biting ? .42 : happy || near ? .78 : .62; S.arms.to = biting ? .2 : happy * .25; S.crouch.to = asleep ? 1 : 0; S.arch.to = biting ? 1 : 0;
  for (const k in S) S[k].step(dt); S.open.x = Math.max(S.open.x, .035); S.lid.x = clamp(S.lid.x, 0, 1);
  acc.copy(pos).sub(old).multiplyScalar(1 / Math.max(dt, .001)); old.copy(pos);
  for (const e of ears) { e.v += (S.ear.x - e.a) * 110 * dt - acc.y * 1.6 * dt * 6 - S.squash.v * dt * 1.5 + e.s * (S.hy.v) * dt * 8; e.v *= Math.exp(-7 * dt); e.a = clamp(e.a + e.v * dt, -1.1, 1.2); }
  if (purrG) purrG.gain.setTargetAtTime(life.pet > .15 ? .5 * life.pet : asleep ? .06 : 0, ac.currentTime, .15);
  life.stroke.multiplyScalar(Math.exp(-3.5 * dt)); life.press = mix(life.press || 0, f && f.on && !biting ? 1 : 0, 1 - Math.exp(-10 * dt));
}
const tmp = V(), inv = new T.Quaternion();
function pose() {
  const b = Math.sin(clock * (life.state === 'sleep' ? 1.7 : 2.7)), br = calm ? 0 : b * (life.state === 'sleep' ? 1.5 : 1), q = clamp(S.squash.x, -.32, .32), hang = kick, cr = S.crouch.x;
  root.position.copy(pos); root.rotation.set(0, S.yaw.x, swing); hips.scale.set(1 - q * .5, 1 + q + hang * .04, 1 - q * .5);
  body.position.y = BODY_Y - cr * .22; body.scale.set(1 + br * .017 + cr * .08, 1 + br * .008 - cr * .08 + hang * .07, 1 + br * .024 + cr * .06); body.rotation.set(hang * -.18, S.hy.x * .22, -S.hz.x * .18 + Math.sin(clock * 1.1) * .012);
  head.position.set(Math.sin(clock * 1.1) * .012 + S.hz.x * -.12, HEAD_Y + br * .017 - cr * .4, cr * .12); head.rotation.set(S.hx.x + br * .008, S.hy.x, S.hz.x + (life.dizzy > 0 ? Math.sin(clock * 26) * .12 * life.dizzy : 0), 'YXZ'); head.scale.setScalar(1); const wide = S.open.x; head.scale.y = 1 + wide * .035;
  for (const e of ears) { const a = e.a + (calm ? 0 : Math.sin(clock * 1.3 + e.s) * .025); e.g.rotation.set(0, e.s * .28, e.s * (-.12 + a * .55)); e.bend.value.set(-.1 + a * .6, -1.05 + a * .55); }
  for (const l of limbs) { const wig = hang * Math.sin(clock * 13 + l.s) * .5, sw = Math.sin(clock * 1.3 + l.s) * .03; l.arm.rotation.set(-.32 - hang * .5 - S.arms.x * .9 + wig * .3, 0, l.s * (.2 + S.arms.x * .55 + hang * .5 + sw + br * .02)); l.leg.rotation.set(wig + hang * -.25, l.s * .22, l.s * hang * .12); l.leg.position.y = .53 - hang * .1; l.leg.position.z = .06 + cr * .12; }
  const px = calm ? 0 : Math.sin(clock * 9.1) * Math.sin(clock * 3.3) * .006; inv.copy(head.quaternion).invert(); tmp.copy(look).applyQuaternion(inv);
  for (const e of eyes) { e.gaze.value.set(clamp(tmp.x * .8, -.42, .42) - e.s * -.05 + px, clamp(tmp.y * .8, -.32, .34), 1).normalize(); e.pupil.value = S.pup.x; const L = S.lid.x, h = clamp(S.happy.x); const line = mix(.5, -.34, h); e.up.rotation.set(mix(-.98 + who.lazy * .12, line, L), 0, e.s * mix(mix(-.13, .3, clamp(who.mean + S.arch.x)), -.04, h), 'ZXY'); e.lo.rotation.set(Math.PI + mix(.98, line, Math.max(h * .55, L)), 0, e.s * -.06, 'ZXY'); }
  mouth(S.open.x, S.smile.x, S.wide.x); puddle.position.x = pos.x; puddle.position.z = .1 + pos.z; puddle.material.uniforms.a.value = .55 / (1 + pos.y * 1.6);
  root.updateMatrixWorld(true);
  for (const m of furs) { const o = m.own, w = m.matrixWorld; inv.setFromRotationMatrix(new T.Matrix4().extractRotation(w)).invert(); o.force.value.set(-acc.x * .07 + swingV * .12, -clamp(acc.y, -7, 7) * .08, 0).applyQuaternion(inv).clampLength(0, .75);
    if (m.kind === 'ear') o.bend.value = o.bend.value; if (life.touchW) { m.worldToLocal(tmp.copy(life.touchW)); o.touch.value.set(tmp.x, tmp.y, tmp.z, life.press || 0); o.stroke.value.copy(life.stroke).applyQuaternion(inv); } }
}

/* ---------- run ---------- */
LITTER.forEach((l, i) => { const b = document.createElement('button'); b.style.setProperty('--c', l.fur); b.innerHTML = '<i></i>'; b.setAttribute('aria-label', l.name); b.onclick = () => { wake(); if (who === l) return; become(i); S.squash.x = -.3; S.squash.v = 8; S.ear.v += 14; vel.y = 3; life.state = 'air'; life.pet = 0; life.bored = 0; life.next = 1; voice(480 + i * 70, 760 + i * 60, .14); }; $('pick').append(b); });
become(clamp(+Q.get('who') || 0, 0, LITTER.length - 1)); resize();
let last = 0, slow = 0, seen = 0;
function loop(ms) { requestAnimationFrame(loop); const raw = ms / 1000 - last; last = ms / 1000; const dt = Math.min(raw, .05);
  if (raw < .2 && ++seen > 30) { slow = raw > .024 ? slow + 1 : Math.max(0, slow - .5); if (slow > 40) { slow = 0; if (dpr > 1.3) { dpr = Math.max(1.3, dpr - .35); resize(); } else if (U.shells.value > 14) { U.shells.value -= 6; for (const f of furs) f.geometry.instanceCount = U.shells.value; } } }   // a slower phone gets fewer pixels and a lighter coat, not fewer frames
  for (let i = 0; i < 3; i++) live(dt / 3); pose(); R.render(scene, cam); }
const draw = () => { pose(); R.render(scene, cam); };
if (Q.has('still')) draw(); else requestAnimationFrame(t => { last = t / 1000; loop(t); });
window.gnib = { at: (x, y) => { const v = head.localToWorld(V(x, y, zAt(x, Math.min(y, .6)))).project(cam); return { x: (v.x + 1) * vw / 2, y: (1 - v.y) * vh / 2 }; }, S, life, live, draw, become, pos, vel, frame, R, LITTER, step: (s) => { for (let i = 0; i < s * 60; i++) live(1 / 60); draw(); } };
})();
