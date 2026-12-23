"""What drives through LAI CITY: a roadster, a taxi, a van and a scooter, all
of our own design. Metres, z up, the front towards -y, the ground at z = 0."""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../street"))

from clay import brick, egg, fast, mix, ring, rod, shape, smax, smin, step  # noqa: E402

BLACK = (0.018, 0.019, 0.022)
CHROME = (0.75, 0.76, 0.78)
LEATHER = (0.36, 0.13, 0.05)
PAINT = (0.8, 0.8, 0.8)  # its colour comes in the game
WHITE = (1.0, 0.95, 0.85)
RED = (0.75, 0.01, 0.01)


@fast
def cylinder(y, z, x, r, half, soft):
    """Lying across the car."""
    return smax(math.sqrt(y * y + z * z) - r, abs(x) - half, soft)


@fast
def arches(x, y, z, front, back, r):
    a = cylinder(y - front, z - 0.33, abs(x) - 0.85, r, 0.32, 0.02)
    return min(a, cylinder(y - back, z - 0.33, abs(x) - 0.85, r, 0.32, 0.02))


@fast
def flare(y, front, back):
    """How far the wings swell around the wheels."""
    return math.exp(-(((y - front) / 0.42) ** 2)) + 1.15 * math.exp(-(((y - back) / 0.5) ** 2))


# --- Roadster -------------------------------------------------------------------
R_F, R_B = -1.33, 1.27


@fast
def r_top(y):
    hood = 0.86 - 0.2 * step(-1.2, -2.2, y) - 0.05 * step(-0.7, -1.4, y)
    return mix(hood, 0.93 - 0.06 * step(1.5, 2.1, y), step(-0.3, 1.0, y))


@fast
def r_hull(x, y, z):
    ax = abs(x)
    f = flare(y, R_F, R_B)
    side = 0.86 + 0.065 * f * step(0.95, 0.5, z) - 0.17 * step(1.3, 2.3, abs(y)) - 0.34 * (z - 0.52) ** 2 - 0.02 * step(0.44, 0.38, z)
    top = r_top(y) + 0.045 * f * step(0.35, 0.72, ax) - 0.03 * ax * ax
    nose = abs(y + 0.0) - 2.14 + 0.12 * ax * ax + 0.35 * abs(z - 0.55) ** 1.5
    d = smax(ax - side, z - top, 0.16)
    d = smax(d, nose, 0.16)
    return smax(d, 0.2 - z, 0.06)


@fast
def r_cockpit(x, y, z):
    return smax(brick(x, y - 0.42, z - 0.95, 0.66, 0.72, 0.5, 0.16), 0.4 - z, 0.04)


@fast
def groove(d, line, wide):
    """A gap between two panels."""
    return smax(d, wide - abs(line), 0.004)


@shape
def r_body(x, y, z):
    ax = abs(x)
    d = r_hull(x, y, z)
    # A crease along the flank
    d = d + 0.012 * step(0.05, 0.0, abs(z - 0.66 + 0.02 * y)) * step(1.7, 1.2, abs(y)) * step(0.7, 0.8, ax)
    d = smax(d, -arches(x, y, z, R_F, R_B, 0.375), 0.02)
    d = smax(d, -r_cockpit(x, y, z), 0.03)
    # Grille, side intakes, exhaust shelf
    d = smax(d, -brick(x, y + 2.12, z - 0.42, 0.52, 0.12, 0.085, 0.06), 0.02)
    d = smax(d, -brick(ax - 0.66, y + 2.02, z - 0.4, 0.09, 0.14, 0.07, 0.03), 0.02)
    d = smax(d, -brick(ax - 0.62, y + 1.98, z - 0.63, 0.17, 0.16, 0.035, 0.03), 0.01)
    d = smax(d, -brick(x, y - 2.12, z - 0.68, 0.64, 0.08, 0.035, 0.03), 0.01)
    skin = max(d, -(d + 0.012))
    seam = min(abs(ax - 0.6 - 0.05 * step(-1.0, -2.0, y)) if y < -0.45 else 9.0, abs(y + 0.62) if ax > 0.7 else 9.0)
    seam = min(seam, abs(y - 0.62) if ax > 0.7 else 9.0)
    seam = min(seam, abs(y - 1.25) if ax < 0.6 and z > 0.8 else 9.0)
    return max(d, -max(skin, seam - 0.0045))


