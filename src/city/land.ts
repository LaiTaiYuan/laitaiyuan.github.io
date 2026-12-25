import {
  BoxGeometry,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
} from "three";
import type { Material, Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, dice } from "../worldKit";
import { page } from "./grain";
import { makeGrass } from "./grass";
import type { Lawn } from "./grass";
import type { Grain } from "./grain";
import {
  blockAt,
  BLOCK,
  KERB,
  landmarks,
  MILE,
  MILE_END,
  ROAD,
  SEA,
} from "./plan";
import { surface } from "./skins";

// The ground of LAI CITY: wet asphalt with its markings, paving, lawns, the
// beach, the sea and the hills behind the town.

// What the wet street mirrors (world.ts draws it where the machine can), and
// where a place in the world is on that picture
export const mirror = {
  uMirror: { value: null as Texture | null },
  uThrough: { value: new Matrix4() },
  uShine: { value: 0 },
};

// Which page of the book of materials (grain.ts) the shaders below look at
const PAGE = (grain: Grain) => `${page(grain)}`;

// What the flame trees and the gold ones have let fall (Floor.shed)
const STREWN = /* glsl */ `{
    vec2 fell = 1.0 - texture2D(uOpen, onFloor()).ba, cells = vWorld.xz * 11.0, id = floor(cells);
    float many = 0.75 * max(fell.x, fell.y), far = smoothstep(0.35, 1.1, length(fwidth(cells)));
    if (many > 0.01 && vFace.y > 0.5) {
      float a = hash1(id), b = hash1(id + 17.3), c = hash1(id + 5.9);
      vec2 q = mat2(cos(a * 40.0), sin(a * 40.0), -sin(a * 40.0), cos(a * 40.0)) * (fract(cells) - 0.5 - (vec2(b, c) - 0.5) * 0.44);
      float petal = smoothstep(0.27, 0.2, length(q * vec2(1.0, 1.8))) * step(a, many);
      vec3 hue = fell.x > fell.y ? vec3(0.42, 0.045, 0.012) : vec3(0.5, 0.33, 0.03);
      diffuseColor.rgb = mix(diffuseColor.rgb, hue * (0.55 + 0.9 * c), mix(petal, many * 0.13, far));
    }
  }`;

// Drops that fall into water, each a ring that opens and is gone; and how wet
// everything is where no roof keeps the rain off
const RINGS = /* glsl */ `
  vec2 rings(vec2 p) {
    vec2 sum = vec2(0.0);
    for (int k = 0; k < 2; k++) {
      vec2 q = p * 2.7 + float(k) * vec2(0.37, 0.61), id = floor(q);
      float t = uTime * 1.6 + hash1(id + float(k) * 7.0) * 9.0, turn = floor(t), age = t - turn;
      vec2 at = fract(q) - 0.5 - 0.4 * (vec2(hash1(id + mod(turn, 64.0) * 0.31), hash1(id.yx - mod(turn, 64.0) * 0.17)) - 0.5);
      float r = length(at), wave = r - 0.03 - age * 0.3;
      sum += at / (r + 0.01) * sin(wave * 70.0) * smoothstep(0.075, 0.0, abs(wave)) * (1.0 - age) * (1.0 - age);
    }
    // From further away one sees only that it is not smooth
    return sum * smoothstep(0.35, 0.08, fwidth(p.x) + fwidth(p.y));
  }`;
const FILM =
  "smoothstep(0.5, 0.95, uWet) * (1.0 - texture2D(uLit, onFloor()).a)";

