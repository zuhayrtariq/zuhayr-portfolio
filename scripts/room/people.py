"""The two people in the room: the host, who is Zuhayr at work, and the guest, who walks in and looks around.

Both share one body and one skeleton. What differs is their face, hair and clothes."""

import math

import numpy as np

from clay import *

# ---------------------------------------------------------------- the skeleton, as it stands before it moves

SLOPE = math.radians(47)
ARM = np.array([math.cos(SLOPE), -math.sin(SLOPE), 0.0])
SHOULDER = np.array([0.163, 1.276, -0.012])
ELBOW = SHOULDER + ARM * 0.255
WRIST = ELBOW + np.array([ARM[0], ARM[1], 0.07]) * 0.236
HIP, KNEE, ANKLE = np.array([0.088, 0.885, 0.0]), np.array([0.097, 0.485, 0.012]), np.array([0.101, 0.085, -0.022])
TOE, TIP = np.array([0.107, 0.03, 0.095]), np.array([0.112, 0.03, 0.17])

#: The hand's own axes: along the fingers, out of its back, and towards the thumb.
HAND = np.stack([ARM, np.array([math.sin(SLOPE), math.cos(SLOPE), 0.0]), np.array([0.0, 0.0, 1.0])], 1)

#: Each finger: how far from the wrist, how far towards the thumb, how long, and how thick.
FINGERS = {
    "index": (0.086, 0.0295, 0.07, 0.0098),
    "middle": (0.089, 0.0098, 0.078, 0.01),
    "ring": (0.086, -0.0098, 0.072, 0.0096),
    "little": (0.08, -0.028, 0.057, 0.0088),
}


def finger_joints(name):
    out, side, long, thick = FINGERS[name]
    base = np.array([out, 0.001, side])
    fan = side * 0.9
    first, second = math.radians(-9), math.radians(-24)
    middle = base + np.array([math.cos(first), math.sin(first), fan]) * long * 0.52
    end = middle + np.array([math.cos(second), math.sin(second), fan * 0.6]) * long * 0.48
    return [WRIST + HAND @ place for place in (base, middle, end)]


def thumb_joints():
    return [WRIST + HAND @ np.array(place) for place in ((0.02, -0.004, 0.026), (0.049, -0.011, 0.053), (0.082, -0.017, 0.064))]


def skeleton():
    """Every bone as name, parent, start and end."""
    bones = [
        ("hips", None, (0, 0.905, 0), (0, 1.0, -0.004)),
        ("spine", "hips", (0, 1.0, -0.004), (0, 1.12, -0.01)),
        ("chest", "spine", (0, 1.12, -0.01), (0, 1.335, -0.018)),
        ("neck", "chest", (0, 1.335, -0.018), (0, 1.425, -0.004)),
        ("head", "neck", (0, 1.425, -0.004), (0, 1.7, 0.0)),
    ]
    for side, sign in (("L", 1), ("R", -1)):
        flip = np.array([sign, 1, 1])
        middle = (SHOULDER + ELBOW) / 2
        low = (ELBOW + WRIST) / 2
        bones += [
            (f"collar{side}", "chest", np.array([0.03, 1.29, -0.006]) * flip, SHOULDER * flip),
            (f"arm{side}", f"collar{side}", SHOULDER * flip, middle * flip),
            (f"armTwist{side}", f"arm{side}", middle * flip, ELBOW * flip),
            (f"fore{side}", f"arm{side}", ELBOW * flip, low * flip),
            (f"foreTwist{side}", f"fore{side}", low * flip, WRIST * flip),
            (f"hand{side}", f"fore{side}", WRIST * flip, (WRIST + HAND @ np.array([0.085, 0, 0])) * flip),
        ]
        for name in FINGERS:
            a, b, c = finger_joints(name)
            bones += [(f"{name}1{side}", f"hand{side}", a * flip, b * flip), (f"{name}2{side}", f"{name}1{side}", b * flip, c * flip)]
        a, b, c = thumb_joints()
        bones += [(f"thumb1{side}", f"hand{side}", a * flip, b * flip), (f"thumb2{side}", f"thumb1{side}", b * flip, c * flip)]
        bones += [
            (f"thigh{side}", "hips", HIP * flip, KNEE * flip),
            (f"shin{side}", f"thigh{side}", KNEE * flip, ANKLE * flip),
            (f"foot{side}", f"shin{side}", ANKLE * flip, TOE * flip),
            (f"toe{side}", f"foot{side}", TOE * flip, TIP * flip),
        ]
    return [(name, parent, [float(n) for n in a], [float(n) for n in b]) for name, parent, a, b in bones]


# ---------------------------------------------------------------- skin


def sided(p):
    """The points folded over to the left side, for shapes that both sides share."""
    return np.abs(p[0]), p[1], p[2]


