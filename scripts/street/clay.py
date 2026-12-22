"""Sculpting with distance functions, for the toolbox street's animals.

A shape is a small numba function f(x, y, z) -> distance, written like a
shader: soft unions of balls and tapered rods give the plump, seamless forms
a primitive modeller cannot. `sculpt` turns one into a mesh whose normals come
from the function itself, and `paint` colours it point by point.

Everything is in metres-ish units: z is up, an animal faces -y, +x is the
viewer's right.
"""

import math

import numpy as np
from numba import njit, prange
from skimage.measure import marching_cubes

fast = njit(fastmath=True, inline="always", error_model="numpy")
shape = njit(fastmath=True, error_model="numpy")


# --- Arithmetic -------------------------------------------------------------
@fast
def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else hi if v > hi else v


@fast
def mix(a, b, t):
    return a + (b - a) * t


@fast
def step(a, b, v):
    """Smoothstep from a to b (either order)."""
    t = (v - a) / (b - a)
    t = 0.0 if t < 0.0 else 1.0 if t > 1.0 else t
    return t * t * (3.0 - 2.0 * t)


@fast
def smin(a, b, k):
    h = k - abs(a - b)
    if h <= 0.0:
        return a if a < b else b
    return (a if a < b else b) - h * h * 0.25 / k


@fast
def smax(a, b, k):
    return -smin(-a, -b, k)


@fast
def turn(a, b, angle):
    """Rotates the pair (a, b) by an angle; undo with -angle."""
    c = math.cos(angle)
    s = math.sin(angle)
    return c * a + s * b, -s * a + c * b


# --- Solids -----------------------------------------------------------------
@fast
def ball(x, y, z, r):
    return math.sqrt(x * x + y * y + z * z) - r


@fast
def egg(x, y, z, a, b, c):
    """Ellipsoid with half axes a, b, c."""
    k0 = math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2)
    k1 = math.sqrt((x / a / a) ** 2 + (y / b / b) ** 2 + (z / c / c) ** 2)
    return k0 * (k0 - 1.0) / (k1 + 1e-9)


@fast
def rod(x, y, z, ax, ay, az, bx, by, bz, ra, rb):
    """From a to b with round ends, ra thick at a and rb at b."""
    dx, dy, dz = bx - ax, by - ay, bz - az
    px, py, pz = x - ax, y - ay, z - az
    t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)
    t = 0.0 if t < 0.0 else 1.0 if t > 1.0 else t
    return ball(px - dx * t, py - dy * t, pz - dz * t, ra + (rb - ra) * t)


@fast
def bend(x, y, z, ax, ay, az, bx, by, bz, cx, cy, cz, ra, rb, rc, k):
    """Two rods in a row: an arm, a leg, a finger."""
    return smin(
        rod(x, y, z, ax, ay, az, bx, by, bz, ra, rb),
        rod(x, y, z, bx, by, bz, cx, cy, cz, rb, rc),
        k,
    )


@fast
def brick(x, y, z, a, b, c, r):
    """Box with half sizes a, b, c and round edges."""
    qx, qy, qz = abs(x) - a + r, abs(y) - b + r, abs(z) - c + r
    mx, my, mz = max(qx, 0.0), max(qy, 0.0), max(qz, 0.0)
    return math.sqrt(mx * mx + my * my + mz * mz) + min(max(qx, qy, qz), 0.0) - r


@fast
def ring(x, y, z, big, small):
    """Torus lying in the xy-plane."""
    q = math.sqrt(x * x + y * y) - big
    return math.sqrt(q * q + z * z) - small


@fast
def drum(x, y, z, radius, half, r):
    """Upright cylinder with round edges."""
    q = math.sqrt(x * x + y * y) - radius + r
    h = abs(z) - half + r
    a, b = max(q, 0.0), max(h, 0.0)
    return math.sqrt(a * a + b * b) + min(max(q, h), 0.0) - r


# --- Noise ------------------------------------------------------------------
@fast
def _hash(i, j, k):
    n = (i * 374761393 + j * 668265263 + k * 2147483647) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFF) / 16777215.0


@fast
def noise(x, y, z):
    """Smooth value noise, -1 to 1."""
    fx, fy, fz = math.floor(x), math.floor(y), math.floor(z)
    i, j, k = int(fx), int(fy), int(fz)
    u, v, w = x - fx, y - fy, z - fz
    u, v, w = u * u * (3 - 2 * u), v * v * (3 - 2 * v), w * w * (3 - 2 * w)
    a = mix(mix(_hash(i, j, k), _hash(i + 1, j, k), u),
            mix(_hash(i, j + 1, k), _hash(i + 1, j + 1, k), u), v)
    b = mix(mix(_hash(i, j, k + 1), _hash(i + 1, j, k + 1), u),
            mix(_hash(i, j + 1, k + 1), _hash(i + 1, j + 1, k + 1), u), v)
    return mix(a, b, w) * 2.0 - 1.0


