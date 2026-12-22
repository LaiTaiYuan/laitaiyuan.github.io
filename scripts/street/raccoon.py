"""The raccoon who minds maps and pictures: beanie, parka, a big ringed tail."""

import math

from anatomy import (crease, laces, lids, paw, plume, plume_at, pocket, reach_to, shoe, sleeve, sole, trousers,
                     weave)
from clay import (ball, brick, clamp, coat, egg, fast, ink, mix, noise, rgb, ring, rod, shape, smax, smin, step,
                  turn)

GREY = rgb("#a79a90")
DUSK = rgb("#6f635d")
BLACK = rgb("#2b2527")
WHITE = rgb("#fff6ea")
PINK = rgb("#c89a92")
NOSE = rgb("#1c1618")
MOUTH = rgb("#6d1a1f")
TONGUE = rgb("#ef7f80")
KNIT = rgb("#f2701d")
KNIT_DARK = rgb("#b8460c")
PARKA = rgb("#1f6a4c")
LINING = rgb("#e8d9b8")
KHAKI = rgb("#b89a6c")
SHOE = rgb("#f07a22")
SOLE = rgb("#f6f1e6")
PACK = rgb("#6d7a45")

EYE = (0.126, -0.222, 0.018)
EYE_R = 0.107
IRIS_R = 0.069
LID = rgb("#3a3234")
IRIS = rgb("#7a4a22")


# --- Head ---------------------------------------------------------------------
@fast
def smile(x, y, z):
    top = z - (-0.15 + 3.4 * x * x)
    low = (-0.212 + 8.6 * x * x) - z
    return smax(smax(top, low, 0.014), y + 0.22, 0.02)


@fast
def tongue(x, y, z):
    return egg(x, y + 0.285, z + 0.208, 0.046, 0.085, 0.027)


@fast
def nose(x, y, z):
    return smin(egg(x, y + 0.43, z + 0.062, 0.044, 0.03, 0.028),
                egg(x, y + 0.42, z + 0.078, 0.017, 0.02, 0.02), 0.012)


@fast
def ear(x, y, z, side):
    x, y, z = x * side - 0.255, y - 0.04, z - 0.25
    x, z = turn(x, z, 0.42)
    x, y = turn(x, y, 0.4)
    d = egg(x, y, z - 0.02, 0.098, 0.042, 0.122)
    hollow = egg(x, y + 0.04, z - 0.022, 0.068, 0.034, 0.088)
    return smax(d, -hollow, 0.02), hollow


@fast
def beanie(x, y, z):
    """Knitted cap: the crown and the folded band, tipped back a little."""
    y, z = turn(y - 0.03, z, -0.2)
    q = math.atan2(x, -y)
    rib = 0.005 * math.sin(q * 46.0)
    crown = smax(egg(x, y, z - 0.05, 0.352, 0.335, 0.335) - rib * step(0.4, 0.2, z), 0.12 - z, 0.03)
    crown = smin(crown, egg(x, y - 0.02, z - 0.395, 0.055, 0.055, 0.05) + 0.006 * noise(x * 70, y * 70, z * 70), 0.012)
    r = math.sqrt((x / 1.03) ** 2 + (y / 0.98) ** 2)
    band = smax(abs(r - 0.332 + 0.35 * max(z - 0.15, 0.0)) - 0.022 - rib, abs(z - 0.155) - 0.05, 0.022)
    return crown, band


