import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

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

// ---------- world: factory / boardroom / debt board / exterior (original set, zones along x) ----------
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
const cashM = toon({ color: '#7fae5a' }), cashBand = toon({ color: '#f2d24b' });
const steelM = toon({ color: '#5a7a8a' }), steelD = toon({ color: '#3d5563' }), rustM = toon({ color: '#b85c38' });
const goldM = toon({ color: '#f2b733' }), redM = toon({ color: '#b8282b' }), darkM = toon({ color: '#232a31' });
// floor + back wall across all zones
add(box(84, 0.12, 11), texM(P.planks(31), 20, 3, '#b89878'), 0, -0.06, -0.5, world, { cast: false });
add(box(84, 7.5, 0.4), texM(P.plaster(43, 18), 16, 1.4, '#ddd2bc'), 0, 3.75, -4.9, world, { cast: false });
add(box(84, 0.5, 0.5), toon({ color: '#4a4238' }), 0, 7.3, -4.7, world, { cast: false });
add(box(84, 0.35, 0.45), toon({ color: '#4a4238' }), 0, 0.18, -4.68, world, { cast: false });
// windows explicit uniform frames (0.18 bars, pane recessed)
for (const x of [-24.5, -17.5, -10.5, -3.5, 3.5, 10.5, 17.5, 24.5]) {
  const frameM = toon({ color: '#33404c' }), FW = 2.6, FH = 2.2, FT = 0.18, FZ = -4.55;
  add(box(FW, FH, 0.08), frameM, x, 5.2, -4.68, world, { cast: false });
  add(box(FW - 2 * FT, FH - 2 * FT, 0.08), glassLit, x, 5.2, -4.60, world, { cast: false });
  add(box(FW, FT, 0.22), frameM, x, 5.2 + FH / 2 - FT / 2, FZ, world, { cast: false });
  add(box(FW, FT, 0.22), frameM, x, 5.2 - FH / 2 + FT / 2, FZ, world, { cast: false });
  add(box(FT, FH - 2 * FT, 0.22), frameM, x - FW / 2 + FT / 2, 5.2, FZ, world, { cast: false });
  add(box(FT, FH - 2 * FT, 0.22), frameM, x + FW / 2 - FT / 2, 5.2, FZ, world, { cast: false });
  add(box(FT, FH - 2 * FT, 0.22), frameM, x, 5.2, FZ, world, { cast: false });
  add(box(FW + 0.22, 0.16, 0.34), whiteM, x, 5.2 - FH / 2 - 0.08, -4.50, world, { cast: false });
}
// hanging lamps
for (let x = -24.5; x <= 24.5; x += 7) {
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), darkM, x, 6.4, -2.2, world, { cast: false });
  add(new THREE.ConeGeometry(0.42, 0.4, 14), steelD, x, 5.75, -2.2, world, { cast: false });
  add(new THREE.SphereGeometry(0.17, 12, 10), glassLit, x, 5.55, -2.2, world, { cast: false });
}
// ---- factory interior x=-21: 3 machines with wheels, conveyor ----
sign(["ROBERT'S FACTORY"], '#2b2f3d', '#ffd94d', 3.6, 0.85, -21, 3.95, -4.55);
const wheels = [];
for (let i = 0; i < 3; i++) {
  const mx = -22.7 + i * 1.7, g = new THREE.Group(); g.position.set(mx, 0, -3.55); world.add(g);
  add(box(1.35, 1.5, 0.95), i === 1 ? rustM : steelM, 0, 0.95, 0, g);
  add(box(1.45, 0.16, 1.05), darkM, 0, 1.78, 0, g, { cast: false });
  add(box(1.45, 0.22, 1.05), darkM, 0, 0.11, 0, g, { cast: false });
  add(box(0.9, 0.55, 0.08), glassM, 0, 1.35, 0.5, g, { cast: false });
  frameBars(0, 1.35, 0.9, 0.55, 0.52, g, 0.1, '#232a31');
  add(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 10), steelD, 0.42, 2.15, 0, g);
  const wheel = new THREE.Group(); wheel.position.set(0, 0.68, 0.56); g.add(wheel);
  const rim = add(new THREE.TorusGeometry(0.34, 0.09, 10, 24), goldM, 0, 0, 0, wheel, { cast: false });
  for (let s = 0; s < 3; s++) { const spoke = add(box(0.62, 0.11, 0.09), darkM, 0, 0, 0, wheel, { cast: false }); spoke.rotation.z = s * Math.PI / 3; }
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 12), darkM, 0, 0, 0, wheel, { cast: false }).rotation.x = Math.PI / 2;
  wheels.push(wheel);
}
// conveyor with moving boxes (later scene)
const conveyor = new THREE.Group(); world.add(conveyor);
add(box(2.3, 0.18, 0.85), darkM, -20.35, 0.62, -1.55, conveyor);
for (const dx of [-1.2, 0, 1.2]) add(box(0.18, 0.62, 0.7), steelD, -20.35 + dx, 0.31, -1.55, conveyor);
const convBoxes = [];
for (let i = 0; i < 3; i++) {
  const b = new THREE.Group(); world.add(b);
  add(box(0.5, 0.42, 0.48), toon({ color: '#c49a68' }), 0, 0, 0, b, { cast: false });
  add(box(0.54, 0.09, 0.52), toon({ color: '#a87f52' }), 0, 0.23, 0, b, { cast: false });
  convBoxes.push(b);
}
const yearsSign = sign(['25 YEARS'], '#f6f1e7', '#2b2f3d', 1.6, 0.65, -22.55, 3.3, -4.55);
const machinesSign = sign(['MACHINES', 'ONLY'], '#b8282b', '#ffffff', 1.7, 1.0, -19.55, 3.3, -4.55);
const profitSign = sign(['PROFITABLE'], '#2e7d5b', '#ffffff', 2.3, 0.75, -21, 3.3, -4.55);
// rent envelope (slides to Robert in later scene)
const envelope = new THREE.Group(); world.add(envelope);
add(box(0.72, 0.46, 0.07), whiteM, 0, 0, 0, envelope, { cast: false });
add(box(0.74, 0.12, 0.09), cashBand, 0, 0.1, 0, envelope, { cast: false });
sign(['RENT'], '#2e7d5b', '#ffffff', 0.62, 0.3, 0, -0.08, 0.05, envelope, false);
// ---- boardroom x=-7: open-leg table, chairs offset back, contract + $1 coin ----
const soldSign = sign(['SOLD FOR $1?'], '#b8282b', '#ffffff', 3.3, 0.95, -7, 3.95, -4.55);
const problemSign = sign(['SOLD THE PROBLEM', 'KEPT THE ASSET'], '#2e7d5b', '#ffffff', 3.5, 1.25, -7, 3.9, -4.55);
const dealSign = sign(['THE DEAL'], '#2b2f3d', '#ffd94d', 2.4, 0.8, -7, 3.95, -4.55);
{ const g = new THREE.Group(); g.position.set(-7, 0, -2.45); world.add(g);
  add(box(3.2, 0.2, 1.15), toon({ color: '#6e4a2f' }), 0, 0.95, 0, g);
  add(box(3.3, 0.09, 1.25), darkM, 0, 0.875, 0, g, { cast: false });
  for (const dx of [-1.45, 1.45]) for (const dz of [-0.42, 0.42]) add(box(0.2, 0.9, 0.2), M.door, dx, 0.45, dz, g);
}
// chairs behind table (offset back so seated legs stay visible under table)
for (const cx of [-7.85, -6.15]) {
  add(box(0.66, 0.12, 0.62), toon({ color: '#4a3524' }), cx, 0.52, -3.4, world);
  add(box(0.66, 0.95, 0.12), toon({ color: '#4a3524' }), cx, 1.02, -3.68, world);
  for (const dx of [-0.26, 0.26]) add(box(0.1, 0.52, 0.1), M.door, cx + dx, 0.26, -3.22, world);
}
// contract paper on table
const contract = add(box(0.85, 0.05, 0.6), whiteM, -7, 1.08, -2.5, world, { cast: false }); contract.rotation.y = 0.12;
add(box(0.7, 0.06, 0.09), redM, -7, 1.09, -2.68, world, { cast: false }).rotation.y = 0.12;
// $1 coin: gold disc with $1 face, slides + spins on tabletop
const coin = new THREE.Group(); world.add(coin);
add(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 28), goldM, 0, 0, 0, coin, { cast: false }).rotation.x = Math.PI / 2;
sign(['$1'], '#f2b733', '#7a4a00', 0.4, 0.4, 0, 0, 0.05, coin, false);
sign(['$1'], '#f2b733', '#7a4a00', 0.4, 0.4, 0, 0, -0.05, coin, false).rotation.y = Math.PI;
// cash bundles + plant dressing
for (let i = 0; i < 2; i++) { add(box(0.52, 0.24, 0.32), cashM, -8.8, 1.18 + i * 0.25, -2.75, world, { cast: false });
  add(box(0.15, 0.26, 0.34), cashBand, -8.8, 1.18 + i * 0.25, -2.75, world, { cast: false }); }
