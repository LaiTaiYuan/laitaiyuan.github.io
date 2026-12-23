import { BoxGeometry, TorusGeometry } from "three";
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
  facets,
  GROUND,
  guardian,
  island,
  lane,
  loop,
  PI,
  place,
  prints,
  pulse,
  segment,
  skyline,
  swarm,
  thing,
  tree,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// France, around seven in the evening, seen by a painter: everything is made
// of brush strokes. A café with a striped awning, the tower that sparkles on
// the hour, a balloon, boats on the river, and an easel with a self-portrait.
const NAVY = "#2a2f63";
const RED = "#e2374a";
const CREAM = "#fff3dc";
const GOLD = "#f5b942";
const SIGN = '"Limelight", "Playfair Display", Georgia, serif';

// Four legs that lean together, floors, lattice in between
function eiffel(clay: Clay, on: Matrix4) {
  const iron = { tint: "#8a5a6c", to: "#c98a7a", gloss: 0.15 };
  const half = (y: number) => 0.13 + 2.05 * Math.pow(1 - y / 12.4, 2.5);
  const levels = [0, 1.15, 2.2, 3.1, 4.1, 5.2, 6.4, 7.7, 9.1, 10.6];
  for (let i = 0; i < levels.length - 1; i++) {
    const [y0, y1] = [levels[i], levels[i + 1]];
    const [a, b] = [half(y0), half(y1)];
    const thick = 0.2 - i * 0.013;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        clay.add(
          limb(
            v3(a * sx, y0, a * sz),
            v3(b * sx, y1, b * sz),
            thick,
            thick * 0.92,
            5,
          ),
          iron,
          on.clone(),
        );
    for (let side = 0; side < 4; side++) {
      const turn = upon(on, 0, 0, 0, 0, (side * PI) / 2);
      if (i > 0) {
        clay.add(
          limb(v3(-a, y0, a), v3(b, y1, b), 0.055, 0.055, 4),
          iron,
          turn.clone(),
        );
        clay.add(
          limb(v3(a, y0, a), v3(-b, y1, b), 0.055, 0.055, 4),
          iron,
          turn.clone(),
        );
        clay.add(
          limb(v3(-b, y1, b), v3(b, y1, b), 0.06, 0.06, 4),
          iron,
          turn.clone(),
        );
      } else {
        // The arch at the foot
        clay.add(
          cord(
            [
              [-a * 0.86, 0.1, a],
              [-a * 0.56, 1.0, a * 0.93],
              [0, 1.5, a * 0.88],
              [a * 0.56, 1.0, a * 0.93],
              [a * 0.86, 0.1, a],
            ],
            0.09,
            18,
            5,
          ).applyMatrix4(turn),
          iron,
        );
      }
    }
  }
  for (const [y, h] of [
    [2.3, 0.3],
    [4.3, 0.24],
    [10.6, 0.3],
  ]) {
    const w = half(y) * 2 + 0.5;
    clay.add(
      brick(w, h, w),
      { tint: "#a86d72", gloss: 0.1 },
      upon(on, 0, y, 0),
    );
    clay.add(
      brick(w + 0.14, 0.07, w + 0.14),
      { tint: "#ffd98a", glow: 0.7 },
      upon(on, 0, y + h / 2, 0),
    );
  }
  clay.add(
    limb(v3(0, 10.7, 0), v3(0, 12.6, 0), 0.12, 0.03, 6),
    iron,
    on.clone(),
  );
}

// A block of flats of Haussmann's: stone, balconies, a zinc roof with chimneys
function flats(
  clay: Clay,
  on: Matrix4,
  w: number,
  h: number,
  stone: string,
  seed: number,
) {
  const roll = dice(seed);
  clay.add(
    brick(w, h, 1.7),
    { tint: stone, gloss: 0.05 },
    upon(on, 0, h / 2, 0),
  );
  const floors = Math.floor(h / 1.12);
  const across = Math.round(w / 0.72);
  for (let j = 1; j < floors; j++) {
    for (let i = 0; i < across; i++)
      clay.add(
        brick(0.32, 0.68, 0.05),
        roll() > 0.45
          ? { tint: "#ffe09a", glow: 0.6 }
          : { tint: "#6f7db5", gloss: 0.7 },
        upon(on, ((i + 0.5) / across - 0.5) * w, j * 1.12 + 0.42, 0.86),
      );
    clay.add(
      brick(w + 0.1, 0.1, 0.3),
      { tint: NAVY, gloss: 0.3 },
      upon(on, 0, j * 1.12 + 0.02, 0.92),
    );
  }
  const slope = facets(
    new BoxGeometry(w + 0.16, 1.3, 1.86).translate(0, 0.65, 0),
  );
  const p = slope.getAttribute("position");
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 1) p.setXYZ(i, p.getX(i) * 0.86, 1.3, p.getZ(i) * 0.6);
  slope.computeVertexNormals();
  clay.add(slope, { tint: "#6d78a8", gloss: 0.2 }, upon(on, 0, h, 0));
  for (let i = 0; i < across - 1; i++) {
    clay.add(
      brick(0.4, 0.6, 0.3),
      { tint: CREAM, gloss: 0.1 },
      upon(on, ((i + 1) / across - 0.5) * w, h + 0.5, 0.76),
    );
    clay.add(
      brick(0.24, 0.42, 0.05),
      { tint: "#ffe09a", glow: 0.6 },
      upon(on, ((i + 1) / across - 0.5) * w, h + 0.5, 0.93),
    );
  }
  for (const x of [-0.36, 0.3]) {
    clay.add(brick(0.5, 0.7, 0.4), "#c9836d", upon(on, x * w, h + 1.5, -0.2));
    for (const k of [-0.13, 0.13])
      clay.add(drum(0.07, 0.24, 7), RED, upon(on, x * w + k, h + 1.84, -0.2));
  }
}