const street = () =>
  surface(
    { roughness: 0.9 },
    {
      name: "street",
      uniforms: mirror,
      head: /* glsl */ `
        uniform sampler2D uMirror; uniform mat4 uThrough; uniform float uShine;
        float wet = 0.0, paint = 0.0, stone = 0.0; vec2 lean = vec2(0.0), ripple = vec2(0.0); vec4 grit;
        ${RINGS}
        float band(float v, float from, float to) { float w = fwidth(v) + 0.004; return smoothstep(from - w, from + w, v) * (1.0 - smoothstep(to - w, to + w, v)); }
        // Many of them, every so often: soft at both sides wherever one ends
        float rungs(float v, float every, float wide) { float w = fwidth(v) + 0.004; return 1.0 - smoothstep(0.5 * wide - w, 0.5 * wide + w, abs(mod(v + 0.5 * every, every) - 0.5 * every)); }`,
      color: /* glsl */ `
        {
          vec2 p = vWorld.xz;
          bool mile = p.x > 217.0;
          vec2 q = mod(p + 252.0, 84.0) - 42.0; // from the middle of the nearest streets
          if (mile) q = vec2(40.0, p.y - ${MILE.toFixed(1)});
          vec2 a = abs(q);
          vec4 wide = texture2D(uNoise, p * 0.017), fine = texture2D(uNoise, p * 0.31);
          grit = grainAt(${PAGE("asphalt")}, p);
          // Which street this is, how far from its middle and from the crossing
          bool ns = a.x < a.y;
          float across = ns ? q.x : q.y, along = ns ? p.y : p.x, on = ns ? a.y : a.x, w = abs(across);
          vec3 tar = vec3(0.084, 0.082, 0.076) * (0.7 + 0.55 * wide.r) * (0.25 + 1.5 * grit.r);
          // Where it was dug up and closed again, with a seam of bitumen around it
          vec2 plot = vec2(across * 0.5, along) / vec2(3.5, 11.0), id = floor(plot + vec2(0.0, 7.0));
          float chance = hash1(id + (ns ? 3.0 : 17.0));
          if (chance > 0.72) {
            vec2 off = abs(fract(plot) - 0.5) * vec2(7.0, 11.0) - vec2(1.0 + 2.0 * fract(chance * 37.0), 1.2 + 3.4 * fract(chance * 91.0));
            float in1 = max(off.x, off.y) + 0.05 * (fine.g - 0.5);
            tar *= mix(1.0, 0.62 + 0.75 * fract(chance * 13.0), smoothstep(0.01, -0.01, in1));
            tar *= 1.0 - 0.55 * smoothstep(0.05, 0.02, abs(in1));
          }
          // Tyres polish it, engines drip in the middle of the lane
          float track = (abs(w - 2.75) - 0.78) * 2.6, drip = (w - 2.75) * 2.2;
          float rolled = exp(-track * track);
          tar *= 1.0 - 0.2 * rolled - 0.3 * exp(-drip * drip) * smoothstep(0.45, 0.75, fine.r + 0.3 * wide.g);
          // Cracks, only here and there, and never all the way round
          float crack = abs(texture2D(uNoise, p * vec2(0.034, 0.05) + 0.022 * fine.rg + 0.3).g - 0.5);
          float old = smoothstep(0.52, 0.64, texture2D(uNoise, p * 0.026 + 0.61).g);
          tar *= 1.0 - 0.42 * old * smoothstep(0.008, 0.001, crack);
          // Markings, along whichever street this is
          vec3 ink = vec3(0.72);
          if (on > 12.0 || mile) {
            float two = band(w, 0.09, 0.2);
            if (two > 0.0) { paint = two; ink = vec3(0.68, 0.38, 0.03); }
            paint = max(paint, band(w, 5.05, 5.17) * step(mile ? 0.0 : 17.5, on));
            // Along the kerb: no stopping (red), not for long (yellow), or white
            // boxes to park in. The same rule as in 'bays' (plan.ts)
            if (!mile) {
              vec2 cell = ns ? vec2(p.x + 252.0, p.y + 210.0) : vec2(p.y + 252.0, p.x + 210.0);
              cell = floor(cell / 84.0);
              float rule = mod(cell.x * 2.0 + cell.y * 3.0 + (across > 0.0 ? 1.0 : 0.0) + (ns ? 0.0 : 1.0) + floor(cell.y * 0.5), 3.0);
              bool bay = rule < 0.5 && on > 18.0;
              if (bay) {
                float line = max(band(w, 5.02, 5.12), step(5.05, w) * step(w, 6.42) * band(abs(mod(on - 18.0, 6.0) - 3.0), 2.95, 3.1));
                if (line > 0.0) { paint = line; ink = vec3(0.72); }
              } else {
                float line = band(w, 6.18, 6.29);
                if (line > 0.0) { paint = line; ink = rule < 1.5 && on > 18.0 ? vec3(0.68, 0.38, 0.03) : vec3(0.5, 0.035, 0.03); }
              }
            }
          }
          if (!mile) {
            paint = max(paint, band(on, 8.4, 11.2) * step(w, 6.2) * rungs(across, 0.95, 0.45));
            float mine = ns ? q.x * sign(q.y) : -q.y * sign(q.x); // they keep to the right
            if (mine > 0.3) {
              paint = max(paint, band(on, 12.2, 12.65) * step(w, 6.05));
              // The box where scooters wait in front of the cars
              float box = max(abs(on - 15.0) - 2.2, abs(w - 3.2) - 2.6);
              paint = max(paint, band(box, -0.14, 0.0));
            }
          }
          // Worn off the tops of the pebbles, most where the wheels run
          paint *= smoothstep(0.02, 0.3, 0.46 + 0.5 * (grit.r - 0.5) + 0.5 * (fine.g - 0.5) - 0.2 * rolled - 0.3 * old * step(crack, 0.006));
          diffuseColor.rgb = mix(tar, ink * (0.72 + 0.5 * wide.r), paint * 0.92);
          lean = (grit.gb * 2.0 - 1.0) * (0.72 - 0.35 * paint);
          // The gutter: slabs of concrete with a grating every few steps
          stone = mile ? 0.0 : smoothstep(6.46, 6.48, w) * step(6.9, on);
          if (stone > 0.0) {
            vec4 s = grainAt(${PAGE("plaster")}, p);
            float part = abs(fract(along / 1.2) - 0.5) * 1.2, grate = step(0.86, hash1(vec2(floor(along / 1.2), across > 0.0 ? 2.0 : 5.0)));
            vec3 slab1 = vec3(0.27, 0.265, 0.25) * (0.3 + 1.3 * s.r) * (0.7 + 0.5 * wide.g) * mix(0.35, 1.0, smoothstep(0.004, 0.012, 0.6 - part));
            float bars = smoothstep(0.35, 0.5, abs(fract(along * 16.0) - 0.5) + 0.25) * step(part, 0.5) * step(abs(w - 6.72), 0.17);
            slab1 = mix(slab1, vec3(0.012), grate * bars);
            diffuseColor.rgb = mix(diffuseColor.rgb, slab1, stone);
            lean = mix(lean, s.gb * 2.0 - 1.0, stone);
          }
          wet = smoothstep(0.6, 0.4, wide.r + 0.14 * (fine.g - 0.5) - smoothstep(5.0, 6.9, w) * 0.16 + 0.12 * (0.5 - uWet)) * uWet * 1.7;
          wet = clamp(wet - 0.35 * stone, 0.0, 1.0);
          float film = ${FILM};
          wet = mix(wet, max(wet, 0.5 + 0.4 * wide.g + 0.1 * rolled), film);
          diffuseColor.rgb *= 1.0 - 0.5 * wet;
        }`,
      rough:
        "roughnessFactor = mix(clamp(grit.a - 0.02 - 0.2 * paint, 0.3, 1.0), 0.07, wet); metalnessFactor = 0.0;",
      normal: /* glsl */ `
        {
          ripple = texture2D(uNoise, vWorld.xz * 0.9).rg - 0.5;
          vec2 slope = lean * (1.0 - wet * 0.95);
          if (uRain > 0.01) {
            vec2 drops = rings(vWorld.xz) * uRain * smoothstep(0.45, 0.85, wet);
            slope += drops * 0.3;
            ripple += drops * 1.6;
          }
          normal = normalize((viewMatrix * vec4(slope.x, 1.0, slope.y, 0.0)).xyz);
        }`,
      emissive: /* glsl */ `
        if (uShine > 0.0) {
          vec4 there = uThrough * vec4(vWorld, 1.0);
          vec2 at = there.xy / there.w * 0.5 + 0.5;
          // The rougher it is, the more it is shaken and smeared
          float spread = 0.012 + 0.05 * (1.0 - wet);
          at += ripple * spread;
          vec4 seen = (texture2D(uMirror, at - vec2(0.0, spread)) + texture2D(uMirror, at + vec2(0.0, 0.5 * spread)) + texture2D(uMirror, at + vec2(0.0, 2.0 * spread))) / 3.0;
          // It was painted for the eye: back to how much light that is
          vec3 light = pow(max(seen.rgb, 0.0), vec3(2.2)) * 0.9 * exp2((1.0 - seen.a) * 6.0);
          float graze = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
          float f = 0.03 + 0.72 * pow(graze, 4.0);
          totalEmissiveRadiance += light * f * (0.05 + 0.95 * wet) * uShine;
        }`,
    },
  );

