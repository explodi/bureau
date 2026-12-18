# New Jersey 25

[New Jersey 25 Regular](../../assets/fonts/NewJersey25-Regular.ttf) is Bureau’s
default UI font. It extends Sarah Cadigan-Fried’s [Jersey 25](https://github.com/googlefonts/soft-type-jersey)
with the Russian and Ukrainian alphabets, a small set of additional Latin
letters, symbols and monochrome pictographs. Both fonts and the charts are
covered by the [SIL Open Font License 1.1](../../assets/fonts/NewJersey25-OFL.txt).
Include that file when distributing the font.

![New Jersey 25 in Latin and Cyrillic, with text at 14, 16 and 18 pixels](specimen.png)

## Editing a letter

The original face has 41 grid cells to the em. Capitals stand 25 cells tall,
lowercase letters such as o stand 19 tall, and the upright of H is five cells
wide. The existing Latin glyphs supply 24 Cyrillic letterforms directly. For
example, Cyrillic Н has the shape and spacing of Latin H. The other letters
are drawn on the same grid.

Open [cyrillic.txt](cyrillic.txt), [latin.txt](latin.txt) or
[symbols.txt](symbols.txt) in a fixed-width editor. Each panel starts with
the characters in order and the height of its top edge above the baseline.
Each `#` is one filled cell. Dots include the space on either side of the
letter, so changing a column’s width also changes the advance. Keep the
width constant from row to row. Join cells along an edge.

From Bureau’s root, rebuild with [uv](https://docs.astral.sh/uv/).

```sh
uv run tools/new_jersey_25/build.py
uv run tools/new_jersey_25/build.py --check
```

The build reads the original [Jersey 25 Regular](Jersey25-Regular.ttf)
version 1.001, traces the charts, extends the mark positions and writes one
TrueType face. It checks every original outline, character mapping and advance
after serialization. The second command compares the result byte for byte
with the bundled font. Normal builds use the bundled file directly.

## Reviewing the fit

Compare paired letters at display size, then read whole words in both
chromes at 14, 16 and 18 pixels. Check the counters in Дд and Бб, the tails
on Цц and Щщ, and the marks on Ёё, Йй and Її. A line such as
`Train № 25 · Київ · Подъём` should have a single baseline and consistent
stroke weight. Bureau draws the specimen above with its own HarfBuzz and
FreeType text path.

Sofia Sans covers missing glyphs. Chinese, Japanese and Korean keep their
own UI faces. The native paragraph tests check that a line can switch face
for one character and return to New Jersey 25.
