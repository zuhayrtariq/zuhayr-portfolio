"""Hangs the two people on their skeletons and writes them for the page: python rig.py host public/room/host.bin"""

import sys

import numpy as np
from scipy.spatial import cKDTree

import people
from clay import Space, sample, step, surface
from kit import *
from pack import Pack


def whole(which):
    """One closed body made of every part of a person, to hang on the bones and to work out shade with."""
    look, face, parts = people.host() if which == "host" else people.guest()
    space = Space((-0.72, -0.02, -0.2), (0.72, 1.82, 0.24), 0.0068)
    total = np.full(space.x.shape, 1.0, np.float32)
    for name, field, (low, high), *_ in [*parts, *people.SHOES]:
        a = np.maximum(np.floor((np.array(low) - 0.03 - space.low) / space.step).astype(int), 0)
        b = np.minimum(np.ceil((np.array(high) + 0.03 - space.low) / space.step).astype(int) + 1, space.count)
        window = tuple(slice(i, j) for i, j in zip(a, b))
        d = field(tuple(axis[window] for axis in space.points))
        total[window] = np.minimum(total[window], d)
        if name in ("hand", "shoe", "sole", "laces"):
            mirror = tuple([slice(space.count[0] - b[0], space.count[0] - a[0]), *window[1:]])
            total[mirror] = np.minimum(total[mirror], d[::-1])
    return space, total


def bone_weights(space, field, bones):
    """How much each bone moves each point of the closed body, from Blender's bone heat."""
    body = surface(space, field - 0.0015, 16000)
    reset()
    mesh = bpy.data.meshes.new("body")
    p = body.places
    mesh.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], body.faces.tolist())
    thing = keep("body", mesh, None, smooth=None)
    frame = bpy.data.armatures.new("bones")
    rig = bpy.data.objects.new("bones", frame)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    made = {}
    for name, parent, start, end in bones:
        bone = frame.edit_bones.new(name)
        bone.head, bone.tail = at(*start), at(*end)
        if parent:
            bone.parent = made[parent]
        made[name] = bone
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    thing.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    names = [name for name, *_ in bones]
    slots = {group.index: names.index(group.name) for group in thing.vertex_groups if group.name in names}
    weights = np.zeros((len(p), len(names)), np.float32)
    for vertex in thing.data.vertices:
        for group in vertex.groups:
            if group.group in slots:
                weights[vertex.index, slots[group.group]] = group.weight
    lost = weights.sum(1) < 1e-4
    print("points without a bone:", int(lost.sum()), "of", len(p))
    if lost.any():
        _, near = cKDTree(p[~lost]).query(p[lost])
        weights[lost] = weights[~lost][near]
    return p, weights / weights.sum(1, keepdims=True)


def evened(light, faces, times):
    """Takes the streaks out of the shade, which come from long triangles."""
    a, b = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]).T
    count = np.bincount(a, minlength=len(light)) + np.bincount(b, minlength=len(light))
    for _ in range(times):
        total = np.bincount(a, light[b], len(light)) + np.bincount(b, light[a], len(light))
        light = np.where(count > 0, 0.5 * light + 0.5 * total / np.maximum(count, 1), light)
    return light


def shade(space, field, places, normals):
    """How open each point is to the light around it, from 0 to 1."""
    dark = np.zeros(len(places), np.float32)
    for reach, share in ((0.012, 0.3), (0.028, 0.32), (0.06, 0.26), (0.11, 0.2)):
        d = sample(space, field, places + normals * reach)
        dark += np.clip((reach - d) / reach, 0, 1) * share
    return np.clip(1 - dark, 0, 1)


