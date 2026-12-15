// Batch 4: fruit. tray(): 100-unit upright icon. plate(W, H, q): top-down
// portion for q servings; W×H is ONE serving's footprint in mm, and piece
// sizes come from it, so they stay the same at every q (more servings =
// more pieces, never bigger ones). Drinks have no plate().
import {
  C, INK, TRAY_W as T, PLATE_W as P, DETAIL as D, rng, blob, smooth, roundPoly, rotPts,
  shape, fillOnly, line, ellipse, traySvg, plateSvg, sourceTray, grow, qSeed,
} from './lib.mjs';

// Fruit colors taken from the set's own fruit icons (all in style.json).
const F = {
  banana: '#F1AE30', bananaFlesh: '#FFEEC1', bananaSeed: '#CBA653',
  appleSkin: '#9BAF46', appleFlesh: '#F4ECE4', // green skin, matching the set's apple tray icon (review)
  orange: '#F7953C', orangeDeep: '#ED7D0C', pith: '#FFDE83',
  blue: '#524777', blueLight: '#655C93',
  straw: '#BA2F46', strawLight: '#E14E44', strawFlesh: '#E38374', seed: '#FBD862',
  grape: '#BA2F46', grapeLight: '#E56E6C', grapeDeep: '#7C3D59', // red grapes, not plum (review)
  raspberry: '#B23852',
  mango: '#F4AE3D', mangoDeep: '#F1AE30',
};

// Scatter exactly n items in an ellipse, roughly non-overlapping,
// deterministic. If the spacing can't fit n, it loosens a little at a time
// (pieces start to touch and overlap, as a heaped bowl of fruit does).
function scatter(cx, cy, rx, ry, n, minD, seed) {
  const r = rng(seed), pts = [];
  let d = minD;
  for (let tries = 0; pts.length < n; tries++) {
    if (tries > 3000) { d *= 0.93; tries = 0; }
    const a = r() * Math.PI * 2, k = Math.sqrt(r());
    const p = [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
    if (pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) >= d)) pts.push(p);
  }
  // back-to-front so lower items overlap upper ones
  return pts.sort((a, b) => a[1] - b[1]);
}

// q servings of a loose collection: n1 pieces per serving, same piece size.
// The canvas grows by area ∝ q^0.9 (one layer that starts to heap), keeping
// the q=1 proportions, but never smaller than the n pieces need, so a ½
// serving isn't crammed. One serving keeps its reviewed arrangement (the
// original seed and scatter); other amounts use an even, natural spread
// (best-candidate sampling with a slight pull to the middle: no clumps, no
// holes).
// Returns { Wq, Hq, pts } with pts back-to-front.
const count = (n1, q) => Math.max(1, Math.round(n1 * q));
function collection(W, H, q, n1, margin, minD, seed) {
  const n = count(n1, q);
  if (q === 1) {
    return { Wq: W, Hq: H, pts: scatter(W / 2, H / 2, W / 2 - margin, H / 2 - margin, n, minD, seed) };
  }
  const g = grow(q, 0.45);
  let rx = (W * g) / 2 - margin, ry = (H * g) / 2 - margin;
  const need = (n * minD * minD * 0.62) / Math.PI; // rx·ry the pieces need
  if (rx * ry < need) { const k = Math.sqrt(need / (rx * ry)); rx *= k; ry *= k; }
  const Wq = +(2 * (rx + margin)).toFixed(1), Hq = +(2 * (ry + margin)).toFixed(1);
  const r = rng(qSeed(seed, q)), pts = [];
  for (let i = 0; i < n; i++) {
    let best = null;
    for (let c = 0; c < 10; c++) {
      const a = r() * Math.PI * 2, k = Math.sqrt(r());
      const p = [Wq / 2 + Math.cos(a) * rx * k, Hq / 2 + Math.sin(a) * ry * k];
      const d = pts.length ? Math.min(...pts.map((o) => Math.hypot(o[0] - p[0], o[1] - p[1]))) : Infinity;
      // Farthest-from-the-rest, gently pulled inward: pure farthest-point
      // sampling fills the rim first and leaves a hollow middle.
      const score = d * (1 - 0.4 * k);
      if (!best || score > best.score) best = { p, score };
    }
    pts.push(best.p);
  }
  return { Wq, Hq, pts: pts.sort((a, b) => a[1] - b[1]) };
}
const seedFor = (seed, q) => (q === 1 ? seed : qSeed(seed, q));

