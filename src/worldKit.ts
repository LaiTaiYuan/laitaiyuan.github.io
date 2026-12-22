import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  FrontSide,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Uint8BufferAttribute,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import type { Camera, Curve, Group, IUniform, Ray, Texture } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

// What every 3D thing on the homepage is made of (src/universeWorld.ts): one
// lacquered-toy shader and a builder that welds painted primitives into a
// single mesh per moving part. Colour, gloss and self-light live on the
// vertices, so a whole desk is one draw call with one small program, with no
// shadow maps, environment maps or post-processing: that is what keeps
// scrolling smooth on phones.

// What the world hands to a model while it is built: `keep` for everything
// that must be released with the world, `breathe` between chunks of work so a
// finger that is already scrolling never waits for the whole of it.
export type Shop = {
  coarse: boolean;
  keep<T extends { dispose(): void }>(item: T): T;
  breathe(): Promise<void>;
};
// And to a model that is downloaded: `wait` while its files arrive, so that
// others get built meanwhile, and `upload` for a large picture that should
// reach the graphics chip in between, not inside the first frame that shows it.
export type Depot = Shop & {
  wait<T>(arrival: Promise<T>): Promise<T>;
  upload(texture: Texture): Promise<void>;
};
export type Frame = {
  time: number;
  dt: number;
  p: number; // 0 in the middle of the screen, ±0.5 at its edges
  camera: Camera;
  // Where the visitor points, -1..1 across the screen (0 without a pointer)
  lean: { x: number; y: number };
  // The pointer over this model, as a ray into the world
  pointer: Ray | null;
  // Device pixels one unit takes at a distance of one unit
  pixels: number;
  // Where a point of the world is on the visitor's screen, in client pixels,
  // and how many of those one unit of the model takes there
  screen(point: Vector3): { x: number; y: number; scale: number };
};
export type Hit = { part: string; key: number };
// A 3D thing standing on a box of the page (src/universeWorld.ts places it,
// turns it and passes on the taps).
export type Model = {
  group: Group;
  // The size, in the model's own units, that fills the box
  span: number;
  tall?: number;
  // How it stands at rest, and how far a finger may turn it (all the way
  // round when left out)
  pitch?: number;
  yaw?: number;
  reach?: number;
  // Larger than its box on a phone, where it may run off the edges
  zoom?: number;
  // Takes a drag for itself instead of being turned by it: gets how far and
  // how fast it went, as angles, and returns where it holds it (null: turn me)
  glide?(turn: number, speed: number, dt: number, held: boolean): number | null;
  // What a ray hits, in world space; without it the whole box is the model
  find?(ray: Ray): Hit | null;
  // null: pressed with the keyboard
  tap?(hit: Hit | null): void;
  // Comes on: the first time it is on screen, or with `again` every time
  enter?(): void;
  again?: boolean;
  tick(frame: Frame): void;
};

