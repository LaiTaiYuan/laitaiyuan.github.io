import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  Sphere,
  SphereGeometry,
  Vector3,
} from "three";
import { Clay, dice, TAU } from "../worldKit";
import { having } from "./crowd";
import type { Coat } from "./facades";
import { bow, lantern, orb, rod, slab, spot, tiled, turned, WOOD } from "./kit";
import type { Place, Spot } from "./kit";
import { blockAt, KERB } from "./plan";
import { built, surface } from "./skins";

// The edge of LAI CITY, where the town has not come yet: a courtyard house of
// red brick between rice fields that mirror the sky, a water buffalo and his
// egrets, a scarecrow, and the wind lion who looks after all of them.

const BRICK: Coat = { tint: "#9a5a44", grain: "brick" };
const LIME: Coat = { tint: "#d9d1bd" };
const GRASS = KERB + 0.05; // as high as every lawn (land.ts)
const WATER = GRASS + 0.04;
const FONT = '"DFKai-SB", "BiauKai", "Noto Serif TC", "Noto Sans TC", serif';

// --- Rice ------------------------------------------------------------------------------
// Tufts of blades that lean with the wind, which one sees run over the field
const rice = () =>
  surface(
    { roughness: 0.75, side: 2 },
    {
      name: "rice",
      vertexHead: /* glsl */ `
        attribute vec4 tuft; attribute float ripe;
        uniform float uTime; uniform sampler2D uNoise;
        varying vec2 vBlade; varying float vRipe;`,
      start: "objectNormal = normalize(vec3(position.x * 0.8, 1.0, position.z * 0.8));", // prettier-ignore
      vertex: /* glsl */ `{
        float c = cos(tuft.w * 6.283), s = sin(tuft.w * 6.283), big = 0.8 + 0.4 * fract(tuft.w * 17.0);
        transformed.xz = mat2(c, s, -s, c) * transformed.xz;
        transformed *= big;
        float h = transformed.y / 0.6;
        // Heavy with grain they hang
        transformed.xz *= 1.0 + ripe * h * 0.9;
        transformed.y -= ripe * h * h * 0.16;
        float gust = textureLod(uNoise, tuft.xz * 0.012 + uTime * vec2(-0.035, 0.012), 0.0).r;
        float sway = (gust - 0.38) * 0.85 + 0.05 * sin(uTime * 2.6 + tuft.x * 1.7 + tuft.z);
        transformed.xz += vec2(0.9, 0.34) * sway * h * h * 0.55;
        transformed.y -= abs(sway) * h * h * 0.1;
        transformed += tuft.xyz;
        vBlade = vec2(h, fract(tuft.w * 31.0) + sway);
        vRipe = ripe;
      }`,
      head: "varying vec2 vBlade; varying float vRipe;",
      color: /* glsl */ `{
        vec3 young = mix(vec3(0.03, 0.075, 0.012), vec3(0.2, 0.34, 0.05), vBlade.x);
        vec3 gold = mix(vec3(0.12, 0.1, 0.02), vec3(0.62, 0.4, 0.08), vBlade.x);
        diffuseColor.rgb = mix(young, gold, vRipe) * (0.78 + 0.4 * vBlade.y);
      }`,
      // The sun shines through the blades
      emissive: `totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * (0.1 * vBlade.x) * pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 2.0) * sunlight();`, // prettier-ignore
    },
  );
// Water over mud, hardly a finger deep and as still as a mirror
const paddy = () =>
  surface(
    { roughness: 0.08, envMapIntensity: 1.2 },
    {
      name: "paddy",
      color: /* glsl */ `{
        vec4 n = texture2D(uNoise, vWorld.xz * 0.045), f = texture2D(uNoise, vWorld.xz * 0.4);
        diffuseColor.rgb = mix(vec3(0.055, 0.045, 0.028), vec3(0.03, 0.04, 0.02), n.r) * (0.7 + 0.6 * f.g);
      }`,
      normal: /* glsl */ `{
        vec2 r = texture2D(uNoise, vWorld.xz * 0.06 + uTime * vec2(0.012, 0.007)).rg - 0.5;
        r += 0.5 * (texture2D(uNoise, vWorld.xz * 0.31 - uTime * vec2(0.02, 0.011)).rg - 0.5);
        normal = normalize((viewMatrix * vec4(r.x * 0.045, 1.0, r.y * 0.045, 0.0)).xyz);
      }`,
    },
  );

type Field = {
  from: [a: number, o: number];
  to: [a: number, o: number];
  ripe: number; // 0 green, 1 golden
  row: number; // metres between two rows
  high: number;
};

