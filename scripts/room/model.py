"""Zuhayr's whole room, around the desk that is already on the home page. In metres, with the floor at y = 0."""

import re
from pathlib import Path

from shapely.geometry import LineString, Point, box as rectangle
from shapely.ops import unary_union

from kit import *

HERE = Path(__file__).resolve().parent
SITE = HERE.parent.parent

WIDTH, DEPTH, HEIGHT = 6.0, 5.0, 2.9
LEFT, RIGHT, BACK, FRONT = -WIDTH / 2, WIDTH / 2, -DEPTH / 2, DEPTH / 2

COLOURS = {
    "wall": "#eeb04a",
    "dado": "#0f5f48",
    "line": "#fff0d2",
    "ceiling": "#fff3dc",
    "cut": "#fff0d2",
    "floor": "#9a6a3e",
    "maroon": "#7a2434",
    "wine": "#4d0f20",
    "ink": "#24060f",
    "pine": "#0f5f48",
    "deep": "#0b4c39",
    "door": "#f0a0b6",
    "door-line": "#dd8199",
    "pink": "#f2a3b8",
    "cream": "#fff0d2",
    "white": "#fffaf2",
    "crimson": "#d6233d",
    "marigold": "#f7b027",
    "wood": "#8a5230",
    "brass": "#d9a441",
    "clay": "#b9573a",
    "leaf": "#1c7a4c",
    "leaf-dark": "#14583a",
    "black": "#17131a",
    "blue": "#2b4fb8",
}


def colour(name, rough=0.55, metal=0.0):
    return paint(name, COLOURS[name], rough, metal)


# ---------------------------------------------------------------- the shell

#: The window: three arches side by side in the left wall, by the place of their middles along z.
WINDOW = {"sill": 0.62, "spring": 1.06, "rise": 0.56, "width": 0.74, "gap": 0.15, "middle": -0.3, "deep": 0.26}
ARCHES = [WINDOW["middle"] + (i - 1) * (WINDOW["width"] + WINDOW["gap"]) for i in range(3)]
DOOR = {"x": 2.2, "width": 0.92, "height": 2.12}


def lattice(area, step=0.125, bar=0.02, turn=0.0):
    """A jali: three families of bars that cross two at a time, so that they leave stars of six points."""
    left, low, right, high = area.bounds
    middle = ((left + right) / 2, (low + high) / 2)
    reach = math.hypot(right - left, high - low)
    bars = []
    for family in range(3):
        angle = math.radians(family * 60 + turn)
        along = (math.cos(angle), math.sin(angle))
        across = (-along[1], along[0])
        count = int(reach / step) + 2
        for i in range(-count, count + 1):
            shift = (i + 0.5) * step
            a = (middle[0] + across[0] * shift - along[0] * reach, middle[1] + across[1] * shift - along[1] * reach)
            b = (middle[0] + across[0] * shift + along[0] * reach, middle[1] + across[1] * shift + along[1] * reach)
            bars.append(LineString([a, b]).buffer(bar / 2, cap_style="flat"))
    return unary_union(bars).intersection(area)


def window_shapes():
    """What fills one arch, seen from inside: the frame around it and the lattices in its head and at its foot."""
    arch = pointed_arch(WINDOW["width"], WINDOW["spring"], WINDOW["rise"])
    frame = arch.difference(arch.buffer(-0.038))
    inside = arch.buffer(-0.03)
    head_line = WINDOW["spring"] - 0.04
    foot_line = 0.24
    head = inside.intersection(rectangle(-1, head_line, 1, 3))
    foot = inside.intersection(rectangle(-1, 0, 1, foot_line))
    rails = unary_union([rectangle(-1, head_line - 0.016, 1, head_line + 0.016), rectangle(-1, foot_line - 0.016, 1, foot_line + 0.016)]).intersection(inside)
    screen = unary_union([lattice(head), lattice(foot), rails])
    return arch, frame, screen


def wall(name, length, group, place, turn, holes=None, thick=0.14, color="wall", dado=1.02):
    """A wall seen from inside, with the painted band along its foot. x runs along it, from its middle."""
    whole = rectangle(-length / 2, 0, length / 2, HEIGHT)
    if holes is not None:
        whole = whole.difference(holes)
    parts = [
        ("upper", rectangle(-length, dado + 0.03, length, HEIGHT), color, 0.0),
        ("line", rectangle(-length, dado, length, dado + 0.03), "line", 0.004),
        ("dado", rectangle(-length, 0, length, dado), "dado", 0.0),
    ]
    for part, area, shade, out in parts:
        piece = cut_out(f"{name}-{part}", whole.intersection(area), thick + out, colour(shade, 0.8 if part == "upper" else 0.5), group=group, smooth=None)
        piece.location = at(*place)
        piece.rotation_euler = (0, 0, turn)
    # The cut through the wall, which is seen from above.
    cut = box(f"{name}-cut", (length + 0.001, 0.012, thick + 0.002), (0, 0, 0), colour("cut", 0.7), bevel=0, group=group)
    cut.location = at(place[0], HEIGHT, place[2])
    cut.rotation_euler = (0, 0, turn)
    cut.data.transform(Matrix.Translation((0, -thick / 2, 0)))


def skirting(name, start, end, along, group):
    """A skirting board between two places on the floor. `along` is the way it faces."""
    a, b = Vector((start[0], start[1])), Vector((end[0], end[1]))
    length = (b - a).length
    middle = (a + b) / 2 + Vector(along) * 0.011
    turn = math.atan2(-(b - a).y, (b - a).x)
    board = box(name, (length, 0.11, 0.022), (middle.x, 0, middle.y), colour("wine", 0.4), bevel=0.006, group=group)
    board.rotation_euler = (0, 0, turn)


