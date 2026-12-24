"""Modelling with distance fields: shapes that melt into each other like clay, turned into meshes.

Everything is in metres and in the axes of three.js. A person faces +z, so their left hand is on the side of +x."""

import numpy as np
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes


class Space:
    """A block of points in which a shape is worked out."""

    def __init__(self, low, high, step):
        self.low = np.array(low, np.float32)
        self.step = float(step)
        self.count = np.ceil((np.array(high) - self.low) / step).astype(int) + 1
        axes = [self.low[i] + np.arange(self.count[i], dtype=np.float32) * step for i in range(3)]
        self.x, self.y, self.z = np.meshgrid(*axes, indexing="ij", sparse=False)

    @property
    def points(self):
        return self.x, self.y, self.z


def v(*numbers):
    return np.array(numbers, np.float32)


def ball(p, place, radii):
    """An egg with these radii along the axes."""
    radii = np.broadcast_to(np.asarray(radii, np.float32), 3)
    x, y, z = (p[i] - place[i] for i in range(3))
    outer = np.sqrt((x / radii[0]) ** 2 + (y / radii[1]) ** 2 + (z / radii[2]) ** 2)
    inner = np.sqrt((x / radii[0] ** 2) ** 2 + (y / radii[1] ** 2) ** 2 + (z / radii[2] ** 2) ** 2)
    return outer * (outer - 1) / np.maximum(inner, 1e-6)


def bone(p, start, end, first, last=None):
    """A bar between two places with round ends, thicker at one of them if asked."""
    last = first if last is None else last
    a, b = np.asarray(start, np.float32), np.asarray(end, np.float32)
    along = b - a
    x, y, z = (p[i] - a[i] for i in range(3))
    t = np.clip((x * along[0] + y * along[1] + z * along[2]) / max(float(along @ along), 1e-9), 0, 1)
    return np.sqrt((x - along[0] * t) ** 2 + (y - along[1] * t) ** 2 + (z - along[2] * t) ** 2) - (first + (last - first) * t)


def rope(p, places, radii):
    """A round bar through several places."""
    result = None
    for i in range(len(places) - 1):
        piece = bone(p, places[i], places[i + 1], radii[i], radii[i + 1])
        result = piece if result is None else np.minimum(result, piece)
    return result


def strands(p, ropes, soft, room=0.012):
    """Many round bars melted together. Each is worked out only in the part of a block of points that it reaches."""
    total = np.full(p[0].shape, 1.0, np.float32)
    block = p[0].ndim == 3 and min(p[0].shape) > 1
    if block:
        low = np.array([p[0][0, 0, 0], p[1][0, 0, 0], p[2][0, 0, 0]], np.float64)
        step_ = float(p[0][1, 0, 0] - p[0][0, 0, 0])
        count = np.array(p[0].shape)
    for places, radii in ropes:
        places = np.asarray(places, np.float64)
        if not block:
            total = melt(total, rope(p, places, radii), soft)
            continue
        reach = max(radii) + room + soft
        a = np.maximum(np.floor((places.min(0) - reach - low) / step_).astype(int), 0)
        b = np.minimum(np.ceil((places.max(0) + reach - low) / step_).astype(int) + 1, count)
        if (b <= a).any():
            continue
        window = tuple(slice(i, j) for i, j in zip(a, b))
        total[window] = melt(total[window], rope(tuple(axis[window] for axis in p), places, radii), soft)
    return total


def turned(p, place, matrix):
    """The points as something sees them that stands at `place`, turned by `matrix` (its axes as columns)."""
    x, y, z = (p[i] - place[i] for i in range(3))
    return tuple(matrix[0, i] * x + matrix[1, i] * y + matrix[2, i] * z for i in range(3))


def brick(p, half, round_=0.0):
    """A box around the origin with these half sizes and rounded edges."""
    q = [np.abs(p[i]) - half[i] + round_ for i in range(3)]
    outside = np.sqrt(sum(np.maximum(part, 0) ** 2 for part in q))
    return outside + np.minimum(np.maximum(q[0], np.maximum(q[1], q[2])), 0) - round_


