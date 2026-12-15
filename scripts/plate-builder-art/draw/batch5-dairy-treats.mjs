// Batch 5: dairy and treats. tray(): 100-unit upright icon. plate(W, H, q):
// top-down portion for q servings; W×H is ONE serving's footprint in mm, and
// the returned viewBox is the real size of q servings (quantity rules:
// docs/plate-builder-portion-scaling.md §3b — same piece sizes and outline at
// every q, more pieces, fresh arrangement per q). Drinks (milk, cola) have no
// plate(): they sit in the drinks caddy beside the plate.
import {
  C, INK, TRAY_W as T, PLATE_W as P, DETAIL as D, rng, blob, smooth, roundPoly, rotPts,
  shape, fillOnly, line, ellipse, traySvg, plateSvg, sourceTray, pile, sourcePlate,
  grow, qSeed, scatterPoints,
} from './lib.mjs';
import { compactTones } from './batch2-grains.mjs';

// Extra palette entries used here (all in style.json).
const K = {
  lilac: '#BC9CBB', cheddar: '#F7953C', cheddarDark: '#BF691B', american: '#F1AE30',
  americanDark: '#E2982D', choc: '#4D3332', cola: '#5E4B43', strawberry: '#BF3C43',
  blueberry: '#524777', oat: '#CBA653', oatDark: '#7F5132', crust: '#E8A042', crustDark: '#BF691B',
  red: '#BA2F46', green: '#9BAF46', cream: '#F4ECE4',
};

// ---- shared pieces

const r1 = (v) => +v.toFixed(1);

// Bounding box of pieces placed around an arbitrary origin; fitted() turns
// it into a canvas with a small margin, so the viewBox is the real size.
function bbox() {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  b.add = (x, y, rx, ry = rx) => {
    b.x0 = Math.min(b.x0, x - rx); b.x1 = Math.max(b.x1, x + rx);
    b.y0 = Math.min(b.y0, y - ry); b.y1 = Math.max(b.y1, y + ry);
  };
  return b;
}
function fitted(body, b, m = 2) {
  const W = r1(b.x1 - b.x0 + 2 * m), H = r1(b.y1 - b.y0 + 2 * m);
  return plateSvg(W, H, `<g transform="translate(${r1(m - b.x0)} ${r1(m - b.y0)})">${body}</g>`);
}

// Deterministic shuffle (colour orders, layouts) for quantity q.
function shuffled(arr, seed) {
  const r = rng(seed), a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// A bowl seen from above (camera tilted slightly toward the viewer):
// rim ring plus an inner well. Returns { svg, inner: [cx, cy, rx, ry] }.
// `one` = [W, H] of the one-serving bowl: a bigger bowl keeps that bowl's
// rim width in mm (the rim is part of the vessel, it doesn't thicken).
function bowlTop(W, H, rimFill, one = [W, H]) {
  const cx = W / 2, cy = H / 2, rx = W / 2 - 1.5, ry = H / 2 - 1.5;
  const rimX = (one[0] / 2 - 1.5) * 0.16, rimY = (one[1] / 2 - 1.5) * 0.18;
  const inner = [cx, cy - ry * 0.03, rx - rimX, ry - rimY];
  return {
    svg: ellipse(cx, cy, rx, ry, rimFill, P) + ellipse(...inner, C.white, D),
    inner,
  };
}

// Lumpy scoop of curds inside a region.
function curdPile(cx, cy, rx, ry, seed, count, fills, w) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, k = Math.sqrt(r()) * 0.74;
    const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
    const s = 0.17 + r() * 0.08;
    out += shape(blob(x, y, rx * s, ry * s, { n: 7, jitter: 0.22, seed: seed * 17 + i }), fills[i % fills.length], w);
  }
  return out;
}

