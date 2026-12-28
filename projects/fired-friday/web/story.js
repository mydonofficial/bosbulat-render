// "She Was Fired on Friday. Hired by Monday." BosKartun ordinary vertical.
// Subtitle-first timing from production/scenes.json; VO fitted (~137 wpm).
export const FPS = 30, TOTAL = 2120;
export const SHOTS = [
  { id: 'hook', a: 0, b: 165, light: 'warm' }, { id: 'sixyears', a: 166, b: 359, light: 'day' },
  { id: 'credit', a: 360, b: 480, light: 'day' }, { id: 'expensive', a: 481, b: 640, light: 'warm' },
  { id: 'friday', a: 641, b: 767, light: 'warm' }, { id: 'profile', a: 768, b: 996, light: 'warm' },
  { id: 'weekend', a: 997, b: 1180, light: 'day' }, { id: 'monday', a: 1181, b: 1429, light: 'golden' },
  { id: 'callback', a: 1430, b: 1615, light: 'day' }, { id: 'closer', a: 1616, b: 2119, light: 'golden' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31; return ((f + seed * 13) % per) < 2 ? 1 : 0; };
export const LIGHTS = {
  day: { az: 125, el: 48, sky: '#cfe4f7', ground: '#8a8262', hemi: 1.25, sun: '#fff1dc', sunI: 2.4, fog: '#d7e6f5', fogNear: 55, fogFar: 700, skyTop: '#3f80d4', skyHor: '#cfe6f7', sat: 1.1, vig: 0.16, shadowExt: 16 },
  warm: { az: 60, el: 30, sky: '#f7e3c8', ground: '#7a5c48', hemi: 1.15, sun: '#ffd9a8', sunI: 2.5, fog: '#f0dcc0', fogNear: 50, fogFar: 650, skyTop: '#7a76b8', skyHor: '#ffc98e', sat: 1.12, vig: 0.22, shadowExt: 16 },
  golden: { az: 35, el: 18, sky: '#b8a8d8', ground: '#7a5c48', hemi: 1.1, sun: '#ffb46c', sunI: 2.7, fog: '#f0c49c', fogNear: 50, fogFar: 650, skyTop: '#7a76b8', skyHor: '#ffc98e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, vig: 0.22, shadowExt: 16 },
};
export const lightFor = (S) => ({ ...LIGHTS[S.light] });
// Locked-off camera per shot (anti-flicker). Zones: office -21, board -7, kitchen 7, new office 21.
const CAM = {
  hook: [[-21, 1.95, 5.1], [-21, 1.5, -1], 42], sixyears: [[-21, 1.95, 5.1], [-21, 1.5, -1], 42],
  credit: [[-21, 1.95, 5.8], [-21, 1.5, -1], 42], expensive: [[-7, 1.95, 5.7], [-7, 1.5, -1], 42],
  friday: [[-21, 1.95, 5.1], [-21, 1.5, -1], 42], profile: [[7, 1.95, 5.9], [7, 1.5, -1], 42],
  weekend: [[7, 1.95, 5.9], [7, 1.5, -1], 42], monday: [[21, 1.95, 5.9], [21, 1.5, -1], 42],
  callback: [[21, 1.95, 5.9], [21, 1.5, -1], 42], closer: [[21, 1.95, 5.9], [21, 1.5, -1], 42],
};
export const camAt = (f) => { const S = shotAt(f); const [pos, look, fov] = CAM[S.id]; return { pos, look, fov, roll: 0, flash: 0 }; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const C = camAt(f); return { focus: dist(C.pos, C.look), cinf: 0 }; };
export const worldAt = (f) => {
  const S = shotAt(f), t = ramp(f, S.a, S.b);
  const W = { shot: S.id, t, list: 0, calls: 0, chart: 0, rain: 0 };
  if (S.id === 'profile') W.list = smooth(ramp(f, S.a + 40, S.b - 40));
  if (S.id === 'weekend') W.calls = ramp(f, S.a + 25, S.a + 115);
  if (S.id === 'credit') W.chart = smooth(ramp(f, S.a + 15, S.a + 75));
  if (S.id === 'friday') W.rain = ramp(f, S.a, S.a + 60);
  return W;
};
// New cast: Sarah (teal blazer, navy midi skirt, long hair), old boss, new manager (woman, bun, grey suit),
// two colleagues, new boss. No blush.
const SARAH = { outfit: 'blazer', top: '#1f7a72', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#2e3a5c', skirtStyle: 'midi', hairStyle: 'long', hair: '#3a2415', shoes: '#6a3a22', shoeStyle: 'flat' };
const BOSS = { outfit: 'suit', top: '#3d4a5c', pants: '#333e4e', bottom: 'trousers', shirt: '#f6f1e7', tie: '#b8282b', hairStyle: 'hair', hair: '#1e1714', shoes: '#1c1c22', shoeStyle: 'dress' };
const MANAGER = { outfit: 'blazer', top: '#5a5f6e', shirt: '#ffffff', bottom: 'skirt', skirt: '#3a3f4c', skirtStyle: 'pencil', hairStyle: 'bun', hair: '#c98a3d', glasses: true, shoes: '#1c1c22', shoeStyle: 'heel' };
const C1 = { outfit: 'sweater', top: '#b85c38', pants: '#4a4238', bottom: 'trousers', hairStyle: 'hair', hair: '#6e4525', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const C2 = { outfit: 'cardigan', top: '#7a5aa8', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#8a4a5c', skirtStyle: 'midi', hairStyle: 'bun', hair: '#241a12', shoes: '#6a3a22', shoeStyle: 'flat' };
const NEWBOSS = { outfit: 'suit', top: '#2e5c46', pants: '#274a3a', bottom: 'trousers', shirt: '#ffffff', tie: '#f2b733', hairStyle: 'hair', hair: '#4a3524', shoes: '#2b1f1c', shoeStyle: 'dress' };
const actor = (T, name, outfit, opts, pos, extra = {}) => ({
  key: name + JSON.stringify(opts),
  draw: (p) => { if (opts.pose === 'sit') { p.g.translate(300, 700); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); }
    else { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); } },
  x: pos[0], y: pos[1], z: pos[2], ground: 0.02, tint: '#ffffff', ...extra,
});
const G = 0.02;
const A = (T, f, name, outfit, x, opts, z = -1.0, extra = {}) => actor(T, name, outfit, { blink: blinkAt(f, name.length + 4), headTilt: q(Math.sin(f * 0.08 + name.length) * 2, 1), ...opts }, [x, G + (opts.hop || 0), z], extra);
// Seated staging proven (money-walls/sold): seat canvas y=700 scale1.12, world y=-0.04, s=1.16, chairs offset back.
const SIT = (T, f, name, outfit, x, opts, z = -2.95) => actor(T, name, outfit, { pose: 'sit', blink: blinkAt(f, name.length + 4), ...opts }, [x, -0.04, z], { ground: 0.02, s: 1.16 });
export const actorsAt = (f, T) => {
  const out = [], S = shotAt(f);
  const hop = (a, b) => (f >= a && f < b ? Math.abs(Math.sin((f - a) / (b - a) * Math.PI * 3)) * 0.07 : 0);
  switch (S.id) {
    case 'hook':
      out.push(A(T, f, 'c2', C2, -22.85, { expr: 'shock', L: 'mouth', R: 'mouth', look: 0.5 }, -3.6));
      out.push(A(T, f, 'sarah', SARAH, -21.7, { expr: 'nervous', L: 'hold', R: 'hold', look: 0.4 }, -1.2));
      out.push(A(T, f, 'boss', BOSS, -20.15, { expr: 'smirk', L: 'hip', R: 'point', look: -0.6 }, -1.2));
      break;
    case 'sixyears':
      out.push(A(T, f, 'c1', C1, -22.8, { expr: 'sleepy', L: 'cross', R: 'cross', look: 0.4 }, -2.2));
      out.push(A(T, f, 'sarah', SARAH, -21.2, { expr: 'grin', L: 'hold', R: 'point', look: 0.3, hop: hop(S.a + 90, S.a + 150) }, -1.1));
      out.push(A(T, f, 'c2', C2, -19.3, { expr: 'smile', L: 'clasp', R: 'clasp', look: -0.4 }, -2.2));
      break;
    case 'credit':
      out.push(A(T, f, 'sarah', SARAH, -22.65, { expr: 'nervous', L: 'hang', R: 'hang', look: 0.6 }, -2.6));
      out.push(A(T, f, 'boss', BOSS, -21.3, { expr: 'grin', L: 'hip', R: 'point', look: 0.2 }, -1.3));
      out.push(A(T, f, 'c1', C1, -20.0, { expr: 'grin', L: 'up', R: 'up', hop: hop(S.a + 40, S.b) }, -2.0));
      out.push(A(T, f, 'c2', C2, -19.15, { expr: 'beam', L: 'up', R: 'up', hop: hop(S.a + 55, S.b) }, -2.4));
      break;
    case 'expensive':
      out.push(SIT(T, f, 'manager', MANAGER, -6.1, { expr: 'think', L: 'hold', R: 'point', look: -0.5 }));
      out.push(A(T, f, 'sarah', SARAH, -8.05, { expr: 'nervous', L: 'clasp', R: 'clasp', look: 0.5 }, -1.4));
      break;
    case 'friday':
      { const p = smooth(ramp(f, S.a + 20, S.b - 25));
        out.push(A(T, f, 'boss', BOSS, -22.55, { expr: 'smirk', L: 'cross', R: 'cross', look: 0.5 }, -2.4));
        out.push(A(T, f, 'sarah', SARAH, -21.9 + p * 2.6, { expr: 'nervous', L: 'hold', R: 'hold', look: 0.3 }, -1.2)); }
      break;
    case 'profile':
      out.push(SIT(T, f, 'sarah', SARAH, 6.4, { expr: f < S.a + 80 ? 'think' : 'grin', L: 'hold', R: 'hold', look: 0.3 }));
      break;
    case 'weekend':
      out.push(SIT(T, f, 'sarah', SARAH, 6.4, { expr: 'beam', L: 'wave', R: 'hold', look: 0.2 }));
      break;
    case 'monday':
      out.push(A(T, f, 'newboss', NEWBOSS, 22.3, { expr: 'grin', L: 'hang', R: 'wave', look: -0.5 }, -1.4));
      out.push(A(T, f, 'sarah', SARAH, 20.6, { expr: 'beam', L: 'hold', R: 'wave', look: 0.4, hop: hop(S.a + 120, S.a + 190) }, -1.1));
      out.push(A(T, f, 'c2', C2, 19.65, { expr: 'grin', L: 'up', R: 'up', hop: hop(S.a + 140, S.b) }, -2.4));
      break;
    case 'callback':
      out.push(SIT(T, f, 'sarah', SARAH, 20.7, { expr: 'smugsmile', L: 'hold', R: 'chin', look: 0.3 }));
      out.push(A(T, f, 'newboss', NEWBOSS, 22.45, { expr: 'smile', L: 'thumb', R: 'hang', look: -0.4 }, -2.2));
      break;
    case 'closer':
      out.push(A(T, f, 'c1', C1, 19.6, { expr: 'grin', L: 'wave', R: 'hang', hop: hop(S.a + 200, S.b) }, -2.2));
      out.push(A(T, f, 'sarah', SARAH, 21, { expr: 'beam', L: 'hip', R: 'thumb' }, -1.0));
      out.push(A(T, f, 'newboss', NEWBOSS, 22.45, { expr: 'grin', L: 'hang', R: 'wave', look: -0.3 }, -2.2));
      break;
  }
  return out;
};
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ground: 0.02, ...extra });
const star = (col) => (p) => { const pts = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 55 : 150; pts.push([300 + Math.cos(a) * r, 500 + Math.sin(a) * r]); } p.poly(pts, col, 12); };
export const fxAt = (f) => {
  const out = [], S = shotAt(f);
  const cx = { monday: 21, closer: 21, weekend: 7 }[S.id];
  if (cx !== undefined) {
    for (let i = 0; i < 6; i++) { const t = ((f * 0.025) + i / 6) % 1;
      out.push(FX('sp', star('#ffd94d'), [cx + Math.sin(i * 2.4) * 1.4, 2.4 + Math.cos(i * 1.7) * 0.6 + t * 0.4, -0.7], 0.15 + t * 0.13, { roll: q(t * 3, 1), alpha: 1 - t * 0.6 })); }
  }
  return out;
};
