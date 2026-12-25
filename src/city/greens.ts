import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import type { Frustum, Material, Plane } from "three";
import { Clay, dice, dist, sweep, TAU, v3 } from "../worldKit";
import { bunchesOf, DOTS, leaves } from "./leaves";
import type { Leaf } from "./leaves";
import { again } from "./pack";
import { STILL, TOWN } from "./shadows";
import { COVER, LEAFY, shade, surface } from "./skins";

// What grows in LAI CITY: camphor trees along the streets, coconut palms by the
// beach, a banyan that lets its roots hang down, a flame tree in blossom, royal
// palms in a row before the campus, bamboo, and slender betel palms.

export type Species =
  | "palm"
  | "tree"
  | "gold"
  | "flame"
  | "banyan"
  | "royal"
  | "betel"
  | "bamboo"
  | "bush"
  | "bloom";
const foliage = (kind: Leaf) => {
  const map = leaves(kind);
  map.anisotropy = 4;
  return surface(
    {
      ...COVER,
      map,
      alphaTest: 0.42,
      roughness: 0.7,
    },
    {
      name: `foliage-${kind}`,
      defines: { LEAVES: 1 },
      vertexHead: `attribute float deep; ${LEAFY.vertexHead}`,
      vertex: /* glsl */ `{
        vec4 root = instanceMatrix[3];
        float loose = ${kind === "frond" ? "uv.x * uv.x * 0.42" : "0.055 * smoothstep(1.0, 5.0, transformed.y)"};
        transformed += vec3(sin(uTime * 1.4 + root.x + transformed.y * 0.8 + uv.x * 3.0), 0.6 * sin(uTime * 1.9 + root.z + uv.x * 2.0), cos(uTime * 1.1 + root.z + transformed.x)) * loose;
      }`,
      world: LEAFY.world,
      color: /* glsl */ `{
          ${
            kind === "frond"
              ? ""
              : `// Seen from its edge a bunch of leaves would be a stroke in the air
          vec3 face = cross(dFdx(vWorld), dFdy(vWorld));
          diffuseColor.a *= smoothstep(0.05, 0.34, abs(dot(face, normalize(vWorld - cameraPosition))) / max(length(face), 1e-9));`
          }
          // From afar the gaps would eat up what is between them
          vec2 dots = fwidth(vMapUv) * ${(DOTS * bunchesOf(kind)).toFixed(1)};
          diffuseColor.a *= 1.0 + 0.25 * max(log2(max(max(dots.x, dots.y), 1.0)), 0.0);
        }`,
    },
  );
};

