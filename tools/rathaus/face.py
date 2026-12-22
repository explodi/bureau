"""The Latin, Cyrillic and symbol part of Rathaus, put together from its drawings."""

from fontTools import agl
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib.tables._g_a_s_p import table__g_a_s_p

import capitals
import cyrillic
import figures
import lowercase
import punctuation
import symbols
from features import RAISED
from marks import BOTTOM, COMPOSED, GAP, TOP, X_HEIGHT, accent, compose, over
from punctuation import AXIS, DOT
from shapes import UNIT, box, poly

MODULES = [capitals, lowercase, figures, cyrillic, punctuation, symbols]
EM, ASCENT, DESCENT = 1230, 988, -242
# The advances of characters without ink, in grid units.
BLANK = {
    " ": 10, "\u00a0": 10, "\u2007": 19, "\u2009": 5, "\u200a": 1, "\u202f": 6,
    "\u00ad": 0, "\u200b": 0, "\u2060": 0, "\ufe0f": 0,
}  # fmt: skip
# Fullwidth forms are the same drawings in the middle of an East Asian cell.
CELL = 29
WIDE = {chr(c + 0xFEE0): chr(c) for c in range(0x21, 0x7F) if chr(c).isalnum()}
WIDE |= dict(zip("％＆＄＋－＝＜＞＃＊＠", "%&$+−=<>#*@", strict=True))


def name(key):
    """The glyph name of a character. Other glyphs are known by their name."""
    if len(key) > 1:
        return key
    code = ord(key)
    known = agl.UV2AGL.get(code) if code < 0x2E80 else None
    return known or (f"uni{code:04X}" if code <= 0xFFFF else f"u{code:X}")


def collect():
    """Every drawing by character, or by glyph name when it has no character."""
    drawings = {}
    for module in MODULES:
        for key, drawing in module.DRAWINGS.items():
            if key in drawings:
                raise ValueError(f"{key} is drawn twice")
            drawings[key] = drawing
    for char in COMPOSED:
        drawings[char] = compose(char, drawings)
    for char, base in WIDE.items():
        advance, shape = drawings[base]
        drawings[char] = CELL, shape.move((CELL - advance) / 2)
    # A full stop follows its figure closely, as the comma does.
    drawings["．"] = CELL, DOT.move(3.5)
    # Between ideographs a slash is as tall as they are.
    drawings["／"] = CELL, poly((5, -1.3), (19.7, 26.3), (24, 26.3), (9.3, -1.3))
    for char, rise in RAISED.items():
        advance, shape = drawings[char]
        drawings[name(char) + ".case"] = advance, shape.move(0, rise)
    for key, base in (("J.acute", "J"), ("j.acute", "ȷ")):
        advance, letter = drawings[base]
        x, y = over(base, letter)
        drawings[key] = advance, letter + accent("\u0301", base, y).move(x, y + GAP)
    # The length of two dashes, so that a line keeps its width.
    drawings["emdash_emdash"] = 54, box(2, AXIS - 2, 52, AXIS + 2)
    return drawings


def face():
    """The font without its features, and the drawings to make them from."""
    drawings = collect()
    glyphs = {name(k): (round(a * UNIT), s.glyph()) for k, (a, s) in drawings.items()}
    for mark, shape in (TOP | BOTTOM).items():
        y = X_HEIGHT + GAP if mark in TOP else 0
        glyphs[name(mark)] = 0, shape.move(0, y).glyph()
    for char, advance in BLANK.items():
        glyphs[name(char)] = advance * UNIT, TTGlyphPen(None).glyph()
    chars = [k for k in [*drawings, *TOP, *BOTTOM, *BLANK] if len(k) == 1]
    if len(set(map(name, chars))) < len(chars):
        raise ValueError("Two characters share a glyph name")

    build = FontBuilder(EM, isTTF=True)
    build.setupGlyphOrder([".notdef", *sorted(glyphs.keys() - {".notdef"})])
    build.setupCharacterMap({ord(c): name(c) for c in sorted(chars)})
    build.setupGlyf({n: glyph for n, (_, glyph) in glyphs.items()})
    glyf = build.font["glyf"]
    build.setupHorizontalMetrics(
        {
            n: (advance, glyf[n].xMin if glyf[n].numberOfContours else 0)
            for n, (advance, _) in glyphs.items()
        }
    )
    build.setupHorizontalHeader(ascent=ASCENT, descent=DESCENT)
    build.setupOS2(
        version=4,
        sTypoAscender=ASCENT,
        sTypoDescender=DESCENT,
        sTypoLineGap=0,
        usWinAscent=990,
        usWinDescent=276,
        sxHeight=570,
        sCapHeight=750,
        usWeightClass=400,
        fsSelection=0b1100_0000,
        fsType=0,
        achVendID="NONE",
        ySubscriptXSize=800,
        ySubscriptYSize=738,
        ySubscriptYOffset=92,
        ySuperscriptXSize=800,
        ySuperscriptYSize=738,
        ySuperscriptYOffset=431,
        yStrikeoutSize=90,
        yStrikeoutPosition=330,
    )
    build.setupPost(underlinePosition=-120, underlineThickness=90)
    build.setupNameTable({})
    font = build.font
    font["gasp"] = gasp = table__g_a_s_p()
    gasp.version, gasp.gaspRange = 1, {0xFFFF: 0x000F}
    # Fixed dates keep every build the same.
    font["head"].created = font["head"].modified = 3819264251
    return font, drawings
