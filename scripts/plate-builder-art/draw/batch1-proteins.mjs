// Batch 1: proteins (the regional ones wait for the user's reference photos).
// tray(): 100-unit upright icon. plate(W, H): top-down portion on a W×H mm canvas.
import {
  C, INK, TRAY_W as T, PLATE_W as P, DETAIL as D, rng, blob, smooth, roundPoly, rotPts,
  shape, fillOnly, line, ellipse, traySvg, plateSvg, sourceTray, pile, pileQ, grow, qSeed,
} from './lib.mjs';

// Review fixes (user, 2026-12-14): cooked salmon is orange, ham paler.
const SALMON_COOKED = '#EF9348', SALMON_FLAKE = '#F4E7D3';
// Ham, round 2: paler, less saturated interior (pink under a cream wash) and
// a darker rosy-brown edge, as on real sliced ham.
const HAM = '#E2ACA8', HAM_WASH = '#F4ECE4', HAM_RIM = '#CC9369';

// ---- shared pieces
function curds(cx, cy, rx, ry, seed, count, w) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, k = Math.sqrt(r()) * 0.72;
    const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
    const s = 0.16 + r() * 0.1;
    out += shape(blob(x, y, rx * s, ry * s * 1.1, { n: 7, jitter: 0.25, seed: seed * 31 + i }), i % 3 ? C.paleYellow : C.paleCream, w);
  }
  return out;
}

function foldedSlices(centers, r, outer, inner, w, seed, { innerK = 0.86, wash } = {}) {
  // Thin round deli slices folded in half: the fold is the straight edge.
  return centers.map(([x, y, rot], i) => {
    const half = (rad) => `M${x - rad} ${y}A${rad} ${rad} 0 0 0 ${x + rad} ${y}Z`;
    const t = `transform="rotate(${rot} ${x} ${y})"`;
    const fold = line(`M${x - r * 0.92} ${y + 0.6}L${x + r * 0.92} ${y + 0.6}`, w * 0.6);
    const washed = wash ? fillOnly(half(r * innerK), wash, ' opacity="0.45"') : '';
    return `<g ${t}>${shape(half(r), outer, w)}${fillOnly(half(r * innerK), inner)}${washed}${fold}${line(`M${x - r * 0.45} ${y + r * 0.45}Q${x} ${y + r * 0.62} ${x + r * 0.3} ${y + r * 0.5}`, w * 0.6)}</g>`;
  }).join('');
}

function strip(y0, x0, x1, half, amp, waves, phase) {
  const top = [], bot = [];
  for (let i = 0; i <= 12; i++) {
    const x = x0 + ((x1 - x0) * i) / 12;
    const yc = y0 + amp * Math.sin((i / 12) * waves * Math.PI * 2 + phase);
    top.push([x, yc - half]);
    bot.unshift([x, yc + half]);
  }
  const mid = top.map(([x, y]) => [x, y + half * 0.8]);
  return { outline: smooth([...top, ...bot]), mid: smooth(mid, false) };
}

// ---- quantity helpers (docs/plate-builder-portion-scaling.md §3b)
const ff = (v) => +v.toFixed(1);
const rad = (deg) => (deg * Math.PI) / 180;

// Axis-aligned half-extents of a w×h box rotated by `rot` degrees.
function rotExt(w, h, rot) {
  const c = Math.abs(Math.cos(rad(rot))), s = Math.abs(Math.sin(rad(rot)));
  return [(w * c + h * s) / 2, (w * s + h * c) / 2];
}

// Lay out n whole items (each w×h mm, drawn centred on its own origin) the
// way they'd be set down: rows of `cols`, every other row staggered, each item
// with its own jitter and rotation from `seed`. Returns the items shifted into
// a canvas with `pad` mm of margin, and the canvas size.
function arrange(n, w, h, { cols, sx = 0.9, sy = 0.9, jit = 0.06, rot = 8, seed = 1, pad = 2, stagger = 0.3 }) {
  const r = rng(seed);
  const items = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols), col = i % cols;
    const inRow = Math.min(cols, n - row * cols);
    const x = (col - (inRow - 1) / 2) * w * sx + (row % 2 ? stagger * w * sx : 0) + (r() - 0.5) * jit * w * 2;
    const y = row * h * sy + (r() - 0.5) * jit * h * 2;
    items.push({ x, y, rot: (r() - 0.5) * 2 * rot, i, r });
  }
  return fit(items, (it) => rotExt(w, h, it.rot), pad);
}

