import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  Object3D,
  PlaneGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import type { Material } from "three";
import type { SkyLook } from "../sky";
import type { Voice } from "../synth";
import {
  at,
  ball,
  Clay,
  dice,
  drum,
  lathe,
  limb,
  paint,
  plate,
  polygon,
  sweep,
  TAU,
  toy,
  v3,
} from "../worldKit";
import type { Coat, Look, Shop, Toy } from "../worldKit";

// The lion travels: in every language of the site its desk stands on an island
// of another country (src/worlds/<language>.ts, one download each). A country
// brings its own light and way of drawing, its sky and what flies in it, what
// the lion wears and holds, the landmarks behind the desk, and a joke or two
// for whoever taps on them. This file is what those countries are built with.

// Things on the desk a country may leave out, to put its own there
export type Spare =
  | "floor"
  | "bulb"
  | "rays"
  | "mug"
  | "books"
  | "succulent"
  | "pothos";

export type Country = {
  look: Look;
  sky?: SkyLook;
  haze?: number; // how far LAI, behind the lion, fades into the sky (0…1)
  gate?(clay: Clay): void; // flown through between two works; radius about 1
  without?: readonly Spare[];
  span?: number; // units across the hero's box; more makes everything smaller
  voice?: Voice;
  // What the record on the desk plays: [semitones from middle C, beats]
  song?: readonly (readonly [number | null, number])[];
  beat?: number; // seconds
  build(stage: Stage): Show | Promise<Show>;
};
export type Show = {
  // In the desk's space, like everything here. `say` is the lion's comment.
  taps?: { at: Vector3; r: number; go?(): void; say?: string }[];
  tick?(time: number, dt: number, age: number): void;
};
// The desk's space: its top is y = 0 and 14.7 × 3.8 wide, the ground −4.1; the
// lion sits behind it at z = −2.6, its head 1.24 in radius with a mane to 2.6.
export type Stage = Shop & {
  group: Group;
  head: Group; // origin: the middle of the head
  neck: Group;
  arm: Group; // the raised one, and where its paw holds things
  hand: Vector3;
  body: Toy; // pops up piece by piece (Clay.from), wobbles when touched
  skin: Toy; // for what moves by itself
  leafy: Toy; // like body, seen from both sides
  // On a phone the headline stands right over the lion: what is up there makes
  // room for it (changes when the phone is turned, so to be asked in `tick`)
  readonly narrow: boolean;
  mesh(geometry: BufferGeometry, material?: Material, parent?: Object3D): Mesh;
  arrive(delay: number): number; // the same pop, for what moves by itself
  pluck(semitone: number, delay?: number): void;
  tune(notes: readonly (number | null)[], beat?: number): void;
  drums(pitch: number, delay?: number, length?: number, noisy?: boolean): void;
  notes(from: Vector3, amount: number): void;
  sparks(from: Vector3, amount: number): void;
  steam(from: Vector3, amount: number): void;
};

export const GROUND = -4.1;
export const PI = Math.PI;
type Point = readonly [number, number, number];

// --- Shapes -----------------------------------------------------------------
// Twelve triangles: windows, steps, tiles, everything small and square
export const brick = (w: number, h: number, d: number) =>
  new BoxGeometry(w, h, d);

