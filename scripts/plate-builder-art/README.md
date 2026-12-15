# Plate Builder food icons

This pipeline turns the licensed food icon set into Plate Builder art. Each food gets two pieces of art:
- an **upright tray icon**: every icon the same size, standing for the food as a concept;
- a **top-down plate portion**: only the eaten part, drawn in the form the serving size names, and sized to one serving.

The plan was approved on 2026-12-14. The Figma review board is `3893:13118` on the "Icon Production" page, below the set.

| File | What it is |
|---|---|
| `source/` | **Gitignored.** The raw export of the licensed set (Figma `3891:17187` → `icons` `3891:19835`): `all-icons.svg`, one SVG per icon in `icons/<slug>.svg`, and `inventory.json` (name, viewBox, fill counts). Re-export it with the Figma MCP `download_assets` tool (svg) on `3891:19835`, then split it with a headless browser using `getBBox` per top-level group. |
| `style.json` | Style tokens measured from the set: outline `#2D2B29`, 3 units on a ~104-unit icon (2.9%), and 79 palette fills. Every new icon uses only these. |
| `foods.mjs` | The audit spec, the source of truth. It has one row per visual food: game ids, tray and plate buckets plus source icon, an "as served" note, a per-id footprint in cm with its basis, and flags for reference photos and drinks placed beside the plate. |
| `audit.mjs` | Validates `foods.mjs`. Every game id must be covered exactly once, and every source icon must exist. It then writes `../../../docs/plate-builder-icon-audit.md`. |

Run from `nest-react-app/`:

```
node scripts/plate-builder-art/audit.mjs
```

Footprints are drawing estimates for relative size on the 25 cm game plate. They are not nutrition data. `plateSize = width ÷ 25` will replace the per-category `PORTION_WIDTH` in `PlateView.jsx`.
