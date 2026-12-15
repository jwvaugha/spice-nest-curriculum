"""Build the Spice Explorer data file from the spice reference sources.

Usage (from nest-react-app/):
    python3 -I scripts/spice-explorer/build_spices.py

Reads   ../Resources/Spices and herbs information/          (top-level PDFs, Oct 2026)
        ../Resources/Spices and herbs information/Ai_Generated_with_json/json/*.json  (Nov 2026)
Writes  src/spice-explorer/spices.generated.json

Source precedence: the JSON set is newer and already structured (and its
references carry URLs), so a spice with a JSON file uses it. Every other spice
is parsed from its top-level PDF. See README.md for the duplicate decisions.

Text is copied verbatim. The only cleanup is removing PDF-export debris:
ChatGPT citation chips ("Plants of the W… +1"), the chat preamble
("Absolutely. Here is…"), the "Primary name:" prefix and line-wrap joins.
"""
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(os.path.dirname(HERE))
SRC_DIR = os.path.join(os.path.dirname(APP), 'Resources', 'Spices and herbs information')
JSON_DIR = os.path.join(SRC_DIR, 'Ai_Generated_with_json', 'json')
OUT = os.path.join(APP, 'src', 'spice-explorer', 'spices.generated.json')

# PDF row label -> JSON key (the JSON set uses the same 12 fields + references).
LABELS = {
    'name': 'name',
    'alternate names': 'alternate_names',
    'scientific name': 'scientific_name',
    'spice or herb': 'spice_or_herb',
    'geography and cuisines': 'geography_and_cuisines',
    'flavor': 'flavor',
    'form': 'form',
    'growing considerations': 'growing_considerations',
    'pairings': 'pairings',
    'health considerations': 'health_considerations',
    'substitutions': 'substitutions',
    'example recipe': 'example_recipe',
    'example recipes': 'example_recipe',
    'references': 'references',
    'reference': 'references',
}
FIELDS = [
    'name', 'alternate_names', 'scientific_name', 'spice_or_herb',
    'geography_and_cuisines', 'flavor', 'form', 'growing_considerations',
    'pairings', 'health_considerations', 'substitutions', 'example_recipe',
]

# Spices whose JSON file supersedes a differently named top-level PDF.
# key = PDF slug, value = JSON slug(s) that replace it.
SUPERSEDED_PDFS = {
    'cardamom': ['cardamon'],                         # same spice; JSON filename is misspelled
    'chamomile': ['german_chamomile', 'roman_chamomile'],  # newer set splits the two species
    'amchur': ['amchur_mango'],                       # same spice (dried green mango powder)
}

# Spelling errors in a source, corrected for display and flagged in README.md.
# key = source slug -> (new id slug, field fixes)
CORRECTIONS = {
    'cardamon': ('cardamom', {'name': ('Cardamon', 'Cardamom')}),
}

CHIP = re.compile(r'\s{2,}[A-Z][^\n]{0,40}?…(\s*\+\d+)?\s*$')   # "   Plants of the W… +1"
CHIP_INLINE = re.compile(r'\s{3,}[A-Z][\w .,’\'()-]{0,40}?…(\s*\+\d+)?')


def pdf_slug(fname):
    s = re.sub(r'\.pdf$', '', fname, flags=re.I)
    s = re.sub(r'\s*\(\d+\)$', '', s)
    s = re.sub(r'_reference$', '', s)
    return re.sub(r'[^a-z0-9]+', '_', s.lower()).strip('_')


def pdf_text(path):
    return subprocess.run(['pdftotext', '-layout', path, '-'], capture_output=True,
                          text=True, check=True).stdout


def value_column(lines):
    """Column where the value column starts, found from the known label rows."""
    cols = []
    for ln in lines:
        m = re.match(r'^(\S.*?)\s{2,}(\S)', ln)
        if m and m.group(1).strip().lower() in LABELS:
            cols.append(m.start(2))
    if not cols:
        raise ValueError('no label rows found')
    return min(cols)


# Characters pdftotext can't map come out as '■'. These restore the Turkish
# letters the PDF shows (urfa_biber_reference.pdf); any other '■' fails the build.
GLYPH_FIXES = {'■anl■urfa': 'Şanlıurfa', 'Urfa/■sot': 'Urfa/İsot'}


