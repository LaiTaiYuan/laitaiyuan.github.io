import { TorusGeometry } from "three";
import type { Matrix4 } from "three";
import { PAINT } from "../paints";
import {
  at,
  ball,
  beam,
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
  circle,
  cord,
  fir,
  gable,
  GROUND,
  guardian,
  island,
  lane,
  onion,
  PI,
  place,
  prints,
  pulse,
  skyline,
  swarm,
  thing,
  tree,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// Russia, the longest night of the year, inside a snow globe: a palace out of
// a fairy tale under the northern lights, matryoshkas with a lion inside the
// lion inside the lion, a bear who plays the balalaika and knows it is a
// cliché, and a train with a very long way to go.
const RED = "#e0322f";
const GOLD = "#ffc23a";
const BLUE = "#2f6fd8";
const GREEN = "#1f9a6a";
const SNOW = "#f3f8ff";
const WOOD = "#a4623a";
const INK = "#1a1c33";
const TITLE = '"Ruslan Display", Georgia, serif';

const log = (
  clay: Clay,
  on: Matrix4,
  w: number,
  h: number,
  d: number,
  tint = WOOD,
) => {
  const rows = Math.round(h / 0.36);
  for (let i = 0; i < rows; i++) {
    const y = (i + 0.5) * (h / rows);
    for (const z of [-d / 2, d / 2])
      clay.add(
        limb(
          v3(-w / 2 - 0.14, y, z),
          v3(w / 2 + 0.14, y, z),
          h / rows / 2,
          h / rows / 2,
          6,
        ),
        { tint, gloss: 0.15 },
        on.clone(),
      );
    for (const x of [-w / 2, w / 2])
      clay.add(
        limb(
          v3(x, y, -d / 2 - 0.14),
          v3(x, y, d / 2 + 0.14),
          h / rows / 2,
          h / rows / 2,
          6,
        ),
        { tint, gloss: 0.15 },
        on.clone(),
      );
  }
  clay.add(brick(w, h, d), { tint, gloss: 0.1 }, upon(on, 0, h / 2, 0));
};
// A carved window with a light behind it
const pane = (clay: Clay, on: Matrix4, k = 1, trim = "#ffffff") => {
  clay.add(
    brick(0.46 * k, 0.62 * k, 0.06),
    { tint: "#ffc765", glow: 0.85 },
    on.clone(),
  );
  for (const s of [-1, 1])
    clay.add(
      brick(0.12 * k, 0.8 * k, 0.1),
      { tint: trim, gloss: 0.3 },
      upon(on, 0.3 * k * s, 0, 0.02),
    );
  clay.add(
    brick(0.84 * k, 0.12 * k, 0.12),
    { tint: trim, gloss: 0.3 },
    upon(on, 0, -0.38 * k, 0.03),
  );
  clay.add(
    plate(
      polygon([
        [-0.48, 0],
        [0.48, 0],
        [0.3, 0.2],
        [0, 0.4],
        [-0.3, 0.2],
      ]),
      0.1,
      0.01,
    ),
    { tint: trim, gloss: 0.3 },
    upon(on, 0, 0.38 * k, 0.03, 0, 0, 0, k),
  );
  clay.add(brick(0.04 * k, 0.62 * k, 0.08), { tint: trim }, on.clone());
  clay.add(brick(0.46 * k, 0.04 * k, 0.08), { tint: trim }, on.clone());
};

function palace(clay: Clay, on: Matrix4) {
  const tower = (
    x: number,
    z: number,
    r: number,
    h: number,
    wall: string,
    dome: readonly string[],
    twist: number,
    k: number,
    delay: number,
  ) => {
    const spot = upon(on, x, 0, z);
    const e = spot.elements;
    clay.from(e[12], GROUND, e[14], delay);
    clay.add(
      lathe(
        [
          [0, 0],
          [r * 1.06, 0],
          [r * 1.06, 0.3],
          [r, 0.4],
          [r, h],
          [0, h],
        ],
        8,
      ),
      { tint: wall, gloss: 0.2 },
      upon(spot, 0, 0, 0, 0, PI / 8),
    );
    for (let y = 1.4; y < h - 0.5; y += 1.5) {
      clay.add(
        new TorusGeometry(r * 1.0, 0.07, 5, 8),
        { tint: "#ffffff", gloss: 0.3 },
        upon(spot, 0, y - 0.62, 0, PI / 2, 0, PI / 8),
      );
      for (const a of [-PI / 4, 0, PI / 4])
        pane(
          clay,
          upon(spot, Math.sin(a) * r * 0.94, y, Math.cos(a) * r * 0.94, 0, a),
          0.74 * r,
        );
    }
    // Rows of little arches carry the drum of the dome
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 8; i++) {
        const a = ((i + row * 0.5) / 8) * TAU;
        clay.add(
          plate(
            polygon([
              [-0.4, 0],
              [0.4, 0],
              [0.4, 0.3],
              [0, 0.72],
              [-0.4, 0.3],
            ]),
            0.1,
            0.01,
          ),
          { tint: row ? GOLD : "#ffffff", gloss: 0.4 },
          upon(
            spot,
            Math.sin(a) * r * (0.95 - row * 0.2),
            h + row * 0.36,
            Math.cos(a) * r * (0.95 - row * 0.2),
            0,
            a,
            0,
            r * 0.92,
          ),
        );
      }
    clay.add(
      drum(r * 0.6, 0.9, 12),
      { tint: "#ffffff", gloss: 0.2 },
      upon(spot, 0, h + 0.3, 0),
    );
    clay.from(e[12], GROUND + h, e[14], delay + 0.14);
    onion(clay, upon(spot, 0, h + 1.16, 0), k, dome, { twist, strips: 12 });
    clay.add(
      limb(
        v3(0, h + 1.1 + k * 1.86, 0),
        v3(0, h + 1.1 + k * 2.5, 0),
        0.05,
        0.03,
        6,
      ),
      { tint: GOLD, gloss: 1 },
      spot.clone(),
    );
    clay.add(
      ball(0.11, 0.11, 0.11, 8, 6),
      { tint: GOLD, gloss: 1 },
      upon(spot, 0, h + 1.12 + k * 2.5, 0),
    );
  };
  clay.add(
    brick(6.4, 2.6, 2.4),
    { tint: "#e8584a", gloss: 0.1 },
    upon(on, 0, 1.3, 0),
  );
  clay.add(
    brick(6.7, 0.24, 2.7),
    { tint: "#ffffff", gloss: 0.2 },
    upon(on, 0, 2.7, 0),
  );
  for (const x of [-2.4, -1.2, 1.2, 2.4])
    pane(clay, upon(on, x, 1.5, 1.24), 1.05);
  clay.add(
    brick(1.1, 1.9, 0.12),
    { tint: "#ffb347", glow: 0.7 },
    upon(on, 0, 0.95, 1.24),
  );
  for (const s of [-1, 1])
    clay.add(
      lathe(
        [
          [0.2, 0],
          [0.24, 0.3],
          [0.14, 0.5],
          [0.24, 0.9],
          [0.14, 1.3],
          [0.24, 1.7],
          [0.2, 2],
        ],
        10,
      ),
      { tint: "#ffffff", gloss: 0.3 },
      upon(on, 0.76 * s, 0, 1.36),
    );
  clay.add(
    gable(2.2, 1.1, 0.9),
    { tint: GREEN, gloss: 0.2 },
    upon(on, 0, 2.0, 1.4),
  );
  tower(-2.7, -0.2, 0.86, 4.6, "#f4e3c8", [GREEN, "#ffffff"], 0, 1.0, 0.6);
  tower(-1.1, -0.9, 1.0, 6.3, "#e8584a", [BLUE, GOLD], 0.5, 1.24, 0.68);
  tower(0.9, -1.0, 1.06, 7.6, "#f4e3c8", [RED, GOLD, GREEN], -0.42, 1.42, 0.76);
  tower(2.8, -0.2, 0.86, 5.2, "#e8584a", ["#8a4bd8", GOLD], 0.34, 1.04, 0.84);
}