def shell():
    arch, frame, screen = window_shapes()
    # The left wall is thick, so that the window has depth. Along it, x is -z of the room.
    openings = unary_union([move(arch, -z, WINDOW["sill"]) for z in ARCHES])
    wall("left", DEPTH, "left", (LEFT - WINDOW["deep"], 0, 0), math.pi / 2, openings, thick=WINDOW["deep"])
    doorway = rectangle(DOOR["x"] - DOOR["width"] / 2, -1, DOOR["x"] + DOOR["width"] / 2, DOOR["height"])
    wall("back", WIDTH + WINDOW["deep"] * 0, "back", (0, 0, BACK - 0.14), 0, doorway)
    wall("right", DEPTH, "right", (RIGHT + 0.14, 0, 0), -math.pi / 2)
    wall("front", WIDTH, "front", (0, 0, FRONT + 0.14), math.pi)

    for index, z in enumerate(ARCHES):
        for part, shape, thick, color, deep in (("frame", frame, 0.09, "pine", 0.085), ("jali", screen, 0.032, "pine", 0.114)):
            piece = cut_out(f"window-{part}-{index}", shape.simplify(0.0006), thick, colour(color, 0.42), bevel=0.004 if part == "frame" else 0.0, segments=1, group="left")
            piece.location = at(LEFT - WINDOW["deep"] + deep - 0.045, WINDOW["sill"], z)
            piece.rotation_euler = (0, 0, math.pi / 2)
        trim = cut_out(f"window-trim-{index}", arch.buffer(0.062).difference(arch.buffer(0.04)).intersection(rectangle(-1, 0.02, 1, 3)).simplify(0.0008), 0.007, colour("line", 0.5), group="left", smooth=None)
        trim.location = at(LEFT, WINDOW["sill"], z)
        trim.rotation_euler = (0, 0, math.pi / 2)
    box("window-sill", (WINDOW["deep"] + 0.05, 0.035, 2.66), (LEFT - WINDOW["deep"] / 2 + 0.035, WINDOW["sill"] - 0.03, WINDOW["middle"]), colour("cream", 0.35), bevel=0.008, group="left")

    floor = box("floor", (WIDTH, 0.1, DEPTH), (0, -0.1, 0), colour("floor", 0.22), bevel=0, group="core")
    floor["surface"] = "boards"
    ceiling = box("ceiling", (WIDTH + 0.28, 0.02, DEPTH + 0.28), (0, HEIGHT + 0.012, 0), colour("ceiling", 0.9), bevel=0, group="ceiling")
    ceiling["surface"] = "ceiling"

    half = DOOR["width"] / 2 + 0.07
    skirting("skirt-back-a", (LEFT, BACK), (DOOR["x"] - half, BACK), (0, 1), "back")
    skirting("skirt-back-b", (DOOR["x"] + half, BACK), (RIGHT, BACK), (0, 1), "back")
    skirting("skirt-left-a", (LEFT, BACK), (LEFT, SEAT["z"] - SEAT["long"] / 2), (1, 0), "left")
    skirting("skirt-left-b", (LEFT, SEAT["z"] + SEAT["long"] / 2), (LEFT, FRONT), (1, 0), "left")
    skirting("skirt-right", (RIGHT, FRONT), (RIGHT, BACK), (-1, 0), "right")
    skirting("skirt-front", (RIGHT, FRONT), (LEFT, FRONT), (0, -1), "front")


def door():
    x, width, height = DOOR["x"], DOOR["width"], DOOR["height"]
    outside = rectangle(-width / 2 - 0.085, 0, width / 2 + 0.085, height + 0.085)
    case = outside.difference(rectangle(-width / 2, -1, width / 2, height))
    cut_out("door-case", case, 0.19, colour("wine", 0.4), bevel=0.008, group="back", place=(x, 0, BACK - 0.155))
    # The leaf hangs from its left side, and turns.
    leaf = rectangle(0, 0.012, width - 0.008, height - 0.006)
    pieces = [cut_out("door-leaf", leaf, 0.042, colour("door", 0.38), bevel=0.003, group="door", place=(0, 0, 0))]
    middle = (width - 0.008) / 2
    for low, high, arched in ((0.16, 0.78, False), (0.92, 1.98, True)):
        for side in (-1, 1):
            w = 0.29
            panel = pointed_arch(w, high - low - 0.2, 0.2, 0.03) if arched else rectangle(-w / 2, 0, w / 2, high - low)
            panel = move(panel, middle + side * 0.2, low)
            for face in (0, 1):
                raised = cut_out(f"door-panel-{low}-{side}-{face}", panel.difference(panel.buffer(-0.022)).simplify(0.0008), 0.012, colour("door-line", 0.4), bevel=0.004, segments=1, group="door", place=(0, 0, 0.040 if face else -0.010))
                pieces.append(raised)
    for face in (1, -1):
        z = 0.021 + face * 0.021
        pieces.append(rod(f"door-rose-{face}", (width - 0.085, 1.02, z), (width - 0.085, 1.02, z + face * 0.01), 0.028, colour("brass", 0.25, 1.0), steps=24, group="door"))
        pieces.append(tube(f"door-handle-{face}", [(width - 0.085, 1.02, z), (width - 0.085, 1.02, z + face * 0.045), (width - 0.095, 1.02, z + face * 0.052), (width - 0.2, 1.02, z + face * 0.052)], 0.0095, colour("brass", 0.25, 1.0), steps=12, group="door"))
    hinge = bpy.data.objects.new("door", None)
    bpy.context.scene.collection.objects.link(hinge)
    hinge.location = at(x - width / 2 + 0.004, 0, BACK - 0.05)
    hinge["group"] = "door"
    for piece in pieces:
        piece.parent = hinge
    # The landing behind it, which shows only while the door is open.
    box("landing-floor", (2.2, 0.05, 1.5), (x, -0.052, BACK - 0.14 - 0.75), colour("floor", 0.4), bevel=0, group="landing")
    box("landing-back", (2.2, HEIGHT, 0.05), (x, 0, BACK - 0.14 - 1.5), colour("cream", 0.8), bevel=0, group="landing")
    for side in (-1, 1):
        box(f"landing-side-{side}", (0.05, HEIGHT, 1.5), (x + side * 1.1, 0, BACK - 0.14 - 0.75), colour("cream", 0.8), bevel=0, group="landing")
    box("landing-top", (2.2, 0.05, 1.5), (x, HEIGHT, BACK - 0.14 - 0.75), colour("cream", 0.8), bevel=0, group="landing")
    return hinge


def sign_shape():
    source = (SITE / "src/components/site/urdu-name.tsx").read_text()
    path = re.search(r'id="name-casual"\s+d="([^"]+)"', source).group(1)
    shape = svg_shape(path, steps=6)
    left, low, right, high = shape.bounds
    return scale(move(shape, -(left + right) / 2, -(low + high) / 2), 1 / (right - left))


SIGN = {"x": -0.56, "y": 2.16, "width": 2.2}


def sign():
    """Zuhayr's name in Urdu, as raised letters over the desk, with a light behind them for the evening."""
    shape = scale(sign_shape(), SIGN["width"])
    letters = cut_out("sign", shape.simplify(0.0012), 0.034, colour("crimson", 0.32), bevel=0.005, segments=1, group="back", place=(SIGN["x"], SIGN["y"], BACK + 0.03))
    back = cut_out("sign-light", shape.buffer(-0.012).simplify(0.002), 0.006, paint("sign-light", "#ff5a4a", 0.6), group="back", place=(SIGN["x"], SIGN["y"], BACK + 0.018), smooth=None)
    back["light"] = "sign"
    return letters


# ---------------------------------------------------------------- soft things


