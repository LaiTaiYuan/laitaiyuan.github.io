import {
  AdditiveBlending,
  BackSide,
  Box3,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  Raycaster,
  RedFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import type { Material, Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { brandLogo } from "./data/brandMark";
import { islands, youIsland } from "./data/islands";
import type { IslandId } from "./data/islands";
import type { EggId, PlayAct, PlayId } from "./data/islandPlay";
import {
  aiStar,
  ball,
  careBot,
  cloudTower,
  database,
  directorSet,
  disc,
  dolphin,
  familyHome,
  javaCafe,
  lathe,
  lionDesk,
  lionExplorer,
  magpie,
  put,
  recordPlayer,
  rounded,
  seaTurtle,
  stackTower,
  staffRoad,
  storySign,
  testLab,
  tones,
  toolShop,
} from "./islandModels";
import { lionCub } from "./islandVillagers";
import { flora } from "./islandFlora";
import { furnish, furniture } from "./islandProps";
import { footing } from "./islandWalk";
import type { Spot } from "./islandWalk";
import {
  beachSand,
  cliffRock,
  coast,
  foliage,
  groundMap,
  mound,
  noiseTexture,
  roundCoast,
  soften,
  softRamp,
  turf,
  nature,
} from "./islandLand";
import type { Air, Outline, Point } from "./islandLand";
import type { Kit, Model, Pet, Tokens } from "./islandModels";
import type { Daypart } from "./motion";
import { clock, moves } from "./still";

// 「LAI 群島」 in WebGL (three.js, loaded only when the section comes near).
// The three letter islands are the brand mark raised out of a turquoise sea,
// each a sand beach under a rock cliff with turf draped over it, and a small
// blank-page island under the A for the visitor. Everything looks moulded out
// of clay, in soft light and without outlines (the ground and its materials
// are in islandLand.ts, the plants in islandFlora.ts). The islands rise out of
// the sea when the section first shows, then the camera climbs from sea
// level to the bird's-eye view, so the name only reads once you are above
// it; picking an island flies the camera there. Animals keep the 聽 → 寫 →
// 創 loop running (magpies bring stories in from the visitor's island, lion
// cubs carry them over the API bridges and grow them at the AI star, turtles
// bring the finished work back), and the islands live their own lives:
// Leonard's lion typing at his desk with the orange-and-white cat in its bed
// and a white rabbit with 「沛」 on its tummy, a black bear at the Java café,
// a leopard cat at the record player, gulls round the cloud tower, pink
// dolphins jumping, fireflies at night. It is a
// toy too: drag to turn the islands round, pick the animals up and drop them
// (they find their way home), poke any landmark, and find the easter eggs.
// Decoration only: every word and link lives in the HTML around the canvas
// (the jokes in data/islandPlay.ts). Models are in islandModels.ts.

const S = 0.1; // world units per logo unit
const ORIGIN = [111, 100] as const; // logo point at the world origin
const SAND = { depth: 0.36, bevel: 0.1, size: 0.3, lift: -0.28 };
const BEACH = SAND.depth + SAND.bevel + SAND.lift; // height of the beach
const GRASS = { inset: 0.42 };
const TOP = BEACH + 0.6; // grass plateau
const FOV = 30;
const FLIGHT = 1.25; // seconds for the camera to fly to an island
const REVEAL = 2.8; // seconds for the first climb from sea level

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const wx = (lx: number) => (lx - ORIGIN[0]) * S;
const wz = (ly: number) => (ly - ORIGIN[1]) * S;
const ground = (lx: number, ly: number, y = TOP) =>
  new Vector3(wx(lx), y, wz(ly));

const parse = (list: string) =>
  list
    .trim()
    .split(/\s+/)
    .map((pair) => pair.split(",").map(Number) as [number, number]);

// The letters' outlines in logo coordinates, straight from brandMark.ts.
const aLeft = parse(brandLogo.aLeft);
const aRight = parse(brandLogo.aRight);
const { x: ix, y: iy, width: iw, height: ih } = brandLogo.i;
const outlines: Record<"l" | "a" | "i", Point[]> = {
  l: parse(brandLogo.l),
  a: [aLeft[0], aRight[3], aRight[2], aRight[1], aLeft[2], aLeft[1]],
  i: [
    [ix, iy],
    [ix + iw, iy],
    [ix + iw, iy + ih],
    [ix, iy + ih],
  ],
};
const starRadius =
  brandLogo.starCenter[1] - Number(brandLogo.star.split(" ")[1]);

// Seeded random numbers, so the trees grow in the same places every visit.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inside(points: readonly Point[], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      hit = !hit;
  }
  return hit;
}

function edgeDistance(points: readonly Point[], x: number, y: number) {
  let best = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j];
    const [bx, by] = points[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(
      ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy),
      0,
      1,
    );
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

// How far inside an island a logo point is, in world units (negative: sea).
function depthIn(lx: number, ly: number) {
  let best = -Infinity;
  for (const points of Object.values(outlines)) {
    const d = edgeDistance(points, lx, ly) * S;
    best = Math.max(best, inside(points, lx, ly) ? d : -d);
  }
  const [cx, cy] = youIsland.center;
  return Math.max(best, (youIsland.radius - Math.hypot(lx - cx, ly - cy)) * S);
}
// The ground height under a world point: plateau, beach or sea.
const groundAt = (x: number, z: number) => {
  const d = depthIn(x / S + ORIGIN[0], z / S + ORIGIN[1]);
  return d > GRASS.inset - 0.06 ? TOP : d > -SAND.size * 0.5 ? BEACH : 0;
};

// ---------------------------------------------------------------------------
// Colours: only the site's --tb-* tokens, read from the stage's styles.
// ---------------------------------------------------------------------------

function readTokens(element: HTMLElement) {
  const styles = getComputedStyle(element);
  const raw = (name: string, fallback: string) =>
    styles.getPropertyValue(name).trim() || fallback;
  const hex = {
    ink: raw("--tb-ink", "#141414"),
    paper: raw("--tb-paper", "#fff9eb"),
    white: raw("--tb-white", "#ffffff"),
    green: raw("--tb-green", "#72b948"),
    coral: raw("--tb-coral", "#ff8b44"),
    blue: raw("--tb-blue", "#0a3a9e"),
    sky: raw("--tb-sky", "#8bc8f4"),
    yellow: raw("--tb-yellow", "#ffbe23"),
    yellowLight: raw("--tb-yellow-light", "#fff5d6"),
    muted: raw("--tb-muted", "#51515a"),
    amber: raw("--tb-brand-amber", "#ffb020"),
  };
  const color = Object.fromEntries(
    Object.entries(hex).map(([key, value]) => [key, new Color(value)]),
  ) as Tokens;
  return { hex, color };
}
const mix = (a: Color, b: Color, t: number) => a.clone().lerp(b, t);
const flat = (geometry: BufferGeometry) =>
  geometry.index ? geometry.toNonIndexed() : geometry;

type Palette = {
  horizon: Color;
  zenith: Color;
  sea: Color;
  shallow: Color;
  dot: Color;
  foam: Color;
  sun: Color;
  sunAt: Vector3;
  sunPower: number;
  fill: Color;
  under: Color;
  fillPower: number;
  glow: number;
};
const colorKeys = [
  "horizon",
  "zenith",
  "sea",
  "shallow",
  "dot",
  "foam",
  "sun",
  "fill",
  "under",
] as const;

const shade = (hex: string) => new Color(hex);

function palettes(c: Tokens): Record<Daypart, Palette> {
  return {
    morning: {
      horizon: shade("#ffe3cf"),
      zenith: shade("#8fcdf0"),
      sea: shade("#3f9fcb"),
      shallow: shade("#a5e6dc"),
      dot: shade("#e4fff4"),
      foam: c.white.clone(),
      sun: shade("#ffe9c4"),
      sunAt: new Vector3(14, 10, 9),
      sunPower: 2.35,
      fill: shade("#cfe6ff"),
      under: shade("#ffe2c0"),
      fillPower: 1.3,
      glow: 0.1,
    },
    day: {
      horizon: shade("#d3f1fb"),
      zenith: shade("#5bb4ee"),
      sea: shade("#2b93d1"),
      shallow: shade("#86e2dc"),
      dot: shade("#dcfff6"),
      foam: c.white.clone(),
      sun: shade("#fff3d9"),
      sunAt: new Vector3(9, 14, 8),
      sunPower: 2.45,
      fill: shade("#cbe4ff"),
      under: shade("#fbe9c4"),
      fillPower: 1.32,
      glow: 0,
    },
    evening: {
      horizon: shade("#ffc48a"),
      zenith: shade("#8c7fc4"),
      sea: shade("#4a6fb2"),
      shallow: shade("#7fb3c4"),
      dot: shade("#f3cdb4"),
      foam: shade("#ffe6d2"),
      sun: shade("#ffc385"),
      sunAt: new Vector3(-15, 8.5, 7),
      sunPower: 2.5,
      fill: shade("#d9b9d8"),
      under: shade("#d9a384"),
      fillPower: 1.12,
      glow: 0.6,
    },
    night: {
      horizon: shade("#31529b"),
      zenith: shade("#0c1a4a"),
      sea: shade("#173a82"),
      shallow: shade("#2a64a6"),
      dot: shade("#4f93c6"),
      foam: shade("#86b6dd"),
      sun: shade("#b7d0ff"),
      sunAt: new Vector3(-7, 14, 4),
      sunPower: 1.15,
      fill: shade("#6d8fdc"),
      under: shade("#3a4a86"),
      fillPower: 1.05,
      glow: 1,
    },
  };
}

function blend(from: Palette, to: Palette, t: number, out: Palette) {
  for (const key of colorKeys) out[key].copy(from[key]).lerp(to[key], t);
  out.sunAt.copy(from.sunAt).lerp(to.sunAt, t);
  out.sunPower = from.sunPower + (to.sunPower - from.sunPower) * t;
  out.fillPower = from.fillPower + (to.fillPower - from.fillPower) * t;
  out.glow = from.glow + (to.glow - from.glow) * t;
}

const clonePalette = (p: Palette): Palette => {
  const copy = { ...p, sunAt: p.sunAt.clone() };
  for (const key of colorKeys) copy[key] = p[key].clone();
  return copy;
};

// ---------------------------------------------------------------------------
// Textures drawn on the fly
// ---------------------------------------------------------------------------

function drawn(
  width: number,
  height: number,
  paint: (g: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (g) paint(g);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { texture, repaint: () => g && paint(g) };
}

function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function textures(hex: Record<keyof Tokens, string>) {
  const ink = hex.ink;
  // 寫: </> on a coral tag
  const code = drawn(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    roundRect(g, 10, 22, 108, 84, 22);
    g.fillStyle = hex.coral;
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.fill();
    g.stroke();
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(44, 46);
    g.lineTo(28, 64);
    g.lineTo(44, 82);
    g.moveTo(84, 46);
    g.lineTo(100, 64);
    g.lineTo(84, 82);
    g.moveTo(71, 40);
    g.lineTo(57, 88);
    g.stroke();
  });
  const bubble = drawn(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.lineJoin = "round";
    roundRect(g, 12, 18, 104, 70, 26);
    g.moveTo(34, 86);
    g.lineTo(26, 112);
    g.lineTo(58, 87);
    g.fillStyle = hex.yellow;
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.fill();
    g.stroke();
    g.fillStyle = ink;
    for (const x of [42, 64, 86]) {
      g.beginPath();
      g.arc(x, 53, 7, 0, Math.PI * 2);
      g.fill();
    }
  });
  // A note for the songs
  const note = drawn(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = hex.yellow;
    g.strokeStyle = ink;
    g.lineWidth = 7;
    g.lineJoin = "round";
    g.beginPath();
    g.ellipse(52, 90, 24, 17, -0.45, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(72, 86);
    g.lineTo(72, 18);
    g.quadraticCurveTo(80, 44, 104, 50);
    g.lineTo(104, 62);
    g.quadraticCurveTo(84, 58, 80, 44);
    g.lineTo(80, 86);
    g.closePath();
    g.fill();
    g.stroke();
  });
  // A four-pointed spark, the brand star in white
  const spark = drawn(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(32, 2);
    g.quadraticCurveTo(32, 32, 62, 32);
    g.quadraticCurveTo(32, 32, 32, 62);
    g.quadraticCurveTo(32, 32, 2, 32);
    g.quadraticCurveTo(32, 32, 32, 2);
    g.fill();
  });
  // A coral heart, for a purring cat and a happy home
  const heart = drawn(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.beginPath();
    g.moveTo(32, 55);
    g.bezierCurveTo(4, 37, 5, 9, 21, 9);
    g.bezierCurveTo(27, 9, 31, 13, 32, 18);
    g.bezierCurveTo(33, 13, 37, 9, 43, 9);
    g.bezierCurveTo(59, 9, 60, 37, 32, 55);
    g.closePath();
    g.fillStyle = hex.coral;
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.lineJoin = "round";
    g.fill();
    g.stroke();
  });
  // A falling raindrop, drawn as a short streak
  const drop = drawn(32, 32, (g) => {
    g.clearRect(0, 0, 32, 32);
    const gradient = g.createLinearGradient(0, 2, 0, 30);
    gradient.addColorStop(0, "rgba(255,255,255,0)");
    gradient.addColorStop(1, "rgba(255,255,255,1)");
    g.fillStyle = gradient;
    roundRect(g, 13, 2, 6, 28, 3);
    g.fill();
  });
  // Soft round glow for lights, and a darker one for shadows under animals
  const glow = drawn(64, 64, (g) => {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.45)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
  });
  const blob = drawn(64, 64, (g) => {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,0.9)");
    gradient.addColorStop(0.6, "rgba(255,255,255,0.4)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
  });
  const ring = drawn(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = "rgba(255,255,255,1)";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(32, 32, 26, 0, Math.PI * 2);
    g.stroke();
  });
  const dot = drawn(32, 32, (g) => {
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(16, 16, 13, 0, Math.PI * 2);
    g.fill();
  });
  // The turtle's shell: hexagonal scutes
  const scutes = drawn(256, 128, (g) => {
    g.fillStyle = hex.green;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "rgba(20,20,20,0.18)";
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "rgba(255,249,235,0.85)";
    g.lineWidth = 5;
    g.lineJoin = "round";
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 6; col++) {
        const cx = col * 44 + (row % 2) * 22 + 10;
        const cy = row * 42 + 18;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          const x = cx + Math.cos(a) * 20;
          const y = cy + Math.sin(a) * 18;
          if (k) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.closePath();
        g.stroke();
      }
  });
  // The laptop: a dark editor with a few lines of code
  const screen = drawn(128, 80, (g) => {
    g.fillStyle = "#1c2140";
    g.fillRect(0, 0, 128, 80);
    const lines = [
      [8, hex.coral, 40],
      [8, hex.sky, 70],
      [16, hex.yellow, 52],
      [16, hex.green, 34],
      [8, hex.sky, 60],
      [8, hex.coral, 28],
      [16, hex.white, 66],
    ] as const;
    lines.forEach(([x, color, w], k) => {
      g.fillStyle = color;
      g.fillRect(x, 8 + k * 9, w, 4);
    });
  });
  // The last mile: five lines and a bar line
  const staff = drawn(128, 256, (g) => {
    g.fillStyle = ink;
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = hex.paper;
    for (let k = 0; k < 5; k++) g.fillRect(14 + k * 23, 0, 5, 256);
    g.fillRect(10, 120, 108, 7);
  });
  staff.texture.wrapT = RepeatWrapping;
  // The visitor's island is a blank page: ruled lines and a margin.
  const page = drawn(256, 256, (g) => {
    g.fillStyle = hex.paper;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = hex.sky;
    for (let k = 1; k < 12; k++) g.fillRect(0, k * 21, 256, 3);
    g.fillStyle = hex.coral;
    g.fillRect(60, 0, 3, 256);
  });
  return {
    code,
    bubble,
    note,
    spark,
    heart,
    drop,
    glow,
    blob,
    ring,
    dot,
    scutes,
    screen,
    staff,
    page,
  };
}

// The sea needs to know how far each point is from the nearest coast: draw
// the islands' footprints and run a two-pass distance transform over them.
const SHORE = { minX: -14, minZ: -12, size: 28, px: 256, reach: 3.2 };

