import type { Texture } from "three";
import { dice, paint, TAU } from "../worldKit";

// What the trees of LAI CITY have on their twigs, painted: one bunch of it, or
// four of them in a square, as seen by whoever stands before it.

export type Leaf = "frond" | "leaf" | "blossom" | "golden" | "blade";
type Pen = CanvasRenderingContext2D;
type Roll = () => number;

export const DOTS = 512; // across one bunch
// Where there are four: rich, rich, a little, and nothing but leaves
export const bunchesOf = (kind: Leaf) =>
  kind === "blossom" || kind === "golden" ? 2 : 1;

const MIDDLE = DOTS / 2;

function one(
  c: Pen,
  x: number,
  y: number,
  turn: number,
  long: number,
  wide: number,
  tint: string,
  vein = "#c8d89a40",
) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.fillStyle = tint;
  c.beginPath();
  c.moveTo(-long, 0);
  c.quadraticCurveTo(-long * 0.1, -wide * 1.25, long, 0);
  c.quadraticCurveTo(-long * 0.1, wide * 1.25, -long, 0);
  c.fill();
  c.strokeStyle = vein;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-long * 0.8, 0);
  c.lineTo(long * 0.8, 0);
  c.stroke();
  c.restore();
}

// Twigs that go outwards, not all of them from the same spot or it would be a
// star, with leaves on both sides of each: the lower ones dark, those on top
// light and shorter
function twigs(
  c: Pen,
  roll: Roll,
  many: number,
  long: number,
  wide: number,
  step: number,
  hue: number,
) {
  for (let layer = 0; layer < 3; layer++)
    for (let i = 0; i < many; i++) {
      const a = ((i + roll()) / many) * TAU;
      const off = 116 * roll() ** 0.8;
      const from = a + (roll() - 0.5) * 2.6;
      const [x0, y0] = [Math.cos(from) * off, Math.sin(from) * off];
      const way = a + (roll() - 0.5) * 1.1;
      const far =
        (244 - layer * 20) * (0.76 + 0.24 * roll()) -
        (x0 * Math.cos(way) + y0 * Math.sin(way));
      const bend = (roll() - 0.5) * 1.1;
      const on = (r: number) => {
        const b = way + bend * (r / far - 0.4);
        return [
          MIDDLE + x0 + Math.cos(b) * r,
          MIDDLE + y0 + Math.sin(b) * r,
          b + bend * 0.7,
        ];
      };
      c.strokeStyle = "#4a3a24";
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(MIDDLE + x0, MIDDLE + y0);
      for (let r = 20; r < far - 14; r += 24) c.lineTo(on(r)[0], on(r)[1]);
      c.stroke();
      for (let r = roll() * step; r < far; r += step) {
        const [x, y, along] = on(r);
        const young = r / far;
        for (const side of [-1, 1]) {
          const turn = along + side * (0.45 + roll() * 0.55);
          const size = long * (0.78 + roll() * 0.4);
          one(
            c,
            x + Math.cos(turn) * size * 0.9,
            y + Math.sin(turn) * size * 0.9,
            turn,
            size,
            wide * (0.85 + roll() * 0.3),
            `hsl(${hue - young * 9 + roll() * 15} ${36 + roll() * 20}% ${10 + layer * 6.5 + young * 5 + roll() * 6}%)`,
          );
        }
      }
    }
}

// A flower of the flame tree: five petals like spoons, one of them pale
function flower(c: Pen, roll: Roll, x: number, y: number, size: number) {
  const from = roll() * TAU;
  const [hue, light] = [3 + roll() * 13, 38 + roll() * 15];
  for (let k = 0; k < 5; k++) {
    const a = from + (k / 5) * TAU;
    c.fillStyle =
      k === 0
        ? `hsl(${hue + 16} 88% ${light + 20}%)`
        : `hsl(${hue + roll() * 5} 88% ${light + (roll() - 0.5) * 8}%)`;
    c.beginPath();
    c.ellipse(
      x + Math.cos(a) * size * 0.58,
      y + Math.sin(a) * size * 0.58,
      size * 0.5,
      size * 0.36,
      a,
      0,
      TAU,
    );
    c.fill();
  }
  c.fillStyle = `hsl(${hue} 80% ${light - 18}%)`;
  c.beginPath();
  c.arc(x, y, size * 0.17, 0, TAU);
  c.fill();
}