// One gummy bear seen from above, centred at (x, y), height h.
function bear(x, y, h, fill, rot, w) {
  const u = h / 10;
  const body = [
    ellipse(x - 2.6 * u, y + 1.2 * u, 1.3 * u, 1.1 * u, fill, w), // arms
    ellipse(x + 2.6 * u, y + 1.2 * u, 1.3 * u, 1.1 * u, fill, w),
    ellipse(x - 1.7 * u, y + 4.2 * u, 1.4 * u, 1.2 * u, fill, w), // feet
    ellipse(x + 1.7 * u, y + 4.2 * u, 1.4 * u, 1.2 * u, fill, w),
    ellipse(x - 1.7 * u, y - 4.3 * u, 1.1 * u, 1.1 * u, fill, w), // ears
    ellipse(x + 1.7 * u, y - 4.3 * u, 1.1 * u, 1.1 * u, fill, w),
    ellipse(x, y + 1.8 * u, 2.8 * u, 3.1 * u, fill, w), // belly
    ellipse(x, y - 2.6 * u, 2.4 * u, 2.1 * u, fill, w), // head
    ellipse(x - 0.8 * u, y + 1.2 * u, 0.7 * u, 1.3 * u, C.white, 0, -20), // shine
  ].join('');
  return `<g transform="rotate(${rot} ${x} ${y})" opacity="1">${body}</g>`;
}

// Triangle samosa from above: crimped pastry with a fold ridge.
function samosaTop(cx, cy, s, rot, w, seed = 7) {
  const pts = rotPts([[cx - s, cy + s * 0.62], [cx + s, cy + s * 0.62], [cx, cy - s * 0.9]], rot, cx, cy);
  const body = shape(roundPoly(pts, s * 0.22), K.crust, w);
  const [a, b, c] = pts;
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const ridge = line(`M${c[0].toFixed(1)} ${c[1].toFixed(1)}Q${((c[0] + mid[0]) / 2 + s * 0.08).toFixed(1)} ${((c[1] + mid[1]) / 2).toFixed(1)} ${mid[0].toFixed(1)} ${(mid[1] - s * 0.08).toFixed(1)}`, D);
  // Blistered spots on the pastry.
  const r = rng(seed);
  let spots = '';
  for (let i = 0; i < 9; i++) {
    const u = r(), v = r() * (1 - u);
    const x = a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, y = a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v;
    spots += ellipse(x * 0.85 + cx * 0.15, y * 0.85 + cy * 0.15, s * 0.05, s * 0.035, K.crustDark, 0, r() * 180);
  }
  return body + spots + ridge;
}

// Even granola texture (review round 2): rolled-oat flakes packed on a
// jittered grid, so the density is uniform with no bare patches or lone
// specks. Light-tan flakes over a toasted-brown base read as gaps between
// clusters; a few flakes get a partial ink edge. Clip it to the bar.
function oats(x0, y0, w, h, seed, _count, rx, ry, ink) {
  const r = rng(seed);
  const tones = [C.tan, C.sand, C.lightBrown, C.sand, C.roast];
  const stepX = rx * 1.7, stepY = ry * 1.7;
  let out = '', i = 0;
  for (let y = y0; y < y0 + h + stepY; y += stepY) {
    for (let x = x0 + ((Math.round((y - y0) / stepY) % 2) * stepX) / 2; x < x0 + w + stepX; x += stepX, i++) {
      const px = x + (r() - 0.5) * stepX * 0.5, py = y + (r() - 0.5) * stepY * 0.5, rot = r() * 180;
      out += ellipse(px, py, rx * (0.85 + r() * 0.3), ry * (0.85 + r() * 0.3), tones[i % tones.length], 0, rot);
      if (i % 9 === 0) out += line(`M${(px - rx).toFixed(1)} ${py.toFixed(1)}q${rx.toFixed(1)} ${(-ry * 1.2).toFixed(1)} ${(rx * 2).toFixed(1)} 0`, ink * 0.5);
    }
  }
  return out;
}

