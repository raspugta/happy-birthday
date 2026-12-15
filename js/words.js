// words.js — the vocabulary, the glyph atlas, and the geometry of a cake made of words.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

/* ---------------------------------------------------------------- vocabulary */
const MAIN = [
  'happy', 'birthday', 'joy', 'smile', 'best wishes', 'wish', 'dream', 'laugh', 'shine', 'cheers',
  'magic', 'bliss', 'sunshine', 'sparkle', 'celebrate', 'cheerful', 'awesome', 'grateful',
  'adventure', 'good luck', 'high five', 'kindness', 'wonder', 'glow', 'delight', 'party', 'cake',
  'candles', 'confetti', 'balloons', 'another year', 'best day ever', 'make a wish',
  "you're amazing", 'stay golden', 'keep shining', 'good vibes', 'legend', 'iconic',
  'radiant', 'epic', 'brilliant', 'one of a kind', 'stardust', 'happiness', 'blessed',
  'peace', 'health', 'success', 'music', 'dance', 'many returns', 'family', 'gifts', 'surprise',
  'new goals', 'lucky', 'well done', 'golden', 'bright', 'snacks', 'fun', 'hope', 'courage',
  'sugar', 'keep growing', 'frosting', 'sprinkles', 'cheers to you', 'Feliz cumpleaños',
  'Joyeux anniversaire', 'Buon compleanno', 'Alles Gute', 'जन्मदिन मुबारक', 'Happy Birthday',
  'more life', 'big wins', 'great year', 'shine on', 'wild & free', 'sweet', 'you', 'good health',
  'laughs', 'all the best', 'wow', 'champion',
];
const TINY = ['✦', '★', 'yay', 'joy', 'wish', '✿', 'fun', 'sweet', 'glow', 'wow', '✧', '☆'];
const CANDLE = ['wish', 'joy', 'glow', 'shine', 'fun', 'dream', 'smile', 'yay', 'hope', 'bliss'];
const FRUIT = ['berry', 'yum', 'sweet', 'cherry', '★', 'treat'];

export function buildVocabulary(name) {
  const words = [];
  const index = new Map();
  const add = (w) => {
    if (!index.has(w)) { index.set(w, words.length); words.push(w); }
    return index.get(w);
  };
  const nameWord = name || 'Aditi';
  const groups = {
    main: MAIN.map(add),
    tiny: TINY.map(add),
    candle: CANDLE.map(add),
    fruit: FRUIT.map(add),
    band: [add('Happy Birthday'), add('✦'), add(nameWord), add('✦')],
  };
  // the name is sprinkled in generously
  const n = add(nameWord);
  for (let i = 0; i < 8; i++) groups.main.push(n);
  return { words, groups, nameIndex: n };
}

