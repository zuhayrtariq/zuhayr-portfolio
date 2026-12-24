"""Small tools for modelling with Blender's Python module, in metres and in the axes of three.js: x to the right, y up, z towards the viewer."""

import math
import random

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from shapely import affinity
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry.polygon import orient


def at(x, y, z):
    """A place in three.js axes, as Blender has it."""
    return Vector((x, -z, y))


def linear(color):
    """A colour written as #rrggbb, as light."""
    value = color.lstrip("#")
    channels = [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]


def paint(name, color="#ffffff", rough=0.5, metal=0.0, glow=0.0):
    """A material. The page draws it from its name, colour, roughness and metalness."""
    found = bpy.data.materials.get(name)
    if found:
        return found
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    node = material.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = [*linear(color), 1]
    node.inputs["Roughness"].default_value = rough
    node.inputs["Metallic"].default_value = metal
    if glow:
        node.inputs["Emission Color"].default_value = [*linear(color), 1]
        node.inputs["Emission Strength"].default_value = glow
    material["color"] = color
    material["rough"] = rough
    material["metal"] = metal
    return material


def keep(name, mesh, material, group=None, place=None, turn=0.0, smooth=35):
    """Puts a mesh in the scene. `turn` is about the upright axis, and edges sharper than `smooth` degrees stay sharp."""
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    if material:
        mesh.materials.append(material)
    thing.location = at(*(place or (0, 0, 0)))
    thing.rotation_euler = (0, 0, turn)
    thing["group"] = group or "core"
    if smooth is not None:
        for polygon in mesh.polygons:
            polygon.use_smooth = True
        mesh.set_sharp_from_angle(angle=math.radians(smooth))
    return thing


def from_bmesh(name, shape):
    mesh = bpy.data.meshes.new(name)
    shape.normal_update()
    shape.to_mesh(mesh)
    shape.free()
    return mesh


def box(name, size, place, material, bevel=0.004, segments=2, **rest):
    """A block of width, height and depth, standing on `place`."""
    width, height, depth = size
    shape = bmesh.new()
    bmesh.ops.create_cube(shape, size=1)
    for vertex in shape.verts:
        vertex.co = Vector((vertex.co.x * width, vertex.co.y * depth, (vertex.co.z + 0.5) * height))
    if bevel:
        bmesh.ops.bevel(shape, geom=shape.edges[:], offset=min(bevel, width * 0.45, height * 0.45, depth * 0.45), segments=segments, profile=0.5, affect="EDGES")
    return keep(name, from_bmesh(name, shape), material, place=place, **rest)


def lathe(name, profile, place, material, steps=48, smooth=40, **rest):
    """A solid turned from a list of [radius, height] points."""
    shape = bmesh.new()
    rings = []
    for radius, height in profile:
        if radius < 1e-5:
            rings.append([shape.verts.new((0, 0, height))])
        else:
            rings.append([shape.verts.new((math.cos(a) * radius, math.sin(a) * radius, height)) for a in (i / steps * math.tau for i in range(steps))])
    for low, high in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            if len(low) == 1 and len(high) == 1:
                continue
            if len(low) == 1:
                shape.faces.new((low[0], high[j], high[i]))
            elif len(high) == 1:
                shape.faces.new((low[i], low[j], high[0]))
            else:
                shape.faces.new((low[i], low[j], high[j], high[i]))
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces[:])
    return keep(name, from_bmesh(name, shape), material, place=place, smooth=smooth, **rest)


def rod(name, start, end, radius, material, steps=16, end_radius=None, **rest):
    """A round bar from one place to another."""
    a, b = at(*start), at(*end)
    along = b - a
    shape = bmesh.new()
    bmesh.ops.create_cone(shape, cap_ends=True, segments=steps, radius1=radius, radius2=end_radius or radius, depth=along.length)
    shape.transform(Matrix.Translation((a + b) / 2) @ along.to_track_quat("Z", "Y").to_matrix().to_4x4())
    return keep(name, from_bmesh(name, shape), material, **rest)


def tube(name, points, radius, material, steps=10, closed=False, **rest):
    """A round tube along a list of places. `radius` can be one number or one for each place."""
    places = [at(*point) for point in points]
    count = len(places)
    radii = radius if isinstance(radius, (list, tuple)) else [radius] * count
    shape = bmesh.new()
    rings = []
    normal = None
    for i, place in enumerate(places):
        before = places[(i - 1) % count] if closed or i else place
        after = places[(i + 1) % count] if closed or i < count - 1 else place
        tangent = (after - before).normalized()
        if normal is None:
            normal = tangent.orthogonal().normalized()
        normal = (normal - tangent * normal.dot(tangent)).normalized()
        side = tangent.cross(normal)
        rings.append([shape.verts.new(place + (normal * math.cos(a) + side * math.sin(a)) * radii[i]) for a in (k / steps * math.tau for k in range(steps))])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for low, high in pairs:
        for k in range(steps):
            j = (k + 1) % steps
            shape.faces.new((low[k], low[j], high[j], high[k]))
    if not closed:
        shape.faces.new(rings[0][::-1])
        shape.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces[:])
    return keep(name, from_bmesh(name, shape), material, **rest)


