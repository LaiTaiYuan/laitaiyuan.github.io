"""Lays the flat pieces of a model close together on one square sheet: every
piece is tried in eight positions and goes to the lowest place its real
outline fits, holes included. Fills about a quarter more than xatlas does."""

import math

import numpy as np
from numba import njit, prange

# Quarter turns, plain and mirrored
TURNS = ((1, 0, 0, 1), (0, -1, 1, 0), (-1, 0, 0, -1), (0, 1, -1, 0), (-1, 0, 0, 1), (0, 1, 1, 0), (1, 0, 0, -1), (0, -1, -1, 0))


@njit(cache=True)
def _stamp(uv, faces, margin, out):
    """Marks the texels that triangles cover, and those within the margin."""
    h, w = out.shape
    for f in range(faces.shape[0]):
        a, b, c = uv[faces[f, 0]], uv[faces[f, 1]], uv[faces[f, 2]]
        if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0:
            b, c = c, b
        x0, x1 = max(int(min(a[0], b[0], c[0]) - margin), 0), min(int(max(a[0], b[0], c[0]) + margin), w - 1)
        y0, y1 = max(int(min(a[1], b[1], c[1]) - margin), 0), min(int(max(a[1], b[1], c[1]) + margin), h - 1)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                inside = True
                for p, q in ((a, b), (b, c), (c, a)):
                    ex, ey = q[0] - p[0], q[1] - p[1]
                    if ex * (y + 0.5 - p[1]) - ey * (x + 0.5 - p[0]) < -margin * math.sqrt(ex * ex + ey * ey):
                        inside = False
                        break
                if inside:
                    out[y, x] = 1


@njit(cache=True)
def _rows(mask):
    """A piece as runs of texels: row, first, end."""
    out, n = np.empty((mask.size, 3), np.int32), 0
    for y in range(mask.shape[0]):
        x = 0
        while x < mask.shape[1]:
            start = x
            while x < mask.shape[1] and mask[y, x]:
                x += 1
            if x > start:
                out[n] = y, start, x
                n += 1
            x += 1
    return out[:n].copy()


@njit(cache=True)
def _spot(free, busy, most, rows, w, h):
    """The lowest, then leftmost place where all runs of a piece fit."""
    size = len(free)
    wide = 0
    for i in range(len(rows)):
        if rows[i, 2] - rows[i, 1] > rows[wide, 2] - rows[wide, 1]:
            wide = i
    need, hint = rows[wide, 2] - rows[wide, 1], wide
    for y in range(size - h + 1):
        if most[y + rows[wide, 0]] < need:
            continue
        x = 0
        while x <= size - w:
            fits = True
            for j in range(-1, len(rows)):
                i = hint if j < 0 else j  # what was in the way last time
                row, at = y + rows[i, 0], x + rows[i, 1]
                have = free[row, at]
                if have < rows[i, 2] - rows[i, 1]:
                    x += have + busy[row, at + have]
                    hint, fits = i, False
                    break
            if fits:
                return y, x
    return -1, -1


@njit(parallel=True, cache=True)
def _place(order, rows, start, sizes, size):
    """Places pieces one after another; stops at the first that has no room."""
    # Free and taken texels from here to the right, and the longest free run
    free, busy, most = np.empty((size, size + 1), np.int32), np.zeros((size, size + 1), np.int32), np.full(size, size)
    for x in range(size + 1):
        free[:, x] = size - x
    out = np.full((len(order), 3), -1)
    for done in range(len(order)):
        piece = order[done]
        found = np.full((8, 2), -1)
        for t in prange(8):
            i = piece * 8 + t
            found[t] = _spot(free, busy, most, rows[start[i] : start[i + 1]], sizes[i, 0], sizes[i, 1])
        pick, best = -1, 1 << 40
        for t in range(8):
            score = (found[t, 0] + sizes[piece * 8 + t, 1]) * size + found[t, 1]
            if found[t, 0] >= 0 and score < best:
                pick, best = t, score
        if pick < 0:
            return out, done
        y, x = found[pick]
        out[piece] = pick, y, x
        own = rows[start[piece * 8 + pick] : start[piece * 8 + pick + 1]]
        for i in range(len(own)):
            row = y + own[i, 0]
            free[row, x + own[i, 1] : x + own[i, 2]] = 0
            if i + 1 < len(own) and own[i + 1, 0] == own[i, 0]:
                continue
            a = b = top = 0
            for c in range(size - 1, -1, -1):
                a, b = (a + 1, 0) if free[row, c] else (0, b + 1)
                free[row, c], busy[row, c] = a, b
                top = max(top, a)
            most[row] = top
    return out, len(order)


def nest(uv, faces, piece, size, texels, margin=1.4):
    """uv in units, the piece each triangle belongs to, and the texels to try
    for each unit. Returns uv in texels and how many fit into a unit."""
    order = np.argsort(piece, kind="stable")
    cut = np.searchsorted(piece[order], np.arange(piece.max() + 2))
    own = [np.unique(faces[order[a:b]], return_inverse=True) for a, b in zip(cut, cut[1:])]
    while True:
        turned, rows, sizes = [], [], []
        for used, corners in own:
            for t in TURNS:
                spot = uv[used] @ np.array(t, float).reshape(2, 2).T * texels
                spot += margin - spot.min(0)
                w, h = np.ceil(spot.max(0) + margin).astype(int)
                mask = np.zeros((h, w), np.uint8)
                _stamp(spot, corners.reshape(-1, 3), margin, mask)
                turned.append(spot)
                rows.append(_rows(mask))
                sizes.append((w, h))
        sizes, start = np.array(sizes), np.cumsum([0] + [len(r) for r in rows])
        big = np.argsort(-(sizes[::8].max(1) * size + sizes[::8].min(1)), kind="stable")
        if sizes.max() <= size:
            places, done = _place(big, np.concatenate(rows), start, sizes, size)
            if done == len(own):
                break
        texels *= 0.98
    out = np.empty_like(uv)
    for (used, _), (t, y, x), i in zip(own, places, range(0, len(turned), 8)):
        out[used] = turned[i + t] + (x, y)
    return out, texels
