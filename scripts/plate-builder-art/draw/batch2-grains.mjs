// Batch 2: grains and starches. tray(): 100-unit upright icon. plate(W, H, q):
// top-down portion for q servings; W×H mm is ONE serving's footprint. Every
// drawer is quantity-aware (docs/plate-builder-portion-scaling.md §3b):
// pieces and outlines keep their mm size, more servings = more pieces, a
// wider heap, a bigger bowl, another slice or potato, freshly arranged.
import {
  C, INK, TRAY_W as T, PLATE_W as P, DETAIL as D, rng, blob, smooth, roundPoly, rotPts,
  shape, fillOnly, line, ellipse, traySvg, plateSvg, sourceTray, pile, grow, qSeed, pileQ,
} from './lib.mjs';

// Extra set colors used here (all in style.json).
const K = {
  bowl: '#433C68', wheatCrust: '#7F5132', wheatCrumb: '#CC9369', seed: '#6D4122',
  brownRice: '#CBA653', riceGrain: '#F4ECE4', sweetSkin: '#BC663B', sweetFlesh: '#F7953C',
  toast: '#E8A042', fryShade: '#F1AE30', pastaShade: '#E8C223', char: '#BF691B',
};

// ---- shared pieces
// pile() textures are 100+ small unoutlined ellipses. Merge them into one
// <path> per fill (two arcs per ellipse) to stay inside the size budget; only
// the stacking among same-layer tone ellipses changes.
export function compactTones(svg, maxR = 8) {
  const re = /<ellipse cx="([\d.-]+)" cy="([\d.-]+)" rx="([\d.-]+)" ry="([\d.-]+)" fill="(#[0-9A-Fa-f]{6})"(?: transform="rotate\(([\d.-]+) [\d.-]+ [\d.-]+\)")?\/>/g;
  const byFill = new Map();
  let first = -1;
  const out = svg.replace(re, (m, cx, cy, rx, ry, fill, rot, off) => {
    if (+rx > maxR || +ry > maxR) return m;
    const a = ((+rot || 0) * Math.PI) / 180, dx = Math.cos(a) * rx, dy = Math.sin(a) * rx;
    const p = (v) => +v.toFixed(1);
    // Relative arcs and a whole-degree tilt keep each ellipse short.
    const ang = Math.round(+rot || 0), ex = p(2 * dx), ey = p(2 * dy);
    const d = `M${p(+cx + dx)} ${p(+cy + dy)}a${rx} ${ry} ${ang} 1 0 ${-ex} ${-ey}a${rx} ${ry} ${ang} 1 0 ${ex} ${ey}z`;
    byFill.set(fill, (byFill.get(fill) || '') + d);
    if (first < 0) { first = off; return '\u0000'; }
    return '';
  });
  const merged = [...byFill].map(([fill, d]) => `<path d="${d}" fill="${fill}"/>`).join('');
  return out.replace('\u0000', merged);
}

// Lays out whole units (slices, potatoes, bagel halves, tortillas) and sizes
// the canvas to them. items: [{ x, y, rot }] unit centres in mm; each unit is
// drawn by draw(item, i) inside a uw×uh box at the origin. The canvas bound
// treats a unit as an ellipse (ex, ey semi-axes) or, by default, its box.
const f1 = (v) => +v.toFixed(1);
function arrange(items, uw, uh, draw, { ex, ey, pad = 1 } = {}) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const it of items) {
    const a = ((it.rot || 0) * Math.PI) / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
    const hw = ex ? Math.hypot(ex * Math.cos(a), ey * Math.sin(a)) : (uw / 2) * c + (uh / 2) * sn;
    const hh = ex ? Math.hypot(ex * Math.sin(a), ey * Math.cos(a)) : (uw / 2) * sn + (uh / 2) * c;
    x0 = Math.min(x0, it.x - hw); x1 = Math.max(x1, it.x + hw);
    y0 = Math.min(y0, it.y - hh); y1 = Math.max(y1, it.y + hh);
  }
  const tx = pad - x0, ty = pad - y0;
  const body = items.map((it, i) =>
    `<g transform="translate(${f1(it.x + tx)} ${f1(it.y + ty)})${it.rot ? ` rotate(${f1(it.rot)})` : ''} translate(${f1(-uw / 2)} ${f1(-uh / 2)})">${draw(it, i)}</g>`).join('');
  return plateSvg(f1(x1 - x0 + 2 * pad), f1(y1 - y0 + 2 * pad), body);
}

