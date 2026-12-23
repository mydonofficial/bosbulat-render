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

// ---------- world: office interior (original set for "anne-promotion") ----------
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
  // explicit uniform dark frame border — never rely on the ink edge pass for sign outlines.
  // Frame is a CHILD of the sign plane so scale/rotation animations carry it along.
  if (back) add(box(w + framePad, h + framePad, 0.09), toon({ color: '#2e211d' }), 0, 0, -0.055, m, { cast: false });
  return m;
};
// explicit uniform-thickness frame bars around a board/panel (front face at z + depth/2)
const frameBars = (cx, cy, w, h, z, parent = world, t = 0.14, col = '#2f3a44') => {
  const m = toon({ color: col });
  add(box(w + 2 * t, t, 0.14), m, cx, cy + h / 2 + t / 2, z, parent, { cast: false });
  add(box(w + 2 * t, t, 0.14), m, cx, cy - h / 2 - t / 2, z, parent, { cast: false });
  add(box(t, h, 0.14), m, cx - w / 2 - t / 2, cy, z, parent, { cast: false });
  add(box(t, h, 0.14), m, cx + w / 2 + t / 2, cy, z, parent, { cast: false });
};
const glassM = toon({ color: '#7fc4e8' }), glassLit = toon({ color: '#ffe9a8' }), whiteM = toon({ color: '#f6f1e7' });
// floor: carpet + walkway rug + skirting
add(box(64, 0.12, 11), texM(P.plaster(41, 30), 16, 3, '#b9c8d8'), 2, -0.06, -0.5, world, { cast: false });
add(box(64, 0.05, 1.5), toon({ color: '#0e7c86' }), 2, 0.01, 1.15, world, { cast: false });
for (let x = -28; x <= 32; x += 4) add(box(1.7, 0.08, 0.36), toon({ color: '#f2d24b' }), x, 0.075, 1.15, world, { cast: false });
// back wall with window band
add(box(64, 7.5, 0.4), texM(P.plaster(43, 18), 10, 1.4, '#e9e2d2'), 2, 3.75, -4.9, world, { cast: false });
for (let x = -26; x <= 30; x += 4) {
  // EXPLICIT uniform window frame: dark bars 0.18 thick on ALL four sides + centre mullion,
  // all front faces flush at z=-4.44, pane recessed behind. (Old build: white header/sill/mullion
  // covered the dark border top/bottom/centre and the pane sat only 0.07 in front of the frame box,
  // below the ink pass depth threshold — so top/bottom lines vanished and sides read extra thick.)
  const frameM = toon({ color: '#232a31' }), FW = 3.34, FH = 2.24, FT = 0.18, FZ = -4.55;
  add(box(FW, FH, 0.08), frameM, x, 5.15, -4.68, world, { cast: false }); // dark backing seals pane edges
  add(box(FW - 2 * FT, FH - 2 * FT, 0.08), (x / 4) % 2 ? glassM : glassLit, x, 5.15, -4.60, world, { cast: false }); // pane, recessed
  add(box(FW, FT, 0.22), frameM, x, 5.15 + FH / 2 - FT / 2, FZ, world, { cast: false }); // top bar
  add(box(FW, FT, 0.22), frameM, x, 5.15 - FH / 2 + FT / 2, FZ, world, { cast: false }); // bottom bar
  add(box(FT, FH - 2 * FT, 0.22), frameM, x - FW / 2 + FT / 2, 5.15, FZ, world, { cast: false }); // left bar
  add(box(FT, FH - 2 * FT, 0.22), frameM, x + FW / 2 - FT / 2, 5.15, FZ, world, { cast: false }); // right bar
  add(box(FT, FH - 2 * FT, 0.22), frameM, x, 5.15, FZ, world, { cast: false }); // centre mullion, same thickness
  add(box(FW + 0.22, 0.16, 0.34), whiteM, x, 5.15 - FH / 2 - 0.08, -4.50, world, { cast: false }); // protruding sill below frame
}
add(box(64, 0.5, 0.5), toon({ color: '#0e7c86' }), 2, 7.3, -4.7, world, { cast: false });
// pillars + hanging lamps (foreground/background rhythm)
for (const x of [-24, 27]) add(box(0.55, 7.5, 0.55), toon({ color: '#d8d2c4' }), x, 3.75, -4.35, world);
const lampHeads = [];
for (let x = -20; x <= 26; x += 6.5) {
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), toon({ color: '#2f3a44' }), x, 6.4, -2.2, world, { cast: false });
  add(new THREE.ConeGeometry(0.42, 0.4, 14), toon({ color: '#2456a6' }), x, 5.75, -2.2, world, { cast: false });
  lampHeads.push(add(new THREE.SphereGeometry(0.17, 12, 10), glassLit, x, 5.55, -2.2, world, { cast: false }));
}
// plants
for (const x of [-18.5, -10.2, 4.9, 9.2, 21.5]) {
  add(new THREE.CylinderGeometry(0.34, 0.26, 0.55, 12), toon({ color: '#c47a4a' }), x, 0.28, -3.6, world);
  const c = add(new THREE.SphereGeometry(0.62, 14, 10), toon({ color: '#4e9a3d' }), x, 1.25, -3.6, world); c.scale.y = 1.25;
  add(new THREE.SphereGeometry(0.4, 12, 8), toon({ color: '#67b34c' }), x + 0.4, 0.95, -3.5, world);
}
// station signs
sign(['TEAM OFFICE'], '#0e7c86', '#ffffff', 3.4, 0.85, -10.5, 3.05, -4.6);
sign(['PROMOTION', 'MEETING'], '#2b2f3d', '#ffe9a8', 3.2, 1.25, 0, 3.0, -4.6);
sign(['FRIDAY UPDATE'], '#e07b2e', '#ffffff', 3.4, 0.85, 12, 3.05, -4.6);
sign(['PROMOTION'], '#b8282b', '#ffffff', 3.4, 0.9, 18, 3.35, -4.6);
// desk helper
const deskAt = (x, z, col = '#7a5434') => {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  add(box(2.5, 0.2, 1.05), toon({ color: col }), 0, 0.95, 0, g);
  add(box(2.6, 0.09, 1.15), toon({ color: '#232a31' }), 0, 0.875, 0, g, { cast: false }); // uniform dark edge slab under desktop
  for (const dx of [-1.1, 1.1]) add(box(0.2, 0.95, 0.9), M.door, dx, 0.47, 0, g);
  add(box(0.8, 0.07, 0.55), toon({ color: '#33363f' }), 0.25, 1.06, 0.08, g);
  const scr = add(box(0.8, 0.5, 0.06), glassLit, 0.25, 1.3, -0.2, g); scr.rotation.x = -0.16;
  add(box(0.5, 0.5, 0.5), toon({ color: '#3b3f52' }), -0.35, 0.32, -0.8, g); // chair seat block behind seated character, offset so legs stay visible
  return g;
};
const anneDesk = deskAt(-14, -2.45, '#0e7c86');
deskAt(-7.6, -2.45); deskAt(-9.7, -2.6, '#5b3c8f');
// paper stacks on Anne's desk (scale with W.paper)
const paperStacks = [];
for (const [dx, dz, h] of [[-0.95, 0.15, 0.40], [0.95, 0.1, 0.34], [0.45, -0.35, 0.20]]) {
  const s = add(box(0.52, 1, 0.44), toon({ color: '#f6f1e7' }), -14 + dx, 1.02, -2.45 + dz, world);
  s.geometry.translate(0, 0.5, 0); s.userData.h = h; paperStacks.push(s);
  add(box(0.66, 0.05, 0.54), toon({ color: '#d8d2c4' }), -14 + dx, 1.03, -2.45 + dz, world, { cast: false });
}
// desk lamp (late beat)
const deskLampHead = add(new THREE.ConeGeometry(0.3, 0.34, 12), toon({ color: '#f2b733' }), -13.05, 1.72, -2.75, world, { cast: false });
add(new THREE.CylinderGeometry(0.055, 0.055, 0.85, 6), toon({ color: '#2f3a44' }), -13.15, 1.35, -2.8, world, { cast: false }).rotation.z = 0.25;
// big wall clock between Anne and team desks
const clockG = new THREE.Group(); clockG.position.set(-10.5, 2.05, -4.55); world.add(clockG);
add(new THREE.CylinderGeometry(0.78, 0.78, 0.12, 28), whiteM, 0, 0, 0, clockG, { cast: false }).rotation.x = Math.PI / 2;
add(new THREE.TorusGeometry(0.78, 0.07, 10, 32), toon({ color: '#2b2f3d' }), 0, 0, 0.05, clockG, { cast: false });
const hourHand = new THREE.Group(); hourHand.position.set(0, 0, 0.1); clockG.add(hourHand);
add(box(0.13, 0.48, 0.06), toon({ color: '#2b2f3d' }), 0, 0.2, 0, hourHand, { cast: false });
const minHand = new THREE.Group(); minHand.position.set(0, 0, 0.12); clockG.add(minHand);
add(box(0.09, 0.66, 0.06), toon({ color: '#b8282b' }), 0, 0.28, 0, minHand, { cast: false });
const clockLabels = {};
for (const [k, bg] of [['7 AM', '#2e7d5b'], ['9 PM', '#2b2f3d']])
  clockLabels[k] = sign([k], bg, '#ffffff', 1.35, 0.55, -10.5, 1.02, -4.5);
