"""Draws the patterns of the room: terrazzo, wood, plaster, cane, and the prints on the cushions. All of them repeat without a seam.

python textures.py folder [blend with the pictures from the home page]"""

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates

SIZE = 512
MID = 128

#: The sheets of the stack, in order. src/lib/room/surface.ts has the same names.
SHEETS = ["plain", "plaster", "wood", "weave", "cane", "stripe", "ajrak", "blockprint", "knit", "stickers", "badge", "record"]


def noise(size, cells, seed, wrap=True):
    """Smooth noise from 0 to 1 that repeats."""
    chance = np.random.default_rng(seed)
    grid = chance.random((cells, cells))
    axis = np.arange(size) / size * cells
    y, x = np.meshgrid(axis, axis, indexing="ij")
    return map_coordinates(grid, [y, x], order=3, mode="grid-wrap")


def cloud(size, cells, seed, layers=4):
    total, share = np.zeros((size, size)), 0.0
    for i in range(layers):
        total += noise(size, cells * 2**i, seed + i) / 2**i
        share += 1 / 2**i
    return total / share


def rgb(color):
    value = color.lstrip("#")
    return np.array([int(value[i : i + 2], 16) for i in (0, 2, 4)], float)


def grey(field, strength):
    """A field around 0 as a sheet that only makes a colour lighter or darker."""
    level = np.clip(MID * (1 + field * strength), 0, 255)
    return np.repeat(level[..., None], 3, 2)


def plaster():
    # Trowel marks: broad and soft, with a fine grain on top.
    broad = cloud(SIZE, 3, 3) - 0.5
    x = noise(SIZE, 5, 9) * 40
    axis = np.arange(SIZE)
    yy, xx = np.meshgrid(axis, axis, indexing="ij")
    marks = map_coordinates(noise(SIZE, 40, 21), [(yy + x) % SIZE, (xx * 0.35 + x) % SIZE], order=1, mode="grid-wrap") - 0.5
    marks = gaussian_filter(marks, (2, 5), mode="wrap")
    fine = np.random.default_rng(4).normal(size=(SIZE, SIZE)) * 0.05
    return grey(broad * 1.1 + marks * 0.5 + gaussian_filter(fine, 0.7, mode="wrap"), 0.085)


def wood():
    # Grain along the first axis. It repeats after 0.9 metres.
    axis = np.arange(SIZE) / SIZE
    across, along = np.meshgrid(axis, axis, indexing="ij")
    bend = (map_coordinates(noise(SIZE, 4, 31), [across * SIZE, along * SIZE * 1.0], order=1, mode="grid-wrap") - 0.5) * 0.055
    rings = across + bend
    lines = 0.0
    for beat, share, seed in ((14, 0.5, 1), (37, 0.32, 5), (90, 0.18, 8)):
        lines = lines + share * np.sin(math.tau * (np.round(beat) * rings + 0.8 * noise(SIZE, 3, 40 + seed)))
    pores = np.random.default_rng(6).random((SIZE, SIZE))
    pores = gaussian_filter((pores > 0.985).astype(float), (0.55, 9), mode="wrap") * 9
    tone = cloud(SIZE, 2, 77, 3) - 0.5
    level = 1 + 0.10 * lines - 0.24 * np.clip(pores, 0, 1) + 0.22 * tone
    warm = np.stack([level, level * (0.985 + 0.02 * lines), level * (0.965 + 0.04 * lines)], 2)
    return np.clip(warm * MID, 0, 255)


def weave():
    # Threads over and under each other: 24 on a sheet.
    axis = np.arange(SIZE) / SIZE * 24
    y, x = np.meshgrid(axis, axis, indexing="ij")
    over = (np.floor(x) + np.floor(y)) % 2
    fx, fy = x % 1 - 0.5, y % 1 - 0.5
    warp = np.cos(fx * math.pi) ** 0.6 * (0.72 + 0.28 * np.cos(fy * math.pi))
    weft = np.cos(fy * math.pi) ** 0.6 * (0.72 + 0.28 * np.cos(fx * math.pi))
    level = np.where(over > 0, warp, weft) + (np.random.default_rng(2).normal(size=(SIZE, SIZE)) * 0.03)
    return grey(level - 0.78, 0.42)


