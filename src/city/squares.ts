import {
  BoxGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import type { Shape } from "three";
import { plate, polygon, starShape, TAU } from "../worldKit";
import type { Coat as Clothes } from "../worldKit";
import { having } from "./crowd";
import type { Grain } from "./grain";
import type { Species } from "./greens";
import { bow, orb, rod, slab, spot, turned } from "./kit";
import type { Place, Spot } from "./kit";
import { bubble, stall, stalls } from "./market";
import { centre, KERB } from "./plan";
import type { Landmark } from "./plan";
import type { Painter } from "./signs";

// The squares of LAI CITY, where most of the story happens: somewhere to sit in
// the shade, a cart with something warm, bicycles for everybody, and whatever a
// place like that has in Taiwan. What the story needs to stand there is in
// missions.ts; nothing here is in its way.

const STEEL = { tint: "#b4babd", gloss: 0.8 };
const DARK = "#26292d";
const OAK = { tint: "#8a5f3a", gloss: 0.2 };
const ORANGE = { tint: "#f2701c", gloss: 0.3 };
const each = (many: number, put: (k: number, t: number) => void) => {
  for (let k = 0; k < many; k++) put(k, many > 1 ? k / (many - 1) - 0.5 : 0);
};
let count = 900;
// The same place, seen from somewhere on it
const here = (p: Spot, a: number, o: number, turn = 0) =>
  spot(p.site, ...p.s.on(a, o), p.s.turn + turn, count++);

// --- Green ---------------------------------------------------------------------------
const grow = (
  p: Spot,
  kind: Species,
  a: number,
  o: number,
  size: number,
  y = KERB,
) => {
  const [x, z] = p.s.on(a, o);
  p.site.plants.push({ x, y, z, size, kind });
};
// Something green in a frame of stone, with an edge to sit on. Half sizes
function bed(
  p: Spot,
  a: number,
  o: number,
  w: number,
  d: number,
  {
    kinds = ["bush", "bush", "bloom"] as Species[],
    tint = "#b9b2a4",
    grain = "washed" as Grain,
    high = 0.46,
    size = 0.95,
  } = {},
) {
  p.block(a, o, w, d, KERB, KERB + high, { tint, grain });
  p.put(slab((w - 0.16) * 2, 0.02, (d - 0.16) * 2), "#33261a", a, KERB + high, o); // prettier-ignore
  const [across, deep] = [w, d].map((v) => Math.max(1, Math.round((v * 2 - 0.3) / 0.86))); // prettier-ignore
  for (let i = 0; i < across; i++)
    for (let j = 0; j < deep; j++)
      grow(
        p,
        kinds[(i * 2 + j * 3 + Math.round(a)) % kinds.length] ?? kinds[0],
        a + ((i + 0.5) / across - 0.5) * (w * 2 - 0.3) + (p.roll() - 0.5) * 0.2,
        o + ((j + 0.5) / deep - 0.5) * (d * 2 - 0.3) + (p.roll() - 0.5) * 0.2,
        size * (0.85 + p.roll() * 0.3),
        KERB + high - 0.06,
      );
}
// A row of it straight out of the ground
function hedge(
  p: Spot,
  a0: number,
  o0: number,
  a1: number,
  o1: number,
  kind: Species = "bush",
  size = 1,
) {
  const long = Math.hypot(a1 - a0, o1 - o0);
  const many = Math.max(2, Math.round(long / (0.72 * size)));
  each(many, (_, t) =>
    grow(p, kind, a0 + (a1 - a0) * (t + 0.5), o0 + (o1 - o0) * (t + 0.5), size),
  );
  p.solid((a0 + a1) / 2, (o0 + o1) / 2, Math.abs(a1 - a0) / 2 + 0.3, Math.abs(o1 - o0) / 2 + 0.3, 0.9); // prettier-ignore
}
// A tree in a square of iron, or with a seat all the way round
function tree(
  p: Spot,
  a: number,
  o: number,
  kind: Species = "tree",
  size = 1,
  seat = false,
) {
  grow(p, kind, a, o, size);
  p.detail(slab(1.5, 0.03, 1.5), "#2b2c2e", a, KERB + 0.01, o);
  p.detail(slab(1.16, 0.034, 1.16), "#33261a", a, KERB + 0.012, o);
  if (!seat) return p.solid(a, o, 0.24, 0.24, 4);
  p.put(turned([[0.72, 0], [0.72, 0.4], [1.08, 0.4], [1.08, 0.47], [0.66, 0.47]], 8), OAK, a, KERB, o); // prettier-ignore
  p.solid(a, o, 0.84, 0.84, KERB + 0.47);
  p.solid(a, o, 0.3, 0.3, 4);
}

// --- To sit down ---------------------------------------------------------------------
function bench(p: Spot, guests = 0) {
  for (const o of [-0.16, 0, 0.16])
    p.detail(slab(1.8, 0.045, 0.13), OAK, 0, KERB + 0.45, o);
  for (const y of [0.66, 0.84])
    p.detail(slab(1.8, 0.12, 0.04), OAK, 0, KERB + y, -0.24);
  for (const a of [-0.72, 0.72]) {
    p.detail(slab(0.06, 0.44, 0.44), DARK, a, KERB + 0.22, 0);
    p.detail(slab(0.06, 0.52, 0.05), DARK, a, KERB + 0.66, -0.27);
  }
  p.solid(0, -0.04, 0.92, 0.26, KERB + 0.48);
  each(guests, (k, t) =>
    p.someone(t * 1.1, 0.02, (p.roll() - 0.5) * 0.4, "sit", {
      things: k % 2 ? 0 : having("cup"),
    }),
  );
}
const cone = (r: number, h: number, sides: number) =>
  // From outside and from below
  turned([[r, 0], [0.03, h], [0.03, h - 0.03], [r - 0.03, -0.02]], sides); // prettier-ignore
function parasol(p: Spot, tint: string, guests: number) {
  p.put(cone(1.55, 0.52, 8), { tint, gloss: 0.1 }, 0, 2.3, 0);
  p.detail(rod(0.028, 2.66, 6), "#d9d5cb", 0, KERB, 0);
  p.detail(rod(0.26, 0.09, 12, 0.24), "#8f8c84", 0, KERB, 0);
  p.detail(rod(0.5, 0.035, 14, 0.5), "#efe9da", 0, KERB + 0.7, 0);
  p.detail(rod(0.5, 0.001, 14, 0), "#efe9da", 0, KERB + 0.735, 0);
  p.solid(0, 0, 0.42, 0.42, 1);
  each(4, (k) => {
    const way = (k / 4) * TAU + 0.6;
    const c = here(p, Math.sin(way) * 0.95, Math.cos(way) * 0.95, way);
    p.stool(c.s, 0, 0, tint);
    if (k < guests)
      c.someone(0, 0, Math.PI, k % 2 ? "eat" : "sit", {
        size: 0.94 + p.roll() * 0.1,
      });
    if (k < guests)
      p.detail(rod(0.04, 0.13, 7, 0.05), ["#c89a6a", "#f4f1ea"][k % 2], Math.sin(way) * 0.3, KERB + 0.735, Math.cos(way) * 0.3); // prettier-ignore
  });
}

// --- What belongs to everybody ---------------------------------------------------------
// Bicycles to take and to bring back anywhere
function bikes(p: Spot, many: number) {
  const wide = many * 0.72;
  p.detail(slab(wide + 0.4, 0.05, 0.3), "#3a3d40", 0, KERB + 0.02, -0.62);
  each(many, (k, t) => {
    const a = t * (wide - 0.72);
    p.detail(slab(0.16, 0.62, 0.2), "#dfe3e4", a, KERB + 0.33, -0.66);
    p.detail(slab(0.1, 0.05, 0.02), { tint: "#5ff0a0", glow: 1 }, a, KERB + 0.55, -0.55); // prettier-ignore
    if ((k * 7) % 5 === 1) return;
    const paint = { tint: "#1f9a94", gloss: 0.6 };
    const pipe = (
      from: [number, number],
      to: [number, number],
      r: number,
      coat: Clothes = paint,
    ) => {
      const [dy, dz] = [to[0] - from[0], to[1] - from[1]];
      p.detail(
        new CylinderGeometry(r, r, Math.hypot(dy, dz), 5, 1, true).rotateX(
          Math.atan2(dz, dy),
        ),
        coat,
        a,
        KERB + (from[0] + to[0]) / 2,
        (from[1] + to[1]) / 2,
      );
    };
    for (const o of [-0.28, 0.74]) {
      p.detail(new TorusGeometry(0.3, 0.026, 4, 18).rotateY(Math.PI / 2), "#1a1b1d", a, KERB + 0.32, o); // prettier-ignore
      p.detail(new CylinderGeometry(0.28, 0.28, 0.012, 12, 1).rotateZ(Math.PI / 2), { tint: "#8f979b", gloss: 0.3 }, a, KERB + 0.32, o); // prettier-ignore
      // Mudguards
      p.detail(new TorusGeometry(0.335, 0.03, 3, 9, 2.4).rotateY(Math.PI / 2).rotateX(-1.95), { tint: "#f2a81c", gloss: 0.6 }, a, KERB + 0.32, o); // prettier-ignore
    }
    pipe([0.32, 0.74], [0.42, 0.24], 0.03);
    pipe([0.42, 0.24], [0.82, -0.12], 0.04);
    pipe([0.42, 0.24], [0.88, 0.42], 0.03);
    pipe([0.32, -0.28], [0.98, -0.1], 0.026);
    p.detail(slab(0.17, 0.07, 0.27), DARK, a, KERB + 0.92, 0.46);
    p.detail(slab(0.52, 0.03, 0.05), DARK, a, KERB + 1.02, -0.08);
    p.detail(slab(0.32, 0.22, 0.24), { tint: "#6d7276", gloss: 0.3 }, a, KERB + 0.8, -0.36); // prettier-ignore
  });
  p.solid(0, 0.1, wide / 2, 0.75, 1.1);
  p.detail(rod(0.05, 2.5, 6), STEEL, wide / 2 + 0.35, KERB, -0.6);
  p.board("公共單車", wide / 2 + 0.35, 2.3, -0.5, 0.62, 1.5, { back: "#1f9a94", ink: "#ffffff", both: true, deep: 0.06 }); // prettier-ignore
}
// Low lights along a way
const glim = (p: Spot, a: number, o: number, reach = 4.6) => {
  p.detail(rod(0.075, 0.74, 8), DARK, a, KERB, o);
  p.detail(rod(0.07, 0.11, 8), { tint: "#ffdca8", glow: 1 }, a, KERB + 0.74, o);
  p.detail(rod(0.085, 0.05, 8, 0.02), DARK, a, KERB + 0.85, o);
  p.light(a, o, reach, "#ffd9a0", 1);
  p.solid(a, o, 0.09, 0.09, 0.9);
};
// The narrow banners that stand along the way to anything that is going on
const looks: [back: string, ink: string][] = [
  ["#c8202a", "#fff3c4"],
  ["#0d57b8", "#ffffff"],
  ["#f2a81c", "#5a1410"],
  ["#0f7a4a", "#fdf6d8"],
  ["#5a2a8a", "#ffe6b0"],
];
function flag(p: Spot, a: number, o: number, text: string, look = 0) {
  const [back, ink] = looks[look % looks.length];
  p.detail(rod(0.024, 3.1, 5), "#e9e6dc", a - 0.34, KERB, o);
  p.detail(rod(0.2, 0.12, 8, 0.12), "#3a3d40", a - 0.34, KERB, o);
  p.detail(slab(0.68, 0.025, 0.025), "#e9e6dc", a, 3.18, o);
  p.board(text, a + 0.02, 1.98, o, 0.62, 2.3, { back, ink, both: true, deep: 0.012 }); // prettier-ignore
}
const TARPS = ["#c9302a", "#2a62a8", "#2f7d56", "#e0a52c", "#f2efe8"];
// Four poles and a pointed roof, put up in the morning and gone in the evening
function tent(p: Spot, tint: string, name = "") {
  for (const a of [-1.45, 1.45])
    for (const o of [-1.45, 1.45])
      p.detail(rod(0.03, 2.3, 4), "#d9dcdd", a, KERB, o);
  p.put(cone(2.13, 0.95, 4).rotateY(Math.PI / 4), { tint, gloss: 0.12 }, 0, 2.42, 0); // prettier-ignore
  p.roof(0, 0, 1.5, 1.5);
  for (const [a, o, w, d] of [
    [0, 1.5, 3, 0.02],
    [0, -1.5, 3, 0.02],
    [1.5, 0, 0.02, 3],
    [-1.5, 0, 0.02, 3],
  ])
    p.detail(slab(w, 0.26, d), { tint, gloss: 0.12 }, a, 2.3, o);
  if (name)
    p.board(name, 0, 2.31, 1.53, 1.9, 0.24, { back: tint, ink: tint === "#f2efe8" ? "#23262b" : "#ffffff", deep: 0.012 }); // prettier-ignore
}
const trestle = (p: Spot, tint: string) => {
  p.block(0, 0.7, 0.95, 0.34, KERB, KERB + 0.76, { tint });
  each(
    5,
    (k, t) =>
    p.detail(slab(0.2, 0.05 + 0.1 * p.roll(), 0.26), ["#f4f1ea", "#e0a52c", "#c9302a", "#2a62a8"][Math.floor(p.roll() * 4)], t * 1.5, KERB + 0.8, 0.66 + 0.05 * (k % 2)), // prettier-ignore
  );
};
const marker = (p: Spot, a: number, o: number) => {
  p.detail(rod(0.15, 0.62, 8, 0.03), ORANGE, a, KERB + 0.04, o);
  p.detail(rod(0.112, 0.13, 8, 0.088), "#f4f1ea", a, KERB + 0.24, o);
  p.detail(slab(0.4, 0.04, 0.4), DARK, a, KERB + 0.02, o);
};
// Bulbs on a line, from one post to the next
function bulbs(p: Spot, posts: [number, number][], high = 3.7) {
  posts.forEach(([a, o], k) => {
    p.detail(rod(0.045, high, 6), DARK, a, KERB, o);
    p.solid(a, o, 0.08, 0.08, 4);
    const next = posts[k + 1];
    if (!next) return;
    const on = (t: number): [number, number, number] => [
      a + (next[0] - a) * t,
      high + KERB - 2.6 * t * (1 - t),
      o + (next[1] - o) * t,
    ];
    p.detail(bow([0, 0.25, 0.5, 0.75, 1].map(on), 0.01, 8, 3), "#1c1d20", 0, 0, 0); // prettier-ignore
    each(9, (m) => {
      const [x, y, z] = on((m + 0.5) / 9);
      p.detail(orb(0.06, 6, 5), { tint: "#ffe0a0", glow: 1 }, x, y - 0.08, z);
    });
    p.light(...([(a + next[0]) / 2, (o + next[1]) / 2] as const), 7, "#ffd9a0", 1.1); // prettier-ignore
  });
}
// What one sends to whoever opens something: flowers on three legs, and a sash
function wreath(p: Spot, a: number, o: number, look: number) {
  const s = here(p, a, o);
  const hues = [
    ["#e8402c", "#ffd84a", "#f27ab0"],
    ["#f27ab0", "#f4f1ea", "#c23a8a"],
    ["#ffd84a", "#ff8a2a", "#f4f1ea"],
  ][look % 3];
  for (const [dx, dz] of [
    [-0.36, 0.16],
    [0.36, 0.16],
    [0, -0.42],
  ])
    s.detail(bow([[dx, 0, dz], [dx * 0.5, 0.9, dz * 0.4], [0, 1.72, 0]], 0.02, 2, 4), "#8a5f3a", 0, KERB, 0); // prettier-ignore
  each(26, (k) => {
    const way = k * 2.4;
    const far = 0.46 * Math.sqrt((k + 0.5) / 26);
    s.detail(
      orb(0.105, 6, 5).scale(1, 1, 0.8),
      { tint: k % 5 === 4 ? "#3f7a3a" : hues[k % 3], gloss: 0.15 },
      Math.sin(way) * far,
      1.55 + Math.cos(way) * far,
      0.12 + 0.16 * (1 - far * 2),
    );
  });
  s.board("恭賀開幕", 0, 0.92, 0.2, 0.26, 0.86, { back: "#c8202a", ink: "#ffe6a0", deep: 0.01 }); // prettier-ignore
  p.solid(a, o, 0.34, 0.3, 1.6);
}
const queue = (p: Spot, way: [number, number][]) =>
  way.forEach(([a, o], k) => {
    p.detail(rod(0.03, 0.95, 6), { tint: "#d8b45a", gloss: 0.9 }, a, KERB, o);
    p.detail(orb(0.05, 7, 5), { tint: "#d8b45a", gloss: 0.9 }, a, KERB + 0.98, o); // prettier-ignore
    p.detail(rod(0.17, 0.03, 10), { tint: "#d8b45a", gloss: 0.9 }, a, KERB, o);
    const next = way[k + 1];
    if (!next) return;
    p.detail(
      bow(
        [0, 0.5, 1].map((t) => [
          a + (next[0] - a) * t,
          KERB + 0.88 - 1.0 * t * (1 - t),
          o + (next[1] - o) * t,
        ]),
        0.028,
        6,
        5,
      ),
      "#a3201c",
      0,
      0,
      0,
    );
  });
const eat = (p: Spot, name: string, guests: number) => {
  const what = stalls.find((one) => one.name === name) ?? stalls[0];
  stall(p, what, guests);
  if (name === "珍珠奶茶") bubble(p, 0, 1.4);
};

// --- Letters as high as a house door ------------------------------------------------------
const bar = (x: number, y: number, w: number, h: number) =>
  [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ] as [number, number][];
const T = 0.24; // how thick their strokes are, for a height of 1
const LETTERS: Record<string, [wide: number, shapes: () => Shape[]]> = {
  L: [0.62, () => [polygon([[0, 0], [0.62, 0], [0.62, T], [T, T], [T, 1], [0, 1]])]], // prettier-ignore
  A: [
    0.86,
    () => {
      const a = polygon([[0, 0], [0.25, 0], [0.32, 0.2], [0.54, 0.2], [0.61, 0], [0.86, 0], [0.55, 1], [0.31, 1]]); // prettier-ignore
      a.holes.push(
        polygon([
          [0.38, 0.4],
          [0.48, 0.4],
          [0.43, 0.68],
        ]),
      );
      return [a];
    },
  ],
  I: [T, () => [polygon(bar(0, 0, T, 1))]],
  C: [
    0.8,
    () => {
      const [r, m, points] = [0.5, 0.31, [] as [number, number][]];
      for (let k = 0; k <= 18; k++) {
        const w = 0.72 + (k / 18) * (TAU - 1.44);
        points.push([0.5 + Math.cos(w) * r, 0.5 + Math.sin(w) * r]);
      }
      for (let k = 18; k >= 0; k--) {
        const w = 0.72 + (k / 18) * (TAU - 1.44);
        points.push([
          0.5 + Math.cos(w) * (r - T),
          0.5 + Math.sin(w) * (m - 0.05),
        ]);
      }
      return [polygon(points)];
    },
  ],
  T: [0.74, () => [polygon([[0.25, 0], [0.49, 0], [0.49, 0.76], [0.74, 0.76], [0.74, 1], [0, 1], [0, 0.76], [0.25, 0.76]])]], // prettier-ignore
  Y: [0.84, () => [polygon([[0.3, 0], [0.54, 0], [0.54, 0.4], [0.84, 1], [0.57, 1], [0.42, 0.65], [0.27, 1], [0, 1], [0.3, 0.4]])]], // prettier-ignore
};
function letters(p: Spot, words: [text: string, tints: string[]][], h: number) {
  const gap = 0.16;
  const space = 0.42;
  const all = words.flatMap(([text, tints], n) => [
    ...(n ? [{ letter: " ", tint: "" }] : []),
    ...[...text].map((letter, k) => ({ letter, tint: tints[k % tints.length] })), // prettier-ignore
  ]);
  const wide = (letter: string) => (letter === " " ? space : LETTERS[letter][0] + gap); // prettier-ignore
  const long = all.reduce((sum, { letter }) => sum + wide(letter), -gap) * h;
  let a = -long / 2;
  for (const { letter, tint } of all) {
    if (letter !== " ") {
      const w = LETTERS[letter][0] * h;
      for (const shape of LETTERS[letter][1]())
        p.put(
          plate(shape, 0.24, 0.018, 4).scale(h, h, h),
          { tint, gloss: 0.55, glow: 0.1 },
          a,
          KERB + 0.42,
          0,
        );
      p.solid(a + w / 2, 0, w / 2, 0.3, h);
    }
    a += wide(letter) * h;
  }
  return long;
}

// --- The studio by the beach -----------------------------------------------------------------
function studio(p: Spot) {
  // The first thing anybody sees of this town
  const name = here(p, 11.5, 22.5, -Math.PI / 2);
  const long = letters(
    name,
    [
      ["LAI", ["#1b5be0", "#2e8bff", "#7db8ff"]],
      ["CITY", ["#f6f1e4"]],
    ],
    2.15,
  );
  bed(name, 0, 0, long / 2 + 0.6, 0.95, { high: 0.42, size: 0.62, kinds: ["bush", "bloom", "bush"] }); // prettier-ignore
  name.put(plate(starShape(), 0.4, 0.04).scale(0.42, 0.42, 0.42), { tint: "#ffb020", gloss: 0.8, glow: 0.8 }, -long / 2 + 5, KERB + 1.5, 0.1); // prettier-ignore
  name.put(rod(0.05, 0.8, 6), DARK, -long / 2 + 5, KERB + 0.4, 0.1);
  for (const a of [-5, -1.7, 1.7, 5]) name.light(a, 1.6, 4.4, "#ffe6c0", 1.1);
  // The deck before his door: friends, a guitar, bulbs on a line
  const [deckA, deckO] = [-14, 12];
  parasol(here(p, deckA - 3, deckO - 2), "#f2efe8", 3);
  parasol(here(p, deckA + 3, deckO + 1.6), "#e0a52c", 2);
  bulbs(p, [[deckA - 6.2, deckO + 4.7], [deckA, deckO + 4.7], [deckA + 6.2, deckO + 4.7]]); // prettier-ignore
  bed(p, deckA - 3.4, deckO + 5.3, 2.4, 0.4, { size: 0.7, kinds: ["bloom"], tint: "#8a5f3a", grain: "planks" }); // prettier-ignore
  p.detail(turned([[0.02, 0], [0.24, 0.06], [0.26, 0.24], [0.17, 0.4], [0.2, 0.58], [0.12, 0.72], [0.02, 0.76]], 14).scale(1, 1, 0.3).rotateX(-0.2), { tint: "#c8782c", gloss: 0.7 }, deckA + 5.4, KERB + 0.34, deckO - 3.4); // prettier-ignore
  p.detail(slab(0.06, 0.62, 0.04).rotateX(-0.2), "#3a2416", deckA + 5.4, KERB + 1.32, deckO - 3.6); // prettier-ignore
  // Boards for whoever would rather be out there
  each(5, (k, t) =>
    p.put(
      new SphereGeometry(0.5, 12, 14).scale(0.52, 2.3, 0.1).rotateX(-0.16),
      { tint: ["#f4f1ea", "#f2701c", "#2cc4d0", "#ffd84a", "#e8829a"][k], gloss: 0.7 }, // prettier-ignore
      -26.5,
      KERB + 1.16,
      -6 + t * 4.4,
    ),
  );
  p.detail(slab(0.08, 0.08, 5.2), OAK, -26.4, KERB + 1.05, -6.35);
  p.solid(-26.5, -6, 0.4, 2.8, 2);
  tree(p, 25, 9, "flame", 1.05, true);
  tree(p, 26, 28.5, "palm", 1);
  tree(p, 20.5, 12.5, "palm", 0.9);
  tree(p, -27, 9, "palm", 1.05);
  tree(p, -28, 22, "palm", 0.95);
  bed(p, 26.5, 18.5, 1.3, 4.4);
  bench(here(p, 24.2, 18.5, -Math.PI / 2), 1);
  eat(here(p, 28.2, -14, Math.PI / 2), "剉冰", 2);
  bikes(here(p, 19, 31.8, Math.PI), 7);
  for (const o of [9, 13, 17, 21]) glim(p, -5.5, o);
}

// --- Fu Jen -------------------------------------------------------------------------------
const posters: Painter = (c, w, h) => {
  c.fillStyle = "#2f5a46";
  c.fillRect(0, 0, w, h);
  const hues = ["#f2a81c", "#c8202a", "#f4f1ea", "#2a62a8", "#f27ab0", "#7ac08a"]; // prettier-ignore
  for (let k = 0; k < 15; k++) {
    const [x, y] = [(0.02 + (k % 5) * 0.195) * w, (0.04 + Math.floor(k / 5) * 0.32) * h]; // prettier-ignore
    c.fillStyle = hues[(k * 5 + 1) % 6];
    c.fillRect(x, y, w * 0.17, h * 0.28);
    c.fillStyle = hues[(k * 5 + 3) % 6];
    c.beginPath();
    c.arc(x + w * 0.085, y + h * 0.1, h * 0.06, 0, TAU);
    c.fill();
    c.fillStyle = "#23262b";
    for (let n = 0; n < 3; n++)
      c.fillRect(x + w * 0.02, y + h * (0.19 + n * 0.026), w * (0.12 - n * 0.02), h * 0.012); // prettier-ignore
  }
};
function campus(p: Spot) {
  for (const e of [-1, 1]) {
    hedge(p, e * 13.4, 24, e * 13.4, 8.6);
    hedge(p, e * 13.4, 4.6, e * 13.4, -1.6);
    bench(here(p, e * 11.9, 15.4, (-e * Math.PI) / 2), e > 0 ? 2 : 1);
    bench(here(p, e * 11.9, 1.4, (-e * Math.PI) / 2), e > 0 ? 1 : 2);
    for (const o of [22, 13, 4]) glim(p, e * 11.6, o);
    bed(p, e * 12.4, 29.6, 2.6, 0.7, { tint: "#9c4a36", grain: "tile", kinds: ["bloom", "bush"] }); // prettier-ignore
  }
  // The clubs are looking for new members
  (
    [
      ["吉他社", 0],
      ["熱舞社", 1],
      ["電影社", 3],
    ] as const
  ).forEach(([name, look], k) => {
    const s = here(p, -21, 10.5 + k * 4.4, Math.PI / 2);
    tent(s, TARPS[look], name);
    trestle(s, "#f2efe8");
    s.someone(-0.5, -0.3, 0, k === 1 ? "dance" : "greet");
    s.someone(0.6, -0.2, 0, "stand");
    s.someone(0.2, 2.1, Math.PI, "chat");
    flag(s, -1.9, 1.9, "招募新血", look + 1);
  });
  const wall = here(p, 19.5, 12, -Math.PI / 2);
  wall.board("posters", 0, 1.62, 0, 4.2, 1.5, { back: "#2f5a46", paint: posters, both: true, deep: 0.1 }); // prettier-ignore
  for (const a of [-2, 2]) wall.put(rod(0.05, 2.4, 6), STEEL, a, KERB, 0);
  wall.put(slab(4.6, 0.08, 0.7), "#9c4a36", 0, 2.56, 0);
  wall.solid(0, 0, 2.2, 0.12, 2.5);
  wall.someone(-0.7, 1.1, Math.PI, "stand", { things: having("pack") });
  wall.someone(0.5, 1.3, Math.PI, "scroll", { things: having("pack") });
  bikes(here(p, 22.5, 30.8, Math.PI), 9);
  // Under the trees there is always somebody with a book and no wish to read it
  for (const [a, o, way] of [
    [-24, 4.5, 0.4],
    [-25.4, 5.4, 1.4],
    [23.5, 5, -0.6],
    [22, 18.4, 2],
  ])
    p.someone(a, o, way, "sit", { things: having("pack") });
}

// --- Where the full stack goes up ----------------------------------------------------------------
// A lion in a helmet who is sorry for the noise
const sorry: Painter = (c, w, h) => {
  c.fillStyle = "#f6f1e2";
  c.fillRect(0, 0, w, h);
  for (let k = -2; k < 26; k++) {
    c.fillStyle = k % 2 ? "#23262b" : "#f2b51c";
    for (const y of [0, h * 0.93]) {
      c.beginPath();
      c.moveTo((k / 20) * w, y);
      c.lineTo(((k + 1) / 20) * w, y);
      c.lineTo(((k + 1.6) / 20) * w, y + h * 0.07);
      c.lineTo(((k + 0.6) / 20) * w, y + h * 0.07);
      c.fill();
    }
  }
  const u = h / 100;
  c.save();
  c.translate(h * 0.52, h * 0.5);
  // Bowing: his back is level, his head hangs before him
  c.fillStyle = "#2a62a8";
  c.fillRect(-20 * u, 4 * u, 11 * u, 36 * u);
  c.fillRect(-6 * u, 4 * u, 11 * u, 36 * u);
  c.beginPath();
  c.ellipse(0, 0, 25 * u, 13 * u, 0.12, 0, TAU);
  c.fill();
  c.fillStyle = "#c8741c";
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    c.beginPath();
    c.arc(30 * u + Math.cos(a) * 13 * u, 6 * u + Math.sin(a) * 13 * u, 6.4 * u, 0, TAU); // prettier-ignore
    c.fill();
  }
  c.fillStyle = "#f2b45c";
  c.beginPath();
  c.arc(30 * u, 6 * u, 12 * u, 0, TAU);
  c.fill();
  c.fillStyle = "#2a1810";
  c.lineWidth = 1.6 * u;
  c.strokeStyle = "#2a1810";
  for (const e of [-1, 1]) {
    c.beginPath();
    c.arc((30 + e * 5) * u, 7 * u, 2.6 * u, Math.PI, TAU);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(30 * u, 12 * u, 2.6 * u, 1.8 * u, 0, 0, TAU);
  c.fill();
  c.fillStyle = "#ffcf1c";
  c.beginPath();
  c.arc(30 * u, -3 * u, 14 * u, Math.PI * 1.02, Math.PI * 1.98);
  c.fill();
  c.fillRect(14 * u, -4.4 * u, 32 * u, 3 * u);
  c.restore();
  c.fillStyle = "#b0121c";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const font = (size: number) => `900 ${size}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`; // prettier-ignore
  c.font = font(24 * u);
  c.fillText("施工中", w * 0.68, h * 0.3);
  c.fillStyle = "#23262b";
  c.font = font(13 * u);
  c.fillText("造成不便", w * 0.68, h * 0.57);
  c.fillText("敬請見諒", w * 0.68, h * 0.75);
};
// Sheets of iron around whatever is not finished, green ones with leaves on them
function hoarding(p: Spot, many: number, sign = -1) {
  each(many, (k, t) => {
    const a = t * (many - 1) * 2;
    const green = k % 4 === 2;
    p.block(a, 0, 1, 0.05, KERB + 0.12, KERB + 2.3, { tint: green ? "#4c7a3a" : "#e4e6e2", grain: green ? "grass" : "iron" }); // prettier-ignore
    p.detail(rod(0.04, 2.5, 5), STEEL, a - 1, KERB, -0.08);
    p.detail(slab(0.5, 0.28, 0.34), "#9a978f", a, KERB + 0.14, -0.2);
    if (k === sign)
      p.board("sorry", a + 1, 1.42, 0.08, 3.2, 1.6, { back: "#f6f1e2", paint: sorry, deep: 0.02 }); // prettier-ignore
  });
  p.detail(slab(many * 2, 0.08, 0.1), "#f2b51c", 0, KERB + 2.34, 0);
}
function stack(p: Spot) {
  hoarding(here(p, -19, 3.4), 11, 4);
  hoarding(here(p, 28, 3.4), 4, 1);
  p.board("安全第一", 8, 20.3, -2.2, 9, 1.9, { back: "#0f7a4a", ink: "#ffffff", edge: "#ffffff" }); // prettier-ignore
  for (const [
    a,
    o,
  ] of [[-2.6, 8.4], [18.6, 8.4], [-2.6, 18.4], [18.6, 18.4], [-2.6, 13.4], [18.6, 13.4]]) // prettier-ignore
    marker(p, a, o);
  // Bricks on their pallets, iron in bundles, a heap of sand
  for (const [a, o] of [
    [24.4, 9],
    [26.8, 9.4],
    [25.2, 12],
  ]) {
    p.block(a, o, 0.62, 0.5, KERB + 0.14, KERB + 1.02, { tint: "#a5553c", grain: "tile" }); // prettier-ignore
    p.detail(slab(1.3, 0.12, 1.1), "#a8855a", a, KERB + 0.07, o);
  }
  each(14, (k) =>
    p.detail(
      rod(0.022, 5.4, 4).rotateX(Math.PI / 2),
      { tint: "#7a4a34", gloss: 0.3 },
      26 + (k % 7) * 0.06 - 0.2,
      KERB + 0.12 + Math.floor(k / 7) * 0.06,
      14.4,
    ),
  );
  p.put(turned([[2.3, 0], [1.5, 0.52], [0.7, 1.02], [0.02, 1.22]], 14).scale(1, 1, 0.8), { tint: "#b89a6a", gloss: 0.02 }, -20.5, KERB, 9.5); // prettier-ignore
  p.solid(-20.5, 9.5, 1.6, 1.2, 1.2);
  // A mixer that has turned since the morning
  p.put(turned([[0.1, 0], [0.56, 0.3], [0.62, 0.66], [0.34, 1.12], [0.3, 1.12]], 12).rotateX(0.85), { tint: "#f2801c", gloss: 0.4 }, -16.6, KERB + 0.72, 8.7); // prettier-ignore
  for (const a of [-17.2, -16]) {
    p.detail(slab(0.07, 0.95, 0.07), DARK, a, KERB + 0.5, 9);
    p.detail(new TorusGeometry(0.24, 0.06, 5, 12).rotateY(Math.PI / 2), DARK, a, KERB + 0.28, 9.5); // prettier-ignore
  }
  p.solid(-16.6, 9.1, 0.8, 0.8, 1.6);
  // What every building site has, in blue
  for (const [k, a] of [27.4, 29.2].entries()) {
    p.block(a, 6, 0.6, 0.6, KERB, 2.45, { tint: "#2a7ab8", grain: "iron" });
    p.put(slab(1.3, 0.14, 1.3), "#f2efe8", a, 2.5, 6);
    p.detail(slab(0.8, 1.86, 0.03), "#3a8ac8", a, 1.2, 6.62);
    p.detail(slab(0.1, 0.05, 0.05), k ? "#c8202a" : "#2fae6a", a + 0.28, 1.2, 6.65); // prettier-ignore
  }
  digger(here(p, -25.5, 16.5, 0.6));
  for (const [a, o, way, move] of [
    [-18.4, 10.6, 2.6, "sweep"],
    [-14.9, 8.2, -1.7, "stand"],
    [23.6, 10.8, 0.9, "lift"],
    [21.8, 6.2, 0.3, "scroll"],
  ] as const)
    p.someone(a, o, way, move, { things: having("helmet"), hue: 1 });
}
// A digger asleep, its shovel on the ground
function digger(p: Spot) {
  const yellow = { tint: "#f2a81c", gloss: 0.45 };
  for (const a of [-0.8, 0.8]) {
    p.put(slab(0.46, 0.5, 2.6), DARK, a, KERB + 0.34, 0);
    for (const o of [-1.3, 1.3])
      p.put(rod(0.25, 0.46, 10).rotateZ(Math.PI / 2), DARK, a + 0.23, KERB + 0.34, o); // prettier-ignore
  }
  p.put(slab(1.9, 0.72, 2.1), yellow, 0, KERB + 1.12, -0.3);
  p.put(slab(1.9, 0.5, 0.7), "#3a3d40", 0, KERB + 1.2, -1.3);
  p.put(slab(0.86, 1.05, 1.05), { tint: "#1c2830", gloss: 0.9 }, -0.46, KERB + 2, 0.15); // prettier-ignore
  p.put(slab(0.96, 0.08, 1.15), yellow, -0.46, KERB + 2.55, 0.15);
  const arm = (from: [number, number], to: [number, number], thick: number) => {
    const [dy, dz] = [to[0] - from[0], to[1] - from[1]];
    p.put(
      slab(thick, Math.hypot(dy, dz) + 0.2, thick * 1.2).rotateX(
        Math.atan2(dz, dy),
      ),
      yellow,
      0.36,
      KERB + (from[0] + to[0]) / 2,
      (from[1] + to[1]) / 2,
    );
  };
  arm([1.4, 0.6], [3.3, 2.1], 0.3);
  arm([3.3, 2.1], [1.1, 3.9], 0.24);
  p.put(new CylinderGeometry(0.46, 0.46, 0.8, 9, 1, false, 0, Math.PI * 1.15).rotateZ(Math.PI / 2), "#6d6a62", 0.36, KERB + 0.6, 4); // prettier-ignore
  p.solid(0, 0, 1.4, 1.6, 2.6);
}

// --- At the foot of the clouds ---------------------------------------------------------------------
function cloud(p: Spot) {
  for (const e of [-1, 1]) {
    bed(p, e * 10.6, 25.4, 4.8, 1);
    bench(here(p, e * 8.4, 23.7, Math.PI), 1);
    bench(here(p, e * 12.8, 23.7, Math.PI), e > 0 ? 2 : 0);
    tree(p, e * 21.5, 13.5, "tree", 1.05, true);
    tree(p, e * 28.5, 13, "tree", 0.95);
    tree(p, e * 22, -8, "gold", 1.05);
    tree(p, e * 22, 4, "gold", 1);
    for (const o of [17.6, 21, 24.4, 27.8]) glim(p, e * 3.4, o);
  }
  // Somebody has to keep it running, and does so with a cold drink
  parasol(here(p, -14.6, 19.4), "#2a62a8", 3);
  parasol(here(p, -19.6, 18.2), "#f2efe8", 2);
  parasol(here(p, 17.6, 19.4), "#2a62a8", 2);
  bikes(here(p, 20, 31.8, Math.PI), 10);
  eat(here(p, -28.4, 27.6, Math.PI / 2), "珍珠奶茶", 3);
  p.someone(4.6, 18.4, -0.6, "chat");
  p.someone(5.5, 19, -2.5, "hold", { things: having("cup") });
}

// --- eGroupAI ------------------------------------------------------------------------------------------
function office(p: Spot) {
  for (const e of [-1, 1]) {
    bed(p, e * 11.4, -0.4, 4.6, 0.8, { kinds: ["bush"], tint: "#6d7276", grain: "slab" }); // prettier-ignore
    for (const o of [3, 9, 15, 21, 27]) glim(p, e * 3.6, o);
  }
  tree(p, -17, 14, "tree", 1.05, true);
  tree(p, -28.6, 13, "gold", 1.05);
  tree(p, 28.4, 16.6, "gold", 1);
  tree(p, 3.6, 13.4, "tree", 0.95, true);
  tree(p, -21, 27, "tree", 1);
  tree(p, 27.6, -14, "tree", 1);
  tree(p, -27.6, -14, "gold", 1);
  bed(p, -14, 28.4, 3.6, 0.9);
  bed(p, 9.6, 28.4, 3, 0.9);
  bench(here(p, -14, 26.7, Math.PI), 2);
  bench(here(p, 9.6, 26.7, Math.PI), 1);
  parasol(here(p, 22.6, -0.6), "#0f7a4a", 2);
  bikes(here(p, -5, 31.6, Math.PI), 6);
  eat(here(p, 28.4, 27.4, -Math.PI / 2), "車輪餅", 2);
  p.someone(-6.4, 3.2, 0.7, "chat", { things: having("bag") });
  p.someone(-5.6, 4, -2.4, "chat", { things: 0 });
}

// --- Homes ---------------------------------------------------------------------------------------------
// Every playground had one of polished concrete once. Here it is a lion, and
// one comes down his tongue
function slide(p: Spot) {
  const fur = { tint: "#e0a24a", gloss: 0.5 };
  const mane = { tint: "#b2572a", gloss: 0.4 };
  const red = { tint: "#d8564a", gloss: 0.6 };
  p.put(orb(1.25, 16, 12).scale(1, 0.95, 1), fur, 0, 1.95, 0);
  each(13, (k) => {
    const a = (k / 13) * TAU;
    p.put(orb(0.5, 9, 7), mane, Math.sin(a) * 1.28, 2 + Math.cos(a) * 1.24, -0.25); // prettier-ignore
  });
  for (const e of [-1, 1]) {
    p.put(orb(0.34, 10, 8), fur, e * 1.02, 3.05, 0.1);
    p.put(orb(0.2, 10, 8), "#f8f4ea", e * 0.46, 2.36, 1.02);
    p.put(orb(0.11, 8, 6), "#1f1712", e * 0.45, 2.37, 1.17);
    p.put(orb(0.42, 10, 8).scale(1, 0.8, 0.8), "#f4e2bc", e * 0.36, 1.86, 1.0);
    // His paws hold it, so that nobody falls off
    p.put(orb(0.4, 10, 8).scale(1, 0.8, 1.4), fur, e * 1.0, KERB + 0.3, 1.2);
    p.put(bow([[e * 0.5, 1.62, 1.1], [e * 0.52, 1.1, 2.2], [e * 0.52, 0.5, 3.4], [e * 0.52, 0.42, 4.5]], 0.09, 10, 6), red, 0, 0, 0); // prettier-ignore
  }
  p.put(orb(0.2, 10, 7).scale(1.2, 0.8, 0.8), "#4a2418", 0, 2.1, 1.28);
  const way = [[1.56, 1.1], [1.04, 2.2], [0.44, 3.4], [0.34, 4.5]]; // prettier-ignore
  for (let k = 0; k < 3; k++) {
    const [[y0, z0], [y1, z1]] = [way[k], way[k + 1]];
    p.put(slab(1, 0.08, Math.hypot(y1 - y0, z1 - z0) + 0.05).rotateX(Math.atan2(y0 - y1, z1 - z0)), red, 0, (y0 + y1) / 2, (z0 + z1) / 2); // prettier-ignore
  }
  // Up at the back
  p.block(0, -0.4, 0.75, 0.75, KERB, 1.1, { tint: "#b2a78e", grain: "washed" });
  each(5, (k) => p.block(0, -2.6 + k * 0.32, 0.5, 0.17, KERB, 0.36 + k * 0.2, { tint: "#c9bfa6", grain: "washed" }, false)); // prettier-ignore
  p.solid(0, -0.2, 1.3, 2.4, 2.8);
  p.solid(0, 2.9, 0.6, 1.6, 0.9);
  p.someone(0.02, 3.4, 0, "sit", { size: 0.6, y: 0.18 });
}
function homes(p: Spot) {
  p.site.walls.flat(...corners(p, 8.2, 8.2), KERB + 0.025, { tint: "#c98a5a", grain: "sand" }); // prettier-ignore
  slide(here(p, -2.8, -2.4));
  // Two swings, one of them empty
  const s = here(p, 4.4, -3.4, -0.5);
  for (const a of [-1.5, 1.5]) {
    s.put(bow([[a, 0, -0.8], [a, 2.3, 0], [a, 0, 0.8]], 0.045, 8, 5), { tint: "#2a62a8", gloss: 0.5 }, 0, KERB, 0); // prettier-ignore
    s.solid(a, 0, 0.1, 0.8, 2.3);
  }
  s.put(rod(0.045, 3, 6).rotateZ(Math.PI / 2), { tint: "#2a62a8", gloss: 0.5 }, 1.5, KERB + 1.98, 0); // prettier-ignore
  for (const [k, a] of [-0.7, 0.7].entries()) {
    for (const e of [-0.2, 0.2])
      s.detail(rod(0.01, 1.5, 3).rotateX(k ? 0 : 0.18), DARK, a + e, KERB + 0.5, k ? 0 : -0.27); // prettier-ignore
    s.detail(slab(0.5, 0.04, 0.2), "#c9302a", a, KERB + 0.5, k ? 0 : -0.27);
  }
  s.someone(-0.7, -0.27, 0, "sit", { size: 0.62, y: KERB + 0.1 });
  // A seesaw
  p.put(slab(0.24, 0.06, 2.8).rotateX(0.2), "#2fae6a", 4.6, KERB + 0.48, 3.8);
  p.put(rod(0.16, 0.42, 8, 0.05), DARK, 4.6, KERB, 3.8);
  for (const [a, o, way, move, size] of [
    [1.6, 4.4, 0.6, "dance", 0.6],
    [0.4, 5.4, 2.4, "greet", 0.64],
    [6.4, 1, -1.4, "chat", 1],
    [7, 0.1, -1.2, "hold", 0.96],
  ] as const)
    p.someone(a, o, way, move, { size, things: size < 0.7 ? 0 : having("cup") }); // prettier-ignore
  bench(here(p, 0, 9.4, Math.PI), 2);
  bench(here(p, -8.4, 3, Math.PI / 2), 1);
  // Hedges around the gardens, washing in the wind
  for (const e of [-1, 1])
    for (const f of [-1, 1]) {
      hedge(p, e * 27.6, f * 11, e * 27.6, f * 25, "bush", 1.05);
      hedge(p, e * 25.4, f * 10.2, e * 14, f * 10.2, f > 0 ? "bloom" : "bush");
      grow(p, "bloom", e * 11.4, f * 14.6, 1);
      grow(p, "bush", e * 11.6, f * 21.8, 1.1);
    }
  for (const [a, o] of [
    [-22, 28.6],
    [20, 28.4],
  ])
    washing(here(p, a, o));
  for (const e of [-1, 1]) {
    bed(p, e * 5.4, -22.2, 1.7, 0.8, { tint: "#a5553c", grain: "tile", kinds: ["bloom", "bush"] }); // prettier-ignore
    for (const o of [-26, -18, -12]) glim(p, e * 3.2, o);
  }
  tree(p, 0, 25.6, "banyan", 0.72);
  tree(p, -13, 0.5, "gold", 0.95);
  tree(p, 13, -0.5, "flame", 0.9);
}
const corners = (p: Spot, w: number, d: number) => {
  const [a, b] = [p.s.on(-w, -d), p.s.on(w, d)];
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] as const; // prettier-ignore
};
function washing(p: Spot) {
  for (const a of [-1.8, 1.8]) {
    p.detail(rod(0.03, 1.9, 5), STEEL, a, KERB, 0);
    p.solid(a, 0, 0.08, 0.08, 2);
  }
  for (const o of [-0.25, 0.25])
    p.detail(rod(0.018, 3.8, 4).rotateZ(Math.PI / 2), { tint: "#c9a86a", gloss: 0.3 }, 1.9, KERB + 1.84, o); // prettier-ignore
  each(9, (k, t) => {
    const tall = 0.5 + ((k * 5) % 3) * 0.16;
    p.detail(slab(0.34, tall, 0.025).rotateY((p.roll() - 0.5) * 0.5), ["#f4f1ea", "#7aa8c4", "#e8829a", "#f2d06a", "#3a5a8a"][(k * 3) % 5], t * 3.3, KERB + 1.8 - tall / 2, k % 2 ? 0.25 : -0.25); // prettier-ignore
  });
}

