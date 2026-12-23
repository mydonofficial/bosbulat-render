import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const W = 1280, H = 720; // LANDSCAPE master render (upscale to 1920x1080 at encode)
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

// ---------- world: reusable landscape sets (centres match story SETX) ----------
// Anti-flicker: explicit uniform frame geometry everywhere (0.18 window/board
// bars, front faces flush, panes recessed), no coplanar surfaces (every slab
// top offset >=0.03 from neighbours), thick dashes/posts, DOF off in story.js.
const DECK = 0;
const world = new THREE.Group(); scene.add(world);
const signTex = (lines, bg, fg, pw = 2, ph = 1) => {
  const w = 1024, h = Math.max(160, Math.round(1024 * ph / pw));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, i) => { let fs = h / (n + 0.95); g.font = `900 ${fs}px Arial, sans-serif`; while (g.measureText(t).width > w * 0.88 && fs > 20) { fs *= 0.94; g.font = `900 ${fs}px Arial, sans-serif`; } g.fillText(t, w / 2, h * (i + 0.5) / n); });
  const t = P.tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
};
const sign = (lines, bg, fg, w, h, x, y, z, parent = world, framePad = 0.18) => {
  const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ gradientMap: grad, map: signTex(lines, bg, fg, w, h), side: THREE.DoubleSide }), x, y, z, parent, { cast: false });
  add(box(w + framePad, h + framePad, 0.09), toon({ color: '#2e211d' }), 0, 0, -0.055, m, { cast: false }); // uniform dark border, child of sign
  return m;
};
const frameBars = (cx, cy, w, h, z, parent = world, t = 0.18, col = '#232a31') => {
  const m = toon({ color: col });
  add(box(w + 2 * t, t, 0.22), m, cx, cy + h / 2 + t / 2, z, parent, { cast: false });
  add(box(w + 2 * t, t, 0.22), m, cx, cy - h / 2 - t / 2, z, parent, { cast: false });
  add(box(t, h, 0.22), m, cx - w / 2 - t / 2, cy, z, parent, { cast: false });
  add(box(t, h, 0.22), m, cx + w / 2 + t / 2, cy, z, parent, { cast: false });
};
// explicit uniform window: 0.18 bars all sides + mullion, fronts flush, pane recessed, sill below
const windowAt = (x, y, w = 2.2, h = 2.4, pane = '#a8d4ee', z = -4.55) => {
  const fm = toon({ color: '#232a31' }), FT = 0.18;
  add(box(w, h, 0.08), fm, x, y, z - 0.13, world, { cast: false });
  add(box(w - 2 * FT, h - 2 * FT, 0.08), toon({ color: pane }), x, y, z - 0.05, world, { cast: false });
  add(box(w, FT, 0.22), fm, x, y + h / 2 - FT / 2, z, world, { cast: false });
  add(box(w, FT, 0.22), fm, x, y - h / 2 + FT / 2, z, world, { cast: false });
  add(box(FT, h - 2 * FT, 0.22), fm, x - w / 2 + FT / 2, y, z, world, { cast: false });
  add(box(FT, h - 2 * FT, 0.22), fm, x + w / 2 - FT / 2, y, z, world, { cast: false });
  add(box(FT, h - 2 * FT, 0.22), fm, x, y, z, world, { cast: false });
  add(box(w + 0.24, 0.16, 0.36), toon({ color: '#f6f1e7' }), x, y - h / 2 - 0.1, z + 0.04, world, { cast: false });
};
const glassLit = toon({ color: '#ffe9a8' }), whiteM = toon({ color: '#f6f1e7' });
const room = (cx, wall, floor, rug) => {
  add(box(17, 0.12, 11), toon({ color: floor }), cx, -0.06, -0.5, world, { cast: false });
  add(box(17, 7.6, 0.4), toon({ color: wall }), cx, 3.8, -4.95, world, { cast: false }); // plain interior wall (plaster tex read as stains)
  add(box(17, 0.34, 0.18), toon({ color: '#2e211d' }), cx, 0.17, -4.68, world, { cast: false }); // skirting
  add(box(17, 0.4, 0.5), toon({ color: '#2e211d' }), cx, 7.35, -4.8, world, { cast: false }); // cornice
  if (rug) add(box(8.5, 0.05, 3.4), toon({ color: rug }), cx, 0.028, -1.2, world, { cast: false });
};
const deskAt = (x, z, col = '#7a5434', w = 3.2) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  add(box(w, 0.2, 1.15), toon({ color: col }), 0, 0.98, 0, g);
  add(box(w + 0.12, 0.09, 1.27), toon({ color: '#232a31' }), 0, 0.9, 0, g, { cast: false }); // uniform edge slab
  for (const dx of [-w / 2 + 0.35, w / 2 - 0.35]) add(box(0.24, 0.9, 0.95), M.door, dx, 0.45, 0, g);
  return g;
};
const chairAt = (x, z, col) => {
  add(box(0.78, 0.16, 0.72), toon({ color: col }), x, 0.55, z, world);
  add(box(0.78, 1.0, 0.16), toon({ color: col }), x, 1.1, z - 0.34, world);
  add(box(0.9, 0.1, 0.84), toon({ color: '#232a31' }), x, 0.44, z, world, { cast: false });
  for (const [dx, dz] of [[-0.3, -0.26], [0.3, -0.26], [-0.3, 0.26], [0.3, 0.26]])
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.46, 8), toon({ color: '#2f3a44' }), x + dx, 0.23, z + dz, world);
};
const plantAt = (x, z, s = 1) => {
  add(new THREE.CylinderGeometry(0.34 * s, 0.26 * s, 0.55 * s, 12), toon({ color: '#c47a4a' }), x, 0.28 * s, z, world);
  const c = add(new THREE.SphereGeometry(0.62 * s, 14, 10), toon({ color: '#4e9a3d' }), x, 1.25 * s, z, world); c.scale.y = 1.25;
  add(new THREE.SphereGeometry(0.42 * s, 12, 8), toon({ color: '#67b34c' }), x + 0.45 * s, 0.95 * s, z + 0.08, world);
};
const lampAt = (x, z) => {
  add(new THREE.CylinderGeometry(0.07, 0.09, 1.7, 8), toon({ color: '#2f3a44' }), x, 0.85, z, world);
  add(new THREE.ConeGeometry(0.42, 0.5, 14), glassLit, x, 1.95, z, world, { cast: false });
  add(new THREE.CylinderGeometry(0.3, 0.34, 0.1, 12), toon({ color: '#2f3a44' }), x, 0.05, z, world, { cast: false });
};
// data boards as physical props (correct numbers, explicit frames)
const boards = {};
const stationSigns = []; // hidden while dynamic board text is up (no text collisions)
const dataBoard = (key, lines, bg, fg, x, y, w, h, z = -4.42) => {
  const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  add(box(w, h, 0.1), whiteM, 0, 0, -0.08, g, { cast: false });
  frameBars(0, 0, w, h, 0, g);
  sign(lines, bg, fg, w - 0.3, h - 0.3, 0, 0, 0.06, g, 0.1);
  boards[key] = g; return g;
};

