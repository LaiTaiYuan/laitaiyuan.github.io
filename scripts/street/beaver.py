"""The beaver at the workbench: round glasses, dungarees, typing away."""

import math

from anatomy import (along, crease, lids, paw, pocket, reach_to, shoe, sleeve, sole, trousers, weave)
from clay import (ball, bend, brick, clamp, coat, egg, fast, ink, mix, noise, rgb, rod, shape, smax, smin, step,
                  turn)

BROWN = rgb("#8a4f2b")
DARK = rgb("#5b321d")
TAN = rgb("#d3a273")
PINK = rgb("#c98a72")
NOSE = rgb("#2b1a17")
MOUTH = rgb("#5a1518")
TONGUE = rgb("#e07a74")
TOOTH = rgb("#fffaf0")
SHIRT = rgb("#f6ead2")
DENIM = rgb("#2257b8")
BUTTON = rgb("#f4b63a")
BOOT = rgb("#7a4a2a")
TAIL_SKIN = rgb("#6b3f28")

EYE = (0.126, -0.25, 0.05)
EYE_R = 0.108
IRIS_R = 0.069
LID = rgb("#7a4526")
IRIS = rgb("#6b3a1c")


# --- Head ---------------------------------------------------------------------
@fast
def grin(x, y, z):
    top = z - (-0.158 + 2.2 * x * x)
    low = (-0.232 + 7.0 * x * x) - z
    return smax(smax(top, low, 0.014), y + 0.2, 0.02)


@fast
def teeth(x, y, z):
    ax = abs(x)
    px, pz = ax - 0.0265, z + 0.187
    return brick(px, y + 0.322 + 0.12 * (pz + 0.03) + 2.2 * x * x, pz, 0.0255, 0.013, 0.043, 0.012)


@fast
def tongue(x, y, z):
    return egg(x, y + 0.25, z + 0.232, 0.05, 0.085, 0.026)


@fast
def nose(x, y, z):
    d = egg(x, y + 0.392, z + 0.028, 0.06, 0.036, 0.04)
    return smin(d, egg(abs(x) - 0.03, y + 0.386, z + 0.036, 0.03, 0.03, 0.026), 0.02)


@fast
def ear(x, y, z, side):
    x, y, z = x * side - 0.262, y - 0.05, z - 0.262
    x, y = turn(x, y, 0.45)
    d = egg(x, y, z, 0.092, 0.042, 0.092)
    hollow = egg(x, y + 0.04, z - 0.004, 0.06, 0.034, 0.06)
    return smax(d, -hollow, 0.02), hollow


@fast
def brow(ax, y, z):
    return bend(ax, y, z, 0.074, -0.272, 0.246, 0.135, -0.25, 0.252, 0.198, -0.202, 0.206, 0.013, 0.017, 0.008, 0.02)


@shape
def head(x, y, z):
    s = 1.0 if x > 0 else -1.0
    ax = abs(x)
    d = egg(x, y - 0.01, z - 0.02, 0.36, 0.325, 0.31)
    d = smin(d, egg(ax - 0.18, y + 0.07, z + 0.12, 0.18, 0.195, 0.145), 0.1)
    d = smin(d, rod(ax, y, z, 0.27, 0.0, -0.08, 0.392, 0.03, -0.115, 0.095, 0.022), 0.08)
    d = smin(d, rod(ax, y, z, 0.23, 0.0, -0.15, 0.335, 0.03, -0.225, 0.085, 0.02), 0.07)
    # Hair that will not lie down
    d = smin(d, bend(x, y, z, 0.0, -0.06, 0.28, 0.02, -0.11, 0.37, 0.07, -0.16, 0.4, 0.07, 0.038, 0.01, 0.04), 0.05)
    d = smin(d, bend(x, y, z, -0.03, -0.02, 0.29, -0.05, -0.03, 0.385, -0.035, -0.08, 0.43, 0.06, 0.034, 0.009, 0.04), 0.045)
    e, _ = ear(x, y, z, s)
    d = smin(d, e, 0.04)
    # Muzzle
    d = smin(d, egg(ax - 0.068, y + 0.3, z + 0.1, 0.095, 0.092, 0.072), 0.05)
    d = smin(d, egg(x, y + 0.31, z + 0.02, 0.06, 0.07, 0.055), 0.06)
    d = smin(d, egg(x, y + 0.245, z + 0.228, 0.085, 0.076, 0.052), 0.055)
    d = smin(d, brow(ax, y, z), 0.035)
    d = smax(d, -grin(x, y, z), 0.014)
    d = min(d, min(tongue(x, y, z), teeth(x, y, z)))
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    d = smax(d, -ball(ex, ey, ez, EYE_R + 0.003), 0.012)
    d = smin(d, lids(ex, ey, ez, EYE_R, 0.092, 0.074, 1.8, -0.01, 1.0, 0.009), 0.012)
    return smin(d, nose(x, y, z), 0.008)