// --- The hospital -----------------------------------------------------------------------------------------
function hospital(p: Spot) {
  p.board("急診", 8, 4.5, 9.62, 4.4, 1.15, { back: "#d8202a", ink: "#ffffff", edge: "#ffffff" }); // prettier-ignore
  p.light(8, 7, 9, "#eaf4ff", 1.3);
  for (const [a, o] of [
    [4, 4],
    [8, 4],
    [12, 4],
  ])
    p.detail(slab(1.6, 0.05, 0.5), { tint: "#f4fbff", glow: 0.9 }, a, 4.17, o);
  bed(p, 23, 22, 3.6, 1.1);
  bed(p, -3.4, 26.4, 2.4, 1);
  bed(p, -20, 27.6, 4.6, 1);
  tree(p, 27, 13, "tree", 1.1, true);
  tree(p, 19.4, 28.4, "gold", 1);
  tree(p, -27.6, 12, "tree", 1);
  tree(p, -27.8, -4, "tree", 0.95);
  bench(here(p, 22, 24.2), 2);
  bench(here(p, -3.4, 24.6, Math.PI), 1);
  bench(here(p, 20.6, 4, -Math.PI / 2), 2);
  for (const a of [2, 14]) for (const o of [14, 20, 26]) glim(p, a, o);
  // A chair with wheels, and who pushes it
  const s = here(p, 17.6, 12.4, -0.9);
  s.put(slab(0.5, 0.06, 0.5), "#2a62a8", 0, KERB + 0.5, 0);
  s.put(slab(0.5, 0.52, 0.05), "#2a62a8", 0, KERB + 0.78, -0.25);
  for (const e of [-0.3, 0.3])
    s.detail(new TorusGeometry(0.3, 0.02, 4, 16).rotateY(Math.PI / 2), "#4a4d50", e, KERB + 0.31, -0.12); // prettier-ignore
  s.someone(0, 0.02, 0, "sit", { y: KERB + 0.1, things: 0 });
  s.someone(0, -0.66, 0, "hold", { things: 0 });
  p.someone(3.2, 11.4, 0.4, "scroll");
}

