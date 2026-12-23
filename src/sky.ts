import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineSegments,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
} from "three";
import { dressed, NOISE, TAU } from "./worldKit";
import type { Shop } from "./worldKit";

// What is behind everything on the homepage: a night sky whose colour follows
// the page, and stars that fly past as it scrolls. All of it moves in the
// shaders; per frame the CPU only sets a handful of numbers.

const FIELD = 5200;

// The sky over another country (src/worlds): how it is painted and what is in
// the air there.
export type SkyLook = {
  // GLSL: vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b). p: −0.5…0.5
  // across the longer side of the screen, g: CSS pixels that travel with the
  // page, a and b: the two lights of the section being read. A sun or a moon
  // is multiplied by `uShine`: 1 on the first screen, a third below that,
  // where every line of text comes past it. It is at hang(wide, tall): `tall`
  // on a phone, across counted in widths of the screen from its middle, where
  // the gap beside the name keeps it clear of the words
  paint: string;
  stars?: readonly string[]; // five colours, from many to few
  specks?: Specks;
};
// Petals, snow, lanterns…: `amount` of them on a computer, half on a phone
export type Specks = {
  amount: number;
  size: readonly [number, number]; // CSS pixels, at the distance of the page
  palette: readonly string[];
  // GLSL: vec4 draw(vec2 q, vec3 tint, float seed, float t), q: −1…1 across
  draw: string;
  fall: number; // CSS pixels a second; rises when negative
  sway?: number; // CSS pixels to either side
  spin?: number; // turns a second
  glow?: boolean;
};

export type Sky = {
  group: Group;
  // Light in the corners of the sky, eased towards by the caller
  tints: [Color, Color];
  tick(state: {
    time: number;
    shine: number; // 1 on the first screen, 0 from there on
    travel: number; // how far the page has flown, px
    stretch: number; // length of the streaks, px
    ratio: number; // device pixels per CSS pixel
    width: number;
    height: number;
    offset: number; // px the dot screen has scrolled
    depth: number; // px from the reader's eye to the page
  }): void;
};

const NIGHT = /* glsl */ `
  vec3 paint(vec2 p, vec2 g, float t, vec3 a, vec3 b) {
    vec3 c = mix(vec3(0.012, 0.028, 0.098), vec3(0.028, 0.078, 0.216), smoothstep(-0.5, 0.45, p.y));
    c += a * 0.42 * cloud(p, vec2(-0.34 + 0.08 * sin(t * 1.7), 0.2 + 0.07 * cos(t * 1.3)), 0.36);
    c += b * 0.34 * cloud(p, vec2(0.36 + 0.07 * cos(t * 1.1), -0.2 + 0.09 * sin(t * 1.9)), 0.34);
    return c + 0.075 * dots(g, 30.0, 1.0);
  }`;