def clean(text):
    text = re.sub(r'\s+', ' ', text).strip()
    for bad, good in GLYPH_FIXES.items():
        text = text.replace(bad, good)
    text = re.sub(r'\s*…\s*\+\d+', '', text)
    return text


def parse_pdf(path):
    raw = pdf_text(path)
    lines = [CHIP.sub('', ln.rstrip()) for ln in raw.replace('\f', '\n').split('\n')]
    col = value_column(lines)
    # Rows are separated by blank lines. A row's label may wrap ("Geography and" /
    # "Cuisines") and may sit vertically centred beside its value lines.
    blocks, cur = [], []
    for ln in lines:
        if ln.strip():
            cur.append(ln)
        elif cur:
            blocks.append(cur)
            cur = []
    if cur:
        blocks.append(cur)

    out, refs, last = {}, [], None
    for blk in blocks:
        label = ' '.join(ln[:col].strip() for ln in blk if ln[:col].strip()).lower()
        value_lines = [CHIP_INLINE.sub('', ln[col:]).strip() for ln in blk]
        value_lines = [v for v in value_lines if v]
        key = LABELS.get(label)
        if label in ('field',):
            continue
        if key is None and label:
            # Title line, chat preamble, "Image" rows or photo credits: not data.
            continue
        if key is None:
            key = last  # continuation of a row split by a page break
            if key is None:
                continue
        if key == 'references':
            refs.extend(v for v in value_lines)
        else:
            out[key] = clean(' '.join([out.get(key, '')] + value_lines))
        last = key
    if 'name' in out:
        out['name'] = re.sub(r'^Primary name:\s*', '', out['name'])
    else:
        # Some PDFs have no Name row; their title line (first text) is the name.
        out['name'] = next(ln.strip() for ln in lines if ln.strip())
    out['references'] = merge_ref_lines(refs)
    return out


def merge_ref_lines(lines):
    """Reference rows wrap; a new reference starts with a source name followed by a dash."""
    refs = []
    for ln in lines:
        ln = clean(ln)
        if not ln:
            continue
        starts_new = bool(re.match(r'^(\d+[.)]\s|[-•]\s|[A-Z][\w&.’\' ]{1,40}\s[—–-]\s|https?://)', ln))
        if refs and not starts_new:
            refs[-1]['title'] = clean(refs[-1]['title'] + ' ' + ln)
        else:
            refs.append({'title': ln})
    for r in refs:
        m = re.search(r'https?://\S+', r['title'])
        if m:
            r['url'] = m.group(0).rstrip('.,;')
            if r['title'].strip() == r['url']:
                pass
    return refs


def load_json(path):
    with open(path, encoding='utf-8') as f:
        d = json.load(f)
    out = {k: clean(d.get(k) or '') for k in FIELDS}
    out['references'] = [
        {k: v for k, v in (('title', clean(r.get('title', ''))), ('url', r.get('url'))) if v}
        for r in d.get('references', [])
    ]
    return out


# ---------------------------------------------------------------------------
# Filter facets. These are DERIVED from the copied text by keyword matching,
# not written by anyone; the audit table this script prints is how to check
# them. The detail view always shows the full source text.
# ---------------------------------------------------------------------------

# Figma's Type filter: Spice / Herb / Seasoning. A row can be more than one
# (coriander is "Herb (leaf) and Spice (fruit/seed)").
TYPE_RULES = [
    ('Spice', r'\bspice'),
    ('Herb', r'\bherb'),
    ('Seasoning', r'\b(blend|seasoning|condiment|mineral|flavoring|salt)\b'),
]

# Figma's Flavor filter: the five basic tastes it lists. "Spicy" also takes
# the source's usual words for heat. Negated clauses ("Not sweet, sour or
# salty") are removed first.
FLAVOR_RULES = [
    ('Sweet', r'\bsweet'),
    ('Spicy', r'\b(spicy|hot|heat|peppery|fiery)\b'),
    ('Sour', r'\b(sour|tart|tangy)\b'),
    ('Bitter', r'\bbitter'),
    ('Salty', r'\bsalty\b'),
]
NEGATION = re.compile(r'\b(not|never|rather than|without)\b[^.;]*', re.I)