/* ---------------------------------------------------------------- glyph atlas */
export function buildAtlas(words) {
  const SIZE = 2048, COLS = 8, CW = 256, CH = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fonts = [
    (s) => `700 ${s}px "Dancing Script", cursive`,
    (s) => `italic 600 ${s}px "Cormorant Garamond", serif`,
  ];
  const info = words.map((w, i) => {
    const col = i % COLS, row = Math.floor(i / COLS);
    const font = fonts[w.length <= 2 ? 1 : i % 2];
    let fs = 48;
    ctx.font = font(fs);
    let mw = ctx.measureText(w).width;
    const maxW = CW - 14;
    if (mw > maxW) { fs *= maxW / mw; ctx.font = font(fs); mw = ctx.measureText(w).width; }
    const cx = col * CW + CW / 2, cy = row * CH + CH / 2;
    ctx.fillText(w, cx, cy + 2);
    const ww = Math.min(CW, Math.max(mw + 12, CH * 0.8));
    return {
      u: (cx - ww / 2) / SIZE,
      v: 1 - (row + 1) * CH / SIZE,
      w: ww / SIZE,
      h: CH / SIZE,
      aspect: ww / CH,
    };
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  return { texture: tex, info };
}

/* ---------------------------------------------------------------- palette (sRGB → linear) */
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const PAL = {
  pink: lin('#ff7aa8'), blush: lin('#ffb8cc'), cream: lin('#ffe6bd'), lav: lin('#b89bff'),
  gold: lin('#ffc35c'), white: lin('#fff4ea'), red: lin('#ff3456'), mint: lin('#8dffd8'),
  peach: lin('#ffa47f'), sky: lin('#8fc2ff'), plate: lin('#e0a54a'), rose: lin('#ff4f8b'),
};
const SPRINKLE = [PAL.pink, PAL.mint, PAL.sky, PAL.gold, PAL.lav, PAL.white, PAL.peach];

/* ---------------------------------------------------------------- the cake */
export const CAKE_H = 4.95;

export function buildCake(info, groups) {
  const out = [];
  const pick = (g) => g[(Math.random() * g.length) | 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  function push(p, n, right, color, s, w, order) {
    s *= 1.0;
    out.push({ p, r: right, u: cross(n, right), c: color, s, w, o: order ?? Math.min(1, Math.max(0, p[1] / CAKE_H)) });
  }

  // a ring of words around a cylinder wall
  function side(r, y0, y1, s, colorAt, group, skip) {
    s *= 1.2;
    const step = s * 1.22;
    let row = 0;
    for (let y = y0 + step * 0.55; y <= y1 - step * 0.4; y += step, row++) {
      if (skip && y > skip[0] && y < skip[1]) continue;
      let th = rand(0, TAU);
      const end = th + TAU, gap = s * 0.38;
      for (;;) {
        const w = pick(group), len = s * info[w].aspect, dth = (len + gap) / r;
        if (th + dth > end) break;
        const mid = th + len / 2 / r;
        const n = [Math.cos(mid), 0, Math.sin(mid)];
        push([n[0] * r, y, n[2] * r], n, [n[2], 0, -n[0]], colorAt(row, y), s, w);
        th += dth;
      }
    }
  }

  // flat concentric rings of words on a top surface
  function annulus(rIn, rOut, y, s, colorAt, group) {
    s *= 1.2;
    const step = s * 1.3;
    let ring = 0;
    for (let r = rOut - step * 0.5; r >= Math.max(rIn + step * 0.3, s * 1.8); r -= step, ring++) {
      let th = rand(0, TAU);
      const end = th + TAU, gap = s * 0.4;
      for (;;) {
        const w = pick(group), len = s * info[w].aspect, dth = (len + gap) / r;
        if (th + dth > end) break;
        const mid = th + len / 2 / r;
        const n = [Math.cos(mid), 0, Math.sin(mid)];
        push([n[0] * r, y, n[2] * r], [0, 1, 0], [n[2], 0, -n[0]], colorAt(ring), s, w);
        th += dth;
      }
    }
    if (rIn < 0.05) push([0, y, 0], [0, 1, 0], [1, 0, 0], colorAt(0), s * 1.2, pick(group));
  }

  // a little sphere wrapped in words (frosting dollops, berries)
  function blob(cx, cy, cz, rad, count, s, color, group, cutBelow = -0.35) {
    for (let i = 0; i < count; i++) {
      const y = 1 - (i + 0.5) / count * 2;
      if (y < cutBelow) continue;
      const rr = Math.sqrt(1 - y * y), ph = i * 2.39996 + rand(0, 0.3);
      const n = [Math.cos(ph) * rr, y, Math.sin(ph) * rr];
      let right = cross([0, 1, 0], n);
      right = Math.hypot(...right) < 0.05 ? [1, 0, 0] : norm(right);
      push([cx + n[0] * rad, cy + n[1] * rad, cz + n[2] * rad], n, right, typeof color === 'function' ? color(i) : color, s, pick(group));
    }
  }

  function rimDollops(r, y, rad, spacing, s, colorFn) {
    const n = Math.floor(TAU * r / spacing);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      blob(Math.cos(a) * r, y, Math.sin(a) * r, rad, 11, s, colorFn(i), groups.tiny);
    }
  }

  function drips(r, yTop, count, s, color) {
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + rand(-0.05, 0.05);
      const n = [Math.cos(a), 0, Math.sin(a)];
      const len = rand(0.12, 0.62) * (i % 3 === 0 ? 1.25 : 0.8);
      const rr = r + 0.025;
      let y = yTop - s * 0.6;
      while (y > yTop - len) {
        push([n[0] * rr, y, n[2] * rr], n, [n[2], 0, -n[0]], color, s, pick(groups.tiny));
        y -= s * 1.05;
      }
      blob(n[0] * (rr + 0.01), y, n[2] * (rr + 0.01), s * 0.9, 7, s * 0.7, color, groups.tiny, -1);
    }
  }

  /* ---- plate */
  annulus(2.62, 3.35, 0.1, 0.085, () => PAL.plate, groups.main);
  side(3.38, 0.0, 0.12, 0.07, () => PAL.gold, groups.tiny);

  /* ---- tier 1: cream sponge with pink filling + golden name band */
  const T1 = { r: 2.5, y0: 0.12, y1: 1.72 };
  side(T1.r, T1.y0, T1.y1, 0.11, (row) => (row % 4 === 3 ? PAL.pink : PAL.cream), groups.main, [0.78, 1.06]);
  side(T1.r + 0.01, 0.8, 1.04, 0.17, () => PAL.gold, groups.band);
  annulus(1.74, T1.r, T1.y1 + 0.012, 0.1, (k) => (k % 2 ? PAL.white : PAL.blush), groups.main);
  rimDollops(T1.r - 0.08, T1.y1 + 0.05, 0.11, 0.25, 0.045, (i) => (i % 2 ? PAL.white : PAL.blush));
  rimDollops(T1.r + 0.04, T1.y0 + 0.05, 0.1, 0.24, 0.042, (i) => (i % 3 === 0 ? PAL.gold : PAL.pink));
  drips(T1.r, T1.y1, 34, 0.05, PAL.rose);

  /* ---- tier 2: lavender + cream */
  const T2 = { r: 1.72, y0: 1.72, y1: 3.06 };
  side(T2.r, T2.y0, T2.y1, 0.1, (row) => (row % 3 === 1 ? PAL.cream : PAL.lav), groups.main);
  annulus(1.05, T2.r, T2.y1 + 0.012, 0.09, (k) => (k % 2 ? PAL.white : PAL.cream), groups.main);
  rimDollops(T2.r - 0.07, T2.y1 + 0.045, 0.09, 0.22, 0.04, (i) => (i % 2 ? PAL.white : PAL.lav));
  drips(T2.r, T2.y1, 24, 0.045, PAL.pink);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + 0.2;
    blob(Math.cos(a) * 1.36, T2.y1 + 0.16, Math.sin(a) * 1.36, 0.13, 30, 0.045, PAL.red, groups.fruit, -0.5);
    blob(Math.cos(a) * 1.36, T2.y1 + 0.3, Math.sin(a) * 1.36, 0.04, 6, 0.03, PAL.mint, groups.tiny, -1);
  }

  /* ---- tier 3: blush + white */
  const T3 = { r: 1.03, y0: 3.06, y1: 4.06 };
  side(T3.r, T3.y0, T3.y1, 0.09, (row) => (row % 2 ? PAL.white : PAL.blush), groups.main);
  annulus(0, T3.r, T3.y1 + 0.012, 0.075, (k) => (k % 2 ? PAL.cream : PAL.white), groups.main);
  rimDollops(T3.r - 0.06, T3.y1 + 0.04, 0.075, 0.2, 0.034, (i) => (i % 2 ? PAL.pink : PAL.white));

  /* ---- sprinkles */
  const sprinkle = (rIn, rOut, y, n) => {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = Math.sqrt(rand(rIn * rIn, rOut * rOut));
      const t = rand(0, TAU);
      push([Math.cos(a) * r, y + 0.02, Math.sin(a) * r], [0, 1, 0], [Math.cos(t), 0, Math.sin(t)],
        SPRINKLE[(Math.random() * SPRINKLE.length) | 0], 0.045, groups.tiny[(Math.random() * 3) | 0]);
    }
  };
  sprinkle(1.85, 2.3, T1.y1, 90);
  sprinkle(0.25, 0.85, T3.y1, 26);

  /* ---- candles */
  const candles = [];
  const ccol = [
    [PAL.pink, PAL.white], [PAL.lav, PAL.white], [PAL.mint, PAL.white], [PAL.gold, PAL.white],
    [PAL.sky, PAL.white], [PAL.peach, PAL.white], [PAL.rose, PAL.gold],
  ];
  const place = [[0, 0, 0.9]];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; place.push([Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0.72]); }
  place.forEach(([cx, cz, h], ci) => {
    const base = T3.y1 + 0.01, cr = 0.085, s = 0.052, cols = 6;
    for (let k = 0; k < cols; k++) {
      const a = k / cols * TAU;
      const n = [Math.cos(a), 0, Math.sin(a)];
      let y = base + 0.02 + (k % 2) * 0.05;
      for (;;) {
        const w = pick(groups.candle), len = s * info[w].aspect;
        if (y + len > base + h - 0.02) break;
        push([cx + n[0] * cr, y + len / 2, cz + n[2] * cr], n, [0, 1, 0], ccol[ci][k % 2], s, w, 0.9 + rand(0, 0.08));
        y += len + s * 0.35;
      }
    }
    candles.push({ x: cx, z: cz, y: base, h, r: cr, top: base + h });
  });

  const tiers = [
    { r: 3.36, y0: 0, y1: 0.1 },
    { ...T1 }, { ...T2 }, { ...T3 },
  ];
  return { instances: out, candles, tiers };
}

