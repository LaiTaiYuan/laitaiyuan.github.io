import {
  Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshDepthMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcColorFactor,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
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
  // What the sky sends down from each side (skylight in sky.ts)
  uSky: { value: Array.from({ length: 9 }, () => new Color(0)) },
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
// Light in the air that has a shape. One looks through more of it in the middle
// than at its edges, so those are soft; it ends softly above the ground too, and
// before one's eyes. `fall` is how fast there is less of it towards the top,
// `foot` how much of its height the soft end takes. Where the attribute `lies`
// is not 0 it is the light on the ground, that many times as strong, and uv.y
// goes outwards
export function haze(color: string, strength: number, fall = 0, foot = 0.05) {
  return new ShaderMaterial({
    ...LIGHT,
    side: DoubleSide,
    forceSinglePass: true, // or three prepares both sides anew every time
    uniforms: {
      uNight: shared.uNight,
      uColor: { value: new Color(color).convertLinearToSRGB() },
      uStrength: { value: strength },
      uFall: { value: fall },
      uFoot: { value: foot },
    },
    vertexShader: /* glsl */ `
      attribute float lies;
      varying vec3 vFrom, vSide; varying float vHigh, vLies;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vFrom = p.xyz;
        vSide = normalMatrix * normal;
        vHigh = uv.y;
        vLies = lies;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uNight, uStrength, uFall, uFoot;
      varying vec3 vFrom, vSide; varying float vHigh, vLies;
      void main() {
        float far = length(vFrom);
        float through = abs(dot(normalize(vSide), vFrom / max(far, 0.01)));
        // The darker it is, the more there is to see of it
        float light = uStrength * (1.0 + 0.45 * uNight)
          * (vLies > 0.0 ? vLies : through * through)
          * pow(clamp(1.0 - vHigh, 0.001, 1.0), uFall)
          * smoothstep(0.0, uFoot, vHigh) * smoothstep(0.3, 2.5, far);
        gl_FragColor = vec4(uColor * light, 1.0);
      }`,
  });
}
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

// Light. Three's own sums reckon with everything a material could be, and look
// up the sky five times for every point. Here there is one sun, one sky and
// three lamps, which nobody works out by day; and most of a city is rough: what
// the sky does to that are nine colours (skylight in sky.ts), not a picture
const LIGHT_HEAD = /* glsl */ `
  uniform vec3 uSky[9];
  // What the whole sky sends to a side that looks this way
  vec3 skylight(vec3 d) {
    return max(uSky[0] + uSky[1] * d.x + uSky[2] * d.y + uSky[3] * d.z
      + uSky[4] * (d.x * d.y) + uSky[5] * (d.y * d.z) + uSky[6] * (d.z * d.x)
      + uSky[7] * (d.x * d.x - d.z * d.z) + uSky[8] * (3.0 * d.y * d.y - 1.0), 0.0);
  }
  // 1 in the sun, 0 where something stands before it
  float sunlight() {
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    vec3 at = vDirectionalShadowCoord[0].xyz;
    at.z += directionalLightShadows[0].shadowBias;
    vec2 off = abs(at.xy - 0.5);
    if (receiveShadow && max(off.x, off.y) < 0.499 && at.z < 1.0) {
      // Four soft looks, turned against the grid: an edge without steps
      vec2 dot1 = directionalLightShadows[0].shadowRadius / directionalLightShadows[0].shadowMapSize;
      return 0.25 * (
        textureLod(directionalShadowMap[0], at + vec3(vec2(-0.9, -0.3) * dot1, 0.0), 0.0) +
        textureLod(directionalShadowMap[0], at + vec3(vec2(0.3, -0.9) * dot1, 0.0), 0.0) +
        textureLod(directionalShadowMap[0], at + vec3(vec2(0.9, 0.3) * dot1, 0.0), 0.0) +
        textureLod(directionalShadowMap[0], at + vec3(vec2(-0.3, 0.9) * dot1, 0.0), 0.0));
    }
    #endif
    return 1.0;
  }`;
const LIGHTS = /* glsl */ `{
    vec3 eye = normalize(vViewPosition);
    // Where a surface bends within one dot it glitters less
    vec3 bend = max(abs(dFdx(nonPerturbedNormal)), abs(dFdy(nonPerturbedNormal)));
    float dull = min(max(roughnessFactor, 0.0525) + max(max(bend.x, bend.y), bend.z), 1.0);
    float soft = dull * dull, soft2 = soft * soft;
    vec3 dye = diffuseColor.rgb * (1.0 - metalnessFactor);
    vec3 gloss = mix(vec3(0.04), diffuseColor.rgb, metalnessFactor);
    float nv = clamp(dot(normal, eye), 0.0, 1.0);
    vec3 facing = inverseTransformDirection(normal, viewMatrix);

    vec3 sun = directionalLights[0].direction;
    float nl = dot(normal, sun);
    if (nl > 0.0) {
      vec3 light = directionalLights[0].color * (nl * sunlight());
      vec3 between = normalize(sun + eye);
      float nh = clamp(dot(normal, between), 0.0, 1.0);
      float away = 1.0 - clamp(dot(eye, between), 0.0, 1.0);
      vec3 back = gloss + (1.0 - gloss) * (away * pow4(away));
      float spread = nh * nh * (soft2 - 1.0) + 1.0;
      float seen = 0.5 / max(nl * sqrt(soft2 + (1.0 - soft2) * nv * nv) + nv * sqrt(soft2 + (1.0 - soft2) * nl * nl), 1e-5);
      reflectedLight.directDiffuse += light * dye * RECIPROCAL_PI * (1.0 - back);
      reflectedLight.directSpecular += light * back * (seen * RECIPROCAL_PI * soft2 / (spread * spread));
    }

    // How much of what it mirrors comes back (a fit by B. Karis)
    vec4 r = dull * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
    float edge = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
    vec3 back = gloss * (r.z - 1.04 * edge) + (r.w + 1.04 * edge);
    vec3 way = normalize(mix(inverseTransformDirection(reflect(-eye, normal), viewMatrix), facing, soft2));
    vec3 there = skylight(way);
    #ifdef ENVMAP_TYPE_CUBE_UV
    if (dull < 0.6)
      there = mix(textureCubeUV(envMap, way, dull).rgb * envMapIntensity, there, smoothstep(0.4, 0.6, dull));
    #endif
    reflectedLight.indirectDiffuse += dye * (1.0 - back) * skylight(facing);
    reflectedLight.indirectSpecular += back * there;

    if (uNight > 0.25) {
      vec3 look = normalize(cameraPosition - vWorld);
      for (int k = 0; k < 3; k++) {
        vec3 to = uLamps[k].xyz - vWorld;
        float far = max(length(to), 0.1);
        to /= far;
        float fade = clamp(1.0 - pow4(far / (k < 2 ? 22.0 : 46.0)), 0.0, 1.0);
        float power = uLamps[k].w * fade * fade * pow(far, k < 2 ? -1.6 : -1.2) * clamp(dot(facing, to), 0.0, 1.0);
        if (k == 2) power *= smoothstep(0.765, 1.0, -dot(to, uAhead));
        vec3 light = power * (k < 2 ? vec3(1.0, 0.46, 0.13) : vec3(1.0, 0.87, 0.66));
        float mirrored = clamp(dot(facing, normalize(to + look + vec3(0.0, 1e-4, 0.0))), 0.0, 1.0);
        float spread = mirrored * mirrored * (soft2 - 1.0) + 1.0;
        reflectedLight.directDiffuse += light * dye * RECIPROCAL_PI;
        reflectedLight.directSpecular += light * gloss * min(soft2 / (4.0 * PI * spread * spread), 40.0);
      }
    }
  }`;

// What casts the shadows. Three has one material for that, and would look for
// another of its shaders each time a crowd (instances) follows a house, or
// somebody with bones follows a crowd
export const shade = {
  crowd: new MeshDepthMaterial(),
  body: new MeshDepthMaterial(),
};

// A city that is closed: what outlives it would keep all of it in memory. The
// next one may be on its way already, with a noise of its own
export const forget = (noise: DataTexture) => {
  for (const material of Object.values(shade)) material.dispose();
  noise.dispose();
  if (shared.uNoise.value === noise) shared.uNoise.value = null;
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
      .replace("#include <envmap_physical_pars_fragment>", "")
      .replace("#include <lights_physical_pars_fragment>", "")
      .replace("#include <shadowmap_pars_fragment>", `$&\n${LIGHT_HEAD}`)
      .replace("#include <lights_physical_fragment>", "")
      .replace("#include <lights_fragment_begin>", LIGHTS)
      .replace("#include <lights_fragment_maps>", "")
      .replace("#include <lights_fragment_end>", "")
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