// --- The hall where they sit their exams ----------------------------------------------------------------------
function exam(p: Spot) {
  // Behind whoever sits in there wait those who came along: mothers, fans,
  // water, and buns with rice dumplings, because the two together sound like
  // "sure to pass"
  each(4, (k, t) => {
    const a = t * 36 + Math.sign(t) * 1;
    const s = here(p, a, 13.6 + (k % 2) * 0.8, Math.PI);
    tent(s, ["#f2efe8", "#2a62a8", "#c9302a", "#f2efe8"][k], ["陪考休息區", "加油站", "陪考休息區", "服務台"][k]); // prettier-ignore
    if (k % 2) trestle(s, "#f2efe8");
    each(4, (n) => {
      const [x, z] = [-1 + (n % 2) * 2, -0.7 + Math.floor(n / 2) * 1.5];
      s.stool(s.s, x, z, n % 2 ? "#2b6fc0" : "#d8352a");
      if ((n + k) % 3) s.someone(x, z, (s.roll() - 0.5) * 0.8, n % 2 ? "sit" : "eat"); // prettier-ignore
    });
  });
  const buns = stalls.find(({ name }) => name === "水煎包")!;
  stall(
    here(p, 0, 21.6, Math.PI),
    { ...buns, name: "包子＋粽子＝包中", back: "#c8202a", ink: "#ffe6a0", tarp: ["#c9302a", "#f2ead8"] }, // prettier-ignore
    3,
  );
  for (const e of [-1, 1]) {
    each(
      5,
      (k) =>
      flag(p, e * 6.2, 3 + k * 6.4, ["金榜題名", "考運亨通"][k % 2], k + (e > 0 ? 0 : 1)), // prettier-ignore
    );
    tree(p, e * 26, 5, "tree", 1.1, true);
    tree(p, e * 25, 22, "tree", 1.05, true);
    tree(p, e * 14, 27.6, "gold", 0.95);
    bench(here(p, e * 20, 2.2, 0), 1);
    for (const o of [6, 12, 18, 24]) glim(p, e * 4.6, o);
  }
  bikes(here(p, 22, 31.6, Math.PI), 8);
  p.someone(-3.4, 9.4, 2.9, "pray", { things: 0 });
  p.someone(3.2, 10.6, 3.3, "lift");
  p.someone(8.4, 7.4, 2.8, "greet");
}

