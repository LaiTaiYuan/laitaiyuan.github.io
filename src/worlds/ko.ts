import { CircleGeometry, TorusGeometry } from "three";
import type { Matrix4 } from "three";
import { PAINT } from "../paints";
import {
  at,
  ball,
  beam,
  box,
  Clay,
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
  PI,
  place,
  prints,
  pulse,
  roof,
  swarm,
  thing,
  tree,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// Korea, at eleven at night: the palace gate under a full moon, the tower on
// its hill, and in front of them a stage. The lion is the idol. The crowd is
// made of cubs with light sticks, and line 2 goes round and never gets home.
const PINK = "#ff3ea5";
const CYAN = "#19d3ff";
const VIOLET = "#8a4bff";
const MINT = "#3ff0b4";
const INK = "#150c2c";
const TITLE =
  '"Black Han Sans", "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';

const heart = (() => {
  const points: [number, number][] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    points.push([
      Math.sin(a) ** 3,
      (13 * Math.cos(a) -
        5 * Math.cos(2 * a) -
        2 * Math.cos(3 * a) -
        Math.cos(4 * a)) /
        16,
    ]);
  }
  return points;
})();

// Gwanghwamun: a stone base with three arches, and two roofs over painted beams
function palace(clay: Clay, on: Matrix4) {
  clay.add(
    brick(7.4, 2.7, 2.6),
    { tint: "#6d6590", to: "#8d86ad", gloss: 0.1 },
    upon(on, 0, 1.35, 0),
  );
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 9; i++)
      clay.add(
        brick(0.76, 0.58, 0.05),
        { tint: (i + row) % 3 ? "#79719c" : "#665e88", gloss: 0.1 },
        upon(on, -3.3 + i * 0.82 + (row % 2) * 0.2, 0.36 + row * 0.66, 1.31),
      );
  for (const [x, w, h] of [
    [0, 1.5, 2.0],
    [-2.3, 1.1, 1.6],
    [2.3, 1.1, 1.6],
  ]) {
    clay.add(
      brick(w, h - w / 2, 0.12),
      { tint: "#2a0d3f", to: PINK, glow: 0.7 },
      upon(on, x, (h - w / 2) / 2, 1.34),
    );
    clay.add(
      drum(w / 2, 0.12, 20, 0).applyMatrix4(at(0, 0, 0, PI / 2)),
      { tint: PINK, glow: 0.7 },
      upon(on, x, h - w / 2, 1.28),
    );
  }
  clay.add(brick(7.6, 0.2, 2.8), "#a9a2c4", upon(on, 0, 2.8, 0));
  const tier = (
    y: number,
    w: number,
    d: number,
    tall: number,
    rise: number,
  ) => {
    clay.add(
      brick(w - 1.3, tall, d - 1.2),
      "#6b2440",
      upon(on, 0, y + tall / 2, 0),
    );
    const posts = Math.round(w / 1.05);
    for (let i = 0; i < posts; i++) {
      const x = (i / (posts - 1) - 0.5) * (w - 1.1);
      clay.add(
        drum(0.12, tall, 9),
        { tint: "#d2323f", gloss: 0.5 },
        upon(on, x, y, d / 2 - 0.42),
      );
      if (i === posts - 1) continue;
      clay.add(
        brick((w - 1.1) / (posts - 1) - 0.34, tall * 0.56, 0.06),
        { tint: "#ffd27a", glow: 0.7 },
        upon(
          on,
          x + (w - 1.1) / (posts - 1) / 2,
          y + tall * 0.38,
          d / 2 - 0.55,
        ),
      );
    }
    // Dancheong: green beams, with every colour of the five in between
    clay.add(
      brick(w - 0.7, 0.24, d - 0.5),
      { tint: "#1f9a78", gloss: 0.4 },
      upon(on, 0, y + tall - 0.1, 0),
    );
    const bits = Math.round(w * 2.6);
    for (let i = 0; i < bits; i++)
      clay.add(
        brick(0.2, 0.17, 0.08),
        {
          tint: [PINK, "#2f7bff", "#ffd23f", "#ffffff", "#e8402c"][i % 5],
          gloss: 0.4,
          glow: 0.2,
        },
        upon(
          on,
          (i / (bits - 1) - 0.5) * (w - 0.9),
          y + tall - 0.08,
          d / 2 - 0.24,
        ),
      );
    clay.add(
      roof(w + 1.1, d + 1.2, rise, {
        ridge: 0.6,
        lift: 0.36,
        curve: 1.45,
        tiles: 0.1,
        nx: 46,
      }),
      { tint: "#2b2a4c", to: "#55568a", gloss: 0.2 },
      upon(on, 0, y + tall + 0.1, 0),
    );
    clay.add(
      cord(
        [
          [-(w + 1.1) * 0.31, y + tall + rise + 0.32, 0],
          [-(w + 1.1) * 0.15, y + tall + rise + 0.14, 0],
          [0, y + tall + rise + 0.1, 0],
          [(w + 1.1) * 0.15, y + tall + rise + 0.14, 0],
          [(w + 1.1) * 0.31, y + tall + rise + 0.32, 0],
        ],
        0.14,
        20,
        6,
      ).applyMatrix4(on),
      { tint: "#d9d4ee", gloss: 0.2 },
    );
  };
  tier(2.9, 6.6, 2.7, 1.15, 0.95);
  tier(5.0, 5.4, 2.1, 0.95, 1.35);
}

