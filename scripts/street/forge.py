"""Turns the animals' modules into meshes and colours, several parts at a time."""

import importlib
import multiprocessing
import os
import pickle

HERE = os.path.dirname(os.path.abspath(__file__))
# For the workers only: this process keeps all threads to itself
THREADS = {"NUMBA_NUM_THREADS": "2", "NUMBA_THREADING_LAYER": "workqueue"}


def _part(job):
    from clay import paint, sculpt

    animal, name, size, budget = job
    module = importlib.import_module(animal)
    f, colour, lo, hi = module.PARTS[name]
    points, normals, faces = sculpt(f, lo, hi, size, budget)
    return name, points, normals, faces, paint(colour, points, normals)


def _tint(job):
    """Colour and normal of the sculpture itself under points of its mesh."""
    import numpy as np

    from clay import _normals, _snap, paint

    animal, name, points = job
    f, colour = importlib.import_module(animal).PARTS[name][:2]
    points = np.ascontiguousarray(points, np.float64)
    for _ in range(3):
        _snap(f, points, _normals(f, points, 0.002))
    normals = _normals(f, points, 0.0025)
    return paint(colour, points, normals)[:, :3], normals


def _pool(work, jobs, workers):
    before = {k: os.environ.get(k) for k in THREADS}
    os.environ.update(THREADS)
    try:
        with multiprocessing.get_context("spawn").Pool(workers) as pool:
            return pool.map(work, jobs, chunksize=1)
    finally:
        for k, v in before.items():
            if v is None:
                del os.environ[k]
            else:
                os.environ[k] = v


def cast(jobs, workers=4, cache=None):
    """jobs: (animal, part, cell size, triangle budget or None). With a cache
    folder, parts whose module has not changed are read back."""
    if not cache:
        return _pool(_part, jobs, workers)
    os.makedirs(cache, exist_ok=True)
    age = lambda name: os.path.getmtime(os.path.join(HERE, name + ".py"))
    common = max(age("clay"), age("anatomy"))
    paths = [os.path.join(cache, "%s-%s-%s-%s.pkl" % job) for job in jobs]
    new = [i for i, (job, path) in enumerate(zip(jobs, paths)) if not os.path.exists(path) or os.path.getmtime(path) < max(common, age(job[0]))]
    for i, made in zip(new, _pool(_part, [jobs[i] for i in new], workers) if new else ()):
        with open(paths[i], "wb") as f:
            pickle.dump(made, f)
    return [pickle.load(open(path, "rb")) for path in paths]


def tint(jobs, workers=4):
    """jobs: (animal, part, points in the part's own space)."""
    return _pool(_tint, jobs, workers)
