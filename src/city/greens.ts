import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import type { Material } from "three";
import { Clay, dice, paint, sweep, TAU, v3 } from "../worldKit";
import { stays } from "./shadows";
import { shade, surface } from "./skins";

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
type Leaf = "frond" | "leaf" | "blossom" | "golden" | "blade";

const leaves = (kind: Leaf) =>
  paint(512, 512, (c) => {
    const roll = dice(
      { frond: 5, leaf: 8, blossom: 9, golden: 12, blade: 14 }[kind],
    );
    const green = (light: number) =>
      `hsl(${84 + roll() * 26} ${38 + roll() * 22}% ${light}%)`;
    c.fillStyle = "#22350f00";
    if (kind === "frond") {
      // One frond, from its foot (left) to its tip
      c.lineCap = "round";
      for (let i = 0; i < 74; i++) {
        const t = i / 73;
        const long =
          236 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.7;
        for (const side of [-1, 1]) {
          c.strokeStyle = green(17 + roll() * 17);
          c.lineWidth = 7.5 - t * 3.5;
          c.beginPath();
          c.moveTo(12 + t * 470, 256);
          c.quadraticCurveTo(
            12 + t * 470 + long * 0.22,
            256 + side * long * 0.6,
            12 + t * 470 + long * 0.42,
            256 + side * long,
          );
          c.stroke();
        }
      }
      c.strokeStyle = "#7d7a3c";
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(0, 256);
      c.lineTo(490, 256);
      c.stroke();
      return;
    }
    const one = (
      x: number,
      y: number,
      turn: number,
      long: number,
      wide: number,
      tint: string,
    ) => {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      c.fillStyle = tint;
      c.beginPath();
      c.moveTo(-long, 0);
      c.quadraticCurveTo(0, -wide, long, 0);
      c.quadraticCurveTo(0, wide, -long, 0);
      c.fill();
      c.strokeStyle = "#c8d89a55";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-long * 0.8, 0);
      c.lineTo(long * 0.86, 0);
      c.stroke();
      c.restore();
    };
    if (kind === "blade") {
      // Bamboo: bunches of long leaves that hang from thin twigs
      for (let i = 0; i < 54; i++) {
        const x = 40 + roll() * 432;
        const y = 30 + roll() * 330;
        for (let k = 0; k < 4; k++)
          one(
            x + (roll() - 0.5) * 40,
            y + 40 + roll() * 60,
            Math.PI / 2 + (roll() - 0.5) * 1.3,
            44 + roll() * 26,
            9,
            `hsl(${72 + roll() * 22} ${40 + roll() * 20}% ${20 + roll() * 22}%)`,
          );
      }
      return;
    }
    // A twig from below, and what grows on it: towards the edges it thins out
    for (let i = 0; i < 330; i++) {
      const a = roll() * TAU;
      const r = 214 * roll() ** 0.62;
      const ragged = 0.72 + 0.28 * Math.sin(a * 5 + 1) * Math.sin(a * 3);
      one(
        256 + Math.cos(a) * r * ragged,
        256 + Math.sin(a) * r * ragged,
        a + (roll() - 0.5) * 1.8,
        24 + roll() * 5,
        14,
        green(11 + (i / 330) * 22),
      );
    }
    if (kind === "leaf") return;
    // Blossoms on top of the leaves
    for (let i = 0; i < (kind === "blossom" ? 190 : 150); i++) {
      const a = roll() * TAU;
      const r = 196 * Math.sqrt(roll());
      const [x, y] = [256 + Math.cos(a) * r, 256 + Math.sin(a) * r];
      const hue =
        kind === "blossom"
          ? 6 + roll() * 14
          : roll() < 0.6
            ? 46 + roll() * 8
            : 14 + roll() * 12;
      const light = kind === "blossom" ? 40 + roll() * 14 : 44 + roll() * 16;
      c.fillStyle = `hsl(${hue} ${kind === "blossom" ? 86 : 66}% ${light}%)`;
      for (let k = 0; k < 5; k++) {
        c.beginPath();
        c.ellipse(
          x + Math.cos((k / 5) * TAU) * 8,
          y + Math.sin((k / 5) * TAU) * 8,
          8,
          5.5,
          (k / 5) * TAU,
          0,
          TAU,
        );
        c.fill();
      }
    }
  });

