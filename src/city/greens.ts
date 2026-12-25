import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import type { Material } from "three";
import { Clay, dice, paint, sweep, TAU, v3 } from "../worldKit";
import { stays } from "./shadows";
import { shade, surface } from "./skins";

// Palms along the beach, camphor trees in the streets.

const leaves = (kind: "palm" | "tree") =>
  paint(512, 512, (c) => {
    const roll = dice(kind === "palm" ? 5 : 8);
    const green = (light: number) =>
      `hsl(${84 + roll() * 26} ${38 + roll() * 22}% ${light}%)`;
    c.fillStyle = "#22350f00";
    if (kind === "palm") {
      // One frond, from its foot (left) to its tip
      c.lineCap = "round";
      for (let i = 0; i < 74; i++) {
        const t = i / 73;
        const long =
          236 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.7;
        for (const side of [-1, 1]) {
          c.strokeStyle = green(17 + roll() * 17);
          c.lineWidth = 7.5 - t * 3.5;
          c.beginPath();
          c.moveTo(12 + t * 470, 256);
          c.quadraticCurveTo(
            12 + t * 470 + long * 0.22,
            256 + side * long * 0.6,
            12 + t * 470 + long * 0.42,
            256 + side * long,
          );
          c.stroke();
        }
      }
      c.strokeStyle = "#7d7a3c";
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(0, 256);
      c.lineTo(490, 256);
      c.stroke();
      return;
    }
    for (let i = 0; i < 330; i++) {
      const a = roll() * TAU;
      const r = 214 * Math.sqrt(roll());
      const x = 256 + Math.cos(a) * r;
      const y = 256 + Math.sin(a) * r;
      c.save();
      c.translate(x, y);
      c.rotate(roll() * TAU);
      c.fillStyle = green(13 + (i / 330) * 20);
      c.beginPath();
      c.moveTo(-24, 0);
      c.quadraticCurveTo(0, -15, 26, 0);
      c.quadraticCurveTo(0, 15, -24, 0);
      c.fill();
      c.strokeStyle = "#c8d89a55";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-20, 0);
      c.lineTo(22, 0);
      c.stroke();
      c.restore();
    }
  });

const foliage = (kind: "palm" | "tree") => {
  const map = leaves(kind);
  map.anisotropy = 4;
  return surface(
    {
      map,
      alphaTest: 0.42,
      side: DoubleSide,
      roughness: 0.7,
      envMapIntensity: 0.7,
    },
    {
      name: `foliage-${kind}`,
      vertexHead: "uniform float uTime;",
      vertex: /* glsl */ `{
        vec4 root = instanceMatrix[3];
        float loose = ${kind === "palm" ? "uv.x * uv.x * 0.42" : "0.06"};
        transformed += vec3(sin(uTime * 1.4 + root.x + transformed.y * 0.8 + uv.x * 3.0), 0.6 * sin(uTime * 1.9 + root.z + uv.x * 2.0), cos(uTime * 1.1 + root.z + transformed.x)) * loose;
      }`,
      // Leaves are lit as the round crown they belong to, from both sides
      normal: "normal = normalize(vNormal);",
      emissive: `{
        float back = pow(max(dot(normalize(vWorld - cameraPosition), normalize(vec3(-1.0, 0.3, 0.24))), 0.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * (0.12 + 1.1 * back) * (1.0 - uNight);
      }`,
    },
  );
};

function sheet(
  rows: [Vector3, Vector3, Vector3, number][],
  position: number[],
  normal: number[],
  uv: number[],
  index: number[],
) {
  // A strip: middle, sideways, up, and how far along it is
  const base = position.length / 3;
  rows.forEach(([at, side, up, t]) => {
    for (const s of [-1, 1]) {
      position.push(at.x + side.x * s, at.y + side.y * s, at.z + side.z * s);
      normal.push(up.x, up.y, up.z);
      uv.push(t, 0.5 + s * 0.5);
    }
  });
  for (let i = 0; i < rows.length - 1; i++) {
    const a = base + i * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
}
const mesh = (
  position: number[],
  normal: number[],
  uv: number[],
  index: number[],
) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
};

// A piece of wood without ends: they are inside others, or among the leaves
const stick = (a: Vector3, b: Vector3, ra: number, rb: number, sides: number) =>
  new CylinderGeometry(rb, ra, a.distanceTo(b), sides, 1, true)
    .translate(0, a.distanceTo(b) / 2, 0)
    .applyQuaternion(
      new Quaternion().setFromUnitVectors(
        v3(0, 1, 0),
        b.clone().sub(a).normalize(),
      ),
    )
    .translate(a.x, a.y, a.z);

