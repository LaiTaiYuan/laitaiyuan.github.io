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
  brick,
  circle,
  cord,
  cub,
  GROUND,
  guardian,
  island,
  lane,
  palm,
  PI,
  place,
  prints,
  pulse,
  rock,
  thing,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// Indonesia, drawn with wax and dipped in dye: every colour has the fine cracks
// of batik, every shadow a pattern. Rice grows in steps up to a volcano, a
// dragon the size of a sofa walks the island with a cub on its back, and the
// lion is tonight's puppet master.
const SOGAN = "#7a3f1a";
const INDIGO = "#1f3f73";
const CREAM = "#fff1d6";
const GOLD = "#f0b02e";
const RED = "#c5341f";
const GREEN = "#4f9a3c";
const BAMBOO = "#d9a853";
const WATER = "#7fc4c9";
const INK = "#2a160c";
const TITLE = '"Merienda", Georgia, serif';

// Horns of a buffalo: a house whose roof is a boat in the sky
function gadang(clay: Clay, on: Matrix4) {
  for (const x of [-2.2, -1.1, 0, 1.1, 2.2])
    for (const z of [-0.8, 0.8])
      clay.add(
        limb(v3(x, 0, z), v3(x * 1.04, 0.9, z), 0.11, 0.11, 7),
        { tint: SOGAN, gloss: 0.2 },
        on.clone(),
      );
  clay.add(
    brick(5.2, 1.5, 1.9),
    { tint: "#a8431f", gloss: 0.3 },
    upon(on, 0, 1.6, 0),
  );
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.58;
    clay.add(
      brick(0.4, 0.62, 0.06),
      i % 2 ? { tint: "#ffd07a", glow: 0.5 } : { tint: INDIGO, gloss: 0.3 },
      upon(on, x, 1.74, 0.97),
    );
    clay.add(
      brick(0.5, 0.12, 0.08),
      { tint: GOLD, gloss: 0.5 },
      upon(on, x, 2.16, 0.98),
    );
    clay.add(
      ball(0.09, 0.09, 0.05, 7, 5),
      { tint: GOLD, gloss: 0.6 },
      upon(on, x, 1.1, 0.98),
    );
  }
  for (const [w, up, y, d] of [
    [6.2, 2.0, 2.4, 1.36],
    [3.6, 1.7, 3.1, 1.1],
  ]) {
    const n = 16;
    const ridge = (t: number) => y + 0.9 + up * Math.abs(t) ** 2.3;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
      for (const s of [-1, 1]) {
        const eave = (t: number) =>
          v3(
            (t * w * 0.84) / 2,
            y + 0.42 * Math.abs(t) ** 2.6,
            d * s * (1 - 0.42 * Math.abs(t) ** 3),
          );
        const top = (t: number) => v3((t * w) / 2, ridge(t), 0);
        const [p, q, r, u] = [eave(a), eave(b), top(a), top(b)];
        clay.add(
          limb(
            p.clone().lerp(q, 0.5),
            r.clone().lerp(u, 0.5),
            0.3 * (w / 6),
            0.17,
            6,
          ),
          { tint: i % 2 ? "#5a3a24" : "#6b4630", to: "#8a6040", gloss: 0.15 },
          on.clone(),
        );
      }
    }
    for (const e of [-1, 1])
      clay.add(
        cord(
          [
            [(w / 2) * e, ridge(1), 0],
            [(w / 2 + 0.16) * e, ridge(1) + 0.5, 0],
            [(w / 2 + 0.1) * e, ridge(1) + 0.95, 0],
          ],
          (t) => 0.1 * (1 - t * 0.85),
          7,
          6,
        ).applyMatrix4(on),
        { tint: GOLD, gloss: 0.7 },
      );
  }
}

// Half of a gate that was cut in two
function half(clay: Clay, on: Matrix4, s: number) {
  for (let i = 0; i < 9; i++) {
    const w = 1.9 - i * 0.2;
    clay.add(
      brick(w, 0.5, 1.2 - i * 0.07),
      { tint: i % 2 ? "#c9623a" : "#a8492a", gloss: 0.1 },
      upon(on, (s * w) / 2, 0.25 + i * 0.5, 0),
    );
    clay.add(
      brick(w + 0.1, 0.1, 1.28 - i * 0.07),
      { tint: "#e0b48a", gloss: 0.1 },
      upon(on, (s * (w + 0.1)) / 2, 0.5 + i * 0.5, 0),
    );
    if (i > 1)
      clay.add(
        cord(
          [
            [s * (w + 0.02), i * 0.5, 0.2],
            [s * (w + 0.22), i * 0.5 + 0.12, 0.24],
            [s * (w + 0.2), i * 0.5 + 0.42, 0.24],
          ],
          (t) => 0.1 * (1 - t * 0.8),
          5,
          5,
        ).applyMatrix4(on),
        { tint: "#e0b48a", gloss: 0.1 },
      );
  }
}

const frangipani = (clay: Clay, on: Matrix4, r: number) => {
  for (let i = 0; i < 5; i++)
    clay.add(
      ball(r * 0.34, r * 0.1, r * 0.6, 8, 5),
      { tint: "#ffd23a", to: "#fffaf0", gloss: 0.3 },
      upon(
        on,
        Math.sin(i * 1.257) * r * 0.5,
        0,
        Math.cos(i * 1.257) * r * 0.5,
        0,
        i * 1.257 + 0.2,
        0,
      ).multiply(at(0, 0, 0, -0.3)),
    );
};