function doll(clay: Clay, on: Matrix4, tint: string, scarf: string) {
  const coat = { tint, gloss: 0.9 };
  clay.add(
    lathe(
      [
        [0, 0],
        [0.62, 0],
        [0.86, 0.36],
        [0.9, 0.86],
        [0.7, 1.4],
        [0.6, 1.62],
        [0.72, 1.96],
        [0.66, 2.36],
        [0.4, 2.66],
        [0, 2.76],
      ],
      24,
    ),
    coat,
    on.clone(),
  );
  clay.add(
    lathe(
      [
        [0.905, 0.76],
        [0.92, 0.84],
        [0.905, 0.92],
      ],
      24,
    ),
    { tint: GOLD, gloss: 0.9 },
    on.clone(),
  );
  clay.add(
    ball(0.74, 0.72, 0.72, 20, 14),
    { tint: scarf, gloss: 0.9 },
    upon(on, 0, 2.06, 0),
  );
  const face = upon(on, 0, 2.06, 0.3);
  clay.add(
    ball(0.52, 0.5, 0.46, 16, 12),
    { tint: "#ffb832", gloss: 0.6 },
    face.clone(),
  );
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    clay.add(
      ball(0.17, 0.17, 0.13, 8, 6),
      { tint: "#b8590f", gloss: 0.6 },
      upon(face, Math.cos(a) * 0.5, Math.sin(a) * 0.48, 0.24),
    );
  }
  for (const s of [-1, 1]) {
    clay.add(
      ball(0.12, 0.13, 0.06, 9, 7),
      { tint: "#ffffff", glow: 0.2 },
      upon(face, 0.18 * s, 0.1, 0.42),
    );
    clay.add(
      ball(0.055, 0.07, 0.04, 7, 5),
      INK,
      upon(face, 0.17 * s, 0.1, 0.475),
    );
    clay.add(
      new TorusGeometry(0.17, 0.03, 5, 16),
      INK,
      upon(face, 0.19 * s, 0.1, 0.46),
    );
    clay.add(
      ball(0.13, 0.1, 0.1, 8, 6),
      { tint: "#ffe9c4", gloss: 0.6 },
      upon(face, 0.1 * s, -0.15, 0.42),
    );
    clay.add(
      ball(0.09, 0.05, 0.03, 7, 5),
      "#ff8a7a",
      upon(face, 0.34 * s, -0.12, 0.38),
    );
  }
  clay.add(
    ball(0.09, 0.065, 0.06, 8, 6),
    "#4a2410",
    upon(face, 0, -0.05, 0.52),
  );
  // Flowers painted on the apron
  for (const [x, y, k] of [
    [0, 0.52, 1],
    [-0.42, 0.44, 0.7],
    [0.42, 0.44, 0.7],
  ])
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const z = Math.sqrt(Math.max(0, 0.86 ** 2 - x * x));
      clay.add(
        ball(0.13 * k, 0.13 * k, 0.04, 7, 5),
        { tint: i % 2 ? GOLD : "#fff3dc", gloss: 0.8 },
        upon(
          on,
          x + Math.cos(a) * 0.17 * k,
          y + Math.sin(a) * 0.17 * k,
          z,
          0,
          x,
        ),
      );
    }
}

