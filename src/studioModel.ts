import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  QuadraticBezierCurve3,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  Vector4,
} from "three";
import type { Object3D, Ray } from "three";
import {
  at,
  ball,
  beam,
  box,
  clamp,
  Clay,
  dice,
  drum,
  ease,
  eighthNotes,
  flock,
  lathe,
  limb,
  mix,
  paint,
  plate,
  polygon,
  starShape,
  sweep,
  TAU,
  toy,
  v3,
} from "./worldKit";
import type { Coat, Frame, Hit, Model, Shop } from "./worldKit";
import type { Country, Spare } from "./worlds/stage";
import { PAINT } from "./paints";
import { createSynth } from "./synth";
import type { LionMind } from "./lionMind";

// Leonard's studio, the hero illustration (public/images/leonard-lion-studio.png)
// built again as a real object: one unit is a hundred of its pixels, the desk
// top is y = 0 and `pitch` looks down on it as the drawing does, so from the
// front it lines up with the picture it takes over from. Everything on the
// desk answers to a tap; see `tap()`.

type StudioPart =
  | `local-${number}`
  | "lion"
  | "bulb"
  | "lamp"
  | "monitor"
  | "laptop"
  | "keys"
  | "vinyl"
  | "mic"
  | "mug"
  | "plant"
  | "album"
  | "book";

const GOLD = "#ffb01f";
const BLUE = "#0a47d8";
const BLUE_SOFT = "#5b8efd";
const YELLOW = "#ffc21a";
const ORANGE = "#fa7a12";
const GREEN = "#4fa745";
const INK = "#12182c";
const STEEL = "#25345c";

// White keys C to E an octave up, and the black ones between them
const WHITE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const BLACK: [number, number][] = [
  [0, 1],
  [1, 3],
  [3, 6],
  [4, 8],
  [5, 10],
  [7, 13],
  [8, 15],
];
const KEY = 0.27; // pitch of the white keys
const keyNotes = [...WHITE, ...BLACK.map(([, note]) => note)];

// A heart-shaped leaf hanging from the origin towards -y, one unit long
function heartLeaf() {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const rows = 6;
  const wide = [0.16, 0.42, 0.46, 0.38, 0.25, 0.11, 0];
  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    for (let j = -2; j <= 2; j++) {
      const u = j / 2;
      const w = wide[i];
      position.push(
        u * w,
        0.16 * Math.abs(u) * (1 - v) ** 3 - v,
        Math.abs(u) * w * 0.5 - v * v * 0.3,
      );
      uv.push(u, Math.abs(u) * 0.85);
    }
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < 4; j++) {
      const a = i * 5 + j;
      index.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// One lock of hair: broadest a third of the way out, drawn to a point, bent once
function lock(
  root: Vector3,
  out: Vector3,
  length: number,
  width: number,
  droop: Vector3,
  up: Vector3,
  steps = 6,
) {
  const middle = root.clone().addScaledVector(out, length * 0.6);
  const tip = root
    .clone()
    .addScaledVector(out, length * 0.92)
    .addScaledVector(droop, length);
  return sweep(
    new QuadraticBezierCurve3(root, middle, tip),
    (t) =>
      width *
      (t < 0.32
        ? 0.62 + 0.38 * Math.sin((t / 0.32) * (Math.PI / 2))
        : ((1 - t) / 0.68) ** 0.92),
    steps,
    6,
    0.5,
    up,
  );
}

function buildHead(coarse: boolean) {
  const head = new Clay();
  const fur: Coat = { tint: GOLD, gloss: 0.26 };
  head.add(ball(1.24, 1.2, 1.06, 26, 18), fur);
  for (const s of [-1, 1]) {
    head.add(ball(0.5, 0.45, 0.42), fur, at(0.62 * s, -0.38, 0.72));
    // Ears, in front of the mane
    head.add(
      ball(0.47, 0.48, 0.2),
      fur,
      at(1.04 * s, 1.26, 0.42, -0.1, 0.32 * s, -0.25 * s),
    );
    head.add(
      ball(0.28, 0.3, 0.1),
      { tint: "#a6451f", gloss: 0.12 },
      at(1.08 * s, 1.26, 0.58, -0.1, 0.32 * s, -0.25 * s),
    );
    // Whisker pads
    head.add(
      ball(0.42, 0.33, 0.36),
      { tint: "#ffe9c4", gloss: 0.3 },
      at(0.28 * s, -0.45, 1.2),
    );
    // Brows
    head.add(
      sweep(
        new QuadraticBezierCurve3(
          v3(0.2 * s, 0.76, 1.06),
          v3(0.46 * s, 0.95, 1.04),
          v3(0.76 * s, 0.76, 0.86),
        ),
        (t) => 0.085 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 4)) + 0.004,
        8,
        6,
      ),
      { tint: "#7a3608", gloss: 0.2 },
    );
    // Whiskers
    for (const [y, dy] of [
      [-0.36, 0.1],
      [-0.46, -0.02],
      [-0.56, -0.14],
    ])
      head.add(
        limb(v3(0.5 * s, y, 1.38), v3(1.2 * s, y + dy, 1.14), 0.018, 0.006, 5),
        { tint: "#4a230a", gloss: 0 },
      );
    // Glasses
    head.add(
      new TorusGeometry(0.42, 0.045, 8, coarse ? 26 : 36),
      { tint: "#10131f", gloss: 1 },
      at(0.5 * s, 0.24, 1.23, 0, 0.2 * s, 0),
    );
    head.add(
      limb(v3(0.9 * s, 0.3, 1.13), v3(1.3 * s, 0.4, 0.1), 0.04, 0.035, 6),
      { tint: "#10131f", gloss: 1 },
    );
  }
  head.add(
    sweep(
      new QuadraticBezierCurve3(
        v3(-0.13, 0.34, 1.32),
        v3(0, 0.44, 1.35),
        v3(0.13, 0.34, 1.32),
      ),
      () => 0.04,
      5,
      6,
    ),
    { tint: "#10131f", gloss: 1 },
  );
  head.add(ball(0.46, 0.44, 0.5), fur, at(0, -0.12, 0.96));
  head.add(
    ball(0.31, 0.2, 0.2),
    { tint: "#3a1a0c", gloss: 1 },
    at(0, -0.15, 1.52),
  );
  head.add(
    ball(0.13, 0.13, 0.1),
    { tint: "#3a1a0c", gloss: 0.8 },
    at(0, -0.3, 1.52),
  );
  head.add(
    ball(0.46, 0.38, 0.38),
    { tint: "#5a120c", gloss: 0.1 },
    at(0, -0.8, 0.98),
  );

  // The mane, from the face backwards: every ring darker and longer than the
  // one before, all of it falling, the lowest locks joining into a beard
  const roll = dice(7);
  head.add(
    ball(1.72, 1.66, 1.05, 20, 14),
    { tint: "#5a2a08", gloss: 0 },
    at(0, -0.12, -0.42),
  );
  const rings: [number, number, number, number, number, string, string][] = [
    // locks, angle from the nose, length, width, sweep back, root, tip
    [24, 1.12, 0.8, 0.24, 0.02, "#a24d0d", "#df8420"],
    [26, 1.34, 1.12, 0.3, 0.2, "#8a4009", "#c96c14"],
    [26, 1.6, 1.3, 0.35, 0.46, "#6f3207", "#ad560e"],
    [22, 1.95, 1.36, 0.4, 0.8, "#5a2806", "#8d450b"],
    [14, 2.4, 1.2, 0.46, 1.2, "#4c2205", "#74380a"],
  ];
  rings.forEach(([count, polar, length, width, back, root, tip], ring) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + (ring % 2) * 0.5 + (roll() - 0.5) * 0.5) / count) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const beard = clamp(-s * 1.7 - 0.62);
      const crown = clamp(s * 1.4 - 0.3);
      // Leave the ears free
      if (ring < 2 && s > 0.45 && s < 0.93) continue;
      const out = v3(
        c * Math.cos(back),
        s * Math.cos(back) + 0.1,
        -Math.sin(back) + beard * 0.42,
      ).normalize();
      const from = v3(
        Math.sin(polar) * c * 1.26,
        Math.sin(polar) * s * 1.24 - 0.03,
        Math.cos(polar) * 1.1 - 0.12,
      );
      const swirl = (roll() - 0.5) * 0.5;
      head.add(
        lock(
          from,
          out,
          length * (0.85 + roll() * 0.4) * (1 + beard * 0.42 - crown * 0.12),
          width * (0.85 + roll() * 0.35),
          v3(-s * swirl + c * crown * 0.35, c * swirl - 0.34 + beard * 0.14, 0),
          v3(c * 0.4, s * 0.4, 1).normalize(),
        ),
        { tint: root, to: roll() > 0.78 ? "#e39a33" : tip, gloss: 0.14 },
      );
    }
  });
  // The forelock: parted in the middle, falling to both sides
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 8; i++) {
      const t = ((i + (row ? 0.5 : 0)) / 7.5) * 2 - 1;
      head.add(
        lock(
          v3(t * 0.56, 1.0 - t * t * 0.1 + row * 0.12, 0.66 - row * 0.3),
          v3(t * 0.62, 1, 0.16 - row * 0.12).normalize(),
          1.2 - Math.abs(t) * 0.22 + row * 0.12,
          0.24,
          v3(t * 0.55 + 0.05, -0.26 - Math.abs(t) * 0.2, -0.34),
          v3(t * 0.2, 0.25, 1).normalize(),
        ),
        {
          tint: row ? "#7d3a08" : "#94470b",
          to: i % 3 === 1 ? "#e39a33" : "#c96c14",
          gloss: 0.16,
        },
      );
    }

  // Headphones: the band rides over the mane, lit rings on the cups
  head.add(
    new TorusGeometry(2.02, 0.14, 8, coarse ? 30 : 46, Math.PI * 0.94),
    { tint: PAINT.band, gloss: 0.8 },
    at(0, 0.04, 0.16, 0, 0, Math.PI * 0.03, 1, 1, 1.5),
  );
  head.add(
    new TorusGeometry(1.88, 0.12, 8, coarse ? 30 : 46, Math.PI * 0.96),
    { tint: PAINT.cups, gloss: 0.8 },
    at(0, 0.04, 0.16, 0, 0, Math.PI * 0.02, 1, 1, 1.9),
  );
  for (const s of [-1, 1]) {
    const cup = (r: number, h: number, x: number, coat: Coat) =>
      head.add(
        drum(r, h, coarse ? 20 : 28, 0.08),
        coat,
        at((1.56 + x) * s, -0.16, 0.34, 0, -0.32 * s, (-Math.PI / 2) * s),
      );
    cup(0.64, 0.24, 0, { tint: "#0b1a4a", gloss: 0.2 });
    cup(0.7, 0.24, 0.2, { tint: PAINT.cups, gloss: 0.9 });
    cup(0.56, 0.08, 0.42, { tint: PAINT.band, gloss: 0.9 });
    cup(0.44, 0.08, 0.46, { tint: "#2e8bff", gloss: 0.6, glow: 0.55 });
    head.add(
      limb(v3(1.96 * s, 0.44, 0.18), v3(1.94 * s, 0.02, 0.3), 0.1, 0.1, 8),
      { tint: STEEL, gloss: 0.9 },
    );
  }
  return head.build();
}

