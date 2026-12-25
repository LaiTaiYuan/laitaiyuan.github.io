import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Object3D,
  Sphere,
  SphereGeometry,
} from "three";
import type { Frustum, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { at, Clay, TAU } from "../worldKit";
import { animalShape, bakeMoves, skins } from "./cast";
import type { Animal, Move } from "./cast";
import { twin } from "./pack";
import type { Fineness, Pack, Step } from "./pack";
import type { Footing } from "./patches";
import { folk, shade } from "./skins";

// The people of LAI CITY, all of them painted at once: nine draws however many
// there are. How they move is a picture the graphics chip looks up (bakeMoves in
// cast.ts), so that nobody has to work out a hundred skeletons sixty times a
// second. Who goes where is in folk.ts.

// What somebody may have with him. The order is that of the bits in `things`
const extras = [
  "helmet",
  "straw",
  "cap",
  "pack",
  "cup",
  "phone",
  "bag",
  "shade",
  "cape",
] as const;
export type Extra = (typeof extras)[number];
export const having = (...names: Extra[]) =>
  names.reduce((all, name) => all | (1 << extras.indexOf(name)), 0);

export type Someone = {
  kind: Animal;
  size: number;
  shirt: Color;
  slacks: Color;
  fur: number; // one of the four his kind has
  things: number;
  hue: number; // of what he has with him, 0 to 7
  move: Move;
  round: number; // how far into the round of that move, 0 to 1
  place: Matrix4;
};

const kinds: Animal[] = ["bear", "cat", "rabbit"];
// White is dyed in the colour of whoever has it (`folk` in skins.ts)
const OWN = "#ffffff";

// Modelled around somebody who stands with his arms at his sides
function things(): [Extra, string, BufferGeometry][] {
  const make = (
    ...parts: [BufferGeometry, string, Matrix4?, number?, number?][]
  ) => {
    const clay = new Clay();
    for (const [shape, tint, place, gloss = 0.2, glow = 0] of parts)
      clay.add(shape, { tint, gloss, glow }, place);
    return clay.build();
  };
  return [
    [
      "helmet",
      "head",
      make(
        [
          new SphereGeometry(0.2, 12, 6, 0, TAU, 0, 1.85).scale(1, 1.02, 1.08),
          OWN,
          at(0, 1.6, -0.015),
          0.75,
        ],
        [
          new SphereGeometry(0.21, 8, 2, 0.35, Math.PI - 0.7, 1.35, 0.5),
          "#2a3038",
          at(0, 1.6, 0.02),
          0.92,
        ],
      ),
    ],
    [
      "straw",
      "head",
      make([
        new ConeGeometry(0.34, 0.2, 12, 1, false),
        "#cba765",
        at(0, 1.79, -0.01, -0.06),
        0.1,
      ]),
    ],
    [
      "cap",
      "head",
      make(
        [
          new SphereGeometry(0.175, 10, 4, 0, TAU, 0, 1.45),
          OWN,
          at(0, 1.625, -0.01),
        ],
        [
          new CylinderGeometry(0.13, 0.13, 0.014, 7, 1, false, -1.5, 3),
          OWN,
          at(0, 1.64, 0.12, 0.14),
        ],
      ),
    ],
    [
      "pack",
      "chest",
      make(
        [
          new SphereGeometry(0.2, 9, 6).scale(0.82, 1.06, 0.55),
          OWN,
          at(0, 1.2, -0.2),
        ],
        [
          new SphereGeometry(0.12, 7, 4).scale(1, 0.8, 0.5),
          "#2b2f36",
          at(0, 1.1, -0.28),
        ],
        [
          new BoxGeometry(0.045, 0.34, 0.03),
          "#2b2f36",
          at(0.13, 1.24, 0.12, 0.16),
        ],
        [
          new BoxGeometry(0.045, 0.34, 0.03),
          "#2b2f36",
          at(-0.13, 1.24, 0.12, 0.16),
        ],
      ),
    ],
    [
      // Bubble tea, with a straw as wide as it has to be
      "cup",
      "handR",
      make(
        [
          new CylinderGeometry(0.043, 0.034, 0.14, 10).rotateX(Math.PI / 2),
          "#c98f5c",
          at(-0.43, 0.79, 0.09),
          0.6,
        ],
        [
          new CylinderGeometry(0.036, 0.034, 0.035, 10).rotateX(Math.PI / 2),
          "#2a1610",
          at(-0.43, 0.79, 0.035),
          0.6,
        ],
        [
          new CylinderGeometry(0.046, 0.046, 0.012, 10).rotateX(Math.PI / 2),
          OWN,
          at(-0.43, 0.79, 0.165),
        ],
        [
          new CylinderGeometry(0.008, 0.008, 0.12, 5).rotateX(Math.PI / 2),
          OWN,
          at(-0.43, 0.785, 0.21, 0.12),
        ],
      ),
    ],
    [
      "phone",
      "handL",
      make(
        [new BoxGeometry(0.08, 0.16, 0.012), "#14161a", at(0.43, 0.76, 0.055)],
        [
          new BoxGeometry(0.07, 0.148, 0.004),
          "#a9d4ff",
          at(0.43, 0.76, 0.063),
          0.8,
          1,
        ],
      ),
    ],
    [
      "bag",
      "handR",
      make(
        [new BoxGeometry(0.1, 0.27, 0.25), OWN, at(-0.44, 0.52, 0.03)],
        [new BoxGeometry(0.012, 0.18, 0.12), "#e9e6dc", at(-0.43, 0.73, 0.03)],
      ),
    ],
    [
      // An umbrella, for the rain and for the sun
      "shade",
      "handR",
      make(
        [
          new CylinderGeometry(0.009, 0.009, 0.95, 5).rotateX(Math.PI / 2),
          "#c9ccd0",
          at(-0.43, 0.79, 0.42),
          0.9,
        ],
        [
          new SphereGeometry(0.62, 8, 3, 0, TAU, 0, 0.95)
            .scale(1, 0.62, 1)
            .rotateX(Math.PI / 2),
          OWN,
          at(-0.36, 0.84, 0.52),
        ],
        [
          inside(
            new SphereGeometry(0.61, 8, 3, 0, TAU, 0, 0.95)
              .scale(1, 0.6, 1)
              .rotateX(Math.PI / 2),
          ),
          "#3a3d42",
          at(-0.36, 0.84, 0.515),
        ],
      ),
    ],
    // The thin raincoat that is sold at every corner and worn on every scooter
    ["cape", "chest", make([cape(), OWN, undefined, 0.62])],
  ];
}
// What one sees from below
function inside(shape: BufferGeometry) {
  shape.getIndex()!.array.reverse();
  const normal = shape.getAttribute("normal");
  for (let i = 0; i < normal.count; i++)
    normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  return shape;
}
function cape() {
  // Down from his neck over his shoulders, wide enough for what he holds
  const [ROUND, rows] = [
    18,
    [
      [1.475, 0.085, 0.085, -0.01],
      [1.42, 0.17, 0.13, -0.01],
      [1.35, 0.27, 0.185, 0],
      [1.18, 0.345, 0.25, 0.03],
      [0.95, 0.39, 0.3, 0.05],
      [0.7, 0.42, 0.335, 0.06],
    ],
  ];
  const points: number[] = [];
  const index: number[] = [];
  rows.forEach(([y, rx, rz, z], row) => {
    for (let k = 0; k <= ROUND; k++) {
      const a = (k / ROUND) * TAU;
      const fold = 1 + 0.018 * row * Math.cos(a * 6 + 0.6);
      points.push(
        Math.sin(a) * rx * fold,
        y + 0.008 * row * Math.cos(a * 6),
        z + Math.cos(a) * rz * fold,
      );
      if (row && k) {
        const here = row * (ROUND + 1) + k;
        const over = here - ROUND - 1;
        index.push(over - 1, here - 1, here, over - 1, here, over);
      }
    }
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(points, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// One body with everything he might have, in four finenesses
function dressed(pack: Pack, kind: Animal): Fineness {
  const body = animalShape(pack, kind);
  const [whole] = body;
  const points = new BufferGeometry();
  const names = [
    "position",
    "normal",
    "tint",
    "skinIndex",
    "skinWeight",
    "part",
  ] as const;
  for (const name of names)
    points.setAttribute(name, whole.getAttribute(name).clone());
  // The colour of his fur goes onto his hands
  const skin = new Color(skins[kind]).convertLinearToSRGB();
  const part = points.getAttribute("part");
  const tint = points.getAttribute("tint");
  for (let i = 0; i < part.count; i++)
    if (part.getX(i) === 3)
      tint.setXYZ(
        i,
        tint.getX(i) * skin.r,
        tint.getY(i) * skin.g,
        tint.getZ(i) * skin.b,
      );
  let count = part.count;
  const more: BufferGeometry[] = [];
  const faces: [until: number, index: number[]][] = [];
  for (const [name, bone, shape] of things()) {
    const many = shape.getAttribute("position").count;
    const thing = new BufferGeometry();
    thing.setAttribute("position", shape.getAttribute("position"));
    const normal = new Int8Array(many * 4);
    const way = shape.getAttribute("normal");
    for (let i = 0; i < many; i++)
      normal.set(
        [way.getX(i), way.getY(i), way.getZ(i)].map((v) => Math.round(v * 127)),
        i * 4,
      );
    thing.setAttribute("normal", new BufferAttribute(normal, 4, true));
    thing.setAttribute("tint", shape.getAttribute("tint"));
    const joint = pack.bones.findIndex((each) => each.name === bone);
    const index = new Uint8Array(many * 4);
    const weight = new Uint8Array(many * 4);
    for (let i = 0; i < many; i++) {
      index[i * 4] = joint;
      weight[i * 4] = 255;
    }
    thing.setAttribute("skinIndex", new BufferAttribute(index, 4));
    thing.setAttribute("skinWeight", new BufferAttribute(weight, 4, true));
    thing.setAttribute(
      "part",
      new BufferAttribute(
        new Float32Array(many).fill(4 + extras.indexOf(name)),
        1,
      ),
    );
    // From across a square only what is on their heads and backs is seen, and
    // from the end of the street what is bigger than their heads
    faces.push([
      ["helmet", "straw", "shade", "cape"].includes(name)
        ? 3
        : ["phone", "cup"].includes(name)
          ? 1
          : 2,
      [...shape.getIndex()!.array].map((v) => v + count),
    ]);
    count += many;
    more.push(thing);
  }
  const all = mergeGeometries([points, ...more]);
  return body.map((shape, step) => {
    const geometry = new BufferGeometry();
    for (const [name, attribute] of Object.entries(all.attributes))
      geometry.setAttribute(name, attribute);
    return geometry.setIndex([
      ...shape.getIndex()!.array,
      ...faces.flatMap(([until, index]) => (step > until ? [] : index)),
    ]);
  }) as unknown as Fineness;
}

class Many {
  mesh: InstancedMesh;
  private act: InstancedBufferAttribute;
  private shirt: InstancedBufferAttribute;
  private slacks: InstancedBufferAttribute;
  constructor(
    shape: BufferGeometry,
    material: ReturnType<typeof folk>,
    most: number,
    { cast = false, mirrored = false },
  ) {
    this.mesh = new InstancedMesh(shape, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cast;
    this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = shade.folk;
    if (mirrored) this.mesh.layers.set(1);
    const each = (name: string) => {
      const attribute = new InstancedBufferAttribute(
        new Float32Array(most * 4),
        4,
      );
      shape.setAttribute(name, attribute);
      return attribute;
    };
    this.act = each("act");
    this.shirt = each("shirt");
    this.slacks = each("slacks");
  }
  clear() {
    this.mesh.count = 0;
  }
  put({ place, kind, shirt, slacks, fur, things, hue }: Someone, line: number) {
    const { mesh, act } = this;
    const k = mesh.count;
    if (k >= mesh.instanceMatrix.count) return;
    place.toArray(mesh.instanceMatrix.array, k * 16);
    act.setXYZW(k, line, things, hue, 0);
    const coat = kinds.indexOf(kind) * 4 + fur;
    this.shirt.setXYZW(k, shirt.r, shirt.g, shirt.b, coat);
    this.slacks.setXYZW(k, slacks.r, slacks.g, slacks.b, (hue * 5 + fur) % 6);
    mesh.count++;
  }
  send() {
    const { mesh } = this;
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    for (const item of [
      mesh.instanceMatrix,
      this.act,
      this.shirt,
      this.slacks,
    ]) {
      item.clearUpdateRanges();
      item.addUpdateRange(0, mesh.count * item.itemSize);
      item.needsUpdate = true;
    }
  }
}

// Up to where they are as fine as they can be, and up to where in between
const FINE = [5, 16, 34];
const SHINE = 26; // how far away the wet street still mirrors them
export const FEET = [0.14, 0.12, 0.26, 0.42] as const; // see Footing in shadows.ts

export class Crowd {
  group = new Group();
  private lots: Record<Animal, Many[]>;
  private all: Many[] = [];
  readonly moves: ReturnType<typeof bakeMoves>;
  private ball = new Sphere();
  private footing: Footing;

  constructor(pack: Pack, most: number, footing: Footing) {
    this.footing = footing;
    this.moves = bakeMoves(pack);
    const material = folk();
    this.lots = Object.fromEntries(
      kinds.map((kind) => [
        kind,
        this.shapes(pack, kind).map((shape, step) => {
          const made = new Many(shape, material, most, {
            cast: step < 2,
            mirrored: step > 3,
          });
          this.group.add(made.mesh);
          this.all.push(made);
          return made;
        }),
      ]),
    ) as Record<Animal, Many[]>;
  }

  // In four finenesses, and once more as the wet street mirrors them: there the
  // plainest will do
  private shapes(pack: Pack, kind: Animal) {
    const shapes = dressed(pack, kind);
    return [...shapes, twin(shapes[3])];
  }

  clear() {
    for (const lot of this.all) lot.clear();
  }
  // Somebody, if he is seen from here
  put(who: Someone, eye: Vector3, view: Frustum, reach: number, zoom: number) {
    const { ball, moves } = this;
    ball.center.setFromMatrixPosition(who.place);
    const far = ball.center.distanceTo(eye);
    if (far > reach) return;
    ball.center.y += 0.9;
    ball.radius = 1.4;
    // Behind one's back, his shadow may still be in front
    if (far > 14 && !view.intersectsSphere(ball)) return;
    const size = far * zoom;
    const lots = this.lots[who.kind];
    const line = moves.line(who.move, who.round);
    let step = 0;
    while (step < FINE.length && size > FINE[step]) step++;
    lots[step].put(who, line);
    if (far < SHINE) {
      lots[4].put(who, line);
      this.footing.put(who.place, ...FEET);
    }
  }
  send() {
    for (const lot of this.all) lot.send();
  }
  // One of each in one of its finenesses, with everything there is
  rehearse(step: Step) {
    this.clear();
    for (const kind of kinds)
      for (const lot of [step, 4])
        this.lots[kind][lot].put(
          {
            kind,
            size: 1,
            shirt: new Color("#fff"),
            slacks: new Color("#fff"),
            fur: 0,
            things: having(...extras),
            hue: 0,
            move: "stand",
            round: 0,
            place: new Matrix4(),
          },
          this.moves.line("stand", 0),
        );
    this.send();
  }
}

// --- What they look like ---------------------------------------------------------
const shirts = [
  "#c9503c",
  "#2f6f9e",
  "#e0b040",
  "#4f8a63",
  "#7a5a9a",
  "#e8e2d4",
  "#26314a",
  "#d98a9a",
  "#f2f0ea",
  "#8fb8c8",
  "#3a3d42",
  "#b9543a",
].map((tint) => new Color(tint));
// What the thin raincoats come in: a little of everything one can see from afar.
// By the same numbers as HUES in skins.ts, so that its sleeves are of its colour
export const HUES = [
  [0.75, 0.04, 0.03],
  [0.03, 0.14, 0.5],
  [0.85, 0.42, 0.02],
  [0.02, 0.02, 0.025],
  [0.8, 0.78, 0.72],
  [0.03, 0.3, 0.16],
  [0.8, 0.22, 0.34],
  [0.18, 0.32, 0.5],
].map(([r, g, b]) => new Color(r, g, b));
const trousers = [
  "#27324a",
  "#4a4238",
  "#6d7480",
  "#1d1f26",
  "#8a7a5e",
  "#3d5a78",
].map((tint) => new Color(tint));
const of = <T>(all: readonly T[], roll: () => number) =>
  all[Math.floor(roll() * all.length)];

const stand = new Object3D();
export function someone(
  roll: () => number,
  given: Partial<Someone> = {},
): Someone {
  let bits = 0;
  if (roll() < 0.2) bits |= having("pack");
  if (roll() < 0.12) bits |= having("cap");
  else if (roll() < 0.06) bits |= having("straw");
  if (roll() < 0.12) bits |= having("bag");
  return {
    kind: of(kinds, roll),
    // Every seventh is a child
    size: roll() < 0.14 ? 0.62 + roll() * 0.16 : 0.92 + roll() * 0.14,
    shirt: of(shirts, roll),
    slacks: of(trousers, roll),
    fur: Math.floor(roll() * 4),
    things: bits,
    hue: Math.floor(roll() * 8),
    move: "stand",
    round: roll(),
    place: new Matrix4(),
    ...given,
  };
}
// Puts him where he is
export function settle(
  who: Someone,
  x: number,
  y: number,
  z: number,
  heading: number,
  lean = 0,
) {
  stand.position.set(x, y, z);
  stand.rotation.set(0, heading, lean);
  stand.scale.setScalar(who.size);
  stand.updateMatrix();
  who.place.copy(stand.matrix);
}
