import { CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import type { BufferGeometry } from "three";
import { TAU } from "../worldKit";
import type { Coat as Clothes } from "../worldKit";
import { fireworks } from "./eggs";
import { bow, GOLD, orb, rod, slab, spot, stoneLion, turned } from "./kit";
import type { Place } from "./kit";
import { blockAt, KERB } from "./plan";

// The tall one: a stalk of bamboo made of glass, nine joints high, and on top
// of it a lion who looks out over his town with his glasses on. Every joint is
// a little wider at its ends than in its middle, as bamboo is.

const SIDES = 12;
const JOINTS = 9;
const JOINT = 13.4;
const FOOT = 13.4; // where the first joint begins
export const TOP = FOOT + JOINTS * JOINT;

export function makeTower(site: Place, i: number, j: number) {
  const [x, z] = [blockAt(i), blockAt(j)];
  const p = spot(site, x, z, 0, 9130);
  const { walls } = site;
  const ring = (r: number, y: number) =>
    Array.from({ length: SIDES + 1 }, (_, k) => {
      const a = ((k - 0.5) / SIDES) * TAU;
      return [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
    });
  const band = (
    r0: number,
    y0: number,
    r1: number,
    y1: number,
    coat: Parameters<typeof walls.quad>[3],
  ) => {
    const [low, high] = [ring(r0, y0), ring(r1, y1)];
    const wide = 2 * r0 * Math.sin(Math.PI / SIDES);
    const lean = (r0 - r1) / (y1 - y0);
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * TAU;
      const long = Math.hypot(1, lean);
      walls.quad(
        [low[k], low[k + 1], high[k + 1], high[k]],
        [Math.sin(a) / long, lean / long, Math.cos(a) / long],
        [
          [k * wide, 0],
          [(k + 1) * wide, 0],
          [(k + 1) * wide, y1 - y0],
          [k * wide, y1 - y0],
        ],
        { ...coat, seed: (31 + k * 13 + Math.round(y0 * 7.3)) % 997 },
      );
    }
  };
  // Three floors of stone for everybody, with doors to the south
  p.block(0, 0, 13.6, 13.6, KERB, 5.2, { tint: "#8d8a80", grain: "slab", cell: "front", room: "books", wide: 5.4, high: 5 }); // prettier-ignore
  p.block(0, 0, 14.4, 14.4, 5.2, 6, { tint: "#c9b88e", grain: "slab" }, false);
  p.block(0, 0, 12.6, 12.6, 6, 11.8, { tint: "#8d8a80", grain: "slab", cell: "glass", wide: 2.1, high: 2.9 }); // prettier-ignore
  p.block(0, 0, 13.2, 13.2, 11.8, 12.4, { tint: "#c9b88e", grain: "slab" }, false); // prettier-ignore
  for (const [w, y] of [
    [14.45, 5.6],
    [13.25, 12.1],
  ])
    for (const [a, o, turned2] of [
      [0, w, false],
      [0, -w, false],
      [w, 0, true],
      [-w, 0, true],
    ] as const)
      p.put(slab(turned2 ? 0.08 : w * 2, 0.1, turned2 ? w * 2 : 0.08), { tint: "#ffcf7a", glow: 0.9 }, a, y, o); // prettier-ignore

  // The stalk
  const jade = { tint: "#8fc9ad", cell: "glass", wide: 1.75, high: JOINT / 4 } as const; // prettier-ignore
  const thick = (k: number) => 11.6 - k * 0.5;
  for (let k = 0; k < JOINTS; k++) {
    const y = FOOT + k * JOINT;
    const r = thick(k);
    const [foot, waist, head] = [r * 0.985, r * 0.905, r * 1.03];
    band(foot, y, waist, y + JOINT * 0.42, { ...jade, high: (JOINT * 0.42) / 2 }); // prettier-ignore
    band(waist, y + JOINT * 0.42, head, y + JOINT * 0.95, { ...jade, high: (JOINT * 0.53) / 2 }); // prettier-ignore
    // The knot between two joints: a belt that shines at night
    band(head * 1.05, y + JOINT * 0.95, head * 1.05, y + JOINT, { tint: "#a8b89a", grain: "slab" }); // prettier-ignore
    for (const [at, size, coat] of [
      [0.95, 0.17, { tint: "#ffcf6b", gloss: 0.8, glow: 0.85 }],
      [1, 0.24, { tint: "#c9b06a", gloss: 0.8 }],
    ] as const)
      p.put(new TorusGeometry(head * 1.035, size, 5, SIDES * 4).rotateX(Math.PI / 2), coat, 0, y + JOINT * at, 0); // prettier-ignore
    // One leaf at every joint, each on another side
    const a = k * 2.399;
    p.put(
      bow([[0, 0, 0], [0, 1.9, 2.4], [0, 2.2, 5]], (t) => 0.75 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 8, 6).scale(1.7, 0.6, 1).rotateY(a), // prettier-ignore
      { tint: "#5fa87a", gloss: 0.85 },
      Math.sin(a) * head,
      y + JOINT * 0.93,
      Math.cos(a) * head,
    );
  }
  site.solids.add(x, z, 9.5, 9.5, TOP);

  // His head: he looks south, over everything he has built
  const BIG = 1.24;
  const at = TOP + 7.8;
  const put = (
    shape: BufferGeometry,
    coat: Clothes | string,
    a: number,
    y: number,
    o: number, // prettier-ignore
  ) => p.put(shape, coat, a, at + y, o);
  const face = { tint: "#f0b44c", gloss: 0.6, glow: 0.16 };
  const mane = { tint: "#b5601c", gloss: 0.55, glow: 0.12 };
  p.put(rod(7.6, 1.4, 24, 8.4), GOLD, 0, TOP, 0);
  put(new SphereGeometry(5.4, 28, 20).scale(1.06, 1, 0.98), face, 0, 0, 0);
  for (const [many, r, size, back, turn] of [
    [15, 5.6, 2.5, -0.4, 0],
    [18, 6.5, 2.7, -2.2, 0.17],
    [15, 5.6, 2.8, -4, 0],
  ])
    for (let k = 0; k < many; k++) {
      const a = (k / many) * TAU + turn;
      // Leaves of bamboo all round, longest at the sides
      put(
        new SphereGeometry(size, 8, 6)
          .scale(0.52, 1.25, 0.34)
          .rotateX(-0.25)
          .rotateZ(-a)
          .translate(Math.sin(a) * r, Math.cos(a) * r * 0.98, back),
        k % 2 ? mane : { ...mane, tint: "#8f4414" },
        0,
        0.3,
        0,
      );
    }
  put(new SphereGeometry(2.5, 20, 14).scale(1.25, 0.82, 0.9), { tint: "#fbe6bf", gloss: 0.5, glow: 0.18 }, 0, -1.7, 4.2); // prettier-ignore
  put(orb(0.85, 14, 10).scale(1.25, 0.8, 0.8), { tint: "#3a2018", gloss: 0.9 }, 0, -0.62, 6.1); // prettier-ignore
  put(bow([[-1.7, 0.2, -0.3], [-0.85, -0.5, 0.2], [0, 0, 0.3], [0.85, -0.5, 0.2], [1.7, 0.2, -0.3]], 0.13, 16, 6), "#4a2414", 0, -2.05, 6.15); // prettier-ignore
  for (const e of [-1, 1]) {
    put(orb(1.55, 14, 10).scale(1, 1.05, 0.5), face, e * 3.9, 4.6, 0.6);
    put(orb(0.95, 12, 8).scale(1, 1.05, 0.4), "#d98a6a", e * 3.95, 4.6, 1.25);
    // Glasses with a rim of light, and eyes that see everything
    put(orb(1.05, 14, 10).scale(1, 1.12, 0.45), { tint: "#fffdf4", gloss: 0.9, glow: 0.3 }, e * 1.95, 0.75, 4.75); // prettier-ignore
    put(orb(0.62, 12, 9).scale(1, 1.1, 0.5), { tint: "#2a1408", gloss: 0.95 }, e * 1.9, 0.75, 5.12); // prettier-ignore
    put(orb(0.18, 8, 6), { tint: "#ffffff", glow: 0.8 }, e * 1.68, 1.05, 5.42);
    put(new TorusGeometry(1.52, 0.17, 8, 30), { tint: "#12203a", gloss: 0.8, glow: 0.2 }, e * 1.95, 0.75, 5.35); // prettier-ignore
    put(new TorusGeometry(1.52, 0.06, 6, 30), { tint: "#8fe0ff", glow: 1 }, e * 1.95, 0.75, 5.53); // prettier-ignore
    put(rod(0.1, 3.4, 6).rotateX(Math.PI / 2 + 0.1).rotateY(e * 0.28), "#12203a", e * 3.5, 0.85, 1.9); // prettier-ignore
  }
  put(bow([[-0.5, 0, 0], [0, 0.22, 0.1], [0.5, 0, 0]], 0.13, 6, 6), "#12203a", 0, 0.85, 5.5); // prettier-ignore
  // The tip, for the lightning
  put(rod(0.5, 12, 8, 0.08), GOLD, 0, 6, -1);
  for (const y of [8, 10.5, 13]) put(orb(0.62 - y * 0.02, 10, 8), GOLD, 0, y, -1); // prettier-ignore
  put(orb(0.34, 8, 6), { tint: "#ff3a2c", glow: 1 }, 0, 18.2, -1);

  // The square before it
  const LOW = KERB + 0.05;
  walls.flat(x - 17.4, z + 13.6, x + 17.4, z + 34.6, LOW, { tint: "#b5ada0", grain: "paver" }); // prettier-ignore
  for (const e of [-1, 1]) {
    stoneLion(p, e * 5.2, KERB, 17.2, e, 1.15, "#b9b2a0");
    p.solid(e * 5.2, 17.2, 0.75, 1, 3);
    for (const o of [21.5, 28.5]) {
      p.block(e * 14.2, o, 2.4, 1.1, KERB, 0.62, { tint: "#a39d90", grain: "slab" }); // prettier-ignore
      for (const a of [-1.4, 0, 1.4]) p.plantOf("bamboo", e * 14.2 + a, o, 0.72); // prettier-ignore
    }
    p.light(e * 9, 17, 9, "#ffd9a0", 1.2);
  }
  p.put(turned([[2.1, 0], [2.1, 0.5], [1.8, 0.62], [0, 0.62]], 28), { tint: "#a39d90", gloss: 0.3 }, 0, KERB, 27.5); // prettier-ignore
  p.solid(0, 27.5, 1.7, 1.7, 0.78);
  // A star in the ground, where everybody meets
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    p.detail(new CylinderGeometry(0.02, 0.42, 1.5, 4).scale(1, 1, 0.3).rotateZ(-a).translate(Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0), { tint: "#ffb020", gloss: 0.8, glow: 0.5 }, 0, 2, 27.5); // prettier-ignore
  }
  p.put(rod(0.12, 1.2, 8, 0.08), GOLD, 0, 0.7, 27.5);
  p.board("竹節塔", 0, 7.2, 13.35, 8, 1.9, { back: "#20342c", ink: "#ffe0a0", edge: "#ffcf6b" }); // prettier-ignore
  p.board("新年快樂", -9.2, 3, 15.4, 3.6, 1.2, { back: "#b3201c", ink: "#ffe9b0", edge: "#ffd23c", deep: 0.12 }); // prettier-ignore
  p.board("準時下班", 9.2, 3, 15.4, 3.6, 1.2, { back: "#b3201c", ink: "#ffe9b0", edge: "#ffd23c", deep: 0.12 }); // prettier-ignore
  for (const e of [-1, 1])
    for (const d of [-1.7, 1.7])
      p.put(rod(0.06, 2.6, 6), "#23262b", e * 9.2 + d, KERB, 15.3);
  p.light(0, 24, 12, "#ffe0b0", 1);
  for (const [a, o, face1] of [
    [-3, 25.4, 0.7],
    [3.4, 24.8, -0.9],
    [6.5, 30.5, -2.2],
  ])
    p.someone(a, o, face1 + Math.PI, p.roll() < 0.6 ? "scroll" : "lift");
  p.someone(-13, 31, 0, "walk", { to: p.s.on(13, 31) });
  p.someone(12, 19.4, 0, "walk", { to: p.s.on(-12, 19.4) });
  const light = fireworks(site, x, TOP + 6, z);
  p.egg("fireworks", 0, 23.6, 4.4, {
    play: () => {
      const { stage } = site;
      light();
      for (let n = 0; n < 5; n++)
        window.setTimeout(() => stage.sound.play("tick"), n * 1000);
      window.setTimeout(() => stage.sound.play("win"), 5000);
    },
  });
}