def melt(a, b, k):
    """Two shapes joined, with a soft fillet of about `k`."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def carve(a, b, k):
    """The first shape without the second, with a soft edge."""
    h = np.maximum(k - np.abs(a + b), 0) / k
    return np.maximum(a, -b) + h * h * k * 0.25


def both(a, b, k):
    """Where the two shapes overlap, with a soft edge."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k * 0.25


def step(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def tube(along, across, deep, table, power=2.4):
    """A body of ovals stacked along an axis. `table` has rows of [place, half width, half depth, middle of the depth]."""
    table = np.asarray(table, np.float32)
    from scipy.interpolate import PchipInterpolator

    clipped = np.clip(along, table[0, 0], table[-1, 0])
    wide, thick, middle = (PchipInterpolator(table[:, 0], table[:, i])(clipped).astype(np.float32) for i in (1, 2, 3))
    d = deep - middle
    ring = (np.abs(across / wide) ** power + np.abs(d / thick) ** power) ** (1 / power)
    side = (ring - 1) * np.minimum(wide, thick)
    ends = np.maximum(table[0, 0] - along, along - table[-1, 0])
    return np.where(ends > 0, np.sqrt(np.maximum(side, 0) ** 2 + ends**2), np.maximum(side, ends))


class Mesh:
    """Points, triangles and normals, with a value for each point where one is needed."""

    def __init__(self, places, faces, normals, **values):
        self.places, self.faces, self.normals, self.values = places, faces, normals, values

    @property
    def triangles(self):
        return len(self.faces)

    def mirrored(self):
        """The same thing for the other side of the body."""
        flip = np.array([-1, 1, 1], np.float32)
        return Mesh(self.places * flip, self.faces[:, ::-1].copy(), self.normals * flip, **{k: n.copy() for k, n in self.values.items()})


def surface(space, field, target=None, **values):
    """The mesh of a field, thinned out to about `target` triangles. Its normals are those of the fine mesh."""
    import fast_simplification

    places, faces, normals, _ = marching_cubes(field, 0, spacing=(space.step,) * 3, gradient_direction="ascent")
    spots = places / space.step
    gradient = np.stack([map_coordinates(part, spots.T, order=1) for part in np.gradient(field)], 1)
    normals = gradient / np.maximum(np.linalg.norm(gradient, axis=1, keepdims=True), 1e-9)
    places = places + space.low
    # Triangles turn the way that their normals point.
    a, b, c = (places[faces[:, i]] for i in range(3))
    if np.mean(np.einsum("ij,ij->i", np.cross(b - a, c - a), normals[faces[:, 0]])) < 0:
        faces = faces[:, ::-1]
    if target and len(faces) > target:
        fine, fine_normals = places, normals
        places, faces = fast_simplification.simplify(places.astype(np.float32), faces.astype(np.int32), target_reduction=1 - target / len(faces), agg=4)
        from scipy.spatial import cKDTree

        far, near = cKDTree(fine).query(places, k=4)
        weight = 1 / (far + 1e-5)
        normals = (fine_normals[near] * weight[..., None]).sum(1)
        long = np.linalg.norm(normals, axis=1, keepdims=True)
        # At the tip of a thin curl the normals around a point can cancel each other. There the nearest one stands.
        normals = np.where(long > 1e-6, normals / np.maximum(long, 1e-9), fine_normals[near[:, 0]])
    mesh = Mesh(places.astype(np.float32), faces.astype(np.int32), normals.astype(np.float32))
    for key, part in values.items():
        mesh.values[key] = part(mesh.places) if callable(part) else part
    return mesh


def halves(low, high, step, field, target=None):
    """The mesh of a shape whose two sides are alike: the left half is worked out, and the right one is its mirror image, so that both are exactly the same."""
    space = Space((-3 * step, low[1], low[2]), high, step)
    values = field(space.points)
    half = surface(space, values, target and target // 2)
    places, faces, normals = half.places.astype(np.float64), half.faces, half.normals.astype(np.float64)
    left = places[:, 0] >= 0
    places, normals = list(places), list(normals)
    made, kept = {}, []

    def crossing(a, b):
        """The point where an edge goes through the middle."""
        key = (min(a, b), max(a, b))
        if key not in made:
            t = places[a][0] / (places[a][0] - places[b][0])
            point = places[a] + (places[b] - places[a]) * t
            point[0] = 0.0
            normal = normals[a] + (normals[b] - normals[a]) * t
            normal[0] = 0.0
            made[key] = len(places)
            places.append(point)
            normals.append(normal / max(np.linalg.norm(normal), 1e-9))
        return made[key]

    for face in faces:
        inside = [bool(left[i]) for i in face]
        if all(inside):
            kept.append(tuple(face))
        elif any(inside):
            # What is left of a triangle that the middle goes through is a triangle or a square.
            ring = []
            for k in range(3):
                a, b = int(face[k]), int(face[(k + 1) % 3])
                if left[a]:
                    ring.append(a)
                if left[a] != left[b]:
                    ring.append(crossing(a, b))
            kept += [(ring[0], ring[i], ring[i + 1]) for i in range(1, len(ring) - 1)]
    places, normals, kept = np.array(places), np.array(normals), np.array(kept, np.int64)
    used = np.unique(kept)
    rank = np.full(len(places), -1, np.int64)
    rank[used] = np.arange(len(used))
    places, normals, kept = places[used], normals[used], rank[kept]
    # Points in the middle belong to both sides.
    on = np.abs(places[:, 0]) < 1e-12
    twin = np.where(on, np.arange(len(places)), len(places) + np.cumsum(~on) - 1)
    flip = np.array([-1.0, 1, 1])
    places = np.concatenate([places, (places * flip)[~on]])
    normals = np.concatenate([normals, (normals * flip)[~on]])
    faces = np.concatenate([kept, twin[kept][:, ::-1]])
    # Splinters along the cut are of no use.
    a, b, c = (places[faces[:, i]] for i in range(3))
    faces = faces[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-12]
    return Mesh(places.astype(np.float32), faces.astype(np.int32), normals.astype(np.float32)), space, values


def without_crumbs(mesh, least=0.05):
    """A mesh without the loose bits that are smaller than a share of its largest piece."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    faces = mesh.faces
    count = len(mesh.places)
    pairs = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]]])
    _, piece = connected_components(coo_matrix((np.ones(len(pairs)), (pairs[:, 0], pairs[:, 1])), (count, count)), directed=False)
    size = np.bincount(piece[faces[:, 0]])
    keep = size[piece[faces[:, 0]]] >= least * size.max()
    faces = faces[keep]
    used = np.unique(faces)
    rank = np.full(count, -1, np.int64)
    rank[used] = np.arange(len(used))
    return Mesh(mesh.places[used], rank[faces].astype(np.int32), mesh.normals[used], **{key: part[used] for key, part in mesh.values.items()})


def smooth_normals(space, field, places, blur):
    """The normals of a shape at some places, as if it were smoothed by `blur` metres: for a surface with fine detail that should be lit as a whole."""
    from scipy.ndimage import gaussian_filter

    soft = gaussian_filter(field, blur / space.step)
    spots = ((places - space.low) / space.step).T
    gradient = np.stack([map_coordinates(part, spots, order=1, mode="nearest") for part in np.gradient(soft)], 1)
    return (gradient / np.maximum(np.linalg.norm(gradient, axis=1, keepdims=True), 1e-9)).astype(np.float32)


def sample(space, field, places):
    """The value of a field at any places."""
    return map_coordinates(field, ((places - space.low) / space.step).T, order=1, mode="nearest")