// --- The square of the two rings ----------------------------------------------------------------------------
function plaza(p: Spot) {
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    glim(p, Math.sin(a) * 10.4, Math.cos(a) * 10.4, 5);
  }
  for (const e of [-1, 1])
    for (const f of [-1, 1]) {
      tree(p, e * 21.6, f * 21.6, f > 0 ? "flame" : "tree", 1.05, f > 0);
      hedge(p, e * 15.4, f * 28.6, e * 28.6, f * 28.6, "bloom");
      grow(p, "bush", e * 28, f * 14.6, 1.3);
      grow(p, "bloom", e * 27, f * 13.6, 1.1);
    }
  bed(p, -23.6, 0, 1, 5.4);
  bed(p, 23.6, 0, 1, 5.4);
  bench(here(p, -21.8, -2.4, Math.PI / 2), 1);
  bench(here(p, -21.8, 2.4, Math.PI / 2), 2);
  bench(here(p, 21.8, 0, -Math.PI / 2), 2);
  eat(here(p, -8.6, 27.8, Math.PI), "地瓜球", 2);
  eat(here(p, 8.6, 27.8, Math.PI), "珍珠奶茶", 2);
  for (const e of [-1, 1]) flag(p, e * 4.4, 31.4, "交換名片", e > 0 ? 1 : 2);
}

