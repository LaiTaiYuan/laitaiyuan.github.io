import { SphereGeometry } from "three";
import { TAU } from "../worldKit";
import { having } from "./crowd";
import type { Coat } from "./facades";
import { LINE } from "./homes";
import { balloonWall } from "./eggs";
import { bow, orb, rod, slab, spot, turned } from "./kit";
import type { Place, Spot } from "./kit";
import { blockAt, KERB } from "./plan";
import type { Painter } from "./signs";

// The night market of LAI CITY: three lanes between stalls, each with its light
// box, its tarpaulin and what it sells; games on one side, tables on the other.

const STEEL = { tint: "#b9c0c3", gloss: 0.8 };
const TOP = KERB + 0.88; // of a counter
const WIDE = 3.3;

type Goods = (p: Spot) => void;
export type Stall = {
  name: string;
  back: string;
  ink: string;
  tarp: [string, string];
  goods: Goods;
};

// --- What there is to eat ---------------------------------------------------------------
type Tint = string | { tint: string; gloss: number };
const each = (many: number, put: (k: number, t: number) => void) => {
  for (let k = 0; k < many; k++) put(k, many > 1 ? k / (many - 1) - 0.5 : 0);
};
const grill = (p: Spot, a: number, w: number) => {
  p.detail(slab(w, 0.12, 0.56), "#2b2826", a, TOP + 0.06, 0);
  p.detail(slab(w - 0.1, 0.02, 0.46), { tint: "#ff5a1c", glow: 0.7 }, a, TOP + 0.13, 0); // prettier-ignore
  p.steam(a, TOP + 0.25, 0, { size: 0.42, high: 1.5, thick: 0.5 });
};
const sticks =
  (tint: Tint, thick: number, long: number, many = 9): Goods =>
  (p) => {
    grill(p, -0.35, 1.9);
    each(
      many,
      (_, t) =>
      p.detail(rod(thick, long, 6).translate(0, -long / 2, 0).rotateX(Math.PI / 2), tint, -0.35 + t * 1.7, TOP + 0.19, 0), // prettier-ignore
    );
  };
const pot = (p: Spot, a: number, r: number, h: number, tint: Tint) => {
  p.detail(rod(r, h, 14, r * 1.02), STEEL, a, TOP, 0);
  p.detail(rod(r * 0.98, 0.02, 14, 0), tint, a, TOP + h - 0.05, 0);
  p.steam(a, TOP + h, 0, { size: r * 1.3, high: 1.7, thick: 0.62 });
};
const soup =
  (tint: Tint): Goods =>
  (p) => {
    pot(p, -0.75, 0.34, 0.42, tint);
    pot(p, 0.05, 0.3, 0.36, tint);
    each(
      4,
      (k) =>
      p.detail(turned([[0.06, 0], [0.13, 0.09]], 9), "#f4f1e8", 0.62 + (k % 2) * 0.3, TOP + (k > 1 ? 0.1 : 0), 0.1), // prettier-ignore
    );
  };
const trays =
  (tints: string[]): Goods =>
  (p) =>
    each(8, (k) => {
      const [a, o] = [(k % 4) * 0.66 - 1, k < 4 ? 0.18 : -0.2];
      p.detail(slab(0.58, 0.05, 0.34), STEEL, a, TOP + 0.03 + (k < 4 ? 0 : 0.12), o); // prettier-ignore
      each(5, (n, t) =>
        p.detail(
          orb(0.085, 6, 4).scale(1, 0.7, 1.25),
          { tint: tints[(k + (n % 2)) % tints.length], gloss: 0.35 },
          a + t * 0.46,
          TOP + 0.1 + (k < 4 ? 0 : 0.12),
          o + (n % 2 ? 0.06 : -0.05),
        ),
      );
    });
