import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import { nature } from "./islandLand";

// The plants, stones and shells of 「LAI 群島」. Each is one geometry with its
// colours in the vertices, standing on y = 0, so a whole grove is a single
// instanced draw: plump trees built from clumps of leaves with fruit hanging
// in them, tiered cedars, palms with coconuts, and flowers with real petals.

const mix = (a: Color, b: Color, t: number) => a.clone().lerp(b, t);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const up = new Vector3(0, 1, 0);

type Shade = Color | ((at: Vector3) => Color);

// Colours a geometry by vertex and drops what the plants do not use.
function dye(geometry: BufferGeometry, shade: Shade) {
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  const at = new Vector3();
  for (let k = 0; k < position.count; k++) {
    at.fromBufferAttribute(position, k);
    (shade instanceof Color ? shade : shade(at)).toArray(colors, k * 3);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.deleteAttribute("uv");
  return geometry.index ? geometry.toNonIndexed() : geometry;
}
const join = (parts: BufferGeometry[]) => mergeGeometries(parts) ?? parts[0];

// Points spread evenly over a sphere.
const spread = (count: number) =>
  Array.from({ length: count }, (_, k) => {
    const y = 1 - ((k + 0.5) / count) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = k * 2.39996;
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });

let puffDetail = 4;
let leaves = 30;

// A clump of leaves: a ball covered in soft puffs, dark in the creases and
// light where the sun lands.
function clump(
  x: number,
  y: number,
  z: number,
  radius: number,
  puffs: number,
  low: Color,
  high: Color,
  detail = puffDetail,
) {
  const bare = new IcosahedronGeometry(1, detail);
  bare.deleteAttribute("uv");
  bare.deleteAttribute("normal");
  const geometry = mergeVertices(bare, 1e-4);
  const position = geometry.getAttribute("position");
  const centers = spread(puffs);
  const reach = 2.5 / Math.sqrt(puffs);
  const creases: number[] = [];
  const at = new Vector3();
  for (let k = 0; k < position.count; k++) {
    at.fromBufferAttribute(position, k).normalize();
    let bump = 0;
    for (const center of centers) {
      const angle = at.angleTo(center) / reach;
      if (angle < 1) bump = Math.max(bump, Math.sqrt(1 - angle * angle));
    }
    creases.push(bump);
    const r = radius * (0.8 + bump * 0.24);
    position.setXYZ(k, at.x * r, at.y * r * 0.88, at.z * r);
  }
  geometry.computeVertexNormals();
  const colors = new Float32Array(position.count * 3);
  for (let k = 0; k < position.count; k++) {
    const height = clamp(position.getY(k) / radius / 1.6 + 0.5);
    const light = clamp(height * 0.75 + (creases[k] - 0.62) * 0.95);
    mix(low, high, light).toArray(colors, k * 3);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.translate(x, y, z);
  return geometry.toNonIndexed();
}

// A leaf: two triangles a side, folded along its spine, pointing up +y.
function leafBlade(length: number, width: number, fold = 0.25) {
  const geometry = new BufferGeometry();
  const w = width / 2;
  const f = -width * fold;
  const flat = [
    [0, 0, 0],
    [-w, length * 0.45, f],
    [0, length * 0.5, 0],
    [w, length * 0.45, f],
    [0, length, f * 0.6],
  ];
  const faces = [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4];
  const both = [
    ...faces,
    ...faces.map((_, k) => faces[k - (k % 3) + 2 - (k % 3)]),
  ];
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      both.flatMap((k) => flat[k]),
      3,
    ),
  );
  geometry.computeVertexNormals();
  return geometry;
}

