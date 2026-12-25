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
import { placed, twin, weld } from "./pack";
import type { Fineness, Pack, Step } from "./pack";
import { Beams, Glints } from "./patches";
import type { Footing } from "./patches";
import { bodywork, darkGlass, shade, shared } from "./skins";
import { addWagons } from "./wagons";

// Cars from the sculpted parts (scripts/city/cars.py), and how each drives.

export type CarKind =
  | "roadster"
  | "taxi"
  | "van"
  | "scooter"
  | "bus"
  | "truck"
  | "garbage";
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
  bus: {
    front: 3.5,
    back: -2.9,
    track: 1.06,
    wheel: 0.47,
    width: 1.27,
    length: 5.5,
    height: 3.2,
    seat: [0.62, 0.62, 4.3],
    top: 20,
    pull: 4,
    grip: 5,
  },
  truck: {
    front: 1.35,
    back: -1.25,
    track: 0.74,
    wheel: 0.31,
    width: 0.84,
    length: 2.25,
    height: 1.95,
    seat: [0.36, 0.32, 1.2],
    top: 25,
    pull: 7,
    grip: 4.6,
  },
  garbage: {
    front: 2.35,
    back: -1.65,
    track: 0.98,
    wheel: 0.45,
    width: 1.18,
    length: 3.7,
    height: 2.9,
    seat: [0.55, 0.72, 2.75],
    top: 18,
    pull: 4,
    grip: 5,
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

// How far away a plainer shape will do, for a car and for a scooter
const PLAIN = { car: [8, 26, 60], scooter: [5, 15, 34] };
const SIGHT = 260;
const SHINE = 70; // how far away the wet street still mirrors them
const SHADE = 60; // and how far away it is dark under them
const LAMPS = 100; // how far away their lamps light the road by night
export const EMPTY = -1; // for a brake: nobody is in it, no lamp is on

// Only as many of them as there are now
const send = (list: InstancedBufferAttribute, count: number) => {
  list.clearUpdateRanges();
  list.addUpdateRange(0, count * list.itemSize);
  list.needsUpdate = true;
};
// Many of one shape, drawn at once
class Lot {
  mesh: InstancedMesh;
  private dyes: InstancedBufferAttribute | null = null;
  constructor(
    shape: BufferGeometry,
    material: Material,
    most: number,
    { dyed = false, cast = false, mirrored = false } = {},
  ) {
    this.mesh = new InstancedMesh(shape, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cast;
    this.mesh.customDepthMaterial = shade.crowd;
    this.mesh.receiveShadow = true;
    if (mirrored) this.mesh.layers.set(1);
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
    send(mesh.instanceMatrix, mesh.count);
    if (dyes) send(dyes, mesh.count);
  }
}

// Where its lamps are, at one end of it: to the side, up, along
const ends = (shape: BufferGeometry, { length }: Make, end: 1 | -1) => {
  const at = shape.getAttribute("position");
  const sum = [0, 0, 0];
  let count = 0;
  for (let k = 0; k < at.count; k++) {
    if (at.getZ(k) * end < length * 0.6) continue;
    count++;
    sum[0] += Math.abs(at.getX(k));
    sum[1] += at.getY(k);
    sum[2] += at.getZ(k);
  }
  return sum.map((one) => one / Math.max(1, count));
};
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
const wheelsOf = new Map(Object.values(makes).map((one) => [one, spots(one)]));

// All that drives in the city or stands by the kerb. However many there are,
// they are a dozen draws: every kind is there in four finenesses, and each
// frame fills in who is seen
export class Motorcade {
  group = new Group();
  private cars: (Car & { dye: Color; turned: number; rolled: number })[] = [];
  private rows: Row[] = [];
  // In four finenesses, and once more as the wet street mirrors them: there
  // the plainest will do
  private bodies = new Map<CarKind | "parked", Lot[]>();
  private windows = new Map<CarKind, Lot>();
  private wheels: Lot[];
  private all: Lot[] = [];

  private lamps = new Map<CarKind, number[][]>(); // before and behind
  private beams = new Beams(90);
  private glints = new Glints(180);
  private footing: Footing;

  constructor(pack: Pack, footing: Footing) {
    this.footing = footing;
    this.group.add(this.beams.mesh, this.glints.mesh);
    addWagons(pack);
    const paint = bodywork();
    const glass = darkGlass();
    const lot = (...given: ConstructorParameters<typeof Lot>) => {
      const made = new Lot(...given);
      this.all.push(made);
      this.group.add(made.mesh);
      return made;
    };
    const get = (name: string) => pack.meshes.get(name)!;
    // Only what is near throws a shadow
    const lots = (shapes: Fineness, most: number) => [
      ...shapes.map((shape, step) =>
        lot(shape, paint, most, { dyed: true, cast: step < 2 }),
      ),
      lot(twin(shapes[3]), paint, most, { dyed: true, mirrored: true }),
    ];
    for (const [kind, most] of [
      ["roadster", 6],
      ["taxi", 60],
      ["van", 20],
      ["scooter", 36],
      ["bus", 4],
      ["truck", 10],
      ["garbage", 1],
      ["parked", 320],
    ] as const) {
      const name = kind === "parked" ? "scooter" : kind;
      const pane = pack.meshes.get(`${kind}.glass`);
      const parts: Parameters<typeof weld>[0] = [
        [get(`${name}.trim`), 0],
        [get(`${name}.body`), 1],
        [get(`${name}.lights`), 2],
      ];
      const [lights] = get(`${name}.lights`);
      if (kind !== "parked")
        this.lamps.set(kind, [
          ends(lights, makes[name], 1),
          ends(lights, makes[name], -1),
        ]);
      const marks = pack.meshes.get(`${name}.marks`);
      if (marks) parts.push([marks, 0, 0, name === "scooter" ? 0 : 1]);
      // From afar the windows are dark paint
      if (pane) parts.push([pane, 3, 2]);
      // Seen from afar no wheel turns, and those of scooters that stand never do
      const { itemSize } = get(`${name}.body`)[0].getAttribute("normal");
      const disc = get(itemSize === 3 ? "disc.built" : "disc");
      const [, plain] = get("wheel");
      const { track, wheel: r } = makes[name];
      for (const [x, z] of spots(makes[name])) {
        const there = (wide: number) =>
          new Matrix4().makeScale(wide, r, r).setPosition(x, r, z);
        if (kind === "parked")
          parts.push([
            placed([plain, plain, plain, plain], there(0.17)),
            0,
            0,
            0,
          ]);
        parts.push([
          placed(disc, there(track ? 0.24 : 0.12)),
          0,
          kind === "parked" ? 1 : 2,
        ]);
      }
      this.bodies.set(kind, lots(weld(parts), most));
      if (pane && kind !== "parked")
        this.windows.set(kind, lot(pane[0].clone(), glass, most));
    }
    const [round, , plainest] = get("wheel");
    this.wheels = lots(weld([[[round, plainest, plainest, plainest], 0]]), 240);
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

  // A car that stands there
  leave(kind: CarKind, dye: string, x: number, z: number, heading: number) {
    const car = this.add(kind, dye);
    car.brake.value = EMPTY;
    car.root.position.set(x, 0, z);
    car.root.rotation.y = heading;
  }

  private shade(place: Matrix4, { track, width, length }: Make) {
    if (track) this.footing.put(place, width - 0.12, length - 0.12, 0.42, 0.62);
    else this.footing.put(place, 0.12, length - 0.2, 0.26, 0.45);
  }

  private light(car: Car, own: boolean) {
    const { matrix } = car.root;
    const [front, back] = this.lamps.get(car.kind)!;
    const two = car.make.track > 0;
    const red = 0.22 + 0.3 * Math.min(1, car.brake.value);
    // His own lamps light all there is, not only the road (uLamps in skins.ts)
    if (!own) this.beams.put(matrix, front[0], front[2], two ? 15 : 10, 0.4);
    this.beams.put(matrix, back[0], back[2], 3.4, -red);
    if (shared.uGlare.value < 1) return;
    for (const e of two ? [-1, 1] : [0]) {
      this.glints.put(matrix, e * front[0], front[1], front[2], 0.85);
      this.glints.put(matrix, e * back[0], back[1], back[2], -red * 2);
    }
  }

  // One of each, wherever it is, in one of its finenesses
  rehearse(step: Step) {
    for (const lot of this.all) lot.clear();
    for (const lots of this.bodies.values())
      for (const k of [step, 4]) lots[k].put(whole, white);
    for (const lot of this.windows.values()) lot.put(whole);
    this.wheels[step].put(whole, white);
    for (const lot of this.all) lot.send();
    for (const some of [this.beams, this.glints]) {
      some.clear();
      some.put(whole, 0.6, 1, 2, 0.5);
      some.send();
    }
  }

  // Before every frame: who is seen from here
  draw(
    eye: Vector3,
    view: Frustum,
    reach: number,
    zoom: number,
    own?: Object3D,
  ) {
    for (const lot of this.all) lot.clear();
    this.beams.clear();
    this.glints.clear();
    const dark = shared.uNight.value > 0.35;
    for (const car of this.cars) {
      const { root, frame, kind, make, dye } = car;
      const far = root.position.distanceTo(eye);
      if (far > SIGHT) continue;
      ball.center.copy(root.position);
      ball.radius = 3;
      // Behind one's back, its shadow may still be in front
      if (far > 24 && !view.intersectsSphere(ball)) continue;
      const step = fineness(far * zoom, kind === "scooter");
      root.updateMatrix();
      frame.updateMatrix();
      whole.multiplyMatrices(root.matrix, frame.matrix);
      const lots = this.bodies.get(kind)!;
      lots[step].put(whole, dye, car.brake.value);
      if (far < SHINE) lots[4].put(whole, dye, car.brake.value);
      if (far < SHADE) this.shade(root.matrix, make);
      if (dark && far < LAMPS && car.brake.value > EMPTY)
        this.light(car, root === own);
      if (step > 1) continue;
      this.windows.get(kind)?.put(whole);
      const wide = make.track ? 0.38 : 0.17;
      for (const [x, z] of wheelsOf.get(make)!) {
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
      const lots = this.bodies.get("parked")!;
      const lot = lots[fineness(far * zoom, true)];
      for (const { place, dye } of scooters) {
        lot.put(place, dye, EMPTY);
        if (far < SHINE * 0.6) lots[4].put(place, dye, EMPTY);
        if (far < SHADE * 0.5) this.shade(place, makes.scooter);
      }
    }
    for (const lot of this.all) lot.send();
    this.beams.send();
    this.glints.send();
  }
}
const fineness = (far: number, small: boolean) => {
  const plain = PLAIN[small ? "scooter" : "car"];
  let step = 0;
  while (step < plain.length && far > plain[step]) step++;
  return step as Step;
};
const white = new Color("#fff");
const ball = new Sphere();
const whole = new Matrix4();
const wheel = new Matrix4();
const turn = new Object3D();
const size = new Object3D().scale;
