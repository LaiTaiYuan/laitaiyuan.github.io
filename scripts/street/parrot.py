"""The mint cockatoo who teaches at the whiteboard, standing on a crate."""

import math

from anatomy import along, crease, lids, weave
from clay import (ball, bend, brick, clamp, coat, egg, fast, ink, mix, noise, rgb, ring, rod, shape, smax, smin,
                  step)

MINT = rgb("#7fe0bd")
LIGHT = rgb("#d6fbec")
DEEP = rgb("#35b592")
BEAK = rgb("#ffb22e")
TIP = rgb("#f08a1c")
MOUTH = rgb("#7a1f1c")
TONGUE = rgb("#ef8a80")
BLUSH = rgb("#ff9a5a")
HOODIE = rgb("#fbf2e0")
CORD = rgb("#2f6fe0")
PACK = rgb("#f28a22")
PACK_DARK = rgb("#c9620f")
CLAW = rgb("#f5a02c")

EYE = (0.137, -0.186, 0.052)
EYE_R = 0.094
IRIS_R = 0.064
LID = rgb("#a9efd6")
IRIS = rgb("#3a2a4d")
LOOK = -0.12


# --- Head ---------------------------------------------------------------------
@fast
def upper_beak(x, y, z):
    d = bend(x * 0.86, y, z, 0.0, -0.2, -0.02, 0.0, -0.335, -0.03, 0.0, -0.405, -0.135, 0.092, 0.07, 0.012, 0.05)
    return d


@fast
def lower_beak(x, y, z):
    return bend(x, y, z, 0.0, -0.2, -0.13, 0.0, -0.28, -0.165, 0.0, -0.335, -0.15, 0.06, 0.044, 0.02, 0.03)


@fast
def gape(x, y, z):
    """The gap between the two halves of the beak."""
    return smax(egg(x, y + 0.29, z + 0.115, 0.16, 0.14, 0.03), y + 0.19, 0.02)


# Root, middle and tip of each crest feather
CREST = (
    (0.0, -0.11, 0.225, 0.012, -0.155, 0.35, 0.045, -0.11, 0.47),
    (-0.05, -0.06, 0.235, -0.105, -0.07, 0.375, -0.185, -0.01, 0.485),
    (0.05, -0.04, 0.235, 0.1, -0.04, 0.4, 0.15, 0.05, 0.53),
    (0.0, 0.02, 0.24, -0.02, 0.06, 0.44, -0.04, 0.19, 0.59),
    (-0.045, 0.09, 0.225, -0.09, 0.19, 0.36, -0.15, 0.33, 0.43),
    (0.045, 0.11, 0.215, 0.08, 0.23, 0.33, 0.12, 0.37, 0.36),
)


@fast
def crest(x, y, z):
    d = 9.0
    for i in range(6):
        c = CREST[i]
        d = smin(d, bend(x, y, z, c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], 0.036, 0.05, 0.006, 0.05), 0.01)
    return d


@shape
def head(x, y, z):
    ax = abs(x)
    d = egg(x, y - 0.01, z, 0.272, 0.262, 0.268)
    d = smin(d, egg(ax - 0.12, y + 0.06, z + 0.1, 0.15, 0.17, 0.13), 0.08)
    # Cheek feathers
    d = smin(d, rod(ax, y, z, 0.2, -0.02, -0.06, 0.3, 0.05, -0.1, 0.09, 0.022), 0.06)
    d = smin(d, rod(ax, y, z, 0.17, -0.02, -0.13, 0.25, 0.05, -0.2, 0.09, 0.02), 0.06)
    d = smin(d, crest(x, y, z), 0.025)
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    beak = smin(upper_beak(x, y, z), lower_beak(x, y, z), 0.01)
    beak = smax(beak, -gape(x, y, z), 0.012)
    beak = min(beak, egg(x, y + 0.27, z + 0.125, 0.036, 0.07, 0.018))
    d = smin(d, beak, 0.014)
    d = smax(d, -ball(ex, ey, ez, EYE_R + 0.003), 0.012)
    return smin(d, lids(ex, ey, ez, EYE_R, 0.086, 0.074, 1.5, 0.0, 1.0, 0.008), 0.012)


@fast
def scallops(u, v, size):
    """Overlapping feather tips, 0 at the edge of each to 1."""
    v = v / size
    row = math.floor(v)
    u = u / size + 0.5 * (row - 2.0 * math.floor(row / 2.0))
    fx, fy = u - math.floor(u) - 0.5, v - row
    return clamp((0.62 - math.sqrt(fx * fx + (fy - 0.62) ** 2 * 0.8)) * 4.0)