// Paving. Every point says which page of the book it is laid with
const paving = () =>
  surface(
    { vertexColors: true, roughness: 0.88 },
    {
      name: "paving",
      vertexHead: "attribute float page; varying float vPage;",
      world: "vPage = page;",
      head: `varying float vPage; vec4 stone; float smooth1 = 0.0, film = 0.0; ${RINGS}`,
      color: /* glsl */ `
        {
          bool top = vFace.y > 0.5;
          vec2 p = sideOf(vFace, vWorld);
          vec4 n = texture2D(uNoise, p * 0.03);
          stone = grainAt(int(vPage + 0.5), p);
          vec3 c = diffuseColor.rgb * (0.12 + 1.76 * stone.r) * (0.72 + 0.5 * n.r);
          // Chewing gum, oil and what trees let fall
          float stain = texture2D(uNoise, p * 0.017 + 0.4).a * 0.62 + texture2D(uNoise, p.yx * 0.071).a * 0.38;
          // Spots only here and there, or one sees them come again
          vec2 other = vec2(0.83 * p.x + 0.55 * p.y, 0.83 * p.y - 0.55 * p.x);
          float spots = texture2D(uNoise, other * 0.231).r * smoothstep(0.42, 0.62, texture2D(uNoise, other * 0.0131).g);
          c *= 1.0 - 0.3 * smoothstep(0.55, 0.75, spots) - 0.32 * smoothstep(0.42, 0.72, stain);
          vec2 q = abs(mod(p + 210.0, 84.0) - 42.0);
          float edge = 35.0 - max(q.x, q.y);
          bool town1 = top && abs(p.x) < 217.0 && abs(p.y) < 217.0;
          // A yellow line of studs to feel one's way along the kerb
          if (town1 && edge > 1.0 && edge < 1.36) {
            vec2 dots = fract(p * 8.33) - 0.5;
            float far = smoothstep(0.2, 0.6, fwidth(p.x * 8.33) + fwidth(p.y * 8.33));
            c = vec3(0.6, 0.39, 0.045) * mix(0.72 + 0.5 * smoothstep(0.36, 0.22, length(dots)), 0.95, far) * (0.7 + 0.5 * n.r);
            stone.gb = mix(0.5 + clamp(dots, -0.4, 0.4) * smoothstep(0.42, 0.3, length(dots)) * smoothstep(0.12, 0.26, length(dots)), vec2(0.5), far);
          }
          // Wide squares have dark lines of basalt, seven steps apart
          if (town1 && edge > 3.0 && int(vPage + 0.5) == ${PAGE("slab")}) {
            vec2 line = abs(mod(p, 8.4) - 4.2);
            float w = 0.7 * max(fwidth(p.x), fwidth(p.y)) + 0.004;
            c *= mix(1.0, 0.56, smoothstep(0.15 + w, 0.15 - w, 4.2 - max(line.x, line.y)));
          }
          // Kerb stones, a metre each
          if (!top || (town1 && edge < 0.3)) {
            float along = top ? (q.x > q.y ? p.y : p.x) : p.x;
            stone = grainAt(${PAGE("plaster")}, p * 1.3);
            c = vec3(0.36, 0.355, 0.34) * (0.3 + 1.3 * stone.r) * (0.66 + 0.5 * n.g) * mix(0.4, 1.0, smoothstep(0.005, 0.014, abs(fract(along) - 0.5) * -1.0 + 0.5));
          }
          diffuseColor.rgb = c;
          smooth1 = uWet * smoothstep(0.55, 0.4, texture2D(uNoise, vWorld.xz * 0.02).r);
          film = ${FILM};
          smooth1 = max(smooth1, film * (0.62 + 0.5 * n.g));
          diffuseColor.rgb *= 1.0 - 0.42 * film;
        }
        ${STREWN}`,
      rough:
        "roughnessFactor = mix(stone.a, mix(0.34, 0.16 + 0.3 * smoothstep(8.0, 60.0, length(vViewPosition)), film), min(smooth1, 1.0));",
      normal: `
        normal = normalize(normal + mat3(viewMatrix) * leaning(vFace, stone.gb * 2.0 - 1.0) * (1.0 - 0.6 * smooth1));
        if (uRain * film > 0.01 && vFace.y > 0.5) {
          vec2 drops = rings(vWorld.xz) * uRain * film * 0.26;
          normal = normalize(normal + mat3(viewMatrix) * vec3(drops.x, 0.0, drops.y));
        }`,
    },
  );

