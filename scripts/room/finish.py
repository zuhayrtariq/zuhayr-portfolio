"""Turns the gathered room and its baked light into the files that the page loads.

python finish.py gathered.blend light folder"""

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

from kit import *
from bake import GRID, LIGHTS, MAP
from model import ARCHES, BOOKS, CHAIR, COLOURS, DESK, DOOR, FRAMES, HEIGHT, PENDANT, PLAYER, SEAT, SHELF, SIDEBOARD, SIGN, TABLE, WINDOW, window_shapes
from pack import Pack
from textures import SHEETS

BLOCK = 64
#: How finely dark light is stored against bright light.
FINE = 48.0

#: Materials that do more than reflect. src/lib/room/surface.ts has the same names.
GLOWS = ["none", "bulb", "shade", "deskBulb", "letters", "halo", "led", "cut", "leaf", "inside", "glass", "tea"]

#: The leather of the chair, as in src/lib/desk/colours.ts.
LEATHER = "#444349"
#: Light above this is only found right beside a lamp, which glows anyway.
MOST = 6.0

#: The prints on the walls that the page draws itself, with their size in metres.
BORDER = 0.026


def prints():
    sizes = {name: (w - 2 * BORDER, h - 2 * BORDER) for name, (_, _, w, h) in FRAMES.items()}
    sizes["poster"] = (0.86 - 0.048, 1.18 - 0.048)
    sizes["dervish"] = (0.56 - 0.036, 0.84 - 0.036)
    sizes["board"] = (0.94 - 0.06, 0.7 - 0.06)
    sizes["clock"] = (0.3, 0.3)
    return sizes


def lay_out(sizes, wide=2048, scale=700):
    """Places the prints on one sheet, in rows."""
    spots, x, y, row = {}, 0, 0, 0
    for name, (w, h) in sorted(sizes.items(), key=lambda item: -item[1][1]):
        pw, ph = round(w * scale), round(h * scale)
        if x + pw > wide:
            x, y, row = 0, y + row + 8, 0
        spots[name] = [x, y, pw, ph]
        x += pw + 8
        row = max(row, ph)
    assert y + row <= wide, (y + row)
    return spots


