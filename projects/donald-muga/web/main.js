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

// ---------- world: Donald / MU sets (original, zones along x; MU identity = RED) ----------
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
const frameBars = (cx, cy, w, h, z, parent = world, t = 0.16, col = '#2f3a44') => {
  const m = toon({ color: col });
  add(box(w + 2 * t, t, 0.14), m, cx, cy + h / 2 + t / 2, z, parent, { cast: false });
  add(box(w + 2 * t, t, 0.14), m, cx, cy - h / 2 - t / 2, z, parent, { cast: false });
  add(box(t, h, 0.14), m, cx - w / 2 - t / 2, cy, z, parent, { cast: false });
  add(box(t, h, 0.14), m, cx + w / 2 + t / 2, cy, z, parent, { cast: false });
};
const glassLit = toon({ color: '#ffe9a8' }), whiteM = toon({ color: '#f6f1e7' });
const redM = toon({ color: '#c1272d' }), redDark = toon({ color: '#8e1b20' }), goldM = toon({ color: '#e8a81c' });
const navyM = toon({ color: '#16305e' }), darkM = toon({ color: '#232a31' });
// scoreboard: FULL TIME / DONALD'S CLUB / MU (red accent) 0 / BOTTOM CLUB n — text huge, never covered
const scoreTex = (bot, top) => {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 600; const g = c.getContext('2d');
  g.fillStyle = '#0b1526'; g.fillRect(0, 0, 1280, 600);
  g.strokeStyle = '#f2c230'; g.lineWidth = 20; g.strokeRect(12, 12, 1256, 576);
  g.textAlign = 'center'; g.fillStyle = '#f2c230'; g.font = '900 62px Arial';
  g.fillText(top, 640, 88);
  g.textAlign = 'left'; g.font = '900 52px Arial'; g.fillText("DONALD'S CLUB", 70, 168);
  g.fillStyle = '#c1272d'; g.fillRect(52, 196, 26, 168); // red MU accent bar
  g.fillStyle = '#ffffff'; g.font = '900 215px Arial'; g.fillText('MU', 105, 372);
  g.textAlign = 'right'; g.fillText('0', 1210, 372);
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(70, 408, 1140, 7);
  g.textAlign = 'left'; g.fillStyle = '#b9cbe4'; g.font = '900 104px Arial'; g.fillText('BOTTOM CLUB', 70, 540);
  g.textAlign = 'right'; g.fillText(String(bot), 1210, 540);
  const t = P.tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
};
const scoreboard = (bot, top, x, y, z, w = 4.7) => {
  const h = w * 600 / 1280;
  const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ gradientMap: grad, map: scoreTex(bot, top), side: THREE.DoubleSide }), x, y, z, world, { cast: false });
  add(box(w + 0.18, h + 0.18, 0.09), toon({ color: '#2e211d' }), 0, 0, -0.055, m, { cast: false });
  return m;
};
// floors + backdrops per zone
add(box(58, 0.12, 12), texM(P.planks(31), 16, 3, '#b89878'), 0, -0.06, -0.5, world, { cast: false });
const backdrop = (x, col, w = 7.4) => add(box(w, 8.2, 0.4), toon({ color: col }), x, 4.1, -5.0, world, { cast: false });
const carpet = (x, col, w = 7.4) => add(box(w, 0.05, 8.2), toon({ color: col }), x, 0.01, -0.7, world, { cast: false });
const windowsRow = (x, col = '#4a3524') => {
  for (const dx of [-2.4, 0, 2.4]) {
    const FW = 1.7, FH = 1.9, FT = 0.18;
    add(box(FW, FH, 0.08), toon({ color: col }), x + dx, 5.9, -4.78, world, { cast: false });
    add(box(FW - 2 * FT, FH - 2 * FT, 0.08), glassLit, x + dx, 5.9, -4.70, world, { cast: false });
    frameBars(x + dx, 5.9, FW - 2 * FT, FH - 2 * FT, -4.62, world, FT, col);
  }
};
const trophy = (x, y, z, s = 1) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); world.add(g);
  add(new THREE.CylinderGeometry(0.30, 0.16, 0.42, 14), goldM, 0, 0.42, 0, g, { cast: false });
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8), goldM, 0, 0.12, 0, g, { cast: false });
  add(box(0.42, 0.09, 0.42), darkM, 0, 0.02, 0, g, { cast: false });
  for (const sd of [-1, 1]) { const hnd = add(new THREE.TorusGeometry(0.17, 0.045, 8, 14, Math.PI), goldM, sd * 0.32, 0.45, 0, g, { cast: false }); hnd.rotation.z = sd * Math.PI / 2; }
  return g;
};
const seatRow = (x, y, z, n, col, w = 0.52) => {
  for (let i = 0; i < n; i++) {
    const sx = x + (i - (n - 1) / 2) * (w + 0.08);
    add(box(w, 0.5, 0.12), toon({ color: col }), sx, y + 0.32, z - 0.18, world, { cast: false });
    add(box(w, 0.12, 0.45), toon({ color: col }), sx, y + 0.08, z, world, { cast: false });
  }
};
const floodlight = (x, z) => {
  add(new THREE.CylinderGeometry(0.09, 0.13, 5.6, 8), darkM, x, 2.8, z, world, { cast: false });
  add(box(1.15, 0.65, 0.16), darkM, x, 5.85, z, world, { cast: false });
  const lamps = [];
  for (let r = 0; r < 2; r++) for (let cI = 0; cI < 3; cI++)
    lamps.push(add(new THREE.SphereGeometry(0.13, 10, 8), toon({ color: '#fff3c8' }), x - 0.36 + cI * 0.36, 5.7 + r * 0.32, z + 0.12, world, { cast: false }));
  return lamps;
};
const micRow = (x) => { // press microphones, foreground silhouettes with red flags
  for (const [dx, tilt] of [[-1.35, 0.3], [-0.68, 0.14], [0.68, -0.14], [1.35, -0.3]]) {
    const g = new THREE.Group(); g.position.set(x + dx, -0.95, 1.7); g.rotation.z = tilt; world.add(g);
    add(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 8), darkM, 0, 0.35, 0, g, { cast: false });
    const head = add(new THREE.SphereGeometry(0.21, 12, 10), darkM, 0, 1.22, 0, g, { cast: false }); head.scale.y = 1.3;
    add(box(0.42, 0.26, 0.3), redM, 0, 0.92, 0, g, { cast: false });
  }
};
// ---- press zone x=-21 (scenes 1 + 6) ----
backdrop(-21, '#1f4a8a'); carpet(-21, '#8e1b20');
for (let i = 0; i < 5; i++) add(box(0.9, 8.2, 0.1), toon({ color: '#2a5aa8' }), -23.8 + i * 1.4, 4.1, -4.76, world, { cast: false });
scoreboard(16, 'FULL TIME', -21, 3.8, -4.55, 3.55);
micRow(-21);
// ---- trophy room x=-14 (scene 2): red MU banners, trophy shelves ----
backdrop(-14, '#e8dcc4'); carpet(-14, '#c1272d'); windowsRow(-14);
sign(['MU'], '#c1272d', '#ffffff', 1.8, 0.95, -14, 4.42, -4.55);
sign(['EST. GLORY'], '#8e1b20', '#ffd94d', 2.2, 0.58, -14, 3.76, -4.55);
for (const sx of [-15.55, -12.45]) {
  add(box(1.3, 3.1, 0.35), toon({ color: '#5a3a24' }), sx, 1.55, -4.55, world, { cast: false });
  for (let r = 0; r < 3; r++) {
    add(box(1.45, 0.1, 0.55), toon({ color: '#7a5434' }), sx, 0.75 + r * 1.0, -4.4, world, { cast: false });
    trophy(sx - 0.32, 0.8 + r * 1.0, -4.4, 0.8); trophy(sx + 0.32, 0.8 + r * 1.0, -4.4, 0.65);
  }
}
trophy(-14, 3.18, -4.35, 1.15);
add(box(2.1, 0.16, 0.9), toon({ color: '#7a5434' }), -13.55, 0.92, -2.7, world);
add(box(2.2, 0.08, 1.0), darkM, -13.55, 0.82, -2.7, world, { cast: false });
for (const dx of [-0.9, 0.9]) add(box(0.18, 0.85, 0.8), toon({ color: '#5a3a24' }), -13.55 + dx, 0.42, -2.7, world);
add(box(0.85, 0.05, 0.6), whiteM, -13.55, 1.03, -2.7, world, { cast: false }).rotation.y = 0.15;
sign(['SOLD!'], '#c1272d', '#ffffff', 1.2, 0.55, -12.55, 3.62, -4.5);
// ---- office x=-7 (scene 3): strategy board + BELIEVE poster ----
backdrop(-7, '#dfe8f2'); carpet(-7, '#5c6b7a'); windowsRow(-7, '#2f3a44');
add(box(3.0, 2.45, 0.12), whiteM, -7.35, 3.3, -4.62, world, { cast: false });
frameBars(-7.35, 3.3, 3.0, 2.45, -4.5, world, 0.16, '#2f3a44');
sign(['OLD SQUAD', 'NO MIDFIELD', 'INJURIES: 9'], '#f6f1e7', '#b8282b', 2.8, 2.15, -7.35, 3.3, -4.52, world, false);
const poster = sign(['BELIEVE'], '#c1272d', '#ffffff', 3.0, 2.35, -10.6, 3.3, -4.4);
add(box(1.7, 0.16, 0.9), toon({ color: '#7a5434' }), -6.05, 0.92, -2.9, world);
for (const dx of [-0.7, 0.7]) add(box(0.18, 0.85, 0.8), toon({ color: '#5a3a24' }), -6.05 + dx, 0.42, -2.9, world);
trophy(-5.55, 1.0, -2.9, 0.75);
// ---- spend zone x=0 (scene 4): giant screen, golden seats, MU IS BACK ----
backdrop(0, '#274a7a'); carpet(0, '#2e7d5b');
const screenSign = sign(['MU', 'IS BACK'], '#c1272d', '#ffffff', 3.3, 1.8, 0, 4.0, -4.55);
seatRow(0, 2.5, -4.35, 7, '#e8a81c'); seatRow(0, 1.95, -4.1, 7, '#d99a16');
sign(['GOLDEN SEATS'], '#f2b733', '#2e211d', 2.0, 0.55, 0, 3.18, -4.5);
floodlight(-1.95, -4.2); floodlight(1.95, -4.2);
// ---- match zone x=7 (scene 5): pitch, red stands, live scoreboards ----
backdrop(7, '#1d3a6e'); carpet(7, '#2e9a4c');
add(box(7.4, 0.06, 0.18), whiteM, 7, 0.03, -0.2, world, { cast: false });
seatRow(7, 2.55, -4.4, 8, '#c1272d'); seatRow(7, 2.0, -4.15, 8, '#a81f24');
const boards5 = [scoreboard(0, 'LIVE', 7, 3.88, -4.55, 3.55), scoreboard(4, 'LIVE', 7, 3.88, -4.55, 3.55),
                 scoreboard(9, 'LIVE', 7, 3.88, -4.55, 3.55), scoreboard(16, 'LIVE', 7, 3.88, -4.55, 3.55)];
