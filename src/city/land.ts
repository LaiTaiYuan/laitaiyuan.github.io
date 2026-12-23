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
import { dice } from "../worldKit";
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

const street = () =>
  surface(
    { roughness: 0.9 },
    {
      name: "street",
      uniforms: mirror,
      head: /* glsl */ `
        uniform sampler2D uMirror; uniform mat4 uThrough; uniform float uShine;
        float wet = 0.0; vec4 rough4 = vec4(0.0); float paint = 0.0;
        float band(float v, float from, float to) { float w = fwidth(v) + 0.004; return smoothstep(from - w, from + w, v) * (1.0 - smoothstep(to - w, to + w, v)); }`,
      color: /* glsl */ `
        {
          vec2 p = vWorld.xz;
          bool mile = p.x > 217.0;
          vec2 q = mod(p + 252.0, 84.0) - 42.0; // from the middle of the nearest streets
          if (mile) q = vec2(40.0, p.y - ${MILE.toFixed(1)});
          vec2 a = abs(q);
          rough4 = texture2D(uNoise, p * 0.017);
          vec4 fine = texture2D(uNoise, p * 0.31);
          vec4 grit = texture2D(uNoise, p * 1.9);
          vec3 tar = vec3(0.052, 0.053, 0.057) * (0.72 + 0.4 * rough4.r + 0.35 * grit.b);
          // Tyre tracks, patches where it was dug up, cracks
          float lane = a.x < 7.0 && a.y > 7.0 ? a.x : a.y;
          float track = (abs(lane - 2.7) - 0.8) * 2.4;
          tar *= 1.0 - 0.22 * exp(-track * track);
          vec2 tile = floor(p / vec2(9.0, 6.0));
          tar *= hash1(tile) > 0.9 ? 0.7 : 1.0;
          float crack = abs(texture2D(uNoise, p * 0.045 + 0.3).g - 0.5);
          tar *= 0.65 + 0.35 * smoothstep(0.0, 0.012, crack + 0.02 * step(0.55, rough4.g));
          // Markings, along whichever street this is
          bool ns = a.x < a.y;
          float across = ns ? q.x : q.y, on = ns ? a.y : a.x, w = abs(across);
          vec3 ink = vec3(0.75);
          if (on > 12.0 || mile) {
            float two = band(w, 0.09, 0.2);
            if (two > 0.0) { paint = two; ink = vec3(0.72, 0.42, 0.04); }
            paint = max(paint, band(w, 5.35, 5.47) * step(mile ? 0.0 : 17.5, on));
          }
          if (!mile) {
            paint = max(paint, band(on, 8.4, 11.2) * step(w, 6.2) * band(mod(w, 1.15), 0.0, 0.58));
            float mine = ns ? q.x * sign(q.y) : -q.y * sign(q.x); // they keep to the right
            if (mine > 0.3) {
              paint = max(paint, band(on, 12.2, 12.65) * step(w, 6.4));
              // The box where scooters wait in front of the cars
              float box = max(abs(on - 15.0) - 2.2, abs(w - 3.4) - 2.8);
              paint = max(paint, band(box, -0.14, 0.0));
            }
          }
          paint *= 0.55 + 0.45 * smoothstep(0.3, 0.55, fine.g + 0.3 * grit.b);
          diffuseColor.rgb = mix(tar, ink, paint * 0.86);
          float gutter = smoothstep(5.4, 6.9, w);
          wet = smoothstep(0.62, 0.42, rough4.r + 0.14 * (fine.g - 0.5) - gutter * 0.12) * uWet * 1.7;
          wet = clamp(wet, 0.0, 1.0);
          diffuseColor.rgb *= 1.0 - 0.5 * wet;
        }`,
      rough:
        "roughnessFactor = mix(0.86 - 0.2 * paint, 0.07, wet); metalnessFactor = 0.0;",
      normal: /* glsl */ `
        {
          vec2 p = vWorld.xz * 0.9;
          float e = 0.012;
          vec2 slope = vec2(texture2D(uNoise, p + vec2(e, 0.0)).g - texture2D(uNoise, p - vec2(e, 0.0)).g, texture2D(uNoise, p + vec2(0.0, e)).g - texture2D(uNoise, p - vec2(0.0, e)).g);
          vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y) * vec3(0.55, 1.0, 0.55) * vec3(1.0 - wet * 0.93, 1.0, 1.0 - wet * 0.93));
          normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
        }`,
      emissive: /* glsl */ `
        if (uShine > 0.0) {
          vec4 there = uThrough * vec4(vWorld, 1.0);
          vec2 at = there.xy / there.w * 0.5 + 0.5;
          vec2 shake = (texture2D(uNoise, vWorld.xz * 0.7).rg - 0.5) * (0.012 + 0.05 * (1.0 - wet));
          vec4 seen = vec4(0.0);
          float spread = 0.012 + 0.05 * (1.0 - wet);
          for (int i = 0; i < 4; i++) seen += texture2D(uMirror, at + shake + vec2(0.0, (float(i) - 1.0) * spread));
          // It was painted for the eye: back to how much light that is
          seen *= 0.25;
          vec3 light = pow(max(seen.rgb, 0.0), vec3(2.2)) * 0.9 * exp2((1.0 - seen.a) * 6.0);
          float graze = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
          float f = 0.03 + 0.72 * pow(graze, 4.0);
          totalEmissiveRadiance += light * f * (0.16 + 0.84 * wet) * uShine;
        }`,
    },
  );

