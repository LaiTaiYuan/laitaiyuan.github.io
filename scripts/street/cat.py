"""The ginger tabby with the camcorder."""

import math

from anatomy import (along, crease, laces, leaf_ear, lids, paw, plume, plume_at, pocket, reach_to, shoe, sleeve,
                     sole, trousers, weave)
from clay import (ball, bend, brick, clamp, coat, egg, fast, ink, mix, noise, rgb, ring, rod, shape, smax, smin,
                  step, turn)

ORANGE = rgb("#ee8a2a")
DEEP = rgb("#c65a14")
CREAM = rgb("#fff3e2")
PINK = rgb("#f2a093")
NOSE = rgb("#d9705f")
MOUTH = rgb("#6d1a1f")
TONGUE = rgb("#ec7f7d")
JACKET = rgb("#1f5fd0")
LINING = rgb("#17479f")
SHIRT = rgb("#f7efe0")
OLIVE = rgb("#6d7a3f")
WHITE = rgb("#f6f4ee")

EYE = (0.13, -0.226, 0.03)
EYE_R = 0.118
IRIS_R = 0.071


# --- Head: its middle at the origin -----------------------------------------
@fast
def smile(x, y, z):
    """The open mouth, as a solid to cut away."""
    top = z - (-0.146 + 3.2 * x * x)
    low = (-0.222 + 8.4 * x * x) - z
    return smax(smax(top, low, 0.014), y + 0.2, 0.02)


@fast
def tongue(x, y, z):
    return egg(x, y + 0.258, z + 0.218, 0.052, 0.09, 0.03)


@fast
def nose(x, y, z):
    return smin(egg(x, y + 0.383, z + 0.055, 0.037, 0.024, 0.021),
                egg(x, y + 0.378, z + 0.068, 0.014, 0.018, 0.018), 0.012)


@fast
def brow(ax, y, z):
    return bend(ax, y, z, 0.082, -0.264, 0.204, 0.136, -0.246, 0.229, 0.192, -0.2, 0.196, 0.009, 0.012, 0.005, 0.02)


@fast
def ear(x, y, z, side):
    x, y, z = x * side - 0.205, y - 0.035, z - 0.215
    x, z = turn(x, z, 0.38)
    x, y = turn(x, y, 0.36)
    return leaf_ear(x, y, z, 0.128, 0.305, 0.05, 0.022, 0.03)


@fast
def skull(x, y, z):
    return egg(x, y - 0.01, z - 0.015, 0.345, 0.32, 0.305)


@shape
def head(x, y, z):
    s = 1.0 if x > 0 else -1.0
    ax = abs(x)
    d = skull(x, y, z)
    d = smin(d, egg(ax - 0.17, y + 0.075, z + 0.115, 0.17, 0.19, 0.135), 0.1)
    # Cheek fur, two soft clumps
    d = smin(d, rod(ax, y, z, 0.255, 0.0, -0.08, 0.385, 0.03, -0.125, 0.095, 0.02), 0.08)
    d = smin(d, rod(ax, y, z, 0.215, 0.0, -0.15, 0.315, 0.03, -0.225, 0.085, 0.018), 0.07)
    # Forehead tuft
    d = smin(d, bend(x, y, z, 0.01, -0.08, 0.26, 0.015, -0.16, 0.35, 0.065, -0.215, 0.385, 0.07, 0.04, 0.01, 0.04), 0.05)
    d = smin(d, bend(x, y, z, -0.035, -0.05, 0.27, -0.06, -0.1, 0.35, -0.05, -0.155, 0.392, 0.06, 0.034, 0.009, 0.04), 0.045)
    e, _ = ear(x, y, z, s)
    d = smin(d, e, 0.05)
    # Muzzle: two soft lobes and a chin
    d = smin(d, egg(ax - 0.058, y + 0.305, z + 0.098, 0.08, 0.078, 0.06), 0.05)
    d = smin(d, egg(x, y + 0.258, z + 0.21, 0.08, 0.074, 0.054), 0.055)
    d = smin(d, egg(x, y + 0.31, z + 0.03, 0.045, 0.07, 0.05), 0.06)
    d = smin(d, brow(ax, y, z), 0.04)
    d = smax(d, -smile(x, y, z), 0.014)
    d = min(d, tongue(x, y, z))
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    d = smax(d, -ball(ex, ey, ez, EYE_R + 0.003), 0.012)
    d = smin(d, lids(ex, ey, ez, EYE_R, 0.096, 0.08, 1.9, 0.02, 1.0, 0.009), 0.012)
    return smin(d, nose(x, y, z), 0.008)


