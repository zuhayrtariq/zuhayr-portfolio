"""The hair of the two people: locks that grow out of the scalp, rise, curl and fall, and which way the hair runs at every point of them."""

import math

import numpy as np
from scipy.spatial import cKDTree

from clay import *

#: The skull that the hair grows on: its middle and its radii.
MIDDLE = np.array([0, 1.572, -0.008])
SKULL = np.array([0.0965, 0.112, 0.117])


def on_scalp(direction, out=0.0):
    """The place on the head in a direction from its middle."""
    d = np.asarray(direction, float)
    d = d / np.linalg.norm(d)
    return MIDDLE + d / np.sqrt(((d / (SKULL + out)) ** 2).sum())


def away(place):
    """The direction straight out of the head at a place."""
    n = (np.asarray(place) - MIDDLE) / SKULL**2
    return n / np.linalg.norm(n)


def kept_out(place, room):
    """A place, moved out of the head if it is inside it."""
    far = np.linalg.norm((place - MIDDLE) / (SKULL + room))
    return place if far >= 1 else MIDDLE + (place - MIDDLE) / far


def grows(place):
    """Whether hair grows at a place on the scalp: above the forehead, in front of the ears, and down to the nape."""
    x, y, z = abs(place[0]), place[1], place[2]
    if z > 0.02:
        if y > 1.609 - 0.03 * (x / 0.08) ** 2.2:
            return True
        return x > 0.072 and z < 0.056 and y > 1.512
    return y > 1.452


#: The host's hair is parted a little to his right of the middle, and falls to both sides from there.
PART = -0.008
#: How long one wave of his hair is.
WAVE = 0.064
#: Where his hair is thickest it has its own middle, a little above and behind the middle of the skull.
MOP = MIDDLE + np.array([0, 0.004, -0.004])


def thickness(ux, uy, uz):
    """How far the host's hair stands off his scalp in a direction from the middle of his head: most on top, least at the back of his neck."""
    return 0.017 + 0.016 * step(0.1, 0.8, uy) + 0.004 * step(0.35, 0.9, np.abs(ux)) * step(-0.45, -0.05, uy) - 0.007 * step(-0.1, -0.6, uy) - 0.003 * step(-0.3, -0.85, uz)


def brow_of_hair(x):
    """The height at which the hair begins above the forehead."""
    return 1.609 - 0.03 * (np.minimum(np.abs(x), 0.1) / 0.08) ** 2.2


def ends(x, z):
    """The height at which the hair ends: over the ear lobes at the sides, lower at the back of the neck, and above the brows in front, where it comes down only beside the eyes."""
    behind = 1.448 + 0.044 * step(-0.075, -0.005, z)
    before = 1.588 - 0.042 * step(0.046, 0.084, np.abs(x))
    return behind + (before - behind) * step(0.03, 0.055, z)


def risen(x, y, z):
    """How much of its thickness the hair has at a place: it rises from nothing at the forehead."""
    return 1 - step(0.02, 0.055, z) * (1 - step(-0.004, 0.03, y - brow_of_hair(x)))


def lies(foot, side, chance):
    """The way the host's hair lies at a place on his scalp: from the parting to the side, then down, and along the ends where it can fall no further."""
    ux, uy, uz = (foot - MIDDLE) / SKULL
    top = float(step(0.3, 0.8, uy))
    front = float(step(-0.2, 0.5, uz))
    fall = float(step(0.0, 0.035, foot[1] - ends(foot[0], foot[2])))
    # Over the forehead it goes to the side as well, like a curtain that is drawn open.
    aside = max(top, 0.74 * float(step(0.0, 0.4, uz) * step(0.1, 0.35, uy)))
    way = np.array([side * 0.95 * aside, -(1 - 0.8 * aside) * fall, top * (0.18 * front - 0.4 * (1 - front)) - 0.2 * (1 - fall)]) + chance
    out = away(foot)
    way -= out * (way @ out)
    return way / (np.linalg.norm(way) + 1e-9), out


