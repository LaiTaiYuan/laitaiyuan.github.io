import { CircleGeometry, Group, Matrix4, TorusGeometry } from "three";
import { PAINT } from "../paints";
import {
  at,
  ball,
  box,
  Clay,
  drum,
  lathe,
  limb,
  mix,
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
  GROUND,
  guardian,
  island,
  lantern,
  PI,
  place,
  prints,
  pulse,
  rock,
  skyline,
  roof,
  thing,
  tree,
  upon,
  write,
} from "./stage";
import type { Country, Stage } from "./stage";

// Japan, printed from cherry-wood blocks: Fuji over the lion's head, a torii in
// the waves, a pagoda, carp in the wind and a bullet train that is on time.
const INK = "#1b2c5c";
const RED = "#d8412f";
const PAPER = "#f6ecd8";
const FOAM = "#f4f6ee";

// A breaking wave cut from paper, foam fingers first: 2 wide, 2 tall
function wave(clay: Clay, on: Matrix4, tint: string, light: string) {
  const body = polygon([
    [-1.5, 0],
    [-1.1, 0.5],
    [-0.62, 1.12],
    [-0.1, 1.62],
    [0.42, 1.82],
    [0.86, 1.72],
    [1.12, 1.4],
    [1.14, 1.06],
    [0.96, 0.86],
    [0.92, 1.14],
    [0.68, 1.34],
    [0.36, 1.3],
    [0.12, 1.02],
    [0.06, 0.62],
    [0.32, 0.26],
    [0.9, 0],
  ]);
  clay.add(plate(body, 0.42, 0.05, 6), { tint, gloss: 0.2 }, on.clone());
  // The lighter stripe that runs up its back
  clay.add(
    cord(
      [
        [-1.0, 0.36, 0.27],
        [-0.5, 1.0, 0.27],
        [0.02, 1.42, 0.27],
        [0.44, 1.56, 0.27],
      ],
      (t) => 0.05 + t * 0.06,
      10,
      5,
    ).applyMatrix4(on),
    { tint: light, gloss: 0.1 },
  );
  for (const [x, y, r] of [
    [-0.12, 1.68, 0.13],
    [0.16, 1.84, 0.17],
    [0.5, 1.92, 0.19],
    [0.84, 1.82, 0.19],
    [1.1, 1.56, 0.18],
    [1.22, 1.24, 0.15],
    [1.12, 0.96, 0.13],
    [0.92, 0.78, 0.09],
    [1.3, 0.98, 0.08],
    [0.74, 1.16, 0.1],
  ])
    clay.add(ball(r, r, 0.24, 8, 6), { tint: FOAM, gloss: 0 }, upon(on, x, y));
}

function torii(clay: Clay, on: Matrix4) {
  const red = { tint: RED, gloss: 0.35 };
  for (const s of [-1, 1]) {
    clay.add(
      limb(v3(1.5 * s, 0, 0), v3(1.28 * s, 5.6, 0), 0.25, 0.21, 14),
      red,
      on.clone(),
    );
    clay.add(drum(0.36, 0.5, 14), { tint: INK }, upon(on, 1.5 * s, 0, 0));
  }
  clay.add(brick(3.7, 0.3, 0.26), red, upon(on, 0, 4.3, 0));
  clay.add(brick(0.34, 0.72, 0.3), red, upon(on, 0, 4.8, 0));
  // The two top beams rise towards their ends
  const beam = (y: number, w: number, h: number) =>
    polygon([
      [-w, y + 0.34],
      [-w * 0.5, y + 0.07],
      [0, y],
      [w * 0.5, y + 0.07],
      [w, y + 0.34],
      [w, y + 0.34 + h],
      [w * 0.5, y + 0.07 + h],
      [0, y + h],
      [-w * 0.5, y + 0.07 + h],
      [-w, y + 0.34 + h],
    ]);
  clay.add(plate(beam(5.3, 2.35, 0.32), 0.4, 0.03), red, on.clone());
  clay.add(
    plate(beam(5.62, 2.6, 0.26), 0.56, 0.03),
    { tint: INK, gloss: 0.4 },
    on.clone(),
  );
}

