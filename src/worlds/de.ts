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
  gable,
  GROUND,
  guardian,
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

// Germany, as its designers would have it: circle, square and triangle, three
// colours, no ornament. On this very tidy island a train is late, a clock is
// not, and four bins wait for whoever sorts best.
const RED = "#e0281e";
const BLUE = "#1457b8";
const YELLOW = "#ffce00";
const INK = "#16161a";
const CREAM = "#f6f1e6";
const GREY = "#b9b6ae";
const SANS = '"Jost", "Futura", "Century Gothic", sans-serif';

const cube = (
  clay: Clay,
  on: Matrix4,
  w: number,
  h: number,
  d: number,
  tint: string,
  x = 0,
  y = 0,
  z = 0,
) => clay.add(brick(w, h, d), { tint, gloss: 0 }, upon(on, x, y + h / 2, z));

function brandenburg(clay: Clay, on: Matrix4) {
  cube(clay, on, 7.6, 0.4, 2.6, GREY);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 1.34;
    clay.add(
      lathe(
        [
          [0, 0],
          [0.42, 0],
          [0.42, 0.18],
          [0.32, 0.26],
          [0.28, 3.5],
          [0.4, 3.66],
          [0.4, 3.8],
          [0, 3.8],
        ],
        14,
      ),
      { tint: CREAM, gloss: 0 },
      upon(on, x, 0.4, 0.7),
    );
    cube(clay, on, 0.34, 3.8, 1.5, "#e2dccd", x, 0.4, -0.3);
  }
  cube(clay, on, 7.5, 0.7, 2.3, CREAM, 0, 4.2, 0);
  for (let i = 0; i < 18; i++)
    cube(
      clay,
      on,
      0.16,
      0.36,
      0.08,
      i % 2 ? YELLOW : BLUE,
      (i - 8.5) * 0.41,
      4.36,
      1.18,
    );
  cube(clay, on, 7.8, 0.22, 2.5, GREY, 0, 4.9, 0);
  cube(clay, on, 5.2, 0.9, 1.9, CREAM, 0, 5.12, 0);
  // The chariot, drawn by four lions. Nobody has noticed yet.
  const car = upon(on, 0, 6.02, 0);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.62;
    clay.add(
      limb(v3(x, 0.52, -0.3), v3(x, 0.56, 0.4), 0.2, 0.22, 8),
      { tint: "#4aa58c", gloss: 0 },
      car.clone(),
    );
    clay.add(
      ball(0.3, 0.3, 0.24, 10, 7),
      { tint: "#2f7f6c", gloss: 0 },
      upon(car, x, 0.86, 0.5),
    );
    clay.add(
      ball(0.19, 0.19, 0.2, 8, 6),
      { tint: "#4aa58c", gloss: 0 },
      upon(car, x, 0.84, 0.64),
    );
    for (const z of [-0.24, 0.32])
      clay.add(
        limb(v3(x, 0.4, z), v3(x, 0, z + 0.05), 0.09, 0.07, 6),
        { tint: "#4aa58c", gloss: 0 },
        car.clone(),
      );
  }
  clay.add(
    limb(v3(0, 0.3, -0.7), v3(0, 1.4, -0.7), 0.26, 0.18, 8),
    { tint: "#4aa58c", gloss: 0 },
    car.clone(),
  );
  clay.add(
    limb(v3(0.2, 1.2, -0.7), v3(0.46, 2.1, -0.6), 0.05, 0.04, 6),
    { tint: "#4aa58c", gloss: 0 },
    car.clone(),
  );
  clay.add(
    new TorusGeometry(0.2, 0.05, 6, 16),
    { tint: YELLOW, gloss: 0 },
    upon(car, 0.48, 2.3, -0.6),
  );
}

function televisionTower(clay: Clay, x: number, z: number) {
  clay.from(x, GROUND, z, 0.6);
  clay.add(
    lathe(
      [
        [1.0, 0],
        [0.4, 1.3],
        [0.27, 4],
        [0.22, 8.4],
        [0, 8.4],
      ],
      20,
    ),
    { tint: CREAM, gloss: 0 },
    at(x, GROUND, z),
  );
  clay.from(x, GROUND + 8, z, 0.9);
  clay.add(
    ball(1.16, 1.16, 1.16, 26, 18),
    { tint: GREY, gloss: 0 },
    at(x, GROUND + 8.9, z),
  );
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 18; i++) {
      const v = (j - 2) * 0.42;
      const a = (i / 18) * TAU + (j % 2) * 0.17;
      clay.add(
        brick(0.24, 0.24, 0.06),
        { tint: j === 2 ? RED : "#e9e5da", gloss: 0 },
        at(
          x + Math.sin(a) * Math.cos(v) * 1.16,
          GROUND + 8.9 + Math.sin(v) * 1.16,
          z + Math.cos(a) * Math.cos(v) * 1.16,
          0,
          a,
        ).multiply(at(0, 0, 0, -v)),
      );
    }
  for (let i = 0; i < 7; i++)
    clay.add(
      drum(0.15 - i * 0.012, 0.62, 10, 0),
      { tint: i % 2 ? CREAM : RED, gloss: 0 },
      at(x, GROUND + 10.0 + i * 0.62, z),
    );
}

