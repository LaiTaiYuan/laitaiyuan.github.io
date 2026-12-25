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
  ShaderChunk,
  ShaderMaterial,
  Vector3,
  Vector4,
  ZeroFactor,
} from "three";
import type {
  MeshStandardMaterialParameters,
  Texture,
  WebGLProgramParametersWithUniforms,
} from "three";
import { dice } from "../worldKit";
import { GRAIN, page } from "./grain";

// Surfaces of LAI CITY. All of them are three's own physically based material,
// lit by the same sun and sky, with the detail (asphalt, windows with rooms
// behind them, hair) worked out in the shader instead of downloaded.

export const shared = {
  uTime: { value: 0 },
  uNight: { value: 0 }, // 0 by day, 1 when every lamp is on
  uWet: { value: 0.35 },
  uRain: { value: 0 }, // 1 when it pours (rain.ts)
  uSoak: { value: 0 }, // how wet the lion is from it
  uNoise: { value: null as Texture | null },
  // By night: the two lamps closest to him and his headlights, each with where
  // it is and how strong (below 0 it only glitters); and the way the headlights
  // look
  uLamps: { value: [new Vector4(), new Vector4(), new Vector4()] },
  uAhead: { value: new Vector3(0, 0, 1) },
  // What the sky sends down from each side (skylight in sky.ts)
  uSky: { value: new Float32Array(27) }, // nine colours
  // 1 where nothing glows by itself (glow.ts) and light has to be painted
  // around the sun and the lamps
  uGlare: { value: 1 },
  // What shiny things mirror of the sky, and how bright (sky.ts)
  uHeaven: { value: null as Texture | null },
  uAmbient: { value: 1 },
  // The air: the sky just above the horizon and a little higher, where the sun
  // is and its colour, and how much of the air one sees a metre
  uAirLow: { value: new Color() },
  uAirMiddle: { value: new Color() },
  uAirSun: { value: new Color() },
  uSunWay: { value: new Vector3(0, 1, 0) },
  uAir: { value: 0.001 },
  uSail: { value: 0 }, // how dark it is in the shadow of a cloud
  uSunLight: { value: new Color() }, // how bright the sun is just now
  // Maps of the ground (floor.ts): how much of the sky it sees, and what light
  // falls on it by night
  uOpen: { value: null as Texture | null },
  uLit: { value: null as Texture | null },
  // What things are made of, seen from close by (grain.ts)
  uGrain: { value: null as Texture | null },
  // How the crowd moves (bakeMoves in cast.ts)
  uMoves: { value: null as Texture | null },
};

// What is far away goes over into the sky behind it: into the light around the
// sun on that side, into blue on the other. There is less air the higher one gets
export const AIR = /* glsl */ `
  uniform vec3 uAirLow, uAirMiddle, uAirSun, uSunWay; uniform float uAir, uGlare;
  vec3 horizon(vec3 d) {
    float s = max(dot(d, uSunWay), 0.0), s2 = s * s;
    float beside = max(dot(normalize(d.xz + 1e-4), normalize(uSunWay.xz)), 0.0);
    return mix(uAirLow, uAirMiddle, 0.55 * (1.0 - beside * beside)) + uAirSun * 0.3 * s2 * s2 * s2 * s;
  }
  float hazy(vec3 way) {
    float rise = way.y * 0.0075;
    float thin = abs(rise) > 0.001 ? (1.0 - exp(-rise)) / rise : 1.0;
    return 1.0 - exp(-uAir * length(way) * thin * exp(-max(cameraPosition.y, 0.0) * 0.0075));
  }
  vec3 air(vec3 c, vec3 way) {
    return mix(c, horizon(way / max(length(way), 0.01)) * 0.94, hazy(way));
  }`;

