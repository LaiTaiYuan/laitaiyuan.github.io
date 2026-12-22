"""Makes the toolbox street for the homepage.

    python scripts/street/build.py [--draft] [--size 2048]

Sculpts the four animals and the trees, builds the shops, bakes daylight and
lamplight in Cycles, and writes src/street/: one packed model and two
textures each for the set and its cast. What it needs is in requirements.txt;
the site itself needs none of that.
"""

import argparse
import importlib
import math
import os
import pickle
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ["PYTHONPATH"] = HERE + os.pathsep + os.environ.get("PYTHONPATH", "")

ANIMALS = ("cat", "beaver", "parrot", "raccoon")

# Triangles for each sculpted part
BUDGET = {"head": 7200, "glasses": 1400, "torso": 2700, "legs": 1500, "shoes": 1200, "arm_r": 1400, "arm_l": 1400, "arms": 2300,
          "wing_r": 1500, "wing_l": 1300, "tail": 1000, "bag": 600}
LEAVES = {"left": 1500, "gap": 1400, "tall": 2200, "right": 700, "hedge_a": 700, "hedge_b": 700, "hedge_c": 1300, "hedge_d": 900}


def turned_by(angles):
    """Rotation matrix for Blender's XYZ angles."""
    import numpy as np

    (a, b, c), out = angles, np.eye(3)
    for angle, (i, j) in ((a, (1, 2)), (b, (2, 0)), (c, (0, 1))):
        m = np.eye(3)
        m[i, i] = m[j, j] = math.cos(angle)
        m[i, j], m[j, i] = -math.sin(angle), math.sin(angle)
        out = m @ out
    return out


def frame(animal):
    """Rest pose: rotation and place of an animal and of its head."""
    import numpy as np

    from cast import stand

    m = importlib.import_module(animal)
    x, y, z, angle = stand(animal)
    body = turned_by((0, 0, angle)), np.array([x, y, z])
    turn = body[0] @ turned_by(getattr(m, "HEAD_TURN", (0, 0, 0)))
    return m, body, (turn, body[0] @ np.array(m.HEAD_AT) + body[1])


def combed(animal, part, m, points, normals):
    """Which way the fur lies, in the part's own space."""
    import numpy as np

    if part == "head":
        way = points - np.array([0, -0.46, -0.06])
        way /= np.linalg.norm(way, axis=1)[:, None]
        way[:, 2] -= 0.35 * (points[:, 2] < 0.2)
    elif part == "tail" and hasattr(m, "TAIL"):
        path = np.array(m.TAIL)
        near = np.argmin(np.linalg.norm(points[:, None] - (path[:-1] + path[1:]) / 2, axis=2), axis=1)
        way = (path[1:] - path[:-1])[near]
    elif part in ("arm_r", "arm_l", "wing_r", "wing_l"):
        k = "R" if part.endswith("r") else "L"
        way = np.broadcast_to(np.array(getattr(m, k + "_H")) - np.array(getattr(m, k + "_E")), points.shape)
    elif part == "arms":
        way = np.broadcast_to(np.array(m.WRIST) - np.array(m.ELBOW), points.shape).copy()
        way[:, 0] *= np.sign(points[:, 0])
    else:
        way = np.broadcast_to(np.array([0.0, 0.0, -1.0]), points.shape)
    way = way - normals * np.einsum("ij,ij->i", way, normals)[:, None]
    return way / (np.linalg.norm(way, axis=1)[:, None] + 1e-6)


