"""Makes the town and everything that moves in it, from nothing:

    blender --background --factory-startup --python art/town.py

It builds the models, bakes the sunlight, the shade and the light that one thing throws on
another into a single texture, and writes assets/*.glb. The game then draws them as they are,
with no lights of its own. It takes about two minutes with a GPU. After `--`, `--look out.png`
renders the unbaked town instead, which takes seconds.

One unit is about the length of a duck. Places are given as the game's camera sees them, by
`spot(right, away)`; walls run along x and y, which the camera sees at 45 degrees.
"""

import math
import sys
from contextlib import contextmanager
from pathlib import Path
from random import Random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt, interpolate_bezier

ASSETS = Path(__file__).resolve().parents[1] / "assets"

# The camera, as town.cpp has it: it looks along x and y alike, and down at this angle.
CAMERA_PITCH = math.radians(35)
TO_CAMERA = Vector((
    math.cos(CAMERA_PITCH) * math.sqrt(0.5),
    -math.cos(CAMERA_PITCH) * math.sqrt(0.5),
    math.sin(CAMERA_PITCH),
))
CAMERA_RIGHT = Vector((math.sqrt(0.5), math.sqrt(0.5), 0))
CAMERA_UP = TO_CAMERA.cross(CAMERA_RIGHT)

SUN = Vector((-0.40, -0.74, 0.92)).normalized()  # where it stands
SUN_LIGHT = (1.0, 0.88, 0.70), 3.1
SKY_LIGHT = (0.80, 0.87, 1.0), 0.74

TEXTURE_SIZE = 2560  # about a texel for each pixel when the window is 1280 points wide at 2x
SHADES = 85  # of each colour: too many to tell apart, and few enough for a small PNG
SAMPLES = 256


def colour(code):
    """0xrrggbb as the linear light that Blender counts in."""
    channels = ((code >> shift & 255) / 255 for shift in (16, 8, 0))
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)


# DawnBringer's 32 colours, some of them a little softer.
GRASS = colour(0x84BB42)
GRASS_LIGHT = colour(0xA6D257)
GRASS_DARK = colour(0x66A33C)
LEAF = colour(0x57A83A)
LEAF_LIGHT = colour(0x8CCB45)
LEAF_BLUE = colour(0x37946E)
SAND = colour(0xE6BD8C)
SOIL = colour(0x9A6240)
SOIL_DARK = colour(0x6E4030)
STONE = colour(0xA3B1BE)
STONE_DARK = colour(0x847E87)
SLATE = colour(0x595C6E)
IRON = colour(0x2C3040)
BRICK = colour(0xB5443A)
BRICK_LIGHT = colour(0xCF6850)
BRICK_DARK = colour(0x92302F)
WOOD = colour(0xA56A42)
WOOD_LIGHT = colour(0xD19A62)
WOOD_DARK = colour(0x663F33)
CREAM = colour(0xF4E8D0)
WHITE = colour(0xFBFBF6)
RED = colour(0xC8393B)
BLUE = colour(0x5B6EE1)
ORANGE = colour(0xDF7126)
GLASS = colour(0x6FA3C8)
GLASS_LIGHT = colour(0xB9DCF2)
GLASS_DARK = colour(0x33384F)
WATER = colour(0x55BFE0)
YELLOW = colour(0xFFD93B)
YELLOW_DARK = colour(0xF6BC2C)
BEAK = colour(0xEF7A28)
BLACK = colour(0x222034)
GOLD = colour(0xF3B52F)
PINK = colour(0xD77BBA)
LAMPLIGHT = colour(0xFFF0B0)


def spot(right, away):
    """A place on the ground, as the camera sees it."""
    return (right - away) * math.sqrt(0.5), (right + away) * math.sqrt(0.5)


# The canal's middle, from where it comes into the town to where it leaves it. The game's
# ducks follow it too: `export_course` writes assets/canal.txt, which town.cpp reads.
CANAL = [spot(*at) for at in (
    (5.6, 12.6), (5.3, 9.2), (3.4, 5.9), (-0.4, 3.7), (-5.0, 2.3), (-9.2, 0.7), (-10.4, -2.2),
    (-8.2, -4.8), (-5.2, -6.6), (-1.4, -7.7), (2.4, -8.1), (6.2, -8.3), (9.4, -10.6), (12, -13.2),
)]
CANAL_WIDTH = 2.0
BASIN = spot(6.2, -8.2)
BASIN_RADIUS = 2.95
WATER_LEVEL = -0.34

# The buildings, each by its middle.
GROVE = [spot(*at) for at in (
    (-15.6, 1.4), (-13.7, 3.5), (-11.8, 5.5), (-9.7, 7.6),
    (-13.0, 0.3), (-11.0, 2.7), (-8.8, 4.9), (-15.4, -1.9),
)]
WORKS = spot(-2.8, 7.0)
SHOP = spot(10.6, -3.5)
TOWER = spot(7.4, 2.9)
BRIDGE = spot(-5.6, -6.36)
HOUSES = [
    (spot(12.6, 5.0), 0, LEAF_BLUE), (spot(15.2, 0.4), 0, ORANGE), (spot(-11.9, -7.2), -90, BLUE),
]

LAND = [spot(*at) for at in (
    (-17.4, 0.0), (-17.0, -2.6), (-15.2, -6.2), (-13.0, -9.2), (-9.6, -11.2), (-5.6, -12.0),
    (-1.8, -12.8), (2.2, -13.4), (6.0, -13.6), (9.6, -13.0), (12.6, -11.2), (14.6, -8.0),
    (16.3, -4.6), (17.5, -1.4), (17.3, 1.8), (15.4, 5.2), (12.6, 7.7), (9.6, 9.6), (6.0, 10.6),
    (2.0, 11.0), (-2.2, 11.3), (-6.4, 10.8), (-10.2, 9.6), (-13.4, 7.3), (-15.8, 4.2),
)]
ROADS = [  # each a width and the places it passes
    (1.5, [(-12.4, -12.6), (-9.6, -10.2), (-7.6, -8.4), (-5.6, -6.4), (-3.6, -4.4), (-0.4, -3.0),
           (3.2, -2.2), (6.0, -0.6), (9.6, 0.0), (13.2, -1.6), (18.6, -3.4)]),
    (1.3, [(9.4, -0.2), (10.4, 2.4), (10.4, 5.4), (9.0, 8.0), (8.4, 11.0)]),
    (1.9, [(3.2, -2.4), (5.4, -3.6), (7.4, -5.2), (9.6, -7.0), (12.2, -8.2), (16.0, -9.6)]),
    (1.1, [(-4.9, 5.2), (-6.6, 3.9), (-9.6, 3.4), (-12.4, 2.4)]),
    (0.9, [(-9.2, -9.6), (-10.6, -9.2), (-12.4, -8.2)]),
]
QUAY = [spot(*at) for at in (  # the paved place between the shop and the basin
    (4.0, -4.6), (6.4, -5.2), (9.0, -6.6), (9.9, -8.6), (9.6, -10.2), (11.4, -11.0),
    (13.0, -9.2), (13.6, -6.6), (11.0, -5.2), (8.2, -3.0), (5.6, -3.2),
)]


# ---------------------------------------------------------------- building with convex solids


