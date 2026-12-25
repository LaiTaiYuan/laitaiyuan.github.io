import {
  BufferGeometry,
  Float32BufferAttribute,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Sphere,
  Vector3,
} from "three";
import { dice, dist, TAU } from "../worldKit";
import { surface } from "./skins";

// Grass one can tell the blades of. The lawns (land.ts) are cut into tiles, and
// those around the camera are given blades, daisies among them. They are the
// colour of the ground they stand on, so that nobody sees where they end; they
// bend to the wind, and to the lion.

export type Lawn = readonly [x0: number, z0: number, x1: number, z1: number];
const TILE = 4; // metres
const SHARES = [1, 0.7, 0.4]; // of the blades of a tile

const blades = (uWho: { value: Vector3 }, uFar: { value: number }) =>
  surface(
    { roughness: 0.9 },
    {
      name: "blades",
      uniforms: { uWho, uFar },
      // `blade`: to which side this corner is, how far up, how soon it is left
      // out, and its number. `petal`: from the middle of a flower, and 1 for
      // white, 2 for yellow. `tile`: its corner and how large it is
      vertexHead: /* glsl */ `
        attribute vec4 blade, petal, tile;
        uniform float uTime, uFar; uniform vec3 uWho; uniform sampler2D uNoise;
        varying vec3 vBlade;`,
      start: "objectNormal = normalize(vec3(sin(blade.w * 40.0) * 0.35, 1.0, cos(blade.w * 40.0) * 0.35));", // prettier-ignore
      vertex: /* glsl */ `{
        vec3 foot = vec3(tile.x + position.x * tile.z, position.y, tile.y + position.z * tile.w);
        vec2 way = foot.xz - cameraPosition.xz;
        float far = length(way);
        // The same patches as on the ground: lush, dry, and bare where all walk
        vec4 n = textureLod(uNoise, foot.xz * 0.024, 0.0), f = textureLod(uNoise, foot.xz * 0.6, 0.0);
        float lush = clamp(n.r * 0.9 + f.g * 0.5 - 0.2, 0.0, 1.0);
        float bare = smoothstep(0.7, 0.8, n.g + 0.2 * f.r);
        // Fewer and fewer of them the further away, and each a little wider
        float share = 1.12 - far / uFar - bare;
        float grown = smoothstep(0.0, 0.22, share - blade.z);
        float tall = (0.045 + 0.05 * fract(blade.w * 7.3) + 0.05 * f.g) * grown;
        vec2 off = foot.xz - uWho.xz;
        float near = length(off);
        float trod = smoothstep(0.75, 0.15, near + abs(foot.y - uWho.y));
        float gust = textureLod(uNoise, foot.xz * 0.02 + uTime * vec2(-0.05, 0.02), 0.0).r - 0.4;
        vec2 lean = 0.55 * vec2(sin(blade.w * 91.0), cos(blade.w * 91.0)) + vec2(0.9, 0.34) * (gust + 0.05 * sin(uTime * 3.1 + blade.w * 50.0));
        lean = mix(lean, off / max(near, 0.05) * 1.6, trod);
        vBlade = mix(vec3(0.17, 0.21, 0.045), vec3(0.045, 0.105, 0.018), 1.0 - lush);
        if (petal.w > 0.5) {
          float open = grown * step(0.46, f.r) * (1.0 - trod);
          float high = 0.11 + 0.07 * fract(blade.w * 3.7);
          transformed = foot + (petal.xyz + vec3(lean.x * 0.05, high, lean.y * 0.05)) * open;
          vBlade = petal.w > 1.5 ? vec3(0.8, 0.45, 0.02) : vec3(0.72, 0.72, 0.68);
        } else {
          vec2 aside = vec2(-way.y, way.x) / max(far, 0.01) * max(0.0045, far * 0.0011) * grown;
          float up = blade.y * (1.0 - 0.55 * trod);
          transformed = foot + vec3(aside.x * blade.x + lean.x * tall * blade.y, tall * up, aside.y * blade.x + lean.y * tall * blade.y);
          vBlade *= mix(0.45, 1.75, blade.y) * (0.8 + 0.4 * fract(blade.w * 13.0));
        }
      }`,
      head: "varying vec3 vBlade;",
      color: "diffuseColor.rgb = vBlade;",
      // The sun shines through the tips
      emissive: `totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * 0.12 * pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 2.0) * sunlight();`, // prettier-ignore
    },
  );