// --- The wheel by the sea --------------------------------------------------------------------------------------
function wheel(p: Spot) {
  // Tickets, under a striped roof
  const s = here(p, 2.4, -15.6, Math.PI);
  s.block(0, 0, 1.2, 1.1, KERB, 2.3, { tint: "#f2efe8", grain: "planks" });
  s.put(slab(1.7, 0.9, 0.04), { tint: "#14202c", gloss: 0.9, glow: 0.15 }, 0, 1.6, 1.12); // prettier-ignore
  s.put(slab(1.9, 0.07, 0.4), OAK, 0, 1.12, 1.3);
  each(
    8,
    (k) =>
    s.put(new CylinderGeometry(0.05, 1.95, 0.95, 2, 1, true, (k / 8) * TAU, TAU / 8), { tint: k % 2 ? "#f2efe8" : "#d8352a", gloss: 0.2 }, 0, 2.78, 0), // prettier-ignore
  );
  s.put(new CylinderGeometry(1.9, 1.9, 0.03, 16), "#e4dfd2", 0, 2.31, 0);
  s.roof(0, 0, 1.7, 1.7);
  s.board("售票處", 0, 2.16, 1.16, 1.7, 0.36, { back: "#d8352a", ink: "#fff3d8", deep: 0.04 }); // prettier-ignore
  s.someone(0, 1.9, Math.PI, "stand");
  s.someone(0.5, 2.9, Math.PI, "scroll");
  s.someone(-0.4, 3.7, Math.PI, "chat", { size: 0.68 });
  queue(p, [
    [1.4, -18],
    [1.4, -20.4],
    [3.6, -20.4],
    [3.6, -18.2],
  ]);
  eat(here(p, 27.6, 3.4, -Math.PI / 2), "棉花糖", 2);
  eat(here(p, 27.6, 7.4, -Math.PI / 2), "剉冰", 2);
  eat(here(p, 27.6, 11.4, -Math.PI / 2), "烤魷魚", 3);
  bulbs(p, [
    [23.4, 0.6],
    [23.4, 7.4],
    [23.4, 14.2],
  ]);
  parasol(here(p, 19.6, 9.6), "#2cc4d0", 3);
  parasol(here(p, 17, 14.4), "#f27ab0", 2);
  parasol(here(p, 11.8, 11.6), "#ffd84a", 3);
  for (const o of [-24, -17, 17, 24])
    bench(here(p, -28.4, o, -Math.PI / 2), o > 0 ? 2 : 1);
  bed(p, 9, 27.6, 4.4, 1);
  bed(p, -10, 27.6, 5, 1);
  bed(p, -14, -26.8, 5, 1);
  tree(p, 27, -14, "palm", 1);
  tree(p, 25, 28.6, "palm", 1.05);
  tree(p, 0, 26.4, "palm", 0.95);
  tree(p, -21, -20, "palm", 1.05);
  tree(p, -22, 21, "palm", 1);
  tree(p, 8.4, -8, "palm", 0.95);
  for (const o of [-24, -16, -8]) glim(p, 16.4, o);
  for (const [a, o] of [[-3, 14], [-13, 14], [-3, -14], [-13, -14]]) glim(p, a, o); // prettier-ignore
}

