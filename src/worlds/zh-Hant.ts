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
  toy,
  v3,
} from "../worldKit";
import {
  along,
  awning,
  brick,
  bunting,
  circle,
  cord,
  GROUND,
  guardian,
  island,
  lane,
  lantern,
  loop,
  PI,
  place,
  prints,
  pulse,
  roof,
  segment,
  swarm,
  thing,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// Taiwan, a night-market evening: the temple's swallow-tail ridge, Taipei 101
// in the colour of the day, sky lanterns, a wind lion from Kinmen, and the
// yellow lorry everybody runs after when it plays Für Elise.
const INK = "#121a38";
const RED = "#e0342b";
const TILE = "#f08a2a";
const GOLD = "#ffc744";
const JADE = "#2aa59a";

function temple(clay: Clay, x: number, z: number) {
  clay.from(x, GROUND, z, 0.45);
  const hall = place(x, z, 0.1);
  clay.add(brick(6.4, 0.5, 3.6), "#9aa3b8", upon(hall, 0, 0.25, 0));
  clay.add(brick(5.4, 3.4, 2.4), "#b5382c", upon(hall, 0, 2.2, -0.3));
  for (const s of [-1, -0.36, 0.36, 1]) {
    clay.add(
      drum(0.2, 3.5, 12),
      { tint: RED, gloss: 0.8 },
      upon(hall, 2.5 * s, 0.5, 1.15),
    );
    clay.add(
      cord(
        loop(9, (_, i) => [
          Math.cos(i * 1.5) * 0.24,
          0.8 + i * 0.36,
          Math.sin(i * 1.5) * 0.24,
        ]),
        0.07,
        40,
        5,
      ).applyMatrix4(upon(hall, 2.5 * s, 0, 1.15)),
      { tint: GOLD, gloss: 0.7 },
    );
  }
  clay.add(
    brick(1.5, 2.4, 0.1),
    { tint: "#ffb347", glow: 0.75 },
    upon(hall, 0, 1.7, 0.95),
  );
  for (const s of [-1, 1])
    clay.add(
      brick(1.1, 1.3, 0.1),
      { tint: "#ffd27a", glow: 0.6 },
      upon(hall, 1.75 * s, 2.3, 0.95),
    );
  clay.add(
    brick(5.8, 0.34, 0.2),
    { tint: JADE, gloss: 0.6 },
    upon(hall, 0, 3.75, 1.3),
  );
  for (let i = 0; i < 9; i++)
    clay.add(
      brick(0.3, 0.2, 0.06),
      { tint: i % 2 ? GOLD : RED, gloss: 0.6 },
      upon(hall, (i - 4) * 0.62, 3.75, 1.43),
    );
  // Two roofs, the upper one narrower; ridges that end in swallows' tails
  const tier = (y: number, w: number, d: number, h: number) => {
    clay.add(
      roof(w, d, h, {
        ridge: 0.92,
        lift: 0.5,
        curve: 1.35,
        tiles: 0.13,
        nx: 44,
      }),
      { tint: "#b84a14", to: TILE, gloss: 0.15 },
      upon(hall, 0, y, 0),
    );
    const ridge = (k: number) =>
      cord(
        [
          [-w * 0.6, h + 1.05, 0],
          [-w * 0.46, h + 0.42, 0],
          [-w * 0.24, h + 0.12, 0],
          [0, h + 0.05, 0],
          [w * 0.24, h + 0.12, 0],
          [w * 0.46, h + 0.42, 0],
          [w * 0.6, h + 1.05, 0],
        ],
        (t) => k * Math.min(1, Math.sin(t * PI) * 3 + 0.12),
        32,
        6,
      ).applyMatrix4(upon(hall, 0, y, 0));
    clay.add(ridge(0.17), { tint: RED, gloss: 0.5 });
    for (let i = 0; i < 11; i++) {
      const u = i / 10 - 0.5;
      clay.add(
        ball(0.13, 0.13, 0.1, 8, 6),
        { tint: [GOLD, JADE, "#ff7ab0", "#6cc6ff"][i % 4], gloss: 0.8 },
        upon(hall, u * w * 0.8, y + h + 0.16 + (u * 2) ** 2 * 0.36, 0.1),
      );
    }
  };
  tier(4.0, 7.2, 4.0, 1.3);
  clay.from(x, GROUND + 5, z, 0.7);
  clay.add(brick(3.6, 1.0, 1.4), "#b5382c", upon(hall, 0, 5.5, -0.1));
  tier(5.9, 4.8, 2.6, 1.1);
  // A pearl between two dragons
  clay.add(
    ball(0.26, 0.26, 0.26, 12, 9),
    { tint: GOLD, glow: 0.8 },
    upon(hall, 0, 7.75, 0),
  );
  for (const s of [-1, 1])
    clay.add(
      cord(
        [
          [2.1 * s, 7.5, 0],
          [1.7 * s, 7.95, 0.1],
          [1.3 * s, 7.4, 0],
          [0.9 * s, 7.9, 0.1],
          [0.5 * s, 7.75, 0],
        ],
        (t) => 0.05 + t * 0.09,
        24,
        7,
      ).applyMatrix4(hall),
      { tint: JADE, to: "#7be0c0", gloss: 0.8 },
    );
}

function skyscraper(clay: Clay, x: number, z: number) {
  const glass = { tint: "#1f8d96", to: "#5fd6cd", gloss: 0.9 };
  const four = (r0: number, r1: number, h: number) =>
    lathe(
      [
        [0, 0],
        [r0 * 1.414, 0],
        [r1 * 1.414, h],
        [0, h],
      ],
      4,
    );
  clay.from(x, GROUND, z, 0.55);
  const face = (y: number) => at(x, GROUND + y, z, 0, PI / 4);
  clay.add(four(1.45, 1.05, 3.4), glass, face(0));
  for (let i = 0; i < 5; i++)
    clay.add(
      brick(2.4 - i * 0.12, 0.07, 2.4 - i * 0.12),
      { tint: "#bff5ee", glow: 0.6 },
      at(x, GROUND + 0.7 + i * 0.6, z),
    );
  for (let i = 0; i < 8; i++) {
    const y = 3.4 + i * 0.86;
    clay.from(x, GROUND + y, z, 0.62 + i * 0.06);
    clay.add(four(0.82, 1.06, 0.8), glass, face(y));
    clay.add(
      brick(2.2, 0.09, 2.2),
      { tint: "#d5fff8", glow: 0.55 },
      at(x, GROUND + y + 0.82, z),
    );
    for (const s of [-1, 1]) {
      clay.add(
        brick(0.24, 0.24, 0.1),
        { tint: GOLD, glow: 0.6 },
        at(x + 0.95 * s, GROUND + y + 0.6, z + 1.02),
      );
      for (const k of [0, 1])
        clay.add(
          brick(0.5, 0.05, 0.05),
          { tint: "#ffeeb0", glow: 0.8 },
          at(x + 0.4 * s, GROUND + y + 0.22 + k * 0.24, z + 0.93 + k * 0.05),
        );
    }
  }
  clay.from(x, GROUND + 10.3, z, 1.15);
  clay.add(four(0.72, 0.6, 0.7), glass, face(10.3));
  clay.add(four(0.4, 0.34, 0.6), glass, face(11));
}

function skyLantern(clay: Clay, on: Matrix4) {
  clay.add(
    lathe(
      [
        [0.42, 0],
        [0.62, 0.7],
        [0.66, 1.2],
        [0.5, 1.56],
        [0, 1.68],
      ],
      12,
    ),
    { tint: "#ffcf5a", to: "#ff6a2a", glow: 0.86, gloss: 0 },
    on.clone(),
  );
  clay.add(
    new TorusGeometry(0.42, 0.04, 5, 12),
    { tint: "#fff3c0", glow: 1 },
    upon(on, 0, 0.02, 0, PI / 2),
  );
}

// One scooter, with whoever rides it
function scooter(clay: Clay, tint: string, rider: boolean) {
  const paint = { tint, gloss: 0.9 };
  for (const z of [-0.52, 0.56]) {
    clay.add(
      new TorusGeometry(0.21, 0.09, 8, 16),
      INK,
      at(0, 0.3, z, 0, PI / 2),
    );
    clay.add(
      drum(0.12, 0.1, 10).applyMatrix4(at(0.05, 0.3, z, 0, 0, PI / 2)),
      "#d9e2f2",
    );
  }
  clay.add(box(0.34, 0.12, 0.62, 0.05), paint, at(0, 0.34, 0.06));
  clay.add(box(0.36, 0.34, 0.7, 0.14, 2), paint, at(0, 0.56, -0.42));
  clay.add(box(0.32, 0.1, 0.66, 0.05), INK, at(0, 0.77, -0.38));
  clay.add(limb(v3(0, 0.36, 0.44), v3(0, 0.98, 0.32), 0.17, 0.12, 10), paint);
  clay.add(
    limb(v3(-0.32, 1.02, 0.26), v3(0.32, 1.02, 0.26), 0.04, 0.04, 6),
    INK,
  );
  clay.add(
    ball(0.09, 0.09, 0.05, 8, 6),
    { tint: "#fff6cf", glow: 1 },
    at(0, 0.88, 0.45),
  );
  if (!rider) return;
  guardian(clay, at(0, 0.72, -0.36, 0, 0, 0, 0.42), { phones: null });
  clay.add(
    lathe(
      [
        [0.31, 0],
        [0.28, 0.16],
        [0, 0.29],
      ],
      14,
    ),
    { tint: "#e8f0ff", gloss: 0.9 },
    at(0, 1.78, -0.2),
  );
}

const taiwan: Country = {
  look: {
    fog: "#08163d",
    sky: [0.52, 0.58, 0.82],
    ground: [0.34, 0.2, 0.26], // the stalls below light everything warmly
    rim: [0.2, 0.55, 1.3],
    dye: {
      [PAINT.shirt]: "#fff3dc",
      "#7cc46a": "#7cc46b",
    },
  },
  sky: {
    // The brand's night, a far-off moon, and hills with houses along the foot
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = mix(vec3(0.016, 0.03, 0.105), vec3(0.03, 0.08, 0.225), smoothstep(-0.5, 0.45, p.y));
        c += a * 0.42 * cloud(p, vec2(-0.34 + 0.08 * sin(t * 1.7), 0.2 + 0.07 * cos(t * 1.3)), 0.36);
        c += b * 0.34 * cloud(p, vec2(0.36 + 0.07 * cos(t * 1.1), -0.2 + 0.09 * sin(t * 1.9)), 0.34);
        c += vec3(0.5, 0.17, 0.05) * 0.34 * smoothstep(0.0, -0.4, p.y);
        // Window grilles, the kind every old flat here has: lozenges and flowers
        vec2 q = g / 92.0;
        vec2 r = fract(q) - 0.5;
        float bars = smoothstep(0.02, 0.008, abs(abs(r.x) + abs(r.y) - 0.5));
        float petal = smoothstep(0.02, 0.008, abs(length(abs(r) - 0.13) - 0.13));
        c += (bars + petal * step(length(r), 0.34)) * vec3(0.02, 0.03, 0.062) * smoothstep(-0.1, 0.5, length(p));
        return c + 0.05 * dots(g, 30.0, 1.0);
      }`,
    stars: ["#ffffff", "#cfe2ff", "#7db8ff", "#2e8bff", "#ffb020"],
    specks: {
      amount: 46,
      size: [10, 30],
      palette: ["#ffb347", "#ff8a3a", "#ffcf6b"],
      fall: -22,
      sway: 26,
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float s = sin(t * 0.8 + seed * 40.0) * 0.12;
          q = mat2(cos(seed * -40.0), -sin(seed * -40.0), sin(seed * -40.0), cos(seed * -40.0)) * q;
          q.x += q.y * s;
          float w = mix(0.3, 0.46, smoothstep(-0.6, 0.3, q.y));
          vec2 d = abs(vec2(q.x, q.y)) - vec2(w - 0.12, 0.48);
          float e = length(max(d, 0.0)) - 0.12;
          float heart = exp(-dot(q - vec2(0.0, -0.4), q - vec2(0.0, -0.4)) * 5.0);
          float body = smoothstep(0.05, -0.05, e);
          float halo = exp(-length(q) * 3.4) * 0.35;
          return vec4(mix(tint, vec3(1.0, 0.95, 0.72), heart), body * (0.72 + heart * 0.28) + halo * (1.0 - body));
        }`,
    },
  },
  haze: 0.72,
  span: 17.4,
  without: ["floor", "bulb", "rays", "mug", "succulent", "pothos"],
  voice: "bell",
  // Für Elise: the bin lorry is coming
  song: [
    [16, 1],
    [15, 1],
    [16, 1],
    [15, 1],
    [16, 1],
    [11, 1],
    [14, 1],
    [12, 1],
    [9, 3],
    [0, 1],
    [4, 1],
    [9, 1],
    [11, 3],
    [4, 1],
    [8, 1],
    [11, 1],
    [12, 4],
  ],
  beat: 0.17,
  gate(clay) {
    for (const s of [-1, 1]) {
      clay.add(
        drum(0.1, 2.6, 14),
        { tint: RED, gloss: 0.8 },
        at(1.02 * s, -1.6, 0),
      );
      clay.add(
        cord(
          loop(13, (_, i) => [
            1.02 * s + Math.cos(i * 1.5) * 0.12,
            -1.1 + i * 0.15,
            Math.sin(i * 1.5) * 0.12,
          ]),
          0.035,
          50,
          5,
        ),
        { tint: GOLD, gloss: 0.7 },
      );
      lantern(clay, at(0.78 * s, 0.78, 0.1), { r: 0.17, tall: 1.05 });
    }
    clay.add(brick(2.5, 0.2, 0.16), { tint: JADE, gloss: 0.6 }, at(0, 0.88, 0));
    clay.add(
      brick(0.9, 0.34, 0.1),
      { tint: GOLD, glow: 0.4 },
      at(0, 1.08, 0.12),
    );
    clay.add(
      roof(3.0, 1.0, 0.42, { ridge: 0.94, lift: 0.16, tiles: 0.02, nx: 40 }),
      { tint: "#c9571c", to: TILE, gloss: 0.6 },
      at(0, 1.2, 0),
    );
    clay.add(
      cord(
        [
          [-1.7, 2.02, 0],
          [-1.3, 1.74, 0],
          [-0.6, 1.63, 0],
          [0, 1.61, 0],
          [0.6, 1.63, 0],
          [1.3, 1.74, 0],
          [1.7, 2.02, 0],
        ],
        (t) => 0.06 * Math.min(1, Math.sin(t * PI) * 3 + 0.12),
        32,
        6,
      ),
      { tint: RED, gloss: 0.5 },
    );
  },

  build(stage) {
    const { arm, body, group, hand, head, mesh } = stage;
    const roll = dice(31);
    const set = new Clay();
    island(set, {
      top: { tint: "#4a5784", gloss: 0.5 },
      rim: { tint: "#8b98c4", gloss: 0.4 },
      under: { tint: "#2c5a63", gloss: 0.15 },
    });
    // Brick paving in rings, and the lane the lorry takes
    for (let k = 0; k < 3; k++) {
      const r = 2.6 + k * 1.5;
      const count = Math.round(r * 5);
      for (let i = 0; i < count; i++) {
        const a = ((i + (k % 2) * 0.5) / count) * TAU;
        set.add(
          brick(0.9, 0.04, 0.44),
          { tint: i % 3 ? "#5f6d9e" : "#a5524b", gloss: 0.3 },
          at(Math.cos(a) * r, GROUND + 0.01, Math.sin(a) * r, 0, -a + PI / 2),
        );
      }
    }
    lane(set, 7.9, 1.9, { tint: "#252e54", gloss: 0.2 });
    along(7.9, 30, (on) =>
      set.add(brick(0.08, 0.03, 0.5), { tint: "#ffffff", glow: 0.35 }, on),
    );

    temple(set, -5.0, -6.6);
    skyscraper(set, 5.6, -7.2);
    // Stone lions at the temple steps
    for (const s of [-1, 1]) {
      const x = -5.0 + s * 2.5;
      set.from(x, GROUND, -3.9, 0.8);
      guardian(set, place(x, -3.9, 0.1, 0.82), {
        fur: "#c9cfdf",
        mane: "#97a1ba",
        muzzle: "#e6eaf3",
        base: "#8d97b2",
        phones: s > 0 ? RED : GOLD,
        curls: true,
      });
    }

    // The stall on the right: bulbs, canopy, signs in every colour
    const stall = place(4.75, 3.5, -0.3, 0.84);
    set.from(4.75, GROUND, 3.5, 0.85);
    set.add(
      box(3.1, 1.5, 1.2, 0.08),
      { tint: "#e8eefc", gloss: 0.6 },
      upon(stall, 0, 0.8, 0),
    );
    set.add(
      brick(3.16, 0.5, 1.24),
      { tint: RED, gloss: 0.5 },
      upon(stall, 0, 0.5, 0),
    );
    for (const x of [-1.45, 1.45])
      for (const z of [-0.5, 0.75])
        set.add(
          limb(v3(x, 0.2, z), v3(x, 3.6, z), 0.06, 0.06, 6),
          "#c9d3ea",
          stall.clone(),
        );
    set.add(brick(3.4, 0.08, 1.5), "#c93a30", upon(stall, 0, 3.72, 0.05));
    awning(set, upon(stall, 0, 3.7, 0.7), 3.5, 0.9, [RED, "#ffffff"], 8);
    bunting(
      set,
      [-1.5, 3.1, 1.0],
      [1.5, 3.1, 1.0],
      0.12,
      7,
      (on) =>
        set.add(ball(0.09, 0.11, 0.09, 8, 6), { tint: "#fff0b8", glow: 1 }, on),
      "#3a3140",
      stall,
    );
    for (let i = 0; i < 9; i++) {
      const [x, z] = [(i % 5) * 0.55 - 1.1, i > 4 ? 0.3 : -0.1];
      set.add(
        limb(v3(x, 1.6, z), v3(x + 0.05, 2.1, z), 0.03, 0.03, 5),
        "#e6c07a",
        stall.clone(),
      );
      set.add(
        ball(0.15, 0.2, 0.1, 9, 7),
        { tint: ["#c9762c", "#8d4a22", "#e8a23a"][i % 3], gloss: 0.8 },
        upon(stall, x + 0.03, 2.0, z),
      );
    }

    // Lanterns between temple and tower
    bunting(set, [-1.4, 4.2, -5.2], [4.6, 5.2, -6.2], 0.5, 6, (on) =>
      lantern(set, on, { r: 0.33, tall: 1.05, tint: "#e8332a", to: "#ff8a4a" }),
    );

    // The desk: snacks, and cloth with the flowers of everybody's grandmother
    set.from(-3.0, 0, 1.1, 0.74);
    set.add(
      drum(0.62, 0.05, 22),
      { tint: "#ffffff", gloss: 0.8 },
      at(-3.0, 0, 1.15),
    );
    for (const [x, z, y] of [
      [-3.25, 1.1, 0],
      [-2.85, 1.35, 0],
      [-2.8, 0.95, 0],
      [-3.0, 1.12, 0.26],
    ]) {
      set.add(
        box(0.44, 0.3, 0.36, 0.06),
        { tint: "#c98a35", gloss: 0.4 },
        at(x, y + 0.2, z, 0, x * 3),
      );
      set.add(
        brick(0.24, 0.02, 0.16),
        "#8d5a1c",
        at(x, y + 0.355, z, 0, x * 3),
      );
    }
    set.from(-6.2, 0, 0.8, 0.7);
    // Pineapple: every shop has one for luck
    set.add(
      ball(0.52, 0.66, 0.52, 14, 12),
      { tint: "#e59a1c", gloss: 0.4 },
      at(-6.2, 0.62, 0.75),
    );
    for (let i = 0; i < 44; i++) {
      const y = 1 - (i / 44) * 2;
      const a = i * 2.4;
      const r = Math.sqrt(1 - y * y);
      set.add(
        ball(0.085, 0.085, 0.085, 6, 5),
        { tint: i % 2 ? "#ffc744" : "#c9741a", gloss: 0.4 },
        at(
          -6.2 + Math.cos(a) * r * 0.52,
          0.62 + y * 0.66,
          0.75 + Math.sin(a) * r * 0.52,
        ),
      );
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const up = 0.35 + (i % 4) * 0.2;
      set.add(
        limb(
          v3(-6.2, 1.22, 0.75),
          v3(-6.2 + Math.cos(a) * 0.42, 1.55 + up, 0.75 + Math.sin(a) * 0.42),
          0.11,
          0.015,
          6,
        ),
        { tint: "#2f8d45", to: "#7fd05a", gloss: 0.4 },
      );
    }
    // The green bag of puffs that keeps every server in Taiwan running
    set.from(-4.4, 2.9, -0.9, 1.1);
    set.add(
      ball(0.42, 0.52, 0.17, 14, 10),
      { tint: "#36b54a", gloss: 0.9 },
      at(-4.5, 3.6, -0.95, 0, 0.17),
    );
    for (const s of [-1, 1])
      set.add(
        brick(0.66, 0.12, 0.05),
        { tint: "#2a9440", gloss: 0.8 },
        at(-4.5, 3.6 + 0.5 * s, -0.95, 0, 0.17),
      );
    set.add(
      ball(0.24, 0.24, 0.04, 12, 9),
      { tint: "#fff3b0", gloss: 0.3 },
      at(-4.47, 3.62, -0.79, 0, 0.17),
    );
    for (const s of [-1, 1])
      set.add(
        ball(0.035, 0.05, 0.03, 6, 5),
        INK,
        at(-4.46 + s * 0.09, 3.67, -0.74),
      );
    set.add(
      cord(
        [
          [-4.58, 3.56, -0.74],
          [-4.46, 3.5, -0.735],
          [-4.34, 3.56, -0.76],
        ],
        0.018,
        6,
        4,
      ),
      INK,
    );
    // Blue and white slippers, the national shoe
    for (const s of [-1, 1]) {
      set.from(1.48 * s, GROUND, 0, 0.35);
      set.add(
        ball(0.72, 0.09, 1.02, 18, 6),
        { tint: "#ffffff", gloss: 0.6 },
        at(1.48 * s, GROUND + 0.06, 0.05),
      );
      for (const k of [-1, 1])
        set.add(
          cord(
            [
              [1.48 * s + 0.62 * k, GROUND + 0.1, 0.05],
              [1.48 * s + 0.44 * k, GROUND + 0.62, 0.34],
              [1.48 * s - 0.1 * k, GROUND + 0.62, 0.72],
            ],
            0.1,
            8,
            6,
          ),
          { tint: "#2f7be8", gloss: 0.7 },
        );
    }
    mesh(set.build({ pops: true }), body);

    const flowers = (c: CanvasRenderingContext2D, w: number, h: number) => {
      c.fillStyle = "#c8203c";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        const [x, y, r] = [roll() * w, roll() * h, 13 + roll() * 15];
        c.fillStyle = ["#2f8d5b", "#4fb072"][i % 2];
        c.beginPath();
        c.ellipse(x + r, y + r * 0.6, r, r * 0.4, 0.6, 0, TAU);
        c.fill();
        for (let ring = 0; ring < 3; ring++)
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * TAU + ring * 0.5;
            c.fillStyle = ["#ff9fbc", "#ffc4d4", "#fff0f3"][ring];
            c.beginPath();
            c.arc(
              x + Math.cos(a) * r * (0.62 - ring * 0.2),
              y + Math.sin(a) * r * (0.62 - ring * 0.2),
              r * (0.4 - ring * 0.08),
              0,
              TAU,
            );
            c.fill();
          }
        c.fillStyle = "#ffd23f";
        c.beginPath();
        c.arc(x, y, r * 0.17, 0, TAU);
        c.fill();
      }
    };
    const sign =
      (text: string, back: string, ink: string) =>
      (c: CanvasRenderingContext2D, w: number, h: number) => {
        c.fillStyle = back;
        c.fillRect(0, 0, w, h);
        c.strokeStyle = ink;
        c.lineWidth = 7;
        c.strokeRect(9, 9, w - 18, h - 18);
        const down = h > w;
        [...text].forEach((letter, i) =>
          write(
            c,
            letter,
            down ? w / 2 : ((i + 0.5) / text.length) * (w - 28) + 14,
            (down ? ((i + 0.5) / text.length) * (h - 28) + 14 : h / 2) + 3,
            (down ? w : h) * 0.66,
            w,
            ink,
          ),
        );
      };
    prints(stage, [
      {
        px: [1000, 40],
        size: [14.42, 0.56],
        on: at(0, -0.33, 1.925),
        draw: flowers,
      },
      {
        px: [420, 96],
        size: [3.2, 0.74],
        on: upon(stall, 0, 4.2, 0.55, -0.1),
        glow: 0.75,
        draw: sign("珍珠奶茶", "#7a1fd0", "#ffe66b"),
      },
      {
        px: [96, 300],
        size: [0.72, 2.2],
        on: upon(stall, -2.05, 2.9, 0.5),
        glow: 0.75,
        draw: sign("鹽酥雞", "#e0342b", "#fff3c0"),
      },
      {
        px: [96, 300],
        size: [0.72, 2.2],
        on: upon(stall, 2.1, 3.0, 0.4),
        glow: 0.75,
        draw: sign("滷味攤", "#0a7f6a", "#fff3c0"),
      },
      {
        px: [200, 100],
        size: [1.5, 0.76],
        on: at(-4.85, 0.95, -4.05, 0, 0.1),
        glow: 0.35,
        draw: sign("獅王宮", "#121a38", "#ffd35a"),
      },
      {
        px: [220, 72],
        size: [1.2, 0.4],
        on: at(-4.9, GROUND + 0.21, 3.3)
          .multiply(at(0, 0, 0, 0, 0.3))
          .multiply(at(0, 0, 1.25)),
        draw: sign("金門", "#c8203c", "#ffd35a"),
      },
    ]);

    // The wind lion of Kinmen keeps the gales off the island, in a red cape
    const wind = new Group();
    wind.position.set(-4.9, GROUND, 3.3);
    wind.rotation.y = 0.3;
    group.add(wind);
    thing(
      stage,
      (clay) => {
        guardian(clay, at(0, 0, 0, 0, 0, 0, 1.24), {
          fur: "#4aa3a0",
          mane: "#e6852e",
          muzzle: "#ffe9b8",
          base: "#b9a583",
          phones: GOLD,
        });
        clay.add(
          new TorusGeometry(0.62, 0.08, 6, 22),
          { tint: GOLD, gloss: 0.9 },
          at(0, 2.42, 0.34, PI / 2 + 0.2),
        );
        clay.add(
          ball(0.17, 0.17, 0.17, 10, 8),
          { tint: GOLD, gloss: 1 },
          at(0, 2.2, 1.02),
        );
      },
      wind,
    );
    const cape = thing(
      stage,
      (clay) =>
        clay.add(
          plate(
            polygon([
              [-0.7, 0],
              [0.7, 0],
              [1.15, -2.0],
              [0.6, -2.2],
              [0, -2.05],
              [-0.6, -2.2],
              [-1.15, -2.0],
            ]),
            0.07,
            0.02,
          ),
          { tint: "#ff5140", to: RED, gloss: 0.15 },
        ),
      wind,
    );
    cape.position.set(0, 2.5, -0.35);

    // The spire tells what day it is: red on Mondays, violet on Sundays
    const today = new Date(Date.now() + 8 * 3600_000).getUTCDay();
    const glow = [
      "#b06bff",
      "#ff4a3a",
      "#ff8a2a",
      "#ffd42a",
      "#3fe07a",
      "#3f9bff",
      "#5a5cff",
    ][today];
    const crown = thing(stage, (clay) => {
      clay.add(limb(v3(0, 0, 0), v3(0, 1.9, 0), 0.13, 0.03, 8), {
        tint: glow,
        glow: 1,
      });
      clay.add(
        new TorusGeometry(0.4, 0.06, 5, 4),
        { tint: glow, glow: 1 },
        at(0, 0.02, 0, PI / 2, 0, PI / 4),
      );
      clay.add(
        new TorusGeometry(0.62, 0.05, 5, 4),
        { tint: glow, glow: 1 },
        at(0, -0.62, 0, PI / 2, 0, PI / 4),
      );
    });
    crown.position.set(5.6, GROUND + 11.7, -7.2);

    // Lanterns that carry wishes
    const paper = stage.keep(toy());
    const wishes = ["平安", "零 bug", "好運來"].map((text, i) => {
      const node = new Group();
      const clay = new Clay();
      skyLantern(clay, at());
      mesh(clay.build(), paper, node);
      prints(
        stage,
        [
          {
            px: [96, 160],
            size: [0.74, 1.16],
            on: at(0, 0.8, 0.665, -0.06),
            glow: 0.95,
            draw(c, w, h) {
              const g = c.createLinearGradient(0, h, 0, 0);
              g.addColorStop(0, "#ffcf5a");
              g.addColorStop(1, "#ff7a30");
              c.fillStyle = g;
              c.fillRect(0, 0, w, h);
              const letters = text === "零 bug" ? ["零", "bug"] : [...text];
              letters.forEach((letter, k) =>
                write(
                  c,
                  letter,
                  w / 2,
                  ((k + 0.5) / letters.length) * (h - 16) + 10,
                  150 / letters.length,
                  w - 10,
                  "#7a1410",
                  '"Huninn", "Noto Sans TC", sans-serif',
                  700,
                ),
              );
            },
          },
        ],
        node,
      );
      node.scale.setScalar(1.25 - i * 0.14);
      group.add(node);
      return node;
    });
    const small = new Clay();
    skyLantern(small, at());
    const drift = swarm(stage, small, 12, (node, i, time) => {
      const k = (time * 0.035 + i * 0.37) % 1;
      const a = i * 2.4 + time * 0.03;
      const x = Math.cos(a) * (7 + (i % 4));
      node.position.set(x, -1 + k * 15, -6.4 - (i % 5));
      // On a phone those behind the headline are far away
      const near = stage.narrow ? Math.max(0.4, Math.min(1, (x - 1) / 3)) : 1;
      node.scale.setScalar(
        (0.34 + (i % 3) * 0.1) *
          near *
          Math.min(1, k * 6) *
          Math.min(1, (1 - k) * 5) *
          stage.arrive(1.2),
      );
      node.rotation.z = Math.sin(time * 0.9 + i) * 0.1;
    });

    // The lorry, the cub that runs after it, two scooters that gave up
    const lorry = thing(stage, (clay) => {
      const yellow = { tint: "#ffc91f", gloss: 0.8 };
      clay.add(box(1.1, 1.0, 1.7, 0.12, 2), yellow, at(0, 0.86, -0.42));
      clay.add(box(1.06, 0.8, 0.8, 0.16, 2), yellow, at(0, 0.72, 0.9));
      clay.add(
        brick(0.92, 0.34, 0.08),
        { tint: "#17305e", gloss: 1 },
        at(0, 0.9, 1.3),
      );
      clay.add(
        brick(1.09, 0.3, 0.42),
        { tint: "#17305e", gloss: 1 },
        at(0, 0.9, 0.95),
      );
      clay.add(brick(1.14, 0.12, 1.74), "#2f9d57", at(0, 0.62, -0.42));
      clay.add(brick(0.8, 0.72, 0.12), INK, at(0, 0.86, -1.26));
      for (const s of [-1, 1]) {
        for (const z of [-0.85, 0.75])
          clay.add(
            drum(0.26, 0.2, 14).applyMatrix4(
              at(s > 0 ? 0.62 : -0.42, 0.26, z, 0, 0, PI / 2),
            ),
            INK,
          );
        clay.add(
          ball(0.09, 0.09, 0.05, 8, 6),
          { tint: "#fff6c0", glow: 1 },
          at(0.34 * s, 0.5, 1.31),
        );
        clay.add(
          ball(0.1, 0.12, 0.1, 8, 6),
          { tint: s > 0 ? "#ff8a2a" : "#ff4a3a", glow: 1 },
          at(0.34 * s, 1.2, 1.0),
        );
      }
      // The horn of the loudspeaker
      clay.add(
        lathe(
          [
            [0.06, 0],
            [0.09, 0.2],
            [0.26, 0.42],
          ],
          12,
        ),
        "#e8eefc",
        at(0, 1.36, 0.4, PI / 2 - 0.3),
      );
    });
    const runner = thing(stage, (clay) => {
      guardian(clay, at(0, 0.16, 0, 0.12, 0, 0, 0.5), {});
      clay.add(
        ball(0.36, 0.38, 0.34, 12, 9),
        { tint: "#2f6be8", gloss: 0.8 },
        at(0.5, 0.52, 0.2),
      );
      clay.add(limb(v3(0.5, 0.84, 0.2), v3(0.46, 1.0, 0.2), 0.1, 0.14, 7), {
        tint: "#2f6be8",
        gloss: 0.8,
      });
    });
    const riders = ["#ff5a7a", "#e8eefc"].map((tint) =>
      thing(stage, (clay) => scooter(clay, tint, true)),
    );

    // Hats: half a helmet, known here as the watermelon rind
    thing(
      stage,
      (clay) => {
        const strips = 16;
        for (let i = 0; i < strips; i++) {
          const a = (i / strips) * TAU;
          clay.add(
            segment(
              [
                [1.36, 0],
                [1.32, 0.42],
                [1.05, 0.86],
                [0.6, 1.14],
                [0, 1.24],
              ],
              a,
              TAU / strips,
            ),
            { tint: i % 2 ? "#1d6b35" : "#58b84a", gloss: 0.95 },
            at(0, 1.02, -0.06, -0.14, 0, 0, 1.12, 1.06, 1.08),
          );
        }
        clay.add(
          new TorusGeometry(1.52, 0.07, 6, 40),
          { tint: "#ff5a5f", gloss: 0.6 },
          at(0, 1.03, -0.06, PI / 2 - 0.14),
        );
        // The peak
        clay.add(
          ball(0.95, 0.06, 0.62, 18, 6),
          { tint: "#12502a", gloss: 0.9 },
          at(0, 1.08, 1.42, 0.1),
        );
        for (const s of [-1, 1])
          clay.add(
            cord(
              [
                [1.36 * s, 0.95, 0.2],
                [1.22 * s, -0.1, 0.66],
                [0.6 * s, -1.1, 0.95],
                [0, -1.36, 1.0],
              ],
              0.045,
              14,
              5,
            ),
            INK,
          );
      },
      head,
    );

    // In his paw: bubble tea, half sugar, less ice
    const cup = thing(
      stage,
      (clay) => {
        clay.add(
          lathe(
            [
              [0, 0],
              [0.36, 0],
              [0.5, 1.24],
              [0, 1.24],
            ],
            22,
          ),
          { tint: "#a9683a", to: "#e9c39a", gloss: 0.9 },
        );
        for (let i = 0; i < 26; i++) {
          const a = i * 2.4;
          const r = 0.1 + ((i * 7) % 10) * 0.027;
          clay.add(
            ball(0.075, 0.075, 0.075, 8, 6),
            { tint: "#23120c", gloss: 1 },
            at(Math.cos(a) * r, 0.08 + (i % 4) * 0.1, Math.sin(a) * r + 0.08),
          );
        }
        clay.add(
          lathe(
            [
              [0.54, 0],
              [0.55, 0.1],
              [0.42, 0.24],
              [0, 0.26],
            ],
            22,
          ),
          { tint: "#dff1ff", gloss: 1 },
          at(0, 1.22, 0),
        );
        clay.add(limb(v3(0.05, 0.5, 0), v3(0.24, 2.1, 0.05), 0.075, 0.075, 8), {
          tint: "#ff5a7a",
          gloss: 0.8,
        });
        clay.add(
          lathe(
            [
              [0.43, 0.42],
              [0.475, 0.9],
            ],
            22,
          ),
          { tint: "#ffffff", gloss: 0.4 },
          at(0, 0, 0, 0, 0, 0, 1.03, 1, 1.03),
        );
        clay.add(
          plate(
            polygon([
              [-0.17, 0.12],
              [-0.05, 0.02],
              [0, -0.13],
              [0.05, 0.02],
              [0.17, 0.12],
              [0.05, 0.13],
              [0, 0.26],
              [-0.05, 0.13],
            ]),
            0.03,
            0.01,
          ),
          { tint: "#0a47d9", gloss: 0.6 },
          at(0, 0.62, 0.48),
        );
      },
      arm,
    );
    cup.position.copy(hand).add(v3(0.02, -0.42, 0.08));
    cup.scale.setScalar(1.12);

    // A blue magpie, long tail and all
    const magpie = thing(stage, (clay) => {
      const blue = { tint: "#2a62d9", gloss: 0.6 };
      clay.add(ball(0.24, 0.24, 0.42, 12, 9), blue, at(0, 0.34, 0, -0.35));
      clay.add(ball(0.17, 0.17, 0.18, 12, 9), INK, at(0, 0.66, 0.28));
      clay.add(limb(v3(0, 0.66, 0.42), v3(0, 0.6, 0.68), 0.065, 0.02, 7), {
        tint: RED,
        gloss: 0.8,
      });
      for (const s of [-1, 1]) {
        clay.add(
          ball(0.035, 0.035, 0.025, 6, 5),
          { tint: "#ffd43a", glow: 0.6 },
          at(0.12 * s, 0.7, 0.4),
        );
        clay.add(
          ball(0.08, 0.2, 0.4, 8, 6),
          { tint: "#3f7df0", gloss: 0.6 },
          at(0.22 * s, 0.38, -0.08, -0.35),
        );
        clay.add(
          limb(
            v3(0.08 * s, 0.14, 0.02),
            v3(0.08 * s, 0, 0.06),
            0.025,
            0.025,
            5,
          ),
          RED,
        );
        clay.add(
          limb(
            v3(0.05 * s, 0.24, -0.34),
            v3(0.14 * s, 0.0, -1.5),
            0.07,
            0.05,
            6,
          ),
          blue,
        );
        clay.add(
          ball(0.07, 0.04, 0.14, 7, 5),
          "#ffffff",
          at(0.14 * s, 0.0, -1.52),
        );
      }
    });
    magpie.position.set(-2.6, 3.04, -0.95);

    const chase = pulse(6);
    const bow = pulse(1.2);
    const gust = pulse(3);
    let turn = 1.0;
    return {
      taps: [
        {
          at: v3(0, GROUND + 0.8, 7.9),
          r: 2.5,
          say: "垃圾車來了！快追啊啊啊 🏃",
          go() {
            chase.kick();
            stage.tune([16, 15, 16, 15, 16, 11, 14, 12, 9], 0.16);
          },
        },
        {
          at: v3(-4.9, -2.2, 3.3),
          r: 1.6,
          say: "金門風獅爺，我二舅公。專擋強風和壞運 🌬️",
          go() {
            gust.kick();
            stage.tune([9, 12, 14, 16], 0.14);
          },
        },
        {
          at: v3(5.6, 3.6, -7),
          r: 2.0,
          say: "101 今天亮的顏色，跟星期幾有關喔 🌈",
          go: () => stage.tune([0, 4, 7, 12, 16], 0.12),
        },
        {
          at: v3(-5, 2.6, -6),
          r: 2.6,
          say: "獅王宮，專管 deploy 順利 🙏",
          go: () => stage.tune([7, 9, 12, 9, 7], 0.18),
        },
        {
          at: v3(4.75, -2.2, 3.6),
          r: 1.7,
          say: "老闆，一份鹽酥雞，九層塔多一點！",
          go() {
            stage.steam(v3(4.6, -2.0, 3.8), 5);
            stage.drums(4200, 0, 0.5, true);
          },
        },
        {
          at: v3(-4.5, 3.6, -0.9),
          r: 0.55,
          say: "綠色的那包，拜託別吃，伺服器會生氣 🟢",
          go: () => stage.tune([12, 16], 0.1),
        },
        {
          at: v3(-2.6, 3.5, -1),
          r: 0.6,
          say: "台灣藍鵲，負責盯我寫程式",
          go() {
            bow.kick();
            stage.tune([24, 21, 24], 0.09);
          },
        },
        {
          at: v3(-6.2, 0.8, 0.75),
          r: 0.7,
          say: "鳳梨放桌上，生意旺旺來 🍍",
          go: () => stage.sparks(v3(-6.2, 1.6, 0.8), 12),
        },
      ],
      tick(time, dt) {
        const hurry = chase.tick(dt);
        turn -= dt * (0.26 + hurry * 0.9);
        circle(
          lorry,
          7.9,
          turn,
          GROUND + 0.05 + Math.abs(Math.sin(time * 11)) * 0.02,
        );
        lorry.rotation.y += PI;
        lorry.scale.setScalar(stage.arrive(1.0));
        const gap = 0.36 - hurry * 0.06;
        circle(
          runner,
          7.9,
          turn + gap,
          GROUND + 0.04 + Math.abs(Math.sin(time * (9 + hurry * 7))) * 0.3,
        );
        runner.rotation.y += PI;
        runner.rotation.z = Math.sin(time * (9 + hurry * 7)) * 0.12;
        runner.scale.setScalar(stage.arrive(1.2));
        riders.forEach((node, i) => {
          circle(node, 7.75, turn + 2.6 + i * 0.36, GROUND + 0.05);
          node.rotation.y += PI;
          node.scale.setScalar(1.1 * stage.arrive(1.3 + i * 0.1));
        });
        wind.scale.setScalar(stage.arrive(0.9));
        const blow = gust.tick(dt);
        cape.rotation.x =
          0.16 +
          Math.sin(time * (2.6 + blow * 9)) * (0.07 + blow * 0.16) +
          blow * 0.5;
        cape.rotation.z = Math.sin(time * 1.9) * 0.03;
        crown.scale.setScalar(stage.arrive(1.5));
        // On a phone they rise between the headline and the tower
        const lanes = stage.narrow ? [4.2, 3.2, 3.7] : [-8.4, 2.6, 8.8];
        wishes.forEach((node, i) => {
          const k = (time * 0.028 + i * 0.36 + 0.3) % 1;
          node.position.set(
            lanes[i] + Math.sin(time * 0.4 + i * 2) * 0.4,
            -0.6 + k * 11.5,
            -5.2 - i * 0.6,
          );
          node.rotation.set(
            0,
            Math.sin(time * 0.3 + i) * 0.35,
            Math.sin(time * 0.7 + i) * 0.06,
          );
          node.scale.setScalar(
            (1.25 - i * 0.14) *
              Math.min(1, k * 7) *
              Math.min(1, (1 - k) * 6) *
              stage.arrive(1.3) +
              0.001,
          );
        });
        drift(time);
        const nod = bow.tick(dt);
        magpie.scale.setScalar(stage.arrive(1.2));
        magpie.rotation.set(
          Math.sin(nod * PI * 3) * 0.4,
          -0.7 + Math.sin(time * 0.6) * 0.3,
          0,
        );
        magpie.position.y = 3.04 + Math.abs(Math.sin(nod * PI * 2)) * 0.3;
        cup.rotation.z = Math.sin(time * 1.6) * 0.04;
      },
    };
  },
};
export default taiwan;
