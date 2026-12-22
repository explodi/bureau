"""Align related forms while keeping the original layout metrics."""

from copy import deepcopy

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates


def ranges(glyph):
    start = 0
    for end in glyph.endPtsOfContours:
        yield range(start, end + 1)
        start = end + 1


def align_stems(glyph, height):
    # The short i and j stem is shared by dotless letters and by ligatures.
    for indices in ranges(glyph):
        top = max(glyph.coordinates[i][1] for i in indices)
        bottom = min(glyph.coordinates[i][1] for i in indices)
        for i in indices:
            x, y = glyph.coordinates[i]
            if top == 540 and y == top:
                glyph.coordinates[i] = (x, height)
            # Keep the original three-cell gap under a free-standing dot.
            if bottom == 630 and top == 750:
                glyph.coordinates[i] = (x, y + 30)


def attach(glyph, right, tail):
    # Splice a mark into the flat baseline without overlapping outlines.
    result = deepcopy(glyph)
    points = result.coordinates
    i = next(i for i, pt in enumerate(points) if pt == (right, 0))
    end = next(j for j in result.endPtsOfContours if j >= i)
    assert points[i + 1][1] == 0 and i < end
    result.coordinates = GlyphCoordinates(
        list(points[: i + 1]) + tail + list(points[i + 1 :])
    )
    result.flags[i + 1 : i + 1] = result.flags[i : i + 1] * len(tail)
    result.endPtsOfContours = [
        e + len(tail) if e >= i else e for e in result.endPtsOfContours
    ]
    return result


def refine(font):
    g = font["glyf"]
    cm = font.getBestCmap()

    def name(c):
        return cm[ord(c)]

    def glyph(c):
        return g[name(c)]

    def put(c, drawing):
        g[name(c)] = drawing
        drawing.recalcBounds(g)
        font["hmtx"][name(c)] = (font["hmtx"][name(c)][0], drawing.xMin)

    for n in [name(c) for c in "iıìíîïīįjȷĳії"] + ["i.loclTRK", "uni006A0301"]:
        align_stems(g[n], font["OS/2"].sxHeight)
    # Match the superscript figures used beside Spanish and Portuguese ordinals.
    for ordinal, letter in [("ª", "a"), ("º", "o")]:
        small = deepcopy(glyph(letter))
        center = font["hmtx"][name(ordinal)][0] / 2
        small.coordinates = GlyphCoordinates(
            [
                (round(center + (x - 270) * 0.72), round(330 + y * 420 / 570))
                for x, y in small.coordinates
            ]
        )
        put(ordinal, small)
    # The source em dash includes an isolated 15-by-5-unit rectangle below the line.
    pen = TTGlyphPen(None)
    pen.moveTo((60, 300))
    for pt in [(60, 450), (750, 450), (750, 300)]:
        pen.lineTo(pt)
    pen.closePath()
    put("—", pen.glyph())
    for c in "=÷":
        a = glyph(c)
        ys = [y for _, y in a.coordinates]
        a.coordinates.translate((0, 360 - (max(ys) + min(ys)) // 2))
    # Keep the new s and S bowls on the Turkish forms, sharing the c cedilla.
    for c, letter, right, dx in [("ş", "s", 337, 0), ("Ş", "S", 401, 60)]:
        cedilla = [
            (329, 0),
            (303, -53),
            (351, -53),
            (384, -87),
            (384, -185),
            (330, -240),
            (210, -240),
            (210, -157),
            (282, -157),
            (297, -141),
            (277, -122),
            (210, -122),
            (210, -79),
            (246, 0),
        ]
        put(c, attach(glyph(letter), right, [(x + dx, y) for x, y in cedilla]))
    for c, letter, right, left in [
        ("ą", "a", 510, 420),
        ("ę", "e", 332, 257),
        ("ų", "u", 510, 420),
    ]:
        hook = [
            (right - 74, -117),
            (right - 74, -147),
            (right, -147),
            (right, -240),
            (right - 123, -240),
            (right - 180, -180),
            (right - 180, -100),
            (left, 0),
        ]
        put(c, attach(glyph(letter), right, hook))
    # Leave two cells between a mark and its capital, within the existing ascent.
    for n in font.getGlyphOrder():
        a = g[n]
        if not a.numberOfContours:
            continue
        for indices in ranges(a):
            bottom = min(a.coordinates[i][1] for i in indices)
            if bottom < 780:
                continue
            for i in indices:
                x, y = a.coordinates[i]
                a.coordinates[i] = (
                    x,
                    min(font["hhea"].ascent, y + (30 if bottom == 780 else 0)),
                )
