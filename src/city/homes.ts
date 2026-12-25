import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  OctahedronGeometry,
  SphereGeometry,
} from "three";
import { at, Clay, dice, lathe } from "../worldKit";
import type { Coat as Clothes } from "../worldKit";
import type { Coat, Room, Walls } from "./facades";
import type { Floor } from "./floor";
import type { Post } from "./folk";
import type { Irons, Pattern } from "./irons";
import type { Egg, Lamp, Stage } from "./kit";
import { blockAt, BLOCK, KERB } from "./plan";
import type { Solids } from "./plan";
import type { Signs, SignLook } from "./signs";

// Where people live and work in LAI CITY. A block is a ring of narrow houses,
// each built by somebody else in another decade: a shop at the bottom behind a
// covered walk that goes all the way round, flats above it with iron cages
// before their windows, something of corrugated iron on the roof that nobody
// asked for. Behind them a yard, an alley to get there, and a taller house.

export type Site = {
  walls: Walls;
  clay: Clay;
  bits: Clay; // what nobody sees from afar
  irons: Irons;
  signs: Signs;
  floor: Floor;
  solids: Solids;
  posts: Post[];
  lamps: Lamp[];
  eggs: Egg[];
  stage: Stage;
  park(x: number, z: number, turn: number, many: number): void;
};

export const ARCADE = 3.2; // how deep the covered walk is
const GROUND = 4.3; // where the first floor begins
const FLOOR = 3.2;
export const LINE = BLOCK - 4; // where the houses begin, from the middle of a block
const DEEP = 13;

// A side of a block: `along` runs to the right of whoever looks at it from the
// street, `out` towards them
export type Side = {
  turn: number;
  turned: boolean; // runs from north to south
  on(along: number, out: number): [x: number, z: number];
};
export const side = (x: number, z: number, turn: number): Side => {
  const [s, c] = [Math.sin(turn), Math.cos(turn)].map((v) =>
    Math.abs(v - Math.round(v)) < 1e-6 ? Math.round(v) : v,
  );
  return {
    turn,
    turned: Math.abs(s) > 0.71,
    on: (along, out) => [x + c * along + s * out, z - s * along + c * out],
  };
};
const moved = (from: Side, by: number, out = 0): Side => ({
  ...from,
  on: (a, o) => from.on(a + by, o + out),
});

type Shop = {
  room: Room;
  names: string[];
  more: string;
  open?: boolean;
  look: SignLook;
};
const shops: Shop[] = [
  {
    room: "store",
    names: ["獅家便利店"],
    more: "24H",
    look: { back: "#f4f6f8", ink: "#1450b8", edge: "#ff8a2a" },
  },
  {
    room: "tea",
    names: ["珍珠奶茶", "獅吼手搖飲", "青草茶"],
    more: "現泡・現搖",
    open: true,
    look: { back: "#1f5a46", ink: "#fdf6d8" },
  },
  {
    room: "noodles",
    names: ["牛肉麵", "滷肉飯", "水餃", "豆花", "火鍋", "小吃部"],
    more: "內用・外帶",
    open: true,
    look: { back: "#f6c61e", ink: "#b0121c" },
  },
  {
    room: "claws",
    names: ["夾娃娃機", "夾夾樂"],
    more: "保證取物",
    open: true,
    look: { back: "#3a1050", ink: "#ff8ad0", edge: "#ff5fae" },
  },
  {
    room: "garage",
    names: ["機車行", "輪胎・電瓶"],
    more: "保養・檢驗",
    open: true,
    look: { back: "#0d57b8", ink: "#ffffff" },
  },
  {
    room: "pharmacy",
    names: ["藥局", "眼鏡行"],
    more: "健保特約",
    look: { back: "#ffffff", ink: "#0f7a4a", edge: "#0f9a5a" },
  },
  {
    room: "books",
    names: ["書店", "文具・影印"],
    more: "新書・二手書",
    look: { back: "#2f2a22", ink: "#f0dcae" },
  },
  {
    room: "salon",
    names: ["理髮廳", "美髮沙龍"],
    more: "剪・燙・染",
    look: { back: "#f3e6ea", ink: "#a02a5a", edge: "#e08aa8" },
  },
  {
    room: "hardware",
    names: ["五金行", "柑仔店"],
    more: "日用百貨",
    open: true,
    look: { back: "#c8202a", ink: "#fff3c4", edge: "#ffd23c" },
  },
  {
    room: "records",
    names: ["唱片行", "樂器行"],
    more: "黑膠・CD",
    look: { back: "#161022", ink: "#ff8a2a", edge: "#ff5fae" },
  },
  {
    room: "breakfast",
    names: ["早餐店", "豆漿・燒餅", "蛋餅・三明治"],
    more: "05:30 開始",
    open: true,
    look: { back: "#ffffff", ink: "#d0252c", edge: "#f6a81e" },
  },
  {
    room: "flowers",
    names: ["花店", "花藝・盆栽"],
    more: "花束・花籃",
    open: true,
    look: { back: "#f7efe4", ink: "#2f6b45", edge: "#e58aa8" },
  },
  {
    room: "laundry",
    names: ["自助洗衣"],
    more: "24H・烘乾",
    look: { back: "#1c6fd0", ink: "#ffffff", edge: "#8fd8ff" },
  },
  {
    room: "cafe",
    names: ["咖啡", "咖啡・甜點"],
    more: "不限時",
    look: { back: "#2a201a", ink: "#f3dcb8", edge: "#c98a4a" },
  },
];

