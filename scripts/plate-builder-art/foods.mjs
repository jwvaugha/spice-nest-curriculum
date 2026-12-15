// Audit spec for the Plate Builder food icons (plan: ~/.claude/plans/quizzical-strolling-knuth.md).
//
// One row per VISUAL food: game ids that look the same share one tray icon
// and one plate portion. Footprints stay per game id, because the same visual
// can have different servings (oatmeal 1 cup vs steel-cut oats 1/2 cup).
//
// tray / plate: [bucket, source icon slug in source/icons/ or null, note]
//   buckets: as-is | adapt | reorient | new; plate may also be 'caddy' (drinks:
//   no plate portion; the tray icon, smaller, stacked in a container beside the
//   plate with a serving-count badge -- user, 2026-12-14)
// asServed: what the plate portion shows -- only the eaten part, in the form
//   the servingSize names (no stems, hulls, pits, peel, cores or packaging).
// footprint: { id: [width cm, depth cm, basis] } -- top-down size of ONE
//   serving as served. These are DRAWING ESTIMATES for relative size on a
//   ~25 cm plate, not nutrition data. "deck of cards" = 8.9 x 6.4 cm, the
//   common 3 oz cooked-meat reference.
// beside: true = drawn as a top-down cup/glass placed beside the plate.
// ref: 'confident' | 'needs-reference' (regional foods whose real look
//   matters: get 1-2 photos and a sign-off before drawing).

const DECK = '3 oz cooked meat ≈ deck of cards (8.9×6.4 cm)';
const HALF_CUP = '½ cup (118 ml) heaped ≈ 7.5–8 cm mound';
const RAMEKIN = '2 tbsp (30 ml) fills a ~5.5 cm ramekin';
const GLASS = 'standard tumbler ≈ 7.5 cm across the rim';

