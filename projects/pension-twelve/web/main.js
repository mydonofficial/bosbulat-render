import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt, ZONE } from './story.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
};
M.banner = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide });
// helmet
const helmetIn = P.tex(P.helmetInside()); helmetIn.wrapS = helmetIn.wrapT = THREE.ClampToEdgeWrapping;
M.helmIn = new THREE.MeshToonMaterial({ gradientMap: grad, map: helmetIn, side: THREE.BackSide });
M.helmOut = toon({ color: '#8f8a7e' });

// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world: office / board / kitchen / new office (original set, zones along x) ----------
const DECK = 0;
const world = new THREE.Group(); scene.add(world);
const signTex = (lines, bg, fg, pw = 2, ph = 1) => {
  const w = 1024, h = Math.max(160, Math.round(1024 * ph / pw));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, i) => { let fs = h / (n + 0.55); g.font = `900 ${fs}px Arial, sans-serif`; while (g.measureText(t).width > w * 0.88 && fs > 20) { fs *= 0.94; g.font = `900 ${fs}px Arial, sans-serif`; } g.fillText(t, w / 2, h * (i + 0.5) / n); });
  const t = P.tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
};
const sign = (lines, bg, fg, w, h, x, y, z, parent = world, back = true, framePad = 0.18) => {
  const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ gradientMap: grad, map: signTex(lines, bg, fg, w, h), side: THREE.DoubleSide }), x, y, z, parent, { cast: false });
  if (back) add(box(w + framePad, h + framePad, 0.09), toon({ color: '#2e211d' }), 0, 0, -0.055, m, { cast: false });
  return m;
};
const frameBars = (cx, cy, w, h, z, parent = world, t = 0.14, col = '#2f3a44') => {
  const m = toon({ color: col });
  add(box(w + 2 * t, t, 0.14), m, cx, cy + h / 2 + t / 2, z, parent, { cast: false });
  add(box(w + 2 * t, t, 0.14), m, cx, cy - h / 2 - t / 2, z, parent, { cast: false });
  add(box(t, h, 0.14), m, cx - w / 2 - t / 2, cy, z, parent, { cast: false });
  add(box(t, h, 0.14), m, cx + w / 2 + t / 2, cy, z, parent, { cast: false });
};
const glassM = toon({ color: '#7fc4e8' }), glassLit = toon({ color: '#ffe9a8' }), whiteM = toon({ color: '#f6f1e7' });
const steelM = toon({ color: '#5a7a8a' }), steelD = toon({ color: '#3d5563' }), rustM = toon({ color: '#b85c38' });
const goldM = toon({ color: '#f2b733' }), redM = toon({ color: '#b8282b' }), darkM = toon({ color: '#232a31' });
const tealM = toon({ color: '#1f7a72' }), greenM = toon({ color: '#2e7d5b' });
// ---- pension world: porch/factory/gate/picnic/market/yard/benefits/hardware ----
const groundM = (col) => toon({ color: col });
const ground = (cx, col, texFn, rx = 6, ry = 3) => add(box(13, 0.12, 11), texFn ? texM(texFn, rx, ry, col) : groundM(col), cx, -0.06, -0.5, world, { cast: false });
const tree = (x, z, s = 1, col = '#3f9a3d') => {
  add(new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 1.6 * s, 10), M.trunk, x, 0.8 * s, z, world);
  const c1 = add(new THREE.SphereGeometry(0.85 * s, 16, 12), toon({ color: col }), x, 2.1 * s, z, world); c1.scale.y = 1.15;
  const c2 = add(new THREE.SphereGeometry(0.6 * s, 14, 10), toon({ color: col }), x + 0.55 * s, 1.75 * s, z, world);
  const c3 = add(new THREE.SphereGeometry(0.55 * s, 14, 10), toon({ color: col }), x - 0.55 * s, 1.8 * s, z, world);
  return [c1, c2, c3];
};
const plant = (x, z, s = 1) => {
  add(new THREE.CylinderGeometry(0.3 * s, 0.24 * s, 0.55 * s, 12), rustM, x, 0.28 * s, z, world);
  const c = add(new THREE.SphereGeometry(0.5 * s, 14, 10), toon({ color: '#4e9a3d' }), x, 1.05 * s, z, world); c.scale.y = 1.25;
};
const chair = (cx, cz) => {
  add(box(0.72, 0.12, 0.66), toon({ color: '#7a4a2e' }), cx, 0.52, cz, world);
  add(box(0.72, 1.0, 0.12), toon({ color: '#7a4a2e' }), cx, 1.05, cz - 0.3, world);
  for (const dx of [-0.29, 0.29]) { add(box(0.1, 0.52, 0.1), M.door, cx + dx, 0.26, cz + 0.2, world); add(box(0.1, 0.52, 0.1), M.door, cx + dx, 0.26, cz - 0.24, world); }
};
const table = (cx, cz, w = 2.6, col = '#8a5a34') => {
  add(box(w, 0.16, 1.05), toon({ color: col }), cx, 0.92, cz, world);
  add(box(w + 0.08, 0.08, 1.14), darkM, cx, 0.82, cz, world, { cast: false });
  for (const dx of [-w / 2 + 0.16, w / 2 - 0.16]) for (const dz of [-0.38, 0.38]) add(box(0.16, 0.86, 0.16), M.door, cx + dx, 0.43, cz + dz, world);
};
const windowUnit = (x, y, w = 1.7, h = 1.9, z = -4.55, lit = true) => {
  const frameM = toon({ color: '#33404c' }), FT = 0.16;
  add(box(w, h, 0.08), frameM, x, y, z - 0.1, world, { cast: false });
  add(box(w - 2 * FT, h - 2 * FT, 0.08), lit ? glassLit : glassM, x, y, z - 0.03, world, { cast: false });
  add(box(w, FT, 0.2), frameM, x, y + h / 2 - FT / 2, z, world, { cast: false });
  add(box(w, FT, 0.2), frameM, x, y - h / 2 + FT / 2, z, world, { cast: false });
  add(box(FT, h - 2 * FT, 0.2), frameM, x - w / 2 + FT / 2, y, z, world, { cast: false });
  add(box(FT, h - 2 * FT, 0.2), frameM, x + w / 2 - FT / 2, y, z, world, { cast: false });
  add(box(FT, h - 2 * FT, 0.2), frameM, x, y, z, world, { cast: false });
  add(box(w + 0.2, 0.14, 0.32), whiteM, x, y - h / 2 - 0.07, z + 0.05, world, { cast: false });
};
const crate = (x, y, z, col = '#c49a68') => {
  add(box(0.72, 0.5, 0.6), toon({ color: col }), x, y, z, world);
  add(box(0.76, 0.1, 0.64), toon({ color: '#a87f52' }), x, y + 0.28, z, world, { cast: false });
};
// ===== porch x=-35 (hook + check) =====
ground(-35, '#c8a878', P.planks(41), 8, 4);
add(box(13, 0.14, 3.2), texM(P.grass(42), 8, 2, '#7ab84e'), -35, -0.02, 2.6, world, { cast: false });
add(box(9, 6.4, 0.4), texM(P.planks(43), 7, 2, '#f2d8a8'), -35, 3.2, -4.9, world, { cast: false });
add(box(9.4, 0.5, 1.6), toon({ color: '#b84a3a' }), -35, 6.1, -4.4, world, { cast: false });
windowUnit(-36.7, 3.6, 1.6, 1.8); windowUnit(-33.3, 3.6, 1.6, 1.8);
add(box(1.25, 2.7, 0.16), toon({ color: '#2e6da8' }), -35, 1.35, -4.62, world, { cast: false });
frameBars(-35, 1.35, 1.25, 2.7, -4.5, world, 0.14, '#2e211d');
add(new THREE.SphereGeometry(0.09, 10, 8), goldM, -35.45, 1.3, -4.42, world, { cast: false });
for (const px of [-37.6, -32.4]) add(new THREE.CylinderGeometry(0.13, 0.13, 3.4, 10), whiteM, px, 1.7, -3.4, world);
add(box(5.6, 0.18, 1.5), toon({ color: '#b84a3a' }), -35, 3.5, -3.9, world, { cast: false });
for (const px of [-37.4, -36.6, -33.4, -32.6]) add(box(0.12, 0.85, 0.12), whiteM, px, 0.45, -3.1, world, { cast: false });
add(box(1.5, 0.12, 0.14), whiteM, -37, 0.9, -3.1, world, { cast: false });
add(box(1.5, 0.12, 0.14), whiteM, -33, 0.9, -3.1, world, { cast: false });
chair(-35, -3.35); table(-33.75, -2.9, 1.15);
add(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 10), redM, -33.75, 1.12, -2.9, world, { cast: false });
plant(-37.3, -2.2, 1.0); plant(-32.7, -2.2, 0.9);
tree(-38.6, -5.5, 1.25); tree(-31.4, -5.5, 1.1);
const hookSign = sign(['30 YEARS. $12?'], '#b8282b', '#ffffff', 2.4, 0.72, -35, 4.55, -4.32);
const checkSign = sign(['PENSION: $12'], '#2b2f3d', '#ffd94d', 2.3, 0.72, -35, 4.55, -4.32);
// envelope / check prop in Frank's hands
const envelope = new THREE.Group(); world.add(envelope);
add(box(0.72, 0.46, 0.05), whiteM, 0, 0, 0, envelope, { cast: false });
add(box(0.72, 0.1, 0.06), goldM, 0, 0.2, 0.01, envelope, { cast: false });
sign(['$12'], '#ffffff', '#b8282b', 0.5, 0.3, 0, -0.05, 0.045, envelope, false);
// ===== factory interior x=-21 (young) =====
ground(-21, '#b8b0a0', P.stone(51), 7, 3);
add(box(9, 6.6, 0.4), texM(P.plaster(52, 30), 6, 1.6, '#e8dcc0'), -21, 3.3, -4.9, world, { cast: false });
windowUnit(-23.2, 4.3, 1.9, 2.2); windowUnit(-21, 4.3, 1.9, 2.2); windowUnit(-18.8, 4.3, 1.9, 2.2);
sign(['AGE 22'], '#2e8a6e', '#ffffff', 1.7, 0.62, -21, 2.75, -4.5);
// machines + crates
for (const mx of [-23.3, -18.7]) {
  add(box(1.5, 1.5, 1.0), steelM, mx, 0.75, -3.9, world);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 16), rustM, mx, 1.85, -3.9, world).rotation.z = Math.PI / 2;
  add(box(0.7, 0.5, 0.08), glassLit, mx, 0.95, -3.36, world, { cast: false });
}
crate(-22.5, 0.28, -2.9); crate(-22.5, 0.84, -2.9); crate(-19.4, 0.28, -2.9, '#a8b8c8');
// broom (sways in worldState)
const broom = new THREE.Group(); broom.position.set(-20.38, 0, -0.72); world.add(broom);
{ const stick = add(new THREE.CylinderGeometry(0.045, 0.045, 1.35, 8), toon({ color: '#c49a68' }), 0, 0.78, 0, broom, { cast: false }); stick.rotation.z = 0.32;
  const head = add(box(0.42, 0.26, 0.14), goldM, 0.28, 0.15, 0, broom, { cast: false }); head.rotation.z = 0.32; }
