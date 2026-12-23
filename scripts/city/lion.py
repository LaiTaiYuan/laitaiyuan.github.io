"""The lion of LAI CITY and the animals he meets, in one piece each.

Sculpted with the distance functions of ../street/clay.py: metres, z up, facing
-y, standing with the arms a little away from the body so that build.py can
hang everything on bones.
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../street"))

from anatomy import crease, laces, paw, plume, plume_at, shoe, sole, trousers, weave  # noqa: E402
from clay import (ball, clamp, coat, drum, egg, fast, fbm, ink, mix, noise, rgb, ring, rod, shape, smax,  # noqa: E402
                  smin, step, turn)

FUR = rgb("#d39a4e")
FUR_DARK = rgb("#a8692c")
CREAM = rgb("#f6e6c8")
MANE = rgb("#8a4a1c")
MANE_LIGHT = rgb("#c98236")
MANE_DARK = rgb("#3f200e")
NOSE = rgb("#4a2a26")
PINK = rgb("#c98a7a")
DENIM = rgb("#1f4fb4")
DENIM_LIGHT = rgb("#6f95dc")
TEE = rgb("#f3efe6")
WHITE = rgb("#f4f2ee")
GOLD = rgb("#f2b02a")
RUBBER = rgb("#20242e")
CLOTH = (0.8, 0.8, 0.8)  # dyed per animal while the game runs

HEAD = (0.0, -0.02, 1.7)
EYE = (0.06, -0.133, 0.048)
EYE_R = 0.027
SHOULDER = (0.215, 0.012, 1.385)
ELBOW = (0.345, 0.03, 1.13)
WRIST = (0.425, -0.03, 0.9)
IN_SLEEVE = tuple(0.38 * a + 0.62 * b for a, b in zip(SHOULDER, ELBOW))


# --- Head, around its own middle ----------------------------------------------
@fast
def muzzle(ax, x, y, z):
    d = rod(x, y, z, 0.0, -0.07, 0.055, 0.0, -0.205, 0.004, 0.056, 0.042)
    d = smin(d, egg(ax - 0.03, y + 0.2, z + 0.043, 0.043, 0.05, 0.036), 0.025)
    return smin(d, egg(ax - 0.035, y + 0.12, z + 0.045, 0.058, 0.075, 0.05), 0.03)


@fast
def mouth(x, y, z):
    """A smile: a slit that rises at its corners."""
    curve = -0.083 + 4.6 * x * x - 0.012 * step(0.02, 0.0, abs(x))
    return smax(abs(z - curve) - 0.0035, y + 0.115, 0.01)


@fast
def nose(x, y, z):
    d = egg(x, y + 0.243, z - 0.004, 0.034, 0.019, 0.018)
    return smin(d, egg(x, y + 0.243, z + 0.014, 0.014, 0.015, 0.018), 0.014)


@fast
def ear(ax, y, z):
    """Round, and long enough to look out of the mane."""
    px, py, pz = ax - 0.158, y + 0.035, z - 0.232
    px, pz = turn(px, pz, 0.6)
    d = smax(egg(px, py, pz, 0.066, 0.036, 0.068), -egg(px, py + 0.034, pz - 0.004, 0.048, 0.038, 0.052), 0.008)
    d = smin(d, rod(ax, y, z, 0.09, -0.01, 0.09, 0.142, -0.025, 0.2, 0.05, 0.036), 0.02)
    return d, egg(px, py + 0.034, pz - 0.004, 0.051, 0.041, 0.055)


@shape
def head(x, y, z):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    ax = abs(x)
    d = egg(x, y - 0.015, z - 0.025, 0.122, 0.145, 0.125)
    d = smin(d, egg(ax - 0.075, y + 0.045, z + 0.02, 0.065, 0.085, 0.07), 0.04)
    d = smin(d, muzzle(ax, x, y, z), 0.035)
    d = smin(d, egg(x, y + 0.165, z + 0.108, 0.045, 0.052, 0.034), 0.03)
    d = smin(d, egg(x, y + 0.06, z + 0.085, 0.09, 0.115, 0.05), 0.04)
    # Brow over deep set eyes
    d = smin(d, rod(ax, y, z, 0.03, -0.137, 0.088, 0.098, -0.105, 0.098, 0.018, 0.013), 0.03)
    d = smax(d, -mouth(x, y, z), 0.006)
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    d = smax(d, -ball(ex, ey, ez, EYE_R + 0.001), 0.006)
    # Lids
    lid = abs(ball(ex, ey, ez, EYE_R + 0.002)) - 0.0035
    open_ = smax(ez - 0.0155 + 5.0 * ex * ex, -(ez + 0.017 - 5.0 * ex * ex), 0.004)
    lid = smax(smax(lid, -open_, 0.003), ey - 0.01, 0.006)
    d = smin(d, lid, 0.006)
    e, _ = ear(ax, y, z)
    d = smin(d, e, 0.02)
    d = smin(d, rod(x, y, z, 0.0, 0.03, -0.05, 0.0, 0.03, -0.3, 0.1, 0.1), 0.05)
    return smin(d, nose(x, y, z), 0.006)


@shape
def head_paint(x, y, z, nx, ny, nz):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    ax = abs(x)
    w = 0.006 * fbm(x * 60, y * 60, z * 60)
    r, g, b = coat(FUR[0], FUR[1], FUR[2], FUR_DARK, 0.45 * step(0.09, 0.15, z + w) + 0.15 * step(-0.2, 0.3, fbm(x * 30, y * 30, z * 30)))
    # Pale muzzle, chin and a patch under each eye
    pale = min(egg(ax - 0.035, y + 0.19, z + 0.055, 0.062, 0.075, 0.046), egg(x, y + 0.15, z + 0.115, 0.075, 0.09, 0.045))
    pale = min(pale, egg(ax - 0.062, y + 0.13, z - 0.018, 0.034, 0.05, 0.014))
    r, g, b = coat(r, g, b, CREAM, 0.92 * step(0.014, -0.01, pale + w))
    # The bridge of the nose is a shade darker
    r, g, b = coat(r, g, b, FUR_DARK, 0.4 * step(0.03, 0.01, ax) * step(-0.1, -0.16, y) * step(-0.01, 0.02, z))
    fur, gloss = 1.0, 0.1
    _, inner = ear(ax, y, z)
    t = step(0.004, -0.004, inner) * step(0.17, 0.19, z)
    r, g, b = coat(r, g, b, PINK, 0.75 * t)
    r, g, b = coat(r, g, b, MANE_DARK, 0.8 * step(0.0, 0.03, y - 0.0) * step(0.18, 0.2, z) * step(0.07, 0.09, ax))
    fur *= 1.0 - 0.5 * t
    ex, ey, ez = ax - EYE[0], y - EYE[1], z - EYE[2]
    q = math.sqrt(ex * ex + ey * ey + ez * ez)
    t = step(EYE_R + 0.009, EYE_R + 0.004, q)
    r, g, b = ink(r, g, b, 0.95 * t)
    fur *= 1.0 - step(EYE_R + 0.022, EYE_R + 0.006, q)
    gloss = mix(gloss, 0.5, t)
    # A dark tear line towards the nose
    r, g, b = ink(r, g, b, 0.55 * step(0.008, 0.002, abs(ax - 0.037 - 0.35 * (z - 0.03))) * step(0.04, 0.02, z) * step(-0.01, 0.01, z) * step(-0.1, -0.14, y))
    m = mouth(x, y, z)
    t = step(0.005, 0.0, m)
    r, g, b = coat(r, g, b, (0.03, 0.01, 0.01), t)
    fur *= 1.0 - step(0.012, 0.0, m)
    line = step(0.004, 0.001, ax) * step(-0.01, -0.02, z) * step(-0.085, -0.075, z) * step(-0.21, -0.23, y)
    r, g, b = ink(r, g, b, 0.9 * line)
    n = nose(x, y, z)
    t = step(0.004, 0.0, n)
    r, g, b = coat(r, g, b, NOSE, t)
    hole = step(0.009, 0.005, math.sqrt((ax - 0.017) ** 2 + (z + 0.002) ** 2)) * t
    r, g, b = ink(r, g, b, hole)
    fur *= 1.0 - step(0.012, 0.0, n)
    gloss = mix(gloss, 0.75, t)
    for i in range(6):
        px, pz = 0.028 + 0.012 * (i % 3), -0.034 - 0.012 * (i // 3)
        t = step(0.0032, 0.0016, math.sqrt((ax - px) ** 2 + (z - pz) ** 2)) * step(-0.2, -0.22, y)
        r, g, b = ink(r, g, b, 0.75 * t)
    return r, g, b, clamp(fur) * 0.3, gloss


@fast
def mane_at(x, y, z):
    d = egg(x, y - 0.055, z - 0.005, 0.2, 0.17, 0.225)
    d = smin(d, egg(x, y - 0.03, z + 0.2, 0.185, 0.17, 0.17), 0.1)
    return smin(d, rod(x, y, z, 0.0, -0.09, -0.15, 0.0, -0.13, -0.3, 0.1, 0.04), 0.08)


@shape
def mane(x, y, z):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    d = mane_at(x, y, z)
    # Locks run outwards from the face and fall: the same height along a lock
    q = math.sqrt(x * x + (y + 0.12) ** 2 + z * z) + 1e-6
    u, v, w = x / q, (y + 0.12) / q, z / q
    lock = 1.0 - abs(noise(u * 6.5 + 3.0, v * 6.5, w * 6.5))
    fine = 1.0 - abs(noise(u * 15.0, v * 15.0 + 5.0, w * 15.0))
    tip = step(-0.1, 0.12, y + 0.35 * abs(x))
    d -= (0.052 * lock * lock + 0.016 * fine) * (0.4 + 0.6 * tip) - 0.02
    # The face looks out
    face = egg(x, y + 0.24, z - 0.0, 0.133, 0.25, 0.165)
    return smax(d, -face, 0.03)


@shape
def mane_paint(x, y, z, nx, ny, nz):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    q = math.sqrt(x * x + (y + 0.12) ** 2 + z * z) + 1e-6
    u, v, w = x / q, (y + 0.12) / q, z / q
    lock = 1.0 - abs(noise(u * 6.5 + 3.0, v * 6.5, w * 6.5))
    fine = noise(u * 26.0, v * 26.0, w * 26.0)
    near = step(0.1, -0.08, y + 0.3 * abs(x) - 0.1 * z)
    r, g, b = coat(MANE[0], MANE[1], MANE[2], MANE_LIGHT, clamp(0.75 * near + 0.25 * fine))
    r, g, b = coat(r, g, b, MANE_DARK, clamp(0.85 * step(0.75, 0.25, lock) + 0.4 * step(-0.12, -0.32, z)))
    return r, g, b, 1.0, 0.12


# --- What he wears --------------------------------------------------------------
@fast
def trunk(x, y, z):
    d = egg(x, y - 0.005, z - 1.27, 0.198, 0.135, 0.21)
    d = smin(d, egg(x, y + 0.012, z - 1.07, 0.168, 0.135, 0.19), 0.08)
    d = smin(d, egg(x, y - 0.01, z - 0.93, 0.176, 0.138, 0.13), 0.06)
    return smin(d, rod(abs(x), y, z, 0.05, 0.01, 1.43, SHOULDER[0] - 0.02, SHOULDER[1], SHOULDER[2] - 0.01, 0.075, 0.075), 0.06)


@fast
def sleeve(ax, y, z):
    ex, ey, ez = mix(SHOULDER[0], ELBOW[0], 0.72), mix(SHOULDER[1], ELBOW[1], 0.72), mix(SHOULDER[2], ELBOW[2], 0.72)
    d = rod(ax, y, z, SHOULDER[0] - 0.02, SHOULDER[1], SHOULDER[2], ex, ey, ez, 0.084, 0.079)
    tx, ty, tz = 0.448, 0.062, -0.878
    t = (ax - ex) * tx + (y - ey) * ty + (z - ez) * tz
    d = smax(d, t, 0.008)
    q = math.sqrt(max((ax - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2 - t * t, 0.0))
    return smin(d, smax(abs(q - 0.075) - 0.008, abs(t + 0.012) - 0.016, 0.006), 0.004)


@fast
def bib(x, y, z):
    """Where the dungarees cover the shirt: below 0."""
    ax = abs(x)
    d = z - 1.05
    if y < 0.0:
        d = min(d, smax(ax - 0.128 + 0.1 * (z - 1.05), z - 1.3, 0.02))
        strap = abs(ax - 0.098) - 0.021
        return min(d, max(strap, 1.2 - z))
    d = min(d, smax(ax - 0.15 + 0.55 * (z - 1.05), z - 1.24, 0.02))
    # They cross on the back
    strap = abs(ax - 0.03 - 0.36 * (z - 1.2)) - 0.021
    return min(d, max(strap, 1.16 - z))


@shape
def tee(x, y, z):
    d = smin(trunk(x, y, z), sleeve(abs(x), y, z), 0.035)
    d -= 0.008 * crease(x, y, z * 0.7, 0.13, 4.0)
    # Flat under the dungarees, little by little from their edge on
    under = bib(x, y, z)
    d = max(d, trunk(x, y, z) + mix(-0.008, 0.014, step(-0.005, -0.045, under))) if under < 0.0 else d
    return smax(smax(d, z - 1.5, 0.02), 1.0 - z, 0.02)


@shape
def shirt(x, y, z):
    d = smin(trunk(x, y, z), sleeve(abs(x), y, z), 0.035)
    d -= 0.008 * crease(x, y, z * 0.7, 0.13, 4.0)
    return smax(smax(d, z - 1.5, 0.02), 1.0 - z, 0.02)


def sleeved(points):
    """How far each point of a shirt goes with the arm: his sides stay where they
    are when he puts his hands up."""
    ways = [trunk(x, y, z) - sleeve(abs(x), y, z) for x, y, z in points.tolist()]
    return [step(-0.03, 0.06, way) for way in ways]


@shape
def tee_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    return TEE[0] * v, TEE[1] * v, TEE[2] * v, 0.0, 0.05


@shape
def denim(x, y, z):
    body = trunk(x, y, z)
    d = smax(body - 0.017 - 0.007 * crease(x, y, z * 0.7, 0.15, 7.0) * step(1.3, 1.0, z), bib(x, y, z), 0.008)
    d = smax(d, 0.86 - z, 0.03)
    d = smin(d, trousers(x, y, z, 0.885, 0.5, 0.115, 0.118, 0.082, 0.07), 0.05)
    # A pocket on the chest, two on the back
    if y < 0:
        chest = max(abs(body - 0.023) - 0.005, max(abs(x) - 0.066, abs(z - 1.16) - 0.052))
        d = smin(d, chest, 0.004)
    else:
        back = max(abs(body - 0.026) - 0.006, max(abs(abs(x) - 0.082) - 0.045, abs(z - 0.9) - 0.055))
        d = smin(d, back, 0.004)
    button = smax(abs(body - 0.026) - 0.006, math.sqrt((abs(x) - 0.098) ** 2 + (z - 1.268) ** 2) - 0.017, 0.004)
    return min(d, button if y < 0 else 9.0)


@shape
def denim_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    ax = abs(x)
    body = trunk(x, y, z)
    wear = clamp(0.25 + 0.5 * fbm(x * 9, y * 9, z * 6)) * 0.4 + 0.35 * step(0.1, 0.0, abs(z - 0.52)) * step(0.02, -0.05, y)
    r, g, b = coat(DENIM[0] * v, DENIM[1] * v, DENIM[2] * v, DENIM_LIGHT, wear)
    r, g, b = coat(r, g, b, DENIM_LIGHT, 0.75 * step(0.19, 0.182, z))
    twill = 0.5 + 0.5 * math.sin((x + y + z) * 1500.0)
    r, g, b = r * (0.93 + 0.1 * twill), g * (0.93 + 0.1 * twill), b * (0.93 + 0.1 * twill)
    t = 0.0
    if y < 0:
        t = step(0.019, 0.016, math.sqrt((ax - 0.098) ** 2 + (z - 1.268) ** 2)) * step(0.018, 0.022, body)
    r, g, b = coat(r, g, b, GOLD, t)
    return r, g, b, 0.0, mix(0.06, 0.95, t)


# --- Arms, tail, shoes ------------------------------------------------------------
@fast
def hand(ax, y, z):
    px, py, pz = ax - WRIST[0], y - WRIST[1], z - WRIST[2]
    # Hangs down along the arm, the palm towards the leg, the thumb in front
    back = 0.243 * px - 0.182 * py + 0.953 * pz
    out = 0.965 * px - 0.012 * py - 0.247 * pz
    side = 0.034 * px + 0.98 * py + 0.179 * pz
    return paw(side, back, out, 1.0, 0.42, 1.45)


@shape
def arms(x, y, z):
    ax = abs(x)
    # It only starts in the sleeve: a shoulder would come through the shirt
    d = rod(ax, y, z, IN_SLEEVE[0], IN_SLEEVE[1], IN_SLEEVE[2], ELBOW[0], ELBOW[1], ELBOW[2], 0.05, 0.053)
    d = smin(d, rod(ax, y, z, ELBOW[0], ELBOW[1], ELBOW[2], WRIST[0], WRIST[1], WRIST[2], 0.056, 0.042), 0.03)
    d = smin(d, egg(ax - 0.375, y - 0.01, z - 1.06, 0.056, 0.056, 0.085), 0.03)
    return smin(d, hand(ax, y, z), 0.03)


@shape
def arms_paint(x, y, z, nx, ny, nz):
    t = fbm(x * 22, y * 22, z * 22)
    r, g, b = coat(FUR[0], FUR[1], FUR[2], FUR_DARK, clamp(0.25 + 0.3 * t))
    r, g, b = coat(r, g, b, CREAM, 0.6 * step(0.82, 0.74, z))
    # The hair gets shorter towards the sleeve, so that none comes through it
    return r, g, b, max((0.3 * step(0.86, 0.96, z) + 0.08) * step(1.22, 1.04, z), 0.04), 0.1


TAIL = ((0.0, 0.12, 0.96), (0.0, 0.27, 0.86), (0.02, 0.38, 0.68), (0.05, 0.46, 0.5), (0.07, 0.56, 0.38), (0.08, 0.68, 0.36))
TAIL_R = (0.03, 0.026, 0.023, 0.021, 0.045, 0.02)


@shape
def tail(x, y, z):
    d = plume(x, y, z, TAIL, TAIL_R, 6, 0.03)
    at = plume_at(x, y, z, TAIL, 6)
    return d - 0.012 * step(3.4, 4.0, at) * (1.0 - abs(noise(x * 26, y * 14, z * 20)))


@shape
def tail_paint(x, y, z, nx, ny, nz):
    at = plume_at(x, y, z, TAIL, 6)
    t = step(3.3, 3.7, at + 0.1 * noise(x * 40, y * 40, z * 40))
    r, g, b = coat(FUR[0], FUR[1], FUR[2], MANE, t)
    return r, g, b, 0.25 + 0.6 * t, 0.1


@shape
def shoes(x, y, z):
    px, py = abs(x) - 0.123, y - 0.012
    px, py = turn(px, py, 0.12)
    k = 1.12
    return min(shoe(px, py, z, k), min(sole(px, py, z, k), laces(px, py, z, k)))


@shape
def shoes_paint(x, y, z, nx, ny, nz):
    px, py = abs(x) - 0.123, y - 0.012
    px, py = turn(px, py, 0.12)
    k = 1.12
    up, so, la = shoe(px, py, z, k), sole(px, py, z, k), laces(px, py, z, k)
    r, g, b = WHITE
    r, g, b = coat(r, g, b, DENIM, step(0.105, 0.13, z))
    r, g, b = coat(r, g, b, WHITE, step(0.002, -0.001, min(so, la) - up))
    r, g, b = ink(r, g, b, 0.5 * step(0.004, 0.0015, abs(z - 0.026)) * step(0.002, -0.001, so - up))
    return r, g, b, 0.0, 0.3


# --- Headphones and glasses ---------------------------------------------------------
@shape
def gear(x, y, z):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    ax = abs(x)
    # The band lies on the mane, flat like a ribbon
    q = math.sqrt(x * x + (z * 0.9 - 0.01) ** 2) - 0.252
    band = smax(math.sqrt((q * 1.7) ** 2) - 0.014, abs(y - 0.02) - 0.024, 0.008)
    band = smax(band, -z + 0.02, 0.006)
    cup = drum(z + 0.01, y - 0.01, ax - 0.236, 0.074, 0.03, 0.014)
    cup = min(cup, drum(z + 0.01, y - 0.01, ax - 0.27, 0.05, 0.016, 0.01))
    d = min(band, cup)
    # Glasses
    gx, gy, gz = ax - 0.063, y + 0.178 - 0.5 * ax * ax * 4.0, z - 0.046
    glass = ring(gx, gz, gy, 0.044, 0.0042)
    glass = min(glass, rod(x, y, z, -0.02, -0.178, 0.056, 0.02, -0.178, 0.056, 0.0038, 0.0038))
    glass = min(glass, rod(ax, y, z, 0.106, -0.158, 0.056, 0.17, -0.01, 0.05, 0.0038, 0.0038))
    return min(d, glass)


@shape
def gear_paint(x, y, z, nx, ny, nz):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    ax = abs(x)
    r, g, b = RUBBER
    if y > -0.06 and (z > 0.09 or ax > 0.19):
        r, g, b = DENIM
        r, g, b = coat(r, g, b, GOLD, step(0.004, -0.004, abs(y - 0.02) - 0.012) * step(0.12, 0.13, z))
        r, g, b = coat(r, g, b, GOLD, step(0.262, 0.268, ax) * step(0.12, 0.1, z))
        r, g, b = coat(r, g, b, RUBBER, step(0.222, 0.216, ax) * step(0.12, 0.1, z))
    return r, g, b, 0.0, 0.8


# --- The others: a bear, a leopard cat and a rabbit --------------------------------------
@fast
def face(x, y, z, wide, long):
    ax = abs(x)
    d = egg(x, y - 0.01, z - 0.02, 0.135 * wide, 0.14, 0.13)
    d = smin(d, egg(ax - 0.075, y + 0.04, z + 0.03, 0.07 * wide, 0.085, 0.07), 0.04)
    d = smin(d, egg(x, y + 0.13, z + 0.035, 0.058, 0.06 + long, 0.046), 0.03)
    d = smin(d, egg(x, y + 0.11, z + 0.08, 0.045, 0.05 + long * 0.7, 0.03), 0.02)
    d = smax(d, -smax(abs(z + 0.066 - 3.0 * x * x) - 0.003, y + 0.12, 0.01), 0.005)
    d = min(d, egg(ax - 0.056, y + 0.121, z - 0.035, 0.018, 0.014, 0.021))
    d = smin(d, egg(x, y + 0.188 + long, z + 0.012, 0.022, 0.013, 0.014), 0.004)
    return smin(d, rod(x, y, z, 0.0, 0.03, -0.05, 0.0, 0.03, -0.27, 0.085, 0.085), 0.05)


@fast
def face_ink(r, g, b, x, y, z, long):
    ax = abs(x)
    eye = egg(ax - 0.056, y + 0.121, z - 0.035, 0.018, 0.014, 0.021)
    tip = egg(x, y + 0.188 + long, z + 0.012, 0.022, 0.013, 0.014)
    slit = smax(abs(z + 0.066 - 3.0 * x * x) - 0.003, y + 0.12, 0.01)
    dark = max(step(0.003, 0.0, eye), max(step(0.003, 0.0, tip), 0.8 * step(0.004, 0.0, slit)))
    r, g, b = coat(r, g, b, (0.012, 0.01, 0.012), dark)
    return r, g, b, mix(0.1, 0.9, max(step(0.003, 0.0, eye), step(0.003, 0.0, tip)))


@shape
def bear(x, y, z):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    ax = abs(x)
    d = face(x, y, z, 1.12, 0.02)
    e = smax(egg(ax - 0.125, y - 0.01, z - 0.13, 0.052, 0.03, 0.05), -egg(ax - 0.125, y + 0.025, z - 0.13, 0.034, 0.028, 0.032), 0.01)
    return smin(d, e, 0.02)


@shape
def bear_paint(x, y, z, nx, ny, nz):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    v = 1.0 + 0.3 * fbm(x * 40, y * 40, z * 40)
    r, g, b = coat(0.075 * v, 0.056 * v, 0.046 * v, (0.36, 0.23, 0.13), step(0.012, -0.012, egg(x, y + 0.16, z + 0.045, 0.06, 0.07, 0.05)))
    r, g, b = coat(r, g, b, (0.75, 0.68, 0.5), step(0.02, 0.0, abs(z + 0.2 - 0.9 * abs(x))) * step(0.0, -0.04, y))
    r, g, b, gloss = face_ink(r, g, b, x, y, z, 0.02)
    return r, g, b, 0.3, gloss


@shape
def cat(x, y, z):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    ax = abs(x)
    d = face(x, y, z, 1.0, -0.01)
    px, pz = turn(ax - 0.088, z - 0.125, 0.3)
    e = smax(egg(px, y - 0.0, pz, 0.05, 0.026, 0.085), -egg(px, y + 0.026, pz, 0.033, 0.026, 0.062), 0.008)
    return smin(d, e, 0.02)


@shape
def cat_paint(x, y, z, nx, ny, nz):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    ax = abs(x)
    r, g, b = rgb_cat
    spot = step(0.35, 0.55, noise(x * 34, y * 26, z * 30)) * step(-0.12, -0.06, y)
    lines = step(0.012, 0.006, abs(ax - 0.03 - 0.12 * (z - 0.05))) * step(0.05, 0.07, z) * step(0.03, -0.02, y)
    r, g, b = coat(r, g, b, (0.05, 0.025, 0.012), 0.85 * max(spot, lines))
    pale = min(egg(ax - 0.028, y + 0.15, z + 0.05, 0.045, 0.06, 0.042), egg(ax - 0.04, y + 0.12, z - 0.05, 0.014, 0.05, 0.035))
    r, g, b = coat(r, g, b, CREAM, step(0.01, -0.006, pale))
    r, g, b, gloss = face_ink(r, g, b, x, y, z, -0.01)
    return r, g, b, 0.3, gloss


rgb_cat = rgb("#b98a55")


@shape
def rabbit(x, y, z):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    ax = abs(x)
    d = face(x, y, z, 0.95, -0.015)
    px, pz = turn(ax - 0.055, z - 0.12, 0.16)
    e = smax(egg(px, y - 0.02, pz - 0.13, 0.042, 0.022, 0.16), -egg(px, y - 0.0, pz - 0.13, 0.026, 0.02, 0.13), 0.008)
    return smin(d, e, 0.02)


@shape
def rabbit_paint(x, y, z, nx, ny, nz):
    x, y, z = x - HEAD[0], y - HEAD[1], z - HEAD[2]
    v = 0.86 + 0.1 * fbm(x * 40, y * 40, z * 40)
    r, g, b = v, v * 0.96, v * 0.9
    t = step(0.18, 0.2, z) * step(0.018, 0.008, abs(abs(x) - 0.055 - 0.16 * (z - 0.12))) * step(-0.0, -0.01, y - 0.015)
    r, g, b = coat(r, g, b, PINK, 0.8 * t)
    r, g, b, gloss = face_ink(r, g, b, x, y, z, -0.015)
    return r, g, b, 0.3, gloss


@shape
def shirt_paint(x, y, z, nx, ny, nz):
    v = weave(x, y, z)
    return CLOTH[0] * v, CLOTH[1] * v, CLOTH[2] * v, 0.0, 0.05


@shape
def slacks(x, y, z):
    d = smax(trunk(x, y, z) - 0.014, z - 1.02, 0.01)
    d = smax(d, 0.86 - z, 0.03)
    return smin(d, trousers(x, y, z, 0.885, 0.5, 0.085, 0.118, 0.08, 0.03), 0.05)


# name: shape, paint, lowest and highest corner, cell, triangles, bones it hangs on
LION = {
    "head": (head, head_paint, (-0.26, -0.3, 1.4), (0.26, 0.2, 2.04), 0.0035, 11000, "head neck"),
    "mane": (mane, mane_paint, (-0.34, -0.26, 1.22), (0.34, 0.34, 2.04), 0.006, 5200, "head neck chest"),
    "gear": (gear, gear_paint, (-0.34, -0.24, 1.55), (0.34, 0.12, 2.02), 0.0026, 5000, "head"),
    "tee": (tee, tee_paint, (-0.42, -0.24, 0.9), (0.42, 0.24, 1.56), 0.006, 3400, "chest spine neck armL armR"),
    "denim": (denim, denim_paint, (-0.26, -0.24, 0.08), (0.26, 0.24, 1.56), 0.0045, 9500,
              "chest spine hips thighL thighR shinL shinR"),
    "arms": (arms, arms_paint, (-0.6, -0.2, 0.6), (0.6, 0.2, 1.47), 0.005, 5200, "armL armR foreL foreR handL handR"),
    "tail": (tail, tail_paint, (-0.1, 0.05, 0.22), (0.24, 0.85, 1.05), 0.005, 1700, "hips tail1 tail2 tail3"),
    "shoes": (shoes, shoes_paint, (-0.26, -0.33, -0.01), (0.26, 0.16, 0.2), 0.004, 4200, "footL footR"),
}
CROWD = {
    "bear": (bear, bear_paint, (-0.22, -0.26, 1.4), (0.22, 0.2, 1.93), 0.006, 1700, "head neck"),
    "cat": (cat, cat_paint, (-0.2, -0.26, 1.4), (0.2, 0.2, 1.96), 0.006, 1700, "head neck"),
    "rabbit": (rabbit, rabbit_paint, (-0.22, -0.26, 1.4), (0.22, 0.2, 2.16), 0.006, 1700, "head neck"),
    "shirt": (shirt, shirt_paint, (-0.42, -0.24, 0.9), (0.42, 0.24, 1.56), 0.008, 1100, "chest spine neck armL armR"),
    "slacks": (slacks, shirt_paint, (-0.26, -0.24, 0.05), (0.26, 0.24, 1.1), 0.008, 1300,
               "spine hips thighL thighR shinL shinR"),
    "limbs": (arms, shirt_paint, (-0.6, -0.2, 0.6), (0.6, 0.2, 1.47), 0.007, 1000,
              "armL armR foreL foreR handL handR"),
    "kicks": (shoes, shoes_paint, (-0.26, -0.33, -0.01), (0.26, 0.16, 0.2), 0.006, 700, "footL footR"),
}