def head(p, look):
    q = sided(p)
    wide = look.get("jaw", 1.0)
    skull = ball(p, (0, 1.572, -0.008), (0.0965, 0.112, 0.117))
    face = ball(p, (0, 1.508, 0.03), (0.0805 * wide, 0.096, 0.083))
    d = melt(skull, face, 0.06)
    d = melt(d, bone(p, (-0.014, 1.43, 0.0685), (0.014, 1.43, 0.0685), 0.0265), 0.05)
    d = melt(d, ball(q, (0.043, 1.481, 0.068), (0.033, 0.031, 0.031)), 0.045)
    # The jaw runs back to the ear.
    d = melt(d, bone(q, (0.024, 1.4325, 0.055), (0.0725 * wide, 1.474, -0.002), 0.021, 0.0195), 0.048)
    d = melt(d, bone(p, (0, 1.28, -0.024), (0, 1.45, -0.008), 0.0555, 0.0485), 0.03)
    # Hollows for the eyes, then the brow over them.
    d = carve(d, ball(q, (0.0365, 1.532, 0.131), (0.025, 0.018, 0.022)), 0.03)
    d = melt(d, bone(q, (0.014, 1.5595, 0.101), (0.052, 1.561, 0.085), 0.011, 0.009), 0.022)
    # The nose.
    nose = bone(p, (0, 1.55, 0.1005), (0, 1.502, 0.1225), 0.0078, 0.0115)
    nose = melt(nose, ball(p, (0, 1.4985, 0.1225), (0.0125, 0.011, 0.0115)), 0.01)
    nose = melt(nose, ball(q, (0.0115, 1.4945, 0.1135), (0.0085, 0.0085, 0.0105)), 0.01)
    d = melt(d, nose, 0.019)
    # Lips are only hinted at, as the mouth is drawn on.
    d = melt(d, ball(p, (0, 1.4575, 0.1015), (0.024, 0.011, 0.0095)), 0.022)
    # Ears.
    tilt = math.radians(20)
    turn = np.array([[math.cos(tilt), 0, math.sin(tilt)], [0, 1, 0], [-math.sin(tilt), 0, math.cos(tilt)]])
    e = turned(q, (0.1005, 1.517, -0.008), turn)
    ear = ball(e, (0.002, 0, 0), (0.0105, 0.033, 0.0205))
    ear = carve(ear, ball(e, (0.0115, 0.002, 0.003), (0.0075, 0.021, 0.0105)), 0.008)
    return melt(d, ear, 0.012)


def hand(p):
    """The left hand."""
    h = turned(p, WRIST, HAND)
    palm = brick((h[0] - 0.05, h[1], h[2] - 0.001 + (h[0] - 0.05) * 0.05), (0.043, 0.0135, 0.0385), 0.013)
    palm = melt(palm, ball(h, (0.036, -0.0065, 0.024), (0.029, 0.0125, 0.0165)), 0.014)
    palm = melt(palm, bone(p, WRIST - np.array([ARM[0], ARM[1], 0.07]) * 0.05, WRIST + HAND @ np.array([0.02, 0, 0]), 0.0262, 0.0238), 0.03)
    d = palm
    for name, (_, _, _, thick) in FINGERS.items():
        a, b, c = finger_joints(name)
        d = melt(d, rope(p, [a - (b - a) * 0.25, b, c], [thick * 1.05, thick, thick * 0.84]), 0.0075)
    a, b, c = thumb_joints()
    return melt(d, rope(p, [a, b, c], [0.0145, 0.0122, 0.0098]), 0.012)


# ---------------------------------------------------------------- cloth


def folds(along, around, beat, size, seed):
    """Soft creases across a sleeve or a leg: ridges that wander as they go around."""
    wave = along * beat + 1.35 * np.sin(around + seed) + 0.7 * np.sin(2 * around + seed * 1.7)
    ridge = 1 - np.abs(np.sin(wave)) ** 0.8
    return ridge * size * (0.6 + 0.4 * np.sin(around * 1.0 + seed * 2.3 + along * beat * 0.31))


def limb(p, a, b):
    """How far along a limb the points are, from 0 to 1, and the angle around it."""
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    along = b - a
    long = float(np.linalg.norm(along))
    axis = along / long
    side = np.cross(axis, (0.0, 0.0, 1.0))
    side /= np.linalg.norm(side)
    other = np.cross(axis, side)
    x, y, z = (p[i] - a[i] for i in range(3))
    t = (x * axis[0] + y * axis[1] + z * axis[2]) / long
    return t, np.arctan2(x * other[0] + y * other[1] + z * other[2], x * side[0] + y * side[1] + z * side[2])


def sleeve(p, radii, cuff, crease, seed):
    """The left sleeve down to the wrist. `radii` are those at the shoulder, the elbow and the wrist."""
    d = bone(p, SHOULDER - np.array([0.03, -0.004, 0]), SHOULDER + ARM * 0.03, radii[0], radii[0] * 0.985)
    d = melt(d, bone(p, SHOULDER, ELBOW, radii[0], radii[1]), 0.03)
    end = WRIST - np.array([ARM[0], ARM[1], 0.07]) * 0.012
    d = melt(d, bone(p, ELBOW, end, radii[1], radii[2]), 0.03)
    t, around = limb(p, SHOULDER, ELBOW)
    s, turn = limb(p, ELBOW, end)
    near = np.exp(-(((t - 0.98) / 0.3) ** 2)) * step(0.1, 0.5, t) * (t < 1.4)
    low = np.exp(-(((s - 0.78) / 0.2) ** 2)) * (s > 0) * (s < 1.1)
    d = d - folds(t * 0.255, around, 105, crease, seed) * near
    d = d - folds(s * 0.236, turn, 135, crease * 0.95, seed + 1) * low
    if cuff:
        # A ribbed band, drawn in at the wrist.
        band = step(0.80, 0.84, s)
        d = d + band * (0.0045 + 0.0011 * np.cos(turn * 26))
    # The sleeve ends in a flat cut, a little hollow.
    d = both(d, (s - 1.0) * 0.236, 0.006)
    x, y, z = (p[i] - end[i] for i in range(3))
    return d


TORSO = [
    # height, half width, half depth, middle of the depth
    [0.80, 0.171, 0.121, 0.0],
    [0.88, 0.170, 0.120, 0.002],
    [0.96, 0.161, 0.112, 0.004],
    [1.06, 0.164, 0.112, 0.004],
    [1.16, 0.175, 0.117, 0.0],
    [1.23, 0.173, 0.109, -0.006],
    [1.285, 0.138, 0.09, -0.013],
    [1.325, 0.086, 0.07, -0.016],
    [1.36, 0.066, 0.064, -0.014],
]