// --- The fair -----------------------------------------------------------------------------------------------------
// Where one shows one's pass: two posts with a line of light, and a screen
const pass: Painter = (c, w, h) => {
  c.fillStyle = "#0b2f44";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#2cc4f0";
  c.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.1);
  c.fillStyle = "#f4f8fa";
  c.fillRect(w * 0.24, h * 0.28, w * 0.52, h * 0.44);
  c.fillStyle = "#0b2f44";
  for (let k = 0; k < 49; k++)
    if ((k * 13 + Math.floor(k / 7) * 5) % 3)
      c.fillRect(w * (0.27 + (k % 7) * 0.066), h * (0.31 + Math.floor(k / 7) * 0.055), w * 0.05, h * 0.044); // prettier-ignore
  c.fillStyle = "#5ff0a0";
  c.fillRect(w * 0.2, h * 0.8, w * 0.6, h * 0.1);
};
function gates(p: Spot) {
  each(5, (_, t) => {
    const s = here(p, t * 16, 17);
    s.block(0, 0, 0.17, 0.95, KERB, KERB + 0.98, { tint: "#eef1f2" });
    s.put(slab(0.4, 0.05, 2), { tint: "#16191d", gloss: 0.7 }, 0, KERB + 1, 0);
    for (const e of [-1, 1]) {
      s.put(slab(0.012, 0.06, 1.7), { tint: "#2cc4f0", glow: 1 }, e * 0.18, KERB + 0.72, 0); // prettier-ignore
      if (Math.abs(t * 5 + e) < 2.6)
        s.put(slab(0.75, 0.62, 0.03), { tint: "#a8e6f4", gloss: 0.9 }, e * 0.58, KERB + 0.62, -0.3); // prettier-ignore
    }
    s.put(slab(0.06, 0.3, 0.06), DARK, 0, KERB + 1.14, 0.78);
    s.put(slab(0.3, 0.42, 0.04).rotateX(-0.25), DARK, 0, KERB + 1.44, 0.76);
    s.board("pass", 0, KERB + 1.44, 0.79, 0.27, 0.38, { back: "#0b2f44", paint: pass, deep: 0.01 }); // prettier-ignore
    s.solid(0, 0, 0.25, 1, 1.4);
  });
}
function expo(p: Spot) {
  gates(p);
  p.site.walls.flat(...rug(p, -8.6, 11.2, 8.6, 24.6), KERB + 0.022, { tint: "#a02430", grain: "plaster" }); // prettier-ignore
  for (const [
    k,
    a,
  ] of [-24, -21.8, -19.6, -17.4, -15.2, 13, 15.2, 17.4, 19.6].entries()) // prettier-ignore
    wreath(p, a, 12.3, k);
  each(8, (k, t) => {
    if (Math.abs(t) > 0.1)
      flag(p, t * 54, 32.2, ["歡迎參觀", "憑票入場"][k % 2], k + 1);
  });
  for (const e of [-1, 1]) {
    queue(p, [
      [e * 9.6, 18],
      [e * 9.6, 20.6],
      [e * 9.6, 23.2],
    ]);
    bed(p, e * 9.4, 30.4, 3.8, 0.9, { kinds: ["bush", "bloom"] });
    for (const o of [26, 30]) glim(p, e * 3.6, o);
  }
  tree(p, -28.4, 28.6, "tree", 1);
  tree(p, -21, 30.4, "tree", 0.95, true);
  tree(p, 20.6, 30.2, "tree", 1, true);
  eat(here(p, -28.6, 14.6, Math.PI / 2), "大腸包小腸", 2);
  p.someone(11.6, 15.6, 0.4, "chat", { things: having("bag") });
  p.someone(12.4, 16.4, -2.2, "hold", { things: having("cup") });
  p.someone(-12.2, 14.6, 0.2, "scroll", { things: having("bag") });
}
const rug = (p: Spot, a0: number, o0: number, a1: number, o1: number) => {
  const [a, b] = [p.s.on(a0, o0), p.s.on(a1, o1)];
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] as const; // prettier-ignore
};

