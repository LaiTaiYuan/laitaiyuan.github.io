import { TorusGeometry } from "three";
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
  v3,
} from "../worldKit";
import {
  awning,
  brick,
  bunting,
  circle,
  cord,
  cub,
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
  rock,
  skyline,
  roof,
  swarm,
  thing,
  upon,
  write,
} from "./stage";
import type { Country } from "./stage";

// Vietnam, a lantern night in Hội An, painted in lacquer: coat upon coat of
// red-brown, gold leaf rubbed through at the edges, eggshell set into it. The
// desk stands on the river among paper lights; a motorbike with far too much
// on it goes round, and a water puppet waits for its cue.
const RED = "#c8261f";
const GOLD = "#f2b63c";
const YELLOW = "#f5b536";
const TEAL = "#1f8f88";
const LEAF = "#3f8f3a";
const PINK = "#f2668b";
const INK = "#1c0d0a";
const SHADES = [RED, "#ff7a2a", GOLD, TEAL, "#8a4bc9", PINK, "#4fa83f"];
const TITLE = '"Lobster", "Pacifico", Georgia, serif';

// The yellow houses: dark shutters, tiled eaves, bougainvillea over the door
function house(clay: Clay, on: Matrix4, w: number, wall: string, seed: number) {
  const roll = dice(seed);
  const h = 4.4;
  clay.add(brick(w, h, 1.9), { tint: wall, gloss: 0.2 }, upon(on, 0, h / 2, 0));
  clay.add(
    brick(w + 0.3, 0.12, 0.9),
    { tint: "#8a4a2a", gloss: 0.3 },
    upon(on, 0, 2.3, 1.2, 0.36),
  );
  for (let i = 0; i < Math.round(w / 0.24); i++)
    clay.add(
      limb(
        v3((i + 0.5) * 0.24 - w / 2, 2.5, 0.86),
        v3((i + 0.5) * 0.24 - w / 2, 2.17, 1.66),
        0.085,
        0.085,
        5,
      ),
      { tint: i % 2 ? "#a4562e" : "#8a4a2a", gloss: 0.3 },
      on.clone(),
    );
  const doors = Math.round(w / 1.15);
  for (let i = 0; i < doors; i++) {
    const x = ((i + 0.5) / doors - 0.5) * w * 0.94;
    clay.add(
      brick(0.72, 1.6, 0.08),
      { tint: "#ffb347", glow: 0.8 },
      upon(on, x, 0.86, 0.95),
    );
    for (const s of [-1, 1])
      clay.add(
        brick(0.2, 1.7, 0.1),
        { tint: "#4a2a1c", gloss: 0.4 },
        upon(on, x + 0.42 * s, 0.86, 1.0, 0, 0.5 * s),
      );
    clay.add(
      brick(0.5, 0.9, 0.08),
      { tint: i % 2 ? "#ffc765" : "#4a2a1c", glow: i % 2 ? 0.75 : 0 },
      upon(on, x, 3.3, 0.95),
    );
    for (const s of [-1, 1])
      clay.add(
        brick(0.22, 0.94, 0.1),
        { tint: TEAL, gloss: 0.3 },
        upon(on, x + 0.36 * s, 3.3, 1.0, 0, 0.4 * s),
      );
  }
  clay.add(
    roof(w + 0.7, 2.7, 1.2, {
      ridge: 0.96,
      lift: 0.16,
      curve: 1.15,
      tiles: 0.09,
      nx: 34,
    }),
    { tint: "#6b3420", to: "#a4562e", gloss: 0.3 },
    upon(on, 0, h, 0),
  );
  for (let i = 0; i < 24; i++)
    clay.add(
      ball(0.17 + roll() * 0.1, 0.14, 0.15, 7, 5),
      { tint: i % 3 ? PINK : i % 2 ? "#ff8fb0" : LEAF, gloss: 0.2 },
      upon(
        on,
        (roll() - 0.5) * w,
        2.62 + roll() * 0.4 - (i > 16 ? roll() * 0.9 : 0),
        1.3 + roll() * 0.4,
      ),
    );
}

