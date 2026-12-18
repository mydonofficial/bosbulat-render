// Shot plan for "The Soldier Who Never Left" — timed to voice.mp3 (19.72 s, 30 fps).
// Phrase times (s): 0.00-2.61 "A Roman soldier stood guard at a bridge for 30 years," | 2.95-4.22 "refusing to leave his post." |
// 5.01-7.03 "Even when the empire collapsed, he stayed." | 7.50-8.91 "People called him crazy." |
// 9.29-11.40 "But when workers finally removed his helmet," | 11.79-13.62 "they discovered a message carved inside:" |
// 14.22-15.53 "The bridge is not safe." | 16.10-16.54 "Beneath it," | 16.74-19.39 "the wooden supports had been slowly rotting for centuries."
export const FPS = 30, TOTAL = 592, DECK = 6;
export const SHOTS = [
  { id: 'hook', a: 0, b: 87, light: 'day' },
  { id: 'refuse', a: 88, b: 149, light: 'day' },
  { id: 'collapse', a: 150, b: 227, light: 'golden' },
  { id: 'crazy', a: 228, b: 277, light: 'golden' },
  { id: 'workers', a: 278, b: 353, light: 'day' },
  { id: 'inside', a: 354, b: 455, light: 'day' },
  { id: 'shock', a: 456, b: 482, light: 'day' },
  { id: 'under', a: 483, b: 591, light: 'day' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));

