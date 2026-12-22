"""Diacritics, and every letter that is a base with marks on it.

A mark is drawn once, centred on x = 0 with y = 0 at the line it sits on. The
precomposed letters, the free combining marks and the anchors that HarfBuzz
attaches them by all come from the same drawings and the same tables here.
"""

from unicodedata import normalize

from shapes import box, disc, poly

X_HEIGHT, CAP = 19, 25
# White between a letter and the marks above it.
GAP = 3

# Marks over a letter, 4.9 units high so that they clear a capital by the full
# gap and still end under the ascent. The ring needs its size more than the gap.
ACUTE = poly((-2.7, 0), (-2.7, 0.9), (-0.3, 4.9), (2.7, 4.9), (2.7, 4), (0.3, 0))
# Alone over a letter the acute is wider, and taller where there is room, so that
# é, è, ė and ź, ż stay apart in small text.
ACUTES = {
    CAP: poly((-3.5, 0), (-3.5, 0.9), (0.1, 4.9), (3.5, 4.9), (3.5, 4), (-0.1, 0)),
    X_HEIGHT: poly((-3.5, 0), (-3.5, 1), (-0.1, 6), (3.5, 6), (3.5, 5), (0.1, 0)),
}
CIRCUMFLEX = poly((-5, 0), (-2, 4.9), (2, 4.9), (5, 0), (1.6, 0), (0, 2.4), (-1.6, 0))
TILDE = poly(
    (-6, 0.2), (-6, 4.9, 3), (-1.3, 4.9, 2.6), (1.4, 2.9, 1.2), (3, 2.9, 0.9), (3, 4.7), (6, 4.7),
    (6, 0, 3), (1.3, 0, 2.6), (-1.4, 2, 1.2), (-3, 2, 0.9), (-3, 0.2),
)  # fmt: skip
BREVE = poly(
    (-5, 4.9), (-5, 0, 3.8), (5, 0, 3.8), (5, 4.9), (2.3, 4.9), (2.3, 2.5, 1.5), (-2.3, 2.5, 1.5),
    (-2.3, 4.9),
)  # fmt: skip
TOP = {
    "\u0300": ACUTE.mirror(0),
    "\u0301": ACUTE,
    "\u0302": CIRCUMFLEX,
    "\u0303": TILDE,
    "\u0304": box(-5, 0.2, 5, 3.8),
    "\u0306": BREVE,
    "\u0307": box(-2.5, 0, 2.5, 4),
    # Two dots are round, which keeps them apart in small text. One is square.
    "\u0308": disc(-3.2, 2, 2) + disc(3.2, 2, 2),
    "\u030a": disc(0, 1.95, 2.95) - disc(0, 1.95, 1.3),
    "\u030b": ACUTE.move(-3) + ACUTE.move(3),
    "\u030c": CIRCUMFLEX.flip(2.45),
    "\u0312": poly((-2, 0), (-2, 3), (0.2, 6), (2.1, 6), (0.8, 3), (2, 3), (2, 0)),
}
# Marks under a letter. Their y = 0 is the baseline. The ogonek's x = 0 is the
# right edge of the foot it grows from, the others are centred.
COMMA_BELOW = poly(
    (-2, -5), (-2, -2), (2, -2), (2, -4.6), (0.2, -8), (-2, -8), (-0.8, -5)
)
CEDILLA = poly(
    (-1.8, 0.4), (-3, -2.63), (-3, -3.93), (-0.53, -3.93), (0.07, -4.77, 0.4), (-0.53, -5.6),
    (-3, -5.6), (-3, -8), (3, -8, 2.8), (3, -1.73, 2.6), (0.6, -1.73), (1.2, 0.4),
)  # fmt: skip
HOOK = poly(
    (0, 0.4), (0, 0), (-3.27, -3.6, 1.33), (-3.27, -5.4, 1), (0, -5.4), (0, -8), (-6.13, -8, 3.17),
    (-6.13, -3.5, 2.33), (-3.33, 0), (-3.33, 0.4),
)  # fmt: skip
BOTTOM = {
    "\u0323": box(-2.5, -7, 2.5, -3),
    "\u0326": COMMA_BELOW,
    "\u0327": CEDILLA,
    "\u0328": HOOK,
}
# The i and its family are too narrow for the marks at full width.
NARROW = "ıІI"
SLIM = {
    "\u0308": disc(-2.6, 1.8, 1.67) + disc(2.6, 1.8, 1.67),
    "\u0302": CIRCUMFLEX.scale(0.8, 1),
    "\u030c": CIRCUMFLEX.scale(0.8, 1).flip(2.45),
    "\u0303": TILDE.scale(0.73, 1),
    "\u0304": box(-4, 0.2, 4, 3.8),
    "\u0306": TOP["\u0306"].scale(0.84, 1),
}
# A tall stem leaves no room above it, so its caron is an apostrophe.
APOSTROPHE = (
    poly((0, 0), (3.7, 0), (3.7, -4.2), (1.8, -7.3), (0, -7.3), (1.2, -4.2), (1.2, -3.6),
    (0, -3.6))
)  # fmt: skip
# Where a mark goes when the middle of the letter is not the place for it.
OVER = {"r": 7.9, "d": 14.9, "b": 4.1, "h": 4.1, "k": 4.5, "l": 4.5, "L": 4.5, "ı": 4.5}
UNDER = {"t": 6.8, "r": 4.1, "y": 4.5}
OGONEK = {"e": 13.4, "O": 14, "U": 14, "o": 12}