function fields(site: Place, p: Spot, all: Field[]) {
  // One tuft: seven blades around a middle
  const blades: number[] = [];
  const roll = dice(77);
  for (let k = 0; k < 7; k++) {
    const way = (k / 7) * TAU + roll() * 0.6;
    const [c, s] = [Math.cos(way), Math.sin(way)];
    const [out, high] = [0.1 + roll() * 0.13, 0.42 + roll() * 0.18];
    blades.push(
      ...[c * 0.02 - s * 0.018, 0, s * 0.02 + c * 0.018],
      ...[c * 0.02 + s * 0.018, 0, s * 0.02 - c * 0.018],
      ...[c * out, high, s * out],
    );
  }
  const spots: number[] = [];
  const ripe: number[] = [];
  const pools: BufferGeometry[] = [];
  for (const { from, to, ripe: gold, row, high } of all) {
    const [a0, o0] = from;
    const [a1, o1] = to;
    for (let a = a0 + 0.35; a < a1 - 0.2; a += row)
      for (let o = o0 + 0.3; o < o1 - 0.2; o += row * 0.8) {
        const [x, z] = p.s.on(
          a + (roll() - 0.5) * 0.07,
          o + (roll() - 0.5) * 0.07,
        );
        spots.push(x, WATER - 0.05 + (high - 1) * 0.2, z, roll());
        ripe.push(gold);
      }
    const [x, z] = p.s.on((a0 + a1) / 2, (o0 + o1) / 2);
    pools.push(
      new PlaneGeometry(a1 - a0, o1 - o0)
        .rotateX(-Math.PI / 2)
        .translate(x, WATER, z),
    );
    // Dykes of earth around it, on which one can walk
    const bank: Coat = { tint: "#6f7a45", grain: "grass" };
    for (const [ba, bo, w, d] of [
      [(a0 + a1) / 2, o0 - 0.3, (a1 - a0) / 2 + 0.6, 0.3],
      [(a0 + a1) / 2, o1 + 0.3, (a1 - a0) / 2 + 0.6, 0.3],
      [a0 - 0.3, (o0 + o1) / 2, 0.3, (o1 - o0) / 2],
      [a1 + 0.3, (o0 + o1) / 2, 0.3, (o1 - o0) / 2],
    ])
      p.block(ba, bo, w, d, KERB, 0.44, bank);
  }
  // Mixed up: the first half of them is the whole field, only thinner
  const many = ripe.length;
  const order = Array.from({ length: many }, (_, k) => k);
  for (let k = many - 1; k > 0; k--) {
    const other = Math.floor(roll() * (k + 1));
    [order[k], order[other]] = [order[other], order[k]];
  }
  const geometry = new InstancedBufferGeometry();
  const position = new Float32Array(blades);
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array(position.length), 3),
  );
  geometry.setAttribute(
    "tuft",
    new InstancedBufferAttribute(
      new Float32Array(order.flatMap((k) => spots.slice(k * 4, k * 4 + 4))),
      4,
    ),
  );
  geometry.setAttribute(
    "ripe",
    new InstancedBufferAttribute(
      new Float32Array(order.map((k) => ripe[k])),
      1,
    ),
  );
  geometry.instanceCount = many;
  const [mx, mz] = p.s.on(0, 0);
  geometry.boundingSphere = new Sphere(new Vector3(mx, 0, mz), 48);
  const mesh = new Mesh(geometry, rice());
  mesh.receiveShadow = true;
  mesh.name = "rice";
  site.group.add(mesh);
  const still = paddy();
  for (const pool of pools) {
    const sheet = new Mesh(pool, still);
    sheet.receiveShadow = true;
    sheet.renderOrder = 4;
    site.group.add(sheet);
  }
  site.ticks.push((_time, _dt, me) => {
    const far = Math.hypot(me.x - mx, me.z - mz);
    geometry.instanceCount = Math.ceil(
      many * (far < 62 ? 1 : far < 105 ? 0.5 : far < 200 ? 0.2 : 0),
    );
    mesh.visible = geometry.instanceCount > 0;
  });
}

