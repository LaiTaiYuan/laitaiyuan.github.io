import { CylinderGeometry, SphereGeometry } from "three";
import { plate, polygon, TAU } from "../worldKit";
import { having } from "./crowd";
import { builder, LINE, side } from "./homes";
import type { Side } from "./homes";
import {
  bow,
  garland,
  lantern,
  orb,
  rod,
  slab,
  spot,
  STONE,
  turned,
  WOOD,
} from "./kit";
import type { Place, Spot } from "./kit";
import type { Coat, Room } from "./facades";
import { blockAt, KERB } from "./plan";
import type { Painter } from "./signs";

// The old street of LAI CITY: a lane between two rows of brick houses from a
// hundred years ago, with arches over the covered walk, plaster flowers around
// the windows and a gable that says whose house it is. Behind them, back to
// back, stand the new ones.

const HALF = 3.7; // of the lane
const DEEP = 13; // of a house
const FONT = '"DFKai-SB", "BiauKai", "Noto Serif TC", "Noto Sans TC", serif';

const trades: [name: string, room: Room, cloth: string, hue: string][] = [
  ["獅記餅舖", "tea", "餅", "#a3201c"],
  ["南北貨", "hardware", "米", "#1f5a46"],
  ["福安中藥房", "pharmacy", "藥", "#6a4328"],
  ["山腳茶行", "tea", "茶", "#2f5a34"],
  ["錦獅布莊", "salon", "布", "#1d3f7a"],
  ["阿嬤的柑仔店", "hardware", "糖", "#c8502c"],
  ["老獅打鐵店", "garage", "鐵", "#2b2e31"],
  ["手工麵線", "noodles", "麵", "#b3862c"],
  ["木屐老店", "books", "屐", "#7a3a1c"],
  ["豆花攤", "noodles", "豆", "#e8d9a0"],
  ["獅吼唱片行", "records", "樂", "#3a1050"],
  ["百年香舖", "altar", "香", "#a3201c"],
];

// A mark of plaster: the face of a lion between two waves
const face: Painter = (c, w, h) => {
  c.fillStyle = "#cbbd9c";
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(w / 2, h / 2);
  const u = h / 100;
  c.fillStyle = "#a08a60";
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    c.beginPath();
    c.arc(Math.cos(a) * 30 * u, Math.sin(a) * 30 * u, 13 * u, 0, TAU);
    c.fill();
  }
  c.fillStyle = "#e2d6b8";
  c.beginPath();
  c.arc(0, 0, 28 * u, 0, TAU);
  c.fill();
  c.fillStyle = "#4a3a24";
  for (const e of [-1, 1]) {
    c.beginPath();
    c.arc(e * 11 * u, -5 * u, 4.5 * u, 0, TAU);
    c.fill();
    c.strokeStyle = "#8f7a52";
    c.lineWidth = 5 * u;
    c.beginPath();
    c.arc(e * 74 * u, 6 * u, 20 * u, 0, TAU * 0.8);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(-6 * u, 6 * u);
  c.lineTo(6 * u, 6 * u);
  c.lineTo(0, 13 * u);
  c.fill();
  c.restore();
};

