# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools==4.69.1", "skia-pathops==0.9.2"]
# ///
"""Build Rathaus Regular from its vector drawings and regional Noto Sans sources."""

import argparse
import json
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen

from fontTools import subset
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import flagOverlapSimple
from fontTools.varLib.instancer import instantiateVariableFont

from face import face, name
from features import install as install_features

HERE = Path(__file__).resolve().parent
FONTS = HERE.parents[1] / "assets/fonts"
REV = "f8656d9819bfc7754f09a597410c58825a5efcfc"
SOURCES = {
    "JP": "c2f3b4d463500a2ddcd3849cded1fceeb9fd6d1c32e6cbecd568453ba50fc68f",
    "SC": "a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da",
    "TC": "864727d210d54f2537bbe23b3a839436c3992af72de9322af5270897246bd44f",
    "KR": "194018e6b2b293a7964f037b25c0249ce1418bc9ab3c971060a03aa57861e252",
}
REGIONS = [
    ("ja", "JP", "JAN "),
    ("zh", "SC", "ZHS "),
    ("zh-TW", "TC", "ZHT "),
    ("ko", "KR", "KOR "),
]
X_SCALE = 0.848
SIDE = 11


def source_font(region, characters, directory):
    name = f"NotoSans{region}"
    if directory:
        data = (directory / (name + ".ttf")).read_bytes()
    else:
        url = f"https://raw.githubusercontent.com/google/fonts/{REV}/ofl/{name.lower()}/{name}%5Bwght%5D.ttf"
        with urlopen(url, timeout=90) as response:
            data = response.read()
    if sha256(data).hexdigest() != SOURCES[region]:
        raise ValueError(f"Unexpected {name} source")
    font = TTFont(BytesIO(data), recalcTimestamp=False)
    missing = set(map(ord, characters)) - font.getBestCmap().keys()
    if missing:
        raise ValueError(
            f"Add drawings for {name}: {''.join(map(chr, sorted(missing)))}"
        )
    keep = subset.Subsetter()
    keep.populate(unicodes=map(ord, characters))
    keep.subset(font)
    # Dense ideographs need more air between horizontals than Hangul blocks.
    weight = 780 if region == "KR" else 710
    instantiateVariableFont(font, {"wght": weight}, inplace=True)
    return font


def east_asian(char, source, drawings):
    # Hangul uses 920 units in the source, ideographs 1000. Scale each with its ink.
    source_name = source.getBestCmap()[ord(char)]
    advance = round(source["hmtx"][source_name][0] * X_SCALE) + 2 * SIDE
    pen = TTGlyphPen(None)
    glyph = drawings[source_name]
    glyph.draw(TransformPen(pen, (X_SCALE, 0, 0, 0.84, SIDE, 54)))
    result = pen.glyph()
    result.recalcBounds(None)
    # Some calligraphic strokes overhang their source advance (notably 绎).
    if result.xMin < 0 or result.xMax > advance:
        shift = (advance - result.xMax - result.xMin) // 2
        result.coordinates.translate((shift, 0))
    if result.numberOfContours:
        # Strokes cross each other or themselves. Without the flag, FreeType
        # counts the pixels along both edges twice.
        result.flags[0] |= flagOverlapSimple
    return result, advance


def install(font, char, glyph, advance, tag=""):
    code = ord(char)
    glyph_name = name(char)
    if tag:
        glyph_name += "." + tag
    font["glyf"][glyph_name] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][glyph_name] = (advance, glyph.xMin)
    if not tag:
        for table in font["cmap"].tables:
            if code <= 0xFFFF or table.format == 12:
                table.cmap[code] = glyph_name
    return glyph_name


def add_characters(font, inventory, directory):
    """Add the requested East Asian characters, and return the regional forms."""
    core = set(map(chr, font.getBestCmap()))
    required = set("".join(inventory.values()))
    variants = {}
    alternates = {}
    for language, region, tag in REGIONS:
        wanted = set(inventory[language]) - core
        if region == "TC":
            # Its fullwidth stop stands in the middle of the cell, not at the foot.
            wanted |= set(inventory[language]) & {"．"}
        source = source_font(region, wanted, directory)
        drawings = source.getGlyphSet()
        mappings = font.getBestCmap()
        changes = {}
        for char in sorted(wanted):
            glyph, advance = east_asian(char, source, drawings)
            default = mappings.get(ord(char))
            if default is None:
                install(font, char, glyph, advance)
                continue
            glyf = font["glyf"]
            outline = glyph.getCoordinates(glyf)
            if glyf[default].getCoordinates(glyf) == outline:
                continue
            # Multiple locales can share a second drawing of one code point.
            names = alternates.setdefault(char, [])
            match = next(
                (n for n in names if glyf[n].getCoordinates(glyf) == outline), None
            )
            if match is None:
                match = install(font, char, glyph, advance, region)
                names.append(match)
            changes[default] = match
        if changes:
            variants[tag] = changes
        print(
            region,
            len(wanted),
            "characters,",
            len(changes),
            "localized forms",
            flush=True,
        )
    missing = required - set(map(chr, font.getBestCmap()))
    if missing:
        raise ValueError(f"Add drawings for {''.join(sorted(missing))}")
    # Chinese and Japanese leave their dots in the middle of the line.
    for tag in ("JAN ", "ZHS ", "ZHT "):
        variants.setdefault(tag, {})["ellipsis"] = "ellipsis.middle"
    return {tag.strip(): forms for tag, forms in variants.items()}


