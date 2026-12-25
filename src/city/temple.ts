import {
  CircleGeometry,
  CylinderGeometry,
  Mesh,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { Clay, TAU } from "../worldKit";
import {
  bow,
  dragon,
  garland,
  GOLD,
  lantern,
  orb,
  porcelain,
  RED,
  rod,
  slab,
  spot,
  STONE,
  stoneLion,
  tiled,
  turned,
  WOOD,
} from "./kit";
import type { Place, Spot } from "./kit";
import { blockAt, KERB } from "./plan";
import type { Painter } from "./signs";
import { built } from "./skins";

// The square before the temple of LAI CITY: the hall with its sweeping roof, a
// gate to the street, a banyan with a game of chess under it, a feast at round
// tables, and a stage no bigger than a truck for heroes no bigger than a hand.

// --- What is painted ---------------------------------------------------------------
// The guards on the doors are cousins of his too
const guard =
  (robe: string, mirrored: boolean): Painter =>
  (c, w, h) => {
    c.fillStyle = "#8c1a14";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#e0b040";
    c.lineWidth = w * 0.025;
    c.strokeRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
    c.save();
    c.translate(w / 2, h / 2);
    if (mirrored) c.scale(-1, 1);
    const u = w / 100;
    // The halberd he leans on
    c.strokeStyle = "#e8d9a0";
    c.lineWidth = 3 * u;
    c.beginPath();
    c.moveTo(34 * u, 92 * u);
    c.lineTo(30 * u, -98 * u);
    c.stroke();
    c.fillStyle = "#f4f0dc";
    c.beginPath();
    c.moveTo(30 * u, -112 * u);
    c.quadraticCurveTo(46 * u, -94 * u, 31 * u, -80 * u);
    c.quadraticCurveTo(24 * u, -96 * u, 30 * u, -112 * u);
    c.fill();
    // Robe, belt, boots
    c.fillStyle = "#1c1a22";
    c.fillRect(-22 * u, 84 * u, 16 * u, 14 * u);
    c.fillRect(6 * u, 84 * u, 16 * u, 14 * u);
    c.fillStyle = robe;
    c.beginPath();
    c.moveTo(-20 * u, -34 * u);
    c.bezierCurveTo(-46 * u, 10 * u, -36 * u, 50 * u, -34 * u, 88 * u);
    c.lineTo(34 * u, 88 * u);
    c.bezierCurveTo(36 * u, 50 * u, 46 * u, 10 * u, 20 * u, -34 * u);
    c.fill();
    c.fillStyle = "#f2c84c";
    c.fillRect(-29 * u, 14 * u, 58 * u, 8 * u);
    for (let k = 0; k < 9; k++) {
      c.beginPath();
      c.arc(
        (-24 + (k % 3) * 24) * u,
        (38 + Math.floor(k / 3) * 17) * u,
        5 * u,
        0,
        TAU,
      );
      c.fillStyle = k % 2 ? "#ffffff" : "#f2c84c";
      c.fill();
    }
    // Mane, face, whiskers, helmet
    c.fillStyle = "#b85a1c";
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      c.beginPath();
      c.arc(Math.cos(a) * 22 * u, (-54 + Math.sin(a) * 22) * u, 9 * u, 0, TAU);
      c.fill();
    }
    c.fillStyle = "#f0b860";
    c.beginPath();
    c.arc(0, -54 * u, 20 * u, 0, TAU);
    c.fill();
    c.fillStyle = "#1c1410";
    for (const e of [-1, 1]) {
      c.beginPath();
      c.ellipse(e * 8 * u, -57 * u, 3.4 * u, 4.4 * u, 0, 0, TAU);
      c.fill();
      c.fillRect((e * 8 - 6) * u, -67 * u, 12 * u, 3 * u);
    }
    c.beginPath();
    c.moveTo(-5 * u, -50 * u);
    c.lineTo(5 * u, -50 * u);
    c.lineTo(0, -45 * u);
    c.fill();
    c.fillStyle = "#2f8f5a";
    c.beginPath();
    c.moveTo(-22 * u, -70 * u);
    c.quadraticCurveTo(0, -104 * u, 22 * u, -70 * u);
    c.quadraticCurveTo(0, -80 * u, -22 * u, -70 * u);
    c.fill();
    c.fillStyle = "#f2c84c";
    c.beginPath();
    c.arc(0, -88 * u, 5 * u, 0, TAU);
    c.fill();
    c.restore();
  };
