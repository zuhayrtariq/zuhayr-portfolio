"""Muezza, Zuhayr's golden Persian cat, modelled from two photos of her: her shape, her bones, her colours, and how her fur lies.

She stands with her paws on the floor at the middle of the room and faces +z, so her left side is at +x."""

import math

import numpy as np

from clay import *

# ---------------------------------------------------------------- the skeleton, as it stands before it moves

HEAD = np.array([0.0, 0.294, 0.186])
"""The middle of the head, on the line between her eyes."""

SHOULDER, ELBOW, WRIST, PAW = np.array([0.043, 0.172, 0.1]), np.array([0.047, 0.112, 0.068]), np.array([0.045, 0.04, 0.082]), np.array([0.045, 0.012, 0.116])
HIP, KNEE, HOCK, BALL, TOE = np.array([0.04, 0.186, -0.136]), np.array([0.056, 0.116, -0.094]), np.array([0.05, 0.056, -0.17]), np.array([0.05, 0.014, -0.128]), np.array([0.051, 0.011, -0.098])
EYE = np.array([0.0315, 0.0, 0.0395])
EYE_SIZE = 0.0182
HINGE = np.array([0.0, -0.022, 0.004])
EAR, EAR_TIP = np.array([0.051, 0.0435, -0.01]), np.array([0.0785, 0.0795, -0.003])

TAIL = 8
TAIL_START, TAIL_END = np.array([0.0, 0.222, -0.192]), np.array([0.0, 0.292, -0.462])


def skeleton():
    """Every bone as name, parent, start and end."""
    middle = lambda *numbers: np.array(numbers)  # noqa: E731
    bones = [
        ("hips", None, middle(0, 0.205, -0.15), middle(0, 0.215, -0.085)),
        ("loin", "hips", middle(0, 0.215, -0.085), middle(0, 0.218, -0.02)),
        ("back", "loin", middle(0, 0.218, -0.02), middle(0, 0.214, 0.045)),
        ("chest", "back", middle(0, 0.214, 0.045), middle(0, 0.222, 0.112)),
        ("neck", "chest", middle(0, 0.222, 0.112), middle(0, 0.258, 0.15)),
        ("head", "neck", middle(0, 0.258, 0.15), HEAD + middle(0, 0.0, 0.04)),
        ("jaw", "head", HEAD + HINGE, HEAD + middle(0, -0.05, 0.05)),
        ("tongue", "jaw", HEAD + middle(0, -0.045, 0.02), HEAD + middle(0, -0.047, 0.05)),
    ]
    for side, sign in (("L", 1), ("R", -1)):
        flip = np.array([sign, 1, 1])
        bones += [
            (f"ear{side}", "head", (HEAD + EAR) * flip, (HEAD + EAR_TIP) * flip),
            (f"blade{side}", "chest", np.array([0.028, 0.226, 0.07]) * flip, SHOULDER * flip),
            (f"arm{side}", f"blade{side}", SHOULDER * flip, ELBOW * flip),
            (f"fore{side}", f"arm{side}", ELBOW * flip, WRIST * flip),
            (f"paw{side}", f"fore{side}", WRIST * flip, PAW * flip),
            (f"thigh{side}", "hips", HIP * flip, KNEE * flip),
            (f"shin{side}", f"thigh{side}", KNEE * flip, HOCK * flip),
            (f"foot{side}", f"shin{side}", HOCK * flip, BALL * flip),
            (f"toe{side}", f"foot{side}", BALL * flip, TOE * flip),
        ]
    for i in range(TAIL):
        a, b = (TAIL_START + (TAIL_END - TAIL_START) * t for t in (i / TAIL, (i + 1) / TAIL))
        bones.append((f"tail{i + 1}", f"tail{i}" if i else "hips", a, b))
    return [(name, parent, [float(n) for n in a], [float(n) for n in b]) for name, parent, a, b in bones]


# ---------------------------------------------------------------- shapes


def sided(p):
    """The points folded over to the left side, for shapes that both sides share."""
    return np.abs(p[0]), p[1], p[2]


def on_head(p):
    """The points as the head sees them, from the middle of the line between the eyes."""
    return p[0] - HEAD[0], p[1] - HEAD[1], p[2] - HEAD[2]


