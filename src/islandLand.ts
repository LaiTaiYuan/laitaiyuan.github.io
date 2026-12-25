import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshToonMaterial,
  RepeatWrapping,
  RGBAFormat,
  ShapeUtils,
  Vector2,
  Vector4,
} from "three";
import type { Texture } from "three";

// The ground of 「LAI 群島」 and the soft light everything on it is painted
// with, after the cosy, clay-like look of a life-on-an-island game (Leonard's
// pick, 2026-12-22): no ink lines; round cliffs with turf draped over the
// edge, triangles woven into the grass, rippled sand that is wet at the tide
// line, dirt paths with ragged edges, and glassy turquoise water. Nothing here
// is an image file: the textures are worked out once when the world is built.

// The landscape's own colours. The site's tokens still colour everything that
// is Leonard's (buildings, animals, signs); nature needs a wider range.
export const nature = {
  grass: new Color("#74bd55"),
  grassLight: new Color("#a2d873"),
  grassPale: new Color("#c3eaa0"),
  grassDark: new Color("#4f9f49"),
  sand: new Color("#f3dfae"),
  sandWet: new Color("#cfae7a"),
  sandLight: new Color("#fff1cd"),
  dirt: new Color("#dfb67d"),
  dirtDark: new Color("#b98a55"),
  cliff: new Color("#b98658"),
  cliffLight: new Color("#dcae7c"),
  cliffDark: new Color("#7c5239"),
  trunk: new Color("#94653f"),
  leaf: new Color("#5cae48"),
  leafLight: new Color("#93d05a"),
  leafDeep: new Color("#2f7f45"),
  cedar: new Color("#3a8c5b"),
  cedarLight: new Color("#74b878"),
  palm: new Color("#6cbd4c"),
  stone: new Color("#b4b6b2"),
  stoneDark: new Color("#80858a"),
  apple: new Color("#ec4b3c"),
  orange: new Color("#ff9d2e"),
  peach: new Color("#ff9fa6"),
  blossom: new Color("#ffb9cf"),
  blossomDeep: new Color("#f283a8"),
  violet: new Color("#a98be8"),
};

export type Point = readonly [number, number];

// --- Outlines ---------------------------------------------------------------

const area = (points: readonly Point[]) =>
  points.reduce((sum, [x, z], k) => {
    const [nx, nz] = points[(k + 1) % points.length];
    return sum + x * nz - nx * z;
  }, 0) / 2;

// Moves every edge `inset` inwards; the corners stay sharp.
function insetBy(points: readonly Point[], inset: number): Point[] {
  const turn = Math.sign(area(points)) || 1;
  const count = points.length;
  return points.map((point, k) => {
    const before = points[(k + count - 1) % count];
    const after = points[(k + 1) % count];
    const normal = (a: Point, b: Point) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [
        (-(b[1] - a[1]) / length) * turn,
        ((b[0] - a[0]) / length) * turn,
      ];
    };
    const [ax, az] = normal(before, point);
    const [bx, bz] = normal(point, after);
    const scale = inset / Math.max(0.12, 1 + ax * bx + az * bz);
    return [point[0] + (ax + bx) * scale, point[1] + (az + bz) * scale];
  });
}

export type Outline = {
  // Evenly spaced points round the island, the way out from each, and how
  // far round it is.
  points: { x: number; z: number; nx: number; nz: number; along: number }[];
};

