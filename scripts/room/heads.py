"""The heads of the two people: the shape of a face, its eyes, brows and mouth, the colours of its skin, and how it moves.

A head here is about a fifth larger than a real one, as in an animated film, which lets a face be read from across the room. Everything is for somebody who looks along +z. Where one side is enough, it is the left one, where x is positive."""

import math

import numpy as np

from clay import *

#: The middle of the left eyeball, its radius, and how thick an eyelid is.
EYE = np.array([0.0408, 1.531, 0.0694])
BALL = 0.0192
LID = 0.0024
#: From where to where the opening of the left eye runs, measured from the middle of the eye towards the temple.
INNER, OUTER = -0.0228, 0.0222
#: Half the width of the mouth.
CORNER = 0.033
#: The hinge of the jaw, in front of the ear.
HINGE = np.array([0.0, 1.498, -0.008])

#: The plain face. A person gives only what differs.
PLAIN = {
    "wide": 1.0,  # how wide the whole face is
    "jaw": 1.0,  # how wide the jaw is at its corners
    "chin": 1.0,  # how broad the chin is
    "cheek": 1.0,  # how far the cheekbones stand out
    "nose": 1.0,  # how wide the nose is
    "lips": 1.0,  # how full the lips are
    "lids": (0.0076, 0.0084),  # how far the upper and the lower lid stand from the middle of the eye
    "corners": (-0.0018, 0.0024),  # how high the inner and the outer corner of the eye are
    "hood": 1.0,  # how much the fold above the eye hangs over it
    "ridge": 1.0,  # how heavy the bone of the brow is
    "neck": 1.0,  # how thick the neck is
    "ears": 28.0,  # how far the ears stand off the head, in degrees
    "shade": 1.0,  # how strongly light and shade are painted on the skin
    "iris": ("#33200f", "#7b5a2b", "#a97a3a"),  # the rim of the iris, its body, and the ring around the pupil
    "brows": {"thick": 0.0058, "inner": 1.5485, "arch": 0.0052, "tail": 0.004, "long": 0.056},
    "lash": 0.0014,  # how thick the line of the lashes is
    "beard": 0.0,  # how much stubble there is
}


def sided(p):
    """The points folded over to the left side, for shapes that both sides share."""
    return np.abs(p[0]), p[1], p[2]


def rgb(colour):
    value = colour.lstrip("#")
    return np.array([int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)])


