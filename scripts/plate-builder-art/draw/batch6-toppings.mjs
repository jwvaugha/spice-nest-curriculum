// Batch 6: toppings, spreads, dressings and oils. tray(): 100-unit upright
// icon. plate(W, H, q): top-down portion of q servings; W×H mm is ONE
// serving's footprint. These servings are small (3–9 cm), so plate portions
// use bold fills and few, large details.
// Quantity rules (docs/plate-builder-portion-scaling.md §3b): details (flecks,
// chunks, swirls, rim walls, nuts, slices) keep their size in mm at every q;
// more servings = more pieces, a bigger dollop, a wider dish, another pat.
import {
  C, INK, TRAY_W as T, PLATE_W as P, DETAIL as D, rng, blob, smooth, roundPoly, rotPts,
  shape, fillOnly, line, ellipse, traySvg, plateSvg, sourceTray, grow, qSeed, scatterPoints,
} from './lib.mjs';

const f1 = (v) => +v.toFixed(1);

// Lay out pieces drawn around their own origin: each { x, y, rot, rx, ry,
// svg } (rx/ry = half-extents before rotation). Returns a plateSvg sized to
// fit them all with a margin, so the viewBox is the real size in mm.
function fitPieces(pieces, pad = P * 2) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pieces) {
    const a = (p.rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
    const ex = p.rx * c + p.ry * sn, ey = p.rx * sn + p.ry * c;
    x0 = Math.min(x0, p.x - ex); x1 = Math.max(x1, p.x + ex);
    y0 = Math.min(y0, p.y - ey); y1 = Math.max(y1, p.y + ey);
  }
  const ox = pad - x0, oy = pad - y0;
  const body = pieces.map((p) => `<g transform="translate(${f1(p.x + ox)} ${f1(p.y + oy)}) rotate(${f1(p.rot)})">${p.svg}</g>`).join('');
  return plateSvg(f1(x1 - x0 + pad * 2), f1(y1 - y0 + pad * 2), body);
}

// Extra palette entries (all in style.json).
const K = {
  porcelain: '#E2D6CC', peanut: '#CC9369', peanutDark: '#7F5132', amber: '#99501F', capsule: '#E8A042',
  jam: '#BA2F46', jamDark: '#893764', jamLight: '#E56E6C', oliveOil: '#CBA653', oliveOilDeep: '#9E9C3E',
  sun: '#F7953C', navy: '#433C68', herb: '#5D681F', avoPale: '#ADAD45', tomato: '#D85927', salsa: '#BC4A22',
  walnut: '#C69C79', almond: '#935227', almondDark: '#6D4122', creamy: '#F4ECE4',
};

// ---- tray pieces
// Bottle outline: neck from `top` to the shoulder `sh`, body to `bottom`.
function bottlePath(cx, top, sh, bottom, bw, nw) {
  const L = cx - bw, R = cx + bw, nl = cx - nw, nr = cx + nw;
  return `M${nl} ${top}L${nl} ${sh}C${nl} ${sh + 7} ${L} ${sh + 5} ${L} ${sh + 15}L${L} ${bottom - 5}Q${L} ${bottom} ${L + 5} ${bottom}` +
    `L${R - 5} ${bottom}Q${R} ${bottom} ${R} ${bottom - 5}L${R} ${sh + 15}C${R} ${sh + 5} ${nr} ${sh + 7} ${nr} ${sh}L${nr} ${top}Z`;
}
// A bottle with liquid filled from `level` down, a cap and a label band.
function bottle({ id, cx = 50, top = 16, sh = 30, bottom = 94, bw, nw, glass, liquid, level, cap, capH = 10, label, labelTop, labelH }) {
  const d = bottlePath(cx, top, sh, bottom, bw, nw);
  return `<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs>` +
    fillOnly(d, glass) +
    `<g clip-path="url(#${id})">${fillOnly(`M0 ${level}H100V100H0Z`, liquid)}${line(`M0 ${level}H100`, T * 0.6)}</g>` +
    shape(d, 'none', T) +
    shape(roundPoly([[cx - nw - 2, top - capH], [cx + nw + 2, top - capH], [cx + nw + 2, top + 1], [cx - nw - 2, top + 1]], 2), cap, T) +
    (label ? shape(roundPoly([[cx - bw, labelTop], [cx + bw, labelTop], [cx + bw, labelTop + labelH], [cx - bw, labelTop + labelH]], 1), label, T) : '');
}
// A wide jar with lid, contents color and a label band.
function jar({ x0 = 22, x1 = 78, top = 30, bottom = 92, lid, fill, label }) {
  const body = roundPoly([[x0, top], [x1, top], [x1, bottom], [x0, bottom]], 9);
  return shape(body, fill, T) +
    shape(roundPoly([[x0 + 2, top - 13], [x1 - 2, top - 13], [x1 - 2, top + 2], [x0 + 2, top + 2]], 3), lid, T) +
    line(`M${x0 + 6} ${top - 6}H${x1 - 6}`, T * 0.6) +
    (label ? shape(`M${x0} ${top + 18}H${x1}V${top + 44}H${x0}Z`, label, T) : '');
}