const lawn = () =>
  surface(
    { roughness: 0.96 },
    {
      name: "lawn",
      head: "vec4 blades;",
      color: /* glsl */ `
        {
          vec4 n = texture2D(uNoise, vWorld.xz * 0.024), f = texture2D(uNoise, vWorld.xz * 0.6);
          blades = grainAt(${PAGE("grass")}, vWorld.xz);
          vec3 c = mix(vec3(0.045, 0.105, 0.018), vec3(0.17, 0.21, 0.045), clamp(n.r * 0.9 + f.g * 0.5 - 0.2, 0.0, 1.0));
          // Bare where everybody takes the shorter way
          c = mix(c, vec3(0.17, 0.135, 0.08), 0.8 * smoothstep(0.74, 0.84, n.g + 0.2 * f.r));
          diffuseColor.rgb = c * (0.05 + 1.9 * blades.r);
        }
        ${STREWN}`,
      normal:
        "normal = normalize(normal + mat3(viewMatrix) * leaning(vFace, blades.gb * 2.0 - 1.0));",
    },
  );

const sand = () =>
  surface(
    { roughness: 0.95 },
    {
      name: "sand",
      head: "vec4 grains; float damp = 0.0;",
      color: /* glsl */ `
        {
          vec4 n = texture2D(uNoise, vWorld.xz * 0.02);
          grains = grainAt(${PAGE("sand")}, vWorld.xz);
          float tide = 0.12 * sin(uTime * 0.55 + n.r * 5.0);
          damp = smoothstep(-0.75 + tide, -1.25 + tide, vWorld.y);
          diffuseColor.rgb = vec3(0.6, 0.47, 0.32) * (0.74 + 0.3 * n.r) * (0.3 + 1.4 * grains.r) * mix(1.0, 0.42, damp);
        }`,
      rough: "roughnessFactor = mix(0.95, 0.52, damp);",
      normal:
        "normal = normalize(normal + mat3(viewMatrix) * leaning(vFace, grains.gb * 2.0 - 1.0) * (1.0 - 0.95 * damp));",
    },
  );