// ===== factory gate x=-7 (stayed) =====
ground(-7, '#9ab86a', P.grass(61), 8, 4);
add(box(4.4, 0.14, 7), texM(P.stone(62), 3, 5, '#c8c0b0'), -7, -0.02, -1.2, world, { cast: false });
add(box(8.6, 4.6, 0.5), texM(P.stone(63, 12, 30, 62), 5, 2, '#c87a5a'), -7, 2.3, -6.2, world, { cast: false });
add(box(8.9, 0.45, 0.9), steelD, -7, 4.75, -6.1, world, { cast: false });
windowUnit(-9.2, 3.2, 1.5, 1.6, -5.9, false); windowUnit(-4.8, 3.2, 1.5, 1.6, -5.9, false);
for (const px of [-9.3, -4.7]) add(box(0.55, 3.1, 0.55), toon({ color: '#8a8f96' }), px, 1.55, -4.6, world);
add(box(5.2, 0.32, 0.4), steelD, -7, 3.25, -4.6, world, { cast: false });
const gateSigns = [
  sign(['ACME WORKS'], '#2e6da8', '#ffffff', 2.4, 0.68, -7, 3.95, -4.55),
  sign(['NORTHSTAR CO.'], '#c85a2e', '#ffffff', 2.4, 0.68, -7, 3.95, -4.55),
  sign(['GLOBAL INDUSTRIES'], '#5a5f6e', '#ffffff', 2.4, 0.68, -7, 3.95, -4.55),
];
const seasonTrees = [
  [...tree(-10.6, -4.2, 1.15, '#4ec84e'), ...tree(-3.4, -4.2, 1.0, '#4ec84e')],
  [...tree(-10.6, -4.2, 1.15, '#e88a2e'), ...tree(-3.4, -4.2, 1.0, '#e8b83a')],
  [...tree(-10.6, -4.2, 1.15, '#d8ecf7'), ...tree(-3.4, -4.2, 1.0, '#d8ecf7')],
];
for (let i = 0; i < 7; i++) add(box(0.14, 1.1, 0.14), steelD, -10.2 + i * 0.45, 0.55, -4.6, world, { cast: false });
for (let i = 0; i < 7; i++) add(box(0.14, 1.1, 0.14), steelD, -6.5 + i * 0.45, 0.55, -4.6, world, { cast: false });
// ===== company picnic x=7 =====
ground(7, '#7ec84e', P.grass(71), 9, 4);
tree(4.2, -4.6, 1.35); tree(9.8, -4.6, 1.2); tree(7, -6.4, 1.5, '#2e8a4e');
sign(['30 YEARS OF SERVICE'], '#2e7d5b', '#ffffff', 2.45, 0.66, 7, 4.35, -4.7);
for (const px of [5.6, 8.4]) add(new THREE.CylinderGeometry(0.06, 0.06, 4.3, 8), M.trunk, px, 2.15, -4.7, world, { cast: false });
// bunting
for (let i = 0; i < 9; i++) {
  const cols = ['#e84a4a', '#f2b733', '#2e8a6e', '#2e6da8', '#c84a7a'];
  const b = add(box(0.3, 0.42, 0.05), toon({ color: cols[i % 5] }), 5.75 + i * 0.32, 3.85 - Math.sin(i / 8 * Math.PI) * 0.28, -4.55, world, { cast: false });
  b.rotation.z = (i % 2 ? 0.12 : -0.12);
}
table(7, -3.15, 3.1, '#a87f52');
for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.17, 0.13, 0.1, 12), whiteM, 6.05 + i * 0.62, 1.05, -3.15, world, { cast: false });
add(new THREE.CylinderGeometry(0.3, 0.34, 0.3, 14), toon({ color: '#f7c8d8' }), 7, 1.16, -3.15, world, { cast: false });
plant(4.6, -1.9, 0.9); plant(9.4, -1.9, 0.9);
// ===== market x=21 (believed) =====
ground(21, '#d8c8a0', P.stone(81), 8, 4);
add(box(9, 5.2, 0.4), texM(P.plaster(82, 18), 6, 1.4, '#f2e0bc'), 21, 2.6, -5.6, world, { cast: false });
windowUnit(18.7, 3.5, 1.5, 1.7, -5.35, false); windowUnit(23.3, 3.5, 1.5, 1.7, -5.35, false);
sign(['MARKET'], '#c85a2e', '#ffffff', 1.9, 0.66, 21, 4.65, -5.3);
// stall awning stripes
for (let i = 0; i < 8; i++) add(box(0.62, 0.14, 1.7), toon({ color: i % 2 ? '#f6f1e7' : '#e84a4a' }), 18.85 + i * 0.62, 3.15, -3.9, world, { cast: false }).rotation.x = 0.22;
for (const px of [18.8, 23.2]) add(new THREE.CylinderGeometry(0.07, 0.07, 3.1, 8), M.trunk, px, 1.55, -3.35, world, { cast: false });
table(21, -3.7, 4.4, '#8a5a34');
const fruitCols = ['#e84a4a', '#f28a2e', '#f2d13a', '#7ec84e', '#c84a7a'];
for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++)
  add(new THREE.SphereGeometry(0.15, 12, 9), toon({ color: fruitCols[r] }), 19.35 + r * 0.82 + (i % 2) * 0.18, 1.12 + Math.floor(i / 2) * 0.2, -3.7 + (i % 2) * 0.16, world, { cast: false });