// --- Shapes ----------------------------------------------------------------------
class Sheets {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private deep: number[] = [];
  private strips: { base: number; rows: number; rank: number }[] = [];
  // A strip: middle, sideways, up, how far along it is, how light; where on the
  // picture that is; and its number, by which it stays or goes from afar
  strip(
    rows: [Vector3, Vector3, Vector3, number, number?][],
    spot = (u: number, v: number) => [u, v],
    number = this.strips.length,
  ) {
    const base = this.position.length / 3;
    this.strips.push({ base, rows: rows.length, rank: (number * 0.5698) % 1 });
    rows.forEach(([at, side, up, t, light = 1]) => {
      for (const s of [-1, 1]) {
        this.position.push(
          at.x + side.x * s,
          at.y + side.y * s,
          at.z + side.z * s,
        );
        this.normal.push(up.x, up.y, up.z);
        this.uv.push(...spot(t, 0.5 + s * 0.5));
        this.deep.push(light);
      }
    });
  }
  // As they are from close by, from a street away, and from afar: this share of
  // the strips is left, some everywhere, and they have fewer bends
  build(shares = [1, 0.62, 0.38]) {
    const geometry = new BufferGeometry();
    for (const [name, data, width] of [
      ["position", this.position, 3],
      ["normal", this.normal, 3],
      ["uv", this.uv, 2],
      ["deep", this.deep, 1],
    ] as const)
      geometry.setAttribute(name, new Float32BufferAttribute(data, width));
    return shares.map((share, step) => {
      const faces: number[] = [];
      for (const { base, rows, rank } of this.strips) {
        if (rank >= share) continue;
        for (let row = 0; row < rows - 1; ) {
          const a = base + row * 2;
          row = Math.min(row + step + 1, rows - 1);
          const b = base + row * 2;
          faces.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
      return again(geometry, faces);
    });
  }
}

// A piece of wood without ends: they are inside others, or among the leaves
const stick = (a: Vector3, b: Vector3, ra: number, rb: number, sides: number) =>
  new CylinderGeometry(rb, ra, a.distanceTo(b), sides, 1, true)
    .translate(0, a.distanceTo(b) / 2, 0)
    .applyQuaternion(
      new Quaternion().setFromUnitVectors(
        v3(0, 1, 0),
        b.clone().sub(a).normalize(),
      ),
    )
    .translate(a.x, a.y, a.z);

const stem = (
  way: Vector3[],
  thick: (t: number) => number,
  fine: boolean,
  steps = 7,
  sides = 9,
) =>
  sweep(new CatmullRomCurve3(way), thick, fine ? steps : 3, fine ? sides : 5);

type Bunch = [x: number, y: number, z: number, r: number, cards: number];
// A crown is made of several bunches of twigs, each round on its own, with the
// dark between them. `blooms`: there are four kinds of twigs in the picture, and
// what blossoms is on top (leaves.ts)
function bunches(
  all: Bunch[],
  card: number,
  squash: number,
  seed: number,
  blooms = false,
) {
  const roll = dice(seed);
  const sheets = new Sheets();
  const [low, top] = [
    Math.min(...all.map(([, y, , r]) => y - r * squash)),
    Math.max(...all.map(([, y, , r]) => y + r * squash)),
  ];
  const middle = v3(0, (low + top) / 2, 0);
  const reach = Math.max(...all.map(([x, , z, r]) => dist(x, z) + r));
  const flat = Math.min(1, squash / 0.8);
  for (const [x, y, z, r, cards] of all)
    for (let k = 0; k < cards; k++) {
      const high = 1 - ((k + 0.5) / cards) * 1.72;
      const a = k * 2.399 + x * 3;
      const out = Math.sqrt(Math.max(0, 1 - high * high));
      const way = v3(Math.cos(a) * out, high, Math.sin(a) * out);
      const at = v3(x + way.x * r, y + way.y * r * squash, z + way.z * r);
      const whole = at.clone().sub(middle).divideScalar(reach);
      // On a flat crown they lie flat
      const face = v3(roll() - 0.5, roll() - 0.5, roll() - 0.5)
        .addScaledVector(way, 0.95)
        .multiply(v3(flat, 1, flat))
        .normalize();
      const side = v3(0, 1, 0)
        .cross(face)
        .normalize()
        .multiplyScalar(card * (0.85 + roll() * 0.35));
      const up = face
        .clone()
        .cross(side)
        .normalize()
        .multiplyScalar(card * (0.8 + roll() * 0.3))
        .multiply(v3(1, 0.3 + 0.7 * flat, 1));
      const lit = way
        .clone()
        .multiplyScalar(0.75)
        .add(whole.clone().multiplyScalar(0.7))
        .add(v3(0, 0.3, 0))
        .normalize();
      // Light comes from above and from outside
      const light = Math.min(
        1,
        Math.max(
          0,
          0.16 +
            0.42 * ((at.y - low) / (top - low)) +
            0.34 * (way.y * 0.5 + 0.5) +
            0.22 * whole.length(),
        ),
      );
      // Turned by quarters, no two next to one another look the same
      const quarter = Math.floor(roll() * 4);
      const cell = !blooms
        ? null
        : whole.y + way.y * 0.5 < -0.3
          ? 3
          : whole.y + way.y * 0.5 < -0.1
            ? 2
            : Math.floor(roll() * 2);
      sheets.strip(
        [-1, 1].map((s) => [
          at.clone().addScaledVector(up, s),
          side,
          lit,
          (s + 1) / 2,
          light * (s > 0 ? 1 : 0.86),
        ]),
        (u, v) => {
          for (let k = 0; k < quarter; k++) [u, v] = [1 - v, u];
          return cell === null
            ? [u, v]
            : [((cell % 2) + u) / 2, (1 - Math.floor(cell / 2) + v) / 2];
        },
      );
    }
  return sheets.build();
}

const BARK = { tint: "#4d4034", to: "#6b5a48", gloss: 0.04 };
const PALE = { tint: "#8b8a80", to: "#a6a596", gloss: 0.06 };

function limbs(
  clay: Clay,
  from: Vector3,
  all: Bunch[],
  ra: number,
  rb: number,
  fine: boolean,
) {
  for (const [x, y, z] of all) {
    const to = v3(x, y - 0.2, z);
    if (!fine) {
      clay.add(stick(from, to, ra, rb, 3), BARK);
      continue;
    }
    const bend = from
      .clone()
      .lerp(to, 0.5)
      .add(v3(0, 0.34, 0));
    clay.add(stick(from, bend, ra, (ra + rb) / 2, 5), BARK);
    clay.add(stick(bend, to, (ra + rb) / 2, rb, 5), BARK);
  }
}
function camphor(fine: boolean, blooms: boolean) {
  const all: Bunch[] = [
    [0.1, 5.7, 0, 1.32, 12],
    [1.45, 4.75, 0.35, 1.08, 9],
    [0.3, 4.9, 1.5, 1.12, 9],
    [-1.35, 4.95, 0.7, 1.15, 9],
    [-0.85, 4.5, -1.2, 1.02, 9],
    [0.95, 5.05, -1.25, 0.98, 8],
    [1.7, 3.85, -0.8, 0.72, 5],
    [-0.4, 3.75, 1.75, 0.7, 5],
  ];
  const clay = new Clay();
  clay.add(
    stem(
      [v3(0, -0.2, 0), v3(0.05, 1.2, 0.02), v3(0, 2.75, 0)],
      (t) => 0.15 + 0.03 * (1 - t) + 0.13 * Math.max(0, 0.22 - t) * 4,
      fine,
    ),
    BARK,
  );
  limbs(clay, v3(0, 2.6, 0), all, 0.1, 0.035, fine);
  return { trunk: clay.build(), crown: bunches(all, 0.86, 0.86, 31, blooms) };
}
function flame(fine: boolean) {
  // As wide as it is high, and flat on top
  const all: Bunch[] = [[0, 5.75, 0, 1.6, 12]];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.3;
    all.push([
      Math.cos(a) * 2.7,
      5.15 + 0.3 * Math.sin(k * 2.1),
      Math.sin(a) * 2.7,
      1.35,
      9,
    ]);
  }
  const clay = new Clay();
  clay.add(
    stem(
      [v3(0, -0.2, 0), v3(0.2, 1.5, 0.1), v3(0, 3.05, 0)],
      (t) => 0.2 + 0.05 * (1 - t) + 0.16 * Math.max(0, 0.25 - t) * 4,
      fine,
    ),
    BARK,
  );
  limbs(clay, v3(0, 2.9, 0), all, 0.13, 0.04, fine);
  return { trunk: clay.build(), crown: bunches(all, 1.02, 0.5, 7, true) };
}
function banyan(fine: boolean) {
  const roll = dice(43);
  const all: Bunch[] = [
    [0, 7.1, 0, 2, 13],
    [1.4, 6.6, 1.2, 1.7, 9],
    [-1.6, 6.7, -0.8, 1.7, 9],
  ];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    const far = 3.5 + 0.9 * Math.sin(k * 2.3);
    all.push([
      Math.cos(a) * far,
      5.3 + 0.55 * Math.sin(k * 1.7),
      Math.sin(a) * far,
      1.55,
      9,
    ]);
  }
  const clay = new Clay();
  // Many stems that have grown into one
  for (let k = 0; k < 8; k += fine ? 1 : 2) {
    const a = (k / 8) * TAU;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    clay.add(
      stem(
        [
          v3(x * 0.95, -0.2, z * 0.95),
          v3(x * 0.42, 0.7, z * 0.42),
          v3(Math.cos(a + 0.7) * 0.36, 2, Math.sin(a + 0.7) * 0.36),
          v3(Math.cos(a + 1.2) * 0.62, 3.5, Math.sin(a + 1.2) * 0.62),
        ],
        (t) => (fine ? 0.31 : 0.42) - 0.1 * t,
        fine,
        6,
        6,
      ),
      BARK,
    );
  }
  // No light gets through between them
  clay.add(stick(v3(0, -0.2, 0), v3(0, 3.4, 0), 0.62, 0.5, 7), BARK);
  limbs(clay, v3(0, 3.2, 0), all, 0.24, 0.06, fine);
  // Roots that hang down from its branches, some of them to the ground
  for (let k = 0; k < (fine ? 46 : 0); k++) {
    const a = roll() * TAU;
    const far = 0.9 + roll() * 3.1;
    const top = v3(Math.cos(a) * far, 4.6 + roll() * 0.6, Math.sin(a) * far);
    const long = roll() < 0.16 ? top.y + 0.1 : 0.9 + roll() * 2;
    clay.add(
      stick(
        top,
        v3(
          top.x + (roll() - 0.5) * 0.2,
          top.y - long,
          top.z + (roll() - 0.5) * 0.2,
        ),
        0.024,
        0.012,
        3,
      ),
      { tint: "#6b5138", gloss: 0.03 },
    );
  }
  return { trunk: clay.build(), crown: bunches(all, 1.2, 0.62, 5) };
}
// Fronds around the top of a stem. The blades hang from the rib to both sides,
// the more so towards the tip. Under the green ones hang a few that have dried up
function fronds(
  top: Vector3,
  many: number,
  {
    long = 3.1,
    first = 0.95,
    last = -0.4,
    wide = 0.82,
    dry = 3,
    seed = 17,
  } = {},
) {
  const roll = dice(seed);
  const sheets = new Sheets();
  for (let k = 0; k < many + dry; k++) {
    const old = k >= many;
    const a = (k / many) * TAU * 2.62 + (old ? 0.9 : 0);
    const share = Math.min(1, k / many);
    const rise = old ? -1.2 - roll() * 0.5 : first + (last - first) * share;
    const reach = long * (old ? 0.5 : 0.9 + roll() * 0.24);
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-out.z, 0, out.x);
    const on = (t: number) => {
      const at = top.clone().addScaledVector(out, reach * t * (1 - 0.12 * t));
      at.y +=
        rise * reach * t * 0.7 - reach * 0.55 * t * t * (1.15 - rise * 0.35);
      return at;
    };
    const steps = 5;
    for (const half of [-1, 1])
      sheets.strip(
        Array.from({ length: steps + 1 }, (_, j) => {
          const t = j / steps;
          const along = on(t + 0.02)
            .sub(on(t - 0.02))
            .normalize();
          const up = along.clone().cross(side).normalize();
          const hang = 0.32 + 0.5 * t + (old ? 0.4 : 0);
          const edge = side
            .clone()
            .multiplyScalar(half * Math.cos(hang))
            .addScaledVector(up, -Math.sin(hang))
            .multiplyScalar(wide / 2);
          return [
            on(t).add(edge),
            edge,
            up
              .multiplyScalar(0.8)
              .addScaledVector(side, half * 0.5)
              .add(v3(out.x * 0.2, 0.35, out.z * 0.2))
              .normalize(),
            t,
            (0.42 + 0.58 * t) * (1 - share * 0.35),
          ] as [Vector3, Vector3, Vector3, number, number];
        }),
        (u, v) => [u, (old ? 0.25 : 0.75) + half * 0.25 * v],
        k,
      );
  }
  return sheets.build([1, 1, 0.75]);
}
function palm(fine: boolean) {
  const top = v3(0.72, 7.8, 0.12);
  const trunk = new Clay().add(
    stem(
      [v3(0, -0.2, 0), v3(0.12, 2.4, 0), v3(0.5, 5.2, 0.1), top.clone()],
      (t) =>
        0.24 -
        0.11 * t +
        0.02 * Math.sin(t * 90) +
        0.12 * Math.max(0, 0.08 - t) * 8,
      fine,
      10,
      7,
    ),
    { tint: "#6f5f4c", to: "#94826a", gloss: 0.05 },
  );
  // Coconuts
  for (let k = 0; k < (fine ? 5 : 0); k++) {
    const a = (k / 5) * TAU;
    trunk.add(
      new CylinderGeometry(0.02, 0.12, 0.26, 6).translate(
        top.x + Math.cos(a) * 0.2,
        top.y - 0.22,
        top.z + Math.sin(a) * 0.2,
      ),
      { tint: k % 2 ? "#6f7a2e" : "#8a6a34", gloss: 0.2 },
    );
  }
  return { trunk: trunk.build(), crown: fronds(top, 16) };
}
function royal(fine: boolean) {
  const top = v3(0, 9.4, 0);
  const trunk = new Clay()
    .add(
      stem(
        [v3(0, -0.2, 0), v3(0, 2.4, 0), v3(0, 5.4, 0), v3(0, 7.9, 0)],
        (t) => 0.27 + 0.05 * Math.sin(t * 3.4) + 0.006 * Math.sin(t * 160),
        fine,
        12,
      ),
      PALE,
    )
    .add(stick(v3(0, 7.8, 0), v3(0, 9.4, 0), 0.24, 0.12, fine ? 9 : 5), {
      tint: "#5f7f3a",
      to: "#6f9442",
      gloss: 0.4,
    });
  return {
    trunk: trunk.build(),
    crown: fronds(top, 15, {
      long: 3.3,
      first: 1.15,
      last: -0.15,
      wide: 0.76,
      dry: 1,
      seed: 3,
    }),
  };
}
function betel(fine: boolean) {
  const top = v3(0.1, 9.6, 0);
  const trunk = new Clay()
    .add(
      stem(
        [v3(0, -0.2, 0), v3(0.12, 4, 0.05), v3(0.1, 8.7, 0)],
        (t) => 0.1 - 0.025 * t + 0.004 * Math.sin(t * 190),
        fine,
        8,
        6,
      ),
      PALE,
    )
    .add(stick(v3(0.1, 8.6, 0), top, 0.085, 0.06, 6), {
      tint: "#5f8a3a",
      gloss: 0.4,
    });
  return {
    trunk: trunk.build(),
    crown: fronds(top, 9, {
      long: 1.7,
      first: 1.1,
      last: -0.1,
      wide: 0.54,
      dry: 1,
      seed: 8,
    }),
  };
}
function bamboo(fine: boolean) {
  const roll = dice(61);
  const clay = new Clay();
  const sheets = new Sheets();
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * TAU * 1.62;
    const foot = 0.25 + roll() * 0.75;
    const lean = 1.1 + roll() * 1.9;
    const high = 6.4 + roll() * 2.6;
    const way = v3(Math.cos(a), 0, Math.sin(a));
    const at = (t: number) =>
      way
        .clone()
        .multiplyScalar(foot + lean * t * t * t)
        .add(v3(0, high * t * (1 - 0.13 * t * t), 0));
    const green = ["#6f8a34", "#7f9440", "#5f7a34", "#94a04a"][k % 4];
    const parts = fine ? 5 : 2;
    for (let n = 0; n < parts; n++)
      clay.add(
        stick(
          at(n / parts),
          at((n + 1) / parts),
          0.052 - (n / parts) * 0.04,
          0.054 - ((n + 1) / parts) * 0.04,
          fine ? 5 : 3,
        ),
        { tint: green, gloss: 0.4 },
      );
    for (let n = 0; n < 5; n++) {
      const t = 0.42 + (n / 5) * 0.62;
      const spot = at(Math.min(t, 1)).add(
        v3((roll() - 0.5) * 0.7, -0.1, (roll() - 0.5) * 0.7),
      );
      const b = roll() * TAU;
      const side = v3(Math.cos(b), 0, Math.sin(b)).multiplyScalar(0.95);
      const lit = way
        .clone()
        .multiplyScalar(0.6)
        .add(v3(0, 0.8, 0))
        .normalize();
      sheets.strip([
        [spot.clone().add(v3(0, 0.75, 0)), side, lit, 0, 0.45 + t * 0.5],
        [spot.clone().add(v3(0, -0.8, 0)), side, lit, 1, 0.3 + t * 0.4],
      ]);
    }
  }
  return { trunk: clay.build(), crown: sheets.build() };
}