// An arch over the covered walk: the wall above it, front and back, and what
// one sees from below
function arch(
  site: Place,
  s: Side,
  a0: number,
  a1: number,
  spring: number,
  top: number,
  thick: number,
  coat: Coat,
) {
  const STEPS = 8;
  const mid = (a0 + a1) / 2;
  const half = (a1 - a0) / 2;
  const rise = Math.min(half * 0.72, top - spring - 0.3);
  const y = (t: number) => spring + rise * Math.sqrt(Math.max(0, 1 - t * t));
  const flat = (o: number, way: number) => {
    for (let k = 0; k < STEPS; k++) {
      const [t0, t1] = [k, k + 1].map((v) => ((v / STEPS) * 2 - 1) * way);
      const [p, q] = [s.on(mid + t0 * half, o), s.on(mid + t1 * half, o)];
      const one = s.on(0, way);
      const zero = s.on(0, 0);
      site.walls.quad(
        [
          [p[0], y(t0), p[1]],
          [q[0], y(t1), q[1]],
          [q[0], top, q[1]],
          [p[0], top, p[1]],
        ],
        [one[0] - zero[0], 0, one[1] - zero[1]],
        [
          [t0 * half * way, y(t0)],
          [t1 * half * way, y(t1)],
          [t1 * half * way, top],
          [t0 * half * way, top],
        ],
        coat,
      );
    }
  };
  flat(0, 1);
  flat(-thick, -1);
  for (let k = 0; k < STEPS; k++) {
    const [t0, t1] = [k, k + 1].map((v) => (v / STEPS) * 2 - 1);
    const [p, q] = [mid + t0 * half, mid + t1 * half];
    const corners = [
      [p, y(t0), -thick],
      [q, y(t1), -thick],
      [q, y(t1), 0],
      [p, y(t0), 0],
    ].map(([a, h, o]) => {
      const [x, z] = s.on(a, o);
      return [x, h, z];
    });
    const lean = (t0 + t1) / 2;
    const [n, zero] = [s.on(-lean, 0), s.on(0, 0)];
    site.walls.quad(
      corners.reverse(),
      [n[0] - zero[0], -0.8, n[1] - zero[1]],
      [
        [p, 0],
        [q, 0],
        [q, thick],
        [p, thick],
      ],
      coat,
    );
  }
}

