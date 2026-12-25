import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  LatheGeometry,
  OctahedronGeometry,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import type { BufferGeometry, Group } from "three";
import { at, dice, sweep, TAU, v3 } from "../worldKit";
import type { Coat as Clothes, Clay } from "../worldKit";
import type { EggId } from "../data/city";
import type { Coat } from "./facades";
import type { Plant } from "./greens";
import { builder, side } from "./homes";
import type { Side, Site } from "./homes";
import type { Weather } from "./rain";
import type { Painter } from "./signs";
import type { Sound } from "./sound";
import type { Steam } from "./steam";
import type { World } from "./world";

// What the special places of LAI CITY are built with: roofs of tiles whose ends
// sweep up, lanterns, stone lions, painted boards.

// Something to find, by its name in src/data/city.ts
export type Egg = {
  id: EggId;
  x: number;
  z: number;
  reach: number; // how close he has to come
  // What happens there then
  play?: () => void;
  // Only now is it there
  when?: () => boolean;
};

// What a place may do once the game runs; world.ts fills it in
export type Stage = {
  time: number;
  hour: number; // as in sky.ts
  weather: Weather; // as in rain.ts
  me: World["me"];
  sound: Sound;
  shake(power: number): void;
  // He is quicker on his feet for so many seconds
  boost(seconds: number): void;
  // What the camera shows meanwhile
  show(from: Vector3, to: Vector3, seconds: number): void;
  // Whether the camera looks that way (or at the moon), and how exactly
  sees(way?: Vector3, exact?: number): boolean;
  // Those who ride a scooter
  riders: readonly { x: number; z: number }[];
};

// Where a street lamp is, and how far its light goes on the ground
export type Lamp = { x: number; y: number; z: number; reach?: number };

export type Place = Site & {
  plants: Plant[];
  steam: Steam;
  group: Group;
  // Where nobody parks
  clear: { x: number; z: number; r: number }[];
  // What moves there: called at every step while the lion is around
  ticks: ((time: number, dt: number, me: { x: number; z: number }) => void)[];
};

export const slab = (w: number, h: number, d: number) =>
  new BoxGeometry(w, h, d);
export const rod = (r: number, h: number, sides = 8, top = r) =>
  new CylinderGeometry(top, r, h, sides, 1, true).translate(0, h / 2, 0);
export const orb = (r: number, w = 8, h = 6) => new SphereGeometry(r, w, h);
// A turned shape, from its foot up
export const turned = (points: [r: number, y: number][], sides = 12) =>
  new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    sides,
  );
export const bow = (
  points: [number, number, number][],
  thick: number | ((t: number) => number),
  steps = 10,
  sides = 5,
) =>
  sweep(
    new CatmullRomCurve3(points.map(([x, y, z]) => v3(x, y, z))),
    typeof thick === "number" ? () => thick : thick,
    steps,
    sides,
  );

export const RED = { tint: "#a3201c", gloss: 0.45 };
export const GOLD = { tint: "#e0a52c", gloss: 0.9 };
export const STONE = { tint: "#a39d90", gloss: 0.12 };
export const WOOD = { tint: "#6a4328", gloss: 0.2 };
const BRIGHT = [
  "#d8352a",
  "#f2b52c",
  "#2f8f5a",
  "#2b6fc0",
  "#f4efe0",
  "#e8829a",
];

