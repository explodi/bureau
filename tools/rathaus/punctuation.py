"""Punctuation, brackets, marks of reference and the accents that stand alone."""

from math import cos, pi, sin

from capitals import R
from marks import BOTTOM, GAP, TOP, X_HEIGHT
from shapes import bar, box, disc, join, poly

# Dashes, arithmetic and arrows share a middle, just below that of a capital.
AXIS = 12

DOT = box(2, 0, 7, 5)
MIDDLE_DOT = box(3, AXIS - 2.5, 8, AXIS + 2.5)
COMMA = poly((2, 0), (2, 5), (7, 5), (7, 0), (4.6, -4), (2, -4), (3.4, 0))
RIGHT_QUOTE = COMMA.move(0, 20)
LEFT_QUOTE = RIGHT_QUOTE.turn(4.5, 20.5)
STRAIGHT = poly((2, 25), (7, 25), (6, 16), (3, 16))
BANG = poly((2, 10), (2, 25), (7, 25), (7, 10), (4.5, 8)) + DOT
QUESTION = poly(
    (2, 17.6), (2, 25, 6.08), (17, 25, 6.08), (17, 15.82, 2.47), (12, 11.02), (12, 9.86), (9.5, 8),
    (7, 9.86), (7, 13.12), (12, 17.78), (12, 20, 2), (7, 20, 2), (7, 17.6),
) + DOT.move(5)  # fmt: skip
PAREN = (
    poly((12, 25), (2, 25, 9.5), (2, -5, 9.5), (12, -5), (12, -1), (7, -1, 4.6), (7, 21, 4.6),
    (12, 21))
)  # fmt: skip
BRACKET = poly(
    (2, -5), (2, 25), (11, 25), (11, 21), (7, 21), (7, -1), (11, -1), (11, -5)
)
BRACE = poly(
    (11, 25), (4, 25, 5), (4, 12.5), (2, 10.9), (2, 9.1), (4, 7.5), (4, -5, 5), (11, -5), (11, -1),
    (9, -1, 1.6), (9, 8.2), (6.9, 10), (9, 11.8), (9, 21, 1.6), (11, 21),
)  # fmt: skip
CHEVRON = (
    poly((2, 11), (2, 13), (8, 19), (11, 19), (11, 16.06), (6.94, AXIS), (11, 7.94), (11, 5),
    (8, 5))
)  # fmt: skip
SLASH = poly((2, -5), (8, 25), (13, 25), (7, -5))
STAR = join(
    *(
        bar((7.5, 19.4), (7.5 + 5.6 * cos(a), 19.4 + 5.6 * sin(a)), 3.4)
        for a in (pi / 2 + k * 2 * pi / 5 for k in range(5))
    )
)
SECTION = (
    poly((17, 20), (17, 25, 5), (2, 25, 5.4), (2, 16.2, 1.8), (4.2, 14), (2, 11.6, 1.8),
    (2, 5, 5.4), (13, 5, 1.6), (13, 1, 1.6), (8, 1, 1.6), (8, 2), (3, 2), (3, -3, 5),
    (18, -3, 5.4), (18, 5.8, 1.8), (15.8, 8), (18, 10.4, 1.8), (18, 17, 5.4), (7, 17, 1.6),
    (7, 21, 1.6), (12, 21, 1.6), (12, 20)) - box(7, 9, 13, 13, 1.6)
)  # fmt: skip
PILCROW = box(2, 13, 12, 25, (R, R, 0, 0)) + box(8, 0, 12, 25) + box(14, 0, 18, 25)
AMPERSAND = (
    poly((5, 25, 5.6), (19, 25, 5.6), (19, 17.5, 2.4), (14, 12.5), (16.6, 9.8), (18, 13), (23, 13),
    (23, 10.6, 1), (20, 5.8), (25, 0), (18.4, 0), (16.4, 2.2), (14.4, 0, 1.6), (2, 0, 5.6),
    (2, 9, 3), (6.9, 14.2), (5, 16.4, 2)) - poly((10, 20.3, 1.4), (14, 20.3, 1.4), (14, 18.9, 0.8),
    (11.2, 16.1), (10, 17.5, 0.8)) - poly((7, 5, 1.6), (7, 7.8, 1.2), (10.2, 11.2), (13.4, 7),
    (12.6, 5, 1))
)  # fmt: skip
AT = poly(
    (24, -1), (2, -1, 10.5), (2, 26, 10.5), (29, 26, 10.5), (29, 5, 5), (18, 5), (18, 6.2),
    (16.2, 5, 0.8), (8, 5, 5), (8, 20, 5), (22, 20), (22, 9), (26, 9, 1.7), (26, 23, 7.7),
    (5, 23, 7.7), (5, 2, 7.7), (24, 2),
) - box(12, 9, 18, 16, (1.6, 1.6, 0, 0))  # fmt: skip
LEG = poly((4, 0), (8.17, 25), (13.17, 25), (9, 0))
HASH = LEG + LEG.move(9) + box(2, 6.5, 23, 9.5) + box(4, 15.5, 25, 18.5)
ZERO = box(2, 13, 13, 25, 5.2) - box(5.5, 16.5, 9.5, 21.5, 1.9)
PERCENT = ZERO + ZERO.turn(14.5, 12.5) + poly((6.8, 0), (19, 25), (22.2, 25), (10, 0))


