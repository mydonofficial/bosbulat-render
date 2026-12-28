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
const desk = (cx, cz, w = 3.0) => {
  const g = new THREE.Group(); g.position.set(cx, 0, cz); world.add(g);
  add(box(w, 0.2, 1.15), toon({ color: '#6e4a2f' }), 0, 0.95, 0, g);
  add(box(w + 0.1, 0.09, 1.25), darkM, 0, 0.875, 0, g, { cast: false });
  for (const dx of [-w / 2 + 0.18, w / 2 - 0.18]) for (const dz of [-0.42, 0.42]) add(box(0.2, 0.9, 0.2), M.door, dx, 0.45, dz, g);
  return g;
};
const chair = (cx, cz) => {
  add(box(0.66, 0.12, 0.62), toon({ color: '#4a3524' }), cx, 0.52, cz, world);
  add(box(0.66, 0.95, 0.12), toon({ color: '#4a3524' }), cx, 1.02, cz - 0.28, world);
  for (const dx of [-0.26, 0.26]) add(box(0.1, 0.52, 0.1), M.door, cx + dx, 0.26, cz + 0.18, world);
};
const laptop = (x, y, z, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; world.add(g);
  add(box(0.72, 0.06, 0.5), steelD, 0, 0.03, 0, g, { cast: false });
  const scr = add(box(0.72, 0.52, 0.06), darkM, 0, 0.3, -0.24, g, { cast: false }); scr.rotation.x = -0.18;
  const face = add(box(0.6, 0.4, 0.03), glassLit, 0, 0.31, -0.20, g, { cast: false }); face.rotation.x = -0.18;
  return g;
};
const plant = (x, z, s = 1) => {
  add(new THREE.CylinderGeometry(0.3 * s, 0.24 * s, 0.55 * s, 12), rustM, x, 0.28 * s, z, world);
  const c = add(new THREE.SphereGeometry(0.5 * s, 14, 10), toon({ color: '#4e9a3d' }), x, 1.05 * s, z, world); c.scale.y = 1.25;
};
// ---- old office x=-21 ----
sign(['NORTHWIND OFFICE'], '#2b2f3d', '#ffd94d', 3.1, 0.7, -21, 3.7, -4.55);
const firedSign = sign(['FIRED ON FRIDAY?'], '#b8282b', '#ffffff', 3.0, 0.85, -21, 2.82, -4.55);
const sixSign = sign(['6 YEARS'], '#f6f1e7', '#2b2f3d', 1.7, 0.7, -23.2, 2.82, -4.55);
const creditSign = sign(['GREAT WORK...', 'BOSS?'], '#2b2f3d', '#ffffff', 1.9, 1.0, -19.85, 2.7, -4.55);
const fridaySign = sign(['FRIDAY 5 P.M.'], '#5a5f6e', '#ffffff', 2.6, 0.85, -21, 2.82, -4.55);
// wall clock showing 5
{ const ck = new THREE.Group(); ck.scale.setScalar(0.8); ck.position.set(-22.6, 3.15, -4.5); world.add(ck);
  add(new THREE.CylinderGeometry(0.52, 0.52, 0.1, 28), darkM, 0, 0, 0, ck, { cast: false }).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 28), whiteM, 0, 0, 0.01, ck, { cast: false }).rotation.x = Math.PI / 2;
  const h1 = add(box(0.07, 0.3, 0.05), darkM, 0.08, -0.08, 0.09, ck, { cast: false }); h1.rotation.z = -2.6;
  const h2 = add(box(0.05, 0.4, 0.05), redM, 0, 0.18, 0.09, ck, { cast: false });
}
// door right side of office
add(box(1.3, 2.7, 0.16), steelD, -19.25, 1.35, -4.55, world, { cast: false });
frameBars(-19.25, 1.35, 1.3, 2.7, -4.45, world, 0.14, '#232a31');
add(new THREE.SphereGeometry(0.09, 10, 8), goldM, -19.7, 1.3, -4.4, world, { cast: false });
sign(['EXIT'], '#2e7d5b', '#ffffff', 0.9, 0.42, -19.25, 2.9, -4.45);
// desks + printer + paper stacks + box of belongings
desk(-22.6, -3.3, 2.4); desk(-19.6, -3.3, 2.4);
laptop(-22.6, 1.05, -3.3, 0.2); laptop(-19.6, 1.05, -3.3, -0.15);
{ const g = new THREE.Group(); g.position.set(-21.1, 0, -3.35); world.add(g);
  add(box(0.95, 0.55, 0.75), whiteM, 0, 0.75, 0, g);
  add(box(1.0, 0.14, 0.8), steelD, 0, 1.08, 0, g, { cast: false });
  add(box(0.6, 0.45, 0.06), whiteM, 0, 1.3, -0.15, g, { cast: false });
  add(box(0.5, 0.35, 0.05), glassLit, 0, 0.72, 0.4, g, { cast: false });
  add(box(0.95, 0.5, 0.75), M.door, 0, 0.25, 0, g);
}
for (const px of [-23.5, -18.7]) for (let i = 0; i < 4; i++)
  add(box(0.62, 0.09, 0.46), whiteM, px, 1.1 + i * 0.1, -3.35, world, { cast: false }).rotation.y = i * 0.14;
