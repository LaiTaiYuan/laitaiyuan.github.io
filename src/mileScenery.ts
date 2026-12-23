import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import type { IUniform, Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, dice, ease, mix } from "./worldKit";
import type { Shop } from "./worldKit";

// The country the last mile runs through (src/mileWorld.ts): a still lake
// between two mountainsides, the staff road floating over it, and one sky that
// goes from an aurora night to the sunrise at the end. Sky, water and haze all
// call the same skyColor(), so the horizon never shows a seam.

export const GAP = 20; // between two people on the road
export const ROAD_HALF = 1.55;
export const smooth = (a: number, b: number, x: number) =>
  ease(clamp((x - a) / (b - a)));

// The road, by distance travelled `s` (the world runs towards -z)
export type Route = {
  end: number;
  x(s: number): number;
  y(s: number): number;
};
export function createRoute(stops: number): Route {
  const end = (stops + 1.6) * GAP;
  return {
    end,
    // Long easy bends, straight before the sunrise
    x: (s) =>
      (2.6 * Math.sin(s * 0.043) + 1.5 * Math.sin(s * 0.019 + 0.6)) *
      (1 - smooth(end - 46, end - 6, s)),
    // Rolls a little like a melody, and lifts off the water past the end
    y: (s) =>
      0.52 +
      0.2 * Math.sin(s * 0.11) +
      (s > end ? Math.pow(s - end, 1.7) * 0.02 : 0),
  };
}

// --- One sky for everything ---------------------------------------------------
// Its colours come from the page's theme (--mile-hours in lastMile.css and
// src/themes): deep night, late night, first light and morning, each with
// zenith, middle, horizon and the light on the land.
const HOURS = [0, 0.45, 0.8, 1];
function readSky() {
  const style = getComputedStyle(document.querySelector(".mile-page")!);
  const hours = style.getPropertyValue("--mile-hours").split(",");
  return {
    keys: HOURS.map((at, i) => ({
      at,
      colors: hours[i]
        .trim()
        .split(/\s+/)
        .map((hex) => new Color(hex)),
    })),
    sun: new Color(style.getPropertyValue("--mile-sun").trim()),
  };
}

export type Air = Record<
  | "uTop"
  | "uMid"
  | "uLow"
  | "uLand"
  | "uSun"
  | "uSunTint"
  | "uAurora"
  | "uTime"
  | "uLight",
  IUniform
>;
export function createAir() {
  const { keys, sun: tint } = readSky();
  const air: Air = {
    uTop: { value: new Color() },
    uMid: { value: new Color() },
    uLow: { value: new Color() },
    uLand: { value: new Color() },
    uSun: { value: new Vector3(0, -0.1, -1) },
    uSunTint: { value: tint },
    uAurora: { value: 1 },
    uTime: { value: 0 },
    uLight: { value: new Vector3() },
  };
  const night = new Vector3(-0.55, 0.6, 0.35).normalize();
  const targets = [air.uTop, air.uMid, air.uLow, air.uLand];
  // hour: 0 deep night .. 1 the sun is up
  function set(hour: number, time: number) {
    let i = 0;
    while (i < keys.length - 2 && hour > keys[i + 1].at) i++;
    const a = keys[i];
    const b = keys[i + 1];
    const t = clamp((hour - a.at) / (b.at - a.at));
    targets.forEach((uniform, k) =>
      (uniform.value as Color).lerpColors(a.colors[k], b.colors[k], t),
    );
    air.uAurora.value = 1 - smooth(0.3, 0.72, hour);
    const sun = air.uSun.value as Vector3;
    sun.set(0, mix(-0.16, 0.045, smooth(0.72, 1, hour)), -1).normalize();
    (air.uLight.value as Vector3)
      .copy(night)
      .lerp(new Vector3(0.1, 0.42, -0.9), smooth(0.6, 1, hour))
      .normalize();
    air.uTime.value = time;
  }
  set(0, 0);
  return { air, set };
}