def blend(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


# ---------------------------------------------------------------- the shape


def lid_edges(u, look):
    """How high the upper and the lower lid stand at a place across the left eye, and how far that place is beyond a corner."""
    t = np.clip((u - INNER) / (OUTER - INNER), 0, 1)
    low, high = look["corners"]
    line = low + (high - low) * t
    up, down = look["lids"]
    upper = line + up * np.sin(np.pi * t**0.85)
    lower = line - down * np.sin(np.pi * t**1.15) ** 0.95
    return upper, lower, np.maximum(np.maximum(INNER - u, u - OUTER), 0)


def lip_line(x):
    """How high and how far forward the lips meet at a place across the mouth."""
    t = np.clip(np.abs(x) / CORNER, 0, 1.3)
    return 1.4518 + 0.002 * t**2, 0.1105 - 0.0213 * t**1.9


def lip_fields(p, look):
    """The upper and the lower lip, each as a bar that thins out towards the corner of the mouth."""
    q = sided(p)

    def lip(size, taper, power, side, back):
        places, radii = [], []
        for t in np.linspace(0, 1, 7):
            y, z = lip_line(t * CORNER)
            r = (size * (1 - taper * t**power) + 0.0001) * look["lips"]
            places.append((t * CORNER, float(y) + side * r * 0.9, float(z) - r * back))
            radii.append(r)
        return rope(q, places, radii)

    return lip(0.0062, 0.76, 1.8, 1, 0.35), lip(0.0078, 0.8, 1.7, -1, 0.5)


def nostril(q, look):
    return ball(q, (0.0072 * look["nose"], 1.4826, 0.1172), (0.0042, 0.0036, 0.0062))


def ear(q, wide=1.0, off=28.0):
    """The left ear: a thin shell with a rolled rim, a second fold inside it, a hollow, and a lobe."""
    lean, back = math.radians(off), math.radians(9)
    out = np.array([math.cos(lean), 0, math.sin(lean)])
    up = np.array([0, math.cos(back), -math.sin(back)])
    fore = np.cross(out, up)
    e = turned(q, (0.086 + (wide - 1) * 0.085, 1.517, -0.004), np.stack([out, up, fore], 1))
    middle = -0.017
    d = ball(e, (0.003, 0, middle), (0.0046, 0.0335, 0.0195))

    def arc(start, end, high, wide, out_, thick, count=11):
        places = []
        for a in np.linspace(math.radians(start), math.radians(end), count):
            places.append((out_, math.sin(a) * high, middle + math.cos(a) * wide))
        return rope(e, places, thick if isinstance(thick, list) else [thick] * count)

    d = melt(d, arc(40, 250, 0.0315, 0.018, 0.0068, [0.0026, *[0.0034] * 8, 0.003, 0.0026]), 0.004)
    d = melt(d, arc(100, 236, 0.019, 0.009, 0.0058, 0.0027, 8), 0.004)
    d = carve(d, ball(e, (0.0098, -0.004, middle + 0.0035), (0.0056, 0.0125, 0.008)), 0.005)
    d = melt(d, ball(e, (0.005, -0.003, middle + 0.0155), (0.0032, 0.005, 0.0034)), 0.004)
    return melt(d, ball(e, (0.0036, -0.0285, middle + 0.003), (0.005, 0.0086, 0.0082)), 0.006)


#: The face and the jaw as half ovals stacked from the chin to the forehead: the height, half the width, how far forward it reaches, and how far back it is widest. Under the ear that is the corner of the jaw.
MASK = [
    [1.396, 0.03, 0.09, 0.06],
    [1.406, 0.041, 0.1015, 0.045],
    [1.418, 0.0525, 0.104, 0.02],
    [1.432, 0.0635, 0.1045, -0.004],
    [1.446, 0.07, 0.105, -0.008],
    [1.462, 0.0735, 0.106, -0.01],
    [1.485, 0.0765, 0.1075, -0.012],
    [1.51, 0.0785, 0.1085, -0.012],
    [1.54, 0.0802, 0.107, -0.01],
    [1.572, 0.081, 0.1055, -0.008],
    [1.59, 0.081, 0.1, -0.008],
    [1.612, 0.079, 0.086, -0.008],
]


def mask(p, look):
    """The mass of the face without its features."""
    from scipy.interpolate import PchipInterpolator

    rows = np.array(MASK)
    low = 1 - step(1.44, 1.5, rows[:, 0])
    wide = rows[:, 1] * look["wide"] * (1 + (look["jaw"] - 1) * low * (1 - step(1.42, 1.4, rows[:, 0]) * 0.6) + (look["chin"] - 1) * (1 - step(1.4, 1.43, rows[:, 0])))
    table = np.stack([rows[:, 0], wide, rows[:, 2] - rows[:, 3], rows[:, 3]], 1)
    d = tube(p[1], p[0], p[2], table, 2.25)
    # Behind where it is widest there is nothing: the jaw ends in an edge that runs up to the ear.
    back = PchipInterpolator(rows[:, 0], rows[:, 3])(np.clip(p[1], rows[0, 0], rows[-1, 0])).astype(np.float32)
    return both(d, back - 0.014 - p[2], 0.012)


def head(p, look):
    """The head and the neck. `look` says how this face differs from the plain one."""
    look = {**PLAIN, **look}
    q = sided(p)
    nose = look["nose"]
    # The skull, the face in front of it, and the chin.
    d = melt(ball(p, (0, 1.572, -0.008), (0.0965, 0.112, 0.117)), mask(p, look), 0.02)
    d = melt(d, ball(p, (0, 1.4125, 0.0855), (0.027 * look["chin"], 0.0165, 0.0188)), 0.012)
    d = melt(d, ball(q, (0.057 * look["wide"], 1.508, 0.066), (0.02 * look["cheek"], 0.014, 0.02)), 0.025)
    # The neck.
    thick = look["neck"]
    neck = bone(p, (0, 1.26, -0.026), (0, 1.455, -0.016), 0.0645 * thick, 0.0585 * thick)
    neck = melt(neck, ball(p, (0, 1.368, 0.036 * thick), (0.0125, 0.016, 0.0125)), 0.03)
    d = melt(d, neck, 0.018)
    # Hollows for the eyes, and the bone of the brow over them.
    d = carve(d, ball(q, (EYE[0], 1.533, 0.112), (0.0288, 0.02, 0.0265)), 0.018)
    ridge = look["ridge"]
    d = melt(d, bone(q, (0.0, 1.5545, 0.1005), (0.056, 1.557, 0.0865), 0.0088 * ridge, 0.0075 * ridge), 0.02)
    # The eyeball lies under its lids, the fold above it hangs over the upper one, and the lids part.
    middle = np.sqrt((q[0] - EYE[0]) ** 2 + (q[1] - EYE[1]) ** 2 + (q[2] - EYE[2]) ** 2)
    d = melt(d, middle - (BALL + LID), 0.008)
    hood = look["hood"]
    top = EYE[1] + look["lids"][0]
    d = melt(d, rope(q, [(EYE[0] - 0.019, top + 0.0068, 0.0945), (EYE[0], top + 0.0082, 0.093), (EYE[0] + 0.019, top + 0.0062, 0.083)], [0.0044 * hood, 0.005 * hood, 0.0042 * hood]), 0.007)
    upper, lower, beyond = lid_edges(q[0] - EYE[0], look)
    v = q[1] - EYE[1]
    opening = np.maximum(v - upper, lower - v) + beyond
    opening = np.maximum(opening, np.maximum((BALL - 0.003) - middle, EYE[2] - q[2]))
    d = carve(d, opening, 0.0012)
    # The nose: its bridge, its tip, its wings and what stands between the nostrils.
    snout = bone(p, (0, 1.54, 0.0985), (0, 1.502, 0.1235), 0.0072, 0.0088)
    snout = melt(snout, ball(p, (0, 1.4965, 0.1268), (0.0098, 0.009, 0.01)), 0.008)
    snout = melt(snout, ball(q, (0.0122 * nose, 1.4905, 0.1135), (0.0072 * nose, 0.0072, 0.0096)), 0.006)
    snout = melt(snout, bone(p, (0, 1.4855, 0.1225), (0, 1.482, 0.11), 0.0042), 0.005)
    d = melt(d, snout, 0.012)
    d = carve(d, nostril(q, look), 0.002)
    # The lips, the groove above them, and the dip between the lower one and the chin.
    d = carve(d, bone(p, (0, 1.4795, 0.1125), (0, 1.4645, 0.1152), 0.003), 0.005)
    up, down = lip_fields(p, look)
    d = melt(d, melt(up, down, 0.0008), 0.004)
    d = carve(d, ball(p, (0, 1.4335, 0.1125), (0.016, 0.0062, 0.0085)), 0.008)
    return melt(d, ear(q, look["wide"], look["ears"]), 0.008)


def in_front(field, x, y, low=0.02, high=0.18):
    """How far forward a shape reaches at a place seen from the front."""
    z = np.linspace(high, low, 1200, dtype=np.float32)
    d = field((np.full_like(z, x), np.full_like(z, y), z))
    hit = int(np.argmax(d < 0))
    if hit == 0:
        return float(z[0])
    # Between the last point outside and the first one inside.
    a, b = float(d[hit - 1]), float(d[hit])
    return float(z[hit - 1] + (z[hit] - z[hit - 1]) * a / max(a - b, 1e-9))


# ---------------------------------------------------------------- eyes, brows and the mouth


def ribbon(places, radii, flat=0.5, around=10, turn=0.0):
    """A thin bar for a brow or a lip: a tube, flattened from front to back. `turn` says where around it the first row of points is, as a share of a step."""
    places, radii = np.asarray(places, float), np.asarray(radii, float)
    rings, normals = [], []
    for i in range(len(places)):
        way = places[min(i + 1, len(places) - 1)] - places[max(i - 1, 0)]
        way /= np.linalg.norm(way)
        side = np.cross(np.array([0, 0, 1.0]), way)
        side /= np.linalg.norm(side)
        front = np.cross(way, side)
        for k in range(around):
            a = (k + turn) / around * math.tau
            rings.append(places[i] + (side * math.cos(a) + front * math.sin(a) * flat) * radii[i])
            normals.append(side * math.cos(a) * flat + front * math.sin(a))
    faces = []
    for i in range(len(places) - 1):
        for k in range(around):
            j = (k + 1) % around
            a, b, c, d = i * around + k, i * around + j, (i + 1) * around + j, (i + 1) * around + k
            faces += [(a, b, c), (a, c, d)]
    normals = np.array(normals)
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    mesh = Mesh(np.array(rings, np.float32), np.array(faces, np.int32), normals.astype(np.float32))
    a, b, c = (mesh.places[mesh.faces[:, i]] for i in range(3))
    if np.mean(np.einsum("ij,ij->i", np.cross(b - a, c - a), mesh.normals[mesh.faces[:, 0]])) < 0:
        mesh.faces = mesh.faces[:, ::-1].copy()
    return mesh


def eyeballs(look):
    """The two eyes: white, a coloured iris with a dark rim, the pupil, and the shade of the upper lid."""
    look = {**PLAIN, **look}
    rim, body, inner = (rgb(c) for c in look["iris"])
    white, black, pink = rgb("#fbf5ee"), rgb("#0c0807"), rgb("#c98474")
    iris, pupil = 0.0104, 0.004
    # Rings around the line of sight, close together where the colour changes.
    radii = [0, pupil * 0.5, pupil * 0.94, pupil * 1.08, iris * 0.56, iris * 0.76, iris * 0.9, iris * 0.985, iris * 1.05, iris * 1.2]
    angles = [math.asin(r / BALL) for r in radii] + [math.radians(a) for a in (48, 56, 64, 72, 82)]
    columns = 32
    parts = []
    for sign in (1, -1):
        places, normals, colours, faces = [], [], [], []
        for i, a in enumerate(angles):
            for k in range(columns):
                b = k / columns * math.tau
                n = np.array([math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)])
                far = BALL * math.sin(a)
                if far <= pupil:
                    colour = black
                elif far <= iris * 1.02:
                    t = (far - pupil) / (iris - pupil)
                    colour = blend(inner, body, min(1, t / 0.55)) if t < 0.55 else blend(body, rim, ((t - 0.55) / 0.45) ** 1.6)
                    # Fibres run outwards from the pupil.
                    colour = colour * (1 + 0.1 * math.sin(b * 17 + sign) * math.sin(b * 5.3 + 1.2)) * (1 - 0.35 * max(0.0, (0.12 - t) / 0.12))
                else:
                    # The white is a little darker towards its edge, and pink in the corner by the nose.
                    t = min(1, (far - iris) / (BALL * 0.75 - iris))
                    towards_nose = max(0.0, -math.cos(b) * sign)
                    colour = blend(white * (1 - 0.14 * t), pink, 0.5 * towards_nose**3 * t**2)
                # The upper lid shades what is under it.
                upper, _, _ = lid_edges(n[0] * BALL * sign, look)
                shade = float(step(float(upper) - 0.0062, float(upper) + 0.0005, n[1] * BALL))
                places.append(n * BALL + np.array([EYE[0] * sign, EYE[1], EYE[2]]))
                normals.append(n)
                colours.append(np.clip(colour * (1 - 0.26 * shade), 0, 1))
        for i in range(len(angles) - 1):
            for k in range(columns):
                j = (k + 1) % columns
                a, b, c, d = i * columns + k, i * columns + j, (i + 1) * columns + j, (i + 1) * columns + k
                faces += [(a, b, c), (a, c, d)] if i else [(a, b, c)]
        mesh = Mesh(np.array(places, np.float32), np.array(faces, np.int32), np.array(normals, np.float32))
        mesh.faces = mesh.faces[:, ::-1].copy()
        mesh.values["dye"] = np.array(colours, np.float32)
        parts.append(mesh)
        # A small light in each eye, on the same side in both, as from a window.
        spot = np.array([EYE[0] * sign - 0.0037, EYE[1] + 0.0041, 0.0])
        spot[2] = EYE[2] + math.sqrt((BALL + 0.00015) ** 2 - 0.0037**2 - 0.0041**2)
        ring = [spot] + [spot + np.array([math.cos(a) * 0.0019, math.sin(a) * 0.0021, 0]) for a in np.linspace(0, math.tau, 10, endpoint=False)]
        glint = Mesh(np.array(ring, np.float32), np.array([(0, 1 + k, 1 + (k + 1) % 10) for k in range(10)], np.int32), np.tile(np.array([0, 0, 1], np.float32), (11, 1)))
        glint.values["dye"] = np.tile(np.array([1, 1, 1], np.float32), (11, 1))
        parts.append(glint)
    return parts


