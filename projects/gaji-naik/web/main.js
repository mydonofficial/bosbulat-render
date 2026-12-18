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
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world: city street (original set for "gaji-naik") ----------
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
const sign = (lines, bg, fg, w, h, x, y, z, parent = world, back = true) => {
  const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ gradientMap: grad, map: signTex(lines, bg, fg, w, h), side: THREE.DoubleSide }), x, y, z, parent, { cast: false });
  if (back) add(box(w + 0.12, h + 0.12, 0.08), toon({ color: '#2e211d' }), x, y, z - 0.06, parent, { cast: false });
  return m;
};
const glassM = toon({ color: '#7fc4e8' }), glassLit = toon({ color: '#ffe9a8' }), whiteM = toon({ color: '#f6f1e7' });
// ground: sidewalk + road with dashes + far grass strip
add(box(90, 0.24, 5.6), texM(P.plaster(21, 36), 18, 1.2), 0, 0, -1.7, world, { cast: false });
add(box(90, 0.1, 7.5), toon({ color: '#4a4d57' }), 0, -0.06, 4.6, world, { cast: false });
for (let x = -42; x <= 42; x += 4) add(box(1.8, 0.03, 0.22), toon({ color: '#f2d24b' }), x, 0.01, 4.4, world, { cast: false });
add(box(90, 0.3, 0.35), toon({ color: '#d8d2c4' }), 0, 0.05, 1.05, world, { cast: false });
// skyline backdrop
{ const r = P.rng(7); for (let i = 0; i < 22; i++) { const x = -52 + i * 5 + r() * 2, h = 9 + r() * 13;
  add(box(4.2, h, 4), toon({ color: ['#9db8d6', '#b7c9de', '#8fa9c9', '#c3d2e4'][i % 4] }), x, h / 2, -17 - r() * 5, world, { cast: false }); } }
