"""Works out how each light falls in the room, with Cycles, and stores every light on its own.

python bake.py gathered.blend folder samples [light ...]

The page adds the lights up again, each as strong and in the colour that the hour asks for."""

import sys
import time
from pathlib import Path

import numpy as np

from kit import *
from model import BACK, DESK, DOOR, FRONT, HEIGHT, LEFT, PENDANT, RIGHT, SEAT, SIGN, WINDOW, ARCHES

MAP = 1024

#: The way that sunlight travels, in the afternoon and shortly before sunset. src/lib/room/hours.ts has the same.
SUNS = {"noon": (1.0, -0.62, -0.28), "dusk": (1.0, -0.27, -0.33)}

#: Where the light of people and moving things is measured: a grid of small cubes.
GRID = {"low": (-2.76, 0.08, -2.3), "high": (2.76, 2.0, 2.3), "count": (13, 5, 11)}

LIGHTS = ["dome", "window", "noon", "dusk", "pendant", "stand", "desk", "screens", "sign", "hall"]


def plain(material):
    """Only the colour of a material counts for light that is passed on."""
    color = [*linear(material.get("color", "#ffffff"))] if "color" in material else None
    tree = material.node_tree
    old = tree.nodes.get("Principled BSDF")
    if color is None and old:
        link = old.inputs["Base Color"].links
        if link:
            source = link[0].from_node
            image = getattr(source, "image", None)
            color = list(np.array(image.pixels[:]).reshape(-1, 4)[::97, :3].mean(0)) if image else [0.5, 0.5, 0.5]
        else:
            color = list(old.inputs["Base Color"].default_value)[:3]
    color = color or [0.6, 0.6, 0.6]
    tree.nodes.clear()
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    face = tree.nodes.new("ShaderNodeBsdfDiffuse")
    face.inputs["Color"].default_value = [min(0.92, c) for c in color] + [1]
    last = face.outputs[0]
    name = material.name
    if name.startswith("shade"):
        # A lampshade of cloth lets part of the light through.
        through = tree.nodes.new("ShaderNodeBsdfTranslucent")
        through.inputs["Color"].default_value = [0.95, 0.72, 0.7, 1]
        mix = tree.nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = 0.5
        tree.links.new(face.outputs[0], mix.inputs[1])
        tree.links.new(through.outputs[0], mix.inputs[2])
        last = mix.outputs[0]
    if name in ("glass", "bulb") or name.startswith("desk-lamp-flat"):
        last = tree.nodes.new("ShaderNodeBsdfTransparent").outputs[0]
    tree.links.new(last, out.inputs[0])


def probes():
    """The cubes. Nothing sees them, and they see everything."""
    low, high, count = (np.array(GRID[k], float) for k in ("low", "high", "count"))
    spots = np.stack(np.meshgrid(*[np.linspace(low[i], high[i], int(count[i])) for i in range(3)], indexing="ij"), -1).reshape(-1, 3)
    ways = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float)
    places, faces, half = [], [], 0.004
    for spot in spots:
        for way in ways:
            a = np.roll(way, 1)
            b = np.cross(way, a)
            start = len(places)
            for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                q = spot + way * half + (a * s + b * t) * half
                places.append([q[0], -q[2], q[1]])
            faces.append([start, start + 1, start + 2, start + 3])
    mesh = bpy.data.meshes.new("probes")
    mesh.from_pydata(places, [], faces)
    mesh.materials.append(bpy.data.materials["wall"])
    thing = bpy.data.objects.new("probes", mesh)
    bpy.context.scene.collection.objects.link(thing)
    for way in ("camera", "diffuse", "glossy", "transmission", "volume_scatter", "shadow"):
        setattr(thing, f"visible_{way}", False)
    return thing


def lamp(name, kind, place, energy, color="#ffffff", **more):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = linear(color)
    for key, value in more.items():
        setattr(data, key, value)
    thing = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(thing)
    thing.location = at(*place)
    thing["lamp"] = True
    return thing


