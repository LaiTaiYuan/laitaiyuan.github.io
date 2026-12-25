import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { clamp, dice, mix } from "../worldKit";

// The lion's mane, which one looks at all the time as one walks behind him:
// locks of hair laid over the sculpted one. Each grows out of a point of it,
// follows its outline away from his face and then down, and hangs free where it
// ends. They are worked out from the sculpture while the city loads.

const STEPS = 6; // pieces a lock is long

// Metres to an egg with these half axes, and two shapes running into each other
const egg = (
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
) => {
  const k = Math.hypot(x / a, y / b, z / c);
  return (k * (k - 1)) / (Math.hypot(x / a / a, y / b / b, z / c / c) + 1e-9);
};
const melt = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0);
  return Math.min(a, b) - (h * h * 0.25) / k;
};
// The outline of the mane without its locks (mane_at in scripts/city/lion.py)
const outline = ({ x, y, z }: Vector3) =>
  melt(
    egg(x, y - 1.705, z + 0.035, 0.2, 0.225, 0.17),
    egg(x, y - 1.5, z + 0.01, 0.185, 0.17, 0.17),
    0.1,
  );
const probe = new Vector3();
const slope = (p: Vector3, out: Vector3) => {
  const at = (x: number, y: number, z: number) =>
    outline(probe.set(p.x + x, p.y + y, p.z + z));
  const d = 0.004;
  return out
    .set(
      at(d, 0, 0) - at(-d, 0, 0),
      at(0, d, 0) - at(0, -d, 0),
      at(0, 0, d) - at(0, 0, -d),
    )
    .normalize();
};

export function growLocks(
  mane: BufferGeometry,
  off: BufferGeometry[],
  apart: number, // metres between two of them
) {
  const roll = dice(77);
  const place = mane.getAttribute("position");
  // What they have to leave free: his face, ears, glasses and headphones
  const cell = 0.04;
  const taken = new Map<string, Vector3[]>();
  const key = (p: Vector3, x = 0, y = 0, z = 0) =>
    `${Math.floor(p.x / cell) + x} ${Math.floor(p.y / cell) + y} ${Math.floor(p.z / cell) + z}`;
  for (const shape of off) {
    const at = shape.getAttribute("position");
    for (let i = 0; i < at.count; i++) {
      const p = new Vector3().fromBufferAttribute(at, i);
      taken.set(key(p), [...(taken.get(key(p)) ?? []), p]);
    }
  }
  const free = (p: Vector3, room: number) => {
    for (let x = -1; x < 2; x++)
      for (let y = -1; y < 2; y++)
        for (let z = -1; z < 2; z++)
          for (const q of taken.get(key(p, x, y, z)) ?? [])
            if (q.distanceToSquared(p) < room * room) return false;
    return true;
  };

  const position: number[] = [];
  const normal: number[] = [];
  const lock: number[] = [];
  const from: number[] = []; // the point of the mane it grows from
  const index: number[] = [];
  const add = (p: Vector3, n: Vector3, at: number[], root: number) => {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    lock.push(...at);
    return from.push(root) - 1;
  };
  const roots: Vector3[] = [];
  const order = Array.from({ length: place.count }, (_, i) => [roll(), i]);
  order.sort((a, b) => a[0] - b[0]);
  const n = new Vector3();
  const go = new Vector3();
  const wish = new Vector3();
  const across = new Vector3();
  const flat = (v: Vector3) => v.addScaledVector(n, -v.dot(n));
  for (const [, root] of order) {
    const start = new Vector3().fromBufferAttribute(place, root);
    if (roots.some((r) => r.distanceToSquared(start) < apart * apart)) continue;
    roots.push(start);
    const long = mix(0.12, 0.2, roll());
    const wide = apart * mix(0.5, 0.95, roll());
    const rise = mix(0.012, 0.055, roll() ** 1.5);
    const curl = (roll() - 0.5) * 0.06;
    const lean = (roll() - 0.5) * 0.5;
    const seed = roll();
    const path: { p: Vector3; n: Vector3; side: Vector3 }[] = [];
    const p = start.clone();
    for (let k = 0; k <= STEPS; k++) {
      const t = k / STEPS;
      if (k) p.addScaledVector(go, long / STEPS);
      slope(p, n);
      // Under his chin and at the nape it hangs instead of following
      if (n.y < -0.12) {
        n.y = -0.12;
        n.normalize();
      } else {
        const wanted = mix(0.026, 0.042, t) + rise * Math.sin(t * 1.9);
        p.addScaledVector(n, (wanted - outline(p)) * (k ? 0.8 : 0.5));
      }
      // Away from his face, and down
      wish.set(p.x, p.y - 1.68, p.z - 0.16).normalize();
      wish.y -= 0.6;
      wish.z -= 0.2;
      flat(wish).normalize();
      go.lerp(wish, k ? 0.6 : 1);
      flat(go).normalize();
      across.crossVectors(n, go).normalize();
      path.push({
        p: p.clone().addScaledVector(across, curl * t * t),
        n: n.clone(),
        side: across
          .clone()
          .multiplyScalar(Math.cos(lean))
          .addScaledVector(n, Math.sin(lean)),
      });
    }
    const stop = path.findIndex((at) => !free(at.p, 0.014 + wide));
    if (stop >= 0 && stop < 4) continue;
    const last = stop < 0 ? STEPS : stop - 1;
    let before: number[] = [];
    for (let k = 0; k <= last; k++) {
      const t = k / last;
      const { p, n, side } = path[k];
      const w = wide * mix(0.8, 1, clamp(t * 3)) * (1 - t ** 1.8);
      const row = (k === last ? [0] : [-1, 0, 1]).map((u) =>
        add(
          p
            .clone()
            .addScaledVector(side, u * w)
            .addScaledVector(n, u ? 0 : w * 0.5),
          n
            .clone()
            .addScaledVector(side, u * 0.8)
            .normalize(),
          [t, u, seed],
          root,
        ),
      );
      if (before.length)
        for (const u of [0, 1]) {
          index.push(before[u], before[u + 1], row[row.length > 1 ? u : 0]);
          if (row.length > 1) index.push(before[u + 1], row[u + 1], row[u]);
        }
      before = row;
    }
  }
  const geometry = new BufferGeometry().setIndex(index);
  const set = (name: string, array: number[]) =>
    geometry.setAttribute(
      name,
      new BufferAttribute(new Float32Array(array), 3),
    );
  set("position", position);
  set("normal", normal);
  set("lock", lock);
  // Its colour and its bones are those of the point it grows from
  for (const name of ["tint", "skinIndex", "skinWeight"]) {
    const given = mane.getAttribute(name) as BufferAttribute;
    const { array, itemSize, normalized } = given;
    const kept = new (array.constructor as typeof Uint8Array)(
      from.length * itemSize,
    );
    from.forEach((v, i) => {
      for (let k = 0; k < itemSize; k++)
        kept[i * itemSize + k] = array[v * itemSize + k];
    });
    geometry.setAttribute(
      name,
      new BufferAttribute(kept, itemSize, normalized),
    );
  }
  return geometry;
}