// building helper: front face at z=-4.5
const building = (x, w, h, col, roofCol) => {
  const g = new THREE.Group(); g.position.set(x, 0, -4.5); world.add(g);
  add(tbox(w, h, 4.5, 2.2), texM(P.plaster(30 + x, 40), 1, 1, col), 0, h / 2, -2.25, g);
  add(box(w + 0.5, 0.4, 5), toon({ color: roofCol }), 0, h + 0.2, -2.25, g);
  add(box(w + 0.3, 0.28, 0.5), toon({ color: roofCol }), 0, 0.35, 0.1, g);
  const cols = Math.max(2, Math.floor(w / 1.7)), rows = Math.max(1, Math.floor((h - 4.0) / 1.9));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const wx = -w / 2 + (i + 0.5) * w / cols, wy = 4.7 + j * 1.9;
    add(box(1.05, 1.3, 0.08), (i + j) % 3 ? glassM : glassLit, wx, wy, 0.04, g, { cast: false });
    add(box(1.2, 0.1, 0.14), whiteM, wx, wy - 0.7, 0.06, g, { cast: false });
  }
  add(box(1.3, 2.3, 0.1), M.door, 0, 1.15, 0.05, g, { cast: false });
  return g;
};
// stations: office -18, coffee -10, kos -2, motor 6, bank 14, home 22
building(-18, 7.4, 11.5, '#cfe0f2', '#2456a6'); sign(['OFFICE'], '#2456a6', '#ffffff', 4.6, 1.15, -18, 2.72, -4.38);
building(-10, 6.6, 6.4, '#f2ddba', '#8a4b2a'); sign(['COFFEE', 'HOUSE'], '#5a3524', '#ffd9a0', 3.6, 1.5, -10, 3.28, -4.38);
add(box(6.8, 0.16, 1.7), toon({ color: '#c4452c' }), -10, 2.65, -3.8, world).rotation.x = 0.32; // awning
building(-2, 6.8, 8.6, '#f6e3c8', '#b84a6e'); sign(['FANCY', 'APARTMENT'], '#b84a6e', '#ffffff', 3.8, 1.5, -2, 3.28, -4.38);
building(6, 7.2, 6.8, '#d9ecdd', '#2e7d5b'); sign(['NEW', 'MOTORBIKE!'], '#2e7d5b', '#ffffff', 3.8, 1.5, 6, 3.28, -4.38);
add(box(7, 2.5, 0.1), glassM, 6, 1.35, -4.42, world, { cast: false }); // showroom glass
building(14, 7.2, 9.4, '#e8e2f4', '#5b3c8f'); sign(['SAVINGS'], '#5b3c8f', '#ffe9a8', 4.8, 1.15, 14, 2.78, -4.38);
for (const dx of [-2.6, -0.9, 0.9, 2.6]) add(new THREE.CylinderGeometry(0.3, 0.34, 2.1, 12), whiteM, 14 + dx, 1.05, -4.05, world);
building(22, 6.6, 7.2, '#fdeec9', '#d9822b'); sign(['RAKA\'S', 'ROOM'], '#d9822b', '#ffffff', 3.2, 1.5, 22, 3.28, -4.38);
// street furniture: lamps (foreground parallax), trees, planters
const lampHeads = [];
for (let x = -22; x <= 30; x += 8) {
  add(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), toon({ color: '#2f3a44' }), x, 1.8, -3.95, world);
  lampHeads.push(add(new THREE.SphereGeometry(0.24, 12, 10), toon({ color: '#fff3c4' }), x, 3.7, -3.95, world, { cast: false }));
}
for (const x of [-14.5, -6.2, 2.2, 10.2, 18.2, 26]) {
  add(new THREE.CylinderGeometry(0.14, 0.2, 1.6, 8), M.trunk, x, 0.8, -3.4, world);
  const c = add(new THREE.SphereGeometry(1.0, 14, 10), toon({ color: '#4e9a3d' }), x, 2.5, -3.9, world); c.scale.y = 1.15;
  add(new THREE.SphereGeometry(0.65, 12, 8), toon({ color: '#67b34c' }), x + 0.6, 1.95, -3.8, world);
  add(box(1.1, 0.55, 1.1), toon({ color: '#c47a4a' }), x, 0.28, -3.4, world);
}
// rising graph bars in front of office
const graphBars = [];
for (let i = 0; i < 5; i++) { const b = add(box(0.62, 1, 0.62), toon({ color: ['#7cc4ff', '#4f9be0', '#2e7dc4', '#f2b733', '#e07b2e'][i] }), -21.4 + i * 0.95, 0.5, -2.6, world); b.geometry.translate(0, 0.5, 0); b.position.y = 0.12; graphBars.push(b); }
add(box(5.4, 0.18, 1), toon({ color: '#2e211d' }), -19.5, 0.09, -2.6, world);
// desk + laptop (work beat)
const desk = new THREE.Group(); desk.position.set(-20.3, 0, -2.5); world.add(desk);
add(box(2.4, 0.14, 1), M.wood, 0, 0.95, 0, desk);
for (const dx of [-1.05, 1.05]) add(box(0.14, 0.95, 0.9), M.door, dx, 0.47, 0, desk);
add(box(0.95, 0.07, 0.65), toon({ color: '#33363f' }), 0, 1.06, 0.05, desk);
const lapScr = add(box(0.95, 0.65, 0.06), glassLit, 0, 1.38, -0.28, desk); lapScr.rotation.x = -0.18;
add(box(1.1, 0.5, 0.8), toon({ color: '#d9d2c0' }), -1.7, 0.25, 0.2, desk); // paper stack
// big calendar board (date flips)
const calG = new THREE.Group(); calG.position.set(-12.9, 0, -2.6); calG.scale.setScalar(0.82); world.add(calG);
add(box(0.16, 2.6, 0.16), M.wood, -0.8, 1.3, 0, calG); add(box(0.16, 2.6, 0.16), M.wood, 0.8, 1.3, 0, calG);
const calPages = {};
for (const [k, lines, bg] of [['20', ['20'], '#c0392b'], ['1', ['1'], '#2e7d5b'], ['25', ['25'], '#2456a6']]) {
  calPages[k] = sign(lines, bg, '#ffffff', 1.9, 1.9, 0, 2.2, 0.08, calG);
}
sign(['DATE'], '#f6f1e7', '#2e211d', 1.9, 0.5, 0, 3.4, 0.08, calG);
// giant wallet (opens, empty)
const wallet = new THREE.Group(); wallet.position.set(-14.9, 0.5, -1.2); wallet.rotation.y = 0.25; wallet.scale.setScalar(0.75); world.add(wallet);
add(box(2.2, 1.35, 0.28), toon({ color: '#a9743f' }), 0, 0, -0.16, wallet);
add(box(1.9, 0.2, 0.06), toon({ color: '#7a4a2a' }), 0, 0.42, 0.0, wallet);
add(box(1.9, 0.2, 0.06), toon({ color: '#7a4a2a' }), 0, 0.05, 0.0, wallet);
add(box(0.85, 0.55, 0.06), toon({ color: '#e8e2d4' }), -0.5, -0.38, 0.0, wallet);
const walletFlap = new THREE.Group(); walletFlap.position.set(0, -0.67, 0.05); wallet.add(walletFlap);
add(box(2.2, 1.35, 0.24), toon({ color: '#96603a' }), 0, 0.67, 0, walletFlap);
add(box(0.7, 0.5, 0.1), toon({ color: '#5a3524' }), 0.6, 0.67, 0.16, walletFlap);
add(box(1.7, 0.16, 0.06), toon({ color: '#5a3524' }), 0, 0.95, 0.15, walletFlap);
add(box(1.7, 0.16, 0.06), toon({ color: '#c9a86a' }), 0, 0.35, 0.15, walletFlap);
// coffee price board (flips 5rb -> 30rb)
const priceG = new THREE.Group(); priceG.position.set(-8.15, 0, -1.9); world.add(priceG);
add(box(0.14, 1.7, 0.14), M.wood, -0.65, 0.85, 0, priceG); add(box(0.14, 1.7, 0.14), M.wood, 0.65, 0.85, 0, priceG);
const priceFlip = new THREE.Group(); priceFlip.position.set(0, 1.95, 0); priceG.add(priceFlip);
const priceA = sign(['COFFEE', '$1'], '#f6f1e7', '#5a3524', 1.8, 1.15, 0, 0, 0.05, priceFlip, false);
const priceB = sign(['COFFEE', '$6'], '#c0392b', '#ffffff', 1.8, 1.15, 0, 0, -0.05, priceFlip, false); priceB.rotation.x = Math.PI;
// motorbike (dealer hero prop)
const motor = new THREE.Group(); motor.position.set(6.4, 0, -1.7); motor.rotation.y = -0.12; world.add(motor);
const motorPaint = toon({ color: '#d9433a' });
for (const dx of [-0.95, 0.95]) { const w = add(new THREE.TorusGeometry(0.42, 0.13, 10, 24), toon({ color: '#23242a' }), dx, 0.45, 0, motor); add(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), toon({ color: '#c9ced6' }), dx, 0.45, 0, motor).rotation.x = Math.PI / 2; }
add(box(1.5, 0.5, 0.55), motorPaint, -0.1, 0.85, 0, motor).rotation.z = 0.1;
add(box(0.9, 0.28, 0.5), toon({ color: '#2b2f3d' }), -0.55, 1.22, 0, motor);
add(box(0.55, 0.7, 0.5), motorPaint, 0.78, 1.05, 0, motor).rotation.z = -0.35;
add(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 8), toon({ color: '#8a9099' }), 0.95, 1.35, 0, motor).rotation.z = 0.5;
add(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), toon({ color: '#2b2f3d' }), 0.72, 1.62, 0, motor).rotation.x = Math.PI / 2;
add(new THREE.SphereGeometry(0.17, 12, 10), glassLit, 1.08, 1.28, 0, motor, { cast: false });
sign(['INSTALLMENT', 'UP!'], '#f2b733', '#2e211d', 1.5, 0.95, 4.3, 1.5, -2.3);
// piggy bank + coin stack (bank station)
const piggy = new THREE.Group(); piggy.position.set(14.6, 0, -1.5); world.add(piggy);
const pigBody = add(new THREE.SphereGeometry(0.95, 24, 18), toon({ color: '#f2a7bb' }), 0, 1.0, 0, piggy); pigBody.scale.set(1.15, 0.95, 0.9);
add(new THREE.CylinderGeometry(0.34, 0.38, 0.3, 16), toon({ color: '#e88aa5' }), 1.05, 1.0, 0, piggy).rotation.z = Math.PI / 2;
for (const s of [-1, 1]) { add(new THREE.ConeGeometry(0.24, 0.42, 8), toon({ color: '#e88aa5' }), 0.55, 1.85, s * 0.42, piggy);
  add(new THREE.SphereGeometry(0.09, 10, 8), toon({ color: '#2b1f1c' }), 0.92, 1.3, s * 0.55, piggy, { cast: false });
  for (const dx of [-0.55, 0.55]) add(new THREE.CylinderGeometry(0.16, 0.18, 0.42, 10), toon({ color: '#e88aa5' }), dx, 0.21, s * 0.45, piggy); }