// Beams, painted the way temples have it: clouds and flowers between borders
const beam: Painter = (c, w, h) => {
  c.fillStyle = "#17508a";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#d9a52e";
  c.fillRect(0, 0, w, h * 0.09);
  c.fillRect(0, h * 0.91, w, h * 0.09);
  const many = 7;
  for (let k = 0; k < many; k++) {
    const x = ((k + 0.5) / many) * w;
    c.fillStyle = k % 2 ? "#b3241c" : "#1f7a4c";
    c.beginPath();
    c.ellipse(x, h / 2, w / many / 2.3, h * 0.34, 0, 0, TAU);
    c.fill();
    c.strokeStyle = "#f3e2a8";
    c.lineWidth = h * 0.04;
    c.stroke();
    c.fillStyle = "#f8efd8";
    for (let n = 0; n < 5; n++) {
      const a = (n / 5) * TAU;
      c.beginPath();
      c.arc(
        x + Math.cos(a) * h * 0.14,
        h / 2 + Math.sin(a) * h * 0.14,
        h * 0.09,
        0,
        TAU,
      );
      c.fill();
    }
    c.fillStyle = "#f2b52c";
    c.beginPath();
    c.arc(x, h / 2, h * 0.08, 0, TAU);
    c.fill();
  }
};
// The front of the little theatre
const palace: Painter = (c, w, h) => {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#123a7a");
  sky.addColorStop(1, "#e88a4a");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  // Clouds in stripes, mountains, a pagoda
  c.fillStyle = "#f6dcae";
  for (const [x, y, r] of [
    [0.16, 0.34, 0.07],
    [0.24, 0.31, 0.09],
    [0.33, 0.35, 0.06],
    [0.74, 0.24, 0.08],
    [0.83, 0.28, 0.06],
  ]) {
    c.beginPath();
    c.arc(x * w, y * h, r * w, 0, TAU);
    c.fill();
  }
  c.fillStyle = "#2f6f6a";
  c.beginPath();
  c.moveTo(0, h);
  for (let k = 0; k <= 8; k++)
    c.lineTo((k / 8) * w, h * (k % 2 ? 0.5 : 0.72 - 0.02 * k));
  c.lineTo(w, h);
  c.fill();
  for (let k = 0; k < 4; k++) {
    const y = h * (0.82 - k * 0.13);
    const r = w * (0.13 - k * 0.022);
    c.fillStyle = "#b3241c";
    c.fillRect(w * 0.5 - r * 0.7, y - h * 0.07, r * 1.4, h * 0.09);
    c.fillStyle = "#e0a52c";
    c.beginPath();
    c.moveTo(w * 0.5 - r * 1.3, y - h * 0.05);
    c.quadraticCurveTo(w * 0.5, y - h * 0.13, w * 0.5 + r * 1.3, y - h * 0.05);
    c.lineTo(w * 0.5 - r * 1.3, y - h * 0.05);
    c.fill();
  }
};
const FONT = '"DFKai-SB", "BiauKai", "Noto Serif TC", "Noto Sans TC", serif';

