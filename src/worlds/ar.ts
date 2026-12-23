import { Group, TorusGeometry } from "three";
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
  brick,
  bunting,
  circle,
  cord,
  GROUND,
  guardian,
  island,
  lane,
  loop,
  palm,
  PI,
  place,
  prints,
  pulse,
  rock,
  swarm,
  thing,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// The Arab world, an evening in the desert: one brass lantern throws its star
// pattern over everything. An oasis, a town with wind towers and a tower of
// glass behind it, a caravan that has all night, a falcon on the monitor, and
// the oldest lion of all, who still keeps his riddle.
const GOLD = "#f0b545";
const TEAL = "#12948c";
const DEEP = "#0d5a66";
const RED = "#b5283a";
const CREAM = "#fff3dc";
const INK = "#0c1f2e";
const TITLE = '"Rakkas", "Aref Ruqaa", "Geeza Pro", serif';

// An eight-pointed star: two squares, one turned
const star8 = (r: number) =>
  polygon(
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * TAU;
      const far = i % 2 ? r * 0.765 : r;
      return [Math.cos(a) * far, Math.sin(a) * far] as const;
    }),
  );

// A house of mud brick with a tower that catches the wind
function barjeel(
  clay: Clay,
  on: Matrix4,
  w: number,
  h: number,
  d: number,
  up: number,
  side: number,
) {
  const wall = { tint: "#c98a52", to: "#eabf86", gloss: 0.1 };
  clay.add(brick(w, h, d), wall, upon(on, 0, h / 2, 0));
  for (let i = 0; i < Math.round(w / 0.42); i++)
    clay.add(
      brick(0.22, 0.24, 0.16),
      wall,
      upon(on, (i + 0.5) * 0.42 - w / 2, h + 0.1, d / 2 - 0.08),
    );
  for (let i = 0; i < Math.round(w / 1.1); i++) {
    const x = (i + 0.5) * (w / Math.round(w / 1.1)) - w / 2;
    clay.add(
      brick(0.42, 0.7, 0.06),
      { tint: "#ffb547", glow: 0.85 },
      upon(on, x, h * 0.6, d / 2 + 0.01),
    );
    clay.add(
      drum(0.21, 0.06, 14, 0).applyMatrix4(at(0, 0, 0, PI / 2)),
      { tint: "#ffb547", glow: 0.85 },
      upon(on, x, h * 0.6 + 0.35, d / 2 - 0.02),
    );
    for (let k = -1; k <= 1; k++)
      clay.add(
        brick(0.03, 0.9, 0.05),
        "#6b3a22",
        upon(on, x + k * 0.12, h * 0.6 + 0.06, d / 2 + 0.05),
      );
  }
  const tower = upon(on, side * (w / 2 - 0.55), h, -d * 0.1);
  clay.add(brick(1.1, up, 1.1), wall, upon(tower, 0, up / 2, 0));
  for (const x of [-0.27, 0, 0.27])
    clay.add(brick(0.17, up * 0.5, 0.08), INK, upon(tower, x, up * 0.64, 0.54));
  for (let k = 0; k < 4; k++)
    clay.add(
      limb(
        v3(-0.7, up * 0.2 + k * up * 0.2, 0.3),
        v3(0.7, up * 0.2 + k * up * 0.2, 0.3),
        0.035,
        0.035,
        5,
      ),
      "#6b3a22",
      tower.clone(),
    );
  clay.add(brick(1.24, 0.14, 1.24), wall, upon(tower, 0, up, 0));
}

function camel(clay: Clay, cloth: string) {
  const fur = { tint: "#d59a5c", gloss: 0.12 };
  clay.add(ball(0.42, 0.42, 0.72, 14, 10), fur, at(0, 1.16, 0));
  clay.add(ball(0.26, 0.36, 0.32, 12, 9), fur, at(0, 1.56, -0.05));
  clay.add(
    cord(
      [
        [0, 1.2, 0.6],
        [0, 1.02, 0.98],
        [0, 1.36, 1.3],
        [0, 1.84, 1.34],
      ],
      (t) => 0.2 - t * 0.06,
      14,
      8,
    ),
    fur,
  );
  clay.add(ball(0.17, 0.16, 0.3, 12, 9), fur, at(0, 1.96, 1.46, 0.16));
  clay.add(
    ball(0.13, 0.11, 0.14, 9, 7),
    { tint: "#e9bd84", gloss: 0.12 },
    at(0, 1.9, 1.7),
  );
  for (const s of [-1, 1]) {
    clay.add(ball(0.05, 0.1, 0.04, 7, 5), fur, at(0.12 * s, 2.14, 1.3));
    clay.add(ball(0.035, 0.03, 0.03, 6, 5), INK, at(0.13 * s, 2.02, 1.56));
    for (const z of [-0.44, 0.44]) {
      clay.add(
        limb(v3(0.2 * s, 0.96, z), v3(0.21 * s, 0.1, z * 1.04), 0.13, 0.07, 7),
        fur,
      );
      clay.add(
        ball(0.11, 0.06, 0.13, 7, 5),
        fur,
        at(0.21 * s, 0.06, z * 1.04 + 0.03),
      );
    }
  }
  clay.add(limb(v3(0, 1.3, -0.68), v3(0, 0.8, -0.86), 0.05, 0.03, 6), fur);
  // A woven saddle, tassels and all
  clay.add(
    ball(0.46, 0.4, 0.42, 14, 9),
    { tint: cloth, gloss: 0.15 },
    at(0, 1.28, -0.03),
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      clay.add(
        brick(0.05, 0.14, 0.1),
        { tint: i % 2 ? GOLD : CREAM, gloss: 0.15 },
        at(0.45 * s, 1.12, -0.24 + i * 0.12),
      );
      clay.add(
        limb(
          v3(0.45 * s, 1.0, -0.24 + i * 0.12),
          v3(0.45 * s, 0.82, -0.24 + i * 0.12),
          0.03,
          0.045,
          5,
        ),
        { tint: i % 2 ? RED : GOLD, gloss: 0.15 },
      );
    }
}