@shape
def head_paint(x, y, z, nx, ny, nz):
    s = 1.0 if x > 0 else -1.0
    ax = abs(x)
    w = 0.02 * noise(x * 18, y * 18, z * 18)
    r, g, b = coat(BROWN[0], BROWN[1], BROWN[2], DARK, 0.75 * step(0.06, 0.34, z + 0.35 * y + w))
    d = min(egg(ax - 0.07, y + 0.3, z + 0.1, 0.13, 0.12, 0.098), egg(x, y + 0.24, z + 0.22, 0.14, 0.15, 0.09))
    r, g, b = coat(r, g, b, TAN, step(0.02, -0.02, d + w))
    fur, gloss = 1.0, 0.12
    _, hollow = ear(x, y, z, s)
    t = step(0.01, -0.004, hollow)
    r, g, b = coat(r, g, b, PINK, t)
    fur *= 1.0 - 0.8 * t
    t = step(0.014, 0.0, brow(ax, y, z))
    r, g, b = coat(r, g, b, DARK, 0.9 * t)
    fur *= 1.0 - 0.5 * t
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    q = math.sqrt(ex * ex + ey * ey + ez * ez)
    fur *= 1.0 - step(EYE_R + 0.045, EYE_R + 0.016, q)
    r, g, b = ink(r, g, b, step(EYE_R + 0.0125, EYE_R + 0.007, q) * step(0.0, -0.03, ey))
    m = grin(x, y, z)
    t = step(0.002, -0.006, m)
    if t > 0:
        r, g, b = coat(r, g, b, MOUTH, t)
        deep = 1.0 - 0.7 * step(-0.33, -0.22, y) * t
        r, g, b = r * deep, g * deep, b * deep
        r, g, b = coat(r, g, b, TONGUE, step(0.003, -0.005, tongue(x, y, z)))
        gloss = mix(gloss, 0.5, t)
    fur *= 1.0 - step(0.07, 0.006, m)
    r, g, b = ink(r, g, b, 0.5 * step(0.009, 0.002, abs(m)))
    c = teeth(x, y, z)
    t = step(0.005, 0.0005, c)
    r, g, b = coat(r, g, b, TOOTH, t)
    r, g, b = ink(r, g, b, 0.45 * t * step(0.006, 0.002, ax))
    gloss = mix(gloss, 0.8, t)
    fur *= 1.0 - step(0.02, 0.004, c)
    line = step(0.008, 0.002, ax) * step(-0.05, -0.07, z) * step(-0.165, -0.145, z) * step(-0.3, -0.34, y)
    r, g, b = ink(r, g, b, 0.7 * line * (1.0 - t))
    n = nose(x, y, z)
    t = step(0.006, 0.0005, n)
    r, g, b = coat(r, g, b, NOSE, t)
    fur *= 1.0 - step(0.03, 0.004, n)
    gloss = mix(gloss, 0.85, t)
    for i in range(3):
        px, pz = 0.07 + 0.028 * i, -0.09 - 0.022 * (i % 2)
        t = step(0.0075, 0.004, math.sqrt((ax - px) ** 2 + (z - pz) ** 2)) * step(-0.3, -0.33, y)
        r, g, b = ink(r, g, b, 0.6 * t)
    return r, g, b, clamp(fur), gloss