// --- The hall ------------------------------------------------------------------------
function hall(site: Place, p: Spot) {
  const { s, roll } = p;
  const stone = { tint: "#b8b1a2", grain: "slab" } as const;
  const brick = { tint: "#a8452c", grain: "brick" } as const;
  // A step, and the floor everybody has worn smooth
  p.block(0, 2.4, 9, 0.4, KERB, 0.46, stone);
  p.block(0, -6, 12.4, 8, KERB, 0.8, stone);
  // Behind the pillars: walls, windows of stone, and the hall behind its doors
  p.wall(-11, -2.6, -3.1, -2.6, 0.8, 5.4, {
    ...brick,
    tint: "#b9ab92",
    grain: "washed",
  });
  p.wall(3.1, -2.6, 11, -2.6, 0.8, 5.4, { tint: "#b9ab92", grain: "washed" });
  p.wall(-3.1, -2.6, 3.1, -2.6, 0.8, 5.9, {
    tint: "#7a1c16",
    grain: "planks",
    cell: "open",
    room: "altar",
    wide: 6.2,
    high: 5.1,
  });
  p.wall(-11, -13.4, -11, 0.2, 0.8, 5.6, brick);
  p.wall(11, 0.2, 11, -13.4, 0.8, 5.6, brick);
  p.wall(11, -13.4, -11, -13.4, 0.8, 5.6, brick);
  p.solid(0, -8, 11.2, 5.4, 9);
  for (const e of [-1, 1]) {
    p.solid(e * 11, -1.2, 0.3, 1.4, 6);
    // Doors that stand open, each with its guard
    p.board(e < 0 ? "guard1" : "guard2", e * 4.25, 2.55, -2.42, 1.7, 3.3, {
      paint: guard(e < 0 ? "#1d5a9a" : "#1f7a4c", e > 0),
      deep: 0.12,
    });
    // A round window with a tiger on one side and a dragon on the other
    p.put(new TorusGeometry(1.05, 0.12, 6, 24), STONE, e * 8, 2.7, -2.5);
    p.put(new CircleGeometry(1, 20), "#2f4a44", e * 8, 2.7, -2.53);
    for (let k = -2; k <= 2; k++)
      p.detail(
        bow(
          [
            [k * 0.4, -0.9, 0],
            [k * 0.4 + 0.12, -0.3, 0.05],
            [k * 0.4 - 0.12, 0.3, 0.05],
            [k * 0.4, 0.9, 0],
          ].map(
            ([x, y, z]) =>
              [x, y * Math.sqrt(Math.max(0.05, 1 - (k * 0.4) ** 2)), z] as [
                number,
                number,
                number,
              ],
          ),
          0.06,
          5,
          4,
        ),
        STONE,
        e * 8,
        2.7,
        -2.42,
      );
  }
  // Pillars: dragons wind around the four in the middle
  for (const a of [-10.4, -6.6, -2.9, 2.9, 6.6, 10.4]) {
    const carved = Math.abs(a) < 7;
    p.put(
      rod(0.3, 4.9, 12),
      carved ? { tint: "#8f8a7e", gloss: 0.25 } : RED,
      a,
      0.8,
      1.3,
    );
    p.put(turned([[0.52, 0], [0.55, 0.16], [0.4, 0.3], [0.34, 0.42]], 12), STONE, a, 0.8, 1.3); // prettier-ignore
    p.solid(a, 1.3, 0.3, 0.3, 6);
    if (carved)
      dragon(
        p,
        Array.from({ length: 10 }, (_, k) => {
          const t = k / 9;
          const turn = t * TAU * 1.9 + (a < 0 ? 0 : Math.PI);
          return [
            a + Math.cos(turn) * 0.42,
            1.4 + t * 3.4,
            1.3 + Math.sin(turn) * 0.42,
          ] as [number, number, number];
        }),
        0.13,
        "#7f9a86",
      );
  }
  // Beams, the name of the house, lanterns as tall as a child
  p.block(0, 1.3, 11, 0.24, 5.2, 5.5, { tint: "#8c1a14" }, false);
  p.board("beam", -7, 5.86, 1.56, 7.6, 0.72, { paint: beam });
  p.board("beam", 7, 5.86, 1.56, 7.6, 0.72, { paint: beam });
  p.board("beam2", 0, 6.35, 1.6, 6.4, 0.72, { paint: beam });
  p.board("福獅宮", 0, 7.3, 1.75, 3.9, 1.15, {
    back: "#12100e",
    ink: "#f4c84c",
    edge: "#e0a52c",
    font: FONT,
  });
  for (const a of [-4.7, 4.7]) lantern(p, a, 4.1, 1.7, 2);
  for (const a of [-8.5, 8.5]) lantern(p, a, 4.3, 1.7, 1.3);
  for (const e of [-1, 1])
    p.board(e < 0 ? "風調雨順" : "平安喜樂", e * 2.9, 3.2, 1.66, 0.42, 2.7, {
      back: "#8c1a14",
      ink: "#f4c84c",
      edge: "#e0a52c",
      font: FONT,
    });
  // The roof: the middle one stands above the two beside it
  const warm = { tint: "#b9ab92", grain: "washed" } as const;
  p.block(0, -5.8, 6.4, 7, 5.5, 7.9, { ...brick, tint: "#a8452c" }, false);
  tiled(site, s, {
    y: 7.7,
    o: -5.8,
    wide: 7.5,
    deep: 8.6,
    high: 3.5,
    lift: 1.3,
    ends: brick,
    tail: 0.2,
  });
  for (const e of [-1, 1])
    tiled(site, s, {
      a: e * 9.4,
      y: 5.7,
      o: -5.8,
      wide: 3.9,
      deep: 8,
      high: 2.7,
      lift: 0.8,
      ends: warm,
      tail: 0.16,
    });
  // On the ridge: a pearl in flames, and two that want it
  const top = 7.7 + 3.5;
  p.put(orb(0.36, 12, 9), { tint: "#ffcf3a", gloss: 1, glow: 0.5 }, 0, top + 1.1, -5.8); // prettier-ignore
  for (let k = 0; k < 5; k++)
    p.put(
      new OctahedronGeometry(0.24).scale(0.7, 1.7, 0.7),
      { tint: "#e8432a", gloss: 0.7, glow: 0.25 },
      Math.cos((k / 4) * Math.PI) * 0.5,
      top + 1.25 + Math.sin((k / 4) * Math.PI) * 0.5,
      -5.8,
    );
  for (const e of [-1, 1])
    dragon(
      p,
      Array.from({ length: 8 }, (_, k) => {
        const t = 1 - k / 7;
        return [
          e * (1.15 + t * 4.6),
          top + 0.62 + 0.42 * Math.sin(t * 9) + (1 - t) * 0.55 + t * t * 0.7,
          -5.8 + 0.16 * Math.cos(t * 9),
        ] as [number, number, number];
      }),
      0.24,
    );
  porcelain(p, roll, 54, (t) => [
    (t * 2 - 1) * 6.4,
    top + 0.42 + 1.1 * Math.abs(t * 2 - 1) ** 3,
    -5.8 + (roll() - 0.5) * 0.5,
  ]);
  for (const e of [-1, 1])
    porcelain(p, roll, 22, (t) => [
      e * 9.4 + (t * 2 - 1) * 3.2,
      5.7 + 2.7 + 0.36 + 0.6 * Math.abs(t * 2 - 1) ** 3,
      -5.8,
    ]);
  p.light(0, 0.5, 12, "#ffb060", 1.2);
  p.light(-8, 0.5, 9, "#ff9a50", 0.8);
  p.light(8, 0.5, 9, "#ff9a50", 0.8);
  // The cousins, and what everybody comes for
  stoneLion(p, -6, KERB, 5, 1, 1.15);
  stoneLion(p, 6, KERB, 5, -1, 1.15);
  for (const e of [-1, 1]) p.solid(e * 6, 5, 0.75, 1, 1);
  burner(p, 0, 9.5);
}