export const VISUAL_FOODS = [
  // ---------- Proteins
  { visual: 'scrambled-eggs', ids: ['scrambled-eggs'], tray: ['new', 'sunny-side-up-egg', 'style ref only'], plate: ['new', null], asServed: 'soft curds, loose mound', footprint: { 'scrambled-eggs': [10, 8, '2 eggs scrambled ≈ ⅔ cup'] }, ref: 'confident' },
  { visual: 'hard-boiled-egg', ids: ['hard-boiled-egg'], tray: ['as-is', 'egg'], plate: ['reorient', 'egg'], asServed: 'peeled, halved, two halves yolk-up', footprint: { 'hard-boiled-egg': [7, 6, 'large egg 5.7×4.4 cm, halves side by side'] }, ref: 'confident' },
  { visual: 'chicken-breast', ids: ['roast-chicken', 'chicken-breast'], tray: ['new', 'chicken-drumstick', 'drumstick is the wrong cut; style ref'], plate: ['new', null], asServed: 'boneless roasted breast, sliced', footprint: { 'roast-chicken': [10, 6, DECK], 'chicken-breast': [11, 6.5, '3.5 oz, slightly over a deck of cards'] }, ref: 'confident' },
  { visual: 'salmon', ids: ['baked-salmon', 'salmon'], tray: ['as-is', 'fish', 'salmon steak'], plate: ['reorient', 'fish', 'redraw as a skinless fillet'], asServed: 'fillet, skin off', footprint: { 'baked-salmon': [10, 6, DECK], 'salmon': [11, 6.5, '3.5 oz fillet'] }, ref: 'confident' },
  { visual: 'canned-tuna', ids: ['canned-tuna'], tray: ['new', null, 'open can'], plate: ['new', null], asServed: 'drained flakes, no can', footprint: { 'canned-tuna': [7, 6, '3 oz drained ≈ ½ cup flakes'] }, ref: 'confident' },
  { visual: 'beef-patty', ids: ['beef-patty'], tray: ['adapt', 'hamburger', 'patty only'], plate: ['new', null], asServed: 'round patty, no bun', footprint: { 'beef-patty': [9, 9, '4 oz raw patty ~10 cm shrinks to ~9 cm'] }, ref: 'confident' },
  { visual: 'bacon', ids: ['bacon'], tray: ['as-is', 'bacon'], plate: ['reorient', 'bacon'], asServed: '3 cooked strips side by side', footprint: { 'bacon': [14, 7, 'cooked strip ≈ 14×2.3 cm'] }, ref: 'confident' },
  { visual: 'deli-turkey', ids: ['deli-turkey', 'turkey-breast'], tray: ['new', null], plate: ['new', null], asServed: 'thin slices, folded', footprint: { 'deli-turkey': [10, 6, '3 deli slices (~10 cm rounds) folded'], 'turkey-breast': [11, 7, '3.5 oz sliced roast breast'] }, ref: 'confident' },
  { visual: 'deli-ham', ids: ['processed-deli-meat'], tray: ['new', null], plate: ['new', null], asServed: 'thin pink slices, folded', footprint: { 'processed-deli-meat': [10, 6, '3 oz sliced ham, folded'] }, ref: 'confident' },
  { visual: 'black-beans', ids: ['black-beans'], tray: ['adapt', 'beans', 'recolor to black beans'], plate: ['adapt', 'beans', 'mound seen from above'], asServed: 'cooked beans, mound', footprint: { 'black-beans': [7.5, 7, HALF_CUP] }, ref: 'confident' },
  { visual: 'lentils', ids: ['lentils'], tray: ['adapt', 'lentils', 'recolor the set\'s red lentils to cooked brown'], plate: ['adapt', 'lentils', 'cooked, softer mound'], asServed: 'cooked brown lentils, mound', footprint: { 'lentils': [7.5, 7, HALF_CUP] }, ref: 'confident' },
  { visual: 'tofu', ids: ['tofu'], tray: ['as-is', 'tofu'], plate: ['reorient', 'tofu'], asServed: 'cubes', footprint: { 'tofu': [7, 6, '100 g block ≈ 6×6×2.5 cm, cubed'] }, ref: 'confident' },
  { visual: 'hummus', ids: ['hummus'], tray: ['as-is', 'hummus'], plate: ['reorient', 'hummus', 'top-down swirl, no bowl'], asServed: 'swirled dollop', footprint: { 'hummus': [5.5, 5, RAMEKIN] }, ref: 'confident' },
  { visual: 'dal', ids: ['dal'], tray: ['adapt', 'hummus', 'bowl of yellow dal'], plate: ['new', null, 'katori seen from above'], asServed: 'in a small bowl (katori)', footprint: { 'dal': [9, 9, '½ cup in a ~9 cm katori'] }, ref: 'needs-reference' },
  { visual: 'chickpeas', ids: ['chickpeas'], tray: ['adapt', 'beans', 'chickpea shapes and color'], plate: ['adapt', 'beans'], asServed: 'cooked chana, mound', footprint: { 'chickpeas': [7.5, 7, HALF_CUP] }, ref: 'needs-reference' },
  { visual: 'paneer', ids: ['paneer'], tray: ['adapt', 'tofu', 'paneer cubes, warmer white'], plate: ['adapt', 'tofu'], asServed: 'cubes', footprint: { 'paneer': [7, 6, '3 oz ≈ 8 cubes of 2.5 cm'] }, ref: 'needs-reference' },
  { visual: 'chicken-curry', ids: ['chicken-curry'], tray: ['new', 'rice', 'bowl shape from the set'], plate: ['new', null, 'bowl from above'], asServed: 'in a bowl', footprint: { 'chicken-curry': [11, 11, '1 cup in an ~11 cm bowl'] }, ref: 'needs-reference' },

  // ---------- Grains
  { visual: 'oatmeal', ids: ['oatmeal', 'oats'], tray: ['as-is', 'oatmeal-bowl'], plate: ['reorient', 'oatmeal-bowl', 'bowl from above'], asServed: 'in a bowl', footprint: { 'oatmeal': [12, 12, '1 cup in a ~12 cm bowl'], 'oats': [10, 10, '½ cup in a ~10 cm bowl'] }, ref: 'confident' },
  { visual: 'white-toast', ids: ['white-toast', 'white-bread'], tray: ['adapt', 'bread', 'one slice'], plate: ['reorient', 'bread', 'flat slice from above'], asServed: 'one slice', footprint: { 'white-toast': [11, 10, 'sandwich slice ≈ 11×10 cm'], 'white-bread': [11, 10, 'sandwich slice ≈ 11×10 cm'] }, ref: 'confident' },
  { visual: 'wheat-toast', ids: ['wheat-toast', 'whole-wheat-bread'], tray: ['adapt', 'bread', 'one slice, darker crumb'], plate: ['reorient', 'bread'], asServed: 'one slice', footprint: { 'wheat-toast': [11, 10, 'sandwich slice'], 'whole-wheat-bread': [11, 10, 'sandwich slice'] }, ref: 'confident' },
  { visual: 'bagel', ids: ['bagel'], tray: ['as-is', 'bagel'], plate: ['reorient', 'bagel', 'cut halves from above'], asServed: 'sliced in half, cut side up', footprint: { 'bagel': [10, 10, 'medium bagel ≈ 10 cm'] }, ref: 'confident' },
  { visual: 'white-rice', ids: ['white-rice'], tray: ['as-is', 'rice'], plate: ['reorient', 'rice', 'mound, no bowl'], asServed: 'scoop', footprint: { 'white-rice': [8, 7.5, HALF_CUP] }, ref: 'confident' },
  { visual: 'brown-rice', ids: ['brown-rice'], tray: ['adapt', 'rice', 'recolor'], plate: ['reorient', 'rice'], asServed: 'scoop', footprint: { 'brown-rice': [8, 7.5, HALF_CUP] }, ref: 'confident' },
  { visual: 'quinoa', ids: ['quinoa'], tray: ['adapt', 'rice', 'quinoa texture and color'], plate: ['reorient', 'rice'], asServed: 'scoop', footprint: { 'quinoa': [8, 7.5, HALF_CUP] }, ref: 'confident' },
  { visual: 'spaghetti', ids: ['spaghetti', 'pasta'], tray: ['as-is', 'pasta'], plate: ['reorient', 'pasta', 'twirled nest from above'], asServed: 'plain cooked pasta, twirled', footprint: { 'spaghetti': [11, 10, '1 cup cooked twirled'], 'pasta': [8.5, 8, '½ cup cooked'] }, ref: 'confident' },
  { visual: 'corn-tortillas', ids: ['corn-tortillas'], tray: ['new', null], plate: ['new', null], asServed: '2 whole tortillas, stacked with a slight offset (user, 2026-12-14)', footprint: { 'corn-tortillas': [16.5, 15.5, 'two 6 in (15 cm) tortillas, stacked with a slight offset'] }, ref: 'confident' },
  { visual: 'roti', ids: ['roti'], tray: ['new', null], plate: ['new', null], asServed: '2 roti, folded into quarters', footprint: { 'roti': [11, 10, '15 cm roti folded in quarters, two overlapped'] }, ref: 'needs-reference' },
  { visual: 'naan', ids: ['naan'], tray: ['new', null], plate: ['new', null], asServed: 'one piece, folded in half to save space (user, 2026-12-14)', footprint: { 'naan': [12, 10, '20×12 cm naan folded in half'] }, ref: 'needs-reference' },
  { visual: 'paratha', ids: ['paratha'], tray: ['new', null], plate: ['new', null], asServed: 'one paratha, folded in half', footprint: { 'paratha': [17, 9, '17 cm round folded in half'] }, ref: 'needs-reference' },
  { visual: 'idli', ids: ['idli'], tray: ['new', null], plate: ['new', null], asServed: '2 idli', footprint: { 'idli': [14, 7, 'idli ≈ 7 cm across, two side by side'] }, ref: 'needs-reference' },
  { visual: 'dosa', ids: ['dosa'], tray: ['new', null], plate: ['new', null], asServed: 'one plain dosa, folded into a half-moon to save space (user, 2026-12-14)', footprint: { 'dosa': [14, 8, '~25 cm dosa folded over twice'] }, ref: 'needs-reference' },
  { visual: 'upma', ids: ['upma'], tray: ['new', 'rice', 'bowl shape from the set'], plate: ['new', null], asServed: 'mound', footprint: { 'upma': [11, 10, '1 cup mound'] }, ref: 'needs-reference' },

  // ---------- Vegetables
  { visual: 'baked-potato', ids: ['baked-potato'], tray: ['as-is', 'potato'], plate: ['reorient', 'potato', 'split open from above'], asServed: 'split open, skin on (skin is eaten)', footprint: { 'baked-potato': [11, 7, 'medium potato ≈ 11×7 cm'] }, ref: 'confident' },
  { visual: 'mashed-potatoes', ids: ['mashed-potatoes'], tray: ['adapt', 'oatmeal-bowl', 'bowl of mash'], plate: ['new', null], asServed: 'scoop', footprint: { 'mashed-potatoes': [8, 7.5, HALF_CUP] }, ref: 'confident' },
  { visual: 'sweet-potato', ids: ['sweet-potato'], tray: ['adapt', 'potato', 'recolor and elongate'], plate: ['reorient', 'potato', 'baked, split open'], asServed: 'baked, split open', footprint: { 'sweet-potato': [12, 6, 'medium sweet potato ≈ 12×6 cm'] }, ref: 'confident' },
  { visual: 'french-fries', ids: ['french-fries'], tray: ['as-is', 'french-fries'], plate: ['reorient', 'french-fries', 'loose pile, no carton'], asServed: 'loose pile', footprint: { 'french-fries': [12, 9, 'medium serving ≈ 115 g'] }, ref: 'confident' },
  { visual: 'broccoli', ids: ['broccoli'], tray: ['as-is', 'broccoli'], plate: ['reorient', 'broccoli', 'florets from above'], asServed: 'florets', footprint: { 'broccoli': [11, 9, '1 cup florets'] }, ref: 'confident' },
  { visual: 'green-beans', ids: ['green-beans'], tray: ['adapt', 'peas', 'pod shape, no peas'], plate: ['new', null], asServed: 'cooked beans, bundle', footprint: { 'green-beans': [12, 7, 'beans ≈ 10–12 cm long, 1 cup'] }, ref: 'confident' },
  { visual: 'corn-cob', ids: ['corn-cob'], tray: ['as-is', 'corn'], plate: ['reorient', 'corn', 'husked ear lying flat'], asServed: 'husk and silk off', footprint: { 'corn-cob': [17, 5, 'medium ear ≈ 17 cm'] }, ref: 'confident' },
  { visual: 'carrots', ids: ['baby-carrots', 'carrots'], tray: ['as-is', 'carrot'], plate: ['new', 'carrot', 'baby carrots, no tops'], asServed: 'baby carrots, no greens', footprint: { 'baby-carrots': [8, 7, '8 baby carrots ≈ 6×1.8 cm each'], 'carrots': [7, 6, '½ cup'] }, ref: 'confident' },
  { visual: 'salad', ids: ['lettuce'], tray: ['as-is', 'salad'], plate: ['reorient', 'salad', 'leaves from above, no bowl'], asServed: 'loose leaves, piled compactly (user, 2026-12-14)', footprint: { 'lettuce': [12, 10, '2 cups leaves, heaped high rather than spread'] }, ref: 'confident' },
  { visual: 'cherry-tomatoes', ids: ['cherry-tomatoes'], tray: ['adapt', 'tomato', 'small, clustered'], plate: ['new', 'tomato', 'halved'], asServed: 'halved, no stems', footprint: { 'cherry-tomatoes': [7, 6, '½ cup ≈ 5 tomatoes of 2.5 cm'] }, ref: 'confident' },
  { visual: 'red-pepper-strips', ids: ['bell-pepper'], tray: ['adapt', 'bell-pepper', 'recolor red'], plate: ['new', null], asServed: 'strips, no stem or seeds', footprint: { 'bell-pepper': [11, 7, '1 cup strips'] }, ref: 'confident' },
  { visual: 'pepper-strips', ids: ['bell-peppers'], tray: ['as-is', 'bell-pepper'], plate: ['new', null], asServed: 'mixed-color strips, no stem or seeds', footprint: { 'bell-peppers': [11, 7, '1 cup strips'] }, ref: 'confident' },
  { visual: 'vegetable-curry', ids: ['vegetable-curry'], tray: ['new', 'rice', 'bowl shape from the set'], plate: ['new', null, 'bowl from above'], asServed: 'in a bowl', footprint: { 'vegetable-curry': [11, 11, '1 cup in an ~11 cm bowl'] }, ref: 'needs-reference' },
  { visual: 'okra', ids: ['okra'], tray: ['new', 'chili-pepper', 'pod shape ref'], plate: ['new', null], asServed: 'cooked rounds (bhindi)', footprint: { 'okra': [8, 7, '½ cup cooked'] }, ref: 'needs-reference' },
  { visual: 'green-peas', ids: ['green-peas'], tray: ['as-is', 'peas'], plate: ['adapt', 'peas', 'shelled peas only'], asServed: 'shelled', footprint: { 'green-peas': [7.5, 7, HALF_CUP] }, ref: 'confident' },
  { visual: 'cooked-spinach', ids: ['cooked-spinach'], tray: ['adapt', 'spinach', 'wilted'], plate: ['new', null], asServed: 'wilted mound', footprint: { 'cooked-spinach': [7.5, 7, HALF_CUP] }, ref: 'confident' },
  { visual: 'spinach', ids: ['spinach'], tray: ['as-is', 'spinach'], plate: ['reorient', 'spinach', 'loose leaves'], asServed: 'loose leaves, no stems', footprint: { 'spinach': [11, 9, '1 cup raw leaves'] }, ref: 'confident' },
  { visual: 'kale', ids: ['kale'], tray: ['as-is', 'kale'], plate: ['reorient', 'kale', 'chopped leaves, no stems'], asServed: 'chopped, no stems', footprint: { 'kale': [11, 9, '1 cup chopped'] }, ref: 'confident' },

  // ---------- Fruit
  { visual: 'banana', ids: ['banana'], tray: ['as-is', 'banana'], plate: ['new', null], asServed: 'peeled, sliced into medallions (user, 2026-12-14)', footprint: { 'banana': [9, 7, 'medium banana ≈ 18 coins'] }, ref: 'confident' },
  { visual: 'apple', ids: ['apple'], tray: ['as-is', 'apple'], plate: ['new', null], asServed: 'cored, sliced wedges', footprint: { 'apple': [10, 8, 'medium apple in 8 wedges'] }, ref: 'confident' },
  { visual: 'orange', ids: ['orange'], tray: ['as-is', 'orange'], plate: ['new', 'orange', 'segments'], asServed: 'peeled segments (user, 2026-12-14)', footprint: { 'orange': [9, 8, 'medium orange ≈ 10 segments'] }, ref: 'confident' },
  { visual: 'blueberries', ids: ['blueberries'], tray: ['as-is', 'blueberry'], plate: ['adapt', 'blueberry', 'no leaves, loose pile'], asServed: 'loose, no leaves', footprint: { 'blueberries': [10, 9, '1 cup'] }, ref: 'confident' },
  { visual: 'strawberries', ids: ['strawberries'], tray: ['as-is', 'strawberry'], plate: ['new', 'strawberry', 'hulled halves'], asServed: 'hulled, halved', footprint: { 'strawberries': [10, 9, '1 cup halves'] }, ref: 'confident' },
  { visual: 'grapes', ids: ['grapes'], tray: ['as-is', 'grapes'], plate: ['adapt', 'grapes', 'off the stem'], asServed: 'off the stem', footprint: { 'grapes': [10, 9, '1 cup'] }, ref: 'confident' },
  { visual: 'mixed-berries', ids: ['berries'], tray: ['new', 'blueberry', 'composite of blueberry, raspberry, strawberry'], plate: ['new', null], asServed: 'hulled, loose mix', footprint: { 'berries': [8, 7, '½ cup'] }, ref: 'confident' },
  { visual: 'mango', ids: ['mango'], tray: ['as-is', 'mango'], plate: ['new', null], asServed: 'peeled cubes, no pit', footprint: { 'mango': [10, 8, '1 cup pieces'] }, ref: 'confident' },
  { visual: 'orange-juice', ids: ['orange-juice', 'fruit-juice'], tray: ['as-is', 'juice'], plate: ['caddy', null, 'no plate portion: its tray icon, smaller, stacked in the drinks caddy beside the plate'], asServed: 'glass', beside: true, footprint: { 'orange-juice': [7.5, 7.5, GLASS], 'fruit-juice': [7.5, 7.5, GLASS] }, ref: 'confident' },

  // ---------- Dairy
  { visual: 'greek-yogurt', ids: ['greek-yogurt'], tray: ['as-is', 'greek-yogurt'], plate: ['reorient', 'greek-yogurt', 'bowl from above'], asServed: 'in a small bowl, no cup', footprint: { 'greek-yogurt': [9, 9, '6 oz in a ~9 cm bowl'] }, ref: 'confident' },
  { visual: 'fruit-yogurt', ids: ['fruit-yogurt'], tray: ['adapt', 'granola-and-yogurt', 'no granola, pink'], plate: ['new', null], asServed: 'in a small bowl, no cup', footprint: { 'fruit-yogurt': [9, 9, '6 oz in a ~9 cm bowl'] }, ref: 'confident' },
  { visual: 'milk', ids: ['milk'], tray: ['as-is', 'glass-of-milk'], plate: ['caddy', null, 'no plate portion: its tray icon, smaller, stacked in the drinks caddy beside the plate'], asServed: 'glass', beside: true, footprint: { 'milk': [7.5, 7.5, GLASS] }, ref: 'confident' },
  { visual: 'cheddar', ids: ['cheddar'], tray: ['adapt', 'semi-hard-cheese', 'recolor orange'], plate: ['new', null], asServed: '2 slices', footprint: { 'cheddar': [6, 5, '1 oz ≈ two 5 cm slices'] }, ref: 'confident' },
  { visual: 'string-cheese', ids: ['string-cheese'], tray: ['new', null], plate: ['new', null], asServed: 'one stick, unwrapped', footprint: { 'string-cheese': [15, 2.5, 'stick ≈ 15 cm'] }, ref: 'confident' },
  { visual: 'cottage-cheese', ids: ['cottage-cheese'], tray: ['adapt', 'greek-yogurt', 'curd texture'], plate: ['new', null], asServed: 'scoop', footprint: { 'cottage-cheese': [8, 7.5, HALF_CUP] }, ref: 'confident' },
  { visual: 'dahi', ids: ['dahi'], tray: ['adapt', 'greek-yogurt', 'katori'], plate: ['new', null, 'katori from above'], asServed: 'in a katori', footprint: { 'dahi': [8.5, 8.5, '½ cup in a katori'] }, ref: 'needs-reference' },
  { visual: 'ice-cream', ids: ['ice-cream'], tray: ['as-is', 'ice-cream'], plate: ['new', null], asServed: 'scoop in a small bowl, no cone', footprint: { 'ice-cream': [8, 8, '½ cup scoop'] }, ref: 'confident' },
  { visual: 'american-cheese', ids: ['processed-cheese'], tray: ['new', null], plate: ['new', null], asServed: 'one slice, no wrapper', footprint: { 'processed-cheese': [8.5, 8.5, 'slice ≈ 8.5 cm square'] }, ref: 'confident' },

  // ---------- Fats, toppings and spreads
  { visual: 'butter', ids: ['butter'], tray: ['as-is', 'butter'], plate: ['reorient', 'butter', 'one pat'], asServed: 'one pat', footprint: { 'butter': [3.5, 3, '1 tbsp pat'] }, ref: 'confident' },
  { visual: 'margarine', ids: ['margarine'], tray: ['new', 'butter', 'tub'], plate: ['new', null], asServed: 'soft swirl', footprint: { 'margarine': [3.5, 3.5, '1 tbsp'] }, ref: 'confident' },
  { visual: 'ghee', ids: ['ghee'], tray: ['as-is', 'ghee-butter'], plate: ['new', null], asServed: 'small spoonful', footprint: { 'ghee': [3, 3, '1 tsp (smallest item; may need a size floor)'] }, ref: 'confident' },
  { visual: 'peanut-butter', ids: ['peanut-butter'], tray: ['adapt', 'ghee-butter', 'jar, PB label'], plate: ['new', null], asServed: 'in a ramekin', footprint: { 'peanut-butter': [5.5, 5.5, RAMEKIN] }, ref: 'confident' },
  { visual: 'cream-cheese', ids: ['cream-cheese'], tray: ['as-is', 'cream-cheese'], plate: ['new', null], asServed: 'dollop', footprint: { 'cream-cheese': [4, 3.5, '1 tbsp'] }, ref: 'confident' },
  { visual: 'avocado', ids: ['avocado'], tray: ['as-is', 'avocado'], plate: ['new', null], asServed: 'peeled, pitted, sliced fan', footprint: { 'avocado': [9, 6, '½ medium avocado'] }, ref: 'confident' },
  { visual: 'almonds', ids: ['almonds'], tray: ['as-is', 'almond'], plate: ['adapt', 'almond', 'loose pile'], asServed: 'loose pile', footprint: { 'almonds': [6.5, 5.5, '1 oz = 23 nuts'] }, ref: 'confident' },
  { visual: 'walnuts', ids: ['walnuts'], tray: ['as-is', 'walnut'], plate: ['adapt', 'walnut', 'shelled halves'], asServed: 'shelled halves', footprint: { 'walnuts': [7, 6, '1 oz = 14 halves'] }, ref: 'confident' },
  { visual: 'ranch', ids: ['ranch'], tray: ['new', null, 'bottle'], plate: ['new', null], asServed: 'in a ramekin', footprint: { 'ranch': [5.5, 5.5, RAMEKIN] }, ref: 'confident' },
  { visual: 'italian-dressing', ids: ['italian-dressing'], tray: ['new', null, 'cruet'], plate: ['new', null], asServed: 'in a ramekin', footprint: { 'italian-dressing': [5.5, 5.5, RAMEKIN] }, ref: 'confident' },
  { visual: 'salsa', ids: ['salsa'], tray: ['new', null, 'jar'], plate: ['new', null], asServed: 'in a ramekin', footprint: { 'salsa': [5.5, 5.5, RAMEKIN] }, ref: 'confident' },
  { visual: 'jam', ids: ['jam'], tray: ['adapt', 'jam-and-honey', 'one jar'], plate: ['new', null], asServed: 'spoonful', footprint: { 'jam': [4.5, 4, '1 tbsp'] }, ref: 'confident' },
  { visual: 'olive-oil', ids: ['olive-oil'], tray: ['new', null, 'bottle'], plate: ['new', null], asServed: 'small dish', footprint: { 'olive-oil': [5, 5, '1 tbsp in a dipping dish'] }, ref: 'confident' },
  { visual: 'vegetable-oil', ids: ['vegetable-oil'], tray: ['new', null, 'bottle'], plate: ['new', null], asServed: 'small dish', footprint: { 'vegetable-oil': [5, 5, '1 tbsp in a dipping dish'] }, ref: 'confident' },
  { visual: 'fish-oil', ids: ['fish-oil'], tray: ['new', null, 'bottle'], plate: ['new', null], asServed: 'small dish', footprint: { 'fish-oil': [5, 5, '1 tbsp in a dipping dish'] }, ref: 'confident' },

  // ---------- Snacks, treats and drinks
  { visual: 'potato-chips', ids: ['potato-chips'], tray: ['as-is', 'chips'], plate: ['new', null], asServed: 'loose chips, no bag', footprint: { 'potato-chips': [10, 8, '1 oz ≈ 15 chips'] }, ref: 'confident' },
  { visual: 'cookie', ids: ['cookies'], tray: ['as-is', 'cookie'], plate: ['as-is', 'cookie'], asServed: 'one cookie', footprint: { 'cookies': [7.5, 7.5, 'medium cookie ≈ 7.5 cm'] }, ref: 'confident' },
  { visual: 'granola-bar', ids: ['granola-bar'], tray: ['new', null], plate: ['new', null], asServed: 'unwrapped', footprint: { 'granola-bar': [10, 3.5, 'bar ≈ 10×3.5 cm'] }, ref: 'confident' },
  { visual: 'cola', ids: ['cola', 'soda'], tray: ['adapt', 'soda-bottle', 'cola color'], plate: ['caddy', null, 'no plate portion: its tray icon, smaller, stacked in the drinks caddy beside the plate'], asServed: 'poured into a glass, no can', beside: true, footprint: { 'cola': [8, 8, '12 fl oz glass'], 'soda': [8, 8, '12 fl oz glass'] }, ref: 'confident' },
  { visual: 'chai', ids: ['chai'], tray: ['adapt', 'tea', 'milky chai'], plate: ['caddy', null, 'no plate portion: its tray icon, smaller, stacked in the drinks caddy beside the plate'], asServed: 'cup', beside: true, footprint: { 'chai': [8, 8, '1 cup'] }, ref: 'needs-reference' },
  { visual: 'samosa', ids: ['samosa'], tray: ['as-is', 'samosa'], plate: ['reorient', 'samosa', 'one, no basket'], asServed: 'one samosa', footprint: { 'samosa': [10, 8, 'samosa ≈ 10 cm per side'] }, ref: 'confident' },
  { visual: 'pakora', ids: ['pakora'], tray: ['new', null], plate: ['new', null], asServed: '4 fritters', footprint: { 'pakora': [9, 8, '4 pakoras ≈ 4–5 cm each'] }, ref: 'needs-reference' },
  { visual: 'gummy-bears', ids: ['candy'], tray: ['as-is', 'gummy-bears'], plate: ['adapt', 'gummy-bears', 'loose, flat'], asServed: '10 pieces, loose', footprint: { 'candy': [7, 6, '10 pieces'] }, ref: 'confident' },
];

