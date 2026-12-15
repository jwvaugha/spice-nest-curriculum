// The amount a food's servings add up to, in the words of its serving size:
// "1 medium ear" × ½ → "½ medium ear", × 1½ → "1½ medium ears";
// "2 tortillas" × ½ → "1 tortilla"; "1 cup (8 fl oz)" × 2 → "2 cups (16 fl oz)".
//
// A serving size is: [about] NUMBER WORDS [, note] [(more)].
// - NUMBER is multiplied by the servings and written with ½ ¼ ¾ glyphs.
// - In WORDS, the first counted noun agrees with the new number; units
//   (oz, tbsp…) and adjectives (medium…) don't change.
// - Numbers inside the parentheses are multiplied too (not percentages);
//   the note after a comma is left alone.
// Every word must be known, so a new serving size that this can't phrase
// correctly fails loudly (scripts/plate-builder-art/check-amounts.mjs checks
// them all) instead of showing broken grammar.

// singular → plural for counted nouns
const NOUNS = {
  cup: 'cups', slice: 'slices', strip: 'strips', tortilla: 'tortillas', egg: 'eggs',
  idli: 'idli', pakora: 'pakoras', cookie: 'cookies', piece: 'pieces', pat: 'pats',
  paratha: 'parathas', samosa: 'samosas', bar: 'bars', stick: 'sticks', ear: 'ears',
  container: 'containers', can: 'cans', order: 'orders', serving: 'servings', bag: 'bags',
  avocado: 'avocados', nut: 'nuts',
};
const PLURAL_TO_SINGULAR = Object.fromEntries(Object.entries(NOUNS).map(([s, p]) => [p, s]));
// words that never change with the number
const FIXED = new Set(['oz', 'fl', 'tbsp', 'tsp', 'g', 'medium', 'large', 'small', 'cooked', 'drained', 'lean']);

// Serving sizes that read badly once multiplied, rephrased once here.
const REPHRASE = {
  '1 cup pieces': '1 cup, in pieces', // not "2 cups pieces"
  '1 oz bag': '1 bag (1 oz)', // not "2 oz bag"
};

const GLYPH = { 0.125: '⅛', 0.25: '¼', 0.333: '⅓', 0.375: '⅜', 0.5: '½', 0.625: '⅝', 0.667: '⅔', 0.75: '¾', 0.875: '⅞' };

export function formatNumber(x) {
  const whole = Math.floor(x + 1e-9);
  const frac = Math.round((x - whole) * 1000) / 1000;
  if (!frac) return String(whole);
  if (GLYPH[frac]) return `${whole || ''}${GLYPH[frac]}`;
  return String(Math.round(x * 10) / 10);
}

const parseNumber = (s) => (s.includes('/') ? s.split('/').reduce((a, b) => +a / +b) : +s);

// Make the words agree with amount x. Only the first counted noun changes.
function agree(words, x, servingSize) {
  let done = false;
  return words
    .map((w) => {
      const lw = w.toLowerCase();
      if (FIXED.has(lw)) return w;
      const singular = NOUNS[lw] ? lw : PLURAL_TO_SINGULAR[lw];
      if (!singular) throw new Error(`servingAmount: unknown word "${w}" in "${servingSize}"`);
      if (done) return w;
      done = true;
      return x > 1 + 1e-9 ? NOUNS[singular] : singular;
    })
    .join(' ');
}

const SHAPE = /^(about )?(\d+(?:\.\d+)?|\d+\/\d+)(?: ([^,(]*?))?\s*(,[^(]*)?(\([^)]*\))?$/;

// The amount `servings` of this food add up to. servings = 1 gives the
// serving size itself, tidied (½ glyphs, consistent phrasing).
export function servingAmount(servingSize, servings = 1) {
  const src = REPHRASE[servingSize] || servingSize;
  const m = SHAPE.exec(src.trim());
  if (!m) throw new Error(`servingAmount: can't read "${servingSize}"`);
  const [, about = '', num, words = '', note = '', paren = ''] = m;
  const x = parseNumber(num) * servings;
  let out = `${about}${formatNumber(x)}`;
  if (words) out += ` ${agree(words.trim().split(/\s+/), x, servingSize)}`;
  if (note) out += note.trimEnd();
  if (paren) {
    const inner = paren.slice(1, -1).replace(/(\d+(?:\.\d+)?)(?!\d*%)(\s+([a-z]+))?/gi, (all, n, sp, w) => {
      const y = +n * servings;
      return `${formatNumber(y)}${w ? ` ${agree([w], y, servingSize)}` : ''}`;
    });
    out += ` (${inner})`;
  }
  return out;
}
