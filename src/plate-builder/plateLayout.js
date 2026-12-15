// Plate layout: one group per food, grown by its growth kind, anchored in its
// plate-method zone. Pure and deterministic (same plate → same picture), so
// the game, the intro and the results all agree.
// Plan: docs/plate-builder-portion-scaling.md. Growth kinds and the ½-step
// rule come from scripts/plate-builder-art/foods.mjs via foodArt.generated.js.
//
// Units: fractions of the plate's width (the plate is ~25 cm rim to rim).
// The well (the flat part food sits on) is a circle of radius 122/300
// centred at (0.5, 0.5).
import { FOOD_ICONS, FOOD_GROWTH, DRINK_IDS } from './foodArt.generated';
import { foodById } from './plateBuilderData';

export const MAX_DRAWN = 4; // servings drawn; past this the group shows a ×N badge (user, 2026-12-15)
const WELL_R = 122 / 300;

// Undrawn foods fall back to the category blob at these widths (Figma D0/D3
// ratios: salmon ≈ 0.44 of the plate, broccoli ≈ 0.36, quinoa ≈ 0.30).
const PORTION_WIDTH = { protein: 0.44, vegetable: 0.36, grain: 0.3, dairy: 0.3, fruit: 0.28, snack: 0.28, treat: 0.28, fat: 0.25, topping: 0.25 };

// Plate-method zones (user, 2026-12-15), sized to what's actually on the
// plate (user, 2026-12-15): each zone present gets a slice of the plate in
// proportion to the food it holds, keeping the plate-method arrangement
// (vegetables left, protein top right, grains and starches bottom right,
// everything else at the top). A plate of only vegetables uses the whole
// plate; adding salmon carves out its corner, and the layout is recomputed
// on every change so foods glide over to make room.
const ZONE_OF_CATEGORY = { vegetable: 'veg', protein: 'protein', grain: 'carb' };
// Preferred centre angle of each zone (degrees, screen coordinates: 0 = right,
// 90 = down), in clockwise order around the plate.
const ZONE_ORDER = ['other', 'protein', 'carb', 'veg'];
const ZONE_ANGLE = { other: 270, protein: 315, carb: 45, veg: 180 };
const angleGap = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

// Each present zone's slice: contiguous, in ZONE_ORDER, as wide as its share
// of the food's area, rotated to sit as close as possible to the preferred
// angles. Within a zone, the slice is split among its foods in the order
// they were added, so each food keeps its own sub-slice and a change moves
// things a little rather than reshuffling them. A food's anchor is its
// sub-slice's centroid (a food that has the whole plate sits at the centre).
function sliceCentroid(centreDeg, widthDeg) {
  const R = WELL_R * 0.8;
  const half = (widthDeg / 2) * (Math.PI / 180);
  const d = half >= Math.PI - 1e-6 ? 0 : (2 * R * Math.sin(half)) / (3 * half);
  const t = centreDeg * (Math.PI / 180);
  return [0.5 + Math.cos(t) * d, 0.5 + Math.sin(t) * d];
}

function foodAnchors(groups) {
  const area = {};
  for (const g of groups) area[g.zone] = (area[g.zone] || 0) + g.w * g.h;
  const zones = ZONE_ORDER.filter((z) => area[z]);
  const total = zones.reduce((a, z) => a + area[z], 0);
  const widths = zones.map((z) => (area[z] / total) * 360);
  let best = null;
  for (let start = 0; start < 360; start += 3) {
    let a = start, cost = 0;
    const starts = widths.map((w) => { const s0 = a; a += w; return s0; });
    zones.forEach((z, i) => { cost += angleGap(starts[i] + widths[i] / 2, ZONE_ANGLE[z]) * widths[i]; });
    if (!best || cost < best.cost) best = { cost, starts };
  }
  const anchors = new Map();
  zones.forEach((z, i) => {
    const members = groups.filter((g) => g.zone === z).sort((x, y) => x.order - y.order);
    if (members.length === 1) {
      anchors.set(members[0], sliceCentroid(best.starts[i] + widths[i] / 2, widths[i]));
      return;
    }
    let a = best.starts[i];
    for (const g of members) {
      const w = ((g.w * g.h) / area[z]) * widths[i];
      anchors.set(g, sliceCentroid(a + w / 2, w));
      a += w;
    }
  });
  return anchors;
}