const SKY = /* glsl */ `
uniform vec3 uTop, uMid, uLow, uLand, uSun, uSunTint, uLight;
uniform float uAurora, uTime;
// The plain air at a height, also what haze fades into
vec3 airColor(float h) {
  vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.2, h));
  return mix(c, uTop, smoothstep(0.12, 0.7, h));
}
float curtain(float u, float h, float at, float drift) {
  float y = h - at - 0.05 * sin(u * 2.2 + drift) - 0.025 * sin(u * 5.1 - drift * 1.4);
  float rays = 0.62 + 0.38 * sin(u * 34.0 + 2.6 * sin(u * 8.0 + drift));
  return smoothstep(-0.012, 0.03, y) * exp(-max(y, 0.0) * 7.5) * rays;
}
vec3 skyColor(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = airColor(h);
  float s = max(dot(d, uSun), 0.0);
  float up = smoothstep(-0.12, 0.06, uSun.y);
  c += uSunTint * (0.16 * pow(s, 6.0) * (0.35 + up) + 0.6 * up * pow(s, 60.0));
  c += vec3(1.0, 0.86, 0.6) * up * 2.2 * smoothstep(0.9972, 0.9984, s);
  if (uAurora > 0.01 && d.z < 0.0) {
    float u = d.x / max(-d.z, 0.3);
    float t = uTime * 0.16;
    vec3 veil = vec3(0.1, 0.85, 0.6) * curtain(u, h, 0.13 + 0.08 * u, t) +
      vec3(0.42, 0.3, 0.95) * 0.75 * curtain(u * 0.8 + 1.7, h, 0.22 - 0.06 * u, 1.9 - t * 0.8);
    c += veil * uAurora * 0.5 * smoothstep(0.0, -0.4, d.z);
  }
  // Two far ranges, lower where the road meets the sun
  float a = atan(d.x, -d.z);
  float open = smoothstep(0.02, 0.55, abs(a));
  float far = (0.028 + 0.055 * open) * (1.0 + 0.45 * sin(a * 7.0 + 1.0) + 0.3 * sin(a * 17.0) + 0.12 * sin(a * 43.0));
  float close = (0.012 + 0.05 * open) * (1.0 + 0.5 * sin(a * 5.0 + 4.0) + 0.28 * sin(a * 13.0 + 2.0) + 0.1 * sin(a * 37.0));
  float mist = 1.0 - smoothstep(0.0, 0.07, h);
  c = mix(c, mix(uMid * 0.8, uLow * 0.9, 0.35 + 0.65 * mist), smoothstep(0.003, -0.001, h - far));
  c = mix(c, mix(uMid * 0.42, uLow * 0.8, 0.12 + 0.75 * mist), smoothstep(0.003, -0.001, h - close));
  return c;
}`;
// Tone and gamma as for three's own materials, then a grain finer than one
// step of colour so that the dark never bands.
const OUT = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 190.0;`;

export function createSkyDome({ coarse, keep }: Shop, air: Air) {
  const group = new Group();
  const dome = new Mesh(
    keep(new SphereGeometry(400, 24, 16)),
    keep(
      new ShaderMaterial({
        side: BackSide,
        depthTest: false,
        depthWrite: false,
        uniforms: air,
        vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec3 vDir; ${SKY} void main() { gl_FragColor = vec4(skyColor(normalize(vDir)), 1.0); ${OUT} }`,
      }),
    ),
  );
  dome.renderOrder = -10;
  const roll = dice(97);
  const count = coarse ? 700 : 1300;
  const position = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const p = new Vector3();
  for (let i = 0; i < count; i++) {
    p.set(
      roll() * 2 - 1,
      0.09 + Math.pow(roll(), 1.4) * 1.1,
      -roll() * 1.25 + 0.25,
    );
    p.normalize()
      .multiplyScalar(380)
      .toArray(position, i * 3);
    seed[i] = roll();
  }
  const geometry = keep(new BufferGeometry());
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("seed", new BufferAttribute(seed, 1));
  const uniforms = {
    uTime: air.uTime,
    uShow: { value: 1 },
    uRatio: { value: 1 },
  };
  const stars = new Points(
    geometry,
    keep(
      new ShaderMaterial({
        uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexShader: /* glsl */ `
          attribute float seed; uniform float uTime, uRatio; varying float vA;
          void main() {
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            float big = pow(seed, 7.0);
            gl_PointSize = (1.3 + big * 2.6) * uRatio;
            vA = (0.35 + 0.65 * big) * (0.72 + 0.28 * sin(uTime * (0.5 + seed * 1.6) + seed * 60.0));
          }`,
        fragmentShader: /* glsl */ `
          uniform float uShow; varying float vA;
          void main() { gl_FragColor = vec4(0.88, 0.94, 1.0, vA * uShow * smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5))); }`,
      }),
    ),
  );
  stars.renderOrder = -9;
  dome.frustumCulled = stars.frustumCulled = false;
  group.add(dome, stars);
  return { group, stars: uniforms };
}