// --- The street of tools -----------------------------------------------------------------------------------------------
const today: Painter = (c, w, h) => {
  c.fillStyle = "#23503c";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#eef4ea";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const font = (size: number) => `700 ${size}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`; // prettier-ignore
  c.font = font(h * 0.15);
  c.fillText("今天學什麼？", w / 2, h * 0.24);
  c.fillStyle = "#ffd98a";
  c.font = font(h * 0.13);
  c.fillText("先講故事", w / 2, h * 0.52);
  c.fillText("再講道理", w / 2, h * 0.74);
};
function tools(p: Spot) {
  // The cat who makes films
  let s = here(p, -5, -17.8, Math.PI / 2);
  for (const [a, o] of [[-0.42, 0.34], [0.42, 0.34], [0, -0.5]])
    s.detail(bow([[a, 0, o], [a * 0.4, 0.8, o * 0.4], [0, 1.3, 0]], 0.022, 2, 5), STEEL, 0, KERB, 0); // prettier-ignore
  s.put(slab(0.26, 0.34, 0.62), { tint: "#1d1f23", gloss: 0.5 }, 0, KERB + 1.5, 0); // prettier-ignore
  s.put(rod(0.1, 0.32, 12, 0.13).rotateX(Math.PI / 2), { tint: "#111214", gloss: 0.8 }, 0, KERB + 1.5, 0.3); // prettier-ignore
  for (const o of [-0.16, 0.17])
    s.put(rod(0.17, 0.05, 14).rotateZ(Math.PI / 2), "#26292d", 0.02, KERB + 1.84, o); // prettier-ignore
  s.solid(0, 0, 0.4, 0.4, 1.6);
  s = here(p, -5, -8.6, Math.PI / 2);
  s.put(slab(0.56, 0.05, 0.46), "#f0862a", 0, KERB + 0.55, 0);
  s.put(slab(0.56, 0.3, 0.04), "#f0862a", 0, KERB + 1, -0.22);
  s.board("導演", 0, KERB + 1, -0.25, 0.5, 0.22, { turn: Math.PI, back: "#f0862a", ink: "#ffffff", deep: 0.01 }); // prettier-ignore
  for (const e of [-0.3, 0.3])
    for (const o of [-0.22, 0.22])
      s.detail(slab(0.04, o < 0 ? 1.18 : 0.78, 0.04), OAK, e, KERB + (o < 0 ? 0.59 : 0.39), o); // prettier-ignore
  s.solid(0, 0, 0.35, 0.3, 1);
  // The beaver who builds things
  s = here(p, 5.05, -17.6, -Math.PI / 2);
  s.put(slab(2, 0.09, 0.72), OAK, 0, KERB + 0.82, 0);
  for (const a of [-0.88, 0.88])
    for (const o of [-0.28, 0.28])
      s.detail(slab(0.1, 0.8, 0.1), OAK, a, KERB + 0.4, o);
  s.detail(slab(0.5, 0.2, 0.3), { tint: "#c9302a", gloss: 0.4 }, -0.6, KERB + 0.96, 0); // prettier-ignore
  s.detail(slab(0.9, 0.05, 0.24), { tint: "#d8b07a", gloss: 0.1 }, 0.3, KERB + 0.9, 0.05); // prettier-ignore
  s.detail(new TorusGeometry(0.16, 0.045, 5, 10), { tint: "#e0b030", gloss: 0.6 }, 0.7, KERB + 1.05, -0.15); // prettier-ignore
  s.solid(0, 0, 1, 0.4, 1);
  s = here(p, 5.1, -8.4, -Math.PI / 2);
  for (let k = 0; k < 6; k++) {
    const row = k < 3 ? 0 : k < 5 ? 1 : 2;
    s.put(rod(0.17, 1.6, 9).rotateZ(Math.PI / 2), { tint: "#7a5436", gloss: 0.05 }, 0.8, KERB + 0.17 + row * 0.29, (k - [1, 3.5, 5][row]) * 0.34); // prettier-ignore
    for (const e of [-1, 1])
      s.detail(rod(0.165, 0.01, 9, 0).rotateZ((-e * Math.PI) / 2), "#d8b07a", e * 0.801, KERB + 0.17 + row * 0.29, (k - [1, 3.5, 5][row]) * 0.34); // prettier-ignore
  }
  s.solid(0, 0, 0.85, 0.55, 0.9);
  // The parrot who teaches
  s = here(p, -5, 8.4, Math.PI / 2);
  s.board("today", 0, KERB + 1.25, 0, 1.4, 1, { back: "#23503c", paint: today, deep: 0.05 }); // prettier-ignore
  for (const a of [-0.62, 0.62])
    s.detail(
      bow(
        [
          [a, 0, 0.3],
          [a, 1.8, -0.04],
        ],
        0.028,
        1,
        4,
      ),
      OAK,
      0,
      KERB,
      0,
    );
  s.solid(0, 0.1, 0.72, 0.25, 1.8);
  s = here(p, -5.1, 17.6, Math.PI / 2);
  each(2, (k, t) => {
    s.put(slab(0.66, 0.05, 0.46), { tint: "#c98f52", gloss: 0.2 }, t * 1.7, KERB + 0.72, 0); // prettier-ignore
    s.detail(slab(0.5, 0.7, 0.05), "#5f7f6a", t * 1.7, KERB + 0.36, -0.16);
    s.detail(slab(0.24, 0.05, 0.18), ["#c9302a", "#2a62a8"][k], t * 1.7, KERB + 0.77, 0.02); // prettier-ignore
  });
  s.put(orb(0.2, 14, 10), { tint: "#3a8ac0", gloss: 0.6 }, 0.85, KERB + 1.02, 0.02); // prettier-ignore
  s.solid(0, 0, 1.25, 0.3, 0.9);
  // The raccoon who knows the way
  s = here(p, 5, 8.4, -Math.PI / 2);
  s.put(rod(0.06, 2.7, 7), OAK, 0, KERB, 0);
  (
    [
      ["海邊", 2.6, 0.3, "#2a62a8"],
      ["茶山", 2.28, -0.5, "#2f7d56"],
      ["夜市", 1.96, 0.1, "#c9302a"],
      ["老街", 1.64, -0.2, "#8a5f3a"],
    ] as const
  ).forEach(([text, y, way, back], k) => {
    const arrow = here(s, 0, 0, way);
    arrow.board(text, k % 2 ? -0.42 : 0.42, y, 0.07, 0.86, 0.26, { back, ink: "#fff8e6", both: true, deep: 0.04 }); // prettier-ignore
  });
  s.solid(0, 0, 0.1, 0.1, 2.6);
  s = here(p, 5, 17.6, -Math.PI / 2);
  for (const [k, a] of [-0.7, 0, 0.7].entries()) {
    s.put(new BoxGeometry(0.42, 0.62, 0.3), ["#c8502c", "#2f7d56", "#5470a8"][k], a, KERB + 0.31, 0); // prettier-ignore
    s.detail(rod(0.1, 0.46, 8).rotateZ(Math.PI / 2), "#e0a53a", a + 0.23, KERB + 0.72, 0); // prettier-ignore
    s.detail(slab(0.3, 0.26, 0.1), "#3a3d40", a, KERB + 0.24, 0.2);
  }
  s.solid(0, 0, 0.95, 0.2, 0.8);
  // Pots along the walls, and somebody who sweeps
  for (const e of [-1, 1])
    for (const o of [-22.4, -4.4, 4.4, 22.4])
      p.plant(p.s, e * 5.6, KERB, o, 1.7 + p.roll() * 0.5);
  p.someone(-2.4, 24.6, 2.6, "sweep", { things: 0 });
  tree(p, -26.6, 0, "gold", 1);
  tree(p, 26.6, 0, "gold", 1);
  for (const e of [-1, 1]) {
    bed(p, e * 13.5, 0, 6.4, 1.2);
    bench(here(p, e * 11, 2, 0), 1);
    bench(here(p, e * 11, -2, Math.PI), 1);
  }
}

