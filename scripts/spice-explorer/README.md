# Spice Explorer data

`src/spice-explorer/spices.generated.json` (77 spices) is generated from the reference files in `../Resources/Spices and herbs information/`. Don't edit it by hand.

```
python3 -I scripts/spice-explorer/build_spices.py
```

It prints a facet audit table and exits non-zero if any row is missing a field, has an unmapped PDF glyph, or has pairings that aren't in the usual five-group form.

## Sources and precedence

- **`Ai_Generated_with_json/json/*.json`** (30 files, Nov 2026): used whenever a spice has one. They're newer, already structured, and their references carry URLs.
- **Top-level `*_reference.pdf`** (Oct 2026): every other spice (47). Parsed with `pdftotext -layout`. Rows are separated by blank lines, and the label column is found from the known row labels. A PDF without a `Name` row uses its title line.
- The `Ai_Generated_with_json/*.pdf` files are print versions of the JSON and aren't read.

Text is copied verbatim. The only cleanup removes PDF-export debris: ChatGPT citation chips (`Plants of the W… +1`), the chat preamble (`Absolutely. Here is…`), the `Primary name:` prefix, leading reference numbers, and line-wrap joins. Two Turkish letters that pdftotext can't map are restored in `GLYPH_FIXES` (Şanlıurfa, İsot).

## Decisions (flag to the content owner)

- **Superseded PDFs** (`SUPERSEDED_PDFS`): `cardamom_reference.pdf` → `cardamon.json`, `chamomile_reference.pdf` → `german_chamomile.json` + `roman_chamomile.json`, `amchur_reference.pdf` → `amchur_mango.json`.
- **Corrections** (`CORRECTIONS`): `cardamon.json` names the spice "Cardamon". It's shown as "Cardamom" with id `cardamom`.
- **Likely duplicates kept as two entries** because the sources list them separately: Amchoor / Amchur (Mango) (both *Mangifera indica*), Ehuru / African Nutmeg (both *Monodora myristica*), Dawadawa / Iru (both *Parkia biglobosa*), Caraway / Caraway Seeds, Nigella / Charnushka.

## Derived facets

The filters (Type, Flavor, Cuisine) are **derived by keyword matching** from the copied text, not written by anyone. The rules are at the top of the facet section in `build_spices.py`; check changes against the audit table.
- **Type:** Spice / Herb / Seasoning (blend, condiment, mineral, flavoring, salt) from "Spice or herb". A row can be several. No match → Other (only Curcumin, "Bioactive compound").
- **Flavor:** the design's five tastes, matched in the Flavor text after removing negated clauses ("Not sweet, sour or salty"). Spicy = spicy/hot/heat/peppery/fiery ("pungent" is left out because it usually means aroma). Ten spices match none of the five. They only drop out when the Flavor filter is narrowed.
- **Cuisine:** cuisine adjectives ("Indian") plus place names mapped to them ("Europe" → European), read only from sentences that aren't about where the plant is native, grown or produced.
- **Pairings** are split into the five food groups for the detail table. Every source has all five, so there's no Pairings filter.
- **Medication interactions** aren't derived. 55 of 77 Health texts mention interactions, but often as "interaction data are lacking". 28 name a drug class. Tagging them is a health claim, so it needs RDN review, not keyword matching.

## Legacy data

- **`Resources/SPICE_Database_updated_Anna.xlsx`** (Sept 2026): the team's fuller version of the spreadsheet the Figma cards were bound to. It has 78 spices plus 26 A–Z divider rows. That's our 77 plus Onion and Wild Mint. Its Turmeric row is empty and its data sits on the "Curcumin: Turmeric" row. Most columns are filled for 70–78 spices. It's the only source for shelf life (43 usable pantry values, 12 refrigerated), harvest season (76, general seasons, not US zones), cost (15), and spices that pair with other spices (76). Only 41 rows cite a reference. Its "Countries of Origin" column mixes native range with countries of use. It isn't read by the build yet.
- **The original app** (`ncsa` remote, `main`, May 2025): `public/csv/spices.csv` is an earlier, sparser copy of the same spreadsheet (filled for 25–37 of the 78 rows). Its `public/images/spices/` has 33 photos named by scientific name.
