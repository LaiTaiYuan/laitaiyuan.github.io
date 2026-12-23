import { TorusGeometry } from "three";
import type { Matrix4 } from "three";
import { PAINT } from "../paints";
import {
  at,
  ball,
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
  brick,
  circle,
  cord,
  cub,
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
  segment,
  thing,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// Thailand on the evening of the water festival, set in mirror and gold leaf.
// Everybody is wet: an elephant sees to that, and the lion has come prepared.
// Boats sell mangoes on the canal, a tuk-tuk has finally learned to fly.
const GOLD = "#ffb81f";
const PINK = "#ff4f93";
const VIOLET = "#7a3fc4";
const GREEN = "#1f9e6a";
const ORANGE = "#ff7a26";
const BLUE = "#2f7fe0";
const WHITE = "#fff8ec";
const INK = "#231126";
const LEAF = "#3fae4a";
const TITLE =
  '"Pattaya", "Noto Sans Thai", "Noto Sans Thai Looped", Tahoma, sans-serif';

// A tower faced with broken porcelain: ring upon ring, a gold spike on top
function prang(clay: Clay, on: Matrix4, h: number) {
  const r = h * 0.17;
  const rings: [number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const w = r * (1.5 - i * 0.085);
    const y = i * h * 0.052;
    rings.push(
      [w, y],
      [w, y + h * 0.026],
      [w * 0.92, y + h * 0.032],
      [w * 0.92, y + h * 0.052],
    );
  }
  clay.add(
    lathe([[0, 0], ...rings], 16),
    { tint: "#f3e4d4", gloss: 0.7 },
    on.clone(),
  );
  clay.add(
    lathe(
      [
        [r * 0.76, h * 0.46],
        [r * 0.8, h * 0.52],
        [r * 0.74, h * 0.64],
        [r * 0.56, h * 0.76],
        [r * 0.3, h * 0.84],
        [0, h * 0.86],
      ],
      14,
    ),
    { tint: "#fff3e2", to: "#ffe0b0", gloss: 0.7 },
    on.clone(),
  );
  for (let j = 0; j < 6; j++) {
    const y = h * (0.5 + j * 0.055);
    const w = r * [0.82, 0.82, 0.78, 0.7, 0.58, 0.44][j];
    for (let i = 0; i < 12; i++)
      clay.add(
        ball(0.055 * r * 1.5, 0.09 * r * 1.5, 0.05 * r * 1.5, 6, 5),
        { tint: [PINK, GREEN, BLUE, GOLD][(i + j) % 4], gloss: 1 },
        upon(on, Math.sin((i / 12) * TAU) * w, y, Math.cos((i / 12) * TAU) * w),
      );
  }
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 16; i++) {
      if (Math.cos((i / 16) * TAU) < -0.2) continue;
      const w = r * (1.51 - j * 0.085);
      clay.add(
        brick(r * 0.14, h * 0.018, 0.04),
        { tint: [GREEN, PINK, GOLD, BLUE][(i + j) % 4], gloss: 1 },
        upon(
          on,
          Math.sin((i / 16) * TAU) * w,
          j * h * 0.052 + h * 0.014,
          Math.cos((i / 16) * TAU) * w,
          0,
          (i / 16) * TAU,
        ),
      );
    }
  clay.add(
    limb(v3(0, h * 0.84, 0), v3(0, h, 0), r * 0.1, 0.015, 8),
    { tint: GOLD, gloss: 1, glow: 0.2 },
    on.clone(),
  );
  for (let i = 0; i < 3; i++)
    clay.add(
      new TorusGeometry(r * (0.24 - i * 0.05), r * 0.045, 5, 14),
      { tint: GOLD, gloss: 1 },
      upon(on, 0, h * (0.87 + i * 0.035), 0, PI / 2),
    );
}

// Roofs in three layers, flame tips at every end
function sala(clay: Clay, on: Matrix4) {
  clay.add(
    brick(4.6, 0.36, 3.4),
    { tint: "#f3e4d4", gloss: 0.4 },
    upon(on, 0, 0.18, 0),
  );
  for (const x of [-1.9, -0.65, 0.65, 1.9])
    for (const z of [-1.2, 1.2]) {
      clay.add(
        limb(v3(x, 0.3, z), v3(x, 2.7, z), 0.15, 0.12, 8),
        { tint: "#c9302c", gloss: 0.7 },
        on.clone(),
      );
      clay.add(
        drum(0.2, 0.16, 8),
        { tint: GOLD, gloss: 1 },
        upon(on, x, 2.5, z),
      );
    }
  clay.add(
    brick(3.6, 1.9, 1.5),
    { tint: "#fff0dc", glow: 0.18 },
    upon(on, 0, 1.3, -0.3),
  );
  for (const x of [-1.2, 0, 1.2])
    clay.add(
      plate(
        polygon([
          [-0.32, 0],
          [0.32, 0],
          [0.32, 1.1],
          [0, 1.6],
          [-0.32, 1.1],
        ]),
        0.08,
        0.01,
      ),
      { tint: "#ffc765", glow: 0.7 },
      upon(on, x, 0.4, 0.5),
    );
  [
    [5.4, 3.7, 2.5, 1.5],
    [4.3, 2.9, 3.1, 1.7],
    [3.2, 2.1, 3.8, 1.8],
  ].forEach(([w, d, y, h], k) => {
    const slope = Math.hypot(d / 2, h);
    const lean = Math.atan2(h, d / 2);
    for (const s of [-1, 1]) {
      const m = upon(on, 0, y + h / 2, (d / 4) * s, lean * s);
      clay.add(
        brick(w, 0.1, slope),
        { tint: k % 2 ? "#1f8f5f" : "#e8641f", gloss: 0.7 },
        m.clone(),
      );
      clay.add(
        brick(w * 0.86, 0.12, slope * 0.8),
        { tint: k % 2 ? "#e8641f" : "#1f8f5f", gloss: 0.7 },
        upon(m, 0, 0.02, 0),
      );
      for (const e of [-1, 1]) {
        clay.add(
          limb(
            v3((w / 2) * e, y + 0.06, (d / 2) * s),
            v3((w / 2) * e, y + h + 0.06, 0),
            0.075,
            0.075,
            6,
          ),
          { tint: GOLD, gloss: 1 },
          on.clone(),
        );
        clay.add(
          cord(
            [
              [(w / 2) * e, y + 0.1, (d / 2) * s],
              [(w / 2 + 0.1) * e, y + 0.04, (d / 2 + 0.24) * s],
              [(w / 2 + 0.16) * e, y + 0.3, (d / 2 + 0.36) * s],
            ],
            (t) => 0.075 * (1 - t * 0.85),
            7,
            5,
          ).applyMatrix4(on),
          { tint: GOLD, gloss: 1 },
        );
      }
    }
    for (const e of [-1, 1])
      clay.add(
        cord(
          [
            [(w / 2) * e, y + h, 0],
            [(w / 2 + 0.24) * e, y + h + 0.28, 0],
            [(w / 2 + 0.12) * e, y + h + 0.62, 0],
            [(w / 2 + 0.34) * e, y + h + 0.95, 0],
          ],
          (t) => 0.085 * (1 - t * 0.85),
          10,
          5,
        ).applyMatrix4(on),
        { tint: GOLD, gloss: 1 },
      );
  });
}