// What is clipped every other month: no more than leaves, as high as a knee
const bush = (_: boolean, blooms: boolean) => ({
  trunk: null,
  crown: bunches(
    [
      [0, 0.4, 0, 0.36, 9],
      [0.32, 0.32, 0.12, 0.28, 5],
      [-0.3, 0.3, -0.12, 0.29, 5],
    ],
    0.3,
    0.9,
    19,
    blooms,
  ),
});

const species: Record<
  Species,
  [
    leaf: Leaf,
    grow: (
      fine: boolean,
      blooms: boolean,
    ) => {
      trunk: BufferGeometry | null;
      crown: BufferGeometry[];
    },
  ]
> = {
  palm: ["frond", palm],
  royal: ["frond", royal],
  betel: ["frond", betel],
  tree: ["leaf", camphor],
  gold: ["golden", camphor],
  flame: ["blossom", flame],
  banyan: ["leaf", banyan],
  bamboo: ["blade", bamboo],
  bush: ["leaf", bush],
  bloom: ["blossom", bush],
};

export type Plant = {
  x: number;
  y: number;
  z: number;
  size: number;
  kind: Species;
};
// In metres: up to where all of their leaves are there, up to where most of them
// are, and up to where the trunks are round; how far one sees what is no higher
// than a knee; and from where on the wet street does without them
const [NEAR, MIDDLE, WOOD, LOW, SHINE] = [45, 137, 50, 97, 90];