// Shift items into a canvas that holds all their (half-extent) boxes.
function fit(items, ext, pad = 2) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const it of items) {
    const [ex, ey] = ext(it);
    x0 = Math.min(x0, it.x - ex); x1 = Math.max(x1, it.x + ex);
    y0 = Math.min(y0, it.y - ey); y1 = Math.max(y1, it.y + ey);
  }
  for (const it of items) { it.x += pad - x0; it.y += pad - y0; }
  return { items, W: ff(x1 - x0 + pad * 2), H: ff(y1 - y0 + pad * 2) };
}

const at = (it, body) => `<g transform="translate(${ff(it.x)} ${ff(it.y)}) rotate(${ff(it.rot)})">${body}</g>`;

// One salmon fillet on a W×H canvas. `r` (an rng) wobbles the outline so
// fillets on one plate aren't identical; null = the reviewed q=1 fillet.
// `id` keeps clip paths unique when several fillets share one SVG.
function fillet(W, H, r, id) {
  const j = () => (r ? (r() - 0.5) * 0.05 : 0);
  const pts = [[0.08, 0.3], [0.3, 0.12], [0.7, 0.1], [0.93, 0.24], [0.96, 0.56], [0.88, 0.86], [0.55, 0.93], [0.2, 0.9], [0.05, 0.66]].map(([x, y]) => [(x + j()) * W, (y + j()) * H]);
  const d = smooth(pts);
  // Round 2 (user's reference photo): thin, closely spaced fat lines in
  // nested curved chevrons, sweeping diagonally out from a lateral
  // midline along the fillet's length.
  let fat = '';
  const mid = H * 0.5;
  for (let i = 0; i < 17; i++) {
    const x = W * (0.02 + i * 0.07), sweep = W * 0.24;
    fat += line(`M${(x - sweep).toFixed(1)} ${(-H * 0.02).toFixed(1)}Q${(x - sweep * 0.1).toFixed(1)} ${(mid * 0.35).toFixed(1)} ${x.toFixed(1)} ${mid.toFixed(1)}Q${(x - sweep * 0.1).toFixed(1)} ${(mid + (H - mid) * 0.65).toFixed(1)} ${(x - sweep).toFixed(1)} ${(H * 1.02).toFixed(1)}`, i % 3 ? 0.7 : 1.0, SALMON_FLAKE);
  }
  fat += line(`M0 ${mid.toFixed(1)}L${W} ${(mid - 1).toFixed(1)}`, 0.6, '#E8A042');
  return `<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs>` +
    fillOnly(d, SALMON_COOKED) + `<g clip-path="url(#${id})">${ellipse(W * 0.5, H * 0.95, W * 0.6, H * 0.22, '#E8A042', 0)}${fat}</g>` +
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${P}" stroke-linejoin="round"/>` +
    line(`M${W * 0.16} ${H * 0.3}q8 -9 20 -10`, D);
}