const foliage = (kind: Leaf) => {
  const map = leaves(kind);
  map.anisotropy = 4;
  return surface(
    {
      map,
      alphaTest: 0.42,
      side: DoubleSide,
      roughness: 0.7,
      envMapIntensity: 0.7,
    },
    {
      name: `foliage-${kind}`,
      // `deep`: how much light still gets there between the other leaves
      vertexHead:
        "uniform float uTime; attribute float deep; varying float vDeep;",
      vertex: /* glsl */ `{
        vDeep = deep;
        vec4 root = instanceMatrix[3];
        float loose = ${kind === "frond" ? "uv.x * uv.x * 0.42" : "0.055 * smoothstep(1.0, 5.0, transformed.y)"};
        transformed += vec3(sin(uTime * 1.4 + root.x + transformed.y * 0.8 + uv.x * 3.0), 0.6 * sin(uTime * 1.9 + root.z + uv.x * 2.0), cos(uTime * 1.1 + root.z + transformed.x)) * loose;
      }`,
      head: "varying float vDeep;",
      color: "diffuseColor.rgb *= 0.28 + 0.86 * vDeep;",
      // Leaves are lit as the round crown they belong to, from both sides
      normal: "normal = normalize(vNormal);",
      // The low sun shines through them
      emissive: `{
        float back = pow(max(dot(normalize(vWorld - cameraPosition), uSunWay), 0.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * (uAirSun * 0.9 * back * vDeep + 0.05 * (1.0 - uNight));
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
  private index: number[] = [];
  // A strip: middle, sideways, up, how far along it is, how light
  strip(rows: [Vector3, Vector3, Vector3, number, number?][]) {
    const base = this.position.length / 3;
    rows.forEach(([at, side, up, t, light = 1]) => {
      for (const s of [-1, 1]) {
        this.position.push(
          at.x + side.x * s,
          at.y + side.y * s,
          at.z + side.z * s,
        );
        this.normal.push(up.x, up.y, up.z);
        this.uv.push(t, 0.5 + s * 0.5);
        this.deep.push(light);
      }
    });
    for (let i = 0; i < rows.length - 1; i++) {
      const a = base + i * 2;
      this.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  build() {
    const geometry = new BufferGeometry();
    for (const [name, data, width] of [
      ["position", this.position, 3],
      ["normal", this.normal, 3],
      ["uv", this.uv, 2],
      ["deep", this.deep, 1],
    ] as const)
      geometry.setAttribute(name, new Float32BufferAttribute(data, width));
    geometry.setIndex(this.index);
    return geometry;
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
// dark between them
function bunches(all: Bunch[], card: number, squash: number, seed: number) {
  const roll = dice(seed);
  const sheets = new Sheets();
  const [low, top] = [
    Math.min(...all.map(([, y, , r]) => y - r * squash)),
    Math.max(...all.map(([, y, , r]) => y + r * squash)),
  ];
  const middle = v3(0, (low + top) / 2, 0);
  const reach = Math.max(...all.map(([x, , z, r]) => Math.hypot(x, z) + r));
  for (const [x, y, z, r, cards] of all)
    for (let k = 0; k < cards; k++) {
      const high = 1 - ((k + 0.5) / cards) * 1.72;
      const a = k * 2.399 + x * 3;
      const out = Math.sqrt(Math.max(0, 1 - high * high));
      const way = v3(Math.cos(a) * out, high, Math.sin(a) * out);
      const at = v3(x + way.x * r, y + way.y * r * squash, z + way.z * r);
      const whole = at.clone().sub(middle).divideScalar(reach);
      const face = v3(roll() - 0.5, roll() - 0.5, roll() - 0.5)
        .addScaledVector(way, 0.95)
        .normalize();
      const side = v3(0, 1, 0)
        .cross(face)
        .normalize()
        .multiplyScalar(card * (0.85 + roll() * 0.35));
      const up = face
        .clone()
        .cross(side)
        .normalize()
        .multiplyScalar(card * (0.8 + roll() * 0.3));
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
      sheets.strip(
        [-1, 1].map((s) => [
          at.clone().addScaledVector(up, s),
          side,
          lit,
          (s + 1) / 2,
          light * (s > 0 ? 1 : 0.86),
        ]),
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
function camphor(fine: boolean) {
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
  return { trunk: clay.build(), crown: bunches(all, 0.86, 0.86, 31) };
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
  return { trunk: clay.build(), crown: bunches(all, 1.02, 0.5, 7) };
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
// Fronds around the top of a stem
function fronds(
  top: Vector3,
  many: number,
  { long = 3.1, first = 0.95, last = -0.4, wide = 0.78, seed = 17 } = {},
) {
  const roll = dice(seed);
  const sheets = new Sheets();
  for (let k = 0; k < many; k++) {
    const a = (k / many) * TAU * 2.62;
    const share = k / many;
    const rise = first + (last - first) * share;
    const reach = long * (0.9 + roll() * 0.24);
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-out.z, 0, out.x);
    sheets.strip(
      Array.from({ length: 7 }, (_, j) => {
        const t = j / 6;
        const at = top.clone().addScaledVector(out, reach * t * (1 - 0.12 * t));
        at.y +=
          rise * reach * t * 0.7 - reach * 0.55 * t * t * (1.15 - rise * 0.35);
        return [
          at,
          side.clone().multiplyScalar(wide),
          v3(out.x * 0.45, 0.85, out.z * 0.45).normalize(),
          t,
          (0.42 + 0.58 * t) * (1 - share * 0.35),
        ] as [Vector3, Vector3, Vector3, number, number];
      }),
    );
  }
  return sheets.build();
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
  return { trunk: trunk.build(), crown: fronds(top, 17) };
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
      wide: 0.72,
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
      wide: 0.5,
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
    for (let n = 0; n < 5; n++)
      clay.add(
        stick(
          at(n / 5),
          at((n + 1) / 5),
          0.052 - n * 0.008,
          0.046 - n * 0.008,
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
const bush = () => ({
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
  ),
});

const species: Record<
  Species,
  [
    leaf: Leaf,
    grow: (fine: boolean) => {
      trunk: BufferGeometry | null;
      crown: BufferGeometry;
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
const WIDE = 84; // how big a patch is
const FAR = 62; // from here on their trunks are plainer
const SHINE = 90; // and from here on the wet street does without them
const LOW = 96; // so far one sees what is no higher than a knee

export function makeGreens(plants: Plant[], bark: Material) {
  const group = new Group();
  const roll = dice(77);
  const coats = new Map<Leaf, Material>();
  const near: Record<"fine" | "plain" | "green", Object3D>[] = [];
  const low: InstancedMesh[] = [];
  for (const kind of Object.keys(species) as Species[]) {
    const all = plants.filter((plant) => plant.kind === kind);
    if (!all.length) continue;
    const [leaf, grow] = species[kind];
    const { trunk, crown } = grow(true);
    const { trunk: stump, crown: spare } = grow(false);
    spare.dispose();
    if (!coats.has(leaf)) coats.set(leaf, foliage(leaf));
    const coat = coats.get(leaf)!;
    // In patches, so that those behind one's back are not drawn
    const patches = new Map<string, Plant[]>();
    for (const plant of all) {
      const key = `${Math.round(plant.x / WIDE)},${Math.round(plant.z / WIDE)}`;
      patches.set(key, [...(patches.get(key) ?? []), plant]);
    }
    for (const patch of patches.values()) {
      const green = new InstancedMesh(crown, coat, patch.length);
      const woods = [trunk, stump].flatMap((shape) =>
        shape ? [new InstancedMesh(shape, bark, patch.length)] : [],
      );
      const spot = new Object3D();
      patch.forEach(({ x, y, z, size }, k) => {
        spot.position.set(x, y, z);
        spot.rotation.set(0, roll() * TAU, 0);
        const grown = size * (0.86 + roll() * 0.3);
        spot.scale.set(grown, grown * (0.92 + roll() * 0.2), grown);
        spot.updateMatrix();
        for (const item of [...woods, green]) item.setMatrixAt(k, spot.matrix);
        const light = 0.8 + roll() * 0.4;
        green.setColorAt(
          k,
          new Color(light, light * (0.95 + roll() * 0.1), light * 0.9),
        );
      });
      for (const wood of woods) wood.customDepthMaterial = shade.crowd;
      for (const item of [...woods, green]) {
        stays(item).receiveShadow = true;
        item.renderOrder = item === green ? 3 : 1;
        item.computeBoundingSphere();
        group.add(item);
      }
      if (woods.length) near.push({ fine: woods[0], plain: woods[1], green });
      else low.push(green);
    }
  }
  // What shows from here: the plain trunks far away, and always in the wet street
  const around = (x: number, z: number) => {
    for (const { fine, plain, green } of near) {
      const { center, radius } = (green as InstancedMesh).boundingSphere!;
      const far = Math.hypot(center.x - x, center.z - z) - radius;
      const shines = far < SHINE ? 2 : 0;
      fine.visible = far < FAR;
      green.layers.mask = fine.layers.mask | shines;
      plain.layers.mask = far < FAR ? shines : green.layers.mask;
    }
    for (const green of low) {
      const { center, radius } = green.boundingSphere!;
      green.visible = Math.hypot(center.x - x, center.z - z) - radius < LOW;
    }
  };
  around(0, 0);
  return { group, around };
}