// Draw order: flat bases under mains, loose pieces over them, bowls and
// condiments on top.
const LAYER = { stack: 0, mound: 0, main: 1, shingle: 1, bundle: 1, discrete: 1, scatter: 2, container: 3, condiment: 3 };

// Kinds drawn by scaling one drawing (linear size × amount^k). The rest are
// composed from copies of the one-serving drawing.
const SCALE_K = { mound: 0.4, container: 1 / 3, condiment: 0.5 };

// Copy offsets for composed kinds: [dx in widths, dy in heights, rotation°].
const DISCRETE = [
  [[0, 0, 0]],
  [[-0.42, 0, -4], [0.42, 0, 5]],
  [[-0.42, 0.34, -4], [0.42, 0.34, 5], [0, -0.38, 2]],
  [[-0.42, -0.38, -4], [0.42, -0.38, 5], [-0.42, 0.38, 3], [0.42, 0.38, -5]],
];
const SCATTER = [[0, 0, 0], [0.3, 0.18, 70], [-0.27, 0.22, 140], [0.03, -0.29, 215]];

// The drawing whose amount is closest (ties go to the larger).
function nearestVariant(variants, amount) {
  let best = null;
  for (const k of Object.keys(variants)) {
    const d = Math.abs(+k - amount);
    if (!best || d < best.d - 1e-9 || (Math.abs(d - best.d) < 1e-9 && +k > best.k)) best = { k: +k, d };
  }
  return variants[best.k];
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

function rotatedBox(w, h, deg) {
  const r = (deg * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  return [w * c + h * s, w * s + h * c];
}

// The copies that make up one food's group, centred on (0, 0).
// Each copy: { dx, dy, w, h, rot, half } where `half` crops the drawing to
// its first half along its long axis (½ servings of split-able foods).
function composeCopies(kind, w0, h0, amount) {
  if (SCALE_K[kind] !== undefined) {
    const s = amount ** SCALE_K[kind];
    return [{ dx: 0, dy: 0, w: w0 * s, h: h0 * s, rot: 0, half: false }];
  }
  const n = Math.ceil(amount);
  const lastHalf = amount < n;
  const at = (i) => {
    switch (kind) {
      case 'main': // whole items nested side by side across their short axis
        return w0 >= h0 ? [(i % 2 ? 0.05 : -0.05) * w0, i * 0.78 * h0, i % 2 ? 3 : -3] : [i * 0.78 * w0, (i % 2 ? 0.05 : -0.05) * h0, i % 2 ? 3 : -3];
      case 'bundle': // parallel items: the bundle widens across
        return [(i % 2 ? 0.03 : -0.03) * w0, i * 0.62 * h0, 0];
      case 'shingle': // overlapping slices: the row lengthens
        return [i * 0.42 * w0, i * 0.06 * h0, i * 3];
      case 'stack': // flat things piled with offset edges
        return [i * 0.05 * w0, i * 0.06 * h0, i * 5];
      case 'scatter': {
        const [dx, dy, r] = SCATTER[i];
        return [dx * w0, dy * h0, r];
      }
      default: { // discrete
        const [dx, dy, r] = DISCRETE[n - 1][i];
        return [dx * w0, dy * h0, r];
      }
    }
  };
  // A ½ copy: long items (corn, a banana) are cut across, as they really
  // are; roundish ones (a potato, a bagel) are drawn at half the area until
  // they get their own half drawings.
  const long = Math.min(w0, h0) / Math.max(w0, h0) < 0.5;
  const copies = [];
  for (let i = 0; i < n; i += 1) {
    const [dx, dy, rot] = at(i);
    const isHalf = lastHalf && i === n - 1;
    const s = isHalf && !long ? Math.SQRT1_2 : 1;
    copies.push({ dx, dy, w: w0 * s, h: h0 * s, rot, half: isHalf && long });
  }
  // Recentre on the union of the copies' visible boxes.
  const [x0, y0, x1, y1] = bounds(copies);
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  return copies.map((c) => ({ ...c, dx: c.dx - mx, dy: c.dy - my }));
}

// A copy's visible part: a ½ copy keeps the first half along its long axis.
export function visiblePart(c) {
  if (!c.half) return { cx: c.dx, cy: c.dy, vw: c.w, vh: c.h };
  return c.w >= c.h
    ? { cx: c.dx - c.w / 4, cy: c.dy, vw: c.w / 2, vh: c.h }
    : { cx: c.dx, cy: c.dy - c.h / 4, vw: c.w, vh: c.h / 2 };
}

function bounds(copies) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of copies) {
    const { cx, cy, vw, vh } = visiblePart(c);
    const [bw, bh] = rotatedBox(vw, vh, c.rot);
    x0 = Math.min(x0, cx - bw / 2); x1 = Math.max(x1, cx + bw / 2);
    y0 = Math.min(y0, cy - bh / 2); y1 = Math.max(y1, cy + bh / 2);
  }
  return [x0, y0, x1, y1];
}