// Round leaves over a clump of the given radius, each overlapping the one
// below it. They take the light as the ball under them does, so the crown
// stays soft and only its outline and its colours turn leafy.
function shingles(radius: number, size: number, low: Color, high: Color) {
  const outline = [
    [0, 0],
    [-0.36, 0.2],
    [-0.5, 0.58],
    [-0.27, 0.9],
    [0, 1.02],
    [0.27, 0.9],
    [0.5, 0.58],
    [0.36, 0.2],
  ];
  const basis = new Matrix4();
  return spread(leaves).flatMap((out, k) => {
    if (out.y < -0.72) return [];
    const down = up
      .clone()
      .negate()
      .addScaledVector(out, out.y)
      .addScaledVector(
        new Vector3(Math.sin(k * 5.1), 0, Math.cos(k * 3.7)),
        0.45,
      )
      .normalize();
    const along = down.addScaledVector(out, 0.3).normalize();
    const across = along.clone().cross(out).normalize();
    const face = across.clone().cross(along);
    const at: number[] = [];
    const light: number[] = [];
    const tint: number[] = [];
    const wide = size * 0.86;
    const long = size * (0.9 + (k % 3) * 0.12);
    const tone = clamp(out.y * 0.4 + 0.42 + (k % 4) * 0.07);
    for (let n = 0; n < outline.length; n++)
      for (const p of [null, (n + 1) % outline.length, n]) {
        // Domed: the middle stands higher than the edge
        const [u, v] = p === null ? [0, 0.52] : outline[p];
        at.push(u * wide, (v - 0.35) * long, p === null ? size * 0.16 : 0);
        light.push(u * 0.5, (v - 0.5) * 0.4, 1);
        mix(low, high, clamp(tone + (p === null ? 0.12 : v * 0.16))).toArray(
          tint,
          tint.length,
        );
      }
    const leaf = new BufferGeometry();
    leaf.setAttribute("position", new Float32BufferAttribute(at, 3));
    leaf.setAttribute("normal", new Float32BufferAttribute(light, 3));
    leaf.setAttribute("color", new Float32BufferAttribute(tint, 3));
    leaf.applyMatrix4(basis.makeBasis(across, along, face));
    leaf.normalizeNormals();
    return leaf.translate(
      out.x * radius,
      out.y * radius * 0.89,
      out.z * radius,
    );
  });
}

const point = (geometry: BufferGeometry, direction: Vector3) =>
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(up, direction));

const sphere = (radius: number, w = 10, h = 8) =>
  new SphereGeometry(radius, w, h);

function trunk(height: number, low: number, high: number) {
  const geometry = new CylinderGeometry(high, low, height, 10, 4, true);
  geometry.translate(0, height / 2, 0);
  const position = geometry.getAttribute("position");
  for (let k = 0; k < position.count; k++) {
    // Roots flare out where it meets the ground.
    const y = position.getY(k) / height;
    const a = Math.atan2(position.getZ(k), position.getX(k));
    const flare = 1 + Math.max(0, 0.3 - y) * (1.5 + Math.sin(a * 5) * 0.9);
    position.setX(k, position.getX(k) * flare);
    position.setZ(k, position.getZ(k) * flare);
  }
  geometry.computeVertexNormals();
  const dark = mix(nature.trunk, nature.cliffDark, 0.5);
  return dye(geometry, (at) =>
    mix(dark, nature.trunk, clamp((at.y / height) * 1.6)),
  );
}

function broadleaf(low: Color, high: Color, fruit?: Color, petals = false) {
  const crown = [
    [0, 0.76, 0, 0.27, 26],
    [-0.19, 0.52, 0.07, 0.235, 22],
    [0.19, 0.53, 0.05, 0.235, 22],
    [0.01, 0.51, -0.19, 0.22, 20],
  ] as const;
  const parts = [trunk(0.42, 0.075, 0.055)];
  for (const [x, y, z, r, puffs] of crown) {
    parts.push(clump(x, y, z, r, puffs, low, high));
    // Leaves laid over it like shingles, tips hanging out a little.
    parts.push(
      ...shingles(r, petals ? 0.082 : 0.112, low, high).map((leaf) =>
        leaf.translate(x, y, z),
      ),
    );
  }
  if (fruit)
    for (const [x, y, z] of [
      [-0.2, 0.4, 0.27],
      [0.16, 0.44, 0.28],
      [0.01, 0.6, 0.29],
      [0.4, 0.5, -0.02],
      [-0.4, 0.47, 0],
      [0.02, 0.42, -0.4],
    ]) {
      parts.push(
        dye(sphere(0.062), (at) =>
          mix(fruit, nature.sandLight, clamp(at.y * 9) * 0.3),
        ).translate(x, y, z),
        dye(
          point(leafBlade(0.06, 0.035), new Vector3(0.7, 0.6, 0.2).normalize()),
          nature.leafLight,
        ).translate(x, y + 0.055, z),
      );
    }
  return join(parts);
}

