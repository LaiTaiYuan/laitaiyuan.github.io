import {
  BufferGeometry,
  CustomToneMapping,
  Float32BufferAttribute,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import type { Object3D } from "three";
import { clamp, Clay, dice, dist, limb, mix, TAU, v3 } from "../worldKit";
import castFile from "./cast.bin?url";
import { makeAnimal, makeLion } from "./cast";
import type { Act, Animal, Body } from "./cast";
import { EMPTY, Motorcade } from "./cars";
import { makeChauffeur } from "./chauffeur";
import { Crowd, FEET } from "./crowd";
import type { Car, CarKind } from "./cars";
import fleetFile from "./fleet.bin?url";
import { fetchRooms } from "./facades";
import { makeFolk } from "./folk";
import type { Lion } from "./folk";
import type { Egg, Stage } from "./kit";
import { clearAway } from "./bench";
import { likeScreen, makeGlow } from "./glow";
import { makeGrain } from "./grain";
import { mirror } from "./land";
import { sprout } from "./leaves";
import { makePace } from "./pace";
import type { Quality, Worn } from "./pace";
import { unpack } from "./pack";
import type { Pack, Step } from "./pack";
import { centre, fence, ground, route, works } from "./plan";
import type { Spot } from "./plan";
import { Footing } from "./patches";
import { makeRain } from "./rain";
import { makeShadows } from "./shadows";
import { fetchClouds, makeSky } from "./sky";
import { built, claim, forget, makeNoise, shared } from "./skins";
import type { Sound } from "./sound";
import { makeTown } from "./town";
import { makeTraffic } from "./traffic";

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
  stood: number; // for how many seconds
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
export type World = Awaited<ReturnType<typeof makeWorld>>;

export async function makeWorld(
  canvas: HTMLCanvasElement,
  options: {
    quality: Quality;
    grows?: boolean; // whether it may turn out to be a finer one (pace.ts)
    worn?: Worn; // what went well the last time
    sound: Sound;
    progress(done: number): void;
    hour: number;
    still: boolean; // the visitor asked for less motion
    lost(): void; // the graphics chip gave up
  },
) {
  const { sound, progress } = options;
  // Phones get a smaller crowd and smaller pictures; and whoever wants it smooth
  // rather than fine, such as a tablet, gets some of that too
  const coarse = Math.max(window.innerWidth, window.innerHeight) < 1000;
  const plain = coarse || options.quality === "low";
  const breathe = () => new Promise((resolve) => setTimeout(resolve));
  // Where light glows, the picture is painted next to the screen and developed
  // onto it (glow.ts); the screen itself needs no smooth edges then
  const framed = options.quality === "high";
  const renderer = new WebGLRenderer({
    canvas,
    antialias: !framed,
    powerPreference: "high-performance",
  });
  const pace = makePace(renderer, options.quality, () => fit(), options);
  const files = Promise.all([
    unpack(castFile),
    unpack(fleetFile),
    fetchClouds(),
    fetchRooms(),
    // The signs are painted with the font of the page, if it comes in time
    Promise.race([
      document.fonts
        ?.load?.('900 40px "Noto Sans TC"', "獅子城")
        .catch(() => []),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]),
  ]);
  // While they are on their way: what needs none of them
  renderer.toneMapping = CustomToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.info.autoReset = false;
  const noise = makeNoise();
  const grain = makeGrain(renderer, coarse ? 256 : 512, plain ? 2 : 4);
  claim({ uNoise: noise, uGrain: grain.texture });
  await sprout(breathe);
  const [cast, fleetPack, clouds, rooms] = await files;
  const footing = new Footing(coarse ? 160 : 320);
  const motorcade = new Motorcade(fleetPack, footing);
  progress(0.3);
  await breathe();
  const scene = new Scene();
  scene.matrixWorldAutoUpdate = false; // once a picture is enough (see draw)
  const camera = new PerspectiveCamera(58, 1, 0.12, 2800);
  const sky = makeSky(scene, renderer, clouds);
  progress(0.4);
  await breathe();
  const town = makeTown(motorcade, { coarse, plain }, renderer, rooms);
  scene.add(town.group, motorcade.group, footing.mesh);
  const { solids } = town;
  progress(0.7);
  await breathe();
  const { sun } = sky;
  const shadows = makeShadows(scene, renderer, sun, plain);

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
      stood: 99,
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
  const van = addRide("van", "#eef2f2", 72, 37, -Math.PI / 2);

  // --- Traffic, and everybody who has nothing to do with the story ------------------------
  const crowd = new Crowd(cast, coarse ? 80 : 160, footing);
  scene.add(crowd.group);
  // What this city is painted with (claim in skins.ts)
  const own = {
    uNoise: noise,
    uGrain: grain.texture,
    uMoves: crowd.moves.texture,
    uOpen: town.maps.uOpen,
    uLit: town.maps.uLit,
    uHeaven: sky.mirrored,
  };
  claim(own);
  const {
    all: traffic,
    truck,
    ...driving
  } = makeTraffic(motorcade, crowd, coarse ? 0.45 : plain ? 0.75 : 1, (x, z) =>
    sound.play("horn", 0.6, { x, z }),
  );
  const chauffeur = makeChauffeur(traffic);
  // He himself, for whoever would run him over
  const himself = {
    ...{ x: 0, z: 0, heading: 0, stood: 0 },
    car: { make: { length: 0.6, width: 0.6 } },
  };
  const inTheWay = [himself, ...rides, works];
  const music: Egg = { id: "garbage", x: 0, z: 0, reach: 15 };
  town.eggs.push(music);
  const folk = makeFolk(
    crowd,
    solids,
    town.posts,
    coarse ? 60 : plain ? 100 : 130,
    (x, z) => sound.play("yelp", 1, { x, z }),
  );
  const roll = dice(815);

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
  const turn = (dx: number, dy: number) => {
    view.yaw -= dx;
    view.pitch = clamp(view.pitch + dy, view.photo ? -0.9 : -0.62, 1.15);
    view.idle = 0;
  };
  const toGo = { x: 0, y: 0 };
  const look = (dx: number, dy: number) => {
    toGo.x = toGo.y = 0;
    turn(dx, dy);
  };
  // What dragging does, with a single press: whatever somebody points at (from
  // -1 to 1, right and up) comes to the middle
  const lookAt = (right: number, up: number) => {
    const half = Math.tan((camera.fov * Math.PI) / 360);
    toGo.x = Math.atan(right * half * camera.aspect);
    toGo.y = -Math.atan(up * half);
  };
  const lookOn = (dt: number) => {
    const part = options.still ? 1 : 1 - Math.exp(-dt * 7);
    turn(toGo.x * part, toGo.y * part);
    toGo.x *= 1 - part;
    toGo.y *= 1 - part;
    if (dist(toGo.x, toGo.y) < 0.002) toGo.x = toGo.y = 0;
  };
  let auto = false; // he finds the way himself
  let target: (Spot & { y?: number }) | null = null;
  let way: Spot[] = [];
  const OLD = 99;
  let wayAge = OLD;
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
    let push = Math.min(1, dist(input.x, input.y));
    if (push > 0.12) {
      const a = Math.atan2(input.x, input.y);
      x = Math.sin(view.yaw - a);
      z = Math.cos(view.yaw - a);
    } else if (auto && target) {
      const next = nextOnWay(0.8);
      if (next) {
        const far = dist(next.x - me.x, next.z - me.z) || 1;
        x = (next.x - me.x) / far;
        z = (next.z - me.z) / far;
        push = 1;
      }
    } else push = 0;
    return { x, z, push, dt };
  };
  const nextOnWay = (close: number) => {
    while (way.length > 1 && dist(way[0].x - at().x, way[0].z - at().z) < close)
      way.shift();
    return way[0];
  };
  const at = () => me.ride ?? me;
  // Whether he finds the way himself just now
  const led = () => auto && !input.x && !input.y;
  let quick = 0; // seconds for which he is faster than usual
  let bank = 0; // how far he leans to one side
  let stuck = 0;
  // How little of the way was left at best, and for how long it has been that
  let left = Infinity;
  let idle = 0;
  const walk = (dt: number) => {
    const { x, z, push } = me.held ? { x: 0, z: 0, push: 0 } : steerTo(dt);
    const run = input.run || led();
    const water = ground(me.x, me.z) < -1.2;
    const wanted =
      push * (run ? 6.6 : 3.4) * (water ? 0.5 : 1) * (quick > 0 ? 1.45 : 1);
    quick -= dt;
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
      dist(me.x - before.x, me.z - before.z) < 0.35 * me.speed * dt
    ) {
      stuck += dt;
      if (stuck > 0.5) {
        me.x += Math.cos(me.heading) * dt * 4;
        me.z -= Math.sin(me.heading) * dt * 4;
        solids.push(me, 0.36);
      }
      // and looks for another way, if that does not help
      if (stuck > 3) [stuck, wayAge] = [0, OLD];
    } else stuck = 0;
    // Wherever he ends up, he gets there: the last resort is a step further on
    let more = 0;
    if (led() && push)
      way.reduce<Spot>((from, to) => {
        more += dist(to.x - from.x, to.z - from.z);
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
      const far = dist(target.x - me.x, target.z - me.z);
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
        nextOnWay(9);
        if (chauffeur.lost(ride)) wayAge = OLD;
        else
          ({ gas, turn, brake } = chauffeur.drive(
            ride,
            dt,
            time,
            folk.crossing(),
          ));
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
          const far = dist(dx, dz) || 1;
          if (pushed) bump(pushed.x, pushed.z);
          else bump(dx / far, dz / far);
        }
        for (const other of traffic) {
          let [dx, dz] = [spot.x - other.x, spot.z - other.z];
          if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
          // As long as it is, with round ends
          const { width, length } = other.car.make;
          const [os, oc] = [Math.sin(other.heading), Math.cos(other.heading)];
          const along = clamp(
            dx * os + dz * oc,
            width - length,
            length - width,
          );
          [dx, dz] = [dx - os * along, dz - oc * along];
          const far = dist(dx, dz);
          const wide = make.width + width;
          if (far < wide && far > 0.01) {
            ride.x += (dx / far) * (wide - far);
            ride.z += (dz / far) * (wide - far);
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
    ride.car.brake.value = !mine ? EMPTY : gas < 0 || brake ? 1 : 0;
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
        Math.max(0, ride.car.brake.value) *
          Math.min(0.02, Math.abs(ride.ahead) * 0.002),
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
      const far = dist(ride.x - me.x, ride.z - me.z);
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
    wayAge = OLD;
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
      if (dist(spot.x - wanted.x, spot.z - wanted.z) < 0.2) break;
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
    toGo.x = toGo.y = 0;
    way = [];
    wayAge = OLD;
    left = Infinity;
    settle = true;
  };

  // --- The camera ------------------------------------------------------------------------------------
  const eye = new Vector3();
  const aim = new Vector3();
  const want = new Vector3();
  const glance = new Vector3();
  let settle = true;
  // Something else to look at for a while, or until he moves on
  let show = null as null | {
    shot: NonNullable<typeof view.shot>;
    left: number;
  };
  const film = (dt: number) => {
    if (show) {
      show.left -= dt;
      const mine = view.shot === show.shot;
      if (!mine || show.left < 0 || input.x || input.y) {
        if (mine) [view.shot, settle] = [null, true];
        show = null;
      }
    }
    const spot = at();
    const speed = me.ride ? Math.abs(me.ride.ahead) : me.speed;
    view.idle += dt;
    if (toGo.x || toGo.y) lookOn(dt);
    const face = me.ride
      ? me.ride.heading + (me.ride.ahead < -2 ? Math.PI : 0)
      : me.heading;
    // It swings round behind him when nobody else moves it. On foot one steers by
    // what one sees: there it backs away from whoever comes towards it, or he
    // would run in circles
    const back = near(view.yaw, face);
    const swift = me.ride ? 2.6 : me.mode === "glide" ? 2.4 : led() ? 0.9 : 0;
    if (view.idle > (me.ride ? 0.9 : 1.6) && speed > 0.8 && !view.photo)
      view.yaw += swift
        ? back * Math.min(1, dt * swift)
        : Math.sin(back) * (1 + Math.cos(back)) * 0.65 * dt;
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
    // Who looks up to the sky comes closer to him instead of into the ground
    const low = Math.max(ground(want.x, want.z) + 0.35, -1);
    if (want.y < low && aim.y > low)
      want.lerpVectors(aim, want, (aim.y - low) / (aim.y - want.y));
    want.y = Math.max(want.y, low);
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
    const { ratio, mirror: shines, glow: glows } = pace.look;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    const [wide, high] = [canvas.width, canvas.height];
    if (shines) pond.setSize(Math.ceil(wide / 3), Math.ceil(high / 3));
    if (paper()) glow.fit(wide, high);
    shared.uGlare.value = glows ? 0 : 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    shadows.afresh();
    stood.x = 1e4;
  };
  let detail: Step = 0; // how fine the lion is just now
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
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(pond);
    renderer.render(scene, below);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = true;
    lion.finer(detail);
  };
  // Where the sun is in the picture, from 0 to 1, and how high the horizon below
  // it; and how much of its light one sees in the air: none once it is well
  // outside
  const sunAt = new Vector4();
  const looked = new Vector3();
  const sunSpot = () => {
    const [wide, , , , , high] = camera.projectionMatrix.elements;
    const seenAt = (y: number) => {
      const { x, z } = shared.uSunWay.value;
      looked.set(x, y, z).transformDirection(camera.matrixWorldInverse);
      const far = Math.max(-looked.z, 0.05);
      return [(looked.x / far) * wide, (looked.y / far) * high];
    };
    const [, sea] = seenAt(0);
    const [x, y] = seenAt(shared.uSunWay.value.y);
    if (looked.z > -0.05) return undefined;
    const off = Math.max(Math.abs(x), Math.abs(y));
    return sunAt.set(
      x / 2 + 0.5,
      y / 2 + 0.5,
      sea / 2 + 0.5,
      clamp((1.5 - off) * 2) * sky.shafts,
    );
  };
  let drawn: (() => void) | null = null; // somebody waits for the next picture
  let drewAt = 0;
  const photos: string[] = [];
  const stood = { x: 1e4, z: 0 }; // where the small things were put out for
  const seen = new Frustum();
  const lens = new Matrix4();
  const foot = new Matrix4();
  // A narrow lens brings things nearer, and they have to be finer; a plain look
  // makes do with less
  const zoom = () =>
    (Math.tan((camera.fov * Math.PI) / 360) / 0.6) * (125 / pace.look.reach);
  const draw = () => {
    claim(own);
    mirror.uMirror.value = pond.texture;
    renderer.info.reset();
    // Three sends the bones and places of whatever moves once for each of its
    // frames, and counts a picture without new shadows as the one before: every
    // other time, the lion was where he had been a moment ago, and one saw two
    // of him. So it hears that a new one begins
    renderer.info.render.frame++;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    seen.setFromProjectionMatrix(lens);
    footing.clear();
    const { reach } = pace.look;
    motorcade.draw(camera.position, seen, reach, zoom(), me.ride?.car.root);
    crowd.clear();
    folk.draw(camera.position, seen, reach, zoom(), lionAt, time - drewAt);
    driving.draw(camera.position, seen, reach, zoom());
    crowd.send();
    drewAt = time;
    const spot = at();
    // The lion and whoever has to do with the story
    for (const { root } of [lion, ...people.map(({ body }) => body)]) {
      if (!root.parent || !root.visible || (root === lion.root && me.ride))
        continue;
      if (root.position.distanceTo(camera.position) > 30) continue;
      const { x, y, z } = root.position;
      const under = solids.floor(x, y + 0.3, z);
      const [wide, long, soft, dark] = FEET;
      const less = clamp(1 - (y - under) / 1.3);
      foot.copy(root.matrixWorld).setPosition(x, under, z);
      footing.put(foot, wide, long, soft, dark * less);
    }
    footing.send();
    town.grass.draw(camera.position, seen, lion.root.position);
    shadows.follow(spot.x, spot.y, spot.z, view.yaw, shared.uSunWay.value);
    const { mirror: fine } = pace.look;
    town.greens.draw(camera.position, seen, fine, zoom());
    // Not before there are shadows to look up
    const shine =
      pace.look.mirror && camera.position.y < 40 && !!sun.shadow.map;
    mirror.uShine.value = shine ? 1 : 0;
    if (shine) reflectStreet();
    const next = paper();
    renderer.setRenderTarget(next);
    renderer.render(scene, camera);
    if (next) glow.develop(pace.look.glow ? 0.18 : 0, sky.glare, sunSpot());
    drawn?.();
    drawn = null;
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);

  // --- Each moment ----------------------------------------------------------------------------------------------
  const lionAt: Lion = { x: 0, z: 0, ride: null };
  let time = 0;
  let hourTo = options.hour;
  let rained = false;
  const rain = makeRain(coarse, options.still, sound.thunder);
  scene.add(rain.group, rain.spray);
  let dripped = 0; // since he came out of the rain, and stands
  sky.set(options.hour, rain.now);
  const step = (dt: number) => {
    time += dt;
    shared.uTime.value = time;
    const turns = Math.abs(hourTo - sky.hour) > 0.001;
    const sunny = sky.hour < 1.15 || sky.hour > 2.75;
    if (rain.step(dt, sunny) || turns)
      sky.set(
        turns
          ? sky.hour + clamp(hourTo - sky.hour, -dt * 0.22, dt * 0.22)
          : sky.hour,
      );
    // The way to where he is wanted
    wayAge += dt;
    if (target && wayAge > (!auto ? 1.2 : me.ride ? 60 : 4)) {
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
      if (me.ride) {
        chauffeur.plan(legs, me.ride.car.kind === "scooter");
        if (way.length > 2) way.pop();
      }
    }
    if (me.mode === "glide") glide(dt);
    else if (me.ride) drive(me.ride, dt, true);
    else walk(dt);
    for (const ride of rides) {
      if (ride !== me.ride) {
        if (Math.abs(ride.ahead) > 0.05) drive(ride, dt, false);
        else ride.ahead = 0;
      }
      ride.stood = Math.abs(ride.ahead) < 0.3 ? ride.stood + dt : 0;
      placeRide(ride);
    }
    const { x: ex, z: ez } = camera.position;
    if (dist(ex - stood.x, ez - stood.z) > 5) {
      [stood.x, stood.z] = [ex, ez];
      town.around(ex, ez, pace.look.reach);
    }
    const who = at();
    lionAt.x = who.x;
    lionAt.z = who.z;
    lionAt.ride = me.ride && {
      speed: Math.abs(me.ride.ahead),
      heading: me.ride.heading + (me.ride.ahead < 0 ? Math.PI : 0),
    };
    folk.step(dt, time, lionAt, rain.now.rain);
    himself.x = me.ride ? 1e6 : me.x;
    himself.z = me.z;
    himself.stood = me.speed < 0.3 ? himself.stood + dt : 0;
    driving.step(dt, time, who, inTheWay, folk.crossing(), rain.now.rain);
    [music.x, music.z] = [truck.x, truck.z];
    sound.truck(clamp(1 - dist(truck.x - who.x, truck.z - who.z) / 62) ** 1.6);
    for (const person of people) {
      person.tick?.(dt);
      const { body } = person;
      const far = dist(person.x - ex, person.z - ez);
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
      body.finer(size < 5 ? 0 : size < 18 ? 1 : size < 40 ? 2 : 3);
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
      // Whoever runs round a corner leans into it
      const turning = dt > 0 ? near(root.rotation.y, me.heading) / dt : 0;
      const wants =
        me.mode === "glide"
          ? clamp(input.x * 0.4, -0.4, 0.4)
          : -clamp(turning * me.speed * 0.011, -0.17, 0.17);
      bank += (wants - bank) * Math.min(1, dt * 7);
      root.rotation.set(0, me.heading, bank);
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
    town.stage.time = time;
    town.stage.hour = sky.hour;
    town.tick(time, dt, at());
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
        const far = dist(x - spot.x, z - spot.z);
        if (far >= second) continue;
        const power = 90 * night * clamp((24 - far) / 8);
        if (far < first) {
          two.copy(one);
          second = first;
          first = far;
          one.set(x, y - 0.4, z, -power);
        } else {
          second = far;
          two.set(x, y - 0.4, z, -power);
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
    // The rain: how it sounds from where he is, and what it does to his hair
    const { uSoak } = shared;
    if (rained || uSoak.value > 0) {
      const inside = !!me.ride && !["roadster", "scooter"].includes(me.ride.car.kind); // prettier-ignore
      const under = inside || solids.roofed(spot.x, spot.y, spot.z);
      sound.rain(rain.now.rain, under);
      const pours = under ? 0 : rain.now.rain;
      uSoak.value = clamp(
        uSoak.value + (pours > 0.1 ? (dt / 9) * pours : -dt / 70),
      );
      const stands =
        !me.ride && me.mode === "foot" && me.speed < 0.2 && !me.act;
      dripped = pours > 0.1 || !stands ? 0 : dripped + dt;
      if (dripped > 0.9 && uSoak.value > 0.4) {
        lion.shake();
        rain.fling(spot.x, spot.y + 1.62, spot.z);
        sound.play("shake");
        uSoak.value = 0.34;
      }
    }
    rained = rain.now.rain > 0;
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
  // What there is to find in the town may do some things to him and the camera
  Object.assign(town.stage, {
    me,
    sound,
    weather: rain.now,
    shake(power) {
      view.shake = Math.max(view.shake, power);
    },
    boost(seconds) {
      quick = seconds;
    },
    show(from, to, seconds) {
      if (view.shot) return;
      view.shot = { from, to };
      show = { shot: view.shot, left: seconds };
      settle = true;
    },
    sees(way = shared.uSunWay.value, exact = 0.95) {
      return camera.getWorldDirection(glance).dot(way) > exact;
    },
    riders: traffic.filter(({ car }) => car.kind === "scooter"),
  } satisfies Partial<Stage>);
  progress(0.85);
  await breathe();
  step(0.016);
  const understood = renderer.compileAsync(scene, camera);
  grain.paint();
  await understood.catch(() => undefined);
  progress(0.95);

  // Everything is painted once behind the curtain, each in all its finenesses:
  // whatever reaches the graphics chip only when it comes into view makes that
  // picture late
  const rehearse = () => {
    const hidden: Object3D[] = [];
    const culled: Object3D[] = [];
    // Whoever joins in a mission too
    const guests = (["bear", "cat", "rabbit"] as const).map((kind) =>
      makeAnimal(cast, kind, "#fff", "#fff"),
    );
    const bodies = [lion, ...people.map(({ body }) => body), ...guests];
    for (const { root } of bodies) scene.add(root);
    // The shadows of the town first: a card paints nothing where a map of them
    // is still missing
    scene.updateMatrixWorld();
    const { x, y, z } = at();
    shadows.follow(x, y, z, view.yaw, shared.uSunWay.value);
    scene.traverse((thing) => {
      if (!thing.visible) hidden.push(thing);
      if (thing.frustumCulled) culled.push(thing);
      thing.visible = true;
      thing.frustumCulled = false;
    });
    town.greens.rehearse();
    // The picture may be tiny for that
    renderer.setSize(8, 8, false);
    glow.fit(8, 8);
    for (const fineness of [3, 2, 1, 0] as const) {
      for (const body of bodies) body.finer(fineness);
      motorcade.rehearse(fineness);
      crowd.rehearse(fineness);
      footing.clear();
      footing.put(foot, ...FEET);
      footing.send();
      scene.updateMatrixWorld();
      renderer.setRenderTarget(paper());
      renderer.render(scene, camera);
    }
    if (paper()) glow.develop(1, sky.glare);
    for (const { root, dispose } of guests) {
      root.removeFromParent();
      dispose();
    }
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
    folk,
    listeners,
    sound,
    cast: cast as Pack,
    pace,
    fit,
    rehearse,
    look,
    lookAt,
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
      wayAge = OLD;
      stuck = 0;
    },
    get target() {
      return target;
    },
    setTarget(next: (Spot & { y?: number }) | null) {
      const same = next && target && next.x === target.x && next.z === target.z;
      target = next;
      if (same) return;
      [wayAge, way] = [OLD, []];
      left = Infinity;
    },
    setHour(hour: number, now = false) {
      hourTo = hour;
      if (now) sky.set(hour);
    },
    get hour() {
      return sky.hour;
    },
    // A thunderstorm for so many seconds
    pour: rain.pour,
    get weather() {
      return rain.now;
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
      clearAway();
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
      town.maps.dispose();
      shadows.dispose();
      pond.dispose();
      glow.dispose();
      if (mirror.uMirror.value === pond.texture) mirror.uMirror.value = null;
      rooms.dispose();
      grain.dispose();
      forget(own);
      clearAway();
      renderer.dispose();
      renderer.forceContextLoss();
      for (const thing of scene.children)
        thing.traverse(
          (part) => part instanceof Mesh && part.geometry.dispose(),
        );
    },
  };
}