/* ---------------------------------------------------------------- text sampling */
export function sampleText(lines, count) {
  const W = 1600, H = lines.length > 2 ? 1180 : 820;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const sizes = lines.length > 2 ? [330, 330, 250] : [260, 200];
  const ys = lines.length > 2 ? [H * 0.17, H * 0.5, H * 0.83] : [H * 0.33, H * 0.72];
  lines.forEach((line, i) => {
    let fs = sizes[i] || 160;
    ctx.font = `700 ${fs}px "Dancing Script", cursive`;
    const mw = ctx.measureText(line).width;
    if (mw > W * 0.94) { fs *= W * 0.94 / mw; ctx.font = `700 ${fs}px "Dancing Script", cursive`; }
    ctx.lineWidth = fs * 0.05;
    ctx.fillText(line, W / 2, ys[i]);
    ctx.strokeText(line, W / 2, ys[i]);
  });
  const data = ctx.getImageData(0, 0, W, H).data;
  const pts = [];
  const step = 3;
  let minX = W, maxX = 0, minY = H, maxY = 0;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      if (data[(y * W + x) * 4 + 3] > 140) {
        pts.push(x, y);
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  const n = pts.length / 2;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, wid = Math.max(1, maxX - minX);
  const res = new Float32Array(count * 2);
  // even coverage: shuffle indices, cycle through
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < count; i++) {
    const k = order[i % n];
    res[i * 2] = (pts[k * 2] - cx + rand(-1.5, 1.5)) / wid;
    res[i * 2 + 1] = -(pts[k * 2 + 1] - cy + rand(-1.5, 1.5)) / wid;
  }
  return { points: res, aspect: (maxY - minY) / wid };
}