// How light becomes colour on a screen: just as it is up to a light grey, then
// softly towards white. The curve that films are fond of (ACES) makes a blue sky
// violet, and everything under it (a fit to the one by H. Uchimura)
ShaderChunk.tonemapping_pars_fragment =
  ShaderChunk.tonemapping_pars_fragment.replace(
    "vec3 CustomToneMapping( vec3 color ) { return color; }",
    `vec3 CustomToneMapping( vec3 color ) {
      vec3 x = max(color * toneMappingExposure, 0.0);
      return min(x * (1.7572 * x + 0.6045) / (x * (1.768 * x + 0.3274) + 0.8504), 1.0);
    }`,
  );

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
  // It is soft anyway: looking along the street with more than one look for each
  // dot would only cost time
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// What has holes in it, bars or leaves: a dot of the screen they cover half is
// half theirs. They are never brighter than white themselves, and what they
// cover, a lamp or the sun in a window, is not seen any more (the fourth number,
// see below, is 1 for them)
export const COVER = {
  side: DoubleSide,
  alphaToCoverage: true,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: ZeroFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneFactor,
} as const;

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
// (glow.ts): 1 is not bright at all, 0 is 64 times as bright as white. Where
// nothing glows the picture goes straight to the screen, and nobody may see
// through it there: not the page behind it, nor a photo
export const bright = (light: string) => `{
    float much = dot(${light}, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor.a = max(uGlare, 1.0 - smoothstep(1.2, 1.7, much) * log2(max(much, 1.0)) / 6.0);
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
const SKYLIGHT = /* glsl */ `
  uniform vec3 uSky[9];
  // What the whole sky sends to a side that looks this way
  vec3 skylight(vec3 d) {
    return max(uSky[0] + uSky[1] * d.x + uSky[2] * d.y + uSky[3] * d.z
      + uSky[4] * (d.x * d.y) + uSky[5] * (d.y * d.z) + uSky[6] * (d.z * d.x)
      + uSky[7] * (d.x * d.x - d.z * d.z) + uSky[8] * (3.0 * d.y * d.y - 1.0), 0.0);
  }
  // Clouds sail past the sun, and their shadows over the town
  uniform float uSail;
  float cloudless() {
    vec2 at = vWorld.xz - uSunWay.xz * (vWorld.y / max(uSunWay.y, 0.2));
    return 1.0 - uSail * smoothstep(0.55, 0.68, textureLod(uNoise, at / 900.0 + uTime * vec2(0.0055, 0.002), 0.0).r);
  }
  uniform sampler2D uOpen, uLit;
  vec2 onFloor() { return vWorld.xz / 600.0 + 0.5; }
  // How much of the sky a place sees: what stands next to it takes some away,
  // less the higher one is
  vec2 openness() {
    vec2 seen = textureLod(uOpen, onFloor(), 0.0).rg;
    return mix(seen, vec2(1.0), vec2(smoothstep(2.6, 4.6, vWorld.y), clamp(vWorld.y / 26.0, 0.0, 1.0)));
  }
  // What the lamps and the shops of the whole street throw on the ground, and on
  // whoever stands there
  vec3 streetlight(float up) {
    return textureLod(uLit, onFloor(), 0.0).rgb * (smoothstep(0.25, 0.95, uNight) * smoothstep(9.0, 2.0, vWorld.y) * (0.62 + 0.38 * up));
  }
  // One of the three lamps close by: how bright it is here, and the way to it
  vec4 lamp(int k, vec3 facing) {
    vec3 to = uLamps[k].xyz - vWorld;
    float far = max(length(to), 0.1);
    to /= far;
    float fade = clamp(1.0 - pow4(far / (k < 2 ? 22.0 : 46.0)), 0.0, 1.0);
    float power = abs(uLamps[k].w) * fade * fade * pow(far, k < 2 ? -1.6 : -1.2) * clamp(dot(facing, to), 0.0, 1.0);
    if (k == 2) power *= smoothstep(0.765, 1.0, -dot(to, uAhead));
    return vec4(to, power);
  }
  vec3 lampHue(int k) { return k < 2 ? vec3(1.0, 0.56, 0.25) : vec3(1.0, 0.87, 0.66); }`;
const LIGHT_HEAD = /* glsl */ `
  ${SKYLIGHT}
  // Four soft looks, turned against the grid: an edge without steps. Among
  // leaves nobody sees the steps
  #ifdef LEAVES
  #define FOUR(map, at, dots) textureLod(map, at, 0.0)
  #else
  #define FOUR(map, at, dots) 0.25 * ( \
    textureLod(map, at + vec3(vec2(-0.9, -0.3) * dots, 0.0), 0.0) + \
    textureLod(map, at + vec3(vec2(0.3, -0.9) * dots, 0.0), 0.0) + \
    textureLod(map, at + vec3(vec2(0.9, 0.3) * dots, 0.0), 0.0) + \
    textureLod(map, at + vec3(vec2(-0.3, 0.9) * dots, 0.0), 0.0))
  #endif
  // 1 in the sun, 0 where something stands before it: near him on the fine map,
  // and from its edges on on the wide one (shadows.ts)
  float sunlight() {
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
    if (!receiveShadow) return 1.0;
    vec3 at = vDirectionalShadowCoord[0].xyz;
    vec2 off = abs(at.xy - 0.5);
    float edge = smoothstep(0.43, 0.495, max(off.x, off.y));
    float near = 1.0, far = 1.0;
    if (edge < 1.0) {
      at.z += directionalLightShadows[0].shadowBias;
      vec2 dots = 1.35 / directionalLightShadows[0].shadowMapSize;
      near = FOUR(directionalShadowMap[0], at, dots);
    }
    if (edge > 0.0) {
      at = vDirectionalShadowCoord[1].xyz;
      off = abs(at.xy - 0.5);
      if (max(off.x, off.y) < 0.497) {
        at.z += directionalLightShadows[1].shadowBias;
        vec2 dots = 1.0 / directionalLightShadows[1].shadowMapSize;
        far = FOUR(directionalShadowMap[1], at, dots);
      }
    }
    return mix(near, far, edge);
    #else
    return 1.0;
    #endif
  }
  uniform samplerCube uHeaven; uniform float uAmbient;
  #ifdef LEAVES
  varying vec3 vLight, vSunny, vSheen; varying vec4 vAir;
  #endif
  #ifdef ACROSS
  // A window does not only mirror the sky, but the other side of the street: a
  // row of houses that is not there, with their own windows
  vec3 across(vec3 way, vec3 sky) {
    float out1 = dot(way, vFace);
    if (out1 < 0.02 || abs(vFace.y) > 0.5) return sky;
    vec3 hit = vWorld + way * (24.0 / out1);
    float along = dot(hit, vec3(vFace.z, 0.0, -vFace.x)), id = floor(along / 8.5);
    float chance = hash1(vec2(id, floor(dot(vWorld, vFace) / 84.0)));
    if (hit.y > 8.0 + 17.0 * chance * chance) return sky;
    vec3 c = mix(vec3(0.4, 0.34, 0.28), vec3(0.24, 0.27, 0.3), fract(chance * 7.3));
    c *= skylight(-vFace) * 0.55 + 0.12 * directionalLights[0].color * max(-dot(inverseTransformDirection(directionalLights[0].direction, viewMatrix), vFace), 0.0);
    vec2 grid = vec2(along / 2.8, hit.y / 3.3), g = abs(fract(grid) - 0.5), soft = fwidth(grid) + 0.02;
    float fine = smoothstep(0.8, 0.2, max(soft.x, soft.y));
    float hole = smoothstep(0.32 + soft.x, 0.32 - soft.x, g.x) * smoothstep(0.27 + soft.y, 0.27 - soft.y, g.y) * step(3.6, hit.y);
    vec3 glow = vec3(1.0, 0.72, 0.42) * (0.6 * uNight * step(0.5, hash1(floor(grid) + 0.7)));
    c = mix(c, c * 0.35 + glow, mix(0.32, hole, fine));
    if (hit.y < 3.4) c = mix(c * 0.5, vec3(0.8, 0.7, 0.58) * (0.12 + 0.8 * uNight), 0.55);
    if (hit.y < 0.0) c = vec3(0.075) * skylight(vec3(0.0, 1.0, 0.0));
    return air(c, hit - vWorld);
  }
  #endif`;
