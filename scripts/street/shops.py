"""The street itself: four shops side by side, what stands in them, and the
town behind. Each shop is built round its own origin, on the pavement."""

import math

from stage import (Yard, at, block, chance, curve, disc, earth, globe, glow, leaf, leafy, marking, paint, pipe, plain, plant,
                   plate, pot, rounded, sheet, turned, untangle, wood)

# Where the shops stand along the street and how far each turns to the middle
SHOPS = ((-3.75, 0.13), (-1.25, 0.05), (1.25, -0.05), (3.75, -0.13))

WARM = "#ffc266"


def planks(x0, x1, z0, z1, y, mat, n, thick=0.035, gap=0.008, **facts):
    """Upright boards side by side, no two quite alike."""
    w = (x1 - x0) / n
    for i in range(n):
        k = chance.uniform(-0.004, 0.004)
        block((w - gap, thick, z1 - z0 + chance.uniform(-0.006, 0.0)), (x0 + w * (i + 0.5), y + k, (z0 + z1) / 2), mat, 0.007, name="plank", **facts)
    # No light through the joints, nor under the boards
    block((x1 - x0 - 0.02, 0.01, z1 - z0 + 0.01), ((x0 + x1) / 2, y + thick / 2 + 0.012, (z0 + z1) / 2 - 0.015), plain("#2a1d18", 0.0, 0.0), 0.0, name="lining", dense=0.4)


def boards(x0, x1, y0, y1, z, mat, n, thick=0.03, along="x", gap=0.006, **facts):
    """Boards lying flat."""
    for i in range(n):
        if along == "x":
            w = (y1 - y0) / n
            block((x1 - x0 + chance.uniform(-0.01, 0), w - gap, thick), ((x0 + x1) / 2, y0 + w * (i + 0.5), z), mat, 0.006, name="board", **facts)
        else:
            w = (x1 - x0) / n
            block((w - gap, y1 - y0 + chance.uniform(-0.01, 0), thick), (x0 + w * (i + 0.5), (y0 + y1) / 2, z), mat, 0.006, name="board", **facts)


def bulb(x, y, z, r=0.034):
    turned([(0, 0.05), (0.014, 0.05), (0.016, 0.012), (0.0, 0.012)], (x, y, z), plain("#3a3f4c", 0.6), 8, name="socket")
    globe(r, (x, y, z - r * 0.7), glow(WARM, 7.0), 12, 1.12, name="bulb", lamp=1.0, halo=(r * 6.5, WARM))


def pendant(x, y, top, z, mat, r=0.15):
    pipe([(x, y, top), (x, y, z + 0.13)], 0.007, plain("#23283a", 0.4), 6)
    turned([(0.02, 0.16), (0.032, 0.15), (0.036, 0.1), (0.07, 0.085), (r * 0.8, 0.045), (r, 0.0), (r * 0.985, -0.012), (r * 0.94, 0.0),
            (r * 0.74, 0.04), (0.05, 0.075), (0.0, 0.078)], (x, y, z), mat, 24, name="shade", dense=1.6)
    # Its glow stays behind the shade, where it comes from
    globe(0.046, (x, y, z - 0.018), glow(WARM, 9.0), 12, name="bulb", lamp=1.0, halo=(0.42, WARM, 0.0), light=(18, 0.05))


def reel(where, r, depth, mat, turn=None, hub="#2a2e38"):
    """A film reel standing upright, facing -y."""
    x, y, z = where
    # Two spoked discs with round windows, and film between them
    n, holes = 40, 5
    for side in (-1, 1):
        ring = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        plate(ring, 0.022, (x, y + side * depth / 2, z), mat, 0.007, turn, name="reel", dense=1.2)
        if side < 0:
            for k in range(holes):
                a = 2 * math.pi * k / holes + 0.35
                cx, cz = r * 0.6 * math.cos(a), r * 0.6 * math.sin(a)
                plate([(cx + r * 0.22 * math.cos(t * math.pi / 10), cz + r * 0.22 * math.sin(t * math.pi / 10)) for t in range(20)], 0.03,
                      (x, y - depth / 2 - 0.0006, z), plain("#12151d", 0.3, 0.0), 0.0, turn, name="window")
                pipe([(x + cx + r * 0.23 * math.cos(t * math.pi / 8), y - depth / 2 - 0.013, z + cz + r * 0.23 * math.sin(t * math.pi / 8)) for t in range(16)],
                     0.008, mat, 5, closed=True)
    turned([(0, -depth / 2), (r * 0.8, -depth / 2), (r * 0.86, depth / 2), (0, depth / 2)], (x, y, z), plain("#1a1d26", 0.5), 28, (math.pi / 2, 0, 0), name="film")
    turned(rounded(r * 0.17, depth / 2 + 0.03, 0.01), (x, y, z), plain(hub, 0.6), 16, (math.pi / 2, 0, 0))
    turned(rounded(r * 0.07, depth / 2 + 0.045, 0.008), (x, y, z), plain("#c9ced8", 0.8), 12, (math.pi / 2, 0, 0))
    pipe([(x + r * math.cos(2 * math.pi * i / 32), y - depth / 2 - 0.012, z + r * math.sin(2 * math.pi * i / 32)) for i in range(32)], 0.013, mat, 6, closed=True)


def crate_case(where, size, turn=0.0):
    """Flight case: dark panels in aluminium edging, ball corners, latches."""
    x, y, z = where
    w, d, h = size
    skin, trim, black = plain("#3b414e", 0.35, 0.15), plain("#aab2bf", 0.8, 0.4), plain("#1c2029", 0.5)
    keep = Yard.place.copy()
    from mathutils import Matrix
    Yard.place = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z")
    block((w - 0.02, d - 0.02, h - 0.02), (0, 0, h / 2), skin, 0.01, name="case", dense=1.2)
    for sx in (-1, 1):
        for sy in (-1, 1):
            block((0.03, 0.03, h), (sx * (w / 2 - 0.012), sy * (d / 2 - 0.012), h / 2), trim, 0.006)
        for zz in (0.014, h * 0.62, h - 0.014):
            block((0.028, d, 0.028), (sx * (w / 2 - 0.012), 0, zz), trim, 0.006)
    for sy in (-1, 1):
        for zz in (0.014, h * 0.62, h - 0.014):
            block((w, 0.028, 0.028), (0, sy * (d / 2 - 0.012), zz), trim, 0.006)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for zz in (0.018, h - 0.018):
                globe(0.03, (sx * (w / 2 - 0.016), sy * (d / 2 - 0.016), zz), trim, 10)
    block((0.12, 0.014, 0.07), (0, -d / 2 - 0.002, h * 0.36), black, 0.006)
    pipe([(-0.04, -d / 2 - 0.012, h * 0.36), (-0.03, -d / 2 - 0.026, h * 0.36), (0.03, -d / 2 - 0.026, h * 0.36), (0.04, -d / 2 - 0.012, h * 0.36)], 0.007, trim, 6)
    for sx in (-1, 1):
        block((0.045, 0.02, 0.055), (sx * w * 0.32, -d / 2 - 0.004, h * 0.62), trim, 0.006)
    Yard.place = keep


def toolbox(where, size, colour, dark, turn=0.0):
    from mathutils import Matrix
    x, y, z = where
    w, d, h = size
    keep = Yard.place.copy()
    Yard.place = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z")
    shell, grip = plain(colour, 0.55, 0.35), plain(dark, 0.5)
    block((w, d, h * 0.62), (0, 0, h * 0.31), shell, 0.022, segments=2, name="toolbox", dense=1.2)
    block((w * 1.03, d * 1.05, h * 0.34), (0, 0, h * 0.8), shell, 0.026, taper=(0.93, 0.84), segments=2, dense=1.2)
    block((w * 1.035, d * 1.06, 0.018), (0, 0, h * 0.63), grip, 0.005)
    for sx in (-1, 1):
        block((w * 0.14, 0.03, h * 0.3), (sx * w * 0.28, -d / 2 - 0.012, h * 0.62), grip, 0.01)
    pipe([(-w * 0.26, 0, h * 0.94), (-w * 0.24, 0, h * 1.18), (w * 0.24, 0, h * 1.18), (w * 0.26, 0, h * 0.94)], 0.018, grip, 8, smooth=3)
    Yard.place = keep