@shape
def head(x, y, z):
    s = 1.0 if x > 0 else -1.0
    ax = abs(x)
    d = egg(x, y - 0.01, z - 0.01, 0.34, 0.315, 0.3)
    d = smin(d, egg(ax - 0.17, y + 0.075, z + 0.115, 0.165, 0.185, 0.13), 0.1)
    # Broad cheek fur, three clumps
    d = smin(d, rod(ax, y, z, 0.25, 0.0, -0.04, 0.405, 0.03, -0.045, 0.095, 0.022), 0.08)
    d = smin(d, rod(ax, y, z, 0.24, 0.0, -0.1, 0.385, 0.03, -0.145, 0.09, 0.02), 0.07)
    d = smin(d, rod(ax, y, z, 0.2, 0.0, -0.16, 0.3, 0.03, -0.235, 0.085, 0.018), 0.07)
    # A longer, finer muzzle
    d = smin(d, rod(x, y, z, 0.0, -0.2, -0.085, 0.0, -0.36, -0.092, 0.125, 0.066), 0.07)
    d = smin(d, egg(ax - 0.045, y + 0.345, z + 0.104, 0.068, 0.075, 0.052), 0.045)
    d = smin(d, egg(x, y + 0.29, z + 0.196, 0.07, 0.078, 0.046), 0.05)
    d = smax(d, -smile(x, y, z), 0.014)
    d = min(d, tongue(x, y, z))
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    d = smax(d, -ball(ex, ey, ez, EYE_R + 0.003), 0.012)
    d = smin(d, lids(ex, ey, ez, EYE_R, 0.09, 0.072, 1.9, 0.0, 1.0, 0.009), 0.012)
    crown, band = beanie(x, y, z)
    e, _ = ear(x, y, z, s)
    d = smin(min(d, smin(crown, band, 0.006)), e, 0.02)
    return smin(d, nose(x, y, z), 0.008)


@shape
def head_paint(x, y, z, nx, ny, nz):
    s = 1.0 if x > 0 else -1.0
    ax = abs(x)
    w = 0.016 * noise(x * 20, y * 20, z * 20)
    r, g, b = coat(GREY[0], GREY[1], GREY[2], DUSK, 0.7 * step(0.0, 0.25, y + w))
    front = step(0.1, 0.0, y)
    # White brows and muzzle, black mask that droops towards the cheeks
    mx, mz = turn(ax - 0.165, z + 0.02, -0.5)
    mask = math.sqrt((mx / 0.175) ** 2 + (mz / 0.105) ** 2) - 1.0
    bx, bz = turn(ax - 0.17, z - 0.085, -0.42)
    white = min(math.sqrt((bx / 0.2) ** 2 + (bz / 0.06) ** 2) - 1.0, 4.0 * egg(ax - 0.05, y + 0.36, z + 0.115, 0.115, 0.14, 0.075))
    white = min(white, 4.0 * egg(ax - 0.22, y + 0.12, z + 0.185, 0.17, 0.2, 0.075))
    white = min(white, 4.0 * egg(x, y + 0.26, z + 0.2, 0.14, 0.16, 0.085))
    r, g, b = coat(r, g, b, WHITE, front * step(0.12, -0.12, white + 8 * w))
    r, g, b = coat(r, g, b, BLACK, front * step(0.1, -0.1, mask + 6 * w))
    # Grey down the middle of the nose
    r, g, b = coat(r, g, b, DUSK, 0.9 * step(0.034, 0.014, ax + w) * step(-0.055, -0.02, z) * step(-0.18, -0.24, y))
    fur, gloss = 1.0, 0.12
    e, hollow = ear(x, y, z, s)
    t = step(0.012, 0.0, e)
    r, g, b = coat(r, g, b, BLACK, t)
    r, g, b = coat(r, g, b, WHITE, t * step(0.012, 0.028, hollow) * step(0.03, -0.01, y))
    r, g, b = coat(r, g, b, PINK, t * step(0.01, -0.004, hollow))
    fur *= 1.0 - 0.8 * step(0.02, 0.0, hollow)
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    q = math.sqrt(ex * ex + ey * ey + ez * ez)
    fur *= 1.0 - step(EYE_R + 0.045, EYE_R + 0.016, q)
    r, g, b = coat(r, g, b, DUSK, 0.55 * step(EYE_R + 0.02, EYE_R + 0.014, q))
    r, g, b = ink(r, g, b, step(EYE_R + 0.0125, EYE_R + 0.007, q) * step(0.0, -0.03, ey))
    m = smile(x, y, z)
    t = step(0.002, -0.006, m)
    if t > 0:
        r, g, b = coat(r, g, b, MOUTH, t)
        deep = 1.0 - 0.7 * step(-0.36, -0.25, y) * t
        r, g, b = r * deep, g * deep, b * deep
        r, g, b = coat(r, g, b, TONGUE, step(0.003, -0.005, tongue(x, y, z)))
        gloss = mix(gloss, 0.55, t)
    fur *= 1.0 - step(0.07, 0.006, m)
    r, g, b = ink(r, g, b, 0.5 * step(0.009, 0.002, abs(m)))
    line = step(0.008, 0.002, ax) * step(-0.06, -0.085, z) * step(-0.158, -0.138, z) * step(-0.36, -0.39, y)
    r, g, b = ink(r, g, b, 0.7 * line)
    n = nose(x, y, z)
    t = step(0.006, 0.0005, n)
    r, g, b = coat(r, g, b, NOSE, t)
    fur *= 1.0 - step(0.03, 0.004, n)
    gloss = mix(gloss, 0.9, t)
    crown, band = beanie(x, y, z)
    t = step(0.004, 0.0, min(crown, band)) * step(0.0, 0.004, e)
    yy, zz = turn(y - 0.03, z, -0.2)
    q = math.atan2(x, -yy)
    knit = 0.5 + 0.5 * math.sin(q * 46.0)
    stitch = 0.5 + 0.5 * math.sin(zz * 260.0 + 2.4 * abs(math.sin(q * 23.0)))
    kr, kg, kb = coat(KNIT[0], KNIT[1], KNIT[2], KNIT_DARK, 0.5 * (1 - knit) + 0.3 * (1 - stitch))
    r, g, b = coat(r, g, b, (kr, kg, kb), t)
    fur *= 1.0 - step(0.012, 0.0, min(crown, band))
    return r, g, b, clamp(fur), gloss


