// Drawing helpers for the Plate Builder icons. Style values come from
// ../style.json (measured from the licensed set): outline #2D2B29 at 3 units
// on a ~104-unit icon.
//
// Two canvases:
//  - TRAY: viewBox 0 0 100 100, art fitted to ~92 units, outline TRAY_W.
//  - PLATE: viewBox in millimetres (footprint width x depth x 10), outline
//    PLATE_W mm. The game plate is 25 cm, so 1 mm ≈ 1.2 px at the default
//    300 px plate, giving ~1.4 px outlines, close to a tray icon's on screen.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const INK = '#2D2B29';
export const TRAY_W = 2.7; // 3 units × (92 / 103.5) set-to-tray scale
export const PLATE_W = 1.2;
export const DETAIL = 0.75; // detail lines are thinner than the outline

// Palette (all from style.json).
export const C = {
  white: '#F9F6F2', cream: '#F4E7D3', paleCream: '#FFEEC1', tan: '#EECE9A', sand: '#E6BF87',
  yolk: '#F4AE3D', gold: '#FBD862', yellow: '#FBCE1D', paleYellow: '#FFDE83', orange: '#ED7D0C',
  roast: '#CE8E63', brown: '#A07B5A', lightBrown: '#C69C79', darkBrown: '#724120', rust: '#935227',
  bacon: '#BD563A', red: '#D85927', salmon: '#D67065', salmonLight: '#E2ACA8', pink: '#E0ADC2',
  pinkDeep: '#D67065', meat: '#D15D4E', gray: '#CED3DD', stone: '#6D635A', charcoal: '#3B3B44',
  olive: '#80932F', green: '#5D681F', lime: '#9BAF46', plum: '#773650',
};

// Deterministic PRNG so every regeneration is identical.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const f = (n) => +n.toFixed(1);

// Smooth closed path through points (Catmull-Rom → cubic Bézier).
export function smooth(pts, closed = true) {
  const n = pts.length;
  const P = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}

// Organic closed blob around (cx, cy).
export function blob(cx, cy, rx, ry, { n = 10, jitter = 0.12, seed = 1, rot = 0 } = {}) {
  const r = rng(seed);
  const a0 = (rot * Math.PI) / 180;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (r() * 2 - 1) * jitter;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    pts.push([cx + x * Math.cos(a0) - y * Math.sin(a0), cy + x * Math.sin(a0) + y * Math.cos(a0)]);
  }
  return smooth(pts);
}

// Rounded-corner polygon (corner radius r) — for slices, cubes, bars.
export function roundPoly(pts, r) {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const v1 = [p0[0] - p1[0], p0[1] - p1[1]], v2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(...v1), l2 = Math.hypot(...v2);
    const k1 = Math.min(r, l1 / 2) / l1, k2 = Math.min(r, l2 / 2) / l2;
    const a = [p1[0] + v1[0] * k1, p1[1] + v1[1] * k1], b = [p1[0] + v2[0] * k2, p1[1] + v2[1] * k2];
    d += `${i ? 'L' : 'M'}${f(a[0])} ${f(a[1])}Q${f(p1[0])} ${f(p1[1])} ${f(b[0])} ${f(b[1])}`;
  }
  return d + 'Z';
}

export const rotPts = (pts, deg, cx, cy) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};

// Shape element with the set's outline. w = outline width (tray or plate).
export const shape = (d, fill, w, extra = '') =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${extra}/>`;
export const fillOnly = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
export const line = (d, w, color = INK) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
export const ellipse = (cx, cy, rx, ry, fill, w, rot = 0) =>
  `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ''}${rot ? ` transform="rotate(${f(rot)} ${f(cx)} ${f(cy)})"` : ''}/>`;

export const traySvg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" fill="none">\n${body}\n</svg>\n`;
export const plateSvg = (wMm, hMm, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wMm} ${hMm}" width="${wMm}" height="${hMm}" fill="none">\n${body}\n</svg>\n`;

// --- Source icons from the licensed set -------------------------------
const ICONS = path.join(here, '../source/icons');
const SET_CONTENT = 103.5; // a set icon's design box, without the 2-unit export pad