@shape
def head_paint(x, y, z, nx, ny, nz):
    ax = abs(x)
    w = 0.02 * noise(x * 18, y * 18, z * 18)
    r, g, b = coat(MINT[0], MINT[1], MINT[2], LIGHT, 0.85 * step(-0.02, -0.2, z + 0.4 * (y + 0.1) + w))
    f = scallops(math.atan2(x, -y) * 0.27, z, 0.062)
    r, g, b = coat(r, g, b, DEEP, 0.4 * (1.0 - f) * step(-0.05, 0.1, y + 0.3 * z))
    # Crest: deeper at the root, pale tips
    c = crest(x, y, z)
    t = step(0.02, 0.0, c) * step(0.23, 0.29, z)
    r, g, b = coat(r, g, b, DEEP, 0.55 * t * step(0.42, 0.28, z))
    r, g, b = coat(r, g, b, LIGHT, 0.8 * t * step(0.36, 0.5, z + 0.35 * max(y, 0.0)))
    q = math.sqrt((ax - 0.2) ** 2 + (z + 0.075) ** 2)
    r, g, b = coat(r, g, b, BLUSH, 0.85 * step(0.075, 0.03, q) * step(0.0, -0.06, y))
    fur, gloss = 0.75, 0.1
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    q = math.sqrt(ex * ex + ey * ey + ez * ez)
    fur *= 1.0 - step(EYE_R + 0.045, EYE_R + 0.014, q)
    r, g, b = coat(r, g, b, LIGHT, 0.8 * step(EYE_R + 0.03, EYE_R + 0.016, q))
    r, g, b = ink(r, g, b, step(EYE_R + 0.0115, EYE_R + 0.006, q) * step(0.0, -0.03, ey))
    k = min(upper_beak(x, y, z), lower_beak(x, y, z))
    m = gape(x, y, z)
    tongue = egg(x, y + 0.27, z + 0.125, 0.036, 0.07, 0.018)
    t = step(0.007, 0.0, min(k, tongue))
    r, g, b = coat(r, g, b, BEAK, t)
    r, g, b = coat(r, g, b, TIP, t * 0.85 * step(-0.06, -0.15, z + 0.3 * (y + 0.36)))
    hole = step(0.003, -0.006, m)
    r, g, b = coat(r, g, b, MOUTH, t * hole)
    r, g, b = coat(r, g, b, TONGUE, t * step(0.004, 0.0, tongue))
    # Nostrils
    r, g, b = ink(r, g, b, 0.8 * step(0.011, 0.006, math.sqrt((ax - 0.034) ** 2 + (z - 0.028) ** 2)) * step(-0.2, -0.24, y))
    fur *= 1.0 - step(0.03, 0.004, k)
    return r, g, b, clamp(fur), mix(gloss, 0.8, t)


# --- Body: feet at z = 0 ----------------------------------------------------------
HEAD_AT = (0.0, -0.03, 0.79)
HEAD_TURN = (0.0, 0.0, 0.0)
MIDDLE = 0.62
ZOOM = 0.82


@fast
def trunk(x, y, z):
    d = egg(x, y - 0.01, z - 0.375, 0.225, 0.205, 0.255)
    return smin(d, rod(x, y, z, 0.0, 0.0, 0.5, 0.0, -0.01, 0.66, 0.15, 0.11), 0.08)


@fast
def pack(x, y, z):
    d = brick(x, y - 0.245, z - 0.42, 0.15, 0.075, 0.165, 0.06)
    return min(d, brick(x, y - 0.325, z - 0.36, 0.105, 0.03, 0.08, 0.028))


@fast
def straps(x, y, z):
    s = smax(abs(trunk(x, y, z) - 0.034) - 0.009, abs(abs(x) - 0.13 - 0.02 * step(0.5, 0.3, z)) - 0.022, 0.008)
    return smax(s, smax(0.29 - z, y - 0.2, 0.01), 0.01)


@fast
def cords(x, y, z):
    ax = abs(x)
    d = bend(ax, y, z, 0.05, -0.135, 0.6, 0.058, -0.185, 0.53, 0.05, -0.226, 0.44, 0.008, 0.008, 0.008, 0.01)
    return min(d, rod(ax, y, z, 0.05, -0.226, 0.445, 0.049, -0.232, 0.415, 0.011, 0.012))


