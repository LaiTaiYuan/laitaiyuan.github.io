import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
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

// One impossible sum (0 / 0, the root of a negative number) makes a pixel that
// is no colour at all, and a glow spreads it over the whole picture
export const LIMIT = `outgoingLight = min(max(outgoingLight, 0.0), 60.0);
  #include <opaque_fragment>`;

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
  parameters: MeshStandardMaterialParameters & {
    clearcoat?: number;
    clearcoatRoughness?: number;
  },
  patch: Patch,
) {
  const material = parameters.clearcoat
    ? new MeshPhysicalMaterial(parameters)
    : new MeshStandardMaterial(parameters);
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
      .replace("#include <opaque_fragment>", LIMIT);
  };
  material.customProgramCacheKey = () => patch.name;
  return material;
}

// --- Sculpted things: colour and gloss are on their points ---------------------
const TINT = {
  vertexHead: "attribute vec4 tint; varying vec4 vTint;",
  world: "vTint = tint;",
  head: `varying vec4 vTint; uniform vec3 uDye;
  // Just outside the edge of a small triangle a colour can come out below 0
  vec3 unroot(vec3 c) { c = max(c, 0.0); return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }`,
  color: `diffuseColor.rgb = unroot(vTint.rgb) * uDye;
  #ifdef USE_INSTANCING_COLOR
  diffuseColor.rgb *= vColor;
  #endif`,
  rough: `roughnessFactor = mix(0.95, 0.12, vTint.a);
  metalnessFactor = smoothstep(0.93, 0.97, vTint.a);`,
};
const dyed = (color?: string) => ({
  uDye: { value: new Color(color ?? "#fff") },
});

export const sculpted = (dye?: string) =>
  surface({}, { ...TINT, name: "sculpted", uniforms: dyed(dye) });

// Built out of the pieces in ../worldKit.ts, some of which shine by themselves
export const built = () =>
  surface(
    {},
    {
      ...TINT,
      name: "built",
      uniforms: dyed(),
      vertexHead: `${TINT.vertexHead} attribute float glow; varying float vGlow;`,
      world: `${TINT.world} vGlow = glow;`,
      head: `${TINT.head} varying float vGlow;`,
      color: `${TINT.color}
      diffuseColor.rgb *= 0.8 + 0.35 * texture2D(uNoise, (abs(vFace.y) > 0.5 ? vWorld.xz : vec2(vWorld.x + vWorld.z, vWorld.y)) * 0.13).g;`,
      emissive:
        "totalEmissiveRadiance += diffuseColor.rgb * vGlow * mix(0.45, 3.2, uNight);",
    },
  );
// Car paint; the finest machines give it a coat of clear lacquer
export const lacquer = (dye: string, fine: boolean) =>
  surface(
    {
      envMapIntensity: 1.25,
      ...(fine ? { clearcoat: 1, clearcoatRoughness: 0.04 } : {}),
    },
    {
      ...TINT,
      name: `lacquer-${fine}`,
      uniforms: dyed(dye),
      rough: `roughnessFactor = ${fine ? "0.38" : "0.2"}; metalnessFactor = 0.35;`,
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
      envMapIntensity: 1.6,
    },
    { name: "glass" },
  );
// Headlights by night, brakes when `uBrake` says so
export function lights() {
  const uBrake = { value: 0 };
  const material = surface(
    { roughness: 0.25 },
    {
      ...TINT,
      name: "lights",
      uniforms: { ...dyed(), uBrake },
      head: `${TINT.head} uniform float uBrake;`,
      emissive: `{
        bool back = vTint.g < 0.4;
        vec3 lamp = unroot(vTint.rgb);
        totalEmissiveRadiance += lamp * (back ? 0.35 + uNight * 1.6 + uBrake * 5.0 : 0.5 + uNight * 7.0);
      }`,
    },
  );
  return { material, uBrake };
}

// --- Fur: thin shells around the skin, more of them where the machine can ---------
export function fur(shells: number, long: number, dye?: string) {
  const material = surface(
    { transparent: false, alphaToCoverage: true },
    {
      ...TINT,
      name: "fur",
      defines: { SHELLS: shells.toFixed(1), LONG: long.toFixed(3) },
      uniforms: dyed(dye),
      vertexHead: `${TINT.vertexHead} attribute float fur; varying vec3 vHair; varying float vOut;`,
      vertex: `{
        float h = (float(gl_InstanceID) + 1.0) / SHELLS;
        vHair = position;
        vOut = fur < 0.02 ? -1.0 : h;
        // Hair leans down the way it grows
        vec3 lean = normalize(objectNormal + vec3(0.0, -0.75, -0.25) * h);
        transformed += lean * h * fur * LONG;
      }`,
      head: `${TINT.head} varying vec3 vHair; varying float vOut;`,
      color: `${TINT.color}
      if (vOut < 0.0) discard;
      vec3 side = abs(vFace);
      vec2 spot = side.x > side.z ? vHair.zy : side.y > 0.8 ? vHair.xz : vHair.xy;
      vec2 strand = texture2D(uNoise, spot * vec2(3.4, 1.5)).ba;
      float tuft = texture2D(uNoise, spot * vec2(0.9, 0.35)).g;
      float reach = 0.25 + 0.55 * strand.x + 0.5 * (tuft - 0.4);
      if (reach < vOut * 0.95) discard;
      diffuseColor.rgb *= mix(0.42, 1.45, vOut) * (0.75 + 0.5 * tuft);`,
      rough: "roughnessFactor = 0.62; metalnessFactor = 0.0;",
      emissive: `{
        // The low sun shines through the tips
        float rim = 1.0 - abs(dot(normalize(vViewPosition), normal));
        totalEmissiveRadiance += diffuseColor.rgb * rim * rim * rim * vOut * 0.5 * (1.0 - uNight * 0.8);
      }`,
    },
  );
  return material;
}