function groupBox(copies) {
  const [x0, y0, x1, y1] = bounds(copies);
  return [x1 - x0, y1 - y0];
}

// Drawings don't fill their box's corners, so overlap and rim tests use an
// ellipse (rim) or a shrunk box (neighbours).
const SHRINK = 0.86;
function overlapArea(a, b) {
  const ox = Math.min(a.x + (a.w * SHRINK) / 2, b.x + (b.w * SHRINK) / 2) - Math.max(a.x - (a.w * SHRINK) / 2, b.x - (b.w * SHRINK) / 2);
  const oy = Math.min(a.y + (a.h * SHRINK) / 2, b.y + (b.h * SHRINK) / 2) - Math.max(a.y - (a.h * SHRINK) / 2, b.y - (b.h * SHRINK) / 2);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}
function rimExcess(g, x, y) {
  let worst = 0;
  for (let k = 0; k < 12; k += 1) {
    const t = (k / 12) * Math.PI * 2;
    const px = x + (Math.cos(t) * g.w * 0.46);
    const py = y + (Math.sin(t) * g.h * 0.46);
    worst = Math.max(worst, Math.hypot(px - 0.5, py - 0.5) - WELL_R);
  }
  return Math.max(0, worst);
}

// Overlapping neighbours push apart (the smaller food gives way more), each
// food is pulled back toward its anchor, and anything past the rim slides
// back in. On an overfull plate some overlap remains: food really does
// pile up and spill.
function relax(list, iters) {
  for (let iter = 0; iter < iters; iter += 1) {
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i], b = list[j];
        if (a.host === b || b.host === a || !overlapArea(a, b)) continue;
        const ox = ((a.w + b.w) * SHRINK) / 2 - Math.abs(a.x - b.x);
        const oy = ((a.h + b.h) * SHRINK) / 2 - Math.abs(a.y - b.y);
        const aArea = a.w * a.h, bArea = b.w * b.h;
        const aShare = a.stiff ? 0.1 : b.stiff ? 0.9 : bArea / (aArea + bArea);
        // Push along the axis of least overlap (ties broken by add order).
        if (ox < oy) {
          const dir = a.x < b.x || (a.x === b.x && a.order < b.order) ? -1 : 1;
          a.x += dir * ox * 0.5 * aShare;
          b.x -= dir * ox * 0.5 * (1 - aShare);
        } else {
          const dir = a.y < b.y || (a.y === b.y && a.order < b.order) ? -1 : 1;
          a.y += dir * oy * 0.5 * aShare;
          b.y -= dir * oy * 0.5 * (1 - aShare);
        }
      }
    }
    for (const g of list) {
      const k = g.stiff ? 0.3 : 0.06;
      g.x += (g.anchor[0] - g.x) * k;
      g.y += (g.anchor[1] - g.y) * k;
      const ex = rimExcess(g, g.x, g.y);
      if (ex > 0) {
        const vx = 0.5 - g.x, vy = 0.5 - g.y;
        const len = Math.hypot(vx, vy) || 1;
        const step = Math.min(ex, len) * 0.5;
        g.x += (vx / len) * step;
        g.y += (vy / len) * step;
      }
    }
  }
}

