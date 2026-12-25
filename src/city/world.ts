import {
  ACESFilmicToneMapping,
  BufferGeometry,
  Float32BufferAttribute,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import type { Object3D } from "three";
import { Clay, clamp, dice, limb, mix, TAU, v3 } from "../worldKit";
import castFile from "./cast.bin?url";
import { makeAnimal, makeLion } from "./cast";
import type { Act, Animal, Body } from "./cast";
import { Motorcade } from "./cars";
import type { Car, CarKind } from "./cars";
import fleetFile from "./fleet.bin?url";
import { likeScreen, makeGlow } from "./glow";
import { mirror } from "./land";
import { makePace } from "./pace";
import type { Quality } from "./pace";
import { unpack } from "./pack";
import type { Pack } from "./pack";
import { blockAt, centre, fence, ground, LINES, onRoad, route } from "./plan";
import type { Spot } from "./plan";
import { makeSky } from "./sky";
import { built, forget, makeNoise, shared } from "./skins";
import type { Sound } from "./sound";
import { makeTown } from "./town";

// LAI CITY as it runs: the lion on foot, at the wheel and in the air, traffic
// and passers-by, the camera behind him, and the picture itself. What there is
// to do in it is in missions.ts.

export type Input = {
  x: number; // to the right, -1 to 1
  y: number; // ahead
  run: boolean;
  jump: boolean;
  brake: boolean;
};
export type Ride = {
  car: Car;
  x: number;
  y: number;
  z: number;
  heading: number;
  ahead: number; // speed along the car, and sideways
  side: number;
  turned: number;
  rolled: number;
  lean: number;
};
export type Person = {
  body: Body;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  act: Act;
  kind: Animal;
  tick?: (dt: number) => void;
  owed?: number; // seconds its body has not moved for, and how many pictures
  turn?: number;
};

const near = (from: number, to: number) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
const shirts = [
  "#c9503c",
  "#2f6f9e",
  "#e0b040",
  "#4f8a63",
  "#7a5a9a",
  "#e8e2d4",
  "#26314a",
  "#d98a9a",
];
const trousers = ["#27324a", "#4a4238", "#6d7480", "#1d1f26", "#8a7a5e"];
const paints = [
  "#e9b11c",
  "#e9b11c",
  "#e9b11c",
  "#d9dbdc",
  "#23272e",
  "#7c1f22",
  "#44607c",
  "#b9bcc0",
];

// Around a block, with round corners: how far along, to a place and a heading
type Box = [left: number, top: number, right: number, bottom: number];
type Stand = { x: number; z: number; heading: number };
function lap(
  [left, top, right, bottom]: Box,
  r: number,
  s: number,
  out: Stand,
) {
  const bow = (Math.PI / 2) * r;
  const all = 2 * (right - left + bottom - top - r * 4) + 4 * bow;
  s = ((s % all) + all) % all;
  // East, south, west and north again
  for (let leg = 0; ; leg = (leg + 1) % 4) {
    const dx = leg % 2 ? 0 : 1 - leg;
    const dz = leg % 2 ? 2 - leg : 0;
    const long = (leg % 2 ? bottom - top : right - left) - r * 2;
    const x = leg < 1 ? left + r : leg < 2 ? right : leg < 3 ? right - r : left;
    const z = leg < 1 ? top : leg < 2 ? top + r : leg < 3 ? bottom : bottom - r;
    out.heading = Math.atan2(dx, dz);
    if (s < long) {
      out.x = x + dx * s;
      out.z = z + dz * s;
      return out;
    }
    s -= long;
    if (s < bow) {
      // The corner turns to the right of where it was going
      const a = s / r;
      const ahead = long + Math.sin(a) * r;
      const right2 = (1 - Math.cos(a)) * r;
      out.x = x + dx * ahead - dz * right2;
      out.z = z + dz * ahead + dx * right2;
      out.heading -= a;
      return out;
    }
    s -= bow;
  }
}

export type World = Awaited<ReturnType<typeof makeWorld>>;

export async function makeWorld(
  canvas: HTMLCanvasElement,
  options: {
    quality: Quality;
    sound: Sound;
    progress(done: number): void;
    hour: number;
    still: boolean; // the visitor asked for less motion
    lost(): void; // the graphics chip gave up
  },
) {
  const { sound, progress } = options;
  // Phones get a smaller crowd and smaller pictures
  const coarse = Math.max(window.innerWidth, window.innerHeight) < 1000;
  const breathe = () => new Promise((resolve) => setTimeout(resolve));
  // Where light glows, the picture is painted next to the screen and developed
  // onto it (glow.ts); the screen itself needs no smooth edges then
  const framed = options.quality === "high";
  const renderer = new WebGLRenderer({
    canvas,
    antialias: !framed,
    powerPreference: "high-performance",
  });
  const pace = makePace(renderer, options.quality, () => fit());
  const [cast, fleetPack] = await Promise.all([
    unpack(castFile),
    unpack(fleetFile),
  ]);
  const motorcade = new Motorcade(fleetPack);
  progress(0.3);
  await breathe();
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.info.autoReset = false;
  const noise = makeNoise();
  // The signs are painted with the font of the page, if it comes in time
  await Promise.race([
    document.fonts?.load?.('900 40px "Noto Sans TC"', "獅子城").catch(() => []),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
  const scene = new Scene();
  scene.matrixWorldAutoUpdate = false; // once a picture is enough (see draw)
  const camera = new PerspectiveCamera(58, 1, 0.12, 2800);
  const sky = makeSky(scene, renderer);
  progress(0.4);
  await breathe();
  const town = makeTown(motorcade, coarse);
  scene.add(town.group, motorcade.group);
  const { solids } = town;
  progress(0.7);
  await breathe();
  const { sun } = sky;
  sun.castShadow = true;
  const shade = coarse ? 1024 : 2048;
  const reach = coarse ? 36 : 54;
  sun.shadow.mapSize.set(shade, shade);
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 1,
    far: 420,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;

  // --- The lion ---------------------------------------------------------------------
  const lion = makeLion(cast);
  scene.add(lion.root);
  const home = centre("studio");
  const me = {
    x: home.x - 12,
    y: 0,
    z: home.z + 25,
    heading: Math.PI / 2,
    speed: 0,
    fall: 0,
    mode: "foot" as "foot" | "car" | "glide",
    act: null as Act | null,
    ride: null as Ride | null,
    held: false, // the story has him: no steering
    safe: { x: home.x, z: home.z + 25 },
  };
  // His glider: a sail in two halves, a keel and the bar he holds on to
  const wing = new Group();
  {
    const sail = new Clay();
    for (const side of [-1, 1]) {
      const half = new BufferGeometry();
      const corners = [
        [0, 0.62, 1.5],
        [side * 4.4, 0.3, -0.7],
        [side * 2, 0.34, -1],
        [0, 0.5, -1.3],
      ];
      half.setAttribute(
        "position",
        new Float32BufferAttribute(corners.flat(), 3),
      );
      half.setIndex(side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
      half.computeVertexNormals();
      const under = half.clone();
      under.setIndex(side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
      under.computeVertexNormals();
      const coat = { tint: side > 0 ? "#ffb020" : "#1b5be0", gloss: 0.35 };
      sail.add(half, coat).add(under, coat);
      sail.add(
        limb(v3(0, 0.62, 1.5), v3(side * 4.4, 0.3, -0.7), 0.035, 0.03, 6),
        "#dfe4ea",
      );
      sail.add(
        limb(v3(0, 0.5, 0.1), v3(side * 0.5, -0.42, 0.35), 0.022, 0.022, 6),
        "#dfe4ea",
      );
    }
    sail.add(
      limb(v3(0, 0.6, 1.5), v3(0, 0.5, -1.4), 0.035, 0.035, 6),
      "#dfe4ea",
    );
    sail.add(
      limb(v3(-0.5, -0.42, 0.35), v3(0.5, -0.42, 0.35), 0.026, 0.026, 6),
      "#23262b",
    );
    const mesh = new Mesh(sail.build(), built());
    mesh.castShadow = true;
    mesh.position.set(0, 2.25, 0.45);
    wing.add(mesh);
    wing.visible = false;
    lion.root.add(wing);
  }

  // --- What he can drive ----------------------------------------------------------------
  const rides: Ride[] = [];
  const addRide = (
    kind: CarKind,
    dye: string,
    x: number,
    z: number,
    heading: number,
  ) => {
    const car = motorcade.add(kind, dye);
    const ride: Ride = {
      car,
      x,
      y: ground(x, z),
      z,
      heading,
      ahead: 0,
      side: 0,
      turned: 0,
      rolled: 0,
      lean: 0,
    };
    rides.push(ride);
    return ride;
  };
  const roadster = addRide(
    "roadster",
    "#1450d2",
    home.x + 4,
    home.z + 39.2,
    -Math.PI / 2,
  );
  addRide("scooter", "#e9e2d0", home.x + 22, home.z + 37.4, -Math.PI / 2);
  addRide("roadster", "#c22a20", 47, -47, Math.PI);
  addRide("scooter", "#d9482e", -46.5, 60, 0);
  addRide("roadster", "#e8c02a", 47.5, 120, Math.PI);
  addRide("scooter", "#3f8a78", 121, -110, 0);
  const van = addRide("van", "#eef2f2", 62, 37, -Math.PI / 2);

  // --- Traffic -----------------------------------------------------------------------------
  type Driver = {
    car: Car;
    box: Box;
    s: number;
    speed: number;
    want: number;
    x: number;
    z: number;
    heading: number;
    rolled: number;
  };
  const traffic: Driver[] = [];
  const roll = dice(815);
  for (let k = 0; k < (coarse ? 10 : 16); k++) {
    const i = Math.floor(roll() * 4);
    const j = Math.floor(roll() * 4);
    const [w, h] = [1 + Math.floor(roll() * 2), 1 + Math.floor(roll() * 2)];
    const van2 = roll() < 0.2;
    const car = motorcade.add(
      van2 ? "van" : "taxi",
      van2 ? "#dfe3e6" : paints[Math.floor(roll() * paints.length)],
    );
    traffic.push({
      car,
      box: [
        LINES[i] + 2.8,
        LINES[j] + 2.8,
        LINES[Math.min(5, i + w)] - 2.8,
        LINES[Math.min(5, j + h)] - 2.8,
      ],
      s: roll() * 600,
      speed: 0,
      want: 8 + roll() * 5,
      x: 0,
      z: 0,
      heading: 0,
      rolled: 0,
    });
  }

  // --- People -------------------------------------------------------------------------------
  const people: Person[] = [];
  const addPerson = (
    kind: Animal,
    x: number,
    z: number,
    heading: number,
    act: Act = "walk",
  ) => {
    const body = makeAnimal(
      cast,
      kind,
      shirts[Math.floor(roll() * shirts.length)],
      trousers[Math.floor(roll() * trousers.length)],
    );
    scene.add(body.root);
    const person: Person = {
      body,
      x,
      y: ground(x, z),
      z,
      heading,
      speed: 0,
      act,
      kind,
    };
    people.push(person);
    return person;
  };
  const dropPerson = (person: Person) => {
    person.body.root.removeFromParent();
    person.body.dispose();
    people.splice(people.indexOf(person), 1);
  };
  const kinds: Animal[] = ["bear", "cat", "rabbit"];
  type Walker = Person & {
    block: [number, number];
    s: number;
    way: number;
    pace: number;
    scared: number;
  };
  const walkers: Walker[] = [];
  for (let k = 0; k < (coarse ? 9 : 16); k++) {
    const walker = addPerson(kinds[k % 3], 0, 0, 0) as Walker;
    Object.assign(walker, {
      block: [k % 5, 2],
      s: roll() * 250,
      way: k % 2 ? 1 : -1,
      pace: 1 + roll() * 0.6,
      scared: 0,
    });
    walkers.push(walker);
  }
  const pavement: Box = [0, 0, 0, 0];
  const onLap: Stand = { x: 0, z: 0, heading: 0 };
  const stroll = (walker: Walker, dt: number) => {
    const { block } = walker;
    let [x, z] = [blockAt(block[0]), blockAt(block[1])];
    if (Math.hypot(x - me.x, z - me.z) > 118) {
      // Around the next corner, there is always somebody
      const i = clamp(
        Math.round((me.x + 168) / 84) + Math.floor(Math.random() * 3) - 1,
        0,
        4,
      );
      const j = clamp(
        Math.round((me.z + 168) / 84) + Math.floor(Math.random() * 3) - 1,
        0,
        4,
      );
      block[0] = i;
      block[1] = j;
      walker.s = Math.random() * 250;
      [x, z] = [blockAt(i), blockAt(j)];
    }
    const talking = walker.act !== "walk";
    if (!talking)
      walker.s += walker.way * walker.pace * dt * (walker.scared > 0 ? 3 : 1);
    walker.scared = Math.max(0, walker.scared - dt);
    pavement[0] = x - 34.1;
    pavement[1] = z - 34.1;
    pavement[2] = x + 34.1;
    pavement[3] = z + 34.1;
    const spot = lap(pavement, 2, walker.s, onLap);
    walker.x += (spot.x - walker.x) * (talking ? 0 : Math.min(1, dt * 6));
    walker.z += (spot.z - walker.z) * (talking ? 0 : Math.min(1, dt * 6));
    if (Math.hypot(spot.x - walker.x, spot.z - walker.z) > 9 && !talking)
      [walker.x, walker.z] = [spot.x, spot.z];
    if (!talking)
      walker.heading = spot.heading + (walker.way < 0 ? Math.PI : 0);
    walker.speed = talking ? 0 : walker.pace * (walker.scared > 0 ? 3 : 1);
    // Out of the way of whoever drives like that
    const ride = me.ride;
    if (ride && Math.abs(ride.ahead) > 5 && !onRoad(ride.x, ride.z)) {
      const far = Math.hypot(ride.x - walker.x, ride.z - walker.z);
      if (far < 9) {
        if (!walker.scared) sound.play("yelp");
        walker.scared = 1.5;
        walker.x += ((walker.x - ride.x) / far) * dt * 11;
        walker.z += ((walker.z - ride.z) / far) * dt * 11;
      }
    }
  };

  // --- Input and camera -------------------------------------------------------------------------
  const input: Input = { x: 0, y: 0, run: false, jump: false, brake: false };
  const view = {
    yaw: Math.PI / 2 + 0.5,
    pitch: 0.16,
    idle: 9,
    far: 5,
    shake: 0,
    shot: null as null | { from: Vector3; to: Vector3 },
    photo: false,
    lights: null as null | Vector3,
  };
  const look = (dx: number, dy: number) => {
    view.yaw -= dx;
    view.pitch = clamp(view.pitch + dy, view.photo ? -0.9 : -0.42, 1.15);
    view.idle = 0;
  };
  let auto = false; // he finds the way himself
  let target: (Spot & { y?: number }) | null = null;
  let way: Spot[] = [];
  let wayAge = 9;
  const listeners = {
    hit: new Set<(power: number) => void>(),
    land: new Set<() => void>(),
    tick: new Set<(dt: number, time: number) => void>(),
  };

  // --- Moving on foot ---------------------------------------------------------------------------
  const steerTo = (dt: number) => {
    // Where the stick points, seen from the camera; or the way to the target
    let x = 0;
    let z = 0;
    let push = Math.min(1, Math.hypot(input.x, input.y));
    if (push > 0.12) {
      const a = Math.atan2(input.x, input.y);
      x = Math.sin(view.yaw - a);
      z = Math.cos(view.yaw - a);
    } else if (auto && target) {
      const next = nextOnWay(0.8);
      if (next) {
        const far = Math.hypot(next.x - me.x, next.z - me.z) || 1;
        x = (next.x - me.x) / far;
        z = (next.z - me.z) / far;
        push = 1;
      }
    } else push = 0;
    return { x, z, push, dt };
  };
  const nextOnWay = (close: number) => {
    while (
      way.length > 1 &&
      Math.hypot(way[0].x - at().x, way[0].z - at().z) < close
    )
      way.shift();
    return way[0];
  };
  const at = () => me.ride ?? me;
  // Whether he finds the way himself just now
  const led = () => auto && !input.x && !input.y;
  let stuck = 0;
  // How little of the way was left at best, and for how long it has been that
  let left = Infinity;
  let idle = 0;
  const walk = (dt: number) => {
    const { x, z, push } = me.held ? { x: 0, z: 0, push: 0 } : steerTo(dt);
    const run = input.run || led();
    const water = ground(me.x, me.z) < -1.2;
    const wanted = push * (run ? 6.6 : 3.4) * (water ? 0.5 : 1);
    me.speed +=
      (wanted - me.speed) * Math.min(1, dt * (wanted > me.speed ? 7 : 11));
    if (push) {
      const turn = near(me.heading, Math.atan2(x, z));
      me.heading += turn * Math.min(1, dt * 11);
    }
    const before = { x: me.x, z: me.z };
    me.x += Math.sin(me.heading) * me.speed * dt;
    me.z += Math.cos(me.heading) * me.speed * dt;
    solids.push(me, 0.36);
    for (const ride of rides) shove(ride, 0.4);
    for (const car of traffic) shove(car, 0.4);
    fence(me);
    // Whoever is led against a wall steps aside
    if (
      led() &&
      push &&
      Math.hypot(me.x - before.x, me.z - before.z) < 0.35 * me.speed * dt
    ) {
      stuck += dt;
      if (stuck > 0.5) {
        me.x += Math.cos(me.heading) * dt * 4;
        me.z -= Math.sin(me.heading) * dt * 4;
        solids.push(me, 0.36);
      }
      // and looks for another way, if that does not help
      if (stuck > 3) [stuck, wayAge] = [0, 9];
    } else stuck = 0;
    // Wherever he ends up, he gets there: the last resort is a step further on
    let more = 0;
    if (led() && push)
      way.reduce<Spot>((from, to) => {
        more += Math.hypot(to.x - from.x, to.z - from.z);
        return to;
      }, me);
    if (more < 1 || more < left - 0.5) [left, idle] = [more || Infinity, 0];
    else if ((idle += dt) > 8) {
      [me.x, me.z] = [way[0].x, way[0].z];
      left = Infinity;
    }
    const floor = solids.floor(me.x, me.y, me.z);
    if (me.mode === "glide") return;
    if (me.y > floor + 0.02 || me.fall > 0) {
      me.fall -= 21 * dt;
      me.y += me.fall * dt;
      if (me.y <= floor) {
        if (me.fall < -9) view.shake = 0.25;
        me.y = floor;
        me.fall = 0;
        sound.play("step");
      }
    } else {
      me.y += (floor - me.y) * Math.min(1, dt * 18);
      me.fall = 0;
      if (input.jump && !me.held) {
        me.fall = 7.4;
        me.y += 0.05;
        sound.play("jump");
      }
    }
    input.jump = false;
  };
  // Nobody walks through a car
  const shove = (
    car: { x: number; z: number; heading: number; car: Car },
    radius: number,
  ) => {
    const { make } = car.car;
    const [dx, dz] = [me.x - car.x, me.z - car.z];
    if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || me.y > 1.4) return;
    const [s, c] = [Math.sin(car.heading), Math.cos(car.heading)];
    const along = dx * s + dz * c;
    const across = dx * c - dz * s;
    const a = make.length + radius - Math.abs(along);
    const b = make.width + radius - Math.abs(across);
    if (a <= 0 || b <= 0) return;
    if (a < b) {
      me.x += s * Math.sign(along) * a;
      me.z += c * Math.sign(along) * a;
    } else {
      me.x += c * Math.sign(across) * b;
      me.z -= s * Math.sign(across) * b;
    }
  };
  const glide = (dt: number) => {
    const turn =
      auto && target && !input.x
        ? clamp(
            near(me.heading, Math.atan2(target.x - me.x, target.z - me.z)) *
              1.6,
            -1,
            1,
          )
        : -input.x;
    me.heading += turn * dt * 1.25;
    let dive = clamp(input.y, -0.8, 1);
    if (auto && target && !input.y) {
      // Aim for the height of the next ring
      const far = Math.hypot(target.x - me.x, target.z - me.z);
      dive = clamp(
        ((me.y - (target.y ?? 0)) / Math.max(far, 1)) * 4 - 1.2,
        -0.8,
        1,
      );
    }
    me.speed += (15 + dive * 6 - me.speed) * Math.min(1, dt * 1.5);
    const sink = 3.4 + dive * 5.4;
    me.fall += (-sink - me.fall) * Math.min(1, dt * 2);
    me.x += Math.sin(me.heading) * me.speed * dt;
    me.z += Math.cos(me.heading) * me.speed * dt;
    me.y += me.fall * dt;
    if (solids.push(me, 0.8)) me.speed *= 0.4;
    me.x = clamp(me.x, -262, 224);
    me.z = clamp(me.z, -220, 224);
    const floor = solids.floor(me.x, me.y, me.z);
    if (me.y <= floor + 0.05) {
      me.y = floor;
      me.fall = 0;
      me.mode = "foot";
      sound.play("land");
      listeners.land.forEach((tell) => tell());
    }
  };

  // --- Driving -------------------------------------------------------------------------------------
  const drive = (ride: Ride, dt: number, mine: boolean) => {
    const { make } = ride.car;
    let gas = 0;
    let turn = 0;
    let brake = false;
    if (mine && !me.held) {
      gas = input.y;
      turn = input.x;
      brake = input.brake || input.jump;
      if (auto && target && Math.abs(gas) < 0.1 && Math.abs(turn) < 0.1) {
        const next = nextOnWay(9);
        if (next) {
          const off = near(
            ride.heading,
            Math.atan2(next.x - ride.x, next.z - ride.z),
          );
          const left = Math.hypot(next.x - ride.x, next.z - ride.z);
          turn = clamp(-off * 2.4, -1, 1);
          const limit =
            Math.abs(off) > 0.5 ? 5 : mix(6, 19, clamp((left - 8) / 40));
          const blocked = traffic.some((other) => {
            const [dx, dz] = [other.x - ride.x, other.z - ride.z];
            const ahead =
              dx * Math.sin(ride.heading) + dz * Math.cos(ride.heading);
            return (
              ahead > 0 &&
              ahead < 5 + ride.ahead &&
              Math.abs(
                dx * Math.cos(ride.heading) - dz * Math.sin(ride.heading),
              ) < 2
            );
          });
          gas =
            ride.ahead < (blocked ? 0 : limit)
              ? 0.8
              : ride.ahead > limit + 2 || blocked
                ? -0.8
                : 0;
          if (Math.abs(ride.ahead) < 0.6 && gas > 0) stuck += dt;
          else stuck = 0;
          if (stuck > 2.2) {
            // Back onto the street, and on
            stuck = 0;
            [ride.x, ride.z] = [
              next.x - Math.sin(ride.heading) * 2,
              next.z - Math.cos(ride.heading) * 2,
            ];
          }
        }
      }
    }
    const v = ride.ahead;
    if (gas > 0)
      ride.ahead +=
        (v < 0 ? 24 : make.pull * Math.max(0, 1 - v / make.top)) * gas * dt;
    else if (gas < 0)
      ride.ahead +=
        (v > 0.4 ? 26 : make.pull * 0.7 * Math.max(0, 1 + v / 9)) * gas * dt;
    ride.ahead -= ride.ahead * (gas ? 0.05 : 0.55) * dt;
    if (brake)
      ride.ahead -=
        Math.sign(ride.ahead) * Math.min(Math.abs(ride.ahead), 15 * dt);
    if (!mine) ride.ahead *= Math.exp(-dt * 2);
    ride.turned +=
      (-turn * mix(0.62, 0.13, clamp(Math.abs(v) / 30)) - ride.turned) *
      Math.min(1, dt * 8);
    const spin =
      (ride.ahead / (make.front - make.back)) *
      Math.tan(ride.turned) *
      (brake ? 1.5 : 1);
    ride.heading += spin * dt;
    // The back steps out, and the tyres pull it in again
    ride.side += -spin * ride.ahead * dt * (brake ? 0.85 : 0.42);
    ride.side *= Math.exp(-make.grip * (brake ? 0.35 : 1) * dt);
    const [s, c] = [Math.sin(ride.heading), Math.cos(ride.heading)];
    let vx = s * ride.ahead + c * ride.side;
    let vz = c * ride.ahead - s * ride.side;
    ride.x += vx * dt;
    ride.z += vz * dt;
    if (mine || Math.abs(ride.ahead) > 0.2) {
      const ends = make.length - make.width;
      let struck = 0;
      const bump = (nx: number, nz: number) => {
        const into = vx * nx + vz * nz;
        if (into >= 0) return;
        struck = Math.max(struck, -into);
        vx -= into * nx * 1.25;
        vz -= into * nz * 1.25;
      };
      for (const t of [ends, 0, -ends]) {
        const spot = { x: ride.x + s * t, y: ride.y, z: ride.z + c * t };
        const from = { ...spot };
        const pushed = solids.push(spot, make.width, 0.5);
        const fenced = fence(spot, 1);
        if (pushed || fenced) {
          ride.x += spot.x - from.x;
          ride.z += spot.z - from.z;
          const [dx, dz] = [spot.x - from.x, spot.z - from.z];
          const far = Math.hypot(dx, dz) || 1;
          if (pushed) bump(pushed.x, pushed.z);
          else bump(dx / far, dz / far);
        }
        for (const other of traffic) {
          const [dx, dz] = [spot.x - other.x, spot.z - other.z];
          const far = Math.hypot(dx, dz);
          if (far < make.width + 1.7 && far > 0.01) {
            ride.x += (dx / far) * (make.width + 1.7 - far);
            ride.z += (dz / far) * (make.width + 1.7 - far);
            bump(dx / far, dz / far);
            other.speed = 0;
          }
        }
      }
      if (struck > 1.2) {
        ride.ahead = vx * s + vz * c;
        ride.side = vx * c - vz * s;
        if (mine) {
          view.shake = Math.min(0.5, struck * 0.03);
          sound.play("crash", Math.min(1, struck / 14));
          listeners.hit.forEach((tell) => tell(struck));
        }
      }
    }
    const floor = Math.max(ground(ride.x, ride.z), ride.x < -236 ? -9 : 0);
    ride.y += (floor - ride.y) * Math.min(1, dt * 12);
    ride.rolled += ride.ahead * dt;
    ride.car.brake.value = mine && (gas < 0 || brake) ? 1 : 0;
    const wantLean =
      ride.car.kind === "scooter"
        ? clamp(-spin * ride.ahead * 0.055, -0.6, 0.6)
        : clamp(spin * ride.ahead * 0.0055, -0.07, 0.07);
    ride.lean += (wantLean - ride.lean) * Math.min(1, dt * 7);
  };
  const placeRide = (ride: Ride) => {
    const { root, frame, steer, kind } = ride.car;
    root.position.set(ride.x, ride.y, ride.z);
    root.rotation.set(0, ride.heading, 0);
    if (kind === "scooter")
      root.rotation.z = ride === me.ride ? ride.lean : 0.1;
    else
      frame.rotation.set(
        -ride.car.brake.value *
          Math.min(0.02, Math.abs(ride.ahead) * 0.002) *
          -1,
        0,
        ride.lean,
      );
    steer(ride.turned, ride.rolled);
  };

  const nearestRide = () => {
    if (me.mode !== "foot" || me.held || me.y > 2) return null;
    let best: Ride | null = null;
    let closest = 3.6;
    for (const ride of rides) {
      const far = Math.hypot(ride.x - me.x, ride.z - me.z);
      if (far < closest) [best, closest] = [ride, far];
    }
    return best;
  };
  const enter = (ride: Ride) => {
    me.ride = ride;
    me.mode = "car";
    me.speed = 0;
    view.idle = 9;
    way = [];
    wayAge = 9;
    sound.play("door");
    sound.engine(true);
  };
  const leave = () => {
    const { ride } = me;
    if (!ride) return;
    const spot = { x: ride.x, y: ride.y, z: ride.z };
    const out = ride.car.make.width + 0.7;
    // On the side that has room
    for (const side of [1, -1]) {
      spot.x = ride.x + Math.cos(ride.heading) * out * side;
      spot.z = ride.z - Math.sin(ride.heading) * out * side;
      const wanted = { x: spot.x, z: spot.z };
      solids.push(spot, 0.4);
      if (Math.hypot(spot.x - wanted.x, spot.z - wanted.z) < 0.2) break;
    }
    [me.x, me.y, me.z, me.heading] = [spot.x, ride.y, spot.z, ride.heading];
    me.ride = null;
    me.mode = "foot";
    ride.ahead = 0;
    ride.side = 0;
    sound.play("door");
    sound.engine(false);
  };
  const moveTo = (x: number, z: number, heading: number, y = ground(x, z)) => {
    if (me.ride) leave();
    Object.assign(me, { x, y, z, heading, speed: 0, fall: 0, mode: "foot" });
    view.yaw = heading;
    view.idle = 9;
    way = [];
    wayAge = 9;
    left = Infinity;
    settle = true;
  };

  // --- The camera ------------------------------------------------------------------------------------
  const eye = new Vector3();
  const aim = new Vector3();
  const want = new Vector3();
  let settle = true;
  const film = (dt: number) => {
    const spot = at();
    const speed = me.ride ? Math.abs(me.ride.ahead) : me.speed;
    view.idle += dt;
    const face = me.ride
      ? me.ride.heading + (me.ride.ahead < -2 ? Math.PI : 0)
      : me.heading;
    // It swings round behind him when nobody else moves it. On foot one steers by
    // what one sees: there it backs away from whoever comes towards it, or he
    // would run in circles
    const turn = near(view.yaw, face);
    const swift = me.ride ? 2.6 : me.mode === "glide" ? 2.4 : led() ? 0.9 : 0;
    if (view.idle > (me.ride ? 0.9 : 1.6) && speed > 0.8 && !view.photo)
      view.yaw += swift
        ? turn * Math.min(1, dt * swift)
        : Math.sin(turn) * (1 + Math.cos(turn)) * 0.65 * dt;
    if (view.idle > 2.5 && speed > 2)
      view.pitch +=
        ((me.mode === "glide" ? 0.34 : me.ride ? 0.15 : 0.18) - view.pitch) *
        Math.min(1, dt * 0.9);
    const wide = camera.aspect < 0.8;
    const base = view.photo
      ? 0.1
      : me.mode === "glide"
        ? 7
        : me.ride
          ? me.ride.car.kind === "scooter"
            ? 5
            : me.ride.car.kind === "van"
              ? 8.4
              : 6.6
          : 4.3;
    view.far +=
      (base * (wide ? 1.25 : 1) + (me.ride ? speed * 0.05 : 0) - view.far) *
      Math.min(1, dt * 4);
    const tall = view.photo ? 1.75 : me.ride ? 1.25 : 1.52;
    const cp = Math.cos(view.pitch);
    // Over his right shoulder, a little
    const side = view.photo
      ? 0
      : me.ride || me.mode === "glide" || wide
        ? 0
        : 0.42;
    aim.set(
      spot.x - Math.cos(view.yaw) * side,
      spot.y + tall,
      spot.z + Math.sin(view.yaw) * side,
    );
    want.set(
      aim.x - Math.sin(view.yaw) * cp * view.far,
      aim.y + Math.sin(view.pitch) * view.far + (me.ride ? 0.55 : 0.12),
      aim.z - Math.cos(view.yaw) * cp * view.far,
    );
    const free = view.photo
      ? 1
      : solids.sight(aim.x, aim.y, aim.z, want.x, want.y, want.z);
    if (free < 1) want.lerpVectors(aim, want, Math.max(0.12, free));
    want.y = Math.max(want.y, ground(want.x, want.z) + 0.35, -1);
    if (view.shot) {
      want.copy(view.shot.from);
      aim.copy(view.shot.to);
    }
    eye.lerp(
      want,
      settle || view.photo ? 1 : 1 - Math.exp(-dt * (view.shot ? 2.2 : 16)),
    );
    camera.position.copy(eye);
    if (view.shake > 0 && !options.still) {
      view.shake = Math.max(0, view.shake - dt);
      camera.position.x += (Math.random() - 0.5) * view.shake * 0.3;
      camera.position.y += (Math.random() - 0.5) * view.shake * 0.3;
    }
    if (settle) gaze.copy(aim);
    gaze.lerp(
      aim,
      settle || view.photo ? 1 : 1 - Math.exp(-dt * (view.shot ? 2.6 : 20)),
    );
    settle = false;
    if (view.photo)
      gaze.set(
        eye.x + Math.sin(view.yaw) * cp,
        eye.y - Math.sin(view.pitch),
        eye.z + Math.cos(view.yaw) * cp,
      );
    camera.lookAt(gaze);
    const fov =
      (wide ? 68 : 55) +
      (options.still
        ? 0
        : me.ride
          ? speed * 0.36
          : me.mode === "glide"
            ? 8
            : 0) -
      (view.photo ? 8 : 0);
    if (Math.abs(fov - camera.fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
  };
  const gaze = new Vector3();

  // --- The picture ---------------------------------------------------------------------------------------
  // What the wet street mirrors, seen from below it. It is painted the way the
  // screen is, so that the same shaders serve for both
  const below = new PerspectiveCamera();
  below.matrixAutoUpdate = below.matrixWorldAutoUpdate = false;
  below.layers.set(1);
  const pond = likeScreen();
  mirror.uMirror.value = pond.texture;
  const glow = makeGlow(renderer);
  const paper = () => (framed || pace.look.glow ? glow.picture : null);
  const flip = new Matrix4().makeScale(1, -1, 1);
  const swap = new Matrix4().makeScale(-1, 1, 1);
  const fit = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const { ratio, hair, mirror: shines, glow: glows } = pace.look;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    const [wide, high] = [canvas.width, canvas.height];
    if (shines) pond.setSize(Math.ceil(wide / 3), Math.ceil(high / 3));
    if (paper()) glow.fit(wide, high);
    shared.uGlare.value = glows ? 0 : 1;
    lion.hair(hair);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    picture = 0;
    stood.x = 1e4;
  };
  let detail: 0 | 1 | 2 = 0; // how fine the lion is just now
  const reflectStreet = () => {
    below.matrix.copy(flip).multiply(camera.matrixWorld).multiply(swap);
    below.matrixWorld.copy(below.matrix);
    below.matrixWorldInverse.copy(below.matrix).invert();
    // Its view begins at the street: the piers of the bridge, which stand
    // before it down there, are not in the picture (E. Lengyel's oblique near
    // plane: the third row of the projection)
    const lens = below.projectionMatrix.copy(camera.projectionMatrix).elements;
    const [, a, , , , b, , , , c, , , , d] = below.matrix.elements;
    const far =
      a * ((Math.sign(a) + lens[8]) / lens[0]) +
      b * ((Math.sign(b) + lens[9]) / lens[5]) -
      c +
      d * ((1 + lens[10]) / lens[14]);
    [lens[2], lens[6], lens[10], lens[14]] = [a, b, c, d].map(
      (part) => (part * 2) / far,
    );
    lens[10] += 1;
    below.projectionMatrixInverse.copy(below.projectionMatrix).invert();
    mirror.uThrough.value.multiplyMatrices(
      below.projectionMatrix,
      below.matrixWorldInverse,
    );
    // Nobody counts his whiskers in a puddle
    lion.finer(2);
    renderer.setRenderTarget(pond);
    renderer.render(scene, below);
    renderer.setRenderTarget(null);
    lion.finer(detail);
  };
  renderer.shadowMap.autoUpdate = false;
  let picture = 0;
  let drawn: (() => void) | null = null; // somebody waits for the next picture
  const photos: string[] = [];
  const stood = { x: 1e4, z: 0 }; // where the small things were put out for
  const seen = new Frustum();
  const lens = new Matrix4();
  // A narrow lens brings things nearer, and they have to be finer
  const zoom = () => Math.tan((camera.fov * Math.PI) / 360) / 0.6;
  const draw = () => {
    renderer.info.reset();
    // Three sends the bones and places of whatever moves once for each of its
    // frames, and counts a picture without new shadows as the one before: every
    // other time, the lion was where he had been a moment ago, and one saw two
    // of him. So it hears that a new one begins
    renderer.info.render.frame++;
    // The sun stands over whatever is being looked at, in whole steps of its map
    const spot = at();
    const step = (reach * 2) / shade;
    const cx =
      Math.round((spot.x + Math.sin(view.yaw) * reach * 0.45) / step) * step;
    const cz =
      Math.round((spot.z + Math.cos(view.yaw) * reach * 0.45) / step) * step;
    sun.target.position.set(cx, spot.y > 20 ? spot.y : 0, cz);
    sun.position
      .copy(sun.target.position)
      .addScaledVector(sun.userData.way as Vector3, 200);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    motorcade.draw(
      camera.position,
      seen.setFromProjectionMatrix(lens),
      pace.look.reach,
      zoom(),
    );
    // Shadows and the mirror are painted in turns, each every other time. Where
    // nothing is mirrored, the shadows keep up with who throws them
    const even = picture++ % 2 === 0;
    const shine = pace.look.mirror && camera.position.y < 40;
    mirror.uShine.value = shine ? 1 : 0;
    if (shine && (!even || picture === 1)) reflectStreet();
    renderer.shadowMap.needsUpdate = even || !shine;
    const next = paper();
    renderer.setRenderTarget(next);
    renderer.render(scene, camera);
    if (next) glow.develop(pace.look.glow ? 0.18 : 0, sky.glare);
    drawn?.();
    drawn = null;
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);

  // --- Each moment ----------------------------------------------------------------------------------------------
  let time = 0;
  let hourTo = options.hour;
  sky.set(options.hour);
  const step = (dt: number) => {
    time += dt;
    shared.uTime.value = time;
    if (Math.abs(hourTo - sky.hour) > 0.001)
      sky.set(sky.hour + clamp(hourTo - sky.hour, -dt * 0.22, dt * 0.22));
    // The way to where he is wanted
    wayAge += dt;
    if (target && wayAge > (auto ? 4 : 1.2)) {
      wayAge = 0;
      // On foot he goes straight across the block he is on
      const [here, block] = [at(), (v: number) => Math.round((v + 168) / 84)];
      const same =
        !me.ride &&
        block(here.x) === block(target.x) &&
        block(here.z) === block(target.z);
      const legs = same ? [here, target] : route(here, target);
      way = legs.slice(1);
      if (!me.ride) way = way.flatMap((spot, i) => solids.round(legs[i], spot));
      if (me.ride && way.length > 2) way.pop();
    }
    if (me.mode === "glide") glide(dt);
    else if (me.ride) drive(me.ride, dt, true);
    else walk(dt);
    for (const ride of rides) {
      if (ride !== me.ride) {
        if (Math.abs(ride.ahead) > 0.05) drive(ride, dt, false);
        else ride.ahead = 0;
      }
      placeRide(ride);
    }
    const { x: ex, z: ez } = camera.position;
    if (Math.hypot(ex - stood.x, ez - stood.z) > 5) {
      [stood.x, stood.z] = [ex, ez];
      town.around(ex, ez, pace.look.reach);
    }
    const who = at();
    for (const driver of traffic) {
      const { box, car } = driver;
      const turn = lap(box, 4.5, driver.s + 3, onLap).heading;
      const { x, z, heading } = lap(box, 4.5, driver.s, onLap);
      const [s, c] = [Math.sin(heading), Math.cos(heading)];
      const inFront = (dx: number, dz: number, wide: number) => {
        const ahead = dx * s + dz * c;
        return (
          ahead > 0 &&
          ahead < 5 + driver.speed &&
          Math.abs(dx * c - dz * s) < wide
        );
      };
      const mine = inFront(who.x - x, who.z - z, 1.8);
      let blocked = mine;
      for (const other of traffic)
        blocked ||= other !== driver && inFront(other.x - x, other.z - z, 1.7);
      if (mine && driver.speed > 5) sound.play("horn", 0.6, { x, z });
      driver.speed += clamp(
        (blocked ? 0 : driver.want) - driver.speed,
        -20 * dt,
        4 * dt,
      );
      driver.s += driver.speed * dt;
      driver.rolled += driver.speed * dt;
      driver.x = x;
      driver.z = z;
      driver.heading = heading;
      car.root.position.set(x, 0, z);
      car.root.rotation.y = heading;
      car.brake.value = blocked ? 1 : 0;
      car.steer(near(heading, turn) * 0.8, driver.rolled);
    }
    for (const walker of walkers) stroll(walker, dt);
    for (const person of people) {
      person.tick?.(dt);
      const { body } = person;
      const far = Math.hypot(person.x - ex, person.z - ez);
      if (far > 95) {
        if (body.root.parent) body.root.removeFromParent();
        continue;
      }
      if (!body.root.parent) scene.add(body.root);
      person.y +=
        (solids.floor(person.x, person.y + 0.3, person.z) - person.y) *
        Math.min(1, dt * 14);
      body.root.position.set(person.x, person.y, person.z);
      body.root.rotation.y +=
        near(body.root.rotation.y, person.heading) * Math.min(1, dt * 9);
      const size = far * zoom();
      body.finer(size < 5 ? 0 : size < 24 ? 1 : 2);
      // From afar nobody sees that they move their legs less often
      person.owed = (person.owed ?? 0) + dt;
      person.turn = (person.turn ?? 0) + 1;
      if (person.turn % (far < 20 ? 1 : far < 45 ? 2 : 3)) continue;
      body.move(person.owed, person.speed, person.act);
      person.owed = 0;
    }
    // The lion himself
    const { root } = lion;
    const close = camera.position.distanceTo(root.position) * zoom();
    detail = close < 3.4 ? 0 : close < 16 ? 1 : 2;
    lion.finer(detail);
    lion.hair(Math.min(pace.look.hair, close < 3.4 ? 16 : 12));
    if (me.ride) {
      const { ride } = me;
      const [sx, sy, sz] = ride.car.make.seat;
      const [s, c] = [Math.sin(ride.heading), Math.cos(ride.heading)];
      root.position.set(
        ride.x + c * sx + s * sz,
        ride.y + sy,
        ride.z - s * sx + c * sz,
      );
      root.rotation.set(
        0,
        ride.heading,
        ride.car.kind === "scooter" ? ride.lean : 0,
      );
      lion.move(
        dt,
        0,
        ride.car.kind === "scooter" ? "ride" : "drive",
        ride.turned * 0.7,
      );
      root.visible = ride.car.kind !== "van" || !view.photo;
      sound.pitch(
        Math.abs(ride.ahead) / ride.car.make.top,
        input.y > 0 || auto,
      );
    } else {
      root.visible = !view.photo;
      root.position.set(me.x, me.y, me.z);
      root.rotation.set(
        0,
        me.heading,
        me.mode === "glide" ? clamp(input.x * 0.4, -0.4, 0.4) : 0,
      );
      const air =
        me.mode === "glide" ? "glide" : Math.abs(me.fall) > 2.5 ? "air" : null;
      lion.move(
        dt,
        me.speed,
        air ?? me.act ?? "walk",
        clamp(near(me.heading, view.yaw), -0.9, 0.9) *
          (me.speed < 1 ? 0.5 : 0.2),
      );
      if (me.speed > 1 && me.mode === "foot" && !me.fall)
        sound.steps(me.speed, dt);
    }
    wing.visible = me.mode === "glide";
    town.tick(time);
    // The two lamps he is closest to, and the headlights of what he drives
    const spot = at();
    const night = Math.max(0, shared.uNight.value - 0.25);
    const [one, two, beam] = shared.uLamps.value;
    one.w = two.w = beam.w = 0;
    if (view.lights) {
      // On stage the lights are his
      const { x, y, z } = view.lights;
      one.set(x + 2.4, y, z, 95);
      two.set(x - 3, y, z, 95);
    } else if (night > 0) {
      let [first, second] = [24, 24];
      for (const { x, y, z } of town.lamps) {
        const far = Math.hypot(x - spot.x, z - spot.z);
        if (far >= second) continue;
        const power = 90 * night * clamp((24 - far) / 8);
        if (far < first) {
          two.copy(one);
          second = first;
          first = far;
          one.set(x, y - 0.4, z, power);
        } else {
          second = far;
          two.set(x, y - 0.4, z, power);
        }
      }
    }
    if (me.ride && night > 0) {
      const [s, c] = [Math.sin(me.ride.heading), Math.cos(me.ride.heading)];
      beam.set(spot.x + s * 2.4, 0.9, spot.z + c * 2.4, 150 * night * night);
      shared.uAhead.value.set(s * 17.6, -1.9, c * 17.6).normalize();
    }
    listeners.tick.forEach((tell) => tell(dt, time));
    film(dt);
    sound.ear(spot.x, spot.z, view.yaw);
  };

  // --- The clock ------------------------------------------------------------------------------------------------
  const lost = (event: Event) => {
    event.preventDefault();
    options.lost();
  };
  canvas.addEventListener("webglcontextlost", lost);
  let running = false;
  let frame = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = pace.tick(now);
    if (!dt || document.hidden) return;
    // Slow machines take several small steps, so that nothing flies through walls
    const parts = Math.ceil(dt * 30 - 0.01);
    for (let k = 0; k < parts; k++) step(dt / parts);
    pace.before();
    draw();
    pace.after();
  };
  progress(0.85);
  await breathe();
  step(0.016);
  await renderer.compileAsync(scene, camera).catch(() => undefined);
  progress(0.95);

  // Everything is painted once behind the curtain, each in all its finenesses:
  // whatever reaches the graphics chip only when it comes into view makes that
  // picture late
  const rehearse = () => {
    const hidden: Object3D[] = [];
    const culled: Object3D[] = [];
    const bodies = [lion, ...people.map(({ body }) => body)];
    for (const { root } of bodies) scene.add(root);
    scene.traverse((thing) => {
      if (!thing.visible) hidden.push(thing);
      if (thing.frustumCulled) culled.push(thing);
      thing.visible = true;
      thing.frustumCulled = false;
    });
    // The picture may be tiny for that
    renderer.setSize(8, 8, false);
    glow.fit(8, 8);
    for (const fineness of [2, 1, 0] as const) {
      for (const body of bodies) body.finer(fineness);
      motorcade.rehearse(fineness);
      scene.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(paper());
      renderer.render(scene, camera);
    }
    if (paper()) glow.develop(1, sky.glare);
    for (const thing of hidden) thing.visible = false;
    for (const thing of culled) thing.frustumCulled = true;
    fit();
  };

  return {
    scene,
    camera,
    renderer,
    solids,
    town,
    me,
    lion,
    input,
    view,
    rides,
    roadster,
    van,
    traffic,
    people,
    walkers,
    listeners,
    sound,
    cast: cast as Pack,
    pace,
    fit,
    rehearse,
    look,
    at,
    enter,
    leave,
    nearestRide,
    moveTo,
    addPerson,
    dropPerson,
    step,
    draw,
    get way() {
      return way;
    },
    get auto() {
      return auto;
    },
    setAuto(on: boolean) {
      auto = on;
      wayAge = 9;
      stuck = 0;
    },
    get target() {
      return target;
    },
    setTarget(next: (Spot & { y?: number }) | null) {
      const same = next && target && next.x === target.x && next.z === target.z;
      target = next;
      if (same) return;
      [wayAge, way] = [9, []];
      left = Infinity;
    },
    setHour(hour: number, now = false) {
      hourTo = hour;
      if (now) sky.set(hour);
    },
    get hour() {
      return sky.hour;
    },
    get time() {
      return time;
    },
    // What the camera sees, as a photo. It is taken from the next picture, and
    // developed while the city moves on
    async photo(wide = 640) {
      const tall = Math.round(wide * 0.62);
      const paper = document.createElement("canvas");
      paper.width = wide;
      paper.height = tall;
      const next = new Promise<void>((done) => (drawn = done));
      if (!running) draw();
      await next;
      const { width: w, height: h } = canvas;
      const cut = Math.min(w, h / 0.62);
      const film = await createImageBitmap(
        canvas,
        (w - cut) / 2,
        (h - cut * 0.62) / 2,
        cut,
        cut * 0.62,
      );
      paper.getContext("2d")!.drawImage(film, 0, 0, wide, tall);
      film.close();
      const file = await new Promise<Blob | null>((done) =>
        paper.toBlob(done, "image/jpeg", 0.85),
      );
      if (!file) return paper.toDataURL("image/jpeg", 0.85);
      photos.push(URL.createObjectURL(file));
      return photos[photos.length - 1];
    },
    add: (thing: Object3D) => scene.add(thing),
    remove(thing: Object3D) {
      scene.remove(thing);
      thing.traverse((part) => {
        if (part instanceof Mesh && !part.geometry.userData.kept)
          part.geometry.dispose();
      });
    },
    start() {
      if (running) return;
      running = true;
      pace.begin();
      frame = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
    },
    // Whether anything can be seen: how light the picture is, 0 to 255
    light() {
      draw();
      const paper = document.createElement("canvas");
      paper.width = 32;
      paper.height = 18;
      const c = paper.getContext("2d", { willReadFrequently: true })!;
      c.drawImage(canvas, 0, 0, 32, 18);
      const { data } = c.getImageData(0, 0, 32, 18);
      return data.reduce((sum, v, i) => sum + (i % 4 < 3 ? v : 0), 0) / 1728;
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", lost);
      photos.forEach((url) => URL.revokeObjectURL(url));
      cancelAnimationFrame(frame);
      observer.disconnect();
      pace.dispose();
      sky.dispose();
      pond.dispose();
      glow.dispose();
      if (mirror.uMirror.value === pond.texture) mirror.uMirror.value = null;
      forget(noise);
      renderer.dispose();
      renderer.forceContextLoss();
      for (const thing of scene.children)
        thing.traverse(
          (part) => part instanceof Mesh && part.geometry.dispose(),
        );
    },
  };
}