// --- The house --------------------------------------------------------------------------
function wing(
  site: Place,
  x: number,
  z: number,
  turn: number,
  long: number,
  seed: number,
) {
  // prettier-ignore
  const p = spot(site, x, z, turn, seed);
  const h = long / 2;
  const D = 2.5;
  p.wall(-h, D, h, D, KERB, 1.0, { tint: "#a59c8a", grain: "washed" });
  p.wall(-h, D, h, D, 1.0, 3.1, { ...BRICK, cell: "window", wide: 2.9, high: 2.1, seed }); // prettier-ignore
  p.wall(h, D, h, -D, KERB, 3.1, BRICK);
  p.wall(h, -D, -h, -D, KERB, 3.1, BRICK);
  p.wall(-h, -D, -h, D, KERB, 3.1, BRICK);
  p.solid(0, 0, h, D, 3.3);
  // One door, painted green, and a bench beside it
  p.block(0.1, D + 0.02, 0.62, 0.05, KERB, 2.35, { tint: "#3c6b58", grain: "planks" }, false); // prettier-ignore
  p.block(0.1, D + 0.03, 0.72, 0.03, 2.35, 2.5, LIME, false);
  p.detail(slab(1.6, 0.07, 0.36), WOOD, 2.6, 0.58, D + 0.5);
  for (const e of [-0.6, 0.6])
    p.detail(slab(0.07, 0.4, 0.3), WOOD, 2.6 + e, 0.36, D + 0.5);
  tiled(site, p.s, { y: 3.05, wide: h + 0.35, deep: 3.3, high: 1.45, lift: 0.12, ends: BRICK, tail: 0, tint: "#a34e2e" }); // prettier-ignore
  p.light(0, D + 0.8, 5, "#ffc98a", 0.8);
  return p;
}
function homestead(site: Place, p: Spot, a: number, o: number) {
  // The hall in the middle, where the ancestors are
  const [H, D] = [7.6, 2.9];
  const [x, z] = p.s.on(a, o);
  const m = spot(site, x, z, 0, 91);
  m.block(0, D + 0.7, H + 0.5, 1, KERB, 0.4, { tint: "#a8a090", grain: "slab" }); // prettier-ignore
  for (const e of [-1, 1]) {
    const [a0, a1] = e < 0 ? [-H, -1.5] : [1.5, H];
    m.wall(a0, D, a1, D, KERB, 1.1, { tint: "#b3aa96", grain: "washed" });
    m.wall(a0, D, a1, D, 1.1, 3.5, { ...BRICK, cell: "small", wide: 3.05, high: 2.4, seed: 5 + e }); // prettier-ignore
    m.wall(e * H, e > 0 ? D : -D, e * H, e > 0 ? -D : D, KERB, 3.5, BRICK);
    // Frames of white around the door, a lantern on each side, spring couplets
    m.block(e * 1.62, D + 0.05, 0.12, 0.07, 0.4, 3.3, LIME, false);
    lantern(m, e * 2.35, 2.75, D + 0.75, 1.25);
    m.board(e > 0 ? "風調雨順" : "五穀豐登", e * 1.62, 1.95, D + 0.14, 0.26, 1.9, { back: "#c0261c", ink: "#1c1410", font: FONT }); // prettier-ignore
  }
  m.wall(-1.5, D, 1.5, D, 0.4, 3.35, { tint: "#6a2a1c", grain: "planks", cell: "open", room: "altar", wide: 3, high: 2.95, seed: 3 }); // prettier-ignore
  m.wall(-1.5, D, 1.5, D, 3.35, 3.5, LIME);
  m.wall(H, -D, -H, -D, KERB, 3.5, BRICK);
  m.solid(0, 0, H, D, 3.8);
  m.board("獅鄉", 0, 3.62, D + 0.42, 1.7, 0.6, { back: "#14100c", ink: "#e8bf5c", edge: "#a3201c", font: FONT }); // prettier-ignore
  tiled(site, m.s, { y: 3.55, wide: H + 0.7, deep: 3.9, high: 2.05, lift: 0.75, ends: BRICK, tail: 0.13, tint: "#a34e2e" }); // prettier-ignore
  m.light(0, D + 1.4, 7, "#ffb870", 1.1);
  // Its wings, and the yard between them where the harvest dries
  const back = -1;
  wing(site, x - 9.4, z + 9.4, Math.PI / 2, 11.5, 11);
  wing(site, x + 9.4, z + 9.4, -Math.PI / 2, 11.5, 23);
  const yard = spot(site, x, z + 9.6, 0, 17);
  const { walls } = site;
  walls.flat(x - 6.9, z + 3.6 + back, x + 6.9, z + 16.6, KERB + 0.07, { tint: "#a08672", grain: "paver" }); // prettier-ignore
  // A low wall towards the fields, a gate in it
  for (const e of [-1, 1]) {
    yard.block(e * 6.6, 6.6, 4.6, 0.16, KERB, 1.1, BRICK);
    yard.block(e * 6.6, 6.6, 4.7, 0.22, 1.1, 1.2, LIME, false);
    yard.block(e * 1.85, 6.6, 0.24, 0.24, KERB, 2.5, BRICK);
    yard.detail(turned([[0.3, 0], [0.12, 0.12], [0.16, 0.26], [0, 0.4]], 8), LIME, e * 1.85, 2.5, 6.6); // prettier-ignore
  }
  // Persimmons and radish on round trays of bamboo
  for (let k = 0; k < 9; k++) {
    const [ta, to] = [-4.7 + (k % 3) * 1.7, -2.6 + Math.floor(k / 3) * 1.8];
    yard.detail(rod(0.72, 0.05, 16, 0.76), "#c8a468", ta, 0.62, to);
    yard.detail(rod(0.7, 0.001, 16, 0), "#d8b87c", ta, 0.64, to);
    for (const [da, dz] of [[-0.4, 0.3], [0.4, 0.3], [0, -0.45]]) // prettier-ignore
      yard.detail(rod(0.025, 0.42, 4), "#8a6a3c", ta + da, 0.22, to + dz);
    const many = k % 4 === 1 ? 0 : 13;
    for (let n = 0; n < many; n++) {
      const [way, r] = [n * 2.4, 0.17 * Math.sqrt(n)];
      yard.detail(
        orb(0.085, 7, 5).scale(1, 0.72, 1),
        { tint: k % 3 ? "#e0681c" : "#c8481c", gloss: 0.35 },
        ta + Math.cos(way) * r,
        0.7,
        to + Math.sin(way) * r,
      );
    }
    yard.solid(ta, to, 0.55, 0.55, 0.7);
  }
  // Grandmother sweeps, grandfather sits, and the washing is out
  yard.someone(2.4, 1.2, 0.7, "sweep", { kind: "rabbit", things: having("straw"), size: 0.9 }); // prettier-ignore
  yard.someone(5.2, -3.4, -Math.PI / 2, "sit", { kind: "bear", things: 0 });
  yard.stool(yard.s, 5.2, -3.4, "#8a5a34");
  for (const e of [-1, 1])
    yard.detail(rod(0.04, 2.1, 5), "#b89a5a", 4.4 + e * 1.7, 0.2, 3.6);
  yard.detail(rod(0.03, 3.8, 5).rotateZ(Math.PI / 2), "#c8aa68", 6.3, 2.2, 3.6);
  for (let k = 0; k < 5; k++) {
    const tint = ["#d8d4c8", "#5a86b0", "#c85a4a", "#e8c86a", "#4a5a78"][k];
    yard.detail(slab(0.56, 0.72, 0.02), tint, 3 + k * 0.7, 1.82, 3.6);
  }
  for (let k = 0; k < 6; k++) hen(yard, -1 + k * 0.9, 4.2 + Math.sin(k * 4) * 1.4, k); // prettier-ignore
  return yard;
}
function hen(p: Spot, a: number, o: number, k: number) {
  const tint = k % 3 ? "#b0622c" : "#f0ece2";
  const way = k * 1.9;
  const on = (r: number): [number, number] => [
    a + Math.sin(way) * r,
    o + Math.cos(way) * r,
  ];
  const at = (r: number, y: number): [number, number, number] => {
    const [x, z] = on(r);
    return [x, y, z];
  };
  p.detail(orb(0.13, 8, 6).scale(0.8, 0.85, 1.25).rotateY(way), tint, ...at(0, 0.42)); // prettier-ignore
  p.detail(orb(0.065, 7, 5), tint, ...at(0.13, 0.6));
  p.detail(orb(0.04, 5, 4).scale(0.5, 1, 1.2).rotateY(way), "#d0261c", ...at(0.13, 0.67)); // prettier-ignore
  p.detail(rod(0.018, 0.06, 4, 0).rotateX(Math.PI / 2).rotateY(way), "#e8b03c", ...at(0.18, 0.59)); // prettier-ignore
  p.detail(orb(0.09, 6, 5).scale(0.4, 1.1, 0.8).rotateY(way), k % 3 ? "#1f3a34" : "#e0dcd0", ...at(-0.15, 0.53)); // prettier-ignore
  for (const e of [-0.04, 0.04]) p.detail(rod(0.01, 0.14, 3), "#e0a03c", ...at(e, 0.21)); // prettier-ignore
}

