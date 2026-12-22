# Rathaus

[Rathaus Regular](../../assets/fonts/Rathaus-Regular.ttf) is Bureau’s default
UI face. It keeps the proportions and the grid of Sarah Cadigan-Fried’s
Jersey 25, and draws every letter anew as curves. The font combines Latin and Cyrillic with the characters requested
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

The builder draws the core of the face from the files here and fetches the
Han, kana and Hangul from the pinned
[Google Fonts sources](https://github.com/google/fonts/tree/f8656d9819bfc7754f09a597410c58825a5efcfc/ofl).
For an offline build, pass `--sources DIR` with the variable fonts renamed
to `NotoSansJP.ttf`, `NotoSansSC.ttf`, `NotoSansTC.ttf` and `NotoSansKR.ttf`.
The build verifies their SHA-256 digests. Normal application builds use the
bundled file directly.

## Drawings and character selection

Everything is measured in cells of 30 font units: 41 to the em, 25 to a
capital, 19 to a lowercase letter, 5 to a stem and 4 to a lowercase bar.

- `shapes.py` is the pen. `poly` takes corners, each with the radius that rounds
  it, and shapes add, subtract, mirror, move and scale. An overlap disappears.
- [Capitals](capitals.py), [lowercase](lowercase.py), [figures](figures.py),
  [Cyrillic](cyrillic.py), [punctuation](punctuation.py) and
  [symbols](symbols.py) hold the drawings: the advance of each character and
  its shape. Letters that share a part share its drawing, so b, d, p and q have
  one bowl, and one correction reaches them all.
- `marks.py` draws each accent once. Its tables compose the accented letters, and
  the same positions become the anchors for free combining marks.
- `features.py` holds the kerning, by groups of letters whose sides are alike, and
  the substitutions: regional forms, ordinals, figures of one width, and the
  colon between figures. Accented letters follow the kerning of their base.
- `face.py` collects the drawings into a font. Fullwidth letters, figures and
  signs are the same drawings in the middle of an East Asian cell.
- `characters.json` holds the character inventory requested by each language.
  Consumers generate this data from their own text. The CJK subset adds only
  requested code points. A new character missing from all applicable sources
  needs a drawing here.
- `build.py` scales each East Asian outline and its advance together. Hangul
  syllables and keyboard letters advance 802 units, fullwidth forms 870.
  This single face uses Noto Sans KR at 780 and JP, SC and TC at 710 to
  leave more room between closely packed strokes.
- Bureau passes the text language to HarfBuzz and separates scripts in East
  Asian text. This lets OpenType `locl` select the regional Han forms even
  after a Latin prefix. Identical drawings for a character share one glyph.

Check small type on real screens, especially accented capitals, Turkish
`i ı İ I`, Ukrainian `її моє`, `з э`, `U V`, the ordinals `1.ª 5.º`, and the
spacing between Latin figures and dense East Asian text. A change of an advance
or of the kerning changes how text wraps in every program that uses the face.