function burner(p: Spot, a: number, o: number) {
  const bronze = { tint: "#8a6a34", gloss: 0.75 };
  p.block(a, o, 1.35, 1.35, KERB, 0.42, { tint: "#b8b1a2", grain: "slab" });
  for (let k = 0; k < 3; k++) {
    const t = (k / 3) * TAU + 0.5;
    p.detail(
      bow(
        [
          [Math.cos(t) * 0.75, 0, Math.sin(t) * 0.75],
          [Math.cos(t) * 0.85, 0.3, Math.sin(t) * 0.85],
          [Math.cos(t) * 0.62, 0.62, Math.sin(t) * 0.62],
        ],
        0.12,
        5,
        6,
      ),
      bronze,
      a,
      0.42,
      o,
    );
  }
  p.put(
    turned(
      [
        [0.3, 0.5],
        [0.8, 0.62],
        [0.92, 0.95],
        [0.8, 1.2],
        [0.98, 1.3],
        [0.98, 1.4],
        [0.84, 1.4],
        [0.8, 1.28],
        [0, 1.28],
      ],
      18,
    ),
    bronze,
    a,
    0.42,
    o,
  );
  for (const e of [-1, 1])
    p.detail(new TorusGeometry(0.24, 0.05, 6, 12), GOLD, a + e * 1.02, 2.0, o);
  // Sticks of incense, all alight
  for (let k = 0; k < 26; k++) {
    const t = k * 2.4;
    const r = 0.12 * Math.sqrt(k) * 0.95;
    const [x, z] = [a + Math.cos(t) * r, o + Math.sin(t) * r];
    p.detail(rod(0.011, 0.62, 3), "#b3322a", x, 1.7, z);
    p.detail(
      new OctahedronGeometry(0.022),
      { tint: "#ff7a2a", glow: 1 },
      x,
      2.33,
      z,
    );
  }
  p.solid(a, o, 0.9, 0.9, 2.2);
  p.steam(a, 2.35, o, { size: 0.55, high: 3.4, thick: 0.34 });
  p.steam(a - 0.2, 2.3, o + 0.1, {
    size: 0.4,
    high: 2.4,
    thick: 0.3,
    tint: [0.78, 0.8, 0.86],
  });
}