// Flat faces instead of round ones: rock, ice, folded paper
export function facets(geometry: BufferGeometry) {
  const flat = geometry.getIndex() ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

// A number that belongs to a place: neighbours that share a corner agree on it
const scatter = (x: number, y: number, z: number, seed: number) => {
  const n =
    Math.sin(
      Math.round(x * 90) * 12.9898 +
        Math.round(y * 90) * 78.233 +
        Math.round(z * 90) * 37.719 +
        seed,
    ) * 43758.5453;
  return n - Math.floor(n);
};
export function rock(
  seed: number,
  sx: number,
  sy = sx,
  sz = sx,
  detail = 1,
  rough = 0.3,
) {
  const geometry = new IcosahedronGeometry(1, detail);
  const p = geometry.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 - rough / 2 + scatter(x, y, z, seed) * rough;
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  return facets(geometry);
}

// Part of a turned shape, `angle` wide: umbrellas, melons, balloons
export const segment = (
  profile: readonly (readonly [number, number])[],
  from: number,
  angle: number,
  sides = 2,
) =>
  new LatheGeometry(
    profile.map(([x, y]) => new Vector2(x, y)),
    sides,
    from,
    angle,
  );

// Through a few points, as thick as you like
export const cord = (
  points: readonly Point[],
  r: number | ((t: number) => number),
  steps = points.length * 5,
  sides = 6,
  closed = false,
) =>
  sweep(
    new CatmullRomCurve3(
      points.map(([x, y, z]) => v3(x, y, z)),
      closed,
    ),
    typeof r === "number" ? () => r : r,
    steps,
    sides,
  );

// A roof with a triangular front, standing on y = 0
export const gable = (w: number, h: number, d: number) =>
  plate(
    polygon([
      [-w / 2, 0],
      [w / 2, 0],
      [0, h],
    ]),
    d,
    0,
  );

// A sheet over a rectangle, its height a function of the place on it
export function sheet(
  w: number,
  d: number,
  nx: number,
  nz: number,
  height: (x: number, z: number, i: number, j: number) => number,
  shade: (x: number, z: number) => number = () => 0,
) {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * w;
      const z = (j / nz - 0.5) * d;
      position.push(x, height(x, z, i, j), z);
      uv.push(i / nx, shade(x, z));
      if (i === nx || j === nz) continue;
      const a = j * (nx + 1) + i;
      const c = a + nx + 1;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// The tiled roof of East Asia: hipped, hollow in its slope, with corners that
// sweep up. Its eaves are at y = 0, the ridge (`ridge` of the width) at h.
export function roof(
  w: number,
  d: number,
  h: number,
  {
    ridge = 0.5,
    lift = h * 0.32,
    curve = 1.7,
    tiles = 0.05,
    nx = 30,
    nz = 16,
  } = {},
) {
  const edge = (w / 2) * ridge;
  const out = (x: number, z: number) => {
    const a = Math.max(0, (Math.abs(x) - edge) / (w / 2 - edge + 1e-6));
    return [a, Math.abs(z) / (d / 2)] as const;
  };
  const height = (x: number, z: number, i: number, j: number) => {
    const [a, b] = out(x, z);
    const corner = (Math.abs(x) / (w / 2)) * b;
    return (
      h * (1 - Math.max(a, b)) ** curve +
      lift * corner ** 4 +
      ((b >= a ? i : j) % 2 ? tiles : 0)
    );
  };
  const top = sheet(w, d, nx, nz, height, (x, z) => 1 - Math.max(...out(x, z)));
  // The edge has a thickness
  const p = top.getAttribute("position");
  const row = nx + 1;
  const round = [
    ...Array.from({ length: nx }, (_, i) => nz * row + i),
    ...Array.from({ length: nz }, (_, j) => (nz - j) * row + nx),
    ...Array.from({ length: nx }, (_, i) => nx - i),
    ...Array.from({ length: nz }, (_, j) => j * row),
  ];
  const position = [...(p.array as Float32Array)];
  const normal = [...(top.getAttribute("normal").array as Float32Array)];
  const uv = [...(top.getAttribute("uv").array as Float32Array)];
  const index = [...top.getIndex()!.array];
  round.forEach((from, k) => {
    const to = round[(k + 1) % round.length];
    const base = position.length / 3;
    const [ax, ay, az] = [p.getX(from), p.getY(from), p.getZ(from)];
    const [bx, by, bz] = [p.getX(to), p.getY(to), p.getZ(to)];
    const [nx2, nz2] = [bz - az, ax - bx].map((v) => -v);
    const long = Math.hypot(nx2, nz2) || 1;
    const thick = Math.max(0.08, h * 0.09);
    position.push(ax, ay, az, bx, by, bz);
    position.push(ax, ay - thick, az, bx, by - thick, bz);
    for (let i = 0; i < 4; i++) {
      normal.push(-nx2 / long, 0, -nz2 / long);
      uv.push(0, 0);
    }
    index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  });
  top.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// --- What an island is made of ------------------------------------------------
export function island(
  clay: Clay,
  {
    r = 9.3,
    top,
    rim = top,
    under,
    seed = 5,
    deep = 4.6,
    thick = 0.5,
  }: {
    r?: number;
    top: Coat | string;
    rim?: Coat | string;
    under: Coat | string;
    seed?: number;
    deep?: number;
    thick?: number;
  },
) {
  const y = GROUND;
  clay.from(0, y, 0, 0);
  clay.add(
    lathe(
      [
        [0, y - 0.02],
        [r - 0.24, y - 0.02],
        [r - 0.24, y],
        [0, y],
      ],
      64,
    ),
    top,
  );
  clay.add(
    lathe(
      [
        [r - 0.6, y - thick],
        [r - 0.1, y - thick],
        [r, y - thick + 0.12],
        [r, y - 0.08],
        [r - 0.08, y + 0.02],
        [r - 0.26, y + 0.02],
        [r - 0.32, y - 0.02],
      ],
      64,
    ),
    rim,
  );
  const cone = new LatheGeometry(
    [
      [0, -deep],
      [r * 0.12, -deep * 0.94],
      [r * 0.26, -deep * 0.76],
      [r * 0.44, -deep * 0.6],
      [r * 0.6, -deep * 0.42],
      [r * 0.8, -deep * 0.24],
      [r * 0.95, -thick * 0.9],
    ].map(([x, h]) => new Vector2(x, h)),
    30,
  );
  const p = cone.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, h, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (h > -thick) continue;
    const k = 0.86 + scatter(x, h, z, seed) * 0.3;
    p.setXYZ(i, x * k, h * (0.9 + scatter(z, h, x, seed) * 0.24), z * k);
  }
  clay.add(facets(cone.translate(0, y, 0)), under);
}

export const place = (
  x: number,
  z: number,
  yaw = 0,
  scale = 1,
  y = GROUND,
): Matrix4 => at(x, y, z, 0, yaw, 0, scale);
// A part of something that stands at `on`
export const upon = (on: Matrix4, ...where: Parameters<typeof at>) =>
  at(...where).premultiply(on);

// --- Plants -------------------------------------------------------------------
// Cherry, plum, orange, maple: a crooked trunk under clouds of leaves
export function tree(
  clay: Clay,
  on: Matrix4,
  {
    h = 4,
    trunk = "#6b3f2a",
    leaves,
    seed = 3,
    spread = 1.5,
    puffs = 9,
    size = 0.85,
    lean = 0.4,
  }: {
    h?: number;
    trunk?: string;
    leaves: readonly string[];
    seed?: number;
    spread?: number;
    puffs?: number;
    size?: number;
    lean?: number;
  },
) {
  const roll = dice(seed);
  clay.add(
    cord(
      [
        [0, 0, 0],
        [lean * 0.7, h * 0.3, 0.1],
        [-lean * 0.2, h * 0.6, 0],
        [lean * 0.4, h * 0.88, 0],
      ],
      (t) => h * (0.075 - t * 0.045),
      12,
      8,
    ).applyMatrix4(on),
    { tint: trunk, gloss: 0.15 },
  );
  for (const s of [-1, 1])
    clay.add(
      cord(
        [
          [lean * 0.1, h * 0.5, 0],
          [s * spread * 0.4, h * 0.66, s * 0.2],
          [s * spread * 0.75, h * 0.8, s * 0.3],
        ],
        (t) => h * (0.04 - t * 0.022),
        8,
        6,
      ).applyMatrix4(on),
      { tint: trunk, gloss: 0.15 },
    );
  for (let i = 0; i < puffs; i++) {
    const a = i * 2.4 + roll();
    const far = spread * Math.sqrt((i + 0.4) / puffs);
    const r = size * (0.75 + roll() * 0.5);
    clay.add(
      ball(r, r * 0.78, r, 12, 9),
      { tint: leaves[Math.floor(roll() * leaves.length)], gloss: 0.12 },
      upon(
        on,
        Math.cos(a) * far + lean * 0.3,
        h * 0.92 + (1 - far / spread) * size * 0.9 + (roll() - 0.5) * 0.4,
        Math.sin(a) * far * 0.8,
      ),
    );
  }
}

export function palm(
  clay: Clay,
  on: Matrix4,
  {
    h = 6,
    lean = 1.2,
    trunk = "#a5713d",
    leaf = "#2f9e4f",
    tip = "#8fd05a",
    fronds = 9,
    long = 2.6,
    fruit,
  }: {
    h?: number;
    lean?: number;
    trunk?: string;
    leaf?: string;
    tip?: string;
    fronds?: number;
    long?: number;
    fruit?: string;
  } = {},
) {
  clay.add(
    cord(
      [
        [0, 0, 0],
        [lean * 0.18, h * 0.35, 0],
        [lean * 0.55, h * 0.72, 0],
        [lean, h, 0],
      ],
      (t) => 0.24 - t * 0.09 + (Math.round(t * 28) % 2) * 0.025,
      28,
      8,
    ).applyMatrix4(on),
    { tint: trunk, gloss: 0.15 },
  );
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * TAU + 0.3;
    const up = 0.55 + (i % 3) * 0.32;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    clay.add(
      sweep(
        new CatmullRomCurve3([
          v3(lean, h, 0),
          v3(lean + c * long * 0.42, h + up, s * long * 0.42),
          v3(lean + c * long * 0.8, h + up * 0.4, s * long * 0.8),
          v3(lean + c * long, h - 0.75 - (i % 2) * 0.35, s * long),
        ]),
        (t) => 0.03 + Math.sin(Math.min(1, t * 1.08) * PI) ** 0.7 * 0.36,
        9,
        6,
        0.12,
        v3(0, 1, 0),
      ).applyMatrix4(on),
      { tint: leaf, to: tip, gloss: 0.35 },
    );
  }
  if (fruit)
    for (let i = 0; i < 4; i++)
      clay.add(
        ball(0.24, 0.27, 0.24, 10, 8),
        { tint: fruit, gloss: 0.4 },
        upon(
          on,
          lean + Math.cos(i * 1.7) * 0.3,
          h - 0.25,
          Math.sin(i * 1.7) * 0.3,
        ),
      );
}

// Needle trees, layer over layer
export function fir(
  clay: Clay,
  on: Matrix4,
  h: number,
  tint: string,
  tip = tint,
  layers = 4,
) {
  clay.add(drum(h * 0.05, h * 0.25, 8), "#6b4630", upon(on));
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const r = h * 0.3 * (1 - t * 0.72);
    clay.add(
      lathe(
        [
          [0, 0.02 * h],
          [r, 0],
          [r * 0.94, h * 0.03],
          [0.01, h * 0.36],
        ],
        12,
      ),
      { tint, to: tip, gloss: 0.12 },
      upon(on, 0, h * (0.15 + t * 0.6), 0),
    );
  }
}

