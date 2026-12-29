"""Sorts the room into what the page draws: big surfaces that get a light map, small things that are lit at their corners, and parts that move.

python gather.py room.blend gathered.blend"""

import json
import re
import sys

import numpy as np
import xatlas

from kit import *  # First, as it brings Blender with it.
from mathutils.bvhtree import BVHTree

from model import BACK, DOOR, FRONT, HEIGHT, LEFT, RIGHT, WINDOW

MAP = 1024

#: Things with broad, flat faces. The number says how finely their light is drawn.
BIG = [
    (r"floor$", 1.25),
    (r"landing-", 0.3),
    (r"(left|back|right|front)-(upper)", 0.85),
    (r"(left|back|right|front)-(dado|line)", 0.95),
    (r"skirt-", 0.8),
    (r"seat-(box|plinth|mattress)", 1.2),
    (r"window-sill", 1.0),
    (r"door-case", 0.8),
    (r"(sideboard$|sideboard-cane|shelf$|speaker-?-?[-\d]*$|speaker-face|player$|player-top)", 1.1),
    (r"(table-top|round-rug|bench$)", 1.2),
    (r"(side-top|side-panel)", 1.1),
    (r"(?!board).*-print$", 0.9),
    (r"board-print$", 0.9),
]
#: Which of what comes from the home page has broad faces.
BIG_FROM_HOME = {"table": 1.25, "rug": 1.2, "desk-mat": 1.2}

#: What may be thinned out, and to how much of its triangles.
THIN = {"seat": 0.36, "chair": 0.42, "laptop": 0.5, "laptop-side": 0.3, "laptop-far": 0.3, "keyboard": 0.42, "suitcase": 0.5, "monitor-left": 0.42, "monitor-right": 0.42, "notebook": 0.34, "mouse": 0.4, "mini": 0.4, "mug": 0.6, "standing-lamp": 0.62, "desk-lamp": 0.6, "photo": 0.8, "pillow": 0.6, "plant": 1, "globe": 0.75, "medal-star": 0.5, "ring-light": 0.6}

MOVES = ["door", "platter", "tonearm", *[f"book-{i}" for i in range(6)]]


def top_of(thing):
    while thing.parent:
        thing = thing.parent
    return thing


def corners(thing, graph):
    """A mesh in the room as loose triangles: places, normals, picture coordinates and materials for each corner."""
    mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    mesh.calc_loop_triangles()
    count = len(mesh.loop_triangles)
    loops = np.empty(count * 3, np.int32)
    mesh.loop_triangles.foreach_get("loops", loops)
    slots = np.empty(count, np.int32)
    mesh.loop_triangles.foreach_get("material_index", slots)
    points = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get("co", points)
    of = np.empty(len(mesh.loops), np.int32)
    mesh.loops.foreach_get("vertex_index", of)
    normals = np.empty(len(mesh.loops) * 3, np.float32)
    mesh.corner_normals.foreach_get("vector", normals)
    uv = np.zeros((len(mesh.loops), 2), np.float32)
    has_uv = bool(mesh.uv_layers)
    if has_uv:
        flat = np.empty(len(mesh.loops) * 2, np.float32)
        mesh.uv_layers[0].data.foreach_get("uv", flat)
        uv = flat.reshape(-1, 2)
    matrix = np.array(thing.matrix_world, np.float32)
    turn = np.linalg.inv(matrix[:3, :3]).T
    p = points.reshape(-1, 3)[of[loops]] @ matrix[:3, :3].T + matrix[:3, 3]
    n = normals.reshape(-1, 3)[loops] @ turn.T
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    names = [(slot.material.name if slot.material else "none") for slot in thing.material_slots] or ["none"]
    bpy.data.meshes.remove(mesh)
    if np.linalg.det(matrix[:3, :3]) < 0:
        order = np.arange(count * 3).reshape(-1, 3)[:, ::-1].reshape(-1)
        p, n, uv, loops = p[order], n[order], uv[loops][order], loops
        return p, n, uv, slots, names, has_uv
    return p, n, uv[loops], slots, names, has_uv


