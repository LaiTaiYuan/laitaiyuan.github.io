"""Lights the street and writes the light into its textures: one picture by
the evening sun and sky, one by its own lamps."""

import math

import bpy
import numpy as np

import preview
from bake import denoise, mesh, picture, shine, spread, texels
from forge import tint

SUN = ((48, 0, -40), 3.9, 0.22, (1, 0.8, 0.58))
RIM = ((-62, 0, 30), 3.4, 0.4, (0.4, 0.58, 1))
SKY = ((0.10, 0.15, 0.36), 0.7)
LAMP = (1, 0.72, 0.42)
# What of an animal is no higher than this over the spot it stands on is feet
FEET = 0.15


def _sculpted(name, albedo, normal):
    """Material that reads colour and relief worked out from the sculpture."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    colour, relief, turn = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeNormalMap")
    colour.image, relief.image = picture(name + "-albedo", albedo, False), picture(name + "-normal", normal * 0.5 + 0.5)
    turn.space = "OBJECT"
    links.new(colour.outputs[0], bsdf.inputs["Base Color"])
    links.new(relief.outputs[0], turn.inputs["Color"])
    links.new(turn.outputs[0], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.8
    return mat


def _surface(soup, parts, size):
    """Colour and normal of every texel that belongs to a sculpture."""
    from build import frame
    from cast import HANGS

    tri, weight, sure = texels(soup.uv, soup.faces, size)
    filled = tri >= 0
    albedo, normal = np.zeros((size, size, 3), np.float32), np.zeros((size, size, 3), np.float32)
    corners = soup.faces[tri[filled]]
    w = weight[filled]
    n = np.einsum("ij,ijk->ik", w, soup.normals[corners])
    normal[filled] = n / (np.linalg.norm(n, axis=1)[:, None] + 1e-9)
    sculpture = np.full((size, size), -1, np.int64)
    sculpture[filled] = soup.face["sdf"][tri[filled]].astype(np.int64)
    ys, xs = np.nonzero(filled)
    local = np.einsum("ij,ijk->ik", w, soup.corner["local"][corners])
    here = [i for i in range(len(parts)) if (sculpture == i).any()]
    picks = [sculpture[filled] == i for i in here]
    for i, pick, (colour, normals) in zip(here, picks, tint([(*parts[i], local[pick]) for i, pick in zip(here, picks)])):
        animal, part = parts[i]
        turn = np.eye(3)
        if animal != "greens":
            _, body, head = frame(animal)
            turn = (head if HANGS.get(part) == "head" else body)[0]
        albedo[ys[pick], xs[pick]] = np.clip(colour, 0, 1)
        normal[ys[pick], xs[pick]] = normals @ turn.T
    return tri, sure, sculpture, albedo, spread(filled)(normal)


def _sun(turn, power, size, colour):
    data = bpy.data.lights.new("sun", "SUN")
    data.energy, data.angle, data.color = power, size, colour
    obj = bpy.data.objects.new("sun", data)
    obj.rotation_euler = [math.radians(a) for a in turn]
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _feet(soup):
    """Which triangles are the feet of an animal."""
    from cast import BONES, PLACES

    high = soup.points[soup.faces].mean(1)[:, 2]
    feet = np.zeros(len(soup.faces), bool)
    for shop, (_, _, z), _ in PLACES.values():
        feet |= (soup.face["bone"] == 1 + shop * len(BONES)) & (high < z + FEET)
    return feet


def treads(stood, free, soup, size):
    """How much of its light the set keeps where feet stand on it, 0 to 1:
    from its light with them and without."""
    from cast import PLACES, stand

    tri, weight, _ = texels(soup.uv, soup.faces, size)
    spot = np.einsum("...i,...ij->...j", weight.astype(np.float32), soup.points[soup.faces[tri]].astype(np.float32))
    away = np.min([np.linalg.norm(spot - np.array(stand(a)[:3], np.float32), axis=-1) for a in PLACES], 0)
    near = np.clip((0.62 - away) / 0.2, 0, 1) * (tri >= 0)
    # A little more than that, or the noise in both would leave marks too
    kept = np.clip(1.05 * (stood.sum(-1) + 1e-4) / (free.sum(-1) + 1e-4), 0, 1)
    return 1 - (1 - kept) * near


def shine_on(sheets, rests, parts, materials, lights, size, samples):
    """{name: (daylight, lamplight, treads)}, rows x columns x 3, row 0 at
    v = 0. The set is lit as if the animals had no feet: they hop, and then
    the dark spots under them have to go. `treads` brings these back."""
    from build import ANIMALS, frame
    from cast import FREE

    glows = {i: m.get("glow", 0.0) for i, m in enumerate(materials)}
    whole, footless = [], []

    def put(name, soup, palette, uv=None):
        slots = soup.face["material"].astype(int)
        slots = np.where(slots < 0, len(palette) - 1, slots)
        relief = {k: soup.corner[k] for k in ("grain", "rib") if k in soup.corner}
        tints = np.concatenate([soup.corner["tint"], np.ones((len(soup.points), 1))], 1).astype(np.float32).ravel()

        def made(name, keep):
            obj = mesh(name, soup.points, soup.normals, soup.faces[keep], uv, palette, slots[keep], relief)
            obj.data.attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", tints)
            return obj

        obj = made(name, slice(None))
        if name.startswith("cast"):
            whole.append(obj)
            footless.append(made(name + "-footless", ~_feet(soup)))
        return obj

    ready = []
    for name, soup in sheets:
        tri, sure, sculpture, albedo, normal = _surface(soup, parts, size)
        obj = put(name, soup, [m.copy() for m in materials] + [_sculpted("sculpted-" + name, albedo, normal)], soup.uv)
        ready.append((name, soup, obj, tri, spread(sure), sculpture, albedo, normal, soup.face["material"].astype(int)))
    for name, soup in zip(("set-rest", "cast-rest"), rests):
        put(name, soup, list(materials) + [preview.tinted()])
    from mathutils import Matrix
    for animal in ANIMALS:
        m, _, (turn, move) = frame(animal)
        for side in (1, -1):
            ball = preview.eyeball((0, 0, 0), m.EYE_R * 0.99, m.IRIS, (0, 0), m.IRIS_R)
            full = np.eye(4)
            full[:3, :3], full[:3, 3] = turn, turn @ np.array([m.EYE[0] * side, m.EYE[1], m.EYE[2]]) + move
            ball.matrix_world = Matrix(full)

    scene = bpy.context.scene
    scene.cycles.max_bounces, scene.cycles.diffuse_bounces = 4, 4
    scene.cycles.use_denoising = False
    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    scene.world = world
    back = world.node_tree.nodes["Background"]
    back.inputs[0].default_value = (*SKY[0], 1)
    suns = [_sun(*SUN), _sun(*RIM)]
    lamps = []
    for x, y, z, power, soft in lights:
        data = bpy.data.lights.new("lamp", "POINT")
        data.energy, data.shadow_soft_size, data.color = power, soft, LAMP
        obj = bpy.data.objects.new("lamp", data)
        obj.location = (x, y, z - 0.09)
        scene.collection.objects.link(obj)
        lamps.append(obj)

    def switch(day):
        back.inputs[1].default_value = SKY[1] if day else 0.0
        for o in suns:
            o.hide_render = not day
        for o in lamps:
            o.hide_render = day
        for m in bpy.data.materials:
            if m.get("glow"):
                m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.0 if day else m["glow"]

    def stand_up(feet):
        for o in whole:
            o.hide_render = not feet
        for o in footless:
            o.hide_render = feet

    switch(True)
    stand_up(True)
    colours, results = {}, {}
    for name, _, obj, _, fill, sculpture, albedo, _, _ in ready:
        colours[name] = np.where((sculpture >= 0)[..., None], albedo, fill(shine(obj, size, "albedo", 4)))

    def lit(obj, fill, normal):
        return np.maximum(denoise(fill(shine(obj, size, "light", samples)), np.full_like(normal, 0.8), normal), 0)

    for day in (True, False):
        switch(day)
        for name, _, obj, _, fill, _, _, normal, _ in ready:
            stand_up(name != "set")
            results[name, day] = lit(obj, fill, normal)
    switch(True)
    stand_up(True)
    marks = {name: treads(lit(obj, fill, normal), results[name, True], soup, size) for name, soup, obj, _, fill, _, _, normal, _ in ready if name == "set"}
    out = {}
    for name, soup, _, tri, _, _, _, _, slots in ready:
        filled = tri >= 0
        day, night = colours[name] * results[name, True], colours[name] * results[name, False]
        # Lamps and screens shine by themselves
        slot = np.full(tri.shape, -1)
        slot[filled] = slots[tri[filled]]
        for i, power in glows.items():
            if power:
                c = materials[i].node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value
                night[slot == i] = np.array(c[:3]) * power
        # What turns is lit live, from its plain colour
        free = np.zeros(tri.shape, bool)
        free[filled] = soup.face["cue"][tri[filled]] == FREE
        day[free], night[free] = colours[name][free], 0
        fill = spread(filled)
        out[name] = (fill(day).astype(np.float32), fill(night).astype(np.float32), fill(marks[name]).astype(np.float32) if name in marks else None)
    return out