def aim(thing, way):
    thing.rotation_euler = at(*way).to_track_quat("-Z", "Y").to_euler()


def sheet_of_light(name, place, way, width, height, energy, **more):
    thing = lamp(name, "AREA", place, energy, shape="RECTANGLE", size=width, size_y=height, **more)
    turn = at(*way).to_track_quat("-Z", "Z").to_euler()
    thing.rotation_euler = turn
    return thing


def light_up(which):
    """Switches one light on, and says which part of it to keep: all of it, or only what other things pass on."""
    scene = bpy.context.scene
    for thing in [t for t in scene.objects if t.get("lamp")]:
        bpy.data.objects.remove(thing)
    world = scene.world or bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    sky = world.node_tree.nodes["Background"]
    sky.inputs[0].default_value = [1, 1, 1, 1]
    sky.inputs[1].default_value = 0.0
    hidden = {"dome": ["ceiling"], "hall": ["door"]}.get(which, [])
    for thing in scene.objects:
        name = thing.name.replace("move:", "")
        thing.hide_render = name in hidden
    for material in bpy.data.materials:
        if material.name == "sign-light":
            plain(material)
    direct = True
    if which == "dome":
        sky.inputs[1].default_value = 1.0
    elif which == "window":
        sky.inputs[1].default_value = 1.0
        for i, z in enumerate(ARCHES):
            door = sheet_of_light(f"opening-{i}", (LEFT - WINDOW["deep"] - 0.02, WINDOW["sill"] + 0.82, z), (1, 0, 0), WINDOW["width"], 1.66, 1.0)
            door.data.cycles.is_portal = True
    elif which in SUNS:
        sun = lamp("sun", "SUN", (0, 0, 0), math.pi, angle=0.009)
        aim(sun, SUNS[which])
        direct = False
    elif which == "pendant":
        lamp("bulb", "POINT", (PENDANT["x"], PENDANT["y"] + 0.06, PENDANT["z"]), 10 * math.pi, shadow_soft_size=0.04)
    elif which == "stand":
        lamp("bulb", "POINT", (0.93, 1.42, -2.1), 10 * math.pi, shadow_soft_size=0.045)
    elif which == "desk":
        thing = lamp("bulb", "SPOT", (-1.3474, 1.262, -2.2097), 5 * math.pi, shadow_soft_size=0.03, spot_size=math.radians(125), spot_blend=0.6)
        aim(thing, (0.35, -1, 0.35))
    elif which == "screens":
        # The two big ones do the most, and the laptops a little.
        for x, turn, wide, high, y, z, power in ((-0.955, 0.16, 0.58, 0.33, 1.13, -2.1, 3.0), (-0.315, -0.16, 0.58, 0.33, 1.13, -2.1, 3.0)):
            sheet_of_light(f"screen{x}", (x + math.sin(turn) * 0.02, y, z + 0.03), (math.sin(turn), 0, math.cos(turn)), wide, high, power * math.pi)
        sheet_of_light("screen-side", (0.17, 0.86, -2.09), (-0.4, 0.12, 0.9), 0.3, 0.19, 0.7 * math.pi)
        sheet_of_light("screen-far", (-1.45, 0.86, -1.16), (0.89, 0.12, 0.45), 0.3, 0.19, 0.7 * math.pi)
    elif which == "sign":
        material = bpy.data.materials["sign-light"]
        tree = material.node_tree
        tree.nodes.clear()
        glow = tree.nodes.new("ShaderNodeEmission")
        glow.inputs[1].default_value = 12.0
        tree.links.new(glow.outputs[0], tree.nodes.new("ShaderNodeOutputMaterial").inputs[0])
    elif which == "hall":
        lamp("hall", "POINT", (DOOR["x"], 2.3, BACK - 0.85), 12 * math.pi, shadow_soft_size=0.12)
    return direct


