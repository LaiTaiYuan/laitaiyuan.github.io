"""Writes src/city/cast.bin, the lion of LAI CITY and the crowd on their bones,
and src/city/fleet.bin, what they drive.

    pip install -r scripts/city/requirements.txt
    python scripts/city/build.py [cast|fleet]   # a minute each
    node scripts/city/plainer.mjs               # the same shapes for further away

Each file is deflated: a uint32 with the length of a JSON header, the header, and
for each mesh its attributes one after another (src/city/pack.ts reads them).
"""

import json
import os
import struct
import sys
import zlib

import numpy as np

import cars
import lion
from clay import paint, sculpt

HERE = os.path.dirname(os.path.abspath(__file__))
# How far a bone reaches into the parts around it
SOFT = {"arms": 0.06, "limbs": 0.06, "gear": 0.05, "head": 0.09, "mane": 0.1, "shoes": 0.05, "kicks": 0.05, "tail": 0.06}
# The same names in src/city/cast.ts. Joint, end, and what it hangs from.
BONES = [
    ("hips", (0, 0, 0.95), (0, 0, 0.88), ""),
    ("spine", (0, 0, 1.05), (0, 0, 1.18), "hips"),
    ("chest", (0, 0, 1.2), (0, 0, 1.4), "spine"),
    ("neck", (0, 0.01, 1.45), (0, 0, 1.56), "chest"),
    ("head", (0, 0, 1.58), (0, -0.02, 1.9), "neck"),
    ("armL", lion.SHOULDER, lion.ELBOW, "chest"),
    ("foreL", lion.ELBOW, lion.WRIST, "armL"),
    ("handL", lion.WRIST, (0.47, -0.05, 0.75), "foreL"),
    ("thighL", (0.115, 0, 0.9), (0.118, -0.012, 0.5), "hips"),
    ("shinL", (0.118, -0.012, 0.5), (0.123, 0.012, 0.1), "thighL"),
    ("footL", (0.123, 0.012, 0.09), (0.123, -0.18, 0.04), "shinL"),
    ("armR", None, None, "chest"),
    ("foreR", None, None, "armR"),
    ("handR", None, None, "foreR"),
    ("thighR", None, None, "hips"),
    ("shinR", None, None, "thighR"),
    ("footR", None, None, "shinR"),
    ("tail1", lion.TAIL[0], lion.TAIL[2], "hips"),
    ("tail2", lion.TAIL[2], lion.TAIL[3], "tail1"),
    ("tail3", lion.TAIL[3], lion.TAIL[5], "tail2"),
]
flip = lambda p: (-p[0], p[1], p[2])
by_name = {name: (a, b) for name, a, b, _ in BONES}
BONES = [(n, *((a, b) if a else map(flip, by_name[n[:-1] + "L"])), up) for n, a, b, up in BONES]
NAMES = [bone[0] for bone in BONES]