// A letter's outline, moved in by `inset`, its corners rounded to `radius`
// and its edges a little uneven, as a coast is.
export function coast(
  letter: readonly Point[],
  inset: number,
  radius: number,
  wobble: number,
  step = 0.13,
): Outline {
  const corners = insetBy(letter, inset);
  const count = corners.length;
  const path: Point[] = [];
  const line = (a: Point, b: Point) => {
    const steps = Math.max(
      1,
      Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step),
    );
    for (let k = 0; k < steps; k++)
      path.push([
        a[0] + ((b[0] - a[0]) * k) / steps,
        a[1] + ((b[1] - a[1]) * k) / steps,
      ]);
  };
  const cuts = corners.map((corner, k) => {
    const before = corners[(k + count - 1) % count];
    const after = corners[(k + 1) % count];
    const la = Math.hypot(before[0] - corner[0], before[1] - corner[1]);
    const lb = Math.hypot(after[0] - corner[0], after[1] - corner[1]);
    const cos =
      ((before[0] - corner[0]) * (after[0] - corner[0]) +
        (before[1] - corner[1]) * (after[1] - corner[1])) /
      (la * lb);
    const half = Math.acos(Math.min(1, Math.max(-1, cos))) / 2;
    const cut = Math.min(radius / Math.tan(half), la * 0.46, lb * 0.46);
    const at = (to: Point, length: number): Point => [
      corner[0] + ((to[0] - corner[0]) * cut) / length,
      corner[1] + ((to[1] - corner[1]) * cut) / length,
    ];
    return { corner, from: at(before, la), to: at(after, lb), cut };
  });
  cuts.forEach(({ corner, from, to, cut }, k) => {
    const steps = Math.max(5, Math.round((cut * 1.7) / step));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      path.push([
        u * u * from[0] + 2 * u * t * corner[0] + t * t * to[0],
        u * u * from[1] + 2 * u * t * corner[1] + t * t * to[1],
      ]);
    }
    line(to, cuts[(k + 1) % count].from);
  });
  return finish(path, wobble);
}

export const roundCoast = (
  x: number,
  z: number,
  radius: number,
  wobble: number,
) =>
  finish(
    Array.from({ length: 72 }, (_, k): Point => {
      const a = (k / 72) * Math.PI * 2;
      return [x + Math.cos(a) * radius, z + Math.sin(a) * radius];
    }),
    wobble,
  );

function finish(path: Point[], wobble: number): Outline {
  if (area(path) < 0) path.reverse();
  const count = path.length;
  let along = 0;
  const normalAt = (list: readonly Point[], k: number) => {
    const a = list[(k + count - 1) % count];
    const b = list[(k + 1) % count];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
  };
  const moved = path.map(([x, z], k): Point => {
    const [nx, nz] = normalAt(path, k);
    const push =
      (Math.sin(x * 1.9 + z * 1.3) * 0.6 +
        Math.sin(x * 4.3 - z * 3.7 + 1.7) * 0.4) *
      wobble;
    return [x + nx * push, z + nz * push];
  });
  return {
    points: moved.map(([x, z], k) => {
      const [nx, nz] = normalAt(moved, k);
      const [px, pz] = moved[(k + count - 1) % count];
      if (k) along += Math.hypot(x - px, z - pz);
      return { x, z, nx, nz, along };
    }),
  };
}

// --- Solids -----------------------------------------------------------------

// One ring of a solid's profile: how far out from the outline, how high, and
// how light (1: as painted). `ripple` pushes a ring in and out round the
// island: turf hanging over the edge, or the lumps of a cliff.
export type Ring = {
  out: number;
  y: number;
  shade?: number;
  ripple?: (along: number) => { out?: number; y?: number };
};