@fast
def fbm(x, y, z):
    return (noise(x, y, z) + 0.5 * noise(2.03 * x + 7.1, 2.03 * y + 3.7, 2.03 * z + 1.3)
            + 0.25 * noise(4.01 * x + 2.9, 4.01 * y + 9.2, 4.01 * z + 5.1)) / 1.75


# --- Colour -----------------------------------------------------------------
@fast
def coat(r, g, b, c, t):
    """Lays colour c over r, g, b as thickly as t."""
    return r + (c[0] - r) * t, g + (c[1] - g) * t, b + (c[2] - b) * t


@fast
def ink(r, g, b, t):
    """Darkens towards a warm black, as a soft line would."""
    return r * (1.0 - 0.78 * t), g * (1.0 - 0.86 * t), b * (1.0 - 0.88 * t)


# --- From function to mesh --------------------------------------------------
@njit(parallel=True, fastmath=True, error_model="numpy")
def _coarse(f, lo, size, n):
    out = np.empty((n[0], n[1], n[2]), np.float32)
    for i in prange(n[0]):
        for j in range(n[1]):
            for k in range(n[2]):
                out[i, j, k] = f(lo[0] + (i + 0.5) * size, lo[1] + (j + 0.5) * size,
                                 lo[2] + (k + 0.5) * size)
    return out


@njit(parallel=True, fastmath=True, error_model="numpy")
def _fine(f, lo, h, block, near, blocks, volume):
    for b in prange(blocks.shape[0]):
        bi, bj, bk = blocks[b]
        for i in range(bi * block, min((bi + 1) * block, volume.shape[0])):
            for j in range(bj * block, min((bj + 1) * block, volume.shape[1])):
                for k in range(bk * block, min((bk + 1) * block, volume.shape[2])):
                    volume[i, j, k] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)


@njit(parallel=True, fastmath=True, error_model="numpy")
def _normals(f, points, e):
    out = np.empty_like(points)
    for i in prange(points.shape[0]):
        x, y, z = points[i]
        nx = f(x + e, y, z) - f(x - e, y, z)
        ny = f(x, y + e, z) - f(x, y - e, z)
        nz = f(x, y, z + e) - f(x, y, z - e)
        n = math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12
        out[i, 0], out[i, 1], out[i, 2] = nx / n, ny / n, nz / n
    return out


@njit(parallel=True, fastmath=True, error_model="numpy")
def _snap(f, points, normals):
    for i in prange(points.shape[0]):
        d = f(points[i, 0], points[i, 1], points[i, 2])
        for a in range(3):
            points[i, a] -= normals[i, a] * d


@njit(parallel=True, fastmath=True, error_model="numpy")
def _paint(f, points, normals):
    out = np.empty((points.shape[0], 5), np.float64)
    for i in prange(points.shape[0]):
        r, g, b, fur, gloss = f(points[i, 0], points[i, 1], points[i, 2],
                                normals[i, 0], normals[i, 1], normals[i, 2])
        out[i, 0], out[i, 1], out[i, 2], out[i, 3], out[i, 4] = r, g, b, fur, gloss
    return out


def sculpt(f, lo, hi, h, triangles=None, block=8, slack=1.6):
    """Meshes f = 0 inside the box lo..hi with cells of size h."""
    import fast_simplification

    lo = np.asarray(lo, np.float64)
    hi = np.asarray(hi, np.float64)
    n = np.ceil((hi - lo) / h).astype(np.int64) + 1
    nb = -(-n // block)
    size = block * h
    coarse = _coarse(f, lo, size, nb)
    near = np.abs(coarse) < size * math.sqrt(3) / 2 * slack
    volume = np.repeat(np.repeat(np.repeat(np.sign(coarse), block, 0), block, 1), block, 2)
    volume = volume[: n[0], : n[1], : n[2]].astype(np.float32) * size
    _fine(f, lo, h, block, near, np.argwhere(near).astype(np.int64), volume)
    points, faces, _, _ = marching_cubes(volume, 0.0, allow_degenerate=False)
    points = points.astype(np.float64) * h + lo
    faces = faces[:, ::-1].astype(np.int64)
    if triangles and len(faces) > triangles:
        points, faces = fast_simplification.simplify(
            points.astype(np.float32), faces.astype(np.int32),
            target_count=triangles, agg=4)
        points = points.astype(np.float64)
        faces = faces.astype(np.int64)
    normals = _normals(f, points, h * 0.75)
    _snap(f, points, normals)
    normals = _normals(f, points, h * 0.75)
    # Winding must agree with the normals
    a, b, c = (points[faces[:, i]] for i in range(3))
    out = np.einsum("ij,ij->i", np.cross(b - a, c - a), normals[faces].sum(1))
    if np.sum(out) < 0:
        faces = faces[:, ::-1]
    return points, normals, faces


def paint(f, points, normals):
    """Runs f(x, y, z, nx, ny, nz) -> r, g, b, fur, gloss over a mesh."""
    return _paint(f, points, normals)


def rgb(hex_colour):
    """#rrggbb as linear light."""
    n = int(hex_colour[1:], 16)
    c = np.array([(n >> 16) & 255, (n >> 8) & 255, n & 255]) / 255
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4))