const LIGHTS = /* glsl */ `
  #ifdef LEAVES
  // The rest is known from the corners of each twig (LEAFY)
  reflectedLight.indirectDiffuse += vSheen + diffuseColor.rgb * (vLight + (vSunny.g > 0.0 ? vSunny * sunlight() : vec3(0.0)));
  #else
  {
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
      vec3 light = directionalLights[0].color * (nl * sunlight() * cloudless());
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
    if (dull < 0.6) {
      // How wide the piece of the sky is that comes back, in dots of its picture
      vec3 clear = textureLod(uHeaven, way, 7.35 + 2.0 * log2(dull)).rgb * uAmbient;
      there = mix(clear, there, smoothstep(0.4, 0.6, dull));
    }
    #ifdef ACROSS
    if (dull < 0.3) there = across(way, there);
    #endif
    // Under a white sky a wet street would shine like snow, did not the houses
    // stand between it and the horizon
    there *= 1.0 - 0.6 * uRain * max(facing.y, 0.0) * exp(-6.0 * max(way.y, 0.0));
    vec2 open = openness();
    float sees = open.x * open.y;
    reflectedLight.indirectDiffuse += dye * (1.0 - back) * skylight(facing) * sees;
    reflectedLight.indirectSpecular += back * there * mix(sees, 1.0, 0.35);

    if (uNight > 0.25) {
      reflectedLight.directDiffuse += streetlight(facing.y) * dye;
      vec3 look = normalize(cameraPosition - vWorld);
      for (int k = 0; k < 3; k++) {
        vec4 near = lamp(k, facing);
        vec3 light = near.w * lampHue(k);
        float mirrored = clamp(dot(facing, normalize(near.xyz + look + vec3(0.0, 1e-4, 0.0))), 0.0, 1.0);
        float spread = mirrored * mirrored * (soft2 - 1.0) + 1.0;
        // That of a street lamp is on the map already: here it only glitters
        if (uLamps[k].w > 0.0) reflectedLight.directDiffuse += light * dye * RECIPROCAL_PI;
        reflectedLight.directSpecular += light * gloss * min(soft2 / (4.0 * PI * spread * spread), 40.0);
      }
    }
  }
  #endif`;

