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

// ---------- world: cozy coffee shop at golden hour (original set) ----------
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
const glassLit = toon({ color: '#ffd9a0' }), whiteM = toon({ color: '#f6f1e7' });
const darkM = toon({ color: '#2e211d' }), woodM = toon({ color: '#7a5434' }), woodD = toon({ color: '#5a3a24' });
const tealM = toon({ color: '#2f6b63' }), creamM = toon({ color: '#efe3cc' }), redM = toon({ color: '#b85c38' });
// floor: warm planks + rug; back wall plaster; side hint walls
add(box(16, 0.12, 12), texM(P.planks(31), 6, 4, '#a87f52'), 0, -0.06, -0.5, world, { cast: false });
add(box(5.6, 0.05, 3.4), toon({ color: '#8a4a3a' }), 0.2, 0.025, -0.9, world, { cast: false });
add(box(5.2, 0.06, 3.0), toon({ color: '#a85f47' }), 0.2, 0.03, -0.9, world, { cast: false });
add(box(16, 8, 0.4), texM(P.plaster(43, 24), 5, 2, '#e9dfc9'), 0, 4, -5.1, world, { cast: false });
add(box(16, 0.4, 0.5), woodD, 0, 0.2, -4.85, world, { cast: false });
add(box(16, 0.35, 0.5), woodD, 0, 6.6, -4.85, world, { cast: false });
// sun patch on floor (warm light pool Emma walks into) + cool shade left
const patch = add(box(3.6, 0.03, 3.2), new THREE.MeshBasicMaterial({ color: '#ffbe78', transparent: true, opacity: 0.34, depthWrite: false }), 1.7, 0.045, -0.7, world, { cast: false });
patch.rotation.y = -0.28; patch.userData.ndSkip = true; patch.renderOrder = 1;
const shade = add(box(3.4, 0.03, 3.6), new THREE.MeshBasicMaterial({ color: '#3a4a6e', transparent: true, opacity: 0.26, depthWrite: false }), -2.5, 0.04, -0.8, world, { cast: false });
shade.userData.ndSkip = true; shade.renderOrder = 1;
// big window right (golden light source, explicit uniform frame 0.18)
{ const FW = 2.9, FH = 3.1, FT = 0.18, cx = 3.35, cy = 3.6, FZ = -4.78;
  add(box(FW, FH, 0.08), darkM, cx, cy, -4.92, world, { cast: false });
  add(box(FW - 2 * FT, FH - 2 * FT, 0.08), glassLit, cx, cy, -4.85, world, { cast: false });
  add(box(FW, FT, 0.22), darkM, cx, cy + FH / 2 - FT / 2, FZ, world, { cast: false });
  add(box(FW, FT, 0.22), darkM, cx, cy - FH / 2 + FT / 2, FZ, world, { cast: false });
  add(box(FT, FH - 2 * FT, 0.22), darkM, cx - FW / 2 + FT / 2, cy, FZ, world, { cast: false });
  add(box(FT, FH - 2 * FT, 0.22), darkM, cx + FW / 2 - FT / 2, cy, FZ, world, { cast: false });
  add(box(FT, FH - 2 * FT, 0.22), darkM, cx, cy, FZ, world, { cast: false });
  add(box(FW - 2 * FT, FT, 0.22), darkM, cx, cy + 0.5, FZ, world, { cast: false });
  add(box(FW + 0.3, 0.16, 0.4), whiteM, cx, cy - FH / 2 - 0.1, -4.7, world, { cast: false });
  // distant rooftops silhouette in window
  add(box(1.1, 0.7, 0.05), toon({ color: '#8a6a8e' }), cx - 0.7, cy - 1.0, -4.8, world, { cast: false });
  add(box(0.9, 0.55, 0.05), toon({ color: '#7a5a82' }), cx + 0.75, cy - 1.08, -4.8, world, { cast: false });
}
// menu board + sign (original text)
sign(['MAPLE & MOON', 'COFFEE'], '#2f3a44', '#ffd9a0', 2.5, 1.05, -1.65, 4.8, -4.82);
sign(['FRESH', 'PASTRIES'], '#f6f1e7', '#8a4a2a', 1.5, 1.0, -3.9, 3.35, -4.82);
// shelves with cups/jars left-centre (instanced-ish rows, varied colours)
const cupCols = ['#c95f3d', '#2f6b63', '#d9a03c', '#31556e', '#efe3cc', '#b85c38'];
for (let r = 0; r < 3; r++) {
  const sy = 2.55 + r * 0.72;
  add(box(3.4, 0.1, 0.42), woodM, -1.7, sy, -4.55, world, { cast: false });
  for (let i = 0; i < 9; i++) {
    const cx = -3.15 + i * 0.36, col = cupCols[(i + r * 2) % cupCols.length];
    if ((i + r) % 3 === 2) { add(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 10), toon({ color: col }), cx, sy + 0.22, -4.55, world, { cast: false });
      add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10), darkM, cx, sy + 0.42, -4.55, world, { cast: false }); }
    else add(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 10), toon({ color: col }), cx, sy + 0.15, -4.55, world, { cast: false });
  }
}
// counter (solid front) with pastry case, espresso machine, stools in front
{ const g = new THREE.Group(); g.position.set(-1.7, 0, -3.7); world.add(g);
  add(box(4.2, 1.05, 0.95), tealM, 0, 0.53, 0, g);
  add(box(4.35, 0.14, 1.1), woodM, 0, 1.12, 0, g);
  for (let i = 0; i < 6; i++) add(box(0.08, 0.85, 0.06), darkM, -1.75 + i * 0.7, 0.53, 0.5, g, { cast: false });
  // pastry case glass + croissants (torus arcs)
  add(box(1.5, 0.55, 0.7), toon({ color: '#bfe0e8' }), -1.15, 1.47, 0, g, { cast: false });
  frameBars(-1.15, 1.47, 1.5, 0.55, 0.37, g, 0.09, '#2e211d');
  for (let i = 0; i < 4; i++) { const cr = add(new THREE.TorusGeometry(0.13, 0.07, 8, 14, Math.PI), toon({ color: '#d9a03c' }), -1.65 + i * 0.34, 1.32, 0.1, g, { cast: false }); }
  // espresso machine
  add(box(1.0, 0.75, 0.8), toon({ color: '#8a929c' }), 1.25, 1.56, -0.05, g);
  add(box(1.05, 0.12, 0.85), darkM, 1.25, 1.98, -0.05, g, { cast: false });
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 10), darkM, 1.05, 1.35, 0.42, g, { cast: false });
  add(new THREE.CylinderGeometry(0.11, 0.09, 0.18, 10), whiteM, 1.05, 1.28, 0.42, g, { cast: false });
  add(new THREE.SphereGeometry(0.07, 10, 8), redM, 1.55, 1.8, 0.36, g, { cast: false });
}
const stool = (x, z, col = '#c95f3d') => {
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 16), toon({ color: col }), x, 0.78, z, world);
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.72, 8), darkM, x, 0.38, z, world);
  add(new THREE.CylinderGeometry(0.28, 0.3, 0.07, 16), darkM, x, 0.04, z, world, { cast: false });
};
stool(-2.9, -2.75); stool(-1.7, -2.75, '#2f6b63'); stool(-0.5, -2.75, '#d9a03c');
// open-leg table centre-right (Emma sits here; legs visible under) + chair + cup + plant
{ const g = new THREE.Group(); g.position.set(1.15, 0, -1.75); world.add(g);
  add(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 24), woodM, 0, 0.98, 0, g);
  add(new THREE.CylinderGeometry(0.88, 0.88, 0.05, 24), darkM, 0, 0.91, 0, g, { cast: false });
  for (const a of [0.6, 2.5, 4.4]) add(box(0.14, 0.92, 0.14), woodD, Math.cos(a) * 0.58, 0.46, Math.sin(a) * 0.58, g);
  add(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 12), whiteM, 0.35, 1.13, 0.15, g, { cast: false });
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 14), creamM, 0.35, 1.05, 0.15, g, { cast: false });
  add(new THREE.CylinderGeometry(0.13, 0.1, 0.22, 10), redM, -0.58, 1.14, -0.15, g, { cast: false });
  const lv = add(new THREE.SphereGeometry(0.17, 12, 10), toon({ color: '#4e9a3d' }), -0.58, 1.38, -0.15, g, { cast: false }); lv.scale.y = 1.2;
}
// chair behind sit table (offset back so seated legs read under table)
add(box(0.68, 0.12, 0.64), woodM, 1.15, 0.54, -2.95, world);
add(box(0.68, 1.0, 0.12), woodM, 1.15, 1.05, -3.25, world);
for (const dx of [-0.27, 0.27]) add(box(0.1, 0.54, 0.1), woodD, 1.15 + dx, 0.27, -2.78, world);
// second small table left-mid (occlusion layer Emma passes behind)
{ const g = new THREE.Group(); g.position.set(-2.6, 0, -0.35); world.add(g);
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.09, 20), woodM, 0, 0.92, 0, g);
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.88, 8), darkM, 0, 0.45, 0, g);
  add(new THREE.CylinderGeometry(0.3, 0.32, 0.06, 16), darkM, 0, 0.03, 0, g, { cast: false });
  add(new THREE.CylinderGeometry(0.11, 0.09, 0.18, 10), toon({ color: '#31556e' }), 0.2, 1.05, 0.1, g, { cast: false });
}
stool(-3.45, -0.35, '#31556e'); stool(-1.78, -0.3, '#c95f3d');
// foreground framing: big plant left edge + hanging lamp right (depth layers, out of subtitle zone)
add(new THREE.CylinderGeometry(0.42, 0.34, 0.8, 14), redM, -3.3, 0.4, 1.6, world);
{ const c = add(new THREE.SphereGeometry(0.85, 14, 10), toon({ color: '#3f7a34' }), -3.3, 1.75, 1.6, world); c.scale.y = 1.35;
  const c2 = add(new THREE.SphereGeometry(0.55, 12, 10), toon({ color: '#4e9a3d' }), -2.75, 1.25, 1.5, world); }
