// After build.py: puts the triangles of every sculpted shape in the order that
// graphics chips like (each point is worked on once instead of three times) and
// adds three plainer versions of it, for further away. Those are only more lists
// of triangles: they share the points of the whole shape. The files stay about
// as small as they were, because sorted lists pack better.
//
//   node scripts/city/plainer.mjs     (meshoptimizer comes with @types/three)
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";
import { MeshoptEncoder } from "meshoptimizer/encoder";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const folder = new URL("../../src/city/", import.meta.url);

// How many of the triangles are left: from across a street, from across a square,
// from the end of the street
const shares = { wheel: [0.42, 0.25, 0.1] };
const usual = [0.32, 0.08, 0.03];
// How much it counts which way they face, and what colour they are. A wheel has
// to stay round, whatever becomes of its spokes
const cares = { wheel: [0.05, 0.6] };
const usually = [0.5, 1];

// Numbers are kept as steps from the one before, one column after another; of
// two bytes, all the low ones come first (src/city/pack.ts)
const unstep = (bytes, Kind, count, width) => {
  const out = new Kind(count * width);
  const wide = Kind.BYTES_PER_ELEMENT === 2;
  for (let w = 0; w < width; w++) {
    let v = 0;
    for (let i = 0; i < count; i++) {
      const at = w * count + i;
      v += bytes[at] | (wide ? bytes[out.length + at] << 8 : 0);
      out[i * width + w] = v;
    }
  }
  return out;
};
const instep = (list, width) => {
  const count = list.length / width;
  const steps = new list.constructor(list.length);
  for (let w = 0; w < width; w++)
    for (let i = 0; i < count; i++)
      steps[w * count + i] =
        list[i * width + w] - (i ? list[(i - 1) * width + w] : 0);
  const bytes = Buffer.from(steps.buffer);
  if (list.BYTES_PER_ELEMENT === 1) return bytes;
  const split = Buffer.alloc(bytes.length);
  for (let i = 0; i < steps.length; i++) {
    split[i] = bytes[i * 2];
    split[steps.length + i] = bytes[i * 2 + 1];
  }
  return split;
};

// Only the order of the triangles changes: the points keep their numbers
const sorted = (faces, points) => {
  const list = faces.slice();
  const [remap] = MeshoptEncoder.reorderMesh(list, true, true);
  const back = new Uint32Array(points);
  remap.forEach((next, before) => {
    if (next !== 0xffffffff) back[next] = before;
  });
  return list.map((v) => back[v]);
};

for (const name of ["cast.bin", "fleet.bin"]) {
  const packed = readFileSync(new URL(name, folder));
  const bytes = inflateSync(packed);
  const length = bytes.readUInt32LE(0);
  const header = JSON.parse(bytes.toString("utf8", 4, 4 + length));
  let from = 4 + length;
  const read = (Kind, count, width) => {
    const size = count * width * Kind.BYTES_PER_ELEMENT;
    const part = unstep(bytes.subarray(from, from + size), Kind, count, width);
    from += size;
    return part;
  };
  const blobs = [];
  for (const mesh of header.meshes) {
    const { points, faces, low, size } = mesh;
    const place = read(Uint16Array, points, 3);
    const way = read(Int8Array, points, 3);
    const tint = read(Uint8Array, points, 4);
    const more = header.bones
      ? [
          [read(Uint8Array, points, 1), 1],
          [read(Uint8Array, points, 4), 4],
          [read(Uint8Array, points, 4), 4],
        ]
      : [];
    const whole = Uint32Array.from(read(Uint16Array, faces, 3));
    // Versions from an earlier run are made again
    for (const count of mesh.plainer ?? []) read(Uint16Array, count, 3);

    const at = Float32Array.from(
      place,
      (v, i) => low[i % 3] + (v / 65535) * size[i % 3],
    );
    // What it looks like counts as well: which way it faces, and its colours
    const look = new Float32Array(points * 6);
    for (let i = 0; i < points; i++)
      for (let k = 0; k < 3; k++) {
        look[i * 6 + k] = way[i * 3 + k] / 127;
        look[i * 6 + 3 + k] = tint[i * 4 + k] / 255;
      }
    const [face, hue] = cares[mesh.name] ?? usually;
    let last = whole;
    const plainer = (shares[mesh.name] ?? usual).map((share) => {
      [last] = MeshoptSimplifier.simplifyWithAttributes(
        last,
        at,
        3,
        look,
        6,
        [face, face, face, hue, hue, hue],
        null,
        Math.floor(faces * share) * 3,
        1,
      );
      return last;
    });
    const lists = [whole, ...plainer].map((list) => sorted(list, points));

    // The points in the order in which they are first asked for
    const order = [...new Set(lists[0])];
    const next = new Uint16Array(points);
    order.forEach((v, i) => (next[v] = i));
    const move = (list, width) =>
      list.constructor.from(
        { length: order.length * width },
        (_, i) => list[order[Math.floor(i / width)] * width + (i % width)],
      );
    for (const [list, width] of [[place, 3], [way, 3], [tint, 4], ...more])
      blobs.push(instep(move(list, width), width));
    for (const list of lists)
      blobs.push(
        instep(
          Uint16Array.from(list, (v) => next[v]),
          3,
        ),
      );
    mesh.points = order.length;
    mesh.plainer = plainer.map((list) => list.length / 3);
    console.log(mesh.name, faces, ...mesh.plainer);
  }
  let head = JSON.stringify(header);
  head += " ".repeat(-Buffer.byteLength(head) & 3);
  const start = Buffer.alloc(4);
  start.writeUInt32LE(Buffer.byteLength(head));
  const out = deflateSync(Buffer.concat([start, Buffer.from(head), ...blobs]), {
    level: 9,
  });
  writeFileSync(new URL(name, folder), out);
  console.log(
    `${name}: ${(packed.length / 1024).toFixed(0)} kB before, ${(out.length / 1024).toFixed(0)} kB now`,
  );
}