// --- The gate to the street ----------------------------------------------------------
function gate(site: Place, p: Spot, o: number) {
  const { s, roll } = p;
  for (const [a, tall] of [
    [-9.4, 6],
    [-4.3, 8],
    [4.3, 8],
    [9.4, 6],
  ]) {
    p.block(a, o, 0.62, 0.62, KERB, 1.1, { tint: "#b8b1a2", grain: "slab" });
    p.put(rod(0.34, tall - 1.1, 12), RED, a, 1.1, o);
    p.put(rod(0.37, 0.16, 12), GOLD, a, 1.2, o);
    p.solid(a, o, 0.4, 0.4, 7);
  }
  for (const [a, y, w] of [
    [0, 6.1, 4.3],
    [0, 7.9, 4.6],
    [-6.85, 4.7, 2.6],
    [6.85, 4.7, 2.6],
    [-6.85, 6, 2.8],
    [6.85, 6, 2.8],
  ])
    p.block(a, o, w, 0.2, y, y + 0.34, { tint: "#8c1a14" }, false);
  for (const turn of [0, Math.PI]) {
    const out = turn ? -0.12 : 0.12;
    p.board("福獅宮", 0, 7.17, o + out, 5.6, 1.35, {
      turn,
      back: "#12100e",
      ink: "#f4c84c",
      edge: "#e0a52c",
      font: FONT,
    });
    for (const [a, text] of [
      [-6.85, "國泰民安"],
      [6.85, "五穀豐登"],
    ] as const)
      p.board(text, a, 5.52, o + out, 3.4, 0.86, {
        turn,
        back: "#17508a",
        ink: "#fdf3d4",
        edge: "#e0a52c",
        font: FONT,
      });
  }
  tiled(site, s, { y: 8.35, o, wide: 5.7, deep: 1.9, high: 1.35, lift: 0.8, tail: 0.18 }); // prettier-ignore
  for (const e of [-1, 1])
    tiled(site, s, { a: e * 7.1, y: 6.45, o, wide: 3.2, deep: 1.6, high: 1.05, lift: 0.55, tail: 0.16 }); // prettier-ignore
  porcelain(p, roll, 30, (t) => [
    (t * 2 - 1) * 4.8,
    9.95 + 0.7 * Math.abs(t * 2 - 1) ** 3,
    o,
  ]);
  for (const a of [-2.2, 2.2]) lantern(p, a, 5.3, o, 1.5);
}

