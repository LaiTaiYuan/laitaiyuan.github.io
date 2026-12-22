"""Body parts the four animals share: eyes and lids, paws, trousers, shoes."""

import math

from clay import ball, bend, brick, clamp, egg, fast, mix, noise, rod, smax, smin, step, turn


# --- Eyes -------------------------------------------------------------------
# A socket is cut for the eyeball (a separate, glossy mesh) and two lids wrap
# around it. `open_up` and `open_low` are how far from the middle of the eye
# the lids stop; `arch` bends them; `slant` lifts the outer corner.
@fast
def lids(x, y, z, r, open_up, open_low, arch, slant, side, thick):
    """Eye-centred coordinates, looking along -y."""
    x = x * side
    z = z - slant * x
    d = abs(ball(x, y, z, r + 0.004)) - thick
    d = smax(d, y - r * 0.35, 0.02)
    upper = (open_up - arch * x * x) - z
    lower = z - (-open_low + arch * 0.8 * x * x)
    return min(smax(d, upper, 0.006), smax(d, lower, 0.006))


# --- Paws -------------------------------------------------------------------
@fast
def paw(x, y, z, side, curl, r):
    """A plump cartoon hand. The wrist is at the origin, fingers run along -y,
    the palm looks down (-z), the thumb is on the inner side."""
    x = x * side
    d = egg(x, y + 0.055 * r, z, 0.062 * r, 0.07 * r, 0.043 * r)
    for i in range(3):
        fx = (-0.038 + 0.038 * i) * r
        ln = (0.062 - 0.008 * abs(i - 1)) * r
        c = curl * 1.1
        ax, ay, az = fx, -0.105 * r, 0.004 * r
        bx, by, bz = fx * 1.12, ay - ln * math.cos(c), az - ln * math.sin(c)
        cx, cy, cz = fx * 1.14, by - ln * 0.7 * math.cos(c * 2.1), bz - ln * 0.7 * math.sin(c * 2.1)
        f = smin(rod(x, y, z, ax, ay, az, bx, by, bz, 0.026 * r, 0.025 * r),
                 rod(x, y, z, bx, by, bz, cx, cy, cz, 0.025 * r, 0.022 * r), 0.01 * r)
        d = smin(d, f, 0.016 * r)
    t = rod(x, y, z, -0.04 * r, -0.035 * r, -0.006 * r,
            -0.085 * r, -0.085 * r, (-0.012 - 0.03 * curl) * r, 0.026 * r, 0.022 * r)
    return smin(d, t, 0.022 * r)


# --- Clothes ----------------------------------------------------------------
@fast
def crease(x, y, z, size, seed):
    """Folds of soft cloth: ridges that wander, 0 to 1."""
    n = noise(x / size + seed, y / size, z / size)
    m = noise(x / size * 1.9, y / size * 1.9 + seed, z / size * 1.9)
    r = 1.0 - abs(n + 0.35 * m)
    return r * r * r


@fast
def trousers(x, y, z, hip, knee, foot, spread, wide, cuff):
    """Two legs from the hips down to rolled-up hems, z up, facing -y."""
    s = 1.0 if x > 0 else -1.0
    ax = abs(x)
    leg = smin(rod(ax, y, z, spread * 0.8, 0.0, hip, spread, -0.012, knee, wide * 1.1, wide * 0.98),
               rod(ax, y, z, spread, -0.012, knee, spread * 1.04, 0.0, foot, wide * 0.98, wide * 1.02), 0.03)
    # Cloth stacks up above the shoe and pulls at the knee
    low = step(foot + 0.2, foot + 0.02, z)
    wave = math.sin(z * 92.0 + 2.2 * noise(x * 9, y * 9, z * 5 + s) + 3.0 * math.atan2(y, ax - spread))
    leg -= 0.0055 * low * wave + 0.006 * crease(x, y, z * 0.55, 0.09, 3.0 * s) - 0.002
    leg = smax(leg, foot - z, 0.008)
    seat = egg(x, y - 0.012, z - hip - 0.01, spread * 0.8 + wide * 1.12, wide * 1.5, wide * 1.25)
    d = smin(leg, seat, 0.05)
    # The hem, turned up once
    q = math.sqrt((ax - spread * 1.04) ** 2 + y * y)
    hem = max(abs(q - wide * 1.06) - 0.011, abs(z - foot - cuff / 2) - cuff / 2)
    hem = smax(abs(q - wide * 1.08) - 0.014, abs(z - foot - cuff / 2) - cuff / 2, 0.012)
    return smin(d, hem, 0.004)


@fast
def pocket(x, y, z, cx, cy, cz, yaw, a, b, c):
    """A patch pocket with a flap, bulging a little."""
    px, py = turn(x - cx, y - cy, yaw)
    pz = z - cz
    d = brick(px, py, pz, a, b, c, 0.012)
    flap = brick(px, py + b * 0.55, pz - c * 0.72, a * 1.06, b * 0.7, c * 0.34, 0.008)
    return min(d, flap)