// --- His relatives --------------------------------------------------------------
// Every country has a lion of its own: guardians in stone, lions on bridges,
// lions of fortune. They all turn out to be family of the one at the desk, and
// it shows: round glasses, headphones. Sits facing +z, about 3 tall.
export function guardian(
  clay: Clay,
  on: Matrix4,
  {
    fur = "#ffb01f",
    mane = "#b8590f",
    muzzle = "#ffe3b4",
    line = "#12182c",
    phones = "#0a47d8",
    base,
    gloss = 0.3,
    waves = false, // its left arm is somebody else's to move
    curls = false, // a carved mane instead of a hairy one
  }: {
    fur?: string;
    mane?: string;
    muzzle?: string;
    line?: string;
    phones?: string | null;
    base?: string;
    gloss?: number;
    waves?: boolean;
    curls?: boolean;
  } = {},
) {
  const y = base ? 0.42 : 0;
  const skin: Coat = { tint: fur, gloss };
  const hair: Coat = { tint: mane, gloss: gloss * 0.7 };
  if (base) {
    clay.add(
      brick(1.7, 0.42, 2),
      { tint: base, gloss: 0.2 },
      upon(on, 0, 0.21, 0),
    );
  }
  clay.add(ball(0.66, 0.62, 0.78, 14, 10), skin, upon(on, 0, y + 0.58, -0.3));
  clay.add(ball(0.52, 0.76, 0.5, 14, 10), skin, upon(on, 0, y + 1.12, 0.2));
  for (const s of [-1, 1]) {
    clay.add(
      ball(0.26, 0.17, 0.46, 10, 8),
      skin,
      upon(on, 0.58 * s, y + 0.17, 0.22),
    );
    if (waves && s > 0) continue;
    clay.add(
      limb(
        v3(0.34 * s, y + 1.2, 0.44),
        v3(0.34 * s, y + 0.2, 0.66),
        0.19,
        0.16,
        10,
      ),
      skin,
      on.clone(),
    );
    clay.add(
      ball(0.21, 0.15, 0.29, 10, 8),
      skin,
      upon(on, 0.34 * s, y + 0.15, 0.78),
    );
  }
  clay.add(
    cord(
      [
        [0, y + 0.4, -0.95],
        [0.5, y + 0.6, -1.25],
        [0.42, y + 1.3, -1.25],
      ],
      0.09,
      10,
      7,
    ).applyMatrix4(on),
    skin,
  );
  clay.add(ball(0.22, 0.32, 0.22, 10, 8), hair, upon(on, 0.42, y + 1.5, -1.25));
  // The head, 0.55 in radius, in a mane of two rings
  const face = upon(on, 0, y + 2.18, 0.42);
  for (const [count, out, back, r] of [
    [13, 0.98, -0.14, 0.24],
    [11, 0.78, 0.1, 0.22],
  ])
    for (let i = 0; i < count; i++) {
      const a = ((i + (count % 2) * 0.5) / count) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      if (curls)
        clay.add(
          ball(r * 1.05, r * 1.05, r * 0.9, 9, 7),
          hair,
          upon(face, c * out * 0.8, s * out * 0.78, back),
        );
      else
        clay.add(
          limb(
            v3(c * 0.4, s * 0.4, back + 0.1),
            v3(c * out, s * out - 0.06, back - 0.1),
            r,
            0.05,
            7,
          ),
          hair,
          face.clone(),
        );
    }
  clay.add(ball(0.56, 0.53, 0.5, 16, 12), skin, face.clone());
  for (const s of [-1, 1]) {
    clay.add(
      ball(0.17, 0.17, 0.1, 10, 8),
      skin,
      upon(face, 0.46 * s, 0.5, 0.06),
    );
    clay.add(
      ball(0.2, 0.16, 0.18, 10, 8),
      { tint: muzzle, gloss },
      upon(face, 0.14 * s, -0.18, 0.46),
    );
    clay.add(
      ball(0.13, 0.15, 0.07, 10, 8),
      { tint: "#ffffff", glow: 0.2 },
      upon(face, 0.2 * s, 0.12, 0.46),
    );
    clay.add(
      ball(0.06, 0.08, 0.04, 8, 6),
      { tint: line, gloss: 1 },
      upon(face, 0.18 * s, 0.12, 0.52),
    );
    clay.add(
      new TorusGeometry(0.185, 0.032, 6, 18),
      { tint: line, gloss: 0.8 },
      upon(face, 0.21 * s, 0.12, 0.51),
    );
  }
  clay.add(
    limb(v3(-0.05, 0.14, 0.53), v3(0.05, 0.14, 0.53), 0.026, 0.026, 6),
    line,
    face.clone(),
  );
  clay.add(
    ball(0.13, 0.09, 0.08, 10, 8),
    { tint: "#4a2410", gloss: 0.8 },
    upon(face, 0, -0.06, 0.62),
  );
  if (phones) {
    clay.add(
      new TorusGeometry(0.86, 0.065, 6, 24, PI),
      { tint: phones, gloss: 0.8 },
      upon(face, 0, 0.06, 0.06),
    );
    for (const s of [-1, 1])
      clay.add(
        drum(0.3, 0.2, 14, 0.05).applyMatrix4(at(0, 0, 0, 0, 0, -(PI / 2) * s)),
        { tint: phones, gloss: 0.8 },
        upon(face, 0.76 * s, 0.02, 0.1),
      );
  }
  return face; // for a hat
}