def body(p):
    """Under her fur she is round and low, as Persians are."""
    d = ball(p, (0, 0.187, 0.07), (0.063, 0.066, 0.076))
    d = melt(d, ball(p, (0, 0.181, -0.03), (0.071, 0.065, 0.1)), 0.05)
    d = melt(d, ball(p, (0, 0.189, -0.132), (0.067, 0.068, 0.068)), 0.05)
    return melt(d, bone(p, (0, 0.205, 0.08), (0, 0.268, 0.152), 0.06, 0.053), 0.05)


def paw(p, place, big=1.0):
    """A round paw with four toes."""
    x, y, z = p[0] - place[0], p[1], p[2] - place[2]
    d = ball((x, y, z), (0, 0.019, -0.012), (0.0205 * big, 0.0175 * big, 0.0255 * big))
    for side, out in ((-0.0132, -0.003), (-0.0046, 0.004), (0.0046, 0.004), (0.0132, -0.003)):
        d = melt(d, ball((x, y, z), (side * big, 0.0125, out * big), (0.0076 * big, 0.0104 * big, 0.0125 * big)), 0.0045)
    # It is flat where it stands.
    return both(d, 0.0022 - y, 0.004)


def foreleg(q):
    d = bone(q, SHOULDER, ELBOW, 0.036, 0.0265)
    d = melt(d, bone(q, ELBOW, WRIST, 0.0255, 0.0192), 0.014)
    d = melt(d, bone(q, WRIST, (PAW[0], 0.024, 0.098), 0.0192, 0.0175), 0.01)
    return melt(d, paw(q, PAW), 0.01)


def hind_leg(q):
    d = ball(q, (0.043, 0.158, -0.122), (0.034, 0.054, 0.05))
    d = melt(d, bone(q, HIP, KNEE, 0.042, 0.03), 0.02)
    d = melt(d, bone(q, KNEE, HOCK, 0.028, 0.0168), 0.018)
    d = melt(d, bone(q, HOCK, (0.05, 0.024, -0.13), 0.0168, 0.0158), 0.01)
    return melt(d, paw(q, TOE + np.array([0, 0, -0.004]), 0.97), 0.01)


def tail(p):
    d = None
    for i in range(TAIL):
        a, b = (TAIL_START + (TAIL_END - TAIL_START) * t for t in (i / TAIL, (i + 1) / TAIL))
        r = [0.0165 - 0.0065 * t for t in (i / TAIL, (i + 1) / TAIL)]
        piece = bone(p, a, b, *r)
        d = piece if d is None else np.minimum(d, piece)
    return d


def in_ear(h):
    """The points as the left ear sees them: across it, up to its tip, and out of its open side. Also how long it is."""
    up = EAR_TIP - EAR
    long = float(np.linalg.norm(up))
    up = up / long
    front = np.array([0.42, 0.0, 0.9])
    front = front - up * (front @ up)
    front /= np.linalg.norm(front)
    return *turned(h, EAR, np.stack([np.cross(up, front), up, front], 1)), long


def ear(h):
    """The left ear: a thin leaf, bent like a scoop. It stands at the side of the head and leans outwards."""
    u, v_, w, long = in_ear(h)
    t = np.clip((v_ + 0.012) / (long + 0.012), 0, 1)
    half = 0.0268 * np.sqrt(np.maximum(1 - t**2.5, 1e-4)) * (1 - 0.14 * t)
    scoop = 0.0125 * (u / 0.0268) ** 2 * (1 - 0.45 * t)
    leaf = np.abs(w - scoop + 0.004) - (0.0026 + 0.0022 * (1 - t))
    edge = np.abs(u) - half
    top = v_ - long
    d = both(leaf, edge, 0.003)
    return both(both(d, top, 0.004), -0.018 - v_, 0.002)


def jaw(h, open_=0.0):
    """The lower jaw with the chin."""
    if open_:
        angle = open_
        x, y, z = h[0], h[1] - HINGE[1], h[2] - HINGE[2]
        c, s = math.cos(angle), math.sin(angle)
        h = (x, y * c + z * s + HINGE[1], -y * s + z * c + HINGE[2])
    q = sided(h)
    d = bone(q, (0.021, -0.042, 0.008), (0.006, -0.0485, 0.043), 0.013, 0.0118)
    return melt(d, ball(h, (0, -0.0498, 0.0445), (0.0152, 0.0116, 0.0118)), 0.012)