// Leaves are many, thin, and one behind the other: every dot of the screen is
// painted several times over. So all that is the same for a whole twig is worked
// out at its corners. It is lit as the round crown it belongs to, not as the
// leaf that it is, so nothing is lost by that. `deep` is how much light still
// gets there between the others
export const LEAFY = {
  vertexHead: /* glsl */ `
    uniform float uTime, uNight; uniform sampler2D uNoise;
    uniform vec4 uLamps[3]; uniform vec3 uAhead, uSunLight;
    varying vec3 vLight, vSunny, vSheen; varying vec4 vAir;
    ${AIR}
    ${SKYLIGHT}`,
  world: /* glsl */ `{
    vec3 way = vWorld - cameraPosition, sky = skylight(vFace);
    float high = length(way), sees = 1.0;
    vec3 d = way / max(high, 0.01);
    { vec2 open = openness(); sees = open.x * open.y; }
    vSheen = 0.042 * sky * mix(sees, 1.0, 0.35);
    // The low sun shines through them
    float through = pow(max(dot(d, uSunWay), 0.0), 3.0);
    vLight = 0.95 * sky * sees + uAirSun * (0.9 * through * deep) + 0.05 * (1.0 - uNight);
    if (uNight > 0.25) {
      vLight += streetlight(vFace.y);
      for (int k = 0; k < 3; k++)
        if (uLamps[k].w > 0.0) vLight += lamp(k, vFace).w * lampHue(k) * RECIPROCAL_PI;
    }
    float dim = 0.28 + 0.86 * deep;
    vLight *= dim;
    vSunny = uSunLight * (0.95 * RECIPROCAL_PI * dim * max(dot(vFace, uSunWay), 0.0) * cloudless());
    vAir = vec4(horizon(d) * 0.94, hazy(way));
  }`,
};

// What casts the shadows. Three has one material for that, and would look for
// another of its shaders each time a crowd (instances) follows a house, or
// somebody with bones follows a crowd
export const shade = {
  crowd: new MeshDepthMaterial(),
  dyed: new MeshDepthMaterial(), // a crowd in which each has a colour of three's
  body: new MeshDepthMaterial(),
  folk: new MeshDepthMaterial(),
};

// Somebody of the crowd bends where the picture of all moves says so. `act` is
// the line of it, and what he has with him: a bit for each thing, whose `part`
// is 4 or more
const BEND_HEAD = /* glsl */ `
  uniform highp sampler2D uMoves;
  attribute vec4 skinIndex, skinWeight, act; attribute float part;`;
const BEND = /* glsl */ `
  vec4 bend0 = vec4(0.0), bend1 = vec4(0.0), bend2 = vec4(0.0);
  {
    float one = 1.0 / float(textureSize(uMoves, 0).x);
    for (int k = 0; k < 4; k++) {
      float w = skinWeight[k];
      if (w <= 0.0) continue;
      vec2 at = vec2((skinIndex[k] * 3.0 + 0.5) * one, act.x);
      bend0 += w * textureLod(uMoves, at, 0.0);
      bend1 += w * textureLod(uMoves, at + vec2(one, 0.0), 0.0);
      bend2 += w * textureLod(uMoves, at + vec2(2.0 * one, 0.0), 0.0);
    }
    float all = 1.0 / dot(skinWeight, vec4(1.0));
    bend0 *= all; bend1 *= all; bend2 *= all;
  }`;
const BENT = /* glsl */ `{
    vec4 spot = vec4(position, 1.0);
    transformed = vec3(dot(bend0, spot), dot(bend1, spot), dot(bend2, spot));
    int thing = int(part + 0.5) - 4;
    if (thing >= 0 && ((int(act.y + 0.5) >> thing) & 1) == 0) transformed = vec3(0.0, 1.0, 0.0);
  }`;
shade.folk.onBeforeCompile = (shader) => {
  shader.uniforms.uMoves = shared.uMoves;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${BEND_HEAD}`)
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\n${BEND}${BENT}`,
    );
};
shade.folk.customProgramCacheKey = () => "folk";

// The pictures one city is painted with. Two may be on their way at once (closed
// and opened again while it loads), so each puts its own in place before it
// paints, and takes them away when it is closed: what outlives a city would keep
// all of it in memory
type Own = Record<
  "uNoise" | "uGrain" | "uMoves" | "uOpen" | "uLit" | "uHeaven",
  Texture
>;
export const claim = (own: Partial<Own>) => {
  for (const [name, texture] of Object.entries(own))
    (shared[name as keyof Own] as { value: Texture | null }).value = texture;
};
export const forget = (own: Own) => {
  for (const material of Object.values(shade)) material.dispose();
  for (const [name, texture] of Object.entries(own)) {
    const place = shared[name as keyof Own] as { value: Texture | null };
    if (place.value === texture) place.value = null;
    texture.dispose();
  }
};