add(box(0.7, 0.09, 0.16), toon({ color: '#2b1f1c' }), -0.1, 1.92, 0, piggy);
const stack = new THREE.Group(); stack.position.set(13.35, 0, -1.4); world.add(stack);
for (let i = 0; i < 9; i++) add(new THREE.CylinderGeometry(0.42, 0.42, 0.13, 20), toon({ color: '#f2c14e' }), (i % 3 - 1) * 0.06, 0.18 + i * 0.14, 0, stack);
// bill stands queue (bank right side)
for (let i = 0; i < 3; i++) { const bx = 17.6 + i * 1.5;
  add(box(0.12, 1.5, 0.12), M.wood, bx, 0.75, -2.5, world);
  sign([['RENT'], ['INSTALLMENT'], ['COFFEE']][i], '#f6f1e7', '#c0392b', 1.25, 0.8, bx, 1.95, -2.45); }
// big reversal arrow (turning point)
const arrowG = new THREE.Group(); arrowG.position.set(10.4, 2.6, -3.1); world.add(arrowG);
add(box(2.6, 0.55, 0.18), toon({ color: '#f2b733' }), 0, 0, 0, arrowG);
add(new THREE.ConeGeometry(0.62, 1.1, 4), toon({ color: '#e07b2e' }), 1.8, 0, 0, arrowG).rotation.z = -Math.PI / 2;
// falling coins (3D, deterministic)
const coinGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.04, 18);
const coinMat = toon({ color: '#f2c14e' });
const coins = [];
{ const r = P.rng(55); for (let i = 0; i < 42; i++) { const c = add(coinGeo, coinMat, 0, -10, 0, world, { cast: false });
  c.userData = { x: -21 + r() * 7, z: -3.1 + r() * 1.9, ph: r(), sp: 0.55 + r() * 0.5 }; coins.push(c); } }