// The blades of one tile, 1 by 1, and flowers among them: these come first, and
// then the blades, last those that are the first to be left out
function patch(many: number, flowers: number) {
  const roll = dice(41);
  const [position, blade, petal]: number[][] = [[], [], []];
  const corner = (
    [x, z]: number[],
    [side, up, rank, seed]: number[],
    leaf = [0, 0, 0, 0],
  ) => {
    position.push(x, 0, z);
    blade.push(side, up, rank, seed);
    petal.push(...leaf);
  };
  for (let k = 0; k < flowers; k++) {
    const at = [roll(), roll()];
    const [turn, seed, tip] = [roll() * TAU, roll(), 0.35 * (roll() - 0.5)];
    const leaf = (a: number, r: number, y: number, tint: number) => [
      Math.cos(a) * r,
      y + Math.sin(a) * r * tip,
      Math.sin(a) * r,
      tint,
    ];
    for (let i = 0; i < 6; i++) {
      const a = turn - (i / 6) * TAU;
      const rank = 0.45 * (k / flowers);
      corner(at, [0, 1, rank, seed], leaf(a, 0.002, 0, 1));
      corner(at, [0, 1, rank, seed], leaf(a + 0.42, 0.021, 0.003, 1));
      corner(at, [0, 1, rank, seed], leaf(a - 0.42, 0.021, 0.003, 1));
    }
    for (let i = 0; i < 4; i++) {
      const a = turn - (i / 4) * TAU;
      corner(at, [0, 1, 0.1, seed], leaf(a, 0, 0.007, 2));
      corner(at, [0, 1, 0.1, seed], leaf(a + TAU / 4, 0.008, 0.005, 2));
      corner(at, [0, 1, 0.1, seed], leaf(a, 0.008, 0.005, 2));
    }
  }
  const first = position.length / 3;
  for (let k = 0; k < many; k++) {
    const at = [roll(), roll()];
    const [rank, seed] = [k / many, roll()];
    corner(at, [-1, 0, rank, seed]);
    corner(at, [1, 0, rank, seed]);
    corner(at, [0, 1, rank, seed]);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(position, 3));
  shape.setAttribute("blade", new Float32BufferAttribute(blade, 4));
  shape.setAttribute("petal", new Float32BufferAttribute(petal, 4));
  return { shape, first };
}

export function makeGrass(lawns: readonly Lawn[], y: number, plain: boolean) {
  const uWho = { value: new Vector3() };
  const uFar = { value: plain ? 14 : 20 };
  const tiles: number[] = []; // four numbers each: a corner, and its size
  for (const [x0, z0, x1, z1] of lawns) {
    const [nx, nz] = [x1 - x0, z1 - z0].map((v) => Math.round(v / TILE));
    const [w, d] = [(x1 - x0) / nx, (z1 - z0) / nz];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) tiles.push(x0 + i * w, z0 + j * d, w, d);
  }
  const many = plain ? 1600 : 3000;
  const { shape: one, first } = patch(many, plain ? 18 : 30);
  const coat = blades(uWho, uFar);
  const group = new Group();
  // The further away a tile is, the fewer of its blades are sent at all
  const rings = SHARES.map((share, k) => {
    const shape = new InstancedBufferGeometry();
    for (const [name, part] of Object.entries(one.attributes))
      shape.setAttribute(name, part);
    const most = (plain ? [20, 30, 40] : [30, 50, 70])[k];
    const here = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    shape.setAttribute("tile", here);
    shape.setDrawRange(0, first + Math.ceil(many * share) * 3);
    shape.instanceCount = 1;
    const mesh = new Mesh(shape, coat);
    mesh.position.y = y;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = 3;
    group.add(mesh);
    return { mesh, shape, here, most, count: 0 };
  });
  const ball = new Sphere(new Vector3(0, y, 0), TILE * 0.8);
  return {
    group,
    // Which tiles are seen from here; whoever walks there treads it down
    draw(eye: Vector3, view: Frustum, who: Vector3) {
      uWho.value.copy(who).setY(who.y - y);
      for (const ring of rings) ring.count = 0;
      if (eye.y < 12)
        for (let k = 0; k < tiles.length; k += 4) {
          ball.center.x = tiles[k] + tiles[k + 2] / 2;
          ball.center.z = tiles[k + 1] + tiles[k + 3] / 2;
          const far = dist(ball.center.x - eye.x, ball.center.z - eye.z);
          if (far > uFar.value + TILE * 0.7 || !view.intersectsSphere(ball))
            continue;
          const share = 1.12 - (far - TILE * 0.71) / uFar.value;
          const ring = rings[share > SHARES[1] ? 0 : share > SHARES[2] ? 1 : 2];
          const { here, most, count } = ring;
          if (count === most) continue;
          for (let i = 0; i < 4; i++) here.array[count * 4 + i] = tiles[k + i];
          ring.count++;
        }
      for (const { mesh, shape, here, count } of rings) {
        mesh.visible = count > 0;
        if (!count) continue;
        shape.instanceCount = count;
        here.clearUpdateRanges();
        here.addUpdateRange(0, count * 4);
        here.needsUpdate = true;
      }
    },
  };
}
export type Grass = ReturnType<typeof makeGrass>;
