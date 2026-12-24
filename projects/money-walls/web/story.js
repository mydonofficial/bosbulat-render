// "He Died Rich. His Kids Found the Money in the Walls" BosKartun vertical.
// Subtitle-first timing from production/scenes.json; VO fitted to scene windows.
export const FPS = 30, TOTAL = 2919;
export const SHOTS = [
  { id: 'hook', a: 0, b: 172, light: 'warm' }, { id: 'young', a: 173, b: 367, light: 'day' },
  { id: 'paycheck', a: 368, b: 522, light: 'day' }, { id: 'walls', a: 523, b: 702, light: 'day' },
  { id: 'small', a: 703, b: 892, light: 'warm' }, { id: 'broke', a: 893, b: 1061, light: 'warm' },
  { id: 'help', a: 1062, b: 1229, light: 'warm' }, { id: 'died', a: 1230, b: 1377, light: 'day' },
  { id: 'developer', a: 1378, b: 1541, light: 'day' }, { id: 'knock', a: 1542, b: 1698, light: 'day' },
  { id: 'pry', a: 1699, b: 1845, light: 'warm' }, { id: 'count', a: 1846, b: 2025, light: 'warm' },
  { id: 'sleeping', a: 2026, b: 2173, light: 'evening' }, { id: 'invested', a: 2174, b: 2332, light: 'day' },
  { id: 'inflation', a: 2333, b: 2517, light: 'day' }, { id: 'afraid', a: 2518, b: 2693, light: 'golden' },
  { id: 'closer', a: 2694, b: 2918, light: 'golden' },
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
  evening: { az: 35, el: 14, sky: '#8d90c4', ground: '#5c4a3e', hemi: 0.95, sun: '#ff9a5c', sunI: 2.2, fog: '#c9a68e', fogNear: 45, fogFar: 600, skyTop: '#4a4a86', skyHor: '#ffab72', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.08, vig: 0.26, shadowExt: 16 },
  golden: { az: 35, el: 18, sky: '#b8a8d8', ground: '#7a5c48', hemi: 1.1, sun: '#ffb46c', sunI: 2.7, fog: '#f0c49c', fogNear: 50, fogFar: 650, skyTop: '#7a76b8', skyHor: '#ffc98e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, vig: 0.22, shadowExt: 16 },
};
export const lightFor = (S) => ({ ...LIGHTS[S.light] });
// Locked-off camera per shot (anti-flicker lock). Zones: wall -14, kitchen -7, boxes 0, exterior 7, board 14.
const CAM = {
  hook: [[-14, 2.0, 6.7], [-14, 1.45, -1], 42], young: [[-7, 2.0, 6.5], [-7, 1.45, -1], 42],
  paycheck: [[-7.4, 2.0, 6.9], [-7.2, 1.45, -1], 43], walls: [[-7, 2.1, 8.3], [-7, 1.45, -1], 45],
  small: [[-7, 2.0, 6.5], [-7, 1.45, -1], 42], broke: [[-7, 2.0, 7.5], [-7, 1.45, -1], 44],
  help: [[-7, 2.0, 7.1], [-7, 1.45, -1], 43], died: [[0, 2.1, 7.7], [0, 1.45, -1], 44],
  developer: [[7, 2.2, 8.7], [7, 1.45, -1], 45], knock: [[-14, 2.0, 6.3], [-14, 1.45, -1], 42],
  pry: [[-14, 2.0, 6.7], [-14, 1.45, -1], 42], count: [[-7, 2.0, 7.3], [-7, 1.45, -1], 44],
  sleeping: [[-14, 2.0, 6.1], [-14, 1.45, -1], 42], invested: [[14, 2.1, 7.9], [14, 1.45, -1], 44],
  inflation: [[14, 2.1, 7.9], [14, 1.45, -1], 44], afraid: [[0, 2.0, 6.9], [0, 1.45, -1], 43],
  closer: [[-14, 2.1, 7.7], [-14, 1.45, -1], 44],
};
export const camAt = (f) => { const S = shotAt(f); const [pos, look, fov] = CAM[S.id]; return { pos, look, fov, roll: 0, flash: 0 }; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const C = camAt(f); return { focus: dist(C.pos, C.look), cinf: 0 }; };
export const worldAt = (f) => {
  const S = shotAt(f), t = ramp(f, S.a, S.b);
  const W = { shot: S.id, t, open: 0, fall: 0, chart: 0, shrink: 0, knock: 0 };
  if (S.id === 'hook') { W.open = 0.55 + smooth(ramp(f, S.a + 10, S.a + 70)) * 0.45; W.fall = ramp(f, S.a + 15, S.b); }
  if (S.id === 'knock') W.knock = Math.max(0, Math.sin((f - S.a) * 0.55)) * (f > S.a + 55 ? 1 : 0);
  if (S.id === 'pry') { W.open = smooth(ramp(f, S.a + 45, S.a + 105)); W.fall = ramp(f, S.a + 60, S.b); }
  if (['count', 'sleeping', 'closer'].includes(S.id)) { W.open = 1; W.fall = 1; }
  if (S.id === 'invested') W.chart = smooth(ramp(f, S.a + 30, S.b - 20));
  if (S.id === 'inflation') { W.chart = 1; W.shrink = smooth(ramp(f, S.a + 30, S.b - 25)); }
  return W;
};
const DAVID_Y = { outfit: 'sweater', top: '#7a4a2e', pants: '#3a3f47', bottom: 'trousers', hairStyle: 'hair', hair: '#4a2e1c', shoes: '#2b1f1c', shoeStyle: 'dress' };
const DAVID_O = { outfit: 'cardigan', top: '#5c6b5a', shirt: '#f6f1e7', pants: '#4a4238', bottom: 'trousers', hairStyle: 'hair', hair: '#c9c9c9', glasses: true, shoes: '#2b1f1c', shoeStyle: 'dress' };
const MARK = { outfit: 'sweater', top: '#2456a6', pants: '#2e3a4a', bottom: 'trousers', jeans: true, hairStyle: 'hair', hair: '#1e1714', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const SARAH = { outfit: 'cardigan', top: '#b84a6e', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#3b3f52', skirtStyle: 'midi', hairStyle: 'long', hair: '#7a3b1e', shoes: '#6a3a22', shoeStyle: 'boot' };
const DEV = { outfit: 'suit', top: '#2b2f3d', pants: '#2b2f3d', bottom: 'trousers', shirt: '#f6f3ee', tie: '#f2b733', hairStyle: 'hair', hair: '#c98a3d', shoes: '#1c1c22', shoeStyle: 'dress' };
const actor = (T, name, outfit, opts, pos, extra = {}) => ({
  key: name + JSON.stringify(opts),
  draw: (p) => { if (opts.pose === 'sit') { p.g.translate(300, 700); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); }
    else { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); } },
  x: pos[0], y: pos[1], z: pos[2], ground: 0.02, tint: '#ffffff', ...extra,
});
const G = 0.02;
const A = (T, f, name, outfit, x, opts, z = -1.0, extra = {}) => actor(T, name, outfit, { blink: blinkAt(f, name.length + 4), headTilt: q(Math.sin(f * 0.08 + name.length) * 2, 1), ...opts }, [x, G + (opts.hop || 0), z], extra);
const SIT = (T, f, name, outfit, x, opts, z = -2.95) => actor(T, name, outfit, { pose: 'sit', blink: blinkAt(f, name.length + 4), ...opts }, [x, -0.04, z], { ground: 0.02, s: 1.16 });
export const actorsAt = (f, T) => {
  const out = [], S = shotAt(f);
  const hop = (a, b) => (f >= a && f < b ? Math.abs(Math.sin((f - a) / (b - a) * Math.PI * 3)) * 0.07 : 0);
  switch (S.id) {
    case 'hook':
      out.push(A(T, f, 'mark', MARK, -15.35, { expr: 'shock', L: 'holdUp', R: 'holdUp', look: 0.6 }, -0.9));
      out.push(A(T, f, 'sarah', SARAH, -12.65, { expr: 'shock', L: 'mouth', R: 'hang', look: -0.6 }, -0.9));
      break;
    case 'young':
      out.push(SIT(T, f, 'davidY', DAVID_Y, -7.4, { expr: 'stern', L: 'hold', R: 'holdUp' }));
      break;
    case 'paycheck':
      out.push(A(T, f, 'davidY', DAVID_Y, -8.2, { expr: 'neutral', L: 'hold', R: 'holdUp', look: 0.5 }, -1.2));
      break;
    case 'walls':
      out.push(A(T, f, 'davidY', DAVID_Y, -7, { expr: 'smugsmile', L: 'point', R: 'point' }, -0.9));
      break;
    case 'small':
      out.push(SIT(T, f, 'davidO', DAVID_O, -7.4, { expr: 'sleepy', L: 'hold', R: 'hold' }));
      break;
    case 'broke':
      out.push(SIT(T, f, 'davidO', DAVID_O, -8.3, { expr: 'neutral', L: 'hold', R: 'hold' }));
      out.push(A(T, f, 'mark', MARK, -5.9, { expr: 'nervous', L: 'hang', R: 'hang', look: -0.6 }, -0.9));
      out.push(A(T, f, 'sarah', SARAH, -4.9, { expr: 'nervous', L: 'mouth', R: 'hang', look: -0.6 }, -1.2));
      break;
    case 'help':
      out.push(A(T, f, 'sarah', SARAH, -8.4, { expr: 'smile', L: 'hold', R: 'holdUp', look: 0.6 }, -0.9));
      out.push(A(T, f, 'davidO', DAVID_O, -6.2, { expr: 'smile', L: 'wave', R: 'hang', look: -0.6 }, -1.0));
      break;
    case 'died':
      out.push(A(T, f, 'mark', MARK, -1.3, { expr: 'sleepy', L: 'hold', R: 'hold' }, -0.9));
      out.push(A(T, f, 'sarah', SARAH, 1.2, { expr: 'sleepy', L: 'hold', R: 'hold' }, -1.1));
      break;
    case 'developer':
      out.push(A(T, f, 'dev', DEV, 8.7, { expr: 'grin', L: 'hold', R: 'thumb', propL: 'clipboard', look: -0.6 }, -0.9));
      out.push(A(T, f, 'mark', MARK, 5.6, { expr: 'think', L: 'chin', R: 'cross', look: 0.6 }, -1.0));
      out.push(A(T, f, 'sarah', SARAH, 6.6, { expr: 'nervous', L: 'hang', R: 'mouth', look: 0.6 }, -1.3));
      break;
    case 'knock':
      out.push(A(T, f, 'mark', MARK, -15.3, { expr: 'think', L: 'hang', R: 'holdUp', look: 0.6 }, -0.9));
      out.push(A(T, f, 'sarah', SARAH, -12.7, { expr: 'neutral', L: 'hang', R: 'hang', look: -0.6 }, -1.1));
      break;
    case 'pry':
      out.push(A(T, f, 'mark', MARK, -15.35, { expr: f < S.a + 60 ? 'stern' : 'shock', L: 'holdUp', R: 'holdUp', look: 0.6 }, -0.9));
      out.push(A(T, f, 'sarah', SARAH, -12.65, { expr: 'shock', L: 'mouth', R: 'up', look: -0.6, hop: hop(S.a + 70, S.b) }, -0.9));
      break;
    case 'count':
      out.push(SIT(T, f, 'markSit', MARK, -8.1, { expr: 'shock', L: 'holdUp', R: 'holdUp' }));
      out.push(SIT(T, f, 'sarahSit', SARAH, -6.1, { expr: 'shock', L: 'holdUp', R: 'hold' }));
      break;
    case 'sleeping':
      out.push(A(T, f, 'mark', MARK, -15.5, { expr: 'sleepy', L: 'hang', R: 'hang', look: 0.6 }, -1.2));
      out.push(A(T, f, 'sarah', SARAH, -12.5, { expr: 'sleepy', L: 'mouth', R: 'hang', look: -0.6 }, -1.2));
      break;
    case 'invested': case 'inflation':
      out.push(A(T, f, 'mark', MARK, 12.7, { expr: 'think', L: 'point', R: 'hang', look: 0.6 }, -0.9));
      out.push(A(T, f, 'sarah', SARAH, 15.3, { expr: 'nervous', L: 'mouth', R: 'hang', look: -0.6 }, -1.1));
      break;
    case 'afraid':
      out.push(A(T, f, 'sarah', SARAH, -0.9, { expr: 'smile', L: 'hold', R: 'hold' }, -0.9));
      out.push(A(T, f, 'mark', MARK, 1.0, { expr: 'smile', L: 'hang', R: 'thumb', look: -0.5 }, -1.1));
      break;
    case 'closer':
      out.push(A(T, f, 'mark', MARK, -15.35, { expr: 'grin', L: 'point', R: 'thumb', look: 0.4 }, -0.9));
      out.push(A(T, f, 'sarah', SARAH, -12.7, { expr: 'grin', L: 'wave', R: 'point', look: -0.4 }, -0.9));
      break;
  }
  return out;
};
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ground: 0.02, ...extra });
const star = (col) => (p) => { const pts = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 55 : 150; pts.push([300 + Math.cos(a) * r, 500 + Math.sin(a) * r]); } p.poly(pts, col, 12); };
export const fxAt = (f) => {
  const out = [], S = shotAt(f);
  if (['hook', 'pry', 'count', 'closer'].includes(S.id)) {
    for (let i = 0; i < 6; i++) { const t = ((f * 0.025) + i / 6) % 1;
      out.push(FX('sp', star('#ffd94d'), [-14 + Math.sin(i * 2.4) * 1.4, 2.2 + Math.cos(i * 1.7) * 0.6 + t * 0.4, -0.7], 0.15 + t * 0.13, { roll: q(t * 3, 1), alpha: 1 - t * 0.6 })); }
  }
  return out;
};