// --- The lake -------------------------------------------------------------------
// What stands over it is drawn into `mirror` first (mileWorld.ts), upside down
// from the same camera, so a point of the water finds its reflection at its own
// place on the screen, pushed about by the ripples.
export function createWater({ keep }: Shop, air: Air, mirror: Texture) {
  const uniforms = {
    ...air,
    uMirror: { value: mirror },
    uScreen: { value: new Vector2(1, 1) },
    // Rings running out from a touch: x, z, seconds since
    uDrop: { value: new Vector3(0, 0, 99) },
  };
  const water = new Mesh(
    keep(new PlaneGeometry(900, 900).rotateX(-Math.PI / 2)),
    keep(
      new ShaderMaterial({
        uniforms,
        depthWrite: false,
        vertexShader: `varying vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMirror; uniform vec2 uScreen; uniform vec3 uDrop;
          varying vec3 vP;
          ${SKY}
          void main() {
            vec3 v = vP - cameraPosition;
            float far = length(v);
            v /= far;
            vec2 q = vP.xz;
            float t = uTime;
            vec2 g = vec2(0.8, 0.6) * cos(dot(q, vec2(0.8, 0.6)) * 1.1 + t * 0.7) +
              vec2(-0.5, 0.86) * cos(dot(q, vec2(-0.5, 0.86)) * 1.9 - t * 0.9) * 0.8 +
              vec2(0.95, -0.3) * cos(dot(q, vec2(0.95, -0.3)) * 3.7 + t * 1.3 + sin(q.y)) * 0.6 +
              vec2(0.2, 0.98) * cos(dot(q, vec2(0.2, 0.98)) * 6.3 - t * 1.7 + sin(q.x * 1.3)) * 0.4;
            g *= 0.02 / (1.0 + far * 0.03);
            vec2 to = q - uDrop.xy;
            float r = length(to);
            float ring = r - uDrop.z * 4.2;
            g += to / max(r, 0.3) * sin(ring * 3.6) * exp(-ring * ring * 0.32 - uDrop.z * 1.1) * 0.2;
            vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
            vec3 d = reflect(v, n);
            d.y = abs(d.y);
            float fresnel = 0.3 + 0.7 * pow(1.0 - clamp(dot(-v, n), 0.0, 1.0), 3.0);
            vec3 deep = uTop * 0.55 + uMid * 0.12;
            vec3 c = mix(deep, skyColor(normalize(d)), fresnel);
            vec2 uv = gl_FragCoord.xy / uScreen + vec2(g.x * 0.42, g.y * 1.5);
            float smear = 0.012 / (1.0 + far * 0.04);
            vec4 m = texture2D(uMirror, uv) * 0.4 + texture2D(uMirror, uv + vec2(0.0, smear)) * 0.3 +
              texture2D(uMirror, uv - vec2(0.0, smear)) * 0.3;
            c = c * (1.0 - clamp(m.a, 0.0, 1.0) * (0.45 + 0.5 * fresnel)) + m.rgb * (0.35 + 0.6 * fresnel);
            // Mist lies on the far water
            c = mix(c, airColor(0.015), 1.0 - exp(-far * far * 0.000028));
            gl_FragColor = vec4(c, 1.0);
            ${OUT}
          }`,
      }),
    ),
  );
  water.renderOrder = -5;
  water.frustumCulled = false;
  return { water, uniforms };
}

