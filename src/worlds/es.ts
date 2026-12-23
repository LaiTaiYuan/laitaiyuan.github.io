import { TorusGeometry } from "three";
import type { Matrix4 } from "three";
import { PAINT } from "../paints";
import {
  at,
  ball,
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
  awning,
  brick,
  cord,
  cub,
  GROUND,
  guardian,
  island,
  loop,
  PI,
  place,
  prints,
  pulse,
  ribbon,
  skyline,
  thing,
  tree,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// Spain, laid in broken tiles: even the sky is a mosaic. Spires that are never
// quite finished, windmills that are servers, a bench that winds like a snake,
// a salamander, and cubs who climb on each other's shoulders.
const RED = "#dc2f2f";
const YELLOW = "#ffc62b";
const BLUE = "#1f6fd0";
const TEAL = "#17a398";
const WHITE = "#fff8ea";
const ORANGE = "#ff8a26";
const MOSAIC = [BLUE, YELLOW, TEAL, WHITE, ORANGE, RED, "#7cc4f0", "#8fd06a"];
const SIGN = '"Berkshire Swash", Georgia, serif';

// A spire like dripped sand, holes all the way up, fruit on top
function spire(clay: Clay, on: Matrix4, h: number, r: number, fruit: string) {
  const profile = Array.from({ length: 12 }, (_, i) => {
    const t = i / 11;
    return [
      r * Math.sqrt(Math.max(0, 1 - t ** 2.1)) * (1 - t * 0.12) + 0.07,
      t * h,
    ] as [number, number];
  });
  clay.add(
    lathe(profile, 14),
    { tint: "#cf9a62", to: "#f0cf9a", gloss: 0.1 },
    on.clone(),
  );
  const rows = Math.round(h / 0.52);
  for (let j = 2; j < rows - 1; j++) {
    const t = j / rows;
    const around = r * Math.sqrt(1 - t ** 2.1) * (1 - t * 0.12) + 0.05;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + (j % 2) * 0.45;
      if (Math.cos(a) < -0.3) continue;
      clay.add(
        brick(0.13, 0.3, 0.06),
        "#6b4a3a",
        upon(on, Math.sin(a) * around, t * h, Math.cos(a) * around, 0, a),
      );
    }
  }
  clay.add(
    ball(0.26, 0.2, 0.26, 10, 7),
    { tint: WHITE, gloss: 0.7 },
    upon(on, 0, h + 0.12, 0),
  );
  clay.add(
    ball(0.2, 0.26, 0.2, 10, 8),
    { tint: fruit, gloss: 0.8 },
    upon(on, 0, h + 0.44, 0),
  );
  for (let i = 0; i < 5; i++)
    clay.add(
      ball(0.08, 0.08, 0.08, 7, 5),
      { tint: MOSAIC[i], gloss: 0.8 },
      upon(
        on,
        Math.cos(i * 1.257) * 0.24,
        h + 0.24,
        Math.sin(i * 1.257) * 0.24,
      ),
    );
}

function mill(clay: Clay, on: Matrix4) {
  clay.add(
    lathe(
      [
        [0, 0],
        [1.02, 0],
        [0.98, 0.3],
        [0.86, 2.5],
        [0, 2.5],
      ],
      22,
    ),
    { tint: "#ffffff", gloss: 0.1 },
    on.clone(),
  );
  clay.add(
    lathe(
      [
        [1.0, 0.02],
        [1.02, 0.34],
      ],
      22,
    ),
    BLUE,
    upon(on, 0, 0, 0, 0, 0, 0, 1.01),
  );
  clay.add(
    lathe(
      [
        [1.0, 2.44],
        [1.02, 2.56],
        [0, 3.62],
      ],
      18,
    ),
    "#4a3a48",
    on.clone(),
  );
  clay.add(brick(0.42, 0.9, 0.1), "#8a4a2a", upon(on, 0, 0.45, 0.98));
  for (const [x, y] of [
    [-0.42, 1.8],
    [0.42, 1.8],
  ])
    clay.add(brick(0.2, 0.26, 0.08), BLUE, upon(on, x, y, 0.8));
}