// One blueberry seen from above: dark berry with a star-shaped crown.
const blueberry = (x, y, r, w) =>
  ellipse(x, y, r, r * 0.96, F.blue, w) +
  ellipse(x - r * 0.3, y - r * 0.32, r * 0.32, r * 0.22, F.blueLight, 0, -30) +
  line(`M${x - r * 0.28} ${y}L${x + r * 0.28} ${y}M${x} ${y - r * 0.28}L${x} ${y + r * 0.28}`, w * 0.7);

// Halved strawberry, cut side up: heart shape, pale core, seeds on the rim.
// wide/long vary the shape (wider and blunter vs. longer and more conical).
function strawHalf(x, y, s, rot, w, wide = 1, long = 1, nSeeds = 6) {
  const pts = [[0, -0.95], [0.55 * wide, -0.85], [0.95 * wide, -0.35], [0.62 * wide, 0.38 * long], [0, 1 * long], [-0.62 * wide, 0.38 * long], [-0.95 * wide, -0.35], [-0.55 * wide, -0.85]]
    .map(([a, b]) => [x + a * s, y + b * s]);
  const inner = pts.map(([a, b]) => [x + (a - x) * 0.62, y + (b - y) * 0.62 + s * 0.05]);
  let seeds = '';
  for (let i = 0; i < nSeeds; i++) {
    const t = (i + 0.5) / nSeeds, a = Math.PI * (0.15 + t * 0.7);
    seeds += ellipse(x - Math.cos(a) * s * 0.8 * wide, y + Math.sin(a) * s * 0.55 * long - s * 0.12, s * 0.06, s * 0.09, F.seed, 0);
  }
  return `<g transform="rotate(${rot} ${x} ${y})">${shape(smooth(pts), F.straw, w)}${fillOnly(smooth(inner), F.strawFlesh)}${line(`M${x} ${y - s * 0.55}Q${x + s * 0.05} ${y} ${x} ${y + s * 0.55 * long}`, w * 0.7, F.appleFlesh)}${seeds}</g>`;
}

// Whole hulled strawberry lying on its side, skin up: cone with seeds all
// over and the pale flat cut where the hull was.
function strawWhole(x, y, s, rot, w, wide = 1, long = 1, seed = 1) {
  const pts = [[0, -0.9], [0.6 * wide, -0.8], [0.9 * wide, -0.3], [0.55 * wide, 0.45 * long], [0, 1.05 * long], [-0.55 * wide, 0.45 * long], [-0.9 * wide, -0.3], [-0.6 * wide, -0.8]]
    .map(([a, b]) => [x + a * s, y + b * s]);
  const r = rng(seed);
  let seeds = '';
  for (let i = 0; i < 9; i++) {
    const u = r() * 2 - 1, v = -0.55 + r() * 1.3;
    seeds += ellipse(x + u * s * 0.55 * wide * (1 - Math.max(0, v) * 0.5), y + v * s * long, s * 0.05, s * 0.08, F.seed, 0);
  }
  const cut = ellipse(x, y - s * 0.78, s * 0.5 * wide, s * 0.16, F.strawFlesh, w * 0.7);
  return `<g transform="rotate(${rot} ${x} ${y})">${shape(smooth(pts), F.straw, w)}${ellipse(x - s * 0.3 * wide, y - s * 0.25, s * 0.18, s * 0.3, F.strawLight, 0, 15)}${seeds}${cut}</g>`;
}

// A grape from above: oval with a highlight.
const grape = (x, y, r, rot, w, deep) =>
  ellipse(x, y, r * 1.12, r * 0.92, deep ? F.grapeDeep : F.grape, w, rot) + ellipse(x - r * 0.35, y - r * 0.3, r * 0.35, r * 0.2, F.grapeLight, 0, rot - 20);

// Raspberry from above: a cluster of drupelets.
function raspberry(x, y, r, w) {
  let d = ellipse(x, y, r, r, F.raspberry, w);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    d += ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.28, r * 0.28, F.strawLight, w * 0.5);
  }
  return d + ellipse(x, y, r * 0.22, r * 0.22, INK, 0);
}