// Along the lane: `s` looks across it
function house(
  site: Place,
  p: ReturnType<typeof builder>,
  s: Side,
  a: number,
  w: number,
  index: number,
  ends: [boolean, boolean],
) {
  const { roll, pick } = p;
  const [name, room, cloth, hue] = trades[index % trades.length];
  const brick: Coat = {
    tint: pick(["#9c5b46", "#8e5342", "#a4634c", "#865444"]),
    grain: "brick",
  };
  const plaster: Coat = { tint: pick(["#d2c5a6", "#c4b796", "#dcd2b8"]) };
  const h = w / 2;
  const UP = 4.15;
  const TOP = UP + 3.5 + roll() * 0.5;
  // Two pillars and the arch between them
  for (const e of [-1, 1])
    p.box(s, a + e * (h - 0.24), -0.3, 0.24, 0.3, KERB, 2.75, brick);
  for (const e of [-1, 1])
    p.box(s, a + e * (h - 0.24), -0.3, 0.28, 0.34, 2.72, 2.9, plaster);
  arch(site, s, a - h + 0.48, a + h - 0.48, 2.9, UP, 0.6, brick);
  for (const e of [-1, 1]) {
    const [x0, x1] = [a + e * h, a + e * (h - 0.48)].sort((m, n) => m - n);
    const [p0, p1] = e < 0 ? [0, -0.6] : [-0.6, 0];
    p.wall(s, x0, 0, x1, 0, 2.9, UP, brick);
    p.wall(s, x1, -0.6, x0, -0.6, 2.9, UP, brick);
    p.wall(s, e < 0 ? x1 : x0, p0, e < 0 ? x1 : x0, p1, 2.9, 3, brick);
  }
  p.solid(s, a - h + 0.1, -0.3, 0.34, 0.3, 4);
  // The shop behind it: planks, and doors that fold away
  p.flat(s, a - h, -2.8, a + h, -0.6, UP - 0.12, { tint: "#7a5a3c", grain: "planks" }, true); // prettier-ignore
  p.wall(s, a - h, -2.8, a + h, -2.8, KERB, UP - 0.1, {
    tint: "#5a3420",
    grain: "planks",
    cell: "open",
    room,
    wide: w,
    high: UP - 0.3,
    seed: index * 13 + 7,
  });
  p.solid(s, a, -DEEP / 2 - 1.4, h, DEEP / 2 - 1.4, TOP);
  p.solid(s, a, -1.4, h, 1.4, TOP, 3.2);
  // Upstairs: windows with round heads, a band of plaster below and above
  p.wall(s, a - h, 0, a + h, 0, UP, TOP, {
    ...brick,
    cell: "arch",
    wide: w / 3,
    high: TOP - UP,
    seed: index * 7 + 3,
  });
  for (const [y, o, tall] of [
    [UP - 0.06, 0.16, 0.24],
    [TOP - 0.1, 0.2, 0.3],
  ])
    p.box(s, a, o / 2 - 0.02, h, o / 2 + 0.02, y, y + tall, plaster, true);
  for (const e of [-1, 1])
    p.box(s, a + e * (h - 0.16), 0.05, 0.15, 0.08, UP + 0.18, TOP - 0.1, plaster); // prettier-ignore
  p.flat(s, a - h, -DEEP, a + h, 0, TOP, { tint: "#8f8a80" });
  p.wall(s, a + h, -DEEP, a - h, -DEEP, 2, TOP, { tint: "#8a7a6c" });
  // A railing of green glazed vases, and the gable
  p.box(s, a, -0.05, h, 0.12, TOP + 0.72, TOP + 0.9, plaster, true);
  const many = Math.floor(w / 0.34);
  for (let k = 0; k < many; k++) {
    const x = a - h + ((k + 0.5) / many) * w;
    if (Math.abs(x - a) < 1.15) continue;
    p.put(
      s,
      x,
      TOP + 0.2,
      -0.05,
      turned([[0.05, 0], [0.1, 0.2], [0.05, 0.4], [0.07, 0.54]], 5), // prettier-ignore
      { tint: "#2f7a5c", gloss: 0.85 },
      site.bits,
    );
  }
  const kind = index % 3;
  const shape: [number, number][] =
    kind === 0
      ? [
          [-1.5, 0],
          [1.5, 0],
          [1.42, 0.7],
          [1.0, 0.86],
          [0.86, 1.4],
          [0.45, 1.86],
          [0, 2.0],
          [-0.45, 1.86],
          [-0.86, 1.4],
          [-1.0, 0.86],
          [-1.42, 0.7],
        ]
      : kind === 1
        ? [
            [-1.4, 0],
            [1.4, 0],
            [1.4, 1.1],
            [1.1, 1.22],
            [0, 1.92],
            [-1.1, 1.22],
            [-1.4, 1.1],
          ]
        : [
            [-1.6, 0],
            [1.6, 0],
            [1.55, 0.55],
            [1.15, 0.75],
            [1.05, 1.25],
            [0.7, 1.32],
            [0.55, 1.75],
            [0, 1.95],
            [-0.55, 1.75],
            [-0.7, 1.32],
            [-1.05, 1.25],
            [-1.15, 0.75],
            [-1.55, 0.55],
          ];
  p.put(s, a, TOP + 0.18, 0.02, plate(polygon(shape), 0.26, 0.05), {
    tint: plaster.tint,
    gloss: 0.08,
  });
  const [sx, sz] = s.on(a, 0.3);
  site.signs.add(
    `face${index % 2}`,
    sx,
    TOP + 1.2,
    sz,
    1.25,
    0.62,
    s.turn,
    { back: "#cbbd9c", ink: "#4a3a24" },
    false,
    0.05,
    face,
  );
  for (const e of [-1, 1])
    p.put(
      s,
      a + e * (h - 0.2),
      TOP + 0.9,
      -0.05,
      turned([[0.12, 0], [0.06, 0.1], [0.17, 0.32], [0.05, 0.5], [0.08, 0.6]], 7), // prettier-ignore
      { tint: plaster.tint, gloss: 0.1 },
      site.bits,
    );
  // Its name in gold on black, and a cloth on a pole
  const [nx, nz] = s.on(a, 0.14);
  site.signs.add(name, nx, UP + 0.02, nz, 2.7, 0.62, s.turn, {
    back: "#14100c",
    ink: "#e8bf5c",
    edge: "#a3201c",
    font: FONT,
  });
  const [bx, bz] = s.on(a + h - 0.5, 0.72);
  site.signs.add(
    cloth,
    bx,
    3.55,
    bz,
    0.72,
    1.2,
    s.turn + Math.PI / 2,
    { back: hue, ink: hue === "#e8d9a0" ? "#6a3a1c" : "#fff3d8", font: FONT },
    true,
    0.02,
  );
  const [px, pz] = [a + h - 0.5, 0.6];
  p.put(s, px, 4.2, pz, rod(0.025, 1.3, 4).translate(0, -0.65, 0).rotateX(Math.PI / 2), "#3a2a1c", site.bits); // prettier-ignore
  // What the shop puts out: baskets, jars, sacks
  for (let k = 0; k < 4; k++) {
    if (roll() < 0.25) continue;
    const x = a + (k - 1.5) * (w * 0.21);
    if (Math.abs(x - a) < 0.5) continue;
    const r = roll();
    if (r < 0.4) {
      p.put(s, x, KERB, -2.35, rod(0.3, 0.42, 10, 0.34), { tint: "#b08a4e", gloss: 0.1 }, site.bits); // prettier-ignore
      p.put(
        s,
        x,
        KERB + 0.42,
        -2.35,
        new SphereGeometry(0.31, 9, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.4, 1),
        pick(["#c8502c", "#e0b040", "#6d8f3a", "#7a3a1c", "#e8dcc0"]),
        site.bits,
      );
    } else if (r < 0.7)
      p.put(
        s,
        x,
        KERB,
        -2.35,
        turned([[0.2, 0], [0.32, 0.2], [0.3, 0.5], [0.16, 0.66], [0.2, 0.72], [0, 0.72]], 11), // prettier-ignore
        { tint: pick(["#5a2f1c", "#3a2a1c", "#7a4a2a"]), gloss: 0.7 },
        site.bits,
      );
    else p.stool(s, x, -2.2, "#8a5a34");
  }
  // Rows end with a wall of brick, and the arch goes round the corner
  ends.forEach((is, k) => {
    if (!is) return;
    const x = a + (k ? h : -h);
    const line = [x, -2.8, x, -DEEP] as const;
    if (k) p.wall(s, line[0], line[1], line[2], line[3], KERB, UP, brick);
    else p.wall(s, line[2], line[3], line[0], line[1], KERB, UP, brick);
    if (k) p.wall(s, x, 0, x, -DEEP, UP, TOP + 0.5, brick);
    else p.wall(s, x, -DEEP, x, 0, UP, TOP + 0.5, brick);
  });
  return TOP;
}