// ===== HOOK split set (0): warm mansion left / cool office right =====
room(0, '#e8d8bc', '#8a6a4c', null);
add(box(8.5, 7.6, 0.22), toon({ color: '#cfe0ee' }), 4.25, 3.8, -4.72, world, { cast: false }); // cool half, proud of warm wall
add(box(0.42, 7.6, 0.5), toon({ color: '#2e211d' }), 0, 3.8, -4.55, world, { cast: false }); // divider
add(box(8.2, 0.05, 3.6), toon({ color: '#8e2f35' }), -4.1, 0.028, -1.2, world, { cast: false });
add(box(8.2, 0.05, 3.6), toon({ color: '#3e6a7a' }), 4.1, 0.028, -1.2, world, { cast: false });
windowAt(-4.4, 3.6, 2.4, 2.8, '#ffe0ae'); windowAt(4.6, 3.6, 2.4, 2.8, '#bfe0f2');
deskAt(-4.6, -3.1, '#5a3a24', 2.6); deskAt(4.4, -3.1, '#6a7a86', 2.6);
chairAt(-4.6, -3.95, '#7c2630'); chairAt(4.4, -3.95, '#3a4a5a');
const yearsSign = sign(['10 YEARS'], '#2b2f3d', '#ffe9a8', 2.7, 0.95, 0, 3.32, -4.12);
const hookBanner = sign(['REJECTED. THEN BEGGED FOR HELP.'], '#b8282b', '#ffffff', 7.6, 0.92, 0, 4.32, -4.12); // in front of divider front face (-4.3) // top banner: feet/subtitle zone stay clear