crate(18.6, 0.28, -2.6); crate(23.4, 0.28, -2.6, '#a8c8a8');
// gift box in Frank's raised hand area
const gift = new THREE.Group(); gift.position.set(20.85, 1.02, -0.68); gift.scale.setScalar(0.72); world.add(gift);
add(box(0.52, 0.44, 0.44), toon({ color: '#c84a7a' }), 0, 0, 0, gift, { cast: false });
add(box(0.56, 0.12, 0.48), goldM, 0, 0.26, 0, gift, { cast: false });
add(box(0.12, 0.48, 0.48), goldM, 0, 0, 0, gift, { cast: false });
// ===== factory yard x=35 (retire) =====
ground(35, '#a8c878', P.grass(91), 8, 4);
add(box(5, 0.14, 6), texM(P.stone(92), 3, 4, '#d0c8b8'), 35, -0.02, -1.4, world, { cast: false });
add(box(8.6, 4.4, 0.5), texM(P.stone(93, 12, 30, 64), 5, 2, '#d08a66'), 35, 2.2, -6.2, world, { cast: false });
windowUnit(32.9, 3.1, 1.5, 1.6, -5.9, false); windowUnit(37.1, 3.1, 1.5, 1.6, -5.9, false);
tree(31.6, -4.4, 1.2); tree(38.4, -4.4, 1.1);
sign(['HAPPY RETIREMENT'], '#2e6da8', '#ffffff', 2.45, 0.66, 35, 4.5, -5.2);
for (let i = 0; i < 9; i++) {
  const cols = ['#e84a4a', '#f2b733', '#2e8a6e', '#2e6da8', '#c84a7a'];
  add(new THREE.SphereGeometry(0.17, 12, 10), toon({ color: cols[i % 5] }), 33.55 + i * 0.37, 3.95 - Math.sin(i / 8 * Math.PI) * 0.3, -4.9, world, { cast: false });
}
table(35, -3.3, 2.7, '#f6f1e7');
// cake + gold watch on table
add(new THREE.CylinderGeometry(0.42, 0.46, 0.34, 18), whiteM, 34.35, 1.17, -3.3, world, { cast: false });
add(new THREE.CylinderGeometry(0.32, 0.36, 0.28, 18), toon({ color: '#f7c8d8' }), 34.35, 1.47, -3.3, world, { cast: false });
for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.07, 10, 8), redM, 34.12 + i * 0.12, 1.66, -3.3, world, { cast: false });
{ const watch = add(new THREE.TorusGeometry(0.2, 0.055, 10, 24), goldM, 35.75, 1.22, -3.25, world, { cast: false }); watch.rotation.x = 0.4;
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 18), whiteM, 35.75, 1.22, -3.22, world, { cast: false }).rotation.x = Math.PI / 2 + 0.4; }
// ===== benefits office x=49 (shrunk) =====
ground(49, '#c8c0b0', P.stone(101), 7, 3);
add(box(9, 6.2, 0.4), texM(P.plaster(102, 40), 6, 1.5, '#e2e8ee'), 49, 3.1, -4.9, world, { cast: false });
windowUnit(46.9, 4.2, 1.7, 2.0); windowUnit(51.1, 4.2, 1.7, 2.0);
sign(['PENSION OFFICE'], '#2b2f3d', '#ffffff', 2.4, 0.66, 49, 4.72, -4.55);
// counter solid front, clerk behind
add(box(3.6, 1.05, 0.9), toon({ color: '#5a7a8a' }), 49.6, 0.55, -3.3, world);
add(box(3.75, 0.14, 1.05), whiteM, 49.6, 1.13, -3.3, world, { cast: false });
// thin file on counter
add(box(0.85, 0.045, 0.6), whiteM, 50.35, 1.23, -3.15, world, { cast: false }).rotation.y = 0.15;
sign(['30 YEARS = $12'], '#b8282b', '#ffffff', 2.15, 0.62, 49, 2.95, -4.5);
plant(45.9, -2.4, 0.95); plant(52.2, -2.4, 0.9);
for (let i = 0; i < 3; i++) add(box(0.62, 0.09, 0.46), whiteM, 50.85, 1.25 + i * 0.1, -3.35, world, { cast: false }).rotation.y = i * 0.13;
// ===== hardware store + street x=63 (back + closer) =====
ground(63, '#c8b898', P.stone(111), 8, 4);
add(box(13, 0.14, 3.4), toon({ color: '#5a6068' }), 63, -0.02, 2.9, world, { cast: false });
for (let i = 0; i < 5; i++) add(box(0.9, 0.05, 0.22), goldM, 60.4 + i * 1.3, 0.06, 2.9, world, { cast: false });
add(box(9, 6.0, 0.4), texM(P.planks(112), 7, 2, '#7ab8a8'), 63, 3.0, -4.9, world, { cast: false });
windowUnit(61.1, 2.9, 1.9, 2.3); windowUnit(64.9, 2.9, 1.9, 2.3);
sign(['HARDWARE'], '#b84a3a', '#ffffff', 2.3, 0.72, 63, 4.6, -4.55);
const closerSign = sign(['CHECK YOUR PENSION', 'SAVE YOUR OWN'], '#2e7d5b', '#ffffff', 1.98, 0.95, 63, 3.25, -4.32);
for (let i = 0; i < 8; i++) add(box(0.62, 0.14, 1.5), toon({ color: i % 2 ? '#f6f1e7' : '#2e8a6e' }), 60.85 + i * 0.62, 4.15, -4.05, world, { cast: false }).rotation.x = 0.2;
// tool shelves in windows + crates + ladder
for (const sx of [61.1, 64.9]) for (let r = 0; r < 3; r++) {
  add(box(1.5, 0.09, 0.3), M.door, sx, 2.25 + r * 0.62, -4.35, world, { cast: false });
  for (let i = 0; i < 4; i++) add(box(0.2, 0.42, 0.2), toon({ color: fruitCols[(r + i) % 5] }), sx - 0.52 + i * 0.35, 2.5 + r * 0.62, -4.35, world, { cast: false });
}
crate(60.7, 0.28, -2.7); crate(65.3, 0.28, -2.7, '#a8b8c8'); crate(65.3, 0.84, -2.7);
plant(59.9, -2.0, 0.9); tree(67.2, -4.8, 1.15); tree(58.8, -4.8, 1.0);
// clouds
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 12; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 650 + r() * 250; m.position.set(Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d); m.scale.setScalar(160 + r() * 140);
    m.userData.ndSkip = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  } }