function shoreTexture() {
  const { minX, minZ, size, px, reach } = SHORE;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const g = canvas.getContext("2d");
  const data = new Uint8Array(px * px).fill(255);
  if (!g) return new DataTexture(data, px, px, RedFormat);
  const scale = px / size;
  const toPx = (lx: number, ly: number): [number, number] => [
    (wx(lx) - minX) * scale,
    (wz(ly) - minZ) * scale,
  ];
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineJoin = "round";
  g.lineWidth = SAND.size * 2 * scale;
  for (const points of Object.values(outlines)) {
    g.beginPath();
    points.forEach(([x, y], index) => {
      const [u, v] = toPx(x, y);
      if (index) g.lineTo(u, v);
      else g.moveTo(u, v);
    });
    g.closePath();
    g.fill();
    g.stroke();
  }
  const [ux, uy] = toPx(youIsland.center[0], youIsland.center[1]);
  g.beginPath();
  g.arc(ux, uy, (youIsland.radius * S + SAND.size) * scale, 0, Math.PI * 2);
  g.fill();
  const land = g.getImageData(0, 0, px, px).data;
  const far = px * 4;
  const dist = new Float32Array(px * px);
  for (let i = 0; i < px * px; i++) dist[i] = land[i * 4] > 127 ? 0 : far;
  // Chamfer distance, forward then backward (3-4 weights).
  for (let y = 0; y < px; y++)
    for (let x = 0; x < px; x++) {
      const i = y * px + x;
      let d = dist[i];
      if (x > 0) d = Math.min(d, dist[i - 1] + 3);
      if (y > 0) {
        d = Math.min(d, dist[i - px] + 3);
        if (x > 0) d = Math.min(d, dist[i - px - 1] + 4);
        if (x < px - 1) d = Math.min(d, dist[i - px + 1] + 4);
      }
      dist[i] = d;
    }
  for (let y = px - 1; y >= 0; y--)
    for (let x = px - 1; x >= 0; x--) {
      const i = y * px + x;
      let d = dist[i];
      if (x < px - 1) d = Math.min(d, dist[i + 1] + 3);
      if (y < px - 1) {
        d = Math.min(d, dist[i + px] + 3);
        if (x < px - 1) d = Math.min(d, dist[i + px + 1] + 4);
        if (x > 0) d = Math.min(d, dist[i + px - 1] + 4);
      }
      dist[i] = d;
    }
  for (let i = 0; i < px * px; i++)
    data[i] = Math.round(clamp(dist[i] / 3 / scale / reach, 0, 1) * 255);
  const texture = new DataTexture(data, px, px, RedFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------

const outlineVertex = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  uniform float uThickness;
  uniform vec2 uResolution;
  void main() {
    vec3 transformed = position;
    vec3 objectNormal = normal;
    #ifdef USE_INSTANCING
      objectNormal = mat3(instanceMatrix) * objectNormal;
      transformed = (instanceMatrix * vec4(transformed, 1.0)).xyz;
    #endif
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    vec4 clip = projectionMatrix * mvPosition;
    vec2 dir = (projectionMatrix * vec4(normalize(normalMatrix * objectNormal), 0.0)).xy;
    float len = length(dir);
    if (len > 0.0001) clip.xy += dir / len * uThickness * 2.0 / uResolution * clip.w;
    gl_Position = clip;
    #include <fog_vertex>
  }
`;

const outlineFragment = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform vec3 uColor;
  void main() {
    gl_FragColor = vec4(uColor, 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const seaVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Glassy water: turquoise over the sand and deeper blue further out, a net of
// light that drifts through it, swash that rolls up the beach and breaks into
// lace, glints of sun, and the far sea fading into the horizon.
const seaFragment = /* glsl */ `
  uniform vec3 uSea;
  uniform vec3 uShallow;
  uniform vec3 uDot;
  uniform vec3 uFoam;
  uniform vec3 uSky;
  uniform float uTime;
  uniform sampler2D uShore;
  uniform sampler2D uNoise;
  uniform vec4 uShoreRect;
  uniform vec2 uFog;
  varying vec3 vWorld;
  void main() {
    vec2 p = vWorld.xz;
    vec2 shoreUv = (p - uShoreRect.xy) / uShoreRect.zw;
    float edge = step(0.0, shoreUv.x) * step(shoreUv.x, 1.0) * step(0.0, shoreUv.y) * step(shoreUv.y, 1.0);
    float slow = texture2D(uNoise, p * 0.05 + vec2(uTime * 0.006, -uTime * 0.004)).g;
    float d = mix(1.0, texture2D(uShore, clamp(shoreUv, 0.0, 1.0)).r, edge);
    float deep = clamp(d + (slow - 0.5) * 0.2, 0.0, 1.0);
    vec3 color = mix(uShallow, uSea, smoothstep(0.08, 0.62, deep));
    color = mix(color, mix(uShallow, uDot, 0.45), 1.0 - smoothstep(0.0, 0.15, deep));
    color *= 0.95 + 0.1 * slow;
    vec2 drift = vec2(sin(uTime * 0.23), cos(uTime * 0.19)) * 0.05;
    vec4 broad = texture2D(uNoise, p * 0.13);
    vec2 bent = drift + (broad.gr - 0.5) * vec2(0.13, 0.05);
    float netA = texture2D(uNoise, p * 0.15 + bent).r;
    float netB = texture2D(uNoise, p * 0.115 - bent * 1.3 + 0.37).r;
    float net = min(netA, netB) * 1.6 + netA * netB * 1.4;
    color = mix(color, uDot, clamp(net, 0.0, 1.0) * mix(0.5, 0.09, smoothstep(0.1, 0.75, d)));
    // Swash: three lines of foam rolling in, thinning as they start out.
    // Foam only near the coast, so the open sea skips the finest net.
    float lace = d < 0.6 ? textureLod(uNoise, p * 0.42 + drift, 0.6).r : 0.0;
    float ragged = (broad.g - 0.5) * 0.07;
    float roll = fract(d * 4.2 + ragged * 4.0 + uTime * 0.13);
    float swash = smoothstep(0.86, 0.97, roll) * (1.0 - smoothstep(0.97, 1.0, roll));
    swash *= (1.0 - smoothstep(0.14, 0.56, d)) * (0.45 + 0.55 * smoothstep(0.1, 0.5, lace + slow - 0.3));
    float tide = 0.026 + 0.012 * sin(uTime * 0.9 + p.x * 0.7 + p.y * 0.5);
    float coast = 1.0 - smoothstep(tide, tide + 0.014, d + ragged * 0.3);
    float trail = (1.0 - smoothstep(tide, tide + 0.075, d)) * smoothstep(0.12, 0.5, lace);
    color = mix(color, uFoam, clamp(max(max(swash * 0.85, coast * 0.92), trail * 0.7), 0.0, 1.0));
    vec3 toEye = normalize(cameraPosition - vWorld);
    color = mix(color, uSky, pow(1.0 - clamp(toEye.y, 0.0, 1.0), 4.0) * 0.45);
    float far = smoothstep(uFog.x, uFog.y, distance(vWorld, cameraPosition));
    gl_FragColor = vec4(mix(color, uSky, far), 1.0);
    #include <colorspace_fragment>
  }
`;

const skyVertex = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// A sky that fades from the horizon to the zenith, with stars at night.
const skyFragment = /* glsl */ `
  uniform vec3 uHorizon;
  uniform vec3 uZenith;
  uniform float uStars;
  uniform float uTime;
  varying vec3 vDirection;
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  void main() {
    float h = clamp(vDirection.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uZenith, smoothstep(0.0, 0.45, h));
    vec3 cell = floor(vDirection * 180.0);
    float star = step(0.9965, hash(cell)) * smoothstep(0.04, 0.3, h);
    star *= 0.6 + 0.4 * sin(uTime * 2.0 + hash(cell + 1.0) * 30.0);
    color += vec3(star * uStars);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

// ---------------------------------------------------------------------------
// The world
// ---------------------------------------------------------------------------

export type IslandWorld = {
  // Animate only while the section is on screen.
  run(on: boolean): void;
  // Fly to an island, or back to the whole archipelago.
  focus(id: IslandId | null): void;
  // Time of day for the light, sea and windows.
  light(daypart: Daypart): void;
  // Make one landmark of the focused island hop.
  spot(index: number | null): void;
  // Fly up close to one landmark of the focused island.
  look(index: number | null): void;
  // Poke the landmark the camera is up close to (the 「戳一下」 button), or
  // from further away what walks, swims and floats about, in turn.
  poke(): void;
  // What dragging does, for those who do not drag: turn the view a little (-1
  // left, 1 right), pick up the animal last touched or put it down again, and
  // carry it on by a part of the stage.
  turn(way: number): void;
  hold(): void;
  carry(dx: number, dy: number): void;
  // Closer (1) or further away (-1), a step at a time.
  zoom(way: number): void;
  // Send the lion a few steps on, as seen on the stage (the arrow keys).
  stroll(dx: number, dy: number): void;
  // Every landmark and animal at once, with fireworks (the Konami code).
  party(): void;
  // How a joke went down: snow for a cold one, everybody jumps for a good
  // one, and the whole party for the last.
  mood(kind: "cold" | "cheer" | "party"): void;
  // Turn the view back to the way it was framed.
  straighten(): void;
  // The stage has the whole screen, or is part of the page again. Then
  // nothing is there to scroll: a finger tilts the view too, and the wheel
  // zooms by itself.
  full(on: boolean): void;
  destroy(): void;
};

export type IslandEvents = {
  // (up close to one of its landmarks, if `look` is given)
  pick(id: IslandId | null, look?: number): void;
  // The camera has risen high enough for the name to read.
  reveal(): void;
  lost(): void;
  // A landmark of the focused island was clicked: fly up close to it.
  look(index: number): void;
  // Something answered the visitor: a landmark or animal was poked, or an
  // animal picked up or put down. `eggs`: the easter eggs this counts for,
  // the first one not yet found wins. The words are in data/islandPlay.ts.
  play(id: PlayId, act: PlayAct, eggs?: readonly EggId[]): void;
  // The visitor has turned the view away from its framing, or back.
  turned(on: boolean): void;
  // The animal last touched, and whether it is up in the air; null once the
  // view has moved on.
  hand(pet: { id: PlayId; held: boolean } | null): void;
  // What the mouse is over, for the name above it.
  over(id: PlayId | null): void;
  // One of the bottles out at sea was picked up (only where there are any).
  bottle(): void;
  // How far in the view is: whether there is any further to go.
  zoomed(in_: boolean, out: boolean): void;
};

type Pose = { target: Vector3; yaw: number; pitch: number; distance: number };

type Carrier = {
  group: Group;
  curve: CatmullRomCurve3;
  period: number;
  offset: number;
  shadow: Mesh;
  size: number;
  pitch: boolean;
  move(t: number, u: number, previous: number): void;
  // Kept busy while it is held up in the air.
  hold(t: number): void;
  last: number;
  // Seconds spent off the route (held or finding the way back), so it picks
  // up where it was taken from.
  delay: number;
  away: boolean;
};

// Where a picked-up animal is: at home (its landmark or its route), held,
// falling, sitting where it landed (or bobbing in the sea), or hopping home.
type Motion =
  | { mode: "home" }
  | { mode: "held"; since: number }
  | { mode: "fall"; wet: boolean }
  | { mode: "rest"; until: number; wet: boolean }
  | { mode: "hop"; from: Vector3; start: number; duration: number };

type Critter = Pet & {
  kind: "land" | "sea" | "air";
  carrier?: Carrier;
  // Where it lives on its landmark (local to `parent`).
  parent: Object3D | null;
  home: { position: Vector3; quaternion: Quaternion; scale: Vector3 };
  motion: Motion;
  at: Vector3;
  velocity: Vector3;
  boing: number;
  // Real shadows (landmark animals) or a soft blob (route animals).
  blob: Mesh | null;
};

export function createIslandWorld(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  events: IslandEvents,
  still: boolean,
  // Bottles with a pun in them drift by (Traditional Chinese only)
  bottled = false,
): IslandWorld | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true,
    });
  } catch {
    return null;
  }
  // Software renderers chosen outright are not flagged as a caveat; the
  // static map is kinder there (same rule as the homepage lion).
  const gl = renderer.getContext();
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = `${gl.getParameter(gl.RENDERER)} ${
    debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : ""
  }`;
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) {
    renderer.dispose();
    return null;
  }
  let pixelRatio = Math.min(
    window.devicePixelRatio || 1,
    Math.min(window.innerWidth, window.innerHeight) < 700 ? 1.75 : 2,
  );
  renderer.setPixelRatio(pixelRatio);
  // The whole screen can be five times the stage: it gets a fixed number of
  // pixels to draw, and fewer still (`share`) where that is too slow.
  const FULL_PIXELS = 2.1e6;
  const whole = { on: false, share: 1, first: 0, settled: false };
  // Shadows only move when the light or the islands do, so the map is
  // redrawn on demand rather than every frame.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const tokens = readTokens(stage);
  const c = tones(tokens.color);
  const looks = palettes(tokens.color);
  let daypart: Daypart = "day";
  const now = clonePalette(looks.day);
  let fade = { from: clonePalette(looks.day), to: looks.day, start: -1 };

  const scene = new Scene();
  scene.fog = new Fog(now.horizon, 46, 120);
  const camera = new PerspectiveCamera(FOV, 1, 0.5, 400);
  const hemisphere = new HemisphereLight(now.fill, now.under, now.fillPower);
  const sun = new DirectionalLight(now.sun, now.sunPower);
  sun.castShadow = true;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {
    left: -13,
    right: 13,
    top: 13,
    bottom: -13,
    near: 1,
    far: 70,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 1.8;
  sun.target.position.set(0, 0, 1.5);
  scene.add(hemisphere, sun, sun.target);

  // --- Materials ------------------------------------------------------------
  const ramp = softRamp();
  const noise = noiseTexture();
  noise.anisotropy = small
    ? 1
    : Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const land = groundMap(small ? 768 : 1024);
  const air: Air = {
    noise,
    ramp,
    ground: land.texture,
    time: { value: 0 },
    night: { value: 0 },
    rim: { value: new Color() },
  };
  const art = textures(tokens.hex);
  const resolution = { value: new Vector2(1, 1) };
  const paints = new Map<string, MeshToonMaterial>();
  // Whatever has only a colour is merged under this one, with the colour in
  // its vertices: a whole island of buildings in a draw or two.
  const clay = soften(new MeshToonMaterial({ vertexColors: true }), air);
  const plain = new Set<Material>();
  const paint = (color: Color, glow = 0) => {
    const key = `${color.getHexString()}-${glow}`;
    let material = paints.get(key);
    if (!material) {
      material = soften(
        new MeshToonMaterial({
          color,
          emissive: color.clone().multiplyScalar(glow),
        }),
        air,
      );
      paints.set(key, material);
      if (!glow) plain.add(material);
    }
    return material;
  };
  // Nothing is outlined, except an island under the pointer: a line of light
  // round its beach.
  const halo = (color: Color, thickness: number) =>
    new ShaderMaterial({
      uniforms: {
        ...UniformsUtils.clone(UniformsLib.fog),
        uColor: { value: color },
        uThickness: { value: thickness },
        uResolution: resolution,
      },
      vertexShader: outlineVertex,
      fragmentShader: outlineFragment,
      side: BackSide,
      fog: true,
    });
  const lamps: { material: MeshBasicMaterial; day: Color; night: Color }[] = [];
  const halos: { sprite: Sprite; day: number; night: number }[] = [];
  const kit: Kit = {
    c,
    hex: tokens.hex,
    paint,
    textured(map, color = c.white) {
      return soften(new MeshToonMaterial({ color, map }), air);
    },
    solid(geometry, material) {
      return new Mesh(geometry, material);
    },
    lamp(day, night) {
      const material = new MeshBasicMaterial({ color: day.clone() });
      lamps.push({ material, day, night });
      return material;
    },
    halo(color, size, day = 0, night = 0.85) {
      const sprite = new Sprite(
        new SpriteMaterial({
          map: art.glow.texture,
          color,
          blending: AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      sprite.scale.setScalar(size);
      halos.push({ sprite, day, night });
      return sprite;
    },
    puff(size) {
      const sprite = new Sprite(
        new SpriteMaterial({
          map: art.blob.texture,
          color: c.white,
          transparent: true,
          depthWrite: false,
        }),
      );
      sprite.scale.setScalar(size);
      return sprite;
    },
    burst(text, size, paper = tokens.hex.yellow) {
      // The brand stage's burst (BrandMark.tsx), wider than it is tall.
      const font = `italic 900 ${text.length > 3 ? 46 : 64}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      const art = drawn(256, 160, (g) => {
        g.clearRect(0, 0, 256, 160);
        g.beginPath();
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          const r = k % 2 ? 0.7 : k % 4 ? 0.9 : 1;
          g.lineTo(128 + Math.cos(a) * r * 122, 80 + Math.sin(a) * r * 76);
        }
        g.closePath();
        g.fillStyle = paper;
        g.strokeStyle = tokens.hex.ink;
        g.lineWidth = 7;
        g.lineJoin = "round";
        g.fill();
        g.stroke();
        g.fillStyle = tokens.hex.ink;
        g.font = font;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, 128, 84, 178);
      });
      document.fonts
        ?.load(font, text)
        .then(() => {
          art.repaint();
          art.texture.needsUpdate = true;
          wake();
        })
        .catch(() => {});
      const sprite = new Sprite(
        new SpriteMaterial({
          map: art.texture,
          transparent: true,
          depthWrite: false,
        }),
      );
      sprite.scale.set(size * 1.6, size, 1);
      return sprite;
    },
    icon(name, size) {
      const sprite = new Sprite(
        new SpriteMaterial({
          map: art[name].texture,
          transparent: true,
          depthWrite: false,
        }),
      );
      sprite.scale.setScalar(size);
      return sprite;
    },
    words(text, width, height, ink, paper) {
      const font = `900 ${Math.round(height * 0.62)}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      const sign = drawn(width, height, (g) => {
        g.fillStyle = paper;
        g.fillRect(0, 0, width, height);
        g.fillStyle = ink;
        g.font = font;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, width / 2, height * 0.54, width * 0.92);
      });
      // The web font comes in slices by character, so wait for the ones
      // this text needs before painting it again.
      document.fonts
        ?.load(font, text)
        .then(() => {
          sign.repaint();
          sign.texture.needsUpdate = true;
          wake();
        })
        .catch(() => {});
      return sign.texture;
    },
    scutes: art.scutes.texture,
    screen: art.screen.texture,
    staff: art.staff.texture,
  };

  // --- Sky and sea ------------------------------------------------------------
  const skyMaterial = new ShaderMaterial({
    uniforms: {
      uHorizon: { value: now.horizon },
      uZenith: { value: now.zenith },
      uStars: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: BackSide,
    depthWrite: false,
  });
  const sky = new Mesh(new SphereGeometry(300, 32, 16), skyMaterial);
  // The sea and the sky are drawn last, so nothing hidden behind the islands is
  // ever shaded.
  sky.renderOrder = 2;
  scene.add(sky);
  const shore = shoreTexture();
  const seaMaterial = new ShaderMaterial({
    uniforms: {
      uSea: { value: now.sea },
      uShallow: { value: now.shallow },
      uDot: { value: now.dot },
      uFoam: { value: now.foam },
      uSky: { value: now.horizon },
      uTime: { value: 0 },
      uShore: { value: shore },
      uNoise: { value: noise },
      uShoreRect: {
        value: new Vector4(SHORE.minX, SHORE.minZ, SHORE.size, SHORE.size),
      },
      uFog: { value: new Vector2(42, 125) },
    },
    vertexShader: seaVertex,
    fragmentShader: seaFragment,
  });
  const sea = new Mesh(new PlaneGeometry(400, 400), seaMaterial);
  sea.rotation.x = -Math.PI / 2;
  sea.renderOrder = 1;
  scene.add(sea);

  // --- Islands: a beach, a cliff of rounded rock and turf draped over it -----
  const sandPaint = beachSand(air);
  const rockPaint = cliffRock(air);
  const islandRoots = new Map<IslandId, Group>();
  const islandGlows = new Map<IslandId, Mesh>();
  const glowLine = halo(c.yellow, 3.4);
  const pickables: Mesh[] = [];
  const addIsland = (
    id: IslandId,
    beach: Outline,
    cliff: Outline,
    grass: Material,
  ) => {
    const root = new Group();
    const shore = new Mesh(
      mound(beach, [
        { out: SAND.size + 0.2, y: -0.3, shade: 0.7 },
        { out: SAND.size + 0.06, y: -0.04, shade: 0.92 },
        { out: SAND.size - 0.05, y: 0.035 },
        { out: SAND.size - 0.2, y: 0.1 },
        { out: 0.02, y: BEACH - 0.018 },
        { out: -0.12, y: BEACH },
      ]),
      sandPaint,
    );
    // The cliff bulges and narrows in blocks as it goes round.
    const lumps = (depth: number, shift: number) => (along: number) => ({
      out:
        (Math.abs(Math.sin(along * 2.3 + shift)) ** 0.6 - 0.5) * depth +
        Math.sin(along * 0.9 + shift * 2) * depth * 0.5,
    });
    const wall = new Mesh(
      mound(
        cliff,
        [
          { out: 0.09, y: BEACH - 0.04, shade: 0.62, ripple: lumps(0.05, 0) },
          { out: 0.07, y: BEACH + 0.06, shade: 0.84, ripple: lumps(0.06, 0) },
          { out: 0.045, y: BEACH + 0.2, ripple: lumps(0.07, 0.3) },
          { out: 0.0, y: BEACH + 0.235, shade: 0.8, ripple: lumps(0.05, 0.8) },
          { out: 0.03, y: BEACH + 0.29, ripple: lumps(0.06, 1.3) },
          { out: 0.015, y: BEACH + 0.43, shade: 0.9, ripple: lumps(0.05, 1.6) },
          { out: -0.02, y: BEACH + 0.56, shade: 0.6 },
        ],
        false,
      ),
      rockPaint,
    );
    // Turf hangs over the edge in uneven tongues.
    const tongues = (along: number) => ({
      y:
        -0.045 * Math.abs(Math.sin(along * 4.1)) -
        0.05 * Math.max(0, Math.sin(along * 1.7 + 1)),
    });
    const lawn = new Mesh(
      mound(cliff, [
        { out: 0.02, y: TOP - 0.1, shade: 0.7, ripple: tongues },
        { out: 0.085, y: TOP - 0.115, shade: 0.88, ripple: tongues },
        { out: 0.105, y: TOP - 0.07 },
        { out: 0.085, y: TOP - 0.025 },
        { out: 0.03, y: TOP - 0.003 },
        { out: -0.06, y: TOP },
      ]),
      grass,
    );
    if (!grass.userData.turf) {
      // The page lies flat, so its lines run on over the edge.
      const at = lawn.geometry.getAttribute("position");
      const uv = new Float32Array(at.count * 2);
      for (let k = 0; k < at.count; k++) {
        uv[k * 2] = at.getX(k);
        uv[k * 2 + 1] = -at.getZ(k);
      }
      lawn.geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    }
    const glow = new Mesh(shore.geometry, glowLine);
    glow.visible = false;
    glow.userData.island = id;
    root.add(glow);
    islandGlows.set(id, glow);
    for (const mesh of [shore, wall, lawn]) {
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.userData.island = id;
      pickables.push(mesh);
      root.add(mesh);
    }
    scene.add(root);
    islandRoots.set(id, root);
  };
  const world = (points: readonly Point[]) =>
    points.map(([x, y]): Point => [wx(x), wz(y)]);
  const lawnPaint = turf(air);
  // The A keeps the logo's two tones: a lighter green right of the apex.
  const splitPaint = turf(air, wx(aLeft[0][0]));
  lawnPaint.userData.turf = splitPaint.userData.turf = true;
  for (const id of ["l", "a", "i"] as const)
    addIsland(
      id,
      coast(world(outlines[id]), 0, 0.5, 0.05),
      coast(world(outlines[id]), GRASS.inset, 0.36, 0.03),
      id === "a" ? splitPaint : lawnPaint,
    );
  // The visitor's island is a blank page, ruled and waiting for its story.
  art.page.texture.wrapS = RepeatWrapping;
  art.page.texture.wrapT = RepeatWrapping;
  art.page.texture.repeat.set(0.42, 0.42);
  art.page.texture.offset.set(
    -wx(youIsland.center[0]) * 0.42 + 0.5,
    wz(youIsland.center[1]) * 0.42 + 0.5,
  );
  {
    const [x, z] = [wx(youIsland.center[0]), wz(youIsland.center[1])];
    const r = youIsland.radius * S;
    addIsland(
      "you",
      roundCoast(x, z, r, 0.05),
      roundCoast(x, z, r - GRASS.inset, 0.02),
      kit.textured(art.page.texture, c.white),
    );
  }

  // --- Landmarks ---------------------------------------------------------------
  type Placed = { island: IslandId; model: Model; at: Vector3 };
  let star: ReturnType<typeof aiStar> | null = null;
  const builders: Record<IslandId, (() => Model)[]> = {
    l: [
      () => database(kit),
      () => javaCafe(kit),
      () => cloudTower(kit),
      () => stackTower(kit),
    ],
    a: [
      () => (star = aiStar(kit, starRadius * S)),
      () => familyHome(kit),
      () => careBot(kit),
      () => testLab(kit),
    ],
    i: [
      () => lionDesk(kit),
      () => recordPlayer(kit),
      () => toolShop(kit),
      () => staffRoad(kit, TOP),
      () => directorSet(kit),
    ],
    you: [() => storySign(kit)],
  };
  const landmarks: Placed[] = [];
  for (const island of islands) {
    const root = islandRoots.get(island.id);
    if (!root) continue;
    island.spots.forEach((spot, index) => {
      const build = builders[island.id][index];
      if (!build) return;
      const model = build();
      const at = ground(spot.at[0], spot.at[1]);
      model.group.position.copy(at);
      root.add(model.group);
      landmarks.push({ island: island.id, model, at });
    });
  }
  // The road to the horizon starts at the I's north tip, so it turns to face
  // north (the model's road runs towards -z already).

  // --- Paths, bridges, docks, lamps -----------------------------------------
  const lionPath: [number, number, number?][] = [
    [189, 160],
    [183, 152],
    [176, 152, TOP + 0.06],
    [165.5, 152, TOP + 0.4],
    [155, 152, TOP + 0.06],
    [148, 146],
    [136, 126],
    [125, 110],
    [118, 104],
    [110, 117],
    [100, 134],
    [91, 148],
    [84, 152, TOP + 0.06],
    [77.5, 152, TOP + 0.24],
    [71, 152, TOP + 0.06],
    [62, 150],
    [48, 148],
    [40, 138],
    [36, 124],
    [35, 116],
  ];
  const curveOf = (points: [number, number, number?][], y: number) =>
    new CatmullRomCurve3(
      points.map(([lx, ly, h]) => ground(lx, ly, h ?? y)),
      false,
      "centripetal",
    );
  const walkPath = curveOf(lionPath, TOP);
  // Dirt paths, worn into the turf by the ground map: the cubs' route, and
  // side paths to every landmark along the narrow islands.
  const trails: Point[][] = [
    [
      [35, 118],
      [38, 104],
      [40, 88],
      [36, 72],
      [33, 60],
    ],
    [
      [50, 148],
      [42, 146],
      [35, 151],
    ],
    [
      [189, 160],
      [195, 152],
      [194, 128],
      [195, 108],
      [194, 84],
      [195, 66],
      [190, 40],
    ],
    [
      [118, 104],
      [115, 90],
      [118, 76],
    ],
    [
      [131, 121],
      [140, 138],
      [138, 152],
    ],
  ];
  land.path(walkPath.getSpacedPoints(260), 0.27);
  for (const trail of trails)
    land.path(
      new CatmullRomCurve3(trail.map(([x, y]) => ground(x, y))).getSpacedPoints(
        60,
      ),
      0.2,
    );
  // Every landmark stands in its own soft shade, on a worn yard.
  for (const { island, at } of landmarks) {
    if (island !== "you") land.spot("path", at.x, at.z, 0.82, 0.62);
    land.spot("shade", at.x, at.z, 0.85, 0.55);
    land.spot("glow", at.x, at.z + 0.3, 1.25, 0.5);
  }
  function nearestIsland(p: Vector3): IslandId {
    const lx = p.x / S + ORIGIN[0];
    const ly = p.z / S + ORIGIN[1];
    let best: IslandId = "you";
    let bestD = Infinity;
    for (const [id, points] of Object.entries(outlines) as [
      "l" | "a" | "i",
      Point[],
    ][]) {
      const d = inside(points, lx, ly) ? -1 : edgeDistance(points, lx, ly);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  const up = new Vector3(0, 1, 0);
  const afloat: Object3D[] = [];
  const wood = paint(c.wood);
  const woodDark = paint(c.woodDark);
  const bridge = (from: Point, to: Point, rise: number) => {
    const a = ground(from[0], from[1], TOP + 0.02);
    const b = ground(to[0], to[1], TOP + 0.02);
    const span = a.distanceTo(b);
    const count = Math.max(4, Math.round(span / 0.17));
    const planks: BufferGeometry[] = [];
    const posts: BufferGeometry[] = [];
    const rail = (side: number) => {
      const points: Vector3[] = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const p = a.clone().lerp(b, u);
        points.push(
          new Vector3(
            p.x,
            p.y + Math.sin(u * Math.PI) * rise + 0.2,
            p.z + side * 0.24,
          ),
        );
      }
      return new CatmullRomCurve3(points);
    };
    for (let k = 0; k <= count; k++) {
      const u = k / count;
      const plank = rounded(0.15, 0.045, 0.52, 0.015);
      plank.rotateZ(Math.cos(u * Math.PI) * rise * 1.6 * (b.x > a.x ? 1 : -1));
      const p = a.clone().lerp(b, u);
      plank.translate(p.x, p.y + Math.sin(u * Math.PI) * rise, p.z);
      planks.push(plank);
    }
    for (const u of [0, 0.5, 1])
      for (const side of [-1, 1]) {
        const p = a.clone().lerp(b, u);
        posts.push(
          rounded(0.05, 0.26, 0.05, 0.015).translate(
            p.x,
            p.y + Math.sin(u * Math.PI) * rise + 0.1,
            p.z + side * 0.24,
          ),
        );
      }
    const deck = mergeGeometries(planks.map(flat));
    if (deck) {
      const mesh = kit.solid(deck, wood);
      mesh.castShadow = mesh.receiveShadow = true;
      bridges.add(mesh);
    }
    const stakes = mergeGeometries(posts.map(flat));
    if (stakes) bridges.add(kit.solid(stakes, woodDark));
    for (const side of [-1, 1])
      bridges.add(
        new Mesh(new TubeGeometry(rail(side), 24, 0.014, 6), woodDark),
      );
  };
  // Bridges span two islands, so they rise with the lowest of them.
  const bridges = new Group();
  scene.add(bridges);
  bridge([71, 152], [84, 152], 0.2);
  bridge([155, 152], [176, 152], 0.38);

  // Docks on the visitor's island, where the magpies leave and turtles land.
  for (const side of [-1, 1]) {
    const [cx, cy] = youIsland.center;
    const dock = new Group();
    const x = wx(cx) + side * (youIsland.radius * S + 0.15);
    put(
      dock,
      kit.solid(rounded(0.7, 0.05, 0.3, 0.015), wood),
      side * 0.2,
      BEACH + 0.04,
      0,
    );
    for (const dx of [0.05, 0.45])
      for (const dz of [-0.13, 0.13])
        put(
          dock,
          kit.solid(rounded(0.05, 0.4, 0.05, 0.015), woodDark),
          side * dx,
          0.02,
          dz,
        );
    dock.position.set(x, 0, wz(cy) + 0.1);
    islandRoots.get("you")?.add(dock);
  }

  // Lamp posts along the footpath, lit at night.
  const lampLight = kit.lamp(mix(c.yellowLight, c.white, 0.4), c.yellow);
  const posts: Spot[] = [
    [42, 132],
    [58, 147],
    [104, 128],
    [131, 118],
    [186, 150],
  ];
  for (const [lx, ly] of posts) {
    const at = ground(lx, ly);
    const post = new Group();
    const iron = paint(mix(c.ink, c.blue, 0.25));
    put(post, kit.solid(disc(0.055, 0.05, 12), iron), 0, 0.025, 0);
    put(post, kit.solid(disc(0.02, 0.62, 8), iron), 0, 0.33, 0);
    put(post, kit.solid(ball(0.032, 10, 8), iron), 0, 0.36, 0);
    put(post, kit.solid(disc(0.05, 0.02, 12), iron), 0, 0.63, 0);
    put(post, new Mesh(ball(0.068, 14, 10), lampLight), 0, 0.7, 0);
    const hat = new CylinderGeometry(0.02, 0.092, 0.05, 14);
    put(post, kit.solid(hat, iron), 0, 0.775, 0);
    put(post, kit.solid(ball(0.02, 8, 6), iron), 0, 0.81, 0);
    put(post, kit.halo(c.yellow, 1.1, 0, 0.9), 0, 0.7, 0);
    post.position.copy(at);
    land.spot("glow", at.x, at.z, 1.15, 0.85);
    land.spot("shade", at.x, at.z, 0.14, 0.6);
    islandRoots.get(nearestIsland(at))?.add(post);
  }

  // --- Fences, benches, a tent: what makes it a home ---------------------------
  for (const item of furniture) {
    const prop = furnish(kit, item);
    const at = ground(
      item.at[0],
      item.at[1],
      item.on === "lawn" ? TOP : item.on === "beach" ? BEACH - 0.012 : 0,
    );
    prop.position.copy(at);
    if (item.on === "sea") {
      scene.add(prop);
      afloat.push(prop);
      continue;
    }
    islandRoots.get(item.island)?.add(prop);
    if (item.length)
      for (let k = -4; k <= 4; k++)
        land.spot("shade", at.x, at.z + (k / 8) * item.length, 0.13, 0.4);
    else land.spot("shade", at.x, at.z, 0.12 + item.room * 0.09, 0.6);
    if (item.prop === "campfire" || item.prop === "tent")
      land.spot("glow", at.x, at.z + 0.1, 1.1, 0.8);
  }

  // --- Trees, flowers and rocks -------------------------------------------------
  const closeYaw = (island: IslandId, wide: boolean) =>
    island === "l" ? -0.45 : wide ? 0.42 : 0.2;
  const keepClear: Point[] = [
    ...islands.flatMap((island) => island.spots.map((spot) => spot.at)),
  ];
  // Nothing tall between a landmark and its close-up.
  const lanes = landmarks.flatMap(({ model, island, at }): Point[] => {
    // Wide stages and phones look from slightly different sides.
    return [true, false].flatMap((wide) => {
      const yaw = model.yaw ?? closeYaw(island, wide);
      return [8, 14].map(
        (far): Point => [
          at.x / S + ORIGIN[0] + Math.sin(yaw) * far,
          at.z / S + ORIGIN[1] + Math.cos(yaw) * far,
        ],
      );
    });
  });
  const onTrail = (x: number, y: number, room: number) =>
    lionPath.some(([px, py]) => Math.hypot(px - x, py - y) < room) ||
    trails.some((trail) =>
      trail.some(([px, py], k) => {
        if (!k) return Math.hypot(px - x, py - y) < room;
        const [qx, qy] = trail[k - 1];
        const t = clamp(
          ((x - qx) * (px - qx) + (y - qy) * (py - qy)) /
            ((px - qx) ** 2 + (py - qy) ** 2),
          0,
          1,
        );
        return (
          Math.hypot(x - qx - t * (px - qx), y - qy - t * (py - qy)) < room
        );
      }),
    );
  // Taken by a bench, a tent and so on.
  const cluttered = (x: number, y: number, room: number) =>
    furniture.some((item) => {
      if (!item.room) return false;
      const along = item.length ? (item.length / 2) * 10 : 0;
      const dy = Math.max(0, Math.abs(y - item.at[1]) - along);
      return Math.hypot(x - item.at[0], dy) < item.room + room;
    });
  type Plant = {
    x: number;
    z: number;
    y: number;
    kind: number;
    scale: number;
    turn: number;
    island: IslandId;
  };
  const plants: Plant[] = [];
  const roll = random(20261024);
  for (const [id, points] of Object.entries(outlines) as [
    "l" | "a" | "i",
    Point[],
  ][]) {
    for (let y = 30; y <= 172; y += 6.5)
      for (let x = 14; x <= 210; x += 6.5) {
        const jx = x + (roll() - 0.5) * 4.5;
        const jy = y + (roll() - 0.5) * 4.5;
        if (!inside(points, jx, jy)) continue;
        const depth = edgeDistance(points, jx, jy) * S;
        const clearance = id === "a" ? 11.5 : 9;
        if (
          keepClear.some(([sx, sy]) => Math.hypot(sx - jx, sy - jy) < clearance)
        )
          continue;
        if (lanes.some(([sx, sy]) => Math.hypot(sx - jx, sy - jy) < 5.2))
          continue;
        if (onTrail(jx, jy, 3.6) || cluttered(jx, jy, 2.4)) continue;
        if (
          id === "a" &&
          Math.hypot(
            jx - brandLogo.starCenter[0],
            jy - brandLogo.starCenter[1],
          ) <
            starRadius + 4
        )
          continue;
        if (depth > GRASS.inset + 0.18) {
          if (roll() > (id === "a" ? 0.6 : 0.8)) continue;
          plants.push({
            x: wx(jx),
            z: wz(jy),
            y: TOP,
            kind: roll() < 0.6 ? 0 : 1,
            scale: 0.72 + roll() * 0.5,
            turn: roll() * 6.28,
            island: id,
          });
        } else if (
          depth > 0.08 &&
          depth < GRASS.inset - 0.12 &&
          roll() < 0.12
        ) {
          plants.push({
            x: wx(jx),
            z: wz(jy),
            y: BEACH,
            kind: 2,
            scale: 0.8 + roll() * 0.4,
            turn: roll() * 6.28,
            island: id,
          });
        }
      }
  }
  // A few palms on the visitor's island, too.
  for (const a of [2.4, 4.1]) {
    const [cx, cy] = youIsland.center;
    const r = youIsland.radius * S - 0.12;
    plants.push({
      x: wx(cx) + Math.cos(a) * r,
      z: wz(cy) + Math.sin(a) * r,
      y: BEACH,
      kind: 2,
      scale: 0.85,
      turn: a,
      island: "you",
    });
  }
  // Nothing grows where an animal lives (the cat and the rabbit by the desk).
  scene.updateMatrixWorld(true);
  const dens = landmarks.flatMap(({ model }) =>
    (model.pets ?? []).map((pet) => pet.group.getWorldPosition(new Vector3())),
  );
  const roomy = (p: Plant) =>
    dens.every((den) => Math.hypot(p.x - den.x, p.z - den.z) > 0.6);
  plants.splice(0, plants.length, ...plants.filter(roomy));
  const shapes = flora(small);
  const sway = foliage(air, 0.05);
  const stiff = foliage(air, 0);
  // Plants bend in the breeze on the GPU; their places are only written again
  // while their island is moving.
  const plantSets: { mesh: InstancedMesh; list: Plant[] }[] = [];
  const grow = (
    geometry: BufferGeometry,
    list: Plant[],
    options: { stiff?: boolean; shadow?: boolean; shade?: number } = {},
  ) => {
    if (!list.length) return;
    const mesh = new InstancedMesh(
      geometry,
      options.stiff ? stiff : sway,
      list.length,
    );
    mesh.castShadow = options.shadow ?? true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const tint = new Color();
    list.forEach((plant, k) => {
      // No two the same green.
      const light = 0.93 + ((plant.turn * 7.3) % 1) * 0.14;
      mesh.setColorAt(k, tint.setRGB(light, light, light * 0.98));
      if (options.shade)
        land.spot("shade", plant.x, plant.z, options.shade * plant.scale, 0.75);
    });
    scene.add(mesh);
    plantSets.push({ mesh, list });
  };
  const rounds = plants.filter((p) => p.kind === 0);
  // Mostly plain trees and fruit, with a cherry in blossom here and there.
  const orchard = [0, 1, 3, 0, 2, 1, 0, 2];
  shapes.trees.forEach((tree, kind) =>
    grow(
      tree,
      rounds.filter((_, k) => orchard[k % orchard.length] === kind),
      { shade: 0.42 },
    ),
  );
  const pines = plants.filter((p) => p.kind === 1);
  grow(
    shapes.cedar,
    pines.filter((_, k) => k % 3 !== 2),
    { shade: 0.4 },
  );
  shapes.shrubs.forEach((bush, kind) =>
    grow(
      bush,
      pines.filter((_, k) => k % 3 === 2 && ((k - 2) / 3) % 3 === kind),
      { shade: 0.32 },
    ),
  );
  grow(
    shapes.palm,
    plants.filter((p) => p.kind === 2),
    { shade: 0.22 },
  );
  // Flower beds, tufts of grass and stones on the lawns; rocks, shells and
  // starfish along the beaches.
  const beds: Plant[] = [];
  const tufts: Plant[] = [];
  const stones: Plant[] = [];
  const finds: Plant[] = [];
  const clovers: Plant[] = [];
  const stools: Plant[] = [];
  const open = (id: "l" | "a" | "i", jx: number, jy: number, room: number) => {
    const points = outlines[id];
    return (
      inside(points, jx, jy) &&
      edgeDistance(points, jx, jy) * S > GRASS.inset + 0.09 &&
      !keepClear.some(([sx, sy]) => Math.hypot(sx - jx, sy - jy) < 8) &&
      !onTrail(jx, jy, room) &&
      !cluttered(jx, jy, 0.6) &&
      !(
        id === "a" &&
        Math.hypot(jx - brandLogo.starCenter[0], jy - brandLogo.starCenter[1]) <
          starRadius
      ) &&
      !plants.some((p) => Math.hypot(p.x - wx(jx), p.z - wz(jy)) < 0.17)
    );
  };
  for (const [id, points] of Object.entries(outlines) as [
    "l" | "a" | "i",
    Point[],
  ][]) {
    const spot = (jx: number, jy: number, y: number, kind: number): Plant => ({
      x: wx(jx),
      z: wz(jy),
      y,
      kind,
      scale: 0.8 + roll() * 0.4,
      turn: roll() * 6.28,
      island: id,
    });
    // Beds are planted the way a keen gardener does: one kind to a bed.
    for (let k = 0; k < 90; k++) {
      const bx = 14 + roll() * 196;
      const by = 26 + roll() * 150;
      if (!open(id, bx, by, 3.4)) continue;
      const kind = Math.floor(roll() * 5);
      const size = 3 + Math.floor(roll() * 5);
      for (let n = 0; n < size; n++) {
        const a = n * 2.4 + bx;
        const r = Math.sqrt(n) * 1.35;
        const fx = bx + Math.cos(a) * r;
        const fy = by + Math.sin(a) * r;
        if (open(id, fx, fy, 2.4)) beds.push(spot(fx, fy, TOP, kind));
      }
    }
    for (let k = 0; k < (small ? 300 : 520); k++) {
      const jx = 14 + roll() * 196;
      const jy = 26 + roll() * 150;
      if (open(id, jx, jy, 1.9)) tufts.push(spot(jx, jy, TOP, 0));
    }
    // Clover grows in patches; toadstools here and there.
    for (let k = 0; k < (small ? 60 : 110); k++) {
      const bx = 14 + roll() * 196;
      const by = 26 + roll() * 150;
      if (!open(id, bx, by, 2.6)) continue;
      for (let n = 0; n < 5; n++) {
        const fx = bx + Math.cos(n * 2.4) * Math.sqrt(n) * 1.2;
        const fy = by + Math.sin(n * 2.4) * Math.sqrt(n) * 1.2;
        if (open(id, fx, fy, 2.2)) clovers.push(spot(fx, fy, TOP, 0));
      }
      if (k % 4 === 0 && open(id, bx + 3, by + 1, 2.4))
        stools.push(spot(bx + 3, by + 1, TOP, (k / 4) % 2));
    }
    // Rocks just off the beach, half in the water, and things washed up.
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      const span = Math.hypot(bx - ax, by - ay);
      for (let s = 6; s < span - 5; s += 6 + roll() * 9) {
        const u = s / span;
        const nx = (by - ay) / span;
        const ny = -(bx - ax) / span;
        const px = ax + (bx - ax) * u;
        const py = ay + (by - ay) * u;
        const sign = inside(points, px + nx, py + ny) ? -1 : 1;
        if (roll() < 0.42) {
          const out = 2.4 + roll() * 2.4;
          const size = 0.9 + roll() * 1.1;
          for (const [dx, small] of [
            [0, 1],
            [1.5, 0.55],
          ])
            stones.push({
              ...spot(
                px + nx * sign * out + dx,
                py + ny * sign * out + dx,
                0,
                0,
              ),
              kind: roll() < 0.5 ? 0 : 1,
              scale: size * small,
            });
        } else {
          const out = -2 + roll() * 2.6;
          finds.push(
            spot(
              px + nx * sign * out,
              py + ny * sign * out,
              BEACH - Math.max(0, out) * 0.03 - 0.004,
              roll() < 0.6 ? 0 : 1,
            ),
          );
        }
      }
    }
  }
  const flowers = beds.filter(roomy);
  shapes.flowers.forEach((flower, kind) =>
    grow(
      flower,
      flowers.filter((p) => p.kind === kind),
      { shadow: false, shade: 0.09 },
    ),
  );
  grow(shapes.tuft, tufts.filter(roomy), { shadow: false });
  grow(shapes.clover, clovers.filter(roomy), { shadow: false });
  shapes.toadstools.forEach((kind, k) =>
    grow(
      kind,
      stools.filter(roomy).filter((p) => p.kind === k),
      { stiff: true, shadow: false, shade: 0.09 },
    ),
  );
  grow(
    shapes.petals,
    rounds.filter((_, k) => orchard[k % orchard.length] === 3),
    { stiff: true, shadow: false },
  );
  shapes.boulders.forEach((rock, kind) =>
    grow(
      rock,
      stones.filter((p) => p.kind === kind),
      { stiff: true },
    ),
  );
  [shapes.shell, shapes.starfish].forEach((find, kind) =>
    grow(
      find,
      finds.filter((p) => p.kind === kind),
      { stiff: true, shadow: false, shade: 0.07 },
    ),
  );
  land.texture.needsUpdate = true;

  // --- Clouds on the horizon, for the low shot; out of frame from above ----
  const puff = ball(1, 22, 16);
  const clouds = (
    [
      [-17, 4.4, -27, 2.3],
      [-4, 5.8, -34, 2.8],
      [9, 4.8, -29, 2.1],
      [21, 5.4, -25, 1.9],
    ] as const
  ).map(([x, y, z, size], k) => {
    const lumps = (
      [
        [0, 0, 0, 0.9],
        [-0.95, -0.2, 0.1, 0.62],
        [0.95, -0.15, -0.05, 0.7],
        [0.35, 0.42, -0.2, 0.58],
        [-0.45, 0.3, 0.15, 0.5],
      ] as const
    ).map(([dx, dy, dz, r]) =>
      puff
        .clone()
        .scale(r * size, r * 0.72 * size, r * size)
        .translate(dx * size, dy * size, dz * size),
    );
    const cloud = put(
      scene,
      kit.solid(mergeGeometries(lumps.map(flat)) ?? puff, paint(c.white)),
      x,
      y,
      z,
    );
    return { cloud, x, phase: k * 1.7 };
  });

  // --- Merge everything that does not move ---------------------------------------
  // Static parts of each island are merged by material into a handful of
  // meshes (they still rise and lift with their island); animated parts and
  // instanced plants keep their own.
  const bake = (root: Object3D, shadows: boolean) => {
    root.updateMatrixWorld(true);
    const inverse = new Matrix4().copy(root.matrixWorld).invert();
    const groups = new Map<Material, BufferGeometry[]>();
    const casts = new Map<Material, boolean>();
    const victims: Mesh[] = [];
    const inner: Object3D[] = [];
    const walk = (object: Object3D) => {
      for (const child of [...object.children]) {
        if (child instanceof InstancedMesh) continue;
        if (child.userData.live) {
          inner.push(child);
          continue;
        }
        if (
          child instanceof Mesh &&
          !Array.isArray(child.material) &&
          !child.userData.island
        ) {
          const geometry = child.geometry
            .clone()
            .applyMatrix4(
              new Matrix4().multiplyMatrices(inverse, child.matrixWorld),
            );
          const flat = geometry.index ? geometry.toNonIndexed() : geometry;
          for (const name of Object.keys(flat.attributes))
            if (!["position", "normal", "uv"].includes(name))
              flat.deleteAttribute(name);
          if (!flat.getAttribute("uv"))
            flat.setAttribute(
              "uv",
              new Float32BufferAttribute(
                new Float32Array(flat.getAttribute("position").count * 2),
                2,
              ),
            );
          let { material } = child;
          if (plain.has(material)) {
            const count = flat.getAttribute("position").count;
            const colors = new Float32Array(count * 3);
            for (let k = 0; k < count; k++)
              (material as MeshToonMaterial).color.toArray(colors, k * 3);
            flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
            material = clay;
          }
          const list = groups.get(material) ?? [];
          list.push(flat);
          groups.set(material, list);
          casts.set(material, !(child.material instanceof MeshBasicMaterial));
          victims.push(child);
        }
        walk(child);
      }
    };
    walk(root);
    for (const mesh of victims) mesh.removeFromParent();
    const flying = (() => {
      for (let node: Object3D | null = root; node; node = node.parent)
        if (node.userData.flying) return true;
      return false;
    })();
    for (const [material, list] of groups) {
      const geometry = mergeGeometries(list);
      if (!geometry) continue;
      const mesh = new Mesh(geometry, material);
      const solid = casts.get(material) ?? false;
      mesh.castShadow = shadows && solid && !flying;
      mesh.receiveShadow = solid;
      root.add(mesh);
    }
    for (const group of inner) bake(group, shadows);
  };
  // Landmarks (and the animals that stay put) cast shadows; the animals on
  // the move get a soft blob under them instead.
  for (const root of islandRoots.values()) bake(root, true);
  for (const boat of afloat) bake(boat, false);
  // Merged into their islands, landmarks are found by clicks through
  // invisible stand-ins.
  const standIn = new CylinderGeometry(0.62, 0.62, 1, 12).translate(0, 0.5, 0);
  const proxies = landmarks.map((item, index) => {
    const proxy = new Mesh(standIn);
    proxy.visible = false;
    proxy.scale.y = item.model.height;
    proxy.position.copy(item.at);
    proxy.userData.landmark = index;
    islandRoots.get(item.island)?.add(proxy);
    return proxy;
  });

  // Animals the visitor can pick up: the ones that live at a landmark, and
  // the ones on the three routes below.
  const critters: Critter[] = [];
  const adopt = (pet: Pet, kind: Critter["kind"], carrier?: Carrier) => {
    const critter: Critter = {
      ...pet,
      kind,
      carrier,
      parent: carrier ? null : pet.group.parent,
      home: {
        position: pet.group.position.clone(),
        quaternion: pet.group.quaternion.clone(),
        scale: pet.group.scale.clone(),
      },
      motion: { mode: "home" },
      at: new Vector3(),
      velocity: new Vector3(),
      boing: -10,
      blob: carrier?.shadow ?? null,
    };
    pet.group.userData.critter = critter;
    critters.push(critter);
  };
  for (const { model } of landmarks)
    for (const pet of model.pets ?? []) adopt(pet, "land");

  // --- Animals on the three routes ------------------------------------------------
  const blobMaterial = new MeshBasicMaterial({
    map: art.blob.texture,
    color: c.ink,
    transparent: true,
    depthWrite: false,
    opacity: 0.32,
  });
  const blobShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadowFor = () => {
    const mesh = new Mesh(blobShape, blobMaterial);
    scene.add(mesh);
    return mesh;
  };
  const routeDots = (curve: CatmullRomCurve3, color: Color, gap: number) => {
    const count = Math.max(2, Math.round(curve.getLength() / gap));
    const positions: number[] = [];
    for (const p of curve.getSpacedPoints(count))
      positions.push(p.x, p.y + 0.02, p.z);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const dots = new Points(
      geometry,
      new PointsMaterial({
        color,
        size: 0.12,
        map: art.dot.texture,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
      }),
    );
    scene.add(dots);
  };
  const carriers: Carrier[] = [];
  const pop = (u: number) =>
    smooth(clamp(u / 0.06, 0, 1)) * smooth(clamp((1 - u) / 0.06, 0, 1));

  // 聽: Taiwan blue magpies bring stories in from the visitor's island.
  const magpiePath = curveOf(
    [
      [140, 203, 0.55],
      [151, 201, 1.4],
      [165, 193, 1.95],
      [179, 180, 1.5],
      [188.5, 167, TOP + 0.3],
    ],
    1,
  );
  routeDots(magpiePath, c.yellow, 0.34);
  for (const offset of [0, 0.5]) {
    const bird = magpie(kit);
    bake(bird.group, false);
    scene.add(bird.group);
    carriers.push({
      group: bird.group,
      curve: magpiePath,
      period: 7.5,
      offset,
      shadow: shadowFor(),
      size: 0.6,
      pitch: true,
      last: 0,
      delay: 0,
      away: false,
      move(t, u) {
        bird.group.scale.setScalar(pop(u) * 1.45);
        bird.fly(t, Math.sin(t * 0.9 + offset * 7) > 0.55);
      },
      hold(t) {
        bird.fly(t * 1.6, false);
      },
    });
    adopt(
      { id: "magpie", group: bird.group, hang: 0.2, reach: 0.3, settle: 0.2 },
      "air",
      carriers[carriers.length - 1],
    );
  }

  // 寫: lion cubs carry code over the islands; the AI star makes it bigger.
  routeDots(walkPath, c.coral, 0.32);
  let starAt = 0;
  {
    let best = Infinity;
    const center = ground(brandLogo.starCenter[0], brandLogo.starCenter[1]);
    for (let k = 0; k <= 400; k++) {
      const d = walkPath.getPointAt(k / 400).distanceTo(center);
      if (d < best) {
        best = d;
        starAt = k / 400;
      }
    }
  }
  for (const offset of [0, 0.5]) {
    const cub = lionCub(kit, "code");
    bake(cub.group, false);
    scene.add(cub.group);
    const sign = cub.group.getObjectByProperty("type", "Sprite");
    carriers.push({
      group: cub.group,
      curve: walkPath,
      period: 16,
      offset,
      shadow: shadowFor(),
      size: 0.55,
      pitch: false,
      last: 0,
      delay: 0,
      away: false,
      move(t, u, previous) {
        cub.group.scale.setScalar(pop(u) * 1.2);
        cub.walk(t, true);
        if (previous < starAt && u >= starAt) star?.kick(t);
        const grown = smooth(clamp((u - starAt) / 0.04, 0, 1));
        if (sign) sign.scale.setScalar(0.32 * (1 + grown * 0.6));
      },
      // Held up, it keeps walking on air.
      hold(t) {
        cub.walk(t * 1.7, true);
      },
    });
    adopt(
      { id: "cub", group: cub.group, hang: 0.55, reach: 0.55, settle: 0.55 },
      "land",
      carriers[carriers.length - 1],
    );
  }

  // The visitor's own: the lion out exploring. It goes where the visitor
  // points, waits at every landmark they visit, and strolls about by itself
  // while nobody is asking for anything.
  const [youX, youY] = youIsland.center;
  const spans = [
    { from: 67, to: 88, a: 71, b: 84, rise: 0.2 },
    { from: 149, to: 182, a: 155, b: 176, rise: 0.38 },
  ];
  const thick: Partial<Record<string, number>> = { i1: 7.6, i2: 5.4, a0: 4.4 };
  const solids = [
    ...landmarks.map(({ island, at }, k) => {
      const nth = landmarks
        .slice(0, k)
        .filter((item) => item.island === island).length;
      return {
        x: at.x,
        z: at.z,
        r: (thick[`${island}${nth}`] ?? (island === "you" ? 3 : 5)) * S,
      };
    }),
    ...furniture
      .filter((item) => item.room > 1.5)
      .map((item) => ({
        x: wx(item.at[0]),
        z: wz(item.at[1]),
        r: item.room * 0.8 * S,
      })),
    ...posts.map(([x, y]) => ({ x: wx(x), z: wz(y), r: 0.14 })),
    ...plants
      .filter(({ y }) => y === TOP)
      .map(({ x, z, scale }) => ({ x, z, r: 0.17 * scale })),
  ];
  const free = (x: number, y: number) => {
    const onBridge =
      Math.abs(y - 152) < 1.2 &&
      spans.some(({ from, to }) => x > from && x < to);
    if (!onBridge && depthIn(x, y) < GRASS.inset + 0.05) return false;
    const [px, pz] = [wx(x), wz(y)];
    return solids.every(
      (solid) => Math.hypot(solid.x - px, solid.z - pz) > solid.r,
    );
  };
  const land3 = footing(free);
  const logo = (p: Vector3): Spot => [p.x / S + ORIGIN[0], p.z / S + ORIGIN[1]];
  const GUIDE_SCALE = 0.84;
  const guide = lionExplorer(kit);
  const guideRoot = new Group();
  scene.add(guideRoot);
  guideRoot.add(guide.group);
  bake(guide.group, false);
  guide.group.scale.setScalar(GUIDE_SCALE);
  adopt(
    {
      id: "guide",
      group: guide.group,
      hang: 0.46,
      reach: 0.46,
      settle: 0.46,
      poke: (t) => guide.greet(t),
    },
    "land",
  );
  const explorer = critters[critters.length - 1];
  const guideShadow = shadowFor();
  explorer.blob = guideShadow;
  const GUIDE_SIZE = 0.4;
  // Where it waits for the visitor on each island
  const meet: Record<IslandId, Spot> = {
    l: [38, 92],
    a: [108, 121],
    i: [194.5, 118],
    you: [youX - 3.5, youY + 5.5],
  };
  const walk = {
    at: ground(...(land3.nearest(...meet.a) ?? meet.a)),
    path: [] as Vector3[],
    // A leap over the water, where no bridge goes
    leap: null as { from: Vector3; to: Vector3; start: number } | null,
    after: null as Spot | null,
    heading: 0.4,
    // Turned towards the camera once there; otherwise the way it came
    face: true,
    pace: 0,
    phase: 0,
    speed: 1,
    // When it next goes for a stroll of its own accord
    stroll: 6,
    arrived: -10,
    told: false,
  };
  const heightAt = (x: number, y: number) => {
    const span = spans.find(
      ({ from, to }) => x > from && x < to && Math.abs(y - 152) < 2.4,
    );
    if (!span || depthIn(x, y) > GRASS.inset + 0.02) return TOP;
    const u = (x - span.a) / (span.b - span.a);
    return TOP + 0.045 + Math.sin(clamp(u, 0, 1) * Math.PI) * span.rise;
  };
  const isYou = ([x, y]: Spot) => Math.hypot(x - youX, y - youY) < 20;
  // `soon`: the visitor is waiting, so a long way is run (and the part of it
  // nobody can see is skipped).
  const walkTo = (to: Spot, soon: boolean) => {
    const t = clock();
    if (still) {
      walk.at = ground(...to);
      walk.path = [];
      return;
    }
    if (walk.leap) {
      walk.after = to;
      return;
    }
    const from = logo(walk.at);
    if (isYou(from) !== isYou(to)) {
      walk.path = [];
      walk.leap = { from: walk.at.clone(), to: ground(...to), start: t };
      return;
    }
    const route = land3.route(from, to);
    if (!route) return;
    let path = route.slice(1).map(([x, y]) => ground(x, y));
    let far = 0;
    path.forEach((p, k) => {
      far += p.distanceTo(k ? path[k - 1] : walk.at);
    });
    if (soon && far > 6.5) {
      // Take it up again five steps before the end
      let left = 5;
      for (let k = path.length - 1; k >= 0; k--) {
        const start = k ? path[k - 1] : walk.at;
        const leg = path[k].distanceTo(start);
        if (leg >= left) {
          walk.at = path[k].clone().lerp(start, left / leg);
          path = path.slice(k);
          break;
        }
        left -= leg;
      }
      far = 5;
    }
    walk.path = path;
    walk.speed = soon ? clamp(far / 2, 1.25, 2.6) : 0.62;
    walk.stroll = t + 9 + Math.random() * 6;
  };
  const stepOn = (t: number, dt: number, eye: Vector3) => {
    const free = explorer.motion.mode === "home";
    let going = false;
    if (free && walk.leap) {
      const u = clamp((t - walk.leap.start) / 1.25, 0, 1);
      walk.at.lerpVectors(walk.leap.from, walk.leap.to, u);
      walk.at.y = TOP + Math.sin(u * Math.PI) * 2.1;
      walk.heading = Math.atan2(
        walk.leap.to.x - walk.leap.from.x,
        walk.leap.to.z - walk.leap.from.z,
      );
      if (u === 1) {
        walk.leap = null;
        guide.greet(t);
        const { after } = walk;
        walk.after = null;
        if (after) walkTo(after, true);
      }
    } else if (free) {
      let left = walk.speed * dt;
      while (left > 0 && walk.path.length) {
        const [next] = walk.path;
        const dx = next.x - walk.at.x;
        const dz = next.z - walk.at.z;
        const far = Math.hypot(dx, dz);
        if (far > 0.001) {
          const turn = Math.atan2(dx, dz) - walk.heading;
          walk.heading +=
            Math.atan2(Math.sin(turn), Math.cos(turn)) *
            (1 - Math.exp(-dt * 12));
          going = true;
        }
        if (far <= left) {
          walk.at.set(next.x, 0, next.z);
          walk.path.shift();
          left -= far;
          if (!walk.path.length) {
            walk.arrived = t;
            if (walk.speed > 1) guide.greet(t + 0.15);
          }
        } else {
          walk.at.x += (dx / far) * left;
          walk.at.z += (dz / far) * left;
          left = 0;
        }
      }
      walk.at.y = heightAt(...logo(walk.at));
      if (!going) {
        const turn =
          Math.atan2(eye.x - walk.at.x, eye.z - walk.at.z) - walk.heading;
        walk.heading +=
          Math.atan2(Math.sin(turn), Math.cos(turn)) *
          (still ? 1 : 1 - Math.exp(-dt * 6));
      }
    }
    const fast = clamp(walk.speed / 1.6, 0.55, 1);
    walk.pace += ((going ? fast : 0) - walk.pace) * (1 - Math.exp(-dt * 12));
    walk.phase += dt * (5 + walk.speed * 4.6) * (going ? 1 : 0.4) * walk.pace;
    if (!free) {
      // Held up in the air it keeps on walking
      guide.move(t, t * 11, explorer.motion.mode === "held" ? 0.8 : 0.1);
      return;
    }
    if (walk.leap) guide.move(t, t * 14, 0.9);
    else guide.move(t, walk.phase, walk.pace);
    const id = isYou(logo(walk.at)) ? "you" : nearestIsland(walk.at);
    const base = islandRoots.get(id)?.position.y ?? 0;
    explorer.home.position.set(walk.at.x, walk.at.y + base, walk.at.z);
    explorer.home.quaternion.setFromAxisAngle(up, walk.heading);
    guide.group.position.copy(explorer.home.position);
    guide.group.quaternion.copy(explorer.home.quaternion);
    const floor = groundAt(walk.at.x, walk.at.z);
    const lifted = Math.max(0, walk.at.y - floor);
    guideShadow.position.set(
      walk.at.x,
      (lifted < 0.5 ? walk.at.y : floor) + base + 0.015,
      walk.at.z,
    );
    guideShadow.scale.setScalar(GUIDE_SIZE / (1 + lifted * 0.4));
  };
  // Put down somewhere else, that is where it stays.
  const resettle = (at: Vector3) => {
    const spot = land3.nearest(...logo(at));
    if (spot) walk.at = ground(...spot);
    walk.path = [];
  };

  // 創: sea turtles bring the finished work home to the visitor's island.
  const turtlePath = curveOf(
    [
      [13, 112],
      [10, 140],
      [14, 168],
      [30, 186],
      [56, 197],
      [78, 202],
      [96, 201.5],
    ],
    0.03,
  );
  routeDots(turtlePath, c.green, 0.36);
  const ripples: { mesh: Mesh; born: number; size: number }[] = [];
  const rippleMaterial = (opacity: number) =>
    new MeshBasicMaterial({
      map: art.ring.texture,
      color: c.white,
      transparent: true,
      depthWrite: false,
      opacity,
    });
  const ripple = (at: Vector3, t: number, size: number) => {
    let slot = ripples.find((item) => t - item.born > 1.6);
    if (!slot) {
      if (ripples.length > 24) return;
      slot = { mesh: new Mesh(blobShape, rippleMaterial(0)), born: t, size };
      scene.add(slot.mesh);
      ripples.push(slot);
    }
    slot.born = t;
    slot.size = size;
    slot.mesh.position.set(at.x, 0.03, at.z);
  };
  for (const offset of [0, 0.5]) {
    const swimmer = seaTurtle(kit);
    bake(swimmer.group, false);
    scene.add(swimmer.group);
    let wake = 0;
    carriers.push({
      group: swimmer.group,
      curve: turtlePath,
      period: 18,
      offset,
      shadow: shadowFor(),
      size: 0.7,
      pitch: false,
      last: 0,
      delay: 0,
      away: false,
      move(t, u) {
        swimmer.group.scale.setScalar(pop(u) * 1.35);
        swimmer.swim(t);
        if (!still && t - wake > 0.7 && u > 0.04 && u < 0.96) {
          wake = t;
          ripple(swimmer.group.position, t, 0.9);
        }
      },
      hold(t) {
        swimmer.swim(t * 2.4);
      },
    });
    adopt(
      {
        id: "turtle",
        group: swimmer.group,
        hang: 0.3,
        reach: 0.3,
        settle: 0.3,
      },
      "sea",
      carriers[carriers.length - 1],
    );
  }

  // Pink dolphins leap out of the open sea now and then, two at a time.
  const pod = [dolphin(kit), dolphin(kit)].map((model) => {
    model.group.visible = false;
    bake(model.group, false);
    scene.add(model.group);
    return model;
  });
  const splashes: { sprite: Sprite; born: number; velocity: Vector3 }[] = [];
  const splash = (at: Vector3, t: number) => {
    for (let k = 0; k < 9; k++) {
      let drop = splashes.find((item) => t - item.born > 0.9);
      if (!drop) {
        if (splashes.length > 40) break;
        const sprite = new Sprite(
          new SpriteMaterial({
            map: art.dot.texture,
            color: c.white,
            transparent: true,
            depthWrite: false,
          }),
        );
        scene.add(sprite);
        drop = { sprite, born: t, velocity: new Vector3() };
        splashes.push(drop);
      }
      const a = (k / 9) * Math.PI * 2;
      drop.born = t;
      drop.sprite.position.copy(at).setY(0.05);
      drop.velocity.set(
        Math.cos(a) * 0.9,
        2.2 + (k % 3) * 0.5,
        Math.sin(a) * 0.9,
      );
    }
    ripple(at, t, 1.4);
  };
  // Out at sea, and every other time in a channel between the letters,
  // where they show from above too: [x, z, heading].
  const leapSites = {
    open: [
      [-12.5, 9.5, 0.6],
      [12.5, 10, -0.5],
      [-13, -3, 1.2],
      [3, 13.6, 0.2],
      [12.8, -4, -1.4],
    ],
    channel: [
      [-3.9, -3.2, 1.7],
      [4.1, -3.6, 1.45],
    ],
  } as const;
  let leap: {
    start: number;
    site: readonly [number, number, number];
    near: boolean;
  } = { start: 4, site: leapSites.open[0], near: false };

  // Rain for a few seconds under a cloud: the AWS tower's (near, fine
  // drops) or one on the horizon (far, so bigger).
  const showers = [0.18, 1.7].map((size) => {
    const count = 64;
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(count * 3), 3),
    );
    const points = new Points(
      geometry,
      new PointsMaterial({
        map: art.drop.texture,
        color: mix(c.sky, c.blue, size > 1 ? 0.6 : 0.35),
        size,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      }),
    );
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    const drops = Array.from({ length: count }, (_, k) => ({
      a: k * 2.399,
      r: Math.sqrt((k + 0.5) / count),
      phase: (k * 0.618) % 1,
    }));
    return {
      points,
      drops,
      from: new Vector3(),
      floor: 0,
      reach: 0,
      start: -10,
    };
  });
  const shower = (from: Vector3, t: number, far: boolean) => {
    const rain = showers[far ? 1 : 0];
    rain.from.copy(from);
    rain.reach = far ? 2 : 0.45;
    rain.floor = far ? 0 : Math.max(groundAt(from.x, from.z), 0.02);
    rain.start = t;
  };

  // Fireworks over the islands, for the party.
  const sparks: { sprite: Sprite; born: number; velocity: Vector3 }[] = [];
  const burst = (at: Vector3, color: Color, t: number) => {
    for (let k = 0; k < 22; k++) {
      let spark = sparks.find((item) => t - item.born > 1.4);
      if (!spark) {
        if (sparks.length > 160) break;
        const sprite = new Sprite(
          new SpriteMaterial({
            map: art.spark.texture,
            transparent: true,
            depthWrite: false,
          }),
        );
        scene.add(sprite);
        spark = { sprite, born: t, velocity: new Vector3() };
        sparks.push(spark);
      }
      const a = (k / 22) * Math.PI * 2;
      const lift = ((k % 4) - 1.5) * 0.5;
      spark.born = t;
      spark.sprite.material.color.copy(color);
      spark.sprite.position.copy(at);
      spark.velocity.set(
        Math.cos(a) * 3.6,
        1.4 + lift * 2.4,
        Math.sin(a) * 3.6,
      );
    }
  };
  let partyAt = -10;
  let bursts = Infinity;

  // Gulls round the tower are part of it; fireflies and sparkles are not.
  const glowCloud = (count: number, map: Texture, size: number) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(count * 3), 3),
    );
    geometry.setAttribute(
      "color",
      new Float32BufferAttribute(new Float32Array(count * 3), 3),
    );
    const points = new Points(
      geometry,
      new PointsMaterial({
        map,
        size,
        vertexColors: true,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    points.frustumCulled = false;
    scene.add(points);
    return geometry;
  };
  const fireflies = Array.from({ length: 22 }, (_, k) => {
    const home = plants[(k * 7) % Math.max(1, plants.length)];
    return { x: home?.x ?? 0, z: home?.z ?? 0, phase: k * 1.37 };
  });
  const flyCloud = glowCloud(fireflies.length, art.glow.texture, 0.24);
  const flyColor = mix(c.yellow, c.green, 0.3);
  const sparkles = Array.from({ length: 16 }, (_, k) => {
    const a = k * 2.399;
    const r = 7 + (k % 5) * 1.6;
    return {
      x: Math.cos(a) * r * 1.3,
      z: Math.sin(a) * r + 1.5,
      phase: k * 0.71,
    };
  });
  const sparkCloud = glowCloud(sparkles.length, art.spark.texture, 0.32);

  // Butterflies over the flower beds by day; they rest at night.
  const wing = new BufferGeometry();
  {
    // A big wing and a small one on one side, dark at the body and the rim.
    const at: number[] = [];
    const tint: number[] = [];
    for (const [cx, cz, rx, rz, turn] of [
      [0.042, -0.026, 0.046, 0.03, 0.5],
      [0.032, 0.024, 0.033, 0.024, -0.6],
    ]) {
      const rim = (k: number, r: number) => {
        const a = (k / 14) * Math.PI * 2;
        const x = Math.cos(a) * rx * r;
        const z = Math.sin(a) * rz * r;
        return [
          cx + x * Math.cos(turn) + z * Math.sin(turn),
          0,
          cz - x * Math.sin(turn) + z * Math.cos(turn),
        ];
      };
      for (let k = 0; k < 14; k++) {
        at.push(cx, 0, cz, ...rim(k + 1, 0.76), ...rim(k, 0.76));
        tint.push(1, 1, 1, 1, 1, 1, 1, 1, 1);
        at.push(...rim(k, 0.76), ...rim(k + 1, 0.76), ...rim(k, 1));
        at.push(...rim(k + 1, 0.76), ...rim(k + 1, 1), ...rim(k, 1));
        for (let n = 0; n < 6; n++) tint.push(0.16, 0.12, 0.14);
      }
    }
    const body = ball(0.012, 6, 5).scale(0.6, 0.7, 3).toNonIndexed();
    const round = body.getAttribute("position");
    for (let k = 0; k < round.count; k++) {
      at.push(round.getX(k), round.getY(k), round.getZ(k));
      tint.push(0.12, 0.1, 0.12);
    }
    wing.setAttribute("position", new Float32BufferAttribute(at, 3));
    wing.setAttribute("color", new Float32BufferAttribute(tint, 3));
  }
  const wingPaint = new MeshBasicMaterial({
    side: DoubleSide,
    vertexColors: true,
  });
  const butterflies = Array.from({ length: small ? 6 : 10 }, (_, k) => ({
    home: flowers[(k * 37) % Math.max(1, flowers.length)],
    phase: k * 1.9,
  })).filter(({ home }) => home);
  const wings = new InstancedMesh(wing, wingPaint, butterflies.length * 2);
  wings.frustumCulled = false;
  {
    const colors = [nature.apple, c.yellow, c.white, c.sky, nature.violet];
    butterflies.forEach((_, k) => {
      wings.setColorAt(k * 2, colors[k % colors.length]);
      wings.setColorAt(k * 2 + 1, colors[k % colors.length]);
    });
  }
  scene.add(wings);
  const flap = new Quaternion();
  const roll3 = new Vector3(0, 0, 1);
  const flutter = (t: number) => {
    wings.visible = now.glow < 0.8;
    if (!wings.visible) return;
    butterflies.forEach(({ home, phase }, k) => {
      const a = t * 0.55 + phase;
      const x = home.x + Math.sin(a) * 0.42 + Math.sin(a * 2.7) * 0.1;
      const z = home.z + Math.sin(a * 1.6 + 1) * 0.34;
      const y = TOP + 0.34 + Math.sin(a * 3.1) * 0.09;
      const heading = Math.atan2(-Math.cos(a), -Math.cos(a * 1.6 + 1));
      const beat = 0.25 + Math.abs(Math.sin(t * 9 + phase)) * 1.05;
      const grow = 1.35 * (1 - now.glow);
      for (const side of [0, 1]) {
        spin
          .setFromAxisAngle(up, heading + side * Math.PI)
          .multiply(flap.setFromAxisAngle(roll3, beat));
        // The far wing is the near one turned round, so mirror it back.
        size.set(grow, grow, side ? -grow : grow);
        place3.set(x, y, z);
        wings.setMatrixAt(k * 2 + side, matrix.compose(place3, spin, size));
      }
    });
    wings.instanceMatrix.needsUpdate = true;
  };

  // A present on a balloon drifts across now and then. Pop it, and the box
  // comes down on the island (or in the sea) and showers sparks.
  // Bottles with a message in them bob in the channels between the islands.
  // Picked up, one drifts in again somewhere else.
  const drifts: Spot[] = [
    [62, 104],
    [161, 118],
    [88, 183],
    [153, 186],
    [58, 78],
    [147, 80],
    [40, 186],
  ];
  const bottles = (bottled ? [0, 1, 2] : []).map((at) => {
    const group = new Group();
    const glass = lathe(
      [
        [0, -0.2],
        [0.082, -0.2],
        [0.098, -0.17],
        [0.098, 0.03],
        [0.08, 0.09],
        [0.036, 0.14],
        [0.034, 0.21],
        [0.046, 0.215],
        [0.046, 0.24],
        [0, 0.24],
      ],
      18,
    );
    put(
      group,
      kit.solid(glass, paint(mix(c.green, c.sky, 0.62), 0.14)),
      0,
      0,
      0,
    );
    // The letter shows through as a band, tied with a ribbon
    const letter = new CylinderGeometry(0.1, 0.1, 0.13, 18, 1, true);
    put(group, kit.solid(letter, paint(c.paper)), 0, -0.07, 0);
    const ribbon = new CylinderGeometry(0.102, 0.102, 0.026, 18, 1, true);
    put(group, kit.solid(ribbon, paint(c.coral)), 0, -0.07, 0);
    put(group, kit.solid(disc(0.034, 0.07, 12), paint(c.wood)), 0, 0.26, 0);
    bake(group, false);
    group.scale.setScalar(1.7);
    scene.add(group);
    return { group, at, gone: -10 };
  });
  const floatBottles = (t: number, time: number) => {
    for (const [k, bottle] of bottles.entries()) {
      const [x, y] = drifts[bottle.at];
      const away = t - bottle.gone;
      const size = away < 6 ? 0 : smooth(clamp((away - 6) / 1.2, 0, 1));
      bottle.group.visible = size > 0.01;
      if (!bottle.group.visible) continue;
      bottle.group.scale.setScalar(1.7 * size);
      bottle.group.position.set(
        wx(x) + Math.sin(time * 0.21 + k * 2) * 0.24,
        0.02 + Math.sin(time * 1.5 + k * 1.9) * 0.035,
        wz(y) + Math.cos(time * 0.17 + k) * 0.18,
      );
      bottle.group.rotation.set(
        Math.sin(time * 1.1 + k) * 0.16,
        k * 1.3 + Math.sin(time * 0.3 + k) * 0.5,
        1.02 + Math.sin(time * 1.3 + k * 2) * 0.13,
      );
    }
  };

  // Snow over whatever the camera looks at, when a joke was a cold one.
  const snow = (() => {
    const count = small ? 150 : 260;
    const flakes = Array.from({ length: count }, (_, k) => ({
      x: (k * 0.618) % 1,
      z: (k * 0.414) % 1,
      y: (k * 0.732) % 1,
      pace: 0.8 + (k % 5) * 0.11,
    }));
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(count * 3), 3),
    );
    const points = new Points(
      geometry,
      new PointsMaterial({
        map: art.dot.texture,
        color: c.white,
        size: 0.12,
        transparent: true,
        depthWrite: false,
      }),
    );
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    return { points, flakes, until: -10, from: -10 };
  })();
  const letItSnow = (t: number, at: Vector3, distance: number) => {
    const left = snow.until - t;
    snow.points.visible = left > 0 && !still;
    if (!snow.points.visible) return;
    const wide = distance * 0.9;
    const tall = distance * 0.5;
    const where = snow.points.geometry.getAttribute("position");
    snow.flakes.forEach(({ x, y, z, pace }, k) => {
      const fall = (y + ((t - snow.from) * pace) / 5) % 1;
      where.setXYZ(
        k,
        at.x + (x - 0.5) * wide + Math.sin(t * 0.9 + k) * 0.12,
        (1 - fall) * tall,
        at.z + (z - 0.5) * wide,
      );
    });
    where.needsUpdate = true;
    const material = snow.points.material as PointsMaterial;
    material.size = distance * 0.022;
    material.opacity = Math.min(1, (t - snow.from) * 2, left);
  };

  const balloon = new Group();
  const bag = put(balloon, new Group(), 0, 0, 0);
  {
    const skin = lathe(
      [
        [0, -0.3],
        [0.05, -0.27],
        [0.15, -0.14],
        [0.22, 0.02],
        [0.225, 0.12],
        [0.17, 0.23],
        [0.08, 0.285],
        [0, 0.295],
      ],
      24,
    );
    put(bag, kit.solid(skin, paint(nature.apple)), 0, 0.72, 0);
    put(bag, kit.solid(ball(0.03, 8, 6), paint(nature.apple)), 0, 0.41, 0);
    const shine = put(
      bag,
      kit.solid(ball(0.04, 10, 8), paint(c.white, 0.3)),
      -0.1,
      0.86,
      0.15,
    );
    shine.scale.set(0.8, 1.3, 0.5);
    put(bag, kit.solid(disc(0.005, 0.26, 5), paint(c.paper)), 0, 0.28, 0);
  }
  put(
    balloon,
    kit.solid(rounded(0.24, 0.18, 0.24, 0.025), paint(c.sky)),
    0,
    0.09,
    0,
  );
  put(
    balloon,
    kit.solid(
      rounded(0.26, 0.05, 0.26, 0.018),
      paint(mix(c.sky, c.white, 0.3)),
    ),
    0,
    0.17,
    0,
  );
  put(
    balloon,
    kit.solid(rounded(0.05, 0.205, 0.265, 0.01), paint(c.yellow)),
    0,
    0.096,
    0,
  );
  put(
    balloon,
    kit.solid(rounded(0.265, 0.205, 0.05, 0.01), paint(c.yellow)),
    0,
    0.096,
    0,
  );
  for (const side of [-1, 1]) {
    const loop = new TorusGeometry(0.04, 0.014, 6, 14);
    put(
      balloon,
      kit.solid(loop, paint(c.yellow)),
      side * 0.045,
      0.225,
      0,
    ).rotation.z = side * 0.5;
  }
  bag.userData.live = true;
  bake(balloon, false);
  balloon.scale.setScalar(1.35);
  balloon.visible = false;
  scene.add(balloon);
  const balloonShadow = shadowFor();
  balloonShadow.visible = false;
  let drift = { start: 5, z: 1.5, popped: -10, fall: 0 };
  const float = (t: number, dt: number) => {
    const age = t - drift.start;
    const falling = drift.popped > 0;
    if (still || age < 0 || !revealed) {
      if (!revealed) drift.start = t + 5;
      balloon.visible = balloonShadow.visible = false;
      return;
    }
    balloon.visible = true;
    if (!falling) {
      balloon.position.set(
        -13 + age * 0.62,
        TOP + 1.9 + Math.sin(age * 0.9) * 0.16,
        drift.z + Math.sin(age * 0.35) * 0.7,
      );
      balloon.rotation.set(
        Math.sin(age * 1.3) * 0.05,
        age * 0.2,
        Math.sin(age) * 0.07,
      );
    } else {
      drift.fall += 9 * dt;
      balloon.position.y -= drift.fall * dt;
    }
    // It keeps clear of a camera that has come down to a landmark
    const near = balloon.position.distanceTo(camera.position);
    balloon.scale.setScalar(1.35 * clamp((near - 2.2) / 1.6, 0.001, 1));
    bag.visible = !falling;
    const { x, y, z } = balloon.position;
    const floor = groundAt(x, z);
    balloonShadow.visible = true;
    balloonShadow.position.set(x, floor + 0.016, z);
    balloonShadow.scale.setScalar(0.6);
    if (falling && y <= floor) {
      if (floor > 0)
        burst(balloon.position.clone().setY(floor + 0.3), c.yellow, t);
      else splash(balloon.position, t);
    }
    if (age > 42 || (falling && y <= floor)) {
      balloon.visible = balloonShadow.visible = false;
      drift = {
        start: t + 14 + Math.random() * 12,
        z: -2 + Math.random() * 6,
        popped: -10,
        fall: 0,
      };
    }
  };
  const popBalloon = (t: number) => {
    if (drift.popped > 0) return;
    drift.popped = t;
    burst(
      balloon.position.clone().setY(balloon.position.y + 1),
      nature.apple,
      t,
    );
  };

  // --- Camera -----------------------------------------------------------------
  const cluster = [
    ...Object.values(outlines).flat(),
    [
      youIsland.center[0] - youIsland.radius,
      youIsland.center[1] + youIsland.radius,
    ] as Point,
    [
      youIsland.center[0] + youIsland.radius,
      youIsland.center[1] + youIsland.radius,
    ] as Point,
  ].flatMap(([x, y]) => [ground(x, y, 0), ground(x, y, 1.6)]);
  const footprint = (id: IslandId) => {
    if (id === "you") {
      const [x, y] = youIsland.center;
      const r = youIsland.radius + 13;
      return [
        ground(x - r, y - r, 0),
        ground(x + r, y + r, 0),
        ground(x - r, y + r, 1.6),
        ground(x + r, y - r, 1.6),
      ];
    }
    const heights = landmarks.filter((item) => item.island === id);
    return [
      ...outlines[id].map(([x, y]) => ground(x, y, 0)),
      ...heights.map((item) => item.at.clone().setY(TOP + item.model.height)),
    ];
  };
  const centerOf = (points: Vector3[]) => {
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const p of points) {
      min.min(p);
      max.max(p);
    }
    return min.add(max).multiplyScalar(0.5).setY(0.3);
  };
  const pose = (
    target: Vector3,
    yaw: number,
    pitch: number,
    distance = 30,
  ): Pose => ({
    target,
    yaw,
    pitch,
    distance,
  });
  const place = (p: Pose) => {
    const flat = Math.cos(p.pitch) * p.distance;
    camera.position.set(
      p.target.x + Math.sin(p.yaw) * flat,
      p.target.y + Math.sin(p.pitch) * p.distance,
      p.target.z + Math.cos(p.yaw) * flat,
    );
    camera.lookAt(p.target);
    camera.updateMatrixWorld();
  };
  const probe = new Vector3();
  // The nearest distance at which every point fits in the frame.
  const fit = (p: Pose, points: Vector3[], margin = 0.86) => {
    let near = 3;
    let far = 220;
    for (let k = 0; k < 22; k++) {
      const mid = (near + far) / 2;
      place({ ...p, distance: mid });
      const fits = points.every((point) => {
        probe.copy(point).project(camera);
        return (
          probe.z < 1 &&
          Math.abs(probe.x) <= margin &&
          Math.abs(probe.y) <= margin
        );
      });
      if (fits) far = mid;
      else near = mid;
    }
    return { ...p, distance: far };
  };

  let width = 1;
  let height = 1;
  let overview = pose(new Vector3(0, 0, 1.2), 0, 1.0);
  let opening = pose(new Vector3(0, 0.8, -1), -0.42, 0.16);
  const focusPoses = new Map<IslandId, Pose>();
  const yawFor = (id: IslandId, wide: boolean) =>
    ({
      l: wide ? -1.3 : -0.18,
      a: wide ? 0.42 : 0.12,
      i: wide ? 1.3 : 0.2,
      you: 0.12,
    })[id];
  const frame = () => {
    const wide = width / height > 1.15;
    overview = fit(pose(centerOf(cluster), 0, 0.93), cluster, 0.9);
    opening = pose(
      overview.target.clone().setY(0.9).setZ(-0.5),
      -0.42,
      0.16,
      overview.distance * 1.02,
    );
    for (const island of islands) {
      const points = footprint(island.id);
      focusPoses.set(
        island.id,
        fit(
          pose(
            centerOf(points),
            yawFor(island.id, wide),
            island.id === "you" ? 0.62 : 0.72,
          ),
          points,
          0.78,
        ),
      );
    }
  };

  // Close enough to one landmark to watch its animals at work, from the
  // front (models face the camera's usual side) and a little above.
  const closeUp = (island: IslandId, index: number): Pose | null => {
    const item = landmarks.filter((entry) => entry.island === island)[index];
    if (!item) return null;
    const reach = Math.max(0.95, item.model.height * 0.72);
    const wide = width / height > 1.15;
    return {
      // On a tall phone stage the HUD fills the top and the lion's bubble
      // the bottom, so the landmark sits a little higher.
      target:
        wide && item.model.aim
          ? item.at.clone().add(item.model.aim)
          : item.at
              .clone()
              .setY(TOP + item.model.height * 0.42 - (wide ? 0 : 0.3)),
      yaw: item.model.yaw ?? closeYaw(island, wide),
      pitch: 0.36,
      distance: (reach / Math.sin((FOV * Math.PI) / 360)) * (wide ? 1.15 : 1.5),
    };
  };

  // --- Labels and pins (HTML over the canvas) --------------------------------
  const tagAnchors: Record<IslandId, Vector3> = {
    l: ground(33, 22, 1.5),
    a: ground(118, 20, 1.6),
    i: ground(189, 22, 1.5),
    you: ground(
      youIsland.center[0],
      youIsland.center[1] + youIsland.radius + 9,
      1.1,
    ),
  };
  const tags = Array.from(
    stage.querySelectorAll<HTMLElement>("[data-isl-tag]"),
  ).map((element) => ({
    element,
    anchor: tagAnchors[element.dataset.island as IslandId] ?? new Vector3(),
    wide: 0,
    high: 0,
    x: 0,
    y: 0,
    aside: 0, // how far down (or up) it has moved out of the way
  }));
  const PIN = 26; // across, and its foot is 8 high (islands.css)
  const pins = Array.from(
    stage.querySelectorAll<HTMLElement>("[data-isl-pin]"),
  ).map((element) => {
    const island = element.dataset.island as IslandId;
    const index = Number(element.dataset.spot);
    const item = landmarks.filter((entry) => entry.island === island)[index];
    return {
      element,
      island,
      anchor: item
        ? item.at.clone().setY(TOP + item.model.height + 0.3)
        : new Vector3(),
    };
  });
  // The names of the islands stay below the buttons at the top of the stage,
  // and above what the lion says at the bottom
  const hud = Array.from(
    stage.querySelectorAll<HTMLElement>(".isl-hud-main, .isl-hud-side"),
  );
  const lion = stage.querySelector<HTMLElement>(".isl-lion");
  let taken: { left: number; right: number; bottom: number }[] = [];
  const bar = stage.querySelector<HTMLElement>(".isl-tour");
  let said: { left: number; right: number; top: number }[] = [];
  const measure = () => {
    // From inside the wooden frame, like the names; one may stand right beside
    // a button, but keeps a little distance below it
    const frame = stage.getBoundingClientRect();
    const left = frame.left + stage.clientLeft;
    const top = frame.top + stage.clientTop;
    taken = hud
      .flatMap(({ children }) => [...children])
      .map((part) => part.getBoundingClientRect())
      .filter((box) => box.width)
      .map((box) => ({
        left: box.left - left - 2,
        right: box.right - left + 2,
        bottom: box.bottom - top + 6,
      }));
    // Where the bubble will be: it pops up a little smaller than it is
    const bubble = lion?.lastElementChild as HTMLElement | null | undefined;
    said = [];
    stage.style.setProperty("--isl-tour", `${bar?.offsetHeight ?? 0}px`);
    if (bar)
      said.push({
        left: bar.offsetLeft - 6,
        right: bar.offsetLeft + bar.offsetWidth + 6,
        top: bar.offsetTop - 6,
      });
    if (lion && bubble?.offsetWidth) {
      const from = lion.offsetLeft + bubble.offsetLeft;
      said.push({
        left: from - 6,
        right: from + bubble.offsetWidth + 6,
        top: lion.offsetTop + bubble.offsetTop - 6,
      });
    }
    for (const tag of tags) {
      tag.wide = tag.element.offsetWidth;
      tag.high = tag.element.offsetHeight;
    }
  };
  // `beyond`: how far past the sides of the stage it still counts
  const placeLabel = (
    element: HTMLElement,
    anchor: Vector3,
    beyond = width / 20,
  ) => {
    probe.copy(anchor).project(camera);
    const x = (probe.x * 0.5 + 0.5) * width;
    const y = (-probe.y * 0.5 + 0.5) * height;
    const seen = x > -beyond && x < width + beyond && Math.abs(probe.y) < 1.1;
    element.style.visibility = probe.z < 1 && seen ? "" : "hidden";
    return { x, y };
  };
  // A name near a side of the stage stays whole there, until its island is out
  const keepIn = (x: number, half: number) =>
    Math.min(
      Math.max(x, half + Math.min(x, 0)),
      width - half + Math.max(x - width, 0),
    );
  const moveLabel = (element: HTMLElement, x: number, y: number) => {
    element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  };
  // On a narrow phone long names would run into each other, so each one takes
  // the nearest free height; the last goes first, as it has the lion's words
  // right under it
  type Name = {
    tag: (typeof tags)[number];
    x: number;
    y: number;
    to: number;
    lowest: number;
    highest: number;
  };
  const settle = (names: Name[]) => {
    const set: Name[] = [];
    const nearTo = ({ tag, x }: Name) =>
      set.filter(
        (other) => (other.tag.wide + tag.wide) / 2 > Math.abs(other.x - x),
      );
    const free = (name: Name) => {
      const { y, to, lowest, highest } = name;
      const { high } = name.tag;
      const near = nearTo(name);
      // Next to each other they may touch, on top of each other they may not
      for (const gap of [3, 0]) {
        const heights = [
          to,
          ...near.flatMap((other) => [
            other.to - other.tag.high - gap,
            other.to + high + gap,
          ]),
        ].filter(
          (at) =>
            at <= lowest &&
            at >= highest &&
            near.every(
              (other) =>
                at <= other.to - other.tag.high - gap ||
                at >= other.to + high + gap,
            ),
        );
        if (heights.length)
          return heights.reduce((best, at) =>
            Math.abs(at - y) < Math.abs(best - y) ? at : best,
          );
      }
    };
    for (const name of [...names].reverse()) {
      const at = free(name);
      if (at === undefined) break;
      name.to = at;
      set.push(name);
    }
    if (set.length === names.length) return;
    // One found no room, with more space between its letters, say: all of them
    // close up under the buttons, from the top down
    set.length = 0;
    for (const name of [...names].sort((a, b) => a.y - b.y)) {
      name.to = Math.max(
        name.highest,
        ...nearTo(name).map((other) => other.to + name.tag.high),
      );
      set.push(name);
    }
  };
  // `share`: how much of the way a name moves aside in this frame
  const placeLabels = (share: number) => {
    // The pins from the front to the back, each clear of those before it
    const stood: { island: IslandId; x: number; y: number }[] = [];
    const places = pins.map(({ element, island, anchor }) => ({
      element,
      island,
      ...placeLabel(element, anchor),
    }));
    for (const pin of places.sort((a, b) => b.y - a.y)) {
      const { element, island, x } = pin;
      let { y } = pin;
      for (const other of stood)
        if (other.island === island && Math.abs(other.x - x) < PIN)
          y = Math.min(y, other.y - PIN);
      stood.push({ island, x, y });
      moveLabel(element, x, y);
      // Not half behind a button or the edge: the list has every landmark too
      const meets = ({ left, right }: { left: number; right: number }) =>
        x + PIN / 2 > left && x - PIN / 2 < right;
      element.toggleAttribute(
        "data-under",
        y < PIN + 8 ||
          !meets({ left: PIN, right: width - PIN }) ||
          taken.some((part) => meets(part) && y - PIN - 8 < part.bottom) ||
          said.some((part) => meets(part) && y > part.top),
      );
    }
    // `lowest` and `highest`: how far it may go, clear of the lion's words and
    // of the buttons
    const names = tags.map((tag) => {
      const at = placeLabel(tag.element, tag.anchor, tag.wide);
      const x = keepIn(at.x, tag.wide / 2 + 6);
      const meets = ({ left, right }: { left: number; right: number }) =>
        x + tag.wide / 2 > left && x - tag.wide / 2 < right;
      let lowest = Infinity;
      let highest = -Infinity;
      for (const part of said)
        if (meets(part)) lowest = Math.min(lowest, part.top);
      for (const part of taken)
        if (meets(part)) highest = Math.max(highest, part.bottom + tag.high);
      const to = Math.max(Math.min(at.y, lowest), highest);
      return { tag, x, y: at.y, to, lowest, highest };
    });
    if (width < 420)
      settle(
        names.filter(({ tag }) => tag.element.style.visibility !== "hidden"),
      );
    for (const { tag, x, y, to } of names) {
      tag.aside += (to - y - tag.aside) * share;
      tag.x = x;
      tag.y = y + tag.aside;
      moveLabel(tag.element, x, tag.y);
    }
  };

  // --- State ---------------------------------------------------------------------
  let focused: IslandId | null = null;
  let looked: number | null = null;
  let hovered: IslandId | null = null;
  let flight = { from: overview, start: -10 };
  let current = overview;
  let revealed = false;
  let rise = still ? 1 : 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let bouncing: { model: Model; start: number } | null = null;
  // The islands stay under water until the section is first on screen.
  let introStart = still ? -10 : Infinity;
  let lit = false;
  let shadowsDirty = true;

  // The climb starts once most of the stage is on screen (and the islands
  // are up), so the low shot and the swoop are seen whole.
  let revealStart = still ? -10 : Infinity;
  const lerpPose = (a: Pose, b: Pose, t: number): Pose => {
    let yaw = b.yaw - a.yaw;
    if (yaw > Math.PI) yaw -= Math.PI * 2;
    if (yaw < -Math.PI) yaw += Math.PI * 2;
    return {
      target: a.target.clone().lerp(b.target, t),
      yaw: a.yaw + yaw * t,
      pitch: a.pitch + (b.pitch - a.pitch) * t,
      distance: Math.exp(
        Math.log(a.distance) +
          (Math.log(b.distance) - Math.log(a.distance)) * t,
      ),
    };
  };
  const revealPose = (t: number) => {
    if (still) return overview;
    if (revealStart === Infinity && introStart !== Infinity) {
      const rect = stage.getBoundingClientRect();
      const view = window.innerHeight || 1;
      const shown =
        (Math.min(rect.bottom, view) - Math.max(rect.top, 0)) / rect.height;
      if (shown > 0.62) revealStart = Math.max(t + 0.35, introStart + 1.7);
    }
    rise = easeInOut(clamp((t - revealStart) / REVEAL, 0, 1));
    return lerpPose(opening, overview, rise);
  };

  const applyLight = (p: Palette) => {
    renderer.setClearColor(p.horizon);
    (scene.fog as Fog).color.copy(p.horizon);
    hemisphere.color.copy(p.fill);
    hemisphere.groundColor.copy(p.under);
    hemisphere.intensity = p.fillPower;
    sun.color.copy(p.sun);
    sun.intensity = p.sunPower;
    sun.position
      .copy(sun.target.position)
      .addScaledVector(p.sunAt.clone().normalize(), 32);
    skyMaterial.uniforms.uStars.value = air.night.value = p.glow;
    air.rim.value.copy(p.horizon).multiplyScalar(0.5 - p.glow * 0.2);
    for (const item of lamps)
      item.material.color.copy(item.day).lerp(item.night, p.glow);
    for (const item of halos)
      item.sprite.material.opacity =
        item.day + (item.night - item.day) * p.glow;
    blobMaterial.opacity = 0.32 - p.glow * 0.12;
  };

  // --- Play: poke, drag the view, pick animals up ---------------------------------
  // A click on an island flies there; on a landmark of the focused island it
  // flies up close and pokes it; animals, a jumping dolphin and the clouds on
  // the horizon answer a click too. Dragging the sea or an island moves the map
  // under the pointer, anywhere over the archipelago; the right button, Shift
  // or a twist of two fingers turns it. A finger that comes past from above
  // scrolls the page first: up and down belong to the map only once it has
  // been taken hold of (`grasped`). Pressing on an
  // animal and dragging, or holding it a moment, picks it up.
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const aimAt = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
  };
  type Hit =
    | { kind: "critter"; critter: Critter }
    | { kind: "dolphin"; model: Model }
    | { kind: "landmark"; index: number }
    | { kind: "balloon" }
    | { kind: "bottle"; index: number }
    | { kind: "cloud"; index: number }
    | { kind: "island"; id: IslandId; at: Vector3 };
  const shown = (root: Object3D, out: Object3D[] = []) => {
    if (!root.visible) return out;
    if (root instanceof Mesh) out.push(root);
    for (const child of root.children) shown(child, out);
    return out;
  };
  const ownerOf = (object: Object3D | undefined) => {
    for (let node = object ?? null; node; node = node.parent)
      if (node.userData.critter) return node.userData.critter as Critter;
    return null;
  };
  const cloudMeshes = clouds.map(({ cloud }, index) => {
    cloud.userData.cloud = index;
    return cloud;
  });
  // Animals first (they are small and stand in front of their landmarks),
  // then a jumping dolphin, then the nearest landmark, cloud or island.
  const hitTest = (clientX: number, clientY: number): Hit | null => {
    aimAt(clientX, clientY);
    const animals: Object3D[] = [];
    for (const critter of critters)
      if (critter !== held && critter.motion.mode !== "hop")
        shown(critter.group, animals);
    const animal = ownerOf(
      raycaster.intersectObjects(animals, false)[0]?.object,
    );
    if (animal) return { kind: "critter", critter: animal };
    for (const model of pod)
      if (
        model.group.visible &&
        raycaster.intersectObjects(shown(model.group), false).length
      )
        return { kind: "dolphin", model };
    if (
      balloon.visible &&
      raycaster.intersectObjects(shown(balloon), false).length
    )
      return { kind: "balloon" };
    const index = bottles.findIndex(
      ({ group }) =>
        group.visible && raycaster.intersectObjects(shown(group), false).length,
    );
    if (index >= 0) return { kind: "bottle", index };
    const first = raycaster.intersectObjects(
      [...proxies, ...cloudMeshes, ...pickables],
      false,
    )[0];
    if (!first) return null;
    const hit = first.object;
    if (hit.userData.landmark !== undefined)
      return { kind: "landmark", index: hit.userData.landmark as number };
    if (hit.userData.cloud !== undefined)
      return { kind: "cloud", index: hit.userData.cloud as number };
    return {
      kind: "island",
      id: hit.userData.island as IslandId,
      at: first.point,
    };
  };
  const setHover = (id: IslandId | null) => {
    if (id === hovered) return;
    hovered = id;
    for (const [key, glow] of islandGlows) glow.visible = key === id;
    if (id) stage.dataset.hover = id;
    else delete stage.dataset.hover;
    wake();
  };
  let cursor = "";
  const point = (style: string) => {
    if (style === cursor) return;
    cursor = style;
    canvas.style.cursor = style;
  };
  // The lion waits beside a landmark the visitor looks at: a little in
  // front and well to the side, so that it hides nothing.
  const comeAlong = (island: IslandId, index: number) => {
    const item = landmarks.filter((entry) => entry.island === island)[index];
    if (!item) return;
    const yaw = item.model.yaw ?? closeYaw(island, width / height > 1.15);
    const [x, y] = logo(item.at);
    let best: Spot | null = null;
    let least = Infinity;
    for (const [aside, far] of [
      [1.1, 8.6],
      [1.35, 8.6],
      [0.9, 9],
      [-1.05, 8.6],
      [-1.3, 8.6],
      [-0.85, 9],
    ]) {
      const want: Spot = [
        x + Math.sin(yaw + aside) * far,
        y + Math.cos(yaw + aside) * far,
      ];
      const spot = land3.nearest(want[0], want[1], 6);
      if (!spot) continue;
      // Not behind a tree or a lamp, as seen from the camera
      const hidden = [
        ...plants,
        ...posts.map((post) => ({
          x: wx(post[0]),
          z: wz(post[1]),
          scale: 0.6,
        })),
      ].some(({ x: px, z: pz, scale }) => {
        const dx = px - wx(spot[0]);
        const dz = pz - wz(spot[1]);
        const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        const beside = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        return ahead > 0 && ahead < 1.6 && Math.abs(beside) < 0.5 * scale;
      });
      const off =
        Math.hypot(spot[0] - want[0], spot[1] - want[1]) + (hidden ? 9 : 0);
      if (off < least - 0.5) {
        least = off;
        best = spot;
      }
    }
    if (best) walkTo(best, true);
  };
  const canPlay = () => revealed || still;
  // The name of whatever the mouse is over floats above it.
  type Named = { id: PlayId; critter?: Critter; item?: Placed };
  const plate = stage.querySelector<HTMLElement>("[data-isl-name]");
  let named: Named | null = null;
  const name = (next: Named | null) => {
    if (next?.critter !== named?.critter || next?.item !== named?.item)
      events.over(next?.id ?? null);
    named = next;
  };
  const placeName = () => {
    if (!plate || !named) return;
    const { critter, item } = named;
    if (critter) {
      critter.group.getWorldPosition(handHit);
      handHit.y += critter.reach + 0.28;
    } else if (item) handHit.copy(item.at).setY(TOP + item.model.height + 0.3);
    const { x, y } = placeLabel(plate, handHit);
    const half = plate.offsetWidth / 2 + 8;
    moveLabel(plate, clamp(x, half, width - half), Math.max(y, 74));
  };
  const hover = (clientX: number, clientY: number) => {
    const hit = canPlay() ? hitTest(clientX, clientY) : null;
    const island =
      hit?.kind === "island"
        ? hit.id
        : hit?.kind === "landmark"
          ? landmarks[hit.index].island
          : null;
    setHover(island === focused ? null : island);
    name(
      hit?.kind === "critter"
        ? { id: hit.critter.id, critter: hit.critter }
        : hit?.kind === "landmark"
          ? { id: landmarkId(landmarks[hit.index]), item: landmarks[hit.index] }
          : null,
    );
    point(
      hit?.kind === "critter"
        ? "grab"
        : hit && (hit.kind !== "island" || hit.id !== focused)
          ? "pointer"
          : canPlay()
            ? focused && hit
              ? "pointer"
              : "grab"
            : "",
    );
  };

  // Poking. The world counts the pokes (pokes in a row set off the big
  // reactions); under reduced motion nothing moves, but the words and the
  // eggs still come.
  const landmarkId = (item: Placed) =>
    `${item.island}${landmarks.filter((entry) => entry.island === item.island).indexOf(item)}` as PlayId;
  const pokes = new Map<string, number[]>();
  const inARow = (key: string, t: number, need: number, within: number) => {
    const times = pokes.get(key) ?? [];
    times.push(t);
    while (t - times[0] > within) times.shift();
    pokes.set(key, times);
    if (times.length < need) return false;
    times.length = 0;
    return true;
  };
  const specials: Partial<
    Record<PlayId, { egg: EggId; need: number; within: number }>
  > = {
    l3: { egg: "tower-fall", need: 3, within: 5 },
    a0: { egg: "star-dizzy", need: 5, within: 4 },
    i4: { egg: "director-take", need: 3, within: 5 },
  };
  const pokeLandmark = (item: Placed, t: number) => {
    const id = landmarkId(item);
    const special = specials[id];
    const big = special ? inARow(id, t, special.need, special.within) : false;
    if (!still) item.model.poke?.(t, big);
    if (item.model.rain)
      shower(item.model.rain.getWorldPosition(new Vector3()), t, false);
    events.play(id, "poke", big && special ? [special.egg] : undefined);
    wake();
  };
  let near: Critter | null = null; // the animal last touched
  const tell = () => events.hand(near && { id: near.id, held: near === held });
  const pokeCritter = (critter: Critter, t: number) => {
    if (critter.motion.mode !== "home") return;
    const { id } = critter;
    near = critter;
    tell();
    // The rabbit jumps for itself (a binky); the others hop.
    if (!still && id !== "bunny") critter.boing = t;
    // Four pets in a row is one too many for the cat and the rabbit.
    const mad = (id === "cat" || id === "bunny") && inARow(id, t, 4, 6);
    // Rabbits are liveliest at dawn and dusk.
    const glad =
      id === "bunny" &&
      !mad &&
      (daypart === "morning" || daypart === "evening");
    if (!still) critter.poke?.(t, mad ? "mad" : glad ? "glad" : undefined);
    const eggs: EggId[] =
      id === "cat"
        ? mad
          ? []
          : now.glow > 0.5
            ? ["cat-night", "cat-pet"]
            : ["cat-pet"]
        : id === "bunny"
          ? mad
            ? ["bunny-thump"]
            : glad
              ? ["bunny-dusk", "bunny-binky"]
              : ["bunny-binky"]
          : [];
    events.play(id, mad ? "mad" : "poke", eggs);
    wake();
  };
  const pokeDolphin = (model: (typeof pod)[number], t: number) => {
    model.group.userData.flip = t;
    events.play("dolphin", "poke", ["dolphin"]);
  };
  const pokeBalloon = (t: number) => {
    popBalloon(t);
    events.play("balloon", "poke", ["balloon"]);
  };
  const openBottle = (index: number, t: number) => {
    const bottle = bottles[index];
    splash(bottle.group.position, t);
    bottle.gone = t;
    // Next time in a place where none of the others is
    do bottle.at = (bottle.at + 1) % drifts.length;
    while (bottles.some((one) => one !== bottle && one.at === bottle.at));
    events.bottle();
    wake();
  };
  const pokeCloud = (index: number, t: number) => {
    const { cloud } = clouds[index];
    cloud.userData.bounce = t;
    shower(cloud.position.clone().setY(cloud.position.y - 0.8), t, true);
    events.play("cloud", "poke", ["cloud-rain"]);
    wake();
  };
  // Without a pointer: the animals of the island the camera is at, in turn;
  // from above first what is there for a moment only, then the animals on the
  // routes and a cloud.
  let round = 0;
  const pokeAround = (t: number) => {
    const leaping = pod.find(
      ({ group }) => group.visible && t - (group.userData.flip ?? -10) > 3,
    );
    if (!focused && leaping) return pokeDolphin(leaping, t);
    if (!focused && balloon.visible && drift.popped < 0) return pokeBalloon(t);
    const pets = landmarks
      .filter(({ island }) => island === focused)
      .flatMap(({ model }) => model.pets ?? []);
    const about = critters.filter(
      ({ carrier, group, id, motion }) =>
        motion.mode === "home" &&
        (id === "guide" ||
          (focused ? pets.some((pet) => pet.group === group) : carrier)),
    );
    const at = round++ % (about.length + (focused ? 0 : 1) || 1);
    if (about[at]) pokeCritter(about[at], t);
    else if (!focused) pokeCloud(0, t);
  };
  // Where the lion has been sent: a ring that closes in on the spot. Until
  // it has been sent anywhere, one beside it shows that it can be.
  const target = {
    ring: new Mesh(
      blobShape,
      new MeshBasicMaterial({
        map: art.ring.texture,
        color: c.white,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    ),
    dot: new Mesh(
      blobShape,
      new MeshBasicMaterial({
        map: art.dot.texture,
        color: c.yellow,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    ),
    born: -10,
    sent: false,
  };
  scene.add(target.ring, target.dot);
  const hint = new Vector3();
  function mark(t: number) {
    const ring = target.ring.material as MeshBasicMaterial;
    const dot = target.dot.material as MeshBasicMaterial;
    const age = t - target.born;
    const going = walk.path.length > 0 || age < 0.7;
    if (target.sent && target.born > 0 && going) {
      const u = (age * 1.5) % 1;
      target.ring.scale.setScalar(0.62 - 0.3 * u);
      ring.opacity = Math.min(1, u * 5) * (1 - u * 0.4);
      target.dot.scale.setScalar(0.17);
      dot.opacity = 0.95;
    } else if (
      !target.sent &&
      !still &&
      focused &&
      looked === null &&
      t - flight.start > FLIGHT + 0.6 &&
      !walk.path.length &&
      !walk.leap
    ) {
      const from = logo(walk.at);
      if (target.born > -5 || hint.lengthSq() === 0) {
        const to = [
          [5, 5],
          [-5, 5],
          [0, 8],
          [5, -5],
          [-5, -5],
        ].find(
          ([dx, dy]) =>
            land3.route([from[0], from[1]], [from[0] + dx, from[1] + dy])
              ?.length === 2,
        );
        hint.copy(to ? ground(from[0] + to[0], from[1] + to[1]) : walk.at);
        target.born = -10;
      }
      target.ring.position.copy(hint).setY(TOP + 0.03);
      target.dot.position.copy(target.ring.position);
      const u = (t * 0.7) % 1;
      target.ring.scale.setScalar(0.2 + 0.45 * u);
      ring.opacity = 1 - u;
      target.dot.scale.setScalar(0.17 + Math.sin(t * 5) * 0.015);
      dot.opacity = 0.9;
    } else {
      ring.opacity += (0 - ring.opacity) * 0.2;
      dot.opacity += (0 - dot.opacity) * 0.2;
      if (!target.sent) hint.setScalar(0);
    }
    target.ring.visible = ring.opacity > 0.02;
    target.dot.visible = dot.opacity > 0.02;
  }
  const send = (x: number, z: number) => {
    const to = land3.nearest(x / S + ORIGIN[0], z / S + ORIGIN[1], 14);
    if (!to || explorer.motion.mode !== "home") return false;
    walkTo(to, true);
    target.sent = true;
    target.born = clock();
    target.ring.position.copy(ground(...to)).setY(heightAt(...to) + 0.03);
    target.dot.position.copy(target.ring.position);
    if (lens.to > 1.12 || looked !== null) lens.follow = true;
    if (!walk.told) {
      walk.told = true;
      events.play("guide", "walk");
    }
    wake();
    return true;
  };
  const click = (clientX: number, clientY: number, touch: boolean) => {
    const t = clock();
    const hit = hitTest(clientX, clientY);
    if (canPlay() && hit) {
      if (hit.kind === "critter") return pokeCritter(hit.critter, t);
      if (!still && t - flight.start < FLIGHT * 0.85) return;
      if (hit.kind === "dolphin") return pokeDolphin(hit.model, t);
      if (hit.kind === "balloon") return pokeBalloon(t);
      if (hit.kind === "bottle") return openBottle(hit.index, t);
      if (hit.kind === "cloud") return pokeCloud(hit.index, t);
      if (hit.kind === "landmark" && landmarks[hit.index].island === focused) {
        const item = landmarks[hit.index];
        const index = landmarks
          .filter((entry) => entry.island === focused)
          .indexOf(item);
        if (index !== looked) events.look(index);
        pokeLandmark(item, t);
        return;
      }
    }
    // The ground of this island: the lion walks there.
    if (canPlay() && hit?.kind === "island" && hit.id === focused) {
      send(hit.at.x, hit.at.z);
      return;
    }
    // A landmark seen from afar: with a mouse, straight to it. A finger is
    // too wide for that up there, so it goes to the island first.
    if (canPlay() && hit?.kind === "landmark" && !touch) {
      const { island } = landmarks[hit.index];
      const index = landmarks
        .filter((entry) => entry.island === island)
        .indexOf(landmarks[hit.index]);
      events.pick(island, index);
      return;
    }
    const id =
      hit?.kind === "island"
        ? hit.id
        : hit?.kind === "landmark"
          ? landmarks[hit.index].island
          : null;
    if (id || focused) return events.pick(id);
    // The open sea, from above: the map comes along to there.
    const at = canPlay() && groundUnder(clientX, clientY);
    if (!at) return;
    lens.aim.copy(at).sub(current.target);
    within(lens.aim);
    ripple(at.setY(0), t, 1.2);
    wake();
  };

  // Dragging the view: offsets from the framed pose, and how fast it spins
  // on after a flick.
  const orbit = {
    yaw: 0,
    pitch: 0,
    spin: 0,
    turned: false,
    away: false,
    back: false,
  };
  const turn = (dx: number, dy: number, ms: number) => {
    const yaw = (-dx / width) * 3.4;
    orbit.yaw += yaw;
    orbit.pitch = clamp(
      orbit.pitch + (dy / height) * 1.8,
      0.1 - current.pitch,
      1.48 - current.pitch,
    );
    orbit.spin = orbit.spin * 0.4 + (ms > 0 ? yaw / (ms / 1000) : 0) * 0.6;
  };
  // A closer look: how much nearer the camera is than the framed pose, and
  // how far its aim has moved over the ground. Both ease towards `to` and
  // `aim`. `follow`: the aim goes along with the lion.
  const lens = {
    zoom: 1,
    to: 1,
    pan: new Vector3(),
    aim: new Vector3(),
    follow: false,
    in: true,
    out: false,
  };
  const NEAREST = 2.5; // world units between the camera and what it looks at
  const mostZoom = () => Math.max(1.5, Math.min(5, current.distance / NEAREST));
  const lensed = (p: Pose): Pose => {
    // Coming closer, it also comes down, to see things from the side.
    const down = smooth(clamp((lens.zoom - 1) / 2.2, 0, 1));
    // Going out from an island, it climbs to see the archipelago from above.
    const climb = smooth(clamp((1 - lens.zoom) * 1.8, 0, 1));
    return {
      target: p.target.clone().add(lens.pan),
      yaw: p.yaw,
      pitch:
        (p.pitch > 0.56 ? p.pitch + (0.56 - p.pitch) * down : p.pitch) +
        Math.max(0, overview.pitch - p.pitch) * climb,
      distance: p.distance / lens.zoom,
    };
  };
  // Out again: as far as the whole archipelago and a little sea round it.
  const leastZoom = () =>
    clamp(current.distance / (overview.distance * 1.18), 0.08, 1);
  // The aim may go anywhere over the archipelago, whichever island or landmark
  // the view was framed on.
  const [west, east, north, south] = cluster.reduce(
    ([w, e, n, so], { x, z }) => [
      Math.min(w, x),
      Math.max(e, x),
      Math.min(n, z),
      Math.max(so, z),
    ],
    [Infinity, -Infinity, Infinity, -Infinity],
  );
  const within = (aim: Vector3) => {
    const { x, z } = current.target;
    aim.set(
      clamp(aim.x, west - x, east - x),
      0,
      clamp(aim.z, north - z, south - z),
    );
  };
  // Zoom in or out, keeping what is under (x, y) where it is.
  const zoomBy = (factor: number, clientX?: number, clientY?: number) => {
    if (!canPlay()) return;
    const before = lens.to;
    const next = clamp(before * factor, leastZoom(), mostZoom());
    if (next === before) return;
    lens.to = next;
    lens.follow = false;
    glide.set(0, 0, 0);
    let at: Vector3 | null = null;
    if (clientX !== undefined && clientY !== undefined)
      at = groundUnder(clientX, clientY);
    else if (focused && looked === null && next > 1) {
      // The buttons go for the lion
      at = walk.at.clone();
      lens.follow = true;
    }
    if (at) {
      const eye = current.target.clone().add(lens.aim);
      at.y = eye.y;
      lens.aim.addScaledVector(at.sub(eye), 1 - before / next);
      within(lens.aim);
    }
    take(true);
    wake();
  };
  // Where a point of the page lies on the ground; null towards the horizon.
  const groundUnder = (clientX: number, clientY: number) => {
    aimAt(clientX, clientY);
    handPlane.constant = -TOP;
    const at = raycaster.ray.intersectPlane(handPlane, new Vector3());
    return at && at.distanceTo(camera.position) < current.distance * 4
      ? at
      : null;
  };
  // What was under the pointer stays under it. Let go in motion, the map
  // glides on (`glide`, world units per second) and comes to rest.
  const glide = new Vector3();
  const drag = (from: Point, to: Point, ms: number) => {
    const a = groundUnder(...from);
    const b = groundUnder(...to);
    if (!a || !b) return;
    const step = a.sub(b).setY(0);
    step.clampLength(0, current.distance / lens.zoom);
    lens.follow = false;
    lens.aim.copy(lens.pan).add(step);
    within(lens.aim);
    lens.pan.copy(lens.aim);
    if (ms > 0) glide.multiplyScalar(0.5).addScaledVector(step, 500 / ms);
    take(true);
    wake();
  };
  // Without dragging: the arrow keys move the map by a part of the stage.
  const nudge = (dx: number, dy: number) => {
    const { distance, yaw } = lensed(current);
    const turn = yaw + orbit.yaw;
    const by = distance * 0.12;
    lens.aim.x += (Math.cos(turn) * dx + Math.sin(turn) * dy) * by;
    lens.aim.z += (-Math.sin(turn) * dx + Math.cos(turn) * dy) * by;
    within(lens.aim);
    lens.follow = false;
    wake();
  };
  // Whose the finger is: the page's (up and down scroll it) or the map's.
  let grasped = false;
  const take = (on: boolean) => {
    if (on === grasped) return;
    grasped = on;
    canvas.style.touchAction = on ? "none" : "";
  };
  const focusLens = (dt: number, atOnce: boolean) => {
    if (lens.follow && explorer.motion.mode === "home") {
      lens.aim.copy(walk.at).sub(current.target).setY(0);
      within(lens.aim);
    }
    if (press?.mode !== "pan" && !pinch && glide.lengthSq() > 0) {
      lens.aim.addScaledVector(glide, dt);
      within(lens.aim);
      glide.multiplyScalar(Math.exp(-dt * 4.2));
      if (glide.lengthSq() < 0.0004) glide.set(0, 0, 0);
    }
    const ease = atOnce ? 1 : 1 - Math.exp(-dt * (lens.follow ? 3.4 : 11));
    lens.zoom += (lens.to - lens.zoom) * (atOnce ? 1 : 1 - Math.exp(-dt * 9));
    if (Math.abs(lens.to - lens.zoom) < 0.002) lens.zoom = lens.to;
    lens.pan.lerp(lens.aim, ease);
    const more = lens.to < mostZoom() - 0.01;
    const less = lens.to > leastZoom() + 0.01;
    if (more !== lens.in || less !== lens.out) {
      lens.in = more;
      lens.out = less;
      events.zoomed(more, less);
    }
  };

  // Every flight starts from the view as the visitor left it.
  const takeOff = () => {
    const from = lensed(current);
    flight = {
      from: {
        ...from,
        yaw: from.yaw + orbit.yaw,
        pitch: clamp(from.pitch + orbit.pitch, 0.08, 1.5),
      },
      start: clock(),
    };
    lens.zoom = lens.to = 1;
    lens.pan.setScalar(0);
    lens.aim.setScalar(0);
    lens.follow = false;
    glide.set(0, 0, 0);
    orbit.yaw = 0;
    orbit.pitch = 0;
    orbit.spin = 0;
  };

  // Picking animals up: the held one hangs from a hand that follows the
  // pointer (or the arrow keys, or goes where the stage is tapped: `carryTo`)
  // over the islands, swings as it moves and faces the camera; let
  // go, it falls (bouncing on land, splashing in the sea), sits a moment and
  // hops home: back to its landmark, or onto its route where it left off.
  const presses = new Map<Placed, number>();
  let held: Critter | null = null;
  const hanger = new Group();
  hanger.rotation.order = "YXZ";
  scene.add(hanger);
  const hand = new Vector3();
  const handPlane = new Plane(new Vector3(0, 1, 0), 0);
  const handHit = new Vector3();
  // `down`: over that place on the ground, not in front of it in the air
  const aimHand = (clientX: number, clientY: number, down = false) => {
    if (!held) return false;
    aimAt(clientX, clientY);
    const y = Math.min(TOP + held.reach + 0.35, camera.position.y - 0.6);
    handPlane.constant = down ? -TOP : -y;
    const at = raycaster.ray.intersectPlane(handPlane, handHit);
    if (!at || at.distanceTo(camera.position) > 40) return false;
    hand.set(clamp(at.x, -15, 15), y, clamp(at.z, -13, 14));
    return true;
  };
  const grip = { x: 0.5, y: 0.5 }; // where on the stage the arrow keys hold it
  const carryTo = (x: number, y: number) => {
    const rect = canvas.getBoundingClientRect();
    const to = { x: clamp(x, 0.04, 0.96), y: clamp(y, 0.04, 0.96) };
    if (aimHand(rect.left + to.x * rect.width, rect.top + to.y * rect.height))
      Object.assign(grip, to);
    wake();
  };
  const floorAt = (x: number, z: number) => {
    const ground = groundAt(x, z);
    if (ground <= 0) return 0;
    const [cx, cy] = youIsland.center;
    const id =
      Math.hypot(x / S + ORIGIN[0] - cx, z / S + ORIGIN[1] - cy) <
      youIsland.radius + 2
        ? "you"
        : nearestIsland(new Vector3(x, 0, z));
    return ground + (islandRoots.get(id)?.position.y ?? 0);
  };
  const homeOf = (critter: Critter, out: Vector3) => {
    const { carrier } = critter;
    if (carrier) {
      const u = still
        ? (carrier.offset + 0.3) % 1
        : ((((clock() - carrier.delay) / carrier.period + carrier.offset) % 1) +
            1) %
          1;
      return out.copy(carrier.curve.getPointAt(u));
    }
    return critter.parent
      ? critter.parent.localToWorld(out.copy(critter.home.position))
      : out.copy(critter.at);
  };
  const hopHome = (critter: Critter, t: number): Motion => {
    const from = critter.group.position.clone();
    const span = from.distanceTo(homeOf(critter, new Vector3()));
    return {
      mode: "hop",
      from,
      start: t,
      duration: clamp(0.45 + span * 0.07, 0.5, 1.4),
    };
  };
  const arrive = (critter: Critter, t: number) => {
    critter.motion = { mode: "home" };
    critter.boing = t;
    if (critter.carrier) critter.carrier.away = false;
    else if (critter.parent) {
      critter.parent.attach(critter.group);
      critter.group.position.copy(critter.home.position);
      critter.group.quaternion.copy(critter.home.quaternion);
      critter.group.scale.copy(critter.home.scale);
    }
    shadowsDirty = true;
  };
  const grab = (critter: Critter) => {
    const t = clock();
    if (press) press.mode = "hold";
    held = near = critter;
    tell();
    critter.motion = { mode: "held", since: t };
    if (critter.carrier) critter.carrier.away = true;
    critter.group.getWorldPosition(critter.at);
    // Hung so that it starts off where it stood.
    hanger.position.copy(critter.at);
    hanger.position.y += critter.reach;
    hanger.rotation.set(
      0,
      Math.atan2(
        camera.position.x - critter.at.x,
        camera.position.z - critter.at.z,
      ),
      0,
    );
    hanger.updateMatrixWorld();
    hanger.attach(critter.group);
    critter.group.position.set(0, -critter.hang, 0);
    critter.group.quaternion.identity();
    critter.lift?.(true, still ? 0 : t);
    critter.velocity.set(0, 0, 0);
    hand.copy(hanger.position);
    point("grabbing");
    events.play(
      critter.id,
      "lift",
      critter.id === "cat"
        ? ["cat-liquid"]
        : critter.id === "cub"
          ? ["cub-air"]
          : undefined,
    );
    wake();
  };
  // Put down by the cat, the rabbit sits next to it (not on it) and turns to
  // it, and they both light up for a while before it hops home.
  const catAt = new Vector3();
  const besideCat = (critter: Critter) => {
    const cat = critters.find((one) => one.id === "cat");
    if (!cat) return null;
    const at = critter.group.position;
    cat.group.getWorldPosition(catAt);
    const gap = Math.hypot(at.x - catAt.x, at.z - catAt.z);
    if (gap > 0.6) return null;
    if (gap < 0.42) {
      const a = gap > 0.01 ? Math.atan2(at.x - catAt.x, at.z - catAt.z) : -1.6;
      const x = catAt.x + Math.sin(a) * 0.42;
      const z = catAt.z + Math.cos(a) * 0.42;
      const floor = floorAt(x, z);
      if (floor > 0) at.set(x, floor, z);
    }
    return cat;
  };
  const landed = (critter: Critter, t: number, wet: boolean) => {
    if (wet && !still) splash(critter.group.position, t);
    if (critter === explorer) {
      if (!wet) resettle(critter.group.position);
      explorer.home.position.copy(walk.at);
      events.play("guide", wet ? "wet" : "land");
    }
    let stay = critter.kind === "sea" ? 1.6 : 0.9;
    if (critter.id === "cat")
      events.play("cat", wet ? "wet" : "land", wet ? ["cat-water"] : undefined);
    else if (critter.id === "turtle" && !wet)
      events.play("turtle", "land", ["turtle-land"]);
    else if (critter.id === "bunny") {
      const cat = wet ? null : besideCat(critter);
      if (cat && !still) {
        const at = critter.group.position;
        critter.group.rotation.y = Math.atan2(catAt.x - at.x, catAt.z - at.z);
        critter.poke?.(t);
        cat.poke?.(t);
      }
      if (cat) stay = 2.4;
      events.play(
        "bunny",
        wet ? "wet" : "land",
        cat ? ["bunny-friends"] : undefined,
      );
    }
    critter.motion =
      critter.kind === "sea" && wet
        ? hopHome(critter, t)
        : { mode: "rest", until: t + stay, wet };
    if (still) arrive(critter, t);
  };
  const letGo = () => {
    const critter = held;
    if (!critter) return;
    const t = clock();
    held = null;
    tell();
    scene.attach(critter.group);
    critter.group.position.copy(hanger.position);
    critter.group.position.y -= critter.settle;
    critter.group.rotation.set(0, hanger.rotation.y, 0);
    critter.lift?.(false, still ? 0 : t);
    critter.velocity.clampLength(0, 6);
    hanger.rotation.set(0, 0, 0);
    if (still) {
      const floor = floorAt(critter.group.position.x, critter.group.position.z);
      critter.group.position.y = floor;
      landed(critter, t, floor <= 0);
    } else
      critter.motion =
        critter.kind === "air"
          ? hopHome(critter, t)
          : { mode: "fall", wet: false };
    wake();
  };
  // The camera flies elsewhere: nothing is held on to, or in reach any more
  const moveOn = () => {
    letGo();
    near = null;
    tell();
    takeOff();
  };
  const jump = (s: number) =>
    s >= 0 && s < 0.45 ? Math.sin((s / 0.45) * Math.PI) * 0.22 : 0;
  const before = new Vector3();
  const homeAt = new Vector3();
  const tend = (t: number, dt: number) => {
    for (const critter of critters) {
      const { motion, group } = critter;
      if (motion.mode === "home") {
        const hop = jump(t - critter.boing);
        if (critter.carrier || critter === explorer) group.position.y += hop;
        else group.position.y = critter.home.position.y + hop;
        continue;
      }
      if (critter.carrier) critter.carrier.delay += dt;
      if (!critter.blob) shadowsDirty = true;
      if (motion.mode === "held") {
        before.copy(hanger.position);
        hanger.position.lerp(hand, still ? 1 : 1 - Math.exp(-dt * 16));
        if (dt > 0)
          critter.velocity.lerp(
            homeAt.subVectors(hanger.position, before).divideScalar(dt),
            0.5,
          );
        const face = Math.atan2(
          camera.position.x - hanger.position.x,
          camera.position.z - hanger.position.z,
        );
        const ahead =
          critter.velocity.x * Math.sin(face) +
          critter.velocity.z * Math.cos(face);
        const aside =
          critter.velocity.x * Math.cos(face) -
          critter.velocity.z * Math.sin(face);
        const ease = still ? 1 : 1 - Math.exp(-dt * 7);
        hanger.rotation.y = face;
        hanger.rotation.x +=
          (clamp(ahead * 0.09, -0.7, 0.7) - hanger.rotation.x) * ease;
        hanger.rotation.z +=
          (clamp(-aside * 0.09, -0.7, 0.7) +
            (still ? 0 : Math.sin(t * 11) * 0.06) -
            hanger.rotation.z) *
          ease;
        critter.carrier?.hold(t);
      } else if (motion.mode === "fall") {
        critter.velocity.y -= 16 * dt;
        group.position.addScaledVector(critter.velocity, dt);
        const floor = floorAt(group.position.x, group.position.z);
        if (group.position.y <= floor) {
          group.position.y = floor;
          const wet = floor <= 0;
          if (!wet && critter.velocity.y < -3.2)
            critter.velocity.set(
              critter.velocity.x * 0.5,
              -critter.velocity.y * 0.3,
              critter.velocity.z * 0.5,
            );
          else landed(critter, t, wet);
        }
      } else if (motion.mode === "rest") {
        if (motion.wet) group.position.y = -0.05 + Math.sin(t * 7) * 0.025;
        if (t >= motion.until) critter.motion = hopHome(critter, t);
      } else {
        const k = clamp((t - motion.start) / motion.duration, 0, 1);
        homeOf(critter, homeAt);
        const rise = 0.5 + motion.from.distanceTo(homeAt) * 0.12;
        group.position.lerpVectors(motion.from, homeAt, k);
        group.position.y += Math.sin(k * Math.PI) * rise;
        group.rotation.y = Math.atan2(
          homeAt.x - motion.from.x,
          homeAt.z - motion.from.z,
        );
        if (k === 1) arrive(critter, t);
      }
      if (critter.blob && critter.motion.mode !== "home") {
        group.getWorldPosition(before);
        const floor = floorAt(before.x, before.z);
        critter.blob.position.set(before.x, floor + 0.015, before.z);
        critter.blob.scale.setScalar(
          (critter.carrier?.size ?? 0.5) /
            (1 + Math.max(0, before.y - floor) * 0.6),
        );
        critter.blob.visible = true;
      }
    }
  };

  type Press = {
    pointer: number;
    x: number;
    y: number;
    time: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    critter: Critter | null;
    // place: a button picked it up already, and it is to go here
    mode: "press" | "turn" | "pan" | "hold" | "place";
    touch: boolean;
    // The right or the middle button turns the view instead of moving it.
    turns: boolean;
  };
  let press: Press | null = null;
  // Two fingers: apart or together zooms, a twist turns, and the view goes
  // along with them.
  const fingers = new Map<number, { x: number; y: number }>();
  type Span = { x: number; y: number; far: number; lean: number };
  let pinch: Span | null = null;
  const spanOf = (): Span => {
    const [a, b] = [...fingers.values()];
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      far: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
      lean: Math.atan2(b.y - a.y, b.x - a.x),
    };
  };
  const lift = (id: number) => {
    if (!fingers.delete(id)) return;
    if (fingers.size < 2) pinch = null;
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "touch") {
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      // A second finger: no longer a press or a turn, but a pinch.
      if (fingers.size === 2) {
        if (press?.mode === "hold") letGo();
        press = null;
        orbit.spin = 0;
        glide.set(0, 0, 0);
        pinch = spanOf();
      }
      if (fingers.size > 1) return;
    }
    if (press) return;
    const hit = canPlay() ? hitTest(event.clientX, event.clientY) : null;
    const stamp = performance.now();
    // A hand on the map stops it
    if (glide.lengthSq() > 0) {
      glide.set(0, 0, 0);
      lens.aim.copy(lens.pan);
    }
    press = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: stamp,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: stamp,
      critter:
        hit?.kind === "critter" && hit.critter.motion.mode === "home"
          ? hit.critter
          : null,
      mode: held ? "place" : "press",
      touch: event.pointerType !== "mouse",
      turns: event.pointerType === "mouse" && event.button !== 0,
    };
    if (press.turns) event.preventDefault();
    pointer.tx = 0;
    pointer.ty = 0;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone; the press ends with it.
    }
  };
  const onPointerMove = (event: PointerEvent) => {
    if (fingers.has(event.pointerId)) {
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pinch) {
        const now = spanOf();
        if (!canPlay()) return;
        zoomBy(now.far / pinch.far, now.x, now.y);
        drag([pinch.x, pinch.y], [now.x, now.y], 0);
        const lean = now.lean - pinch.lean;
        orbit.yaw += Math.atan2(Math.sin(lean), Math.cos(lean));
        pinch = now;
        return;
      }
    }
    if (press && event.pointerId === press.pointer) {
      const stamp = performance.now();
      if (
        press.mode === "press" &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6
      ) {
        // From above a finger is wider than an animal: there it moves the map
        if (press.critter && !press.turns && !(press.touch && !focused))
          grab(press.critter);
        else if (canPlay()) {
          press.mode = event.shiftKey || press.turns ? "turn" : "pan";
          setHover(null);
          name(null);
          point("grabbing");
        }
      }
      if (press.mode === "turn")
        turn(
          event.clientX - press.lastX,
          event.clientY - press.lastY,
          stamp - press.lastTime,
        );
      else if (press.mode === "pan")
        drag(
          [press.lastX, press.lastY],
          [event.clientX, event.clientY],
          Math.max(4, stamp - press.lastTime),
        );
      else if (press.mode !== "press") aimHand(event.clientX, event.clientY);
      press.lastX = event.clientX;
      press.lastY = event.clientY;
      press.lastTime = stamp;
    } else if (!press) {
      const rect = canvas.getBoundingClientRect();
      pointer.tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      if (held) aimHand(event.clientX, event.clientY);
      else if (event.pointerType === "mouse")
        hover(event.clientX, event.clientY);
    }
    wake();
  };
  const onPointerUp = (event: PointerEvent) => {
    lift(event.pointerId);
    if (!press || event.pointerId !== press.pointer) return;
    const done = press;
    press = null;
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch {
      // Released already.
    }
    const stamp = performance.now();
    if (done.mode === "hold") letGo();
    else if (done.mode === "place") {
      const under = hitTest(event.clientX, event.clientY);
      aimHand(event.clientX, event.clientY, done.touch);
      if (under?.kind === "critter") {
        // On another animal is next to it, towards the middle of the stage
        under.critter.group.getWorldPosition(handHit);
        const { y } = hand;
        const side = raycaster.ray.direction.dot(
          hand.setFromMatrixColumn(camera.matrixWorld, 0),
        );
        hand
          .multiplyScalar(side > 0 ? -0.45 : 0.45)
          .add(handHit)
          .setY(y);
      }
      hanger.position.copy(hand);
      held?.velocity.set(0, 0, 0);
      letGo();
    } else if (done.mode === "turn") {
      if (still || stamp - done.lastTime > 80) orbit.spin = 0;
    } else if (done.mode === "pan") {
      // Held still before letting go: it stays there
      if (still || stamp - done.lastTime > 80) glide.set(0, 0, 0);
      glide.clampLength(0, current.distance * 1.6);
    } else if (done.mode === "press" && !done.turns && stamp - done.time < 700)
      click(event.clientX, event.clientY, done.touch);
    point("");
    if (event.pointerType === "mouse") hover(event.clientX, event.clientY);
    wake();
  };
  // The browser took the gesture over (a scroll, say).
  const onPointerCancel = (event: PointerEvent) => {
    lift(event.pointerId);
    if (!press || event.pointerId !== press.pointer) return;
    const done = press;
    press = null;
    if (done.mode === "hold") letGo();
    orbit.spin = 0;
    glide.set(0, 0, 0);
    point("");
  };
  const onPointerLeave = () => {
    pointer.tx = 0;
    pointer.ty = 0;
    if (press) return;
    setHover(null);
    name(null);
    point("");
  };
  // A finger that lands on an animal is picking it up, not scrolling.
  const onTouchStart = (event: TouchEvent) => {
    if (!canPlay()) return;
    if (event.touches.length > 1) {
      event.preventDefault();
      return;
    }
    const touch = event.touches[0];
    if (!focused && !grasped) return;
    if (hitTest(touch.clientX, touch.clientY)?.kind === "critter")
      event.preventDefault();
  };
  const onTouchMove = (event: TouchEvent) => {
    if (event.touches.length > 1 && event.cancelable) event.preventDefault();
  };
  // A pinch on a trackpad arrives as a wheel with Ctrl; the plain wheel is
  // for the page, which scrolls on as if the islands were not there.
  const onWheel = (event: WheelEvent) => {
    const pinched = event.ctrlKey || event.metaKey;
    if (!pinched && !whole.on) return;
    event.preventDefault();
    const by = event.deltaY * (event.deltaMode === 1 ? 24 : 1);
    zoomBy(
      Math.exp(clamp(-by, -60, 60) * (pinched ? 0.0085 : 0.0045)),
      event.clientX,
      event.clientY,
    );
  };
  // Safari has its own events for that pinch.
  let gesture = 1;
  const onGesture = (event: Event) => {
    event.preventDefault();
    const { scale, clientX, clientY } = event as Event & {
      scale: number;
      clientX: number;
      clientY: number;
    };
    if (event.type === "gesturestart") gesture = 1;
    else if (!fingers.size && scale > 0) {
      zoomBy(scale / gesture, clientX, clientY);
      gesture = scale;
    }
  };
  // The right button turns the view.
  const onMenu = (event: Event) => event.preventDefault();
  const extras = [
    ["touchmove", onTouchMove],
    ["wheel", onWheel],
    ["gesturestart", onGesture],
    ["gesturechange", onGesture],
    ["contextmenu", onMenu],
  ] as [string, (event: Event) => void][];
  for (const [type, listener] of extras)
    canvas.addEventListener(type, listener, { passive: false });
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("touchstart", onTouchStart, { passive: false });

  const onLost = (event: Event) => {
    event.preventDefault();
    sleep();
    events.lost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  // --- Loop -----------------------------------------------------------------------
  let running = false;
  let raf = 0;
  const islandIds = islands.map((island) => island.id);
  const matrix = new Matrix4();
  const spin = new Quaternion();
  const size = new Vector3();
  const place3 = new Vector3();
  let lastFrame = 0;
  let planted = false;

  function draw() {
    const t = clock();
    const dt = clamp(t - lastFrame, 0, 0.05);
    lastFrame = t;
    // On hold (still.ts) time stands, and what would take its time is there
    // at once
    const atOnce = still || !moves();
    // Islands rise out of the sea one after another the first time.
    let moving = false;
    islandIds.forEach((id, k) => {
      const root = islandRoots.get(id);
      if (!root) return;
      const local = clamp((t - introStart - k * 0.24) / 1.3, 0, 1);
      const back =
        local === 1 ? 1 : 1 + 2.2 * (local - 1) ** 3 + 1.2 * (local - 1) ** 2;
      const lift = id === hovered ? 0.14 : 0;
      const before = root.userData.lift ?? 0;
      root.userData.lift = before + (lift - before) * (atOnce ? 1 : 0.15);
      root.position.y = (back - 1) * 1.6 + root.userData.lift;
      if (local < 1 || Math.abs(root.userData.lift - lift) > 0.002)
        moving = true;
    });
    if (fade.start >= 0) {
      const k = atOnce ? 1 : clamp((t - fade.start) / 1.4, 0, 1);
      blend(fade.from, fade.to, smooth(k), now);
      if (k === 1) fade.start = -1;
      shadowsDirty = true;
    }
    if (moving) shadowsDirty = true;
    applyLight(now);
    if (!atOnce) {
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
    }
    const base = focused
      ? (looked !== null && closeUp(focused, looked)) ||
        (focusPoses.get(focused) ?? overview)
      : revealPose(t);
    const k =
      atOnce && flight.start <= t
        ? 1
        : clamp((t - flight.start) / FLIGHT, 0, 1);
    current = k < 1 ? lerpPose(flight.from, base, easeInOut(k)) : base;
    if (k < 1 && !still) {
      // On the way to somewhere further off it rises over the trees.
      const far = flight.from.target.distanceTo(base.target);
      const hump = Math.sin(easeInOut(k) * Math.PI) * clamp(far / 9, 0, 1);
      current.distance *= 1 + hump * 0.35;
      current.pitch += hump * Math.max(0, 0.75 - current.pitch) * 0.5;
    }
    focusLens(dt, atOnce);
    const seen = lensed(current);
    // A flicked view spins on and slows down.
    if (press?.mode !== "turn" && orbit.spin) {
      orbit.yaw += orbit.spin * dt;
      orbit.spin *= Math.exp(-dt * 3.2);
      if (Math.abs(orbit.spin) < 0.01) orbit.spin = 0;
    }
    place({
      ...seen,
      yaw: seen.yaw + orbit.yaw + (still ? 0 : pointer.x * 0.045),
      pitch: clamp(
        seen.pitch + orbit.pitch + (still ? 0 : -pointer.y * 0.03),
        0.08,
        1.5,
      ),
    });
    const turned =
      Math.abs(Math.atan2(Math.sin(orbit.yaw), Math.cos(orbit.yaw))) > 0.35 ||
      Math.abs(orbit.pitch) > 0.2 ||
      Math.abs(lens.to - 1) > 0.05 ||
      lens.aim.length() > 0.4;
    // Far from the island it was framed on, the names of the others are back.
    const away =
      focused !== null && (lens.zoom < 0.72 || lens.pan.length() > 4.5);
    if (away !== orbit.away) {
      orbit.away = away;
      if (away) stage.dataset.away = "";
      else delete stage.dataset.away;
    }
    if (turned !== orbit.turned) {
      orbit.turned = turned;
      events.turned(turned);
    }
    // Turned right round, the name reads backwards.
    if (!focused && revealed) {
      const yaw = current.yaw + orbit.yaw;
      const facing = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)));
      if (facing > 2.5 && !orbit.back) {
        orbit.back = true;
        events.play("view", "poke", ["back-view"]);
      } else if (facing < 1.6) orbit.back = false;
    }
    // Holding an animal a moment picks it up.
    if (
      press?.mode === "press" &&
      press.critter &&
      (!press.touch || focused || grasped) &&
      performance.now() - press.time > 380
    )
      grab(press.critter);
    sky.position.copy(camera.position);
    stage.style.setProperty("--isl-rise", rise.toFixed(3));
    if (!revealed && rise > 0.97) {
      revealed = true;
      if (!still) star?.kick(t);
      events.reveal();
    }
    const time = still ? 0 : t;
    seaMaterial.uniforms.uTime.value = air.time.value = time;
    skyMaterial.uniforms.uTime.value = time;
    for (const { model } of landmarks) model.tick?.(time, camera.position);
    for (const { cloud, x, phase } of clouds) {
      cloud.position.x = x + Math.sin(time * 0.05 + phase) * 1.6;
      const bounce = t - (cloud.userData.bounce ?? -10);
      cloud.scale.setScalar(
        1 + (bounce < 0.6 ? Math.sin((bounce / 0.6) * Math.PI) * 0.15 : 0),
      );
    }
    if (moving || !planted) {
      planted = true;
      for (const { mesh, list } of plantSets) {
        list.forEach((plant, k) => {
          spin.setFromAxisAngle(up, plant.turn);
          size.setScalar(plant.scale);
          place3.set(
            plant.x,
            plant.y + (islandRoots.get(plant.island)?.position.y ?? 0),
            plant.z,
          );
          mesh.setMatrixAt(k, matrix.compose(place3, spin, size));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    afloat.forEach((boat, k) => {
      boat.position.y = -0.05 + Math.sin(time * 1.3 + k) * 0.018;
      boat.rotation.z = Math.sin(time * 0.9 + k) * 0.05;
      boat.rotation.x = Math.sin(time * 1.1 + k * 2) * 0.03;
    });
    bridges.position.y = Math.min(
      ...(["l", "a", "i"] as const).map(
        (id) => islandRoots.get(id)?.position.y ?? 0,
      ),
    );
    if (bouncing) {
      const b = clamp((t - bouncing.start) / 0.7, 0, 1);
      const hop = Math.sin(b * Math.PI) * (1 - b * 0.4);
      bouncing.model.group.scale.setScalar(1 + hop * 0.22);
      if (b === 1 && !still) bouncing = null;
    }
    const ready = still ? 1 : smooth(clamp((t - introStart - 1.6) / 0.6, 0, 1));
    for (const carrier of carriers) {
      // In a visitor's hand, or on its way back to the route.
      if (carrier.away) continue;
      const u = still
        ? (carrier.offset + 0.3) % 1
        : ((((t - carrier.delay) / carrier.period + carrier.offset) % 1) + 1) %
          1;
      const point = carrier.curve.getPointAt(u);
      const ahead = carrier.curve.getPointAt(Math.min(u + 0.01, 1));
      carrier.group.position.copy(point);
      if (u < 0.99)
        carrier.group.lookAt(
          ahead.x,
          carrier.pitch ? ahead.y : point.y,
          ahead.z,
        );
      carrier.move(time, u, carrier.last);
      carrier.last = u;
      carrier.group.scale.multiplyScalar(ready);
      carrier.group.visible = ready > 0.01;
      const floor = groundAt(point.x, point.z);
      const lifted = Math.max(0, point.y - floor);
      carrier.shadow.position.set(point.x, floor + 0.015, point.z);
      carrier.shadow.scale.setScalar(
        carrier.size * pop(u) * ready * (1 + lifted * 0.25),
      );
      carrier.shadow.visible = pop(u) * ready > 0.05;
    }
    // Left to itself it goes for a stroll around the island it is on.
    if (
      !still &&
      !focused &&
      revealed &&
      t > walk.stroll &&
      !walk.path.length
    ) {
      const here = logo(walk.at);
      const a = Math.random() * Math.PI * 2;
      const r = 5 + Math.random() * 16;
      const to = land3.nearest(
        here[0] + Math.cos(a) * r,
        here[1] + Math.sin(a) * r,
        5,
      );
      walk.stroll = t + 5 + Math.random() * 8;
      if (to && isYou(to) === isYou(here)) walkTo(to, false);
    }
    stepOn(t, dt, camera.position);
    if (explorer.motion.mode === "home") {
      guide.group.scale.setScalar(GUIDE_SCALE * ready);
      guideShadow.visible = ready > 0.05;
    }
    mark(t);
    tend(t, dt);
    flutter(time);
    float(t, dt);
    floatBottles(t, time);
    letItSnow(t, seen.target, seen.distance);
    // Dolphins.
    if (!still) {
      const local = t - leap.start;
      const [sx, sz, heading] = leap.site;
      pod.forEach((model, k) => {
        const u = (local - k * 0.28) / 1.5;
        model.group.visible = u > 0 && u < 1;
        if (!model.group.visible) return;
        const side = (k - 0.5) * 0.8;
        const along = (u - 0.5) * 3;
        const x = sx + Math.cos(heading) * along - Math.sin(heading) * side;
        const z = sz + Math.sin(heading) * along + Math.cos(heading) * side;
        const y = -0.35 + 4 * 1.25 * u * (1 - u);
        const du = 0.01;
        const nx =
          sx + Math.cos(heading) * (along + du * 3) - Math.sin(heading) * side;
        const nz =
          sz + Math.sin(heading) * (along + du * 3) + Math.cos(heading) * side;
        const ny = -0.35 + 4 * 1.25 * (u + du) * (1 - u - du);
        model.group.position.set(x, y, z);
        model.group.lookAt(nx, ny, nz);
        // Clicked mid-air: a barrel roll.
        const roll = t - (model.group.userData.flip ?? -10);
        if (roll < 0.7) model.group.rotateZ(smooth(roll / 0.7) * Math.PI * 2);
        if (model.group.userData.out === undefined && u > 0.04) {
          model.group.userData.out = true;
          splash(model.group.position, t);
        }
        if (model.group.userData.back === undefined && u > 0.9) {
          model.group.userData.back = true;
          splash(model.group.position, t);
        }
      });
      if (local > 2.2) {
        const near = !leap.near;
        const sites = near ? leapSites.channel : leapSites.open;
        leap = {
          start: t + 5 + Math.random() * 5,
          site: sites[Math.floor(Math.random() * sites.length)],
          near,
        };
        for (const model of pod) {
          delete model.group.userData.out;
          delete model.group.userData.back;
        }
      }
      for (const drop of splashes) {
        const age = t - drop.born;
        drop.sprite.visible = age < 0.9;
        if (!drop.sprite.visible) continue;
        drop.sprite.position.addScaledVector(drop.velocity, 1 / 60);
        drop.velocity.y -= 9 / 60;
        drop.sprite.scale.setScalar(0.18 * (1 - age));
        drop.sprite.material.opacity = 1 - age / 0.9;
      }
    }
    for (const rain of showers) {
      const age = t - rain.start;
      rain.points.visible = age < 3.4 && !still;
      if (!rain.points.visible) continue;
      const where = rain.points.geometry.getAttribute("position");
      const fall = Math.max(0.5, rain.from.y - rain.floor);
      rain.drops.forEach((drop, k) => {
        const life = (age * (7 / fall) + drop.phase) % 1;
        const r = drop.r * rain.reach;
        where.setXYZ(
          k,
          rain.from.x + Math.cos(drop.a) * r,
          rain.from.y - life * fall,
          rain.from.z + Math.sin(drop.a) * r,
        );
      });
      where.needsUpdate = true;
      (rain.points.material as PointsMaterial).opacity =
        0.9 * Math.min(1, age * 4, (3.4 - age) * 2);
    }
    // The party: fireworks over each island in turn.
    const show = [0.15, 0.6, 1.05, 1.5, 2, 2.6, 3.2];
    while (!still && bursts < show.length && t - partyAt >= show[bursts]) {
      const id = islandIds[bursts % islandIds.length];
      const colors = [c.yellow, c.coral, c.green, c.amber];
      burst(
        centerOf(footprint(id)).setY(3.6 + (bursts % 3) * 0.7),
        colors[bursts % colors.length],
        t,
      );
      bursts += 1;
    }
    for (const spark of sparks) {
      const age = t - spark.born;
      spark.sprite.visible = age < 1.4 && !still;
      if (!spark.sprite.visible) continue;
      spark.velocity.y -= 2.6 * dt;
      spark.sprite.position.addScaledVector(spark.velocity, dt);
      spark.sprite.scale.setScalar(0.15 + 0.85 * (1 - age / 1.4));
      spark.sprite.material.opacity = 1 - age / 1.4;
    }
    for (const item of ripples) {
      const age = t - item.born;
      item.mesh.visible = age < 1.6 && !still;
      const grow = age / 1.6;
      item.mesh.scale.setScalar(item.size * (0.3 + grow));
      (item.mesh.material as MeshBasicMaterial).opacity = (1 - grow) * 0.7;
    }
    {
      const where = flyCloud.getAttribute("position");
      const tint = flyCloud.getAttribute("color");
      fireflies.forEach((fly, k) => {
        const a = time * 0.5 + fly.phase;
        where.setXYZ(
          k,
          fly.x + Math.sin(a) * 0.5,
          TOP + 0.5 + Math.sin(a * 1.7) * 0.25,
          fly.z + Math.cos(a * 0.8) * 0.5,
        );
        const glow =
          now.glow * (0.5 + Math.sin(time * 3 + fly.phase * 5) * 0.5);
        tint.setXYZ(k, flyColor.r * glow, flyColor.g * glow, flyColor.b * glow);
      });
      where.needsUpdate = tint.needsUpdate = true;
    }
    {
      const where = sparkCloud.getAttribute("position");
      const tint = sparkCloud.getAttribute("color");
      sparkles.forEach((spark, k) => {
        const twinkle =
          Math.max(0, Math.sin(time * 1.6 + spark.phase * 3)) ** 3;
        where.setXYZ(k, spark.x, 0.08, spark.z);
        const light = (1 - now.glow) * twinkle * 0.9;
        tint.setXYZ(k, light, light, light);
      });
      where.needsUpdate = tint.needsUpdate = true;
    }
    if (shadowsDirty) {
      renderer.shadowMap.needsUpdate = true;
      shadowsDirty = false;
    }
    renderer.render(scene, camera);
    placeLabels(atOnce ? 1 : 1 - Math.exp(-dt * 9));
    placeName();
  }

  // A phone that cannot keep up draws fewer pixels instead of dropping
  // frames, and while the page is being scrolled the islands take every other
  // frame, so the scroll itself always has room.
  const pace = { last: 0, sum: 0, count: 0, skip: false };
  function sharpen() {
    renderer.setPixelRatio(
      whole.on
        ? Math.min(pixelRatio, Math.sqrt(FULL_PIXELS / (width * height))) *
            whole.share
        : pixelRatio,
    );
    renderer.setSize(width, height, false);
  }
  // Fewer pixels step by step; if even the fewest change nothing, the screen
  // itself is slow (a phone saving power): the sharp picture comes back.
  function ease(mean: number) {
    if (mean < 22 || whole.settled) return;
    whole.first ||= mean;
    if (whole.share > 0.6) whole.share = Math.max(0.6, whole.share * 0.85);
    else {
      whole.settled = true;
      if (mean > whole.first * 0.9) whole.share = 1;
    }
    sharpen();
  }
  let scrolled = -1000;
  const onScroll = () => {
    scrolled = performance.now();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  function loop() {
    raf = 0;
    if (!running || document.hidden) return;
    const start = performance.now();
    // On hold (still.ts) the picture stands, once the islands are up
    if (!moves(start)) {
      if (!revealed) introStart = revealStart = -10;
      else if (start - pace.last < 250) {
        raf = requestAnimationFrame(loop);
        return;
      }
      pace.sum = pace.count = 0;
      pace.last = start;
      draw();
      raf = requestAnimationFrame(loop);
      return;
    }
    if (small && start - scrolled < 180) {
      pace.last = 0;
      pace.skip = !pace.skip;
      if (pace.skip) {
        raf = requestAnimationFrame(loop);
        return;
      }
    } else if (pace.last && start - pace.last < 250) {
      pace.sum += start - pace.last;
      if (++pace.count === 45) {
        const mean = pace.sum / pace.count;
        if (whole.on) ease(mean);
        else if (mean > 22 && pixelRatio > 1) {
          pixelRatio = Math.max(1, pixelRatio * 0.8);
          sharpen();
        }
        pace.sum = 0;
        pace.count = 0;
      }
    }
    pace.last = start;
    draw();
    raf = requestAnimationFrame(loop);
  }
  function wake() {
    if (still) {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          draw();
        });
      return;
    }
    if (running && !raf && !document.hidden) raf = requestAnimationFrame(loop);
  }
  function sleep() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function layout() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    sharpen();
    resolution.value.set(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    frame();
    current = focused
      ? (focusPoses.get(focused) ?? overview)
      : still
        ? overview
        : current;
    shadowsDirty = true;
    draw();
  }

  const resizer = new ResizeObserver(() => layout());
  resizer.observe(canvas);
  const measurer = new ResizeObserver(() => {
    measure();
    if (still) wake();
  });
  for (const part of [...hud, ...tags.map(({ element }) => element)])
    measurer.observe(part);
  if (lion) measurer.observe(lion);
  if (bar) measurer.observe(bar);
  const onVisibility = () => (document.hidden ? sleep() : wake());
  document.addEventListener("visibilitychange", onVisibility);
  applyLight(now);
  layout();
  current = still ? overview : opening;
  flight = { from: current, start: -10 };

  // Development only: where things are on the page, for scripted checks
  // (an animal by id, "dolphin", "cloud", or a landmark like "i0").
  if (import.meta.env.DEV)
    Object.assign(window, {
      __islands: {
        find(name: string, nth = 0) {
          const [kind, id] = [name.replace(/\d+$/, ""), name];
          const target =
            critters.filter((item) => item.id === id)[nth]?.group ??
            (kind === "dolphin"
              ? pod.find((model) => model.group.visible)?.group
              : kind === "balloon"
                ? balloon.visible && balloon
                : kind === "bottle"
                  ? bottles[nth]?.group
                  : kind === "cloud"
                    ? clouds[nth]?.cloud
                    : proxies.find(
                        (proxy) =>
                          landmarkId(landmarks[proxy.userData.landmark]) === id,
                      ));
          if (!target) return null;
          target.getWorldPosition(probe);
          if (target.userData.landmark !== undefined)
            probe.y += target.scale.y * 0.4;
          else if (target.userData.critter) {
            const box = new Box3();
            for (const mesh of shown(target)) box.expandByObject(mesh);
            box.getCenter(probe);
          }
          probe.project(camera);
          const rect = canvas.getBoundingClientRect();
          return {
            x: rect.left + (probe.x * 0.5 + 0.5) * rect.width,
            y: rect.top + (-probe.y * 0.5 + 0.5) * rect.height,
          };
        },
        // Puts an animal or a landmark in the middle, that much closer.
        centre(name: string, zoom: number) {
          if (!this.find(name)) return;
          const animal = critters.find(({ id }) => id === name);
          animal?.group.getWorldPosition(probe);
          lens.aim.copy(probe).sub(current.target).setY(0);
          lens.pan.copy(lens.aim);
          lens.to = lens.zoom = zoom;
          wake();
        },
        census() {
          const list: [string, number][] = [];
          scene.traverse((object) => {
            const mesh = object as InstancedMesh;
            if (!mesh.geometry) return;
            const each =
              (mesh.geometry.index?.count ??
                mesh.geometry.getAttribute("position").count) / 3;
            list.push([
              (mesh.isInstancedMesh ? "Plants" : mesh.type) +
                (mesh.count ?? ""),
              each * (mesh.count ?? 1),
            ]);
          });
          return list.sort((a, b) => b[1] - a[1]).slice(0, 60);
        },
        draws: () => ({
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
        }),
        // Straight to a view: "all", an island ("l") or a landmark ("l0").
        view(name: string, time: Daypart = "day") {
          const at = /^(l|a|i|you)(\d)?$/.exec(name);
          focused = at ? (at[1] as IslandId) : null;
          looked = at?.[2] ? Number(at[2]) : null;
          daypart = time;
          fade = {
            from: clonePalette(looks[time]),
            to: looks[time],
            start: clock() - 2,
          };
          flight.start = -10;
          if (name === "sea") {
            focused = null;
            flight = { from: opening, start: clock() + 1e6 };
          }
          if (at && looked !== null) comeAlong(at[1] as IslandId, looked);
          else if (at) walkTo(land3.nearest(...meet[at[1] as IslandId])!, true);
          wake();
        },
        lens,
        walk,
        free,
      },
    });

  return {
    run(on) {
      running = on;
      // Come back to from elsewhere on the page, the page scrolls first again
      if (!on && !whole.on) take(false);
      if (on && introStart === Infinity) introStart = clock();
      if (on) wake();
      else sleep();
    },
    focus(id) {
      if (id === focused) return;
      if (revealStart > clock()) revealStart = clock() - REVEAL;
      moveOn();
      focused = id;
      looked = null;
      take(id !== null);
      bouncing = null;
      setHover(null);
      name(null);
      if (id) {
        const to = land3.nearest(...meet[id]);
        const here = logo(walk.at);
        const at = isYou(here) ? "you" : nearestIsland(walk.at);
        if (to && at !== id) walkTo(to, true);
      }
      wake();
    },
    light(next) {
      if (lit && next === daypart && fade.start < 0) return;
      daypart = next;
      // The first light is set at once; later changes fade over a second.
      fade = {
        from: clonePalette(lit ? now : looks[next]),
        to: looks[next],
        start: clock(),
      };
      lit = true;
      wake();
    },
    spot(index) {
      const mine = landmarks.filter((item) => item.island === focused);
      const model = index === null ? undefined : mine[index]?.model;
      if (bouncing && bouncing.model !== model)
        bouncing.model.group.scale.setScalar(1);
      bouncing = model ? { model, start: clock() } : null;
      wake();
    },
    look(index) {
      if (index === looked) return;
      moveOn();
      looked = index;
      name(null);
      if (focused && index !== null) comeAlong(focused, index);
      wake();
    },
    poke() {
      if (!canPlay()) return;
      if (!focused || looked === null) return pokeAround(clock());
      const item = landmarks.filter((entry) => entry.island === focused)[
        looked
      ];
      if (!item) return;
      // Where animals live at the landmark, every other press is for one of
      // them, in turn.
      const turn = (presses.get(item) ?? 0) + 1;
      presses.set(item, turn);
      const pets = critters.filter(
        (critter) =>
          critter.motion.mode === "home" &&
          item.model.pets?.some((one) => one.group === critter.group),
      );
      if (pets.length && turn % 2 === 0)
        pokeCritter(pets[(turn / 2 - 1) % pets.length], clock());
      else pokeLandmark(item, clock());
    },
    turn(way) {
      if (!canPlay()) return;
      if (still) orbit.yaw -= way * 0.5;
      else orbit.spin = clamp(orbit.spin - way * 1.7, -5, 5);
      wake();
    },
    hold() {
      if (held) return letGo();
      if (!near || near.motion.mode !== "home" || !canPlay()) return;
      near.group.getWorldPosition(probe);
      probe.y += near.reach;
      probe.project(camera);
      grab(near);
      carryTo(probe.x * 0.5 + 0.5, 0.5 - probe.y * 0.5);
    },
    carry(dx, dy) {
      if (held) carryTo(grip.x + dx, grip.y + dy);
    },
    zoom(way) {
      zoomBy(way > 0 ? 1.45 : 1 / 1.45);
    },
    stroll(dx, dy) {
      if (!canPlay()) return;
      if (!focused) return nudge(dx, dy);
      const turn = lensed(current).yaw + orbit.yaw;
      const from = walk.at;
      send(
        from.x + (Math.cos(turn) * dx + Math.sin(turn) * dy) * 0.7,
        from.z + (-Math.sin(turn) * dx + Math.cos(turn) * dy) * 0.7,
      );
    },
    mood(kind) {
      const t = clock();
      if (kind === "party") return this.party();
      if (kind === "cold") {
        if (t > snow.until) snow.from = t;
        snow.until = t + 9;
      } else
        critters.forEach((critter, k) => {
          if (critter.motion.mode === "home") critter.boing = t + k * 0.05;
        });
      wake();
    },
    party() {
      const t = clock();
      partyAt = t;
      bursts = 0;
      for (const item of landmarks) {
        if (!still) item.model.poke?.(t);
        if (item.model.rain)
          shower(item.model.rain.getWorldPosition(new Vector3()), t, false);
      }
      critters.forEach((critter, k) => {
        critter.boing = t + k * 0.12;
      });
      wake();
    },
    straighten() {
      takeOff();
      if (!focused) take(false);
      wake();
    },
    full(on) {
      if (on === whole.on) return;
      whole.on = on;
      pace.sum = pace.count = 0;
      layout();
    },
    destroy() {
      sleep();
      resizer.disconnect();
      measurer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
      for (const [type, listener] of extras)
        canvas.removeEventListener(type, listener);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((object) => {
        const mesh = object as Mesh;
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : mesh.material
            ? [mesh.material]
            : [];
        for (const material of materials) material.dispose();
      });
      const owned: Texture[] = [
        ramp,
        shore,
        ...Object.values(art).map((item) => item.texture),
      ];
      for (const texture of owned) texture.dispose();
      renderer.dispose();
    },
  };
}