// --- A feast ----------------------------------------------------------------------------
function feast(p: Spot, a: number, o: number) {
  const [w, d] = [8.2, 10.5];
  // Canvas in the three colours of every bag, tent and awning
  const stripes = ["#c62f2a", "#f1efe8", "#2458a8", "#f1efe8"];
  p.roof(a, o, w, d, 3.4);
  for (let k = 0; k < 16; k++) {
    const x = a - w + ((k + 0.5) / 16) * w * 2;
    for (const way of [-1, 1])
      p.put(
        slab((w * 2) / 16, 0.04, d + 0.35).rotateX(way * 0.16),
        { tint: stripes[k % 4], gloss: 0.12, glow: 0.04 },
        x,
        4.05,
        o + (way * d) / 2,
      );
  }
  for (const x of [-w, 0, w])
    for (const z of [-d, 0, d]) {
      p.put(
        rod(0.05, z ? 3.2 : 4.85, 6),
        { tint: "#aab1b6", gloss: 0.7 },
        a + x,
        KERB,
        o + z,
      );
      p.solid(a + x, o + z, 0.08, 0.08, 3);
    }
  for (let k = 0; k < 7; k++)
    p.detail(
      orb(0.09, 6, 5),
      { tint: "#ffe2a0", glow: 1 },
      a + (k - 3) * 2.2,
      4.4,
      o,
    );
  p.light(a, o - 4, 11, "#ffd9a0", 1);
  p.light(a, o + 4, 11, "#ffd9a0", 1);
  // Tables for ten, five of them
  for (const [x, z] of [
    [-4, -6.4],
    [4, -5.6],
    [0, 0],
    [-4.2, 6],
    [4.2, 6.6],
  ]) {
    const [ta, to] = [a + x, o + z];
    p.put(rod(0.92, 0.6, 16, 0.94), { tint: "#c3231d", gloss: 0.2 }, ta, 0.34, to); // prettier-ignore
    p.put(
      new CircleGeometry(0.94, 18).rotateX(-Math.PI / 2),
      { tint: "#d8302a", gloss: 0.3 },
      ta,
      0.945,
      to,
    );
    p.put(new CylinderGeometry(0.4, 0.4, 0.03, 14), { tint: "#c9b48a", gloss: 0.6 }, ta, 0.97, to); // prettier-ignore
    p.solid(ta, to, 0.75, 0.75, 1);
    // Fish, prawns, soup, and something nobody can name
    const dishes = ["#c8502c", "#e8963a", "#f0e6c8", "#5a8a3a", "#8a4a22"];
    for (let k = 0; k < 5; k++) {
      const t = (k / 5) * TAU + x;
      const [dx, dz] = [Math.cos(t) * 0.52, Math.sin(t) * 0.52];
      p.detail(
        new CylinderGeometry(0.17, 0.12, 0.04, 10),
        { tint: "#f6f3ea", gloss: 0.8 },
        ta + dx,
        0.98,
        to + dz,
      );
      p.detail(
        new SphereGeometry(0.12, 7, 4).scale(1, 0.5, 1),
        { tint: dishes[k], gloss: 0.6 },
        ta + dx,
        1.0,
        to + dz,
      );
    }
    p.steam(ta, 1.05, to, { size: 0.28, high: 0.9, thick: 0.16 });
    for (let k = 0; k < 8; k++) {
      const t = (k / 8) * TAU + 0.2;
      const [dx, dz] = [Math.cos(t) * 1.32, Math.sin(t) * 1.32];
      p.stool(p.s, ta + dx, to + dz, "#c8261c");
      if (k % 8 < 5 || p.roll() < 0.4)
        p.someone(ta + dx, to + dz, Math.atan2(-dx, -dz), p.roll() < 0.8 ? "eat" : "sit"); // prettier-ignore
    }
  }
  // Where it is cooked: two woks over a roaring flame
  for (const e of [-1, 1]) {
    const x = a + e * 1.5;
    p.put(rod(0.42, 0.62, 10), { tint: "#8d9499", gloss: 0.7 }, x, KERB, o + d + 2.2); // prettier-ignore
    p.detail(
      turned([[0, 0], [0.4, 0.06], [0.56, 0.2]], 14), // prettier-ignore
      "#26292d",
      x,
      KERB + 0.6,
      o + d + 2.2,
    );
    p.detail(
      rod(0.34, 0.12, 8, 0.2),
      { tint: "#4aa0ff", glow: 1 },
      x,
      KERB + 0.5,
      o + d + 2.2,
    );
    p.steam(x, 1.1, o + d + 2.2, { size: 0.7, high: 2.6, thick: 0.4 });
    p.solid(x, o + d + 2.2, 0.5, 0.5, 1);
    p.someone(x, o + d + 1.3, 0, "sweep", { hue: 0, things: 0 });
  }
}

