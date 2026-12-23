import {
  Color,
  CustomBlending,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshDepthMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcColorFactor,
  RepeatWrapping,
  RGBAFormat,
  Vector3,
  Vector4,
  ZeroFactor,
} from "three";
import type {
  MeshStandardMaterialParameters,
  WebGLProgramParametersWithUniforms,
} from "three";
import { dice } from "../worldKit";

// Surfaces of LAI CITY. All of them are three's own physically based material,
// lit by the same sun and sky, with the detail (asphalt, windows with rooms
// behind them, hair) worked out in the shader instead of downloaded.

export const shared = {
  uTime: { value: 0 },
  uNight: { value: 0 }, // 0 by day, 1 when every lamp is on
  uWet: { value: 0.35 },
  uNoise: { value: null as DataTexture | null },
  // By night: the two lamps closest to him and his headlights, each with where
  // it is and how strong; and the way the headlights look
  uLamps: { value: [new Vector4(), new Vector4(), new Vector4()] },
  uAhead: { value: new Vector3(0, 0, 1) },
  // 1 where nothing glows by itself (glow.ts) and light has to be painted
  // around the sun and the lamps
  uGlare: { value: 1 },
};

// Four kinds of noise that repeat: soft clouds, finer ones, grain, specks
export function makeNoise() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const layer = (cells: number, seed: number) => {
    const roll = dice(seed);
    const grid = Array.from({ length: cells * cells }, roll);
    const pick = (x: number, y: number) =>
      grid[(y % cells) * cells + (x % cells)];
    return (x: number, y: number) => {
      const u = (x / size) * cells;
      const v = (y / size) * cells;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const a = (u - i) ** 2 * (3 - 2 * (u - i));
      const b = (v - j) ** 2 * (3 - 2 * (v - j));
      const top = pick(i, j) * (1 - a) + pick(i + 1, j) * a;
      return (
        top * (1 - b) + (pick(i, j + 1) * (1 - a) + pick(i + 1, j + 1) * a) * b
      );
    };
  };
  const stack = (first: number, seed: number) => {
    const layers = [0, 1, 2, 3].map((i) => layer(first << i, seed + i));
    return (x: number, y: number) =>
      layers.reduce((sum, at, i) => sum + at(x, y) / 2 ** i, 0) / 1.875;
  };
  const soft = stack(4, 11);
  const fine = stack(16, 23);
  const roll = dice(37);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = soft(x, y) * 255;
      data[i + 1] = fine(x, y) * 255;
      data[i + 2] = roll() * 255;
      data[i + 3] = roll() ** 6 * 255;
    }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  shared.uNoise.value = texture;
  return texture;
}