// ---- plate pieces
// Ramekin seen from above, for q servings. The vessel's diameter grows with
// the volume (∝ q^⅓); the rim wall stays the same width in mm and the
// contents' details stay the same size (only their count grows).
// contents(cx, cy, r, area, seed): extras drawn on the contents, where
// `area` = contents area ÷ one serving's.
function ramekin(W, H, q, contents, extras = () => '', seed = 1) {
  const r1 = Math.min(W, H) / 2 - P;            // one serving's outer radius
  const wall = r1 * 0.16, gap = r1 * 0.1;        // fixed widths in mm
  const r = r1 * grow(q, 1 / 3);
  const S = (r + P) * 2, cx = S / 2, cy = S / 2;
  const rc = r - wall - gap, rc1 = r1 - wall - gap;
  return plateSvg(f1(S), f1(S), ellipse(cx, cy, r, r, C.white, P) + ellipse(cx, cy, r - wall, r - wall, K.porcelain, D) +
    ellipse(cx, cy + 0.4, rc, rc * 0.97, contents, D) + extras(cx, cy + 0.4, rc, (rc / rc1) ** 2, qSeed(seed, q), rc1));
}
// Shallow dish with an oil pool, for q servings (diameter ∝ q^⅓, rim fixed).
function oilDish(W, H, q, deep, light, seed) {
  const r1 = Math.min(W, H) / 2 - P;
  const rim = r1 * 0.2;
  const r = r1 * grow(q, 1 / 3);
  const S = (r + P) * 2, cx = S / 2, cy = S / 2;
  const ri = r - rim, sd = qSeed(seed, q);
  return plateSvg(f1(S), f1(S * 0.97), ellipse(cx, cy, r, r * 0.94, C.white, P) + ellipse(cx, cy, ri, ri * 0.94, K.porcelain, D) +
    shape(blob(cx, cy + 1, ri * 0.82, ri * 0.76, { n: 9, jitter: 0.08, seed: sd }), deep, D) +
    fillOnly(blob(cx - ri * 0.12, cy - ri * 0.06, ri * 0.52, ri * 0.45, { n: 8, jitter: 0.1, seed: sd + 1 }), light) +
    // the highlight is a fixed-size glint, not a scaled stroke
    line(`M${f1(cx - r1 * 0.45)} ${f1(cy - r1 * 0.2)}q${f1(r1 * 0.12)} ${f1(-r1 * 0.22)} ${f1(r1 * 0.36)} ${f1(-r1 * 0.28)}`, D * 1.6, C.white));
}
// Flecks scattered inside a circle (fixed fleck size; pass the count).
function flecks(cx, cy, r, count, seed, colors, size) {
  const rand = rng(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const a = rand() * 6.283, k = Math.sqrt(rand()) * 0.82;
    out += ellipse(f1(cx + Math.cos(a) * r * k), f1(cy + Math.sin(a) * r * k), f1(size * (0.7 + rand() * 0.6)), f1(size * 0.55), colors[i % colors.length], 0, f1(rand() * 180));
  }
  return out;
}
// A soft dollop for q servings: area ∝ q (linear q^½). The body and its
// lit area are fills (they grow with the dollop); swirls, flecks and the
// glint are fixed-size details whose count follows the area.
function dollop(W, H, q, { base, light, seed, details }) {
  const s = grow(q, 0.5);
  const Wq = W * s, Hq = H * s, cx = Wq / 2, cy = Hq / 2, sd = qSeed(seed, q);
  return plateSvg(f1(Wq), f1(Hq), shape(blob(cx, cy, Wq * 0.44, Hq * 0.42, { n: 9 + Math.round(q), jitter: 0.08, seed: sd }), base, P) +
    (light ? shape(blob(cx + 1, cy - 1, Wq * 0.28, Hq * 0.26, { n: 8, jitter: 0.1, seed: sd + 1 }), light, D) : '') +
    details(cx, cy, Wq, Hq, s * s, sd));
}
// Fixed-size curl strokes ("swirls") at n natural spots inside rx×ry.
function swirls(cx, cy, rx, ry, n, seed, size, w, color = INK) {
  return scatterPoints(n, cx, cy, rx, ry, seed, size * 1.6).map(({ x, y, rot }) => {
    const a = (rot * Math.PI) / 180, k = size;
    const p = (u, v) => `${f1(x + (u * Math.cos(a) - v * Math.sin(a)) * k)} ${f1(y + (u * Math.sin(a) + v * Math.cos(a)) * k)}`;
    return line(`M${p(-1, 0.3)}Q${p(-0.3, -1)} ${p(0.6, -0.2)}T${p(0.4, 0.6)}`, w, color);
  }).join('');
}