type Look = Coat & { cages: number; balconies?: boolean; ledge?: boolean };
const looks: ((n: number) => Look)[] = [
  // Glazed bricks, brown and rose and cream
  (n) => ({
    tint: [
      "#a2654a",
      "#c9ab84",
      "#e0cfa8",
      "#8b5a44",
      "#9a5243",
      "#d8b9a4",
      "#6f7f5e",
    ][n % 7],
    grain: "tile",
    cell: "wide",
    wide: 3.3,
    cages: 0.6,
    ledge: n % 2 > 0,
  }),
  (n) => ({
    tint: ["#dfe4de", "#a9c0c4", "#ead9c4", "#93b89f", "#e2b7ae"][n % 5],
    grain: "mosaic",
    cell: "wide",
    wide: 2.7,
    cages: 0.7,
  }),
  // Pebbles, with a frame around every floor
  (n) => ({
    tint: ["#b3aa98", "#a39a8c", "#c4b79c"][n % 3],
    grain: "washed",
    cell: "wide",
    wide: 5,
    cages: 0.3,
    ledge: true,
  }),
  (n) => ({
    tint: ["#e6dcc4", "#a9cfc0", "#f0d79a", "#e5b39a", "#b9d0dc"][n % 5],
    grain: "plaster",
    cell: "door",
    wide: 3.4,
    cages: 0.35,
    balconies: true,
  }),
  (n) => ({
    tint: ["#93a3a8", "#b8a58c", "#7d93a0", "#c98f6a"][n % 4],
    grain: "tile",
    cell: "window",
    wide: 2.6,
    cages: 0.5,
  }),
];
const RAW: Coat = { tint: "#a5a199", grain: "plaster" };
const irony = ["#4c8068", "#3d6f9e", "#8c4234", "#c9c4b4", "#6f8f8a"];
const STEEL = { tint: "#c4cace", gloss: 0.96 };
const DARK = "#26292d";

const slab = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);

// Leaves that come out of one spot and bend over, seen from both sides
function sprout(roll: () => number, many: number, size: number) {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  for (let k = 0; k < many; k++) {
    const turn = k * 2.4 + roll();
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const long = (0.3 + 0.22 * roll()) * size;
    const wide = (0.055 + 0.03 * roll()) * size * (many < 9 ? 1.5 : 1);
    const lean = 0.25 + 0.85 * ((k % 5) / 5) + roll() * 0.2;
    const points = [
      [0, 0, 0],
      [-wide, long * 0.62, long * 0.42 * lean],
      [wide, long * 0.62, long * 0.42 * lean],
      [0, long * (1.02 - 0.3 * lean), long * lean],
    ];
    for (const side of [1, -1]) {
      const base = position.length / 3;
      for (const [x, y, z] of points) {
        position.push(x * c + z * s, y, z * c - x * s);
        // As if it were round: lit from above and from its own side
        normal.push(s * 0.55, 0.8, c * 0.55);
      }
      const [a, b] = side > 0 ? [1, 2] : [2, 1];
      index.push(base, base + b, base + a, base + a, base + b, base + 3);
    }
  }
  const leaves = new BufferGeometry();
  leaves.setAttribute("position", new Float32BufferAttribute(position, 3));
  leaves.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  leaves.setAttribute(
    "uv",
    new Float32BufferAttribute(new Array((position.length / 3) * 2).fill(0), 2),
  );
  leaves.setIndex(index);
  return leaves;
}