def torso(p, out=0.0, low=0.80, high=1.345, power=2.35):
    table = [[y, w + out, d + out, z] for y, w, d, z in TORSO]
    field = tube(p[1], p[0], p[2], table, power)
    # The slope from the neck to the shoulder.
    q = sided(p)
    field = melt(field, bone(q, (0.03, 1.316 + out * 0.4, -0.016), (0.142, 1.272 + out * 0.4, -0.012), 0.042 + out, 0.054 + out), 0.05)
    return np.maximum(np.maximum(field, low - p[1]), p[1] - high)


def turtle(p, low, high, inner, thick, lean=0.35):
    """A band that stands around the neck."""
    y = p[1] - 1.335 - (p[2] + 0.014) * -lean
    ring = np.sqrt((p[0] / 1.02) ** 2 + (p[2] + 0.012) ** 2)
    return both(np.abs(ring - inner) - thick, np.maximum(low - y, y - high), 0.006)


def leg_middle(y):
    return 0.1015 + (y - 0.055) / 0.83 * (0.087 - 0.1015)


def trousers(p, out, hem, crease, seed, straight=1.0):
    """Both legs and the hips. The hem breaks over the shoe."""
    q = sided(p)
    table = np.array(
        [
            [0.045, 0.063 * straight, 0.074 * straight, -0.004],
            [0.12, 0.060 * straight, 0.069 * straight, -0.010],
            [0.28, 0.061 * straight, 0.068 * straight, -0.010],
            [0.42, 0.064, 0.069, -0.002],
            [0.50, 0.067, 0.072, 0.006],
            [0.62, 0.074, 0.080, 0.006],
            [0.76, 0.082, 0.094, 0.002],
            [0.86, 0.075, 0.101, 0.0],
        ]
    )
    table[:, 1:3] += out
    across = q[0] - leg_middle(p[1])
    leg = tube(p[1], across, p[2], table, 2.25)
    around = np.arctan2(p[2], across)
    # Legs differ, so the creases do too.
    which = np.where(p[0] > 0, 0.0, 1.9)
    low = np.exp(-(((p[1] - 0.115) / 0.075) ** 2))
    knee = np.exp(-(((p[1] - 0.47) / 0.085) ** 2)) * 0.6
    leg = leg - folds(p[1], around + which, 88, crease, seed) * low - folds(p[1], around + which, 70, crease, seed + 2) * knee
    hips = tube(p[1], p[0], p[2], [[0.80, 0.150 + out, 0.104 + out, -0.002], [0.88, 0.149 + out, 0.104 + out, 0.0], [0.945, 0.140 + out, 0.096 + out, 0.003], [0.97, 0.134 + out, 0.092 + out, 0.004]], 2.4)
    d = melt(leg, hips, 0.045)
    # Creases that fan out from between the legs.
    fan = np.exp(-(((p[1] - 0.83) / 0.05) ** 2)) * np.exp(-((q[0] / 0.09) ** 2)) * step(0.02, 0.07, p[2])
    d = d - 0.0028 * (1 - np.abs(np.sin((p[1] - 0.84) * 130 + q[0] * 45))) * fan
    d = np.maximum(d, hem - p[1] + 0.012 * step(0.0, 0.07, p[2]) * -1 + 0.006)
    return np.maximum(d, p[1] - 0.965)


def shoe(p, part):
    """The left shoe: its sole, or what is above it."""
    turn = math.radians(5)
    x0, z0 = 0.1045, 0.03
    x = (p[0] - x0) * math.cos(turn) - (p[2] - z0) * math.sin(turn)
    z = (p[0] - x0) * math.sin(turn) + (p[2] - z0) * math.cos(turn)
    y = p[1]
    # Half the width along the length, from the heel at -0.115 to the toe at 0.165.
    from scipy.interpolate import PchipInterpolator

    width = PchipInterpolator([-0.118, -0.108, -0.085, -0.04, 0.02, 0.07, 0.115, 0.148, 0.163], [0.004, 0.021, 0.0335, 0.0365, 0.0405, 0.0485, 0.0455, 0.028, 0.004])
    w = width(np.clip(z, -0.118, 0.163)).astype(np.float32)
    bend = 0.007 * np.sin(np.clip((z + 0.02) / 0.18, 0, 1) * math.pi)
    plan = np.maximum(np.abs(x - bend) - w, np.maximum(-0.118 - z, z - 0.163))
    # Softer than the exact distance, which keeps the outline round.
    plan = np.where(plan > 0, plan, plan * 0.8)
    toe = step(0.1, 0.165, z) * 0.009
    if part == "sole":
        return both(plan - 0.0035, np.maximum(toe - 0.0005 - y, y - 0.0275 - toe * 0.6), 0.008)
    q = (x - bend * 0.6, y, z)
    toe_box = ball(q, (0, 0.028, 0.092), (0.0465, 0.0385, 0.071))
    instep = bone(q, (0, 0.05, 0.062), (0, 0.092, 0.0), 0.0335, 0.0385)
    heel = ball(q, (0, 0.05, -0.066), (0.037, 0.062, 0.047))
    d = melt(melt(toe_box, instep, 0.045), heel, 0.055)
    d = melt(d, bone(q, (0, 0.075, -0.04), (0, 0.105, -0.034), 0.041, 0.0425), 0.03)
    d = both(d, plan + 0.0005, 0.012)
    return np.maximum(np.maximum(d, 0.012 - y), y - 0.118)


def laces(p):
    """Four bars across the instep of the left shoe."""
    turn = math.radians(5)
    x = (p[0] - 0.1045) * math.cos(turn) - (p[2] - 0.03) * math.sin(turn)
    z = (p[0] - 0.1045) * math.sin(turn) + (p[2] - 0.03) * math.cos(turn)
    q = (x, p[1], z)
    d = None
    for i in range(4):
        t = i / 3
        y0, z0 = 0.0785 + t * 0.029, 0.0905 - t * 0.047
        half = 0.0195 - t * 0.001
        bar = rope(q, [(-half, y0 - 0.0135, z0 - 0.004), (-half * 0.5, y0 - 0.0022, z0), (half * 0.5, y0 - 0.0022, z0), (half, y0 - 0.0135, z0 - 0.004)], [0.0036] * 4)
        d = bar if d is None else np.minimum(d, bar)
    return d


