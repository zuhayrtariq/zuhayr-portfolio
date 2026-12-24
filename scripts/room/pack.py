"""Writes meshes and tables of numbers into one small file for the page. src/lib/room/pack.ts reads it.

Each table is stored as whole numbers, as the difference to the row before, with the low bytes and the high bytes apart. That makes it small once it is zipped."""

import gzip
import json
import struct
from pathlib import Path

import numpy as np


class Pack:
    def __init__(self):
        self.about = {"tables": {}}
        self.blocks = []
        self.size = 0

    def table(self, name, values, kind, low=None, high=None, delta=True):
        """`kind` is u8 or u16. With `low` and `high`, numbers with a fraction are fitted into that range."""
        values = np.asarray(values)
        if values.ndim == 1:
            values = values[:, None]
        most = {"u8": 255, "u16": 65535}[kind]
        note = {"kind": kind, "rows": int(values.shape[0]), "columns": int(values.shape[1]), "at": self.size, "delta": delta}
        if low is not None:
            low, high = np.broadcast_to(np.asarray(low, float), values.shape[1]), np.broadcast_to(np.asarray(high, float), values.shape[1])
            values = np.round((values - low) / np.maximum(high - low, 1e-9) * most)
            note["low"], note["high"] = [round(float(n), 6) for n in low], [round(float(n), 6) for n in high]
        whole = np.clip(values, 0, most).astype(np.int64)
        if delta:
            step = np.diff(whole, axis=0, prepend=0)
            half = (most + 1) // 2
            step = (step + half) % (most + 1) - half
            whole = np.where(step >= 0, step * 2, -step * 2 - 1)
        columns = whole.T.reshape(-1)
        if kind == "u8":
            data = columns.astype(np.uint8).tobytes()
        else:
            data = (columns & 255).astype(np.uint8).tobytes() + (columns >> 8).astype(np.uint8).tobytes()
        self.about["tables"][name] = note
        self.blocks.append(data)
        self.size += len(data)

    def mesh(self, name, places, faces, normals, low, high, **more):
        """A mesh whose points are put in the order in which its triangles use them."""
        faces = np.asarray(faces)
        order, first = np.unique(faces.reshape(-1), return_index=True)
        order = order[np.argsort(first)]
        rank = np.full(len(places), -1, np.int64)
        rank[order] = np.arange(len(order))
        assert len(order) < 65536, (name, len(order))
        self.table(f"{name}/place", np.asarray(places)[order], "u16", low, high)
        self.table(f"{name}/normal", fold(np.asarray(normals)[order]), "u8", -1, 1)
        self.table(f"{name}/face", rank[faces].reshape(-1), "u16")
        for key, (values, kind, *span) in more.items():
            self.table(f"{name}/{key}", np.asarray(values)[order], kind, *span)
        return len(order)

    def write(self, path):
        note = json.dumps(self.about, separators=(",", ":")).encode()
        data = struct.pack("<I", len(note)) + note + b"".join(self.blocks)
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with open(path, "wb") as file:
            file.write(gzip.compress(data, 9, mtime=0))
        return Path(path).stat().st_size


def fold(normals):
    """A direction as two numbers: the ball is folded onto a square."""
    n = normals / np.maximum(np.abs(normals).sum(1, keepdims=True), 1e-9)
    x, y = n[:, 0].copy(), n[:, 1].copy()
    under = n[:, 2] < 0
    fx = (1 - np.abs(n[:, 1])) * np.where(n[:, 0] >= 0, 1, -1)
    fy = (1 - np.abs(n[:, 0])) * np.where(n[:, 1] >= 0, 1, -1)
    x[under], y[under] = fx[under], fy[under]
    return np.stack([x, y], 1)
