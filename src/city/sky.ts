import {
  BackSide,
  Color,
  CubeUVReflectionMapping,
  DirectionalLight,
  FogExp2,
  HalfFloatType,
  Mesh,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderTarget,
} from "three";
import type { Texture, WebGLRenderer } from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { clamp, mix } from "../worldKit";
import { bright, shared } from "./skins";

// One long evening and the morning after it: 0 a golden afternoon, 1 sunset,
// 2 night, 3 sunrise. The story moves this clock; sun, sky, fog, lamps and
// what is reflected everywhere follow.
type Hour = {
  zenith: string;
  middle: string;
  low: string;
  fog: string;
  sun: string;
  power: number;
  east: number;
  high: number; // where the light stands
  night: number;
  ambient: number;
  cloud: string;
};
const hours: Hour[] = [
  {
    zenith: "#2f68b4",
    middle: "#86aed2",
    low: "#f8d2a0",
    fog: "#d9bfa2",
    sun: "#ffc98a",
    power: 4.6,
    east: -1,
    high: 0.36,
    night: 0,
    ambient: 0.85,
    cloud: "#fff0dc",
  },
  {
    zenith: "#2c3b86",
    middle: "#c0638f",
    low: "#ff9a4e",
    fog: "#c98077",
    sun: "#ff8240",
    power: 3.9,
    east: -1,
    high: 0.14,
    night: 0.62,
    ambient: 0.8,
    cloud: "#ff9d86",
  },
  {
    zenith: "#050a20",
    middle: "#131d46",
    low: "#3b3f6e",
    fog: "#1a2040",
    sun: "#93aeea",
    power: 1.5,
    east: 0.5,
    high: 0.9,
    night: 1,
    ambient: 1.7,
    cloud: "#2b355e",
  },
  {
    zenith: "#3a62a8",
    middle: "#d39cb4",
    low: "#ffca8c",
    fog: "#dcb3a2",
    sun: "#ffb070",
    power: 4.2,
    east: 1,
    high: 0.16,
    night: 0.25,
    ambient: 0.9,
    cloud: "#ffd2b8",
  },
];

export type Heaven = {
  sun: DirectionalLight;
  dome: Mesh;
  hour: number;
  glare: Color; // what the brightest things of the hour are tinted with
  set(hour: number): void;
  dispose(): void;
};

