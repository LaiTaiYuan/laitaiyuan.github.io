import {
  BackSide,
  Color,
  DirectionalLight,
  FogExp2,
  Mesh,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import type { WebGLRenderer, WebGLRenderTarget } from "three";
import { clamp, mix } from "../worldKit";
import { shared } from "./skins";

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
  set(hour: number): void;
  dispose(): void;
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
      uniform float uStars, uTime, uDisc;
      void main() {
        vec3 d = normalize(vWay);
        float h = max(d.y, 0.0);
        float s = max(dot(d, uWay), 0.0);
        float beside = max(dot(normalize(d.xz + 1e-4), normalize(uWay.xz)), 0.0);
        vec3 low = mix(uLow, uMiddle, 0.55 * (1.0 - beside * beside));
        vec3 c = mix(low, uMiddle, smoothstep(0.0, 0.26, h));
        c = mix(c, uZenith, smoothstep(0.1, 0.75, h));
        c += uSun * (0.32 * pow(s, 9.0) + 0.9 * pow(s, 160.0)) * (1.0 - uStars * 0.7);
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
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(1, 32, 20), material);
  dome.frustumCulled = false;
  dome.renderOrder = 5; // after what hides it
  scene.add(dome);
  const sun = new DirectionalLight();
  scene.add(sun, sun.target);
  scene.fog = new FogExp2("#000", 0.0021);
  // What shiny things reflect: the same sky, without the disc of the sun
  const studio = new Scene();
  const mirror = new Mesh(dome.geometry, material);
  mirror.scale.setScalar(50);
  mirror.frustumCulled = false;
  studio.add(mirror);
  const maker = new PMREMGenerator(renderer);
  let around: WebGLRenderTarget | null = null;
  let drawn = -9;
  const one = new Color();
  const two = new Color();
  const heaven: Heaven = {
    sun,
    dome,
    hour: 0,
    set(hour) {
      heaven.hour = hour = clamp(hour, 0, 3);
      const i = Math.min(2, Math.floor(hour));
      const t = hour - i;
      const a = hours[i];
      const b = hours[i + 1];
      const blend = (
        to: Color,
        key: "zenith" | "middle" | "low" | "cloud" | "sun",
      ) => to.copy(one.set(a[key])).lerp(two.set(b[key]), t);
      blend(uniforms.uZenith.value, "zenith");
      blend(uniforms.uMiddle.value, "middle");
      blend(uniforms.uLow.value, "low");
      blend(uniforms.uCloud.value, "cloud");
      (scene.fog as FogExp2).color.copy(one.set(a.fog)).lerp(two.set(b.fog), t);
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
      uniforms.uWay.value
        .set(east, high, now && now.high > 0.5 ? -0.5 : 0.24)
        .normalize();
      uniforms.uSun.value
        .copy(sun.color)
        .multiplyScalar(now ? Math.abs(1 - 2 * t) : 1);
      sun.userData.way = uniforms.uWay.value;
      if (Math.abs(hour - drawn) > 0.04 || (hour !== drawn && hour % 1 === 0)) {
        drawn = hour;
        uniforms.uDisc.value = 0;
        const next = maker.fromScene(studio, 0, 0.1, 100);
        uniforms.uDisc.value = 1;
        scene.environment = next.texture;
        around?.dispose();
        around = next;
      }
    },
    dispose() {
      around?.dispose();
      maker.dispose();
      material.dispose();
      dome.geometry.dispose();
    },
  };
  return heaven;
}