# --- Body -----------------------------------------------------------------------
HEAD_AT = (0.0, -0.035, 1.19)
HEAD_TURN = (0.0, 0.05, 0.0)


@fast
def trunk(x, y, z):
    d = rod(x, y / 0.88, z, 0.0, 0.02, 0.53, 0.0, 0.0, 0.8, 0.195, 0.158) * 0.93
    return smin(d, rod(x, y, z, 0.0, 0.0, 0.8, 0.0, -0.01, 0.96, 0.1, 0.085), 0.07)


@fast
def pack(x, y, z):
    d = brick(x, y - 0.255, z - 0.68, 0.16, 0.085, 0.2, 0.065)
    d = min(d, brick(x, y - 0.335, z - 0.61, 0.11, 0.035, 0.09, 0.03))
    return min(d, brick(abs(x) - 0.165, y - 0.26, z - 0.6, 0.03, 0.055, 0.075, 0.025))


@fast
def straps(x, y, z):
    s = smax(abs(trunk(x, y, z) - 0.05) - 0.009, abs(abs(x) - 0.118) - 0.021, 0.008)
    return smax(s, smax(0.56 - z, z - 0.93, 0.01), 0.01)


@shape
def torso(x, y, z):
    base = trunk(x, y, z)
    d = base - 0.036 - 0.013 * crease(x, y, z * 0.62, 0.12, 21.0)
    d = smin(d, rod(abs(x), y, z, 0.1, 0.0, 0.81, 0.175, 0.0, 0.835, 0.11, 0.1), 0.06)
    # Quilting: soft horizontal channels
    d += 0.004 * step(0.75, 1.0, math.cos((z - 0.46) * 2.0 * math.pi / 0.092))
    d = min(d, smax(base - 0.05, abs(z - 0.482) - 0.03, 0.014))
    d = smax(d, 0.45 - z, 0.02)
    # Zip and collar with its hood behind
    d = min(d, smax(smax(abs(x) - 0.01, base - 0.052, 0.006), smax(y + 0.02, 0.47 - z, 0.01), 0.006))
    collar = smax(abs(math.sqrt(x * x + (y + 0.0) ** 2) - 0.14 - 0.3 * (z - 0.93)) - 0.02, abs(z - 0.93 - 0.2 * y) - 0.05, 0.02)
    d = smin(d, collar, 0.02)
    hood = smin(ring(x, (y - 0.05) * 0.92, z - 0.92 + 0.25 * y, 0.15, 0.05), egg(x, y - 0.17, z - 0.86, 0.13, 0.085, 0.1), 0.05)
    d = smin(d, smax(hood - 0.006 * crease(x, y, z, 0.08, 2.0), 0.03 - y, 0.03), 0.015)
    # Two slanted pockets
    px, pz = turn(abs(x) - 0.118, z - 0.585, 0.25)
    d = min(d, smax(smax(abs(px) - 0.008, abs(pz) - 0.045, 0.006), smax(base - 0.056, y, 0.01), 0.006))
    return min(d, min(straps(x, y, z), pack(x, y, z)))