// --- Lamps and lines ------------------------------------------------------------
// A paper or silk lantern hanging from y = 0
export function lantern(
  clay: Clay,
  on: Matrix4,
  {
    r = 0.4,
    tall = 1,
    tint = "#e8332a",
    to,
    cap = "#f3b73c",
    glow = 0.75,
    tassel = true,
    sides = 12,
  }: {
    r?: number;
    tall?: number;
    tint?: string;
    to?: string;
    cap?: string;
    glow?: number;
    tassel?: boolean;
    sides?: number;
  } = {},
) {
  const h = r * tall;
  clay.add(
    lathe(
      [
        [r * 0.42, -h * 1.9],
        [r * 0.78, -h * 1.66],
        [r, -h],
        [r * 0.78, -h * 0.34],
        [r * 0.42, -h * 0.1],
      ],
      sides,
    ),
    { tint, to, gloss: 0.3, glow },
    on.clone(),
  );
  for (const y of [-h * 0.12, -h * 2.02])
    clay.add(
      drum(r * 0.46, h * 0.16, sides),
      { tint: cap, gloss: 0.8 },
      upon(on, 0, y, 0),
    );
  if (tassel)
    clay.add(
      limb(v3(0, -h * 2, 0), v3(0, -h * 3, 0), r * 0.05, r * 0.14, 6),
      { tint: cap, gloss: 0.3 },
      on.clone(),
    );
}