const france: Country = {
  look: {
    bright: true,
    fog: "#f3cfd3",
    key: [1.1, 0.92, 0.74],
    sky: [0.7, 0.62, 0.82],
    ground: [0.5, 0.3, 0.42],
    rim: [0.5, 0.34, 0.3],
    dye: {
      [PAINT.desk]: "#d79a63",
      [PAINT.deskSide]: "#a8623f",
      [PAINT.deskLeg]: "#2a2f63",
      [PAINT.deskFoot]: "#1d2148",
      [PAINT.chair]: "#e2374a",
      [PAINT.shirt]: "#fff8ec",
      [PAINT.denim]: "#2f3b86",
      [PAINT.denimDeep]: "#222a62",
      [PAINT.cuff]: "#8f9be0",
      [PAINT.band]: "#e2374a",
      [PAINT.cups]: "#2a2f63",
      [PAINT.lamp]: "#2f8f86",
      [PAINT.lampLight]: "#6fc2ae",
      [PAINT.lampBase]: "#1f6660",
      [PAINT.machine]: "#fff3dc",
      [PAINT.keyboard]: "#e2374a",
      "#7cc46a": "#6fc2ae",
      "#0a47d8": "#3a4a9c",
      "#062fa0": "#2a3576",
      "#2e8bff": "#7f9be8",
      "#7db8ff": "#c3cff5",
    },
    // Short thick strokes that follow the form; each one was mixed anew on the
    // palette, warm in the light and violet in the shade
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 q = flatten(vP, vO);
        float turn = 0.7 + 1.3 * noise(q * 0.7 + 5.0) + n.x * 0.9;
        mat2 r = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
        vec2 s = r * q * vec2(3.4, 11.0);
        float row = floor(s.y);
        s.x += hash(vec2(row, 3.0)) * 7.0;
        vec2 cell = vec2(floor(s.x), row);
        float mix1 = hash(cell), mix2 = hash(cell + 31.0);
        vec2 f = fract(s);
        float ridge = smoothstep(0.0, 0.3, f.y) * smoothstep(1.0, 0.62, f.y);
        float lit = smoothstep(0.12, 0.62, key + (mix1 - 0.5) * 0.34);
        vec3 shade = tint * vec3(0.5, 0.4, 0.78) + vec3(0.016, 0.008, 0.045);
        vec3 c = mix(shade, tint * vec3(1.18, 1.05, 0.9), lit);
        // Broken colour: neighbours lean to rose, to gold, to blue
        vec3 lean = mix1 < 0.33 ? vec3(1.13, 0.94, 0.97) : mix1 < 0.66 ? vec3(1.09, 1.05, 0.84) : vec3(0.9, 0.98, 1.18);
        c *= mix(vec3(1.0), lean, 0.85);
        c *= 0.86 + 0.2 * ridge + 0.1 * mix2;
        c += vCoat.x * box * 0.42 * ridge;
        c = mix(c, vec3(0.06, 0.035, 0.12), outline(edge + (mix2 - 0.5) * 0.12, n, 0.8, 0.95) * 0.4);
        return c;
      }`,
  },
  sky: {
    // An evening in strokes of rose, apricot and lilac
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec2 w = p * 3.0;
        float flow = fbm(w + vec2(t * 0.08, 0.0)) * 3.0 + p.y * 1.4;
        mat2 r = mat2(cos(flow * 0.5), -sin(flow * 0.5), sin(flow * 0.5), cos(flow * 0.5));
        vec2 s = r * p * vec2(26.0, 104.0);
        float row = floor(s.y);
        s.x += hash(vec2(row, 1.0)) * 9.0;
        vec2 cell = vec2(floor(s.x), row);
        float m = hash(cell), k = hash(cell + 17.0);
        vec2 f = fract(s);
        float h = p.y + (m - 0.5) * 0.14 + (fbm(w * 1.4 + t * 0.1) - 0.5) * 0.16;
        vec3 c = mix(vec3(1.0, 0.86, 0.69), vec3(0.985, 0.76, 0.76), smoothstep(-0.3, -0.05, h));
        c = mix(c, vec3(0.83, 0.75, 0.9), smoothstep(-0.02, 0.16, h));
        c = mix(c, vec3(0.63, 0.7, 0.92), smoothstep(0.14, 0.34, h));
        // Clouds catch the last of the sun
        float puff = smoothstep(0.5, 0.68, fbm(w * vec2(0.8, 2.0) + vec2(t * 0.16, 3.0)));
        c = mix(c, vec3(1.0, 0.91, 0.83), puff * 0.62);
        c = mix(c, c * mix(vec3(1.0), a + 0.55, 0.45), cloud(p, vec2(-0.4, 0.2), 0.26) * 0.4);
        c = mix(c, c * mix(vec3(1.0), b + 0.55, 0.45), cloud(p, vec2(0.4, -0.2), 0.3) * 0.4);
        c *= 0.965 + 0.05 * smoothstep(0.0, 0.35, f.y) * smoothstep(1.0, 0.6, f.y) + (k - 0.5) * 0.045;
        return c;
      }`,
    specks: {
      amount: 46,
      size: [10, 24],
      palette: ["#e2374a", "#f59ab0", "#fff3dc", "#f5b942", "#c9a4e0"],
      fall: 26,
      sway: 60,
      spin: 0.16,
      // Petals from a flower stall, each a single dab
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          q.y /= mix(0.5, 1.0, abs(cos(t + seed * 9.0)));
          q += (noise(q * 4.0 + seed * 20.0) - 0.5) * 0.22;
          float d = length(q * vec2(0.8, 1.35)) - 0.5;
          float hair = noise(vec2(q.x * 2.0, q.y * 16.0) + seed * 9.0);
          return vec4(mix(tint * 0.86, tint * 1.12, hair), smoothstep(0.06, -0.1, d) * (0.7 + 0.3 * hair));
        }`,
    },
  },
  haze: 0.84,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "reed",
  // Au clair de la lune
  song: [
    [0, 1],
    [0, 1],
    [0, 1],
    [2, 1],
    [4, 2],
    [2, 2],
    [0, 1],
    [4, 1],
    [2, 1],
    [2, 1],
    [0, 4],
    [2, 1],
    [2, 1],
    [2, 1],
    [2, 1],
    [-3, 2],
    [-3, 2],
    [2, 1],
    [0, 1],
    [-1, 1],
    [-3, 1],
    [-5, 4],
  ],
  beat: 0.3,
  gate(clay) {
    // A frame from the Louvre
    for (const [r, tube, tint] of [
      [1.18, 0.16, "#c98a2a"],
      [1.04, 0.07, "#ffe09a"],
      [1.33, 0.07, "#f5b942"],
    ] as const)
      clay.add(new TorusGeometry(r, tube, 8, 64), { tint, gloss: 0.7 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      clay.add(
        ball(0.11, 0.07, 0.07, 8, 6),
        { tint: i % 2 ? "#ffe09a" : "#f5b942", gloss: 0.8 },
        at(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0.14, 0, 0, a),
      );
    }
    for (const a of [0.25, 0.75, 1.25, 1.75].map((k) => k * PI))
      for (const s of [-1, 0, 1])
        clay.add(
          ball(0.24, 0.1, 0.1, 10, 7),
          { tint: "#ffd98a", gloss: 0.8 },
          at(
            Math.cos(a + s * 0.16) * 1.3,
            Math.sin(a + s * 0.16) * 1.3,
            0.12,
            0,
            0,
            a + s * 0.7,
          ),
        );
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const roll = dice(9);
    const set = new Clay();
    island(set, {
      top: { tint: "#e9c9a8", gloss: 0.05 },
      rim: { tint: "#d9b18c", gloss: 0.05 },
      under: { tint: "#a87a8a", to: "#d9a08a", gloss: 0.03 },
      seed: 31,
    });
    // Cobbles in fans, then the Seine
    for (let k = 0; k < 5; k++) {
      const r = 1.6 + k * 0.92;
      const count = Math.round(r * 7);
      for (let i = 0; i < count; i++) {
        const a = ((i + (k % 2) * 0.5) / count) * TAU;
        set.add(
          box(0.66, 0.08, 0.6, 0.03),
          {
            tint: ["#d9b18c", "#cfa3a0", "#e6c49c", "#b99ab8"][
              Math.floor(roll() * 4)
            ],
            gloss: 0.1,
          },
          at(Math.cos(a) * r, GROUND + 0.01, Math.sin(a) * r, 0, -a),
        );
      }
    }
    lane(set, 7.75, 2.5, { tint: "#6f97d0", to: "#a9c9e8", gloss: 0.8 });
    for (const r of [6.45, 9.02])
      set.add(
        new TorusGeometry(r, 0.11, 6, 80),
        { tint: CREAM, gloss: 0.05 },
        at(0, GROUND + 0.08, 0, PI / 2),
      );
    along(7.75, 40, (on) =>
      set.add(
        brick(0.7 + roll() * 0.6, 0.02, 0.07),
        { tint: roll() > 0.5 ? "#ffe3c0" : "#f6a6b8", glow: 0.4 },
        upon(on, (roll() - 0.5) * 1.5, 0.02, 0),
      ),
    );

    set.from(5.6, GROUND, -7.4, 0.5);
    eiffel(set, place(5.6, -7.4, 0.5, 1.06));
    set.from(-7.8, GROUND, -7.0, 0.45);
    flats(set, place(-8.2, -6.9, 0.24), 3.4, 5.6, "#ffe6c9", 2);
    const highest = skyline(stage, 0.88, (clay) => {
      clay.from(-4.6, GROUND, -8.0, 0.5);
      flats(clay, place(-4.8, -8.0, 0.1), 3.6, 7.9, "#fbd3c0", 5);
    });
    set.from(-1.6, GROUND, -8.4, 0.55);
    flats(set, place(-1.4, -8.6, 0), 3.2, 6.8, "#ffeccf", 7);

    // The café, its awning, two chairs and a cat's place at the table
    const cafe = place(-6.6, -4.4, 0.42);
    set.from(-6.6, GROUND, -4.4, 0.7);
    set.add(
      brick(4.4, 3.5, 1.2),
      { tint: "#1f6660", gloss: 0.3 },
      upon(cafe, 0, 1.75, -0.2),
    );
    for (const x of [-1.45, 0, 1.45])
      set.add(
        brick(1.16, 1.9, 0.08),
        { tint: "#ffcf7a", glow: 0.72 },
        upon(cafe, x, 1.35, 0.42),
      );
    for (const x of [-2.12, -0.72, 0.72, 2.12])
      set.add(
        brick(0.18, 3.0, 0.14),
        { tint: "#2f8f86", gloss: 0.4 },
        upon(cafe, x, 1.5, 0.46),
      );
    awning(set, upon(cafe, 0, 3.05, 0.4), 4.7, 1.5, [RED, CREAM], 12, 0.62);
    for (const [x, z] of [
      [-1.0, 2.1],
      [1.1, 1.9],
    ]) {
      const table = upon(cafe, x, 0, z);
      set.add(
        drum(0.56, 0.07, 20),
        { tint: CREAM, gloss: 0.7 },
        upon(table, 0, 1.0, 0),
      );
      set.add(
        limb(v3(0, 0.05, 0), v3(0, 1.0, 0), 0.06, 0.05, 7),
        NAVY,
        table.clone(),
      );
      set.add(
        drum(0.13, 0.17, 10),
        { tint: "#ffffff", gloss: 0.8 },
        upon(table, 0.14, 1.07, 0.1),
      );
      for (const s of [-1, 1]) {
        const seat = upon(table, 0.95 * s, 0, 0.1);
        set.add(
          drum(0.34, 0.08, 14),
          { tint: "#d79a63", gloss: 0.2 },
          upon(seat, 0, 0.62, 0),
        );
        set.add(
          new TorusGeometry(0.34, 0.045, 6, 16, PI),
          { tint: "#a8623f", gloss: 0.3 },
          upon(seat, 0.3 * s, 0.76, 0, 0, PI / 2, 0, 1, 1.7, 1),
        );
        for (const [lx, lz] of [
          [0.22, 0.22],
          [-0.22, 0.22],
          [0.22, -0.22],
          [-0.22, -0.22],
        ])
          set.add(
            limb(v3(lx, 0, lz), v3(lx * 0.9, 0.62, lz * 0.9), 0.035, 0.035, 5),
            "#a8623f",
            seat.clone(),
          );
      }
    }

    // A column with last week's posters
    set.from(8.2, GROUND, -3.6, 0.8);
    const column = place(8.0, -3.8, -0.4);
    const green = { tint: "#1f6660", gloss: 0.5 };
    set.add(
      lathe(
        [
          [0, 0],
          [0.86, 0],
          [0.86, 0.3],
          [0.74, 0.4],
          [0.7, 3.4],
          [0, 3.4],
        ],
        22,
      ),
      green,
      column.clone(),
    );
    set.add(
      lathe(
        [
          [0.98, 3.36],
          [1.02, 3.5],
          [0.8, 3.62],
          [0.72, 3.9],
          [0.4, 4.42],
          [0.12, 4.62],
          [0.05, 5.1],
          [0, 5.1],
        ],
        16,
      ),
      green,
      column.clone(),
    );
    // Lamps, planes along the river
    for (const [x, z] of [
      [-3.0, -4.2],
      [3.6, -4.4],
    ]) {
      set.from(x, GROUND, z, 0.8);
      set.add(
        lathe(
          [
            [0.22, 0],
            [0.18, 0.3],
            [0.08, 0.5],
            [0.07, 3.4],
            [0, 3.4],
          ],
          10,
        ),
        NAVY,
        at(x, GROUND, z),
      );
      set.add(
        lathe(
          [
            [0.12, 0],
            [0.26, 0.5],
            [0.3, 0.56],
            [0, 0.8],
          ],
          6,
        ),
        { tint: "#fff0b8", glow: 0.9 },
        at(x, GROUND + 3.4, z),
      );
    }
    set.from(8.9, GROUND, -5.6, 0.7);
    tree(set, place(9.0, -5.6), {
      h: 5.2,
      leaves: ["#8fb56a", "#c9c46a", "#6f9f78"],
      trunk: "#8a6a7a",
      seed: 12,
      spread: 1.3,
    });
    set.from(-9.0, GROUND, -3.0, 0.75);
    tree(set, place(-9.2, -3.4), {
      h: 4.6,
      leaves: ["#f6a6b8", "#fbd0d4", "#e88aa6"],
      trunk: "#8a6a7a",
      seed: 5,
      spread: 1.3,
    });
    bunting(
      set,
      [-2.9, 1.0, -4.1],
      [3.6, 1.2, -4.3],
      0.6,
      10,
      (on, i) =>
        set.add(
          segment(
            [
              [0, -0.44],
              [0.17, 0],
            ],
            PI * 0.5,
            0.02,
            1,
          ),
          [NAVY, "#ffffff", RED][i % 3],
          on,
        ),
      NAVY,
    );

    // The lion of Belfort, who has seen a siege and is still in a good mood
    set.from(4.9, GROUND, 3.0, 1.0);
    guardian(set, place(4.9, 3.0, -0.34, 1.04), {
      fur: "#e08a6a",
      mane: "#b55a4a",
      muzzle: "#f6c0a4",
      base: "#cfa3a0",
      phones: NAVY,
    });

    // On the desk: croissants, an espresso, a tower of macarons, cheese
    set.from(-6.3, 0, 0.8, 0.7);
    set.add(
      drum(0.95, 0.07, 28),
      { tint: "#ffffff", gloss: 0.8 },
      at(-6.2, 0, 0.8),
    );
    const croissant = (
      x: number,
      z: number,
      y: number,
      yaw: number,
      k: number,
    ) => {
      const on = at(x, y, z, 0, yaw, 0, k);
      for (let i = 0; i < 9; i++) {
        const t = (i / 8 - 0.5) * 2;
        const r = 0.27 * (1 - Math.abs(t) ** 1.7 * 0.72);
        set.add(
          ball(r * 0.62, r, r, 10, 8),
          { tint: i % 2 ? "#d98a3a" : "#e9a64e", gloss: 0.7 },
          upon(on, t * 0.62, r, Math.abs(t) ** 2 * 0.36, 0, -t * 0.8),
        );
      }
    };
    croissant(-6.5, 0.7, 0.06, 0.4, 1);
    croissant(-5.86, 1.0, 0.06, -0.5, 0.94);
    croissant(-6.2, 0.86, 0.48, 1.2, 0.9);
    set.from(-4.5, 0, 0.9, 0.66);
    set.add(
      drum(0.62, 0.34, 26),
      { tint: "#fffaf0", gloss: 0.3 },
      at(-4.5, 0.05, 0.95),
    );
    set.add(
      segment(
        [
          [0, 0.4],
          [0.63, 0.4],
          [0.63, 0.04],
        ],
        0.5,
        0.7,
        6,
      ),
      { tint: "#ffe08a", gloss: 0.4 },
      at(-4.5, 0.01, 0.95),
    );
    set.add(limb(v3(-4.1, 0.42, 1.5), v3(-3.6, 0.06, 1.1), 0.04, 0.06, 7), {
      tint: "#c9d3ea",
      gloss: 1,
    });
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0.02],
          [0.54, 0.06],
          [0.6, 0.12],
        ],
        24,
      ),
      { tint: "#ffffff", gloss: 0.9 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0, 0.08],
          [0.24, 0.08],
          [0.36, 0.3],
          [0.39, 0.56],
          [0.34, 0.56],
          [0, 0.48],
        ],
        22,
      ),
      { tint: "#ffffff", gloss: 0.9 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      drum(0.34, 0.03, 20),
      { tint: "#5a2c1c", gloss: 0.9 },
      at(-2.95, 0.49, 1.1),
    );
    set.add(
      new TorusGeometry(0.13, 0.035, 6, 14),
      { tint: "#ffffff", gloss: 0.9 },
      at(-2.52, 0.34, 1.1),
    );
    set.from(6.7, 0, 1.15, 1.05);
    const macarons = [
      "#f59ab0",
      "#a9d38a",
      "#f5d06a",
      "#c9a4e0",
      "#8fd0d8",
      "#e8684a",
    ];
    [
      [6.4, 0.95, 0],
      [6.96, 0.95, 0],
      [6.68, 1.42, 0],
      [6.55, 1.1, 1],
      [6.84, 1.1, 1],
      [6.68, 1.12, 2],
    ].forEach(([x, z, up], i) => {
      const y = up * 0.36;
      for (const k of [0, 1])
        set.add(
          ball(0.28, 0.12, 0.28, 16, 8),
          { tint: macarons[i], gloss: 0.4 },
          at(x, y + 0.1 + k * 0.17, z),
        );
      set.add(
        drum(0.25, 0.09, 16),
        { tint: CREAM, gloss: 0.2 },
        at(x, y + 0.14, z),
      );
    });
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [560, 90],
        size: [3.9, 0.62],
        on: upon(cafe, 0, 3.3, 0.46),
        glow: 0.35,
        draw(c, w, h) {
          c.fillStyle = "#143f3b";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#f5b942";
          c.lineWidth = 5;
          c.strokeRect(6, 6, w - 12, h - 12);
          write(
            c,
            "Café du Lion",
            w / 2,
            h / 2 + 4,
            66,
            w - 40,
            "#ffd98a",
            SIGN,
            400,
          );
        },
      },
      {
        px: [240, 420],
        size: [1.24, 2.17],
        on: upon(column, 0, 1.9, 0.76),
        glow: 0.1,
        draw(c, w, h) {
          c.fillStyle = "#fff3dc";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#e2374a";
          c.beginPath();
          c.arc(w / 2, h * 0.44, 92, 0, TAU);
          c.fill();
          write(c, "🦁", w / 2, h * 0.45, 130, 200, "#000");
          write(c, "LE LION", w / 2, 58, 60, w - 24, "#2a2f63", SIGN, 400);
          write(c, "ce soir :", w / 2, 316, 36, w - 40, "#2a2f63", SIGN, 400);
          write(c, "zéro bug", w / 2, 366, 52, w - 30, "#e2374a", SIGN, 400);
        },
      },
      {
        px: [150, 100],
        size: [0.98, 0.66],
        on: at(-4.44, 0.62, 0.42, -0.3, 0.2),
        draw(c, w, h) {
          c.fillStyle = "#2a2f63";
          c.fillRect(0, 0, w, h);
          write(c, "Le fromage", w / 2, 36, 30, w - 14, "#ffffff", SIGN, 400);
          write(c, "404 g", w / 2, 72, 30, w - 14, "#ffd98a", SIGN, 400);
        },
      },
    ]);

    // An easel, and how the lion sees himself
    const easel = thing(stage, (clay) => {
      const wood = { tint: "#b5793f", gloss: 0.1 };
      for (const s of [-1, 1])
        clay.add(
          limb(v3(0.8 * s, 0, 0.2), v3(0.14 * s, 3.5, -0.24), 0.07, 0.05, 6),
          wood,
        );
      clay.add(limb(v3(0, 0, -1.1), v3(0, 3.3, -0.26), 0.07, 0.05, 6), wood);
      clay.add(brick(1.9, 0.12, 0.3), wood, at(0, 1.0, 0.12));
      clay.add(brick(1.86, 2.16, 0.1), CREAM, at(0, 2.14, 0.0, -0.13));
    });
    easel.position.set(-4.7, GROUND, 3.3);
    easel.rotation.y = 0.36;
    prints(
      stage,
      [
        {
          px: [420, 490],
          size: [1.72, 2.0],
          on: at(0, 2.14, 0.062, -0.13),
          draw(c, w, h) {
            const dab = (
              x: number,
              y: number,
              long: number,
              wide: number,
              turn: number,
              tint: string,
            ) => {
              c.save();
              c.translate(x, y);
              c.rotate(turn);
              c.fillStyle = tint;
              c.beginPath();
              c.ellipse(0, 0, long, wide, 0, 0, TAU);
              c.fill();
              c.restore();
            };
            // A night full of whirls
            for (let i = 0; i < 900; i++) {
              const [x, y] = [roll() * w, roll() * h];
              const swirl = Math.sin(x * 0.012) + Math.cos(y * 0.016);
              dab(
                x,
                y,
                17,
                4.5,
                swirl * 1.2,
                ["#1f3f8f", "#2f5fb5", "#5f8fd0", "#173070", "#8fb5dd"][
                  Math.floor(roll() * 5)
                ],
              );
            }
            for (const [x, y, r] of [
              [70, 70, 34],
              [340, 60, 42],
              [390, 190, 22],
              [40, 210, 20],
            ])
              for (let i = 0; i < 60; i++) {
                const a = roll() * TAU;
                const far = roll() * r;
                dab(
                  x + Math.cos(a) * far,
                  y + Math.sin(a) * far,
                  10,
                  3.6,
                  a + PI / 2,
                  far < r * 0.4 ? "#fff6cf" : "#f5c94a",
                );
              }
            const [cx, cy] = [w / 2, h * 0.58];
            for (let ringOf = 0; ringOf < 4; ringOf++)
              for (let i = 0; i < 80; i++) {
                const a = (i / 80) * TAU + roll() * 0.1;
                const far = 168 - ringOf * 22 + roll() * 16;
                dab(
                  cx + Math.cos(a) * far,
                  cy + Math.sin(a) * far,
                  26,
                  7,
                  a + roll() * 0.3,
                  ["#8a3a12", "#b5561c", "#d9762a", "#6b2a10"][
                    Math.floor(roll() * 4)
                  ],
                );
              }
            for (let i = 0; i < 420; i++) {
              const a = roll() * TAU;
              const far = Math.sqrt(roll()) * 100;
              dab(
                cx + Math.cos(a) * far,
                cy + Math.sin(a) * far * 0.96,
                15,
                5,
                a + PI / 2,
                ["#f5b021", "#ffc84a", "#e89a1c", "#ffd970"][
                  Math.floor(roll() * 4)
                ],
              );
            }
            for (const s of [-1, 1]) {
              dab(cx + 42 * s, cy - 14, 27, 30, 0, "#ffffff");
              dab(cx + 38 * s, cy - 12, 11, 14, 0, "#14182c");
              c.strokeStyle = "#14182c";
              c.lineWidth = 9;
              c.beginPath();
              c.arc(cx + 43 * s, cy - 14, 38, 0, TAU);
              c.stroke();
              dab(cx + 24 * s, cy + 48, 28, 22, 0, "#ffe9c4");
              c.fillStyle = "#e2374a";
              c.beginPath();
              c.ellipse(cx + 116 * s, cy - 4, 22, 44, 0, 0, TAU);
              c.fill();
            }
            c.lineWidth = 15;
            c.strokeStyle = "#e2374a";
            c.beginPath();
            c.arc(cx, cy - 4, 124, PI, TAU);
            c.stroke();
            dab(cx, cy + 28, 21, 14, 0, "#4a2410");
            write(c, "Léo", w - 60, h - 28, 44, 90, "#ffe9c4", SIGN, 400);
          },
        },
      ],
      easel,
    );

    // The tower sparkles
    const flash = new Clay().add(ball(0.09, 0.09, 0.09, 6, 5), {
      tint: "#fff6cf",
      glow: 1,
    });
    const spots = Array.from(
      { length: 70 },
      () => [roll(), Math.floor(roll() * 4), roll()] as const,
    );
    const party = pulse(5);
    let gala = 0;
    const glitter = swarm(stage, flash, spots.length, (node, i, time) => {
      const [t, side, u] = spots[i];
      const y = Math.pow(t, 1.3) * 11.2;
      const half = 0.13 + 2.05 * Math.pow(1 - y / 12.4, 2.5) + 0.1;
      const x = (u - 0.5) * 2 * half;
      const a = 0.5 + (side * PI) / 2;
      node.position.set(
        5.6 + (x * Math.cos(a) + half * Math.sin(a)) * 1.06,
        GROUND + y * 1.06,
        -7.4 + (-x * Math.sin(a) + half * Math.cos(a)) * 1.06,
      );
      const shine = Math.max(0, Math.sin(time * (3 + (i % 5)) + i * 7.7));
      node.scale.setScalar(
        stage.arrive(1.4) * shine ** 6 * (1.1 + gala * 1.9) + 0.001,
      );
    });

    // A balloon with a basket, and cubs in it
    const balloon = thing(stage, (clay) => {
      const strips = 12;
      for (let i = 0; i < strips; i++)
        clay.add(
          segment(
            [
              [0.34, 0],
              [0.92, 0.8],
              [1.5, 1.7],
              [1.62, 2.5],
              [1.28, 3.3],
              [0.66, 3.78],
              [0, 3.92],
            ],
            (i / strips) * TAU,
            TAU / strips,
            3,
          ),
          { tint: [RED, CREAM, "#3a4a9c"][i % 3], gloss: 0.35 },
        );
      clay.add(
        new TorusGeometry(1.36, 0.06, 6, 36),
        { tint: GOLD, gloss: 0.6 },
        at(0, 1.42, 0, PI / 2),
      );
      for (let i = 0; i < 4; i++)
        clay.add(
          limb(
            v3(Math.cos(i * 1.57) * 0.34, -1.0, Math.sin(i * 1.57) * 0.34),
            v3(Math.cos(i * 1.57) * 0.4, 0.05, Math.sin(i * 1.57) * 0.4),
            0.02,
            0.02,
            4,
          ),
          NAVY,
        );
      clay.add(
        box(0.8, 0.56, 0.8, 0.1),
        { tint: "#b5793f", gloss: 0.1 },
        at(0, -1.24, 0),
      );
      guardian(clay, at(0, -1.5, 0, 0, 0, 0, 0.3), { phones: RED });
    });
    const aloft = v3(0, 0, 0);
    // Boats: glass roofs, tricolour at the stern
    const boats = [0, 1, 2].map((k) =>
      thing(stage, (clay) => {
        clay.add(
          ball(0.5, 0.36, 1.45, 16, 10),
          { tint: k % 2 ? RED : NAVY, gloss: 0.6 },
          at(0, 0.12, 0),
        );
        clay.add(box(0.8, 0.12, 2.0, 0.05), CREAM, at(0, 0.38, 0));
        clay.add(
          box(0.66, 0.42, 1.4, 0.16, 2),
          { tint: "#ffe3a0", gloss: 1, glow: 0.5 },
          at(0, 0.6, -0.1),
        );
        for (let i = 0; i < 5; i++)
          clay.add(
            brick(0.7, 0.44, 0.05),
            { tint: CREAM, gloss: 0.4 },
            at(0, 0.6, -0.7 + i * 0.3),
          );
        clay.add(
          limb(v3(0, 0.4, -1.1), v3(0, 1.1, -1.24), 0.025, 0.025, 5),
          NAVY,
        );
        ["#3a4a9c", "#ffffff", RED].forEach((tint, i) =>
          clay.add(brick(0.02, 0.26, 0.13), tint, at(0, 0.94, -1.3 - i * 0.13)),
        );
      }),
    );

    // Beret, scarf, and a moustache for the occasion
    thing(
      stage,
      (clay) => {
        const felt = { tint: RED, gloss: 0.08 };
        clay.add(
          ball(1.72, 0.44, 1.56, 28, 12),
          felt,
          at(-0.36, 1.5, -0.12, -0.14, 0, 0.2),
        );
        clay.add(
          new TorusGeometry(1.16, 0.12, 8, 32),
          { tint: "#b3243a", gloss: 0.08 },
          at(0, 1.05, 0.04, PI / 2 - 0.16, 0.06),
        );
        clay.add(
          limb(v3(-0.42, 1.88, -0.1), v3(-0.48, 2.2, -0.1), 0.08, 0.05, 7),
          felt,
        );
        for (const s of [-1, 1])
          clay.add(
            cord(
              [
                [0.05 * s, -0.5, 1.5],
                [0.36 * s, -0.62, 1.46],
                [0.72 * s, -0.5, 1.26],
                [0.86 * s, -0.22, 1.12],
              ],
              (t) => 0.1 * Math.sin(Math.min(1, t * 0.86 + 0.16) * PI) + 0.012,
              14,
              7,
            ),
            { tint: "#4a2410", gloss: 0.6 },
          );
      },
      head,
    );
    // Red silk, knotted under the mane
    thing(
      stage,
      (clay) => {
        clay.add(
          cord(
            loop(16, (a) => [
              Math.cos(a) * 1.18,
              Math.sin(a * 2) * 0.05,
              Math.sin(a) * 0.95,
            ]),
            0.24,
            44,
            8,
            true,
          ),
          { tint: RED, gloss: 0.3 },
        );
        for (const s of [0, 1])
          clay.add(
            limb(
              v3(0.5, -0.1, 0.9),
              v3(0.72 + s * 0.34, -1.2 + s * 0.2, 1.1),
              0.2,
              0.26,
              8,
            ),
            { tint: s ? "#b3243a" : RED, gloss: 0.3 },
          );
      },
      stage.neck,
    ).position.set(0, -0.3, -0.1);

    // A baguette, end bitten off on the way home, as the law demands
    const bread = thing(
      stage,
      (clay) => {
        clay.add(limb(v3(0, -0.9, 0), v3(0, 2.5, 0), 0.25, 0.27, 12), {
          tint: "#d98a3a",
          to: "#edb05c",
          gloss: 0.4,
        });
        for (let i = 0; i < 6; i++)
          clay.add(
            ball(0.09, 0.26, 0.07, 9, 7),
            { tint: "#ffe3b0", gloss: 0.1 },
            at(0.04, -0.5 + i * 0.52, 0.22, -0.1, 0, 0.6),
          );
        clay.add(
          ball(0.22, 0.1, 0.22, 12, 7),
          { tint: "#fff3d6", gloss: 0 },
          at(0, 2.7, 0),
        );
        clay.add(
          lathe(
            [
              [0.3, -0.7],
              [0.32, 0.5],
              [0.36, 0.56],
            ],
            14,
          ),
          { tint: "#ffffff", gloss: 0.05 },
        );
        ["#3a4a9c", RED].forEach((tint, i) =>
          clay.add(
            lathe(
              [
                [0.325, 0.02],
                [0.332, 0.14],
              ],
              14,
            ),
            tint,
            at(0, i * 0.2, 0),
          ),
        );
      },
      arm,
    );
    bread.position.copy(hand).add(v3(0.02, -0.1, 0.06));
    bread.rotation.z = -0.22;

    const lift = pulse(4);
    const hoot = pulse(3);
    let turn = 0.9;
    let high = 0;
    return {
      taps: [
        {
          at: v3(5.6, 3.0, -7.4),
          r: 2.6,
          say: "Elle clignote toutes les heures. Moi, à chaque déploiement ✨",
          go() {
            party.kick();
            stage.tune([0, 4, 7, 11, 12, 16], 0.12);
          },
        },
        {
          at: v3(-6.4, -1.6, -3.6),
          r: 2.5,
          say: "Un café, l’addition… et le mot de passe du Wi-Fi ☕",
          go: () => stage.tune([4, 2, 0], 0.18),
        },
        {
          at: v3(-4.7, -1.8, 3.3),
          r: 1.4,
          say: "Autoportrait au casque. Pas à vendre. Enfin, ça dépend 🎨",
          go() {
            stage.sparks(v3(-4.6, -1.0, 3.8), 14);
            stage.tune([0, 3, 7], 0.16);
          },
        },
        {
          at: v3(4.9, -2.3, 3.0),
          r: 1.5,
          say: "Mon oncle de Belfort. Un cœur de pierre, mais il ronronne.",
          go: () => stage.tune([-5, 0, 4], 0.18),
        },
        {
          at: v3(0, GROUND + 0.6, 7.75),
          r: 2.3,
          say: "Bateau-mouche en vue\u00a0! Faites coucou 👋",
          go() {
            hoot.kick();
            stage.tune([-8, null, -8], 0.24);
          },
        },
        {
          at: v3(-6.2, 0.5, 0.8),
          r: 0.95,
          say: "Pain au chocolat ou chocolatine\u00a0? Je ne réponds pas à ça.",
          go: () => stage.tune([7, 6, 5], 0.14),
        },
        {
          at: v3(-4.5, 0.4, 0.8),
          r: 0.75,
          say: "Fromage 404\u00a0: introuvable. Je l’ai mangé 🧀",
          go: () => stage.tune([12, 7], 0.14),
        },
        {
          at: v3(6.68, 0.6, 1.1),
          r: 0.8,
          say: "Une pile de macarons\u00a0: dernier entré, premier mangé",
          go: () => stage.tune([12, 14, 16, 19], 0.09),
        },
        {
          at: aloft,
          r: 2.4,
          say: "On monte\u00a0? La grève est finie, paraît-il 🎈",
          go() {
            lift.kick();
            stage.tune([0, 2, 4, 5, 7, 9, 11, 12], 0.09);
          },
        },
      ],
      tick(time, dt) {
        highest();
        gala = party.tick(dt);
        glitter(time);
        turn -= dt * (0.15 + hoot.tick(dt) * 0.5);
        boats.forEach((boat, i) => {
          circle(
            boat,
            7.75 + (i % 2 ? 0.3 : -0.3),
            turn + (i * TAU) / 3,
            GROUND + 0.1 + Math.sin(time * 1.7 + i) * 0.05,
          );
          boat.rotation.y += PI;
          boat.rotation.z = Math.sin(time * 1.3 + i) * 0.05;
          boat.scale.setScalar(0.94 * stage.arrive(1.0 + i * 0.1));
        });
        high +=
          (Math.min(1, lift.tick(dt) * 1.4) - high) * Math.min(1, dt * 1.6);
        // Over the roofs, or a small one beside the headline
        const small = stage.narrow;
        balloon.position.set(
          (small ? 6.4 : -7.6) + Math.sin(time * 0.22) * (small ? 0.3 : 0.8),
          (small ? 8.6 : 5.2) + Math.sin(time * 0.5) * 0.35 + high * 2.6,
          -7.6,
        );
        aloft.copy(balloon.position).y += 0.8;
        balloon.rotation.y = time * 0.12;
        balloon.rotation.z = Math.sin(time * 0.6) * 0.03;
        balloon.scale.setScalar((small ? 0.66 : 0.92) * stage.arrive(1.2));
        easel.scale.setScalar(stage.arrive(1.1));
      },
    };
  },
};
export default france;