def main(which, path):
    bones = people.skeleton()
    names = [name for name, *_ in bones]
    index = {name: i for i, name in enumerate(names)}
    space, field = whole(which)
    points, weights = bone_weights(space, field, bones)
    tree = cKDTree(points)
    parts = people.sculpt(which)
    groups = {}
    for name, color, mesh in parts:
        p = mesh.places
        far, near = tree.query(p, k=5)
        share = 1 / (far + 0.002) ** 2
        w = (weights[near] * share[..., None]).sum(1)
        side = np.where(p[:, 0] > 0, 0, 1)
        if name in ("eye", "brow", "mouth", "glasses", "hair", "tie"):
            w[:] = 0
            w[:, index["head"]] = 1
        elif name == "head":
            # The head turns as one, and the neck takes up the difference.
            # The whole chin belongs to the head. Behind it the line runs under the jaw to the nape.
            up = step(1.405, 1.455, p[:, 1] - np.clip(p[:, 2], -0.05, 0) * 0.35 + np.clip((p[:, 2] - 0.028) / 0.03, 0, 1) * 0.05)
            low = step(1.315, 1.36, p[:, 1])
            w[:] = 0
            w[:, index["head"]] = up
            w[:, index["neck"]] = (1 - up) * low
            w[:, index["chest"]] = (1 - up) * (1 - low)
        elif name.startswith(("shoe", "sole", "laces")):
            w[:] = 0
            bend = step(0.075, 0.115, p[:, 2]).astype(np.float32)
            for s, letter in enumerate("LR"):
                own = side == s
                w[own, index[f"foot{letter}"]] = 1 - bend[own]
                w[own, index[f"toe{letter}"]] = bend[own]
        elif name.startswith("hand"):
            allowed = np.array([n.endswith("R" if name == "handR" else "L") and n.startswith(("hand", "foreTwist", "index", "middle", "ring", "little", "thumb")) for n in names])
            w[:, ~allowed] = 0
        elif name in ("sweater", "jacket", "collar", "lapels", "crewneck", "tee", "zip", "button"):
            barred = np.array([n.startswith(("hand", "index", "middle", "ring", "little", "thumb", "shin", "foot", "toe", "head")) for n in names])
            w[:, barred] = 0
            # What hangs below the hips follows the legs only a little.
            legs = np.array([n.startswith("thigh") for n in names])
            taken = w[:, legs] * 0.2
            w[:, legs] -= taken
            w[:, index["hips"]] += taken.sum(1)
            if name in ("collar", "lapels", "crewneck"):
                w[:, index["neck"]] *= 0.35
            if name == "button":
                # A button is hard, so it moves as one.
                w[:] = w.mean(0)
        w /= np.maximum(w.sum(1, keepdims=True), 1e-6)
        order = np.argsort(-w, 1)[:, :4]
        best = np.take_along_axis(w, order, 1)
        best /= np.maximum(best.sum(1, keepdims=True), 1e-6)
        whole8 = np.round(best * 255).astype(int)
        whole8[:, 0] += 255 - whole8.sum(1)
        light = evened(shade(space, field, p, mesh.normals), mesh.faces, 6 if name == "head" else 2)
        if name in ("eye", "glasses", "brow", "mouth", "zip", "button"):
            light[:] = 1
        kind = "face" if name in ("eye", "brow", "mouth") else "body"
        groups.setdefault(kind, []).append({"name": name, "color": color, "mesh": mesh, "bones": order, "weights": whole8, "light": light})
    pack = Pack()
    low, high = np.array([-0.75, -0.05, -0.3]), np.array([0.75, 1.85, 0.3])
    colours = list(people.PALETTE[which])
    pack.about["colours"] = people.PALETTE[which]
    pack.about["bones"] = [[name, parent, [round(n, 5) for n in a], [round(n, 5) for n in b]] for name, parent, a, b in bones]
    for kind, items in groups.items():
        places = np.concatenate([i["mesh"].places for i in items])
        normals = np.concatenate([i["mesh"].normals for i in items])
        start, faces = 0, []
        for i in items:
            faces.append(i["mesh"].faces + start)
            start += len(i["mesh"].places)
        more = {
            "bone": (np.concatenate([i["bones"] for i in items]), "u8"),
            "weight": (np.concatenate([i["weights"] for i in items]), "u8"),
            "light": (np.concatenate([i["light"] for i in items]), "u8", 0, 1),
            "color": (np.concatenate([np.full(len(i["mesh"].places), colours.index(i["color"])) for i in items]), "u8"),
        }
        if kind == "face":
            for key in ("shut", "smile", "open"):
                more[key] = (np.concatenate([i["mesh"].values.get(key, np.zeros_like(i["mesh"].places)) for i in items]), "u8", -0.02, 0.02)
            # Which feature a point belongs to: 0 an eye, 1 and 2 the brows, 3 the mouth.
            which_part, seen = [], 0
            for i in items:
                code = {"eye": 0, "mouth": 3}.get(i["name"])
                if code is None:
                    seen += 1
                    code = seen
                which_part.append(np.full(len(i["mesh"].places), code))
            more["part"] = (np.concatenate(which_part), "u8")
        count = pack.mesh(kind, places, np.concatenate(faces), normals, low, high, **more)
        print(kind, count, "points", sum(len(f) for f in faces), "triangles")
    print(path, round(pack.write(path) / 1024), "KB")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
