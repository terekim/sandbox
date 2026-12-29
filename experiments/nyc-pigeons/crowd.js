/* NYC Pigeons: the birds and the people, each crowd drawn in one call and animated in the vertex shader.
   Both models are stand ins until Terence picks a look. */
const CROWD = (() => {
const T = THREE, { Build, mat, soft } = CITY;
const SHARED = `
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }`;

/* a tube with a changing oval section: [x, y, z, rx, ry] along its spine */
function loft(rows, seg = 12) {
  const p = [], ix = [], V = (a) => new T.Vector3(...a);
  rows.forEach((r, i) => {
    const a = V(rows[Math.max(0, i - 1)].slice(0, 3)), b = V(rows[Math.min(rows.length - 1, i + 1)].slice(0, 3)), t = b.sub(a).normalize();
    const side = new T.Vector3(1, 0, 0), up = new T.Vector3().crossVectors(t, side).normalize();
    for (let k = 0; k < seg; k++) { const q = k / seg * Math.PI * 2, c = Math.cos(q) * r[3], s = Math.sin(q) * r[4]; p.push(r[0] + side.x * c + up.x * s, r[1] + up.y * s, r[2] + up.z * s); }
  });
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; ix.push(a, b, a + seg, b, b + seg, a + seg); }
  for (const [i, f] of [[0, 1], [rows.length - 1, 0]]) { const c = p.length / 3; p.push(...rows[i].slice(0, 3)); for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; f ? ix.push(c, b, a) : ix.push(c, a, b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/* parts: 0 body, 1 head, 2 and 3 wings, 4 and 5 legs, 6 hat. second number: 1 takes the bird's own tint */
function pigeon() {
  const B = new Build(), S = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b);
  B.add(loft([[0, .23, -.5, .1, .018], [0, .25, -.4, .115, .03], [0, .29, -.24, .125, .085], [0, .315, -.08, .185, .165], [0, .325, .06, .2, .19], [0, .36, .16, .17, .17], [0, .44, .2, .115, .115], [0, .5, .205, .1, .1]], 12), null, '#9aa3b4', 0, 1,
    v => v.z < -.4 ? '#3f4654' : v.y > .41 ? (v.y > .47 ? '#8b6fae' : '#4f9a86') : v.y < .2 ? '#b5bac6' : 0);
  B.add(S(.135, 12, 9), mat(0, .605, .225, 0, 0, 0, 1, .98, 1.02), '#6d7890', 1, 1);
  B.add(new T.ConeGeometry(.036, .13, 8), mat(0, .582, .4, Math.PI / 2 + .22), '#4a4440', 1);
  B.add(S(.032, 6, 4), mat(0, .615, .355, 0, 0, 0, 1.15, .8, 1), '#f6efe4', 1);
  for (const s of [-1, 1]) {
    B.add(S(.046, 7, 5), mat(s * .108, .63, .27), '#ff9d2e', 1);
    B.add(S(.026, 6, 4), mat(s * .137, .633, .29), '#17120f', 1);
    // folded wing with two dark bars
    B.add(loft([[s * .165, .33, .14, .02, .06], [s * .2, .345, .02, .035, .125], [s * .185, .33, -.14, .034, .115], [s * .13, .29, -.3, .024, .06], [s * .08, .26, -.42, .012, .02]], 8), null, '#b3bbc9', s < 0 ? 2 : 3, 1,
      v => (v.z < -.1 && v.z > -.2) || v.z < -.36 ? '#454c5a' : 0);
    B.add(new T.CylinderGeometry(.017, .02, .2, 4), mat(s * .075, .11, .02), '#e8705c', s < 0 ? 4 : 5);
    for (const a of [-.5, 0, .5]) B.add(new T.BoxGeometry(.022, .018, .11), mat(s * .075 + Math.sin(a) * .045, .012, .06, 0, a), '#e8705c', s < 0 ? 4 : 5);
  }
  // the beanie. white here, coloured per flock
  const H = (g, m, c) => B.add(g, m, c, 6, 1);
  H(new T.SphereGeometry(.148, 12, 5, 0, 7, 0, Math.PI * .5), mat(0, .665, .205, -.16, 0, 0, 1, 1.12, 1), '#fff');
  H(new T.TorusGeometry(.137, .034, 5, 12), mat(0, .672, .205, Math.PI / 2 - .16), '#d2d2d2');
  B.add(new T.SphereGeometry(.05, 7, 5), mat(0, .85, .178), '#fff3dd', 6, 0);
  return B;
}
const BV = `
attribute vec2 aX; attribute vec4 iA, iB, iC, iD; attribute vec2 iE;
${SHARED}
void pose(inout vec3 p, inout vec3 n){
  float part = aX.x, ph = iB.x, wk = iB.y, fl = iB.z, peck = iE.x, sq = iE.y;
  if (part > 5.5) { vec3 c = vec3(0., .665, .205); p = (p - c) * vec3(iB.w, iB.w * (2. - clamp(iB.w, .6, 1.4)), iB.w) + c; p.y += iC.w; }
  if ((part > .5 && part < 1.5) || part > 5.5) {
    float f = fract(ph / 3.14159), b = f < .32 ? mix(-1., 1., smoothstep(0., .32, f)) : mix(1., -1., (f - .32) / .68);
    p.z += b * .085 * wk; p.y -= abs(b) * .012 * wk;
    vec3 c = vec3(0., .5, .2); p -= c; p.yz = rot(peck * .95) * p.yz; n.yz = rot(peck * .95) * n.yz; p += c;
  } else if (part > 1.5 && part < 3.5) {
    float s = part < 2.5 ? -1. : 1., a = fl * (1.15 + .85 * sin(ph * 2.6 + s * .2)); vec3 c = vec3(s * .15, .4, 0.);
    p -= c; p.x *= 1. + fl * .9; p.z *= 1. + fl * .25; p.xy = rot(s * a) * p.xy; n.xy = rot(s * a) * n.xy; p += c;
  } else if (part > 3.5 && part < 5.5) {
    float a = sin(ph + (part < 4.5 ? 0. : 3.14159)) * .75 * wk; vec3 c = vec3(0., .21, .02);
    p -= c; p.yz = rot(a) * p.yz; if (fl > .3) p.y *= mix(1., .45, fl); p += c; p.y += max(0., sin(a)) * .03;
  }
  if (part < 3.5 || part > 5.5) {
    p.y += abs(cos(ph)) * .028 * wk; vec3 c = vec3(0., .18, 0.); p -= c;
    p.yz = rot(peck * .8) * p.yz; n.yz = rot(peck * .8) * n.yz;
    float r = sin(ph) * .13 * wk; p.xy = rot(r) * p.xy; n.xy = rot(r) * n.xy; p += c;
  }
  p.y *= sq; p.xz *= inversesqrt(sq); p *= iD.w;
  p.xz = rot(-iA.w) * p.xz; n.xz = rot(-iA.w) * n.xz; p += iA.xyz;
}`;

/* wooden peg people. parts: 0 body, 1 head, 2 and 3 arms, 4 and 5 legs. second number: which colour to take */
function person() {
  const B = new Build(), S = (r, a = 14, b = 10) => new T.SphereGeometry(r, a, b);
  B.add(loft([[0, .62, 0, .27, .22], [0, .72, 0, .3, .24], [0, 1.0, 0, .275, .21], [0, 1.3, 0, .235, .175], [0, 1.42, 0, .13, .12], [0, 1.47, 0, .08, .08]].map(r => r), 14), null, '#fff', 0, 1);
  B.add(new T.TorusGeometry(.13, .045, 8, 14), mat(0, 1.45, 0, Math.PI / 2), '#e6ddcb', 0, 0);
  B.add(S(.235), mat(0, 1.7, 0), '#fff', 1, 3);
  B.add(new T.SphereGeometry(.253, 14, 8, 0, 7, 0, Math.PI * .56), mat(0, 1.72, -.025, -.5), '#fff', 1, 4);
  for (const s of [-1, 1]) {
    B.add(S(.026, 6, 5), mat(s * .085, 1.71, .222), '#1d1512', 1);
    B.add(loft([[s * .27, 1.32, 0, .075, .075], [s * .32, 1.1, .01, .075, .075], [s * .33, .84, .04, .07, .07]], 8), null, '#fff', s < 0 ? 2 : 3, 1);
    B.add(S(.075, 8, 6), mat(s * .33, .79, .045), '#fff', s < 0 ? 2 : 3, 3);
    B.add(loft([[s * .12, .7, 0, .11, .11], [s * .12, .35, 0, .095, .095], [s * .12, .1, 0, .09, .09]], 8), null, '#fff', s < 0 ? 4 : 5, 2);
    B.add(soft(.18, .12, .32, .05), mat(s * .12, .06, .05), '#3a2b25', s < 0 ? 4 : 5);
  }
  return B;
}
const PV = `
attribute vec2 aX; attribute vec4 iA, iB; attribute vec3 iC, iD, iE, iF;
${SHARED}
void pose(inout vec3 p, inout vec3 n){
  float part = aX.x, ph = iB.x, wk = iB.y, pan = iB.z;
  if (part > 1.5 && part < 3.5) {
    float s = part < 2.5 ? -1. : 1.; vec3 c = vec3(s * .27, 1.3, 0.); p -= c;
    float a = sin(ph) * s * .6 * wk * (1. - pan); p.yz = rot(a) * p.yz; n.yz = rot(a) * n.yz;
    float b = s * pan * (2.55 + .35 * sin(ph * 1.7 + s)); p.xy = rot(b) * p.xy; n.xy = rot(b) * n.xy; p += c;
  } else if (part > 3.5) {
    float s = part < 4.5 ? 1. : -1.; vec3 c = vec3(0., .72, 0.); p -= c;
    float a = sin(ph) * s * (.62 + pan * .4) * wk; p.yz = rot(a) * p.yz; n.yz = rot(a) * n.yz; p += c;
  }
  if (part < 3.5) { float r = sin(ph) * (.05 + pan * .05) * wk; p.xy = rot(r) * p.xy; p.y += abs(cos(ph)) * (.04 + pan * .06) * wk; float l = -.2 * pan; p.yz = rot(-l) * p.yz; }
  p *= iB.w; p.xz = rot(-iA.w) * p.xz; n.xz = rot(-iA.w) * n.xz; p += iA.xyz;
}`;

function crowd(build, code, colour, slots, max, scene) {
  const G = build.geo(new T.InstancedBufferGeometry()), A = {};
  for (const [k, n] of slots) { const a = new T.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(T.DynamicDrawUsage); G.setAttribute(k, a); A[k] = a; }
  const fix = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + code); };
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
  m.onBeforeCompile = s => { fix(s); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n' + colour).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 pp = position; pose(pp, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = pp;'); };
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  d.onBeforeCompile = s => { fix(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 nn = vec3(0.,1.,0.); pose(transformed, nn);'); };
  // three.js shares programs between materials whose hooks read the same, so name each crowd's own
  m.customProgramCacheKey = () => 'c' + code.length; d.customProgramCacheKey = () => 'd' + code.length;
  const me = new T.Mesh(G, m); me.customDepthMaterial = d; me.castShadow = me.receiveShadow = true; me.frustumCulled = false; scene.add(me);
  return { A, set(n) { G.instanceCount = n; for (const k in A) A[k].needsUpdate = true; } };
}
const birds = (max, scene) => crowd(pigeon(), BV, 'vColor *= aX.x > 5.5 ? mix(vec3(1.), iC.xyz, aX.y) : mix(vec3(1.), iD.xyz, aX.y);', [['iA', 4], ['iB', 4], ['iC', 4], ['iD', 4], ['iE', 2]], max, scene);
const people = (max, scene) => crowd(person(), PV, 'vColor *= aX.y < .5 ? vec3(1.) : aX.y < 1.5 ? iC : aX.y < 2.5 ? iD : aX.y < 3.5 ? iE : iF;', [['iA', 4], ['iB', 4], ['iC', 3], ['iD', 3], ['iE', 3], ['iF', 3]], max, scene);

/* food people drop */
function food(kind) {
  const B = new Build(), cyl = (a, b, h, s = 16) => new T.CylinderGeometry(a, b, h, s);
  if (kind === 0) { // slice
    B.add(new T.CylinderGeometry(.62, .62, .06, 5, 1, false, -.36, .72), mat(0, .05, -.3), '#f2c14b'); B.add(cyl(.05, .05, .46, 8), mat(0, .08, .3, 0, 0, Math.PI / 2), '#c98a45');
    for (const [x, z] of [[0, .13], [-.09, 0], [.05, -.06]]) B.add(cyl(.065, .065, .03, 10), mat(x, .095, z), '#c63d2a');
  } else if (kind === 1) { B.add(new T.TorusGeometry(.17, .085, 10, 18), mat(0, .085, 0, Math.PI / 2), '#cf8d45', 0, 0); for (let k = 0; k < 14; k++) B.add(new T.SphereGeometry(.014, 5, 4), mat(Math.cos(k * 2.4) * (.12 + (k % 3) * .04), .165, Math.sin(k * 2.4) * (.12 + (k % 3) * .04)), '#fff0cf'); }
  else { B.add(soft(.2, .13, .5, .06), mat(0, .07, 0), '#e2aa5c'); B.add(new T.CylinderGeometry(.05, .05, .56, 10), mat(0, .15, 0, Math.PI / 2), '#b5432e'); for (let k = 0; k < 6; k++) B.add(cyl(.018, .018, .09, 6), mat(k % 2 ? .02 : -.02, .205, -.2 + k * .08, 0, k % 2 ? .7 : -.7, Math.PI / 2), '#f2c22c'); }
  return B.geo();
}
return { birds, people, food, loft };
})();