// --- Who lives in the fields -------------------------------------------------------------
function buffalo(p: Spot, a: number, o: number, face: number) {
  const hide = { tint: "#4c4742", gloss: 0.25 };
  const [c, s] = [Math.cos(face), Math.sin(face)];
  // x to his left, z ahead
  const part = (
    geometry: BufferGeometry,
    x: number,
    y: number,
    z: number,
    coat: Parameters<Spot["put"]>[1] = hide,
  ) =>
    p.put(geometry.rotateY(face), coat, a + x * c + z * s, y, o - x * s + z * c); // prettier-ignore
  part(new SphereGeometry(0.62, 16, 12).scale(0.92, 0.95, 1.75), 0, 1.22, 0);
  part(new SphereGeometry(0.5, 14, 10).scale(0.9, 1.05, 1.1), 0, 1.36, 0.72);
  part(new SphereGeometry(0.5, 14, 10).scale(1, 1, 0.9), 0, 1.2, -0.72);
  part(bow([[0, 0, 0], [0, 0.08, 0.35], [0, 0.02, 0.62]], (t) => 0.33 - t * 0.1, 6, 9), 0, 1.36, 0.98); // prettier-ignore
  // Head low, the way he chews
  part(new SphereGeometry(0.25, 12, 9).scale(0.9, 1, 1.25), 0, 1.42, 1.72);
  part(new SphereGeometry(0.19, 10, 8).scale(1, 0.85, 1.2), 0, 1.28, 2.02);
  part(orb(0.1, 8, 6).scale(1.4, 0.8, 0.5), 0, 1.3, 2.22, "#2a2624");
  for (const e of [-1, 1]) {
    part(bow([[0, 0, 0], [e * 0.34, 0.1, -0.1], [e * 0.56, 0.36, -0.3], [e * 0.5, 0.6, -0.42]], (t) => 0.075 * (1 - t * 0.85), 9, 6), e * 0.14, 1.58, 1.66, { tint: "#6d6458", gloss: 0.5 }); // prettier-ignore
    part(orb(0.13, 8, 5).scale(1.5, 0.45, 0.8), e * 0.32, 1.48, 1.58);
    part(orb(0.035, 6, 5), e * 0.19, 1.49, 1.86, { tint: "#14100e", gloss: 0.9 }); // prettier-ignore
    for (const z of [0.62, -0.72])
      part(rod(0.15, 0.92, 8, 0.2), e * 0.32, 0.2, z);
  }
  part(bow([[0, 0, 0], [0.05, -0.3, -0.12], [0, -0.7, -0.08]], 0.035, 6, 4), 0, 1.4, -1.32); // prettier-ignore
  p.solid(a, o, 0.9, 0.9, 1.7);
}

