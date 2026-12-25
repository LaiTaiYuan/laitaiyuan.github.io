import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  Matrix4,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector2,
} from "three";
import type { BufferGeometry } from "three";
import { at, box, Clay } from "../worldKit";
import type { Coat } from "../worldKit";
import { like } from "./pack";
import type { Fineness, Pack } from "./pack";

// What is not worth a sculptor: the bus, the little blue truck that carries
// everything in Taiwan, and the one that comes with music. Built of boxes, with
// the names of parts the sculpted cars have (Motorcade in cars.ts).

const slab = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
type Part = "trim" | "body" | "lights" | "glass";

function build(shape: (put: Put) => void) {
  const parts: Record<Part, Clay> = {
    trim: new Clay(),
    body: new Clay(),
    lights: new Clay(),
    glass: new Clay(),
  };
  shape((part, geometry, coat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
    parts[part].add(
      geometry,
      typeof coat === "string" ? { tint: coat, gloss: 0.3 } : coat,
      at(x, y, z, rx, ry, rz),
    ),
  );
  return parts;
}
type Put = (
  part: Part,
  geometry: BufferGeometry,
  coat: Coat | string,
  x?: number,
  y?: number,
  z?: number,
  rx?: number,
  ry?: number,
  rz?: number,
) => void;

const PAINT = { tint: "#ffffff", gloss: 0.8 };
const DARK = { tint: "#17191c", gloss: 0.3 };
const GLASS = { tint: "#0b1014", gloss: 0.95 };
const STEEL = { tint: "#aab1b6", gloss: 0.7 };
const WHITE = { tint: "#fff4dc", gloss: 0.8 };
const RED = { tint: "#e01810", gloss: 0.8 };
const AMBER = { tint: "#ff9a1c", gloss: 0.8 };

const arches = (put: Put, half: number, wheel: number, places: number[]) => {
  for (const z of places)
    for (const side of [-1, 1])
      put(
        "trim",
        new CylinderGeometry(wheel * 1.22, wheel * 1.22, 0.34, 18).rotateZ(
          Math.PI / 2,
        ),
        DARK,
        side * (half - 0.155),
        wheel * 1.02,
        z,
      );
};

const bus = () =>
  build((put) => {
    put("body", box(2.5, 2.62, 10.9, 0.2, 2), PAINT, 0, 1.75, 0);
    // One long pane all round, with posts between
    put("trim", slab(2.52, 1.0, 9.7), GLASS, 0, 2.12, -0.25);
    put("trim", box(2.36, 1.62, 0.2, 0.08), GLASS, 0, 1.98, 5.39);
    put("trim", slab(2.1, 0.9, 0.1), GLASS, 0, 2.2, -5.43);
    for (let k = 0; k < 7; k++)
      put("trim", slab(2.535, 1.02, 0.09), DARK, 0, 2.12, -4.4 + k * 1.36);
    // The stripe that every company has, and the skirt
    put(
      "trim",
      slab(2.53, 0.16, 10.3),
      { tint: "#0f8a4e", gloss: 0.7 },
      0,
      1.42,
      0,
    );
    put(
      "trim",
      slab(2.53, 0.08, 10.3),
      { tint: "#f0b020", gloss: 0.7 },
      0,
      1.26,
      0,
    );
    put("trim", slab(2.46, 0.3, 10.4), DARK, 0, 0.4, 0);
    // Doors, on the right
    for (const z of [4.35, -0.35]) {
      put("trim", slab(0.05, 1.95, 1.22), GLASS, -1.245, 1.48, z);
      for (const e of [-0.64, 0, 0.64])
        put("trim", slab(0.06, 2.0, 0.05), STEEL, -1.25, 1.48, z + e);
    }
    // Where it goes to
    put("trim", slab(1.9, 0.36, 0.1), DARK, 0, 2.86, 5.4);
    for (let k = 0; k < 7; k++)
      put(
        "lights",
        slab(k % 3 === 2 ? 0.07 : 0.17, 0.2, 0.03),
        AMBER,
        -0.66 + k * 0.22,
        2.86,
        5.46,
      );
    for (const side of [-1, 1]) {
      put("lights", box(0.46, 0.2, 0.08, 0.04), WHITE, side * 0.88, 0.86, 5.42);
      put("lights", slab(0.16, 0.46, 0.05), RED, side * 1.1, 1.15, -5.45);
      put("trim", slab(0.07, 0.42, 0.14), DARK, side * 1.36, 2.1, 5.36);
      put("trim", slab(0.24, 0.05, 0.05), DARK, side * 1.25, 2.4, 5.34);
    }
    put(
      "trim",
      box(1.7, 0.28, 2.3, 0.08),
      { tint: "#d9dcdd", gloss: 0.4 },
      0,
      3.16,
      0.9,
    );
    put("trim", slab(2.3, 0.24, 0.12), DARK, 0, 0.52, 5.42);
    arches(put, 1.25, 0.47, [3.5, -2.9]);
  });

const truck = () =>
  build((put) => {
    // The cab
    put("body", box(1.6, 1.02, 1.32, 0.12, 2), PAINT, 0, 0.92, 1.5);
    put("body", box(1.5, 0.66, 1.06, 0.12, 2), PAINT, 0, 1.6, 1.38);
    put("trim", slab(1.36, 0.56, 0.05), GLASS, 0, 1.56, 1.93, -0.16);
    put("trim", slab(1.52, 0.42, 0.72), GLASS, 0, 1.58, 1.36);
    put("trim", slab(1.5, 0.16, 0.08), DARK, 0, 0.52, 2.18);
    put("trim", slab(0.9, 0.14, 0.03), DARK, 0, 1.06, 2.17);
    // The bed, and boards around it
    put("trim", slab(1.5, 0.12, 2.9), DARK, 0, 0.62, -0.72);
    put("body", slab(1.62, 0.06, 2.94), PAINT, 0, 0.74, -0.74);
    for (const side of [-1, 1]) {
      put("body", slab(0.05, 0.36, 2.9), PAINT, side * 0.8, 0.94, -0.74);
      put("lights", box(0.3, 0.17, 0.06, 0.03), WHITE, side * 0.6, 0.84, 2.16);
      put("lights", slab(0.2, 0.13, 0.04), RED, side * 0.64, 0.66, -2.21);
      put("trim", slab(0.05, 0.24, 0.13), DARK, side * 0.93, 1.44, 1.9);
      put("trim", slab(0.16, 0.03, 0.03), DARK, side * 0.86, 1.4, 1.9);
      // Bars that hold what is stacked too high
      for (const z of [0.6, -0.7, -2.1])
        put("trim", slab(0.04, 1.0, 0.04), STEEL, side * 0.8, 1.55, z);
      put("trim", slab(0.04, 0.04, 2.8), STEEL, side * 0.8, 2.02, -0.74);
    }
    put("body", slab(1.62, 0.36, 0.05), PAINT, 0, 0.94, -2.2);
    // Cabbages, bananas and pineapples in their crates
    const crates = ["#2f6fb8", "#c8402c", "#e8a020", "#3f8a4a"];
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < (j % 3 === 1 ? 3 : 2); k++) {
          const [x, y, z] = [
            -0.38 + i * 0.76,
            0.92 + k * 0.33,
            0.32 - j * 0.68,
          ];
          put(
            "trim",
            slab(0.68, 0.28, 0.6),
            { tint: crates[(i + j * 3 + k) % 4], gloss: 0.3 },
            x,
            y,
            z,
          );
          if (k === (j % 3 === 1 ? 2 : 1))
            for (const [ox, oz] of [
              [-0.17, -0.14],
              [0.17, -0.1],
              [0, 0.14],
            ])
              put(
                "trim",
                new SphereGeometry(0.17, 7, 5),
                {
                  tint: ["#8fb84a", "#e8c43a", "#d99a3a", "#b8d47a"][
                    (i + j) % 4
                  ],
                  gloss: 0.2,
                },
                x + ox,
                y + 0.16,
                z + oz,
              );
        }
    arches(put, 0.84, 0.31, [1.35, -1.25]);
  });

