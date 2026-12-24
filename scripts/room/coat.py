"""Hangs Muezza on her skeleton, paints her, combs her fur, and writes her for the page: python coat.py public/room/muezza.bin"""

import sys

import numpy as np
from scipy.spatial import cKDTree

import cat
from clay import Mesh, Space, carve, sample, step, surface
from pack import Pack
from rig import bone_weights, evened

#: How fine the clay is, in metres, and how many triangles her skin gets.
FINE = 0.0021
TRIANGLES = 11000


def openness(space, field, places, normals):
    """How open each point is to the light around it, from 0 to 1. Her legs and her tail move, so only what is close counts."""
    dark = np.zeros(len(places), np.float32)
    for reach, share in ((0.007, 0.3), (0.016, 0.32), (0.034, 0.24)):
        d = sample(space, field, places + normals * reach)
        dark += np.clip((reach - d) / reach, 0, 1) * share
    return np.clip(1 - dark, 0, 1)


def hung(mesh, points, weights, names):
    """How much each bone moves each point. The tail, the ears and the jaw follow their own lines."""
    index = {name: i for i, name in enumerate(names)}
    p = mesh.places
    far, near = cKDTree(points).query(p, k=5)
    share = 1 / (far + 0.002) ** 2
    w = (weights[near] * share[..., None]).sum(1)
    w /= w.sum(1, keepdims=True)
    h = np.stack(cat.on_head(tuple(p.T)), 1)
    mirrored = (np.abs(h[:, 0]), h[:, 1], h[:, 2])

    # The head turns as one piece, and the neck takes up the difference.
    skull = [index[name] for name in ("head", "jaw", "tongue", "earL", "earR")]
    own = step(-0.052, -0.022, h[:, 2] * 0.62 + h[:, 1] * 0.55 + 0.012)
    own = np.maximum(own, step(-0.075, -0.05, h[:, 1]) * step(-0.02, 0.015, h[:, 2]))
    rest = w.copy()
    rest[:, skull] = 0
    lost = rest.sum(1) < 1e-4
    rest[lost, index["neck"]] = 1
    rest /= rest.sum(1, keepdims=True)
    # Nothing that belongs to the trunk follows the head by itself.
    w = rest * (1 - own[:, None])
    w[:, index["head"]] += own

    # The lower jaw.
    lower, upper = cat.jaw(tuple(h.T), cat.GAPE), cat.head(tuple(h.T))
    jaw = step(-0.0012, 0.0016, upper - lower) * step(0.004, 0.026, h[:, 2]) * step(-0.018, -0.03, h[:, 1])
    w *= (1 - jaw)[:, None]
    w[:, index["jaw"]] += jaw

    # The ears turn at their roots.
    _, along, *_ = cat.in_ear(mirrored)
    ear = step(0.0, 0.0035, cat.head(mirrored) - cat.ear(mirrored)) * step(-0.002, 0.013, along) * step(0.028, 0.036, mirrored[0])
    w *= (1 - ear)[:, None]
    for side, sign in (("L", 1), ("R", -1)):
        w[:, index[f"ear{side}"]] += ear * (p[:, 0] * sign > 0)

    # The tail bends evenly from joint to joint.
    axis = cat.TAIL_END - cat.TAIL_START
    t = ((p - cat.TAIL_START) @ axis) / (axis @ axis)
    beside = np.linalg.norm(p - cat.TAIL_START - np.clip(t, 0, 1)[:, None] * axis, axis=1)
    on = step(-0.02, 0.07, t) * step(0.045, 0.026, beside)
    w *= (1 - on)[:, None]
    s = np.clip(t * cat.TAIL - 0.5, 0, cat.TAIL - 1.001)
    first = np.floor(s).astype(int)
    part = step(0, 1, s - first)
    tails = np.array([index[f"tail{i + 1}"] for i in range(cat.TAIL)])
    rows = np.arange(len(p))
    w[rows, tails[first]] += on * (1 - part)
    w[rows, tails[np.minimum(first + 1, cat.TAIL - 1)]] += on * part
    w /= np.maximum(w.sum(1, keepdims=True), 1e-6)

    limbs = [i for i, name in enumerate(names) if name[:-1] in ("arm", "fore", "paw", "thigh", "shin", "foot", "toe")]
    shares = {"legs": w[:, limbs].sum(1), "tail": w[:, tails].sum(1), "head": w[:, [index["head"], index["jaw"]]].sum(1), "ear": ear}
    shares["trunk"] = np.clip(1 - shares["legs"] - shares["tail"] - shares["head"] - shares["ear"], 0, 1)
    return w, shares