def lashes(look):
    """The dark line along each upper lid."""
    look = {**PLAIN, **look}
    parts = []
    for sign in (1, -1):
        places, radii = [], []
        for t in np.linspace(0.03, 1.05, 19):
            u = INNER + (OUTER - INNER) * t
            upper, _, _ = lid_edges(u, look)
            v = float(upper) + 0.0004 + max(0.0, t - 1) * 0.02
            far = BALL + LID + 0.0003
            places.append([(EYE[0] + u) * sign, EYE[1] + v, EYE[2] + math.sqrt(max(far**2 - u**2 - v**2, 1e-8))])
            radii.append(look["lash"] * (0.45 + 0.75 * math.sin(math.pi * min(1, t * 0.78 + 0.12)) ** 0.8))
        parts.append(ribbon(places, radii, 0.55, around=8))
    return parts


def brows(field, look):
    """Two brows that lie on the bone above the eyes: heavy by the nose, and thinner towards the temple."""
    look = {**PLAIN, **look}
    shape = look["brows"]
    parts = []
    for sign in (1, -1):
        places, radii = [], []
        for i in range(15):
            t = i / 14
            x = 0.0115 + t * shape["long"]
            y = shape["inner"] + shape["arch"] * math.sin(min(1.0, t / 0.72) * math.pi / 2) ** 1.2 - shape["tail"] * max(0.0, (t - 0.72) / 0.28) ** 1.6
            places.append([x * sign, y, in_front(field, x * sign, y) + 0.0003])
            radii.append(shape["thick"] * 0.82 * (0.48 + 0.52 * math.sin(math.pi * min(1, t * 1.4 + 0.06)) ** 0.8) * (1 - 0.75 * t**2.4))
        parts.append(ribbon(places, radii, 0.26, around=10))
    return parts


