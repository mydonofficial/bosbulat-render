// BosKartun 2.5D grounding TEST: Emma in a golden-hour coffee shop.
export const FPS = 30, TOTAL = 862;
export const SHOTS = [
  { id: 'hook', a: 0, b: 164, light: 'golden' },
  { id: 'walk', a: 165, b: 342, light: 'golden' },
  { id: 'sit', a: 343, b: 507, light: 'golden' },
  { id: 'feet', a: 508, b: 698, light: 'golden' },
  { id: 'closer', a: 699, b: 861, light: 'golden' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const easeIO = (t) => t < .5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const blinkAt = (f) => ((f + 13) % 47) < 2 ? 1 : 0;
export const LIGHTS = {
  golden: { az: 38, el: 22, sky: '#8fa3c8', ground: '#6e4a34', hemi: 0.92, sun: '#ffc38a', sunI: 2.2, fog: '#e8c9a0', fogNear: 30, fogFar: 260, skyTop: '#5a5f9e', skyHor: '#ffc98e', sunDisc: '#fff0c8', sunSize: 0.004, sat: 1.06, vig: 0.34, shadowExt: 9 },
};
export const lightFor = (S) => ({ ...LIGHTS[S.light] });
const CAM = {
  hook:   [[0, 1.72, 5.5], [0, 1.28, -1], 45],
  walk:   [[0.4, 1.72, 5.5], [0.2, 1.28, -1], 45],
  sit:    [[1.15, 1.68, 4.9], [1.15, 1.18, -1.6], 44],
  feet:   [[0, 1.05, 4.9], [0, 0.72, -0.6], 45],
  closer: [[0, 1.72, 5.4], [0, 1.28, -1], 45],
};
export const camAt = (f) => { const S = shotAt(f); const [pos, look, fov] = CAM[S.id]; return { pos, look, fov, roll: 0, flash: 0 }; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const C = camAt(f); return { focus: dist(C.pos, C.look), cinf: 0 }; };
export const worldAt = (f) => ({ shot: shotAt(f).id, t: ramp(f, shotAt(f).a, shotAt(f).b) });
export const fxAt = () => [];
const EMMA = { outfit: 'cardigan', top: '#c95f3d', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#31556e', skirtStyle: 'midi', hairStyle: 'long', hair: '#4a2c17', shoes: '#3a2415', shoeStyle: 'boot' };
const lerpC = (c1, c2, t) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const A = p(c1), B = p(c2);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const tintAt = (x) => lerpC('#9db0cc', '#ffd9ae', clamp((x + 1.6) / 3.2));
const actor = (T, opts, pos, extra = {}) => ({
  key: 'emma' + JSON.stringify(opts),
  draw: (p) => {
    if (opts.pose === 'sit') { p.g.translate(300, 700); p.g.scale(1.12, 1.12); T.rick(p.g, EMMA, opts); }
    else { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, EMMA, opts); }
  },
  x: pos[0], y: pos[1], z: pos[2], ground: 0.02, s: 1.18, tint: tintAt(pos[0]), ...extra,
});
const walkOpts = (f, speed) => ({ walk: q((f / FPS) * speed / 0.96, 3), expr: 'smile', L: 'hang', R: 'hang', blink: blinkAt(f) });
export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (S.id === 'hook') {
    const t = easeIO(ramp(f, S.a + 8, S.b - 6));
    const x = -1.95 + t * 2.1, speed = 2.1 / ((S.b - S.a - 14) / FPS);
    out.push(actor(T, walkOpts(f, speed), [x, 0.02, -1.15]));
  } else if (S.id === 'walk') {
    const t = easeIO(ramp(f, S.a + 4, S.b - 8));
    const x = 0.15 + t * 1.95, z = -1.15 + Math.sin(t * Math.PI) * 0.55;
    const speed = 1.95 / ((S.b - S.a - 12) / FPS);
    out.push(actor(T, walkOpts(f, speed), [x, 0.02, z]));
  } else if (S.id === 'sit') {
    out.push(actor(T, { pose: 'sit', expr: 'grin', L: 'hold', R: 'hold', blink: blinkAt(f), headTilt: q(Math.sin(f * 0.05) * 2, 1) }, [1.15, -0.04, -2.35], { s: 1.22, ground: 0.02 }));
  } else if (S.id === 'feet') {
    const t = easeIO(ramp(f, S.a + 6, S.b - 6));
    const x = -1.7 + t * 3.4, speed = 3.4 / ((S.b - S.a - 12) / FPS);
    out.push(actor(T, walkOpts(f, speed), [x, 0.02, -0.55]));
  } else {
    const hop = f > S.a + 55 ? Math.abs(Math.sin((f - S.a - 55) / 26 * Math.PI)) * 0.05 : 0;
    out.push(actor(T, { expr: 'beam', L: 'hang', R: 'wave', blink: blinkAt(f) }, [0.35, 0.02 + hop, -1.0]));
  }
  return out;
};