// belongings box (in front of Sarah hook/friday, moves with her in friday via worldState)
const boxProp = new THREE.Group(); world.add(boxProp);
add(box(0.78, 0.55, 0.6), toon({ color: '#c49a68' }), 0, 0, 0, boxProp, { cast: false });
add(box(0.82, 0.1, 0.64), toon({ color: '#a87f52' }), 0, 0.3, 0, boxProp, { cast: false });
add(new THREE.CylinderGeometry(0.09, 0.07, 0.3, 10), rustM, -0.18, 0.45, 0, boxProp, { cast: false });
{ const c = add(new THREE.SphereGeometry(0.14, 12, 9), toon({ color: '#4e9a3d' }), -0.24, 0.66, 0, boxProp, { cast: false }); c.scale.y = 1.2; }
add(box(0.34, 0.42, 0.06), goldM, 0.2, 0.45, 0, boxProp, { cast: false }).rotation.z = 0.15;
plant(-24.3, -3.6); plant(-17.8, -1.8, 0.85);
// presentation chart (credit): board with rising bars, grows via worldState
const chartBoard = new THREE.Group(); world.add(chartBoard);
add(box(2.3, 1.9, 0.1), whiteM, -22.05, 2.25, -4.6, chartBoard, { cast: false });
frameBars(-22.05, 2.25, 2.3, 1.9, -4.5, chartBoard);
const chartBars = [];
for (let i = 0; i < 4; i++) {
  const b = add(box(0.38, 1, 0.12), i === 3 ? greenM : tealM, -22.85 + i * 0.52, 1.45, -4.48, world, { cast: false });
  b.geometry.translate(0, 0.5, 0); chartBars.push(b);
}
sign(['RESULTS'], '#2b2f3d', '#ffffff', 1.4, 0.45, -22.05, 3.0, -4.45, chartBoard);
// rain streaks on office window (friday): thin pale bars, static geometry, fade in
const rainGroup = new THREE.Group(); world.add(rainGroup);
for (let i = 0; i < 14; i++) {
  const x = -25.4 + (i % 7) * 0.32, y = 4.55 + Math.floor(i / 7) * 0.85;
  add(box(0.07, 0.55, 0.05), glassM, x, y, -4.48, rainGroup, { cast: false });
}
// ---- board / spreadsheet x=-7 ----
sign(['BUDGET REVIEW'], '#2b2f3d', '#ffd94d', 2.9, 0.65, -7, 4.0, -4.55);
add(box(3.7, 2.6, 0.1), whiteM, -7.45, 2.35, -4.6, world, { cast: false });
frameBars(-7.45, 2.35, 3.7, 2.6, -4.5);
sign(['SALARY'], '#5a5f6e', '#ffffff', 1.6, 0.55, -8.35, 3.3, -4.45);
sign(['SARAH  $72,000'], '#f6f1e7', '#2b2f3d', 2.6, 0.7, -7.45, 2.55, -4.45);
// red circle around salary row
{ const ring = add(new THREE.TorusGeometry(1.15, 0.07, 10, 40), redM, -7.45, 2.55, -4.38, world, { cast: false }); ring.scale.set(1.45, 0.55, 1); }
sign(['TOO EXPENSIVE?'], '#b8282b', '#ffffff', 2.5, 0.75, -7.45, 1.55, -4.45);
desk(-6.1, -2.45, 2.6); chair(-6.1, -3.4);
laptop(-5.45, 1.05, -2.5, Math.PI - 0.15);
for (let i = 0; i < 3; i++) add(box(0.6, 0.09, 0.45), whiteM, -5.15, 1.1 + i * 0.1, -2.6, world, { cast: false }).rotation.y = i * 0.12;
plant(-9.9, -3.6); plant(-4.3, -1.9, 0.85);
// ---- kitchen x=7 ----
sign(['SARAH\'S KITCHEN'], '#8a5a3a', '#ffffff', 3.0, 0.7, 7, 3.7, -4.55);
// cabinets + counter back
add(box(5.6, 1.05, 0.8), toon({ color: '#7a9a8a' }), 7, 0.55, -4.25, world, { cast: false });
add(box(5.7, 0.12, 0.9), whiteM, 7, 1.12, -4.25, world, { cast: false });
for (let i = 0; i < 4; i++) add(box(1.15, 0.8, 0.08), toon({ color: '#5f7f6e' }), 4.95 + i * 1.38, 0.55, -3.83, world, { cast: false });
// fridge, kettle, mugs
add(box(1.0, 2.5, 0.85), steelM, 10.15, 1.25, -4.1, world, { cast: false });
add(box(0.08, 0.7, 0.08), darkM, 9.72, 1.7, -3.65, world, { cast: false });
add(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 12), steelD, 5.3, 1.35, -4.25, world, { cast: false });
for (const mx of [8.3, 8.75]) add(new THREE.CylinderGeometry(0.11, 0.09, 0.2, 10), rustM, mx, 1.28, -4.2, world, { cast: false });
// kitchen table (open legs) + chair + laptop + mug
desk(6.4, -2.45, 2.9); chair(6.4, -3.4);
laptop(7.25, 1.05, -2.5, Math.PI - 0.1);
add(new THREE.CylinderGeometry(0.11, 0.09, 0.2, 10), goldM, 5.55, 1.15, -2.35, world, { cast: false });
// results list board (profile): rows appear with W.list
const listBoard = new THREE.Group(); world.add(listBoard);
add(box(2.3, 2.2, 0.1), whiteM, 8.55, 2.25, -4.6, listBoard, { cast: false });
frameBars(8.55, 2.25, 2.3, 2.2, -4.5, listBoard);
sign(['6 YEARS OF', 'RESULTS'], '#1f7a72', '#ffffff', 1.9, 0.85, 8.55, 3.0, -4.45, listBoard);
const listRows = [];
for (let i = 0; i < 4; i++) {
  const g = new THREE.Group(); g.position.set(8.55, 2.35 - i * 0.38, -4.45); world.add(g);
  add(box(0.3, 0.3, 0.08), greenM, -1.0, 0, 0, g, { cast: false });
  add(box(1.7, 0.16, 0.08), steelD, 0.12, 0, 0, g, { cast: false });
  listRows.push(g);
}
// company call cards (weekend): pop in sequence
const callCards = [];
[['COMPANY A', '#1f7a72'], ['COMPANY B', '#b85c38'], ['COMPANY C', '#7a5aa8']].forEach(([t, c], i) => {
  const s = sign([t, 'CALLING...'], c, '#ffffff', 1.9, 0.95, 5.35 + i * 0.2, 3.0 - i * 0.9, -3.9);
  callCards.push(s);
});
const weekendSign = sign(['SATURDAY: 3 CALLS'], '#2e7d5b', '#ffffff', 2.9, 0.8, 7, 2.82, -4.55);
const profileSign = sign(['THAT NIGHT...'], '#2b2f3d', '#ffd94d', 2.3, 0.8, 5.85, 2.82, -4.55);
plant(4.1, -1.9, 0.9);
// ---- new office x=21 ----
sign(['BRIGHTPATH STUDIO'], '#2e5c46', '#ffffff', 3.1, 0.7, 21, 3.7, -4.55);
const mondaySign = sign(['MONDAY'], '#f2b733', '#2e211d', 2.2, 0.85, 21, 2.82, -4.55);
const callbackSign = sign(['"WE NEED YOU BACK"'], '#5a5f6e', '#ffffff', 3.0, 0.85, 21, 2.82, -4.55);
const closerSign = sign(['BE READY'], '#2e7d5b', '#ffffff', 2.6, 0.95, 21, 2.85, -4.55);
desk(20.7, -2.45, 2.9); chair(20.7, -3.4);
laptop(21.55, 1.05, -2.5, Math.PI - 0.1);
// nameplate SARAH on desk
sign(['SARAH'], '#f2b733', '#2e211d', 0.95, 0.38, 19.85, 1.28, -2.05);
// checklist board (closer)
const checkBoard = new THREE.Group(); world.add(checkBoard);
add(box(2.4, 2.3, 0.1), whiteM, 23.1, 2.35, -4.6, checkBoard, { cast: false });
frameBars(23.1, 2.35, 2.4, 2.3, -4.5, checkBoard);
sign(['RESULTS ✓', 'PROFILE ✓', 'READY ✓'], '#f6f1e7', '#2e5c46', 2.1, 1.8, 23.1, 2.35, -4.45, checkBoard);
plant(18.1, -3.6); plant(24.2, -1.9, 0.9);
for (let i = 0; i < 3; i++) add(box(0.6, 0.09, 0.45), whiteM, 21.85, 1.1 + i * 0.1, -2.65, world, { cast: false }).rotation.y = i * 0.13;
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
  chartBoard.visible = S.shot === 'credit';
  listBoard.visible = S.shot === 'profile';
  checkBoard.visible = S.shot === 'closer';
  firedSign.visible = S.shot === 'hook';
  sixSign.visible = S.shot === 'sixyears';
  creditSign.visible = S.shot === 'credit';
  fridaySign.visible = S.shot === 'friday';
  rainGroup.visible = S.shot === 'friday';
  profileSign.visible = S.shot === 'profile';
  weekendSign.visible = S.shot === 'weekend';
  mondaySign.visible = S.shot === 'monday';
  callbackSign.visible = S.shot === 'callback';
  closerSign.visible = S.shot === 'closer';
  // belongings box held in front of Sarah (hook static, friday follows her walk)
  boxProp.visible = S.shot === 'hook' || S.shot === 'friday';
  if (S.shot === 'hook') boxProp.position.set(-21.7, 0.72, -0.8); boxProp.scale.setScalar(0.72);
  if (S.shot === 'friday') { const p = Math.min(1, Math.max(0, (f - 661) / 82)); const e = p * p * p * (p * (p * 6 - 15) + 10);
    boxProp.position.set(-21.9 + e * 2.6, 0.72 + Math.abs(Math.sin(f * 0.35)) * 0.03, -0.85); }
  // chart bars grow in credit
  chartBars.forEach((b, i) => { b.scale.y = 0.15 + S.chart * (0.35 + i * 0.28); b.visible = S.shot === 'credit'; });
  // results list rows appear in profile
  listRows.forEach((g, i) => { g.visible = S.shot === 'profile' && S.list > i / 4; });
  // call cards pop in weekend
  callCards.forEach((c, i) => { c.visible = S.shot === 'weekend' && S.calls > i / 3; });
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
