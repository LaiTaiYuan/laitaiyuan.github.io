import {
  AdditiveBlending,
  BufferAttribute,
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
  NormalBlending,
  Quaternion,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import type {
  Camera,
  Curve,
  Group,
  InterleavedBufferAttribute,
  IUniform,
  Ray,
  Texture,
} from "three";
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
  narrow: boolean; // the page is laid out for a phone
  // Where a point of the world is on the visitor's screen, in client pixels,
  // and how many of those one unit of the model takes there
  screen(point: Vector3): { x: number; y: number; scale: number };
};
// `say`: what the lion on the homepage has to say about it
export type Hit = { part: string; key: number; say?: string };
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
  // null: pressed with the keyboard, without a place to press
  tap?(hit: Hit | null): void;
  // What the keyboard presses this time, where there is more than one thing
  next?(): Hit | null;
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
// How far that is. Math.hypot does the same, but slowly, and leaves garbage
// behind: too much where everybody in a city asks it of everybody else
export const dist = (x: number, z: number) => Math.sqrt(x * x + z * z);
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

// A country's own way of drawing (src/worlds): the colour everything fades
// into, the light, paints that take the place of the brand's, and `finish`,
// the last word on every surface (a woodcut, a mosaic, a comic…).
export type Look = {
  bright?: boolean; // a page of daylight: light is painted over it, not added
  fog: string;
  key?: Triple; // the softbox, the sky, what the floor sends back, the edge
  sky?: Triple;
  ground?: Triple;
  rim?: Triple;
  dye?: Readonly<Record<string, string>>;
  // GLSL: vec3 finish(vec3 color, vec3 tint, float key, float edge, float box,
  // vec3 n, vec3 v), with vP and vO, the point and the normal in the model's
  // own space, and everything in NOISE
  finish?: string;
};
type Triple = readonly [number, number, number];
const NIGHT = "#08163d";
let look: Look = { fog: NIGHT };
const clock = { value: 0 };
const dot = { value: 1 }; // device pixels per CSS pixel, for what is printed
// Before anything is built; it lasts as long as the page
export function dress(next: Look) {
  look = next;
  for (const [name, value] of [
    ["uKey", next.key],
    ["uSky", next.sky],
    ["uGround", next.ground],
    ["uRim", next.rim],
  ] as const)
    if (value) light[name].value.set(...value);
}
export const dressed = () => look;
export function wind(time: number, ratio: number) {
  clock.value = time;
  dot.value = ratio;
}

