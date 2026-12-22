"""Carpentry for the street's set: bevelled blocks, pipes, turned pieces and
leaves in Blender, plus the painted wood, metal and cloth they are made of.

Same axes as the animals: z up, fronts face -y, one animal is 1.5 tall.
"""

import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from clay import rgb

chance = random.Random(7)

# What the browser needs to know about each object, by name
NOTES = {}


def note(obj, **facts):
    NOTES.setdefault(obj.name, {}).update(facts)
    return obj


# --- Materials ------------------------------------------------------------------
def _nodes(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    return mat, tree.nodes, tree.links, tree.nodes["Principled BSDF"]


def _math(nodes, links, kind, a, b=None, clamp=False):
    n = nodes.new("ShaderNodeMath")
    n.operation, n.use_clamp = kind, clamp
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            links.new(v, n.inputs[i])
    return n.outputs[0]


def _mix(nodes, links, fac, a, b, kind="MIX"):
    n = nodes.new("ShaderNodeMix")
    n.data_type, n.blend_type = "RGBA", kind
    for socket, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
        if hasattr(v, "is_linked"):
            links.new(v, socket)
        elif isinstance(v, (int, float)):
            socket.default_value = v
        else:
            socket.default_value = (*v, 1)
    return n.outputs[2]


def _ramp(nodes, links, v, lo, hi):
    n = nodes.new("ShaderNodeMapRange")
    n.interpolation_type = "SMOOTHSTEP"
    links.new(v, n.inputs[0])
    n.inputs[1].default_value, n.inputs[2].default_value = lo, hi
    return n.outputs[0]


def _grain(nodes, links, axis, stretch, scale, detail=4.0):
    co = nodes.new("ShaderNodeAttribute")
    co.attribute_name = "grain"
    maps = nodes.new("ShaderNodeMapping")
    links.new(co.outputs["Vector"], maps.inputs[0])
    size = [1.0, 1.0, 1.0]
    size["xyz".index(axis)] = 1.0 / stretch
    maps.inputs["Scale"].default_value = size
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = scale, detail
    links.new(maps.outputs[0], noise.inputs["Vector"])
    return noise.outputs[0]


def _edges(nodes, links, size=0.035):
    """Worn edges (1 on convex corners) and dirty corners (1 in crevices)."""
    out = nodes.new("ShaderNodeAmbientOcclusion")
    out.inside, out.samples = True, 8
    out.inputs["Distance"].default_value = size
    into = nodes.new("ShaderNodeAmbientOcclusion")
    into.samples = 8
    into.inputs["Distance"].default_value = size * 3
    worn = _ramp(nodes, links, out.outputs["AO"], 0.86, 0.5)
    dirt = _ramp(nodes, links, into.outputs["AO"], 0.75, 0.15)
    return worn, dirt


_made = {}


def again(recipe):
    """The material with this recipe, as kept by an earlier run."""
    kind, *how = recipe
    return {"paint": paint, "wood": wood, "plain": plain, "leaf": leafy, "glow": glow, "marking": marking, "earth": earth, "chart": chart}[kind](*how)


def paint(colour, wear=0.5, axis="z", gloss=0.25, streak=0.22):
    """Painted timber: brushed streaks, pale edges, dirt in the corners."""
    key = ("paint", colour, wear, axis, gloss, streak)
    if key in _made:
        return _made[key]
    mat, nodes, links, bsdf = _nodes("paint " + colour)
    c = np.array(rgb(colour))
    streaks = _grain(nodes, links, axis, 14.0, 26.0)
    clouds = _grain(nodes, links, axis, 1.0, 3.0, 2.0)
    tone = _mix(nodes, links, _ramp(nodes, links, streaks, 0.35, 0.68), tuple(c * (1 - streak)), tuple(np.minimum(c * (1 + streak) + 0.012, 1)))
    tone = _mix(nodes, links, _math(nodes, links, "MULTIPLY", _ramp(nodes, links, clouds, 0.4, 0.75), 0.3), tone, tuple(c * 0.72))
    worn, dirt = _edges(nodes, links)
    rough = _math(nodes, links, "MULTIPLY", worn, _ramp(nodes, links, clouds, 0.3, 0.6))
    tone = _mix(nodes, links, _math(nodes, links, "MULTIPLY", rough, wear), tone, tuple(np.minimum(c * 1.5 + 0.12, 1)))
    tone = _mix(nodes, links, _math(nodes, links, "MULTIPLY", dirt, 0.5), tone, tuple(c * 0.3))
    links.new(tone, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.6
    mat["gloss"] = gloss
    mat["recipe"] = repr(key)
    _made[key] = mat
    return mat


def wood(colour, dark, axis="x", gloss=0.2, scale=9.0):
    """Bare timber with grain along an axis."""
    key = ("wood", colour, dark, axis, gloss, scale)
    if key in _made:
        return _made[key]
    mat, nodes, links, bsdf = _nodes("wood " + colour)
    c, d = np.array(rgb(colour)), np.array(rgb(dark))
    broad = _grain(nodes, links, axis, 9.0, scale, 3.0)
    fine = _grain(nodes, links, axis, 22.0, scale * 5, 3.0)
    ring = _math(nodes, links, "SINE", _math(nodes, links, "MULTIPLY", broad, 46.0))
    t = _math(nodes, links, "ADD", _math(nodes, links, "MULTIPLY", _ramp(nodes, links, ring, -0.2, 1.0), 0.45),
              _math(nodes, links, "MULTIPLY", _ramp(nodes, links, fine, 0.45, 0.75), 0.4))
    tone = _mix(nodes, links, t, tuple(c), tuple(d))
    worn, dirt = _edges(nodes, links)
    tone = _mix(nodes, links, _math(nodes, links, "MULTIPLY", worn, 0.45), tone, tuple(np.minimum(c * 1.45 + 0.03, 1)))
    tone = _mix(nodes, links, _math(nodes, links, "MULTIPLY", dirt, 0.6), tone, tuple(d * 0.35))
    links.new(tone, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.65
    mat["gloss"] = gloss
    mat["recipe"] = repr(key)
    _made[key] = mat
    return mat


def plain(colour, gloss=0.4, wear=0.25, speck=0.08):
    """Plastic, metal, card, clay: even colour with a little life in it."""
    key = ("plain", colour, gloss, wear, speck)
    if key in _made:
        return _made[key]
    mat, nodes, links, bsdf = _nodes("plain " + colour)
    c = np.array(rgb(colour))
    clouds = _grain(nodes, links, "z", 1.0, 11.0, 4.0)
    tone = _mix(nodes, links, _ramp(nodes, links, clouds, 0.35, 0.7), tuple(c * (1 - speck)), tuple(np.minimum(c * (1 + speck), 1)))
    worn, dirt = _edges(nodes, links, 0.025)
    tone = _mix(nodes, links, _math(nodes, links, "MULTIPLY", worn, wear), tone, tuple(np.minimum(c * 1.5 + 0.08, 1)))
    tone = _mix(nodes, links, _math(nodes, links, "MULTIPLY", dirt, 0.35), tone, tuple(c * 0.35))
    links.new(tone, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.5
    mat["gloss"] = gloss
    mat["recipe"] = repr(key)
    _made[key] = mat
    return mat


def marking(colour):
    """Paint on the road. It has no thickness, so light goes right past it."""
    key = ("marking", colour)
    if key in _made:
        return _made[key]
    mat, nodes, links, bsdf = _nodes("marking " + colour)
    bsdf.inputs["Base Color"].default_value = (*rgb(colour), 1)
    ray, clear, both = nodes.new("ShaderNodeLightPath"), nodes.new("ShaderNodeBsdfTransparent"), nodes.new("ShaderNodeMixShader")
    links.new(ray.outputs["Is Camera Ray"], both.inputs[0])
    links.new(clear.outputs[0], both.inputs[1])
    links.new(bsdf.outputs[0], both.inputs[2])
    links.new(both.outputs[0], nodes["Material Output"].inputs["Surface"])
    mat["gloss"] = 0.15
    mat["recipe"] = repr(key)
    _made[key] = mat
    return mat


def leafy(colour, light):
    """Leaves: a pale midrib side and a light that shines through."""
    key = ("leaf", colour, light)
    if key in _made:
        return _made[key]
    mat, nodes, links, bsdf = _nodes("leaf " + colour)
    co = nodes.new("ShaderNodeAttribute")
    co.attribute_name = "rib"
    clouds = _grain(nodes, links, "z", 1.0, 6.0, 2.0)
    tone = _mix(nodes, links, _ramp(nodes, links, clouds, 0.35, 0.7), rgb(colour), tuple(np.array(rgb(colour)) * 0.7 + np.array(rgb(light)) * 0.3))
    tone = _mix(nodes, links, _ramp(nodes, links, co.outputs["Fac"], 0.45, 1.0), tone, rgb(light))
    # Half of the light that falls on a leaf comes out on the other side
    front, back, both = nodes.new("ShaderNodeBsdfDiffuse"), nodes.new("ShaderNodeBsdfTranslucent"), nodes.new("ShaderNodeMixShader")
    both.inputs[0].default_value = 0.45
    for i, n in enumerate((front, back)):
        links.new(tone, n.inputs["Color"])
        links.new(n.outputs[0], both.inputs[i + 1])
    links.new(both.outputs[0], nodes["Material Output"].inputs["Surface"])
    mat["gloss"] = 0.45
    mat["recipe"] = repr(key)
    _made[key] = mat
    return mat


def earth():
    """The world as a schoolroom globe, Taiwan marked in red. Coastlines:
    Natural Earth (public domain), thinned out."""
    key = ("earth",)
    if key in _made:
        return _made[key]
    import json
    import os

    from PIL import Image, ImageDraw, ImageFilter

    mat, nodes, links, bsdf = _nodes("earth")
    w, h = 2048, 1024
    chart = Image.new("RGB", (w, h), (58, 150, 232))
    draw = ImageDraw.Draw(chart)

    def spot(lon, lat, lap=0):
        # Seen from outside, east to the right, Asia to the front
        return (((0.75 - (lon - 112) / 360) + lap) * w, (0.5 - lat / 180) * h)

    for step in range(-60, 90, 30):
        draw.line([spot(-180, step, -1), spot(180, step, 2)], fill=(96, 176, 242), width=5)
    for lon in range(-180, 180, 30):
        for lap in (-1, 0, 1):
            draw.line([spot(lon, -90, lap), spot(lon, 90, lap)], fill=(96, 176, 242), width=5)
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "land.json")) as f:
        for shape in json.load(f):
            ring = list(zip(shape[::2], shape[1::2]))
            cold = sum(lat for _, lat in ring) / len(ring) < -62
            for lap in (-1, 0, 1):
                draw.polygon([spot(lon, lat, lap) for lon, lat in ring], fill=(236, 244, 250) if cold else (112, 190, 96), outline=(236, 224, 176) if not cold else None, width=5)
    x, y = spot(121, 23.8)
    draw.ellipse((x - 17, y - 17, x + 17, y + 17), fill=(255, 74, 52), outline=(255, 255, 255), width=5)
    chart = chart.filter(ImageFilter.GaussianBlur(1.5))
    image = bpy.data.images.new("earth", w, h)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = np.asarray(chart, np.float32)[::-1] / 255
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    look, here, way = nodes.new("ShaderNodeTexEnvironment"), nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeVectorMath")
    look.image, here.attribute_name, way.operation = image, "grain", "NORMALIZE"
    links.new(here.outputs["Vector"], way.inputs[0])
    links.new(way.outputs[0], look.inputs["Vector"])
    links.new(look.outputs[0], bsdf.inputs["Base Color"])
    mat["gloss"] = 0.85
    mat["recipe"] = repr(key)
    _made[key] = mat
    return mat


CHART = (0.48, 0.36)


def chart():
    """A walking map: woods and hills, a river, roads, and a dashed route
    that ends at a red pin."""
    key = ("chart",)
    if key in _made:
        return _made[key]
    from PIL import Image, ImageDraw

    mat, nodes, links, bsdf = _nodes("chart")
    w, h = 1920, 1440
    page = Image.new("RGB", (w, h), (251, 245, 228))
    draw = ImageDraw.Draw(page)
    spot = lambda x, y: (x * w, y * h)

    def way(points, width, colour, dash=None):
        path = [spot(*p[:2]) for p in curve([(*q, 0) for q in points], 40)]
        far = 0.0
        for (ax, ay), (bx, by) in zip(path, path[1:]):
            if dash is None or far % sum(dash) < dash[0]:
                r = width / 2
                draw.line([(ax, ay), (bx, by)], fill=colour, width=width)
                draw.ellipse((bx - r, by - r, bx + r, by + r), fill=colour)
            far += math.hypot(bx - ax, by - ay)

    def patch(points, colour):
        draw.polygon([spot(*p[:2]) for p in curve([(*q, 0) for q in points], 12, True)], fill=colour)

    draw.rounded_rectangle((64, 64, w - 64, h - 64), 30, fill=(190, 224, 140))
    patch([(0.04, 0.05), (0.3, 0.05), (0.36, 0.2), (0.24, 0.34), (0.04, 0.4)], (128, 194, 104))
    patch([(0.6, 0.62), (0.8, 0.56), (0.965, 0.62), (0.965, 0.95), (0.7, 0.95), (0.56, 0.82)], (128, 194, 104))
    for k, colour in ((1.0, (232, 214, 138)), (0.68, (240, 196, 112)), (0.36, (252, 240, 214))):
        patch([(0.76 + k * a, 0.27 + k * b) for a, b in ((-0.17, 0.02), (-0.08, -0.15), (0.09, -0.16), (0.18, -0.02), (0.1, 0.15), (-0.08, 0.17))], colour)
    river = [(0.42, 0.045), (0.47, 0.22), (0.4, 0.42), (0.47, 0.6), (0.4, 0.78), (0.43, 0.955)]
    way(river, 150, (78, 164, 230))
    way(river, 112, (126, 204, 248))
    road = [(0.045, 0.6), (0.2, 0.54), (0.42, 0.5), (0.6, 0.52), (0.8, 0.46), (0.955, 0.5)]
    way(road, 66, (222, 168, 72))
    way(road, 46, (255, 222, 118))
    way([(0.2, 0.54), (0.22, 0.72), (0.18, 0.955)], 34, (255, 252, 240))
    for x, y in ((0.1, 0.16), (0.19, 0.12), (0.15, 0.27), (0.26, 0.22), (0.7, 0.72), (0.8, 0.68), (0.9, 0.76), (0.76, 0.86), (0.88, 0.89)):
        a, b = spot(x, y)
        draw.rectangle((a - 7, b + 26, a + 7, b + 58), fill=(120, 82, 52))
        draw.polygon([(a - 44, b + 32), (a, b - 62), (a + 44, b + 32)], fill=(50, 138, 82))
    route = [(0.12, 0.8), (0.27, 0.66), (0.34, 0.5), (0.52, 0.42), (0.6, 0.3), (0.74, 0.28)]
    way(route, 34, (236, 66, 44), (74, 58))
    a, b = spot(*route[0])
    draw.ellipse((a - 52, b - 52, a + 52, b + 52), fill=(236, 66, 44))
    draw.ellipse((a - 26, b - 26, a + 26, b + 26), fill=(255, 255, 255))
    a, b = spot(*route[-1])
    draw.polygon([(a - 88, b - 142), (a + 88, b - 142), (a, b + 14)], fill=(236, 66, 44))
    draw.ellipse((a - 98, b - 262, a + 98, b - 66), fill=(236, 66, 44))
    draw.ellipse((a - 40, b - 204, a + 40, b - 124), fill=(255, 255, 255))
    page = page.resize((w // 2, h // 2), Image.LANCZOS)
    image = bpy.data.images.new("chart", w // 2, h // 2)
    rgba = np.ones((h // 2, w // 2, 4), np.float32)
    rgba[..., :3] = np.asarray(page, np.float32)[::-1] / 255
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    look, here = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeAttribute")
    apart, together = nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeCombineXYZ")
    look.image, look.extension, here.attribute_name = image, "EXTEND", "grain"
    links.new(here.outputs["Vector"], apart.inputs[0])
    for i, side, size in ((0, "X", CHART[0]), (1, "Z", CHART[1])):
        links.new(_math(nodes, links, "ADD", _math(nodes, links, "DIVIDE", apart.outputs[side], size), 0.5), together.inputs[i])
    links.new(together.outputs[0], look.inputs["Vector"])
    links.new(look.outputs[0], bsdf.inputs["Base Color"])
    mat["gloss"] = 0.25
    mat["recipe"] = repr(key)
    _made[key] = mat
    return mat


def glow(colour, strength=6.0):
    key = ("glow", colour, strength)
    if key in _made:
        return _made[key]
    mat, nodes, links, bsdf = _nodes("glow " + colour)
    bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)
    bsdf.inputs["Emission Color"].default_value = (*rgb(colour), 1)
    bsdf.inputs["Emission Strength"].default_value = strength
    mat["gloss"] = 0.3
    mat["glow"] = strength
    mat["recipe"] = repr(key)
    _made[key] = mat
    return mat


# --- Pieces ---------------------------------------------------------------------
class Yard:
    """Where the next pieces go: a place, a turn and a common note."""

    place = Matrix.Identity(4)
    shop = -1
    also = {}  # facts for every piece until taken back


def at(x, y, z=0.0, turn=0.0, shop=None):
    Yard.place = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z")
    if shop is not None:
        Yard.shop = shop


def _object(name, bm, mat, place, dense=1.0, joined=False, **facts):
    mesh = bpy.data.meshes.new(name)
    # Its own coordinates, shifted at random: no two boards share a grain,
    # but for the pieces of something that looks like one
    grain = bm.verts.layers.float_vector.new("grain")
    printed = mat and mat.name in ("earth", "chart")
    shift = Vector([0.0 if printed else chance.uniform(-9, 9) for _ in range(3)]) * (not joined)
    for v in bm.verts:
        v[grain] = v.co + shift
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        mesh.materials.append(mat)
    obj.matrix_world = Yard.place @ place
    note(obj, **{"shop": Yard.shop, "dense": dense, **Yard.also, **facts})
    return obj


def _pose(where, turn):
    m = Matrix.Translation(where)
    if turn:
        m = m @ Matrix.Rotation(turn[2], 4, "Z") @ Matrix.Rotation(turn[1], 4, "Y") @ Matrix.Rotation(turn[0], 4, "X")
    return m


def block(size, where, mat, bevel=0.012, turn=None, taper=None, segments=1, name="block", **facts):
    """A box by its full sizes and its middle; `taper` shrinks the top."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        k = taper if taper and v.co.z > 0 else (1.0, 1.0)
        v.co = Vector((v.co.x * size[0] * k[0], v.co.y * size[1] * k[1], v.co.z * size[2]))
    b = min(bevel, min(size) * 0.45)
    if b > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=segments, profile=0.5, affect="EDGES")
    return _object(name, bm, mat, _pose(where, turn), **facts)


def turned(profile, where, mat, sides=20, turn=None, name="turned", **facts):
    """Spins a profile of (radius, height) points about the upright."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / sides), r * math.sin(2 * math.pi * i / sides), z))
                          for i in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            corners = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            seen = []
            for v in corners:
                if v not in seen:
                    seen.append(v)
            if len(seen) > 2:
                bm.faces.new(seen)
    for end, flip in ((rings[0], True), (rings[-1], False)):
        if len(end) > 1:
            bm.faces.new(end[::-1] if flip else end)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _object(name, bm, mat, _pose(where, turn), **facts)


def rounded(r, half, edge, steps=2):
    """Profile of a drum with soft rims, for `turned`."""
    out = [(0.0, -half)]
    for i in range(steps + 1):
        a = math.pi / 2 * i / steps
        out.append((r - edge + edge * math.sin(a), -half + edge - edge * math.cos(a)))
    for i in range(steps + 1):
        a = math.pi / 2 * i / steps
        out.append((r - edge + edge * math.cos(a), half - edge + edge * math.sin(a)))
    out.append((0.0, half))
    return out


def globe(r, where, mat, sides=20, squash=1.0, name="globe", **facts):
    n = sides // 2
    profile = [(r * math.sin(math.pi * i / n), -r * squash * math.cos(math.pi * i / n)) for i in range(n + 1)]
    profile[0], profile[-1] = (0.0, profile[0][1]), (0.0, profile[-1][1])
    return turned(profile, where, mat, sides, name=name, **facts)


def curve(points, steps=4, closed=False):
    """Catmull-Rom through the points."""
    p = [Vector(q) for q in points]
    n = len(p)
    out = []
    for i in range(n if closed else n - 1):
        a = p[(i - 1) % n] if closed or i > 0 else p[0] * 2 - p[1]
        b, c = p[i], p[(i + 1) % n]
        d = p[(i + 2) % n] if closed or i + 2 < n else c * 2 - b
        for k in range(steps):
            t = k / steps
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3))
    if not closed:
        out.append(p[-1])
    return out


def pipe(points, r, mat, sides=8, smooth=0, closed=False, caps=True, level=False, name="pipe", **facts):
    """A round bar along points; r is one radius or one for each point. A
    level one never rolls, so that the pieces of a rail meet corner to corner."""
    path = curve(points, smooth, closed) if smooth else [Vector(p) for p in points]
    n = len(path)
    radius = [r] * n if isinstance(r, (int, float)) else list(np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r))
    bm = bmesh.new()
    rings = []
    side = None
    for i, p in enumerate(path):
        before = path[i - 1] if closed or i > 0 else p
        after = path[(i + 1) % n] if closed or i + 1 < n else p
        way = (after - before).normalized()
        if level:
            side = way.cross(Vector((0, 0, 1)))
        elif side is None:
            side = way.orthogonal().normalized()
        side = (side - way * side.dot(way)).normalized()
        up = way.cross(side)
        rings.append([bm.verts.new(p + (side * math.cos(2 * math.pi * k / sides) + up * math.sin(2 * math.pi * k / sides)) * radius[i])
                      for k in range(sides)])
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    if caps and not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _object(name, bm, mat, Matrix.Identity(4), **facts)


def plate(outline, thick, where, mat, bevel=0.0, turn=None, name="plate", **facts):
    """A flat shape cut from board: outline in x and z, standing upright."""
    bm = bmesh.new()
    front = [bm.verts.new((x, -thick / 2, z)) for x, z in outline]
    face = bm.faces.new(front)
    got = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, thick, 0), verts=[v for v in got["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel:
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=1, profile=0.5, affect="EDGES")
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return _object(name, bm, mat, _pose(where, turn), **facts)


def sheet(outline, where, mat, holes=(), name="sheet", **facts):
    """A flat shape lying down, seen from above only: outline in x and y,
    without what lies in one of the holes (x from, x to, y from, y to)."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((x, y, 0)) for x, y in outline])
    for hole in holes:
        for i, edge in enumerate(hole):
            across = Vector((1, 0, 0)) if i < 2 else Vector((0, 1, 0))
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=across * edge, plane_no=across)
    inside = [f for f in bm.faces if any(a < f.calc_center_median().x < b and c < f.calc_center_median().y < d for a, b, c, d in holes)]
    bmesh.ops.delete(bm, geom=inside, context="FACES")
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    return _object(name, bm, mat, _pose(where, None), **facts)


def folded(width, height, deep, where, mat, panels=4, thick=0.004, turn=None, name="folded", **facts):
    """An upright sheet that was folded from side to side and opened again."""
    bm = bmesh.new()
    spots = {-width / 2, width / 2}
    for i in range(1, panels):
        # Creases stay sharp because the flat parts begin right beside them
        spots.update(-width / 2 + width * i / panels + k * 0.005 for k in (-1, 0, 1))
    rows = []
    for x in sorted(spots):
        t = (x / width + 0.5) * panels
        y = deep * (abs((t + 1) % 2 - 1) * -2 + 1)
        rows.append([bm.verts.new((x, y + back, z)) for back, z in ((0, -height / 2), (0, height / 2), (thick, height / 2), (thick, -height / 2))])
    for a, b in zip(rows, rows[1:]):
        for k in range(4):
            bm.faces.new((a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _object(name, bm, mat, _pose(where, turn), **facts)


def disc(r, sides=24, sx=1.0, sz=1.0):
    return [(r * sx * math.cos(2 * math.pi * i / sides), r * sz * math.sin(2 * math.pi * i / sides)) for i in range(sides)]


def leaf(base, way, length, width, droop, mat, steps=5, fold=0.25, wavy=0.0, twist=0.0, sway=1.0):
    """A blade from `base` heading `way`, drooping, folded along its rib."""
    bm = bmesh.new()
    rib = bm.verts.layers.float.new("rib")
    way = Vector(way).normalized()
    across = way.cross(Vector((0, 0, 1)))
    across = across.normalized() if across.length > 1e-3 else Vector((1, 0, 0))
    if twist:
        across = Matrix.Rotation(twist, 3, way) @ across
    p = Vector(base)
    rows = []
    for i in range(steps + 1):
        t = i / steps
        w = width * math.sin(math.pi * min(1.0, 0.1 + 0.9 * t) ** 0.8) * (1 - 0.25 * t)
        w = max(w, 0.004) if i < steps else 0.002
        up = across.cross(way).normalized()
        lift = up * w * fold + up * wavy * width * math.sin(t * 17)
        row = [bm.verts.new(p - across * w + lift), bm.verts.new(p), bm.verts.new(p + across * w + lift)]
        for v, k in zip(row, (0.0, 1.0, 0.0)):
            v[rib] = k
        rows.append(row)
        way = (way + Vector((0, 0, -droop / steps))).normalized()
        p = p + way * (length / steps)
    for a, b in zip(rows, rows[1:]):
        for k in range(2):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    return _object("leaf", bm, mat, Matrix.Identity(4), sway=sway, thin=True)


def plant(where, leaves, length, width, mat, droop=0.9, lift=1.1, wavy=0.0, spread=0.03, sway=1.0):
    """A tuft of leaves round one stem point."""
    x, y, z = where
    for i in range(leaves):
        a = 2 * math.pi * (i * 0.382) + chance.uniform(-0.2, 0.2)
        up = lift * chance.uniform(0.7, 1.4) * (1.6 - 1.1 * i / leaves)
        way = (math.cos(a), math.sin(a), up)
        k = chance.uniform(0.8, 1.1)
        leaf((x + math.cos(a) * spread, y + math.sin(a) * spread, z), way, length * k, width * k, droop * chance.uniform(0.7, 1.2),
             mat, wavy=wavy, sway=sway)


def untangle():
    """Leaves grow round what is in their way: turns those aside that run into
    something solid and takes away the ones that find no room."""

    def shell(objects, move=Matrix.Identity(4)):
        points, faces = [], []
        for obj in objects:
            first = len(points)
            points += [obj.matrix_world @ move @ v.co for v in obj.data.vertices]
            faces += [[first + i for i in p.vertices] for p in obj.data.polygons]
        return BVHTree.FromPolygons(points, faces)

    things = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    solid = shell([o for o in things if not NOTES[o.name].get("thin")])
    for leaf_ in [o for o in things if o.name.startswith("leaf")]:
        rows = len(leaf_.data.vertices) // 3 - 1
        root = Matrix.Translation(leaf_.data.vertices[1].co)
        for i in range(13):
            turn = root @ Matrix.Rotation(0.1 * i * (-1) ** i, 4, "Z") @ root.inverted()
            # Where it leaves the pot it may touch
            if all(face // 2 <= rows * 0.34 for face, _ in shell([leaf_], turn).overlap(solid)):
                leaf_.data.transform(turn)
                break
        else:
            bpy.data.objects.remove(leaf_)


def pot(where, r, h, mat, soil=None, rim=0.02):
    turned([(0, 0), (r * 0.7, 0), (r * 0.74, 0.01), (r * 0.98, h - 0.045), (r * 1.12, h - 0.045), (r * 1.14, h - 0.01),
            (r * 1.1, h), (r * 0.94, h), (r * 0.92, h - 0.03), (0, h - 0.03)], where, mat, 20, name="pot")