function palm() {
  const roll = dice(17);
  const trunk = new Clay().add(
    sweep(
      new CatmullRomCurve3([
        v3(0, -0.2, 0),
        v3(0.12, 2.4, 0),
        v3(0.5, 5.2, 0.1),
        v3(0.72, 7.8, 0.12),
      ]),
      (t) =>
        0.24 -
        0.11 * t +
        0.02 * Math.sin(t * 90) +
        0.12 * Math.max(0, 0.08 - t) * 8,
      10,
      7,
    ),
    { tint: "#6f5f4c", to: "#94826a", gloss: 0.05 },
  );
  const [p, n, u, i] = [[], [], [], []] as number[][];
  const top = v3(0.72, 7.8, 0.12);
  for (let k = 0; k < 17; k++) {
    const a = (k / 17) * TAU * 2.62;
    const rise = 0.95 - (k / 17) * 1.35;
    const long = 3.1 + roll() * 0.7;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-out.z, 0, out.x);
    const rows = Array.from(
      { length: 7 },
      (_, j): [Vector3, Vector3, Vector3, number] => {
        const t = j / 6;
        const at = top.clone().addScaledVector(out, long * t * (1 - 0.12 * t));
        at.y += rise * long * t * 0.7 - 1.75 * t * t * (1.15 - rise * 0.35);
        return [
          at,
          side.clone().multiplyScalar(0.78),
          v3(out.x * 0.45, 0.85, out.z * 0.45).normalize(),
          t,
        ];
      },
    );
    sheet(rows, p, n, u, i);
  }
  return { trunk: trunk.build(), crown: mesh(p, n, u, i) };
}

function camphor() {
  const roll = dice(31);
  const clay = new Clay().add(
    stick(v3(0, -0.2, 0), v3(0.05, 2.6, 0), 0.2, 0.14, 8),
    { tint: "#4d4034", gloss: 0.04 },
  );
  const [p, n, u, i] = [[], [], [], []] as number[][];
  const middle = v3(0, 4.7, 0);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    clay.add(
      stick(
        v3(0.05, 2.3, 0),
        v3(Math.cos(a) * 1.4, 4.2 + roll(), Math.sin(a) * 1.4),
        0.1,
        0.03,
        5,
      ),
      { tint: "#4d4034", gloss: 0.04 },
    );
  }
  for (let k = 0; k < 34; k++) {
    const y = 1 - (k + 0.5) / 17;
    const a = k * 2.399;
    const r = Math.sqrt(1 - y * y);
    const way = v3(Math.cos(a) * r, y, Math.sin(a) * r);
    const at = middle.clone().add(v3(way.x * 1.75, way.y * 1.45, way.z * 1.75));
    const face = v3(roll() - 0.5, roll() - 0.5, roll() - 0.5)
      .addScaledVector(way, 0.9)
      .normalize();
    const side = v3(0, 1, 0).cross(face).normalize().multiplyScalar(1.15);
    const up = face.clone().cross(side).normalize().multiplyScalar(1.15);
    sheet(
      [-1, 1].map((s) => [
        at.clone().addScaledVector(up, s),
        side,
        way
          .clone()
          .add(v3(0, 0.35, 0))
          .normalize(),
        (s + 1) / 2,
      ]),
      p,
      n,
      u,
      i,
    );
  }
  return { trunk: clay.build(), crown: mesh(p, n, u, i) };
}

export type Plant = {
  x: number;
  y: number;
  z: number;
  size: number;
  kind: "palm" | "tree";
};
export function makeGreens(plants: Plant[], bark: Material) {
  const group = new Group();
  const roll = dice(77);
  for (const kind of ["palm", "tree"] as const) {
    const all = plants.filter((plant) => plant.kind === kind);
    const { trunk, crown } = kind === "palm" ? palm() : camphor();
    const leaf = foliage(kind);
    // In patches, so that those behind one's back are not drawn
    const patches = new Map<string, Plant[]>();
    for (const plant of all) {
      const key = `${Math.floor((plant.x + 300) / 150)},${Math.floor((plant.z + 300) / 150)}`;
      patches.set(key, [...(patches.get(key) ?? []), plant]);
    }
    for (const patch of patches.values()) {
      const wood = new InstancedMesh(trunk, bark, patch.length);
      const green = new InstancedMesh(crown, leaf, patch.length);
      const spot = new Object3D();
      patch.forEach(({ x, y, z, size }, k) => {
        spot.position.set(x, y, z);
        spot.rotation.set(0, roll() * TAU, 0);
        spot.scale.setScalar(size * (0.86 + roll() * 0.3));
        spot.updateMatrix();
        wood.setMatrixAt(k, spot.matrix);
        green.setMatrixAt(k, spot.matrix);
        const light = 0.8 + roll() * 0.4;
        green.setColorAt(
          k,
          new Color(light, light * (0.95 + roll() * 0.1), light * 0.9),
        );
      });
      wood.customDepthMaterial = shade.crowd;
      for (const item of [wood, green]) {
        stays(item).receiveShadow = true;
        item.renderOrder = item === wood ? 1 : 3;
        item.layers.enable(1);
        item.computeBoundingSphere();
        group.add(item);
      }
    }
  }
  return group;
}
