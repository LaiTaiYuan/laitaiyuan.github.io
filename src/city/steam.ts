import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Sphere,
  Vector3,
} from "three";
import { shared } from "./skins";

// What rises in LAI CITY: steam from pots, smoke of incense and of charcoal.
// Every source is a handful of soft puffs, moved by the shader alone.

type Source = {
  x: number;
  y: number;
  z: number;
  size: number; // of a puff once it is as big as it gets
  high: number; // how far it rises
  tint: [number, number, number];
  thick: number;
};
const PUFFS = 7;

export class Steam {
  private sources: Source[] = [];
  add(
    x: number,
    y: number,
    z: number,
    {
      size = 0.5,
      high = 1.6,
      tint = [0.9, 0.9, 0.9] as [number, number, number],
      thick = 0.3,
    } = {},
  ) {
    this.sources.push({ x, y, z, size, high, tint, thick });
  }

  build() {
    const many = this.sources.length * PUFFS;
    const sheet = new PlaneGeometry(2, 2);
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(sheet.getIndex());
    geometry.setAttribute("position", sheet.getAttribute("position"));
    const [from, way, hue] = [4, 4, 4].map(
      (width) =>
        new InstancedBufferAttribute(new Float32Array(many * width), width),
    );
    this.sources.forEach(({ x, y, z, size, high, tint, thick }, i) => {
      for (let k = 0; k < PUFFS; k++) {
        const n = i * PUFFS + k;
        from.setXYZW(n, x, y, z, (k + (i % 5) * 0.2) / PUFFS);
        way.setXYZW(n, size, high, (n * 0.618) % 1, 0);
        hue.setXYZW(n, ...tint, thick);
      }
    });
    geometry.setAttribute("from", from);
    geometry.setAttribute("way", way);
    geometry.setAttribute("hue", hue);
    geometry.instanceCount = many;
    geometry.boundingSphere = new Sphere(new Vector3(), 400);
    const { uTime, uNight, uSky, uAirSun } = shared;
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime, uNight, uSky, uAirSun },
      vertexShader: /* glsl */ `
        attribute vec4 from, way, hue;
        uniform float uTime;
        varying vec2 vAt; varying vec4 vHue;
        void main() {
          float t = fract(from.w + uTime * 0.3 / way.y);
          vec3 at = from.xyz;
          at.y += way.y * t;
          // It leans with the wind, and no two puffs go the same way
          at.xz += vec2(0.5 + 0.4 * sin(uTime * 0.4 + from.x), 0.35 * cos(uTime * 0.31 + from.z)) * way.y * 0.4 * t * t;
          at.xz += (vec2(fract(way.z * 7.0), fract(way.z * 13.0)) - 0.5) * way.x * 0.7;
          vec4 p = viewMatrix * vec4(at, 1.0);
          float a = way.z * 6.283 + uTime * (0.2 + 0.2 * way.z), c = cos(a), s = sin(a);
          // Too close or far away there is nothing to see, and nothing to paint
          float far = -p.z, show = smoothstep(0.5, 1.6, far) * smoothstep(95.0, 70.0, far);
          p.xy += mat2(c, s, -s, c) * position.xy * way.x * (0.3 + 0.7 * sqrt(t)) * step(0.001, show);
          vAt = position.xy;
          vHue = vec4(hue.rgb, hue.a * smoothstep(0.0, 0.15, t) * (1.0 - t) * (1.0 - t) * show);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight; uniform vec3 uSky[9], uAirSun;
        varying vec2 vAt; varying vec4 vHue;
        void main() {
          float r = 1.0 - dot(vAt, vAt);
          if (r <= 0.0) discard;
          vec3 light = mix(max(uSky[0] + uSky[2], 0.0) + uAirSun * 0.35, vec3(0.34, 0.27, 0.2), uNight);
          gl_FragColor = vec4(vHue.rgb * light, vHue.a * r * r);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = 6;
    return mesh;
  }
}
