import { Shape, TorusGeometry } from "three";
import type { Matrix4 } from "three";
import { PAINT } from "../paints";
import {
  at,
  ball,
  box,
  Clay,
  dice,
  drum,
  lathe,
  limb,
  plate,
  polygon,
  TAU,
  v3,
} from "../worldKit";
import {
  along,
  brick,
  circle,
  cord,
  GROUND,
  guardian,
  island,
  lane,
  PI,
  place,
  prints,
  pulse,
  segment,
  skyline,
  thing,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// New York as a comic: halftone shadows, ink lines, cabs that never stop, a
// rat with a slice of pizza, and the lion as Liberty with a very bright idea.
const INK = "#14121c";
const RED = "#ef2b3d";
const YELLOW = "#ffd21f";
const CYAN = "#22b8f0";
const PINK = "#ff5fa2";
const PATINA = "#5cc9a7";
const PATINA_DEEP = "#2f9c86";

// The jagged bang of a comic, `points` teeth, with a hole when `hole` > 0
function burst(points: number, inner: number, hole = 0, seed = 3) {
  const roll = dice(seed);
  const ring = (k: number, out: number) =>
    Array.from({ length: points * 2 }, (_, i) => {
      const a = (i / points / 2) * TAU;
      const r = (i % 2 ? inner : 0.86 + roll() * 0.28) * out * k;
      return [Math.cos(a) * r, Math.sin(a) * r] as const;
    });
  const shape = polygon(ring(1, 1));
  if (hole) {
    const cut = new Shape();
    ring(hole, 1).forEach(([x, y], i) =>
      i ? cut.lineTo(x, y) : cut.moveTo(x, y),
    );
    cut.closePath();
    shape.holes.push(cut);
  }
  return shape;
}

// Lit windows on the two sides of a block one can see
function windows(
  clay: Clay,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  y: number,
  tint: string,
  seed: number,
  size = 0.24,
) {
  const roll = dice(seed);
  const cols = Math.max(2, Math.round(w / 0.52));
  const rows = Math.max(2, Math.round(h / 0.62));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const lit = roll() > 0.35;
      clay.add(
        brick(size, size * 1.35, 0.06),
        { tint: lit ? tint : INK, glow: lit ? 0.6 : 0, gloss: 0.6 },
        at(
          x + ((i + 0.5) / cols - 0.5) * w * 0.9,
          y + ((j + 0.5) / rows) * h,
          z + d / 2,
        ),
      );
    }
}
function tower(
  clay: Clay,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  tint: string,
  lit: string,
  seed: number,
) {
  clay.from(x, GROUND, z, 0.35 + (seed % 5) * 0.09);
  clay.add(brick(w, h, d), { tint, gloss: 0.2 }, at(x, GROUND + h / 2, z));
  clay.add(
    brick(w + 0.16, 0.18, d + 0.16),
    { tint: INK },
    at(x, GROUND + h, z),
  );
  windows(clay, x, z, w, h - 0.7, d, GROUND + 0.3, lit, seed + 11);
}

function empireState(clay: Clay, x: number, z: number) {
  clay.from(x, GROUND, z, 0.8);
  for (const [w, y, h] of [
    [2.9, 0, 2.2],
    [2.4, 2.2, 5.6],
    [1.9, 7.8, 1.5],
    [1.3, 9.3, 0.9],
    [0.8, 10.2, 0.7],
  ]) {
    clay.add(
      brick(w, h, w * 0.8),
      { tint: "#ffe08a", to: "#ffc13b", gloss: 0.3 },
      at(x, GROUND + y + h / 2, z),
    );
    for (let i = 0; i < Math.round(w / 0.4); i++)
      clay.add(
        brick(0.14, h - 0.24, 0.06),
        { tint: "#3a5cc9", gloss: 0.7, glow: 0.15 },
        at(
          x + (i - (Math.round(w / 0.4) - 1) / 2) * 0.36,
          GROUND + y + h / 2,
          z + w * 0.4 + 0.01,
        ),
      );
  }
  clay.add(
    limb(v3(x, GROUND + 10.8, z), v3(x, GROUND + 13.4, z), 0.2, 0.03, 8),
    { tint: "#dfe6f2", gloss: 0.9 },
  );
}