// ===== MANSION office (24, warm) =====
room(24, '#ecd9b8', '#8a6a4c', '#8e2f35');
windowAt(20.2, 3.7, 2.5, 3.0, '#ffe0ae'); windowAt(27.8, 3.7, 2.5, 3.0, '#ffe0ae');
for (const x of [18.2, 29.8]) { add(new THREE.CylinderGeometry(0.3, 0.34, 7.2, 14), toon({ color: '#f2e6cc' }), x, 3.6, -4.25, world);
  add(box(0.85, 0.3, 0.85), toon({ color: '#c9a86a' }), x, 7.0, -4.25, world, { cast: false }); }
deskAt(27.2, -3.2, '#5a3a24', 3.6); chairAt(27.2, -4.0, '#7c2630');
sign(['CARTER ESTATE'], '#5a3a24', '#ffe9a8', 3.2, 0.8, 24, 4.5, -4.55);
add(box(1.7, 1.9, 0.14), toon({ color: '#c9a86a' }), 24, 3.05, -4.62, world, { cast: false }); // landscape frame
add(box(1.42, 1.62, 0.1), toon({ color: '#7a9ab8' }), 24, 3.05, -4.52, world, { cast: false });
add(new THREE.SphereGeometry(0.24, 14, 10), glassLit, 23.62, 3.42, -4.44, world, { cast: false });
add(box(1.42, 0.5, 0.08), toon({ color: '#5c8a3c' }), 24, 2.5, -4.44, world, { cast: false });
lampAt(19.4, -3.4); plantAt(29.2, -3.5, 1.15);
add(new THREE.SphereGeometry(0.34, 14, 10), glassLit, 24, 5.0, -2.2, world, { cast: false }); // chandelier globe
add(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 6), toon({ color: '#2f3a44' }), 24, 6.0, -2.2, world, { cast: false });

// ===== APARTMENT (48) =====
room(48, '#dfe6da', '#a88a68', '#7a9a8a');
windowAt(45.2, 3.5, 2.2, 2.5, '#cfeaf7');
sign(['RENTED'], '#5a6a5e', '#ffffff', 1.9, 0.62, 51.6, 4.6, -4.55);
add(box(2.9, 0.75, 1.1), toon({ color: '#4a7a8a' }), 44.6, 0.42, -3.3, world); // sofa
add(box(2.9, 1.0, 0.3), toon({ color: '#3e6a7a' }), 44.6, 1.05, -3.85, world);
add(box(3.04, 0.1, 1.24), toon({ color: '#232a31' }), 44.6, 0.06, -3.3, world, { cast: false });
deskAt(51.4, -3.2, '#8a6a4c', 2.4); chairAt(51.4, -4.0, '#c47a4a');
plantAt(53.2, -3.6, 0.9); lampAt(42.9, -3.5);
dataBoard('salary', ['$3,600 / MONTH', 'SALARY'], '#ffffff', '#1f3355', 49.9, 2.9, 3.6, 2.0);
dataBoard('save', ['$950 RENT', 'SAVES $1,400/mo'], '#ffffff', '#2e7d5b', 49.9, 2.9, 3.9, 2.0);

