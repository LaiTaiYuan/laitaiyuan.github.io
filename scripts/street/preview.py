"""Quick look at sculpted parts under studio light (Cycles, vertex colours)."""

import math
import time

import bpy
import numpy as np


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.device = "CPU"
    c.samples = 40
    c.use_denoising = True
    c.max_bounces = 5
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    return scene


def mesh_object(name, points, normals, faces, colours=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([], [], []) if len(points) == 0 else None
    mesh.vertices.add(len(points))
    mesh.vertices.foreach_set("co", np.asarray(points, np.float32).ravel())
    mesh.loops.add(len(faces) * 3)
    mesh.loops.foreach_set("vertex_index", np.asarray(faces, np.int32).ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set("loop_start", np.arange(0, len(faces) * 3, 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    mesh.shade_smooth()
    if normals is not None:
        mesh.normals_split_custom_set_from_vertices(np.asarray(normals, np.float32))
    if colours is not None:
        layer = mesh.attributes.new("tint", "FLOAT_COLOR", "POINT")
        rgba = np.ones((len(points), 4), np.float32)
        rgba[:, :3] = colours[:, :3]
        layer.data.foreach_set("color", rgba.ravel())
        layer = mesh.attributes.new("gloss", "FLOAT", "POINT")
        layer.data.foreach_set("value", colours[:, 4].astype(np.float32))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def tinted():
    mat = bpy.data.materials.get("tinted")
    if mat:
        return mat
    mat = bpy.data.materials.new("tinted")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    tint = nodes.new("ShaderNodeAttribute")
    tint.attribute_name = "tint"
    gloss = nodes.new("ShaderNodeAttribute")
    gloss.attribute_name = "gloss"
    ramp = nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = 0.75
    ramp.inputs["To Max"].default_value = 0.12
    links.new(tint.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(gloss.outputs["Fac"], ramp.inputs["Value"])
    links.new(ramp.outputs["Result"], bsdf.inputs["Roughness"])
    bsdf.inputs["Subsurface Weight"].default_value = 0.12
    bsdf.inputs["Subsurface Radius"].default_value = (0.05, 0.02, 0.012)
    return mat


def solid(name, colour, rough=0.4, metal=0.0, emit=0.0, coat=0.0):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Coat Weight"].default_value = coat
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*colour, 1)
        bsdf.inputs["Emission Strength"].default_value = emit
    return mat


def eye_material(iris, r, ring=0.06):
    """White, iris and pupil by the angle from the eye's axis (object -y)."""
    key = "eye%.3f%.3f%.3f%.3f" % (*iris, ring)
    mat = bpy.data.materials.get(key)
    if mat:
        return mat
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    co = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(co.outputs["Object"], sep.inputs[0])
    xx = nodes.new("ShaderNodeMath"); xx.operation = "MULTIPLY"
    zz = nodes.new("ShaderNodeMath"); zz.operation = "MULTIPLY"
    for node, out in ((xx, "X"), (zz, "Z")):
        links.new(sep.outputs[out], node.inputs[0]); links.new(sep.outputs[out], node.inputs[1])
    add = nodes.new("ShaderNodeMath"); add.operation = "ADD"
    links.new(xx.outputs[0], add.inputs[0]); links.new(zz.outputs[0], add.inputs[1])
    root = nodes.new("ShaderNodeMath"); root.operation = "SQRT"
    links.new(add.outputs[0], root.inputs[0])
    ramp = nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.004, 0.003, 0.003, 1)
    e[1].position, e[1].color = 0.58 * ring / r * 0.1, (0.004, 0.003, 0.003, 1)
    for pos, col in ((0.64 * ring, tuple(c * 1.6 for c in iris)), (0.9 * ring, tuple(c * 0.8 for c in iris)),
                     (ring, tuple(c * 0.12 for c in iris)), (ring * 1.06, (0.82, 0.8, 0.78))):
        n = e.new(pos / r * 0.1); n.color = (*col, 1)
    scale = nodes.new("ShaderNodeMath"); scale.operation = "MULTIPLY"; scale.inputs[1].default_value = 0.1 / r
    links.new(root.outputs[0], scale.inputs[0])
    links.new(scale.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.08
    bsdf.inputs["Coat Weight"].default_value = 1.0
    return mat


def eyeball(place, r, iris, look=(0, 0), ring=0.06):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=place)
    obj = bpy.context.object
    bpy.ops.object.shade_smooth()
    obj.rotation_euler = (look[1], 0, look[0])
    obj.data.materials.append(eye_material(iris, r, ring))
    return obj


def studio(target, distance, height, yaw=0.0, lens=70, size=(620, 760), ground=None):
    scene = bpy.context.scene
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.1, 0.16, 0.36, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.9

    def area(at, energy, size, colour):
        data = bpy.data.lights.new("l", "AREA")
        data.energy, data.size, data.color = energy, size, colour
        obj = bpy.data.objects.new("l", data)
        obj.location = at
        scene.collection.objects.link(obj)
        aim = obj.constraints.new("TRACK_TO")
        aim.target = goal
        aim.track_axis, aim.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"

    goal = bpy.data.objects.new("goal", None)
    goal.location = target
    scene.collection.objects.link(goal)
    t = np.asarray(target)
    area(t + (-1.7, -2.3, 1.9), 95, 1.4, (1, 0.86, 0.7))
    area(t + (2.2, -1.2, 0.5), 22, 1.8, (0.62, 0.75, 1))
    area(t + (1.6, 2.2, 1.6), 120, 1.0, (0.5, 0.68, 1))
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.lens = lens
    camera.location = t + (math.sin(yaw) * distance, -math.cos(yaw) * distance, height)
    aim = camera.constraints.new("TRACK_TO")
    aim.target = goal
    aim.track_axis, aim.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"
    scene.collection.objects.link(camera)
    scene.camera = camera
    if ground is not None:
        bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, ground))
        bpy.context.object.data.materials.append(solid("ground", (0.09, 0.13, 0.28), 0.8))
    scene.render.resolution_x, scene.render.resolution_y = size


def shoot(path, samples=40):
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.filepath = path
    scene.render.image_settings.file_format = "PNG"
    began = time.time()
    bpy.ops.render.render(write_still=True)
    print("rendered", path, "%.1fs" % (time.time() - began))