def wave(root, long, thick, swing, turns, phase, lift=0.0, hook=0.012, chance=(0, 0, 0), steps=18, deep=0.75):
    """One lock of wavy hair. It leaves the scalp at `root`, comes up to the surface of the hair, and lies the way the hair lies, swinging from side to side `turns` times. Its end stands off by `hook`.

    Comes back as the places along it, how thick it is at each, and the direction across it at each, in which it is widest."""
    foot = on_scalp(np.asarray(root, float) - MIDDLE)
    side = 1.0 if foot[0] > PART else -1.0
    chance = np.asarray(chance, float)
    places, radii = [], []
    for i in range(steps + 1):
        t = i / steps
        way, out = lies(foot, side, chance)
        u = (foot - MIDDLE) / SKULL
        full = float(thickness(*u)) * max(0.3, float(risen(*foot)))
        tall = 0.004 + (full - 0.006 + lift) * float(step(0.0, 0.22, t)) + hook * float(step(0.7, 1.0, t)) ** 2
        across = np.cross(way, out)
        angle = phase + turns * math.tau * t**1.1
        reach = swing * min(1.0, t * 3) * (0.75 + 0.5 * t)
        places.append(foot + out * tall + across * math.cos(angle) * reach + out * math.sin(angle) * reach * deep)
        radii.append(thick * (0.6 + 0.4 * float(step(0.0, 0.3, t))) * (1 - 0.7 * float(step(0.5, 1.0, t)) ** 1.5))
        foot = on_scalp(foot + way * long / steps / (1 + tall / 0.11) - MIDDLE)
    return carried(np.array(places), radii, away(on_scalp(np.asarray(root, float) - MIDDLE)))


def through(points, thick, flat=None, steps=18):
    """A lock that is led by hand through a few places, such as the curl that falls on the forehead."""
    points = np.asarray(points, float)
    from scipy.interpolate import CubicSpline

    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    line = CubicSpline(far / far[-1], points)(np.linspace(0, 1, steps + 1))
    radii = [thick * (0.65 + 0.35 * float(step(0.0, 0.25, t))) * (1 - 0.8 * float(step(0.55, 1.0, t)) ** 1.5) for t in np.linspace(0, 1, steps + 1)]
    return carried(line, radii, away(on_scalp(points[0] - MIDDLE)) if flat is None else np.asarray(flat, float))


def carried(places, radii, out):
    """A lock with the direction across it, which is carried along it without turning, so that the lock does not twist by chance."""
    sides = []
    side = np.cross(places[1] - places[0], out)
    for i in range(len(places) - 1):
        along = places[i + 1] - places[i]
        along /= np.linalg.norm(along)
        side = side - along * (side @ along)
        side /= np.linalg.norm(side) + 1e-9
        sides.append(side.copy())
    return places, radii, np.array(sides)


#: A lock is wider than it is thick, and has shallow grooves along it, like strands that lie together.
FLAT, GROOVES, DEEP = 1.6, 5, 0.045


def tresses(p, locks, soft, room=0.012):
    """The locks as one shape. Each is worked out only in the part of a block of points that it reaches."""
    total = np.full(p[0].shape, 1.0, np.float32)
    block = p[0].ndim == 3 and min(p[0].shape) > 1
    if block:
        low = np.array([p[0][0, 0, 0], p[1][0, 0, 0], p[2][0, 0, 0]], np.float64)
        size = float(p[0][1, 0, 0] - p[0][0, 0, 0])
        count = np.array(p[0].shape)
    for number, (places, radii, sides) in enumerate(locks):
        window = (slice(None),) * p[0].ndim
        if block:
            reach = max(radii) * 1.2 + room + soft
            a = np.maximum(np.floor((places.min(0) - reach - low) / size).astype(int), 0)
            b = np.minimum(np.ceil((places.max(0) + reach - low) / size).astype(int) + 1, count)
            if (b <= a).any():
                continue
            window = tuple(slice(i, j) for i, j in zip(a, b))
        q = tuple(axis[window] for axis in p)
        d = None
        for i in range(len(places) - 1):
            start, along = places[i].astype(np.float32), (places[i + 1] - places[i]).astype(np.float32)
            x, y, z = (q[k] - start[k] for k in range(3))
            t = np.clip((x * along[0] + y * along[1] + z * along[2]) / max(float(along @ along), 1e-9), 0, 1)
            x, y, z = x - along[0] * t, y - along[1] * t, z - along[2] * t
            side = sides[i].astype(np.float32)
            thin = np.cross(along / np.linalg.norm(along), side)
            u = x * side[0] + y * side[1] + z * side[2]
            v = x * thin[0] + y * thin[1] + z * thin[2]
            far = np.sqrt(x * x + y * y + z * z + v * v * (FLAT * FLAT - 1))
            wide = (radii[i] + (radii[i + 1] - radii[i]) * t) * (1 + DEEP * np.cos(GROOVES * np.arctan2(v * FLAT, u) + number * 2.4 + i * 0.25))
            piece = (far - wide) * 0.8
            d = piece if d is None else np.minimum(d, piece)
        total[window] = melt(total[window], d, soft)
    return total