function monitorPages() {
  // Three pages side by side: his code, the AI pipeline, the song
  const w = 512;
  const h = 344;
  return paint(w * 3, h, (c) => {
    const bar = (x: number, y: number, len: number, color: string, t = 13) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, len, t, t / 2);
      c.fill();
    };
    const page = (n: number, a: string, b: string) => {
      const g = c.createLinearGradient(n * w, 0, n * w + w, h);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      c.fillStyle = g;
      c.fillRect(n * w, 0, w, h);
      c.fillStyle = "rgb(255 255 255 / 0.07)";
      for (let x = 12; x < w; x += 24)
        for (let y = 12; y < h; y += 24) c.fillRect(n * w + x, y, 2, 2);
    };
    const nodes = (
      points: [number, number, string, number][],
      links: [number, number][],
    ) => {
      c.lineWidth = 4;
      c.strokeStyle = "rgb(255 236 200 / 0.75)";
      for (const [a, b] of links) {
        c.beginPath();
        c.moveTo(points[a][0], points[a][1]);
        c.lineTo(points[b][0], points[b][1]);
        c.stroke();
      }
      for (const [x, y, color, r] of points) {
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
        c.stroke();
      }
    };
    page(0, "#0a3fd0", "#0530a8");
    const lines: [number, number, string][] = [
      [28, 96, "#ffb52a"],
      [46, 70, "#ffb52a"],
      [46, 130, "#ffe9c9"],
      [28, 82, "#ffe9c9"],
      [28, 100, "#ffb52a"],
      [46, 150, "#ffe9c9"],
      [28, 74, "#ffb52a"],
      [46, 116, "#ffe9c9"],
      [28, 58, "#7db8ff"],
    ];
    lines.forEach(([x, len, color], i) => {
      bar(20, 34 + i * 31, 16, "#7db8ff");
      bar(x + 18, 34 + i * 31, len, color);
    });
    c.fillStyle = "rgb(125 184 255 / 0.5)";
    c.fillRect(252, 26, 3, h - 52);
    nodes(
      [
        [318, 62, "#ffb52a", 15],
        [412, 74, "#ff7a2a", 19],
        [336, 124, "#6cbb55", 14],
        [450, 136, "#7db8ff", 16],
        [382, 168, "#7db8ff", 15],
        [288, 152, "#ffb52a", 15],
      ],
      [
        [0, 1],
        [0, 2],
        [1, 2],
        [1, 3],
        [2, 4],
        [3, 4],
        [2, 5],
        [0, 5],
        [5, 4],
      ],
    );
    c.strokeStyle = "#7db8ff";
    c.lineWidth = 4;
    c.strokeRect(286, 214, 190, 92);
    c.beginPath();
    for (let x = 0; x <= 160; x += 4)
      c.lineTo(300 + x, 262 - Math.sin(x / 13) * (8 + x / 9));
    c.stroke();

    page(1, "#101b57", "#0a3fd0");
    c.font = "700 30px sans-serif";
    c.fillStyle = "#ffffff";
    c.fillText("AI PIPELINE", w + 28, 56);
    nodes(
      [
        [w + 66, 180, "#7db8ff", 26],
        [w + 180, 116, "#ffb52a", 22],
        [w + 180, 244, "#ff7a2a", 22],
        [w + 296, 116, "#6cbb55", 22],
        [w + 296, 244, "#7db8ff", 22],
        [w + 420, 180, "#ffffff", 34],
      ],
      [
        [0, 1],
        [0, 2],
        [1, 3],
        [1, 4],
        [2, 3],
        [2, 4],
        [3, 5],
        [4, 5],
      ],
    );
    c.fillStyle = "#ffb020";
    c.beginPath();
    c.moveTo(w + 420, 156);
    c.quadraticCurveTo(w + 420, 180, w + 444, 180);
    c.quadraticCurveTo(w + 420, 180, w + 420, 204);
    c.quadraticCurveTo(w + 420, 180, w + 396, 180);
    c.quadraticCurveTo(w + 420, 180, w + 420, 156);
    c.fill();

    page(2, "#3a1254", "#0a2a9e");
    c.font = "700 30px sans-serif";
    c.fillStyle = "#ffffff";
    c.fillText("♪ LeonardLai", w * 2 + 28, 56);
  });
}