# ---------------------------------------------------------------- hair


def scalp(direction, out=0.0):
    """The place on the head in a direction from its middle."""
    middle = np.array([0, 1.572, -0.008])
    d = np.asarray(direction, float)
    d = d / np.linalg.norm(d)
    radii = np.array([0.0965, 0.112, 0.117]) + out
    return middle + d / np.sqrt(((d / radii) ** 2).sum())


def lock(start, flow, long, lift, wave, turns, phase, width, steps=9):
    """A lock of hair that leaves the head at `start`, rises, and comes down along `flow`."""
    middle = np.array([0, 1.572, -0.008])
    places, radii = [], []
    here = np.asarray(start, float)
    way = np.asarray(flow, float)
    way = way / np.linalg.norm(way)
    base = np.linalg.norm((here - middle) / np.array([0.0965, 0.112, 0.117]))
    for i in range(steps + 1):
        t = i / steps
        up = (here - middle) / np.array([0.0965, 0.112, 0.117]) ** 2
        up /= np.linalg.norm(up)
        side = np.cross(up, way)
        side /= np.linalg.norm(side) + 1e-9
        height = lift * math.sin(math.pi * min(1, t * 0.95 + 0.08)) ** 0.8
        swing = wave * math.sin(turns * math.tau * t + phase) * (0.35 + 0.65 * t)
        places.append(here + up * (0.006 + height) + side * swing)
        radii.append(width * (0.72 + 0.5 * math.sin(math.pi * min(1, t * 0.8 + 0.2))) * (1 - 0.82 * t**2.2))
        # The next place, kept on the head.
        way = way - up * (way @ up)
        way /= np.linalg.norm(way) + 1e-9
        ahead = here + way * long / steps
        reach = np.linalg.norm((ahead - middle) / np.array([0.0965, 0.112, 0.117]))
        here = middle + (ahead - middle) * (base / reach)
    return places, radii


def host_hair():
    """Full, wavy hair that falls forward on top, and is short at the sides. As a list of locks."""
    chance = np.random.default_rng(23)
    locks = []
    # The top, in rows from the crown to the forehead.
    rows = ((-66, 6), (-46, 8), (-26, 9), (-6, 10), (14, 10), (32, 9), (45, 9))
    for row, (tilt, count) in enumerate(rows):
        for i in range(count):
            across = (i / (count - 1) - 0.5) * 2
            edge = abs(across) ** 3
            swing = across * math.radians(54 - row * 1.0) + chance.uniform(-0.05, 0.05)
            pitch = math.radians(tilt) + chance.uniform(-0.05, 0.05)
            direction = np.array([math.sin(swing), math.cos(swing) * math.cos(pitch), math.cos(swing) * math.sin(pitch)])
            start = scalp(direction, 0.001)
            # Forward, and away from a parting on one side.
            part = across + 0.32
            flow = np.array([part * 0.62 + chance.uniform(-0.16, 0.16), -0.1, 1.0])
            if row == 0:
                flow = np.array([across * 0.5, -0.55, -0.7])
            long = 0.074 + chance.uniform(-0.008, 0.014) - 0.026 * edge
            if row >= 5:
                long = 0.066 + 0.016 * math.sin((across + 0.9) * 2.6) + chance.uniform(-0.005, 0.005) - 0.02 * edge
            lift = (0.02 + 0.010 * (row in (3, 4, 5, 6)) + chance.uniform(-0.003, 0.005)) * (1 - 0.62 * edge)
            width = (0.0152 + chance.uniform(-0.0015, 0.0022)) * (1 - 0.2 * edge)
            locks.append(lock(start, flow, long, lift, 0.007 + chance.uniform(0, 0.0035), 0.8 + chance.uniform(0, 0.4), chance.uniform(0, math.tau), width))
    return locks


def host_hair_field(p, locks):
    d = None
    for places, radii in locks:
        low = np.min(places, 0) - 0.045
        high = np.max(places, 0) + 0.045
        piece = rope(p, places, radii)
        d = piece if d is None else melt(d, piece, 0.0075)
    # Short hair at the sides and the back, which thins out towards its edge.
    grain = 0.0011 * np.sin(p[1] * 430 + np.sin(p[2] * 130) * 1.6 + np.sin(p[0] * 80))
    edge = hairline(p)
    thin = step(-0.016, 0.0, edge) * 0.0095
    cap = ball(p, (0, 1.572, -0.0125), (0.1025, 0.118, 0.1225)) + grain + thin
    cap = np.maximum(cap, edge - 0.004)
    return melt(d, cap, 0.01)


def hairline(p):
    """Negative where hair grows: above the forehead, around the ears, and down to the nape."""
    x, y, z = np.abs(p[0]), p[1], p[2]
    front = 1.606 - 0.016 * step(0.03, 0.075, x) - y
    # In front of the ear the hair comes down in a sideburn, behind it down to the nape.
    burn = np.maximum(1.52 - y, z - 0.062 + (1.612 - y) * 0.42)
    back = np.maximum(1.448 - y, z + 0.026)
    ear = 0.029 - np.sqrt((y - 1.518) ** 2 + ((z + 0.006) * 1.15) ** 2)
    low = np.minimum(np.maximum(burn, -(z + 0.026)), back)
    low = np.maximum(low, ear)
    return np.minimum(front, low)