def weights(points, allowed, soft, sleeved=None):
    """How much each point follows the bones near it."""
    pull = np.zeros((len(points), len(NAMES)))
    for name in allowed:
        i = NAMES.index(name)
        a, b = (np.array(p, float) for p in BONES[i][1:3])
        t = np.clip(((points - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        far = np.linalg.norm(points - a - t[:, None] * (b - a), axis=1)
        pull[:, i] = np.exp(-((far / soft) ** 2))
        if name[-1] in "LR" and name[:-1] in ("arm", "fore", "hand", "thigh", "shin", "foot"):
            side = points[:, 0] * (1 if name[-1] == "L" else -1)
            pull[:, i] *= np.clip(side / 0.03 + 0.5, 0, 1)
    pull += 1e-12 * np.array([n in allowed for n in NAMES])
    if sleeved is not None:
        arms = np.array([name.startswith("arm") for name in NAMES])
        for part, share in ((arms, sleeved), (~arms, 1 - sleeved)):
            pull[:, part] *= (share / pull[:, part].sum(1))[:, None]
    pull /= pull.sum(1, keepdims=True)
    best = np.argsort(-pull, axis=1)[:, :4]
    w = np.take_along_axis(pull, best, 1)
    w = np.floor(w / w.sum(1, keepdims=True) * 255)
    w[:, 0] += 255 - w.sum(1)
    return best.astype(np.uint8), w.astype(np.uint8)


def swap(v):
    """From z up, facing -y to y up, facing +z."""
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)


def pack(points, normals, faces, look, *more):
    """The numbers of one mesh, and what the header says about it."""
    # The points used first come first
    used = np.unique(faces.ravel(), return_index=True)
    order = used[0][np.argsort(used[1])]
    new = np.zeros(len(points), np.int64)
    new[order] = np.arange(len(order))
    points, normals, look = swap(points[order]), swap(normals[order]), look[order]
    low, high = points.min(0), points.max(0)
    place = np.round((points - low) / (high - low) * 65535).astype("<u2")
    way = np.round(np.clip(normals, -1, 1) * 127).astype(np.int8)
    c = np.clip(look[:, :3], 0, 1)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    tint = np.round(np.concatenate([c, look[:, 4:5]], 1) * 255).astype(np.uint8)
    assert len(points) < 65536
    data = b""
    for part in (place, way, tint, *(m[order] for m in more), new[faces].astype("<u2")):
        # Column by column, as steps from one to the next: that packs best
        flat = part.reshape(len(part), -1).T
        raw = np.diff(flat.astype(np.int64), axis=1, prepend=0).astype(part.dtype).tobytes()
        if part.dtype.itemsize == 2:
            raw = np.frombuffer(raw, np.uint8).reshape(-1, 2).T.tobytes()
        data += raw
    return data, {"points": len(points), "faces": len(faces), "low": low.round(5).tolist(),
                  "size": (high - low).round(5).tolist()}


def write(name, header, blobs):
    head = json.dumps(header, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    packed = zlib.compress(struct.pack("<I", len(head)) + head + b"".join(blobs), 9)
    with open(os.path.join(HERE, "../../src/city", name), "wb") as file:
        file.write(packed)
    print(name, round(len(packed) / 1024), "kB")


def cast():
    out, blobs = [], []
    for name, (f, colour, lo, hi, cell, budget, bones) in {**lion.LION, **lion.CROWD}.items():
        points, normals, faces = sculpt(f, lo, hi, cell, budget)
        look = paint(colour, points, normals)
        sleeved = np.array(lion.sleeved(points)) if name in ("tee", "shirt") else None
        joint, weight = weights(points, bones.split(), SOFT.get(name, 0.075), sleeved)
        fur = np.round(np.clip(look[:, 3:4], 0, 1) * 255).astype(np.uint8)
        data, facts = pack(points, normals, faces, look, fur, joint, weight)
        blobs.append(data)
        out.append({"name": name, **facts})
        print(name, facts["points"], facts["faces"], flush=True)
    bones = [{"name": n, "at": swap(np.array([a], float))[0].round(4).tolist(), "up": up} for n, a, _, up in BONES]
    eye = swap(np.array([np.add(lion.HEAD, lion.EYE)]))[0].round(4).tolist()
    write("cast.bin", {"bones": bones, "meshes": out, "eye": [*eye, lion.EYE_R]}, blobs)


def fleet():
    out, blobs = [], []
    for name, (f, colour, lo, hi, cell, budget) in cars.FLEET.items():
        points, normals, faces = sculpt(f, lo, hi, cell, budget)
        data, facts = pack(points, normals, faces, paint(colour, points, normals))
        blobs.append(data)
        out.append({"name": name, **facts})
        print(name, facts["points"], facts["faces"], flush=True)
    write("fleet.bin", {"meshes": out}, blobs)


if __name__ == "__main__":
    for job in sys.argv[1:] or ("cast", "fleet"):
        {"cast": cast, "fleet": fleet}[job]()