// Paving, by what is painted on the points: red tiles, granite, planks
const paving = () =>
  surface(
    { vertexColors: true, roughness: 0.88 },
    {
      name: "paving",
      color: /* glsl */ `
        if (vFace.y > 0.5) {
          vec2 p = vWorld.xz;
          vec4 n = texture2D(uNoise, p * 0.03);
          vec2 size = vec2(0.6, 0.3);
          vec2 at = p / size; at.x += 0.5 * mod(floor(at.y), 2.0);
          vec2 id = floor(at), f = fract(at);
          vec2 soft = fwidth(at);
          float far = smoothstep(0.3, 0.9, max(soft.x, soft.y));
          float joint = min(smoothstep(0.0, 0.03 + soft.x, min(f.x, 1.0 - f.x)), smoothstep(0.0, 0.06 + soft.y, min(f.y, 1.0 - f.y)));
          diffuseColor.rgb *= mix((0.82 + 0.3 * hash1(id)) * mix(0.55, 1.0, joint), 0.94, far) * (0.74 + 0.45 * n.r);
          // A yellow line of studs to feel one's way along the kerb
          vec2 q = abs(mod(p + 210.0, 84.0) - 42.0);
          float edge = 35.0 - max(q.x, q.y);
          if (edge > 1.0 && edge < 1.36 && abs(p.x) < 217.0 && abs(p.y) < 217.0) {
            vec2 dots = fract(p * 8.0) - 0.5;
            diffuseColor.rgb = vec3(0.62, 0.42, 0.05) * mix(0.75 + 0.5 * smoothstep(0.36, 0.2, length(dots)), 1.0, far);
          }
          if (edge < 0.28) diffuseColor.rgb = vec3(0.34, 0.34, 0.33) * (0.8 + 0.3 * n.g);
        }`,
      rough:
        "roughnessFactor = mix(0.9, 0.42, uWet * smoothstep(0.55, 0.4, texture2D(uNoise, vWorld.xz * 0.02).r));",
    },
  );

const lawn = () =>
  surface(
    { roughness: 0.96 },
    {
      name: "lawn",
      color: /* glsl */ `
        {
          vec4 n = texture2D(uNoise, vWorld.xz * 0.024), f = texture2D(uNoise, vWorld.xz * 0.6), g = texture2D(uNoise, vWorld.xz * vec2(2.6, 1.7));
          vec3 c = mix(vec3(0.05, 0.12, 0.02), vec3(0.15, 0.21, 0.04), n.r * 0.7 + f.g * 0.4);
          diffuseColor.rgb = c * (1.0 + 1.3 * g.b);
        }`,
    },
  );

