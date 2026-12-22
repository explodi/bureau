"""Shapes on the 41-unit design grid, joined and cut like paper.

A shape is a filled outline in grid units (30 font units each). Corners take a
radius: (x, y, r) rounds one with a circular arc. Add shapes to join them,
subtract to cut a counter. Only the finished drawing is rounded to the font's
units, so a joint never leaves a sliver behind.
"""

from math import hypot

import pathops
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

UNIT = 30
# Control points at 0.586 of the radius give two quadratics that follow a circle.
ROUND = 0.5858


class Shape:
    def __init__(self, path=None):
        self.path = path or pathops.Path()

    def _op(self, other, op):
        return Shape(pathops.op(self.path, other.path, op, fix_winding=True))

    def __add__(self, other):
        return self._op(other, pathops.PathOp.UNION)

    def __sub__(self, other):
        return self._op(other, pathops.PathOp.DIFFERENCE)

    def __and__(self, other):
        return self._op(other, pathops.PathOp.INTERSECTION)

    def map(self, a=1, b=0, c=0, d=1, e=0, f=0):
        """x, y -> a x + c y + e, b x + d y + f."""
        return Shape(self.path.transform(a, b, c, d, e * UNIT, f * UNIT))

    def move(self, x=0, y=0):
        return self.map(e=x, f=y)

    def scale(self, x, y=None, about=(0, 0)):
        y = x if y is None else y
        return self.map(a=x, d=y, e=about[0] * (1 - x), f=about[1] * (1 - y))

    def mirror(self, x):
        """Left to right, around the vertical line at x."""
        return self.map(a=-1, e=2 * x)

    def flip(self, y):
        """Top to bottom, around the horizontal line at y."""
        return self.map(d=-1, f=2 * y)

    def turn(self, x, y):
        """Half a turn around a point."""
        return self.map(a=-1, d=-1, e=2 * x, f=2 * y)

    @property
    def bounds(self):
        """Left, bottom, right and top of the ink, in grid units."""
        return tuple(v / UNIT for v in self.path.bounds)

    def glyph(self):
        """The TrueType glyph: whole units, no point that says nothing."""
        self.path.simplify(fix_winding=True, clockwise=True)
        pen = TTGlyphPen(None)
        for points in _contours(self.path):
            draw = [(round(x), round(y), on) for x, y, on in points]
            draw = _clean(draw)
            if len(draw) < 3:
                continue
            start = next(i for i, p in enumerate(draw) if p[2])
            draw = draw[start:] + draw[:start]
            pen.moveTo(draw[0][:2])
            off = []
            for x, y, on in [*draw[1:], draw[0]]:
                if not on:
                    off.append((x, y))
                elif off:
                    pen.qCurveTo(*off, (x, y))
                    off = []
                else:
                    pen.lineTo((x, y))
            pen.closePath()
        return pen.glyph()


def _contours(path):
    pen = DecomposingRecordingPen({})
    path.draw(pen)
    points = []
    for kind, args in pen.value:
        if kind == "moveTo":
            points = [(*args[0], True)]
        elif kind == "lineTo":
            points.append((*args[0], True))
        elif kind == "qCurveTo" and args[-1] is None:
            # A circle comes without a corner: start between two of its controls.
            (ax, ay), (bx, by) = args[-2], args[0]
            points = [((ax + bx) / 2, (ay + by) / 2, True)]
            points.extend((*p, False) for p in args[:-1])
        elif kind == "qCurveTo":
            points.extend((*p, False) for p in args[:-1])
            points.append((*args[-1], True))
        elif kind in ("closePath", "endPath"):
            if points[0] == points[-1] and len(points) > 1:
                points.pop()
            yield points


def _clean(points):
    """Drop repeated points and those on a straight line between neighbours."""
    changed = True
    while changed and len(points) > 2:
        changed = False
        for i, (x, y, on) in enumerate(points):
            (ax, ay, a), (bx, by, b) = points[i - 1], points[(i + 1) % len(points)]
            if (x, y) == (ax, ay):
                points = points[:i] + points[i + 1 :]
                changed = True
                break
            length = hypot(bx - ax, by - ay)
            bend = abs((bx - ax) * (y - ay) - (by - ay) * (x - ax))
            between = (x - ax) * (bx - x) + (y - ay) * (by - y) >= 0
            if on and a and b and between and bend <= 0.6 * length:
                points = points[:i] + points[i + 1 :]
                changed = True
                break
    return points


def poly(*points):
    """A closed outline. A third number on a corner is its radius."""
    path = pathops.Path()
    pen = path.getPen(glyphSet=None)
    n = len(points)

    def toward(a, b, d):
        length = hypot(b[0] - a[0], b[1] - a[1])
        return tuple((a[i] + (b[i] - a[i]) * d / length) * UNIT for i in (0, 1))

    def reach(a, b):
        # Two radii on a short side share it.
        r, s = (p[2] if len(p) > 2 else 0 for p in (a, b))
        side = hypot(b[0] - a[0], b[1] - a[1])
        return r if r + s <= side else r * side / (r + s)

    for i, p in enumerate(points):
        before, after = points[i - 1], points[(i + 1) % n]
        r = min(reach(p, before), reach(p, after))
        start, end = toward(p, before, r), toward(p, after, r)
        (pen.moveTo if i == 0 else pen.lineTo)(start)
        if r:
            pen.qCurveTo(toward(p, before, r * ROUND), toward(p, after, r * ROUND), end)
    pen.closePath()
    shape = Shape(path)
    shape.path.simplify(fix_winding=True, clockwise=True)
    return shape


def box(left, bottom, right, top, r=0):
    """A rectangle, its corners rounded by r or by four radii from bottom left."""
    a, b, c, d = r if isinstance(r, tuple) else (r,) * 4
    return poly((left, bottom, a), (left, top, b), (right, top, c), (right, bottom, d))


def disc(x, y, r):
    return box(x - r, y - r, x + r, y + r, r)


def bar(a, b, width, ends="square"):
    """A straight stroke from a to b, its ends cut square, level or upright."""
    (ax, ay), (bx, by) = a, b
    length = hypot(bx - ax, by - ay)
    dx, dy = (bx - ax) / length, (by - ay) / length
    if ends == "level":
        side = width / 2 / abs(dy)
        return poly((ax - side, ay), (bx - side, by), (bx + side, by), (ax + side, ay))
    if ends == "upright":
        side = width / 2 / abs(dx)
        return poly((ax, ay - side), (ax, ay + side), (bx, by + side), (bx, by - side))
    x, y = -dy * width / 2, dx * width / 2
    return poly((ax - x, ay - y), (ax + x, ay + y), (bx + x, by + y), (bx - x, by - y))


def join(*shapes):
    result = shapes[0]
    for shape in shapes[1:]:
        result = result + shape
    return result
