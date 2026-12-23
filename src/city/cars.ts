import { Group, InstancedMesh, Matrix4, Mesh, Object3D } from "three";
import type { BufferGeometry, Material } from "three";
import { coarsen } from "./pack";
import type { Pack } from "./pack";
import { darkGlass, lacquer, lights, sculpted } from "./skins";

// Cars from the sculpted parts (scripts/city/cars.py), and how each drives.

export type CarKind = "roadster" | "taxi" | "van" | "scooter";
export type Make = {
  front: number; // where the axles are, along z (forwards is +z)
  back: number;
  track: number; // half the distance between left and right wheels
  wheel: number;
  width: number; // half
  length: number; // half
  height: number;
  seat: [x: number, y: number, z: number];
  top: number; // metres a second
  pull: number;
  grip: number;
};
export const makes: Record<CarKind, Make> = {
  roadster: {
    front: 1.33,
    back: -1.27,
    track: 0.79,
    wheel: 0.335,
    width: 0.98,
    length: 2.2,
    height: 1.2,
    seat: [0.34, 0.0, -0.36],
    top: 38,
    pull: 15,
    grip: 3.6,
  },
  taxi: {
    front: 1.4,
    back: -1.36,
    track: 0.79,
    wheel: 0.325,
    width: 0.93,
    length: 2.3,
    height: 1.5,
    seat: [0.36, 0.0, -0.05],
    top: 31,
    pull: 10,
    grip: 4.4,
  },
  van: {
    front: 1.55,
    back: -1.4,
    track: 0.83,
    wheel: 0.345,
    width: 1.0,
    length: 2.45,
    height: 2.1,
    seat: [0.42, 0.3, 1.0],
    top: 27,
    pull: 8,
    grip: 4.6,
  },
  scooter: {
    front: 0.66,
    back: -0.6,
    track: 0,
    wheel: 0.245,
    width: 0.35,
    length: 0.95,
    height: 1.1,
    seat: [0, 0, -0.32],
    top: 24,
    pull: 11,
    grip: 7,
  },
};

export type Fleet = Map<string, BufferGeometry>;
export const readFleet = (pack: Pack): Fleet => pack.meshes;

export type Car = {
  kind: CarKind;
  make: Make;
  root: Group;
  frame: Group; // leans and bounces on its wheels
  brake: { value: number };
  steer(angle: number, rolled: number): void;
  away(far: boolean): void; // fewer triangles from further off
};

const rough = new WeakMap<BufferGeometry, BufferGeometry>();
const inRough = (full: BufferGeometry, grain: number) => {
  if (!rough.has(full)) rough.set(full, coarsen(full, grain));
  return rough.get(full)!;
};

let trim: Material | undefined;
let glass: Material | undefined;
// Left and right wheels of every car are instances of one sculpture
export function makeCar(
  fleet: Fleet,
  kind: CarKind,
  dye: string,
  fine: boolean,
): Car {
  trim ??= sculpted();
  glass ??= darkGlass();
  const make = makes[kind];
  const root = new Group();
  const frame = new Group();
  root.add(frame);
  const lamp = lights();
  const parts: [Mesh, BufferGeometry, number][] = [];
  const add = (part: string, material: Material, cast = false) => {
    const geometry = fleet.get(`${kind}.${part}`);
    if (!geometry) return;
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    frame.add(mesh);
    parts.push([mesh, geometry, 0.09]);
  };
  add("body", lacquer(dye, fine), true);
  add("trim", trim, true);
  add("glass", glass);
  add("lights", lamp.material);
  const spots = make.track
    ? [make.front, make.back].flatMap((z) =>
        [-1, 1].map((side) => [side * make.track, z]),
      )
    : [
        [0, make.front],
        [0, make.back],
      ];
  const wheels = new InstancedMesh(fleet.get("wheel")!, trim, spots.length);
  wheels.castShadow = true;
  wheels.frustumCulled = false;
  root.add(wheels);
  parts.push([wheels, wheels.geometry, 0.3]);
  const turn = new Object3D();
  const matrix = new Matrix4();
  const wide = make.track ? 0.38 : 0.17;
  const steer = (angle: number, rolled: number) => {
    spots.forEach(([x, z], i) => {
      turn.position.set(x, make.wheel, z);
      turn.rotation.set(0, z > 0 ? angle : 0, 0);
      turn.updateMatrix();
      matrix.makeRotationX(rolled / make.wheel);
      matrix.scale({ x: wide, y: make.wheel, z: make.wheel } as never);
      wheels.setMatrixAt(i, matrix.premultiply(turn.matrix));
    });
    wheels.instanceMatrix.needsUpdate = true;
  };
  steer(0, 0);
  let isFar = false;
  const away = (far: boolean) => {
    if (far === isFar) return;
    isFar = far;
    for (const [mesh, full, grain] of parts)
      mesh.geometry = far ? inRough(full, grain) : full;
  };
  return { kind, make, root, frame, brake: lamp.uBrake, steer, away };
}