// Light in the air, laid over what is behind it: the brighter that is, the less
// there is to see of it
export const LIGHT = {
  transparent: true,
  depthWrite: false,
  fog: false,
  premultipliedAlpha: true,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcColorFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;
// How bright it was before the screen made white of it, for the glow around it
// (glow.ts): 1 is not bright at all, 0 is 64 times as bright as white
export const bright = (light: string) => `{
    float much = dot(${light}, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor.a = 1.0 - smoothstep(1.2, 1.7, much) * log2(max(much, 1.0)) / 6.0;
  }`;
// One impossible sum (0 / 0, the root of a negative number) makes a pixel that
// is no colour at all, and whatever samples it afterwards passes it on
export const LIMIT = `outgoingLight = min(max(outgoingLight, 0.0), 60.0);
  #include <opaque_fragment>
  #ifdef OPAQUE
  ${bright("outgoingLight")}
  #endif`;

// Lamplight. Three's own lamps are worked out for every pixel of the day as
// well; these only once it is dark
const LAMPS = /* glsl */ `#include <lights_fragment_end>
  if (uNight > 0.25) {
    vec3 facing = inverseTransformDirection(normal, viewMatrix);
    vec3 eye = normalize(cameraPosition - vWorld);
    float dull = material.roughness * material.roughness;
    for (int k = 0; k < 3; k++) {
      vec3 to = uLamps[k].xyz - vWorld;
      float far = max(length(to), 0.1);
      to /= far;
      float fade = clamp(1.0 - pow4(far / (k < 2 ? 22.0 : 46.0)), 0.0, 1.0);
      float power = uLamps[k].w * fade * fade * pow(far, k < 2 ? -1.6 : -1.2) * clamp(dot(facing, to), 0.0, 1.0);
      if (k == 2) power *= smoothstep(0.765, 1.0, -dot(to, uAhead));
      vec3 light = power * (k < 2 ? vec3(1.0, 0.46, 0.13) : vec3(1.0, 0.87, 0.66));
      float mirrored = clamp(dot(facing, normalize(to + eye + vec3(0.0, 1e-4, 0.0))), 0.0, 1.0);
      float spread = mirrored * mirrored * (dull * dull - 1.0) + 1.0;
      reflectedLight.directDiffuse += light * material.diffuseContribution * RECIPROCAL_PI;
      reflectedLight.directSpecular += light * material.specularColorBlended * min(dull * dull / (4.0 * PI * spread * spread), 40.0);
    }
  }`;

// What casts the shadows. Three has one material for that, and would look for
// another of its shaders each time a crowd (instances) follows a house, or
// somebody with bones follows a crowd
export const shade = {
  crowd: new MeshDepthMaterial(),
  body: new MeshDepthMaterial(),
};

type Patch = {
  name: string;
  uniforms?: Record<string, { value: unknown }>;
  defines?: Record<string, number | string>;
  vertexHead?: string;
  vertex?: string; // once the point and its normal are known (`transformed`)
  world?: string; // at the end of the vertex shader
  head?: string;
  // May change diffuseColor; roughnessFactor and metalnessFactor; normal;
  // totalEmissiveRadiance
  color?: string;
  rough?: string;
  normal?: string;
  emissive?: string;
};
// Every patched surface knows its place in the world: vWorld, and vFace, its
// normal there
export function surface(
  parameters: MeshStandardMaterialParameters,
  patch: Patch,
) {
  const material = new MeshStandardMaterial(parameters);
  material.defines = { ...material.defines, ...patch.defines };
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, shared, patch.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorld, vFace;
        ${patch.vertexHead ?? ""}`,
      )
      .replace(
        "#include <project_vertex>",
        `${patch.vertex ?? ""}
        #include <project_vertex>
        {
          vec4 spot = vec4(transformed, 1.0);
          vec3 face = objectNormal;
          #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
          face = mat3(instanceMatrix) * face;
          #endif
          vWorld = (modelMatrix * spot).xyz;
          vFace = normalize(mat3(modelMatrix) * face);
        }
        ${patch.world ?? ""}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorld, vFace;
        uniform float uTime, uNight, uWet;
        uniform sampler2D uNoise;
        uniform vec4 uLamps[3]; uniform vec3 uAhead;
        float hash1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        ${patch.head ?? ""}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${patch.color ?? ""}`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>\n${patch.rough ?? ""}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>\n${patch.normal ?? ""}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${patch.emissive ?? ""}`,
      )
      .replace("#include <lights_fragment_end>", LAMPS)
      .replace("#include <opaque_fragment>", LIMIT);
  };
  material.customProgramCacheKey = () => patch.name;
  return material;
}

// --- Sculpted things: colour and gloss are on their points ---------------------
const TINT = {
  vertexHead: "attribute vec4 tint; varying vec4 vTint;",
  world: "vTint = tint;",
  // Just outside the edge of a small triangle a colour can come out below 0
  head: `varying vec4 vTint;
  vec3 unroot(vec3 c) { c = max(c, 0.0); return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }`,
  rough: `roughnessFactor = mix(0.95, 0.12, clamp(vTint.a, 0.0, 1.0));
  metalnessFactor = smoothstep(0.93, 0.97, vTint.a);`,
};

// The lion and everybody he meets. Each `part` of a body has its own dye
export const sculpted = (...dyes: string[]) =>
  surface(
    {},
    {
      ...TINT,
      name: "sculpted",
      uniforms: {
        uDyes: {
          value: Array.from(
            { length: 4 },
            (_, k) => new Color(dyes[k] ?? "#fff"),
          ),
        },
      },
      vertexHead: `${TINT.vertexHead} attribute float part; uniform vec3 uDyes[4]; varying vec3 vDye;`,
      world: `${TINT.world} vDye = uDyes[int(part + 0.5)];`,
      head: `${TINT.head} varying vec3 vDye;`,
      color: "diffuseColor.rgb = unroot(vTint.rgb) * vDye;",
    },
  );