// Stretches a skin over the rings, from the lowest to the highest, and closes
// the top. Lit smoothly, with the shade in the vertex colours.
export function mound(outline: Outline, rings: readonly Ring[], capped = true) {
  const { points } = outline;
  const count = points.length;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (const { out, y, shade = 1, ripple } of rings)
    for (const point of points) {
      const more = ripple?.(point.along);
      const reach = out + (more?.out ?? 0);
      positions.push(
        point.x + point.nx * reach,
        y + (more?.y ?? 0),
        point.z + point.nz * reach,
      );
      colors.push(shade, shade, shade);
    }
  for (let r = 0; r + 1 < rings.length; r++)
    for (let k = 0; k < count; k++) {
      const next = (k + 1) % count;
      const a = r * count + k;
      const b = r * count + next;
      index.push(a, a + count, b, b, a + count, b + count);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  if (!capped) return geometry;
  // The top: flat, and its rim shares the skin's last ring.
  const last = (rings.length - 1) * count;
  const normal = geometry.getAttribute("normal");
  const rim = points.map((_, k) => {
    const at = (last + k) * 3;
    return new Vector2(positions[at], -positions[at + 2]);
  });
  for (const [a, b, c] of ShapeUtils.triangulateShape(rim, [])) {
    const up =
      (rim[b].x - rim[a].x) * (rim[c].y - rim[a].y) -
        (rim[c].x - rim[a].x) * (rim[b].y - rim[a].y) >
      0;
    index.push(last + a, last + (up ? b : c), last + (up ? c : b));
  }
  for (let k = 0; k < count; k++) normal.setXYZ(last + k, 0, 1, 0);
  geometry.setIndex(index);
  return geometry;
}

// --- Textures ---------------------------------------------------------------

// One tile of noise for the whole landscape: R a net of soft cells (light
// through water, leaves), G slow clouds, B fine grain.
export function noiseTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 7;
  const next = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const cells = 8;
  const cell = size / cells;
  const dots = Array.from({ length: cells * cells }, () => [next(), next()]);
  const layers = [4, 8, 16, 32].map((grid) => ({
    grid,
    values: Array.from({ length: grid * grid }, next),
  }));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      let first = 9;
      let second = 9;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const [dx, dy] =
            dots[
              ((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells)
            ];
          const d = Math.hypot(cx + i + dx - x / cell, cy + j + dy - y / cell);
          if (d < first) {
            second = first;
            first = d;
          } else if (d < second) second = d;
        }
      let slow = 0;
      let weight = 0.5;
      for (const { grid, values } of layers) {
        const u = (x / size) * grid;
        const v = (y / size) * grid;
        const iu = Math.floor(u);
        const iv = Math.floor(v);
        const fu = (u - iu) * (u - iu) * (3 - 2 * (u - iu));
        const fv = (v - iv) * (v - iv) * (3 - 2 * (v - iv));
        const at = (a: number, b: number) =>
          values[(b % grid) * grid + (a % grid)];
        slow +=
          weight *
          ((at(iu, iv) * (1 - fu) + at(iu + 1, iv) * fu) * (1 - fv) +
            (at(iu, iv + 1) * (1 - fu) + at(iu + 1, iv + 1) * fu) * fv);
        weight /= 2;
      }
      const k = (y * size + x) * 4;
      data[k] = 255 * Math.max(0, 1 - (second - first) * 2.6) ** 2;
      data[k + 1] =
        255 * Math.min(1, Math.max(0, (slow / 0.94 - 0.5) * 1.7 + 0.5));
      data[k + 2] = 255 * next();
      data[k + 3] = 255;
    }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// How light falls off round a form: a long, soft turn from light to shade,
// with some warmth where the light just grazes, like clay or felt.
export function softRamp() {
  const size = 128;
  const data = new Uint8Array(size * 4);
  for (let k = 0; k < size; k++) {
    const facing = (k / (size - 1)) * 2 - 1;
    const t = Math.min(1, Math.max(0, (facing + 0.28) / 1.1));
    const light = t * t * (3 - 2 * t);
    const warm = Math.exp(-(((facing - 0.02) / 0.26) ** 2)) * 0.09;
    data[k * 4] = 255 * Math.min(1, light + warm);
    data[k * 4 + 1] = 255 * Math.min(1, light + warm * 0.38);
    data[k * 4 + 2] = 255 * light;
    data[k * 4 + 3] = 255;
  }
  const texture = new DataTexture(data, size, 1, RGBAFormat);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// The map of the ground, painted in world coordinates: R paths and yards,
// G the shade things stand in, B pools of lamplight.
export const LAND = { minX: -14, minZ: -12, size: 28 };

export function groundMap(px = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const g = canvas.getContext("2d");
  const scale = px / LAND.size;
  if (g) {
    g.fillStyle = "#000";
    g.fillRect(0, 0, px, px);
    g.globalCompositeOperation = "lighter";
    g.lineCap = g.lineJoin = "round";
  }
  const u = (x: number) => (x - LAND.minX) * scale;
  const v = (z: number) => (z - LAND.minZ) * scale;
  const channel = { path: "255,0,0", shade: "0,255,0", glow: "0,0,255" };
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  return {
    texture,
    // A path `width` wide whose edges fade, for the shader to fray.
    path(points: readonly { x: number; z: number }[], width: number) {
      if (!g) return;
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = `rgba(${channel.path},0.17)`;
        g.lineWidth = width * (0.62 + k * 0.15) * scale;
        g.beginPath();
        points.forEach(({ x, z }, at) =>
          at ? g.lineTo(u(x), v(z)) : g.moveTo(u(x), v(z)),
        );
        g.stroke();
      }
    },
    spot(
      kind: keyof typeof channel,
      x: number,
      z: number,
      radius: number,
      strength: number,
    ) {
      if (!g) return;
      const r = radius * scale;
      const fill = g.createRadialGradient(u(x), v(z), 0, u(x), v(z), r);
      const tint = channel[kind];
      fill.addColorStop(0, `rgba(${tint},${strength})`);
      fill.addColorStop(
        kind === "path" ? 0.72 : 0.45,
        `rgba(${tint},${strength * (kind === "path" ? 0.9 : 0.5)})`,
      );
      fill.addColorStop(1, `rgba(${tint},0)`);
      g.fillStyle = fill;
      g.fillRect(u(x) - r, v(z) - r, r * 2, r * 2);
    },
  };
}

