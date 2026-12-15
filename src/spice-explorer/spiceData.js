// Spice Explorer data. The spice rows are GENERATED: edit the sources in
// Resources/Spices and herbs information/ and re-run
// scripts/spice-explorer/build_spices.py, never spices.generated.json.
import SPICE_ROWS from './spices.generated.json';
import { asset } from '../assetPath';
import { spiceTokens } from '../theme';

// Spices with a real photo in public/images/spice-explorer/<id>.jpg. These
// are the photos on the Figma frame's cards (node 1593:50554); every other
// spice shows the flagged placeholder tile until a photo is supplied.
// Shared photos: the design's one Amchur photo is used for both Amchoor and
// Amchur (Mango), and its Ehuru photo for both Ehuru and African Nutmeg (the
// sources have two entries for each). Its "Chamomille" card (Matricaria
// recutita) is German chamomile. Cilantro and Coriander share one leaf photo
// in Figma itself.
export const PHOTO_IDS = new Set([
  'african-nutmeg', 'alligator-pepper', 'allspice', 'amchoor', 'amchur-mango', 'anise', 'baobab-powder',
  'basil', 'bay-leaf', 'berbere', 'bitter-leaf', 'black-pepper', 'brown-mustard', 'caraway', 'caraway-seeds',
  'cardamom', 'cayenne-pepper', 'chervil', 'chili', 'chinese-chives', 'chives', 'cilantro', 'cinnamon',
  'cloves', 'coriander', 'cumin', 'curcumin', 'dawadawa', 'dill', 'dill-seeds', 'dukkah', 'efinrin', 'ehuru',
  'german-chamomile',
]);

export function photoUrl(spice) {
  return PHOTO_IDS.has(spice.id) ? asset(`/images/spice-explorer/${spice.id}.jpg`) : null;
}

export const SPICES = SPICE_ROWS;

export const SPICES_BY_ID = Object.fromEntries(SPICES.map((s) => [s.id, s]));

// Filter groups, in the Figma panel's order. Type and Flavor keep the
// design's option order; Cuisine is alphabetical (the design shows the
// start of an alphabetical list with its own search box).
// Pairings, Medicinal Interaction, Storage and Brand from the design are
// left out: every source lists all five pairing groups (so that filter
// would never narrow anything), and the sources have no storage or brand
// data. Medication interactions aren't a field: they're mentioned in free
// text in most health_considerations, so a filter would need reviewed tags.
const TYPE_ORDER = ['Spice', 'Herb', 'Seasoning', 'Other'];
const FLAVOR_ORDER = ['Sweet', 'Spicy', 'Sour', 'Bitter', 'Salty'];

function optionsFor(key, order) {
  const present = new Set(SPICES.flatMap((s) => s.facets[key]));
  if (order) return order.filter((o) => present.has(o));
  return [...present].sort((a, b) => a.localeCompare(b));
}

export const FILTER_GROUPS = [
  { key: 'cuisine', label: 'Cuisine', options: optionsFor('cuisine'), searchPlaceholder: 'Search cuisines' },
  { key: 'type', label: 'Type', options: optionsFor('type', TYPE_ORDER) },
  { key: 'flavor', label: 'Flavor', options: optionsFor('flavor', FLAVOR_ORDER) },
];

// A group with every option checked doesn't filter (so spices the derivation
// found no value for, e.g. no named cuisine, still show). Otherwise a spice
// passes when it has at least one checked value. Groups combine with AND.
export function matchesFilters(spice, selected) {
  return FILTER_GROUPS.every(({ key, options }) => {
    const chosen = selected[key];
    if (chosen.size === options.length) return true;
    return spice.facets[key].some((v) => chosen.has(v));
  });
}

export function matchesQuery(spice, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [spice.name, spice.alternate_names, spice.scientific_name].some((t) => t.toLowerCase().includes(q));
}

// The card's label strip is tinted by the type the source names first:
// herb (Global/bgHerb), spice (SPICE-Edu-Orange/25), or a blend/seasoning
// (#fffbeb, the unbound tint on the design's Black Pepper and Cinnamon
// cards; it's not a library variable).
const TONES = {
  Herb: { bg: spiceTokens.herb.bg, primary: spiceTokens.herb.textPrimary, secondary: spiceTokens.herb.textSecondary },
  Spice: { bg: spiceTokens.orange25Card, primary: spiceTokens.neutralA[1200], secondary: spiceTokens.neutralB[700] },
  Seasoning: { bg: '#fffbeb', primary: spiceTokens.neutralA[1200], secondary: spiceTokens.neutralB[700] },
};

export function primaryType(spice) {
  const text = spice.spice_or_herb.toLowerCase();
  const hits = [
    ['Spice', text.search(/\bspice/)],
    ['Herb', text.search(/\bherb/)],
    ['Seasoning', text.search(/\b(blend|seasoning|condiment|mineral|flavoring|salt)\b/)],
  ].filter(([, i]) => i >= 0);
  hits.sort((a, b) => a[1] - b[1]);
  return hits[0]?.[0] ?? 'Seasoning';
}

export function toneFor(spice) {
  return TONES[primaryType(spice)];
}

// Cards and the hover card show just the binomial, as the design does
// ("Ocimum basilicum"); the sources add the authority and family
// ("Ocimum basilicum L., Lamiaceae."), which the detail view keeps.
// A row labelled "Common licorice: Glycyrrhiza glabra…" uses the name after
// the colon. Rows with no binomial (blends, salts: "No botanical scientific
// name — …") show their text up to the first bracket, dash or full stop.
const NOT_A_GENUS = new Set(['Spice', 'Not', 'No', 'Common']);
export function shortScientificName(spice) {
  const text = spice.scientific_name;
  for (const m of text.matchAll(/(?:^|:\s*)([A-Z][a-z]+) ((?:×\s?)?[a-z][a-z-]+)\b/g)) {
    if (!NOT_A_GENUS.has(m[1])) return `${m[1]} ${m[2]}`;
  }
  return text.split(/\s*[(—.:]/)[0];
}

// The hover card's flavor line: the source's first sentence, which is the
// descriptor list ("Warm, earthy, nutty…"), without the negative clauses
// that follow.
export function flavorSummary(spice) {
  return spice.flavor.split(/(?<=\.)\s/)[0];
}