class Model:
    """Faces with colours. All but the ground is made of convex solids, so that the side of
    each that the camera sees lies flat in the texture without covering itself."""

    def __init__(self):
        self.vertices, self.faces, self.colours, self.parts = [], [], [], []
        self.corners = {}  # of the sheets, by where they are
        self.sheets = set()  # which faces are a part of one
        self.place = Matrix()
        self.part = ""  # what the faces that come next belong to
        self.random = Random(1)

    @contextmanager
    def frame(self, x, y, up=0, turn=0, size=1):
        """Builds what is inside it around a place of its own, turned anticlockwise."""
        outer = self.place
        self.place = (outer @ Matrix.Translation((x, y, up))
                      @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Scale(size, 4))
        yield
        self.place = outer

    def add(self, indices, tint, vary):
        shade = 1 + self.random.uniform(-vary, vary)
        self.faces.append(indices)
        self.colours.append([channel * shade for channel in tint])
        self.parts.append(self.part)

    def face(self, sheet, corners, tint, vary=0.0):
        """A face of a sheet, which joins the sheet's other faces where their corners meet."""
        indices = []
        for corner in corners:
            key = (sheet, *(round(value, 4) for value in corner))
            if key not in self.corners:
                self.corners[key] = len(self.vertices)
                self.vertices.append(Vector(corner))
            indices.append(self.corners[key])
        self.sheets.add(len(self.faces))
        self.add(indices, tint, vary)

    def solid(self, points, tint, bevel=0.0, vary=0.04):
        """The smallest convex solid around the points."""
        shape = bmesh.new()
        for point in points:
            shape.verts.new(self.place @ Vector(point))
        hull = bmesh.ops.convex_hull(shape, input=shape.verts)
        bmesh.ops.delete(shape, geom=hull["geom_interior"], context="VERTS")
        bmesh.ops.dissolve_limit(shape, angle_limit=0.02, verts=shape.verts, edges=shape.edges)
        if bevel:
            bmesh.ops.bevel(shape, geom=shape.edges[:], offset=bevel * self.place.median_scale,
                            segments=1, profile=0.5, affect="EDGES", clamp_overlap=True)
        bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
        shape.verts.index_update()
        first = len(self.vertices)
        self.vertices += [vertex.co.copy() for vertex in shape.verts]
        for face in shape.faces:
            self.add([first + vertex.index for vertex in face.verts], tint, vary)
        shape.free()

    def box(self, at, size, tint, bevel=0.035, vary=0.04):
        """A box that stands on `at`."""
        x, y, bottom = at
        width, depth, height = size
        self.solid([(x + i * width / 2, y + j * depth / 2, z)
                    for i in (-1, 1) for j in (-1, 1) for z in (bottom, bottom + height)],
                   tint, bevel, vary)

    def post(self, at, bottom, top, height, tint, sides=8, bevel=0.0, vary=0.04):
        """A round post that stands on `at`, by its radius at the bottom and at the top."""
        x, y, z = at
        self.solid([(x + radius * math.cos(angle), y + radius * math.sin(angle), up)
                    for radius, up in ((bottom, z), (top, z + height)) for angle in turns(sides)],
                   tint, bevel, vary)

    def disc(self, at, radius, thick, tint, sides=10, bevel=0.0):
        """A wheel or a plate that faces -y, by its middle."""
        x, y, z = at
        self.solid([(x + radius * math.cos(angle), y + out, z + radius * math.sin(angle))
                    for angle in turns(sides) for out in (-thick / 2, thick / 2)], tint, bevel)

    def beam(self, start, end, width, height, tint, bevel=0.0, vary=0.05):
        """A bar from one point to another."""
        start, end = Vector(start), Vector(end)
        along = (end - start).normalized()
        side = along.cross(Vector((0, 0, 1) if abs(along.z) < 0.99 else (0, 1, 0))).normalized()
        up = side.cross(along)
        self.solid([tip + side * i * width / 2 + up * j * height / 2
                    for tip in (start, end) for i in (-1, 1) for j in (-1, 1)], tint, bevel, vary)

    def ball(self, at, radius, tint, detail=2, squash=(1, 1, 1), rough=0.0, vary=0.05):
        sphere = bmesh.new()
        bmesh.ops.create_icosphere(sphere, subdivisions=detail, radius=radius)
        points = []
        for vertex in sphere.verts:
            size = 1 + self.random.uniform(-rough, rough)
            points.append([a + b * c * size for a, b, c in zip(at, vertex.co, squash)])
        sphere.free()
        self.solid(points, tint, vary=vary)


def turns(count):
    """The angles of so many things in a ring."""
    return [math.tau * i / count for i in range(count)]


def arcs(count):
    """The two angles of each of so many pieces of a ring."""
    return [(math.tau * i / count, math.tau * (i + 1) / count) for i in range(count)]


# ---------------------------------------------------------------------------- the canal's line


def smooth(points, step=0.5):
    """A curve through all the points, as points about `step` apart."""
    points = [Vector(point) for point in points]
    ends = [2 * points[0] - points[1], *points, 2 * points[-1] - points[-2]]
    curve = []
    for before, a, b, after in zip(ends, ends[1:], ends[2:], ends[3:]):
        count = max(2, round((b - a).length / step))
        curve += interpolate_bezier(a, a + (b - before) / 6, b - (after - a) / 6, b, count + 1)[:-1]
    return [Vector(point[:len(points[0])]) for point in curve] + [points[-1]]


def ribbon(line, width, random=None):
    """The outline of a band along a line, anticlockwise. With a `random`, its edges are uneven."""
    def out():
        return width / 2 * (1 + random.uniform(-0.16, 0.16) if random else 1)

    left, right = [], []
    for i, point in enumerate(line):
        ahead = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        side = Vector((-ahead.y, ahead.x))
        left.append(point + side * out())
        right.append(point - side * out())
    return right + left[::-1]


def circle(at, radius, sides=36):
    return [Vector((at[0] + radius * math.cos(t), at[1] + radius * math.sin(t)))
            for t in turns(sides)]


CANAL_LINE = smooth(CANAL)


def across(i):
    """To the left of the canal, at a point of its line."""
    ahead = CANAL_LINE[min(i + 1, len(CANAL_LINE) - 1)] - CANAL_LINE[max(i - 1, 0)]
    return Vector((-ahead.y, ahead.x)).normalized()


def from_basin(point):
    return (Vector(point[:2]) - Vector(BASIN)).length


def from_shore(point):
    """How far a place in the water is from its edge; less than nothing on land."""
    point = Vector(point[:2])
    canal = min((point - nearest(point, a, b)).length for a, b in zip(CANAL_LINE, CANAL_LINE[1:]))
    return max(CANAL_WIDTH / 2 - canal, BASIN_RADIUS - from_basin(point))


def nearest(point, a, b):
    along = max(0, min(1, (point - a).dot(b - a) / (b - a).length_squared))
    return a + (b - a) * along


def duck_course():
    """Where the ducks go: down the works' chute, along the canal and into the basin."""
    x, y = WORKS
    chute = [Vector((x + 2.45, y - 0.55, 1.62)), Vector((x + 4.2, y - 0.55, 0.42)),
             Vector((x + 4.75, y - 0.75, WATER_LEVEL))]
    afloat = [point.to_3d() + Vector((0, 0, WATER_LEVEL)) for point in CANAL_LINE]
    end = next(i for i, point in enumerate(afloat) if from_basin(point) < BASIN_RADIUS - 0.2)
    joins = next(i for i, point in enumerate(afloat) if (point - chute[-1]).length < 1.6)
    return evenly(chute[:2] + smooth(chute[2:] + afloat[joins + 2:end:2]), 160)