@shape
def head_paint(x, y, z, nx, ny, nz):
    s = 1.0 if x > 0 else -1.0
    ax = abs(x)
    w = 0.02 * noise(x * 18, y * 18, z * 18)
    # Tabby: an M on the brow, bars on the cheeks and over the crown
    f = 0.0
    front = step(0.02, -0.12, y)
    f = max(f, front * step(0.03, 0.012, abs(ax - 0.05 - 0.12 * (z - 0.16)) + w * 0.5) * step(0.11, 0.17, z))
    f = max(f, front * step(0.028, 0.01, abs(ax - 0.15 - 0.3 * (z - 0.16)) + w * 0.5) * step(0.14, 0.2, z))
    for i in range(3):
        zz = -0.005 - 0.075 * i - 0.25 * (ax - 0.3)
        f = max(f, step(0.028, 0.012, abs(z - zz) + w) * step(0.235, 0.3, ax + 0.4 * y))
    f = max(f, step(0.045, 0.02, abs(y - 0.09 + w * 2)) * step(0.05, 0.15, z))
    f = max(f, step(0.045, 0.02, abs(y - 0.22 + w * 2)) * step(-0.05, 0.1, z))
    r, g, b = coat(ORANGE[0], ORANGE[1], ORANGE[2], DEEP, f * 0.92)
    # White muzzle, chin and a blaze between the eyes
    d = min(egg(ax - 0.07, y + 0.29, z + 0.115, 0.135, 0.13, 0.105), egg(x, y + 0.24, z + 0.21, 0.17, 0.17, 0.11))
    d = min(d, egg(x, y + 0.31, z - 0.03, 0.03, 0.07, 0.15))
    d = min(d, egg(ax - 0.19, y + 0.24, z + 0.1, 0.12, 0.13, 0.075))
    r, g, b = coat(r, g, b, CREAM, step(0.02, -0.02, d + w * 0.9))
    fur, gloss = 1.0, 0.12
    _, inner = ear(x, y, z, s)
    t = step(0.006, -0.004, inner) * step(0.0, 0.03, skull(x, y, z))
    r, g, b = coat(r, g, b, PINK, t)
    fur *= 1.0 - 0.75 * t
    t = step(0.012, 0.0, brow(ax, y, z))
    r, g, b = coat(r, g, b, DEEP, 0.75 * t)
    fur *= 1.0 - 0.6 * t
    # Lids: a dark line along the lashes
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    q = math.sqrt(ex * ex + ey * ey + ez * ez)
    fur *= 1.0 - step(EYE_R + 0.045, EYE_R + 0.016, q)
    r, g, b = ink(r, g, b, step(EYE_R + 0.0125, EYE_R + 0.007, q) * step(0.0, -0.03, ey))
    # Mouth
    m = smile(x, y, z)
    t = step(0.002, -0.006, m)
    if t > 0:
        r, g, b = coat(r, g, b, MOUTH, t)
        deep = 1.0 - 0.7 * step(-0.33, -0.22, y) * t
        r, g, b = r * deep, g * deep, b * deep
        r, g, b = coat(r, g, b, TONGUE, step(0.003, -0.005, tongue(x, y, z)))
        gloss = mix(gloss, 0.55, t)
    fur *= 1.0 - step(0.07, 0.006, m)
    r, g, b = ink(r, g, b, 0.5 * step(0.009, 0.002, abs(m)))
    # The line from nose to mouth
    line = step(0.008, 0.002, ax) * step(-0.05, -0.075, z) * step(-0.15, -0.13, z) * step(-0.3, -0.34, y)
    r, g, b = ink(r, g, b, 0.7 * line)
    n = nose(x, y, z)
    t = step(0.006, 0.0005, n)
    r, g, b = coat(r, g, b, NOSE, t)
    fur *= 1.0 - step(0.03, 0.004, n)
    gloss = mix(gloss, 0.85, t)
    # Whisker dots
    for i in range(3):
        px, pz = 0.058 + 0.026 * i, -0.088 - 0.022 * (i % 2)
        t = step(0.0075, 0.004, math.sqrt((ax - px) ** 2 + (z - pz) ** 2)) * step(-0.3, -0.33, y)
        r, g, b = ink(r, g, b, 0.6 * t)
    return r, g, b, clamp(fur), gloss


