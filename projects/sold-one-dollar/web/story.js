// "He Sold His Company for $1. It Made Him Rich." BosKartun vertical.
// Subtitle-first timing from production/scenes.json; VO fitted to scene windows (~138 wpm).
export const FPS = 30, TOTAL = 2162;
export const SHOTS = [
  { id: 'hook', a: 0, b: 206, light: 'warm' }, { id: 'built', a: 207, b: 469, light: 'day' },
  { id: 'debt', a: 470, b: 700, light: 'warm' }, { id: 'buyers', a: 701, b: 918, light: 'day' },
  { id: 'investor', a: 919, b: 1176, light: 'warm' }, { id: 'land', a: 1177, b: 1442, light: 'day' },
  { id: 'later', a: 1443, b: 1652, light: 'golden' }, { id: 'twist', a: 1653, b: 1871, light: 'warm' },
  { id: 'closer', a: 1872, b: 2161, light: 'golden' },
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
// Locked-off camera per shot (anti-flicker lock). Zones: factory -21, boardroom -7, debt board 7, exterior 21.
const CAM = {
  hook: [[-7, 2.0, 5.9], [-7, 1.6, -1], 42], built: [[-21, 2.1, 6.9], [-21, 1.6, -1], 44],
  debt: [[7, 2.0, 6.2], [7, 1.6, -1], 43], buyers: [[-21, 2.1, 6.9], [-21, 1.6, -1], 44],
  investor: [[-7, 2.0, 6.2], [-7, 1.6, -1], 43], land: [[21, 2.2, 7.3], [21, 1.6, -1], 45],
  later: [[-21, 2.1, 6.9], [-21, 1.6, -1], 44], twist: [[-7, 2.0, 6.1], [-7, 1.6, -1], 42],
  closer: [[21, 2.1, 7.1], [21, 1.6, -1], 44],
};
export const camAt = (f) => { const S = shotAt(f); const [pos, look, fov] = CAM[S.id]; return { pos, look, fov, roll: 0, flash: 0 }; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const C = camAt(f); return { focus: dist(C.pos, C.look), cinf: 0 }; };
export const worldAt = (f) => {
  const S = shotAt(f), t = ramp(f, S.a, S.b);
  const W = { shot: S.id, t, coin: 0, coinSpin: 0, debt: 0, envelope: 0, angles: [0.6, 2.1, 4.0], boxes: 0 };
  if (S.id === 'hook') { // coin slides Robert -> investor with ease-out, spin settles
    const p = ramp(f, S.a + 25, S.a + 95); W.coin = 1 - (1 - p) ** 3;
    W.coinSpin = W.coin * Math.PI * 4 + (p >= 1 ? Math.sin((f - S.a - 95) * 0.35) * Math.exp(-(f - S.a - 95) * 0.06) * 0.5 : 0);
  }
  if (S.id === 'twist' || S.id === 'investor') { W.coin = 1; W.coinSpin = Math.PI * 4; }
  if (S.id === 'built') { // machines stop one by one, ease-out halt
    W.angles = [0, 1, 2].map((i) => { const stop = 120 + i * 50, tt = f - S.a;
      if (tt < stop - 40) return 0.16 * tt + i * 1.7;
      const p = clamp((tt - (stop - 40)) / 40); return 0.16 * (stop - 40) + 6.4 * (p - p * p / 2) + i * 1.7; });
  }
  if (S.id === 'later') { W.angles = [0, 1, 2].map((i) => 0.18 * (f - S.a) + i * 1.7); W.boxes = ((f - S.a) * 0.012) % 1;
    const p = ramp(f, S.a + 95, S.a + 155); W.envelope = 1 - (1 - p) ** 3; }
  if (S.id === 'debt') W.debt = smooth(ramp(f, S.a + 35, S.b - 35));
  return W;
};
// New cast: Robert (older, grey hair, suit+glasses), young investor, buyer, 3 workers (incl. woman in skirt). No blush.
const ROBERT = { outfit: 'suit', top: '#3d4a5c', pants: '#333e4e', bottom: 'trousers', shirt: '#f6f1e7', tie: '#8a2f3a', hairStyle: 'hair', hair: '#c9c9c9', glasses: true, shoes: '#2b1f1c', shoeStyle: 'dress' };
const INVESTOR = { outfit: 'suit', top: '#1f3a6e', pants: '#1c335f', bottom: 'trousers', shirt: '#ffffff', tie: '#f2b733', hairStyle: 'hair', hair: '#1e1714', shoes: '#1c1c22', shoeStyle: 'dress' };
const BUYER = { outfit: 'suit', top: '#2b2f3d', pants: '#2b2f3d', bottom: 'trousers', shirt: '#f6f3ee', tie: '#b8282b', hairStyle: 'hair', hair: '#c98a3d', shoes: '#1c1c22', shoeStyle: 'dress' };
const W1 = { outfit: 'sweater', top: '#1f7a72', pants: '#2e3a4a', bottom: 'trousers', jeans: true, hairStyle: 'hair', hair: '#241a12', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const W2 = { outfit: 'cardigan', top: '#d9a03c', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#5a3a6e', skirtStyle: 'midi', hairStyle: 'bun', hair: '#3a2415', shoes: '#6a3a22', shoeStyle: 'flat' };
const W3 = { outfit: 'sweater', top: '#b85c38', pants: '#4a4238', bottom: 'trousers', hairStyle: 'hair', hair: '#6e4525', shoes: '#3a2c20', shoeStyle: 'sneaker' };
const actor = (T, name, outfit, opts, pos, extra = {}) => ({
  key: name + JSON.stringify(opts),
  draw: (p) => { if (opts.pose === 'sit') { p.g.translate(300, 700); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); }
    else { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); } },
  x: pos[0], y: pos[1], z: pos[2], ground: 0.02, tint: '#ffffff', ...extra,
});
const G = 0.02;
const A = (T, f, name, outfit, x, opts, z = -1.0, extra = {}) => actor(T, name, outfit, { blink: blinkAt(f, name.length + 4), headTilt: q(Math.sin(f * 0.08 + name.length) * 2, 1), ...opts }, [x, G + (opts.hop || 0), z], extra);
// Seated staging reused from money-walls (proven): seat canvas y=700 scale1.12, world y=-0.04, s=1.16, chairs offset back.
const SIT = (T, f, name, outfit, x, opts, z = -2.95) => actor(T, name, outfit, { pose: 'sit', blink: blinkAt(f, name.length + 4), ...opts }, [x, -0.04, z], { ground: 0.02, s: 1.16 });
export const actorsAt = (f, T) => {
  const out = [], S = shotAt(f);
  const hop = (a, b) => (f >= a && f < b ? Math.abs(Math.sin((f - a) / (b - a) * Math.PI * 3)) * 0.07 : 0);
  switch (S.id) {
    case 'hook': // seated boardroom, coin slides; workers confused behind
      out.push(A(T, f, 'w1', W1, -8.45, { expr: 'nervous', L: 'mouth', R: 'hang', look: 0.5 }, -3.9));
      out.push(A(T, f, 'w2', W2, -7.0, { expr: 'shock', L: 'mouth', R: 'mouth', look: 0 }, -3.55));
      out.push(A(T, f, 'w3', W3, -5.55, { expr: 'nervous', L: 'hang', R: 'mouth', look: -0.5 }, -3.9));
      out.push(SIT(T, f, 'robert', ROBERT, -7.85, { expr: 'smugsmile', L: 'hold', R: 'point', look: 0.6 }));
      out.push(SIT(T, f, 'investor', INVESTOR, -6.15, { expr: f < S.a + 95 ? 'think' : 'shock', L: 'hold', R: 'hang', look: -0.6 }));
      break;
    case 'built': // Robert proud -> worried as machines stop; workers at machines
      out.push(A(T, f, 'robert', ROBERT, -21, { expr: f < S.a + 110 ? 'grin' : 'nervous', L: 'hip', R: f < S.a + 110 ? 'thumb' : 'hang' }, -0.9));
      out.push(A(T, f, 'w1', W1, -21.9, { expr: f < S.a + 120 ? 'smile' : 'sleepy', L: 'hold', R: 'hold', look: 0.4 }, -2.0));
      out.push(A(T, f, 'w2', W2, -20.1, { expr: f < S.a + 170 ? 'smile' : 'sleepy', L: 'hold', R: 'hold', look: -0.4 }, -2.0));
      break;
    case 'debt':
      out.push(A(T, f, 'robert', ROBERT, 6.05, { expr: 'nervous', L: 'mouth', R: 'point', look: 0.6 }, -0.9));
      out.push(A(T, f, 'w2', W2, 8.2, { expr: 'shock', L: 'mouth', R: 'hang', look: -0.5 }, -1.2));
      break;
    case 'buyers':
      out.push(A(T, f, 'buyer', BUYER, -19.55, { expr: 'smirk', L: 'hold', R: 'point', propL: 'clipboard', look: -0.6 }, -0.9));
      out.push(A(T, f, 'w1', W1, -22.3, { expr: 'sleepy', L: 'hang', R: 'hang', look: 0.5 }, -1.4));
      out.push(A(T, f, 'w2', W2, -21.35, { expr: 'nervous', L: 'mouth', R: 'hang', look: 0.4 }, -1.7));
      out.push(A(T, f, 'w3', W3, -20.45, { expr: 'sleepy', L: 'cross', R: 'cross', look: 0.3 }, -2.0));
      break;
    case 'investor': { // handshake behind table; workers lift heads + hop at the reveal
      const up = f > S.a + 130;
      out.push(A(T, f, 'w1', W1, -8.45, { expr: up ? 'grin' : 'nervous', L: up ? 'up' : 'hang', R: up ? 'up' : 'hang', hop: hop(S.a + 130, S.a + 190) }, -3.9));
      out.push(A(T, f, 'w2', W2, -7.0, { expr: up ? 'beam' : 'shock', L: up ? 'up' : 'mouth', R: up ? 'up' : 'mouth', hop: hop(S.a + 140, S.a + 200) }, -3.55));
      out.push(A(T, f, 'w3', W3, -5.55, { expr: up ? 'grin' : 'nervous', L: up ? 'up' : 'hang', R: up ? 'up' : 'hang', hop: hop(S.a + 150, S.a + 210) }, -3.9));
      out.push(A(T, f, 'robert', ROBERT, -7.42, { expr: 'grin', L: 'hang', R: 'point', look: 0.6 }, -1.45));
      out.push(A(T, f, 'investor', INVESTOR, -6.58, { expr: 'grin', L: 'point', R: 'hang', look: -0.6 }, -1.45));
      break; }
    case 'land': // exterior, Robert holds deed folder
      out.push(A(T, f, 'robert', ROBERT, 20.15, { expr: 'smugsmile', L: 'hold', R: 'point', propL: 'clipboard', look: 0.5 }, -0.9));
      out.push(A(T, f, 'investor', INVESTOR, 21.95, { expr: 'smile', L: 'hang', R: 'thumb', look: -0.5 }, -1.1));
      break;
    case 'later': // factory profitable, Robert collects rent envelope
      out.push(A(T, f, 'robert', ROBERT, -19.55, { expr: 'grin', L: 'hold', R: 'hold', look: -0.4 }, -0.9));
      out.push(A(T, f, 'w1', W1, -22.45, { expr: 'grin', L: 'hold', R: 'hold', look: 0.4, hop: hop(S.a + 150, S.b) }, -2.0));
      out.push(A(T, f, 'w2', W2, -21.55, { expr: 'beam', L: 'wave', R: 'hold', hop: hop(S.a + 160, S.b) }, -2.2));
      break;
    case 'twist': // Robert standing points at coin; investor seated nods
      out.push(A(T, f, 'w2', W2, -8.75, { expr: 'smile', L: 'hang', R: 'hang', look: 0.5 }, -3.9));
      out.push(SIT(T, f, 'investor', INVESTOR, -6.15, { expr: 'smugsmile', L: 'hold', R: 'thumb', look: -0.6 }));
      out.push(A(T, f, 'robert', ROBERT, -7.95, { expr: 'grin', L: 'hip', R: 'point', look: 0.6 }, -1.5));
      break;
    case 'closer':
      out.push(A(T, f, 'w1', W1, 19.5, { expr: 'grin', L: 'wave', R: 'hang', hop: hop(S.a + 60, S.b) }, -1.6));
      out.push(A(T, f, 'w2', W2, 22.6, { expr: 'beam', L: 'hang', R: 'wave', hop: hop(S.a + 80, S.b) }, -1.6));
      out.push(A(T, f, 'robert', ROBERT, 20.35, { expr: 'grin', L: 'hang', R: 'wave' }, -0.9));
      out.push(A(T, f, 'investor', INVESTOR, 21.75, { expr: 'grin', L: 'wave', R: 'thumb', look: -0.3 }, -1.0));
      break;
  }
  return out;
};
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ground: 0.02, ...extra });
const star = (col) => (p) => { const pts = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 55 : 150; pts.push([300 + Math.cos(a) * r, 500 + Math.sin(a) * r]); } p.poly(pts, col, 12); };
export const fxAt = (f) => {
  const out = [], S = shotAt(f);
  const cx = { hook: -7, investor: -7, later: -21, closer: 21 }[S.id];
  if (cx !== undefined) {
    for (let i = 0; i < 6; i++) { const t = ((f * 0.025) + i / 6) % 1;
      out.push(FX('sp', star('#ffd94d'), [cx + Math.sin(i * 2.4) * 1.4, 2.4 + Math.cos(i * 1.7) * 0.6 + t * 0.4, -0.7], 0.15 + t * 0.13, { roll: q(t * 3, 1), alpha: 1 - t * 0.6 })); }
  }
  return out;
};