function liberty(clay: Clay, on: Matrix4) {
  const green = { tint: PATINA, gloss: 0.3 };
  clay.add(brick(2, 0.5, 2), "#c9b79a", upon(on, 0, 0.25, 0));
  clay.add(brick(1.5, 1.9, 1.5), "#e2d2b2", upon(on, 0, 1.4, 0));
  clay.add(brick(1.72, 0.2, 1.72), "#c9b79a", upon(on, 0, 2.4, 0));
  clay.add(
    lathe(
      [
        [0, 2.5],
        [0.62, 2.5],
        [0.56, 3.2],
        [0.5, 4.1],
        [0.42, 4.8],
        [0.3, 5.1],
        [0, 5.2],
      ],
      14,
    ),
    { tint: PATINA_DEEP, to: PATINA, gloss: 0.3 },
    on.clone(),
  );
  for (let i = 0; i < 5; i++)
    clay.add(
      limb(
        v3((i - 2) * 0.2, 2.6, 0.5),
        v3((i - 2) * 0.09 - 0.05, 4.6, 0.36),
        0.07,
        0.04,
        6,
      ),
      PATINA_DEEP,
      on.clone(),
    );
  clay.add(ball(0.3, 0.36, 0.3, 14, 10), green, upon(on, 0, 5.5, 0.04));
  clay.add(
    new TorusGeometry(0.31, 0.05, 6, 16),
    PATINA_DEEP,
    upon(on, 0, 5.66, 0.04, PI / 2 - 0.2),
  );
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 6) * PI * 0.8;
    clay.add(
      limb(
        v3(Math.sin(a) * 0.3, 5.7 + Math.cos(a) * 0.14, 0.04),
        v3(Math.sin(a) * 0.72, 5.8 + Math.cos(a) * 0.62, -0.02),
        0.05,
        0.012,
        6,
      ),
      green,
      on.clone(),
    );
  }
  clay.add(
    limb(v3(0.36, 4.75, 0), v3(0.62, 6.2, 0.05), 0.15, 0.1, 8),
    green,
    on.clone(),
  );
  clay.add(
    lathe(
      [
        [0.06, 0],
        [0.2, 0.3],
        [0.16, 0.34],
        [0, 0.3],
      ],
      10,
    ),
    PATINA_DEEP,
    upon(on, 0.63, 6.2, 0.05),
  );
  clay.add(
    ball(0.17, 0.26, 0.17, 10, 8),
    { tint: YELLOW, glow: 0.9 },
    upon(on, 0.63, 6.68, 0.05),
  );
  clay.add(
    limb(v3(-0.36, 4.7, 0), v3(-0.44, 4.1, 0.3), 0.15, 0.12, 8),
    green,
    on.clone(),
  );
  clay.add(
    brick(0.4, 0.62, 0.12),
    green,
    upon(on, -0.4, 4.3, 0.42, -0.3, 0.3, 0.2),
  );
}