// --- Materials --------------------------------------------------------------

export type Air = {
  noise: Texture;
  ramp: Texture;
  ground: Texture;
  time: { value: number };
  // How dark it is (0 day, 1 night), and the light that catches edges.
  night: { value: number };
  rim: { value: Color };
};

type Patch = {
  key: string;
  // GLSL that may change `transformed` (vertex) and `diffuseColor` or `glow`
  // (fragment); `vAt` is the world position, `vUp` the world normal's y.
  vertex?: string;
  vertexPars?: string;
  fragment?: string;
  pars?: string;
  uniforms?: Record<string, { value: unknown }>;
};

// Every surface shares this light: the soft ramp above, a sheen on the edges
// that face away, and a faint highlight, so things look moulded, not drawn.
export function soften(material: MeshToonMaterial, air: Air, patch?: Patch) {
  material.gradientMap = air.ramp;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, patch?.uniforms, {
      uRim: air.rim,
      uNoise: { value: air.noise },
      uGround: { value: air.ground },
      uTime: air.time,
      uNight: air.night,
      uLand: {
        value: new Vector4(LAND.minX, LAND.minZ, LAND.size, LAND.size),
      },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        ${patch?.vertexPars ?? ""}
        varying vec3 vAt;
        varying float vUp;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${patch?.vertex ?? ""}
        vec4 atWorld = vec4( transformed, 1.0 );
        vec3 upWorld = objectNormal;
        #ifdef USE_INSTANCING
          atWorld = instanceMatrix * atWorld;
          upWorld = mat3( instanceMatrix ) * upWorld;
        #endif
        vAt = ( modelMatrix * atWorld ).xyz;
        vUp = normalize( mat3( modelMatrix ) * upWorld ).y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uRim;
        uniform sampler2D uNoise;
        uniform sampler2D uGround;
        uniform vec4 uLand;
        uniform float uTime;
        uniform float uNight;
        varying vec3 vAt;
        varying float vUp;
        ${patch?.pars ?? ""}`,
      )
      .replace(
        "#include <gradientmap_pars_fragment>",
        `uniform sampler2D gradientMap;
        vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
          return texture2D( gradientMap, vec2( dot( normal, lightDirection ) * 0.5 + 0.5, 0.5 ) ).rgb;
        }`,
      )
      .replace(
        "#include <alphamap_fragment>",
        `#include <alphamap_fragment>
        vec3 glow = vec3( 0.0 );
        ${patch?.fragment ?? ""}`,
      )
      .replace(
        "#include <opaque_fragment>",
        `vec3 toEye = normalize( vViewPosition );
        float edge = pow( 1.0 - saturate( dot( normal, toEye ) ), 3.0 );
        outgoingLight += uRim * edge * ( 0.12 + diffuseColor.rgb ) * ( 0.55 + 0.45 * vUp );
        #if NUM_DIR_LIGHTS > 0
          vec3 halfway = normalize( directionalLights[ 0 ].direction + toEye );
          outgoingLight += directionalLights[ 0 ].color * pow( saturate( dot( normal, halfway ) ), 36.0 ) * 0.035;
        #endif
        outgoingLight += glow;
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `lai-soft-${patch?.key ?? "plain"}`;
  return material;
}

const groundPars = /* glsl */ `
  uniform vec3 uGrass;
  uniform vec3 uGrassLight;
  uniform vec3 uGrassDark;
  uniform vec3 uDirt;
  uniform vec3 uDirtDark;
  vec4 landAt( vec2 p ) { return texture2D( uGround, ( p - uLand.xy ) / uLand.zw ); }
  // Two slow clouds drifting over the islands.
  float cloudShade( vec2 p ) {
    float drift = texture2D( uNoise, p * 0.021 + vec2( uTime * 0.0045, uTime * 0.002 ) ).g;
    return 1.0 - 0.2 * smoothstep( 0.56, 0.72, drift ) * ( 1.0 - uNight );
  }
`;