@fast
def shoe(x, y, z, r):
    """A sneaker: sole on z = 0, heel at the origin, toe towards -y."""
    body = egg(x, y + 0.075 * r, z - 0.05 * r, 0.075 * r, 0.14 * r, 0.075 * r)
    ankle = rod(x, y, z, 0, 0.012 * r, 0.05 * r, 0, 0.022 * r, 0.12 * r, 0.062 * r, 0.058 * r)
    toe = egg(x, y + 0.15 * r, z - 0.045 * r, 0.07 * r, 0.068 * r, 0.05 * r)
    d = smin(smin(body, ankle, 0.04 * r), toe, 0.03 * r)
    d = smax(d, 0.02 * r - z, 0.006 * r)
    return d


@fast
def sole(x, y, z, r):
    a = egg(x, y + 0.08 * r, z - 0.022 * r, 0.083 * r, 0.152 * r, 0.2 * r)
    return smax(a, abs(z - 0.02 * r) - 0.02 * r, 0.01 * r)


@fast
def laces(x, y, z, r):
    d = 9.0
    for i in range(3):
        t = i / 2.0
        yy, zz = mix(-0.085, -0.02, t) * r, mix(0.112, 0.127, t) * r
        d = min(d, rod(x, y, z, -0.036 * r, yy + 0.006 * r, zz - 0.012 * r, 0.0, yy, zz, 0.0085 * r, 0.009 * r))
        d = min(d, rod(x, y, z, 0.0, yy, zz, 0.036 * r, yy + 0.006 * r, zz - 0.012 * r, 0.009 * r, 0.0085 * r))
    return d


@fast
def sleeve(x, y, z, s, e, h, r, reach, seed):
    """Cloth from shoulder s over elbow e and `reach` of the way to wrist h,
    turned up at its end. r scales its girth."""
    wx, wy, wz = mix(e[0], h[0], reach), mix(e[1], h[1], reach), mix(e[2], h[2], reach)
    d = bend(x, y, z, s[0], s[1], s[2], e[0], e[1], e[2], wx, wy, wz, 0.082 * r, 0.074 * r, 0.066 * r, 0.05)
    d -= 0.013 * crease(x, y, z, 0.085, seed)
    tx, ty, tz = h[0] - e[0], h[1] - e[1], h[2] - e[2]
    n = math.sqrt(tx * tx + ty * ty + tz * tz)
    tx, ty, tz = tx / n, ty / n, tz / n
    t = (x - wx) * tx + (y - wy) * ty + (z - wz) * tz
    q = math.sqrt(max((x - wx) ** 2 + (y - wy) ** 2 + (z - wz) ** 2 - t * t, 0.0))
    cuff = smax(abs(q - 0.062 * r) - 0.016, abs(t) - 0.028, 0.014)
    return smin(smax(d, t - 0.02, 0.01), cuff, 0.008)


@fast
def along(x, y, z, a, b):
    """How far along the line from a to b a point lies, 0 at a and 1 at b."""
    dx, dy, dz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    return ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)


@fast
def reach_to(x, y, z, h, swing, tilt, roll):
    """Moves a point into the space of a hand at wrist h: turned about the
    upright (swing), raised or lowered (tilt) and rolled about the forearm."""
    px, py, pz = x - h[0], y - h[1], z - h[2]
    px, py = turn(px, py, swing)
    pz, py = turn(pz, py, tilt)
    px, pz = turn(px, pz, roll)
    return px, py, pz


@fast
def plume(x, y, z, path, radii, n, k):
    """A bushy tail along a path of n points."""
    d = 9.0
    for i in range(n - 1):
        a, b = path[i], path[i + 1]
        d = smin(d, rod(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], radii[i], radii[i + 1]), k)
    return d


@fast
def plume_at(x, y, z, path, n):
    """Where on the path (0 to n - 1) a point is nearest to."""
    best, at = 9.0, 0.0
    for i in range(n - 1):
        a, b = path[i], path[i + 1]
        t = clamp(along(x, y, z, a, b))
        d = ball(x - mix(a[0], b[0], t), y - mix(a[1], b[1], t), z - mix(a[2], b[2], t), 0.0)
        if d < best:
            best, at = d, i + t
    return at


@fast
def weave(x, y, z):
    """The uneven brightness of woven cloth, about 1."""
    return 1.0 + 0.05 * noise(x * 160, y * 160, z * 160) + 0.04 * noise(x * 13, y * 13, z * 13)


# --- Ears -------------------------------------------------------------------
@fast
def leaf_ear(x, y, z, wide, tall, cup, thick, tip):
    """A cupped leaf standing on the origin; returns it and its hollow."""
    big = (wide * wide + tall * tall) / (2.0 * wide)
    side = math.sqrt((abs(x) + big - wide) ** 2 + max(z, 0.0) ** 2 + 5.0 * min(z, 0.0) ** 2) - big
    flat = smax(side, z - tall * 0.93, tip)
    bow = y + cup * x * x / (wide * wide) - 0.35 * cup * (z / tall)
    d = smax(flat, abs(bow) - thick, thick * 1.3)
    hollow = smax(flat + thick * 1.3, bow + thick * 0.4, thick)
    return d, hollow