function scarecrow(p: Spot, a: number, o: number) {
  const straw = { tint: "#c8a24c", gloss: 0.1 };
  p.put(rod(0.045, 2.1, 5), WOOD, a, 0.2, o);
  p.put(rod(0.04, 1.7, 5).translate(0, -0.85, 0).rotateZ(Math.PI / 2), WOOD, a, 1.62, o); // prettier-ignore
  p.put(new SphereGeometry(0.27, 10, 8).scale(1.1, 1.35, 0.8), "#3f6aa8", a, 1.42, o); // prettier-ignore
  for (const e of [-1, 1]) {
    p.put(rod(0.12, 0.62, 8, 0.1).translate(0, -0.31, 0).rotateZ(Math.PI / 2), "#3f6aa8", a + e * 0.46, 1.62, o); // prettier-ignore
    for (let k = 0; k < 6; k++)
      p.detail(rod(0.012, 0.3, 3).rotateZ(-e * (1.2 + k * 0.14)), straw, a + e * 0.76, 1.6, o + (k - 3) * 0.02); // prettier-ignore
  }
  // He is a lion too, of straw
  p.put(orb(0.2, 12, 9), "#e0bd72", a, 1.98, o);
  for (let k = 0; k < 22; k++) {
    const t = (k / 22) * TAU;
    p.detail(rod(0.022, 0.3, 4, 0).rotateZ(-t).translate(Math.sin(t) * 0.17, Math.cos(t) * 0.17, 0), straw, a, 1.98, o - 0.02); // prettier-ignore
  }
  for (const e of [-1, 1])
    p.detail(orb(0.028, 6, 5), "#1c1410", a + e * 0.075, 2.02, o + 0.18);
  p.detail(slab(0.05, 0.035, 0.03), "#5a2a1c", a, 1.95, o + 0.2);
  p.put(rod(0.42, 0.2, 14, 0.03), "#b8934c", a, 2.12, o);
  p.solid(a, o, 0.2, 0.2, 2);
}