const lamps5 = [...floodlight(5.15, -4.2), ...floodlight(8.85, -4.2)];
for (const gx of [5.55, 8.45]) { // goal frames, uniform white bars
  add(box(0.14, 1.7, 0.14), whiteM, gx, 0.85, -3.4, world, { cast: false });
  add(box(0.14, 1.7, 0.14), whiteM, gx + (gx < 7 ? 1.1 : -1.1), 0.85, -3.4, world, { cast: false });
  add(box(1.24, 0.14, 0.14), whiteM, gx + (gx < 7 ? 0.55 : -0.55), 1.72, -3.4, world, { cast: false });
}
// ---- hat stall x=14 (scene 7): red MUGA stall outside stadium ----
backdrop(14, '#b8cfe4'); carpet(14, '#8a9099');
add(box(6.6, 4.4, 0.35), toon({ color: '#d8c4a4' }), 14, 2.2, -4.75, world, { cast: false });
sign(['MU STADIUM'], '#c1272d', '#ffffff', 3.1, 0.82, 14, 4.2, -4.5);
add(box(1.3, 2.6, 0.16), darkM, 14, 1.3, -4.52, world, { cast: false });
frameBars(14, 1.3, 1.3, 2.6, -4.42, world, 0.14, '#4a3524');
{ // stall with solid front panel, red/white canopy, MUGA hats row
  const g = new THREE.Group(); g.position.set(14.45, 0, -2.5); world.add(g);
  add(box(2.7, 1.05, 0.95), toon({ color: '#7a5434' }), 0, 0.52, 0, g);
  add(box(2.85, 0.12, 1.1), redDark, 0, 1.1, 0, g, { cast: false });
  for (const dx of [-1.3, 1.3]) add(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8), darkM, dx, 1.85, 0.35, g, { cast: false });
  for (let i = 0; i < 6; i++) add(box(0.52, 0.09, 1.35), i % 2 ? whiteM : redM, -1.3 + i * 0.52, 2.62, 0.1, g, { cast: false }).rotation.x = 0.18;
  for (let i = 0; i < 5; i++) {
    const hx = -1.05 + i * 0.53;
    const cap = add(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), redM, hx, 1.17, 0.12, g, { cast: false });
    add(new THREE.CylinderGeometry(0.27, 0.27, 0.045, 14), redDark, hx, 1.17, 0.2, g, { cast: false });
  }
}
sign(['MUGA HATS'], '#c1272d', '#ffffff', 1.9, 0.64, 14.45, 3.3, -2.1);
// ---- empty stadium x=21 (scene 8) ----
backdrop(21, '#9ab0c4'); carpet(21, '#7a8a72');
add(box(6.6, 4.4, 0.35), toon({ color: '#c4b49a' }), 21, 2.2, -4.75, world, { cast: false });
sign(['MU STADIUM'], '#8e1b20', '#ffffff', 3.1, 0.82, 21, 4.2, -4.5);
seatRow(21, 2.55, -4.4, 8, '#a81f24'); seatRow(21, 2.0, -4.15, 8, '#8e1b20');
const board8 = sign(['OLD SQUAD', 'NO MIDFIELD', 'INJURIES: 9'], '#f6f1e7', '#b8282b', 1.9, 1.35, 18.2, 2.6, -3.2);
floodlight(18.6, -4.2); floodlight(23.4, -4.2);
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
  poster.visible = S.shot === 's3'; poster.position.x = -10.6 + S.poster * 3.25;              // slides in, covers strategy board at -7.6
  poster.rotation.z = (1 - S.poster) * 0.06;
  screenSign.visible = true;
  const sc = S.shot === 's5' ? S.score : 16;
  boards5.forEach((b, i) => { b.visible = S.shot === 's5' && [0, 4, 9, 16][i] === sc; });
  const lampCol = S.shot === 's5' && S.dim > 0.5 ? '#8a8a7a' : '#fff3c8';
  for (const l of lamps5) l.material = toon({ color: lampCol });
  // strategy board blows in from left, settles flat at Donald's feet
  const bt = S.shot === 's8' ? S.boardT : 0;
  board8.visible = S.shot === 's8'; board8.position.set(18.2 + bt * 2.35, 2.6 - bt * 2.28 + Math.sin(bt * Math.PI) * 0.35, -3.2 + bt * 1.0);
  board8.rotation.set(-bt * 1.15, bt * 0.25, bt * 0.35);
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