def cane():
    # The woven cane of a sideboard door: two threads up, two across, and two on each slant, with eight-sided holes.
    big = SIZE * 2
    image = Image.new("L", (big, big), 34)
    draw = ImageDraw.Draw(image)
    count = 6
    cell = big / count
    for i in range(-count, count * 2 + 1):
        for shift in (-0.14, 0.14):
            p = (i + 0.5 + shift) * cell
            draw.line([(p, 0), (p, big)], fill=205, width=round(cell * 0.12))
            draw.line([(0, p), (big, p)], fill=228, width=round(cell * 0.12))
        draw.line([(i * cell, 0), (i * cell + big, big)], fill=188, width=round(cell * 0.11))
        draw.line([(i * cell, big), (i * cell + big, 0)], fill=216, width=round(cell * 0.11))
    level = np.asarray(image.resize((SIZE, SIZE), Image.LANCZOS), float) / 255
    return np.repeat((np.clip(level * 150, 0, 255))[..., None], 3, 2)


def stripe():
    # The cover of the window seat: thin stripes on cream.
    base = weave() / MID
    axis = np.arange(SIZE) / SIZE
    color = np.ones((SIZE, 3))
    cream = rgb("#fff0d2")
    for at, wide, tone in ((0.12, 0.02, "#7a2434"), (0.18, 0.05, "#7a2434"), (0.24, 0.02, "#7a2434"), (0.62, 0.014, "#0f5f48"), (0.66, 0.014, "#0f5f48")):
        inside = np.abs(axis - at) < wide / 2
        color[inside] = (rgb(tone) / 255) ** 1.0 / (cream / 255)
    sheet = base * color[None, :, :]
    return np.clip(sheet * MID, 0, 255)


def tiled(draw_one, scale=2):
    """Draws a picture at twice its size, over the edges too, and makes it smaller."""
    big = SIZE * scale
    image = Image.new("RGB", (big, big))
    draw = ImageDraw.Draw(image)
    draw_one(draw, big)
    return np.asarray(image.resize((SIZE, SIZE), Image.LANCZOS), float)


def petals(draw, x, y, radius, count, fill, wide=0.42, turn=0.0):
    for i in range(count):
        a = turn + i / count * math.tau
        points = []
        for k in range(17):
            t = k / 16
            out = radius * math.sin(t * math.pi) ** 0.8 * wide * (1 if k <= 16 else -1)
            points.append((t, out))
        ring = [(x + math.cos(a) * radius * t - math.sin(a) * o * 0.5, y + math.sin(a) * radius * t + math.cos(a) * o * 0.5) for t, o in points]
        ring += [(x + math.cos(a) * radius * t + math.sin(a) * o * 0.5, y + math.sin(a) * radius * t - math.cos(a) * o * 0.5) for t, o in reversed(points)]
        draw.polygon(ring, fill=fill)


def dot(draw, x, y, r, fill):
    draw.ellipse([x - r, y - r, x + r, y + r], fill=fill)


def ajrak():
    """After the block prints of Sindh: stars and medallions in white and indigo on a madder ground."""

    def one(draw, big):
        draw.rectangle([0, 0, big, big], fill="#6d1322")
        cells = 3
        c = big / cells
        for i in range(-1, cells + 1):
            for j in range(-1, cells + 1):
                x, y = (i + 0.5) * c, (j + 0.5) * c
                dot(draw, x, y, c * 0.42, "#f6e6c8")
                dot(draw, x, y, c * 0.395, "#1c2450")
                petals(draw, x, y, c * 0.37, 16, "#f6e6c8", 0.2)
                petals(draw, x, y, c * 0.33, 16, "#a02235", 0.16)
                dot(draw, x, y, c * 0.17, "#f6e6c8")
                dot(draw, x, y, c * 0.15, "#1c2450")
                petals(draw, x, y, c * 0.135, 8, "#f3b94f", 0.42)
                x, y = i * c, j * c
                petals(draw, x, y, c * 0.2, 8, "#f6e6c8", 0.4, math.pi / 8)
                petals(draw, x, y, c * 0.16, 8, "#1c2450", 0.34, math.pi / 8)
                dot(draw, x, y, c * 0.045, "#f3b94f")
                for k in range(8):
                    a = k * math.pi / 4 + math.pi / 8
                    dot(draw, x + math.cos(a) * c * 0.235, y + math.sin(a) * c * 0.235, c * 0.013, "#f6e6c8")

    return tiled(one)