// A cedar: four skirts of needles, each scalloped and drooping at the hem.
function cedar() {
  const parts = [trunk(0.26, 0.07, 0.05)];
  const dark = mix(nature.cedar, nature.leafDeep, 0.6);
  (
    [
      [0.16, 0.34, 0.33],
      [0.36, 0.285, 0.31],
      [0.56, 0.22, 0.29],
      [0.75, 0.145, 0.29],
    ] as const
  ).forEach(([y, radius, height], tier) => {
    const lobes = 9;
    const geometry = new ConeGeometry(radius, height, lobes * 4, 4, false);
    const position = geometry.getAttribute("position");
    for (let k = 0; k < position.count; k++) {
      const x = position.getX(k);
      const z = position.getZ(k);
      const r = Math.hypot(x, z) / radius;
      if (r < 0.02) continue;
      const a = Math.atan2(z, x) + tier * 0.4;
      const lobe = Math.abs(Math.cos((a * lobes) / 2));
      const swell = 1 + (lobe - 0.6) * 0.3 * r;
      const belly = 1 + Math.sin(r * Math.PI) * 0.16;
      position.setXYZ(
        k,
        x * swell * belly,
        position.getY(k) - lobe * r * r * 0.055,
        z * swell * belly,
      );
    }
    geometry.computeVertexNormals();
    parts.push(
      dye(geometry, (at) => {
        const r = Math.hypot(at.x, at.z) / radius;
        const a = Math.atan2(at.z, at.x) + tier * 0.4;
        const lobe = Math.abs(Math.cos((a * lobes) / 2));
        return mix(
          dark,
          nature.cedarLight,
          clamp(0.12 + r * r * lobe * 0.72 + tier * 0.07),
        );
      }).translate(0, y + height / 2, 0),
    );
  });
  return join(parts);
}