def scattered(count, turn=0.0):
    """Places spread evenly over the scalp where hair grows."""
    for i in range(count):
        y = 1 - 2 * (i + 0.5) / count
        around = i * math.pi * (3 - math.sqrt(5)) + turn
        root = on_scalp([math.cos(around) * math.sqrt(1 - y * y), y, math.sin(around) * math.sqrt(1 - y * y)])
        if grows(root):
            yield root


def host_locks():
    """Loose, tousled waves: parted on top, they fall to both sides, cover the tops of the ears and reach the nape. Thin ones stand off them, and curls fall on the forehead."""
    chance = np.random.default_rng(11)
    locks = []
    for root in scattered(165):
        uy = (root[1] - MIDDLE[1]) / SKULL[1]
        top = float(step(0.25, 0.8, uy))
        # Hair that grows low on the head is cut shorter, so that it ends with the rest.
        long = min(0.1 + 0.05 * top, 0.03 + 1.25 * (root[1] - ends(root[0], root[2]))) * chance.uniform(0.85, 1.12)
        if long < 0.035:
            continue
        # Locks that lie side by side wave together: where each is in its wave depends on how far it has come from the parting.
        far = MIDDLE[1] + SKULL[1] - root[1] + 0.35 * abs(root[0] - PART)
        side = 1.0 if root[0] > PART else -1.0
        locks.append(wave(root, long, 0.0148 * chance.uniform(0.8, 1.18), 0.0118 * chance.uniform(0.75, 1.25), side * long / WAVE, math.tau * far / WAVE + chance.normal(0, 0.9), lift=chance.uniform(-0.004, 0.006), hook=chance.uniform(0.004, 0.014), chance=chance.normal(0, 0.12, 3)))
    for root in scattered(36, 1.7):
        long = min(0.085, 0.03 + 1.25 * (root[1] - ends(root[0], root[2]))) * chance.uniform(0.8, 1.2)
        if long < 0.05 or root[1] < MIDDLE[1] - 0.02:
            continue
        locks.append(wave(root, long, 0.0075 * chance.uniform(0.8, 1.25), 0.011 * chance.uniform(0.7, 1.3), chance.uniform(1.2, 1.9) * chance.choice([-1, 1]), chance.uniform(0, math.tau), deep=0.4, lift=chance.uniform(0.001, 0.007), hook=chance.uniform(0.005, 0.014), chance=chance.normal(0, 0.3, 3)))
    # Along the forehead grows a row of locks that go to the side like a curtain, and hide where the hair begins.
    for x in np.linspace(-0.074, 0.074, 12):
        y = float(brow_of_hair(x)) + 0.005
        root = np.array([x, y, MIDDLE[2] + SKULL[2] * math.sqrt(max(1 - (x / SKULL[0]) ** 2 - ((y - MIDDLE[1]) / SKULL[1]) ** 2, 0.01))])
        long = chance.uniform(0.065, 0.095)
        locks.append(wave(root, long, 0.0115 * chance.uniform(0.85, 1.15), 0.008 * chance.uniform(0.7, 1.3), (1.0 if x > PART else -1.0) * long / WAVE, math.tau * abs(x - PART) / WAVE + chance.normal(0, 0.45), lift=chance.uniform(0.0, 0.006), hook=chance.uniform(0.004, 0.012), chance=chance.normal(0, 0.12, 3)))
    # A few stand up from the top of his head.
    for root in scattered(70, 0.6):
        if root[1] > MIDDLE[1] + 0.07:
            locks.append(wave(root, chance.uniform(0.06, 0.09), 0.0085 * chance.uniform(0.8, 1.25), 0.012 * chance.uniform(0.7, 1.3), chance.uniform(1.2, 1.8) * chance.choice([-1, 1]), chance.uniform(0, math.tau), deep=0.35, lift=chance.uniform(0.0, 0.005), hook=chance.uniform(0.005, 0.013), chance=chance.normal(0, 0.3, 3)))
    # The curl that falls on his forehead, on his right, and smaller ones that hang over it beside that one and at both temples.
    locks.append(through([(-0.012, 1.628, 0.094), (-0.018, 1.645, 0.112), (-0.032, 1.632, 0.121), (-0.043, 1.608, 0.117), (-0.041, 1.59, 0.112), (-0.031, 1.583, 0.112), (-0.024, 1.589, 0.114)], 0.0098, flat=(0.5, 0.2, 0.84)))
    locks.append(through([(0.008, 1.624, 0.096), (0.013, 1.639, 0.112), (0.024, 1.629, 0.12), (0.031, 1.609, 0.117), (0.029, 1.596, 0.113), (0.022, 1.593, 0.113)], 0.0082, flat=(-0.4, 0.2, 0.9)))
    locks.append(through([(-0.003, 1.622, 0.099), (0.0, 1.633, 0.113), (0.006, 1.62, 0.12), (0.008, 1.606, 0.118), (0.004, 1.6, 0.116)], 0.006, flat=(-0.2, 0.2, 0.96)))
    locks.append(through([(0.046, 1.612, 0.083), (0.056, 1.621, 0.096), (0.066, 1.603, 0.093), (0.069, 1.584, 0.087), (0.065, 1.572, 0.084)], 0.0076, flat=(-0.75, 0.1, 0.65)))
    locks.append(through([(-0.05, 1.61, 0.081), (-0.061, 1.617, 0.092), (-0.07, 1.598, 0.087), (-0.071, 1.58, 0.082), (-0.067, 1.57, 0.08)], 0.007, flat=(0.78, 0.1, 0.62)))
    return locks