@shape
def paint_only(x, y, z, nx, ny, nz):
    return PAINT[0], PAINT[1], PAINT[2], 0.0, 0.92


@fast
def seat(x, y, z, sx, sy, tall):
    px = abs(x) - sx
    d = brick(px, y - sy, z - 0.45, 0.25, 0.26, 0.09, 0.07)
    q = (y - sy - 0.26) - 0.28 * (z - 0.5)
    d = smin(d, brick(px, q, z - 0.5 - tall / 2, 0.24 - 0.05 * step(0.7, 1.0, z), 0.07, tall / 2, 0.06), 0.05)
    return d


@shape
def r_trim(x, y, z):
    ax = abs(x)
    # The tub, seats, dashboard, wheel, windscreen frame, mirrors, sills
    d = max(abs(r_cockpit(x, y, z)) - 0.012, r_hull(x, y, z) + 0.02)
    d = min(d, seat(x, y, z, 0.34, 0.42, 0.62))
    d = min(d, brick(x, y + 0.3, z - 0.8, 0.64, 0.16, 0.09, 0.06))
    d = min(d, brick(x, y - 0.35, z - 0.5, 0.07, 0.5, 0.12, 0.04))
    wy, wz = y + 0.02, z - 0.83
    py, pz = 0.9 * wy + 0.43 * wz, -0.43 * wy + 0.9 * wz
    d = min(d, ring(x - 0.34, pz, py, 0.165, 0.016))
    d = min(d, rod(x - 0.34, py, pz, 0.0, 0.0, 0.0, 0.0, -0.3, 0.0, 0.03, 0.03))
    d = min(d, brick(x - 0.34, py, pz, 0.16, 0.01, 0.022, 0.01))
    t = (z - 0.86) / 0.42
    line = y + 0.47 - 0.42 * t
    frame = max(abs(line) - 0.018, max(ax - (0.66 - 0.1 * t), max(z - 1.27, 0.84 - z)))
    hole = max(ax - (0.62 - 0.1 * t), max(z - 1.235, 0.86 - z))
    d = min(d, max(frame, -hole))
    d = min(d, egg(ax - 0.93, y + 0.36, z - 0.95, 0.1, 0.055, 0.065))
    d = min(d, rod(ax, y, z, 0.8, -0.36, 0.88, 0.9, -0.36, 0.93, 0.016, 0.016))
    d = min(d, brick(x, y, z - 0.215, 0.88, 0.92, 0.035, 0.02))
    d = min(d, max(brick(x, y + 2.03, z - 0.42, 0.52, 0.06, 0.085, 0.04), 0.012 - abs((z - 0.42) % 0.034 - 0.017)))
    d = min(d, brick(x, y + 2.08, z - 0.24, 0.7, 0.09, 0.02, 0.015))
    d = min(d, brick(x, y - 1.98, z - 0.3, 0.6, 0.12, 0.09, 0.03))
    d = min(d, cylinder(ax - 0.42, z - 0.3, y - 2.08, 0.05, 0.1, 0.01))
    # What fills the wheel arches
    return min(d, brick(x, y, z - 0.42, 0.55, 1.75, 0.16, 0.05))


@shape
def r_trim_paint(x, y, z, nx, ny, nz):
    ax = abs(x)
    r, g, b, gloss = BLACK[0], BLACK[1], BLACK[2], 0.4
    if seat(x, y, z, 0.34, 0.42, 0.62) < 0.006:
        v = 1.0 - 0.5 * step(0.008, 0.002, abs((abs(ax - 0.34)) - 0.12))
        r, g, b, gloss = LEATHER[0] * v, LEATHER[1] * v, LEATHER[2] * v, 0.45
    elif cylinder(ax - 0.42, z - 0.3, y - 2.08, 0.06, 0.12, 0.01) < 0.003 or (y < -2.0 and 0.33 < z < 0.52):
        r, g, b, gloss = CHROME[0], CHROME[1], CHROME[2], 1.0
    return r, g, b, 0.0, gloss


@shape
def r_glass(x, y, z):
    t = (z - 0.86) / 0.42
    line = y + 0.47 - 0.42 * t
    return max(abs(line) - 0.006, max(abs(x) - (0.625 - 0.1 * t), max(z - 1.24, 0.85 - z)))