const wok =
  (tint: string, r = 0.075, many = 26): Goods =>
  (p) => {
    for (const a of [-0.72, 0.5]) {
      p.detail(turned([[0.12, 0], [0.42, 0.16], [0.5, 0.26]], 14), { tint: "#2a2a2c", gloss: 0.6 }, a, TOP, 0); // prettier-ignore
      each(many / 2, (k) => {
        const [way, out] = [k * 2.4, 0.36 * Math.sqrt((k + 0.5) / (many / 2))];
        p.detail(orb(r, 6, 5), { tint, gloss: 0.4 }, a + Math.cos(way) * out, TOP + 0.24 - out * 0.12, Math.sin(way) * out); // prettier-ignore
      });
    }
    p.steam(0.5, TOP + 0.3, 0, { size: 0.5, high: 1.6, thick: 0.55 });
  };
const buns =
  (tint: string, flat: number): Goods =>
  (p) => {
    p.detail(slab(2.2, 0.09, 0.6), { tint: "#3a3836", gloss: 0.5 }, -0.2, TOP + 0.05, 0); // prettier-ignore
    each(18, (k) =>
      p.detail(
        new SphereGeometry(0.11, 8, 4, 0, TAU, 0, Math.PI / 2).scale(1, flat, 1), // prettier-ignore
        { tint, gloss: 0.2 },
        (k % 9) * 0.24 - 1.16,
        TOP + 0.09,
        k < 9 ? 0.13 : -0.14,
      ),
    );
    p.steam(-0.3, TOP + 0.2, 0, { size: 0.45, high: 1.4, thick: 0.45 });
  };
const drinks =
  (tints: string[]): Goods =>
  (p) => {
    each(3, (k) => {
      p.detail(rod(0.19, 0.46, 12), { tint: "#dfeaf0", gloss: 0.9 }, -1.1 + k * 0.46, TOP, -0.1); // prettier-ignore
      p.detail(rod(0.175, 0.34, 12), tints[k % tints.length], -1.1 + k * 0.46, TOP + 0.02, -0.1); // prettier-ignore
    });
    each(
      8,
      (k) =>
      p.detail(rod(0.045, 0.17, 7, 0.058), { tint: tints[k % tints.length], gloss: 0.6 }, 0.36 + (k % 4) * 0.2, TOP, k < 4 ? 0.18 : -0.08), // prettier-ignore
    );
  };
const fruit =
  (tints: string[]): Goods =>
  (p) => {
    drinks(tints)(p);
    each(10, (k) => {
      const level = k < 5 ? 0 : k < 8 ? 1 : 2;
      const on = level === 0 ? k : level === 1 ? k - 5 : k - 8;
      p.detail(
        orb(0.1, 8, 6),
        { tint: tints[k % tints.length], gloss: 0.45 },
        -0.98 + on * 0.21 + level * 0.1,
        TOP + 0.1 + level * 0.16,
        0.24,
      );
    });
  };
const ice =
  (tints: string[]): Goods =>
  (p) => {
    p.detail(slab(0.42, 0.42, 0.42), { tint: "#d8ecf6", gloss: 0.95 }, -0.95, TOP + 0.24, -0.05); // prettier-ignore
    each(5, (k, t) => {
      p.detail(turned([[0.07, 0], [0.16, 0.1]], 10), "#f7f4ea", 0.3 + t * 1.7, TOP, 0.08); // prettier-ignore
      p.detail(orb(0.15, 9, 6).scale(1, 0.95, 1), { tint: tints[k % tints.length], gloss: 0.3 }, 0.3 + t * 1.7, TOP + 0.14, 0.08); // prettier-ignore
    });
  };
