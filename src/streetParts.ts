import {
  BufferAttribute,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGFormat,
  Texture,
} from "three";
import castDay from "./street/cast.webp?url";
import castLamps from "./street/cast-lamps.webp?url";
import setDay from "./street/set.webp?url";
import setLamps from "./street/set-lamps.webp?url";
import packed from "./street/street.bin?url";
import { dice, RAW } from "./worldKit";
import type { Depot, Shop } from "./worldKit";

// The toolbox street as scripts/street/build.py leaves it: two meshes (the set
// and its cast) with the light already painted into their textures. This file
// fetches and unpacks them, a chunk at a time.

export type Triple = [number, number, number];
export type Range = [start: number, count: number];
export type Facts = {
  name: "set" | "cast";
  points: number;
  corners: number;
  low: Triple;
  size: Triple;
  across: number; // units that fit side by side on its texture
  groups: Range[]; // corners of shop 0 to 3, then of the street itself
  coats: Range[]; // the furry ones among them
  bytes: number[];
};
export type Person = {
  name: string;
  shop: number;
  eyes: number[][]; // place and direction
  eye: [radius: number, iris: number];
  iris: Triple;
  lid: Triple;
  face: Triple;
  neck: Triple;
  tail: Triple;
  feet: Triple;
  arm?: Triple;
};
export type Street = {
  range: [day: number, lamps: number]; // how far beyond white they reach
  models: Facts[];
  people: Person[];
  halos: number[][]; // place, size, red, green, blue, shop, bone, nearness
  floors: Triple[];
  machines: Record<"reel" | "pin" | "earth", Triple>;
};
export type Part = {
  facts: Facts;
  index: BufferAttribute;
  attributes: Record<string, BufferAttribute>;
  day: Texture;
  lamps: Texture;
};

async function get(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}
async function inflate(url: string) {
  const { body } = await get(url);
  if (!body) throw new Error(url);
  const plain = body.pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(plain).arrayBuffer());
}

// Numbers are stored as steps from the one before, small steps as small
// numbers, the low bytes of all of them first
function steps(
  bytes: Uint8Array,
  from: number,
  out: Uint16Array | Uint8Array | Int8Array,
  stride: number,
  offset: number,
  unit: number,
) {
  const count = out.length / stride;
  const wide = out instanceof Uint16Array;
  let v = 0;
  for (let i = 0; i < count; i++) {
    let step = bytes[from + i];
    if (wide) step |= bytes[from + count + i] << 8;
    v += step & 1 ? -((step + 1) >> 1) : step >> 1;
    out[i * stride + offset] = v * unit;
  }
}
// Corners count back from the highest point used so far
function corners(bytes: Uint8Array, from: number, count: number) {
  const out = new Uint32Array(count);
  let high = 0;
  let p = from;
  for (let i = 0; i < count; i++) {
    let back = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = bytes[p++];
      back |= (byte & 127) << shift;
      shift += 7;
    } while (byte & 128);
    out[i] = high - back;
    if (!back) high++;
  }
  return out;
}
async function unpack(
  { breathe }: Shop,
  facts: Facts,
  bytes: Uint8Array,
  from: number,
) {
  const { points } = facts;
  const place = new Uint16Array(points * 4); // x, y, z and length of fur
  const sheet = new Uint16Array(points * 2);
  const way = new Int8Array(points * 4); // normal, comb
  const info = new Uint8Array(points * 4); // bone, gloss, sway, cue
  const fur = new Uint8Array(points);
  const streams = [
    ...[0, 1, 2].map((i) => [place, 4, i, 4] as const),
    ...[0, 1].map((i) => [sheet, 2, i, 8] as const),
    ...[0, 1, 2, 3].map((i) => [way, 4, i, 1] as const),
    [fur, 1, 0, 1] as const,
    ...[0, 1, 2, 3].map((i) => [info, 4, i, 1] as const),
  ];
  let p = from;
  for (const [i, [out, stride, offset, unit]] of streams.entries()) {
    if (i % 5 === 0) await breathe();
    steps(bytes, p, out, stride, offset, unit);
    p += facts.bytes[i];
  }
  for (let i = 0; i < points; i++) place[i * 4 + 3] = fur[i] * 257;
  await breathe();
  return {
    index: new BufferAttribute(corners(bytes, p, facts.corners), 1),
    attributes: {
      place: new BufferAttribute(place, 4, true),
      sheet: new BufferAttribute(sheet, 2, true),
      way: new BufferAttribute(way, 4, true),
      info: new BufferAttribute(info, 4, true),
    },
  };
}