// Folded deli slices for q servings (3 per serving): q=1 is the reviewed
// three-slice shingle. More servings continue the overlap along a row (up to
// 6 slices) and start new, offset rows, each slice at its own angle.
function deliPlate(W, H, q, seed, draw) {
  const rr = H * 0.42;
  if (q === 1) return plateSvg(W, H, draw([[W * 0.3, H * 0.34, -12], [W * 0.5, H * 0.42, 0], [W * 0.7, H * 0.5, 12]], rr));
  const r = rng(qSeed(seed, q));
  const n = Math.round(3 * q), rows = Math.ceil(n / 6);
  const items = [];
  let i = 0;
  for (let row = 0; row < rows; row++) {
    const inRow = Math.ceil((n - i) / (rows - row));
    for (let c = 0; c < inRow; c++, i++) {
      const t = inRow > 1 ? c / (inRow - 1) : 0.5;
      // Alternate rows fan the other way, so rows don't repeat.
      const dir = row % 2 ? -1 : 1;
      items.push({ x: c * W * 0.2 + row * W * 0.12 + (r() - 0.5) * 3, y: row * rr * 1.15 + dir * c * H * 0.08 + (r() - 0.5) * 2, rot: dir * (-14 + t * 28) + (r() - 0.5) * 8 });
    }
  }
  // A folded slice spans x ±rr and y 0…rr about its centre: use a box
  // centred half a radius down.
  const L = fit(items.map((it) => ({ ...it, y: it.y + rr / 2 })), (it) => rotExt(rr * 2, rr, it.rot), 2);
  return plateSvg(L.W, L.H, draw(L.items.map((it) => [ff(it.x), ff(it.y - rr / 2), ff(it.rot)]), rr));
}