def hairline(p):
    """Negative where hair grows on the scalp."""
    x, y, z = np.abs(p[0]), p[1], p[2]
    front = 1.609 - 0.03 * (np.minimum(x, 0.1) / 0.08) ** 2.2 - y
    burn = np.maximum(np.maximum(1.512 - y, z - 0.056), 0.072 - x)
    back = np.maximum(1.452 - y, z - 0.02)
    return np.minimum(np.minimum(front, burn), back)


def mop(p, less=0.006):
    """The body of the host's hair, under its locks: it keeps the scalp from showing between them."""
    x, y, z = (p[i] - MOP[i] for i in range(3))
    far = np.sqrt((x / SKULL[0]) ** 2 + (y / SKULL[1]) ** 2 + (z / SKULL[2]) ** 2) + 1e-6
    tall = (thickness(x / SKULL[0] / far, y / SKULL[1] / far, z / SKULL[2] / far) - less) * risen(p[0], p[1], p[2])
    radii = [SKULL[i] + tall for i in range(3)]
    outer = np.sqrt((x / radii[0]) ** 2 + (y / radii[1]) ** 2 + (z / radii[2]) ** 2)
    inner = np.sqrt((x / radii[0] ** 2) ** 2 + (y / radii[1] ** 2) ** 2 + (z / radii[2] ** 2) ** 2)
    d = outer * (outer - 1) / np.maximum(inner, 1e-6)
    # It ends over the ear lobes and at the nape, and it leaves the face free: in front of the ears there is hair only above the forehead.
    d = both(d, ends(p[0], p[2]) + 0.004 - p[1], 0.012)
    side = np.abs(p[0])
    face = np.maximum(0.022 + 0.034 * step(0.07, 0.088, side) - p[2], p[1] - brow_of_hair(p[0]))
    return carve(d, face, 0.006)


