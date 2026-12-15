// Which serving amounts get their own plate drawing: ½-step foods (HALF_STEP)
// get ½ … 4 in halves, the rest 1 … 4 (user, 2026-12-15: 4 drawn, a ×N
// badge past that). File suffix: 0.5 → "0_5".
// A serving that differs by level (SERVING_MULT) adds its own amounts in
// drawn servings (bacon "2 slices": ⅔, 1⅓, 2, 2⅔), so its label's count is
// drawn exactly. File suffix: 0.5 → "0_5", 0.667 → "0_667".
import { HALF_STEP, SERVING_MULT, VISUAL_FOODS } from './foods.mjs';

export const MAX_DRAWN = 4;
const HALVES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4], WHOLES = [1, 2, 3, 4];
const r3 = (x) => Math.round(x * 1000) / 1000;
export const amountsFor = (visual) => {
  const half = HALF_STEP[visual];
  const out = new Set(half ? HALVES : WHOLES);
  const ids = VISUAL_FOODS.find((v) => v.visual === visual)?.ids || [];
  for (const id of ids) {
    for (const [serving, m] of Object.entries(SERVING_MULT[id] || {})) {
      for (const q of half && half.test(serving) ? HALVES : WHOLES) out.add(r3(q * m));
    }
  }
  return [...out].sort((a, b) => a - b);
};
export const qSuffix = (q) => String(r3(q)).replace('.', '_');
export const viewBoxOf = (svg) => {
  const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  return [+m[1], +m[2]];
};