def pillow(name, size, place, material, turn=0.0, lean=0.0, roll=0.0, puff=1.0, group="core", seed=0, steps=26):
    """A stuffed cushion, blown up as cloth so that its corners crease."""
    width, height, thick = size
    count = 22
    shape = bmesh.new()
    bmesh.ops.create_grid(shape, x_segments=count, y_segments=max(6, round(count * height / width)), size=0.5)
    for vertex in shape.verts:
        vertex.co = Vector((vertex.co.x * width, vertex.co.y * height, 0.008))
    # Its other side, sewn on at the rim.
    other = bmesh.ops.duplicate(shape, geom=shape.faces[:] + shape.edges[:] + shape.verts[:])["geom"]
    for part in other:
        if isinstance(part, bmesh.types.BMVert):
            part.co.z = -0.008
    bmesh.ops.reverse_faces(shape, faces=[part for part in other if isinstance(part, bmesh.types.BMFace)])
    rim = [edge for edge in shape.edges if edge.is_boundary]
    bmesh.ops.bridge_loops(shape, edges=rim)
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces[:])
    chance = random.Random(seed)
    for vertex in shape.verts:
        vertex.co += Vector([chance.uniform(-1, 1) * 0.0012 for _ in range(3)])
    thing = keep(name, from_bmesh(name, shape), material, group=group, smooth=None)
    uv = thing.data.uv_layers.new(name="UVMap")
    for loop in thing.data.loops:
        co = thing.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (co.x / width + 0.5, co.y / height + 0.5)
    cloth = thing.modifiers.new("cloth", "CLOTH")
    settings = cloth.settings
    settings.quality = 6
    settings.mass = 0.12
    settings.tension_stiffness = settings.compression_stiffness = 9
    settings.shear_stiffness = 6
    settings.bending_stiffness = 0.25
    settings.use_pressure = True
    settings.uniform_pressure_force = 5.5 * puff * (0.4 / min(width, height)) * (thick / 0.14)
    settings.effector_weights.gravity = 0
    settings.shrink_min = 0.0
    cloth.collision_settings.use_collision = False
    scene = bpy.context.scene
    for frame in range(1, steps):
        scene.frame_set(frame)
    settle(thing)
    scene.frame_set(1)
    for polygon in thing.data.polygons:
        polygon.use_smooth = True
    thing.data.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    thing.rotation_euler = (lean, roll, turn)
    thing.location = at(*place)
    return thing


def bolster(name, place, length, radius, material, ends, turn=0.0, group="core"):
    """A gao takiya: the round cushion of a South Asian sitting room, gathered at its ends."""
    profile = [[0, -length / 2 - 0.004], [0.014, -length / 2 - 0.008], [0.03, -length / 2 + 0.002]]
    for i in range(7):
        t = i / 6
        profile.append([radius * (0.34 + 0.66 * math.sin(t * math.pi / 2) ** 0.7), -length / 2 + 0.004 + t * t * 0.075])
    profile += [[radius * 1.03, 0]]
    profile += [[r, -y] for r, y in reversed(profile[:-1])]
    steps = 40
    thing = lathe(name, profile, (0, 0, 0), material, steps=steps, smooth=80, group=group)
    for vertex in thing.data.vertices:
        reach = abs(vertex.co.z) / (length / 2)
        if reach > 0.72:
            angle = math.atan2(vertex.co.y, vertex.co.x)
            gather = 1 + 0.05 * math.sin(angle * 13) * min(1, (reach - 0.72) / 0.2)
            vertex.co.x *= gather
            vertex.co.y *= gather
    thing.data.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    thing.location = at(*place)
    thing.rotation_euler = (0, 0, turn)
    for side in (-1, 1):
        knob = lathe(f"{name}-button-{side}", [[0, 0], [0.02, 0.002], [0.024, 0.01], [0.016, 0.019], [0, 0.022]], (0, 0, 0), ends, steps=20, group=group)
        knob.data.transform(Matrix.Rotation(-side * math.pi / 2, 4, "X") @ Matrix.Translation((0, 0, length / 2 - 0.004)))
        knob.location = at(*place)
        knob.rotation_euler = (0, 0, turn)
    return thing


SEAT = {"z": -0.3, "long": 2.96, "deep": 0.62, "high": 0.36}


def window_seat():
    """The seat under the window, with a mattress, two bolsters and pillows."""
    x = LEFT + SEAT["deep"] / 2
    box("seat-plinth", (SEAT["deep"] - 0.05, 0.07, SEAT["long"] - 0.06), (x - 0.025, 0, SEAT["z"]), colour("ink", 0.6), bevel=0.003, group="core")
    box("seat-box", (SEAT["deep"], SEAT["high"] - 0.07, SEAT["long"]), (x, 0.07, SEAT["z"]), colour("wood", 0.45), bevel=0.008, group="core")["surface"] = "wood"
    count = 5
    for i in range(count):
        z = SEAT["z"] + (i - (count - 1) / 2) * SEAT["long"] / count
        panel = pointed_arch(SEAT["long"] / count - 0.12, 0.1, 0.1, 0.012)
        piece = cut_out(f"seat-panel-{i}", panel.buffer(0.02).difference(panel).simplify(0.0008), 0.012, colour("wine", 0.4), group="core")
        piece.location = at(LEFT + SEAT["deep"] - 0.002, 0.11, z)
        piece.rotation_euler = (0, 0, math.pi / 2)
    mattress = box("seat-mattress", (SEAT["deep"] - 0.01, 0.105, SEAT["long"] - 0.02), (x, SEAT["high"], SEAT["z"]), colour("cream", 0.9), bevel=0.035, segments=5, group="core")
    mattress["surface"] = "stripe"
    for y in (0.012, 0.093):
        w, d = SEAT["deep"] / 2 - 0.012, SEAT["long"] / 2 - 0.018
        corner = 0.03
        path = []
        for cx, cz, start in ((w - corner, d - corner, 0), (-w + corner, d - corner, 90), (-w + corner, -d + corner, 180), (w - corner, -d + corner, 270)):
            for a in range(0, 91, 30):
                angle = math.radians(start + a)
                path.append((x + cx + math.cos(angle) * corner, SEAT["high"] + y, SEAT["z"] + cz + math.sin(angle) * corner))
        tube(f"seat-piping-{y}", path, 0.006, colour("crimson", 0.8), steps=6, closed=True, group="core")
    top = SEAT["high"] + 0.105
    bolster("bolster-a", (LEFT + 0.33, top + 0.105, SEAT["z"] - SEAT["long"] / 2 + 0.135), 0.54, 0.11, colour("crimson", 0.85), colour("marigold", 0.6), turn=math.pi / 2)
    bolster("bolster-b", (LEFT + 0.33, top + 0.105, SEAT["z"] + SEAT["long"] / 2 - 0.135), 0.54, 0.11, colour("crimson", 0.85), colour("marigold", 0.6), turn=math.pi / 2)
    for index, (z, size, color, turn, lean, out) in enumerate(
        (
            (-1.26, 0.44, "ajrak", 1.46, 0.36, 0.2),
            (-0.92, 0.36, "pink", 1.72, 0.42, 0.25),
            (0.8, 0.42, "blockprint", 1.62, 0.34, 0.19),
        )
    ):
        material = paint(color, {"ajrak": "#7c1f2c", "blockprint": "#f0dcb4"}.get(color, COLOURS.get(color, "#ffffff")), 0.9)
        piece = pillow(f"pillow-{index}", (size, size, 0.14), (LEFT + out, top + size / 2 * 0.93, z), material, turn=turn, lean=-lean, seed=index + 3)
        if color in ("ajrak", "blockprint"):
            piece["surface"] = color


