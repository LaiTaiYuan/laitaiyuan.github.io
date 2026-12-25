import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  ShaderMaterial,
  Vector2,
  WebGLArrayRenderTarget,
  WebGLRenderTarget,
} from "three";
import type { Texture, WebGLRenderer } from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { begin, later } from "./bench";

// What the city is made of, seen from close by: asphalt, tiles, corrugated
// iron, bark. Nothing of it is downloaded. The graphics chip works out each of
// them once, before the curtain rises, as one page of a picture book; after that
// a wall costs one look at its page. On it: how light or dark a spot is (0.5: as
// it is painted), which way it leans, and how rough it is.

// What each may be mixed from, 0 to 1 at every spot
const parts = [
  "joint", // 0 between the tiles, 1 on them
  "each", // another number for every tile
  "soft", // clouds, large and small
  "middle",
  "fine",
  "lump", // round tops side by side: pebbles, crowns of trees
  "own", // another number for every one of them
  "rib", // waves across
  "strand", // drawn out into threads
  "crack", // 1 in the cracks
  "lap", // rises towards the lower edge of a row, and drops
  "speck",
] as const;
type Mix = Partial<Record<(typeof parts)[number], number>>;
type Recipe = {
  size: number; // metres until it repeats
  cells?: [across: number, up: number];
  shift?: number; // how far every other row is moved along
  joint?: [from: number, to: number]; // metres from the edge of a tile
  lumps?: number;
  ribs?: number;
  strands?: [across: number, up: number];
  laps?: number;
  warp?: number;
  deep: number; // metres from its lowest to its highest spot
  high: Mix;
  light: Mix;
  rough: number;
  dull?: Mix;
};
const recipes = {
  // Painted or bare concrete
  plaster: {
    size: 3,
    warp: 0.05,
    deep: 0.012,
    high: { soft: 0.4, middle: 0.35, fine: 0.2, crack: -0.35 },
    light: { soft: 0.3, middle: 0.16, fine: 0.1, crack: -0.22, speck: -0.12 },
    rough: 0.86,
    dull: { soft: 0.1 },
  },
  asphalt: {
    size: 2,
    lumps: 78,
    deep: 0.011,
    high: { lump: 0.75, middle: 0.35, fine: 0.25 },
    light: { own: 0.34, lump: 0.2, soft: 0.16, middle: 0.18, speck: 0.55 },
    rough: 0.88,
    dull: { lump: -0.1 },
  },
  // The pavements of Taiwan: small bricks of pressed concrete
  paver: {
    size: 2,
    cells: [10, 20],
    shift: 0.5,
    joint: [0.0015, 0.007],
    deep: 0.012,
    high: { joint: 0.75, each: 0.12, middle: 0.12, fine: 0.16 },
    light: {
      joint: 0.24,
      each: 0.26,
      soft: 0.2,
      middle: 0.12,
      fine: 0.12,
      speck: -0.12,
    },
    rough: 0.86,
    dull: { each: 0.08 },
  },
  slab: {
    size: 2.4,
    cells: [4, 4],
    joint: [0.002, 0.007],
    lumps: 60,
    deep: 0.008,
    high: { joint: 0.9, each: 0.1, fine: 0.06 },
    light: { joint: 0.24, each: 0.12, soft: 0.16, own: 0.16, speck: -0.16 },
    rough: 0.6,
    dull: { soft: 0.24, each: 0.1 },
  },
  // Glazed bricks two fingers high, on half of all houses
  tile: {
    size: 1.2,
    cells: [5, 16],
    shift: 0.5,
    joint: [0.003, 0.009],
    deep: 0.009,
    high: { joint: 0.85, each: 0.14, middle: 0.06 },
    light: { joint: 0.26, each: 0.24, soft: 0.16, middle: 0.06, fine: 0.05 },
    rough: 0.4,
    dull: { joint: -0.2, each: 0.1, soft: 0.2 },
  },
  mosaic: {
    size: 1,
    cells: [10, 20],
    joint: [0.002, 0.006],
    deep: 0.006,
    high: { joint: 0.9, each: 0.12 },
    light: { joint: 0.22, each: 0.16, soft: 0.2, middle: 0.06 },
    rough: 0.36,
    dull: { joint: -0.24, soft: 0.2 },
  },
  // Pebbles washed free of their cement
  washed: {
    size: 1.6,
    cells: [1, 1],
    joint: [0.004, 0.01],
    lumps: 74,
    deep: 0.011,
    high: { lump: 0.6, joint: 0.35, middle: 0.1 },
    light: { own: 0.36, lump: 0.22, soft: 0.2, joint: 0.16 },
    rough: 0.88,
  },
  iron: {
    size: 1.52,
    cells: [2, 1],
    joint: [0, 0.006],
    ribs: 16,
    strands: [44, 2],
    deep: 0.03,
    high: { rib: 0.86, joint: 0.06, middle: 0.04 },
    light: { rib: 0.1, soft: 0.2, strand: 0.2, each: 0.08, speck: -0.1 },
    rough: 0.46,
    dull: { strand: 0.3, soft: 0.1 },
  },
  // Half pipes in rows, one laid over the next
  rooftile: {
    size: 1.2,
    cells: [6, 4],
    joint: [0, 0.004],
    ribs: 6,
    laps: 4,
    deep: 0.11,
    high: { rib: 0.72, lap: 0.24, fine: 0.03 },
    light: { rib: 0.24, lap: -0.16, each: 0.24, soft: 0.16, fine: 0.06 },
    rough: 0.52,
    dull: { each: 0.16, soft: 0.1 },
  },
  planks: {
    size: 2,
    cells: [2, 14],
    shift: 0.5,
    joint: [0.001, 0.005],
    strands: [5, 110],
    warp: 0.01,
    deep: 0.008,
    high: { joint: 0.7, strand: 0.28, each: 0.1 },
    light: { joint: 0.26, strand: 0.36, each: 0.28, soft: 0.1 },
    rough: 0.7,
    dull: { strand: 0.2 },
  },
  grass: {
    size: 2.4,
    lumps: 40,
    strands: [150, 60],
    warp: 0.04,
    deep: 0.05,
    high: { strand: 0.5, lump: 0.4, middle: 0.4 },
    light: { strand: 0.55, lump: 0.22, own: 0.16, soft: 0.26, middle: 0.2 },
    rough: 0.92,
  },
  sand: {
    size: 3,
    ribs: 21,
    warp: 0.13,
    deep: 0.035,
    high: { rib: 0.2, soft: 0.42, middle: 0.38, fine: 0.06 },
    light: { rib: 0.05, soft: 0.16, middle: 0.16, fine: 0.14, speck: 0.3 },
    rough: 0.92,
  },
  // Woods on a hillside: crowns next to crowns
  canopy: {
    size: 80,
    lumps: 15,
    deep: 6.5,
    high: { lump: 0.85, own: 0.3, middle: 0.3, fine: 0.14 },
    light: { lump: 0.6, own: 0.42, middle: 0.3, fine: 0.26, soft: 0.16 },
    rough: 0.95,
  },
  bark: {
    size: 1.2,
    strands: [26, 5],
    warp: 0.05,
    deep: 0.05,
    high: { strand: 0.8, middle: 0.3, fine: 0.1 },
    light: { strand: 0.5, middle: 0.24, soft: 0.2, fine: 0.1 },
    rough: 0.92,
  },
  brick: {
    size: 1.15,
    cells: [5, 16],
    shift: 0.5,
    joint: [0.003, 0.012],
    warp: 0.006,
    deep: 0.014,
    high: { joint: 0.7, each: 0.12, middle: 0.2, fine: 0.14 },
    light: { joint: -0.16, each: 0.42, soft: 0.18, middle: 0.18, fine: 0.14 },
    rough: 0.88,
  },
  // Threads of a pair of jeans, a finger wide
  denim: {
    size: 0.075,
    cells: [28, 28],
    shift: 0.5,
    joint: [0, 0.0009],
    strands: [56, 10],
    deep: 0.0009,
    high: { joint: 0.8, each: 0.12, strand: 0.2 },
    light: { joint: 0.3, each: 0.3, strand: 0.3, soft: 0.1 },
    rough: 0.86,
  },
} satisfies Record<string, Recipe>;
export type Grain = keyof typeof recipes;
export const grains = Object.keys(recipes) as Grain[];
export const page = (grain: Grain) => grains.indexOf(grain);
const sizes = grains.map((grain) => recipes[grain].size);