// Fruit in sugar, on sticks in a bundle of straw
const candied: Goods = (p) => {
  for (const a of [-0.7, 0.6]) {
    p.detail(rod(0.17, 0.62, 10), "#d8b060", a, TOP + 0.12, 0);
    each(14, (k) => {
      const [way, y] = [k * 2.4, TOP + 0.2 + (k / 14) * 0.5];
      each(3, (n) =>
        p.detail(
          orb(0.055, 7, 5),
          { tint: k % 4 === 3 ? "#f2b52c" : "#d0201c", gloss: 0.95 },
          a + Math.cos(way) * (0.24 + n * 0.09),
          y + n * 0.045,
          Math.sin(way) * (0.24 + n * 0.09),
        ),
      );
    });
  }
};
const floss: Goods = (p) => {
  each(6, (k, t) => {
    p.detail(orb(0.26, 10, 8).scale(1, 1.15, 1), ["#f7c4d8", "#c8def6", "#f8e8b0"][k % 3], t * 2.5, 2.02, 0.5); // prettier-ignore
    p.detail(rod(0.012, 0.4, 4), "#f4efe0", t * 2.5, 1.5, 0.5);
  });
  p.detail(turned([[0.2, 0], [0.46, 0.2], [0.46, 0.26]], 14), STEEL, 0, TOP, -0.05); // prettier-ignore
  p.detail(orb(0.2, 9, 6), "#f7c4d8", 0, TOP + 0.24, -0.05);
};

const RED: [string, string] = ["#c9302a", "#f2ead8"];
const BLUE: [string, string] = ["#2a62a8", "#f2ead8"];
const GREEN: [string, string] = ["#2f7d56", "#f2ead8"];
const GOLD: [string, string] = ["#e0a52c", "#f6eed8"];
export const stalls: Stall[] = [
  { name: "大腸包小腸", back: "#c4201c", ink: "#fff3c4", tarp: RED, goods: sticks({ tint: "#a83c24", gloss: 0.6 }, 0.05, 0.42) }, // prettier-ignore
  { name: "臭豆腐", back: "#1c1a18", ink: "#ffd23c", tarp: BLUE, goods: wok("#c8963c", 0.1, 22) }, // prettier-ignore
  { name: "蚵仔煎", back: "#0d57b8", ink: "#ffffff", tarp: BLUE, goods: buns("#e6c878", 0.35) }, // prettier-ignore
  { name: "鹹酥雞", back: "#f2a81c", ink: "#8a1410", tarp: GOLD, goods: trays(["#c8842c", "#d89a44", "#7a9a3a", "#b8702a"]) }, // prettier-ignore
  { name: "烤玉米", back: "#f6c61e", ink: "#2f5a1c", tarp: GREEN, goods: sticks({ tint: "#e8b42c", gloss: 0.4 }, 0.06, 0.44, 8) }, // prettier-ignore
  { name: "木瓜牛奶", back: "#ff8a2a", ink: "#fff8e6", tarp: GOLD, goods: fruit(["#f08a34", "#f2b52c", "#7fae3c"]) }, // prettier-ignore
  { name: "豬血糕", back: "#8a1c24", ink: "#fff3d8", tarp: RED, goods: sticks({ tint: "#3a1c1c", gloss: 0.4 }, 0.055, 0.34, 10) }, // prettier-ignore
  { name: "胡椒餅", back: "#a3201c", ink: "#ffd98a", tarp: RED, goods: buns("#d8a45a", 0.8) }, // prettier-ignore
  { name: "地瓜球", back: "#7a3a9a", ink: "#fff3c4", tarp: GOLD, goods: wok("#e8a838") }, // prettier-ignore
  { name: "車輪餅", back: "#f4efe0", ink: "#b0121c", tarp: BLUE, goods: buns("#c98a44", 0.55) }, // prettier-ignore
  { name: "藥燉排骨", back: "#2b1c14", ink: "#f2b52c", tarp: RED, goods: soup("#3a2010") }, // prettier-ignore
  { name: "剉冰", back: "#2c9fd8", ink: "#ffffff", tarp: BLUE, goods: ice(["#f4a0b8", "#f2c03c", "#8fc85a", "#f4f1ea"]) }, // prettier-ignore
  {
    name: "糖葫蘆",
    back: "#d8231c",
    ink: "#ffffff",
    tarp: RED,
    goods: candied,
  },
  { name: "珍珠奶茶", back: "#6a4328", ink: "#fff3d8", tarp: GOLD, goods: drinks(["#c89a6a", "#b8824e", "#8fae6a"]) }, // prettier-ignore
  { name: "蔥油餅", back: "#2f7d3a", ink: "#fff8c8", tarp: GREEN, goods: buns("#e0b868", 0.25) }, // prettier-ignore
  { name: "滷味", back: "#5a2f1c", ink: "#ffd98a", tarp: RED, goods: trays(["#6a3a1c", "#8a5a2c", "#4a6a2c", "#c89a5a"]) }, // prettier-ignore
  { name: "烤魷魚", back: "#c4201c", ink: "#ffffff", tarp: BLUE, goods: sticks({ tint: "#d88a6a", gloss: 0.5 }, 0.075, 0.42, 7) }, // prettier-ignore
  { name: "蚵仔麵線", back: "#e8d9a0", ink: "#7a1c14", tarp: GOLD, goods: soup("#a8602c") }, // prettier-ignore
  { name: "水煎包", back: "#0f6b3f", ink: "#ffffff", tarp: GREEN, goods: buns("#f2e6c8", 0.9) }, // prettier-ignore
  { name: "棉花糖", back: "#f090b8", ink: "#ffffff", tarp: ["#f090b8", "#fbf4ec"], goods: floss }, // prettier-ignore
  { name: "愛玉冰", back: "#c8d23c", ink: "#2f5a1c", tarp: GREEN, goods: ice(["#f2d06a", "#d8e08a", "#f2b52c"]) }, // prettier-ignore
  { name: "燒仙草", back: "#1f2a24", ink: "#f2d98a", tarp: GREEN, goods: soup("#1a1210") }, // prettier-ignore
];

