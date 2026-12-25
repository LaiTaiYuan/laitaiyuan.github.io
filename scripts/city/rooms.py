"""Writes src/city/rooms.webp, what one sees through the windows of LAI CITY.

    pip install -r scripts/city/requirements.txt
    python scripts/city/rooms.py [paths=28] [name...]   # five minutes for all of them

Twenty-eight rooms, built out of boxes, tubes and balls: shops with their goods,
kitchens, a classroom, a film set. Light is followed through each of them from lamp to lamp,
as in a film, and looked at from the pavement. src/city/facades.ts puts these
pictures behind the windows so that they turn with whoever walks past.
Everything in them is made up; no brand, picture or text belongs to anybody.
"""

import os
import sys

import numpy as np
from numba import njit, prange
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "src", "city", "rooms.webp")
WIDE, HIGH = 512, 320  # of one room in the picture; four rooms side by side
TWICE = 2  # painted so many times as large first
EYE = 0.9  # how far before the window the painter stands, in widths of it

FLAT, TILE, WOOD, GOODS, LINES, PICTURE, MIRROR = range(7)


def hexed(color):
    c = np.array([int(color[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


class Prints:
    """Whatever is written or drawn in the rooms, on one sheet."""

    def __init__(self):
        self.sheet = Image.new("RGB", (2048, 2048), "#888")
        self.x = self.y = self.row = 0

    def font(self, size):
        for name in ("NotoSansTC-Black.otf", "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"):
            try:
                return ImageFont.truetype(name, size)
            except OSError:
                pass
        return ImageFont.load_default(size)

    def add(self, picture):
        w, h = picture.size
        if self.x + w > 2048:
            self.x, self.y, self.row = 0, self.y + self.row, 0
        self.sheet.paste(picture, (self.x, self.y))
        box = [self.x, self.y, w, h]
        self.x, self.row = self.x + w, max(self.row, h)
        return box

    def text(self, lines, size, ink, back, edge=None, upright=False, pad=0.3):
        font = self.font(size)
        gap = int(size * 1.25)
        p = int(size * pad)
        if upright:
            wide, high = gap * len(lines) + p, gap * max(map(len, lines)) + p
        else:
            wide = int(max(font.getlength(line) for line in lines)) + p * 2
            high = gap * len(lines) + p
        picture = Image.new("RGB", (wide, high), back)
        d = ImageDraw.Draw(picture)
        for k, line in enumerate(lines):
            if upright:
                for i, letter in enumerate(line):
                    d.text((p // 2 + gap * k + gap / 2, p // 2 + gap * i + gap / 2), letter, ink, font, "mm")
            else:
                d.text((p, p // 2 + gap * k + gap / 2), line, ink, font, "lm")
        if edge:
            d.rectangle([2, 2, wide - 3, high - 3], outline=edge, width=max(2, size // 12))
        return self.add(picture)

    def poster(self, seed, wide=96, high=136):
        """Shapes and colours, as on the wall of any shop."""
        r = np.random.default_rng(seed)
        hues = ["#e8402c", "#f6c61e", "#1b5be0", "#0f7a4a", "#f4f2ea", "#23262b", "#ff8a2a", "#2cc4d0"]
        picture = Image.new("RGB", (wide, high), hues[r.integers(8)])
        d = ImageDraw.Draw(picture)
        for _ in range(5):
            x, y = r.integers(0, wide), r.integers(0, high)
            s = r.integers(12, 60)
            hue = hues[r.integers(8)]
            if r.random() < 0.5:
                d.ellipse([x - s, y - s, x + s, y + s], fill=hue)
            else:
                d.rectangle([x - s, y - s // 3, x + s, y + s // 3], fill=hue)
        for k in range(4):
            d.rectangle([10, high - 30 + k * 6, 10 + r.integers(20, wide - 20), high - 28 + k * 6], fill="#ffffff")
        return self.add(picture)


prints = Prints()


class Room:
    def __init__(self, name, w, h, d, wall="#e6e2d8", floor="#c9c4b8", ceiling="#f2f0ea", tile=0.0, gloss=0.0, day=0.35):
        self.name, self.w, self.h, self.d = name, w, h, d
        self.day = day
        self.tone = 1.0  # of a room that is meant to be darker than the others
        self.parts, self.lamps = [], []
        self.roll = np.random.default_rng(sum(map(ord, name)) * 7919)
        t = 0.2
        self.box(-t, -t, -0.02, w + t, 0, d + t, floor, kind=TILE if tile else FLAT, a=tile, gloss=gloss)
        self.box(-t, h, -0.02, w + t, h + t, d + t, ceiling)
        self.box(-t, 0, -0.02, 0, h, d, wall)
        self.box(w, 0, -0.02, w + t, h, d, wall)
        self.box(0, 0, d, w, h, d + t, wall)

    def _add(self, shape, a, b, color, glow, kind, extra, gloss):
        c = hexed(color) if isinstance(color, str) else np.asarray(color, float)
        g = hexed(glow[0]) * glow[1] if glow else np.zeros(3)
        self.parts.append([shape, *a, *b, *c, *g, kind, *(list(extra) + [0] * 4)[:4], gloss])
        return self

    def box(self, x0, y0, z0, x1, y1, z1, color, glow=None, kind=FLAT, a=0.0, gloss=0.0, extra=None):
        lo = (min(x0, x1), min(y0, y1), min(z0, z1))
        hi = (max(x0, x1), max(y0, y1), max(z0, z1))
        return self._add(0, lo, hi, color, glow, kind, extra or [a], gloss)

    def tube(self, x, y, z, r, long, color, axis=1, glow=None, gloss=0.0):
        lo, hi = [x - r, y - r, z - r], [x + r, y + r, z + r]
        lo[axis], hi[axis] = (x, y, z)[axis], (x, y, z)[axis] + long
        return self._add(1 + axis, lo, hi, color, glow, FLAT, [], gloss)

    def ball(self, x, y, z, r, color, glow=None, gloss=0.0):
        return self._add(4, (x - r, y - r, z - r), (x + r, y + r, z + r), color, glow, FLAT, [], gloss)

    def hang(self, x0, y0, x1, y1, z, what, glow=0.0, side=0):
        """A print. side 0: on something behind it, facing the street; -1, 1:
        on the left or right wall (then x is how deep in the room)."""
        extra = [what[0], what[1], what[2], what[3]]
        lit = ("#ffffff", glow) if glow else None
        if side == 0:
            return self.box(x0, y0, z - 0.02, x1, y1, z, "#ffffff", lit, PICTURE, extra=extra)
        at = 0.0 if side < 0 else self.w
        return self.box(at, y0, x0, at - side * 0.02, y1, x1, "#ffffff", lit, PICTURE, extra=extra)

    def lamp(self, x0, z0, x1, z1, power, color="#fff6e6", y=None, case=True):
        """A panel of light that shines down."""
        y = self.h if y is None else y
        c = hexed(color) * power
        if case:
            self.box(x0, y - 0.03, z0, x1, y, z1, "#ffffff", (color, power))
        self.lamps.append([x0, z0, x1, z1, y - 0.04, *c])
        return self

    # Rows of things on boards. The face looks along `way`: "z" to the street
    def goods(self, x0, x1, z0, z1, levels, hues, tall=0.8, way="z", wide=(0.07, 0.2), fill=0.93, board="#e9e9e6", glow=0.0):
        r = self.roll
        for low, high in zip(levels, levels[1:]):
            self.box(x0, low - 0.025, z0, x1, low, z1, board)
            at, end = (x0, x1) if way == "z" else (z0, z1)
            while at < end - 0.04:
                size = r.uniform(*wide)
                many = r.integers(2, 6)
                hue = hexed(hues[r.integers(len(hues))]) * r.uniform(0.7, 1.15)
                other = hexed(hues[r.integers(len(hues))])
                up = (high - low - 0.05) * r.uniform(0.55, 1) * tall
                for _ in range(many):
                    to = min(at + size, end)
                    if to - at > 0.03 and r.random() < fill:
                        lit = ("#ffffff", 0.0)
                        back = r.uniform(0, 0.05)
                        extra = [*other, r.random()]
                        lit = ("#ffffff", glow) if glow else None
                        if way == "z":
                            self.box(at + 0.004, low, z0 + back, to - 0.004, low + up, z1, hue, lit, GOODS, extra=extra)
                        else:
                            self.box(x0 + back, low, at + 0.004, x1 - back, low + up, to - 0.004, hue, lit, GOODS, extra=extra)
                    at = to
        return self

    def table(self, x, z, w, d, h=0.74, top="#c9ced2", leg="#6d7276", gloss=0.0):
        self.box(x - w / 2, h - 0.04, z - d / 2, x + w / 2, h, z + d / 2, top, gloss=gloss)
        for a in (-1, 1):
            for b in (-1, 1):
                self.box(x + a * (w / 2 - 0.06), 0, z + b * (d / 2 - 0.06), x + a * (w / 2 - 0.1), h - 0.04, z + b * (d / 2 - 0.1), leg)
        return self

    def stool(self, x, z, color="#c8261c", h=0.46):
        self.tube(x, h - 0.04, z, 0.15, 0.04, color)
        self.tube(x, 0, z, 0.13, h - 0.05, np.asarray(hexed(color)) * 0.6)
        return self


SWEETS = ["#e8402c", "#f6c61e", "#1b5be0", "#0f9a5a", "#f4f2ea", "#ff8a2a", "#2cc4d0", "#c23a8a", "#7a4a2a", "#ffffff"]
PALE = ["#ffffff", "#dfeaf0", "#cfe6da", "#f2dcd6", "#4aa0c8", "#3aa27a", "#e8b04a", "#eef0f2", "#c84a4a"]
BOOKS = ["#7a2e22", "#2a3f5a", "#c9b48a", "#3f5a42", "#8a8478", "#d8cdb6", "#23262b", "#a86a2a", "#5a4a6a", "#b84a3a", "#e9e2d2"]
CRATES = ["#c8261c", "#1b5be0", "#0f7a4a", "#f6c61e", "#9aa0a4", "#d8d4c8", "#ff8a2a", "#5a3a22"]


def store():
    """The convenience store: open day and night, with eggs in tea by the till."""
    r = Room("store", 6.2, 3.1, 7.5, wall="#f0efe9", floor="#e4dfd2", tile=0.6, gloss=0.35)
    for z in (0.7, 2.3, 3.9, 5.5):
        for x in (0.5, 2.5, 4.5):
            r.lamp(x, z, x + 1.2, z + 0.28, 9, "#f4faff")
    # Cold drinks along the back, lit from within
    r.box(1.2, 0, 7.1, 6.2, 2.5, 7.5, "#3a3f45")
    r.goods(1.3, 6.1, 6.95, 7.2, [0.15, 0.6, 1.02, 1.42, 1.8, 2.15], SWEETS + PALE, wide=(0.07, 0.09), board="#cfd8dc", glow=0.28)
    for k in range(7):
        r.box(1.22 + k * 0.81, 0.1, 6.82, 1.27 + k * 0.81, 2.25, 6.9, "#b9c2c8")
    r.box(1.2, 2.25, 6.75, 6.2, 2.62, 7.1, "#1450b8", ("#2f78ff", 0.5))
    r.box(1.2, 2.62, 6.75, 6.2, 2.7, 7.1, "#ff8a2a", ("#ff8a2a", 0.8))
    # Two islands of shelves, seen from their ends and over their tops
    for z in (2.4, 4.4):
        r.box(2.5, 0, z + 0.35, 5.9, 1.4, z + 0.45, "#dfe2e2")
        r.goods(2.5, 5.9, z, z + 0.35, [0.1, 0.42, 0.72, 1.0, 1.3], SWEETS, wide=(0.1, 0.2))
        r.goods(2.5, 5.9, z + 0.45, z + 0.8, [0.1, 0.42, 0.72, 1.0, 1.3], SWEETS, wide=(0.1, 0.2))
    # The right wall, full of noodles
    r.goods(5.85, 6.2, 0.9, 6.6, [0.1, 0.5, 0.9, 1.25, 1.6, 1.95], SWEETS, way="x", wide=(0.12, 0.2))
    # The till on the left, with cigarettes nowhere and coffee behind it
    r.box(0.85, 0, 1.3, 1.5, 1.02, 5.2, "#f2f2ee")
    r.box(0.85, 0.55, 1.28, 1.52, 0.72, 5.22, "#1450b8")
    r.box(0.85, 0.72, 1.28, 1.52, 0.78, 5.22, "#ff8a2a")
    r.box(0.98, 1.02, 2.5, 1.32, 1.38, 2.9, "#2a2d33")
    r.box(0.98, 1.1, 2.48, 1.3, 1.36, 2.5, "#6fb0ff", ("#8fd0ff", 1.2))
    # Eggs in tea
    r.tube(1.18, 1.02, 1.62, 0.2, 0.26, "#c9ced2", gloss=0.5)
    for k in range(9):
        a = k * 2.4
        r.ball(1.18 + 0.12 * np.cos(a) * (k > 0), 1.29, 1.62 + 0.12 * np.sin(a) * (k > 0), 0.045, "#6a3a1c")
    r.box(0.0, 0, 1.2, 0.35, 1.0, 5.6, "#8a8f94")
    for k in range(3):
        r.box(0.02, 1.0, 1.6 + k * 1.1, 0.42, 1.62, 2.2 + k * 1.1, "#23262b")
        r.box(0.42, 1.3, 1.75 + k * 1.1, 0.43, 1.5, 2.05 + k * 1.1, "#ffffff", ("#ffd9a0", 1.4))
    r.hang(1.3, 1.95, 5.4, 2.7, 0, prints.text(["現煮咖啡  買二送一", "茶葉蛋 10 元"], 52, "#ffffff", "#8a3a1c"), 0.8, -1)
    # Magazines by the window
    r.goods(3.4, 5.9, 0.15, 0.3, [0.35, 0.7, 1.02], SWEETS, wide=(0.2, 0.24), tall=1)
    return r


def tea():
    """Tea to take away, shaken with ice."""
    r = Room("tea", 5.0, 3.2, 3.8, wall="#e9e4d6", floor="#8a8378", tile=0.3, day=0.6)
    r.lamp(0.8, 1.4, 4.2, 1.7, 8, "#fff0d6")
    r.lamp(0.8, 2.7, 4.2, 3.0, 6, "#fff0d6")
    r.box(0, 0, 0.35, 5, 1.05, 0.95, "#f6f2e6", kind=TILE, a=0.1)
    r.box(0, 1.05, 0.3, 5, 1.1, 1.0, "#9a6a3a", kind=WOOD)
    menu = prints.text(["珍珠奶茶 50   冬瓜檸檬 40", "鐵觀音拿鐵 65  百香綠茶 45", "黑糖鮮奶 60   仙草凍奶茶 55"], 40, "#ffffff", "#1f5a46")
    r.hang(0.4, 2.05, 4.6, 2.95, 3.78, menu, 1.0)
    r.box(0, 0, 3.2, 5, 0.92, 3.8, "#dfe2e2")
    for k in range(6):  # tanks of tea
        r.tube(0.5 + k * 0.42, 0.92, 3.45, 0.16, 0.55, "#c4cace", gloss=0.5)
        r.tube(0.5 + k * 0.42, 1.47, 3.45, 0.165, 0.05, "#23262b")
    r.goods(3.1, 4.9, 3.4, 3.75, [0.92, 1.25, 1.6, 1.95], PALE + ["#5a2f1a", "#e8b04a"], wide=(0.1, 0.16))
    for k in range(7):  # cups in towers, shakers
        r.tube(3.3 + (k % 4) * 0.13, 1.1, 0.6 + (k // 4) * 0.14, 0.05, 0.5 + 0.12 * (k % 3), "#f8f8f4")
    for k in range(4):
        r.tube(0.7 + k * 0.2, 1.1, 0.62, 0.05, 0.22, ["#c9ced2", "#e8b04a", "#e8402c", "#c9ced2"][k], gloss=0.5)
    r.box(1.9, 1.1, 0.5, 2.3, 1.55, 0.85, "#dfe3e6")
    r.box(1.95, 1.3, 0.48, 2.25, 1.5, 0.5, "#23262b", ("#8fd0ff", 0.5))
    r.hang(2.45, 0.35, 3.6, 0.85, 0.34, prints.text(["手搖・現泡・微糖少冰"], 40, "#1f5a46", "#f6f2e6"))
    for x in (0.9, 2.5, 4.1):
        r.tube(x, 2.5, 0.7, 0.01, 0.7, "#23262b")
        r.ball(x, 2.42, 0.7, 0.09, "#ffffff", ("#ffc07a", 7))
        r.lamps.append([x - 0.1, 0.6, x + 0.1, 0.8, 2.3, *(hexed("#ffc07a") * 26)])
    return r


def noodles():
    """Beef noodles, and red stools."""
    r = Room("noodles", 5.6, 3.1, 7.5, wall="#ece8da", floor="#a8a297", tile=0.4, gloss=0.18)
    for z in (1.6, 4.2, 6.4):
        r.lamp(2.6, z, 4.6, z + 0.14, 16, "#f2f8ff")
    # White tiles up to the shoulder
    r.box(5.57, 0, 0, 5.6, 1.3, 7.5, "#e2ecec", kind=TILE, a=0.15)
    r.box(0, 0, 7.47, 5.6, 1.3, 7.5, "#e2ecec", kind=TILE, a=0.15)
    # The stall in front, pots on the boil
    r.box(0.15, 0, 0.3, 1.9, 0.86, 1.25, "#c4cace", gloss=0.35)
    r.box(0.15, 0.4, 0.28, 1.9, 0.82, 0.3, "#c8261c")
    for x, s in ((0.55, 0.26), (1.15, 0.26), (1.66, 0.15)):
        r.tube(x, 0.86, 0.78, s, 0.34, "#b9bfc4", gloss=0.5)
        r.tube(x, 1.18, 0.78, s - 0.03, 0.02, "#7a3a18")
    r.box(0.15, 1.65, 0.6, 1.9, 1.7, 1.0, "#c4cace")
    r.goods(0.2, 1.85, 0.65, 0.95, [1.7, 1.95], ["#f4f2ea", "#ffffff", "#2a4f9a"], wide=(0.12, 0.17))
    for x in (0.16, 1.86):
        r.box(x, 0.86, 0.95, x + 0.04, 2.4, 0.99, "#8a8f94")
    r.lamps.append([0.6, 0.6, 1.4, 1.0, 1.63, *(hexed("#ffd9a0") * 9)])
    r.box(0.6, 1.63, 0.75, 1.4, 1.65, 0.85, "#ffffff", ("#ffd9a0", 6))
    for z in (2.4, 4.0, 5.6):
        for x in (1.7, 3.7):
            r.table(x, z, 1.1, 0.7, top="#d8d2c2", gloss=0.12)
            for a in (-0.33, 0.33):
                for b in (-0.55, 0.55):
                    r.stool(x + a, z + b)
            r.tube(x - 0.35, 0.74, z, 0.05, 0.16, "#c8261c")
            r.tube(x - 0.22, 0.74, z + 0.05, 0.04, 0.12, "#3a2416")
    for k, words in enumerate(["紅燒牛肉麵", "滷肉飯", "燙青菜", "酸辣湯", "陽春麵", "滷蛋豆干", "水餃", "貢丸湯"]):
        r.hang(1.5 + k * 0.55, 1.5, 1.85 + k * 0.55, 2.85, 0, prints.text([words], 44, "#fff3c4", "#b0121c", upright=True), 0.0, 1)
    r.hang(0.5, 1.75, 3.0, 2.65, 7.45, prints.text(["牛肉麵 140", "滷肉飯  35"], 52, "#23262b", "#f6c61e"))
    r.box(3.6, 0, 6.8, 4.8, 1.85, 7.45, "#c4cace", gloss=0.3)
    r.box(3.66, 0.95, 6.78, 4.74, 1.8, 6.8, "#dff0ff", ("#cfe8ff", 0.5))
    r.box(2.3, 2.3, 3.2, 2.9, 2.7, 3.26, "#23262b", ("#4a90ff", 0.8))
    return r


def claws():
    """Machines with claws, and what nobody ever gets out of them."""
    r = Room("claws", 6.2, 3.0, 7.5, wall="#3a2f5a", floor="#5a5a66", ceiling="#2a2440", tile=0.6, day=0.15)
    for x in (2.2, 4.0):
        for z in (0.8, 3.0, 5.2):
            r.lamp(x - 0.05, z, x + 0.05, z + 1.6, 9, ["#ff6fd0", "#6fd0ff"][int(x > 3)])
    hues = ["#ff5fae", "#46c0ff", "#ffd84a", "#7ae08a", "#ff8a4a", "#b08aff"]
    plush = ["#ffffff", "#ffb0c8", "#f6c61e", "#8fd0ff", "#c98a4a", "#7ac08a", "#e8402c", "#b08aff"]

    def machine(x, z, hue, way):
        s = 0.42
        r.box(x - s, 0, z - s, x + s, 0.82, z + s, hue)
        r.box(x - s, 1.78, z - s, x + s, 2.08, z + s, hue, (hue, 0.9))
        r.box(x - s, 1.72, z - s, x + s, 1.78, z + s, "#ffffff", ("#ffffff", 3.0))
        for a in (-1, 1):
            for b in (-1, 1):
                r.box(x + a * s, 0.82, z + b * s, x + a * (s - 0.04), 1.78, z + b * (s - 0.04), "#dfe2e6")
        # Its back
        if way == 0:
            r.box(x - s, 0.82, z + s - 0.03, x + s, 1.72, z + s, "#ffffff")
        else:
            r.box(x + way * (s - 0.03), 0.82, z - s, x + way * s, 1.72, z + s, "#ffffff")
        for _ in range(16):
            a, b = r.roll.uniform(-0.3, 0.3, 2)
            r.ball(x + a, 0.92 + r.roll.uniform(0, 0.16), z + b, r.roll.uniform(0.07, 0.12), plush[r.roll.integers(8)])
        r.tube(x, 1.4, z, 0.012, 0.35, "#c4cace")
        r.ball(x, 1.38, z, 0.05, "#c4cace", gloss=0.6)
        face = [(x - s * 0.5, 0.6, z - s - 0.06), (x + s * 0.5, 0.78, z - s)] if way == 0 else [(x - way * (s + 0.06), 0.6, z - s * 0.5), (x - way * s, 0.78, z + s * 0.5)]
        r.box(*face[0], *face[1], "#23262b")

    for k in range(7):
        machine(0.46, 0.6 + k * 0.9, hues[k % 6], -1)
        machine(5.74, 0.6 + k * 0.9, hues[(k + 3) % 6], 1)
    for k in range(5):
        machine(1.42 + k * 0.86, 7.0, hues[(k + 1) % 6], 0)
    for k in range(3):
        machine(3.1, 2.4 + k * 0.9, hues[(k + 4) % 6], 0 if k == 0 else 1)
    r.hang(1.1, 2.2, 5.1, 2.8, 7.45, prints.text(["保證取物 不夾不散"], 56, "#ffffff", "#c2267a"), 1.2)
    return r


def scooter(r, x, z, hue, way=1):
    r.tube(x - 0.06, 0.0 + 0.24, z - 0.55 * way, 0.24, 0.12, "#17181b", axis=0)
    r.tube(x - 0.06, 0.24, z + 0.55 * way, 0.24, 0.12, "#17181b", axis=0)
    r.box(x - 0.17, 0.28, z - 0.05 * way, x + 0.17, 0.72, z + 0.75 * way, hue, gloss=0.2)
    r.box(x - 0.16, 0.72, z - 0.05 * way, x + 0.16, 0.82, z + 0.7 * way, "#23262b")
    r.box(x - 0.2, 0.24, z - 0.42 * way, x + 0.2, 0.32, z, hue)
    r.box(x - 0.19, 0.3, z - 0.5 * way, x + 0.19, 0.95, z - 0.4 * way, hue, gloss=0.2)
    r.box(x - 0.34, 0.98, z - 0.47 * way, x + 0.34, 1.04, z - 0.41 * way, "#23262b")
    r.ball(x, 0.92, z - 0.52 * way, 0.08, "#fff4d8", ("#fff4d8", 0.3))


def garage():
    """Where scooters are mended."""
    r = Room("garage", 6.0, 3.4, 7.5, wall="#cfcabb", floor="#6d6a64", gloss=0.12)
    for z in (1.4, 3.8, 6.2):
        for x in (1.0, 3.6):
            r.lamp(x, z, x + 1.4, z + 0.12, 15, "#eef6ff")
    for k, (x, z) in enumerate([(1.4, 1.5), (2.4, 1.7), (4.6, 1.4), (1.5, 4.1), (4.5, 4.4), (3.4, 4.9)]):
        scooter(r, x, z, ["#e9e6dc", "#b3202a", "#1c4f94", "#5f8a72", "#d99a2b", "#8a8f94"][k])
    r.box(4.2, 0, 5.6, 5.9, 0.95, 6.3, "#c8261c")
    for k in range(5):
        r.box(4.25, 0.1 + k * 0.17, 5.58, 5.85, 0.23 + k * 0.17, 5.6, "#8a1a14")
    # Tyres on the wall, oil on the shelves
    for k in range(5):
        for j in range(2):
            r.tube(0.02, 2.2 + j * 0.56, 1.2 + k * 0.62, 0.27, 0.13, "#1b1c1f", axis=0)
            r.tube(0.0, 2.2 + j * 0.56, 1.2 + k * 0.62, 0.17, 0.16, "#8a8f94", axis=0)
    r.goods(5.7, 6.0, 0.6, 5.3, [1.1, 1.45, 1.8, 2.15, 2.5], ["#f6c61e", "#c8261c", "#1b5be0", "#23262b", "#0f7a4a"], way="x", wide=(0.1, 0.14))
    r.box(0.4, 0.3, 7.44, 3.6, 2.6, 7.5, "#3f5a6a")
    for k in range(26):
        x, y = r.roll.uniform(0.5, 3.4), r.roll.uniform(0.6, 2.4)
        r.box(x, y, 7.4, x + r.roll.uniform(0.02, 0.05), y + r.roll.uniform(0.12, 0.3), 7.44, "#c4cace")
    r.hang(3.9, 1.8, 5.7, 2.9, 7.48, prints.text(["換機油 150", "補胎・電池"], 52, "#ffffff", "#0d57b8"))
    return r


def pharmacy():
    r = Room("pharmacy", 5.2, 3.0, 6.5, wall="#f2f4f2", floor="#e6e9e6", tile=0.6, gloss=0.35)
    for z in (0.8, 2.6, 4.4):
        for x in (0.7, 3.0):
            r.lamp(x, z, x + 1.4, z + 0.35, 8, "#f2fbff")
    levels = [0.15, 0.5, 0.85, 1.2, 1.55, 1.9, 2.25]
    r.goods(0, 0.35, 0.4, 6.0, levels, PALE, way="x", wide=(0.07, 0.14))
    r.goods(4.85, 5.2, 0.4, 6.0, levels, PALE, way="x", wide=(0.07, 0.14))
    r.goods(0.4, 4.8, 6.15, 6.5, [1.0, 1.35, 1.7, 2.05, 2.4], PALE, wide=(0.06, 0.12))
    r.box(0.9, 0, 4.9, 4.3, 0.95, 5.4, "#ffffff")
    r.box(0.9, 0.35, 4.88, 4.3, 0.8, 4.9, "#3aa27a", ("#3aa27a", 0.3))
    r.box(1.9, 0, 2.2, 3.3, 1.2, 2.9, "#f2f2ee")
    r.goods(1.9, 3.3, 2.0, 2.2, [0.15, 0.5, 0.85, 1.18], PALE, wide=(0.1, 0.16))
    r.box(2.3, 2.5, 6.1, 2.9, 2.62, 6.14, "#0f9a5a", ("#2fe08a", 2.2))
    r.box(2.54, 2.26, 6.1, 2.66, 2.86, 6.14, "#0f9a5a", ("#2fe08a", 2.2))
    r.hang(3.2, 2.42, 4.6, 2.8, 6.12, prints.text(["處方箋調劑"], 48, "#0a6a4a", "#ffffff"), 0.5)
    return r


def books():
    r = Room("books", 5.6, 3.2, 7.5, wall="#d8cdb6", floor="#8a5f3a", ceiling="#e9e2d2", gloss=0.08)
    r.parts[0][13] = WOOD
    for z in (1.2, 3.2, 5.2):
        for x in (1.4, 2.8, 4.2):
            r.tube(x, 2.45, z, 0.012, 0.75, "#23262b")
            r.tube(x, 2.32, z, 0.17, 0.14, "#23262b")
            r.ball(x, 2.33, z, 0.08, "#ffffff", ("#ffd09a", 6))
            r.lamps.append([x - 0.15, z - 0.15, x + 0.15, z + 0.15, 2.24, *(hexed("#ffd0a0") * 22)])
    levels = [0.1, 0.44, 0.78, 1.12, 1.46, 1.8, 2.14, 2.48]
    oak = "#6a4426"
    r.goods(0, 0.28, 0.4, 7.2, levels, BOOKS, way="x", wide=(0.025, 0.055), tall=1, board=oak)
    r.goods(5.32, 5.6, 0.4, 7.2, levels, BOOKS, way="x", wide=(0.03, 0.06), tall=1, board=oak)
    r.goods(0.3, 5.3, 7.2, 7.5, levels, BOOKS, wide=(0.03, 0.06), tall=1, board=oak)
    for z in (1.9, 4.6):
        r.box(1.7, 0, z, 3.9, 0.72, z + 1.1, oak, kind=WOOD)
        for _ in range(15):
            x, d = r.roll.uniform(1.75, 3.6), r.roll.uniform(z + 0.05, z + 0.8)
            hue = BOOKS[r.roll.integers(len(BOOKS))]
            r.box(x, 0.72, d, x + 0.2, 0.72 + r.roll.uniform(0.03, 0.2), d + 0.26, hue, kind=GOODS, extra=[*hexed("#e9e2d2"), 0.4])
    return r


def salon():
    r = Room("salon", 5.0, 3.1, 6.5, wall="#e9e3da", floor="#b9b2a6", tile=0.5, gloss=0.3)
    for z in (0.8, 2.6, 4.4):
        r.lamp(1.0, z, 4.0, z + 0.1, 16, "#fff3e2")
    for k in range(3):
        z = 1.0 + k * 1.75
        for side, x in ((-1, 0.02), (1, 4.98)):
            r.box(x, 0.85, z, x - side * 0.02, 2.2, z + 0.95, "#e6eef0", kind=MIRROR)
            r.box(x, 0.8, z - 0.05, x - side * 0.32, 0.85, z + 1.0, "#7a4f2c")
            r.box(x, 2.24, z, x - side * 0.05, 2.3, z + 0.95, "#ffffff", ("#fff0d6", 7))
            cx = x - side * 1.0
            r.tube(cx, 0.08, z + 0.47, 0.05, 0.36, "#c4cace", gloss=0.5)
            r.tube(cx, 0, z + 0.47, 0.28, 0.06, "#c4cace", gloss=0.5)
            r.box(cx - 0.28, 0.44, z + 0.2, cx + 0.28, 0.58, z + 0.74, "#5a1f1c")
            r.box(cx - side * 0.22, 0.58, z + 0.2, cx - side * 0.32, 1.12, z + 0.74, "#5a1f1c")
            for j in range(5):
                r.tube(x - side * 0.15, 0.85, z + 0.1 + j * 0.17, 0.03, 0.16 + 0.03 * (j % 2), SWEETS[j])
    r.box(1.6, 0, 5.7, 3.6, 1.05, 6.2, "#f2efe8")
    for k in range(4):
        r.hang(1.2 + k * 0.68, 1.5, 1.75 + k * 0.68, 2.3, 6.48, prints.poster(k + 5))
    return r


def hardware():
    """A shop that has everything, if one only finds it."""
    r = Room("hardware", 5.0, 3.2, 6.5, wall="#c9c2b0", floor="#8a857a", tile=0.4)
    for z in (0.9, 3.0, 5.0):
        r.lamp(1.8, z, 3.2, z + 0.12, 18, "#f6fbff")
    levels = [0.1, 0.5, 0.9, 1.3, 1.7, 2.1, 2.5, 2.9]
    r.goods(0, 0.55, 0.2, 6.2, levels, CRATES + SWEETS, way="x", wide=(0.12, 0.32), tall=1)
    r.goods(4.45, 5.0, 0.2, 6.2, levels, CRATES + SWEETS, way="x", wide=(0.12, 0.32), tall=1)
    r.goods(0.6, 4.4, 6.1, 6.5, levels, CRATES, wide=(0.1, 0.3), tall=1)
    r.goods(1.7, 3.3, 2.2, 3.9, [0.1, 0.5, 0.95, 1.4], CRATES + SWEETS, wide=(0.12, 0.3), tall=1)
    for k in range(9):  # brooms, buckets, ladles
        x, z = r.roll.uniform(0.9, 4.2), r.roll.uniform(0.3, 1.6)
        r.tube(x, 0, z, 0.013, 1.35, ["#c9a06a", "#1b5be0", "#c8261c"][k % 3])
        r.box(x - 0.14, 0, z - 0.03, x + 0.14, 0.16, z + 0.03, SWEETS[k])
    for k in range(18):
        x, z = r.roll.uniform(0.8, 4.2), r.roll.uniform(0.6, 5.0)
        low = r.roll.uniform(2.2, 2.75)
        r.tube(x, low, z, r.roll.uniform(0.05, 0.16), 0.22, SWEETS[k % 10] if k % 3 else "#c4cace", gloss=0.2)
        r.tube(x, low + 0.2, z, 0.006, 3.2 - low - 0.2, "#23262b")
    for k in range(6):
        r.tube(0.9 + k * 0.6, 0, 0.5 + 0.14 * (k % 2), 0.17, 0.3, CRATES[k])
    return r


def records():
    """Records, and the music that was never finished."""
    r = Room("records", 5.2, 3.1, 6.5, wall="#4a2f2a", floor="#5a3a26", ceiling="#2f2622", gloss=0.12)
    r.parts[0][13] = WOOD
    for z in (1.2, 3.2, 5.2):
        for x in (1.2, 3.8):
            r.lamps.append([x - 0.15, z - 0.15, x + 0.15, z + 0.15, 2.9, *(hexed("#ffcf9a") * 26)])
            r.tube(x, 2.92, z, 0.1, 0.16, "#23262b")
            r.tube(x, 2.91, z, 0.08, 0.01, "#ffffff", glow=("#ffcf9a", 8))
    for x0 in (0.0, 1.95, 3.9):
        for k in range(4):
            z = 1.0 + k * 1.25
            r.box(x0 + 0.1, 0, z, x0 + 1.2, 0.72, z + 1.0, "#3a2416", kind=WOOD)
            for j in range(16):
                hue = SWEETS[r.roll.integers(10)]
                r.box(x0 + 0.16, 0.72, z + 0.06 + j * 0.055, x0 + 1.14, 0.98 + r.roll.uniform(0, 0.05), z + 0.08 + j * 0.055, hexed(hue) * r.roll.uniform(0.3, 1))
    for side in (-1, 1):
        for k in range(7):
            for j in range(2):
                r.hang(0.5 + k * 0.82, 1.35 + j * 0.78, 1.15 + k * 0.82, 2.0 + j * 0.78, 0, prints.poster(20 + k * 4 + j * 2 + side, 90, 90), 0.0, side)
    r.hang(1.4, 2.0, 3.8, 2.75, 6.46, prints.text(["黑膠・CD・卡帶", "歡迎試聽"], 52, "#ff8a2a", "#1a0a1a", "#ff5fae"), 1.6)
    r.box(1.5, 0, 5.6, 3.7, 1.0, 6.1, "#3a2416", kind=WOOD)
    r.tube(2.1, 1.0, 5.85, 0.2, 0.03, "#111111", gloss=0.4)
    return r


def living():
    r = Room("living", 4.4, 2.9, 4.6, wall="#e6dcc6", floor="#a8794c", gloss=0.12)
    r.parts[0][13] = WOOD
    r.lamp(1.7, 1.9, 2.7, 2.6, 7, "#ffe2b8")
    r.box(0.3, 0, 3.6, 2.5, 0.42, 4.4, "#6d7f8a")
    r.box(0.3, 0.42, 4.2, 2.5, 0.85, 4.45, "#6d7f8a")
    for x in (0.3, 2.35):
        r.box(x, 0, 3.6, x + 0.18, 0.6, 4.4, "#5f707a")
    for k, hue in enumerate(["#e0a53a", "#c8502c"]):
        r.box(0.6 + k * 1.1, 0.45, 4.02, 1.0 + k * 1.1, 0.82, 4.18, hue)
    r.table(1.4, 2.9, 1.1, 0.6, 0.42, "#7a4f2c", "#5a3a22")
    r.box(4.0, 0, 1.2, 4.4, 0.5, 3.4, "#7a4f2c", kind=WOOD)
    r.box(4.3, 0.75, 1.5, 4.36, 1.55, 3.0, "#111418")
    r.box(4.28, 0.79, 1.54, 4.3, 1.51, 2.96, "#4a90ff", ("#7ab4ff", 1.6))
    r.hang(0.7, 1.35, 1.35, 2.1, 4.58, prints.poster(3))
    r.hang(1.6, 1.5, 2.05, 2.05, 4.58, prints.poster(9))
    r.goods(3.0, 4.3, 4.3, 4.6, [0.1, 0.55, 1.0, 1.45, 1.9], BOOKS + ["#f4f2ea"], wide=(0.04, 0.12), board="#7a4f2c")
    r.tube(2.8, 0, 4.2, 0.12, 0.3, "#8a4a2c")
    for k in range(12):
        a = k * 2.4
        r.ball(2.8 + 0.16 * np.cos(a), 0.55 + 0.05 * k, 4.2 + 0.14 * np.sin(a), 0.1, "#3f7a3a")
    return r


def altar():
    """The room for the ancestors, with its two red lamps."""
    r = Room("altar", 4.4, 3.0, 4.8, wall="#e2d3b4", floor="#a84a34", tile=0.3, gloss=0.15)
    r.lamp(1.7, 1.6, 2.7, 1.72, 13, "#fff0d8")
    dark = "#4a1c12"
    r.box(0.9, 0, 4.0, 3.5, 1.15, 4.6, dark, kind=WOOD, gloss=0.15)
    r.box(1.3, 0, 3.4, 3.1, 0.85, 3.95, "#5a2416", kind=WOOD, gloss=0.15)
    r.box(1.1, 1.3, 4.72, 3.3, 2.75, 4.8, "#a8281c")
    r.box(1.2, 1.4, 4.7, 3.2, 2.65, 4.72, "#d8a04a", gloss=0.3)
    r.box(1.3, 1.5, 4.68, 3.1, 2.55, 4.7, "#8a1f16")
    for x in (1.15, 3.25):
        r.tube(x, 1.15, 4.3, 0.06, 0.28, "#d8a04a", gloss=0.4)
        r.ball(x, 1.55, 4.3, 0.11, "#ff3a1c", ("#ff3a14", 5))
    r.tube(2.2, 1.15, 4.25, 0.15, 0.17, "#d8a04a", gloss=0.5)
    for k in range(5):
        r.tube(2.12 + k * 0.04, 1.3, 4.25, 0.005, 0.25, "#8a4a2c")
    for k in range(3):
        for j in range(3):
            r.ball(1.6 + k * 0.6 + (j - 1) * 0.12, 0.92, 3.65, 0.06, ["#ff8a1c", "#e8402c", "#f6c61e"][k])
        r.ball(1.6 + k * 0.6, 1.02, 3.65, 0.06, ["#ff8a1c", "#e8402c", "#f6c61e"][k])
    for side, x in ((-1, 0.1), (1, 4.3)):
        for z in (1.4, 2.4):
            r.box(x, 0, z, x - side * 0.65, 0.42, z + 0.75, "#5a2c18", kind=WOOD)
            r.box(x, 0.42, z, x - side * 0.1, 1.05, z + 0.75, "#5a2c18", kind=WOOD)
    r.hang(0.35, 1.1, 0.75, 2.6, 4.78, prints.text(["一門吉慶"], 60, "#f6c61e", "#b0121c", upright=True))
    r.hang(3.65, 1.1, 4.05, 2.6, 4.78, prints.text(["四季平安"], 60, "#f6c61e", "#b0121c", upright=True))
    return r


def bedroom():
    r = Room("bedroom", 4.2, 2.8, 4.0, wall="#cfd8dc", floor="#b58a5c", gloss=0.08)
    r.parts[0][13] = WOOD
    r.lamp(1.8, 1.7, 2.4, 2.3, 9, "#ffd9a8")
    r.box(0.2, 0, 1.9, 2.3, 0.45, 3.9, "#e9e4da")
    r.box(0.2, 0.45, 1.85, 2.3, 0.6, 3.1, "#5a7fa8")
    r.box(0.35, 0.45, 3.35, 1.15, 0.62, 3.8, "#ffffff")
    r.box(1.35, 0.45, 3.35, 2.15, 0.62, 3.8, "#ffffff")
    r.box(0.15, 0, 3.9, 2.35, 1.0, 3.98, "#8a5f3a", kind=WOOD)
    r.box(3.5, 0, 1.0, 4.2, 2.3, 3.0, "#e4d9c4")
    for z in (1.66, 2.33):
        r.box(3.48, 0.05, z, 3.5, 2.25, z + 0.02, "#8a7f6c")
    r.box(2.6, 0, 3.4, 3.4, 0.72, 3.95, "#8a5f3a", kind=WOOD)
    r.tube(3.0, 0.72, 3.7, 0.03, 0.3, "#c4cace")
    r.ball(3.0, 1.1, 3.7, 0.12, "#fff0d0", ("#ffcf8a", 5))
    r.hang(0.8, 1.4, 1.8, 2.05, 3.98, prints.poster(31, 136, 90))
    return r


def kitchen():
    r = Room("kitchen", 4.0, 2.8, 3.4, wall="#e9ecea", floor="#9aa4a4", tile=0.3, gloss=0.2)
    r.lamp(1.2, 1.2, 2.8, 1.35, 14, "#f6fbff")
    r.box(0, 0, 3.38, 4, 2.8, 3.4, "#e6f0ee", kind=TILE, a=0.2)
    r.box(0.1, 0, 2.75, 3.9, 0.84, 3.38, "#c9d6d2")
    r.box(0.1, 0.84, 2.72, 3.9, 0.88, 3.38, "#c4cace", gloss=0.4)
    r.box(0.1, 1.55, 3.0, 1.5, 2.3, 3.38, "#c9d6d2")
    r.box(2.6, 1.55, 3.0, 3.9, 2.3, 3.38, "#c9d6d2")
    r.box(1.6, 1.6, 2.85, 2.5, 1.85, 3.38, "#b9bfc4", gloss=0.4)
    for x in (1.8, 2.25):
        r.tube(x, 0.88, 3.0, 0.14, 0.14, "#8a8f94", gloss=0.5)
    r.tube(1.8, 1.02, 3.0, 0.15, 0.02, "#c8261c")
    for k in range(7):
        r.tube(0.35 + k * 0.17, 0.88, 3.2, 0.035, 0.18 + 0.03 * (k % 3), SWEETS[k], gloss=0.2)
    r.box(3.2, 0, 1.6, 4.0, 1.8, 2.3, "#dfe6ea", gloss=0.2)
    r.box(3.19, 1.1, 1.6, 3.2, 1.12, 2.3, "#8a8f94")
    return r


def office():
    """Desks, and somebody forgot to switch the screens off."""
    r = Room("office", 5.4, 3.0, 9.0, wall="#e6e9ea", floor="#59626a", ceiling="#eceeee")
    for z in (0.8, 2.8, 4.8, 6.8):
        for x in (0.8, 3.4):
            r.lamp(x, z, x + 1.2, z + 0.6, 5.5, "#f6faff")
    for z in (1.4, 3.3, 5.2, 7.1):
        for x in (0.4, 2.0, 3.6):
            r.box(x, 0.7, z, x + 1.45, 0.74, z + 0.7, "#e2ddd2")
            r.box(x, 0, z + 0.68, x + 1.45, 1.15, z + 0.72, "#7f95a4")
            r.box(x + 0.45, 0.86, z + 0.45, x + 1.0, 1.2, z + 0.48, "#1b1d22")
            hue = ["#7ab4ff", "#dfeaf4", "#6fd0a0", "#ffffff"][r.roll.integers(4)]
            r.box(x + 0.47, 0.88, z + 0.44, x + 0.98, 1.18, z + 0.45, hue, (hue, r.roll.uniform(0.4, 1.3)))
            r.box(x + 0.5, 0.42, z - 0.5, x + 0.98, 0.5, z - 0.05, "#2a2f36")
            r.box(x + 0.5, 0.5, z - 0.55, x + 0.98, 1.0, z - 0.5, "#2a2f36")
            for _ in range(3):
                a = r.roll.uniform(0.05, 1.3)
                r.box(x + a, 0.74, z + 0.1, x + a + 0.12, 0.74 + r.roll.uniform(0.02, 0.2), z + 0.35, SWEETS[r.roll.integers(10)])
    r.box(0.6, 1.1, 8.96, 4.8, 2.3, 9.0, "#ffffff")
    for k in range(14):
        x, y = r.roll.uniform(0.8, 4.4), r.roll.uniform(1.25, 2.1)
        r.box(x, y, 8.94, x + 0.16, y + 0.16, 8.96, ["#ffe37a", "#ffb0c8", "#a8e0ff", "#b8f0b0"][k % 4])
    return r


def meeting():
    r = Room("meeting", 5.4, 3.0, 6.5, wall="#d9dcd8", floor="#8a7a66", ceiling="#eceeee", gloss=0.1)
    r.lamp(1.9, 1.4, 2.2, 5.0, 8, "#fff3dc")
    r.lamp(3.2, 1.4, 3.5, 5.0, 8, "#fff3dc")
    r.box(1.5, 0.7, 1.4, 3.9, 0.76, 5.2, "#7a5334", kind=WOOD, gloss=0.2)
    r.box(2.4, 0, 1.8, 3.0, 0.7, 4.8, "#3a2f28")
    for k in range(4):
        for x, side in ((1.0, 1), (4.4, -1)):
            z = 1.6 + k * 0.95
            r.box(x - 0.24, 0.42, z, x + 0.24, 0.5, z + 0.5, "#2a3f5a")
            r.box(x - side * 0.24, 0.5, z, x - side * 0.3, 1.05, z + 0.5, "#2a3f5a")
            r.tube(x, 0, z + 0.25, 0.03, 0.42, "#c4cace")
    r.box(1.4, 1.0, 6.44, 4.0, 2.4, 6.5, "#101418")
    r.hang(1.45, 1.05, 3.95, 2.35, 6.44, prints.text(["AIEC  AI 素養", "看得見 做得到"], 60, "#ffffff", "#123a7a"), 1.3)
    for x in (0.5, 4.9):
        r.tube(x, 0, 5.9, 0.18, 0.45, "#e9e4da")
        for k in range(16):
            a = k * 2.4
            r.ball(x + 0.22 * np.cos(a), 0.7 + 0.055 * k, 5.9 + 0.2 * np.sin(a), 0.13, "#356b34")
    return r


def plant(r, x, z, high=1.5, pot="#e9e4da"):
    r.tube(x, 0, z, 0.19, 0.42, pot)
    for k in range(20):
        a = k * 2.4
        t = k / 19
        wide = 0.3 * np.sin(np.pi * (0.2 + 0.75 * t))
        r.ball(x + wide * np.cos(a), 0.5 + (high - 0.5) * t, z + wide * np.sin(a), 0.12, ["#356b34", "#4a8040", "#2c5a30"][k % 3])


def chair(r, x, z, color, way=1, leg="#8a8f94"):
    """Whoever sits on it looks into the room (1) or out of it (-1)."""
    r.box(x - 0.21, 0.42, z - 0.21, x + 0.21, 0.47, z + 0.21, color)
    r.box(x - 0.21, 0.47, z - way * 0.21, x + 0.21, 0.88, z - way * 0.17, color)
    for a in (-0.18, 0.18):
        for b in (-0.18, 0.18):
            r.box(x + a - 0.015, 0, z + b - 0.015, x + a + 0.015, 0.42, z + b + 0.015, leg)


def pendant(r, x, z, low, color="#ffd09a", power=22, shade="#23262b"):
    r.tube(x, low + 0.14, z, 0.012, r.h - low - 0.14, "#23262b")
    r.tube(x, low, z, 0.17, 0.14, shade)
    r.ball(x, low + 0.01, z, 0.08, "#ffffff", (color, 6))
    r.lamps.append([x - 0.15, z - 0.15, x + 0.15, z + 0.15, low - 0.08, *(hexed(color) * power)])


def lobby():
    """Where one asks the way to the lifts."""
    r = Room("lobby", 7.0, 4.0, 8.0, wall="#e4ddd0", floor="#cfc8ba", tile=0.9, gloss=0.3)
    for z in (1.2, 3.6, 6.0):
        r.lamp(1.0, z, 6.0, z + 0.16, 12, "#fff0da")
    r.box(1.2, 0, 7.8, 5.8, 4.0, 7.98, "#8a5f3a", kind=WOOD)
    r.box(1.2, 3.1, 7.74, 5.8, 3.16, 7.8, "#ffffff", ("#ffdca8", 5))
    r.hang(2.5, 1.9, 4.5, 2.6, 7.78, prints.text(["服務台"], 64, "#fff3d8", "#4a2f1c"), 0.8)
    r.box(2.0, 0, 5.6, 5.0, 1.05, 6.4, "#f2efe8")
    r.box(1.94, 1.05, 5.54, 5.06, 1.1, 6.46, "#3a2f28", gloss=0.2)
    r.box(2.0, 0.12, 5.57, 5.0, 0.17, 5.6, "#ffffff", ("#ffdca8", 4))
    r.box(3.9, 1.1, 5.9, 4.5, 1.5, 5.95, "#1b1d22")
    r.ball(2.5, 1.25, 6.0, 0.14, "#e8402c")
    r.ball(2.7, 1.3, 6.05, 0.13, "#f6c61e")
    for k in range(2):  # lifts
        z = 1.8 + k * 2.3
        r.box(6.96, 0, z, 7.0, 2.5, z + 1.6, "#b9bfc4", gloss=0.35)
        r.box(6.94, 0, z + 0.79, 6.96, 2.5, z + 0.81, "#5a6066")
        r.box(6.93, 2.62, z + 0.55, 6.96, 2.78, z + 1.05, "#ff8a2a", ("#ff8a2a", 1.5))
    r.box(0.25, 0, 1.6, 1.05, 0.42, 4.4, "#2f5f6a")
    r.box(0.1, 0, 1.6, 0.3, 0.85, 4.4, "#2f5f6a")
    r.table(1.8, 3.0, 0.7, 1.3, 0.38, "#7a4f2c", "#3a2f28")
    plant(r, 0.6, 5.2, 2.0)
    plant(r, 0.6, 1.0, 1.8)
    plant(r, 6.3, 7.0, 2.1)
    for k in range(3):
        r.hang(1.7 + k * 1.05, 1.5, 2.5 + k * 1.05, 2.5, 0, prints.poster(60 + k), 0.0, -1)
    return r


def classroom():
    """It still says on the board whose turn it is to wipe it."""
    r = Room("classroom", 7.6, 3.3, 8.5, wall="#dfe6dc", floor="#b9b2a2", tile=0.5, gloss=0.1)
    for z in (1.1, 3.4, 5.7):
        for x in (0.9, 4.5):
            r.lamp(x, z, x + 2.0, z + 0.14, 12, "#f4fbff")
    r.box(1.1, 0.92, 8.44, 6.5, 2.38, 8.5, "#7a5a3a", kind=WOOD)
    board = prints.text(["SELECT 夢想 FROM 今天;", "             值日生：獅子"], 54, "#eef4ea", "#23503c", pad=0.8)
    r.hang(1.2, 1.0, 6.4, 2.3, 8.44, board, 0.12)
    r.box(1.2, 0.93, 8.3, 6.4, 0.97, 8.44, "#c9b48a")
    r.tube(3.8, 2.8, 8.42, 0.2, 0.06, "#23262b", axis=2)
    r.tube(3.8, 2.8, 8.4, 0.18, 0.06, "#ffffff", axis=2)
    r.box(5.0, 0, 7.0, 6.4, 1.0, 7.6, "#9a6a3a", kind=WOOD)
    for z in (1.5, 2.8, 4.1, 5.4):
        for x in (1.1, 2.5, 5.1, 6.5):
            r.table(x, z, 0.72, 0.46, 0.74, "#c98f52", "#5f7f6a")
            chair(r, x, z - 0.42, "#c98f52", 1, "#5f7f6a")
            if r.roll.random() < 0.6:
                r.box(x - 0.2, 0.74, z - 0.1, x + 0.05, 0.74 + r.roll.uniform(0.03, 0.12), z + 0.1, SWEETS[r.roll.integers(10)], kind=GOODS, extra=[*hexed("#ffffff"), 0.4])
    for z in (2.4, 5.0):  # fans that only ever move the heat about
        for x in (2.2, 5.4):
            r.tube(x, 2.75, z, 0.02, 0.55, "#e9ece8")
            r.tube(x, 2.66, z, 0.12, 0.1, "#e9ece8")
            r.box(x - 0.66, 2.7, z - 0.07, x + 0.66, 2.715, z + 0.07, "#cfe0d6")
            r.box(x - 0.07, 2.7, z - 0.66, x + 0.07, 2.715, z + 0.66, "#cfe0d6")
    for k in range(4):
        r.box(0.0, 1.0, 0.9 + k * 1.85, 0.02, 2.4, 2.4 + k * 1.85, "#ffffff", ("#cfe6ff", 1.5))
        r.box(0.0, 1.0, 1.62 + k * 1.85, 0.03, 2.4, 1.68 + k * 1.85, "#8a8f94")
    for k in range(6):
        r.hang(1.2 + k * 1.05, 1.1, 1.95 + k * 1.05, 2.1, 0, prints.poster(70 + k), 0.0, 1)
    return r


def cafe():
    r = Room("cafe", 6.4, 3.4, 7.0, wall="#d9cdb8", floor="#7a5334", ceiling="#4a4038", gloss=0.08)
    r.tone = 0.8
    r.parts[0][13] = WOOD
    r.box(0, 0, 6.97, 6.4, 3.4, 7.0, "#a8563c", kind=TILE, a=0.24)
    for x, z in ((1.2, 1.4), (3.0, 1.9), (1.4, 3.6), (3.2, 4.1), (4.3, 5.0), (5.4, 5.0)):
        pendant(r, x, z, 2.2)
    r.box(3.5, 0, 4.7, 6.3, 1.05, 5.5, "#e9e2d2")
    r.box(3.44, 1.05, 4.64, 6.3, 1.1, 5.56, "#6a4426", kind=WOOD)
    r.box(3.6, 0.3, 4.66, 4.9, 0.95, 4.7, "#fff0d0", ("#ffdca8", 0.9))
    for k in range(5):
        r.ball(3.75 + k * 0.25, 0.62, 4.64, 0.07, ["#c98a44", "#e8b86a", "#8a4a2c"][k % 3])
    r.box(5.2, 1.1, 4.95, 5.95, 1.55, 5.35, "#c4cace", gloss=0.5)
    for k in range(4):
        r.tube(5.28 + k * 0.17, 1.55, 5.1, 0.05, 0.1, "#ffffff")
    r.hang(3.4, 2.0, 6.0, 2.95, 6.96, prints.text(["美式 60  拿鐵 90", "巴斯克蛋糕 120", "插座請自取"], 44, "#f4efe0", "#23262b"), 0.3)
    r.goods(3.4, 6.2, 6.6, 6.95, [0.9, 1.25, 1.6], ["#f4f2ea", "#c9ced2", "#6a4426", "#e0a53a"], wide=(0.08, 0.14), board="#6a4426")
    for x, z, hue in ((1.2, 1.4, "#c8502c"), (3.0, 1.9, "#2f5f6a"), (1.4, 3.6, "#e0a53a"), (3.2, 4.1, "#2f5f6a")):
        r.tube(x, 0.7, z, 0.36, 0.04, "#8a5f3a")
        r.tube(x, 0, z, 0.03, 0.7, "#23262b")
        r.tube(x, 0, z, 0.2, 0.02, "#23262b")
        r.tube(x + 0.1, 0.74, z - 0.1, 0.045, 0.09, "#ffffff")
        chair(r, x, z - 0.62, hue, 1, "#23262b")
        chair(r, x, z + 0.62, hue, -1, "#23262b")
    r.goods(0, 0.3, 0.8, 6.2, [1.5, 1.85, 2.2], BOOKS, way="x", wide=(0.03, 0.06), tall=1, board="#6a4426")
    plant(r, 0.45, 6.3, 1.9, "#8a4a2c")
    plant(r, 5.9, 1.0, 1.7, "#8a4a2c")
    return r


def hall():
    """A fair: stands in two rows, and a carpet between them."""
    r = Room("hall", 8.6, 4.4, 11.0, wall="#dfe4e6", floor="#a83c34", ceiling="#3a3f45")
    for z in (1.0, 3.4, 5.8, 8.2):
        for x in (1.6, 5.2):
            r.lamp(x, z, x + 1.8, z + 0.3, 13, "#fff8ec")
    hues = ["#1b5be0", "#0f9a8a", "#ff8a2a", "#c23a8a", "#5a4ac8", "#2f8f5a"]
    names = ["A01 新品", "A02 試玩", "A03 試吃", "B01 諮詢", "B02 體驗", "B03 抽獎"]
    for k in range(3):
        z = 1.0 + k * 3.2
        for side in (-1, 1):
            n = k + (3 if side > 0 else 0)
            x0, x1 = (0.05, 2.7) if side < 0 else (5.9, 8.55)
            r.box(x0, 0, z + 2.6, x1, 2.6, z + 2.68, "#f4f6f6")
            back = x0 if side < 0 else x1 - 0.06
            r.box(back, 0, z, back + 0.06, 2.6, z + 2.6, hues[n])
            r.box(x0, 2.6, z - 0.04, x1, 3.05, z, hues[n], (hues[n], 0.25))
            r.hang(x0 + 0.3, 2.64, x1 - 0.3, 3.0, z - 0.04, prints.text([names[n]], 48, "#ffffff", hues[n]), 0.7)
            inner = x1 if side < 0 else x0
            r.box(inner - side * 0.0 - 0.03, 2.6, z, inner + 0.03, 3.05, z + 2.6, hues[n], (hues[n], 0.2))
            r.box(inner - 0.03, 0, z - 0.03, inner + 0.03, 2.6, z + 0.03, "#c4cace")
            a = (x0 + x1) / 2
            r.box(a - 0.7, 0, z + 0.7, a + 0.7, 1.0, z + 1.2, "#ffffff")
            r.box(a - 0.7, 0.2, z + 0.68, a + 0.7, 0.8, z + 0.7, hues[(n + 2) % 6])
            for j in range(4):
                r.box(a - 0.55 + j * 0.32, 1.0, z + 0.85, a - 0.35 + j * 0.32, 1.0 + r.roll.uniform(0.08, 0.3), z + 1.05, SWEETS[r.roll.integers(10)])
            r.hang(x0 + 0.5, 1.3, x0 + 1.3, 2.3, z + 2.6, prints.poster(80 + n))
            r.box(x0 + 1.5, 1.4, z + 2.55, x0 + 2.3, 1.95, z + 2.6, "#101418", ("#4a90ff", 0.8))
    r.hang(3.0, 2.3, 5.6, 3.4, 10.96, prints.text(["歡迎參觀", "WELCOME"], 64, "#ffffff", "#123a7a"), 1.0)
    return r


def clinic():
    r = Room("clinic", 7.0, 3.1, 8.0, wall="#e6f0ee", floor="#d6dcd8", tile=0.6, gloss=0.25)
    for z in (1.0, 3.2, 5.4):
        for x in (0.8, 4.2):
            r.lamp(x, z, x + 2.0, z + 0.4, 7, "#f4fcff")
    for z in (1.5, 2.9, 4.3):  # seats in rows, joined to each other
        r.box(0.7, 0.34, z - 0.03, 5.1, 0.39, z + 0.03, "#8a8f94", gloss=0.3)
        for k in range(7):
            x = 0.98 + k * 0.63
            r.box(x - 0.27, 0.4, z - 0.22, x + 0.27, 0.45, z + 0.22, "#2f8f98")
            r.box(x - 0.27, 0.47, z - 0.27, x + 0.27, 0.9, z - 0.22, "#2f8f98")
        for x in (0.8, 2.9, 5.0):
            r.box(x - 0.02, 0, z - 0.2, x + 0.02, 0.36, z + 0.2, "#8a8f94")
    r.box(0.8, 0, 6.6, 6.2, 1.1, 7.2, "#f4f7f6")
    r.box(0.8, 0.45, 6.58, 6.2, 0.6, 6.6, "#1f8f88", ("#1f8f88", 0.3))
    for k, words in enumerate(["掛號", "批價", "領藥"]):
        x = 1.1 + k * 1.75
        r.hang(x, 2.1, x + 0.95, 2.55, 6.9, prints.text([words], 56, "#ffffff", "#0a6a6a"), 0.8)
        r.box(x + 1.0, 2.1, 6.88, x + 1.5, 2.55, 6.9, "#101418")
        r.hang(x + 1.04, 2.14, x + 1.46, 2.51, 6.87, prints.text([["036", "128", "007"][k]], 56, "#ff4a2a", "#180808"), 1.5)
        r.box(x + 0.4, 1.1, 6.75, x + 0.85, 1.45, 6.8, "#1b1d22")
    r.box(0.8, 1.9, 6.9, 6.2, 1.96, 7.0, "#c4cace")
    plant(r, 6.4, 5.8, 1.9)
    plant(r, 0.35, 6.1, 1.7)
    r.box(6.6, 0, 2.6, 7.0, 1.35, 3.1, "#dfe6ea")
    r.box(6.58, 0.8, 2.7, 6.6, 1.1, 3.0, "#4a90ff", ("#6fb0ff", 0.6))
    for k in range(4):
        r.hang(1.0 + k * 1.2, 1.3, 1.85 + k * 1.2, 2.2, 0, prints.poster(90 + k), 0.0, -1)
    return r


def workshop():
    """Here something is always half finished."""
    r = Room("workshop", 6.4, 3.6, 7.0, wall="#c9ac7c", floor="#9a8464", ceiling="#d8c49c", day=0.5)
    r.parts[0][13] = WOOD
    for x, z in ((1.6, 1.6), (4.4, 1.6), (3.0, 3.6), (1.6, 5.4), (4.8, 5.4)):
        pendant(r, x, z, 2.5, "#ffdcae", 26, "#2f7d56")
    r.box(0.6, 0.6, 6.9, 5.8, 2.9, 7.0, "#3f6a72")
    for k in range(13):  # hammers, saws, spanners, each on its nail
        x = 0.95 + k * 0.38
        long = 0.35 + 0.3 * ((k * 5) % 3) / 2
        r.box(x - 0.025, 2.55 - long, 6.86, x + 0.025, 2.55, 6.9, ["#8a5a30", "#c8261c", "#c4cace"][k % 3])
        r.box(x - 0.1, 2.55, 6.84, x + 0.1, 2.65, 6.9, "#c4cace", gloss=0.3)
        if k % 2:
            r.tube(x, 1.35, 6.86, 0.13, 0.04, ["#e0a53a", "#c4cace"][k % 4 // 2], axis=2)
            r.tube(x, 1.35, 6.84, 0.05, 0.04, "#23262b", axis=2)
    r.box(1.5, 0.82, 2.7, 4.7, 0.92, 4.2, "#a8703c", kind=WOOD)
    for x in (1.6, 4.4):
        for z in (2.8, 3.9):
            r.box(x, 0, z, x + 0.18, 0.82, z + 0.18, "#8a5a30", kind=WOOD)
    # A little robot that has its head beside it
    r.box(2.7, 0.92, 3.2, 3.2, 1.5, 3.55, "#e9e6dc", gloss=0.15)
    r.box(2.82, 1.15, 3.18, 3.08, 1.35, 3.2, "#23262b", ("#5ff0ff", 0.8))
    r.box(3.5, 0.92, 3.2, 3.85, 1.2, 3.5, "#e9e6dc", gloss=0.15)
    for a in (3.58, 3.74):
        r.ball(a, 1.08, 3.19, 0.035, "#23262b", ("#5ff0ff", 1.2))
    r.box(1.7, 0.92, 3.1, 2.3, 1.08, 3.5, "#c8261c")
    for k in range(7):  # timber
        r.box(0.05, 0, 1.0 + k * 0.32, 0.16, 2.2 + 0.25 * (k % 3), 1.2 + k * 0.32, ["#c9945a", "#b07c48", "#d8a870"][k % 3], kind=WOOD)
    for (y, z, s), hue in zip([(1.9, 1.5, 0.42), (2.35, 2.25, 0.3), (1.6, 2.35, 0.24), (2.1, 3.3, 0.52), (1.35, 4.1, 0.3)], ["#e0a53a", "#c8502c", "#5470a8", "#8a8f94", "#2f8f5a"]):
        r.tube(6.28, y, z, s, 0.12, hue, axis=0)
        r.tube(6.24, y, z, s * 0.3, 0.16, "#3a2f28", axis=0)
    r.goods(5.6, 6.4, 5.0, 6.8, [0.1, 0.5, 0.9, 1.3], CRATES, way="x", wide=(0.2, 0.34), tall=1)
    r.hang(4.6, 2.95, 5.7, 3.5, 6.88, prints.text(["安全第一"], 56, "#ffffff", "#0f7a4a"))
    for k in range(60):
        x, z = r.roll.uniform(1.2, 5.0), r.roll.uniform(2.0, 4.8)
        r.box(x, 0, z, x + 0.05, 0.02, z + 0.03, "#e8c890")
    return r


def filmset():
    """Quiet, please: a moon of paper before a green wall."""
    r = Room("filmset", 7.4, 4.2, 8.0, wall="#2f333a", floor="#4a4d52", ceiling="#1b1d22", day=0.25)
    r.tone = 0.5
    r.lamp(2.2, 4.6, 5.2, 5.4, 9, "#fff4e0", 3.9)
    r.lamp(1.0, 1.0, 6.4, 1.2, 9, "#ffe0b8", 3.9)
    r.box(1.3, 0, 7.5, 6.1, 3.5, 7.56, "#35b858")
    r.box(1.3, 0.0, 5.2, 6.1, 0.02, 7.5, "#35b858")
    r.tube(3.9, 1.9, 6.9, 0.75, 0.06, "#ffd84a", axis=2, glow=("#ffd84a", 0.35))
    r.tube(4.2, 2.1, 6.86, 0.62, 0.04, "#35b858", axis=2)
    for k in range(5):
        r.ball(2.0 + k * 0.95, 2.6 + 0.35 * (k % 2), 7.0, 0.08, "#fff4d8", ("#fff4d8", 1.2))
        r.tube(2.0 + k * 0.95, 2.6 + 0.35 * (k % 2), 7.0, 0.006, 1.4, "#8a8f94")
    r.box(2.6, 0, 6.0, 4.9, 0.35, 6.8, "#8a5f3a", kind=WOOD)
    for x, way in ((0.7, 1), (6.7, -1)):  # soft boxes on stands
        r.tube(x, 0, 4.6, 0.025, 2.4, "#23262b")
        r.box(x - 0.05, 1.9, 4.0, x + 0.05, 3.1, 5.2, "#23262b")
        r.box(x + way * 0.05, 1.95, 4.05, x + way * 0.08, 3.05, 5.15, "#ffffff", ("#fff2dc", 5))
        for a in (-0.3, 0.3):
            r.box(x - 0.02, 0, 4.6 + a - 0.2, x + 0.02, 0.05, 4.6 + a + 0.2, "#23262b")
    # The camera, on its three legs
    for a, b in ((-0.35, 0.3), (0.35, 0.3), (0.0, -0.4)):
        for k in range(8):
            t = k / 8
            r.box(3.2 + a * (1 - t) - 0.02, 1.25 * t, 3.0 + b * (1 - t) - 0.02, 3.2 + a * (1 - t) + 0.02, 1.25 * (t + 0.14), 3.0 + b * (1 - t) + 0.02, "#c4cace")
    r.box(2.98, 1.3, 2.6, 3.42, 1.7, 3.3, "#23262b", gloss=0.2)
    r.tube(3.2, 1.5, 3.3, 0.13, 0.35, "#17181b", axis=2, gloss=0.3)
    r.tube(3.05, 1.86, 2.8, 0.17, 0.06, "#23262b", axis=0)
    r.tube(3.05, 1.86, 3.15, 0.17, 0.06, "#23262b", axis=0)
    r.box(2.95, 1.42, 2.56, 3.2, 1.62, 2.6, "#4a90ff", ("#6fb0ff", 0.9))
    # The chair of whoever says when
    r.box(4.6, 0.52, 2.5, 5.2, 0.57, 3.0, "#f0862a")
    r.box(4.6, 0.85, 2.46, 5.2, 1.2, 2.5, "#f0862a")
    r.hang(4.64, 0.88, 5.16, 1.16, 2.46, prints.text(["導演"], 60, "#ffffff", "#f0862a"))
    for a in (4.6, 5.17):
        r.box(a, 0, 2.5, a + 0.03, 1.22, 2.53, "#8a5f3a")
        r.box(a, 0, 2.97, a + 0.03, 0.75, 3.0, "#8a5f3a")
    r.box(1.5, 0, 2.6, 2.2, 0.6, 3.1, "#3a3f45")
    r.box(1.6, 0.6, 2.7, 2.1, 0.95, 2.74, "#17181b")
    for k in range(5):
        r.box(1.6 + k * 0.1, 0.95, 2.7, 1.65 + k * 0.1, 1.03, 2.74, "#ffffff")
    return r


def den():
    """The hut of somebody who knows every path."""
    r = Room("den", 6.0, 3.2, 6.5, wall="#a8794c", floor="#7a5334", ceiling="#8a6238", day=0.4)
    r.tone = 0.72
    for part in r.parts:
        part[13] = WOOD
    for x, z in ((1.4, 1.6), (4.6, 1.6), (3.0, 3.6)):
        pendant(r, x, z, 2.2, "#ffc27a", 26, "#8a2f20")
    # The map: hills, a river, the coast, and a line of dots to where it is worth going
    sheet = Image.new("RGB", (420, 240), "#e8dcb4")
    d = ImageDraw.Draw(sheet)
    d.polygon([(0, 0), (70, 0), (50, 60), (84, 120), (40, 190), (60, 240), (0, 240)], fill="#8fc0cc")
    for k in range(6):
        s = 78 - k * 13
        d.ellipse([270 - s, 90 - s * 0.7, 270 + s, 90 + s * 0.7], outline="#8a7a3c", fill=["#cfd09a", "#c0c888", "#a8b870", "#98a860", "#b89a5c", "#d8c8a0"][k], width=2)
        s = 50 - k * 8
        d.ellipse([150 - s, 180 - s * 0.6, 150 + s, 180 + s * 0.6], outline="#8a7a3c", fill=["#cfd09a", "#c0c888", "#a8b870", "#98a860", "#98a860", "#98a860"][k], width=2)
    d.line([(330, 0), (300, 60), (220, 130), (200, 200), (90, 214), (50, 196)], fill="#5a9ab0", width=7)
    for k in range(18):
        t = k / 17
        x, y = 100 + 240 * t, 60 + 90 * np.sin(t * 5) * (0.4 + 0.6 * t) + 40 * t
        d.ellipse([x - 4, y - 4, x + 4, y + 4], fill="#c8261c")
    d.polygon([(340, 60), (326, 30), (354, 30)], fill="#c8261c")
    d.ellipse([324, 10, 356, 42], fill="#c8261c")
    d.rectangle([2, 2, 417, 237], outline="#6a4426", width=6)
    r.hang(0.9, 0.95, 5.1, 2.65, 6.46, prints.add(sheet))
    r.box(1.6, 0.68, 3.0, 4.4, 0.74, 4.3, "#8a5f3a", kind=WOOD)
    for x in (1.7, 4.15):
        for z in (3.1, 4.05):
            r.box(x, 0, z, x + 0.12, 0.68, z + 0.12, "#6a4426")
    r.box(1.8, 0.74, 3.1, 3.4, 0.75, 4.1, "#efe3c0")
    r.ball(3.95, 1.0, 3.7, 0.2, "#4a90b8", gloss=0.2)
    r.tube(3.95, 0.74, 3.7, 0.1, 0.06, "#6a4426")
    r.tube(1.95, 0.75, 3.3, 0.09, 0.03, "#d8a04a", gloss=0.4)
    for k in range(5):  # rucksacks on their hooks
        z = 1.0 + k * 1.0
        hue = ["#c8502c", "#2f7d56", "#5470a8", "#e0a53a", "#5a4a3a"][k]
        r.box(0.0, 1.0, z, 0.34, 1.75, z + 0.55, hue)
        r.box(0.3, 1.05, z + 0.08, 0.44, 1.4, z + 0.47, hexed(hue) * 0.7)
        r.tube(0.17, 1.78, z - 0.02, 0.12, 0.6, ["#e0a53a", "#5470a8", "#c8502c"][k % 3], axis=2)
    r.goods(5.7, 6.0, 0.6, 5.8, [0.1, 0.5, 0.9, 1.3, 1.7, 2.1], BOOKS + ["#efe3c0", "#efe3c0"], way="x", wide=(0.06, 0.14), board="#6a4426")
    for k in range(7):  # maps, rolled up in a barrel
        r.tube(5.1 + 0.1 * (k % 3), 0.3, 5.5 + 0.09 * (k // 3), 0.045, 0.75 + 0.12 * (k % 4), "#efe3c0")
    r.tube(5.2, 0, 5.6, 0.26, 0.6, "#8a4a2c")
    r.box(0.9, 0, 5.3, 2.4, 0.9, 6.2, "#d8803c")
    r.box(1.1, 0.9, 5.4, 2.2, 1.05, 6.1, "#d8803c")
    return r


def atelier():
    """The lion's own: code on one screen, a song on the other."""
    r = Room("atelier", 7.0, 3.6, 7.0, wall="#3a3548", floor="#8a5f3a", ceiling="#2a2634", day=0.3, gloss=0.08)
    r.tone = 0.5
    r.parts[0][13] = WOOD
    for x, z in ((1.5, 1.8), (5.5, 1.8), (1.8, 4.6), (5.4, 4.6)):
        pendant(r, x, z, 2.7, "#ffcf9a", 26)
    r.box(0.3, 3.3, 6.8, 6.7, 3.36, 6.98, "#ffffff", ("#ff8a4a", 3.5))
    r.box(1.9, 0.72, 5.6, 5.4, 0.78, 6.5, "#6a4426", kind=WOOD)
    for x in (2.0, 5.2):
        r.box(x, 0, 5.7, x + 0.1, 0.72, 6.4, "#23262b")
    code = Image.new("RGB", (260, 150), "#12141c")
    d = ImageDraw.Draw(code)
    for k in range(13):
        x = 12 + 16 * ((k * 7) % 4)
        for j in range(1 + (k * 5) % 4):
            long = 18 + (k * 31 + j * 17) % 46
            d.rectangle([x, 10 + k * 10, x + long, 15 + k * 10], fill=["#ff8a2a", "#7ab4ff", "#8fe0a0", "#e9e6dc", "#c792ea"][(k + j * 2) % 5])
            x += long + 8
    wave = Image.new("RGB", (260, 150), "#1a1424")
    d = ImageDraw.Draw(wave)
    for k in range(4):
        for x in range(8, 252, 4):
            high = 4 + 13 * abs(np.sin(x * 0.11 + k * 1.7) * np.sin(x * 0.031 + k))
            d.rectangle([x, 22 + k * 35 - high, x + 2, 22 + k * 35 + high], fill=["#ffb020", "#ff5fae", "#46e0ff", "#8fe0a0"][k])
    for k, screen in enumerate((code, wave)):
        x = 2.25 + k * 1.5
        r.box(x - 0.04, 1.02, 6.2, x + 1.34, 1.84, 6.26, "#17181b")
        r.hang(x, 1.06, x + 1.3, 1.8, 6.19, prints.add(screen), 1.6)
        r.box(x + 0.6, 0.78, 6.22, x + 0.7, 1.02, 6.3, "#17181b")
    r.box(2.6, 0.78, 5.75, 4.3, 0.84, 6.0, "#f4f2ea")
    for k in range(17):
        r.box(2.64 + k * 0.095, 0.84, 5.75, 2.67 + k * 0.095, 0.855, 5.9, "#17181b")
    r.box(3.3, 0.45, 4.6, 3.9, 0.55, 5.2, "#c8502c")
    r.box(3.3, 0.6, 4.5, 3.9, 1.3, 4.58, "#c8502c")
    r.tube(3.6, 0, 4.9, 0.04, 0.45, "#c4cace")
    # Two guitars, an amplifier, records on the wall
    for x, hue in ((0.75, "#c8782c"), (6.2, "#a8281c")):
        r.tube(x, 0.45, 6.55, 0.28, 0.1, hue, axis=2, gloss=0.3)
        r.tube(x, 0.82, 6.55, 0.2, 0.1, hue, axis=2, gloss=0.3)
        r.box(x - 0.035, 0.9, 6.52, x + 0.035, 1.75, 6.56, "#3a2416")
        r.box(x - 0.06, 1.75, 6.52, x + 0.06, 1.95, 6.56, "#3a2416")
    r.box(5.7, 0, 3.4, 6.6, 0.75, 3.9, "#23262b")
    r.box(5.75, 0.08, 3.38, 6.55, 0.6, 3.4, "#5a5248")
    for k in range(6):
        r.hang(0.6 + k * 0.98, 2.35, 1.35 + k * 0.98, 3.1, 6.98, prints.poster(100 + k, 90, 90))
    r.box(0.1, 0, 1.4, 1.0, 0.42, 3.6, "#5470a8")
    r.box(0.02, 0, 1.4, 0.24, 0.85, 3.6, "#5470a8")
    r.box(0.3, 0.44, 1.6, 0.42, 0.82, 2.1, "#ffb020")
    plant(r, 0.6, 4.4, 1.8, "#c8502c")
    plant(r, 6.4, 1.0, 1.7, "#c8502c")
    return r


def laundry():
    """Open all night, warm in winter."""
    r = Room("laundry", 5.6, 3.0, 6.0, wall="#eef2f4", floor="#cfd6d8", tile=0.4, gloss=0.2)
    for z in (0.9, 2.8, 4.7):
        r.lamp(1.0, z, 4.6, z + 0.14, 13, "#f2faff")
    for k in range(5):  # the big ones along the back, two high
        for j in range(2):
            x, y = 0.4 + k * 0.98, j * 1.05
            r.box(x, y, 5.2, x + 0.94, y + 1.02, 6.0, "#f4f6f6")
            r.tube(x + 0.47, y + 0.5, 5.14, 0.34, 0.06, "#8a949a", axis=2)
            r.tube(x + 0.47, y + 0.5, 5.12, 0.28, 0.06, "#2a3a48", axis=2, gloss=0.4)
            r.box(x + 0.1, y + 0.88, 5.18, x + 0.84, y + 0.97, 5.2, "#1b5be0")
            if (k + j) % 2:
                for n in range(4):
                    r.ball(x + 0.36 + n * 0.08, y + 0.4 + 0.05 * (n % 2), 5.13, 0.06, SWEETS[(k * 3 + n) % 10])
    for side in (-1, 1):
        for k in range(4):
            z = 1.0 + k * 1.0
            x0, x1 = (0, 0.75) if side < 0 else (4.85, 5.6)
            r.box(x0, 0, z, x1, 1.0, z + 0.94, "#e4e9ea")
            face = x1 if side < 0 else x0 - 0.05
            r.tube(face, 0.5, z + 0.47, 0.3, 0.05, "#8a949a", axis=0)
            r.tube(face - side * 0.02, 0.5, z + 0.47, 0.24, 0.05, "#2a3a48", axis=0, gloss=0.4)
    r.box(1.9, 0.4, 2.2, 3.7, 0.46, 3.6, "#c98f52", kind=WOOD)
    for x in (2.0, 3.5):
        r.box(x, 0, 2.3, x + 0.1, 0.4, 3.5, "#8a8f94")
    r.box(2.2, 0.46, 2.5, 2.8, 0.76, 2.95, "#4aa0c8")
    r.box(2.24, 0.76, 2.54, 2.76, 0.84, 2.9, "#ffffff")
    r.hang(0.9, 2.2, 4.7, 2.85, 5.18, prints.text(["自助洗衣 24H", "洗 60・烘 10 元／6 分"], 50, "#ffffff", "#1b5be0"), 0.9)
    return r


def breakfast():
    """What gets a town out of bed."""
    r = Room("breakfast", 5.4, 3.0, 5.5, wall="#f0ead8", floor="#b0a898", tile=0.3, gloss=0.12)
    for z in (1.0, 3.2):
        r.lamp(0.8, z, 2.2, z + 0.14, 14, "#fff4dc")
        r.lamp(3.2, z, 4.6, z + 0.14, 14, "#fff4dc")
    # The griddle by the street, eggs on it
    r.box(0.15, 0, 0.4, 2.6, 0.84, 1.3, "#c4cace", gloss=0.3)
    r.box(0.25, 0.84, 0.45, 2.0, 0.88, 1.25, "#3a3a3c", gloss=0.2)
    for k in range(4):
        x, z = 0.5 + (k % 2) * 0.62, 0.65 + (k // 2) * 0.36
        r.tube(x, 0.88, z, 0.17, 0.012, ["#f0d48a", "#ffffff"][k % 2])
        if k % 2:
            r.tube(x, 0.892, z, 0.06, 0.02, "#ff9a1c")
    r.box(1.7, 0.88, 0.6, 1.95, 0.93, 1.1, "#e8b86a")
    r.tube(2.2, 0.84, 0.7, 0.05, 0.24, "#c8261c")
    r.tube(2.35, 0.84, 0.72, 0.05, 0.24, "#f6c61e")
    r.tube(2.48, 0.84, 0.95, 0.09, 0.3, "#f4f2ea")
    r.box(0.2, 1.9, 0.5, 2.5, 2.25, 1.2, "#b9bfc4", gloss=0.35)
    menu = prints.text(["原味蛋餅 30", "鐵板麵 50", "大冰奶 25"], 60, "#7a1c14", "#ffe37a")
    r.hang(2.5, 1.85, 5.2, 2.75, 5.46, menu, 0.35)
    r.box(3.4, 0, 4.7, 5.2, 0.95, 5.4, "#f4f2ea")
    r.box(3.5, 0.95, 4.8, 4.1, 1.5, 5.2, "#c4cace", gloss=0.4)
    r.box(0.2, 0, 4.7, 1.2, 1.8, 5.4, "#dfe6ea")
    r.box(0.26, 0.3, 4.68, 1.14, 1.7, 4.7, "#dff0ff", ("#cfe8ff", 0.5))
    for x, z in ((3.7, 1.5), (1.5, 3.1), (3.7, 3.3)):
        r.table(x, z, 1.1, 0.7, 0.74, "#e9e4d4", "#8a8f94")
        for a in (-0.3, 0.3):
            for b in (-0.55, 0.55):
                r.stool(x + a, z + b, "#1b5be0" if x > 3 else "#c8261c")
        r.tube(x - 0.3, 0.74, z, 0.05, 0.17, "#3a2416")
        r.tube(x + 0.2, 0.74, z - 0.1, 0.045, 0.16, "#d8b48a")
        r.tube(x, 0.74, z + 0.1, 0.13, 0.02, "#ffffff")
    for k in range(3):
        r.hang(1.4 + k * 1.1, 1.3, 2.2 + k * 1.1, 2.3, 0, prints.poster(110 + k), 0.0, 1)
    return r


def flowers():
    r = Room("flowers", 5.2, 3.1, 6.0, wall="#dfe6d8", floor="#8a857a", tile=0.4, gloss=0.1)
    for z in (1.0, 3.0, 5.0):
        r.lamp(1.4, z, 3.8, z + 0.14, 16, "#fff8ec")
    hues = ["#e8402c", "#ff9ab8", "#ffd84a", "#ffffff", "#c23a8a", "#ff8a2a", "#b08aff"]

    def bucket(x, y, z, hue):
        r.tube(x, y, z, 0.13, 0.3, ["#8a8f94", "#5f7f6a", "#3a3f45"][int(z * 3) % 3])
        for k in range(9):
            a = k * 2.4
            s = 0.05 * np.sqrt(k)
            r.ball(x + s * np.cos(a), y + 0.52 + 0.05 * (k % 3), z + s * np.sin(a), 0.055, hue)
        for k in range(4):
            a = k * 1.6 + 0.4
            r.ball(x + 0.1 * np.cos(a), y + 0.4, z + 0.1 * np.sin(a), 0.08, "#3f7a3a")

    n = 0
    for step in range(3):
        for side in (-1, 1):
            x = 0.25 + step * 0.36
            x = x if side < 0 else 5.2 - x
            for k in range(9):
                bucket(x, 0.75 - step * 0.35, 0.7 + k * 0.5, hues[n % 7])
                n += 1 if k % 2 else 0
            n += 2
        for side in (-1, 1):
            a, b = (0.05 + step * 0.36, 0.45 + step * 0.36)
            a, b = (a, b) if side < 0 else (5.2 - b, 5.2 - a)
            r.box(a, 0, 0.45, b, 0.73 - step * 0.35, 5.0, "#8a5f3a", kind=WOOD)
    r.box(1.5, 0, 4.6, 3.7, 0.95, 5.2, "#f2efe8")
    r.box(1.45, 0.95, 4.55, 3.75, 1.0, 5.25, "#8a5f3a", kind=WOOD)
    for k in range(3):
        bucket(1.8 + k * 0.7, 1.0, 4.9, hues[(k * 2 + 1) % 7])
    r.hang(1.4, 2.0, 3.8, 2.65, 5.96, prints.text(["花束・盆栽・開幕花籃"], 48, "#2f5a3a", "#fbf8ee"), 0.4)
    for k in range(7):
        x = 0.8 + k * 0.6
        r.tube(x, 2.5, 2.0 + 0.4 * (k % 3), 0.008, 0.6, "#23262b")
        for j in range(6):
            a = j * 1.05
            r.ball(x + 0.12 * np.cos(a), 2.42 - 0.04 * (j % 2), 2.0 + 0.4 * (k % 3) + 0.12 * np.sin(a), 0.09, "#4a8a44")
    return r


rooms = [
    *(store, tea, noodles, claws, garage, pharmacy, books, salon, hardware, records),
    *(living, altar, bedroom, kitchen, office, meeting, lobby, classroom, cafe, hall),
    *(clinic, workshop, filmset, den, atelier, laundry, breakfast, flowers),
]


# --- Light ------------------------------------------------------------------------
def tree(lo, hi):
    """Boxes around boxes, so that a ray looks at few of them."""
    nodes, order = [], []

    def grow(ids):
        me = len(nodes)
        a, b = lo[ids].min(0), hi[ids].max(0)
        nodes.append([*a, *b, 0, 0, 0])
        if len(ids) <= 3:
            nodes[me][6:] = [-1, len(order), len(ids)]
            order.extend(ids)
            return me
        middle = (lo[ids] + hi[ids]) / 2
        axis = np.ptp(middle, 0).argmax()
        ids = ids[np.argsort(middle[:, axis], kind="stable")]
        half = len(ids) // 2
        grow(ids[:half])
        nodes[me][6] = grow(ids[half:])
        return me

    grow(np.arange(len(lo)))
    return np.array(nodes), np.array(order)


@njit(fastmath=True, cache=True)
def crosses(p, o, d, best):
    """Where a ray meets one thing: how far, and which way that spot looks."""
    shape = int(p[0])
    if shape == 0:
        near, far, side, sign = -1e9, 1e9, 0, 1.0
        for k in range(3):
            if abs(d[k]) < 1e-9:
                if o[k] < p[1 + k] or o[k] > p[4 + k]:
                    return best, -1, 0.0
                continue
            a, b = (p[1 + k] - o[k]) / d[k], (p[4 + k] - o[k]) / d[k]
            s = -1.0
            if a > b:
                a, b, s = b, a, 1.0
            if a > near:
                near, side, sign = a, k, s
            far = min(far, b)
        if near < far and 1e-4 < near < best:
            return near, side, sign
        return best, -1, 0.0
    if shape == 4:
        r = (p[4] - p[1]) / 2
        b = c = 0.0
        for k in range(3):
            m = o[k] - p[1 + k] - r
            b += m * d[k]
            c += m * m
        q = b * b - c + r * r
        if q < 0:
            return best, -1, 0.0
        t = -b - np.sqrt(q)
        return (t, 3, 0.0) if 1e-4 < t < best else (best, -1, 0.0)
    axis = shape - 1
    i, j = (axis + 1) % 3, (axis + 2) % 3
    r = (p[4 + i] - p[1 + i]) / 2
    mi, mj = o[i] - p[1 + i] - r, o[j] - p[1 + j] - r
    a = d[i] * d[i] + d[j] * d[j]
    found, kind = best, -1
    if a > 1e-12:
        b = mi * d[i] + mj * d[j]
        q = b * b - a * (mi * mi + mj * mj - r * r)
        if q > 0:
            t = (-b - np.sqrt(q)) / a
            y = o[axis] + t * d[axis]
            if 1e-4 < t < found and p[1 + axis] < y < p[4 + axis]:
                found, kind = t, 4 + axis
    if abs(d[axis]) > 1e-9:
        for end, sign in ((p[4 + axis], 1.0), (p[1 + axis], -1.0)):
            if d[axis] * sign > 0:
                continue
            t = (end - o[axis]) / d[axis]
            x, y = mi + t * d[i], mj + t * d[j]
            if 1e-4 < t < found and x * x + y * y < r * r:
                return t, axis, sign
    return found, kind, 0.0


@njit(fastmath=True, cache=True)
def trace(nodes, order, parts, o, d, best, stack):
    hit, side, sign = -1, -1, 0.0
    top = 0
    stack[0] = 0
    while top >= 0:
        n = int(stack[top])
        top -= 1
        node = nodes[n]
        near, far = 0.0, best
        for k in range(3):
            v = d[k] if abs(d[k]) > 1e-9 else 1e-9
            a, b = (node[k] - o[k]) / v, (node[3 + k] - o[k]) / v
            if a > b:
                a, b = b, a
            near, far = max(near, a), min(far, b)
        if near > far:
            continue
        if node[6] < 0:
            for q in range(int(node[7]), int(node[7] + node[8])):
                k = order[q]
                t, s, g = crosses(parts[k], o, d, best)
                if s >= 0:
                    best, hit, side, sign = t, k, s, g
        else:
            stack[top + 1] = n + 1
            stack[top + 2] = node[6]
            top += 2
    return best, hit, side, sign


@njit(fastmath=True, cache=True)
def noise(x, y):
    n = np.sin(x * 127.1 + y * 311.7) * 43758.5453
    return n - np.floor(n)


@njit(fastmath=True, cache=True)
def dye(p, spot, side, sheet, out):
    """The colour of a spot of a thing."""
    kind = int(p[13])
    for k in range(3):
        out[k] = p[7 + k]
    if kind == 0 or kind == 6:
        return
    u, v = (spot[2], spot[1]) if side == 0 else (spot[0], spot[2]) if side == 1 else (spot[0], spot[1])
    if kind == 1:
        s = p[14]
        a, b = u / s - np.floor(u / s), v / s - np.floor(v / s)
        w = 0.006 / s
        m = 0.62 if min(a, 1 - a) < w or min(b, 1 - b) < w else 0.92 + 0.1 * noise(np.floor(u / s), np.floor(v / s))
        for k in range(3):
            out[k] *= m
    elif kind == 2:
        a, b = (v, u) if side == 1 else (u, v)
        row = np.floor(b / 0.12)
        shade = 0.72 + 0.35 * noise(row, np.floor(a / 1.3 + row * 0.37))
        shade *= 0.93 + 0.07 * np.sin(b * 260 + 3 * np.sin(a * 5 + row))
        if b / 0.12 - row < 0.04:
            shade *= 0.6
        for k in range(3):
            out[k] *= shade
    elif kind == 3:
        # A label around it, some writing on the label
        high = (spot[1] - p[2]) / max(p[5] - p[2], 1e-3)
        low = 0.16 + 0.2 * p[17]
        if low < high < low + 0.42:
            line = high * 22 + p[17] * 5
            written = line - np.floor(line) < 0.4 and noise(np.floor(line), np.floor(u * 90)) > 0.4 and low + 0.06 < high < low + 0.34
            for k in range(3):
                out[k] = p[14 + k] * (0.35 if written else 1.0)
    elif kind == 5:
        a = (spot[0] - p[1]) / (p[4] - p[1]) if side == 2 else (spot[2] - p[3]) / (p[6] - p[3])
        if side == 0 and spot[0] > 1:
            a = 1 - a  # on the right wall one reads the other way
        b = (p[5] - spot[1]) / (p[5] - p[2])
        x = min(int(p[14] + min(max(a, 0.0), 0.9999) * p[16]), sheet.shape[1] - 1)
        y = min(int(p[15] + min(max(b, 0.0), 0.9999) * p[17]), sheet.shape[0] - 1)
        for k in range(3):
            out[k] = sheet[y, x, k]


@njit(parallel=True, fastmath=True, cache=True)
def paint(parts, nodes, order, lamps, sheet, w, h, day, wide, high, paths, light, albedo, guide):
    ex, ey, ez = w / 2, h * 0.5, -EYE * w
    power = 0.0
    weights = np.empty(len(lamps))
    for k in range(len(lamps)):
        q = lamps[k]
        weights[k] = (q[2] - q[0]) * (q[3] - q[1]) * (q[5] + q[6] + q[7])
        power += weights[k]
    for row in prange(high):
        np.random.seed(row * 977 + 13)
        stack = np.empty(64)
        o, d, n, c = np.empty(3), np.empty(3), np.empty(3), np.empty(3)
        for col in range(wide):
            total = np.zeros(3)
            for s in range(paths):
                x = (col + 0.5) / wide * w
                y = (1 - (row + 0.5) / high) * h
                o[0], o[1], o[2] = ex, ey, ez
                d[0], d[1], d[2] = x - ex, y - ey, -ez
                long = np.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2)
                for k in range(3):
                    d[k] /= long
                    o[k] += d[k] * long * 0.999
                share = np.ones(3)
                straight = True
                mirrored = 0
                for bounce in range(6):
                    t, hit, side, sign = trace(nodes, order, parts, o, d, 1e9, stack)
                    if hit < 0:
                        if bounce > 0:
                            for k in range(3):
                                total[k] += share[k] * day * (0.8, 0.95, 1.15)[k] * (1.0 if d[1] > -0.1 else 0.45)
                        elif s == 0:
                            for k in range(3):
                                albedo[row, col, k] = 1.0
                        break
                    p = parts[hit]
                    for k in range(3):
                        o[k] += d[k] * t
                        n[k] = 0.0
                    if side < 3:
                        n[side] = sign
                    elif side == 3:
                        r = (p[4] - p[1]) / 2
                        for k in range(3):
                            n[k] = (o[k] - p[1 + k] - r) / r
                    else:
                        axis = side - 4
                        for m in ((axis + 1) % 3, (axis + 2) % 3):
                            r = (p[4 + m] - p[1 + m]) / 2
                            n[m] = (o[m] - p[1 + m] - r) / r
                    dye(p, o, side, sheet, c)
                    glows = p[10] + p[11] + p[12] > 0
                    if bounce == mirrored and s == 0:
                        for k in range(3):
                            albedo[row, col, k] = max(c[k], 0.02) if bounce == 0 else albedo[row, col, k]
                            if bounce == 0:
                                guide[row, col, k] = n[k]
                        if bounce == 0:
                            guide[row, col, 3] = o[2]
                            guide[row, col, 4] = hit
                    if glows and (straight or int(p[13]) in (3, 5) or p[4] - p[1] < 0.6):
                        # What a lamp gives was counted at the spot before
                        for k in range(3):
                            g = p[10 + k] * (c[k] if int(p[13]) in (3, 5) else 1.0)
                            total[k] += share[k] * min(g, 8.0 if bounce == 0 else 2.0)
                    # Some of it is mirrored
                    dn = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]
                    shiny = p[18]
                    if int(p[13]) == 6:
                        shiny = 1.0
                    chance = shiny * (0.12 + 0.88 * (1 - abs(dn)) ** 4) if shiny < 1 else 0.92
                    if shiny > 0 and np.random.random() < chance:
                        blur = 0.0 if shiny == 1.0 else 0.06
                        for k in range(3):
                            d[k] = d[k] - 2 * dn * n[k] + blur * (np.random.random() - 0.5)
                        long2 = np.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2)
                        for k in range(3):
                            d[k] /= long2
                            o[k] += n[k] * 1e-4
                        straight = True
                        if bounce == mirrored:
                            mirrored += 1
                        continue
                    for k in range(3):
                        share[k] *= c[k]
                        o[k] += n[k] * 1e-4
                    # One lamp, the stronger the sooner
                    if power > 0:
                        pick = np.random.random() * power
                        k = 0
                        while k < len(lamps) - 1 and pick > weights[k]:
                            pick -= weights[k]
                            k += 1
                        q = lamps[k]
                        lx, lz = q[0] + (q[2] - q[0]) * np.random.random(), q[1] + (q[3] - q[1]) * np.random.random()
                        vx, vy, vz = lx - o[0], q[4] - o[1], lz - o[2]
                        far2 = vx * vx + vy * vy + vz * vz
                        far = np.sqrt(far2)
                        vx, vy, vz = vx / far, vy / far, vz / far
                        a = n[0] * vx + n[1] * vy + n[2] * vz
                        if a > 0 and vy > 0:
                            e = np.empty(3)
                            e[0], e[1], e[2] = vx, vy, vz
                            _, block, _, _ = trace(nodes, order, parts, o, e, far - 0.02, stack)
                            if block < 0:
                                area = (q[2] - q[0]) * (q[3] - q[1])
                                g = a * vy / max(far2, 0.04) / np.pi * area * power / weights[k]
                                for m in range(3):
                                    total[m] += min(share[m] * q[5 + m] * g, 12.0)
                    straight = False
                    # Off it goes, anywhere above the surface
                    u, v = 2 * np.pi * np.random.random(), np.random.random()
                    z = 1 - 2 * np.random.random()
                    r = np.sqrt(max(1 - z * z, 0.0))
                    d[0], d[1], d[2] = n[0] + r * np.cos(u) * 0.999, n[1] + r * np.sin(u) * 0.999, n[2] + z * 0.999
                    long2 = np.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2) + 1e-9
                    for k in range(3):
                        d[k] /= long2
                    if bounce > 2:
                        live = min(max(share[0], share[1], share[2]), 0.95)
                        if np.random.random() > live:
                            break
                        for k in range(3):
                            share[k] /= live
            for k in range(3):
                light[row, col, k] = total[k] / paths / albedo[row, col, k]


@njit(parallel=True, fastmath=True, cache=True)
def calm(light, guide, step, out):
    """Evens out what is only chance, within one and the same surface."""
    high, wide, _ = light.shape
    kernel = (0.0625, 0.25, 0.375, 0.25, 0.0625)
    for y in prange(high):
        for x in range(wide):
            total, much = np.zeros(3), 0.0
            for j in range(5):
                for i in range(5):
                    a, b = y + (j - 2) * step, x + (i - 2) * step
                    if a < 0 or b < 0 or a >= high or b >= wide:
                        continue
                    same = 1.0
                    for k in range(3):
                        same -= 0.5 * (guide[y, x, k] - guide[a, b, k]) ** 2
                    if same < 0.9 or abs(guide[y, x, 3] - guide[a, b, 3]) > 0.12 * step + 0.05:
                        continue
                    diff = 0.0
                    for k in range(3):
                        p, q = light[y, x, k], light[a, b, k]
                        diff += abs(p - q) / (p + q + 0.05)
                    weight = kernel[i] * kernel[j] * np.exp(-diff * 2.2)
                    much += weight
                    for k in range(3):
                        total[k] += weight * light[a, b, k]
            for k in range(3):
                out[y, x, k] = total[k] / max(much, 1e-9)


def show(make, paths):
    room = make()
    parts = np.array(room.parts, float)
    nodes, order = tree(parts[:, 1:4] - 1e-5, parts[:, 4:7] + 1e-5)
    s = np.asarray(prints.sheet, float) / 255
    sheet = np.where(s < 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
    size = (HIGH * TWICE, WIDE * TWICE)
    light, albedo, guide = np.zeros((*size, 3)), np.ones((*size, 3)), np.zeros((*size, 5))
    lamps = np.array(room.lamps, float)
    paint(parts, nodes, order, lamps, sheet, room.w, room.h, room.day, size[1], size[0], paths, light, albedo, guide)
    for step in (1, 2, 4, 2):
        out = np.empty_like(light)
        calm(light, guide, step, out)
        light = out
    c = light * albedo
    c = c.reshape(HIGH, TWICE, WIDE, TWICE, 3)
    # As bright as the others, whatever hangs from its ceiling
    middle = np.percentile(c @ np.array([0.2126, 0.7152, 0.0722]), 70)
    c = c * (0.42 * room.tone / middle)
    c = c / (1 + 0.28 * c)
    c = np.clip(c.mean((1, 3)) * 1.1, 0, 1)
    c = np.where(c < 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    return (c * 255 + 0.5).astype(np.uint8), len(parts)


if __name__ == "__main__":
    paths = int(sys.argv[1]) if len(sys.argv) > 1 else 28
    names = sys.argv[2:]
    if names:
        made = [show(make, paths)[0] for make in rooms if make.__name__ in names]
        Image.fromarray(np.concatenate(made)).save("rooms-try.png")
    else:
        made = []
        for make in rooms:
            picture, count = show(make, paths)
            print(make.__name__, count, flush=True)
            made.append(picture)
        rows = [np.concatenate(made[k : k + 4], 1) for k in range(0, len(made), 4)]
        whole = Image.fromarray(np.concatenate(rows))
        whole.save(OUT, quality=82, method=6)
        print(whole.size, os.path.getsize(OUT))