// ===== STREET + old car (72) =====
add(box(17, 0.12, 6.4), texM(P.plaster(41, 30), 10, 2, '#cfd6cf'), 72, -0.06, -2.2, world, { cast: false }); // sidewalk top y=0
add(box(17, 0.1, 4.2), toon({ color: '#4a4a52' }), 72, -0.09, 3.1, world, { cast: false }); // road top -0.04
for (let x = 65; x <= 79; x += 2.6) add(box(1.5, 0.09, 0.38), toon({ color: '#f2d24b' }), x, 0.005, 3.1, world, { cast: false });
add(box(17, 0.26, 0.36), toon({ color: '#8a9099' }), 72, 0.02, 1.05, world, { cast: false }); // curb
{ const cols = ['#e9e2d2', '#f2d8b8', '#d8e4ee'];
  for (let i = 0; i < 3; i++) { const x = 66.4 + i * 5.6, hgt = 6.2 + (i % 2) * 1.2;
    add(box(5.3, hgt, 0.5), texM(P.plaster(43 + i, 18), 2, 2, cols[i]), x, hgt / 2, -5.1, world, { cast: false });
    add(box(5.6, 0.42, 0.72), toon({ color: '#0e7c86' }), x, hgt + 0.16, -5.1, world, { cast: false });
    for (let r = 0; r < 2; r++) for (const cx of [-1.35, 1.35]) windowAt(x + cx, 2.1 + r * 3.0, 1.5, 1.7, (i + r) % 2 ? '#ffe9a8' : '#a8d4ee', -4.72);
  } }
sign(['MAPLE STREET'], '#2e7d5b', '#ffffff', 2.8, 0.66, 67.2, 4.5, -4.6);
plantAt(65.8, -3.4, 1.3); plantAt(78.6, -3.4, 1.3);
for (const x of [68.6, 75.8]) { add(new THREE.CylinderGeometry(0.09, 0.11, 3.2, 10), toon({ color: '#2f3a44' }), x, 1.6, -2.6, world);
  add(new THREE.SphereGeometry(0.2, 12, 10), glassLit, x, 3.35, -2.6, world, { cast: false });
  add(new THREE.ConeGeometry(0.36, 0.32, 12), toon({ color: '#2456a6' }), x, 3.62, -2.6, world, { cast: false }); }
// old car (side view, faded teal, rust patch, explicit window frames)
{ const car = new THREE.Group(); car.position.set(74.6, 0, 0.1); world.add(car);
  const body = toon({ color: '#7aa8b4' });
  add(box(3.9, 0.78, 1.5), body, 0, 0.72, 0, car);
  add(box(4.02, 0.12, 1.6), toon({ color: '#232a31' }), 0, 0.36, 0, car, { cast: false });
  add(box(2.0, 0.72, 1.36), body, -0.15, 1.42, 0, car);
  add(box(1.72, 0.5, 0.1), toon({ color: '#bfe0f2' }), -0.15, 1.46, 0.7, car, { cast: false });
  add(box(0.16, 0.62, 0.14), toon({ color: '#232a31' }), -0.15, 1.44, 0.72, car, { cast: false });
  add(box(2.14, 0.14, 1.5), toon({ color: '#476a72' }), -0.15, 1.85, 0, car, { cast: false });
  add(box(0.7, 0.34, 0.06), toon({ color: '#b06a3a' }), 1.35, 0.62, 0.77, car, { cast: false }); // rust
  add(new THREE.SphereGeometry(0.15, 12, 10), glassLit, 1.98, 0.82, 0.45, car, { cast: false });
  for (const dx of [-1.3, 1.3]) { const w = add(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 20), toon({ color: '#222228' }), dx, 0.42, 0.68, car); w.rotation.x = Math.PI / 2;
    const hub = add(new THREE.CylinderGeometry(0.18, 0.18, 0.34, 14), toon({ color: '#c9ced6' }), dx, 0.42, 0.68, car, { cast: false }); hub.rotation.x = Math.PI / 2; }
}