def carton(where, size, turn=0.0, colour="#c99a62"):
    from mathutils import Matrix
    x, y, z = where
    w, d, h = size
    keep = Yard.place.copy()
    Yard.place = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z")
    card = plain(colour, 0.1, 0.35, 0.05)
    block((w, d, h * 0.94), (0, 0, h * 0.47), card, 0.008, name="carton")
    block((w * 1.03, d * 1.03, h * 0.24), (0, 0, h * 0.88), card, 0.008)
    block((w * 0.26, 0.01, h * 0.12), (0, -d / 2 - 0.002, h * 0.52), plain("#5b3f22", 0.1), 0.004)
    block((0.06, d * 1.035, 0.004), (0, 0, h + 0.001), plain("#e8c48c", 0.3), 0.001)
    Yard.place = keep


# --- 1. The film booth ------------------------------------------------------------
def booth():
    blue, deep, sky = paint("#2f6fd6"), paint("#2453a8"), paint("#4b8bea", 0.6, "x")
    white = plain("#f3f1ea", 0.2, 0.0)
    L, R, front, back, top = -0.78, 0.98, 0.1, 1.05, 1.82
    # Floor, side walls, back wall
    boards(L, R, front, back, 0.05, wood("#8a6a4a", "#5b3f28"), 6)
    planks(L, R, 0.06, top, back, deep, 11)
    for x in (L, R):
        for i in range(6):
            w = (back - front) / 6
            block((0.035, w - 0.008, top - 0.06), (x, front + w * (i + 0.5), 0.06 + (top - 0.06) / 2), blue, 0.007, name="plank")
        block((0.085, 0.085, top + 0.004), (x, front - 0.01, top / 2 + 0.002), blue, 0.012)
        block((0.085, 0.085, top + 0.004), (x, back, top / 2 + 0.002), blue, 0.012)
    # Counter: planked front, thick worn top
    planks(L + 0.04, R - 0.04, 0.05, 0.7, front, blue, 10)
    block((R - L + 0.02, 0.05, 0.07), ((L + R) / 2, front - 0.018, 0.09), sky, 0.01)
    block((R - L + 0.14, 0.34, 0.05), ((L + R) / 2, front + 0.06, 0.725), paint("#3f7de0", 0.8, "x"), 0.014, segments=2, dense=1.2)
    # Header and roof with a moulded edge
    block((R - L + 0.06, 0.07, 0.2), ((L + R) / 2, front - 0.01, top - 0.1), sky, 0.012)
    block((R - L + 0.26, back - front + 0.36, 0.05), ((L + R) / 2, (front + back) / 2 - 0.03, top + 0.03), deep, 0.012, dense=0.7)
    block((R - L + 0.34, back - front + 0.44, 0.06), ((L + R) / 2, (front + back) / 2 - 0.03, top + 0.085), sky, 0.02, segments=2, dense=0.75)
    # Striped awning with scallops, sagging between its ribs
    n, m, w = 9, 8, (R - L + 0.2) / 9
    y0, z0, y1, z1 = front - 0.05, top - 0.03, front - 0.5, top - 0.3
    red = plain("#2d6fdc", 0.15, 0.0, 0.05)
    import bmesh
    from mathutils import Matrix

    from stage import _object
    for i in range(n):
        x0 = L - 0.1 + w * i
        bm = bmesh.new()
        rows = []
        for j in range(5):
            t = j / 4
            sag = 0.02 * math.sin(math.pi * t)
            rows.append([bm.verts.new((x0 + w * k / m, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t - sag + 0.012 * math.sin(math.pi * k / m))) for k in range(m + 1)])
        drop = [bm.verts.new((x0 + w * k / m, y1 - 0.004, z1 + 0.012 * math.sin(math.pi * k / m) - 0.05 - 0.062 * max(math.sin(math.pi * k / m), 0) ** 0.6)) for k in range(m + 1)]
        rows.append(drop)
        for a, b in zip(rows, rows[1:]):
            for k in range(m):
                bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
        _object("awning", bm, red if i % 2 == 0 else white, Matrix.Identity(4), dense=1.15, thin=True)
    pipe([(L - 0.1, y1 + 0.012, z1 - 0.012), (R + 0.1, y1 + 0.012, z1 - 0.012)], 0.012, plain("#dfe6f2", 0.7), 6)
    # Bulbs on a cable
    cable = [(L + (R - L) * i / 10, front - 0.4 - 0.0 * i, top - 0.35 - 0.03 * (i % 2 == 0)) for i in range(11)]
    pipe(cable, 0.006, plain("#22263a", 0.3), 5, smooth=2)
    for i in range(6):
        bulb(L + 0.1 + (R - L - 0.2) * i / 5, front - 0.4, top - 0.43)
    # Two more behind the awning: only their light is seen
    for x, y in ((-0.5, front + 0.5), (0.8, front + 0.3)):
        globe(0.03, (x, y, 1.66), glow(WARM, 7.0), 8, name="bulb", lamp=1.0, light=(9, 0.05))
    # The monitor, playing
    mx, mz = 0.16, 1.13
    black = plain("#20242e", 0.6)
    block((0.98, 0.05, 0.6), (mx, front + 0.38, mz), black, 0.02, segments=2, dense=1.3)
    lit = {"name": "screen", "dense": 1.3, "lamp": 1.0}
    block((0.9, 0.012, 0.52), (mx, front + 0.352, mz + 0.005), glow("#58a8f8", 1.1), 0.004, **lit)
    film = lambda k: (mx, front + 0.346 - 0.0016 * k, mz + 0.005)
    ridge = lambda points: [(-0.45, -0.26), (0.45, -0.26)] + [(p.x, p.z) for p in curve([(x, 0, z) for x, z in points], 5)]
    plate([(x - 0.24, z + 0.1) for x, z in disc(0.075, 22)], 0.0016, film(0), glow("#ffd45e", 1.5), **lit)
    plate(ridge([(0.45, 0.12), (0.3, 0.02), (0.16, 0.1), (0.02, -0.02), (-0.16, 0.05), (-0.3, -0.05), (-0.45, 0.02)]), 0.0016, film(1), glow("#3f7be0", 0.9), **lit)
    plate(ridge([(0.45, -0.06), (0.26, -0.02), (0.08, -0.1), (-0.12, -0.05), (-0.3, -0.13), (-0.45, -0.1)]), 0.0016, film(2), glow("#2fae7a", 0.75), **lit)
    plate(disc(0.125, 28), 0.0016, film(3), glow("#ffffff", 1.5), **lit)
    plate([(-0.036, -0.062), (0.07, 0.0), (-0.036, 0.062)], 0.0016, film(4), glow("#ff6a3c", 1.1), **lit)
    for x, wide, colour in ((0.0, 0.78, "#dbe9ff"), (-0.24, 0.3, "#ff5a3c")):
        plate([(x - wide / 2, -0.222), (x + wide / 2, -0.222), (x + wide / 2, -0.206), (x - wide / 2, -0.206)], 0.0016, film(3 if wide > 0.5 else 4), glow(colour, 1.2), **lit)
    turned([(0, 0), (0.17, 0), (0.17, 0.012), (0.03, 0.022), (0.026, 0.11), (0, 0.11)], (mx, front + 0.39, 0.75), black, 24)
    # Shelf with small reels
    for z in (0.98, 1.28):
        block((0.3, 0.2, 0.022), (0.8, front + 0.42, z), sky, 0.006)
    reel((0.79, front + 0.38, 1.14), 0.12, 0.05, plain("#b9c0cc", 0.8))
    reel((0.8, front + 0.38, 0.86), 0.115, 0.05, plain("#8fa9d6", 0.8))
    block((0.12, 0.09, 0.1), (0.76, front + 0.42, 1.345), plain("#2b303c", 0.5), 0.012)
    turned(rounded(0.034, 0.03, 0.006), (0.76, front + 0.36, 1.345), plain("#11141b", 0.9), 14, (math.pi / 2, 0, 0))
    # Clapperboard
    from mathutils import Matrix as M
    keep = Yard.place.copy()
    Yard.place = keep @ M.Translation((0.62, front - 0.02, 0.75)) @ M.Rotation(-0.2, 4, "Z")
    block((0.3, 0.02, 0.19), (0, 0, 0.1), plain("#23272f", 0.4), 0.005, turn=(-0.12, 0, 0), dense=1.6)
    for i in range(3):
        block((0.25, 0.004, 0.004), (0, -0.022 + i * 0.006, 0.05 + 0.045 * i), white, 0.0, turn=(-0.12, 0, 0), dense=1.6)
    for k, (tilt, z) in enumerate(((0.0, 0.215), (-0.36, 0.268))):
        for i in range(6):
            c = i * 0.05 - 0.125
            block((0.05, 0.024 + 0.006 * k, 0.04), (c * math.cos(tilt), 0.02, z - c * math.sin(tilt)), (white if (i + k) % 2 else plain("#23272f", 0.4)), 0.003,
                  turn=(0, tilt, 0), dense=1.6)
    Yard.place = keep
    for i in range(3):
        turned(rounded(0.05 - 0.006 * i, 0.01, 0.004), (-0.42 + 0.01 * i, front + 0.02, 0.765 + 0.021 * i), plain(("#d59b3f", "#3a3f4c", "#c9ced8")[i], 0.6), 16)
    # The reel on the roof
    Yard.also = {"machine": "reel", "free": True}
    reel((-0.02, 0.42, top + 0.5), 0.4, 0.13, plain("#c3cad6", 0.85))
    Yard.also = {}
    for sx in (-1, 1):
        block((0.05, 0.2, 0.2), (-0.02 + sx * 0.2, 0.42, top + 0.18), deep, 0.012, turn=(0, sx * 0.35, 0))
    # Flight cases and a potted palm
    crate_case((0.52, front - 0.32, 0.0), (0.66, 0.36, 0.3), 0.04)
    crate_case((0.55, front - 0.3, 0.3), (0.5, 0.3, 0.22), -0.06)
    block((0.22, 0.24, 0.2), (1.0, front - 0.42, 0.1), paint("#e98a35", 0.6, "x"), 0.012)
    pot((1.2, front - 0.17, 0.0), 0.12, 0.2, plain("#e2762b", 0.3))
    plant((1.2, front - 0.17, 0.18), 13, 0.4, 0.05, leafy("#2f9a4a", "#8fd36a"), 1.1, 1.0)
    # Stage light with barn doors
    lx, ly, lz = -1.12, 0.12, 1.62
    iron = plain("#262b36", 0.55, 0.3)
    pipe([(lx, ly, 0.3), (lx, ly, lz - 0.1)], 0.017, iron, 8)
    pipe([(lx, ly, 0.3), (lx, ly, 0.95)], 0.024, iron, 8)
    for i in range(3):
        a = 0.5 + 2 * math.pi * i / 3
        pipe([(lx, ly, 0.42), (lx + 0.27 * math.cos(a), ly + 0.27 * math.sin(a), 0.01)], 0.013, iron, 6)
        pipe([(lx, ly, 0.2), (lx + 0.17 * math.cos(a), ly + 0.17 * math.sin(a), 0.155)], 0.008, iron, 6)
    keep = Yard.place.copy()
    Yard.place = keep @ M.Translation((lx, ly, lz)) @ M.Rotation(0.5, 4, "Z") @ M.Rotation(0.32, 4, "X")
    turned(rounded(0.135, 0.13, 0.03, 3), (0, 0.02, 0), iron, 24, (math.pi / 2, 0, 0), dense=1.2)
    for i in range(4):
        turned(rounded(0.145, 0.008, 0.004, 1), (0, 0.0 + 0.032 * i, 0), iron, 24, (math.pi / 2, 0, 0))
    turned([(0, 0), (0.105, 0), (0.09, 0.02), (0.0, 0.032)], (0, -0.112, 0), glow("#ffd68a", 6.0), 20, (math.pi / 2, 0, 0), name="lens", lamp=1.0, halo=(0.75, "#ffd08a"))
    for i in range(4):
        a = i * math.pi / 2
        block((0.2, 0.012, 0.17), (0.17 * math.sin(a) * 1.05, -0.17, 0.17 * math.cos(a) * 1.05), iron, 0.004, turn=(0.5 * math.cos(a), a, 0.5 * -math.sin(a)))
    pipe([(-0.165, 0.02, 0.0), (-0.16, 0.02, -0.12), (0, 0.02, -0.19), (0.16, 0.02, -0.12), (0.165, 0.02, 0.0)], 0.012, iron, 6, smooth=3)
    Yard.place = keep
    # Director's chair, clear of the cat's tail
    keep = Yard.place.copy()
    Yard.place = keep @ M.Translation((-1.22, -0.5, 0)) @ M.Rotation(0.5, 4, "Z")
    frame, canvas = wood("#b8753a", "#7c4620"), plain("#f1e6cf", 0.1, 0.0, 0.05)
    for sx in (-1, 1):
        block((0.028, 0.34, 0.028), (sx * 0.19, 0, 0.012), frame, 0.007)
        block((0.026, 0.026, 0.62), (sx * 0.19, 0.13, 0.56), frame, 0.007)
        block((0.026, 0.026, 0.24), (sx * 0.19, -0.13, 0.46), frame, 0.007)
        block((0.045, 0.34, 0.022), (sx * 0.19, 0, 0.59), frame, 0.008)
    for sy in (-1, 1):
        for sx in (-1, 1):
            block((0.028, 0.02, 0.52), (0, sy * 0.125 + sx * 0.012, 0.19), frame, 0.006, turn=(0, sx * 0.82, 0))
    block((0.37, 0.28, 0.014), (0, 0, 0.365), canvas, 0.005)
    block((0.4, 0.014, 0.17), (0, 0.13, 0.77), canvas, 0.005, dense=1.2)
    Yard.place = keep
    # A little tripod for later
    tx, ty = -0.02, -0.42
    for i in range(3):
        a = -0.6 + 2 * math.pi * i / 3
        pipe([(tx, ty, 0.42), (tx + 0.17 * math.cos(a), ty + 0.17 * math.sin(a), 0.01)], 0.013, iron, 6)
    turned(rounded(0.03, 0.05, 0.008), (tx, ty, 0.44), iron, 12)
    block((0.09, 0.09, 0.028), (tx, ty, 0.51), iron, 0.008)