def grain(places, normals, along):
    """Picture coordinates in metres, laid flat on each face, with the grain along one axis."""
    first = np.zeros((len(places), 2), np.float32)
    faces = np.abs(normals.reshape(-1, 3, 3).mean(1))
    side = np.repeat(faces.argmax(1), 3)
    for axis in range(3):
        others = [a for a in range(3) if a != axis]
        u, w = (others if others[0] == along else others[::-1]) if along in others else others
        own = side == axis
        first[own, 0] = places[own, u]
        first[own, 1] = places[own, w]
    return first


def seen(places, normals, tree):
    """Which triangles anybody could ever see: not those pressed against something, or on the outside of the room."""
    p, n = places.reshape(-1, 3, 3), normals.reshape(-1, 3, 3).mean(1)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    chance = np.random.default_rng(5)
    keep_ = np.ones(len(p), bool)
    for i in range(len(p)):
        middle = p[i].mean(0)
        x, y, z = middle[0], middle[2], -middle[1]
        nx, ny, nz = n[i][0], n[i][2], -n[i][1]
        outside = (x < LEFT - WINDOW["deep"] + 0.004 and nx < -0.5) or (x > RIGHT + 0.004 and nx > 0.5) or (z > FRONT + 0.004 and nz > 0.5) or (y < -0.001 and ny < -0.5 and z > BACK - 0.02)
        if outside or (y > HEIGHT + 0.02 and ny > 0.5) or (z < BACK - 0.1 and nz < -0.5) or (z < BACK - 0.2 and (abs(x - DOOR["x"]) > 1.09 or y > HEIGHT - 0.001) and (abs(nx) > 0.5 or ny > 0.5) and (nx * (x - DOOR["x"]) > 0 or ny > 0.5)):
            keep_[i] = False
            continue
        # Large faces are tried in many places, as only a part of them may be covered.
        area = np.linalg.norm(np.cross(p[i][1] - p[i][0], p[i][2] - p[i][0])) / 2
        tries = int(np.clip(area / 0.01, 4, 160))
        share = chance.random((tries, 2))
        share = np.where(share.sum(1, keepdims=True) > 1, 1 - share, share) * 0.96 + 0.013
        spots = p[i][0] + share[:, :1] * (p[i][1] - p[i][0]) + share[:, 1:] * (p[i][2] - p[i][0])
        way = Vector(n[i])
        open_ = False
        for spot in spots:
            # Pressed against something: just beyond the face, another one looks back at it.
            start, pressed = Vector(spot) - way * 0.0006, False
            for _ in range(4):
                place, normal, _, far = tree.ray_cast(start, way, 0.0042)
                if place is None:
                    break
                if normal.dot(way) < -0.6:
                    pressed = True
                    break
                start = place + way * 0.00005
            if pressed:
                continue
            start = Vector(spot) + way * 0.0012
            for _ in range(10):
                ray = chance.normal(size=3)
                ray /= np.linalg.norm(ray)
                if ray @ n[i] < 0:
                    ray = -ray
                if tree.ray_cast(start, Vector(ray), 0.045)[0] is None:
                    open_ = True
                    break
            if open_:
                break
        keep_[i] = open_
    return keep_


def weld(places, normals, *more):
    """Joins corners that are alike. Returns which corners stay, and the triangles."""
    rows = np.concatenate([np.round(places * 20000), np.round(normals * 120), *[np.round(np.asarray(m, float).reshape(len(places), -1) * 8192) for m in more]], 1).astype(np.int64)
    _, first, back = np.unique(rows, axis=0, return_index=True, return_inverse=True)
    return first, back.reshape(-1, 3)


