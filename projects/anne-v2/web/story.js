// "Nobody Promotes the Quiet Worker" — BosKartun adaptation (locked v9 characters + anti-flicker rules, 2026-12-19).
// English VO 48.36 s; TOTAL 1460 = ceil((48.36 + 0.3 tail) * 30).
// Shot boundaries synced to work/phrases.json (silence-align).
export const FPS = 30, TOTAL = 1460;
export const SHOTS = [
  { id: 'hookAnne', a: 0, b: 64, light: 'day' },
  { id: 'hookPromo', a: 65, b: 140, light: 'day' },
  { id: 'early', a: 141, b: 200, light: 'day' },
  { id: 'fix', a: 201, b: 255, light: 'day' },
  { id: 'late', a: 256, b: 308, light: 'evening' },
  { id: 'meetingIn', a: 309, b: 362, light: 'day' },
  { id: 'managerSays', a: 363, b: 408, light: 'day' },
  { id: 'anneWho', a: 409, b: 468, light: 'day' },
  { id: 'problem', a: 469, b: 540, light: 'day' },
  { id: 'excellent', a: 541, b: 592, light: 'day' },
  { id: 'invisible', a: 593, b: 650, light: 'day' },
  { id: 'changed', a: 651, b: 695, light: 'day' },
  { id: 'friday', a: 696, b: 750, light: 'day' },
  { id: 'emailFly', a: 751, b: 824, light: 'day' },
  { id: 'wins', a: 825, b: 865, light: 'day' },
  { id: 'solved', a: 866, b: 908, light: 'day' },
  { id: 'nextUp', a: 909, b: 960, light: 'day' },
  { id: 'speakFirst', a: 961, b: 1030, light: 'day' },
  { id: 'voices', a: 1031, b: 1115, light: 'day' },
  { id: 'miss1', a: 1116, b: 1168, light: 'golden' },
  { id: 'miss2', a: 1169, b: 1240, light: 'golden' },
  { id: 'sixMonths', a: 1241, b: 1300, light: 'day' },
  { id: 'ready', a: 1301, b: 1385, light: 'golden' },
  { id: 'seen', a: 1386, b: 1459, light: 'golden' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31; return ((f + seed * 13) % per) < 2 ? 1 : 0; };

export const LIGHTS = {
  day: { az: 125, el: 48, sky: '#cfe4f7', ground: '#8a8262', hemi: 1.25, sun: '#fff1dc', sunI: 2.4, fog: '#d7e6f5', fogNear: 55, fogFar: 700,
    skyTop: '#3f80d4', skyHor: '#cfe6f7', sat: 1.1, vig: 0.16, shadowExt: 16 },
  evening: { az: 35, el: 14, sky: '#8d90c4', ground: '#5c4a3e', hemi: 0.95, sun: '#ff9a5c', sunI: 2.2, fog: '#c9a68e', fogNear: 45, fogFar: 600,
    skyTop: '#4a4a86', skyHor: '#ffab72', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.08, gain: '#ffe8d8', vig: 0.26, shadowExt: 16 },
  golden: { az: 35, el: 18, sky: '#b8a8d8', ground: '#7a5c48', hemi: 1.1, sun: '#ffb46c', sunI: 2.7, fog: '#f0c49c', fogNear: 50, fogFar: 650,
    skyTop: '#7a76b8', skyHor: '#ffc98e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, gain: '#fff2e2', vig: 0.22, shadowExt: 16 },
};
export const lightFor = (S) => ({ ...LIGHTS[S.light] });

// ---------- cameras: gliding keys per shot ----------
const K = (f, x, y, z, lx, ly, fov, roll = 0) => ({ f, pos: [x, y, z], look: [lx, ly, -1], fov, roll });
const CAMS = {
  hookAnne: [K(0, -12.2, 1.9, 5.6, -14, 1.5, 38), K(64, -15.8, 1.75, 7.0, -14, 1.45, 42, -1.5)],
  hookPromo: [K(65, -4.6, 2.0, 7.6, -7, 1.6, 42), K(140, -9.4, 2.5, 9.6, -7.4, 1.8, 45, 1.5)],
  early: [K(141, -17.5, 1.8, 6.4, -14.5, 1.5, 40), K(200, -13.2, 2.1, 7.8, -13.6, 1.6, 43, -1)],
  fix: [K(201, -2.6, 1.8, 6.2, -4.6, 1.3, 40), K(255, -6.4, 2.2, 8.0, -4.8, 1.4, 43, 1.5)],
  late: [K(256, -12.0, 1.7, 5.8, -14, 1.4, 38), K(308, -15.6, 1.9, 7.4, -14, 1.45, 42, -2)],
  meetingIn: [K(309, -3.4, 2.2, 8.8, 0, 1.6, 44), K(362, 3.2, 2.4, 9.4, 0.2, 1.7, 45, 1)],
  managerSays: [K(363, 2.6, 1.9, 6.0, 1.2, 1.55, 38), K(408, -0.6, 1.8, 6.8, 0.9, 1.5, 41, -1.5)],
  anneWho: [K(409, -2.2, 1.8, 6.4, -1.6, 1.45, 39), K(468, -4.8, 2.1, 8.2, -1.4, 1.5, 43, 1.5)],
  problem: [K(469, 4.2, 2.0, 7.6, 6.5, 1.6, 42), K(540, 8.8, 2.4, 9.4, 6.5, 1.7, 45, -1)],
  excellent: [K(541, -11.6, 1.9, 6.2, -14, 1.5, 39), K(592, -14.8, 2.2, 8.2, -13.8, 1.6, 43, 1)],
  invisible: [K(593, 4.6, 1.9, 6.8, 6.5, 1.5, 40), K(650, 8.6, 2.3, 8.8, 6.6, 1.6, 44, -1.5)],
  changed: [K(651, -12.4, 1.8, 5.8, -14, 1.5, 38), K(695, -15.4, 2.2, 7.6, -13.9, 1.65, 42, 1)],
  friday: [K(696, 9.6, 2.0, 7.2, 11.6, 1.7, 41), K(750, 13.4, 2.3, 8.8, 12, 1.8, 44, -1)],
  emailFly: [K(751, 9.8, 2.3, 10.6, 8.6, 1.85, 46), K(824, 3.6, 2.4, 10.8, 3.4, 1.85, 46, 1.5)],
  wins: [K(825, 11.8, 1.9, 6.4, 13.6, 1.8, 40), K(865, 14.8, 2.1, 7.6, 13.7, 1.85, 42, -1)],
  solved: [K(866, 14.8, 2.1, 7.6, 13.7, 1.8, 42), K(908, 12.0, 1.9, 6.6, 13.6, 1.75, 40, 1)],
  nextUp: [K(909, 12.0, 1.9, 6.6, 13.6, 1.8, 40), K(960, 15.2, 2.4, 8.6, 13.8, 1.9, 44, -1.5)],
  speakFirst: [K(961, -3.0, 2.0, 7.8, -1.2, 1.55, 41), K(1030, 1.8, 2.2, 8.8, -0.6, 1.6, 44, 1)],
  voices: [K(1031, 3.4, 2.3, 9.6, 0, 1.7, 45), K(1115, -3.6, 2.5, 10.4, 0, 1.8, 46, -1)],
  miss1: [K(1116, -11.8, 1.9, 6.0, -14, 1.6, 39), K(1168, -15.0, 2.3, 8.0, -13.9, 1.7, 43, 1)],
  miss2: [K(1169, -15.0, 2.3, 8.0, -13.9, 1.7, 43), K(1240, -10.6, 2.8, 11.0, -12.6, 1.9, 46, -1.5)],
  sixMonths: [K(1241, 14.8, 2.0, 7.6, 18, 1.7, 42), K(1300, 20.8, 2.5, 9.8, 18.1, 1.9, 45, 1)],
  ready: [K(1301, 15.6, 1.9, 6.6, 18, 1.65, 40), K(1385, 20.4, 2.6, 9.6, 18.1, 1.9, 45, -1)],
  seen: [K(1386, 20.4, 2.6, 9.6, 18.1, 1.9, 45), K(1459, 12.8, 4.2, 15.5, 16.8, 2.1, 47, 1.5)],
};
export const camAt = (f) => {
  // STABILITY LOCK (BosKartun, yarman 2026-12-19): one locked-off camera per shot,
  // cut between static angles. No glide/roll/sway/push-in (camera motion made
  // thin architecture lines crawl/flicker and hurt yarman's eyes).
  const S = shotAt(f), Ks = CAMS[S.id], a = Ks[0], b = Ks[Ks.length - 1];
  // midpoint composition of original glide, widened where midpoint would crop cast/board
  const WIDE = { hookAnne: [[-14.2, 1.9, 8.6], [-14.2, 1.5, -1], 42], hookPromo: [[-7.2, 2.2, 11.2], [-7.2, 1.7, -1], 44],
    wins: [[13.6, 2.0, 10.6], [13.6, 1.6, -1], 44], solved: [[13.6, 2.0, 10.6], [13.6, 1.6, -1], 44],
    nextUp: [[13.6, 2.1, 11.0], [13.6, 1.65, -1], 44], emailFly: [[6.4, 2.4, 12.4], [6.2, 1.8, -1], 46] };
  if (WIDE[S.id]) { const [pos, look, fov] = WIDE[S.id]; return { pos, look, fov, roll: 0, flash: 0 }; }
  return { pos: lerp3(a.pos, b.pos, 0.5), look: lerp3(a.look, b.look, 0.5), fov: lerp(a.fov, b.fov, 0.5), roll: 0, flash: 0 };
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const C = camAt(f); return { focus: dist(C.pos, C.look), cinf: 0 }; };

// ---------- world state ----------
export const worldAt = (f) => {
  const W = { paper: 1, clock: 7, clockLabel: '', lamp: 0, email: -1, board: 0, spot: 0, spotX: -14,
    confetti: 0, trophy: 0.7, glass: 0.08, chart: 0.4, friday: 0, bulb: 0 };
  if (f >= 141 && f < 201) { W.clock = 7; W.clockLabel = '7 AM'; }
  if (f >= 256 && f < 309) { W.clock = 21; W.clockLabel = '9 PM'; W.lamp = 1; }
  if (f >= 309) W.chart = 0.4 + ramp(f, 320, 420) * 0.6;
  if (f >= 469 && f < 651) W.glass = 0.08 + ramp(f, 480, 560) * 0.08;
  if (f >= 651) W.bulb = ramp(f, 655, 685) * (f < 760 ? 1 : 0);
  if (f >= 696) { W.friday = ramp(f, 700, 735); }
  if (f >= 751 && f < 830) W.email = ramp(f, 755, 820);
  if (f >= 825) W.board = ramp(f, 828, 850) + ramp(f, 868, 890) + ramp(f, 912, 935);
  if (f >= 1116 && f < 1241) { W.spot = ramp(f, 1120, 1150); W.spotX = -14; }
  if (f >= 1241) { W.trophy = 0.7 + ramp(f, 1250, 1295) * 0.55; W.spot = ramp(f, 1260, 1300); W.spotX = 18; }
  if (f >= 1386) W.confetti = ramp(f, 1395, 1435);
  W.paper = f < 651 ? 1 : 0.55;
  return W;
};

// ---------- cast ----------
const ANNE = { outfit: 'blazer', top: '#0e7c86', shirt: '#fdf6ec', bottom: 'skirt', skirt: '#3a3f47', skirtStyle: 'pencil', hairStyle: 'bun', hair: '#3a2a22', shoes: '#222228', shoeStyle: 'heel' };
const MANAGER = { outfit: 'suit', top: '#2b2f3d', pants: '#2b2f3d', bottom: 'trousers', shirt: '#f6f3ee', tie: '#b8282b', hairStyle: 'hair', hair: '#4a4a52', glasses: true, shoes: '#2b1f1c', shoeStyle: 'dress' };
const CW1 = { outfit: 'sweater', top: '#e07b2e', pants: '#1d4a7a', bottom: 'trousers', jeans: true, hairStyle: 'hair', hair: '#1e1714', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const CW2 = { outfit: 'cardigan', top: '#b84a6e', shirt: '#f6f3ee', bottom: 'skirt', skirt: '#3b3f52', skirtStyle: 'midi', hairStyle: 'bun', hair: '#5a3b2a', shoes: '#6a3a22', shoeStyle: 'boot' };
const CW3 = { outfit: 'suit', top: '#5b3c8f', pants: '#46306e', bottom: 'trousers', shirt: '#f6f3ee', tie: '#f2b733', hairStyle: 'hair', hair: '#c98a3d', shoes: '#1c1c22', shoeStyle: 'dress' };
const CW4 = { outfit: 'sweater', top: '#3f8f6f', pants: '#2e3a4a', bottom: 'trousers', hairStyle: 'long', hair: '#7a3b1e', shoes: '#f7f5f0', shoeStyle: 'sneaker' };
const actor = (T, name, outfit, opts, pos, extra = {}) => ({
  key: name + JSON.stringify(opts),
  // Seated-legs gate (2026-12-23): sit origin is the seat, legs extend BELOW it.
  // Standing draw (translate 975) clipped seated legs off the 1000-unit card.
  // Seated: seat at y=700, scale 1.12 -> head ~12, shoe sole ~958, both inside card.
  draw: (p) => { if (opts.pose === 'sit') { p.g.translate(300, 700); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); }
    else { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); } },
  x: pos[0], y: pos[1], z: pos[2], ground: 0.02, tint: '#ffffff', ...extra,
});
const G = 0.02;
const anne = (T, f, x, opts, z = -0.9, extra = {}) => actor(T, 'anne', ANNE,
  { headTilt: q(Math.sin(f * 0.09) * 2.5, 1), blink: blinkAt(f, 3), ...opts }, [x, G + (opts.hop || 0) + (opts.yOff || 0), z], extra);
const mgr = (T, f, x, opts, z = -1.1) => actor(T, 'mgr', MANAGER, { blink: blinkAt(f, 5), ...opts }, [x, G, z]);
const cw = (T, f, name, outfit, x, opts, z = -1.2, extra = {}) => actor(T, name, outfit, { blink: blinkAt(f, name.length + 6), ...opts }, [x, G, z], extra);
export const actorsAt = (f, T) => {
  const out = [], S = shotAt(f);
  const hop = (a, b) => (f >= a && f < b ? Math.abs(Math.sin((f - a) / (b - a) * Math.PI * 3)) * 0.09 : 0);
  switch (S.id) {
    case 'hookAnne':
      out.push(actor(T, 'anneSit', ANNE, { pose: 'sit', expr: 'stern', L: 'holdUp', R: 'holdUp', blink: blinkAt(f, 3) }, [-14.35, -0.04, -2.95], { ground: 0.02 }));
      out.push(cw(T, f, 'cw1', CW1, -15.9, { expr: 'laugh', L: 'wave', R: 'hang' }, -1.1));
      break;
    case 'hookPromo':
      out.push(cw(T, f, 'cw3', CW3, -7.6, { expr: 'beam', L: 'up', R: 'up', hop: hop(80, 135) }, -0.9));
      out.push(mgr(T, f, -5.7, { expr: 'grin', L: 'point', R: 'thumb' }));
      out.push(cw(T, f, 'cw2', CW2, -9.5, { expr: 'laugh', L: 'wave', R: 'wave' }));
      out.push(anne(T, f, -11.6, { expr: 'nervous', L: 'mouth', R: 'hang', look: 0.7 }, -1.4));
      break;
    case 'early':
      out.push(anne(T, f, -17 + ramp(f, 141, 198) * 2.6, { expr: 'smile', L: 'hold', R: 'hold', propR: 'coffee', walk: q((f % 24) / 24, 3) }));
      break;
    case 'fix':
      out.push(anne(T, f, -4.9, { expr: 'stern', L: 'hold', R: 'holdUp', propR: 'wrench', look: 0.4 }));
      out.push(cw(T, f, 'cw4', CW4, -2.9, { expr: 'shock', L: 'mouth', R: 'hang' }));
      break;
    case 'late':
      out.push(actor(T, 'anneSit', ANNE, { pose: 'sit', expr: 'sleepy', L: 'holdUp', R: Math.sin(f * 0.7) > 0 ? 'holdUp' : 'hold', blink: blinkAt(f, 3) }, [-14.35, -0.04, -2.95], { ground: 0.02 }));
      break;
    case 'meetingIn':
      out.push(mgr(T, f, 1.6, { expr: 'neutral', L: 'hold', R: 'point', propL: 'clipboard' }));
      out.push(cw(T, f, 'cw1', CW1, -0.6, { expr: 'smile', L: 'hang', R: 'wave' }, -1.7));
      out.push(cw(T, f, 'cw3', CW3, 3.4, { expr: 'smugsmile', L: 'hip', R: 'thumb' }, -1.6));
      out.push(anne(T, f, -2.4, { expr: 'nervous', L: 'hang', R: 'hang', look: 0.5 }, -1.5));
      break;
    case 'managerSays':
      out.push(mgr(T, f, 1.2, { expr: 'think', L: 'chin', R: 'cross', look: -0.4 }));
      out.push(cw(T, f, 'cw1', CW1, 3.1, { expr: 'bored', L: 'cross', R: 'cross' }, -1.6));
      break;
    case 'anneWho':
      out.push(anne(T, f, -1.8, { expr: 'shock', L: 'mouth', R: 'hang' }));
      out.push(mgr(T, f, 1.4, { expr: 'bored', L: 'hang', R: 'hang', look: 0.6 }, -1.6));
      out.push(cw(T, f, 'cw2', CW2, -3.8, { expr: 'neutral', L: 'hang', R: 'hold', propR: 'coffee' }, -1.5));
      break;
    case 'problem':
      out.push(anne(T, f, 6.5, { expr: 'nervous', L: 'hold', R: 'hold', propR: 'clipboard' }, -1.5, { alpha: 0.8 }));
      out.push(cw(T, f, 'cw1', CW1, 5.0, { expr: 'laugh', L: 'wave', R: 'hang' }, -0.8));
      out.push(cw(T, f, 'cw4', CW4, 8.0, { expr: 'grin', L: 'up', R: 'hang' }, -0.8));
      break;
    case 'excellent':
      out.push(actor(T, 'anneSit', ANNE, { pose: 'sit', expr: 'stern', L: 'holdUp', R: 'holdUp', blink: blinkAt(f, 3) }, [-14.35, -0.04, -2.95], { ground: 0.02 }));
      out.push(cw(T, f, 'cw2', CW2, -11.4, { expr: 'smile', L: 'wave', R: 'hang' }, -1.0));
      break;
    case 'invisible':
      out.push(anne(T, f, 6.5, { expr: 'sleepy', L: 'hang', R: 'hang' }, -1.6, { alpha: 0.55 }));
      out.push(cw(T, f, 'cw3', CW3, 5.1, { expr: 'beam', L: 'up', R: 'wave', hop: hop(600, 648) }, -0.8));
      out.push(cw(T, f, 'cw1', CW1, 7.9, { expr: 'laugh', L: 'wave', R: 'wave' }, -0.8));
      break;
    case 'changed':
      out.push(anne(T, f, -14, { expr: f < 668 ? 'think' : 'grin', L: f < 668 ? 'chin' : 'point', R: f < 668 ? 'cross' : 'up', hop: hop(670, 695) }));
      break;
    case 'friday':
      out.push(anne(T, f, 11.2, { expr: 'smile', L: 'point', R: 'hold', propR: 'phone' }));
      out.push(cw(T, f, 'cw4', CW4, 13.9, { expr: 'smile', L: 'wave', R: 'hang' }, -1.4));
      break;
    case 'emailFly':
      out.push(anne(T, f, 11.2, { expr: 'grin', L: 'wave', R: 'hold', propR: 'phone' }));
      out.push(mgr(T, f, 1.4, { expr: 'smile', L: 'hold', R: 'hold', propR: 'phone' }, -1.2));
      out.push(cw(T, f, 'cw1', CW1, 6.2, { expr: 'neutral', L: 'hang', R: 'hang' }, -1.8));
      break;
    case 'wins': case 'solved': case 'nextUp':
      out.push(anne(T, f, 11.6, { expr: 'grin', L: 'point', R: 'thumb', hop: hop(S.a + 4, S.b) }));
      out.push(mgr(T, f, 15.6, { expr: 'beam', L: 'thumb', R: 'wave' }, -1.3));
      break;
    case 'speakFirst':
      out.push(anne(T, f, -1.9, { expr: 'grin', L: 'up', R: 'point', hop: hop(968, 1010) }));
      out.push(mgr(T, f, 1.5, { expr: 'smile', L: 'hang', R: 'point', look: -0.6 }));
      out.push(cw(T, f, 'cw1', CW1, 3.4, { expr: 'neutral', L: 'hang', R: 'hang' }, -1.6));
      break;
    case 'voices':
      out.push(anne(T, f, -1.9, { expr: 'smugsmile', L: 'hip', R: 'thumb' }));
      out.push(cw(T, f, 'cw1', CW1, 0.2, { expr: 'laugh', L: 'wave', R: 'wave' }, -1.5));
      out.push(cw(T, f, 'cw2', CW2, 2.0, { expr: 'grin', L: 'up', R: 'hang' }, -1.7));
      out.push(cw(T, f, 'cw3', CW3, 3.7, { expr: 'beam', L: 'wave', R: 'up' }, -1.5));
      out.push(mgr(T, f, -3.9, { expr: 'smile', L: 'point', R: 'hang', look: 0.5 }, -1.4));
      break;
    case 'miss1': case 'miss2':
      out.push(anne(T, f, -14, { expr: 'beam', L: 'hip', R: 'thumb', hop: hop(1175, 1230) }));
      out.push(mgr(T, f, -11.4, { expr: 'grin', L: 'wave', R: 'thumb' }, -1.2));
      out.push(cw(T, f, 'cw2', CW2, -16.6, { expr: 'laugh', L: 'wave', R: 'wave' }, -1.2));
      break;
    case 'sixMonths':
      out.push(anne(T, f, 16.2, { expr: 'smile', L: 'hold', R: 'hold', propR: 'briefcase', walk: q((f % 24) / 24, 3) }));
      out.push(cw(T, f, 'cw4', CW4, 20.6, { expr: 'grin', L: 'wave', R: 'hang' }, -1.3));
      break;
    case 'ready':
      out.push(anne(T, f, 18, { expr: 'beam', L: 'up', R: 'up', hop: hop(1320, 1380), yOff: 0.98 }, -2.0, { s: 1.06 }));
      out.push(mgr(T, f, 15.7, { expr: 'grin', L: 'wave', R: 'thumb' }, -1.0));
      out.push(cw(T, f, 'cw1', CW1, 20.4, { expr: 'laugh', L: 'wave', R: 'wave' }, -1.0));
      break;
    case 'seen':
      out.push(anne(T, f, 18, { expr: 'grin', L: 'wave', R: 'thumb', hop: hop(1400, 1455), yOff: 0.98 }, -2.0, { s: 1.06 }));
      out.push(mgr(T, f, 15.7, { expr: 'beam', L: 'up', R: 'up' }, -1.0));
      out.push(cw(T, f, 'cw1', CW1, 20.4, { expr: 'laugh', L: 'wave', R: 'wave' }, -1.0));
      out.push(cw(T, f, 'cw2', CW2, 13.9, { expr: 'grin', L: 'up', R: 'up' }, -1.4));
      break;
  }
  return out;
};

// ---------- FX cards ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ground: 0.02, ...extra });
const star = (col) => (p) => { const pts = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 55 : 150; pts.push([300 + Math.cos(a) * r, 500 + Math.sin(a) * r]); } p.poly(pts, col, 12); };
const bubble = (col) => (p) => { const pts = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; pts.push([300 + Math.cos(a) * 165, 470 + Math.sin(a) * 105]); } p.poly(pts, '#ffffff', 12);
  p.poly([[250, 560], [320, 560], [265, 660]], '#ffffff', 10);
  for (let i = 0; i < 3; i++) p.poly([[225 + i * 75, 445], [255 + i * 75, 445], [255 + i * 75, 495], [225 + i * 75, 495]], col, 6); };