// Beams and plaster, with a roof that means it
function halfTimbered(clay: Clay, on: Matrix4) {
  cube(clay, on, 3.0, 3.6, 2.2, CREAM);
  const beam = (x0: number, y0: number, x1: number, y1: number) =>
    clay.add(
      limb(v3(x0, y0, 1.12), v3(x1, y1, 1.12), 0.09, 0.09, 4),
      { tint: INK, gloss: 0 },
      on.clone(),
    );
  for (const x of [-1.46, -0.5, 0.5, 1.46]) beam(x, 0, x, 3.6);
  for (const y of [0.05, 1.7, 3.56]) beam(-1.46, y, 1.46, y);
  beam(-1.46, 1.7, -0.5, 3.5);
  beam(1.46, 1.7, 0.5, 3.5);
  beam(-1.46, 0.1, -0.5, 1.7);
  for (const [x, y] of [
    [0, 2.3],
    [-1, 0.9],
  ]) {
    cube(clay, on, 0.6, 0.8, 0.08, "#ffe28a", x, y, 1.1);
    cube(clay, on, 0.74, 0.16, 0.2, RED, x, y - 0.14, 1.2);
  }
  cube(clay, on, 0.7, 1.4, 0.1, BLUE, 0.95, 0, 1.12);
  clay.add(gable(3.5, 2.5, 2.7), { tint: RED, gloss: 0 }, upon(on, 0, 3.6, 0));
  clay.add(
    gable(2.7, 1.94, 2.74),
    { tint: CREAM, gloss: 0 },
    upon(on, 0, 3.62, 0),
  );
  for (const s of [-1, 1])
    clay.add(
      limb(v3(0, 5.4, 1.4), v3(1.1 * s, 3.7, 1.4), 0.07, 0.07, 4),
      { tint: INK, gloss: 0 },
      on.clone(),
    );
  cube(clay, on, 0.5, 1.2, 0.5, INK, 0.9, 4.8, -0.3);
}