// He comes from an island where the wind never stops, and wears a cape
function windLion(p: Spot, a: number, o: number) {
  const stone = { tint: "#a39a8a", gloss: 0.12 };
  p.block(a, o, 0.85, 0.75, KERB, 0.75, { tint: "#8f887a", grain: "slab" });
  p.put(new SphereGeometry(0.46, 14, 11).scale(1, 1.45, 0.86), stone, a, 1.4, o); // prettier-ignore
  p.put(new SphereGeometry(0.44, 14, 11), stone, a, 2.36, o + 0.06);
  p.put(new SphereGeometry(0.3, 12, 8).scale(1.15, 0.7, 0.9), stone, a, 2.24, o + 0.36); // prettier-ignore
  // A mouth that eats the wind
  p.put(orb(0.2, 10, 6).scale(1.2, 0.55, 0.5), "#6a1c18", a, 2.18, o + 0.55);
  for (const e of [-1, 1]) {
    p.put(orb(0.11, 9, 7), { tint: "#f2eee2", gloss: 0.6 }, a + e * 0.18, 2.5, o + 0.4); // prettier-ignore
    p.put(orb(0.055, 7, 6), "#1c1814", a + e * 0.18, 2.5, o + 0.49);
    p.put(orb(0.12, 7, 5).scale(0.8, 1.2, 0.5), stone, a + e * 0.36, 2.72, o);
    p.put(rod(0.14, 0.8, 8, 0.12), stone, a + e * 0.24, 0.75, o + 0.18);
    p.put(rod(0.1, 0.52, 7, 0.09).rotateX(-1).rotateY(e * 0.4), stone, a + e * 0.34, 1.42, o + 0.2); // prettier-ignore
  }
  for (let k = 0; k < 13; k++) {
    const t = (k / 13) * TAU;
    p.put(orb(0.13, 7, 5), stone, a + Math.sin(t) * 0.42, 2.38 + Math.cos(t) * 0.42, o - 0.04); // prettier-ignore
  }
  p.put(orb(0.09, 8, 6), { tint: "#c8a24c", gloss: 0.5 }, a + 0.3, 1.36, o + 0.44); // prettier-ignore
  p.put(orb(0.13, 8, 6), { tint: "#c8a24c", gloss: 0.5 }, a + 0.3, 1.2, o + 0.44); // prettier-ignore
  p.solid(a, o, 0.85, 0.75, 2.8);
  // The cape is a sheet of its own, for it blows
  const cape = new Clay()
    .add(new PlaneGeometry(1.5, 1.5, 8, 7), { tint: "#b81f1a", gloss: 0.2 })
    .build();
  const spots = cape.getAttribute("position");
  const rest = Float32Array.from(spots.array);
  const sheet = new Mesh(cape, cloth());
  const [x, z] = p.s.on(a, o - 0.34);
  sheet.position.set(x, 1.35, z);
  sheet.rotation.y = p.s.turn;
  sheet.castShadow = true;
  sheet.userData.moves = true;
  p.site.group.add(sheet);
  p.site.ticks.push((time, _dt, me) => {
    if (Math.hypot(me.x - x, me.z - z) > 70) return;
    for (let k = 0; k < spots.count; k++) {
      const [u, v] = [rest[k * 3], rest[k * 3 + 1]];
      const low = (0.75 - v) / 1.5; // 0 at his shoulders
      const wave = Math.sin(time * 5.2 - low * 4.4 + u * 2.4);
      spots.setXYZ(
        k,
        u * (0.62 + low * 0.55),
        v + low * low * (0.34 + 0.1 * wave),
        -Math.cos(u * 1.3) * 0.12 - low * (0.5 + 0.13 * wave),
      );
    }
    spots.needsUpdate = true;
    cape.computeVertexNormals();
  });
}
const cloth = () => {
  const material = built();
  material.side = 2;
  return material;
};