# --- 2. The workshop ---------------------------------------------------------------
def workshop():
    from mathutils import Matrix as M
    gold, oak = paint("#eeb02f", 0.55), wood("#e8b458", "#b67a2a")
    dark = paint("#d19122", 0.5)
    L, R, front, back = -1.0, 1.02, -0.02, 1.02
    boards(L - 0.03, R + 0.03, front - 0.02, back, 0.04, wood("#9b7650", "#64452b"), 6)
    # Posts, beams and a roof that slopes away to the right
    zl, zr = 2.06, 1.84
    for x, z in ((L, zl), (R, zr)):
        for y in (front, back):
            block((0.1, 0.1, z), (x, y, z / 2), gold, 0.014)
    tilt = math.atan2(zl - zr, R - L)
    width = (R - L) / math.cos(tilt)
    mid = ((L + R) / 2, (front + back) / 2, (zl + zr) / 2)
    for y in (front, back):
        block((width + 0.34, 0.09, 0.13), (mid[0], y, mid[2] + 0.02), paint("#f3bb3f", 0.55, "x"), 0.014, turn=(0, tilt, 0))
    for i in range(7):
        x = L + (R - L) * i / 6
        block((0.055, back - front + 0.3, 0.075), (x, mid[1] - 0.03, zl + (zr - zl) * i / 6 + 0.1), paint("#e2a22a", 0.5, "y"), 0.01, turn=(0, tilt, 0))
    keep = Yard.place.copy()
    Yard.place = keep @ M.Translation((mid[0], mid[1] - 0.05, mid[2] + 0.165)) @ M.Rotation(tilt, 4, "Y")
    boards(-width / 2 - 0.22, width / 2 + 0.22, -(back - front) / 2 - 0.26, (back - front) / 2 + 0.16, 0.0, paint("#f0b338", 0.6, "x"), 7, 0.035, dense=0.8)
    block((width + 0.5, 0.04, 0.11), (0, -(back - front) / 2 - 0.28, 0.0), paint("#f7c653", 0.6, "x"), 0.012)
    Yard.place = keep
    # Walls
    planks(L + 0.04, R - 0.04, 0.05, 1.86, back, dark, 11)
    for i in range(6):
        w = (back - front - 0.1) / 6
        block((0.035, w - 0.008, 1.9), (L, front + 0.05 + w * (i + 0.5), 0.98), dark, 0.007, name="plank")
        block((0.035, w - 0.008, 0.8), (R, front + 0.05 + w * (i + 0.5), 0.43), dark, 0.007, name="plank")
    block((0.06, back - front, 0.05), (R, mid[1], 0.85), gold, 0.01)
    # Pegboard and tools
    peg = plain("#e7c79a", 0.15, 0.1, 0.05)
    px, pz, py = -0.5, 1.45, back - 0.045
    block((0.86, 0.025, 0.62), (px, py, pz), peg, 0.008, dense=1.1)
    for i in range(9):
        for j in range(6):
            plate(disc(0.0065, 6), 0.002, (px - 0.36 + 0.09 * i, py - 0.0135, pz - 0.24 + 0.096 * j), plain("#6b4c2a", 0.0, 0.0), 0.0)
    for size, where in (((0.9, 0.04, 0.03), (px, py, pz + 0.32)), ((0.9, 0.04, 0.03), (px, py, pz - 0.32)), ((0.03, 0.034, 0.66), (px - 0.44, py, pz)), ((0.03, 0.034, 0.66), (px + 0.44, py, pz))):
        block(size, where, wood("#c98d3e", "#8a5a20", "x"), 0.008)
    steel, red = plain("#8d97a8", 0.8, 0.5), plain("#c94f2c", 0.5)
    ty = py - 0.035
    for x, k in ((px - 0.3, 1.0), (px + 0.09, 0.8)):  # spanners
        pipe([(x, ty, pz - 0.15 * k), (x, ty, pz + 0.12 * k)], 0.017 * k, steel, 6)
        for s, c in ((1, pz + 0.155 * k), (-1, pz - 0.185 * k)):
            pipe([(x + 0.04 * k * math.sin(a), ty, c + s * 0.04 * k * math.cos(a)) for a in (0.7, 1.4, 2.3, 3.14, 3.98, 4.88, 5.58)], 0.0155 * k, steel, 6)
    for x, c in ((px - 0.15, "#e8892c"), (px - 0.03, "#d9a13a")):  # screwdrivers
        turned(rounded(0.021, 0.07, 0.01), (x, ty, pz + 0.09), plain(c, 0.6), 10)
        pipe([(x, ty, pz + 0.03), (x, ty, pz - 0.17)], 0.008, steel, 6)
    hx = px + 0.27
    block((0.038, 0.03, 0.36), (hx, ty, pz - 0.05), wood("#a5572a", "#6e3315", "z"), 0.01)
    block((0.17, 0.05, 0.06), (hx, ty, pz + 0.15), plain("#4a5262", 0.7, 0.5), 0.014)
    # Shelves on the right with boxes
    for z in (1.02, 1.36):
        block((0.62, 0.26, 0.028), (0.62, back - 0.16, z), oak, 0.007)
        for x in (0.38, 0.86):
            block((0.03, 0.2, 0.03), (x, back - 0.14, z - 0.05), oak, 0.006)
    toolbox((0.5, back - 0.17, 1.375), (0.26, 0.17, 0.14), "#b5642e", "#4a2a18")
    toolbox((0.79, back - 0.17, 1.375), (0.24, 0.16, 0.12), "#8c4a2a", "#38201a")
    toolbox((0.5, back - 0.17, 1.035), (0.28, 0.18, 0.15), "#2f6bc4", "#17325e")
    carton((0.79, back - 0.17, 1.035), (0.24, 0.18, 0.15))
    # Lamps
    navy = plain("#22344f", 0.55, 0.3)
    pendant(-0.45, 0.34, 2.0, 1.72, navy, 0.17)
    pendant(0.58, 0.5, 1.9, 1.66, navy, 0.15)
    # Neon: </>
    neon = glow("#6fe3ff", 2.6)
    nx, nz, ny = 0.05, 2.42, front - 0.1
    for pts in ([(-0.13, 0.12), (-0.27, 0.0), (-0.13, -0.12)], [(0.055, 0.155), (-0.055, -0.155)], [(0.13, 0.12), (0.27, 0.0), (0.13, -0.12)]):
        pipe([(nx + a, ny, nz + b) for a, b in pts], 0.021, neon, 8, name="neon", lamp=1.0, dense=0.8, halo=(0.58, "#2a7892"))
    globe(0.004, (nx, ny + 0.02, nz), neon, 6, name="neon", lamp=1.0, halo=(1.6, "#1f6486"))
    for a in (-0.2, 0.2):
        block((0.024, 0.024, 0.3), (nx + a, ny + 0.03, nz - 0.2), plain("#262b36", 0.5), 0.005)
    block((0.62, 0.018, 0.024), (nx, ny + 0.03, nz - 0.17), plain("#262b36", 0.5), 0.005)
    # The bench
    bx, by, bz = 0.02, -0.34, 0.62
    boards(bx - 0.93, bx + 0.93, by - 0.28, by + 0.28, bz, wood("#eab75c", "#b9782a"), 4, 0.065, dense=1.3)
    for sx in (-1, 1):
        for sy in (-1, 1):
            block((0.11, 0.11, 0.6), (bx + sx * 0.82, by + sy * 0.18, 0.3), wood("#dfa648", "#a86c24", "z"), 0.014)
        block((0.07, 0.36, 0.08), (bx + sx * 0.82, by, 0.5), wood("#dfa648", "#a86c24", "y"), 0.012)
    block((1.6, 0.05, 0.09), (bx, by - 0.18, 0.53), wood("#dfa648", "#a86c24"), 0.012)
    # On it: laptop, mug of pencils, a plan, small parts
    top = bz + 0.033
    keep = Yard.place.copy()
    Yard.place = keep @ M.Translation((0.17, by - 0.01, top)) @ M.Rotation(math.pi + 0.42, 4, "Z")
    alu = plain("#aeb7c6", 0.75, 0.3)
    block((0.42, 0.29, 0.018), (0, 0, 0.011), alu, 0.007, segments=2, dense=1.4)
    block((0.35, 0.12, 0.004), (0, 0.045, 0.021), plain("#2a2f3b", 0.4), 0.002, dense=1.4)
    block((0.12, 0.075, 0.003), (0, -0.075, 0.0205), plain("#97a1b3", 0.6), 0.001)
    Yard.place = Yard.place @ M.Translation((0, 0.142, 0.018)) @ M.Rotation(-0.32, 4, "X")
    block((0.42, 0.014, 0.27), (0, 0.004, 0.135), alu, 0.006, segments=2, dense=1.4)
    block((0.39, 0.003, 0.235), (0, -0.004, 0.137), glow("#9fd4ff", 1.6), 0.0, name="screen", dense=1.0, lamp=1.0)
    plate(disc(0.03, 16), 0.003, (0, 0.0125, 0.145), glow("#f4fbff", 1.8), 0.0, lamp=1.0)
    Yard.place = keep
    turned([(0, 0), (0.056, 0), (0.06, 0.008), (0.06, 0.12), (0.055, 0.125), (0.05, 0.12), (0.05, 0.02), (0, 0.02)], (0.6, by + 0.02, top), plain("#2f6fd6", 0.7), 20, dense=1.3)
    pipe([(0.655, by + 0.02, top + 0.1), (0.7, by + 0.02, top + 0.095), (0.705, by + 0.02, top + 0.05), (0.658, by + 0.02, top + 0.03)], 0.01, plain("#2f6fd6", 0.7), 6, smooth=2)
    for i, c in enumerate(("#d9822b", "#efe6d2", "#3a4660", "#e0b03c")):
        a = i * 1.7
        pipe([(0.6 + 0.02 * math.cos(a), by + 0.02 + 0.02 * math.sin(a), top + 0.03), (0.6 + 0.055 * math.cos(a), by + 0.02 + 0.055 * math.sin(a), top + 0.21)], [0.0085, 0.0085, 0.0085, 0.002], plain(c, 0.4), 6)
    block((0.34, 0.24, 0.004), (-0.6, by - 0.04, top + 0.003), plain("#4d86d8", 0.1, 0.0), 0.001, turn=(0, 0, 0.2), dense=1.4)
    for i in range(4):
        block((0.3 - 0.05 * i, 0.004, 0.002), (-0.6 + 0.01 * i, by - 0.1 + 0.035 * i, top + 0.006), plain("#dbe8ff", 0.1, 0.0), 0.0, turn=(0, 0, 0.2), dense=1.4)
    turned(rounded(0.032, 0.013, 0.004), (-0.36, by - 0.17, top + 0.013), steel, 12)
    turned(rounded(0.022, 0.012, 0.004), (0.78, by - 0.12, top + 0.012), red, 6)
    block((0.05, 0.05, 0.07), (0.8, by + 0.1, top + 0.036), red, 0.008)
    # Under it
    toolbox((-0.38, by - 0.02, 0.0), (0.46, 0.27, 0.3), "#ef7a22", "#2c3142", 0.1)
    carton((0.3, by - 0.02, 0.0), (0.42, 0.3, 0.32), -0.08)
    # Big leaves in a white pot, a stool with a plant, a hanging vine
    pot((-1.12, -0.5, 0.0), 0.17, 0.32, plain("#f4f1ea", 0.4, 0.0))
    big = leafy("#3aa24a", "#a5dd6c")
    for i, (a, ln, up) in enumerate(((2.5, 0.72, 2.6), (0.7, 0.66, 2.2), (3.9, 0.58, 1.6), (5.6, 0.56, 1.7), (1.6, 0.76, 4.0), (3.1, 0.5, 1.0), (0.0, 0.46, 1.0), (4.8, 0.42, 1.0))):
        leaf((-1.12 + 0.05 * math.cos(a), -0.5 + 0.05 * math.sin(a), 0.29), (math.cos(a), math.sin(a), up), ln, 0.105, 0.75, big, 9, 0.22, 0.09, sway=0.8)
    sx, sy = 1.12, -0.5
    turned(rounded(0.18, 0.025, 0.012), (sx, sy, 0.43), wood("#b8753a", "#7c4620"), 20, dense=1.2)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        pipe([(sx + 0.1 * math.cos(a), sy + 0.1 * math.sin(a), 0.42), (sx + 0.17 * math.cos(a), sy + 0.17 * math.sin(a), 0.0)], 0.022, wood("#b8753a", "#7c4620", "z"), 8)
    pipe([(sx + 0.14 * math.cos(a), sy + 0.14 * math.sin(a), 0.18) for a in (math.pi / 4 + k * math.pi / 2 for k in range(4))], 0.012, wood("#b8753a", "#7c4620"), 6, closed=True)
    pot((sx, sy, 0.455), 0.095, 0.15, plain("#c2703c", 0.2))
    plant((sx, sy, 0.59), 16, 0.26, 0.036, leafy("#2f9148", "#93d46e"), 1.2, 0.9)
    vx, vy, vz = 0.98, front - 0.21, 1.62
    pot((vx, vy, vz - 0.06), 0.085, 0.12, plain("#8a5a34", 0.2))
    for i in range(3):
        a = 2 * math.pi * i / 3
        pipe([(vx + 0.085 * math.cos(a), vy + 0.085 * math.sin(a), vz + 0.05), (vx, vy, vz + 0.33)], 0.004, plain("#5b4632", 0.1), 4)
    vine = leafy("#3f9c3f", "#a7dc66")
    for i in range(11):
        # All round but for the side of the post
        a = math.pi / 2 + 0.75 + (2 * math.pi - 1.5) * i / 10 + chance.uniform(-0.15, 0.15)
        ln = chance.uniform(0.22, 0.62)
        for k in range(int(ln / 0.055)):
            t = k * 0.055
            r = 0.085 + 0.05 * min(1.0, t / 0.12)
            b = a + 0.5 * math.sin(k * 2.1)
            leaf((vx + r * math.cos(a), vy + r * math.sin(a), vz + 0.05 - t), (math.cos(b), math.sin(b), -0.25), 0.085, 0.031, 0.8, vine, 2, 0.2, sway=1.4)