# --- Body: the ground at z = 0, facing -y ------------------------------------
HEAD_AT = (0.0, -0.035, 1.2)
SHOULDER = (0.17, 0.0, 0.84)


@fast
def trunk(x, y, z):
    d = rod(x, y / 0.86, z, 0.0, 0.02, 0.54, 0.0, 0.0, 0.8, 0.185, 0.15) * 0.93
    return smin(d, rod(x, y, z, 0.0, 0.0, 0.8, 0.0, -0.01, 0.97, 0.1, 0.085), 0.07)


@fast
def opening(z):
    """Half the gap between the jacket's edges."""
    return 0.052 + 0.075 * step(0.62, 0.9, z) + 0.03 * step(0.6, 0.46, z)


@shape
def torso(x, y, z):
    shirt = trunk(x, y, z) - 0.006 - 0.004 * crease(x, y, z * 0.7, 0.13, 5.0)
    shirt = smax(shirt, 0.46 - z, 0.02)
    collar = ring(x, y + 0.012, (z - 0.915 - 0.18 * y) * 1.0, 0.098, 0.014)
    shirt = smin(shirt, collar, 0.012)
    # Unbuttoned over it: the jacket, a shell with an opening down the front
    coat_ = trunk(x, y, z) - 0.036 - 0.013 * crease(x, y, z * 0.62, 0.12, 9.0)
    coat_ = smin(coat_, rod(abs(x), y, z, 0.1, 0.0, 0.82, SHOULDER[0], SHOULDER[1], SHOULDER[2], 0.105, 0.098), 0.06)
    hem = abs(z - 0.482) - 0.03
    coat_ = min(coat_, smax(trunk(x, y, z) - 0.046, hem, 0.014))
    coat_ = smax(coat_, 0.45 - z, 0.02)
    coat_ = smax(coat_, z - 0.945, 0.02)
    edge = opening(z) - abs(x)
    coat_ = smax(coat_, smin(edge, -0.03 - y, 0.02), 0.022)
    # Collar, turned down
    cx, cz = abs(x), z - 0.93 - 0.35 * y
    lapel = smax(abs(math.sqrt(x * x + (y - 0.005) ** 2) - 0.128 - 0.25 * (0.02 - cz)) - 0.013, abs(cz) - 0.043, 0.014)
    lapel = smax(lapel, smin(0.062 - cx - (0.93 - z) * 0.4, -0.02 - y, 0.01), 0.016)
    return min(shirt, smin(coat_, lapel, 0.012))


@shape
def torso_paint(x, y, z, nx, ny, nz):
    base = trunk(x, y, z)
    out = step(0.018, 0.024, base)
    v = weave(x, y, z)
    r, g, b = coat(SHIRT[0], SHIRT[1], SHIRT[2], JACKET, out)
    r, g, b = r * v, g * v, b * v
    # Seams: hem band, front edges, shoulder
    ax = abs(x)
    q = max(step(0.004, 0.0015, abs(z - 0.515)), step(0.004, 0.0015, abs(ax - opening(z) - 0.024)) * step(0.0, -0.04, y))
    r, g, b = ink(r, g, b, 0.35 * q * out)
    dash = 0.5 + 0.5 * math.sin(z * 420 + x * 300)
    st = step(0.0035, 0.001, abs(ax - opening(z) - 0.03)) * step(0.0, -0.04, y) * step(0.3, 0.6, dash)
    r, g, b = coat(r, g, b, (0.35, 0.55, 0.95), 0.7 * st * out)
    return r, g, b, 0.0, 0.1


@shape
def legs(x, y, z):
    d = trousers(x, y, z, 0.47, 0.3, 0.13, 0.098, 0.083, 0.06)
    s = 1.0 if x > 0 else -1.0
    d = min(d, pocket(x * s, y, z, 0.193, -0.005, 0.335, -math.pi / 2, 0.052, 0.018, 0.06))
    return d