def side_table():
    """A small eight-sided table, the kind that stands in front of a low seat."""
    x, z = -1.98, 0.42
    top = Point(0, 0).buffer(0.235, quad_segs=2)
    plate = cut_out("side-top", spin(top, 22.5), 0.022, colour("wood", 0.35), bevel=0.005, group="core")
    plate["surface"] = "wood"
    plate.data.transform(Matrix.Rotation(-math.pi / 2, 4, "X"))
    plate.location = at(x, 0.468, z)
    for i in range(8):
        angle = (i + 0.5) * math.pi / 4 + math.pi / 8
        w = 0.166
        side = rectangle(-w / 2, 0, w / 2, 0.468)
        side = side.difference(move(pointed_arch(w - 0.05, 0.2, 0.1, 0.02), 0, 0)).difference(Point(0, 0.385).buffer(0.018, quad_segs=5))
        piece = cut_out(f"side-panel-{i}", side, 0.012, colour("wood", 0.45), bevel=0.0, group="core", smooth=None)
        piece["surface"] = "wood"
        reach = 0.2
        piece.location = at(x + math.cos(angle) * reach, 0, z + math.sin(angle) * reach)
        piece.rotation_euler = (0, 0, math.pi / 2 - angle)
    # Tea for a visitor, in a glass on a saucer.
    lathe("saucer", [[0, 0], [0.028, 0], [0.034, 0.004], [0.062, 0.012], [0.063, 0.014], [0.034, 0.0075], [0, 0.006]], (x + 0.06, 0.491, z + 0.08), colour("white", 0.25), steps=40, group="core")
    lathe("tea", [[0, 0.0098], [0.0208, 0.0098], [0.0247, 0.052], [0, 0.052]], (x + 0.06, 0.491, z + 0.08), paint("tea", "#a5561f", 0.12), steps=32, group="core")
    glass = lathe("tea-glass", [[0, 0.006], [0.022, 0.006], [0.0275, 0.064], [0.0265, 0.064], [0.0215, 0.009], [0, 0.009]], (x + 0.06, 0.491, z + 0.08), paint("glass", "#ffffff", 0.05), steps=32, group="glass")
    glass["surface"] = "glass"


def palm(name, place, pot, height=1.55, fronds=13, seed=1, group="core"):
    """A palm in a clay pot. Each frond is a bent stalk with leaflets along both sides."""
    x, y, z = place
    r = pot
    lathe(f"{name}-pot", [[0, 0], [r * 0.72, 0], [r * 0.76, 0.015], [r * 0.98, r * 1.5], [r * 1.08, r * 1.52], [r * 1.1, r * 1.78], [r * 1.0, r * 1.8], [r * 0.94, r * 1.62], [0, r * 1.6]], place, colour("clay", 0.8), steps=40, group=group)
    lathe(f"{name}-soil", [[0, r * 1.63], [r * 0.95, r * 1.61]], place, paint("soil", "#3a241a", 1.0), steps=24, group=group)
    chance = random.Random(seed)
    shape = bmesh.new()
    stalks = bmesh.new()
    base = Vector((0, 0, r * 1.6))
    for i in range(fronds):
        turn = i * 2.39996 + chance.uniform(-0.2, 0.2)
        rank = i / (fronds - 1)
        long = height * (0.62 + 0.4 * (1 - rank) + chance.uniform(-0.06, 0.06))
        lean = 0.12 + rank * 0.62
        bend = 0.9 + rank * 0.55
        out = Vector((math.cos(turn), math.sin(turn), 0))
        side = Vector((-math.sin(turn), math.cos(turn), 0))
        spine = []
        point = base + out * r * 0.22 * rank
        steps = 22
        for s in range(steps + 1):
            t = s / steps
            angle = lean + bend * t**1.7
            spine.append((point.copy(), angle))
            point += (out * math.sin(angle) + Vector((0, 0, math.cos(angle)))) * long / steps
        for (a, angle_a), (b, angle_b) in zip(spine, spine[1:]):
            wide = 0.007
            quad = [stalks.verts.new(p) for p in (a - side * wide, a + side * wide, b + side * wide * 0.8, b - side * wide * 0.8)]
            stalks.faces.new(quad)
            up = Vector((0, 0, 1))
            quad = [stalks.verts.new(p) for p in (a - up * wide, a + up * wide, b + up * wide * 0.8, b - up * wide * 0.8)]
            stalks.faces.new(quad)
        leaflets = 17
        for k in range(leaflets):
            t = 0.3 + 0.7 * k / (leaflets - 1)
            index = min(steps, int(t * steps))
            p, angle = spine[index]
            along = out * math.sin(angle) + Vector((0, 0, math.cos(angle)))
            above = side.cross(along)
            reach = long * 0.3 * math.sin(math.pi * (0.16 + 0.8 * (t - 0.3) / 0.7)) ** 0.8 + 0.035
            for s in (-1, 1):
                direction = (side * s * 0.86 + along * 0.62 - Vector((0, 0, 1)) * 0.12).normalized()
                normal = (above + side * s * 0.35).normalized()
                breadth = direction.cross(normal).normalized() * (0.0125 + 0.004 * chance.random())
                row = []
                for m in range(4):
                    q = m / 3
                    centre = p + direction * reach * q - Vector((0, 0, 1)) * (reach * 0.42 * q * q)
                    half = breadth * (0.25 + math.sin(math.pi * min(1, q * 0.9 + 0.12)) * 1.0) * (0.02 if m == 3 else 1)
                    row.append((shape.verts.new(centre - half), shape.verts.new(centre + normal * 0.004), shape.verts.new(centre + half)))
                for low, high in zip(row, row[1:]):
                    shape.faces.new((low[0], low[1], high[1], high[0]))
                    shape.faces.new((low[1], low[2], high[2], high[1]))
    leaves = keep(f"{name}-leaves", from_bmesh(name, shape), colour("leaf", 0.5), place=place, group=group, smooth=60)
    leaves["surface"] = "leaf"
    stems = keep(f"{name}-stalks", from_bmesh(f"{name}-stalks", stalks), colour("leaf-dark", 0.6), place=place, group=group, smooth=None)
    stems["surface"] = "leaf"


# ---------------------------------------------------------------- the right wall: music, and six books

SIDEBOARD = {"x": 2.75, "z": -0.5, "long": 1.9, "deep": 0.44, "high": 0.64}