// --- The theatre --------------------------------------------------------------------------
function theatre(site: Place, p: Spot) {
  const steel = { tint: "#2458a8", gloss: 0.5 };
  // On the back of a truck, its side let down
  p.block(0, -1.3, 3.3, 1.3, KERB + 0.5, 1.35, { tint: "#2c5f9e", grain: "iron" }); // prettier-ignore
  p.solid(0, -1.3, 3.3, 1.3, 4.6);
  for (const x of [-2.4, 2.4])
    p.put(new CylinderGeometry(0.44, 0.44, 2.5, 12).rotateX(Math.PI / 2), "#1b1c1f", x, KERB + 0.44, -1.3); // prettier-ignore
  p.board("palace", 0, 3, -2.1, 6.2, 3.1, { paint: palace });
  for (const e of [-1, 1]) {
    p.put(slab(0.5, 3.4, 0.5), RED, e * 3.05, 3.05, 0);
    p.put(slab(0.54, 0.16, 0.54), GOLD, e * 3.05, 1.5, 0);
    p.put(slab(0.54, 0.16, 0.54), GOLD, e * 3.05, 4.5, 0);
    p.put(slab(0.9, 1.6, 0.8), "#17181b", e * 4.2, 1.1, 0.3);
    for (const y of [0.75, 1.4])
      p.detail(new CircleGeometry(0.3, 14), "#3a3d42", e * 4.2, y, 0.71);
    p.solid(e * 4.2, 0.3, 0.45, 0.4, 2);
  }
  p.put(slab(6.6, 0.9, 0.5), RED, 0, 4.95, 0);
  p.board("獅吼掌中劇團", 0, 4.95, 0.27, 5.4, 0.72, {
    back: "#7a1410",
    ink: "#ffd85a",
    edge: "#ffd85a",
    font: FONT,
  });
  p.put(slab(6.3, 0.7, 0.3), GOLD, 0, 1.6, 0.05);
  p.board("beam2", 0, 1.6, 0.22, 6, 0.6, { paint: beam });
  for (let k = 0; k < 13; k++)
    p.detail(
      orb(0.07, 6, 5),
      { tint: ["#ff5fae", "#ffd84a", "#5fe4ff"][k % 3], glow: 1 },
      (k - 6) * 0.5,
      5.5,
      0.1,
    );
  p.put(steel.tint ? slab(6.9, 0.12, 2.8) : slab(1, 1, 1), steel, 0, 5.45, -1.2); // prettier-ignore
  p.light(0, 2.5, 9, "#ffc890", 1.2);
  // Heroes: a head of a lion, robes, two hands
  const puppet = (robe: string, hat: string) => {
    const clay = new Clay()
      .add(
        turned([[0.02, 0.5], [0.1, 0.44], [0.17, 0.2], [0.24, 0]], 10), // prettier-ignore
        { tint: robe, gloss: 0.6 },
      )
      .add(orb(0.11, 10, 8).translate(0, 0.6, 0), "#f0b860")
      .add(orb(0.15, 9, 7).translate(0, 0.61, -0.05), "#b85a1c")
      .add(
        turned([[0.12, 0.7], [0.1, 0.78], [0.02, 0.84]], 8), // prettier-ignore
        { tint: hat, gloss: 0.8 },
      )
      .add(
        new CylinderGeometry(0.012, 0.012, 0.5, 4)
          .rotateZ(-0.9)
          .translate(0.36, 0.5, 0.08),
        { tint: "#e8edf0", gloss: 1 },
      );
    for (const e of [-1, 1])
      clay
        .add(
          rod(0.05, 0.24, 6, 0.075)
            .rotateZ(-e * 1.35)
            .translate(e * 0.1, 0.4, 0.03),
          { tint: robe, gloss: 0.6 },
        )
        .add(orb(0.02, 5, 4).translate(e * 0.045, 0.62, 0.1), "#16120e");
    const mesh = new Mesh(clay.build(), built());
    mesh.castShadow = true;
    mesh.userData.moves = true;
    site.group.add(mesh);
    return mesh;
  };
  const pair = [puppet("#1d5a9a", "#e0a52c"), puppet("#b3241c", "#2f8f5a")];
  site.ticks.push((time) => {
    pair.forEach((hero, k) => {
      const side1 = k ? 1 : -1;
      const beat = time * 2.4 + k * 0.7;
      // They circle each other, then clash
      const near = 0.55 + 0.75 * (0.5 + 0.5 * Math.cos(time * 0.9));
      const [x, z] = p.s.on(side1 * near, -0.35);
      hero.position.set(x, 1.9 + 0.16 * Math.abs(Math.sin(beat)), z);
      hero.rotation.set(
        0,
        p.s.turn - side1 * (0.9 - 0.5 * Math.sin(beat)),
        side1 * 0.22 * Math.sin(beat * 1.7),
      );
    });
  });
  // Seats, most of them taken
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 6; k++) {
      const [x, z] = [(k - 2.5) * 0.95, 3.6 + r * 1.15];
      p.stool(p.s, x, z, (k + r) % 3 ? "#c8261c" : "#1b5be0");
      if (p.roll() < 0.62)
        p.someone(x, z, Math.PI, "sit", p.roll() < 0.4 ? { size: 0.72 } : {});
    }
}