const arabia: Country = {
  look: {
    fog: "#0a2233",
    key: [1.12, 0.84, 0.52],
    sky: [0.3, 0.44, 0.6],
    ground: [0.36, 0.2, 0.12],
    rim: [0.24, 0.9, 1.1],
    dye: {
      [PAINT.desk]: "#8a4a2a",
      [PAINT.deskSide]: "#f0b545",
      [PAINT.deskLeg]: "#6b3420",
      [PAINT.deskFoot]: "#f0b545",
      [PAINT.chair]: "#12948c",
      [PAINT.shirt]: "#fffaf0",
      [PAINT.denim]: "#fff3dc",
      [PAINT.denimDeep]: "#e0cfae",
      [PAINT.cuff]: "#f0b545",
      [PAINT.button]: "#f0b545",
      [PAINT.band]: "#f0b545",
      [PAINT.cups]: "#12948c",
      [PAINT.lamp]: "#f0b545",
      [PAINT.lampLight]: "#ffdc8a",
      [PAINT.lampBase]: "#b5782a",
      [PAINT.machine]: "#fff3dc",
      [PAINT.keyboard]: "#12948c",
      "#7cc46a": "#ffdc8a",
      "#0a47d8": "#12948c",
      "#062fa0": "#0d5a66",
      "#2e8bff": "#2fb8ac",
      "#7db8ff": "#9be0d4",
    },
    // Light through pierced brass: stars and lozenges of it lie over the
    // things, brighter towards the lantern, and drift as it swings
    finish: /* glsl */ `
      float girih(vec2 q) {
        vec2 f = abs(fract(q) - 0.5);
        float square = max(f.x, f.y), turned = (f.x + f.y) * 0.7071;
        float ring = max(square, turned);
        float star = min(square, turned);
        float s = smoothstep(0.022, 0.0, abs(star - 0.2) - 0.012);
        s = max(s, smoothstep(0.022, 0.0, abs(ring - 0.36) - 0.008));
        return max(smoothstep(0.02, -0.02, star - 0.1), s);
      }
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec3 from = vec3(3.2, 6.4, 3.4) + vec3(sin(uClock * 0.8), 0.0, cos(uClock * 0.6)) * 0.35;
        vec3 ray = vP - from;
        float far = length(ray);
        vec3 d = ray / far;
        vec2 q = vec2(atan(d.x, -d.y), atan(d.z, length(d.xy))) * 4.2;
        float facing = clamp(dot(normalize(vO), -d), 0.0, 1.0);
        float fall = 1.0 / (1.0 + far * far * 0.012);
        float cut = girih(q) * smoothstep(0.02, 0.3, facing);
        vec3 c = color * vec3(0.96, 0.92, 1.02);
        c *= 0.86 + 0.14 * cut;
        c += (tint + 0.05) * vec3(1.3, 0.78, 0.26) * cut * fall * 1.15;
        c += vec3(0.95, 0.52, 0.14) * edge * edge * edge * clamp(-n.x * 0.6 + 0.5, 0.0, 1.0) * 0.34;
        return c;
      }`,
  },
  sky: {
    // Dusk leaves a band of copper behind the dunes; the night above it is
    // drawn with a compass and a ruler
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = mix(vec3(0.05, 0.17, 0.24), vec3(0.018, 0.05, 0.12), smoothstep(-0.25, 0.3, p.y));
        c += vec3(0.62, 0.3, 0.1) * exp(-pow((p.y + 0.2) * 6.5, 2.0)) * 0.55;
        c += a * 0.22 * cloud(p, vec2(-0.4, 0.2), 0.34) + b * 0.2 * cloud(p, vec2(0.42, 0.0), 0.32);
        // The pattern: eight-pointed stars, their lines a hair of gold
        vec2 q = g / 128.0;
        vec2 f = abs(fract(q) - 0.5);
        float square = max(f.x, f.y), turned = (f.x + f.y) * 0.7071;
        float w = 0.0055;
        float line = smoothstep(w, w * 0.3, abs(min(square, turned) - 0.255));
        line = max(line, smoothstep(w, w * 0.3, abs(max(square, turned) - 0.27)) * 0.7);
        line = max(line, smoothstep(w, w * 0.3, abs(square - turned) * 0.7) * step(0.27, min(square, turned)));
        c += vec3(0.5, 0.36, 0.14) * line * (0.1 + 0.12 * smoothstep(0.1, 0.5, length(p)));
        // A thin moon
        vec2 m = p - hang(vec2(-0.06, 0.225), vec2(-0.37, 0.19));
        float moon = smoothstep(0.0015, -0.0015, length(m) - 0.03) * smoothstep(-0.0015, 0.0015, length(m - vec2(0.013, 0.007)) - 0.026);
        c = mix(c, vec3(1.0, 0.93, 0.74), moon * uShine);
        c += vec3(0.5, 0.42, 0.26) * exp(-length(m) * 26.0) * 0.32;
        for (int i = 0; i < 3; i++) {
          float k = float(i);
          float x = p.x * (1.4 + k * 0.5) + k * 2.7;
          float top = -0.2 - k * 0.055 + 0.045 * sin(x * 4.1 + k) + 0.02 * sin(x * 9.3 + k * 2.0);
          float crest = 0.5 + 0.5 * sin(x * 4.1 + k + 1.3);
          vec3 sand = mix(vec3(0.2, 0.12, 0.13), vec3(0.42, 0.23, 0.12), crest) * (1.0 - k * 0.24);
          sand *= 0.94 + 0.06 * sin((p.y * 260.0 + sin(p.x * 30.0) * 3.0));
          c = mix(c, sand, smoothstep(0.002, -0.002, p.y - top));
        }
        return c;
      }`,
    stars: ["#ffffff", "#ffeec4", "#ffd98a", "#bfe6ff", "#ffb35a"],
    specks: {
      amount: 70,
      size: [6, 20],
      palette: ["#ffcf6b", "#ffb347", "#ffe3a0"],
      fall: -14,
      sway: 40,
      spin: 0.05,
      glow: true,
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float pulse_ = 0.5 + 0.5 * sin(t * (0.8 + seed) + seed * 30.0);
          vec2 f = abs(q) * 0.62;
          float star = min(max(f.x, f.y), (f.x + f.y) * 0.7071);
          float body = seed > 0.55 ? smoothstep(0.2, 0.14, star) * 0.6 : exp(-dot(q, q) * 9.0);
          return vec4(tint, (body + exp(-length(q) * 5.0) * 0.4) * (0.35 + 0.65 * pulse_));
        }`,
    },
  },
  haze: 0.72,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "lute",
  // A phrase in hijaz, for the oud
  song: [
    [2, 1],
    [3, 0.5],
    [6, 0.5],
    [7, 1],
    [6, 0.5],
    [3, 0.5],
    [2, 1],
    [null, 0.5],
    [2, 0.5],
    [7, 0.5],
    [9, 0.5],
    [10, 0.5],
    [9, 0.5],
    [7, 1],
    [6, 0.5],
    [7, 0.25],
    [6, 0.25],
    [3, 0.5],
    [6, 0.5],
    [3, 0.5],
    [2, 2],
  ],
  beat: 0.38,
  gate(clay) {
    // A horseshoe arch, cut like a star
    clay.add(
      cord(
        loop(44, (a) => [Math.sin(a) * 1.12, Math.cos(a) * 1.12, 0]),
        0.1,
        90,
        8,
        true,
      ),
      { tint: GOLD, gloss: 0.9 },
    );
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      clay.add(
        plate(star8(0.2), 0.08, 0.02),
        { tint: i % 2 ? TEAL : "#ffcf6b", gloss: 0.8, glow: i % 2 ? 0 : 0.35 },
        at(Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0, 0, 0, a),
      );
      clay.add(
        limb(
          v3(Math.cos(a) * 1.14, Math.sin(a) * 1.14, 0),
          v3(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0),
          0.04,
          0.04,
          6,
        ),
        { tint: GOLD, gloss: 0.9 },
      );
    }
    clay.add(new TorusGeometry(1.64, 0.05, 6, 64), { tint: GOLD, gloss: 0.9 });
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const roll = dice(27);
    const set = new Clay();
    const y = GROUND;
    island(set, {
      top: { tint: "#dba262", gloss: 0.05 },
      rim: { tint: "#eabf86", gloss: 0.05 },
      under: { tint: "#7a4530", to: "#c98a52", gloss: 0.05 },
      seed: 37,
    });
    // Ripples the wind left, and the track of the caravan
    for (let k = 0; k < 4; k++)
      set.add(
        cord(
          loop(60, (a) => [
            Math.cos(a) * (6.5 + k * 0.16 + 0.12 * Math.sin(a * 6 + k)),
            y + 0.02,
            Math.sin(a) * (6.5 + k * 0.16 + 0.12 * Math.sin(a * 6 + k)),
          ]),
          0.05,
          180,
          4,
          true,
        ),
        { tint: "#eabf86", gloss: 0 },
      );
    lane(set, 7.9, 1.5, { tint: "#c98c50", gloss: 0 });

    // The rug: borders inside borders, a star in the middle
    const rug = place(0, 1.5);
    [
      [11.0, 5.8, RED],
      [10.5, 5.3, GOLD],
      [10.2, 5.0, INK],
      [9.5, 4.3, RED],
      [9.1, 3.9, CREAM],
      [8.8, 3.6, DEEP],
    ].forEach(([w, d, tint], i) =>
      set.add(
        brick(w as number, 0.05, d as number),
        { tint: tint as string, gloss: 0 },
        upon(rug, 0, 0.03 + i * 0.012, 0),
      ),
    );
    for (let i = 0; i < 26; i++)
      for (const s of [-1, 1])
        set.add(
          plate(
            polygon([
              [-0.17, 0],
              [0, -0.17],
              [0.17, 0],
              [0, 0.17],
            ]),
            0.02,
            0,
          ),
          { tint: i % 2 ? GOLD : CREAM, gloss: 0 },
          upon(rug, (i - 12.5) * 0.385, 0.105, 2.33 * s, -PI / 2),
        );
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 1.75;
      set.add(
        plate(star8(0.74), 0.02, 0),
        { tint: i % 2 ? RED : GOLD, gloss: 0 },
        upon(rug, x, 0.12, 0, -PI / 2),
      );
      set.add(
        plate(star8(0.46), 0.02, 0),
        { tint: i % 2 ? CREAM : TEAL, gloss: 0 },
        upon(rug, x, 0.135, 0, -PI / 2, 0, PI / 8),
      );
    }
    for (let i = 0; i < 30; i++)
      for (const s of [-1, 1])
        set.add(
          limb(
            v3(5.5 * s, 0.03, -2.8 + i * 0.193),
            v3(5.86 * s, 0.03, -2.8 + i * 0.193),
            0.03,
            0.025,
            4,
          ),
          { tint: CREAM, gloss: 0 },
          rug.clone(),
        );

    // The town, and a tower of glass that wanted to see over it
    const town: [number, number, number, number, number, number, number][] = [
      [-8.6, -5.6, 2.6, 2.6, 1.8, 2.4, -1],
      [-6.0, -7.0, 2.9, 3.6, 1.8, 2.8, 1],
      [-3.0, -8.2, 2.6, 2.9, 1.7, 2.4, -1],
      [8.4, -5.2, 2.4, 2.4, 1.7, 2.0, 1],
    ];
    town.forEach(([x, z, w, h, d, up, side], i) => {
      set.from(x, y, z, 0.5 + i * 0.07);
      barjeel(
        set,
        place(x, z, x > 0 ? -0.4 : 0.34 - i * 0.1),
        w,
        h,
        d,
        up,
        side,
      );
    });
    const glass = new Clay();
    const [tx, tz] = [5.4, -8.4];
    for (let i = 0; i < 9; i++) {
      const r = 1.24 * Math.pow(1 - i / 9.6, 0.9);
      const low = i * 1.36 * (1 - i * 0.012);
      glass.from(tx, y + low, tz, 0.6 + i * 0.05);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5;
        const tall = 1.4 + (k === i % 3 ? 0.55 : 0);
        glass.add(
          drum(r * 0.62, tall, 12, 0.02),
          { tint: "#2f8f9c", to: "#a9ece4", gloss: 1 },
          at(tx + Math.sin(a) * r * 0.5, y + low, tz + Math.cos(a) * r * 0.5),
        );
        for (let j = 0; j < 3; j++)
          glass.add(
            new TorusGeometry(r * 0.625, 0.02, 4, 14),
            { tint: "#ffe3a0", glow: 0.8 },
            at(
              tx + Math.sin(a) * r * 0.5,
              y + low + 0.3 + j * 0.42,
              tz + Math.cos(a) * r * 0.5,
              PI / 2,
            ),
          );
      }
    }
    glass.add(limb(v3(tx, y + 11, tz), v3(tx, y + 14.8, tz), 0.14, 0.02, 7), {
      tint: "#dff6f0",
      gloss: 1,
      glow: 0.3,
    });
    const tower = new Group(); // moves as a whole, see below
    stage.group.add(tower);
    mesh(glass.build({ pops: true }), body, tower);
    const beacon = v3(tx, 5, tz);

    // Water, palms, rocks
    set.from(7.6, y, -1.6, 0.8);
    set.add(
      lathe(
        [
          [1.5, 0],
          [0, 0],
        ],
        28,
      ),
      { tint: "#1f9a9c", gloss: 1 },
      at(7.3, y + 0.05, -1.7, 0, 0.4, 0, 1.1, 1, 0.7),
    );
    set.add(
      new TorusGeometry(1.5, 0.1, 5, 36),
      { tint: "#7fae5a", gloss: 0.1 },
      at(7.3, y + 0.05, -1.7, PI / 2, 0, 0, 1.1, 0.7, 1),
    );
    for (const [x, z, h, lean] of [
      [8.7, -2.6, 6.4, 0.7],
      [6.6, -3.2, 7.6, -0.6],
      [-8.6, -2.2, 6.6, -0.9],
      [-9.2, -3.4, 5.0, -0.5],
    ]) {
      set.from(x, y, z, 0.75);
      palm(set, place(x, z), {
        h,
        lean,
        long: 2.1,
        fruit: "#b5562a",
        leaf: "#1f7a4a",
        tip: "#7fc06a",
      });
    }
    for (let i = 0; i < 8; i++)
      set.add(
        rock(i + 50, 0.24 + roll() * 0.3, 0.2, 0.26 + roll() * 0.2, 1, 0.4),
        { tint: "#a8683f", gloss: 0.05 },
        at(
          Math.cos(i * 0.8 + 3.4) * 6.9,
          y + 0.05,
          Math.sin(i * 0.8 + 3.4) * 6.9,
        ),
      );

    // The Sphinx. Four and a half thousand years, and still a cousin.
    set.from(-5.0, y, 2.8, 1.0);
    const sphinx = place(-5.0, 3.3, 0.5, 0.98);
    const stone = { tint: "#c9924f", to: "#f0c988", gloss: 0.1 };
    set.add(
      brick(2.2, 0.36, 3.6),
      { tint: "#b57c42", gloss: 0.05 },
      upon(sphinx, 0, 0.18, -0.2),
    );
    set.add(box(1.3, 1.0, 2.7, 0.3, 3), stone, upon(sphinx, 0, 0.84, -0.5));
    set.add(ball(0.78, 0.7, 0.72, 14, 10), stone, upon(sphinx, 0, 0.94, -1.5));
    for (const s of [-1, 1]) {
      set.add(
        box(0.46, 0.4, 2.2, 0.16, 2),
        stone,
        upon(sphinx, 0.52 * s, 0.56, 1.1),
      );
      for (let k = -1; k <= 1; k++)
        set.add(
          ball(0.09, 0.12, 0.12, 7, 5),
          stone,
          upon(sphinx, 0.52 * s + k * 0.14, 0.54, 2.2),
        );
      // The headcloth with its stripes
      for (let k = 0; k < 6; k++)
        set.add(
          box(0.44 + k * 0.05, 0.2, 0.62, 0.06),
          { tint: k % 2 ? TEAL : GOLD, gloss: 0.3 },
          upon(
            sphinx,
            (0.62 + k * 0.05) * s,
            2.72 - k * 0.19,
            0.34,
            0,
            0,
            0.16 * s,
          ),
        );
      set.add(
        ball(0.17, 0.16, 0.07, 9, 7),
        { tint: "#ffffff", gloss: 0.4, glow: 0.2 },
        upon(sphinx, 0.21 * s, 2.36, 0.96),
      );
      set.add(
        ball(0.07, 0.09, 0.05, 7, 5),
        INK,
        upon(sphinx, 0.19 * s, 2.36, 1.02),
      );
      set.add(
        new TorusGeometry(0.21, 0.035, 6, 20),
        INK,
        upon(sphinx, 0.23 * s, 2.36, 1.01),
      );
      set.add(
        ball(0.17, 0.13, 0.13, 9, 7),
        { tint: "#ffdfa8", gloss: 0.1 },
        upon(sphinx, 0.12 * s, 2.06, 0.98),
      );
      set.add(
        drum(0.27, 0.18, 14, 0.05).applyMatrix4(
          at(0, 0, 0, 0, 0, -(PI / 2) * s),
        ),
        { tint: RED, gloss: 0.8 },
        upon(sphinx, 0.92 * s, 2.3, 0.4),
      );
    }
    for (let k = 0; k < 5; k++)
      set.add(
        new TorusGeometry(0.66 - k * 0.03, 0.11, 6, 18, PI),
        { tint: k % 2 ? TEAL : GOLD, gloss: 0.3 },
        upon(sphinx, 0, 2.44, 0.62 - k * 0.16, -0.1),
      );
    set.add(ball(0.58, 0.6, 0.54, 16, 12), stone, upon(sphinx, 0, 2.3, 0.46));
    set.add(
      ball(0.11, 0.08, 0.07, 8, 6),
      "#7a4a24",
      upon(sphinx, 0, 2.17, 1.1),
    );
    set.add(
      limb(v3(-0.05, 2.38, 1.05), v3(0.05, 2.38, 1.05), 0.03, 0.03, 5),
      INK,
      sphinx.clone(),
    );
    set.add(
      new TorusGeometry(1.0, 0.06, 6, 22, PI),
      { tint: RED, gloss: 0.8 },
      upon(sphinx, 0, 2.36, 0.4),
    );

    // Lanterns on a line between the palms
    const lamps: Matrix4[] = [];
    bunting(
      set,
      [-7.8, 2.6, -2.6],
      [5.8, 3.9, -3.6],
      1.0,
      7,
      (on) => lamps.push(on.clone()),
      "#6b3a22",
    );
    lamps.forEach((on, i) => {
      const k = 0.62 + (i % 3) * 0.14;
      const hang = upon(on, 0, -0.1, 0, 0, 0, 0, k);
      set.add(
        lathe(
          [
            [0, 0],
            [0.09, -0.04],
            [0.12, -0.2],
            [0.4, -0.52],
            [0.44, -0.58],
          ],
          8,
        ),
        { tint: GOLD, gloss: 0.9 },
        hang.clone(),
      );
      set.add(
        lathe(
          [
            [0.42, -0.58],
            [0.5, -0.9],
            [0.36, -1.32],
            [0.3, -1.36],
          ],
          8,
        ),
        { tint: ["#ffb347", "#5fd8c8", "#ff7a5a"][i % 3], glow: 0.85 },
        hang.clone(),
      );
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * TAU;
        set.add(
          cord(
            [
              [Math.cos(a) * 0.43, -0.58, Math.sin(a) * 0.43],
              [Math.cos(a) * 0.51, -0.9, Math.sin(a) * 0.51],
              [Math.cos(a) * 0.36, -1.34, Math.sin(a) * 0.36],
            ],
            0.03,
            6,
            4,
          ).applyMatrix4(hang),
          { tint: GOLD, gloss: 0.9 },
        );
      }
      set.add(
        lathe(
          [
            [0.36, -1.32],
            [0.38, -1.42],
            [0.1, -1.56],
            [0, -1.8],
          ],
          8,
        ),
        { tint: GOLD, gloss: 0.9 },
        hang.clone(),
      );
    });

    // On the desk: coffee in a dallah with three cups, dates, an hourglass
    set.from(-6.2, 0, 0.8, 0.7);
    set.add(drum(0.98, 0.07, 30), { tint: GOLD, gloss: 1 }, at(-6.1, 0, 0.85));
    const pot = at(-6.3, 0.07, 0.7);
    const brass = { tint: "#d9962f", to: "#ffd98a", gloss: 1 };
    set.add(
      lathe(
        [
          [0, 0],
          [0.42, 0],
          [0.5, 0.16],
          [0.34, 0.6],
          [0.2, 0.86],
          [0.24, 1.06],
          [0.3, 1.14],
          [0.2, 1.24],
          [0.1, 1.5],
          [0.05, 1.7],
          [0, 1.78],
        ],
        24,
      ),
      brass,
      pot.clone(),
    );
    set.add(
      cord(
        [
          [0.24, 0.62, 0.1],
          [0.56, 0.98, 0.24],
          [0.86, 0.94, 0.36],
        ],
        (t) => 0.13 - t * 0.07,
        12,
        7,
      ).applyMatrix4(pot),
      brass,
    );
    set.add(
      cord(
        [
          [-0.28, 1.08, -0.06],
          [-0.66, 0.94, -0.16],
          [-0.5, 0.34, -0.1],
        ],
        0.055,
        12,
        6,
      ).applyMatrix4(pot),
      brass,
    );
    for (const [x, z] of [
      [-5.64, 1.12],
      [-5.42, 0.76],
      [-6.0, 1.42],
    ]) {
      set.add(
        lathe(
          [
            [0, 0],
            [0.1, 0],
            [0.18, 0.24],
            [0.16, 0.24],
            [0, 0.18],
          ],
          16,
        ),
        { tint: "#ffffff", gloss: 0.9 },
        at(x, 0.07, z),
      );
      set.add(
        lathe(
          [
            [0.186, 0.18],
            [0.19, 0.21],
            [0.186, 0.24],
          ],
          16,
        ),
        { tint: GOLD, gloss: 1 },
        at(x, 0.07, z),
      );
    }
    set.from(-4.4, 0, 1.0, 0.66);
    set.add(
      lathe(
        [
          [0, 0],
          [0.3, 0],
          [0.24, 0.12],
          [0.72, 0.26],
          [0.76, 0.32],
          [0, 0.26],
        ],
        26,
      ),
      brass,
      at(-4.4, 0, 1.0),
    );
    for (let i = 0; i < 22; i++) {
      const [ring, a] =
        i < 11
          ? [0.46, i * 0.571]
          : i < 18
            ? [0.24, i * 0.9]
            : [0.09, i * 1.57];
      set.add(
        ball(0.11, 0.09, 0.17, 9, 7),
        { tint: i % 2 ? "#6b2f18" : "#8a4422", gloss: 0.9 },
        at(
          -4.4 + Math.cos(a) * ring,
          0.37 + (i > 10 ? 0.13 : 0) + (i > 17 ? 0.12 : 0),
          1.0 + Math.sin(a) * ring,
          0,
          -a,
          0,
        ),
      );
    }
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0.02],
          [0.44, 0.05],
          [0.48, 0.1],
        ],
        22,
      ),
      brass,
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0, 0.07],
          [0.2, 0.07],
          [0.26, 0.2],
          [0.17, 0.42],
          [0.27, 0.72],
          [0.24, 0.72],
          [0, 0.6],
        ],
        20,
      ),
      { tint: "#a8451c", to: "#e07a2a", gloss: 1, glow: 0.12 },
      at(-2.95, 0, 1.1, 0, 0, 0, 1.2),
    );
    for (let i = 0; i < 5; i++)
      set.add(
        ball(0.12, 0.02, 0.07, 7, 5),
        { tint: "#3f9a4a", gloss: 0.4 },
        at(
          -2.95 + Math.cos(i * 1.257) * 0.13,
          0.84,
          1.1 + Math.sin(i * 1.257) * 0.13,
          0.3,
          -i * 1.257,
          0.3,
        ),
      );
    set.from(6.6, 0, 1.1, 1.05);
    for (const h of [0, 1.5])
      set.add(
        drum(0.44, 0.12, 22),
        { tint: "#8a4a2a", gloss: 0.7 },
        at(6.7, h, 1.1),
      );
    for (let i = 0; i < 3; i++)
      set.add(
        limb(
          v3(
            6.7 + Math.cos(i * 2.09) * 0.36,
            0.1,
            1.1 + Math.sin(i * 2.09) * 0.36,
          ),
          v3(
            6.7 + Math.cos(i * 2.09) * 0.36,
            1.52,
            1.1 + Math.sin(i * 2.09) * 0.36,
          ),
          0.045,
          0.045,
          6,
        ),
        { tint: GOLD, gloss: 0.9 },
      );
    set.add(
      lathe(
        [
          [0.03, 0.8],
          [0.27, 0.36],
          [0.28, 0.14],
          [0, 0.13],
        ],
        20,
      ),
      { tint: "#f0c070", gloss: 0.9 },
      at(6.7, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0, 1.48],
          [0.28, 1.48],
          [0.27, 1.26],
          [0.03, 0.82],
        ],
        20,
      ),
      { tint: "#d9f0f0", gloss: 1 },
      at(6.7, 0, 1.1),
    );
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [420, 110],
        size: [2.5, 0.65],
        on: at(0, -0.36, 1.94),
        glow: 0.35,
        draw(c, w, h) {
          c.fillStyle = "#0d5a66";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#f0b545";
          c.lineWidth = 6;
          c.strokeRect(8, 8, w - 16, h - 16);
          c.direction = "rtl";
          write(
            c,
            "أهلًا وسهلًا بالضيوف",
            w / 2,
            h / 2 + 2,
            54,
            w - 60,
            "#ffd98a",
            TITLE,
            400,
          );
        },
      },
    ]);

    // The caravan
    const caravan = [RED, TEAL, "#d9762a"].map((cloth, i) =>
      thing(stage, (clay) => {
        camel(clay, cloth);
        if (i === 0)
          guardian(clay, at(0, 1.62, -0.06, 0, 0, 0, 0.3), { phones: TEAL });
        else
          for (const s of [-1, 1])
            clay.add(
              box(0.34, 0.42, 0.5, 0.1),
              { tint: i === 1 ? GOLD : CREAM, gloss: 0.2 },
              at(0.52 * s, 1.2, -0.05),
            );
      }),
    );

    // A falcon on the monitor, hooded until it is needed
    const falcon = thing(stage, (clay) => {
      const plumage = { tint: "#8a6a52", gloss: 0.2 };
      clay.add(
        ball(0.28, 0.44, 0.28, 14, 10),
        { tint: "#f4e6cf", gloss: 0.2 },
        at(0, 0.52, 0.03, 0.14),
      );
      clay.add(ball(0.23, 0.22, 0.24, 12, 9), plumage, at(0, 1.02, 0.08));
      clay.add(
        ball(0.15, 0.13, 0.1, 9, 7),
        { tint: "#fff6e6", gloss: 0.2 },
        at(0, 0.94, 0.24),
      );
      clay.add(limb(v3(0, 1.0, 0.3), v3(0, 0.9, 0.42), 0.065, 0.015, 6), {
        tint: GOLD,
        gloss: 0.9,
      });
      for (const s of [-1, 1]) {
        clay.add(
          ball(0.055, 0.06, 0.03, 8, 6),
          { tint: GOLD, gloss: 0.8 },
          at(0.12 * s, 1.07, 0.27),
        );
        clay.add(ball(0.035, 0.04, 0.03, 6, 5), INK, at(0.125 * s, 1.07, 0.29));
        clay.add(
          ball(0.11, 0.46, 0.22, 10, 8),
          plumage,
          at(0.27 * s, 0.5, -0.06, 0.2, 0, 0.06 * s),
        );
        clay.add(
          limb(v3(0.1 * s, 0.14, 0.06), v3(0.1 * s, 0, 0.1), 0.045, 0.045, 5),
          { tint: GOLD, gloss: 0.6 },
        );
      }
      clay.add(
        limb(v3(0, 0.24, -0.16), v3(0, -0.22, -0.4), 0.14, 0.1, 6),
        plumage,
      );
      for (let i = 0; i < 9; i++)
        clay.add(
          ball(0.035, 0.05, 0.02, 5, 4),
          "#6b4a36",
          at(
            ((i % 3) - 1) * 0.12,
            0.36 + Math.floor(i / 3) * 0.13,
            0.29 - Math.abs((i % 3) - 1) * 0.04,
          ),
        );
    });
    falcon.position.set(-3.0, 3.04, -0.95);

    // Headcloth, white and light, held by its cord
    thing(
      stage,
      (clay) => {
        const cloth = { tint: "#ffffff", gloss: 0.06 };
        clay.add(
          ball(1.62, 0.92, 1.5, 28, 14),
          cloth,
          at(0, 1.02, -0.22, -0.1),
        );
        for (const s of [-1, 1]) {
          // Two falls over the shoulders, behind the headphones
          clay.add(
            cord(
              [
                [0.9 * s, 1.5, 0.55],
                [1.66 * s, 0.9, 0.0],
                [1.98 * s, -0.4, -0.4],
                [2.02 * s, -1.7, -0.3],
              ],
              (t) => 0.42 + t * 0.12,
              16,
              9,
            ),
            cloth,
          );
          clay.add(
            cord(
              [
                [0.6 * s, 1.5, -0.7],
                [1.2 * s, 0.6, -1.3],
                [1.3 * s, -1.2, -1.3],
              ],
              0.6,
              12,
              9,
            ),
            cloth,
          );
          for (let k = 0; k < 7; k++)
            clay.add(
              limb(
                v3((1.7 + k * 0.1) * s, -2.1, -0.4 + (k % 2) * 0.16),
                v3((1.7 + k * 0.1) * s, -2.4, -0.4 + (k % 2) * 0.16),
                0.045,
                0.02,
                5,
              ),
              cloth,
            );
        }
        // A little fold over the brow
        clay.add(
          cord(
            [
              [-1.24, 1.02, 0.86],
              [-0.5, 1.2, 1.32],
              [0, 1.32, 1.42],
              [0.5, 1.2, 1.32],
              [1.24, 1.02, 0.86],
            ],
            0.17,
            20,
            7,
          ),
          cloth,
        );
        for (const k of [0, 1])
          clay.add(
            new TorusGeometry(1.4 - k * 0.07, 0.12, 8, 44),
            { tint: "#17171c", gloss: 0.5 },
            at(0, 1.42 + k * 0.21, -0.14, PI / 2 - 0.14, 0, 0, 1, 0.94, 1),
          );
      },
      head,
    );

    // The lantern itself, in his paw
    const fanous = thing(
      stage,
      (clay) => {
        const metal = { tint: "#c98a2a", to: "#ffd98a", gloss: 1 };
        clay.add(new TorusGeometry(0.2, 0.04, 6, 18), metal, at(0, 2.2, 0));
        clay.add(
          lathe(
            [
              [0, 2.06],
              [0.1, 1.98],
              [0.12, 1.86],
              [0.34, 1.66],
              [0.5, 1.4],
              [0.7, 1.3],
              [0.7, 1.24],
              [0, 1.24],
            ],
            8,
          ),
          metal,
        );
        clay.add(
          lathe(
            [
              [0.56, 0.36],
              [0.6, 0.8],
              [0.52, 1.24],
              [0, 1.24],
            ],
            8,
          ),
          { tint: "#ffc24a", to: "#fff0b0", glow: 1 },
        );
        const glass = ["#ff6a4a", "#2fc9b8", "#ffd23f", "#4f9bff"];
        for (let i = 0; i < 8; i++) {
          const a = ((i + 0.5) / 8) * TAU;
          clay.add(
            limb(
              v3(
                Math.cos(a - PI / 8) * 0.57,
                0.34,
                Math.sin(a - PI / 8) * 0.57,
              ),
              v3(Math.cos(a - PI / 8) * 0.61, 0.8, Math.sin(a - PI / 8) * 0.61),
              0.045,
              0.045,
              5,
            ),
            metal,
          );
          clay.add(
            limb(
              v3(Math.cos(a - PI / 8) * 0.61, 0.8, Math.sin(a - PI / 8) * 0.61),
              v3(
                Math.cos(a - PI / 8) * 0.53,
                1.26,
                Math.sin(a - PI / 8) * 0.53,
              ),
              0.045,
              0.045,
              5,
            ),
            metal,
          );
          clay.add(
            plate(star8(0.17), 0.03, 0.01),
            { tint: glass[i % 4], glow: 0.8 },
            at(Math.sin(a) * 0.57, 0.82, Math.cos(a) * 0.57, 0, a),
          );
        }
        clay.add(
          lathe(
            [
              [0, 0.1],
              [0.5, 0.12],
              [0.7, 0.28],
              [0.66, 0.36],
              [0, 0.36],
            ],
            8,
          ),
          metal,
        );
        clay.add(
          lathe(
            [
              [0.18, -0.4],
              [0.12, -0.1],
              [0.24, 0.12],
              [0, 0.12],
            ],
            10,
          ),
          metal,
        );
      },
      arm,
    );
    fanous.position.copy(hand).add(v3(0.02, 0.28, 0.05));

    // Doves over the town at dusk
    const dove = new Clay();
    for (const s of [-1, 1])
      dove.add(
        cord(
          [
            [0, 0, 0],
            [0.28 * s, 0.14, -0.04],
            [0.6 * s, 0.0, -0.14],
          ],
          (t) => 0.07 - t * 0.05,
          8,
          5,
        ),
        { tint: "#ffffff", glow: 0.3 },
      );
    dove.add(ball(0.06, 0.06, 0.17, 7, 5), { tint: "#ffffff", glow: 0.3 });
    const flight = swarm(stage, dove, 9, (node, i, time) => {
      const a = time * 0.24 + i * 0.32;
      // On a phone round the tower only, as the headline is close by
      const [middle, wide] = stage.narrow ? [-7.4, 0.35] : [-4, 1];
      node.position.set(
        middle + Math.cos(a) * (4 + (i % 3) * 0.7) * wide,
        6.0 + Math.sin(a * 2 + i) * 0.5 + (i % 4) * 0.4,
        -8 + Math.sin(a) * 2.4,
      );
      node.rotation.set(0, -a, Math.sin(time * 9 + i) * 0.3);
      node.scale.setScalar(0.84 * stage.arrive(1.4));
    });

    const hood = pulse(2.6);
    const trot = pulse(4);
    const swing = pulse(3);
    let turn = 1.0;
    return {
      taps: [
        {
          at: v3(-5.0, -2.2, 3.3),
          r: 1.8,
          say: "ابن عمّي أبو الهول. اللغز الوحيد الذي لم يحلّه: من حذف قاعدة البيانات؟ 🐾",
          go: () => stage.tune([2, 3, 6, 7], 0.2),
        },
        {
          at: v3(0, y + 1.2, 7.9),
          r: 2.4,
          say: "على مهلك… القافلة تسير، والتحديثات تتنزّل 🐪",
          go() {
            trot.kick();
            stage.drums(130, 0, 0.16);
            stage.drums(130, 0.3, 0.16);
            stage.drums(220, 0.45, 0.1);
          },
        },
        {
          at: v3(-3.0, 3.7, -0.9),
          r: 0.8,
          say: "صقري يرى الخطأ من ارتفاع كيلومترين 🦅",
          go() {
            hood.kick();
            stage.tune([19, 22, 21], 0.1);
          },
        },
        {
          at: v3(-6.1, 0.8, 0.85),
          r: 1.0,
          say: "قهوتك يا ضيفي. وهزّ الفنجان إذا اكتفيت ☕",
          go: () => stage.steam(v3(-5.6, 0.6, 1.0), 6),
        },
        {
          at: v3(-4.4, 0.4, 1.0),
          r: 0.75,
          say: "سبع تمرات، ثم نبدأ الاجتماع",
          go: () => stage.tune([7, 6, 3, 2], 0.12),
        },
        {
          at: v3(6.7, 0.8, 1.1),
          r: 0.75,
          say: "دقيقة واحدة… بتوقيت التثبيت ⏳",
          go: () => stage.tune([14, 13, 10, 9, 7, 6, 3, 2], 0.09),
        },
        {
          at: v3(3.0, 4.8, -1.5),
          r: 1.2,
          say: "نوّرتوا الموقع! 🏮",
          go() {
            swing.kick();
            stage.sparks(v3(3.0, 5.0, -1.2), 16);
            stage.tune([2, 7, 9, 14], 0.12);
          },
        },
        {
          at: beacon,
          r: 2.0,
          say: "من هناك تصل الإشارة إلى القمر",
          go: () => stage.tune([2, 9, 14, 21], 0.12),
        },
        {
          at: v3(-6.0, 0.8, -6.4),
          r: 2.6,
          say: "برج الهواء: تبريد خوادم بلا كهرباء منذ قرون",
          go: () => stage.tune([9, 7, 6, 3], 0.16),
        },
      ],
      tick(time, dt) {
        // On a phone the headline begins right over it, at the right edge of the
        // screen: there it stands on the other side, where the sky is open
        const x = stage.narrow ? -7.4 : tx;
        const size = stage.narrow ? 0.8 : 1;
        tower.scale.setScalar(size);
        tower.position.set(x - tx * size, y - y * size, tz - tz * size);
        beacon.set(x, y + 9.1 * size, tz);
        const fast = trot.tick(dt);
        turn -= dt * (0.09 + fast * 0.4);
        caravan.forEach((node, i) => {
          const step = time * (2.2 + fast * 5) + i * 1.3;
          circle(
            node,
            7.9,
            turn + i * 0.34,
            y + 0.05 + Math.abs(Math.sin(step)) * 0.05,
          );
          node.rotation.y += PI;
          node.rotation.x = Math.sin(step) * 0.035;
          node.scale.setScalar(1.04 * stage.arrive(1.0 + i * 0.12));
        });
        const up = Math.sin(hood.tick(dt) * PI);
        falcon.scale.set(
          stage.arrive(1.2) * (1 + up * 0.14),
          stage.arrive(1.2) * (1 + up * 0.1),
          stage.arrive(1.2),
        );
        falcon.rotation.y = 0.6 + Math.sin(Math.floor(time * 0.7) * 2.4) * 0.5;
        falcon.position.y = 3.04 + up * 0.5;
        fanous.rotation.z =
          Math.sin(time * 1.4) * 0.05 +
          Math.sin(time * 7) * 0.2 * swing.tick(dt);
        flight(time);
      },
    };
  },
};
export default arabia;