// All of one kind: where each of them is, and a ball around it; and in what
// order they are away from here
type Grove = {
  places: Float32Array;
  dyes: Float32Array;
  balls: Float32Array;
  order: Uint16Array;
  crowns: Lot[];
  woods: Lot[];
  first: 0 | 1; // which of the crowns is fine enough for a plain look
};

// Those of one kind that look the same from here, the nearest first: they hide
// the others
class Lot {
  mesh: InstancedMesh;
  private many = 0;
  private shines = 0;
  constructor(
    shape: BufferGeometry,
    coat: Material,
    most: number,
    green: boolean,
  ) {
    const mesh = new InstancedMesh(shape, coat, most);
    if (green)
      mesh.instanceColor = new InstancedBufferAttribute(
        new Float32Array(most * 3),
        3,
      );
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = green ? 3 : 1;
    mesh.layers.enable(1);
    mesh.onBeforeRender = (_, __, { layers }) =>
      (mesh.count = layers.isEnabled(0) ? this.many : this.shines);
    this.mesh = mesh;
  }
  clear() {
    this.many = this.shines = 0;
  }
  put({ places, dyes }: Grove, k: number, far: number) {
    const { instanceMatrix, instanceColor } = this.mesh;
    const { many } = this;
    for (let i = 0; i < 16; i++)
      instanceMatrix.array[many * 16 + i] = places[k * 16 + i];
    if (instanceColor)
      for (let i = 0; i < 3; i++)
        instanceColor.array[many * 3 + i] = dyes[k * 3 + i];
    this.many++;
    if (far < SHINE) this.shines = this.many;
  }
  send() {
    const { mesh, many } = this;
    mesh.visible = many > 0;
    if (!many) return;
    for (const list of [mesh.instanceMatrix, mesh.instanceColor]) {
      if (!list) continue;
      list.clearUpdateRanges();
      list.addUpdateRange(0, many * list.itemSize);
      list.needsUpdate = true;
    }
  }
}

