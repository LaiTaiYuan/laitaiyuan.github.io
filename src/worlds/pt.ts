import { IcosahedronGeometry, TorusGeometry } from "three";
import type { Matrix4 } from "three";
import { PAINT } from "../paints";
import { at, ball, box, Clay, drum, lathe, limb, TAU, v3 } from "../worldKit";
import {
  awning,
  brick,
  bunting,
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
  ribbon,
  rock,
  segment,
  swarm,
  thing,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// Brazil, a carnival afternoon in Rio: a beach whose pavement makes waves, the
// cable car to the Sugarloaf, a yellow tram on white arches, a capybara who is
// not in a hurry, and the lion of the income tax, who is.
const GREEN = "#0fa958";
const YELLOW = "#ffd21f";
const BLUE = "#1b4fd6";
const PINK = "#ff3f8e";
const TURQ = "#12c2c8";
const ORANGE = "#ff7a1f";
const VIOLET = "#8a3ff0";
const INK = "#14213d";
const FEATHERS = [GREEN, YELLOW, BLUE, PINK, TURQ, ORANGE, VIOLET];
const SIGN = '"Lilita One", "Arial Rounded MT Bold", sans-serif';

// A house of old Salvador
function sobrado(clay: Clay, on: Matrix4, w: number, h: number, tint: string) {
  clay.add(brick(w, h, 1.5), { tint, gloss: 0.1 }, upon(on, 0, h / 2, 0));
  const trim = { tint: "#ffffff", gloss: 0.2 };
  for (const x of [-w / 2 + 0.07, w / 2 - 0.07])
    clay.add(brick(0.14, h, 0.12), trim, upon(on, x, h / 2, 0.76));
  clay.add(brick(w + 0.2, 0.16, 1.7), trim, upon(on, 0, h, 0));
  clay.add(
    brick(w + 0.3, 0.12, 0.9),
    { tint: "#c9512a", gloss: 0.1 },
    upon(on, 0, h + 0.3, 0.45, 0.5),
  );
  clay.add(
    brick(w + 0.3, 0.12, 0.9),
    { tint: "#c9512a", gloss: 0.1 },
    upon(on, 0, h + 0.3, -0.36, -0.5),
  );
  const rows = Math.round(h / 1.3);
  const across = Math.max(2, Math.round(w / 0.9));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < across; i++) {
      const x = ((i + 0.5) / across - 0.5) * w * 0.9;
      const y = j * 1.24 + 0.72;
      clay.add(brick(0.5, 0.86, 0.06), trim, upon(on, x, y, 0.77));
      clay.add(
        brick(0.34, 0.7, 0.06),
        { tint: j ? "#2a5fb0" : "#8a4a2a", gloss: 0.6 },
        upon(on, x, y, 0.8),
      );
      clay.add(
        drum(0.25, 0.08, 14, 0).applyMatrix4(at(0, 0, 0, PI / 2)),
        trim,
        upon(on, x, y + 0.42, 0.75),
      );
    }
}

