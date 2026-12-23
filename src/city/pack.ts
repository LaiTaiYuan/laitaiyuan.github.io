import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Reads what scripts/city/build.py writes: sculpted meshes, deflated, each
// number stored as the step from the one before it.

export type Bone = { name: string; at: [number, number, number]; up: string };
type Facts = {
  name: string;
  points: number;
  faces: number;
  low: number[];
  size: number[];
};
export type Pack = {
  meshes: Map<string, BufferGeometry>;
  bones: Bone[];
  eye: [x: number, y: number, z: number, radius: number];
};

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
  const built = meshes.map(({ name, points, faces, low, size }) => {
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
    geometry.setIndex(
      new BufferAttribute(read(new Uint16Array(faces * 3), 3), 1),
    );
    return [name, geometry] as const;
  });
  return {
    meshes: new Map(built),
    bones: bones ?? [],
    eye: eye ?? [0, 0, 0, 0],
  };
}

// The same shape with fewer triangles, for further away: points that share a
// box of `grain` become one
export function coarsen(full: BufferGeometry, grain: number) {
  const place = full.getAttribute("position");
  const first = new Map<number, number>();
  const stand = new Uint32Array(place.count);
  const cell = (v: number) => (Math.round(v / grain) + 512) & 1023;
  for (let i = 0; i < place.count; i++) {
    const key =
      (cell(place.getX(i)) * 1024 + cell(place.getY(i))) * 1024 +
      cell(place.getZ(i));
    const before = first.get(key);
    if (before === undefined) first.set(key, i);
    stand[i] = before ?? i;
  }
  const faces: number[] = [];
  const index = full.getIndex()!;
  for (let i = 0; i < index.count; i += 3) {
    const a = stand[index.getX(i)];
    const b = stand[index.getX(i + 1)];
    const c = stand[index.getX(i + 2)];
    if (a !== b && b !== c && c !== a) faces.push(a, b, c);
  }
  return only(full, faces);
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
// point which of them it came from
export function weld(shapes: [shape: BufferGeometry, part: number][]) {
  const parts = shapes.map(([shape, part]) => {
    const copy = new BufferGeometry();
    for (const [name, attribute] of Object.entries(shape.attributes))
      copy.setAttribute(name, attribute);
    copy.setIndex(shape.getIndex());
    const { count } = shape.getAttribute("position");
    copy.setAttribute(
      "part",
      new BufferAttribute(new Float32Array(count).fill(part), 1),
    );
    return copy;
  });
  return mergeGeometries(parts);
}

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