// --- The stage by the water ---------------------------------------------------------------------------------------------
function stage(p: Spot) {
  (
    [
      ["鹹酥雞", -1, -17],
      ["珍珠奶茶", -1, -12.8],
      ["烤玉米", -1, -8.6],
      ["大腸包小腸", 1, -17],
      ["愛玉冰", 1, -12.8],
      ["烤魷魚", 1, -8.6],
    ] as const
  ).forEach(([name, e, o]) =>
    eat(here(p, e * 27.6, o, (-e * Math.PI) / 2), name, 3),
  );
  for (const e of [-1, 1]) {
    bulbs(p, [[e * 22.6, -20], [e * 22.6, -12.8], [e * 22.6, -5.6], [e * 22.6, 1.6]]); // prettier-ignore
    parasol(here(p, e * 19.4, -10.4), e > 0 ? "#f27ab0" : "#2cc4d0", 3);
    parasol(here(p, e * 18.6, -16), e > 0 ? "#ffd84a" : "#f2efe8", 2);
    const s = here(p, e * 27.4, 0.4, (-e * Math.PI) / 2);
    tent(s, e > 0 ? "#5a2a8a" : "#23262b", e > 0 ? "周邊商品" : "失物招領");
    trestle(s, "#23262b");
    s.someone(0, -0.3, 0, "greet");
    each(
      4,
      (k) =>
      flag(p, e * (5 + k * 4.6), -30.8, ["今晚開唱", "跟著一起唱"][k % 2], k + (e > 0 ? 4 : 2)), // prettier-ignore
    );
  }
  // Nobody climbs up there
  each(15, (_, t) => {
    const a = t * 31;
    p.detail(slab(1.96, 0.05, 0.05), STEEL, a, KERB + 1.06, 7.6);
    p.detail(slab(1.96, 0.05, 0.05), STEEL, a, KERB + 0.16, 7.6);
    each(8, (__, u) => p.detail(slab(0.025, 0.9, 0.025), STEEL, a + u * 1.86, KERB + 0.6, 7.6)); // prettier-ignore
  });
  p.solid(0, 7.6, 15.6, 0.12, 1.2);
}

const plans: Partial<Record<Landmark, (p: Spot) => void>> = {
  ...{ studio, campus, stack, cloud, office, homes, hospital },
  ...{ exam, plaza, wheel, expo, tools, stage },
};
export function makeSquares(site: Place) {
  for (const [name, make] of Object.entries(plans)) {
    const { x, z } = centre(name as Landmark);
    make(spot(site, x, z, 0, count++));
  }
}