#: How far the mouth is open while she is modelled, so that there is an inside to it. The page keeps it shut.
GAPE = math.radians(18)


def around_eye(q):
    """How far a point lies outside the opening of the left eye, as an angle seen from the middle of the eyeball, and how far it is from there.

    src/lib/room/fur.ts draws the edge of the lids with the same curves."""
    x, y, z = (q[i] - EYE[i] for i in range(3))
    far = np.maximum(np.sqrt(x * x + y * y + z * z), 1e-6)
    x, y, z = x / far, y / far, z / far
    x, z = x * 0.951 - z * 0.309, x * 0.309 + z * 0.951
    x, y = x * 0.999 + y * 0.045, y * 0.999 - x * 0.045
    across, up = np.arctan2(x, z), np.arcsin(np.clip(y, -1, 1))
    u = across / 1.08
    bow = np.maximum(1 - u * u, 0)
    upper = 0.7 * np.maximum(1 - np.abs(u) ** 2.4, 0) ** 0.75 * (0.93 + 0.07 * u)
    lower = -0.64 * bow**0.75
    return np.maximum(np.maximum(up - upper, lower - up), np.abs(u) - 1), far


def head(h):
    """Wide and flat, with full cheeks and a small muzzle right under the eyes."""
    q = sided(h)
    d = ball(h, (0, 0.01, -0.016), (0.066, 0.052, 0.056))
    d = melt(d, ball(h, (0, 0.028, 0.01), (0.05, 0.031, 0.037)), 0.03)
    # The cheeks and the jowls under them make the face wide.
    d = melt(d, ball(q, (0.043, -0.02, 0.01), (0.036, 0.031, 0.034)), 0.03)
    d = melt(d, ball(q, (0.033, -0.0325, 0.021), (0.03, 0.0215, 0.026)), 0.022)
    d = melt(d, ball(h, (0, -0.022, 0.034), (0.03, 0.02, 0.0215)), 0.02)
    # Her nose starts between her eyes and is short.
    d = melt(d, bone(h, (0, 0.004, 0.0435), (0, -0.0135, 0.0555), 0.0118, 0.0088), 0.014)
    # The brow is low at its inner end. That is what makes her look so serious.
    d = melt(d, bone(q, (0.0125, 0.0226, 0.045), (0.044, 0.0272, 0.031), 0.0084, 0.009), 0.014)
    # Her lids lie over the eyeballs and leave an opening like an almond.
    d = melt(d, ball(q, EYE, EYE_SIZE + 0.0021), 0.006)
    out, far = around_eye(q)
    d = carve(d, np.maximum(out * far - 0.0021, EYE_SIZE - 0.004 - far), 0.0016)
    # The two pads that her whiskers grow from.
    pads = ball(q, (0.0118, -0.0265, 0.0515), (0.0152, 0.0118, 0.0128))
    d = melt(d, pads, 0.008)
    return d


def nose(h):
    """The leather of the nose: a small wide triangle with a groove under it."""
    d = ball(h, (0, -0.0158, 0.0628), (0.0072, 0.0042, 0.0044))
    d = melt(d, ball(sided(h), (0.0041, -0.0168, 0.0615), (0.004, 0.0032, 0.0038)), 0.004)
    return melt(d, ball(h, (0, -0.0205, 0.0618), (0.0026, 0.0036, 0.003)), 0.004)


def nostrils(h):
    return ball(sided(h), (0.0053, -0.0175, 0.0655), (0.0021, 0.0014, 0.0028))


def whole_head(h):
    d = head(h)
    # The inside of the mouth, then the lower jaw, which hangs a little open.
    hollow = ball(h, (0, -0.0395, 0.036), (0.0165, 0.0085, 0.0235))
    d = carve(d, hollow, 0.004)
    low = jaw(h, GAPE)
    low = carve(low, ball(h, (0, -0.0465, 0.03), (0.0108, 0.0075, 0.018)), 0.003)
    # The jaw melts into the cheeks, but not into the upper lip.
    k = 0.003 + 0.016 * step(0.03, 0.005, h[2])
    gap = np.maximum(k - np.abs(d - low), 0) / k
    d = np.minimum(d, low) - gap * gap * k * 0.25
    return melt(d, ear(sided(h)), 0.009)