def sideboard():
    x, z, long, deep, high = (SIDEBOARD[key] for key in ("x", "z", "long", "deep", "high"))
    body = box("sideboard", (deep, high - 0.2, long), (x, 0.2, z), colour("wood", 0.42), bevel=0.01, segments=3, group="core")
    body["surface"] = "wood"
    for i in range(4):
        middle = z + (i - 1.5) * (long - 0.06) / 4
        w, h = (long - 0.06) / 4 - 0.02, high - 0.26
        panel = rectangle(-w / 2, 0, w / 2, h)
        rim = cut_out(f"sideboard-door-{i}", panel.difference(panel.buffer(-0.035, join_style="mitre")), 0.018, colour("wood", 0.42), bevel=0.003, segments=1, group="core")
        rim["surface"] = "wood"
        rim.location = at(x - deep / 2 + 0.002, 0.23, middle)
        rim.rotation_euler = (0, 0, -math.pi / 2)
        weave = cut_out(f"sideboard-cane-{i}", panel.buffer(-0.03, join_style="mitre"), 0.006, paint("cane", "#d9ad6b", 0.7), group="core", smooth=None)
        weave["surface"] = "cane"
        weave.location = at(x - deep / 2 + 0.001, 0.23, middle)
        weave.rotation_euler = (0, 0, -math.pi / 2)
        rod(f"sideboard-knob-{i}", (x - deep / 2 - 0.016, 0.44, middle + (0.13 if i % 2 == 0 else -0.13)), (x - deep / 2 - 0.034, 0.44, middle + (0.13 if i % 2 == 0 else -0.13)), 0.012, colour("brass", 0.25, 1.0), steps=20, group="core")
    for dx in (-1, 1):
        for dz in (-1, 1):
            rod(f"sideboard-leg-{dx}-{dz}", (x + dx * (deep / 2 - 0.07), 0.205, z + dz * (long / 2 - 0.12)), (x + dx * (deep / 2 - 0.045), 0, z + dz * (long / 2 - 0.09)), 0.02, colour("brass", 0.3, 1.0), end_radius=0.012, group="core")


PLAYER = {"x": 2.73, "z": -0.5, "y": 0.64}


def record_player():
    """A turntable between two speakers. Its platter and its arm move, so they hang from places of their own."""
    x, y, z = PLAYER["x"], PLAYER["y"], PLAYER["z"]
    box("player", (0.36, 0.085, 0.45), (x, y + 0.012, z), colour("maroon", 0.3), bevel=0.012, segments=3, group="core")
    box("player-top", (0.345, 0.004, 0.435), (x, y + 0.097, z), colour("cream", 0.4), bevel=0.0015, segments=1, group="core")
    for dx in (-1, 1):
        for dz in (-1, 1):
            rod(f"player-foot-{dx}-{dz}", (x + dx * 0.13, y, z + dz * 0.17), (x + dx * 0.13, y + 0.014, z + dz * 0.17), 0.022, colour("black", 0.6), steps=20, group="core")
    rod("player-knob", (x - 0.13, y + 0.1, z + 0.17), (x - 0.13, y + 0.118, z + 0.17), 0.016, colour("brass", 0.25, 1.0), steps=24, group="core")
    platter = bpy.data.objects.new("platter", None)
    platter.location = at(x + 0.005, y + 0.101, z - 0.045)
    arm = bpy.data.objects.new("tonearm", None)
    arm.location = at(x + 0.115, y + 0.101, z + 0.165)
    for part in (platter, arm):
        part["group"] = "core"
        bpy.context.scene.collection.objects.link(part)
    disc = lathe("record", [[0, 0.012], [0.05, 0.012], [0.0502, 0.0112], [0.148, 0.0112], [0.151, 0.0098], [0.148, 0.008], [0, 0.008]], (0, 0, 0), colour("black", 0.28), steps=64, group="platter")
    disc["surface"] = "record"
    wheel = lathe("platter-wheel", [[0, 0], [0.142, 0], [0.144, 0.003], [0.142, 0.0085], [0, 0.0085]], (0, 0, 0), paint("steel", "#c9c6c2", 0.3, 0.9), steps=56, group="platter")
    label = lathe("record-label", [[0, 0.0126], [0.049, 0.0126], [0.0495, 0.0122]], (0, 0, 0), colour("crimson", 0.6), steps=48, group="platter")
    label["surface"] = "label"
    pin = rod("platter-pin", (0, 0.01, 0), (0, 0.022, 0), 0.0032, paint("steel"), steps=10, group="platter")
    for part in (disc, wheel, label, pin):
        part.parent = platter
    steel = paint("steel")
    pieces = [
        lathe("arm-base", [[0, 0], [0.026, 0], [0.026, 0.012], [0.014, 0.016], [0.012, 0.036], [0, 0.038]], (0, 0, 0), steel, steps=28, group="tonearm"),
        tube("arm-tube", [(0.012, 0.034, 0.03), (0, 0.034, 0), (-0.03, 0.0335, -0.09), (-0.05, 0.033, -0.16), (-0.066, 0.0325, -0.2)], 0.0036, steel, steps=10, group="tonearm"),
        box("arm-head", (0.017, 0.01, 0.034), (-0.0735, 0.022, -0.214), colour("black", 0.4), bevel=0.002, group="tonearm"),
        rod("arm-weight", (0.0095, 0.034, 0.022), (0.021, 0.034, 0.052), 0.0125, colour("black", 0.35), steps=20, group="tonearm"),
    ]
    pieces[2].rotation_euler = (0, 0, -0.36)
    for part in pieces:
        part.parent = arm
    for side in (-1, 1):
        sz = z + side * 0.58
        body = box(f"speaker-{side}", (0.24, 0.36, 0.22), (x + 0.02, y, sz), colour("wood", 0.4), bevel=0.01, segments=3, group="core")
        body["surface"] = "wood"
        face = x + 0.02 - 0.12
        plate = rectangle(-0.095, 0, 0.095, 0.33)
        cones = ((0.07, 0.1), (0.03, 0.245))
        for r, h in cones:
            plate = plate.difference(Point(0, h).buffer(r, quad_segs=9))
        cover = cut_out(f"speaker-face-{side}", plate, 0.02, colour("cream", 0.7), group="core")
        cover.location = at(face + 0.001, y + 0.015, sz)
        cover.rotation_euler = (0, 0, -math.pi / 2)
        for r, h in cones:
            ring = lathe(f"speaker-cone-{side}-{r}", [[0, 0.009], [r * 0.16, 0.0085], [r * 0.3, 0.005], [r * 0.34, 0.0025], [r * 0.84, 0.0145], [r * 0.92, 0.0175], [r * 0.99, 0.0145], [r * 1.02, 0.01]], (0, 0, 0), colour("black", 0.55), steps=36, group="core")
            ring.data.transform(Matrix.Rotation(-math.pi / 2, 4, "Y"))
            ring.location = at(face + 0.001, y + 0.015 + h, sz)


SHELF = {"y": 1.42, "z": -0.5, "long": 1.5, "deep": 0.27}

#: The six books, in the order of STRENGTHS in src/constants/strengths.ts: how thick, how tall, and what colour.
BOOKS = [(0.074, 0.335, "crimson"), (0.05, 0.3, "cream"), (0.058, 0.32, "pine"), (0.046, 0.285, "pink"), (0.062, 0.31, "blue"), (0.07, 0.33, "marigold")]