// A set icon fitted into the 100-unit tray box, with optional fill recolors
// ({ '#773650': '#3B3B44' }). Icons drawn bigger than the set's box shrink
// to fit; everything else uses one shared scale so outlines stay equal.
export function sourceTray(slug, recolor = {}) {
  let svg = fs.readFileSync(path.join(ICONS, `${slug}.svg`), 'utf8');
  const [x, y, w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const cw = w - 4, ch = h - 4;
  const s = 92 / Math.max(SET_CONTENT, cw, ch);
  for (const [from, to] of Object.entries(recolor)) svg = svg.replace(new RegExp(`fill="${from}"`, 'gi'), `fill="${to}"`);
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/ id="[^"]*"/g, '');
  const tx = 50 - (x + w / 2) * s, ty = 50 - (y + h / 2) * s;
  return traySvg(`<g transform="translate(${f(tx)} ${f(ty)}) scale(${f(s * 1000) / 1000})">${inner.trim()}</g>`);
}

// --- Soft piles (user review 2026-12-14) -------------------------------
// A mound of small pieces (rice, lentils, peas, curds, oats...) seen from
// above. Not "fully outlined pieces on a flat blob": the mass itself carries
// the texture.
//  1. Outline: a bumpy perimeter whose bumps are the size of one piece, so
//     the edge reads as pieces, not a smooth puddle.
//  2. Base fill plus a shadow crescent toward the bottom-right and a light
//     area toward the top-left, so it reads as a mound.
//  3. Many pieces as tone-on-tone fills with no outline (sunk into the pile).
//  4. Some pieces get only a partial ink arc ("gestures" toward their edge).
//  5. A few fully outlined pieces near the crown, the ones on top.
// opts: { rx, ry, piece: [prx, pry], base, dark, light, tones: [..],
//   count, gestures, full, seed, w, shadow: true, pieceFill }
export function pile(cx, cy, o) {
  const r = rng(o.seed || 1);
  const [prx, pry] = o.piece;
  const w = o.w ?? PLATE_W;
  const id = `pile${o.seed || 1}`;
  // 1. scalloped perimeter: one outward arc per piece along the edge
  const perim = Math.PI * (o.rx + o.ry);
  const n = Math.max(10, Math.round(perim / (Math.max(prx, pry) * 1.9)));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + (r() - 0.5) * 0.4) / n) * Math.PI * 2;
    const wob = 1 + (r() - 0.5) * 0.1 + Math.sin(a * 2 + (o.seed || 1)) * 0.05;
    pts.push([cx + Math.cos(a) * o.rx * wob, cy + Math.sin(a) * o.ry * wob]);
  }
  const ff = (v) => +v.toFixed(1);
  let outline = `M${ff(pts[0][0])} ${ff(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[(i + 1) % n], [x0, y0] = pts[i];
    const chord = Math.hypot(x1 - x0, y1 - y0);
    outline += `A${ff(chord * (0.55 + r() * 0.25))} ${ff(chord * (0.55 + r() * 0.25))} 0 0 1 ${ff(x1)} ${ff(y1)}`;
  }
  outline += 'Z';
  let s = `<defs><clipPath id="${id}"><path d="${outline}"/></clipPath></defs>`;
  s += fillOnly(outline, o.base);
  s += `<g clip-path="url(#${id})">`;
  // 2. light crown and shadow crescent
  if (o.light) s += ellipse(cx - o.rx * 0.18, cy - o.ry * 0.2, o.rx * 0.62, o.ry * 0.55, o.light, 0);
  if (o.shadow !== false && o.dark) s += `<path d="M${cx - o.rx * 1.2} ${cy + o.ry * 0.25}Q${cx} ${cy + o.ry * 0.75} ${cx + o.rx * 1.2} ${cy - o.ry * 0.35}L${cx + o.rx * 1.3} ${cy + o.ry * 1.4}L${cx - o.rx * 1.3} ${cy + o.ry * 1.4}Z" fill="${o.dark}" opacity="0.55"/>`;
  // 3. tone-on-tone sunk pieces
  const place = (k) => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * k; return [cx + Math.cos(a) * o.rx * d, cy + Math.sin(a) * o.ry * d]; };
  const tones = o.tones || [o.light || o.base];
  for (let i = 0; i < (o.count ?? 40); i++) {
    const [x, y] = place(0.98);
    s += ellipse(x, y, prx * (0.85 + r() * 0.3), pry * (0.85 + r() * 0.3), tones[i % tones.length], 0, r() * 180);
  }
  // 4. partial ink arcs: a third of an edge, on the lit (upper-left) side
  for (let i = 0; i < (o.gestures ?? 16); i++) {
    const [x, y] = place(0.85);
    const rot = r() * Math.PI, a0 = Math.PI * (1.0 + r() * 0.3), a1 = a0 + Math.PI * (0.45 + r() * 0.3);
    const pt = (a) => { const ex = Math.cos(a) * prx, ey = Math.sin(a) * pry; return [x + ex * Math.cos(rot) - ey * Math.sin(rot), y + ex * Math.sin(rot) + ey * Math.cos(rot)]; };
    const p0 = pt(a0), pm = pt((a0 + a1) / 2), p1 = pt(a1);
    s += line(smooth([p0, pm, p1], false), DETAIL * 0.8, o.ink || INK);
  }
  s += '</g>';
  s += `<path d="${outline}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
  // 5. a few whole pieces on the crown
  for (let i = 0; i < (o.full ?? 5); i++) {
    const [x, y] = place(0.55);
    const rot = r() * 180;
    s += ellipse(x, y - o.ry * 0.08, prx, pry, o.pieceFill || tones[0], DETAIL, rot);
    if (o.shine) s += ellipse(x - prx * 0.3, y - o.ry * 0.08 - pry * 0.3, prx * 0.3, pry * 0.25, o.shine, 0, rot);
  }
  return s;
}