const sand = () =>
  surface(
    { roughness: 0.95 },
    {
      name: "sand",
      color: /* glsl */ `
        float damp = 0.0;
        {
          vec4 n = texture2D(uNoise, vWorld.xz * 0.02), g = texture2D(uNoise, vWorld.xz * 1.4), r = texture2D(uNoise, vWorld.xz * vec2(0.5, 0.12));
          float tide = 0.12 * sin(uTime * 0.55 + n.r * 5.0);
          damp = smoothstep(-0.75 + tide, -1.25 + tide, vWorld.y);
          diffuseColor.rgb = vec3(0.6, 0.46, 0.3) * (0.72 + 0.25 * n.r + 0.22 * g.b + 0.2 * r.g) * mix(1.0, 0.42, damp);
        }`,
      rough: "roughnessFactor = mix(0.95, 0.12, damp);",
      normal: /* glsl */ `
        {
          float e = 0.02; vec2 p = vWorld.xz * vec2(0.42, 0.13);
          vec2 slope = vec2(texture2D(uNoise, p + vec2(e, 0.0)).g - texture2D(uNoise, p - vec2(e, 0.0)).g, texture2D(uNoise, p + vec2(0.0, e)).g - texture2D(uNoise, p - vec2(0.0, e)).g);
          normal = normalize(normal + (viewMatrix * vec4(-slope.x, 0.0, -slope.y, 0.0)).xyz * 0.9 * (1.0 - damp));
        }`,
    },
  );

const water = () =>
  surface(
    { roughness: 0.14, metalness: 0, envMapIntensity: 1.25 },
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
      color: /* glsl */ `
        {
          vec4 n = texture2D(uNoise, vWorld.xz * 0.006), f = texture2D(uNoise, vWorld.xz * 0.05), g = texture2D(uNoise, vWorld.xz * 0.21);
          diffuseColor.rgb = mix(vec3(0.02, 0.06, 0.018), vec3(0.09, 0.14, 0.035), n.r * 0.5 + f.g * 0.6) * (0.35 + 1.1 * g.g);
        }`,
      normal: /* glsl */ `
        {
          float e = 0.012; vec2 p = vWorld.xz * 0.09;
          vec2 s = vec2(texture2D(uNoise, p + vec2(e, 0.0)).g - texture2D(uNoise, p - vec2(e, 0.0)).g, texture2D(uNoise, p + vec2(0.0, e)).g - texture2D(uNoise, p - vec2(0.0, e)).g);
          normal = normalize(normal + (viewMatrix * vec4(-s.x, 0.0, -s.y, 0.0)).xyz * 3.2);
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

const painted = (geometry: BufferGeometry, color: string) => {
  const c = new Color(color);
  const count = geometry.getAttribute("position").count;
  geometry.setAttribute(
    "color",
    new Float32BufferAttribute(
      Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(),
      3,
    ),
  );
  return geometry;
};
const slab = (
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  color: string,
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
    color,
  );

export function makeLand() {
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
  const red = "#8d5a48";
  const grey = "#9a9892";
  const pale = "#c2b8a6";
  const own: Record<string, string> = {};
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
  // Lawns, a little above their paving
  const green = lawn();
  const y = KERB + 0.05;
  const lawns = [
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
  ].map(([a, b, c, d]) => flat(a, b, c, d, y));
  add(mergeGeometries(lawns), green);
  // Beach and sea
  const beach = flat(-300, -420, -236, 420, 0, 32, 1);
  const p = beach.getAttribute("position");
  for (let k = 0; k < p.count; k++) p.setY(k, (p.getX(k) + 236) * 0.062);
  beach.computeVertexNormals();
  add(beach, sand());
  add(flat(-2600, -2200, 2600, 2200, SEA, 8, 8), water()).name = "water";
  // Hills behind the town
  const hills = new PlaneGeometry(1900, 620, 90, 30)
    .rotateX(-Math.PI / 2)
    .translate(180, 0, -545);
  const h = hills.getAttribute("position");
  const roll = dice(91);
  const bumps = Array.from({ length: 34 }, () => [
    -760 + roll() * 1880,
    -330 - roll() * 480,
    70 + roll() * 150,
    14 + roll() * 46,
  ]);
  for (let k = 0; k < h.count; k++) {
    const [x, z] = [h.getX(k), h.getZ(k)];
    let high = 0;
    for (const [bx, bz, wide, tall] of bumps)
      high += tall * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (wide * wide));
    const near = Math.min(1, Math.max(0, (-250 - z) / 220));
    h.setY(k, -4 + high * near * near * (3 - 2 * near));
  }
  hills.computeVertexNormals();
  add(hills, woods());
  return { group, roads };
}