export const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { float n = hash(p); return vec2(n, hash(p + n + 7.1)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
  return s;
}
// Distance to the nearest edge between tiles, and which tile it is
vec3 tiles(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float a = 9.0, b = 9.0; vec2 id = i;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + 0.1 + hash2(i + g) * 0.8 - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; id = i + g; } else if (d < b) b = d;
  }
  return vec3(sqrt(b) - sqrt(a), id);
}
// A pen line where a surface turns away: round things have one, a flat one seen
// from low down does not
float outline(float edge, vec3 n, float from, float to) {
  return smoothstep(from, to, edge) * smoothstep(0.0, 0.006, length(fwidth(n)));
}
// The side of a box that a point would be printed on
vec2 flatten(vec3 p, vec3 n) {
  vec3 a = abs(n);
  return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy;
}
`;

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
#ifdef FINISH
varying vec3 vP, vO;
#endif
varying vec3 vTint, vN, vView;
varying vec2 vCoat;
void main() {
  vec3 p = position;
  vec3 n = normal;
  #ifdef FINISH
  vP = p;
  vO = n;
  #endif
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
#ifdef FINISH
uniform float uClock, uDot;
varying vec3 vP, vO;
#endif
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
#ifdef FINISH
/* finish */
#endif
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
  #ifdef FINISH
  vec3 done = finish(color, tint, key, edge, box, n, v);
  #ifdef PICTURE
  done = mix(color, done, 0.35);
  #endif
  color = done;
  #endif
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
  face?: boolean; // the lion's: a country's `finish` can leave it clean (FACE)
};
export type Toy = ShaderMaterial & {
  uniforms: Record<string, IUniform>;
};
export function toy(options: ToyOptions = {}): Toy {
  const { pops, wave, lamps = 0, twoSided, picture, face } = options;
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: look.finish
      ? FRAGMENT.replace("/* finish */", NOISE + look.finish)
      : FRAGMENT,
    side: twoSided ? DoubleSide : FrontSide,
    defines: {
      ...(look.finish ? { FINISH: 1 } : {}),
      ...(pops ? { POPS: 1 } : {}),
      ...(wave ? { WAVE: 1 } : {}),
      ...(lamps ? { LAMPS: lamps } : {}),
      ...(twoSided ? { TWO_SIDED: 1 } : {}),
      ...(picture ? { PICTURE: 1 } : {}),
      ...(face && look.finish ? { FACE: 1 } : {}),
    },
    uniforms: {
      ...light,
      ...(look.finish ? { uClock: clock, uDot: dot } : {}),
      uFog: { value: new Color(look.fog) },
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
    blending: look.bright ? NormalBlending : AdditiveBlending,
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

export const dye = (hex: string) => look.dye?.[hex] ?? hex;
const byte = (hex: string) => {
  const n = parseInt(dye(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// A row of numbers that grows. A town is made of millions of them: kept this way
// they are ready for the graphics chip, and none has to be put into a box first
class Row<T extends Float32Array | Uint8Array | Uint32Array> {
  length = 0;
  constructor(private all: T) {}
  // Room for so many more, to be written from `length` on
  grow(more: number) {
    const from = this.length;
    this.length += more;
    if (this.length > this.all.length) {
      const wider = new (this.all.constructor as new (size: number) => T)(
        Math.max(this.length, this.all.length * 2),
      );
      wider.set(this.all);
      this.all = wider;
    }
    return [this.all, from] as const;
  }
  done() {
    return this.all.slice(0, this.length) as T;
  }
}

// The first `n` numbers of every point, as they are meant: they may have been
// stored as bytes
const plain = (
  list: BufferAttribute | InterleavedBufferAttribute,
  n: number,
) => {
  if (list.itemSize === n && list.array instanceof Float32Array)
    if (!("isInterleavedBufferAttribute" in list)) return list.array;
  const all = new Float32Array(list.count * n);
  for (let i = 0; i < all.length; i++)
    all[i] = list.getComponent(Math.floor(i / n), i % n);
  return all;
};

// Collects painted primitives and welds them into one geometry.
export class Clay {
  private position = new Row(new Float32Array(768));
  private normal = new Row(new Float32Array(768));
  private uv = new Row(new Float32Array(512));
  private tint = new Row(new Uint8Array(1024));
  private glow = new Row(new Uint8Array(256));
  private pops = new Row(new Float32Array(1024));
  private index = new Row(new Uint32Array(1024));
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
    const { position: at, normal: way, uv: map } = geometry.attributes;
    const { count } = at;
    const [spots, ways] = [plain(at, 3), plain(way, 3)];
    const flat = map && plain(map, 2);
    const base = this.position.length / 3;
    const a = byte(tint);
    const b = to ? byte(to) : a;
    const shine = Math.round(gloss * 255);
    const self = Math.round(glow * 255);
    const [position, p] = this.position.grow(count * 3);
    const [normal, n] = this.normal.grow(count * 3);
    for (let i = 0; i < count * 3; i++) {
      position[p + i] = spots[i];
      normal[n + i] = ways[i];
    }
    const [uv, u] = this.uv.grow(count * 2);
    if (flat) for (let i = 0; i < count * 2; i++) uv[u + i] = flat[i];
    const [colour, c] = this.tint.grow(count * 4);
    const [glows, g] = this.glow.grow(count);
    const [pops, o] = this.pops.grow(count * 4);
    for (let i = 0; i < count; i++) {
      const t = to && flat ? clamp(flat[i * 2 + 1]) : 0;
      for (let k = 0; k < 3; k++) colour[c + i * 4 + k] = mix(a[k], b[k], t);
      colour[c + i * 4 + 3] = shine;
      glows[g + i] = self;
      for (let k = 0; k < 4; k++) pops[o + i * 4 + k] = this.pivot[k];
    }
    const faces = geometry.getIndex()?.array;
    const corners = faces?.length ?? count;
    const [index, f] = this.index.grow(corners);
    for (let i = 0; i < corners; i++)
      index[f + i] = base + (faces ? faces[i] : i);
    geometry.dispose();
    return this;
  }

  build(options: { pops?: boolean; uv?: boolean } = {}) {
    const geometry = new BufferGeometry();
    const set = (
      name: string,
      row: Row<Float32Array | Uint8Array>,
      n: number,
    ) =>
      geometry.setAttribute(
        name,
        new BufferAttribute(row.done(), n, name === "tint" || name === "glow"),
      );
    set("position", this.position, 3);
    set("normal", this.normal, 3);
    set("tint", this.tint, 4);
    set("glow", this.glow, 1);
    if (options.uv) set("uv", this.uv, 2);
    if (options.pops) set("pop", this.pops, 4);
    const index = this.index.done();
    const small = this.position.length / 3 < 65536;
    return geometry.setIndex(
      new BufferAttribute(small ? new Uint16Array(index) : index, 1),
    );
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