// ===== DUPLEX exterior (96) =====
add(box(17, 0.12, 11), toon({ color: '#7aa64c' }), 96, -0.06, -0.5, world, { cast: false });
add(box(17, 0.1, 3.6), toon({ color: '#4a4a52' }), 96, -0.04, 3.4, world, { cast: false });
for (let x = 89; x <= 103; x += 2.6) add(box(1.5, 0.09, 0.38), toon({ color: '#f2d24b' }), x, 0.05, 3.4, world, { cast: false });
add(box(9.6, 4.6, 0.5), texM(P.plaster(47, 18), 4, 2, '#f2e2c8'), 96, 2.3, -4.9, world, { cast: false });
add(box(9.6, 1.7, 0.4), toon({ color: '#f2e2c8' }), 96, 5.35, -5.0, world, { cast: false }); // gable fill behind roof slopes
{ const r1 = add(box(5.6, 0.32, 1.1), toon({ color: '#8e3b32' }), 93.7, 5.35, -4.75, world, { cast: false }); r1.rotation.z = 0.42;
  const r2 = add(box(5.6, 0.32, 1.1), toon({ color: '#8e3b32' }), 98.3, 5.35, -4.75, world, { cast: false }); r2.rotation.z = -0.42; }
add(box(0.3, 4.6, 0.3), toon({ color: '#2e211d' }), 96, 2.3, -4.55, world, { cast: false }); // centre divide
for (const dx of [-2.4, 2.4]) {
  add(box(1.25, 2.5, 0.18), toon({ color: dx < 0 ? '#0e7c86' : '#b84a6e' }), 96 + dx, 1.25, -4.58, world, { cast: false });
  frameBars(96 + dx, 1.25, 1.25, 2.5, -4.44);
  add(new THREE.SphereGeometry(0.09, 10, 8), toon({ color: '#f2c14e' }), 96 + dx + 0.42, 1.25, -4.38, world, { cast: false });
  windowAt(96 + dx * 1.55, 3.5, 1.5, 1.5, '#ffe9a8', -4.55);
}
stationSigns.push(sign(['FIRST DUPLEX'], '#2e7d5b', '#ffffff', 3.4, 0.8, 96, 4.85, -4.48)); // hidden when dyn board present
plantAt(90.6, -3.2, 1.4); plantAt(101.6, -3.2, 1.4);
for (let x = 89.5; x <= 102.5; x += 1.3) if (Math.abs(x - 96) > 3.4) add(box(0.16, 0.95, 0.16), whiteM, x, 0.48, -1.9, world, { cast: false });
add(box(3.4, 0.14, 0.14), whiteM, 91.1, 0.82, -1.9, world, { cast: false }); // fence rails: sides only, centre gate open
add(box(3.4, 0.14, 0.14), whiteM, 100.9, 0.82, -1.9, world, { cast: false });

// ===== MICHAEL office (120, cool daylight) + hinged door =====
room(120, '#dce8f0', '#9ab0bc', '#3e6a7a');
windowAt(115.6, 3.6, 2.5, 2.9, '#cfeaf7'); windowAt(118.6, 3.6, 2.5, 2.9, '#cfeaf7');
stationSigns.push(sign(['HARBORLINE MANAGEMENT'], '#1f3355', '#ffffff', 4.6, 0.78, 117.8, 4.42, -4.3));
deskAt(120, -3.1, '#6a7a86', 3.8); chairAt(120, -4.0, '#3a4a5a');
chairAt(119.05, -4.0, '#3a4a5a'); chairAt(120.95, -4.0, '#3a4a5a'); // v2: chairs under BOTH seated slots (±0.95), not just centre
plantAt(114.9, -3.5, 1.05); lampAt(125.6, -3.5);
dataBoard('units', ['40 UNITS', 'MANAGED'], '#ffffff', '#0e7c86', 121.6, 3.4, 3.2, 1.9);
dataBoard('reserve', ['NO DEBT', 'CASH RESERVE'], '#ffffff', '#2e7d5b', 121.6, 2.95, 3.4, 1.95);
dataBoard('cond', ['SELL THE TOWER', 'PROTECT THE TEAM'], '#ffffff', '#b8282b', 122.0, 4.05, 4.2, 1.6);
// door: frame + hinged panel (opens with ease in doorKnock)
frameBars(124.1, 1.55, 1.3, 3.1, -4.5);
const doorPivot = new THREE.Group(); doorPivot.position.set(123.45, 0, -4.52); world.add(doorPivot);
add(box(1.3, 3.1, 0.16), toon({ color: '#0e7c86' }), 0.65, 1.55, 0, doorPivot, { cast: false });
add(box(0.9, 1.1, 0.08), toon({ color: '#cfeaf7' }), 0.65, 2.25, 0.1, doorPivot, { cast: false });
add(new THREE.SphereGeometry(0.1, 10, 8), toon({ color: '#f2c14e' }), 1.12, 1.5, 0.16, doorPivot, { cast: false });
// contract prop (slides across desk)
const contract = new THREE.Group(); world.add(contract);
add(box(1.15, 0.07, 0.82), whiteM, 0, 0, 0, contract, { cast: false });
add(box(1.2, 0.04, 0.87), toon({ color: '#232a31' }), 0, -0.045, 0, contract, { cast: false });
for (let i = 0; i < 3; i++) add(box(0.85, 0.03, 0.09), toon({ color: '#8a9099' }), 0, 0.05, -0.22 + i * 0.2, contract, { cast: false });
add(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 14), toon({ color: '#b8282b' }), 0.36, 0.06, 0.24, contract, { cast: false });

