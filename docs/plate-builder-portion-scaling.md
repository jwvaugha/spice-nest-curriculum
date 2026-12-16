# Plate Builder: how portions grow and where they sit (plan, 2026-12-15)

**Status (2026-12-15, end of day):** built, committed and deployed (live at `#/lab/plate-builder`). Every drawn plate food (72) has its own drawing at each serving amount (rules in §3b, from the user's review). Layout, zones, ½ steps and hosts are live.

User decisions: plate-method zones sized to the plate's contents; a cap of 4 drawn servings with a ×N badge past it; bowls on the plate; "main event" items; ½-step foods start at ½. The ½-step list took the default.

The runtime composition in `PlateView.jsx` remains only as a fallback for foods without per-amount drawings: the 15 regional foods still waiting on reference photos.

## 1. The schema: each food gets a growth kind

Each visual food in `scripts/plate-builder-art/foods.mjs` gets a `growth` field:

```js
growth: {
  kind: 'mound',        // one of the kinds below
  perServing: 3,        // only when the servingSize names a count ("3 slices", "2 idli")
  host: ['white-toast', 'bagel'],   // condiments only: what they sit next to
}
```

`layer` (draw order) and `zone` (plate region) come from `kind` and `category`, so they don't need storing per food. A food can override them if it needs to.

Each kind sets two things:
- how the drawing changes from 1 to N servings;
- how fast the footprint grows. The footprint is linear size × nⁿᵏ, where k is the exponent; area grows ∝ n^2k.

| Kind | What it is physically | Change from 1 to N servings | Linear k | Size at 2 / 3 / 4 servings |
|---|---|---|---|---|
| **mound** | Amorphous food that heaps up: spreads a bit, mostly gets taller | Same pile redrawn wider. Pieces (grains, curds, beans) stay the **same size**, more of them. A height cue grows too: a bigger crown highlight and a deeper shadow crescent. | 0.4 | 1.32 / 1.55 / 1.74 |
| **scatter** | Countable loose pieces, one layer that starts to heap | More pieces packed into one cluster around the same centre: a seeded sunflower/hex pack, with a second layer overlapping once it's dense | 0.45 | 1.37 / 1.64 / 1.87 |
| **bundle** | Long items lying parallel | More items added side by side. The bundle gets **wider across** the items; the length stays the same. | 0.8 across, 0 along | 1.74 / 2.4 / 3.0 across |
| **shingle** | Slices laid overlapping in a row or fan | More slices extend the row or arc. Mostly longer, barely wider. | 0.6 along | 1.5 / 1.9 / 2.3 along |
| **stack** | Thin flat things | Piled on top with a few mm of offset and a slight turn each. The footprint barely changes, so the **edges** carry the count. | 0.05 | ≈ same footprint |
| **main** | Large whole "main event" items (user, 2026-12-15) | Each serving is **another whole item**, laid next to the others and nested with slight overlap, like fillets or ears of corn on a serving plate. The group claims the plate's main area: placed first, in the largest open space. | count | 2 / 3 / 4 whole items |
| **discrete** | Small whole items you'd set down touching | A second item set **against** the first (nested, slightly overlapping), not elsewhere on the plate | grouped | 2 items touching, then 3 in a triangle, then 2×2 |
| **container** | Liquid or wet food that needs a bowl or ramekin | A larger bowl. The bowl's diameter grows with volume. Ice cream adds scoops to the same bowl instead. | 0.33 | 1.26 / 1.44 / 1.59 |
| **condiment** | Small spread or fat | A larger dollop, or for butter one more pat, placed **next to its host food** if that food is on the plate | 0.5 (pats: discrete) | 1.41 / 1.73 / 2 |

Drinks keep the caddy and its count badge, unchanged.

### Classification of the 85 plate foods

| Kind | Foods |
|---|---|
| mound (19) | scrambled eggs, canned tuna, black beans, lentils, chickpeas, white rice, brown rice, quinoa, spaghetti/pasta (nest), upma, mashed potatoes, cooked spinach, green peas, cottage cheese, salad, spinach, kale, hummus\*, oatmeal\*\* |
| scatter (17) | almonds, walnuts, blueberries, grapes, mixed berries, strawberries, cherry tomatoes, mango cubes, orange segments, tofu cubes, paneer cubes, okra rounds, broccoli florets, baby carrots, gummy bears (10/serving), potato chips, french fries, pakora (4/serving) |
| bundle (6) | green beans, red pepper strips, mixed pepper strips, bacon (3 strips/serving), string cheese, granola bar |
| shingle (7) | deli turkey, deli ham, cheddar (2 slices/serving), avocado fan, apple wedges, banana medallions, toast (white, wheat) |
| stack (7) | corn tortillas (2/serving), roti (2/serving), naan, paratha, dosa (folded half-moons), American cheese, cookie |
| main (6) | salmon, chicken breast (each serving another sliced breast), beef patty, baked potato, sweet potato, corn cob |
| discrete (4) | hard-boiled egg (2 halves/serving), samosa, idli (2/serving), bagel (2 halves) |
| container (13) | dal, chicken curry, vegetable curry, oatmeal\*\*, Greek yogurt, fruit yogurt, dahi, ice cream (scoops), peanut butter, ranch, Italian dressing, salsa, olive/vegetable/fish oil (one dish each) |
| condiment (6) | butter (pats), margarine, ghee, cream cheese, jam, hummus\* |

\* Hummus is a dollop. It's a mound alone, but sits beside its hosts (pepper strips, carrots) when they're on the plate.
\*\* Oatmeal is drawn in a bowl, so it's a container. It appears under mound only as a reminder that what's in the bowl is a mound.

**Counted servings must match exactly.** When the `servingSize` names a count (3 bacon strips, 2 idli, 4 pakoras, 10 gummy bears, 2 tortillas, 2 cheddar slices, 2 roti), the drawing shows **qty × that count** pieces. Every other food shows a representative number of pieces, which isn't a claim about how many are in a serving. (1 oz of almonds is about 23 nuts, but we won't pretend the drawing is counted.)