# --- Glasses, worn by the head ----------------------------------------------------
@shape
def glasses(x, y, z):
    ax = abs(x)
    px, py = turn(ax - 0.134, y + 0.352, -0.2)
    pz = z - 0.05
    q = math.sqrt(px * px + pz * pz) - 0.121
    d = math.sqrt(q * q + py * py) - 0.0095
    d = min(d, bend(ax, y, z, 0.0, -0.385, 0.074, 0.012, -0.383, 0.073, 0.026, -0.374, 0.062, 0.0085, 0.0085, 0.0085, 0.008))
    return min(d, bend(ax, y, z, 0.25, -0.326, 0.07, 0.3, -0.24, 0.075, 0.352, 0.02, 0.09, 0.0085, 0.0085, 0.0085, 0.01))


@shape
def glasses_paint(x, y, z, nx, ny, nz):
    return BUTTON[0] * 0.75, BUTTON[1] * 0.62, BUTTON[2] * 0.6, 0.0, 0.9


# --- Body -----------------------------------------------------------------------
HEAD_AT = (0.0, -0.045, 1.17)
HEAD_TURN = (0.1, 0.0, 0.0)


@fast
def trunk(x, y, z):
    d = rod(x, y / 0.92, z, 0.0, 0.0, 0.5, 0.0, 0.0, 0.76, 0.232, 0.17) * 0.95
    return smin(d, rod(x, y, z, 0.0, 0.0, 0.8, 0.0, -0.02, 0.95, 0.11, 0.09), 0.08)


@fast
def bib(x, y, z):
    """Where the dungarees cover the trunk, as a solid: chest panel, sides, straps."""
    ax = abs(x)
    front = smax(ax - 0.118 - 0.02 * step(0.7, 0.6, z), z - 0.772, 0.02)
    low = z - 0.6 - 0.05 * step(0.1, 0.25, ax)
    d = smin(smax(front, y - 0.02, 0.01), low, 0.03)
    strap = smax(abs(ax - 0.1 + 0.05 * step(-0.05, 0.2, y)) - 0.026, 0.62 - z, 0.01)
    return min(d, strap)


@shape
def torso(x, y, z):
    base = trunk(x, y, z)
    shirt = base - 0.012 - 0.008 * crease(x, y, z * 0.65, 0.12, 5.0)
    shirt = smin(shirt, rod(abs(x), y, z, 0.1, 0.0, 0.8, 0.18, 0.0, 0.8, 0.105, 0.09), 0.06)
    shirt = smax(shirt, 0.44 - z, 0.02)
    denim = smax(base - 0.03 - 0.007 * crease(x, y, z * 0.7, 0.13, 9.0), bib(x, y, z), 0.014)
    denim = smax(denim, 0.44 - z, 0.02)
    d = min(shirt, denim)
    ax = abs(x)
    # Chest pocket, buttons
    fx = base - 0.036
    p = smax(smax(ax - 0.07, abs(z - 0.68) - 0.05, 0.014), fx, 0.01)
    d = min(d, smax(p, y, 0.01))
    d = min(d, egg(ax - 0.095, y + 0.193, z - 0.752, 0.021, 0.014, 0.021))
    # Shirt collar, two points
    cz = z - 0.905 - 0.3 * y
    collar = smax(abs(math.sqrt(x * x + (y + 0.005) ** 2) - 0.122 - 0.35 * (0.02 - cz)) - 0.012, abs(cz) - 0.042, 0.012)
    collar = smax(collar, smin(0.022 - ax - (0.905 - z) * 0.5, -0.02 - y, 0.01), 0.014)
    return min(d, collar)