def book(name, thick, high, deep, color, group):
    """A book standing up with its spine towards +z, from its left side at x = 0. Its place is at the foot of the spine."""
    parts = []
    # The cover, bent around the pages, with a rounded spine.
    outer = []
    steps = 10
    for i in range(steps + 1):
        a = math.pi * i / steps
        outer.append((thick / 2 - math.cos(a) * thick / 2, math.sin(a) * thick * 0.2))
    cover = Polygon([(0, -deep), *outer, (thick, -deep), (thick - 0.0035, -deep), *[(thick / 2 - (x - thick / 2) * 0.92, y - 0.0035) for x, y in outer], (0.0035, -deep)]).buffer(0)
    case = cut_out(f"{name}-case", scale(cover, 1, -1), high, colour(color, 0.62), bevel=0.0, group=group, smooth=50)
    case.data.transform(Matrix.Rotation(-math.pi / 2, 4, "X"))
    parts.append(case)
    pages = cut_out(f"{name}-pages", rectangle(0.0035, -thick * 0.08, thick - 0.0035, deep - 0.006), high - 0.012, colour("white", 0.9), group=group, smooth=50)
    pages.data.transform(Matrix.Translation((0, 0, 0.006)) @ Matrix.Rotation(-math.pi / 2, 4, "X"))
    parts.append(pages)
    return parts


def shelf():
    y, z, long, deep = (SHELF[key] for key in ("y", "z", "long", "deep"))
    x = RIGHT - deep / 2
    board = box("shelf", (deep, 0.032, long), (x, y, z), colour("wood", 0.42), bevel=0.005, group="right")
    board["surface"] = "wood"
    for side in (-1, 1):
        bracket = Polygon([(0, 0), (0.2, 0), (0.2, -0.018), (0.045, -0.05), (0.018, -0.2), (0, -0.2)]).buffer(0.004).buffer(-0.004)
        piece = cut_out(f"shelf-bracket-{side}", bracket, 0.02, colour("brass", 0.3, 1.0), bevel=0.003, segments=1, group="right")
        piece.location = at(RIGHT, y, z + side * (long / 2 - 0.18) + 0.01)
        piece.rotation_euler = (0, 0, math.pi)
    # The books stand with their spines to the room. Each hangs from a place of its own, so that it can be pulled out.
    reach = z - 0.33
    for index, (thick, high, color) in enumerate(BOOKS):
        holder = bpy.data.objects.new(f"book-{index}", None)
        bpy.context.scene.collection.objects.link(holder)
        holder["group"] = "right"
        holder.location = at(RIGHT - deep + 0.035, y + 0.032, reach)
        holder.rotation_euler = (0, 0, -math.pi / 2)
        for part in book(f"book-{index}", thick, high, 0.215, color, "right"):
            part.parent = holder
        reach += thick + 0.003
    # At the other end, a globe on a stand and a small framed print.
    gx, gz = x - 0.01, z + 0.42
    lathe("globe-foot", [[0, 0], [0.06, 0], [0.062, 0.008], [0.016, 0.02], [0.01, 0.06], [0, 0.062]], (gx, y + 0.032, gz), colour("brass", 0.3, 1.0), steps=32, group="right")
    ball = keep("globe", bpy.data.meshes.new("globe"), None, group="right", smooth=None)
    shape = bmesh.new()
    bmesh.ops.create_uvsphere(shape, u_segments=40, v_segments=24, radius=0.092)
    shape.to_mesh(ball.data)
    shape.free()
    for polygon in ball.data.polygons:
        polygon.use_smooth = True
    ball.data.materials.append(colour("pine", 0.4))
    ball["surface"] = "globe"
    ball.location = at(gx, y + 0.032 + 0.165, gz)
    ball.rotation_euler = (0.0, 0.41, 0.6)
    arc = [(gx + math.sin(a) * 0.104 * math.cos(0.41), y + 0.197 + math.cos(a) * 0.104, gz) for a in (math.radians(d) for d in range(-10, 191, 10))]
    tube("globe-arc", arc, 0.0035, colour("brass", 0.3, 1.0), steps=8, group="right")


def poster():
    """What Zuhayr does best, as a printed poster."""
    framed("poster", 0.86, 1.18, "right", (RIGHT, 1.62, 1.08), -math.pi / 2, wood="wine", border=0.024)


def dervish():
    """The whirling-dervish print from Zuhayr's real room, in a thin brass frame."""
    framed("dervish", 0.56, 0.84, "right", (RIGHT, 1.66, 1.98), -math.pi / 2, wood="brass", border=0.018)


# ---------------------------------------------------------------- the front wall: what clients say

#: The frames, by the picture that goes in them: the middle along the wall as somebody facing it sees it, the height, and the size.
FRAMES = {
    "score": (-2.2, 1.68, 0.66, 0.92),
    "review-0": (-1.24, 1.84, 0.98, 0.72),
    "review-2": (-1.4, 1.22, 0.64, 0.4),
    "contracts": (-0.3, 1.24, 1.36, 0.46),
    "review-1": (-0.2, 1.84, 0.86, 0.62),
    "review-3": (0.72, 1.82, 0.7, 0.5),
    "degree": (1.52, 1.78, 0.68, 0.52),
}


def framed(name, width, height, group, place, turn, wood="wine", border=0.026, deep=0.026):
    outside = rectangle(-width / 2, -height / 2, width / 2, height / 2)
    inside = outside.buffer(-border, join_style="mitre")
    rim = cut_out(f"{name}-frame", outside.difference(inside), deep, colour(wood, 0.4), bevel=0.004, segments=1, group=group, place=place, turn=turn)
    sheet = cut_out(f"{name}-print", inside.buffer(0.002, join_style="mitre"), 0.008, colour("white", 0.6), group=group, place=place, turn=turn, smooth=None)
    picture(sheet, width - 2 * border, height - 2 * border)
    sheet["surface"] = f"print:{name}"
    return rim, sheet


def picture(thing, width, height, middle=(0, 0)):
    """Gives a flat thing the picture coordinates of a sheet of this size, seen from its front."""
    uv = thing.data.uv_layers.new(name="UVMap")
    for loop in thing.data.loops:
        co = thing.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = ((co.x - middle[0]) / width + 0.5, (co.z - middle[1]) / height + 0.5)