def blockprint():
    """Small sprigs in pine and crimson on cream."""

    def one(draw, big):
        draw.rectangle([0, 0, big, big], fill="#f6e4be")
        cells = 5
        c = big / cells
        for i in range(-1, cells + 1):
            for j in range(-1, cells + 1):
                for shift, flip in ((0, 1), (0.5, -1)):
                    x, y = (i + shift + 0.25) * c, (j + shift + 0.25) * c
                    draw.line([(x, y + c * 0.2), (x, y - c * 0.02)], fill="#0f5f48", width=round(c * 0.022))
                    for side in (-1, 1):
                        for k in range(3):
                            a = -math.pi / 2 + side * (0.75 + 0.1 * k)
                            px, py = x, y + c * (0.17 - k * 0.055)
                            qx, qy = px + math.cos(a) * c * 0.1, py + math.sin(a) * c * 0.1
                            draw.line([(px, py), (qx, qy)], fill="#0f5f48", width=round(c * 0.016))
                            dot(draw, qx, qy, c * 0.021, "#0f5f48")
                    petals(draw, x, y - c * 0.085, c * 0.095, 6, "#c8283f", 0.62, math.pi / 6)
                    dot(draw, x, y - c * 0.085, c * 0.024, "#f0b23c")

    return tiled(one)


def knit():
    """Rows of stitches, like the wool of a sweater: 20 by 16 on a sheet."""
    axis = np.arange(SIZE) / SIZE
    y, x = np.meshgrid(axis * 24, axis * 20, indexing="ij")
    fx = np.abs(x % 1 - 0.5)
    # Two slanting threads lean on each other in every stitch.
    slope = (y + fx * 1.5) % 1
    thread = np.sin(slope * math.pi) ** 0.7 * np.clip(1 - np.abs(fx - 0.25) * 3.1, 0, 1) ** 0.5
    fuzz = np.random.default_rng(12).normal(size=(SIZE, SIZE)) * 0.05
    return grey(thread - 0.52 + gaussian_filter(fuzz, 0.8, mode="wrap"), 0.62)


def record():
    """The grooves of a record: rings by their distance from the middle, which is at the left edge."""
    axis = np.arange(SIZE) / SIZE
    y, x = np.meshgrid(axis, axis, indexing="ij")
    r = np.hypot(x - 0.5, y - 0.5) * 2
    rings = 0.5 + 0.5 * np.sin(r * 420)
    gaps = sum(np.exp(-(((r - at) / 0.006) ** 2)) for at in (0.46, 0.6, 0.72, 0.86))
    return grey(rings * 0.5 - 0.25 + gaps * 1.1, 0.6)