@shape
def glass_paint(x, y, z, nx, ny, nz):
    return 0.02, 0.028, 0.034, 0.0, 1.0


@shape
def r_lights(x, y, z):
    ax = abs(x)
    d = brick(ax - 0.62, y + 1.86, z - 0.63, 0.155, 0.12, 0.022, 0.018)
    return min(d, brick(x, y - 2.07, z - 0.68, 0.62, 0.05, 0.018, 0.014))


@shape
def lights_paint(x, y, z, nx, ny, nz):
    c = WHITE if y < 0 else RED
    return c[0], c[1], c[2], 0.0, 1.0


# --- Taxi ---------------------------------------------------------------------------
T_F, T_B = -1.4, 1.36


@fast
def t_hull(x, y, z):
    ax = abs(x)
    f = flare(y, T_F, T_B)
    side = 0.875 + 0.03 * f - 0.12 * step(1.6, 2.4, abs(y)) - 0.25 * (z - 0.6) ** 2
    top = 0.95 - 0.13 * step(-1.0, -2.2, y) - 0.02 * step(1.6, 2.2, y) - 0.03 * ax * ax
    d = smax(ax - side, z - top, 0.12)
    d = smax(d, abs(y) - 2.27 + 0.13 * ax * ax + 0.3 * abs(z - 0.6) ** 1.6, 0.13)
    return smax(d, 0.2 - z, 0.05)


@fast
def t_cabin(x, y, z):
    roof = 1.47 - 0.05 * x * x - 0.055 * (y - 0.25) ** 2
    lean = z - 0.92
    d = smax(abs(x) - 0.79 + 0.3 * lean, z - roof, 0.1)
    d = smax(d, -(y + 1.0) + 1.12 * lean, 0.06)
    return smax(smax(d, y - 1.78 + 0.95 * lean, 0.06), 0.85 - z, 0.02)


@fast
def t_windows(x, y, z):
    ax = abs(x)
    lean = z - 0.92
    side = max(max(0.98 - z, z - 1.385 + 0.05 * (y - 0.25) ** 2), max(-(y + 0.8) + 1.12 * lean, y - 1.42 + 0.95 * lean))
    side = max(side, 0.035 - abs(y - 0.3))
    side = max(side, 0.45 - ax)
    ends = max(ax - 0.7 + 0.3 * lean, max(0.97 - z, z - 1.40))
    ends = max(ends, 0.4 - abs(y - 0.35 - 0.0))
    front = max(ends, y + 0.25)
    back = max(ends, 0.95 - y)
    return min(side, min(front, back))


@shape
def t_body(x, y, z):
    ax = abs(x)
    d = t_hull(x, y, z)
    d += 0.012 * step(0.05, 0.0, abs(z - 0.74)) * step(1.9, 1.5, abs(y))
    c = max(t_cabin(x, y, z) - 0.006, -t_windows(x, y, z))
    d = smin(d, c, 0.02)
    d = smax(d, -arches(x, y, z, T_F, T_B, 0.365), 0.02)
    d = smax(d, -brick(x, y + 2.27, z - 0.5, 0.56, 0.12, 0.13, 0.05), 0.015)
    d = smax(d, -brick(ax - 0.68, y + 2.12, z - 0.7, 0.14, 0.2, 0.06, 0.04), 0.01)
    d = smax(d, -brick(ax - 0.7, y - 2.17, z - 0.78, 0.13, 0.16, 0.075, 0.04), 0.01)
    seam = min(abs(y - 0.3), min(abs(y + 0.78), abs(y - 1.2 + 0.4 * step(0.6, 0.4, z)))) if ax > 0.7 and z < 1.0 else 9.0
    if y < -0.9:
        seam = min(seam, abs(ax - 0.68))
    handle = brick(ax - 0.885, y + 0.05, z - 0.83, 0.012, 0.075, 0.014, 0.01)
    handle = min(handle, brick(ax - 0.885, y - 0.95, z - 0.83, 0.012, 0.075, 0.014, 0.01))
    return min(max(d, -max(seam - 0.0045, -(d + 0.012))), handle)