export const TAU = Math.PI * 2;
// For pictures whose colours are numbers to a shader: to be read as they are
export const RAW = {
  colorSpaceConversion: "none",
  premultiplyAlpha: "none",
} as const;
export const clamp = (v: number, lo = 0, hi = 1) =>
  Math.max(lo, Math.min(hi, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t * (3 - 2 * t);
// 0 → 1 with a bounce, for things that pop into place
export const pop = (t: number) =>
  t <= 0 ? 0 : 1 - Math.exp(-7 * t) * Math.cos(11 * t);
// The same numbers every visit: scattered, not random
export const dice = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

// --- Shader -----------------------------------------------------------------
// Light is fixed to the viewer, like a product photo: a warm softbox above
// left, a cool sky, brand blue catching the far edge. Colours are squared on
// the way in and rooted on the way out (gamma 2, close enough to sRGB).
const light = {
  uKeyDir: { value: new Vector3(-0.46, 0.72, 0.62).normalize() },
  uKey: { value: new Vector3(1.06, 1, 0.9) },
  uSky: { value: new Vector3(0.5, 0.58, 0.78) },
  uGround: { value: new Vector3(0.1, 0.13, 0.3) },
  uRimDir: { value: new Vector3(0.9, 0.12, -0.42).normalize() },
  uRim: { value: new Vector3(0.12, 0.5, 1.25) },
};

const VERTEX = /* glsl */ `
attribute vec4 tint;
attribute float glow;
#ifdef POPS
attribute vec4 pop;
uniform float uPop, uHitAge, uSway, uSwayTime;
uniform vec4 uHit;
#endif
#ifdef WAVE
uniform vec3 uWave;
uniform float uTide;
#endif
#ifdef PICTURE
varying vec2 vUv;
#endif
varying vec3 vTint, vN, vView;
varying vec2 vCoat;
void main() {
  vec3 p = position;
  vec3 n = normal;
  #ifdef POPS
  float t = max(uPop - pop.w, 0.0);
  p = pop.xyz + (p - pop.xyz) * (1.0 - exp(-7.0 * t) * cos(11.0 * t));
  // Whatever stands around a touched spot wobbles like jelly
  p += (p - uHit.xyz) * smoothstep(uHit.w, 0.0, distance(p, uHit.xyz)) * 0.4 *
    exp(-5.0 * uHitAge) * sin(20.0 * uHitAge);
  p.xz += vec2(sin(uSwayTime * 1.7 + p.y * 1.4 + p.z), cos(uSwayTime * 1.3 + p.x)) *
    uSway * min(distance(p, pop.xyz), 2.6);
  #endif
  float shine = glow;
  #ifdef WAVE
  // A ring of height running outwards from a touch, over a slow swell
  vec2 stand = instanceMatrix[3].xz;
  float ring = distance(stand, uWave.xy) - uWave.z * 11.0;
  float crest = exp(-ring * ring * 0.3) * exp(-uWave.z * 0.9);
  float swell = sin(uTide * 1.4 + stand.x * 0.5 - stand.y * 0.35);
  p.y *= 1.0 + (crest * 1.1 + swell * 0.07) / max(length(instanceMatrix[1].xyz), 0.35);
  shine = max(shine, crest * 0.8);
  #endif
  #ifdef USE_INSTANCING
  p = (instanceMatrix * vec4(p, 1.0)).xyz;
  n = mat3(instanceMatrix) * n;
  #endif
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  vN = normalMatrix * n;
  vView = -view.xyz;
  vTint = tint.rgb * tint.rgb;
  #ifdef USE_INSTANCING_COLOR
  vTint *= instanceColor;
  #endif
  vCoat = vec2(tint.a, shine);
  #ifdef PICTURE
  vUv = uv;
  #endif
  gl_Position = projectionMatrix * view;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uKeyDir, uKey, uSky, uGround, uRimDir, uRim, uFog;
uniform float uDim, uFlash;
#ifdef LAMPS
uniform vec4 uLamps[LAMPS];
uniform vec3 uLampTint[LAMPS];
#endif
#ifdef PICTURE
uniform sampler2D map;
varying vec2 vUv;
#endif
varying vec3 vTint, vN, vView;
varying vec2 vCoat;
void main() {
  vec3 n = normalize(vN);
  #ifdef TWO_SIDED
  if (!gl_FrontFacing) n = -n;
  #endif
  vec3 v = normalize(vView);
  vec3 tint = vTint;
  #ifdef PICTURE
  vec3 ink = texture2D(map, vUv).rgb;
  tint *= ink * ink;
  #endif
  float edge = 1.0 - clamp(dot(n, v), 0.0, 1.0);
  float key = clamp(dot(n, uKeyDir) * 0.66 + 0.34, 0.0, 1.0);
  vec3 lit = mix(uGround, uSky, n.y * 0.5 + 0.5) + uKey * key * key;
  #ifdef LAMPS
  for (int i = 0; i < LAMPS; i++) {
    vec3 to = uLamps[i].xyz + vView;
    float far = length(to);
    float near = clamp(1.0 - far / uLamps[i].w, 0.0, 1.0);
    lit += uLampTint[i] * near * near * clamp(dot(n, to / far) * 0.75 + 0.25, 0.0, 1.0);
  }
  #endif
  vec3 color = tint * lit;
  vec3 r = reflect(-v, n);
  float box = smoothstep(0.88, 0.95, dot(r, uKeyDir));
  color += vCoat.x * (box * 0.62 + edge * edge * edge * 0.3 * uSky);
  color += uRim * edge * edge * smoothstep(0.0, 0.9, dot(n, uRimDir));
  color = mix(color, tint * 1.3, vCoat.y);
  color += uFlash * tint;
  color = mix(color, uFog, uDim);
  gl_FragColor = vec4(sqrt(color), 1.0);
}`;

export type ToyOptions = {
  // Parts pop in one after another (see Clay.from), wobble where they are
  // touched and, with uSway, move in the breeze
  pops?: boolean;
  wave?: boolean; // fields of instances that ripple: uWave (x, z, seconds since)
  lamps?: number; // point lights that belong to the model
  twoSided?: boolean;
  picture?: Texture;
};
export type Toy = ShaderMaterial & {
  uniforms: Record<string, IUniform>;
};
const FOG = new Color("#08163d");
export function toy(options: ToyOptions = {}): Toy {
  const { pops, wave, lamps = 0, twoSided, picture } = options;
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: twoSided ? DoubleSide : FrontSide,
    defines: {
      ...(pops ? { POPS: 1 } : {}),
      ...(wave ? { WAVE: 1 } : {}),
      ...(lamps ? { LAMPS: lamps } : {}),
      ...(twoSided ? { TWO_SIDED: 1 } : {}),
      ...(picture ? { PICTURE: 1 } : {}),
    },
    uniforms: {
      ...light,
      uFog: { value: FOG },
      uDim: { value: 0 },
      uFlash: { value: 0 },
      ...(pops
        ? {
            uPop: { value: 99 },
            uHit: { value: new Vector4(0, 0, 0, 1) },
            uHitAge: { value: 99 },
            uSway: { value: 0 },
            uSwayTime: { value: 0 },
          }
        : {}),
      ...(wave
        ? { uWave: { value: new Vector3(0, 0, 99) }, uTide: { value: 0 } }
        : {}),
      ...(lamps
        ? {
            uLamps: {
              value: Array.from({ length: lamps }, () => new Vector4()),
            },
            uLampTint: {
              value: Array.from({ length: lamps }, () => new Vector3()),
            },
          }
        : {}),
      ...(picture ? { map: { value: picture } } : {}),
    },
  }) as Toy;
}