@shape
def legs_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    r, g, b = OLIVE[0] * v, OLIVE[1] * v, OLIVE[2] * v
    ax = abs(x)
    hem = step(0.196, 0.186, z)
    r, g, b = coat(r, g, b, (OLIVE[0] * 1.35, OLIVE[1] * 1.32, OLIVE[2] * 1.3), hem)
    # Side and inner seams
    q = step(0.004, 0.0015, abs(y + 0.0)) * step(0.0, 0.02, abs(ax - 0.1) - 0.05)
    p = pocket(ax, y, z, 0.193, -0.005, 0.335, -math.pi / 2, 0.052, 0.018, 0.06)
    q = max(q, step(0.007, 0.002, abs(p - 0.004)))
    r, g, b = ink(r, g, b, 0.35 * q)
    return r, g, b, 0.0, 0.06


# Left foot forward, both toes turned out a little
FEET = ((0.105, -0.01, 0.32), (-0.105, 0.0, -0.3))


@fast
def one_shoe(x, y, z, k):
    fx, fy, fa = FEET[k]
    px, py = turn(x - fx, y - fy, fa)
    return px, py, z


@shape
def shoes(x, y, z):
    k = 0 if x > 0 else 1
    px, py, pz = one_shoe(x, y, z, k)
    return min(shoe(px, py, pz, 1.0), min(sole(px, py, pz, 1.0), laces(px, py, pz, 1.0)))


@shape
def shoes_paint(x, y, z, nx, ny, nz):
    k = 0 if x > 0 else 1
    px, py, pz = one_shoe(x, y, z, k)
    up, so, la = shoe(px, py, pz, 1.0), sole(px, py, pz, 1.0), laces(px, py, pz, 1.0)
    r, g, b = JACKET[0], JACKET[1], JACKET[2]
    r, g, b = coat(r, g, b, WHITE, step(-0.142, -0.152, py) * step(0.1, 0.09, pz))  # toe cap
    r, g, b = coat(r, g, b, WHITE, step(0.002, -0.001, min(so, la) - up))
    r, g, b = coat(r, g, b, (0.09, 0.2, 0.62), step(0.004, 0.0015, abs(pz - 0.02)) * step(0.002, -0.001, so - up))
    return r, g, b, 0.0, 0.25


# --- Arms: both hands on the camcorder ----------------------------------------
R_S, R_E, R_H = (-0.17, 0.0, 0.84), (-0.255, -0.15, 0.64), (-0.005, -0.31, 0.735)
L_S, L_E, L_H = (0.17, 0.0, 0.84), (0.37, -0.1, 0.7), (0.32, -0.26, 0.86)


@fast
def hand_r(x, y, z):
    px, py, pz = reach_to(x, y, z, R_H, 0.95, -0.25, math.pi)
    return paw(px, py, pz, 1.0, 0.75, 1.25)


@fast
def hand_l(x, y, z):
    px, py, pz = reach_to(x, y, z, L_H, -0.55, 0.45, -1.35)
    return paw(px, py, pz, 1.0, 0.85, 1.25)


@shape
def arm_r(x, y, z):
    fore = rod(x, y, z, R_E[0], R_E[1], R_E[2], R_H[0], R_H[1], R_H[2], 0.056, 0.046)
    return min(sleeve(x, y, z, R_S, R_E, R_H, 1.0, 0.56, 2.0), smin(fore, hand_r(x, y, z), 0.035))


@shape
def arm_l(x, y, z):
    fore = rod(x, y, z, L_E[0], L_E[1], L_E[2], L_H[0], L_H[1], L_H[2], 0.056, 0.046)
    return min(sleeve(x, y, z, L_S, L_E, L_H, 1.0, 0.56, 12.0), smin(fore, hand_l(x, y, z), 0.035))


@fast
def arm_colour(x, y, z, cloth, skin, t):
    if cloth < skin:
        v = weave(x, y, z)
        return JACKET[0] * v, JACKET[1] * v, JACKET[2] * v, 0.0, 0.1
    f = step(0.35, 0.75, math.sin(t * 24.0 + noise(x * 20, y * 20, z * 20))) * step(1.05, 0.85, t)
    r, g, b = coat(ORANGE[0], ORANGE[1], ORANGE[2], DEEP, f * 0.9)
    r, g, b = coat(r, g, b, CREAM, step(1.12, 1.26, t))
    return r, g, b, 0.45 * step(1.25, 0.95, t) + 0.25, 0.12


@shape
def arm_r_paint(x, y, z, nx, ny, nz):
    fore = rod(x, y, z, R_E[0], R_E[1], R_E[2], R_H[0], R_H[1], R_H[2], 0.056, 0.046)
    return arm_colour(x, y, z, sleeve(x, y, z, R_S, R_E, R_H, 1.0, 0.56, 2.0),
                      min(fore, hand_r(x, y, z)), along(x, y, z, R_E, R_H))