@shape
def torso_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    base = trunk(x, y, z)
    ax = abs(x)
    cover = bib(x, y, z)
    collar = step(0.86, 0.87, z)
    t = step(0.006, -0.002, cover) * step(0.018, 0.024, base) * (1.0 - collar * step(0.05, 0.03, y))
    r, g, b = coat(SHIRT[0], SHIRT[1], SHIRT[2], DENIM, t)
    r, g, b = r * v, g * v, b * v
    # Stitching just inside the panel's edge
    dash = 0.5 + 0.5 * math.sin((z + ax) * 420)
    r, g, b = coat(r, g, b, BUTTON, 0.65 * t * step(0.0035, 0.001, abs(cover + 0.014)) * step(0.3, 0.6, dash))
    p = smax(ax - 0.07, abs(z - 0.68) - 0.05, 0.014)
    front = step(0.0, -0.05, y)
    r, g, b = ink(r, g, b, 0.45 * front * step(0.004, 0.001, abs(p - 0.002)))
    r, g, b = coat(r, g, b, BUTTON, 0.65 * front * step(0.003, 0.001, abs(p + 0.01)) * step(0.3, 0.6, dash))
    k = step(0.006, 0.001, egg(ax - 0.095, y + 0.193, z - 0.752, 0.021, 0.014, 0.021))
    r, g, b = coat(r, g, b, BUTTON, k)
    return r, g, b, 0.0, mix(0.08, 0.7, k)


@shape
def legs(x, y, z):
    s = 1.0 if x > 0 else -1.0
    d = trousers(x, y, z, 0.44, 0.28, 0.12, 0.115, 0.098, 0.055)
    return min(d, pocket(x * s, y, z, 0.232, -0.01, 0.4, -math.pi / 2, 0.055, 0.016, 0.055))


@shape
def legs_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    r, g, b = DENIM[0] * v, DENIM[1] * v, DENIM[2] * v
    ax = abs(x)
    r, g, b = coat(r, g, b, (DENIM[0] * 2.6, DENIM[1] * 2.0, DENIM[2] * 1.45), 0.7 * step(0.18, 0.17, z))
    r, g, b = ink(r, g, b, 0.35 * step(0.004, 0.0015, abs(y)) * step(0.0, 0.02, abs(ax - 0.12) - 0.06))
    return r, g, b, 0.0, 0.06


FEET = ((0.12, 0.0, 0.3), (-0.12, 0.0, -0.3))


@shape
def shoes(x, y, z):
    fx, fy, fa = FEET[0 if x > 0 else 1]
    px, py = turn(x - fx, y - fy, fa)
    return min(shoe(px, py, z, 1.08), sole(px, py, z, 1.08))


@shape
def shoes_paint(x, y, z, nx, ny, nz):
    fx, fy, fa = FEET[0 if x > 0 else 1]
    px, py = turn(x - fx, y - fy, fa)
    v = 1.0 + 0.12 * noise(x * 20, y * 20, z * 20)
    r, g, b = BOOT[0] * v, BOOT[1] * v, BOOT[2] * v
    r, g, b = coat(r, g, b, NOSE, step(0.002, -0.001, sole(px, py, z, 1.08) - shoe(px, py, z, 1.08)))
    r, g, b = ink(r, g, b, 0.5 * step(0.004, 0.001, abs(py + 0.13)) * step(0.05, 0.06, z))
    return r, g, b, 0.0, 0.35


# --- Arms: hands on the keyboard --------------------------------------------------
SHOULDER, ELBOW, WRIST = (0.19, 0.0, 0.8), (0.315, -0.13, 0.665), (0.125, -0.4, 0.735)


@fast
def hand(x, y, z):
    px, py, pz = reach_to(x, y, z, WRIST, 0.12, -0.18, 0.0)
    return paw(px, py, pz, 1.0, 0.55, 1.25)


@fast
def forearm(x, y, z):
    return rod(x, y, z, ELBOW[0], ELBOW[1], ELBOW[2], WRIST[0], WRIST[1], WRIST[2], 0.066, 0.052)


