# Rathaus

[Rathaus Regular](../../assets/fonts/Rathaus-Regular.ttf) is Bureau’s default
UI face. Its vector shapes retain the proportions of Sarah Cadigan-Fried’s
Jersey 25. The font combines Latin and Cyrillic with the characters requested
by the Japanese, Korean, Simplified Chinese and Traditional Chinese inventories.
Include [the notices and SIL Open Font License](../../assets/fonts/Rathaus-OFL.txt)
when distributing the font.

The `ui` and `primary` roles use Rathaus in every language. For characters
outside the font, such as a name typed by a player, the typesetter can still
fall back per glyph. Headings, small prose, serif text, terminal text, badges
and symbols retain their own roles.

![Rathaus Regular in ten languages, rendered by Bureau](specimen.png)

The picture is the website's `rathaus-board` specimen
(`deno task site:pictures rathaus-board`), copied here. The website's
[Rathaus page](https://bureau.tubatuba.net/rathaus.html) sets the font at every
size, with a poem in each language and every character's outline.

## Build

From the Bureau root, run the following commands with [uv](https://docs.astral.sh/uv/).

```sh
uv run tools/rathaus/build.py
uv run tools/rathaus/build.py --check
```

The builder reads [Jersey 25](Jersey25-Regular.ttf) as a design input and
fetches the pinned
[Google Fonts sources](https://github.com/google/fonts/tree/f8656d9819bfc7754f09a597410c58825a5efcfc/ofl).
For an offline build, pass `--sources DIR` with the variable fonts renamed
to `NotoSansJP.ttf`, `NotoSansSC.ttf`, `NotoSansTC.ttf` and `NotoSansKR.ttf`.
The build verifies their SHA-256 digests. Normal application builds use the
bundled file directly.

## Drawings and character selection

- `grid.py` combines the source with the New Jersey 25 charts in memory.
  Edit [Latin](latin.txt), [Cyrillic](cyrillic.txt) and [symbol](symbols.txt)
  charts in a fixed-width editor. A panel starts with the characters and
  top edge height. Each `#` fills one cell. Dots include the side bearings,
  so changing a column’s width also changes the advance. Keep rows equally
  wide and join filled cells along an edge.
- `curves.py` fits quadratic curves to the original steps. `lettering.py`
  supplies hand-drawn exceptions in the 41-unit design grid. Keep the flat
  tops and straight strokes. A contour shared by several letters needs only
  one drawing. Lowercase l and its accented forms get a curved foot to
  distinguish them from capital I. The cuts in a, e, s, 6 and 9 leave the
  openings clear at small sizes.
- `metrics.py` aligns the i and j stems to the 570-unit x-height, adjusts
  accent clearance, joins marks to their base letters and aligns operators.
  Earlier advances and the 750-unit cap height stay fixed.
- `characters.json` holds the character inventory requested by each language.
  Consumers generate this data from their own text. The core face is retained
  intact in coverage. The CJK subset adds only requested code points. A new
  character missing from all applicable sources needs its own outline.
- `build.py` scales each East Asian outline and its advance together. Hangul
  syllables and keyboard letters advance 802 units, fullwidth forms 870.
  This single face uses Noto Sans KR at 780 and JP, SC and TC at 710 to
  leave more room between closely packed strokes. Fullwidth Latin letters
  and numbers reuse the core designs.
- Bureau passes the text language to HarfBuzz and separates scripts in East
  Asian text. This lets OpenType `locl` select the regional Han forms even
  after a Latin prefix. Identical drawings for a character share one glyph.

Check small type on real screens, especially accented capitals, Turkish
`i ı İ I`, Ukrainian `і ї`, the ordinals `1.ª 5.º`, and the spacing between
Latin figures and dense East Asian text.