export function makeOldStreet(site: Place, i: number, j: number) {
  const [x, z] = [blockAt(i), blockAt(j)];
  // New houses along the two outer sides
  builder(site, 38).block(i, j, { tall: 4, tower: 0, only: [1, 3] });
  const p = spot(site, x, z, 0, 31);
  const b = builder(site, 31);
  // Slabs worn smooth, with a drain down the middle
  site.walls.flat(x - HALF, z - LINE - 3.6, x + HALF, z + LINE + 3.6, KERB + 0.012, { tint: "#8f897c", grain: "slab" }); // prettier-ignore
  site.walls.flat(x - 0.14, z - LINE - 3, x + 0.14, z + LINE + 3, KERB + 0.02, { tint: "#4a463e", grain: "slab" }); // prettier-ignore
  let index = 0;
  for (const e of [-1, 1]) {
    const s = side(x + e * HALF, z, (-e * Math.PI) / 2);
    const widths = [5.6, 5.0, 5.9, 5.2, 5.6, 5.0, 5.7, 5.3, 5.8, 5.4, 5.5];
    const all = widths.reduce((sum, w) => sum + w, 0);
    const fit = ((LINE - 0.6) * 2) / all;
    let a = -(LINE - 0.6);
    widths.forEach((given, k) => {
      const w = given * fit;
      house(site, b, s, a + w / 2, w, index, [
        k === 0,
        k === widths.length - 1,
      ]);
      const [lx, lz] = s.on(a + w / 2, 1.2);
      if (k % 2 === 0) site.floor.lamp(lx, lz, 7, "#ffb060", 0.75);
      const [wx, wz] = s.on(a + w / 2, -1.4);
      site.floor.lamp(wx, wz, 4.5, "#ffc890", 0.9);
      a += w;
      index++;
    });
  }
  // Lanterns from house to house
  for (let k = 0; k < 9; k++) {
    const o = -27 + k * 6.7;
    garland(p, [-HALF, 5.6, o], [HALF, 5.6, o + (k % 2 ? 1.6 : -1.6)], 5, {
      sag: 0.35,
      size: 0.9,
      tints: k % 3 ? ["#d8231c"] : ["#f2a81c", "#d8231c", "#f4efe0"],
    });
  }
  // The way in, at both ends
  for (const o of [LINE + 2, -LINE - 2]) {
    for (const e of [-1, 1]) {
      p.block(e * 4.3, o, 0.42, 0.42, KERB, 5.1, { tint: "#96573f", grain: "brick" }, false); // prettier-ignore
      p.block(e * 4.3, o, 0.52, 0.52, 5.1, 5.35, { tint: "#d2c5a6" }, false);
      p.solid(e * 4.3, o, 0.42, 0.42, 6);
      lantern(p, e * 4.3, 5.85, o, 1.2, "#f2a81c");
      p.put(slab(1.05, 0.36, 1.05), STONE, e * 4.3, 0.34, o);
    }
    p.put(
      bow(
        [
          [-4.2, 0, 0],
          [-2, 0.95, 0],
          [2, 0.95, 0],
          [4.2, 0, 0],
        ],
        0.07,
        12,
        5,
      ),
      "#26292d",
      0,
      5.0,
      o,
    );
    for (const way of [0, Math.PI]) {
      const [sx, sz] = p.s.on(0, o + (way ? -0.1 : 0.1));
      site.signs.add("獅城老街", sx, 5.55, sz, 4.2, 0.95, way, {
        back: "#14100c",
        ink: "#e8bf5c",
        edge: "#a3201c",
        font: FONT,
      });
    }
  }
  // Benches of wood, a well with its pump, and those who are out for a walk
  for (const [a, o] of [
    [-2.7, -14],
    [2.7, 6],
    [-2.7, 21],
  ]) {
    p.put(slab(0.42, 0.08, 1.7), WOOD, a, 0.56, o);
    for (const e of [-0.6, 0.6])
      p.put(slab(0.36, 0.38, 0.09), WOOD, a, 0.34, o + e, site.bits);
    p.solid(a, o, 0.24, 0.85, 0.6);
    p.someone(a, o + 0.3, a < 0 ? Math.PI / 2 : -Math.PI / 2, "sit");
  }
  p.put(rod(0.55, 0.6, 14), STONE, 2.6, KERB, -22);
  p.put(new CylinderGeometry(0.42, 0.42, 0.02, 14), "#10181c", 2.6, 0.76, -22); // prettier-ignore
  p.solid(2.6, -22, 0.5, 0.5, 0.8);
  p.put(rod(0.06, 0.7, 7), { tint: "#2f5a4c", gloss: 0.5 }, 2.6, 0.76, -22.4); // prettier-ignore
  p.put(orb(0.1, 8, 6), { tint: "#2f5a4c", gloss: 0.5 }, 2.6, 1.46, -22.2);
  const [n, f] = [p.s.on(0, -LINE), p.s.on(0, LINE)];
  for (let k = 0; k < 12; k++) {
    const off = ((k % 3) - 1) * 1.7;
    site.posts.push({
      x: n[0] + off,
      z: n[1],
      heading: 0,
      move: "walk",
      to: [f[0] + off * 0.8, f[1]],
      things: [
        0,
        having("phone"),
        having("cap"),
        having("bag"),
        having("shade"),
        having("pack"),
      ][k % 6],
      size: k % 5 === 4 ? 0.7 : 0.95 + p.roll() * 0.1,
    });
  }
}