def polygons_of(shape):
    if shape.is_empty:
        return []
    return [orient(p) for p in (shape.geoms if isinstance(shape, MultiPolygon) or hasattr(shape, "geoms") else [shape]) if isinstance(p, Polygon) and p.area > 1e-7]


def cut_out(name, outline, thick, material, bevel=0.0, segments=2, **rest):
    """A flat shape from shapely, in x and y, given a thickness. Its back is at z = 0 and it faces +z."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = max(0.0, thick / 2 - bevel)
    curve.bevel_depth = bevel
    curve.bevel_resolution = segments
    for polygon in polygons_of(outline.buffer(-bevel) if bevel else outline):
        for ring in [polygon.exterior, *polygon.interiors]:
            points = list(ring.coords)[:-1]
            spline = curve.splines.new("POLY")
            spline.points.add(len(points) - 1)
            for point, (x, y) in zip(spline.points, points):
                point.co = (x, y, 0, 1)
            spline.use_cyclic_u = True
    holder = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(holder)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(holder.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(holder)
    bpy.data.curves.remove(curve)
    # From lying flat, facing up, to standing and facing the viewer.
    mesh.transform(Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Translation((0, 0, thick / 2)))
    mesh.materials.clear()
    shape = bmesh.new()
    shape.from_mesh(mesh)
    bmesh.ops.remove_doubles(shape, verts=shape.verts[:], dist=1e-5)
    bmesh.ops.dissolve_degenerate(shape, edges=shape.edges[:], dist=1e-5)
    shape.to_mesh(mesh)
    shape.free()
    return keep(name, mesh, material, **rest)


def svg_shape(path, steps=10):
    """The outline of an SVG path as a shapely shape, with y pointing up."""
    from svgelements import Path

    rings = []
    for part in Path(path).as_subpaths():
        points = []
        for segment in Path(part):
            kind = type(segment).__name__
            if kind in ("Move", "Close"):
                continue
            count = 1 if kind == "Line" else steps
            for i in range(count):
                p = segment.point((i + 1) / count)
                points.append((p.x, -p.y))
        if len(points) > 2:
            rings.append(Polygon(points).buffer(0))
    rings.sort(key=lambda ring: -ring.area)
    whole = Polygon()
    for ring in rings:
        whole = whole.difference(ring) if whole.contains(ring.representative_point()) else whole.union(ring)
    return whole


def pointed_arch(width, spring, rise, tip=0.05, steps=20):
    """The outline of a Mughal arch: straight sides up to `spring`, then two curves that meet in a small point."""
    half = width / 2
    side = []
    for i in range(steps + 1):
        t = i / steps
        # A quarter of an ellipse, drawn up into an ogee near the top.
        angle = t * math.pi / 2
        x = half * math.cos(angle) ** 0.92
        y = spring + (rise - tip) * math.sin(angle) + tip * t**7
        side.append((x, y))
    right = [(half, 0), *side]
    left = [(-x, y) for x, y in reversed(side[:-1])] + [(-half, 0)]
    return Polygon(right + left).buffer(0)


def move(shape, x=0.0, y=0.0):
    return affinity.translate(shape, x, y)


def scale(shape, x, y=None):
    return affinity.scale(shape, x, y if y is not None else x, origin=(0, 0))


def spin(shape, degrees, origin=(0, 0)):
    return affinity.rotate(shape, degrees, origin=origin)


def soften(thing, levels=1):
    """Rounds a mesh off with subdivision, for good."""
    modifier = thing.modifiers.new("soft", "SUBSURF")
    modifier.levels = modifier.render_levels = levels
    settle(thing)
    return thing


def settle(thing):
    """Applies every modifier."""
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(graph))
    thing.modifiers.clear()
    thing.data = mesh
    return thing


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7)
    np.random.seed(7)


def shot(path, eye, target, lens=32, size=(960, 600), samples=48, exposure=0.0, look="AgX"):
    """A quick picture from Cycles, to look at the model."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.max_bounces = 6
    scene.cycles.sample_clamp_indirect = 6
    scene.render.use_persistent_data = True
    data = bpy.data.cameras.new("eye")
    data.sensor_fit = "VERTICAL"
    data.sensor_height = 24
    data.angle_y = math.radians(lens)
    data.clip_start = 0.02
    camera = bpy.data.objects.new("eye", data)
    scene.collection.objects.link(camera)
    a, b = at(*eye), at(*target)
    camera.location = a
    camera.rotation_euler = (b - a).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = look
    scene.view_settings.exposure = exposure
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 92
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(camera)