// Whole "main event" items for n servings, nested as you'd plate them: two
// across, rows staggered, each with its own small turn.
function nestItems(n, uw, uh, seed) {
  const r = rng(seed);
  const items = [];
  for (let i = 0; i < n; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    items.push({
      x: col * uw * 0.64 + row * uw * 0.12 + (r() - 0.5) * 4,
      y: row * uh * 0.82 + col * uh * 0.28 + (r() - 0.5) * 4,
      rot: (r() - 0.5) * 16,
    });
  }
  return items;
}

// A grain mound for q servings (pileQ: area ∝ q^0.8, same-size grains),
// with the grain textures merged to stay inside the size budget. q=1 keeps
// the reviewed drawing and its seed.
function moundQ(W, H, q, o) {
  if (q === 1) return mergeStrokes(plateSvg(W, H, compactTones(pile(W / 2, H / 2, { ...o, rx: W * o.rx, ry: H * o.ry }))));
  return mergeStrokes(compactTones(pileQ(W, H, q, o)));
}

// pile()'s partial ink arcs are separate same-colour, same-width round-capped
// strokes; one path per colour/width draws exactly the same thing, smaller.
function mergeStrokes(svg) {
  const re = /<path d="([^"]+)" fill="none" stroke="(#[0-9A-Fa-f]{6})" stroke-width="([\d.]+)" stroke-linejoin="round" stroke-linecap="round"\/>/g;
  const groups = new Map();
  const out = svg.replace(re, (m, d, c, w) => {
    const k = `${c}|${w}`;
    if (!groups.has(k)) { groups.set(k, [d]); return `\u0002${k}\u0002`; }
    groups.get(k).push(d);
    return '';
  });
  return out.replace(/\u0002([^\u0002]+)\u0002/g, (m, k) => {
    const [c, w] = k.split('|');
    return `<path d="${groups.get(k).join('')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
}

// Toast slices for q servings, shingled down a gentle diagonal like a fan,
// each slice turned a little more than the last.
function toastFan(q, W, H) {
  const r = rng(qSeed(17, q));
  const base = (r() - 0.5) * 10;
  return Array.from({ length: Math.round(q) }, (_, i) => ({
    x: i * W * 0.34 + (r() - 0.5) * 3, y: i * H * 0.16 + (r() - 0.5) * 3, rot: base + i * 6 + (r() - 0.5) * 4,
  }));
}

// n bagel halves (radius R) in a loose, overlapping cluster: each new half
// lands touching and partly over the ones before, not in a grid.
function halfCluster(n, R, seed) {
  const r = rng(seed);
  const pts = [{ x: 0, y: 0, rot: 0 }];
  while (pts.length < n) {
    // Try spots touching the halves already down; keep the one nearest the
    // middle of the cluster, so it grows as a heap, not a chain.
    const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length, my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    let best = null;
    for (let t = 0; t < 40; t++) {
      const base = pts[Math.floor(r() * pts.length)];
      const a = r() * Math.PI * 2, d = R * (1.4 + r() * 0.25);
      const x = base.x + Math.cos(a) * d, y = base.y + Math.sin(a) * d * 0.92;
      if (!pts.every((p) => Math.hypot(p.x - x, p.y - y) > R * 1.35)) continue;
      const score = Math.hypot(x - mx, (y - my) * 1.15) + r() * R * 0.3;
      if (!best || score < best.score) best = { x, y, score };
    }
    if (best) pts.push({ x: best.x, y: best.y, rot: 0 });
  }
  // draw back to front: lower on the plate overlaps higher
  return pts.sort((a, b) => a.y - b.y);
}

// A scoop: an outlined mound with grains scattered over it.
function scoop(W, H, seed, mound, grain, { count = 34, gw = 3.4, gh = 1.5, round = false } = {}) {
  const r = rng(seed);
  const cx = W / 2, cy = H / 2, rx = W * 0.44, ry = H * 0.44;
  let out = shape(blob(cx, cy, rx, ry, { n: 11, jitter: 0.07, seed }), mound, P);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, k = Math.sqrt(r()) * 0.82;
    const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
    out += round ? ellipse(x, y, gw, gw, grain, D * 0.8) : ellipse(x, y, gw, gh, grain, D * 0.8, r() * 180);
  }
  return out;
}

// One bread slice seen from above: domed top, crust rim, crumb face.
function slice(W, H, crust, crumb, seeds, seed = 23) {
  const pts = [
    [W * 0.14, H * 0.94], [W * 0.86, H * 0.94], [W * 0.86, H * 0.36],
  ];
  const outer = `M${W * 0.12} ${H * 0.92}L${W * 0.12} ${H * 0.4}C${W * 0.02} ${H * 0.36} ${W * 0.02} ${H * 0.06} ${W * 0.5} ${H * 0.05}` +
    `C${W * 0.98} ${H * 0.06} ${W * 0.98} ${H * 0.36} ${W * 0.88} ${H * 0.4}L${W * 0.88} ${H * 0.92}Q${W * 0.88} ${H * 0.96} ${W * 0.84} ${H * 0.96}` +
    `L${W * 0.16} ${H * 0.96}Q${W * 0.12} ${H * 0.96} ${W * 0.12} ${H * 0.92}Z`;
  // Thin crust band (user review: thinner on the plate slice).
  const inner = `M${W * 0.155} ${H * 0.915}L${W * 0.155} ${H * 0.415}C${W * 0.06} ${H * 0.37} ${W * 0.07} ${H * 0.09} ${W * 0.5} ${H * 0.085}` +
    `C${W * 0.93} ${H * 0.09} ${W * 0.94} ${H * 0.37} ${W * 0.845} ${H * 0.415}L${W * 0.845} ${H * 0.915}Z`;
  let out = shape(outer, crust, P) + shape(inner, crumb, D);
  if (seeds) {
    const r = rng(seed);
    for (let i = 0; i < 16; i++) out += ellipse(W * (0.25 + r() * 0.5), H * (0.2 + r() * 0.62), 1.6, 0.8, seeds, 0, r() * 180);
  }
  void pts;
  return out + line(`M${W * 0.28} ${H * 0.3}Q${W * 0.4} ${H * 0.2} ${W * 0.56} ${H * 0.2}`, D);
}

// Half a baked potato, cut lengthwise and set cut face up: a thin rim of
// skin around the whole flesh face, the flesh fluffed with a fork.
function potatoHalf(W, H, skin, flesh, seed) {
  const cx = W / 2, cy = H / 2;
  const r = rng(seed);
  let out = shape(blob(cx, cy, W * 0.46, H * 0.4, { n: 12, jitter: 0.04, seed }), skin, P);
  out += shape(blob(cx, cy, W * 0.4, H * 0.32, { n: 12, jitter: 0.04, seed: seed + 1 }), flesh, D);
  for (let i = 0; i < 6; i++) {
    const x = W * (0.28 + r() * 0.44), y = cy + (r() - 0.5) * H * 0.34;
    out += line(`M${f1(x - 3)} ${f1(y)}q3 -2.5 6 0`, D);
  }
  return out;
}

// n servings of potato (½ steps): whole split potatoes nested, plus one
// cut-face-up half when the amount ends in ½.
function potatoes(W, H, q, skin, flesh, seed) {
  const whole = Math.floor(q), half = q - whole >= 0.5;
  const items = nestItems(whole + (half ? 1 : 0), W, H, qSeed(seed, q));
  // Each potato gets its own outline seed, so no two are the same shape
  // (never a scaled copy: the outline stays P everywhere).
  return arrange(items, W, H, (it, i) => (half && i === items.length - 1
    ? potatoHalf(W, H, skin, flesh, seed + 10 * i + 5)
    : splitPotato(W, H, skin, flesh, seed + 10 * i)), { ex: W * 0.47, ey: H * 0.46 });
}

// A top-down baked potato or sweet potato, split lengthwise.
function splitPotato(W, H, skin, flesh, seed) {
  const cx = W / 2, cy = H / 2;
  const r = rng(seed);
  let out = shape(blob(cx, cy, W * 0.46, H * 0.44, { n: 12, jitter: 0.04, seed }), skin, P);
  // The open split: a lens of fluffy flesh.
  const lens = `M${W * 0.14} ${cy}C${W * 0.3} ${H * 0.18} ${W * 0.7} ${H * 0.18} ${W * 0.86} ${cy}C${W * 0.7} ${H * 0.82} ${W * 0.3} ${H * 0.82} ${W * 0.14} ${cy}Z`;
  out += shape(lens, flesh, D);
  for (let i = 0; i < 7; i++) {
    const x = W * (0.3 + r() * 0.4), y = cy + (r() - 0.5) * H * 0.3;
    out += line(`M${x - 3} ${y}q3 -2.5 6 0`, D);
  }
  // A few skin marks.
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2;
    out += ellipse(cx + Math.cos(a) * W * 0.4, cy + Math.sin(a) * H * 0.37, 1.4, 0.8, INK, 0, r() * 180);
  }
  return out;
}

export const BATCH_2 = {
  oatmeal: {
    tray: () => sourceTray('oatmeal-bowl'),
    // A bigger bowl for more oatmeal (diameter ∝ q^⅓); the flakes keep
    // their size, their count follows the oats' surface.
    quantities: true,
    plate: (W, H, q = 1) => {
      // Bowl rim, then a soft pile of oats filling the well (pile(): texture
      // in the mass, a few whole flakes on the crown).
      const sc = grow(q, 1 / 3), a = sc * sc;
      W = f1(W * sc); H = f1(H * sc);
      const cx = W / 2, cy = H / 2;
      let out = ellipse(cx, cy, W * 0.46, H * 0.46, K.bowl, P);
      out += compactTones(pile(cx, cy, { rx: W * 0.36, ry: H * 0.36, piece: [3.6, 2.4], base: C.tan, dark: C.sand, light: C.paleCream,
        tones: [C.cream, C.paleCream, C.sand], count: Math.round(80 * a), gestures: Math.round(12 * a), full: Math.round(6 * a), seed: q === 1 ? 14 : qSeed(14, q), pieceFill: C.paleCream, w: D }));
      return plateSvg(W, H, out + line(`M${f1(W * 0.16)} ${f1(H * 0.34)}Q${f1(W * 0.24)} ${f1(H * 0.16)} ${f1(W * 0.42)} ${f1(H * 0.1)}`, D, C.gray));
    },
  },

  'white-toast': {
    tray: () => sourceTray('bread', { '#FFEEC1': '#FFDE83' }),
    // One whole slice per serving, shingled in a loose fan.
    quantities: true,
    plate: (W, H, q = 1) => q === 1 ? plateSvg(W, H, slice(W, H, C.roast, C.paleYellow)) : arrange(toastFan(q, W, H), W, H, (it, i) => slice(W, H, C.roast, C.paleYellow, null, 23 + i * 7)),
  },

  'wheat-toast': {
    tray: () => sourceTray('bread', { '#CE8E63': K.wheatCrust, '#FFEEC1': K.wheatCrumb }),
    // One whole slice per serving, shingled in a loose fan.
    quantities: true,
    plate: (W, H, q = 1) => q === 1 ? plateSvg(W, H, slice(W, H, K.wheatCrust, K.wheatCrumb, K.seed)) : arrange(toastFan(q, W, H), W, H, (it, i) => slice(W, H, K.wheatCrust, K.wheatCrumb, K.seed, 23 + i * 7)),
  },

  bagel: {
    tray: () => sourceTray('bagel'),
    // A serving is two halves, so ½ is ONE half, cut side up (user,
    // 2026-12-15); each ½ more adds a half, overlapping loosely.
    quantities: true,
    plate: (W, H, q = 1) => {
      const half = (cx, cy, R) =>
        ellipse(cx, cy, R, R, C.roast, P) + ellipse(cx, cy, R * 0.84, R * 0.84, C.cream, D) + ellipse(cx, cy, R * 0.3, R * 0.3, C.white, P);
      const R = W * 0.34;
      if (q === 1) {
        // Two halves; the back half peeks out behind the front.
        return plateSvg(W, H, half(W * 0.62, H * 0.38, R) + half(W * 0.38, H * 0.62, R) +
          line(`M${W * 0.2} ${H * 0.56}Q${W * 0.24} ${H * 0.42} ${W * 0.36} ${H * 0.36}`, D, C.tan));
      }
      const n = Math.round(q * 2);
      const u = 2 * R + 2;
      const crumb = (it) => line(`M${f1(u * 0.2)} ${f1(u * 0.5)}Q${f1(u * 0.24)} ${f1(u * 0.32)} ${f1(u * 0.4)} ${f1(u * 0.24)}`, D, C.tan);
      return arrange(halfCluster(n, R, qSeed(3, q)), u, u, (it) => half(u / 2, u / 2, R) + crumb(it), { ex: R + 1, ey: R + 1 });
    },
  },

  'white-rice': {
    tray: () => sourceTray('rice'),
    // A wider (and taller) heap of the same-size grains.
    quantities: true,
    plate: (W, H, q = 1) => moundQ(W, H, q, { rx: 0.42, ry: 0.41, piece: [2.8, 1.25], base: C.cream, dark: C.tan, light: C.white,
      tones: [C.white, K.riceGrain, C.paleCream], count: 84, gestures: 12, full: 7, seed: 31, pieceFill: C.white }),
  },

  'brown-rice': {
    tray: () => sourceTray('rice', { '#F9F6F2': K.brownRice }),
    quantities: true,
    plate: (W, H, q = 1) => moundQ(W, H, q, { rx: 0.42, ry: 0.41, piece: [2.8, 1.3], base: C.sand, dark: C.lightBrown, light: C.tan,
      tones: [C.tan, K.brownRice, C.sand, C.paleCream], count: 84, gestures: 12, full: 7, seed: 32, pieceFill: C.tan }),
  },

  quinoa: {
    tray: () => sourceTray('rice', { '#F9F6F2': C.tan }),
    quantities: true,
    plate: (W, H, q = 1) => moundQ(W, H, q, { rx: 0.42, ry: 0.41, piece: [1.8, 1.7], base: C.tan, dark: C.sand, light: C.paleCream,
      tones: [C.paleCream, C.cream, C.sand, C.tan], count: 82, gestures: 5, full: 7, seed: 33, pieceFill: C.paleCream }),
  },

  spaghetti: {
    tray: () => sourceTray('pasta'),
    // A wider nest of the same-width noodles: more strands, same twirl.
    quantities: true,
    plate: (W, H, q = 1) => {
      // A twirled nest drawn like the tray icon's noodles (gold bands with ink
      // edges), dense enough that the whole mass is noodles: wide lower loops
      // in a shaded gold, tighter top loops in the icon's gold, a twirl on top.
      const W1 = W, sc = grow(q, 0.4);
      W = f1(W * sc); H = f1(H * sc);
      const cx = W / 2, cy = H / 2, r = rng(q === 1 ? 9 : qSeed(9, q)), ky = H / W;
      let out = shape(blob(cx, cy, W * 0.37, H * 0.36, { n: 12, jitter: 0.05, seed: 9 }), K.pastaShade, P);
      const strand = (rr, a0, span, ox, oy, fill) => {
        const pts = [];
        const steps = Math.max(3, Math.round(span / 0.75));
        for (let t = 0; t <= steps; t++) {
          const a = a0 + (t / steps) * span, k = 1 + (r() - 0.5) * 0.08;
          pts.push([cx + ox + Math.cos(a) * rr * k, cy + oy + Math.sin(a) * rr * ky * k]);
        }
        const d = smooth(pts, false);
        // Ink band then gold band per strand (so strands weave); the shared
        // stroke attributes live on the wrapping <g>.
        return `<path d="${d}" stroke="${INK}" stroke-width="2.7"/><path d="${d}" stroke="${fill}" stroke-width="2.05"/>`;
      };
      out += '\u0001';
      const nStrands = Math.round(22 * sc * sc);
      for (let i = 0; i < nStrands; i++) {
        const t = i / nStrands; // outer → inner
        const rr = W * (0.37 - t * 0.29) * (0.94 + r() * 0.08);
        const fill = t < 0.4 ? K.pastaShade : C.gold;
        out += strand(rr, r() * Math.PI * 2, 1.6 + r() * 2.2, (r() - 0.5) * W * 0.05, (r() - 0.5) * H * 0.05, fill);
      }
      // the fork twirl on the crown
      const tw = [];
      for (let t = 0; t < 14; t++) { const a = t * 0.75, rr = W1 * (0.03 + t * 0.005); tw.push([cx + Math.cos(a) * rr, cy - H * 0.03 + Math.sin(a) * rr * ky]); }
      const d = smooth(tw, false);
      return plateSvg(W, H, out.replace('\u0001', '<g fill="none" stroke-linejoin="round" stroke-linecap="round">') + '</g>' + line(d, 2.7) + line(d, 2.05, C.gold));
    },
  },

  'corn-tortillas': {
    tray: () => {
      // A small stack of tortillas at a 3/4 view.
      let out = '';
      [70, 60, 50].forEach((y) => (out += ellipse(50, y, 42, 15, C.paleYellow, T)));
      const r = rng(5);
      for (let i = 0; i < 7; i++) out += ellipse(50 + (r() - 0.5) * 56, 50 + (r() - 0.5) * 16, 3.2, 1.6, K.toast, 0, r() * 180);
      return traySvg(out + line('M22 46Q30 40 44 38', T * 0.7));
    },
    // Two whole tortillas in a small offset stack (review: full rounds read
    // better than folded halves). Sized to the canvas, so the footprint in
    // foods.mjs sets how big they are.
    // A serving is 2 tortillas: ½ is one, and more servings stack more
    // rounds with offset edges (the footprint barely grows).
    quantities: true,
    plate: (W, H, q = 1) => {
      const ox = W * 0.05, oy = H * 0.04;
      const R = Math.min(W / 2 - ox, H / 2 - oy) - 2;
      const r = rng(6);
      if (q !== 1) {
        const n = Math.round(q * 2);
        const rs = rng(qSeed(6, q));
        const items = [];
        let x = 0, y = 0;
        for (let i = 0; i < n; i++) {
          items.push({ x, y, rot: 0 });
          const a = rs() * Math.PI * 2, d = 4 + rs() * 5; // each round lands a little off the last
          x = Math.max(-12, Math.min(12, x + Math.cos(a) * d));
          y = Math.max(-11, Math.min(11, y + Math.sin(a) * d));
        }
        const u = 2 * R + 4;
        return arrange(items, u, u, (it, i) => {
          const edge = blob(u / 2, u / 2, R, R * 0.98, { n: 16, jitter: 0.025, seed: 61 + i * 5 });
          let spots = '';
          // Only the top round shows its toasted spots; the rest show an edge.
          if (i === n - 1) for (let k = 0; k < 12; k++) {
            const a = rs() * Math.PI * 2, kk = Math.sqrt(rs()) * 0.8;
            spots += ellipse(u / 2 + Math.cos(a) * R * kk, u / 2 + Math.sin(a) * R * kk, R * (0.05 + rs() * 0.05), R * (0.03 + rs() * 0.03), k % 3 ? K.toast : K.char, 0, rs() * 180);
          }
          return shape(edge, C.paleYellow, P) + spots;
        }, { ex: R + 2, ey: R + 2 });
      }
      const tortilla = (x, y, seed, nSpots) => {
        const edge = blob(x, y, R, R * 0.98, { n: 16, jitter: 0.025, seed });
        let spots = '';
        for (let i = 0; i < nSpots; i++) {
          const a = r() * Math.PI * 2, k = Math.sqrt(r()) * 0.8;
          spots += ellipse(x + Math.cos(a) * R * k, y + Math.sin(a) * R * k, R * (0.05 + r() * 0.05), R * (0.03 + r() * 0.03), i % 3 ? K.toast : K.char, 0, r() * 180);
        }
        return shape(edge, C.paleYellow, P) + spots;
      };
      const bottom = tortilla(W / 2 + ox, H / 2 + oy, 61, 5);
      const top = tortilla(W / 2 - ox, H / 2 - oy, 62, 12);
      const curve = line(`M${W / 2 - ox - R * 0.55} ${H / 2 - oy - R * 0.62}Q${W / 2 - ox - R * 0.2} ${H / 2 - oy - R * 0.8} ${W / 2 - ox + R * 0.2} ${H / 2 - oy - R * 0.78}`, D);
      return plateSvg(W, H, bottom + top + curve);
    },
  },

  'baked-potato': {
    tray: () => sourceTray('potato'),
    // ½ = one half, cut face up; each serving after is another whole potato.
    quantities: true,
    plate: (W, H, q = 1) => (q === 1 ? plateSvg(W, H, splitPotato(W, H, C.brown, C.paleCream, 41)) : potatoes(W, H, q, C.brown, C.paleCream, 41)),
  },

  'mashed-potatoes': {
    tray: () => sourceTray('oatmeal-bowl', { '#EECE9A': '#FFEEC1' }),
    // A wider scoop: the spoon swirl keeps its size, with more ridges
    // around it as the heap spreads.
    quantities: true,
    plate: (W, H, q = 1) => {
      const W1 = W, H1 = H, sc = grow(q, 0.4);
      W = f1(W * sc); H = f1(H * sc);
      const cx = W / 2, cy = H / 2;
      let out = shape(blob(cx, cy, W * 0.44, H * 0.43, { n: 10, jitter: 0.1, seed: q === 1 ? 51 : qSeed(51, q) }), C.paleYellow, P);
      // Spoon-swirl ridges, at the one-serving size, centred.
      const ox = cx - W1 / 2, oy = cy - H1 / 2;
      const X = (v) => f1(ox + W1 * v), Y = (v) => f1(oy + H1 * v);
      out += line(`M${X(0.24)} ${Y(0.5)}C${X(0.24)} ${Y(0.2)} ${X(0.78)} ${Y(0.2)} ${X(0.76)} ${Y(0.5)}C${X(0.74)} ${Y(0.74)} ${X(0.36)} ${Y(0.74)} ${X(0.36)} ${Y(0.5)}C${X(0.36)} ${Y(0.36)} ${X(0.64)} ${Y(0.36)} ${X(0.62)} ${Y(0.5)}`, D);
      // Short ridges where the spoon pushed the edge: one per serving-ish.
      const r = rng(qSeed(52, q));
      const nr = Math.max(1, Math.round(sc * sc));
      for (let i = 0; i < nr; i++) {
        const a = (i / nr) * Math.PI * 2 + r() * 0.8 + 2.2, k = 0.7 + r() * 0.12;
        const x = cx + Math.cos(a) * W * 0.44 * k, y = cy + Math.sin(a) * H * 0.43 * k;
        const t = a + Math.PI / 2, dx = Math.cos(t) * 6, dy = Math.sin(t) * 6;
        out += line(`M${f1(x - dx)} ${f1(y - dy)}Q${f1(x + Math.cos(a) * 2)} ${f1(y + Math.sin(a) * 2)} ${f1(x + dx)} ${f1(y + dy)}`, D);
      }
      return plateSvg(W, H, out);
    },
  },

  'sweet-potato': {
    tray: () => sourceTray('potato', { '#A07B5A': K.sweetSkin }),
    quantities: true,
    plate: (W, H, q = 1) => (q === 1 ? plateSvg(W, H, splitPotato(W, H, K.sweetSkin, K.sweetFlesh, 42)) : potatoes(W, H, q, K.sweetSkin, K.sweetFlesh, 42)),
  },

  'french-fries': {
    tray: () => sourceTray('french-fries'),
    // More fries of the same size in a wider, heaping pile.
    quantities: true,
    plate: (W, H, q = 1) => {
      // A loose pile of fries, no carton.
      const W1 = W, sc = grow(q, 0.45);
      W = f1(W * sc); H = f1(H * sc);
      const r = rng(q === 1 ? 71 : qSeed(71, q));
      let out = '';
      const n = Math.round(14 * q);
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r());
        const x = W / 2 + Math.cos(a) * W * 0.3 * d, y = H / 2 + Math.sin(a) * H * 0.28 * d, rot = r() * 180;
        const L = W1 * (0.3 + r() * 0.14), w = 7;
        const pts = rotPts([[x - L / 2, y - w / 2], [x + L / 2, y - w / 2], [x + L / 2, y + w / 2], [x - L / 2, y + w / 2]], rot, x, y);
        out += shape(roundPoly(pts, 1.4), i % 4 ? C.yellow : K.fryShade, D);
      }
      return plateSvg(W, H, out);
    },
  },
};