const water = () =>
  surface(
    { roughness: 0.14, metalness: 0 },
    {
      name: "water",
      head: /* glsl */ `
        vec2 waves(vec2 p) {
          float e = 0.01; vec2 s = vec2(0.0);
          vec2 a = p * 0.011 + uTime * vec2(0.006, 0.003), b = p * 0.043 + uTime * vec2(-0.012, 0.016), c = p * 0.17 - uTime * vec2(0.03, 0.02);
          s += vec2(texture2D(uNoise, a + vec2(e, 0.0)).r - texture2D(uNoise, a - vec2(e, 0.0)).r, texture2D(uNoise, a + vec2(0.0, e)).r - texture2D(uNoise, a - vec2(0.0, e)).r) * 1.3;
          s += vec2(texture2D(uNoise, b + vec2(e, 0.0)).g - texture2D(uNoise, b - vec2(e, 0.0)).g, texture2D(uNoise, b + vec2(0.0, e)).g - texture2D(uNoise, b - vec2(0.0, e)).g) * 0.7;
          s += vec2(texture2D(uNoise, c + vec2(e, 0.0)).g - texture2D(uNoise, c - vec2(e, 0.0)).g, texture2D(uNoise, c + vec2(0.0, e)).g - texture2D(uNoise, c - vec2(0.0, e)).g) * 0.45;
          return s;
        }
        float foam = 0.0;`,
      color: /* glsl */ `
        {
          vec2 p = vWorld.xz;
          float deep = smoothstep(-256.0, -330.0, p.x);
          if (p.x > -200.0) deep = 1.0;
          diffuseColor.rgb = mix(vec3(0.07, 0.24, 0.23), vec3(0.008, 0.04, 0.06), deep) * (1.0 - 0.8 * uNight);
          // Breakers roll in along the beach
          float n = texture2D(uNoise, p * 0.02).r, f = texture2D(uNoise, p * 0.24 + uTime * 0.01).g;
          float from = -258.5 - p.x + n * 6.0;
          float roll = fract(from / 13.0 + uTime * 0.075);
          foam = smoothstep(0.86, 0.99, roll) * smoothstep(38.0, 6.0, from) + smoothstep(2.2, 0.0, abs(from + 1.0 - 1.6 * sin(uTime * 0.55)));
          foam *= smoothstep(0.38, 0.62, f) * step(p.x, -200.0);
          foam = clamp(foam, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8), foam);
        }`,
      rough: "roughnessFactor = mix(0.14, 0.8, foam);",
      normal: /* glsl */ `
        {
          float dist = length(vViewPosition);
          vec2 s = waves(vWorld.xz) * mix(1.5, 0.45, smoothstep(20.0, 500.0, dist));
          normal = normalize((viewMatrix * vec4(normalize(vec3(-s.x, 1.0, -s.y)), 0.0)).xyz);
        }`,
    },
  );