// Light comes through the box from behind
const FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';

export function stall(p: Spot, what: Stall, guests: number) {
  const { roll, pick } = p;
  const h = WIDE / 2;
  // The cart, its wheels, and the board with what it costs
  const cart: Coat = { tint: pick(["#9aa3a6", "#b0b6b8", "#8f979a"]), grain: "iron" }; // prettier-ignore
  p.block(0, 0, h - 0.25, 0.4, KERB + 0.22, TOP, cart, false);
  p.detail(slab(WIDE - 0.4, 0.04, 0.9), STEEL, 0, TOP - 0.01, 0);
  p.solid(0, -0.2, h - 0.1, 0.62, TOP);
  for (const a of [-1.05, 1.05])
    p.detail(rod(0.16, 0.08, 10).rotateX(Math.PI / 2), "#1c1d20", a, KERB + 0.16, 0.3); // prettier-ignore
  // Four poles and a tarpaulin with stripes
  for (const a of [-1, 1])
    for (const o of [-1.25, 0.72])
      p.detail(rod(0.025, o < 0 ? 2.75 : 2.42, 4), STEEL, a * (h - 0.06), KERB, o); // prettier-ignore
  p.roof(0, -0.2, h + 0.1, 1.15);
  const six = 6;
  const { walls } = p.site;
  for (let k = 0; k < six; k++) {
    const [a0, a1] = [k, k + 1].map((v) => -h - 0.1 + (v / six) * (WIDE + 0.2));
    const [near, off] = [0.95, -1.35];
    const at = (a: number, y: number, o: number) => {
      const [x, z] = p.s.on(a, o);
      return [x, y, z];
    };
    const coat: Coat = { tint: what.tarp[k % 2] };
    walls.quad(
      [at(a0, 2.52, near), at(a1, 2.52, near), at(a1, 2.92, off), at(a0, 2.92, off)], // prettier-ignore
      [0, 1, 0],
      [[a0, 0], [a1, 0], [a1, 2.3], [a0, 2.3]], // prettier-ignore
      coat,
    );
    walls.quad(
      [at(a0, 2.92, off), at(a1, 2.92, off), at(a1, 2.52, near), at(a0, 2.52, near)], // prettier-ignore
      [0, -1, 0],
      [[a0, 0], [a1, 0], [a1, 2.3], [a0, 2.3]], // prettier-ignore
      coat,
    );
    // Its edge hangs down in scallops
    p.wall(a0, near, a1, near, k % 2 ? 2.38 : 2.34, 2.52, coat);
  }
  // The box with the name; bulbs that swing under it
  p.board(what.name, 0, 2.98, 0.86, WIDE - 0.2, 0.72, {
    back: what.back,
    ink: what.ink,
    edge: what.ink,
    deep: 0.16,
    font: FONT,
  });
  for (const a of [-0.8, 0.8]) {
    p.detail(rod(0.008, 0.34, 3), "#1c1d20", a, 2.2, 0.35);
    p.detail(orb(0.075, 8, 6), { tint: "#ffe8b8", glow: 1 }, a, 2.16, 0.35);
  }
  p.light(0, 0.9, 5.4, "#ffd59a", 1.7);
  what.goods(p);
  if (what.name === "臭豆腐") p.egg("tofu", 0, 1.5, 1.8);
  if (what.name === "珍珠奶茶") bubble(p, 0, 1.4);
  // Who sells, who queues
  p.someone((roll() - 0.5) * 1.2, -0.78, 0, pick(["hold", "stand", "chat", "sweep"]), { things: having("cap") }); // prettier-ignore
  for (let k = 0; k < guests; k++)
    p.someone(
      (k - (guests - 1) / 2) * 0.85 + (roll() - 0.5) * 0.3,
      0.95 + roll() * 0.35 + (k % 2) * 0.35,
      Math.PI + (roll() - 0.5) * 0.7,
      pick(["stand", "scroll", "hold", "chat", "eat"]),
      { size: roll() < 0.2 ? 0.68 : 0.95 + roll() * 0.1 },
    );
}