@shape
def torso(x, y, z):
    base = trunk(x, y, z)
    d = base - 0.026 - 0.012 * crease(x, y, z * 0.6, 0.12, 5.0)
    d = smin(d, rod(abs(x), y, z, 0.1, 0.0, 0.52, 0.19, 0.0, 0.5, 0.1, 0.085), 0.06)
    # Ribbed hem
    q = math.atan2(x, -y)
    hem = smax(base - 0.03 - 0.0035 * math.sin(q * 60), abs(z - 0.195) - 0.03, 0.012)
    d = smax(smin(d, hem, 0.008), 0.165 - z, 0.012)
    # Hood lying round the neck
    hood = ring(x, (y - 0.03) * 0.9, z - 0.635 + 0.32 * y, 0.128, 0.042)
    hood = smin(hood, egg(x, y - 0.15, z - 0.6, 0.12, 0.07, 0.085), 0.05)
    d = smin(d, hood - 0.006 * crease(x, y, z, 0.08, 2.0), 0.012)
    # Pouch
    p = smax(smax(abs(x) - 0.125 + 0.35 * step(0.27, 0.36, z) * 0.12, abs(z - 0.31) - 0.055, 0.015), base - 0.042, 0.012)
    d = min(d, smax(p, y + 0.05, 0.01))
    d = min(d, cords(x, y, z))
    d = min(d, straps(x, y, z))
    return min(d, pack(x, y, z))


@shape
def torso_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    r, g, b = HOODIE[0] * v, HOODIE[1] * v, HOODIE[2] * v
    ax = abs(x)
    p = smax(ax - 0.125 + 0.35 * step(0.27, 0.36, z) * 0.12, abs(z - 0.31) - 0.055, 0.015)
    r, g, b = ink(r, g, b, 0.3 * step(0.005, 0.001, abs(p)) * step(0.0, -0.06, y))
    r, g, b = ink(r, g, b, 0.18 * step(0.23, 0.225, z) * step(0.22, 0.225, z))
    k = min(straps(x, y, z), pack(x, y, z))
    t = step(0.004, 0.0005, k)
    r, g, b = coat(r, g, b, (PACK[0] * v, PACK[1] * v, PACK[2] * v), t)
    seam = abs(brick(x, y - 0.325, z - 0.36, 0.105, 0.03, 0.08, 0.028) - 0.002)
    r, g, b = coat(r, g, b, PACK_DARK, 0.8 * t * step(0.006, 0.001, seam) * step(0.2, 0.24, y))
    r, g, b = coat(r, g, b, PACK_DARK, 0.8 * t * step(0.006, 0.002, abs(z - 0.5)) * step(0.2, 0.24, y))
    r, g, b = coat(r, g, b, CORD, step(0.004, 0.0005, cords(x, y, z)))
    return r, g, b, 0.0, 0.08


@fast
def leg(x, y, z):
    x = abs(x) - 0.085
    d = rod(x, y, z, 0.0, 0.015, 0.05, 0.0, 0.0, 0.2, 0.026, 0.034)
    for i in range(3):
        a = (i - 1) * 0.5
        s, c = math.sin(a), math.cos(a)
        d = smin(d, bend(x, y, z, 0.0, 0.0, 0.042, 0.075 * s, -0.075 * c, 0.036, 0.125 * s, -0.125 * c, 0.016, 0.026, 0.025, 0.013, 0.015), 0.014)
    d = smin(d, bend(x, y, z, 0.0, 0.01, 0.042, 0.0, 0.07, 0.034, 0.0, 0.105, 0.015, 0.026, 0.022, 0.012, 0.015), 0.014)
    return d


@shape
def legs(x, y, z):
    d = leg(x, y, z) + 0.002 * math.sin(z * 190.0) * step(0.03, 0.06, z)
    thigh = egg(abs(x) - 0.085, y, z - 0.18, 0.07, 0.075, 0.07)
    return min(d, thigh)


@shape
def legs_paint(x, y, z, nx, ny, nz):
    thigh = egg(abs(x) - 0.085, y, z - 0.18, 0.07, 0.075, 0.07)
    t = step(0.004, 0.0, thigh)
    r, g, b = coat(CLAW[0], CLAW[1], CLAW[2], MINT, t)
    ax = abs(x) - 0.085
    q = math.sqrt(ax * ax + y * y)
    r, g, b = coat(r, g, b, (0.35, 0.12, 0.03), 0.8 * (1.0 - t) * step(0.118, 0.13, q))
    return r, g, b, 0.7 * t, 0.25


# --- Wings ------------------------------------------------------------------------
# The right one (viewer's right) points a stick at the board, the left one rests
# on the pouch. Sleeves end at the elbow, feathers take over.
R_S, R_E, R_H = (0.19, 0.0, 0.5), (0.355, -0.05, 0.47), (0.475, -0.05, 0.63)
L_S, L_E, L_H = (-0.19, 0.0, 0.5), (-0.33, -0.05, 0.36), (-0.2, -0.24, 0.31)
GRIP = (0.5, -0.06, 0.66)


