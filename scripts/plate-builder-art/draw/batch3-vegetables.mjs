// Batch 3: vegetables. tray(): 100-unit upright icon. plate(W, H, q): top-down
// portion for q servings; W×H mm is ONE serving's footprint. Every plate
// drawer is quantity-aware (docs/plate-builder-portion-scaling.md §3b):
// pieces and outlines keep their mm size at every q, more servings mean
// more pieces in a fresh arrangement, and the viewBox grows to fit.
// Plate portions drop stems, cores and seeds.
import {
  C, INK, TRAY_W as T, PLATE_W as P, DETAIL as D, rng, blob, smooth, roundPoly, rotPts,
  shape, fillOnly, line, ellipse, traySvg, plateSvg, sourceTray, pile, pileQ, qSeed, scatterPoints, grow,
} from './lib.mjs';

// Extra palette entries (all in style.json).
const V = {
  red: '#BF3C43', redLight: '#E14E44', redPale: '#E38374', tomato: '#D85927',
  carrot: '#ED7D0C', carrotDark: '#BF691B', corn: '#FBCE1D', cornDark: '#E8C223',
  kernel: '#FBD862', kernelDeep: '#F1AE30', stem: '#9BAF46',
};

// A tube along a gently bent centre line: green beans, pepper strips, carrots.
// half(t) gives the half-width at t ∈ [-1, 1]; bend bows the middle sideways.
function tube(cx, cy, len, half, bend = 0, rot = 0, steps = 8) {
  const L = [], R = [];
  for (let i = 0; i <= steps; i++) {
    const t = -1 + (2 * i) / steps;
    const x = (t * len) / 2, y = bend * (1 - t * t);
    const dy = -2 * bend * t / (len / 2); // slope of the centre line
    const nl = Math.hypot(1, dy), nx = -dy / nl, ny = 1 / nl;
    const h = half(t);
    L.push([x + nx * h, y + ny * h]);
    R.push([x - nx * h, y - ny * h]);
  }
  const capA = [(-len / 2) - half(-1) * 0.8, 0], capB = [len / 2 + half(1) * 0.8, 0];
  const pts = [capA, ...L, capB, ...R.reverse()];
  return smooth(rotPts(pts.map(([x, y]) => [x + cx, y + cy]), rot, cx, cy));
}

// A natural, asymmetric heap (user review 2026-12-14: "strangely
// symmetrical"). Pieces are placed one at a time, each leaning against a
// random earlier piece, so the heap grows in clumps with an uneven outline.
// sizes: collision radius per piece (mm). Returns pieces fitted to W×H, in
// placement order (later = on top): { x, y, k (size scale), rot, i, z }.
function heapPlace(sizes, r, tight) {
  const placed = [{ x: 0, y: 0, r: sizes[0] }];
  for (let i = 1; i < sizes.length; i++) {
    let best = null;
    for (let tries = 0; tries < 30; tries++) {
      const p = placed[Math.floor(r() * placed.length)];
      const a = r() * Math.PI * 2, d = (p.r + sizes[i]) * (tight + r() * 0.25);
      const c = { x: p.x + Math.cos(a) * d * 1.15, y: p.y + Math.sin(a) * d * 0.9, r: sizes[i] };
      const crowd = Math.min(...placed.map((q) => Math.hypot(q.x - c.x, q.y - c.y) / (q.r + c.r)));
      const spread = Math.hypot(c.x, c.y);
      const score = (crowd > 0.55 ? 0 : 10) + spread * 0.02 + r() * 0.3;
      if (!best || score < best.score) best = { ...c, score };
    }
    placed.push(best);
  }
  return placed;
}
const boundsOf = (placed) => [
  Math.min(...placed.map((q) => q.x - q.r)), Math.min(...placed.map((q) => q.y - q.r)),
  Math.max(...placed.map((q) => q.x + q.r)), Math.max(...placed.map((q) => q.y + q.r)),
];

function heap(sizes, seed, W, H, { margin = 3, tight = 0.62 } = {}) {
  const r = rng(seed);
  const placed = heapPlace(sizes, r, tight);
  const [x0, y0, x1, y1] = boundsOf(placed);
  const k = Math.min((W - 2 * margin) / (x1 - x0), (H - 2 * margin) / (y1 - y0));
  return placed.map((q, i) => ({
    x: W / 2 + (q.x - (x0 + x1) / 2) * k, y: H / 2 + (q.y - (y0 + y1) / 2) * k, k, rot: r() * 360, i, z: r(),
  }));
}

// heap() for q servings. q=1 is exactly heap() on the W×H canvas. Otherwise
// the one-serving piece scale (k) is kept, there are q times as many pieces
// (the one-serving sizes, shuffled and varied a little), they get a fresh
// arrangement, and the canvas is fitted round them. `pileUp` lets bigger
// heaps overlap more (leaves pile up: area grows slower than amount).
// Returns { ps, sizes, W, H }; draw piece p at sizes[p.i] * p.k.
// mound: for mounds, the heap's area follows q^0.8 (it piles up rather
// than spreading); the piece centres are drawn in toward the middle until it
// fits, the pieces keeping their size. reach: how far a drawn piece extends
// past its heap radius (leaves are drawn longer than their slot), so the
// canvas never clips one.
function heapQ(sizes1, seed, W, H, q, { margin = 3, tight = 0.62, pileUp = 0, mound = false, reach = 1 } = {}) {
  const base = heap(sizes1, seed, W, H, { margin, tight });
  if (q === 1) return { ps: base, sizes: sizes1, W, H };
  const k = base[0].k;
  const r = rng(qSeed(seed, q));
  const n = Math.max(1, Math.round(sizes1.length * q));
  const order = [...sizes1.keys()];
  const sizes = Array.from({ length: n }, (_, i) => {
    if (i % sizes1.length === 0) order.sort(() => r() - 0.5);
    return sizes1[order[i % sizes1.length]] * (0.92 + r() * 0.16);
  });
  const placed = heapPlace(sizes, r, tight * q ** -pileUp);
  if (mound) {
    const [a0, b0, a1, b1] = boundsOf(base.map((p, i) => ({ x: p.x / k, y: p.y / k, r: sizes1[i] })));
    const target = (a1 - a0) * (b1 - b0) * q ** 0.8;
    for (let it = 0; it < 6; it++) {
      const [c0, d0, c1, d1] = boundsOf(placed);
      const area = (c1 - c0) * (d1 - d0);
      if (area <= target * 1.03) break;
      const mx = (c0 + c1) / 2, my = (d0 + d1) / 2, f = Math.sqrt(target / area);
      placed.forEach((p) => { p.x = mx + (p.x - mx) * f; p.y = my + (p.y - my) * f; });
    }
  }
  // the canvas allows for how far pieces are drawn past their slot
  const reachOut = placed.map((p) => ({ x: p.x, y: p.y, r: p.r * reach }));
  const [x0, y0, x1, y1] = boundsOf(reachOut);
  const Wq = +((x1 - x0) * k + 2 * margin).toFixed(1), Hq = +((y1 - y0) * k + 2 * margin).toFixed(1);
  const ps = placed.map((p, i) => ({ x: margin + (p.x - x0) * k, y: margin + (p.y - y0) * k, k, rot: r() * 360, i, z: r() }));
  return { ps, sizes, W: Wq, H: Hq };
}

