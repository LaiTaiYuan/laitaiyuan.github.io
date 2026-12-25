"""Writes src/city/clouds.webp, the clouds over LAI CITY.

    pip install -r scripts/city/requirements.txt
    python scripts/city/clouds.py [wide]     # two minutes at the full 3072

A sky full of cumulus, a few kilometres of it, is marched through ray by ray, as
light does it: how much of the sky comes through, what the low sun lights from
the west and from the east, and what the open sky above lights. Four pictures in
grey, one below the other, each the whole round of the horizon from its lower
edge to straight above (src/city/sky.ts lays the colours of the hour over them).
"""

import os
import sys

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "src", "city", "clouds.webp")
WIDE = int(sys.argv[1]) if len(sys.argv) > 1 else 3072
HIGH = WIDE // 6
N = 128  # the noise repeats after so many cells
LOW, TOP = 0.9, 4.2  # kilometres: where the clouds begin, and how high they reach
WEST = np.array([-1, 0.30, 0.24])
EAST = np.array([1, 0.18, 0.24])


@njit(cache=True)
def grid(cells, seed):
    """Points strewn over the cells of a cube that repeats."""
    np.random.seed(seed)
    return np.random.random((cells, cells, cells, 3))


@njit(parallel=True, cache=True)
def worley(cells, points):
    """1 at the points, 0 far from them: round lumps side by side."""
    out = np.empty((N, N, N), np.float32)
    for x in prange(N):
        for y in range(N):
            for z in range(N):
                px, py, pz = x * cells / N, y * cells / N, z * cells / N
                i, j, k = int(px), int(py), int(pz)
                least = 9.0
                for a in range(-1, 2):
                    for b in range(-1, 2):
                        for c in range(-1, 2):
                            p = points[(i + a) % cells, (j + b) % cells, (k + c) % cells]
                            d = (i + a + p[0] - px) ** 2 + (j + b + p[1] - py) ** 2 + (k + c + p[2] - pz) ** 2
                            if d < least:
                                least = d
                out[x, y, z] = max(0.0, 1.0 - np.sqrt(least))
    return out


@njit(parallel=True, cache=True)
def value(cells, points):
    out = np.empty((N, N, N), np.float32)
    for x in prange(N):
        for y in range(N):
            for z in range(N):
                px, py, pz = x * cells / N, y * cells / N, z * cells / N
                i, j, k = int(px), int(py), int(pz)
                u, v, w = px - i, py - j, pz - k
                u, v, w = u * u * (3 - 2 * u), v * v * (3 - 2 * v), w * w * (3 - 2 * w)
                s = 0.0
                for a in range(2):
                    for b in range(2):
                        for c in range(2):
                            s += (
                                points[(i + a) % cells, (j + b) % cells, (k + c) % cells, 0]
                                * (u if a else 1 - u)
                                * (v if b else 1 - v)
                                * (w if c else 1 - w)
                            )
                out[x, y, z] = s
    return out


@njit(cache=True, fastmath=True)
def look(noise, x, y, z):
    """The noise at a place, from the eight cells around it."""
    x, y, z = x % 1.0 * N, y % 1.0 * N, z % 1.0 * N
    i, j, k = int(x), int(y), int(z)
    u, v, w = x - i, y - j, z - k
    i, j, k = i % N, j % N, k % N
    a, b, c = (i + 1) % N, (j + 1) % N, (k + 1) % N
    p = noise[i, j, k] * (1 - u) + noise[a, j, k] * u
    q = noise[i, b, k] * (1 - u) + noise[a, b, k] * u
    r = noise[i, j, c] * (1 - u) + noise[a, j, c] * u
    s = noise[i, b, c] * (1 - u) + noise[a, b, c] * u
    return (p * (1 - v) + q * v) * (1 - w) + (r * (1 - v) + s * v) * w