add(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 12), rustM, -9.7, 0.28, -3.6, world);
{ const c = add(new THREE.SphereGeometry(0.5, 14, 10), toon({ color: '#4e9a3d' }), -9.7, 1.05, -3.6, world); c.scale.y = 1.25; }
// ---- debt board x=7 ----
add(box(4.6, 3.1, 0.1), whiteM, 7, 2.5, -4.6, world, { cast: false });
frameBars(7, 2.5, 4.6, 3.1, -4.5);
sign(['COMPANY DEBT'], '#2b2f3d', '#ffffff', 3.2, 0.7, 7, 4.55, -4.55);
sign(['$4,000,000'], '#b8282b', '#ffffff', 3.4, 1.0, 7, 3.45, -4.42);
sign(['-$60,000', 'EVERY MONTH'], '#f6f1e7', '#b8282b', 2.6, 1.05, 7, 2.15, -4.42);
const debtBar = add(box(3.6, 0.42, 0.14), redM, 5.3, 1.25, -4.45, world, { cast: false });
debtBar.geometry.translate(0.5, 0, 0);
// paper stacks at board base
for (const px of [4.9, 9.1]) for (let i = 0; i < 4; i++) add(box(0.7, 0.09, 0.5), whiteM, px, 0.08 + i * 0.1, -3.7, world, { cast: false }).rotation.y = i * 0.15;
// ---- exterior x=21: factory facade, grass, road ----
add(box(13, 0.14, 10), texM(P.grass(6), 8, 6, '#7ab84c'), 21, 0.02, 0.4, world, { cast: false });
add(box(13, 0.16, 1.7), toon({ color: '#4a4a52' }), 21, 0.03, 1.55, world, { cast: false });
for (let i = 0; i < 6; i++) add(box(0.9, 0.05, 0.16), whiteM, 16.5 + i * 1.9, 0.12, 1.55, world, { cast: false });
add(box(6.6, 3.9, 0.35), texM(P.plaster(61, 24), 3, 2, '#c8b490'), 21, 1.95, -4.75, world, { cast: false });
{ const roof = add(box(7.4, 0.3, 1.7), rustM, 21, 4.15, -4.45, world); roof.rotation.x = 0.32; }
add(box(0.7, 2.6, 0.7), toon({ color: '#8a4a3a' }), 23.6, 4.6, -4.6, world);
add(box(0.9, 0.25, 0.9), darkM, 23.6, 5.95, -4.6, world, { cast: false });
add(box(1.3, 2.4, 0.16), steelD, 21, 1.2, -4.5, world, { cast: false });
frameBars(21, 1.2, 1.3, 2.4, -4.4, world, 0.14, '#232a31');
for (const wx of [18.9, 23.1]) {
  add(box(1.5, 1.3, 0.08), darkM, wx, 2.7, -4.62, world, { cast: false });
  add(box(1.14, 0.94, 0.08), glassLit, wx, 2.7, -4.56, world, { cast: false });
  frameBars(wx, 2.7, 1.5, 1.3, -4.5, world, 0.18, '#232a31');
}
sign(["ROBERT'S FACTORY"], '#2b2f3d', '#ffd94d', 3.8, 0.8, 21, 3.65, -4.5);
const landSign = sign(["THE LAND:", "ROBERT'S"], '#2e7d5b', '#ffffff', 2.0, 1.0, 19.65, 1.85, -3.9);
const rentSign = sign(['$30,000 / MONTH', 'RENT'], '#f2b733', '#2e211d', 2.15, 1.0, 22.45, 1.8, -3.9);
const questionSign = sign(['WOULD YOU SELL', 'FOR $1?'], '#b8282b', '#ffffff', 3.4, 1.25, 21, 4.85, -4.4);
for (const x of [17.6, 24.4]) {
  const c = add(new THREE.SphereGeometry(0.65, 14, 10), toon({ color: '#4e9a3d' }), x, 1.5, -3.4, world); c.scale.y = 1.3;
  add(new THREE.CylinderGeometry(0.09, 0.13, 1.0, 8), M.trunk, x, 0.5, -3.4, world);
}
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
  soldSign.visible = S.shot === 'hook';
  problemSign.visible = S.shot === 'twist';
  dealSign.visible = S.shot === 'investor';
  yearsSign.visible = S.shot === 'built';
  machinesSign.visible = S.shot === 'buyers';
  profitSign.visible = S.shot === 'later';
  landSign.visible = rentSign.visible = S.shot === 'land';
  questionSign.visible = S.shot === 'closer';
  // coin on boardroom table: slides Robert (-7.85) -> investor (-6.35), spins, settles
  coin.visible = ['hook', 'investor', 'twist'].includes(S.shot);
  coin.position.set(-7.85 + S.coin * 1.3, 1.32, -2.25);
  coin.rotation.y = S.coinSpin;
  for (let i = 0; i < 3; i++) wheels[i].rotation.z = -S.angles[i];
  debtBar.scale.x = 0.25 + S.debt * 3.35;
  envelope.visible = S.shot === 'later';
  conveyor.visible = S.shot === 'later';
  envelope.position.set(-20.85 + S.envelope * 0.7, 1.42 + Math.sin(S.envelope * Math.PI) * 0.18, -1.35);
  envelope.rotation.z = -S.envelope * 0.12;
  for (let i = 0; i < convBoxes.length; i++) {
    const p = (S.boxes + i / convBoxes.length) % 1;
    convBoxes[i].visible = S.shot === 'later';
    convBoxes[i].position.set(-21.35 + p * 2.0, 0.93, -1.55);
  }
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