function tower(clay: Clay, x: number, z: number) {
  clay.from(x, GROUND, z, 0.5);
  clay.add(
    ball(3.1, 3.4, 2.4, 22, 12),
    { tint: "#1e4a4a", to: "#2f7a62", gloss: 0.1 },
    at(x, GROUND, z),
  );
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = Math.sqrt((i + 1) / 27);
    clay.add(
      ball(0.42, 0.5, 0.42, 7, 6),
      { tint: i % 3 ? "#256554" : "#4a3f8a", gloss: 0.1 },
      at(
        x + Math.cos(a) * r * 2.8,
        GROUND + 3.4 * Math.sqrt(Math.max(0, 1 - r * r * 0.86)),
        z + Math.sin(a) * r * 2.1,
      ),
    );
  }
  const y = GROUND + 3.2;
  clay.from(x, y, z, 0.8);
  clay.add(
    lathe(
      [
        [0.62, 0],
        [0.34, 1.2],
        [0.27, 3.6],
        [0.27, 4.6],
      ],
      16,
    ),
    { tint: "#f1ecff", gloss: 0.7 },
    at(x, y, z),
  );
  for (const [dy, r, h] of [
    [4.4, 0.62, 0.3],
    [4.76, 0.86, 0.34],
    [5.16, 0.98, 0.34],
    [5.56, 0.8, 0.26],
    [5.88, 0.5, 0.3],
  ])
    clay.add(
      drum(r, h, 22, 0.06),
      { tint: "#f1ecff", gloss: 0.8 },
      at(x, y + dy, z),
    );
  clay.add(limb(v3(x, y + 6.1, z), v3(x, y + 9.2, z), 0.14, 0.03, 7), {
    tint: "#ff5a4a",
    to: "#ffffff",
    gloss: 0.6,
  });
  for (let i = 0; i < 4; i++)
    clay.add(
      drum(0.16, 0.14, 8),
      { tint: "#ffffff", gloss: 0.6 },
      at(x, y + 6.4 + i * 0.6, z),
    );
}