export const PLATE_CM = 25; // the game plate, rim to rim (PlateView.jsx)

// ---------- How each food grows on the plate (plan: nest-react-app/docs/plate-builder-portion-scaling.md)
// One group per food; more servings make that group bigger in the way the
// real food piles up. kind:
//   mound     amorphous heap: spreads a little, mostly gets taller
//   scatter   countable loose pieces packed into one cluster
//   bundle    long items lying parallel: the bundle widens across (the drawing's height axis)
//   shingle   overlapping slices: the row lengthens (the drawing's width axis)
//   stack     thin flat things piled with offset edges
//   main      large "main event" whole items: each serving is another whole item, nested beside the others (user, 2026-12-15)
//   discrete  small whole items set touching each other
//   container bowl or ramekin: the bowl gets bigger
//   condiment dollop or spread: gets bigger, sits next to a host food
// perServing: piece count when the servingSize names one (drawn count = qty × perServing).
// host: visuals a condiment sits beside when they're on the plate.
// zone (optional): overrides the category's plate-method zone; starchy
//   vegetables go with grains and starches.
export const GROWTH = {
  'scrambled-eggs': { kind: 'mound' }, 'hard-boiled-egg': { kind: 'discrete', perServing: 2 },
  'chicken-breast': { kind: 'main' }, salmon: { kind: 'main' }, 'canned-tuna': { kind: 'mound' },
  'beef-patty': { kind: 'main' }, bacon: { kind: 'bundle', perServing: 3 }, 'deli-turkey': { kind: 'shingle', perServing: 3 },
  'deli-ham': { kind: 'shingle' }, 'black-beans': { kind: 'mound' }, lentils: { kind: 'mound' }, tofu: { kind: 'scatter' },
  hummus: { kind: 'condiment', host: ['carrots', 'red-pepper-strips', 'pepper-strips'] },
  dal: { kind: 'container' }, chickpeas: { kind: 'mound' }, paneer: { kind: 'scatter' }, 'chicken-curry': { kind: 'container' },
  oatmeal: { kind: 'container' }, 'white-toast': { kind: 'shingle' }, 'wheat-toast': { kind: 'shingle' },
  bagel: { kind: 'discrete', perServing: 2 }, 'white-rice': { kind: 'mound' }, 'brown-rice': { kind: 'mound' },
  quinoa: { kind: 'mound' }, spaghetti: { kind: 'mound' }, 'corn-tortillas': { kind: 'stack', perServing: 2 },
  roti: { kind: 'stack', perServing: 2 }, naan: { kind: 'stack' }, paratha: { kind: 'stack' },
  idli: { kind: 'discrete', perServing: 2 }, dosa: { kind: 'stack' }, upma: { kind: 'mound' },
  'baked-potato': { kind: 'main', zone: 'carb' }, 'mashed-potatoes': { kind: 'mound', zone: 'carb' },
  'sweet-potato': { kind: 'main', zone: 'carb' }, 'french-fries': { kind: 'scatter', zone: 'carb' },
  broccoli: { kind: 'scatter' }, 'green-beans': { kind: 'bundle' }, 'corn-cob': { kind: 'main', zone: 'carb' },
  carrots: { kind: 'scatter' }, salad: { kind: 'mound' }, 'cherry-tomatoes': { kind: 'scatter' },
  'red-pepper-strips': { kind: 'bundle' }, 'pepper-strips': { kind: 'bundle' }, 'vegetable-curry': { kind: 'container' },
  okra: { kind: 'scatter' }, 'green-peas': { kind: 'mound', zone: 'carb' }, 'cooked-spinach': { kind: 'mound' },
  spinach: { kind: 'mound' }, kale: { kind: 'mound' },
  banana: { kind: 'shingle' }, apple: { kind: 'shingle' }, orange: { kind: 'scatter' }, blueberries: { kind: 'scatter' },
  strawberries: { kind: 'scatter' }, grapes: { kind: 'scatter' }, 'mixed-berries': { kind: 'scatter' }, mango: { kind: 'scatter' },
  'greek-yogurt': { kind: 'container' }, 'fruit-yogurt': { kind: 'container' }, cheddar: { kind: 'shingle', perServing: 2 },
  'string-cheese': { kind: 'bundle' }, 'cottage-cheese': { kind: 'mound' }, dahi: { kind: 'container' },
  'ice-cream': { kind: 'container' }, 'american-cheese': { kind: 'stack' },
  butter: { kind: 'discrete', host: ['white-toast', 'wheat-toast', 'bagel', 'baked-potato', 'sweet-potato', 'roti', 'corn-cob'] },
  margarine: { kind: 'condiment', host: ['white-toast', 'wheat-toast', 'bagel', 'baked-potato', 'roti'] },
  ghee: { kind: 'condiment', host: ['roti', 'paratha', 'dal', 'white-rice'] },
  'peanut-butter': { kind: 'container', host: ['white-toast', 'wheat-toast', 'apple', 'banana'] },
  'cream-cheese': { kind: 'condiment', host: ['bagel'] }, avocado: { kind: 'shingle' },
  almonds: { kind: 'scatter' }, walnuts: { kind: 'scatter' },
  ranch: { kind: 'container', host: ['salad', 'carrots', 'red-pepper-strips', 'pepper-strips'] },
  'italian-dressing': { kind: 'container', host: ['salad'] }, salsa: { kind: 'container', host: ['corn-tortillas'] },
  jam: { kind: 'condiment', host: ['white-toast', 'wheat-toast'] }, 'olive-oil': { kind: 'container', host: ['salad'] },
  'vegetable-oil': { kind: 'container' }, 'fish-oil': { kind: 'container' },
  'potato-chips': { kind: 'scatter' }, cookie: { kind: 'stack' }, 'granola-bar': { kind: 'bundle' },
  samosa: { kind: 'discrete' }, pakora: { kind: 'scatter', perServing: 4 }, 'gummy-bears': { kind: 'scatter', perServing: 10 },
};