def mouth(field):
    """The dark of the mouth, which shows as a line where the lips meet and as more when the mouth opens."""
    places, radii = [], []
    for t in np.linspace(-1, 1, 27):
        x = t * CORNER * 0.94
        y, _ = lip_line(x)
        places.append([x, float(y), in_front(field, x, float(y)) + 0.0003])
        radii.append(0.00085 * max(0.0, 1 - (abs(t) / 0.84) ** 2.2) + 0.00006)
    # No row of points lies on the line itself, so that each belongs clearly to the upper lip or to the lower one.
    mesh = ribbon(places, radii, 0.5, around=12, turn=0.5)
    mesh.values["below"] = np.sign(np.array(lip_line(mesh.places[:, 0])[0]) - mesh.places[:, 1])
    return mesh


# ---------------------------------------------------------------- the colours of the skin


def beard(places, look):
    """How much stubble grows at each point, from 0 to 1: above the lip, on the chin, along the jaw and under it."""
    look = {**PLAIN, **look}
    count = len(places)
    if not look["beard"]:
        return np.zeros(count, np.float32)
    p = (places[:, 0], places[:, 1], places[:, 2])
    x, y, z = sided(p)
    line, _ = lip_line(x)
    wide = look["wide"]
    above = step(line + 0.0042, line + 0.0075, y) * step(1.4865, 1.4775, y + 0.25 * x) * step(0.041, 0.031, x) * step(0.07, 0.085, z)
    above = above * (1 - 0.3 * np.exp(-((x / 0.0035) ** 2)))
    chin = np.exp(-((x / 0.034) ** 2 + ((y - 1.414) / 0.022) ** 2)) * step(0.045, 0.07, z) * step(line - 0.006, line - 0.0105, y) * 1.25
    # Beside the corners of the mouth the two meet.
    beside = np.exp(-(((x - 0.036) / 0.008) ** 2)) * step(1.474, 1.462, y) * step(1.412, 1.43, y) * step(0.06, 0.08, z) * 0.7
    corner = (0.0535 * look["jaw"] * wide, 1.4405, 0.004)
    edge = bone((x, y, z), (0.017 * look["chin"], 1.4105, 0.0775), corner, 0.0)
    jaw = step(0.04, 0.016, edge) * step(1.482, 1.452, y - 0.2 * (z - 0.03))
    side = step(0.03, 0.014, bone((x, y, z), corner, (0.0745 * wide, 1.515, 0.012), 0.0)) * step(1.53, 1.5, y) * 0.8
    under = step(1.41, 1.398, y) * step(1.36, 1.385, y + 0.18 * z) * step(-0.02, 0.02, z) * 0.85
    total = np.maximum.reduce([above, np.clip(chin, 0, 1), beside, jaw, side, under])
    return np.clip(total * look["beard"], 0, 1).astype(np.float32)