const russia: Country = {
  look: {
    fog: "#0b1838",
    key: [0.78, 0.84, 1.05],
    sky: [0.42, 0.52, 0.86],
    ground: [0.34, 0.24, 0.3],
    rim: [0.2, 1.0, 0.8],
    dye: {
      [PAINT.desk]: "#c2703c",
      [PAINT.deskSide]: "#8a4424",
      [PAINT.deskLeg]: "#e0322f",
      [PAINT.deskFoot]: "#ffc23a",
      [PAINT.chair]: "#e0322f",
      [PAINT.shirt]: "#f4f6ff",
      [PAINT.denim]: "#2f3f8a",
      [PAINT.denimDeep]: "#1f2b66",
      [PAINT.cuff]: "#e0322f",
      [PAINT.button]: "#ffc23a",
      [PAINT.band]: "#e0322f",
      [PAINT.cups]: "#2f6fd8",
      [PAINT.lamp]: "#1f9a6a",
      [PAINT.lampLight]: "#5fd0a0",
      [PAINT.lampBase]: "#14694a",
      [PAINT.machine]: "#e9efff",
      [PAINT.keyboard]: "#e0322f",
      "#7cc46a": "#5fd0a0",
      "#0a47d8": "#2f6fd8",
      "#062fa0": "#1f4a9a",
    },
    // It snowed all day: whatever looks up is white, with blue in the hollows
    // and a crystal here and there
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec3 o = normalize(vO);
        float drift = fbm(vP.xz * 2.3 + vP.y * 0.7) * 0.5 + noise(vP.xz * 9.0) * 0.12;
        float lie = smoothstep(0.6, 0.72, o.y + (drift - 0.28) * 0.75);
        // None on what is warm or handled: skin, keys, the desk under the lamp
        lie *= smoothstep(0.5, 0.34, vCoat.x);
        float soft = 0.5 + 0.5 * key;
        vec3 snow = mix(vec3(0.2, 0.36, 0.78), vec3(0.93, 0.97, 1.08), smoothstep(0.1, 0.8, key + drift * 0.25));
        float glint = pow(hash(floor(vP.xz * 26.0) + floor(vP.y * 26.0)), 60.0) * (0.5 + 0.5 * sin(uClock * 3.0 + vP.x * 40.0));
        snow += glint * 1.4;
        vec3 c = mix(color, snow * soft * 1.12, lie);
        // A line of shade where the snow ends
        c *= 1.0 - 0.3 * smoothstep(0.0, 0.5, lie) * smoothstep(1.0, 0.5, lie);
        c += vec3(0.16, 0.62, 0.52) * edge * edge * edge * 0.42 * clamp(o.y + 0.7, 0.0, 1.0);
        return c;
      }`,
  },
  sky: {
    // Northern lights
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = mix(vec3(0.045, 0.09, 0.225), vec3(0.018, 0.034, 0.12), smoothstep(-0.36, 0.3, p.y));
        c += a * 0.2 * cloud(p, vec2(-0.4, 0.1), 0.34) + b * 0.18 * cloud(p, vec2(0.4, -0.2), 0.3);
        for (int i = 0; i < 3; i++) {
          float k = float(i);
          float x = p.x * (1.5 + k * 0.4) + k * 3.1;
          float fold = 0.1 + k * 0.055 + 0.07 * sin(x * 3.1 + t * (1.6 + k)) + 0.035 * sin(x * 7.7 - t * 2.3) + 0.05 * (noise(vec2(x * 2.0, t * 0.8 + k)) - 0.5);
          float up = p.y - fold;
          float ray = 0.55 + 0.45 * noise(vec2(x * 34.0 + 3.0 * sin(up * 9.0 + t), t * 2.0 + k * 9.0));
          float curtain = smoothstep(-0.012, 0.012, up) * exp(-max(up, 0.0) * (8.0 - k)) * ray;
          vec3 tone = mix(vec3(0.12, 0.95, 0.6), vec3(0.62, 0.3, 0.95), smoothstep(0.03, 0.22, up));
          c += tone * curtain * (0.4 - k * 0.08) * (0.6 + 0.4 * sin(x * 1.3 + t * 1.1 + k * 2.0));
        }
        // Frost flowers creep in from the edges of the window
        vec2 q = abs(p) - vec2(0.5, 0.28);
        float rim = max(q.x, q.y * 1.1);
        float frost = fbm(p * 26.0 + 3.0) * 0.6 + 0.4 * abs(sin(fbm(p * 15.0) * 26.0));
        c += vec3(0.5, 0.68, 0.95) * smoothstep(0.35, 0.95, frost) * smoothstep(-0.075, 0.03, rim) * 0.3;
        return c;
      }`,
    stars: ["#ffffff", "#dfe9ff", "#a9cfff", "#8ff0d0", "#ffd98a"],
    specks: {
      amount: 170,
      size: [5, 15],
      palette: ["#ffffff", "#e6f0ff", "#cfe2ff"],
      fall: 40,
      sway: 34,
      spin: 0.08,
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float r = length(q);
          if (seed < 0.62) return vec4(tint, exp(-r * r * 5.0) * 0.8);
          float a = atan(q.y, q.x);
          a = abs(mod(a + 0.5236, 1.0472) - 0.5236);
          vec2 s = r * vec2(cos(a), sin(a));
          float arm = smoothstep(0.09, 0.02, s.y) * step(s.x, 0.86);
          float twig = smoothstep(0.08, 0.01, abs(s.y - (s.x - 0.42) * 0.9)) * step(0.42, s.x) * step(s.x, 0.66);
          return vec4(tint, max(arm, twig) * 0.9);
        }`,
    },
  },
  haze: 0.74,
  span: 18.2,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "lute",
  // Korobeiniki, the pedlars
  song: [
    [16, 1],
    [11, 0.5],
    [12, 0.5],
    [14, 1],
    [12, 0.5],
    [11, 0.5],
    [9, 1],
    [9, 0.5],
    [12, 0.5],
    [16, 1],
    [14, 0.5],
    [12, 0.5],
    [11, 1.5],
    [12, 0.5],
    [14, 1],
    [16, 1],
    [12, 1],
    [9, 1],
    [9, 2],
  ],
  beat: 0.36,
  gate(clay) {
    // Fir branches, baubles, a red bow
    const roll = dice(6);
    for (let i = 0; i < 150; i++) {
      const a = (i / 150) * TAU;
      const [u, w] = [roll() * TAU, 0.3 + roll() * 0.14];
      const spot = v3(Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0);
      clay.add(
        limb(
          spot,
          v3(
            spot.x + Math.cos(a + 0.8) * Math.cos(u) * w + -Math.sin(a) * 0.2,
            spot.y + Math.sin(a + 0.8) * Math.cos(u) * w + Math.cos(a) * 0.2,
            Math.sin(u) * w,
          ),
          0.07,
          0.01,
          5,
        ),
        { tint: i % 3 ? "#1f6a4a" : "#2f8f62", gloss: 0.2 },
      );
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      clay.add(
        ball(0.12, 0.12, 0.12, 12, 9),
        { tint: [RED, GOLD, BLUE][i % 3], gloss: 1 },
        at(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0.22),
      );
    }
    for (const s of [-1, 1]) {
      clay.add(
        ball(0.3, 0.17, 0.12, 12, 8),
        { tint: RED, gloss: 0.6 },
        at(0.28 * s, 1.36, 0.2, 0, 0, 0.3 * s),
      );
      clay.add(
        limb(v3(0.05 * s, 1.3, 0.2), v3(0.3 * s, 0.86, 0.26), 0.08, 0.12, 6),
        { tint: RED, gloss: 0.6 },
      );
    }
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const roll = dice(41);
    const set = new Clay();
    const y = GROUND;
    island(set, {
      top: { tint: SNOW, gloss: 0 },
      rim: { tint: SNOW, gloss: 0 },
      under: { tint: "#27406e", to: "#7fa4d8", gloss: 0.45 },
      seed: 9,
    });
    // Icicles, a frozen pond, the line to Vladivostok
    for (let i = 0; i < 54; i++) {
      const a = (i / 54) * TAU;
      set.add(
        limb(
          v3(Math.cos(a) * 9.1, y - 0.42, Math.sin(a) * 9.1),
          v3(Math.cos(a) * 9.05, y - 0.8 - roll() * 1.0, Math.sin(a) * 9.05),
          0.13,
          0.015,
          6,
        ),
        { tint: "#bfe0ff", gloss: 1, glow: 0.12 },
      );
    }
    set.add(
      lathe(
        [
          [4.3, 0],
          [0, 0],
        ],
        40,
      ),
      { tint: "#8fc4f0", gloss: 0.9 },
      at(0.3, y + 0.03, 1.6, 0, 0, 0, 1, 1, 0.72),
    );
    lane(set, 7.9, 1.6, { tint: "#7d8db5", gloss: 0.45 });
    for (const r of [7.58, 8.22])
      set.add(
        new TorusGeometry(r, 0.045, 5, 90),
        { tint: "#4a5274", gloss: 1 },
        at(0, y + 0.11, 0, PI / 2),
      );
    for (let i = 0; i < 50; i++)
      set.add(
        brick(1.1, 0.06, 0.2),
        { tint: "#6b4a3a", gloss: 0.45 },
        at(
          Math.cos((i / 50) * TAU) * 7.9,
          y + 0.06,
          Math.sin((i / 50) * TAU) * 7.9,
          0,
          -(i / 50) * TAU,
        ),
      );

    // The foot of the globe, turned from walnut, with a plate
    set.add(
      lathe(
        [
          [0, -12.4],
          [8.6, -12.4],
          [8.7, -12.1],
          [8.2, -11.5],
          [7.5, -10.4],
          [7.6, -9.9],
          [7.2, -9.2],
          [0, -9.2],
        ],
        56,
      ),
      { tint: "#5a2e20", to: "#8a4a2c", gloss: 0.6 },
    );
    for (const [r, h] of [
      [8.66, -12.1],
      [7.62, -9.95],
    ])
      set.add(
        new TorusGeometry(r, 0.12, 6, 72),
        { tint: GOLD, gloss: 1 },
        at(0, h, 0, PI / 2),
      );
    const towers = skyline(stage, 0.88, (clay) =>
      palace(clay, place(5.0, -7.2, -0.1, 1.04)),
    );
    // An izba with smoke from its chimney
    set.from(-6.4, y, -5.6, 0.55);
    const izba = place(-6.5, -5.8, 0.32, 1.1);
    log(set, izba, 3.2, 2.5, 2.4);
    for (const x of [-0.85, 0.85])
      pane(set, upon(izba, x, 1.4, 1.4), 1.15, "#ffffff");
    for (const s of [-1, 1])
      for (const x of [-0.85, 0.85])
        set.add(
          brick(0.24, 0.74, 0.08),
          { tint: BLUE, gloss: 0.3 },
          upon(izba, x + 0.56 * s, 1.4, 1.42),
        );
    set.add(
      gable(3.7, 1.8, 2.5),
      { tint: WOOD, gloss: 0.1 },
      upon(izba, 0, 2.5, 0),
    );
    pane(set, upon(izba, 0, 3.2, 1.3), 0.8);
    for (const s of [-1, 1]) {
      set.add(
        brick(2.7, 0.2, 3.3),
        { tint: "#8a4424", gloss: 0.05 },
        upon(izba, 0.98 * s, 3.42, 0, 0, 0, -0.77 * s),
      );
      set.add(
        brick(2.6, 0.24, 0.1),
        { tint: "#ffffff", gloss: 0.3 },
        upon(izba, 0.98 * s, 3.4, 1.62, 0, 0, -0.77 * s),
      );
    }
    set.add(
      ball(0.24, 0.24, 0.08, 12, 8),
      { tint: GOLD, gloss: 0.8 },
      upon(izba, 0, 4.32, 1.68),
    );
    set.add(
      brick(0.5, 1.4, 0.5),
      { tint: "#c9634a", gloss: 0.1 },
      upon(izba, 0.9, 4.0, -0.4),
    );

    // Firs with lights on one of them, birches
    const woods: [number, number, number][] = [
      [-9.2, -6.6, 5.6],
      [-3.6, -8.4, 7.0],
      [-1.6, -9.2, 5.4],
      [9.4, -5.6, 5.4],
      [-9.4, -3.2, 3.6],
    ];
    woods.forEach(([x, z, h], i) => {
      set.from(x, y, z, 0.6 + i * 0.05);
      fir(set, place(x, z, i), h, "#1c5a4a", "#2f7f66", 5);
    });
    const [fx, fz, fh] = woods[1];
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      const a = i * 2.4;
      const r = fh * 0.29 * (1 - t * 0.86);
      set.add(
        ball(0.11, 0.11, 0.11, 7, 5),
        { tint: [RED, GOLD, "#5fd0ff", "#ff8ad0"][i % 4], glow: 0.9 },
        at(
          fx + Math.cos(a) * r,
          y + fh * (0.17 + t * 0.76),
          fz + Math.sin(a) * r,
        ),
      );
    }
    for (const [x, z] of [
      [8.9, -2.6],
      [-8.3, -1.2],
    ]) {
      set.from(x, y, z, 0.75);
      tree(set, place(x, z, x), {
        h: 5,
        trunk: "#f0ede6",
        leaves: ["#dfeaff", "#c3d6f5"],
        seed: 14 + Math.round(x),
        puffs: 6,
        spread: 1.0,
        size: 0.5,
        lean: 0.16,
      });
      for (let i = 0; i < 9; i++)
        set.add(
          brick(0.22, 0.07, 0.06),
          INK,
          at(
            x + (i % 2 ? 0.1 : -0.1),
            y + 0.5 + i * 0.42,
            z + 0.3 - i * 0.016,
            0,
            i * 0.3,
            (i % 3) * 0.2,
          ),
        );
    }
    for (let i = 0; i < 16; i++) {
      const a = roll() * TAU;
      const r = 5.6 + roll() * 1.3;
      set.add(
        ball(
          0.5 + roll() * 0.5,
          0.16 + roll() * 0.16,
          0.4 + roll() * 0.4,
          10,
          6,
        ),
        { tint: SNOW, gloss: 0 },
        at(Math.cos(a) * r, y, Math.sin(a) * r),
      );
    }

    // The lion on the bridge, holding the chain
    const bridge = place(5.0, 2.7, -0.36, 1.02);
    set.from(5.0, y, 2.7, 1.0);
    guardian(set, bridge, {
      fur: "#eef2fb",
      mane: "#c9d3e8",
      muzzle: "#ffffff",
      base: "#8492b8",
      phones: GOLD,
      gloss: 0.45,
    });
    set.add(
      cord(
        [
          [0.1, 1.8, 1.05],
          [0.9, 1.3, 1.3],
          [1.8, 1.4, 1.1],
          [2.6, 2.1, 0.7],
        ],
        0.075,
        24,
        6,
      ).applyMatrix4(bridge),
      { tint: GOLD, gloss: 1 },
    );
    set.add(
      drum(0.16, 2.3, 8),
      { tint: INK, gloss: 0.8 },
      upon(bridge, 2.6, 0, 0.7),
    );
    set.add(
      ball(0.26, 0.32, 0.26, 10, 8),
      { tint: "#fff0b8", glow: 0.95 },
      upon(bridge, 2.6, 2.5, 0.7),
    );

    // On the desk: a samovar with a glass in its holder, pancakes, pickles
    set.from(-6.2, 0, 0.8, 0.7);
    const sam = at(-6.2, 0, 0.8);
    const brass = { tint: "#e8a02a", to: "#ffd66a", gloss: 1 };
    set.add(box(1.0, 0.14, 1.0, 0.05), brass, upon(sam, 0, 0.07, 0));
    set.add(
      lathe(
        [
          [0.24, 0.12],
          [0.2, 0.3],
          [0.5, 0.52],
          [0.66, 0.96],
          [0.62, 1.4],
          [0.4, 1.62],
          [0.44, 1.7],
          [0.3, 1.82],
          [0.16, 1.86],
          [0.22, 2.1],
          [0, 2.12],
        ],
        26,
      ),
      brass,
      sam.clone(),
    );
    set.add(
      ball(0.32, 0.24, 0.32, 16, 10),
      { tint: "#ffffff", gloss: 1 },
      upon(sam, 0, 2.24, 0),
    );
    set.add(
      limb(v3(0.26, 2.24, 0.1), v3(0.56, 2.4, 0.2), 0.05, 0.04, 6),
      { tint: "#ffffff", gloss: 1 },
      sam.clone(),
    );
    for (let i = 0; i < 6; i++)
      set.add(
        ball(0.06, 0.06, 0.03, 7, 5),
        { tint: RED, gloss: 0.9 },
        upon(sam, Math.sin(i * 1.05) * 0.32, 2.24, Math.cos(i * 1.05) * 0.32),
      );
    set.add(
      limb(v3(0, 0.7, 0.6), v3(0, 0.66, 0.98), 0.07, 0.05, 7),
      brass,
      sam.clone(),
    );
    set.add(
      plate(
        polygon([
          [-0.16, 0.05],
          [0.16, 0.05],
          [0.1, 0.24],
          [-0.1, 0.24],
        ]),
        0.05,
        0.01,
      ),
      brass,
      upon(sam, 0, 0.66, 0.86),
    );
    for (const s of [-1, 1])
      set.add(
        cord(
          [
            [0.58 * s, 0.86, 0],
            [0.92 * s, 1.0, 0],
            [0.86 * s, 1.36, 0],
            [0.56 * s, 1.36, 0],
          ],
          0.05,
          12,
          6,
        ).applyMatrix4(sam),
        brass,
      );
    set.from(-4.5, 0, 1.0, 0.66);
    set.add(drum(0.82, 0.06, 26), { tint: BLUE, gloss: 0.9 }, at(-4.5, 0, 1.0));
    for (let i = 0; i < 7; i++)
      set.add(
        drum(0.62 - (i % 3) * 0.03, 0.07, 24),
        { tint: i % 2 ? "#f0b04a" : "#ffd07a", gloss: 0.7 },
        at(
          -4.5 + Math.sin(i * 3) * 0.05,
          0.06 + i * 0.075,
          1.0 + Math.cos(i * 2) * 0.05,
        ),
      );
    set.add(
      box(0.26, 0.12, 0.24, 0.04),
      { tint: "#fff3b0", gloss: 1 },
      at(-4.5, 0.65, 1.0, 0, 0.5),
    );
    for (let i = 0; i < 14; i++)
      set.add(
        ball(0.065, 0.065, 0.065, 7, 5),
        { tint: "#ff4a2a", gloss: 1, glow: 0.2 },
        at(-4.2 + (i % 4) * 0.1, 0.63 + (i % 3) * 0.05, 1.2 + (i % 5) * 0.05),
      );
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0.05],
          [0.3, 0.05],
          [0.33, 0.98],
          [0, 0.98],
        ],
        20,
      ),
      { tint: "#a4481c", to: "#d9762a", gloss: 1 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0, 0],
          [0.35, 0],
          [0.36, 0.1],
          [0.345, 0.12],
          [0.355, 0.52],
          [0.37, 0.56],
          [0.35, 0.56],
        ],
        20,
      ),
      { tint: "#dfe6f5", gloss: 1 },
      at(-2.95, 0, 1.1),
    );
    for (let i = 0; i < 10; i++)
      set.add(
        new TorusGeometry(0.09, 0.02, 4, 10),
        { tint: "#a9b6d6", gloss: 1 },
        at(
          -2.95 + Math.sin(i * 0.628) * 0.36,
          0.32,
          1.1 + Math.cos(i * 0.628) * 0.36,
          0,
          i * 0.628,
        ),
      );
    set.add(
      new TorusGeometry(0.2, 0.045, 6, 16),
      { tint: "#dfe6f5", gloss: 1 },
      at(-2.44, 0.34, 1.1),
    );
    set.add(
      drum(0.2, 0.04, 14),
      { tint: "#ffe14a", gloss: 0.9 },
      at(-2.9, 0.97, 1.1, 0.5),
    );
    set.from(6.7, 0, 1.1, 1.05);
    set.add(
      lathe(
        [
          [0, 0],
          [0.5, 0],
          [0.54, 0.1],
          [0.54, 0.9],
          [0.4, 1.06],
          [0.4, 1.14],
          [0, 1.14],
        ],
        24,
      ),
      { tint: "#7fae4a", gloss: 1 },
      at(6.75, 0, 1.1),
    );
    for (let i = 0; i < 9; i++)
      set.add(
        ball(0.13, 0.34, 0.13, 9, 7),
        { tint: i % 2 ? "#3f7a2a" : "#5a9a34", gloss: 1 },
        at(
          6.75 + Math.sin(i * 0.698) * 0.44,
          0.46 + (i % 3) * 0.1,
          1.1 + Math.cos(i * 0.698) * 0.44,
          0,
          0,
          (i % 3) * 0.3 - 0.3,
        ),
      );
    set.add(
      drum(0.44, 0.14, 22),
      { tint: "#ffffff", gloss: 0.9 },
      at(6.75, 1.12, 1.1),
    );
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [240, 80],
        size: [1.02, 0.34],
        on: at(6.75, 0.5, 1.66),
        draw(c, w, h) {
          c.fillStyle = "#fff8e6";
          c.fillRect(0, 0, w, h);
          write(c, "Огурчики", w / 2, 30, 38, w - 20, "#3f7a2a", TITLE, 400);
          write(
            c,
            "бэкап · 1998",
            w / 2,
            60,
            22,
            w - 20,
            "#8a4424",
            TITLE,
            400,
          );
        },
      },
      {
        px: [420, 110],
        size: [4.2, 1.1],
        on: at(0, -10.9, 8.12, -0.3),
        glow: 0.2,
        draw(c, w, h) {
          c.fillStyle = "#ffc23a";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#8a4424";
          c.lineWidth = 5;
          c.strokeRect(8, 8, w - 16, h - 16);
          write(
            c,
            "Встряхни, если скучно",
            w / 2,
            h / 2 + 3,
            44,
            w - 50,
            "#5a2e20",
            TITLE,
            400,
          );
        },
      },
      {
        px: [430, 90],
        size: [2.6, 0.54],
        on: upon(izba, 0, 2.62, 1.36),
        glow: 0.3,
        draw(c, w, h) {
          c.fillStyle = "#e0322f";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#ffc23a";
          c.lineWidth = 7;
          c.strokeRect(8, 8, w - 16, h - 16);
          write(
            c,
            "Львиная изба",
            w / 2,
            h / 2 + 3,
            52,
            w - 44,
            "#fff3dc",
            TITLE,
            400,
          );
        },
      },
    ]);

    // The dolls open one after another
    const dolls = [
      [1.0, RED, GREEN],
      [0.76, BLUE, RED],
      [0.55, GREEN, "#8a4bd8"],
      [0.38, "#8a4bd8", BLUE],
      [0.25, "#ff8a3a", RED],
    ].map(([k, tint, scarf]) => {
      const node = thing(stage, (clay) =>
        doll(clay, at(), tint as string, scarf as string),
      );
      return { node, k: k as number };
    });

    // A bear with a balalaika
    const bear = thing(stage, (clay) => {
      const fur = { tint: "#7a4a2f", gloss: 0.4 };
      clay.add(
        ball(0.72, 0.78, 0.64, 16, 12),
        { tint: RED, gloss: 0.4 },
        at(0, 0.86, 0),
      );
      clay.add(ball(0.56, 0.52, 0.5, 16, 12), fur, at(0, 1.92, 0.06));
      clay.add(
        ball(0.28, 0.21, 0.24, 12, 9),
        { tint: "#c99a6a", gloss: 0.4 },
        at(0, 1.78, 0.5),
      );
      clay.add(ball(0.1, 0.07, 0.07, 8, 6), INK, at(0, 1.86, 0.72));
      for (const s of [-1, 1]) {
        clay.add(ball(0.18, 0.18, 0.1, 9, 7), fur, at(0.42 * s, 2.34, 0));
        clay.add(ball(0.05, 0.06, 0.04, 7, 5), INK, at(0.19 * s, 2.02, 0.52));
        clay.add(
          limb(v3(0.36 * s, 0.3, 0.2), v3(0.44 * s, 0.2, 0.9), 0.26, 0.24, 9),
          { tint: "#2f3f8a", gloss: 0.4 },
        );
        clay.add(ball(0.24, 0.28, 0.14, 10, 8), fur, at(0.45 * s, 0.3, 1.12));
      }
      const wood = { tint: "#e8a04a", gloss: 0.9 };
      const on = at(0.05, 1.0, 0.76, -0.12, 0, 0.62);
      clay.add(
        plate(
          polygon([
            [-0.52, -0.42],
            [0.52, -0.42],
            [0, 0.52],
          ]),
          0.18,
          0.03,
        ),
        wood,
        on.clone(),
      );
      clay.add(
        limb(v3(0, 0.4, 0.04), v3(0, 1.5, 0.04), 0.06, 0.05, 6),
        "#5a2e20",
        on.clone(),
      );
      clay.add(brick(0.2, 0.3, 0.1), "#5a2e20", upon(on, 0, 1.6, 0.02));
      clay.add(
        drum(0.1, 0.02, 12).applyMatrix4(at(0, 0, 0, PI / 2)),
        INK,
        upon(on, 0, -0.04, 0.11),
      );
      clay.add(limb(v3(-0.6, 1.3, 0.1), v3(-0.66, 1.62, 0.72), 0.2, 0.17, 8), {
        tint: RED,
        gloss: 0.4,
      });
      clay.add(ball(0.18, 0.17, 0.17, 9, 7), fur, at(-0.68, 1.68, 0.8));
      // The cap with a flower
      clay.add(
        lathe(
          [
            [0.4, 0],
            [0.42, 0.14],
            [0.38, 0.28],
            [0, 0.32],
          ],
          16,
        ),
        { tint: INK, gloss: 0.4 },
        at(0, 2.28, 0.06, -0.1),
      );
      clay.add(ball(0.08, 0.08, 0.05, 7, 5), RED, at(0.28, 2.42, 0.38));
    });
    bear.position.set(-7.1, y + 0.1, -2.0);
    const strum = thing(
      stage,
      (clay) => {
        clay.add(limb(v3(0, 0, 0), v3(0.02, -0.3, 0.62), 0.2, 0.17, 8), {
          tint: RED,
          gloss: 0.4,
        });
        clay.add(
          ball(0.18, 0.17, 0.17, 9, 7),
          { tint: "#7a4a2f", gloss: 0.4 },
          at(0.0, -0.36, 0.72),
        );
      },
      bear,
    );
    strum.position.set(0.6, 1.3, 0.12);

    // Trans-Siberian: a steam engine, two carriages, 9 289 kilometres
    const train = [0, 1, 2, 3].map((i) =>
      thing(stage, (clay) => {
        const paint = { tint: i ? [RED, GREEN, BLUE][i - 1] : INK, gloss: 0.8 };
        for (const z of i ? [-0.5, 0.5] : [-0.6, 0, 0.6])
          for (const s of [-1, 1])
            clay.add(
              drum(0.21, 0.09, 14).applyMatrix4(at(0, 0, 0, 0, 0, PI / 2)),
              { tint: i ? INK : RED, gloss: 0.8 },
              at(0.38 * s + (s > 0 ? 0.05 : 0.05), 0.24, z),
            );
        if (i) {
          clay.add(box(0.86, 0.86, 1.8, 0.1, 2), paint, at(0, 0.82, 0));
          clay.add(
            box(0.98, 0.14, 1.9, 0.06),
            { tint: "#dfe6f5", gloss: 0 },
            at(0, 1.3, 0),
          );
          for (const s of [-1, 1])
            for (let k = 0; k < 4; k++)
              clay.add(
                brick(0.03, 0.3, 0.26),
                { tint: "#ffd98a", glow: 0.95 },
                at(0.435 * s, 0.92, (k - 1.5) * 0.42),
              );
          clay.add(
            brick(0.88, 0.06, 1.82),
            { tint: GOLD, gloss: 0.9 },
            at(0, 0.62, 0),
          );
          return;
        }
        clay.add(
          drum(0.4, 1.3, 18).applyMatrix4(at(0, 0, 0, PI / 2)),
          paint,
          at(0, 0.78, -0.3),
        );
        clay.add(
          drum(0.3, 0.05, 16).applyMatrix4(at(0, 0, 0, PI / 2)),
          { tint: GOLD, gloss: 1 },
          at(0, 0.78, 1.0),
        );
        clay.add(box(0.9, 1.0, 0.6, 0.06), paint, at(0, 0.94, -0.62));
        clay.add(box(1.0, 0.12, 0.76, 0.04), RED, at(0, 1.48, -0.62));
        clay.add(
          lathe(
            [
              [0.12, 0],
              [0.12, 0.3],
              [0.24, 0.6],
              [0, 0.6],
            ],
            12,
          ),
          paint,
          at(0, 1.1, 0.7),
        );
        clay.add(
          ball(0.16, 0.18, 0.16, 9, 7),
          { tint: GOLD, gloss: 1 },
          at(0, 1.2, 0.2),
        );
        clay.add(
          ball(0.14, 0.14, 0.1, 9, 7),
          { tint: "#fff3c0", glow: 1 },
          at(0, 1.26, 0.96),
        );
        clay.add(
          plate(
            polygon([
              [-0.42, 0],
              [0.42, 0],
              [0, 0.34],
            ]),
            0.3,
            0.02,
          ),
          RED,
          at(0, 0.06, 1.0, -0.5),
        );
      }),
    );
    // Smoke from the engine and the chimney
    const puff = new Clay().add(ball(0.3, 0.28, 0.3, 10, 8), {
      tint: "#eef4ff",
      gloss: 0,
      glow: 0.3,
    });
    const engine = v3(0, 0, 0);
    const smoke = swarm(stage, puff, 16, (node, i, time) => {
      if (i < 8) {
        const k = (time * 0.7 + i / 8) % 1;
        const back = turn + k * 0.34;
        node.position.set(
          Math.cos(back) * 7.9,
          engine.y + 1.8 + k * 1.7,
          Math.sin(back) * 7.9,
        );
        node.scale.setScalar(
          (0.35 + k * 1.1) * (1 - k * k) * stage.arrive(1.4) + 0.001,
        );
      } else {
        const k = (time * 0.24 + i / 8) % 1;
        node.position.set(
          -5.6 + Math.sin(k * 4 + time * 0.2) * 0.3 + k * 0.6,
          y + 5.6 + k * 2.6,
          -6.4,
        );
        node.scale.setScalar(
          (0.5 + k * 1.3) * (1 - k * k) * stage.arrive(1.4) + 0.001,
        );
      }
    });

    // Fur hat with the flaps up, a scarf that somebody knitted
    thing(
      stage,
      (clay) => {
        const fur = { tint: "#6b4a3a", gloss: 0.3 };
        const top = { tint: "#8a2f2f", gloss: 0.35 };
        clay.add(ball(1.46, 0.95, 1.4, 24, 14), top, at(0, 1.18, -0.1));
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * TAU;
          clay.add(
            ball(0.3, 0.36, 0.26, 8, 6),
            i % 2 ? fur : { tint: "#7a5644", gloss: 0.3 },
            at(
              Math.sin(a) * 1.44,
              1.12 + (i % 2) * 0.09,
              Math.cos(a) * 1.36 - 0.08,
            ),
          );
        }
        for (const s of [-1, 1])
          for (let k = 0; k < 9; k++)
            clay.add(
              ball(0.3, 0.3, 0.26, 8, 6),
              k % 2 ? fur : { tint: "#7a5644", gloss: 0.3 },
              at(
                (1.5 + (k % 3) * 0.07) * s,
                1.42 + Math.floor(k / 3) * 0.27,
                -0.45 + (k % 3) * 0.36,
              ),
            );
        for (let k = 0; k < 14; k++)
          clay.add(
            ball(0.27, 0.27, 0.2, 8, 6),
            k % 2 ? fur : { tint: "#7a5644", gloss: 0.3 },
            at(
              -0.72 + (k % 5) * 0.36,
              1.32 + Math.floor(k / 5) * 0.24,
              1.22 - Math.floor(k / 5) * 0.1,
            ),
          );
        clay.add(
          ball(0.17, 0.17, 0.08, 12, 9),
          { tint: GOLD, gloss: 1, glow: 0.2 },
          at(0, 1.62, 1.44),
        );
      },
      head,
    );
    thing(
      stage,
      (clay) => {
        const count = 30;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU;
          clay.add(
            ball(0.24, 0.34, 0.24, 8, 6),
            { tint: Math.floor(i / 3) % 2 ? RED : "#ffffff", gloss: 0.4 },
            at(Math.cos(a) * 1.3, Math.sin(a * 2) * 0.05, Math.sin(a) * 1.05),
          );
        }
        for (let i = 0; i < 9; i++)
          clay.add(
            box(0.5, 0.22, 0.2, 0.08),
            { tint: Math.floor(i / 2) % 2 ? RED : "#ffffff", gloss: 0.4 },
            at(0.62 + i * 0.03, -0.2 - i * 0.19, 1.14, 0, 0.2, 0.1),
          );
      },
      stage.neck,
    ).position.set(0, -0.32, -0.1);

    // Ice cream at minus thirty, on principle
    const cone = thing(
      stage,
      (clay) => {
        clay.add(
          lathe(
            [
              [0.1, -0.7],
              [0.42, 0.62],
              [0.46, 0.66],
              [0, 0.6],
            ],
            18,
          ),
          { tint: "#e0a04a", to: "#f5c67a", gloss: 0.45 },
        );
        for (let i = 0; i < 10; i++)
          clay.add(
            limb(
              v3(Math.cos(i * 0.628) * 0.11, -0.66, Math.sin(i * 0.628) * 0.11),
              v3(
                Math.cos(i * 0.628 + 0.9) * 0.43,
                0.6,
                Math.sin(i * 0.628 + 0.9) * 0.43,
              ),
              0.022,
              0.022,
              4,
            ),
            "#b5762c",
          );
        const cream = { tint: "#fff6e6", gloss: 0.6 };
        for (let i = 0; i < 26; i++) {
          const t = i / 25;
          const a = t * TAU * 2.6;
          const r = 0.36 * (1 - t) + 0.02;
          clay.add(
            ball(0.27 - t * 0.13, 0.19, 0.27 - t * 0.13, 9, 7),
            cream,
            at(Math.cos(a) * r, 0.74 + t * 1.0, Math.sin(a) * r),
          );
        }
        clay.add(
          ball(0.14, 0.14, 0.14, 9, 7),
          { tint: RED, gloss: 1 },
          at(0.02, 1.88, 0),
        );
      },
      arm,
    );
    cone.position.copy(hand).add(v3(0.02, 0.1, 0.05));

    // The glass of the globe, and the snow that is shaken up inside
    const glass = mesh(
      ball(10.6, 10.6, 10.6, 48, 32),
      stage.keep(
        beam(
          "#bfe2ff",
          "float rim = 1.0 - vFacing; float bow = smoothstep(0.034, 0.018, abs(vUv.y - 0.735)) * smoothstep(0.075, 0.1, vUv.x) * smoothstep(0.185, 0.16, vUv.x); float dot_ = smoothstep(0.034, 0.018, abs(vUv.y - 0.735)) * smoothstep(0.2, 0.21, vUv.x) * smoothstep(0.228, 0.218, vUv.x); return pow(rim, 5.0) * 0.55 + (bow + dot_) * 0.3;",
        ),
      ),
    );
    glass.position.z = -0.6;
    glass.renderOrder = 6;
    const flake = new Clay().add(ball(0.075, 0.075, 0.075, 5, 4), {
      tint: "#ffffff",
      glow: 0.9,
    });
    let storm = 0;
    const shake = pulse(6);
    const flakes = Array.from(
      { length: 130 },
      () => [roll() * TAU, 9.4 * Math.sqrt(roll()), roll()] as const,
    );
    const flurry = swarm(stage, flake, flakes.length, (node, i, time) => {
      const [from, r, high0] = flakes[i];
      const a = from + time * (0.1 + storm * 1.3) * (i % 2 ? 1 : 0.7);
      const k = (high0 + time * (0.06 + (i % 5) * 0.008) - storm * 0.4 + 9) % 1;
      const high = 9.4 * (1 - k) * Math.sqrt(1 - (r / 10.6) ** 2);
      node.position.set(
        Math.cos(a) * r,
        y + 0.2 + high * 1.35,
        Math.sin(a) * r - 0.6,
      );
      node.scale.setScalar(
        (0.6 + (i % 3) * 0.3) * stage.arrive(1.6) * (1 + storm * 0.5),
      );
    });

    const open = pulse(7);
    const solo = pulse(5);
    const whistle = pulse(4);
    let turn = 0.8;
    let out = 0;
    return {
      taps: [
        {
          at: v3(-3.8, -2.6, 4.0),
          r: 2.2,
          say: "Рекурсия по-русски: лев внутри льва внутри льва 🪆",
          go() {
            open.kick();
            stage.tune([0, 4, 7, 12, 16], 0.16);
          },
        },
        {
          at: v3(-7.1, -1.8, -1.8),
          r: 1.5,
          say: "Да, медведь с балалайкой. Да, стереотип. Но как играет! 🐻",
          go() {
            solo.kick();
            stage.tune(
              [16, 11, 12, 14, 12, 11, 9, 9, 12, 16, 14, 12, 11],
              0.18,
            );
          },
        },
        {
          at: v3(0, y + 0.9, 7.9),
          r: 2.3,
          say: "Москва – Владивосток: 9288 км. Как раз успеет собраться проект 🚂",
          go() {
            whistle.kick();
            stage.tune([19, null, 19, 19], 0.2);
          },
        },
        {
          at: v3(5.0, 2.4, -7.0),
          r: 3.2,
          say: "Терем-теремок! Кто в тереме живёт? Лев, и у него оптоволокно.",
          go: () => stage.tune([0, 7, 12, 7, 14, 12], 0.15),
        },
        {
          at: v3(5.0, -2.4, 2.7),
          r: 1.5,
          say: "Дядя из Петербурга. Двести лет держит мост и ни разу не упал.",
          go: () => stage.tune([-5, 0, 3, 7], 0.18),
        },
        {
          at: v3(-6.2, 1.2, 0.8),
          r: 0.95,
          say: "Сначала чай. Потом ещё чай. Потом код ☕",
          go: () => stage.steam(v3(-6.2, 2.3, 0.8), 6),
        },
        {
          at: v3(6.75, 0.6, 1.1),
          r: 0.75,
          say: "Бабушкин бэкап: хранится в холоде, восстанавливается с хрустом 🥒",
          go: () =>
            [0, 0.08, 0.2].forEach((d) => stage.drums(3200, d, 0.06, true)),
        },
        {
          at: v3(3.0, 5.0, -1.5),
          r: 1.1,
          say: "Мороженое зимой не тает. Это не баг, это фича 🍦",
          go() {
            shake.kick();
            stage.tune([24, 21, 19, 16, 12], 0.1);
          },
        },
        {
          at: v3(-6.5, 0.8, -5.6),
          r: 2.3,
          say: "Тепло, светло, и Wi-Fi ловит даже в печке",
          go: () => stage.tune([4, 5, 7], 0.18),
        },
      ],
      tick(time, dt) {
        towers();
        // The globe stays on its foot
        const size = stage.narrow ? 0.9 : 1;
        glass.scale.setScalar(size);
        glass.position.y = 1.0 - 10.6 * (1 - size);
        storm = Math.min(1, shake.tick(dt) * 1.6);
        flurry(time);
        turn -= dt * (0.22 + whistle.tick(dt) * 0.6);
        engine.y = y + 0.1;
        train.forEach((car, i) => {
          circle(
            car,
            7.9,
            turn + i * 0.262,
            y + 0.1 + Math.abs(Math.sin(time * 9 + i)) * 0.015,
          );
          car.rotation.y += PI;
          car.scale.setScalar(stage.arrive(1.0 + i * 0.07));
        });
        smoke(time);
        // One by one they step out to the side, and hop back in
        out += (Math.min(1, open.tick(dt) * 1.5) - out) * Math.min(1, dt * 2.4);
        let x = -5.4;
        dolls.forEach(({ node, k }, i) => {
          const step = 0.55 + 0.45 * out;
          node.position.set(
            x,
            y + 0.04 + Math.abs(Math.sin(time * 6 + i * 0.8)) * out * 0.4,
            3.0 + i * 0.42 * step,
          );
          node.rotation.set(
            0,
            0.3 + Math.sin(time * 0.8 + i) * 0.14,
            Math.sin(time * 3 + i) * 0.03 * (1 + out * 2),
          );
          node.scale.setScalar(k * 1.2 * stage.arrive(1.0 + i * 0.1));
          x += (k * 0.9 + 0.36) * 1.2 * step;
        });
        const play = solo.tick(dt);
        bear.scale.setScalar(1.12 * stage.arrive(1.1));
        bear.rotation.set(
          0,
          0.6 + Math.sin(time * 1.5) * 0.06,
          Math.sin(time * (play ? 6 : 1.5)) * (0.03 + play * 0.05),
        );
        strum.rotation.x =
          Math.sin(time * (play ? 22 : 4)) * (play ? 0.24 : 0.06);
        (glass.material as ReturnType<typeof beam>).uniforms.uPower.value =
          Math.min(1, stage.arrive(1.5));
        cone.rotation.z = Math.sin(time * 1.2) * 0.05;
      },
    };
  },
};
export default russia;
