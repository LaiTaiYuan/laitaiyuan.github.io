import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  TorusGeometry,
} from "three";
import type {
  OrthographicCamera,
  BufferGeometry,
  Matrix4,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import {
  at,
  ball,
  Clay,
  dice,
  dist,
  drum,
  plate,
  polygon,
  starShape,
  TAU,
  v3,
} from "../worldKit";
import type { Coat } from "../worldKit";
import type { Motorcade } from "./cars";
import { Heap, quarters } from "./pack";
import { facade, Walls } from "./facades";
import type { House } from "./facades";
import { Floor } from "./floor";
import type { Post } from "./folk";
import { makeGreens } from "./greens";
import { builder } from "./homes";
import { Irons, ironwork } from "./irons";
import type { Plant, Species } from "./greens";
import { turned } from "./kit";
import type { Egg, Lamp, Place, Stage } from "./kit";
import { makeLand } from "./land";
import {
  bays,
  blockAt,
  centre,
  KERB,
  landmarks,
  MILE,
  MILE_END,
  Solids,
} from "./plan";
import { stays } from "./shadows";
import { Steam } from "./steam";
import { makeCoast } from "./coast";
import { makeEggs, placeKept } from "./eggs";
import { makeFarm } from "./farm";
import type { Grass } from "./grass";
import { makeMarket } from "./market";
import { makeTemple } from "./temple";
import { makeOldStreet } from "./oldstreet";
import { screen, Signs } from "./signs";
import { makeSquares } from "./squares";
import { furnish } from "./streets";
import { makeTower } from "./tower";
import type { Painter, SignLook } from "./signs";
import { bark, built, LIGHT, shade, shared } from "./skins";

// LAI CITY, built: houses with their tanks and air conditioners, signs, lamps,
// trees, scooters along the kerb, and the landmarks of the story.

export type Town = {
  group: Group;
  solids: Solids;
  roads: Mesh;
  lamps: Lamp[];
  roof: number; // of the cloud tower
  posts: Post[]; // who stands or sits where
  eggs: Egg[]; // what there is to find
  stage: Stage; // for them; filled in by whoever runs the town
  tick(time: number, dt: number, me: { x: number; z: number }): void;
  // Small things are only there around this spot
  around(x: number, z: number, reach: number): void;
  maps: ReturnType<Floor["bake"]>; // of its ground (floor.ts)
  grass: Grass;
  greens: ReturnType<typeof makeGreens>;
};

// How far away one sees what is of the next smaller size (Heap in pack.ts), in
// parts of what a look reaches (pace.ts)
const SIZES = [1.7, 1, 0.55, 0.3];
const STEEL = "#a9b0b4";
const CONCRETE = "#8b8a85";
const DARK = "#23262b";
const slab = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const LAMP_FOOT = turned(
  [
    [0.24, 0],
    [0.24, 0.05],
    [0.17, 0.09],
    [0.15, 0.62],
    [0.1, 0.72],
    [0.07, 0.74],
  ],
  10,
);
const UP = v3(0, 1, 0);
// Posts and wires: straight, from a to b, with no more faces than it takes
const pole = (a: Vector3, b: Vector3, ra: number, rb = ra, sides = 5) => {
  const way = b.clone().sub(a);
  const long = way.length();
  return new CylinderGeometry(rb, ra, long, sides, 1, sides < 8)
    .translate(0, long / 2, 0)
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, way.normalize()))
    .translate(a.x, a.y, a.z);
};

const looks: SignLook[] = [
  { back: "#c8202a", ink: "#fff3c4", edge: "#ffd23c" },
  { back: "#f6c61e", ink: "#b0121c" },
  { back: "#0d57b8", ink: "#ffffff", edge: "#8fd0ff" },
  { back: "#0f7a4a", ink: "#fdf6d8" },
  { back: "#f4f2ea", ink: "#c0181f", edge: "#c0181f" },
  { back: "#161022", ink: "#ff5fae", edge: "#ff5fae" },
  { back: "#101a2a", ink: "#46e0ff", edge: "#46e0ff" },
];
// A sheet of canvas that has hung there for a while, with ropes at its corners
const TO_LET: SignLook = { back: "#efe9d8", ink: "#c0181f", fine: 2 };
const toLet: Painter = (c, w, h) => {
  c.fillStyle = "#efe9d8";
  c.fillRect(0, 0, w, h);
  const roll = dice(29);
  for (let k = 0; k < 26; k++) {
    // Rain has run down it
    c.fillStyle = `rgb(110 96 70 / ${(0.03 + roll() * 0.06).toFixed(3)})`;
    c.fillRect(roll() * w, 0, w * (0.004 + roll() * 0.02), h * roll());
  }
  c.strokeStyle = "#c0181f";
  c.lineWidth = h * 0.022;
  c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#c0181f";
  c.font = `900 ${h * 0.36}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
  c.fillText("廣告招租", w / 2, h * 0.41);
  c.fillStyle = "#1d2f6f";
  c.font = `700 ${h * 0.145}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
  c.fillText("意者請洽：獅子", w / 2, h * 0.76);
};
const NAME: SignLook = { back: "#0a3a9e", ink: "#ffffff", edge: "#ffb020" };