// --- Under the banyan ---------------------------------------------------------------------
function shadeOf(p: Spot, a: number, o: number) {
  p.plantOf("banyan", a, o, 1.35);
  p.solid(a, o, 1.25, 1.25, 4);
  // A bench all the way round
  for (let k = 0; k < 10; k++) {
    const t = (k / 10) * TAU;
    p.put(
      slab(1.45, 0.12, 0.5).rotateY(-t + Math.PI / 2),
      STONE,
      a + Math.cos(t) * 2.35,
      0.55,
      o + Math.sin(t) * 2.35,
    );
    p.detail(
      slab(0.3, 0.36, 0.36).rotateY(-t),
      STONE,
      a + Math.cos(t) * 2.35,
      0.32,
      o + Math.sin(t) * 2.35,
    );
  }
  for (const t of [0.4, 2.1, 3.9])
    p.someone(a + Math.cos(t) * 2.4, o + Math.sin(t) * 2.4, Math.atan2(Math.cos(t), Math.sin(t)), "sit", { size: 0.96 }); // prettier-ignore
  // Two play, and five know better
  const [ca, co] = [a + 4.6, o + 1.6];
  p.put(rod(0.2, 0.6, 8, 0.14), STONE, ca, KERB, co);
  p.put(new CylinderGeometry(0.62, 0.58, 0.1, 18), STONE, ca, 0.8, co);
  // The board, and what is left of two armies
  p.detail(slab(0.66, 0.02, 0.72), "#d9b77e", ca, 0.86, co);
  for (let k = 0; k < 14; k++)
    p.detail(
      new CylinderGeometry(0.035, 0.035, 0.03, 8),
      { tint: k % 2 ? "#f3e3bd" : "#c23a2c", gloss: 0.4 },
      ca + ((k * 37) % 9) * 0.066 - 0.27,
      0.885,
      co + ((k * 23) % 10) * 0.068 - 0.31,
    );
  p.solid(ca, co, 0.45, 0.45, 0.9);
  for (const e of [-1, 1]) {
    p.put(rod(0.22, 0.42, 9, 0.2), STONE, ca + e * 1.02, KERB, co);
    p.someone(ca + e * 1.02, co, (-e * Math.PI) / 2, "sit", {
      hue: e < 0 ? 2 : 5,
    });
  }
  for (const [t, move] of [
    [1.1, "stand"],
    [1.75, "sip"],
    [2.4, "stand"],
    [4.2, "stand"],
    [5.1, "scroll"],
  ] as const)
    p.someone(
      ca + Math.cos(t) * 1.35,
      co + Math.sin(t) * 1.35,
      Math.atan2(-Math.cos(t), -Math.sin(t)),
      move,
    );
}
// What is written beside every game, and what nobody keeps to
function rules(p: Spot, a: number, o: number) {
  p.put(rod(0.03, 1.9, 5), WOOD, a, KERB, o);
  p.board("起手無回", a, 1.35, o + 0.04, 0.34, 1.24, {
    turn: 0.25,
    back: "#8a5a34",
    ink: "#fdf3d4",
    font: FONT,
    both: true,
    deep: 0.03,
  });
  p.egg("chess", a - 2.3, o - 1.8, 3.4);
}

export function makeTemple(site: Place, i: number, j: number) {
  const [x, z] = [blockAt(i), blockAt(j)];
  const p = spot(site, x, z - 1, 0, 77);
  hall(site, p);
  gate(site, p, 33.2);
  // Lanterns over the square, from the hall to the gate
  for (const a of [-9, -4.5, 0, 4.5, 9])
    garland(p, [a, 6.2, 2.4], [a * 0.95, Math.abs(a) > 8 ? 6 : 6.6, 32.6], 13, {
      sag: 1.1,
      tints: a ? ["#d8231c"] : ["#f2a81c", "#d8231c"],
    });
  for (const o of [10, 19, 28]) p.light(0, o, 13, "#ff9a5a", 0.55);
  feast(p, -23, 12.4);
  shadeOf(p, 20.5, 8);
  theatre(site, spot(site, x + 31.5, z + 24, -Math.PI / 2, 5));
  // Red paper on the ground: somebody let off crackers this morning
  for (let k = 0; k < 150; k++) {
    const t = p.roll() * TAU;
    const r = 5.5 * Math.sqrt(p.roll());
    p.detail(
      new CircleGeometry(0.03 + p.roll() * 0.035, 3).rotateX(-Math.PI / 2),
      p.roll() < 0.85 ? "#c8261c" : "#e8b0a0",
      Math.cos(t) * r,
      KERB + 0.012,
      16.5 + Math.sin(t) * r,
    );
  }
  for (const e of [-1, 1]) p.egg("cousin", e * 6, 6, 2.6);
  p.egg("banquet", -23, 12.4, 9.5);
  site.eggs.push({ id: "puppet", x: x + 26.6, z: z + 24, reach: 3.8 });
  rules(p, 27.4, 11.4);
  p.someone(-1.6, 11.6, Math.PI + 0.5, "pray");
  p.someone(1.4, 11.9, Math.PI - 0.4, "pray");
  p.someone(0.2, 12.4, Math.PI, "pray", { size: 0.7 });
  p.someone(-3.4, 7.8, Math.PI * 0.8, "stand");
  // A bench along the sunny side, and wood for the fire
  for (const o of [4, 9]) {
    p.put(slab(0.5, 0.1, 2.2), WOOD, 13.4, 0.55, o);
    p.solid(13.4, o, 0.3, 1.1, 0.6);
  }
}