function worldState(S, f) {
  hookSign.visible = S.shot === 'hook';
  checkSign.visible = S.shot === 'check';
  closerSign.visible = S.shot === 'closer';
  gift.visible = S.shot === 'believed';
  broom.visible = S.shot === 'young';
  if (S.shot === 'young') { broom.position.x = -20.38 + Math.sin(f * 0.11) * 0.16; broom.rotation.z = Math.sin(f * 0.11) * 0.1; }
  gateSigns.forEach((s, i) => { s.visible = S.shot === 'stayed' && S.signIdx === i; });
  seasonTrees.forEach((grp, i) => grp.forEach((m) => { m.visible = S.shot !== 'stayed' || S.signIdx === i; }));
  envelope.visible = S.shot === 'hook' || S.shot === 'check';
  if (S.shot === 'hook') { envelope.position.set(-35, 1.02, -0.68); envelope.scale.setScalar(0.58); envelope.rotation.z = -0.06; }
  if (S.shot === 'check') { envelope.position.set(-35, 0.92, -2.35); envelope.scale.setScalar(0.62); envelope.rotation.z = 0.05; }
}

// ---------- cards ----------
const CW = 1200, CH = 2000, CM = 2.25; // canvas px, card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.6));
class Card {
  constructor(scale = 1) {
    [this.c, this.g] = (() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return [c, c.getContext('2d')]; })();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;            // character cards: never outlined by the world ink
      if (card) ds = 1e4;                        // sky
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));                           // depth jump, near side only
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
// final copy with sRGB handled by the renderer output (we render to screen with linear->sRGB in the shader chunk)
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
}
function placeSun(L, focus) {
  // sun direction from azimuth/elevation in world space
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i);
    c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < DECK + 0.5) { c.blob.visible = true; c.blob.position.set(a.x, (a.ground ?? DECK) + 0.02, a.z); c.blob.scale.set(0.95 * s, 0.6 * s, 1); }
  });
}

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);
  sky.position.copy(camera.position);
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  // ink + grade
  const D = dofAt(f);
  inkU.px.value = W * 0.0025; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