const woods = () =>
  surface(
    { roughness: 0.95 },
    {
      name: "woods",
      head: "vec4 crowns;",
      color: /* glsl */ `
        {
          // Laid over the slope, not over the map: crowns stay round on a hillside
          vec2 p = vec2(vWorld.x, vWorld.z - vWorld.y * 0.3);
          vec4 n = texture2D(uNoise, vWorld.xz * 0.0033), f = texture2D(uNoise, vWorld.xz * 0.031);
          // Two sizes of trees, so that no eye finds where the picture repeats
          crowns = mix(grainAt(${PAGE("canopy")}, p), grainAt(${PAGE("canopy")}, p.yx * 0.67 + 17.0), smoothstep(0.42, 0.58, n.g));
          vec3 c = mix(vec3(0.014, 0.043, 0.012), vec3(0.062, 0.105, 0.024), clamp(n.r * 0.7 + f.g * 0.8 - 0.25, 0.0, 1.0));
          // Bamboo here and there, and betel palms where somebody planted them
          c = mix(c, vec3(0.115, 0.145, 0.035), smoothstep(0.6, 0.72, f.r + 0.25 * (n.g - 0.5)));
          diffuseColor.rgb = c * (0.05 + 1.9 * crowns.r);
          // Tea, in rows that follow the slope
          float tea = smoothstep(0.0, 14.0, 72.0 - length((vWorld.xz - vec2(-96.0, -352.0)) * vec2(0.72, 1.0)))
            * smoothstep(0.35, 0.45, n.g + 0.2);
          if (tea > 0.0) {
            float row = abs(fract(vWorld.y * 0.62 + 0.4 * f.r) - 0.5) * 2.0;
            float soft = clamp(fwidth(vWorld.y) * 1.3, 0.0, 1.0);
            row = mix(smoothstep(0.18, 0.5, row), 0.62, soft);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.11, 0.072, 0.036), vec3(0.075, 0.15, 0.028), row) * (0.7 + 0.6 * f.g), tea);
            crowns.gb = mix(crowns.gb, vec2(0.5), tea);
          }
        }`,
      normal:
        "normal = normalize(normal + mat3(viewMatrix) * leaning(vec3(0.0, 1.0, 0.0), crowns.gb * 2.0 - 1.0) * 1.25);",
    },
  );

