// "Gaji naik dua kali lipat, dompet tetap kosong" — original BosBulat short.
// English VO 66.11 s = 1983 frames; TOTAL 1992 adds a 0.3 s tail after the last word (ends 65.73 s).
// Shot boundaries synced to work-en/phrases.json.
// Phrase sync (s): 0-3.4 gaji naik 2x | 3.55-6.93 tanggal 20 dompet kosong |
// 7.52-10.48 kira gaji kurang | 10.74-15.31 kerja keras naik jabatan |
// 15.47-18.0 bukan cuma gaji | 18.32-20.53 kos mahal | 20.88-23.55 motor cicilan |
// 23.89-27.77 kopi 5rb->30rb | 28.28-33.92 gaya hidup naik duluan |
// 34.49-38.35 rasa aman nol | 39.08-41.9 membalik urutan |
// 42.44-49.59 transfer di hari gajian | 50.09-54.33 potongan pertama |
// 54.98-57.99 enam bulan | 58.44-62.45 uang tinggal | 63.02-68.55 penutup.
export const FPS = 30, TOTAL = 1992;
export const SHOTS = [
  { id: 'hookClose', a: 0, b: 35, light: 'day' },
  { id: 'hookWide', a: 36, b: 73, light: 'day' },
  { id: 'calendar', a: 74, b: 113, light: 'day' },
  { id: 'wallet', a: 114, b: 170, light: 'day' },
  { id: 'think', a: 171, b: 285, light: 'day' },
  { id: 'work', a: 286, b: 350, light: 'day' },
  { id: 'promote', a: 351, b: 413, light: 'day' },
  { id: 'twist', a: 414, b: 503, light: 'golden' },
  { id: 'kos', a: 504, b: 574, light: 'day' },
  { id: 'motor', a: 575, b: 672, light: 'day' },
  { id: 'coffee', a: 673, b: 827, light: 'day' },
  { id: 'creep1', a: 828, b: 902, light: 'golden' },
  { id: 'creep2', a: 903, b: 1015, light: 'golden' },
  { id: 'zero', a: 1016, b: 1158, light: 'golden' },
  { id: 'turn', a: 1159, b: 1241, light: 'day' },
  { id: 'payday', a: 1242, b: 1292, light: 'day' },
  { id: 'transfer', a: 1293, b: 1442, light: 'day' },
  { id: 'firstcut', a: 1443, b: 1588, light: 'day' },
  { id: 'sixmo', a: 1589, b: 1700, light: 'day' },
  { id: 'stays', a: 1701, b: 1811, light: 'day' },
  { id: 'close1', a: 1812, b: 1908, light: 'golden' },
  { id: 'close2', a: 1909, b: 1991, light: 'golden' },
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
  day: { az: 125, el: 48, sky: '#cfe4f7', ground: '#8a8262', hemi: 1.2, sun: '#fff1dc', sunI: 2.5, fog: '#cfe0f2', fogNear: 55, fogFar: 700,
    skyTop: '#3f80d4', skyHor: '#cfe6f7', sat: 1.1, vig: 0.18, shadowExt: 16 },
  golden: { az: 35, el: 16, sky: '#b8a8d8', ground: '#7a5c48', hemi: 1.05, sun: '#ffb46c', sunI: 2.8, fog: '#f0c49c', fogNear: 50, fogFar: 650,
    skyTop: '#7a76b8', skyHor: '#ffc98e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, gain: '#fff2e2', vig: 0.24, shadowExt: 16 },
};
export const lightFor = (S) => ({ ...LIGHTS[S.light] });

// ---------- cameras: gliding keys, composition change every shot (<= ~3 s, keys inside) ----------
const K = (f, x, y, z, lx, ly, fov, roll = 0) => ({ f, pos: [x, y, z], look: [lx, ly, -1], fov, roll });
const CAMS = {
  hookClose: [K(0, -16.4, 1.9, 5.8, -17.6, 1.45, 36), K(48, -17.9, 1.75, 7.0, -17.8, 1.4, 40, -1.5)],
  hookWide: [K(49, -18.6, 2.2, 8.6, -18, 1.7, 44), K(102, -21.5, 3.4, 12.9, -18.2, 2.2, 46, 1.5)],
  calendar: [K(103, -12.4, 2.0, 7.4, -13.9, 1.8, 42), K(160, -15.2, 1.9, 8.8, -14.4, 1.5, 44, -2)],
  wallet: [K(161, -14.6, 1.7, 7.6, -15.3, 1.15, 40), K(217, -16.2, 2.0, 9.2, -15.4, 1.2, 43, 2)],
  think: [K(218, -17.2, 1.8, 6.0, -18.2, 1.45, 38), K(310, -19.6, 2.1, 7.6, -18.4, 1.5, 42, -1)],
  work: [K(311, -18.6, 1.9, 6.4, -20.2, 1.25, 40), K(382, -21.8, 1.7, 7.4, -20.4, 1.3, 42, 1.5)],
  promote: [K(383, -16.2, 1.8, 6.4, -17.6, 1.45, 40), K(448, -19.8, 2.6, 9.6, -17.8, 1.8, 44, -1.5)],
  twist: [K(449, -14, 2.4, 9.9, -12, 1.8, 46), K(530, 2, 2.8, 11.9, 0, 2.0, 46, 2)],
  kos: [K(531, -0.4, 1.9, 6.2, -2.2, 1.5, 40), K(603, -4.6, 2.6, 9.4, -2.2, 2.0, 44, -1.5)],
  motor: [K(604, 8.8, 1.8, 8.6, 6.1, 1.15, 42), K(691, 3.2, 2.4, 10.8, 5.9, 1.4, 45, 1.5)],
  coffee: [K(692, -8.2, 1.9, 7.8, -9.5, 1.4, 42), K(813, -12.2, 2.4, 10.2, -9.5, 1.6, 45, -2)],
  creep1: [K(814, -12, 2.6, 11.0, -8, 1.9, 46), K(902, -2, 2.6, 11.0, 2, 1.9, 46, 1)],
  creep2: [K(903, -2, 2.6, 11.0, 2, 1.9, 46), K(991, 8, 2.7, 11.2, 12, 2.0, 46, -1)],
  zero: [K(992, 12.6, 1.8, 6.2, 14, 1.2, 40), K(1121, 16.4, 2.2, 8.4, 14.2, 1.4, 43, 1.5)],
  turn: [K(1122, 11.8, 2.0, 6.6, 12.8, 1.7, 42), K(1226, 9.2, 2.6, 9.2, 11.4, 2.0, 45, -2)],
  payday: [K(1227, 13.2, 1.8, 5.8, 14.2, 1.4, 38), K(1317, 15.8, 1.9, 7.0, 14.6, 1.35, 41, 1)],
  transfer: [K(1318, 17.6, 2.2, 8.8, 14.2, 1.5, 44), K(1444, 11.6, 2.5, 10.0, 14.0, 1.6, 45, -1.5)],
  firstcut: [K(1445, -12.4, 2.0, 6.0, -13.8, 1.8, 40), K(1581, -15.4, 2.4, 9.0, -14.4, 1.7, 44, 1.5)],
  sixmo: [K(1582, 20.6, 2.0, 6.6, 22, 1.6, 42), K(1687, 24.6, 2.8, 10.4, 21.6, 2.0, 45, -1)],
  stays: [K(1688, 13.0, 1.8, 6.0, 14.4, 1.35, 39), K(1816, 16.6, 2.3, 9.0, 14.6, 1.6, 44, 1.5)],
  close1: [K(1817, 15.4, 2.0, 7.0, 14.4, 1.5, 41), K(1906, 18.4, 2.7, 10.6, 16, 1.9, 45, -1)],
  close2: [K(1907, 18.4, 2.7, 10.6, 15, 1.8, 45), K(1991, 10.5, 4.4, 16.5, 13.8, 2.2, 47, 1.5)],
};
export const camAt = (f) => {
  const S = shotAt(f), Ks = CAMS[S.id];
  let c;
  if (f <= Ks[0].f) c = { ...Ks[0] };
  else if (f >= Ks[Ks.length - 1].f) c = { ...Ks[Ks.length - 1] };
  else for (let i = 0; i < Ks.length - 1; i++) if (f >= Ks[i].f && f <= Ks[i + 1].f) {
    const t = smooth((f - Ks[i].f) / (Ks[i + 1].f - Ks[i].f)), a = Ks[i], b = Ks[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // gentle handheld breathing so no frame is parked
  c.pos = [c.pos[0] + Math.sin(f * 0.045) * 0.05, c.pos[1] + Math.sin(f * 0.06 + 1) * 0.035, c.pos[2]];
  c.flash = 0;
  return c;
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const C = camAt(f); return { focus: dist(C.pos, C.look), cinf: 7 }; };

// ---------- world state ----------
export const worldAt = (f) => {
  const W = { graph: 0, cal: '20', wallet: 0, price: 0, motorNew: false, motorBounce: 0,
    piggy: 0.12, piggyHappy: 0, stack: 0.08, arrow: 0, coinRain: 0, confetti: 0, lamps: false };
  if (f < 449) { W.graph = ramp(f, 10, 96); W.coinRain = ramp(f, 5, 24) * (1 - ramp(f, 130, 154)); }
  if (f >= 218 && f < 449) W.graph = 0.55 + ramp(f, 383, 434) * 0.45;
  W.wallet = ramp(f, 120, 145) * (1 - ramp(f, 289, 310)) + ramp(f, 1003, 1037) * (1 - ramp(f, 1100, 1121));
  if (f >= 449) W.graph = 1;
  W.price = ramp(f, 743, 772);
  W.motorNew = f >= 627; W.motorBounce = f >= 604 && f < 814 ? 1 : 0;
  if (f >= 814 && f < 1122) { W.piggy = 0.1; W.stack = 0.05; }
  W.arrow = ramp(f, 1138, 1196);
  if (f >= 1227) { W.cal = '1'; W.piggy = 0.15 + ramp(f, 1331, 1437) * 0.45; W.stack = 0.1 + ramp(f, 1331, 1437) * 0.5; W.coinRain = ramp(f, 1318, 1351) * (1 - ramp(f, 1408, 1444)) * 0.8; }
  if (f >= 1445) { W.piggy = 0.6 + ramp(f, 1582, 1814) * 0.4; W.stack = 0.6 + ramp(f, 1582, 1814) * 0.4; W.piggyHappy = f >= 1688 ? 1 : 0; }
  if (f >= 1817) { W.confetti = ramp(f, 1833, 1891); W.lamps = true; }
  if (f >= 1445 && f < 1582) W.cal = '1';
  if (f >= 1582) W.cal = '25';
  return W;
};

// ---------- cast ----------
const RAKA = { outfit: 'suit', top: '#2456a6', shirt: '#f6f3ee', tie: '#e0a32e', hairStyle: 'hair', hair: '#241a14', shoes: '#2b1f1c' };
const BOSS = { outfit: 'suit', top: '#2b2f3d', shirt: '#f6f3ee', tie: '#b8282b', hat: 'fedora', hatCol: '#3e3943' };
const LANDLADY = { outfit: 'tee', top: '#b84a6e', pants: '#3b3f52', hairStyle: 'pigtails', hair: '#5a3b2a' };
const SALES = { outfit: 'vest', top: '#2e7d5b', hairStyle: 'curly', hair: '#1e1714' };
const BARISTA = { outfit: 'overalls', top: '#f2b733', pants: '#5a3524', hat: 'cap', hatCol: '#8a4b2a' };
const COWORK = { outfit: 'hoodie', top: '#3f8f6f', hairStyle: 'curly', hair: '#1e1714' };
const COWORK2 = { outfit: 'tee', top: '#e07b2e', pants: '#3b3f52', hairStyle: 'bun', hair: '#2b211c' };
const actor = (T, name, outfit, opts, pos, extra = {}) => ({
  key: name + JSON.stringify(opts),
  draw: (p) => { p.g.translate(300, 975); p.g.scale(1.12, 1.12); T.rick(p.g, outfit, opts); },
  x: pos[0], y: pos[1], z: pos[2], ground: 0.14, tint: '#ffffff', ...extra,
});
const G = 0.12; // sidewalk top
const raka = (T, f, x, opts, z = -0.9) => actor(T, 'raka', RAKA,
  { headTilt: q(Math.sin(f * 0.09) * 2.5, 1), blink: blinkAt(f, 3), ...opts }, [x, G + (opts.hop || 0), z]);
const walkers = (T, f, out) => {
  out.push(actor(T, 'wA', COWORK, { expr: 'smile', look: 0.3, walk: q((f % 24) / 24, 3), blink: blinkAt(f, 11) },
    [-30 + (((f + 340) * 0.055) % 62), G, 0.15]));
  out.push(actor(T, 'wB', COWORK2, { expr: 'bored', look: -0.2, walk: q(((f + 9) % 24) / 24, 3), blink: blinkAt(f, 12) },
    [30 - ((f * 0.048) % 62), G, -0.35], { flip: true }));
};
export const actorsAt = (f, T) => {
  const out = [], S = shotAt(f);
  const hop = (a, b) => (f >= a && f < b ? Math.abs(Math.sin((f - a) / (b - a) * Math.PI * 3)) * 0.09 : 0);
  switch (S.id) {
    case 'hookClose': case 'hookWide':
      out.push(raka(T, f, -17.7, { expr: 'grin', L: 'up', R: 'holdUp', propR: 'coin', hop: hop(8, 68) }));
      out.push(actor(T, 'boss', BOSS, { expr: 'smile', L: 'hang', R: 'thumb', blink: blinkAt(f, 5) }, [-15.9, G, -1.3]));
      out.push(actor(T, 'cw', COWORK, { expr: 'laugh', L: 'wave', R: 'hang', blink: blinkAt(f, 6) }, [-19.6, G, -1.2]));
      break;
    case 'calendar':
      out.push(raka(T, f, -14.9, { expr: f < 135 ? 'smile' : 'shock', L: 'point', R: 'hold', propR: 'phone' }));
      break;
    case 'wallet':
      out.push(raka(T, f, -16.7, { expr: 'nervous', L: 'mouth', R: 'holdUp', propR: 'coin' }));
      out.push(actor(T, 'cw2', COWORK2, { expr: 'bored', L: 'hip', R: 'hang', blink: blinkAt(f, 8) }, [-13.4, G, -1.4]));
      break;
    case 'think':
      out.push(raka(T, f, -18.2, { expr: 'think', L: 'chin', R: 'cross', look: 0.5 }));
      out.push(actor(T, 'cw', COWORK, { expr: 'neutral', L: 'hang', R: 'hang', blink: blinkAt(f, 6) }, [-16.4, G, -1.5]));
      out.push(actor(T, 'cw2', COWORK2, { expr: 'sleepy', L: 'cross', R: 'cross', blink: blinkAt(f, 8) }, [-20, G, -1.5]));
      break;
    case 'work': {
      const tap = Math.sin(f * 0.9) > 0;
      out.push(actor(T, 'rakaSit', RAKA, { pose: 'sit', expr: 'stern', L: tap ? 'hold' : 'holdUp', R: tap ? 'holdUp' : 'hold', blink: blinkAt(f, 3) },
        [-20.3, 0.62, -1.75], { ground: 0.14 }));
      out.push(actor(T, 'cw', COWORK, { expr: 'sleepy', L: 'hang', R: 'hold', propR: 'coffee', blink: blinkAt(f, 6) }, [-14.9, G, -1.3]));
      break; }
    case 'promote':
      out.push(raka(T, f, -17.8, { expr: 'beam', L: 'up', R: 'up', hop: hop(400, 448) }));
      out.push(actor(T, 'boss', BOSS, { expr: 'grin', L: 'hold', R: 'point', propL: 'clipboard', blink: blinkAt(f, 5) }, [-16, G, -1.1]));
      out.push(actor(T, 'cw', COWORK, { expr: 'laugh', L: 'wave', R: 'wave', blink: blinkAt(f, 6) }, [-19.7, G, -1.2]));
      out.push(actor(T, 'cw2', COWORK2, { expr: 'grin', L: 'up', R: 'hang', blink: blinkAt(f, 8) }, [-20.6, G, -0.7]));
      break;
    case 'twist':
      out.push(raka(T, f, -6 + ramp(f, 449, 530) * 8, { expr: 'smirk', L: 'hip', R: 'point', walk: q((f % 24) / 24, 3) }));
      out.push(actor(T, 'land', LANDLADY, { expr: 'grin', L: 'wave', R: 'hold', propR: 'coin', blink: blinkAt(f, 9) }, [-3.8, G, -1.6]));
      out.push(actor(T, 'sales', SALES, { expr: 'grin', L: 'point', R: 'wave', blink: blinkAt(f, 10) }, [4.2, G, -1.6]));
      out.push(actor(T, 'bar', BARISTA, { expr: 'smile', L: 'holdUp', R: 'holdUp', propL: 'coffee', propR: 'coffee', blink: blinkAt(f, 13) }, [-11.8, G, -1.6]));
      break;
    case 'kos':
      out.push(raka(T, f, -3.4 + ramp(f, 531, 603) * 1.2, { expr: 'smugsmile', L: 'hold', R: 'hold', propR: 'briefcase', walk: q((f % 24) / 24, 3) }));
      out.push(actor(T, 'land', LANDLADY, { expr: 'grin', L: 'hip', R: 'holdUp', propR: 'coin', blink: blinkAt(f, 9) }, [-0.6, G, -1.2]));
      break;
    case 'motor':
      out.push(raka(T, f, 7.9, { expr: 'grin', L: 'hip', R: 'thumb' }));
      out.push(actor(T, 'sales', SALES, { expr: 'sly', L: 'point', R: 'hold', propR: 'clipboard', blink: blinkAt(f, 10) }, [4.1, G, -1.1]));
      break;
    case 'coffee':
      out.push(raka(T, f, -9.9, { expr: f < 743 ? 'smile' : 'shock', L: 'hang', R: 'holdUp', propR: 'coffee' }));
      out.push(actor(T, 'bar', BARISTA, { expr: 'smirk', L: 'hip', R: 'point', blink: blinkAt(f, 13) }, [-11.7, G, -1.5]));
      break;
    case 'creep1': case 'creep2': {
      const x = S.id === 'creep1' ? -11 + ramp(f, 814, 902) * 10 : -1 + ramp(f, 903, 991) * 11;
      out.push(raka(T, f, x, { expr: 'smugsmile', L: 'holdUp', R: 'holdUp', propL: 'coffee', propR: 'briefcase', walk: q((f % 24) / 24, 3) }));
      out.push(actor(T, 'land', LANDLADY, { expr: 'laugh', L: 'wave', R: 'holdUp', propR: 'coin', blink: blinkAt(f, 9) }, [-3.8, G, -1.7]));
      out.push(actor(T, 'sales', SALES, { expr: 'laugh', L: 'wave', R: 'holdUp', propR: 'coin', blink: blinkAt(f, 10) }, [4.2, G, -1.7]));
      out.push(actor(T, 'bar', BARISTA, { expr: 'grin', L: 'wave', R: 'holdUp', propR: 'coin', blink: blinkAt(f, 13) }, [-11.8, G, -1.7]));
      break; }
    case 'zero':
      out.push(raka(T, f, 12.2, { expr: 'nervous', L: 'mouth', R: 'hang', look: 0.6 }));
      break;
    case 'turn':
      out.push(raka(T, f, 12.4, { expr: f < 1158 ? 'think' : 'grin', L: 'chin', R: f < 1158 ? 'cross' : 'point' }));
      break;
    case 'payday': case 'transfer':
      out.push(raka(T, f, 12.9, { expr: 'smile', L: 'hold', R: 'hold', propR: 'phone' }));
      out.push(actor(T, 'land', LANDLADY, { expr: 'bored', L: 'cross', R: 'cross', blink: blinkAt(f, 9) }, [17.8, G, -1.3]));
      out.push(actor(T, 'sales', SALES, { expr: 'bored', L: 'hip', R: 'hang', blink: blinkAt(f, 10) }, [19.3, G, -1.3]));
      break;
    case 'firstcut':
      out.push(raka(T, f, -15.3, { expr: 'smile', L: 'point', R: 'holdUp', propR: 'coin' }));
      break;
    case 'sixmo':
      out.push(raka(T, f, 21.2, { expr: 'smugsmile', L: 'holdUp', R: 'hang', propL: 'coffee', walk: q((f % 24) / 24, 3) }));
      out.push(actor(T, 'cw2', COWORK2, { expr: 'smile', L: 'wave', R: 'hang', blink: blinkAt(f, 8) }, [23.8, G, -1.4]));
      break;
    case 'stays': case 'close1':
      out.push(raka(T, f, 11.4, { expr: 'beam', L: 'hip', R: 'thumb' }));
      out.push(actor(T, 'cw', COWORK, { expr: 'grin', L: 'wave', R: 'hang', blink: blinkAt(f, 6) }, [16.9, G, -1.3]));
      break;
    case 'close2':
      out.push(raka(T, f, 11.4, { expr: 'grin', L: 'wave', R: 'thumb' }));
      out.push(actor(T, 'cw', COWORK, { expr: 'laugh', L: 'wave', R: 'wave', blink: blinkAt(f, 6) }, [16.9, G, -1.3]));
      out.push(actor(T, 'cw2', COWORK2, { expr: 'grin', L: 'up', R: 'up', blink: blinkAt(f, 8) }, [19.5, G, -1.1]));
      break;
  }
  walkers(T, f, out);
  return out;
};

// ---------- FX cards: sparkles / steam / exclaim ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ground: 0.14, ...extra });
const star = (col) => (p) => { const pts = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 55 : 150; pts.push([300 + Math.cos(a) * r, 500 + Math.sin(a) * r]); } p.poly(pts, col, 12); };
export const fxAt = (f) => {
  const out = [], S = shotAt(f);
  const sparkle = (cx, cy, cz, n, col = '#ffd94d') => {
    for (let i = 0; i < n; i++) { const t = ((f * 0.03) + i / n) % 1;
      out.push(FX('sp' + col, star(col), [cx + Math.sin(i * 2.4) * 1.1, cy + Math.cos(i * 1.7) * 0.7 + t * 0.5, cz], 0.16 + t * 0.14, { roll: q(t * 3, 1), alpha: 1 - t * 0.6 })); }
  };
  if (S.id === 'hookClose' || S.id === 'hookWide' || S.id === 'promote') sparkle(-17.7, 2.1, -0.6, 5);
  if (S.id === 'motor') sparkle(6.4, 1.3, -1.2, 6, '#aef2ff');
  if (S.id === 'coffee') { // steam curls over the cup
    for (let i = 0; i < 3; i++) { const t = ((f * 0.02) + i / 3) % 1;
      out.push(FX('steam', (p) => { p.poly([[270, 620], [330, 620], [345, 420], [300, 300], [255, 420]], 'rgba(255,255,255,0.85)', 8); },
        [-9.35 + Math.sin(t * 6 + i) * 0.12, 1.3 + t * 0.75, -0.7], 0.34, { alpha: 0.9 - t * 0.7 })); }
  }
  if (S.id === 'turn' && f >= 1158) sparkle(12.4, 2.3, -0.6, 6);
  if (S.id === 'transfer' || S.id === 'stays' || S.id === 'close1' || S.id === 'close2') sparkle(14.6, 1.9, -1.0, 6);
  if (S.id === 'wallet' || S.id === 'zero') { // lone moth from the empty wallet / piggy
    const t = (f % 90) / 90;
    out.push(FX('moth', (p) => { p.poly([[300, 500], [170, 380], [210, 560]], '#d8d2c4', 10); p.poly([[300, 500], [430, 380], [390, 560]], '#e8e2d4', 10); },
      [(S.id === 'wallet' ? -15.2 : 14.6) + Math.sin(t * 12) * 0.5, 1.3 + t * 1.1, -0.4], 0.14, { roll: q(Math.sin(t * 20) * 0.5, 2) }));
  }
  return out;
};
