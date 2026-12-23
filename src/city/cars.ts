import {
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Object3D,
  Sphere,
} from "three";
import type { BufferGeometry, Frustum, Material, Vector3 } from "three";
import { coarsen, weld } from "./pack";
import type { Pack } from "./pack";
import { bodywork, darkGlass, shade } from "./skins";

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

export type Car = {
  kind: CarKind;
  make: Make;
  root: Object3D; // where it stands
  frame: Object3D; // leans and bounces on its wheels
  brake: { value: number };
  steer(angle: number, rolled: number): void;
};

// How far away a plainer shape will do, and how much plainer it is
const NEAR = 9;
const MIDDLE = 30;
const SIGHT = 260;
const grains = [0, 0.045, 0.12] as const;

// Many of one shape, drawn at once
class Lot {
  mesh: InstancedMesh;
  private dyes: InstancedBufferAttribute | null = null;
  constructor(
    shape: BufferGeometry,
    material: Material,
    most: number,
    { dyed = false, cast = false } = {},
  ) {
    this.mesh = new InstancedMesh(shape, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cast;
    this.mesh.customDepthMaterial = shade.crowd;
    this.mesh.receiveShadow = true;
    if (dyed) this.mesh.layers.enable(1);
    if (!dyed) return;
    this.dyes = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    shape.setAttribute("dye", this.dyes);
  }
  clear() {
    this.mesh.count = 0;
  }
  put(place: Matrix4, dye?: Color, brake = 0) {
    const { mesh, dyes } = this;
    if (mesh.count >= mesh.instanceMatrix.count) return;
    place.toArray(mesh.instanceMatrix.array, mesh.count * 16);
    if (dyes && dye) dyes.setXYZW(mesh.count, dye.r, dye.g, dye.b, brake);
    mesh.count++;
  }
  send() {
    const { mesh, dyes } = this;
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    for (const [item, size] of [
      [mesh.instanceMatrix, 16],
      [dyes, 4],
    ] as const) {
      if (!item) continue;
      item.clearUpdateRanges();
      item.addUpdateRange(0, mesh.count * size);
      item.needsUpdate = true;
    }
  }
}

type Row = { ball: Sphere; scooters: { place: Matrix4; dye: Color }[] };
const spots = ({ track, front, back }: Make) =>
  track
    ? [
        [-track, front],
        [track, front],
        [-track, back],
        [track, back],
      ]
    : [
        [0, front],
        [0, back],
      ];

// All that drives in the city or stands by the kerb. However many there are,
// they are a dozen draws: every kind is there in three finenesses, and each
// frame fills in who is seen
export class Motorcade {
  group = new Group();
  private cars: (Car & { dye: Color; turned: number; rolled: number })[] = [];
  private rows: Row[] = [];
  private bodies = new Map<CarKind | "parked", Lot[]>();
  private windows = new Map<CarKind, Lot>();
  private wheels: Lot[];
  private all: Lot[] = [];

  constructor(pack: Pack) {
    const paint = bodywork();
    const glass = darkGlass();
    const lot = (...given: ConstructorParameters<typeof Lot>) => {
      const made = new Lot(...given);
      this.all.push(made);
      this.group.add(made.mesh);
      return made;
    };
    const get = (name: string, grain: number) => {
      const full = pack.meshes.get(name)!;
      return grain ? coarsen(full, grain) : full;
    };
    for (const [kind, most] of [
      ["roadster", 6],
      ["taxi", 20],
      ["van", 8],
      ["scooter", 4],
      ["parked", 220],
    ] as const) {
      const name = kind === "parked" ? "scooter" : kind;
      const pane = pack.meshes.get(`${kind}.glass`);
      this.bodies.set(
        kind,
        grains.map((grain, step) => {
          const parts: [BufferGeometry, number][] = [
            [get(`${name}.trim`, grain), 0],
            [get(`${name}.body`, grain), 1],
            [get(`${name}.lights`, grain / 2), 2],
          ];
          if (pane && step === 2) parts.push([coarsen(pane, grain), 3]);
          if (kind === "parked")
            for (const [x, z] of spots(makes.scooter)) {
              const wheel = get("wheel", [0.09, 0.2, 0.5][step]).clone();
              const { wheel: r } = makes.scooter;
              wheel.scale(0.17, r, r).translate(x, r, z);
              parts.push([wheel, 0]);
            }
          return lot(weld(parts), paint, most, {
            dyed: true,
            cast: step < 2,
          });
        }),
      );
      if (pane && kind !== "parked")
        this.windows.set(kind, lot(pane.clone(), glass, most));
    }
    this.wheels = [0, 0.13, 0.42].map((grain, step) => {
      // The dyes are per lot, and this one needs none
      const shape = weld([[get("wheel", grain), 0]]);
      return lot(shape, paint, 80, { dyed: true, cast: step < 2 });
    });
  }