def gather(draft, cache):
    """Everything on the street as two soups: the set and the cast."""
    import bpy
    import numpy as np

    import preview
    import props
    import shops
    import stage
    from bake import Soup, corner_normals
    from cast import BONES, FLOORS, FREE, HANGS, MACHINES, PLACES
    from forge import cast
    from greens import TRUNKS

    preview.reset()
    set_, crew = Soup(), Soup()
    halos, lights = [], []
    materials = []

    def pieces(soup, bone, **extra):
        """Moves all of Blender's current objects into a soup."""
        for obj in list(bpy.context.scene.objects):
            if obj.type != "MESH":
                continue
            data, facts = obj.data, stage.NOTES[obj.name]
            data.calc_loop_triangles()
            n, m = len(data.vertices), len(data.loop_triangles)
            co, tri = np.empty(n * 3), np.empty(m * 3, np.int32)
            data.vertices.foreach_get("co", co)
            data.loop_triangles.foreach_get("vertices", tri)
            place = np.array(obj.matrix_world)
            co = co.reshape(-1, 3) @ place[:3, :3].T + place[:3, 3]
            grain = np.empty(n * 3, np.float32)
            data.attributes["grain"].data.foreach_get("vector", grain)
            rib = np.zeros(n, np.float32)
            if "rib" in data.attributes:
                data.attributes["rib"].data.foreach_get("value", rib)
            source, normals, faces = corner_normals(co, tri.reshape(-1, 3))
            mat = data.materials[0]
            if mat not in materials:
                materials.append(mat)
            shop = facts["shop"]
            low = co[:, 2].min()
            sway = facts.get("sway", 0.0) * np.clip((co[source, 2] - low) / 0.4, 0, 1)
            if facts.get("sway") and "leaf" in obj.name:
                sway = facts["sway"] * (0.25 + 0.75 * np.linalg.norm(co[source] - co[0], axis=1) / (np.linalg.norm(co - co[0], axis=1).max() + 1e-6))
            # Small things get more room, or their few texels take on the
            # colours of whatever lies beside them
            across = np.sort(np.ptp(grain.reshape(-1, 3), axis=0))[1]
            dense = facts.get("dense", 1.0) * min(max(0.035 / max(across, 1e-6), 1.0), 3.0)
            hung = bone
            if facts.get("machine"):
                hung = MACHINES[facts["machine"]]
            elif bone == 0 and shop >= 0:
                hung = FLOORS + shop
            soup.add(co[source], normals, faces,
                     {"grain": grain.reshape(-1, 3)[source], "rib": rib[source], "sway": sway, "thing": len(soup.points)},
                     {"material": materials.index(mat), "dense": dense, "bone": hung, "whole": float("machine" in facts), "shop": shop, "gloss": mat.get("gloss", 0.2),
                      "cue": facts.get("idea", FREE if facts.get("free") else 0), "thin": float(facts.get("thin", False)), "sdf": -1.0, **extra})
            if "halo" in facts:
                size, colour, *near = facts["halo"]
                halos.append([*co.mean(0), size, *(int(colour[i:i + 2], 16) for i in (1, 3, 5)), shop, hung, *(near or [0.5])])
            if "light" in facts:
                lights.append((*co.mean(0), *facts["light"]))
            bpy.data.objects.remove(obj)

    # The set, with the trunks of its trees
    shops.build()
    stage.at(0, 0, 0, 0, shop=-1)
    bark = stage.wood("#8a5a38", "#54331d", "z")
    for a, b, c, r in TRUNKS:
        stage.pipe([a, b, c], [r * 1.25, r, r * 0.7], bark, 10, smooth=3, dense=0.8)
    pieces(set_, 0)

    # Sculpture
    jobs = [(a, p, 0.0075 if draft else 0.0048, BUDGET[p]) for a in ANIMALS for p in importlib.import_module(a).PARTS]
    jobs += [("greens", p, 0.02, LEAVES[p]) for p in LEAVES]
    parts = []
    for job, (name, points, normals, faces, colour) in zip(jobs, cast(jobs, cache=cache)):
        animal = job[0]
        parts.append((animal, name))
        here = {"sdf": float(len(parts) - 1), "material": -1.0, "gloss": 0.1}
        if animal == "greens":
            set_.add(points, normals, faces, {"local": points, "tint": colour[:, :3], "fur": colour[:, 3], "comb": combed(animal, name, None, points, normals), "sway": 0.25 * np.clip(points[:, 2] / 2, 0, 1),
                      "thing": len(set_.points)},
                     {**here, "dense": 0.62, "bone": 0.0, "shop": -1.0})
            continue
        m, body, head = frame(animal)
        turn, move = head if HANGS.get(name) == "head" else body
        shop = PLACES[animal][0]
        bone = 1 + shop * len(BONES) + BONES.index(HANGS.get(name, "body"))
        comb = combed(animal, name, m, points, normals)
        crew.add(points @ turn.T + move, normals @ turn.T, faces,
                 {"local": points, "tint": colour[:, :3], "fur": colour[:, 3], "comb": comb @ turn.T, "shine": colour[:, 4], "thing": len(crew.points)},
                 {**here, "dense": 1.3 if name == "head" else 1.0, "bone": bone, "shop": shop})

    # What the animals hold
    from mathutils import Matrix
    for animal in ANIMALS:
        m, (turn, move), _ = frame(animal)
        shop = PLACES[animal][0]
        full = np.eye(4)
        full[:3, :3], full[:3, 3] = turn, move
        stage.Yard.place, stage.Yard.shop = Matrix(full), shop
        first = 1 + shop * len(BONES)
        if animal == "cat":
            props.camcorder()
        elif animal == "raccoon":
            props.walking_map()
        elif animal == "parrot":
            tip = turn.T @ (np.array(shops.IDEA) - move)
            props.pointer(m.GRIP, tuple(tip))
        pieces(crew, first + (BONES.index("arm") if animal == "parrot" else 0))
    return set_.close(), crew.close(), parts, materials, halos, lights


def cameras(turns, rises, spots, far):
    """Places visitors look from: the street turns a little, never right round."""
    out = []
    for x in spots:
        for t in turns:
            for r in rises:
                a, b = math.radians(t), math.radians(r)
                out.append((x + far * math.sin(a), -far * math.cos(a), 1.0 + far * math.tan(b)))
    return out