const brazil: Country = {
  look: {
    bright: true,
    fog: "#a9ecec",
    key: [1.2, 1.08, 0.8],
    sky: [0.62, 0.8, 0.84],
    ground: [0.5, 0.42, 0.3],
    rim: [0.5, 0.42, 0.1],
    dye: {
      [PAINT.desk]: "#ff7a1f",
      [PAINT.deskSide]: "#ff3f8e",
      [PAINT.deskLeg]: "#0fa958",
      [PAINT.deskFoot]: "#ffd21f",
      [PAINT.chair]: "#12c2c8",
      [PAINT.shirt]: "#ffd21f",
      [PAINT.denim]: "#1b4fd6",
      [PAINT.denimDeep]: "#133a9e",
      [PAINT.cuff]: "#ffffff",
      [PAINT.button]: "#0fa958",
      [PAINT.band]: "#0fa958",
      [PAINT.cups]: "#ffd21f",
      [PAINT.lamp]: "#ff3f8e",
      [PAINT.lampLight]: "#ff86b8",
      [PAINT.lampBase]: "#c9216a",
      [PAINT.machine]: "#ffffff",
      [PAINT.keyboard]: "#0fa958",
      "#7cc46a": "#ff86b8",
      "#0a47d8": "#1b4fd6",
      "#062fa0": "#133a9e",
      "#2e8bff": "#12c2c8",
      "#7db8ff": "#9be8e8",
    },
    // The sun through palm leaves, and everything that shines is sewn over with
    // sequins that wink as they turn
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        float lit = smoothstep(0.05, 0.62, key);
        // Fronds: long thin gaps that sway
        vec2 g = vP.xz * 0.36 + vP.y * vec2(0.2, 0.26) + 0.05 * sin(uClock * 0.9 + vP.xz * 0.5);
        float fan = atan(g.y + 1.4, g.x - 0.4) * 9.0;
        float leaf = smoothstep(0.1, 0.5, sin(fan + 2.0 * noise(g * 2.0)) * 0.6 + noise(g * 1.6 + 7.0) - 0.28);
        lit *= mix(1.0, 0.5, leaf * 0.75);
        vec3 c = mix(tint * vec3(0.46, 0.5, 0.78), tint * vec3(1.32, 1.2, 0.94), lit);
        float gray = dot(c, vec3(0.3, 0.6, 0.1));
        c = max(mix(vec3(gray), c, 1.16), 0.0);
        // Sequins
        vec2 q = flatten(vP, vO) * 8.5;
        q.x += 0.5 * mod(floor(q.y), 2.0);
        vec2 cell = floor(q);
        float d = length(fract(q) - 0.5);
        float wink = pow(0.5 + 0.5 * sin(hash(cell) * 40.0 + uClock * (0.8 + hash(cell + 9.0) * 2.4) + edge * 9.0), 14.0);
        float disc = smoothstep(0.44, 0.36, d) * smoothstep(0.35, 0.75, vCoat.x);
        c *= 1.0 - 0.16 * smoothstep(0.36, 0.46, d) * smoothstep(0.35, 0.75, vCoat.x) * (1.0 - edge);
        c += disc * wink * mix(vec3(1.0, 0.95, 0.7), tint + 0.4, 0.4) * 1.2;
        c += box * vCoat.x * 0.4;
        c += edge * edge * edge * vec3(0.3, 0.3, 0.12);
        return c;
      }`,
  },
  sky: {
    // Sea air over the promenade, with leaves leaning in at the corners
    paint: /* glsl */ `
      float frond(vec2 q, float turn) {
        q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q;
        q.y += q.x * q.x * 1.1;
        float half_ = 0.075 * smoothstep(0.0, 0.05, q.x) * smoothstep(0.42, 0.12, q.x);
        float comb = abs(fract((q.x + abs(q.y) * 0.7) * 34.0) - 0.5) * 2.0;
        float leaf = smoothstep(0.002, -0.002, abs(q.y) - half_) * smoothstep(0.18, 0.4, comb) + smoothstep(0.003, 0.0, abs(q.y));
        return leaf * step(0.0, q.x) * step(q.x, 0.4);
      }
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = mix(vec3(1.0, 0.95, 0.74), vec3(0.66, 0.93, 0.93), smoothstep(-0.3, 0.02, p.y));
        c = mix(c, vec3(0.42, 0.83, 0.93), smoothstep(0.0, 0.34, p.y));
        vec2 o = p - hang(vec2(-0.08, 0.24), vec2(0.38, 0.2));
        float r = length(o);
        float ray = 0.5 + 0.5 * sin(atan(o.y, o.x) * 18.0 + t * 2.0);
        c = mix(c, vec3(1.0, 0.97, 0.76), (0.18 * ray + 0.26) * smoothstep(0.6, 0.05, r));
        c = mix(c, vec3(1.0, 0.9, 0.42), smoothstep(0.05, 0.046, r));
        c = mix(c, c * mix(vec3(1.0), a + 0.6, 0.4), cloud(p, vec2(-0.42, 0.1), 0.22) * 0.4);
        c = mix(c, c * mix(vec3(1.0), b + 0.6, 0.4), cloud(p, vec2(0.42, -0.1), 0.24) * 0.4);
        // Copacabana, faintly, along the foot
        float row = (p.y + 0.29) * 26.0;
        float wave = sin(p.x * 34.0 + t * 3.0) * 0.55 + sin(p.x * 68.0 + t * 6.0) * 0.12;
        float band = smoothstep(0.06, -0.06, abs(fract(row * 0.5 + wave * 0.36) - 0.5) - 0.24);
        c = mix(c, mix(vec3(0.5, 0.72, 0.72), vec3(1.0, 0.99, 0.94), band), smoothstep(0.0, -0.02, p.y + 0.225) * 0.36);
        float s = 0.04 * sin(t * 12.0);
        float leaves = 0.0;
        for (int i = 0; i < 4; i++) {
          float k = float(i);
          leaves = max(leaves, frond(p - vec2(-0.53, 0.3), 0.15 + k * 0.42 + s));
          leaves = max(leaves, frond(p - vec2(0.53, 0.32), PI_ - 0.1 - k * 0.42 - s));
        }
        return mix(c, vec3(0.2, 0.68, 0.5), leaves * 0.3);
      }`.replace(/PI_/g, "3.14159"),
    specks: {
      amount: 84,
      size: [8, 18],
      palette: FEATHERS,
      fall: 48,
      sway: 46,
      spin: 0.4,
      // Confetti and paper streamers
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float f = abs(cos(t * (1.6 + seed * 2.0) + seed * 20.0));
          if (fract(seed * 9.1) > 0.7) {
            float d = abs(q.y - 0.3 * sin(q.x * 5.0 + t * 3.0)) - 0.12;
            return vec4(tint * (0.8 + 0.2 * cos(q.x * 5.0 + t * 3.0)), smoothstep(0.06, -0.02, d) * smoothstep(0.95, 0.85, abs(q.x)));
          }
          float d = length(vec2(q.x, q.y / max(f, 0.2))) - 0.55;
          return vec4(tint * (0.72 + 0.32 * f), smoothstep(0.08, -0.04, d));
        }`,
    },
  },
  haze: 0.86,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "lute",
  // A samba that was made up on the way to the beach
  song: [
    [7, 0.75],
    [9, 0.25],
    [12, 0.5],
    [9, 0.5],
    [7, 0.75],
    [4, 0.25],
    [7, 1],
    [5, 0.75],
    [7, 0.25],
    [9, 0.5],
    [7, 0.5],
    [5, 0.75],
    [2, 0.25],
    [5, 1],
    [4, 0.5],
    [5, 0.25],
    [7, 0.75],
    [9, 0.5],
    [11, 0.5],
    [12, 0.75],
    [7, 0.75],
    [12, 1],
  ],
  beat: 0.4,
  gate(clay) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const long = i % 2 ? 0.72 : 0.5;
      clay.add(
        cord(
          [
            [1.02, 0, 0],
            [1.02 + long * 0.5, 0.03, -0.08],
            [1.02 + long, -0.05, -0.2],
          ],
          (t) => 0.015 + 0.09 * Math.sin(Math.min(1, t * 0.92 + 0.1) * PI),
          9,
          6,
        ).applyMatrix4(at(0, 0, 0, 0, 0, a)),
        { tint: FEATHERS[i % 7], to: FEATHERS[(i + 1) % 7], gloss: 0.3 },
      );
    }
    clay.add(new TorusGeometry(1.02, 0.09, 8, 60), {
      tint: YELLOW,
      gloss: 0.9,
    });
    for (let i = 0; i < 20; i++)
      clay.add(
        ball(0.07, 0.07, 0.07, 8, 6),
        { tint: i % 2 ? "#ffffff" : PINK, gloss: 1 },
        at(
          Math.cos((i / 20) * TAU) * 1.02,
          Math.sin((i / 20) * TAU) * 1.02,
          0.1,
        ),
      );
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const set = new Clay();
    const y = GROUND;
    island(set, {
      top: { tint: "#ffe7a8", gloss: 0.05 },
      rim: { tint: TURQ, gloss: 0.3 },
      under: { tint: "#0f8a8a", to: "#58d6c8", gloss: 0.1 },
      seed: 19,
    });
    // The promenade: black stone waves in white stone
    lane(set, 7.0, 2.3, { tint: "#fffaf0", gloss: 0.1 });
    for (const r of [6.28, 6.92, 7.56])
      set.add(
        ribbon(
          (a) => r + 0.2 * Math.sin(a * 24),
          (a) => 0.3 + 0.13 * Math.cos(a * 24),
          y + 0.06,
          288,
        ),
        { tint: "#2a2a33", gloss: 0.1 },
      );
    // The sea around it
    lane(set, 8.72, 0.86, { tint: "#1fb8d0", gloss: 0.2 }, y + 0.05);
    set.add(
      ribbon((a) => 8.36 + 0.09 * Math.sin(a * 31), 0.17, y + 0.09),
      { tint: "#ffffff", gloss: 0, glow: 0.3 },
    );

    // Sugarloaf and its smaller brother
    set.from(6.2, y, -7.8, 0.45);
    set.add(
      rock(8, 2.1, 6.2, 1.9, 3, 0.14),
      { tint: "#4f8a5a", to: "#a89a92", gloss: 0.05 },
      at(6.3, y + 1.6, -8.0, 0, 0.5, -0.06),
    );
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4;
      set.add(
        ball(0.55, 0.5, 0.5, 8, 6),
        { tint: i % 2 ? "#1f8a4a" : "#3aa85a", gloss: 0.1 },
        at(
          6.3 + Math.cos(a) * 2.2,
          y + 0.4 + (i % 4) * 0.5,
          -7.7 + Math.sin(a) * 1.6,
        ),
      );
    }
    set.from(2.0, y, -9.0, 0.5);
    set.add(
      rock(12, 1.9, 4.0, 1.5, 3, 0.16),
      { tint: "#3f7f52", to: "#8f9a82", gloss: 0.05 },
      at(1.9, y + 0.7, -9.2, 0, 1.2),
    );
    const [low, high] = [v3(1.9, y + 5.0, -9.0), v3(6.1, y + 7.9, -7.9)];
    for (const p of [low, high])
      set.add(
        box(0.7, 0.4, 0.6, 0.08),
        { tint: "#ffffff", gloss: 0.3 },
        at(p.x, p.y - 0.1, p.z),
      );
    for (const z of [-0.12, 0.12])
      set.add(
        cord(
          [
            [low.x, low.y + 0.2, low.z + z],
            [
              (low.x + high.x) / 2,
              (low.y + high.y) / 2 - 0.06,
              (low.z + high.z) / 2 + z,
            ],
            [high.x, high.y + 0.2, high.z + z],
          ],
          0.025,
          12,
          4,
        ),
        INK,
      );

    // Colours of Salvador
    [
      [-9.2, -5.4, 1.7, 3.6, PINK, 0.5],
      [-7.6, -6.4, 1.8, 4.6, "#4fb8f0", 0.36],
      [-5.7, -7.3, 1.9, 3.9, YELLOW, 0.24],
      [-3.7, -8.0, 1.8, 4.8, "#58c98a", 0.14],
    ].forEach(([x, z, w, h, tint, yaw], i) => {
      set.from(x as number, y, z as number, 0.5 + i * 0.06);
      sobrado(
        set,
        place(x as number, z as number, yaw as number, 1.12),
        w as number,
        h as number,
        tint as string,
      );
    });
    // The arches of Lapa in front of them, for the tram
    set.from(-6.0, y, -4.6, 0.7);
    const arches = place(-5.9, -5.0, 0.3);
    for (const floor of [0, 1])
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 1.16;
        set.add(
          brick(0.3, 1.3, 0.7),
          { tint: "#fffdf6", gloss: 0.05 },
          upon(arches, x - 0.58, 0.65 + floor * 1.55, 0),
        );
        set.add(
          new TorusGeometry(0.5, 0.16, 5, 12, PI),
          { tint: "#fffdf6", gloss: 0.05 },
          upon(arches, x, 0.96 + floor * 1.55, 0, 0, 0, 0, 1, 1, 2.2),
        );
        if (i === 5)
          set.add(
            brick(0.3, 1.3, 0.7),
            { tint: "#fffdf6", gloss: 0.05 },
            upon(arches, x + 0.58, 0.65 + floor * 1.55, 0),
          );
      }
    for (const h of [1.56, 3.12])
      set.add(
        brick(7.4, 0.2, 0.84),
        { tint: "#fffdf6", gloss: 0.05 },
        upon(arches, 0, h, 0),
      );

    // Palms, parasols, an ice-cold coconut stall
    for (const [x, z, h, lean] of [
      [-8.4, -1.6, 6.4, -0.9],
      [8.7, -3.6, 7.4, 1.0],
      [-2.5, -6.2, 8.2, -0.7],
    ]) {
      set.from(x, y, z, 0.7);
      palm(set, place(x, z), { h, lean, fruit: "#6fae3a", long: 2.3 });
    }
    set.from(8.0, y, -1.5, 0.85);
    const stall = place(7.9, -1.6, -0.5, 0.9);
    set.add(
      brick(2.5, 1.4, 1.1),
      { tint: YELLOW, gloss: 0.7 },
      upon(stall, 0, 0.7, 0),
    );
    set.add(
      brick(2.7, 0.12, 1.3),
      { tint: "#ffffff", gloss: 0.3 },
      upon(stall, 0, 1.46, 0),
    );
    for (const x of [-1.15, 1.15])
      set.add(
        limb(v3(x, 1.4, 0.5), v3(x, 3.1, 0.5), 0.06, 0.06, 6),
        "#a5713d",
        stall.clone(),
      );
    awning(set, upon(stall, 0, 3.4, 0), 3.0, 1.1, [GREEN, "#ffffff"], 8, 0.44);
    set.add(brick(3.0, 0.1, 1.1), GREEN, upon(stall, 0, 3.42, -0.55));
    for (let i = 0; i < 6; i++)
      set.add(
        ball(0.24, 0.26, 0.24, 10, 8),
        { tint: "#6fae3a", gloss: 0.5 },
        upon(stall, -0.9 + i * 0.36, 1.76, 0.2),
      );
    bunting(
      set,
      [-7.6, 3.2, -2.0],
      [8.2, 3.6, -4.2],
      1.6,
      26,
      (on, i) =>
        set.add(
          segment(
            [
              [0, -0.5],
              [0.2, 0],
            ],
            PI * 0.5,
            0.02,
            1,
          ),
          FEATHERS[i % 7],
          on,
        ),
      "#ffffff",
    );

    // His cousin from the tax office, in a tie
    set.from(5.0, y, 2.7, 1.0);
    const taxman = place(4.7, 2.6, -0.36, 1.04);
    guardian(set, taxman, {
      fur: "#f2b04a",
      mane: "#8a3f12",
      muzzle: "#ffe3b4",
      base: "#1b4fd6",
      phones: INK,
    });
    set.add(brick(0.3, 0.16, 0.12), PINK, upon(taxman, 0, 1.96, 0.8));
    set.add(
      limb(v3(0, 1.9, 0.86), v3(0, 1.1, 0.92), 0.09, 0.17, 5),
      PINK,
      taxman.clone(),
    );
    set.add(
      box(0.76, 0.98, 0.12, 0.04),
      { tint: "#2a2a33", gloss: 0.2 },
      upon(taxman, 0.86, 0.94, 1.0, -0.2, -0.2, 0.06),
    );

    // The capybara, in a paddling pool, with an orange on its head
    const pool = place(-4.6, 3.5, 0.34);
    set.from(-4.6, y, 3.5, 1.05);
    set.add(
      new TorusGeometry(1.7, 0.3, 10, 40),
      { tint: PINK, gloss: 0.8 },
      upon(pool, 0, 0.32, 0, PI / 2),
    );
    for (let i = 0; i < 12; i++)
      set.add(
        ball(0.33, 0.33, 0.33, 9, 7),
        { tint: "#ffffff", gloss: 0.8 },
        upon(
          pool,
          Math.cos((i / 12) * TAU) * 1.7,
          0.33,
          Math.sin((i / 12) * TAU) * 1.7,
          0,
          0,
          0,
          0.94,
        ),
      );
    set.add(
      lathe(
        [
          [1.6, 0.4],
          [0, 0.4],
        ],
        28,
      ),
      { tint: "#6fe0f0", gloss: 0.3 },
      pool.clone(),
    );

    // On the desk: a coconut, açaí, cheese puffs, brigadeiros
    set.from(-6.2, 0, 0.8, 0.7);
    set.add(
      ball(0.72, 0.66, 0.72, 20, 14),
      { tint: "#4f9a34", to: "#8fca4a", gloss: 0.5 },
      at(-6.2, 0.62, 0.8),
    );
    set.add(
      lathe(
        [
          [0, 1.18],
          [0.36, 1.18],
          [0.42, 1.06],
        ],
        14,
      ),
      { tint: "#fff6dc", gloss: 0.3 },
      at(-6.2, 0, 0.8),
    );
    set.add(limb(v3(-6.2, 1.0, 0.8), v3(-5.9, 1.9, 0.7), 0.05, 0.05, 7), {
      tint: PINK,
      gloss: 0.3,
    });
    set.from(-4.5, 0, 1.0, 0.66);
    set.add(
      lathe(
        [
          [0, 0],
          [0.3, 0],
          [0.62, 0.42],
          [0.66, 0.56],
          [0.58, 0.56],
          [0, 0.44],
        ],
        26,
      ),
      { tint: "#a5713d", gloss: 0.3 },
      at(-4.5, 0, 1.0),
    );
    set.add(
      ball(0.58, 0.22, 0.58, 20, 10),
      { tint: "#4a1a5e", gloss: 0.5 },
      at(-4.5, 0.5, 1.0),
    );
    for (let i = 0; i < 5; i++)
      set.add(
        drum(0.15, 0.06, 14),
        { tint: "#fff0a8", gloss: 0.3 },
        at(-4.86 + i * 0.16, 0.7 - Math.abs(i - 2) * 0.02, 0.8, -0.3, 0, 0.1),
      );
    for (let i = 0; i < 9; i++)
      set.add(
        ball(0.08, 0.07, 0.08, 7, 5),
        { tint: i % 2 ? "#e0a050" : "#ff3f5e", gloss: 0.4 },
        at(-4.5 + Math.cos(i * 2.4) * 0.3, 0.7, 1.2 + Math.sin(i * 2.4) * 0.14),
      );
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0.02],
          [0.44, 0.05],
          [0.5, 0.1],
        ],
        20,
      ),
      { tint: "#ffffff", gloss: 0.4 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0, 0.06],
          [0.24, 0.06],
          [0.33, 0.5],
          [0.29, 0.5],
          [0, 0.42],
        ],
        20,
      ),
      { tint: TURQ, gloss: 0.8 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      drum(0.29, 0.03, 18),
      { tint: "#3a1a10", gloss: 0.3 },
      at(-2.95, 0.43, 1.1),
    );
    set.add(
      new TorusGeometry(0.12, 0.035, 6, 14),
      { tint: TURQ, gloss: 0.8 },
      at(-2.58, 0.3, 1.1),
    );
    set.from(6.6, 0, 1.1, 1.05);
    set.add(
      drum(0.86, 0.07, 28),
      { tint: "#ffffff", gloss: 0.4 },
      at(6.6, 0, 1.1),
    );
    for (let i = 0; i < 13; i++) {
      const [ring, k] =
        i < 7 ? [0.6, i / 7] : i < 11 ? [0.3, i / 4] : [0.12, i / 2];
      const up = i < 7 ? 0 : i < 11 ? 0.3 : 0.58;
      const [x, z] = [
        6.6 + Math.cos(k * TAU) * ring,
        1.1 + Math.sin(k * TAU) * ring,
      ];
      set.add(
        ball(0.2, 0.19, 0.2, 10, 8),
        { tint: "#4a2012", gloss: 0.2 },
        at(x, up + 0.24, z),
      );
      for (let j = 0; j < 6; j++)
        set.add(
          brick(0.07, 0.025, 0.025),
          FEATHERS[(i + j) % 7],
          at(
            x + Math.cos(j * 2.4) * 0.15,
            up + 0.33 + (j % 2) * 0.08,
            z + Math.sin(j * 2.4) * 0.15,
            j,
            j,
            0,
          ),
        );
    }
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [200, 256],
        size: [0.66, 0.84],
        on: upon(taxman, 0.86, 0.94, 1.066, -0.2, -0.2, 0.06),
        glow: 0.1,
        draw(c, w, h) {
          c.fillStyle = "#ffffff";
          c.fillRect(0, 0, w, h);
          write(c, "IMPOSTO", w / 2, 34, 40, w - 20, "#1b4fd6", SIGN, 400);
          write(c, "DE RENDA", w / 2, 70, 34, w - 20, "#1b4fd6", SIGN, 400);
          c.fillStyle = "#c9ccd6";
          for (let i = 0; i < 6; i++)
            c.fillRect(20, 100 + i * 20, w - 40 - (i % 3) * 26, 8);
          write(c, "R$ 404", w / 2, 234, 34, w - 20, "#ff3f8e", SIGN, 400);
        },
      },
      {
        px: [380, 100],
        size: [2.7, 0.7],
        on: upon(stall, 0, 3.86, 0.1),
        glow: 0.35,
        draw(c, w, h) {
          c.fillStyle = "#0fa958";
          c.fillRect(0, 0, w, h);
          write(
            c,
            "Coco Gelado",
            w / 2,
            h / 2 + 3,
            62,
            w - 30,
            "#ffd21f",
            SIGN,
            400,
          );
        },
      },
    ]);

    // Cable car and tram
    const cabin = thing(stage, (clay) => {
      clay.add(
        box(0.9, 0.7, 0.6, 0.18, 2),
        { tint: ORANGE, gloss: 0.3 },
        at(0, -0.62, 0),
      );
      clay.add(
        brick(0.94, 0.26, 0.5),
        { tint: "#dff6ff", gloss: 0.4, glow: 0.2 },
        at(0, -0.54, 0),
      );
      clay.add(
        brick(0.7, 0.26, 0.64),
        { tint: "#dff6ff", gloss: 0.4, glow: 0.2 },
        at(0, -0.54, 0),
      );
      clay.add(limb(v3(0, -0.3, 0), v3(0, 0.02, 0), 0.05, 0.05, 6), INK);
      clay.add(brick(0.5, 0.08, 0.12), INK, at(0, 0.02, 0));
    });
    const tram = thing(stage, (clay) => {
      clay.add(
        brick(1.7, 0.4, 0.66),
        { tint: YELLOW, gloss: 0.3 },
        at(0, 0.36, 0),
      );
      clay.add(
        brick(1.8, 0.09, 0.76),
        { tint: "#ffffff", gloss: 0.2 },
        at(0, 1.16, 0),
      );
      for (let i = 0; i < 5; i++)
        for (const z of [-0.3, 0.3])
          clay.add(
            limb(
              v3(-0.76 + i * 0.38, 0.5, z),
              v3(-0.76 + i * 0.38, 1.14, z),
              0.03,
              0.03,
              5,
            ),
            "#ffffff",
          );
      for (let i = 0; i < 3; i++)
        cub(clay, at(-0.5 + i * 0.5, 0.3, 0, 0, 0, 0, 0.46), {
          shirt: FEATHERS[i + 2],
          phones: PINK,
        });
      for (const x of [-0.5, 0.5])
        for (const z of [-0.3, 0.3])
          clay.add(
            drum(0.12, 0.06, 10).applyMatrix4(at(0, 0, 0, PI / 2)),
            INK,
            at(x, 0.12, z),
          );
    });

    // Capybara
    const capy = thing(stage, (clay) => {
      const fur = { tint: "#a8703f", gloss: 0.1 };
      clay.add(ball(0.78, 0.62, 1.0, 16, 12), fur, at(0, 0.62, -0.1));
      clay.add(box(0.76, 0.66, 0.96, 0.28, 3), fur, at(0, 1.22, 0.86));
      clay.add(
        box(0.62, 0.42, 0.3, 0.13, 2),
        { tint: "#7a4a2a", gloss: 0.1 },
        at(0, 1.12, 1.3),
      );
      for (const s of [-1, 1]) {
        clay.add(
          ball(0.12, 0.13, 0.07, 8, 6),
          { tint: "#7a4a2a", gloss: 0.1 },
          at(0.28 * s, 1.6, 0.52),
        );
        clay.add(
          cord(
            [
              [0.385 * s, 1.36, 0.84],
              [0.4 * s, 1.31, 0.94],
              [0.385 * s, 1.36, 1.04],
            ],
            0.028,
            6,
            5,
          ),
          "#2a1810",
        );
        clay.add(
          ball(0.05, 0.035, 0.03, 6, 5),
          "#2a1810",
          at(0.12 * s, 1.24, 1.46),
        );
      }
      clay.add(
        ball(0.27, 0.25, 0.27, 14, 10),
        { tint: ORANGE, gloss: 0.2 },
        at(0, 1.78, 0.84),
      );
      clay.add(
        ball(0.12, 0.03, 0.07, 7, 5),
        GREEN,
        at(0.1, 2.04, 0.84, 0, 0, 0.3),
      );
    });
    capy.position.set(-4.6, y + 0.16, 3.5);

    // A samba section of three
    const band = [
      ["#ff3f8e", 2.3],
      ["#12c2c8", 0.0],
      ["#ffd21f", -2.0],
    ].map(([shirt, x], i) => {
      const node = thing(stage, (clay) => {
        cub(clay, at(), {
          shirt: shirt as string,
          phones: BLUE,
          legs: "#ffffff",
          arms: [
            [0.4, 0.72, 0.5],
            [-0.4, 0.72, 0.5],
          ],
        });
        if (i === 2) {
          clay.add(
            drum(0.26, 0.12, 18).applyMatrix4(at(0, 0, 0, PI / 2 - 0.5)),
            { tint: ORANGE, gloss: 0.3 },
            at(0.36, 0.8, 0.44),
          );
          for (let k = 0; k < 5; k++)
            clay.add(
              ball(0.05, 0.05, 0.05, 6, 5),
              { tint: "#ffffff", gloss: 1 },
              at(
                0.36 + Math.cos(k * 1.257) * 0.27,
                0.86 + Math.sin(k * 1.257) * 0.24,
                0.5,
              ),
            );
        } else {
          clay.add(
            drum(i ? 0.25 : 0.38, i ? 0.34 : 0.56, 18),
            { tint: i ? VIOLET : GREEN, gloss: 0.3 },
            at(0, i ? 0.4 : 0.18, 0.56),
          );
          for (const k of [0, 1])
            clay.add(
              new TorusGeometry(i ? 0.255 : 0.385, 0.035, 5, 20),
              { tint: "#ffffff", gloss: 0.9 },
              at(0, (i ? 0.42 : 0.2) + k * (i ? 0.3 : 0.52), 0.56, PI / 2),
            );
        }
      });
      node.position.set(x as number, y, 5.2 + (i % 2) * 0.35);
      node.rotation.y = (x as number) * -0.1;
      return node;
    });

    // The headdress: three rows of feathers, a tiara of glass
    const plumes = [0, 1, 2].map((row) => {
      const node = thing(
        stage,
        (clay) => {
          const count = [17, 15, 13][row];
          for (let i = 0; i < count; i++) {
            const a = (i / (count - 1) - 0.5) * PI * (1.06 - row * 0.05);
            const long = [2.9, 2.25, 1.6][row] * (1 - Math.abs(a) * 0.09);
            clay.add(
              cord(
                [
                  [0, 0, 0],
                  [0.02, long * 0.5, -0.1],
                  [0, long, 0.1],
                ],
                (t) =>
                  0.02 +
                  (0.21 - row * 0.02) *
                    Math.sin(Math.min(1, t * 0.86 + 0.12) * PI) ** 0.8,
                11,
                6,
              ).applyMatrix4(
                at(
                  Math.sin(a) * 1.3,
                  Math.cos(a) * 1.3,
                  -row * -0.16,
                  0,
                  0,
                  -a,
                ),
              ),
              {
                tint: FEATHERS[(i + row * 2) % 7],
                to: FEATHERS[(i + row * 2 + 1) % 7],
                gloss: 0.25,
              },
            );
            if (row === 0)
              clay.add(
                ball(0.13, 0.17, 0.05, 9, 7),
                { tint: YELLOW, gloss: 0.9 },
                at(
                  Math.sin(a) * (1.3 + long * 0.86),
                  Math.cos(a) * (1.3 + long * 0.86),
                  0.1,
                  0,
                  0,
                  -a,
                ),
              );
          }
        },
        head,
      );
      node.position.set(0, 0.3, -0.75 + row * 0.12);
      return node;
    });
    thing(
      stage,
      (clay) => {
        clay.add(
          cord(
            Array.from({ length: 13 }, (_, i) => {
              const a = (i / 12 - 0.5) * PI * 1.05;
              return [
                Math.sin(a) * 1.36,
                1.0 - Math.abs(a) * 0.12,
                Math.cos(a) * 1.24 - 0.05,
              ] as const;
            }),
            0.13,
            40,
            7,
          ),
          { tint: YELLOW, gloss: 0.9 },
        );
        for (let i = 0; i < 9; i++) {
          const a = (i / 8 - 0.5) * PI * 0.82;
          const long = 0.62 - Math.abs(a) * 0.26;
          clay.add(
            limb(
              v3(
                Math.sin(a) * 1.36,
                1.02 - Math.abs(a) * 0.1,
                Math.cos(a) * 1.22,
              ),
              v3(Math.sin(a) * 1.5, 1.02 + long, Math.cos(a) * 1.16),
              0.12,
              0.03,
              7,
            ),
            { tint: YELLOW, gloss: 0.9 },
          );
          clay.add(
            ball(0.12, 0.14, 0.08, 9, 7),
            { tint: [PINK, TURQ, GREEN][i % 3], gloss: 1, glow: 0.2 },
            at(
              Math.sin(a) * 1.46,
              1.06 - Math.abs(a) * 0.1,
              Math.cos(a) * 1.34,
            ),
          );
        }
      },
      head,
    );

    // The ball spins on his finger, of course it does
    const ballGeometry = new IcosahedronGeometry(1, 0).getAttribute("position");
    const corners = new Set<string>();
    for (let i = 0; i < ballGeometry.count; i++)
      corners.add(
        [ballGeometry.getX(i), ballGeometry.getY(i), ballGeometry.getZ(i)]
          .map((n) => n.toFixed(3))
          .join(),
      );
    const football = thing(
      stage,
      (clay) => {
        clay.add(ball(0.94, 0.94, 0.94, 28, 20), {
          tint: "#ffffff",
          gloss: 0.3,
        });
        for (const key of corners) {
          const [a, b, c] = key.split(",").map(Number);
          const spot = v3(a, b, c).normalize();
          spot.multiplyScalar(0.46);
          clay.add(
            ball(0.51, 0.51, 0.51, 24, 18),
            { tint: INK, gloss: 0.3 },
            at(spot.x, spot.y, spot.z),
          );
        }
      },
      arm,
    );
    football.position.copy(hand).add(v3(0.02, 1.3, 0.02));

    // A toucan on the monitor
    const toucan = thing(stage, (clay) => {
      clay.add(
        ball(0.32, 0.42, 0.34, 14, 10),
        { tint: "#1a1a22", gloss: 0.3 },
        at(0, 0.44, 0, 0.2),
      );
      clay.add(
        ball(0.25, 0.25, 0.25, 12, 9),
        { tint: "#1a1a22", gloss: 0.3 },
        at(0, 0.94, 0.08),
      );
      clay.add(
        ball(0.2, 0.24, 0.12, 12, 9),
        { tint: "#fffdf0", gloss: 0.1 },
        at(0, 0.78, 0.24),
      );
      clay.add(
        cord(
          [
            [0, 0.94, 0.26],
            [0, 1.02, 0.6],
            [0, 0.9, 0.98],
            [0, 0.74, 1.1],
          ],
          (t) => 0.16 - t * 0.1,
          14,
          8,
        ),
        { tint: YELLOW, to: ORANGE, gloss: 0.7 },
      );
      clay.add(ball(0.06, 0.07, 0.06, 7, 5), "#1a1a22", at(0, 0.74, 1.1));
      for (const s of [-1, 1]) {
        clay.add(
          ball(0.09, 0.09, 0.04, 10, 7),
          { tint: "#4fb8f0", gloss: 0.3 },
          at(0.17 * s, 1.0, 0.25, 0, 0.5 * s),
        );
        clay.add(
          ball(0.04, 0.045, 0.03, 7, 5),
          "#0a0a10",
          at(0.185 * s, 1.0, 0.285),
        );
        clay.add(
          limb(v3(0.1 * s, 0.1, 0.08), v3(0.1 * s, 0, 0.14), 0.035, 0.035, 5),
          "#4fb8f0",
        );
        clay.add(
          ball(0.1, 0.32, 0.24, 9, 7),
          { tint: "#101018", gloss: 0.3 },
          at(0.3 * s, 0.46, -0.04, 0.2),
        );
      }
      clay.add(
        limb(v3(0, 0.24, -0.22), v3(0, -0.34, -0.5), 0.12, 0.09, 6),
        "#1a1a22",
      );
      clay.add(ball(0.13, 0.05, 0.1, 8, 5), PINK, at(0, 0.12, -0.3));
    });
    toucan.position.set(-3.0, 3.04, -0.95);

    // Gulls over the bay
    const gull = new Clay();
    for (const s of [-1, 1])
      gull.add(
        cord(
          [
            [0, 0, 0],
            [0.3 * s, 0.16, 0],
            [0.7 * s, 0.02, -0.08],
          ],
          (t) => 0.05 - t * 0.03,
          8,
          5,
        ),
        "#ffffff",
      );
    const gulls = swarm(stage, gull, 7, (node, i, time) => {
      const a = time * 0.14 + i * 0.5;
      node.position.set(
        Math.cos(a) * (5 + (i % 3)),
        7.6 + Math.sin(time + i) * 0.4 + (i % 2),
        -8.4 + Math.sin(a) * 2,
      );
      node.rotation.set(0.3, -a, Math.sin(time * 4 + i) * 0.16);
      node.scale.setScalar(0.8 * stage.arrive(1.4));
    });

    const party = pulse(5);
    const kick = pulse(1.8);
    const hum = pulse(2);
    const samba = () => {
      for (let i = 0; i < 16; i++) {
        const t = i * 0.115;
        stage.drums(6800, t, 0.05, true);
        if ([0, 3, 6, 8, 11, 14].includes(i)) stage.drums(240, t, 0.09);
        if (i % 8 === 4) stage.drums(72, t, 0.34);
      }
    };
    let ride = 0;
    return {
      taps: [
        {
          at: v3(0.2, y + 0.8, 5.4),
          r: 1.9,
          say: "Olha a bateria! Reunião boa é assim: com cuíca 🥁",
          go() {
            party.kick();
            samba();
            stage.notes(v3(0, -2, 5.4), 8);
          },
        },
        {
          at: v3(4.7, -2.3, 2.7),
          r: 1.6,
          say: "Meu primo, o Leão do Imposto de Renda. Guarde os recibos! 🧾",
          go: () => stage.tune([0, 3, 6, 9], 0.14),
        },
        {
          at: v3(-4.6, -3.0, 3.6),
          r: 1.7,
          say: "A capivara não tem prazo. A capivara tem paz.",
          go() {
            hum.kick();
            stage.tune([0, null, 0], 0.4);
          },
        },
        {
          at: v3(4.8, 2.4, -8),
          r: 2.8,
          say: "Bondinho subindo! O deploy vai junto 🚡",
          go() {
            ride += 0.5;
            stage.tune([0, 4, 7, 11, 14], 0.12);
          },
        },
        {
          at: v3(-5.9, 0.6, -5),
          r: 2.8,
          say: "Sextou no bondinho de Santa Teresa! 🚋",
          go: () => stage.tune([12, 7, 12, 7], 0.12),
        },
        {
          at: v3(-3.0, 3.6, -0.9),
          r: 0.7,
          say: "O tucano revisa meu código. Só tem bico.",
          go: () => stage.tune([17, 14, 17], 0.1),
        },
        {
          at: v3(-4.5, 0.5, 1.0),
          r: 0.75,
          say: "Açaí com banana e granola. Com ketchup? Rejeitado na revisão.",
          go: () => stage.tune([7, 9, 12], 0.1),
        },
        {
          at: v3(6.6, 0.5, 1.1),
          r: 0.9,
          say: "Brigadeiro: estrutura de dados do tipo pilha. Ninguém resiste.",
          go: () => stage.tune([12, 14, 16, 17], 0.08),
        },
        {
          at: v3(-2.95, 0.4, 1.1),
          r: 0.55,
          say: "Só mais um cafezinho e eu já faço o commit ☕",
          go: () => stage.steam(v3(-2.95, 0.6, 1.1), 4),
        },
        {
          at: v3(3.0, 5.2, -1.5),
          r: 1.1,
          say: "Embaixadinha número 404… e a bola não foi encontrada ⚽",
          go() {
            kick.kick();
            stage.drums(140, 0, 0.16);
          },
        },
      ],
      tick(time, dt) {
        const wild = party.tick(dt);
        const step = time * (wild ? 4.4 : 2.2) * PI;
        band.forEach((node, i) => {
          node.position.y =
            y + Math.abs(Math.sin(step / 2 + i * 0.7)) * (0.12 + wild * 0.3);
          node.rotation.z = Math.sin(step / 2 + i) * 0.1;
          node.scale.setScalar(1.12 * stage.arrive(1.1 + i * 0.12));
        });
        const t = 0.5 - 0.5 * Math.cos(time * 0.22 + ride * PI);
        cabin.position.lerpVectors(low, high, t);
        cabin.position.y += 0.2 - Math.sin(t * PI) * 0.06;
        cabin.rotation.z = Math.sin(time * 1.4) * 0.05;
        cabin.scale.setScalar(stage.arrive(1.2));
        const go = Math.sin(time * 0.26) * 2.6;
        tram.position.set(
          -5.9 + go * Math.cos(0.3),
          y + 3.22,
          -5.0 - go * Math.sin(0.3),
        );
        tram.rotation.set(0, 0.3, Math.sin(time * 9) * 0.008);
        tram.scale.setScalar(stage.arrive(1.2));
        const calm = hum.tick(dt);
        capy.position.y =
          y + 0.1 + Math.sin(time * 0.9) * 0.05 - Math.sin(calm * PI) * 0.4;
        capy.rotation.set(0, 0.34, Math.sin(time * 0.9) * 0.02);
        capy.scale.setScalar(0.94 * stage.arrive(1.2));
        plumes.forEach((node, row) => {
          node.rotation.z =
            Math.sin(time * 1.6 + row * 0.7) * (0.02 + wild * 0.05);
          node.rotation.x = -0.08 + Math.sin(time * 1.2 + row) * 0.03;
        });
        const up = Math.sin(kick.tick(dt) * PI);
        football.position.y = hand.y + 1.3 + up * 2.6;
        football.rotation.y = time * 5.2;
        football.rotation.z = 0.3;
        toucan.scale.setScalar(stage.arrive(1.2));
        toucan.rotation.set(
          Math.max(0, Math.sin(time * 1.1)) ** 10 * 0.3,
          0.5 + Math.sin(time * 0.5) * 0.4,
          0,
        );
        gulls(time);
      },
    };
  },
};
export default brazil;