// plate: { [foodId]: servings } in the order foods were added. Returns
// { groups, drinks }. groups: [{ id, food, qty, x, y, w, h, z, copies,
// cw, ch, spin, anchor, badge }]: x, y the group's centre and w, h its box on the plate
// (plate fractions). The copies are laid out in their own cw × ch box,
// centred in that and tilted by `spin` degrees (long items following the rim).
export function layoutPlate(plate, foods) {
  const drinks = [];
  const groups = [];
  Object.entries(plate).forEach(([id, qty], order) => {
    if (!qty) return;
    const food = foodById(id, foods);
    if (!food) return;
    if (DRINK_IDS.has(id)) { drinks.push({ food, qty }); return; }
    const icon = FOOD_ICONS[id];
    const growth = FOOD_GROWTH[id] || { kind: 'mound' };
    const w0 = icon ? icon.plateSize : PORTION_WIDTH[food.category] ?? 0.3;
    const h0 = w0 * (icon ? icon.aspect : 0.8);
    // How many DRAWN servings this is (1 cup of rice = 2 drawn ½ cups). The
    // cap counts the game's servings, so a serving with a multiplier still
    // has its exact drawing up to 4 servings (bacon "2 slices" × 4 = 8 strips).
    const mult = growth.mult?.[food.servingSize] ?? 1;
    const amount = Math.min(qty, MAX_DRAWN) * mult;
    // A food drawn per amount (more pieces at the same size, its own
    // arrangement) uses that drawing; others compose copies of one serving.
    const variant = icon?.variants && nearestVariant(icon.variants, amount);
    const copies = variant
      ? [{ dx: 0, dy: 0, w: variant[1], h: variant[1] * variant[2], rot: 0, half: false, src: variant[0] }]
      : composeCopies(icon ? growth.kind : 'mound', w0, h0, amount);
    const [w, h] = groupBox(copies); // the copies' own box (cw × ch); w × h becomes the box on the plate
    const zone = growth.zone || ZONE_OF_CATEGORY[food.category] || 'other';
    groups.push({
      id, food, qty, order, w, h, cw: w, ch: h, spin: 0, copies, zone, kind: growth.kind, hosts: growth.hosts,
      z: LAYER[growth.kind] ?? 1,
      rot: (hash(id) % 7) - 3, // a small, stable tilt per food
      badge: qty > MAX_DRAWN + 1e-9,
    });
  });

  // A condiment's host is the most recently added food it goes with.
  const hostOf = (g) => g.hosts && groups.findLast((o) => g.hosts.includes(o.id));
  const free = groups.filter((g) => !hostOf(g));
  const hosted = groups.filter((g) => hostOf(g));

  // Every food starts at its own anchor (its slice of its zone), so no food
  // takes another's spot, and a change elsewhere only nudges it.
  const anchors = foodAnchors(free);
  for (const g of free) {
    const [ax, ay] = anchors.get(g);
    g.anchor = [ax, ay];
    g.x = ax;
    g.y = ay;
    // Long items follow the plate's curve: their long side runs along the
    // rim, not across it. The tilt is continuous (fading to none near the
    // centre), so when a food's anchor moves it turns a little, never flips.
    const dx = ax - 0.5, dy = ay - 0.5;
    const r = Math.hypot(dx, dy);
    if (r > 0.02 && Math.max(g.w, g.h) / Math.min(g.w, g.h) > 1.3) {
      const tangent = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      let spin = tangent - (g.w >= g.h ? 0 : 90);
      spin = ((((spin + 90) % 180) + 180) % 180) - 90; // to (-90, 90]
      g.spin = spin * Math.min(1, r / 0.15);
      // The tilted drawing's box, less its empty corners.
      const [bw, bh] = rotatedBox(g.w, g.h, g.spin);
      const f = 1 - 0.2 * Math.abs(Math.sin((2 * g.spin * Math.PI) / 180));
      g.w = bw * f;
      g.h = bh * f;
    }
  }
  relax(free, 120);

  // Condiments go on their host's edge, on the side facing the plate's
  // centre, overlapping it a little as butter sits on toast.
  for (const g of hosted) {
    const host = hostOf(g);
    const vx = 0.5 - host.x, vy = 0.5 - host.y;
    const len = Math.hypot(vx, vy) || 1;
    const reach = Math.min(host.w, host.h) / 2 + Math.max(g.w, g.h) * 0.15;
    g.anchor = [host.x + (vx / len) * reach, host.y + (vy / len) * reach];
    g.x = g.anchor[0];
    g.y = g.anchor[1];
    g.host = host;
    g.stiff = true;
  }
  if (hosted.length) relax(groups, 40);

  groups.sort((a, b) => a.z - b.z || a.order - b.order);
  for (const g of groups) { delete g.host; delete g.stiff; } // placement-only
  return { groups, drinks };
}