def main(source, folder, samples, wanted):
    bpy.ops.wm.open_mainfile(filepath=source)
    scene = bpy.context.scene
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for material in bpy.data.materials:
        if material.node_tree:
            plain(material)
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.max_bounces = 7
    scene.cycles.diffuse_bounces = 6
    scene.cycles.caustics_reflective = scene.cycles.caustics_refractive = False
    scene.cycles.use_adaptive_sampling = False
    scene.render.use_persistent_data = True
    big, small, ceiling, grid = bpy.data.objects["big"], bpy.data.objects["small"], bpy.data.objects["move:ceiling"], probes()
    image = bpy.data.images.new("light", MAP, MAP, float_buffer=True, alpha=True)
    for slot in big.material_slots:
        node = slot.material.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        node.name = "target"
    moving = [t for t in scene.objects if t.name.startswith("move:") and t is not ceiling]
    for thing in (small, grid, ceiling, *moving):
        thing.data.color_attributes.new("light", "FLOAT_COLOR", "POINT")

    def corners_of(thing):
        out = np.empty(len(thing.data.vertices) * 4, np.float32)
        thing.data.color_attributes["light"].data.foreach_get("color", out)
        return out.reshape(-1, 4)[:, :3]

    def bake(thing, kind, parts, target):
        bpy.ops.object.select_all(action="DESELECT")
        thing.select_set(True)
        bpy.context.view_layer.objects.active = thing
        more = {"pass_filter": parts} if parts else {}
        bpy.ops.object.bake(type=kind, target=target, margin=6, margin_type="EXTEND", use_clear=True, **more)

    if "shade" in wanted or not wanted:
        # How open each point of a moving thing is, with nothing else around.
        light_up("dome")
        scene.world.light_settings.distance = 0.22
        scene.cycles.samples = min(samples, 128)
        for thing in scene.objects:
            thing.hide_render = True
        for thing in moving:
            thing.hide_render = False
            bake(thing, "AO", None, "VERTEX_COLORS")
            np.save(folder / f"shade-{thing.name.replace('move:', '')}.npy", corners_of(thing)[:, 0])
            thing.hide_render = True
    for which in wanted or LIGHTS:
        if which == "shade":
            continue
        start = time.time()
        direct = light_up(which)
        for slot in big.material_slots:
            nodes = slot.material.node_tree.nodes
            node = nodes.get("target") or nodes.new("ShaderNodeTexImage")
            node.image, node.name = image, "target"
            nodes.active = node
        parts = {"DIRECT", "INDIRECT"} if direct else {"INDIRECT"}
        scene.cycles.samples = samples
        bake(big, "DIFFUSE", parts, "IMAGE_TEXTURES")
        pixels = np.empty(MAP * MAP * 4, np.float32)
        image.pixels.foreach_get(pixels)
        np.save(folder / f"{which}-map.npy", pixels.reshape(MAP, MAP, 4)[..., :3].astype(np.float16))
        scene.cycles.samples = samples * 2
        bake(small, "DIFFUSE", parts, "VERTEX_COLORS")
        np.save(folder / f"{which}-small.npy", corners_of(small).astype(np.float16))
        if not ceiling.hide_render:
            bake(ceiling, "DIFFUSE", parts, "VERTEX_COLORS")
            np.save(folder / f"{which}-ceiling.npy", corners_of(ceiling).astype(np.float16))
        # People get the sun itself from the page, so the cubes hold only what is passed on.
        scene.cycles.samples = samples * 3
        bake(grid, "DIFFUSE", parts, "VERTEX_COLORS")
        np.save(folder / f"{which}-grid.npy", corners_of(grid).reshape(-1, 4, 3).mean(1).astype(np.float16))
        print(which, round(time.time() - start, 1), "s", "highest", round(float(np.percentile(pixels.reshape(-1, 4)[:, :3], 99.5)), 3), flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4:])