// Everything below is built onto a side of a block
export function builder(site: Site, seed: number) {
  const { walls, clay, bits, irons, signs, floor, solids, posts } = site;
  const roll = dice(seed);
  const pick = <T>(all: readonly T[]) => all[Math.floor(roll() * all.length)];
  const number = () => Math.floor(roll() * 997);

  const wall = (
    s: Side,
    a0: number,
    o0: number,
    a1: number,
    o1: number,
    low: number,
    top: number,
    coat: Coat,
  ) => {
    const [a, b] = [s.on(a0, o0), s.on(a1, o1)];
    walls.wall(a[0], a[1], b[0], b[1], low, top, coat);
  };
  const flat = (
    s: Side,
    a0: number,
    o0: number,
    a1: number,
    o1: number,
    y: number,
    coat: Coat,
    down = false,
  ) => {
    const [a, b] = [s.on(a0, o0), s.on(a1, o1)];
    walls.flat(
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
      y,
      coat,
      down,
    );
  };
  // Half sizes, along and out
  const box = (
    s: Side,
    a: number,
    o: number,
    w: number,
    d: number,
    low: number,
    top: number,
    coat: Coat,
    under = false,
  ) => {
    const [x, z] = s.on(a, o);
    walls.box(x, z, s.turned ? d : w, s.turned ? w : d, low, top, coat, under);
  };
  const solid = (
    s: Side,
    a: number,
    o: number,
    w: number,
    d: number,
    top: number,
    low?: number,
  ) => {
    const [x, z] = s.on(a, o);
    solids.add(x, z, s.turned ? d : w, s.turned ? w : d, top, low);
  };
  // Any shape of the kit, modelled as if the house looked south
  const put = (
    s: Side,
    a: number,
    y: number,
    o: number,
    geometry: BufferGeometry,
    coat: Clothes | string,
    into = clay,
  ) => {
    const [x, z] = s.on(a, o);
    into.add(
      geometry,
      typeof coat === "string" ? { tint: coat, gloss: 0.15 } : coat,
      at(x, y, z, 0, s.turn),
    );
  };

  // Somebody on the covered walk: `face` 0 looks at the street
  const person = (
    s: Side,
    a: number,
    o: number,
    face: number,
    move: Post["move"],
    more: Partial<Post> = {},
  ) => {
    const [x, z] = s.on(a, o);
    posts.push({
      x,
      z,
      y: KERB + 0.06,
      heading: s.turn + face,
      move,
      ...more,
    });
  };

  // --- Small things ---------------------------------------------------------------
  // A pot and what grows in it: up on the balconies with fewer leaves
  const plant = (s: Side, a: number, y: number, o: number, size: number) => {
    const near = y < 3;
    put(
      s,
      a,
      y + 0.13 * size,
      o,
      new CylinderGeometry(
        0.16 * size,
        0.11 * size,
        0.26 * size,
        near ? 8 : 5,
        1,
        true,
      ),
      pick(["#9a4a2e", "#23262b", "#e4e0d4", "#3f5f8a"]),
      bits,
    );
    put(
      s,
      a,
      y + 0.22 * size,
      o,
      sprout(roll, near ? 15 : 7, size),
      pick(["#3f6e2e", "#54803a", "#2f5a34", "#6d8f3a"]),
      bits,
    );
    if (roll() < 0.3)
      for (let k = 0; k < (near ? 4 : 2); k++)
        put(
          s,
          a + (roll() - 0.5) * 0.3 * size,
          y + (0.55 + roll() * 0.25) * size,
          o + (roll() - 0.5) * 0.3 * size,
          new OctahedronGeometry(0.06 * size),
          pick(["#d8302c", "#e06a9a", "#f0b030"]),
          bits,
        );
  };
  const stool = (s: Side, a: number, o: number, tint = "#c8261c") => {
    put(
      s,
      a,
      KERB + 0.3,
      o,
      new CylinderGeometry(0.14, 0.18, 0.46, 8),
      { tint, gloss: 0.35 },
      bits,
    );
  };
  // An air conditioner, and the dark round of its fan
  const cooler = (s: Side, a: number, y: number, o: number, into = bits) => {
    put(s, a, y + 0.3, o, slab(0.82, 0.58, 0.32), "#d2d0c6", into);
    put(
      s,
      a - 0.14,
      y + 0.3,
      o + 0.165,
      new CircleGeometry(0.21, 10),
      "#3a3d40",
      into,
    );
  };
  const cage = (
    s: Side,
    a: number,
    half: number,
    low: number,
    top: number,
    out: number,
    pattern: Pattern,
    tint: string,
    steel: number,
  ) => {
    const corners = [
      s.on(a - half, 0),
      s.on(a - half, out),
      s.on(a + half, out),
      s.on(a + half, 0),
    ] as const;
    for (let k = 0; k < 3; k++)
      irons.add(corners[k], corners[k + 1], low, top, pattern, tint, steel);
    put(s, a, low - 0.03, out / 2, slab(half * 2, 0.06, out), "#8f959a");
    put(
      s,
      a,
      top + 0.05,
      out / 2 + 0.06,
      slab(half * 2 + 0.16, 0.05, out + 0.2).rotateX(0.12),
      steel ? { tint: "#aeb6ba", gloss: 0.6 } : pick(["#4c7f69", "#8a9a94"]),
    );
    const r = roll();
    if (r < 0.4)
      for (let k = 0; k < 3; k++)
        plant(s, a + (k - 1) * half * 0.6, low, out * 0.6, 0.8 + roll() * 0.5);
    else if (r < 0.75) cooler(s, a + half * 0.35, low + 0.05, out * 0.45);
  };

  // --- What stands on a roof ----------------------------------------------------------
  const tank = (x: number, y: number, z: number, size = 1) => {
    clay.add(
      lathe(
        [
          [0.56, 0],
          [0.66, 0.1],
          [0.66, 1.32],
          [0.24, 1.55],
          [0, 1.58],
        ],
        10,
      ),
      STEEL,
      at(x, y + 0.5, z, 0, 0, 0, size),
    );
    walls.box(x, z, 0.62 * size, 0.62 * size, y, y + 0.5, RAW);
  };
  const roof = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y: number,
    coat: Coat,
    plain = false,
  ) => {
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2];
    walls.flat(x0, z0, x1, z1, y, { tint: "#8f8d85", grain: "plaster" });
    // A rim, a hand thick
    const rim = { ...coat, cell: "blank" } as const;
    const high = 0.9 + roll() * 0.3;
    walls.box(x, z1 - 0.09, w, 0.09, y, y + high, rim);
    walls.box(x, z0 + 0.09, w, 0.09, y, y + high, rim);
    walls.box(x0 + 0.09, z, 0.09, d - 0.18, y, y + high, rim);
    walls.box(x1 - 0.09, z, 0.09, d - 0.18, y, y + high, rim);
    if (plain) return;
    // The head of the stairs, with the water on top
    const [ux, uz] = [x + (roll() - 0.5) * w * 0.7, z + (roll() - 0.5) * d];
    walls.box(ux, uz, 1.3, 1.9, y, y + 2.6, {
      ...RAW,
      cell: "small",
      high: 2.6,
      seed: number(),
    });
    tank(ux, y + 2.6, uz - 0.8, 0.9);
    if (roll() < 0.6) tank(ux, y + 2.6, uz + 0.85, 0.85);
    if (roll() < 0.62) {
      // A room of corrugated iron that is on no plan
      const tint = pick(irony);
      const [sw, sd] = [w * (0.55 + roll() * 0.35), d * (0.4 + roll() * 0.3)];
      const [sx, sz] = [
        x + (roll() < 0.5 ? -1 : 1) * (w - sw - 0.2),
        z + (roll() < 0.5 ? -1 : 1) * (d - sd - 0.2),
      ];
      const top = y + 2.5 + roll() * 0.5;
      walls.box(sx, sz, sw, sd, y, top, {
        tint: roll() < 0.4 ? "#c9c4b4" : tint,
        grain: "iron",
        cell: "window",
        wide: 3,
        high: 2.8,
        seed: number(),
      });
      walls.box(
        sx,
        sz,
        sw + 0.3,
        sd + 0.3,
        top,
        top + 0.1,
        { tint, grain: "iron" },
        true,
      );
    } else if (roll() < 0.7) {
      // Laundry
      const [lx, lz] = [x + (roll() - 0.5) * w * 0.4, z + d * 0.45];
      for (const e of [-1, 1])
        bits.add(
          new CylinderGeometry(0.03, 0.03, 1.9, 5, 1, true),
          STEEL,
          at(lx + e * w * 0.5, y + 0.95, lz),
        );
      bits.add(slab(w, 0.025, 0.025), STEEL, at(lx, y + 1.85, lz));
      for (let k = 0; k < 6; k++)
        bits.add(
          slab(0.42 + roll() * 0.3, 0.5 + roll() * 0.4, 0.02),
          pick([
            "#e9e6dc",
            "#5a7fa8",
            "#c8502c",
            "#d9a0b0",
            "#3f5a42",
            "#d9b04a",
          ]),
          at(
            lx + (k / 5 - 0.5) * w * 0.86,
            y + 1.5,
            lz,
            0,
            (roll() - 0.5) * 0.4,
          ),
        );
    }
    if (roll() < 0.5)
      for (let k = 0; k < 4; k++)
        bits.add(
          sprout(roll, 9, 1.3 + roll() * 0.5),
          pick(["#3f6e2e", "#54803a", "#2f5a34"]),
          at(x0 + 0.7 + k * 0.6, y + 0.04, z1 - 0.7),
        );
  };

  // --- The flats above --------------------------------------------------------------------
  // One face of a house, `w` wide around the middle of `s`
  const flats = (
    s: Side,
    w: number,
    low: number,
    floors: number,
    look: Look,
    seed2: number,
  ) => {
    const top = low + floors * FLOOR;
    wall(s, -w / 2, 0, w / 2, 0, low, top, {
      ...look,
      high: FLOOR,
      seed: seed2,
    });
    const many = Math.max(1, Math.round(w / look.wide!));
    const one = w / many;
    const half = (one / 2) * (look.cell === "window" ? 0.68 : 0.9);
    // Everybody buys their bars where the neighbours did
    const steel = roll() < 0.5 ? 1 : 0;
    const bars = pick(["bars", "bars", "grid", "rings", "mountain"] as const);
    const tint = steel ? "#aab2b6" : pick(["#e6e2d6", "#4f6f62", "#6b4634"]);
    if (look.ledge)
      for (let f = 1; f < floors; f++)
        box(
          s,
          0,
          0.1,
          w / 2,
          0.1,
          low + f * FLOOR - 0.12,
          low + f * FLOOR + 0.1,
          {
            tint: "#b5b0a5",
            grain: "plaster",
          },
          true,
        );
    for (let f = 0; f < floors; f++) {
      const y = low + f * FLOOR;
      if (look.balconies) {
        // A balcony for the whole floor; some have closed theirs in
        box(s, 0, 0.55, w / 2 - 0.1, 0.55, y - 0.14, y + 0.02, RAW, true);
        const solidRim = f % 2 === seed2 % 2;
        const ends = [
          [-w / 2 + 0.12, 0],
          [-w / 2 + 0.12, 1.08],
          [w / 2 - 0.12, 1.08],
          [w / 2 - 0.12, 0],
        ];
        if (solidRim)
          box(s, 0, 1.03, w / 2 - 0.1, 0.06, y, y + 0.98, {
            tint: look.tint,
            grain: look.grain,
          });
        for (let k = 0; k < 3; k++) {
          if (solidRim && k === 1) continue;
          const [a, b] = [ends[k], ends[k + 1]];
          irons.add(
            s.on(a[0], a[1]),
            s.on(b[0], b[1]),
            y + 0.02,
            y + 1.05,
            "rail",
            steel ? "#aab2b6" : "#3f4a48",
            steel,
          );
        }
        if (roll() < look.cages)
          for (let k = 0; k < 3; k++)
            irons.add(
              s.on(ends[k][0], ends[k][1]),
              s.on(ends[k + 1][0], ends[k + 1][1]),
              y + 1.05,
              y + 2.95,
              bars,
              tint,
              steel,
            );
        if (roll() < 0.6) plant(s, (roll() - 0.5) * w * 0.7, y, 0.7, 1.2);
        if (roll() < 0.7) cooler(s, (roll() - 0.5) * w * 0.6, y + 0.02, 0.4);
        continue;
      }
      for (let k = 0; k < many; k++) {
        const a = ((k + 0.5) / many - 0.5) * w;
        const r = roll();
        if (r < look.cages * 0.75)
          cage(s, a, half, y + 0.68, y + 2.86, 0.5, bars, tint, steel);
        else if (r < look.cages * 0.75 + 0.3)
          cooler(s, a + half * 0.4, y + 0.02, 0.2);
      }
    }
    // Pipes, from the roof to the street
    for (const e of [-1, 1])
      if (roll() < 0.6)
        put(
          s,
          e * (w / 2 - 0.16),
          (low + top) / 2,
          0.09,
          new CylinderGeometry(0.055, 0.055, top - low, 6, 1, true),
          pick(["#c9c6bb", "#8d8f8e", "#b06a4a"]),
        );
  };

  // A sign that hangs out over the street, read by whoever walks along it
  const hanging = (
    s: Side,
    a: number,
    low: number,
    text: string,
    look: SignLook,
    room = 1.15,
  ) => {
    const high = Math.min(0.95 * [...text].length + 0.5, 4.6);
    const out = room / 2 + 0.28;
    const [x, z] = s.on(a, out);
    signs.add(
      text,
      ...([x, low + high / 2, z] as const),
      room,
      high,
      s.turn + Math.PI / 2,
      look,
      true,
      0.13,
    );
    put(s, a, low + high / 2, out, slab(0.24, high + 0.08, room + 0.08), DARK);
    for (const y of [0.3, high - 0.3])
      put(s, a, low + y, 0.16, slab(0.06, 0.06, 0.34), DARK, bits);
  };

  // --- The covered walk ---------------------------------------------------------------------
  const column = (s: Side, a: number, coat: Coat, size = 0.25) => {
    box(s, a, -0.28, size, 0.28, KERB, 3.3, { ...coat, cell: "blank" });
    solid(s, a, -0.28, size, 0.28, 3.3);
  };
  const things = (s: Side, w: number, shop: Shop | null) => {
    const back = -ARCADE + 0.45;
    const y = KERB + 0.05;
    const kind = shop?.room;
    if (kind === "noodles" || kind === "breakfast") {
      for (const a of [-w * 0.22, w * 0.24]) {
        put(s, a, y + 0.72, -1.5, slab(0.8, 0.04, 0.6), STEEL, bits);
        put(s, a, y + 0.36, -1.5, slab(0.06, 0.72, 0.06), "#6d7276", bits);
        for (const [b, c] of [
          [-0.25, 0.5],
          [0.25, 0.5],
          [-0.25, -0.5],
          [0.25, -0.5],
        ])
          stool(s, a + b, -1.5 + c, pick(["#c8261c", "#c8261c", "#1b5be0"]));
        for (const [b, c] of [
          [-0.25, 0.5],
          [0.25, -0.5],
          [0.25, 0.5],
        ])
          if (roll() < 0.5)
            person(
              s,
              a + b,
              -1.5 + c * 1.04,
              c > 0 ? Math.PI : 0,
              roll() < 0.75 ? "eat" : "sit",
            );
      }
      person(s, w * 0.02, back + 0.1, 0, "stand", { hue: 0 });
    } else if (kind === "flowers") {
      // Buckets on the pavement, the high ones behind
      for (let k = 0; k < 10; k++) {
        const a = ((Math.floor(k / 2) - 2) / 5) * w * 0.86;
        if (Math.abs(a) < 0.8) continue;
        const out = back + (k % 2) * 0.5;
        const high = k % 2 ? 0.34 : 0.62;
        const tint = pick(["#e0405a", "#f6c61e", "#ffffff", "#c45ad0", "#ff8a2a", "#ff9ab8"]); // prettier-ignore
        put(
          s,
          a,
          y + high / 2,
          out,
          new CylinderGeometry(0.17, 0.13, high, 8),
          "#4b565c",
          bits,
        );
        for (let i = 0; i < 7; i++) {
          const [b, c] = [Math.cos(i * 2.4), Math.sin(i * 2.4)];
          const far = 0.05 + 0.02 * i;
          put(
            s,
            a + b * far,
            y + high + 0.2 + (i % 3) * 0.06,
            out + c * far,
            new SphereGeometry(0.07, 5, 4),
            i % 3 ? tint : "#3f7a3a",
            bits,
          );
        }
      }
    } else if (kind === "hardware") {
      for (let k = 0; k < 7; k++) {
        const a = (k / 6 - 0.5) * w * 0.8;
        if (Math.abs(a) < 0.8) continue;
        put(
          s,
          a,
          y + 0.2,
          back,
          new CylinderGeometry(0.2, 0.15, 0.4, 9),
          {
            tint: pick(["#c8261c", "#1b5be0", "#0f7a4a", "#f6c61e"]),
            gloss: 0.4,
          },
          bits,
        );
        put(
          s,
          a,
          y + 0.85,
          back,
          new CylinderGeometry(0.015, 0.015, 1.3, 4),
          "#c9a06a",
          bits,
        );
      }
    } else if (kind === "garage") {
      site.park(...s.on(-w * 0.2, -1.4), s.turn, 3);
      for (let k = 0; k < 3; k++)
        put(
          s,
          w * 0.36,
          y + 0.1 + k * 0.13,
          back,
          new CylinderGeometry(0.27, 0.27, 0.12, 12),
          "#1b1c1f",
          bits,
        );
    } else if (kind === "claws") {
      for (const a of [-w * 0.3, w * 0.3]) {
        const tint = pick(["#ff5fae", "#46c0ff", "#ffd84a", "#7ae08a"]);
        put(
          s,
          a,
          y + 0.4,
          back,
          slab(0.8, 0.8, 0.8),
          { tint, gloss: 0.5 },
          bits,
        );
        put(
          s,
          a,
          y + 1.2,
          back - 0.3,
          slab(0.76, 0.8, 0.1),
          { tint: "#ffffff", glow: 0.5 },
          bits,
        );
        put(
          s,
          a,
          y + 1.78,
          back,
          slab(0.82, 0.36, 0.82),
          { tint, glow: 0.8 },
          bits,
        );
        for (const [e, f] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ])
          put(
            s,
            a + e * 0.38,
            y + 1.2,
            back + f * 0.38,
            slab(0.04, 0.8, 0.04),
            STEEL,
            bits,
          );
        for (let k = 0; k < 7; k++)
          put(
            s,
            a + (roll() - 0.5) * 0.5,
            y + 0.9 + roll() * 0.1,
            back + (roll() - 0.5) * 0.5,
            new SphereGeometry(0.11, 6, 4),
            pick(["#ffb0c8", "#f6c61e", "#8fd0ff", "#c98a4a", "#ffffff"]),
            bits,
          );
        solid(s, a, back, 0.42, 0.42, 2);
        if (roll() < 0.7) person(s, a, back + 0.82, Math.PI, "play");
      }
      const [x, z] = s.on(0, back + 0.9);
      const { stage } = site;
      site.eggs.push({
        ...{ id: "claw", x, z, reach: 2 },
        // Down, up, and gone; once in a while it is not
        play: () =>
          ["tick", "tick", Math.random() < 0.25 ? "win" : "bad"].forEach(
            (noise, k) =>
              window.setTimeout(
                () => stage.sound.play(noise as "tick"),
                k * 420,
              ),
          ),
      });
    } else if (kind === "tea") {
      // They wait for their number
      for (const a of [-0.9, 0.1, 1])
        if (roll() < 0.6)
          person(
            s,
            a,
            -1.2 - roll() * 0.7,
            Math.PI + (roll() - 0.5),
            roll() < 0.5 ? "scroll" : "stand",
          );
    } else if (kind === "store") {
      put(
        s,
        w * 0.36,
        y + 0.45,
        back,
        slab(1.1, 0.9, 0.6),
        { tint: "#e9f2f8", gloss: 0.6 },
        bits,
      );
      put(
        s,
        w * 0.36,
        y + 0.62,
        back + 0.31,
        slab(1, 0.3, 0.02),
        { tint: "#1450b8", glow: 0.3 },
        bits,
      );
      solid(s, w * 0.36, back, 0.55, 0.3, 1.1);
      // Eggs in tea, day and night
      const [a, high] = [w * 0.36 - 0.24, y + 0.9];
      put(s, a, high, back, new CylinderGeometry(0.2, 0.22, 0.24, 14).translate(0, 0.12, 0), { tint: "#c9ced1", gloss: 0.8 }, bits); // prettier-ignore
      put(s, a, high + 0.225, back, new CylinderGeometry(0.18, 0.18, 0.02, 14), "#3a1c0c", bits); // prettier-ignore
      for (let k = 0; k < 6; k++)
        put(s, a + Math.cos(k * 1.05) * 0.1, high + 0.235, back + Math.sin(k * 1.05) * 0.1, new SphereGeometry(0.045, 7, 5), { tint: "#8a5632", gloss: 0.5 }, bits); // prettier-ignore
      const [x, z] = s.on(a, back + 0.33);
      signs.add("茶葉蛋", x, high + 0.02, z, 0.6, 0.17, s.turn, { back: "#fff3c4", ink: "#a3201c" }, false, 0.01); // prettier-ignore
      site.eggs.push({ id: "teaegg", x, z, reach: 1.6 });
    } else if (kind === "books" || kind === "records") {
      put(s, -w * 0.32, y + 0.4, back, slab(1.2, 0.8, 0.5), "#7a5334", bits);
      for (let k = 0; k < 9; k++)
        put(
          s,
          -w * 0.32 + (k - 4) * 0.12,
          y + 0.9,
          back,
          slab(0.08, 0.2, 0.3),
          pick(["#7a2e22", "#2a3f5a", "#c9b48a", "#3f5a42", "#e9e2d2"]),
          bits,
        );
      solid(s, -w * 0.32, back, 0.6, 0.25, 1);
    } else if (!shop) {
      if (roll() < 0.6) site.park(...s.on(w * 0.12, -1.3), s.turn, 2);
    }
    // Neighbours, and somebody who sweeps before the door
    const r = roll();
    if (r < 0.16)
      for (const e of [-1, 1])
        person(
          s,
          w * 0.12 + e * 0.42,
          -0.95,
          (-e * Math.PI) / 2 + (roll() - 0.5) * 0.4,
          "chat",
        );
    else if (r < 0.24) person(s, -w * 0.1, -1.1, roll() * 6, "sweep");
    else if (r < 0.34) person(s, w * 0.2, -0.9, (roll() - 0.5) * 2, "scroll");
    // Pots by the columns, a chair for whoever minds the shop
    for (const e of [-1, 1])
      if (roll() < 0.55)
        for (let k = 0; k < 2; k++)
          plant(s, e * (w / 2 - 0.55 - k * 0.42), y, -0.35, 1 + roll() * 0.5);
    if (roll() < 0.4)
      stool(
        s,
        (roll() - 0.5) * w * 0.5,
        back,
        pick(["#1b5be0", "#c8261c", "#f0efe9"]),
      );
  };
  // A shop and the walk before it, from a0 to a1
  const ground = (
    s: Side,
    w: number,
    look: Coat,
    { shop = null as Shop | null, from = -w / 2, to = w / 2, many = 1 } = {},
  ) => {
    const half = (to - from) / 2;
    const mid = (from + to) / 2;
    const seed2 = number();
    wall(s, from, -ARCADE, to, -ARCADE, KERB, 3.55, {
      tint: look.tint,
      grain: look.grain,
      cell: shop
        ? shop.open
          ? "open"
          : "front"
        : roll() < 0.6
          ? "gate"
          : "shutter",
      room: shop?.room,
      wide: (to - from) / many,
      high: 3.39,
      seed: seed2,
    });
    flat(
      s,
      -w / 2,
      -ARCADE,
      w / 2,
      0,
      3.55,
      { tint: "#d9d5ca", grain: "plaster" },
      true,
    );
    box(
      s,
      0,
      -0.16,
      w / 2,
      0.16,
      3.2,
      GROUND,
      { ...look, cell: "blank" },
      true,
    );
    // Every owner has laid a floor of their own, a finger higher or lower
    const rise = 0.02 + roll() * 0.07;
    const stone: Coat = pick([
      { tint: "#b9a48c", grain: "slab" },
      { tint: "#8a4b3a", grain: "slab" },
      { tint: "#a9aca8", grain: "mosaic" },
      { tint: "#9c9a92", grain: "washed" },
      { tint: "#7d8078", grain: "slab" },
    ] as const);
    flat(s, -w / 2, -ARCADE, w / 2, 0.02, KERB + rise, stone);
    wall(s, -w / 2, 0.02, w / 2, 0.02, KERB, KERB + rise, stone);
    solid(s, 0, -ARCADE / 2, w / 2, ARCADE / 2, KERB + rise);
    // Light from the shop, and a tube under the ceiling
    const cool = roll() < 0.6;
    for (const a of w > 8 ? [-w / 4, w / 4] : [0]) {
      put(
        s,
        a,
        3.5,
        -ARCADE / 2,
        slab(1.2, 0.05, 0.12),
        { tint: cool ? "#f2faff" : "#ffe6bc", glow: 1 },
        bits,
      );
      floor.lamp(
        ...s.on(a, -ARCADE / 2),
        5.4,
        cool ? "#d6e6ff" : "#ffd7a0",
        0.8,
      );
    }
    if (shop) {
      const glow =
        shop.room === "claws"
          ? "#ff8ad8"
          : shop.room === "tea" || shop.room === "books"
            ? "#ffd7a0"
            : "#e9f0ff";
      floor.spill(...s.on(mid, -ARCADE), half * 0.9, s.turn, 8.5, glow, 0.85);
    }
    floor.shade(
      ...s.on(0, -ARCADE / 2),
      s.turned ? ARCADE / 2 : w / 2,
      s.turned ? w / 2 : ARCADE / 2,
      0.42,
      0.7,
    );
    things(moved(s, mid), to - from, shop);
  };
  const named = (s: Side, w: number, shop: Shop, a = 0) => {
    const name = pick(shop.names);
    const [x, z] = s.on(a, 0.03);
    signs.add(
      roll() < 0.45 ? `${name}\u3000${shop.more}` : name,
      x,
      3.78,
      z,
      Math.min(w - 0.24, 7.4),
      0.98,
      s.turn,
      shop.look,
    );
    return name;
  };

  // --- One narrow house -------------------------------------------------------------------------
  type Next = { left: number; right: number; end?: boolean };
  const house = (
    s: Side,
    w: number,
    floors: number,
    { left, right, end }: Next,
  ) => {
    const kind = looks[Math.floor(roll() * looks.length)];
    const look = kind(number());
    const top = GROUND + floors * FLOOR;
    const shop = roll() < 0.78 ? pick(shops) : null;
    const seed2 = number();
    ground(s, w, look, { shop, many: w > 8.5 ? 2 : 1 });
    column(s, -w / 2, look);
    if (end) column(s, w / 2, look);
    flats(s, w, GROUND, floors, look, seed2);
    // What stands higher than the neighbour was never meant to be seen
    const bare = (): Coat =>
      roll() < 0.35
        ? { tint: pick(irony), grain: "iron" }
        : {
            ...RAW,
            tint: pick(["#a5a199", "#8f8b83", "#b5aea0"]),
            cell: roll() < 0.4 ? "small" : "blank",
            wide: 6,
            high: FLOOR,
            seed: number(),
          };
    wall(s, w / 2, 0, w / 2, -DEEP, right ? right - 1 : KERB, top, bare());
    wall(s, -w / 2, -DEEP, -w / 2, 0, left ? left - 1 : KERB, top, bare());
    wall(s, w / 2, -DEEP, -w / 2, -DEEP, KERB, top, {
      tint: RAW.tint,
      grain: "plaster",
      cell: "window",
      wide: 2.8,
      high: FLOOR,
      seed: number(),
    });
    const [a, b] = [s.on(-w / 2, -DEEP), s.on(w / 2, 0)];
    roof(
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
      top,
      look,
    );
    solid(s, 0, -(DEEP + ARCADE) / 2, w / 2, (DEEP - ARCADE) / 2, top);
    solid(s, 0, -DEEP / 2, w / 2, DEEP / 2, top, 3.3);
    if (shop) {
      const name = named(s, w, shop);
      if (roll() < 0.72)
        hanging(
          s,
          w * (roll() < 0.5 ? -0.32 : 0.32),
          GROUND + 0.5 + roll() * 1.6,
          roll() < 0.75 ? name : shop.more,
          shop.look,
        );
    }
    if (roll() < 0.3) {
      const other = pick(shops);
      hanging(
        s,
        w * 0.05,
        GROUND + 5.2 + roll() * 1.5,
        pick([
          "補習班",
          "牙醫",
          "律師事務所",
          "鋼琴教室",
          "旅社",
          "跆拳道",
          "命理",
          "建築師",
        ]),
        other.look,
        1,
      );
    }
    return top;
  };

  // --- The house on a corner: shops on both streets ------------------------------------------------
  const corner = (one: Side, two: Side, floors: number, next: number[]) => {
    const look = looks[Math.floor(roll() * looks.length)](number());
    const top = GROUND + floors * FLOOR;
    const w = DEEP;
    const half = w / 2;
    const first = roll() < 0.3 ? shops[0] : pick(shops);
    const other = pick(shops);
    ground(one, w, look, { shop: first, to: half - ARCADE, many: 2 });
    ground(two, w, look, { shop: other, from: ARCADE - half, many: 2 });
    column(one, -half, look);
    column(one, 0, look);
    column(two, 0, look);
    box(one, half - 0.36, -0.36, 0.36, 0.36, KERB, 3.3, {
      ...look,
      cell: "blank",
    });
    solid(one, half - 0.36, -0.36, 0.36, 0.36, 3.3);
    const seed2 = number();
    flats(one, w, GROUND, floors, look, seed2);
    flats(two, w, GROUND, floors, look, seed2 + 1);
    wall(one, -half, -w, -half, 0, next[0] ? next[0] - 1 : KERB, top, RAW);
    wall(two, half, 0, half, -w, next[1] ? next[1] - 1 : KERB, top, RAW);
    const [a, b] = [one.on(-half, -w), one.on(half, 0)];
    roof(
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
      top,
      look,
    );
    solid(
      one,
      -ARCADE / 2,
      -(w + ARCADE) / 2,
      (w - ARCADE) / 2,
      (w - ARCADE) / 2,
      top,
    );
    solid(one, 0, -half, half, half, top, 3.3);
    const name = named(one, w * 0.6, first, -w * 0.14);
    named(two, w * 0.6, other, w * 0.14);
    hanging(one, half - 0.5, GROUND + 0.6, name, first.look, 1.3);
    hanging(two, half - 1.4, GROUND + 1.2, pick(other.names), other.look);
    return top;
  };

  // --- The tall one in the middle of the block -------------------------------------------------------
  const tower = (
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
  ) => {
    const kind = Math.floor(roll() * 3);
    const top = KERB + 4.4 + floors * FLOOR;
    const tint = pick(["#c9b9a0", "#a9b0b0", "#b59a86", "#d3cdbe", "#8f8a86"]);
    walls.box(x, z, w, d, KERB, KERB + 4.4, {
      tint,
      grain: "slab",
      cell: "front",
      room: "work",
      wide: 6.4,
      high: 4.4,
      seed: number(),
    });
    const coat: Coat =
      kind === 0
        ? { tint, grain: "tile", cell: "wide", wide: 3.4, high: FLOOR }
        : kind === 1
          ? { tint, grain: "slab", cell: "strip", wide: 5.4, high: FLOOR }
          : {
              tint: "#8d979c",
              grain: "slab",
              cell: "glass",
              wide: 1.7,
              high: FLOOR,
            };
    walls.box(x, z, w, d, KERB + 4.4, top, { ...coat, seed: number() });
    if (kind === 0)
      // Balconies up both of its long sides
      for (const turn of [0, Math.PI]) {
        const s = side(x, z + (turn ? -d : d), turn);
        for (let f = 0; f < floors; f++)
          for (const a of [-w * 0.52, w * 0.52]) {
            const y = KERB + 4.4 + f * FLOOR;
            box(s, a, 0.6, w * 0.3, 0.6, y - 0.12, y + 0.02, RAW, true);
            box(s, a, 1.14, w * 0.3, 0.06, y, y + 1, { tint, grain: "tile" });
          }
      }
    roof(x - w, z - d, x + w, z + d, top, { tint, grain: "tile" });
    solids.add(x, z, w, d, top);
    // Its name on the roof, or a mast
    if (roll() < 0.6) {
      clay.add(new CylinderGeometry(0.06, 0.2, 9, 6), STEEL, at(x, top + 7, z));
      clay.add(
        new SphereGeometry(0.22, 8, 6),
        { tint: "#ff2a1c", glow: 1 },
        at(x, top + 11.6, z),
      );
    }
    return top;
  };

  // --- A whole block --------------------------------------------------------------------------------------
  // `only` these sides of it, if something else stands on the rest
  const block = (
    i: number,
    j: number,
    { tall = 5, tower: high = 12, only = [0, 1, 2, 3] } = {},
  ) => {
    const [x, z] = [blockAt(i), blockAt(j)];
    const sides = [0, 1, 2, 3].map((k) => {
      const turn = (k * Math.PI) / 2;
      return side(
        x + Math.round(Math.sin(turn)) * LINE,
        z + Math.round(Math.cos(turn)) * LINE,
        turn,
      );
    });
    const floors = () => 2 + Math.floor(roll() * (tall - 1));
    // Corners first: they are as high as they like
    const ends = sides.map(() => 3 + Math.floor(roll() * tall));
    const alley = Math.floor(roll() * 4);
    const rows = sides.map((s, k) => {
      const widths: number[] = [];
      if (!only.includes(k)) return { s, cut: -1, houses: [] };
      let left = (LINE - DEEP) * 2 - (k === alley ? 3.4 : 0);
      while (left > 11) {
        const w = Math.min(4.8 + roll() * 2.7, left - 4.8);
        widths.push(w);
        left -= w;
      }
      if (left > 8.4) widths.push(left / 2, left / 2);
      else widths.push(left);
      const cut = k === alley ? Math.floor(widths.length / 2) : -1;
      return { s, cut, houses: widths.map((w) => ({ w, floors: floors() })) };
    });
    rows.forEach(({ s, cut, houses }, k) => {
      let a = DEEP - LINE;
      houses.forEach(({ w, floors: f }, n) => {
        if (n === cut) {
          // An alley between two houses
          floor.shade(
            ...s.on(a + 1.7, -DEEP / 2),
            s.turned ? DEEP / 2 : 1.7,
            s.turned ? 1.7 : DEEP / 2,
            0.5,
            0.8,
          );
          floor.lamp(...s.on(a + 1.7, -DEEP), 9, "#ffd9a0", 0.9);
          a += 3.4;
        }
        const height = (g: number) => GROUND + g * FLOOR;
        const before =
          n === cut
            ? 0
            : n
              ? height(houses[n - 1].floors)
              : height(ends[(k + 3) % 4]);
        const after =
          n + 1 === cut
            ? 0
            : n + 1 < houses.length
              ? height(houses[n + 1].floors)
              : height(ends[k]);
        house(moved(s, a + w / 2), w, f, {
          left: before,
          right: after,
          end: n + 1 === cut,
        });
        a += w;
      });
    });
    sides.forEach((s, k) => {
      const two = sides[(k + 1) % 4];
      if (!only.includes(k) && !only.includes((k + 1) % 4)) return;
      const height = (row: { houses: { floors: number }[] }, last: boolean) => {
        const { length } = row.houses;
        if (!length) return 0;
        return GROUND + row.houses[last ? length - 1 : 0].floors * FLOOR;
      };
      corner(moved(s, LINE - DEEP / 2), moved(two, DEEP / 2 - LINE), ends[k], [
        height(rows[k], true),
        height(rows[(k + 1) % 4], false),
      ]);
    });
    if (high)
      tower(
        x,
        z,
        8 + roll() * 2.5,
        8 + roll() * 2.5,
        high + Math.floor(roll() * 5),
      );
  };

  return {
    block,
    house,
    corner,
    tower,
    ground,
    flats,
    roof,
    column,
    hanging,
    plant,
    stool,
    cooler,
    tank,
    put,
    wall,
    flat,
    box,
    solid,
    moved,
    roll,
    pick,
  };
}