# Cuisine adjectives as they appear in the sources. Matched only outside the
# "native range" sentences, so a plant's origin doesn't count as a cuisine.
CUISINES = [
    'African', 'American', 'Arab', 'Balkan', 'Bangladeshi', 'Bengali', 'British', 'Cajun', 'Cameroonian',
    'Caribbean', 'Central African', 'Central American', 'Central Asian', 'Central European', 'Chinese',
    'East African', 'East Asian', 'Eastern European', 'Egyptian', 'Ethiopian', 'European', 'Filipino',
    'French', 'German', 'Ghanaian', 'Greek', 'Indian', 'Indonesian', 'Iranian', 'Italian', 'Jamaican',
    'Japanese', 'Korean', 'Latin American', 'Lebanese', 'Malaysian', 'Mediterranean', 'Mexican',
    'Middle Eastern', 'Moroccan', 'Nepalese', 'Nigerian', 'North African', 'North American', 'Pakistani',
    'Persian', 'Peruvian', 'Polish', 'Portuguese', 'Russian', 'Scandinavian', 'South American', 'South Asian',
    'Southeast Asian', 'Spanish', 'Sri Lankan', 'Thai', 'Tunisian', 'Turkish', 'Vietnamese', 'West African',
    'West Asian', 'Hungarian',
]
# Many sources name places instead ("used across Europe, the Middle East and
# South Asia"). Those count as that place's cuisine. Sentences about where a
# plant is native, grown or produced are skipped (see derive_cuisines).
PLACE_TO_CUISINE = {
    'West Africa': 'West African', 'Central Africa': 'Central African', 'East Africa': 'East African',
    'North Africa': 'North African', 'Middle East': 'Middle Eastern', 'South Asia': 'South Asian',
    'Southeast Asia': 'Southeast Asian', 'East Asia': 'East Asian', 'Central Asia': 'Central Asian',
    'Eastern Europe': 'Eastern European', 'Central Europe': 'Central European', 'Europe': 'European',
    'North America': 'North American', 'Latin America': 'Latin American', 'Central America': 'Central American',
    'South America': 'South American', 'Scandinavia': 'Scandinavian', 'Balkans': 'Balkan',
    'India': 'Indian', 'China': 'Chinese', 'Japan': 'Japanese', 'Korea': 'Korean', 'Thailand': 'Thai',
    'Vietnam': 'Vietnamese', 'Indonesia': 'Indonesian', 'Malaysia': 'Malaysian', 'Ethiopia': 'Ethiopian',
    'Nigeria': 'Nigerian', 'Ghana': 'Ghanaian', 'Cameroon': 'Cameroonian', 'Jamaica': 'Jamaican',
    'Mexico': 'Mexican', 'Spain': 'Spanish', 'Italy': 'Italian', 'France': 'French', 'Greece': 'Greek',
    'Turkey': 'Turkish', 'Iran': 'Iranian', 'Hungary': 'Hungarian', 'Germany': 'German', 'Egypt': 'Egyptian',
    'Pakistan': 'Pakistani', 'Bangladesh': 'Bangladeshi', 'Nepal': 'Nepalese', 'Morocco': 'Moroccan',
}
NON_CUISINE_SENTENCE = re.compile(r'\b(native|grown|cultivat\w*|produc\w*|export\w*|harvest\w*|wild)\b', re.I)
PAIRING_GROUPS = ['Vegetables', 'Fruits', 'Proteins', 'Dairy', 'Grains']


def derive_types(text):
    found = [label for label, rx in TYPE_RULES if re.search(rx, text, re.I)]
    return found or ['Other']


def derive_flavors(text):
    positive = NEGATION.sub('', text)
    return [label for label, rx in FLAVOR_RULES if re.search(rx, positive, re.I)]