// A cup of it, and he runs as if it were nothing
export const bubble = (p: Spot, a: number, o: number) =>
  p.egg("bubble", a, o, 1.6, {
    play: () => {
      p.site.stage.boost(15);
      p.site.stage.sound.play("good");
    },
  });

// --- Games ------------------------------------------------------------------------------
const TINTS = [
  "#e8402c",
  "#f2b52c",
  "#2fae6a",
  "#2b8fe0",
  "#f27ab0",
  "#f4f1ea",
];
function booth(p: Spot, name: string, back: string, wide: number) {
  const h = wide / 2;
  p.block(0, -2.2, h, 0.05, KERB, 2.6, { tint: "#2b3a5a" });
  for (const a of [-1, 1]) {
    p.block(a * h, -1.1, 0.04, 1.1, KERB, 2.6, { tint: "#33456a" });
    p.detail(rod(0.035, 2.9, 5), STEEL, a * h, KERB, 0.2);
  }
  p.block(0, 0, h, 0.2, KERB, 0.95, { tint: back });
  p.wall(-h - 0.1, 0.5, h + 0.1, 0.5, 2.72, 2.76, { tint: back });
  p.block(0, -0.9, h + 0.1, 1.42, 2.72, 2.8, { tint: back }, false);
  p.board(name, 0, 3.22, 0.5, wide, 0.86, { back, ink: "#fff8e0", edge: "#ffd84a", deep: 0.16, font: FONT }); // prettier-ignore
  each(
    Math.round(wide / 0.4),
    (_, t) =>
    p.detail(orb(0.05, 6, 4), { tint: "#ffe39a", glow: 1 }, t * wide, 2.68, 0.54), // prettier-ignore
  );
  p.light(0, 1, 7.5, "#ffe0b0", 1.7);
  p.light(0, -1.2, 4, "#ffe0b0", 1.8);
}
// Balloons on a wall, and a row of toys above them
function balloons(p: Spot) {
  booth(p, "射氣球", "#c4201c", 5);
  p.egg("balloon", 0, 1.7, 2.6, { play: balloonWall(p.site, p, TINTS) });
  each(6, (k, t) => plush(p, t * 4.2, 2.42, -1.95, TINTS[k % 5]));
  p.someone(-0.9, 1, Math.PI, "lift");
  p.someone(0.9, 1.2, Math.PI, "stand", { size: 0.7 });
}
function plush(p: Spot, a: number, y: number, o: number, tint: string) {
  p.detail(orb(0.14, 9, 7), tint, a, y, o);
  p.detail(orb(0.11, 9, 7), tint, a, y + 0.19, o + 0.03);
  for (const e of [-1, 1])
    p.detail(orb(0.045, 6, 5), tint, a + e * 0.08, y + 0.29, o + 0.02);
}
function fishing(p: Spot) {
  booth(p, "撈金魚", "#0d57b8", 4.6);
  p.egg("goldfish", 0, 2.4, 2.8);
  for (const a of [-1.15, 1.15]) {
    p.block(a, 1.7, 1.05, 0.75, KERB, 0.56, { tint: "#2b8fe0" });
    p.detail(slab(1.96, 0.02, 1.36), { tint: "#6ac0e8", gloss: 0.96 }, a, 0.57, 1.7); // prettier-ignore
    each(13, (k) =>
      p.detail(
        orb(0.05, 6, 4)
          .scale(0.6, 0.4, 1.7)
          .rotateY(k * 2.1),
        { tint: k % 4 ? "#ff6a1c" : "#f4f1ea", gloss: 0.7 },
        a + Math.sin(k * 5.1) * 0.8,
        0.585,
        1.7 + Math.cos(k * 3.7) * 0.5,
      ),
    );
    p.stool(p.s, a, 2.85, "#d8352a");
    p.someone(a, 2.8, Math.PI, "sit", { size: 0.72 });
  }
}
function rings(p: Spot) {
  booth(p, "套圈圈", "#2f7d56", 5.4);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      const [a, o] = [(i - 3.5) * 0.6, -0.55 - j * 0.42];
      if ((i + j) % 3 === 0)
        plush(p, a, KERB + 0.16 + j * 0.16, o, TINTS[(i * 3 + j) % 6]);
      else
        p.detail(turned([[0.07, 0], [0.075, 0.2], [0.03, 0.28], [0.03, 0.38]], 8), { tint: ["#2f7a3c", "#8a4a1c", "#4a7ab0"][(i + j * 2) % 3], gloss: 0.9 }, a, KERB + j * 0.16, o); // prettier-ignore
      if (i === 0)
        p.block(0, o, 2.5, 0.2, KERB, KERB + 0.01 + j * 0.16, { tint: "#8a6a44", grain: "planks" }, false); // prettier-ignore
    }
  p.someone(0.6, 1.1, Math.PI, "lift");
  p.someone(-0.7, 1.3, Math.PI, "greet", { size: 0.72 });
}
const table: Painter = (c, w, h) => {
  c.fillStyle = "#123a7a";
  c.fillRect(0, 0, w, h);
  for (let k = 0; k < 46; k++) {
    c.fillStyle = ["#ffd84a", "#ff5a6e", "#8fe0ff"][k % 3];
    c.beginPath();
    c.arc(
      ((k * 0.381) % 1) * w * 0.86 + w * 0.07,
      (0.08 + (k / 46) * 0.84) * h,
      w * 0.02,
      0,
      TAU,
    );
    c.fill();
  }
  c.strokeStyle = "#f4f1ea";
  c.lineWidth = w * 0.02;
  c.beginPath();
  c.arc(w / 2, h * 0.3, w * 0.24, 0, TAU);
  c.stroke();
};
function pinball(p: Spot) {
  booth(p, "彈珠台", "#7a3a9a", 5.4);
  each(5, (k, t) => {
    const a = t * 4.2;
    p.block(a, 1.15, 0.38, 0.62, KERB, 0.86, { tint: TINTS[k] });
    p.board("table", a, 1.32, 0.62, 0.72, 0.7, { back: "#123a7a", ink: "#ffd84a", paint: table }); // prettier-ignore
    p.stool(p.s, a, 2.15, "#2b6fc0");
    if (k % 2 === 0) p.someone(a, 2.1, Math.PI, "sit", { size: 0.75 });
  });
}