@shape
def arms(x, y, z):
    x = abs(x)
    return min(sleeve(x, y, z, SHOULDER, ELBOW, WRIST, 1.12, 0.34, 4.0), smin(forearm(x, y, z), hand(x, y, z), 0.035))


@shape
def arms_paint(x, y, z, nx, ny, nz):
    x = abs(x)
    skin = min(forearm(x, y, z), hand(x, y, z))
    if sleeve(x, y, z, SHOULDER, ELBOW, WRIST, 1.12, 0.34, 4.0) < skin:
        v = weave(x, y, z)
        return SHIRT[0] * v, SHIRT[1] * v, SHIRT[2] * v, 0.0, 0.08
    t = along(x, y, z, ELBOW, WRIST)
    r, g, b = coat(BROWN[0], BROWN[1], BROWN[2], DARK, 0.7 * step(1.0, 1.4, t))
    return r, g, b, 0.55 * step(1.35, 0.95, t) + 0.2, 0.12


# --- Tail: a flat paddle held up behind -------------------------------------------
@fast
def paddle(x, y, z):
    px, py, pz = x + 0.36, y - 0.2, z - 0.6
    px, pz = turn(px, pz, -0.42)
    px, py = turn(px, py, 0.25)
    return px, py + 0.35 * pz * pz, pz


@shape
def tail(x, y, z):
    px, py, pz = paddle(x, y, z)
    d = egg(px, py, pz - 0.03, 0.165, 0.04, 0.27)
    a, b = (px * 0.8 + pz * 0.6) / 0.042, (px * -0.8 + pz * 0.6) / 0.042
    groove = min(abs(a - math.floor(a) - 0.5), abs(b - math.floor(b) - 0.5))
    d += 0.0055 * step(0.12, 0.0, groove) * step(-0.0, -0.02, egg(px, 0.0, pz - 0.03, 0.165, 1.0, 0.27))
    return smin(d * 0.8, rod(x, y, z, -0.05, 0.15, 0.42, -0.27, 0.21, 0.42, 0.07, 0.05), 0.05)


@shape
def tail_paint(x, y, z, nx, ny, nz):
    px, py, pz = paddle(x, y, z)
    a, b = (px * 0.8 + pz * 0.6) / 0.042, (px * -0.8 + pz * 0.6) / 0.042
    groove = min(abs(a - math.floor(a) - 0.5), abs(b - math.floor(b) - 0.5))
    v = 1.0 + 0.15 * noise(math.floor(a) * 3.7, math.floor(b) * 5.1, 0.5)
    r, g, b_ = TAIL_SKIN[0] * v, TAIL_SKIN[1] * v, TAIL_SKIN[2] * v
    t = step(0.04, -0.01, egg(px, 0.0, pz - 0.03, 0.165, 1.0, 0.27))
    r, g, b_ = ink(r, g, b_, 0.55 * step(0.12, 0.02, groove) * t)
    r, g, b_ = coat(BROWN[0], BROWN[1], BROWN[2], (r, g, b_), t)
    return r, g, b_, 0.7 * (1.0 - t), 0.25


PARTS = {
    "head": (head, head_paint, (-0.46, -0.5, -0.36), (0.46, 0.42, 0.5)),
    "glasses": (glasses, glasses_paint, (-0.4, -0.42, -0.1), (0.4, 0.06, 0.2)),
    "torso": (torso, torso_paint, (-0.36, -0.3, 0.4), (0.36, 0.3, 1.0)),
    "legs": (legs, legs_paint, (-0.31, -0.24, 0.09), (0.31, 0.24, 0.6)),
    "shoes": (shoes, shoes_paint, (-0.3, -0.32, -0.01), (0.3, 0.14, 0.26)),
    "arms": (arms, arms_paint, (-0.46, -0.66, 0.54), (0.46, 0.14, 0.96)),
    "tail": (tail, tail_paint, (-0.66, 0.04, 0.26), (0.06, 0.36, 0.96)),
}