  add(kind: CarKind, dye: string): Car {
    const car = {
      kind,
      make: makes[kind],
      root: new Object3D(),
      frame: new Object3D(),
      brake: { value: 0 },
      dye: new Color(dye),
      turned: 0,
      rolled: 0,
      steer(angle: number, rolled: number) {
        car.turned = angle;
        car.rolled = rolled;
      },
    };
    this.cars.push(car);
    return car;
  }

  // Scooters side by side along the kerb
  park(places: { place: Matrix4; dye: Color }[]) {
    const ball = new Sphere().setFromPoints(
      places.map(({ place }) =>
        new Object3D().position.setFromMatrixPosition(place),
      ),
    );
    ball.radius += 1.2;
    this.rows.push({ ball, scooters: places });
  }

  // One of each, wherever it is, in one of its finenesses
  rehearse(step: 0 | 1 | 2) {
    for (const lot of this.all) lot.clear();
    for (const lots of this.bodies.values()) lots[step].put(whole, white);
    for (const lot of this.windows.values()) lot.put(whole);
    this.wheels[step].put(whole, white);
    for (const lot of this.all) lot.send();
  }

  // Before every frame: who is seen from here
  draw(eye: Vector3, view: Frustum, reach: number) {
    for (const lot of this.all) lot.clear();
    for (const car of this.cars) {
      const { root, frame, kind, make, dye } = car;
      const far = root.position.distanceTo(eye);
      if (far > SIGHT) continue;
      ball.center.copy(root.position);
      ball.radius = 3;
      // Behind one's back, its shadow may still be in front
      if (far > 24 && !view.intersectsSphere(ball)) continue;
      const step = far < NEAR ? 0 : far < MIDDLE ? 1 : 2;
      root.updateMatrix();
      frame.updateMatrix();
      whole.multiplyMatrices(root.matrix, frame.matrix);
      this.bodies.get(kind)![step].put(whole, dye, car.brake.value);
      if (step < 2) this.windows.get(kind)?.put(whole);
      const wide = make.track ? 0.38 : 0.17;
      for (const [x, z] of spots(make)) {
        turn.position.set(x, make.wheel, z);
        turn.rotation.set(0, z > 0 ? car.turned : 0, 0);
        turn.updateMatrix();
        wheel.makeRotationX(car.rolled / make.wheel);
        wheel.scale(size.set(wide, make.wheel, make.wheel));
        wheel.premultiply(turn.matrix).premultiply(root.matrix);
        this.wheels[step].put(wheel, dye);
      }
    }
    for (const { ball, scooters } of this.rows) {
      const far = ball.center.distanceTo(eye);
      if (far > reach || (far > 24 && !view.intersectsSphere(ball))) continue;
      const step = far < NEAR ? 0 : far < MIDDLE ? 1 : 2;
      const lot = this.bodies.get("parked")![step];
      for (const { place, dye } of scooters) lot.put(place, dye);
    }
    for (const lot of this.all) lot.send();
  }
}
const white = new Color("#fff");
const ball = new Sphere();
const whole = new Matrix4();
const wheel = new Matrix4();
const turn = new Object3D();
const size = new Object3D().scale;