def evenly(line, count):
    """The same line as `count` points, each as far from the last."""
    lengths = [0.0]
    for a, b in zip(line, line[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    points, i = [], 0
    for k in range(count):
        way = lengths[-1] * k / (count - 1)
        while i < len(line) - 2 and lengths[i + 1] < way:
            i += 1
        part = (way - lengths[i]) / (lengths[i + 1] - lengths[i])
        points.append(line[i].lerp(line[i + 1], part))
    return points


# ------------------------------------------------------------------------------------ the land


def inside(point, outline):
    """Whether a line from the point to the right crosses the outline an odd number of times."""
    x, y = point
    is_inside = False
    for a, b in zip(outline, outline[1:] + outline[:1]):
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
            is_inside = not is_inside
    return is_inside


def triangulate(outlines, scattered):
    """Cuts the plane along outlines. Gives the corners, and for each triangle its three and
    the outlines that it lies in."""
    corners, faces = [], []
    for outline in outlines:
        faces.append(range(len(corners), len(corners) + len(outline)))
        corners += [Vector(point) for point in outline]
    corners += scattered
    points, _, triangles, _, _, made_from = delaunay_2d_cdt(corners, [], faces, 1, 1e-4, True)
    return points, list(zip(triangles, map(set, made_from)))


def scatter(random, step):
    """Places over the whole land, about `step` apart."""
    count = int(36 / step)
    for i in range(count):
        for j in range(count):
            yield Vector(((i + random.random()) * step - 18, (j + random.random()) * step - 18))


def edge_of_land():
    """LAND with a point every two units or so, none quite in line."""
    random, edge = Random(4), []
    for a, b in zip(LAND, LAND[1:] + LAND[:1]):
        a, b = Vector(a), Vector(b)
        out = (b - a).normalized()
        out = Vector((out.y, -out.x))
        edge += [a, (a + b) / 2 + out * random.uniform(-0.05, 0.22)]
    return edge


def land(town):
    """Grass and roads, the holes that the water fills, and the soil under the edge."""
    random = Random(4)
    strip = ribbon(CANAL_LINE, CANAL_WIDTH)
    roads = [ribbon(smooth([spot(*at) for at in places], 1.1), width, random)
             for width, places in ROADS]
    outlines = [edge_of_land(), strip, circle(BASIN, BASIN_RADIUS), QUAY, *roads]
    points, triangles = triangulate(outlines, list(scatter(random, 1.7)))

    def kind(origins):
        return "water" if origins & {1, 2} else "road" if len(origins) > 1 else "grass"

    triangles = [(corners, kind(origins)) for corners, origins in triangles if 0 in origins]
    beside = {}  # what lies on the left of each edge
    for corners, what in triangles:
        for a, b in zip(corners, corners[1:] + corners[:1]):
            beside[a, b] = what
    rim = {corner for (a, b), what in beside.items() if beside.get((b, a)) != what
           for corner in (a, b)}
    swell = [0 if i in rim else random.uniform(-0.05, 0.07) for i in range(len(points))]
    level = {"grass": 0.0, "road": -0.06, "water": WATER_LEVEL}

    for corners, what in triangles:
        middle = sum((points[i] for i in corners), Vector((0, 0))) / 3
        if what != "water":
            tint = SAND if what == "road" else meadow(middle)
            town.face(what, [(*points[i], level[what] + swell[i]) for i in corners], tint, 0.035)
    for (a, b), what in beside.items():
        other = beside.get((b, a))
        if other is None:
            soil(town, points[b], points[a], what)
        elif level[other] < level[what]:
            bottom = -0.8 if other == "water" else level[other]
            tint = STONE_DARK if other == "water" else GRASS_DARK
            town.face("steps", [(*points[b], level[what]), (*points[a], level[what]),
                                (*points[a], bottom), (*points[b], bottom)], tint)


def meadow(at):
    """The grass's colour: broad soft patches of three greens."""
    x, y = at
    wave = math.sin(x * 0.55 + 1.3) + math.sin(y * 0.47 - x * 0.21) + math.sin(x * 0.9 + y * 0.8)
    other = GRASS_LIGHT if wave > 0 else GRASS_DARK
    return [a + (b - a) * min(1, abs(wave) * 0.37) for a, b in zip(GRASS, other)]


def soil(town, a, b, what):
    """The cut side of the land under one piece of its edge, from a to b."""
    top, bottom, tint = {
        "grass": (0, -0.3, GRASS_DARK),
        "road": (-0.06, -0.3, SAND),
        "water": (WATER_LEVEL + 0.05, -1.1, WATER),  # a little up, as the surface moves
    }[what]
    upper = [(*a, bottom), (*b, bottom)]
    town.face("edge", [(*a, top), (*b, top), upper[1], upper[0]], tint, 0.08)
    for tint, depth, inset in ((SOIL, -1.4, 0.25), (SOIL_DARK, -2.6, 0.8)):
        lower = [below(a, depth, inset), below(b, depth, inset)]
        town.face("soil", [upper[0], upper[1], lower[1]], tint, 0.1)
        town.face("soil", [upper[0], lower[1], lower[0]], tint, 0.1)
        upper = lower


def below(point, depth, inset):
    """A rough place under the edge: the same one for both pieces of soil that meet there."""
    random = Random(f"{point.x:.3f} {point.y:.3f} {depth}")
    inward = 1 - (inset + random.uniform(-0.12, 0.12)) / point.length
    return (point.x * inward, point.y * inward, depth + random.uniform(-0.13, 0.13))


def soil_stones(town):
    random = Random(12)
    for a, b in zip(LAND, LAND[1:] + LAND[:1]):
        for _ in range(random.randint(0, 2)):
            depth = random.uniform(0.7, 2.0)
            at = Vector(a).lerp(b, random.random())
            at *= 1 - 0.24 * depth / at.length
            if from_shore(at) < -0.6:
                town.ball((*at, -depth), random.uniform(0.16, 0.36), STONE, 1, (1, 1, 0.8), 0.16)


def water(town):
    """The surface of the canal. Its light is baked with everything else's."""
    # A second outline, a little way in, keeps the distance to the shore exact near it.
    outlines = [
        edge_of_land(),
        ribbon(CANAL_LINE, CANAL_WIDTH + 0.06), circle(BASIN, BASIN_RADIUS + 0.03),
        ribbon(CANAL_LINE, CANAL_WIDTH - 0.6), circle(BASIN, BASIN_RADIUS - 0.3),
    ]
    loose = [at for at in scatter(Random(5), 0.62) if from_shore(at) > 0.45 and inside(at, LAND)]
    points, triangles = triangulate(outlines, loose)
    for corners, origins in triangles:
        if 0 in origins and origins & {1, 2}:
            town.face("water", [(*points[i], WATER_LEVEL) for i in corners], WATER)


def banks(town):
    """The stones along the water."""
    for i in range(0, len(CANAL_LINE) - 2, 2):
        for side in (-1, 1):
            stone(town, [CANAL_LINE[j] + across(j) * side * out
                         for j in (i, i + 2) for out in (0.96, 1.4)])
    for arc in arcs(22):
        stone(town, [Vector(BASIN) + Vector((math.cos(angle), math.sin(angle))) * out
                     for angle in arc for out in (BASIN_RADIUS - 0.04, BASIN_RADIUS + 0.42)])


def stone(town, corners):
    middle = sum(corners, Vector((0, 0))) / len(corners)
    if from_shore(middle) > 0 or not all(inside(corner, LAND) for corner in corners):
        return
    top = 0.1 + town.random.uniform(-0.02, 0.03)
    town.solid([(*middle.lerp(corner, 0.965), z) for corner in corners for z in (-0.75, top)],
               STONE if town.random.random() < 0.75 else STONE_DARK, 0.045, 0.07)


def mouth(town):
    """The stones round the water where the edge of the land cuts through the canal."""
    a, b = next((a, b) for a, b in zip(CANAL_LINE[-2::-1], CANAL_LINE[:0:-1]) if inside(a, LAND))
    with town.frame(*(a + b) / 2, turn=math.degrees(math.atan2(b.y - a.y, b.x - a.x))):
        for side in (-1.2, 1.2):
            town.box((0, side, -1.4), (0.5, 0.44, 1.55), STONE, 0.05)
        town.box((0, 0, -1.35), (0.42, 2.6, 0.28), STONE_DARK, 0.05)


def boom(town):
    """What keeps the ducks from leaving town."""
    i = max(i for i, point in enumerate(CANAL_LINE) if from_basin(point) < BASIN_RADIUS + 0.7)
    a, b = CANAL_LINE[i] - across(i) * 1.1, CANAL_LINE[i] + across(i) * 1.1
    for z in (-0.12, 0.2):
        town.beam((*a, z), (*b, z), 0.12, 0.14, WOOD_LIGHT, 0.02)
    for part in range(6):
        town.post((*a.lerp(b, part / 5), -0.7), 0.08, 0.08, 1.15, WOOD, 6)


def bridge(town):
    """A stone arch, high enough for a duck."""
    steps = [i / 8 for i in range(9)]
    span = [(-2.7 + 5.4 * t, 0.98 * math.sin(math.pi * t) ** 0.8 + 0.03) for t in steps]
    arch = [(-1.15 + 2.3 * t, 0.72 * math.sin(math.pi * t) ** 0.55 - 0.45 * (t in (0, 1)))
            for t in steps]
    with town.frame(*BRIDGE):
        for (y0, z0), (y1, z1), (u0, s0), (u1, s1) in zip(span, span[1:], arch, arch[1:]):
            town.solid([(x, y, z) for x in (-0.95, 0.95) for y, z in (
                (y0, z0 - 0.16), (y1, z1 - 0.16), (y0, z0), (y1, z1))], STONE_DARK, 0, 0.07)
            for side in (-1, 1):
                x = side * 0.86
                town.solid([(x + i * 0.1, y, z) for i in (-1, 1) for y, z in (
                    (y0, z0 - 0.1), (y1, z1 - 0.1), (u0, s0), (u1, s1))], STONE, 0, 0.06)
                town.solid([(x + i * 0.13, y, z) for i in (-1, 1) for y, z in (
                    (y0, z0 - 0.08), (y1, z1 - 0.08), (y0, z0 + 0.34), (y1, z1 + 0.34))],
                    STONE, 0.03, 0.06)
        for x in (-0.88, 0.88):
            for y in (-2.75, 2.75):
                town.box((x, y, -0.1), (0.42, 0.42, 0.72), STONE, 0.04)
                town.box((x, y, 0.6), (0.54, 0.54, 0.12), STONE, 0.04)


# ------------------------------------------------------------------------------- the buildings


def window(town, at, up, width, height, frame_tint, panes=(2, 2), glass=GLASS):
    """In a wall whose outside faces -y: turn the frame for another."""
    town.box((at, 0, up - 0.07), (width + 0.2, 0.12, height + 0.14), frame_tint, 0.02)
    across, high = panes
    for i in range(across):
        for j in range(high):
            w, h = width / across, height / high
            x = at - width / 2 + (i + 0.5) * w
            town.box((x, -0.05, up + j * h + 0.025), (w - 0.05, 0.05, h - 0.05), glass, 0, 0.1)
    town.box((at, -0.06, up - 0.12), (width + 0.3, 0.16, 0.08), frame_tint, 0.02)


def door(town, at, width, height, tint, frame_tint):
    town.box((at, 0, 0), (width + 0.2, 0.12, height + 0.1), frame_tint, 0.02)
    town.box((at, -0.05, 0), (width, 0.06, height), tint, 0.01)
    town.ball((at + width * 0.32, -0.1, height * 0.48), 0.045, GOLD, 1)


def loose_bricks(town, width, height, count, tints, keep_out=()):
    """Bricks that stand a little proud of a wall, which tells what it is made of."""
    for _ in range(count):
        x = town.random.uniform(-width / 2 + 0.3, width / 2 - 0.3)
        z = round(town.random.uniform(0.35, height - 0.25) / 0.2) * 0.2
        if not any(a < x < b and c < z < d for a, b, c, d in keep_out):
            town.box((x, 0, z), (0.36, 0.07, 0.15), town.random.choice(tints), 0.015)


def works(town):
    """The brick works: two sawteeth, a chimney, and a chute over the canal."""
    with town.frame(*WORKS):
        town.box((0, 0, -0.2), (5.2, 4.4, 0.5), STONE_DARK, 0.05)
        town.box((0, 0, 0), (5, 4.2, 2.25), BRICK, 0.03)
        for x in (-2.5, -0.65):
            sawtooth(town, x, 1.85)
        town.box((1.85, 0, 2.2), (1.32, 4.22, 0.2), BRICK_DARK, 0.03)
        town.box((1.85, 0, 2.4), (1.08, 3.9, 0.02), SLATE, 0)
        chimney(town, 1.72, 1.05)
        with town.frame(-0.4, -2.1):
            window(town, -0.9, 0.95, 0.8, 0.8, STONE)
            window(town, 0.4, 0.95, 0.8, 0.8, STONE)
            loose_bricks(town, 5, 2.2, 34, (BRICK_LIGHT, BRICK_DARK), ((-1.6, 1.1, 0.6, 2.0),))
            duck_sign(town, 2.1, 1.75)
        with town.frame(2.5, 0, turn=90):
            window(town, 1.2, 0.95, 0.85, 0.85, STONE)
            loose_bricks(town, 4.2, 2.2, 30, (BRICK_LIGHT, BRICK_DARK),
                         ((0.5, 1.9, 0.6, 2.1), (-1.4, 0.3, 0.9, 2.3)))
        chute(town)
        lean_to(town)
        barrel(town, 0.95, -2.5)
        crate(town, 1.6, -2.5, 0.55, 15)
        crate(town, 1.55, -2.5, 0.42, 40, up=0.55)


def sawtooth(town, x, width):
    low, top = 2.2, 3.3
    for y, thick, tint in ((-2.02, 0.09, BRICK), (2.02, 0.09, BRICK), (0, 1.95, BRICK_DARK)):
        town.solid([(at, y + side * thick, z) for side in (-1, 1)
                    for at, z in ((x, low), (x + width - 0.08, low), (x + width - 0.08, top))],
                   tint)
    town.solid([(at, y, z + up) for y in (-2.2, 2.2) for up in (0, 0.13)
                for at, z in ((x - 0.08, low), (x + width + 0.1, top))], SLATE, 0.02)
    with town.frame(x + width - 0.06, 0, turn=90):
        for i in range(-2, 3):
            town.box((i * 0.76, 0, 2.36), (0.68, 0.1, 0.78), GLASS, 0.02, 0.12)


def chimney(town, x, y):
    town.post((x, y, 2.2), 0.78, 0.56, 2.5, BRICK, 8, 0.03)
    for i in range(8):
        with town.frame(x, y, turn=i * 45 + 22.5):
            town.box((0, -0.62, 2.7 + 0.3 * (i * 3 % 5)), (0.3, 0.1, 0.14), BRICK_LIGHT, 0.015)
    for arc in arcs(8):
        town.solid([(x + out * math.cos(angle), y + out * math.sin(angle), z)
                    for angle in arc for out in (0.4, 0.74) for z in (4.6, 5.02)],
                   BRICK_DARK, 0.03)
    town.post((x, y, 4.62), 0.45, 0.45, 0.12, BLACK)


def chute(town):
    """Duck-sized, from a hatch in the wall to just above the water."""
    y, top, foot = -0.55, Vector((2.45, -0.55, 1.52)), Vector((4.3, -0.55, 0.3))
    with town.frame(2.5, y, turn=90):
        town.box((0, 0, 1.25), (1.35, 0.14, 1.2), STONE, 0.03)
        town.box((0, -0.05, 1.38), (1.1, 0.06, 0.98), BLACK, 0)
    town.beam(top, foot, 1.0, 0.1, WOOD, 0.015)
    for side in (-1, 1):
        rail = Vector((0, side * 0.5, 0.12))
        town.beam(top + rail, foot + rail, 0.1, 0.34, WOOD_LIGHT, 0.015)
        for x, z in ((3.15, 1.0), (3.95, 0.46)):
            town.beam((x, y + side * 0.42, -0.7), (x, y + side * 0.42, z), 0.12, 0.12, WOOD_DARK)


def duck_sign(town, x, z):
    """No name on it: everybody knows whose works this is."""
    with town.frame(x, -0.1, up=z):
        town.disc((0, 0, 0), 0.42, 0.08, CREAM, 12, 0.015)
        town.solid([(0.21 * math.cos(angle) - 0.04, y, 0.13 * math.sin(angle) - 0.1)
                    for angle in turns(8) for y in (-0.02, -0.09)], YELLOW)
        town.disc((0.08, -0.06, 0.1), 0.11, 0.08, YELLOW, 8)
        town.box((0.22, -0.06, 0.06), (0.12, 0.06, 0.06), BEAK, 0)


def lean_to(town):
    """The office, where nobody has been since the ducks."""
    with town.frame(-1.75, -2.75):
        town.box((0, 0, 0), (1.35, 1.3, 1.25), BRICK, 0.03)
        town.solid([(x, y, z + up) for x in (-0.8, 0.8) for up in (0, 0.12)
                    for y, z in ((-0.8, 1.2), (0.68, 1.75))], WOOD_DARK, 0.02)
        with town.frame(0, -0.65):
            door(town, 0, 0.62, 0.95, WOOD, WOOD_DARK)


def barrel(town, x, y):
    town.post((x, y, 0), 0.25, 0.31, 0.32, WOOD, 10)
    town.post((x, y, 0.32), 0.31, 0.25, 0.32, WOOD, 10)
    for z in (0.12, 0.46):
        town.post((x, y, z), 0.315, 0.315, 0.06, IRON, 10)


def crate(town, x, y, size, turn, up=0.0):
    with town.frame(x, y, up, turn):
        town.box((0, 0, 0), (size, size, size), WOOD_LIGHT, 0.02)
        edge = size / 2
        for wall in (0, 90):
            with town.frame(0, 0, turn=wall):
                for z in (0.05, size - 0.05):
                    town.box((0, -edge, z - 0.05), (size + 0.03, 0.06, 0.1), WOOD, 0)
                town.beam((-edge, -edge, 0.05), (edge, -edge, size - 0.05), 0.05, 0.08, WOOD)


def shop(town):
    """The bath shop, with what it sells on the roof."""
    with town.frame(*SHOP):
        town.box((0, 0, -0.2), (4.4, 3.8, 0.32), STONE, 0.04)
        town.box((0, 0, 0), (4.2, 3.6, 2.6), CREAM, 0.03, 0.01)
        town.box((0, 0, 0), (4.3, 3.7, 0.42), RED, 0.03)
        town.box((0, 0, 2.5), (4.42, 3.82, 0.24), CREAM, 0.04, 0.01)
        town.box((0, 0, 2.7), (3.9, 3.3, 0.05), SAND, 0, 0.01)
        for side in (-1, 1):
            town.box((0, side * 1.8, 2.7), (4.5, 0.2, 0.24), CREAM, 0.03, 0.01)
            town.box((side * 2.15, 0, 2.7), (0.2, 3.6, 0.24), CREAM, 0.03, 0.01)
        with town.frame(0, -1.8):
            for x in (-1.32, 1.32):
                window(town, x, 0.55, 1.15, 1.0, WOOD, (1, 1), GLASS_LIGHT)
                goods(town, x)
            door(town, 0, 0.8, 1.5, WOOD, WOOD_DARK)
            town.box((0, -0.09, 0.62), (0.52, 0.04, 0.7), GLASS_LIGHT, 0)
            awning(town, 4.1)
        with town.frame(2.1, 0, turn=90):
            window(town, 0, 0.55, 2.4, 1.15, WOOD, (2, 1), GLASS_LIGHT)
            goods(town, -0.6)
            goods(town, 0.6)
        with town.frame(0, 0.05, up=2.75):
            bath(town)


def goods(town, x):
    for i, tint in enumerate((YELLOW, PINK, LEAF_BLUE)):
        town.box((x - 0.3 + 0.3 * i, -0.09, 0.6), (0.17, 0.04, 0.26 + 0.12 * (i % 2)), tint, 0.01)


def awning(town, width):
    stripes = 10
    for i in range(stripes):
        tint = WHITE if i % 2 else RED
        with town.frame((i + 0.5) * width / stripes - width / 2, 0):
            half = width / stripes / 2
            town.solid([(x, y, z + up) for x in (-half, half) for up in (0, 0.07)
                        for y, z in ((0.02, 2.36), (-0.9, 1.98))], tint, 0, 0.02)
            town.solid([(x, y, z) for y in (-0.92, -0.85) for side in (-half, half)
                        for x, z in ((side, 2.04), (side, 1.84), (side * 0.55, 1.76))],
                       tint, 0, 0.02)


def bath(town):
    """Claw feet, a high end, and a duck of the size that the owner has in mind."""
    def oval(angle, out, z):
        return (out * math.cos(angle), 0.58 * out * math.sin(angle), z)

    town.solid([oval(angle, out, z) for angle in turns(20)
                for out, z in ((0.62, 0.4), (1.2, 0.7), (1.5, 1.5))], WHITE, 0, 0.01)
    town.solid([oval(angle, 1.42, z) for angle in turns(20) for z in (1.45, 1.52)], WATER, 0, 0)
    for arc in arcs(20):
        town.solid([oval(angle, out, z + 0.3 * max(0, -math.cos(angle)) ** 2)
                    for angle in arc for out in (1.36, 1.58) for z in (1.39, 1.63)],
                   WHITE, 0.03, 0.01)
    for x in (-1, 1):
        for y in (-1, 1):
            town.beam((x * 0.85, y * 0.42, 0.6), (x, y * 0.52, 0.15), 0.17, 0.17, GOLD, 0.02)
            town.ball((x * 1.04, y * 0.55, 0.11), 0.15, GOLD, 1)
    for x, y, size in ((-1.0, -0.3, 0.2), (-0.85, 0.05, 0.15), (-1.05, 0.25, 0.17),
                       (0.95, -0.42, 0.14), (1.15, 0.1, 0.12)):
        town.ball((x, y, 1.57), size, WHITE, 1)
    with town.frame(0.05, 0, up=1.51, size=2.05):
        duck(town)


def tower(town):
    """Goose & Daughters. The statue on the roof is a model of its own."""
    with town.frame(*TOWER):
        town.box((0, 0, -0.2), (3.3, 3.3, 0.42), STONE_DARK, 0.05)
        town.box((0, 0, 0.1), (2.95, 2.95, 0.55), SLATE, 0.05)
        town.box((0, 0, 0.3), (2.5, 2.5, 5.2), STONE_DARK, 0.03, 0.02)
        for x in (-1.2, 1.2):
            for y in (-1.2, 1.2):
                town.box((x, y, 0.3), (0.42, 0.42, 5.2), SLATE, 0.03)
        town.box((0, 0, 5.4), (3.0, 3.0, 0.3), STONE_DARK, 0.05)
        town.box((0, 0, 5.68), (2.7, 2.7, 0.14), SLATE, 0.03)
        town.solid([(x * half, y * half, z) for x in (-1, 1) for y in (-1, 1)
                    for half, z in ((1.3, 5.8), (0.16, 7.3))], SLATE, 0.03)
        for turn in (0, 90):
            with town.frame(0, 0, turn=turn), town.frame(0, -1.25):
                for floor in range(4):
                    for x in (-0.6, 0, 0.6):
                        slit(town, x, 1.25 + floor * 1.02)
        with town.frame(0, -1.25):
            town.box((0, -0.05, 0.2), (1.0, 0.24, 1.75), SLATE, 0.03)
            town.box((0, -0.16, 0.2), (0.6, 0.06, 1.4), BLACK, 0)
            for i in range(3):
                town.box((0, -0.35 - 0.2 * i, 0.16 - 0.16 * i), (1.3 + 0.2 * i, 0.5, 0.16),
                         STONE, 0.02)


def slit(town, x, z):
    town.box((x, 0, z), (0.36, 0.06, 0.62), SLATE, 0.01)
    town.box((x, -0.02, z + 0.04), (0.24, 0.06, 0.54), GLASS_DARK, 0)
    town.box((x, -0.05, z - 0.07), (0.44, 0.14, 0.07), STONE, 0.01)


def houses(town):
    for at, turn, roof in HOUSES:
        house(town, at, turn, roof)


def house(town, at, turn, roof):
    with town.frame(*at, turn=turn):
        town.box((0, 0, -0.1), (2.75, 2.35, 0.32), STONE_DARK, 0.04)
        town.solid([(x, y, z) for x in (-1.3, 1.3)
                    for y, z in ((-1.1, 0), (1.1, 0), (-1.1, 1.45), (1.1, 1.45), (0, 2.45))],
                   CREAM, 0.03, 0.01)
        for side in (-1, 1):
            town.solid([(x, side * y, z + up) for x in (-1.5, 1.5) for up in (0, 0.14)
                        for y, z in ((1.38, 1.18), (0, 2.45))], roof, 0.02, 0.03)
        town.beam((-1.52, 0, 2.6), (1.52, 0, 2.6), 0.2, 0.12, roof, 0.03)
        town.box((-0.6, 0.45, 1.6), (0.42, 0.42, 1.25), STONE, 0.03)
        town.box((-0.6, 0.45, 2.85), (0.54, 0.54, 0.14), STONE_DARK, 0.03)
        for side in (0, 180):
            with town.frame(0, 0, turn=side), town.frame(0, -1.1):
                for x in (-0.62, 0.62):
                    window(town, x, 0.62, 0.55, 0.6, WOOD)
        with town.frame(1.3, 0, turn=90):
            door(town, -0.35, 0.55, 1.1, WOOD, WOOD_DARK)
            town.box((-0.35, -0.25, 0), (0.85, 0.45, 0.13), STONE, 0.02)
            window(town, 0.55, 0.65, 0.42, 0.5, WOOD)
            window(town, 0, 1.62, 0.3, 0.32, WOOD, (1, 1))


# ------------------------------------------------------------------------ trees and small things


def tree(town, at, height, tint, balls):
    """A trunk and a few balls of leaves."""
    with town.frame(*at):
        crown = height * 0.3
        trunk(town, height * 0.5, 0.1 + height * 0.035)
        for i in range(balls):
            leaves(town, branch(town, i / balls, crown, height * 0.5), crown, tint)
        crown_of(town, height * 0.5, crown, tint)


def rubber_tree(town, at, height, tint):
    """Taller, on three branches, and tapped on the side that we see."""
    with town.frame(*at):
        crown, top, thick = height * 0.27, height * 0.6, 0.1 + height * 0.035
        trunk(town, top, thick)
        for i in range(3):
            x, y, z = tip = branch(town, i / 3, crown, top)
            town.beam((0, 0, top * 0.75), (x * 0.8, y * 0.8, z), 0.12, 0.12, WOOD_DARK)
            leaves(town, tip, crown, tint)
        crown_of(town, top, crown, tint)
        with town.frame(0, 0, turn=45):  # so that -y is towards the camera
            for z in (0.96, 1.12):
                town.beam((-thick * 0.75, -thick * 0.82, z), (thick * 0.6, -thick * 0.97, z - 0.22),
                          0.05, 0.045, WHITE)
            town.post((thick * 0.5, -thick - 0.12, 0.42), 0.11, 0.17, 0.26, WHITE)
            town.post((thick * 0.5, -thick - 0.12, 0.675), 0.13, 0.13, 0.02, CREAM)


def trunk(town, height, thick):
    town.post((0, 0, -0.1), thick * 1.7, thick, 0.35, WOOD_DARK, 7)
    town.post((0, 0, 0.2), thick, thick * 0.75, height, WOOD_DARK, 7)


def branch(town, turn, crown, height):
    """Where a branch ends."""
    angle = math.tau * turn + town.random.uniform(0.2, 0.9)
    return (0.85 * crown * math.cos(angle), 0.85 * crown * math.sin(angle),
            height + town.random.uniform(0.1, 0.4))


def leaves(town, at, crown, tint):
    town.ball(at, crown * town.random.uniform(0.6, 0.72), tint, 2, rough=0.05, vary=0.09)


def crown_of(town, height, crown, tint):
    town.ball((0, 0, height + crown * 0.75), crown, tint, 2, (1.05, 1.05, 0.95), 0.05, 0.09)


def fern(town, at):
    with town.frame(*at):
        for i in range(8):
            with town.frame(0, 0, turn=i * 45):
                bend = 0.5 + 0.12 * (i % 2)
                town.solid([(0, 0, 0.05), (0.42, -0.13, bend), (0.42, 0.13, bend),
                            (0.42, 0, bend + 0.05), (0.92, 0, 0.24)], LEAF, 0, 0.12)


def tuft(town, at):
    random = town.random
    with town.frame(*at, turn=45, size=random.uniform(0.8, 1.25)):
        for x in (-0.13, -0.04, 0.05, 0.14):
            y = random.uniform(-0.1, 0.1)
            tip = (x * random.uniform(2.2, 3.2), y, random.uniform(0.24, 0.42))
            town.solid([(x - 0.05, y, -0.05), (x + 0.05, y, -0.05), (x, y + 0.05, -0.05), tip],
                       LEAF, 0, 0.15)


def flowers(town, at, tint):
    random = town.random
    for _ in range(5):
        x, y = at[0] + random.uniform(-0.45, 0.45), at[1] + random.uniform(-0.45, 0.45)
        height = random.uniform(0.12, 0.22)
        town.beam((x, y, -0.03), (x, y, height), 0.03, 0.03, LEAF)
        town.ball((x, y, height + 0.04), 0.075, tint, 1, (1, 1, 0.7))


def lamp(town, at):
    with town.frame(*at):
        town.post((0, 0, -0.05), 0.17, 0.12, 0.22, IRON, 8)
        town.post((0, 0, 0.1), 0.055, 0.045, 1.75, IRON, 6)
        town.post((0, 0, 1.8), 0.08, 0.17, 0.08, IRON, 6)
        town.post((0, 0, 1.88), 0.1, 0.15, 0.3, LAMPLIGHT, 6)
        town.post((0, 0, 2.18), 0.22, 0.03, 0.2, IRON, 6)


def fence(town, start, end):
    start, end = Vector(start), Vector(end)
    count = max(2, round((end - start).length / 0.9))
    for i in range(count + 1):
        x, y = start.lerp(end, i / count)
        town.box((x, y, -0.05), (0.13, 0.13, 0.68), WOOD, 0.02)
    for z in (0.24, 0.48):
        town.beam((*start, z), (*end, z), 0.06, 0.11, WOOD_LIGHT, 0.01)


def bench(town, at, turn):
    """For watching ducks. There is one already."""
    with town.frame(*at, turn=turn):
        for x in (-0.55, 0.55):
            town.box((x, 0, 0), (0.1, 0.42, 0.3), IRON, 0.01)
            town.beam((x, 0.2, 0.2), (x, 0.3, 0.78), 0.08, 0.08, IRON)
        for y in (-0.14, 0.02, 0.18):
            town.box((0, y - 0.03, 0.3), (1.4, 0.13, 0.06), WOOD_LIGHT, 0.01)
        for z in (0.45, 0.62):
            town.box((0, 0.27, z), (1.4, 0.06, 0.12), WOOD_LIGHT, 0.01)
        with town.frame(0.3, 0, up=0.42, turn=-90, size=0.42):
            duck(town)


def jetty(town, at, turn):
    """Room for one."""
    with town.frame(*at, turn=turn):
        for i in range(4):
            town.box((0, 0.2 - 0.2 * i, 0.12), (0.8, 0.17, 0.07), WOOD_LIGHT, 0.01, 0.1)
        for x in (-0.34, 0.34):
            town.post((x, -0.42, -0.7), 0.07, 0.07, 1.15, WOOD_DARK, 6)


def lifebelt(town, at):
    """In case a duck should fall in."""
    with town.frame(*at, turn=45):
        town.post((0, 0, 0), 0.06, 0.06, 1.0, WHITE, 6)
        for i, arc in enumerate(arcs(8)):
            town.solid([(out * math.cos(angle), y, 0.82 + out * math.sin(angle))
                        for angle in arc for out in (0.15, 0.31) for y in (-0.07, -0.17)],
                       RED if i % 2 else WHITE, 0.01, 0.02)


def handcart(town, at, turn):
    """Two that were bought, on their way to a bath."""
    with town.frame(*at, turn=turn):
        town.box((0, 0, 0.32), (1.5, 0.85, 0.1), WOOD_LIGHT, 0.02)
        for side in (-0.42, 0.42):
            town.box((0, side, 0.4), (1.5, 0.07, 0.24), WOOD, 0.02)
            town.beam((0.7, side, 0.38), (1.35, side, 0.62), 0.07, 0.07, WOOD_DARK)
            town.disc((-0.25, side * 1.25, 0.32), 0.32, 0.1, WOOD_DARK, bevel=0.02)
        town.box((0.55, 0, 0), (0.09, 0.5, 0.33), WOOD_DARK, 0.01)
        for x, facing in ((-0.36, 10), (0.36, -25)):
            with town.frame(x, 0, up=0.52, turn=facing, size=0.72):
                duck(town)


def blackboard(town, at, turn):
    with town.frame(*at, turn=turn):
        for side in (-1, 1):
            town.solid([(x, side * y + t, z) for x in (-0.3, 0.3) for t in (-0.03, 0.03)
                        for y, z in ((0.24, 0), (0.03, 0.85))], WOOD, 0.01)
        town.solid([(x, y, z) for x in (-0.23, 0.23)
                    for y, z in ((-0.265, 0.16), (-0.12, 0.76), (-0.22, 0.2), (-0.09, 0.76))],
                   BLACK)


def allotment(town, at):
    """Cabbages, and somebody to keep the geese off them."""
    with town.frame(*at):
        town.box((0, 0, -0.1), (2.9, 2.1, 0.17), SOIL, 0.03)
        for y, tint in ((-0.65, LEAF_LIGHT), (0, LEAF_BLUE), (0.65, ORANGE)):
            for x in (-1.1, -0.55, 0, 0.55, 1.1):
                if (x, y) != (0, 0):
                    town.ball((x, y, 0.12), 0.19, tint, 1, (1, 1, 0.8), 0.12)
        with town.frame(0, 0, turn=45):
            town.post((0, 0, 0), 0.05, 0.05, 1.05, WOOD_DARK, 6)
            town.beam((-0.45, 0, 0.72), (0.45, 0, 0.72), 0.07, 0.07, WOOD_DARK)
            town.solid([(x * half, y, z) for x in (-1, 1) for y in (-0.09, 0.09)
                        for half, z in ((0.3, 0.8), (0.2, 0.35))], BLUE, 0.01)
            town.ball((0, 0, 0.96), 0.15, CREAM, 1)
            town.post((0, 0, 1.03), 0.26, 0.24, 0.04, IRON)
            town.post((0, 0, 1.05), 0.15, 0.15, 0.24, IRON)


def topiary(town, at):
    """The goose's garden. It is clipped on Fridays."""
    with town.frame(*at):
        town.box((0, 0, -0.05), (1.0, 1.0, 0.45), LEAF_BLUE, 0.06, 0.08)
        with town.frame(0, 0, up=0.05, size=0.85):
            goose(town, LEAF_BLUE, 0.1)


# ------------------------------------------------------------------------- the duck, the goose


def egg(model, at, size, rings, tint, vary, sides=10):
    """`rings` gives how wide it is at each height, both as parts of its size."""
    x, y, z = at
    long, wide, high = size
    model.solid([(x + long * width * math.cos(angle), y + wide * width * math.sin(angle),
                  z + high * up) for up, width in rings for angle in turns(sides)], tint, vary=vary)


BALL = ((-0.94, 0.34), (-0.5, 0.87), (0.05, 1.0), (0.58, 0.81), (0.95, 0.3))


def duck(model, body=YELLOW, wing=YELLOW_DARK, beak=BEAK, eye=BLACK, vary=0.02):
    """It looks along x, floats at height 0, and is about one unit long."""
    egg(model, (-0.03, 0, 0.13), (0.43, 0.35, 0.31),
        ((-0.95, 0.6), (-0.4, 0.93), (0.15, 1.0), (0.65, 0.84), (1.0, 0.45)), body, vary)
    egg(model, (0.16, 0, 0.62), (0.29, 0.28, 0.28), BALL, body, vary)
    model.solid([(x, side * y, z) for side in (-1, 1) for x, y, z in (  # the tail
        (-0.2, 0.22, 0.05), (-0.2, 0.22, 0.38), (-0.42, 0.16, 0.3), (-0.55, 0.07, 0.5),
        (-0.46, 0, 0.53))], body, vary=vary)
    for y, z, reach, thick in ((0.13, 0.575, 0.63, 0.055), (0.11, 0.53, 0.57, 0.04)):
        model.solid([(x, side * wide, z + up) for side in (-1, 1) for x, wide, up in (
            (0.36, y, 0), (0.36, y, thick), (reach, y * 0.7, 0.01), (reach, y * 0.7, thick * 0.7))],
            beak, vary=vary)
    for side in (-1, 1):
        model.disc((0.345, side * 0.2, 0.7), 0.057, 0.07, eye, 6)
        model.solid([(x, side * y, z) for x, z, out in (
            (0.12, 0.16, 0.385), (0.08, 0.3, 0.385), (-0.34, 0.36, 0.3), (-0.12, 0.08, 0.385))
            for y in (0.2, out)], wing, vary=vary)


def goose(model, tint, vary):
    """It looks along x, and stands. No daughter of hers ever slouched."""
    egg(model, (-0.12, 0, 0.92), (0.72, 0.4, 0.38), BALL, tint, vary, 12)
    model.solid([(x, side * y, z) for side in (-1, 1) for x, y, z in (  # the tail
        (-0.45, 0.25, 0.78), (-0.45, 0.25, 1.15), (-1.05, 0.1, 1.12), (-0.98, 0.08, 1.02))],
        tint, vary=vary)
    neck = [(0.3, 0.95, 0.27), (0.56, 1.24, 0.19), (0.6, 1.6, 0.13), (0.5, 1.98, 0.115),
            (0.52, 2.3, 0.12)]
    for piece in zip(neck, neck[1:]):
        model.solid([(x + thick * math.cos(angle), thick * math.sin(angle), z)
                     for x, z, thick in piece for angle in turns(8)], tint, vary=vary)
    egg(model, (0.6, 0, 2.4), (0.25, 0.17, 0.18), BALL, tint, vary, 8)
    model.solid([(x, side * y, z) for side in (-1, 1) for x, y, z in (  # the beak
        (0.74, 0.11, 2.29), (0.74, 0.11, 2.48), (1.12, 0.05, 2.26), (1.12, 0.05, 2.31))],
        tint, vary=vary)
    for side in (-1, 1):
        model.solid([(x, side * y, z) for x, z, out in (  # a wing
            (0.3, 0.95, 0.45), (0.05, 1.14, 0.45), (-0.8, 1.16, 0.3), (-0.5, 0.84, 0.45),
            (0.1, 0.74, 0.45)) for y in (0.3, out)], tint, vary=vary)
        model.post((-0.05, side * 0.17, 0.05), 0.055, 0.075, 0.6, tint, 6, vary=vary)
        model.solid([(x, side * 0.17 + y, z) for x, y, z in (  # a foot
            (-0.14, 0, 0), (-0.14, 0, 0.08), (0.24, -0.14, 0), (0.24, 0.14, 0), (0.24, -0.14, 0.05),
            (0.24, 0.14, 0.05))], tint, vary=vary)


# --------------------------------------------------------------------- the whole town, in order


def farm(town):
    for i, at in enumerate(GROVE):
        rubber_tree(town, at, 3.5 + 0.35 * (i * 5 % 3), (LEAF, LEAF_BLUE, LEAF_LIGHT)[i % 3])


def trees(town):
    for right, away, height, balls, tint in (
        (-15.4, -4.0, 2.4, 0, LEAF_LIGHT), (-14.0, -5.4, 2.8, 0, LEAF_BLUE),
        (-6.8, 9.6, 2.9, 1, LEAF_BLUE), (-5.8, -2.4, 2.2, 2, LEAF),
        (-4.6, -10.9, 2.0, 0, LEAF_BLUE), (-2.6, -11.7, 1.8, 2, LEAF_LIGHT),
        (1.4, 2.8, 2.9, 2, LEAF_BLUE), (2.4, 9.6, 2.6, 1, LEAF),
        (3.0, 1.2, 2.6, 1, LEAF_LIGHT), (3.4, -12.6, 1.7, 1, LEAF), (7.6, 8.8, 2.9, 1, LEAF_LIGHT),
        (10.0, 7.6, 2.6, 1, LEAF_BLUE), (13.8, -4.8, 2.6, 1, LEAF_BLUE),
        (14.6, 3.2, 2.4, 0, LEAF_LIGHT), (15.2, -3.0, 2.2, 2, LEAF_LIGHT),
    ):
        tree(town, spot(right, away), height, tint, balls)
    for right, away in ((-13.9, 1.9), (-9.9, 1.7), (-14.6, -0.3), (-11.7, 4.0), (-8.0, 6.3)):
        fern(town, spot(right, away))


def small_things(town):
    for at in ((-7.3, -10.4), (-2.6, -2.9), (3.8, -3.8), (8.9, -0.9), (13.7, -8.2), (10.9, 3.6)):
        lamp(town, spot(*at))
    for a, b in (((-14.6, -6.6), (-12.8, -8.9)), ((-0.6, -11.6), (1.8, -12.1)),
                 ((13.9, 1.9), (12.0, 2.9)), ((-6.9, -3.0), (-5.0, -4.1))):
        fence(town, spot(*a), spot(*b))
    bench(town, spot(2.0, -5.0), 45)
    jetty(town, spot(0.6, -9.05), 225)
    lifebelt(town, spot(3.0, -6.0))
    blackboard(town, spot(7.2, -5.0), 20)
    crate(town, *spot(13.2, -6.5), 0.55, 20)
    handcart(town, spot(11.4, -8.5), 100)
    allotment(town, spot(-2.0, 0.0))
    topiary(town, spot(4.6, 1.9))
    topiary(town, spot(7.2, 0.0))


def ground_cover(town):
    """Tufts, flowers and pebbles wherever there is grass or road and nothing else."""
    random = Random(21)
    roads = [QUAY] + [ribbon(smooth([spot(*at) for at in places], 1.1), width + 0.5)
                      for width, places in ROADS]
    taken = [(WORKS, 3.6), (SHOP, 3.2), (TOWER, 2.6), (BRIDGE, 2.4), (spot(-2.0, 0.0), 2.0),
             *((at, 2.1) for at, *_ in HOUSES)]
    for at in scatter(random, 1.25):
        if (not inside(at * 1.06, LAND) or from_shore(at) > -0.8
                or any((at - Vector(middle)).length < reach for middle, reach in taken)):
            continue
        if any(inside(at, road) for road in roads):
            if random.random() < 0.3:
                size = random.uniform(0.07, 0.14)
                town.ball((*at, -0.07), size, SAND, 1, (1, 1, 0.45), 0.1)
        elif random.random() < 0.42:
            tuft(town, at)
        elif random.random() < 0.2:
            flowers(town, at, random.choice((WHITE, YELLOW, PINK, WHITE)))


def build_town():
    """The buildings are parts of their own, in the order of Place in town.h, so that the
    game can light up one of them."""
    town = Model()
    for part, builders in (
        ("land", (land, soil_stones, banks, mouth, boom, bridge, houses, trees, small_things,
                  ground_cover)),
        ("farm", (farm,)), ("works", (works,)), ("shop", (shop,)), ("goose", (tower,)),
        ("water", (water,)),
    ):
        town.part = part
        for build in builders:
            build(town)
    return town


# ----------------------------------------------------------------------- what the camera sees


def seen_and_unseen(model):
    """The faces that the camera sees some of, and the others, which only cast shadows. Ground
    and water are kept even behind things: the smallest gap in them would show the backdrop."""
    tree = BVHTree.FromPolygons(model.vertices, model.faces)
    seen, unseen = [], []
    for i, face in enumerate(model.faces):
        corners = [model.vertices[j] for j in face]
        is_seen = faces_camera(corners) and (i in model.sheets or is_clear(corners, tree))
        (seen if is_seen else unseen).append(i)
    return seen, unseen


def faces_camera(corners):
    normal = sum((a.cross(b) for a, b in zip(corners, corners[1:] + corners[:1])), Vector())
    return normal.normalized().dot(TO_CAMERA) > 0.02


def is_clear(corners, tree):
    """Whether there is nothing between the camera and at least some of a face."""
    return any(tree.ray_cast(at + TO_CAMERA * 0.002, TO_CAMERA)[0] is None
               for a, b in zip(corners[1:], corners[2:])
               for at in across_triangle(corners[0], a, b))


def across_triangle(a, b, c, step=0.12):
    middle = (a + b + c) / 3
    a, b, c = (corner.lerp(middle, 0.03) for corner in (a, b, c))
    rows = max(2, math.ceil(max((b - a).length, (c - a).length, (c - b).length) / step))
    for i in range(rows + 1):
        for j in range(rows + 1 - i):
            yield a + (b - a) * (i / rows) + (c - a) * (j / rows)


# ---------------------------------------------------------------------------- Blender's side


def to_object(model, name, chosen=None):
    """A mesh object of the model's faces, or of the chosen ones, with their colours."""
    chosen = range(len(model.faces)) if chosen is None else chosen
    used = sorted({j for i in chosen for j in model.faces[i]})
    place = {j: k for k, j in enumerate(used)}
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([model.vertices[j] for j in used], [],
                     [[place[j] for j in model.faces[i]] for i in chosen])
    paint = mesh.color_attributes.new("paint", "FLOAT_COLOR", "CORNER")
    paint.data.foreach_set("color", [c for i in chosen for _ in model.faces[i]
                                     for c in (*model.colours[i], 1)])
    mesh.materials.append(bpy.data.materials.get("painted") or material("painted", painted))
    made = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(made)
    return made


def select(*objects):
    bpy.ops.object.select_all(action="DESELECT")
    for one in objects:
        one.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def material(name, surface):
    """A material whose surface is what `surface(nodes, links)` gives."""
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    nodes, links = made.node_tree.nodes, made.node_tree.links
    nodes.clear()
    links.new(surface(nodes, links), nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    return made


def painted(nodes, links):
    """Matt, and of the colour that the model's face has."""
    paint = nodes.new("ShaderNodeVertexColor")
    paint.layer_name = "paint"
    matt = nodes.new("ShaderNodeBsdfDiffuse")
    links.new(paint.outputs["Color"], matt.inputs["Color"])
    nodes.active = nodes.new("ShaderNodeTexImage")  # what a bake writes to
    return matt.outputs["BSDF"]


def set_up_light(sun_at):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.diffuse_bounces = 3
    use_gpu(scene)
    tint, strength = SKY_LIGHT
    scene.world = bpy.data.worlds.new("sky")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes["Background"]
    sky.inputs["Color"].default_value = (*tint, 1)
    sky.inputs["Strength"].default_value = strength
    light = bpy.data.lights.new("sun", "SUN")
    light.color, light.energy = SUN_LIGHT
    light.angle = math.radians(1.2)
    sun = bpy.data.objects.new("sun", light)
    sun.rotation_euler = sun_at.to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(sun)


def use_gpu(scene):
    """The GPU where Blender can use one; the CPU gives the same picture, slowly."""
    preferences = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            preferences.compute_device_type = kind
        except TypeError:  # not in this Blender
            continue
        preferences.get_devices()
        if any(device.type == kind for device in preferences.devices):
            for device in preferences.devices:
                device.use = device.type == kind
            scene.cycles.device = "GPU"
            return


# --------------------------------------------------------------------------------- the texture


def unwrap(town):
    """Lays the town out in the texture as the camera sees it, solid by solid: each then gets
    as much of the texture as it takes of the picture."""
    layer = town.data.uv_layers.new(name="light")
    corners = np.empty(len(town.data.vertices) * 3)
    town.data.vertices.foreach_get("co", corners)
    corners = corners.reshape(-1, 3)
    flat = np.stack([corners @ np.array(CAMERA_RIGHT), corners @ np.array(CAMERA_UP)], axis=1)
    order = np.empty(len(town.data.loops), dtype=int)
    town.data.loops.foreach_get("vertex_index", order)
    layer.uv.foreach_set("vector", (flat[order] / 40 + 0.5).ravel())
    select(town)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(shape_method="CONCAVE", rotate=True, rotate_method="CARDINAL",
                            scale=True, margin_method="FRACTION", margin=3 / TEXTURE_SIZE)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(kind, samples, **options):
    """One of Cycles' passes over the selected object, as an image of the texture's size."""
    image = bpy.data.images.new(kind, TEXTURE_SIZE, TEXTURE_SIZE, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    bpy.data.materials["painted"].node_tree.nodes.active.image = image
    bpy.context.scene.cycles.samples = samples
    bpy.ops.object.bake(type=kind, margin=0, **options)
    return image


def pixels(image):
    values = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(values)
    return values.reshape(image.size[1], image.size[0], 4)


def spread(image, least):
    """Lets the pixels at the edge of what was baked run a little way into the dark: where
    nothing was baked, or where one solid goes into another and has no light. Without this a
    dark line would show wherever two solids meet."""
    def beside(values):
        return [np.roll(values, step, axis) for step, axis in ((1, 0), (-1, 0), (1, 1), (-1, 1))]

    values = pixels(image)
    light = values[..., :3].sum(axis=2)
    near = beside(light)
    is_dark = (light < least) | ((np.minimum.reduce(near) < least)
                                 & (light < 0.6 * np.maximum.reduce(near)))
    for _ in range(5):
        lit = [~dark for dark in beside(is_dark)]
        count = sum(one.astype(np.float32) for one in lit)
        total = sum(value * one[..., None] for value, one in zip(beside(values), lit))
        filled = is_dark & (count > 0)
        values[filled] = total[filled] / count[filled, None]
        is_dark &= ~filled
    image.pixels.foreach_set(values.ravel())
    return image


def denoise(light, normal):
    """The light without its grain."""
    scene = bpy.context.scene
    scene.render.resolution_x = scene.render.resolution_y = TEXTURE_SIZE
    scene.render.resolution_percentage = 100
    group = bpy.data.node_groups.new("denoise", "CompositorNodeTree")
    scene.compositing_node_group = group
    group.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    clean = group.nodes.new("CompositorNodeDenoise")
    for image, socket in ((light, "Image"), (normal, "Normal")):
        source = group.nodes.new("CompositorNodeImage")
        source.image = image
        group.links.new(source.outputs["Image"], clean.inputs[socket])
    group.links.new(clean.outputs["Image"], group.nodes.new("NodeGroupOutput").inputs["Image"])
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.render.filepath = str(Path(bpy.app.tempdir) / "light.exr")
    bpy.ops.render.render(write_still=True)
    result = bpy.data.images.load(scene.render.filepath)
    result.colorspace_settings.name = "Non-Color"
    return result


def develop(paint, light):
    """What the game shows: paint in light, with the brightest light held back, as sRGB."""
    lit = paint * light
    lit = np.where(lit < 0.8, lit, 1 - 0.2 * np.exp(-(lit - 0.8) / 0.2))
    bright = 1.055 * np.maximum(lit, 1e-6) ** (1 / 2.4) - 0.055
    return np.where(lit < 0.0031308, lit * 12.92, bright)


def bake_town(town):
    """The town's one texture: its colours, in its light."""
    select(town)
    light = spread(bake("DIFFUSE", SAMPLES, pass_filter={"DIRECT", "INDIRECT"}), 0.1)
    paint = spread(bake("DIFFUSE", 1, pass_filter={"COLOR"}), 1e-4)
    normal = bake("NORMAL", 4, normal_space="OBJECT")
    picture = pixels(paint)
    picture[..., :3] = develop(picture[..., :3], pixels(denoise(light, normal))[..., :3])
    picture = np.round(picture * SHADES) / SHADES
    picture[..., 3] = 1
    image = bpy.data.images.new("town", TEXTURE_SIZE, TEXTURE_SIZE)
    image.pixels.foreach_set(picture.ravel())
    return as_png(image)


def as_png(image):
    """The image from a file pressed as small as Blender can, which the export copies."""
    scene = bpy.context.scene
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.compression = 100
    path = str(Path(bpy.app.tempdir) / "town.png")
    image.save_render(path)
    return bpy.data.images.load(path)


def bake_corners(thing):
    """Colours in their light for a small model, one for each face, with no texture."""
    mesh = thing.data
    baked = mesh.color_attributes.new("light", "FLOAT_COLOR", "CORNER")
    mesh.color_attributes.active_color = baked
    select(thing)
    bpy.context.scene.cycles.samples = SAMPLES * 4
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
    light, paint = (np.empty(len(mesh.loops) * 4) for _ in range(2))
    mesh.color_attributes["light"].data.foreach_get("color", light)
    mesh.color_attributes["paint"].data.foreach_get("color", paint)
    light, paint = light.reshape(-1, 4), paint.reshape(-1, 4)
    for face in mesh.polygons:
        light[face.loop_indices, :3] = light[face.loop_indices, :3].mean(axis=0)
    paint[:, :3] = develop(paint[:, :3], light[:, :3])
    mesh.color_attributes["paint"].data.foreach_set("color", paint.ravel())
    mesh.color_attributes.remove(mesh.color_attributes["light"])


# ----------------------------------------------------------------------------------- the files


def unlit(source):
    """A surface that glTF calls unlit: a colour, straight to the output."""
    def surface(nodes, links):
        if isinstance(source, str):
            node = nodes.new("ShaderNodeVertexColor")
            node.layer_name = source
        else:
            node = nodes.new("ShaderNodeTexImage")
            node.image = source
        return node.outputs["Color"]
    return surface


def export(name, *objects):
    select(*objects)
    bpy.ops.export_scene.gltf(
        filepath=str(ASSETS / name), export_format="GLB", use_selection=True, export_normals=False,
        export_animations=False, export_yup=True, export_image_format="AUTO")


def export_town(model, seen, town, picture):
    """town.glb has a mesh for the land and one for each building, so that the game can light
    up a building by itself; water.glb is what water.vs and water.fs move."""
    uv = np.empty(len(town.data.loops) * 2)
    town.data.uv_layers["light"].uv.foreach_get("vector", uv)
    uv = uv.reshape(-1, 2)
    lit = material("town", unlit(picture))
    meshes = {}
    for part in dict.fromkeys(model.parts[i] for i in seen):
        chosen = [k for k, i in enumerate(seen) if model.parts[i] == part]
        mesh = meshes[part] = to_object(model, part, [seen[k] for k in chosen])
        loops = [j for k in chosen for j in town.data.polygons[k].loop_indices]
        mesh.data.uv_layers.new(name="light").uv.foreach_set("vector", uv[loops].ravel())
        mesh.data.materials[0] = lit
        if len(loops) > 65535:
            raise ValueError(f"raylib counts a mesh's corners in 16 bits: split {part}")
    surface = meshes.pop("water")  # red says how far the shore is
    for loop, paint in zip(surface.data.loops, surface.data.color_attributes["paint"].data):
        shore = from_shore(surface.data.vertices[loop.vertex_index].co)
        paint.color = (max(0, min(1, shore)), 0, 0, 1)
    surface.data.materials[0] = material("water", unlit("paint"))
    for mesh in meshes.values():
        mesh.data.color_attributes.remove(mesh.data.color_attributes["paint"])
    export("town.glb", *meshes.values())
    export("water.glb", surface)


def export_small(name, build):
    """A model of a few hundred faces, with its light in its faces' colours."""
    model = Model()
    build(model)
    thing = to_object(model, name)
    bake_corners(thing)
    thing.data.materials[0] = material(name, unlit("paint"))
    export(f"{name}.glb", thing)
    bpy.data.objects.remove(thing)


def export_course():
    """canal.txt: the ducks' way as points evenly apart, in the game's x, y and z."""
    lines = [f"{point.x:.3f} {point.z:.3f} {-point.y:.3f}" for point in duck_course()]
    (ASSETS / "canal.txt").write_text("\n".join(lines) + "\n")


def goose_statue(model):
    statue_foot(model)
    with model.frame(0, 0, up=0.1, turn=225):  # to the left, as the camera sees it
        goose(model, GOLD, 0.05)


def duck_statue(model):
    statue_foot(model)
    with model.frame(0, 0, up=0.3, turn=225, size=2):
        duck(model, GOLD, GOLD, GOLD, GOLD)


def statue_foot(model):
    model.post((0, 0, -0.1), 0.34, 0.42, 0.2, GOLD, 8, 0.03)


def puff(model):
    model.ball((0, 0, 0), 0.5, WHITE, rough=0.04)


def look(path):
    """The town before it is baked, as the game's camera sees it."""
    scene = bpy.context.scene
    to_object(build_town(), "town")
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 37
    camera.location = TO_CAMERA * 60 + CAMERA_UP * 1.9
    camera.rotation_euler = TO_CAMERA.to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.view_settings.view_transform = "Standard"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1200
    scene.render.filepath = str(Path(path).resolve())
    bpy.ops.render.render(write_still=True)


def main():
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    set_up_light(SUN)
    if "--look" in arguments:
        return look(arguments[arguments.index("--look") + 1])

    export_course()
    export_small("duck", duck)
    export_small("puff", puff)
    export_small("goose_statue", goose_statue)
    export_small("duck_statue", duck_statue)
    model = build_town()
    seen, unseen = seen_and_unseen(model)
    to_object(model, "unseen", unseen)
    town = to_object(model, "seen", seen)
    unwrap(town)
    picture = bake_town(town)
    export_town(model, seen, town, picture)


main()