def trim(soup, keep):
    """A soup of the kept triangles only, without stray points."""
    import numpy as np

    faces = soup.faces[keep]
    used, new = np.unique(faces, return_inverse=True)
    out = type(soup)()
    out.points, out.normals, out.faces = soup.points[used], soup.normals[used], new.reshape(-1, 3)
    out.corner = {k: v[used] for k, v in soup.corner.items()}
    out.face = {k: v[keep] for k, v in soup.face.items()}
    return out


def beside(soup, seen):
    """Adds the sculpted triangles next to the seen ones: a leaf or a paw
    that just comes out of a wall shows less than its own middle."""
    import numpy as np

    _, spot = np.unique(np.round(soup.points, 5), axis=0, return_inverse=True)
    corners = spot.ravel()[soup.faces]
    near = np.zeros(corners.max() + 1, bool)
    near[corners[seen]] = True
    return seen | (near[corners].any(1) & (soup.face["sdf"] >= 0))


def only_seen(soups):
    """Leaves out what nobody can see: backs, undersides, what stands behind
    walls. Returns the seen and the unseen part of each soup."""
    import numpy as np

    from bake import seen_from

    set_, crew = soups
    desk = cameras(range(-30, 31, 10), (2, 12, 24), (0,), 16)
    phone = cameras((-22, -8, 8, 22), (3, 12, 22), (-3.75, -1.25, 1.25, 3.75), 12)
    # Leaves and the awning are looked at from both sides, turning things all round
    keep = (set_.face["thin"] > 0) | (set_.face["whole"] > 0)
    keep |= beside(set_, seen_from(desk + phone, set_.points, set_.faces))
    around = cameras(range(-60, 61, 15), (-4, 8, 24), (-3.75, -1.25, 1.25, 3.75), 12)
    wide = cameras(range(-96, 97, 16), (-6, 10, 28), (-3.75, -1.25, 1.25, 3.75), 12)
    seen = np.zeros(len(crew.faces), bool)
    for bone in np.unique(crew.face["bone"]):
        own = crew.face["bone"] == bone
        part = trim(crew, own)
        seen[own] = beside(part, seen_from(wide if (bone - 1) % 4 == 1 else around, part.points, part.faces))
    return (trim(set_, keep), trim(crew, seen)), (trim(set_, ~keep), trim(crew, ~seen))


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("--draft", action="store_true", help="small and noisy, for trying things out")
    ask.add_argument("--size", type=int, default=2048)
    ask.add_argument("--samples", type=int, default=20)
    ask.add_argument("--out", default=os.path.join(HERE, "..", "..", "src", "street"))
    ask.add_argument("--work", default=os.path.join(HERE, ".work"), help="folder for results in between")
    ask.add_argument("--start", choices=("gather", "unwrap", "light", "pack"), default="gather", help="first step to do again")
    opt = ask.parse_args()
    if opt.draft:
        opt.size, opt.samples = opt.size // 2, min(opt.samples, 8)
    os.makedirs(opt.work, exist_ok=True)
    steps = ("gather", "unwrap", "light", "pack")

    def step(name, work):
        """Does a step, or reads what it gave last time."""
        path = os.path.join(opt.work, name + ".pkl")
        if steps.index(name) < steps.index(opt.start):
            with open(path, "rb") as f:
                return pickle.load(f)
        began = time.time()
        result = work()
        with open(path, "wb") as f:
            pickle.dump(result, f)
        print("%s: %.0fs" % (name, time.time() - began), flush=True)
        return result

    def first():
        set_, crew, parts, materials, halos, lights = gather(opt.draft, os.path.join(opt.work, "clay"))
        print("  set %d triangles, cast %d" % (len(set_.faces), len(crew.faces)), flush=True)
        seen, rest = only_seen((set_, crew))
        print("  seen: set %d, cast %d" % tuple(len(s.faces) for s in seen), flush=True)
        return seen, rest, parts, [m["recipe"] for m in materials], halos, lights

    def second():
        from bake import unwrap

        sheets = []
        for name, soup in zip(("set", "cast"), seen):
            source, uv, faces, texels = unwrap(soup.points, soup.normals, soup.faces, soup.corner["thing"], soup.face["dense"], opt.size)
            soup.points, soup.normals, soup.faces = soup.points[source], soup.normals[source], faces
            soup.corner = {k: v[source] for k, v in soup.corner.items()}
            soup.uv, soup.across = uv, opt.size / texels
            sheets.append((name, soup))
        return sheets

    def third():
        import ast

        import light
        import preview
        import stage

        if opt.start != "gather":
            preview.reset()
            stage.at(0, 0)
        return light.shine_on(sheets, rest, parts, [stage.again(ast.literal_eval(r)) for r in recipes], lights, opt.size, opt.samples)

    seen, rest, parts, recipes, halos, lights = step("gather", first)
    sheets = step("unwrap", second)
    pictures = step("light", third)
    import pack

    os.makedirs(opt.out, exist_ok=True)
    pack.write(opt.out, sheets, pictures, halos)


if __name__ == "__main__":
    main()