const SCREEN_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform float uTime, uPage, uFrom, uSwap, uOn;
varying vec2 vUv;
vec3 page(float n, vec2 uv) {
  vec3 c = texture2D(map, vec2((n + uv.x) / 3.0, uv.y)).rgb;
  if (n < 0.5) {
    // Code types itself, line after line
    if (uv.x < 0.48) {
      float row = floor((1.0 - uv.y) * 11.1 - 0.75);
      float typed = clamp(mod(uTime * 0.75, 14.0) * 1.0 - row, 0.0, 1.0);
      vec3 blank = mix(vec3(0.04, 0.24, 0.8), vec3(0.02, 0.19, 0.67), uv.x);
      c = mix(blank, c, step(uv.x, typed * 0.5));
    }
  } else if (n < 1.5) {
    float pulse = fract(uTime * 0.45) * 1.3 - 0.15;
    c += vec3(0.5, 0.7, 1.0) * smoothstep(0.09, 0.0, abs(uv.x - pulse)) * 0.55;
  } else {
    float k = floor(uv.x * 22.0);
    float tall = 0.12 + 0.56 * abs(sin(uTime * (1.7 + mod(k * 7.0, 5.0) * 0.4) + k * 1.3)) * (0.55 + 0.45 * sin(k * 0.45));
    float bar = step(uv.y, tall) * step(0.18, fract(uv.x * 22.0)) * step(0.04, uv.x) * step(uv.x, 0.96) * step(0.06, uv.y);
    c = mix(c, mix(vec3(0.18, 0.55, 1.0), vec3(1.0, 0.69, 0.13), uv.y * 1.6), bar);
  }
  return c;
}
void main() {
  vec2 uv = vUv;
  float slide = smoothstep(0.0, 1.0, uSwap);
  vec3 c = uv.x < 1.0 - slide ? page(uFrom, vec2(uv.x + slide, uv.y)) : page(uPage, vec2(uv.x - 1.0 + slide, uv.y));
  float scan = fract(uTime * 0.16) * 1.4 - 0.2;
  c += vec3(0.3, 0.6, 1.0) * smoothstep(0.12, 0.0, abs(uv.y - scan)) * 0.12;
  c *= 0.96 + 0.04 * sin(uv.y * 420.0);
  gl_FragColor = vec4(mix(vec3(0.02, 0.04, 0.12), c, uOn), 1.0);
}`;

export async function createStudio(
  { coarse, keep, breathe }: Shop,
  mind: LionMind,
  country: Country,
): Promise<Model> {
  const group = new Group();
  // What the country leaves out, to put its own there
  const has = (spare: Spare) => !country.without?.includes(spare);
  const synth = createSynth(0.12);
  keep({ dispose: synth.close });
  const body = keep(toy({ pops: true, lamps: 2 }));
  const skin = keep(toy({ lamps: 2 }));
  const face = keep(toy({ lamps: 2, face: true }));
  const leafy = keep(toy({ pops: true, lamps: 2, twoSided: true }));
  const lampPlaces = skin.uniforms.uLamps.value as Vector4[];
  const lampTints = skin.uniforms.uLampTint.value as Vector3[];
  for (const material of [body, leafy, face]) {
    material.uniforms.uLamps = skin.uniforms.uLamps;
    material.uniforms.uLampTint = skin.uniforms.uLampTint;
  }
  const popping = (leafy.uniforms.uPop = body.uniforms.uPop);
  const { uHit, uHitAge } = body.uniforms;
  leafy.uniforms.uHit = uHit;
  leafy.uniforms.uHitAge = uHitAge;
  const mesh = (
    geometry: BufferGeometry,
    material = skin,
    parent: Object3D = group,
  ) => {
    const made = new Mesh(keep(geometry), material);
    parent.add(made);
    return made;
  };
  const roll = dice(23);

  // --- What stands still -----------------------------------------------------
  const set = new Clay();
  const leaves = new Clay();
  const shadows: [number, number, number, number][] = []; // x, z, half sizes

  set.from(0, -0.4, 0, 0);
  set.add(
    box(14.7, 0.24, 3.8, 0.1, 2),
    { tint: PAINT.desk, gloss: 0.35 },
    at(0, -0.12, 0),
  );
  set.add(
    box(14.5, 0.3, 3.62, 0.08, 2),
    { tint: PAINT.deskSide, gloss: 0.25 },
    at(0, -0.36, 0),
  );
  for (const [x, z] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ])
    set.add(
      limb(
        v3(6.1 * x, -0.45, 1.25 * z),
        v3(6.95 * x, -4.0, 1.75 * z),
        0.27,
        0.15,
        10,
      ),
      { tint: PAINT.deskLeg, to: PAINT.deskFoot, gloss: 0.3 },
    );

  // Chair and lion's body
  set.from(0, -3.4, -2.6, 0.18);
  set.add(
    drum(1.35, 0.36, 28, 0.14),
    { tint: PAINT.chair, gloss: 0.4 },
    at(0, -2.2, -2.6),
  );
  set.add(
    box(2.9, 2.3, 0.34, 0.16, 2),
    { tint: PAINT.chair, gloss: 0.4 },
    at(0, 0.05, -3.95, -0.08),
  );
  set.add(limb(v3(0, -1.9, -3.6), v3(0, -0.8, -4.0), 0.12, 0.12, 8), {
    tint: STEEL,
    gloss: 0.8,
  });
  set.add(limb(v3(0, -3.35, -2.6), v3(0, -2.2, -2.6), 0.15, 0.15, 10), {
    tint: STEEL,
    gloss: 0.9,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    const x = Math.cos(a) * 1.35;
    const z = Math.sin(a) * 1.35 - 2.6;
    set.add(limb(v3(0, -3.4, -2.6), v3(x, -3.62, z), 0.12, 0.09, 8), {
      tint: STEEL,
      gloss: 0.8,
    });
    set.add(
      ball(0.2, 0.2, 0.16, 12, 8),
      { tint: BLUE, gloss: 0.8 },
      at(x, -3.88, z),
    );
  }
  set.from(0, -1.6, -2.6, 0.3);
  const shirt: Coat = { tint: PAINT.shirt, gloss: 0.15 };
  const denim: Coat = { tint: PAINT.denim, gloss: 0.3 };
  set.add(ball(1.46, 1.7, 1.0, 24, 16), denim, at(0, -0.4, -2.82));
  set.add(ball(1.56, 1.08, 1.0, 24, 16), shirt, at(0, 0.72, -2.86));
  set.add(ball(1.12, 1.16, 1.02, 20, 14), denim, at(0, 0.18, -2.72));
  set.add(
    box(0.95, 0.62, 0.16, 0.08),
    { tint: PAINT.denimDeep, gloss: 0.3 },
    at(0.42, 0.34, -1.74, -0.1, 0.2),
  );
  for (const s of [-1, 1]) {
    set.add(
      sweep(
        new CatmullRomCurve3([
          v3(0.74 * s, 0.72, -1.86),
          v3(0.98 * s, 1.4, -2.2),
          v3(0.88 * s, 1.68, -2.9),
          v3(0.6 * s, 0.8, -3.78),
        ]),
        () => 0.17,
        12,
        8,
        0.5,
        v3(0, 0.4, 1),
      ),
      denim,
    );
    set.add(
      ball(0.17, 0.17, 0.09, 14, 8),
      { tint: PAINT.button, gloss: 1 },
      at(0.78 * s, 0.8, -1.76),
    );
    // Jeans, rolled cuffs, paws
    set.add(
      limb(v3(0.65 * s, -1.4, -2.5), v3(1.32 * s, -1.2, -0.85), 0.68, 0.58, 16),
      denim,
    );
    set.add(
      limb(v3(1.32 * s, -1.2, -0.85), v3(1.42 * s, -2.7, -0.6), 0.58, 0.52, 16),
      denim,
    );
    set.add(
      drum(0.6, 0.34, 20, 0.12),
      { tint: PAINT.cuff, gloss: 0.3 },
      at(1.42 * s, -3.02, -0.58),
    );
    set.add(
      limb(
        v3(1.43 * s, -3.0, -0.58),
        v3(1.45 * s, -3.6, -0.45),
        0.38,
        0.42,
        14,
      ),
      { tint: GOLD, gloss: 0.3 },
    );
    set.add(
      ball(0.62, 0.4, 0.86, 18, 12),
      { tint: GOLD, gloss: 0.3 },
      at(1.48 * s, -3.72, -0.02),
    );
    for (const t of [-1, 0, 1])
      set.add(
        ball(0.22, 0.24, 0.26, 12, 8),
        { tint: "#ffc65a", gloss: 0.35 },
        at(1.48 * s + t * 0.34, -3.76, 0.66 - Math.abs(t) * 0.1),
      );
  }
  // Pencils in the bib pocket
  (
    [
      [0.22, "#ff7a1a"],
      [0.42, BLUE_SOFT],
      [0.62, "#ffc21a"],
    ] as const
  ).forEach(([x, tint], i) => {
    set.add(
      limb(
        v3(x, 0.32, -1.74),
        v3(x + 0.03 * (i - 1), 0.86, -1.68),
        0.055,
        0.055,
        6,
      ),
      { tint, gloss: 0.5 },
    );
    set.add(
      limb(
        v3(x + 0.03 * (i - 1), 0.88, -1.68),
        v3(x + 0.04 * (i - 1), 1.0, -1.67),
        0.045,
        0.008,
        6,
      ),
      { tint: "#ffe7bd" },
    );
  });
  // The arm that types: sleeve and forearm
  set.add(
    limb(v3(-1.28, 0.98, -2.7), v3(-1.98, 0.62, -2.15), 0.58, 0.5, 14),
    shirt,
  );
  set.add(limb(v3(-1.98, 0.56, -2.15), v3(-0.75, 0.42, -0.5), 0.38, 0.32, 14), {
    tint: GOLD,
    gloss: 0.3,
  });

  await breathe();

  // Lamp: base, two arms
  set.from(-6.3, 0, -1.2, 0.46);
  const joint = v3(-5.35, 3.95, -1.0);
  const elbow = v3(-6.75, 2.45, -1.15);
  set.add(
    drum(0.62, 0.16, 26, 0.06),
    { tint: PAINT.lampBase, gloss: 0.7 },
    at(-6.2, 0, -1.2),
  );
  for (const z of [-0.09, 0.09]) {
    set.add(
      limb(
        v3(-6.2, 0.1, -1.2 + z),
        elbow.clone().add(v3(0, 0, z)),
        0.06,
        0.06,
        7,
      ),
      { tint: PAINT.lamp, gloss: 0.8 },
    );
    set.add(
      limb(
        elbow.clone().add(v3(0, 0, z)),
        joint.clone().add(v3(0, 0, z)),
        0.06,
        0.06,
        7,
      ),
      { tint: PAINT.lamp, gloss: 0.8 },
    );
  }
  set.add(
    ball(0.2, 0.2, 0.2, 14, 10),
    { tint: "#7cc46a", gloss: 0.9 },
    at(elbow.x, elbow.y, elbow.z),
  );
  shadows.push([-6.2, -1.2, 0.95, 0.75]);

  // Monitor
  const monitorAt = at(-3.65, 0, -0.95, 0, 0.17, 0);
  const onMonitor = (m: Matrix4) => m.premultiply(monitorAt);
  set.from(-3.65, 0, -0.95, 0.54);
  set.add(
    box(3.62, 2.66, 0.3, 0.14, 2),
    { tint: PAINT.machine, gloss: 0.45 },
    onMonitor(at(0, 2.06, 0, -0.05)),
  );
  set.add(
    box(3.2, 2.2, 0.06, 0.05),
    { tint: INK, gloss: 0.6 },
    onMonitor(at(0, 2.08, 0.14, -0.05)),
  );
  set.add(
    box(0.7, 0.9, 0.16, 0.06),
    { tint: "#f3d49c", gloss: 0.4 },
    onMonitor(at(0, 0.55, -0.12, 0.12)),
  );
  set.add(
    box(1.7, 0.12, 0.95, 0.05),
    { tint: PAINT.machine, gloss: 0.45 },
    onMonitor(at(0, 0.06, 0)),
  );
  shadows.push([-3.65, -0.9, 1.7, 0.85]);

  // Books, mug
  const book = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw: number,
    cover: string,
  ) => {
    const place = at(x, y, z, 0, yaw, 0);
    set.add(box(w, h, d, 0.03), { tint: cover, gloss: 0.4 }, place.clone());
    set.add(
      box(w - 0.02, h - 0.1, d - 0.02, 0.02),
      { tint: "#fff0d2", gloss: 0.05 },
      at(0.05, 0, 0.05).premultiply(place),
    );
  };
  if (has("books")) {
    set.from(-4.5, 0, 1.05, 0.62);
    book(-4.5, 0.15, 1.05, 1.75, 0.3, 1.2, 0.16, BLUE);
    set.from(-4.5, 0.2, 1.05, 0.7);
    book(-4.52, 0.44, 1.02, 1.6, 0.27, 1.1, -0.08, "#ff8a1f");
  }
  shadows.push([-4.45, 1.1, 1.15, 0.85]);
  if (has("mug")) {
    set.from(-2.95, 0, 1.1, 0.74);
    set.add(
      lathe(
        [
          [0, 0],
          [0.32, 0],
          [0.4, 0.08],
          [0.41, 0.84],
          [0.38, 0.9],
          [0.34, 0.84],
          [0.33, 0.7],
          [0, 0.7],
        ],
        24,
      ),
      { tint: PAINT.mug, gloss: 0.9 },
      at(-2.95, 0, 1.1),
    );
    set.add(
      drum(0.325, 0.03, 20, 0.01),
      { tint: "#5a2f12", gloss: 0.9 },
      at(-2.95, 0.69, 1.1),
    );
    set.add(
      new TorusGeometry(0.24, 0.07, 8, 18, Math.PI * 1.1),
      { tint: PAINT.mug, gloss: 0.9 },
      at(-2.57, 0.45, 1.1, 0, 0, -Math.PI * 0.55),
    );
  }
  shadows.push([-2.9, 1.15, 0.6, 0.5]);

  // Laptop, seen from behind its lid
  const laptopAt = at(-1.2, 0, 0.35, 0, -0.42, 0);
  const onLaptop = (m: Matrix4) => m.premultiply(laptopAt);
  set.from(-1.2, 0, 0.35, 0.66);
  set.add(
    box(2.4, 0.1, 1.6, 0.045),
    { tint: "#f6dcb0", gloss: 0.5 },
    onLaptop(at(0, 0.07, 0)),
  );
  set.add(
    box(2.05, 0.03, 0.78, 0.01),
    { tint: STEEL, gloss: 0.3 },
    onLaptop(at(0, 0.12, 0.22)),
  );
  set.add(
    box(2.4, 1.62, 0.08, 0.04),
    { tint: PAINT.machine, gloss: 0.5, glow: 0.12 },
    onLaptop(at(0, 0.9, 0.86, 0.1)),
  );
  set.add(
    box(2.2, 1.42, 0.02, 0.01),
    { tint: "#2e8bff", gloss: 0, glow: 0.9 },
    onLaptop(at(0, 0.9, 0.812, 0.1)),
  );
  set.add(
    drum(0.18, 0.03, 20, 0.01),
    { tint: YELLOW, gloss: 0.8, glow: 0.35 },
    onLaptop(at(0, 0.9, 0.9, Math.PI / 2 + 0.1)),
  );
  shadows.push([-1.15, 0.45, 1.6, 1.15]);

  // Notebook and pencil cup
  set.from(-0.35, 0, 1.35, 0.8);
  const noteAt = at(-0.4, 0.02, 1.32, 0, 0.1, 0);
  set.add(
    box(2.1, 0.04, 1.05, 0.015),
    { tint: BLUE, gloss: 0.4 },
    noteAt.clone(),
  );
  for (const s of [-1, 1])
    set.add(
      box(1.0, 0.07, 0.98, 0.02),
      { tint: "#fff1d6", gloss: 0.05 },
      at(0.505 * s, 0.05, 0, 0, 0, 0.05 * s).premultiply(noteAt),
    );
  shadows.push([-0.4, 1.35, 1.35, 0.72]);
  set.from(1.4, 0, 1.25, 0.86);
  set.add(
    lathe(
      [
        [0, 0],
        [0.32, 0],
        [0.35, 0.04],
        [0.36, 0.82],
        [0.3, 0.82],
        [0.29, 0.3],
        [0, 0.3],
      ],
      22,
    ),
    { tint: YELLOW, gloss: 0.6 },
    at(1.4, 0, 1.25),
  );
  (
    [
      [-0.14, 0.04, -0.12, BLUE_SOFT],
      [0.1, 0.1, 0.12, ORANGE],
      [0.05, -0.12, 0.04, GREEN],
      [-0.03, 0.0, -0.02, "#ffffff"],
    ] as const
  ).forEach(([x, z, lean, tint], i) => {
    const foot = v3(1.4 + x * 0.6, 0.3, 1.25 + z);
    const top = v3(1.4 + x + lean, 1.22 + (i % 2) * 0.12, 1.25 + z * 1.6);
    const tip = top
      .clone()
      .add(top.clone().sub(foot).normalize().multiplyScalar(0.16));
    set.add(limb(foot, top, 0.06, 0.06, 6), { tint, gloss: 0.5 });
    set.add(limb(top, tip, 0.052, 0.008, 6), { tint: "#ffe7bd" });
  });
  shadows.push([1.45, 1.3, 0.55, 0.45]);

  await breathe();

  // The MIDI keyboard faces the visitor, so it can be played
  const keysAt = at(3.45, 0, 0.92, 0.1, -0.06, 0);
  const onKeys = (m: Matrix4) => m.premultiply(keysAt);
  set.from(3.45, 0, 0.92, 0.9);
  set.add(
    box(3.05, 0.3, 1.5, 0.09, 2),
    { tint: PAINT.keyboard, gloss: 0.7 },
    onKeys(at(0, 0.17, 0)),
  );
  set.add(
    box(KEY * 10 + 0.08, 0.06, 0.72, 0.02),
    { tint: INK, gloss: 0.2 },
    onKeys(at(0, 0.32, 0.31)),
  );
  for (let i = 0; i < 4; i++)
    set.add(
      drum(0.095, 0.13, 14, 0.03),
      { tint: ORANGE, gloss: 0.8 },
      onKeys(at(-1.2 + i * 0.3, 0.3, -0.42)),
    );
  ["#ff5a6e", "#ffb020", "#5fd06a", "#2ee0ff", "#7a7bff", "#ff7ad9"].forEach(
    (tint, i) =>
      set.add(
        box(0.17, 0.05, 0.17, 0.02),
        { tint, gloss: 0.3, glow: 0.85 },
        onKeys(at(0.12 + i * 0.235, 0.34, -0.42)),
      ),
  );
  shadows.push([3.5, 1.0, 1.85, 1.0]);

  // Microphone
  set.from(4.3, 0, -0.95, 0.96);
  set.add(
    drum(0.48, 0.12, 24, 0.05),
    { tint: STEEL, gloss: 0.7 },
    at(4.35, 0, -0.95),
  );
  set.add(limb(v3(4.35, 0.1, -0.95), v3(4.35, 0.78, -0.95), 0.07, 0.07, 8), {
    tint: STEEL,
    gloss: 0.9,
  });
  set.add(
    new TorusGeometry(0.46, 0.06, 8, 22, Math.PI),
    { tint: STEEL, gloss: 0.9 },
    at(4.35, 1.26, -0.95, 0, 0, Math.PI + 0.16),
  );
  const micAt = at(4.32, 1.4, -0.95, 0, 0, 0.16);
  const micBody: [number, number, string][] = [
    [-0.42, 0.3, "#ff8a2a"],
    [-0.12, 0.33, "#e2560a"],
  ];
  for (const [y, r, tint] of micBody)
    set.add(
      drum(r, 0.32, 24, 0.09),
      { tint, gloss: 0.8 },
      at(0, y, 0).premultiply(micAt),
    );
  set.add(
    ball(0.35, 0.42, 0.35, 20, 14),
    { tint: "#c9480a", gloss: 0.35 },
    at(0, 0.42, 0).premultiply(micAt),
  );
  for (let i = 0; i < 5; i++)
    set.add(
      new TorusGeometry(
        Math.sqrt(1 - ((i - 1.2) / 4.2) ** 2) * 0.352,
        0.013,
        4,
        24,
      ),
      { tint: "#ff9a4a", gloss: 0.4 },
      at(0, 0.3 + i * 0.1, 0, Math.PI / 2).premultiply(micAt),
    );
  for (const s of [-1, 1])
    set.add(
      ball(0.12, 0.12, 0.12, 12, 8),
      { tint: BLUE, gloss: 0.9 },
      at(4.35 + 0.46 * s, 1.26 + 0.07 * s, -0.95),
    );
  shadows.push([4.4, -0.9, 0.7, 0.55]);

  // Album cover, records on books, succulent
  set.from(5.75, 0, -1.2, 1.02);
  const albumAt = at(5.75, 0.95, -1.25, -0.2, -0.16, 0);
  set.add(
    box(1.86, 1.86, 0.1, 0.03),
    { tint: "#fff0d2", gloss: 0.3 },
    albumAt.clone(),
  );
  shadows.push([5.75, -1.1, 1.2, 0.5]);
  set.from(5.65, 0, 0.4, 1.06);
  book(5.62, 0.11, 0.42, 2.1, 0.22, 1.5, 0.1, "#ffd15a");
  book(5.66, 0.32, 0.42, 1.95, 0.2, 1.4, -0.04, BLUE);
  shadows.push([5.65, 0.5, 1.35, 1.0]);
  const pot = (x: number, z: number, r: number, h: number, tint: string) =>
    set.add(
      lathe(
        [
          [0, 0],
          [r * 0.74, 0],
          [r * 0.82, 0.05],
          [r, h],
          [r * 1.03, h + 0.02],
          [r * 0.94, h + 0.03],
          [r * 0.9, h - 0.12],
          [0, h - 0.1],
        ],
        24,
      ),
      { tint, gloss: 0.6 },
      at(x, 0, z),
    );
  if (has("succulent")) {
    set.from(6.8, 0, 1.25, 1.12);
    pot(6.75, 1.2, 0.5, 0.82, "#fff1da");
    set.add(
      sweep(
        new CatmullRomCurve3(
          Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * TAU;
            return v3(
              6.75 + Math.cos(a) * 0.475,
              0.42 + Math.sin(a * 6) * 0.06,
              1.2 + Math.sin(a) * 0.475,
            );
          }),
          true,
        ),
        () => 0.045,
        72,
        5,
      ),
      { tint: BLUE_SOFT, gloss: 0.6 },
    );
    set.add(
      drum(0.44, 0.03, 18, 0.01),
      { tint: "#4a2a12", gloss: 0 },
      at(6.75, 0.72, 1.2),
    );
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const lean = 0.25 + (i / 15) * 0.85;
      set.add(
        lock(
          v3(6.75 + Math.cos(a) * 0.08, 0.72, 1.2 + Math.sin(a) * 0.08),
          v3(
            Math.cos(a) * Math.sin(lean),
            Math.cos(lean),
            Math.sin(a) * Math.sin(lean),
          ).normalize(),
          1.05 - (i / 15) * 0.25,
          0.13,
          v3(0, -0.12, 0),
          v3(-Math.cos(a), 0.5, -Math.sin(a)).normalize(),
          4,
        ),
        { tint: "#2c6e2a", to: "#7cc04a", gloss: 0.45 },
      );
    }
  }
  shadows.push([6.8, 1.25, 0.7, 0.55]);

  await breathe();

  // The pothos on the left, and its vines down the front of the desk
  if (has("pothos")) {
    set.from(-6.15, 0, 0.75, 0.58);
    leaves.from(-6.15, 0.9, 0.75, 0.78);
    pot(-6.15, 0.75, 0.66, 1.1, "#fff1da");
    set.add(
      drum(0.58, 0.03, 18, 0.01),
      { tint: "#4a2a12", gloss: 0 },
      at(-6.15, 1.0, 0.75),
    );
    shadows.push([-6.1, 0.8, 0.95, 0.75]);
    const hang = (
      p: Vector3,
      size: number,
      yaw: number,
      tilt: number,
      spin: number,
    ) => {
      const light = roll() > 0.6;
      leaves.add(
        heartLeaf(),
        {
          tint: light ? "#b4d642" : "#86bf3a",
          to: light ? "#5a9c2c" : "#3f8a2c",
          gloss: 0.45,
        },
        new Matrix4()
          .makeTranslation(p.x, p.y, p.z)
          .multiply(new Matrix4().makeRotationY(yaw))
          .multiply(new Matrix4().makeRotationX(tilt))
          .multiply(new Matrix4().makeRotationZ(spin))
          .multiply(new Matrix4().makeScale(size, size, size)),
      );
    };
    for (let i = 0; i < 17; i++) {
      const a = i * 2.399;
      const r = 0.25 + (i / 17) * 0.75;
      const y = 1.95 - (i / 17) * 0.75 + roll() * 0.15;
      const p = v3(-6.15 + Math.cos(a) * r, y, 0.75 + Math.sin(a) * r * 0.9);
      set.add(
        limb(
          v3(-6.15 + Math.cos(a) * 0.1, 1.0, 0.75 + Math.sin(a) * 0.1),
          p,
          0.03,
          0.022,
          5,
        ),
        { tint: "#4f8a2c" },
      );
      hang(
        p,
        0.72 + roll() * 0.25,
        Math.PI / 2 - a,
        -0.75 + roll() * 0.5,
        (roll() - 0.5) * 0.5,
      );
    }
    const vines: [number, number, number][][] = [
      [
        [-6.4, 1.05, 1.1],
        [-6.95, 0.95, 1.7],
        [-7.15, -0.2, 2.15],
        [-6.85, -1.7, 2.2],
        [-6.6, -2.9, 2.1],
      ],
      [
        [-5.95, 1.05, 1.2],
        [-5.75, 0.7, 1.95],
        [-5.7, -0.5, 2.2],
        [-5.25, -1.7, 2.25],
        [-4.75, -2.5, 2.15],
      ],
      [
        [-6.2, 1.05, 1.25],
        [-6.3, 0.75, 1.95],
        [-6.25, -0.6, 2.25],
        [-6.0, -2.2, 2.3],
        [-5.75, -3.7, 2.2],
      ],
    ];
    vines.forEach((points, k) => {
      const curve = new CatmullRomCurve3(
        points.map(([x, y, z]) => v3(x, y, z)),
      );
      set.add(
        sweep(curve, () => 0.03, 22, 5),
        { tint: "#4f8a2c" },
      );
      const count = 7;
      for (let i = 0; i < count; i++) {
        const t = 0.24 + (i / (count - 1)) * 0.76;
        hang(
          curve.getPointAt(t),
          0.62 + roll() * 0.28 - i * 0.02,
          (roll() - 0.5) * 0.8,
          0.12 + roll() * 0.3,
          (i % 2 ? 0.75 : -0.75) + (k - 1) * 0.1,
        );
      }
    });
  }

  await breathe();
  mesh(set.build({ pops: true }), body);
  if (has("pothos")) mesh(leaves.build({ pops: true }), leafy);

  // Soft contact shadows on the desk
  {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    shadows.forEach(([x, z, w, d], i) => {
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        position.push(x + 0.12 + a * w, 0.012, z + 0.06 + b * d);
        uv.push(a, b);
      }
      const k = i * 4;
      index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const soft = keep(
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uPop: popping },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform float uPop; void main() { float d = 1.0 - dot(vUv, vUv); gl_FragColor = vec4(0.36, 0.12, 0.0, clamp(d, 0.0, 1.0) * 0.55 * clamp(uPop - 0.9, 0.0, 1.0)); }`,
      }),
    );
    const plane = new Mesh(keep(geometry), soft);
    plane.renderOrder = 1;
    group.add(plane);
  }

  await breathe();

  // --- Screens and pictures --------------------------------------------------
  const pages = keep(monitorPages());
  pages.colorSpace = "";
  const screenLight = {
    map: { value: pages },
    uTime: { value: 0 },
    uPage: { value: 0 },
    uFrom: { value: 0 },
    uSwap: { value: 1 },
    uOn: { value: 1 },
  };
  const screen = new Mesh(
    keep(new PlaneGeometry(3.06, 2.06)),
    keep(
      new ShaderMaterial({
        uniforms: screenLight,
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: SCREEN_FRAGMENT,
      }),
    ),
  );
  screen.applyMatrix4(onMonitor(at(0, 2.08, 0.178, -0.05)));
  group.add(screen);

  const pictures = keep(
    paint(
      768,
      256,
      (c) => {
        // Album cover: sun over a blue river
        c.fillStyle = "#ffc21a";
        c.fillRect(0, 0, 256, 256);
        c.fillStyle = "#0a47d8";
        c.beginPath();
        c.moveTo(256, 20);
        c.bezierCurveTo(180, 40, 190, 120, 110, 130);
        c.bezierCurveTo(40, 140, 60, 210, 0, 236);
        c.lineTo(0, 256);
        c.lineTo(80, 256);
        c.bezierCurveTo(120, 210, 150, 200, 190, 180);
        c.bezierCurveTo(230, 160, 236, 110, 256, 96);
        c.fill();
        c.fillStyle = "#ff7a1a";
        c.beginPath();
        c.arc(84, 88, 46, 0, TAU);
        c.fill();
        // Notebook: an idea, and how it works
        c.fillStyle = "#fff1d6";
        c.fillRect(256, 0, 512, 256);
        c.strokeStyle = "#b9691a";
        c.lineWidth = 7;
        c.lineCap = "round";
        c.beginPath();
        c.arc(384, 104, 40, Math.PI * 0.78, Math.PI * 2.22);
        c.lineTo(404, 168);
        c.lineTo(364, 168);
        c.closePath();
        c.stroke();
        for (let i = 0; i < 7; i++) {
          const a = Math.PI + (i / 6) * Math.PI;
          c.beginPath();
          c.moveTo(384 + Math.cos(a) * 58, 100 + Math.sin(a) * 58);
          c.lineTo(384 + Math.cos(a) * 80, 100 + Math.sin(a) * 80);
          c.stroke();
        }
        c.beginPath();
        c.moveTo(368, 186);
        c.lineTo(400, 186);
        c.stroke();
        c.beginPath();
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * TAU;
          const r = 62 + (Math.floor(i / 6) % 2 ? 0 : 15);
          c.lineTo(640 + Math.cos(a) * r, 122 + Math.sin(a) * r);
        }
        c.closePath();
        c.stroke();
        c.beginPath();
        c.arc(640, 122, 26, 0, TAU);
        c.stroke();
      },
      true,
    ),
  );
  const prints = new Clay();
  const print = (
    cell: number,
    w: number,
    h: number,
    place: Matrix4,
    gloss: number,
  ) => {
    const plane = new PlaneGeometry(w, h);
    const uv = plane.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, (cell + uv.getX(i)) / 3);
    prints.add(plane, { tint: "#ffffff", gloss }, place);
  };
  print(0, 1.76, 1.76, at(0, 0, 0.055).premultiply(albumAt), 0.5);
  for (const s of [-1, 1])
    print(
      s < 0 ? 1 : 2,
      0.92,
      0.9,
      at(0.505 * s, 0.088, 0, -Math.PI / 2, 0.05 * s).premultiply(noteAt),
      0,
    );
  const printed = keep(toy({ picture: pictures, lamps: 2 }));
  printed.uniforms.uLamps = skin.uniforms.uLamps;
  printed.uniforms.uLampTint = skin.uniforms.uLampTint;
  const printMesh = mesh(prints.build({ uv: true }), printed);

  await breathe();

  // --- The lion --------------------------------------------------------------
  const neck = new Group();
  neck.position.set(0.05, 1.55, -2.25);
  const head = new Group();
  head.position.set(0, 1.42, 0.15);
  neck.add(head);
  group.add(neck);
  mesh(buildHead(coarse), face, head);
  await breathe();
  const whites = new Clay();
  const pupilClay = new Clay();
  for (const s of [-1, 1]) {
    whites.add(
      ball(0.29, 0.34, 0.17),
      { tint: "#ffffff", gloss: 0.9, glow: 0.25 },
      at(0.46 * s, 0, 0),
    );
    pupilClay.add(
      ball(0.145, 0.185, 0.07, 16, 10),
      { tint: "#1a0d06", gloss: 1 },
      at(0.42 * s, 0, 0.13),
    );
    pupilClay.add(
      ball(0.05, 0.05, 0.03, 8, 6),
      { tint: "#ffffff", glow: 1 },
      at(0.47 * s + 0.015, 0.08, 0.19),
    );
  }
  const eyes = new Group();
  eyes.position.set(0.0, 0.26, 0.99);
  head.add(eyes);
  mesh(whites.build(), face, eyes);
  const pupils = mesh(pupilClay.build(), face, eyes);
  const lids = new Clay();
  for (const s of [-1, 1])
    lids.add(
      sweep(
        new QuadraticBezierCurve3(
          v3(0.18 * s, 0.24, 1.17),
          v3(0.46 * s, 0.1, 1.2),
          v3(0.7 * s, 0.24, 1.06),
        ),
        () => 0.05,
        8,
        6,
      ),
      { tint: "#4a230a", gloss: 0.3 },
    );
  const shut = mesh(lids.build(), face, head);
  const jaw = new Group();
  head.add(jaw);
  mesh(
    new Clay()
      .add(
        ball(0.42, 0.25, 0.4),
        { tint: "#ffe3b4", gloss: 0.3 },
        at(0, -1.16, 0.98),
      )
      .add(
        ball(0.25, 0.1, 0.24, 14, 8),
        { tint: "#f0605a", gloss: 0.8 },
        at(0, -0.94, 1.14),
      )
      .build(),
    face,
    jaw,
  );

  // The paw on the laptop
  const paw = new Group();
  paw.position.set(-0.75, 0.42, -0.5);
  group.add(paw);
  {
    const clay = new Clay();
    clay.add(
      ball(0.4, 0.27, 0.44, 16, 11),
      { tint: GOLD, gloss: 0.3 },
      at(0.34, -0.06, 0.5, 0, 0.62),
    );
    for (const t of [-1, 0, 1])
      clay.add(
        ball(0.15, 0.16, 0.2, 10, 8),
        { tint: "#ffc65a", gloss: 0.35 },
        at(0.52 + t * 0.2, -0.1, 0.86 - t * 0.16),
      );
    mesh(clay.build(), skin, paw);
  }

  // The arm that holds up the idea
  const arm = new Group();
  arm.position.set(1.36, 1.02, -2.65);
  group.add(arm);
  const bulbAt = v3(1.62, 2.28, 1.05);
  {
    const clay = new Clay();
    const bend = v3(1.1, -0.35, 0.55);
    const hand = v3(1.6, 1.22, 1.02);
    clay.add(
      limb(v3(0, 0, 0), bend.clone().multiplyScalar(0.92), 0.58, 0.52, 16),
      shirt,
    );
    clay.add(limb(bend, hand, 0.44, 0.36, 16), { tint: GOLD, gloss: 0.3 });
    clay.add(
      ball(0.46, 0.44, 0.4, 18, 12),
      { tint: GOLD, gloss: 0.3 },
      at(hand.x, hand.y + 0.05, hand.z),
    );
    for (let i = 0; i < 3; i++)
      clay.add(
        ball(0.3, 0.14, 0.2, 12, 8),
        { tint: i % 2 ? GOLD : "#ffba3a", gloss: 0.35 },
        at(hand.x + 0.08, hand.y + 0.36 - i * 0.24, hand.z + 0.33, 0, 0.2),
      );
    clay.add(
      limb(
        v3(hand.x - 0.38, hand.y + 0.2, hand.z + 0.12),
        v3(hand.x - 0.26, hand.y + 0.52, hand.z + 0.14),
        0.15,
        0.13,
        10,
      ),
      { tint: GOLD, gloss: 0.3 },
    );
    if (has("bulb")) {
      clay.add(
        drum(0.21, 0.32, 18, 0.05),
        { tint: BLUE, gloss: 0.9 },
        at(hand.x + 0.02, hand.y + 0.42, hand.z),
      );
      for (let i = 0; i < 3; i++)
        clay.add(
          new TorusGeometry(0.215, 0.025, 6, 20),
          { tint: "#0a2a80", gloss: 1 },
          at(hand.x + 0.02, hand.y + 0.5 + i * 0.09, hand.z, Math.PI / 2),
        );
    }
    mesh(clay.build(), skin, arm);
  }
  // Rays around the bulb, like the drawing's
  const rays = new Group();
  rays.position.copy(bulbAt);
  arm.add(rays);
  {
    const clay = new Clay();
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI * 1.35 - Math.PI * 0.175;
      clay.add(
        limb(
          v3(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0),
          v3(Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0),
          0.035,
          0.05,
          6,
        ),
        { tint: "#ffd45a", glow: 1 },
      );
    }
    mesh(clay.build(), skin, rays);
  }
  const bulbTone = { value: new Color("#ffc935") };
  const glass = new Mesh(
    keep(
      lathe(
        [
          [0.18, -0.52],
          [0.2, -0.42],
          [0.36, -0.22],
          [0.46, 0.02],
          [0.44, 0.22],
          [0.32, 0.4],
          [0.16, 0.48],
          [0, 0.5],
        ],
        28,
      ),
    ),
    keep(
      new ShaderMaterial({
        uniforms: { uColor: bulbTone, uPower: { value: 1 } },
        vertexShader: `varying vec3 vN, vView; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vView = -v.xyz; gl_Position = projectionMatrix * v; }`,
        fragmentShader: `uniform vec3 uColor; uniform float uPower; varying vec3 vN, vView;
          void main() {
            vec3 n = normalize(vN), v = normalize(vView);
            float f = clamp(dot(n, v), 0.0, 1.0);
            vec3 hot = mix(uColor, vec3(1.0, 0.98, 0.86), pow(f, 2.2) * 0.85);
            vec3 c = mix(uColor * 0.32, hot, uPower);
            float s = smoothstep(0.93, 0.97, dot(reflect(-v, n), normalize(vec3(-0.46, 0.72, 0.62))));
            gl_FragColor = vec4(c + s, 1.0);
          }`,
      }),
    ),
  );
  glass.position.copy(bulbAt);
  arm.add(glass);
  rays.visible = has("rays");
  glass.visible = has("bulb");

  // Tail
  const tail = new Group();
  tail.position.set(0.9, -1.95, -3.3);
  group.add(tail);
  {
    const clay = new Clay();
    const curve = new CatmullRomCurve3([
      v3(0, 0, 0),
      v3(0.95, -0.85, 0.35),
      v3(1.95, -1.15, 0.8),
      v3(2.75, -0.5, 1.1),
    ]);
    clay.add(
      sweep(curve, (t) => mix(0.19, 0.12, t), 20, 9),
      { tint: GOLD, gloss: 0.3 },
    );
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const s = 0.1 + (i / 13) * 0.5;
      clay.add(
        lock(
          v3(2.62 + Math.cos(a) * 0.05, -0.62, 1.05 + Math.sin(a) * 0.05),
          v3(0.52 + Math.cos(a) * s, 0.8, 0.12 + Math.sin(a) * s).normalize(),
          1.12 - (i / 13) * 0.35,
          0.24,
          v3(0.1, 0.05, 0),
          v3(-Math.cos(a), 0.2, Math.sin(a) + 0.4).normalize(),
        ),
        { tint: "#7a3608", to: i % 3 ? "#c96c14" : "#e39a33", gloss: 0.25 },
      );
    }
    mesh(clay.build(), skin, tail);
  }

  await breathe();

  // --- Lamp head and its light -----------------------------------------------
  const shade = new Group();
  shade.position.copy(joint);
  group.add(shade);
  const inside = { value: 1 };
  mesh(
    new Clay()
      .add(ball(0.2, 0.2, 0.2, 14, 10), { tint: "#7cc46a", gloss: 0.9 })
      .add(
        lathe(
          [
            [1.05, -0.92],
            [0.98, -0.66],
            [0.78, -0.3],
            [0.5, 0.0],
            [0.36, 0.14],
            [0.34, 0.46],
            [0.26, 0.58],
            [0, 0.6],
          ],
          30,
        ),
        { tint: PAINT.lamp, to: PAINT.lampLight, gloss: 0.8 },
        at(0.36, 0.1, 0.12),
      )
      .build(),
    skin,
    shade,
  );
  const lining = new Mesh(
    keep(
      lathe(
        [
          [0, -0.05],
          [0.42, -0.06],
          [0.74, -0.34],
          [0.94, -0.68],
          [1.05, -0.92],
        ],
        30,
      ),
    ),
    keep(
      new ShaderMaterial({
        uniforms: { uOn: inside },
        vertexShader: `varying float vY; void main() { vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uOn; varying float vY; void main() { vec3 on = mix(vec3(1.0, 0.72, 0.12), vec3(1.0, 0.95, 0.7), smoothstep(-0.9, -0.1, vY)); gl_FragColor = vec4(mix(vec3(0.3, 0.27, 0.12), on, uOn), 1.0); }`,
      }),
    ),
  );
  lining.position.set(0.36, 0.1, 0.12);
  shade.add(lining);
  const coneLight = keep(
    beam(
      "#ffd060",
      "return pow(vUv.y, 1.7) * smoothstep(0.0, 0.75, vFacing) * 0.42;",
    ),
  );
  const cone = new Mesh(
    keep(new CylinderGeometry(0.98, 2.35, 3.9, 32, 1, true)),
    coneLight,
  );
  cone.position.set(0.36, 0.1 - 0.92 - 1.95, 0.12);
  cone.renderOrder = 4;
  shade.add(cone);

  // --- Record, keys ------------------------------------------------------------
  const disc = new Group();
  disc.position.set(5.66, 0.47, 0.42);
  group.add(disc);
  {
    const clay = new Clay();
    clay.add(
      drum(1.02, 0.06, coarse ? 40 : 56, 0.02),
      { tint: "#141a28", gloss: 0.9 },
      at(0, -0.03, 0),
    );
    for (const r of [0.92, 0.82, 0.72, 0.62, 0.52])
      clay.add(
        new TorusGeometry(r, 0.008, 4, coarse ? 32 : 48),
        { tint: "#3b465f", gloss: 1 },
        at(0, 0.03, 0, Math.PI / 2),
      );
    clay.add(
      drum(0.36, 0.02, 28, 0.005),
      { tint: YELLOW, gloss: 0.6 },
      at(0, 0.03, 0),
    );
    clay.add(
      plate(
        polygon([
          [-0.05, -0.2],
          [0.05, -0.2],
          [0.05, 0.2],
          [-0.05, 0.2],
        ]),
        0.005,
        0,
        1,
      ),
      { tint: ORANGE, gloss: 0.4 },
      at(0.2, 0.055, 0, -Math.PI / 2),
    );
    clay.add(drum(0.05, 0.04, 12, 0.01), { tint: INK }, at(0, 0.04, 0));
    mesh(clay.build(), skin, disc);
  }
  const keybed = new Group();
  keybed.applyMatrix4(keysAt);
  group.add(keybed);
  const whiteKeys = new InstancedMesh(
    keep(
      new Clay()
        .add(box(KEY * 0.92, 0.13, 0.66, 0.025), {
          tint: "#fffaf0",
          gloss: 0.7,
        })
        .build(),
    ),
    skin,
    WHITE.length,
  );
  const blackKeys = new InstancedMesh(
    keep(
      new Clay()
        .add(box(KEY * 0.58, 0.16, 0.42, 0.03), { tint: "#141a2e", gloss: 0.9 })
        .build(),
    ),
    skin,
    BLACK.length,
  );
  whiteKeys.instanceMatrix.setUsage(DynamicDrawUsage);
  blackKeys.instanceMatrix.setUsage(DynamicDrawUsage);
  keybed.add(whiteKeys, blackKeys);
  const keyX = (i: number) =>
    i < WHITE.length
      ? (i - (WHITE.length - 1) / 2) * KEY
      : (BLACK[i - WHITE.length][0] + 0.5 - (WHITE.length - 1) / 2) * KEY;
  const pressed = new Float32Array(keyNotes.length);
  const placeKeys = () => {
    const m = new Matrix4();
    for (let i = 0; i < keyNotes.length; i++) {
      const down = pressed[i];
      const white = i < WHITE.length;
      m.makeRotationX(down * 0.09).setPosition(
        keyX(i),
        (white ? 0.4 : 0.48) - down * 0.055,
        white ? 0.33 : 0.21,
      );
      if (white) whiteKeys.setMatrixAt(i, m);
      else blackKeys.setMatrixAt(i - WHITE.length, m);
    }
    whiteKeys.instanceMatrix.needsUpdate = true;
    blackKeys.instanceMatrix.needsUpdate = true;
  };
  placeKeys();

  await breathe();

  // --- Things that fly off when something is touched --------------------------
  const shop = { coarse, keep, breathe };
  const starBits = flock(
    shop,
    new Clay()
      .add(plate(starShape(), 0.18, 0.05, 5), {
        tint: "#ffc935",
        gloss: 0.8,
        glow: 0.55,
      })
      .build(),
    skin,
    22,
  );
  const noteBits = flock(shop, eighthNotes().build(), skin, 12);
  const blue: Coat = { tint: "#7db8ff", glow: 0.8 };
  const codeBits = flock(
    shop,
    new Clay()
      .add(limb(v3(-0.25, 0.35, 0), v3(-0.65, 0, 0), 0.09, 0.09, 6), blue)
      .add(limb(v3(-0.65, 0, 0), v3(-0.25, -0.35, 0), 0.09, 0.09, 6), blue)
      .add(limb(v3(0.25, 0.35, 0), v3(0.65, 0, 0), 0.09, 0.09, 6), blue)
      .add(limb(v3(0.65, 0, 0), v3(0.25, -0.35, 0), 0.09, 0.09, 6), blue)
      .add(limb(v3(0.12, 0.45, 0), v3(-0.12, -0.45, 0), 0.07, 0.07, 6), {
        tint: "#ffb020",
        glow: 0.8,
      })
      .build(),
    skin,
    12,
  );
  const steamBits = flock(
    shop,
    new Clay()
      .add(ball(0.5, 0.5, 0.5, 10, 8), { tint: "#e8f0ff", glow: 0.7 })
      .build(),
    skin,
    8,
  );
  group.add(starBits.mesh, noteBits.mesh, codeBits.mesh, steamBits.mesh);

  // --- The stage: a disc of light under it all ---------------------------------
  const pulse = { value: 0 };
  const floorTime = { value: 0 };
  const floor = new Mesh(
    keep(new CircleGeometry(9.6, coarse ? 48 : 72)),
    keep(
      beam(
        "#3f9bff",
        `vec2 p = (vUv - 0.5) * 2.0; float r = length(p); float a = atan(p.y, p.x);
         float ring = smoothstep(0.012, 0.0, abs(r - 0.96)) + smoothstep(0.006, 0.0, abs(r - 0.78)) * 0.7 + smoothstep(0.005, 0.0, abs(r - 0.52)) * 0.5;
         float tick = step(0.9, r) * step(r, 0.94) * step(0.72, fract(a * 15.915));
         float grid = max(smoothstep(0.035, 0.0, abs(fract(p.x * 9.0) - 0.5) * 0.5), smoothstep(0.035, 0.0, abs(fract(p.y * 9.0) - 0.5) * 0.5)) * 0.16;
         float sweep = pow(fract((a + uTime * 0.5) / 6.2832), 4.0) * 0.2 * smoothstep(0.96, 0.9, r) * smoothstep(0.1, 0.6, r);
         float wave = smoothstep(0.05, 0.0, abs(r - uPulse)) * (1.0 - uPulse) * 1.2;
         return (ring + tick * 0.8 + grid + sweep + wave + (1.0 - r) * 0.28) * smoothstep(1.0, 0.97, r);`,
        { uTime: floorTime, uPulse: pulse },
      ),
    ),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4.12;
  floor.renderOrder = 2;
  floor.visible = has("floor");
  group.add(floor);

  // --- The country around the desk ----------------------------------------------
  const pluck = (semitone: number, delay = 0) =>
    synth.play(country.voice ?? "toy", 261.63 * 2 ** (semitone / 12), delay);
  const arrive = (delay: number) => {
    const t = Math.max(0, popping.value - delay);
    return Math.max(0.0001, 1 - Math.exp(-7 * t) * Math.cos(11 * t));
  };
  let narrow = false;
  const show = await country.build({
    get narrow() {
      return narrow;
    },
    coarse,
    keep,
    breathe,
    group,
    head,
    neck,
    arm,
    hand: v3(1.62, 1.6, 1.02),
    body,
    skin,
    leafy,
    mesh,
    pluck,
    arrive,
    tune: (notes, beat = 0.24) =>
      notes.forEach((note, i) => {
        if (note !== null) pluck(note, i * beat);
      }),
    drums: synth.drum,
    notes: (from, amount) =>
      noteBits.throw(from, amount, { speed: 1, up: 2.4, size: 0.32, long: 2 }),
    sparks: (from, amount) =>
      starBits.throw(from, amount, { speed: 2, up: 2.4, size: 0.3, long: 1.5 }),
    steam: (from, amount) =>
      steamBits.throw(from, amount, {
        speed: 0.22,
        up: 1.1,
        size: 0.42,
        long: 1.9,
      }),
  });

  // --- What can be touched: spheres, nearest along the ray wins -----------------
  const targets: { part: StudioPart; at: Vector3; r: number }[] = [
    { part: "lion", at: v3(0.05, 3.0, -2.0), r: 2.0 },
    { part: "lion", at: v3(0, 0.4, -2.7), r: 1.4 },
    { part: "lion", at: v3(-1.45, -3.5, -0.2), r: 0.8 },
    { part: "lion", at: v3(1.45, -3.5, -0.2), r: 0.8 },
    { part: "bulb", at: v3(2.98, 3.2, -1.6), r: 0.95 },
    { part: "lamp", at: v3(-5.0, 3.75, -0.9), r: 1.1 },
    { part: "lamp", at: elbow, r: 0.5 },
    { part: "monitor", at: v3(-4.4, 2.1, -0.9), r: 1.1 },
    { part: "monitor", at: v3(-3.0, 2.1, -0.9), r: 1.1 },
    { part: "laptop", at: v3(-1.4, 0.8, 1.1), r: 1.05 },
    { part: "vinyl", at: v3(5.66, 0.45, 0.42), r: 0.95 },
    { part: "mic", at: v3(4.3, 1.5, -0.95), r: 0.62 },
    { part: "mug", at: v3(-2.9, 0.45, 1.1), r: 0.55 },
    { part: "plant", at: v3(-6.15, 1.5, 0.8), r: 1.0 },
    { part: "plant", at: v3(-6.2, -1.6, 2.2), r: 1.2 },
    { part: "plant", at: v3(6.75, 1.0, 1.2), r: 0.75 },
    { part: "album", at: v3(5.75, 1.0, -1.25), r: 0.95 },
    { part: "book", at: v3(-0.4, 0.1, 1.32), r: 0.85 },
    { part: "book", at: v3(-4.5, 0.3, 1.05), r: 0.75 },
    ...(show.taps ?? []).map(({ at, r }, i) => ({
      part: `local-${i}` as const,
      at,
      r,
    })),
  ];
  const inverse = new Matrix4();
  const local = { origin: v3(0, 0, 0), direction: v3(0, 0, 0) };
  const spot = v3(0, 0, 0);
  const toKeys = keysAt.clone().invert();

  function find(ray: Ray): Hit | null {
    inverse.copy(group.matrixWorld).invert();
    local.origin.copy(ray.origin).applyMatrix4(inverse);
    local.direction.copy(ray.direction).transformDirection(inverse);
    // The keyboard first: which key is under the finger
    const o = spot.copy(local.origin).applyMatrix4(toKeys);
    const d = local.direction.clone().transformDirection(toKeys);
    if (d.y < -0.02) {
      const t = (0.46 - o.y) / d.y;
      const x = o.x + d.x * t;
      const z = o.z + d.z * t;
      if (Math.abs(x) < KEY * 5.4 && z > -0.8 && z < 0.95) {
        let best = 0;
        let near = Infinity;
        for (let i = 0; i < keyNotes.length; i++) {
          const white = i < WHITE.length;
          if (!white && z > 0.42) continue;
          const far =
            Math.abs(x - keyX(i)) + (white && z < 0.42 ? KEY * 0.22 : 0);
          if (far < near) {
            near = far;
            best = i;
          }
        }
        return { part: "keys", key: best };
      }
    }
    let found: StudioPart | null = null;
    let nearest = Infinity;
    for (const target of targets) {
      spot.copy(target.at).sub(local.origin);
      const along = spot.dot(local.direction);
      const miss = spot.lengthSq() - along * along;
      if (miss > target.r * target.r) continue;
      const hit = along - Math.sqrt(target.r * target.r - miss);
      if (hit < nearest) {
        nearest = hit;
        found = target.part;
      }
    }
    return found ? { part: found, key: -1 } : null;
  }

  // --- State ---------------------------------------------------------------------
  const state = {
    lampOn: 1,
    lamp: 0,
    nod: 0,
    nodV: 0,
    page: 0,
    flash: 0,
    hue: 0,
    spin: 1.1,
    spinTo: 1.1,
    typing: 0,
    shake: 0,
    born: -1,
    pulse: 9,
    blink: 2,
  };
  const hues = ["#ffc935", "#5ad1ff", "#ff7ab8", "#7ee06a", "#ff8a3a"].map(
    (hex) => new Color(hex).convertLinearToSRGB(),
  );
  bulbTone.value.copy(hues[0]);
  const world = v3(0, 0, 0);

  // The keyboard has no place to point at: its presses go round the desk. The
  // lion comes first and every third time, between the jokes of the country
  // and what lies on every desk.
  const jokes = (show.taps ?? []).map(
    (_, index): StudioPart => `local-${index}`,
  );
  const things = [
    ...new Set(targets.map(({ part }) => part).concat("keys")),
  ].filter((part) => part !== "lion" && !jokes.includes(part));
  const round = things
    .flatMap((part, index) => (jokes[index] ? [jokes[index], part] : part))
    .concat(jokes.slice(things.length));
  let presses = 0;
  let note = 0;
  function next(): Hit | null {
    const turn = presses++;
    if (turn % 3 === 0) return null;
    const part = round[(turn - Math.ceil(turn / 3)) % round.length];
    return { part, key: part === "keys" ? note++ % keyNotes.length : -1 };
  }

  function tap(hit: Hit | null) {
    if (!hit) return;
    const { part, key } = hit;
    if (part !== "keys") {
      state.pulse = 0;
      const touched = targets.find((target) => target.part === part);
      if (touched) uHit.value.set(...touched.at.toArray(), touched.r * 1.5);
      uHitAge.value = 0;
    }
    if (part.startsWith("local-")) {
      const { go, say } = show.taps![Number(part.slice(6))];
      go?.();
      // What the lion says about it goes to the page with the tap
      hit.say = say;
    } else if (part === "lamp") {
      state.lampOn = state.lampOn ? 0 : 1;
      state.nodV += 5;
    } else if (part === "bulb") {
      state.flash = 1;
      state.hue = (state.hue + 1) % hues.length;
      starBits.throw(v3(2.98, 3.3, -1.5), 14, {
        speed: 2.6,
        up: 2.4,
        size: 0.3,
        long: 1.5,
      });
    } else if (part === "monitor") {
      screenLight.uFrom.value = screenLight.uPage.value;
      state.page = (state.page + 1) % 3;
      screenLight.uPage.value = state.page;
      screenLight.uSwap.value = 0;
    } else if (part === "laptop") {
      state.typing = 1.6;
      codeBits.throw(v3(-1.3, 1.6, 1.0), 6, {
        speed: 1.4,
        up: 3.2,
        size: 0.42,
        long: 1.7,
      });
    } else if (part === "keys" && key >= 0) {
      pressed[key] = 1;
      pluck(keyNotes[key]);
      noteBits.throw(v3(3.45 + keyX(key), 0.7, 0.8), 1, {
        speed: 0.5,
        up: 2.6,
        size: 0.32,
        long: 1.8,
      });
    } else if (part === "vinyl") {
      state.spinTo = state.spinTo > 3 ? 1.1 : 7;
      if (country.song)
        country.song.forEach(([note], i, song) => {
          const from = song.slice(0, i).reduce((sum, [, b]) => sum + b, 0);
          if (note !== null) pluck(note, from * (country.beat ?? 0.24));
        });
      else [0, 4, 7, 11, 12].forEach((note, i) => pluck(note, i * 0.13));
      noteBits.throw(v3(5.66, 0.8, 0.4), 4, {
        speed: 1.1,
        up: 2.4,
        size: 0.32,
        long: 2,
      });
    } else if (part === "mic") {
      noteBits.throw(v3(4.2, 2.1, -0.8), 3, {
        speed: 0.9,
        up: 2.2,
        size: 0.28,
        long: 1.8,
      });
    } else if (part === "mug") {
      steamBits.throw(v3(-2.95, 1.0, 1.1), 5, {
        speed: 0.22,
        up: 1.1,
        size: 0.42,
        long: 1.9,
      });
    } else if (part === "plant") {
      state.shake = 1;
    } else if (part === "album" || part === "book") {
      starBits.throw(
        part === "album" ? v3(5.7, 1.9, -1.0) : v3(-0.4, 0.4, 1.3),
        6,
        {
          speed: 1.2,
          up: 2.4,
          size: 0.22,
          long: 1.3,
        },
      );
    }
  }

  const { pose } = mind;
  const faceAt = v3(0, 0, 0);
  function tick(frame: Frame) {
    const { time, dt, camera, screen: onScreen } = frame;
    narrow = frame.narrow;
    mind.update(performance.now() / 1000, dt, () => {
      const { x, y, scale } = onScreen(head.getWorldPosition(faceAt));
      return { x, y, w: 4.9 * scale, h: 5.6 * scale };
    });
    if (state.born < 0) state.born = time;
    const age = time - state.born;
    popping.value = age;
    // Lion
    const breath = Math.sin(time * 1.37);
    neck.scale.setScalar(arrive(0.42));
    neck.rotation.set(pose.pitch * 0.34, pose.yaw * 0.62, -pose.roll * 0.03);
    neck.position.y = 1.55 - pose.lift * 0.022 + breath * 0.02;
    pupils.position.set(pose.eyes[0] * 0.095, -pose.eyes[1] * 0.1, 0);
    state.blink -= dt;
    if (state.blink < -0.16) state.blink = 1.8 + Math.random() * 3.4;
    const open = state.blink < 0 ? Math.abs(state.blink + 0.08) / 0.08 : 1;
    eyes.scale.y = Math.max(0.05, open);
    eyes.visible = open > 0.25;
    shut.visible = !eyes.visible;
    pupils.scale.set(pose.pupil, pose.pupil, 1);
    jaw.position.y = -pose.jaw * 0.16 + 0.02;
    jaw.rotation.x = pose.jaw * 0.08;
    arm.scale.setScalar(arrive(0.52));
    arm.rotation.set(
      Math.sin(time * 1.1) * 0.025,
      0,
      Math.sin(time * 1.6) * 0.035 - state.flash * 0.12,
    );
    paw.scale.setScalar(arrive(0.5));
    state.typing = Math.max(0, state.typing - dt);
    const busy = state.typing > 0 ? 26 : 9;
    paw.position.y =
      0.42 +
      Math.max(0, Math.sin(time * busy)) *
        (state.typing > 0 ? 0.09 : 0.045) *
        (Math.sin(time * 0.9) > -0.3 || state.typing > 0 ? 1 : 0);
    tail.scale.setScalar(arrive(0.6));
    tail.rotation.set(
      Math.sin(time * 1.3) * 0.08,
      Math.sin(time * 1.7) * 0.16,
      Math.sin(time * 1.7 + 0.6) * 0.07,
    );

    // Lamp
    shade.scale.setScalar(arrive(0.56));
    state.lamp += (state.lampOn - state.lamp) * Math.min(1, dt * 9);
    state.nodV += (-90 * state.nod - 7 * state.nodV) * dt;
    state.nod += state.nodV * dt;
    shade.rotation.set(
      0.12,
      0,
      0.55 + state.nod + Math.sin(time * 0.7) * 0.015,
    );
    inside.value = state.lamp;
    const enter = clamp(age - 1.1);
    coneLight.uniforms.uPower.value = state.lamp * enter;

    // Bulb
    state.flash = Math.max(0, state.flash - dt * 1.4);
    bulbTone.value.lerp(hues[state.hue], Math.min(1, dt * 7));
    const glowing = 0.92 + Math.sin(time * 2.3) * 0.08 + state.flash * 0.9;
    glass.material.uniforms.uPower.value = Math.min(1, glowing);
    glass.scale.setScalar(1 + state.flash * 0.18);
    rays.scale.setScalar(1 + Math.sin(time * 2.3) * 0.05 + state.flash * 0.45);
    rays.rotation.z = Math.sin(time * 0.8) * 0.06;

    // Desk
    screenLight.uTime.value = time;
    screenLight.uSwap.value = Math.min(1, screenLight.uSwap.value + dt * 2.6);
    screenLight.uOn.value = clamp((age - 1.0) * 2);
    screen.visible = age > 0.9;
    printMesh.visible = age > 1.2;
    disc.scale.setScalar(arrive(1.12));
    state.spin += (state.spinTo - state.spin) * Math.min(1, dt * 3);
    disc.rotation.y -= state.spin * dt;
    keybed.scale.setScalar(arrive(1.0));
    let moved = false;
    for (let i = 0; i < pressed.length; i++)
      if (pressed[i] > 0) {
        pressed[i] = Math.max(0, pressed[i] - dt * 4.5);
        moved = true;
      }
    if (moved) placeKeys();
    state.shake = Math.max(0, state.shake - dt * 0.9);
    leafy.uniforms.uSwayTime.value += dt * (1 + state.shake * 5);
    leafy.uniforms.uSway.value = 0.018 + state.shake * 0.05;
    uHitAge.value += dt;
    starBits.tick(dt, -3.4);
    noteBits.tick(dt, -0.5);
    codeBits.tick(dt, -1.2);
    steamBits.tick(dt, 0.2);
    show.tick?.(time, dt, age);

    // Floor
    floorTime.value = time;
    state.pulse += dt * 0.9;
    pulse.value = state.pulse < 1 ? ease(state.pulse) : 2;
    floor.scale.setScalar(Math.max(0.001, ease(clamp(age * 1.3))));

    // The model's own lights, where the camera sees them
    group.updateWorldMatrix(true, true);
    const scale = group.getWorldScale(spot).x;
    const shine = (
      i: number,
      node: Object3D,
      x: number,
      y: number,
      z: number,
      reach: number,
    ) => {
      world
        .set(x, y, z)
        .applyMatrix4(node.matrixWorld)
        .applyMatrix4(camera.matrixWorldInverse);
      lampPlaces[i].set(world.x, world.y, world.z, reach * scale);
    };
    shine(0, shade, 0.36, -1.1, 0.12, 7.4);
    lampTints[0].set(2.6, 1.75, 0.62).multiplyScalar(state.lamp * enter);
    shine(1, arm, bulbAt.x, bulbAt.y, bulbAt.z, 4.6);
    const tone = bulbTone.value;
    lampTints[1]
      .set(tone.r, tone.g, tone.b)
      .multiplyScalar((1.5 + state.flash * 3) * enter);
  }

  return {
    group,
    span: country.span ?? 15.36,
    pitch: 0.33,
    reach: 0.85,
    zoom: 1.28,
    find,
    tap,
    next,
    enter() {
      state.born = -1;
    },
    tick,
  };
}