def guest_hair_field(p):
    """Hair drawn back into a round bun on top."""
    knot = np.array([0, 1.7, -0.045])
    x, y, z = (p[i] - knot[i] for i in range(3))
    # Strands run from the hairline to the knot, so the ridges depend on the angle around it.
    axis = np.array([0, 0.83, -0.56])
    side = np.array([1.0, 0, 0])
    other = np.cross(axis, side)
    around = np.arctan2(x * other[0] + y * other[1] + z * other[2], x)
    cap = ball(p, (0, 1.573, -0.011), (0.1035, 0.119, 0.1235))
    cap = cap - 0.0019 * np.abs(np.sin(around * 15 + 0.6 * np.sin(around * 3))) ** 1.4
    x2, y2, z2 = np.abs(p[0]), p[1], p[2]
    front = 1.612 - 0.03 * step(0.02, 0.085, x2) - y2
    burn = np.maximum(1.535 - y2, z2 - 0.03)
    back = np.maximum(1.45 - y2 + step(0.02, 0.07, x2) * 0.03, z2 + 0.03)
    ear = 0.03 - np.sqrt((y2 - 1.518) ** 2 + ((z2 + 0.004) * 1.1) ** 2)
    low = np.maximum(np.minimum(np.maximum(burn, -(z2 + 0.03)), back), ear)
    edge = np.minimum(front, low)
    cap = np.maximum(cap + step(-0.014, 0.0, edge) * 0.009, edge - 0.004)
    # The bun: a ball of coils.
    centre = knot + axis * 0.03
    b = [p[i] - centre[i] for i in range(3)]
    up = b[0] * axis[0] + b[1] * axis[1] + b[2] * axis[2]
    turn = np.arctan2(b[0] * other[0] + b[1] * other[1] + b[2] * other[2], b[0])
    bun = ball(p, centre, (0.0465, 0.0415, 0.0455))
    bun = bun - 0.0042 * np.abs(np.sin(up * 105 + turn * 1.0 + 0.5)) ** 1.2
    tie = np.sqrt((np.sqrt(np.maximum(b[0] ** 2 + b[1] ** 2 + b[2] ** 2 - up**2, 0)) - 0.0255) ** 2 + (up + 0.0335) ** 2) - 0.0075
    return melt(cap, bun, 0.01), tie


# ---------------------------------------------------------------- the host's clothes


def sweater(p):
    """A knitted sweater with a quarter zip, open at the neck."""
    d = torso(p, 0.0135, low=0.832, high=1.34)
    d = melt(d, sleeve(sided(p), (0.0655, 0.0565, 0.0445), True, 0.0066, 0.6), 0.045)
    around = np.arctan2(p[2], p[0])
    # It gathers over a ribbed band at the hip.
    band = 1 - step(0.878, 0.89, p[1])
    d = d + band * (0.0048 + 0.0011 * np.cos(around * 58))
    loose = np.exp(-(((p[1] - 0.925) / 0.04) ** 2))
    d = d - 0.006 * loose - folds(p[1], around * 1.0, 62, 0.0036, 1.1) * np.exp(-(((p[1] - 0.95) / 0.075) ** 2)) * step(0.8, 0.87, p[1])
    # The opening at the neck, down to the zip.
    opening = np.maximum(np.abs(p[0]) - (p[1] - 1.212) * 0.47, 1.0 * (0.03 - p[2]))
    d = np.maximum(d, -np.maximum(opening, 1.2 - p[1]))
    return np.maximum(d, 0.832 - p[1])


def collar(p):
    """Its collar stands up around the neck, leans out, and is open in front."""
    x, z = p[0], p[2] + 0.014
    around = np.abs(np.arctan2(x, z)) / math.pi  # 0 in front, 1 behind
    ring = np.sqrt(x**2 + z**2)
    front = 1 - step(0.12, 0.66, around)
    foot = 1.31 - 0.052 * front**1.3
    high = 0.064 + 0.004 * front
    t = np.clip((p[1] - foot) / high, -0.3, 1.1)
    out = 0.0745 + 0.012 * t + 0.016 * front**1.2 + 0.010 * t * front
    d = both(np.abs(ring - out) - 0.0062, np.maximum(foot - 0.02 - p[1], p[1] - foot - high), 0.01)
    # The two sides part from the zip upwards.
    gap = np.abs(x) - np.clip((p[1] - 1.212) * 0.47, 0.0, 1) - 0.002
    gap = np.maximum(gap, 0.02 - p[2])
    return carve(d, gap, 0.006)


def crewneck(p, high=1.35, rib=True):
    """The plain top under it."""
    d = torso(p, 0.0045, low=1.1, high=high)
    if rib:
        y = p[1] - 1.349 - (p[2] + 0.014) * 0.3
        ring = np.sqrt(p[0] ** 2 + (p[2] + 0.012) ** 2)
        around = np.arctan2(p[2], p[0])
        band = np.sqrt((ring - 0.0625) ** 2 + (np.maximum(np.abs(y) - 0.009, 0)) ** 2) - 0.0078
        d = melt(d, band, 0.012)
    return np.maximum(d, 0.0 - p[2])


# ---------------------------------------------------------------- the guest's clothes


def jacket_shell(p):
    """The jacket's body and sleeves, before its details."""
    x, y, z = p
    table = [[0.775, 0.190, 0.136, 0.002], [0.86, 0.187, 0.134, 0.002], [0.96, 0.178, 0.127, 0.003], [1.06, 0.177, 0.124, 0.003], [1.16, 0.186, 0.127, 0.0], [1.23, 0.183, 0.119, -0.006], [1.285, 0.148, 0.1, -0.013], [1.325, 0.095, 0.08, -0.016], [1.36, 0.075, 0.072, -0.014]]
    d = tube(y, x, z, table, 2.4)
    q = sided(p)
    d = melt(d, bone(q, (0.03, 1.32, -0.016), (0.142, 1.28, -0.012), 0.05, 0.063), 0.05)
    d = np.maximum(d, y - 1.35)
    d = melt(d, sleeve(q, (0.069, 0.06, 0.0495), False, 0.0064, 2.2), 0.045)
    return d


