"""What the animals hold. Built in each animal's own space and moved with it."""

import math

from mathutils import Matrix

from stage import CHART, Yard, block, chart, folded, globe, glow, pipe, plain, rounded, turned, wood


def camcorder():
    """The cat's: lens towards the viewer, screen folded out, tape running."""
    keep = Yard.place.copy()
    Yard.place = keep @ Matrix.Translation((0.135, -0.42, 0.885)) @ Matrix.Rotation(-0.16, 4, "Z") @ Matrix.Rotation(-0.05, 4, "X")
    body, black, trim = plain("#3a4150", 0.55, 0.3), plain("#1b1f29", 0.5, 0.2), plain("#aeb7c6", 0.85, 0.3)
    lie = (math.pi / 2, 0, 0)
    block((0.125, 0.25, 0.14), (0, 0.03, 0), body, 0.018, segments=2, name="camera", dense=1.4)
    block((0.133, 0.12, 0.05), (0, 0.06, -0.02), black, 0.01, dense=1.3)
    block((0.1, 0.05, 0.11), (0, 0.17, 0.0), black, 0.012)
    # Lens, hood and glass
    turned(rounded(0.066, 0.045, 0.012), (0, -0.12, 0.005), black, 24, lie, dense=1.4)
    turned(rounded(0.06, 0.05, 0.008), (0, -0.15, 0.005), body, 24, lie, dense=1.4)
    turned([(0.05, 0), (0.074, 0), (0.08, 0.05), (0.079, 0.058), (0.07, 0.058), (0.064, 0.012), (0.05, 0.004)], (0, -0.17, 0.005), black, 24, lie, dense=1.4)
    turned([(0.049, 0), (0.054, 0), (0.054, 0.012), (0.049, 0.012)], (0, -0.186, 0.005), trim, 24, lie, dense=1.4)
    turned([(0, 0.0), (0.05, 0.0), (0.046, 0.012), (0.03, 0.022), (0, 0.027)], (0, -0.172, 0.005), plain("#1d3f86", 1.0, 0.0, 0.0), 24, lie, name="glass", dense=1.4)
    turned(rounded(0.02, 0.004, 0.002, 1), (0, -0.199, 0.006), plain("#0b1430", 1.0, 0.0, 0.0), 16, lie, name="glass", dense=1.4)
    # Handle with a fluffy microphone, lamp that says it is running
    pipe([(0, 0.13, 0.06), (0, 0.125, 0.125), (0, 0.02, 0.135), (0, -0.05, 0.125), (0, -0.06, 0.06)], 0.014, black, 8, smooth=3)
    turned(rounded(0.03, 0.07, 0.028, 4), (0.0, -0.085, 0.158), plain("#2c3140", 0.05, 0.0), 14, lie, name="mic")
    globe(0.0125, (-0.042, -0.095, 0.056), glow("#ff3b30", 6.0), 10, name="rec", lamp=1.0, halo=(0.12, "#ff4a3a"))
    # Screen on its hinge
    block((0.012, 0.13, 0.095), (0.078, 0.02, 0.02), black, 0.005)
    turned(rounded(0.012, 0.03, 0.004), (-0.066, 0.07, 0.03), trim, 10, (0, math.pi / 2, 0))
    Yard.place = keep


def walking_map():
    """The raccoon's: unfolded between both paws."""
    keep = Yard.place.copy()
    Yard.place = keep @ Matrix.Translation((-0.015, -0.44, 0.785)) @ Matrix.Rotation(-0.2, 4, "X") @ Matrix.Rotation(-0.04, 4, "Y")
    folded(*CHART, 0.016, (0, 0, 0), chart(), dense=1.7)
    Yard.place = keep


def pointer(a, b):
    """The cockatoo's: from the wing to the board."""
    t = tuple(a[i] + (b[i] - a[i]) * 0.9 for i in range(3))
    s = tuple(a[i] - (b[i] - a[i]) * 0.02 for i in range(3))
    pipe([s, t], [0.0135, 0.008], wood("#7a4a2a", "#4c2a16"), 8, name="stick")
    globe(0.017, t, plain("#ff5a36", 0.7, 0.0), 10, name="tip")