// Turf: big soft patches, a woven pattern of little triangles, blades close
// up, a light lip where it drapes over the cliff, and paths worn into it.
// `split` is where the A changes to its lighter green, if it does.
export function turf(air: Air, split?: number) {
  return soften(new MeshToonMaterial({ vertexColors: true }), air, {
    key: "turf",
    uniforms: {
      uGrass: { value: nature.grass },
      uGrassLight: { value: nature.grassLight },
      uGrassDark: { value: nature.grassDark },
      uDirt: { value: nature.dirt },
      uDirtDark: { value: nature.dirtDark },
      uHalf: { value: nature.grassPale },
      uSplit: { value: split ?? 1000 },
    },
    pars: `${groundPars}
      uniform float uSplit;
      uniform vec3 uHalf;
      float weave( vec2 p ) {
        vec2 q = vec2( p.x - p.y * 0.577, p.y * 1.155 ) * 2.9;
        vec2 cell = floor( q );
        vec2 f = fract( q );
        float soft = fwidth( q.x ) + fwidth( q.y ) + 0.03;
        float lower = smoothstep( -soft, soft, 0.86 - f.x - f.y ) * smoothstep( 0.0, soft * 2.0, f.x - 0.1 ) * smoothstep( 0.0, soft * 2.0, f.y - 0.1 );
        float odd = mod( cell.x + cell.y * 2.0, 3.0 );
        return lower * ( odd < 0.5 ? 1.0 : odd < 1.5 ? 0.45 : -0.55 ) * clamp( 1.4 - soft * 2.2, 0.0, 1.0 );
      }`,
    fragment: /* glsl */ `
      vec2 p = vAt.xz;
      vec4 land = landAt( p );
      float slow = texture2D( uNoise, p * 0.09 ).g;
      vec3 fine = texture2D( uNoise, p * 0.55 ).rgb;
      float blades = texture2D( uNoise, p * vec2( 1.9, 1.1 ) ).b;
      vec3 grass = mix( uGrass, uGrassLight, smoothstep( 0.35, 0.85, slow ) * 0.42 );
      float lighter = smoothstep( -0.05, 0.05, p.x - uSplit + ( fine.g - 0.5 ) * 0.12 );
      grass = mix( grass, uHalf, lighter * 0.62 );
      float w = weave( p );
      grass = mix( grass, w > 0.0 ? uGrassLight : uGrassDark, abs( w ) * 0.58 );
      grass *= 0.95 + 0.1 * blades;
      float drape = 1.0 - smoothstep( 0.55, 0.98, vUp );
      grass = mix( grass, uGrassLight, ( 1.0 - drape ) * smoothstep( 0.999, 0.93, vUp ) * 0.5 );
      grass = mix( grass, uGrassDark, drape * 0.55 );
      float worn = land.r + ( fine.g - 0.5 ) * 0.5 + ( blades - 0.5 ) * 0.03;
      float path = smoothstep( 0.42, 0.5, worn ) * ( 1.0 - drape );
      vec3 dirt = mix( uDirt, uDirtDark, smoothstep( 0.62, 0.3, worn ) * 0.5 );
      dirt *= 0.93 + 0.14 * fine.b;
      float pebble = smoothstep( 0.78, 0.9, fine.g );
      dirt = mix( dirt, uDirt * 1.16, pebble * 0.6 );
      grass = mix( grass, uGrassDark, smoothstep( 0.2, 0.42, worn ) * 0.4 );
      diffuseColor.rgb *= mix( grass, dirt, path );
      diffuseColor.rgb *= ( 1.0 - 0.52 * min( land.g, 1.0 ) ) * cloudShade( p );
      glow = diffuseColor.rgb * vec3( 1.0, 0.68, 0.28 ) * land.b * uNight * 1.5;
    `,
  });
}