def jacket(p):
    """A work jacket worn open over a T-shirt, with two pockets."""
    x, y, z = p
    q = sided(p)
    d = jacket_shell(p)
    around = np.arctan2(z, x)
    d = d - folds(y, around, 40, 0.0046, 0.3) * np.exp(-(((y - 0.93) / 0.11) ** 2))
    # Pockets on the front.
    pocket = np.maximum(np.maximum(np.abs(q[0] - 0.098) - 0.05, np.abs(y - 0.88) - 0.056), 0.05 - z)
    lip = np.maximum(np.maximum(np.abs(q[0] - 0.098) - 0.051, np.abs(y - 0.93) - 0.0085), 0.05 - z)
    d = d - 0.0042 * (1 - step(-0.003, 0.0015, pocket)) - 0.0026 * (1 - step(-0.002, 0.001, lip))
    # A turned hem, at the bottom and along the opening.
    hem = step(0.798, 0.8, y)
    d = d - 0.0022 * (1 - hem)
    # Open in front, wider at the hem and at the neck.
    half = 0.022 + 0.03 * step(1.02, 0.78, y) + 0.05 * step(1.16, 1.34, y)
    slit = np.maximum(np.abs(x) - half, 0.02 - z)
    placket = np.maximum(np.abs(np.abs(x) - half - 0.011) - 0.0105, 0.03 - z)
    d = d - 0.0022 * (1 - step(-0.002, 0.001, placket))
    d = carve(d, slit, 0.007)
    return np.maximum(d, 0.775 - y)


def lapels(p):
    """The jacket's collar. It lies on the jacket, from the back of the neck to two points in front."""
    from shapely import contains_xy
    from shapely.geometry import Polygon
    from scipy.ndimage import distance_transform_edt

    under = jacket_shell(p)
    # Seen from the front: one leaf of it, worked out on a fine sheet and looked up from there.
    leaf = Polygon([(0.034, 1.36), (0.0405, 1.31), (0.046, 1.262), (0.0905, 1.2285), (0.128, 1.275), (0.118, 1.36)]).buffer(-0.004).buffer(0.004)
    fine = 0.001
    xs, ys = np.meshgrid(np.arange(-0.02, 0.2, fine), np.arange(1.16, 1.42, fine), indexing="ij")
    inside = contains_xy(leaf, xs, ys)
    sheet = (distance_transform_edt(~inside) - distance_transform_edt(inside)) * fine
    from scipy.ndimage import map_coordinates

    front = map_coordinates(sheet, [((np.abs(p[0]) + 0.02) / fine).ravel(), ((p[1] - 1.16) / fine).ravel()], order=1, mode="nearest").reshape(p[0].shape)
    # Behind the neck: a band on the shoulders.
    ring = np.sqrt(p[0] ** 2 + (p[2] + 0.014) ** 2)
    back = np.maximum(ring - 0.128, 1.27 - p[1])
    blend = step(-0.015, 0.03, p[2])
    region = front * blend + back * (1 - blend)
    lying = both(np.abs(under - 0.0062) - 0.0042, region, 0.006)
    # It rises to a fold around the neck.
    around = np.abs(np.arctan2(p[0], p[2] + 0.014)) / math.pi
    fold = 1.343 - 0.012 * (1 - step(0.2, 0.6, around))
    rim = np.sqrt((ring - 0.0885) ** 2 + (p[1] - fold) ** 2) - 0.0105
    rim = np.maximum(rim, -np.maximum(np.abs(p[0]) - 0.04, 0.0 - p[2]))
    d = melt(lying, rim, 0.02)
    return np.maximum(d, -np.maximum(np.abs(p[0]) - 0.034, 0.0 - p[2]))


def tee(p):
    d = torso(p, 0.0045, low=0.84, high=1.335)
    y = p[1] - 1.331 - (p[2] + 0.014) * -0.22
    ring = np.sqrt(p[0] ** 2 + (p[2] + 0.014) ** 2)
    band = np.sqrt((ring - 0.0645) ** 2 + (np.maximum(np.abs(y) - 0.007, 0)) ** 2) - 0.0062
    d = melt(d, band, 0.01)
    around = np.arctan2(p[2], p[0])
    d = d - folds(p[1], around, 50, 0.002, 4.0) * np.exp(-(((p[1] - 0.93) / 0.08) ** 2))
    return np.maximum(d, -p[2] - 0.02)


# ---------------------------------------------------------------- faces: eyes, brows and a mouth that move


def in_front(field, x, y, low=0.02, high=0.18):
    """How far forward the face reaches at a place seen from the front."""
    z = np.linspace(high, low, 900, dtype=np.float32)
    d = field((np.full_like(z, x), np.full_like(z, y), z))
    hit = np.argmax(d < 0)
    return float(z[hit])


def ribbon(places, radii, flat=0.5, around=10):
    """A thin bar for a brow or a lip: a tube, flattened from front to back."""
    places, radii = np.asarray(places, float), np.asarray(radii, float)
    rings, normals = [], []
    for i in range(len(places)):
        way = places[min(i + 1, len(places) - 1)] - places[max(i - 1, 0)]
        way /= np.linalg.norm(way)
        side = np.cross(np.array([0, 0, 1.0]), way)
        side /= np.linalg.norm(side)
        front = np.cross(way, side)
        for k in range(around):
            a = k / around * math.tau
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


EYE = {"x": 0.0372, "y": 1.531, "wide": 0.0112, "high": 0.0158, "deep": 0.0062}