@shape
def torso_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    r, g, b = PARKA[0] * v, PARKA[1] * v, PARKA[2] * v
    ax = abs(x)
    r, g, b = ink(r, g, b, 0.35 * step(0.9, 1.0, math.cos((z - 0.46) * 2.0 * math.pi / 0.092)) * step(0.9, 0.86, z))
    front = step(0.0, -0.05, y)
    zipper = step(0.012, 0.009, ax) * front * step(0.98, 0.97, z)
    r, g, b = coat(r, g, b, (0.75, 0.56, 0.2), 0.8 * zipper * step(0.2, 0.6, math.sin(z * 500.0) + 0.5))
    inner = step(0.142, 0.13, math.sqrt(x * x + y * y)) * step(0.9, 0.92, z)
    r, g, b = coat(r, g, b, LINING, inner)
    k = min(straps(x, y, z), pack(x, y, z))
    t = step(0.004, 0.0005, k)
    r, g, b = coat(r, g, b, (PACK[0] * v, PACK[1] * v, PACK[2] * v), t)
    seam = abs(brick(x, y - 0.335, z - 0.61, 0.11, 0.035, 0.09, 0.03) - 0.002)
    r, g, b = ink(r, g, b, 0.5 * t * step(0.006, 0.001, seam) * step(0.2, 0.24, y))
    r, g, b = ink(r, g, b, 0.5 * t * step(0.006, 0.002, abs(z - 0.775)) * step(0.2, 0.24, y))
    return r, g, b, 0.0, 0.14


@shape
def legs(x, y, z):
    s = 1.0 if x > 0 else -1.0
    d = trousers(x, y, z, 0.47, 0.3, 0.13, 0.1, 0.086, 0.06)
    return min(d, pocket(x * s, y, z, 0.197, -0.005, 0.335, -math.pi / 2, 0.052, 0.018, 0.06))


@shape
def legs_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    r, g, b = KHAKI[0] * v, KHAKI[1] * v, KHAKI[2] * v
    ax = abs(x)
    r, g, b = coat(r, g, b, (KHAKI[0] * 1.3, KHAKI[1] * 1.3, KHAKI[2] * 1.3), step(0.196, 0.186, z))
    q = step(0.004, 0.0015, abs(y)) * step(0.0, 0.02, abs(ax - 0.1) - 0.05)
    p = pocket(ax, y, z, 0.197, -0.005, 0.335, -math.pi / 2, 0.052, 0.018, 0.06)
    q = max(q, step(0.007, 0.002, abs(p - 0.004)))
    r, g, b = ink(r, g, b, 0.35 * q)
    return r, g, b, 0.0, 0.06


FEET = ((0.108, 0.0, 0.34), (-0.108, -0.01, -0.26))


@shape
def shoes(x, y, z):
    fx, fy, fa = FEET[0 if x > 0 else 1]
    px, py = turn(x - fx, y - fy, fa)
    return min(shoe(px, py, z, 1.0), min(sole(px, py, z, 1.0), laces(px, py, z, 1.0)))


@shape
def shoes_paint(x, y, z, nx, ny, nz):
    fx, fy, fa = FEET[0 if x > 0 else 1]
    px, py = turn(x - fx, y - fy, fa)
    up, so, la = shoe(px, py, z, 1.0), sole(px, py, z, 1.0), laces(px, py, z, 1.0)
    r, g, b = SHOE
    r, g, b = coat(r, g, b, SOLE, step(-0.142, -0.152, py) * step(0.1, 0.09, z))
    r, g, b = coat(r, g, b, SOLE, step(0.002, -0.001, min(so, la) - up))
    r, g, b = coat(r, g, b, KNIT_DARK, step(0.004, 0.0015, abs(z - 0.02)) * step(0.002, -0.001, so - up))
    return r, g, b, 0.0, 0.25


# --- Arms: holding up the pictures --------------------------------------------------
R_S, R_E, R_H = (-0.175, 0.0, 0.84), (-0.345, -0.11, 0.66), (-0.305, -0.335, 0.7)
L_S, L_E, L_H = (0.175, 0.0, 0.84), (0.345, -0.11, 0.65), (0.285, -0.335, 0.67)