// ---------- lights ----------
export const LIGHTS = {
  day: { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 70, fogFar: 900,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 18 },
  golden: { az: 8, el: 9, sky: '#9a90c8', ground: '#6a4c40', hemi: 1.0, sun: '#ffb46c', sunI: 2.9, fog: '#f0b88c', fogNear: 60, fogFar: 760,
    skyTop: '#6f6eb0', skyHor: '#ffc27e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, gain: '#fff2e2', waterDeep: '#3d5a86', waterShal: '#d99a6e',
    glint: '#ffe2a8', vig: 0.26, shadowExt: 18 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  if (S.id === 'hook') L.shadowExt = lerp(8, 45, smooth(ramp(f, 14, 58)));
  if (S.id === 'collapse') L.shadowExt = 30;
  if (S.id === 'under') { L.shadowExt = 22; L.hemi = 1.25; }
  return L;
};

// ---------- cameras ----------
// keys: { f, pos, look, fov, roll }. Smootherstep glides between keys; every hold creeps.
const SOL = [-21.5, DECK, 0];
const CAMS = {
  hook: [
    { f: 0, pos: [-19.35, 7.42, 1.55], look: [-21.5, 7.32, 0], fov: 34 },
    { f: 16, pos: [-19.5, 7.42, 1.45], look: [-21.5, 7.32, 0], fov: 33 },
    { f: 60, pos: [-30.5, 10.8, 12.0], look: [-15.5, 5.4, -3.5], fov: 46 },
    { f: 87, pos: [-30.0, 10.6, 11.6], look: [-15.5, 5.4, -3.5], fov: 44.5 },
  ],
  refuse: [
    { f: 88, pos: [-16.6, 7.42, 0.15], look: [-20.9, 7.05, -0.5], fov: 40 },
    { f: 149, pos: [-16.95, 7.4, 0.1], look: [-20.9, 7.05, -0.5], fov: 38 },
  ],
  collapse: [
    { f: 150, pos: [-26.6, 7.25, 1.6], look: [30, 12.5, -12], fov: 22 },
    { f: 196, pos: [-26.6, 7.25, 1.6], look: [30, 12.8, -12], fov: 20.5 },
    { f: 214, pos: [-24.4, 7.4, 0.9], look: [-21.5, 7.3, -0.15], fov: 30 },
    { f: 227, pos: [-24.25, 7.4, 0.85], look: [-21.5, 7.3, -0.15], fov: 28.5 },
  ],
  crazy: [
    { f: 228, pos: [-12.9, 7.65, 0.0], look: [-19.5, 6.95, 0.0], fov: 42 },
    { f: 277, pos: [-13.4, 7.6, 0.0], look: [-19.5, 6.95, 0.0], fov: 40 },
  ],
  workers: [
    { f: 278, pos: [-13.6, 7.75, 0.2], look: [-21.5, 7.15, 0], fov: 33 },
    { f: 353, pos: [-14.6, 7.7, 0.2], look: [-21.5, 7.25, 0], fov: 32 },
  ],
  inside: [
    { f: 354, pos: [-18.75, 7.9, 0.15], look: [-19.6, 6.95, 0], fov: 40 },
    { f: 400, pos: [-19.0, 7.75, 0.08], look: [-19.6, 6.98, 0], fov: 38 },
    { f: 432, pos: [-19.25, 7.6, 0.05], look: [-19.6, 6.98, 0], fov: 36, roll: -3 },
    { f: 455, pos: [-19.36, 7.5, 0.04], look: [-19.6, 6.98, 0], fov: 33, roll: -4.5 },
  ],
  shock: [
    { f: 456, pos: [-16.2, 7.5, 0.15], look: [-21.5, 7.3, 0], fov: 30 },
    { f: 482, pos: [-16.9, 7.48, 0.15], look: [-21.5, 7.3, 0], fov: 29 },
  ],
  under: [
    { f: 483, pos: [-15.5, 7.2, 5.6], look: [-11, 5.9, 0.5], fov: 42 },
    { f: 522, pos: [-10.6, 2.7, 6.4], look: [-5.6, 3.6, 0], fov: 42 },
    { f: 591, pos: [-8.4, 2.35, 6.0], look: [-4.3, 3.3, 0], fov: 39, roll: 3 },
  ],
};
const KICKS = [{ f: 121, a: 0.05 }, { f: 186, a: 0.03 }, { f: 466, a: 0.04 }, { f: 474, a: 0.03 }, { f: 548, a: 0.05 }, { f: 582, a: 0.06 }];
export const camAt = (f) => {
  const S = shotAt(f), K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // impact flip-shake
  for (const k of KICKS) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  // white flash for the time jump
  c.flash = f >= 278 && f < 284 ? (1 - (f - 278) / 6) * 0.85 : f >= 456 && f < 459 ? 0.35 * (1 - (f - 456) / 3) : 0;
  if (S.id === 'under') c.shadowAt = [-6, 4, 0];
  if (S.id === 'collapse' && f < 200) c.shadowAt = [-21.5, 6, 0];
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f), eye = [SOL[0], 7.32, 0];
  switch (S.id) {
    case 'hook': return { focus: dist(C.pos, eye), cinf: lerp(13, 0, smooth(ramp(f, 16, 46))) };
    case 'refuse': return { focus: dist(C.pos, [-20.8, 7.3, 0.2]), cinf: 11 };
    case 'collapse': { const t = smooth(ramp(f, 198, 212)); return { focus: lerp(95, dist(C.pos, eye), t), cinf: lerp(9, 13, t), near: 1 }; }
    case 'crazy': return { focus: dist(C.pos, [-16.6, 7.2, 0]), cinf: 6 };
    case 'workers': return { focus: dist(C.pos, eye), cinf: 9 };
    case 'inside': return { focus: dist(C.pos, [-19.6, 6.95, 0]), cinf: 14 };
    case 'shock': return { focus: dist(C.pos, eye), cinf: 11 };
    case 'under': return { focus: dist(C.pos, [-6, 3.4, 1.8]), cinf: lerp(4, 8, smooth(ramp(f, 483, 520))) };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
export const worldAt = (f) => {
  const S = shotAt(f);
  const old = f >= 278;
  const W = { collapse: f < 172 ? 0 : clamp((f - 172) / 40, 0, 1.2), banner: f >= 228 ? 'gone' : 'fall', bannerFall: (f - 190) / 18, old, braceFall: 0, helmet: null };
  if (f < 172) W.collapse = 0;
  if (f >= 278) W.collapse = 1.2;
  if (S.id === 'under') W.braceFall = f >= 548 ? (f - 548) / 30 : 0;
  if (S.id === 'inside') W.helmet = { x: -19.6, y: 6.85, z: 0, rx: Math.PI, ry: Math.PI / 2, s: 0.16 };
  return W;
};

// ---------- actors (2D cards, Ricks-style rick() renderer) ----------
// Test scene cast (original): a coffee seller in a red cap + two passers-by.
// Card design space is 600x1000 with soles at y=975; rick() origin is between the feet.
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 1 : 0; };
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;

const actor = (T, name, outfit, opts, pos, extra = {}) => ({
  key: name + JSON.stringify(opts),
  draw: (p) => { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); },
  x: pos[0], y: pos[1], z: pos[2], ...extra,
});