## 2. Placing foods on the plate

**One group per food.** Each food is one positioned group with one click target. It gets one `ButtonBase` labelled e.g. "Green beans, 2 servings. Change servings or remove", and its popover is the existing one. Removing a serving shrinks the group in place.

**The layout engine** is a pure function, `layoutPlate(plate, foods, plateSize) → [{ id, x, y, w, h, rot, z, art }]`, in `src/plate-builder/plateLayout.js`. Because it's pure, the game, the intro thumbnail and the results sheet all draw the same picture from the same plate. It is deterministic, with no randomness at runtime.

1. **Zones sized to the plate's contents** (user, 2026-12-15). Each zone present gets a slice of the plate in proportion to the food it holds. The slices stay in the plate-method arrangement (vegetables left, protein top right, grains and starches bottom right, everything else at the top) and are rotated as close as possible to those spots.
   - A vegetables-only plate uses the whole plate. Adding salmon carves out its corner.
   - Within a zone, the slice is split among its foods in the order they were added. Each food's **anchor** is the centroid of its own sub-slice.
2. **Start every food at its anchor.** There is no greedy placement, so no food takes another's spot. Recomputed on every change, so additions move things gradually instead of reshuffling them.
3. **Relax.** In 120 spring passes, overlapping groups push apart (the smaller one gives way more), each food is pulled back toward its anchor, and anything past the rim slides back in.
4. **Orientation.** Long items (corn, bundles, fillets, fans) tilt continuously so their long side runs along the rim. The tilt fades to none near the centre, so a moving anchor turns a food a little and never flips it. Round groups don't rotate.
5. **Layers.** Draw order is a fixed set of layers:
   - base: tortillas, leaves, rice;
   - mains;
   - loose pieces;
   - containers and condiments.

   So a ramekin sits on top of the salad's edge rather than under it.
6. **Condiment hosts.** A condiment is placed touching its host group, on the side facing the plate's centre, if the host is on the plate. Otherwise it's placed normally. Host pairs:
   - butter and ghee: toast, bagel, potato, roti;
   - cream cheese: bagel;
   - jam and peanut butter: toast;
   - dressings: salad;
   - salsa: tortillas;
   - hummus: peppers and carrots.
7. **Overfull plates.** Once groups together cover about 90% of the well, overlap is allowed and food can spread onto the rim. **Nothing is ever shrunk to fit**, as already decided. An overfull plate is honest feedback.

**Motion.** Position and size changes animate over about 180 ms (`left/top/width/height` transitions). Each add gives a small "grow" pulse, because a mound only gets about 30% wider. Without the pulse, a press can look like it did nothing. Both turn off under `prefers-reduced-motion`.

**Image swaps** between quantity variants would flash blank while the new image loads. So the next variant of every food on the plate is preloaded, and the old image stays until the new one has loaded.

## 2b. Half-serving steps (user, 2026-12-15)

Some foods step by **½ serving** instead of 1. The rule is about how people actually eat them, not about nutrition:

| Rule | Foods that step by ½ | What the half looks like |
|---|---|---|
| **One big whole item that people routinely split** | baked potato, sweet potato, corn cob (half ears are common), bagel (½ bagel), naan, paratha, dosa, banana | One half: a cut potato half, a half ear, one bagel half, a half naan |
| **A serving of exactly 2 pieces** (half = 1 piece) | idli, roti, corn tortillas, cookies (the 2-cookie id) | One piece |
| **A large-volume serving where half is a normal portion choice** | the 1-cup ids of white rice, brown rice, quinoa, spaghetti, oatmeal, upma, chicken curry and vegetable curry; mango, grapes, blueberries and strawberries (1 cup each) | A smaller mound or bowl, from the growth formula at n = 0.5 |
| **Juice** | orange juice and fruit juice (8 fl oz, so ½ = 4 fl oz) | A half-full glass in the caddy |

**No half steps:**
- Meat, fish and eggs. They're the "main" pieces and are already deck-of-cards sized.
- Counted servings of 3 or more (bacon, deli slices, pakora, gummy bears), because half would mean half a piece.
- The ½-cup ids. A quarter cup is too fiddly to judge.
- Condiments and fats (1 tsp–2 tbsp is already the smallest sensible amount).
- Nuts, small berries, cola, milk and chai.

**In code:**
- Each food gets a `step` (0.5 or 1) in the spec, written into the generated data.
- `add` and `change` move by `step`, and minus at `step` removes the food.
- `plateTotals` already multiplies nutrition by qty, so ½ works unchanged.
- Labels read "1½ servings", and the tray stepper shows "1½".
- The art variant is chosen from the amount in half steps. For main and discrete foods, 1½ = one whole item plus the half drawing, composed together.
- `servingCount` and Submit stay as they are, since > 0 is still the rule.
- About 12 foods need one extra "half" drawing. Mounds and bowls need none, because the formula covers n = 0.5.

## 3. Generating the art

The build emits quantity variants, `out/<visual>-plate-q1…q4.svg`. `FOOD_ICONS[id]` gets `plates: [url×4]` and `sizes: [[w,h]×4]` in place of the single `plate`/`plateSize`/`aspect`. Ids that share one look but have different servings (oats ½ cup vs oatmeal 1 cup) pick the variant for **qty × their serving's area ÷ the drawn serving's area**, not qty alone.

Three tiers, cheapest first:

1. **Generic composers in `build.mjs`, no per-food drawing.** These cover **main, discrete, stack, shingle and bundle**: about 35 foods.
   - They take the existing single-serving drawing and lay out copies as `<defs>` plus `<use>` with offsets and rotations. Pieces are reseeded so copies aren't identical.
   - `<use>` keeps file sizes almost flat, so the 12 KB lint cap still holds. The lint needs to allow `<use>`.
2. **Redraw with a quantity, for mound, scatter and container.** These draw functions take a `qty`.
   - Mounds: `pile()` already sizes from the canvas, and its piece count scales with area, so a larger canvas means more pieces of the same size. The height cue scales the crown and the shadow.
   - Scatter foods: their loops move onto a shared `pack(n, rx, ry, seed)` helper in `lib.mjs`.
   - Containers: the bowl is drawn at its new diameter.
3. **Per-food fixes** for anything the generic paths get wrong. Likely candidates: the fries pile, the salad heap and ice-cream scoops.

**Cap.** Drawn variants q½ (half-step foods only) and q1–q4, plus the halves in between (1½, 2½, 3½) for half-step foods. Past four servings the art stays at q4 and a small "×N" badge appears, like the drinks caddy.

**Review.** The icon review page (`#/lab/plate-builder/icons`) gets a q1–q4 strip on each card, so the variants can be reviewed with the same comment tools.

## 3b. Drawing rules for serving amounts (user review, 2026-12-15)

From the user's review of the runtime version. Scaling a drawing made beans, lentils, quinoa grains and outlines grow. Copying a drawing made pepper strips look like repeated blocks. And "½" shrank a whole bagel instead of showing one bagel half. So **every food gets a real drawing per amount**: `plate(W, H, q)` with `quantities: true` (`draw/lib.mjs`: `grow`, `qSeed`, `pileQ`, `scatterPoints`). Amounts are ½ … 4 for ½-step foods, otherwise 1 … 4 (`amounts.mjs`). The rules:

1. **Never scale a drawing.** Pieces (beans, grains, flakes, florets) and the outline (`P`) keep the same size in mm at every amount. More food means **more pieces**, a wider or taller heap, a bigger bowl, another whole item. The canvas (viewBox, in mm) grows to fit.
2. **A fresh arrangement per amount** (`qSeed`). Never repeat a block or a whole sub-drawing in the same orientation. Vary rotation, spacing and overlap the way real pieces fall.
3. **Counts are real.** The q=1 drawing's piece count is one serving; q pieces scale it (½ banana = half the medallions; 1½ cups of strawberries = 1.5× the halves). When the servingSize names a count (3 bacon strips, 2 idli, 4 pakoras, 10 gummy bears), the drawing shows exactly q × that count.
4. **½ is the natural piece, and it's what you get first.** One bagel half, a half ear of corn with a drawn cut end, one split potato half, half a naan. ½-step foods go on the plate at ½ (`stepOf`).
5. **By kind:**
   - **Mound:** heap area ∝ q^0.8 (it gets taller too). Top pieces stay the same size; their count follows the area (`pileQ`).
   - **Collection** (tuna flakes, nuts, berries): more of the same pieces, loosely packed.
   - **Bundle:** more strips at varied, slightly crossing angles.
   - **Shingle:** more slices continuing the overlap.
   - **Stack:** more layers with offset edges.
   - **Main:** another whole item, nested, with its own small rotation and shape variation.
   - **Bowl or ramekin:** the vessel's diameter ∝ q^⅓ with the same rim stroke. Contents keep their piece size. Ice cream adds scoops.

Foods without `quantities: true` fall back to the runtime composition in `PlateView.jsx`.

## 4. Things beyond the brief

These are realism problems that come from the same reasoning:

- **Plate regions.** This is the biggest one; see the zone decision below.
- **Mounds grow upward, not only outward.** Realistic growth looks small (1.32× at 2 servings). The fix is the height cue plus the pulse, not exaggerating the area, which would teach the wrong portion sizes.
- **Stacks hide their count.** Three tortillas look like one from above. Offset edges help; a count badge may also be needed.
- **Things with a host.** Butter, dressing and salsa sit next to or on the food they go with, not loose on the plate.
  - Next step, not in v1: "applied" drawings, such as butter melting on toast or dressing on salad. They're combinatorial, so they'd be added only for the commonest pairs.
- **Mixed dishes.** Curry over rice, and dal next to rice in a thali. Not in v1, noted as a future composition rule.
- **Bowls on a plate.** Is a bowl of oatmeal or curry sitting *on* the plate realistic? Thali-style yes, Western-style it goes beside. This affects the plate's capacity, so it's a decision below.
- **Same look, different serving.** The variant comes from the amount, not the count: 1 cup oatmeal × 1 looks like oats ½ cup × 2.
- **Consistency across screens.** Because the layout is pure, the intro thumbnail, game and results sheet always match.
- **Accessibility.** One labelled target per food, not one per serving. Focus order follows layout order. Motion is reduced on request.
- **Bundle size.** Vite inlines SVGs under 4 KB into the JS as data URIs, and 4× the variants would bloat the bundle. Set `build.assetsInlineLimit` so plate SVGs ship as files.

## 5. Build order

1. **Schema and audit.** Add `growth` to `foods.mjs`. `audit.mjs` checks every visual has a kind, and that every counted servingSize has a matching `perServing`. It also adds columns to the audit doc.
2. **Engine with today's art.** Grouping, one target per food, `layoutPlate`, the motion, and the layers.
   - Growth is temporarily faked with a CSS scale on the q1 art, which thickens outlines slightly.
   - This alone fixes "the second serving appears elsewhere".
   - A node test script (`scripts/plate-builder/layout-check.mjs`) asserts five things: no overlap below 90% fill, every group inside the rim, determinism, insertion stability, and hosts staying adjacent.
3. **Generic composers** for main, discrete, stack, shingle and bundle, plus the lint for `<use>`. Add the half-piece drawings for the half-step foods.
4. **Quantity redraws** for mound, scatter and container, with the `pack()` helper.
5. **Review strip** on the icon review page, then a user review round.
6. **Hosts, the overfull state and badges.**

Checks at each step use Playwright at 1400 and 900 px: add 1→4 servings of one food of each kind and confirm one group per food, sizes within 2% of the formula, nothing outside the rim until 90% fill, no console errors and no overflow.

## 6. Decisions needed

1. **Zones.** Should foods settle into plate-method regions (vegetables ½, protein ¼, grains and starch ¼, everything else near the rim), or just cluster naturally near where they were added?
   - Zones match the Level 2 tip "Fill half your plate with low-calorie vegetables". They make an unbalanced plate *visibly* unbalanced.
   - But they arrange the plate for the learner, which could hide the lesson. Recommendation: zones, because the visual feedback is the point of the game.
2. **Cap.** Four drawn variants plus a "×N" badge past four?
3. **Bowls.** On the plate (thali-like; uses up plate space, which is honest), or beside it in a side zone like the drinks caddy?
4. **Count badges.** None, stacks only, or every group with 2+ servings?
5. **Half steps.** Is the list in §2b right? In particular: should 1-cup rice, quinoa and pasta step by halves while the ½-cup versions don't?