@shape
def t_trim(x, y, z):
    ax = abs(x)
    d = max(brick(x, y + 2.18, z - 0.5, 0.56, 0.06, 0.13, 0.03), 0.014 - abs((z - 0.5) % 0.05 - 0.025))
    d = min(d, brick(x, y, z - 0.215, 0.88, 0.98, 0.04, 0.02))
    d = min(d, brick(x, abs(y) - 2.14, z - 0.27, 0.74, 0.13, 0.06, 0.04))
    d = min(d, brick(x, y, z - 0.42, 0.55, 1.85, 0.16, 0.05))
    d = min(d, seat(x, y, z, 0.36, 0.1, 0.62))
    d = min(d, seat(x, y, z, 0.32, 1.0, 0.55))
    d = min(d, brick(x, y + 0.72, z - 0.86, 0.68, 0.16, 0.08, 0.05))
    d = min(d, egg(ax - 0.97, y + 0.66, z - 1.0, 0.1, 0.055, 0.07))
    d = min(d, rod(ax, y, z, 0.8, -0.66, 0.95, 0.93, -0.66, 0.98, 0.018, 0.018))
    return min(d, brick(x, y - 2.27, z - 0.62, 0.26, 0.02, 0.065, 0.01))


@shape
def t_trim_paint(x, y, z, nx, ny, nz):
    if y > 2.25 and abs(x) < 0.27:
        return 0.7, 0.72, 0.74, 0.0, 0.5
    if y < -2.0 and 0.36 < z < 0.64:
        return CHROME[0], CHROME[1], CHROME[2], 0.0, 1.0
    return BLACK[0], BLACK[1], BLACK[2], 0.0, 0.35


@shape
def t_glass(x, y, z):
    d = t_cabin(x, y, z) + 0.012
    return max(max(d, -(d + 0.02)), 0.95 - z)


@shape
def t_lights(x, y, z):
    ax = abs(x)
    d = brick(ax - 0.67, y + 2.06, z - 0.7, 0.13, 0.12, 0.05, 0.035)
    d = min(d, brick(ax - 0.69, y - 2.12, z - 0.78, 0.12, 0.09, 0.065, 0.035))
    return min(d, brick(x, y - 0.15, z - 1.51, 0.19, 0.065, 0.055, 0.03))


@shape
def t_lights_paint(x, y, z, nx, ny, nz):
    if z > 1.3:
        return 1.0, 0.75, 0.2, 0.0, 1.0
    c = WHITE if y < 0 else RED
    return c[0], c[1], c[2], 0.0, 1.0


# --- Van --------------------------------------------------------------------------------
V_F, V_B = -1.55, 1.4


@fast
def v_hull(x, y, z):
    ax = abs(x)
    side = 0.95 - 0.05 * step(1.0, 2.0, z) - 0.07 * step(1.9, 2.4, abs(y))
    front = -(y + 2.4) + 0.12 * ax * ax + 0.62 * step(0.95, 2.05, z) * 1.25 + 0.1 * (z - 0.6) ** 2
    d = smax(ax - side, z - 2.08 + 0.05 * x * x, 0.13)
    d = smax(d, front, 0.16)
    d = smax(d, y - 2.38, 0.07)
    return smax(d, 0.24 - z, 0.05)


@fast
def v_windows(x, y, z):
    ax = abs(x)
    side = max(max(1.14 - z, z - 1.76), max(-(y + 1.78) + 0.75 * (z - 1.1), y + 0.72))
    side = max(side, 0.6 - ax)
    front = max(max(1.12 - z, z - 1.86), max(ax - 0.77, y + 1.2))
    return min(side, front)


@shape
def v_body(x, y, z):
    ax = abs(x)
    d = v_hull(x, y, z)
    d += 0.014 * step(0.04, 0.0, abs(z - 0.98)) * step(-1.6, -1.3, y)
    d = smax(d, -max(v_windows(x, y, z), -(d + 0.06)), 0.008)
    d = smax(d, -arches(x, y, z, V_F, V_B, 0.38), 0.02)
    d = smax(d, -brick(x, y + 2.4, z - 0.55, 0.56, 0.12, 0.1, 0.05), 0.015)
    d = smax(d, -brick(ax - 0.72, y + 2.25, z - 0.8, 0.13, 0.22, 0.09, 0.05), 0.01)
    d = smax(d, -brick(ax - 0.86, y - 2.36, z - 1.05, 0.06, 0.08, 0.2, 0.02), 0.01)
    seam = 9.0
    if ax > 0.7:
        seam = min(abs(y + 0.66), min(abs(y + 1.62), abs(y - 0.62)))
        seam = min(seam, abs(z - 1.02) if y > -0.66 and y < 1.9 else 9.0)
    if y > 2.2:
        seam = min(seam, ax)
    return max(d, -max(seam - 0.005, -(d + 0.012)))