const usa: Country = {
  look: {
    bright: true,
    fog: "#bfeaf9",
    key: [1.1, 1.05, 0.95],
    sky: [0.6, 0.62, 0.7],
    ground: [0.36, 0.3, 0.4],
    rim: [0, 0, 0],
    dye: {
      [PAINT.desk]: YELLOW,
      [PAINT.deskSide]: "#f08a12",
      [PAINT.deskLeg]: RED,
      [PAINT.deskFoot]: "#a81526",
      [PAINT.chair]: CYAN,
      [PAINT.shirt]: "#ffffff",
      [PAINT.denim]: "#2b57d6",
      [PAINT.denimDeep]: "#1d3fa8",
      [PAINT.cuff]: "#8fb4ff",
      [PAINT.band]: RED,
      [PAINT.cups]: "#2b57d6",
      [PAINT.lamp]: PINK,
      [PAINT.lampLight]: "#ff9cc6",
      [PAINT.lampBase]: "#b3256a",
      [PAINT.machine]: "#fff3d6",
      [PAINT.keyboard]: "#7a3df0",
      "#7cc46a": "#ff9cc6",
      "#0a47d8": "#2b57d6",
      "#7db8ff": CYAN,
      "#2e8bff": CYAN,
      "#ffb020": YELLOW,
    },
    // Benday dots that grow as the light goes, and a pen line around it all
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 g = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uDot / 5.2;
        float d = length(fract(g) - 0.5);
        float dark = 1.0 - smoothstep(0.03, 0.46, key);
        float ink = smoothstep(0.07, -0.07, d - 0.74 * dark);
        vec3 c = mix(tint * 1.14, tint * vec3(0.34, 0.27, 0.5), ink);
        c = mix(c, vec3(1.0), vCoat.x * box * 0.85);
        return mix(c, vec3(0.006, 0.005, 0.012), outline(edge, n, 0.67, 0.75));
      }`,
  },
  sky: {
    // A page of a comic: a burst of rays, clouds of dots
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = mix(vec3(0.99, 0.95, 0.78), vec3(0.42, 0.83, 0.97), smoothstep(-0.34, 0.2, p.y));
        vec2 o = p - vec2(0.22, 0.02);
        float ray = step(0.5, fract(atan(o.y, o.x) / 6.2832 * 15.0 + t * 0.35));
        c = mix(c, mix(c, vec3(1.0, 0.93, 0.42), 0.55), ray * smoothstep(0.75, 0.1, length(o)));
        c = mix(c, c * mix(vec3(1.0), a + 0.45, 0.6), cloud(p, vec2(-0.42, 0.26), 0.2) * 0.4);
        // Dots that swell towards the corners, in the section's colours
        vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * g / 13.0;
        float d = length(fract(q) - 0.5);
        float swell = smoothstep(0.24, 0.7, length(p * vec2(1.0, 1.3) - vec2(0.05, 0.0)));
        c = mix(c, mix(vec3(0.98, 0.33, 0.56), vec3(1.0, 0.8, 0.1), step(p.x, 0.0)), smoothstep(0.05, -0.05, d - swell * 0.55) * 0.85);
        float w = fbm(g * 0.0042 + vec2(t * 0.4, 0.0));
        float e = length(fract(q * 1.6) - 0.5);
        c = mix(c, vec3(1.0), smoothstep(0.06, -0.06, e - smoothstep(0.5, 0.72, w) * 0.72) * 0.9);
        return c;
      }`,
    specks: {
      amount: 70,
      size: [8, 20],
      palette: [RED, YELLOW, CYAN, PINK, "#7a3df0", "#ffffff"],
      fall: 46,
      sway: 40,
      spin: 0.3,
      // Ticker tape: slips of paper with a black edge
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float f = abs(cos(t * (1.4 + seed * 2.0) + seed * 20.0));
          vec2 d = abs(q) - vec2(0.62, 0.34 * max(f, 0.14));
          float e = max(d.x, d.y);
          return vec4(mix(tint * (0.7 + 0.3 * f), vec3(0.05), smoothstep(-0.12, -0.05, e)), smoothstep(0.05, 0.0, e));
        }`,
    },
  },
  haze: 0.8,
  span: 17.6,
  without: ["floor", "mug", "books", "succulent", "pothos"],
  voice: "marimba",
  // When the Saints Go Marching In
  song: [
    [null, 1],
    [0, 1],
    [4, 1],
    [5, 1],
    [7, 4],
    [null, 1],
    [0, 1],
    [4, 1],
    [5, 1],
    [7, 4],
    [null, 1],
    [0, 1],
    [4, 1],
    [5, 1],
    [7, 2],
    [4, 2],
    [0, 2],
    [4, 2],
    [2, 6],
  ],
  beat: 0.2,
  gate(clay) {
    clay.add(
      plate(burst(13, 0.78, 0.66), 0.12, 0.02),
      { tint: RED, gloss: 0.3 },
      at(0, 0, 0, 0, 0, 0, 1.5),
    );
    clay.add(
      plate(burst(13, 0.78, 0.76), 0.12, 0.02),
      { tint: YELLOW, gloss: 0.3 },
      at(0, 0, 0.08, 0, 0, 0, 1.28),
    );
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const set = new Clay();
    island(set, {
      top: { tint: "#77839c", gloss: 0.1 },
      rim: { tint: "#d9d4c8", gloss: 0.2 },
      under: { tint: "#8b5a3c", gloss: 0.1 },
    });
    // The avenue goes round the block: kerb, asphalt, dashes, crossings
    const road = 7.75;
    lane(set, road, 2.1, { tint: "#3c4358", gloss: 0.1 });
    along(road, 26, (on) =>
      set.add(brick(0.09, 0.03, 0.7), { tint: YELLOW, glow: 0.3 }, on),
    );
    for (const a of [1.1, 2.05])
      for (let i = -3; i <= 3; i++)
        set.add(
          brick(0.16, 0.03, 0.9),
          { tint: "#ffffff", glow: 0.2 },
          at(
            Math.cos(a) * (road + i * 0.27),
            GROUND + 0.07,
            Math.sin(a) * (road + i * 0.27),
            0,
            -a,
          ),
        );

    // The skyline
    tower(set, -8.1, -6.6, 1.7, 7.2, 1.6, PINK, YELLOW, 1);
    tower(set, -6.2, -7.6, 2.0, 9.6, 1.8, CYAN, "#fff6b0", 2);
    tower(set, -4.1, -6.8, 1.9, 8.0, 1.7, "#7a3df0", YELLOW, 3);
    tower(set, 2.7, -8.1, 1.8, 10.0, 1.5, RED, YELLOW, 6);
    tower(set, 8.0, -6.6, 1.8, 7.8, 1.7, CYAN, "#fff6b0", 8);
    const highest = [
      skyline(stage, 0.78, (clay) =>
        tower(clay, -2.2, -8.2, 1.7, 11.2, 1.5, "#ff8a2a", "#fff6b0", 4),
      ),
      skyline(stage, 0.9, (clay) => empireState(clay, 5.4, -7.2)),
    ];
    // Water tanks on two of the roofs
    for (const [x, y, z] of [
      [-8.1, 3.1, -6.6],
      [8.0, 3.7, -6.6],
      [-4.1, 3.9, -6.8],
    ]) {
      set.from(x, y, z, 1.0);
      for (const s of [-1, 1])
        for (const k of [-1, 1])
          set.add(
            limb(
              v3(x + 0.32 * s, y, z + 0.32 * k),
              v3(x + 0.26 * s, y + 0.5, z + 0.26 * k),
              0.04,
              0.04,
              5,
            ),
            INK,
          );
      set.add(drum(0.46, 0.8, 14), "#a4633a", at(x, y + 0.5, z));
      set.add(
        lathe(
          [
            [0.54, 0],
            [0, 0.42],
          ],
          14,
        ),
        INK,
        at(x, y + 1.3, z),
      );
    }
    set.from(-8.7, GROUND, -3.4, 0.9);
    liberty(set, place(-8.5, -3.6, 0.5, 1.12));

    // Patience and Fortitude, the library's lions
    set.from(-4.8, GROUND, 3.2, 1.0);
    guardian(set, place(-4.8, 3.2, 0.32, 0.98), {
      fur: "#efe4cf",
      mane: "#d2c2a2",
      muzzle: "#fff8ea",
      base: "#c9b79a",
      phones: RED,
    });
    set.from(4.8, GROUND, 3.2, 1.0);
    guardian(set, place(4.8, 3.2, -0.32, 0.98), {
      fur: "#efe4cf",
      mane: "#d2c2a2",
      muzzle: "#fff8ea",
      base: "#c9b79a",
      phones: "#2b57d6",
    });

    // A hot-dog cart under its umbrella
    set.from(8.5, GROUND, -1.4, 1.0);
    const cart = place(8.4, -1.7, -0.35);
    set.add(
      box(1.9, 1.1, 1.1, 0.08),
      { tint: "#eef3fa", gloss: 0.9 },
      upon(cart, 0, 1.0, 0),
    );
    set.add(brick(1.94, 0.34, 1.14), RED, upon(cart, 0, 1.2, 0));
    for (const s of [-1, 1])
      set.add(
        new TorusGeometry(0.34, 0.09, 6, 16),
        INK,
        upon(cart, 0.6 * s, 0.36, 0.56),
      );
    set.add(
      limb(v3(0, 1.5, 0), v3(0, 3.5, 0), 0.05, 0.05, 6),
      INK,
      cart.clone(),
    );
    for (let i = 0; i < 10; i++) {
      set.add(
        segment(
          [
            [1.5, 3.1],
            [1.05, 3.52],
            [0.5, 3.8],
            [0.01, 3.9],
          ],
          (i / 10) * TAU,
          TAU / 10,
        ),
        { tint: i % 2 ? YELLOW : RED, gloss: 0.3 },
        cart.clone(),
      );
    }
    const dog = upon(cart, -0.2, 1.78, 0.2, 0, 0.5);
    set.add(
      limb(v3(-0.5, 0, 0), v3(0.5, 0, 0), 0.22, 0.22, 10),
      "#e8a35a",
      dog.clone(),
    );
    set.add(
      limb(v3(-0.62, 0.14, 0), v3(0.62, 0.14, 0), 0.14, 0.14, 10),
      { tint: "#c8402c", gloss: 0.8 },
      dog.clone(),
    );
    set.add(
      cord(
        [
          [-0.5, 0.29, 0.05],
          [-0.25, 0.29, -0.06],
          [0, 0.29, 0.05],
          [0.25, 0.29, -0.06],
          [0.5, 0.29, 0.05],
        ],
        0.03,
        20,
        5,
      ).applyMatrix4(dog),
      YELLOW,
    );
    // A hydrant and a manhole
    set.from(2.3, GROUND, 5.2, 1.05);
    set.add(drum(0.34, 0.14, 14), RED, at(2.3, GROUND, 5.2));
    set.add(drum(0.25, 0.8, 14), RED, at(2.3, GROUND, 5.2));
    set.add(ball(0.27, 0.22, 0.27, 12, 8), RED, at(2.3, GROUND + 0.84, 5.2));
    set.add(
      limb(
        v3(1.9, GROUND + 0.55, 5.2),
        v3(2.7, GROUND + 0.55, 5.2),
        0.11,
        0.11,
        8,
      ),
      YELLOW,
    );
    set.add(
      drum(0.5, 0.05, 22),
      { tint: "#565f76", gloss: 0.7 },
      at(-3.6, GROUND, 5.0),
    );

    // On the desk: a doughnut, the coffee everybody carries, a pizza box
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0],
          [0.3, 0],
          [0.4, 0.95],
          [0, 0.95],
        ],
        20,
      ),
      { tint: "#ffffff", gloss: 0.3 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0.345, 0.3],
          [0.385, 0.72],
        ],
        20,
      ),
      "#2b57d6",
      at(-2.95, 0, 1.1, 0, 0, 0, 1.02, 1, 1.02),
    );
    set.add(drum(0.43, 0.13, 20), INK, at(-2.95, 0.94, 1.1));
    set.from(-4.6, 0, 1.0, 0.66);
    set.add(box(1.9, 0.2, 1.5, 0.03), "#d9a463", at(-4.6, 0.1, 0.95, 0, 0.16));
    set.add(
      brick(1.9, 0.05, 1.5),
      "#e9bd80",
      at(-4.72, 0.86, 0.26, -1.15, 0.16, 0),
    );
    const pie = at(-4.6, 0.24, 0.98, 0, 0.16);
    set.add(drum(0.68, 0.08, 26), "#e8a94b", pie.clone());
    set.add(drum(0.58, 0.1, 26), { tint: "#ffd45a", gloss: 0.5 }, pie.clone());
    for (let i = 0; i < 7; i++)
      set.add(
        drum(0.12, 0.13, 10),
        RED,
        upon(pie, Math.cos(i * 2.4) * 0.36, 0, Math.sin(i * 2.4) * 0.36),
      );
    set.from(6.8, 0, 1.1, 1.1);
    set.add(drum(0.62, 0.05, 22), "#ffffff", at(6.75, 0, 1.15));
    set.add(
      new TorusGeometry(0.34, 0.2, 10, 22),
      "#d99a52",
      at(6.75, 0.2, 1.15, PI / 2),
    );
    set.add(
      new TorusGeometry(0.34, 0.19, 10, 22),
      { tint: PINK, gloss: 0.9 },
      at(6.75, 0.26, 1.15, PI / 2),
    );
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const r = 0.24 + ((i * 3) % 5) * 0.05;
      set.add(
        brick(0.09, 0.03, 0.03),
        [YELLOW, CYAN, "#ffffff", RED][i % 4],
        at(6.75 + Math.cos(a) * r, 0.45, 1.15 + Math.sin(a) * r, 0, i),
      );
    }
    // Two pigeons who think the plant's corner is theirs
    set.from(-6.3, 0, 0.8, 0.8);
    set.add(brick(1.2, 0.5, 0.9), "#c9b79a", at(-6.3, 0.25, 0.75));
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [512, 300],
        size: [3.5, 2.05],
        on: at(-6.3, 4.7, -5.5, 0, 0.12),
        glow: 0.35,
        draw(c, w, h) {
          c.fillStyle = "#14121c";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#ef2b3d";
          c.fillRect(12, 12, w - 24, h - 24);
          for (let i = 0; i < 26; i++)
            for (const y of [22, h - 22]) {
              c.beginPath();
              c.arc(24 + (i * (w - 48)) / 25, y, 6, 0, TAU);
              c.fillStyle = "#fff2a8";
              c.fill();
            }
          write(
            c,
            "NOW ON BROADWAY",
            w / 2,
            74,
            40,
            w - 80,
            "#ffffff",
            '"Bangers", Impact, sans-serif',
            400,
          );
          write(
            c,
            "HELLO WORLD!",
            w / 2,
            152,
            96,
            w - 60,
            "#ffd21f",
            '"Bangers", Impact, sans-serif',
            400,
          );
          write(
            c,
            "THE MUSICAL ★★★★★",
            w / 2,
            232,
            44,
            w - 80,
            "#ffffff",
            '"Bangers", Impact, sans-serif',
            400,
          );
        },
      },
      {
        px: [256, 384],
        size: [1.7, 2.55],
        on: at(8.0, 1.6, -5.68, 0, -0.1),
        glow: 0.35,
        draw(c, w, h) {
          c.fillStyle = "#22b8f0";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#ffd21f";
          c.beginPath();
          c.arc(w / 2, h * 0.45, 90, 0, TAU);
          c.fill();
          write(c, "🦁", w / 2, h * 0.46, 120, 200, "#000");
          write(
            c,
            "ROAR",
            w / 2,
            50,
            76,
            220,
            "#ffffff",
            '"Bangers", Impact, sans-serif',
            400,
          );
          write(
            c,
            "ZERO BUGS*",
            w / 2,
            316,
            44,
            220,
            "#ffffff",
            '"Bangers", Impact, sans-serif',
            400,
          );
          write(c, "*some bugs", w / 2, 356, 22, 220, "#14121c");
        },
      },
    ]);

    // Cabs, for ever
    const cab = (tint: string) => (clay: Clay) => {
      const paint = { tint, gloss: 0.9 };
      clay.add(box(0.86, 0.38, 1.9, 0.14, 2), paint, at(0, 0.42, 0));
      clay.add(box(0.74, 0.4, 0.98, 0.16, 2), paint, at(0, 0.74, -0.06));
      clay.add(
        brick(0.78, 0.24, 0.7),
        { tint: "#1d2a44", gloss: 1 },
        at(0, 0.76, -0.06),
      );
      clay.add(
        brick(0.6, 0.24, 1.02),
        { tint: "#1d2a44", gloss: 1 },
        at(0, 0.76, -0.06),
      );
      clay.add(
        box(0.34, 0.14, 0.18, 0.04),
        { tint: "#fffbe0", glow: 0.9 },
        at(0, 1.02, -0.06),
      );
      for (let i = 0; i < 9; i++)
        for (const s of [-1, 1])
          clay.add(
            brick(0.02, 0.07, 0.1),
            i % 2 ? INK : "#ffffff",
            at(0.435 * s, 0.46, (i - 4) * 0.16),
          );
      for (const s of [-1, 1]) {
        for (const z of [-0.58, 0.6])
          clay.add(
            drum(0.2, 0.16, 14).applyMatrix4(at(0, 0, 0, 0, 0, PI / 2)),
            INK,
            at(0.5 * s + (s > 0 ? 0 : 0.16), 0.22, z),
          );
        clay.add(
          ball(0.09, 0.09, 0.05, 8, 6),
          { tint: "#fff6c0", glow: 1 },
          at(0.27 * s, 0.44, 0.95),
        );
        clay.add(
          ball(0.08, 0.07, 0.05, 8, 6),
          { tint: RED, glow: 0.8 },
          at(0.28 * s, 0.46, -0.95),
        );
      }
    };
    const cabs = [YELLOW, YELLOW, RED, YELLOW].map((tint) =>
      thing(stage, cab(tint)),
    );

    // Pizza rat: a small legend going the other way
    const rat = thing(stage, (clay) => {
      const fur = { tint: "#8d8398", gloss: 0.3 };
      clay.add(ball(0.3, 0.27, 0.5, 14, 10), fur, at(0, 0.28, 0));
      clay.add(ball(0.2, 0.2, 0.28, 12, 9), fur, at(0, 0.36, 0.52));
      clay.add(ball(0.05, 0.05, 0.05, 8, 6), PINK, at(0, 0.34, 0.8));
      for (const s of [-1, 1]) {
        clay.add(ball(0.13, 0.13, 0.05, 10, 8), PINK, at(0.15 * s, 0.56, 0.44));
        clay.add(ball(0.035, 0.045, 0.03, 6, 5), INK, at(0.09 * s, 0.42, 0.74));
      }
      clay.add(
        cord(
          [
            [0, 0.25, -0.45],
            [0.2, 0.3, -0.8],
            [-0.1, 0.2, -1.1],
          ],
          (t) => 0.05 - t * 0.035,
          10,
          5,
        ),
        PINK,
      );
      const slice = at(0, 0.24, 1.25, PI / 2 - 0.25);
      clay.add(
        plate(
          polygon([
            [-0.42, 0.55],
            [0.42, 0.55],
            [0, -0.5],
          ]),
          0.06,
          0.02,
        ),
        { tint: "#ffd45a", gloss: 0.5 },
        slice,
      );
      clay.add(
        limb(v3(-0.44, 0.58, 0), v3(0.44, 0.58, 0), 0.09, 0.09, 8),
        "#d99a52",
        slice.clone(),
      );
      for (const [x, y] of [
        [-0.12, 0.3],
        [0.14, 0.22],
        [0, -0.08],
      ])
        clay.add(drum(0.1, 0.05, 10), RED, upon(slice, x, y, -0.03, -PI / 2));
    });

    const pigeons = [0, 1].map((i) => {
      const bird = thing(stage, (clay) => {
        const grey = { tint: i ? "#a9b3c9" : "#8894b0", gloss: 0.3 };
        clay.add(ball(0.24, 0.24, 0.36, 12, 9), grey, at(0, 0.3, 0, -0.3));
        clay.add(
          ball(0.15, 0.16, 0.15, 10, 8),
          { tint: "#3f7f8f", gloss: 0.8 },
          at(0, 0.62, 0.22),
        );
        clay.add(limb(v3(0, 0.44, 0.16), v3(0, 0.58, 0.2), 0.13, 0.11, 8), {
          tint: "#7a4fc0",
          gloss: 0.9,
        });
        clay.add(
          lathe(
            [
              [0.05, 0],
              [0, 0.16],
            ],
            6,
          ),
          "#ff9a3c",
          at(0, 0.6, 0.35, PI / 2),
        );
        clay.add(
          plate(
            polygon([
              [-0.12, 0],
              [0.12, 0],
              [0.18, -0.4],
              [-0.18, -0.4],
            ]),
            0.05,
            0.01,
          ),
          grey,
          at(0, 0.36, -0.28, 1.2),
        );
        for (const s of [-1, 1]) {
          clay.add(ball(0.03, 0.03, 0.02, 6, 5), RED, at(0.1 * s, 0.65, 0.3));
          clay.add(
            limb(
              v3(0.08 * s, 0.12, 0.02),
              v3(0.08 * s, 0, 0.05),
              0.025,
              0.025,
              5,
            ),
            PINK,
          );
        }
      });
      bird.position.set(-6.6 + i * 0.62, 0.5, 0.85 - i * 0.2);
      bird.rotation.y = i ? -0.5 : 0.7;
      return bird;
    });

    // The crown from the souvenir stand, and a torch under the bulb
    thing(
      stage,
      (clay) => {
        const foam = { tint: PATINA, gloss: 0.15 };
        clay.add(
          cord(
            Array.from({ length: 24 }, (_, i) => {
              const a = (i / 24) * TAU;
              return [
                Math.sin(a) * 1.36,
                1.02 - Math.cos(a) * 0.16,
                Math.cos(a) * 1.2,
              ] as const;
            }),
            0.2,
            60,
            8,
            true,
          ),
          foam,
        );
        for (let i = 0; i < 7; i++) {
          const a = ((i - 3) / 6) * PI * 0.86;
          const from = v3(Math.sin(a) * 1.28, 1.1, 0.5 + Math.cos(a) * 0.55);
          const to = v3(
            Math.sin(a) * 2.5,
            1.3 + Math.cos(a) * 1.55,
            0.3 + Math.cos(a) * 0.5,
          );
          clay.add(limb(from, to, 0.24, 0.05, 8), foam);
        }
      },
      head,
    );
    thing(
      stage,
      (clay) => {
        clay.add(
          lathe(
            [
              [0.1, -0.62],
              [0.13, -0.1],
              [0.17, 0.34],
              [0.44, 0.6],
              [0.48, 0.72],
              [0.36, 0.72],
              [0, 0.6],
            ],
            18,
          ),
          { tint: PATINA_DEEP, to: PATINA, gloss: 0.4 },
        );
        clay.add(
          new TorusGeometry(0.46, 0.06, 6, 20),
          { tint: YELLOW, gloss: 0.9 },
          at(0, 0.7, 0, PI / 2),
        );
      },
      arm,
    )
      .position.copy(hand)
      .setY(hand.y - 0.35);

    // POW! where the last tap landed
    const words = ["POW!", "WOW!", "BAM!", "ZAP!"];
    const bangs = words.map((word, i) => {
      const node = thing(stage, (clay) => {
        clay.add(
          plate(burst(11, 0.7, 0, i + 5), 0.1, 0.03),
          { tint: INK },
          at(0.06, -0.06, -0.08, 0, 0, 0, 1.62),
        );
        clay.add(
          plate(burst(11, 0.7, 0, i + 5), 0.1, 0.03),
          { tint: [YELLOW, RED, CYAN, PINK][i], gloss: 0.1, glow: 0.25 },
          at(0, 0, 0, 0, 0, 0, 1.5),
        );
      });
      prints(
        stage,
        [
          {
            px: [256, 128],
            size: [2, 1],
            on: at(0, 0, 0.12),
            glow: 0.4,
            draw(c, w, h) {
              c.fillStyle = [YELLOW, RED, CYAN, PINK][i];
              c.fillRect(0, 0, w, h);
              c.font = '400 108px "Bangers", Impact, sans-serif';
              c.textAlign = "center";
              c.textBaseline = "middle";
              c.lineWidth = 16;
              c.strokeStyle = "#14121c";
              c.lineJoin = "round";
              c.strokeText(word, w / 2, h * 0.54, 240);
              c.fillStyle = i % 2 ? "#ffd21f" : "#ffffff";
              c.fillText(word, w / 2, h * 0.54, 240);
            },
          },
        ],
        node,
      );
      node.visible = false;
      return node;
    });
    let next = 0;
    const show = pulse(1.1);
    const bang = (x: number, y: number, z: number) => {
      bangs.forEach((node) => (node.visible = false));
      const node = bangs[next++ % bangs.length];
      node.position.set(x, y, z);
      node.visible = true;
      show.kick();
      stage.sparks(v3(x, y, z), 8);
      stage.drums(90, 0, 0.25);
      stage.drums(5200, 0.02, 0.2, true);
    };
    const flap = pulse(2.6);
    const honk = pulse(3);
    let turn = 1.2;
    return {
      taps: [
        {
          at: v3(0, GROUND + 0.6, road),
          r: 2.4,
          say: "Hey! I’m walkin’ here! 🚕",
          go() {
            honk.kick();
            bang(0.4, GROUND + 2.4, road);
            stage.tune([4, 4, null, 4], 0.12);
          },
        },
        {
          at: v3(5.4, 4.8, -7),
          r: 2.2,
          say: "It’s up to you, New York… and QA.",
          go() {
            bang(5.6, 6.4, -5);
            stage.tune([0, 4, 7, 12], 0.12);
          },
        },
        {
          at: v3(-8.3, 1.4, -3.4),
          r: 1.7,
          say: "Give me your tired, your poor, your null pointers.",
          go() {
            bang(-7.2, 4.0, -2.4);
            stage.tune([7, 12, 16], 0.16);
          },
        },
        {
          at: v3(-6.4, 4.4, -6.4),
          r: 1.9,
          say: "Hello World! Eight shows a week 🎭",
          go() {
            bang(-5.2, 5.6, -5);
            stage.tune([0, 4, 5, 7], 0.16);
          },
        },
        ...[v3(-4.8, -2.4, 3.2), v3(4.8, -2.4, 3.2)].map((at) => ({
          at,
          r: 1.2,
          say: "Meet my cousins, Patience and Fortitude. They guard the library 📚",
          go() {
            bang(at.x * 0.9, 0.4, at.z + 1);
            stage.tune([0, 4, 7], 0.12);
          },
        })),
        {
          at: v3(8.3, -1.4, -1.6),
          r: 1.5,
          say: "One dog, everything on it. Except merge conflicts.",
          go() {
            bang(7.6, 1.2, 0);
            stage.tune([12, 9, 7], 0.12);
          },
        },
        {
          at: v3(-6.3, 0.9, 0.8),
          r: 0.7,
          say: "They’re not pigeons. They’re senior residents.",
          go() {
            flap.kick();
            stage.tune([16, 19, 16, 19], 0.08);
          },
        },
        {
          at: v3(6.75, 0.3, 1.15),
          r: 0.6,
          say: "Doughnut disturb: compiling 🍩",
          go: () => bang(6.4, 1.8, 1.4),
        },
      ],
      tick(time, dt) {
        for (const fit of highest) fit();
        const hurry = honk.tick(dt);
        turn -= dt * (0.42 + hurry * 1.4);
        cabs.forEach((node, i) => {
          circle(
            node,
            road + (i % 2 ? 0.42 : -0.42),
            turn + i * 1.62,
            GROUND + 0.05 + Math.abs(Math.sin(time * 14 + i)) * 0.03,
          );
          node.rotation.y += PI;
          node.scale.setScalar(stage.arrive(0.9 + i * 0.12));
        });
        circle(
          rat,
          6.1,
          time * 0.24 + 1.4,
          GROUND + Math.abs(Math.sin(time * 9)) * 0.06,
        );
        rat.scale.setScalar(stage.arrive(1.5));
        rat.rotation.z = Math.sin(time * 9) * 0.05;
        const up = Math.sin(flap.tick(dt) * PI);
        pigeons.forEach((bird, i) => {
          const s = time * 1.7 + i * 2;
          bird.position.y =
            0.5 + up * (2.4 + i) + Math.max(0, Math.sin(s * 2.4)) * 0.04;
          bird.position.x = -6.6 + i * 0.62 - up * (1.4 - i);
          bird.rotation.x = Math.max(0, Math.sin(s)) ** 8 * 0.7 - up * 0.4;
          bird.rotation.z = up * Math.sin(time * 30) * 0.4;
          bird.scale.setScalar(stage.arrive(1.2 + i * 0.1));
        });
        const left = show.tick(dt);
        for (const node of bangs)
          if (node.visible) {
            node.scale.setScalar(
              Math.min(1, (1 - left) * 9) *
                (left < 0.2 ? left * 5 : 1) *
                (1 + Math.sin(time * 30) * 0.03) +
                0.001,
            );
            node.rotation.z = Math.sin(time * 9) * 0.06 - 0.1;
            if (!left) node.visible = false;
          }
      },
    };
  },
};

export default usa;