const spain: Country = {
  look: {
    bright: true,
    fog: "#cfe9f5",
    key: [1.16, 1.06, 0.84],
    sky: [0.66, 0.74, 0.84],
    ground: [0.5, 0.4, 0.3],
    rim: [0.3, 0.26, 0.12],
    dye: {
      [PAINT.desk]: "#ffd24a",
      [PAINT.deskSide]: "#e0662a",
      [PAINT.deskLeg]: "#1f6fd0",
      [PAINT.deskFoot]: "#17a398",
      [PAINT.chair]: "#dc2f2f",
      [PAINT.shirt]: "#fffdf6",
      [PAINT.denim]: "#2a2530",
      [PAINT.denimDeep]: "#1a161f",
      [PAINT.cuff]: "#dc2f2f",
      [PAINT.button]: "#ffc62b",
      [PAINT.band]: "#ffc62b",
      [PAINT.cups]: "#dc2f2f",
      [PAINT.lamp]: "#17a398",
      [PAINT.lampLight]: "#5fd0c0",
      [PAINT.lampBase]: "#0f7a72",
      [PAINT.machine]: "#fff3d8",
      [PAINT.keyboard]: "#dc2f2f",
      "#7cc46a": "#5fd0c0",
      "#0a47d8": "#1f6fd0",
      "#062fa0": "#17509a",
      "#2e8bff": "#17a398",
      "#7db8ff": "#8fd8e8",
    },
    // Trencadís: broken tiles set in white mortar. Each keeps its own shade and
    // tilt, so they catch the sun one after another.
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 q = flatten(vP, vO);
        vec3 tile = tiles(q * 3.1 + 40.0);
        float one = hash(tile.yz + 3.0), two = hash(tile.yz + 71.0);
        float near = fwidth(tile.x);
        float joint = smoothstep(0.045 + near, 0.045 - near * 0.4, tile.x);
        float lit = clamp(key + (two - 0.5) * 0.26, 0.0, 1.0);
        vec3 c = tint * mix(vec3(0.5, 0.52, 0.74), vec3(1.22, 1.14, 0.98), smoothstep(0.02, 0.66, lit));
        c *= 0.84 + one * 0.34;
        c = mix(c, c * vec3(1.12, 1.0, 0.82), step(0.7, one));
        // Glaze
        float glint = pow(clamp(dot(reflect(-v, normalize(n + vec3(one - 0.5, two - 0.5, 0.0) * 0.5)), normalize(vec3(-0.46, 0.72, 0.62))), 0.0, 1.0), 26.0);
        c += glint * (0.25 + vCoat.x * 0.75);
        c += edge * edge * edge * 0.16;
        vec3 mortar = vec3(0.8, 0.74, 0.66) * (0.5 + 0.5 * key);
        return mix(c, mortar, joint * 0.72);
      }`,
  },
  sky: {
    // A sun with wavy arms, and all of it laid in pale tiles
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 tile = tiles(p * 34.0 + 9.0);
        vec2 mid = p + (hash2(tile.yz) - 0.5) * 0.012;
        float one = hash(tile.yz), two = hash(tile.yz + 19.0);
        vec3 c = mix(vec3(0.985, 0.95, 0.85), vec3(0.74, 0.89, 0.97), smoothstep(-0.3, 0.12, mid.y + (one - 0.5) * 0.1));
        c = mix(c, vec3(0.6, 0.82, 0.96), smoothstep(0.1, 0.34, mid.y + (two - 0.5) * 0.12));
        vec2 s = mid - hang(vec2(-0.02, 0.235), vec2(0.38, 0.2));
        float r = length(s), turn = atan(s.y, s.x);
        float arm = 0.074 + 0.03 * sin(turn * 11.0 + sin(r * 60.0 - t * 14.0) * 0.8);
        c = mix(c, vec3(1.0, 0.86, 0.45), smoothstep(arm + 0.03, arm + 0.02, r) * 0.7);
        c = mix(c, vec3(1.0, 0.73, 0.2), smoothstep(0.05, 0.046, r));
        // A wave of the sea along the foot
        float w = mid.y + 0.29 + 0.02 * sin(mid.x * 22.0 + t * 6.0);
        c = mix(c, mix(vec3(0.52, 0.83, 0.86), vec3(0.72, 0.92, 0.92), step(0.5, one)), smoothstep(0.004, -0.004, w) * 0.8);
        c = mix(c, c * mix(vec3(1.0), a + 0.6, 0.35), cloud(p, vec2(-0.42, 0.1), 0.2) * 0.4);
        c = mix(c, c * mix(vec3(1.0), b + 0.6, 0.35), cloud(p, vec2(0.42, -0.1), 0.24) * 0.4);
        c *= 0.95 + one * 0.07;
        float shine = pow(max(0.0, sin(two * 40.0 + t * 9.0)), 24.0);
        c += shine * 0.05;
        return mix(c, vec3(0.985, 0.975, 0.945), smoothstep(0.075, 0.03, tile.x) * 0.55);
      }`,
    specks: {
      amount: 40,
      size: [10, 24],
      palette: ["#ffffff", "#fff3d0", "#ff8a26", "#ffb04a"],
      fall: 24,
      sway: 40,
      spin: 0.14,
      // Orange blossom, and now and then a slice
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float a = atan(q.y, q.x), r = length(q);
          if (tint.b < 0.5) {
            float skin = smoothstep(0.7, 0.62, r);
            float cut = smoothstep(0.03, 0.07, abs(sin(a * 4.0)) * r) * smoothstep(0.52, 0.47, r);
            return vec4(mix(mix(vec3(1.0, 0.93, 0.78), tint, cut), tint, smoothstep(0.56, 0.6, r)), skin);
          }
          float petal = 0.36 + 0.36 * pow(abs(cos(a * 2.5)), 0.6);
          vec3 c = mix(tint, tint * 0.9, smoothstep(0.1, 0.5, r));
          c = mix(c, vec3(1.0, 0.72, 0.15), smoothstep(0.2, 0.14, r));
          return vec4(c, smoothstep(0.03, -0.05, r - petal));
        }`,
    },
  },
  haze: 0.86,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "lute",
  // The Andalusian stair: down four steps, and a flourish on each
  song: [
    [9, 1],
    [12, 0.5],
    [16, 0.5],
    [12, 0.5],
    [9, 0.5],
    [7, 1],
    [11, 0.5],
    [14, 0.5],
    [11, 0.5],
    [7, 0.5],
    [5, 1],
    [9, 0.5],
    [12, 0.5],
    [9, 0.5],
    [5, 0.5],
    [4, 0.5],
    [5, 0.25],
    [4, 0.25],
    [8, 0.5],
    [11, 0.5],
    [16, 2],
  ],
  beat: 0.36,
  gate(clay) {
    const roll = dice(4);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      const r = 1.14 + 0.07 * Math.sin(a * 9);
      clay.add(
        ball(0.16, 0.13, 0.16, 8, 6),
        { tint: MOSAIC[Math.floor(roll() * 8)], gloss: 0.9 },
        at(Math.cos(a) * r, Math.sin(a) * r, 0),
      );
      if (i % 5 === 0)
        clay.add(
          ball(0.12, 0.12, 0.12, 9, 7),
          { tint: ORANGE, gloss: 0.8 },
          at(Math.cos(a) * (r + 0.24), Math.sin(a) * (r + 0.24), 0.02),
        );
    }
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const set = new Clay();
    island(set, {
      top: { tint: "#f3d9a4", gloss: 0.2 },
      rim: { tint: WHITE, gloss: 0.6 },
      under: { tint: "#a8623a", to: "#e0a15a", gloss: 0.05 },
      seed: 13,
    });
    // A flower on the square
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 12; i++) {
        const a = ((i + (k % 2) * 0.5) / 12) * TAU;
        set.add(
          lathe(
            [
              [0.9 - k * 0.12, 0.02],
              [0, 0.02],
            ],
            14,
          ),
          { tint: MOSAIC[(i + k * 3) % 8], gloss: 0.5 },
          at(
            Math.cos(a) * (4.7 - k * 1.35),
            GROUND + 0.01 + k * 0.01,
            Math.sin(a) * (4.7 - k * 1.35),
            0,
            -a,
            0,
            1.05,
            1,
            0.6,
          ),
        );
      }
    // The bench: in and out, in and out, all the way round
    const swing = (a: number) => 8.25 + 0.42 * Math.sin(a * 13);
    const bench = (
      off: number,
      y: number,
      r: number,
      tint: string,
      gloss: number,
    ) =>
      set.add(
        cord(
          loop(130, (a) => [
            Math.cos(a) * (swing(a) + off),
            y,
            Math.sin(a) * (swing(a) + off),
          ]),
          r,
          390,
          6,
          true,
        ),
        { tint, gloss },
      );
    bench(-0.12, GROUND + 0.32, 0.3, WHITE, 0.6);
    bench(0.26, GROUND + 0.62, 0.2, "#7cc4f0", 0.7);
    for (let i = 0; i < 156; i++) {
      const a = (i / 156) * TAU;
      set.add(
        ball(0.17, 0.12, 0.17, 7, 5),
        { tint: MOSAIC[(i * 5 + (i % 3)) % 8], gloss: 0.9 },
        at(
          Math.cos(a) * (swing(a) + 0.27),
          GROUND + 0.82,
          Math.sin(a) * (swing(a) + 0.27),
        ),
      );
    }
    set.add(
      ribbon((a) => swing(a) - 0.66, 0.24, GROUND + 0.03),
      { tint: TEAL, gloss: 0.6 },
    );

    // The church that is nearly done
    const highest = skyline(stage, 0.86, (clay) => {
      const church = place(5.6, -7.4, -0.12);
      clay.from(5.6, GROUND, -7.4, 0.5);
      clay.add(
        brick(5.6, 3.0, 2.6),
        { tint: "#e2b67c", gloss: 0.1 },
        upon(church, 0, 1.5, -0.4),
      );
      for (const x of [-1.6, 0, 1.6]) {
        clay.add(
          plate(
            polygon([
              [-0.62, 0],
              [0.62, 0],
              [0.5, 1.9],
              [0, 2.9],
              [-0.5, 1.9],
            ]),
            0.3,
            0.02,
          ),
          "#cf9a62",
          upon(church, x, 0, 0.98),
        );
        clay.add(
          plate(
            polygon([
              [-0.4, 0],
              [0.4, 0],
              [0.3, 1.5],
              [0, 2.2],
              [-0.3, 1.5],
            ]),
            0.3,
            0.02,
          ),
          "#6b4a3a",
          upon(church, x, 0, 1.03),
        );
        clay.add(
          new TorusGeometry(0.24, 0.05, 6, 14),
          { tint: MOSAIC[(x + 2) | 0], gloss: 0.7 },
          upon(church, x, 1.96, 1.24),
        );
      }
      spire(clay, upon(church, -2.2, 0, 0), 8.0, 0.72, RED);
      spire(clay, upon(church, -0.78, 0, -0.5), 10.2, 0.78, YELLOW);
      spire(clay, upon(church, 0.86, 0, -0.5), 10.8, 0.8, "#8fd06a");
      spire(clay, upon(church, 2.3, 0, 0), 8.6, 0.72, ORANGE);
    });
    // La Mancha on the left
    set.from(-6.6, GROUND, -6.6, 0.55);
    set.add(
      ball(3.6, 2.2, 2.4, 24, 12),
      { tint: "#d9b45a", to: "#a9c060", gloss: 0.05 },
      at(-6.6, GROUND, -6.8),
    );
    const mills = [
      [-8.4, -6.4, 1.7, 0.94],
      [-5.4, -6.6, 1.9, 1.12],
      [-3.2, -8.2, 0.6, 0.9],
    ] as const;
    mills.forEach(([x, z, up, k]) => {
      set.from(x, GROUND + up, z, 0.7);
      mill(set, place(x, z, 0.12, k, GROUND + up));
    });
    // Orange trees, a wall with pots
    set.from(-8.7, GROUND, -2.6, 0.75);
    const grove = place(-8.5, -2.7);
    tree(set, grove, {
      h: 3.6,
      leaves: ["#2f8a3f", "#4aa54a", "#3a9a5a"],
      trunk: "#8a5a34",
      seed: 6,
      spread: 1.05,
      size: 0.85,
      puffs: 8,
      lean: 0.1,
    });
    for (let i = 0; i < 16; i++)
      set.add(
        ball(0.17, 0.17, 0.17, 9, 7),
        { tint: ORANGE, gloss: 0.6 },
        upon(
          grove,
          Math.cos(i * 2.4) * (0.7 + (i % 4) * 0.26),
          3.0 + (i % 5) * 0.34,
          0.5 + Math.sin(i * 2.4) * 0.7,
        ),
      );
    set.add(
      lathe(
        [
          [0, 0],
          [0.72, 0],
          [0.82, 0.6],
          [0, 0.6],
        ],
        18,
      ),
      { tint: "#e0662a", gloss: 0.3 },
      grove.clone(),
    );

    // A kiosk with a striped canopy: churros at any hour
    const kiosk = place(8.0, -3.4, -0.5, 0.9);
    set.from(8.0, GROUND, -3.4, 0.8);
    set.add(
      brick(2.7, 1.5, 1.2),
      { tint: TEAL, gloss: 0.6 },
      upon(kiosk, 0, 0.75, 0),
    );
    set.add(
      brick(2.9, 0.12, 1.4),
      { tint: WHITE, gloss: 0.6 },
      upon(kiosk, 0, 1.55, 0),
    );
    for (const x of [-1.25, 1.25])
      set.add(
        limb(v3(x, 1.5, 0.5), v3(x, 3.3, 0.5), 0.06, 0.06, 6),
        WHITE,
        kiosk.clone(),
      );
    awning(set, upon(kiosk, 0, 3.7, 0.0), 3.3, 1.2, [RED, YELLOW], 10, 0.5);
    set.add(brick(3.3, 0.1, 1.2), RED, upon(kiosk, 0, 3.72, -0.6));

    // The court of the lions: a basin on four backs
    const fountain = place(5.0, 3.1, -0.3, 0.86);
    set.from(5.0, GROUND, 3.1, 1.0);
    set.add(
      lathe(
        [
          [0, 0],
          [2.0, 0],
          [2.0, 0.16],
          [0, 0.16],
        ],
        12,
      ),
      { tint: WHITE, gloss: 0.5 },
      fountain.clone(),
    );
    [-0.8, 0.8].forEach((a, i) =>
      guardian(
        set,
        upon(
          fountain,
          Math.sin(a) * 1.15,
          0.14,
          Math.cos(a) * 0.8,
          0,
          a,
          0,
          0.6,
        ),
        {
          fur: "#fff4df",
          mane: "#e6d2ae",
          muzzle: "#ffffff",
          phones: i ? BLUE : RED,
          curls: true,
        },
      ),
    );
    set.add(
      lathe(
        [
          [0, 1.5],
          [0.4, 1.5],
          [1.5, 1.86],
          [1.7, 2.2],
          [1.6, 2.22],
          [1.4, 2.0],
          [0, 2.0],
        ],
        12,
      ),
      { tint: "#f6e9cf", gloss: 0.5 },
      fountain.clone(),
    );
    set.add(
      lathe(
        [
          [0.42, 0.1],
          [0.3, 0.7],
          [0.4, 1.5],
        ],
        12,
      ),
      { tint: "#f6e9cf", gloss: 0.5 },
      fountain.clone(),
    );
    set.add(
      lathe(
        [
          [1.46, 2.12],
          [0, 2.12],
        ],
        20,
      ),
      { tint: "#8fdcf0", gloss: 1, glow: 0.2 },
      fountain.clone(),
    );

    // The salamander has the best place on the square
    const lizard = place(-1.3, 5.4, -1.15, 0.86);
    set.from(-1.3, GROUND, 5.4, 1.1);
    set.add(
      cord(
        [
          [-1.7, 0.1, 0.5],
          [-1.2, 0.2, 0.1],
          [-0.5, 0.36, 0.06],
          [0.3, 0.42, 0.16],
          [0.95, 0.5, 0],
          [1.3, 0.6, -0.04],
        ],
        (t) => 0.05 + Math.sin(Math.min(1, t * 0.9 + 0.05) * PI) * 0.33,
        26,
        10,
      ).applyMatrix4(lizard),
      { tint: TEAL, to: "#8fd06a", gloss: 0.8 },
    );
    set.add(
      ball(0.42, 0.28, 0.32, 14, 10),
      { tint: "#8fd06a", gloss: 0.8 },
      upon(lizard, 1.4, 0.64, -0.04, 0, 0, 0.16),
    );
    for (const s of [-1, 1]) {
      set.add(
        ball(0.11, 0.12, 0.1, 9, 7),
        { tint: YELLOW, gloss: 1 },
        upon(lizard, 1.52, 0.86, 0.2 * s - 0.04),
      );
      set.add(
        ball(0.05, 0.06, 0.05, 7, 5),
        "#1a161f",
        upon(lizard, 1.6, 0.89, 0.22 * s - 0.04),
      );
      for (const x of [-0.2, 0.86])
        set.add(
          cord(
            [
              [x, 0.4, 0.2 * s],
              [x + 0.2, 0.34, 0.62 * s],
              [x + 0.44, 0.05, 0.78 * s],
            ],
            (t) => 0.13 - t * 0.04,
            8,
            7,
          ).applyMatrix4(lizard),
          { tint: BLUE, gloss: 0.8 },
        );
    }
    for (let i = 0; i < 9; i++)
      set.add(
        ball(0.09, 0.09, 0.09, 7, 5),
        { tint: [ORANGE, YELLOW, BLUE][i % 3], gloss: 0.9 },
        upon(
          lizard,
          -0.9 + i * 0.24,
          0.5 + Math.sin((i / 8) * PI) * 0.26,
          0.08,
        ),
      );

    // On the desk: a tortilla, churros, chocolate, and a sign for the siesta
    set.from(-6.2, 0, 0.8, 0.7);
    set.add(drum(1.0, 0.07, 28), { tint: BLUE, gloss: 0.8 }, at(-6.2, 0, 0.8));
    set.add(
      lathe(
        [
          [0, 0],
          [0.78, 0],
          [0.86, 0.18],
          [0.76, 0.4],
          [0, 0.44],
        ],
        26,
      ),
      { tint: "#f0b437", gloss: 0.4 },
      at(-6.2, 0.06, 0.8),
    );
    for (let i = 0; i < 12; i++)
      set.add(
        ball(0.13, 0.02, 0.1, 8, 5),
        { tint: "#b5701c", gloss: 0.3 },
        at(
          -6.2 + Math.cos(i * 2.4) * (0.16 + (i % 4) * 0.15),
          0.5,
          0.8 + Math.sin(i * 2.4) * (0.16 + (i % 4) * 0.15),
        ),
      );
    set.from(-4.5, 0, 1.0, 0.66);
    set.add(
      lathe(
        [
          [0.3, 0],
          [0.5, 0.9],
          [0.46, 0.9],
          [0, 0.2],
        ],
        16,
      ),
      { tint: RED, gloss: 0.2 },
      at(-4.5, 0, 1.0),
    );
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      set.add(
        limb(
          v3(-4.5 + Math.cos(a) * 0.14, 0.3, 1.0 + Math.sin(a) * 0.14),
          v3(
            -4.5 + Math.cos(a) * 0.52,
            1.5 + (i % 3) * 0.2,
            1.0 + Math.sin(a) * 0.4,
          ),
          0.1,
          0.1,
          6,
        ),
        { tint: "#d9963a", gloss: 0.3 },
      );
    }
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      drum(0.62, 0.05, 24),
      { tint: WHITE, gloss: 0.9 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0, 0.05],
          [0.3, 0.05],
          [0.46, 0.4],
          [0.48, 0.74],
          [0.43, 0.74],
          [0, 0.6],
        ],
        24,
      ),
      { tint: YELLOW, gloss: 0.9 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      drum(0.43, 0.03, 22),
      { tint: "#4a2014", gloss: 1 },
      at(-2.95, 0.64, 1.1),
    );
    set.add(
      new TorusGeometry(0.17, 0.05, 6, 14),
      { tint: YELLOW, gloss: 0.9 },
      at(-2.42, 0.42, 1.1),
    );
    set.from(6.7, 0, 1.1, 1.05);
    set.add(
      limb(v3(6.2, 0, 1.0), v3(6.5, 1.16, 0.9), 0.04, 0.04, 5),
      "#8a5a34",
    );
    set.add(
      limb(v3(7.1, 0, 1.0), v3(6.8, 1.16, 0.9), 0.04, 0.04, 5),
      "#8a5a34",
    );
    set.add(brick(1.3, 0.78, 0.07), "#8a5a34", at(6.65, 0.62, 1.02, -0.12));
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [300, 180],
        size: [1.18, 0.7],
        on: at(6.65, 0.62, 1.065, -0.12),
        glow: 0.2,
        draw(c, w, h) {
          c.fillStyle = "#17509a";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#ffc62b";
          c.lineWidth = 8;
          c.strokeRect(10, 10, w - 20, h - 20);
          write(c, "Siesta", w / 2, 70, 76, w - 50, "#ffffff", SIGN, 400);
          write(
            c,
            "vuelvo a las 17:00",
            w / 2,
            132,
            32,
            w - 50,
            "#ffc62b",
            SIGN,
            400,
          );
        },
      },
      {
        px: [400, 100],
        size: [2.8, 0.7],
        on: upon(kiosk, 0, 4.1, 0.1),
        glow: 0.35,
        draw(c, w, h) {
          c.fillStyle = "#dc2f2f";
          c.fillRect(0, 0, w, h);
          write(
            c,
            "Churrería El León",
            w / 2,
            h / 2 + 2,
            56,
            w - 30,
            "#fff3c0",
            SIGN,
            400,
          );
        },
      },
    ]);

    // Sails
    const sails = mills.map(([x, z, up, k]) => {
      const node = thing(stage, (clay) => {
        for (let i = 0; i < 4; i++) {
          const turn = at(0, 0, 0, 0, 0, (i * PI) / 2);
          clay.add(
            limb(v3(0, 0, 0), v3(0, 2.3, 0), 0.05, 0.04, 5),
            "#6b4a3a",
            turn.clone(),
          );
          clay.add(
            brick(0.62, 1.7, 0.04),
            { tint: WHITE, gloss: 0.1 },
            turn.clone().multiply(at(0.26, 1.4, 0)),
          );
          for (let j = 0; j < 4; j++)
            clay.add(
              brick(0.7, 0.05, 0.07),
              "#6b4a3a",
              turn.clone().multiply(at(0.26, 0.7 + j * 0.5, 0.01)),
            );
        }
        clay.add(ball(0.14, 0.14, 0.14, 9, 7), RED, at(0, 0, 0.06));
      });
      node.position.set(
        x + 0.12 * 1.1 * k,
        GROUND + up + 2.9 * k,
        z + 1.12 * k,
      );
      node.rotation.y = 0.12;
      return [node, k] as const;
    });
    // The crane has been here since 1882
    const crane = thing(stage, (clay) => {
      const steel = { tint: YELLOW, gloss: 0.4 };
      clay.add(limb(v3(0, 0, 0), v3(0, 12.86, 0), 0.13, 0.13, 4), steel);
      clay.add(limb(v3(-1.5, 11.8, 0), v3(4.6, 11.8, 0), 0.1, 0.07, 4), steel);
      clay.add(
        limb(v3(0, 12.8, 0), v3(3.4, 11.86, 0), 0.03, 0.03, 4),
        "#4a3a48",
      );
      clay.add(
        limb(v3(0, 12.8, 0), v3(-1.4, 11.86, 0), 0.03, 0.03, 4),
        "#4a3a48",
      );
      clay.add(brick(0.7, 0.6, 0.6), "#4a3a48", at(-1.4, 11.5, 0));
      clay.add(
        limb(v3(3.4, 11.8, 0), v3(3.4, 9.8, 0), 0.025, 0.025, 4),
        "#4a3a48",
      );
      clay.add(
        ball(0.3, 0.4, 0.3, 10, 8),
        { tint: ORANGE, gloss: 0.7 },
        at(3.4, 9.5, 0),
      );
    });
    crane.position.set(3.4, GROUND, -9.2);
    // Water
    const jets = thing(stage, (clay) => {
      const water = { tint: "#d6f6ff", gloss: 1, glow: 0.45 };
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        clay.add(
          cord(
            [
              [0, 2.1, 0],
              [Math.cos(a) * 0.3, 3.0, Math.sin(a) * 0.3],
              [Math.cos(a) * 0.72, 3.1, Math.sin(a) * 0.72],
              [Math.cos(a) * 1.0, 2.2, Math.sin(a) * 1.0],
            ],
            (t) => 0.05 + t * 0.03,
            12,
            5,
          ),
          water,
        );
      }
      clay.add(limb(v3(0, 2, 0), v3(0, 3.5, 0), 0.09, 0.05, 7), water);
    });
    jets.applyMatrix4(fountain);
    const [tall, wide] = [jets.scale.y, jets.scale.x];

    // A castle of cubs: four, three, two, and one with nerve
    const shirts = [RED, YELLOW, BLUE, TEAL];
    const floors = [4, 3, 2, 1];
    const castle = floors.flatMap((count, floor) =>
      Array.from({ length: count }, (_, i) => {
        const node = thing(stage, (clay) =>
          cub(clay, at(), {
            shirt: shirts[floor],
            phones: floor % 2 ? RED : BLUE,
            legs: "#ffffff",
            arms:
              floor === 3
                ? [
                    [0.5, 1.25, 0.1],
                    [-0.42, 0.42, 0.18],
                  ]
                : [
                    [0.5, 0.86, 0.1],
                    [-0.5, 0.86, 0.1],
                  ],
          }),
        );
        const a = (i / count) * TAU + floor * 0.6;
        const r = [0.72, 0.52, 0.33, 0][floor];
        return { node, floor, x: Math.sin(a) * r, z: Math.cos(a) * r, a };
      }),
    );

    // A cordobés hat, a carnation behind the ear
    thing(
      stage,
      (clay) => {
        const on = at(0, 1.96, -0.1, 0.2, 0, -0.1);
        clay.add(
          lathe(
            [
              [0, -0.02],
              [1.98, 0.02],
              [2.04, 0.07],
              [1.98, 0.11],
              [0.98, 0.12],
              [0.94, 0.86],
              [0.86, 0.94],
              [0, 0.96],
            ],
            40,
          ),
          { tint: "#2a2530", gloss: 0.5 },
          on.clone(),
        );
        clay.add(
          lathe(
            [
              [1.0, 0.12],
              [0.98, 0.42],
            ],
            32,
          ),
          { tint: RED, gloss: 0.6 },
          on.clone(),
        );
        const flower = at(1.36, 0.62, 0.9, 0.5, 0.6, 0);
        for (let k = 0; k < 3; k++)
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * TAU + k * 0.4;
            clay.add(
              ball(0.17 - k * 0.03, 0.17 - k * 0.03, 0.05, 7, 5),
              { tint: k % 2 ? "#ff5a5a" : RED, gloss: 0.2 },
              upon(
                flower,
                Math.cos(a) * (0.32 - k * 0.1),
                Math.sin(a) * (0.32 - k * 0.1),
                k * 0.09,
                Math.sin(a) * 0.5,
                -Math.cos(a) * 0.5,
              ),
            );
          }
        clay.add(
          limb(v3(1.36, 0.5, 0.86), v3(1.1, -0.1, 0.94), 0.05, 0.03, 6),
          "#2f8a3f",
        );
      },
      head,
    );

    // The fan: red silk with white spots
    const fan = thing(
      stage,
      (clay) => {
        const count = 13;
        for (let i = 0; i < count; i++) {
          const a = ((i + 0.5) / count - 0.5) * PI * 0.92;
          const on = at(0, 0, (i % 2) * 0.05, 0, 0, -a);
          clay.add(
            limb(v3(0, -0.12, 0), v3(0, 1.0, 0), 0.05, 0.035, 5),
            "#2a2530",
            on.clone(),
          );
          clay.add(
            plate(
              polygon([
                [-0.1, 0.82],
                [0.1, 0.82],
                [0.25, 1.94],
                [0, 2.02],
                [-0.25, 1.94],
              ]),
              0.04,
              0.01,
            ),
            { tint: i % 2 ? RED : "#f0433c", gloss: 0.25 },
            on.clone(),
          );
          clay.add(
            drum(0.085, 0.07, 12, 0).applyMatrix4(at(0, 0, 0, PI / 2)),
            "#ffffff",
            on.clone().multiply(at(0, 1.62, 0)),
          );
          if (i % 2)
            clay.add(
              drum(0.06, 0.07, 10, 0).applyMatrix4(at(0, 0, 0, PI / 2)),
              "#ffffff",
              on.clone().multiply(at(0, 1.22, 0)),
            );
        }
      },
      arm,
    );
    fan.position.copy(hand).add(v3(0.02, 0.24, 0.2));

    const collapse = pulse(3.4);
    const breeze = pulse(4);
    const lunch = pulse(3);
    let spin = 0;
    let wave = 0;
    return {
      taps: [
        {
          at: v3(-5.1, -1.8, 3.0),
          r: 1.8,
          say: "¡Pinya, tronco y anxaneta! Eso sí es arquitectura en capas 👏",
          go() {
            collapse.kick();
            stage.drums(80, 0, 0.3);
            stage.tune([12, 9, 5, 0], 0.09);
          },
        },
        {
          at: v3(-6.0, 1.2, -6.4),
          r: 2.8,
          say: "No son gigantes, Sancho. Son servidores 🌬️",
          go() {
            breeze.kick();
            stage.tune([0, 5, 9, 12], 0.12);
          },
        },
        {
          at: v3(5.6, 3.4, -7.4),
          r: 3.0,
          say: "En obras desde 1882. A su lado, mi lista de tareas va genial.",
          go: () => stage.tune([4, 8, 11, 16], 0.16),
        },
        {
          at: v3(5.0, -2.4, 3.1),
          r: 1.6,
          say: "Mis primos de la Alhambra. Llevan siglos cargando con el servidor… de agua ⛲",
          go: () => stage.tune([16, 12, 9, 7, 4], 0.1),
        },
        {
          at: v3(-1.3, GROUND + 0.6, 5.4),
          r: 1.2,
          say: "No la toques, que está tomando el sol 🦎",
          go: () => stage.tune([4, 5, 4], 0.1),
        },
        {
          at: v3(-6.2, 0.4, 0.8),
          r: 0.95,
          say: "Con cebolla. Y no acepto pull requests 🍳",
          go: () => stage.tune([7, 5, 4], 0.14),
        },
        {
          at: v3(6.65, 0.7, 1.0),
          r: 0.85,
          say: "Chist… compilando. Digo, durmiendo 😴",
          go: () => stage.tune([5, 4, 0], 0.4),
        },
        {
          at: v3(-4.5, 0.9, 1.0),
          r: 0.7,
          say: "Los churros se mojan. Los portátiles, no.",
          go: () => stage.tune([9, 12], 0.12),
        },
        {
          at: v3(8.0, -1.0, -3.0),
          r: 1.8,
          say: "¡Marchando una de churros para la mesa del león!",
          go() {
            lunch.kick();
            stage.steam(v3(7.6, -1.8, -2.4), 6);
          },
        },
      ],
      tick(time, dt) {
        highest();
        spin += dt * (0.5 + breeze.tick(dt) * 5);
        sails.forEach(([node, k], i) => {
          node.rotation.z = -spin * (1 + i * 0.12) + i;
          node.scale.setScalar(k * stage.arrive(1.0 + i * 0.1));
        });
        crane.rotation.y = 0.4 + Math.sin(time * 0.16) * 0.9;
        crane.scale.setScalar(stage.arrive(1.0));
        // On a phone it stays under the headline, clear of its last word
        if (stage.narrow) crane.scale.y *= 0.62;
        crane.position.x = stage.narrow ? 3.9 : 3.4;
        jets.scale.set(
          wide,
          tall * (0.94 + Math.sin(time * 9) * 0.05) * stage.arrive(1.3),
          wide,
        );
        // They sway; when somebody claps, down they come, and up again
        const fall = collapse.tick(dt);
        castle.forEach(({ node, floor, x, z, a }, i) => {
          const down = fall ? Math.min(1, Math.sin(fall * PI) * 2.2) : 0;
          const sway = Math.sin(time * 1.3) * 0.05 * floor;
          const y =
            floor * 1.24 * (1 - down) +
            Math.abs(Math.sin(time * 7 + i)) * down * 0.5;
          const out = 1 + down * (floor * 0.9 + 0.5);
          node.position.set(
            -5.1 + x * out + sway * (1 - down) + (floor === 3 ? down * 1.2 : 0),
            GROUND + y,
            3.1 + z * out,
          );
          node.rotation.set(
            0,
            floor === 3 ? 0.4 : 0.35 + Math.sin(a) * 0.8,
            Math.sin(time * 1.3 + 0.4) * 0.03 * floor,
          );
          node.scale.setScalar(
            1.02 * stage.arrive(1.0 + floor * 0.16 + i * 0.02),
          );
        });
        wave += dt;
        fan.rotation.z = -0.1 + Math.sin(wave * 3.2) * 0.12;
        fan.rotation.y = Math.sin(wave * 3.2) * 0.5;
        lunch.tick(dt);
      },
    };
  },
};
export default spain;