// Points around a circle, for what is worn, twisted or bent into a ring
export const loop = (
  count: number,
  point: (a: number, i: number) => Point,
): Point[] =>
  Array.from({ length: count }, (_, i) => point((i / count) * TAU, i));

// A striped awning: from the wall (y = 0) out over the counter, scallops below
export function awning(
  clay: Clay,
  on: Matrix4,
  w: number,
  d: number,
  tints: readonly string[],
  strips = 8,
  drop = d * 0.45,
) {
  const step = w / strips;
  for (let i = 0; i < strips; i++) {
    const x = (i + 0.5) * step - w / 2;
    const coat: Coat = { tint: tints[i % tints.length], gloss: 0.2 };
    clay.add(
      brick(step, 0.05, Math.hypot(d, drop)),
      coat,
      upon(on, x, -drop / 2, d / 2, Math.atan2(drop, d)),
    );
    clay.add(
      drum(step / 2, 0.05, 12, 0).applyMatrix4(at(0, 0, 0, PI / 2)),
      coat,
      upon(on, x, -drop - 0.02, d),
    );
  }
}

// A line between two points, and something hung on it every so often
export function bunting(
  clay: Clay,
  a: Point,
  b: Point,
  sag: number,
  count: number,
  piece: (on: Matrix4, i: number) => void,
  line = "#3a3140",
  within = new Matrix4(), // the ends are given in this place's own space
) {
  const spot = (t: number): Point => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  clay.add(
    cord([0, 0.25, 0.5, 0.75, 1].map(spot), 0.025, 14, 4),
    line,
    within.clone(),
  );
  const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = spot((i + 0.5) / count);
    piece(upon(within, x, y, z, 0, yaw, 0), i);
  }
}