const indonesia: Country = {
  look: {
    bright: true,
    fog: "#f3e6cb",
    key: [1.14, 1.04, 0.84],
    sky: [0.7, 0.72, 0.68],
    ground: [0.52, 0.4, 0.26],
    rim: [0.34, 0.26, 0.1],
    dye: {
      [PAINT.desk]: "#d9a853",
      [PAINT.deskSide]: "#7a3f1a",
      [PAINT.deskLeg]: "#a8743a",
      [PAINT.deskFoot]: "#7a3f1a",
      [PAINT.chair]: "#c5341f",
      [PAINT.shirt]: "#7a3f1a",
      [PAINT.denim]: "#1f3f73",
      [PAINT.denimDeep]: "#16305c",
      [PAINT.cuff]: "#fff1d6",
      [PAINT.button]: "#f0b02e",
      [PAINT.band]: "#f0b02e",
      [PAINT.cups]: "#c5341f",
      [PAINT.lamp]: "#1f3f73",
      [PAINT.lampLight]: "#5f8fc9",
      [PAINT.lampBase]: "#16305c",
      [PAINT.machine]: "#fff1d6",
      [PAINT.keyboard]: "#4f9a3c",
      "#7cc46a": "#5f8fc9",
      "#0a47d8": "#1f3f73",
      "#062fa0": "#16305c",
      "#2e8bff": "#c5341f",
      "#7db8ff": "#f0b02e",
    },
    // Batik: brown cloth carries kawung, four seeds to a square; shadows are a
    // second dip in the dye; wax has cracked everywhere, and left its dots
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 q = flatten(vP, vO);
        float dip = smoothstep(0.42, 0.3, key + (fbm(q * 3.0) - 0.5) * 0.24);
        vec3 c = tint * mix(vec3(1.1, 1.02, 0.86), vec3(0.6, 0.5, 0.52), dip);
        c *= 0.93 + 0.16 * fbm(q * 1.7 + 4.0);
        c += box * vCoat.x * 0.26;
        #if defined(FACE) || defined(PICTURE)
        return c + edge * edge * 0.04;
        #endif
        float near = fwidth(q.x) + fwidth(q.y);
        // Kawung
        float brown = smoothstep(0.02, 0.0, distance(tint, vec3(0.229, 0.061, 0.0104))) + smoothstep(0.02, 0.0, distance(tint, vec3(0.0148, 0.061, 0.2027)));
        vec2 k = q * 2.9;
        vec2 f = abs(fract(k) - 0.5);
        float seed = length((vec2(f.x + f.y, f.x - f.y) * 0.7071 - vec2(0.34, 0.0)) * vec2(1.0, 1.9)) - 0.25;
        float core = length((vec2(f.x + f.y, f.x - f.y) * 0.7071 - vec2(0.34, 0.0)) * vec2(1.0, 2.6)) - 0.09;
        float wax = smoothstep(0.03, -0.03, seed) * (1.0 - smoothstep(0.03, -0.03, core));
        wax += smoothstep(0.09, 0.05, length(f)) + smoothstep(0.09, 0.05, length(f - 0.5));
        c = mix(c, vec3(1.0, 0.82, 0.52) * (0.36 + key * 0.62), wax * brown * smoothstep(0.24, 0.06, near) * 0.92);
        // Dots along whatever turns away
        vec2 d = fract(q * 6.0) - 0.5;
        c = mix(c, vec3(1.0, 0.95, 0.84), smoothstep(0.2, 0.14, length(d)) * dip * (1.0 - min(1.0, brown)) * smoothstep(0.16, 0.05, near) * 0.34);
        // Crackle
        float vein = tiles(q * 1.7 + fbm(q * 3.0) * 1.1).x;
        float fine = tiles(q * 4.3 + 8.0).x;
        c = mix(c, c * vec3(0.5, 0.4, 0.4), smoothstep(0.035, 0.0, vein) * 0.34 + smoothstep(0.03, 0.0, fine) * 0.14);
        c = mix(c, vec3(0.1, 0.035, 0.012), outline(edge, n, 0.74, 0.86) * 0.5);
        return c;
      }`,
  },
  sky: {
    // Mega mendung: clouds drawn in ever paler blue, one line inside the other
    paint: /* glsl */ `
      float puff(vec2 p, vec2 at, vec2 size, float turn) {
        vec2 q = (p - at) / size;
        q.y += 0.22 * sin(q.x * 2.6 + turn);
        float a = atan(q.y, q.x);
        return length(q) * (1.0 + 0.1 * cos(a * 5.0 + turn) + 0.06 * cos(a * 9.0 - turn * 2.0));
      }
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 ground = mix(vec3(0.985, 0.945, 0.84), vec3(0.95, 0.955, 0.86), smoothstep(-0.2, 0.3, p.y));
        ground += (a - 0.3) * 0.03 * cloud(p, vec2(-0.4, 0.1), 0.3);
        vec3 c = ground;
        float slow = t * 0.05;
        float d = 9.0;
        for (int i = 0; i < 7; i++) {
          float k = float(i);
          float x = fract(k * 0.381 + 0.08 + slow * (0.4 + 0.12 * k)) * 2.6 - 1.3;
          float y = 0.27 - 0.115 * k + 0.05 * sin(k * 2.4);
          d = min(d, puff(p, vec2(x, y), vec2(0.27 + 0.05 * sin(k * 3.0), 0.085 + 0.018 * cos(k * 2.0)), k * 1.7));
        }
        float rings = d * 6.0;
        float band = floor(rings);
        float lineAt = abs(fract(rings) - 0.5);
        float inside = step(d, 1.0);
        vec3 tone = mix(vec3(0.6, 0.77, 0.86), vec3(0.93, 0.96, 0.93), clamp(band / 5.0, 0.0, 1.0));
        c = mix(c, tone, inside);
        float px = fwidth(rings);
        c = mix(c, vec3(0.42, 0.62, 0.76), smoothstep(0.5 - px * 1.6, 0.5 - px * 0.4, lineAt) * step(d, 1.02) * 0.62);
        // Wax dots around them
        float ring = abs(d - 1.12);
        vec2 e = fract(p * 74.0) - 0.5;
        c = mix(c, vec3(0.72, 0.5, 0.26), smoothstep(0.24, 0.16, length(e)) * smoothstep(0.06, 0.03, ring) * 0.5);
        // The border of the cloth: a row of triangles
        float x = p.x * 26.0;
        float tri = abs(fract(x) - 0.5) * 2.0;
        float y = (p.y + 0.5) * 9.0;
        c = mix(c, vec3(0.86, 0.72, 0.5), smoothstep(0.02, -0.02, y - 1.0 + tri) * 0.34 * step(y, 1.0));
        float vein = tiles(p * 7.0 + fbm(p * 9.0) * 1.4).x;
        c *= 1.0 - smoothstep(0.02, 0.0, vein) * 0.09;
        return c;
      }`,
    specks: {
      amount: 34,
      size: [12, 30],
      palette: ["#fffaf0", "#ffffff", "#8fc94a", "#6bb03f"],
      fall: 22,
      sway: 46,
      spin: 0.12,
      // Frangipani, and leaves of the banana tree
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float a = atan(q.y, q.x), r = length(q);
          if (tint.b < 0.6) {
            float leaf = abs(q.y) - 0.24 * sqrt(max(0.0, 1.0 - q.x * q.x * 1.7));
            float rib = smoothstep(0.03, 0.01, abs(q.y)) + 0.4 * smoothstep(0.03, 0.01, abs(fract(q.x * 6.0 + abs(q.y) * 3.0) - 0.5) - 0.02);
            return vec4(mix(tint, tint * 1.35, rib), smoothstep(0.03, -0.03, leaf));
          }
          float twist = a + r * 0.9;
          float petal = 0.3 + 0.4 * pow(abs(cos(twist * 2.5)), 0.55);
          vec3 c = mix(vec3(1.0, 0.76, 0.1), tint, smoothstep(0.08, 0.42, r));
          c *= 0.94 + 0.06 * cos(twist * 5.0);
          float line = smoothstep(0.05, 0.0, abs(r - petal));
          c = mix(c, vec3(0.75, 0.55, 0.36), line * 0.5);
          return vec4(c, smoothstep(0.03, -0.03, r - petal));
        }`,
    },
  },
  haze: 0.86,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "gamelan",
  // Two parts that lock into each other, five notes
  song: [
    [0, 0.5],
    [4, 0.5],
    [5, 0.5],
    [4, 0.5],
    [7, 0.5],
    [5, 0.5],
    [4, 0.5],
    [0, 0.5],
    [11, 0.5],
    [7, 0.5],
    [12, 0.5],
    [11, 0.5],
    [7, 1],
    [5, 0.5],
    [4, 0.5],
    [0, 0.5],
    [4, 0.5],
    [7, 0.5],
    [4, 0.5],
    [5, 0.5],
    [7, 0.5],
    [11, 0.5],
    [12, 0.5],
    [16, 1],
    [12, 0.5],
    [11, 0.5],
    [12, 2],
  ],
  beat: 0.3,
  gate(clay) {
    // Two halves of a gate, bent into a ring by somebody very patient
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      clay.add(
        brick(0.17, 0.3, 0.3),
        { tint: i % 2 ? "#c9623a" : "#a8492a", gloss: 0.1 },
        at(Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0, 0, 0, a + PI / 2),
      );
      if (i % 2)
        clay.add(
          limb(
            v3(Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0),
            v3(Math.cos(a + 0.07) * 1.5, Math.sin(a + 0.07) * 1.5, 0),
            0.08,
            0.015,
            5,
          ),
          { tint: GOLD, gloss: 0.6 },
        );
    }
    for (let i = 0; i < 8; i++)
      frangipani(
        clay,
        at(
          Math.cos(i * 0.785 + 0.2) * 1.14,
          Math.sin(i * 0.785 + 0.2) * 1.14,
          0.2,
          PI / 2,
        ),
        0.26,
      );
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const set = new Clay();
    const y = GROUND;
    island(set, {
      top: { tint: "#7fb84a", gloss: 0.1 },
      rim: { tint: SOGAN, gloss: 0.3 },
      under: { tint: "#6b3a1f", to: "#b5743a", gloss: 0.05 },
      seed: 37,
    });
    lane(set, 8.05, 1.5, { tint: "#e0c08a", gloss: 0.1 });
    // A mat to sit on
    set.add(drum(5.0, 0.05, 48, 0), { tint: SOGAN, gloss: 0.1 }, at(0, y, 0.9));
    set.add(drum(4.5, 0.06, 48, 0), { tint: CREAM, gloss: 0.1 }, at(0, y, 0.9));
    set.add(
      drum(4.2, 0.07, 48, 0),
      { tint: INDIGO, gloss: 0.1 },
      at(0, y, 0.9),
    );
    for (let i = 0; i < 36; i++)
      set.add(
        lathe(
          [
            [0.15, 0.09],
            [0, 0.09],
          ],
          8,
        ),
        i % 2 ? GOLD : RED,
        at(
          Math.cos((i / 36) * TAU) * 4.75,
          y,
          0.9 + Math.sin((i / 36) * TAU) * 4.75,
        ),
      );

    // Rice, terrace over terrace, sky in every one of them
    for (let k = 0; k < 6; k++) {
      const [w, d, h] = [3.7 - k * 0.42, 2.5 - k * 0.26, 0.5];
      set.from(-6.6, y, -5.4, 0.4 + k * 0.06);
      const on = at(-6.9 + k * 0.1, y + k * h, -5.3 - k * 0.34);
      const rim = (a: number) =>
        1 + 0.1 * Math.sin(a * 3 + k) + 0.06 * Math.sin(a * 5);
      const outline = polygon(
        Array.from({ length: 40 }, (_, i) => {
          const a = (i / 40) * TAU;
          return [Math.cos(a) * w * rim(a), Math.sin(a) * d * rim(a)] as [
            number,
            number,
          ];
        }),
      );
      set.add(
        plate(outline, h, 0),
        { tint: k % 2 ? "#5fa53c" : "#4f9436", gloss: 0.05 },
        upon(on, 0, h / 2, 0, -PI / 2),
      );
      set.add(
        plate(outline, 0.04, 0),
        { tint: WATER, gloss: 0.6 },
        upon(on, 0, h + 0.01, 0, -PI / 2, 0, 0, 0.95),
      );
      for (let i = 0; i < 26; i++) {
        const a = 0.2 + (i / 26) * 3.0 + (k % 2) * 0.06;
        const far = 0.76 + (i % 2) * 0.13;
        set.add(
          lathe(
            [
              [0.1, 0],
              [0.16, 0.2],
              [0, 0.32],
            ],
            5,
          ),
          { tint: "#5fae3a", to: "#c9e06a", gloss: 0.1 },
          upon(
            on,
            Math.cos(a) * w * far * rim(a),
            h,
            Math.sin(a) * d * far * rim(a),
          ),
        );
      }
    }
    // The volcano, in a good mood
    set.from(4.4, y, -9.4, 0.5);
    set.add(
      rock(5, 1, 1, 1, 3, 0.05),
      { tint: "#4f7a4a", gloss: 0.02 },
      at(4.6, y - 1.0, -10, 0, 0.4, 0, 5.4, 1.6, 3.4),
    );
    const crater = at(4.4, y, -10);
    set.add(
      lathe(
        [
          [4.6, 0],
          [3.4, 1.4],
          [2.3, 3.4],
          [1.5, 5.4],
          [1.0, 7.1],
          [0.86, 7.2],
          [0.5, 6.6],
          [0, 6.5],
        ],
        26,
      ),
      { tint: "#4f7f52", to: "#8a6a5a", gloss: 0.04 },
      crater.clone(),
    );
    set.add(
      drum(0.72, 0.1, 18),
      { tint: "#ff7a26", glow: 0.9 },
      upon(crater, 0, 6.72, 0),
    );
    for (let i = 0; i < 12; i++)
      set.add(
        cord(
          [
            [Math.cos(i * 0.52) * 0.96, 7.0, Math.sin(i * 0.52) * 0.96],
            [
              Math.cos(i * 0.52 + 0.08) * 1.6,
              5.3,
              Math.sin(i * 0.52 + 0.08) * 1.6,
            ],
            [Math.cos(i * 0.52) * 2.5, 3.3, Math.sin(i * 0.52) * 2.5],
          ],
          (t) => 0.13 - t * 0.09,
          8,
          5,
        ).applyMatrix4(crater),
        { tint: i % 3 ? "#6b5a4a" : "#d9623a", gloss: 0.1 },
      );

    set.from(0.2, y, -7.6, 0.6);
    gadang(set, place(-1.4, -8.0, 0.06, 1.0));
    set.from(8.2, y, -4.6, 0.7);
    half(set, place(6.6, -4.7, -0.5, 1.0), -1);
    half(set, place(7.9, -3.9, -0.5, 1.0), 1);
    set.from(-9.2, y, -1.6, 0.8);
    palm(set, place(-9.1, -1.2, 2.9), {
      h: 6.0,
      lean: 1.0,
      leaf: "#2f8f3f",
      tip: "#a8d04a",
      fruit: "#e0b03a",
    });
    palm(set, place(9.0, -0.6, 0.3), {
      h: 5.0,
      lean: 0.7,
      leaf: "#2f8f3f",
      tip: "#a8d04a",
      fruit: "#e0b03a",
    });

    // Shadow play: a lit cloth, a trunk of a banana tree to stick puppets in
    const screen = place(-5.0, 3.3, 0.42, 0.98, y + 0.04);
    set.from(-5.0, y, 3.3, 0.95);
    set.add(
      brick(3.2, 0.24, 0.3),
      { tint: RED, gloss: 0.2 },
      upon(screen, 0, 0.2, 0),
    );
    set.add(
      brick(3.2, 0.16, 0.2),
      { tint: RED, gloss: 0.2 },
      upon(screen, 0, 2.36, 0),
    );
    for (const s of [-1, 1])
      set.add(
        limb(v3(1.6 * s, 0, 0), v3(1.6 * s, 2.62, 0), 0.1, 0.08, 7),
        { tint: GOLD, gloss: 0.6 },
        screen.clone(),
      );
    for (const s of [-1, 1])
      set.add(
        ball(0.15, 0.2, 0.15, 9, 7),
        { tint: GOLD, gloss: 0.7 },
        upon(screen, 1.6 * s, 2.7, 0),
      );

    // The cousin from Ponorogo, and what he wears on his head
    set.from(4.9, y, 3.2, 1.0);
    const barong = place(4.9, 3.4, -0.34, 0.92, y + 0.05);
    const face = guardian(set, barong, {
      fur: "#f0962a",
      mane: "#2a160c",
      muzzle: "#fff1d6",
      base: RED,
      phones: GOLD,
      gloss: 0.4,
    });
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 17 - k * 4; i++) {
        const n = 16 - k * 4;
        const a = (i / n - 0.5) * 3.3;
        const far = 2.2 - k * 0.62;
        const tip = [
          Math.sin(a) * far,
          Math.cos(a) * far * 0.96 + 0.1,
          -0.34 + k * 0.12,
        ] as const;
        set.add(
          limb(
            v3(Math.sin(a) * 0.4, Math.cos(a) * 0.4, -0.2),
            v3(...tip),
            0.05,
            0.09,
            5,
          ),
          { tint: "#2f8f6a", gloss: 0.3 },
          face.clone(),
        );
        set.add(
          ball(0.26, 0.34, 0.05, 10, 6),
          { tint: "#1f7a5a", to: "#4fc48a", gloss: 0.5 },
          upon(face, ...tip, 0, 0, -a),
        );
        set.add(
          ball(0.15, 0.19, 0.05, 9, 6),
          { tint: GOLD, gloss: 0.5 },
          upon(face, tip[0], tip[1], tip[2] + 0.03, 0, 0, -a),
        );
        set.add(
          ball(0.09, 0.12, 0.05, 8, 6),
          { tint: "#1f5fc9", gloss: 0.7 },
          upon(face, tip[0], tip[1], tip[2] + 0.055, 0, 0, -a),
        );
      }

    // On the desk: a mountain of yellow rice, coffee with the grounds in it,
    // crackers in their tin
    set.from(-4.4, 0, 1.0, 0.66);
    const tray = at(-4.5, 0, 1.0);
    set.add(
      drum(0.96, 0.08, 30, 0.03),
      { tint: BAMBOO, gloss: 0.2 },
      tray.clone(),
    );
    for (let i = 0; i < 14; i++)
      set.add(
        ball(0.22, 0.03, 0.12, 8, 4),
        { tint: GREEN, gloss: 0.3 },
        upon(
          tray,
          Math.cos((i / 14) * TAU) * 0.8,
          0.1,
          Math.sin((i / 14) * TAU) * 0.8,
          0,
          -(i / 14) * TAU,
        ),
      );
    set.add(
      lathe(
        [
          [0.52, 0.08],
          [0.5, 0.14],
          [0.06, 1.34],
          [0, 1.36],
        ],
        22,
      ),
      { tint: "#ffc21f", to: "#ffd95a", gloss: 0.2 },
      tray.clone(),
    );
    set.add(
      lathe(
        [
          [0.16, 1.1],
          [0.02, 1.52],
        ],
        10,
      ),
      { tint: GREEN, gloss: 0.3 },
      tray.clone(),
    );
    set.add(
      cord(
        [
          [0, 1.46, 0],
          [0.05, 1.6, 0.03],
          [0.0, 1.74, 0],
        ],
        (t) => 0.06 * (1 - t * 0.7),
        6,
        6,
      ).applyMatrix4(tray),
      { tint: RED, gloss: 0.6 },
    );
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      set.add(
        i % 3 === 0
          ? ball(0.13, 0.11, 0.13, 9, 7)
          : i % 3 === 1
            ? box(0.24, 0.12, 0.2, 0.03)
            : ball(0.16, 0.09, 0.14, 8, 6),
        { tint: ["#fffaf0", "#b5743a", "#4f9a3c"][i % 3], gloss: 0.3 },
        upon(tray, Math.cos(a) * 0.7, 0.18, Math.sin(a) * 0.7, 0, -a),
      );
      if (i % 3 === 0)
        set.add(
          ball(0.075, 0.04, 0.075, 7, 5),
          "#ffb01f",
          upon(tray, Math.cos(a) * 0.7, 0.28, Math.sin(a) * 0.7),
        );
    }
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      drum(0.52, 0.05, 24),
      { tint: CREAM, gloss: 0.5 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0, 0.05],
          [0.28, 0.05],
          [0.36, 0.72],
          [0, 0.72],
        ],
        20,
      ),
      { tint: "#2a120a", to: "#4a2210", gloss: 0.8 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0.42, 0.74],
          [0.42, 0.79],
          [0.1, 0.9],
          [0.09, 0.98],
          [0, 1.0],
        ],
        20,
      ),
      { tint: "#c5341f", gloss: 0.6 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      new TorusGeometry(0.2, 0.05, 6, 14),
      { tint: CREAM, gloss: 0.8 },
      at(-2.56, 0.4, 1.1),
    );
    set.from(6.6, 0, 1.1, 1.05);
    set.add(
      box(1.16, 1.3, 0.94, 0.06),
      { tint: "#1f7fc9", gloss: 0.6 },
      at(6.62, 0.66, 1.05),
    );
    set.add(
      drum(0.4, 0.14, 20),
      { tint: "#dfe6ea", gloss: 0.7 },
      at(6.62, 1.3, 1.05),
    );
    for (let i = 0; i < 5; i++)
      set.add(
        new TorusGeometry(0.2, 0.085, 5, 14),
        { tint: "#fffaf0", gloss: 0.2 },
        at(
          6.1 + i * 0.27,
          1.5 + (i % 2) * 0.16,
          1.1 + ((i * 3) % 4) * 0.08,
          0.7 + i,
          i * 0.8,
          0,
        ),
      );

    // A bird of paradise on the screen's edge
    set.from(-3.0, 3.0, -0.95, 0.95);
    const bird = at(-3.2, 3.02, -0.95);
    set.add(
      ball(0.24, 0.22, 0.34, 11, 8),
      { tint: "#8a3a1f", gloss: 0.3 },
      upon(bird, 0, 0.34, 0, 0.3, -1.1),
    );
    set.add(
      ball(0.18, 0.18, 0.18, 10, 8),
      { tint: "#ffd23a", gloss: 0.3 },
      upon(bird, -0.28, 0.6, 0.1),
    );
    set.add(
      ball(0.12, 0.1, 0.12, 9, 7),
      { tint: "#1f8f5a", gloss: 0.6 },
      upon(bird, -0.36, 0.52, 0.14),
    );
    set.add(
      lathe(
        [
          [0.05, 0],
          [0, 0.2],
        ],
        7,
      ),
      { tint: "#9fc4e0", gloss: 0.5 },
      upon(bird, -0.44, 0.58, 0.16, 0, 0, 1.5),
    );
    for (const s of [-1, 1])
      set.add(
        ball(0.035, 0.035, 0.03, 6, 5),
        { tint: INK, gloss: 1 },
        upon(bird, -0.36, 0.66, 0.1 + 0.13 * s),
      );
    for (let i = 0; i < 13; i++) {
      const b = (i - 6) * 0.13;
      set.add(
        cord(
          [
            [0.14, 0.36, b * 0.3],
            [0.6, 0.86 - Math.abs(b) * 0.2, b * 0.8],
            [1.16, 0.62 - i * 0.02, b * 1.5],
            [1.6, 0.05 - (i % 3) * 0.12, b * 1.9],
          ],
          (t) => 0.06 * (1 - t * 0.86),
          12,
          5,
        ).applyMatrix4(bird),
        { tint: "#fffaf0", to: i % 2 ? "#ffd23a" : "#ffb01f", gloss: 0.2 },
      );
    }
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [420, 96],
        size: [2.8, 0.64],
        on: at(0, -0.34, 1.94),
        glow: 0.2,
        draw(c, w, h) {
          c.fillStyle = "#7a3f1a";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#f0b02e";
          c.fillRect(0, 0, w, 7);
          c.fillRect(0, h - 7, w, 7);
          write(
            c,
            "Alon-alon asal kelakon",
            w / 2,
            h / 2 + 2,
            42,
            w - 30,
            "#fff1d6",
            TITLE,
            800,
          );
        },
      },
      {
        px: [300, 150],
        size: [0.98, 0.5],
        on: at(6.62, 0.66, 1.54),
        glow: 0.1,
        draw(c, w, h) {
          c.fillStyle = "#fff1d6";
          c.fillRect(0, 0, w, h);
          write(
            c,
            "KERUPUK",
            w / 2,
            h / 2 - 14,
            60,
            w - 24,
            "#c5341f",
            TITLE,
            900,
          );
          write(
            c,
            "renyah sejak v1.0",
            w / 2,
            h / 2 + 38,
            28,
            w - 24,
            "#1f3f73",
            TITLE,
            700,
          );
        },
      },
      {
        px: [380, 260],
        size: [3.1, 2.06],
        on: upon(screen, 0, 1.32, 0),
        glow: 0.86,
        draw(c, w, h) {
          const g = c.createRadialGradient(
            w / 2,
            h * 0.3,
            10,
            w / 2,
            h * 0.45,
            w * 0.6,
          );
          g.addColorStop(0, "#fff6d6");
          g.addColorStop(0.5, "#ffd07a");
          g.addColorStop(1, "#d9762a");
          c.fillStyle = g;
          c.fillRect(0, 0, w, h);
        },
      },
    ]);

    // The cast: a lion, a bug, and the leaf that opens the show
    const actor = (make: (clay: Clay) => void) => {
      const node = thing(stage, make);
      node.matrixAutoUpdate = false;
      return node;
    };
    const shade = "#3a160a";
    const hero = actor((clay) => {
      for (let i = 0; i < 12; i++)
        clay.add(
          limb(
            v3(0, 0.9, 0),
            v3(
              Math.cos((i / 12) * TAU) * 0.46,
              0.9 + Math.sin((i / 12) * TAU) * 0.46,
              0,
            ),
            0.12,
            0.02,
            4,
          ),
          shade,
        );
      clay.add(ball(0.3, 0.3, 0.03, 14, 6), shade, at(0, 0.9, 0));
      clay.add(
        plate(
          polygon([
            [-0.2, 0.6],
            [0.2, 0.6],
            [0.3, -0.05],
            [0.12, -0.1],
            [0, 0.2],
            [-0.12, -0.1],
            [-0.3, -0.05],
          ]),
          0.03,
          0,
        ),
        shade,
      );
      for (const s of [-1, 1])
        clay.add(
          new TorusGeometry(0.1, 0.026, 4, 14),
          "#ffd07a",
          at(0.12 * s, 0.94, 0.04),
        );
      clay.add(limb(v3(0.16, 0.5, 0), v3(0.62, 0.66, 0), 0.06, 0.04, 5), shade);
      clay.add(
        limb(v3(0.62, 0.66, 0), v3(0.5, -0.4, 0.04), 0.014, 0.014, 4),
        shade,
      );
    });
    const bug = actor((clay) => {
      clay.add(ball(0.34, 0.24, 0.03, 14, 6), shade, at(0, 0.34, 0));
      for (let i = 0; i < 6; i++)
        clay.add(
          cord(
            [
              [(i - 2.5) * 0.11, 0.3, 0],
              [(i - 2.5) * 0.19, 0.12, 0],
              [(i - 2.5) * 0.2, -0.04, 0],
            ],
            0.026,
            6,
            4,
          ),
          shade,
        );
      for (const s of [-1, 1]) {
        clay.add(
          cord(
            [
              [-0.24, 0.46, 0],
              [-0.36, 0.66, 0],
              [-0.44 - 0.1 * s, 0.72, 0],
            ],
            0.02,
            6,
            4,
          ),
          shade,
        );
        clay.add(
          ball(0.045, 0.045, 0.03, 7, 5),
          "#ffd07a",
          at(-0.18 + 0.05 * s, 0.4, 0.03),
        );
      }
    });

    // Bamboo that sings: each tube has one note
    const rack = thing(stage, (clay) => {
      clay.add(limb(v3(-0.95, 1.7, 0), v3(0.95, 1.7, 0), 0.07, 0.07, 7), {
        tint: BAMBOO,
        gloss: 0.4,
      });
      clay.add(limb(v3(-0.95, 0.12, 0), v3(0.95, 0.12, 0), 0.1, 0.1, 7), {
        tint: BAMBOO,
        gloss: 0.4,
      });
      for (const s of [-1, 1]) {
        clay.add(limb(v3(0.9 * s, 0, 0), v3(0.9 * s, 1.86, 0), 0.07, 0.06, 7), {
          tint: SOGAN,
          gloss: 0.4,
        });
        clay.add(
          limb(
            v3(0.9 * s, 0.05, -0.34),
            v3(0.9 * s, 0.05, 0.34),
            0.07,
            0.07,
            7,
          ),
          { tint: SOGAN, gloss: 0.4 },
        );
      }
    });
    rack.position.set(-6.15, 0, 0.75);
    rack.rotation.y = 0.24;
    const pipes = [0, 1, 2, 3].map((i) => {
      const node = thing(
        stage,
        (clay) => {
          const h = 1.3 - i * 0.2;
          for (const [x, k] of [
            [-0.08, 1],
            [0.12, 0.66],
          ]) {
            clay.add(limb(v3(x, -h * k, 0), v3(x, 0, 0), 0.085, 0.075, 8), {
              tint: "#e8c06a",
              to: "#c98a3a",
              gloss: 0.5,
            });
            clay.add(
              ball(0.092, 0.03, 0.092, 8, 4),
              { tint: RED, gloss: 0.4 },
              at(x, -h * k * 0.5, 0),
            );
          }
        },
        rack,
      );
      node.position.set((i - 1.5) * 0.44, 1.64, 0.02);
      return node;
    });

    // The dragon takes the cub for a walk
    const scales = { tint: "#7a7a4a", gloss: 0.15 };
    const komodo = thing(stage, (clay) => {
      clay.add(ball(0.5, 0.42, 1.1, 14, 10), scales, at(0, 0.62, 0));
      clay.add(
        limb(v3(0, 0.66, 0.8), v3(0, 0.86, 1.5), 0.32, 0.22, 10),
        scales,
      );
      clay.add(ball(0.27, 0.2, 0.46, 12, 8), scales, at(0, 0.92, 1.76));
      clay.add(ball(0.25, 0.08, 0.42, 12, 6), "#c9b878", at(0, 0.8, 1.76));
      for (const s of [-1, 1]) {
        clay.add(
          ball(0.08, 0.09, 0.06, 8, 6),
          { tint: "#ffffff", glow: 0.2 },
          at(0.17 * s, 1.06, 1.92),
        );
        clay.add(
          ball(0.045, 0.055, 0.03, 7, 5),
          { tint: INK, gloss: 1 },
          at(0.18 * s, 1.06, 1.97),
        );
        clay.add(
          new TorusGeometry(0.12, 0.022, 5, 14),
          INK,
          at(0.18 * s, 1.06, 1.96, 0, 0.3 * s),
        );
        for (let i = 0; i < 3; i++)
          clay.add(
            ball(0.05, 0.03, 0.1, 6, 4),
            INK,
            at((0.62 + (i - 1) * 0.07) * s, 0.04, 0.86),
          );
      }
      for (let i = 0; i < 9; i++)
        clay.add(
          lathe(
            [
              [0.07, 0],
              [0, 0.16],
            ],
            5,
          ),
          "#5a5a34",
          at(0, 1.0 - Math.abs(i - 4) * 0.02, 0.8 - i * 0.22),
        );
      for (let i = 0; i < 24; i++)
        clay.add(
          ball(0.05, 0.02, 0.05, 5, 4),
          "#a8a86a",
          at(
            Math.sin(i * 2.4) * 0.4,
            0.86 + 0.1 * Math.cos(i * 2.4 * 2),
            0.8 - i * 0.07,
          ),
        );
      cub(clay, at(0, 0.84, -0.1, 0, 0, 0, 0.84), {
        shirt: RED,
        phones: GOLD,
        legs: INDIGO,
        arms: [
          [0.24, 0.6, 0.46],
          [-0.24, 0.6, 0.46],
        ],
      });
      clay.add(
        cord(
          [
            [0.22, 1.34, 0.28],
            [0.3, 1.1, 1.0],
            [0.26, 0.92, 1.5],
          ],
          0.025,
          8,
          4,
        ),
        RED,
      );
      clay.add(
        cord(
          [
            [-0.22, 1.34, 0.28],
            [-0.3, 1.1, 1.0],
            [-0.26, 0.92, 1.5],
          ],
          0.025,
          8,
          4,
        ),
        RED,
      );
    });
    const tongue = thing(
      stage,
      (clay) => {
        clay.add(limb(v3(0, 0, 0), v3(0, 0, 0.4), 0.035, 0.025, 5), "#e8486a");
        for (const s of [-1, 1])
          clay.add(
            limb(v3(0, 0, 0.4), v3(0.08 * s, 0.04, 0.56), 0.025, 0.008, 4),
            "#e8486a",
          );
      },
      komodo,
    );
    const tail = thing(
      stage,
      (clay) =>
        clay.add(
          cord(
            [
              [0, 0, 0],
              [0.08, -0.12, -0.6],
              [-0.06, -0.3, -1.2],
              [0.1, -0.42, -1.9],
            ],
            (t) => 0.3 * (1 - t * 0.92),
            16,
            9,
          ),
          scales,
        ),
      komodo,
    );
    tail.position.set(0, 0.6, -0.86);
    const legs = [
      [-0.5, 0.6],
      [0.5, 0.6],
      [-0.5, -0.6],
      [0.5, -0.6],
    ].map(([x, z]) => {
      const node = thing(
        stage,
        (clay) => {
          clay.add(
            limb(v3(0, 0, 0), v3(0.26 * Math.sign(x), -0.14, 0), 0.16, 0.13, 7),
            scales,
          );
          clay.add(
            limb(
              v3(0.26 * Math.sign(x), -0.14, 0),
              v3(0.26 * Math.sign(x), -0.5, 0.1),
              0.13,
              0.1,
              7,
            ),
            scales,
          );
        },
        komodo,
      );
      node.position.set(x * 0.7, 0.56, z);
      return node;
    });

    // An orangutan who works from home
    const swing = thing(stage, (clay) => {
      const fur = { tint: "#d9622a", gloss: 0.1 };
      clay.add(limb(v3(0.1, 0, 0), v3(0.16, -1.2, 0), 0.12, 0.15, 7), fur);
      clay.add(ball(0.42, 0.5, 0.36, 12, 9), fur, at(-0.1, -1.7, 0));
      clay.add(ball(0.34, 0.34, 0.3, 12, 9), fur, at(-0.16, -1.02, 0.1));
      clay.add(
        ball(0.25, 0.23, 0.12, 11, 8),
        "#c99a7a",
        at(-0.16, -1.05, 0.32),
      );
      for (const s of [-1, 1]) {
        clay.add(
          ball(0.05, 0.055, 0.03, 7, 5),
          { tint: INK, gloss: 1 },
          at(-0.16 + 0.09 * s, -0.98, 0.43),
        );
        clay.add(
          limb(
            v3(-0.1 + 0.2 * s, -2.0, 0.1),
            v3(-0.1 + 0.44 * s, -2.3, 0.4),
            0.13,
            0.1,
            7,
          ),
          fur,
        );
      }
      clay.add(
        limb(v3(-0.4, -1.46, 0.1), v3(-0.56, -1.9, 0.5), 0.11, 0.1, 7),
        fur,
      );
      clay.add(
        box(0.5, 0.04, 0.34, 0.02),
        "#dfe6ea",
        at(-0.16, -1.94, 0.6, 0.1),
      );
      clay.add(
        box(0.5, 0.34, 0.03, 0.02),
        "#dfe6ea",
        at(-0.16, -1.78, 0.8, 0.3),
      );
      clay.add(
        limb(v3(0.1, 0.02, 0), v3(0.1, 0.1, 0), 0.17, 0.15, 7),
        "#a8461f",
      );
    });
    swing.position.set(8.0, 0.62, -0.5);

    // A blangkon, tied at the back, and a flower behind the ear
    thing(
      stage,
      (clay) => {
        const on = at(0, 0.2, -0.1, -0.12);
        clay.add(
          lathe(
            [
              [1.42, 0.52],
              [1.5, 0.62],
              [1.47, 0.98],
              [1.32, 1.36],
              [0.98, 1.66],
              [0.5, 1.8],
              [0, 1.84],
            ],
            34,
          ),
          { tint: SOGAN, gloss: 0.1 },
          on.clone(),
        );
        clay.add(
          new TorusGeometry(1.47, 0.09, 7, 44),
          { tint: GOLD, gloss: 0.5 },
          upon(on, 0, 0.58, 0, PI / 2),
        );
        for (const s of [-1, 1])
          for (let i = 0; i < 5; i++)
            clay.add(
              cord(
                [
                  [0.04 * s, 0.62 + i * 0.16, 1.5 - i * 0.05],
                  [0.62 * s, 0.76 + i * 0.17, 1.36 - i * 0.07],
                  [1.22 * s, 0.68 + i * 0.13, 0.86 - i * 0.04],
                ],
                0.075,
                10,
                6,
              ).applyMatrix4(on),
              { tint: i % 2 ? INDIGO : SOGAN, gloss: 0.1 },
            );
        clay.add(
          ball(0.42, 0.34, 0.36, 12, 9),
          { tint: SOGAN, gloss: 0.1 },
          upon(on, 0, 0.76, -1.62),
        );
        clay.add(
          plate(
            polygon([
              [-0.26, 0],
              [0, 0.42],
              [0.26, 0],
              [0, -0.2],
            ]),
            0.09,
            0.03,
          ),
          { tint: GOLD, gloss: 0.8 },
          upon(on, 0, 1.0, 1.5, -0.24),
        );
        clay.add(
          ball(0.1, 0.12, 0.06, 9, 7),
          { tint: RED, gloss: 1 },
          upon(on, 0, 1.05, 1.56),
        );
        frangipani(clay, at(1.5, 0.42, 0.9, PI / 2 - 0.3, 0, -0.5), 0.5);
        frangipani(clay, at(1.62, 0.02, 0.86, PI / 2 - 0.3, 0.6, -0.6), 0.36);
      },
      head,
    );

    // The leaf that opens and closes every play: mountain, tree, gate
    const kayon = thing(
      stage,
      (clay) => {
        const leaf: [number, number][] = [
          [-0.52, 0],
          [-0.86, 0.5],
          [-0.8, 1.04],
          [-0.42, 1.62],
          [0, 2.3],
          [0.42, 1.62],
          [0.8, 1.04],
          [0.86, 0.5],
          [0.52, 0],
        ];
        clay.add(plate(polygon(leaf), 0.07, 0.03), { tint: GOLD, gloss: 0.7 });
        for (const s of [-1, 1]) {
          const on = at(0, 0.14, 0, 0, 0, 0, 0.84, 0.86, 1);
          clay.add(
            plate(polygon(leaf), 0.03, 0),
            { tint: "#8a1f1a", gloss: 0.3 },
            upon(on, 0, 0, 0.075 * s),
          );
          const z = 0.1 * s;
          clay.add(
            limb(v3(0, 0.4, z), v3(0, 1.9, z), 0.05, 0.02, 5),
            { tint: GOLD, gloss: 0.7 },
            on.clone(),
          );
          for (let i = 0; i < 5; i++)
            for (const e of [-1, 1]) {
              clay.add(
                cord(
                  [
                    [0, 0.72 + i * 0.22, z],
                    [0.24 * e, 0.84 + i * 0.22, z],
                    [(0.52 - i * 0.09) * e, 0.74 + i * 0.24, z],
                  ],
                  0.028,
                  7,
                  4,
                ).applyMatrix4(on),
                { tint: GOLD, gloss: 0.7 },
              );
              clay.add(
                ball(0.065, 0.065, 0.03, 7, 5),
                { tint: i % 2 ? "#4fc48a" : CREAM, gloss: 0.4 },
                upon(on, (0.54 - i * 0.09) * e, 0.7 + i * 0.24, z),
              );
            }
          clay.add(
            plate(
              polygon([
                [-0.2, 0],
                [0.2, 0],
                [0.2, 0.28],
                [0, 0.46],
                [-0.2, 0.28],
              ]),
              0.04,
              0,
            ),
            { tint: GOLD, gloss: 0.7 },
            upon(on, 0, 0.1, z),
          );
          for (const e of [-1, 1]) {
            clay.add(
              ball(0.11, 0.11, 0.03, 9, 6),
              { tint: "#ffb01f", gloss: 0.4 },
              upon(on, 0.4 * e, 0.34, z),
            );
            clay.add(
              ball(0.12, 0.08, 0.03, 8, 5),
              { tint: "#ffb01f", gloss: 0.4 },
              upon(on, 0.4 * e, 0.16, z),
            );
          }
        }
        clay.add(limb(v3(0, 0.3, 0), v3(0, -0.7, 0), 0.055, 0.03, 6), {
          tint: "#4a2210",
          gloss: 0.5,
        });
      },
      arm,
    );
    kayon.position.copy(hand).add(v3(0, 0.26, 0.14));

    const rattle = pulse(1.6);
    const show = pulse(5);
    const open = pulse(1.4);
    const stroll = pulse(3);
    let turn = 0.8;
    let puff = 2;
    return {
      taps: [
        {
          at: v3(-5.0, -2.6, 3.4),
          r: 1.7,
          say: "Lakon malam ini: Singa Melawan Bug, sampai subuh!",
          go() {
            show.kick();
            stage.drums(220, 0, 0.2);
            stage.drums(220, 0.24, 0.2);
            stage.tune([12, 11, 7, 5, 4, 0], 0.16);
          },
        },
        {
          at: v3(4.9, -1.9, 3.3),
          r: 1.9,
          say: "Sepupuku dari Ponorogo. Topengnya lima puluh kilo, diangkat pakai gigi!",
          go: () => stage.tune([0, 4, 5, 7], 0.14),
        },
        {
          at: v3(-6.15, 0.9, 0.75),
          r: 1.0,
          say: "Angklung: satu orang satu nada. Itu namanya kerja tim.",
          go() {
            rattle.kick();
            [0, 4, 7, 12].forEach((n, i) =>
              [0, 1, 2, 3].forEach((k) =>
                stage.pluck(n + 12, i * 0.26 + k * 0.06),
              ),
            );
          },
        },
        {
          at: v3(-4.5, 0.8, 1.0),
          r: 0.9,
          say: "Deploy sukses? Potong tumpeng dulu! 🎉",
          go() {
            stage.sparks(v3(-4.5, 1.7, 1.2), 14);
            stage.tune([0, 4, 7, 12], 0.1);
          },
        },
        {
          at: v3(-2.95, 0.6, 1.1),
          r: 0.7,
          say: "Ngopi dulu, baru rapat ☕",
          go: () => stage.steam(v3(-2.95, 0.9, 1.1), 6),
        },
        {
          at: v3(6.62, 0.8, 1.05),
          r: 0.85,
          say: "Kriuk! Maaf, tadi aku lagi di-mute, kan?",
          go: () =>
            [0, 0.09, 0.2, 0.27].forEach((d) =>
              stage.drums(3600, d, 0.05, true),
            ),
        },
        {
          at: v3(4.4, 2.0, -9.4),
          r: 2.4,
          say: "Tenang, itu cuma server yang lagi panas 🌋",
          go() {
            puff = 0;
            stage.drums(70, 0, 0.8);
          },
        },
        {
          at: v3(-6.8, -1.6, -5.0),
          r: 2.4,
          say: "Padinya tumbuh, backlog-nya juga 🌾",
          go: () => stage.tune([7, 5, 4, 0], 0.16),
        },
        {
          at: v3(8.0, -0.6, -0.4),
          r: 1.4,
          say: "Dia kerja dari hutan. Sinyalnya bagus!",
          go: () => stage.tune([12, 16, 12], 0.12),
        },
        {
          at: v3(0, y + 1.0, 8.2),
          r: 2.3,
          say: "Santai, dia cuma makan bug 🦎",
          go() {
            stroll.kick();
            stage.drums(140, 0, 0.1);
            stage.drums(140, 0.16, 0.1);
          },
        },
        {
          at: v3(3.0, 4.9, -1.4),
          r: 1.1,
          say: "Tancep kayon! Artinya: rapat selesai.",
          go() {
            open.kick();
            stage.drums(180, 0, 0.3);
            stage.tune([0, null, 0, 12], 0.12);
          },
        },
      ],
      tick(time, dt) {
        const fast = stroll.tick(dt);
        const pace = 0.1 + fast * 0.3;
        turn -= dt * pace;
        circle(komodo, 8.05, turn, y + 0.05);
        komodo.rotation.y += PI;
        komodo.scale.setScalar(0.98 * stage.arrive(1.1));
        const step = turn * 26;
        legs.forEach(
          (leg, i) =>
            (leg.rotation.y =
              Math.sin(step + (i === 0 || i === 3 ? 0 : PI)) * 0.5),
        );
        tail.rotation.y = Math.sin(step * 0.5) * 0.4;
        tongue.position.set(
          0,
          0.86,
          2.08 + Math.max(0, Math.sin(time * 5) * Math.sin(time * 0.9)) * 0.16,
        );
        tongue.scale.z =
          0.2 + Math.max(0, Math.sin(time * 5) * Math.sin(time * 0.9));
        const act = show.tick(dt);
        const near = 0.52 + 0.3 * Math.sin(time * (act ? 5 : 0.9));
        hero.matrix.copy(
          upon(
            screen,
            -near - 0.1,
            0.72 + Math.abs(Math.sin(time * (act ? 9 : 1.8))) * 0.12,
            0.09,
            0,
            0,
            Math.sin(time * 2.2) * 0.12,
            stage.arrive(1.2),
          ),
        );
        bug.matrix.copy(
          upon(
            screen,
            near + 0.2,
            0.62 + (act ? Math.abs(Math.sin(time * 7)) * 0.7 : 0.04),
            0.09,
            0,
            0,
            act ? time * 5 : Math.sin(time * 3) * 0.1,
            stage.arrive(1.25),
          ),
        );
        const shake = rattle.tick(dt);
        pipes.forEach(
          (pipe, i) =>
            (pipe.rotation.z =
              Math.sin(time * 44 + i) * 0.2 * shake +
              Math.sin(time * 1.2 + i) * 0.03),
        );
        swing.rotation.set(0, -0.5, Math.sin(time * 1.3) * 0.2);
        swing.scale.setScalar(stage.arrive(1.3));
        const flip = open.tick(dt);
        kayon.rotation.set(
          -0.1,
          Math.sin(time * 0.8) * 0.3 + (1 - Math.cos(flip * PI)) * PI,
          Math.sin(time * 1.1) * 0.06,
        );
        puff -= dt;
        if (puff < 0) {
          puff = 1.3;
          stage.steam(v3(4.4, 3.2, -9.6), 4);
        }
      },
    };
  },
};
export default indonesia;