// Compact path data for the bigger multi-serving files: relative commands,
// 0.1 mm precision, no redundant separators. Renders identically.
function minPath(d) {
  const toks = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  const f = (v) => { let t = String(+v.toFixed(1)); if (t === '-0') t = '0'; return t.replace(/^(-?)0\./, '$1.'); };
  const join = (nums) => nums.reduce((acc, t) => {
    if (!acc) return t;
    const last = acc.slice(acc.search(/[^\s]*$/));
    const sep = t.startsWith('-') || (t.startsWith('.') && /\.\d*$/.test(last) && !/[a-z]$/i.test(last)) ? '' : ' ';
    return acc + sep + t;
  }, '');
  const r1 = (v) => Math.round(v * 10) / 10;
  let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0, out = '';
  const n = () => +toks[i++];
  const ARGS = { M: 2, L: 2, C: 6, Q: 4, A: 7, T: 2, S: 4, H: 1, V: 1, Z: 0 };
  while (i < toks.length) {
    if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++];
    else if (cmd === 'M') cmd = 'L'; else if (cmd === 'm') cmd = 'l';
    const U = cmd.toUpperCase(), rel = cmd !== U;
    if (U === 'Z') { out += 'z'; cx = sx; cy = sy; continue; }
    const a = Array.from({ length: ARGS[U] }, n);
    const ox = rel ? cx : 0, oy = rel ? cy : 0;
    let nx, ny, parts;
    if (U === 'H') { nx = r1(a[0] + (rel ? cx : 0)); ny = cy; parts = [f(nx - cx)]; out += 'h'; }
    else if (U === 'V') { ny = r1(a[0] + (rel ? cy : 0)); nx = cx; parts = [f(ny - cy)]; out += 'v'; }
    else if (U === 'A') { nx = r1(a[5] + ox); ny = r1(a[6] + oy); parts = [f(a[0]), f(a[1]), f(a[2]), String(a[3]), String(a[4]), f(nx - cx), f(ny - cy)]; out += 'a'; }
    else {
      // absolute positions are rounded first, so relative steps never drift
      const pts = [];
      for (let k = 0; k < a.length; k += 2) pts.push([r1(a[k] + ox), r1(a[k + 1] + oy)]);
      [nx, ny] = pts[pts.length - 1];
      const first = out === '' && U === 'M';
      parts = pts.flatMap(([x, y]) => first ? [f(x), f(y)] : [f(x - cx), f(y - cy)]);
      out += first ? 'M' : U.toLowerCase();
    }
    out += join(parts);
    cx = nx; cy = ny;
    if (U === 'M') { sx = cx; sy = cy; }
  }
  return out;
}
// Also: float noise in widths is rounded, and consecutive stroke-only paths
// with identical style merge into one path (opaque strokes of one colour
// look the same drawn together or apart).
function compact(svg) {
  let out = svg.replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${+(+w).toFixed(2)}"`);
  const re = /<path d="([^"]*)"( fill="none"[^>]*)\/>\s*<path d="([^"]*)"\2\/>/g;
  for (let prev = ''; prev !== out;) { prev = out; out = out.replace(re, '<path d="$1$3"$2/>'); }
  out = out.replace(/ d="([^"]+)"/g, (_, d) => ` d="${minPath(d)}"`);
  // a path drawn twice (filled, then re-outlined on top) is stored once and
  // referenced twice; <use> passes its fill and stroke to the stored path
  const seen = new Map();
  for (const m of out.matchAll(/<path d="([^"]+)"/g)) seen.set(m[1], (seen.get(m[1]) || 0) + 1);
  let defs = '', k = 0;
  for (const [d, count] of seen) {
    if (count < 2 || d.length < 60) continue;
    const id = `u${k++}`;
    defs += `<path id="${id}" d="${d}"/>`;
    out = out.split(`<path d="${d}"`).join(`<use href="#${id}"`);
  }
  return defs ? out.replace(/(<svg[^>]*>)/, `$1<defs>${defs}</defs>`) : out;
}

// Long pieces (strips, carrots, ears) are laid out in their own coordinates;
// this fits the canvas round their extents. items: [{ x, y, hx, hy }] with
// half-extents; returns [dx, dy, W, H] to shift by.
function fitBox(items, margin) {
  const x0 = Math.min(...items.map((t) => t.x - t.hx)), x1 = Math.max(...items.map((t) => t.x + t.hx));
  const y0 = Math.min(...items.map((t) => t.y - t.hy)), y1 = Math.max(...items.map((t) => t.y + t.hy));
  return [margin - x0, margin - y0, +(x1 - x0 + 2 * margin).toFixed(1), +(y1 - y0 + 2 * margin).toFixed(1)];
}
// Half-extents of a segment of length len at heading deg, width w.
const segExtent = (len, deg, w) => {
  const a = (deg * Math.PI) / 180;
  return [Math.abs(Math.cos(a)) * len / 2 + w, Math.abs(Math.sin(a)) * len / 2 + w];
};

// Many unrotated ellipses of one fill as ONE path (keeps files small).
function ellipsesPath(list, fill) {
  const q = (v) => +v.toFixed(1);
  const d = list.map(([x, y, rx, ry]) => `M${q(x - rx)} ${q(y)}a${q(rx)} ${q(ry)} 0 1 0 ${q(2 * rx)} 0a${q(rx)} ${q(ry)} 0 1 0 ${q(-2 * rx)} 0`).join('');
  return d ? `<path d="${d}" fill="${fill}"/>` : '';
}

// Scatter n points inside an ellipse, deterministic.
function scatter(cx, cy, rx, ry, n, seed) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, k = Math.sqrt(r());
    out.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, r()]);
  }
  return out;
}

// A leafy piece seen from above: ruffled blob plus a midrib.
function leaf(cx, cy, rx, ry, rot, fill, rib, seed, { jitter = 0.12, n = 12 } = {}) {
  const a = (rot * Math.PI) / 180;
  const ex = Math.cos(a) * rx * 0.85, ey = Math.sin(a) * rx * 0.85;
  return shape(blob(cx, cy, rx, ry, { n, jitter, seed, rot }), fill, P) +
    line(`M${cx - ex} ${cy - ey}Q${cx + Math.sin(a) * ry * 0.15} ${cy - Math.cos(a) * ry * 0.15} ${cx + ex} ${cy + ey}`, D * 1.4, rib);
}

// A broccoli floret from above, drawn like the set's broccoli: a crown of
// overlapping, individually outlined round lobes (#80932F) with small ink
// curls, and a short pale stem (#9BAF46) peeking out from under one side,
// cut flat at the end. `away` points the stem away from the heap's centre so
// stems tuck outward instead of crossing other crowns.
function floret(cx, cy, r, away, seed) {
  const rr = rng(seed);
  const ux = Math.cos(away), uy = Math.sin(away);
  // stem under the crown
  const sl = r * (1.05 + rr() * 0.25), sw = r * 0.34;
  const stemAng = (away * 180) / Math.PI;
  let out = shape(tube(cx + ux * sl * 0.6, cy + uy * sl * 0.6, sl, (t) => sw * (0.85 + 0.15 * t), (rr() - 0.5) * 2, stemAng), V.stem, P);
  out += ellipse(cx + ux * (sl * 1.1 + sw * 0.2), cy + uy * (sl * 1.1 + sw * 0.2), sw * 0.42, sw * 0.95, '#ADAD45', D, stemAng);
  // crown: one scalloped silhouette (the union of the lobes, as in the tray
  // icon), then only a few inner lobe lines and ink curls
  const m = 6 + Math.floor(rr() * 2), lobes = [];
  const a0 = rr() * Math.PI * 2;
  for (let i = 0; i < m; i++) {
    const a = a0 + (i / m) * Math.PI * 2 + (rr() - 0.5) * 0.45;
    const d = r * (0.48 + rr() * 0.12);
    lobes.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.92, r * (0.42 + rr() * 0.1), a]);
  }
  const top = [cx + (rr() - 0.5) * r * 0.2, cy - r * 0.06, r * (0.52 + rr() * 0.06)];
  const all = [...lobes.map(([x, y, lr]) => [x, y, lr, lr * 0.95]), [top[0], top[1], top[2], top[2] * 0.95]];
  const q = (v) => +v.toFixed(1);
  const d = all.map(([x, y, rx, ry]) => `M${q(x - rx)} ${q(y)}a${q(rx)} ${q(ry)} 0 1 0 ${q(2 * rx)} 0a${q(rx)} ${q(ry)} 0 1 0 ${q(-2 * rx)} 0`).join('');
  out += `<path d="${d}" fill="${C.olive}" stroke="${INK}" stroke-width="${P * 2}" stroke-linejoin="round"/><path d="${d}" fill="${C.olive}"/>`;
  // inner lines: the top lobe's lower rim, and the rims of two ring lobes
  const arc = (x, y, lr, from, to) => {
    const pt = (t) => [q(x + Math.cos(t) * lr), q(y + Math.sin(t) * lr * 0.95)];
    const [x0, y0] = pt(from), [x1, y1] = pt(to);
    return line(`M${x0} ${y0}A${q(lr)} ${q(lr * 0.95)} 0 0 1 ${x1} ${y1}`, D * 1.1, INK);
  };
  out += arc(top[0], top[1], top[2], -0.2, 2.4);
  lobes.filter((_, i) => i % 3 === 0).forEach(([x, y, lr, a]) => { out += arc(x, y, lr, a + 0.9, a + 2.3); });
  // curls on the lit side, like the tray icon
  for (const [x, y, lr] of [top, lobes[1]]) {
    out += line(`M${q(x - lr * 0.55)} ${q(y + lr * 0.1)}Q${q(x - lr * 0.5)} ${q(y - lr * 0.45)} ${q(x - lr * 0.05)} ${q(y - lr * 0.55)}`, D, INK);
  }
  return out;
}