def four(w):
    """The four bones that matter most at each point, and their weights as whole numbers that add up to 255."""
    order = np.argsort(-w, 1)[:, :4]
    best = np.take_along_axis(w, order, 1)
    best /= np.maximum(best.sum(1, keepdims=True), 1e-6)
    whole = np.round(best * 255).astype(int)
    whole[:, 0] += 255 - whole.sum(1)
    return order, whole


def eyes():
    """The front of each eyeball. What is on it, and the lids over it, are drawn by the page."""
    rings, around = 13, 30
    places, normals, faces = [], [], []
    for sign in (1, -1):
        start = len(places)
        for i in range(rings + 1):
            a = np.radians(82) * i / rings
            for j in range(around if i else 1):
                b = 2 * np.pi * j / around
                n = np.array([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)])
                places.append(cat.HEAD + (cat.EYE * [sign, 1, 1]) + n * cat.EYE_SIZE)
                normals.append(n)
        ring = lambda i, j: start + (1 + (i - 1) * around + j % around if i else 0)  # noqa: E731
        for i in range(rings):
            for j in range(around):
                if i:
                    faces.append((ring(i, j), ring(i + 1, j), ring(i + 1, j + 1)))
                    faces.append((ring(i, j), ring(i + 1, j + 1), ring(i, j + 1)))
                else:
                    faces.append((ring(0, 0), ring(1, j), ring(1, j + 1)))
    return Mesh(np.array(places, np.float32), np.array(faces), np.array(normals, np.float32))


def main(path):
    bones = cat.skeleton()
    names = [name for name, *_ in bones]
    space = Space((-0.118, -0.006, -0.492), (0.118, 0.405, 0.268), FINE)
    field = cat.whole(space.points)
    skin = surface(space, field, TRIANGLES)
    points, weights = bone_weights(space, field, bones)
    w, shares = hung(skin, points, weights, names)
    paint, bare = cat.painted(skin.places, skin.normals, shares)
    fur = cat.combed(skin.places, skin.normals, shares) * (1 - bare)[:, None]
    light = evened(openness(space, field, skin.places, skin.normals), skin.faces, 2)
    order, whole = four(w)

    pack = Pack()
    low, high = np.array([-0.14, -0.02, -0.52]), np.array([0.14, 0.42, 0.3])
    pack.about["colours"] = cat.COLOURS
    pack.about["bones"] = [[name, parent, [round(n, 5) for n in a], [round(n, 5) for n in b]] for name, parent, a, b in bones]
    pack.about["head"] = [round(float(n), 5) for n in cat.HEAD]
    pack.about["eye"] = [*[round(float(n), 5) for n in cat.EYE], cat.EYE_SIZE]
    pack.about["gape"] = round(cat.GAPE, 5)
    count = pack.mesh(
        "skin", skin.places, skin.faces, skin.normals, low, high,
        bone=(order, "u8"), weight=(whole, "u8"), light=(light, "u8", 0, 1), paint=(paint, "u8", 0, 1), bare=(bare, "u8", 0, 1), fur=(fur, "u8", -0.064, 0.064),
    )
    print("skin", count, "points", skin.triangles, "triangles")

    # The nose and the tongue are small meshes of their own.
    near = Space(cat.HEAD + [-0.03, -0.075, -0.01], cat.HEAD + [0.03, 0.01, 0.078], 0.0008)
    h = cat.on_head(near.points)
    small = [
        ("nose", surface(near, carve(cat.nose(h), cat.nostrils(h), 0.0015), 700)),
        ("tongue", surface(near, cat.tongue(h), 420)),
    ]
    for name, mesh in small:
        # The nostrils are dark because hardly any light gets into them.
        dark = np.clip(np.minimum(np.abs(cat.nostrils(tuple((mesh.places - cat.HEAD).T))) / 0.0012, 1), 0, 1) if name == "nose" else np.ones(len(mesh.places))
        pack.mesh(name, mesh.places, mesh.faces, mesh.normals, low, high, light=(dark, "u8", 0, 1))
        print(name, mesh.triangles, "triangles")
    both_eyes = eyes()
    pack.mesh("eyes", both_eyes.places, both_eyes.faces, both_eyes.normals, low, high)
    hairs = cat.single_hairs()
    pack.table("hairs", hairs[:, :6], "u16", -0.13, 0.13, delta=False)
    pack.table("thick", hairs[:, 6:], "u8", 0, [0.002, 1], delta=False)
    print("hairs", len(hairs))
    print(path, round(pack.write(path) / 1024), "KB")
    return skin


if __name__ == "__main__":
    main(sys.argv[1])