def reviews():
    for name, (along, y, width, height) in FRAMES.items():
        framed(name, width, height, "front", (-along, y, FRONT), math.pi, wood="wood" if name == "degree" else "wine")
    # The gold medal hangs from the degree on its ribbon. Only its shadow on the wall is still seen: the page takes this one down and hangs a finer one in its place, in src/lib/room/keepsakes.ts.
    along, y, width, height = FRAMES["degree"]
    low = y - height / 2
    for side in (-1, 1):
        strip = Polygon([(side * 0.075, 0), (side * 0.045, 0), (-side * 0.004, -0.2), (side * 0.012, -0.21)]).buffer(0)
        ribbon = cut_out(f"medal-ribbon-{side}", strip, 0.003, colour("crimson", 0.7), group="front", place=(-along, low, FRONT - 0.012 - (side + 1) * 0.002), turn=math.pi, smooth=None)
    medal = lathe("medal", [[0, 0.004], [0.034, 0.004], [0.036, 0.007], [0.043, 0.007], [0.045, 0.004], [0.045, 0]], (0, 0, 0), colour("brass", 0.25, 1.0), steps=48, group="front")
    medal.data.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    medal.location = at(-along, low - 0.25, FRONT - 0.012)
    medal.rotation_euler = (0, 0, math.pi)
    star = Polygon([(math.sin(i * math.pi / 8) * (0.026 if i % 2 == 0 else 0.013), math.cos(i * math.pi / 8) * (0.026 if i % 2 == 0 else 0.013)) for i in range(16)])
    cut_out("medal-star", star, 0.005, colour("brass", 0.25, 1.0), bevel=0.001, segments=1, group="front", place=(-along, low - 0.25, FRONT - 0.0155), turn=math.pi)
    # A bench under them.
    box("bench", (1.5, 0.05, 0.36), (0.4, 0.41, FRONT - 0.26), colour("wood", 0.42), bevel=0.012, segments=3, group="core")["surface"] = "wood"
    for dx in (-1, 1):
        for dz in (-1, 1):
            rod(f"bench-leg-{dx}-{dz}", (0.4 + dx * 0.62, 0.415, FRONT - 0.26 + dz * 0.11), (0.4 + dx * 0.68, 0, FRONT - 0.26 + dz * 0.14), 0.021, colour("wine", 0.4), end_radius=0.014, group="core")


# ---------------------------------------------------------------- the table with the CV, and the lamp over it

TABLE = {"x": 1.22, "z": 0.98, "high": 0.76, "radius": 0.52}


def round_table():
    x, z, high, r = (TABLE[key] for key in ("x", "z", "high", "radius"))
    lathe("table-top", [[0, -0.03], [r - 0.03, -0.03], [r - 0.004, -0.018], [r, -0.01], [r - 0.004, -0.002], [r - 0.012, 0], [0, 0]], (x, high, z), colour("pine", 0.35), steps=72, group="core")
    lathe("table-leg", [[0, 0], [0.24, 0], [0.245, 0.012], [0.225, 0.026], [0.07, 0.05], [0.042, 0.12], [0.036, 0.4], [0.05, 0.64], [0.12, 0.715], [0.12, 0.731], [0, 0.731]], (x, 0, z), colour("pine", 0.35), steps=48, group="core")


def round_rug():
    x, z = TABLE["x"], TABLE["z"]
    rug = lathe("round-rug", [[0, 0.012], [0.86, 0.012], [0.885, 0.009], [0.89, 0.001], [0, 0.001]], (x, 0, z), paint("jute", "#e6c793", 0.95), steps=96, group="core")
    rug["surface"] = "round-rug"


def pouf():
    """A round floor cushion with sewn segments."""
    x, z, r, high = -1.62, 1.32, 0.29, 0.34
    steps, parts = 72, 12
    shape = bmesh.new()
    profile = [(0.0, 0.0)] + [(math.sin(a) ** 0.55 * 1.0, 0.5 - math.cos(a) * 0.5) for a in (i / 22 * math.pi for i in range(1, 22))] + [(0.0, 1.0)]
    rings = []
    for radius, height in profile:
        ring = []
        for i in range(steps):
            angle = i / steps * math.tau
            seam = abs(math.sin(angle * parts / 2)) ** 0.45
            out = r * radius * (0.955 + 0.045 * seam)
            dip = 0.03 * max(0, 1 - radius * 3.5) * (1 if height > 0.5 else -1)
            ring.append(shape.verts.new((math.cos(angle) * out, math.sin(angle) * out, height * high - dip)))
        rings.append(ring)
    for low, up in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            shape.faces.new((low[i], low[j], up[j], up[i]))
    bmesh.ops.remove_doubles(shape, verts=shape.verts[:], dist=1e-5)
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces[:])
    thing = keep("pouf", from_bmesh("pouf", shape), colour("crimson", 0.9), place=(x, 0, z), group="core", smooth=70)
    thing["surface"] = "pouf"
    lathe("pouf-button", [[0, 0.0], [0.022, 0.001], [0.026, 0.006], [0.018, 0.013], [0, 0.015]], (x, high - 0.026, z), colour("marigold", 0.7), steps=24, group="core")


def records():
    """A crate of records beside the sideboard, with one sleeve in front."""
    x, z = 2.76, 0.72
    wood = colour("wood", 0.5)
    w, h, d, t = 0.36, 0.3, 0.38, 0.014
    for side in (-1, 1):
        for row in range(3):
            box(f"crate-{side}-{row}", (t, 0.082, d), (x + side * (w / 2 - t / 2), 0.012 + row * 0.1, z), wood, bevel=0.003, segments=1, group="core")["surface"] = "wood"
            box(f"crate-end-{side}-{row}", (w - 2 * t, 0.082, t), (x, 0.012 + row * 0.1, z + side * (d / 2 - t / 2)), wood, bevel=0.003, segments=1, group="core")["surface"] = "wood"
    box("crate-floor", (w - 0.02, 0.012, d - 0.02), (x, 0.008, z), wood, bevel=0, group="core")
    chance = random.Random(12)
    colours = ["maroon", "cream", "pine", "crimson", "pink", "marigold", "blue", "wine", "cream", "pine", "maroon"]
    for i, name in enumerate(colours):
        lean = -0.2 + i * 0.012 + chance.uniform(-0.01, 0.01)
        sleeve = box(f"sleeve-{i}", (0.312, 0.312, 0.0045 + chance.random() * 0.003), (0, 0, 0), colour(name, 0.55), bevel=0.0008, segments=1, group="core")
        sleeve.location = at(x, 0.024, z - 0.12 + i * 0.024)
        sleeve.rotation_euler = (lean, 0, 0)


PENDANT = {"x": 1.22, "z": 0.98, "y": 2.26}


def pendant():
    x, y, z = PENDANT["x"], PENDANT["y"], PENDANT["z"]
    lathe("pendant", [[0.03, 0.205], [0.045, 0.2], [0.075, 0.165], [0.2, 0.07], [0.246, 0.006], [0.25, 0], [0.243, 0.002], [0.195, 0.062], [0.072, 0.155], [0.03, 0.165]], (x, y, z), colour("crimson", 0.3), steps=64, group="pendant")
    bulb = lathe("pendant-bulb", [[0, -0.045], [0.02, -0.041], [0.036, -0.026], [0.042, -0.002], [0.036, 0.022], [0.02, 0.048], [0.016, 0.07], [0, 0.07]], (x, y + 0.075, z), paint("bulb", "#fff2cf", 0.5), steps=28, group="pendant")
    bulb["light"] = "pendant"
    rod("pendant-cap", (x, y + 0.2, z), (x, y + 0.255, z), 0.028, colour("brass", 0.3, 1.0), steps=24, group="pendant")
    rod("pendant-cord", (x, y + 0.25, z), (x, HEIGHT, z), 0.004, colour("ink", 0.6), steps=8, group="pendant")
    lathe("pendant-rose", [[0, 0], [0.055, 0], [0.05, -0.02], [0, -0.026]], (x, HEIGHT, z), colour("brass", 0.3, 1.0), steps=32, group="pendant")