export const BATCH_6 = {
  butter: {
    tray: () => sourceTray('butter'),
    // One pat per serving: a top face plus a strip of front edge to show
    // thickness. More servings = more pats, set down overlapping a little,
    // each at its own slight angle.
    quantities: true,
    plate: (W, H, q = 1) => {
      const pat = () => {
        const tx = -W / 2, ty = -H / 2;
        const top = roundPoly([[3 + tx, 3 + ty], [W - 3 + tx, 4.5 + ty], [W - 4 + tx, H - 8 + ty], [4 + tx, H - 9.5 + ty]], 3);
        const front = roundPoly([[4 + tx, H - 12 + ty], [W - 4 + tx, H - 10.5 + ty], [W - 4 + tx, H - 3 + ty], [4 + tx, H - 4.5 + ty]], 3);
        return shape(front, C.gold, P) + shape(top, C.paleYellow, P) + line(`M${8 + tx} ${8 + ty}L${W - 12 + tx} ${9 + ty}`, D * 1.6, C.white);
      };
      const r = rng(qSeed(41, q));
      const SPOTS = { 1: [[0, 0]], 2: [[-0.42, -0.12], [0.44, 0.14]], 3: [[-0.46, -0.3], [0.46, -0.22], [0.02, 0.42]], 4: [[-0.5, -0.3], [0.42, -0.48], [-0.2, 0.5], [0.62, 0.32]] };
      return fitPieces(SPOTS[q].map(([fx, fy], i) => ({
        x: fx * W + (r() - 0.5) * 4, y: fy * H + (r() - 0.5) * 4, rot: q === 1 ? 0 : (r() - 0.5) * 50, rx: W / 2, ry: H / 2, svg: pat(), i,
      })), 0.6);
    },
  },
  margarine: {
    // A soft tub with the lid off, so it reads apart from the butter block.
    tray: () => traySvg(
      shape('M14 42L86 42L78 90Q77 94 72 94L28 94Q23 94 22 90Z', C.white, T) +
      shape('M17 56L83 56L80 72L20 72Z', C.yellow, T) +
      ellipse(50, 42, 36, 10, C.white, T) +
      ellipse(50, 42, 30, 7, C.paleYellow, T * 0.7) +
      line('M36 42q8 -5 16 -1t14 0', T * 0.6) +
      shape(roundPoly([[24, 10], [80, 18], [77, 30], [21, 22]], 4), C.yellow, T)),
    // A soft swirl: a bigger dollop with more fixed-size swirls.
    quantities: true,
    plate: (W, H, q = 1) => dollop(W, H, q, {
      base: C.gold, light: C.paleYellow, seed: 61,
      details: (cx, cy, Wq, Hq, a, sd) => swirls(cx, cy, Wq * 0.26, Hq * 0.24, Math.round(a), sd + 2, 5, D * 1.4),
    }),
  },
  ghee: {
    tray: () => sourceTray('ghee-butter'),
    // A small spoonful: a glossy golden puddle with a grainy surface.
    // A bigger puddle: same grain size, more grains, one fixed-size glint.
    quantities: true,
    plate: (W, H, q = 1) => dollop(W, H, q, {
      base: C.yolk, light: null, seed: 63,
      details: (cx, cy, Wq, Hq, a, sd) =>
        fillOnly(blob(cx - 1, cy - 1, Wq * 0.27, Hq * 0.24, { n: 8, jitter: 0.12, seed: sd + 1 }), C.gold) +
        flecks(cx, cy, Wq * 0.3, Math.round(8 * a), sd + 2, [C.paleCream], 0.9) +
        line(`M${f1(cx - 8)} ${f1(cy - 4)}q3 -5 9 -6`, D * 1.6, C.white),
    }),
  },
  'peanut-butter': {
    // Adapted from the set's ghee jar, redrawn without its "Ghee" lettering.
    tray: () => traySvg(jar({ lid: K.jam, fill: K.peanut, label: C.cream }) +
      shape('M41 56C36 54 34 62 39 66C42 68 44 66 47 67C50 68 52 72 57 72C64 72 66 62 60 59C56 57 55 59 52 58C49 57 47 57 41 56Z', C.sand, T * 0.7) +
      line('M44 62l1 1M52 63l1 1M58 66l1 1', T * 0.6)),
    // A bigger ramekin; the spread's ridges keep their size, more of them.
    quantities: true,
    plate: (W, H, q = 1) => ramekin(W, H, q, K.peanut, (cx, cy, r, a, sd, r1) =>
      swirls(cx, cy, r * 0.62, r * 0.6, Math.max(2, Math.round(2 * a)), sd, r1 * 0.38, D * 1.4, K.peanutDark), 75),
  },
  'cream-cheese': {
    tray: () => sourceTray('cream-cheese'),
    // A dollop with a swirl, on a cream base so it shows on the white plate.
    quantities: true,
    plate: (W, H, q = 1) => dollop(W, H, q, {
      base: C.cream, light: C.white, seed: 66,
      details: (cx, cy, Wq, Hq, a, sd) => swirls(cx, cy, Wq * 0.24, Hq * 0.22, Math.round(a), sd + 2, 4, D * 1.2),
    }),
  },
  avocado: {
    tray: () => sourceTray('avocado'),
    // Peeled, pitted, sliced and fanned: crescents with a dark green outer
    // edge and a pale inner edge where the pit was. 4 slices a serving; more
    // servings continue the fan, which curves gently as it lengthens.
    quantities: true,
    plate: (W, H, q = 1) => {
      // Each slice: dark green skin-side edge, bright green body, a wide
      // pale band on the pit side. Slice size is fixed (from one serving).
      const L = W * 0.58, h1 = H * 0.3, h2 = H * 0.03;
      const slice = `M0 0Q${f1(L / 2)} ${f1(-2 * h1)} ${f1(L)} 0Q${f1(L / 2)} ${f1(-2 * h2)} 0 0Z`;
      const pale = `M${f1(L * 0.04)} ${-0.6}Q${f1(L / 2)} ${f1(-2 * h1 * 0.55)} ${f1(L * 0.96)} ${-0.6}Q${f1(L / 2)} ${f1(-2 * h2)} ${f1(L * 0.04)} ${-0.6}Z`;
      const edge = `M${f1(L * 0.07)} ${-2.2}Q${f1(L / 2)} ${f1(-2 * h1 + 3.2)} ${f1(L * 0.93)} ${-2.2}`;
      const art = `<g transform="translate(${f1(-L / 2)} ${f1(h1 / 2)})">${shape(slice, C.lime, P)}${fillOnly(pale, C.paleYellow)}${line(edge, D * 2.4, C.green)}${shape(slice, 'none', P)}</g>`;
      // One fan per serving (each serving is half an avocado, fanned on its
      // own); fans nest side by side, each with its own angle and spacing.
      const r = rng(qSeed(51, q));
      const pieces = [];
      // 4 slices are half an avocado; ¼ avocado (q = ½) is a fan of 2
      const slices = Math.round(4 * q), fans = Math.ceil(slices / 4);
      const artM = `<g transform="scale(-1 1)">${art}</g>`;
      // Fan spots (in W, H units): two loose columns, the right-hand fans
      // mirrored so they sweep the other way, as halves are laid on a plate.
      const SPOT = [[0, 0], [0.62, 0.3], [0.08, 0.78], [0.7, 1.06]];
      for (let fIdx = 0; fIdx < fans; fIdx++) {
        const jit = q === 1 ? 0 : 1, mir = fIdx % 2 === 1;
        const ox = SPOT[fIdx][0] * W + (r() - 0.5) * 5 * jit;
        const oy = SPOT[fIdx][1] * H + (r() - 0.5) * 4 * jit;
        const tilt = (r() - 0.5) * 22 * jit;
        const spread = 1 + (r() - 0.5) * 0.25 * jit;
        const ta = (tilt * Math.PI) / 180, sx = mir ? -1 : 1;
        for (let i = 0; i < Math.min(4, slices - fIdx * 4); i++) {
          const lx = sx * i * W * 0.09 * spread, ly = i * H * 0.1 * spread;
          pieces.push({
            x: ox + lx * Math.cos(ta) - ly * Math.sin(ta), y: oy + lx * Math.sin(ta) + ly * Math.cos(ta),
            rot: sx * (-14 + i * 5) + tilt, rx: L / 2, ry: h1 / 2, svg: mir ? artM : art,
          });
        }
      }
      return fitPieces(pieces, 1);
    },
  },
  almonds: {
    tray: () => sourceTray('almond'),
    // A loose heap of whole almonds. 23 a serving, as the label says ("1 oz
    // (23 nuts)"); they heap and overlap (user, 2026-12-15: the drawing must
    // show the label's count). More servings = more almonds of the same size
    // in a wider heap (q^0.45: it heaps a little as it grows).
    quantities: true,
    plate: (W, H, q = 1) => {
      const l = W * 0.15, w = H * 0.12;
      const almond = `<path d="M${f1(-l)} 0Q${f1(-l * 0.2)} ${f1(-w * 1.35)} ${f1(l)} 0Q${f1(-l * 0.2)} ${f1(w * 1.35)} ${f1(-l)} 0Z" fill="${K.almond}" stroke="${INK}" stroke-width="${P}" stroke-linejoin="round"/>` +
        line(`M${f1(-l * 0.6)} ${f1(-w * 0.25)}Q0 ${f1(-w * 0.5)} ${f1(l * 0.6)} ${f1(-w * 0.05)}M${f1(-l * 0.55)} ${f1(w * 0.3)}Q0 ${f1(w * 0.2)} ${f1(l * 0.5)} ${f1(w * 0.15)}`, D, K.almondDark);
      const g = grow(q, 0.45) * 1.45;
      const pts = scatterPoints(Math.round(23 * q), 0, 0, W * 0.27 * g, H * 0.3 * g, qSeed(71, q), l * 0.62);
      // back to front, so lower almonds overlap the ones behind them
      return fitPieces(pts.sort((p1, p2) => p1.y - p2.y).map(({ x, y, rot }) => ({ x, y, rot, rx: l, ry: w * 0.7, svg: almond })), 1);
    },
  },
  walnuts: {
    tray: () => sourceTray('walnut'),
    // Shelled halves, loosely heaped (user review 2026-12-14: not symmetrical).
    // Each half is a wrinkled, four-lobed kernel with a centre groove. 14
    // halves a serving (1 oz ≈ 14 halves, the footprint's basis); more
    // servings = more halves of the same size, each its own shape and angle,
    // in a wider heap.
    quantities: true,
    plate: (W, H, q = 1) => {
      const r = rng(qSeed(71, q));
      const kernel = (sc, rot, tone) => {
        const rx = W * 0.16 * sc, ry = H * 0.15 * sc;
        const pts = [];
        for (let k = 0; k < 20; k++) {
          const a = (k / 20) * Math.PI * 2;
          const lobe = 1 + 0.12 * Math.cos(4 * a) - 0.16 * Math.exp(-((Math.abs(Math.sin(a)) - 0) ** 2) * 30) * (Math.abs(Math.cos(a)) > 0.9 ? 1 : 0);
          const j = 1 + (r() - 0.5) * 0.1;
          pts.push([Math.cos(a) * rx * lobe * j, Math.sin(a) * ry * lobe * j]);
        }
        const body = smooth(rotPts(pts, rot, 0, 0));
        const ar = (rot * Math.PI) / 180, ux = Math.cos(ar), uy = Math.sin(ar);
        const g = (t, o) => [ux * rx * t - uy * ry * o, uy * rx * t + ux * ry * o];
        const qq = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
        let s = shape(body, tone, P);
        s += line(`M${qq(g(-0.85, 0))}Q${qq(g(0, 0.08))} ${qq(g(0.85, 0))}`, D * 1.4, K.peanutDark);
        for (const sg of [-1, 1]) {
          s += line(`M${qq(g(-0.55, sg * 0.25))}Q${qq(g(-0.3, sg * 0.6))} ${qq(g(-0.05, sg * 0.3))}`, D, K.peanutDark);
          s += line(`M${qq(g(0.1, sg * 0.3))}Q${qq(g(0.35, sg * 0.65))} ${qq(g(0.6, sg * 0.25))}`, D, K.peanutDark);
        }
        return { s, ext: Math.max(rx, ry) * 1.14 };
      };
      const gq = grow(q, 0.45) * 1.6;
      const pts = scatterPoints(Math.round(14 * q), 0, 0, W * 0.24 * gq, H * 0.2 * gq, qSeed(72, q), W * 0.14);
      // shuffled depth order, so some halves overlap others
      const pieces = pts.map((p, i) => {
        const k = kernel(0.85 + r() * 0.23, p.rot, i % 2 ? K.walnut : '#BEA48B');
        return { x: p.x, y: p.y, rot: 0, rx: k.ext, ry: k.ext, svg: k.s, z: r() };
      });
      return fitPieces(pieces.sort((a, b) => a.z - b.z), 0.5);
    },
  },
  ranch: {
    // Creamy white dressing in a squat bottle with a green herb label.
    tray: () => traySvg(bottle({ id: 'rb', bw: 20, nw: 7, sh: 28, glass: K.porcelain, liquid: K.creamy, level: 36, cap: C.green, label: C.olive, labelTop: 56, labelH: 22 }) +
      line('M38 67q6 -6 12 0t12 0', T * 0.7, C.white) + ellipse(40, 46, 1.6, 1.2, C.green, 0) + ellipse(56, 44, 1.6, 1.2, C.green, 0) + ellipse(62, 88, 1.4, 1, INK, 0)),
    quantities: true,
    plate: (W, H, q = 1) => ramekin(W, H, q, K.creamy, (cx, cy, r, a, sd, r1) =>
      flecks(cx, cy, r, Math.round(16 * a), sd, [C.green, C.olive, INK], r1 * 0.07) +
      line(`M${f1(cx - r1 * 0.4)} ${f1(cy - r1 * 0.1)}q${f1(r1 * 0.3)} ${f1(-r1 * 0.3)} ${f1(r1 * 0.6)} 0`, D, K.porcelain), 81),
  },
  'italian-dressing': {
    // Clear golden dressing that has separated over a red layer, with herb
    // and pepper flecks; a slim cruet so it differs from the ranch bottle.
    tray: () => traySvg(bottle({ id: 'ib', bw: 15, nw: 5, sh: 32, glass: K.porcelain, liquid: C.yellow, level: 40, cap: K.jam, label: null }) +
      `<defs><clipPath id="ib2"><path d="${bottlePath(50, 16, 32, 94, 15, 5)}"/></clipPath></defs>` +
      `<g clip-path="url(#ib2)">${fillOnly('M0 72H100V100H0Z', K.tomato)}${line('M0 72H100', T * 0.6)}</g>` +
      shape(bottlePath(50, 16, 32, 94, 15, 5), 'none', T) +
      flecks(50, 56, 10, 9, 82, [C.green, K.jam, C.green], 1.6) + flecks(50, 84, 9, 5, 83, [C.green, C.yellow], 1.4)),
    quantities: true,
    plate: (W, H, q = 1) => ramekin(W, H, q, C.yellow, (cx, cy, r, a, sd, r1) =>
      shape(blob(cx + r * 0.15, cy + r * 0.15, r * 0.45, r * 0.38, { n: 8, jitter: 0.15, seed: sd }), K.tomato, 0) +
      flecks(cx, cy, r, Math.round(18 * a), sd + 1, [C.green, K.jam, C.olive], r1 * 0.08), 84),
  },
  salsa: {
    // A jar of chunky tomato salsa.
    tray: () => traySvg(jar({ lid: C.green, fill: K.salsa, label: null }) +
      flecks(50, 62, 24, 16, 86, [K.tomato, C.olive, C.white, C.green], 3.2)),
    // A bigger ramekin; the diced tomato, onion and pepper stay the same
    // size, and there are more of them.
    quantities: true,
    plate: (W, H, q = 1) => ramekin(W, H, q, K.salsa, (cx, cy, r, a, sd, r1) => {
      const rand = rng(sd);
      const n = Math.round(14 * a);
      return scatterPoints(n, cx, cy, r * 0.75, r * 0.75, sd, r1 * 0.2).map(({ x, y, rot }, i) => {
        const s = r1 * (0.1 + rand() * 0.06);
        return shape(roundPoly(rotPts([[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]], rot, x, y), s * 0.4), [K.tomato, C.olive, C.white][i % 3], D * 0.7);
      }).join('');
    }, 87),
  },
  jam: {
    // The set's jam-and-honey jars, both recolored to the plated jam's color.
    tray: () => sourceTray('jam-and-honey', { '#FBCE1D': K.jam, '#BC4A22': K.jam }),
    // A bigger spoonful: same-size fruit bits, more of them, a fixed glint.
    quantities: true,
    plate: (W, H, q = 1) => dollop(W, H, q, {
      base: K.jam, light: null, seed: 88,
      details: (cx, cy, Wq, Hq, a, sd) => flecks(cx, cy, Wq * 0.32, Math.round(6 * a), sd + 2, [K.jamDark], 2.2) +
        line(`M${f1(cx - W * 0.22)} ${f1(cy - H * 0.1)}q${f1(W * 0.08)} ${f1(-H * 0.16)} ${f1(W * 0.24)} ${f1(-H * 0.18)}`, D * 1.8, K.jamLight),
    }),
  },
  'olive-oil': {
    // Tall slim glass bottle, green-gold oil, an olive sprig on the label.
    tray: () => traySvg(bottle({ id: 'ob', bw: 14, nw: 5, top: 16, sh: 34, glass: K.porcelain, liquid: K.oliveOil, level: 42, cap: C.green, label: C.cream, labelTop: 58, labelH: 24 }) +
      line('M42 76Q50 68 58 62', T * 0.6, C.green) + ellipse(47, 67, 3.2, 4.2, C.olive, T * 0.6, -30) + ellipse(55, 72, 3.2, 4.2, C.green, T * 0.6, 20)),
    // Uniformly golden (user review 2026-12-14: no green).
    quantities: true,
    plate: (W, H, q = 1) => oilDish(W, H, q, K.oliveOil, K.oliveOil, 90),
  },
  'vegetable-oil': {
    // Wide plastic bottle of pale yellow oil, red cap, sunflower label.
    tray: () => {
      let petals = '';
      for (let i = 0; i < 8; i++) petals += ellipse(50 + Math.cos(i * 0.785) * 6.5, 67 + Math.sin(i * 0.785) * 6.5, 4, 2.2, C.yellow, T * 0.5, i * 45);
      return traySvg(bottle({ id: 'vb', bw: 21, nw: 7, top: 16, sh: 28, glass: C.paleYellow, liquid: C.yellow, level: 34, cap: K.jam, label: C.white, labelTop: 54, labelH: 26 }) +
        petals + ellipse(50, 67, 3.8, 3.8, C.darkBrown, T * 0.5));
    },
    quantities: true,
    plate: (W, H, q = 1) => oilDish(W, H, q, C.yellow, C.paleYellow, 92),
  },
  'fish-oil': {
    // A small amber supplement bottle with a fish on its label, plus two
    // softgels, so it reads as a supplement rather than cooking oil.
    tray: () => {
      const fish = 'M28 62Q36 54 46 60L52 55L51 66L46 62Q36 70 28 62Z';
      const gel = (x, y, rot) => `<g transform="rotate(${rot} ${x} ${y})">${shape(roundPoly([[x - 9, y - 5], [x + 9, y - 5], [x + 9, y + 5], [x - 9, y + 5]], 5), K.capsule, T)}${line(`M${x - 5} ${y - 2}h6`, T * 0.6, C.white)}</g>`;
      return traySvg(bottle({ id: 'fb', cx: 42, bw: 22, nw: 11, top: 22, sh: 32, bottom: 88, glass: K.amber, liquid: K.amber, level: 0, cap: C.white, capH: 12, label: C.white, labelTop: 50, labelH: 24 }) +
        shape(fish, K.navy, T * 0.6) +
        gel(74, 80, -20) + gel(80, 92, 10));
    },
    quantities: true,
    plate: (W, H, q = 1) => oilDish(W, H, q, C.yolk, K.capsule, 94),
  },
};