async function decode(url: string) {
  const blob = await (await get(url)).blob();
  try {
    return await createImageBitmap(blob, RAW);
  } catch {
    // Older versions of Safari
    const image = new Image();
    image.src = URL.createObjectURL(blob);
    await image.decode();
    URL.revokeObjectURL(image.src);
    return image;
  }
}
async function picture({ keep, breathe, upload }: Depot, url: string) {
  const image = await decode(url);
  const texture = keep(new Texture(image));
  texture.flipY = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  await breathe();
  await upload(texture);
  if ("close" in image) image.close();
  return texture;
}

export async function loadStreet(shop: Depot) {
  const [bytes, ...pictures] = await shop.wait(
    Promise.all([
      inflate(packed),
      ...[setDay, setLamps, castDay, castLamps].map((url) =>
        picture(shop, url),
      ),
    ]),
  );
  const text = new DataView(bytes.buffer).getUint32(0, true);
  const street = JSON.parse(
    new TextDecoder().decode(bytes.subarray(4, 4 + text)),
  ) as Street;
  const parts: Part[] = [];
  let from = 4 + text;
  for (const [i, facts] of street.models.entries()) {
    parts.push({
      facts,
      ...(await unpack(shop, facts, bytes, from)),
      day: pictures[i * 2],
      lamps: pictures[i * 2 + 1],
    });
    from += facts.bytes.reduce((sum, size) => sum + size);
  }
  return { street, parts };
}

// A tile of hairs seen from above: how far out the hair over each spot
// reaches, and how light it is. They grow in tufts that share their length
export const HAIRS = 20; // on one side of the tile
export async function hairs({ keep, breathe, upload }: Depot) {
  const size = 128;
  const roll = dice(29);
  const tufts = Array.from({ length: 25 }, roll);
  const roots = Array.from({ length: HAIRS * HAIRS }, (_, i) => {
    const tuft =
      tufts[Math.floor((i % HAIRS) / 4) + Math.floor(i / HAIRS / 4) * 5];
    return {
      x: roll(),
      y: roll(),
      tall: 0.4 + 0.35 * roll() + 0.25 * tuft,
      light: 0.6 * roll() + 0.4 * tuft,
    };
  });
  const wrap = (i: number) => (i + HAIRS) % HAIRS;
  const data = new Uint8Array(size * size * 2);
  for (let y = 0; y < size; y++) {
    if (y % 16 === 0) await breathe();
    for (let x = 0; x < size; x++) {
      const u = (x / size) * HAIRS;
      const v = (y / size) * HAIRS;
      let best = 0;
      let light = 0.5;
      for (let j = Math.floor(v) - 1; j < v + 1; j++)
        for (let i = Math.floor(u) - 1; i < u + 1; i++) {
          const root = roots[wrap(j) * HAIRS + wrap(i)];
          const far = (u - i - root.x) ** 2 + (v - j - root.y) ** 2;
          const reach = root.tall * (1 - far * 1.5);
          if (reach > best) {
            best = reach;
            light = root.light;
          }
        }
      const at = (y * size + x) * 2;
      data[at] = best * 255;
      data[at + 1] = light * 255;
    }
  }
  const texture = keep(new DataTexture(data, size, size, RGFormat));
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  await upload(texture);
  return texture;
}
