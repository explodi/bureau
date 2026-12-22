"""Fit quadratic curves between the straight strokes of the source grid."""

import itertools
from copy import deepcopy
from math import hypot

from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from lettering import base, contour, draw_special


def move(a, b, d):
    l = hypot(b[0] - a[0], b[1] - a[1])
    return (a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l)


def mid(a, b):
    return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)


def distance(a, b):
    return hypot(a[0] - b[0], a[1] - b[1])


def span(a, b, c):
    ab = (b[0] - a[0], b[1] - a[1])
    d = max(
        0,
        min(
            1,
            ((c[0] - a[0]) * ab[0] + (c[1] - a[1]) * ab[1])
            / max(1e-10, ab[0] ** 2 + ab[1] ** 2),
        ),
    )
    return distance(c, (a[0] + ab[0] * d, a[1] + ab[1] * d))


def simplify(v, tol):
    if len(v) < 3:
        return v
    d, index = max((span(v[0], v[-1], v[i]), i) for i in range(1, len(v) - 1))
    if d < tol:
        return [v[0], v[-1]]
    return simplify(v[: index + 1], tol)[:-1] + simplify(v[index:], tol)


def curve(pen, src):
    if draw_special(pen, src):
        return
    n = len(src)
    a = src * 3
    e = [distance(a[i], a[i + 1]) for i in range(n)] * 3
    # Find the repeated Jersey corner, where the five-unit stem meets a bowl.
    roundstarts = set()
    for i in range(n, 2 * n):
        if e[i : i + 6] != [1, 2, 1, 1, 2, 1]:
            continue
        if distance(a[i], a[i + 6]) != hypot(4, 4):
            continue
        roundstarts.add(i % n)
    rigid = {i for i in range(n) if e[i] >= 3}
    for i in roundstarts:
        rigid.update({(i - 1) % n, (i + 6) % n})
    if len(rigid) < 2:
        j = max(range(n), key=lambda i: distance(a[0], a[i]))
        k = max(range(n), key=lambda i: distance(a[j], a[i]))
        j, k = sorted([j, k])
        coords = (
            simplify(a[j : k + 1], 0.82)[:-1] + simplify(a[k : n + j + 1], 0.82)[:-1]
        )
        if len(coords) < 3:
            coords = src
        pen.moveTo(coords[0])
        for c in coords[1:]:
            pen.lineTo(c)
        pen.closePath()
        return
    order = sorted(rigid)
    gaps = []
    for i, j in zip(order, order[1:] + [order[0] + n]):
        u, v = a[i + 1], a[j]
        m = j - i - 1
        if (i + 1) % n in roundstarts and m == 6:
            gaps.append(("arc", u, v, i, j, 2.14))
        elif m == 2 and e[i + 1] == 1 and e[i + 2] == 1:
            gaps.append(("arc", u, v, i, j, 1.12))
        else:
            gaps.append(("line", u, v, i, j, 0))
    cmds = []
    for kind, u, v, i, j, extra in gaps:
        if kind == "arc":
            p0 = move(u, a[i], min(extra, e[i] * 0.48))
            p1 = move(v, a[j + 1], min(extra, e[j] * 0.48))
            corner = (p0[0], p1[1]) if p0[0] == a[i][0] else (p1[0], p0[1])
            r0, r1 = distance(corner, p0), distance(corner, p1)
            ctr0 = move(p0, corner, r0 * 0.410)
            ctr1 = move(p1, corner, r1 * 0.410)
            cmds.append((p0,))
            cmds.append((ctr0, ctr1, p1))
            continue
        seg = a[i + 1 : j + 1]
        if len(seg) == 4 and distance(u, v) == 1:
            # The tiny join at the top of n and the foot of a.
            seg = [seg[0], seg[1], move(seg[-1], a[j + 1], 0.65)]
        elif len(seg) > 2:
            mids = [mid(m, n) for m, n in itertools.pairwise(seg)]
            seg = simplify([u] + mids + [v], 0.73)
        cmds.extend((pt,) for pt in seg)
    pen.moveTo(cmds[0][0])
    for cmd in cmds[1:]:
        if len(cmd) == 1:
            pen.lineTo(*cmd)
        else:
            pen.qCurveTo(*cmd)
    pen.closePath()


# The plain l shares its original stem with capital I. Only l gets a foot.
L_FORMS = {base.getBestCmap()[ord(c)] for c in "lĺľļ"}


def vector(name):
    g = base["glyf"][name]
    if g is base["glyf"][base.getBestCmap()[ord("™")]]:
        pen = TTGlyphPen(None)
        t = TransformPen(pen, (30, 0, 0, 30, 0, 0))
        contour(
            t,
            [(2, 20), (2, 25), (17, 25), (17, 20), (12, 20), (12, 0), (7, 0), (7, 20)],
        )
        contour(
            t,
            [
                (21, 0),
                (21, 25),
                (26, 25),
                (33, 18),
                (40, 25),
                (45, 25),
                (45, 0),
                (40, 0),
                (40, 17),
                (33, 10.5),
                (26, 17),
                (26, 0),
            ],
        )
        return pen.glyph()
    pts, ends, _flags = g.getCoordinates(base["glyf"])
    start = 0
    pen = TTGlyphPen(None)
    xform = TransformPen(pen, (30, 0, 0, 30, 0, 0))
    for end in ends:
        coords = [(x / 30, y / 30) for x, y in pts[start : end + 1]]
        if name in L_FORMS and set(coords) == {(2, 0), (7, 0), (7, 25), (2, 25)}:
            contour(
                xform,
                [
                    (1.1, 25),
                    (6.1, 25),
                    (6.1, 4, 2.4),
                    (8.75, 4),
                    (8.75, 0),
                    (1.1, 0, 5.85),
                ],
            )
        else:
            curve(xform, coords)
        start = end + 1
    return pen.glyph()


def latin():
    f = deepcopy(base)
    for key in ["cvt ", "prep", "fpgm", "gasp"]:
        if key in f:
            del f[key]
    for name in f.getGlyphOrder():
        g = base["glyf"][name]
        if g.numberOfContours:
            f["glyf"][name] = vector(name)
            f["glyf"][name].recalcBounds(f["glyf"])
            f["hmtx"][name] = (f["hmtx"][name][0], f["glyf"][name].xMin)
    return f
