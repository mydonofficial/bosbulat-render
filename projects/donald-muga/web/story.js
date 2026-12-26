// "He Lost 16-0 and Called It a Win" BosKartun vertical test reel.
// Subtitle-first timing from production/scenes.json; VO assembled per caption chunk.
// Director: locked-off camera per shot, one focal point, eased beats, MU = red club identity.
export const FPS = 30, TOTAL = 2648;
export const SHOTS = [
  { id: 's1', a: 0, b: 284, light: 'warm' }, { id: 's2', a: 285, b: 609, light: 'day' },
  { id: 's3', a: 610, b: 954, light: 'day' }, { id: 's4', a: 955, b: 1339, light: 'day' },
  { id: 's5', a: 1340, b: 1665, light: 'evening' }, { id: 's6', a: 1666, b: 2111, light: 'warm' },
  { id: 's7', a: 2112, b: 2348, light: 'day' }, { id: 's8', a: 2349, b: 2647, light: 'golden' },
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
// Locked-off camera per shot (anti-flicker). Zones: press -21, trophy -14, office -7, spend 0, match 7, stall 14, empty 21.
const CAM = {
  s1: [[-21, 1.95, 4.35], [-21, 1.42, -1], 44], s2: [[-14, 1.95, 4.35], [-14, 1.42, -1], 44],
  s3: [[-7, 1.95, 4.5], [-7, 1.42, -1], 44], s4: [[0, 2.0, 4.7], [0, 1.42, -1], 44],
  s5: [[7, 2.0, 4.9], [7, 1.42, -1], 44], s6: [[-21, 1.95, 4.7], [-21, 1.42, -1], 44],
  s7: [[14, 1.95, 4.5], [14, 1.42, -1], 44], s8: [[21, 1.95, 4.35], [21, 1.42, -1], 44],
};
export const camAt = (f) => { const S = shotAt(f); const [pos, look, fov] = CAM[S.id]; return { pos, look, fov, roll: 0, flash: 0 }; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const C = camAt(f); return { focus: dist(C.pos, C.look), cinf: 0 }; };
export const worldAt = (f) => {
  const S = shotAt(f), t = ramp(f, S.a, S.b);
  const W = { shot: S.id, t, poster: 0, score: 16, boardT: 0, dim: 0, screen: 0 };
  if (S.id === 's3') W.poster = smooth(ramp(f, 805, 875));
  if (S.id === 's4') W.screen = smooth(ramp(f, 970, 1050));
  if (S.id === 's5') { W.score = f < 1468 ? 0 : f < 1502 ? 4 : f < 1536 ? 9 : 16; W.dim = smooth(ramp(f, 1587, 1665)); }
  if (S.id === 's8') W.boardT = smooth(ramp(f, 2460, 2570));
  return W;
};
const DONALD = { outfit: 'suit', top: '#2456a6', pants: '#1d3a6e', bottom: 'trousers', shirt: '#ffffff', tie: '#c1272d', hairStyle: 'donald', hair: '#f2c230', shoes: '#1c1c22', shoeStyle: 'dress' };
const COACH = { outfit: 'sweater', top: '#2e7d5b', pants: '#2b2f3d', bottom: 'trousers', hairStyle: 'hair', hair: '#8a8a8a', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const SELLER = { outfit: 'suit', top: '#3a3f47', pants: '#3a3f47', bottom: 'trousers', shirt: '#f6f3ee', tie: '#8a9099', hairStyle: 'hair', hair: '#4a2c17', shoes: '#1c1c22', shoeStyle: 'dress' };
const INV1 = { outfit: 'suit', top: '#2b2f3d', pants: '#2b2f3d', bottom: 'trousers', shirt: '#f6f3ee', tie: '#2456a6', hairStyle: 'hair', hair: '#1e1714', shoes: '#1c1c22', shoeStyle: 'dress' };
const INV2 = { outfit: 'blazer', top: '#6a3a6e', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#3a3f47', skirtStyle: 'pencil', hairStyle: 'bun', hair: '#2e211d', shoes: '#222228', shoeStyle: 'heel' };
const INV3 = { outfit: 'suit', top: '#5c4a3a', pants: '#4a4238', bottom: 'trousers', shirt: '#f6f3ee', tie: '#b85c38', hairStyle: 'hair', hair: '#c9c9c9', shoes: '#2b1f1c', shoeStyle: 'dress' };
const REP1 = { outfit: 'blazer', top: '#0e7c86', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#3a3f47', skirtStyle: 'pencil', hairStyle: 'long', hair: '#7a3b1e', shoes: '#222228', shoeStyle: 'heel' };
const REP2 = { outfit: 'sweater', top: '#c7511f', pants: '#1d4a7a', bottom: 'trousers', jeans: true, hairStyle: 'hair', hair: '#1e1714', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
// MU = red jersey + white shorts (white trousers); bottom club = green jersey + yellow shorts
const MU1 = { outfit: 'sweater', top: '#c1272d', pants: '#ffffff', bottom: 'trousers', hairStyle: 'hair', hair: '#1e1714', shoes: '#1c1c22', shoeStyle: 'sneaker' };
const MU2 = { outfit: 'sweater', top: '#c1272d', pants: '#ffffff', bottom: 'trousers', hairStyle: 'hair', hair: '#8a4a22', shoes: '#1c1c22', shoeStyle: 'sneaker' };
const BOT1 = { outfit: 'sweater', top: '#1e8a4c', pants: '#f2c230', bottom: 'trousers', hairStyle: 'hair', hair: '#4a2c17', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const BOT2 = { outfit: 'sweater', top: '#1e8a4c', pants: '#f2c230', bottom: 'trousers', hairStyle: 'hair', hair: '#c98a3d', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const FAN1 = { outfit: 'sweater', top: '#c1272d', pants: '#2e3a4a', bottom: 'trousers', jeans: true, hairStyle: 'hair', hair: '#2e211d', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const FAN2 = { outfit: 'cardigan', top: '#b84a6e', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#3b3f52', skirtStyle: 'midi', hairStyle: 'long', hair: '#3a2a22', shoes: '#6a3a22', shoeStyle: 'boot' };
const actor = (T, name, outfit, opts, pos, extra = {}) => ({
  key: name + JSON.stringify(opts),
  draw: (p) => { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); },
  x: pos[0], y: pos[1], z: pos[2], ground: 0.02, tint: '#ffffff', ...extra,
});
const G = 0.02;
const A = (T, f, name, outfit, x, opts, z = -1.0, extra = {}) =>
  actor(T, name, outfit, { blink: blinkAt(f, name.length + 4), headTilt: q(Math.sin(f * 0.08 + name.length) * 1.6, 1), ...opts }, [x, G + (opts.hop || 0), z], extra);
export const actorsAt = (f, T) => {
  const out = [], S = shotAt(f);
  const hop = (a, b) => (f >= a && f < b ? Math.abs(Math.sin((f - a) / (b - a) * Math.PI * 3)) * 0.07 : 0);
  switch (S.id) {
    case 's1':
      out.push(A(T, f, 'donald', DONALD, -21, { expr: f < 145 ? 'grin' : 'smugsmile', L: 'hip', R: 'point' }, -0.9));
      out.push(A(T, f, 'rep1', REP1, -21.95, { expr: f < 145 ? 'neutral' : 'shock', L: 'hold', R: 'holdUp', look: 0.6 }, -1.2));
      out.push(A(T, f, 'rep2', REP2, -20.05, { expr: f < 145 ? 'neutral' : 'nervous', L: 'holdUp', R: 'hold', look: -0.6 }, -1.2));
      break;
    case 's2':
      out.push(A(T, f, 'donald', DONALD, -14.3, f < 471
        ? { expr: 'grin', L: 'hold', R: 'point', look: 0.5 }
        : { expr: 'grin', L: 'holdUp', R: 'holdUp', hop: hop(471, 560) }, -0.9));
      out.push(A(T, f, 'seller', SELLER, -12.95, { expr: 'smile', L: 'point', R: 'hang', look: -0.6 }, -1.1));
      break;
    case 's3':
      out.push(A(T, f, 'coach', COACH, -7.95, { expr: f < 830 ? 'nervous' : 'shock', L: 'point', R: 'holdUp', look: 0.6 }, -1.0));
      out.push(A(T, f, 'donald', DONALD, -6.05, { expr: f < 830 ? 'smirk' : 'smugsmile', L: 'hip', R: 'point', look: -0.4 }, -0.9));
      break;
    case 's4':
      out.push(A(T, f, 'donald', DONALD, 0, { expr: f < 1254 ? 'grin' : 'laugh', L: 'wave', R: 'point', hop: hop(1254, 1339) }, -0.9));
      out.push(A(T, f, 'mu1', MU1, -1.08, { expr: 'sleepy', L: 'hang', R: 'hang', look: 0.6 }, -1.1));
      out.push(A(T, f, 'mu2', MU2, 1.08, { expr: 'bored', L: 'cross', R: 'cross', look: -0.6 }, -1.1));
      break;
    case 's5': {
      const leave = smooth(ramp(f, 1535, 1665));
      out.push(A(T, f, 'mu1', MU1, 5.95, { expr: f < 1536 ? 'nervous' : 'shock', L: 'mouth', R: 'hang', look: 0.6 }, -1.0));
      out.push(A(T, f, 'mu2', MU2, 6.55, { expr: 'nervous', L: 'hang', R: 'mouth', look: 0.6 }, -1.3));
      out.push(A(T, f, 'bot1', BOT1, 7.85, { expr: 'grin', L: 'up', R: 'up', hop: hop(1468, 1560) }, -1.0));
      out.push(A(T, f, 'bot2', BOT2, 8.25, { expr: 'laugh', L: 'wave', R: 'point', hop: hop(1502, 1580), look: -0.5 }, -1.3));
      out.push(A(T, f, 'donald', DONALD, 7.2, { expr: f < 1468 ? 'grin' : f < 1536 ? 'nervous' : 'shock', L: 'point', R: 'point' }, -0.55, { s: 0.92 }));
      out.push(A(T, f, 'fan1', FAN1, 5.7 - leave * 1.3, { expr: 'sleepy', L: 'hang', R: 'hang', walk: leave > 0 && leave < 1 ? (f * 0.045) % 1 : undefined }, -2.6, { s: 0.85 }));
      out.push(A(T, f, 'fan2', FAN2, 8.15 + leave * 1.3, { expr: 'sleepy', L: 'hang', R: 'hang', walk: leave > 0 && leave < 1 ? (f * 0.045 + 0.5) % 1 : undefined }, -2.6, { s: 0.85 }));
      break; }
    case 's6': {
      const out1 = smooth(ramp(f, 1982, 2080)), out2 = smooth(ramp(f, 2000, 2098)), out3 = smooth(ramp(f, 2018, 2111));
      const wk = (t) => (t > 0 && t < 1 ? (f * 0.05) % 1 : undefined);
      out.push(A(T, f, 'donald', DONALD, -21, { expr: 'smugsmile', L: 'hip', R: 'point' }, -0.9));
      out.push(A(T, f, 'inv1', INV1, -22.1 - out1 * 1.7, { expr: 'stern', L: 'hang', R: 'hang', walk: wk(out1), look: 0.5 }, -1.2));
      out.push(A(T, f, 'inv2', INV2, -19.9 + out2 * 1.7, { expr: 'stern', L: 'hang', R: 'hang', walk: wk(out2), look: -0.5 }, -1.2));
      out.push(A(T, f, 'inv3', INV3, -21.9 - out3 * 2.0, { expr: 'bored', L: 'hang', R: 'hang', walk: wk(out3), look: 0.5 }, -1.7, { s: 0.94 }));
      break; }
    case 's7':
      out.push(A(T, f, 'donald', DONALD, 13.35, { expr: f < 2295 ? 'grin' : 'shock', L: 'wave', R: 'point', hop: hop(2272, 2330) }, -0.9));
      out.push(A(T, f, 'fan1', FAN1, 15.05, { expr: f < 2272 ? 'neutral' : 'laugh', L: 'point', R: 'hang', look: -0.6 }, -1.1));
      break;
    case 's8':
      out.push(A(T, f, 'donald', DONALD, 21.3, { expr: f < 2460 ? 'neutral' : 'sleepy', L: 'hang', R: 'hang', headTilt: f < 2460 ? 0 : 5 }, -0.9));
      break;
  }
  return out;
};
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ground: 0.02, ...extra });
const scarfDraw = (p) => {
  const g = p.g;
  g.fillStyle = '#c1272d'; g.strokeStyle = '#2b1f1c'; g.lineWidth = 10;
  g.beginPath(); g.roundRect(70, 400, 460, 120, 26); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.fillRect(96, 400, 34, 120); g.fillRect(470, 400, 34, 120);
  g.font = '900 84px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('MU', 300, 464);
  g.fillStyle = '#f2c230';
  for (let i = 0; i < 6; i++) { g.fillRect(78 + i * 8, 520, 5, 44); g.fillRect(478 + i * 8, 520, 5, 44); }
};
const hatDraw = (p) => {
  const g = p.g;
  g.fillStyle = '#c1272d'; g.strokeStyle = '#2b1f1c'; g.lineWidth = 10;
  g.beginPath(); g.arc(300, 520, 170, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(300, 528, 225, 42, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '900 76px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('MUGA', 300, 452);
};
const flatBallDraw = (p) => {
  const g = p.g;
  g.fillStyle = '#f6f1e7'; g.strokeStyle = '#2b1f1c'; g.lineWidth = 9;
  g.beginPath(); g.ellipse(300, 560, 150, 62, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#2b2f3d';
  g.beginPath(); g.ellipse(240, 548, 34, 20, 0.4, 0, 7); g.fill();
  g.beginPath(); g.ellipse(360, 566, 30, 17, -0.3, 0, 7); g.fill();
};
export const fxAt = (f) => {
  const out = [], S = shotAt(f);
  if (S.id === 's2' && f >= 471) {
    const sway = Math.sin((f - 471) * 0.09) * 0.05;
    out.push(FX('scarf', scarfDraw, [-14.3, 0.02 + Math.abs(Math.sin((f - 471) * 0.09)) * 0.05, -0.55], 0.8, { roll: q(sway, 3) }));
  }
  if (S.id === 's4') out.push(FX('flatball', flatBallDraw, [-0.85, -0.12, -0.6], 0.5));
  if (S.id === 's7' && f >= 2260) {
    const t = smooth(ramp(f, 2260, 2305));
    out.push(FX('mugahat', hatDraw,  [13.35, 2.35 - t * 1.3, -0.55], 0.52, { roll: q((1 - t) * 0.7, 3) }));
  }
  return out;
};