const garbage = () =>
  build((put) => {
    put("body", box(2.2, 1.7, 1.75, 0.16, 2), PAINT, 0, 1.55, 2.75);
    put("trim", slab(1.96, 0.78, 0.06), GLASS, 0, 1.92, 3.63);
    put("trim", slab(2.22, 0.62, 0.9), GLASS, 0, 1.95, 2.85);
    put("trim", slab(2.2, 0.3, 0.14), DARK, 0, 0.66, 3.62);
    put("trim", slab(1.4, 0.26, 0.04), DARK, 0, 1.16, 3.64);
    // The belly, and the mouth at the back
    put("body", box(2.3, 1.95, 4.2, 0.22, 2), PAINT, 0, 1.86, -0.6);
    put("body", box(2.2, 1.7, 1.2, 0.14), PAINT, 0, 1.66, -2.95, 0.22);
    put("trim", slab(1.8, 0.82, 0.3), DARK, 0, 1.2, -3.46, 0.22);
    put("trim", slab(2.0, 0.24, 6.6), DARK, 0, 0.66, -0.1);
    // Broad green stripes, and hooks with bags
    for (const y of [1.5, 2.2])
      put(
        "trim",
        slab(2.33, 0.13, 3.9),
        { tint: "#0f7a45", gloss: 0.6 },
        0,
        y,
        -0.6,
      );
    for (const side of [-1, 1]) {
      put("lights", box(0.38, 0.2, 0.06, 0.03), WHITE, side * 0.8, 0.94, 3.66);
      put("lights", slab(0.2, 0.2, 0.05), RED, side * 0.94, 2.36, -3.52);
      put(
        "lights",
        new CylinderGeometry(0.11, 0.13, 0.17, 10),
        AMBER,
        side * 0.8,
        2.5,
        2.75,
      );
      put("trim", slab(0.06, 0.46, 0.16), DARK, side * 1.26, 1.96, 3.5);
      put(
        "trim",
        new SphereGeometry(0.22, 8, 6),
        { tint: side > 0 ? "#3f6fc0" : "#e08aa8", gloss: 0.5 },
        side * 1.2,
        1.1,
        -2.7,
      );
    }
    // The horn it sings through
    put(
      "trim",
      new CylinderGeometry(0.2, 0.07, 0.34, 12),
      STEEL,
      0,
      2.56,
      3.05,
      Math.PI / 2,
    );
    arches(put, 1.18, 0.45, [2.35, -1.65]);
  });