@shape
def v_trim(x, y, z):
    ax = abs(x)
    d = brick(x, abs(y) - 2.27, z - 0.33, 0.86, 0.14, 0.09, 0.05)
    d = min(d, brick(x, y, z - 0.44, 0.56, 1.95, 0.17, 0.05))
    d = min(d, brick(x, y, z - 0.25, 0.92, 1.0, 0.04, 0.02))
    d = min(d, seat(x, y, z - 0.28, 0.42, -1.05, 0.65))
    d = min(d, brick(x, y + 1.72, z - 1.05, 0.76, 0.2, 0.07, 0.04))
    d = min(d, egg(ax - 1.06, y + 1.6, z - 1.3, 0.08, 0.05, 0.13))
    return min(d, rod(ax, y, z, 0.88, -1.6, 1.18, 1.02, -1.6, 1.24, 0.018, 0.018))


@shape
def v_glass(x, y, z):
    d = v_hull(x, y, z) + 0.022
    return max(max(d, -(d + 0.02)), v_windows(x, y, z) - 0.03)


@shape
def v_lights(x, y, z):
    ax = abs(x)
    d = brick(ax - 0.71, y + 2.17, z - 0.8, 0.12, 0.14, 0.08, 0.045)
    return min(d, brick(ax - 0.855, y - 2.33, z - 1.05, 0.05, 0.05, 0.19, 0.02))


# --- Scooter -------------------------------------------------------------------------------
@shape
def s_body(x, y, z):
    ax = abs(x)
    # The tail over the engine, the floor, the shield, the front mudguard, the head
    d = egg(x, y - 0.48, z - 0.6, 0.17, 0.42, 0.17)
    d = smax(d, z - 0.7, 0.05)
    d = smin(d, brick(x, y + 0.08, z - 0.3, 0.15, 0.3, 0.045, 0.04), 0.09)
    shield = brick(x, y + 0.47 - 0.3 * (z - 0.6) + 0.9 * x * x, z - 0.62, 0.2 - 0.05 * step(0.6, 0.9, z), 0.05, 0.34, 0.05)
    d = smin(d, shield, 0.09)
    d = smin(d, egg(x, y + 0.34, z - 0.99, 0.13, 0.11, 0.1), 0.04)
    guard = max(abs(math.sqrt((y + 0.66) ** 2 + (z - 0.24) ** 2) - 0.285) - 0.012, max(ax - 0.075, 0.26 - z))
    return smin(d, guard, 0.03)


@shape
def s_trim(x, y, z):
    ax = abs(x)
    d = brick(x, y - 0.42, z - 0.74 + 0.03 * step(0.3, 0.1, y), 0.135, 0.38, 0.05, 0.045)
    d = min(d, rod(ax, y, z, 0.05, -0.32, 1.02, 0.33, -0.22, 1.05, 0.014, 0.014))
    d = min(d, rod(ax, y, z, 0.24, -0.25, 1.04, 0.34, -0.215, 1.052, 0.022, 0.022))
    d = min(d, rod(ax, y, z, 0.17, -0.3, 1.03, 0.26, -0.35, 1.24, 0.008, 0.008))
    d = min(d, egg(ax - 0.28, y + 0.35, z - 1.27, 0.065, 0.015, 0.045))
    d = min(d, rod(ax, y, z, 0.075, -0.52, 0.6, 0.075, -0.66, 0.24, 0.022, 0.022))
    d = min(d, brick(x - 0.09, y - 0.42, z - 0.34, 0.07, 0.24, 0.1, 0.05))
    d = min(d, rod(x, y, z, -0.14, 0.25, 0.3, -0.15, 0.8, 0.36, 0.045, 0.05))
    return min(d, brick(x, y - 0.93, z - 0.5, 0.08, 0.012, 0.075, 0.01))


@shape
def s_trim_paint(x, y, z, nx, ny, nz):
    if x < -0.09 and y > 0.2 and z < 0.45:
        return CHROME[0], CHROME[1], CHROME[2], 0.0, 0.95
    if y > 0.9:
        return 0.75, 0.76, 0.78, 0.0, 0.4
    if z > 0.6 and y > 0.0:
        return LEATHER[0], LEATHER[1], LEATHER[2], 0.0, 0.4
    return BLACK[0], BLACK[1], BLACK[2], 0.0, 0.4