export const BATCH_5 = {
  'greek-yogurt': {
    tray: () => sourceTray('greek-yogurt'),
    // Container: the bowl's diameter grows as q^⅓; the rim stroke stays.
    quantities: true,
    plate: (W0, H0, q = 1) => {
      const k = grow(q, 1 / 3), W = r1(W0 * k), H = r1(H0 * k);
      const b = bowlTop(W, H, K.lilac, [W0, H0]);
      const [cx, cy, rx, ry] = b.inner;
      const swirl = line(`M${cx - rx * 0.5} ${cy + ry * 0.1}Q${cx - rx * 0.4} ${cy - ry * 0.55} ${cx + rx * 0.15} ${cy - ry * 0.4}Q${cx + rx * 0.55} ${cy - ry * 0.15} ${cx + rx * 0.3} ${cy + ry * 0.3}Q${cx} ${cy + ry * 0.5} ${cx - rx * 0.1} ${cy + ry * 0.05}`, D);
      return plateSvg(W, H, b.svg + swirl + line(`M${cx + rx * 0.35} ${cy - ry * 0.75}q${rx * 0.3} ${ry * 0.15} ${rx * 0.4} ${ry * 0.5}`, D));
    },
  },

  'fruit-yogurt': {
    tray: () => sourceTray('granola-and-yogurt'),
    // Container: a bigger bowl (diameter ∝ q^⅓); the fruit on top stays the
    // same size and its count follows the bowl's area.
    quantities: true,
    plate: (W0, H0, q = 1) => {
      const k = grow(q, 1 / 3), W = r1(W0 * k), H = r1(H0 * k);
      const b = bowlTop(W, H, C.gray, [W0, H0]);
      const [cx, cy, rx, ry] = b.inner;
      let out = b.svg + ellipse(cx, cy, rx, ry, C.pink, D);
      out += line(`M${r1(cx - rx * 0.55)} ${r1(cy)}Q${r1(cx - rx * 0.3)} ${r1(cy - ry * 0.5)} ${r1(cx + rx * 0.2)} ${r1(cy - ry * 0.45)}`, D, C.white);
      // Fruit on top: halved strawberries and blueberries, 3 + 4 per serving.
      const nS = Math.round(3 * k * k), nB = Math.round(4 * k * k);
      const pts = scatterPoints(nS + nB, cx, cy, rx * 0.62, ry * 0.62, qSeed(11, q), 11);
      pts.slice(nS).forEach(({ x, y }) => {
        out += ellipse(r1(x), r1(y), 4.8, 4.8, K.blueberry, D) + ellipse(r1(x - 1.4), r1(y - 1.4), 1.1, 1.1, C.gray, 0);
      });
      pts.slice(0, nS).forEach(({ x: x0, y: y0, rot }) => {
        const x = r1(x0), y = r1(y0);
        out += `<g transform="rotate(${Math.round(rot)} ${x} ${y})">${shape(`M${x} ${r1(y + 9)}C${r1(x - 10)} ${r1(y + 2)} ${r1(x - 8)} ${r1(y - 9)} ${x} ${r1(y - 7)}C${r1(x + 8)} ${r1(y - 9)} ${r1(x + 10)} ${r1(y + 2)} ${x} ${r1(y + 9)}Z`, K.strawberry, D)}${ellipse(x, r1(y - 1), 3.2, 4.2, C.salmonLight, 0)}</g>`;
      });
      return plateSvg(W, H, out);
    },
  },

  milk: { tray: () => sourceTray('glass-of-milk') },

  cheddar: {
    tray: () => sourceTray('semi-hard-cheese', { '#FBCE1D': K.cheddar, '#F4AE3D': K.cheddarDark }),
    // Shingle: 2 thin square slices per serving, overlapped and a little
    // turned, continuing the row; past 4 slices a second staggered row.
    quantities: true,
    plate: (W, H, q = 1) => {
      const s = Math.min(W, H) * 0.42; // slice half-side, mm (fixed)
      const sq = (cx, cy, rot) => roundPoly(rotPts([[cx - s, cy - s], [cx + s, cy - s], [cx + s, cy + s], [cx - s, cy + s]], rot, cx, cy), 2);
      const n = Math.round(2 * q), perRow = 4;
      const r = rng(qSeed(13, q));
      const b = bbox();
      let out = '', top = null;
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / perRow), col = i % perRow;
        const cx = col * 13 + row * 8 + (r() - 0.5) * 3, cy = row * s * 1.7 + col * 1.5 + (r() - 0.5) * 3;
        const rot = (i % 2 ? 8 : -10) + (r() - 0.5) * 10;
        out += shape(sq(cx, cy, rot), i % 2 ? K.cheddar : K.cheddarDark, P);
        b.add(cx, cy, s * 1.42);
        top = [cx, cy];
      }
      out += line(`M${r1(top[0] - s * 0.6)} ${r1(top[1] - s * 0.55)}l${r1(s * 0.5)} ${r1(-s * 0.08)}`, D, C.paleYellow);
      return fitted(out, b, 0.5);
    },
  },

  'string-cheese': {
    tray: () => {
      // In its wrapper (user review): a crimped plastic sleeve with a printed
      // band, torn open at one end with the stick poking out. Drawn level,
      // then turned to the diagonal.
      let out = '';
      out += shape(roundPoly([[22, 42.5], [92, 42.5], [92, 57.5], [22, 57.5]], 7), C.cream, T); // stick, pokes out right
      out += line('M70 47L88 47', 1.4, C.tan) + line('M74 53L86 53', 1.4, C.tan);
      // sleeve: crimped left end, open right end
      const sleeve = 'M8 38L72 38L72 62L8 62L11 58L8 54L11 50L8 46L11 42Z';
      out += shape(sleeve, C.white, T);
      out += fillOnly('M14 41L70 41L70 59L14 59Z', C.cream, ' opacity="0.55"'); // stick seen through the plastic
      out += shape('M30 38L52 38L52 62L30 62Z', K.red, T); // printed band
      out += line('M35 45L47 45M35 50L47 50M35 55L44 55', 1.6, C.white);
      // torn flaps peeled back at the open end
      out += shape('M72 38C78 34 82 28 80 22C76 26 72 30 66 38Z', C.white, T);
      out += shape('M72 62C78 66 82 72 79 78C75 74 71 70 66 62Z', C.white, T);
      out += line('M16 44L26 44', 1.6, C.gray);
      return traySvg(`<g transform="rotate(-40 50 50)">${out}</g>`);
    },
    // Bundle: one stick per serving, lying side by side at slightly
    // different angles and offsets, as sticks really settle.
    quantities: true,
    plate: (W, H, q = 1) => {
      const r = H / 2 - 1.5, L = W - 4; // stick radius and length, mm (fixed)
      const stick = (cx, cy, rot) => {
        const x0 = cx - L / 2;
        let g = shape(roundPoly([[x0, cy - r], [x0 + L, cy - r], [x0 + L, cy + r], [x0, cy + r]], r * 0.95), K.cream, P);
        for (let i = 0; i < 4; i++) g += line(`M${r1(x0 + 10 + i * 32)} ${r1(cy - r * 0.45)}L${r1(x0 + 38 + i * 32)} ${r1(cy - r * 0.45)}`, D, C.tan);
        g += line(`M${r1(x0 + 18)} ${r1(cy + r * 0.35)}L${r1(x0 + L - 22)} ${r1(cy + r * 0.35)}`, D, C.tan);
        return rot ? `<g transform="rotate(${rot} ${r1(cx)} ${r1(cy)})">${g}</g>` : g;
      };
      const n = Math.ceil(q), rr = rng(qSeed(17, q));
      const b = bbox();
      let out = '';
      for (let i = 0; i < n; i++) {
        const cx = n === 1 ? 0 : (rr() - 0.5) * 12, cy = i * (2 * r + 2.5);
        const rot = n === 1 ? 0 : r1((rr() - 0.5) * 7);
        out += stick(cx, cy, rot);
        const a = Math.abs(rot) * Math.PI / 180;
        b.add(cx, cy, L / 2 * Math.cos(a) + r * Math.sin(a), r * Math.cos(a) + L / 2 * Math.sin(a));
      }
      return fitted(out, b, 1);
    },
  },
  'cottage-cheese': {
    // Built on the set's greek-yogurt tray icon (same bowl, same 3/4 view),
    // with a lumpy mound of curds instead of the smooth swirl (review).
    tray: () => {
      const r = rng(12);
      // mound silhouette: an arch of curd-sized scallops above the rim
      const n = 9, pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = Math.PI * (1 - t);
        pts.push([50 + Math.cos(a) * 33, 58 - Math.sin(a) * (24 + (r() - 0.5) * 4)]);
      }
      let mound = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const ch = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        mound += `A${(ch * 0.6).toFixed(1)} ${(ch * 0.6).toFixed(1)} 0 0 1 ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
      }
      mound += 'Z';
      let curds = `<defs><clipPath id="cc"><path d="${mound}"/></clipPath></defs><g clip-path="url(#cc)">`;
      curds += ellipse(44, 46, 20, 10, C.white, 0, -10);
      for (let i = 0; i < 26; i++) {
        const x = 20 + r() * 60, y = 34 + r() * 24;
        curds += ellipse(x, y, 4 + r() * 2.5, 3 + r() * 1.8, i % 3 ? K.cream : C.paleCream, 0, r() * 180);
      }
      for (let i = 0; i < 9; i++) {
        const x = 24 + r() * 52, y = 38 + r() * 17, rr = 3.5 + r() * 2;
        curds += line(`M${(x - rr).toFixed(1)} ${(y + 1).toFixed(1)}A${rr.toFixed(1)} ${(rr * 0.8).toFixed(1)} 0 0 1 ${(x + rr * 0.6).toFixed(1)} ${(y - rr * 0.7).toFixed(1)}`, 1.4);
      }
      curds += '</g>';
      const bowl = 'M14 58H86C86 76 70 90 50 90C30 90 14 76 14 58Z';
      return traySvg(compactTones(shape(mound, C.white, T) + curds) + shape(mound, 'none', T) + shape(bowl, K.lilac, T) + line('M24 66Q28 80 42 85', 1.6, C.white));
    },
    // Soft pile of big curds (user review): the mass carries the texture.
    // No whole curds on top (review round 2).
    // Mound (as pileQ): the heap spreads (area ∝ q^0.8), curds stay the same
    // size and their count follows the area.
    quantities: true,
    plate: (W0, H0, q = 1) => {
      const k = grow(q, 0.4), W = r1(W0 * k), H = r1(H0 * k), a = k * k;
      return plateSvg(W, H, compactTones(pile(W / 2, H / 2, { rx: W * 0.42, ry: H * 0.41, piece: [5, 4.2], base: C.cream, dark: C.tan, light: C.white,
        tones: [C.white, K.cream, C.paleCream], count: Math.round(50 * a), gestures: Math.round(6 * a), full: 0, seed: qSeed(8, q), pieceFill: C.paleCream })));
    },
  },
  'ice-cream': {
    tray: () => sourceTray('ice-cream'),
    // One scoop per serving, all the same size, pressed together in one bowl
    // that's just big enough for them (the bowl grows, the scoops don't).
    quantities: true,
    plate: (W0, H0, q = 1) => {
      const n = Math.round(q);
      const inner1 = (W0 / 2 - 1.5) * 0.84; // one serving's inner bowl radius
      const sr = inner1 * 0.8; // scoop radius, mm (fixed)
      const LAYOUT = [[[0, 0]], [[-0.66, 0.06], [0.66, -0.06]], [[-0.68, 0.38], [0.68, 0.38], [0, -0.7]], [[-0.66, -0.62], [0.66, -0.55], [-0.62, 0.64], [0.7, 0.66]]][n - 1];
      const r = rng(qSeed(4, q));
      const cs = LAYOUT.map(([x, y]) => [x * sr + (r() - 0.5) * 3, y * sr + (r() - 0.5) * 3]);
      const reach = Math.max(...cs.map(([x, y]) => Math.hypot(x, y)));
      const rim = (W0 / 2 - 1.5) * 0.16;
      const innerR = n === 1 ? inner1 : reach + sr * 1.22;
      const W = r1(2 * (innerR + rim + 1.5)), H = W;
      const b = bowlTop(W, H, '#5B5B5D', [W0, H0]);
      const [cx, cy, irx, iry] = b.inner;
      let melt = '', scoops = '';
      cs.forEach(([x, y], i) => {
        const X = cx + x, Y = cy + y;
        melt += shape(blob(X + sr * 0.12, Y + sr * 0.18, sr * 1.18, sr * 1.08, { n: 9, jitter: 0.12, seed: 9 + i * 5 + n }), C.paleYellow, D);
      });
      [...cs].sort((a, c) => a[1] - c[1]).forEach(([x, y], i) => {
        const X = cx + x, Y = cy + y;
        scoops += shape(blob(X, Y, sr, sr * 0.97, { n: 11, jitter: 0.1, seed: 4 + i * 3 + n * 11 }), C.paleCream, P);
        scoops += line(`M${r1(X - sr * 0.56)} ${r1(Y - sr * 0.25)}q${r1(sr * 0.19)} ${r1(-sr * 0.44)} ${r1(sr * 0.62)} ${r1(-sr * 0.5)}`, D);
        scoops += line(`M${r1(X - sr * 0.12)} ${r1(Y + sr * 0.44)}q${r1(sr * 0.37)} ${r1(sr * 0.06)} ${r1(sr * 0.56)} ${r1(-sr * 0.25)}`, D);
      });
      // The melt pools inside the bowl.
      const clip = `<defs><clipPath id="icw"><ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(irx)}" ry="${r1(iry)}"/></clipPath></defs>`;
      return plateSvg(W, H, b.svg + clip + `<g clip-path="url(#icw)">${melt}</g>` + scoops);
    },
  },

  'american-cheese': {
    tray: () => {
      const slice = roundPoly(rotPts([[22, 22], [78, 22], [78, 78], [22, 78]], 8, 50, 50), 3);
      const curl = `M70 76C78 70 84 64 82 56C76 62 70 66 62 70Z`;
      return traySvg(shape(slice, K.american, T) + shape(curl, K.americanDark, T) + line('M30 34L46 32', 1.6, C.paleYellow));
    },
    // Stack: one slice per serving, piled with offset edges and a different
    // turn each, so the lower slices' edges peek out; the top slice is whole.
    quantities: true,
    plate: (W, H, q = 1) => {
      const s = W / 2 - 4; // slice half-side, mm (fixed)
      const n = Math.round(q), r = rng(qSeed(19, q));
      const b = bbox();
      let out = '', cx = 0, cy = 0, rot = 6;
      for (let i = 0; i < n; i++) {
        if (i > 0) { cx += 3 + r() * 3; cy += 2 + r() * 3; rot = 6 + (r() - 0.5) * 30; }
        const slice = roundPoly(rotPts([[cx - s, cy - s], [cx + s, cy - s], [cx + s, cy + s], [cx - s, cy + s]], rot, cx, cy), 2.5);
        out += shape(slice, i < n - 1 ? K.americanDark : K.american, P);
        b.add(cx, cy, s * 1.42);
      }
      // shine and the curled corner, on the top slice
      out += line(`M${r1(cx - s * 0.66)} ${r1(cy - s * 0.55)}l${r1(s * 0.5)} -2`, D, C.paleYellow);
      out += line(`M${r1(cx + s * 0.28)} ${r1(cy + s * 0.75)}q8 -2 12 -10`, D, K.americanDark);
      // One slice keeps the one-serving canvas (it fits, turned 6°).
      if (n === 1) return plateSvg(W, H, `<g transform="translate(${r1(W / 2)} ${r1(H / 2)})">${out}</g>`);
      return fitted(out, b, 1);
    },
  },

  'potato-chips': {
    tray: () => sourceTray('chips'),
    // Loose chips, every one kept fully inside the canvas (review: edges were clipped).
    // Collection: 11 chips per serving, the same size, loosely heaped (the
    // pile's area grows a little slower than the count: chips overlap more).
    quantities: true,
    plate: (W, H, q = 1) => {
      const r = rng(qSeed(21, q));
      const base = Math.min(W, H); // one serving's short side, mm: sets chip size
      const k = grow(q, 0.45);
      const n = Math.round(11 * q);
      const pts = scatterPoints(n, 0, 0, W * 0.27 * k, H * 0.26 * k, qSeed(23, q), base * 0.15);
      const b = bbox();
      let out = '';
      pts.forEach(({ x, y, rot }, i) => {
        const rr = base * (0.17 + r() * 0.05);
        out += shape(blob(x, y, rr, rr * 0.85, { n: 8, jitter: 0.14, seed: 40 + i + n, rot }), i % 3 ? C.gold : C.yellow, D * 1.2);
        out += ellipse(r1(x + rr * 0.3), r1(y - rr * 0.2), r1(rr * 0.12), r1(rr * 0.08), C.yolk, 0, Math.round(r() * 180));
        out += line(`M${r1(x - rr * 0.5)} ${r1(y + rr * 0.2)}q${r1(rr * 0.4)} ${r1(rr * 0.25)} ${r1(rr * 0.8)} 0`, D * 0.8, C.yolk);
        b.add(x, y, rr * 1.2);
      });
      return fitted(out, b, P);
    },
  },

  cookie: {
    tray: () => sourceTray('cookie'),
    // Same art as the tray (user review: the redrawn chips were badly spread).
    // One whole cookie per serving of the 1-cookie id; ½ is a broken half
    // with a drawn break. Cookies overlap a little, each turned differently.
    // The set's cookie is drawn once in <defs> and reused.
    quantities: true,
    plate: (W, H, q = 1) => {
      const inner = sourcePlate('cookie', W, H).replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
      const R = Math.min(W, H) / 2; // cookie radius, mm (fixed)
      const whole = Math.floor(q), half = q - whole >= 0.5;
      const r = rng(qSeed(25, q));
      // Centres (in radii) for 1–4 whole cookies, then a spot for the half.
      const LAYOUT = [[], [[0, 0]], [[-0.68, 0.12], [0.68, -0.12]], [[-0.72, 0.42], [0.72, 0.42], [0, -0.75]], [[-0.7, -0.66], [0.72, -0.6], [-0.66, 0.7], [0.74, 0.68]]];
      const HALF = [[0, 0], [1.0, 0.25], [0, 1.15], [1.35, 0.15], [0, 1.55]];
      const b = bbox();
      let out = `<defs><g id="ck">${inner}</g>`;
      if (half) {
        // keep the left half, broken along a jagged line just right of centre
        const jag = [[R * 0.06, -R * 1.05], [-R * 0.08, -R * 0.6], [R * 0.1, -R * 0.2], [-R * 0.04, R * 0.15], [R * 0.12, R * 0.55], [-R * 0.02, R * 1.05]].map(([x, y]) => [r1(W / 2 + x), r1(H / 2 + y)]);
        out += `<clipPath id="ckh"><path d="M-2 -2L${jag[0][0]} -2${jag.map(([x, y]) => `L${x} ${y}`).join('')}L${jag[jag.length - 1][0]} ${r1(H + 2)}L-2 ${r1(H + 2)}Z"/></clipPath>`;
        out += `<g id="ckbreak"><g clip-path="url(#ckh)"><use href="#ck"/></g>${line(smooth(jag.slice(1, -1), false), P)}</g>`;
      }
      out += '</defs>';
      const at = (x, y, rot, ref) => {
        out += `<use href="#${ref}" transform="translate(${r1(x - W / 2)} ${r1(y - H / 2)}) rotate(${Math.round(rot)} ${r1(W / 2)} ${r1(H / 2)})"/>`;
        b.add(x, y, R);
      };
      // "2 cookies" servings reach 8 cookies: past 4, a loose overlapping heap
      const spots = whole <= 4 ? LAYOUT[whole] : scatterPoints(whole, 0, 0, 0.75 * Math.sqrt(whole), 0.65 * Math.sqrt(whole), qSeed(26, q), 1.25).map((p) => [p.x, p.y]);
      if (whole) spots.forEach(([x, y]) => at(x * R + (r() - 0.5) * 3, y * R + (r() - 0.5) * 3, r() * 360, 'ck'));
      if (half) { const [x, y] = whole <= 4 ? HALF[whole] : [0, 0.9 * Math.sqrt(whole)]; at(x * R, y * R, whole ? -30 + r() * 60 : 0, 'ckbreak'); }
      return fitted(out, b, 1.5);
    },
  },
  'granola-bar': {
    // Brown/tan with an even oat-cluster texture over the whole top (user review).
    tray: () => {
      const bar = roundPoly(rotPts([[16, 40], [84, 40], [84, 62], [16, 62]], -24, 50, 51), 4);
      const side = rotPts([[16, 62], [84, 62], [84, 70], [16, 70]], -24, 50, 51);
      let out = shape(roundPoly(side, 3), C.brown, T);
      out += `<defs><clipPath id="gb"><path d="${bar}"/></clipPath></defs>` + fillOnly(bar, C.brown);
      out += `<g clip-path="url(#gb)">${oats(14, 30, 72, 44, 5, 0, 3.8, 3.1, 1.4)}</g>`;
      return traySvg(compactTones(out) + shape(bar, 'none', T));
    },
    // Bundle: one bar per serving, side by side at slightly different angles;
    // each bar's oat texture is its own.
    quantities: true,
    plate: (W, H, q = 1) => {
      const n = Math.round(q), r = rng(qSeed(27, q));
      const bw = W - 4, bh = H - 4; // bar size, mm (fixed)
      const b = bbox();
      let out = '';
      for (let i = 0; i < n; i++) {
        const cx = n === 1 ? 0 : (r() - 0.5) * 18, cy = i * (bh + 4) + (r() - 0.5) * 3;
        const rot = n === 1 ? 0 : r1((r() - 0.5) * 14);
        const x0 = cx - bw / 2, y0 = cy - bh / 2;
        const bar = roundPoly([[x0, y0], [x0 + bw, y0], [x0 + bw, y0 + bh], [x0, y0 + bh]], 5);
        let g = `<defs><clipPath id="gb${i}"><path d="${bar}"/></clipPath></defs>` + fillOnly(bar, C.brown);
        g += `<g clip-path="url(#gb${i})">${oats(x0, y0, bw, bh, 6 + i * 13 + n, 0, 3.9, 3.2, 0.6)}</g>`;
        g = compactTones(g) + shape(bar, 'none', P);
        out += rot ? `<g transform="rotate(${rot} ${r1(cx)} ${r1(cy)})">${g}</g>` : g;
        const a = Math.abs(rot) * Math.PI / 180;
        b.add(cx, cy, bw / 2 * Math.cos(a) + bh / 2 * Math.sin(a), bh / 2 * Math.cos(a) + bw / 2 * Math.sin(a));
      }
      return fitted(out, b, 1);
    },
  },
  cola: {
    tray: () => {
      // A glass of cola with ice, no can.
      const glass = 'M26 18L74 18L68 88Q67 92 63 92L37 92Q33 92 32 88Z';
      const drink = 'M28.5 34L71.5 34L68 86Q67.5 88.5 64 88.5L36 88.5Q32.5 88.5 32 86Z';
      let out = shape(glass, '#E2D6CC', T) + shape(drink, K.cola, T);
      out += shape(roundPoly([[38, 30], [52, 28], [53, 42], [39, 44]], 2), C.gray, 2) + shape(roundPoly([[50, 38], [62, 36], [64, 48], [52, 50]], 2), C.gray, 2);
      out += [[40, 60], [56, 70], [46, 78], [60, 56]].map(([x, y]) => ellipse(x, y, 1.8, 1.8, C.salmonLight, 0)).join('');
      out += line('M36 52L38 80', 2.2, C.white);
      return traySvg(out);
    },
  },

  samosa: {
    // The tray icon is the plate drawing, at tray scale (user review).
    tray: () => traySvg(samosaTop(50, 57, 42, -6, T)),
    // Discrete: one samosa per serving, set point-up / point-down so they
    // nest in a row the way they're served; past 3, a second row.
    quantities: true,
    plate: (W, H, q = 1) => {
      const n = Math.round(q), s = W * 0.44; // samosa size, mm (fixed)
      if (n === 1) return plateSvg(W, H, samosaTop(W / 2, H * 0.55, s, -6, P));
      const r = rng(qSeed(29, q));
      const perRow = n === 4 ? 2 : 3;
      const b = bbox();
      let out = '';
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / perRow), col = i % perRow, up = (col + row) % 2 === 0;
        const cx = col * s * 1.08 + (r() - 0.5) * 3, cy = row * s * 1.55 + (up ? 0 : -s * 0.28) + (r() - 0.5) * 3;
        out += samosaTop(cx, cy, s, (up ? -6 : 174) + (r() - 0.5) * 12, P, 7 + i * 3);
        b.add(cx, cy - (up ? s * 0.15 : -s * 0.15), s * 1.0, s * 0.85);
      }
      return fitted(out, b, 1.5);
    },
  },
  'gummy-bears': {
    tray: () => sourceTray('gummy-bears'),
    // Counted: exactly 10 bears per serving, the same size, scattered loosely
    // over an area that grows with the count.
    quantities: true,
    plate: (W, H, q = 1) => {
      const h = H * 0.36; // bear height, mm (fixed)
      const n = Math.round(10 * q), k = grow(q, 0.5);
      const pts = scatterPoints(n, 0, 0, W * 0.42 * k, H * 0.38 * k, qSeed(31, q), h * 0.72);
      const colours = [K.red, C.yellow, K.green, C.orange, C.pink];
      const fills = shuffled(Array.from({ length: n }, (_, i) => colours[i % colours.length]), qSeed(33, q));
      const b = bbox();
      const out = pts.map(({ x, y, rot }, i) => { b.add(x, y, h * 0.55); return bear(r1(x), r1(y), h, fills[i], Math.round((rot % 70) - 35), D); }).join('');
      return fitted(out, b, 1);
    },
  },
};
