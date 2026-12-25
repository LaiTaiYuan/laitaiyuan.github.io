import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  Sphere,
} from "three";
import type { Matrix4 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Clay } from "../worldKit";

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
// One shape as it is, from across a street, from across a square and from the end
// of the street. They share their points; only the lists of triangles differ
export type Fineness = readonly [
  BufferGeometry,
  BufferGeometry,
  BufferGeometry,
  BufferGeometry,
];
export type Step = 0 | 1 | 2 | 3;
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
export const again = (
  shape: BufferGeometry,
  faces: BufferAttribute | number[],
) => pointsOf(shape).setIndex(faces);

// The same shape once more, for other places
export const twin = (shape: BufferGeometry) =>
  Object.assign(again(shape, shape.getIndex()!), { userData: shape.userData });

// Numbers for each of many that are drawn at once. Only what is not as it was
// for the picture before goes to the card
export class Rows extends InstancedBufferAttribute {
  private from = Infinity;
  private to = 0;
  constructor(most: number, size: number) {
    super(new Float32Array(most * size), size);
  }
  put(row: number, numbers: ArrayLike<number>, first = 0) {
    const { itemSize: size } = this;
    for (let i = 0; i < size; i++)
      this.set1(row * size + i, numbers[first + i]);
  }
  four(row: number, a: number, b: number, c: number, d: number) {
    this.set1(row * 4, a);
    this.set1(row * 4 + 1, b);
    this.set1(row * 4 + 2, c);
    this.set1(row * 4 + 3, d);
  }
  private set1(at: number, value: number) {
    const { array } = this;
    const before = array[at];
    array[at] = value;
    if (array[at] === before) return;
    if (at < this.from) this.from = at;
    if (at >= this.to) this.to = at + 1;
  }
  // Once they are all in place
  send() {
    if (this.from >= this.to) return;
    this.addUpdateRange(this.from, this.to - this.from);
    this.needsUpdate = true;
    this.from = Infinity;
    this.to = 0;
  }
}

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

// These faces of a shape, with no more points than they need. `next` is a sheet
// to work on, with a -1 for every point of the shape: so it is left behind
type Numbers = Float32Array | Uint8Array | Int8Array;
function only(full: BufferGeometry, faces: number[][], next: Int32Array) {
  const all = faces.reduce((sum, { length }) => sum + length, 0);
  const from = new Uint32Array(all);
  const index = new Uint32Array(all);
  let count = 0;
  let k = 0;
  for (const some of faces)
    for (const v of some) {
      if (next[v] < 0) from[(next[v] = count++)] = v;
      index[k++] = next[v];
    }
  const geometry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(full.attributes)) {
    const { array, itemSize: n, normalized } = attribute as BufferAttribute;
    const kind = array.constructor as new (size: number) => Numbers;
    const kept = new kind(count * n);
    for (let i = 0, to = 0; i < count; i++)
      for (let v = from[i] * n, end = v + n; v < end; ) kept[to++] = array[v++];
    geometry.setAttribute(name, new BufferAttribute(kept, n, normalized));
  }
  for (let i = 0; i < count; i++) next[from[i]] = -1;
  return geometry.setIndex(
    new BufferAttribute(count < 65536 ? new Uint16Array(index) : index, 1),
  );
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
  return ([0, 1, 2, 3] as const).map((step) => {
    const faces: number[] = [];
    let from = 0;
    for (const [shape, , since = 0, until = 3] of shapes) {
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

// Many things as one, which remembers how big each was: from a car to a spoon,
// in metres to its edge from its middle. A pole is as long as a car, but nobody
// sees it from as far away: how wide something is counts as much
const SIZES = [1.2, 0.6, 0.3, 0.15];
export class Heap extends Clay {
  private sizes: number[] = [];
  add(...given: Parameters<Clay["add"]>) {
    const [shape] = given;
    const { count } = shape.getIndex() ?? shape.getAttribute("position");
    super.add(...given);
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox!;
    const [w, h, d] = [max.x - min.x, max.y - min.y, max.z - min.z];
    const wide = w + h + d - Math.max(w, h, d) - Math.min(w, h, d);
    const big = 0.65 * Math.sqrt(Math.hypot(w, h, d) * wide);
    const size = SIZES.filter((least) => big < least).length;
    for (let i = 0; i < count; i += 3) this.sizes.push(size);
    return this;
  }
  build() {
    const geometry = super.build();
    geometry.userData.sizes = this.sizes;
    return geometry;
  }
}

// One big thing cut into squares of the map, so that only those in view (and
// those whose shadow falls there) are drawn; out of town, where there is little,
// into bigger ones. Those of a heap begin with what is big: `until` says how
// many corners there are up to each size
const TOWN = 294; // metres from the middle of the map
export function quarters(whole: BufferGeometry, wide: number) {
  const { array: spots, count } = whole.getAttribute("position");
  const { array: index } = whole.getIndex()!;
  const sizes = whole.userData.sizes as number[] | undefined;
  const parts = new Map<number, { faces: number[][]; box: Box3 }>();
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3;
    const [x, z] = [spots[a], spots[a + 2]];
    const out = Math.abs(x) > TOWN || Math.abs(z) > TOWN;
    const square = out ? wide * 6 : wide;
    // With the middle of the map in the middle of a square
    const key =
      Math.round(x / square) * 4096 + Math.round(z / square) + (out ? 0.5 : 0);
    let part = parts.get(key);
    if (!part)
      parts.set(key, (part = { faces: [[], [], [], [], []], box: new Box3() }));
    const faces = part.faces[sizes?.[i / 3] ?? 0];
    const { min, max } = part.box;
    for (let k = 0; k < 3; k++) {
      const v = index[i + k];
      const x = spots[v * 3];
      const y = spots[v * 3 + 1];
      const z = spots[v * 3 + 2];
      faces.push(v);
      if (x < min.x) min.x = x;
      if (y < min.y) min.y = y;
      if (z < min.z) min.z = z;
      if (x > max.x) max.x = x;
      if (y > max.y) max.y = y;
      if (z > max.z) max.z = z;
    }
  }
  const sheet = new Int32Array(count).fill(-1);
  return [...parts.values()].map(({ faces, box }) => {
    const geometry = only(whole, faces, sheet);
    geometry.boundingBox = box;
    geometry.boundingSphere = box.getBoundingSphere(new Sphere());
    let until = 0;
    geometry.userData.until = faces.map(({ length }) => (until += length));
    return geometry;
  });
}