// printer (fix beat)
const printer = new THREE.Group(); printer.position.set(-4.6, 0, -2.5); world.add(printer);
add(box(1.5, 0.85, 0.95), toon({ color: '#c9ced6' }), 0, 0.62, 0, printer);
add(box(1.2, 0.16, 0.7), toon({ color: '#8a9099' }), 0, 1.12, 0, printer);
add(box(0.8, 0.5, 0.05), whiteM, 0, 1.32, -0.18, printer, { cast: false }).rotation.x = -0.3;
add(box(0.5, 0.3, 0.06), glassLit, 0.35, 0.78, 0.5, printer, { cast: false });
sign(['PRINTER'], '#5c6b7a', '#ffffff', 1.5, 0.5, -4.6, 1.95, -3.4);
// meeting table + whiteboard chart
const meet = new THREE.Group(); meet.position.set(0, 0, -2.7); world.add(meet);
add(box(4.6, 0.22, 1.5), M.wood, 0, 0.95, 0, meet);
add(box(4.7, 0.09, 1.6), toon({ color: '#232a31' }), 0, 0.875, 0, meet, { cast: false }); // uniform dark edge slab
for (const dx of [-2, 2]) add(box(0.24, 0.95, 1.2), M.door, dx, 0.47, 0, meet);
for (let i = 0; i < 5; i++) add(box(0.55, 0.45, 0.55), toon({ color: ['#b84a6e', '#e07b2e', '#3f8f6f', '#5b3c8f', '#2456a6'][i] }), -1.8 + i * 0.9, 0.3, -1.15, meet);
const chartBars = [];
sign(['TEAM RESULTS'], '#f6f1e7', '#2b2f3d', 2.6, 0.62, 3.6, 2.55, -4.40, world, true, 0.14); // in front of board frame
add(box(2.7, 1.5, 0.08), whiteM, 3.6, 1.6, -4.58, world, { cast: false });
frameBars(3.6, 1.6, 2.7, 1.5, -4.50); // explicit uniform chart-board frame
for (let i = 0; i < 4; i++) { const b = add(box(0.4, 1, 0.1), toon({ color: ['#7cc4ff', '#4f9be0', '#f2b733', '#e07b2e'][i] }), 2.75 + i * 0.58, 0.95, -4.5, world, { cast: false });
  b.geometry.translate(0, 0.5, 0); chartBars.push(b); }
