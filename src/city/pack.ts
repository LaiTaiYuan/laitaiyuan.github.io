import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from "three";
import type { Matrix4 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Reads what scripts/city/build.py and plainer.mjs write: sculpted meshes,
// deflated, each number stored as the step from the one before it.

export type Bone = { name: string; at: [number, number, number]; up: string };
type Facts = {
  name: string;
  points: number;
  faces: number;
  plainer: number[];
  low: number[];
  size: number[];
};
// One shape as it is, from across a street and from across a square. They share
// their points; only the lists of triangles differ
export type Fineness = readonly [
  BufferGeometry,
  BufferGeometry,
  BufferGeometry,
];
export type Pack = {
  meshes: Map<string, Fineness>;
  bones: Bone[];
  eye: [x: number, y: number, z: number, radius: number];
};

const pointsOf = (shape: BufferGeometry) => {
  const geometry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes))
    geometry.setAttribute(name, attribute);
  return geometry;
};
// The same points with other triangles between them
const again = (shape: BufferGeometry, faces: BufferAttribute | number[]) =>
  pointsOf(shape).setIndex(faces);

// The same shape once more, for other places
export const twin = (shape: BufferGeometry) => again(shape, shape.getIndex()!);

export async function unpack(url: string): Promise<Pack> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: no answer`);
  const plain = response.body.pipeThrough(new DecompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(plain).arrayBuffer());
  const length = new DataView(bytes.buffer).getUint32(0, true);
  const { bones, meshes, eye } = JSON.parse(
    new TextDecoder().decode(bytes.subarray(4, 4 + length)),
  ) as { bones?: Bone[]; meshes: Facts[]; eye?: Pack["eye"] };
  let from = 4 + length;
  // `width` numbers for each of `count` things, one column after another
  const read = <T extends Uint16Array | Uint8Array | Int8Array>(
    out: T,
    width: number,
  ) => {
    const count = out.length / width;
    const wide = out.BYTES_PER_ELEMENT === 2;
    const all = out.length;
    for (let w = 0; w < width; w++) {
      let v = 0;
      for (let i = 0; i < count; i++) {
        const at = w * count + i;
        v += bytes[from + at] | (wide ? bytes[from + all + at] << 8 : 0);
        out[i * width + w] = v;
      }
    }
    from += out.byteLength;
    return out;
  };
  const built = meshes.map(({ name, points, faces, plainer, low, size }) => {
    const geometry = new BufferGeometry();
    const place = read(new Uint16Array(points * 3), 3);
    const position = new Float32Array(points * 3);
    for (let i = 0; i < position.length; i++)
      position[i] = low[i % 3] + (place[i] / 65535) * size[i % 3];
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    const add = (
      key: string,
      array: Uint8Array | Int8Array,
      width: number,
      unit = true,
    ) => geometry.setAttribute(key, new BufferAttribute(array, width, unit));
    // Four bytes at a time is what graphics chips like
    const way = read(new Int8Array(points * 3), 3);
    const normal = new Int8Array(points * 4);
    for (let i = 0; i < points; i++)
      normal.set(way.subarray(i * 3, i * 3 + 3), i * 4);
    add("normal", normal, 4);
    add("tint", read(new Uint8Array(points * 4), 4), 4);
    if (bones) {
      add("fur", read(new Uint8Array(points), 1), 1);
      add("skinIndex", read(new Uint8Array(points * 4), 4), 4, false);
      add("skinWeight", read(new Uint8Array(points * 4), 4), 4);
    }
    const shapes = [faces, ...plainer].map((count) =>
      again(
        geometry,
        new BufferAttribute(read(new Uint16Array(count * 3), 3), 1),
      ),
    ) as unknown as Fineness;
    return [name, shapes] as const;
  });
  return {
    meshes: new Map(built),
    bones: bones ?? [],
    eye: eye ?? [0, 0, 0, 0],
  };
}

// These faces of a shape, with no more points than they need
function only(full: BufferGeometry, faces: number[]) {
  const next = new Int32Array(full.getAttribute("position").count).fill(-1);
  const from: number[] = [];
  const index = faces.map((v) => {
    if (next[v] < 0) next[v] = from.push(v) - 1;
    return next[v];
  });
  const geometry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(full.attributes)) {
    const { array, itemSize: n, normalized } = attribute as BufferAttribute;
    const kept = new (array.constructor as new (size: number) => typeof array)(
      from.length * n,
    );
    from.forEach((v, i) => {
      for (let k = 0; k < n; k++) kept[i * n + k] = array[v * n + k];
    });
    geometry.setAttribute(name, new BufferAttribute(kept, n, normalized));
  }
  geometry.setIndex(index);
  return geometry;
}

// Several shapes as one, so that they are drawn at once. `part` says on every
// point which of them it came from; some are only there from a fineness on, or
// up to one
export function weld(
  shapes: [shape: Fineness, part: number, since?: number, until?: number][],
): Fineness {
  const whole = mergeGeometries(
    shapes.map(([[shape], part]) => {
      const { count } = shape.getAttribute("position");
      return pointsOf(shape).setAttribute(
        "part",
        new BufferAttribute(new Float32Array(count).fill(part), 1),
      );
    }),
  );
  return ([0, 1, 2] as const).map((step) => {
    const faces: number[] = [];
    let from = 0;
    for (const [shape, , since = 0, until = 2] of shapes) {
      if (step >= since && step <= until)
        for (const v of shape[step].getIndex()!.array) faces.push(v + from);
      from += shape[0].getAttribute("position").count;
    }
    return again(whole, faces);
  }) as unknown as Fineness;
}

// The same shape with its numbers stored the way another one has them: only then
// can they be welded together
export function like(shape: BufferGeometry, other: BufferGeometry) {
  const geometry = new BufferGeometry().setIndex(shape.getIndex());
  for (const [name, attribute] of Object.entries(other.attributes)) {
    const { array, itemSize, normalized } = attribute as BufferAttribute;
    const given = shape.getAttribute(name);
    const kind = array.constructor as new (size: number) => typeof array;
    const made = new BufferAttribute(
      new kind(given.count * itemSize),
      itemSize,
      normalized,
    );
    for (let i = 0; i < given.count; i++)
      for (let k = 0; k < Math.min(itemSize, given.itemSize); k++)
        made.setComponent(i, k, given.getComponent(i, k));
    geometry.setAttribute(name, made);
  }
  return geometry;
}

// Somewhere else, or of another size
export const placed = (shapes: Fineness, place: Matrix4) => {
  const [whole] = shapes;
  const moved = whole.clone().applyMatrix4(place);
  return shapes.map((shape) =>
    again(moved, shape.getIndex()!),
  ) as unknown as Fineness;
};

// One big thing cut into squares of the map, so that only those in view (and
// those whose shadow falls there) are drawn
export function quarters(whole: BufferGeometry, wide: number) {
  const place = whole.getAttribute("position");
  const index = whole.getIndex()!;
  const parts = new Map<number, { faces: number[]; box: Box3 }>();
  const point = new Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    // With the middle of the map in the middle of a square
    const key =
      Math.round(place.getX(a) / wide) * 4096 +
      Math.round(place.getZ(a) / wide);
    if (!parts.has(key)) parts.set(key, { faces: [], box: new Box3() });
    const part = parts.get(key)!;
    for (let k = 0; k < 3; k++) {
      const v = index.getX(i + k);
      part.faces.push(v);
      part.box.expandByPoint(point.fromBufferAttribute(place, v));
    }
  }
  return [...parts.values()].map(({ faces, box }) => {
    const geometry = only(whole, faces);
    geometry.boundingBox = box;
    geometry.boundingSphere = box.getBoundingSphere(new Sphere());
    return geometry;
  });
}