// Egrets: they stand about until somebody comes too close, and then all of them
// are off to the next field
function egrets(site: Place, p: Spot, spots: [a: number, o: number][]) {
  const white = { tint: "#f6f4ee", gloss: 0.15 };
  const beak = { tint: "#e8a83c", gloss: 0.4 };
  const leg = { tint: "#26241f", gloss: 0.2 };
  const standing = new Clay()
    .add(orb(0.13, 9, 7).scale(0.75, 0.8, 1.7).translate(0, 0.52, 0), white)
    .add(
      bow(
        [
          [0, 0.56, 0.16],
          [0, 0.78, 0.24],
          [0, 0.9, 0.14],
          [0, 1.02, 0.2],
        ],
        0.032,
        8,
        5,
      ),
      white,
    )
    .add(orb(0.05, 7, 5).scale(0.8, 0.9, 1.3).translate(0, 1.04, 0.24), white)
    .add(
      rod(0.016, 0.17, 4, 0.002)
        .rotateX(Math.PI / 2)
        .translate(0, 1.03, 0.28),
      beak,
    )
    .add(rod(0.012, 0.45, 3).translate(0.03, 0, 0), leg)
    .add(rod(0.012, 0.45, 3).translate(-0.03, 0, 0), leg)
    .build();
  // One wing, hinged where it grows
  const wing = new PlaneGeometry(0.72, 0.26, 4, 1)
    .rotateX(-Math.PI / 2)
    .translate(0.36, 0, -0.02);
  const tips = wing.getAttribute("position");
  for (let k = 0; k < tips.count; k++) {
    const t = tips.getX(k) / 0.72;
    tips.setZ(k, tips.getZ(k) * (1 - 0.55 * t * t) - 0.12 * t * t);
  }
  const material = built();
  material.side = 2;
  const many = spots.length;
  const bodies = new InstancedMesh(standing, material, many);
  const wings = new InstancedMesh(
    new Clay().add(wing, white).build(),
    material,
    many * 2,
  );
  for (const mesh of [bodies, wings]) {
    mesh.frustumCulled = false;
    mesh.userData.moves = true;
    site.group.add(mesh);
  }
  const roll = dice(19);
  const places = spots.map(([a, o]) => p.s.on(a, o));
  const birds = places.map(([x, z], k) => ({
    ...{ x, y: WATER - 0.04, z, heading: roll() * TAU, seat: k, wait: 0 },
    ...{ from: [x, z], to: [x, z], air: -1, peck: roll() * 9 },
  }));
  const one = new Object3D();
  const [flap, joint] = [new Object3D(), new Object3D()];
  one.add(joint);
  joint.add(flap);
  let up = 0; // how long ago the last of them took off
  const [mx, mz] = p.s.on(0, 0);
  const LONG = 5.2;
  site.ticks.push((time, dt, me) => {
    const near = Math.hypot(me.x - mx, me.z - mz) < 110;
    bodies.visible = wings.visible = near;
    if (!near) return;
    up += dt;
    birds.forEach((bird, k) => {
      const far = Math.hypot(bird.x - me.x, bird.z - me.z);
      if (bird.air < 0 && far < 8.5) {
        // To the free place that is furthest from whoever comes
        bird.wait += dt;
        if (bird.wait > 0.12 * (k % 4)) {
          const taken = new Set(birds.map(({ seat }) => seat));
          let best = bird.seat;
          let most = -1;
          places.forEach(([x, z], seat) => {
            const away = Math.hypot(x - me.x, z - me.z) + roll() * 14;
            if ((!taken.has(seat) || seat === bird.seat) && away > most)
              [best, most] = [seat, away];
          });
          if (best === bird.seat) {
            // Round, and back again
            bird.from = [bird.x, bird.z];
            bird.to = [bird.x, bird.z];
          } else {
            bird.from = [bird.x, bird.z];
            bird.to = [...places[best]];
            bird.seat = best;
          }
          bird.air = 0;
          bird.wait = 0;
          up = 0;
        }
      }
      let [pitch, beat] = [0, 0];
      if (bird.air >= 0) {
        bird.air += dt / LONG;
        const t = Math.min(1, bird.air);
        const ease = t * t * (3 - 2 * t);
        const round = Math.sin(t * Math.PI);
        const [x0, z0] = [bird.x, bird.z];
        bird.x =
          bird.from[0] +
          (bird.to[0] - bird.from[0]) * ease +
          Math.sin(t * TAU + k) * 5 * round;
        bird.z =
          bird.from[1] +
          (bird.to[1] - bird.from[1]) * ease +
          (Math.cos(t * TAU + k) - Math.cos(k)) * 4 * round;
        bird.y = WATER - 0.04 + round * (3.4 + (k % 3) * 0.8);
        const [dx, dz] = [bird.x - x0, bird.z - z0];
        if (Math.hypot(dx, dz) > 0.002) bird.heading = Math.atan2(dx, dz);
        pitch = 0.9 * Math.min(1, round * 3);
        beat = Math.min(1, round * 5);
        if (t >= 1) bird.air = -1;
      } else {
        bird.peck -= dt;
        if (bird.peck < 0) bird.peck = 4 + roll() * 9;
        pitch = 0.75 * Math.max(0, Math.sin(Math.min(1, bird.peck) * Math.PI));
      }
      one.position.set(bird.x, bird.y, bird.z);
      one.rotation.set(pitch, bird.heading, 0, "YXZ");
      one.updateMatrix();
      bodies.setMatrixAt(k, one.matrix);
      for (const e of [0, 1]) {
        joint.position.set(e ? -0.06 : 0.06, 0.58, 0.02);
        joint.rotation.set(-pitch * 0.9, e ? Math.PI : 0, 0);
        flap.rotation.set(0, 0, Math.sin(time * 13 + k) * 0.75 + 0.12);
        flap.scale.set(beat + 1e-4, 1, e ? -1 : 1);
        one.updateMatrixWorld(true);
        wings.setMatrixAt(k * 2 + e, flap.matrixWorld);
      }
    });
    bodies.instanceMatrix.needsUpdate = true;
    wings.instanceMatrix.needsUpdate = true;
  });
  return () => up < 3;
}