// glass wall (invisible beat)
const glassPanel = add(new THREE.PlaneGeometry(3.6, 3.4),
  new THREE.MeshToonMaterial({ gradientMap: grad, color: '#aee2f5', transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }),
  6.5, 1.85, -1.05, world, { cast: false });
glassPanel.userData.ndSkip = true; glassPanel.renderOrder = 4;
for (const dx of [-1.85, 1.85]) add(box(0.2, 3.32, 0.2), toon({ color: '#2f3a44' }), 6.5 + dx, 1.86, -1.05, world);
add(box(3.9, 0.2, 0.2), toon({ color: '#2f3a44' }), 6.5, 3.62, -1.05, world); // top rail, same 0.2 thickness
add(box(3.9, 0.2, 0.2), toon({ color: '#2f3a44' }), 6.5, 0.1, -1.05, world); // bottom rail (was missing)
sign(['WHO?'], '#f6f1e7', '#b8282b', 1.4, 0.7, 6.5, 3.05, -0.95);
// friday calendar + update board
const calG = new THREE.Group(); calG.position.set(10.3, 0, -2.7); world.add(calG);
add(box(0.14, 2.4, 0.14), M.wood, -0.75, 1.2, 0, calG); add(box(0.14, 2.4, 0.14), M.wood, 0.75, 1.2, 0, calG);
const friPage = sign(['FRIDAY'], '#e07b2e', '#ffffff', 1.85, 1.15, 0, 2.15, 0.08, calG);
sign(['UPDATE DAY'], '#f6f1e7', '#2e211d', 1.85, 0.5, 0, 1.35, 0.08, calG);
const boardRows = [];
add(box(3.1, 2.0, 0.1), whiteM, 13.7, 1.85, -4.55, world, { cast: false });
frameBars(13.7, 1.85, 3.1, 2.0, -4.48); // explicit uniform update-board frame
sign(['WEEKLY UPDATE'], '#0e7c86', '#ffffff', 2.9, 0.58, 13.7, 2.85, -4.36, world, true, 0.14); // in front of board frame
for (let i = 0; i < 3; i++) {
  const row = sign([['3 WINS', '1 SOLVED', 'NEXT UP'][i]], ['#2e7d5b', '#2456a6', '#e07b2e'][i], '#ffffff', 2.5, 0.52, 13.7, 2.25 - i * 0.68, -4.46, world, true, 0.14);
  boardRows.push(row);
}
// flying envelopes (email beat)
const envelopes = [];
for (let i = 0; i < 3; i++) {
  const e = new THREE.Group(); world.add(e);
  add(box(0.85, 0.55, 0.06), whiteM, 0, 0, 0, e, { cast: false });
  add(box(0.85, 0.1, 0.07), toon({ color: '#e07b2e' }), 0, 0.16, 0, e, { cast: false });
  e.userData.i = i; envelopes.push(e);
}
// lightbulb over Anne's desk (changed beat)
const bulb = new THREE.Group(); bulb.position.set(-14, 3.1, -1.2); world.add(bulb);
add(new THREE.SphereGeometry(0.42, 18, 14), glassLit, 0, 0, 0, bulb, { cast: false });
add(new THREE.CylinderGeometry(0.16, 0.19, 0.28, 10), toon({ color: '#8a9099' }), 0, 0.5, 0, bulb, { cast: false });
// podium + trophy (promotion)
const podium = new THREE.Group(); podium.position.set(18, 0, -2.2); world.add(podium);
add(box(4.6, 0.32, 2.6), toon({ color: '#b8282b' }), 0, 0.16, 0.3, podium);
add(box(3.2, 0.32, 2.0), toon({ color: '#d9433a' }), 0, 0.48, 0.1, podium);
add(box(1.5, 0.34, 1.5), toon({ color: '#f2b733' }), 0, 0.81, -0.1, podium);
const trophy = new THREE.Group(); trophy.position.set(19.55, 0.98, -2.3); world.add(trophy);
add(new THREE.CylinderGeometry(0.42, 0.2, 0.65, 16), toon({ color: '#f2c14e' }), 0, 0.55, 0, trophy);
for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.17, 0.05, 8, 18), toon({ color: '#e0a32e' }), s * 0.42, 0.62, 0, trophy, { cast: false });
add(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 10), toon({ color: '#e0a32e' }), 0, 0.12, 0, trophy);
add(box(0.55, 0.14, 0.55), toon({ color: '#5a3524' }), 0, -0.05, 0, trophy);
sign(['#1'], '#f2c14e', '#2e211d', 1.1, 0.85, 18, 2.0, -4.5);
// spotlight cone (miss / podium beats)
const spotCone = add(new THREE.ConeGeometry(1.9, 5.2, 24, 1, true),
  new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false }),
  -14, 3.4, -1.1, world, { cast: false });