// A palm leaning towards the sea, its fronds arching over and split down the
// middle, with coconuts under them.
function palm() {
  const bend = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0.03, 0.3, 0),
    new Vector3(0.11, 0.6, 0),
    new Vector3(0.23, 0.86, 0),
  ]);
  const stem = new TubeGeometry(bend, 22, 0.05, 8);
  const position = stem.getAttribute("position");
  const middle = new Vector3();
  const at = new Vector3();
  for (let k = 0; k < position.count; k++) {
    const u = Math.floor(k / 9) / 22;
    bend.getPointAt(u, middle);
    at.fromBufferAttribute(position, k).sub(middle);
    // Rings where old fronds were.
    at.multiplyScalar((1.25 - u * 0.55) * (Math.floor(k / 9) % 2 ? 1.1 : 0.9));
    position.setXYZ(k, middle.x + at.x, middle.y + at.y, middle.z + at.z);
  }
  stem.computeVertexNormals();
  const parts = [
    dye(stem, (p) =>
      mix(nature.cliffDark, nature.cliffLight, clamp(p.y * 0.9 + 0.25)),
    ),
  ];
  const top = new Vector3(0.23, 0.86, 0);
  for (let f = 0; f < 9; f++) {
    const a = (f / 9) * Math.PI * 2 + 0.2;
    const lift = f % 2 ? 0.2 : 0.09;
    const reach = f % 2 ? 0.44 : 0.52;
    const frond: number[] = [];
    const tint: number[] = [];
    const steps = 8;
    const spine = (u: number) =>
      new Vector3(
        Math.cos(a) * reach * u,
        lift * Math.sin(u * 2.1) - u * u * 0.32,
        Math.sin(a) * reach * u,
      );
    const across = new Vector3(-Math.sin(a), 0, Math.cos(a));
    for (let k = 0; k < steps; k++) {
      const u0 = k / steps;
      const u1 = (k + 1) / steps;
      const wide = (u: number) =>
        0.085 * Math.sin(Math.min(1, u * 1.15 + 0.16) * Math.PI) ** 0.7;
      const a0 = spine(u0);
      const a1 = spine(u1);
      for (const side of [-1, 1]) {
        // Leaflets: each step narrows to a tooth, so the edge is a saw.
        const b0 = a0
          .clone()
          .lerp(a1, 0.45)
          .addScaledVector(across, side * wide(u0))
          .add(new Vector3(0, -wide(u0) * 0.45, 0));
        const b1 = a1
          .clone()
          .addScaledVector(across, side * wide(u1) * 0.45)
          .add(new Vector3(0, -wide(u1) * 0.2, 0));
        const quads =
          side > 0 ? [a0, b0, a1, a1, b0, b1] : [a0, a1, b0, a1, b1, b0];
        for (const list of [quads, [...quads].reverse()])
          for (const p of list) {
            frond.push(p.x, p.y, p.z);
            const edge = p === b0 || p === b1 ? 0.62 : 0.2;
            mix(nature.leafDeep, nature.palm, edge + u0 * 0.45).toArray(
              tint,
              tint.length,
            );
          }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(frond, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(tint, 3));
    geometry.computeVertexNormals();
    parts.push(geometry.translate(top.x, top.y + 0.02, top.z));
  }
  for (const [x, z] of [
    [0.07, 0.05],
    [-0.05, 0.07],
    [0.01, -0.08],
  ])
    parts.push(
      dye(sphere(0.055), (p) =>
        mix(nature.cliffDark, nature.trunk, clamp(p.y * 9 + 0.4)),
      ).translate(top.x + x, top.y - 0.05, top.z + z),
    );
  return join(parts);
}

// A round shrub, in flower.
function shrub(petal: Color) {
  const parts = [
    clump(0, 0.13, 0, 0.19, 24, nature.leafDeep, nature.leaf, 5),
    clump(0.14, 0.09, 0.05, 0.12, 14, nature.leafDeep, nature.leaf, 4),
  ];
  spread(26).forEach((direction, k) => {
    if (direction.y < -0.1) return;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      parts.push(
        dye(
          sphere(0.017, 5, 4).translate(
            Math.cos(a) * 0.017,
            0,
            Math.sin(a) * 0.017,
          ),
          mix(petal, nature.sandLight, (k % 3) * 0.16),
        )
          .applyQuaternion(new Quaternion().setFromUnitVectors(up, direction))
          .translate(
            direction.x * 0.192,
            0.13 + direction.y * 0.172,
            direction.z * 0.192,
          ),
      );
    }
  });
  return join(parts);
}

const stalk = (height: number) => [
  dye(
    new CylinderGeometry(0.007, 0.009, height, 5, 1, true).translate(
      0,
      height / 2,
      0,
    ),
    nature.leafDeep,
  ),
  ...[0.6, 3.6].map((a) =>
    dye(
      point(
        leafBlade(height * 0.72, 0.042),
        new Vector3(Math.cos(a) * 0.75, 0.8, Math.sin(a) * 0.75).normalize(),
      ),
      nature.leaf,
    ),
  ),
];

function tulip(petal: Color) {
  const parts = stalk(0.12);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const inner = k % 2;
    const leaf = sphere(0.03, 6, 5).scale(0.95, 1.5, 0.5);
    leaf.rotateX(0.2);
    leaf.translate(0, 0, 0.022 - inner * 0.006);
    leaf.rotateY(a);
    parts.push(
      dye(leaf, (at) =>
        mix(petal, nature.sandLight, clamp(at.y * 11) * 0.34 + inner * 0.08),
      ).translate(0, 0.155, 0),
    );
  }
  return join(parts);
}

