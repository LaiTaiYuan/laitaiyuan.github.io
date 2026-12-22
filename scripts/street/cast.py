"""Who stands where on the street, and which of their parts move together."""

import math

from shops import SHOPS

# animal: shop, place in the shop, turn (positive looks to the viewer's right)
PLACES = {
    "cat": (0, (-0.5, -0.62, 0.0), 0.16),
    "beaver": (1, (0.02, 0.12, 0.055), -0.02),
    "parrot": (2, (-0.76, -0.26, 0.392), 0.24),
    "raccoon": (3, (-0.22, -0.62, 0.0), -0.12),
}

# Which bone each part hangs on: the head turns, wings and tails swing
BONES = ("body", "head", "arm", "tail")
HANGS = {"head": "head", "glasses": "head", "tail": "tail", "wing_r": "arm", "arms": "arm"}
# After the animals' bones come the four shops, which pop up one by one, and
# the things on the street that turn
FLOORS = 1 + len(PLACES) * len(BONES)
MACHINES = {"reel": FLOORS + 4, "pin": FLOORS + 5, "earth": FLOORS + 6}
# Mark for things that turn: they keep their plain colour and are lit live
FREE = 255


def stand(animal):
    """Place and turn on the street (x, y, z, angle) of an animal."""
    shop, (x, y, z), turn = PLACES[animal]
    sx, lean = SHOPS[shop]
    c, s = math.cos(lean), math.sin(lean)
    return sx + c * x - s * y, s * x + c * y, z, lean + turn