@njit(cache=True, fastmath=True)
def dense(big, small, x, y, z, fine):
    """How thick the cloud is at a place (kilometres), 0 outside of it."""
    h = (y - LOW) / (TOP - LOW)
    if h <= 0 or h >= 1:
        return 0.0
    # Where there are any at all: banks of them, with blue in between. Bent out
    # of shape, or one sees the squares of the grid
    bx = x + 5.0 * look(big, z * 0.05 + 0.3, 0.6, x * 0.05)
    bz = z + 5.0 * look(big, x * 0.05, 0.2, z * 0.05 + 0.7)
    cover = 0.45 * look(big, (0.8 * bx + 0.6 * bz) * 0.031 + 0.53, 0.31, (0.8 * bz - 0.6 * bx) * 0.031 + 0.4)
    cover += 0.55 * look(big, (0.6 * bx + 0.8 * bz) * 0.094 + 0.35, 0.77, (0.6 * bz - 0.8 * bx) * 0.094 + 0.2)
    # Blue above the town itself
    away = np.sqrt(x * x + z * z)
    cover = min(max((cover - 0.42 - 0.24 * max(0.0, 1.0 - away / 7.5)) * 2.3, 0.0), 1.0)
    if cover <= 0:
        return 0.0
    # Flat below, heaped up above, dome beside dome; only the thick ones reach
    # high, and higher out over the sea than above one's head
    out = min(max((away - 6.0) / 16.0, 0.0), 1.0)
    dome = np.sqrt(look(small, (0.9 * x + 0.44 * z) * 0.062, 0.37, (0.9 * z - 0.44 * x) * 0.062))
    tall = 0.1 + (0.36 + 0.78 * out) * cover ** 1.15 * (0.24 + 0.76 * dome * dome * (3 - 2 * dome))
    shape = min(h / 0.07, 1.0) * max(0.0, 1.0 - (h / tall) ** 2.2)
    if shape <= 0:
        return 0.0
    # Askew, so that nothing in them stands upright or lies level
    u, v, w = 0.36 * x + 0.48 * y - 0.8 * z, -0.8 * x + 0.6 * y, 0.48 * x + 0.64 * y + 0.6 * z
    d = look(big, u * 0.23, v * 0.23, w * 0.23) * shape - (1.0 - cover * 0.92)
    if d <= 0.0:
        return 0.0
    if fine:
        # Cauliflower at the edges, wisps below
        lumps = (
            look(small, u * 0.62, v * 0.62, w * 0.62) * 0.5
            + look(small, u * 1.7 + 0.3, v * 1.7, w * 1.7) * 0.32
            + look(small, u * 4.3 + 0.6, v * 4.3, w * 4.3) * 0.18
        )
        d -= (1.0 - lumps) * 0.52 * (1.0 - min(max(d * 1.25, 0.0), 1.0))
    return max(d, 0.0) * 34.0


@njit(cache=True, fastmath=True)
def shade(big, small, x, y, z, sx, sy, sz):
    """How much cloud lies between a place and the sun."""
    much, step = 0.0, 0.05
    far = 0.0
    for k in range(9):
        far += step
        much += dense(big, small, x + sx * far, y + sy * far, z + sz * far, k < 5) * step
        step *= 1.55
    return much