def name_font(font, notice):
    names = {
        0: notice,
        1: "Rathaus",
        2: "Regular",
        3: "0.300;Rathaus-Regular",
        4: "Rathaus Regular",
        5: "Version 0.300",
        6: "Rathaus-Regular",
        9: "Soft Type, New Jersey 25 and Rathaus Project Authors, Adobe",
        10: "Based on Jersey 25, New Jersey 25 and the Japanese, Simplified Chinese, "
        "Traditional Chinese and Korean editions of Noto Sans.",
        11: "https://github.com/explodi/bureau",
        13: "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
        14: "https://openfontlicense.org",
    }
    for key, value in names.items():
        font["name"].setName(value, key, 3, 1, 0x409)
    font["head"].fontRevision = 0.300


def verify(data, inventory):
    font = TTFont(BytesIO(data))
    cm, glyf, metrics = font.getBestCmap(), font["glyf"], font["hmtx"]
    for glyph in font.getGlyphOrder():
        drawing = glyf[glyph]
        if not drawing.numberOfContours:
            continue
        width, bearing = metrics[glyph]
        outside = width and (drawing.xMin < 0 or drawing.xMax > width)
        clipped = (
            drawing.yMin < font["hhea"].descent or drawing.yMax > font["hhea"].ascent
        )
        if outside or clipped or bearing != drawing.xMin:
            raise ValueError(f"{glyph} exceeds its cell or has a stale bearing")
    if len({metrics[cm[ord(c)] + ".tf"][0] for c in "0123456789"}) > 1:
        raise ValueError("Figures in columns need one width")
    for letters, height in (
        ("acegmnopqrsuvwxyzæœıȷавгеикмнопрстухцчшщъыьэюя", font["OS/2"].sxHeight),
        ("ABCDEGHIKMNOPQRSTUVWXYZÆŒ0123456789АБВГДЕЖЗИКЛМ", font["OS/2"].sCapHeight),
    ):
        for letter in letters:
            if glyf[cm[ord(letter)]].yMax != height:
                raise ValueError(f"{letter} is not as high as its neighbours")
    if glyf[cm[ord("l")]].coordinates == glyf[cm[ord("I")]].coordinates:
        raise ValueError("Lowercase l needs a distinct foot")
    for code, glyph in cm.items():
        hangul = 0xAC00 <= code <= 0xD7A3 or 0x3131 <= code <= 0x3163
        if hangul and metrics[glyph][0] != 802:
            raise ValueError(f"Check Hangul spacing for {chr(code)}")
    for char in set("".join(inventory.values())):
        if ord(char) not in cm:
            raise ValueError(f"Missing U+{ord(char):04X} {char}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--sources",
        type=Path,
        help="Directory of pinned NotoSans{JP,SC,TC,KR}.ttf files",
    )
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    inventory = json.loads((HERE / "characters.json").read_text(encoding="utf-8"))
    font, drawings = face()
    regional = add_characters(font, inventory, args.sources)
    install_features(font, name, drawings, regional)
    font["OS/2"].recalcUnicodeRanges(font)
    font["OS/2"].recalcCodePageRanges(font)
    # fontTools looks for ㄅ, which no text here asks for.
    simplified_chinese = 18
    pages = font["OS/2"].getCodePageRanges() | {simplified_chinese}
    font["OS/2"].setCodePageRanges(pages)
    font["OS/2"].recalcAvgCharWidth(font)
    notice = (FONTS / "Rathaus-OFL.txt").read_text(encoding="utf-8").split("\n\n")[0]
    name_font(font, notice)
    data = BytesIO()
    font.save(data)
    verify(data.getvalue(), inventory)
    output = FONTS / "Rathaus-Regular.ttf"
    if args.check:
        if output.read_bytes() != data.getvalue():
            raise ValueError(f"Rebuild {output}")
    else:
        output.write_bytes(data.getvalue())
    print(len(font.getBestCmap()), "characters,", len(font.getGlyphOrder()), "glyphs")


if __name__ == "__main__":
    main()