// confetti planes
const confetti = [];
{ const r = P.rng(77), cols = ['#d9433a', '#f2b733', '#3f8f6f', '#4f7fb8', '#b84a6e'];
  for (let i = 0; i < 36; i++) { const c = add(new THREE.PlaneGeometry(0.16, 0.24), new THREE.MeshToonMaterial({ gradientMap: grad, color: cols[i % 5], side: THREE.DoubleSide }), 0, -10, 0, world, { cast: false });
    c.userData = { x: 18 + r() * 8, z: -2.5 + r() * 3, ph: r(), sp: 0.35 + r() * 0.4 }; confetti.push(c); } }
// clouds (painted billboards, no fog/ink)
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
  graphBars.forEach((b, i) => { const h = 0.35 + i * 0.5; b.scale.y = Math.max(0.02, h * Math.min(1, Math.max(0, S.graph * 1.6 - i * 0.16))); });
  for (const k in calPages) calPages[k].visible = S.cal === k;
  calG.rotation.y = Math.sin(f * 0.05) * 0.04;
  walletFlap.rotation.x = -1.15 * S.wallet;
  wallet.position.y = 0.5 + Math.sin(f * 0.09) * 0.03;
  priceFlip.rotation.x = Math.PI * S.price;
  motor.position.y = Math.abs(Math.sin(f * 0.22)) * 0.03 * S.motorBounce;
  motorPaint.color.set(S.motorNew ? '#e0442e' : '#8a9099');
  const ps = 0.5 + S.piggy * 0.38; piggy.scale.setScalar(ps);
  piggy.position.y = Math.abs(Math.sin(f * 0.16)) * 0.05 * S.piggyHappy;
  stack.scale.y = Math.max(0.05, S.stack);
  arrowG.rotation.z = Math.PI * S.arrow; arrowG.visible = f >= 1100 && f < 1450;
  arrowG.position.y = 2.6 + Math.sin(f * 0.11) * 0.08;
  for (const c of coins) { const t = (f / 30 * c.userData.sp + c.userData.ph) % 1;
    c.visible = S.coinRain > 0.02; c.position.set(c.userData.x + Math.sin(t * 9 + c.userData.ph * 20) * 0.2, 5.6 - t * 5.3, c.userData.z);
    c.rotation.set(t * 7, t * 5, 0); c.scale.setScalar(S.coinRain); }
  for (const c of confetti) { const t = (f / 30 * c.userData.sp + c.userData.ph) % 1;
    c.visible = S.confetti > 0.02; c.position.set(c.userData.x + Math.sin(t * 12 + c.userData.ph * 30) * 0.35, 5.2 - t * 5, c.userData.z);
    c.rotation.set(t * 9, t * 7, t * 5); }
  for (const l of lampHeads) l.material = S.lamps ? glassLit : whiteM;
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
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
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
  inkU.px.value = 2.5; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