def tongue(h):
    """It lies in the lower jaw, and comes out when she washes herself."""
    angle = GAPE
    x, y, z = h[0], h[1] - HINGE[1], h[2] - HINGE[2]
    c, s = math.cos(angle), math.sin(angle)
    k = (x, y * c + z * s + HINGE[1], -y * s + z * c + HINGE[2])
    d = ball(k, (0, -0.0445, 0.0325), (0.0085, 0.0032, 0.0165))
    return carve(d, bone(k, (0, -0.0405, 0.02), (0, -0.0408, 0.046), 0.0009), 0.002)


def whole(p):
    """All of her as one closed shape, without the nose, the tongue and the eyes."""
    q = sided(p)
    d = body(p)
    d = melt(d, foreleg(q), 0.02)
    d = melt(d, hind_leg(q), 0.02)
    d = melt(d, tail(p), 0.02)
    return melt(d, whole_head(on_head(p)), 0.02)


# ---------------------------------------------------------------- her colours

#: From the two photos. The light in the room is warm and makes her more golden still.
COLOURS = {
    "deep": "#9d784c",
    "gold": "#cca571",
    "honey": "#e0c397",
    "cream": "#f1e0c3",
    "ivory": "#fdf4e4",
    "toe": "#ab9a86",
    "ear": "#efb596",
    "pad": "#6a4d42",
    "lip": "#6a4236",
    "rim": "#2a1712",
    "mouth": "#7b3239",
    "nose": "#87594c",
    "tongue": "#e08b90",
}


def rgb(name):
    value = COLOURS[name].lstrip("#")
    return np.array([int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)])


def wave(p, size, seed):
    """Soft, slow noise between -1 and 1, so that no part of her is quite even."""
    x, y, z = (n / size for n in p)
    a = np.sin(x * 1.7 + seed) + np.sin(y * 2.3 + seed * 2.1 + 1.3 * np.sin(x)) + np.sin(z * 1.9 + seed * 0.7 + 1.1 * np.sin(y * 1.2))
    return a / 3