# --- 3. The whiteboard class ----------------------------------------------------------
def school():
    from mathutils import Matrix as M
    grey, light = plain("#7f8a9d", 0.7, 0.4), plain("#b8c1d0", 0.7, 0.3)
    bx, by, w, h, z0 = 0.33, 0.16, 1.5, 1.0, 0.74
    lean = 0.05
    keep = Yard.place.copy()
    Yard.place = keep @ M.Translation((bx, by, 0)) @ M.Rotation(-0.1, 4, "Z")
    zc = z0 + h / 2
    board = plain("#f7f8f6", 0.65, 0.0, 0.015)
    block((w, 0.03, h), (0, 0.01, zc), board, 0.004, turn=(-lean, 0, 0), name="board", dense=1.0)
    for size, where in (((w + 0.084, 0.06, 0.05), (0, 0.01 + lean * h / 2, z0 + h + 0.015)), ((w + 0.084, 0.06, 0.05), (0, 0.01 - lean * h / 2, z0 - 0.015)),
                        ((0.05, 0.054, h + 0.05), (-w / 2 - 0.02, 0.01, zc)), ((0.05, 0.054, h + 0.05), (w / 2 + 0.02, 0.01, zc))):
        block(size, where, grey, 0.012, turn=(-lean, 0, 0), segments=2)
    block((w * 0.94, 0.09, 0.02), (0, -0.07, z0 - 0.03), light, 0.006)
    for i, c in enumerate(("#2563eb", "#e4572e", "#23272f")):
        turned(rounded(0.012, 0.055, 0.004), (-0.5 + 0.13 * i, -0.08, z0 - 0.008), plain(c, 0.5), 8, (0, math.pi / 2, 0.1 * i))
    block((0.11, 0.05, 0.03), (0.42, -0.08, z0 - 0.004), plain("#2b3a5c", 0.2), 0.008)
    # Legs on castors, a low shelf
    for sx in (-1, 1):
        block((0.05, 0.05, z0 - 0.06), (sx * (w / 2 - 0.04), 0.03, z0 / 2 + 0.02), grey, 0.01)
        block((0.058, 0.5, 0.045), (sx * (w / 2 - 0.04), 0.03, 0.1), grey, 0.01)
        for sy in (-1, 1):
            turned(rounded(0.042, 0.018, 0.008), (sx * (w / 2 - 0.04), 0.03 + sy * 0.22, 0.042), plain("#1d212b", 0.4), 14, (0, math.pi / 2, 0))
    block((w - 0.08, 0.4, 0.025), (0, 0.03, 0.135), grey, 0.006)
    # Ideas: magnets joined by lines
    def spot(x, z):
        return (x, -0.012 + (z - zc) * lean, z)

    dots = (("a", -0.42, 1.44, 0.1, "#2563eb"), ("b", -0.02, 1.56, 0.078, "#ef6a24"), ("c", 0.27, 1.36, 0.102, "#f2b32c"),
            ("d", -0.16, 1.12, 0.108, "#35a853"), ("e", 0.3, 1.0, 0.076, "#f2b32c"))
    place = {k: (x, z) for k, x, z, _, _ in dots}
    pen = plain("#7d8798", 0.2, 0.0)
    for a, b in (("a", "b"), ("b", "c"), ("a", "d"), ("d", "c"), ("d", "e"), ("c", "e")):
        pipe([spot(*place[a]), spot(*place[b])], 0.0065, pen, 5)
    for i, (k, x, z, r, c) in enumerate(dots):
        p = spot(x, z)
        turned(rounded(r, 0.022, 0.016, 3), (p[0], p[1] - 0.012, p[2]), plain(c, 0.75, 0.2), 26, (math.pi / 2, 0, 0), name="idea", dense=1.3, idea=i + 1)
    for x, z, c, t in ((-0.4, 0.89, "#f472a8", 0.06), (-0.2, 0.87, "#9bd46a", -0.05), (0.02, 0.89, "#ffd75e", 0.03)):
        p = spot(x, z)
        block((0.13, 0.008, 0.13), (p[0], p[1] - 0.008, p[2]), plain(c, 0.1, 0.0), 0.002, turn=(-lean - 0.06, t, 0), dense=1.3)
    p = spot(0.6, 1.5)
    block((0.19, 0.012, 0.29), p, plain("#f3dc9b", 0.1, 0.0), 0.004, turn=(-lean, -0.03, 0), dense=1.3)
    block((0.07, 0.03, 0.045), (p[0], p[1] - 0.012, p[2] + 0.15), plain("#3563b5", 0.6), 0.008)
    for i in range(4):
        block((0.12 - 0.02 * (i == 3), 0.003, 0.009), (p[0] - 0.01, p[1] - 0.009, p[2] + 0.07 - 0.045 * i), plain("#a2803f", 0.1, 0.0), 0.0, turn=(-lean, 0, 0), dense=1.3)
    toolbox((0.4, 0.0, 0.15), (0.5, 0.27, 0.3), "#1f7a5a", "#123c30", 0.05)
    carton((-0.25, 0.02, 0.15), (0.32, 0.26, 0.24), 0.1, "#d9a75e")
    Yard.place = keep
    # The crate to stand on
    pine = wood("#e0a866", "#a86d34")
    cx, cy = -0.76, -0.26
    keep = Yard.place.copy()
    Yard.place = keep @ M.Translation((cx, cy, 0)) @ M.Rotation(0.14, 4, "Z")
    for i in range(3):
        z = 0.063 + 0.122 * i
        block((0.56, 0.024, 0.112), (0, -0.22, z), pine, 0.007, dense=1.2)
        block((0.56, 0.024, 0.112), (0, 0.22, z), pine, 0.007)
        for sx in (-1, 1):
            block((0.024, 0.42, 0.112), (sx * 0.268, 0, z), wood("#e0a866", "#a86d34", "y"), 0.007)
    for sx in (-1, 1):
        for sy in (-1, 1):
            block((0.05, 0.05, 0.37), (sx * 0.262, sy * 0.216, 0.185), wood("#d0945a", "#965c2a", "z"), 0.008)
    boards(-0.285, 0.285, -0.235, 0.235, 0.378, pine, 4, 0.024, dense=1.2)
    Yard.place = keep
    # Planters
    for x, y, s in ((-1.08, 0.12, 1.0), (1.2, -0.12, 0.9)):
        block((0.3 * s, 0.26 * s, 0.26 * s), (x, y, 0.13 * s), paint("#e58a3a", 0.6, "x"), 0.014)
        block((0.33 * s, 0.29 * s, 0.03), (x, y, 0.26 * s), paint("#f09a48", 0.6, "x"), 0.01)
        plant((x, y, 0.25 * s), 18, 0.34 * s, 0.046, leafy("#34a04c", "#9fdc72"), 1.1, 1.2, spread=0.07)