const germany: Country = {
  look: {
    bright: true,
    fog: "#f1ecdf",
    key: [1.1, 1.06, 1],
    sky: [0.7, 0.7, 0.7],
    ground: [0.44, 0.44, 0.44],
    rim: [0, 0, 0],
    dye: {
      [PAINT.desk]: "#f6f1e6",
      [PAINT.deskSide]: "#16161a",
      [PAINT.deskLeg]: "#e0281e",
      [PAINT.deskFoot]: "#16161a",
      [PAINT.chair]: "#1457b8",
      [PAINT.shirt]: "#ffffff",
      [PAINT.denim]: "#8a5a34",
      [PAINT.denimDeep]: "#5c3a20",
      [PAINT.cuff]: "#2f7a4a",
      [PAINT.button]: "#2f7a4a",
      [PAINT.band]: "#16161a",
      [PAINT.cups]: "#e0281e",
      [PAINT.lamp]: "#16161a",
      [PAINT.lampLight]: "#e0281e",
      [PAINT.lampBase]: "#16161a",
      [PAINT.machine]: "#d9d5ca",
      [PAINT.keyboard]: "#ffce00",
      "#7cc46a": "#e0281e",
      "#0a47d8": "#1457b8",
      "#062fa0": "#0f3f86",
      "#2e8bff": "#1457b8",
      "#7db8ff": "#8fb2e0",
    },
    // Screen printing: three flat tones and nothing in between. The darkest is
    // ruled with a pen, always at the same angle.
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 g = gl_FragCoord.xy / uDot;
        float a = smoothstep(0.42, 0.43, key), b = smoothstep(0.13, 0.14, key);
        vec3 c = tint * mix(0.74, 1.04, a);
        float rule = smoothstep(0.52, 0.4, abs(fract((g.x + g.y) / 5.0) - 0.5) * 2.0);
        c = mix(mix(c, tint * 0.4, rule * 0.85), c, b);
        float grain = hash(floor(g * 1.5));
        return c * (0.965 + grain * 0.07);
      }`,
  },
  sky: {
    // A poster. The large shapes turn, very slowly, about each other.
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = vec3(0.957, 0.938, 0.888);
        float e = 0.0012;
        // A quarter of a circle, a bar, a ring, a triangle: pale where one reads
        vec2 q = p - vec2(-0.5, -0.29);
        float d = length(q) - 0.36;
        c = mix(c, vec3(0.93, 0.89, 0.76), smoothstep(e, -e, d));
        d = length(q) - 0.21;
        c = mix(c, vec3(0.955, 0.925, 0.84), smoothstep(e, -e, d));
        q = p - vec2(0.36, 0.17);
        d = abs(length(q) - 0.155) - 0.036;
        c = mix(c, mix(vec3(0.93, 0.83, 0.79), vec3(0.8, 0.86, 0.93), step(0.0, dot(q, vec2(cos(t * 1.2), sin(t * 1.2))))), smoothstep(e, -e, d));
        // Five lines across; on a phone they start to the right of the headline
        vec2 from = vec2(max(262.0, uSize.x * 0.6), 192.0);
        vec2 mid = uSize.x < 761.0 ? vec2(from.x - uSize.x * 0.5, uSize.y * 0.5 - from.y) / max(uSize.x, uSize.y) + vec2(0.197, -0.138) : vec2(-0.12, 0.16);
        q = mat2(0.819, 0.574, -0.574, 0.819) * (p - mid);
        for (int i = 0; i < 5; i++) {
          float y = q.y - float(i) * 0.017;
          c = mix(c, vec3(0.86, 0.84, 0.8), smoothstep(e, -e, abs(y) - 0.0032) * step(abs(q.x + 0.05 * sin(t * 2.0 + float(i))), 0.24));
        }
        float s = t * 0.5;
        q = mat2(cos(s), -sin(s), sin(s), cos(s)) * (p - vec2(0.15, -0.2));
        d = max(abs(q.x) * 0.866 + q.y * 0.5, -q.y) - 0.07;
        c = mix(c, vec3(0.97, 0.9, 0.66), smoothstep(e, -e, d));
        // A grid travels with the page
        vec2 m = abs(fract(g / 96.0) - 0.5);
        c -= 0.022 * smoothstep(0.494, 0.497, max(m.x, m.y));
        c = mix(c, c * mix(vec3(1.0), a + 0.6, 0.3), cloud(p, vec2(-0.4, 0.25), 0.2) * 0.35);
        return c * (0.985 + 0.03 * hash(floor(g)));
      }`,
    specks: {
      amount: 40,
      size: [8, 20],
      palette: [RED, BLUE, YELLOW, INK],
      fall: 26,
      sway: 18,
      spin: 0.12,
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float k = floor(fract(seed * 13.7) * 4.0);
          float d = k < 1.0 ? length(q) - 0.6 : k < 2.0 ? max(abs(q.x), abs(q.y)) - 0.5
            : k < 3.0 ? max(abs(q.x) * 0.866 + q.y * 0.5, -q.y) - 0.36 : abs(length(q) - 0.5) - 0.13;
          return vec4(tint, smoothstep(0.05, -0.05, d));
        }`,
    },
  },
  haze: 0.9,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "flute",
  // Ode an die Freude
  song: [
    [4, 1],
    [4, 1],
    [5, 1],
    [7, 1],
    [7, 1],
    [5, 1],
    [4, 1],
    [2, 1],
    [0, 1],
    [0, 1],
    [2, 1],
    [4, 1],
    [4, 1.5],
    [2, 0.5],
    [2, 2],
    [4, 1],
    [4, 1],
    [5, 1],
    [7, 1],
    [7, 1],
    [5, 1],
    [4, 1],
    [2, 1],
    [0, 1],
    [0, 1],
    [2, 1],
    [4, 1],
    [2, 1.5],
    [0, 0.5],
    [0, 2],
  ],
  beat: 0.3,
  gate(clay) {
    const frame = (
      points: readonly (readonly [number, number])[],
      tint: string,
      z: number,
      r: number,
    ) =>
      points.forEach(([x, y], i) => {
        const [u, v] = points[(i + 1) % points.length];
        clay.add(limb(v3(x, y, z), v3(u, v, z), r, r, 8), { tint, gloss: 0 });
      });
    frame(
      [
        [-1.25, -1.25],
        [1.25, -1.25],
        [1.25, 1.25],
        [-1.25, 1.25],
      ],
      RED,
      0,
      0.13,
    );
    clay.add(
      new TorusGeometry(1.2, 0.13, 10, 64),
      { tint: BLUE, gloss: 0 },
      at(0, 0, -0.5),
    );
    frame(
      [
        [-1.6, -1.05],
        [1.6, -1.05],
        [0, 1.72],
      ],
      YELLOW,
      -1.0,
      0.13,
    );
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const set = new Clay();
    const y = GROUND;
    // No rock: a stack of solids
    set.from(0, y, 0, 0);
    set.add(
      lathe(
        [
          [0, -0.42],
          [9.3, -0.42],
          [9.3, 0],
          [0, 0],
        ],
        72,
      ),
      { tint: INK, gloss: 0 },
      at(0, y, 0),
    );
    set.add(
      lathe(
        [
          [9.12, 0.02],
          [0, 0.02],
        ],
        72,
      ),
      { tint: CREAM, gloss: 0 },
      at(0, y, 0),
    );
    set.add(
      lathe(
        [
          [0, -1.5],
          [6.8, -1.5],
          [6.8, -0.42],
          [0, -0.42],
        ],
        64,
      ),
      { tint: RED, gloss: 0 },
      at(0, y, 0),
    );
    set.add(
      lathe(
        [
          [0, -2.7],
          [4.4, -2.7],
          [4.4, -1.5],
          [0, -1.5],
        ],
        48,
      ),
      { tint: YELLOW, gloss: 0 },
      at(0, y, 0),
    );
    set.add(
      lathe(
        [
          [0, -5.0],
          [2.3, -2.7],
          [0, -2.7],
        ],
        36,
      ),
      { tint: BLUE, gloss: 0 },
      at(0, y, 0),
    );
    // The floor plan
    set.add(
      segment(
        [
          [5.7, 0],
          [0, 0],
        ],
        0,
        PI / 2,
        24,
      ),
      { tint: YELLOW, gloss: 0 },
      at(0, y + 0.04, 0),
    );
    set.add(
      segment(
        [
          [5.7, 0],
          [0, 0],
        ],
        PI,
        PI / 2,
        24,
      ),
      { tint: BLUE, gloss: 0 },
      at(0, y + 0.04, 0),
    );
    set.add(
      lathe(
        [
          [2.7, 0],
          [0, 0],
        ],
        40,
      ),
      { tint: RED, gloss: 0 },
      at(0, y + 0.06, 0),
    );
    set.add(
      lathe(
        [
          [1.5, 0],
          [0, 0],
        ],
        40,
      ),
      { tint: CREAM, gloss: 0 },
      at(0, y + 0.08, 0),
    );
    // One track, exactly parallel
    lane(set, 7.7, 1.9, { tint: "#d2cec2", gloss: 0 });
    for (const r of [7.36, 8.04])
      set.add(
        new TorusGeometry(r, 0.045, 5, 90),
        { tint: INK, gloss: 0 },
        at(0, y + 0.13, 0, PI / 2),
      );
    along(7.7, 56, (on) =>
      set.add(brick(1.2, 0.05, 0.2), { tint: "#8f8a7e", gloss: 0 }, on),
    );

    const highest = [
      skyline(stage, 0.88, (clay) => {
        clay.from(-5.2, y, -7.0, 0.5);
        brandenburg(clay, place(-5.0, -7.2, 0.14, 1.02));
      }),
      skyline(stage, 0.8, (clay) => televisionTower(clay, 6.0, -8.0), [6, -8]),
    ];
    set.from(8.3, y, -4.4, 0.7);
    halfTimbered(set, place(8.2, -4.6, -0.42));
    // A slab block, windows in rows, its name down the side
    set.from(-9.0, y, -4.2, 0.65);
    const block = place(-8.9, -4.0, 0.5);
    cube(set, block, 2.0, 5.2, 1.6, CREAM);
    for (let j = 0; j < 5; j++)
      cube(
        set,
        block,
        1.1,
        0.6,
        0.06,
        j % 2 ? "#8fb2e0" : INK,
        0.36,
        0.5 + j * 0.95,
        0.8,
      );
    cube(set, block, 2.3, 0.16, 1.9, RED, 0, 5.2, 0);
    for (let j = 0; j < 4; j++)
      cube(set, block, 0.9, 0.07, 0.5, YELLOW, 0.4, 1.3 + j * 0.95, 1.0);

    // Four bins, and there will be questions
    [
      [YELLOW, 6.3],
      [BLUE, 7.1],
      ["#8a5a34", 7.9],
      [INK, 8.7],
    ].forEach(([tint, x], i) => {
      const on = place(x as number, -1.5 + i * 0.2, -0.4 - i * 0.05);
      set.from(x as number, y, -1.4, 0.8 + i * 0.07);
      set.add(
        brick(0.66, 1.24, 0.66),
        { tint: "#6f6c66", gloss: 0 },
        upon(on, 0, 0.72, 0),
      );
      set.add(
        brick(0.72, 0.16, 0.76),
        { tint: tint as string, gloss: 0 },
        upon(on, 0, 1.42, 0.02, 0.06),
      );
      set.add(
        brick(0.4, 0.4, 0.02),
        { tint: tint as string, gloss: 0 },
        upon(on, 0, 0.9, 0.34),
      );
      for (const s of [-1, 1])
        set.add(
          drum(0.13, 0.08, 10).applyMatrix4(at(0, 0, 0, 0, 0, PI / 2)),
          { tint: INK, gloss: 0 },
          upon(on, 0.32 * s, 0.13, -0.3),
        );
    });

    // The lion from Bavaria, in white and blue
    set.from(4.9, y, 2.9, 1.0);
    const cousin = place(4.9, 2.9, -0.32, 1.04);
    guardian(set, cousin, {
      fur: "#ffffff",
      mane: "#4a9be0",
      muzzle: "#dff0ff",
      base: "#1457b8",
      phones: RED,
      gloss: 0,
    });
    for (let i = 0; i < 12; i++) {
      const [u, v] = [(i % 6) - 2.5, i > 5 ? 1 : 0];
      set.add(
        plate(
          polygon([
            [-0.13, 0],
            [0, -0.18],
            [0.13, 0],
            [0, 0.18],
          ]),
          0.02,
          0,
        ),
        { tint: "#ffffff", gloss: 0 },
        upon(cousin, u * 0.27 + v * 0.13, 0.15 + v * 0.14, 1.01),
      );
    }
    // A garden lion, not to be mistaken for a gnome
    set.from(-2.9, y, 4.9, 1.1);
    const gnome = place(-2.7, 5.0, 0.3, 0.42);
    guardian(set, gnome, { phones: null, gloss: 0 });
    set.add(
      lathe(
        [
          [0.62, 0],
          [0.44, 0.6],
          [0.2, 1.3],
          [0, 1.7],
        ],
        16,
      ),
      { tint: RED, gloss: 0 },
      upon(gnome, 0, 2.55, 0.34, -0.12),
    );

    // On the desk: cherry cake in clean layers, a mug, a fax that still works
    set.from(-6.2, 0, 0.8, 0.7);
    set.add(
      drum(1.0, 0.06, 30, 0),
      { tint: "#ffffff", gloss: 0 },
      at(-6.2, 0, 0.8),
    );
    ["#4a2518", CREAM, RED, "#4a2518", CREAM].forEach((tint, i) =>
      set.add(
        segment(
          [
            [0, 0.2],
            [0.82, 0.2],
            [0.82, 0],
            [0, 0],
          ],
          0.95,
          TAU * 0.8,
          26,
        ),
        { tint, gloss: 0 },
        at(-6.2, 0.06 + i * 0.2, 0.8),
      ),
    );
    for (const a of [0.95, 0.95 + TAU * 0.8])
      ["#4a2518", CREAM, RED, "#4a2518", CREAM].forEach((tint, i) =>
        set.add(
          brick(0.82, 0.2, 0.02),
          { tint, gloss: 0 },
          at(
            -6.2 + Math.sin(a) * 0.41,
            0.16 + i * 0.2,
            0.8 + Math.cos(a) * 0.41,
            0,
            a - PI / 2,
          ),
        ),
      );
    for (let i = 0; i < 6; i++) {
      const a = 1.4 + i * 0.86;
      set.add(
        lathe(
          [
            [0.17, 0],
            [0.12, 0.1],
            [0, 0.17],
          ],
          10,
        ),
        { tint: "#ffffff", gloss: 0 },
        at(-6.2 + Math.sin(a) * 0.58, 1.06, 0.8 + Math.cos(a) * 0.58),
      );
      set.add(
        ball(0.11, 0.11, 0.11, 10, 8),
        { tint: RED, gloss: 0 },
        at(-6.2 + Math.sin(a) * 0.58, 1.27, 0.8 + Math.cos(a) * 0.58),
      );
    }
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0],
          [0.42, 0],
          [0.42, 0.98],
          [0, 0.98],
        ],
        24,
      ),
      { tint: YELLOW, gloss: 0 },
      at(-2.95, 0, 1.1),
    );
    for (let i = 0; i < 10; i++)
      set.add(
        brick(0.12, 0.7, 0.04),
        { tint: "#f2a900", gloss: 0 },
        at(
          -2.95 + Math.sin(i * 0.628) * 0.42,
          0.46,
          1.1 + Math.cos(i * 0.628) * 0.42,
          0,
          i * 0.628,
        ),
      );
    set.add(
      new TorusGeometry(0.27, 0.07, 6, 18, PI),
      { tint: "#f2a900", gloss: 0 },
      at(-2.54, 0.5, 1.1, 0, 0, -PI / 2),
    );
    for (let i = 0; i < 8; i++)
      set.add(
        ball(0.2, 0.15, 0.2, 10, 7),
        { tint: "#ffffff", gloss: 0 },
        at(
          -2.95 + Math.cos(i * 2.4) * 0.24,
          1.02 + (i % 2) * 0.08,
          1.1 + Math.sin(i * 2.4) * 0.24,
        ),
      );
    set.from(6.6, 0, 1.0, 1.05);
    const fax = at(6.55, 0, 1.0, 0, -0.16);
    set.add(
      box(1.5, 0.42, 1.1, 0.05),
      { tint: "#d9d5ca", gloss: 0 },
      upon(fax, 0, 0.21, 0),
    );
    set.add(
      box(0.3, 0.2, 0.96, 0.05),
      { tint: INK, gloss: 0 },
      upon(fax, -0.55, 0.5, 0),
    );
    for (const z of [-0.36, 0.36])
      set.add(
        box(0.36, 0.2, 0.26, 0.06),
        { tint: INK, gloss: 0 },
        upon(fax, -0.55, 0.62, z),
      );
    for (let i = 0; i < 9; i++)
      set.add(
        brick(0.12, 0.05, 0.1),
        { tint: i === 4 ? RED : CREAM, gloss: 0 },
        upon(fax, 0.05 + (i % 3) * 0.18, 0.44, 0.02 + Math.floor(i / 3) * 0.15),
      );
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [90, 520],
        size: [0.7, 4.1],
        on: upon(block, -0.58, 2.9, 0.82),
        glow: 0.1,
        draw(c, w, h) {
          c.fillStyle = "#f6f1e6";
          c.fillRect(0, 0, w, h);
          [..."LÖWENHAUS"].forEach((letter, i) =>
            write(
              c,
              letter,
              w / 2,
              ((i + 0.5) / 9) * h,
              54,
              w,
              "#16161a",
              SANS,
              900,
            ),
          );
        },
      },
      {
        px: [340, 110],
        size: [2.7, 0.87],
        on: at(0, -1.0, 1.75),
        glow: 0.4,
        draw(c, w, h) {
          c.fillStyle = "#1457b8";
          c.fillRect(0, 0, w, h);
          write(
            c,
            "Gleis 1 · Berlin – Leipzig",
            w / 2,
            32,
            28,
            w - 24,
            "#ffffff",
            SANS,
            700,
          );
          c.fillStyle = "#ffffff";
          c.fillRect(12, 56, w - 24, 42);
          write(
            c,
            "heute ca. 404 Minuten später",
            w / 2,
            79,
            25,
            w - 40,
            "#1457b8",
            SANS,
            700,
          );
        },
      },
    ]);

    // Paper comes out of the fax for as long as somebody sends
    const page = prints(stage, [
      {
        px: [160, 200],
        size: [0.86, 1.08],
        on: at(0, 0.54, 0),
        draw(c, w, h) {
          c.fillStyle = "#ffffff";
          c.fillRect(0, 0, w, h);
          write(c, "ANTRAG", w / 2, 28, 30, w - 20, "#16161a", SANS, 900);
          write(
            c,
            "auf Genehmigung",
            w / 2,
            54,
            17,
            w - 20,
            "#16161a",
            SANS,
            500,
          );
          write(
            c,
            "eines Antrags",
            w / 2,
            74,
            17,
            w - 20,
            "#16161a",
            SANS,
            500,
          );
          c.fillStyle = "#b9b6ae";
          for (let i = 0; i < 5; i++)
            c.fillRect(18, 94 + i * 13, w - 36 - (i % 2) * 30, 5);
          c.strokeStyle = "#e0281e";
          c.lineWidth = 4;
          c.beginPath();
          c.arc(w - 40, h - 34, 22, 0, TAU);
          c.stroke();
          write(c, "OK", w - 40, h - 33, 20, 40, "#e0281e", SANS, 900);
        },
      },
    ]);
    page.position.set(6.7, 0.36, 0.52);
    page.rotation.set(-0.3, -0.16, 0);

    // A cuckoo clock as tall as a cub, set to the time in Berlin
    const clock = thing(stage, (clay) => {
      const brown = { tint: "#6b3f22", gloss: 0 };
      clay.add(brick(1.7, 1.9, 0.8), brown, at(0, 3.0, 0));
      clay.add(
        plate(
          polygon([
            [-1.35, 0],
            [1.35, 0],
            [0, 1.4],
          ]),
          1.0,
          0,
        ),
        { tint: "#3f7a3a", gloss: 0 },
        at(0, 3.9, 0),
      );
      clay.add(
        plate(
          polygon([
            [-0.92, 0],
            [0.92, 0],
            [0, 0.96],
          ]),
          1.06,
          0,
        ),
        brown,
        at(0, 3.92, 0),
      );
      clay.add(
        drum(0.66, 0.08, 32, 0).applyMatrix4(at(0, 0, 0, PI / 2)),
        { tint: CREAM, gloss: 0 },
        at(0, 2.9, 0.38),
      );
      for (let i = 0; i < 12; i++)
        clay.add(
          brick(0.05, i % 3 ? 0.1 : 0.2, 0.03),
          { tint: INK, gloss: 0 },
          at(
            Math.sin((i / 12) * TAU) * 0.54,
            2.9 + Math.cos((i / 12) * TAU) * 0.54,
            0.47,
            0,
            0,
            -(i / 12) * TAU,
          ),
        );
      clay.add(
        brick(0.7, 0.62, 0.06),
        { tint: INK, gloss: 0 },
        at(0, 4.28, 0.54),
      );
      for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++)
          clay.add(
            ball(0.2, 0.09, 0.07, 8, 5),
            { tint: "#3f7a3a", gloss: 0 },
            at(
              (0.84 + (k % 2) * 0.16) * s,
              2.2 + k * 0.44,
              0.44,
              0,
              0,
              0.7 * s,
            ),
          );
        clay.add(
          limb(
            v3(0.34 * s, 2.0, 0.1),
            v3(0.34 * s, 0.9 + s * 0.28, 0.1),
            0.02,
            0.02,
            4,
          ),
          INK,
        );
        clay.add(
          ball(0.13, 0.3, 0.13, 9, 7),
          { tint: "#8a5a34", gloss: 0 },
          at(0.34 * s, 0.66 + s * 0.28, 0.1),
        );
      }
      clay.add(limb(v3(0, 0, -0.3), v3(0, 2.2, -0.3), 0.09, 0.09, 6), INK);
      clay.add(drum(0.6, 0.1, 20, 0), INK, at(0, 0, -0.2));
    });
    clock.position.set(-5.3, y, 2.7);
    clock.rotation.y = 0.34;
    const bird = thing(
      stage,
      (clay) => {
        guardian(clay, at(0, -0.36, -0.3, 0, 0, 0, 0.3), {
          phones: RED,
          gloss: 0,
        });
        clay.add(brick(0.14, 0.1, 0.9), YELLOW, at(0, -0.4, -0.5));
      },
      clock,
    );
    const swing = thing(
      stage,
      (clay) => {
        clay.add(limb(v3(0, 0, 0), v3(0, -1.2, 0), 0.03, 0.03, 5), INK);
        clay.add(
          drum(0.22, 0.05, 20, 0).applyMatrix4(at(0, 0, 0, PI / 2)),
          { tint: YELLOW, gloss: 0 },
          at(0, -1.3, 0),
        );
      },
      clock,
    );
    swing.position.set(0, 2.1, 0.24);
    const hands = [
      [0.34, 0.075],
      [0.52, 0.05],
    ].map(([long, w], i) => {
      const node = thing(
        stage,
        (clay) =>
          clay.add(
            brick(w, long, 0.03),
            { tint: i ? RED : INK, gloss: 0 },
            at(0, long / 2 - 0.04, 0),
          ),
        clock,
      );
      node.position.set(0, 2.9, 0.49 + i * 0.03);
      return node;
    });
    const now = () => {
      const [h, m] = new Intl.DateTimeFormat("de-DE", {
        timeZone: "Europe/Berlin",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
        .format(new Date())
        .split(":");
      return [Number(h), Number(m), `${h}:${m}`] as const;
    };

    // The train
    const cars = [0, 1, 2, 3, 4].map((i) =>
      thing(stage, (clay) => {
        const white = { tint: "#ffffff", gloss: 0 };
        const ends = i === 0 || i === 4;
        clay.add(
          box(0.94, 0.86, 1.62, ends ? 0.3 : 0.1, 3),
          white,
          at(0, 0.66, 0),
        );
        if (ends)
          clay.add(
            ball(0.46, 0.4, 0.62, 14, 10),
            white,
            at(0, 0.6, i ? -0.72 : 0.72),
          );
        clay.add(
          brick(0.96, 0.1, 1.5),
          { tint: RED, gloss: 0 },
          at(0, 0.42, 0),
        );
        clay.add(
          brick(0.96, 0.26, 1.34),
          { tint: INK, gloss: 0 },
          at(0, 0.78, 0),
        );
        if (ends)
          clay.add(
            brick(0.56, 0.24, 0.2),
            { tint: INK, gloss: 0 },
            at(0, 0.8, i ? -1.0 : 1.0, i ? -0.5 : 0.5),
          );
        for (const z of [-0.46, 0.46])
          clay.add(
            brick(0.7, 0.2, 0.4),
            { tint: "#6f6c66", gloss: 0 },
            at(0, 0.18, z),
          );
      }),
    );

    // A hat with a feather, a pretzel as large as a steering wheel
    thing(
      stage,
      (clay) => {
        const felt = { tint: "#2f7a4a", gloss: 0 };
        const on = at(0, 1.92, -0.1, 0.18, 0, -0.08);
        clay.add(
          lathe(
            [
              [0, -0.02],
              [1.7, 0.1],
              [1.78, 0.18],
              [1.66, 0.16],
              [0.98, 0.08],
              [0.9, 0.6],
              [0.66, 1.1],
              [0.3, 1.22],
              [0, 1.1],
            ],
            36,
          ),
          felt,
          on.clone(),
        );
        clay.add(
          lathe(
            [
              [1.0, 0.1],
              [0.98, 0.34],
              [0.92, 0.36],
            ],
            32,
          ),
          { tint: RED, gloss: 0 },
          on.clone(),
        );
        for (const r of [0, 0.09])
          clay.add(
            new TorusGeometry(0.99 - r * 0.3, 0.035, 5, 32),
            { tint: YELLOW, gloss: 0 },
            upon(on, 0, 0.16 + r, 0, PI / 2),
          );
        for (let i = 0; i < 3; i++)
          clay.add(
            cord(
              [
                [0.86, 0.3, 0.3],
                [1.1 + i * 0.1, 1.0, 0.1 - i * 0.12],
                [1.0 + i * 0.3, 1.9 - i * 0.2, -0.3 - i * 0.2],
              ],
              (t) => Math.sin(Math.min(1, t * 0.9 + 0.12) * PI) * 0.15 + 0.015,
              12,
              6,
            ).applyMatrix4(on),
            { tint: [CREAM, RED, YELLOW][i], gloss: 0 },
          );
      },
      head,
    );
    const pretzel = thing(
      stage,
      (clay) => {
        const crust = { tint: "#a4561f", to: "#c9762c", gloss: 0 };
        clay.add(
          cord(
            [
              [-0.5, -0.66, 0.2],
              [-0.12, -0.04, 0.2],
              [0.26, 0.46, 0.02],
              [0.72, 0.74, 0],
              [1.1, 0.42, 0],
              [0.98, -0.32, 0],
              [0.42, -0.84, 0],
              [0, -0.92, 0],
              [-0.42, -0.84, 0],
              [-0.98, -0.32, 0],
              [-1.1, 0.42, 0],
              [-0.72, 0.74, 0],
              [-0.26, 0.46, 0.1],
              [0.12, -0.04, 0.02],
              [0.5, -0.66, 0.2],
            ],
            (t) => 0.12 + 0.12 * Math.sin(t * PI) ** 1.6,
            110,
            10,
          ),
          crust,
        );
        for (let i = 0; i < 26; i++) {
          const a = -PI * 0.92 + (i / 25) * PI * 0.84;
          clay.add(
            brick(0.09, 0.09, 0.06),
            { tint: "#ffffff", gloss: 0 },
            at(
              Math.cos(a) * 0.98 + (i % 2) * 0.05,
              -0.06 + Math.sin(a) * 0.82,
              0.22 - (i % 3) * 0.02,
              i,
              i,
              0,
            ),
          );
        }
      },
      arm,
    );
    pretzel.position.copy(hand).add(v3(0.06, 1.02, 0.02));
    pretzel.rotation.y = -0.2;

    const cuckoo = pulse(3);
    const beep = pulse(4);
    const rush = pulse(4);
    let turn = 0.4;
    return {
      taps: [
        {
          at: v3(0, y + 0.8, 7.7),
          r: 2.5,
          say: "Heute nur 404 Minuten Verspätung. Fast pünktlich! 🚄",
          go() {
            rush.kick();
            stage.tune([7, 4, 0], 0.24);
          },
        },
        {
          at: v3(-5.3, -1.0, 2.8),
          r: 1.5,
          get say() {
            return `Kuckuck! In Berlin ist es ${now()[2]} Uhr. Ganz genau.`;
          },
          go() {
            cuckoo.kick();
            stage.tune([7, 4, null, 7, 4], 0.3);
          },
        },
        {
          at: v3(-5.0, 0.6, -7),
          r: 3.0,
          say: "Das einzige Tor, das nie ein Update braucht",
          go: () => stage.tune([4, 4, 5, 7], 0.2),
        },
        {
          at: v3(6.0, 4.9, -8),
          r: 1.9,
          say: "Fernsehturm: bester Empfang der Stadt 📡",
          go: () => stage.tune([12, 16, 19, 24], 0.1),
        },
        {
          at: v3(7.5, -3.2, -1.1),
          r: 1.5,
          say: "Gelb, Blau, Bio, Rest. Auch mein Papierkorb hat vier Unterordner ♻️",
          go: () =>
            [0, 0.16, 0.32, 0.48].forEach((d, i) =>
              stage.drums(120 + i * 40, d, 0.2),
            ),
        },
        {
          at: v3(4.9, -2.3, 2.9),
          r: 1.5,
          say: "Mein Vetter aus Bayern. Er sagt zu jedem Release: Passt scho.",
          go: () => stage.tune([0, 4, 7, 4, 0], 0.16),
        },
        {
          at: v3(-6.2, 0.6, 0.8),
          r: 0.9,
          say: "Fünf Schichten, sauber getrennt. So geht Architektur 🍒",
          go: () => stage.tune([0, 2, 4, 5, 7], 0.1),
        },
        {
          at: v3(6.55, 0.6, 0.9),
          r: 0.9,
          say: "Das Fax ist da! Bitte zweimal ausdrucken und einmal zurückfaxen 📠",
          go() {
            beep.kick();
            stage.tune([22, 26, 22, 26, 22, 26, 29], 0.09);
          },
        },
        {
          at: v3(-2.95, 0.6, 1.1),
          r: 0.6,
          say: "Das ist Apfelschorle. Ehrlich.",
          go: () => stage.tune([12, 7, 12], 0.12),
        },
        {
          at: v3(-2.7, y + 0.6, 5.0),
          r: 0.8,
          say: "Kein Gartenzwerg. Gartenlöwe.",
          go: () => stage.tune([19, 16], 0.12),
        },
      ],
      tick(time, dt) {
        for (const fit of highest) fit();
        turn -= dt * (0.2 + rush.tick(dt) * 1.2);
        cars.forEach((car, i) => {
          circle(car, 7.7, turn + i * 0.226, y + 0.1);
          car.rotation.y += PI;
          car.scale.setScalar(stage.arrive(1.0 + i * 0.05));
        });
        clock.scale.setScalar(0.98 * stage.arrive(1.0));
        const out = Math.min(1, Math.sin(cuckoo.tick(dt) * PI) * 1.6);
        bird.position.set(0, 4.2, -0.2 + out * 1.0);
        bird.scale.setScalar(0.4 + out * 0.6);
        bird.rotation.x =
          out > 0.9 ? Math.max(0, Math.sin(time * 14)) * 0.3 : 0;
        swing.rotation.z = Math.sin(time * PI) * 0.3;
        const [h, m] = now();
        hands[0].rotation.z = -((h % 12) / 12 + m / 720) * TAU;
        hands[1].rotation.z = -(m / 60) * TAU;
        const sent = beep.tick(dt);
        page.scale.set(
          1,
          sent ? 1.0 - Math.abs(sent - 0.5) * 1.2 + 0.2 : 0.62,
          1,
        );
        page.visible = stage.arrive(1.3) > 0.5;
      },
    };
  },
};
export default germany;