function pagoda(clay: Clay, x: number, z: number) {
  let y = GROUND;
  clay.from(x, y, z, 0.62);
  clay.add(brick(3.6, 0.5, 3.6), "#b8b2a4", at(x, y + 0.25, z));
  y += 0.5;
  for (let i = 0; i < 5; i++) {
    const w = 2.5 - i * 0.28;
    clay.from(x, y, z, 0.7 + i * 0.12);
    clay.add(brick(w, 1.12, w), PAPER, at(x, y + 0.56, z));
    for (let k = 0; k < 4; k++) {
      const u = (k / 3 - 0.5) * w;
      for (const s of [-1, 1]) {
        clay.add(
          brick(0.17, 1.12, 0.12),
          RED,
          at(x + u, y + 0.56, z + (s * w) / 2),
        );
        clay.add(
          brick(0.12, 1.12, 0.17),
          RED,
          at(x + (s * w) / 2, y + 0.56, z + u),
        );
      }
    }
    clay.add(brick(w + 0.24, 0.13, w + 0.24), RED, at(x, y + 0.24, z));
    clay.add(
      brick(w * 0.3, 0.62, 0.08),
      { tint: "#ffcf6b", glow: 0.7 },
      at(x, y + 0.62, z + w / 2 + 0.03),
    );
    clay.add(
      roof(w + 1.7, w + 1.7, 0.72, { ridge: 0.3, lift: 0.4, tiles: 0.045 }),
      { tint: "#2d5a63", to: "#4f8f8d", gloss: 0.3 },
      at(x, y + 1.14, z),
    );
    y += 1.62;
  }
  clay.from(x, y, z, 1.35);
  clay.add(
    limb(v3(x, y - 0.3, z), v3(x, y + 1.9, z), 0.07, 0.03, 8),
    "#e0a93a",
  );
  for (let i = 0; i < 6; i++)
    clay.add(
      new TorusGeometry(0.24 - i * 0.022, 0.045, 6, 14),
      { tint: "#e0a93a", gloss: 0.9 },
      at(x, y + 0.35 + i * 0.22, z, PI / 2),
    );
}

function carp(stage: Stage, tint: string, scale: string, long: number) {
  // Three lengths that follow each other in the wind
  const joints: Group[] = [];
  let parent: Group | Stage["group"] = stage.group;
  for (let i = 0; i < 3; i++) {
    const node = thing(
      stage,
      (clay) => {
        const r = (t: number) => 0.52 - (i + t) * 0.12;
        clay.add(
          cord(
            [
              [0, 0, 0],
              [-long / 6, 0, 0],
              [-long / 3, 0, 0],
            ],
            (t) => r(t),
            6,
            12,
          ),
          { tint: i % 2 ? scale : tint, to: tint, gloss: 0.3 },
        );
        for (const s of [-1, 1])
          for (let k = 0; k < 2; k++)
            clay.add(
              ball(0.24, 0.2, 0.05, 8, 6),
              { tint: scale, gloss: 0.2 },
              at(-long / 12 - (k * long) / 6, 0.05, s * (r(0.4) - 0.04)),
            );
        if (!i) {
          clay.add(
            new TorusGeometry(0.5, 0.07, 6, 16),
            { tint: FOAM },
            at(0, 0, 0, 0, PI / 2),
          );
          for (const s of [-1, 1]) {
            clay.add(
              ball(0.17, 0.17, 0.06, 10, 8),
              FOAM,
              at(-0.3, 0.16, 0.45 * s),
            );
            clay.add(
              ball(0.09, 0.09, 0.05, 8, 6),
              INK,
              at(-0.3, 0.16, 0.51 * s),
            );
          }
        }
        if (i === 2)
          for (const s of [-1, 1])
            clay.add(
              limb(
                v3(-long / 3, 0, 0),
                v3(-long / 3 - 0.65, 0.42 * s, 0),
                0.2,
                0.05,
                8,
              ),
              { tint: scale, gloss: 0.2 },
            );
      },
      parent,
    );
    if (i) node.position.x = -long / 3;
    joints.push(node);
    parent = node;
  }
  return joints;
}