def painted(places, normals, share):
    """The colour of the fur, or of the bare skin, at each point. `share` says how much of a point belongs to which part of her."""
    p = tuple(places.T)
    h = on_head(p)
    n = normals
    mix = lambda a, b, t: a * (1 - np.clip(t, 0, 1)[:, None]) + b * np.clip(t, 0, 1)[:, None]  # noqa: E731
    deep, gold, honey, cream, ivory = (rgb(name) for name in ("deep", "gold", "honey", "cream", "ivory"))
    whole_ = np.ones((len(places), 1))
    # Golden along the back, honey on the sides, ivory underneath.
    up = n[:, 1] * 0.75 + (p[1] - 0.19) / 0.07 * 0.45 + wave(p, 0.03, 1) * 0.16
    trunk = mix(honey * whole_, gold, step(-0.15, 0.5, up))
    trunk = mix(trunk, deep, step(0.65, 1.1, up) * 0.5)
    trunk = mix(trunk, cream, step(-0.15, -0.55, up))
    trunk = mix(trunk, ivory, step(-0.3, -0.8, up) * 0.9)
    # The ruff is pale.
    front = step(0.075, 0.13, p[2]) * step(0.27, 0.2, p[1])
    trunk = mix(trunk, cream, front * 0.85)
    trunk = mix(trunk, ivory, front * step(0.0, 0.6, n[:, 2]) * 0.6)
    legs = mix(honey * whole_, cream, step(0.16, 0.03, p[1]) * 0.85 + wave(p, 0.02, 4) * 0.2)
    legs = mix(legs, ivory, step(0.05, 0.015, p[1]) * 0.3)
    legs = mix(legs, rgb("toe"), step(0.014, 0.006, p[1]) * 0.75)
    brush = mix(honey * whole_, gold, step(0.0, 0.6, n[:, 1]) + wave(p, 0.03, 7) * 0.2)
    brush = mix(brush, cream, step(-0.1, -0.8, n[:, 1]) * 0.8)
    # The face: pale round the mouth and over the eyes, darker down the forehead and beside the nose.
    x, y, z = np.abs(h[0]), h[1], h[2]
    face = mix(honey * whole_, cream, step(0.045, -0.005, y) * 0.9 + wave(h, 0.016, 3) * 0.12)
    face = mix(face, gold, step(0.015, 0.055, y) * 0.35 + step(0.0, -0.04, z) * 0.4)
    face = mix(face, ivory, step(0.03, 0.012, np.hypot(x * 0.85, y + 0.034)) * step(0.02, 0.045, z) * 0.8)
    brow = np.hypot((x - 0.021) / 0.016, (y - 0.0215) / 0.0075)
    face = mix(face, ivory, step(1.25, 0.4, brow) * step(0.01, 0.03, z) * 0.55)
    # The lines that make her look as if she disapproved.
    crease = np.exp(-(((x - 0.0062 - np.maximum(y - 0.02, 0) * 0.12) / 0.0021) ** 2)) * step(0.008, 0.016, y) * step(0.056, 0.036, y)
    crease += np.exp(-(((x - 0.0185 - np.maximum(y - 0.03, 0) * 0.35) / 0.0026) ** 2)) * step(0.026, 0.034, y) * step(0.062, 0.046, y) * 0.8
    crease += np.exp(-(((x - 0.0105) / 0.003) ** 2)) * step(-0.02, -0.006, y) * step(0.01, 0.0, y) * 0.55
    face = mix(face, deep, crease * step(0.0, 0.02, z) * 0.62)
    # Lines from the outer corners of her eyes over her cheeks.
    line = np.exp(-(((y - 0.002 + (x - 0.05) * 0.25) / 0.0028) ** 2)) * step(0.047, 0.056, x) * step(0.085, 0.066, x)
    line += np.exp(-(((y + 0.014 + (x - 0.05) * 0.2) / 0.003) ** 2)) * step(0.046, 0.056, x) * step(0.085, 0.066, x) * 0.7
    face = mix(face, gold, line * 0.7)
    out = trunk * share["trunk"][:, None] + legs * share["legs"][:, None] + brush * share["tail"][:, None] + face * share["head"][:, None]
    # Ears: golden behind, bare and peach inside, with a pale rim.
    q = (np.abs(h[0]), h[1], h[2])
    u, v_, w, long = in_ear(q)
    e = share["ear"]
    outside = mix(gold * whole_, honey, step(0.0, 0.03, v_))
    open_ = (n[:, 0] * np.sign(places[:, 0]) * 0.42 + n[:, 2] * 0.9) / 0.993
    inner = step(0.05, 0.35, open_) * step(1.0, 0.86, np.hypot(u / 0.0262, np.maximum(v_, 0) / long * 0.98))
    ears = mix(outside, mix(rgb("ear") * whole_, rgb("mouth"), step(0.03, -0.004, v_) * 0.42), inner)
    out = mix(out, ears, e)
    bare = inner * step(0.35, 0.65, e)
    # The mouth, its lips, and the pads under the paws.
    k = low_mouth(h)
    out = mix(out, rgb("lip"), k["lip"])
    out = mix(out, rgb("mouth"), k["mouth"])
    bare = np.maximum(bare, np.maximum(k["mouth"], k["lip"]))
    pad = step(-0.55, -0.85, n[:, 1]) * step(0.0075, 0.0045, p[1]) * share["legs"]
    out = mix(out, rgb("pad"), pad)
    bare = np.maximum(bare, pad)
    leather = step(0.001, 0.0002, np.minimum(nose(h), nostrils(h)))
    out = mix(out, rgb("nose") * 0.6, leather)
    bare = np.maximum(bare, leather)
    # A line runs down from the nose and along the lips, and from the inner corner of each eye.
    seam = np.exp(-((h[0] / 0.0011) ** 2)) * step(-0.036, -0.031, y) * step(-0.018, -0.022, y) * step(0.05, 0.056, z)
    tear = np.exp(-(((x - 0.0128 - (y + 0.004) * 0.35) / 0.0026) ** 2)) * step(-0.019, -0.008, y) * step(0.004, -0.003, y) * step(0.03, 0.045, z)
    out = mix(out, rgb("lip"), seam * 0.8 + tear * 0.42)
    # Between her toes the fur is darker.
    for place, big, own in ((PAW, 1.0, step(0.0, 0.03, p[2])), (TOE + np.array([0, 0, -0.004]), 0.97, step(0.0, -0.03, p[2]))):
        u, w = (np.abs(p[0]) - place[0]) / big, p[2] - place[2]
        between = sum(np.exp(-(((u - at) / 0.0013) ** 2)) for at in (-0.0089, 0.0, 0.0089))
        out = mix(out, deep * 0.7, between * step(-0.006, 0.004, w) * step(0.0235, 0.019, p[1]) * own * share["legs"] * 0.8)
    # The edge of the lids is dark, like a line drawn with kohl.
    outside_, far = around_eye(q)
    rim = step(0.1, 0.05, outside_) * step(EYE_SIZE + 0.006, EYE_SIZE + 0.003, far) * step(0.012, 0.03, h[2])
    out = mix(out, rgb("rim"), rim)
    bare = np.maximum(bare, rim)
    return np.clip(out, 0, 1), np.clip(bare, 0, 1)