export const actorsAt = (f, T) => {
  const out = [];
  const bounce = f >= 30 && f < 48 ? Math.abs(Math.sin((f - 30) / 18 * Math.PI * 2)) * 0.05 : 0;
  // hero: waves at the camera, then proudly holds up a coffee
  out.push(actor(T, 'seller',
    { outfit: 'overalls', top: '#f2b733', pants: '#3f6fb5', hat: 'cap', hatCol: '#d9433a', shoes: '#2b1f1c' },
    {
      expr: f < 30 ? 'grin' : 'smirk',
      look: f < 30 ? 0 : 0.35,
      L: f < 30 ? 'wave' : 'hip',
      R: f < 30 ? 'hang' : 'holdUp',
      propR: f < 30 ? null : 'coffee',
      headTilt: q(Math.sin(f * 0.12) * 3, 1),
      squash: q(bounce, 3),
      blink: blinkAt(f, 3),
    },
    [SOL[0], DECK + bounce, 0], { tint: '#ffffff' }));
  // a customer queueing behind him, coin in hand, looking nervous
  out.push(actor(T, 'customer',
    { outfit: 'hoodie', top: '#3f8f6f', hairStyle: 'curly', hair: '#1e1714' },
    { expr: 'nervous', look: -0.4, L: 'hang', R: 'holdUp', propR: 'coin', headTilt: q(Math.sin(f * 0.09 + 2) * 2, 1), blink: blinkAt(f, 7) },
    [SOL[0] + 1.1, DECK, -0.85], { tint: '#ffffff' }));
  // passers-by crossing the bridge for scale (visible on the pull-back)
  out.push(actor(T, 'walkerA',
    { outfit: 'tee', top: '#b84a6e', pants: '#3b3f52', hairStyle: 'pigtails', hair: '#5a3b2a' },
    { expr: 'smile', look: 0.3, walk: q((f % 24) / 24, 3), blink: blinkAt(f, 11) },
    [-6 + f * 0.045, DECK, 0.95], { tint: '#ffffff' }));
  out.push(actor(T, 'walkerB',
    { outfit: 'suit', top: '#2b2f3d', shirt: '#f6f3ee', tie: '#b8282b', hat: 'fedora', hatCol: '#3e3943' },
    { expr: 'bored', look: -0.2, walk: q(((f + 9) % 24) / 24, 3), blink: blinkAt(f, 12) },
    [3.5 - f * 0.04, DECK, -1.05], { tint: '#ffffff', flip: true }));
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const out = [];
  if (f > 55) { // autumn leaves blowing through on the pull-back
    for (let i = 0; i < 9; i++) {
      const t = ((f - 55) * 0.012 + i / 9) % 1, cols = ['#d9822b', '#c4452c', '#e6b13a'];
      const x = -24 + t * 7 + Math.sin(i * 3.1) * 0.6, y = DECK + 3.2 - t * 3.4 + Math.sin(t * 9 + i) * 0.25, z = -1.5 + i * 0.45;
      out.push(FX('leaf' + i % 3, (p) => { p.poly([[300, 380], [420, 470], [300, 620], [180, 470]], cols[i % 3], 14); p.stroke([[300, 400], [300, 600]], 8); },
        [x, y, z], 0.12, { roll: q(t * 8 + i, 1) }));
    }
  }
  return out;
};