// Light you can see: beams, halos and floors, added on top of what is behind.
// `shape` is GLSL that returns brightness from vUv.
export function beam(
  color: string,
  shape: string,
  extra: Record<string, IUniform> = {},
) {
  const names = Object.keys(extra)
    .map((name) => `uniform float ${name};`)
    .join(" ");
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: new Color(color).convertLinearToSRGB() },
      uPower: { value: 1 },
      ...extra,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vFacing;
      void main() {
        vUv = uv;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vFacing = abs(dot(normalize(normalMatrix * normal), normalize(view.xyz)));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uPower; ${names}
      varying vec2 vUv; varying float vFacing;
      float glow() { ${shape} }
      void main() { gl_FragColor = vec4(uColor, clamp(glow(), 0.0, 1.0) * uPower); }`,
  });
}

// --- Building ---------------------------------------------------------------
export type Coat = {
  tint: string;
  to?: string; // fades to this colour along the part
  gloss?: number;
  glow?: number;
};

export const at = (
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = sx,
  sz = sx,
) =>
  new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(sx, sy, sz),
  );
export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);

const byte = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// Collects painted primitives and welds them into one geometry.
export class Clay {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private tint: number[] = [];
  private glow: number[] = [];
  private pops: number[] = [];
  private index: number[] = [];
  private pivot: [number, number, number, number] = [0, 0, 0, 0];

  // What follows pops up out of this point, `delay` seconds into the entrance.
  from(x: number, y: number, z: number, delay: number) {
    this.pivot = [x, y, z, delay];
    return this;
  }

  add(geometry: BufferGeometry, coat: Coat | string, place?: Matrix4) {
    const {
      tint,
      to,
      gloss = 0.5,
      glow = 0,
    }: Coat = typeof coat === "string" ? { tint: coat } : coat;
    if (place) geometry.applyMatrix4(place);
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const uv = geometry.getAttribute("uv");
    const base = this.position.length / 3;
    const a = byte(tint);
    const b = to ? byte(to) : a;
    const shine = Math.round(gloss * 255);
    const self = Math.round(glow * 255);
    for (let i = 0; i < position.count; i++) {
      this.position.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      const u = uv ? uv.getX(i) : 0;
      const v = uv ? uv.getY(i) : 0;
      this.uv.push(u, v);
      const t = to ? clamp(v) : 0;
      this.tint.push(
        mix(a[0], b[0], t),
        mix(a[1], b[1], t),
        mix(a[2], b[2], t),
        shine,
      );
      this.glow.push(self);
      this.pops.push(...this.pivot);
    }
    const index = geometry.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i++)
      this.index.push(base + (index ? index.getX(i) : i));
    geometry.dispose();
    return this;
  }

  build(options: { pops?: boolean; uv?: boolean } = {}) {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.position, 3),
    );
    geometry.setAttribute("normal", new Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute("tint", new Uint8BufferAttribute(this.tint, 4, true));
    geometry.setAttribute("glow", new Uint8BufferAttribute(this.glow, 1, true));
    if (options.uv)
      geometry.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    if (options.pops)
      geometry.setAttribute("pop", new Float32BufferAttribute(this.pops, 4));
    geometry.setIndex(this.index);
    return geometry;
  }
}

// --- Primitives -------------------------------------------------------------
export const ball = (sx: number, sy = sx, sz = sx, w = 18, h = 13) =>
  new SphereGeometry(1, w, h).scale(sx, sy, sz);

export const box = (w: number, h: number, d: number, r = 0.05, detail = 1) =>
  new RoundedBoxGeometry(w, h, d, detail, Math.min(r, w / 2, h / 2, d / 2));

export const lathe = (
  profile: readonly (readonly [number, number])[],
  sides = 24,
) =>
  new LatheGeometry(
    profile.map(([x, y]) => new Vector2(x, y)),
    sides,
  );

// A closed round rod standing on y = 0
export const drum = (r: number, h: number, sides = 24, bevel = 0.03) => {
  const b = Math.min(bevel, r / 2, h / 2);
  return lathe(
    [
      [0, 0],
      [r - b, 0],
      [r, b],
      [r, h - b],
      [r - b, h],
      [0, h],
    ],
    sides,
  );
};

const UP = new Vector3(0, 1, 0);
// From a to b with round ends, thick or thin at either: arms, legs, bars
export function limb(a: Vector3, b: Vector3, ra: number, rb = ra, sides = 14) {
  const length = a.distanceTo(b);
  const cap = sides > 8 ? 4 : 2;
  const profile: Vector2[] = [];
  for (let i = 0; i <= cap; i++) {
    const t = (i / cap - 1) * (Math.PI / 2);
    profile.push(new Vector2(Math.max(0, Math.cos(t) * ra), Math.sin(t) * ra));
  }
  for (let i = 0; i <= cap; i++) {
    const t = (i / cap) * (Math.PI / 2);
    profile.push(
      new Vector2(Math.max(0, Math.cos(t) * rb), length + Math.sin(t) * rb),
    );
  }
  return new LatheGeometry(profile, sides).applyMatrix4(
    new Matrix4().compose(
      a,
      new Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()),
      new Vector3(1, 1, 1),
    ),
  );
}

// A tube along a curve whose thickness changes on the way: tails, tufts,
// cables, stems. `up` keeps a flattened one (flat < 1) facing one way.
export function sweep(
  curve: Curve<Vector3>,
  radius: (t: number) => number,
  steps: number,
  sides: number,
  flat = 1,
  up?: Vector3,
) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const length = curve.getLength();
  const frames = up ? null : curve.computeFrenetFrames(steps, false);
  const n = new Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPointAt(t);
    const along = curve.getTangentAt(t);
    const N = frames
      ? frames.normals[i]
      : up!.clone().addScaledVector(along, -up!.dot(along)).normalize();
    const B = frames ? frames.binormals[i] : along.clone().cross(N).normalize();
    const r = radius(t);
    const slope =
      (radius(Math.min(1, t + 0.02)) - radius(Math.max(0, t - 0.02))) /
      (0.04 * length);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      position.push(
        p.x + (N.x * s * flat + B.x * c) * r,
        p.y + (N.y * s * flat + B.y * c) * r,
        p.z + (N.z * s * flat + B.z * c) * r,
      );
      n.set(0, 0, 0)
        .addScaledVector(N, s)
        .addScaledVector(B, c * flat)
        .addScaledVector(along, -slope * flat)
        .normalize();
      normal.push(n.x, n.y, n.z);
      uv.push(j / sides, t);
    }
  }
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// --- Flat shapes with thickness ---------------------------------------------
export function roundedRect(w: number, h: number, r: number) {
  const shape = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}
export function polygon(points: readonly (readonly [number, number])[]) {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return shape;
}
// The amber four-point star from the LAI mark, radius 1
export function starShape(pinch = 0) {
  const shape = new Shape();
  shape.moveTo(0, 1);
  shape.quadraticCurveTo(pinch, pinch, 1, 0);
  shape.quadraticCurveTo(pinch, -pinch, 0, -1);
  shape.quadraticCurveTo(-pinch, -pinch, -1, 0);
  shape.quadraticCurveTo(-pinch, pinch, 0, 1);
  return shape;
}
// Stands in the xy-plane, facing +z, centred on z = 0; curved sides are smooth
export function plate(shape: Shape, depth: number, bevel = 0.02, curve = 8) {
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: curve,
  }).translate(0, 0, -depth / 2);
  const smooth = toCreasedNormals(geometry, 0.7);
  if (smooth !== geometry) geometry.dispose();
  return smooth;
}

// Two beamed eighth notes, about two units tall
export function eighthNotes(tint = "#ffc21a", glow = 0.4) {
  const coat: Coat = { tint, gloss: 0.9, glow };
  return new Clay()
    .add(ball(0.42, 0.3, 0.2, 14, 10), coat, at(-0.36, -0.7, 0, 0, 0, 0.3))
    .add(ball(0.42, 0.3, 0.2, 14, 10), coat, at(0.64, -0.5, 0, 0, 0, 0.3))
    .add(limb(v3(0, -0.62, 0), v3(0, 0.62, 0), 0.08, 0.08, 8), coat)
    .add(limb(v3(1, -0.42, 0), v3(1, 0.82, 0), 0.08, 0.08, 8), coat)
    .add(limb(v3(0, 0.62, 0), v3(1, 0.82, 0), 0.16, 0.16, 8), coat);
}

// --- Pictures ---------------------------------------------------------------
export function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
  raw = false,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  if (!raw) texture.colorSpace = SRGBColorSpace;
  return texture;
}

// --- Things that fly off when something is touched --------------------------
// `count` copies of one small thing, thrown a few at a time: they rise, tumble
// and shrink away. Nothing is drawn while none of them is in the air.
export type Flock = {
  mesh: InstancedMesh;
  throw(
    from: Vector3,
    amount: number,
    options: { speed: number; up: number; size: number; long: number },
  ): void;
  tick(dt: number, pull: number): void;
};
export function flock(
  { keep }: Pick<Shop, "keep">,
  geometry: BufferGeometry,
  material: ShaderMaterial,
  count: number,
): Flock {
  const mesh = keep(new InstancedMesh(keep(geometry), material, count));
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const bits = Array.from({ length: count }, () => ({
    life: 0,
    long: 1,
    size: 0,
    turn: 0,
    at: new Vector3(),
    go: new Vector3(),
    axis: new Vector3(0, 1, 0),
  }));
  let next = 0;
  const m = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3();
  return {
    mesh,
    throw(from, amount, { speed, up, size, long }) {
      for (let k = 0; k < amount; k++) {
        const bit = bits[next++ % count];
        const a = Math.random() * TAU;
        const out = speed * (0.4 + Math.random());
        bit.life = bit.long = long * (0.75 + Math.random() * 0.5);
        bit.size = size * (0.7 + Math.random() * 0.6);
        bit.turn = (Math.random() - 0.5) * 8;
        bit.at.copy(from);
        bit.go.set(
          Math.cos(a) * out,
          up * (0.6 + Math.random() * 0.8),
          Math.sin(a) * out + speed * 0.3,
        );
        bit.axis.set(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
      }
      mesh.visible = true;
    },
    tick(dt, pull) {
      if (!mesh.visible) return;
      let any = false;
      bits.forEach((bit, i) => {
        if (bit.life > 0) {
          any = true;
          bit.life -= dt;
          bit.go.y += pull * dt;
          bit.at.addScaledVector(bit.go, dt);
        }
        const t = clamp(bit.life / bit.long);
        const grow = Math.min(1, (1 - t) * 8) * Math.min(1, t * 3);
        q.setFromAxisAngle(bit.axis, (bit.long - bit.life) * bit.turn);
        mesh.setMatrixAt(i, m.compose(bit.at, q, s.setScalar(bit.size * grow)));
      });
      mesh.visible = any;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