// What stands above the leaves of a golden rain tree in autumn: a loose cone
// of tiny yellow flowers, or of the paper lanterns its seeds are in
function plume(c: Pen, roll: Roll, seeds: boolean) {
  const a = roll() * TAU;
  const from = 20 + roll() * 118;
  const way = a + (roll() - 0.5) * 1.1;
  const long = 74 + roll() * 46;
  const [x, y] = [MIDDLE + Math.cos(a) * from, MIDDLE + Math.sin(a) * from];
  const [cos, sin] = [Math.cos(way), Math.sin(way)];
  c.strokeStyle = seeds ? "#8a5a3c" : "#9a9440";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + cos * long, y + sin * long);
  c.stroke();
  for (let k = 0; k < (seeds ? 44 : 96); k++) {
    const t = roll() ** 0.85;
    const off = (roll() + roll() - 1) * (26 * (1 - t) + 4);
    const [px, py] = [
      x + cos * long * t - sin * off,
      y + sin * long * t + cos * off,
    ];
    c.fillStyle = seeds
      ? `hsl(${6 + roll() * 16} ${38 + roll() * 22}% ${32 + roll() * 24}%)`
      : `hsl(${43 + roll() * 9} ${78 + roll() * 16}% ${42 + roll() * 20}%)`;
    c.beginPath();
    if (seeds)
      c.ellipse(
        px,
        py,
        4 + roll() * 2.4,
        3 + roll() * 1.6,
        roll() * TAU,
        0,
        TAU,
      );
    else c.arc(px, py, 1.7 + roll() * 1.5, 0, TAU);
    c.fill();
  }
}

function frond(c: Pen, roll: Roll) {
  // From its foot (left) to its tip
  c.lineCap = "round";
  for (let i = 0; i < 74; i++) {
    const t = i / 73;
    const long = 236 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.7;
    for (const side of [-1, 1]) {
      c.strokeStyle = `hsl(${84 + roll() * 26} ${38 + roll() * 22}% ${17 + roll() * 17}%)`;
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
}

// Bamboo: bunches of long leaves that hang from thin twigs
function blades(c: Pen, roll: Roll) {
  for (let i = 0; i < 54; i++) {
    const x = 40 + roll() * 432;
    const y = 30 + roll() * 330;
    for (let k = 0; k < 4; k++)
      one(
        c,
        x + (roll() - 0.5) * 40,
        y + 40 + roll() * 60,
        Math.PI / 2 + (roll() - 0.5) * 1.3,
        44 + roll() * 26,
        7,
        `hsl(${72 + roll() * 22} ${40 + roll() * 20}% ${20 + roll() * 22}%)`,
      );
  }
}

// How rich each of the four is
const RICH = [1, 0.8, 0.4, 0];

const draw = (kind: Leaf) => {
  const roll = dice(
    { frond: 5, leaf: 8, blossom: 9, golden: 12, blade: 14 }[kind],
  );
  const cells = bunchesOf(kind);
  const picture = paint(DOTS * cells, DOTS * cells, (c) => {
    // Hardly there, but it has a colour: from afar the gaps between the leaves
    // are not the black of nothing at all
    c.fillStyle = kind === "blossom" ? "#6a3a1214" : "#3c5a1e14";
    c.fillRect(0, 0, DOTS * cells, DOTS * cells);
    if (kind === "frond") return frond(c, roll);
    if (kind === "blade") return blades(c, roll);
    if (kind === "leaf") return twigs(c, roll, 30, 13, 6.4, 13, 92);
    RICH.forEach((much, cell) => {
      c.save();
      c.translate((cell % 2) * DOTS, Math.floor(cell / 2) * DOTS);
      if (kind === "golden") {
        twigs(c, roll, 27, 11, 4.8, 11, 90);
        for (let k = 0; k < 30 * much; k++)
          plume(c, roll, cell === 1 || (cell === 2 && k % 2 === 0));
      } else {
        // Leaves as fine as a feather
        twigs(c, roll, 29, 8.5, 3, 6.5, 94);
        for (let k = 0; k < 44 * much; k++) {
          const a = roll() * TAU;
          const r = 206 * Math.sqrt(roll());
          for (let i = 0; i < 11; i++) {
            const b = roll() * TAU;
            const off = 34 * Math.sqrt(roll());
            flower(
              c,
              roll,
              MIDDLE + Math.cos(a) * r + Math.cos(b) * off,
              MIDDLE + Math.sin(a) * r + Math.sin(b) * off,
              11 + roll() * 3,
            );
          }
        }
      }
      c.restore();
    });
  });
  picture.anisotropy = 4;
  return picture;
};

// They take a while: so they are painted ahead, one after another, while the
// files of the city are still on their way
const ready = new Map<Leaf, Texture>();
export async function sprout(breathe: () => Promise<unknown>) {
  for (const kind of ["leaf", "golden", "blossom", "frond", "blade"] as const) {
    if (!ready.has(kind)) ready.set(kind, draw(kind));
    await breathe();
  }
}
export function leaves(kind: Leaf) {
  const picture = ready.get(kind) ?? draw(kind);
  ready.delete(kind);
  return picture;
}