def host_hair(p, locks):
    """The field of the host's hair: the locks on the body of the hair."""
    d = melt(tresses(p, locks, 0.0035, room=0.016), mop(p), 0.006)
    # No curl comes out of the cheek in front of the ear.
    return carve(d, np.maximum(p[1] - 1.49 - 0.6 * (p[2] - 0.004), 0.004 - p[2]), 0.008)


def runs(mesh, locks, plain=(0.0, -1.0, 0.0)):
    """What the page needs to draw single hairs at every point of a mesh: which way the hair runs, and where the point is in its lock, across it twice and along it. Every lock has its own corner of those numbers, so that no two look alike."""
    spots, ways, sides, starts, numbers = [], [], [], [], []
    for number, (places, _, across) in enumerate(locks):
        along = places[1:] - places[:-1]
        long = np.linalg.norm(along, axis=1)
        far = np.concatenate([[0], np.cumsum(long)[:-1]])
        for t in (0.0, 0.34, 0.67):
            spots.append(places[:-1] + along * t)
            ways.append(along / long[:, None])
            sides.append(across)
            starts.append(far + long * t)
            numbers.append(np.full(len(along), number))
    spots, ways, sides, starts, numbers = (np.concatenate(part) for part in (spots, ways, sides, starts, numbers))
    far, near = cKDTree(spots).query(mesh.places, k=3)
    weight = 1 / (far + 0.002) ** 2
    way = (ways[near] * weight[..., None]).sum(1)
    # Far from every lock, hair lies flat on the head and runs down.
    lost = far[:, 0] > 0.03
    way[lost] = np.asarray(plain)
    way -= mesh.normals * np.einsum("ij,ij->i", way, mesh.normals)[:, None]
    way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)
    first = near[:, 0]
    off = mesh.places - spots[first]
    thin = np.cross(ways[first], sides[first])
    strand = np.stack([np.einsum("ij,ij->i", off, sides[first]), np.einsum("ij,ij->i", off, thin), starts[first] + np.einsum("ij,ij->i", off, ways[first])], 1)
    strand[lost] = mesh.places[lost] * np.array([1, 0, 1]) * 0.1 + np.array([0, 0, 1]) * (1.8 - mesh.places[lost, 1:2]) * 0.3
    strand[:, :2] = np.clip(strand[:, :2], -0.023, 0.023)
    strand += np.stack([numbers[first] % ROW, numbers[first] // ROW, np.zeros(len(first))], 1) * CORNERS
    return way.astype(np.float32), strand.astype(np.float32)


#: How far apart the corners are in which each lock keeps its numbers, and how many of them are in a row.
CORNERS, ROW = 0.05, 19


def guest_hair(p):
    """Hair drawn back into a round bun on top, and the band that holds it."""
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


def guest_runs(mesh):
    """Which way the guest's hair runs: towards the knot on her head, and around the bun. With it, where each point is across and along the hair."""
    knot = np.array([0, 1.7, -0.045])
    axis = np.array([0, 0.83, -0.56])
    centre = knot + axis * 0.03
    from_bun = mesh.places - centre
    coiled = np.cross(axis, from_bun)
    bun = np.linalg.norm(from_bun / np.array([0.0465, 0.0415, 0.0455]), axis=1) < 1.12
    way = np.where(bun[:, None], coiled, knot - mesh.places)
    way = way - mesh.normals * np.einsum("ij,ij->i", way, mesh.normals)[:, None]
    way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)
    # Around the knot for the hair that is drawn back, and up the bun for its coils.
    off = mesh.places - knot
    other = np.cross(axis, np.array([1.0, 0, 0]))
    around = np.arctan2(off @ other, off[:, 0])
    far = np.linalg.norm(off, axis=1)
    strand = np.where(bun[:, None], np.stack([from_bun @ axis, np.zeros(len(far)), np.arctan2(from_bun @ other, from_bun[:, 0]) * 0.03 + 0.5], 1), np.stack([np.sin(around) * 0.09 + 0.2, np.cos(around) * 0.09 + 0.2, far], 1))
    return way.astype(np.float32), strand.astype(np.float32)
