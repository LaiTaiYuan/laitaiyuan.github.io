"""Trees and hedges: leafy clouds, sculpted like the animals and as fluffy."""

import numpy as np

from clay import ball, coat, fast, noise, rgb, shape, smin, step

SHADE = rgb("#1c6b3f")
GREEN = rgb("#3fa04a")
SUN = rgb("#a4d95c")

# Middle and radius of every clump of leaves, tree by tree
TREES = {
    "left": ((-4.78, 1.02, 1.72, 0.4), (-5.04, 0.98, 1.5, 0.28), (-4.5, 0.98, 1.56, 0.3), (-4.86, 0.98, 2.04, 0.3), (-4.62, 1.1, 1.98, 0.27)),
    "gap": ((-2.36, 1.36, 2.02, 0.4), (-2.66, 1.34, 1.84, 0.27), (-2.06, 1.36, 1.86, 0.28), (-2.48, 1.32, 2.3, 0.28), (-2.2, 1.38, 2.26, 0.24)),
    "tall": ((1.5, 1.22, 2.2, 0.5), (1.04, 1.2, 2.02, 0.36), (1.98, 1.2, 2.04, 0.38), (1.3, 1.16, 2.56, 0.36), (1.74, 1.2, 2.54, 0.34), (0.8, 1.26, 1.8, 0.24), (2.26, 1.26, 1.8, 0.25)),
    "right": ((5.0, 0.86, 1.36, 0.27), (4.92, 0.84, 1.62, 0.2), (5.08, 0.8, 1.14, 0.18)),
    "hedge_a": ((-5.0, 1.0, 0.22, 0.27), (-4.72, 1.1, 0.3, 0.27), (-4.98, 0.66, 0.16, 0.2)),
    "hedge_b": ((-2.76, 0.56, 0.17, 0.17), (-2.52, 0.6, 0.24, 0.18), (-2.42, 0.42, 0.12, 0.13)),
    "hedge_c": ((0.42, 0.92, 0.3, 0.26), (0.72, 0.98, 0.44, 0.3), (1.08, 0.98, 0.36, 0.27), (1.44, 0.96, 0.4, 0.29), (1.8, 0.94, 0.3, 0.25), (2.1, 0.8, 0.22, 0.2)),
    "hedge_d": ((2.62, 0.78, 0.24, 0.2), (2.84, 0.7, 0.3, 0.2), (4.98, 0.62, 0.26, 0.25), (5.08, 0.98, 0.36, 0.22)),
}
TRUNKS = (
    ((-4.78, 1.02, -0.05), (-4.8, 1.02, 0.7), (-4.76, 1.02, 1.5), 0.075),
    ((-2.36, 1.38, -0.05), (-2.34, 1.38, 0.8), (-2.36, 1.38, 1.7), 0.075),
    ((1.5, 1.24, -0.05), (1.54, 1.24, 0.9), (1.5, 1.24, 1.9), 0.1),
    ((5.0, 0.86, -0.05), (4.98, 0.86, 0.5), (5.0, 0.86, 1.2), 0.045),
)
_CLUMPS = np.array([c for tree in TREES.values() for c in tree], np.float64)


@fast
def _clouds(x, y, z):
    d = 9.0
    for i in range(_CLUMPS.shape[0]):
        d = smin(d, ball(x - _CLUMPS[i, 0], y - _CLUMPS[i, 1], z - _CLUMPS[i, 2], _CLUMPS[i, 3]), 0.05)
    return d


@shape
def foliage(x, y, z):
    d = _clouds(x, y, z)
    if d > 0.2:
        return d - 0.08
    return (d - 0.05 * noise(x * 7.0, y * 7.0, z * 7.0) - 0.024 * noise(x * 17.0, y * 17.0, z * 17.0)) * 0.8


@shape
def foliage_paint(x, y, z, nx, ny, nz):
    n = noise(x * 17.0, y * 17.0, z * 17.0) + 0.6 * noise(x * 7.0, y * 7.0, z * 7.0)
    r, g, b = coat(GREEN[0], GREEN[1], GREEN[2], SHADE, step(0.5, -0.9, n + 0.9 * nz))
    r, g, b = coat(r, g, b, SUN, 0.8 * step(0.1, 1.5, n + 0.9 * nz))
    return r, g, b, 1.0, 0.1


PARTS = {}
for _name, _tree in TREES.items():
    _t = np.array(_tree)
    PARTS[_name] = (foliage, foliage_paint, tuple((_t[:, :3] - _t[:, 3:]).min(0) - 0.12), tuple((_t[:, :3] + _t[:, 3:]).max(0) + 0.12))