# ---------------------------------------------------------------- the back wall


def pinboard():
    """Where the research goes: cards, a plan and a thread between them."""
    x, y = -2.26, 1.62
    width, height = 0.94, 0.7
    framed("board", width, height, "back", (x, y, BACK), 0, wood="wood", border=0.03, deep=0.03)
    for name, material in (("board-print", paint("cork", "#c08a55", 0.95)),):
        bpy.data.objects[name].data.materials.clear()
        bpy.data.objects[name].data.materials.append(material)


def clock():
    x, y = 2.2, 2.5
    lathe_ = lathe("clock", [[0, 0], [0.15, 0], [0.156, 0.008], [0.156, 0.03], [0.146, 0.036], [0.142, 0.026], [0, 0.024]], (0, 0, 0), colour("wine", 0.35), steps=56, group="back")
    lathe_.data.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    lathe_.location = at(x, y, BACK)
    face = lathe("clock-face", [[0, 0.0265], [0.143, 0.0265]], (0, 0, 0), colour("white", 0.5), steps=56, group="back")
    face.data.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    face.location = at(x, y, BACK)
    face["surface"] = "clock"


def switch():
    box("switch", (0.078, 0.12, 0.009), (1.56, 1.2, BACK + 0.0045), colour("white", 0.35), bevel=0.003, group="back")
    box("switch-key", (0.026, 0.05, 0.01), (1.56, 1.235, BACK + 0.012), colour("cream", 0.35), bevel=0.003, group="back")


# ---------------------------------------------------------------- what comes from the home page

DESK = {"x": -0.62, "z": -1.98, "top": 0.736}


def from_home(path, things):
    """Reads the objects of the home page and stands them in the room. `things` gives each a place, a turn and a group."""
    bpy.ops.import_scene.gltf(filepath=path)
    root = next(thing for thing in bpy.context.scene.objects if thing.parent is None and thing.type == "EMPTY" and thing.name.startswith("Node_0"))
    tops = {thing.name: thing for thing in root.children}
    made = {}
    for name, thing in tops.items():
        if name not in things:
            for part in [thing, *thing.children_recursive]:
                bpy.data.objects.remove(part)
            continue
        place, turn, group = things[name]
        inside = thing.matrix_basis.copy()
        thing.parent = None
        thing.matrix_basis = Matrix.Translation(at(*place)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Scale(0.1, 4)
        for part in thing.children_recursive:
            part["group"] = group
        thing["group"] = group
        made[name] = thing
        thing["was"] = [*inside.translation]
    bpy.data.objects.remove(root)
    return made


def on_desk(x, z, up=0.0):
    """A place on the desk, from decimetres around its middle to metres in the room."""
    return (DESK["x"] + x * 0.1, DESK["top"] + up, DESK["z"] + z * 0.1)


def printer():
    """A small receipt printer. What it prints is drawn by the page."""
    x, y, z = on_desk(5.0, -0.1)
    shape = Polygon([(-0.065, 0), (0.065, 0), (0.065, 0.03), (0.036, 0.066), (-0.05, 0.072), (-0.065, 0.06)]).buffer(-0.008).buffer(0.008, quad_segs=5)
    body = cut_out("printer", shape, 0.098, colour("cream", 0.35), bevel=0.004, segments=2, group="core")
    body.data.transform(Matrix.Translation((0, 0.049, 0)))
    # It is drawn from its side, and then turned to face the room.
    body.rotation_euler = (0, 0, -math.pi / 2 - 0.12)
    body.location = at(x, y, z)
    slot = box("printer-slot", (0.066, 0.0035, 0.007), (0, 0, 0), colour("ink", 0.5), bevel=0, group="core")
    slot.rotation_euler = (0.65, 0, -0.12)
    slot.location = at(x + 0.05 * math.sin(-0.12) * -1, y + 0.0525, z + 0.05)
    lamp = lathe("printer-light", [[0, 0.002], [0.0032, 0.0015], [0.0036, 0]], (0, 0, 0), paint("led", "#58d68d", 0.4), steps=12, group="core")
    lamp.location = at(x + 0.036, y + 0.0705, z - 0.012)


CHAIR = {"x": -0.5, "z": -0.96}


def furnish(path):
    made = from_home(
        path,
        {
            "table": ((DESK["x"], DESK["top"], DESK["z"]), 0, "core"),
            "monitor-left": (on_desk(-3.35, -2.1), 0.16, "core"),
            "monitor-right": (on_desk(3.05, -2.1), -0.16, "core"),
            "laptop-side": (on_desk(7.9, -0.3), -0.42, "core"),
            "laptop-far": (on_desk(-7.5, 8.6), 1.1, "core"),
            "keyboard": (on_desk(0.9, 1.75, 0.0045), 0, "core"),
            "mouse": (on_desk(3.1, 1.8, 0.0045), -0.12, "core"),
            "mini": (on_desk(-0.1, -2.5), 0, "core"),
            "mug": (on_desk(-3.0, 1.0), -0.7, "core"),
            "desk-lamp": (on_desk(-9.2, -3.0), -0.35, "core"),
            "plant": (on_desk(9.1, -3.1), 0, "core"),
            "notebook": (on_desk(-5.6, 2.7), 0.3, "core"),
            "photo": (on_desk(-0.2, -0.75), -0.1, "core"),
            "desk-mat": (on_desk(1.9, 2.6), 0, "core"),
            "ring-light": (on_desk(9.9, -3.4), -0.65, "core"),
            "chair": ((CHAIR["x"], 0.0, CHAIR["z"]), 0, "chair"),
            "standing-lamp": ((0.93, 0, -2.1), 0, "core"),
            "suitcase": ((1.38, 0, -2.22), -0.16, "core"),
            "rug": ((-0.6, 0.002, -0.62), 0.03, "core"),
            "laptop": ((-2.0, 0.491, 0.33), -math.pi / 2, "laptop"),
        },
    )
    seat = next(part for part in made["chair"].children_recursive if part.name.startswith("seat"))
    seat.rotation_mode = "XYZ"
    seat.rotation_euler = (0, 0, math.pi)
    # Lower than on the home page, so that feet reach the floor.
    seat.location.z -= 0.7
    return made


def build(desk):
    reset()
    shell()
    hinge = door()
    sign()
    window_seat()
    side_table()
    palm("palm", (-2.58, 0, 2.02), 0.17, height=1.45, seed=4)
    palm("palm-back", (-2.62, 0, -2.16), 0.14, height=1.0, fronds=11, seed=9)
    sideboard()
    record_player()
    shelf()
    poster()
    dervish()
    reviews()
    round_table()
    round_rug()
    pouf()
    records()
    pendant()
    pinboard()
    clock()
    switch()
    made = furnish(desk)
    printer()
    return {"door": hinge, **made}


if __name__ == "__main__":
    import sys

    build(sys.argv[1])
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])
    print("triangles", sum(sum(len(p.vertices) - 2 for p in t.data.polygons) for t in bpy.context.scene.objects if t.type == "MESH"))