export const BATCH_1 = {
  'scrambled-eggs': {
    // Tray (review round 4): one soft mound on a dish, not separate chunks.
    // A single gently lumpy outline; the curds show only as tone patches,
    // highlights and a few open fold strokes inside the mass.
    tray: () => {
      const r = rng(41);
      // dome silhouette: lumpy along the top, flatter where it sits on the dish
      const pts = [];
      const n = 16;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + (i / (n - 1)) * Math.PI; // left → over the top → right
        const k = 1 + (i % 2 ? -0.05 : 0.05) + (r() - 0.5) * 0.06;
        pts.push([50 + Math.cos(a) * 39 * k, 70 + Math.sin(a) * 46 * k]);
      }
      pts.push([86, 73], [70, 77], [50, 78], [30, 77], [14, 73]);
      const mound = smooth(pts);
      let out = ellipse(50, 79, 47, 15, C.gray, T) + ellipse(50, 77, 38, 10, C.white, 0);
      out += `<defs><clipPath id="se"><path d="${mound}"/></clipPath></defs>` + fillOnly(mound, C.gold);
      out += '<g clip-path="url(#se)">';
      out += ellipse(58, 82, 44, 16, C.yellow, 0); // shaded lower right
      // soft curd patches, lighter toward the top-left
      for (let i = 0; i < 16; i++) {
        const x = 18 + r() * 64, y = 28 + r() * 44;
        const up = (72 - y) / 44;
        out += fillOnly(blob(x, y, 7 + r() * 5, 5 + r() * 3, { n: 7, jitter: 0.2, seed: 90 + i }), up > 0.45 ? C.paleYellow : C.gold);
      }
      for (let i = 0; i < 6; i++) out += ellipse(28 + r() * 40, 38 + r() * 20, 5 + r() * 3, 2.5 + r() * 1.5, C.paleCream, 0, -20 + r() * 40);
      // a few open fold strokes (never closed shapes)
      [[27, 55, 1, 20], [46, 38, -1, -25], [63, 52, 1, 35], [72, 36, -1, 10], [40, 66, 1, -10], [57, 70, -1, 25]].forEach(([x, y, d, rot]) => {
        out += `<g transform="rotate(${rot} ${x} ${y})">` + line(`M${x - 6} ${y}Q${x - 1} ${y + 5 * d} ${x + 6} ${y + 1.5 * d}`, T * 0.5) + '</g>';
      });
      out += '</g>' + shape(mound, 'none', T);
      return traySvg(out);
    },
    // Soft pile (review). Round 2: no outlined chunks on top; instead soft
    // folds (open ink strokes) and pale curd highlights worked into the mass.
    // Quantity: a wider heap (area ∝ q^0.8), same-size curds and folds, more of them.
    quantities: true,
    plate: (W0, H0, q = 1) => {
      const k = grow(q, 0.4), a = k * k, W = ff(W0 * k), H = ff(H0 * k);
      let top = '';
      const r = rng(qSeed(17, q));
      for (let i = 0; i < Math.round(5 * a); i++) {
        const ang = r() * Math.PI * 2, kk = Math.sqrt(r()) * 0.55;
        const x = W / 2 + Math.cos(ang) * W * 0.4 * kk, y = H * 0.47 + Math.sin(ang) * H * 0.4 * kk;
        top += fillOnly(blob(x - 1, y - 1, 5 + r() * 2, 3.5 + r(), { n: 7, jitter: 0.25, seed: 80 + i, rot: r() * 180 }), C.paleCream);
        const L = 6 + r() * 4, tilt = (r() - 0.5) * 6;
        top += line(`M${(x - L / 2).toFixed(1)} ${(y + 2.5).toFixed(1)}q${(L / 2).toFixed(1)} ${(3 + tilt / 3).toFixed(1)} ${L.toFixed(1)} ${tilt.toFixed(1)}`, D * 0.85);
      }
      return plateSvg(W, H, pile(W / 2, H / 2, { rx: W * 0.43, ry: H * 0.41, piece: [7, 5.5], base: C.gold, dark: '#F1AE30', light: C.paleYellow, tones: [C.paleYellow, '#E8C223', C.paleCream], count: Math.round(30 * a), gestures: Math.round(6 * a), full: 0, seed: qSeed(11, q) }) + top);
    },
  },

  'hard-boiled-egg': {
    tray: () => sourceTray('egg'),
    // Quantity: 2 halves per egg (serving), set down touching in loose rows,
    // each half at its own angle; halves are always the same size.
    quantities: true,
    plate: (W, H, q = 1) => {
      const half = (cx, cy, rot) => `<g transform="rotate(${ff(rot)} ${ff(cx)} ${ff(cy)})">` +
        ellipse(cx, cy, 15, 20, C.white, P) + ellipse(cx, cy + 1.5, 8.5, 9, C.yolk, D) +
        line(`M${ff(cx - 10)} ${ff(cy - 9)}q2 -7 8 -9`, D) + '</g>';
      if (q === 1) return plateSvg(W, H, half(W * 0.3, H * 0.52, -14) + half(W * 0.7, H * 0.48, 12));
      const n = Math.round(2 * q);
      const L = arrange(n, 30, 40, { cols: { 4: 2, 6: 3, 8: 3 }[n] || 2, sx: 0.98, sy: 0.92, jit: 0.07, rot: 18, seed: qSeed(21, q), stagger: 0.45 });
      return plateSvg(L.W, L.H, L.items.map((it) => half(it.x, it.y, it.rot)).join(''));
    },
  },

  'chicken-breast': {
    tray: () => traySvg(
      shape(smooth([[12, 64], [18, 38], [40, 22], [68, 22], [88, 38], [92, 60], [80, 76], [48, 82], [20, 78]]), C.roast, T) +
      shape(blob(74, 58, 14, 17, { n: 9, jitter: 0.05, seed: 2 }), C.cream, T) +
      line('M70 50q3 8 0 16', T * 0.6) + line('M24 50Q28 36 42 30', T * 0.8)),
    // A sliced breast fallen over like a stack (review): five shingled slices
    // showing the cut face, a thin roasted edge only along the top (skin) side.
    // Quantity (main): another whole sliced breast per serving, nested beside
    // the others, each with its own angle and slightly different slices.
    quantities: true,
    plate: (W, H, q = 1) => {
      // One breast centred on (0, 0) in a W×H box; `r` varies it (none at q=1).
      const breast = (r) => {
        // Breasts differ: 4–6 slices (one breast is one serving either way).
        const n = r ? 4 + Math.floor(r() * 3) : 5, sw = W * 0.19, sh = H * 0.84, span = W * 0.62 * ((n - 1) / 4) ** 0.8, m = (n - 1) / 2;
        let out = '';
        for (let i = 0; i < n; i++) {
          const cx = -span / 2 + i * (span / (n - 1)), cy = (i - m) * 0.6 + (r ? (r() - 0.5) * 2 : 0);
          const k = (1 - Math.abs(i - m) * 0.06) * (r ? 0.95 + r() * 0.1 : 1); // middle slices are the biggest
          const pts = [[0, -0.5], [0.42, -0.36], [0.5, 0.05], [0.36, 0.42], [0, 0.5], [-0.38, 0.4], [-0.48, 0], [-0.4, -0.38]]
            .map(([x, y]) => [cx + x * sw * k, cy + y * sh * k]);
          const inner = pts.map(([x, y]) => [cx + (x - cx) * 0.9, cy + sh * k * 0.5 + (y - cy - sh * k * 0.5) * 0.9]);
          const tilt = -8 + (r ? (r() - 0.5) * 6 : 0);
          out += `<g transform="rotate(${ff(tilt)} ${ff(cx)} ${ff(cy)})">` + shape(smooth(pts), C.roast, P) + fillOnly(smooth(inner), C.cream) +
            line(`M${ff(cx - sw * 0.12)} ${ff(cy - sh * 0.15)}q${ff(sw * 0.06)} ${ff(sh * 0.2)} 0 ${ff(sh * 0.4)}`, D * 0.8, C.tan) + '</g>';
        }
        return out;
      };
      if (q === 1) return plateSvg(W, H, `<g transform="translate(${W / 2} ${H / 2})">${breast(null)}</g>`);
      const L = arrange(q, W, H, { cols: q <= 2 ? 1 : 2, sx: 0.86, sy: 0.8, jit: 0.06, rot: 20, seed: qSeed(31, q), stagger: 0.22 });
      return plateSvg(L.W, L.H, L.items.map((it) => at(it, breast(it.r))).join(''));
    },
  },

  salmon: {
    tray: () => sourceTray('fish', { '#D67065': SALMON_COOKED, '#E2ACA8': SALMON_FLAKE }),
    // Quantity (main): another whole fillet per serving, nested beside the
    // others; each has its own outline wobble and angle, and alternate ones
    // face the other way, as fillets are laid on a platter.
    quantities: true,
    plate: (W, H, q = 1) => {
      if (q === 1) return plateSvg(W, H, fillet(W, H, null, 'c'));
      const L = arrange(q, W, H, { cols: q <= 2 ? 1 : 2, sx: 0.96, sy: 0.82, jit: 0.05, rot: 10, seed: qSeed(41, q), stagger: 0.2 });
      return plateSvg(L.W, L.H, L.items.map((it) => at(it, `<g transform="translate(${-W / 2} ${-H / 2})${it.i % 2 ? ` scale(-1 1) translate(${-W} 0)` : ''}">${fillet(W, H, it.r, `c${it.i}`)}</g>`)).join(''));
    },
  },

  'canned-tuna': {
    tray: () => traySvg(
      shape('M18 50L18 80A32 9 0 0 0 82 80L82 50Z', C.gray, T) +
      shape('M18 60A32 9 0 0 0 82 60L82 72A32 9 0 0 1 18 72Z', '#433C68', T) +
      ellipse(50, 50, 32, 9, C.gray, T) + ellipse(50, 50, 27, 6.5, C.sand, T * 0.7) +
      line('M36 49q5 -3 10 0M52 51q5 -3 10 0', T * 0.6) +
      ellipse(64, 24, 27, 7.5, C.gray, T, -24) + ellipse(64, 24, 22, 5.5, 'none', T * 0.6, -24)),
    // Messy angular chunks and flakes (review), not soft curds.
    // Quantity (user: "a collection of things"): 11 chunks per serving, the
    // same size, in a loose heap that spreads (area ∝ q^0.9).
    quantities: true,
    plate: (W0, H0, q = 1) => {
      const k = grow(q, 0.45), W = ff(W0 * k), H = ff(H0 * k);
      const r = rng(q === 1 ? 4 : qSeed(4, q));
      const tones = ['#E6BF87', '#EECE9A', '#CC9369'];
      const chunk = (x, y, s, i) => {
        const m = 5 + Math.floor(r() * 2), pts = [];
        const a0 = r() * Math.PI;
        for (let j = 0; j < m; j++) { const a = a0 + (j / m) * Math.PI * 2 + (r() - 0.5) * 0.5, rr = s * (0.6 + r() * 0.55); pts.push([x + Math.cos(a) * rr * 1.25, y + Math.sin(a) * rr]); }
        let fib = '';
        if (i % 3 === 0) for (let k = 0; k < 1; k++) { const ox = (r() - 0.5) * s, oy = (r() - 0.5) * s * 0.6; fib += line(`M${(x + ox - s * 0.35).toFixed(1)} ${(y + oy).toFixed(1)}l${(s * 0.7).toFixed(1)} ${(s * 0.18).toFixed(1)}`, D * 0.7, '#A07B5A'); }
        return shape(roundPoly(pts, 1.2), tones[i % tones.length], D) + fib;
      };
      let out = '';
      const items = [];
      // Round 2: simpler to read at game size: 11 bigger chunks, few marks.
      for (let i = 0; i < Math.round(11 * q); i++) { const a = r() * Math.PI * 2, kk = Math.sqrt(r()); items.push([W / 2 + Math.cos(a) * W * 0.26 * kk, H / 2 + Math.sin(a) * H * 0.24 * kk, (kk > 0.75 ? 6.5 : 8) + r() * 3]); }
      items.sort((a, b) => a[1] - b[1]).forEach(([x, y, s], i) => { out += chunk(x, y, s, i); });
      return plateSvg(W, H, out);
    },
  },

  'beef-patty': {
    tray: () => traySvg(
      shape('M10 50L10 60A40 16 0 0 0 90 60L90 50Z', C.darkBrown, T) +
      ellipse(50, 50, 40, 16, C.rust, T) +
      line('M28 44L40 58M46 40L58 56M64 40L74 52', T * 0.9) +
      line('M20 48q4 -6 12 -8', T * 0.6)),
    // Quantity (main): another whole patty per serving, overlapping its
    // neighbour a little; each has its own outline, specks and grill angle.
    quantities: true,
    plate: (W, H, q = 1) => {
      // One patty on a W×H canvas; v = 0 is the reviewed q=1 patty.
      const patty = (v) => {
        const d = blob(W / 2, H / 2, W * 0.47, H * 0.46, { n: 14, jitter: 0.04, seed: 3 + v * 11 });
        const r = rng(8 + v * 13);
        let specks = '';
        for (let i = 0; i < 26; i++) { const a = r() * 6.283, k = Math.sqrt(r()) * 0.4; specks += ellipse(W / 2 + Math.cos(a) * W * k, H / 2 + Math.sin(a) * H * k, 1.6 + r(), 1.1, C.rust, 0, r() * 180); }
        let marks = '';
        for (let i = -1; i <= 1; i++) marks += line(`M${W * 0.2 + i * 22} ${H * 0.15}L${W * 0.75 + i * 22} ${H * 0.85}`, 2.6, '#2D2B29');
        const turn = v ? `<g transform="rotate(${ff((r() - 0.5) * 50)} ${W / 2} ${H / 2})">${marks}</g>` : marks;
        return `<defs><clipPath id="c${v}"><path d="${d}"/></clipPath></defs>` + shape(d, C.darkBrown, P) +
          `<g clip-path="url(#c${v})">${specks}<g opacity="0.55">${turn}</g></g>` + line(`M${W * 0.2} ${H * 0.36}q6 -10 16 -14`, D, C.lightBrown);
      };
      if (q === 1) return plateSvg(W, H, patty(0));
      const L = arrange(q, W, H, { cols: 2, sx: 0.88, sy: 0.84, jit: 0.05, rot: 20, seed: qSeed(51, q), stagger: 0.35 });
      return plateSvg(L.W, L.H, L.items.map((it) => at(it, `<g transform="translate(${-W / 2} ${-H / 2})">${patty(it.i + 1)}</g>`)).join(''));
    },
  },

  bacon: {
    tray: () => sourceTray('bacon'),
    // Like the tray icon (review): irregular wavy strips with rounded ends.
    // Quantity (bundle): 3 strips per serving, the same size, laid side by
    // side with each strip's own angle, offset, length and wave, so the
    // bundle widens without repeating a block.
    quantities: true,
    plate: (W, H, q = 1) => {
      // One strip along x from x0 to x1 about y0 (canvas units of the q=1 drawing).
      const baconStrip = (y0, x0, x1, half, ph, i) => {
        const top = [], bot = [], fatT = [], thin = [];
        for (let k = 0; k <= 14; k++) {
          const t = k / 14, x = x0 + (x1 - x0) * t;
          const yc = y0 + H * 0.045 * Math.sin(t * 2.4 * Math.PI * 2 + ph);
          const hh = half * (0.85 + 0.2 * Math.sin(t * 7 + i)) * (k === 0 || k === 14 ? 0.7 : 1);
          top.push([x, yc - hh]); bot.unshift([x, yc + hh]);
          fatT.push([x, yc - hh * 0.35]);
          thin.push([x, yc + hh * 0.4]);
        }
        return shape(smooth([...top, ...bot]), C.bacon, P) +
          line(smooth(fatT.slice(1, -1), false), 1.5, C.cream) +
          line(smooth(thin.slice(3, -2), false), 0.9, C.cream);
      };
      // Round 2: same red as the tray (C.bacon = its #BD563A), narrower strips
      // and thin fat streaks like the tray's, not a wide cream band.
      if (q === 1) {
        let out = '';
        [[0.22, 0, 0.085, -3], [0.5, 1.4, 0.09, 1], [0.78, 2.7, 0.08, 4]].forEach(([fy, ph, hw, rot], i) => {
          const y0 = H * fy;
          out += `<g transform="rotate(${rot} ${W / 2} ${y0})">` + baconStrip(y0, W * (0.04 + i * 0.015), W * (0.96 - (i % 2) * 0.03), H * hw, ph, i) + '</g>';
        });
        return plateSvg(W, H, out);
      }
      const r = rng(qSeed(61, q));
      // Strips overlap more the more there are (a pile, not a ladder), and
      // cross at wider angles.
      const n = Math.round(3 * q), pitch = H * 0.28 * Math.max(0.55, 0.82 - 0.03 * (n - 3)), spread = 10 + n * 0.8;
      const len = W * 0.92;
      const items = [];
      for (let i = 0; i < n; i++) {
        const L = len * (0.9 + r() * 0.14);
        items.push({ x: (r() - 0.5) * W * 0.16, y: i * pitch + (r() - 0.5) * 3, rot: (r() - 0.5) * spread, i, L, ph: r() * 6.28, hw: H * (0.08 + r() * 0.012) });
      }
      const Lb = fit(items, (it) => rotExt(it.L, it.hw * 2 + H * 0.09, it.rot), 2);
      return plateSvg(Lb.W, Lb.H, Lb.items.map((it) => at(it, baconStrip(0, -it.L / 2, it.L / 2, it.hw, it.ph, it.i))).join(''));
    },
  },

  'deli-turkey': {
    tray: () => traySvg(foldedSlices([[34, 44, -16], [52, 50, 0], [68, 58, 14]], 26, C.tan, C.cream, T)),
    // Quantity (shingle): 3 folded slices per serving; more servings continue
    // the overlap and start a second shingled row.
    quantities: true,
    plate: (W, H, q = 1) => deliPlate(W, H, q, 71, (c, rr) => foldedSlices(c, rr, C.tan, C.cream, P)),
  },

  'deli-ham': {
    tray: () => traySvg(foldedSlices([[34, 44, -16], [52, 50, 0], [68, 58, 14]], 26, HAM_RIM, HAM, T, 0, { innerK: 0.9, wash: HAM_WASH })),
    quantities: true,
    plate: (W, H, q = 1) => deliPlate(W, H, q, 73, (c, rr) => foldedSlices(c, rr, HAM_RIM, HAM, P, 0, { innerK: 0.9, wash: HAM_WASH })),
  },

  'black-beans': {
    tray: () => sourceTray('beans', { '#773650': '#21211A' }),
    // Soft pile (review): beans sunk into the mass, light gestures, a few whole beans with their white eye on top.
    // Quantity-aware: more beans at the same size, a wider heap.
    quantities: true,
    plate: (W, H, q = 1) => pileQ(W, H, q, { rx: 0.43, ry: 0.41, piece: [5.2, 3.3], base: '#3B3B44', dark: '#21211A', light: '#5B5B5D', tones: ['#21211A', '#5B5B5D'], count: 50, gestures: 14, ink: '#8F8F8A', full: 7, pieceFill: '#21211A', shine: C.white, seed: 6 }),
  },

  lentils: {
    tray: () => sourceTray('lentils', { '#ED7D0C': C.brown }),
    // Soft pile (review). Quantity: a wider heap, same-size lentils, more of them.
    quantities: true,
    plate: (W, H, q = 1) => pileQ(W, H, q, { rx: 0.43, ry: 0.41, piece: [3.4, 2.9], base: C.lightBrown, dark: C.brown, light: C.sand, tones: [C.sand, C.lightBrown, C.brown], count: 46, gestures: 16, full: 6, pieceFill: C.sand, shine: '#E2D6CC', seed: 12 }),
  },

  tofu: {
    tray: () => sourceTray('tofu'),
    // Quantity (scatter): 6 cubes per serving, the same size, tumbled into a
    // loose cluster; each cube has its own angle.
    quantities: true,
    plate: (W, H, q = 1) => {
      const s = 8.5;
      const cube = (cx, cy, rot) => {
        const sq = (dy) => roundPoly(rotPts([[cx - s, cy - s + dy], [cx + s, cy - s + dy], [cx + s, cy + s + dy], [cx - s, cy + s + dy]], rot, cx, cy + dy), 2);
        return shape(sq(2.6), C.tan, P) + shape(sq(0), C.cream, P);
      };
      if (q === 1) {
        const r = rng(5);
        let out = '';
        for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
          const cx = W * (0.2 + col * 0.3) + (r() - 0.5) * 3, cy = H * (0.3 + row * 0.42) + (r() - 0.5) * 3, rot = (r() - 0.5) * 30;
          out += cube(cx, cy, rot);
        }
        return plateSvg(W, H, out);
      }
      // Same spacing as q=1 (cubes ~21 mm apart), staggered rows, each cube
      // tumbled to its own angle.
      const n = Math.round(6 * q);
      const L = arrange(n, 17, 17, { cols: Math.ceil(Math.sqrt(n * 1.5)), sx: 1.24, sy: 1.2, jit: 0.14, rot: 22, seed: qSeed(5, q), stagger: 0.5 });
      return plateSvg(L.W, ff(L.H + 2.6), [...L.items].sort((a, b) => a.y - b.y).map((p) => cube(p.x, p.y, p.rot)).join(''));
    },
  },

  hummus: {
    tray: () => sourceTray('hummus'),
    // Quantity (dollop): a wider swirl (area ∝ q^0.9); the spoon groove keeps
    // its spacing (more turns), the oil pool and paprika dots keep their size.
    quantities: true,
    plate: (W0, H0, q = 1) => {
      const k = grow(q, 0.45), W = ff(W0 * k), H = ff(H0 * k);
      const cx = W / 2, cy = H / 2;
      const rMax = 4 + 16 * ((Math.min(W, H) * 0.46 - 6) / (Math.min(W0, H0) * 0.46 - 6));
      const turns = 2.5 * ((rMax - 4) / 16);
      let spiral = '';
      const steps = Math.round(25 * Math.max(1, turns / 2.5));
      for (let i = 0; i <= steps; i++) { const t = i / steps, a = t * Math.PI * 2 * turns, rr = 4 + t * (rMax - 4); spiral += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr * 0.9).toFixed(1)}`; }
      const r = rng(q === 1 ? 2 : qSeed(2, q));
      let dots = '';
      for (let i = 0; i < Math.round(7 * k * k); i++) dots += ellipse(cx + (r() - 0.5) * 30 * k, cy + (r() - 0.5) * 26 * k, 0.9, 0.9, C.red, 0);
      return plateSvg(W, H, shape(blob(cx, cy, W * 0.46, H * 0.45, { n: 11, jitter: 0.07, seed: q === 1 ? 4 : qSeed(4, q) }), C.tan, P) +
        line(spiral, 1.4, C.sand) + shape(blob(cx, cy, 5.5, 4.2, { n: 8, jitter: 0.15, seed: 9 }), C.gold, D) + dots);
    },
  },
};