const vietnam: Country = {
  look: {
    fog: "#1f0c0c",
    key: [1.06, 0.84, 0.6],
    sky: [0.5, 0.4, 0.42],
    ground: [0.52, 0.2, 0.1],
    rim: [1.2, 0.62, 0.16],
    dye: {
      [PAINT.desk]: "#6b2418",
      [PAINT.deskSide]: "#f2b63c",
      [PAINT.deskLeg]: "#4a1812",
      [PAINT.deskFoot]: "#f2b63c",
      [PAINT.chair]: "#1f8f88",
      [PAINT.shirt]: "#e8483a",
      [PAINT.denim]: "#fff3dc",
      [PAINT.denimDeep]: "#e0cda4",
      [PAINT.cuff]: "#f2b63c",
      [PAINT.button]: "#f2b63c",
      [PAINT.band]: "#f2b63c",
      [PAINT.cups]: "#c8261f",
      [PAINT.lamp]: "#1f8f88",
      [PAINT.lampLight]: "#5fc9bc",
      [PAINT.lampBase]: "#14665f",
      [PAINT.machine]: "#ffe9c4",
      [PAINT.keyboard]: "#c8261f",
      "#7cc46a": "#5fc9bc",
      "#0a47d8": "#1f8f88",
      "#062fa0": "#14665f",
      "#2e8bff": "#f2b63c",
      "#7db8ff": "#ffe0a0",
    },
    // Lacquer: deep and wet, gold leaf where the top coat was sanded away,
    // flecks of eggshell in what is pale
    finish: /* glsl */ `
      vec3 finish(vec3 color, vec3 tint, float key, float edge, float box, vec3 n, vec3 v) {
        vec2 q = flatten(vP, vO);
        float worn = fbm(q * 2.1 + 11.0);
        vec3 c = color * vec3(1.02, 0.94, 0.9);
        c = c * c * 0.55 + c * 0.62; // deeper in the dark
        // Leaf
        float flake = tiles(q * 5.0 + 3.0).x;
        float gold = smoothstep(0.62, 0.74, worn + edge * 0.3) * smoothstep(0.02, 0.1, flake);
        vec3 leaf = vec3(1.0, 0.56, 0.1) * (0.5 + key * 0.9) + vec3(1.0, 0.8, 0.4) * box * 0.8;
        // Eggshell
        float pale = smoothstep(0.45, 0.8, min(tint.r, min(tint.g, tint.b)));
        #if defined(FACE) || defined(PICTURE)
        gold = pale = 0.0;
        #endif
        float floors = step(0.9, vO.y) * step(vP.y, -3.7);
        gold *= 1.0 - 0.72 * floors;
        c = mix(c, leaf, gold * (0.5 + 0.3 * vCoat.x));
        vec3 shell = tiles(q * 9.0);
        c = mix(c, c * (0.72 + 0.34 * hash(shell.yz)), pale * 0.6);
        c = mix(c, vec3(0.2, 0.09, 0.05), pale * smoothstep(0.09, 0.02, shell.x) * 0.5);
        // The polish: a second, sharper light, and lanterns that slide over it
        vec3 r = reflect(-v, n);
        float sheen = pow(clamp(dot(r, normalize(vec3(-0.3, 0.66, 0.7))), 0.0, 1.0), 46.0);
        float lamps = pow(0.5 + 0.5 * sin(r.x * 9.0 + uClock * 0.4), 18.0) * smoothstep(0.2, 0.7, r.y);
        c += (sheen * 0.75 + lamps * 0.16) * vec3(1.0, 0.86, 0.62) * (0.4 + 0.6 * vCoat.x);
        c += vec3(0.9, 0.42, 0.08) * edge * edge * edge * 0.26;
        // The river carries the lanterns' light
        float river = floors * smoothstep(1.4, 2.4, tint.b / max(tint.r, 0.01));
        float wave = 0.5 + 0.5 * sin(vP.z * 9.0 + sin(vP.x * 2.2 + uClock * 0.9) * 2.0 + uClock * 1.3);
        float lit = pow(noise(vec2(vP.x * 1.1, 3.0)), 1.6) * wave;
        c = mix(c, vec3(0.012, 0.05, 0.07) + mix(vec3(1.0, 0.2, 0.05), vec3(1.0, 0.62, 0.14), noise(vP.xz * 0.7)) * lit * 0.9, river * 0.85);
        return c;
      }`,
  },
  sky: {
    // A lacquer panel: red-brown to black, clouds of gold leaf, hills in mist
    paint: /* glsl */ `
      vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
        vec3 c = mix(vec3(0.2, 0.05, 0.045), vec3(0.075, 0.03, 0.045), smoothstep(-0.3, 0.3, p.y));
        c += a * 0.13 * cloud(p, vec2(-0.42, 0.2), 0.32) + b * 0.13 * cloud(p, vec2(0.4, -0.05), 0.3);
        // Leaf, rubbed through in drifts
        vec2 q = p * vec2(1.0, 2.3);
        float drift = fbm(q * 4.4 + vec2(t * 0.07, 3.0));
        float flake = tiles(p * 96.0).x;
        float lay = smoothstep(0.56, 0.74, drift) * smoothstep(0.02, 0.14, flake);
        float shine = 0.6 + 0.4 * sin(p.x * 7.0 + p.y * 5.0 + t * 5.0);
        c = mix(c, vec3(0.86, 0.58, 0.2) * shine, lay * 0.24);
        for (int i = 0; i < 3; i++) {
          float k = float(i);
          float x = p.x * (2.6 + k) + k * 5.1;
          float stone = smoothstep(0.36, 0.78, noise(vec2(x * 2.2, k)));
          float top = -0.17 - k * 0.045 + stone * 0.13 + noise(vec2(x * 14.0, k)) * 0.012;
          c = mix(c, mix(vec3(0.2, 0.09, 0.075), vec3(0.09, 0.035, 0.035), k * 0.5), smoothstep(0.002, -0.002, p.y - top) * 0.9);
          c += vec3(0.5, 0.26, 0.08) * smoothstep(0.004, 0.0, abs(p.y - top)) * 0.28;
        }
        // The river gives the lanterns back
        float w = p.y + 0.27;
        float ripple = sin(p.y * 420.0 + sin(p.x * 26.0 + t * 8.0) * 2.4) * 0.5 + 0.5;
        float light = pow(0.5 + 0.5 * sin(p.x * 46.0 + ripple * 1.4), 6.0);
        c += mix(vec3(0.9, 0.32, 0.1), vec3(0.95, 0.66, 0.2), noise(vec2(p.x * 9.0, 1.0))) * light * ripple * smoothstep(0.0, -0.05, w) * 0.3;
        return c;
      }`,
    stars: ["#ffe9b8", "#ffd27a", "#ffb84a", "#ff9a5a", "#ffffff"],
    specks: {
      amount: 44,
      size: [12, 34],
      palette: SHADES,
      fall: -16,
      sway: 22,
      // Silk lanterns that got away
      draw: /* glsl */ `
        vec4 draw(vec2 q, vec3 tint, float seed, float t) {
          float a = seed * -40.0;
          q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
          float s = sin(t * 0.9 + seed * 30.0) * 0.1;
          q.x += q.y * s;
          float form = seed < 0.4 ? length(q * vec2(1.0, 1.25)) - 0.46 : seed < 0.7 ? length(q * vec2(1.35, 0.9)) - 0.46 : max(abs(q.x) * 1.1 + abs(q.y) * 0.62 - 0.46, abs(q.y) - 0.5);
          float body = smoothstep(0.04, -0.04, form);
          float ribs = 0.82 + 0.18 * cos(q.x / max(0.12, sqrt(max(0.02, 0.24 - q.y * q.y))) * 9.0);
          float tail = smoothstep(0.03, 0.0, abs(q.x)) * step(q.y, -0.42) * step(-0.86, q.y);
          float cap = step(abs(q.x), 0.14) * step(abs(abs(q.y) - 0.44), 0.05);
          vec3 c = mix(tint * ribs + 0.32 * exp(-dot(q, q) * 7.0), vec3(0.95, 0.72, 0.25), max(cap, tail));
          return vec4(c, max(max(body, tail), cap) * 0.92 + exp(-length(q) * 4.0) * 0.26 * (1.0 - body));
        }`,
    },
  },
  haze: 0.7,
  span: 17.6,
  without: ["floor", "bulb", "rays", "mug", "books", "succulent", "pothos"],
  voice: "zither",
  // A five-note tune for the đàn tranh
  song: [
    [7, 1],
    [9, 0.5],
    [12, 0.5],
    [14, 1],
    [12, 0.5],
    [9, 0.5],
    [7, 1.5],
    [4, 0.5],
    [2, 1],
    [4, 0.5],
    [7, 0.5],
    [9, 1],
    [7, 0.5],
    [4, 0.5],
    [2, 0.5],
    [0, 0.5],
    [2, 1],
    [0, 2],
  ],
  beat: 0.4,
  gate(clay) {
    // A conical hat, seen from inside, with silk around its rim
    clay.add(new TorusGeometry(1.1, 0.06, 6, 60), {
      tint: "#e9cf94",
      gloss: 0.3,
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      lantern(clay, at(Math.cos(a) * 1.26, Math.sin(a) * 1.26 + 0.18, 0), {
        r: 0.16,
        tall: 0.86 + (i % 3) * 0.2,
        tint: SHADES[i % 7],
        glow: 0.8,
        tassel: true,
      });
    }
    for (let i = 0; i < 36; i++)
      clay.add(
        ball(0.05, 0.05, 0.05, 6, 5),
        { tint: GOLD, gloss: 1 },
        at(
          Math.cos((i / 36) * TAU) * 1.1,
          Math.sin((i / 36) * TAU) * 1.1,
          0.07,
        ),
      );
  },

  build(stage) {
    const { arm, body, hand, head, mesh } = stage;
    const set = new Clay();
    const y = GROUND;
    island(set, {
      top: { tint: "#2a5a60", gloss: 1 },
      rim: { tint: "#8a4a2a", gloss: 0.4 },
      under: { tint: "#3a1a14", to: "#7a3a24", gloss: 0.3 },
      seed: 29,
    });
    // Planks for the desk, a quay for the road
    set.add(
      drum(4.7, 0.16, 48, 0.04),
      { tint: "#7a4426", gloss: 0.4 },
      at(0, y, 0.6),
    );
    for (let i = -8; i <= 8; i++) {
      const z = i * 0.54;
      set.add(
        brick(2 * Math.sqrt(Math.max(0.1, 4.5 ** 2 - z * z)), 0.05, 0.47),
        { tint: i % 2 ? "#9a5a34" : "#8a4c2a", gloss: 0.4 },
        at(0, y + 0.17, 0.6 + z),
      );
    }
    lane(set, 8.35, 1.5, { tint: "#6b5148", gloss: 0.3 }, y + 0.05);
    for (let i = 0; i < 44; i++)
      set.add(
        brick(0.07, 0.03, 0.42),
        { tint: "#f5e0b0", gloss: 0.2 },
        at(
          Math.cos((i / 44) * TAU) * 8.35,
          y + 0.08,
          Math.sin((i / 44) * TAU) * 8.35,
          0,
          -(i / 44) * TAU,
        ),
      );

    // Old town
    [
      [-8.4, -5.4, 3.0, YELLOW, 0.44],
      [-5.0, -7.2, 3.6, "#f0a52a", 0.22],
      [-1.2, -8.2, 3.2, "#f7c45a", 0.04],
    ].forEach(([x, z, w, wall, yaw], i) => {
      set.from(x as number, y, z as number, 0.45 + i * 0.08);
      house(
        set,
        place(x as number, z as number, yaw as number),
        w as number,
        wall as string,
        4 + i * 3,
      );
    });
    // The covered bridge
    set.from(6.6, y, -5.0, 0.7);
    const bridge = place(6.4, -5.6, -0.34, 1.04);
    for (const x of [-2.2, 0, 2.2])
      set.add(
        brick(0.7, 1.4, 1.7),
        { tint: "#a8978a", gloss: 0.1 },
        upon(bridge, x, 0.7, 0),
      );
    for (const x of [-1.1, 1.1])
      set.add(
        new TorusGeometry(0.76, 0.2, 5, 14, PI),
        { tint: "#a8978a", gloss: 0.1 },
        upon(bridge, x, 0.62, 0, 0, 0, 0, 1, 1, 4),
      );
    set.add(
      brick(5.6, 0.2, 1.9),
      { tint: "#6b2418", gloss: 0.4 },
      upon(bridge, 0, 1.5, 0),
    );
    for (let i = 0; i < 8; i++)
      for (const z of [-0.8, 0.8])
        set.add(
          limb(
            v3((i - 3.5) * 0.76, 1.6, z),
            v3((i - 3.5) * 0.76, 3.1, z),
            0.08,
            0.08,
            6,
          ),
          { tint: "#8a2a1c", gloss: 0.5 },
          bridge.clone(),
        );
    for (const z of [-0.8, 0.8])
      set.add(
        brick(5.4, 0.5, 0.08),
        { tint: "#a4382a", gloss: 0.4 },
        upon(bridge, 0, 1.86, z),
      );
    set.add(
      roof(6.5, 2.8, 1.0, {
        ridge: 0.9,
        lift: 0.34,
        curve: 1.3,
        tiles: 0.09,
        nx: 44,
      }),
      { tint: "#4a4038", to: "#7a6a58", gloss: 0.2 },
      upon(bridge, 0, 3.1, 0),
    );
    set.add(
      roof(2.6, 3.2, 0.9, {
        ridge: 0.8,
        lift: 0.3,
        curve: 1.3,
        tiles: 0.08,
        nx: 22,
      }),
      { tint: "#4a4038", to: "#7a6a58", gloss: 0.2 },
      upon(bridge, 0, 3.9, 0),
    );
    for (let i = 0; i < 5; i++)
      lantern(set, upon(bridge, (i - 2) * 1.05, 3.0, 0.95), {
        r: 0.22,
        tall: 0.9,
        tint: SHADES[i],
        glow: 0.9,
      });

    // Limestone from the bay, a junk between it
    const highest = skyline(stage, 0.86, (clay) => {
      for (const [x, z, w, h, seed] of [
        [3.0, -9.8, 1.3, 7.0, 3],
        [8.6, -8.4, 1.5, 8.4, 7],
        [5.6, -10.4, 1.2, 9.6, 12],
      ]) {
        clay.from(x, y, z, 0.5);
        clay.add(
          rock(seed, w, h, w, 3, 0.28),
          { tint: "#2a3a34", to: "#5f7a58", gloss: 0.1 },
          at(x, y + h * 0.1, z, 0, seed),
        );
      }
    });
    // Banana leaves, a frangipani in a pot
    set.from(-9.2, y, -2.0, 0.75);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      const h = 3.0 + (i % 3) * 0.7;
      set.add(
        cord(
          [
            [-9.0, y, -2.2],
            [-9.0 + Math.cos(a) * 0.5, y + h * 0.6, -2.2 + Math.sin(a) * 0.5],
            [-9.0 + Math.cos(a) * 1.5, y + h, -2.2 + Math.sin(a) * 1.4],
            [-9.0 + Math.cos(a) * 2.0, y + h * 0.78, -2.2 + Math.sin(a) * 1.9],
          ],
          (t) =>
            t < 0.3
              ? 0.07
              : 0.04 + 0.4 * Math.sin(((t - 0.3) / 0.7) * PI) ** 0.7,
          16,
          5,
        ),
        { tint: "#2f7a34", to: "#8fc24a", gloss: 0.6 },
      );
    }

    // A phở stall on the quay, at low tables
    const stall = place(7.4, -1.5, -0.55, 0.9);
    set.from(7.4, y, -1.5, 0.85);
    set.add(
      brick(2.6, 1.2, 1.1),
      { tint: "#8a4a2a", gloss: 0.4 },
      upon(stall, 0, 0.7, 0),
    );
    set.add(
      brick(2.4, 0.7, 0.06),
      { tint: "#c9e4e0", gloss: 1, glow: 0.12 },
      upon(stall, 0, 1.6, 0.4),
    );
    for (const x of [-1.2, 1.2])
      set.add(
        limb(v3(x, 1.3, 0.5), v3(x, 3.1, 0.5), 0.05, 0.05, 6),
        "#c9b08a",
        stall.clone(),
      );
    awning(
      set,
      upon(stall, 0, 3.4, 0),
      3.1,
      1.1,
      ["#2f6fb5", "#fff3dc", RED],
      9,
      0.44,
    );
    set.add(brick(3.1, 0.1, 1.1), "#2f6fb5", upon(stall, 0, 3.42, -0.55));
    set.add(
      lathe(
        [
          [0, 0],
          [0.46, 0],
          [0.5, 0.7],
          [0.54, 0.74],
          [0, 0.66],
        ],
        20,
      ),
      { tint: "#d9dfe6", gloss: 1 },
      upon(stall, -0.7, 1.3, -0.1),
    );
    for (const [x, z] of [
      [-1.5, 1.6],
      [1.4, 1.8],
    ]) {
      set.add(
        brick(0.7, 0.08, 0.7),
        { tint: x > 0 ? RED : "#2f6fb5", gloss: 0.8 },
        upon(stall, x, 0.6, z),
      );
      for (const [a, b] of [
        [-0.28, -0.28],
        [0.28, -0.28],
        [-0.28, 0.28],
        [0.28, 0.28],
      ])
        set.add(
          limb(
            v3(x + a, 0.05, z + b),
            v3(x + a * 0.9, 0.58, z + b * 0.9),
            0.04,
            0.04,
            5,
          ),
          { tint: x > 0 ? RED : "#2f6fb5", gloss: 0.8 },
          stall.clone(),
        );
    }

    // Silk over the water, from house to bridge
    const strings: [
      readonly [number, number, number],
      readonly [number, number, number],
      number,
      number,
    ][] = [
      [[-7.6, 3.2, -3.4], [1.2, 5.2, -5.4], 0.7, 8],
      [[0.6, 5.6, -5.6], [8.6, 3.0, -3.6], 0.9, 7],
      [[-9.0, 1.0, 0.6], [-6.2, 3.4, -4.4], 0.3, 3],
    ];
    strings.forEach(([a, b, sag, count], k) =>
      bunting(
        set,
        a,
        b,
        sag,
        count,
        (on, i) => {
          const kind = (i + k) % 3;
          lantern(set, on, {
            r: [0.36, 0.28, 0.42][kind],
            tall: [1, 1.5, 0.7][kind],
            tint: SHADES[(i * 3 + k) % 7],
            glow: 0.86,
            sides: kind === 1 ? 6 : 12,
          });
        },
        "#4a2a1c",
      ),
    );

    // The guardian of the village gate
    set.from(5.0, y, 3.0, 1.0);
    const nghe = place(4.9, 3.6, -0.36, 1.0, y + 0.02);
    const face = guardian(set, nghe, {
      fur: "#d9a13a",
      mane: "#b5341f",
      muzzle: "#ffe0a0",
      base: "#5a3020",
      phones: TEAL,
      gloss: 0.7,
      curls: true,
    });
    for (let i = 0; i < 5; i++)
      set.add(
        cord(
          [
            [(i - 2) * 0.2, 0.5, 0],
            [(i - 2) * 0.3, 0.84, -0.1],
            [(i - 2) * 0.36 + 0.1, 1.1 - Math.abs(i - 2) * 0.1, -0.3],
          ],
          (t) => 0.1 - t * 0.085,
          8,
          6,
        ).applyMatrix4(face),
        { tint: GOLD, gloss: 0.9 },
      );

    // On the desk: phở, coffee that takes its time, dragon fruit, sesame sweets
    set.from(-6.2, 0, 0.8, 0.7);
    const bowl = at(-6.1, 0, 0.85);
    set.add(
      lathe(
        [
          [0, 0.02],
          [0.4, 0],
          [0.44, 0.1],
          [0.9, 0.52],
          [0.98, 0.66],
          [0.9, 0.66],
          [0, 0.54],
        ],
        30,
      ),
      { tint: "#fff6e6", gloss: 1 },
      bowl.clone(),
    );
    set.add(
      lathe(
        [
          [0.905, 0.5],
          [0.95, 0.58],
          [0.965, 0.6],
        ],
        30,
      ),
      { tint: "#2f6fb5", gloss: 1 },
      bowl.clone(),
    );
    set.add(
      drum(0.88, 0.03, 28),
      { tint: "#d98a3a", gloss: 1, glow: 0.12 },
      upon(bowl, 0, 0.56, 0),
    );
    for (let i = 0; i < 9; i++)
      set.add(
        cord(
          loop(7, (a) => [
            Math.cos(a) * (0.2 + (i % 4) * 0.12) + (i % 3) * 0.08 - 0.1,
            0.61 + (i % 3) * 0.02,
            Math.sin(a) * (0.16 + (i % 4) * 0.12),
          ]),
          0.035,
          26,
          5,
          true,
        ).applyMatrix4(bowl),
        { tint: "#fffaf0", gloss: 0.8 },
      );
    for (let i = 0; i < 5; i++)
      set.add(
        ball(0.2, 0.03, 0.14, 9, 6),
        { tint: i % 2 ? "#a85a4a" : "#c9786a", gloss: 0.6 },
        upon(
          bowl,
          0.3 + (i % 3) * 0.14,
          0.66 + i * 0.015,
          -0.24 + i * 0.12,
          0.1,
          i,
          0.1,
        ),
      );
    for (let i = 0; i < 14; i++)
      set.add(
        brick(0.12, 0.02, 0.05),
        i % 3 ? "#4fae3f" : RED,
        upon(
          bowl,
          -0.36 + ((i * 7) % 10) * 0.05,
          0.68,
          -0.3 + ((i * 3) % 10) * 0.07,
          0,
          i,
        ),
      );
    for (const s of [0, 1])
      set.add(
        limb(
          v3(-0.9 + s * 0.12, 0.7, 0.7),
          v3(0.86 + s * 0.12, 0.8, -0.5),
          0.035,
          0.028,
          6,
        ),
        { tint: INK, gloss: 0.9 },
        bowl.clone(),
      );
    set.from(-4.4, 0, 1.0, 0.66);
    set.add(
      ball(0.56, 0.66, 0.54, 18, 13),
      { tint: "#e8336e", gloss: 0.7 },
      at(-4.45, 0.62, 1.0),
    );
    for (let i = 0; i < 16; i++) {
      const v = 0.9 - (i / 16) * 1.7;
      const a = i * 2.4;
      const r = Math.sqrt(Math.max(0.05, 1 - v * v)) * 0.54;
      const from = v3(
        -4.45 + Math.cos(a) * r * 0.9,
        0.62 + v * 0.6,
        1.0 + Math.sin(a) * r * 0.9,
      );
      set.add(
        limb(
          from,
          v3(
            from.x + Math.cos(a) * 0.24,
            from.y + 0.26,
            from.z + Math.sin(a) * 0.24,
          ),
          0.11,
          0.015,
          6,
        ),
        { tint: "#e8336e", to: "#8fc24a", gloss: 0.6 },
      );
    }
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0.02],
          [0.28, 0.02],
          [0.36, 0.66],
          [0, 0.66],
        ],
        22,
      ),
      { tint: "#fff0cf", gloss: 1 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0.31, 0.24],
          [0.372, 0.7],
          [0, 0.7],
        ],
        22,
      ),
      { tint: "#3a1a10", gloss: 1 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      lathe(
        [
          [0.5, 0.72],
          [0.5, 0.77],
          [0.3, 0.8],
          [0.3, 1.2],
          [0.33, 1.22],
          [0.33, 1.26],
          [0, 1.3],
        ],
        22,
      ),
      { tint: "#dfe5ec", gloss: 1 },
      at(-2.95, 0, 1.1),
    );
    set.add(ball(0.06, 0.06, 0.06, 8, 6), INK, at(-2.95, 1.35, 1.1));
    set.from(6.6, 0, 1.1, 1.05);
    set.add(
      drum(0.9, 0.1, 30, 0.04),
      { tint: "#8a2a1c", gloss: 0.8 },
      at(6.6, 0, 1.1),
    );
    for (let i = 0; i < 9; i++) {
      const [ring, a] = i < 6 ? [0.54, i * 1.047] : [0.22, i * 2.09];
      const up = i < 6 ? 0 : 0.34;
      set.add(
        ball(0.25, 0.23, 0.25, 12, 9),
        { tint: "#e0a24a", gloss: 0.5 },
        at(6.6 + Math.cos(a) * ring, 0.32 + up, 1.1 + Math.sin(a) * ring),
      );
      for (let k = 0; k < 9; k++)
        set.add(
          ball(0.025, 0.02, 0.025, 4, 3),
          "#fff3dc",
          at(
            6.6 + Math.cos(a) * ring + Math.cos(k * 2.4) * 0.18,
            0.46 + up + (k % 3) * 0.03,
            1.1 + Math.sin(a) * ring + Math.sin(k * 2.4) * 0.18,
          ),
        );
    }
    mesh(set.build({ pops: true }), body);

    prints(stage, [
      {
        px: [330, 120],
        size: [2.2, 0.8],
        on: upon(stall, 0, 3.9, 0.1),
        glow: 0.55,
        draw(c, w, h) {
          c.fillStyle = "#c8261f";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#f2b63c";
          c.lineWidth = 7;
          c.strokeRect(8, 8, w - 16, h - 16);
          write(
            c,
            "Phở Sư Tử",
            w / 2,
            h / 2 + 2,
            72,
            w - 50,
            "#ffe9b0",
            TITLE,
            400,
          );
        },
      },
      {
        px: [420, 90],
        size: [2.8, 0.6],
        on: at(0, -0.33, 1.94),
        glow: 0.4,
        draw(c, w, h) {
          c.fillStyle = "#4a1812";
          c.fillRect(0, 0, w, h);
          write(
            c,
            "Từ từ rồi khoai cũng nhừ",
            w / 2,
            h / 2 + 2,
            50,
            w - 30,
            "#f2b63c",
            TITLE,
            400,
          );
        },
      },
    ]);

    // Paper lights on the river
    const boat = new Clay();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      boat.add(
        ball(0.13, 0.03, 0.2, 8, 5),
        { tint: "#ff8fb0", to: "#fff0e6", glow: 0.35 },
        at(
          Math.cos(a) * 0.2,
          0.07,
          Math.sin(a) * 0.2,
          0,
          -a + PI / 2,
          0,
        ).multiply(at(0, 0, 0, -0.5)),
      );
    }
    boat.add(
      lathe(
        [
          [0.1, 0],
          [0.09, 0.2],
          [0, 0.22],
        ],
        10,
      ),
      { tint: "#ffd27a", glow: 1 },
      at(0, 0.06, 0),
    );
    const drift = swarm(stage, boat, 22, (node, i, time) => {
      const a = i * 0.93 + time * 0.03 * (i % 2 ? 1 : -1);
      const r = 5.5 + (i % 4) * 0.55;
      node.position.set(
        Math.cos(a) * r,
        y + 0.08 + Math.sin(time * 1.6 + i) * 0.03,
        Math.sin(a) * r,
      );
      node.rotation.y = i + time * 0.1;
      node.scale.setScalar(
        (0.9 + (i % 3) * 0.2) * stage.arrive(1.1 + (i % 6) * 0.05),
      );
    });

    // Xe máy: a family, a fridge, chickens, balloons and a goldfish
    const bike = thing(stage, (clay) => {
      const paint = { tint: "#2f8fd0", gloss: 1 };
      for (const z of [-0.62, 0.66]) {
        clay.add(
          new TorusGeometry(0.27, 0.08, 8, 20),
          INK,
          at(0, 0.34, z, 0, PI / 2),
        );
        for (let k = 0; k < 3; k++)
          clay.add(
            limb(
              v3(
                0,
                0.34 - Math.sin(k * 1.05) * 0.24,
                z - Math.cos(k * 1.05) * 0.24,
              ),
              v3(
                0,
                0.34 + Math.sin(k * 1.05) * 0.24,
                z + Math.cos(k * 1.05) * 0.24,
              ),
              0.02,
              0.02,
              4,
            ),
            "#d9dfe6",
          );
      }
      clay.add(
        limb(v3(0, 0.36, 0.66), v3(0, 1.06, 0.42), 0.09, 0.07, 8),
        paint,
      );
      clay.add(limb(v3(0, 0.56, 0.4), v3(0, 0.5, -0.5), 0.15, 0.2, 9), paint);
      clay.add(box(0.3, 0.12, 1.0, 0.05), INK, at(0, 0.78, -0.3));
      clay.add(
        limb(v3(-0.36, 1.12, 0.36), v3(0.36, 1.12, 0.36), 0.035, 0.035, 6),
        INK,
      );
      clay.add(
        ball(0.1, 0.1, 0.07, 9, 7),
        { tint: "#fff3c0", glow: 1 },
        at(0, 0.98, 0.52),
      );
      // Mum steers, one cub in front, one behind
      cub(clay, at(0, 0.62, 0.02, 0, 0, 0, 0.82), {
        shirt: PINK,
        phones: TEAL,
        legs: "#2a3a7a",
        arms: [
          [0.34, 0.6, 0.42],
          [-0.34, 0.6, 0.42],
        ],
      });
      clay.add(
        lathe(
          [
            [0.62, 0],
            [0.02, 0.44],
          ],
          18,
        ),
        { tint: "#e9cf94", gloss: 0.3 },
        at(0, 1.86, 0.03),
      );
      cub(clay, at(0, 0.7, 0.36, 0, 0, 0, 0.42), {
        shirt: YELLOW,
        phones: RED,
      });
      // The fridge
      clay.add(
        box(0.86, 1.36, 0.66, 0.08),
        { tint: "#eef4f6", gloss: 0.9 },
        at(0, 1.56, -0.8),
      );
      clay.add(brick(0.88, 0.03, 0.68), "#a9b6bd", at(0, 1.86, -0.8));
      clay.add(
        limb(v3(0.45, 1.3, -0.6), v3(0.45, 1.7, -0.6), 0.025, 0.025, 5),
        "#a9b6bd",
      );
      for (const h of [1.2, 1.7])
        clay.add(
          new TorusGeometry(0.55, 0.025, 4, 4),
          RED,
          at(0, h, -0.8, PI / 2, 0, PI / 4, 1.06, 0.9, 1),
        );
      // Baskets with hens
      for (const s of [-1, 1]) {
        clay.add(
          lathe(
            [
              [0.2, 0],
              [0.34, 0.3],
              [0.3, 0.34],
              [0, 0.2],
            ],
            12,
          ),
          { tint: "#c9a05a", gloss: 0.2 },
          at(0.62 * s, 0.6, -0.72),
        );
        clay.add(
          ball(0.18, 0.16, 0.22, 9, 7),
          { tint: "#fff6e6", gloss: 0.2 },
          at(0.62 * s, 0.94, -0.72),
        );
        clay.add(
          ball(0.1, 0.11, 0.1, 8, 6),
          { tint: "#fff6e6", gloss: 0.2 },
          at(0.64 * s, 1.14, -0.56),
        );
        clay.add(ball(0.03, 0.06, 0.06, 6, 5), RED, at(0.64 * s, 1.26, -0.56));
        clay.add(
          lathe(
            [
              [0.03, 0],
              [0, 0.09],
            ],
            6,
          ),
          GOLD,
          at(0.64 * s, 1.13, -0.47, PI / 2),
        );
      }
    });
    const balloons = thing(
      stage,
      (clay) => {
        for (let i = 0; i < 11; i++) {
          const a = i * 2.4;
          const r = Math.sqrt(i / 11) * 0.7;
          const [x, h, z] = [
            Math.cos(a) * r,
            1.9 + (i % 3) * 0.34 - r * 0.4,
            Math.sin(a) * r,
          ];
          clay.add(
            ball(0.27, 0.33, 0.27, 12, 9),
            { tint: SHADES[i % 7], gloss: 1 },
            at(x, h, z),
          );
          clay.add(
            limb(v3(0, 0, 0), v3(x, h - 0.32, z), 0.01, 0.01, 3),
            "#ffe9b0",
          );
        }
      },
      bike,
    );
    balloons.position.set(0, 2.2, -0.8);

    // A water puppet: it may only come up when somebody taps
    const pond = v3(-4.6, y + 0.05, 4.4);
    const puppet = thing(stage, (clay) => {
      cub(clay, at(0, 0, 0, 0, 0, 0, 1.3), {
        shirt: RED,
        phones: GOLD,
        legs: "#4a1812",
        arms: [
          [0.66, 0.98, 0.2],
          [-0.66, 0.98, 0.2],
        ],
      });
      clay.add(drum(0.5, 0.12, 20), { tint: GOLD, gloss: 0.9 }, at(0, 0.6, 0));
      clay.add(
        limb(v3(0.86, 1.28, 0.26), v3(0.86, 2.0, 0.26), 0.03, 0.03, 5),
        "#c9a05a",
      );
      clay.add(
        plate(
          polygon([
            [0, 0],
            [0.5, 0.16],
            [0, 0.36],
          ]),
          0.03,
          0.01,
        ),
        { tint: RED, gloss: 0.6 },
        at(0.88, 1.64, 0.26),
      );
    });
    const rings = [0, 1, 2].map(() => {
      const node = thing(stage, (clay) =>
        clay.add(
          new TorusGeometry(1, 0.035, 4, 40),
          { tint: "#ffd98a", glow: 0.5 },
          at(0, 0, 0, PI / 2),
        ),
      );
      node.position.copy(pond);
      return node;
    });

    // A junk with ribbed sails
    const junk = thing(stage, (clay) => {
      clay.add(
        ball(0.5, 0.42, 1.5, 14, 9),
        { tint: "#5a3020", gloss: 0.5 },
        at(0, 0.1, 0),
      );
      clay.add(
        box(0.7, 0.36, 1.1, 0.06),
        { tint: "#8a4a2a", gloss: 0.5 },
        at(0, 0.5, -0.3),
      );
      for (const [z, k] of [
        [0.6, 1],
        [-0.5, 0.8],
      ]) {
        clay.add(
          limb(v3(0, 0.3, z), v3(0, 0.3 + 2.7 * k, z), 0.05, 0.03, 6),
          "#5a3020",
        );
        for (let i = 0; i < 5; i++)
          clay.add(
            cord(
              [
                [0.03, 0.7 + i * 0.4 * k, z + 0.36 * k],
                [0.24, 0.72 + i * 0.41 * k, z - 0.2 * k],
                [0.06, 0.78 + i * 0.42 * k, z - (0.96 - i * 0.1) * k],
              ],
              0.2 * k,
              7,
              4,
            ),
            { tint: i % 2 ? "#d9762a" : "#e8903a", gloss: 0.3 },
          );
      }
    });
    junk.position.set(6.6, y + 0.1, -9.4);

    // The conical hat, tied under the chin with silk
    thing(
      stage,
      (clay) => {
        const on = at(0, 1.5, -0.06, 0.12, 0, 0.05);
        clay.add(
          lathe(
            [
              [2.42, -0.02],
              [2.46, 0.02],
              [1.7, 0.62],
              [0.86, 1.3],
              [0.05, 1.98],
              [0, 1.99],
            ],
            44,
          ),
          { tint: "#e0c07a", to: "#f7e4b4", gloss: 0.35 },
          on.clone(),
        );
        clay.add(
          lathe(
            [
              [0.02, 1.8],
              [1.6, 0.54],
              [2.38, -0.04],
            ],
            44,
          ),
          { tint: "#c9a05a", gloss: 0.1 },
          on.clone(),
        );
        for (let i = 0; i < 10; i++) {
          const t = i / 10;
          clay.add(
            new TorusGeometry(2.42 - t * 2.3, 0.026, 4, 44),
            { tint: "#b5863c", gloss: 0.2 },
            upon(on, 0, 0.03 + t * 1.86, 0, PI / 2),
          );
        }
        for (const s of [-1, 1]) {
          clay.add(
            cord(
              [
                [1.5 * s, 1.36, 0.36],
                [1.42 * s, 0.2, 0.78],
                [0.9 * s, -0.96, 1.06],
                [0.1 * s, -1.5, 1.2],
              ],
              0.075,
              18,
              6,
            ),
            { tint: PINK, gloss: 0.8 },
          );
          clay.add(
            ball(0.26, 0.15, 0.09, 10, 7),
            { tint: PINK, gloss: 0.8 },
            at(0.24 * s, -1.52, 1.28, 0, 0, 0.4 * s),
          );
          clay.add(
            limb(
              v3(0.06 * s, -1.54, 1.28),
              v3(0.26 * s, -2.1, 1.24),
              0.07,
              0.1,
              6,
            ),
            { tint: PINK, gloss: 0.8 },
          );
        }
      },
      head,
    );

    // A lotus, just opening
    const lotus = thing(
      stage,
      (clay) => {
        clay.add(
          cord(
            [
              [0, -0.9, 0],
              [0.06, 0.1, 0.04],
              [0, 0.9, 0],
            ],
            0.075,
            14,
            7,
          ),
          { tint: LEAF, gloss: 0.5 },
        );
      },
      arm,
    );
    lotus.position.copy(hand).add(v3(0, 0.12, 0.05));
    const petals = [0, 1, 2].flatMap((row) =>
      Array.from({ length: [9, 8, 6][row] }, (_, i) => {
        const count = [9, 8, 6][row];
        const node = thing(
          stage,
          (clay) =>
            clay.add(
              ball(0.33 - row * 0.05, 0.8 - row * 0.1, 0.075, 12, 9),
              { tint: "#ffe0e6", to: PINK, gloss: 0.4 },
              at(0, 0.66 - row * 0.06, 0),
            ),
          lotus,
        );
        node.position.set(0, 0.92, 0);
        node.rotation.order = "YXZ";
        node.rotation.y = ((i + row * 0.5) / count) * TAU;
        return { node, row };
      }),
    );
    thing(
      stage,
      (clay) => {
        clay.add(
          lathe(
            [
              [0, 0],
              [0.12, 0],
              [0.24, 0.3],
              [0, 0.32],
            ],
            14,
          ),
          { tint: "#d9c24a", gloss: 0.4 },
        );
        for (let i = 0; i < 18; i++)
          clay.add(
            limb(
              v3(Math.cos(i * 0.35) * 0.18, 0.06, Math.sin(i * 0.35) * 0.18),
              v3(Math.cos(i * 0.35) * 0.32, 0.36, Math.sin(i * 0.35) * 0.32),
              0.02,
              0.035,
              5,
            ),
            { tint: GOLD, glow: 0.4 },
          );
      },
      lotus,
    ).position.set(0, 0.94, 0);

    const splash = pulse(6);
    const honk = pulse(4);
    const bloom = pulse(5);
    let turn = 0.9;
    let wide = 0.4;
    return {
      taps: [
        {
          at: v3(0, y + 1.4, 8.3),
          r: 2.4,
          say: "Bíp bíp! Còn chở thêm được cái tủ lạnh nữa nè 🛵",
          go() {
            honk.kick();
            stage.tune([12, 12, null, 12], 0.1);
          },
        },
        {
          at: v3(-4.6, y + 1.0, 4.4),
          r: 1.5,
          say: "Múa rối nước: lặn sâu như lỗi lúc 3 giờ sáng 💦",
          go() {
            splash.kick();
            stage.drums(180, 0, 0.12);
            stage.drums(180, 0.2, 0.12);
            stage.drums(4200, 0.4, 0.5, true);
            stage.tune([7, 9, 12, 14, 12], 0.14);
          },
        },
        {
          at: v3(4.9, -2.3, 3.6),
          r: 1.6,
          say: "Cậu Nghê canh cổng làng, giờ canh luôn cổng mạng 🔒",
          go: () => stage.tune([0, 2, 4, 7], 0.16),
        },
        {
          at: v3(6.4, 0.2, -5.4),
          r: 2.6,
          say: "Đi qua Chùa Cầu nhớ lưu file trước nha",
          go: () => stage.tune([4, 7, 9, 12], 0.16),
        },
        {
          at: v3(-5.0, 1.4, -6.6),
          r: 3.2,
          say: "Rằm phố cổ tắt đèn điện, chỉ để đèn lồng với… màn hình của mình",
          go: () => stage.tune([12, 9, 7, 4, 2, 0], 0.13),
        },
        {
          at: v3(-6.1, 0.5, 0.85),
          r: 0.95,
          say: "Phở sáng, phở trưa, phở lúc deploy 🍜",
          go: () => stage.steam(v3(-6.1, 0.8, 0.85), 7),
        },
        {
          at: v3(-2.95, 0.8, 1.1),
          r: 0.65,
          say: "Cà phê phin nhỏ từng giọt. Load từ từ mà ngon ☕",
          go: () =>
            [0, 0.5, 1.0, 1.5].forEach((d) => stage.drums(900, d, 0.05)),
        },
        {
          at: v3(-4.45, 0.7, 1.0),
          r: 0.7,
          say: "Thanh long! Nghe tên ngầu vậy chứ hiền khô à 🐉",
          go: () => stage.tune([14, 16, 19], 0.1),
        },
        {
          at: v3(3.0, 4.6, -1.5),
          r: 1.0,
          say: "Trong đầm gì đẹp bằng sen… và bằng mình 🪷",
          go() {
            bloom.kick();
            stage.tune([7, 9, 12, 14, 16, 19], 0.12);
            stage.sparks(v3(3.0, 4.8, -1.2), 14);
          },
        },
      ],
      tick(time, dt) {
        highest();
        const fast = honk.tick(dt);
        turn -= dt * (0.24 + fast * 1.1);
        circle(
          bike,
          8.35,
          turn,
          y + 0.07 + Math.abs(Math.sin(time * 12)) * 0.025,
        );
        bike.rotation.y += PI;
        bike.rotation.z = Math.sin(time * 2.1) * 0.05;
        bike.scale.setScalar(1.06 * stage.arrive(1.1));
        balloons.rotation.set(
          -0.24 - fast * 0.4 + Math.sin(time * 1.7) * 0.05,
          0,
          Math.sin(time * 1.3) * 0.08,
        );
        drift(time);
        const left = splash.tick(dt);
        const dance = left
          ? Math.min(1, Math.sin(left * PI) * 3)
          : 0.34 + 0.08 * Math.sin(time * 1.1);
        puppet.position.set(
          pond.x + Math.sin(time * 1.6) * 0.3 * (left ? 1 : 0.2),
          y - 1.75 + dance * 1.8,
          pond.z,
        );
        puppet.rotation.set(
          0,
          0.4 + Math.sin(time * 2.2) * (left ? 1.2 : 0.2),
          Math.sin(time * 5) * 0.12 * (left ? 1 : 0.3),
        );
        puppet.scale.setScalar(stage.arrive(1.2));
        rings.forEach((node, i) => {
          const k = (time * 0.5 + i / 3) % 1;
          node.scale.set(0.5 + k * 1.3, 1, 0.5 + k * 1.3);
          node.position.y = y + 0.03 - k * 0.06;
        });
        junk.position.x = 6.6 + Math.sin(time * 0.12) * 1.6;
        junk.rotation.set(0, 1.2, Math.sin(time * 0.8) * 0.04);
        junk.scale.setScalar(stage.arrive(1.0));
        wide +=
          ((bloom.tick(dt) ? 1 : 0.42 + 0.06 * Math.sin(time)) - wide) *
          Math.min(1, dt * 2.2);
        for (const { node, row } of petals)
          node.rotation.x = (1.12 - row * 0.36) * (0.3 + wide * 0.8);
      },
    };
  },
};
export default vietnam;
