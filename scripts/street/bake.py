"""From built pieces to textures: joins, throws away what is never seen,
unwraps, and lets Cycles work out the light on every texel."""

import ctypes
import importlib.util
import math
import os
import time

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from numba import njit, prange


class Soup:
    """Loose triangles in street coordinates with what is known about each."""

    def __init__(self):
        self.points, self.normals, self.faces = [], [], []
        self.corner, self.face = {}, {}
        self.size = 0

    def add(self, points, normals, faces, corner=None, face=None):
        """`normals` and `corner` values are per point, `face` values per triangle."""
        n, m = len(points), len(faces)
        self.points.append(np.asarray(points, np.float64))
        self.normals.append(np.asarray(normals, np.float64))
        self.faces.append(np.asarray(faces, np.int64) + self.size)
        for store, values, count in ((self.corner, corner or {}, n), (self.face, face or {}, m)):
            for k, v in values.items():
                v = np.asarray(v, np.float64)
                store.setdefault(k, []).append((len(self.points) - 1, np.broadcast_to(v, (count,) + v.shape[1:] if v.ndim and v.shape[0] == count else (count,) + v.shape).copy()))
        self.size += n

    def close(self):
        """Lists to arrays; missing values become zero."""
        counts = {True: [len(p) for p in self.points], False: [len(f) for f in self.faces]}
        for store, per_point in ((self.corner, True), (self.face, False)):
            for k, pieces in store.items():
                shape = pieces[0][1].shape[1:]
                have = dict(pieces)
                store[k] = np.concatenate([have.get(i, np.zeros((c,) + shape)) for i, c in enumerate(counts[per_point])])
        self.points = np.concatenate(self.points)
        self.normals = np.concatenate(self.normals)
        self.faces = np.concatenate(self.faces)
        return self


def corner_normals(points, faces, angle=52):
    """Area-weighted normals that break across sharp edges: splits points as
    needed and returns (index of the source point, normals, faces)."""
    a, b, c = (points[faces[:, i]] for i in range(3))
    n = np.cross(b - a, c - a)
    area = np.linalg.norm(n, axis=1) + 1e-14
    unit = n / area[:, None]
    limit = math.cos(math.radians(angle))
    # Points that sit in the same place share their normals too
    _, spot = np.unique(np.round(points, 5), axis=0, return_inverse=True)
    spot = spot.ravel()
    around = [[] for _ in range(spot.max() + 1)]
    for f, tri in enumerate(faces):
        for v in tri:
            around[spot[v]].append(f)
    source, normals, new = [], [], np.empty_like(faces)
    seen = {}
    for f, tri in enumerate(faces):
        for i, v in enumerate(tri):
            near = np.array(around[spot[v]])
            near = near[unit[near] @ unit[f] > limit]
            m = n[near].sum(0)
            m /= np.linalg.norm(m) + 1e-14
            key = (v, tuple(np.round(m, 3)))
            if key not in seen:
                seen[key] = len(source)
                source.append(v)
                normals.append(m)
            new[f, i] = seen[key]
    return np.array(source), np.array(normals), new


def seen_from(cameras, points, faces, others=()):
    """Which triangles any of the cameras can see; `others` only block."""
    soup = [(points, faces)] + list(others)
    verts, tris, base = [], [], 0
    for p, f in soup:
        verts.append(p)
        tris.append(f + base)
        base += len(p)
    tree = BVHTree.FromPolygons([tuple(p) for p in np.concatenate(verts)], [tuple(int(i) for i in t) for t in np.concatenate(tris)])
    a, b, c = (points[faces[:, i]] for i in range(3))
    mid = (a + b + c) / 3
    n = np.cross(b - a, c - a)
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-14
    # The larger a triangle, the more spots on it are looked at: a sheet of
    # paper may show nothing but its margin
    longest = np.max([np.linalg.norm(p - q, axis=1) for p, q in ((a, b), (b, c), (c, a))], 0)
    grids = [np.array([(i, j, k - i - j) for i in range(k + 1) for j in range(k + 1 - i)]) / k * 0.96 + 0.04 / 3 for k in range(1, 13)]
    spots = [grids[k] @ np.stack(p) for k, p in zip(np.clip(longest / 0.05, 0, 11).astype(int), zip(a, b, c))]
    seen = np.zeros(len(faces), bool)
    for eye in np.asarray(cameras, np.float64):
        way = eye - mid
        front = np.einsum("ij,ij->i", way, n) > 0.02 * np.linalg.norm(way, axis=1)
        for f in np.nonzero(front & ~seen)[0]:
            for s in spots[f]:
                start = s + n[f] * 2e-4
                d = eye - start
                far = float(np.linalg.norm(d))
                if tree.ray_cast(Vector(start), Vector(d / far), far)[0] is None:
                    seen[f] = True
                    break
    return seen