def build_mesh(name, places, faces, normals, slots, materials, uv=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(places.tolist(), [], faces.tolist())
    for material in materials:
        mesh.materials.append(bpy.data.materials[material])
    mesh.polygons.foreach_set("material_index", slots.astype(np.int32))
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    if uv is not None:
        layer = mesh.uv_layers.new(name="light")
        layer.data.foreach_set("uv", uv[faces.reshape(-1)].reshape(-1).astype(np.float32))
    mesh.normals_split_custom_set_from_vertices(normals.tolist())
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def main(source, out):
    bpy.ops.wm.open_mainfile(filepath=source)
    scene = bpy.context.scene
    # The board and the desk stand on their own feet: thin out what is finer than the page needs.
    for thing in [t for t in scene.objects if t.type == "MESH"]:
        own, over = thing, top_of(thing).name
        inside = own
        while inside and inside.name != "seat":
            inside = inside.parent
        name = "seat" if inside else re.sub(r"-\d+$", "", over)
        share = THIN.get(name)
        if share and share < 1 and len(thing.data.polygons) > 120:
            modifier = thing.modifiers.new("thin", "DECIMATE")
            modifier.ratio = share
            settle(thing)
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()

    everything_p, everything_f = [], []
    items = []
    for thing in [t for t in scene.objects if t.type == "MESH"]:
        p, n, uv, slots, names, has_uv = corners(thing, graph)
        over = top_of(thing).name
        inside = thing
        moves = None
        while inside:
            if inside.name in MOVES or inside.name == "seat" or inside.name.split(".")[0] == "lid":
                moves = "chair-seat" if inside.name == "seat" else ("laptop-lid" if inside.name.split(".")[0] == "lid" else inside.name)
                break
            inside = inside.parent
        # The lids of the laptops that stay on the desk do not move.
        if inside and inside.name.split(".")[0] == "lid" and over != "laptop":
            moves = None
        if moves is None and over == "laptop":
            moves = "laptop"
        if moves is None and over.startswith("pendant"):
            moves = "pendant"
        if moves is None and thing.name == "globe":
            moves = "globe"
        home = over in BIG_FROM_HOME or thing.name.split(".")[0] in ()
        size = None
        if thing.name == "ceiling":
            # It goes for some of the light, so it is a thing of its own, with points to hold its light.
            moves = "ceiling"
            steps_x, steps_z = 28, 24
            gx, gz = np.meshgrid(np.linspace(LEFT, RIGHT, steps_x + 1), np.linspace(BACK, FRONT, steps_z + 1), indexing="ij")
            sheet = np.stack([gx, -gz, np.full_like(gx, HEIGHT)], -1)
            quads = [(sheet[i, j], sheet[i + 1, j], sheet[i + 1, j + 1], sheet[i, j + 1]) for i in range(steps_x) for j in range(steps_z)]
            p = np.array([q[k] for q in quads for k in (0, 1, 2, 0, 2, 3)], np.float32)
            n = np.tile(np.array([0, 0, -1], np.float32), (len(p), 1))
            uv, slots = np.zeros((len(p), 2), np.float32), np.zeros(len(p) // 3, np.int32)
        if moves is None:
            if over in BIG_FROM_HOME:
                size = BIG_FROM_HOME[over]
            else:
                for pattern, value in BIG:
                    if re.match(pattern, thing.name):
                        size = value
                        break
        surface = thing.get("surface")
        if surface == "wood":
            low, high = p.min(0), p.max(0)
            uv = grain(p, n, int(np.argmax(high - low)))
        elif surface in ("cane", "stripe", "jute"):
            uv = grain(p, n, 2)
        items.append({"name": thing.name, "p": p, "n": n, "uv": uv, "slots": slots, "materials": names, "group": thing.get("group", "core"), "surface": surface or ("picture" if has_uv else ""), "size": size, "moves": moves})
        # What stands behind glass can still be seen.
        if surface != "glass":
            offset = sum(len(a) for a in everything_p)
            everything_p.append(p)
            everything_f.append(np.arange(len(p)).reshape(-1, 3) + offset)
    tree = BVHTree.FromPolygons(np.concatenate(everything_p).tolist(), np.concatenate(everything_f).tolist())

    # Where the moving parts turn.
    pivots = {}
    for thing in scene.objects:
        name = "chair-seat" if thing.name == "seat" else ("laptop-lid" if thing.name.split(".")[0] == "lid" else thing.name)
        if name in (*MOVES, "laptop-lid", "chair-seat", "globe") and (name != "laptop-lid" or top_of(thing).name == "laptop"):
            pivots[name] = np.array(thing.matrix_world).tolist()

    materials = sorted({m for item in items for m in item["materials"]})
    groups = sorted({item["group"] for item in items})
    surfaces = sorted({item["surface"] for item in items})
    classes = {"big": [], "small": []}
    for item in items:
        if item["moves"]:
            classes.setdefault(f"move:{item['moves']}", []).append(item)
        else:
            classes["big" if item["size"] else "small"].append(item)

    made = {}
    for kind, members in classes.items():
        p = np.concatenate([m["p"] for m in members])
        n = np.concatenate([m["n"] for m in members])
        uv = np.concatenate([m["uv"] for m in members])
        slot = np.concatenate([np.array([materials.index(name) for name in m["materials"]])[m["slots"]] for m in members])
        group = np.concatenate([np.full(len(m["slots"]), groups.index(m["group"])) for m in members])
        surface = np.concatenate([np.full(len(m["slots"]), surfaces.index(m["surface"])) for m in members])
        size = np.concatenate([np.full(len(m["slots"]), m["size"] or 1.0) for m in members])
        # Triangles without an area only cause trouble.
        t = p.reshape(-1, 3, 3)
        fine = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) > 1e-10
        if kind in ("big", "small"):
            fine &= seen(p, n, tree)
        c = np.repeat(fine, 3)
        p, n, uv, slot, group, surface, size = p[c], n[c], uv[c], slot[fine], group[fine], surface[fine], size[fine]
        code = np.repeat(np.stack([slot, group, surface], 1), 3, axis=0)
        first, faces = weld(p, n, uv, code / 8192)
        print(f"{kind:18} {len(faces):7} triangles {len(first):7} points")
        made[kind] = {"p": p[first], "n": n[first], "uv": uv[first], "faces": faces, "slot": slot, "group": group, "surface": surface, "size": size, "code": code[first]}

    big = made["big"]
    scaled = big["p"].copy()
    weight = np.ones(len(scaled))
    weight[big["faces"].reshape(-1)] = np.repeat(big["size"], 3)
    scaled = scaled * weight[:, None]
    atlas = xatlas.Atlas()
    atlas.add_mesh(scaled.astype(np.float32), big["faces"].astype(np.uint32), big["n"].astype(np.float32))
    charts = xatlas.ChartOptions()
    charts.max_cost = 6.0
    charts.normal_seam_weight = 3.0
    packing = xatlas.PackOptions()
    packing.resolution = MAP
    packing.padding = 3
    packing.bilinear = True
    packing.rotate_charts = True
    packing.texels_per_unit = 0
    # The largest scale at which everything still fits on one sheet.
    low, high, best = 40.0, 160.0, None
    for _ in range(7):
        packing.texels_per_unit = (low + high) / 2
        atlas.generate(charts, packing) if best is None and _ == 0 else atlas.generate(charts, packing)
        if atlas.atlas_count == 1 and atlas.height <= MAP and atlas.width <= MAP:
            best = packing.texels_per_unit
            low = best
        else:
            high = packing.texels_per_unit
    packing.texels_per_unit = best
    atlas.generate(charts, packing)
    print("light map", atlas.width, "x", atlas.height, "charts", atlas.chart_count, "texels a metre", round(best, 1), "used", round(atlas.utilization, 3))
    back, faces, sheet = atlas[0]
    sheet = np.asarray(sheet, np.float32) * np.array([atlas.width, atlas.height], np.float32) / MAP

    np.savez_compressed(out.replace(".blend", ".npz"), pivots=json.dumps(pivots), materials=materials, groups=groups, surfaces=surfaces, sheet=sheet, big_faces=faces, **{f"{kind}/{key}": value for kind, data in made.items() for key, value in ({**data, "p": data["p"][back], "n": data["n"][back], "uv": data["uv"][back], "code": data["code"][back]} if kind == "big" else data).items()})

    for thing in list(scene.objects):
        if thing.type == "MESH":
            bpy.data.objects.remove(thing)
    build_mesh("big", big["p"][back], np.asarray(faces), big["n"][back], big["slot"], materials, sheet)
    for kind, data in made.items():
        if kind != "big":
            build_mesh(kind, data["p"], data["faces"], data["n"], data["slot"], materials)
    bpy.ops.wm.save_as_mainfile(filepath=out)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