const seoul: Country = {
  look: {
    fog: "#120a2a",
    key: [0.74, 0.66, 0.95],
    sky: [0.34, 0.3, 0.62],
    ground: [0.32, 0.08, 0.34],
    rim: [0.1, 0.9, 1.5],
    dye: {
      [PAINT.desk]: "#3a2470",
      [PAINT.deskSide]: "#ff3ea5",
      [PAINT.deskLeg]: "#19d3ff",
      [PAINT.deskFoot]: "#8a4bff",
      [PAINT.chair]: "#ff3ea5",
      [PAINT.shirt]: "#fff2fb",
      [PAINT.denim]: "#3b2a8c",
      [PAINT.denimDeep]: "#24175c",
      [PAINT.cuff]: "#19d3ff",
      [PAINT.button]: "#ff3ea5",
      [PAINT.band]: "#ffffff",
      [PAINT.cups]: "#ff3ea5",
      [PAINT.lamp]: "#8a4bff",
      [PAINT.lampLight]: "#b78bff",
      [PAINT.lampBase]: "#5a2bc0",
      [PAINT.machine]: "#e9e2ff",
      [PAINT.keyboard]: "#ff3ea5",
      "#7cc46a": "#b78bff",
      "#0a47d8": "#5a2bc0",
      "#062fa0": "#3a1c8a",
      "#2e8bff": "#19d3ff",
      "#7db8ff": "#9be8ff",
    },
    // Stage light: pink from the left, cyan from the right, in time with a
    // beat, and a film of hologram on everything that shines
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        float beat = pow(0.5 + 0.5 * cos(uClock * 6.2832 * 0.95), 6.0);
        float left = clamp(dot(n, normalize(vec3(-0.92, 0.2, -0.12))), 0.0, 1.0);
        float right = clamp(dot(n, normalize(vec3(0.92, 0.1, -0.2))), 0.0, 1.0);
        vec3 c = color * vec3(0.94, 0.86, 1.04);
        c += tint * vec3(1.5, 0.12, 0.8) * left * left * (0.75 + beat * 0.5);
        c += tint * vec3(0.1, 0.8, 1.5) * right * right * (0.75 + beat * 0.5);
        c += vec3(1.0, 0.1, 0.55) * smoothstep(0.55, 1.0, edge) * left * 1.1;
        c += vec3(0.05, 0.7, 1.1) * smoothstep(0.55, 1.0, edge) * right * 1.1;
        vec3 film = 0.5 + 0.5 * cos(6.2832 * (edge * 1.3 + vP.y * 0.12 + uClock * 0.06 + vec3(0.0, 0.33, 0.67)));
        c += film * vCoat.x * (0.05 + 0.3 * edge * edge);
        return c;
      }`,
  },
  sky: {
    // Beams that sweep over the crowd, a wall of LEDs along the foot
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = mix(vec3(0.16, 0.03, 0.24), vec3(0.035, 0.018, 0.1), smoothstep(-0.42, 0.2, p.y));
        c += a * 0.34 * cloud(p, vec2(-0.4, 0.2), 0.34) + b * 0.28 * cloud(p, vec2(0.42, -0.1), 0.32);
        for (int i = 0; i < 5; i++) {
          float k = float(i);
          vec2 q = p - vec2(-0.5 + k * 0.25, -0.44);
          float turn = sin(t * (5.0 + k * 1.3) + k * 2.2) * 0.5;
          float d = abs(q.x * cos(turn) - q.y * sin(turn));
          float along = q.x * sin(turn) + q.y * cos(turn);
          float light = smoothstep(0.02 + along * 0.085, 0.0, d) * smoothstep(0.86, 0.0, along) * step(0.0, along);
          c += light * (mod(k, 2.0) < 0.5 ? vec3(1.0, 0.16, 0.6) : vec3(0.08, 0.72, 1.0)) * 0.15;
        }
        // Pixels that rise and fall like the bars of an equaliser
        vec2 cell = floor(g / 15.0);
        float bar = 0.1 + 0.2 * noise(vec2(cell.x * 0.35, t * 9.0)) + 0.06 * sin(cell.x * 0.7 + t * 30.0);
        float high = (p.y + 0.36);
        float on = step(high, bar * 0.62) * dots(g, 15.0, 4.4);
        c += on * mix(vec3(1.0, 0.18, 0.62), vec3(0.1, 0.75, 1.0), clamp(high * 5.0, 0.0, 1.0)) * 0.13;
        return c + 0.05 * dots(g, 30.0, 1.0);
      }`,
    stars: ["#ffffff", "#ffd3ee", "#ff8fcf", "#7fe6ff", "#c9a4ff"],
    specks: {
      amount: 60,
      size: [10, 26],
      palette: [PINK, "#ff86c8", VIOLET, CYAN, "#ffd1ec"],
      fall: -30,
      sway: 30,
      // Hearts, sent up by the crowd
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float a = seed * -40.0;
          q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
          a = sin(t * 1.1 + seed * 20.0) * 0.3;
          q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q * 1.5;
          q.y -= 0.12;
          q.x = abs(q.x);
          float d = q.x + q.y > 1.0 ? length(q - vec2(0.25, 0.75)) - 0.3536
            : sqrt(min(dot(q - vec2(0.0, 1.0), q - vec2(0.0, 1.0)), dot(q - 0.5 * max(q.x + q.y, 0.0), q - 0.5 * max(q.x + q.y, 0.0)))) * sign(q.x - q.y);
          q.y += 0.6;
          vec2 r = vec2(q.x, q.y);
          d = r.x + r.y > 1.0 ? length(r - vec2(0.25, 0.75)) - 0.3536
            : sqrt(min(dot(r - vec2(0.0, 1.0), r - vec2(0.0, 1.0)), dot(r - 0.5 * max(r.x + r.y, 0.0), r - 0.5 * max(r.x + r.y, 0.0)))) * sign(r.x - r.y);
          float body = smoothstep(0.05, -0.06, d);
          return vec4(tint + 0.35 * smoothstep(-0.06, -0.3, d), body * 0.85 + exp(-max(d, 0.0) * 9.0) * 0.22);
        }`,
    },
  },
  haze: 0.68,
  span: 17.6,
  without: ["floor", "mug", "books", "succulent", "pothos"],
  voice: "neon",
  // Arirang
  song: [
    [0, 1.5],
    [2, 0.5],
    [0, 0.5],
    [2, 0.5],
    [5, 1.5],
    [7, 0.5],
    [5, 0.5],
    [7, 0.5],
    [9, 0.5],
    [7, 0.5],
    [5, 0.5],
    [2, 0.5],
    [0, 0.5],
    [2, 0.5],
    [5, 1.5],
    [7, 0.5],
    [5, 1],
    [5, 2],
  ],
  beat: 0.42,
  gate(clay) {
    [PINK, CYAN, VIOLET].forEach((tint, k) => {
      const size = 1.2 + k * 0.2;
      const points = heart.map(
        ([x, y]) => [x * size, y * size - 0.06, -k * 0.2] as const,
      );
      clay.add(cord(points, 0.055, 90, 8, true), { tint, glow: 0.92 });
    });
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const set = new Clay();
    island(set, {
      top: { tint: "#2a1756", gloss: 0.12 },
      rim: { tint: "#3a2470", gloss: 0.9 },
      under: { tint: "#2a1452", to: "#5a2b8c", gloss: 0.3 },
      seed: 11,
    });
    // The stage: rings of light, tiles of LEDs
    for (const [r, tint] of [
      [9.18, PINK],
      [5.0, CYAN],
      [3.2, VIOLET],
    ] as const)
      set.add(
        new TorusGeometry(r, 0.055, 6, 90),
        { tint, glow: 1 },
        at(0, GROUND + 0.05, 0, PI / 2),
      );
    set.add(
      new TorusGeometry(9.32, 0.07, 6, 90),
      { tint: CYAN, glow: 1 },
      at(0, GROUND - 0.34, 0, PI / 2),
    );
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      set.add(
        brick(0.56, 0.03, 0.56),
        { tint: [PINK, VIOLET, CYAN][i % 3], glow: 0.5 },
        at(Math.cos(a) * 4.1, GROUND + 0.02, Math.sin(a) * 4.1, 0, -a),
      );
    }
    // Line 2: a circle, and that is the joke
    lane(set, 8.25, 1.3, { tint: "#1c1138", gloss: 0.05 });
    for (const r of [7.98, 8.52])
      set.add(
        new TorusGeometry(r, 0.035, 5, 90),
        { tint: "#8f86b8", gloss: 1 },
        at(0, GROUND + 0.08, 0, PI / 2),
      );
    along(8.25, 52, (on) => set.add(brick(0.8, 0.03, 0.14), "#4a3a78", on));

    set.from(-5.4, GROUND, -6.4, 0.5);
    palace(set, place(-5.3, -6.8, 0.16));
    tower(set, 6.0, -7.8);
    // Pines, and jars that make the best of the winter
    set.from(-9.0, GROUND, -4.4, 0.7);
    tree(set, place(-9.0, -4.0), {
      h: 3.4,
      leaves: ["#1f6a5c", "#2f8a70", "#3f5fa0"],
      trunk: "#5a3550",
      seed: 8,
      puffs: 7,
      spread: 1.0,
      size: 0.7,
    });
    [
      [-7.9, -1.6, 0.9],
      [-7.0, -2.5, 1.15],
      [-6.1, -1.7, 0.75],
      [-7.3, -0.6, 0.7],
    ].forEach(([x, z, k], i) => {
      set.from(x, GROUND, z, 0.8 + i * 0.06);
      const jar = place(x, z, 0, k);
      set.add(
        lathe(
          [
            [0, 0],
            [0.42, 0],
            [0.78, 0.6],
            [0.74, 1.05],
            [0.5, 1.36],
            [0.56, 1.44],
            [0, 1.44],
          ],
          20,
        ),
        { tint: "#6b3423", to: "#a4583a", gloss: 0.9 },
        jar.clone(),
      );
      set.add(
        lathe(
          [
            [0, 1.62],
            [0.1, 1.6],
            [0.12, 1.52],
            [0.6, 1.44],
            [0, 1.42],
          ],
          20,
        ),
        { tint: "#8a4630", gloss: 0.9 },
        jar.clone(),
      );
    });

    // A tent for tteokbokki, on the right
    const tent = place(7.3, -2.6, -0.5, 0.94);
    set.from(7.3, GROUND, -2.6, 0.85);
    set.add(
      box(3.0, 1.4, 1.1, 0.08),
      { tint: "#c9c4e2", gloss: 0.9 },
      upon(tent, 0, 0.76, 0),
    );
    set.add(
      brick(3.04, 0.44, 1.14),
      { tint: "#ff6a2a", glow: 0.25 },
      upon(tent, 0, 0.7, 0),
    );
    for (const x of [-1.5, 1.5])
      for (const z of [-0.9, 0.9])
        set.add(
          limb(v3(x, 0, z), v3(x, 3.2, z), 0.05, 0.05, 6),
          "#c9c4e2",
          tent.clone(),
        );
    set.add(
      plate(
        polygon([
          [-1.75, 0],
          [1.75, 0],
          [1.5, 0.62],
          [0, 1.0],
          [-1.5, 0.62],
        ]),
        2.1,
        0.03,
      ),
      { tint: "#ff6a2a", to: "#ff9a3a", glow: 0.35 },
      upon(tent, 0, 3.0, 0),
    );
    awning(
      set,
      upon(tent, 0, 3.05, 1.0),
      3.4,
      0.5,
      ["#ff6a2a", "#ffffff"],
      8,
      0.3,
    );
    for (const x of [-0.95, 0, 0.95]) {
      set.add(
        brick(0.84, 0.16, 0.8),
        { tint: "#e6e2f4", gloss: 1 },
        upon(tent, x, 1.52, 0.05),
      );
      set.add(
        brick(0.74, 0.06, 0.7),
        { tint: x ? "#e8301c" : "#e9b764", gloss: 1, glow: 0.2 },
        upon(tent, x, 1.6, 0.05),
      );
      for (let i = 0; i < 6; i++)
        set.add(
          limb(
            v3(x - 0.26 + (i % 3) * 0.24, 1.66, -0.12 + (i > 2 ? 0.34 : 0)),
            v3(x - 0.14 + (i % 3) * 0.24, 1.68, 0.06 + (i > 2 ? 0.34 : 0)),
            0.07,
            0.07,
            7,
          ),
          { tint: x ? "#ff5a34" : "#fff0c8", gloss: 1 },
          tent.clone(),
        );
    }
    bunting(
      set,
      [-1.4, 2.8, 0.7],
      [1.4, 2.8, 0.7],
      0.1,
      5,
      (on) =>
        set.add(ball(0.1, 0.12, 0.1, 8, 6), { tint: "#fff0b8", glow: 1 }, on),
      "#3a3140",
      tent,
    );

    // Lanterns of red over blue silk
    bunting(set, [-2.2, 5.0, -5.4], [4.4, 5.6, -6.4], 0.7, 6, (on) => {
      lantern(set, on, {
        r: 0.3,
        tall: 0.8,
        tint: "#2f5bff",
        glow: 0.85,
        tassel: false,
        cap: "#ffd23f",
      });
      lantern(set, upon(on, 0, 0, 0), {
        r: 0.31,
        tall: 0.42,
        tint: "#ff2f4f",
        glow: 0.85,
        tassel: false,
        cap: "#ffd23f",
      });
    });

    // On the desk: ramen in its pot, an iced americano whatever the weather
    set.from(-6.2, 0, 0.8, 0.7);
    const pot = at(-6.2, 0, 0.8);
    set.add(drum(0.9, 0.06, 24), { tint: "#8a4bff", gloss: 0.6 }, pot.clone());
    set.add(
      lathe(
        [
          [0, 0.07],
          [0.62, 0.07],
          [0.72, 0.18],
          [0.74, 0.72],
          [0.82, 0.76],
          [0.8, 0.8],
          [0.7, 0.78],
          [0.68, 0.6],
          [0, 0.6],
        ],
        28,
      ),
      { tint: "#f2c23a", gloss: 1 },
      pot.clone(),
    );
    for (const s of [-1, 1])
      set.add(
        cord(
          [
            [0.74 * s, 0.66, 0.2],
            [1.02 * s, 0.7, 0],
            [0.74 * s, 0.66, -0.2],
          ],
          0.05,
          8,
          5,
        ).applyMatrix4(pot),
        { tint: "#f2c23a", gloss: 1 },
      );
    set.add(
      drum(0.67, 0.04, 24),
      { tint: "#ff5a1e", gloss: 1, glow: 0.25 },
      upon(pot, 0, 0.66, 0),
    );
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const r = 0.12 + (i % 5) * 0.09;
      set.add(
        new TorusGeometry(0.15, 0.035, 5, 12),
        { tint: "#ffdc7a", gloss: 0.7 },
        upon(
          pot,
          Math.cos(a) * r,
          0.72,
          Math.sin(a) * r,
          PI / 2 + Math.sin(i) * 0.4,
          i,
        ),
      );
    }
    set.add(
      ball(0.22, 0.1, 0.17, 12, 8),
      { tint: "#ffffff", gloss: 0.8 },
      upon(pot, 0.24, 0.76, 0.2),
    );
    set.add(
      ball(0.1, 0.07, 0.09, 9, 7),
      { tint: "#ffb01f", gloss: 0.9 },
      upon(pot, 0.24, 0.83, 0.22),
    );
    for (const s of [0, 1])
      set.add(
        limb(
          v3(-0.5 + s * 0.14, 0.82, 0.5),
          v3(0.66 + s * 0.1, 1.0, -0.5),
          0.035,
          0.03,
          6,
        ),
        { tint: "#e6e2f4", gloss: 1 },
        pot.clone(),
      );
    const ice = at(-2.95, 0, 1.1);
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0],
          [0.34, 0],
          [0.47, 1.3],
          [0, 1.3],
        ],
        22,
      ),
      { tint: "#4a2314", to: "#8a5030", gloss: 1 },
      ice.clone(),
    );
    for (let i = 0; i < 7; i++)
      set.add(
        box(0.26, 0.24, 0.24, 0.05),
        { tint: "#d9f4ff", gloss: 1, glow: 0.2 },
        upon(
          ice,
          Math.cos(i * 2.4) * 0.24,
          1.2 + (i % 3) * 0.1,
          Math.sin(i * 2.4) * 0.24,
          i,
          i * 2,
          0,
        ),
      );
    set.add(
      lathe(
        [
          [0.485, 0],
          [0.5, 0.06],
          [0.485, 0.12],
        ],
        22,
      ),
      { tint: "#ffffff", gloss: 1 },
      upon(ice, 0, 1.28, 0),
    );
    set.add(
      limb(v3(0.05, 0.6, 0), v3(0.24, 2.1, 0.02), 0.05, 0.05, 7),
      { tint: PINK, gloss: 0.8 },
      ice.clone(),
    );
    // Lights along the edge of the desk
    for (let i = 0; i < 48; i++)
      set.add(
        brick(0.2, 0.1, 0.05),
        { tint: [PINK, VIOLET, CYAN][i % 3], glow: 1 },
        at(-7.05 + i * 0.3, -0.34, 1.92),
      );
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [420, 110],
        size: [3.1, 0.8],
        on: upon(tent, 0, 4.35, 0.6),
        glow: 0.85,
        draw(c, w, h) {
          c.fillStyle = "#1a0b36";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = PINK;
          c.lineWidth = 8;
          c.strokeRect(9, 9, w - 18, h - 18);
          write(
            c,
            "떡볶이 · 순대",
            w / 2,
            h / 2 + 4,
            66,
            w - 50,
            "#ffe66b",
            TITLE,
            400,
          );
        },
      },
      {
        px: [330, 110],
        size: [1.8, 0.6],
        on: at(-5.05, 2.0, -5.35, 0, 0.16),
        glow: 0.4,
        draw(c, w, h) {
          c.fillStyle = "#0f0a20";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#ffd23f";
          c.lineWidth = 8;
          c.strokeRect(6, 6, w - 12, h - 12);
          write(
            c,
            "사자문",
            w / 2,
            h / 2 + 5,
            84,
            w - 30,
            "#ffd23f",
            TITLE,
            400,
          );
        },
      },
      {
        px: [700, 84],
        size: [6.4, 0.76],
        on: at(0, -1.2, 1.7),
        glow: 0.95,
        draw(c, w, h) {
          c.fillStyle = "#0d0620";
          c.fillRect(0, 0, w, h);
          for (let i = 0; i < w; i += 6)
            for (let k = 0; k < h; k += 6) {
              c.fillStyle = "rgb(255 255 255 / 0.05)";
              c.fillRect(i, k, 3, 3);
            }
          write(
            c,
            "🦁 사자 오빠 사랑해요 ♥ 오늘도 버그 제로",
            w / 2,
            h / 2 + 4,
            54,
            w - 30,
            "#ff8fd0",
            TITLE,
            400,
          );
        },
      },
    ]);

    // Haetae, who has guarded Seoul against fire for six hundred years
    const beast = thing(stage, (clay) => {
      guardian(clay, at(), {
        fur: "#e2dcf6",
        mane: "#b3a9da",
        muzzle: "#f6f2ff",
        base: "#6a5fa0",
        phones: CYAN,
        curls: true,
      });
      clay.add(limb(v3(0, 2.72, 0.66), v3(0, 3.16, 0.78), 0.13, 0.04, 8), {
        tint: "#dcd6f0",
        gloss: 0.4,
      });
      clay.add(
        ball(0.2, 0.22, 0.2, 12, 9),
        { tint: "#ffd23f", gloss: 1, glow: 0.3 },
        at(0, 1.52, 0.86),
      );
      clay.add(
        new TorusGeometry(0.5, 0.07, 6, 20),
        { tint: "#ff2f4f", gloss: 0.5 },
        at(0, 1.68, 0.36, PI / 2 + 0.3),
      );
      for (let i = 0; i < 10; i++)
        clay.add(
          ball(0.11, 0.09, 0.05, 7, 5),
          { tint: "#8f86b8", gloss: 0.4 },
          at(
            (i % 2 ? 1 : -1) * 0.56,
            0.5 + (i >> 1) * 0.14,
            0.02 - (i >> 1) * 0.14,
            0,
            (i % 2 ? 1 : -1) * 1.2,
          ),
        );
    });
    beast.position.set(-5.1, GROUND, 2.6);
    beast.rotation.y = 0.36;

    // A moon with somebody at work on it
    const moon = thing(stage, (clay) => {
      clay.add(drum(2.7, 0.1, 56, 0).applyMatrix4(at(0, 0, 0, PI / 2)), {
        tint: "#fff2c4",
        glow: 0.9,
      });
      const grey = { tint: "#e9cf94", glow: 0.9 };
      for (const [x, y, r] of [
        [-1.5, 1.2, 0.5],
        [1.5, 1.4, 0.36],
        [1.7, -1.1, 0.5],
        [-1.4, -1.5, 0.3],
      ])
        clay.add(ball(r, r, 0.02, 14, 6), grey, at(x, y, 0.1));
      const dark = { tint: "#a67cc8", glow: 0.75 };
      clay.add(ball(0.42, 0.62, 0.08, 14, 9), dark, at(-0.5, -0.7, 0.14));
      clay.add(ball(0.34, 0.34, 0.08, 14, 9), dark, at(-0.36, 0.1, 0.14));
      for (const s of [0, 1])
        clay.add(
          ball(0.1, 0.42, 0.06, 9, 7),
          dark,
          at(-0.5 + s * 0.24, 0.68, 0.14, 0, 0, 0.2 - s * 0.3),
        );
      clay.add(
        lathe(
          [
            [0.2, 0],
            [0.12, 0.3],
            [0.34, 0.8],
          ],
          12,
        ),
        dark,
        at(0.72, -1.3, 0.14, 0, 0, 0, 1, 1, 0.2),
      );
    });
    const pestle = thing(
      stage,
      (clay) =>
        clay.add(limb(v3(0, -0.9, 0), v3(0, 0.5, 0), 0.11, 0.07, 8), {
          tint: "#a67cc8",
          glow: 0.75,
        }),
      moon,
    );
    const halo = mesh(
      new CircleGeometry(4.2, 40),
      stage.keep(
        beam(
          "#ffe9b0",
          "float d = length(vUv - 0.5) * 2.0; return pow(max(0.0, 1.0 - d), 1.4) * 1.3;",
        ),
      ),
      moon,
    );
    halo.position.z = -0.2;

    // The crowd: cubs seen from behind, arms and lights in the air
    const cub = new Clay();
    const fur = { tint: "#ffb01f", gloss: 0.3 };
    cub.add(
      ball(0.36, 0.42, 0.32, 12, 9),
      { tint: "#ffffff", gloss: 0.3 },
      at(0, 0.42, 0),
    );
    cub.add(ball(0.36, 0.34, 0.33, 12, 9), fur, at(0, 1.04, 0));
    cub.add(ball(0.33, 0.33, 0.26, 10, 8), "#a34c0c", at(0, 1.03, 0.14));
    for (let i = 0; i < 22; i++) {
      const a = (i / 11) * TAU + (i > 10 ? 0.28 : 0);
      const [far, back] = i > 10 ? [0.42, 0.34] : [0.66, 0.08];
      cub.add(
        limb(
          v3(Math.cos(a) * 0.18, 1.04 + Math.sin(a) * 0.18, 0.14),
          v3(Math.cos(a) * far, 1.02 + Math.sin(a) * far, back),
          0.16,
          0.03,
          6,
        ),
        i % 2 ? "#c4661a" : "#a34c0c",
      );
    }
    for (const s of [-1, 1]) {
      cub.add(ball(0.1, 0.1, 0.07, 7, 5), fur, at(0.26 * s, 1.4, 0));
      cub.add(
        drum(0.14, 0.1, 10).applyMatrix4(at(0, 0, 0, 0, 0, -(PI / 2) * s)),
        { tint: PINK, gloss: 0.8 },
        at(0.4 * s, 1.04, -0.02),
      );
      cub.add(ball(0.13, 0.08, 0.17, 7, 5), fur, at(0.17 * s, 0.06, -0.12));
    }
    cub.add(
      new TorusGeometry(0.42, 0.035, 5, 16, PI),
      { tint: PINK, gloss: 0.8 },
      at(0, 1.06, -0.02),
    );
    cub.add(limb(v3(0.3, 0.62, 0), v3(0.46, 1.16, -0.1), 0.1, 0.08, 7), fur);
    const fans = 13;
    const cheer = pulse(5);
    let wild = 0;
    const seat = (i: number) => {
      const a = 0.42 + ((i + 0.5) / fans) * (PI - 0.84);
      return [Math.cos(a) * 6.55, Math.sin(a) * 6.55, a] as const;
    };
    const jump = (i: number, time: number) =>
      Math.abs(Math.sin(time * PI * 0.95 + (i % 3) * 0.3)) ** 2 *
      (0.16 + wild * 0.5);
    const crowd = swarm(stage, cub, fans, (node, i, time) => {
      const [x, z, a] = seat(i);
      node.position.set(x, GROUND + 0.04 + jump(i, time), z);
      // Backs to the reader: the face looks at the desk
      node.rotation.set(0, PI / 2 - a, Math.sin(time * PI * 0.95 + i) * 0.08);
      node.scale.setScalar(0.94 * stage.arrive(1.0 + i * 0.05));
    });
    const stick = new Clay()
      .add(drum(0.05, 0.36, 8), { tint: "#ffffff", gloss: 0.6 })
      .add(
        ball(0.19, 0.19, 0.19, 12, 9),
        { tint: "#ff9ad6", glow: 1 },
        at(0, 0.5, 0),
      );
    const lights = swarm(stage, stick, fans, (node, i, time) => {
      const [x, z, a] = seat(i);
      const sway = Math.sin(time * PI * 0.95 + (i % 2) * 0.3) * 0.5;
      node.position.set(
        x + Math.sin(a) * 0.42,
        GROUND + 1.12 + jump(i, time),
        z - Math.cos(a) * 0.42 - 0.1,
      );
      node.rotation.set(-0.2, 0, sway);
      node.scale.setScalar(1.2 * stage.arrive(1.1 + i * 0.05));
    });

    // Line 2, in its green
    const train = [0, 1, 2, 3].map((i) =>
      thing(stage, (clay) => {
        const steel = { tint: "#e9e6f6", gloss: 1 };
        clay.add(box(0.86, 0.82, 1.7, 0.12, 2), steel, at(0, 0.62, 0));
        for (const s of [-1, 1]) {
          clay.add(
            brick(0.03, 0.12, 1.66),
            { tint: "#2fd06a", glow: 0.6 },
            at(0.435 * s, 0.4, 0),
          );
          for (let k = -1; k <= 1; k++)
            clay.add(
              brick(0.03, 0.28, 0.36),
              { tint: "#fff0b8", glow: 0.9 },
              at(0.435 * s, 0.76, k * 0.5),
            );
        }
        for (const z of [-0.5, 0.5])
          clay.add(brick(0.6, 0.2, 0.44), INK, at(0, 0.14, z));
        if (i) return;
        clay.add(
          brick(0.62, 0.3, 0.04),
          { tint: INK, gloss: 1 },
          at(0, 0.8, 0.86),
        );
        for (const s of [-1, 1])
          clay.add(
            ball(0.08, 0.08, 0.05, 8, 6),
            { tint: "#ffffff", glow: 1 },
            at(0.26 * s, 0.44, 0.86),
          );
      }),
    );

    // On his head a gat, the hat of a scholar: crown, wide brim, beads
    thing(
      stage,
      (clay) => {
        const horsehair = { tint: "#2a1c52", gloss: 1 };
        const on = at(0, 1.98, -0.1, 0.24);
        clay.add(
          lathe(
            [
              [0, -0.03],
              [2.0, -0.02],
              [2.06, 0.02],
              [2.0, 0.06],
              [0.86, 0.1],
              [0.7, 1.12],
              [0.62, 1.2],
              [0, 1.22],
            ],
            44,
          ),
          horsehair,
          on.clone(),
        );
        clay.add(
          lathe(
            [
              [0.88, 0.09],
              [0.89, 0.2],
              [0.84, 0.3],
            ],
            30,
          ),
          { tint: PINK, glow: 0.6 },
          on.clone(),
        );
        clay.add(
          new TorusGeometry(2.05, 0.04, 6, 64),
          { tint: CYAN, glow: 0.9 },
          upon(on, 0, 0.02, 0, PI / 2),
        );
        for (const s of [-1, 1])
          for (let i = 0; i < 13; i++) {
            const t = i / 12;
            const x = 1.5 * s * (1 - t * t * 0.95);
            clay.add(
              ball(0.08, 0.08, 0.08, 8, 6),
              { tint: i % 3 ? "#ffb347" : MINT, gloss: 1, glow: 0.25 },
              at(x, 0.6 - t * 2.2, 0.72 + Math.sin(t * PI * 0.5) * 0.5),
            );
          }
      },
      head,
    );

    // The bulb he always holds, on the handle of a light stick
    const stickHandle = thing(
      stage,
      (clay) => {
        clay.add(
          lathe(
            [
              [0, -1.1],
              [0.2, -1.08],
              [0.23, -0.9],
              [0.2, 0.1],
              [0.3, 0.3],
              [0.34, 0.44],
              [0, 0.44],
            ],
            20,
          ),
          { tint: "#ffffff", gloss: 1 },
        );
        clay.add(
          new TorusGeometry(0.33, 0.05, 6, 24),
          { tint: PINK, glow: 0.9 },
          at(0, 0.42, 0, PI / 2),
        );
        clay.add(
          ball(0.07, 0.1, 0.04, 8, 6),
          { tint: PINK, glow: 0.8 },
          at(0, 0.0, 0.2),
        );
        clay.add(
          new TorusGeometry(0.82, 0.035, 6, 40),
          { tint: CYAN, glow: 1 },
          at(0, 1.2, 0, PI / 2 - 0.3),
        );
        clay.add(
          new TorusGeometry(0.9, 0.03, 6, 40),
          { tint: PINK, glow: 1 },
          at(0, 1.2, 0, PI / 2 + 0.36),
        );
        for (let i = 0; i < 5; i++)
          clay.add(
            limb(
              v3(
                Math.sin((i - 2) * 0.32) * 0.72,
                1.2 + Math.cos((i - 2) * 0.32) * 0.72,
                0,
              ),
              v3(
                Math.sin((i - 2) * 0.32) * 1.04,
                1.2 + Math.cos((i - 2) * 0.32) * 1.04,
                0,
              ),
              0.07,
              0.02,
              6,
            ),
            { tint: "#ffd23f", glow: 0.7 },
          );
      },
      arm,
    );
    stickHandle.position.copy(hand).add(v3(0, -0.3, 0.03));

    // Searchlights from the back of the stage
    const rays = [-1, 1, -0.4, 0.4].map((s, i) => {
      const ray = mesh(
        lathe(
          [
            [0.14, 0],
            [2.0, 15],
          ],
          20,
        ),
        stage.keep(
          beam(
            i % 2 ? CYAN : PINK,
            "return pow(1.0 - vUv.y, 1.6) * vFacing * vFacing * 0.5;",
          ),
        ),
      );
      ray.position.set(s * 8.2, GROUND + 0.4, -5.4);
      ray.renderOrder = 4;
      return ray;
    });
    const rush = pulse(4);
    const tremble = pulse(2);
    let turn = 0.6;
    return {
      taps: [
        {
          at: v3(0, GROUND + 0.8, 6.6),
          r: 2.8,
          say: "꺄아악! 사자 오빠아아! 💖",
          go() {
            cheer.kick();
            stage.notes(v3(0, -2, 6), 10);
            [0, 0.26, 0.52, 0.65, 0.78].forEach((d) => {
              stage.drums(110, d, 0.2);
              stage.drums(6000, d + 0.13, 0.08, true);
            });
          },
        },
        {
          at: v3(-5.1, -2.4, 2.6),
          r: 1.6,
          say: "해태 삼촌이에요. 화재도 막고 서버 과열도 막아요 🔥",
          go() {
            tremble.kick();
            stage.tune([0, 5, 7], 0.14);
          },
        },
        {
          at: v3(-5.3, 1.6, -6.4),
          r: 3.0,
          say: "야간 개장은 좋지만 야근은 싫어요 🌙",
          go: () => stage.tune([0, 2, 5, 7, 9], 0.15),
        },
        {
          at: v3(6.0, 4.0, -7.6),
          r: 2.0,
          say: "남산 자물쇠보다 단단한 비밀번호 쓰세요 🔐",
          go: () => stage.tune([12, 9, 7, 5], 0.12),
        },
        {
          at: moon.position,
          r: 2.6,
          say: "달토끼도 야근 중이에요 🐰",
          go: () => stage.tune([17, 14, 12], 0.2),
        },
        {
          at: v3(-6.2, 0.6, 0.8),
          r: 0.9,
          say: "라면은 3분, 디버깅은 3시간 🍜",
          go: () => stage.steam(v3(-6.2, 1.0, 0.8), 6),
        },
        {
          at: v3(-2.95, 0.8, 1.1),
          r: 0.65,
          say: "얼어 죽어도 아이스 아메리카노 🧊",
          go: () => stage.tune([24, 28, 31], 0.07),
        },
        {
          at: v3(7.3, -1.2, -2.2),
          r: 1.9,
          say: "이모, 떡볶이 2인분이요! 순대도요!",
          go() {
            stage.steam(v3(7.0, -2.0, -1.6), 6);
            rush.kick();
          },
        },
      ],
      tick(time, dt) {
        wild = cheer.tick(dt);
        crowd(time);
        lights(time);
        turn -= dt * (0.3 + rush.tick(dt) * 0.8);
        train.forEach((car, i) => {
          circle(car, 8.25, turn + i * 0.222, GROUND + 0.06);
          car.rotation.y += PI;
          car.scale.setScalar(stage.arrive(1.0 + i * 0.06));
        });
        const shake = tremble.tick(dt);
        beast.scale.setScalar(1.06 * stage.arrive(0.9));
        beast.rotation.z = Math.sin(time * 30) * 0.05 * shake;
        beast.position.y =
          GROUND + 0.02 + Math.abs(Math.sin(time * 9)) * shake * 0.4;
        // Over the lion, or beside the headline by the tower
        if (stage.narrow) moon.position.set(5.7, 8.4, -11);
        else moon.position.set(1.3, 7.2, -11);
        moon.scale.setScalar(stage.arrive(0.6));
        const work = Math.abs(Math.sin(time * 1.6));
        pestle.position.set(0.7 - work * 0.06, -0.1 + work * 0.6, 0.16);
        pestle.rotation.z = -0.12 + work * 0.14;
        rays.forEach((ray, i) => {
          const s = [-1, 1, -0.4, 0.4][i];
          ray.rotation.z = -s * 0.34 + Math.sin(time * 0.7 + i * 1.9) * 0.34;
          ray.rotation.x = -0.14 + Math.sin(time * 0.5 + i) * 0.1;
          (ray.material as ReturnType<typeof beam>).uniforms.uPower.value =
            (0.5 + wild * 0.5) * Math.min(1, stage.arrive(1.6));
        });
      },
    };
  },
};
export default seoul;