@shape
def s_lights(x, y, z):
    d = egg(x, y + 0.43, z - 0.99, 0.062, 0.035, 0.055)
    return min(d, brick(x, y - 0.89, z - 0.63, 0.09, 0.03, 0.03, 0.02))


# --- Wheels: standing in the yz-plane around the origin, radius 1 ----------------------------
@shape
def wheel(x, y, z):
    q = math.sqrt(y * y + z * z)
    d = smax(abs(q - 0.83) - 0.17, abs(x) - 0.3, 0.09)
    d = smax(d, -max(abs(abs(x) - 0.1) - 0.018, 0.97 - q), 0.008)
    rim = max(abs(q - 0.66) - 0.05, abs(x) - 0.27)
    a = math.atan2(y, z)
    part = 2 * math.pi / 5
    a = abs((a + 9 * part) % part - part / 2)
    px, py = q * math.cos(a), q * math.sin(a)
    spoke = brick(px - 0.36, py - 0.05 - 0.06 * px, abs(x) - 0.2 + 0.05 * (1 - q), 0.34, 0.045, 0.03, 0.02)
    hub = smax(q - 0.13, abs(x) - 0.22, 0.03)
    disc = max(abs(q - 0.32) - 0.16, abs(x) - 0.05)
    return min(min(d, rim), min(min(spoke, hub), disc))


@shape
def wheel_paint(x, y, z, nx, ny, nz):
    q = math.sqrt(y * y + z * z)
    if q > 0.71:
        return 0.022, 0.022, 0.024, 0.0, 0.12
    if abs(x) < 0.08:
        return 0.3, 0.3, 0.31, 0.0, 0.7
    return 0.62, 0.63, 0.65, 0.0, 0.95


FLEET = {
    "roadster.body": (r_body, paint_only, (-1.02, -2.25, 0.15), (1.02, 2.25, 1.1), 0.016, 15000),
    "roadster.trim": (r_trim, r_trim_paint, (-1.1, -2.25, 0.15), (1.1, 2.25, 1.35), 0.014, 9000),
    "roadster.glass": (r_glass, glass_paint, (-0.7, -0.6, 0.8), (0.7, 0.1, 1.3), 0.008, 260),
    "roadster.lights": (r_lights, lights_paint, (-0.85, -2.2, 0.5), (0.85, 2.2, 0.75), 0.012, 500),
    "taxi.body": (t_body, paint_only, (-1.02, -2.4, 0.15), (1.02, 2.4, 1.6), 0.018, 7000),
    "taxi.trim": (t_trim, t_trim_paint, (-1.12, -2.4, 0.15), (1.12, 2.4, 1.3), 0.018, 2400),
    "taxi.glass": (t_glass, glass_paint, (-0.9, -1.1, 0.85), (0.9, 1.9, 1.55), 0.014, 700),
    "taxi.lights": (t_lights, t_lights_paint, (-0.9, -2.3, 0.6), (0.9, 2.3, 1.62), 0.014, 500),
    "van.body": (v_body, paint_only, (-1.05, -2.6, 0.18), (1.05, 2.5, 2.2), 0.02, 6000),
    "van.trim": (v_trim, t_trim_paint, (-1.2, -2.5, 0.15), (1.2, 2.5, 1.8), 0.02, 2000),
    "van.glass": (v_glass, glass_paint, (-1.0, -2.5, 1.0), (1.0, -0.6, 2.0), 0.014, 600),
    "van.lights": (v_lights, lights_paint, (-1.0, -2.4, 0.6), (1.0, 2.45, 1.35), 0.014, 400),
    "scooter.body": (s_body, paint_only, (-0.3, -1.05, 0.15), (0.3, 1.0, 1.2), 0.01, 3200),
    "scooter.trim": (s_trim, s_trim_paint, (-0.42, -0.8, 0.15), (0.42, 1.0, 1.4), 0.01, 2200),
    "scooter.lights": (s_lights, lights_paint, (-0.12, -0.55, 0.55), (0.12, 0.96, 1.1), 0.01, 240),
    "wheel": (wheel, wheel_paint, (-0.36, -1.05, -1.05), (0.36, 1.05, 1.05), 0.022, 2600),
}