function daisy(petal: Color, heart: Color) {
  const parts = stalk(0.12);
  const bloom: BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) {
    const leaf = sphere(0.026, 6, 4).scale(0.72, 0.3, 1.25);
    leaf.rotateX(-0.22);
    leaf.translate(0, 0.004, 0.038);
    leaf.rotateY((k / 7) * Math.PI * 2);
    bloom.push(
      dye(leaf, (at) =>
        mix(
          petal,
          nature.sandLight,
          clamp(Math.hypot(at.x, at.z) * 15 - 0.3) * 0.3,
        ),
      ),
    );
  }
  bloom.push(
    dye(sphere(0.02, 7, 5).scale(1, 0.7, 1), heart).translate(0, 0.01, 0),
  );
  parts.push(join(bloom).rotateX(0.42).translate(0, 0.13, 0.004));
  return join(parts);
}

// A tuft of grass, and the clover-like weeds that fill the lawns.
function tuft() {
  return join(
    [0, 1, 2, 3, 4, 5].map((k) => {
      const a = k * 1.21;
      const lean = 0.25 + (k % 3) * 0.2;
      return dye(
        point(
          leafBlade(0.1 + (k % 2) * 0.035, 0.026),
          new Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize(),
        ),
        (at) => mix(nature.leaf, nature.grassLight, clamp(at.y * 9)),
      ).translate(Math.cos(a) * 0.018, 0, Math.sin(a) * 0.018);
    }),
  );
}

// Clover in flower: a low cushion of round leaves with white pompoms.
function clover() {
  const parts: BufferGeometry[] = [];
  for (let k = 0; k < 9; k++) {
    const r = 0.022 * Math.sqrt(k) * 1.7;
    const [x, z] = [Math.cos(k * 2.4) * r, Math.sin(k * 2.4) * r];
    for (let n = 0; n < 3; n++) {
      const leaf = sphere(0.019, 6, 4).scale(1, 0.26, 1);
      leaf.translate(0, 0, 0.017);
      leaf.rotateX(-0.2);
      leaf.rotateY((n / 3) * Math.PI * 2 + k);
      parts.push(
        dye(leaf, (at) =>
          mix(nature.leaf, nature.grassPale, clamp(1.1 - at.z * 40) * 0.4),
        ).translate(x, 0.024 + (k % 3) * 0.006, z),
      );
    }
    if (k % 4 === 1)
      parts.push(
        dye(sphere(0.017, 7, 6), (at) =>
          mix(nature.blossom, new Color("#ffffff"), clamp(at.y * 40 + 0.6)),
        ).translate(x, 0.056, z),
      );
  }
  return join(parts);
}

// Toadstools, a big one and two small ones, with spots on their caps.
function toadstools(cap: Color) {
  const parts: BufferGeometry[] = [];
  for (const [x, z, size] of [
    [0, 0, 1],
    [0.055, 0.03, 0.62],
    [-0.04, 0.045, 0.45],
  ]) {
    const one = [
      dye(
        new CylinderGeometry(0.013, 0.019, 0.055, 8).translate(0, 0.027, 0),
        nature.sandLight,
      ),
      dye(
        new SphereGeometry(0.045, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2)
          .scale(1, 0.85, 1)
          .translate(0, 0.045, 0),
        (at) => mix(cap, nature.sandLight, clamp(0.35 - (at.y - 0.04) * 14)),
      ),
      dye(
        new CylinderGeometry(0.045, 0.02, 0.008, 14).translate(0, 0.042, 0),
        nature.sand,
      ),
    ];
    for (let k = 0; k < 6; k++) {
      const lean = k ? 0.85 : 0.1;
      const direction = new Vector3(
        Math.cos(k * 1.26) * Math.sin(lean),
        Math.cos(lean),
        Math.sin(k * 1.26) * Math.sin(lean),
      );
      one.push(
        dye(
          sphere(0.009, 6, 4)
            .scale(1, 0.45, 1)
            .applyQuaternion(
              new Quaternion().setFromUnitVectors(up, direction),
            ),
          new Color("#ffffff"),
        ).translate(
          direction.x * 0.044,
          0.045 + direction.y * 0.038,
          direction.z * 0.044,
        ),
      );
    }
    parts.push(join(one).scale(size, size, size).translate(x, 0, z));
  }
  return join(parts);
}