def skin(places, look, colours):
    """The colour of the skin at each point of a head: warmer on the cheeks, the nose and the ears, darker around the eyes, and the lips in their own."""
    look = {**PLAIN, **look}
    p = (places[:, 0], places[:, 1], places[:, 2])
    x, y, z = sided(p)
    base = rgb(colours["skin"])
    tone = np.tile(base, (len(places), 1))
    warm = np.exp(-(((x - 0.05) / 0.024) ** 2 + ((y - 1.492) / 0.021) ** 2)) * step(0.04, 0.075, z) * 0.42
    warm += np.exp(-((x / 0.015) ** 2 + ((y - 1.497) / 0.013) ** 2)) * step(0.105, 0.125, z) * 0.36
    warm += step(0.098, 0.106, x) * step(1.478, 1.5, y) * step(1.56, 1.54, y) * 0.5
    warm += np.exp(-((x / 0.022) ** 2 + ((y - 1.412) / 0.014) ** 2)) * step(0.07, 0.09, z) * 0.16
    tone = blend(tone, base * rgb(colours["flush"]), np.clip(warm, 0, 1))
    around = np.exp(-(((x - 0.039) / 0.027) ** 2 + ((y - 1.5325) / 0.0145) ** 2)) * step(0.07, 0.084, z)
    tone = blend(tone, base * np.array([0.84, 0.76, 0.75]), around * 0.4 * look["shade"])
    # Light and shade as a painter puts them on a face, which keep its shape readable in flat light.
    dark = np.exp(-(((x - 0.064) / 0.016) ** 2 + ((y - 1.474) / 0.02) ** 2)) * step(0.02, 0.05, z) * 0.5
    dark += np.exp(-(((x - 0.0165) / 0.0055) ** 2 + ((y - 1.512) / 0.02) ** 2)) * step(0.095, 0.105, z) * 0.55
    dark += np.exp(-((x / 0.02) ** 2 + ((y - 1.4335) / 0.0055) ** 2)) * step(0.09, 0.1, z) * 0.6
    dark += step(1.41, 1.398, y) * step(0.085, 0.06, z) * 0.7
    dark += np.exp(-((x / 0.012) ** 2 + ((y - 1.4795) / 0.0035) ** 2)) * step(0.1, 0.108, z) * 0.6
    tone = blend(tone, tone * np.array([0.8, 0.7, 0.68]), np.clip(dark, 0, 1) * 0.5 * look["shade"])
    bright = np.exp(-((x / 0.0055) ** 2 + ((y - 1.522) / 0.022) ** 2)) * step(0.1, 0.11, z)
    bright += np.exp(-(((x - 0.052) / 0.014) ** 2 + ((y - 1.513) / 0.008) ** 2)) * step(0.05, 0.075, z) * 0.7
    bright += np.exp(-((x / 0.03) ** 2 + ((y - 1.588) / 0.018) ** 2)) * step(0.08, 0.1, z) * 0.6
    bright += np.exp(-((x / 0.012) ** 2 + ((y - 1.416) / 0.008) ** 2)) * step(0.09, 0.1, z) * 0.6
    tone = blend(tone, np.minimum(tone * 1.09, 1), np.clip(bright, 0, 1))
    # Under each brow the skin is darker, as short hairs grow all around it.
    shape = look["brows"]
    t = np.clip((x - 0.0115) / shape["long"], -0.2, 1.2)
    line = shape["inner"] + shape["arch"] * np.sin(np.clip(t / 0.72, 0, 1) * np.pi / 2) ** 1.2 - shape["tail"] * np.clip((t - 0.72) / 0.28, 0, 1) ** 1.6
    wide = shape["thick"] * (1 - 0.6 * np.clip(t, 0, 1) ** 2.4) * 1.5
    under = step(1.0, 0.35, np.abs(y - line) / np.maximum(wide, 1e-4)) * step(-0.08, 0.02, t) * step(1.1, 0.96, t) * step(0.07, 0.085, z)
    tone = blend(tone, rgb(colours["brow"]) * 0.7 + tone * 0.3, under * 0.8)
    # The edge of the upper lid is dark, as lashes grow from it.
    upper, lower, beyond = lid_edges(x - EYE[0], look)
    far = np.sqrt((x - EYE[0]) ** 2 + (y - EYE[1]) ** 2 + (z - EYE[2]) ** 2)
    near = step(BALL + LID + 0.0035, BALL + LID + 0.001, far) * step(0.003, 0.0, beyond)
    tone = blend(tone, base * np.array([0.34, 0.24, 0.22]), near * step(0.0022, 0.0004, np.abs(y - EYE[1] - upper)) * 0.85)
    tone = blend(tone, base * np.array([0.72, 0.6, 0.58]), near * step(0.0018, 0.0002, np.abs(y - EYE[1] - lower)) * 0.5)
    tone = blend(tone, base * np.array([0.38, 0.22, 0.2]), step(0.0012, -0.0008, nostril((x, y, z), look)) * 0.8)
    up, down = lip_fields(p, look)
    tone = blend(tone, rgb(colours["lip"]), step(0.0016, -0.0006, np.minimum(up, down)) * 0.92)
    return np.clip(tone, 0, 1).astype(np.float32)