def terrazzo(size=1024, metres=1.7):
    """A polished chip floor: cream cement, with chips of maroon, pine, marigold, pink and white, and brass lines at the edge of each slab."""
    from scipy.spatial import cKDTree

    chance = np.random.default_rng(8)
    big = size * 2
    image = np.empty((big, big, 3), np.float32)
    ground = rgb("#efdfc3")
    mottled = cloud(big, 5, 50, 4)[..., None]
    image[:] = ground * (0.965 + 0.07 * mottled)
    tones = [("#7a2434", 0.16), ("#0f5f48", 0.15), ("#f0a63a", 0.13), ("#e89aae", 0.1), ("#fffaf0", 0.24), ("#c9a77c", 0.14), ("#5b4a45", 0.08)]
    names, odds = [rgb(t) for t, _ in tones], np.array([o for _, o in tones])
    odds /= odds.sum()
    canvas = Image.fromarray(image.astype(np.uint8))
    draw = ImageDraw.Draw(canvas)
    placed = []
    for reach, count in ((0.021, 330), (0.0125, 900), (0.0065, 2400), (0.0032, 5200)):
        r = reach / metres * big
        for _ in range(count):
            for _ in range(8):
                x, y = chance.uniform(0, big, 2)
                own = r * chance.uniform(0.65, 1.15)
                near = [abs(((x - a + big / 2) % big) - big / 2) ** 2 + abs(((y - b + big / 2) % big) - big / 2) ** 2 < (own + c) ** 2 * 0.86 for a, b, c in placed[-2600:]] if reach > 0.006 else []
                if not any(near):
                    break
            else:
                continue
            placed.append((x, y, own))
            sides = chance.integers(5, 8)
            turn = chance.uniform(0, math.tau)
            squash = chance.uniform(0.62, 1.0)
            tilt = chance.uniform(0, math.pi)
            tone = names[chance.choice(len(names), p=odds)] * chance.uniform(0.9, 1.08)
            points = []
            for k in range(sides):
                a = turn + (k + chance.uniform(-0.28, 0.28)) / sides * math.tau
                u, w = math.cos(a) * own, math.sin(a) * own * squash
                points.append((math.cos(tilt) * u - math.sin(tilt) * w, math.sin(tilt) * u + math.cos(tilt) * w))
            fill = tuple(int(np.clip(t, 0, 255)) for t in tone)
            for ox in (-big, 0, big):
                for oy in (-big, 0, big):
                    if -own * 2 < x + ox < big + own * 2 and -own * 2 < y + oy < big + own * 2:
                        draw.polygon([(x + ox + u, y + oy + w) for u, w in points], fill=fill)
    return np.asarray(canvas.resize((size, size), Image.LANCZOS), float)


def from_home(blend, folder):
    """The pictures of the home page: the rug, the stickers and the badge of the chair."""
    import bpy

    bpy.ops.wm.open_mainfile(filepath=blend)
    found = {}
    for image in bpy.data.images:
        if image.name.startswith("Image_"):
            wide, high = image.size
            pixels = np.empty(wide * high * 4, np.float32)
            image.pixels.foreach_get(pixels)
            found[image.name] = Image.fromarray((np.clip(pixels.reshape(high, wide, 4)[::-1], 0, 1) * 255).astype(np.uint8), "RGBA")
    return found


def main(folder, blend):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    pictures = from_home(blend, folder)
    by_size = sorted(pictures.items())
    rug = next(p for _, p in by_size if p.size[0] >= 1000)
    badge = next(p for _, p in by_size if p.size == (256, 256))
    stickers = [p for _, p in by_size if p.size == (512, 215)]
    rug.convert("RGB").resize((1024, 656), Image.LANCZOS).save(folder / "rug.webp", quality=82, method=6)
    sheet = Image.new("RGB", (SIZE, SIZE), "#0f5f48")
    for i, sticker in enumerate(stickers[:4]):
        sheet.paste(sticker.convert("RGB").resize((SIZE, SIZE // 4), Image.LANCZOS), (0, i * SIZE // 4))
    mark = Image.new("RGB", badge.size, "#26232a")
    mark.paste(badge.convert("RGB"), (0, 0), badge.getchannel("A"))
    own = {"stickers": np.asarray(sheet, float) / 2, "badge": np.asarray(mark.resize((SIZE, SIZE), Image.LANCZOS), float) / 2, "plain": np.full((SIZE, SIZE, 3), MID, float), "ajrak": ajrak() / 2, "blockprint": blockprint() / 2}
    makers = {"plaster": plaster, "wood": wood, "weave": weave, "cane": cane, "stripe": stripe, "knit": knit, "record": record}
    stack = np.concatenate([own[name] if name in own else makers[name]() for name in SHEETS])
    Image.fromarray(np.clip(stack, 0, 255).astype(np.uint8)).save(folder / "sheets.webp", quality=84, method=6)
    Image.fromarray(np.clip(terrazzo(), 0, 255).astype(np.uint8)).save(folder / "floor.webp", quality=80, method=6)
    for path in sorted(folder.glob("*.webp")):
        print(path.name, Image.open(path).size, round(path.stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