@fast
def hand_r(x, y, z):
    px, py, pz = reach_to(x, y, z, R_H, 0.42, 0.25, 1.35)
    return paw(px, py, pz, -1.0, 0.75, 1.2)


@fast
def hand_l(x, y, z):
    px, py, pz = reach_to(x, y, z, L_H, -0.42, 0.25, -1.35)
    return paw(px, py, pz, 1.0, 0.75, 1.2)


@shape
def arm_r(x, y, z):
    fore = rod(x, y, z, R_E[0], R_E[1], R_E[2], R_H[0], R_H[1], R_H[2], 0.056, 0.044)
    return min(sleeve(x, y, z, R_S, R_E, R_H, 1.05, 0.66, 2.0), smin(fore, hand_r(x, y, z), 0.035))


@shape
def arm_l(x, y, z):
    fore = rod(x, y, z, L_E[0], L_E[1], L_E[2], L_H[0], L_H[1], L_H[2], 0.056, 0.044)
    return min(sleeve(x, y, z, L_S, L_E, L_H, 1.05, 0.66, 12.0), smin(fore, hand_l(x, y, z), 0.035))


@fast
def arm_colour(x, y, z, cloth, skin):
    if cloth < skin:
        v = weave(x, y, z)
        return PARKA[0] * v, PARKA[1] * v, PARKA[2] * v, 0.0, 0.14
    return BLACK[0] * 1.3, BLACK[1] * 1.3, BLACK[2] * 1.3, 0.25, 0.2


@shape
def arm_r_paint(x, y, z, nx, ny, nz):
    fore = rod(x, y, z, R_E[0], R_E[1], R_E[2], R_H[0], R_H[1], R_H[2], 0.056, 0.044)
    return arm_colour(x, y, z, sleeve(x, y, z, R_S, R_E, R_H, 1.05, 0.66, 2.0), min(fore, hand_r(x, y, z)))


@shape
def arm_l_paint(x, y, z, nx, ny, nz):
    fore = rod(x, y, z, L_E[0], L_E[1], L_E[2], L_H[0], L_H[1], L_H[2], 0.056, 0.044)
    return arm_colour(x, y, z, sleeve(x, y, z, L_S, L_E, L_H, 1.05, 0.66, 12.0), min(fore, hand_l(x, y, z)))


# --- Tail ---------------------------------------------------------------------------
TAIL = ((0.05, 0.16, 0.47), (0.2, 0.3, 0.38), (0.39, 0.37, 0.42), (0.52, 0.35, 0.58), (0.55, 0.32, 0.78))
TAIL_R = (0.075, 0.108, 0.125, 0.115, 0.05)


@shape
def tail(x, y, z):
    return plume(x, y, z, TAIL, TAIL_R, 5, 0.06)


@shape
def tail_paint(x, y, z, nx, ny, nz):
    at = plume_at(x, y, z, TAIL, 5)
    f = step(-0.15, 0.25, math.sin(at * 7.6 - 0.6 + 0.6 * noise(x * 20, y * 20, z * 20)))
    r, g, b = coat(GREY[0], GREY[1], GREY[2], BLACK, f)
    r, g, b = coat(r, g, b, BLACK, step(3.45, 3.65, at + 0.05 * noise(x * 40, y * 40, z * 40)))
    return r, g, b, 1.0, 0.12


PARTS = {
    "head": (head, head_paint, (-0.48, -0.52, -0.36), (0.48, 0.44, 0.52)),
    "torso": (torso, torso_paint, (-0.36, -0.28, 0.42), (0.36, 0.4, 1.06)),
    "legs": (legs, legs_paint, (-0.28, -0.2, 0.1), (0.28, 0.2, 0.62)),
    "shoes": (shoes, shoes_paint, (-0.28, -0.3, -0.01), (0.28, 0.14, 0.24)),
    "arm_r": (arm_r, arm_r_paint, (-0.5, -0.6, 0.5), (-0.02, 0.14, 0.98)),
    "arm_l": (arm_l, arm_l_paint, (0.0, -0.6, 0.48), (0.5, 0.14, 0.98)),
    "tail": (tail, tail_paint, (-0.06, 0.04, 0.22), (0.72, 0.54, 0.88)),
}