type Patch = {
  name: string;
  uniforms?: Record<string, { value: unknown }>;
  defines?: Record<string, number | string>;
  vertexHead?: string;
  start?: string; // before anything is reckoned with the normal (`objectNormal`)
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
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>\n${patch.start ?? ""}`,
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
        uniform float uTime, uNight, uWet, uRain, uSoak;
        uniform sampler2D uNoise;
        uniform vec4 uLamps[3]; uniform vec3 uAhead;
        ${AIR}
        ${GRAIN}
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
      .replace(
        "#include <opaque_fragment>",
        `#ifdef LEAVES
        outgoingLight = mix(outgoingLight, vAir.rgb, vAir.a);
        #else
        outgoingLight = air(outgoingLight, vWorld - cameraPosition);
        #endif
        ${LIMIT}`,
      );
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

// What everybody wears, worked out from the spot on them as they were sculpted
// (scripts/city/lion.py), so that it goes along with every move
const CLOTH = {
  vertexHead: "varying vec4 vOn;",
  world: "vOn = vec4(position, part);",
  head: /* glsl */ `
  varying vec4 vOn;
  // Cloth gives way in folds that wander: 1 on top of one, 0 between them
  float folds(vec3 p, bool legs) {
    // Up and down on the chest, across where it piles up over the shoes
    float low = legs ? smoothstep(0.75, 0.2, p.y) : 0.0;
    vec2 way = mix(vec2(1.5, 0.95), vec2(0.8, 3.2), low);
    vec2 one = vec2(p.x + 0.55 * p.z + 0.35 * p.y, p.y - 0.3 * abs(p.x));
    vec2 two = vec2(p.z - 0.55 * p.x - 0.3 * p.y, p.y);
    float a = (texture2D(uNoise, one * way).r - 0.5) * 11.0;
    float b = (texture2D(uNoise, two * way.yx + 0.37).r - 0.5) * 11.0;
    float c = texture2D(uNoise, (one + two) * way * 0.9 + 0.71).g - 0.5;
    return exp(-a * a) * 0.65 + exp(-b * b) * 0.5 + c * 0.8;
  }
  // It leans the way they rise: \`up\` is how much from this dot to the next one
  // across and to the next one up (after M. Mikkelsen)
  vec3 leant(vec3 way, vec2 up) {
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
    vec3 r1 = cross(dy, way), r2 = cross(way, dx);
    float det = dot(dx, r1);
    up = clamp(up * 0.0065, -0.02, 0.02);
    return normalize(abs(det) * way - sign(det) * (up.x * r1 + up.y * r2));
  }
  // Trainers: a rubber sole and cap, sewn pieces, another colour at the heel.
  // Streets are not clean
  vec3 trainers(vec3 on, vec3 upper, vec3 second, bool laces, float dirt) {
    vec2 foot = vec2(abs(on.x) - 0.123, on.z + 0.012);
    foot = vec2(foot.x * 0.993 + foot.y * 0.12, foot.y * 0.993 - foot.x * 0.12);
    float sole = on.y - 0.046;
    float cap = foot.y - 0.172 + 2.2 * foot.x * foot.x;
    float eyes = max(abs(foot.x) - 0.043, max(foot.y - 0.128, 0.072 - on.y));
    float heel = max(foot.y + 0.022, 0.05 - on.y);
    vec3 c = mix(upper, second, smoothstep(0.002, -0.002, heel));
    c = mix(c, second * 0.6, smoothstep(0.128, 0.136, on.y));
    if (cap > 0.0 || sole < 0.0) c = vec3(0.62, 0.6, 0.54);
    c *= 1.0 - 0.55 * exp(-pow2(sole / 0.0022)) - 0.45 * exp(-pow2(cap / 0.002)) * step(0.0, sole)
      - 0.4 * exp(-pow2(eyes / 0.002)) - 0.3 * exp(-pow2(heel / 0.002));
    c = mix(c, second, 0.8 * (1.0 - smoothstep(0.002, 0.004, abs(on.y - 0.03))));
    if (laces && on.y > 0.085 && foot.y > -0.01 && foot.y < 0.13) c = vec3(0.75);
    return c * mix(vec3(1.0), vec3(0.7, 0.62, 0.52), smoothstep(0.075, 0.0, on.y) * smoothstep(0.35, 0.65, dirt));
  }
  float rise; int cloth;`,
  // Shirts and trousers of people one is near to; \`near\` is how near
  color: (near: string) => /* glsl */ `
  cloth = int(vOn.w + 0.5);
  if (${near} > 18.0) cloth = -1;
  if (cloth == 1 || cloth == 2) {
    rise = folds(vOn.xyz, cloth == 2);
    diffuseColor.rgb *= mix(0.66, 1.16, clamp(rise, 0.0, 1.0));
    // Seams down the sides
    if (cloth == 2 && vOn.y < 0.95)
      diffuseColor.rgb *= 1.0 - 0.45 * exp(-pow2((vOn.z - (abs(vOn.x) > 0.118 ? 0.004 : -0.012)) / 0.004));
  }`,
  normal:
    "if (cloth == 1 || cloth == 2) normal = leant(normal, vec2(folds(vOn.xyz + dFdx(vOn.xyz), cloth == 2), folds(vOn.xyz + dFdy(vOn.xyz), cloth == 2)) - rise);",
};

// Everybody the lion talks to. Each `part` of a body has its own dye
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
      vertexHead: `${TINT.vertexHead} ${CLOTH.vertexHead} attribute float part; uniform vec3 uDyes[4]; varying vec3 vDye;`,
      world: `${TINT.world} ${CLOTH.world} vDye = uDyes[int(part + 0.5)];`,
      head: `${TINT.head} ${CLOTH.head} varying vec3 vDye;`,
      color: `diffuseColor.rgb = unroot(vTint.rgb) * vDye;
      ${CLOTH.color("length(vViewPosition)")}
      if (cloth == 0 && vOn.y < 0.3)
        diffuseColor.rgb = trainers(vOn.xyz, vec3(0.68, 0.67, 0.64), vec3(0.03, 0.03, 0.035), min(vTint.r, vTint.g) > 0.94, 0.5);`,
      normal: CLOTH.normal,
    },
  );

// The lion himself, who is before one's eyes all the time: `part` is 1 for his
// shirt, 2 for his dungarees, 3 for his shoes, 0 for all the rest of him
export const dressed = () =>
  surface(
    {},
    {
      ...TINT,
      name: "dressed",
      vertexHead: `${TINT.vertexHead} ${CLOTH.vertexHead} attribute float part; varying vec3 vOut;`,
      world: `${TINT.world} ${CLOTH.world} vOut = normal;`,
      head: /* glsl */ `${TINT.head} ${CLOTH.head} varying vec3 vOut;
      // Where the dungarees cover the shirt: below 0
      float bib(vec3 p) {
        float x = abs(p.x), d = p.y - 1.05;
        if (p.z > 0.0) {
          d = min(d, max(x - 0.128 + 0.1 * d, p.y - 1.3));
          return min(d, max(abs(x - 0.098) - 0.021, 1.2 - p.y));
        }
        d = min(d, max(x - 0.15 + 0.55 * d, p.y - 1.24));
        return min(d, max(abs(x - 0.03 - 0.36 * (p.y - 1.2)) - 0.021, 1.16 - p.y));
      }
      // A row of stitches as far as d from here
      float row(float d, float along) {
        float soft = fwidth(d), dash = along * 260.0, fine = fwidth(dash);
        float gap = mix(smoothstep(0.0, 0.18, abs(fract(dash) - 0.5) - 0.12), 0.68, clamp(fine * 1.6, 0.0, 1.0));
        return (1.0 - smoothstep(0.0009, 0.0009 + soft, abs(d))) * min(1.0, 0.0022 / max(soft, 0.0001)) * gap;
      }`,
      color: /* glsl */ `
      diffuseColor.rgb = unroot(vTint.rgb);
      vec3 on = vOn.xyz;
      cloth = vTint.a < 0.9 ? int(vOn.w + 0.5) : 0;
      if (cloth > 0) {
        float thread = grainAt(${page("denim")}, sideOf(normalize(vOut), on)).r;
        float big = texture2D(uNoise, vec2(on.x + on.z * 0.7, on.y) * 0.9).r;
        float small = texture2D(uNoise, vec2(on.x - on.z, on.y * 0.8) * 1.7 + 0.3).g;
        if (cloth == 2) {
          rise = folds(on, true);
          float x = abs(on.x), edge = bib(on);
          // Washed out over the knees, the seat and on top of every fold
          float worn = 0.2 + 0.42 * smoothstep(0.35, 0.7, big * 0.6 + small * 0.4)
            + 0.4 * smoothstep(0.17, 0.0, abs(on.y - 0.56)) * smoothstep(-0.02, 0.07, on.z)
            + 0.28 * smoothstep(0.12, 0.0, abs(on.y - 0.86)) * smoothstep(0.02, -0.09, on.z)
            + 0.34 * (rise - 0.45);
          // The seams: sides, insides, waist, middle, hem
          float side = on.y > 0.96 ? 9.0 : on.z - (x > 0.118 ? 0.004 : -0.012);
          float middle = on.y > 0.84 && on.y < 1.04 ? on.x : 9.0;
          float waist = on.y - 1.045;
          float hem = on.y - 0.186;
          float seam = min(min(abs(side), abs(middle)), min(abs(waist), abs(hem)));
          worn += 0.3 * exp(-pow2((seam - 0.009) / 0.006)) * (0.4 + small);
          // Pockets: one on his chest, two behind
          float bag = on.z > 0.0
            ? max(x - 0.066, abs(on.y - 1.16) - 0.052)
            : max(abs(x - 0.082) - 0.045, abs(on.y - 0.9) - 0.055);
          worn += 0.35 * smoothstep(0.004, 0.0, abs(bag));
          vec3 blue = mix(vec3(0.011, 0.05, 0.25), vec3(0.17, 0.33, 0.68), clamp(worn, 0.0, 1.0) * 0.72);
          blue *= 0.45 + 1.1 * thread;
          blue *= 1.0 - 0.5 * exp(-pow2(seam / 0.003)) - 0.35 * exp(-pow2(max(bag, 0.0) / 0.005)) * step(-0.002, bag);
          float about = on.x * 0.8 + on.z, along = on.x + on.y;
          float sewn = max(row(abs(side) - 0.0075, on.y), max(row(abs(waist) - 0.007, about), row(hem + 0.012, about)));
          sewn = max(sewn, max(row(edge + 0.007, along), row(edge + 0.013, along)));
          sewn = max(sewn, max(row(bag + 0.005, along), row(bag + 0.0105, along)));
          if (middle < 1.0) sewn = max(sewn, row(abs(middle) - 0.006, on.y));
          diffuseColor.rgb = mix(blue, vec3(0.72, 0.36, 0.05), sewn * 0.85);
        } else if (cloth == 1) {
          // Cotton, washed often
          rise = folds(on, false);
          diffuseColor.rgb = vec3(0.66, 0.64, 0.6) * (0.88 + 0.24 * thread) * (0.92 + 0.16 * big);
          // The hem of the sleeve
          float cuff = dot(vec3(abs(on.x), on.y, on.z) - vec3(0.309, 1.201, -0.025), vec3(0.448, -0.878, -0.062));
          if (abs(on.x) > 0.24) diffuseColor.rgb *= 1.0 - 0.3 * row(cuff + 0.021, on.z) - 0.18 * exp(-pow2((cuff + 0.028) / 0.003));
          // It goes into the dungarees
          diffuseColor.rgb *= 1.0 - 0.4 * smoothstep(0.022, 0.0, bib(on));
        } else
          diffuseColor.rgb = trainers(on, vec3(0.68, 0.67, 0.64) * (0.86 + 0.28 * thread), vec3(0.025, 0.075, 0.3), min(vTint.r, vTint.g) > 0.94, small);
        // Less light gets down between the folds
        if (cloth < 3) diffuseColor.rgb *= mix(0.72, 1.12, clamp(rise, 0.0, 1.0)) * (1.0 - 0.42 * uSoak);
      }`,
      rough: `${TINT.rough}\nroughnessFactor *= 1.0 - 0.4 * uSoak;`,
      normal: CLOTH.normal,
    },
  );

// The people of the city, however many they are (crowd.ts): `shirt` and `slacks`
// are what each of them wears, `act` what each does, `act.z` the colour of what
// he has with him, `shirt.a` the colour of his fur, `slacks.a` that of his shoes.
// Whoever stands right before the camera thins out, as he would only be in the way
export const folk = () =>
  surface(
    {},
    {
      ...TINT,
      name: "folk",
      vertexHead: `${TINT.vertexHead} ${CLOTH.vertexHead} ${BEND_HEAD} attribute vec4 shirt, slacks; varying vec3 vDye; varying float vNear;
      const vec3 FURS[12] = vec3[12](
        vec3(1.0), vec3(0.32, 0.36, 0.42), vec3(1.9, 1.75, 1.5), vec3(2.6, 3.1, 3.4),
        vec3(1.0), vec3(0.62, 1.05, 1.9), vec3(0.16, 0.2, 0.3), vec3(1.5, 1.75, 2.3),
        vec3(1.0), vec3(0.42, 0.42, 0.44), vec3(0.72, 0.5, 0.33), vec3(0.36, 0.22, 0.13));
      const vec3 HUES[8] = vec3[8](vec3(0.75, 0.04, 0.03), vec3(0.03, 0.14, 0.5), vec3(0.85, 0.42, 0.02), vec3(0.02, 0.02, 0.025), vec3(0.8, 0.78, 0.72), vec3(0.03, 0.3, 0.16), vec3(0.8, 0.22, 0.34), vec3(0.18, 0.32, 0.5));
      const vec3 SHOES[6] = vec3[6](vec3(0.66, 0.65, 0.62), vec3(0.025, 0.025, 0.03), vec3(0.3, 0.31, 0.33), vec3(0.19, 0.1, 0.05), vec3(0.03, 0.06, 0.2), vec3(0.42, 0.05, 0.04));`,
      start: `${BEND}
      objectNormal = vec3(dot(bend0.xyz, normal), dot(bend1.xyz, normal), dot(bend2.xyz, normal));`,
      vertex: BENT,
      world: `${TINT.world} ${CLOTH.world}
      {
        int p = int(part + 0.5);
        vDye = p == 1 ? shirt.rgb : p == 2 ? slacks.rgb : vec3(1.0);
        // Fur: his face and his hands, but not his eyes and his shoes
        if (p == 3 || (p == 0 && position.y > 1.2)) vDye = FURS[int(shirt.a + 0.5)];
        else if (p == 0) vDye = SHOES[int(slacks.a + 0.5)];
        // White things of his own are of his colour
        if (p > 3 && min(tint.r, min(tint.g, tint.b)) > 0.97) vDye = HUES[int(act.z + 0.5) & 7];
        // A raincoat has long sleeves (the ninth of what he may have, crowd.ts)
        if (p == 3 && ((int(act.y + 0.5) >> 8) & 1) == 1 && position.y > 0.84 && position.y < 1.32) {
          vTint = vec4(1.0, 1.0, 1.0, 0.6);
          vDye = shirt.rgb;
        }
        vNear = distance(cameraPosition.xz, (modelMatrix * instanceMatrix[3]).xz);
      }`,
      head: `${TINT.head} ${CLOTH.head} varying vec3 vDye; varying float vNear;`,
      color: `if (vNear < 1.6 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > (vNear - 0.8) / 0.8) discard;
      diffuseColor.rgb = unroot(vTint.rgb) * vDye;
      ${CLOTH.color("vNear")}
      if (vOn.w < 0.5 && vOn.y < 0.3)
        diffuseColor.rgb = cloth < 0 ? vDye : trainers(vOn.xyz, vDye, vDye.r > 0.5 ? vec3(0.03, 0.03, 0.035) : vDye * 0.6, min(vTint.r, vTint.g) > 0.94, 0.55);`,
      normal: CLOTH.normal,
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
      #ifdef USE_COLOR
      diffuseColor.rgb *= vColor.rgb;
      #endif
      diffuseColor.rgb *= 0.8 + 0.35 * texture2D(uNoise, (abs(vFace.y) > 0.5 ? vWorld.xz : vec2(vWorld.x + vWorld.z, vWorld.y)) * 0.13).g;`,
      emissive:
        "totalEmissiveRadiance += diffuseColor.rgb * vGlow * mix(0.45, 3.2, uNight);",
    },
  );