// ===== BOARDROOM (144) =====
room(144, '#e4e0d4', '#7a7264', '#4a4a6a');
windowAt(139.6, 3.7, 2.4, 2.9, '#cfeaf7'); windowAt(148.4, 3.7, 2.4, 2.9, '#cfeaf7');
stationSigns.push(sign(['CARTER PROPERTIES'], '#26262e', '#ffe9a8', 4.4, 0.8, 144, 4.62, -4.6));
{ const t = deskAt(144, -3.0, '#4a3a2c', 6.4); t.scale.z = 1.5; }
for (const dx of [-2.4, -1.6, -0.8, 0.8, 1.6, 2.4]) chairAt(144 + dx, -3.95, '#3a3f52'); // far side; v2: ±1.6 chairs under seated board slots
plantAt(138.8, -3.5, 1.1); plantAt(149.4, -3.5, 1.1);
dataBoard('debt', ['$80M EMPIRE', '$96M DEBT'], '#ffffff', '#b8282b', 144.4, 3.0, 4.0, 2.1);
dataBoard('storm', ['CREDIT FROZEN', '2,000 JOBS AT RISK'], '#2b2f3d', '#ffe9a8', 144, 3.9, 5.2, 1.9);
dataBoard('rescue', ['COMPANY SAVED', '2,000 JOBS KEPT'], '#ffffff', '#2e7d5b', 144, 4.0, 4.8, 1.85);
dataBoard('lessons', ['1 CASH FLOW IS THE MOVIE', '2 DEBT FALLS FASTER', '3 BORING SURVIVES STORMS'], '#ffffff', '#1f3355', 144, 3.35, 5.6, 2.7);

// ===== TOWER / property exterior (168) =====
add(box(17, 0.12, 11), toon({ color: '#9aa48e' }), 168, -0.06, -0.5, world, { cast: false });
add(box(17, 0.1, 3.4), toon({ color: '#4a4a52' }), 168, -0.03, 3.2, world, { cast: false });
add(box(5.6, 11.5, 0.7), texM(P.plaster(51, 22), 3, 5, '#c8d2dc'), 168, 5.75, -5.4, world, { cast: false });
add(box(6.0, 0.5, 0.9), toon({ color: '#26262e' }), 168, 11.6, -5.4, world, { cast: false });
for (let r = 0; r < 5; r++) for (const dx of [-1.7, 0, 1.7])
  windowAt(168 + dx, 2.0 + r * 2.05, 1.25, 1.5, (r + dx) % 2 ? '#ffe9a8' : '#a8d4ee', -4.95);
sign(['CARTER TOWER'], '#26262e', '#ffe9a8', 3.4, 0.7, 168, 0.62, -4.55); // base plaque: tower top is out of dialogue framing
for (const dx of [-6.4, 6.4]) { add(box(3.6, 5.2, 0.6), texM(P.plaster(53, 18), 2, 2, '#d8cbb2'), 168 + dx, 2.6, -5.2, world, { cast: false });
  windowAt(168 + dx, 3.4, 1.5, 1.6, '#cfeaf7', -4.8); windowAt(168 + dx, 1.5, 1.5, 1.4, '#ffe9a8', -4.8); }
