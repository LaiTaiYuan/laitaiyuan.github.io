import { Group, Path, Shape, TorusGeometry } from "three";
import type { Matrix4 } from "three";
import { PAINT } from "../paints";
import {
  at,
  ball,
  box,
  Clay,
  clamp,
  dice,
  drum,
  lathe,
  limb,
  plate,
  TAU,
  v3,
} from "../worldKit";
import {
  brick,
  circle,
  cord,
  GROUND,
  island,
  lane,
  lantern,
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

// China, painted: one ink-wash scroll with karst peaks in the mist, a moon gate
// and a pond. Everything is ink and water, except what brings luck: the red
// and gold of a dragon that flies round the desk, and of a dancing lion that
// hops along the poles.
const INK = "#23262e";
const RED = "#d8301f";
const GOLD = "#f2b233";
const BRUSH = '"Ma Shan Zheng", "Kaiti SC", STKaiti, KaiTi, serif';

function pavilion(clay: Clay, on: Matrix4) {
  clay.add(
    lathe(
      [
        [0, 0],
        [1.5, 0],
        [1.5, 0.28],
        [1.36, 0.34],
        [0, 0.34],
      ],
      6,
    ),
    "#c9c6bb",
    on.clone(),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + PI / 6;
    clay.add(
      drum(0.09, 2.1, 8),
      { tint: RED, gloss: 0.4 },
      upon(on, Math.sin(a) * 1.12, 0.32, Math.cos(a) * 1.12),
    );
  }
  clay.add(
    lathe(
      [
        [0, 2.36],
        [1.26, 2.36],
        [1.26, 2.52],
        [0, 2.52],
      ],
      6,
    ),
    "#8d5a3c",
    on.clone(),
  );
  // Six ridges that turn up at their ends
  clay.add(
    lathe(
      [
        [1.86, 2.44],
        [1.5, 2.6],
        [0.9, 2.98],
        [0.36, 3.6],
        [0, 4.0],
      ],
      6,
    ),
    { tint: "#4b545c", to: "#79858c", gloss: 0.15 },
    on.clone(),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    clay.add(
      cord(
        [
          [s * 0.1, 3.96, c * 0.1],
          [s * 0.9, 3.0, c * 0.9],
          [s * 1.6, 2.62, c * 1.6],
          [s * 2.16, 2.86, c * 2.16],
        ],
        0.055,
        14,
        5,
      ).applyMatrix4(on),
      INK,
    );
  }
  clay.add(
    ball(0.17, 0.24, 0.17, 10, 8),
    { tint: GOLD, gloss: 0.8 },
    upon(on, 0, 4.14, 0),
  );
}

function bamboo(
  clay: Clay,
  on: Matrix4,
  h: number,
  lean: number,
  seed: number,
) {
  const roll = dice(seed);
  const parts = Math.round(h / 0.72);
  let [x, y] = [0, 0];
  for (let i = 0; i < parts; i++) {
    const t = i / parts;
    const nx = x + lean * t * 0.3;
    clay.add(
      limb(
        v3(x, y + 0.03, 0),
        v3(nx, y + 0.7, 0),
        0.085 - t * 0.03,
        0.08 - t * 0.03,
        7,
      ),
      { tint: "#5e8f57", to: "#8fb573", gloss: 0.5 },
      on.clone(),
    );
    [x, y] = [nx, y + 0.72];
    if (i < parts * 0.34) continue;
    for (let k = 0; k < 4; k++) {
      const a = roll() * TAU;
      const far = 0.5 + roll() * 0.6;
      clay.add(
        limb(
          v3(x, y, 0),
          v3(x + Math.cos(a) * far, y - 0.2 - roll() * 0.4, Math.sin(a) * far),
          0.1,
          0.012,
          5,
        ).applyMatrix4(at(0, 0, 0)),
        { tint: "#3f7a4a", to: "#7fae62", gloss: 0.2 },
        on.clone(),
      );
    }
  }
}

function panda(clay: Clay, on: Matrix4) {
  const white = { tint: "#f7f3e8", gloss: 0.15 };
  const black = { tint: INK, gloss: 0.2 };
  clay.add(ball(0.78, 0.8, 0.7, 16, 12), white, upon(on, 0, 0.78, 0));
  clay.add(ball(0.8, 0.3, 0.72, 16, 9), black, upon(on, 0, 1.2, 0));
  const face = upon(on, 0, 1.86, 0.14);
  clay.add(ball(0.62, 0.54, 0.54, 16, 12), white, face.clone());
  for (const s of [-1, 1]) {
    clay.add(
      ball(0.21, 0.21, 0.12, 10, 8),
      black,
      upon(face, 0.46 * s, 0.44, -0.04),
    );
    clay.add(
      ball(0.16, 0.2, 0.1, 10, 8),
      black,
      upon(face, 0.24 * s, 0.04, 0.45, 0, 0, 0.5 * s),
    );
    clay.add(
      ball(0.05, 0.055, 0.04, 8, 6),
      { tint: "#ffffff", glow: 0.5 },
      upon(face, 0.22 * s, 0.08, 0.54),
    );
    clay.add(
      limb(v3(0.4 * s, 0.32, 0.4), v3(0.5 * s, 0.2, 1.0), 0.28, 0.26, 10),
      black,
      on.clone(),
    );
    clay.add(
      ball(0.17, 0.17, 0.05, 10, 8),
      "#8d8378",
      upon(on, 0.5 * s, 0.24, 1.23),
    );
  }
  clay.add(ball(0.09, 0.06, 0.06, 8, 6), black, upon(face, 0, -0.1, 0.53));
  clay.add(
    limb(v3(-0.62, 1.22, 0.2), v3(-0.1, 1.2, 0.76), 0.2, 0.17, 9),
    black,
    on.clone(),
  );
  clay.add(
    limb(v3(0.62, 1.22, 0.2), v3(0.3, 1.36, 0.72), 0.2, 0.17, 9),
    black,
    on.clone(),
  );
  clay.add(
    limb(v3(-0.3, 1.06, 0.86), v3(0.62, 1.72, 0.8), 0.06, 0.05, 7),
    { tint: "#6da35c", gloss: 0.6 },
    on.clone(),
  );
  for (const [x, y] of [
    [0.6, 1.95],
    [0.86, 1.72],
    [0.9, 1.9],
  ])
    clay.add(
      limb(v3(0.6, 1.7, 0.8), v3(x, y, 0.82), 0.07, 0.01, 5),
      "#4f8c4c",
      on.clone(),
    );
}

// The head of a dancing lion, as a hat or on a dancer: about 1.3 in radius
function dancer(clay: Clay, on: Matrix4, jaw: boolean) {
  const red = { tint: RED, gloss: 0.35 };
  const gold = { tint: GOLD, gloss: 0.8 };
  const fluff = { tint: "#fffaf0", gloss: 0.05 };
  clay.add(ball(1.28, 1.0, 1.24, 22, 14), red, upon(on, 0, 0.1, 0));
  const tufts = 24;
  for (let i = 0; i < tufts; i++) {
    const a = (i / tufts) * TAU;
    clay.add(
      ball(0.2, 0.19, 0.2, 8, 6),
      fluff,
      upon(
        on,
        Math.sin(a) * 1.36,
        -0.12 - Math.cos(a) * 0.08,
        Math.cos(a) * 1.3,
      ),
    );
  }
  for (const s of [-1, 1]) {
    // Eyes that roll, under brows of fur
    clay.add(
      ball(0.4, 0.4, 0.3, 16, 12),
      gold,
      upon(on, 0.55 * s, 0.42, 0.98, -0.2, 0.3 * s),
    );
    clay.add(
      ball(0.32, 0.32, 0.3, 16, 12),
      { tint: "#ffffff", gloss: 0.9, glow: 0.2 },
      upon(on, 0.57 * s, 0.43, 1.07, -0.2, 0.3 * s),
    );
    clay.add(
      ball(0.17, 0.19, 0.12, 12, 9),
      { tint: "#14161c", gloss: 1 },
      upon(on, 0.6 * s, 0.42, 1.31),
    );
    for (let k = 0; k < 5; k++)
      clay.add(
        ball(0.13, 0.12, 0.12, 7, 5),
        fluff,
        upon(
          on,
          (0.2 + k * 0.18) * s,
          0.84 - (k - 2) ** 2 * 0.035,
          0.96 - k * 0.06,
        ),
      );
    // Ears, gold inside
    clay.add(
      ball(0.2, 0.4, 0.09, 10, 8),
      red,
      upon(on, 1.14 * s, 0.86, 0.1, 0, 0.3 * s, -0.55 * s),
    );
    clay.add(
      ball(0.13, 0.3, 0.06, 10, 8),
      gold,
      upon(on, 1.14 * s, 0.84, 0.17, 0, 0.3 * s, -0.55 * s),
    );
    for (let k = 0; k < 3; k++)
      clay.add(
        new TorusGeometry(0.17 + k * 0.1, 0.03, 5, 14, PI),
        gold,
        upon(on, 0.98 * s, 0.28, 0.66, 0, 0.95 * s, k * 0.3),
      );
  }
  clay.add(
    limb(v3(0, 0.88, 0.62), v3(0, 1.5, 0.76), 0.2, 0.09, 10),
    gold,
    on.clone(),
  );
  clay.add(
    new TorusGeometry(0.19, 0.05, 6, 16),
    { tint: "#2f8f8a", gloss: 0.7 },
    upon(on, 0, 0.66, 1.02, -0.5),
  );
  clay.add(
    ball(0.15, 0.15, 0.05, 12, 8),
    { tint: "#dff4ff", gloss: 1, glow: 0.4 },
    upon(on, 0, 0.66, 1.02, -0.5),
  );
  clay.add(
    ball(0.3, 0.2, 0.18, 12, 9),
    { tint: "#2f8f8a", gloss: 0.7 },
    upon(on, 0, 0.2, 1.3),
  );
  if (!jaw) return;
  clay.add(ball(1.0, 0.34, 0.84, 18, 9), red, upon(on, 0, -0.62, 0.32, 0.28));
  clay.add(
    brick(1.5, 0.12, 0.1),
    { tint: "#ffffff", glow: 0.3 },
    upon(on, 0, -0.36, 1.08),
  );
  for (let k = -3; k <= 3; k++)
    clay.add(
      limb(
        v3(k * 0.24, -0.62, 1.0 - Math.abs(k) * 0.06),
        v3(k * 0.28, -1.12, 0.96 - Math.abs(k) * 0.05),
        0.15,
        0.05,
        6,
      ),
      fluff,
      on.clone(),
    );
}

const ring = (inside: number, outside: number) => {
  const shape = new Shape();
  shape.absarc(0, 0, outside, 0, TAU, false);
  const hole = new Path();
  hole.absarc(0, 0, inside, 0, TAU, true);
  shape.holes.push(hole);
  return shape;
};

const china: Country = {
  look: {
    bright: true,
    fog: "#ece7da",
    key: [0.98, 0.94, 0.86],
    sky: [0.72, 0.73, 0.72],
    ground: [0.42, 0.4, 0.38],
    rim: [0.1, 0.1, 0.08],
    dye: {
      [PAINT.desk]: "#a4583a",
      [PAINT.deskSide]: "#7c3d28",
      [PAINT.deskLeg]: "#6b3324",
      [PAINT.deskFoot]: "#4a231a",
      [PAINT.chair]: "#4b545c",
      [PAINT.shirt]: "#d23a26",
      [PAINT.denim]: "#3c4352",
      [PAINT.denimDeep]: "#262b36",
      [PAINT.cuff]: "#f4ead2",
      [PAINT.band]: "#f2b233",
      [PAINT.cups]: "#27405e",
      [PAINT.lamp]: "#4f7f6d",
      [PAINT.lampLight]: "#79a690",
      [PAINT.lampBase]: "#365a4c",
      [PAINT.machine]: "#efe7d4",
      [PAINT.keyboard]: "#3c4352",
      "#7cc46a": "#79a690",
      "#0a47d8": "#2c3f57",
      "#062fa0": "#1f2b3b",
      "#2e8bff": "#6f8fae",
      "#7db8ff": "#b9c9d3",
    },
    // Pigment settles in pools on wet paper; the line around it was drawn with
    // a brush that was running dry
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 g = gl_FragCoord.xy / uDot;
        vec2 q = flatten(vP, vO);
        float wet = fbm(q * 1.5 + 3.0);
        float dry = fbm(vec2(q.x * 7.0 + q.y * 2.0, q.y * 7.0 - q.x * 2.0));
        float fibre = noise(g * vec2(0.9, 0.16)) * 0.5 + noise(g * vec2(0.16, 0.9)) * 0.5;
        float shade = smoothstep(0.7, 0.1, key + (wet - 0.5) * 0.62);
        float bold = max(tint.r, max(tint.g, tint.b)) - min(tint.r, min(tint.g, tint.b));
        vec3 pale = mix(tint, vec3(0.9, 0.87, 0.8), 0.2 - min(bold, 0.7) * 0.22);
        vec3 c = mix(pale * 1.1, pale * vec3(0.36, 0.38, 0.44), shade * 0.82);
        // A darker rim where a pool of colour has dried
        c *= 1.0 - 0.3 * smoothstep(0.05, 0.0, abs(fract(wet * 3.4) - 0.5)) * shade;
        c *= 0.86 + fibre * 0.24;
        float line = outline(edge + (dry - 0.5) * 0.34, n, 0.6, 0.74);
        return mix(c, vec3(0.018, 0.018, 0.024), line * (0.62 + 0.38 * dry));
      }`,
  },
  sky: {
    // Rice paper. Ranges of hills, each a single stroke that thins into mist,
    // and the seal-red sun
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        float fibre = noise(g * vec2(0.03, 0.5)) * 0.5 + noise(g * vec2(0.42, 0.04)) * 0.5;
        vec3 c = mix(vec3(0.952, 0.93, 0.875), vec3(0.972, 0.955, 0.912), smoothstep(-0.2, 0.3, p.y));
        c = mix(c, c * mix(vec3(1.0), a + 0.55, 0.5), cloud(p, vec2(-0.42, 0.16), 0.2) * 0.35);
        c = mix(c, c * mix(vec3(1.0), b + 0.55, 0.5), cloud(p, vec2(0.42, -0.1), 0.24) * 0.4);
        float sun = length(p - hang(vec2(-0.03, 0.2), vec2(0.39, 0.19))) - 0.032;
        c = mix(c, vec3(0.87, 0.27, 0.16), smoothstep(0.003, -0.002, sun + 0.002 * noise(g * 0.12)) * 0.86 * uShine);
        for (int i = 0; i < 4; i++) {
          float k = float(i);
          float x = p.x * (2.2 + k * 0.7) + k * 7.3 + t * 0.02 * (k + 1.0);
          float peaks = pow(noise(vec2(x * 2.6, k * 3.0)), 1.5) * 0.2 + noise(vec2(x * 11.0, k)) * 0.035 + noise(vec2(x * 40.0, k)) * 0.006;
          float top = -0.04 - k * 0.075 + peaks;
          float under = top - p.y;
          float wash = smoothstep(0.0, 0.004, under) * exp(-max(under, 0.0) * (13.0 - k * 1.5)) * (0.16 + k * 0.05);
          wash *= 0.75 + 0.5 * fbm(g * 0.012 + k * 9.0);
          c = mix(c, vec3(0.22, 0.27, 0.32), wash);
        }
        // A blot of ink that somebody left in the corner
        float blot = fbm(g * 0.006 + 4.0) - 0.35 * smoothstep(0.0, 0.3, length(p - vec2(0.5, 0.3)));
        c = mix(c, vec3(0.3, 0.33, 0.37), smoothstep(0.4, 0.62, blot) * 0.14);
        return c * (0.96 + fibre * 0.055);
      }`,
    specks: {
      amount: 54,
      size: [9, 22],
      palette: ["#d8402e", "#e8604a", "#c92c2c", "#f08a78"],
      fall: 24,
      sway: 44,
      spin: 0.1,
      // Plum blossom: five dabs with a full brush
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          q.y /= mix(0.45, 1.0, abs(cos(t * 0.8 + seed * 20.0)));
          float a = atan(q.y, q.x), r = length(q);
          float petal = 0.62 + 0.2 * abs(cos(a * 2.5));
          float body = smoothstep(0.04, -0.12, r - petal);
          float ink = noise(q * 3.0 + seed * 30.0);
          vec3 c = mix(tint, tint * 0.72, smoothstep(0.7, 0.2, r) * 0.6 + ink * 0.3);
          c = mix(c, vec3(0.96, 0.8, 0.35), smoothstep(0.2, 0.12, r));
          return vec4(c, body * (0.62 + 0.38 * ink));
        }`,
    },
  },
  haze: 0.86,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "zither",
  // Mo Li Hua, the jasmine flower
  song: [
    [4, 1],
    [4, 0.5],
    [7, 0.5],
    [9, 0.5],
    [12, 0.5],
    [12, 0.5],
    [9, 0.5],
    [7, 1],
    [7, 0.5],
    [9, 0.5],
    [7, 2],
    [4, 1],
    [4, 0.5],
    [7, 0.5],
    [9, 0.5],
    [12, 0.5],
    [12, 0.5],
    [9, 0.5],
    [7, 1],
    [7, 0.5],
    [9, 0.5],
    [7, 2],
  ],
  beat: 0.42,
  gate(clay) {
    clay.add(plate(ring(1, 1.3), 0.3, 0.02, 40), {
      tint: "#f5f0e2",
      gloss: 0.1,
    });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      clay.add(
        drum(0.075, 0.44, 8),
        { tint: i % 2 ? "#4b545c" : "#3a4148", gloss: 0.2 },
        at(Math.cos(a) * 1.34, Math.sin(a) * 1.34, -0.22, PI / 2),
      );
    }
    for (const s of [-1, 1])
      lantern(clay, at(1.32 * s, -0.1, 0.22), {
        r: 0.2,
        tall: 0.9,
        tint: RED,
        to: "#ff6a4a",
        glow: 0.4,
      });
    clay.add(
      cord(
        [
          [-1.9, -1.3, 0.2],
          [-1.4, -0.95, 0.3],
          [-1.05, -0.5, 0.3],
          [-0.6, -0.1, 0.36],
        ],
        (t) => 0.06 - t * 0.045,
        16,
        6,
      ),
      INK,
    );
    for (const [x, y] of [
      [-1.4, -0.86],
      [-1.08, -0.4],
      [-0.8, -0.24],
      [-0.56, 0],
      [-1.18, -0.72],
    ])
      for (let k = 0; k < 5; k++)
        clay.add(
          ball(0.07, 0.07, 0.03, 7, 5),
          { tint: "#d8402e", gloss: 0.1 },
          at(
            x + Math.cos(k * 1.257) * 0.075,
            y + Math.sin(k * 1.257) * 0.075,
            0.38,
          ),
        );
  },

  build(stage) {
    const { arm, body, group, hand, head, mesh } = stage;
    const roll = dice(17);
    const set = new Clay();
    island(set, {
      top: { tint: "#dcd6c4", gloss: 0.05 },
      rim: { tint: "#8d8f88", gloss: 0.1 },
      under: { tint: "#5d656b", to: "#aeb1ab", gloss: 0.05 },
      seed: 23,
      deep: 5.2,
    });
    // The pond, with stones around it
    lane(set, 7.0, 3.3, { tint: "#8fb0b0", to: "#c9d9d2", gloss: 0.7 });
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TAU + roll() * 0.08;
      const r = i % 2 ? 8.75 : 5.3;
      set.add(
        rock(
          i + 3,
          0.3 + roll() * 0.26,
          0.2 + roll() * 0.16,
          0.3 + roll() * 0.2,
          1,
          0.4,
        ),
        { tint: i % 3 ? "#9a9c94" : "#6f757a", gloss: 0.05 },
        at(Math.cos(a) * r, GROUND + 0.08, Math.sin(a) * r, 0, roll() * 6),
      );
    }
    // Lotus leaves and flowers
    for (let i = 0; i < 9; i++) {
      const a = [0.35, 0.5, 2.55, 2.75, 3.05, 5.9, 6.1, 3.4, 0.05][i];
      const r = 6.4 + (i % 3) * 0.7;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      set.add(
        lathe(
          [
            [0, 0.02],
            [0.52 - (i % 3) * 0.08, 0],
            [0.56 - (i % 3) * 0.08, 0.07],
          ],
          18,
        ),
        { tint: "#5f8f62", to: "#8fb573", gloss: 0.2 },
        at(x, GROUND + 0.1, z),
      );
      if (i % 2) continue;
      for (let k = 0; k < 8; k++)
        set.add(
          ball(0.1, 0.24, 0.05, 7, 6),
          { tint: "#f4a6a0", to: "#fff0ea", gloss: 0.1 },
          at(
            x + Math.cos(k * 0.785) * 0.13,
            GROUND + 0.34,
            z + Math.sin(k * 0.785) * 0.13,
            0.5 * Math.sin(k * 0.785),
            0,
            -0.5 * Math.cos(k * 0.785),
          ),
        );
      set.add(ball(0.09, 0.08, 0.09, 7, 5), GOLD, at(x, GROUND + 0.3, z));
    }

    // Peaks like those along the Li river
    const peak = (
      x: number,
      z: number,
      w: number,
      h: number,
      seed: number,
      dark: string,
      mist: string,
    ) => {
      set.from(x, GROUND, z, 0.4 + seed * 0.02);
      set.add(
        rock(seed, w, h, w * 0.9, 3, 0.3),
        { tint: mist, to: dark, gloss: 0.02 },
        at(x, GROUND + h * 0.12, z, 0, seed),
      );
    };
    peak(-8.0, -7.6, 1.5, 7.4, 4, "#5f6d72", "#e6e2d6");
    peak(-5.7, -9.4, 1.7, 10.6, 9, "#7c8a8e", "#ebe7dc");
    peak(-3.3, -8.6, 1.3, 7.6, 14, "#69777c", "#e6e2d6");
    peak(3.4, -9.6, 1.5, 9.0, 21, "#86949a", "#ebe7dc");
    peak(8.6, -7.0, 1.4, 6.6, 26, "#5f6d72", "#e6e2d6");
    // Clouds that lie across them
    for (const [x, y, z, w] of [
      [-7.4, -0.6, -6.0, 1.9],
      [-5.0, 1.8, -7.2, 1.7],
      [-3.0, 0.1, -7.0, 1.4],
      [3.6, 2.4, -8.0, 1.6],
      [8.2, 0.4, -5.4, 1.5],
    ]) {
      set.from(x, y, z, 0.9);
      for (let k = -2; k <= 2; k++)
        set.add(
          ball(w * 0.42, w * 0.15, w * 0.24, 12, 8),
          { tint: "#fbf8ef", gloss: 0, glow: 0.35 },
          at(x + k * w * 0.36, y + (k % 2 ? 0.1 : -0.04) * w, z + k * 0.05),
        );
    }
    // A pine that welcomes guests, and the pavilion on its rock
    set.from(-6.3, GROUND, -4.2, 0.6);
    set.add(
      rock(41, 2.0, 2.2, 1.7, 2, 0.3),
      { tint: "#d6d2c5", to: "#7a8388", gloss: 0.03 },
      at(-6.2, GROUND + 0.6, -4.4),
    );
    pavilion(set, place(-6.2, -4.4, 0.2, 0.86, GROUND + 2.35));
    set.from(-8.2, GROUND, -2.6, 0.7);
    set.add(
      cord(
        [
          [-8.0, GROUND, -2.6],
          [-8.4, -2.6, -2.5],
          [-7.7, -1.2, -2.5],
          [-8.6, 0.2, -2.4],
        ],
        (t) => 0.3 - t * 0.17,
        18,
        8,
      ),
      { tint: "#5b4335", gloss: 0.05 },
    );
    for (const [x, y, w] of [
      [-8.9, 0.3, 1.15],
      [-7.6, -0.4, 0.95],
      [-8.8, -1.2, 1.0],
      [-7.4, -1.7, 0.7],
      [-8.3, 1.0, 0.8],
    ]) {
      set.add(
        cord(
          [
            [-8.1, y - 0.5, -2.5],
            [(x - 8.1) / 2, y - 0.16, -2.45],
            [x, y - 0.1, -2.4],
          ],
          0.07,
          6,
          5,
        ),
        "#5b4335",
      );
      set.add(
        ball(w, w * 0.24, w * 0.7, 14, 8),
        { tint: "#2f5145", to: "#5f8a6c", gloss: 0.03 },
        at(x, y, -2.4),
      );
      set.add(
        ball(w * 0.6, w * 0.2, w * 0.5, 12, 7),
        { tint: "#3b6350", to: "#7ba37d", gloss: 0.03 },
        at(x + 0.16, y + 0.19, -2.3),
      );
    }

    // The moon gate on the right, bamboo behind it, the panda before it
    const [terrace, base] = [GROUND + 2.9, place(5.9, -5.7, -0.16)];
    set.from(5.9, GROUND, -5.7, 0.6);
    set.add(
      brick(6.4, 2.9, 2.4),
      { tint: "#a9aca4", to: "#c9c9bf", gloss: 0.05 },
      upon(base, 0, 1.45, 0),
    );
    set.add(
      brick(6.7, 0.24, 2.7),
      { tint: "#d9d6c9", gloss: 0.05 },
      upon(base, 0, 2.86, 0),
    );
    for (let i = 0; i < 6; i++)
      set.add(
        brick(2.2, 0.48, 0.4),
        { tint: i % 2 ? "#c9c9bf" : "#b9bab1", gloss: 0.05 },
        upon(base, 0, 0.24 + i * 0.48, 3.4 - i * 0.4),
      );
    set.from(5.9, terrace, -5.7, 0.8);
    const wall = place(5.9, -5.7, -0.16, 1, terrace);
    const pane = new Shape();
    pane.moveTo(-2.7, 0);
    pane.lineTo(2.7, 0);
    pane.lineTo(2.7, 4.6);
    pane.quadraticCurveTo(1.35, 5.0, 0, 4.5);
    pane.quadraticCurveTo(-1.35, 5.0, -2.7, 4.6);
    const round = new Path();
    round.absarc(0, 2.1, 1.5, 0, TAU, true);
    pane.holes.push(round);
    set.add(
      plate(pane, 0.36, 0.02, 24),
      { tint: "#f7f2e6", gloss: 0.05 },
      wall.clone(),
    );
    set.add(
      plate(ring(1.5, 1.66), 0.46, 0.02, 40),
      { tint: "#8d948f", gloss: 0.1 },
      upon(wall, 0, 2.1, 0),
    );
    for (let i = 0; i < 23; i++) {
      const x = -2.75 + i * 0.25;
      const u = Math.abs(x) / 2.7;
      const y = 4.62 + Math.sin(u * PI) * 0.22 - (1 - u) ** 6 * 0.1;
      set.add(
        drum(0.13, 0.86, 8),
        { tint: i % 2 ? "#4b545c" : "#3a4148", gloss: 0.1 },
        upon(wall, x, y, -0.43, PI / 2),
      );
    }
    lantern(set, upon(wall, 0, 3.5, 0.1), {
      r: 0.36,
      tall: 0.9,
      tint: RED,
      to: "#ff6a4a",
      glow: 0.3,
    });
    for (let i = 0; i < 7; i++)
      bamboo(
        set,
        upon(base, -2.7 + i * 0.9, 2.9, -1.5 - (i % 2) * 0.5, 0, i),
        5.4 + ((i * 5) % 4) * 0.7,
        (i - 3) * 0.2,
        i + 4,
      );
    set.from(7.6, GROUND, -2.0, 0.9);
    panda(set, place(7.5, -2.0, -0.5, 1.02, GROUND + 0.1));

    // Poles for the dance, tallest in the middle
    const poles = Array.from({ length: 8 }, (_, i) => {
      const a = 0.62 + (i / 7) * (PI - 1.24);
      const h = 0.75 + Math.sin((i / 7) * PI) * 0.35 + (i % 2) * 0.3;
      return v3(Math.cos(a) * 7.0, GROUND + h, Math.sin(a) * 7.0);
    });
    poles.forEach((top, i) => {
      set.from(top.x, GROUND, top.z, 0.9 + i * 0.05);
      set.add(
        drum(0.3, top.y - GROUND - 0.08, 14),
        { tint: RED, gloss: 0.4 },
        at(top.x, GROUND, top.z),
      );
      set.add(
        drum(0.4, 0.1, 16),
        { tint: GOLD, gloss: 0.6 },
        at(top.x, top.y - 0.08, top.z),
      );
    });

    // The scholar's desk: brushes, ink, tea under its lid, an abacus
    set.from(-6.3, 0, 0.8, 0.7);
    set.add(
      brick(1.5, 0.12, 0.7),
      { tint: "#5a2e20", gloss: 0.5 },
      at(-6.2, 0.06, 0.7),
    );
    for (const s of [-1, 1])
      set.add(
        limb(
          v3(-6.2 + 0.62 * s, 0.1, 0.7),
          v3(-6.2 + 0.62 * s, 2.3, 0.7),
          0.06,
          0.05,
          8,
        ),
        { tint: "#5a2e20", gloss: 0.5 },
      );
    set.add(
      cord(
        [
          [-7.05, 2.42, 0.7],
          [-6.8, 2.26, 0.7],
          [-6.2, 2.3, 0.7],
          [-5.6, 2.26, 0.7],
          [-5.35, 2.42, 0.7],
        ],
        0.065,
        16,
        6,
      ),
      { tint: "#5a2e20", gloss: 0.5 },
    );
    [0.95, 1.2, 0.8, 1.05].forEach((long, i) => {
      const x = -6.62 + i * 0.28;
      set.add(limb(v3(x, 2.16, 0.7), v3(x, 2.16 - long, 0.7), 0.045, 0.05, 7), {
        tint: ["#c9a26a", "#2f6b52", "#a4343a", "#27405e"][i],
        gloss: 0.7,
      });
      set.add(
        limb(v3(x, 2.14 - long, 0.7), v3(x, 1.86 - long, 0.7), 0.075, 0.01, 7),
        i % 2 ? "#f5efe0" : INK,
      );
    });
    set.from(-4.5, 0, 1.0, 0.66);
    set.add(
      box(1.5, 0.24, 1.0, 0.1),
      { tint: "#3a3f49", gloss: 0.4 },
      at(-4.5, 0.12, 1.05, 0, 0.18),
    );
    set.add(
      drum(0.36, 0.03, 24),
      { tint: "#0f1116", gloss: 1 },
      at(-4.68, 0.23, 1.1, 0, 0.18, 0, 1.1, 1, 0.9),
    );
    set.add(
      box(0.2, 0.52, 0.16, 0.02),
      { tint: "#14161c", gloss: 0.5 },
      at(-4.1, 0.44, 0.92, 0, 0.3, -0.34),
    );
    const cup = at(-2.95, 0, 1.1);
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0.03],
          [0.5, 0.05],
          [0.62, 0.14],
        ],
        24,
      ),
      { tint: "#f7f5ee", gloss: 0.9 },
      cup.clone(),
    );
    set.add(
      lathe(
        [
          [0.2, 0.08],
          [0.24, 0.14],
          [0.42, 0.4],
          [0.5, 0.66],
          [0.45, 0.66],
          [0, 0.5],
        ],
        24,
      ),
      { tint: "#f7f5ee", gloss: 0.9 },
      cup.clone(),
    );
    set.add(
      lathe(
        [
          [0.45, 0.68],
          [0.36, 0.82],
          [0.16, 0.9],
          [0.13, 0.98],
          [0.17, 1.02],
          [0, 1.03],
        ],
        24,
      ),
      { tint: "#f7f5ee", gloss: 0.9 },
      upon(cup, 0.06, -0.02, 0, 0.12, 0, 0.12),
    );
    for (let i = 0; i < 9; i++)
      set.add(
        ball(0.055, 0.055, 0.02, 7, 5),
        "#27508f",
        upon(
          cup,
          Math.sin((i / 9) * TAU) * 0.43,
          0.42,
          Math.cos((i / 9) * TAU) * 0.43,
          0,
          (i / 9) * TAU,
        ),
      );
    set.from(6.4, 0, 1.1, 1.05);
    const abacus = at(6.35, 0.1, 1.1, -0.62, -0.12);
    for (const y of [0, 0.94, 1.3])
      set.add(
        brick(1.7, 0.09, 0.16),
        { tint: "#5a2e20", gloss: 0.6 },
        upon(abacus, 0, y, 0),
      );
    for (const s of [-1, 1])
      set.add(
        brick(0.09, 1.39, 0.16),
        { tint: "#5a2e20", gloss: 0.6 },
        upon(abacus, 0.83 * s, 0.65, 0),
      );
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.225;
      set.add(
        limb(v3(x, 0, 0), v3(x, 1.3, 0), 0.016, 0.016, 5),
        GOLD,
        abacus.clone(),
      );
      const raised = (i * 3) % 5;
      for (let k = 0; k < 4; k++)
        set.add(
          ball(0.1, 0.075, 0.1, 9, 6),
          { tint: "#a4343a", gloss: 0.8 },
          upon(abacus, x, 0.12 + k * 0.15 + (k >= 4 - raised ? 0.2 : 0), 0),
        );
      set.add(
        ball(0.1, 0.075, 0.1, 9, 6),
        { tint: "#a4343a", gloss: 0.8 },
        upon(abacus, x, i % 2 ? 1.05 : 1.2, 0),
      );
    }
    mesh(set.build({ pops: true }), body);

    // The couplet everybody who has ever shipped something would hang up
    const strip =
      (text: string) => (c: CanvasRenderingContext2D, w: number, h: number) => {
        c.fillStyle = "#c8261b";
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 240; i++) {
          c.fillStyle = `rgb(255 205 90 / ${0.15 + roll() * 0.4})`;
          c.fillRect(roll() * w, roll() * h, 1 + roll() * 3, 1 + roll() * 3);
        }
        const down = h > w;
        [...text].forEach((letter, i) =>
          write(
            c,
            letter,
            down ? w / 2 : ((i + 0.5) / text.length) * (w - 20) + 10,
            (down ? ((i + 0.5) / text.length) * (h - 24) + 14 : h / 2) + 2,
            (down ? w : h) * 0.88,
            w,
            "#1a120e",
            BRUSH,
            400,
          ),
        );
      };
    prints(stage, [
      {
        px: [84, 560],
        size: [0.56, 3.7],
        on: upon(wall, -2.18, 2.35, 0.22),
        glow: 0.12,
        draw: strip("千行代码一次过"),
      },
      {
        px: [84, 560],
        size: [0.56, 3.7],
        on: upon(wall, 2.18, 2.35, 0.22),
        glow: 0.12,
        draw: strip("万里江山零报错"),
      },
      {
        px: [300, 84],
        size: [1.9, 0.54],
        on: upon(wall, 0, 4.08, 0.24),
        glow: 0.12,
        draw: strip("上线大吉"),
      },
      {
        px: [96, 96],
        size: [0.62, 0.62],
        on: at(-0.2, -0.34, 1.93),
        draw(c, w, h) {
          c.fillStyle = "#c8261b";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#fbf4e4";
          c.lineWidth = 4;
          c.strokeRect(7, 7, w - 14, h - 14);
          write(c, "狮", w / 2, h / 2 + 3, 78, w, "#fbf4e4", BRUSH, 400);
        },
      },
    ]);

    // Koi under the leaves
    const koi = new Clay()
      .add(ball(0.17, 0.09, 0.44, 12, 8), { tint: "#fffaf0", gloss: 0.6 })
      .add(
        ball(0.15, 0.06, 0.16, 10, 6),
        { tint: "#e8462c", gloss: 0.6 },
        at(0.02, 0.05, 0.2),
      )
      .add(
        ball(0.13, 0.06, 0.13, 10, 6),
        { tint: "#e8462c", gloss: 0.6 },
        at(-0.03, 0.05, -0.14),
      )
      .add(
        ball(0.17, 0.02, 0.16, 8, 5),
        { tint: "#ffd9c8", gloss: 0.3 },
        at(0, 0, -0.52),
      );
    const swim = swarm(stage, koi, 7, (node, i, time) => {
      const turn = -time * (0.12 + (i % 3) * 0.03) + i * 0.92;
      circle(
        node,
        6.2 + (i % 3) * 0.8 + Math.sin(time * 0.5 + i) * 0.2,
        turn,
        GROUND + 0.12,
      );
      node.rotation.y += PI + Math.sin(time * 3 + i) * 0.22;
      node.scale.setScalar(1.15 * stage.arrive(1.1));
    });

    // The dragon: segments along a path that dips under the island in front
    // and climbs over the peaks behind
    const rings = 62;
    const link = new Clay()
      .add(
        lathe(
          [
            [0.3, -0.5],
            [0.4, -0.1],
            [0.45, 0.34],
            [0.39, 0.38],
            [0.3, 0.3],
          ],
          14,
        ),
        { tint: "#b81f16", to: "#ff5a34", gloss: 0.5 },
        at(0, 0, 0, -PI / 2),
      )
      .add(
        ball(0.27, 0.16, 0.44, 10, 7),
        { tint: "#ffd98a", gloss: 0.4 },
        at(0, -0.31, 0),
      )
      .add(limb(v3(0, 0.36, 0.12), v3(0, 0.8, -0.3), 0.16, 0.02, 6), {
        tint: GOLD,
        gloss: 0.6,
      });
    const spot = v3(0, 0, 0);
    const ahead = v3(0, 0, 0);
    const flight = (to: typeof spot, a: number, time: number) =>
      to.set(
        Math.cos(a) * 11.2,
        2.0 - Math.sin(a) * 7.0 + Math.sin(a * 5 - time * 1.8) * 0.6,
        Math.sin(a) * 9.4 - 0.8 + Math.cos(a * 4 - time * 1.3) * 0.5,
      );
    let lap = 1.4;
    const fly = swarm(stage, link, rings, (node, i, time) => {
      const a = lap - 0.02 - i * 0.047;
      flight(node.position, a, time);
      flight(ahead, a + 0.03, time);
      node.lookAt(ahead);
      const t = i / (rings - 1);
      node.scale.setScalar(
        (0.62 + Math.sin(Math.min(1, t * 2.4 + 0.18) * PI * 0.5) * 0.42) *
          (1 - t * t * 0.86) *
          stage.arrive(1.4 + t * 0.6),
      );
    });
    // Two pairs of legs, five gold claws on each
    const leg = new Clay();
    leg.add(
      cord(
        [
          [0, 0, 0],
          [0.5, -0.24, 0.1],
          [0.62, -0.72, 0.42],
        ],
        (t) => 0.2 - t * 0.08,
        10,
        8,
      ),
      { tint: RED, gloss: 0.5 },
    );
    leg.add(
      ball(0.17, 0.13, 0.2, 9, 7),
      { tint: GOLD, gloss: 0.7 },
      at(0.62, -0.76, 0.48),
    );
    for (let k = 0; k < 5; k++)
      leg.add(
        limb(
          v3(0.62, -0.78, 0.5),
          v3(
            0.62 + Math.sin(k - 2) * 0.34,
            -0.92,
            0.5 + Math.cos(k - 2) * 0.36,
          ),
          0.07,
          0.012,
          6,
        ),
        { tint: GOLD, gloss: 0.8 },
      );
    const paws = swarm(stage, leg, 4, (node, i, time) => {
      const a = lap - 0.02 - (i < 2 ? 9 : 27) * 0.047;
      flight(node.position, a, time);
      flight(ahead, a + 0.03, time);
      node.lookAt(ahead);
      if (i % 2) node.rotateZ(PI * 0.84);
      node.rotateX(Math.sin(time * 3 + i * 1.7) * 0.3);
      node.scale.setScalar(1.1 * stage.arrive(1.8));
    });
    const dragon = thing(stage, (clay) => {
      const red = { tint: RED, gloss: 0.5 };
      const gold = { tint: GOLD, gloss: 0.8 };
      clay.add(ball(0.56, 0.5, 0.62, 16, 12), red, at(0, 0.1, 0));
      clay.add(box(0.72, 0.3, 0.9, 0.14, 2), red, at(0, 0.0, 0.66));
      clay.add(
        box(0.6, 0.16, 0.78, 0.08, 2),
        { tint: "#ffd98a", gloss: 0.4 },
        at(0, -0.32, 0.56, 0.24),
      );
      clay.add(
        ball(0.24, 0.14, 0.4, 10, 7),
        { tint: "#ff7a6a", gloss: 0.6 },
        at(0, -0.22, 0.86, 0.2),
      );
      for (const s of [-1, 1]) {
        clay.add(ball(0.13, 0.12, 0.12, 9, 7), gold, at(0.22 * s, 0.2, 1.06));
        clay.add(
          ball(0.2, 0.2, 0.17, 12, 9),
          { tint: "#ffffff", glow: 0.3 },
          at(0.3 * s, 0.42, 0.4),
        );
        clay.add(
          ball(0.1, 0.11, 0.07, 9, 7),
          { tint: "#14161c", gloss: 1 },
          at(0.33 * s, 0.43, 0.55),
        );
        clay.add(
          limb(
            v3(0.12 * s, 0.66, 0.52),
            v3(0.5 * s, 0.68, 0.34),
            0.09,
            0.04,
            7,
          ),
          gold,
        );
        clay.add(
          cord(
            [
              [0.24 * s, 0.5, 0],
              [0.42 * s, 1.0, -0.3],
              [0.36 * s, 1.4, -0.75],
            ],
            (t) => 0.11 - t * 0.075,
            10,
            7,
          ),
          gold,
        );
        clay.add(
          limb(
            v3(0.4 * s, 1.0, -0.32),
            v3(0.66 * s, 1.24, -0.28),
            0.06,
            0.02,
            6,
          ),
          gold,
        );
        clay.add(
          cord(
            [
              [0.3 * s, 0.1, 1.06],
              [0.9 * s, 0.3, 1.1],
              [1.2 * s, -0.1, 0.6],
              [1.6 * s, 0.1, 0.1],
            ],
            (t) => 0.045 - t * 0.03,
            16,
            5,
          ),
          gold,
        );
        for (const z of [0.4, 0.7, 0.98])
          clay.add(
            limb(v3(0.26 * s, -0.12, z), v3(0.26 * s, -0.3, z), 0.055, 0.01, 6),
            "#ffffff",
          );
      }
      for (let i = 0; i < 13; i++) {
        const a = (i / 12) * PI * 1.5 - PI * 0.25;
        clay.add(
          limb(
            v3(Math.cos(a) * 0.42, Math.sin(a) * 0.4 + 0.1, -0.1),
            v3(Math.cos(a) * 0.96, Math.sin(a) * 0.9 + 0.1, -0.62),
            0.17,
            0.03,
            6,
          ),
          i % 2 ? gold : { tint: "#2f8f8a", gloss: 0.5 },
        );
      }
    });
    const pearl = thing(stage, (clay) => {
      clay.add(ball(0.42, 0.42, 0.42, 18, 14), {
        tint: "#fff0b0",
        gloss: 1,
        glow: 0.45,
      });
      for (let i = 0; i < 5; i++)
        clay.add(
          limb(
            v3(Math.cos(i * 1.257) * 0.4, Math.sin(i * 1.257) * 0.4, 0),
            v3(
              Math.cos(i * 1.257 + 0.5) * 0.86,
              Math.sin(i * 1.257 + 0.5) * 0.86,
              0,
            ),
            0.16,
            0.02,
            6,
          ),
          { tint: "#ff7a3a", gloss: 0.4 },
        );
    });

    // The dancing lion, two cubs under one cloth
    const show = new Group();
    group.add(show);
    thing(
      stage,
      (clay) => {
        dancer(clay, at(0, 1.28, 0.5, 0, 0, 0, 0.62), true);
        const red = { tint: RED, gloss: 0.3 };
        clay.add(limb(v3(0, 1.12, 0.1), v3(0, 0.98, -1.1), 0.5, 0.48, 14), red);
        for (let k = 0; k < 4; k++)
          clay.add(
            new TorusGeometry(0.52, 0.09, 6, 20),
            k % 2 ? { tint: GOLD, gloss: 0.7 } : { tint: "#fffaf0", gloss: 0 },
            at(0, 1.1 - k * 0.04, -0.1 - k * 0.32),
          );
        clay.add(
          cord(
            [
              [0, 1.1, -1.4],
              [0, 1.6, -1.75],
              [0, 2.0, -1.6],
            ],
            (t) => 0.16 - t * 0.03,
            10,
            8,
          ),
          red,
        );
        clay.add(ball(0.22, 0.3, 0.22, 10, 8), "#fffaf0", at(0, 2.14, -1.56));
        for (const z of [0.26, -0.96])
          for (const s of [-1, 1]) {
            clay.add(
              limb(
                v3(0.24 * s, 0.86, z),
                v3(0.2 * s, 0.16, z + 0.05),
                0.2,
                0.15,
                9,
              ),
              { tint: GOLD, gloss: 0.4 },
            );
            clay.add(
              ball(0.17, 0.12, 0.24, 9, 7),
              { tint: "#ffb01f", gloss: 0.4 },
              at(0.2 * s, 0.1, z + 0.14),
            );
            clay.add(
              new TorusGeometry(0.17, 0.06, 5, 12),
              "#fffaf0",
              at(0.21 * s, 0.34, z + 0.04, PI / 2),
            );
          }
        // Family glasses
        for (const s of [-1, 1])
          clay.add(
            new TorusGeometry(0.27, 0.045, 6, 20),
            { tint: "#14161c", gloss: 0.8 },
            at(0.36 * s, 1.54, 1.28),
          );
        clay.add(
          limb(v3(-0.09, 1.58, 1.32), v3(0.09, 1.58, 1.32), 0.035, 0.035, 6),
          "#14161c",
        );
      },
      show,
    );
    show.scale.setScalar(0.001);

    // For its cousin, the hat of the same dance
    const hat = thing(stage, (clay) => dancer(clay, at(0, 0, 0), false), head);
    hat.position.set(0, 1.14, -0.1);
    hat.rotation.x = -0.1;
    hat.scale.set(0.98, 0.76, 0.98);
    const bobs = [-1, 1].map((s) => {
      const node = thing(
        stage,
        (clay) => {
          clay.add(
            cord(
              [
                [0, 0, 0],
                [0.1 * s, 0.34, 0.1],
                [0.24 * s, 0.6, 0.2],
              ],
              0.025,
              8,
              5,
            ),
            GOLD,
          );
          clay.add(
            ball(0.17, 0.17, 0.17, 12, 9),
            { tint: "#ff5a3a", gloss: 0.2 },
            at(0.25 * s, 0.7, 0.22),
          );
        },
        head,
      );
      node.position.set(0.5 * s, 1.92, 0.45);
      return node;
    });

    // Candied hawthorns
    const treat = thing(
      stage,
      (clay) => {
        clay.add(
          limb(v3(0, -0.5, 0), v3(0, 2.5, 0), 0.045, 0.03, 7),
          "#d9b98a",
        );
        for (let i = 0; i < 6; i++) {
          clay.add(
            ball(0.31 - i * 0.012, 0.28, 0.31 - i * 0.012, 16, 12),
            { tint: "#d2201c", to: "#ff4a34", gloss: 1 },
            at(0, 0.6 + i * 0.38, 0),
          );
          clay.add(
            ball(0.06, 0.03, 0.06, 6, 4),
            "#5a2e20",
            at(0.1, 0.86 + i * 0.38, 0.14),
          );
          for (let k = 0; k < 4; k++)
            clay.add(
              ball(0.025, 0.025, 0.025, 5, 4),
              "#fff0c0",
              at(
                Math.cos(k * 1.9 + i) * 0.3,
                0.6 + i * 0.38 + Math.sin(k * 3 + i) * 0.13,
                Math.sin(k * 1.9 + i) * 0.3,
              ),
            );
        }
      },
      arm,
    );
    treat.position.copy(hand).add(v3(0, -0.3, 0.06));
    treat.rotation.z = -0.1;

    const dance = pulse(4);
    const roar = pulse(3);
    let step = 0;
    const from = v3(0, 0, 0);
    const to = v3(0, 0, 0);
    return {
      taps: [
        {
          at: v3(0, GROUND + 1.6, 7),
          r: 2.6,
          say: "表弟在佛山练了八百年，梅花桩上从不掉线 🦁",
          go() {
            dance.kick();
            [0, 0.18, 0.36, 0.45, 0.54, 0.72].forEach((d, i) =>
              stage.drums(i % 2 ? 150 : 90, d, 0.24),
            );
            stage.drums(5200, 0.72, 0.4, true);
          },
        },
        {
          at: v3(0, 8.0, -9.5),
          r: 3.4,
          say: "龙哥，别绕了，我头都晕了 🐉",
          go() {
            roar.kick();
            stage.tune([0, 4, 7, 9, 12, 16], 0.09);
          },
        },
        {
          at: v3(5.9, 1.2, -5.5),
          r: 2.4,
          say: "上联下联都贴好了，横批本来想写“做梦”",
          go: () => stage.tune([12, 9, 7, 4], 0.16),
        },
        {
          at: v3(7.5, -2.5, -1.8),
          r: 1.5,
          say: "国宝级实习生，岗位职责：吃 🐼",
          go: () => stage.tune([4, 7, 9], 0.14),
        },
        {
          at: v3(-4.5, 0.3, 1.0),
          r: 0.8,
          say: "磨墨五分钟，写 bug 一秒钟",
          go: () => stage.tune([-5, 0], 0.2),
        },
        {
          at: v3(6.35, 0.8, 0.8),
          r: 0.95,
          say: "祖传八核处理器，从不蓝屏 🧮",
          go: () =>
            [0, 0.07, 0.14, 0.24, 0.3, 0.42].forEach((d, i) =>
              stage.drums(900 + i * 130, d, 0.05),
            ),
        },
        {
          at: v3(-2.95, 0.6, 1.1),
          r: 0.6,
          say: "先喝口茶，服务器重启要三分钟 🍵",
          go: () => stage.steam(v3(-2.95, 1.0, 1.1), 4),
        },
        {
          at: v3(-6.2, 0.6, -4.4),
          r: 2.2,
          say: "桂林山水甲天下，我家 Wi-Fi 甲桂林 ⛰️",
          go: () => stage.tune([0, 2, 4, 7, 9, 12], 0.14),
        },
      ],
      tick(time, dt) {
        const wild = roar.tick(dt);
        lap += dt * (0.34 + wild * 1.5);
        fly(time);
        paws(time);
        flight(spot, lap + 0.075, time);
        flight(ahead, lap + 0.12, time);
        dragon.position.copy(spot);
        dragon.lookAt(group.localToWorld(ahead));
        dragon.scale.setScalar(1.16 * stage.arrive(1.4));
        flight(pearl.position, lap + 0.32, time);
        pearl.rotation.z = -time * 1.4;
        pearl.scale.setScalar(
          stage.arrive(1.7) * (1 + Math.sin(time * 5) * 0.05),
        );
        swim(time);
        // From pole to pole and back again, a pause on each
        step += dt * (0.62 + dance.tick(dt) * 1.4);
        const count = poles.length - 1;
        const beat = Math.floor(step) % (count * 2);
        const here = beat < count ? beat : count * 2 - beat;
        const next = beat < count ? here + 1 : here - 1;
        const k = clamp((step % 1) * 1.7 - 0.35);
        from.copy(poles[here]);
        to.copy(poles[next]);
        show.position.lerpVectors(from, to, k);
        show.position.y += Math.sin(k * PI) * 1.15;
        const yaw = Math.atan2(to.x - from.x, to.z - from.z);
        // Turns a little towards the reader
        show.rotation.set(
          -Math.cos(k * PI) * Math.sin(k * PI) * 0.7,
          yaw * 0.72,
          Math.sin(time * 6) * 0.03,
        );
        show.scale.setScalar(1.02 * stage.arrive(1.2));
        bobs.forEach(
          (node, i) => (node.rotation.z = Math.sin(time * 5 + i * 2) * 0.24),
        );
        treat.rotation.y = time * 0.4;
      },
    };
  },
};
export default china;