// Everything a place needs, seen from one spot of it: `a` runs to the right of
// whoever stands before it, `o` towards them, y up
export function spot(site: Place, x: number, z: number, turn = 0, seed = 7) {
  const from = side(x, z, turn);
  const kit = builder(site, seed);
  const roll = dice(seed * 13 + 1);
  const put = (
    geometry: BufferGeometry,
    coat: Clothes | string,
    a: number,
    y: number,
    o: number,
    into: Clay = site.clay,
  ) => kit.put(from, a, y, o, geometry, coat, into);
  return {
    ...kit,
    site,
    s: from,
    roll,
    pick: <T>(all: readonly T[]) => all[Math.floor(roll() * all.length)],
    put,
    // The same for what nobody sees from afar
    detail: (
      geometry: BufferGeometry,
      coat: Clothes | string,
      a: number,
      y: number,
      o: number,
    ) => put(geometry, coat, a, y, o, site.bits),
    // Half sizes, along and out; walls with the grain of what they are made of
    block: (
      a: number,
      o: number,
      w: number,
      d: number,
      low: number,
      top: number,
      coat: Coat,
      solid = true,
    ) => {
      kit.box(from, a, o, w, d, low, top, coat);
      if (solid) kit.solid(from, a, o, w, d, top, low);
    },
    solid: (
      a: number,
      o: number,
      w: number,
      d: number,
      top: number,
      low?: number,
    ) => kit.solid(from, a, o, w, d, top, low),
    // Something over their heads that keeps the rain off, and how high
    roof: (a: number, o: number, w: number, d: number, low = 2.3) => {
      const [x, z] = from.on(a, o);
      const [wide, deep] = from.turned ? [d, w] : [w, d];
      site.solids.shelter(x, z, wide, deep, low);
    },
    wall: (
      a0: number,
      o0: number,
      a1: number,
      o1: number,
      low: number,
      top: number,
      coat: Coat,
    ) => kit.wall(from, a0, o0, a1, o1, low, top, coat),
    // Something written or painted
    board: (
      text: string,
      a: number,
      y: number,
      o: number,
      wide: number,
      high: number,
      {
        turn: more = 0,
        back = "#1a1410",
        ink = "#f4d27a",
        edge = "" as string,
        both = false,
        deep = 0.1,
        font = undefined as string | undefined,
        paint = undefined as Painter | undefined,
      } = {},
    ) => {
      const [px, pz] = from.on(a, o);
      site.signs.add(
        text,
        px,
        y,
        pz,
        wide,
        high,
        turn + more,
        { back, ink, ...(edge ? { edge } : {}), ...(font ? { font } : {}) },
        both,
        deep,
        paint,
      );
    },
    someone: (
      a: number,
      o: number,
      face: number,
      move: Place["posts"][number]["move"],
      more: Partial<Place["posts"][number]> = {},
    ) => {
      const [px, pz] = from.on(a, o);
      site.posts.push({ x: px, z: pz, heading: turn + face, move, ...more });
    },
    plantOf: (kind: Plant["kind"], a: number, o: number, size: number) => {
      const [px, pz] = from.on(a, o);
      site.plants.push({ x: px, y: 0.16, z: pz, size, kind });
    },
    egg: (
      id: EggId,
      a: number,
      o: number,
      reach = 2.6,
      more: Partial<Egg> = {},
    ) => {
      const [px, pz] = from.on(a, o);
      site.eggs.push({ id, x: px, z: pz, reach, ...more });
    },
    light: (a: number, o: number, reach: number, color: string, power = 1) =>
      site.floor.lamp(...from.on(a, o), reach, color, power),
    steam: (
      a: number,
      y: number,
      o: number,
      how?: Parameters<Steam["add"]>[3],
    ) => {
      const [px, pz] = from.on(a, o);
      site.steam.add(px, y, pz, how);
    },
  };
}
export type Spot = ReturnType<typeof spot>;