plantAt(163.2, -3.0, 1.3); plantAt(172.9, -3.0, 1.3);
// crane (stalled prestige build)
add(new THREE.CylinderGeometry(0.13, 0.16, 8.6, 8), toon({ color: '#d98a2e' }), 173.6, 4.3, -4.2, world, { cast: false });
add(box(5.6, 0.24, 0.24), toon({ color: '#d98a2e' }), 171.2, 8.55, -4.2, world, { cast: false });
add(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), toon({ color: '#2f3a44' }), 169.2, 7.3, -4.2, world, { cast: false });
add(box(0.9, 0.6, 0.5), toon({ color: '#8a9099' }), 169.2, 5.85, -4.2, world, { cast: false });
dataBoard('empire', ['$80M EMPIRE'], '#26262e', '#ffe9a8', 168, 4.7, 4.4, 1.35, -4.55);
dataBoard('rates', ['RATES RISE', 'TOWER STALLED'], '#2b2f3d', '#ff9a8a', 168, 4.65, 4.8, 1.9, -4.55);


// ===== SCOREBOARD set (192): cream board, two columns, dynamic text =====
room(192, '#f2e8d2', '#a88a68', '#8e2f35');
add(box(9.2, 4.1, 0.12), whiteM, 192, 2.95, -4.62, world, { cast: false });
frameBars(192, 2.95, 9.2, 4.1, -4.5);
add(box(1.3, 1.9, 0.14), toon({ color: '#2e7d5b' }), 187.95, 2.35, -4.42, world, { cast: false }); // Michael column, beside dyn board
add(box(1.3, 2.7, 0.14), toon({ color: '#c98a2e' }), 196.05, 2.75, -4.42, world, { cast: false }); // Carter column
add(box(1.42, 0.16, 0.2), toon({ color: '#232a31' }), 187.95, 3.36, -4.42, world, { cast: false });
add(box(1.42, 0.16, 0.2), toon({ color: '#232a31' }), 196.05, 4.16, -4.42, world, { cast: false });
sign(['MICHAEL'], '#2e7d5b', '#ffffff', 1.7, 0.5, 187.95, 1.28, -4.35);
sign(['CARTER'], '#b8282b', '#ffffff', 1.7, 0.5, 196.05, 1.28, -4.35);

// ===== dynamic data board: exact board_text from scenes.json, per shot =====
const dynBoard = new THREE.Group(); world.add(dynBoard);
add(box(5.6, 1.35, 0.1), whiteM, 0, 0, -0.08, dynBoard, { cast: false });
frameBars(0, 0, 5.6, 1.35, 0, dynBoard);
const dynPlane = add(new THREE.PlaneGeometry(5.3, 1.08),
  new THREE.MeshToonMaterial({ gradientMap: grad, side: THREE.DoubleSide }), 0, 0, 0.06, dynBoard, { cast: false });
const texCache = new Map();
const boardLines = (text) => {
  let parts = text.split('|').map((t) => t.trim()).filter(Boolean);
  if (parts.length === 1 && text.length > 26 && text.includes('/'))
    parts = text.split('/').map((t) => t.trim()).filter(Boolean);
  const lines = [];
  for (const part of parts) {
    let line = '';
    for (const w of part.split(' ')) {
      if ((line + ' ' + w).trim().length > 24 && line) { lines.push(line); line = w; }
      else line = (line + ' ' + w).trim();
    }
    if (line) lines.push(line);
  }
  return lines.slice(0, 3);
};
const boardTex = (text, bg, fg, w, h) => {
  const key = bg + '|' + text;
  if (!texCache.has(key)) texCache.set(key, signTex(boardLines(text), bg, fg, w, h));
  return texCache.get(key);
};