// A house for the god of this piece of land, no higher than a man
function shrine(site: Place, x: number, z: number) {
  const p = spot(site, x, z, 0, 29);
  const stone: Coat = { tint: "#a9a294", grain: "washed" };
  p.block(0, 0.4, 1.7, 1.7, KERB, 0.36, { tint: "#a8a090", grain: "slab" });
  for (const e of [-1, 1]) p.block(e * 0.92, -0.2, 0.14, 0.75, 0.36, 1.75, stone, false); // prettier-ignore
  p.block(0, -0.9, 1.06, 0.1, 0.36, 1.75, stone, false);
  p.block(0, -0.45, 0.78, 0.35, 0.36, 0.86, { tint: "#8c2a1c", grain: "planks" }, false); // prettier-ignore
  p.solid(0, -0.3, 1.1, 0.85, 2.6);
  p.block(0, 0.5, 1.06, 0.06, 1.62, 1.8, { tint: "#8c1a14" }, false);
  p.board("福德宮", 0, 1.98, 0.62, 1.25, 0.4, { back: "#14100c", ink: "#f4c84c", edge: "#e0a52c", font: FONT }); // prettier-ignore
  tiled(site, p.s, { o: -0.15, y: 1.78, wide: 1.5, deep: 1.25, high: 0.85, lift: 0.42, ends: stone, tail: 0.2, tint: "#a34e2e" }); // prettier-ignore
  // Gold in the light of two candles, oranges, tea
  p.detail(turned([[0.2, 0], [0.24, 0.14], [0.15, 0.36], [0.1, 0.46], [0.11, 0.54], [0, 0.64]], 12), { tint: "#d8a83c", gloss: 0.8, glow: 0.12 }, 0, 0.86, -0.5); // prettier-ignore
  for (const e of [-1, 1]) {
    p.detail(rod(0.03, 0.2, 6), "#c0261c", e * 0.5, 0.86, -0.3);
    p.detail(orb(0.03, 6, 5).scale(0.8, 1.6, 0.8), { tint: "#ffc45a", glow: 1 }, e * 0.5, 1.1, -0.3); // prettier-ignore
    for (let k = 0; k < 4; k++)
      p.detail(orb(0.055, 7, 5), "#e8821c", e * 0.28 + (k % 3) * 0.1 - 0.1, 0.92 + (k > 2 ? 0.09 : 0), -0.2); // prettier-ignore
  }
  for (let k = 0; k < 3; k++) p.detail(rod(0.03, 0.05, 7, 0.036), "#f4f0e4", (k - 1) * 0.1, 0.86, -0.16); // prettier-ignore
  p.detail(turned([[0.12, 0], [0.2, 0.14], [0.17, 0.3], [0.2, 0.34]], 10), { tint: "#8a6a34", gloss: 0.6 }, 0, 0.36, 0.85); // prettier-ignore
  for (let k = 0; k < 7; k++)
    p.detail(rod(0.008, 0.36, 3), "#b3322a", Math.sin(k * 2.4) * 0.08, 0.66, 0.85 + Math.cos(k * 2.4) * 0.08); // prettier-ignore
  p.steam(0, 1.02, 0.85, { size: 0.26, high: 1.7, thick: 0.4 });
  p.light(0, 0.8, 4, "#ffb050", 1.3);
  for (const e of [-1, 1]) lantern(p, e * 1.15, 1.55, 0.75, 0.75);
  p.someone(0.2, 2.6, Math.PI, "pray");
  p.egg("earthgod", 0, 1.4, 2.6);
}

export function makeFarm(site: Place, i: number, j: number) {
  const [x, z] = [blockAt(i), blockAt(j)];
  const p = spot(site, x, z, 0, 71);
  fields(site, p, [
    { from: [-31, 2], to: [-11.6, 28.6], ripe: 0, row: 0.36, high: 1 },
    { from: [-10.4, 2], to: [8.6, 28.6], ripe: 0.12, row: 0.36, high: 1.1 },
    { from: [15.6, 2], to: [31.4, 23], ripe: 1, row: 0.34, high: 1.3 },
    { from: [-31, -30], to: [-8.6, -1], ripe: 0, row: 0.62, high: 0.75 },
  ]);
  site.walls.flat(x + 10.4, z - 3, x + 13.8, z + 34.6, GRASS + 0.03, { tint: "#9a958a", grain: "plaster" }); // prettier-ignore
  homestead(site, p, 12.1, -22);
  buffalo(p, -17, -16, 0.7);
  p.someone(-17, -16.1, 0.7, "sit", { kind: "cat", size: 0.7, things: having("straw"), y: 1.45 }); // prettier-ignore
  scarecrow(p, 23, 12);
  windLion(p, -27.5, 32);
  p.egg("windlion", -27.5, 32, 3);
  p.egg("buffalo", -17, -16, 5);
  p.egg("scarecrow", 23, 12, 3.4);
  const off = egrets(site, p, [
    [-15.4, -15],
    [-19.5, -12],
    [-24, -20],
    [-13, -22],
    [-27, -8],
    [-22, -26],
    [-11, -6],
    [-21, 12],
    [-26, 22],
    [-14, 25],
    [-2, 9],
    [3, 24],
  ]);
  p.egg("egret", -17, -13, 17, { when: off });
  shrine(site, x + 23, z + 29.4);
  // Bamboo behind the house against the north wind, betel palms along the way
  for (let k = 0; k < 7; k++) p.plantOf("bamboo", -3 + k * 5.4, -31.6 + (k % 2) * 1.2, 1); // prettier-ignore
  for (const [a, o] of [
    [9.5, 0.6],
    [14.7, 0.6],
    [9.5, 10],
    [14.7, 10],
    [9.5, 19.6],
    [14.7, 19.6],
    [9.5, 30.2],
    [14.7, 30.2],
  ]) {
    p.plantOf("betel", a, o, 0.95 + p.roll() * 0.2);
    p.solid(a, o, 0.14, 0.14, 6);
  }
  p.plantOf("banyan", 29.6, 30.4, 0.8);
  p.solid(29.6, 30.4, 0.8, 0.8, 3);
}