const flower = (
  clay: Clay,
  on: Matrix4,
  r: number,
  tint: string,
  mid = GOLD,
) => {
  for (let i = 0; i < 5; i++)
    clay.add(
      ball(r * 0.36, r * 0.12, r * 0.58, 8, 5),
      { tint, gloss: 0.3 },
      upon(
        on,
        Math.sin(i * 1.257) * r * 0.5,
        0,
        Math.cos(i * 1.257) * r * 0.5,
        0,
        i * 1.257,
        0,
      ).multiply(at(0, 0, 0, -0.36)),
    );
  clay.add(
    ball(r * 0.2, r * 0.2, r * 0.2, 7, 5),
    { tint: mid, gloss: 0.4 },
    upon(on, 0, r * 0.06, 0),
  );
};

const thailand: Country = {
  look: {
    fog: "#2a0f3a",
    key: [1.14, 0.92, 0.72],
    sky: [0.62, 0.42, 0.72],
    ground: [0.52, 0.16, 0.34],
    rim: [1.3, 0.5, 0.36],
    dye: {
      [PAINT.desk]: "#c96a2a",
      [PAINT.deskSide]: "#ffb81f",
      [PAINT.deskLeg]: "#a8461f",
      [PAINT.deskFoot]: "#ffb81f",
      [PAINT.chair]: "#1f9e6a",
      [PAINT.shirt]: "#ff4f93",
      [PAINT.denim]: "#2f7fe0",
      [PAINT.denimDeep]: "#1f5fb8",
      [PAINT.cuff]: "#ffffff",
      [PAINT.button]: "#ffffff",
      [PAINT.band]: "#1fb8c4",
      [PAINT.cups]: "#ff4f93",
      [PAINT.lamp]: "#7a3fc4",
      [PAINT.lampLight]: "#b98af0",
      [PAINT.lampBase]: "#54288f",
      [PAINT.machine]: "#fff3e2",
      [PAINT.keyboard]: "#1fb8c4",
      "#7cc46a": "#b98af0",
      "#0a47d8": "#7a3fc4",
      "#062fa0": "#54288f",
      "#2e8bff": "#1fb8c4",
      "#7db8ff": "#ffc0dc",
    },
    // Mirror mosaic: what is gold or glazed is laid in little squares, each at
    // its own angle, and they flash in turn. The lion's shirt is all flowers.
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 q = flatten(vP, vO);
        vec3 c = color;
        c = mix(c, tint * vec3(0.5, 0.3, 0.74), smoothstep(0.5, 0.04, key) * 0.5);
        c = c * 1.04 + vec3(0.34, 0.09, 0.05) * edge * edge * 0.5;
        #if defined(FACE) || defined(PICTURE)
        return c;
        #endif
        // Hot pink is cotton with frangipani on it
        float cloth = step(0.8, tint.r) * step(tint.g, 0.14) * smoothstep(0.2, 0.3, tint.b) * step(tint.b, 0.45);
        vec2 g = q * 2.1; g.x += 0.5 * mod(floor(g.y), 2.0);
        vec2 f = fract(g) - 0.5;
        float a = atan(f.y, f.x) + hash(floor(g)) * 6.28, r = length(f);
        float petal = smoothstep(0.03, -0.02, r - 0.2 - 0.2 * pow(abs(cos(a * 2.5)), 0.7));
        c = mix(c, mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.7, 0.05), smoothstep(0.2, 0.06, r)) * (0.4 + key * 0.7), petal * cloth);
        float glaze = smoothstep(0.62, 0.95, vCoat.x) * (1.0 - cloth);
        vec2 m = q * 7.0;
        vec2 id = floor(m), in1 = abs(fract(m) - 0.5);
        vec2 tip = hash2(id + 5.0) - 0.5;
        vec3 bent = normalize(n + vec3(tip, 0.0) * 0.7);
        float hit = pow(clamp(dot(reflect(-v, bent), normalize(vec3(-0.4, 0.66, 0.64))), 0.0, 1.0), 7.0);
        float wink = pow(0.5 + 0.5 * sin(uClock * 1.6 + hash(id) * 40.0), 22.0);
        float near = fwidth(m.x) + fwidth(m.y);
        float lay = glaze * smoothstep(0.9, 0.25, near);
        c = mix(c, c * (0.7 + 0.62 * hash(id + 9.0)) + vec3(1.0, 0.84, 0.6) * (hit * 0.55 + wink * 0.7), lay * 0.7);
        c = mix(c, c * 0.42, lay * smoothstep(0.42, 0.48, max(in1.x, in1.y)) * 0.8);
        return c;
      }`,
  },
  sky: {
    // The last of the light over the river; a lattice of gold flowers above
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = mix(vec3(0.44, 0.1, 0.2), vec3(0.27, 0.075, 0.3), smoothstep(-0.36, -0.04, p.y));
        c = mix(c, vec3(0.11, 0.05, 0.22), smoothstep(-0.06, 0.34, p.y));
        c += vec3(0.34, 0.11, 0.02) * exp(-pow((p.y + 0.3) * 9.0, 2.0)) * (0.7 + 0.3 * sin(p.x * 3.0 + t));
        c += (a * 0.1 + 0.02) * cloud(p, vec2(-0.4, 0.16), 0.3) + b * 0.1 * cloud(p, vec2(0.42, 0.0), 0.3);
        // Four-petalled flowers in a net
        vec2 q = p * 11.0; q = vec2(q.x + q.y, q.x - q.y) * 0.7071;
        vec2 f = fract(q) - 0.5; vec2 id = floor(q);
        float r = length(f), turn = atan(f.y, f.x);
        float px = 0.05;
        float petal = smoothstep(px, -px, abs(r - 0.16 - 0.12 * abs(cos(turn * 2.0))) - 0.008);
        float net = smoothstep(px, -px, min(abs(abs(f.x) - 0.5), abs(abs(f.y) - 0.5)) - 0.004) * smoothstep(0.1, 0.2, min(abs(f.x), abs(f.y)) + 0.1);
        float heart = smoothstep(px, -px, r - 0.045);
        float glow = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * 6.0 + hash(id) * 30.0), 4.0);
        c += vec3(0.95, 0.58, 0.18) * (petal * 0.8 + net * 0.35 + heart) * glow * 0.13 * smoothstep(-0.16, 0.24, p.y);
        // Roofs and towers across the river, and their light in it
        float x = p.x * 13.0;
        float cell = floor(x), u = abs(fract(x) - 0.5);
        float kind = hash(vec2(cell, 3.0));
        float tower = kind > 0.6 ? 0.13 * pow(1.0 - min(1.0, u * 3.4), 2.4) + 0.035 * step(u, 0.3) : 0.075 * max(0.0, 1.0 - u * 2.3) + 0.03 * step(u, 0.16) * max(0.0, 1.0 - u * 6.0);
        float shore = -0.29 + tower * (0.42 + kind * 0.4);
        c = mix(c, vec3(0.13, 0.035, 0.13), smoothstep(0.002, -0.002, p.y - shore));
        float w = -0.292 - p.y;
        float wave = sin(p.y * 460.0 + sin(p.x * 30.0 + t * 9.0) * 2.0) * 0.5 + 0.5;
        c += vec3(0.7, 0.26, 0.1) * wave * smoothstep(0.0, 0.02, w) * exp(-w * 9.0) * pow(0.5 + 0.5 * sin(p.x * 44.0), 3.0) * 0.36;
        return c;
      }`,
    stars: ["#ffe6b0", "#ffd0e4", "#ffffff", "#ffc46a", "#e6c8ff"],
    specks: {
      amount: 40,
      size: [14, 40],
      palette: ["#ffb43a", "#ff9a2e", "#ffc85a", "#ff8a3a"],
      fall: -20,
      sway: 14,
      // Paper balloons with a flame inside, let go by the river
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float a = seed * -40.0;
          q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
          q.x += q.y * sin(t * 0.7 + seed * 20.0) * 0.08;
          float wide = mix(0.27, 0.36, smoothstep(-0.5, 0.3, q.y));
          float body = smoothstep(0.03, -0.03, max(abs(q.x) - wide * sqrt(max(0.0, 1.0 - pow(max(0.0, q.y - 0.1) / 0.42, 2.0))), abs(q.y) - 0.52));
          float fire = exp(-dot(q - vec2(0.0, -0.44), q - vec2(0.0, -0.44)) * 9.0);
          float flick = 0.86 + 0.14 * sin(t * 9.0 + seed * 60.0);
          vec3 c = mix(tint * 0.72, vec3(1.0, 0.95, 0.72), fire * flick);
          float halo = exp(-length(q) * 3.4) * 0.3 * flick;
          return vec4(mix(tint, c, body), max(body * 0.94, halo));
        }`,
    },
  },
  haze: 0.7,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "marimba",
  // For the ranat: runs up and down five notes
  song: [
    [7, 0.5],
    [9, 0.5],
    [12, 0.5],
    [14, 0.5],
    [16, 1],
    [14, 0.5],
    [12, 0.5],
    [9, 0.5],
    [12, 0.5],
    [7, 1],
    [4, 0.5],
    [7, 0.5],
    [9, 0.5],
    [7, 0.5],
    [4, 0.5],
    [2, 0.5],
    [0, 1],
    [2, 0.5],
    [4, 0.5],
    [7, 0.5],
    [4, 0.5],
    [2, 1],
    [0, 1],
  ],
  beat: 0.26,
  gate(clay) {
    // A garland: jasmine, roses, marigold tassels
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU;
      const rose = i % 16 < 3;
      clay.add(
        ball(rose ? 0.15 : 0.1, rose ? 0.15 : 0.1, rose ? 0.15 : 0.1, 8, 6),
        { tint: rose ? "#e8264f" : WHITE, gloss: 0.3 },
        at(Math.cos(a) * 1.12, Math.sin(a) * 1.12, (i % 2) * 0.06),
      );
      if (!rose)
        clay.add(
          ball(0.08, 0.08, 0.08, 7, 5),
          { tint: WHITE, gloss: 0.3 },
          at(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0),
        );
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.3;
      flower(
        clay,
        at(Math.cos(a) * 1.36, Math.sin(a) * 1.36, 0.1, PI / 2, 0, 0),
        0.24,
        [ORANGE, PINK, "#ffd23a"][i % 3],
      );
    }
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const set = new Clay();
    const y = GROUND;
    island(set, {
      top: { tint: "#f0c08a", gloss: 0.3 },
      rim: { tint: GOLD, gloss: 0.9 },
      under: { tint: "#7a3a4a", to: "#d98a5a", gloss: 0.1 },
      seed: 23,
    });
    // A canal around a square of patterned stone
    lane(set, 8.1, 1.9, { tint: "#1f8f9e", gloss: 0.5 }, y + 0.03);
    for (const r of [7.08, 9.08])
      set.add(
        new TorusGeometry(r, 0.09, 5, 90),
        { tint: "#f7dcb0", gloss: 0.3 },
        at(0, y + 0.05, 0, PI / 2),
      );
    for (let i = 0; i < 3; i++)
      set.add(
        drum(5.2 - i * 1.5, 0.04, 48, 0),
        { tint: ["#d9582a", "#ffd58a", "#d9582a"][i], gloss: 0.3 },
        at(0, y + i * 0.012, 0.8),
      );
    for (let i = 0; i < 16; i++)
      set.add(
        plate(
          polygon([
            [0, -0.62],
            [0.32, 0],
            [0, 0.62],
            [-0.32, 0],
          ]),
          0.03,
          0,
        ),
        { tint: i % 2 ? GREEN : GOLD, gloss: 0.5 },
        at(
          Math.cos((i / 16) * TAU) * 4.42,
          y + 0.07,
          0.8 + Math.sin((i / 16) * TAU) * 4.42,
          -PI / 2,
          0,
          PI / 2 - (i / 16) * TAU,
        ),
      );
    along(8.1, 26, (on, i) => {
      if (i % 3 === 2) return;
      set.add(
        ball(0.32, 0.03, 0.32, 10, 4),
        { tint: LEAF, gloss: 0.4 },
        upon(on, ((i * 7) % 5) * 0.16 - 0.3, 0.02, 0),
      );
      if (i % 3 === 0)
        flower(set, upon(on, 0.3, 0.12, 0.2), 0.3, i % 2 ? PINK : "#ffc0dc");
    });

    // The river front: a hall, three towers, palms
    set.from(-6.2, y, -6.4, 0.45);
    sala(set, place(-6.0, -6.0, 0.34, 1.08));
    [
      [5.6, -7.4, 9.6],
      [2.6, -8.4, 5.6],
      [8.4, -5.2, 5.0],
    ].forEach(([x, z, h], i) => {
      set.from(x, y, z, 0.5 + i * 0.1);
      prang(set, place(x, z), h);
    });
    set.from(-9.4, y, -2.4, 0.8);
    palm(set, place(-8.9, -2.6, 0.3), {
      h: 6.4,
      lean: 0.7,
      leaf: "#2f9e4f",
      tip: "#c9d94a",
      fruit: "#8fbf3a",
    });
    set.from(9.2, y, -1.0, 0.85);
    palm(set, place(9.0, -2.6, 0.2), {
      h: 5.2,
      lean: 0.8,
      leaf: "#2f9e4f",
      tip: "#c9d94a",
    });

    // Fried noodles under a parasol
    const cart = place(6.9, -0.6, -0.5, 0.92);
    set.from(6.9, y, -0.6, 0.9);
    set.add(
      brick(2.4, 1.0, 1.1),
      { tint: "#1fb8c4", gloss: 0.4 },
      upon(cart, 0, 0.95, 0),
    );
    set.add(
      brick(2.6, 0.12, 1.3),
      { tint: "#e6ebf0", gloss: 0.5 },
      upon(cart, 0, 1.5, 0),
    );
    for (const x of [-0.8, 0.8])
      set.add(
        new TorusGeometry(0.38, 0.09, 6, 18),
        INK,
        upon(cart, x, 0.42, 0.6),
      );
    set.add(
      lathe(
        [
          [0, 0],
          [0.4, 0.05],
          [0.66, 0.26],
          [0.62, 0.27],
          [0, 0.12],
        ],
        20,
      ),
      { tint: "#3a3a48", gloss: 0.5 },
      upon(cart, 0.5, 1.56, 0),
    );
    for (let i = 0; i < 12; i++)
      set.add(
        cord(
          loop(6, (a) => [
            0.5 + Math.cos(a) * (0.16 + (i % 4) * 0.08),
            1.74 + (i % 3) * 0.05,
            Math.sin(a) * (0.12 + (i % 3) * 0.09),
          ]),
          0.032,
          18,
          4,
          true,
        ).applyMatrix4(cart),
        { tint: i % 3 ? "#f0a04a" : "#ffc56a", gloss: 0.4 },
      );
    set.add(
      limb(v3(-0.9, 1.5, -0.3), v3(-0.9, 4.0, -0.3), 0.05, 0.05, 6),
      WHITE,
      cart.clone(),
    );
    for (let i = 0; i < 10; i++)
      set.add(
        segment(
          [
            [1.8, -0.02],
            [1.76, 0.1],
            [0.9, 0.52],
            [0.04, 0.72],
          ],
          (i / 10) * TAU,
          TAU / 10,
          3,
        ),
        { tint: [PINK, WHITE, "#ffd23a", WHITE][i % 4], gloss: 0.4 },
        upon(cart, -0.9, 3.5, -0.3, 0.12),
      );

    // The cousin at the gate, mane of flames
    set.from(4.9, y, 3.4, 1.0);
    const singha = place(4.9, 3.5, -0.36, 0.98, y + 0.05);
    const face = guardian(set, singha, {
      fur: "#fff3dc",
      mane: "#ffae1f",
      muzzle: "#ffe0ea",
      base: "#c9302c",
      phones: "#1fb8c4",
      gloss: 0.5,
    });
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.44;
      set.add(
        cord(
          [
            [Math.sin(a) * 0.5, Math.cos(a) * 0.5 + 0.1, -0.02],
            [Math.sin(a) * 0.86, Math.cos(a) * 0.9 + 0.1, -0.04],
            [Math.sin(a) * 0.86 - 0.08, Math.cos(a) * 1.34 + 0.14, 0],
            [Math.sin(a) * 1.04, Math.cos(a) * 1.6 + 0.12, 0],
          ],
          (t) => 0.13 * (1 - t * 0.9),
          10,
          6,
        ).applyMatrix4(face),
        { tint: i % 2 ? "#e8264f" : GOLD, gloss: 0.9 },
      );
    }

    // On the desk: the king of fruit, mango on sticky rice, tea the colour of a
    // sunset, a mortar
    set.from(-6.2, 0, 0.8, 0.7);
    set.add(
      ball(0.78, 0.74, 0.7, 16, 12),
      { tint: "#a8a83a", gloss: 0.15 },
      at(-6.15, 0.74, 0.8),
    );
    for (let i = 0; i < 96; i++) {
      const v = 1 - ((i + 0.5) / 96) * 2;
      const a = i * 2.39996;
      const s = Math.sqrt(1 - v * v);
      const d = v3(Math.cos(a) * s, v, Math.sin(a) * s);
      set.add(
        limb(
          v3(-6.15 + d.x * 0.72, 0.74 + d.y * 0.68, 0.8 + d.z * 0.64),
          v3(-6.15 + d.x * 0.98, 0.74 + d.y * 0.94, 0.8 + d.z * 0.9),
          0.1,
          0.012,
          5,
        ),
        { tint: "#8f9a2e", to: "#e0d86a", gloss: 0.15 },
      );
    }
    set.add(
      limb(v3(-6.15, 1.44, 0.8), v3(-6.05, 1.9, 0.8), 0.09, 0.11, 7),
      "#7a5a2a",
    );
    set.from(-4.4, 0, 1.0, 0.66);
    const dish = at(-4.45, 0, 1.0);
    set.add(
      lathe(
        [
          [0, 0.02],
          [0.5, 0.02],
          [0.92, 0.12],
          [0.9, 0.16],
          [0, 0.08],
        ],
        28,
      ),
      { tint: "#ffffff", gloss: 0.5 },
      dish.clone(),
    );
    set.add(
      ball(0.72, 0.03, 0.42, 16, 5),
      { tint: LEAF, gloss: 0.4 },
      upon(dish, 0, 0.13, 0, 0, 0.5),
    );
    set.add(
      ball(0.36, 0.26, 0.32, 14, 9),
      { tint: WHITE, gloss: 0.4 },
      upon(dish, -0.3, 0.26, -0.02),
    );
    for (let i = 0; i < 16; i++)
      set.add(
        ball(0.028, 0.022, 0.028, 5, 4),
        "#ffd23a",
        upon(
          dish,
          -0.3 + Math.cos(i * 2.4) * 0.05 * Math.sqrt(i),
          0.52 - i * 0.006,
          -0.02 + Math.sin(i * 2.4) * 0.05 * Math.sqrt(i),
        ),
      );
    for (let i = 0; i < 6; i++)
      set.add(
        ball(0.13, 0.12, 0.34, 9, 7),
        { tint: "#ffb81a", to: "#ffd84a", gloss: 0.5 },
        upon(
          dish,
          0.12 + i * 0.12,
          0.24 + i * 0.012,
          0.02 - i * 0.03,
          0.1,
          0.3,
          -0.5,
        ),
      );
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0.02],
          [0.3, 0.02],
          [0.42, 1.12],
          [0, 1.12],
        ],
        22,
      ),
      { tint: "#ff7a26", to: "#ffb06a", gloss: 0.6 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0.395, 0.86],
          [0.43, 1.16],
          [0, 1.18],
        ],
        22,
      ),
      { tint: "#fff3e2", gloss: 0.5 },
      at(-2.95, 0, 1.1),
    );
    for (let i = 0; i < 5; i++)
      set.add(
        box(0.2, 0.2, 0.2, 0.04),
        { tint: "#ffd9b0", gloss: 0.6 },
        at(
          -2.95 + Math.cos(i * 1.26) * 0.18,
          1.18,
          1.1 + Math.sin(i * 1.26) * 0.18,
          i,
          i * 0.7,
          0,
        ),
      );
    set.add(
      limb(v3(-2.9, 0.9, 1.1), v3(-2.66, 1.86, 1.0), 0.045, 0.045, 7),
      PINK,
    );
    set.from(6.6, 0, 1.1, 1.05);
    set.add(
      lathe(
        [
          [0, 0],
          [0.36, 0],
          [0.3, 0.1],
          [0.62, 0.7],
          [0.56, 0.74],
          [0, 0.42],
        ],
        22,
      ),
      { tint: "#a8623a", gloss: 0.4 },
      at(6.6, 0, 1.1),
    );
    for (let i = 0; i < 30; i++)
      set.add(
        brick(0.05, 0.05, 0.5),
        ["#c9e08a", "#e8f0b0", "#ff8a3a"][i % 3],
        at(
          6.6 + Math.cos(i * 2.4) * 0.26,
          0.6 + (i % 5) * 0.035,
          1.1 + Math.sin(i * 2.4) * 0.26,
          (i % 3) * 0.3 - 0.3,
          i * 1.3,
          0,
        ),
      );
    for (let i = 0; i < 3; i++)
      set.add(
        cord(
          [
            [6.4 + i * 0.16, 0.82, 1.1],
            [6.5 + i * 0.16, 0.92, 1.24],
            [6.42 + i * 0.16, 0.86, 1.4],
          ],
          (t) => 0.055 * (1 - t * 0.7),
          7,
          5,
        ),
        { tint: "#e8264f", gloss: 0.6 },
      );
    set.add(limb(v3(6.76, 0.6, 1.0), v3(7.24, 1.62, 0.74), 0.13, 0.09, 9), {
      tint: "#c98a4a",
      gloss: 0.4,
    });

    // A Siamese cat keeps the screen warm
    set.from(-3.0, 3.0, -0.95, 0.95);
    const cat = at(-3.0, 3.04, -0.95);
    set.add(
      ball(0.56, 0.26, 0.28, 14, 9),
      { tint: "#f7e6cf", gloss: 0.2 },
      upon(cat, 0.06, 0.24, 0),
    );
    set.add(
      ball(0.24, 0.22, 0.22, 12, 9),
      { tint: "#5a3a34", gloss: 0.2 },
      upon(cat, -0.5, 0.34, 0.14),
    );
    for (const s of [-1, 1]) {
      set.add(
        lathe(
          [
            [0.1, 0],
            [0, 0.2],
          ],
          5,
        ),
        "#3f2723",
        upon(cat, -0.5 + 0.14 * s, 0.5, 0.12, 0, 0, -0.24 * s),
      );
      set.add(
        ball(0.05, 0.055, 0.03, 8, 6),
        { tint: "#4fb8ff", glow: 0.5 },
        upon(cat, -0.5 + 0.09 * s, 0.37, 0.33),
      );
    }
    set.add(
      cord(
        [
          [0.56, 0.2, 0],
          [0.86, 0.0, 0.16],
          [0.8, -0.44, 0.3],
          [0.94, -0.72, 0.3],
        ],
        0.055,
        12,
        6,
      ).applyMatrix4(cat),
      "#4a302b",
    );
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [400, 110],
        size: [2.5, 0.7],
        on: upon(cart, 0.1, 1.0, 0.57),
        glow: 0.4,
        draw(c, w, h) {
          c.fillStyle = "#ffd23a";
          c.fillRect(0, 0, w, h);
          write(
            c,
            "ผัดไทยเจ้าสิงโต",
            w / 2,
            h / 2 + 4,
            70,
            w - 30,
            "#b01747",
            TITLE,
            400,
          );
        },
      },
      {
        px: [420, 96],
        size: [2.8, 0.64],
        on: at(0, -0.34, 1.94),
        glow: 0.4,
        draw(c, w, h) {
          c.fillStyle = "#3a1454";
          c.fillRect(0, 0, w, h);
          write(
            c,
            "Error 555: ขำไม่หยุด",
            w / 2,
            h / 2 + 3,
            52,
            w - 30,
            "#ffd23a",
            TITLE,
            400,
          );
        },
      },
    ]);

    // An elephant with a mission
    const elephant = thing(stage, (clay) => {
      const skin = { tint: "#a99ab8", gloss: 0.25 };
      clay.add(ball(1.0, 0.92, 1.2, 18, 13), skin, at(0, 1.5, -0.4));
      for (const [x, z] of [
        [-0.55, 0.25],
        [0.55, 0.25],
        [-0.55, -1.0],
        [0.55, -1.0],
      ]) {
        clay.add(limb(v3(x, 1.3, z), v3(x, 0.2, z), 0.36, 0.33, 10), skin);
        for (let i = -1; i <= 1; i++)
          clay.add(
            ball(0.1, 0.1, 0.06, 7, 5),
            WHITE,
            at(x + i * 0.17, 0.12, z + 0.3),
          );
      }
      clay.add(ball(0.74, 0.74, 0.68, 16, 12), skin, at(0, 2.2, 0.72));
      for (const s of [-1, 1]) {
        clay.add(
          ball(0.1, 0.12, 0.07, 9, 7),
          { tint: "#ffffff", glow: 0.2 },
          at(0.36 * s, 2.34, 1.28),
        );
        clay.add(
          ball(0.055, 0.075, 0.04, 7, 6),
          { tint: INK, gloss: 0.6 },
          at(0.35 * s, 2.34, 1.345),
        );
        clay.add(
          cord(
            [
              [0.3 * s, 1.86, 1.2],
              [0.36 * s, 1.66, 1.56],
              [0.32 * s, 1.8, 1.86],
            ],
            (t) => 0.09 * (1 - t * 0.8),
            8,
            6,
          ),
          { tint: WHITE, gloss: 0.6 },
        );
      }
      clay.add(
        cord(
          [
            [0, 2.1, 1.3],
            [0, 1.7, 1.75],
            [0, 1.9, 2.2],
            [0, 2.6, 2.3],
            [0, 3.05, 2.05],
          ],
          (t) => 0.27 - t * 0.13,
          22,
          9,
        ),
        skin,
      );
      clay.add(
        cord(
          [
            [0, 1.8, -1.5],
            [0.1, 1.2, -1.75],
            [0, 0.8, -1.7],
          ],
          0.05,
          8,
          5,
        ),
        skin,
      );
      // Dressed for the day
      clay.add(
        ball(1.04, 0.6, 0.72, 16, 9),
        { tint: "#c9302c", gloss: 0.6 },
        at(0, 1.92, -0.4),
      );
      for (let i = 0; i < 13; i++)
        clay.add(
          ball(0.07, 0.07, 0.07, 6, 5),
          { tint: GOLD, gloss: 1 },
          at(
            1.05 * Math.sin((i / 12 - 0.5) * 2.7),
            1.62 + 0.24 * Math.cos((i / 12 - 0.5) * 2.7),
            0.26,
          ),
        );
      clay.add(
        plate(
          polygon([
            [-0.34, 0.24],
            [0.34, 0.24],
            [0, -0.5],
          ]),
          0.06,
          0.02,
        ),
        { tint: GOLD, gloss: 1 },
        at(0, 2.66, 1.24, -0.5),
      );
      for (let i = 0; i < 11; i++)
        clay.add(
          ball(0.11, 0.11, 0.11, 7, 5),
          i % 3 ? WHITE : "#e8264f",
          at(
            0.7 * Math.sin((i / 10 - 0.5) * 3),
            1.62 - 0.3 * Math.cos((i / 10 - 0.5) * 3),
            1.2 - Math.abs(i / 10 - 0.5) * 0.5,
          ),
        );
      cub(clay, at(0, 2.42, -0.34, 0, 0, 0, 0.78), {
        shirt: "#ffd23a",
        phones: PINK,
        legs: BLUE,
        arms: [
          [0.4, 0.98, 0.26],
          [-0.4, 0.98, 0.26],
        ],
      });
    });
    const ears = [-1, 1].map((s) => {
      const node = thing(
        stage,
        (clay) => {
          clay.add(
            ball(0.62, 0.7, 0.09, 14, 10),
            { tint: "#a99ab8", gloss: 0.25 },
            at(0.5 * s, -0.06, 0),
          );
          clay.add(
            ball(0.46, 0.54, 0.05, 12, 8),
            { tint: "#f0a8c0", gloss: 0.2 },
            at(0.5 * s, -0.06, 0.07),
          );
        },
        elephant,
      );
      node.position.set(0.6 * s, 2.36, 0.7);
      return { node, s };
    });
    const post = v3(-5.1, y + 0.06, 3.0);
    elephant.position.copy(post);

    // Boats: one full of fruit, one with a cook
    const boats = [0, 1, 2].map((k) =>
      thing(stage, (clay) => {
        clay.add(
          ball(0.42, 0.26, 1.35, 12, 8),
          { tint: ["#a8623a", "#8a4a2a", "#c98a4a"][k], gloss: 0.3 },
          at(0, 0.1, 0),
        );
        clay.add(ball(0.34, 0.12, 1.14, 12, 6), "#5a2f1c", at(0, 0.29, 0));
        for (const s of [-1, 1])
          clay.add(
            limb(v3(0, 0.2, 1.15 * s), v3(0, 0.6, 1.6 * s), 0.12, 0.03, 6),
            { tint: "#a8623a", gloss: 0.3 },
          );
        cub(clay, at(0, 0.2, -0.72, 0, 0, 0, 0.72), {
          shirt: [BLUE, PINK, GREEN][k],
          phones: GOLD,
          arms: [
            [0.44, 0.6, 0.2],
            [-0.3, 0.6, 0.3],
          ],
        });
        clay.add(
          lathe(
            [
              [0.42, 0],
              [0.4, 0.1],
              [0.24, 0.16],
              [0.22, 0.36],
              [0, 0.38],
            ],
            14,
          ),
          { tint: "#e9cf94", gloss: 0.2 },
          at(0, 1.26, -0.7),
        );
        clay.add(
          limb(v3(0.34, 1.0, -0.6), v3(0.72, -0.1, -0.4), 0.03, 0.03, 5),
          "#8a4a2a",
        );
        for (let i = 0; i < 16; i++)
          clay.add(
            ball(0.13, 0.12, 0.13, 8, 6),
            {
              tint: [
                ["#ffb81a", "#e8264f", LEAF],
                [LEAF, "#ffd23a", "#ff7a26"],
                [PINK, WHITE, VIOLET],
              ][k][i % 3],
              gloss: 0.4,
            },
            at(
              ((i % 3) - 1) * 0.2,
              0.42 + Math.floor(i / 9) * 0.16,
              -0.1 + ((i * 5) % 9) * 0.12,
            ),
          );
      }),
    );

    // The tuk-tuk took off at Songkran and has not come down since
    const tuktuk = thing(stage, (clay) => {
      const paint = { tint: BLUE, gloss: 0.6 };
      clay.add(box(1.3, 0.62, 1.5, 0.16), paint, at(0, 0.62, -0.5));
      clay.add(box(0.8, 0.66, 0.9, 0.2), paint, at(0, 0.62, 0.62));
      clay.add(
        brick(1.34, 0.1, 1.52),
        { tint: "#ffd23a", gloss: 0.6 },
        at(0, 0.74, -0.5),
      );
      clay.add(
        box(1.42, 0.12, 2.1, 0.05),
        { tint: "#ffd23a", gloss: 0.6 },
        at(0, 2.0, -0.2),
      );
      for (let i = 0; i < 9; i++)
        clay.add(
          ball(0.09, 0.12, 0.03, 6, 5),
          i % 2 ? PINK : "#ffd23a",
          at(i * 0.165 - 0.66, 1.88, 0.86),
        );
      for (const [x, z] of [
        [-0.6, 0.76],
        [0.6, 0.76],
        [-0.6, -1.16],
        [0.6, -1.16],
      ])
        clay.add(limb(v3(x, 0.8, z), v3(x, 1.96, z), 0.04, 0.04, 6), "#e6ebf0");
      clay.add(
        brick(1.1, 0.6, 0.12),
        { tint: "#c9302c", gloss: 0.4 },
        at(0, 1.2, -1.1),
      );
      for (const [x, z] of [
        [0, 1.0],
        [-0.62, -0.8],
        [0.62, -0.8],
      ])
        clay.add(
          new TorusGeometry(0.24, 0.1, 7, 16),
          INK,
          at(x, 0.26, z, 0, PI / 2),
        );
      clay.add(
        ball(0.16, 0.16, 0.1, 10, 8),
        { tint: "#fff3c0", glow: 1 },
        at(0, 0.84, 1.1),
      );
      cub(clay, at(0, 0.64, 0.1, 0, 0, 0, 0.78), {
        shirt: WHITE,
        phones: "#e8264f",
        arms: [
          [0.3, 0.66, 0.44],
          [-0.3, 0.66, 0.44],
        ],
      });
      cub(clay, at(0.3, 0.72, -0.72, 0, 0, 0, 0.7), {
        shirt: PINK,
        phones: GOLD,
        arms: [
          [0.4, 1.3, 0.1],
          [-0.34, 0.6, 0.2],
        ],
      });
      for (const s of [-1, 1]) {
        clay.add(
          plate(
            polygon([
              [0, 0],
              [1.25, 0.34],
              [1.3, 0.14],
              [0.96, 0.02],
              [1.02, -0.12],
              [0, -0.26],
            ]),
            0.06,
            0.02,
          ),
          { tint: GOLD, gloss: 1 },
          at(0.62 * s, 0.86, -0.3, 0, s > 0 ? 0 : PI, 0),
        );
        clay.add(
          lathe(
            [
              [0.14, 0],
              [0.2, -0.28],
              [0, -0.2],
            ],
            12,
          ),
          { tint: "#e6ebf0", gloss: 0.6 },
          at(0.4 * s, 0.5, -1.3, 1.2),
        );
        clay.add(
          lathe(
            [
              [0.13, 0],
              [0, -0.66],
            ],
            10,
          ),
          { tint: "#ffd23a", glow: 1 },
          at(0.4 * s, 0.4, -1.52, 1.4),
        );
      }
    });

    // A crown of flowers, goggles, a garland, chalk on the cheeks
    thing(
      stage,
      (clay) => {
        for (let i = 0; i < 15; i++) {
          const a = -2.0 + (i / 14) * 4.0;
          const m = at(
            Math.sin(a) * 1.38,
            1.24 + Math.cos(a) * 0.1,
            Math.cos(a) * 1.02 - 0.06,
            0,
            a,
            0,
          ).multiply(at(0, 0, 0, PI / 2 - 0.5));
          if (i % 2)
            flower(
              clay,
              m,
              0.36 + (i % 3) * 0.05,
              [WHITE, PINK, "#ffd23a", "#c98aff"][(i >> 1) % 4],
              i % 4 === 1 ? GOLD : "#ff7a26",
            );
          else
            clay.add(
              ball(0.14, 0.06, 0.34, 8, 5),
              { tint: LEAF, gloss: 0.3 },
              m,
            );
        }
        for (const s of [-1, 1]) {
          clay.add(
            new TorusGeometry(0.33, 0.085, 8, 24),
            { tint: "#1fb8c4", gloss: 0.6 },
            at(0.4 * s, 0.86, 1.13, -0.5, 0.24 * s),
          );
          clay.add(
            ball(0.3, 0.3, 0.07, 14, 9),
            { tint: "#ff8ad0", to: "#8ae8ff", gloss: 0.6 },
            at(0.4 * s, 0.86, 1.14, -0.5, 0.24 * s),
          );
          clay.add(
            ball(0.17, 0.1, 0.04, 10, 6),
            { tint: "#ffffff", glow: 0.1 },
            at(0.98 * s, -0.14, 0.94, 0, 0.7 * s, 0.3 * s),
          );
          clay.add(
            ball(0.12, 0.07, 0.04, 9, 6),
            { tint: "#ffffff", glow: 0.1 },
            at(1.04 * s, -0.36, 0.88, 0, 0.7 * s, 0.3 * s),
          );
        }
        clay.add(limb(v3(-0.1, 0.88, 1.2), v3(0.1, 0.88, 1.2), 0.06, 0.06, 6), {
          tint: "#1fb8c4",
          gloss: 0.6,
        });
        for (let i = 0; i < 27; i++) {
          const t = i / 26 - 0.5;
          const m = at(
            Math.sin(t * 3.0) * 1.5,
            -1.0 - Math.cos(t * 3.0) * 1.06,
            0.72 + Math.cos(t * 3.0) * 0.86,
          );
          const rose = i === 13 || i === 5 || i === 21;
          clay.add(
            ball(
              rose ? 0.2 : 0.13,
              rose ? 0.2 : 0.13,
              rose ? 0.18 : 0.13,
              8,
              6,
            ),
            { tint: rose ? "#e8264f" : WHITE, gloss: 0.3 },
            m,
          );
        }
        clay.add(limb(v3(0, -2.2, 1.6), v3(0, -2.8, 1.5), 0.08, 0.17, 8), {
          tint: "#ffd23a",
          gloss: 0.3,
        });
      },
      head,
      stage.skin,
    );

    // The water gun, a serious one
    const gun = thing(
      stage,
      (clay) => {
        clay.add(
          box(0.42, 0.5, 1.5, 0.12),
          { tint: "#ffd23a", gloss: 0.6 },
          at(0, 0.6, 0.3),
        );
        clay.add(limb(v3(0, 0.44, -0.06), v3(0, -0.34, -0.16), 0.17, 0.15, 9), {
          tint: ORANGE,
          gloss: 0.6,
        });
        clay.add(limb(v3(0, 1.18, -0.36), v3(0, 1.18, 0.7), 0.34, 0.34, 14), {
          tint: "#4fd8ff",
          gloss: 0.6,
        });
        for (const z of [-0.42, 0.74])
          clay.add(
            ball(0.33, 0.33, 0.16, 12, 8),
            { tint: PINK, gloss: 0.6 },
            at(0, 1.18, z),
          );
        clay.add(limb(v3(0, 0.66, 0.9), v3(0, 0.66, 1.5), 0.15, 0.1, 10), {
          tint: PINK,
          gloss: 0.6,
        });
        clay.add(
          drum(0.17, 0.12, 12, 0.02).applyMatrix4(at(0, 0, 0, PI / 2)),
          { tint: ORANGE, gloss: 0.6 },
          at(0, 0.66, 1.5),
        );
        clay.add(limb(v3(0, 0.3, 0.44), v3(0, 0.3, 0.94), 0.14, 0.14, 9), {
          tint: "#4a2a9e",
          gloss: 0.6,
        });
      },
      arm,
    );
    gun.position.copy(hand).add(v3(0.02, -0.28, 0.16));

    const spray = pulse(2.6);
    const shot = pulse(0.9);
    const loopy = pulse(3);
    let turn = 0.4;
    let fly = 2.2;
    let wet = 0;
    return {
      taps: [
        {
          at: v3(-5.1, -1.8, 3.4),
          r: 2.0,
          say: "สงกรานต์ทุกวัน! ระวังโน้ตบุ๊กเปียกนะ 🐘💦",
          go() {
            spray.kick();
            stage.drums(240, 0, 0.3);
            stage.drums(5200, 0.2, 1.1, true);
            stage.tune([0, 7, 12], 0.12);
          },
        },
        {
          at: v3(4.9, -2.3, 3.5),
          r: 1.6,
          say: "พี่สิงห์เฝ้าประตูอยู่ บั๊กตัวไหนก็ไม่ให้ผ่าน",
          go: () => stage.tune([0, 2, 4, 7], 0.14),
        },
        {
          at: v3(-6.15, 0.8, 0.8),
          r: 0.9,
          say: "ทุเรียนห้ามขึ้นรถไฟฟ้า แต่ขึ้นโต๊ะทำงานได้",
          go: () => stage.tune([4, 2, 0], 0.16),
        },
        {
          at: v3(-4.45, 0.4, 1.0),
          r: 0.85,
          say: "ข้าวเหนียวมะม่วงก่อน แล้วค่อยแก้บั๊ก 🥭",
          go: () => stage.tune([7, 9, 12], 0.12),
        },
        {
          at: v3(-2.95, 0.8, 1.1),
          r: 0.7,
          say: "ชาเย็นแก้วนี้หวานร้อยเปอร์เซ็นต์ เหมือนผลเทสต์วันนี้",
          go: () => stage.drums(1400, 0, 0.08),
        },
        {
          at: v3(-3.0, 3.4, -0.95),
          r: 0.8,
          say: "น้องแมวรับหน้าที่อุ่นจอ เงินเดือนเป็นปลาทู 🐟",
          go: () => stage.tune([19, 16], 0.12),
        },
        {
          at: v3(5.6, 1.4, -7.0),
          r: 3.0,
          say: "เลิกงานแล้วไปดูพระอาทิตย์ตกริมเจ้าพระยากัน",
          go: () => stage.tune([0, 4, 7, 9, 12, 14, 16], 0.1),
        },
        {
          at: v3(6.9, -2.0, -0.6),
          r: 1.8,
          say: "ผัดไทยจานนี้ใส่ใจ ไม่ใส่บั๊ก",
          go() {
            stage.steam(v3(6.6, -1.6, -0.6), 9);
            stage.drums(3200, 0, 0.5, true);
          },
        },
        {
          at: v3(3.0, 4.5, -1.2),
          r: 1.1,
          say: "ยิงบั๊กด้วยน้ำเย็นฉ่ำ! 🔫",
          go() {
            shot.kick();
            stage.drums(4200, 0, 0.5, true);
          },
        },
        {
          at: tuktuk.position,
          r: 1.8,
          say: "ตุ๊กตุ๊กบินได้! รถไม่ติด มีแต่เมฆติด 🛺",
          go() {
            loopy.kick();
            stage.tune([0, 4, 7, 12, 16, 19, 24], 0.08);
          },
        },
      ],
      tick(time, dt) {
        turn -= dt * 0.16;
        boats.forEach((boat, i) => {
          circle(
            boat,
            8.1,
            turn + (i * TAU) / 3,
            y + 0.06 + Math.sin(time * 1.7 + i * 2) * 0.03,
          );
          boat.rotation.y += PI;
          boat.rotation.z = Math.sin(time * 1.3 + i) * 0.05;
          boat.scale.setScalar(stage.arrive(1.1 + i * 0.1));
        });
        const fast = loopy.tick(dt);
        fly += dt * (0.32 + fast * 1.6);
        const [fx, fz] = [Math.cos(fly) * 8.4, -5.4 + Math.sin(fly) * 2.6];
        // On a phone it stays under the headline
        const [high, swell] = stage.narrow ? [2.3, 0.4] : [5.0, 0.7];
        tuktuk.position.set(fx, high + Math.sin(fly * 2) * swell, fz);
        tuktuk.rotation.set(
          -0.1 - Math.cos(fly * 2) * 0.14,
          Math.atan2(-Math.sin(fly) * 8.4, Math.cos(fly) * 2.6),
          Math.sin(fly) * 0.2 + (fast ? (1 - fast) * TAU : 0),
          "YXZ",
        );
        tuktuk.scale.setScalar(0.86 * stage.arrive(1.4));
        const wash = spray.tick(dt);
        const up = wash ? Math.min(1, wash * 4) : 0;
        elephant.rotation.set(-0.1 * up, 0.5 + Math.sin(time * 0.7) * 0.06, 0);
        elephant.position.y = post.y + Math.abs(Math.sin(time * 9)) * 0.1 * up;
        elephant.scale.setScalar(0.86 * stage.arrive(1.0));
        for (const { node, s } of ears)
          node.rotation.y = s * (0.5 + 0.3 * Math.sin(time * (up ? 9 : 2.2)));
        wet -= dt;
        if (up && wet < 0) {
          wet = 0.09;
          stage.steam(v3(-4.2, -1.5, 4.7), 5);
        }
        const kick = shot.tick(dt);
        gun.rotation.set(
          -0.5 - kick * 0.3 + Math.sin(time * 1.4) * 0.04,
          0.42,
          0.1,
        );
        if (kick > 0.5 && wet < 0) {
          wet = 0.06;
          stage.steam(v3(3.5, 5.2, 0.4), 4);
        }
      },
    };
  },
};
export default thailand;