// --- Roofs -----------------------------------------------------------------------
type Roof = {
  a?: number;
  o?: number;
  y: number; // of its eaves
  wide: number; // half
  deep: number; // half
  high: number; // the ridge above the eaves
  lift?: number; // how much its ends sweep up
  tint?: string;
  ends?: Coat; // what the gables are made of
  ridge?: string;
  tail?: number; // how far the ridge goes on beyond the roof
};
// The slopes hang through a little, as rafters laid by hand do
export function tiled(site: Place, s: Side, roof: Roof) {
  const {
    a = 0,
    o = 0,
    y,
    wide,
    deep,
    high,
    lift = 0.5,
    tint = "#b4552e",
    ends,
    ridge = "#c9b487",
    tail = 0.12,
  } = roof;
  const [mx, mz] = s.on(a, o);
  site.solids.shelter(mx, mz, s.turned ? deep : wide, s.turned ? wide : deep, y); // prettier-ignore
  const ALONG = lift > 0.1 ? 8 : 1;
  const DOWN = 4;
  const up = (t: number, k: number) =>
    y + high * (1 - k) ** 1.45 + lift * Math.abs(t) ** 3 * (1 - 0.3 * k);
  const point = (t: number, k: number, way: number) => {
    const [x, z] = s.on(a + t * wide, o + way * deep * k);
    return [x, up(t, k), z];
  };
  const normal = (p: number[], q: number[], r: number[]) =>
    new Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2])
      .cross(new Vector3(r[0] - p[0], r[1] - p[1], r[2] - p[2]))
      .normalize()
      .toArray();
  const coat: Coat = { tint, grain: "rooftile" };
  for (const way of [1, -1])
    for (let i = 0; i < ALONG; i++)
      for (let j = 0; j < DOWN; j++) {
        const [t0, t1] = [i, i + 1].map((v) => ((v / ALONG) * 2 - 1) * way);
        const [k0, k1] = [j / DOWN, (j + 1) / DOWN];
        const corners = [
          point(t0, k1, way),
          point(t1, k1, way),
          point(t1, k0, way),
          point(t0, k0, way),
        ];
        const [u0, u1] = [t0 * way * wide, t1 * way * wide];
        const slope = Math.hypot(deep, high);
        site.walls.quad(
          corners,
          normal(corners[0], corners[1], corners[2]),
          [
            [u0, -k1 * slope],
            [u1, -k1 * slope],
            [u1, -k0 * slope],
            [u0, -k0 * slope],
          ],
          coat,
        );
      }
  // Seen from below: the boards under the eaves
  const [p, q] = [s.on(a - wide, o - deep), s.on(a + wide, o + deep)];
  site.walls.flat(
    Math.min(p[0], q[0]),
    Math.min(p[1], q[1]),
    Math.max(p[0], q[0]),
    Math.max(p[1], q[1]),
    y - 0.02,
    { tint: "#6b2a1c", grain: "planks" },
    true,
  );
  if (ends)
    for (const t of [-0.93, 0.93])
      for (const way of [1, -1])
        for (let j = 0; j < DOWN; j++) {
          const face = Math.sign(t);
          const [k0, k1] = [j / DOWN, (j + 1) / DOWN];
          const low = y - 0.02;
          const [near, off] = way * face > 0 ? [k1, k0] : [k0, k1];
          const [n, f] = [point(t, near, way), point(t, off, way)];
          const turn = s.on(face, 0);
          const zero = s.on(0, 0);
          site.walls.quad(
            [[n[0], low, n[2]], [f[0], low, f[2]], f, n],
            [turn[0] - zero[0], 0, turn[1] - zero[1]],
            [
              [-near * deep, 0],
              [-off * deep, 0],
              [-off * deep, f[1] - low],
              [-near * deep, n[1] - low],
            ],
            ends,
          );
        }
  // The ridge, and its two tails that part at each end
  const top = (t: number) =>
    y + high + 0.16 + lift * Math.abs(t) ** 3 * (Math.abs(t) > 1 ? 1.25 : 1);
  const line = (from: number, to: number, spread: number, thick: number) =>
    bow(
      Array.from({ length: 7 }, (_, i) => {
        const t = from + ((to - from) * i) / 6;
        const out = Math.max(0, Math.abs(t) - 0.9) * spread;
        return [t * wide, top(t), out] as [number, number, number];
      }),
      thick,
      lift > 0.1 ? 14 : 2,
      4,
    );
  const place = at(...at3(s, a, o), 0, s.turn);
  site.clay.add(
    line(-1, 1, 0, 0.2),
    { tint: ridge, gloss: 0.3 },
    place.clone(),
  );
  if (lift > 0.1 && tail > 0)
    for (const end of [-1, 1])
      for (const way of [-1, 1])
        site.clay.add(
          line(end * 0.9, end * (1 + tail), way * wide * 0.12, 0.1),
          { tint: ridge, gloss: 0.3 },
          place.clone(),
        );
  return { top, place };
}
const at3 = (s: Side, a: number, o: number): [number, number, number] => {
  const [x, z] = s.on(a, o);
  return [x, 0, z];
};