// The mountains behind the hills: only their outline, and the air before them
export const ranges = () =>
  surface(
    { roughness: 1 },
    {
      name: "ranges",
      color: /* glsl */ `{
        vec4 n = texture2D(uNoise, vWorld.xy * vec2(0.0011, 0.0024));
        diffuseColor.rgb = mix(vec3(0.02, 0.042, 0.022), vec3(0.06, 0.08, 0.04), n.r) * (0.5 + n.g);
      }`,
    },
  );

const flat = (
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y = 0,
  nx = 1,
  nz = 1,
) =>
  new PlaneGeometry(x1 - x0, z1 - z0, nx, nz)
    .rotateX(-Math.PI / 2)
    .translate((x0 + x1) / 2, y, (z0 + z1) / 2);

// Sharp ridges with soft valleys between them, 0 to 1
const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const cloud = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  const row = (n: number) => hash(i, j + n) * (1 - u) + hash(i + 1, j + n) * u;
  return row(0) * (1 - v) + row(1) * v;
};
const folds = (x: number, y: number) => {
  let [sum, size, step] = [0, 0.55, 1];
  for (let k = 0; k < 4; k++) {
    const ridge =
      1 - Math.abs(cloud(x * step + k * 17, y * step - k * 9) * 2 - 1);
    sum += size * ridge * ridge;
    size *= 0.48;
    step *= 2.1;
  }
  return Math.min(1, sum);
};

type Stone = readonly [color: string, grain: Grain];
const painted = (geometry: BufferGeometry, [color, grain]: Stone) => {
  const c = new Color(color);
  const count = geometry.getAttribute("position").count;
  const all = (...one: number[]) =>
    new Float32BufferAttribute(
      Array.from({ length: count }, () => one).flat(),
      one.length,
    );
  geometry.setAttribute("color", all(c.r, c.g, c.b));
  geometry.setAttribute("page", all(page(grain)));
  return geometry;
};
const slab = (
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  stone: Stone,
  top = KERB,
  low = -0.4,
) =>
  painted(
    new BoxGeometry(x1 - x0, top - low, z1 - z0).applyMatrix4(
      new Matrix4().makeTranslation(
        (x0 + x1) / 2,
        (top + low) / 2,
        (z0 + z1) / 2,
      ),
    ),
    stone,
  );

const lawns: readonly Lawn[] = [
  [-119, -119, -100, -93],
  [-119, -76, -100, -52],
  [-68, -119, -49, -93],
  [-68, -76, -49, -52], // campus
  [-198, -114, -174, -90],
  [-162, -114, -138, -90],
  [-198, -78, -174, -54],
  [-162, -78, -138, -54], // park
  [-114, -30, -98, -12],
  [-70, 12, -54, 30],
  [-114, 12, -98, 30],
  [-70, -30, -54, -12], // plaza
  [-30, -30, -17, -17],
  [17, 17, 30, 30],
  [-30, 17, -17, 30],
  [17, -30, 30, -17], // cloud
];