def eyes(field, big=1.0):
    """Two dark, glossy ovals that sit in the face."""
    parts = []
    for sign in (1, -1):
        x, y = EYE["x"] * sign, EYE["y"]
        z = in_front(field, x, y)
        rows, columns = 12, 24
        places, normals, faces = [], [], []
        # The face curves away to the side, so the eye turns with it.
        yaw = 0.34 * sign
        for i in range(rows + 1):
            a = i / rows * math.pi * 0.62
            for k in range(columns):
                b = k / columns * math.tau
                n = np.array([math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)])
                q = n * np.array([EYE["wide"], EYE["high"], EYE["deep"]]) * np.array([big, big, 1.0])
                m = n / np.array([EYE["wide"], EYE["high"], EYE["deep"]])
                m /= np.linalg.norm(m)
                turn = np.array([[math.cos(yaw), 0, math.sin(yaw)], [0, 1, 0], [-math.sin(yaw), 0, math.cos(yaw)]])
                places.append(turn @ q + np.array([x, y, z - 0.0026]))
                normals.append(turn @ m)
        for i in range(rows):
            for k in range(columns):
                j = (k + 1) % columns
                a, b, c, d = i * columns + k, i * columns + j, (i + 1) * columns + j, (i + 1) * columns + k
                faces += [(a, d, c), (a, c, b)] if i else [(a, d, c)]
        mesh = Mesh(np.array(places, np.float32), np.array(faces, np.int32), np.array(normals, np.float32))
        # Shut, an eye is a line that curves down a little.
        shut = np.zeros_like(mesh.places)
        shut[:, 1] = (y - mesh.places[:, 1]) * 0.9 - 0.0035 + ((mesh.places[:, 0] - x) / EYE["wide"]) ** 2 * 0.0028
        mesh.values["shut"] = shut
        parts.append(mesh)
    return parts


def brows(field, thick=0.0038, arch=1.0):
    parts = []
    for sign in (1, -1):
        places, radii = [], []
        for i in range(13):
            t = i / 12
            x = 0.0165 + t * 0.043
            y = 1.5625 + 0.0068 * arch * math.sin(t**0.8 * math.pi * 0.86) - 0.0035 * t**2
            places.append([x * sign, y, in_front(field, x * sign, y) + 0.0004])
            radii.append(thick * (0.62 + 0.55 * math.sin(math.pi * min(1, t * 0.75 + 0.2))) * (1 - 0.62 * t**3))
        parts.append(ribbon(places, radii, 0.55))
    return parts


def mouth(field):
    """A closed smile. Its values say how far each point goes when it smiles more, and when it opens."""
    places, radii = [], []
    count = 25
    thick = 0.0023
    for i in range(count):
        t = i / (count - 1) * 2 - 1
        x = t * 0.0225
        y = 1.4553 + 0.0052 * abs(t) ** 2.0
        places.append([x, y, in_front(field, x, y) + 0.0004])
        radii.append(thick * (1 - 0.5 * abs(t) ** 3))
    mesh = ribbon(places, radii, 0.6, around=12)
    t = mesh.places[:, 0] / 0.0225
    line = 1.4553 + 0.0052 * np.abs(t) ** 2.0
    below = np.clip((line - mesh.places[:, 1]) / thick, -1, 1)

    def along_the_face(move):
        """Keeps every point as far in front of the skin as it was, wherever it goes."""
        for i, (x, y, z) in enumerate(mesh.places):
            move[i, 2] = in_front(field, x + move[i, 0], y + move[i, 1]) - in_front(field, x, y)
        return move

    smile = np.zeros_like(mesh.places)
    smile[:, 0] = t * 0.0072
    smile[:, 1] = np.abs(t) ** 1.8 * 0.0078 - 0.0012
    wide = np.zeros_like(mesh.places)
    wide[:, 1] = -np.where(below > 0, below, below * 0.3) * 0.0125 * np.maximum(0, 1 - np.abs(t) ** 2.4)
    mesh.values["smile"], mesh.values["open"] = along_the_face(smile), along_the_face(wide)
    return mesh


def glasses(field):
    """Round, thin-rimmed glasses."""
    parts = []
    z = 0.1165
    for sign in (1, -1):
        ring = []
        for i in range(41):
            a = i / 40 * math.tau
            x = sign * 0.0385 + math.cos(a) * 0.0265
            y = 1.529 + math.sin(a) * 0.0245
            ring.append([x, y, z - 0.55 * max(0, abs(x) - 0.03) ** 1.15])
        parts.append(ribbon(ring, [0.00165] * 41, 1.0, around=8))
        x = sign * 0.065
        parts.append(ribbon([[x, 1.535, z - 0.0125], [sign * 0.0785, 1.5355, z - 0.024], [sign * 0.0905, 1.532, z - 0.06], [sign * 0.1, 1.528, -0.004], [sign * 0.1015, 1.514, -0.03]], [0.0016] * 5, 1.0, around=8))
    parts.append(ribbon([[-0.0125, 1.533, z + 0.0005], [-0.005, 1.5375, z + 0.006], [0.005, 1.5375, z + 0.006], [0.0125, 1.533, z + 0.0005]], [0.0016] * 4, 1.0, around=8))
    return parts


# ---------------------------------------------------------------- the two of them

PALETTE = {
    "host": {"skin": "#d49a74", "hair": "#1f1411", "knit": "#3b2620", "under": "#d8c3a0", "cloth": "#f1e8d8", "leather": "#5a2f22", "sole": "#f4ead8", "lace": "#e8dcc6", "zip": "#c9c6c2", "brow": "#1d1210", "eye": "#1b0f0e", "mouth": "#7d2f2c"},
    "guest": {"skin": "#9c613f", "hair": "#241512", "jacket": "#2b4fb8", "under": "#fbf0da", "cloth": "#46263a", "leather": "#fff8ec", "sole": "#f7b027", "lace": "#fff8ec", "tie": "#f7b027", "frame": "#e0b04a", "brow": "#1f1210", "eye": "#180d0c", "mouth": "#5c211f", "button": "#fbf0da"},
}