// Whether any of a ball is on this side of a plane
const beside = (
  { normal: n, constant }: Plane,
  balls: Float32Array,
  k: number,
) =>
  n.x * balls[k] + n.y * balls[k + 1] + n.z * balls[k + 2] + constant >
  -balls[k + 3];

export function makeGreens(plants: Plant[], bark: Material) {
  const group = new Group();
  const roll = dice(77);
  const coats = new Map<Leaf, Material>();
  const groves: Grove[] = [];
  const spot = new Object3D();
  for (const kind of Object.keys(species) as Species[]) {
    const all = plants.filter((plant) => plant.kind === kind);
    if (!all.length) continue;
    const [leaf, grow] = species[kind];
    const blooms = bunchesOf(leaf) > 1;
    const { trunk, crown } = grow(true, blooms);
    const { trunk: stump, crown: spare } = grow(false, blooms);
    for (const shape of spare) shape.dispose();
    if (!coats.has(leaf)) coats.set(leaf, foliage(leaf));
    const coat = coats.get(leaf)!;
    const { length: many } = all;
    const grove: Grove = {
      places: new Float32Array(many * 16),
      dyes: new Float32Array(many * 3),
      balls: new Float32Array(many * 4),
      order: new Uint16Array(many).map((_, k) => k),
      crowns: crown.map((shape) => new Lot(shape, coat, many, true)),
      woods: [trunk, stump].flatMap((shape) =>
        shape ? [new Lot(shape, bark, many, false)] : [],
      ),
      first: trunk && leaf !== "frond" ? 1 : 0,
    };
    groves.push(grove);
    for (const { mesh } of [...grove.crowns, ...grove.woods]) group.add(mesh);
    crown[0].computeBoundingBox();
    const { min, max } = crown[0].boundingBox!;
    const wide = Math.max(max.x, max.z, -min.x, -min.z);
    all.forEach(({ x, y, z, size }, k) => {
      spot.position.set(x, y, z);
      spot.rotation.set(0, roll() * TAU, 0);
      const grown = size * (0.86 + roll() * 0.3);
      spot.scale.set(grown, grown * (0.92 + roll() * 0.2), grown);
      spot.updateMatrix();
      spot.matrix.toArray(grove.places, k * 16);
      const light = 0.8 + roll() * 0.4;
      new Color(light, light * (0.95 + roll() * 0.1), light * 0.9).toArray(
        grove.dyes,
        k * 3,
      );
      const half = (max.y * spot.scale.y) / 2;
      grove.balls.set([x, y + half, z, Math.hypot(half, wide * grown)], k * 4);
    });
    // Their shadows are painted seldom, and then for all of them (shadows.ts)
    for (const shape of [crown[1], stump]) {
      if (!shape) continue;
      const green = shape !== stump;
      const still = new InstancedMesh(shape, green ? coat : bark, many);
      still.instanceMatrix.array.set(grove.places);
      if (green)
        still.instanceColor = new InstancedBufferAttribute(grove.dyes, 3);
      else still.customDepthMaterial = shade.crowd;
      still.castShadow = true;
      still.layers.set(TOWN);
      still.layers.enable(STILL);
      group.add(still);
    }
  }
  return {
    group,
    // From another place others are the nearest
    around(x: number, z: number) {
      for (const { balls, order } of groves) {
        const far = (k: number) => dist(balls[k * 4] - x, balls[k * 4 + 2] - z);
        order.sort((a, b) => far(a) - far(b));
      }
    },
    // Before every picture: who is in it, and how fine
    draw(
      eye: Vector3,
      { planes: [right, left] }: Frustum,
      fine: boolean, // or it is a plain look
      zoom: number,
    ) {
      for (const grove of groves) {
        const { balls, order, crowns, woods, first } = grove;
        for (const lot of crowns) lot.clear();
        for (const lot of woods) lot.clear();
        for (const k of order) {
          // Only what is to the side of the picture stays away: what is above it
          // may be in the mirror of the street
          const at = k * 4;
          if (!beside(right, balls, at) || !beside(left, balls, at)) continue;
          const far = dist(balls[at] - eye.x, balls[at + 2] - eye.z);
          const size = far * zoom;
          if (!woods.length && size > LOW) continue;
          const step = size > MIDDLE ? 2 : size > NEAR ? 1 : 0;
          crowns[fine ? step : Math.max(step, first)].put(grove, k, far);
          woods[size > WOOD ? 1 : 0]?.put(grove, k, far);
        }
        for (const lot of crowns) lot.send();
        for (const lot of woods) lot.send();
      }
    },
    // One of each, in all their finenesses
    rehearse() {
      for (const grove of groves)
        for (const lot of [...grove.crowns, ...grove.woods]) {
          lot.clear();
          lot.put(grove, 0, 0);
          lot.send();
        }
    },
  };
}