const japan: Country = {
  look: {
    bright: true,
    fog: "#f3e7cf",
    key: [1.1, 1.02, 0.9],
    sky: [0.62, 0.64, 0.68],
    ground: [0.34, 0.3, 0.3],
    rim: [0.1, 0.12, 0.2],
    dye: {
      [PAINT.desk]: "#ecc88f",
      [PAINT.deskSide]: "#b9763d",
      [PAINT.deskLeg]: "#9c5a2f",
      [PAINT.deskFoot]: "#6f3b20",
      [PAINT.chair]: RED,
      [PAINT.shirt]: "#2b4c97",
      [PAINT.denim]: "#22356f",
      [PAINT.denimDeep]: "#1a2857",
      [PAINT.cuff]: "#f1e6cf",
      [PAINT.button]: "#e9b23c",
      [PAINT.band]: RED,
      [PAINT.cups]: "#24407f",
      [PAINT.lamp]: "#c93a2b",
      [PAINT.lampLight]: "#ee6a4d",
      [PAINT.lampBase]: "#7c1f1a",
      "#7cc46a": "#ee6a4d",
      [PAINT.machine]: "#f3e4c4",
      [PAINT.keyboard]: "#2b4c97",
      "#0a47d8": "#2b4c97",
      "#062fa0": "#1b2f66",
      "#2e8bff": "#4f86b8",
      "#7db8ff": "#8fb8cc",
      "#ffb020": "#e59a2c",
    },
    // A woodblock print: two flat tones, the grain of the block, an ink line
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 g = gl_FragCoord.xy / uDot;
        float wood = noise(flatten(vP, vO) * vec2(1.3, 15.0));
        float grain = noise(g * 0.8) * 0.5 + wood * 0.5;
        float lit = smoothstep(0.26, 0.31, key + (grain - 0.5) * 0.1);
        vec3 c = mix(tint * vec3(0.42, 0.45, 0.66), tint * vec3(1.1, 1.05, 0.96), lit);
        c *= 0.92 + grain * 0.16;
        c += vCoat.x * box * 0.22;
        return mix(c, vec3(0.012, 0.025, 0.075), outline(edge, n, 0.7, 0.82) * 0.86);
      }`,
  },
  sky: {
    // Washi, indigo wiped along the top edge, bands of mist, waves far below
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        float fibre = noise(g * vec2(0.03, 0.5)) * 0.5 + noise(g * vec2(0.42, 0.04)) * 0.5;
        vec3 c = mix(vec3(0.975, 0.925, 0.83), vec3(0.985, 0.95, 0.88), smoothstep(-0.3, 0.2, p.y));
        c = mix(c, c * mix(vec3(1.0), a + 0.5, 0.4), cloud(p, vec2(-0.4, 0.2), 0.26) * 0.5);
        c = mix(c, c * mix(vec3(1.0), b + 0.5, 0.4), cloud(p, vec2(0.4, -0.2), 0.3) * 0.6);
        c = mix(c, vec3(0.36, 0.53, 0.7), smoothstep(0.2, 0.42, p.y + 0.02 * noise(g * 0.008)) * 0.6);
        // Suyari mist: long bands with round ends. On a phone they lie under the
        // headline, round the mountain
        float high = uSize.x < 761.0 ? (uSize.y * 0.5 - min(480.0, 296.0 + 0.31 * uSize.x)) / max(uSize.x, uSize.y) : 0.17;
        for (int i = 0; i < 3; i++) {
          float k = float(i);
          float y = p.y - high + k * 0.105;
          float x = p.x + 0.55 * sin(k * 2.1 + t * (0.25 + k * 0.1));
          float d = length(vec2(max(abs(x) - 0.2 - k * 0.05, 0.0), y)) - 0.017 - k * 0.004;
          c = mix(c, mix(vec3(0.93, 0.8, 0.62), vec3(0.985, 0.94, 0.85), smoothstep(-0.02, 0.02, y)), smoothstep(0.003, 0.0, d) * 0.75);
          c = mix(c, vec3(0.55, 0.6, 0.66), smoothstep(0.0022, 0.0, abs(d)) * 0.26);
        }
        // Seigaiha, printed faintly into the paper
        vec2 q = g / vec2(64.0, 32.0);
        float row = floor(q.y);
        float s = 9.0;
        for (int i = 0; i < 2; i++) {
          vec2 m = vec2(fract(q.x + 0.5 * mod(row - float(i), 2.0)) - 0.5, (fract(q.y) + float(i)) * 0.5);
          float r = length(m) * 2.0;
          if (r < 1.0) { s = r; break; }
        }
        float line = s < 1.0 ? smoothstep(0.05, 0.02, abs(fract(s * 3.0) - 0.5) - 0.36) : 0.0;
        c -= (1.0 - line) * 0.018 * smoothstep(0.2, -0.3, p.y);
        return c * (0.965 + fibre * 0.05);
      }`,
    specks: {
      amount: 90,
      size: [9, 22],
      palette: ["#f7b9c8", "#f4a0b6", "#fbd3dc", "#ee8aa6"],
      fall: 34,
      sway: 60,
      spin: 0.12,
      // A cherry petal with its notch, folding as it falls
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          q.x /= 0.35 + 0.65 * abs(sin(t * (0.8 + seed) + seed * 30.0));
          float w = 0.52 * (1.0 - q.y * 0.35) * sqrt(max(0.0, 1.0 - q.y * q.y));
          float notch = smoothstep(0.0, 0.1, q.y - 0.62 - abs(q.x) * 1.4);
          float a = smoothstep(0.08, 0.0, abs(q.x) - w) * (1.0 - notch);
          return vec4(mix(tint, vec3(0.86, 0.35, 0.5), smoothstep(0.2, -0.9, q.y) * 0.5), a);
        }`,
    },
  },
  haze: 0.86,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "succulent", "pothos"],
  voice: "zither",
  // さくらさくら
  song: [
    [9, 2],
    [9, 2],
    [11, 4],
    [9, 2],
    [9, 2],
    [11, 4],
    [9, 2],
    [11, 2],
    [12, 2],
    [11, 2],
    [9, 2],
    [11, 1],
    [9, 1],
    [5, 4],
  ],
  beat: 0.2,
  gate: (clay) => torii(clay, at(0, -1.55, 0, 0, 0, 0, 0.56)),

  build(stage) {
    const { arm, body, group, hand, head, mesh } = stage;
    const set = new Clay();
    island(set, {
      top: { tint: "#3f6fa6", gloss: 0.3 },
      rim: { tint: INK, gloss: 0.3 },
      under: { tint: "#28467f", gloss: 0.1 },
      thick: 0.7,
    });
    // Lines of current on the water
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 3 + ((i * 7) % 11) * 0.55;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const w = 0.5 + (i % 4) * 0.3;
      set.add(
        cord(
          [
            [x - w, GROUND + 0.02, z],
            [x, GROUND + 0.02, z + 0.12],
            [x + w, GROUND + 0.02, z],
          ],
          (t) => 0.05 * Math.sin(t * PI) + 0.004,
          6,
          4,
        ),
        { tint: i % 3 ? "#7fa9c8" : FOAM, gloss: 0 },
      );
    }

    // Fuji, and the sun behind it
    const sun = thing(stage, (clay) =>
      clay.add(new CircleGeometry(2.5, 48), { tint: "#e2452f", glow: 0.9 }),
    );
    const slope = (t: number) => 9.2 * (1 - t) ** 1.35 + 1.0;
    const fuji = lathe(
      Array.from({ length: 15 }, (_, i) => {
        const t = i / 14;
        return [slope(t), t * 11.4] as const;
      }),
      44,
    );
    const cap = lathe(
      Array.from({ length: 9 }, (_, i) => {
        const t = 0.72 + (i / 8) * 0.28;
        return [slope(t) + 0.07, t * 11.4] as const;
      }).concat([[0, 11.3]]),
      44,
    );
    const p = cap.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const h = p.getY(i);
      if (h > 9.4) continue;
      // Snow runs down in tongues
      const a = Math.round((Math.atan2(p.getZ(i), p.getX(i)) / TAU) * 44);
      const to =
        h -
        [0.2, 1.5, 0.5, 2.1, 0.1, 1.1][((a % 6) + 6) % 6] *
          (1 - (h - 8.2) / 1.3);
      const k = (slope(to / 11.4) + 0.08) / Math.hypot(p.getX(i), p.getZ(i));
      p.setXYZ(i, p.getX(i) * k, to, p.getZ(i) * k);
    }
    const mountain = skyline(stage, 0.74, (clay) => {
      const on = (up: number) =>
        at(-0.9, GROUND + up, -10.4, 0, 0, 0, 1, 1, 0.42);
      clay.from(0, GROUND, -9.6, 0.3);
      clay.add(fuji, { tint: "#4d7fae", to: "#2b4c97", gloss: 0.1 }, on(0));
      clay.add(cap, { tint: "#fdf8ec", gloss: 0 }, on(0));
      clay.add(drum(1.03, 0.1, 30), { tint: "#6d7f9c" }, on(11.32));
    });
    // Mist along its foot
    set.from(0, GROUND, -9.6, 0.3);
    for (const [x, y, w] of [
      [-3.4, -1.7, 7.6],
      [4.2, -0.6, 6.4],
      [-6.6, -0.2, 4.2],
    ])
      set.add(
        limb(v3(x - w / 2, y, -9.4), v3(x + w / 2, y, -9.4), 0.42, 0.42, 10),
        { tint: "#fbf1dc", gloss: 0, glow: 0.4 },
      );

    set.from(-6.9, GROUND, -5.6, 0.5);
    torii(set, place(-6.7, -5.4, 0.16, 1.42));

    // Komainu, the lions that guard a shrine
    for (const [x, z, yaw] of [
      [-4.8, 3.2, 0.32],
      [4.8, 3.2, -0.32],
    ]) {
      set.from(x, GROUND, z, 0.7);
      guardian(set, place(x, z, yaw, 1.02), {
        fur: "#b9b3a2",
        mane: "#8b907f",
        muzzle: "#d6d0bd",
        base: "#8c8a76",
        phones: RED,
        curls: true,
      });
    }

    // Rocks with pines, moss under the pagoda, cherry trees
    set.from(6.6, GROUND, -5.6, 0.5);
    set.add(rock(4, 3.1, 0.7, 2.6, 2), "#8c8a76", at(6.4, GROUND, -5.6));
    set.add(
      ball(2.7, 0.42, 2.2, 20, 8),
      "#7f9a55",
      at(6.4, GROUND + 0.42, -5.6),
    );
    pagoda(set, 6.5, -5.8);
    set.from(8.3, GROUND, -1.9, 0.8);
    set.add(rock(9, 1.2, 0.6, 1.1), "#8c8a76", at(8.2, GROUND, -1.9));
    tree(set, place(8.2, -1.9, 0.4), {
      h: 4.6,
      leaves: ["#f7b7c6", "#f29bb1", "#fbd6dd", "#f4a9bc"],
      seed: 7,
      spread: 1.7,
      size: 0.92,
      lean: -0.5,
    });
    set.from(-8.6, GROUND, -1.4, 0.7);
    set.add(rock(14, 1.1, 0.7, 1), "#8c8a76", at(-8.5, GROUND, -1.6));
    tree(set, place(-8.4, -1.7, 2.2), {
      h: 5.6,
      leaves: ["#f7b7c6", "#f29bb1", "#fbd6dd"],
      seed: 12,
      spread: 1.6,
      size: 0.95,
      lean: 0.6,
    });
    set.from(-4.2, GROUND, -7.2, 0.6);
    set.add(rock(21, 1.2, 0.9, 1), "#8c8a76", at(-3.6, GROUND, -7.4));
    fir(set, place(-3.2, -7.6), 3.4, "#2e5b4c", "#6d8f5b");

    // On the desk: tea, sweet dumplings, a pine in a tray, lanterns below
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0],
          [0.3, 0],
          [0.33, 0.1],
          [0.45, 0.34],
          [0.47, 0.62],
          [0.42, 0.62],
          [0.4, 0.5],
          [0, 0.5],
        ],
        20,
      ),
      { tint: "#26364f", to: "#59708b", gloss: 0.6 },
      at(-2.95, 0, 1.1),
    );
    set.add(drum(0.4, 0.03, 18, 0.01), "#8bb14a", at(-2.95, 0.5, 1.1));
    set.from(-6.1, 0, 0.7, 0.66);
    set.add(
      box(1.7, 0.26, 1.05, 0.06),
      { tint: "#3e5f86", gloss: 0.7 },
      at(-6.1, 0.13, 0.7),
    );
    set.add(ball(0.66, 0.12, 0.42, 14, 6), "#7f9a55", at(-6.1, 0.27, 0.7));
    set.add(
      cord(
        [
          [-6.3, 0.25, 0.7],
          [-6.05, 0.75, 0.75],
          [-6.5, 1.15, 0.7],
          [-6.2, 1.6, 0.7],
        ],
        (t) => 0.17 - t * 0.09,
        14,
        8,
      ),
      "#7a4a2c",
    );
    for (const [x, y, r] of [
      [-5.6, 0.98, 0.5],
      [-7.05, 1.28, 0.52],
      [-6.15, 1.78, 0.62],
      [-5.75, 1.42, 0.4],
    ])
      set.add(
        ball(r, r * 0.36, r * 0.78, 14, 8),
        { tint: "#2e6b4c", to: "#5f9b5a", gloss: 0.1 },
        at(x, y, 0.72),
      );
    set.from(6.85, 0, -0.4, 1.1);
    set.add(drum(0.42, 0.05, 18), { tint: INK, gloss: 0.5 }, at(7.0, 0, 0.1));
    for (let i = 0; i < 3; i++) {
      const lean = (i - 1) * 0.22;
      set.add(
        limb(
          v3(6.98, 0.06, 0.1),
          v3(6.98 + lean * 2, 1.36, 0.1),
          0.02,
          0.02,
          5,
        ),
        "#d9b77a",
        undefined,
      );
      ["#e78aa0", "#fbf3df", "#9dbb62"].forEach((tint, k) =>
        set.add(
          ball(0.16, 0.16, 0.16, 12, 9),
          { tint, gloss: 0.5 },
          at(6.98 + lean * (0.9 + k * 0.42), 0.62 + k * 0.28, 0.1),
        ),
      );
    }
    for (const x of [-4.6, -2.3, 2.3, 4.6]) {
      set.from(x, -0.4, 1.8, 1.0 + Math.abs(x) * 0.05);
      lantern(set, at(x, -0.52, 1.86), {
        r: 0.36,
        tall: 1.15,
        tint: x % 2 > 1 || x < 0 ? RED : FOAM,
        to: "#ffb867",
        cap: INK,
        glow: 0.45,
      });
    }
    // The coat's collar over the dungarees
    set.from(0, -1.6, -2.6, 0.3);
    for (const s of [-1, 1])
      set.add(
        cord(
          [
            [0.36 * s, 1.72, -2.05],
            [0.52 * s, 1.2, -1.86],
            [0.36 * s, 0.72, -1.72],
          ],
          0.13,
          8,
          6,
        ),
        { tint: RED, gloss: 0.1 },
      );
    mesh(set.build({ pops: true }), body);

    // Waves around the rim, two rings that rock against each other
    const rings = [0, 1].map((k) => {
      const node = thing(stage, (clay) => {
        const count = 11;
        for (let i = 0; i < count; i++) {
          const a = ((i + k * 0.5) / count) * TAU;
          const r = 9.05 + k * 0.45;
          const size = 0.72 + ((i * 5 + k * 3) % 4) * 0.12;
          wave(
            clay,
            at(
              Math.cos(a) * r,
              0,
              Math.sin(a) * r,
              0,
              (k ? PI / 2 : -PI / 2) - a,
              0,
              size,
            ),
            k ? "#2b4c97" : "#3c679f",
            k ? "#6f9cc4" : "#9cc0d4",
          );
        }
      });
      node.position.y = GROUND - 0.62;
      return node;
    });

    // The bullet train, on a line around the island
    const railR = 8.05;
    const rail = thing(stage, (clay) => {
      for (const r of [railR - 0.24, railR + 0.24])
        clay.add(
          new TorusGeometry(r, 0.04, 5, 96),
          { tint: INK, gloss: 0.6 },
          at(0, GROUND + 0.52, 0, PI / 2),
        );
      clay.add(
        new TorusGeometry(railR, 0.17, 4, 96),
        "#cfc8b6",
        at(0, GROUND + 0.36, 0, PI / 2),
      );
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        clay.add(
          drum(0.12, 0.4, 8),
          "#b8b2a4",
          at(Math.cos(a) * railR, GROUND, Math.sin(a) * railR),
        );
      }
    });
    const cars = [0, 1, 2, 3, 4].map((i) =>
      thing(stage, (clay) => {
        const white = { tint: "#fbf8ee", gloss: 0.8 };
        const end = i === 0 || i === 4;
        const s = i === 4 ? -1 : 1;
        if (end)
          clay.add(
            cord(
              [
                [0, 0.36, -0.62 * s],
                [0, 0.36, 0],
                [0, 0.3, 0.5 * s],
                [0, 0.17, 1.02 * s],
              ],
              (t) => mix(0.34, 0.06, Math.max(0, t - 0.45) / 0.55),
              12,
              12,
            ),
            white,
          );
        else clay.add(box(0.66, 0.68, 1.42, 0.2, 2), white, at(0, 0.38, 0));
        clay.add(
          brick(0.71, 0.09, end ? 0.9 : 1.36),
          { tint: "#2f63b8", gloss: 0.6 },
          at(0, 0.24, end ? -0.12 * s : 0),
        );
        for (const side of [-1, 1])
          clay.add(
            brick(0.02, 0.13, end ? 0.6 : 1.1),
            INK,
            at(0.345 * side, 0.5, end ? -0.2 * s : 0),
          );
        if (end)
          clay.add(ball(0.2, 0.1, 0.22, 10, 6), INK, at(0, 0.56, 0.4 * s));
      }),
    );

    // Three carp in the wind, on a pole
    const pole = thing(stage, (clay) => {
      clay.add(limb(v3(0, 0, 0), v3(0, 13.3, 0), 0.11, 0.07, 8), "#e9d5a6");
      clay.add(
        ball(0.24, 0.24, 0.24, 12, 9),
        { tint: "#e9b23c", gloss: 1 },
        at(0, 13.5, 0),
      );
    });
    pole.position.set(-4.3, GROUND, -6.6);
    const fish = [
      carp(stage, "#2a3352", "#8b93a8", 4.2),
      carp(stage, RED, "#f3a08a", 3.5),
      carp(stage, "#3f7fb5", "#a7cfe0", 2.8),
    ];
    fish.forEach(([node], i) => {
      pole.add(node);
      node.position.set(-0.15, 12.5 - i * 1.25, 0);
    });

    // The cat that waves customers in is a cousin of his, too
    const cat = new Group();
    cat.position.set(6.75, 0, 1.15);
    cat.rotation.y = -0.25;
    cat.scale.setScalar(0.74);
    group.add(cat);
    const white = { tint: "#fdf8ec", gloss: 0.7 };
    const cub = new Group();
    cat.add(cub);
    thing(
      stage,
      (clay) => {
        clay.add(drum(1, 0.14, 24, 0.05), { tint: RED, gloss: 0.6 });
        guardian(clay, at(0, 0.12, 0, 0, 0, 0, 0.82), {
          fur: "#fdf8ec",
          mane: "#f0bd45",
          muzzle: "#fffdf6",
          phones: RED,
          gloss: 0.7,
          waves: true,
        });
        clay.add(
          new TorusGeometry(0.42, 0.07, 6, 20),
          RED,
          at(0, 1.42, 0.24, PI / 2 + 0.2),
        );
        clay.add(
          ball(0.13, 0.13, 0.13, 10, 8),
          { tint: "#e9b23c", gloss: 1 },
          at(0, 1.3, 0.68),
        );
        clay.add(
          ball(0.26, 0.38, 0.06, 14, 10),
          { tint: "#f0bd45", gloss: 1 },
          at(-0.1, 0.82, 0.7),
        );
      },
      cub,
    );
    const wavePaw = thing(
      stage,
      (clay) => {
        clay.add(
          limb(v3(0, 0, 0), v3(0.12, 0.86, 0.05), 0.17, 0.15, 12),
          white,
        );
        clay.add(ball(0.21, 0.2, 0.19, 12, 9), white, at(0.13, 0.94, 0.09));
      },
      cat,
    );
    wavePaw.position.set(0.5, 1.12, 0.4);

    // Hat: a twisted headband, and a fox to look out for him behind the ear
    thing(
      stage,
      (clay) => {
        for (const k of [0, 1])
          clay.add(
            cord(
              Array.from({ length: 28 }, (_, i) => {
                const a = (i / 28) * TAU;
                const w = i * 1.35 + k * PI;
                const r = 1.27 + Math.cos(w) * 0.07;
                return [
                  Math.sin(a) * r,
                  0.86 + Math.sin(w) * 0.07 + Math.cos(a) * -0.02,
                  Math.cos(a) * r * 0.9,
                ] as const;
              }),
              0.1,
              84,
              6,
              true,
            ),
            { tint: k ? RED : "#fbf6e8", gloss: 0.1 },
          );
        // Its knot
        for (const s of [-1, 1])
          clay.add(
            limb(
              v3(0.95, 0.95, 0.72),
              v3(1.22 + 0.12 * s, 1.0 + 0.36 * s, 0.86),
              0.09,
              0.13,
              8,
            ),
            s > 0 ? RED : "#fbf6e8",
          );
        const fox = at(-1.32, 1.5, 0.62, -0.3, -0.75, 0.32, 0.78);
        clay.add(ball(0.72, 0.66, 0.3, 18, 12), white, upon(fox, 0, 0, 0));
        clay.add(
          limb(v3(0, -0.12, 0.1), v3(0, -0.36, 0.6), 0.36, 0.12, 12),
          white,
          fox.clone(),
        );
        clay.add(ball(0.09, 0.07, 0.07, 8, 6), INK, upon(fox, 0, -0.34, 0.72));
        for (const s of [-1, 1]) {
          clay.add(
            lathe(
              [
                [0.26, 0],
                [0.18, 0.4],
                [0, 0.72],
              ],
              10,
            ),
            white,
            upon(fox, 0.42 * s, 0.42, 0, 0, 0, -0.3 * s),
          );
          clay.add(
            lathe(
              [
                [0.15, 0],
                [0.1, 0.3],
                [0, 0.5],
              ],
              8,
            ),
            RED,
            upon(fox, 0.42 * s, 0.46, 0.13, 0, 0, -0.3 * s),
          );
          clay.add(
            cord(
              [
                [0.16 * s, 0.05, 0.3],
                [0.32 * s, 0.16, 0.27],
                [0.5 * s, 0.24, 0.18],
              ],
              (t) => 0.05 * Math.sin(t * PI) + 0.012,
              8,
              5,
            ).applyMatrix4(fox),
            INK,
          );
          clay.add(
            cord(
              [
                [0.2 * s, -0.16, 0.32],
                [0.42 * s, -0.12, 0.25],
                [0.6 * s, -0.02, 0.14],
              ],
              (t) => 0.04 * Math.sin(t * PI) + 0.008,
              8,
              5,
            ).applyMatrix4(fox),
            RED,
          );
        }
        clay.add(ball(0.09, 0.15, 0.04, 8, 6), RED, upon(fox, 0, 0.36, 0.29));
      },
      head,
    );

    // In the raised paw: a festival fan
    const fan = new Group();
    fan.position.copy(hand);
    arm.add(fan);
    const disc = at(0.05, 1.42, 0.1, 0, 0.1, -0.06);
    thing(
      stage,
      (clay) => {
        clay.add(
          limb(v3(0, -0.5, 0), v3(0.05, 1.0, 0.08), 0.07, 0.06, 8),
          "#d9b77a",
        );
        clay.add(
          drum(1.0, 0.06, 40, 0.02),
          { tint: "#fdf8ec", gloss: 0.1 },
          upon(disc, 0, 0, -0.03, PI / 2),
        );
        clay.add(
          new TorusGeometry(1.0, 0.045, 6, 40),
          { tint: RED, gloss: 0.4 },
          disc.clone(),
        );
      },
      fan,
    );
    prints(
      stage,
      [
        {
          px: [256, 256],
          size: [1.92, 1.92],
          on: upon(disc, 0, 0, 0.045),
          round: true,
          gloss: 0.1,
          draw(c, w, h) {
            c.fillStyle = "#fdf8ec";
            c.fillRect(0, 0, w, h);
            c.fillStyle = "#d8412f";
            c.beginPath();
            c.arc(w / 2, h / 2, w * 0.47, 0, TAU);
            c.fill();
            write(
              c,
              "祭",
              w / 2,
              h * 0.53,
              190,
              210,
              "#fdf8ec",
              '"Zen Antique", serif',
            );
          },
        },
      ],
      fan,
    );

    const beckon = pulse(3);
    const rush = pulse(4);
    const splash = pulse(2.4);
    let turn = 1.9;
    return {
      taps: [
        {
          at: v3(6.75, 0.95, 1.15),
          r: 0.85,
          say: "千客万来！招き猫？いいえ、招き獅子です 🦁",
          go() {
            beckon.kick();
            stage.sparks(v3(6.7, 1.4, 1.4), 12);
            [12, 16, 19, 24].forEach((n, i) => stage.pluck(n, i * 0.09));
          },
        },
        {
          at: v3(0, GROUND + 0.8, railR),
          r: 2.6,
          say: "定刻どおり、ただいま通過！🚄",
          go() {
            rush.kick();
            [0, 4, 7, 12, 7, 12].forEach((n, i) => stage.pluck(n, i * 0.12));
          },
        },
        {
          at: v3(-4.8, -2.4, 3.2),
          r: 1.5,
          say: "狛犬も実は獅子。うちの親戚です 🦁",
          go: () => stage.tune([9, 11, 12, 11, 9, null, 5], 0.18),
        },
        {
          at: v3(6.5, 3.4, -5.8),
          r: 2.6,
          say: "五重の塔は、五層アーキテクチャです",
          go: () => stage.tune([0, 2, 4, 7, 9], 0.14),
        },
        {
          at: v3(-1, 6.2, -9),
          r: 2.4,
          say: "一富士、二デプロイ、三なすび 🗻",
          go() {
            splash.kick();
            stage.tune([4, 5, 9, 11, 12], 0.16);
          },
        },
        {
          at: v3(-6, 7.4, -6.6),
          r: 1.9,
          say: "鯉のぼり、本番環境でも元気です 🎏",
          go: () => stage.tune([7, 9, 12, 9, 7], 0.15),
        },
      ],
      tick(time, dt) {
        const k = stage.arrive(0.35);
        mountain();
        const roar = splash.tick(dt);
        rings.forEach((ring, i) => {
          const s = i ? 1 : -1;
          ring.scale.set(k, k * (1 + roar * 0.7), k);
          ring.rotation.y = s * Math.sin(time * 0.55 + i) * 0.07;
          ring.position.y =
            GROUND - 0.62 + Math.sin(time * 1.1 + i * 2) * 0.1 + roar * 0.4;
        });
        rail.scale.setScalar(stage.arrive(0.8));
        turn -= dt * (0.34 + rush.tick(dt) * 1.7);
        cars.forEach((car, i) => {
          circle(car, railR, turn + i * 0.188, GROUND + 0.55);
          car.rotation.y += PI;
          car.scale.setScalar(stage.arrive(1 + i * 0.08));
        });
        // Side by side with the headline, or below it
        if (stage.narrow) sun.position.set(6.6, 7.6, -12.6);
        else sun.position.set(-6, 6.4, -12.6);
        sun.scale.setScalar(stage.arrive(0.2));
        pole.scale.setScalar((stage.narrow ? 0.6 : 1) * stage.arrive(0.8));
        fish.forEach(([a, b, c], i) => {
          const s = time * 2.1 + i * 1.3;
          a.scale.setScalar(stage.arrive(1.1 + i * 0.12));
          a.rotation.set(
            0,
            Math.sin(s) * 0.16 + 0.12,
            0.05 + Math.sin(s * 0.7) * 0.05,
          );
          b.rotation.set(
            0,
            Math.sin(s - 0.8) * 0.26,
            Math.sin(s * 0.7 - 0.8) * 0.1,
          );
          c.rotation.set(
            0,
            Math.sin(s - 1.6) * 0.34,
            Math.sin(s * 0.7 - 1.6) * 0.14,
          );
        });
        cat.scale.setScalar(0.74 * stage.arrive(1.15));
        const keen = beckon.tick(dt);
        wavePaw.rotation.x =
          0.25 + Math.sin(time * (keen ? 11 : 3.2)) * (0.32 + keen * 0.3);
        fan.rotation.z = Math.sin(time * 2.6) * 0.1;
      },
    };
  },
};
export default japan;