// Foods that step by ½ serving (user, 2026-12-15), matched against each game
// food's servingSize because one id can have different servings in each level
// (white-rice is 1 cup in one level, ½ cup in the other).
//   big whole items people routinely split | servings of exactly 2 pieces (½ = 1 piece)
//   1-cup servings where half is a normal portion | 8 fl oz juice (½ = 4 fl oz)
const ANY = /./, TWO = /^2 /, CUP = /^1 cup/;
export const HALF_STEP = {
  'baked-potato': ANY, 'sweet-potato': ANY, 'corn-cob': ANY, bagel: ANY, naan: ANY, paratha: ANY, dosa: ANY, banana: ANY,
  idli: TWO, roti: TWO, 'corn-tortillas': TWO, cookie: TWO,
  'white-rice': CUP, 'brown-rice': CUP, quinoa: CUP, spaghetti: CUP, oatmeal: CUP, upma: CUP,
  'chicken-curry': CUP, 'vegetable-curry': CUP, mango: CUP, grapes: CUP, blueberries: CUP, strawberries: CUP,
  'orange-juice': /8 fl oz/,
};

// Some ids have a different serving in each level but one drawing. The
// drawing is one serving as its footprint describes; this says how many
// drawn servings another servingSize is (rice: drawn ½ cup, so "1 cup" = 2).
// Each such serving gets its own exact drawings (amounts.mjs), so a count in
// the label matches the pieces drawn: bacon "2 slices" = 2 of the 3 drawn
// strips; baby carrots "about 8" = 8 of the 5 drawn per ½ cup. (Butter's one
// drawn pat stands for "1 pat" and "1 tbsp" alike: the label counts one piece.)
export const SERVING_MULT = {
  'white-rice': { '1 cup cooked': 2 }, 'brown-rice': { '1 cup cooked': 2 }, quinoa: { '1 cup cooked': 2 },
  cookies: { '2 cookies': 2 }, avocado: { '1/4 avocado': 0.5 }, bacon: { '2 slices': 2 / 3 },
  'baby-carrots': { 'about 8': 8 / 5 },
};