export function makeLand(plain: boolean) {
  const group = new Group();
  const add = (geometry: BufferGeometry, material: Material, name = "") => {
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.renderOrder = 4; // the most dots to paint, so after what hides it
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };
  const roads = add(
    mergeGeometries([
      flat(-217, -217, 217, 217),
      flat(217, MILE - ROAD, MILE_END, MILE + ROAD, 0, 60, 1),
    ]),
    street(),
    "street",
  );
  // Blocks, each with a paving that suits it
  const red: Stone = ["#94604c", "paver"];
  const grey: Stone = ["#8f8d87", "slab"];
  const pale: Stone = ["#b5ab99", "slab"];
  const own: Record<string, Stone> = {};
  for (const [name, [i, j]] of Object.entries(landmarks))
    own[`${i},${j}`] = /campus|homes|tools/.test(name)
      ? red
      : /cloud|office|expo|plaza|stage/.test(name)
        ? pale
        : grey;
  const slabs: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const [x, z] = [blockAt(i), blockAt(j)];
      slabs.push(
        slab(
          x - BLOCK,
          z - BLOCK,
          x + BLOCK,
          z + BLOCK,
          own[`${i},${j}`] ?? ((i + j) % 2 ? grey : red),
        ),
      );
    }
  // The promenade by the beach, and the quays around the town
  slabs.push(
    slab(-236, -226, -217, 228, pale, KERB, -3),
    slab(-236, -228, 228, -217, grey, KERB, -3),
    slab(-236, 217, 228, 228, pale, KERB, -5),
    slab(217, -228, 228, MILE - ROAD, grey, KERB, -5),
    slab(217, MILE + ROAD, 228, 228, grey, KERB, -5),
    // The deck of the last mile and its parapets
    slab(228, MILE - ROAD - 0.9, MILE_END, MILE - ROAD, grey, 0.72, -1),
    slab(228, MILE + ROAD, MILE_END, MILE + ROAD + 0.9, grey, 0.72, -1),
  );
  add(mergeGeometries(slabs), paving()).castShadow = false;
  // Lawns, a little above their paving, and the farm
  const y = KERB + 0.05;
  const green = [...lawns, [-202, -202, -134, -134] as const].map(
    ([a, b, c, d]) => flat(a, b, c, d, y),
  );
  add(mergeGeometries(green), lawn());
  const grass = makeGrass(lawns, y, plain);
  group.add(grass.group);
  // Beach and sea
  const beach = flat(-300, -420, -236, 420, 0, 32, 1);
  const p = beach.getAttribute("position");
  for (let k = 0; k < p.count; k++) p.setY(k, (p.getX(k) + 236) * 0.062);
  beach.computeVertexNormals();
  add(beach, sand());
  add(flat(-2600, -2200, 2600, 2200, SEA, 8, 8), water()).name = "water";
  // Hills behind the town, folded the way rain folds them
  const [across, up] = plain ? [140, 46] : [210, 70];
  const hills = new PlaneGeometry(2100, 700, across, up)
    .rotateX(-Math.PI / 2)
    .translate(180, 0, -585);
  const h = hills.getAttribute("position");
  const roll = dice(91);
  const bumps = Array.from({ length: 34 }, () => [
    -860 + roll() * 2080,
    -360 - roll() * 500,
    70 + roll() * 150,
    16 + roll() * 52,
  ]);
  for (let k = 0; k < h.count; k++) {
    const [x, z] = [h.getX(k), h.getZ(k)];
    let high = 0;
    for (const [bx, bz, wide, tall] of bumps)
      high += tall * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (wide * wide));
    const near = Math.min(1, Math.max(0, (-248 - z) / 230));
    const rise = near * near * (3 - 2 * near);
    // Ridges and gullies, deeper the higher it is
    high *= 0.62 + 0.62 * folds(x * 0.0085, z * 0.0085);
    h.setY(k, -4 + high * rise);
  }
  hills.computeVertexNormals();
  add(hills, woods()).name = "hills";
  // And three ranges further back, one paler than the other
  const far: BufferGeometry[] = [];
  [
    [-1050, 150, 120, 5],
    [-1500, 300, 190, 23],
    [-2050, 470, 250, 47],
  ].forEach(([z, high, more, seed]) => {
    const wide = 5200;
    const strip = new PlaneGeometry(wide, 1, 190, 1);
    const p = strip.getAttribute("position");
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      const top =
        high * 0.42 +
        more * folds(x * 0.0016 + seed, seed) +
        high * 0.5 * folds(x * 0.00052 + seed * 1.7, seed + 3);
      // They come round towards the sea on the east side
      const bow = Math.max(0, x - 500) ** 2 / 4200;
      // and go down to it at both ends
      const end = clamp((wide / 2 - Math.abs(x + 200)) / 900);
      const share = end * end * (3 - 2 * end);
      p.setXYZ(k, x, p.getY(k) > 0 ? top * share - 8 : -30, z + bow);
    }
    strip.computeVertexNormals();
    far.push(strip);
  });
  add(mergeGeometries(far), ranges()).name = "ranges";
  return { group, roads, grass };
}