// Directions spread evenly over a ball, and how much of the sky is cloud
const ways = Array.from({ length: 160 }, (_, k) => {
  const y = 1 - (k + 0.5) / 80;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(k * 2.39996) * r, y, Math.sin(k * 2.39996) * r];
});
const CLOUDY = 0.05;
const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function makeSky(scene: Scene, renderer: WebGLRenderer): Heaven {
  const uniforms = {
    uTime: shared.uTime,
    uNoise: shared.uNoise,
    uZenith: { value: new Color() },
    uMiddle: { value: new Color() },
    uLow: { value: new Color() },
    uSun: { value: new Color() },
    uCloud: { value: new Color() },
    uWay: { value: new Vector3() },
    uStars: { value: 0 },
    uDisc: { value: 1 },
    uGlare: shared.uGlare,
  };
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWay;
      void main() {
        vWay = position;
        vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWay;
      uniform sampler2D uNoise;
      uniform vec3 uZenith, uMiddle, uLow, uSun, uCloud, uWay;
      uniform float uStars, uTime, uDisc, uGlare;
      void main() {
        vec3 d = normalize(vWay);
        float h = max(d.y, 0.0);
        float s = max(dot(d, uWay), 0.0);
        float beside = max(dot(normalize(d.xz + 1e-4), normalize(uWay.xz)), 0.0);
        vec3 low = mix(uLow, uMiddle, 0.55 * (1.0 - beside * beside));
        vec3 c = mix(low, uMiddle, smoothstep(0.0, 0.26, h));
        c = mix(c, uZenith, smoothstep(0.1, 0.75, h));
        c += uSun * (0.32 * pow(s, 9.0) + 0.9 * pow(s, 160.0) + 1.3 * uGlare * uDisc * pow(s, 320.0)) * (1.0 - uStars * 0.7);
        if (uStars > 0.1 && d.y > 0.02) {
          vec2 q = d.xz / (0.4 + d.y) * 1.6;
          float star = texture2D(uNoise, q).a;
          c += vec3(0.8, 0.88, 1.0) * smoothstep(0.93, 1.0, star) * uStars * smoothstep(0.02, 0.3, h) * 1.6;
        }
        // Two layers of cloud, lit from where the sun is
        if (d.y > 0.0) {
          vec2 q = d.xz / (d.y + 0.16);
          vec2 drift = vec2(uTime * 0.0012, uTime * 0.0005);
          float a = texture2D(uNoise, q * vec2(0.055, 0.12) + drift).r * 0.62 + texture2D(uNoise, q * 0.16 + drift * 1.7).g * 0.38;
          float b = texture2D(uNoise, (q + uWay.xz * 0.35) * vec2(0.055, 0.12) + drift).r * 0.62 + texture2D(uNoise, (q + uWay.xz * 0.35) * 0.16 + drift * 1.7).g * 0.38;
          float dense = smoothstep(0.5, 0.78, a) * smoothstep(0.0, 0.16, d.y);
          float bright = clamp(0.62 + (a - b) * 4.0, 0.15, 1.5);
          vec3 cloud = mix(uMiddle * 0.7, uCloud * 1.12, bright) + uSun * pow(s, 5.0) * 0.5 * (1.0 - uStars);
          c = mix(c, cloud, dense * 0.82);
        }
        float disc = smoothstep(0.99925, 0.9996, dot(d, uWay));
        c += uSun * disc * uDisc * mix(22.0, 3.0, uStars);
        if (d.y < 0.0) c = mix(c, uLow * 0.5, min(-d.y * 3.0, 1.0));
        gl_FragColor.rgb = c;
        ${bright("c")}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(1, 32, 20), material);
  dome.frustumCulled = false;
  dome.renderOrder = 5; // after what hides it
  dome.layers.enable(1); // the wet street mirrors it (see add in town.ts)
  scene.add(dome);
  const sun = new DirectionalLight();
  sun.layers.enable(1);
  scene.add(sun, sun.target);
  scene.fog = new FogExp2("#000", 0.0021);
  // What shiny things reflect: the same sky, without the disc of the sun
  const studio = new Scene();
  const mirror = new Mesh(dome.geometry, material);
  mirror.scale.setScalar(50);
  mirror.frustumCulled = false;
  studio.add(mirror);
  // It is worked out once for each of the hours, before the game begins: on the
  // way from one to the next, they are laid over each other
  let skies: WebGLRenderTarget[] = [];
  let around: WebGLRenderTarget | null = null;
  const blend = new FullScreenQuad(
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uFrom: { value: null as Texture | null },
        uTo: { value: null as Texture | null },
        uShare: { value: 0 },
      },
      vertexShader:
        "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D uFrom, uTo; uniform float uShare;
        void main() {
          ivec2 at = ivec2(gl_FragCoord.xy);
          gl_FragColor = mix(texelFetch(uFrom, at, 0), texelFetch(uTo, at, 0), uShare);
        }`,
    }),
  );
  const reflect = (hour: number) => {
    if (!skies.length) {
      const maker = new PMREMGenerator(renderer);
      uniforms.uDisc.value = 0;
      skies = hours.map((_, i) => {
        paint(i);
        return maker.fromScene(studio, 0, 0.1, 100, { size: 128 });
      });
      uniforms.uDisc.value = 1;
      maker.dispose();
      const { width, height } = skies[0];
      around = new WebGLRenderTarget(width, height, {
        type: HalfFloatType,
        depthBuffer: false,
      });
      around.texture.mapping = CubeUVReflectionMapping;
      scene.environment = around.texture;
    }
    const i = Math.min(2, Math.floor(hour));
    const { uFrom, uTo, uShare } = (blend.material as ShaderMaterial).uniforms;
    uFrom.value = skies[i].texture;
    uTo.value = skies[i + 1].texture;
    uShare.value = hour - i;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(around);
    blend.render(renderer);
    renderer.setRenderTarget(before);
  };
  // The same sky once more, in numbers: what it sends down from each side, as
  // nine colours (spherical harmonics, dulled the way a rough surface does it).
  // Its clouds are laid evenly over it
  const skylight = (power: number) => {
    const { uZenith, uMiddle, uLow, uSun, uCloud, uWay, uStars } = uniforms;
    const [way, stars] = [uWay.value, uStars.value];
    const flat = Math.hypot(way.x, way.z);
    const sums = new Float32Array(27);
    const c = [0, 0, 0];
    const over = (share: number, color: (k: 0 | 1 | 2) => number) => {
      for (const k of [0, 1, 2] as const) c[k] = mix(c[k], color(k), share);
    };
    const rgb = (color: Color) => color.toArray();
    const [zenith, middle, low, sun, cloud] = [
      uZenith,
      uMiddle,
      uLow,
      uSun,
      uCloud,
    ].map(({ value }) => rgb(value));
    for (const [x, y, z] of ways) {
      const s = Math.max(0, x * way.x + y * way.y + z * way.z);
      const beside = Math.max(
        0,
        (x * way.x + z * way.z) / (Math.hypot(x, z) * flat),
      );
      over(1, (k) => mix(low[k], middle[k], 0.55 * (1 - beside * beside)));
      over(smooth(0, 0.26, y), (k) => middle[k]);
      over(smooth(0.1, 0.75, y), (k) => zenith[k]);
      const halo = (0.32 * s ** 9 + 0.9 * s ** 160) * (1 - stars * 0.7);
      over(1, (k) => c[k] + sun[k] * halo);
      over(
        CLOUDY * smooth(0, 0.16, y),
        (k) =>
          mix(middle[k] * 0.7, cloud[k] * 1.12, 0.62) +
          sun[k] * s ** 5 * 0.5 * (1 - stars),
      );
      over(clamp(-y * 3), (k) => low[k] * 0.5);
      const shape = [
        1,
        2 * x,
        2 * y,
        2 * z,
        3.75 * x * y,
        3.75 * y * z,
        3.75 * z * x,
        0.9375 * (x * x - z * z),
        0.3125 * (3 * y * y - 1),
      ];
      shape.forEach((share, i) => {
        for (const k of [0, 1, 2]) sums[i * 3 + k] += share * c[k];
      });
    }
    shared.uSky.value.forEach((color, i) =>
      color.fromArray(sums, i * 3).multiplyScalar(power / ways.length),
    );
  };
  const one = new Color();
  const two = new Color();
  const glare = new Color();
  const paint = (hour: number) => {
    const i = Math.min(2, Math.floor(hour));
    const t = hour - i;
    const a = hours[i];
    const b = hours[i + 1];
    const mixed = (
      to: Color,
      key: "zenith" | "middle" | "low" | "cloud" | "fog",
    ) => to.copy(one.set(a[key])).lerp(two.set(b[key]), t);
    mixed(uniforms.uZenith.value, "zenith");
    mixed(uniforms.uMiddle.value, "middle");
    mixed(uniforms.uLow.value, "low");
    mixed(uniforms.uCloud.value, "cloud");
    mixed((scene.fog as FogExp2).color, "fog");
    const night = mix(a.night, b.night, t);
    shared.uNight.value = night;
    uniforms.uStars.value = clamp(night * 2.5 - 1.5);
    scene.environmentIntensity = mix(a.ambient, b.ambient, t);
    // The sun goes under before the moon comes up
    const swap = a.high > 0.5 || b.high > 0.5;
    const now = !swap ? null : t < 0.5 ? a : b;
    const power = now
      ? now.power * Math.abs(1 - 2 * t)
      : mix(a.power, b.power, t);
    const high = now ? now.high : mix(a.high, b.high, t);
    const east = now ? now.east : mix(a.east, b.east, t);
    sun.color.set(now?.sun ?? a.sun);
    if (!now) sun.color.lerp(two.set(b.sun), t);
    sun.intensity = power;
    // At night these are the lamps, and not the moon
    glare.copy(sun.color).lerp(one.set("#ffe9c8"), uniforms.uStars.value);
    uniforms.uWay.value
      .set(east, high, now && now.high > 0.5 ? -0.5 : 0.24)
      .normalize();
    uniforms.uSun.value
      .copy(sun.color)
      .multiplyScalar(now ? Math.abs(1 - 2 * t) : 1);
    sun.userData.way = uniforms.uWay.value;
    skylight(scene.environmentIntensity);
  };
  const heaven: Heaven = {
    sun,
    dome,
    glare,
    hour: 0,
    set(hour) {
      heaven.hour = hour = clamp(hour, 0, 3);
      reflect(hour);
      paint(hour);
    },
    dispose() {
      around?.dispose();
      for (const one of skies) one.dispose();
      blend.material.dispose();
      blend.dispose();
      material.dispose();
      dome.geometry.dispose();
    },
  };
  return heaven;
}