// Trunks and branches, up which the bark runs
export const bark = () =>
  surface(
    {},
    {
      ...TINT,
      name: "bark",
      head: `${TINT.head} vec4 rind;`,
      color: /* glsl */ `{
        // Round the trunk as far as from one side to the next
        vec2 round = abs(vFace.x) > abs(vFace.z) ? vec2(vWorld.z, vWorld.y) : vec2(vWorld.x, vWorld.y);
        rind = grainAt(PAGE_BARK, round);
        diffuseColor.rgb = unroot(vTint.rgb) * (0.22 + 1.55 * rind.r) * (0.75 + 0.5 * texture2D(uNoise, round * 0.23).g);
        // Moss on the side that never sees the sun
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.09, 0.03), 0.45 * smoothstep(0.2, 0.9, -vFace.z) * smoothstep(3.5, 0.3, vWorld.y) * smoothstep(0.4, 0.6, texture2D(uNoise, vWorld.xy * 0.4).g));
      }`.replace("PAGE_BARK", String(page("bark"))),
      normal:
        "normal = normalize(normal + mat3(viewMatrix) * leaning(vFace, rind.gb * 2.0 - 1.0) * 0.8);",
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
      // Headlights by night, brakes when it brakes, and nothing where nobody is
      // at the wheel (below 0)
      emissive: `if (vPart > 1.5 && vPart < 2.5)
        totalEmissiveRadiance += unroot(vTint.rgb) * (vDye.a < -0.5 ? 0.12 : vTint.g < 0.4 ? 0.35 + uNight * 1.6 + vDye.a * 5.0 : 0.5 + uNight * 7.0);`,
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

// --- Hair -----------------------------------------------------------------------
// The locks of the mane (mane.ts). `lock` is how far along one, how far across
// it, from -1 to 1, and which one
export const locks = () =>
  surface(
    { side: DoubleSide },
    {
      ...TINT,
      name: "locks",
      vertexHead: `${TINT.vertexHead} attribute vec3 lock; varying vec3 vLock; uniform float uTime, uSoak;`,
      vertex: `{
        // Their tips are never quite still
        float t = lock.x * lock.x, a = lock.z * 40.0;
        transformed += t * 0.006 * vec3(sin(uTime * 2.1 + a), 0.4 * sin(uTime * 1.7 + a * 1.3), cos(uTime * 1.9 + a * 0.7));
        // Wet, they hang straight down
        transformed += t * uSoak * vec3(-0.12 * position.x, -0.045, -0.12 * position.z);
      }`,
      world: `${TINT.world} vLock = lock;`,
      head: `${TINT.head} varying vec3 vLock;`,
      color: `
      // Hair by hair: dark where they grow, pale where the sun has been at them
      float hair = texture2D(uNoise, vec2(vLock.y * 0.05 + vLock.z * 7.0, vLock.x * 0.022 + vLock.z * 3.0)).b;
      float shade = fract(vLock.z * 13.7);
      diffuseColor.rgb = unroot(vTint.rgb) * mix(0.24, 1.45, smoothstep(0.0, 0.85, vLock.x)) * (0.6 + 0.8 * hair) * (0.6 + 0.8 * shade);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.235, 0.055), 0.5 * vLock.x * vLock.x * shade) * (1.0 - 0.5 * uSoak);`,
      rough: "roughnessFactor = mix(0.62, 0.52, uSoak); metalnessFactor = 0.0;",
      emissive: `{
        // The low sun shines through the tips
        float rim = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * rim * rim * rim * vLock.x * 0.5 * (1.0 - uNight * 0.8) * (1.0 - 0.8 * uSoak);
      }`,
    },
  );
// Fur: thin shells around the skin, more of them where the machine can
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
      diffuseColor.rgb = unroot(vTint.rgb) * mix(0.42, 1.45, vOut) * (0.75 + 0.5 * tuft) * (1.0 - 0.4 * uSoak);`,
      rough: "roughnessFactor = mix(0.62, 0.4, uSoak); metalnessFactor = 0.0;",
      emissive: `{
        // The low sun shines through the tips
        float rim = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * rim * rim * rim * vOut * 0.5 * (1.0 - uNight * 0.8);
      }`,
    },
  );
  return { material, uShells };
}