// `grainAt(page, spot in metres)` for the shaders
export const GRAIN = /* glsl */ `
  uniform highp sampler2DArray uGrain;
  const float SIZES[${sizes.length}] = float[](${sizes.map((size) => (1 / size).toFixed(5)).join(", ")});
  vec4 grainAt(int page, vec2 spot) { return texture(uGrain, vec3(spot * SIZES[page], float(page))); }
  // The side of a box a spot is on: where on it, and how a slope there leans in
  // the world
  vec2 sideOf(vec3 face, vec3 spot) {
    vec3 a = abs(face);
    return a.y > 0.7 ? spot.xz : a.x > a.z ? vec2(spot.z, spot.y) : spot.xy;
  }
  vec3 leaning(vec3 face, vec2 slope) {
    vec3 a = abs(face);
    return a.y > 0.7 ? vec3(slope.x, 0.0, slope.y) : a.x > a.z ? vec3(0.0, slope.y, slope.x) : vec3(slope, 0.0);
  }`;

// `texture` is the book, still empty; `paint` fills it. A chip needs a while to
// understand how, and may begin with that as soon as this is called
export function makeGrain(
  renderer: WebGLRenderer,
  size: number,
  anisotropy: number,
) {
  const book = new WebGLArrayRenderTarget(size, size, grains.length, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    anisotropy,
  });
  const numbers = (count: number) => new Array<number>(count).fill(0);
  const uniforms = {
    uCells: { value: new Vector2() },
    uJoint: { value: new Vector2() },
    uStrands: { value: new Vector2() },
    uShift: { value: 0 },
    uLumps: { value: 0 },
    uRibs: { value: 0 },
    uLaps: { value: 0 },
    uWarp: { value: 0 },
    uSize: { value: 1 },
    uRough: { value: 0 },
    uHigh: { value: numbers(parts.length) },
    uLight: { value: numbers(parts.length) },
    uDull: { value: numbers(parts.length) },
  };
  // First how high, how light and how rough every spot is
  const draft = new WebGLRenderTarget(size, size, {
    type: HalfFloatType,
    depthBuffer: false,
  });
  const first = new FullScreenQuad(
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec2 vAt;
        void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt;
        uniform vec2 uCells, uJoint, uStrands;
        uniform float uShift, uLumps, uRibs, uLaps, uWarp, uSize, uRough;
        uniform float uHigh[${parts.length}], uLight[${parts.length}], uDull[${parts.length}];
        uint stir(uint v) {
          uint s = v * 747796405u + 2891336453u;
          uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
          return (w >> 22u) ^ w;
        }
        // Chance, the same again after \`round\` cells: so the picture repeats
        float chance(vec2 cell, vec2 round, uint seed) {
          uvec2 at = uvec2(mod(cell, max(round, 1.0)));
          return float(stir(at.x + stir(at.y + stir(seed))) >> 8u) / 16777216.0;
        }
        float cloud(vec2 at, vec2 round, uint seed) {
          vec2 p = at * round, i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(chance(i, round, seed), chance(i + vec2(1.0, 0.0), round, seed), f.x),
            mix(chance(i + vec2(0.0, 1.0), round, seed), chance(i + 1.0, round, seed), f.x), f.y);
        }
        float clouds(vec2 at, vec2 round, uint seed) {
          return cloud(at, round, seed) * 0.533 + cloud(at, round * 2.0, seed + 1u) * 0.267
            + cloud(at, round * 4.0, seed + 2u) * 0.133 + cloud(at, round * 8.0, seed + 3u) * 0.067;
        }
        // Every part at one spot, mixed three ways
        vec3 look(vec2 at) {
          vec2 bent = at + (vec2(clouds(at, vec2(4.0), 40u), clouds(at, vec2(4.0), 50u)) - 0.5) * uWarp;
          float part[${parts.length}];
          vec2 cell = bent * uCells;
          cell.x += uShift * mod(floor(cell.y), 2.0);
          vec2 id = floor(cell), in01 = fract(cell);
          vec2 edge = min(in01, 1.0 - in01) / max(uCells, 0.001) * uSize;
          part[0] = uJoint.y > 0.0 ? smoothstep(uJoint.x, uJoint.y, min(edge.x, edge.y)) : 1.0;
          part[1] = chance(id, uCells, 7u);
          part[2] = clouds(bent, vec2(3.0), 60u);
          part[3] = clouds(bent, vec2(13.0), 70u);
          part[4] = cloud(at, vec2(${(size / 2).toFixed(1)}), 80u);
          part[5] = 0.0; part[6] = 0.5;
          if (uLumps > 0.0) {
            vec2 p = bent * uLumps, i = floor(p), f = fract(p);
            float least = 9.0;
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec2 n = vec2(x, y);
              vec2 off = n + 0.1 + 0.8 * vec2(chance(i + n, vec2(uLumps), 90u), chance(i + n, vec2(uLumps), 91u)) - f;
              float big = 0.7 + 0.6 * chance(i + n, vec2(uLumps), 92u);
              float d = dot(off, off) / big;
              if (d < least) { least = d; part[6] = chance(i + n, vec2(uLumps), 93u); }
            }
            part[5] = sqrt(max(1.0 - least * 1.3, 0.0));
          }
          float wave = 0.5 + 0.5 * cos(6.2831853 * uRibs * bent.x);
          part[7] = uRibs > 0.0 ? sqrt(wave) : 0.0;
          part[8] = uStrands.x > 0.0 ? cloud(bent, uStrands, 100u) * 0.6 + cloud(bent, uStrands * 2.0, 101u) * 0.4 : 0.5;
          part[9] = 1.0 - smoothstep(0.0, 0.012, abs(clouds(bent, vec2(2.0), 110u) - 0.5) + 0.03 * smoothstep(0.4, 0.55, part[2]));
          part[10] = uLaps > 0.0 ? 1.0 - fract(bent.y * uLaps) : 0.0;
          part[11] = pow(chance(floor(at * ${(size / 1.5).toFixed(1)}), vec2(${(size / 1.5).toFixed(1)}), 120u), 9.0);
          vec3 sum = vec3(0.0, 0.5, uRough);
          for (int k = 0; k < ${parts.length}; k++) {
            float middle = k == 0 ? 1.0 : k == 9 || k == 11 ? 0.0 : 0.5;
            sum += vec3(uHigh[k] * part[k], uLight[k] * (part[k] - middle), uDull[k] * (part[k] - middle));
          }
          return sum;
        }
        void main() { gl_FragColor = vec4(look(vAt), 1.0); }`,
    }),
  );
  // Then which way it leans: towards the one beside it
  const second = new FullScreenQuad(
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uDraft: { value: draft.texture as Texture },
        uSlope: { value: 1 },
      },
      vertexShader:
        "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D uDraft; uniform float uSlope;
        vec3 look(ivec2 at) { return texelFetch(uDraft, at % ${size}, 0).rgb; }
        void main() {
          ivec2 at = ivec2(gl_FragCoord.xy);
          vec3 here = look(at);
          vec2 slope = vec2(look(at + ivec2(1, 0)).x, look(at + ivec2(0, 1)).x) - here.x;
          gl_FragColor = vec4(here.y, 0.5 - 0.5 * clamp(slope * uSlope, -1.0, 1.0), here.z);
        }`,
    }),
  );
  const pick = (mix: Mix = {}) => parts.map((part) => mix[part] ?? 0);
  const fill = (grain: Grain, k: number) => {
    const recipe: Recipe = recipes[grain];
    uniforms.uCells.value.set(...(recipe.cells ?? [1, 1]));
    uniforms.uJoint.value.set(...(recipe.joint ?? [0, 0]));
    uniforms.uStrands.value.set(...(recipe.strands ?? [0, 0]));
    uniforms.uShift.value = recipe.shift ?? 0;
    uniforms.uLumps.value = recipe.lumps ?? 0;
    uniforms.uRibs.value = recipe.ribs ?? 0;
    uniforms.uLaps.value = recipe.laps ?? 0;
    uniforms.uWarp.value = recipe.warp ?? 0;
    uniforms.uSize.value = recipe.size;
    uniforms.uRough.value = recipe.rough;
    uniforms.uHigh.value = pick(recipe.high);
    uniforms.uLight.value = pick(recipe.light);
    uniforms.uDull.value = pick(recipe.dull);
    renderer.setRenderTarget(draft);
    first.render(renderer);
    (second.material as ShaderMaterial).uniforms.uSlope.value =
      (recipe.deep * size) / recipe.size;
    // The smaller copies for further away are made once, after the last page
    renderer.setRenderTarget(book, k);
    second.render(renderer);
    book.texture.generateMipmaps = k === grains.length - 2;
  };
  begin(renderer, draft, first.material);
  begin(renderer, draft, second.material);
  return {
    texture: book.texture,
    paint() {
      grains.forEach(fill);
      renderer.setRenderTarget(null);
      draft.dispose();
      for (const quad of [first, second]) later(quad.material, quad);
    },
    dispose: () => book.dispose(),
  };
}
