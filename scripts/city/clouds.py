"""Writes src/city/clouds.webp, the clouds over LAI CITY.

    pip install -r scripts/city/requirements.txt
    python scripts/city/clouds.py [wide]     # about a minute at the full 3072

A summer sky: heaps of cumulus with flat feet, each one of round lumps upon
lumps, a few big ones above the mountains and out over the sea, and feathers of
ice far above. They are marched through ray by ray, as light does it: how much
of the sky comes through, what the low sun lights from the west and from the
east, and what the open sky above lights. Four pictures in grey, one below the
other, each the whole round of the horizon from its lower edge to straight above
(src/city/sky.ts lays the colours of the hour over them).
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
N = 160  # the noise repeats after so many cells
FAR = 75.0  # kilometres
WEST = np.array([-1, 0.30, 0.24])
EAST = np.array([1, 0.18, 0.24])

# The ones that make the picture: which way (degrees; 0 is east, 90 south, out
# over the harbour, 180 west, over the beach, 270 north, above the mountains),
# how far, how wide, how high (kilometres)
BIG = [
    (264, 14, 6.0, 3.9),
    (290, 17, 5.0, 2.7),
    (238, 18, 5.4, 2.5),
    (209, 19, 7.0, 4.1),
    (172, 25, 8.0, 3.4),
    (145, 17, 5.0, 2.3),
    (111, 14, 5.6, 3.3),
    (74, 19, 7.4, 4.0),
    (40, 15, 4.6, 2.3),
    (9, 20, 7.0, 3.8),
    (330, 18, 6.0, 3.1),
]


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
def slopes(cells, points):
    """Rolling hills: a slope of its own at each corner of a cube that repeats,
    so that nothing lies along the cube the way it does with heights."""
    out = np.empty((N, N, N), np.float32)
    for x in prange(N):
        for y in range(N):
            for z in range(N):
                px, py, pz = x * cells / N, y * cells / N, z * cells / N
                i, j, k = int(px), int(py), int(pz)
                u, v, w = px - i, py - j, pz - k
                fu = u * u * u * (u * (u * 6 - 15) + 10)
                fv = v * v * v * (v * (v * 6 - 15) + 10)
                fw = w * w * w * (w * (w * 6 - 15) + 10)
                s = 0.0
                for a in range(2):
                    for b in range(2):
                        for c in range(2):
                            p = points[(i + a) % cells, (j + b) % cells, (k + c) % cells]
                            up = 2 * p[0] - 1
                            flat, turn = np.sqrt(1 - up * up), 6.283185 * p[1]
                            s += (
                                (np.cos(turn) * flat * (u - a) + up * (v - b) + np.sin(turn) * flat * (w - c))
                                * (fu if a else 1 - fu)
                                * (fv if b else 1 - fv)
                                * (fw if c else 1 - fw)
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


def heap(roll, x, z, wide, high, base):
    """One cumulus, as balls: a broad row of them at its foot, fewer and fewer
    above, each tower of a height of its own."""
    lobes = []
    turn = roll.uniform(0, np.pi)
    towers = max(3, int(round(wide / 0.62)))
    for t in range(towers):
        along = (t + 0.5) / towers * 2 - 1 + roll.uniform(-0.16, 0.16)
        across = roll.uniform(-0.3, 0.3)
        tall = high * (1 - 0.78 * abs(along) ** 1.6) * roll.uniform(0.5, 1.0)
        px = x + (np.cos(turn) * along - np.sin(turn) * across) * wide / 2
        pz = z + (np.sin(turn) * along + np.cos(turn) * across) * wide / 2
        r = min(wide * 0.17, 0.24 + tall * 0.3) * roll.uniform(0.85, 1.15)
        y = r * 0.35
        while True:
            lobes.append((px, base + y, pz, r))
            # Shoulders beside it
            for _ in range(3):
                a, s = roll.uniform(0, 2 * np.pi), r * roll.uniform(0.45, 0.7)
                lobes.append((px + np.cos(a) * r * 0.85, base + max(y + roll.uniform(-0.3, 0.45) * r, s * 0.3), pz + np.sin(a) * r * 0.85, s))
            y += r * roll.uniform(0.75, 1.0)
            r *= roll.uniform(0.72, 0.9)
            px += roll.uniform(-0.25, 0.25) * r
            pz += roll.uniform(-0.25, 0.25) * r
            if y + r * 0.5 > tall or r < 0.09:
                break
    return lobes


def field():
    """All the clouds: where each one is, and the balls it is made of."""
    roll = np.random.default_rng(20)
    each = []
    for way, far, wide, high in BIG:
        a = np.radians(way)
        each.append((np.cos(a) * far, np.sin(a) * far, wide, high, 1.05))
    # Small ones in between, none of them above the town
    for _ in range(26):
        a, far = roll.uniform(0, 2 * np.pi), roll.uniform(5.5, 15)
        wide = roll.uniform(0.7, 2.0)
        each.append((np.cos(a) * far, np.sin(a) * far, wide, wide * roll.uniform(0.3, 0.55), roll.uniform(0.95, 1.1)))
    # Row behind row of them towards the horizon
    for _ in range(150):
        a, far = roll.uniform(0, 2 * np.pi), 24 + 44 * roll.uniform(0, 1) ** 0.8
        wide = roll.uniform(1.6, 5.5)
        each.append((np.cos(a) * far, np.sin(a) * far, wide, wide * roll.uniform(0.25, 0.6), 1.05))
    clouds, lobes = [], []
    for x, z, wide, high, base in each:
        some = heap(roll, x, z, wide, high, base)
        reach = max(np.hypot(px - x, pz - z) + r for px, _, pz, r in some)
        top = max(y + r for _, y, _, r in some)
        clouds.append((x, z, reach, top, base, min(1.0, wide / 3.2), len(lobes), len(lobes) + len(some)))
        lobes += some
    return np.array(clouds), np.array(lobes)


@njit(cache=True, fastmath=True)
def body(clouds, lobes, near, many, x, y, z):
    """How far it is to the nearest cloud (less than nothing inside of it), how
    big its lumps are, and how high above its foot this is."""
    least, size, foot = 9.0, 1.0, 1.0
    for n in range(many):
        c = clouds[near[n]]
        off = np.sqrt((x - c[0]) ** 2 + (z - c[1]) ** 2) - c[2]
        off = max(off, y - c[3])
        if off > least or off > 1.0:
            least = min(least, max(off, 0.3))
            continue
        d = 9.0
        k = 0.05 + 0.13 * c[5]
        for i in range(int(c[6]), int(c[7])):
            p = lobes[i]
            e = np.sqrt((x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2) - p[3]
            # Where two balls meet, the seam is filled
            h = min(max(0.5 + 0.5 * (d - e) / k, 0.0), 1.0)
            d = d * (1 - h) + e * h - k * h * (1 - h)
        d = max(d, c[4] - y)
        if d < least:
            least, size, foot = d, c[5], y - c[4]
    return least, size, foot


@njit(cache=True, fastmath=True)
def dense(clouds, lobes, near, many, lumps, hills, x, y, z, fine):
    """How thick the cloud is at a place, 0 outside of it; and how far it is to
    the next one."""
    d, size, foot = body(clouds, lobes, near, many, x, y, z)
    if d > 0.32:
        return 0.0, d - 0.25
    # Askew, so that nothing in them stands upright or lies level
    u, v, w = 0.36 * x + 0.48 * y - 0.8 * z, -0.8 * x + 0.6 * y, 0.48 * x + 0.64 * y + 0.6 * z
    # Cauliflower: lumps on lumps on lumps
    d += size * 0.34 * (0.42 - look(lumps, u * 0.36, v * 0.36, w * 0.36))
    d += 0.17 * (0.45 - look(lumps, u * 0.95 + 0.3, v * 0.95, w * 0.95))
    if fine:
        d += 0.075 * (0.45 - look(lumps, u * 2.6 + 0.6, v * 2.6, w * 2.6))
        d += 0.03 * (0.45 - look(lumps, u * 6.3 + 0.1, v * 6.3, w * 6.3))
    # The foot is flat, a little ragged, and thin
    low = min(max(foot / 0.22, 0.0), 1.0)
    d += (1 - low) * 0.12 * look(hills, u * 0.8, v * 0.8, w * 0.8)
    if d >= 0:
        return 0.0, 0.03
    soft = 0.05 + 0.09 * (1 - low)
    return min(-d / soft, 1.0) * (0.35 + 0.65 * low) * 32.0, 0.0


@njit(cache=True, fastmath=True)
def shade(clouds, lobes, near, many, lumps, hills, x, y, z, sx, sy, sz):
    """How much cloud lies between a place and the sun."""
    much, step = 0.0, 0.05
    far = 0.0
    for k in range(9):
        far += step
        much += dense(clouds, lobes, near, many, lumps, hills, x + sx * far, y + sy * far, z + sz * far, k < 4)[0] * step
        step *= 1.5
    return much


@njit(parallel=True, cache=True, fastmath=True)
def march(clouds, lobes, lumps, hills, wide, high, west, east):
    out = np.zeros((4, high, wide), np.float32)
    top = clouds[:, 3].max() + 0.2
    low = clouds[:, 4].min() - 0.05
    for row in prange(high):
        near = np.zeros(len(clouds), np.int64)
        t = (row + 0.5) / high
        up = np.sin(t * t * 0.5 * np.pi * 0.62 + t * 0.5 * np.pi * 0.38)
        flat = np.sqrt(1 - up * up)
        for col in range(wide):
            a = (col + 0.5) / wide * 2 * np.pi
            dx, dz = np.cos(a) * flat, np.sin(a) * flat
            rise = max(up, 0.004)
            many = 0
            for n in range(len(clouds)):
                c = clouds[n]
                along = (c[0] * dx + c[1] * dz) / max(flat, 1e-6)
                if along > -c[2] - 1.5 and abs(c[0] * dz - c[1] * dx) / max(flat, 1e-6) < c[2] + 1.5:
                    near[many] = n
                    many += 1
            # The earth is round: far away they sink behind the horizon
            at, end = low / rise, min(top / rise, FAR)
            if at > 40:
                at = 40.0
            clear, first = 1.0, FAR
            sums0 = sums1 = sums2 = 0.0
            # Not all begin at the same place, or one sees the steps
            at += 0.04 * ((row * 1973 + col * 9277 + 26699) % 1000 / 1000.0)
            cw = dx * west[0] + up * west[1] + dz * west[2]
            ce = dx * east[0] + up * east[1] + dz * east[2]
            for _ in range(420):
                if at > end or clear < 0.01:
                    break
                x, z = dx * at, dz * at
                y = up * at + at * at / 12742.0
                d, gap = dense(clouds, lobes, near, many, lumps, hills, x, y, z, True)
                if d <= 0:
                    at += max(gap, 0.03 + at * 0.0008)
                    continue
                step = 0.034 + at * 0.0012
                first = min(first, at)
                through = np.exp(-d * step)
                part = clear * (1 - through)
                for which in range(2):
                    s, c = (west, cw) if which == 0 else (east, ce)
                    much = shade(clouds, lobes, near, many, lumps, hills, x, y, z, s[0], s[1], s[2])
                    # Light that was scattered again and again gets further in,
                    # and no longer knows where it came from
                    sun, power, less, g = 0.0, 1.0, 1.0, 0.62
                    for _k in range(4):
                        phase = (1 - g * g) / (1 + g * g - 2 * g * c) ** 1.5 * 0.7 + 0.3
                        sun += power * np.exp(-much * less) * phase
                        power *= 0.55
                        less *= 0.28
                        g *= 0.5
                    if which == 0:
                        sums0 += part * sun
                    else:
                        sums1 += part * sun
                over = 0.0
                for k in range(3):
                    over += dense(clouds, lobes, near, many, lumps, hills, x, y + 0.08 * 2.4**k, z, False)[0] * 0.09 * 2.4**k
                _, _, foot = body(clouds, lobes, near, many, x, y, z)
                sums2 += part * (0.3 + 0.7 * np.exp(-over * 0.3)) * (0.62 + 0.38 * min(max(foot / 1.2, 0.0), 1.0))
                clear *= through
                at += step
            # Into the haze with those far away
            fade = 1 - min(max((first - 22) / 50, 0.0), 1.0) if first < FAR else 1.0
            fade *= min(max((up - 0.006) / 0.02, 0.0), 1.0)
            sums0, sums1, sums2, clear = sums0 * fade, sums1 * fade, sums2 * fade, 1 - (1 - clear) * fade
            # Ice far above, combed by the wind: a few feathers, askew to the streets
            px, pz = dx / (up + 0.2), dz / (up + 0.2)
            px, pz = 0.77 * px + 0.64 * pz, 0.77 * pz - 0.64 * px
            bend = look(hills, px * 0.09 + 0.1, 0.13, pz * 0.09 + 0.4)
            pz += 0.9 * bend + 0.05 * look(lumps, px * 0.9, 0.4, pz * 0.9)
            px += 0.5 * look(hills, px * 0.12 + 0.6, 0.71, pz * 0.12)
            where = min(max(look(hills, px * 0.11 + 0.62, 0.33, pz * 0.13 + 0.1) * 2.9 - 1.5, 0.0), 1.0)
            hair = 0.5 * look(hills, px * 0.14, 0.5, pz * 0.85) + 0.32 * look(hills, px * 0.3 + 0.5, 0.25, pz * 2.3) + 0.18 * look(hills, px * 0.8, 0.1, pz * 5.1)
            veil = where * max(hair - 0.4, 0.0) * 1.15 * min(max(up - 0.05, 0.0) * 5.0, 1.0)
            sums0 += clear * veil * 1.3
            sums1 += clear * veil * 1.3
            sums2 += clear * veil
            clear *= 1 - veil
            whole = max(1 - clear, 1e-4)
            out[0, row, col] = 1 - clear
            out[1, row, col] = sums0 / whole
            out[2, row, col] = sums1 / whole
            out[3, row, col] = sums2 / whole
    return out


def main():
    stretch = lambda a: ((a - np.quantile(a, 0.01)) / (np.quantile(a, 0.99) - np.quantile(a, 0.01))).clip(0, 1).astype(np.float32)
    hills = stretch(0.56 * slopes(4, grid(4, 3)) + 0.28 * slopes(8, grid(8, 5)) + 0.16 * slopes(17, grid(17, 7)))
    lumps = stretch(0.72 * worley(5, grid(5, 11)) + 0.28 * worley(11, grid(11, 13)))
    norm = lambda v: v / np.linalg.norm(v)
    clouds, lobes = field()
    out = march(clouds, lobes, lumps, hills, WIDE, HIGH, norm(WEST), norm(EAST))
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


if __name__ == "__main__":
    main()