// Halved cherry tomato (cut side up) or a whole one (skin side up).
function tomatoHalf(cx, cy, r, rot, cut) {
  if (!cut) {
    return ellipse(cx, cy, r, r * 0.95, V.tomato, P) +
      line(`M${cx - r * 0.5} ${cy - r * 0.2}Q${cx - r * 0.35} ${cy - r * 0.6} ${cx} ${cy - r * 0.65}`, D * 1.6, V.redPale);
  }
  let out = ellipse(cx, cy, r, r * 0.95, V.tomato, P) + ellipse(cx, cy, r * 0.8, r * 0.76, V.redLight, 0);
  for (let i = 0; i < 3; i++) {
    const a = ((rot + i * 120) * Math.PI) / 180;
    const x = cx + Math.cos(a) * r * 0.42, y = cy + Math.sin(a) * r * 0.42;
    out += ellipse(x, y, r * 0.3, r * 0.2, V.redPale, 0, rot + i * 120);
    out += ellipse(x, y, r * 0.09, r * 0.07, C.paleYellow, 0) + ellipse(x + Math.cos(a) * r * 0.12, y + Math.sin(a) * r * 0.12, r * 0.08, r * 0.06, C.paleYellow, 0);
  }
  return out + ellipse(cx, cy, r * 0.14, r * 0.14, V.redPale, 0);
}

// Raw bell-pepper strips: each is a slice of the curved pepper wall, so it
// bows along an arc, its width varies, and its ends are cut square-ish. Skin
// side up shows the glossy color with a pale band of pith along the inner
// edge (with the odd rib bump); a few lie pith side up, showing the paler
// inner face and the ribs.
const PEPPER = {
  [V.red]: { inner: V.redPale, gloss: V.redLight },
  [V.corn]: { inner: C.paleYellow, gloss: C.paleCream },
  [C.olive]: { inner: '#ADAD45', gloss: C.lime },
};
const PITH = '#F4ECE4';
function strip(cx, cy, len, w0, w1, curve, rot, fill, pithUp, seed) {
  const r = rng(seed);
  const n = 7, outer = [], inner = [], edge = [];
  // centre line: an arc of sagitta `curve`, from -len/2 to len/2
  for (let i = 0; i <= n; i++) {
    const t = -1 + (2 * i) / n;
    const x = (t * len) / 2, y = -curve * (1 - t * t);
    const slope = (2 * curve * t) / (len / 2);
    const nl = Math.hypot(1, slope), nx = -slope / nl, ny = 1 / nl;
    const w = (w0 + (w1 - w0) * (i / n)) * (1 + (r() - 0.5) * 0.12);
    outer.push([x - nx * w / 2, y - ny * w / 2]);
    inner.push([x + nx * w / 2, y + ny * w / 2]);
    edge.push([x + nx * w * 0.2, y + ny * w * 0.2]);
  }
  // square-ish cut ends, slightly skewed
  const sk = () => (r() - 0.5) * 2.5;
  const mv = (pts) => rotPts(pts.map(([x, y]) => [x + cx, y + cy]), rot, cx, cy);
  const O = mv(outer), I = mv(inner), E = mv(edge);
  const sm = (pts) => smooth(pts, false).replace(/^M/, 'L');
  const body = `M${O[0][0].toFixed(1)} ${O[0][1].toFixed(1)}${sm(O).slice(1).replace(/^[^C]*/, '')}L${(I[n][0] + sk()).toFixed(1)} ${I[n][1].toFixed(1)}${sm([...I].reverse()).replace(/^L[^C]*/, '')}Z`;
  const pithBand = `M${E[0][0].toFixed(1)} ${E[0][1].toFixed(1)}${sm(E).replace(/^L[^C]*/, '')}L${I[n][0].toFixed(1)} ${I[n][1].toFixed(1)}${sm([...I].reverse()).replace(/^L[^C]*/, '')}Z`;
  const t = PEPPER[fill];
  let out = '';
  if (pithUp) {
    out += shape(body, t.inner, P);
    // ribs: pale ridges where the pepper's inner walls were cut away
    for (const j of [2 + Math.floor(r() * 2), 5 + Math.floor(r() * 2)]) {
      const [ox, oy] = O[j], [ix, iy] = I[j];
      out += line(`M${(ox + (ix - ox) * 0.22).toFixed(1)} ${(oy + (iy - oy) * 0.22).toFixed(1)}L${(ox + (ix - ox) * 0.8).toFixed(1)} ${(oy + (iy - oy) * 0.8).toFixed(1)}`, D * 2.6, PITH);
    }
    out += line(smooth(O, false), D * 1.6, fill);
  } else {
    out += shape(body, fill, P);
    out += fillOnly(pithBand, PITH);
    // the odd rib bump on the pith edge
    const j = 2 + Math.floor(r() * 3);
    const [bx, by] = E[j];
    out += ellipse(bx, by, 3, 1.8, PITH, 0, rot + (r() - 0.5) * 30);
    out += line(smooth(E, false), D, t.inner);
    // glossy highlight along the skin
    const G = O.slice(1, 5).map(([x, y], i) => [x + (E[i + 2][0] - x) * 0.35, y + (E[i + 2][1] - y) * 0.35]);
    out += line(smooth(G, false), D * 1.5, t.gloss);
    out += shape(body, 'none', P);
  }
  return out;
}

// A loose bundle of n strips for q > 1: centres spread over an area that
// grows across the strips (q^0.8: they pile a little), headings mostly near
// one direction with natural spread and a few crossing strips, drawn in a
// random order. Returns { items, W, H } with items' centres on the canvas.
function stripBundle(n, q, seed, { len: [l0, l1], spreadX, spreadY, w }) {
  const r = rng(seed);
  const d0 = (r() - 0.5) * 16;
  const pts = scatterPoints(n, 0, 0, spreadX * grow(q, 0.2), spreadY * grow(q, 0.8), seed + 1, 7);
  const items = pts.map((p2, i) => {
    const len = l0 + r() * (l1 - l0);
    const cross = r() < 0.18;
    const rot = d0 + (cross ? (r() < 0.5 ? -1 : 1) * (28 + r() * 30) : (r() - 0.5) * 26);
    const [hx, hy] = segExtent(len, rot, w);
    return { x: p2.x, y: p2.y, hx, hy, len, rot, i, z: cross ? 0.5 + r() : r() };
  });
  const [dx, dy, Wq, Hq] = fitBox(items, 3);
  items.forEach((t) => { t.x += dx; t.y += dy; });
  return { items: items.sort((a, b) => a.z - b.z), W: Wq, H: Hq };
}

function pepperStrips(W, H, colors, seed) {
  const r = rng(seed);
  // a loose bundle: mostly one direction, some crossing, uneven spacing
  const lay = [
    [0.42, 0.24, -8, 0.78], [0.55, 0.38, 6, 0.86], [0.38, 0.5, -16, 0.7],
    [0.6, 0.6, 18, 0.74], [0.47, 0.74, -4, 0.82], [0.62, 0.3, -34, 0.6],
  ];
  return lay.map(([fx, fy, rot, lf], i) => {
    const fill = colors[i % colors.length];
    const len = W * lf * (0.95 + r() * 0.1), w0 = 7 + r() * 2.5, w1 = 5.5 + r() * 2.5;
    return strip(W * fx, H * fy, len, w0, w1, 3 + r() * 4, rot + (r() - 0.5) * 6, fill, i === 2 || i === 5, seed * 10 + i);
  }).join('');
}