COMPOSED = (
    "ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝàáâãäåçèéêëìíîïñòóôõöùúûüýÿĀāĂăĄąĆćĊċČčĎďĒēĖėĘęĚěĞğĠġĢģĨĩĪīĮįİĶķ"
    "ĹĺĻļĽľŃńŅņŇňŌōŐőŔŕŖŗŘřŚśŞşŠšŢţŤťŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽžȘșȚțẀẁẂẃẄẅẠạẤấẦầẪẫẮắẰằẶặ"
    "ẼẽẾếỀềỄễỐốỒồỖỗỲỳỸỹЁЇЙйёї"
)


def middle(shape):
    left, _, right, _ = shape.bounds
    return (left + right) / 2


def over(char, shape):
    """The point on a letter that a mark above it is centred on."""
    return OVER.get(char, middle(shape)), CAP if shape.bounds[3] > 22 else X_HEIGHT


def under(char, shape):
    return UNDER.get(char, middle(shape))


def foot(char, shape):
    return OGONEK.get(char, shape.bounds[2])


def accent(mark, base, height):
    """A mark at the size that its letter has room for."""
    if mark == "\u0301":
        return ACUTES[height]
    if mark == "\u0300":
        return ACUTES[height].mirror(0)
    return SLIM.get(mark, TOP[mark]) if base in NARROW else TOP[mark]


def beside(base, x, top, advance, height=1):
    """A caron as an apostrophe to the right of a stem, with a little room after it."""

    def build(drawings):
        _, letter = drawings[base]
        return advance, letter + APOSTROPHE.scale(1, height).move(x, top)

    return build


def comma_below(base):
    """The Baltic letters, which Unicode calls a cedilla and everyone prints as a comma."""

    def build(drawings):
        advance, letter = drawings[base]
        return advance, letter + COMMA_BELOW.move(under(base, letter))

    return build


def stacked(base, first, second):
    """Vietnamese pairs. Over a capital there is only room for low marks."""

    def build(drawings):
        advance, letter = drawings[base]
        x, y = over(base, letter)
        low = y == X_HEIGHT
        if second == "\u0303":
            lower = TOP[first].scale(1, 0.75 if low else 0.5)
            upper = TILDE.scale(1, 0.95 if low else 0.55).move(0, 6.2 if low else 3.6)
        elif low:
            lower = TOP[first].scale(1, 0.75).move(-0.7)
            upper = TOP[second].move(5.8 if second == "\u0301" else 5.4, 5.8)
        else:
            # The hat steps aside for the accent, further from the foot of an acute.
            narrow, left = (0.84, -2.2) if first == "\u0306" else (1, -0.6)
            if second == "\u0301":
                left = min(left, -1.6)
            lower = TOP[first].scale(narrow, 0.6).move(left)
            upper = TOP[second].scale(1, 0.9).move(6 if left == -0.6 else 6.4, 1.9)
        return advance, letter + (lower + upper).move(x, y + (2.5 if low else 1.6))

    return build


# Letters whose Unicode decomposition is not how they are drawn.
SPECIAL = {
    "ď": beside("d", 19.4, 25, 24), "ľ": beside("l", 8.1, 25, 13),
    "Ľ": beside("L", 10.3, 25, 17), "ť": beside("t", 9, 28, 14, 0.85),
    "ģ": lambda drawings: (19, drawings["g"][1] + TOP["\u0312"].move(9, X_HEIGHT + GAP)),
    **{
        accented: comma_below(base)
        for accented, base in zip("ĢĶĻŅŖķļņŗŢţ", "GKLNRklnrTt", strict=True)
    },
    **{
        char: stacked(normalize("NFD", char)[0], *normalize("NFD", char)[1:])
        for char in "ẤẦẪẮẰẾỀỄỐỒỖấầẫắằếềễốồỗ"
    },
}  # fmt: skip


def compose(char, drawings):
    """Draw a precomposed letter from its base, as (advance, shape)."""
    if char in SPECIAL:
        return SPECIAL[char](drawings)
    base, *marks = normalize("NFD", char)
    if not marks or any(m not in TOP and m not in BOTTOM for m in marks):
        raise ValueError(f"No drawing for {char}")
    if any(m in TOP for m in marks):
        base = {"i": "ı", "j": "ȷ", "і": "ı"}.get(base, base)
    if base not in drawings:
        raise ValueError(f"No drawing for {char}")
    advance, letter = drawings[base]
    shape = letter
    for mark in marks:
        if mark in TOP:
            x, y = over(base, letter)
            shape = shape + accent(mark, base, y).move(x, y + GAP)
        elif mark == "\u0328":
            x = foot(base, letter)
            shape = shape + BOTTOM[mark].move(x)
            if base in OGONEK:
                # The neck runs on into the curve of a round foot.
                shape = shape + poly((0, 0), (1.1, 1.2), (-2.2, 1.2), (-3.33, 0)).move(
                    x
                )
        else:
            # The neck of the cedilla is left of its middle.
            shift = 0.5 if mark == "\u0327" else 0
            shape = shape + BOTTOM[mark].move(under(base, letter) + shift)
    return advance, shape
