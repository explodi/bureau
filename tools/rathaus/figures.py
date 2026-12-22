"""Figures: proportional, and a set on one width for columns."""

from capitals import IN, R, waist
from shapes import box, poly


def mirrored(points, x):
    return [(2 * x - a, b, *r) for a, b, *r in reversed(points)]


def figures(right):
    """The ten figures with their right edge at 18, or at 17 to share one width."""
    r, i = right, right - 5
    low, high = (6.73, 17.35) if right == 18 else (6.43, 17.17)
    two = poly(
        (2, 18), (2, 25, R), (r, 25, R), (r, 15.2, 2.6), (7.5, 5), (r, 5), (r, 0), (2, 0),
        (2, low), (i, high), (i, 20, 2), (7, 20, 2), (7, 18),
    )  # fmt: skip
    three = poly(
        (2, 7), (2, 0, R), (r, 0, R), *reversed(waist(13, r)), (r, 25, R), (2, 25, R), (2, 18),
        (7, 18), (7, 20, 1.96), (i, 20, 2.16), (i, 15, 2.16), (7, 15), (7, 11), (i, 11, 2.16),
        (i, 5, 2.16), (7, 5, 1.96), (7, 7),
    )  # fmt: skip
    five = poly(
        (2, 7), (2, 0, R), (r, 0, R), (r, 16, R), (7, 16), (7, 20), (r, 20), (r, 25), (2, 25),
        (2, 11), (i, 11, 2.21), (i, 5, 2.21), (7, 5, 1.97), (7, 7),
    )  # fmt: skip
    six = poly(
        (r, 18.9), (r, 25, R), (2, 25, R), (2, 0, R), (r, 0, R), (r, 16, R), (7, 16),
        (7, 20, 2.16), (i, 20, 1.1), (i, 18.9),
    ) - box(6.7, 4.65, r - 4.7, 11.25, 2.35)  # fmt: skip
    side = waist(13, r)
    eight = (
        poly(
            (2, 0, R),
            *mirrored(side, (r + 2) / 2),
            (2, 25, R),
            (r, 25, R),
            *side,
            (r, 0, R),
        )
        - box(6.7, 4.65, r - 4.7, 10.95, 2.35)
        - box(6.7, 14.95, r - 4.7, 20.35, 2.35)
    )
    return two, three, five, six, eight, six.turn((r + 2) / 2, 12.5)


zero = box(2, 0, 17, 25, R) - box(7, 5, 12, 20, IN)
one = poly((6, 0), (6, 18), (2, 14), (2, 21), (6, 25), (11, 25), (11, 0))
four = poly((12, 0), (12, 5), (2, 5), (2, 15), (12, 25), (17, 25), (17, 0)) - poly(
    (7, 10), (7, 13), (12, 18), (12, 10)
)
seven = poly(
    (2, 25), (17, 25), (17, 16.4), (12, 7.4), (12, 0), (7, 0), (7, 9), (12, 17.6), (12, 20), (2, 20),
)  # fmt: skip
two, three, five, six, eight, nine = figures(18)
# In columns every figure advances 19, and 1 stands on a foot.
TWO, THREE, FIVE, SIX, EIGHT, NINE = figures(17)
ONE = one.move(1) + box(2, 0, 17, 5)

DRAWINGS = {
    "0": (19, zero), "1": (13, one), "2": (20, two), "3": (20, three), "4": (19, four),
    "5": (20, five), "6": (20, six), "7": (19, seven), "8": (20, eight), "9": (20, nine),
    "zero.tf": (19, zero), "one.tf": (19, ONE), "two.tf": (19, TWO), "three.tf": (19, THREE),
    "four.tf": (19, four), "five.tf": (19, FIVE), "six.tf": (19, SIX), "seven.tf": (19, seven),
    "eight.tf": (19, EIGHT), "nine.tf": (19, NINE),
}  # fmt: skip