@shape
def arm_l_paint(x, y, z, nx, ny, nz):
    fore = rod(x, y, z, L_E[0], L_E[1], L_E[2], L_H[0], L_H[1], L_H[2], 0.056, 0.046)
    return arm_colour(x, y, z, sleeve(x, y, z, L_S, L_E, L_H, 1.0, 0.56, 12.0),
                      min(fore, hand_l(x, y, z)), along(x, y, z, L_E, L_H))


# --- Tail, and the bag on its strap -------------------------------------------
TAIL = ((-0.03, 0.17, 0.5), (-0.12, 0.33, 0.45), (-0.29, 0.43, 0.53), (-0.4, 0.43, 0.73), (-0.36, 0.41, 0.93))
TAIL_R = (0.05, 0.056, 0.066, 0.07, 0.042)


@shape
def tail(x, y, z):
    return plume(x, y, z, TAIL, TAIL_R, 5, 0.05)


@shape
def tail_paint(x, y, z, nx, ny, nz):
    at = plume_at(x, y, z, TAIL, 5)
    f = step(0.2, 0.6, math.sin(at * 8.4 + 0.5 + 0.8 * noise(x * 22, y * 22, z * 22)))
    r, g, b = coat(ORANGE[0], ORANGE[1], ORANGE[2], DEEP, f * 0.92)
    r, g, b = coat(r, g, b, CREAM, step(3.4, 3.65, at + 0.06 * noise(x * 40, y * 40, z * 40)))
    return r, g, b, 1.0, 0.12


@fast
def satchel(x, y, z):
    px, py, pz = x + 0.225, y + 0.045, z - 0.45
    px, py = turn(px, py, -1.15)
    px, pz = turn(px, pz, 0.1)
    return px, py, pz


@shape
def bag(x, y, z):
    px, py, pz = satchel(x, y, z)
    d = brick(px, py, pz, 0.085, 0.034, 0.065, 0.02)
    d = min(d, brick(px, py + 0.022, pz - 0.028, 0.089, 0.018, 0.042, 0.012))
    d = min(d, brick(px, py + 0.043, pz - 0.0, 0.016, 0.006, 0.014, 0.004))
    # The strap follows the chest, from the bag over the other shoulder
    q = x * 0.62 + (z - 0.72) * -0.78
    hug = trunk(x, y, z) - 0.05
    strap = smax(abs(hug) - 0.006, abs(q + 0.02) - 0.017, 0.004)
    strap = smax(strap, smax(z - 0.93, 0.47 - z, 0.01), 0.01)
    return min(d, strap)


@shape
def bag_paint(x, y, z, nx, ny, nz):
    px, py, pz = satchel(x, y, z)
    c = 0.028 + 0.006 * noise(x * 60, y * 60, z * 60)
    r, g, b = c, c * 1.02, c * 1.15
    t = step(0.003, 0.0, brick(px, py + 0.043, pz, 0.016, 0.006, 0.014, 0.004))
    r, g, b = coat(r, g, b, (0.75, 0.56, 0.2), t)
    return r, g, b, 0.0, 0.3 + 0.5 * t


LID = rgb("#d9791f")
IRIS = rgb("#6f9440")
PARTS = {
    # name: shape, paint, box from, box to
    "head": (head, head_paint, (-0.5, -0.5, -0.36), (0.5, 0.42, 0.56)),
    "torso": (torso, torso_paint, (-0.34, -0.26, 0.42), (0.34, 0.28, 1.02)),
    "legs": (legs, legs_paint, (-0.27, -0.2, 0.1), (0.27, 0.2, 0.62)),
    "shoes": (shoes, shoes_paint, (-0.28, -0.3, -0.01), (0.28, 0.14, 0.24)),
    "arm_r": (arm_r, arm_r_paint, (-0.38, -0.56, 0.5), (0.28, 0.14, 0.98)),
    "arm_l": (arm_l, arm_l_paint, (0.04, -0.54, 0.56), (0.5, 0.14, 1.12)),
    "tail": (tail, tail_paint, (-0.52, 0.08, 0.34), (0.06, 0.55, 1.02)),
    "bag": (bag, bag_paint, (-0.36, -0.28, 0.34), (0.32, 0.28, 0.98)),
}