// ===== ring box prop (repositioned per shot) =====
const ringBox = new THREE.Group(); world.add(ringBox);
add(box(0.52, 0.2, 0.52), toon({ color: '#7c2630' }), 0, 0.1, 0, ringBox, { cast: false });
add(box(0.56, 0.06, 0.56), toon({ color: '#f2c14e' }), 0, 0.02, 0, ringBox, { cast: false });
const ringTorus = add(new THREE.TorusGeometry(0.15, 0.045, 10, 22), toon({ color: '#f2c14e' }), 0, 0.36, 0, ringBox, { cast: false });
add(new THREE.OctahedronGeometry(0.1), toon({ color: '#bfe8ff' }), 0, 0.54, 0, ringBox, { cast: false });
const ringLid = new THREE.Group(); ringLid.position.set(0, 0.2, -0.26); ringBox.add(ringLid);
add(box(0.52, 0.34, 0.1), toon({ color: '#8e2f35' }), 0, 0.17, 0.05, ringLid, { cast: false });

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


// Per-set culling: only the current shot's set renders (8 sets share one scene).
// Assign each top-level world child to its nearest set centre by x; ring/contract
// are repositioned per shot and excluded. Boards/signs get setKey too, but their
// shot-specific visibility below runs after and overrides.
const SET_CENTRES = { hook: 0, mansion: 24, apt: 48, street: 72, duplex: 96, office: 120, board: 144, tower: 168, score: 192 };
for (const ch of world.children) {
  if (ch === ringBox || ch === contract || ch === dynBoard) continue;
  let best = null, bd = 1e9;
  for (const k in SET_CENTRES) { const d = Math.abs(ch.position.x - SET_CENTRES[k]); if (d < bd) { bd = d; best = k; } }
  if (bd <= 12) ch.userData.setKey = best;
}

const BOARD_SHOTS = {}; // fixed boards superseded by dynamic board (exact scenes.json text)
function worldState(S, f) {
  for (const ch of world.children) if (ch.userData.setKey) ch.visible = ch.userData.setKey === S.set;
  for (const k in boards) {
    boards[k].visible = (BOARD_SHOTS[k] || []).includes(S.id);
    if (boards[k].visible) { const s = 0.86 + 0.14 * Math.min(1, Math.max(0, S.boardPop)); boards[k].scale.setScalar(s); }
  }
  hookBanner.visible = S.set === 'hook' && !!S.board;
  if (hookBanner.visible) hookBanner.material.map = boardTex(S.board, '#b8282b', '#ffffff', 7.6, 0.92);
  yearsSign.visible = S.set === 'hook';
  dynBoard.visible = !!S.board && S.set !== 'hook';
  for (const sg of stationSigns) if (sg.userData.setKey === S.set) sg.visible = !S.board;
  if (dynBoard.visible) {
    const cx = SET_CENTRES[S.set], scoreSet = S.set === 'score';
    dynBoard.position.set(cx, scoreSet ? 3.3 : 4.02, scoreSet ? -4.3 : -4.32);
    const pop = 0.9 + 0.1 * Math.min(1, Math.max(0, S.boardPop));
    dynBoard.scale.setScalar((scoreSet ? 1.18 : 1) * pop);
    dynPlane.material.map = boardTex(S.board, '#ffffff', '#1f3355', 5.3, 1.08);
  }
  if (yearsSign.visible) yearsSign.scale.x = 0.25 + 0.75 * Math.abs(Math.cos((1 - S.yearsFlip) * Math.PI / 2)); // flip-in, settle
  ringBox.visible = S.ringBox > 0;
  if (ringBox.visible) {
    ringBox.position.set(S.ringX, S.ringY, -0.55); ringBox.scale.setScalar(0.7); // seated on Michael's raised hand, clear of face
    ringLid.rotation.x = 1.55 * (1 - Math.min(1, Math.max(0, S.ringLid))); // lid panel is vertical-open at rest; folds flat to close
    ringTorus.visible = S.ringLid > 0.25;
  }
  doorPivot.rotation.y = -1.55 * S.door;
  contract.visible = S.contract > 0 || S.handshake > 0;
  if (contract.visible) {
    contract.position.set(118.7 + S.contract * 2.5, 1.16, -2.85); contract.scale.setScalar(1.35);
    contract.rotation.y = -0.12 * S.contract + Math.sin(S.contract * Math.PI) * 0.05; // arc + settle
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
