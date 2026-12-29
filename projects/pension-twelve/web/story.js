// "He Worked 30 Years. His Pension Was $12." BosKartun ordinary vertical.
export const FPS = 30, TOTAL = 2188;
export const SHOTS = [
  { id: 'hook', a: 0, b: 240, light: 'day' },
  { id: 'young', a: 241, b: 383, light: 'day' },
  { id: 'stayed', a: 384, b: 552, light: 'day' },
  { id: 'picnic', a: 553, b: 698, light: 'day' },
  { id: 'believed', a: 699, b: 853, light: 'day' },
  { id: 'retire', a: 854, b: 1009, light: 'day' },
  { id: 'check', a: 1010, b: 1147, light: 'day' },
  { id: 'shrunk', a: 1148, b: 1409, light: 'day' },
  { id: 'back', a: 1410, b: 1641, light: 'day' },
  { id: 'closer', a: 1642, b: 2187, light: 'golden' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31; return ((f + seed * 13) % per) < 2 ? 1 : 0; };
export const LIGHTS = {
  day: { az: 125, el: 52, sky: '#d8ecfb', ground: '#9aa06a', hemi: 1.45, sun: '#fff3dc', sunI: 2.6, fog: '#dceefb', fogNear: 60, fogFar: 800, skyTop: '#2f7fd6', skyHor: '#cfeafb', sat: 1.14, vig: 0.12, shadowExt: 16 },
  golden: { az: 60, el: 34, sky: '#f7e3c8', ground: '#8a7a52', hemi: 1.35, sun: '#ffd9a8', sunI: 2.6, fog: '#f2e2c4', fogNear: 55, fogFar: 750, skyTop: '#4a86c8', skyHor: '#ffe0ae', sat: 1.14, vig: 0.14, shadowExt: 16 },
};
export const lightFor = (S) => ({ ...LIGHTS[S.light] });
export const ZONE = { hook: -35, young: -21, stayed: -7, picnic: 7, believed: 21, retire: 35, check: -35, shrunk: 49, back: 63, closer: 63 };
export const camAt = (f) => { const S = shotAt(f), cx = ZONE[S.id]; return { pos: [cx, 1.95, 5.7], look: [cx, 1.45, -1], fov: 42, roll: 0, flash: 0 }; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const C = camAt(f); return { focus: dist(C.pos, C.look), cinf: 0 }; };
export const worldAt = (f) => {
  const S = shotAt(f), t = ramp(f, S.a, S.b);
  const W = { shot: S.id, t, signIdx: 0 };
  if (S.id === 'stayed') W.signIdx = Math.min(2, Math.floor(t * 3));
  return W;
};
const FRANK_OLD = { outfit: 'cardigan', top: '#2e6da8', shirt: '#fdf6ec', pants: '#4a4238', bottom: 'trousers', hairStyle: 'hair', hair: '#c9c9c9', shoes: '#4a3220', shoeStyle: 'dress' };
const FRANK_YOUNG = { outfit: 'sweater', top: '#2e8a6e', pants: '#33506e', bottom: 'trousers', hairStyle: 'hair', hair: '#2b1a10', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const FRANK_MID = { ...FRANK_YOUNG, top: '#c85a2e', hair: '#5a4632' };
const BOSS = { outfit: 'suit', top: '#3d4a5c', pants: '#333e4e', bottom: 'trousers', shirt: '#f6f1e7', tie: '#b8282b', hairStyle: 'hair', hair: '#1e1714', shoes: '#1c1c22', shoeStyle: 'dress' };
const C1 = { outfit: 'sweater', top: '#e8a13a', pants: '#4a4238', bottom: 'trousers', hairStyle: 'hair', hair: '#6e4525', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const C2 = { outfit: 'cardigan', top: '#c84a7a', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#3a6ea8', skirtStyle: 'midi', hairStyle: 'bun', hair: '#241a12', shoes: '#6a3a22', shoeStyle: 'flat' };
const CLERK = { outfit: 'blazer', top: '#5a5f6e', shirt: '#ffffff', bottom: 'skirt', skirt: '#3a3f4c', skirtStyle: 'pencil', hairStyle: 'bun', hair: '#c98a3d', glasses: true, shoes: '#1c1c22', shoeStyle: 'heel' };
const KID = { outfit: 'sweater', top: '#f2b733', pants: '#c84a4a', bottom: 'trousers', hairStyle: 'hair', hair: '#3a2415', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const actor = (T, name, outfit, opts, pos, extra = {}) => ({
  key: name + JSON.stringify(opts),
  draw: (p) => { if (opts.pose === 'sit') { p.g.translate(300, 700); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); }
    else { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); } },
  x: pos[0], y: pos[1], z: pos[2], ground: 0.02, tint: '#ffffff', s: 1.3, ...extra,
});
const G = 0.02;
const A = (T, f, name, outfit, x, opts, z = -1.0, extra = {}) => actor(T, name, outfit, { blink: blinkAt(f, name.length + 4), headTilt: q(Math.sin(f * 0.08 + name.length) * 2, 1), ...opts }, [x, G + (opts.hop || 0), z], extra);
const SIT = (T, f, name, outfit, x, opts, z = -2.95) => actor(T, name, outfit, { pose: 'sit', blink: blinkAt(f, name.length + 4), ...opts }, [x, -0.04, z], { ground: 0.02, s: 1.38 });
export const actorsAt = (f, T) => {
  const out = [], S = shotAt(f);
  const hop = (a, b) => (f >= a && f < b ? Math.abs(Math.sin((f - a) / (b - a) * Math.PI * 3)) * 0.07 : 0);
  switch (S.id) {
    case 'hook': { const p = smooth(ramp(f, S.a + 55, S.a + 95));
      out.push(A(T, f, 'frank', FRANK_OLD, -35, { expr: p < 0.5 ? 'grin' : 'shock', L: 'hold', R: 'hold', look: 0.15 }, -1.1)); break; }
    case 'young': { const sw = Math.sin(f * 0.11) * 0.16;
      out.push(A(T, f, 'c1', C1, -22.15, { expr: 'smile', L: 'hold', R: 'hang', look: 0.4 }, -2.5));
      out.push(A(T, f, 'franky', FRANK_YOUNG, -20.85 + sw, { expr: 'grin', L: 'hold', R: 'hold', look: 0.2 }, -1.15)); break; }
    case 'stayed': { const idx = Math.min(2, Math.floor(ramp(f, S.a, S.b) * 3));
      const outfits = [FRANK_YOUNG, FRANK_MID, FRANK_OLD];
      out.push(A(T, f, 'frank' + idx, outfits[idx], -7, { expr: idx === 2 ? 'smile' : 'grin', L: 'hip', R: 'wave', look: 0.1 }, -1.15));
      out.push(A(T, f, 'c2', C2, -8.15, { expr: 'smile', L: 'clasp', R: 'clasp', look: 0.4 }, -2.5)); break; }
    case 'picnic':
      out.push(A(T, f, 'c1', C1, 5.95, { expr: 'grin', L: 'up', R: 'up', hop: hop(S.a + 30, S.b) }, -2.5));
      out.push(A(T, f, 'frankm', FRANK_MID, 6.95, { expr: 'beam', L: 'clasp', R: 'clasp', look: 0.35 }, -1.15));
      out.push(A(T, f, 'boss', BOSS, 8.05, { expr: 'grin', L: 'point', R: 'hang', look: -0.55 }, -1.5)); break;
    case 'believed':
      out.push(A(T, f, 'kid', KID, 22.05, { expr: 'beam', L: 'up', R: 'up', hop: hop(S.a + 40, S.b) }, -1.6, { s: 0.75 }));
      out.push(A(T, f, 'frank', FRANK_OLD, 20.85, { expr: 'grin', L: 'hold', R: 'hold', look: 0.4 }, -1.15)); break;
    case 'retire':
      out.push(A(T, f, 'c2', C2, 33.95, { expr: 'beam', L: 'up', R: 'up', hop: hop(S.a + 25, S.b) }, -2.5));
      out.push(A(T, f, 'frank', FRANK_OLD, 35, { expr: 'beam', L: 'hold', R: 'wave', look: 0.1 }, -1.15));
      out.push(A(T, f, 'boss', BOSS, 36.05, { expr: 'grin', L: 'hang', R: 'point', look: -0.5 }, -1.6)); break;
    case 'check':
      out.push(SIT(T, f, 'frank', FRANK_OLD, -35, { expr: 'nervous', L: 'hold', R: 'hold', look: 0.1 }, -2.95)); break;
    case 'shrunk':
      out.push(A(T, f, 'c1', C1, 47.95, { expr: 'nervous', L: 'clasp', R: 'clasp', look: 0.4 }, -2.6));
      out.push(A(T, f, 'frank', FRANK_OLD, 48.95, { expr: 'nervous', L: 'hold', R: 'hang', look: 0.45 }, -1.4));
      out.push(A(T, f, 'clerk', CLERK, 50.05, { expr: 'think', L: 'hold', R: 'point', look: -0.5 }, -2.2)); break;
    case 'back':
      out.push(A(T, f, 'c2', C2, 64.05, { expr: 'smile', L: 'hold', R: 'hang', look: -0.45 }, -1.7));
      out.push(A(T, f, 'frank', FRANK_OLD, 62.9, { expr: 'grin', L: 'hold', R: 'point', look: 0.45 }, -1.15)); break;
    case 'closer':
      out.push(A(T, f, 'kid', KID, 61.95, { expr: 'beam', L: 'wave', R: 'hang', hop: hop(S.a + 260, S.b) }, -2.2, { s: 0.75 }));
      out.push(A(T, f, 'frank', FRANK_OLD, 63, { expr: 'beam', L: 'hip', R: 'thumb' }, -1.1));
      out.push(A(T, f, 'c2', C2, 64.05, { expr: 'grin', L: 'hang', R: 'wave', look: -0.35 }, -2.2)); break;
  }
  return out;
};
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ground: 0.02, ...extra });
const star = (col) => (p) => { const pts = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 55 : 150; pts.push([300 + Math.cos(a) * r, 500 + Math.sin(a) * r]); } p.poly(pts, col, 12); };
export const fxAt = (f) => {
  const out = [], S = shotAt(f);
  if (S.id === 'closer' || S.id === 'retire') {
    const cx = ZONE[S.id];
    for (let i = 0; i < 6; i++) { const t = ((f * 0.025) + i / 6) % 1;
      out.push(FX('sp', star('#ffd94d'), [cx + Math.sin(i * 2.4) * 1.3, 2.5 + Math.cos(i * 1.7) * 0.55 + t * 0.35, -0.7], 0.14 + t * 0.12, { roll: q(t * 3, 1), alpha: 1 - t * 0.6 })); }
  }
  return out;
};