export const BATCH_4 = {
  banana: {
    tray: () => sourceTray('banana'),
    // Peeled, sliced into medallions (user, 2026-12-14): round coins, pale
    // flesh, a ring of seeds in the middle. 18 per banana, the footprint's
    // basis (user, 2026-12-15: the drawing must show a whole banana's worth);
    // ½ = 9 (half the medallions, not smaller ones). Coins overlap a little.
    quantities: true,
    plate: (W, H, q = 1) => {
      const r = Math.min(W, H) * 0.2;
      // collection() counts in sixes: 3q sixes = 18q coins
      const { Wq, Hq, pts: cs } = collection(W, H, q * 3, 6, r * 1.05, r * 1.12, 41);
      // One coin drawn three ways (seed ring turned differently) in <defs>,
      // placed with <use>: a whole banana is 18 coins, 4 are 72.
      const coin = (turn) => {
        let seeds = '';
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + turn; seeds += ellipse(+(Math.cos(a) * r * 0.22).toFixed(1), +(Math.sin(a) * r * 0.22).toFixed(1), r * 0.07, r * 0.11, F.bananaSeed, 0, Math.round((a * 180) / Math.PI + 90)); }
        return ellipse(0, 0, r, r * 0.94, C.paleYellow, P) + ellipse(0, 0, r * 0.78, r * 0.72, F.bananaFlesh, 0) + seeds;
      };
      const defs = `<defs>${[0, 1, 2].map((v) => `<g id="bc${v}">${coin(v * 0.4)}</g>`).join('')}</defs>`;
      return plateSvg(Wq, Hq, defs + cs.map(([x, y], i) => `<use href="#bc${i % 3}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"/>`).join(''));
    },
  },

  apple: {
    tray: () => sourceTray('apple'),
    // Cored, sliced wedges fanned out, cut face up: a thin green skin edge
    // (matching the tray apple, review) and cream flesh. The skin side faces
    // right so each wedge overlaps the previous one's skin, not its flesh.
    // 8 wedges per apple, the footprint's basis (user, 2026-12-15: drawing
    // must match "1 medium"): one serving is a fan; more servings are a
    // loose spread of wedges at varied angles.
    quantities: true,
    plate: (W, H, q = 1) => {
      const n = count(8, q);
      const step = (W * 0.62) / 7, L = H * 0.42, Wd = W * 0.15;
      const wedge = (cx, cy, rot) => {
        // straight-ish cut (core) edge on the left, curved skin edge on the right
        const d = `M${cx} ${cy - L}Q${cx + Wd * 2.2} ${cy} ${cx} ${cy + L}Q${cx - Wd * 0.7} ${cy} ${cx} ${cy - L}Z`;
        const inner = `M${cx + 0.3} ${cy - L * 0.9}Q${cx + Wd * 1.85} ${cy} ${cx + 0.3} ${cy + L * 0.9}Q${cx - Wd * 0.62} ${cy} ${cx + 0.3} ${cy - L * 0.9}Z`;
        const core = `M${cx - Wd * 0.12} ${cy - L * 0.3}Q${cx + Wd * 0.35} ${cy} ${cx - Wd * 0.12} ${cy + L * 0.3}`;
        return `<g transform="rotate(${rot.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})">${shape(d, F.appleSkin, P)}${fillOnly(inner, F.appleFlesh)}${line(core, D, C.tan)}${ellipse(cx + Wd * 0.05, cy - L * 0.08, 1.3, 2.4, C.darkBrown, 0)}</g>`;
      };
      if (q === 1) {
        let out = '';
        for (let i = 0; i < n; i++) out += wedge(W * 0.14 + i * step, H * (0.5 + (i % 2 ? 0.04 : -0.04)), 24 - i * 7);
        return plateSvg(W, H, out);
      }
      // More apple: a loose spread of wedges, each at its own angle, the way
      // slices fall when a few apples are cut onto a plate.
      const r = rng(seedFor(9, q));
      const { Wq, Hq, pts } = collection(W, H, q * 2, 4, L * 0.95, Wd * 1.9, 9);
      return plateSvg(Wq, Hq, pts.map(([x, y]) => wedge(x, y, (r() - 0.5) * 150)).join(''));
    },
  },

  orange: {
    tray: () => sourceTray('orange'),
    // Peeled segments (user, 2026-12-14), each a cross-cut of a sphere:
    // a softly domed outer edge and a nearly straight inner edge (review:
    // the old ones were too boomerang-shaped). 10 segments per orange, the
    // footprint's basis (user, 2026-12-15: drawing must match the label's
    // "1 medium"); more servings scatter more segments, each its own way.
    quantities: true,
    plate: (W, H, q = 1) => {
      const L = W * 0.17, h = L * 0.95;
      const segment = (x0, y0, rot, i) => {
        const k = 0.92 + (i % 3) * 0.06, l = +(L * k).toFixed(1), t = +(h * k).toFixed(1);
        const x = +x0.toFixed(1), y = +y0.toFixed(1);
        // outer dome, then a gently sagging inner edge
        const d = `M${x - l} ${y}C${x - l * 0.85} ${y - t * 1.3} ${x + l * 0.85} ${y - t * 1.3} ${x + l} ${y}C${x + l * 0.5} ${y + t * 0.18} ${x - l * 0.5} ${y + t * 0.18} ${x - l} ${y}Z`;
        const pith = `M${x - l * 0.78} ${y - t * 0.12}C${x - l * 0.66} ${y - t * 1.05} ${x + l * 0.66} ${y - t * 1.05} ${x + l * 0.78} ${y - t * 0.12}`;
        const veins = [-0.45, 0, 0.45].map((u) => `M${x + l * u} ${y - t * 0.05}L${x + l * u * 1.15} ${y - t * (0.62 - Math.abs(u) * 0.3)}`).join('');
        const rd = (str) => str.replace(/-?\d+\.\d{2,}/g, (m) => String(+(+m).toFixed(1)));
        return `<g transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${(y - t * 0.4).toFixed(1)})">${shape(rd(d), F.orange, P)}${line(rd(pith), D, F.pith)}${line(rd(veins), D * 0.8, F.orangeDeep)}</g>`;
      };
      // collection() counts in sixes: q·10/6 sixes = 10q segments
      const { Wq, Hq, pts: cs } = collection(W, H, (q * 10) / 6, 6, L * 1.05, L * 1.45, 16);
      const r = rng(seedFor(17, q));
      return plateSvg(Wq, Hq, cs.map(([x, y], i) => segment(x, y + h * 0.45, (r() - 0.5) * 80 + (r() < 0.3 ? 180 : 0), i)).join(''));
    },
  },

  blueberries: {
    tray: () => sourceTray('blueberry'),
    // Loose, no leaves. 20 per serving; more servings, more berries.
    quantities: true,
    plate: (W, H, q = 1) => {
      const r = Math.min(W, H) * 0.095;
      const { Wq, Hq, pts: cs } = collection(W, H, q, 20, r * 1.2, r * 1.7, 7);
      return plateSvg(Wq, Hq, cs.map(([x, y]) => blueberry(x, y, r, P)).join(''));
    },
  },

  strawberries: {
    tray: () => sourceTray('strawberry'),
    // Hulled; mostly halved cut side up, a couple left whole, sizes and
    // shapes varied so they don't look stamped (review). 7 pieces per
    // serving; ½ = 4 (user, 2026-12-15: by count, not smaller ones).
    quantities: true,
    plate: (W, H, q = 1) => {
      const s = Math.min(W, H) * 0.19;
      const { Wq, Hq, pts: cs } = collection(W, H, q, 7, s * 1.05, s * 1.35, 31);
      const r = rng(seedFor(32, q));
      return plateSvg(Wq, Hq, cs.map(([x, y], i) => {
        const k = 0.8 + r() * 0.35, wide = 0.85 + r() * 0.3, long = 0.9 + r() * 0.3, rot = r() * 120 - 60;
        return i % 3 === 1
          ? strawWhole(x, y, s * k, rot, P, wide, long, 40 + i)
          : strawHalf(x, y, s * k, rot, P, wide, long, 4 + Math.floor(r() * 4));
      }).join(''));
    },
  },

  grapes: {
    // Red-grape crimson instead of the set's plum (review).
    tray: () => sourceTray('grapes', { '#893764': F.grape }),
    // Off the stem, loose. 14 per serving.
    quantities: true,
    plate: (W, H, q = 1) => {
      const r = Math.min(W, H) * 0.11;
      const { Wq, Hq, pts: cs } = collection(W, H, q, 14, r * 1.3, r * 1.75, 23);
      const rr = rng(seedFor(24, q));
      // A few deeper-toned grapes, as in a real bunch.
      return plateSvg(Wq, Hq, cs.map(([x, y], i) => (q === 1
        ? grape(x, y, r * (0.92 + ((i * 7) % 5) * 0.04), (i * 37) % 180, P, i % 4 === 1)
        : grape(x, y, r * (0.92 + rr() * 0.16), rr() * 180, P, rr() < 0.25))).join(''));
    },
  },

  'mixed-berries': {
    // New tray icon: a small heap of blueberries, a strawberry and a raspberry.
    tray: () => traySvg(
      ellipse(50, 74, 40, 10, C.gray, T) +
      blueberry(30, 62, 9, T) + raspberry(68, 60, 11, T) +
      shape('M40 34C46 28 58 28 62 36C66 44 58 60 50 66C42 60 34 44 40 34Z', F.straw, T) +
      [[45, 42], [53, 41], [49, 50], [44, 54], [55, 52]].map(([x, y]) => ellipse(x, y, 1.4, 2, F.seed, 0)).join('') +
      shape('M42 34Q46 26 50 33Q54 26 59 34Q52 37 42 34Z', C.olive, T * 0.8) +
      blueberry(42, 70, 8.5, T) + blueberry(58, 72, 8, T),
    ),
    // Hulled, loose mix: blueberries, raspberries and strawberry halves.
    // 9 pieces per serving, a third of each.
    quantities: true,
    plate: (W, H, q = 1) => {
      const s = Math.min(W, H) * 0.2;
      const { Wq, Hq, pts: cs } = collection(W, H, q, 9, s * 0.9, s * 1.0, 31);
      const r = rng(seedFor(33, q));
      // Kinds shuffled per amount so the mix doesn't fall into a pattern.
      const kinds = cs.map((_, i) => i % 3).map((k) => ({ k, o: r() })).sort((a, b) => a.o - b.o).map((x) => x.k);
      return plateSvg(Wq, Hq, cs.map(([x, y], i) => {
        const kind = q === 1 ? i % 3 : kinds[i];
        return kind === 0 ? strawHalf(x, y, s * 0.95, q === 1 ? (i * 53) % 60 - 30 : r() * 80 - 40, P)
          : kind === 1 ? blueberry(x, y, s * 0.6, P) : raspberry(x, y, s * 0.65, P);
      }).join(''));
    },
  },

  mango: {
    tray: () => sourceTray('mango'),
    // Peeled cubes, no pit: rounded squares with a lit top face. 7 cubes per
    // serving, each at its own angle.
    quantities: true,
    plate: (W, H, q = 1) => {
      const s = Math.min(W, H) * 0.25;
      const { Wq, Hq, pts: cs } = collection(W, H, q, 7, s * 0.7, s * 0.9, 13);
      const r = rng(seedFor(14, q));
      return plateSvg(Wq, Hq, cs.map(([x, y], i) => {
        const rot = q === 1 ? (i * 29) % 50 - 25 : r() * 90 - 45;
        const pts = rotPts([[x - s / 2, y - s / 2], [x + s / 2, y - s / 2], [x + s / 2, y + s / 2], [x - s / 2, y + s / 2]], rot, x, y);
        const top = rotPts([[x - s * 0.42, y - s * 0.42], [x + s * 0.3, y - s * 0.42], [x + s * 0.3, y + s * 0.28], [x - s * 0.42, y + s * 0.28]], rot, x, y);
        return shape(roundPoly(pts, s * 0.18), F.mangoDeep, P) + fillOnly(roundPoly(top, s * 0.14), C.gold);
      }).join(''));
    },
  },

  'orange-juice': {
    tray: () => sourceTray('juice'),
  },
};