def unwrap(points, normals, faces, thing, dense, size):
    """Flattens the whole soup onto one square; `thing` tells which object a
    point belongs to, `dense` scales each triangle's share. Returns (source
    point, uv in 0..1, faces, texels for each unit)."""
    import xatlas
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    from nest import nest

    # Scaling a thing about any point only changes how much room it gets, and
    # things never share points; a nudge keeps touching ones on charts of
    # their own, or their colours would run into each other
    k = np.zeros(len(points))
    k[faces.ravel()] = np.repeat(dense, 3)
    scaled = points * k[:, None] + thing[:, None] * 1e-4
    chart, pack = xatlas.ChartOptions(), xatlas.PackOptions()
    chart.max_cost, chart.normal_deviation_weight, chart.normal_seam_weight, chart.max_iterations = 16.0, 0.4, 1.0, 2
    pack.texels_per_unit, pack.rotate_charts = 100, True
    atlas = xatlas.Atlas()
    atlas.add_mesh(scaled.astype(np.float32), faces.astype(np.uint32), normals.astype(np.float32))
    atlas.generate(chart, pack)
    source, new, uv = atlas[0]
    source, new, uv = source.astype(np.int64), new.astype(np.int64), uv * np.array([atlas.width, atlas.height], np.float64) / 100
    # Which chart a triangle is on: neighbours on a chart share place and uv
    _, spot = np.unique(np.round(np.concatenate([scaled[source], uv], 1) * 1000).astype(np.int64), axis=0, return_inverse=True)
    tri = spot.ravel()[new]
    links = coo_matrix((np.ones(len(tri) * 2), (tri[:, :2].T.ravel(), tri[:, 1:].T.ravel())), shape=(tri.max() + 1,) * 2)
    piece = np.unique(connected_components(links, directed=False)[1][tri[:, 0]], return_inverse=True)[1].ravel()
    a, b = uv[new[:, 1]] - uv[new[:, 0]], uv[new[:, 2]] - uv[new[:, 0]]
    area = 0.5 * np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum()
    uv, texels = nest(uv, new, piece, size, math.sqrt(size * size * 0.8 / area))
    print("  %d charts, %.0f texels a unit, %.0f%% filled" % (piece.max() + 1, texels, 100 * area * texels**2 / size**2), flush=True)
    return source, uv / size, new, texels