// Frilly lettuce from above, as the set draws it: a ruffled edge (many
// small waves), a curved midrib and a couple of side veins in a lighter or
// darker green.
function lettuce(cx, cy, rx, ry, rot, fill, seed) {
  const r = rng(seed), n = 18, pts = [];
  const ph = r() * 6, a0 = (rot * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + Math.sin(a * 6 + ph) * 0.08 + (r() - 0.5) * 0.1 - (Math.cos(a) > 0.85 ? 0.12 : 0);
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    pts.push([cx + x * Math.cos(a0) - y * Math.sin(a0), cy + x * Math.sin(a0) + y * Math.cos(a0)]);
  }
  const vein = fill === C.lime ? C.olive : C.lime;
  const u = [Math.cos(a0), Math.sin(a0)], v = [-u[1], u[0]], bend = (r() - 0.5) * ry * 0.5;
  const at = (s, t) => [cx + u[0] * rx * s + v[0] * t, cy + u[1] * rx * s + v[1] * t];
  const q = (p2) => `${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  let out = shape(smooth(pts), fill, P);
  out += line(`M${q(at(-0.75, 0))}Q${q(at(0, bend))} ${q(at(0.7, bend * 0.4))}`, D * 1.3, vein);
  for (const [s2, sg] of [[-0.15, 1], [0.25, -1]]) {
    const b0 = at(s2, bend * 0.6);
    out += line(`M${q(b0)}Q${q([b0[0] + (u[0] * 0.3 + v[0] * sg) * ry * 0.35, b0[1] + (u[1] * 0.3 + v[1] * sg) * ry * 0.35])} ${q([b0[0] + (u[0] * 0.5 + v[0] * sg * 0.7) * ry * 0.6, b0[1] + (u[1] * 0.5 + v[1] * sg * 0.7) * ry * 0.6])}`, D, vein);
  }
  return out;
}

// A whole cherry tomato as the tray salad draws them: red-orange, a little
// highlight, and the dark stem dot.
const cherry = (x, y, rr) =>
  ellipse(x, y, rr, rr * 0.95, V.tomato, P) +
  line(`M${(x - rr * 0.55).toFixed(1)} ${(y + rr * 0.05).toFixed(1)}Q${(x - rr * 0.45).toFixed(1)} ${(y - rr * 0.5).toFixed(1)} ${(x - rr * 0.05).toFixed(1)} ${(y - rr * 0.6).toFixed(1)}`, D * 1.3, V.redPale) +
  ellipse(x + rr * 0.3, y - rr * 0.3, rr * 0.16, rr * 0.16, INK, 0);

// Round 2 (user): red strips "more like real pepper slices, which are more
// complex than slight arcs". A strip cut down a bell pepper's lobed wall:
// its centre line wanders (the wall undulates), one end hooks round where
// the cut met the shoulder or a lobe, its width swells and pinches, the skin
// edge has small lobe bumps, and the inner edge carries an uneven band of
// white pith with, on some strips, a bit of the seed rib and a few seeds.
function realStrip(x0, y0, len, w, h0, hook, fill, pithUp, seed) {
  const r = rng(seed), n = 8, step = len / n;
  const C0 = [], N0 = [];
  let x = x0, y = y0, h = (h0 * Math.PI) / 180;
  const ph = r() * 6, wig = 0.18 + r() * 0.12;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    C0.push([x, y]); N0.push([-Math.sin(h), Math.cos(h)]);
    h += Math.sin(t * 7 + ph) * wig * 0.5 + (t > 0.7 ? (hook * Math.PI) / 180 / (n * 0.3) : 0);
    x += Math.cos(h) * step; y += Math.sin(h) * step;
  }
  const wd = (i) => w * (1 + 0.2 * Math.sin((i / n) * 9 + ph * 1.7)) * (i === n ? 0.8 : 1);
  const outer = C0.map(([cx, cy], i) => [cx + N0[i][0] * (wd(i) / 2 + (i % 2 ? 0.5 : -0.2)), cy + N0[i][1] * (wd(i) / 2 + (i % 2 ? 0.5 : -0.2))]);
  const inner = C0.map(([cx, cy], i) => [cx - N0[i][0] * wd(i) / 2, cy - N0[i][1] * wd(i) / 2]);
  const pithIn = C0.map(([cx, cy], i) => { const k = -wd(i) / 2 + wd(i) * (0.13 + 0.09 * Math.abs(Math.sin(i * 1.9 + ph))); return [cx + N0[i][0] * k, cy + N0[i][1] * k]; });
  // square-cut ends: smooth along each edge, straight across the cuts
  const edge = (pts) => smooth(pts, false).replace(/^M[^C]*/, '');
  const ri = [...inner].reverse(), q = (p2) => `${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  const body = `M${q(outer[0])}${edge(outer)}L${q(ri[0])}${edge(ri)}Z`;
  const t = PEPPER[fill];
  let out;
  if (pithUp) {
    // the inside face: paler wall with two white rib ridges across it
    out = shape(body, t.inner, P);
    for (const j of [2, 5 + Math.floor(r() * 2)]) {
      const [ox, oy] = outer[j], [ix, iy] = inner[j];
      out += line(`M${(ix + (ox - ix) * 0.15).toFixed(1)} ${(iy + (oy - iy) * 0.15).toFixed(1)}Q${((ix + ox) / 2 + 1).toFixed(1)} ${((iy + oy) / 2).toFixed(1)} ${(ix + (ox - ix) * 0.75).toFixed(1)} ${(iy + (oy - iy) * 0.75).toFixed(1)}`, D * 2.4, PITH);
    }
    return out + line(smooth(outer.slice(1, -1), false), D * 1.5, fill) + shape(body, 'none', P);
  }
  out = shape(body, fill, P);
  out += fillOnly(`M${q(pithIn[0])}${edge(pithIn)}L${q(ri[0])}${edge(ri)}Z`, PITH);
  out += line(smooth(pithIn, false), D * 0.8, t.inner);
  // glossy skin: a long soft highlight and a short bright streak, the cue
  // that tells a pepper strip from a strip of bacon
  out += line(smooth(outer.slice(1, 6).map(([ox, oy], i) => [ox + (C0[i + 1][0] - ox) * 0.45, oy + (C0[i + 1][1] - oy) * 0.45]), false), D * 2, t.gloss);
  const [g0, g1] = [2, 3].map((i) => [outer[i][0] + (C0[i][0] - outer[i][0]) * 0.4, outer[i][1] + (C0[i][1] - outer[i][1]) * 0.4]);
  out += line(`M${q(g0)}L${q([g0[0] + (g1[0] - g0[0]) * 0.6, g0[1] + (g1[1] - g0[1]) * 0.6])}`, D * 1.6, C.white);
  // a bit of the seed rib on some strips: a pale bump off the pith edge
  // with a couple of small seeds
  if (r() < 0.6) {
    const j = 3 + Math.floor(r() * 3), [ix, iy] = inner[j], [nx, ny] = N0[j];
    const bx = ix - nx * 0.8, by = iy - ny * 0.8, ang = (Math.atan2(ny, nx) * 180) / Math.PI;
    out += shape(blob(bx, by, 4.4, 2.4, { n: 7, jitter: 0.2, seed: seed + 5, rot: ang + 90 }), PITH, D * 0.8);
    out += ellipse(bx - ny * 1.6, by + nx * 1.6, 1.3, 0.8, C.tan, 0, ang) + ellipse(bx + ny * 1.4 - nx * 0.6, by - nx * 1.4 - ny * 0.6, 1.2, 0.8, C.tan, 0, ang + 40);
  }
  return out + shape(body, 'none', P);
}

// An ear of corn on its side, seen from above, centred on (0, 0): W long,
// H across. Round 2 (user): ridged edges that imply kernels, on the tray
// icon's principle: every kernel is its own outlined, rounded shape in rows,
// and the cob's silhouette is just the outer kernels' outlines. The rows
// across the visible half squeeze together toward the top and bottom edges
// (the cylinder wraps away), the tip rows shrink, and the stem end is a flat
// cut. Kernels sit on a dark cob so the gaps read as grooves.
// tipHalf: only the tip half (an ear snapped across): the drawing is centred
// on that half, and the break shows as a cut face, a ring of kernels round
// the pale cob core.
function cornEar(W, H, { cols: cols0 = 15, tipHalf = false } = {}) {
  // smaller, more numerous kernels (user, 2026-12-15): ~1.35× the columns
  // and rows of the first drawing, on the same cob
  const cols = Math.round(cols0 * 1.35);
  // the cob is narrower than H: kernels standing out and showing their
  // sides at the edges bring the ear's outline back out to H
  const cy = 0, Rmax = (H / 2 - 1.6) * 0.84, x0 = 9 - W / 2, x1 = W / 2 - 3;
  const m = 9; // rows visible across the top half of the cylinder
  const dx = (x1 - x0 - 4) / cols;
  const R = (t) => Rmax * (1 - 0.1 * t) * (t > 0.78 ? Math.sqrt(Math.max(0, 1 - ((t - 0.78) / 0.24) ** 2)) : 1);
  const c0 = tipHalf ? Math.floor(cols * 0.46) : 0;
  const cutX = x0 + 3 + c0 * dx; // where the half ear was snapped
  const shift = tipHalf ? -(cutX + x1) / 2 : 0; // centre the half ear
  const q = (v) => +v.toFixed(1);
  // Kernels (user, 2026-12-15, round 3): plump rounded kernels, not tiles,
  // each with its own height. Every kernel is outlined, but they are drawn
  // far-to-near: the rows curving away toward the ear's top and bottom
  // edges (foreshortened, nearly edge-on to the viewer) first, the rows
  // facing the viewer last. So a nearer kernel's rounded side laps over its
  // farther neighbour and hides that border: one visible line where two
  // meet, and more lapping the closer a row is to the ear's facing middle.
  // A taller kernel stands out from the cylinder, so its top projects a
  // little further outward and it laps its neighbours more.
  const kernels = [];
  let under = '';
  for (let c = c0; c < cols; c++) {
    const x = x0 + 3 + (c + 0.5) * dx, t = (x - x0) / (x1 - x0), rr = R(t), X = x + shift;
    if (rr < 3) continue;
    under += `M${q(X - dx * 0.62)} ${q(cy)}a${q(dx * 0.62)} ${q(rr * 0.92)} 0 1 0 ${q(dx * 1.24)} 0a${q(dx * 0.62)} ${q(rr * 0.92)} 0 1 0 ${q(-dx * 1.24)} 0`;
    const off = c % 2 ? 0.5 : 0;
    for (let j = 0; j <= m; j++) {
      const th = -Math.PI / 2 + (Math.PI * (j + off)) / m;
      if (th > Math.PI / 2 - 0.05) continue;
      const half = ((Math.PI / m) * rr * Math.cos(th)) / 2;
      if (half < 0.9) continue;
      const jr = rng(c * 31 + j * 7 + 3);
      const hv = jr(); // this kernel's height, 0 (short) … 1 (tall)
      const lift = rr * (0.02 + 0.07 * hv); // how far its top stands out
      // Seen at a slant, a kernel shows its rounded side as well as its
      // top: the side grows toward the ear's edges (as the face turns away)
      // and pushes the kernel's outline outward, over its farther neighbour.
      const side = dx * (0.3 + 0.25 * hv) * Math.abs(Math.sin(th));
      const ky = cy + (rr + lift) * Math.sin(th) + Math.sign(th) * side * 0.35 + (jr() - 0.5) * half * 0.15;
      const kx = X + (jr() - 0.5) * dx * 0.1;
      const a = dx * 0.5 * (1.0 + 0.16 * hv), b = half * (1.04 + 0.16 * hv) + side * 0.5;
      const fill = th > 0.75 ? V.cornDark : th < -0.15 && th > -1.0 ? C.gold : V.corn;
      kernels.push({ kx, ky, a, b, fill, depth: Math.cos(th) + 0.12 * hv, hv, near: Math.cos(th) });
    }
  }
  // A kernel: a rounded pillow (between an ellipse and a rounded square),
  // as one closed cubic outline.
  const kernelPath = ({ kx, ky, a, b }) => {
    const k = 0.72, ka = a * k, kb = b * k;
    return `M${q(kx - a)} ${q(ky)}c0 ${q(-kb)} ${q(a - ka)} ${q(-b)} ${q(a)} ${q(-b)}s${q(a)} ${q(b - kb)} ${q(a)} ${q(b)}s${q(ka - a)} ${q(b)} ${q(-a)} ${q(b)}s${q(-a)} ${q(kb - b)} ${q(-a)} ${q(-b)}z`;
  };
  kernels.sort((k1, k2) => k1.depth - k2.depth);
  let out = `<path d="${under}" fill="${V.cornDark}" stroke="${INK}" stroke-width="${P * 2}"/><path d="${under}" fill="${V.kernelDeep}"/>`;
  out += `<g stroke="${INK}" stroke-width="${D}">`;
  let run = null;
  for (const kn of kernels) {
    if (!run || run.fill !== kn.fill) { if (run) out += '</g>'; run = kn; out += `<g fill="${kn.fill}">`; }
    out += `<path d="${kernelPath(kn)}"/>`;
  }
  if (run) out += '</g>';
  out += '</g>';
  // a small shine on the kernels that face the viewer (drawn last; they are
  // the topmost kernels, so nothing laps over their middles)
  let highlights = '';
  for (const kn of kernels) if (kn.near > 0.55 && kn.fill !== V.cornDark) highlights += `M${q(kn.kx - kn.a * 0.5)} ${q(kn.ky - kn.b * 0.3)}a${q(kn.a * 0.28)} ${q(kn.b * 0.2)} 0 1 0 ${q(kn.a * 0.56)} 0a${q(kn.a * 0.28)} ${q(kn.b * 0.2)} 0 1 0 ${q(-kn.a * 0.56)} 0`;
  out += `<path d="${highlights}" fill="${V.kernel}"/>`;
  if (tipHalf) {
    // the snapped end: a narrow face (seen nearly edge-on) with the kernel
    // ring and its wedges round the pale core
    const fx = cutX + shift, fr = R((cutX - x0) / (x1 - x0)) * 0.99, frx = 3.6;
    out += ellipse(q(fx), cy, frx, q(fr), V.kernel, P) + ellipse(q(fx), cy, frx * 0.5, q(fr * 0.5), C.cream, D);
    for (let k = 1; k < 8; k++) {
      const a = -Math.PI / 2 + (Math.PI * k) / 8;
      const [ix, iy] = [fx + Math.cos(a) * frx * 0.5, Math.sin(a) * fr * 0.5], [ox, oy] = [fx + Math.cos(a) * frx * 0.95, Math.sin(a) * fr * 0.95];
      out += line(`M${q(ix)} ${q(iy)}L${q(ox)} ${q(oy)}`, D * 0.8, V.kernelDeep);
      out += line(`M${q(2 * fx - ix)} ${q(iy)}L${q(2 * fx - ox)} ${q(oy)}`, D * 0.8, V.kernelDeep);
    }
  } else {
    // the flat-cut stem end: a pale core in a tan rim, a stub of stalk
    out += ellipse(x0 + 1.2, cy, 3.2, Rmax * 0.82, C.tan, P) + ellipse(x0 + 1.2, cy, 1.6, Rmax * 0.42, C.cream, D);
  }
  return out;
}

const traySpinachMound = () =>
  traySvg(
    ellipse(50, 72, 44, 15, C.gray, T) +
    shape(blob(50, 58, 33, 19, { n: 12, jitter: 0.12, seed: 21 }), C.green, T) +
    line('M28 58q10 -8 20 -2t20 -2', T * 0.6, C.olive) + line('M34 66q8 -5 16 0t16 -1', T * 0.6, C.olive) +
    line('M30 50Q38 42 50 42', T * 0.7, C.lime),
  );

export const BATCH_3 = {
  broccoli: {
    tray: () => sourceTray('broccoli'),
    // Round 2 (user: "way weirder than before"): the round-1 crowns were dark
    // unoutlined blobs with a few bumps inside and stems poking out at random
    // angles, so they read as rocks on sticks. Now each floret is the tray
    // icon's crown seen from above: outlined round lobes with ink curls; the
    // stems tuck outward from under the heap.
    // q servings: 4 florets per cup, same floret size, one heap.
    quantities: true,
    plate: (W, H, q = 1) => {
      const { ps, sizes, W: Wq, H: Hq } = heapQ([19, 22, 16, 18], 15, W, H, q, { margin: 15, tight: 0.5 });
      const mx = ps.reduce((a, p) => a + p.x, 0) / ps.length, my = ps.reduce((a, p) => a + p.y, 0) / ps.length;
      // stems first would be hidden by neighbours anyway; draw whole florets
      // back (top of canvas) to front so lower ones overlap upper ones
      return plateSvg(Wq, Hq, [...ps].sort((a, b) => a.y - b.y).map((p) => {
        const away = Math.atan2(p.y - my || 0.01, p.x - mx || 0.01) + (rng(p.i + 3)() - 0.5) * 0.6;
        return floret(p.x, p.y, sizes[p.i] * p.k * 0.95, away, 3 + p.i * 4 + (q === 1 ? 0 : qSeed(1, q)));
      }).join(''));
    },
  },

  'green-beans': {
    // Adapted from the set's peas: same greens, drawn as a bundle of pods.
    tray: () => {
      let out = '';
      [[50, 52, -55, 0], [44, 50, -62, 1], [57, 50, -48, 2], [50, 54, -70, 3]].forEach(([x, y, rot, i]) => {
        out += shape(tube(x, y, 78, (t) => 6 * (1 - 0.35 * t * t), 4, rot), i % 2 ? C.olive : C.lime, T);
        out += line(`M${x - 22 * Math.cos(rot * Math.PI / 180)} ${y - 22 * Math.sin(rot * Math.PI / 180)}L${x + 22 * Math.cos(rot * Math.PI / 180)} ${y + 22 * Math.sin(rot * Math.PI / 180)}`, T * 0.5, C.green);
      });
      return traySvg(out);
    },
    // q servings: 9 beans per cup, same length and thickness. The bundle
    // widens across the beans (and piles a little: rows get closer), the
    // beans fan out more and a few cross the others, in a fresh order.
    quantities: true,
    plate: (W, H, q = 1) => {
      if (q === 1) {
        const r = rng(31);
        let out = '';
        for (let i = 0; i < 9; i++) {
          const y = H * (0.2 + (0.6 * i) / 8) + (r() - 0.5) * 3;
          const x = W / 2 + (r() - 0.5) * 10;
          out += shape(tube(x, y, W * (0.74 + r() * 0.12), (t) => 4 * (1 - 0.4 * t * t), (r() - 0.5) * 6, -8 + r() * 16), i % 3 ? C.olive : C.lime, P);
        }
        return plateSvg(W, H, out);
      }
      const r = rng(qSeed(31, q));
      const n = Math.round(9 * q), band = H * 0.6 * grow(q, 0.8);
      const beans = [];
      for (let i = 0; i < n; i++) {
        const len = W * (0.74 + r() * 0.12);
        const cross = r() < 0.12;
        const rot = cross ? (r() < 0.5 ? -1 : 1) * (14 + r() * 10) : -9 + r() * 18;
        const y = band * (i / (n - 1)) + (r() - 0.5) * 5, x = (r() - 0.5) * (10 + 8 * (q - 1));
        const [hx, hy] = segExtent(len, rot, 4);
        beans.push({ x, y, hx, hy, len, rot, bend: (r() - 0.5) * 6, fill: r() < 0.33 ? C.lime : C.olive, z: cross ? 1 + r() : r() });
      }
      const [dx, dy, Wq, Hq] = fitBox(beans, 2);
      const out = beans.sort((a, b) => a.z - b.z).map((b) => shape(tube(b.x + dx, b.y + dy, b.len, (t) => 4 * (1 - 0.4 * t * t), b.bend, b.rot), b.fill, P)).join('');
      return plateSvg(Wq, Hq, out);
    },
  },

  'corn-cob': {
    tray: () => sourceTray('corn'),
    // The ear itself is cornEar() above.
    // q servings (½ steps; ½ is what you get first): each whole serving is
    // another ear lying beside the others, each with its own length, girth,
    // tilt and direction; a ½ is the tip half of an ear, snapped across,
    // with its cut face (kernel ring round a pale core) showing.
    quantities: true,
    plate: (W, H, q = 1) => {
      if (q === 1) return plateSvg(W, H, `<g transform="translate(${W / 2} ${H / 2})">${cornEar(W, H, { cols: 15 })}</g>`);
      const r = rng(qSeed(40, q));
      const whole = Math.floor(q), half = q - whole > 0;
      const ears = [];
      for (let i = 0; i < whole + (half ? 1 : 0); i++) {
        const isHalf = half && i === whole;
        const L = W * (0.95 + r() * 0.09), h = H * (0.95 + r() * 0.08);
        const len = isHalf ? L * 0.56 : L;
        const rot = (r() - 0.5) * 10;
        const [hx, hy] = segExtent(len, rot, h / 2 + 1);
        ears.push({ x: (r() - 0.5) * 16, y: i * H * 0.96, hx, hy, L, h, len, rot, isHalf, flip: r() < 0.45, cols: 14 + Math.floor(r() * 3) });
      }
      // the half ear goes in a random row, not always last
      if (half && ears.length > 1) {
        const k = Math.floor(r() * ears.length);
        const y = ears[k].y; ears[k].y = ears[ears.length - 1].y; ears[ears.length - 1].y = y;
      }
      const [dx, dy, Wq, Hq] = fitBox(ears, 1);
      const out = ears.sort((a2, b2) => a2.y - b2.y).map((e) =>
        `<g transform="translate(${(e.x + dx).toFixed(1)} ${(e.y + dy).toFixed(1)}) rotate(${e.rot.toFixed(1)})${e.flip ? ' scale(-1 1)' : ''}">${cornEar(e.L, e.h, { cols: e.cols, tipHalf: e.isHalf })}</g>`).join('');
      return plateSvg(Wq, Hq, out);
    },
  },

  carrots: {
    tray: () => sourceTray('carrot'),
    // q servings: 5 baby carrots per serving, same size, a looser, wider
    // handful crossing at fresh angles.
    quantities: true,
    plate: (W, H, q = 1) => {
      // A loose handful: mixed lengths, crossing at different angles.
      const r = rng(q === 1 ? 17 : qSeed(17, q));
      let pieces = [[0.42, 0.3, 18, 50], [0.6, 0.46, -24, 46], [0.36, 0.62, 52, 44], [0.62, 0.74, 8, 52], [0.5, 0.48, 128, 40]];
      let Wq = W, Hq = H;
      if (q !== 1) {
        // centres spread over an area ∝ q (one layer, crossing), then fitted
        const n = Math.round(5 * q), s2 = Math.sqrt(q);
        const pts = scatterPoints(n, 0, 0, 13 * s2, 11 * s2, qSeed(18, q), 11);
        const items = pts.map((p2) => { const len = 40 + r() * 12, rot = p2.rot; const [hx, hy] = segExtent(len, rot, 6); return { x: p2.x, y: p2.y, hx, hy, len, rot }; });
        const [dx, dy, w2, h2] = fitBox(items, 2);
        Wq = w2; Hq = h2;
        pieces = items.map((t) => [(t.x + dx) / Wq, (t.y + dy) / Hq, t.rot, t.len]);
      }
      let out = '';
      pieces.forEach(([fx, fy, rot, len], i) => {
        const cx = Wq * fx + (r() - 0.5) * 4, cy = Hq * fy + (r() - 0.5) * 4, bend = (r() - 0.5) * 3;
        out += shape(tube(cx, cy, len, (t) => 1.4 + (5.2 + r() * 0.3) * Math.sqrt((1 - t) / 2), bend, rot), V.carrot, P);
        const a = (rot * Math.PI) / 180;
        for (const sft of [-len * 0.18, len * 0.06, len * 0.26].slice(0, 2 + (i % 2))) {
          const x = cx + Math.cos(a) * sft, y = cy + Math.sin(a) * sft, h = 2 + (sft < 0 ? 1 : 0);
          out += line(`M${(x - Math.sin(a) * h).toFixed(1)} ${(y + Math.cos(a) * h).toFixed(1)}l${(Math.sin(a) * h * 1.6).toFixed(1)} ${(-Math.cos(a) * h * 1.6).toFixed(1)}`, D, V.carrotDark);
        }
        // the blunt top end, cut flat, a paler core showing
        const ex = cx - Math.cos(a) * len * 0.5, ey = cy - Math.sin(a) * len * 0.5;
        out += ellipse(ex + Math.cos(a) * 1.5, ey + Math.sin(a) * 1.5, 1.6, 3.6, V.carrotDark, 0, rot);
      });
      return plateSvg(Wq, Hq, out);
    },
  },

  salad: {
    tray: () => sourceTray('salad'),
    // Round 2 (user): "oddly structural" and only leaves, unlike the tray.
    // Now a loosely tossed handful with what the tray salad has: frilly
    // lettuce in three greens (as the set draws lettuce) and cherry tomatoes
    // tucked between the leaves, some partly covered. Compact (user, 2026-12-14).
    // q servings: 9 leaves and 4 tomatoes per serving, same sizes; the heap
    // piles up (overlaps more) as it grows.
    quantities: true,
    plate: (W, H, q = 1) => {
      const { ps, sizes, W: Wq, H: Hq } = heapQ([22, 18, 24, 16, 20, 15, 19, 14, 13], 47, W, H, q, { margin: 6, tight: 0.5, mound: true, reach: 1.4 });
      const r = rng(q === 1 ? 48 : qSeed(48, q));
      const fills = [C.green, C.olive, C.green, C.lime, C.olive, C.lime, C.green, C.lime, C.olive];
      const cx0 = Wq / 2, cy0 = Hq / 2;
      const tomatoes = Math.round(4 * q);
      let out = '', t = 0, held = '';
      // bigger salads: tomatoes on leaves throughout, but drawn after most of
      // the leaves (only the last quarter can overlap them), so they aren't
      // buried
      const t0 = q === 1 ? 2 : 1, step = q === 1 ? 2 : Math.max(1, Math.floor((ps.length - 1) / tomatoes));
      const flushAt = q === 1 ? -1 : Math.floor(ps.length * 0.75);
      ps.forEach((p, n) => {
        if (n === flushAt) { out += held; held = ''; }
        const sz = sizes[p.i] * p.k * 1.08, fill = fills[(p.i + (q === 1 ? 0 : Math.floor(p.i / 9))) % 9];
        out += lettuce(p.x, p.y, sz * (1 + r() * 0.25), sz * (0.75 + r() * 0.2), p.rot, fill, 400 + p.i);
        // tomatoes go in after the lower leaves, so later leaves overlap them
        // each sits toward the outside of its leaf, so they spread round the heap
        if (n >= t0 && (n - t0) % step === 0 && t < tomatoes) {
          t++;
          const a = Math.atan2(p.y - cy0, p.x - cx0) + (r() - 0.5) * 0.6, d = sz * 0.35;
          const c = cherry(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 7.4 + r() * 1.2);
          if (q === 1 || n >= flushAt) out += c; else held += c;
        }
      });
      out += held;
      return plateSvg(Wq, Hq, out);
    },
  },

  'cherry-tomatoes': {
    // Adapted from the set's tomato: three small ones with green tops.
    tray: () => {
      let out = '';
      [[32, 60, 19], [68, 60, 19], [50, 34, 18]].forEach(([x, y, r]) => {
        out += ellipse(x, y, r, r * 0.92, V.tomato, T);
        out += shape(`M${x} ${y - r * 0.95}l-6 -3l4 -1l2 -4l2 4l4 1z`, C.lime, T * 0.8);
        out += line(`M${x - r * 0.55} ${y - r * 0.05}Q${x - r * 0.45} ${y - r * 0.5} ${x - r * 0.05} ${y - r * 0.6}`, T * 0.7, V.redPale);
      });
      return traySvg(out);
    },
    // q servings: 5 tomatoes per ½ cup (most halved), same size, one cluster.
    quantities: true,
    plate: (W, H, q = 1) => {
      const cut = [true, false, true, true, false];
      const { ps, sizes, W: Wq, H: Hq } = heapQ([13, 12, 13.5, 11.5, 12.5], 23, W, H, q, { margin: 2, tight: 0.78 });
      return plateSvg(Wq, Hq, ps.sort((a, b) => a.y - b.y).map((p) => tomatoHalf(p.x, p.y, sizes[p.i] * p.k * 0.96, p.rot, cut[p.i % 5] !== (p.i >= 5 && p.i % 3 === 0))).join(''));
    },
  },

  'red-pepper-strips': {
    tray: () => sourceTray('bell-pepper', { '#5D681F': V.red }),
    // q servings: 4 strips per cup, same size, more strips in a loose bundle
    // at varied angles (never copies of the one-serving block).
    quantities: true,
    plate: (W, H, q = 1) => {
      if (q === 1) {
        // [start x, start y, length, width, heading°, end hook°, pith side up]
        const lay = [
          [0.1, 0.22, 0.74, 12, 7, 50, false], [0.14, 0.5, 0.7, 11, -6, -60, false],
          [0.26, 0.8, 0.6, 12.5, -10, 35, true], [0.5, 0.1, 0.44, 10.5, 58, -30, false],
        ];
        return plateSvg(W, H, lay.map(([fx, fy, lf, w, h0, hook, up], i) =>
          realStrip(W * fx, H * fy, W * lf, w, h0, hook, V.red, up, 510 + i)).join(''));
      }
      const r = rng(qSeed(511, q));
      const { items, W: Wq, H: Hq } = stripBundle(Math.round(4 * q), q, qSeed(510, q), { len: [W * 0.44, W * 0.74], spreadX: 14, spreadY: 18, w: 14 });
      return plateSvg(Wq, Hq, items.map((t) => {
        // realStrip starts at one end; it wanders, so start a little short
        const a = (t.rot * Math.PI) / 180, L = t.len * 0.95;
        return realStrip(t.x - (Math.cos(a) * L) / 2, t.y - (Math.sin(a) * L) / 2, L, 10.5 + r() * 2, t.rot, (r() < 0.5 ? -1 : 1) * (30 + r() * 30), V.red, r() < 0.22, qSeed(520 + t.i, q));
      }).join(''));
    },
  },

  'pepper-strips': {
    tray: () => sourceTray('bell-pepper'),
    // q servings: 6 strips per cup in red, yellow and green, same size, more
    // strips in a loose bundle at varied angles.
    quantities: true,
    plate: (W, H, q = 1) => {
      if (q === 1) return plateSvg(W, H, pepperStrips(W, H, [V.red, V.corn, C.olive], 61));
      const r = rng(qSeed(62, q));
      const colors = [V.red, V.corn, C.olive];
      const { items, W: Wq, H: Hq } = stripBundle(Math.round(6 * q), q, qSeed(61, q), { len: [W * 0.6, W * 0.86], spreadX: 12, spreadY: 16, w: 9 });
      return plateSvg(Wq, Hq, items.map((t) =>
        strip(t.x, t.y, t.len, 7 + r() * 2.5, 5.5 + r() * 2.5, 3 + r() * 4, t.rot, colors[(t.i + Math.floor(r() * 2)) % 3], r() < 0.3, qSeed(610 + t.i, q))).join(''));
    },
  },

  'green-peas': {
    tray: () => sourceTray('peas'),
    // Soft pile (user review 2026-12-14): the mass carries the texture; only a
    // few whole glossy peas sit on the crown.
    // q servings: pileQ (same pea size, more peas, a wider heap). q=1 keeps
    // the reviewed drawing.
    quantities: true,
    plate: (W, H, q = 1) => {
      const o = { piece: [3.6, 3.4], base: C.olive, dark: C.green, light: C.lime, tones: [C.lime, C.olive, '#ADAD45'], count: 50, gestures: 14, full: 7, seed: 7, pieceFill: C.lime, shine: C.white };
      if (q !== 1) return pileQ(W, H, q, { ...o, rx: 0.42, ry: 0.4 });
      return plateSvg(W, H, pile(W / 2, H / 2, { ...o, rx: W * 0.42, ry: H * 0.4 }));
    },
  },

  'cooked-spinach': {
    tray: traySpinachMound,
    // Sautéed spinach: a dark, glossy, tangled heap of wilted leaves and
    // stems with lighter olive folds, a little sheen and a thin pool of liquid.
    // q servings: a wider heap (area ∝ q^0.8) with more leaves of the same
    // size: leaf and stem counts follow the area.
    quantities: true,
    plate: (W1, H1, q = 1) => {
      const g = grow(q, 0.4), a2 = g * g;
      const W = +(W1 * g).toFixed(1), H = +(H1 * g).toFixed(1);
      const r = rng(q === 1 ? 83 : qSeed(83, q));
      const cx = W / 2, cy = H / 2, cid = q === 1 ? 'cs' : `cs${String(q).replace('.', '_')}`;
      const outline = blob(cx, cy, W * 0.42, H * 0.38, { n: Math.round(14 * g), jitter: 0.18 / Math.sqrt(g), seed: q === 1 ? 84 : qSeed(84, q) });
      // deep shadow between the leaves
      // (the liquid halo was dropped: it read as a shadow)
      let s2 =
        `<defs><clipPath id="${cid}"><path d="${outline}"/></clipPath></defs>` + fillOnly(outline, '#21211A') + `<g clip-path="url(#${cid})">`;
      // crumpled, collapsed leaves, back to front, each with a fold. Bigger
      // heaps place them evenly (random spots leave holes that grow with the
      // heap), in a random back-to-front order.
      const n = Math.round(20 * a2);
      const spots = q === 1 ? null : scatterPoints(n, cx, cy, W * 0.4, H * 0.36, qSeed(85, q), 6.5).sort(() => r() - 0.5);
      for (let i = 0; i < n; i++) {
        let x, y;
        if (spots) ({ x, y } = spots[i]);
        else {
          const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.0;
          x = cx + Math.cos(a) * W * 0.4 * d; y = cy + Math.sin(a) * H * 0.36 * d;
        }
        const rx = 9 + r() * 7, ry = 4 + r() * 3.5, rot = r() * 180;
        const fill = i % 4 === 3 ? C.olive : C.green;
        s2 += fillOnly(blob(x, y, rx, ry, { n: 7, jitter: 0.3, seed: q === 1 ? 200 + i : qSeed(200 + i, q), rot }), fill);
        const ar = (rot * Math.PI) / 180, ux = Math.cos(ar), uy = Math.sin(ar);
        s2 += line(`M${(x - ux * rx * 0.8).toFixed(1)} ${(y - uy * rx * 0.8).toFixed(1)}Q${(x + uy * ry).toFixed(1)} ${(y - ux * ry).toFixed(1)} ${(x + ux * rx * 0.7).toFixed(1)} ${(y + uy * rx * 0.7).toFixed(1)}`, D * 1.1, i % 2 ? '#9E9C3E' : C.olive);
        if (i % 3 === 0) s2 += line(`M${(x - ux * rx * 0.3 - uy * 1.5).toFixed(1)} ${(y - uy * rx * 0.3 + ux * 1.5).toFixed(1)}l${(ux * 4).toFixed(1)} ${(uy * 4).toFixed(1)}`, D * 1.1, C.white);
      }
      // a few wilted stems
      for (let i = 0; i < Math.round(4 * a2); i++) {
        const x = cx + (r() - 0.5) * W * 0.5, y = cy + (r() - 0.5) * H * 0.45, a = r() * Math.PI, L = 9 + r() * 7;
        s2 += line(`M${(x - Math.cos(a) * L / 2).toFixed(1)} ${(y - Math.sin(a) * L / 2).toFixed(1)}q${(Math.sin(a) * 3).toFixed(1)} ${(-Math.cos(a) * 3).toFixed(1)} ${(Math.cos(a) * L).toFixed(1)} ${(Math.sin(a) * L).toFixed(1)}`, D * 1.5, C.lime);
      }
      s2 += '</g>' + shape(outline, 'none', P);
      return plateSvg(W, H, s2);
    },
  },

  spinach: {
    tray: () => sourceTray('spinach'),
    // q servings: 7 leaves per cup at the same size, piling up as it grows.
    quantities: true,
    plate: (W, H, q = 1) => {
      // Smooth spade-shaped leaves with a pointed tip and side veins (kale is
      // ruffled; spinach is flat and smooth), loosely overlapping.
      const { ps, sizes, W: Wq, H: Hq } = heapQ([20, 17, 22, 15, 19, 16, 14], 93, W, H, q, { margin: 9, tight: 0.5, mound: true, reach: 1.3 });
      const out = ps.map((p) => {
        const L = sizes[p.i] * p.k * 1.3, Wd = L * 0.66;
        const pts = [[-L * 0.97, 0], [-L * 0.88, -Wd * 0.32], [-L * 0.5, -Wd * 0.66], [0, -Wd * 0.72], [L * 0.55, -Wd * 0.5], [L * 0.95, -Wd * 0.08], [L, 0], [L * 0.95, Wd * 0.08], [L * 0.55, Wd * 0.5], [0, Wd * 0.72], [-L * 0.5, Wd * 0.66], [-L * 0.88, Wd * 0.32]];
        const abs = rotPts(pts.map(([x, y]) => [p.x + x * 0.95, p.y + y * 0.95]), p.rot, p.x, p.y);
        const a = (p.rot * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a);
        const P0 = [p.x - ux * L * 0.95, p.y - uy * L * 0.95], P1 = [p.x + ux * L * 0.85, p.y + uy * L * 0.85];
        let g = shape(smooth(abs), p.i % 2 ? C.olive : C.green, P);
        g += line(`M${P0[0].toFixed(1)} ${P0[1].toFixed(1)}L${P1[0].toFixed(1)} ${P1[1].toFixed(1)}`, D * 1.3, C.lime);
        for (const t of [-0.25, 0.05, 0.3]) for (const sg of [-1, 1]) {
          const bx = p.x + ux * L * t * 1.3, by = p.y + uy * L * t * 1.3;
          g += line(`M${bx.toFixed(1)} ${by.toFixed(1)}l${((ux * 0.6 - uy * sg) * Wd * 0.3).toFixed(1)} ${((uy * 0.6 + ux * sg) * Wd * 0.3).toFixed(1)}`, D * 0.8, C.lime);
        }
        return g;
      }).join('');
      return plateSvg(Wq, Hq, out);
    },
  },

  kale: {
    tray: () => sourceTray('kale'),
    // q servings: 9 pieces per cup at the same size, piling up as it grows.
    quantities: true,
    plate: (W, H, q = 1) => {
      const { ps, sizes, W: Wq, H: Hq } = heapQ([15, 18, 13, 16, 12, 17, 14, 11, 15], 107, W, H, q, { margin: 3, tight: 0.5, mound: true, reach: 1.2 });
      const r = rng(q === 1 ? 108 : qSeed(108, q));
      const out = ps.map((p) => {
        const sz = sizes[p.i] * p.k, cx = p.x, cy = p.y, a = (p.rot * Math.PI) / 180;
        // round 2 (user): slightly darker and less saturated: mostly the
        // darkest green, and sage (#A5A268) ribs instead of bright lime
        const fill = [C.green, C.green, C.olive][Math.floor(r() * 3)];
        const ux = Math.cos(a), uy = Math.sin(a);
        let g = shape(blob(cx, cy, sz * 1.15, sz * 0.85, { n: 22, jitter: 0.22, seed: 100 + p.i, rot: p.rot }), fill, P);
        g += line(`M${(cx - ux * sz * 0.7).toFixed(1)} ${(cy - uy * sz * 0.7).toFixed(1)}Q${(cx - uy * 2).toFixed(1)} ${(cy + ux * 2).toFixed(1)} ${(cx + ux * sz * 0.7).toFixed(1)} ${(cy + uy * sz * 0.7).toFixed(1)}`, D * 1.6, '#A5A268');
        for (const t of [-0.35, 0.05, 0.4]) {
          const bx = cx + ux * sz * t, by = cy + uy * sz * t, sgn = t > 0 ? 1 : -1;
          g += line(`M${bx.toFixed(1)} ${by.toFixed(1)}l${((ux * 0.5 - uy * sgn) * sz * 0.45).toFixed(1)} ${((uy * 0.5 + ux * sgn) * sz * 0.45).toFixed(1)}`, D, '#A5A268');
        }
        return g;
      }).join('');
      return plateSvg(Wq, Hq, out);
    },
  },
};

// Multi-serving drawings hold several times the pieces: compact their path
// data (pixel-identical) so they stay within the lint's size budget. q=1
// files are left exactly as reviewed.
for (const art of Object.values(BATCH_3)) {
  const draw = art.plate;
  art.plate = (W, H, q = 1) => (q === 1 ? draw(W, H, q) : compact(draw(W, H, q)));
}