def low_mouth(h):
    """Where the inside of the mouth is, and the dark line of the lips around it."""
    # Points that lie inside the shape as it was before the hollow was cut belong to the hollow.
    deep = np.minimum(head(h), jaw(h, GAPE))
    inside = step(-0.0006, -0.0022, deep) * step(0.0, 0.012, h[2]) * step(0.0, -0.02, h[1])
    lip = step(0.0002, -0.0009, deep) * step(0.02, 0.034, h[2]) * step(-0.02, -0.03, h[1])
    return {"mouth": inside, "lip": np.clip(lip - inside, 0, 1)}


# ---------------------------------------------------------------- how her fur lies


def combed(places, normals, share):
    """The way from the root of a hair to its tip at each point, in metres."""
    p = tuple(places.T)
    h = np.stack(on_head(p), 1)
    n = normals
    one = np.ones(len(places))
    vectors = np.zeros_like(places)
    lengths = np.zeros(len(places))
    lifts = np.zeros(len(places))

    def lay(weight, way, long, lift):
        nonlocal lengths, lifts
        way = np.stack([np.broadcast_to(np.asarray(part, float), one.shape) for part in way], 1)
        way = way - n * np.einsum("ij,ij->i", way, n)[:, None]
        way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-6)
        vectors[:] += way * weight[:, None]
        lengths += weight * long
        lifts += weight * lift

    # Back over the back, down over the sides, and long at the edges underneath.
    out = np.sign(places[:, 0]) * np.abs(places[:, 0]) / 0.06
    side = np.clip(np.abs(n[:, 0]), 0, 1)
    under = step(0.0, -0.8, n[:, 1])
    down = np.clip(0.15 + side * 1.5 + under * 0.6, 0, 2.2)
    ruff = step(0.05, 0.12, p[2])
    chest = step(0.0, 0.6, n[:, 2]) * ruff
    # Around her neck it stands off, so that her chest is as wide as her face.
    collar = step(0.06, 0.12, p[2]) * step(0.15, 0.2, p[1])
    long = 0.029 + 0.028 * step(0.2, 0.9, side) * step(0.24, 0.165, p[1]) + 0.022 * under + 0.017 * ruff * step(0.26, 0.21, p[1])
    long += 0.012 * step(-0.15, -0.195, p[2]) + 0.013 * collar * side
    lay(share["trunk"], (out * 0.18, -down - chest * 2.0, -1.0 + ruff * 0.35 + chest * 1.1), np.minimum(long, 0.063) + wave(p, 0.014, 2) * 0.004, 0.36 + 0.18 * under + 0.12 * chest + 0.34 * collar * side)
    # Short in front of the legs and long behind them.
    behind = step(0.1, -0.7, n[:, 2])
    hind = step(-0.03, -0.06, p[2])
    high = step(0.045, 0.12, p[1])
    long = 0.0065 + 0.014 * high + 0.012 * hind * high + behind * (0.008 + 0.014 * high + 0.006 * hind * high)
    foot = step(0.034, 0.02, p[1])
    long = long * (1 - foot) + foot * 0.0055
    lay(share["legs"], (0.1 * out, -1.0 + 0.8 * foot, -0.55 * behind - 0.25 * hind * high + foot * 1.0), long, 0.34 + 0.1 * behind)
    # A tail like a feather duster.
    axis = (TAIL_END - TAIL_START) / np.linalg.norm(TAIL_END - TAIL_START)
    t = np.clip(((places - TAIL_START) @ axis) / np.linalg.norm(TAIL_END - TAIL_START), 0, 1)
    lay(share["tail"], tuple(axis), 0.04 + 0.022 * np.sin(np.pi * np.clip(t * 0.9 + 0.12, 0, 1)) + wave(p, 0.012, 5) * 0.004, 0.82 - 0.3 * t)
    # On the face it starts at the nose and goes out from there.
    nose_ = np.array([0.0, -0.012, 0.062])
    away = h - nose_
    far = np.linalg.norm(away, axis=1)
    cheek = step(0.034, 0.052, np.abs(h[:, 0])) * step(0.028, 0.0, h[:, 1]) * step(0.05, 0.02, h[:, 2])
    nape = step(-0.01, -0.05, h[:, 2])
    chin = step(-0.034, -0.045, h[:, 1])
    long = 0.002 + 0.0085 * step(0.022, 0.085, far) + 0.017 * cheek + 0.013 * nape + 0.004 * chin * step(0.05, 0.03, h[:, 2])
    lay(share["head"], (away[:, 0], away[:, 1] - 0.02 * cheek - 0.03 * nape, away[:, 2]), long, 0.42 + 0.14 * cheek)
    # Outside the ears it is short and points at the tip.
    lay(share["ear"], tuple(np.stack([np.sign(places[:, 0]) * (EAR_TIP - EAR)[0], one * (EAR_TIP - EAR)[1], one * (EAR_TIP - EAR)[2]], 0)), 0.0042, 0.3)

    vectors /= np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-6)
    lifts = np.clip(lifts, 0.2, 1.2)[:, None]
    return (vectors * np.cos(lifts) + n * np.sin(lifts)) * lengths[:, None]