export function makeTown(
  fleet: Motorcade,
  { coarse, plain }: { coarse: boolean; plain: boolean },
  renderer: WebGLRenderer,
  rooms: Texture,
): Town {
  const group = new Group();
  const solids = new Solids();
  const roll = dice(2024);
  const signs = new Signs();
  const walls = new Walls();
  const clay = new Heap();
  const bits = new Heap(); // what nobody sees from afar
  const irons = new Irons();
  const floor = new Floor();
  const plants: Plant[] = [];
  const posts: Post[] = [];
  const lamps: Lamp[] = [];
  const material = built();
  const { group: land, roads, grass } = makeLand(plain);
  group.add(land);
  const put = (
    geometry: BufferGeometry,
    coat: Coat | string,
    place?: Matrix4,
    into = clay,
  ) =>
    into.add(
      geometry,
      typeof coat === "string" ? { tint: coat, gloss: 0.15 } : coat,
      place,
    );
  const detail = (
    geometry: BufferGeometry,
    coat: Coat | string,
    place?: Matrix4,
  ) => put(geometry, coat, place, bits);
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    coat: Coat | string,
    solid = true,
  ) => {
    put(slab(w, h, d), coat, at(x, y + h / 2, z));
    if (solid) solids.add(x, z, w / 2, d / 2, y + h, y);
  };
  const post = (x: number, z: number, r = 0.16, top = 6) =>
    solids.add(x, z, r, r, top);
  const house = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    style: number,
    tint: string,
    more: Partial<House> = {},
  ) => {
    const seed = Math.floor(roll() * 997);
    walls.add({ x, z, w, d, h, style, tint, seed, ...more });
    const low = more.low ?? 0;
    solids.add(x, z, w, d, low + h, low - 0.5);
    // What is lit behind glass lights the pavement before it
    if (more.below && low < 1)
      for (const [px, pz, wide, turn] of [
        [x, z + d, w, 0],
        [x + w, z, d, Math.PI / 2],
        [x, z - d, w, Math.PI],
        [x - w, z, d, -Math.PI / 2],
      ])
        floor.spill(px, pz, wide * 0.96, turn, 9, "#fff0d6", 0.62);
  };

  // --- Where people live ----------------------------------------------------------
  // Scooters, side by side as everywhere in Taiwan
  const place = new Object3D();
  const paints = [
    "#e9e6dc",
    "#b3202a",
    "#1c4f94",
    "#23262b",
    "#5f8a72",
    "#d99a2b",
    "#8a8f94",
  ];
  let stood = 0;
  const park = (x: number, z: number, turn: number, many: number) => {
    const row: Parameters<Motorcade["park"]>[0] = [];
    for (let k = 0; k < many; k++) {
      if (many > 4 && roll() >= 0.8) continue;
      const off = (k - (many - 1) / 2) * 0.78;
      place.position.set(
        x + Math.cos(turn) * off,
        KERB,
        z - Math.sin(turn) * off,
      );
      place.rotation.set(0, turn + 0.12 + roll() * 0.1, 0.09);
      place.updateMatrix();
      row.push({
        place: place.matrix.clone(),
        dye: new Color(paints[(stood++ * 5) % paints.length]),
      });
    }
    if (row.length) fleet.park(row);
    const half = (many * 0.78) / 2;
    solids.add(
      x,
      z,
      Math.abs(Math.cos(turn)) * half + 0.5,
      Math.abs(Math.sin(turn)) * half + 0.5,
      1,
    );
  };
  const steam = new Steam();
  const ticks: Place["ticks"] = [];
  const eggs: Egg[] = [];
  const stage = {} as Stage;
  const clear: Place["clear"] = [];
  const site: Place = {
    ...{ walls, clay, bits, irons, signs, floor, solids, posts, park },
    ...{ plants, lamps, steam, group, ticks, eggs, stage, clear },
  };
  const lived = new Set<string>();
  for (const [i, j, tall, tower] of [
    [4, 0, 4, 10],
    [4, 2, 5, 13],
    [4, 3, 5, 12],
    [4, 4, 4, 11],
    [3, 4, 5, 13],
    [0, 4, 4, 0],
  ]) {
    builder(site, i * 31 + j * 7 + 5).block(i, j, { tall, tower });
    lived.add(`${i},${j}`);
  }
  // The temple has a block to itself, with houses only behind it
  builder(site, 81).block(2, 0, { tall: 4, tower: 0, only: [2] });
  makeTemple(site, 2, 0);
  lived.add("2,0");
  makeOldStreet(site, 1, 0);
  lived.add("1,0");
  makeMarket(site, 1, 4);
  lived.add("1,4");
  makeFarm(site, 0, 0);
  lived.add("0,0");
  // The tall one stands between two rows of houses
  builder(site, 98).block(3, 0, { tall: 4, tower: 0, only: [1, 3] });
  makeTower(site, 3, 0);
  lived.add("3,0");
  makeEggs(site, makeCoast(site));
  makeSquares(site);

  // --- Streets: lamps, trees, scooters ----------------------------------------------
  const rows: [number, number, number][] = [];
  const free = new Set(
    ["studio", "wheel", "stage", "exam", "plaza"].map((name) =>
      landmarks[name as "studio"].join(),
    ),
  );
  // Sides of a block with a gate in the middle: no tree before it
  const gates = new Set([
    ...["2,0,2", "1,0,2", "1,0,0", "1,4,0", "1,4,2", "3,0,0", "3,1,2"],
  ]);
  // What grows along each street, from the west and from the north
  const avenues: Record<"down" | "across", Species[]> = {
    down: ["palm", "flame", "tree", "gold", "tree", "tree"],
    across: ["tree", "gold", "tree", "flame", "tree", "palm"],
  };
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const [x, z] = [blockAt(i), blockAt(j)];
      for (const [dx, dz] of [-0.45, 0.45].flatMap((t) => [
        [-1, t],
        [1, t],
        [t, -1],
        [t, 1],
      ])) {
        const [px, pz] = [x + dx * 33.9, z + dz * 33.9];
        lamps.push({
          x: px + Math.trunc(dx) * 2.2,
          y: 7.2,
          z: pz + Math.trunc(dz) * 2.2,
        });
        detail(LAMP_FOOT.clone(), DARK, at(px, KERB, pz));
        put(pole(v3(px, KERB, pz), v3(px, 7, pz), 0.09, 0.06, 8), DARK);
        const [ox, oz] = [Math.trunc(dx), Math.trunc(dz)];
        put(
          pole(
            v3(px, 6.9, pz),
            v3(px + ox * 2.3, 7.3, pz + oz * 2.3),
            0.06,
            0.05,
          ),
          DARK,
        );
        put(
          slab(ox ? 0.9 : 0.32, 0.1, oz ? 0.9 : 0.32),
          { tint: "#ffdca8", glow: 1 },
          at(px + ox * 2.2, 7.2, pz + oz * 2.2),
        );
        post(px, pz, 0.14, 7);
      }
      // Where there are shops, a tree is only in the way of their signs
      const shady = !lived.has(`${i},${j}`);
      for (let k = 0; k < 4; k++)
        for (const t of [-0.72, -0.12, 0.2, 0.74]) {
          if (roll() < (shady ? 0.3 : 0.74)) continue;
          const [dx, dz] =
            k === 0 ? [t, -1] : k === 1 ? [1, t] : k === 2 ? [-t, 1] : [-1, -t];
          if (gates.has(`${i},${j},${k}`) && Math.abs(t) < 0.5) continue;
          const off = shady ? 32.6 : 33.6;
          const [px, pz] = [
            x + dx * (Math.abs(dx) === 1 ? off : 32.6),
            z + dz * (Math.abs(dz) === 1 ? off : 32.6),
          ];
          plants.push({
            x: px,
            y: KERB,
            z: pz,
            size: (shady ? 0.95 : 0.72) + roll() * 0.35,
            // Both sides of a street have the same
            kind:
              k % 2
                ? avenues.down[k === 1 ? i + 1 : i]
                : avenues.across[k === 0 ? j : j + 1],
          });
          post(px, pz, 0.22, 3);
          // The hole in the pavement it grows from, in its frame
          detail(
            slab(1, 0.04, 1),
            { tint: "#3b2f22", gloss: 0 },
            at(px, KERB + 0.005, pz),
          );
          for (const [a, b] of [-0.55, 0.55].flatMap((t) => [
            [t, 0],
            [0, t],
          ]))
            detail(
              slab(a ? 0.1 : 1.2, 0.09, a ? 1 : 0.1),
              { tint: "#a7a296", gloss: 0.1 },
              at(px + a, KERB + 0.01, pz + b),
            );
        }
      if (!free.has(`${i},${j}`)) {
        const side = roll() < 0.5 ? 1 : -1;
        rows.push([x - 12 * side, z + 33.4 * side, side > 0 ? 0 : Math.PI]);
        if (roll() < 0.6)
          rows.push([x + 33.4 * side, z + 10 * side, (side * Math.PI) / 2]);
      }
    }
  for (let z = -206; z < 215; z += 13.5) {
    plants.push({
      x: -234 + roll(),
      y: KERB,
      z: z + roll() * 2,
      size: 1.15,
      kind: "palm",
    });
    post(-233.5, z + 1, 0.3, 5);
    if (roll() < 0.7)
      plants.push({ x: -221.5, y: KERB, z: z + 6, size: 1, kind: "palm" });
  }
  // Benches along the promenade, looking at the sea
  for (let z = -190; z < 200; z += 27) {
    block(-231, KERB, z, 0.55, 0.5, 2.2, "#7a5334");
    put(
      slab(0.1, 0.55, 2.2),
      "#7a5334",
      at(-230.7, KERB + 0.75, z, 0, 0, -0.15),
    );
  }
  // A railing along the quays
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const long = dist(x1 - x0, z1 - z0);
    for (const y of [0.55, 1.05])
      put(pole(v3(x0, KERB + y, z0), v3(x1, KERB + y, z1), 0.035), STEEL);
    for (let k = 0; k <= long / 3; k++) {
      const t = (k * 3) / long;
      detail(
        new CylinderGeometry(0.04, 0.04, 1.1, 5, 1, true),
        STEEL,
        at(x0 + (x1 - x0) * t, KERB + 0.55, z0 + (z1 - z0) * t),
      );
    }
  };
  rail(-236, 226.5, 226, 226.5);
  rail(226.5, -226, 226.5, MILE - 9);
  rail(226.5, MILE + 9, 226.5, 226);
  for (const [x, z, turn] of rows) park(x, z, turn, 9);

  const furniture = furnish(site, lived);
  // Whoever found a place to park
  let kept = 0;
  for (const { x, z, northSouth, side } of bays()) {
    const heading = northSouth
      ? side > 0
        ? Math.PI
        : 0
      : (side * Math.PI) / 2;
    if (roll() < (plain ? 0.6 : 0.4)) {
      // or found chairs in it
      if (++kept % 26 === 5) placeKept(site, x, z, heading - Math.PI / 2);
      continue;
    }
    if (clear.some((spot) => dist(spot.x - x, spot.z - z) < spot.r)) continue;
    // Nobody parks in a gate
    const [i, j] = [x, z].map((v, axis) => {
      const on = (v + 210) / 84;
      return (axis === 0) === northSouth
        ? Math.round(on) - (side > 0 ? 0 : 1)
        : Math.floor(on);
    });
    const face = northSouth ? (side > 0 ? 3 : 1) : side > 0 ? 0 : 2;
    const off = northSouth ? z - blockAt(j) : x - blockAt(i);
    if (gates.has(`${i},${j},${face}`) && Math.abs(off) < 11) continue;
    const r = roll();
    const kind = r < 0.74 ? "taxi" : r < 0.93 ? "van" : "truck";
    const dye =
      kind === "truck"
        ? "#1f5fae"
        : ["#d9dbdc", "#23272e", "#7c1f22", "#44607c", "#f0efe9", "#8a8f94"][
            Math.floor(roll() * 6)
          ];
    // They stand the way they came: on the right
    const slip = (roll() - 0.5) * 0.5;
    const [px, pz] = northSouth ? [x, z + slip] : [x + slip, z];
    fleet.leave(kind, dye, px, pz, heading + (roll() - 0.5) * 0.03);
    solids.add(px, pz, northSouth ? 0.95 : 2.3, northSouth ? 2.3 : 0.95, 1.5);
  }

  // --- Landmarks ---------------------------------------------------------------------
  const screens: [string, number, number, number, number][] = []; // work, x, y, z, turn
  {
    // The lion's studio: a house by the beach with his mark on the roof
    const { x, z } = centre("studio");
    house(x + 8, z - 6, 14, 10, 7.6, 3, "#ece7dc", { below: "studio" });
    house(x + 14, z - 6, 8, 10, 4.2, 3, "#ece7dc", { low: 7.6 });
    block(x + 8, 7.6, z + 4.4, 28.6, 0.35, 2.4, "#c9955c", false);
    block(x - 14, KERB, z + 12, 12, 0.3, 9, "#a8713f");
    // L A I, and the star in the middle
    const mark = { tint: "#1b5be0", gloss: 0.7, glow: 0.5 };
    const y = 8;
    put(
      plate(
        polygon([
          [0, 0],
          [2.6, 0],
          [2, 0.95],
          [1, 0.95],
          [1, 4],
          [0, 4],
        ]),
        0.5,
        0.05,
      ),
      mark,
      at(x - 5, y, z + 3),
    );
    put(
      plate(
        polygon([
          [0, 0],
          [1.75, 4],
          [1.75, 0],
        ]),
        0.5,
        0.05,
      ),
      { ...mark, tint: "#2e8bff" },
      at(x - 1.8, y, z + 3),
    );
    put(
      plate(
        polygon([
          [0, 0],
          [0, 4],
          [1.75, 0],
        ]),
        0.5,
        0.05,
      ),
      { ...mark, tint: "#7db8ff" },
      at(x, y, z + 3),
    );
    put(
      plate(starShape(), 0.7, 0.05),
      { tint: "#ffb020", gloss: 0.8, glow: 1 },
      at(x - 0.05, y + 1.35, z + 3.1, 0, 0, 0, 0.75),
    );
    put(
      plate(
        polygon([
          [0, 0],
          [1, 0],
          [1, 4],
          [0, 4],
        ]),
        0.5,
        0.05,
      ),
      mark,
      at(x + 2.6, y, z + 3),
    );
    signs.add("LEONARD'S STUDIO", x + 2, 5.4, z + 4.1, 8, 1.1, 0, {
      back: "#10131c",
      ink: "#ffcf6b",
      edge: "#ffcf6b",
    });
  }
  {
    // Fu Jen: two brick halls, a clock tower and the gate
    const { x, z } = centre("campus");
    const hall = { below: "school", above: "school" } as const;
    house(x - 18, z - 14, 7, 12, 14, 1, "#9c4a36", hall);
    house(x + 18, z - 14, 7, 12, 14, 1, "#9c4a36", hall);
    house(x, z - 22, 4, 4, 27, 3, "#a5533d", { below: "books" });
    put(
      new CylinderGeometry(0, 6.2, 6, 4),
      "#4a5f5a",
      at(x, 30, z - 22, 0, Math.PI / 4),
    );
    for (const turn of [0, Math.PI / 2, -Math.PI / 2]) {
      const [ox, oz] = [Math.sin(turn), Math.cos(turn)];
      put(
        new CylinderGeometry(1.7, 1.7, 0.2, 28),
        { tint: "#fff6dc", glow: 0.6 },
        at(x + ox * 4.1, 23, z - 22 + oz * 4.1, Math.PI / 2, 0, -turn),
      );
      put(
        slab(0.14, 1.3, 0.1),
        DARK,
        at(x + ox * 4.25, 23.5, z - 22 + oz * 4.25, 0, turn),
      );
      put(
        slab(1, 0.14, 0.1),
        DARK,
        at(
          x + ox * 4.25 + oz * 0.45,
          23,
          z - 22 + oz * 4.25 - ox * 0.45,
          0,
          turn,
        ),
      );
    }
    for (const side of [-1, 1])
      block(x + side * 7.5, KERB, z + 28, 1.8, 6, 1.8, "#9c4a36");
    block(x, KERB + 5.4, z + 28, 17.4, 1.7, 1.4, "#9c4a36", false);
    // Royal palms on both sides of the way in
    for (const side of [-1, 1])
      for (let k = 0; k < 6; k++) {
        const [px, pz] = [x + side * 9.5, z + 22 - k * 6.4];
        plants.push({ x: px, y: KERB, z: pz, size: 1.12, kind: "royal" });
        post(px, pz, 0.32, 6);
      }
    for (const [dx, dz, kind] of [
      [-26, 2, "flame"],
      [26, 2, "flame"],
      [-27, 23, "banyan"],
      [25, 25, "tree"],
    ] as const) {
      plants.push({ x: x + dx, y: KERB, z: z + dz, size: 1.05, kind });
      post(x + dx, z + dz, kind === "banyan" ? 0.9 : 0.4, 3);
    }
    signs.add("輔仁大學 資訊管理學系", x, 6.4, z + 28.75, 13, 1.25, 0, {
      back: "#2b2422",
      ink: "#f7e7b8",
    });
  }
  {
    // Full stack: floors still going up, a crane, and what each floor is made of
    const { x, z } = centre("stack");
    const names = ["資料庫", "JAVA", "SPRING BOOT", "REST API"];
    names.forEach((name, k) => {
      const y = KERB + k * 4.4;
      block(x + 8, y, z - 12, 24, 0.45, 20, CONCRETE);
      for (const dx of [-10.5, 0, 10.5])
        for (const dz of [-8.5, 8.5])
          block(x + 8 + dx, y, z - 12 + dz, 0.8, 4.4, 0.8, CONCRETE);
      signs.add(
        name,
        x + 8,
        y + 3.4,
        z - 1.9,
        15,
        1.5,
        0,
        looks[[2, 0, 3, 1][k]],
      );
    });
    block(x + 8, KERB + 17.6, z - 12, 24, 0.45, 20, CONCRETE);
    // The crane
    const [cx, cz] = [x - 15, z - 14];
    const yellow = { tint: "#f0a81c", gloss: 0.4 };
    for (const dx of [-0.8, 0.8])
      for (const dz of [-0.8, 0.8])
        put(
          pole(v3(cx + dx, 0, cz + dz), v3(cx + dx, 42, cz + dz), 0.12),
          yellow,
        );
    for (let y = 1; y < 41; y += 2.4) {
      put(
        pole(
          v3(cx - 0.8, y, cz + 0.8),
          v3(cx + 0.8, y + 2.2, cz + 0.8),
          0.07,
          0.07,
          4,
        ),
        yellow,
      );
      put(
        pole(
          v3(cx + 0.8, y, cz - 0.8),
          v3(cx + 0.8, y + 2.2, cz + 0.8),
          0.07,
          0.07,
          4,
        ),
        yellow,
      );
    }
    put(slab(46, 0.9, 1.2), yellow, at(cx + 14, 43, cz));
    put(slab(3, 2.6, 2.6), CONCRETE, at(cx - 7, 41.4, cz));
    put(pole(v3(cx, 43, cz), v3(cx, 50, cz), 0.3, 0.1), yellow);
    put(pole(v3(cx, 50, cz), v3(cx + 34, 43.4, cz), 0.06, 0.06, 4), DARK);
    put(pole(v3(cx + 25, 43, cz), v3(cx + 25, 24, cz), 0.05, 0.05, 4), DARK);
    solids.add(cx, cz, 1.2, 1.2, 40);
    for (let k = 0; k < 4; k++)
      block(x - 22 + k * 7, KERB, z + 24, 5.8, 2.5, 2.4, {
        tint: ["#b8402c", "#1f5f9e", "#2f7d56", "#d99a2b"][k],
        gloss: 0.3,
      });
  }
  const roof = 92;
  {
    // The cloud tower: glass in three steps, a cloud around its head
    const { x, z } = centre("cloud");
    house(x, z, 14, 14, 30, 2, "#9fb4c4", { below: "work" });
    house(x, z, 11.5, 11.5, 32, 2, "#9fb4c4", { low: 30 });
    house(x, z, 9, 9, roof - 62, 2, "#9fb4c4", { low: 62 });
    for (const [y, w] of [
      [30, 14.3],
      [62, 11.8],
      [roof, 9.3],
    ] as const)
      for (const [dx, dz] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ])
        put(
          slab(dx ? 0.35 : w * 2, 0.5, dz ? 0.35 : w * 2),
          { tint: "#ffb64a", glow: 0.9 },
          at(x + dx * w, y - 0.1, z + dz * w),
        );
    for (const [turn, dx, dz] of [
      [0, 0, 1],
      [Math.PI / 2, 1, 0],
      [Math.PI, 0, -1],
      [-Math.PI / 2, -1, 0],
    ] as const)
      signs.add("AWS", x + dx * 9.05, 84, z + dz * 9.05, 11, 5, turn, {
        back: "#10202c",
        ink: "#ffb64a",
      });
    const puff = { tint: "#f4f7ff", gloss: 0.1, glow: 0.28 };
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * TAU;
      const r = 17 + 3.5 * Math.sin(k * 2.3);
      put(
        ball(4.6 + 1.8 * Math.sin(k * 1.7), 2.2, 4.2, 12, 9),
        puff,
        at(
          x + Math.cos(a) * r,
          76 + 1.4 * Math.sin(k * 3.1),
          z + Math.sin(a) * r,
        ),
      );
    }
    // Where he takes off
    block(x, roof, z + 7, 3, 0.25, 4, { tint: "#ffb020", glow: 0.5 });
  }
  {
    const { x, z } = centre("office");
    house(x, z - 13, 17, 11, 37, 2, "#9aa8b6", { below: "work" });
    house(x - 8, z - 13, 7, 9, 8, 2, "#9aa8b6", { low: 37 });
    signs.add("eGroupAI", x, 34.4, z - 1.95, 17, 3.4, 0, {
      back: "#0d2a52",
      ink: "#ffffff",
    });
    signs.add(
      "辛亥路二段",
      x - 24,
      3,
      z + 33,
      2.6,
      0.7,
      0,
      { back: "#0f6b3f", ink: "#ffffff", edge: "#ffffff" },
      true,
      0.03,
    );
    put(pole(v3(x - 24, 0, z + 33), v3(x - 24, 3.4, z + 33), 0.05), STEEL);
    screens.push(["egroupai", x + 22, 8, z + 8, -0.6]);
  }
  {
    // Homes with pitched roofs, one in each corner, a garden between them
    const { x, z } = centre("homes");
    const colours = ["#e6d3b1", "#c9d6cf", "#e0b9a0", "#d6d0de"];
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([dx, dz], k) => {
      const [hx, hz] = [x + dx * 19, z + dz * 18];
      house(hx, hz, 6.5, 6, 7.4, 3, colours[k]);
      put(
        plate(
          polygon([
            [-7.6, 0],
            [7.6, 0],
            [0, 4.4],
          ]),
          13.4,
          0.05,
        ),
        "#8a3d2c",
        at(hx, 7.4, hz),
      );
      // The way in: a step, a door in its frame, a roof over it and a lamp
      block(hx - dx * 7.5, KERB, hz, 2.2, 0.25, 2.6, CONCRETE);
      put(slab(0.24, 2.6, 1.7), "#efe6d6", at(hx - dx * 6.5, 1.65, hz));
      put(slab(0.1, 2.3, 1.2), "#6d3f24", at(hx - dx * 6.62, 1.52, hz));
      put(
        ball(0.05),
        { tint: "#e0b050", gloss: 0.9 },
        at(hx - dx * 6.72, 1.4, hz + 0.45),
      );
      put(slab(1.7, 0.12, 2.6), "#8a3d2c", at(hx - dx * 7.2, 3.05, hz));
      put(
        ball(0.16, 0.16, 0.16, 14, 10),
        { tint: "#ffcf7a", glow: 1 },
        at(hx - dx * 6.8, 2.5, hz + 1.1),
      );
      plants.push({
        x: hx - dx * 9,
        y: KERB,
        z: hz + dz * 8,
        size: 0.8,
        kind: "tree",
      });
    });
    signs.add(
      "好理家在",
      x,
      4.6,
      z - 21.8,
      7,
      1.6,
      Math.PI,
      { back: "#ffffff", ink: "#c8323c", edge: "#c8323c" },
      true,
    );
    for (const side of [-1, 1])
      block(x + side * 3.2, KERB, z - 22, 0.3, 5.2, 0.3, DARK);
    screens.push(["familyfinhealth", x, 6.5, z + 12, 0]);
  }
  {
    const { x, z } = centre("hospital");
    const ward = { below: "care" } as const;
    house(x, z - 11, 23, 11, 23, 1, "#e8ecec", ward);
    house(x - 14, z + 9, 8, 9, 11, 1, "#e8ecec", ward);
    block(x + 8, 4.2, z + 5, 15, 0.5, 9, "#dfe6e6", false);
    for (const dx of [1.5, 14.5])
      block(x + dx, KERB, z + 8.6, 0.5, 4, 0.5, STEEL);
    const cross = { tint: "#e4313c", glow: 0.9 };
    put(slab(4.6, 1.5, 0.4), cross, at(x + 17, 19, z + 0.3));
    put(slab(1.5, 4.6, 0.4), cross, at(x + 17, 19, z + 0.3));
    signs.add("台大癌醫中心醫院", x - 2, 19, z + 0.2, 22, 2.8, 0, {
      back: "#f4f8f8",
      ink: "#0a6a6a",
    });
  }
  {
    // The exam hall, and the track beside it
    const { x, z } = centre("exam");
    house(x, z - 20, 24, 8, 10, 2, "#93a6ae", { below: "school" });
    signs.add("AIEC 送測站", x, 7.2, z - 11.9, 15, 2.2, 0, NAME);
    for (const [k, glow] of ["#37d06a", "#37d06a", "#37d06a"].entries())
      put(
        ball(0.7, 0.7, 0.4, 14, 10),
        { tint: glow, glow: 1 },
        at(x + 10 + k * 2, 9.2, z - 11.8),
      );
  }
  {
    // Two rings that hold each other, over a round pool
    const { x, z } = centre("plaza");
    put(drum(9, 0.7, 40, 0.1), "#b9b2a4", at(x, KERB, z));
    put(
      new CylinderGeometry(8.2, 8.2, 0.1, 40),
      { tint: "#2f7f8c", gloss: 0.93 },
      at(x, KERB + 0.7, z),
    );
    solids.add(x, z, 6.6, 6.6, 0.86);
    solids.add(x, z, 8.6, 4, 0.86);
    solids.add(x, z, 4, 8.6, 0.86);
    put(
      new TorusGeometry(2.7, 0.38, 14, 44),
      { tint: "#ffb24a", gloss: 1, glow: 0.12 },
      at(x - 1.6, 5.2, z, 0.3, 0.5),
    );
    put(
      new TorusGeometry(2.7, 0.38, 14, 44),
      { tint: "#2cc4d0", gloss: 1, glow: 0.12 },
      at(x + 1.6, 5.2, z, -0.3, -0.6),
    );
    put(drum(0.8, 2.2, 16), "#b9b2a4", at(x, KERB, z));
    solids.add(x, z, 1.2, 1.2, 8);
    screens.push(["lynkyou", x, 7, z - 27, 0]);
  }
  {
    // The hall: a long roof like a wave
    const { x, z } = centre("expo");
    house(x, z - 6, 27, 17, 11, 2, "#a9b4ba", { below: "fair" });
    for (let k = 0; k < 9; k++) {
      const t = (k - 4) / 4;
      put(
        slab(7.2, 0.5, 40),
        { tint: "#dfe3e4", gloss: 0.5 },
        at(x + t * 27, 14.6 - t * t * 3.2, z - 6, 0, 0, -t * 0.24),
      );
    }
    signs.add("MICEPass", x, 8, z + 11.1, 18, 2.6, 0, {
      back: "#0b5f86",
      ink: "#ffffff",
    });
    screens.push(["micepass", x + 24, 7, z + 21, -0.3]);
  }
  let wheel: Group | null = null;
  {
    // The wheel by the sea
    const { x, z } = centre("wheel");
    const [cx, cy, cz] = [x - 8, 24, z];
    for (const side of [-1, 1])
      for (const dx of [-1, 1]) {
        put(
          pole(
            v3(cx + side * 2.8, cy, cz),
            v3(cx + side * 4.5, 0, cz + dx * 11),
            0.32,
            0.5,
            10,
          ),
          "#e9e4d8",
        );
        solids.add(cx + side * 4.5, cz + dx * 11, 0.6, 0.6, 6);
      }
    wheel = new Group();
    const spin = new Clay();
    const steel = { tint: "#f0ece2", gloss: 0.5 };
    for (const side of [-1, 1]) {
      spin.add(
        new TorusGeometry(19.5, 0.22, 6, 72).rotateY(Math.PI / 2),
        steel,
        at(side * 1.7, 0, 0),
      );
      spin.add(
        new TorusGeometry(17.4, 0.12, 5, 72).rotateY(Math.PI / 2),
        { tint: "#ff5fae", glow: 1 },
        at(side * 1.7, 0, 0),
      );
    }
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU;
      const [y, w] = [Math.cos(a) * 19.5, Math.sin(a) * 19.5];
      for (const side of [-1, 1])
        spin.add(
          pole(v3(side * 2.4, 0, 0), v3(side * 1.7, y, w), 0.09),
          k % 2 ? steel : { tint: "#46e0ff", glow: 0.9 },
        );
      spin.add(pole(v3(-1.7, y, w), v3(1.7, y, w), 0.1), steel);
    }
    spin.add(
      drum(1.4, 5.2, 20).rotateZ(Math.PI / 2),
      { tint: "#ffb020", gloss: 0.7 },
      at(2.6, 0, 0),
    );
    const mesh = new Mesh(spin.build(), material);
    mesh.castShadow = true;
    wheel.add(mesh);
    const cabin = new Clay()
      .add(
        ball(1.25, 1.35, 1.25, 16, 12),
        { tint: "#ffffff", gloss: 0.8 },
        at(0, -1.5, 0),
      )
      .add(
        new CylinderGeometry(1.27, 1.27, 0.9, 16, 1, true),
        { tint: "#14202c", gloss: 0.92, glow: 0.2 },
        at(0, -1.3, 0),
      );
    const cabins = new InstancedMesh(cabin.build(), built(), 18);
    for (let k = 0; k < 18; k++)
      cabins.setColorAt(
        k,
        new Color(
          ["#ff5a6e", "#ffd84a", "#2cc4f0", "#f4f0e6", "#8fd08a", "#ff9a4a"][
            k % 6
          ],
        ),
      );
    cabins.castShadow = true;
    cabins.customDepthMaterial = shade.dyed;
    cabins.frustumCulled = false;
    wheel.add(cabins);
    wheel.position.set(cx, cy, cz);
    wheel.userData.cabins = cabins;
    group.add(wheel);
    screens.push(["gooldays", x + 20, 7, z + 24, -0.2]);
    signs.add(
      "GOOLDAYS 海邊摩天輪",
      x + 12,
      3.6,
      z - 21,
      9,
      1.3,
      Math.PI,
      { back: "#161022", ink: "#ffd84a", edge: "#ff5fae" },
      true,
    );
    for (const side of [-1, 1])
      block(x + 12 + side * 4.2, KERB, z - 21, 0.2, 4.2, 0.2, DARK);
  }
  {
    // The open-air stage, looking north into the town
    const { x, z } = centre("stage");
    block(x, KERB, z + 18, 34, 1.5, 16, "#1b1c22");
    for (const dx of [-17.5, 17.5])
      for (const dz of [10, 26])
        block(x + dx, KERB, z + dz, 0.8, 14, 0.8, STEEL);
    block(x, 13.6, z + 18, 37, 1, 17, "#24262e", false);
    solids.shelter(x, z + 18, 18.5, 8.5, 13.6);
    put(
      slab(30, 9.4, 0.4),
      { tint: "#0c0f1a", gloss: 0.9 },
      at(x, 7.2, z + 25.6),
    );
    signs.add("LEONARDLAI", x, 7.6, z + 25.3, 28, 7.4, Math.PI, {
      back: "#1a0a3a",
      ink: "#ffc44d",
      edge: "#ff5fae",
    });
    for (const side of [-1, 1]) {
      block(x + side * 14, KERB + 1.5, z + 12, 2.4, 5.5, 2, "#121317");
      for (let k = 0; k < 4; k++)
        put(
          new CylinderGeometry(0.75, 0.75, 0.12, 20),
          "#34363d",
          at(x + side * 14, 2.6 + k * 1.3, z + 10.95, Math.PI / 2),
        );
    }
    for (let k = 0; k < 10; k++)
      put(
        drum(0.3, 0.6, 10),
        { tint: ["#ff5fae", "#46e0ff", "#ffd84a"][k % 3], glow: 1 },
        at(x - 15 + k * 3.4, 13, z + 10.2),
      );
    // A microphone waits, low enough to see who sings
    const floor = KERB + 1.5;
    put(drum(0.17, 0.03, 20), DARK, at(x, floor, z + 12.9));
    put(pole(v3(x, floor, z + 12.9), v3(x, 2.94, z + 12.9), 0.014), STEEL);
    put(
      pole(v3(x, 2.9, z + 12.86), v3(x, 3.03, z + 13.02), 0.016, 0.026, 10),
      DARK,
    );
    put(ball(0.045, 0.045, 0.045, 16, 12), "#ff8a2a", at(x, 3.06, z + 13.05));
  }
  {
    // The street of tools: four shops of the animals from the homepage
    const { x, z } = centre("tools");
    const four = [
      ["貓導演的片場", "#f0862a", "film"],
      ["海狸工程師工坊", "#e0b030", "works"],
      ["鸚鵡老師的教室", "#39a27c", "lessons"],
      ["浣熊嚮導小屋", "#5470a8", "guide"],
    ] as const;
    four.forEach(([name, tint, behind], k) => {
      const side = k % 2 ? 1 : -1;
      const [sx, sz] = [x + side * 14, z + (k < 2 ? -13 : 13)];
      house(sx, sz, 8, 9, 6.4, 3, "#d8cbb4", { below: behind });
      put(
        slab(2.2, 0.14, 17),
        tint,
        at(sx - side * 9, 3.6, sz, 0, 0, side * 0.2),
      );
      solids.shelter(sx - side * 9, sz, 1.1, 8.5, 3.5);
      signs.add(name, sx - side * 8.1, 5, sz, 11, 1.5, (-side * Math.PI) / 2, {
        back: tint,
        ink: "#fff8e6",
        edge: "#fff8e6",
      });
    });
    for (let k = 0; k < 9; k++) {
      const lz = z - 26 + k * 6.5;
      detail(pole(v3(x - 6, 5.6, lz), v3(x + 6, 5.6, lz), 0.02, 0.02, 4), DARK);
      for (const dx of [-3.6, 0, 3.6])
        for (const [shape, coat, y] of [
          [ball(0.38, 0.48, 0.38, 16, 11), { tint: "#e8402c", glow: 0.6 }, 0],
          [drum(0.17, 0.12, 12), { tint: "#d8a04a", gloss: 0.5 }, 0.42],
          [drum(0.17, 0.12, 12), { tint: "#d8a04a", gloss: 0.5 }, -0.54],
        ] as const)
          put(shape, coat, at(x + dx, 5.05 + y, lz));
    }
  }
  {
    // The park: a pavilion with a curved roof and old trees
    const { x, z } = centre("park");
    put(drum(6, 0.5, 6, 0.05), "#a7a199", at(x, KERB, z));
    solids.add(x, z, 5, 5, KERB + 0.5);
    solids.shelter(x, z, 5.2, 5.2, 4.4);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      put(
        pole(
          v3(x + Math.cos(a) * 4.4, 0.5, z + Math.sin(a) * 4.4),
          v3(x + Math.cos(a) * 4.4, 4.4, z + Math.sin(a) * 4.4),
          0.2,
          0.2,
          10,
        ),
        "#8f2a20",
      );
      solids.add(x + Math.cos(a) * 4.4, z + Math.sin(a) * 4.4, 0.3, 0.3, 5);
    }
    for (const [r, y, h] of [
      [6.6, 4.4, 1.6],
      [3.6, 6, 1.8],
    ])
      put(
        new CylinderGeometry(r * 0.45, r, h, 6, 1),
        { tint: "#2f6b5c", gloss: 0.5 },
        at(x, y + h / 2, z),
      );
    put(
      ball(0.45, 0.7, 0.45, 10, 8),
      { tint: "#ffb020", gloss: 0.9 },
      at(x, 8.2, z),
    );
    for (const [dx, dz, kind, size] of [
      [-18, -18, "banyan", 1.3],
      [19, 19, "banyan", 1.15],
      [18, -18, "flame", 1.4],
      [-19, 17, "flame", 1.25],
      [-25, 0, "gold", 1.35],
      [25, 2, "tree", 1.5],
      [0, 26, "tree", 1.45],
      [3, -26, "gold", 1.3],
      [-27, -28, "bamboo", 1],
      [-23, -29, "bamboo", 1.15],
      [-18, -29.5, "bamboo", 0.95],
      [27, -28, "bamboo", 1.1],
      [28, -23, "bamboo", 0.9],
    ] as const) {
      plants.push({ x: x + dx, y: KERB, z: z + dz, size, kind });
      post(x + dx, z + dz, kind === "banyan" ? 1 : 0.4, 4);
    }
  }
  // The last mile: lamps, cables and a lighthouse where it ends
  for (let x = 250; x < MILE_END; x += 34) {
    const side = Math.round(x / 34) % 2 ? 1 : -1;
    const z = MILE + side * 7.6;
    put(pole(v3(x, 0, z), v3(x, 8, z), 0.12, 0.08, 6), "#dcd8ce");
    put(pole(v3(x, 8, z), v3(x, 8.3, z - side * 2.4), 0.07, 0.05), "#dcd8ce");
    put(
      slab(0.4, 0.12, 0.9),
      { tint: "#ffdca8", glow: 1 },
      at(x, 8.2, z - side * 2.2),
    );
    lamps.push({ x, y: 8, z: z - side * 2.2 });
    if (Math.round(x / 34) % 2)
      put(new CylinderGeometry(1.6, 2, 7, 10), CONCRETE, at(x, -4.2, MILE));
  }
  for (const x of [420, 640]) {
    for (const side of [-1, 1]) {
      put(
        pole(
          v3(x, -5, MILE + side * 9),
          v3(x, 46, MILE + side * 2.4),
          1.1,
          0.7,
          10,
        ),
        "#ece8df",
      );
      for (let k = 1; k < 9; k++)
        for (const way of [-1, 1])
          put(
            pole(
              v3(x, 46 - k * 2.6, MILE + side * (2.4 + k * 0.33)),
              v3(x + way * k * 11.5, 0.7, MILE + side * 7.5),
              0.05,
              0.05,
              4,
            ),
            "#f4f1ea",
          );
    }
    put(slab(1.6, 1.6, 9), "#ece8df", at(x, 22, MILE));
  }
  {
    const [x, z] = [MILE_END + 16, MILE];
    put(drum(24, 5, 24, 1), "#6f6a5e", at(x, -4.4, z));
    put(new CylinderGeometry(2.4, 3.6, 22, 24), "#f2eee4", at(x + 4, 11, z));
    for (const y of [5, 12, 19])
      put(
        new CylinderGeometry(3.5 - y * 0.055, 3.62 - y * 0.055, 2.6, 24),
        "#c8323c",
        at(x + 4, y, z),
      );
    put(
      new CylinderGeometry(1.8, 1.8, 2.6, 16),
      { tint: "#ffe9b0", glow: 1 },
      at(x + 4, 23.4, z),
    );
    put(new CylinderGeometry(0, 2.4, 1.8, 16), "#c8323c", at(x + 4, 25.6, z));
  }

  // --- Put together --------------------------------------------------------------------
  // What is cheap to paint comes first and hides what is not (`order`), and the
  // wet street mirrors only what stands high enough to be seen in it (layer 1)
  const add = (mesh: Mesh, order: number, cast = true, mirrored = true) => {
    if (cast) stays(mesh);
    mesh.receiveShadow = true;
    mesh.renderOrder = order;
    if (mirrored) mesh.layers.enable(1);
    group.add(mesh);
    return mesh;
  };
  const front = facade(rooms);
  for (const part of quarters(walls.build(), 84)) add(new Mesh(part, front), 2);
  // The further away something is, the bigger is what one still sees of it; and
  // what is as small as a hand throws no shadow
  const heaps = [
    ...quarters(clay.build(), 84).map((part) =>
      add(new Mesh(part, material), 1),
    ),
    ...quarters(bits.build(), 42).map((part) => {
      const mesh = add(new Mesh(part, material), 1, false, false);
      if (!coarse) stays(mesh, true);
      mesh.userData.small = true;
      return mesh;
    }),
  ];
  // What others have put here that is only seen from so far away (`sight`, in
  // parts of what a look reaches), or gets plainer too
  const others: Mesh[] = [];
  group.traverse((thing) => {
    if (thing instanceof Mesh && thing.userData.sight) others.push(thing);
  });
  for (const mesh of [...heaps, ...others]) {
    const { until } = mesh.geometry.userData as { until?: number[] };
    if (!until) continue;
    let shown = 0;
    mesh.userData.show = (size: number) => {
      shown = size;
      mesh.geometry.setDrawRange(0, until[size]);
    };
    mesh.onBeforeShadow = (_, __, ___, camera) => {
      const wide = (camera as OrthographicCamera).top > 100;
      mesh.geometry.setDrawRange(0, until[wide ? 1 : plain ? 2 : 3]);
    };
    mesh.onAfterShadow = () => mesh.geometry.setDrawRange(0, until[shown]);
  }
  const bars = ironwork();
  const grilles = quarters(irons.build(), 84).map((part) =>
    add(new Mesh(part, bars), 3, false, false),
  );
  for (const [work, x, y, z, turn] of screens) {
    const picture = screen(
      `${import.meta.env.BASE_URL}images/works/${work}-${coarse ? 768 : 1280}.webp`,
      9.6,
      6,
    );
    picture.position.set(
      x + Math.sin(turn) * 0.36,
      y,
      z + Math.cos(turn) * 0.36,
    );
    picture.rotation.y = turn;
    add(picture, 2, false);
    // Where one comes from behind, it shows on that side too. Elsewhere its back
    // is still to let, as there is always one in Taiwan
    if (work === "familyfinhealth" || work === "gooldays") {
      const other = picture.clone();
      other.position.set(2 * x - picture.position.x, y, 2 * z - picture.position.z);
      other.rotation.y = turn + Math.PI;
      add(other, 2, false);
    } else
      signs.add("廣告招租", x, y, z, 9.6, 6, turn + Math.PI, TO_LET, false, 0.32, toLet); // prettier-ignore
    const frame = { tint: DARK, gloss: 0.3 };
    const back = new Clay().add(slab(10, 6.4, 0.5), frame, at(0, 0, 0.03));
    for (const dx of [-3.4, 3.4])
      back.add(slab(0.4, y - 3, 0.4), frame, at(dx, -3 - (y - 3) / 2, 0));
    const stand = add(new Mesh(back.build(), material), 1);
    stand.position.set(x, y, z);
    stand.rotation.y = turn;
    solids.add(
      x,
      z,
      Math.abs(Math.cos(turn)) * 3.6 + 0.3,
      Math.abs(Math.sin(turn)) * 3.6 + 0.3,
      y + 3,
    );
  }
  add(signs.build(), 2, false);
  const greens = makeGreens(plants, bark());
  group.add(greens.group);

  for (const { x, z, w, d } of solids.roofs) floor.roof(x, z, w, d);
  // What stands on the ground takes light from it, and the lamps give some
  for (const { x, z, w, d, top, low } of solids.all) {
    if (low > 1.9 && low < 9 && Math.min(w, d) > 0.7) floor.roof(x, z, w, d);
    if (low > 0.5 || top < 0.4) continue;
    const high = Math.min(top, 60);
    floor.shade(x, z, w, d, high < 2 ? 0.34 : 0.5, high < 2 ? 0.8 : 2.4);
    if (high > 6 && Math.min(w, d) > 2)
      floor.shade(x, z, w, d, 0.3 + high * 0.004, 5 + high * 0.28, true);
  }
  const crowns: Partial<Record<Species, number>> = {
    ...{ banyan: 5.4, bamboo: 2.2, bush: 0.8, bloom: 0.8 },
  };
  for (const { x, z, size, kind } of plants) {
    if (!/palm|betel|royal/.test(kind))
      floor.shade(x, z, 0, 0, 0.45, (crowns[kind] ?? 3.4) * size);
    if (kind === "flame" || kind === "gold")
      floor.shed(x, z, (kind === "gold" ? 4 : 5.4) * size, kind === "gold");
  }
  for (const { x, z, reach = 16 } of lamps)
    floor.lamp(x, z, reach, "#ffc588", reach > 16 ? 2.1 : 1.35);
  const maps = floor.bake(renderer, coarse ? 512 : 1024);
  // And the air around every lamp
  const halos = new InstancedMesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      ...LIGHT,
      uniforms: { uNight: shared.uNight },
      vertexShader: /* glsl */ `
        varying vec2 vAt; varying float vFar;
        void main() {
          vAt = position.xy;
          vec4 p = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
          vFar = -p.z;
          p.xyz *= 1.0 - 0.6 / max(vFar, 1.0);
          p.xy += position.xy * (1.5 + 0.012 * vFar);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight;
        varying vec2 vAt; varying float vFar;
        void main() {
          float r = max(1.0 - length(vAt), 0.0);
          float light = (0.3 * r * r + 0.75 * pow(r, 7.0)) * smoothstep(0.3, 0.9, uNight) * smoothstep(1.0, 6.0, vFar) * exp(-vFar * 0.004);
          gl_FragColor = vec4(vec3(1.0, 0.79, 0.52) * light, 1.0);
        }`,
    }),
    lamps.length,
  );
  lamps.forEach(({ x, y, z }, k) => {
    place.position.set(x, y - 0.1, z);
    place.updateMatrix();
    halos.setMatrixAt(k, place.matrix);
  });
  halos.frustumCulled = false;
  halos.renderOrder = 7;
  group.add(halos);
  group.add(...furniture, steam.build());
  // None of it moves
  group.updateMatrixWorld(true);
  group.traverse((thing) => {
    if (thing !== wheel && thing.parent !== wheel && !thing.userData.moves)
      thing.matrixAutoUpdate = false;
  });

  const cabins = wheel.userData.cabins as InstancedMesh;
  return {
    group,
    solids,
    roads,
    lamps,
    roof,
    posts,
    eggs,
    stage,
    around(x, z, reach) {
      greens.around(x, z);
      // Metres to the edge of a square of the map
      const far = ({ geometry }: Mesh) => {
        const { center, radius } = geometry.boundingSphere!;
        return dist(center.x - x, center.z - z) - radius;
      };
      const size = (share: number) =>
        SIZES.filter((most) => share < most).length;
      for (const mesh of heaps) {
        const share = far(mesh) / reach;
        const { small, show } = mesh.userData;
        mesh.visible = share < 1 || !small;
        if (mesh.visible) show(size(share));
        // Nor does the wet street mirror more than the houses from there
        if (!small && share < 1) mesh.layers.enable(1);
        else mesh.layers.disable(1);
      }
      for (const mesh of grilles) mesh.visible = far(mesh) < reach;
      for (const mesh of others) {
        let nearest = 1e9;
        const { array } = (mesh as InstancedMesh).instanceMatrix;
        for (let i = 12; i < array.length; i += 16)
          nearest = Math.min(nearest, dist(array[i] - x, array[i + 2] - z));
        mesh.visible = nearest / reach < mesh.userData.sight;
        mesh.userData.show?.(size(nearest / reach));
      }
    },
    tick(time, dt, me) {
      for (const move of ticks) move(time, dt, me);
      const spin = time * 0.045;
      wheel.children[0].rotation.x = spin;
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * TAU + spin;
        place.position.set(0, Math.cos(a) * 19.5, Math.sin(a) * 19.5);
        place.rotation.set(0, 0, 0);
        place.updateMatrix();
        cabins.setMatrixAt(k, place.matrix);
      }
      cabins.instanceMatrix.needsUpdate = true;
      halos.visible = shared.uNight.value > 0.32 && shared.uGlare.value > 0;
    },
    maps,
    grass,
    greens,
  };
}