@njit(parallel=True, cache=True, fastmath=True)
def march(big, small, wide, high, west, east):
    out = np.zeros((4, high, wide), np.float32)
    for row in prange(high):
        t = (row + 0.5) / high
        up = np.sin(t * t * 0.5 * np.pi * 0.62 + t * 0.5 * np.pi * 0.38)
        flat = np.sqrt(1 - up * up)
        for col in range(wide):
            a = (col + 0.5) / wide * 2 * np.pi
            dx, dz = np.cos(a) * flat, np.sin(a) * flat
            rise = max(up, 0.012)
            # The earth is round: far away the layer comes down to meet the eye
            curve = 1.0 / (1.0 + 0.018 / (rise + 0.02))
            near, far = LOW / rise * curve, TOP / rise * curve
            far = min(far, near + 9.0, 70.0)
            if near > 62:
                continue
            steps = 190
            step = (far - near) / steps
            clear = 1.0
            sums0 = sums1 = sums2 = 0.0
            # Not all begin at the same place, or one sees the steps
            seed = (row * 1973 + col * 9277 + 26699) % 1000 / 1000.0
            at = near + step * seed
            cw = dx * west[0] + up * west[1] + dz * west[2]
            ce = dx * east[0] + up * east[1] + dz * east[2]
            for _ in range(steps):
                x, z = dx * at, dz * at
                y = LOW + (at - near) / max(far - near, 1e-6) * (min(TOP, rise * far / curve) - LOW)
                d = dense(big, small, x, y, z, True)
                if d > 0:
                    through = np.exp(-d * step)
                    part = clear * (1 - through)
                    for which in range(2):
                        s, c = (west, cw) if which == 0 else (east, ce)
                        much = shade(big, small, x, y, z, s[0], s[1], s[2])
                        # Light that was scattered again and again gets further
                        # in, and no longer knows where it came from
                        sun, power, less, g = 0.0, 1.0, 1.0, 0.62
                        for _k in range(4):
                            phase = (1 - g * g) / (1 + g * g - 2 * g * c) ** 1.5 * 0.7 + 0.3
                            sun += power * np.exp(-much * less) * phase
                            power *= 0.55
                            less *= 0.28
                            g *= 0.5
                        # Edges are thinner than what is behind them
                        sun *= 1.0 - 0.55 * np.exp(-d * 0.35)
                        if which == 0:
                            sums0 += part * sun
                        else:
                            sums1 += part * sun
                    over = dense(big, small, x, y + 0.12, z, False) * 0.12 + dense(big, small, x, y + 0.4, z, False) * 0.3
                    h = (y - LOW) / (TOP - LOW)
                    sums2 += part * (0.35 + 0.65 * np.exp(-over * 0.45)) * (0.55 + 0.45 * min(h * 2.2, 1.0))
                    clear *= through
                    if clear < 0.01:
                        break
                at += step
            # Veils of ice far above
            veil = look(big, dx / (up + 0.25) * 0.21, 0.5, dz / (up + 0.25) * 0.07) * 0.6 + look(small, dx / (up + 0.25) * 0.5, 0.1, dz / (up + 0.25) * 0.16) * 0.4
            veil = max(veil - 0.47, 0.0) * 1.5 * min(up * 5.0, 1.0)
            sums0 += clear * veil * 1.3
            sums1 += clear * veil * 1.3
            sums2 += clear * veil
            clear *= 1 - veil
            # And less and less of them in the haze towards the horizon
            fade = min(max((62 - near) / 40, 0.0), 1.0)
            fade = fade * fade * (3 - 2 * fade) * min(max((up - 0.012) / 0.02, 0.0), 1.0)
            whole = max(1 - clear, 1e-4)
            out[0, row, col] = (1 - clear) * fade
            out[1, row, col] = sums0 / whole
            out[2, row, col] = sums1 / whole
            out[3, row, col] = sums2 / whole
    return out


def main():
    big = 0.55 * value(4, grid(4, 3)) + 0.3 * value(9, grid(9, 5)) + 0.15 * value(20, grid(20, 7))
    lumps = 0.6 * worley(5, grid(5, 11)) + 0.28 * worley(11, grid(11, 13)) + 0.12 * worley(23, grid(23, 17))
    stretch = lambda a: ((a - np.quantile(a, 0.02)) / (np.quantile(a, 0.98) - np.quantile(a, 0.02))).clip(0, 1).astype(np.float32)
    big, lumps = stretch(big), stretch(lumps)
    big = stretch(0.62 * big + 0.38 * lumps)
    norm = lambda v: v / np.linalg.norm(v)
    out = march(big, lumps, WIDE, HIGH, norm(WEST), norm(EAST))
    # What a ray meets first is a matter of luck: its neighbours have a say too
    alpha = gaussian_filter(out[0], 0.6, mode=("nearest", "wrap"))
    for part in range(1, 4):
        out[part] = gaussian_filter(out[part] * out[0], 0.6, mode=("nearest", "wrap")) / np.maximum(alpha, 1e-4)
    seen = alpha > 0.03
    print("covered", float((alpha > 0.5).mean()), [float(np.quantile(part[seen], q)) for part in out[1:] for q in (0.05, 0.5, 0.95)])
    rows = [alpha]
    for part in out[1:]:
        top = np.quantile(part[seen], 0.995)
        rows.append(np.sqrt((part / top).clip(0, 1)))
    # The zenith on top of each
    sheet = np.concatenate([row[::-1] for row in rows])
    Image.fromarray((sheet * 255 + 0.5).astype(np.uint8)).convert("RGB").save(sys.argv[2] if len(sys.argv) > 2 else OUT, quality=50, method=6)


main()