# --- 4. The map cabin -----------------------------------------------------------------
def cabin():
    cream, blue, trim = plain("#f3e6cb", 0.12, 0.2, 0.05), paint("#3a78dc", 0.55, "x"), paint("#2f66c4", 0.5, "z")
    # The two-storey back
    x0, x1, y0, y1, top = -0.62, 1.02, 0.5, 1.35, 2.32
    block((x1 - x0, y1 - y0, top), ((x0 + x1) / 2, (y0 + y1) / 2, top / 2), cream, 0.018, dense=0.85)
    block((x1 - x0 + 0.2, y1 - y0 + 0.2, 0.1), ((x0 + x1) / 2, (y0 + y1) / 2, top + 0.03), blue, 0.02, segments=2, dense=0.75)
    block((x1 - x0 + 0.1, y1 - y0 + 0.1, 0.05), ((x0 + x1) / 2, (y0 + y1) / 2, top - 0.04), paint("#5a97ee", 0.5, "x"), 0.012, dense=0.75)

    def window(x, z, w, h, y=y0):
        block((w + 0.09, 0.05, h + 0.09), (x, y - 0.012, z), trim, 0.012)
        block((w, 0.012, h), (x, y - 0.034, z), glow("#ffcf7a", 1.5), 0.0, name="window", lamp=1.0, dense=0.7)
        block((0.026, 0.024, h), (x, y - 0.042, z), trim, 0.005)
        block((w, 0.017, 0.026), (x, y - 0.042, z), trim, 0.005)
        block((w + 0.16, 0.1, 0.035), (x, y - 0.04, z - h / 2 - 0.055), blue, 0.01)

    window(-0.25, 2.0, 0.26, 0.26)
    window(0.42, 2.0, 0.26, 0.26)
    # The porch: floor, posts, roof of blue tiles
    f = -0.12
    boards(x0 - 0.1, x1 + 0.12, f - 0.04, y0, 0.045, wood("#a07c55", "#684a2f"), 5)
    for x in (x0 - 0.02, x1 + 0.04):
        block((0.085, 0.085, 1.5), (x, f, 0.75), trim, 0.012)
        block((0.13, 0.13, 0.06), (x, f, 0.09), blue, 0.012)
        for k in (-1, 1):
            if x0 - 0.05 < x + k * 0.12 < x1 + 0.08:
                block((0.05, 0.05, 0.27), (x + k * 0.085, f, 1.4), trim, 0.01, turn=(0, k * 0.8, 0))
    block((x1 - x0 + 0.2, 0.08, 0.1), ((x0 + x1) / 2, f, 1.53), blue, 0.012)
    rise, run = 0.34, y0 - f + 0.2
    slope = math.atan2(rise, run)
    n = 15
    for i in range(n):
        w = (x1 - x0 + 0.34) / n
        x = x0 - 0.17 + w * (i + 0.5)
        for j in range(4):
            t = (j + 0.5) / 4
            block((w - 0.006, run / 4 * 1.22, 0.03), (x, f - 0.18 + run * t, 1.56 + rise * t + 0.02), paint(("#3f80e6", "#3674d8", "#4a8cf0")[(i * 7 + j * 3) % 3], 0.6, "y"),
                  0.012, turn=(slope + 0.09, 0, 0), name="tile")
    # … on boards that keep the light in
    block((x1 - x0 + 0.3, run / math.cos(slope) - 0.04, 0.02), ((x0 + x1) / 2, f - 0.17 + run / 2, 1.535 + rise / 2), plain("#1f3a78", 0.1), 0.004, turn=(slope, 0, 0), name="lining", dense=0.5)
    # Inside: door, shelves of map rolls and boxes
    door = wood("#b9824a", "#7d5228", "z")
    block((0.42, 0.04, 1.08), (-0.3, y0 - 0.02, 0.6), door, 0.012)
    block((0.5, 0.06, 0.06), (-0.3, y0 - 0.02, 1.17), trim, 0.01)
    for sx in (-1, 1):
        block((0.05, 0.05, 1.14), (-0.3 + sx * 0.235, y0 - 0.02, 0.6), trim, 0.01)
    for z in (0.34, 0.84):
        block((0.28, 0.02, 0.36), (-0.3, y0 - 0.045, z), wood("#a8733e", "#6d4520", "z"), 0.012)
    globe(0.024, (-0.15, y0 - 0.07, 0.6), plain("#e5b548", 0.9), 10)
    oak = wood("#c9955a", "#8a5a2c")
    for z in (0.32, 0.66, 1.0):
        block((0.72, 0.24, 0.028), (0.55, y0 - 0.13, z), oak, 0.007)
    for x in (0.18, 0.92):
        block((0.03, 0.24, 1.0), (x, y0 - 0.13, 0.55), oak, 0.007)
    for i in range(4):
        turned(rounded(0.034, 0.1, 0.006), (0.29 + 0.072 * i, y0 - 0.15, 0.71 + 0.0 * i), plain(("#f3ead2", "#e8d3a2", "#f3ead2", "#cfe0f5")[i], 0.15), 12, (math.pi / 2, 0, 0))
        plate(disc(0.012, 8), 0.002, (0.29 + 0.072 * i, y0 - 0.251, 0.71), plain("#4a3a28", 0.0, 0.0))
    for i in range(3):
        turned(rounded(0.034, 0.1, 0.006), (0.326 + 0.072 * i, y0 - 0.15, 0.772), plain(("#dfeaf7", "#f3ead2", "#efc98f")[i], 0.15), 12, (math.pi / 2, 0, 0))
    toolbox((0.74, y0 - 0.14, 0.675), (0.24, 0.16, 0.13), "#2f6bc4", "#17325e")
    for i, c in enumerate(("#d8683a", "#2f7d5b", "#e2b23f", "#3a6fc4", "#a3472f")):
        block((0.045, 0.15, 0.2 + 0.02 * (i % 2)), (0.3 + 0.052 * i, y0 - 0.13, 1.115), plain(c, 0.25), 0.006)
    carton((0.74, y0 - 0.14, 1.015), (0.22, 0.17, 0.15))
    carton((0.36, y0 - 0.14, 0.335), (0.26, 0.19, 0.2))
    carton((0.7, y0 - 0.14, 0.335), (0.28, 0.19, 0.16), 0.0, "#b88752")
    shade = plain("#e8e4d8", 0.5, 0.0)
    pendant(-0.02, 0.16, 1.62, 1.36, shade, 0.12)
    pendant(0.62, 0.12, 1.62, 1.36, shade, 0.12)
    # A map pin on the roof
    px, py, pz = 0.2, 0.82, top + 0.12
    drop = [(0.0, 0.0), (0.02, 0.03), (0.06, 0.13), (0.15, 0.28), (0.196, 0.38), (0.205, 0.45), (0.19, 0.53), (0.145, 0.6), (0.08, 0.64), (0.0, 0.652)]
    turned([(max(p.x, 0.0), p.y) for p in curve([(r, h, 0) for r, h in drop], 2)],
           (px, py, pz), plain("#ff5a36", 0.9, 0.0, 0.03), 28, name="pin", dense=1.1, machine="pin", free=True)
    turned(rounded(0.082, 0.02, 0.01, 3), (px, py - 0.196, pz + 0.45), plain("#fff7ee", 0.8, 0.0), 32, (math.pi / 2, 0, 0), machine="pin", free=True)
    turned(rounded(0.16, 0.014, 0.006), (px, py, pz - 0.02), plain("#24304a", 0.5), 24)
    # The globe on its stand
    gx, gy, gz = 0.93, -0.55, 0.62
    brass = plain("#d9a23c", 0.9, 0.3)
    turned([(0, 0), (0.15, 0), (0.155, 0.02), (0.05, 0.05), (0.024, 0.08), (0.022, 0.3), (0.034, 0.32), (0.022, 0.34), (0.02, 0.4), (0, 0.4)], (gx, gy, 0.0), wood("#9a5f30", "#5f3517", "z"), 20)
    globe(0.2, (gx, gy, gz), earth(), 28, name="earth", dense=1.6, machine="earth", free=True)
    pipe([(gx + 0.225 * math.sin(a), gy, gz + 0.225 * math.cos(a)) for a in [0.4 + i * (math.pi) / 12 for i in range(13)]], 0.011, brass, 6)
    # Planter and palm
    block((0.32, 0.3, 0.28), (1.3, -0.12, 0.14), paint("#e58a3a", 0.6, "x"), 0.014)
    block((0.35, 0.33, 0.03), (1.3, -0.12, 0.28), paint("#f09a48", 0.6, "x"), 0.01)
    plant((1.3, -0.12, 0.28), 17, 0.52, 0.055, leafy("#2f9a4a", "#a4dd70"), 1.1, 1.8, spread=0.05)