// Built out of the pieces in ../worldKit.ts, some of which shine by themselves
export const built = () =>
  surface(
    {},
    {
      ...TINT,
      name: "built",
      vertexHead: `${TINT.vertexHead} attribute float glow; varying float vGlow;`,
      world: `${TINT.world} vGlow = glow;`,
      head: `${TINT.head} varying float vGlow;`,
      color: `diffuseColor.rgb = unroot(vTint.rgb);
      #ifdef USE_INSTANCING_COLOR
      diffuseColor.rgb *= vColor;
      #endif
      diffuseColor.rgb *= 0.8 + 0.35 * texture2D(uNoise, (abs(vFace.y) > 0.5 ? vWorld.xz : vec2(vWorld.x + vWorld.z, vWorld.y)) * 0.13).g;`,
      emissive:
        "totalEmissiveRadiance += diffuseColor.rgb * vGlow * mix(0.45, 3.2, uNight);",
    },
  );

// Every car and scooter of the city. `part` is 0 for tyres, seats and chrome,
// 1 for paint, 2 for lamps, 3 for glass seen from afar; `dye` is its paint and
// whether it brakes
export const bodywork = () =>
  surface(
    {},
    {
      ...TINT,
      name: "bodywork",
      vertexHead: `${TINT.vertexHead} attribute float part; attribute vec4 dye; varying float vPart; varying vec4 vDye;`,
      world: `${TINT.world} vPart = part; vDye = dye;`,
      head: `${TINT.head} varying float vPart; varying vec4 vDye;`,
      color: `diffuseColor.rgb = vPart > 2.5 ? vec3(0.004, 0.006, 0.008) : unroot(vTint.rgb) * (vPart > 0.5 && vPart < 1.5 ? vDye.rgb : vec3(1.0));`,
      rough: `${TINT.rough}
      if (vPart > 0.5 && vPart < 1.5) { roughnessFactor = 0.2; metalnessFactor = 0.35; }
      if (vPart > 1.5) { roughnessFactor = vPart > 2.5 ? 0.06 : 0.25; metalnessFactor = 0.0; }`,
      // Headlights by night, brakes when it brakes
      emissive: `if (vPart > 1.5 && vPart < 2.5)
        totalEmissiveRadiance += unroot(vTint.rgb) * (vTint.g < 0.4 ? 0.35 + uNight * 1.6 + vDye.a * 5.0 : 0.5 + uNight * 7.0);`,
    },
  );
export const darkGlass = () =>
  surface(
    {
      color: "#0a0f14",
      roughness: 0.05,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    },
    { name: "glass" },
  );

// --- Fur: thin shells around the skin, more of them where the machine can ---------
export function fur(long: number) {
  // How many there are now (`hair` in pace.ts)
  const uShells = { value: 12 };
  const material = surface(
    { transparent: false, alphaToCoverage: true },
    {
      ...TINT,
      name: "fur",
      uniforms: { uShells, uLong: { value: long } },
      vertexHead: `${TINT.vertexHead} attribute float fur; uniform float uShells, uLong; varying vec3 vHair; varying float vOut;`,
      vertex: `{
        float h = (float(gl_InstanceID) + 1.0) / uShells;
        vHair = position;
        vOut = fur < 0.02 ? -1.0 : h;
        // Hair leans down the way it grows
        vec3 lean = normalize(objectNormal + vec3(0.0, -0.75, -0.25) * h);
        transformed += lean * h * fur * uLong;
      }`,
      head: `${TINT.head} varying vec3 vHair; varying float vOut;`,
      color: `if (vOut < 0.0) discard;
      vec3 side = abs(vFace);
      vec2 spot = side.x > side.z ? vHair.zy : side.y > 0.8 ? vHair.xz : vHair.xy;
      vec2 strand = texture2D(uNoise, spot * vec2(3.4, 1.5)).ba;
      float tuft = texture2D(uNoise, spot * vec2(0.9, 0.35)).g;
      float reach = 0.25 + 0.55 * strand.x + 0.5 * (tuft - 0.4);
      if (reach < vOut * 0.95) discard;
      diffuseColor.rgb = unroot(vTint.rgb) * mix(0.42, 1.45, vOut) * (0.75 + 0.5 * tuft);`,
      rough: "roughnessFactor = 0.62; metalnessFactor = 0.0;",
      emissive: `{
        // The low sun shines through the tips
        float rim = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * rim * rim * rim * vOut * 0.5 * (1.0 - uNight * 0.8);
      }`,
    },
  );
  return { material, uShells };
}