# ---------------------------------------------------------------- how a face moves


def blink(places, look):
    """How far each point goes when the eyes shut: the upper lid comes down over the eye to the lower one."""
    look = {**PLAIN, **look}
    sign = np.where(places[:, 0] >= 0, 1.0, -1.0)
    u, v, w = np.abs(places[:, 0]) - EYE[0], places[:, 1] - EYE[1], places[:, 2] - EYE[2]
    upper, lower, beyond = lid_edges(u, look)
    far = np.sqrt(u**2 + v**2 + w**2)
    # The lid moves most at its edge, and not at all at the fold above it.
    fold = upper + 0.0125
    share = np.clip((fold - v) / (fold - upper), 0, 1) ** 1.3
    share = share * (v > (upper + lower) / 2) * step(0.004, 0.0, beyond) * step(BALL + 0.012, BALL + 0.006, far) * (w > 0)
    down = -share * (upper - lower + 0.0003)
    forward = np.sqrt(np.maximum(far**2 - u**2 - (v + down) ** 2, 1e-8)) - w
    move = np.zeros_like(places)
    move[:, 1] = down
    move[:, 2] = np.where(share > 0, forward, 0)
    return move


def smile(places, normals):
    """How far each point goes for a smile: the corners of the mouth out and up, and the cheeks with them."""
    x, y, z = np.abs(places[:, 0]), places[:, 1], places[:, 2]
    sign = np.where(places[:, 0] >= 0, 1.0, -1.0)
    line, _ = lip_line(x)
    t = x / CORNER
    along = np.where(t <= 1, t**1.7, np.exp(-(((t - 1) / 0.5) ** 2)))
    near = np.exp(-(((y - line) / 0.017) ** 2)) * step(0.035, 0.07, z)
    move = np.zeros_like(places)
    move[:, 0] = sign * 0.0058 * along * near
    move[:, 1] = (0.0066 * along - 0.0006) * near
    cheek = np.exp(-(((x - 0.05) / 0.022) ** 2 + ((y - 1.492) / 0.02) ** 2)) * step(0.04, 0.07, z)
    move[:, 1] += 0.0026 * cheek
    # Points stay on the skin: what would leave it is taken away again.
    out = np.einsum("ij,ij->i", move, normals)
    move -= normals * out[:, None] * 0.85
    move[:, 2] += 0.0011 * cheek
    # The lower lids come up a little.
    _, lower, beyond = lid_edges(x - EYE[0], PLAIN)
    move[:, 1] += 0.0009 * np.exp(-(((y - EYE[1] - lower + 0.002) / 0.005) ** 2)) * step(0.004, 0.0, beyond) * step(0.07, 0.08, z)
    return move