export function createSky({ coarse, keep }: Shop, look?: SkyLook): Sky {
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
        uShine: { value: 1 },
      },
      vertexShader: `void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA, uB; uniform vec2 uSize; uniform float uRatio, uOffset, uTime, uShine;
        ${look ? NOISE : ""}
        float cloud(vec2 p, vec2 at, float r) { vec2 d = (p - at) / r; return exp(-dot(d, d)); }
        // A dot screen: one of radius r in every cell of w pixels
        float dots(vec2 g, float w, float r) { return smoothstep(r + 0.35, r - 0.45, length((fract(g / w) - 0.5) * w)); }
        vec2 hang(vec2 wide, vec2 tall) { return uSize.x < uSize.y ? vec2(tall.x * uSize.x / uSize.y, tall.y) : wide; }
        ${look?.paint ?? NIGHT}
        void main() {
          vec2 px = gl_FragCoord.xy / uRatio;
          vec2 p = (px - uSize * 0.5) / max(uSize.x, uSize.y);
          vec3 c = paint(p, vec2(px.x, px.y - uOffset), uTime * 0.05, uA, uB);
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
  const palette = (
    look?.stars ?? ["#ffffff", "#cfe2ff", "#7db8ff", "#2e8bff", "#ffb020"]
  ).map((hex) => new Color(hex).convertLinearToSRGB());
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
        blending: dressed().bright ? NormalBlending : AdditiveBlending,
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
  stars.visible = !look || !!look.stars;
  group.add(stars, streaks);

  // Each speck lives in a box as wide and as tall as the view at its own
  // distance, so none is ever wasted off screen, and comes back in at the top
  const air = {
    uTime: uniforms.uTime,
    uSize: uniforms.uSize,
    uScroll: { value: 0 },
    uDepth: { value: 1000 },
    uView: { value: new Vector2(1, 1) },
  };
  if (look?.specks) {
    const { amount, size, palette, draw, fall, sway, spin, glow } = look.specks;
    const count = coarse ? Math.ceil(amount * 0.5) : amount;
    const position = new Float32Array(count * 3);
    const tint = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      position.set([Math.random(), Math.random(), Math.random()], i * 3);
      const { r, g, b } = new Color(
        palette[Math.floor(Math.random() * palette.length)],
      ).convertLinearToSRGB();
      tint.set([r, g, b], i * 3);
      seed[i] = Math.random();
    }
    const geometry = keep(new BufferGeometry());
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("tint", new BufferAttribute(tint, 3));
    geometry.setAttribute("seed", new BufferAttribute(seed, 1));
    const number = (value = 0) => value.toFixed(3);
    const specks = new Points(
      geometry,
      keep(
        new ShaderMaterial({
          uniforms: air,
          transparent: true,
          depthWrite: false,
          blending: glow ? AdditiveBlending : NormalBlending,
          vertexShader: /* glsl */ `
            attribute vec3 tint; attribute float seed;
            uniform float uTime, uSize, uScroll, uDepth; uniform vec2 uView;
            varying vec3 vTint; varying vec4 vTurn;
            void main() {
              // Most are far away, a few pass right before the reader
              float z = mix(-uDepth * 1.9, uDepth * 0.42, 1.0 - pow(1.0 - position.z, 1.6));
              float k = (uDepth - z) / uDepth;
              vec2 box = uView * k * 1.12;
              float pace = 0.7 + seed * 0.6;
              float y = position.y - (uTime * ${number(fall)} * pace - uScroll * mix(0.55, 1.2, position.z)) / box.y;
              float x = position.x + ${number(sway)} * sin(uTime * (0.3 + seed * 0.5) + seed * 40.0) / box.x + uTime * ${number((sway ?? 0) * 0.08)} / box.x;
              vec3 p = vec3((fract(vec2(x, y)) - 0.5) * box, z);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
              gl_PointSize = mix(${number(size[0])}, ${number(size[1])}, fract(seed * 7.3)) * uSize / k;
              float a = seed * 40.0 + uTime * ${number((spin ?? 0) * TAU)} * (seed > 0.5 ? 1.0 : -1.0) * pace;
              vTurn = vec4(cos(a), sin(a), seed, smoothstep(3.0, 2.2, k));
              vTint = tint;
            }`,
          fragmentShader: /* glsl */ `
            uniform float uTime; varying vec3 vTint; varying vec4 vTurn;
            ${NOISE}
            ${draw}
            void main() {
              vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
              vec4 c = draw(mat2(vTurn.x, -vTurn.y, vTurn.y, vTurn.x) * q, vTint, vTurn.z, uTime);
              gl_FragColor = vec4(c.rgb, c.a * vTurn.w);
            }`,
        }),
      ),
    );
    specks.frustumCulled = false;
    specks.renderOrder = 5;
    group.add(specks);
  }

  return {
    group,
    tints: [
      backdrop.uniforms.uA.value as Color,
      backdrop.uniforms.uB.value as Color,
    ],
    tick({
      time,
      shine,
      travel,
      stretch,
      ratio,
      width,
      height,
      offset,
      depth,
    }) {
      uniforms.uTravel.value = travel;
      uniforms.uStretch.value = stretch;
      uniforms.uSize.value = ratio;
      uniforms.uTime.value = time;
      uniforms.uSpread.value = Math.max(0.55, Math.min(1.3, width / 1300));
      streaks.visible = stretch > 12;
      air.uScroll.value = -offset / 0.6;
      air.uDepth.value = depth;
      air.uView.value.set(width, height);
      const { uSize, uRatio, uOffset, uTime, uShine } = backdrop.uniforms;
      uShine.value = 0.33 + 0.67 * shine;
      uSize.value.set(width, height);
      uRatio.value = ratio;
      // The dots of the plain sky repeat every 30; a country's own may not
      uOffset.value = look ? offset : offset % 30;
      uTime.value = time;
    },
  };
}
