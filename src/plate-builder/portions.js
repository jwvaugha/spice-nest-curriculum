import { FOOD_GROWTH } from './foodArt.generated';

// Servings step by ½ for foods people routinely split or halve (a baked
// potato, a 2-roti serving, 1 cup of rice, 8 fl oz juice), else by 1.
// The rule lives in scripts/plate-builder-art/foods.mjs (HALF_STEP); it's
// matched against the servingSize because one id can have different
// servings in each level.
export function stepOf(food) {
  const half = food && FOOD_GROWTH[food.id]?.half;
  return half && half.test(food.servingSize) ? 0.5 : 1;
}

// 0.5 → "½", 1.5 → "1½", 2 → "2".
export function formatQty(q) {
  const whole = Math.floor(q);
  const half = q - whole >= 0.5;
  if (!half) return String(whole);
  return whole ? `${whole}½` : '½';
}

export function servingsLabel(q) {
  return `${formatQty(q)} ${q <= 1 ? 'serving' : 'servings'}`;
}