const lampGlow = [];
for (const [lx, lz] of [[-1.7, -2.6], [1.15, -1.75], [3.1, -2.9]]) {
  add(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6), darkM, lx, 5.6, lz, world, { cast: false });
  add(new THREE.ConeGeometry(0.46, 0.44, 16), tealM, lx, 4.68, lz, world, { cast: false });
  const bulb = add(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), lx, 4.45, lz, world, { cast: false });
  bulb.userData.ndSkip = true;
  const pl = new THREE.PointLight('#ffb46c', 14, 9, 1.8); pl.position.set(lx, 4.35, lz); scene.add(pl); lampGlow.push(pl);
}
// string lights across top (focal accent, static = no flicker)
for (let i = 0; i < 13; i++) {
  const x = -3.6 + i * 0.6, y = 5.95 - Math.sin(i / 12 * Math.PI) * 0.35;
  const b = add(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffd9a0' : '#ffb46c' }), x, y, -3.4, world, { cast: false });
  b.userData.ndSkip = true;
}
// bookshelf right edge + framed pictures (explicit frames)
for (let r = 0; r < 3; r++) {
  add(box(1.5, 0.09, 0.36), woodM, 4.35, 1.5 + r * 0.85, -4.6, world, { cast: false });
  for (let i = 0; i < 7; i++) add(box(0.15, 0.52 + (i % 3) * 0.07, 0.26), toon({ color: cupCols[(i + r) % 6] }), 3.78 + i * 0.19, 1.82 + r * 0.85, -4.6, world, { cast: false });
}
for (const [px, py, col] of [[-4.15, 4.9, '#d9a03c'], [0.55, 5.15, '#2f6b63']]) {
  add(box(0.95, 1.2, 0.08), darkM, px, py, -4.88, world, { cast: false });
  add(box(0.78, 1.03, 0.08), toon({ color: col }), px, py, -4.82, world, { cast: false });
  add(new THREE.SphereGeometry(0.22, 12, 10), creamM, px, py + 0.18, -4.76, world, { cast: false });
}
function worldState(S, f) { /* static set; motion is Emma + shadow + tint */ }

// ---------- cards ----------
const CW = 1200, CH = 2000, CM = 2.25; // canvas px, card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('18,10,8', 0.85));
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
    if (a.blob !== false && a.y < DECK + 0.5) { c.blob.visible = true; c.blob.position.set(a.x - 0.22 * s, (a.ground ?? DECK) + 0.055, a.z + 0.06); c.blob.scale.set(1.9 * s, 0.85 * s, 1); c.blob.rotation.z = 0.32; }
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