// A road around the island, `w` wide
export function lane(
  clay: Clay,
  r: number,
  w: number,
  coat: Coat | string,
  y = GROUND + 0.03,
) {
  clay.add(
    lathe(
      [
        [r + w / 2, y],
        [r - w / 2, y],
      ],
      96,
    ),
    coat,
  );
}
// Something every so often along it, turned the way the road goes
export function along(
  r: number,
  count: number,
  piece: (on: Matrix4, i: number) => void,
  y = GROUND + 0.05,
) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    piece(at(Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0), i);
  }
}

// A flat band around the island that swings in and out: waves, promenades
export function ribbon(
  r: (a: number) => number,
  w: number | ((a: number) => number),
  y: number,
  steps = 180,
) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const half = (typeof w === "number" ? w : w(a)) / 2;
    for (const side of [-1, 1]) {
      const far = r(a) + side * half;
      position.push(Math.cos(a) * far, y, Math.sin(a) * far);
      normal.push(0, 1, 0);
      uv.push(i / steps, (side + 1) / 2);
    }
    if (i === steps) continue;
    const k = i * 2;
    index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// A lion cub on two legs, 1.6 tall, facing +z: for crowds, bands and towers
export function cub(
  clay: Clay,
  on: Matrix4,
  {
    shirt = "#ffffff",
    phones = "#0a47d8",
    fur = "#ffb01f",
    mane = "#b8590f",
    legs = "#2a3a7a",
    arms = [
      [0.42, 0.42, 0.18],
      [-0.42, 0.42, 0.18],
    ] as readonly Point[], // where its paws are
  } = {},
) {
  const skin: Coat = { tint: fur, gloss: 0.3 };
  clay.add(
    ball(0.33, 0.38, 0.28, 12, 8),
    { tint: shirt, gloss: 0.2 },
    upon(on, 0, 0.56, 0),
  );
  for (const s of [-1, 1]) {
    clay.add(
      limb(v3(0.15 * s, 0.36, 0), v3(0.17 * s, 0.1, 0.02), 0.14, 0.12, 7),
      { tint: legs, gloss: 0.2 },
      on.clone(),
    );
    clay.add(ball(0.14, 0.08, 0.2, 8, 6), skin, upon(on, 0.18 * s, 0.07, 0.08));
  }
  arms.forEach(([x, y, z]) => {
    clay.add(
      limb(v3(Math.sign(x) * 0.27, 0.74, 0.02), v3(x, y, z), 0.1, 0.085, 7),
      { tint: shirt, gloss: 0.2 },
      on.clone(),
    );
    clay.add(ball(0.1, 0.1, 0.1, 7, 5), skin, upon(on, x, y, z));
  });
  const face = upon(on, 0, 1.18, 0.05);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    clay.add(
      limb(
        v3(Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.02),
        v3(Math.cos(a) * 0.62, Math.sin(a) * 0.6, -0.14),
        0.17,
        0.03,
        6,
      ),
      mane,
      face.clone(),
    );
  }
  clay.add(ball(0.3, 0.3, 0.2, 9, 7), mane, upon(face, 0, 0, -0.16));
  clay.add(ball(0.36, 0.34, 0.31, 13, 10), skin, face.clone());
  for (const s of [-1, 1]) {
    clay.add(ball(0.11, 0.11, 0.07, 7, 5), skin, upon(face, 0.28 * s, 0.34, 0));
    clay.add(
      ball(0.12, 0.09, 0.09, 8, 6),
      { tint: "#ffe3b4", gloss: 0.3 },
      upon(face, 0.09 * s, -0.12, 0.28),
    );
    clay.add(
      ball(0.085, 0.095, 0.05, 8, 6),
      { tint: "#ffffff", glow: 0.2 },
      upon(face, 0.13 * s, 0.07, 0.28),
    );
    clay.add(
      ball(0.04, 0.05, 0.03, 6, 5),
      { tint: "#12182c", gloss: 1 },
      upon(face, 0.12 * s, 0.07, 0.325),
    );
    clay.add(
      new TorusGeometry(0.12, 0.022, 4, 12),
      "#12182c",
      upon(face, 0.135 * s, 0.07, 0.315),
    );
    clay.add(
      drum(0.16, 0.1, 10).applyMatrix4(at(0, 0, 0, 0, 0, -(PI / 2) * s)),
      { tint: phones, gloss: 0.8 },
      upon(face, 0.42 * s, 0, 0),
    );
  }
  clay.add(
    new TorusGeometry(0.46, 0.035, 5, 14, PI),
    { tint: phones, gloss: 0.8 },
    upon(face, 0, 0.02, 0),
  );
  clay.add(ball(0.07, 0.05, 0.04, 7, 5), "#4a2410", upon(face, 0, -0.04, 0.37));
}