// Sand: wind ripples, grains, and a wet band the tide keeps moving over.
export function beachSand(air: Air) {
  return soften(new MeshToonMaterial({ vertexColors: true }), air, {
    key: "sand",
    uniforms: {
      uSand: { value: nature.sand },
      uSandWet: { value: nature.sandWet },
      uSandLight: { value: nature.sandLight },
      uGrass: { value: nature.grass },
      uGrassLight: { value: nature.grassLight },
      uGrassDark: { value: nature.grassDark },
      uDirt: { value: nature.dirt },
      uDirtDark: { value: nature.dirtDark },
    },
    pars: `${groundPars}
      uniform vec3 uSand;
      uniform vec3 uSandWet;
      uniform vec3 uSandLight;`,
    fragment: /* glsl */ `
      vec2 p = vAt.xz;
      vec4 land = landAt( p );
      float slow = texture2D( uNoise, p * 0.12 ).g;
      float grain = texture2D( uNoise, p * 1.3 ).b;
      float ripple = sin( ( p.x * 0.8 + p.y ) * 13.0 + slow * 16.0 );
      vec3 sand = mix( uSand, uSandLight, smoothstep( 0.3, 0.8, slow ) * 0.55 );
      sand *= 1.0 + ripple * 0.022;
      sand *= 0.955 + grain * 0.09;
      float tide = 0.055 + 0.022 * sin( uTime * 0.9 + p.x * 0.7 + p.y * 0.5 ) + ( slow - 0.5 ) * 0.05;
      float wet = 1.0 - smoothstep( tide, tide + 0.035, vAt.y );
      sand = mix( sand, uSandWet, wet * 0.75 );
      diffuseColor.rgb *= sand;
      diffuseColor.rgb *= ( 1.0 - 0.45 * min( land.g, 1.0 ) ) * cloudShade( p );
      glow = diffuseColor.rgb * vec3( 1.0, 0.68, 0.28 ) * land.b * uNight * 1.2;
    `,
  });
}

// The cliff: rounded blocks of warm rock in two or three layers.
export function cliffRock(air: Air) {
  return soften(new MeshToonMaterial({ vertexColors: true }), air, {
    key: "cliff",
    uniforms: {
      uRock: { value: nature.cliff },
      uRockLight: { value: nature.cliffLight },
      uRockDark: { value: nature.cliffDark },
    },
    pars: `
      uniform vec3 uRock;
      uniform vec3 uRockLight;
      uniform vec3 uRockDark;`,
    fragment: /* glsl */ `
      float around = vAt.x * 0.83 + vAt.z * 0.71;
      float slow = texture2D( uNoise, vec2( around * 0.16, vAt.y * 0.2 ) ).g;
      float grain = texture2D( uNoise, vec2( around * 0.7, vAt.y * 1.6 ) ).b;
      float layer = vAt.y * 5.6 + ( slow - 0.5 ) * 1.7;
      float seam = abs( fract( layer ) - 0.5 ) * 2.0;
      vec3 rock = mix( uRock, uRockLight, smoothstep( 0.35, 0.8, slow ) * 0.6 );
      rock = mix( rock, uRockLight, step( 1.0, mod( layer, 2.0 ) ) * 0.28 );
      rock = mix( rock, uRockDark, smoothstep( 0.86, 1.0, seam ) * 0.38 );
      rock *= 0.95 + 0.1 * grain;
      diffuseColor.rgb *= rock;
    `,
  });
}

// Leaves, flowers and stones: painted by vertex, mottled a little, and
// (with `uSway`) bending in the breeze from the ground up.
export function foliage(air: Air, sway: number) {
  return soften(new MeshToonMaterial({ vertexColors: true }), air, {
    key: "leaves",
    uniforms: { uSway: { value: sway } },
    vertexPars: "uniform float uSway;",
    vertex: /* glsl */ `
      #ifdef USE_INSTANCING
        vec3 root = instanceMatrix[ 3 ].xyz;
        float bend = uSway * transformed.y * transformed.y;
        transformed.x += bend * sin( uTime * 1.4 + root.x * 0.8 + root.z );
        transformed.z += bend * sin( uTime * 1.1 + root.x + root.z * 0.7 + 1.3 ) * 0.7;
      #endif`,
    fragment: /* glsl */ `
      float mottle = texture2D( uNoise, vAt.xz * 0.8 + vAt.yy * vec2( 0.6, 0.9 ) ).g;
      diffuseColor.rgb *= 0.9 + 0.2 * mottle;
    `,
  });
}
