"""Writes the street for the browser: textures as WebP, the model as one
deflated file of delta-coded streams that `src/streetModel.ts` unpacks."""

import json
import os
import zlib

import numpy as np

from shops import MACHINES_AT, SHOPS

# How far beyond white the textures reach; the shader multiplies them back
RANGE = {"day": 2.6, "lamps": 5.0}
GAMMA = 3.0
# Places are kept to a quarter of a 16-bit step, points on the sheet to an eighth
STEP = {"place": 4, "sheet": 8}


def _up(v):
    """Blender's z-up to the browser's y-up."""
    v = np.asarray(v, np.float64)
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def _list(v, digits=4):
    return [round(float(x), digits) for x in np.ravel(v)]


def _image(path, light, reach, half=False, quality=86, marks=None):
    """`marks`, 0 to 1, go into the alpha channel."""
    from PIL import Image

    if half:
        h, w = light.shape[:2]
        light = light[: h // 2 * 2, : w // 2 * 2].reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3))
    code = np.clip(light / reach, 0, 1) ** (1 / GAMMA)
    if marks is not None:
        # Never quite clear, or a decoder may drop the colour
        code = np.dstack([code, np.clip(marks, 0.02, 1)])
    Image.fromarray((code * 255 + 0.5).astype(np.uint8)).save(path, quality=quality, method=6, exact=True)
    print("  %s %d KB" % (os.path.basename(path), os.path.getsize(path) // 1024))


def _octa(n):
    """Unit vectors as two signed bytes."""
    n = n / (np.abs(n).sum(1, keepdims=True) + 1e-9)
    xy = n[:, :2].copy()
    low = n[:, 2] < 0
    sign = np.where(xy >= 0, 1.0, -1.0)
    xy[low] = ((1 - np.abs(xy[:, ::-1])) * sign)[low]
    return np.round(xy * 127).astype(np.int64)


def _delta(values, bits):
    """Differences from one vertex to the next, small ones as small numbers."""
    d = np.diff(values.astype(np.int64), prepend=0)
    top = 1 << bits
    d = (d + top // 2) % top - top // 2
    z = np.where(d < 0, -2 * d - 1, 2 * d).astype(np.uint32)
    if bits == 8:
        return z.astype(np.uint8).tobytes()
    return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def _corners(faces):
    """Corner indices as steps back from the highest one so far, as varints."""
    out, high = bytearray(), 0
    for v in faces.ravel():
        k = high - int(v)
        if k == 0:
            high += 1
        while k > 127:
            out.append((k & 127) | 128)
            k >>= 7
        out.append(k)
    return bytes(out)


def _tidy(faces):
    """Orders triangles so that neighbours follow each other (Tipsify-like)."""
    n = faces.max() + 1
    order = np.argsort(faces.ravel(), kind="stable")
    start = np.searchsorted(faces.ravel()[order], np.arange(n + 1))
    owner = order // 3
    left = np.diff(start).copy()
    stamp, clock, size = np.full(n, -99), 0, 24
    done = np.zeros(len(faces), bool)
    out, dead, at, v = [], [], 0, 0
    while v is not None:
        ring = []
        for f in owner[start[v]: start[v + 1]]:
            if done[f]:
                continue
            done[f] = True
            out.append(f)
            for c in faces[f]:
                ring.append(c)
                dead.append(c)
                left[c] -= 1
                if clock - stamp[c] > size:
                    stamp[c] = clock
                    clock += 1
        best, v = -1, None
        for c in ring:
            if left[c] > 0:
                score = clock - stamp[c] if clock - stamp[c] + 2 * left[c] <= size else 0
                if score > best:
                    best, v = score, c
        while v is None and dead:
            c = dead.pop()
            if left[c] > 0:
                v = c
        while v is None and at < n:
            if left[at] > 0:
                v = at
            at += 1
    return faces[np.array(out)]


def _model(name, soup, shops=5):
    """One mesh: header facts and bytes. Triangles are grouped by shop
    (0 to 3, then the street), those that carry fur first in each group."""
    n = len(soup.points)
    get = lambda k: soup.corner.get(k, np.zeros(n))
    face = soup.face
    # Facts kept per triangle become facts per vertex; charts never mix them
    per = {}
    for k in ("bone", "shop", "gloss", "cue", "thin"):
        v = np.zeros(n)
        v[soup.faces.ravel()] = np.repeat(face[k], 3)
        per[k] = v
    gloss = np.where(get("shine") > 0, get("shine"), per["gloss"])
    fur = np.clip(get("fur"), 0, 1)
    shop = np.where(face["shop"] < 0, 4, face["shop"]).astype(int)
    furry = fur[soup.faces].max(1) > 0.06
    lists, groups, coats, total = [], [], [], 0
    for s in range(shops):
        hairy, bare = (soup.faces[(shop == s) & (furry == want)] for want in (True, False))
        lists += [_tidy(f) for f in (hairy, bare) if len(f)]
        groups.append([total * 3, (len(hairy) + len(bare)) * 3])
        coats.append([total * 3, len(hairy) * 3])
        total += len(hairy) + len(bare)
    corners = np.concatenate(lists)
    first = np.full(n, -1, np.int64)
    used, where = np.unique(corners.ravel(), return_index=True)
    order = used[np.argsort(where)]
    first[order] = np.arange(len(order))
    corners = first[corners]
    points = _up(soup.points[order])
    lo, hi = points.min(0), points.max(0)
    top = 65535 // STEP["place"]
    place = np.round((points - lo) / (hi - lo) * top)
    uv = np.minimum(np.round(soup.uv[order] * 65535 / STEP["sheet"]), 65535 // STEP["sheet"])
    comb = _octa(_up(soup.corner["comb"][order])) * (fur[order] > 0.02)[:, None]
    streams = [_delta(place[:, i], 16) for i in range(3)] + [_delta(uv[:, i], 16) for i in range(2)]
    streams += [_delta(v & 255, 8) for v in (*_octa(_up(soup.normals[order])).T, *comb.T)]
    for v in (fur, per["bone"] / 255, gloss, np.clip(get("sway") / 1.5, 0, 1), per["cue"] / 255):
        streams.append(_delta(np.round(np.clip(v[order], 0, 1) * 255), 8))
    streams.append(_corners(corners))
    facts = {"name": name, "points": len(order), "corners": int(corners.size), "low": _list(lo, 5), "size": _list((hi - lo) * 65535 / (top * STEP["place"]), 5), "across": round(soup.across, 3),
             "groups": groups, "coats": coats, "bytes": [len(s) for s in streams]}
    print("  %s: %d points, %d triangles, %d of them furry" % (name, len(order), len(soup.faces), int(furry.sum())))
    return facts, b"".join(streams)


def _people():
    """Eyes and joints of the animals, on the street."""
    from build import ANIMALS, frame
    from cast import PLACES

    out = []
    for animal in ANIMALS:
        m, (turn, move), (head, at) = frame(animal)
        eyes = []
        for side in (1, -1):
            look = getattr(m, "LOOK", 0.0) * side
            ahead = head @ np.array([np.sin(look), -np.cos(look), 0.0])
            eyes.append(_list(_up(head @ np.array([m.EYE[0] * side, m.EYE[1], m.EYE[2]]) + at)) + _list(_up(ahead)))
        joints = {"neck": head @ np.array([0, 0.04, -0.24]) + at, "tail": turn @ np.array(getattr(m, "TAIL", ((0, 0.16, 0.42),))[0]) + move, "feet": move}
        if animal == "parrot":
            joints["arm"] = turn @ np.array(m.R_S) + move
        elif animal == "beaver":
            joints["arm"] = turn @ np.array([0.0, 0.0, m.SHOULDER[2]]) + move
        out.append({"name": animal, "shop": PLACES[animal][0], "eyes": eyes, "eye": [m.EYE_R, m.IRIS_R], "iris": _list(m.IRIS), "lid": _list(m.LID),
                    "face": _list(_up(turn @ np.array([0.0, -1.0, 0.0]))), **{k: _list(_up(v)) for k, v in joints.items()}})
    return out


def write(folder, sheets, pictures, halos):
    head, body = {"range": [RANGE["day"], RANGE["lamps"]], "models": [], "people": _people(), "halos": [_list(_up(h[:3])) + _list(h[3:]) for h in halos],
            "floors": [[x, 0.0, 0.0] for x, _ in SHOPS], "machines": {k: _list(_up(v)) for k, v in MACHINES_AT.items()}}, b""
    for name, soup in sheets:
        day, lamps, marks = pictures[name]
        _image(os.path.join(folder, name + ".webp"), day, RANGE["day"], marks=marks)
        _image(os.path.join(folder, name + "-lamps.webp"), lamps, RANGE["lamps"], half=True, quality=80)
        facts, data = _model(name, soup)
        head["models"].append(facts)
        body += data
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    path = os.path.join(folder, "street.bin")
    with open(path, "wb") as f:
        f.write(zlib.compress(len(text).to_bytes(4, "little") + text + body, 9))
    print("  street.bin %d KB (%d KB unpacked)" % (os.path.getsize(path) // 1024, (len(text) + len(body)) // 1024))
