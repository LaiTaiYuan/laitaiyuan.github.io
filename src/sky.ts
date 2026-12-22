import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineSegments,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
} from "three";
import { TAU } from "./worldKit";
import type { Shop } from "./worldKit";

// What is behind everything on the homepage: a night sky whose colour follows
// the page, and stars that fly past as it scrolls. All of it moves in the
// shaders; per frame the CPU only sets a handful of numbers.

const FIELD = 5200;

export type Sky = {
  group: Group;
  // Light in the corners of the sky, eased towards by the caller
  tints: [Color, Color];
  tick(state: {
    time: number;
    travel: number; // how far the page has flown, px
    stretch: number; // length of the streaks, px
    ratio: number; // device pixels per CSS pixel
    width: number;
    height: number;
    offset: number; // px the dot screen has scrolled
  }): void;
};

export function createSky({ coarse, keep }: Shop): Sky {
  const group = new Group();

  const backdrop = keep(
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uA: { value: new Color("#0a47d8").convertLinearToSRGB() },
        uB: { value: new Color("#0b5a8a").convertLinearToSRGB() },
        uSize: { value: new Vector2(1, 1) },
        uRatio: { value: 1 },
        uOffset: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: `void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA, uB; uniform vec2 uSize; uniform float uRatio, uOffset, uTime;
        float cloud(vec2 p, vec2 at, float r) { vec2 d = (p - at) / r; return exp(-dot(d, d)); }
        void main() {
          vec2 px = gl_FragCoord.xy / uRatio;
          vec2 p = (px - uSize * 0.5) / max(uSize.x, uSize.y);
          float t = uTime * 0.05;
          vec3 c = mix(vec3(0.012, 0.028, 0.098), vec3(0.028, 0.078, 0.216), smoothstep(-0.5, 0.45, p.y));
          c += uA * 0.42 * cloud(p, vec2(-0.34 + 0.08 * sin(t * 1.7), 0.2 + 0.07 * cos(t * 1.3)), 0.36);
          c += uB * 0.34 * cloud(p, vec2(0.36 + 0.07 * cos(t * 1.1), -0.2 + 0.09 * sin(t * 1.9)), 0.34);
          vec2 g = vec2(px.x, px.y - uOffset);
          c += 0.075 * smoothstep(1.35, 0.55, length((fract(g / 30.0) - 0.5) * 30.0));
          // A grain finer than one step of colour, so the dark never bands
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 170.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  const back = new Mesh(keep(new PlaneGeometry(2, 2)), backdrop);
  back.frustumCulled = false;
  back.renderOrder = -10;
  group.add(back);

  const uniforms = {
    uTravel: { value: 0 },
    uStretch: { value: 0 },
    uSize: { value: 1 },
    uSpread: { value: 1 },
    uTime: { value: 0 },
  };
  const wrap = /* glsl */ `
    uniform float uTravel, uStretch, uSize, uSpread, uTime;
    float wrapZ(float z) { return mod(z + uTravel, ${FIELD.toFixed(1)}) - ${(FIELD - 700).toFixed(1)}; }
    float near(float z) { return smoothstep(${(-FIELD + 700).toFixed(1)}, -1800.0, z); }
    // Stars fly past the reader, but what stands on the page hides them: a
    // speck of light on somebody's face looks like dust
    vec4 behind(vec3 p) {
      mat4 lens = projectionMatrix * modelViewMatrix;
      vec4 at = lens * vec4(p, 1.0);
      vec4 back = lens * vec4(p.xy, min(p.z, -900.0), 1.0);
      return vec4(at.xy, back.z / back.w * at.w, at.w);
    }
  `;
  const palette = ["#ffffff", "#cfe2ff", "#7db8ff", "#2e8bff", "#ffb020"].map(
    (hex) => new Color(hex).convertLinearToSRGB(),
  );
  function scatter(count: number, perStar: number, hole: number) {
    const position = new Float32Array(count * perStar * 3);
    const tint = new Float32Array(count * perStar * 3);
    const seed = new Float32Array(count * perStar * 2);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const radius = hole + Math.pow(Math.random(), 0.7) * 2300;
      const z = Math.random() * FIELD;
      const roll = Math.random();
      const color =
        palette[
          roll < 0.45
            ? 0
            : roll < 0.7
              ? 1
              : roll < 0.86
                ? 2
                : roll < 0.95
                  ? 3
                  : 4
        ];
      const s = Math.random();
      for (let k = 0; k < perStar; k++) {
        const j = i * perStar + k;
        position.set(
          [Math.cos(angle) * radius, Math.sin(angle) * radius, z],
          j * 3,
        );
        tint.set([color.r, color.g, color.b], j * 3);
        seed.set([s, k], j * 2);
      }
    }
    const geometry = keep(new BufferGeometry());
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("tint", new BufferAttribute(tint, 3));
    geometry.setAttribute("seed", new BufferAttribute(seed, 2));
    return geometry;
  }
  const light = (vertexShader: string, fragmentShader: string) =>
    keep(
      new ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexShader,
        fragmentShader,
      }),
    );
  const stars = new Points(
    scatter(coarse ? 900 : 1900, 1, 60),
    light(
      /* glsl */ `
        attribute vec3 tint; attribute vec2 seed;
        varying vec3 vTint; varying float vAlpha;
        ${wrap}
        void main() {
          vec3 p = position; p.xy *= uSpread; p.z = wrapZ(p.z);
          gl_Position = behind(p);
          float twinkle = 0.7 + 0.3 * sin(uTime * (0.6 + seed.x * 2.0) + seed.x * 40.0);
          gl_PointSize = clamp(uSize * (1.4 + seed.x * 3.4) * 1100.0 / gl_Position.w, 1.0, 9.0 * uSize);
          vTint = tint; vAlpha = near(p.z) * twinkle;
        }`,
      /* glsl */ `
        varying vec3 vTint; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(vTint, vAlpha * smoothstep(0.5, 0.12, d));
        }`,
    ),
  );
  const streaks = new LineSegments(
    scatter(coarse ? 220 : 460, 2, 260),
    light(
      /* glsl */ `
        attribute vec3 tint; attribute vec2 seed;
        varying vec3 vTint; varying float vAlpha;
        ${wrap}
        void main() {
          vec3 p = position; p.xy *= uSpread; p.z = wrapZ(p.z);
          float shine = near(p.z);
          p.z -= seed.y * uStretch;
          gl_Position = behind(p);
          vTint = tint;
          vAlpha = shine * (1.0 - seed.y) * clamp(uStretch / 420.0, 0.0, 0.9);
        }`,
      /* glsl */ `
        varying vec3 vTint; varying float vAlpha;
        void main() { gl_FragColor = vec4(vTint, vAlpha); }`,
    ),
  );
  stars.frustumCulled = streaks.frustumCulled = false;
  stars.renderOrder = streaks.renderOrder = -9;
  group.add(stars, streaks);

  return {
    group,
    tints: [
      backdrop.uniforms.uA.value as Color,
      backdrop.uniforms.uB.value as Color,
    ],
    tick({ time, travel, stretch, ratio, width, height, offset }) {
      uniforms.uTravel.value = travel;
      uniforms.uStretch.value = stretch;
      uniforms.uSize.value = ratio;
      uniforms.uTime.value = time;
      uniforms.uSpread.value = Math.max(0.55, Math.min(1.3, width / 1300));
      streaks.visible = stretch > 12;
      const { uSize, uRatio, uOffset, uTime } = backdrop.uniforms;
      uSize.value.set(width, height);
      uRatio.value = ratio;
      uOffset.value = offset % 30;
      uTime.value = time;
    },
  };
}