def host():
    """Each part as its field, the space it needs, the size of a step, the triangles it may have, and its colour."""
    look = {"jaw": 1.02}
    face = lambda p: head(p, look)
    locks = host_hair()
    parts = [
        ("head", face, ((-0.125, 1.3, -0.14), (0.125, 1.7, 0.15)), 0.0028, 3800, "skin"),
        ("hand", hand, ((0.46, 0.76, -0.06), (0.68, 1.0, 0.12)), 0.002, 1500, "skin"),
        ("hair", lambda p: host_hair_field(p, locks), ((-0.165, 1.43, -0.17), (0.165, 1.77, 0.18)), 0.0028, 5200, "hair"),
        ("sweater", sweater, ((-0.56, 0.82, -0.16), (0.56, 1.37, 0.17)), 0.004, 5200, "knit"),
        ("collar", collar, ((-0.16, 1.2, -0.15), (0.16, 1.42, 0.17)), 0.0028, 1700, "knit"),
        ("crewneck", crewneck, ((-0.13, 1.16, -0.02), (0.13, 1.39, 0.14)), 0.0032, 600, "under"),
        ("trousers", lambda p: trousers(p, 0.0, 0.05, 0.0052, 0.4), ((-0.2, 0.03, -0.14), (0.2, 0.98, 0.14)), 0.004, 3600, "cloth"),
    ]
    return look, face, parts


def guest():
    look = {"jaw": 0.955}
    face = lambda p: head(p, look)
    parts = [
        ("head", face, ((-0.125, 1.3, -0.14), (0.125, 1.7, 0.15)), 0.0028, 3800, "skin"),
        ("hand", hand, ((0.46, 0.76, -0.06), (0.68, 1.0, 0.12)), 0.002, 1500, "skin"),
        ("hair", lambda p: guest_hair_field(p)[0], ((-0.125, 1.43, -0.15), (0.125, 1.79, 0.14)), 0.0028, 3200, "hair"),
        ("tie", lambda p: guest_hair_field(p)[1], ((-0.05, 1.66, -0.12), (0.05, 1.77, 0.02)), 0.0024, 260, "tie"),
        ("jacket", jacket, ((-0.56, 0.76, -0.17), (0.56, 1.38, 0.17)), 0.004, 6200, "jacket"),
        ("lapels", lapels, ((-0.18, 1.21, -0.16), (0.18, 1.4, 0.17)), 0.0028, 1500, "jacket"),
        ("tee", tee, ((-0.14, 0.83, -0.04), (0.14, 1.38, 0.15)), 0.0036, 800, "under"),
        ("trousers", lambda p: trousers(p, -0.003, 0.05, 0.0045, 2.7, 0.94), ((-0.2, 0.03, -0.14), (0.2, 0.98, 0.14)), 0.004, 3600, "cloth"),
    ]
    return look, face, parts


SHOES = [
    ("shoe", lambda p: shoe(p, "upper"), ((0.02, 0.0, -0.11), (0.19, 0.14, 0.21)), 0.0028, 900, "leather"),
    ("sole", lambda p: shoe(p, "sole"), ((0.02, -0.01, -0.11), (0.19, 0.06, 0.21)), 0.0028, 560, "sole"),
    ("laces", laces, ((0.05, 0.05, -0.02), (0.16, 0.13, 0.16)), 0.002, 420, "lace"),
]


def sculpt(which):
    """Every mesh of one of the two, as (name, colour, mesh)."""
    look, face, parts = host() if which == "host" else guest()
    out = []
    for name, field, (low, high), fine, target, color in [*parts, *SHOES]:
        space = Space(low, high, fine)
        mesh = surface(space, field(space.points), target)
        out.append((name, color, mesh))
        if name in ("hand", "shoe", "sole", "laces"):
            out.append((f"{name}R", color, mesh.mirrored()))
    seen = [("eye", "eye", m) for m in eyes(face, 1.0 if which == "host" else 1.04)]
    seen += [("brow", "brow", m) for m in brows(face, 0.0043 if which == "host" else 0.0033, 0.85 if which == "host" else 1.15)]
    seen += [("mouth", "mouth", mouth(face))]
    if which == "guest":
        seen += [("glasses", "frame", m) for m in glasses(face)]
        for y in (1.10, 1.02, 0.94, 0.86):
            x = 0.022 + 0.03 * float(step(1.02, 0.78, np.float32(y))) + 0.011
            z = in_front(jacket, x, y, 0.05, 0.2)
            space = Space((x - 0.012, y - 0.012, z - 0.008), (x + 0.012, y + 0.012, z + 0.01), 0.0014)
            q = space.points
            disc = np.maximum(np.sqrt((q[0] - x) ** 2 + (q[1] - y) ** 2) - 0.0068, np.abs(q[2] - z - 0.0008) - 0.0022)
            seen.append(("button", "button", surface(space, disc, 90)))
    else:
        # The zip runs along both edges of the opening, and its tab hangs where they meet.
        for sign in (1, -1):
            line = []
            for i in range(11):
                y = 1.214 + i / 10 * 0.082
                x = sign * ((y - 1.212) * 0.47 + 0.0022)
                line.append([x, y, in_front(sweater, x + sign * 0.004, y, 0.02, 0.2) + 0.0002])
            seen.append(("zip", "zip", ribbon(line, [0.0022] * 11, 0.7, around=8)))
        z = in_front(sweater, 0.004, 1.2, 0.02, 0.2)
        space = Space((-0.012, 1.17, z - 0.006), (0.012, 1.222, z + 0.012), 0.0014)
        q = space.points
        tab = brick((q[0], q[1] - 1.189, q[2] - z - 0.0025), (0.0046, 0.0125, 0.0016), 0.0014)
        tab = np.minimum(tab, brick((q[0], q[1] - 1.209, q[2] - z - 0.0015), (0.0052, 0.0062, 0.0028), 0.002))
        seen.append(("zip", "zip", surface(space, tab, 260)))
    return out + seen