// Flowers, birds and heroes of cut porcelain, too small to tell from below
export function porcelain(
  p: Spot,
  roll: () => number,
  many: number,
  where: (t: number) => [number, number, number],
  size = 0.15,
) {
  for (let k = 0; k < many; k++) {
    const [a, y, o] = where(k / Math.max(1, many - 1));
    p.detail(
      new OctahedronGeometry(size * (0.7 + roll() * 0.7)).rotateY(roll() * 3),
      { tint: BRIGHT[Math.floor(roll() * BRIGHT.length)], gloss: 0.8 },
      a,
      y + roll() * size,
      o,
    );
  }
}

// A dragon that winds along a line, its head at the end
export function dragon(
  p: Spot,
  points: [number, number, number][],
  size: number,
  tint = "#2f8a55",
) {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => v3(x, y, z)));
  p.put(
    sweep(
      curve,
      (t) => size * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.92))),
      points.length * 5,
      6,
    ),
    { tint, to: "#c9a83a", gloss: 0.8 },
    0,
    0,
    0,
  );
  const head = curve.getPointAt(1);
  const way = curve.getTangentAt(1);
  const face = Math.atan2(way.x, way.z);
  const on = (x: number, y: number, z: number): [number, number, number] => [
    head.x + x * Math.cos(face) + z * Math.sin(face),
    head.y + y,
    head.z - x * Math.sin(face) + z * Math.cos(face),
  ];
  p.put(
    new SphereGeometry(size * 1.5, 8, 6).scale(1, 0.85, 1.35).rotateY(face),
    { tint: "#3a9a5e", gloss: 0.8 },
    ...on(0, size * 0.3, size * 0.6),
  );
  for (const e of [-1, 1]) {
    p.detail(
      orb(size * 0.36, 6, 5),
      { tint: "#fff3c0", gloss: 0.9 },
      ...on(e * size * 0.8, size * 1.1, size * 1.4),
    );
    p.detail(
      new CylinderGeometry(0.01, size * 0.24, size * 2.2, 5).rotateX(-0.7),
      GOLD,
      ...on(e * size * 0.7, size * 1.9, -size * 0.3),
    );
  }
  // Fins along its back
  for (let k = 2; k < points.length * 3; k++) {
    const at1 = curve.getPointAt(k / (points.length * 3));
    p.detail(
      new OctahedronGeometry(size * 0.6),
      { tint: k % 2 ? "#e0552c" : "#f2c03c", gloss: 0.8 },
      at1.x,
      at1.y + size * 0.9,
      at1.z,
    );
  }
}

// --- Lanterns ----------------------------------------------------------------------
const drop = (sides: number) =>
  turned(
    [
      [0.1, -0.32],
      [0.22, -0.26],
      [0.31, -0.12],
      [0.335, 0],
      [0.31, 0.12],
      [0.22, 0.26],
      [0.1, 0.32],
    ],
    sides,
  );