// What a cherry in blossom drops around itself.
function petals() {
  return join(
    Array.from({ length: 16 }, (_, k) => {
      const r = 0.1 + 0.26 * Math.sqrt((k * 7) % 16) * 0.25;
      return dye(
        sphere(0.014, 5, 3).scale(1.2, 0.16, 0.8).rotateY(k),
        k % 3 ? nature.blossom : nature.blossomDeep,
      ).translate(
        Math.cos(k * 2.4) * (r + 0.1),
        0.006,
        Math.sin(k * 2.4) * (r + 0.1),
      );
    }),
  );
}

function boulder(seed: number, tall: number) {
  const bare = new IcosahedronGeometry(0.11, 3);
  bare.deleteAttribute("uv");
  bare.deleteAttribute("normal");
  const geometry = mergeVertices(bare, 1e-4);
  const position = geometry.getAttribute("position");
  const cuts = spread(9).map((direction, k) => ({
    direction: direction.applyAxisAngle(up, seed),
    depth: 0.078 + ((k * 7 + Math.floor(seed * 5)) % 4) * 0.008,
  }));
  const at = new Vector3();
  for (let k = 0; k < position.count; k++) {
    at.fromBufferAttribute(position, k);
    // Flat faces with soft edges, like stone worn by the sea.
    for (const { direction, depth } of cuts) {
      const over = at.dot(direction) - depth;
      if (over > 0) at.addScaledVector(direction, -over * 0.85);
    }
    position.setXYZ(k, at.x * 1.15, at.y * tall + 0.035, at.z);
  }
  geometry.computeVertexNormals();
  return dye(geometry, (p) =>
    mix(nature.stoneDark, nature.stone, clamp(p.y * 9 + 0.15)),
  );
}

function shell() {
  const geometry = new SphereGeometry(
    0.05,
    14,
    7,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );
  const position = geometry.getAttribute("position");
  for (let k = 0; k < position.count; k++) {
    const x = position.getX(k);
    const z = position.getZ(k);
    const a = Math.atan2(x, z + 0.05);
    position.setXYZ(
      k,
      x,
      position.getY(k) * (0.5 + Math.cos(a * 12) * 0.1),
      z * 0.85,
    );
  }
  geometry.computeVertexNormals();
  return dye(geometry, (p) =>
    mix(nature.peach, nature.sandLight, clamp(p.z * 10 + 0.5)),
  );
}

function starfish() {
  const parts: BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const arm = new ConeGeometry(0.022, 0.075, 6);
    arm.scale(1, 1, 0.55);
    arm.translate(0, 0.032, 0);
    arm.rotateX(Math.PI / 2);
    arm.rotateY((k / 5) * Math.PI * 2);
    parts.push(
      dye(arm, (p) =>
        mix(nature.orange, nature.sandLight, clamp(p.y * 40) * 0.4),
      ),
    );
  }
  return join(parts).translate(0, 0.012, 0);
}

// `light` keeps fewer triangles in them, for small screens.
export function flora(light = false) {
  puffDetail = light ? 3 : 4;
  leaves = light ? 20 : 30;
  const { leaf, leafLight, leafDeep } = nature;
  return {
    trees: [
      broadleaf(leafDeep, leafLight),
      broadleaf(leafDeep, mix(leaf, leafLight, 0.6), nature.apple),
      broadleaf(leafDeep, leafLight, nature.orange),
      broadleaf(
        nature.blossomDeep,
        mix(nature.blossom, nature.sandLight, 0.5),
        undefined,
        true,
      ),
    ],
    cedar: cedar(),
    palm: palm(),
    shrubs: [
      shrub(nature.blossomDeep),
      shrub(nature.sandLight),
      shrub(nature.violet),
    ],
    flowers: [
      tulip(nature.apple),
      tulip(new Color("#ffc832")),
      daisy(new Color("#ffffff"), new Color("#ffc832")),
      daisy(nature.blossomDeep, new Color("#ffc832")),
      tulip(nature.violet),
    ],
    tuft: tuft(),
    clover: clover(),
    toadstools: [toadstools(nature.apple), toadstools(nature.orange)],
    petals: petals(),
    boulders: [boulder(0.4, 0.8), boulder(1.9, 1.15)],
    shell: shell(),
    starfish: starfish(),
  };
}
