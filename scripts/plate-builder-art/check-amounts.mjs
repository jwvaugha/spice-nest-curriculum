// Every food's serving size must phrase correctly at every amount the game
// allows (servingAmount throws on a word it doesn't know). Prints a table to
// eyeball word agreement; exits 1 on any failure.
import { LEVEL_1_FOODS, FOODS } from '../../src/plate-builder/plateBuilderData.js';
import { servingAmount } from '../../src/plate-builder/servingAmount.js';
import { VISUAL_FOODS, HALF_STEP } from './foods.mjs';

// the game's stepOf(), from the same source data (portions.js needs Vite)
const visualOf = Object.fromEntries(VISUAL_FOODS.flatMap((v) => v.ids.map((id) => [id, v.visual])));
const stepOf = (f) => (HALF_STEP[visualOf[f.id]]?.test(f.servingSize) ? 0.5 : 1);

let bad = 0;
const seen = new Set();
for (const f of [...LEVEL_1_FOODS, ...FOODS]) {
  const key = `${f.servingSize}|${stepOf(f)}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const step = stepOf(f);
  try {
    const row = [1, 2, 3, 4, 5].map((k) => servingAmount(f.servingSize, k * step));
    console.log(`${f.servingSize.padEnd(22)} → ${row.join(' | ')}`);
  } catch (e) { bad++; console.log(`FAIL ${e.message}`); }
}
process.exit(bad ? 1 : 0);