export function lantern(
  p: Spot,
  a: number,
  y: number,
  o: number,
  size = 1,
  tint = "#d8231c",
) {
  p.detail(
    drop(size > 1.2 ? 18 : 12).scale(size, size, size),
    { tint, gloss: 0.3, glow: 0.5 },
    a,
    y,
    o,
  );
  for (const e of [-1, 1])
    p.detail(
      new CylinderGeometry(0.11, 0.11, 0.07, 6).scale(size, size, size),
      GOLD,
      a,
      y + e * 0.34 * size,
      o,
    );
  p.detail(
    new CylinderGeometry(0.02, 0.05, 0.26, 4, 1, true).scale(size, size, size),
    { tint: "#e8b83c", gloss: 0.4 },
    a,
    y - 0.5 * size,
    o,
  );
}
// Lanterns on a line that hangs through, from one point to another
export function garland(
  p: Spot,
  from: [number, number, number],
  to: [number, number, number],
  many: number,
  { sag = 0.7, size = 1, tints = ["#d8231c"] as readonly string[] } = {},
) {
  const on = (t: number): [number, number, number] => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
    from[2] + (to[2] - from[2]) * t,
  ];
  p.detail(
    bow([0, 0.25, 0.5, 0.75, 1].map(on), 0.012, 8, 3),
    "#26292d",
    0,
    0,
    0,
  );
  for (let k = 0; k < many; k++) {
    const [a, y, o] = on((k + 0.5) / many);
    lantern(p, a, y - 0.42 * size, o, size, tints[k % tints.length]);
  }
}

// --- The cousins at the gate ---------------------------------------------------------
// A lion of stone on his block, looking along +o and a little to one side
export function stoneLion(
  p: Spot,
  a: number,
  y: number,
  o: number,
  mirrored: number,
  size = 1,
  tint = "#a8a294",
) {
  const coat = { tint, gloss: 0.2 };
  const part = (
    geometry: BufferGeometry,
    x: number,
    h: number,
    z: number,
    c: Clothes | string = coat,
  ) =>
    p.detail(
      geometry.scale(size, size, size),
      c,
      a + x * mirrored * size,
      y + h * size,
      o + z * size,
    );
  part(slab(1.15, 0.62, 1.6), 0, 0.31, 0);
  part(slab(1.25, 0.1, 1.7), 0, 0.64, 0);
  part(new SphereGeometry(0.42, 12, 9).scale(1, 1.05, 1.3), 0, 1.12, -0.28);
  part(new SphereGeometry(0.4, 12, 9).scale(1, 1.35, 0.95), 0, 1.36, 0.16);
  part(new SphereGeometry(0.4, 14, 10), 0.04, 2.0, 0.34);
  part(new SphereGeometry(0.27, 12, 8).scale(1.1, 0.72, 1), 0.06, 1.9, 0.66);
  part(slab(0.3, 0.07, 0.16), 0.06, 1.82, 0.84, "#5b2a22");
  part(orb(0.08, 8, 6), 0.06, 2.0, 0.92);
  for (const e of [-1, 1]) {
    part(orb(0.1, 8, 6), 0.05 + e * 0.17, 2.13, 0.64);
    part(orb(0.05, 6, 5), 0.05 + e * 0.17, 2.14, 0.73, "#2a2622");
    part(orb(0.12, 6, 5).scale(0.7, 1, 0.6), 0.04 + e * 0.36, 2.26, 0.2);
    part(rod(0.13, 0.62, 8, 0.12), e * 0.22, 0.68, 0.42);
    part(orb(0.17, 8, 6).scale(1, 0.62, 1.3), e * 0.22, 0.76, 0.54);
    part(orb(0.24, 8, 6).scale(0.8, 1, 1.2), e * 0.34, 0.9, -0.34);
  }
  // One paw on a ball of silk, as every one of them has
  part(orb(0.2, 10, 8), 0.24, 0.88, 0.6, { tint: "#b7a884", gloss: 0.3 });
  // Curls, row by row
  for (const [ring, many, r, h] of [
    [0.16, 11, 0.11, 0],
    [-0.02, 12, 0.12, 0.02],
    [-0.2, 9, 0.12, 0.04],
  ])
    for (let k = 0; k < many; k++) {
      const t = (k / many) * TAU + ring * 7;
      const wide = 0.43 - Math.abs(ring) * 0.3;
      part(
        orb(r, 6, 4),
        0.04 + Math.cos(t) * wide,
        2.0 + h + Math.sin(t) * wide,
        0.32 + ring,
      );
    }
  for (let k = 0; k < 4; k++)
    part(orb(0.15 - k * 0.015, 6, 5), 0, 1.2 + k * 0.2, -0.78 + k * 0.03);
}
