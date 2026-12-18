# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools==4.69.1"]
# ///
"""Build New Jersey 25 from Jersey 25 and the knitting charts."""

import argparse
from copy import deepcopy
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._c_m_a_p import CmapSubtable

HERE = Path(__file__).resolve().parent
FONTS = HERE.parents[1] / "assets" / "fonts"
OUTPUT = FONTS / "NewJersey25-Regular.ttf"
# The GSUB and GPOS lookups below belong to this particular Jersey 25 build.
SOURCE_HASH = "95af77ec28678963817afbeb761c643391d634f5979678baef99c0e7dc8d92e0"
UNIT = 30  # 41 stitches to the em, 25 to the cap height.
SHARED = dict(
    zip("АВЕЁІЇКМНОРСТХаеёіїорсухʼ", "ABEËIÏKMHOPCTXaeëiïopcyx’", strict=True)
)


def charts(file):
    text = (HERE / file).read_text(encoding="utf-8")
    for panel in text.strip().split("\n\n"):
        header, *rows = panel.splitlines()
        *letters, top = header.split()
        columns = zip(*(row.split() for row in rows), strict=True)
        for letter, cells in zip(letters, columns, strict=True):
            width = len(cells[0])
            ink = set()
            for row, line in enumerate(cells, start=1):
                if len(line) != width or set(line) - {"#", "."}:
                    raise ValueError(f"{letter}, row {row}: {line}")
                ink.update((x, int(top) - row) for x, c in enumerate(line) if c == "#")
            yield letter, ink, width


def outline(ink):
    # Keeping ink on the right winds holes in the opposite direction.
    edges = {}
    for x, y in sorted(ink):
        if (x - 1, y) not in ink:
            edges[x, y] = (x, y + 1)
        if (x, y + 1) not in ink:
            edges[x, y + 1] = (x + 1, y + 1)
        if (x + 1, y) not in ink:
            edges[x + 1, y + 1] = (x + 1, y)
        if (x, y - 1) not in ink:
            edges[x + 1, y] = (x, y)

    if edges.keys() != set(edges.values()):
        raise ValueError("Stitches must share a side, not just a corner")
    pen = TTGlyphPen(None)
    while edges:
        start = min(edges)
        point = start
        previous = None
        while True:
            x, y = point
            point = edges.pop(point)
            direction = (point[0] - x, point[1] - y)
            if direction != previous:
                draw = pen.moveTo if previous is None else pen.lineTo
                draw((x * UNIT, y * UNIT))
            if point == start:
                break
            previous = direction
        pen.closePath()
    return pen.glyph()


def add_glyphs(font):
    glyf = font["glyf"]
    metrics = font["hmtx"]
    cmap = font.getBestCmap()
    drawings = {}
    for letter, source in SHARED.items():
        name = cmap[ord(source)]
        drawings[letter] = deepcopy(glyf[name]), metrics[name]
    for file in ("cyrillic.txt", "latin.txt", "symbols.txt"):
        for letter, ink, width in charts(file):
            if letter in drawings or not ink:
                raise ValueError(f"{letter}: duplicate or empty chart")
            drawings[letter] = outline(ink), (width * UNIT, min(ink)[0] * UNIT)

    # French thousands separator. Formatting controls stay in the same run.
    drawings["\u202f"] = TTGlyphPen(None).glyph(), (6 * UNIT, 0)
    for control in "\u00ad\u200b\u2060\ufe0f":
        drawings[control] = TTGlyphPen(None).glyph(), (0, 0)

    # Pictographs above U+FFFF need a full Unicode cmap alongside the BMP.
    full = CmapSubtable.newSubtable(12)
    full.platformID, full.platEncID, full.language = 3, 10, 0
    full.cmap = cmap.copy()
    font["cmap"].tables.append(full)

    for letter, (glyph, spacing) in sorted(drawings.items()):
        code = ord(letter)
        if code in cmap:
            raise ValueError(f"{letter} already exists in Jersey 25")
        name = f"uni{code:04X}" if code <= 0xFFFF else f"u{code:X}"
        glyf[name] = glyph
        metrics[name] = spacing
        font["GDEF"].table.GlyphClassDef.classDefs[name] = 1
        for table in font["cmap"].tables:
            if code <= 0xFFFF or table.format == 12:
                table.cmap[code] = name
    return drawings


def accents(font, drawings):
    # Extend Jersey's existing dot removal and capital mark substitutions.
    substitutions = font["GSUB"].table.LookupList.Lookup
    uk_i = "uni0456"
    substitutions[2].SubTable[0].InputCoverage[0].glyphs.append(uk_i)
    substitutions[3].SubTable[0].mapping[uk_i] = "dotlessi"
    capitals = substitutions[4].SubTable[0].BacktrackCoverage[0].glyphs

    positions = font["GPOS"].table.LookupList.Lookup
    for letter in sorted(drawings):
        if not letter.isupper() and not letter.islower():
            continue
        name = font.getBestCmap()[ord(letter)]
        upper = letter.isupper()
        if upper:
            capitals.append(name)
        table = positions[2 if upper else 1].SubTable[0]
        template = table.BaseCoverage.glyphs.index("O" if upper else "o")
        base = deepcopy(table.BaseArray.BaseRecord[template])
        width, _ = font["hmtx"][name]
        base.BaseAnchor[0].XCoordinate = width // 2
        table.BaseCoverage.glyphs.append(name)
        table.BaseArray.BaseRecord.append(base)


def build():
    source = (HERE / "Jersey25-Regular.ttf").read_bytes()
    if sha256(source).hexdigest() != SOURCE_HASH:
        raise ValueError("Unexpected Jersey 25 source, check its mark lookups")
    font = TTFont(BytesIO(source), recalcTimestamp=False)
    drawings = add_glyphs(font)
    accents(font, drawings)
    font["OS/2"].recalcUnicodeRanges(font)
    font["OS/2"].recalcCodePageRanges(font)
    font["head"].fontRevision = 1.100
    copyright = (
        (FONTS / "NewJersey25-OFL.txt").read_text(encoding="utf-8").split("\n\n")[0]
    )
    names = {
        0: copyright,
        1: "New Jersey 25",
        3: "1.100;NONE;NewJersey25-Regular",
        4: "New Jersey 25 Regular",
        5: "Version 1.100",
        6: "NewJersey25-Regular",
        9: "Sarah Cadigan-Fried (Jersey 25), New Jersey 25 Project Authors (extension)",
    }
    for key, text in names.items():
        font["name"].setName(text, key, 3, 1, 0x409)
    data = BytesIO()
    font.save(data)
    verify_original(TTFont(BytesIO(source)), TTFont(data))
    return data.getvalue()


def verify_original(original, built):
    # Compare the serialized outlines, including alternates with no Unicode value.
    cmap = built.getBestCmap()
    for code, name in original.getBestCmap().items():
        if cmap.get(code) != name:
            raise ValueError(f"Remapped U+{code:04X}")
    for name in original.getGlyphOrder():
        before = original["glyf"][name].getCoordinates(original["glyf"])
        after = built["glyf"][name].getCoordinates(built["glyf"])
        if before != after or original["hmtx"][name] != built["hmtx"][name]:
            raise ValueError(f"Changed Jersey 25 outline or spacing for {name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check", action="store_true", help="compare with the bundled font"
    )
    args = parser.parse_args()
    binary = build()
    if args.check:
        if OUTPUT.read_bytes() != binary:
            raise SystemExit(f"Rebuild {OUTPUT.name} without --check")
    else:
        OUTPUT.write_bytes(binary)