spotCone.userData.ndSkip = true; spotCone.renderOrder = 3;
// confetti planes
const confetti = [];
{ const r = P.rng(77), cols = ['#d9433a', '#f2b733', '#3f8f6f', '#4f7fb8', '#b84a6e'];
  for (let i = 0; i < 36; i++) { const c = add(new THREE.PlaneGeometry(0.16, 0.24), new THREE.MeshToonMaterial({ gradientMap: grad, color: cols[i % 5], side: THREE.DoubleSide }), 0, -10, 0, world, { cast: false });
    c.userData = { x: 14.5 + r() * 7.5, z: -2.5 + r() * 3, ph: r(), sp: 0.35 + r() * 0.4 }; confetti.push(c); } }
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
  for (const s of paperStacks) s.scale.y = Math.max(0.06, s.userData.h * S.paper);
  hourHand.rotation.z = -(S.clock % 12) / 12 * Math.PI * 2;
  minHand.rotation.z = -((f * 0.02) % 1) * Math.PI * 2 * (S.clockLabel ? 1 : 0.15);
  for (const k in clockLabels) clockLabels[k].visible = S.clockLabel === k;
  deskLampHead.material = S.lamp ? glassLit : whiteM;
  chartBars.forEach((b, i) => { b.scale.y = Math.max(0.05, (0.35 + i * 0.32) * Math.min(1, Math.max(0, S.chart * 1.5 - i * 0.14))); });
  glassPanel.material.opacity = S.glass;
  bulb.visible = S.bulb > 0.02;
  bulb.scale.setScalar(0.4 + S.bulb * 0.6);
  bulb.position.y = 3.1 + Math.sin(f * 0.12) * 0.06;
  friPage.rotation.y = Math.sin(f * 0.06) * 0.05 * (0.3 + S.friday);
  for (const e of envelopes) {
    const t = S.email < 0 ? -1 : Math.min(1, Math.max(0, S.email * 1.25 - e.userData.i * 0.14));
    e.visible = t >= 0 && t <= 1;
    if (e.visible) {
      e.position.set(11.2 + (1.6 - 11.2) * t, 1.9 + Math.sin(t * Math.PI) * 0.8 + e.userData.i * 0.22, -1.1);
      e.rotation.z = Math.sin(t * 9 + e.userData.i) * 0.3;
    }
  }
  boardRows.forEach((r, i) => { const s = Math.min(1, Math.max(0, S.board - i)); r.visible = s > 0.02; r.scale.setScalar(0.5 + s * 0.5); });
  spotCone.material.opacity = S.spot * 0.13;
  spotCone.position.x = S.spotX;
  spotCone.visible = S.spot > 0.02;
  trophy.scale.setScalar(S.trophy);
  trophy.rotation.y = Math.sin(f * 0.05) * 0.25;
  for (const c of confetti) { const t = (f / 30 * c.userData.sp + c.userData.ph) % 1;
    c.visible = S.confetti > 0.02; c.position.set(c.userData.x + Math.sin(t * 12 + c.userData.ph * 30) * 0.35, 5.4 - t * 5.2, c.userData.z);
    c.rotation.set(t * 9, t * 7, t * 5); }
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