#: Hairs that stand on their own: from where on the head, to where, and how thick at the root. Whiskers, brows, and the tufts in the ears.
def single_hairs():
    rows = []
    for sign in (1, -1):
        for row, (y, count) in enumerate(((-0.0225, 3), (-0.0265, 4), (-0.0305, 3))):
            for i in range(count):
                x = 0.0125 + i * 0.0036
                z = 0.0632 - i * 0.0026 - row * 0.0006
                long = 0.088 - 0.006 * abs(i - 1.4) - 0.007 * abs(row - 1)
                rise = 0.1 - row * 0.2 + i * 0.03
                way = np.array([1.0, rise, 0.12 - i * 0.16])
                rows.append((sign * x, y, z, *(way / np.linalg.norm(way) * long * [sign, 1, 1]), 0.00036, 0))
        for i in range(3):
            way = np.array([0.35 + 0.22 * i, 1.0, 0.25 - 0.1 * i])
            rows.append((sign * (0.0165 + i * 0.004), 0.0225 + i * 0.0008, 0.0475 - i * 0.0018, *(way / np.linalg.norm(way) * (0.036 - 0.004 * i) * [sign, 1, 1]), 0.0003, 0))
        # The tufts grow from the front edge of the ear and lie over its open side.
        up = (EAR_TIP - EAR) / np.linalg.norm(EAR_TIP - EAR)
        front = np.array([0.42, 0.0, 0.9])
        front = front - up * (front @ up)
        front /= np.linalg.norm(front)
        across = np.cross(up, front)
        for i in range(44):
            t = (i * 0.618034) % 1
            s = (i * 0.754877) % 1
            r = (i * 0.569840) % 1
            root = EAR + across * (-0.021 + 0.017 * s) + up * (-0.004 + 0.019 * t) + front * (0.003 + 0.003 * s)
            way = across * (0.35 + 0.75 * r) + up * (1.0 + 0.4 * t) + front * (0.5 - 0.3 * s)
            rows.append((sign * root[0], root[1], root[2], *(way / np.linalg.norm(way) * (0.013 + 0.014 * r) * [sign, 1, 1]), 0.0007, 1))
    return np.array(rows, np.float32)