// A wheel from afar, a metre high and wide: it does not turn, so it can be part
// of the car
const disc = () => {
  const clay = new Clay().add(
    new CylinderGeometry(1, 1, 1, 10, 1).rotateZ(Math.PI / 2),
    { tint: "#15171a", gloss: 0.2 },
  );
  for (const side of [-1, 1])
    clay.add(
      new CircleGeometry(0.62, 8).rotateY((side * Math.PI) / 2),
      { tint: "#9aa1a6", gloss: 0.8 },
      at(side * 0.51, 0, 0),
    );
  const shape = clay.build();
  shape.deleteAttribute("glow");
  return shape;
};

// Number plates, white with black letters as in Taiwan. The letters are made of
// little squares, five by seven, and the squares of a row in one piece
const LETTERS: Record<string, string> = {
  A: "0e11111f111111",
  E: "1f10101e10101f",
  I: "0e04040404040e",
  L: "1010101010101f",
  O: "0e11111111110e",
  "0": "0e13151515190e",
  "1": "040c040404040e",
  "2": "0e11010204081f",
  "3": "1f02040201110e",
  "5": "1f101e0101110e",
  "8": "0e11110e11110e",
  "-": "0000000e000000",
};
// Facing +z, in the middle of its plate
function plate(clay: Clay, text: string, wide: number, place: Matrix4) {
  const dot = wide / (text.length * 6 + 3);
  const put = (
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    tint: string,
  ) =>
    clay.add(
      new PlaneGeometry(w, h),
      { tint, gloss: 0.5 },
      new Matrix4().makeTranslation(x, y, z).premultiply(place),
    );
  put(wide, dot * 13, 0, 0, 0, "#0f1114");
  put(wide - dot, dot * 12, 0, 0, 0.002, "#e8ebec");
  [...text].forEach((letter, i) => {
    for (let row = 0; row < 7; row++) {
      const bits = parseInt(LETTERS[letter].slice(row * 2, row * 2 + 2), 16);
      for (let from = 0; from < 5; from++) {
        if (!(bits & (16 >> from))) continue;
        let long = 1;
        while (from + long < 5 && bits & (16 >> (from + long))) long++;
        const x = (i - text.length / 2) * 6 + 0.5 + from + long / 2;
        put(long * dot, dot, x * dot, (3 - row) * dot, 0.004, "#101215");
        from += long;
      }
    }
  });
}
// Where each has its plates (behind, in front), and what it says there
const PLATES = {
  roadster: ["LAI-1010", 0.36, [0.5, -2.158], [0.375, 2.165]],
  taxi: ["LEO-0520", 0.36, [0.62, -2.298], [0.35, 2.292]],
  van: ["LEO-2350", 0.36, [0.66, -2.394], [0.45, 2.42]],
  scooter: ["LEO-0123", 0.2, [0.5, -0.948], null],
} as const;
const marks = (kind: keyof typeof PLATES) => {
  const clay = new Clay();
  const [text, wide, behind, before] = PLATES[kind];
  plate(clay, text, wide, at(0, behind[0], behind[1], 0, Math.PI));
  if (before) plate(clay, text, wide, at(0, before[0], before[1]));
  // His own has his face on it: a mane of gold
  if (kind === "roadster")
    for (const [y, z, tilt, turn] of [
      [0.765, -2.118, -0.3, Math.PI],
      [0.655, 2.106, -0.62, 0],
    ]) {
      const mane = new Shape(
        Array.from({ length: 24 }, (_, k) => {
          const r = k % 2 ? 0.036 : 0.05;
          const a = (k / 24) * Math.PI * 2;
          return new Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }),
      );
      const place = at(0, y, z, tilt, turn);
      clay
        .add(new ShapeGeometry(mane), { tint: "#d9a441", gloss: 0.95 }, place)
        .add(
          new CircleGeometry(0.028, 16).translate(0, 0, 0.002),
          { tint: "#f6dc9a", gloss: 0.9 },
          place,
        );
    }
  const shape = clay.build();
  shape.deleteAttribute("glow");
  return shape;
};

export function addWagons(pack: Pack) {
  if (pack.meshes.has("bus.body")) return;
  // Once for those cars and once for the sculpted ones, which keep their
  // numbers in other widths
  const plain = disc();
  const same = (shape: BufferGeometry) =>
    [shape, shape, shape, shape] as unknown as Fineness;
  pack.meshes.set("disc", same(like(plain, pack.meshes.get("wheel")![0])));
  pack.meshes.set("disc.built", same(plain));
  for (const kind of ["roadster", "taxi", "van", "scooter"] as const)
    pack.meshes.set(
      `${kind}.marks`,
      same(like(marks(kind), pack.meshes.get(`${kind}.trim`)![0])),
    );
  for (const [name, make] of [
    ["bus", bus],
    ["truck", truck],
    ["garbage", garbage],
  ] as const)
    for (const [part, clay] of Object.entries(make())) {
      const shape = clay.build();
      shape.deleteAttribute("glow");
      pack.meshes.set(`${name}.${part}`, same(shape));
    }
}