// --- The way in -----------------------------------------------------------------------
const crest: Painter = (c, w, h) => {
  c.fillStyle = "#1a0f2a";
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h * 0.54);
  const u = h / 100;
  for (const e of [-1, 1]) {
    c.fillStyle = "#c8741c";
    c.beginPath();
    c.arc(e * 26 * u, -26 * u, 11 * u, 0, TAU);
    c.fill();
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    c.fillStyle = k % 2 ? "#e8921c" : "#f2b52c";
    c.beginPath();
    c.arc(Math.cos(a) * 30 * u, Math.sin(a) * 30 * u, 11 * u, 0, TAU);
    c.fill();
  }
  c.fillStyle = "#ffe0a0";
  c.beginPath();
  c.arc(0, 0, 27 * u, 0, TAU);
  c.fill();
  c.fillStyle = "#2a1810";
  for (const e of [-1, 1]) {
    c.beginPath();
    c.arc(e * 10 * u, -4 * u, 3.6 * u, 0, TAU);
    c.fill();
  }
  c.beginPath();
  c.moveTo(-6 * u, 5 * u);
  c.lineTo(6 * u, 5 * u);
  c.lineTo(0, 12 * u);
  c.fill();
  c.strokeStyle = "#2a1810";
  c.lineWidth = 2.4 * u;
  c.beginPath();
  c.arc(-6 * u, 12 * u, 6 * u, 0, Math.PI);
  c.arc(6 * u, 12 * u, 6 * u, 0, Math.PI);
  c.stroke();
};
function gate(p: Spot) {
  const HALF = 5.2;
  for (const e of [-1, 1]) {
    for (const [
      da,
      d,
    ] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) // prettier-ignore
      p.put(rod(0.055, 6.2, 5), "#d8352a", e * HALF + da, KERB, d);
    each(7, (k) => {
      p.put(slab(0.8, 0.06, 0.8), "#d8352a", e * HALF, KERB + 0.4 + k * 0.94, 0); // prettier-ignore
      p.detail(orb(0.08, 7, 5), { tint: k % 2 ? "#ffd84a" : "#ff7ab8", glow: 1 }, e * HALF, KERB + 0.86 + k * 0.94, 0.42); // prettier-ignore
    });
    p.solid(e * HALF, 0, 0.45, 0.45, 6);
  }
  const over: [number, number, number][] = [
    [-HALF, 6.2, 0],
    [-3, 7.5, 0],
    [0, 7.95, 0],
    [3, 7.5, 0],
    [HALF, 6.2, 0],
  ];
  p.put(bow(over, 0.14, 18, 6), "#d8352a", 0, 0, 0);
  p.put(bow(over, 0.05, 24, 5), { tint: "#ff5fae", glow: 1 }, 0, -0.05, 0.16);
  for (const back of [0, Math.PI]) {
    const out = back ? -0.16 : 0.16;
    p.board("獅子夜市", 0, 6.35, out, 8.4, 1.75, {
      turn: back,
      back: "#1a0f2a",
      ink: "#ffd84a",
      edge: "#ff5fae",
      deep: 0.2,
      font: FONT,
    });
    p.board("crest", 0, 8.75, out, 1.9, 1.9, {
      turn: back,
      back: "#1a0f2a",
      ink: "#ffd84a",
      edge: "#ff5fae",
      deep: 0.2,
      paint: crest,
    });
  }
  each(
    24,
    (k, t) =>
    p.detail(orb(0.07, 6, 5), { tint: k % 2 ? "#ffe39a" : "#ff9ac8", glow: 1 }, t * 9, 5.35 + (k % 2) * 0.02, 0.2), // prettier-ignore
  );
  p.light(0, 0, 11, "#ff9ab0", 1.2);
}