def dash(left, right):
    return box(left, AXIS - 2, right, AXIS + 2)


def wave(left, low, right, high, stroke):
    """The tilde: one rounded S lying on its side."""
    w, end = right - left, 0.2 + stroke
    return poly(
        (left, low), (left, high, 5), (left + 0.44 * w, high, 3), (left + 0.7 * w, low + end, 1.2),
        (right - stroke, low + end, 1.6), (right - stroke, high), (right, high), (right, low, 5),
        (left + 0.56 * w, low, 3), (left + 0.3 * w, high - end, 1.2),
        (left + stroke, high - end, 1.6), (left + stroke, low),
    )  # fmt: skip


def alone(mark, advance):
    """A mark on its own, where it would sit on a lowercase letter."""
    return advance, TOP[mark].move(advance / 2, X_HEIGHT + GAP)


HYPHEN = dash(2, 12)
CARET = poly(
    (2, 16.6), (9, 25), (13, 25), (20, 16.6), (14.4, 16.6), (11, 20.6), (7.6, 16.6)
)
ALMOST = wave(2, 4.7, 21, 10.9, 3) + wave(2, 13.1, 21, 19.3, 3)

DRAWINGS = {
    ".": (9, DOT), ",": (9, COMMA), ":": (9, DOT + DOT.move(0, 14)),
    ";": (9, COMMA + DOT.move(0, 14)), "…": (25, DOT + DOT.move(8) + DOT.move(16)),
    # Chinese and Japanese dots keep one step from each to the next in "……".
    "ellipsis.middle": (25, join(*(box(x, 10, x + 5, 15) for x in (5 / 3, 10, 55 / 3)))),
    "⋯": (29, join(*(box(x, 10, x + 5, 15) for x in (7 / 3, 12, 65 / 3)))),
    "periodcentered.ela": (7, MIDDLE_DOT.move(-2)), "·": (11, MIDDLE_DOT), "•": (15, disc(7.5, AXIS, 5.5)),
    "!": (9, BANG), "¡": (9, BANG.turn(4.5, 9.5)), "?": (19, QUESTION),
    "¿": (19, QUESTION.turn(9.5, 9.5)),
    "'": (9, STRAIGHT), '"': (16, STRAIGHT + STRAIGHT.move(7)),
    "’": (9, RIGHT_QUOTE), "ʼ": (9, RIGHT_QUOTE), "‘": (9, LEFT_QUOTE), "‚": (9, COMMA),
    "”": (16, RIGHT_QUOTE + RIGHT_QUOTE.move(7)), "“": (16, LEFT_QUOTE + LEFT_QUOTE.move(7)),
    "„": (16, COMMA + COMMA.move(7)),
    "‹": (13, CHEVRON), "›": (13, CHEVRON.mirror(6.5)),
    "«": (22, CHEVRON + CHEVRON.move(9)), "»": (22, (CHEVRON + CHEVRON.move(9)).mirror(11)),
    "(": (14, PAREN), ")": (14, PAREN.mirror(7)), "[": (13, BRACKET), "]": (13, BRACKET.mirror(6.5)),
    "{": (13, BRACE), "}": (13, BRACE.mirror(6.5)),
    "/": (15, SLASH), "\\": (15, SLASH.mirror(7.5)), "|": (11, box(3, -5, 8, 25)),
    "-": (14, HYPHEN), "‐": (14, HYPHEN), "‑": (14, HYPHEN),
    "–": (20, dash(2, 18)), "—": (27, dash(2, 25)), "_": (20, box(0, -6, 20, -2.4)),
    "*": (15, STAR), "§": (20, SECTION), "¶": (20, PILCROW), "&": (27, AMPERSAND), "@": (31, AT),
    "#": (27, HASH), "%": (29, PERCENT),
    "~": (25, wave(2, 8, 23, 16, 4)), "≈": (23, ALMOST),
    "`": alone("\u0300", 8), "´": alone("\u0301", 8), "¨": alone("\u0308", 12),
    "¯": alone("\u0304", 12), "^": (22, CARET),
    "ˆ": alone("\u0302", 12),
    "ˇ": alone("\u030c", 12), "˘": alone("\u0306", 12), "˙": alone("\u0307", 7),
    "˚": alone("\u030a", 8), "˜": alone("\u0303", 14), "˝": alone("\u030b", 15),
    "¸": (8, BOTTOM["\u0327"].move(4)), "˛": (8, BOTTOM["\u0328"].move(7)),
}  # fmt: skip