// An onion dome of coloured strips that may wind around it
export function onion(
  clay: Clay,
  on: Matrix4,
  r: number,
  tints: readonly string[],
  { strips = 12, twist = 0, tall = 1, gloss = 0.75 } = {},
) {
  const profile: [number, number][] = [
    [0.62, 0],
    [0.86, 0.18],
    [1, 0.46],
    [0.95, 0.78],
    [0.72, 1.08],
    [0.4, 1.34],
    [0.16, 1.62],
    [0.05, 1.95],
  ];
  const across = 3;
  for (let k = 0; k < strips; k++) {
    const position: number[] = [];
    const index: number[] = [];
    profile.forEach(([w, h], j) => {
      for (let i = 0; i <= across; i++) {
        const u = i / across;
        const a = ((k + u) / strips) * TAU + h * twist;
        // Each strip bulges a little
        const out = r * w * (1 + Math.sin(u * PI) * 0.07);
        position.push(Math.cos(a) * out, h * r * tall, Math.sin(a) * out);
        if (i === across || j === profile.length - 1) continue;
        const c = j * (across + 1) + i;
        const d = c + across + 1;
        index.push(c, d, c + 1, c + 1, d, d + 1);
      }
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    clay.add(geometry, { tint: tints[k % tints.length], gloss }, on.clone());
  }
}

// --- Written and painted signs ------------------------------------------------
// Each is painted on its own part of one picture, so they cost one draw call
export type Print = {
  px: readonly [number, number];
  size: readonly [number, number];
  on: Matrix4;
  draw(c: CanvasRenderingContext2D, w: number, h: number): void;
  glow?: number;
  gloss?: number;
  round?: boolean; // only the circle inside it
};
export function prints(
  stage: Stage,
  list: readonly Print[],
  parent: Object3D = stage.group,
) {
  const side = 1024;
  let x = 0;
  let y = 0;
  let tall = 0;
  const spots = list.map(({ px: [w, h] }) => {
    if (x + w > side) {
      x = 0;
      y += tall + 2;
      tall = 0;
    }
    const spot = [x, y] as const;
    x += w + 2;
    tall = Math.max(tall, h);
    return spot;
  });
  const high = 2 ** Math.ceil(Math.log2(Math.max(64, y + tall)));
  const picture = stage.keep(
    paint(side, high, (c) =>
      list.forEach(({ px: [w, h], draw }, i) => {
        c.save();
        c.translate(...spots[i]);
        c.beginPath();
        c.rect(0, 0, w, h);
        c.clip();
        draw(c, w, h);
        c.restore();
      }),
    ),
  );
  picture.anisotropy = 4;
  const clay = new Clay();
  list.forEach(({ px: [w, h], size, on, glow = 0, gloss = 0.2, round }, i) => {
    const plane = round
      ? new CircleGeometry(size[0] / 2, 40)
      : new PlaneGeometry(...size);
    const uv = plane.getAttribute("uv");
    for (let k = 0; k < uv.count; k++)
      uv.setXY(
        k,
        (spots[i][0] + uv.getX(k) * w) / side,
        1 - (spots[i][1] + (1 - uv.getY(k)) * h) / high,
      );
    clay.add(plane, { tint: "#ffffff", gloss, glow }, on);
  });
  const skin = stage.keep(toy({ picture, lamps: 2 }));
  skin.uniforms.uLamps = stage.skin.uniforms.uLamps;
  skin.uniforms.uLampTint = stage.skin.uniforms.uLampTint;
  return stage.mesh(clay.build({ uv: true }), skin, parent);
}
// One line of writing, as large as fits
export function write(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  wide: number,
  color: string,
  font = '"Noto Sans TC", "Noto Sans CJK TC", sans-serif',
  weight = 900,
) {
  c.font = `${weight} ${size}px ${font}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const w = c.measureText(text).width;
  if (w > wide) c.font = `${weight} ${(size * wide) / w}px ${font}`;
  c.fillStyle = color;
  c.fillText(text, x, y);
}

// --- What moves ---------------------------------------------------------------
// Something that is built once and moves as a whole
export function thing(
  stage: Stage,
  make: (clay: Clay) => void,
  parent: Object3D = stage.group,
  material: Material = stage.skin,
) {
  const node = new Group();
  const clay = new Clay();
  make(clay);
  stage.mesh(clay.build(), material, node);
  parent.add(node);
  return node;
}

// What stands tall behind the desk, in a mesh of its own. On a phone, where the
// headline is above it, it is only `share` as high, and as wide if it stands on
// one `foot`. What comes back is to be called in `tick`.
export function skyline(
  stage: Stage,
  share: number,
  make: (clay: Clay) => void,
  foot?: readonly [x: number, z: number],
) {
  const clay = new Clay();
  make(clay);
  const mesh = stage.mesh(clay.build({ pops: true }), stage.body);
  const [x, z] = foot ?? [0, 0];
  return () => {
    const high = stage.narrow ? share : 1;
    const wide = foot ? high : 1;
    mesh.scale.set(wide, high, wide);
    mesh.position.set(x * (1 - wide), GROUND * (1 - high), z * (1 - wide));
  };
}

// Many copies of one small thing, put in place anew in every frame
export function swarm(
  stage: Stage,
  clay: Clay,
  count: number,
  move: (node: Object3D, i: number, time: number) => void,
) {
  const mesh = stage.keep(
    new InstancedMesh(stage.keep(clay.build()), stage.skin, count),
  );
  mesh.frustumCulled = false;
  stage.group.add(mesh);
  const node = new Object3D();
  return (time: number) => {
    for (let i = 0; i < count; i++) {
      node.scale.setScalar(1);
      move(node, i, time);
      node.updateMatrix();
      mesh.setMatrixAt(i, node.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// Around the island, facing the way it goes. `turn` in radians.
export function circle(
  node: Object3D,
  r: number,
  turn: number,
  y = GROUND,
  squash = 1,
) {
  node.position.set(Math.cos(turn) * r, y, Math.sin(turn) * r * squash);
  node.rotation.y = Math.atan2(-Math.cos(turn) * squash, -Math.sin(turn));
}

// 0 → 1 → 0 after `kick()`: what taps set off
export function pulse(seconds: number) {
  let left = 0;
  return {
    kick: () => void (left = seconds),
    tick(dt: number) {
      left = Math.max(0, left - dt);
      return left / seconds;
    },
  };
}