export function makeMarket(site: Place, i: number, j: number) {
  const [x, z] = [blockAt(i), blockAt(j)];
  const p = spot(site, x, z, 0, 57);
  site.walls.flat(x - 33.4, z - 33.4, x + 33.4, z + 33.4, KERB + 0.01, { tint: "#6d6c6a", grain: "asphalt" }); // prettier-ignore
  // Three lanes, stalls on both sides, a way across in the middle
  const PITCH = WIDE + 0.35;
  let n = 0;
  for (const lane of [-10.4, 0, 10.4])
    for (const e of [-1, 1])
      for (const half of [-1, 1])
        for (let k = 0; k < 6; k++) {
          const o = half * (3.6 + (k + 0.5) * PITCH);
          const turn = (-e * Math.PI) / 2;
          const from = spot(site, x + lane + e * 3.55, z + o, turn, 200 + n);
          stall(
            from,
            stalls[(n * 7 + Math.floor(n / 22) * 3) % stalls.length],
            lane === 0 ? 1 + (n % 3) : n % 2,
          );
          n++;
        }
  // Bulbs from one side to the other, all the way
  for (const lane of [-20, -10.4, 0, 10.4])
    for (let k = 0; k < 13; k++) {
      const o = -27 + k * 4.5;
      const [from, to] = k % 2 ? [-2.5, 2.5] : [2.5, -2.5];
      const line: [number, number, number][] = [
        [lane + from, 3.75, o],
        [lane, 3.4, o + 2.2],
        [lane + to, 3.75, o + 4.5],
      ];
      p.detail(bow(line, 0.01, 6, 3), "#1c1d20", 0, 0, 0);
      each(6, (m) => {
        const t = (m + 0.5) / 6;
        p.detail(
          orb(0.055, 6, 5),
          { tint: ["#ffe39a", "#ffc46a", "#ff9a8a"][m % 3], glow: 1 },
          lane + from + (to - from) * t,
          3.72 - 1.32 * t * (1 - t),
          o + 4.5 * t,
        );
      });
    }
  gate(spot(site, x, z - LINE - 1.4, Math.PI, 3));
  gate(spot(site, x, z + LINE + 1.4, 0, 4));
  // Games to the west, tables to the east
  for (const [o, make] of [
    [-22, balloons],
    [-11, fishing],
    [11, rings],
    [22, pinball],
  ] as const)
    make(spot(site, x - 25.5, z + o, Math.PI / 2, 40 + o));
  for (let k = 0; k < 15; k++) {
    const [a, o] = [20.4 + (k % 3) * 4.4, -20 + Math.floor(k / 3) * 9];
    p.detail(rod(0.62, 0.05, 16, 0.62), "#d8352a", a, KERB + 0.7, o);
    p.detail(rod(0.62, 0.001, 16, 0), "#d8352a", a, KERB + 0.75, o);
    p.detail(rod(0.04, 0.7, 6), STEEL, a, KERB, o);
    p.solid(a, o, 0.45, 0.45, 0.9);
    for (let m = 0; m < 4; m++) {
      const way = (m / 4) * TAU + 0.6 + k;
      const [sa, so] = [a + Math.sin(way) * 0.98, o + Math.cos(way) * 0.98];
      p.stool(p.s, sa, so, m % 2 ? "#2b6fc0" : "#d8352a");
      if (p.roll() < 0.62)
        p.someone(sa, so, way + Math.PI, p.roll() < 0.7 ? "eat" : "sit", {
          size: p.roll() < 0.2 ? 0.72 : 1,
        });
      if (m % 2)
        p.detail(turned([[0.06, 0], [0.12, 0.08]], 9), "#f4f1e8", a + Math.sin(way) * 0.35, KERB + 0.75, o + Math.cos(way) * 0.35); // prettier-ignore
    }
    if (k % 3 === 1) {
      p.detail(rod(0.03, 3.3, 5), STEEL, a + 2.2, KERB, o);
      p.detail(orb(0.13, 9, 7), { tint: "#fff0c8", glow: 1 }, a + 2.2, 3.5, o);
      p.light(a, o, 9, "#ffe0b0", 1.5);
    }
  }
  // Those who only look
  for (let k = 0; k < 20; k++) {
    const lane = [-10.4, 0, 0, 10.4][k % 4];
    const off = (k % 2 ? 0.55 : -0.55) + (p.roll() - 0.5) * 0.4;
    site.posts.push({
      x: x + lane + off,
      z: z - LINE + 3,
      heading: 0,
      move: "walk",
      to: [x + lane + off, z + LINE - 3],
      things: [0, having("cup"), having("cap"), having("bag"), having("phone")][k % 5], // prettier-ignore
      size: k % 6 === 5 ? 0.68 : 0.95 + p.roll() * 0.1,
    });
  }
}