def spot_on_curve(index):
    """Where a point's light is kept: along a curve that never jumps, so that points beside each other stay so."""
    index = np.asarray(index).copy()
    x, y = np.zeros_like(index), np.zeros_like(index)
    s = 1
    while s < BLOCK:
        rx = 1 & (index // 2)
        ry = 1 & (index ^ rx)
        flip = ry == 0
        mirror = flip & (rx == 1)
        x[mirror], y[mirror] = s - 1 - x[mirror], s - 1 - y[mirror]
        x[flip], y[flip] = y[flip], x[flip].copy()
        x += s * rx
        y += s * ry
        index //= 4
        s *= 2
    return x, y


def denoise(image):
    import pyoidn

    source, result = np.ascontiguousarray(image, np.float32), np.zeros_like(image, np.float32)
    with pyoidn.Device() as device:
        device.commit()
        with pyoidn.Filter(device, pyoidn.OIDN_FILTER_TYPE_RT_LIGHTMAP) as work:
            work.set_image(pyoidn.OIDN_IMAGE_COLOR, source, pyoidn.OIDN_FORMAT_FLOAT3)
            work.set_image(pyoidn.OIDN_IMAGE_OUTPUT, result, pyoidn.OIDN_FORMAT_FLOAT3)
            work.commit()
            work.execute()
        assert not device.get_error()
    return np.maximum(result, 0)


def covered(sheet, faces):
    """Which texels of the light map belong to something."""
    big = 4
    image = Image.new("L", (MAP * big, MAP * big), 0)
    draw = ImageDraw.Draw(image)
    points = sheet * MAP * big
    for a, b, c in faces:
        draw.polygon([tuple(points[a]), tuple(points[b]), tuple(points[c])], fill=255)
    share = np.asarray(image, np.float32).reshape(MAP, big, MAP, big).mean((1, 3)) / 255
    return share > 0.4


def spread(image, mask):
    """Fills the empty texels with the nearest full one."""
    near = distance_transform_edt(~mask, return_distances=False, return_indices=True)
    return image[near[0], near[1]]


def calm(tree_links, values):
    """Takes the noise out of light that is kept at points: each one listens to its neighbours that face the same way."""
    near, share = tree_links
    for _ in range(2):
        values = (values[near] * share[..., None]).sum(1)
    return values


def neighbours(places, normals, reach=0.022, count=10):
    far, near = cKDTree(places).query(places, k=count)
    same = np.clip((normals[near] * normals[:, None]).sum(-1), 0, 1) ** 12
    share = np.exp(-((far / reach) ** 2)) * same + 1e-6
    share[:, 0] += 0.35
    return near, share / share.sum(1, keepdims=True)


#: The size of the squares that say where something stands on the floor.
CELL = 0.05


def walkable(data, groups):
    """A map of the floor: 1 where something stands that a person would walk into."""
    wide, deep = round(6 / CELL), round(5 / CELL)
    out = np.zeros((deep, wide), np.uint8)
    for kind in ("big", "small", "move:chair-seat", "move:laptop"):
        faces = data["big_faces"] if kind == "big" else data[f"{kind}/faces"]
        p = stand(data[f"{kind}/p"])[faces.astype(int)]
        inside = np.isin(np.array(groups)[data[f"{kind}/group"]], ["core", "chair"])
        high = (p[:, :, 1].max(1) > 0.06) & (p[:, :, 1].min(1) < 1.25)
        for a, b, c in p[inside & high]:
            steps = max(1, int(np.ceil(max(np.linalg.norm(b - a), np.linalg.norm(c - a), np.linalg.norm(c - b)) / (CELL * 0.6))))
            i, j = np.meshgrid(np.arange(steps + 1), np.arange(steps + 1))
            own = i + j <= steps
            u, v = i[own] / steps, j[own] / steps
            q = a + np.outer(u, b - a) + np.outer(v, c - a)
            q = q[(q[:, 1] > 0.06) & (q[:, 1] < 1.25)]
            x, z = np.floor((q[:, 0] + 3) / CELL).astype(int), np.floor((q[:, 2] + 2.5) / CELL).astype(int)
            fine = (x >= 0) & (x < wide) & (z >= 0) & (z < deep)
            out[z[fine], x[fine]] = 1
    return out


def morton(points):
    low, high = points.min(0), points.max(0)
    cells = np.clip((points - low) / np.maximum(high - low, 1e-6) * 1023, 0, 1023).astype(np.int64)
    code = np.zeros(len(points), np.int64)
    for bit in range(10):
        for axis in range(3):
            code |= ((cells[:, axis] >> bit) & 1) << (bit * 3 + axis)
    return code


def stand(values):
    """From Blender's axes to those of three.js."""
    return np.stack([values[:, 0], values[:, 2], -values[:, 1]], 1)


def materials_of(names):
    """The colour, the roughness and the metalness of each material."""
    found = {}
    for name in names:
        material = bpy.data.materials.get(name)
        node = material.node_tree.nodes.get("Principled BSDF") if material and material.node_tree else None
        if name.split(".")[0] == "leather":
            # Its colour is painted on the points of the chair, which the material does not say.
            found[name] = [LEATHER, 0.52, 0.0]
        elif "color" in (material or {}):
            found[name] = [material["color"], float(material["rough"]), float(material["metal"])]
        elif node:
            value = list(node.inputs["Base Color"].default_value)[:3]
            srgb = [12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055 for c in value]
            hexa = "#" + "".join(f"{round(np.clip(c, 0, 1) * 255):02x}" for c in srgb)
            found[name] = [hexa, round(node.inputs["Roughness"].default_value, 3), round(node.inputs["Metallic"].default_value, 3)]
        else:
            found[name] = ["#808080", 0.6, 0.0]
    return found


def dress(material, surface, look):
    """What the page needs to know to draw a material on a kind of surface."""
    color, rough, metal = look
    name = material.split(".")[0]
    sheet, scale, glow = "plain", 1.0, "none"
    if surface == "wood":
        sheet, scale = "wood", 1 / 0.9
    elif surface in ("cane", "stripe", "ajrak", "blockprint"):
        sheet, scale = surface, {"cane": 1 / 0.075, "stripe": 1 / 0.36}.get(surface, 1.0)
        color = "#ffffff" if surface in ("ajrak", "blockprint") else color
        if surface == "blockprint":
            scale = 1.4
    elif name in ("wall", "dado", "ceiling"):
        sheet, scale = "plaster", 1 / 1.3
    elif name.startswith("suitcase-picture"):
        sheet, color = "stickers", "#ffffff"
    elif name.startswith("chair-picture"):
        sheet, color = "badge", "#ffffff"
    elif name in ("velvet", "pink", "jute", "shade") and surface in ("picture", ""):
        sheet, scale = "weave", 6.0
    if surface == "record":
        sheet = "record"
    glow = {"bulb": "bulb", "shade": "shade", "desk-lamp-flat-5": "deskBulb", "led": "led", "cut": "cut", "sign-light": "halo", "glass": "glass", "tea": "tea"}.get(name, "none")
    if surface == "leaf":
        glow = "leaf"
    return {"color": color, "rough": rough, "metal": metal, "sheet": SHEETS.index(sheet), "scale": scale, "glow": GLOWS.index(glow)}


def main(source, light, folder):
    bpy.ops.wm.open_mainfile(filepath=source)
    data = np.load(source.replace(".blend", ".npz"), allow_pickle=True)
    light, folder = Path(light), Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    materials, groups, surfaces = ([str(n) for n in data[k]] for k in ("materials", "groups", "surfaces"))
    looks = materials_of(materials)
    pack = Pack()
    palette, known = [], {}

    def tones(slots, kinds, extra=None):
        """The place in the palette of each pair of a material and a surface."""
        out = np.zeros(len(slots), int)
        for i, key in enumerate(zip(slots, kinds, extra if extra is not None else [None] * len(slots))):
            if key not in known:
                known[key] = len(palette)
                entry = dress(materials[key[0]], surfaces[key[1]], looks[materials[key[0]]])
                if key[2]:
                    entry["glow"] = GLOWS.index(key[2])
                entry["name"] = materials[key[0]]
                palette.append(entry)
            out[i] = known[key]
        return out

    layout = lay_out(prints())
    pack.about["prints"] = layout
    pack.about["printSize"] = {name: [round(w, 4), round(h, 4)] for name, (w, h) in prints().items()}

    def flat(uv, places, normals, code):
        """Picture coordinates, from the top of a picture down, and walls laid out in metres."""
        uv = uv.copy()
        kinds = np.array(surfaces)[code[:, 2].astype(int)]
        names = np.array(materials)[code[:, 0].astype(int)]
        for wall in ("wall", "dado", "ceiling"):
            own = names == wall
            across = np.where(np.abs(normals[own, 0]) > 0.5, places[own, 2], places[own, 0])
            up = np.where(np.abs(normals[own, 1]) > 0.7, places[own, 2], places[own, 1])
            uv[own] = np.stack([across, up], 1)
        pictures = np.isin(kinds, ["picture", "ajrak", "blockprint"])
        uv[pictures, 1] = 1 - uv[pictures, 1]
        # The stickers of the suitcase stand below each other on one sheet, in the order they were made.
        stickers = sorted(name for name in materials if name.startswith("suitcase-picture"))
        for i, name in enumerate(stickers):
            own = names == name
            uv[own, 1] = (i + uv[own, 1]) / len(stickers)
        for kind in surfaces:
            name = kind[6:] if kind.startswith("print:") else kind
            own = kinds == kind
            if name not in layout or not own.any():
                continue
            # A print fills its frame, so its picture follows from where each corner hangs.
            low, high = places[own].min(0), places[own].max(0)
            size = np.maximum(high - low, 1e-6)
            # Flat against a wall, and read from the middle of the room.
            flat_way = 0 if size[0] < size[2] else 2
            along = 2 - flat_way
            across = (places[own, along] - low[along]) / size[along]
            if (low[flat_way] > 0) == (flat_way == 2):
                across = 1 - across
            down = (high[1] - places[own, 1]) / size[1]
            x, y, w, h = layout[name]
            uv[own] = np.stack([(x + across * w) / 2048, (y + down * h) / 2048], 1)
        return uv

    # ------------------------------------------------------------ big surfaces, in the order of their groups
    room_low, room_high = np.array([-3.4, -0.2, -4.2]), np.array([3.4, 3.1, 2.8])
    places, normals = stand(data["big/p"]), stand(data["big/n"])
    faces, sheet = data["big_faces"].astype(int), data["sheet"]
    code = data["big/code"]
    slot, group, kind = data["big/slot"], data["big/group"], data["big/surface"]
    # What lies on the floor is drawn by its own shader, and the prints by another.
    material_names = np.array(materials)[slot]
    kind_names = np.array(surfaces)[kind]
    special = np.zeros(len(faces), int)
    special[(material_names == "floor") & (np.array(groups)[group] == "core") | np.char.startswith(material_names.astype(str), "rug") | (material_names == "jute")] = 1
    special[np.char.startswith(kind_names.astype(str), "print:") | (kind_names == "clock")] = 2
    order = np.lexsort((morton(places[faces].mean(1)), special, group))
    faces, slot, group, kind, special = faces[order], slot[order], group[order], kind[order], special[order]
    tone_of_face = tones(slot, kind)
    tone = np.zeros(len(places), int)
    tone[faces.reshape(-1)] = np.repeat(tone_of_face, 3)
    uv = flat(data["big/uv"], places, normals, code)
    # A floor has three kinds of ground: chips, the rug, and the round one.
    names_at = np.array(materials)[code[:, 0].astype(int)]
    ground = np.select([names_at == "rug-picture-0", names_at == "jute", names_at == "rugLine"], [1, 2, 3], 0)
    span = [uv.min(0), uv.max(0)]
    pack.mesh("big", places, faces, normals, room_low, room_high, tone=(tone, "u8"), uv=(uv, "u16", *span), light=(np.clip(sheet, 0, 1), "u16", 0, 1), ground=(ground, "u8"))
    runs = []
    for key in sorted(set(zip(group.tolist(), special.tolist()))):
        own = np.flatnonzero((group == key[0]) & (special == key[1]))
        assert own[-1] - own[0] + 1 == len(own)
        runs.append([groups[key[0]], ["plain", "floor", "print"][key[1]], int(own[0] * 3), int(len(own) * 3)])
    pack.about["big"] = runs

    # ------------------------------------------------------------ small things: their light is kept at their points
    places, normals = stand(data["small/p"]), stand(data["small/n"])
    faces, slot, group, kind, code = data["small/faces"].astype(int), data["small/slot"], data["small/group"], data["small/surface"], data["small/code"]
    names_at = np.array(materials)[slot]
    is_screen = np.array(["-flat-" in n and "desk-lamp" not in n and n != "laptop-flat-6" for n in names_at])
    screens = {}
    for name in sorted(set(names_at[is_screen])):
        own = faces[names_at == name]
        used = np.unique(own)
        p, n, t = places[used], normals[used].mean(0), data["small/uv"][used]
        # Every screen is a rounded sheet: its middle, its two directions, and its size.
        a = np.linalg.lstsq(np.c_[t, np.ones(len(t))], p, rcond=None)[0]
        screens[name.rsplit("-flat-", 1)[0]] = {"corner": np.round(a[2], 5).tolist(), "right": np.round(a[0], 5).tolist(), "up": np.round(a[1], 5).tolist(), "front": np.round(n / np.linalg.norm(n), 5).tolist()}
    pack.about["screens"] = screens
    glass = np.isin(names_at, ["glass"])
    keep_ = ~is_screen
    faces, slot, group, kind, glass = faces[keep_], slot[keep_], group[keep_], kind[keep_], glass[keep_]
    order = np.lexsort((morton(places[faces].mean(1)), glass, group))
    faces, slot, group, kind, glass = faces[order], slot[order], group[order], kind[order], glass[order]
    tone = np.zeros(len(places), int)
    tone[faces.reshape(-1)] = np.repeat(tones(slot, kind), 3)
    uv = flat(data["small/uv"], places, normals, code)
    # More points than one index can count: two halves.
    runs, meshes = [], []
    start, part = 0, 0
    cuts = [0]
    seen_points = set()
    for i, face in enumerate(faces):
        new = [q for q in face.tolist() if q not in seen_points]
        if len(seen_points) + len(new) > 65000:
            cuts.append(i)
            seen_points = set(face.tolist())
        else:
            seen_points.update(new)
    cuts.append(len(faces))
    offset, small_points = 0, []
    for part, (a, b) in enumerate(zip(cuts, cuts[1:])):
        own = faces[a:b]
        uses = np.unique(own.reshape(-1), return_index=True)
        points = uses[0][np.argsort(uses[1])]
        count = pack.mesh(f"small{part}", places, own, normals, room_low, room_high, tone=(tone, "u8"), uv=(uv, "u16", uv.min(0), uv.max(0)))
        assert count == len(points)
        small_points.append(points)
        for key in sorted(set(zip(group[a:b].tolist(), glass[a:b].tolist()))):
            which = np.flatnonzero((group[a:b] == key[0]) & (glass[a:b] == key[1]))
            runs.append([groups[key[0]], "glass" if key[1] else "plain", int(which[0] * 3), int(len(which) * 3), part])
        meshes.append({"first": offset, "count": count})
        offset += count
    small_points = np.concatenate(small_points)
    pack.about["small"], pack.about["smallParts"] = runs, meshes

    # ------------------------------------------------------------ the ceiling, and what moves
    ceiling_p, ceiling_n, ceiling_f = stand(data["move:ceiling/p"]), stand(data["move:ceiling/n"]), data["move:ceiling/faces"].astype(int)
    uses = np.unique(ceiling_f.reshape(-1), return_index=True)
    ceiling_points = uses[0][np.argsort(uses[1])]
    pack.mesh("ceiling", ceiling_p, ceiling_f, ceiling_n, room_low, room_high)
    pack.about["ceiling"] = {"first": offset, "count": len(ceiling_points)}
    offset += len(ceiling_points)
    pivots = json.loads(str(data["pivots"]))
    moves = {}
    for key in sorted(k[:-2] for k in data.files if k.startswith("move:") and k.endswith("/p")):
        name = key[5:]
        if name == "ceiling" or name.startswith("book-"):
            continue
        p, n, f = stand(data[f"{key}/p"]), stand(data[f"{key}/n"]), data[f"{key}/faces"].astype(int)
        slot, kind, code = data[f"{key}/slot"], data[f"{key}/surface"], data[f"{key}/code"]
        extra = None
        if name == "pendant":
            # The inside of the shade is lit by its own bulb.
            middle = p[f].mean(1) - np.array([PENDANT["x"], 0, PENDANT["z"]])
            facing = n[f].mean(1)
            inward = (middle[:, 0] * facing[:, 0] + middle[:, 2] * facing[:, 2]) < 0
            under = (np.array(materials)[slot] == "crimson") & (inward | (facing[:, 1] < -0.3))
            extra = np.where(under, "inside", None)
        tone = np.zeros(len(p), int)
        face_tones = tones(slot, kind, extra)
        tone[f.reshape(-1)] = np.repeat(face_tones, 3)
        screen = np.array(["-flat-" in materials[s] for s in slot])
        uv = flat(data[f"{key}/uv"], p, n, code)
        if screen.any():
            used = np.unique(f[screen])
            t = data[f"{key}/uv"][used]
            a = np.linalg.lstsq(np.c_[t, np.ones(len(t))], p[used], rcond=None)[0]
            m = n[used].mean(0)
            pack.about["screens"][name] = {"corner": np.round(a[2], 5).tolist(), "right": np.round(a[0], 5).tolist(), "up": np.round(a[1], 5).tolist(), "front": np.round(m / np.linalg.norm(m), 5).tolist()}
            f = f[~screen]
        shade = np.load(light / f"shade-{name}.npy")
        low, high = p.min(0) - 0.001, p.max(0) + 0.001
        pack.mesh(name, p, f, n, low, high, tone=(tone, "u8"), uv=(uv, "u16", uv.min(0), uv.max(0) + 1e-5), shade=(np.clip(shade, 0, 1), "u8", 0, 1))
        pivot = pivots.get(name)
        if pivot:
            m = np.array(pivot)
            spot = [m[0][3], m[2][3], -m[1][3]]
            axis = m[:3, 0] / np.linalg.norm(m[:3, 0])
            axis = [axis[0], axis[2], -axis[1]]
        else:
            spot, axis = ([PENDANT["x"], HEIGHT, PENDANT["z"]] if name == "pendant" else [0, 0, 0]), [1, 0, 0]
        moves[name] = {"at": np.round(spot, 5).tolist(), "axis": np.round(axis, 5).tolist()}
    pack.about["moves"] = moves
    pack.about["palette"] = palette

    # ------------------------------------------------------------ where people can walk
    pack.table("walk", walkable(data, groups).reshape(-1, 1), "u8")
    pack.about["walk"] = {"cell": CELL, "low": [-3.0, -2.5], "count": [round(6 / CELL), round(5 / CELL)]}

    # ------------------------------------------------------------ light
    mask = covered(data["sheet"], data["big_faces"].astype(int))
    rows = math.ceil(offset / (BLOCK * MAP)) * BLOCK
    spots = np.arange(offset)
    x, y = spot_on_curve(spots % (BLOCK * BLOCK))
    block = spots // (BLOCK * BLOCK)
    x += block % (MAP // BLOCK) * BLOCK
    y += block // (MAP // BLOCK) * BLOCK
    small_p, small_n = stand(data["small/p"])[small_points], stand(data["small/n"])[small_points]
    links = neighbours(small_p, small_n)
    pack.about["map"] = [MAP, MAP + rows]
    pack.about["fine"] = FINE
    pack.about["lights"] = {}
    grid_values = {}
    for name in LIGHTS:
        if not (light / f"{name}-map.npy").exists():
            print("no light yet:", name)
            continue
        image = np.load(light / f"{name}-map.npy").astype(np.float32)
        image = spread(np.nan_to_num(image), mask)
        image = spread(denoise(image), mask)
        points = calm(links, np.nan_to_num(np.load(light / f"{name}-small.npy").astype(np.float32))[small_points])
        above = light / f"{name}-ceiling.npy"
        top = np.load(above).astype(np.float32)[ceiling_points] if above.exists() else np.zeros((len(ceiling_points), 3), np.float32)
        points = np.concatenate([points, top])
        whole = np.zeros((MAP + rows, MAP, 3), np.float32)
        whole[:MAP] = image
        whole[MAP + y, x] = points
        most = float(np.percentile(np.concatenate([image[mask], points]).max(1), 99.93))
        most = min(most, MOST)
        kept = np.log2(1 + FINE * np.clip(whole, 0, most)) / math.log2(1 + FINE * most)
        path = folder / f"light-{name}.webp"
        Image.fromarray(np.round(kept * 255).astype(np.uint8)).save(path, quality=88, method=6)
        pack.about["lights"][name] = round(most, 5)
        grid_values[name] = np.load(light / f"{name}-grid.npy").astype(np.float32)
        print(name, "highest", round(most, 3), round(path.stat().st_size / 1024), "KB")

    # ------------------------------------------------------------ the cubes: those inside of something copy their neighbours
    count = GRID["count"]
    total = sum(v / max(pack.about["lights"][k], 1e-3) for k, v in grid_values.items()).reshape(-1, 6, 3).mean(2)
    spots = np.stack(np.meshgrid(*[np.linspace(GRID["low"][i], GRID["high"][i], count[i]) for i in range(3)], indexing="ij"), -1).reshape(-1, 3)
    bad = (total < 0.004).sum(1) >= 2
    far, near = cKDTree(spots[~bad]).query(spots[bad], k=4)
    print("cubes", len(spots), "inside something", int(bad.sum()))
    cubes = []
    for name, value in grid_values.items():
        v = value.reshape(-1, 6, 3)
        share = 1 / (far + 1e-3) ** 2
        v[bad] = (v[~bad][near] * share[..., None, None]).sum(1) / share.sum(1)[:, None, None]
        most = pack.about["lights"][name]
        kept = np.log2(1 + FINE * np.clip(v, 0, most)) / math.log2(1 + FINE * most)
        cubes.append(np.round(kept * 255).reshape(-1, 18))
    pack.table("cubes", np.concatenate(cubes), "u8")
    pack.about["grid"] = {**{k: list(GRID[k]) for k in GRID}, "lights": list(grid_values)}

    # ------------------------------------------------------------ the window as the sun sees it
    arch, _, screen = window_shapes()
    wide, high, per = 2.7, 1.68, 380

    def outline(shapes):
        """The arches side by side, as light on dark: across the room's depth, and up from the sill."""
        image = Image.new("L", (round(wide * per), round(high * per)), 0)
        for z in ARCHES:
            for polygon in polygons_of(shapes):
                layer = Image.new("L", image.size, 0)
                pen = ImageDraw.Draw(layer)
                for ring, tone in [(polygon.exterior, 255), *[(inner, 0) for inner in polygon.interiors]]:
                    pen.polygon([((wide / 2 + px + z - WINDOW["middle"]) * per, (high - py) * per) for px, py in ring.coords], fill=tone)
                image.paste(255, (0, 0), layer)
        return image

    opening = outline(arch)
    holes = outline(arch.buffer(-0.036).difference(screen))
    size = (1024, 512)
    cookie = Image.merge("RGB", (holes.resize(size, Image.BOX), opening.resize(size, Image.BOX), Image.new("L", size, 0)))
    cookie.save(folder / "window.webp", lossless=True)
    print("window", round((folder / "window.webp").stat().st_size / 1024), "KB")
    pack.about["window"] = {"wide": wide, "high": high, "middle": WINDOW["middle"], "sill": WINDOW["sill"], "deep": WINDOW["deep"], "arches": ARCHES, "width": WINDOW["width"], "spring": WINDOW["spring"], "rise": WINDOW["rise"]}
    pack.about["places"] = {
        "desk": DESK, "chair": CHAIR, "door": DOOR, "table": TABLE, "player": PLAYER, "shelf": SHELF, "seat": SEAT, "pendant": PENDANT, "sideboard": SIDEBOARD, "sign": SIGN,
        "books": [[t, h, c] for t, h, c in BOOKS], "frames": {k: list(v) for k, v in FRAMES.items()},
    }
    pack.about["colours"] = COLOURS
    print("room", round(pack.write(folder / "room.bin") / 1024), "KB,", len(palette), "tones")


if __name__ == "__main__":
    main(*sys.argv[1:4])