// --- The mountainsides, with their forests and a few lit windows --------------------
const LAND_FRAGMENT = /* glsl */ `
  varying vec3 vP, vN; varying vec3 vTint;
  ${SKY}
  void main() {
    float y = abs(vP.y);
    if (vWet < 0.0) discard;
    vec3 n = normalize(vN);
    vec3 v = vP - cameraPosition;
    float far = length(v);
    float lit = max(dot(n, uLight), 0.0);
    vec3 c = vTint * (uMid * (0.55 + 0.4 * n.y) + uLand * lit * lit * 1.25 + uLow * 0.12);
    float haze = 1.0 - exp(-pow(far * 0.0098, 1.5));
    haze = max(haze, 0.62 * exp(-y * 0.42) * smoothstep(10.0, 70.0, far));
    c = mix(c, airColor(clamp(y / far, 0.0, 1.0) * 0.8 + 0.01), haze);
    gl_FragColor = vec4(c, 1.0);
    ${OUT}
  }`.replace("varying vec3 vTint;", "varying vec3 vTint; varying float vWet;");

export async function createLand(
  { coarse, keep, breathe }: Shop,
  air: Air,
  route: Route,
) {
  const group = new Group();
  const roll = dice(41);
  // Smooth value noise on a small torus
  const N = 64;
  const grid = Float32Array.from({ length: N * N }, () => roll());
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = ease(x - ix);
    const fy = ease(y - iy);
    const g = (i: number, j: number) =>
      grid[((((iy + j) % N) + N) % N) * N + ((((ix + i) % N) + N) % N)];
    return mix(mix(g(0, 0), g(1, 0), fx), mix(g(0, 1), g(1, 1), fx), fy);
  };
  const length = route.end + 200;
  const shore = (side: number, s: number) =>
    15 +
    noise(s * 0.045 + side * 9, 3) * 13 +
    // The valley opens for the sunrise
    95 * smooth(route.end - 70, route.end + 60, s);
  const height = (side: number, s: number, u: number) => {
    const x = side * 40 + s * 0.05;
    const ridge = 1 - Math.abs(noise(x * 1.1, u * 0.055 + 7) * 2 - 1);
    // Runs out into the lake before the mesh does
    const low = smooth(route.end + 50, route.end + 150, s);
    const y =
      -0.7 +
      smooth(0, 9, u) * 1.6 +
      smooth(2, 62, u) *
        (12 + 26 * noise(x * 0.45, 20 + side)) *
        (0.45 + 0.75 * ridge) +
      noise(s * 0.32, u * 0.3 + side * 5) * 1.5 * smooth(1, 14, u);
    return mix(y, -2, low);
  };
  const material = keep(
    new ShaderMaterial({
      uniforms: air,
      vertexShader: /* glsl */ `
        attribute vec3 tint; varying vec3 vP, vN, vTint; varying float vWet;
        void main() {
          vec4 local = vec4(position, 1.0);
          vec3 n = normal;
          vTint = tint;
          #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          n = mat3(instanceMatrix) * n;
          vTint *= 0.75 + 0.5 * fract(instanceMatrix[3].x * 7.31);
          #endif
          vWet = local.y;
          vec4 p = modelMatrix * local;
          vP = p.xyz; vN = n;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: LAND_FRAGMENT,
    }),
  );
  const across = coarse ? 22 : 30;
  const along = coarse ? 130 : 190;
  const rock = new Color("#a3abc8");
  const grass = new Color("#305850");
  const c = new Color();
  for (const side of [-1, 1]) {
    const position: number[] = [];
    const tint: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= along; j++) {
      const s = -90 + (j / along) * (length + 60);
      for (let i = 0; i <= across; i++) {
        const u = Math.pow(i / across, 1.5) * 88;
        const y = height(side, s, u);
        position.push(route.x(s) * 0.4 + side * (shore(side, s) + u), y, -s);
        c.lerpColors(
          grass,
          rock,
          smooth(7, 24, y + noise(s * 0.2, u * 0.2) * 8),
        );
        tint.push(c.r, c.g, c.b);
        if (i < across && j < along) {
          const a = j * (across + 1) + i;
          const b = a + across + 1;
          if (side > 0) index.push(a, a + 1, b, a + 1, b + 1, b);
          else index.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
    const geometry = keep(new BufferGeometry());
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(position), 3),
    );
    geometry.setAttribute(
      "tint",
      new BufferAttribute(new Float32Array(tint), 3),
    );
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    group.add(new Mesh(geometry, material));
    await breathe();
  }

  const painted = (geometry: BufferGeometry, hex: string) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    const color = new Color(hex);
    const n = flat.getAttribute("position").count;
    const tint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(tint, i * 3);
    flat.setAttribute("tint", new BufferAttribute(tint, 3));
    flat.deleteAttribute("uv");
    return flat;
  };
  const weld = (parts: BufferGeometry[]) => {
    const whole = keep(mergeGeometries(parts));
    parts.forEach((part) => part.dispose());
    return whole;
  };
  const pine = weld([
    painted(
      new CylinderGeometry(0.09, 0.13, 0.7, 5).translate(0, 0.2, 0),
      "#4a3b46",
    ),
    painted(
      new ConeGeometry(0.85, 1.4, 7, 1, true).translate(0, 1.1, 0),
      "#16403f",
    ),
    painted(
      new ConeGeometry(0.66, 1.25, 7, 1, true).translate(0, 1.85, 0),
      "#1c4d49",
    ),
    painted(
      new ConeGeometry(0.44, 1.1, 7, 1, true).translate(0, 2.6, 0),
      "#255c54",
    ),
  ]);
  const spot = (min: number, max: number) => {
    const side = roll() < 0.5 ? -1 : 1;
    const s = -40 + roll() * (route.end + 90);
    const u = min + roll() * (max - min);
    return {
      side,
      s,
      x: route.x(s) * 0.4 + side * (shore(side, s) + u),
      y: height(side, s, u),
    };
  };
  const m = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  // Planted wood by wood along the road, so that only the near ones are drawn
  const planted: { s: number; matrix: Matrix4 }[] = [];
  for (let i = coarse ? 340 : 620; i > 0; i--) {
    const { x, y, s } = spot(3.5, 7 + roll() * 28);
    const size = 0.8 + roll() * 0.9;
    planted.push({
      s,
      matrix: new Matrix4().compose(
        new Vector3(x, Math.max(y, 0) - 0.15, -s),
        turn.setFromAxisAngle(up, roll() * 6.28),
        new Vector3(size, size * (0.9 + roll() * 0.5), size),
      ),
    });
  }
  planted.sort((a, b) => a.s - b.s);
  const each = Math.ceil(planted.length / 8);
  const woods = Array.from({ length: 8 }, (_, k) => {
    const part = planted.slice(k * each, (k + 1) * each);
    const trees = keep(new InstancedMesh(pine, material, part.length));
    part.forEach(({ matrix }, i) => trees.setMatrixAt(i, matrix));
    trees.frustumCulled = false;
    group.add(trees);
    return { trees, from: part[0].s, to: part[part.length - 1].s };
  });

  // Little houses near the shore; their windows are lights (createLights)
  const house = weld([
    painted(
      new CylinderGeometry(0.9, 0.9, 1.1, 4)
        .rotateY(Math.PI / 4)
        .translate(0, 0.5, 0),
      "#c9b8a6",
    ),
    painted(
      new ConeGeometry(1.15, 0.85, 4)
        .rotateY(Math.PI / 4)
        .translate(0, 1.45, 0),
      "#8a4a4a",
    ),
  ]);
  const homes = keep(new InstancedMesh(house, material, 22));
  const windows: Vector3[] = [];
  for (let i = 0; i < homes.count; i++) {
    const { x, y, s, side } = spot(3.6, 6.5);
    const at = new Vector3(x, Math.max(y, 0.2), -s);
    m.compose(at, turn.setFromAxisAngle(up, 0), new Vector3(1.1, 1.1, 1.1));
    homes.setMatrixAt(i, m);
    windows.push(new Vector3(x - side * 0.78, at.y + 0.62, -s + 0.2));
    windows.push(new Vector3(x - side * 0.3, at.y + 0.62, -s + 0.75));
  }
  homes.frustumCulled = false;
  group.add(homes);
  return { group, windows, woods };
}

// --- Small lights: buoys along the road, lit windows, motes in the air ------------
export function createLights(
  { coarse, keep }: Shop,
  air: Air,
  route: Route,
  windows: Vector3[],
) {
  const roll = dice(11);
  const position: number[] = [];
  const tint: number[] = [];
  const kind: number[] = []; // size, seed, floats (1) or stands still (0)
  const amber = new Color("#ffb84a");
  const blue = new Color("#8fd0ff");
  const put = (p: Vector3, color: Color, size: number, floats: number) => {
    position.push(p.x, p.y, p.z);
    tint.push(color.r, color.g, color.b);
    kind.push(size, roll(), floats);
  };
  const p = new Vector3();
  for (let s = -36; s < route.end; s += 5)
    for (const side of [-1, 1])
      put(
        p.set(route.x(s) + side * 2.35, 0.16, -s),
        side < 0 ? amber : blue,
        0.2,
        0,
      );
  for (const at of windows) put(at, amber, 0.36, 0);
  const motes = coarse ? 220 : 460;
  for (let i = 0; i < motes; i++) {
    const s = -30 + roll() * (route.end + 40);
    put(
      p.set(route.x(s) + (roll() - 0.5) * 19, 0.4 + roll() * 5, -s),
      roll() < 0.72 ? amber : blue,
      0.05 + roll() * 0.07,
      1,
    );
  }
  const geometry = keep(new BufferGeometry());
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3),
  );
  geometry.setAttribute("tint", new BufferAttribute(new Float32Array(tint), 3));
  geometry.setAttribute("kind", new BufferAttribute(new Float32Array(kind), 3));
  const uniforms = { uTime: air.uTime, uPixels: { value: 500 } };
  const points = new Points(
    geometry,
    keep(
      new ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexShader: /* glsl */ `
          attribute vec3 tint, kind; uniform float uTime, uPixels; varying vec4 vTint;
          void main() {
            vec3 p = position;
            float a = kind.y * 6.28;
            p += kind.z * vec3(sin(uTime * 0.23 + a) * 0.9, sin(uTime * 0.31 + a * 3.0) * 0.5, cos(uTime * 0.19 + a * 2.0) * 0.9);
            vec4 view = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * view;
            float far = -view.z;
            gl_PointSize = clamp(kind.x * 4.6 * uPixels / max(far, 0.4), 1.5, uPixels * 0.09);
            float blink = mix(0.9 + 0.1 * sin(uTime + a), 0.45 + 0.55 * sin(uTime * (0.7 + kind.y) + a * 5.0), kind.z);
            vTint = vec4(tint, max(blink, 0.0) * smoothstep(0.6, 3.0, far) * exp(-far * 0.011));
          }`,
        fragmentShader: /* glsl */ `
          varying vec4 vTint;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            float core = smoothstep(0.2, 0.06, d);
            float halo = pow(max(1.0 - d, 0.0), 3.0);
            gl_FragColor = vec4(mix(vTint.rgb, vec3(1.0, 0.96, 0.86), core * 0.7), vTint.a * (core * 0.9 + halo * 0.6));
            #include <colorspace_fragment>
          }`,
      }),
    ),
  );
  points.frustumCulled = false;
  points.renderOrder = 6;
  return { points, uniforms };
}

// --- The road: a staff of light set in dark glass --------------------------------
export function createRoad({ coarse, keep }: Shop, air: Air, route: Route) {
  const from = -70;
  const to = route.end + 74;
  const steps = coarse ? 300 : 460;
  // Across: the top face, then a rounded edge under it on both sides
  const profile = [
    [-0.9, -0.16],
    [-1, -0.06],
    [-0.985, 0],
    [-0.66, 0],
    [-0.44, 0],
    [-0.22, 0],
    [0, 0],
    [0.22, 0],
    [0.44, 0],
    [0.66, 0],
    [0.985, 0],
    [1, -0.06],
    [0.9, -0.16],
  ];
  const position: number[] = [];
  const lane: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= steps; j++) {
    // Finer where it curves up at the end
    const s = from + (1 - Math.pow(1 - j / steps, 1.35)) * (to - from);
    // Past the end the five lines open up into the sky
    const past = Math.max(0, s - route.end);
    const half = ROAD_HALF * (1 + past * 0.02 + past * past * 0.0012);
    const slope = (route.x(s + 0.5) - route.x(s - 0.5)) / 1;
    const n = Math.hypot(1, slope);
    for (const [x, y] of profile) {
      position.push(
        route.x(s) + (x * half) / n,
        route.y(s) + y,
        -s + (x * half * slope) / n,
      );
      lane.push(x, s);
    }
    if (j < steps)
      for (let i = 0; i < profile.length - 1; i++) {
        const a = j * profile.length + i;
        const b = a + profile.length;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  const geometry = keep(new BufferGeometry());
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3),
  );
  geometry.setAttribute("lane", new BufferAttribute(new Float32Array(lane), 2));
  geometry.setIndex(index);
  const uniforms = {
    ...air,
    uEnd: { value: route.end },
    uHead: { value: -40 }, // how far the guiding light has come
  };
  const road = new Mesh(
    geometry,
    keep(
      new ShaderMaterial({
        uniforms,
        transparent: true,
        side: DoubleSide,
        vertexShader: `attribute vec2 lane; varying vec2 vLane; varying vec3 vP; void main() { vLane = lane; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
        fragmentShader: /* glsl */ `
          uniform float uEnd, uHead; varying vec2 vLane; varying vec3 vP;
          ${SKY}
          // A line as wide as it is, never thinner than the screen can show
          float ink(float d, float w, float px) { return clamp((w - d) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px); }
          void main() {
            float x = vLane.x, s = vLane.y;
            float px = max(fwidth(x), 1e-4), ps = max(fwidth(s), 1e-4);
            vec3 v = vP - cameraPosition;
            float far = length(v);
            v /= far;
            float past = max(s - uEnd, 0.0);
            // Dark glass: the sky lies in it
            vec3 d = reflect(v, vec3(0.0, 1.0, 0.0));
            d.y = abs(d.y);
            float fresnel = 0.1 + 0.75 * pow(1.0 - abs(v.y), 4.0);
            vec3 c = uTop * 0.3 + airColor(d.y) * fresnel;
            float solid = 0.86 * exp(-past * 0.09);
            // Five lines, each a quarter of the way to the next
            float cell = (fract((x / 0.88 + 1.0) * 2.0 + 0.5) - 0.5) * 0.44;
            float id = floor((x / 0.88 + 1.0) * 2.0 + 0.5);
            float on = ink(abs(cell), 0.0125, px);
            float glow = exp(-abs(cell) * 26.0) * 0.3;
            // Phrases of light run ahead along the lines
            float run = fract(s * 0.021 - uTime * 0.085 + id * 0.37);
            float pulse = pow(run, 14.0) * smoothstep(1.0, 0.96, run);
            float behind = uHead - s;
            float warm = smoothstep(-3.0, 1.5, behind) * exp(-max(behind, 0.0) * 0.045);
            vec3 cool = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.9, 0.72), smoothstep(0.0, 0.25, uSun.y + 0.1));
            vec3 gold = vec3(1.0, 0.62, 0.14);
            vec3 light = mix(cool, gold, warm);
            vec3 lines = light * (on * (0.95 + pulse * 1.4 + warm * 0.6) + glow * (0.35 + pulse * 2.0 + warm * 1.3));
            // Bar lines; every fourth starts a phrase
            float bar = s / 4.0;
            float near4 = abs(fract(bar + 0.5) - 0.5) * 4.0;
            float first = step(abs(mod(floor(bar + 0.5), 4.0)), 0.5);
            float inside = step(abs(x), 0.8925);
            if (past <= 0.0) lines += light * inside * ink(near4, 0.03, ps) * (0.26 + 0.4 * first);
            // The double bar where the mile is done
            lines += gold * inside * 1.5 * (ink(abs(s - uEnd + 0.25), 0.2, ps) + ink(abs(s - uEnd + 0.85), 0.05, ps));
            // A fine lit edge
            float rim = smoothstep(0.975, 1.0, abs(x));
            lines += mix(cool, gold, warm) * rim * 0.3 * exp(-past * 0.1);
            float haze = 1.0 - exp(-pow(far * 0.0085, 1.6));
            c = mix(c, airColor(0.01), haze);
            lines *= 1.0 - haze * 0.75;
            lines *= smoothstep(72.0, 8.0, past);
            float lit = clamp(max(lines.r, max(lines.g, lines.b)), 0.0, 1.0);
            float a = max(solid, lit);
            gl_FragColor = vec4((c * solid + lines) / max(a, 0.001), a);
            ${OUT}
          }`,
      }),
    ),
  );
  road.frustumCulled = false;
  road.renderOrder = 1;
  return { road, uniforms };
}