// A set icon used as a plate portion (e.g. the cookie, per the user): fitted
// into the W×H mm plate canvas, centred, with optional fill recolors.
export function sourcePlate(slug, W, H, recolor = {}) {
  let svg = fs.readFileSync(path.join(ICONS, `${slug}.svg`), 'utf8');
  const [x, y, w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const s = Math.min(W / w, H / h);
  for (const [from, to] of Object.entries(recolor)) svg = svg.replace(new RegExp(`fill="${from}"`, 'gi'), `fill="${to}"`);
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/ id="[^"]*"/g, '');
  const tx = W / 2 - (x + w / 2) * s, ty = H / 2 - (y + h / 2) * s;
  return plateSvg(W, H, `<g transform="translate(${f(tx)} ${f(ty)}) scale(${f(s * 1000) / 1000})">${inner.trim()}</g>`);
}

// --- Quantity variants (plan: nest-react-app/docs/plate-builder-portion-scaling.md)
// A converted plate drawer is plate(W, H, q) with `quantities: true` on its
// art entry. W×H is ONE serving's footprint in mm; q is the amount (½ … 4).
// It returns an SVG whose viewBox is the real size of q servings in mm (the
// plate is 250 mm), drawn with the SAME piece sizes and the SAME outline
// width at every q: more servings means more pieces, a wider heap, a bigger
// bowl, another fillet, never a scaled-up drawing (user, 2026-12-15). Each q
// gets its own seed, so arrangements differ instead of repeating.

// Linear growth factor for q servings: area grows as q^(2k).
export const grow = (q, k) => q ** k;

// Seed for quantity q of a drawing whose q=1 seed is `seed`.
export const qSeed = (seed, q) => seed * 7 + Math.round(q * 2) * 131;

// A soft pile for q servings: the heap spreads (area ∝ q^0.8; it also gets
// taller, so area grows slower than amount), piece counts follow the area,
// pieces stay the same size. `o` is pile()'s options for ONE serving drawn
// on a W×H canvas, with rx/ry as fractions of W/H.
export function pileQ(W, H, q, o, k = 0.4) {
  const s = grow(q, k);
  const Wq = W * s, Hq = H * s, a = s * s;
  const n = (v, d) => Math.max(1, Math.round((v ?? d) * a));
  return plateSvg(+Wq.toFixed(1), +Hq.toFixed(1), pile(Wq / 2, Hq / 2, {
    ...o, rx: Wq * o.rx, ry: Hq * o.ry,
    count: n(o.count, 40), gestures: n(o.gestures, 16), full: n(o.full, 5),
    seed: qSeed(o.seed || 1, q),
  }));
}

// n points inside an ellipse (rx, ry) about (cx, cy), spread naturally:
// dart-throwing with a minimum separation, deterministic per seed. Each has
// a random rotation (deg). Falls back to a looser spacing if crowded.
export function scatterPoints(n, cx, cy, rx, ry, seed, minSep) {
  const r = rng(seed);
  const pts = [];
  let sep = minSep;
  for (let tries = 0; pts.length < n; tries++) {
    if (tries > 400 * n) { sep *= 0.9; tries = 0; }
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    if (pts.every((p) => Math.hypot(p.x - x, p.y - y) >= sep)) pts.push({ x, y, rot: r() * 360 });
  }
  return pts;
}