@njit(parallel=True, cache=True)
def _scan(uv, faces, size, tri, bary):
    for f in prange(faces.shape[0]):
        p = uv[faces[f]] * size - 0.5
        x0, x1 = max(int(math.floor(p[:, 0].min())), 0), min(int(math.ceil(p[:, 0].max())), size - 1)
        y0, y1 = max(int(math.floor(p[:, 1].min())), 0), min(int(math.ceil(p[:, 1].max())), size - 1)
        d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
        if abs(d) < 1e-12:
            continue
        # How high it stands on each of its sides, in texels
        high = [abs(d) / (math.hypot(p[(i + 2) % 3, 0] - p[(i + 1) % 3, 0], p[(i + 2) % 3, 1] - p[(i + 1) % 3, 1]) + 1e-12) for i in range(3)]
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                b = ((x - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (y - p[0, 1])) / d
                c = ((p[1, 0] - p[0, 0]) * (y - p[0, 1]) - (x - p[0, 0]) * (p[1, 1] - p[0, 1])) / d
                a = 1 - b - c
                worst = min(a * high[0], b * high[1], c * high[2])
                # A texel belongs to the triangle it lies deepest in, a little outside counts
                if worst > -1 and worst > bary[y, x, 3]:
                    tri[y, x] = f
                    bary[y, x, 0], bary[y, x, 1], bary[y, x, 2], bary[y, x, 3] = a, b, c, worst


def texels(uv, faces, size):
    """For every texel (row 0 at v = 0) its triangle, or -1, weights, and
    whether its centre lies inside, which is where Cycles bakes anything."""
    tri = np.full((size, size), -1, np.int64)
    bary = np.full((size, size, 4), -1e9)
    _scan(uv, faces, size, tri, bary)
    w = np.clip(bary[..., :3], 0, 1)
    return tri, w / np.maximum(w.sum(-1, keepdims=True), 1e-9), bary[..., 3] > 0.05


# --- Cycles ---------------------------------------------------------------------
def mesh(name, points, normals, faces, uv=None, materials=(), slots=None, attributes=None):
    data = bpy.data.meshes.new(name)
    data.vertices.add(len(points))
    data.vertices.foreach_set("co", np.asarray(points, np.float32).ravel())
    data.loops.add(len(faces) * 3)
    data.loops.foreach_set("vertex_index", np.asarray(faces, np.int32).ravel())
    data.polygons.add(len(faces))
    data.polygons.foreach_set("loop_start", np.arange(0, len(faces) * 3, 3, dtype=np.int32))
    for m in materials:
        data.materials.append(m)
    if slots is not None:
        data.polygons.foreach_set("material_index", np.asarray(slots, np.int32))
    if uv is not None:
        layer = data.uv_layers.new(name="uv")
        layer.uv.foreach_set("vector", np.asarray(uv[faces.ravel()], np.float32).ravel())
    for key, values in (attributes or {}).items():
        if values.ndim == 1:
            data.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", values.astype(np.float32))
        else:
            data.attributes.new(key, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", values.astype(np.float32).ravel())
    data.update(calc_edges=True)
    data.shade_smooth()
    data.normals_split_custom_set_from_vertices(np.asarray(normals, np.float32))
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.cycles.shadow_terminator_offset = 0.1
    obj.cycles.shadow_terminator_geometry_offset = 0.1
    return obj


def picture(name, pixels, raw=True):
    """A float image from rows x columns x 3 (row 0 at v = 0)."""
    h, w = pixels.shape[:2]
    image = bpy.data.images.new(name, w, h, float_buffer=True, alpha=False)
    image.colorspace_settings.name = "Non-Color" if raw else "Linear Rec.709"
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = pixels
    image.pixels.foreach_set(rgba.ravel())
    return image


def shine(obj, size, kind, samples):
    """Bakes 'albedo' or 'light' for one object and returns rows x cols x 3."""
    scene = bpy.context.scene
    target = bpy.data.images.new("target", size, size, float_buffer=True, alpha=False)
    target.colorspace_settings.name = "Non-Color"
    for slot in obj.material_slots:
        nodes = slot.material.node_tree.nodes
        node = nodes.get("target") or nodes.new("ShaderNodeTexImage")
        node.name = "target"
        node.image = target
        nodes.active = node
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.render.bake.margin = 0
    began = time.time()
    parts = {"COLOR"} if kind == "albedo" else {"DIRECT", "INDIRECT"}
    bpy.ops.object.bake(type="DIFFUSE", pass_filter=parts, use_clear=True, margin=0)
    out = np.empty(size * size * 4, np.float32)
    target.pixels.foreach_get(out)
    bpy.data.images.remove(target)
    print("  baked %s of %s in %.0fs" % (kind, obj.name, time.time() - began), flush=True)
    return out.reshape(size, size, 4)[..., :3].copy()


# --- Afterwards --------------------------------------------------------------------
def denoise(light, albedo, normal):
    """Intel's denoiser, straight from the library Blender ships."""
    home = os.path.dirname(importlib.util.find_spec("bpy").origin)
    lib = ctypes.CDLL(os.path.join(home, "lib", "libOpenImageDenoise.so.2"))
    ptr, size = ctypes.c_void_p, ctypes.c_size_t
    lib.oidnNewDevice.restype = lib.oidnNewFilter.restype = ptr
    lib.oidnNewFilter.argtypes = [ptr, ctypes.c_char_p]
    lib.oidnSetSharedFilterImage.argtypes = [ptr, ctypes.c_char_p, ptr, ctypes.c_int, size, size, size, size, size]
    lib.oidnSetFilterBool.argtypes = [ptr, ctypes.c_char_p, ctypes.c_bool]
    lib.oidnGetDeviceError.argtypes = [ptr, ctypes.POINTER(ctypes.c_char_p)]
    for f in ("oidnCommitDevice", "oidnCommitFilter", "oidnExecuteFilter", "oidnReleaseFilter", "oidnReleaseDevice"):
        getattr(lib, f).argtypes = [ptr]
    device = lib.oidnNewDevice(1)
    lib.oidnCommitDevice(device)
    filt = lib.oidnNewFilter(device, b"RT")
    h, w = light.shape[:2]
    images = {b"color": light, b"albedo": albedo, b"normal": normal, b"output": np.empty_like(light)}
    images = {k: np.ascontiguousarray(v, np.float32) for k, v in images.items()}
    for key, img in images.items():
        lib.oidnSetSharedFilterImage(filt, key, img.ctypes.data_as(ptr), 3, w, h, 0, 0, 0)
    lib.oidnSetFilterBool(filt, b"hdr", True)
    lib.oidnSetFilterBool(filt, b"cleanAux", True)
    lib.oidnCommitFilter(filt)
    lib.oidnExecuteFilter(filt)
    message = ctypes.c_char_p()
    if lib.oidnGetDeviceError(device, ctypes.byref(message)):
        raise RuntimeError(message.value)
    lib.oidnReleaseFilter(filt)
    lib.oidnReleaseDevice(device)
    return images[b"output"]


def spread(filled):
    """Returns what fills all other texels of an image with the nearest of
    these, so that no chart picks up the background at its edges."""
    from scipy.ndimage import distance_transform_edt

    y, x = distance_transform_edt(~filled, return_distances=False, return_indices=True)
    return lambda image: image[y, x]