def derive_cuisines(text):
    sentences = re.split(r'(?<=[.;])\s+', text)
    keep = ' '.join(s for s in sentences if not NON_CUISINE_SENTENCE.search(s))
    # Longest names first, so "West African" isn't also counted as "African".
    found = set()
    for c in sorted(CUISINES, key=len, reverse=True):
        rx = r'\b' + re.escape(c) + r'\b'
        if re.search(rx, keep):
            found.add(c)
            keep = re.sub(rx, ' ', keep)
    for place in sorted(PLACE_TO_CUISINE, key=len, reverse=True):
        rx = r'\b' + re.escape(place) + r'\b'
        if re.search(rx, keep):
            found.add(PLACE_TO_CUISINE[place])
            keep = re.sub(rx, ' ', keep)
    return sorted(found)


def split_pairings(text):
    """'Vegetables: a, b. Fruits: c.' -> [{'group': 'Vegetables', 'items': 'a, b'}, ...]."""
    rx = r'\b(' + '|'.join(PAIRING_GROUPS) + r'):\s*'
    parts = re.split(rx, text)
    groups = []
    for i in range(1, len(parts) - 1, 2):
        items = parts[i + 1].strip().rstrip('.').strip()
        groups.append({'group': parts[i], 'items': items})
    lead = parts[0].strip()
    return groups, lead


def main():
    entries = {}
    json_slugs = sorted(f[:-5] for f in os.listdir(JSON_DIR) if f.endswith('.json'))
    for slug in json_slugs:
        e = load_json(os.path.join(JSON_DIR, slug + '.json'))
        e['source'] = 'json'
        e['sourceFile'] = 'Ai_Generated_with_json/json/' + slug + '.json'
        if slug in CORRECTIONS:
            new_slug, fixes = CORRECTIONS[slug]
            for field, (old, new) in fixes.items():
                assert e[field] == old, f'{slug}.{field} is no longer {old!r}; update CORRECTIONS'
                e[field] = new
            slug = new_slug
        entries[slug] = e

    superseded = set(SUPERSEDED_PDFS)
    problems = []
    for fname in sorted(os.listdir(SRC_DIR)):
        if not fname.lower().endswith('.pdf'):
            continue
        slug = pdf_slug(fname)
        if slug in entries or slug in superseded:
            continue
        try:
            e = parse_pdf(os.path.join(SRC_DIR, fname))
        except Exception as exc:  # noqa: BLE001
            problems.append(f'{fname}: {exc}')
            continue
        e['source'] = 'pdf'
        e['sourceFile'] = fname
        entries[slug] = e

    rows = []
    for slug, e in sorted(entries.items(), key=lambda kv: kv[1].get('name', kv[0]).lower()):
        if '■' in json.dumps(e, ensure_ascii=False):
            problems.append(f'{slug}: unmapped PDF glyph (■); add it to GLYPH_FIXES')
        missing = [k for k in FIELDS if not e.get(k)]
        if missing:
            problems.append(f'{slug}: missing {", ".join(missing)}')
        refs = [{**r, 'title': re.sub(r'^\d+[.)]\s*', '', r['title'])} for r in e.get('references', [])]
        pairing_groups, pairing_lead = split_pairings(e.get('pairings', ''))
        if pairing_lead or len(pairing_groups) != len(PAIRING_GROUPS):
            problems.append(f'{slug}: pairings not in the 5-group form; shown as plain text')
            pairing_groups = []
        rows.append({'id': slug.replace('_', '-'), **{k: e.get(k, '') for k in FIELDS},
                     'references': refs,
                     'pairingGroups': pairing_groups,
                     'facets': {
                         'type': derive_types(e.get('spice_or_herb', '')),
                         'flavor': derive_flavors(e.get('flavor', '')),
                         'cuisine': derive_cuisines(e.get('geography_and_cuisines', '')),
                     },
                     'source': e['source'], 'sourceFile': e['sourceFile']})

    print(f'{"id":24} {"type":22} {"flavor":28} cuisines')
    for r in rows:
        f = r['facets']
        print(f'{r["id"][:24]:24} {",".join(f["type"]):22} {",".join(f["flavor"]):28} {", ".join(f["cuisine"])}')

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'{len(rows)} spices -> {os.path.relpath(OUT, APP)}')
    print(f'  json: {sum(r["source"] == "json" for r in rows)}, pdf: {sum(r["source"] == "pdf" for r in rows)}')
    for p in problems:
        print('  PROBLEM', p)
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