# --- The street: slab, kerb, lamps, string lights, small houses -------------------------
FRONT, BACK, HALF = -1.62, 1.62, 5.3


def street():
    from mathutils import Vector

    at(0, 0, 0, 0, shop=-1)

    def round_box(hx, y0, y1, r, k=10):
        cx, cy, hy = 0.0, (y0 + y1) / 2, (y1 - y0) / 2
        out = []
        for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for j in range(k + 1):
                a = math.pi / 2 * (i + j / k)
                out.append((cx + sx * (hx - r) + r * math.cos(a), cy + sy * (hy - r) + r * math.sin(a)))
        return out

    lay = (math.pi / 2, 0, 0)

    def slab(outline, z0, z1, mat, bevel, **facts):
        # `plate` stands its outline up; lay it down again
        plate([(x, y) for x, y in outline], z1 - z0, (0, 0, (z0 + z1) / 2), mat, bevel, lay, **facts)

    def edging(inset, z, r, mat, sides, k=10, **facts):
        """A bar all the way round: a corner, a side, a corner…"""
        path = [Vector((x, y, z)) for x, y in round_box(HALF - inset, FRONT + inset, BACK - inset, 0.42 - inset, k)]
        corners = [path[i : i + k + 1] for i in range(0, len(path), k + 1)]
        # Each corner ends with a little straight piece, so that it meets the side squarely
        out = [(b[0] - a[-1]).normalized() * 0.004 for a, b in zip(corners, corners[1:] + corners[:1])]
        for i, corner in enumerate(corners):
            pipe([corner[0] - out[i - 1], *corner, corner[-1] + out[i]], r, mat, sides, caps=False, level=True, joined=True, **facts)
            pipe([corner[-1] + out[i], corners[(i + 1) % 4][0] - out[i]], r, mat, sides, caps=False, level=True, joined=True, **facts)

    slab(round_box(HALF, FRONT, BACK, 0.42), -0.3, -0.06, plain("#1d2a55", 0.5, 0.2), 0.03, dense=0.6)
    # The road ends under the paving; what the joints there show needs no detail
    asphalt = plain("#48567a", 0.12, 0.0, 0.12)
    sheet(round_box(HALF - 0.02, FRONT + 0.02, BACK - 0.02, 0.4), (0, 0, -0.045), asphalt,
          ((-HALF + 0.12, HALF - 0.12, -1.0, BACK - 0.4), (-HALF + 0.45, HALF - 0.45, BACK - 0.4, BACK)), name="road")
    sheet([(-HALF + 0.1, -1.02), (HALF - 0.1, -1.02), (HALF - 0.1, BACK - 0.38), (-HALF + 0.1, BACK - 0.38)], (0, 0, -0.047), asphalt, name="bed", dense=0.12)
    # A rounded lip round the road, and the light that runs along the side
    edging(0.016, -0.056, 0.017, plain("#5b6c9e", 0.5, 0.2), 8, name="lip", dense=1.2)
    edging(-0.004, -0.17, 0.014, glow("#58b8ff", 3.2), 6, name="led", lamp=1.0)
    # Paving slabs in rows, with a kerb
    stone = [plain(c, 0.12, 0.35, 0.1) for c in ("#8fa0c4", "#8697bd", "#98a8ca", "#7f91b8")]
    y, row = -0.98, 0
    while y < BACK - 0.1:
        d = 0.31
        x = -HALF + 0.1 - (0.22 if row % 2 else 0.0)
        while x < HALF - 0.08:
            w = 0.45
            a, b = max(x, -HALF + 0.08), min(x + w, HALF - 0.08)
            corner = y + d > BACK - 0.35 and (a < -HALF + 0.4 or b > HALF - 0.4)
            if b - a > 0.08 and not corner:
                block((b - a - 0.012, d - 0.012, 0.06), ((a + b) / 2, y + d / 2, -0.03 + chance.uniform(-0.002, 0.002)), chance.choice(stone), 0.009, name="paving", dense=0.55)
            x += w
        y += d
        row += 1
    n = 13
    for i in range(n):
        w = (2 * HALF - 0.16) / n
        block((w - 0.012, 0.12, 0.085), (-HALF + 0.08 + w * (i + 0.5), -1.045, -0.033), plain("#c3cde4", 0.15, 0.4), 0.014, name="kerb", dense=0.7)
    for i in range(9):
        sheet([(-0.31, -0.025), (0.31, -0.025), (0.31, 0.025), (-0.31, 0.025)], (-4.6 + 1.15 * i, -1.36, -0.042), marking("#ffcc4d"), name="line", dense=0.8)
    for x in (-2.5, 1.9):
        block((0.3, 0.16, 0.012), (x, -1.18, -0.04), plain("#39435f", 0.4), 0.004)
        for i in range(6):
            block((0.02, 0.11, 0.004), (x - 0.11 + 0.044 * i, -1.18, -0.032), plain("#10141f", 0.1, 0.0), 0.0)

    # Little houses behind
    cream, trim = plain("#f0e3c8", 0.12, 0.2, 0.05), paint("#3f7fe0", 0.5, "x")

    def house(x, y, w, d, h, turn=0.0, door=None, windows=()):
        at(x, y, 0, turn)
        block((w, d, h), (0, 0, h / 2), cream, 0.016, dense=0.8)
        block((w + 0.1, d + 0.16, 0.08), (0, 0, h + 0.02), trim, 0.018, segments=2, dense=0.75)
        if door is not None:
            wide = min(0.4, w - 0.06)
            block((wide, 0.04, 0.95), (door, -d / 2 - 0.004, 0.475), paint("#2f66c4", 0.4), 0.012)
            block((wide - 0.1, 0.02, 0.34), (door, -d / 2 - 0.022, 0.68), glow("#ffcf7a", 1.3), 0.004, lamp=1.0, dense=0.6)
            block((0.025, 0.03, 0.34), (door, -d / 2 - 0.03, 0.68), paint("#2f66c4", 0.4), 0.004)
            globe(0.02, (door + wide / 2 - 0.06, -d / 2 - 0.04, 0.44), plain("#e5b548", 0.9), 8)
        for wx, wz in windows:
            block((0.32, 0.04, 0.32), (wx, -d / 2 - 0.004, wz), trim, 0.01)
            block((0.24, 0.02, 0.24), (wx, -d / 2 - 0.02, wz), glow("#ffcf7a", 1.3), 0.0, lamp=1.0, dense=0.6)
            block((0.022, 0.03, 0.24), (wx, -d / 2 - 0.028, wz), trim, 0.004)
            block((0.24, 0.022, 0.022), (wx, -d / 2 - 0.028, wz), trim, 0.004)

    # The first stands just between the walls of two shops
    house(-2.615, 1.12, 0.39, 0.8, 1.52, 0.09, 0.0, ())
    house(0.21, 1.16, 0.78, 0.78, 1.62, 0.0, -0.16, ((0.19, 1.02),))
    house(2.42, 1.2, 0.86, 0.7, 1.74, -0.05, None, ((-0.12, 1.2),))

    # A street lamp by the kerb
    at(2.52, -0.86, 0)
    iron = plain("#26304a", 0.6, 0.35)
    turned([(0, 0), (0.1, 0), (0.1, 0.05), (0.06, 0.08), (0.048, 0.26), (0.034, 0.3), (0.028, 0.34), (0.026, 1.72), (0.04, 1.75), (0.026, 1.78), (0.022, 1.98), (0, 1.98)], (0, 0, 0), iron, 14)
    pipe([(0, 0, 1.95), (-0.04, 0, 2.12), (-0.18, 0, 2.18), (-0.3, 0, 2.1)], 0.017, iron, 8, smooth=4)
    turned([(0.02, 0.1), (0.035, 0.08), (0.05, 0.05), (0.14, 0.0), (0.145, -0.015), (0.13, -0.005), (0.04, 0.035), (0, 0.04)], (-0.3, 0, 2.0), iron, 20)
    globe(0.062, (-0.3, 0, 1.975), glow(WARM, 9.0), 14, name="bulb", lamp=1.0, halo=(0.62, WARM), light=(26, 0.07))

    # String lights from roof to roof, by way of the lamp
    at(0, 0, 0)
    wire = plain("#1b2136", 0.3)
    spans = (((-2.62, -0.03, 1.92), (-2.1, -0.17, 2.17), 0.08), ((-0.12, -0.12, 1.98), (2.34, -0.86, 2.195), 0.24), ((2.49, -0.86, 2.09), (4.707, 0.374, 2.06), 0.22))
    colours = ("#ffc266", "#ff8f6b", "#7fd0ff", "#ffd98a", "#8ff0c0")
    for a, b, sag in spans:
        n = max(3, round((b[0] - a[0]) / 0.33))
        path = []
        for i in range(n * 2 + 1):
            t = i / (n * 2)
            path.append(tuple(a[k] + (b[k] - a[k]) * t - (4 * sag * t * (1 - t) if k == 2 else 0) for k in range(3)))
        pipe(path, 0.0055, wire, 4, dense=0.5)
        for i in range(1, n * 2, 2):
            x, y, z = path[i]
            c = colours[(i // 2) % len(colours)]
            globe(0.026, (x, y, z - 0.034), glow(c, 6.0), 12, 1.2, name="bulb", lamp=1.0, halo=(0.17, c), dense=0.6)
            turned([(0, 0.02), (0.012, 0.02), (0.012, -0.012), (0, -0.012)], (x, y, z - 0.004), wire, 6, dense=0.5)


def _idea():
    """Where the cockatoo points: the first magnet on the board."""
    from mathutils import Matrix as M, Vector

    x, turn = SHOPS[2]
    m = M.Translation((x, 0, 0)) @ M.Rotation(turn, 4, "Z") @ M.Translation((0.33, 0.16, 0)) @ M.Rotation(-0.1, 4, "Z")
    return tuple(m @ Vector((-0.42, -0.045, 1.44)))


IDEA = _idea()


def _spot(shop, x, y, z):
    from mathutils import Matrix as M, Vector

    at_, turn = SHOPS[shop]
    return tuple(M.Translation((at_, 0, 0)) @ M.Rotation(turn, 4, "Z") @ Vector((x, y, z)))


# What the turning things turn about
MACHINES_AT = {"reel": _spot(0, -0.02, 0.42, 2.32), "pin": _spot(3, 0.2, 0.82, 2.44), "earth": _spot(3, 0.93, -0.55, 0.62)}


def build():
    street()
    for i, (shop, (x, turn)) in enumerate(zip((booth, workshop, school, cabin), SHOPS)):
        at(x, 0, 0, turn, shop=i)
        shop()
    untangle()