@fast
def feathers(x, y, z, e, h, ux, uy, uz):
    """A wing from elbow e to wrist h whose feathers fan out along u."""
    d = rod(x, y, z, e[0], e[1], e[2], h[0], h[1], h[2], 0.06, 0.045)
    tx, ty, tz = h[0] - e[0], h[1] - e[1], h[2] - e[2]
    n = math.sqrt(tx * tx + ty * ty + tz * tz)
    tx, ty, tz = tx / n, ty / n, tz / n
    for i in range(5):
        t = i / 4.0
        a = mix(1.75, -0.1, t)
        ca, sa = math.cos(a), math.sin(a)
        ln = mix(0.11, 0.15, t)
        bx, by, bz = mix(e[0], h[0], 0.35 + 0.65 * t), mix(e[1], h[1], 0.35 + 0.65 * t), mix(e[2], h[2], 0.35 + 0.65 * t)
        d = smin(d, rod(x, y, z, bx, by, bz, bx + (tx * ca + ux * sa) * ln, by + (ty * ca + uy * sa) * ln,
                        bz + (tz * ca + uz * sa) * ln, 0.044, 0.018), 0.018)
    return d


@fast
def cloth(x, y, z, s, e, h, seed):
    ex, ey, ez = mix(e[0], h[0], 0.2), mix(e[1], h[1], 0.2), mix(e[2], h[2], 0.2)
    d = bend(x, y, z, s[0], s[1], s[2], e[0], e[1], e[2], ex, ey, ez, 0.088, 0.084, 0.08, 0.04)
    return d - 0.011 * crease(x, y, z, 0.085, seed)


@shape
def wing_r(x, y, z):
    return min(cloth(x, y, z, R_S, R_E, R_H, 2.0), feathers(x, y, z, R_E, R_H, 0.55, 0.1, -0.83))


@shape
def wing_l(x, y, z):
    return min(cloth(x, y, z, L_S, L_E, L_H, 12.0), feathers(x, y, z, L_E, L_H, -0.35, -0.3, -0.89))


@fast
def wing_colour(x, y, z, sleeve, wing, t):
    if sleeve < wing:
        v = weave(x, y, z)
        return HOODIE[0] * v, HOODIE[1] * v, HOODIE[2] * v, 0.0, 0.08
    r, g, b = coat(MINT[0], MINT[1], MINT[2], DEEP, 0.75 * step(0.75, 1.5, t + 0.1 * noise(x * 30, y * 30, z * 30)))
    r, g, b = coat(r, g, b, LIGHT, 0.6 * step(0.5, 0.2, t))
    return r, g, b, 0.45, 0.12


@shape
def wing_r_paint(x, y, z, nx, ny, nz):
    return wing_colour(x, y, z, cloth(x, y, z, R_S, R_E, R_H, 2.0),
                       feathers(x, y, z, R_E, R_H, 0.55, 0.1, -0.83), along(x, y, z, R_E, R_H))


@shape
def wing_l_paint(x, y, z, nx, ny, nz):
    return wing_colour(x, y, z, cloth(x, y, z, L_S, L_E, L_H, 12.0),
                       feathers(x, y, z, L_E, L_H, -0.35, -0.3, -0.89), along(x, y, z, L_E, L_H))


# --- Tail feathers ----------------------------------------------------------------
@fast
def quill(x, y, z, i):
    a = (-0.75, -0.42, -0.12)[i]
    ln = (0.27, 0.33, 0.29)[i]
    return bend(x, y, z, -0.04, 0.14, 0.22, -0.1 + 0.5 * a * ln, 0.28, 0.17, -0.12 + 1.15 * a * ln, 0.17 + ln, 0.07 + 0.03 * i,
                0.055, 0.052, 0.014, 0.05)


@shape
def tail(x, y, z):
    return smin(smin(quill(x, y, z, 0), quill(x, y, z, 1), 0.012), quill(x, y, z, 2), 0.012)


@shape
def tail_paint(x, y, z, nx, ny, nz):
    t = step(0.18, 0.46, math.sqrt((x + 0.04) ** 2 + (y - 0.14) ** 2))
    r, g, b = coat(MINT[0], MINT[1], MINT[2], DEEP, 0.85 * t)
    return r, g, b, 0.4, 0.12


PARTS = {
    "head": (head, head_paint, (-0.38, -0.5, -0.32), (0.38, 0.46, 0.64)),
    "torso": (torso, torso_paint, (-0.34, -0.3, 0.14), (0.34, 0.38, 0.76)),
    "legs": (legs, legs_paint, (-0.24, -0.18, -0.01), (0.24, 0.15, 0.27)),
    "wing_r": (wing_r, wing_r_paint, (0.08, -0.3, 0.24), (0.74, 0.22, 0.86)),
    "wing_l": (wing_l, wing_l_paint, (-0.5, -0.44, 0.1), (-0.02, 0.12, 0.62)),
    "tail": (tail, tail_paint, (-0.5, 0.06, 0.0), (0.06, 0.58, 0.32)),
}