export const fxAt = (f) => {
  const out = [], S = shotAt(f);
  const sparkle = (cx, cy, cz, n, col = '#ffd94d') => {
    for (let i = 0; i < n; i++) { const t = ((f * 0.03) + i / n) % 1;
      out.push(FX('sp' + col, star(col), [cx + Math.sin(i * 2.4) * 1.1, cy + Math.cos(i * 1.7) * 0.7 + t * 0.5, cz], 0.16 + t * 0.14, { roll: q(t * 3, 1), alpha: 1 - t * 0.6 })); }
  };
  if (S.id === 'hookPromo') sparkle(-7.6, 2.2, -0.6, 5);
  if (S.id === 'excellent') sparkle(-14, 2.0, -1.2, 5, '#aef2ff');
  if (S.id === 'changed' && f >= 662) sparkle(-14, 2.5, -0.6, 6);
  if (S.id === 'speakFirst') out.push(FX('bubA', bubble('#0e7c86'), [-1.9, 2.55 + Math.sin(f * 0.15) * 0.05, -0.7], 0.95));
  if (S.id === 'voices') {
    out.push(FX('bub1', bubble('#e07b2e'), [0.2, 2.4 + Math.sin(f * 0.13) * 0.06, -1.1], 0.8));
    out.push(FX('bub2', bubble('#b84a6e'), [2.0, 2.6 + Math.cos(f * 0.11) * 0.06, -1.3], 0.75));
    out.push(FX('bub3', bubble('#5b3c8f'), [3.7, 2.4 + Math.sin(f * 0.17 + 2) * 0.06, -1.1], 0.8));
  }
  if (S.id === 'miss1' || S.id === 'miss2' || S.id === 'ready' || S.id === 'seen')
    sparkle(S.id.startsWith('miss') ? -14 : 18, 2.3, -0.7, 7);
  if (S.id === 'anneWho') sparkle(-1.8, 2.4, -0.6, 4, '#e07b2e');
  return out;
};