def gape(places, below=None):
    """How far each point goes when the mouth opens: the jaw turns on its hinge, and the lower lip goes with it."""
    x, y, z = np.abs(places[:, 0]), places[:, 1], places[:, 2]
    line, lip = lip_line(x)
    # The lips part along a line that runs back from the mouth to the hinge.
    level = line + np.maximum(lip - z, 0) * (HINGE[1] - 1.4518) / (0.1105 - HINGE[2])
    soft = 0.0012 + 0.014 * step(0.028, 0.05, x)
    under = step(soft, -soft, y - level) if below is None else (below > 0).astype(float)
    lens = np.maximum(0, 1 - (x / (CORNER * 1.04)) ** 2.2)
    near = 1 - step(0.004, 0.02, level - y)
    share = under * (1 - near * (1 - lens))
    # The neck stays where it is.
    share = share * step(1.378, 1.4, y + 0.3 * np.clip(z, -0.02, 0.06))
    angle = 0.085
    dy, dz = y - HINGE[1], z - HINGE[2]
    move = np.zeros_like(places)
    move[:, 1] = (dy * math.cos(angle) - dz * math.sin(angle) - dy) * share
    move[:, 2] = (dy * math.sin(angle) + dz * math.cos(angle) - dz) * share
    if below is not None:
        # The dark of the mouth comes forward a little as it opens, and covers the edges of the lips, which the skin cannot draw as cleanly.
        move[:, 2] += 0.0024 * lens
        move[:, 1] += np.where(below > 0, -0.0006, 0.0012) * lens
    return move
